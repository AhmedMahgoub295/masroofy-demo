#!/bin/sh
# Builds supabase/setup.sql: ONE file to paste into the Supabase SQL editor on a fresh project.
cd "$(dirname "$0")/../supabase" || exit 1
{
  echo "-- Masroofy | مصروفي: complete database setup for a FRESH Supabase project."
  echo "-- Paste this whole file into Supabase > SQL Editor > New query > Run. Run it once."
  echo "-- Generated from supabase/migrations/*.sql by scripts/build-sql.sh. Do not edit by hand."
  echo "-- Everything below runs as ONE transaction: if any statement fails, nothing is applied and it is safe to fix and re-run."
  echo "begin;"
  for f in migrations/*.sql; do echo; echo "-- ===== $f ====="; cat "$f"; done
  echo
  echo "-- ===== final check ====="
  echo "-- Success looks like one row: 'masroofy setup complete' and tables_created = 17."
  echo "select 'masroofy setup complete' as result, count(*) as tables_created from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE';"
  echo "commit;"
} > setup.sql
wc -l setup.sql
