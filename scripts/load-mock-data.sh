#!/usr/bin/env bash
# Loads all mock seeds into the LOCAL Supabase database (never the shared project).
# Usage, from the repo root:  npx supabase db reset && bash scripts/load-mock-data.sh
set -euo pipefail
DB=$(docker ps --format '{{.Names}}' | grep supabase_db | head -n1)
[ -n "$DB" ] || { echo "local Supabase is not running (supabase start)"; exit 1; }
npx tsx scripts/gen-mock-rooms-sql.ts
npx tsx scripts/gen-mock-bookings-sql.ts
npx tsx scripts/gen-mock-histories-sql.ts
for f in supabase/seeds/mock_rooms.sql supabase/seeds/mock_bookings.sql supabase/seeds/mock_histories.sql supabase/tests/mock_conflicts.sql; do
  echo "== $f"
  docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 < "$f"
done
