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
