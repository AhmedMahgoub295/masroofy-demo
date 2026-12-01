import os
import subprocess
import pgserver

pgserver.get_server('/tmp/pgdata', cleanup_mode=None)
PSQL = os.path.join(os.path.dirname(pgserver.__file__), 'pginstall/bin/psql')
HERE = os.path.expanduser('~/cloud/supabase')
FIX = '/downloads/masroofy-grants-fix.sql'


def run(sql=None, f=None, db='masroofy_fix', role=None):
    args = [PSQL, '-h', '/tmp/pgdata', '-U', 'postgres', '-d', db, '-X', '-A', '-t', '-q']
    if role:
        args += ['-c', f'set role {role}']
    if f:
        args += ['-f', f]
        inp = None
    else:
        args += ['-f', '-']
        inp = sql
    r = subprocess.run(args, input=inp, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()


subprocess.run([PSQL, '-h', '/tmp/pgdata', '-U', 'postgres', '-d', 'postgres', '-c', 'drop database if exists masroofy_fix with (force)'], capture_output=True)
subprocess.run([PSQL, '-h', '/tmp/pgdata', '-U', 'postgres', '-d', 'postgres', '-c', 'create database masroofy_fix'], capture_output=True, check=True)
print('shim   :', run(f=os.path.join(HERE, 'tests/00_supabase_shim.sql'))[0])
print('setup  :', run(f=os.path.join(HERE, 'setup.sql'))[0])

# Simulate his project: tables exist, but the API roles hold no privileges at all.
run("revoke all on all tables in schema public from authenticated; revoke all on all tables in schema public from anon;")
before = run("select has_table_privilege('authenticated','public.profiles','SELECT')::text")
print('before fix, authenticated can select profiles:', before[1])

# What an anon API read looks like before the fix (as the anon role).
anon_before = run("select count(*) from public.profiles", role='anon')
print('anon read before fix:', anon_before[1][:120].replace('\n', ' '))
auth_before = run("select count(*) from public.profiles", role='authenticated')
print('authenticated read before fix:', auth_before[1][:120].replace('\n', ' '))

print('fix rc :', run(f=FIX)[0])
after = run("select has_table_privilege('authenticated','public.profiles','SELECT')::text"
            "||'/'||has_table_privilege('authenticated','public.transactions','INSERT')::text"
            "||'/'||has_table_privilege('anon','public.profiles','SELECT')::text"
            "||'/'||has_column_privilege('authenticated','public.profiles','plan','UPDATE')::text")
print('after fix (auth select/insert, anon select, plan update):', after[1])
auth_after = run("select count(*) from public.profiles", role='authenticated')
print('authenticated read after fix:', auth_after[1][:120].replace('\n', ' '))
anon_after = run("select count(*) from public.profiles", role='anon')
print('anon read after fix:', anon_after[1][:120].replace('\n', ' '))
