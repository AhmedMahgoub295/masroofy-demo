#!/bin/sh
# Full local check of the Supabase path with NO Supabase account: throwaway Postgres + PostgREST.
#   pip install pgserver ; download postgrest (https://github.com/PostgREST/postgrest/releases) and set POSTGREST=/path/to/postgrest
set -e
cd "$(dirname "$0")/../.."
python3 supabase/tests/rls_test.py
python3 - <<'PY' 2>/dev/null
import pgserver, os
pgserver.get_server('/tmp/pgdata', cleanup_mode=None).psql("\\c masroofy_test\ninsert into auth.users (id,email) values ('00000000-0000-4000-8000-00000000000a','a@x.test'),('00000000-0000-4000-8000-00000000000b','b@x.test');")
PY
"${POSTGREST:-postgrest}" supabase/tests/postgrest.conf > /tmp/postgrest.log 2>&1 &
PID=$!
node supabase/tests/proxy.mjs &
PX=$!
trap "kill $PID $PX 2>/dev/null" EXIT
for i in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null http://127.0.0.1:3400/ && break; sleep 1; done
SB_TEST_URL=http://127.0.0.1:3401 SB_TEST_JWT_SECRET=test-secret-test-secret-test-secret-123456 npx vitest run tests/supabase-repo.test.ts
