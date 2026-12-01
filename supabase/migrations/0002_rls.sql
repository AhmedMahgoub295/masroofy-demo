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
