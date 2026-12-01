#!/usr/bin/env python3
"""Runs supabase/setup.sql on a throwaway Postgres (pgserver, pip install pgserver) behind a Supabase-like role/auth shim,
then checks that one user can never read, change or reference another user's rows. Prints PASS/FAIL per check."""
import json, os, re, subprocess, sys, uuid
import pgserver
HERE = os.path.dirname(os.path.abspath(__file__))
srv = pgserver.get_server('/tmp/pgdata', cleanup_mode=None)
PSQL = os.path.join(os.path.dirname(pgserver.__file__), 'pginstall/bin/psql')
HOST = '/tmp/pgdata'; DB = 'masroofy_test'
def psql(sql=None, f=None, db=DB, role=None, sub=None, stop=False):
    pre = ''
    if role: pre = f"set role {role}; select set_config('request.jwt.claims', '{json.dumps({'sub': sub, 'role': role}) if sub else '{}'}', false) \\g /dev/null\n"
    args = [PSQL, '-h', HOST, '-U', 'postgres', '-d', db, '-X', '-A', '-t', '-q'] + (['-v', 'ON_ERROR_STOP=1'] if stop else [])
    if f: args += ['-f', f]; inp = None
    else: args += ['-f', '-']; inp = pre + sql
    r = subprocess.run(args, input=inp, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()
subprocess.run([PSQL, '-h', HOST, '-U', 'postgres', '-d', 'postgres', '-c', f'drop database if exists {DB} with (force)'], capture_output=True)
subprocess.run([PSQL, '-h', HOST, '-U', 'postgres', '-d', 'postgres', '-c', f'create database {DB}'], capture_output=True, check=True)
# roles are cluster-wide: drop leftovers from a previous run
psql("do $$ declare r text; begin foreach r in array array['authenticator','anon','authenticated','service_role'] loop begin execute format('drop owned by %I', r); exception when others then null; end; execute format('drop role if exists %I', r); end loop; end $$;", db='postgres')
fails = 0
def check(name, ok, detail=''):
    global fails; fails += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + name + ('' if ok else '  -> ' + detail))
rc, out = psql(f=os.path.join(HERE, '00_supabase_shim.sql'), stop=True); check('shim loads', rc == 0, out)
rc, out = psql(f=os.path.join(HERE, '..', 'setup.sql'), stop=True); check('setup.sql runs in one go on an empty database', rc == 0, out[-600:])
A, B = str(uuid.uuid4()), str(uuid.uuid4())
psql(f"insert into auth.users (id,email,raw_user_meta_data) values ('{A}','a@x.test','{{\"full_name\":\"Alice\",\"language\":\"en\"}}'),('{B}','b@x.test','{{\"name\":\"Google Bob\"}}')")
def q(who, sql): return psql(sql, role='authenticated', sub=who)
def val(who, sql): return q(who, sql)[1].splitlines()[-1] if q(who, sql)[1] else ''
n = lambda who, t: int(val(who, f'select count(*) from public.{t}'))
check('sign-up trigger: profile + 2 accounts + 13 categories for A', psql(f"select (select count(*) from profiles where id='{A}')||'/'||(select count(*) from accounts where user_id='{A}')||'/'||(select count(*) from categories where user_id='{A}')")[1] == '1/2/13')
check('Google-style metadata (name) fills profile name', psql(f"select full_name from profiles where id='{B}'")[1] == 'Google Bob')
accA = psql(f"select id from accounts where user_id='{A}' limit 1")[1]; accB = psql(f"select id from accounts where user_id='{B}' limit 1")[1]
catA = psql(f"select id from categories where user_id='{A}' limit 1")[1]
txA = str(uuid.uuid4())
rc, out = q(A, f"insert into transactions (id,type,amount,account_id,date,description) values ('{txA}','expense',50,'{accA}','2026-12-01','secret lunch')")
check('A can insert own transaction (user_id defaults to auth.uid())', rc == 0 and 'ERROR' not in out, out)
check('A sees 1 transaction', n(A, 'transactions') == 1)
check('B sees 0 transactions', n(B, 'transactions') == 0)
check('B sees only own 13 categories, 2 accounts', n(B, 'categories') == 13 and n(B, 'accounts') == 2)
check("B cannot read A's row by id", val(B, f"select count(*) from transactions where id='{txA}'") == '0')
check("B UPDATE of A's row changes nothing", 'UPDATE 0' in q(B, f"update transactions set description='hacked' where id='{txA}'")[1] or q(B, f"select 1")[0] == 0 and psql(f"select description from transactions where id='{txA}'")[1] == 'secret lunch')
check("A's row is untouched after B's update attempt", psql(f"select description from transactions where id='{txA}'")[1] == 'secret lunch')
q(B, f"delete from transactions where id='{txA}'")
check("B DELETE of A's row removes nothing", psql(f"select count(*) from transactions where id='{txA}'")[1] == '1')
out = q(B, f"insert into debts (id,direction,party,amount,user_id,date) values ('{uuid.uuid4()}','payable','p',1,'{A}','2026-12-01')")[1]
check('B cannot insert a row as user A (RLS with check)', 'row-level security' in out, out)
out = q(B, f"insert into transactions (id,type,amount,account_id,date) values ('{uuid.uuid4()}','expense',1,'{accA}','2026-12-01')")[1]
check("B cannot point own transaction at A's account", 'foreign account' in out, out)
out = q(B, f"insert into transactions (id,type,amount,account_id,category_id,date) values ('{uuid.uuid4()}','expense',1,'{accB}','{catA}','2026-12-01')")[1]
check("B cannot use A's category", 'foreign category' in out, out)
out = q(B, f"insert into budgets (id,category_id,amount) values ('{uuid.uuid4()}','{catA}',100)")[1]
check("B cannot create a budget on A's category", 'foreign category' in out, out)
out = q(B, f"insert into recurring_transactions (id,type,amount,account_id,frequency,start_date,next_date) values ('{uuid.uuid4()}','expense',5,'{accA}','monthly','2026-12-01','2026-12-01')")[1]
check("B cannot create a recurring rule on A's account", 'foreign account' in out, out)
debtA = str(uuid.uuid4()); goalA = str(uuid.uuid4())
q(A, f"insert into debts (id,direction,party,amount,date) values ('{debtA}','payable','X',100,'2026-12-01'); insert into savings_goals (id,name,target) values ('{goalA}','G',500)")
out = q(B, f"insert into debt_payments (id,debt_id,amount,date) values ('{uuid.uuid4()}','{debtA}',10,'2026-12-01')")[1]
check("B cannot pay A's debt", 'foreign debt' in out, out)
out = q(B, f"insert into goal_contributions (id,goal_id,amount,date) values ('{uuid.uuid4()}','{goalA}',10,'2026-12-01')")[1]
check("B cannot add to A's goal", 'foreign goal' in out, out)
q(A, f"update transactions set user_id='{B}' where id='{txA}'")
check('A cannot hand a row to B by changing user_id', psql(f"select user_id from transactions where id='{txA}'")[1] == A)
check('B cannot see A in profiles', n(B, 'profiles') == 1)
out = q(B, f"update profiles set plan='premium' where id='{B}'")[1]
check('user cannot self-upgrade plan (column privilege)', 'permission denied' in out, out)
out = q(B, f"update profiles set role='admin' where id='{B}'")[1]
check('user cannot make themselves admin', 'permission denied' in out, out)
q(B, f"update profiles set full_name='Bob' where id='{B}'")
check('user can edit own name', psql(f"select full_name from profiles where id='{B}'")[1] == 'Bob')
q(B, f"update profiles set full_name='pwned' where id='{A}'")
check("B cannot edit A's profile", psql(f"select full_name from profiles where id='{A}'")[1] == 'Alice')
out = q(B, f"insert into subscriptions (user_id,plan_id) values ('{B}','premium')")[1]
check('user cannot grant themselves a subscription', 'row-level security' in out, out)
out = q(B, f"insert into usage_events (user_id,event) values ('{A}','x')")[1]
check('authenticated can select and write the data tables', psql("select has_table_privilege('authenticated','public.profiles','SELECT')::text||has_table_privilege('authenticated','public.transactions','INSERT')::text||has_table_privilege('authenticated','public.budgets','UPDATE')::text")[1] == 'truetruetrue')
check('anon has no privileges on data tables', psql("select has_table_privilege('anon','public.profiles','SELECT')::text||has_table_privilege('anon','public.transactions','SELECT')::text")[1] == 'falsefalse')
check('profiles update is column-limited for authenticated', psql("select has_column_privilege('authenticated','public.profiles','full_name','UPDATE')::text||has_column_privilege('authenticated','public.profiles','plan','UPDATE')::text||has_column_privilege('authenticated','public.profiles','role','UPDATE')::text")[1] == 'truefalsefalse')
check("user cannot log events as someone else", 'row-level security' in out, out)
check('plans readable by signed-in users', n(B, 'plans') == 2)
out = q(B, "update plans set name_en='Free!' where id='free'")[1]
check('plans not writable by users', psql("select name_en from plans where id='free'")[1] == 'Free', out)
out = q(B, "insert into currencies values ('XXX','x','x',2)")[1]
check('currencies not writable by users', 'row-level security' in out or 'permission' in out, out)
rc, out = psql('select count(*) from transactions', role='anon', sub=None)
check('anonymous role cannot read transactions', 'permission denied' in out or out.endswith('0'), out)
out = psql(f"insert into transactions (id,type,amount,account_id,user_id,date) values ('{uuid.uuid4()}','expense',1,'{accA}','{A}','2026-12-01')", role='anon')[1]
check('anonymous role cannot insert', 'ERROR' in out, out)
rc, out = psql('select count(*) from profiles', role='anon'); check('anonymous role cannot read profiles', 'permission denied' in out or out.endswith('0'), out)
check('simulate_plan only changes caller', (q(B, "select simulate_plan('premium')"), psql(f"select plan from profiles where id='{B}'")[1], psql(f"select plan from profiles where id='{A}'")[1]) [1:] == ('premium', 'free'))
out = q(B, "select simulate_plan('admin')")[1]; check('simulate_plan rejects other values', 'bad plan' in out, out)
psql(f"delete from auth.users where id='{B}'")
check('deleting a user removes all their rows', psql(f"select (select count(*) from accounts where user_id='{B}')+(select count(*) from profiles where id='{B}')")[1] == '0')
print('\nFAILED' if fails else '\nALL PASSED', fails)
sys.exit(1 if fails else 0)
