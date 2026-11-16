#!/usr/bin/env bash
# Apply supabase/migrations to a throwaway database and run supabase/tests.
#
#   PGURL=postgresql://postgres:postgres@localhost:5432/postgres tools/test_supabase.sh
#
# PGURL must point at a PostgreSQL server where the user may create databases
# and roles (CI uses a postgres service container). A database named
# salvo_supabase_test is created, used and dropped. Roles anon and
# authenticated are created if missing.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PGURL:?set PGURL to a PostgreSQL connection URL}"
db=salvo_supabase_test
base="${PGURL%/*}"
psql() { command psql -X -q -v ON_ERROR_STOP=1 "$@"; }

psql "$PGURL" -c "drop database if exists $db" -c "create database $db"
trap 'psql "$PGURL" -c "drop database if exists $db" >/dev/null' EXIT
# Roles are cluster-wide: drop leftovers from an earlier run first.
psql "$PGURL" -c "drop role if exists anon" -c "drop role if exists authenticated" 2>/dev/null || true

psql "$base/$db" -f supabase/tests/auth_stub.sql
for f in supabase/migrations/*.sql; do
  echo "applying $f"
  psql "$base/$db" -f "$f"
done
for f in supabase/tests/*_test.sql; do
  echo "running $f"
  psql "$base/$db" -f "$f"
done
