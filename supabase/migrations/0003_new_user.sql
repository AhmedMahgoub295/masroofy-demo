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
