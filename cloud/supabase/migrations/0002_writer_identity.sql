-- Resolve auth.uid at definition time, using the caller's identity at run time.
-- Do not change permissions on the managed auth schema or grant membership.
create function noto.current_owner_id()
returns uuid
language sql
stable
security invoker
set search_path = pg_catalog
return auth.uid();

revoke all on function noto.current_owner_id() from public, anon, authenticated;
grant execute on function noto.current_owner_id() to noto_writer;

do $check$
begin
  if not has_schema_privilege('noto_writer', 'noto', 'USAGE')
     or not has_function_privilege('noto_writer', 'auth.uid()', 'EXECUTE')
     or not has_function_privilege('noto_writer', 'noto.current_owner_id()', 'EXECUTE')
     or has_function_privilege('authenticated', 'noto.current_owner_id()', 'EXECUTE')
     or has_function_privilege('anon', 'noto.current_owner_id()', 'EXECUTE')
     or exists (select 1 from pg_roles where rolname = 'noto_writer'
                and (rolcanlogin or rolbypassrls or rolsuper))
  then
    raise exception 'Unexpected Noto writer privileges';
  end if;
end
$check$;
