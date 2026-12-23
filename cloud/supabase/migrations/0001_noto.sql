-- Local design for a NEW project. Do not apply to the legacy web database.
begin;
create schema noto;
revoke all on schema noto from public, anon, authenticated;
create role noto_writer nologin noinherit nobypassrls;
grant usage on schema auth to noto_writer;
grant execute on function auth.uid() to noto_writer;
grant usage on schema noto to authenticated, noto_writer;
set local search_path = noto, pg_catalog;

create domain local_id as text check (length(btrim(value)) between 1 and 160);
create domain currency_code as text check (value in ('IDR','USD'));
-- No rounding on input. Whole rupiah or cents, within the shared JS safe range.
create domain minor_units as numeric check (
  value = trunc(value) and abs(value) <= 9007199254740991
);
create domain payload as jsonb check (jsonb_typeof(value) = 'object');

create table profiles (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table devices (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  registered_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key(owner_id,id)
);
create table preferences (
  owner_id uuid primary key default auth.uid() references profiles on delete cascade,
  language text not null default 'id' check(language in ('id','en')),
  currency currency_code not null default 'IDR',
  version bigint not null default 1 check(version > 0)
);
create table accounts (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  name text not null check(length(btrim(name)) between 1 and 120),
  currency currency_code not null,
  kind text not null check(kind in ('bank','cashAccount','ewallet','rdn','asset')),
  archived boolean not null default false,
  version bigint not null default 1 check(version > 0),
  primary key(owner_id,id),
  unique(owner_id,id,currency)
);

-- One accepted operation per owner revision. Retry with the original ID.
create table sync_operations (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  device_id local_id not null,
  revision bigint not null check(revision > 0),
  previous_revision bigint generated always as (nullif(revision-1,0)) stored,
  accepted_at timestamptz not null default now(),
  primary key(owner_id,id),
  unique(owner_id,revision),
  foreign key(owner_id,device_id) references devices(owner_id,id),
  foreign key(owner_id,previous_revision) references sync_operations(owner_id,revision)
);
create table journal (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  event_id local_id not null,
  version integer not null check(version > 0),
  previous_version integer generated always as (nullif(version-1,0)) stored,
  operation_id local_id not null,
  day date not null,
  recorded_at timestamptz not null default now(),
  state text not null default 'posted' check(state in ('posted','reversed')),
  kind text not null check(kind in ('opening','income','expense','adjustment','reimbursement',
    'refund','transfer','allocation','debt','purchase','payment','stock','gold','rate')),
  currency currency_code not null,
  amount minor_units not null,
  account_id local_id,
  destination_id local_id,
  reference_id local_id,
  reference_version integer,
  details payload not null default '{}',
  primary key(owner_id,event_id,version),
  unique(owner_id,operation_id,event_id),
  foreign key(owner_id,operation_id) references sync_operations(owner_id,id),
  foreign key(owner_id,event_id,previous_version) references journal(owner_id,event_id,version),
  foreign key(owner_id,account_id,currency) references accounts(owner_id,id,currency),
  foreign key(owner_id,destination_id,currency) references accounts(owner_id,id,currency),
  foreign key(owner_id,reference_id,reference_version) references journal(owner_id,event_id,version),
  check((reference_id is null) = (reference_version is null)),
  check(reference_id is null or reference_id <> event_id),
  check(kind not in ('refund','reimbursement','payment') or reference_id is not null),
  check(kind not in ('opening','income','expense','adjustment','reimbursement','refund','transfer','payment')
    or account_id is not null),
  check((kind='transfer') = (destination_id is not null)),
  check(destination_id is null or destination_id <> account_id),
  check(kind='adjustment' or amount >= 0),
  check(kind <> 'transfer' or amount > 0),
  check(state <> 'reversed' or version > 1)
);
create index journal_day on journal(owner_id,day,event_id);

create table financial_goals (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  name text not null,
  currency currency_code not null,
  target minor_units check(target >= 0),
  primary key(owner_id,id)
);
create table allocations (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  event_id local_id not null,
  event_version integer not null,
  side text not null check(side in ('fromFund','toFund')),
  goal_id local_id not null,
  bucket text not null check(bucket in ('protected','reserve','spendable')),
  account_id local_id,
  primary key(owner_id,event_id,event_version,side),
  foreign key(owner_id,event_id,event_version) references journal(owner_id,event_id,version),
  foreign key(owner_id,goal_id) references financial_goals(owner_id,id),
  foreign key(owner_id,account_id) references accounts(owner_id,id)
);
create table budgets (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  month date not null check(extract(day from month)=1),
  category local_id not null,
  currency currency_code not null,
  amount minor_units not null check(amount >= 0),
  primary key(owner_id,month,category,currency)
);
-- Schedules describe a journal event. They never add a second balance.
create table liabilities (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  event_id local_id not null,
  event_version integer not null,
  terms payload not null,
  primary key(owner_id,event_id,event_version),
  foreign key(owner_id,event_id,event_version) references journal(owner_id,event_id,version)
);
create table installments (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  event_id local_id not null,
  event_version integer not null,
  installment_no integer not null check(installment_no > 0),
  due date not null,
  principal minor_units not null check(principal >= 0),
  primary key(owner_id,event_id,event_version,installment_no),
  foreign key(owner_id,event_id,event_version) references liabilities(owner_id,event_id,event_version)
);
create table instruments (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  kind text not null check(kind in ('IDX','US','gold','fx')),
  symbol local_id not null,
  currency currency_code not null,
  primary key(owner_id,id),
  unique(owner_id,kind,symbol)
);
create table market_quotes (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  instrument_id local_id not null,
  source local_id not null,
  source_at timestamptz not null,
  fetched_at timestamptz not null,
  price minor_units not null check(price > 0),
  check(fetched_at >= source_at),
  primary key(owner_id,instrument_id,source,source_at),
  foreign key(owner_id,instrument_id) references instruments(owner_id,id)
);
create table recurring_rules (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id local_id not null,
  version integer not null check(version > 0),
  rule payload not null,
  primary key(owner_id,id)
);
create table occurrences (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  rule_id local_id not null,
  due date not null,
  status text not null check(status in ('posted','skipped','manual')),
  event_id local_id,
  event_version integer,
  primary key(owner_id,rule_id,due),
  unique(owner_id,event_id),
  check((event_id is null) = (event_version is null)),
  check(status <> 'posted' or event_id is not null),
  foreign key(owner_id,rule_id) references recurring_rules(owner_id,id),
  foreign key(owner_id,event_id,event_version) references journal(owner_id,event_id,version)
);
create table sync_changes (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  revision bigint not null,
  entity local_id not null,
  entity_id local_id not null,
  version bigint not null check(version > 0),
  deleted boolean not null default false,
  primary key(owner_id,revision,entity,entity_id),
  unique(owner_id,entity,entity_id,version),
  foreign key(owner_id,revision) references sync_operations(owner_id,revision)
);
-- Metadata only. No binary data, recovery keys, PINs, public URLs or session tokens.
create table attachments (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id uuid not null default gen_random_uuid(),
  event_id local_id not null,
  event_version integer not null,
  primary key(owner_id,id),
  foreign key(owner_id,event_id,event_version) references journal(owner_id,event_id,version)
);
create table backups (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  format_version integer not null default 1 check(format_version > 0),
  primary key(owner_id,id)
);
create table audit_logs (
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  id uuid not null default gen_random_uuid(),
  action text not null check(action in ('link','revoke','sync','backup','restore')),
  recorded_at timestamptz not null default now(),
  primary key(owner_id,id)
);

-- No login or membership is provisioned for the future API role.
revoke all on all tables in schema noto from public, anon, authenticated, noto_writer;
do $policies$
declare
  t text;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname='noto' loop
    execute format('alter table noto.%I enable row level security', t);
    execute format('alter table noto.%I force row level security', t);
    execute format('grant select, insert on noto.%I to noto_writer', t);
    execute format('create policy read_own on noto.%I for select to authenticated, noto_writer
      using (owner_id = (select auth.uid()))', t);
    if t not in ('audit_logs','sync_operations') then
      execute format('grant select on noto.%I to authenticated', t);
    end if;
    execute format('create policy create_own on noto.%I for insert to noto_writer
      with check (owner_id = (select auth.uid()))', t);
    if t in ('preferences','accounts','devices','financial_goals','budgets','recurring_rules') then
      execute format('grant update on noto.%I to noto_writer', t);
      execute format('create policy edit_own on noto.%I for update to noto_writer
        using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    end if;
  end loop;
end
$policies$;
commit;
