-- Masroofy | مصروفي — core schema. Run migrations in order (0001 → 0004).
-- Money is numeric(14,2). Every private table carries user_id and is protected by RLS (see 0002).

create extension if not exists "pgcrypto";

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
