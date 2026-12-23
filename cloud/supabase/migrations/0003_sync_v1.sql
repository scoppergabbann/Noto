begin;
-- The private head is a transport snapshot, not a second source of balances.
create table noto.sync_heads (
  owner_id uuid primary key references noto.profiles on delete cascade,
  revision bigint not null,
  book jsonb not null check (jsonb_typeof(book)='object' and octet_length(book::text)<=2000000),
  foreign key (owner_id,revision) references noto.sync_operations(owner_id,revision)
);
alter table noto.sync_heads enable row level security;
alter table noto.sync_heads force row level security;
revoke all on table noto.sync_heads from public, anon, authenticated, noto_writer;
alter table noto.sync_operations add column request_hash bytea;

-- Only the authenticated Edge handler supplies actor. Clients have no EXECUTE.
create function public.noto_sync_v1(actor uuid, packet jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  current_rev bigint := 0;
  base_rev bigint := (packet->>'base')::bigint;
  device text := packet->>'device';
  op text := packet->>'op';
  previous jsonb;
  incoming jsonb := packet->'book';
  fingerprint bytea;
  receipt noto.sync_operations%rowtype;
begin
  if actor is null or base_rev is null or base_rev < 0 or device is null then
    raise exception 'Invalid synchronization context';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  if exists(select 1 from noto.devices where owner_id=actor and id=device and revoked_at is not null) then
    return '{"status":"revoked"}'::jsonb;
  end if;
  select revision,book into current_rev,previous from noto.sync_heads where owner_id=actor;
  current_rev := coalesce(current_rev,0);
  if packet->>'action'='pull' then
    return jsonb_build_object('status','ok','revision',current_rev) ||
      case when current_rev=base_rev or previous is null then '{}'::jsonb
        else jsonb_build_object('book',previous) end;
  end if;
  if packet->>'action' is distinct from 'push' or op is null or
     jsonb_typeof(incoming->'history') is distinct from 'array' then
    raise exception 'Invalid operation';
  end if;
  fingerprint := sha256(convert_to(packet::text,'UTF8'));
  select * into receipt from noto.sync_operations where owner_id=actor and id=op;
  if found then
    if receipt.request_hash is distinct from fingerprint then return '{"status":"conflict"}'::jsonb; end if;
    return jsonb_build_object('status','ok','revision',receipt.revision);
  end if;
  -- An edit or reversal appends a version. Existing history cannot be replaced.
  if current_rev <> base_rev or exists (
    select 1 from jsonb_array_elements(previous->'accounts') with ordinality as a(entry,pos)
    where a.entry->>'id' is distinct from (incoming->'accounts'->(a.pos::integer - 1)->>'id')
       or a.entry->>'currency' is distinct from (incoming->'accounts'->(a.pos::integer - 1)->>'currency')
  ) or exists (
    select 1 from jsonb_array_elements(previous->'history') with ordinality as h(entry,pos)
    where h.entry is distinct from (incoming->'history'->(h.pos::integer - 1))
  ) then return '{"status":"conflict"}'::jsonb; end if;

  insert into noto.profiles(owner_id) values(actor) on conflict do nothing;
  insert into noto.devices(owner_id,id) values(actor,device) on conflict do nothing;
  insert into noto.sync_operations(owner_id,id,device_id,revision,request_hash)
    values(actor,op,device,current_rev+1,fingerprint);
  insert into noto.sync_changes(owner_id,revision,entity,entity_id,version)
    values(actor,current_rev+1,'book','primary',current_rev+1);
  insert into noto.sync_heads(owner_id,revision,book) values(actor,current_rev+1,incoming)
    on conflict(owner_id) do update set revision=excluded.revision,book=excluded.book;
  insert into noto.audit_logs(owner_id,action) values(actor,'sync');
  return jsonb_build_object('status','ok','revision',current_rev+1);
end
$$;
revoke all on function public.noto_sync_v1(uuid,jsonb) from public, anon, authenticated, noto_writer;
grant execute on function public.noto_sync_v1(uuid,jsonb) to service_role;
commit;
