-- Table privileges for the API roles.
-- RLS decides WHICH ROWS a role may see; grants decide whether the role may touch the table at all.
-- Supabase creates these tables as the `postgres` role, so `anon` and `authenticated` start with no
-- privileges on them: without the grants below every API read fails with 42501 permission denied.

grant usage on schema public to anon, authenticated, service_role;

-- Signed-in users: full DML on every table. Row visibility is still limited by the RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Profiles: plan and role are not user-editable. Take table-wide update back and return only the safe columns.
revoke update on public.profiles from authenticated;
grant update (full_name, currency, language, theme, week_start) on public.profiles to authenticated;

-- service_role bypasses RLS and is only used from trusted server-side contexts (SQL editor, admin jobs).
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Functions the API roles call. Trigger functions run as the table owner and need no grant.
grant execute on function public.is_admin() to authenticated;
grant execute on function public.default_tenant_id() to authenticated;

-- Tables and functions created later inherit the same privileges.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
alter default privileges in schema public grant execute on functions to authenticated;

-- anon deliberately gets NOTHING on the data tables: every policy is `to authenticated`, so the
-- public API has no business reading rows at all. It keeps only usage on the schema.

-- PostgREST caches table privileges; ask it to reload so the new grants apply immediately.
notify pgrst, 'reload schema';
