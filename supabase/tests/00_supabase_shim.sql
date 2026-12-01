-- TEST HARNESS ONLY. Recreates the parts of a Supabase project that the migrations rely on, so they can run on plain Postgres.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator noinherit login password 'test'; grant anon, authenticated, service_role to authenticator;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
-- Deliberately NO default privileges for anon/authenticated: on a real Supabase project the tables are
-- created by `postgres`, so the API roles own nothing and every table grant must come from the migrations.
grant usage on schema public to anon, authenticated, service_role;
