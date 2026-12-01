-- Masroofy | مصروفي: complete database setup for a FRESH Supabase project.
-- Paste this whole file into Supabase > SQL Editor > New query > Run. Run it once.
-- Generated from supabase/migrations/*.sql by scripts/build-sql.sh. Do not edit by hand.
-- Everything below runs as ONE transaction: if any statement fails, nothing is applied and it is safe to fix and re-run.
begin;

-- ===== migrations/0001_schema.sql =====
-- Masroofy | مصروفي — core schema. Run migrations in order (0001 → 0004).
-- Money is numeric(14,2). Every private table carries user_id and is protected by RLS (see 0002).


-- ---------- Platform / future-proofing tables ----------
create table public.tenants (            -- white-label customers (banks, fintechs). One default tenant for the public app.
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  brand jsonb not null default '{}'::jsonb,   -- {primary, secondary, logo_url, app_name_ar, app_name_en}
  default_currency char(3) not null default 'EGP',
  created_at timestamptz not null default now()
);
insert into public.tenants (slug, name) values ('masroofy', 'Masroofy');
create function public.default_tenant_id() returns uuid language sql stable as $$ select id from public.tenants where slug = 'masroofy' $$;

create table public.plans (               -- subscription catalogue (admin-managed)
  id text primary key,                    -- 'free' | 'premium' | ...
  name_ar text not null, name_en text not null,
  price_monthly numeric(10,2) not null default 0,
  currency char(3) not null default 'EGP',
  entitlements jsonb not null default '{}'::jsonb,
  active boolean not null default true
);
insert into public.plans (id, name_ar, name_en, price_monthly, entitlements) values
  ('free', 'مجاني', 'Free', 0, '{"tx_per_month":50,"overall_budget_only":true,"max_debts":5,"goals":false,"recurring":false,"advanced_analytics":false,"pdf_export":false,"cloud_backup":false}'),
  ('premium', 'بريميوم', 'Premium', 0, '{"tx_per_month":null,"overall_budget_only":false,"max_debts":null,"goals":true,"recurring":true,"advanced_analytics":true,"pdf_export":true,"cloud_backup":true}');

create table public.promotions (          -- promotional offers (admin-managed)
  id uuid primary key default gen_random_uuid(),
  code text unique not null, description text,
  plan_id text references public.plans(id),
  percent_off int check (percent_off between 1 and 100),
  free_days int, starts_at timestamptz, ends_at timestamptz, max_redemptions int,
  active boolean not null default true, created_at timestamptz not null default now()
);

create table public.currencies (
  code char(3) primary key, name_en text not null, name_ar text not null, decimals smallint not null default 2
);
insert into public.currencies values
  ('EGP','Egyptian pound','الجنيه المصري',2),('SAR','Saudi riyal','الريال السعودي',2),('USD','US dollar','الدولار الأمريكي',2),
  ('AED','UAE dirham','الدرهم الإماراتي',2),('EUR','Euro','اليورو',2),('GBP','Pound sterling','الجنيه الإسترليني',2),
  ('KWD','Kuwaiti dinar','الدينار الكويتي',3),('QAR','Qatari riyal','الريال القطري',2),('BHD','Bahraini dinar','الدينار البحريني',3),
  ('OMR','Omani rial','الريال العماني',3),('JOD','Jordanian dinar','الدينار الأردني',3),('MAD','Moroccan dirham','الدرهم المغربي',2);

create table public.exchange_rates (      -- reference data for future multi-currency reporting
  base char(3) references public.currencies(code), quote char(3) references public.currencies(code),
  rate numeric(18,8) not null, as_of date not null, primary key (base, quote, as_of)
);

-- ---------- Users ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) default public.default_tenant_id(),
  full_name text not null default '',
  currency char(3) not null default 'EGP' references public.currencies(code),
  language text not null default 'ar' check (language in ('ar','en')),
  theme text not null default 'system' check (theme in ('light','dark','system')),
  week_start smallint not null default 6 check (week_start between 0 and 6),
  plan text not null default 'free' references public.plans(id),   -- denormalised from subscriptions for fast entitlement checks
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table public.subscriptions (       -- no payment gateway in the MVP; rows are written by admins / future webhooks only
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  status text not null default 'active' check (status in ('active','trialing','past_due','canceled','expired')),
  provider text, provider_ref text, promotion_id uuid references public.promotions(id),
  current_period_start timestamptz not null default now(), current_period_end timestamptz,
  created_at timestamptz not null default now()
);
create index on public.subscriptions (user_id);

create table public.usage_events (        -- lightweight product analytics for the future admin dashboard
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  event text not null, props jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

-- ---------- Private financial tables (all RLS-protected) ----------
create table public.accounts (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  key text, name text, type text not null check (type in ('cash','bank','card','wallet')),
  opening_balance numeric(14,2) not null default 0, currency char(3) references public.currencies(code),
  created_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  key text, name text, kind text not null check (kind in ('income','expense')), icon text not null default 'circle-dollar-sign', color text not null default '#64748B',
  created_at timestamptz not null default now()
);
create table public.transactions (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  type text not null check (type in ('income','expense','transfer')),
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) references public.currencies(code),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid references public.accounts(id) on delete restrict,
  date date not null, method text not null default 'cash' check (method in ('cash','card','bank','wallet')),
  description text not null default '', notes text, receipt text,        -- receipt: compressed data URL in the MVP; move to Storage later
  recurring_id uuid, created_at timestamptz not null default now(),
  check ((type = 'transfer') = (to_account_id is not null)),
  check (to_account_id is null or to_account_id <> account_id)
);
create index on public.transactions (user_id, date desc);
create index on public.transactions (user_id, category_id);

create table public.budgets (             -- monthly, repeats every month. category_id null = overall
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  category_id uuid references public.categories(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0), alert_at int not null default 80 check (alert_at between 1 and 100),
  created_at timestamptz not null default now()
);
create unique index budgets_one_per_scope on public.budgets (user_id, coalesce(category_id, '00000000-0000-0000-0000-000000000000'));

create table public.debts (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  direction text not null check (direction in ('receivable','payable')),
  party text not null, amount numeric(14,2) not null check (amount > 0),
  date date not null, due_date date, notes text not null default '', created_at timestamptz not null default now()
);
create table public.debt_payments (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0), date date not null,
  account_id uuid references public.accounts(id) on delete set null, note text not null default '',
  created_at timestamptz not null default now()
);
create table public.savings_goals (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null, target numeric(14,2) not null check (target > 0), target_date date,
  icon text not null default 'piggy-bank', color text not null default '#16A085', created_at timestamptz not null default now()
);
create table public.goal_contributions (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0), date date not null,
  account_id uuid references public.accounts(id) on delete set null, note text not null default '',
  created_at timestamptz not null default now()
);
create table public.recurring_transactions (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  type text not null check (type in ('income','expense')), amount numeric(14,2) not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  method text not null default 'cash', description text not null default '',
  frequency text not null check (frequency in ('weekly','monthly','yearly')),
  start_date date not null, next_date date not null, end_date date, active boolean not null default true,
  created_at timestamptz not null default now()
);
-- child tables: index user_id for RLS speed
create index on public.accounts (user_id); create index on public.categories (user_id); create index on public.budgets (user_id);
create index on public.debts (user_id); create index on public.debt_payments (user_id, debt_id); create index on public.savings_goals (user_id);
create index on public.goal_contributions (user_id, goal_id); create index on public.recurring_transactions (user_id);

-- ===== migrations/0002_rls.sql =====
-- Row Level Security. A user can only ever read or write rows where user_id = auth.uid().

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

-- Private financial tables: owner-only for every operation.
do $$
declare t text;
begin
  foreach t in array array['accounts','categories','transactions','budgets','debts','debt_payments','savings_goals','goal_contributions','recurring_transactions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Cross-table integrity: a row may only reference parents owned by the same user.
create or replace function public.assert_same_owner() returns trigger language plpgsql as $$
declare
  acc uuid; cat uuid;
begin
  if tg_table_name = 'transactions' then
    foreach acc in array array[new.account_id, new.to_account_id] loop
      if acc is not null and not exists (select 1 from public.accounts where id = acc and user_id = new.user_id) then raise exception 'foreign account'; end if;
    end loop;
    if new.category_id is not null and not exists (select 1 from public.categories where id = new.category_id and user_id = new.user_id) then raise exception 'foreign category'; end if;
  elsif tg_table_name = 'recurring_transactions' then
    if not exists (select 1 from public.accounts where id = new.account_id and user_id = new.user_id) then raise exception 'foreign account'; end if;
    if new.category_id is not null and not exists (select 1 from public.categories where id = new.category_id and user_id = new.user_id) then raise exception 'foreign category'; end if;
  elsif tg_table_name = 'budgets' then
    if new.category_id is not null and not exists (select 1 from public.categories where id = new.category_id and user_id = new.user_id) then raise exception 'foreign category'; end if;
  elsif tg_table_name = 'debt_payments' then
    if not exists (select 1 from public.debts where id = new.debt_id and user_id = new.user_id) then raise exception 'foreign debt'; end if;
    if new.account_id is not null and not exists (select 1 from public.accounts where id = new.account_id and user_id = new.user_id) then raise exception 'foreign account'; end if;
  elsif tg_table_name = 'goal_contributions' then
    if not exists (select 1 from public.savings_goals where id = new.goal_id and user_id = new.user_id) then raise exception 'foreign goal'; end if;
    if new.account_id is not null and not exists (select 1 from public.accounts where id = new.account_id and user_id = new.user_id) then raise exception 'foreign account'; end if;
  end if;
  return new;
end $$;
create trigger tx_owner before insert or update on public.transactions for each row execute function public.assert_same_owner();
create trigger rec_owner before insert or update on public.recurring_transactions for each row execute function public.assert_same_owner();
create trigger bud_owner before insert or update on public.budgets for each row execute function public.assert_same_owner();
create trigger dp_owner before insert or update on public.debt_payments for each row execute function public.assert_same_owner();
create trigger gc_owner before insert or update on public.goal_contributions for each row execute function public.assert_same_owner();

-- Profiles: read own row; update own non-privileged columns only (plan and role cannot be self-edited).
alter table public.profiles enable row level security; alter table public.profiles force row level security;
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (full_name, currency, language, theme, week_start) on public.profiles to authenticated;

-- Subscriptions and usage: users read their own; only admins / service role write.
alter table public.subscriptions enable row level security;
create policy subs_select_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy subs_admin_all on public.subscriptions for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.usage_events enable row level security;
create policy usage_insert_own on public.usage_events for insert to authenticated with check (user_id = (select auth.uid()));
create policy usage_admin_read on public.usage_events for select to authenticated using (public.is_admin());

-- Reference data: readable by any signed-in user; writable by admins.
do $$
declare t text;
begin
  foreach t in array array['plans','promotions','currencies','exchange_rates','tenants']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%1$s_read" on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy "%1$s_admin_write" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ===== migrations/0003_new_user.sql =====
-- On sign-up: create the profile and seed default categories and accounts for the new user.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, language)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), ''), case when new.raw_user_meta_data->>'language' = 'en' then 'en' else 'ar' end);

  insert into public.accounts (id, user_id, key, type) values
    (gen_random_uuid(), new.id, 'cash', 'cash'), (gen_random_uuid(), new.id, 'bank', 'bank');

  insert into public.categories (id, user_id, key, kind, icon, color)
  select gen_random_uuid(), new.id, k, kind, icon, color from (values
    ('food','expense','utensils','#F59E0B'), ('transport','expense','car','#3B82F6'), ('housing','expense','home','#14243A'),
    ('bills','expense','zap','#0EA5E9'), ('health','expense','heart-pulse','#EF4444'), ('shopping','expense','shopping-bag','#EC4899'),
    ('education','expense','graduation-cap','#8B5CF6'), ('entertainment','expense','clapperboard','#F97316'), ('other_expense','expense','circle-dollar-sign','#64748B'),
    ('salary','income','briefcase','#16A085'), ('freelance','income','laptop','#14B8A6'), ('business','income','store','#84CC16'), ('other_income','income','circle-dollar-sign','#64748B')
  ) as d(k, kind, icon, color);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Keep profiles.plan in sync with the active subscription (admin / webhook writes subscriptions, never the client).
create or replace function public.sync_plan() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set plan = coalesce((
    select plan_id from public.subscriptions where user_id = new.user_id and status in ('active','trialing')
      and (current_period_end is null or current_period_end > now()) order by created_at desc limit 1), 'free')
  where id = new.user_id;
  return new;
end $$;
create trigger subs_sync_plan after insert or update on public.subscriptions for each row execute function public.sync_plan();

-- ===== migrations/0004_dev_simulate_plan.sql =====
-- OPTIONAL, DEVELOPMENT ONLY. Lets the Settings page flip Free/Premium without a payment gateway.
-- Enable with NEXT_PUBLIC_ALLOW_PLAN_SIMULATION=true. DELETE THIS FUNCTION before real launch:
--   drop function public.simulate_plan(text);
create or replace function public.simulate_plan(p_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_plan not in ('free','premium') then raise exception 'bad plan'; end if;
  update public.profiles set plan = p_plan where id = auth.uid();
end $$;
revoke all on function public.simulate_plan(text) from public;
grant execute on function public.simulate_plan(text) to authenticated;

-- ===== migrations/0005_grants.sql =====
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

-- ===== final check =====
-- Success looks like one row: 'masroofy setup complete' and tables_created = 17.
select 'masroofy setup complete' as result, count(*) as tables_created from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE';
commit;
