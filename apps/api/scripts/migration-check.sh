#!/usr/bin/env bash
# Checks db/migrations against a throwaway Postgres in the isolated compose project `conf-game`.
# It never uses the owner's `conf` project or port 8080. The conf-game database holds no data worth keeping:
# it is created empty here and removed at the end (down -v), so there is nothing to back up.
#   1. migrate and seed twice (the second run proves idempotence)
#   2. insert with activity_type 'match_board' works, 'bogus' fails, five board level rows exist
# Not part of `npm test`. Usage: bash apps/api/scripts/migration-check.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PROJECT="conf-game"
PORT="${GAME_DB_PORT:-55432}"
USER_="${POSTGRES_USER:-fokusquest}"
DB_="${POSTGRES_DB:-fokusquest}"
PASS_="${POSTGRES_PASSWORD:-fokusquest_local}"

[ "$PROJECT" = "conf-game" ] || { echo "refusing project $PROJECT" >&2; exit 2; }
dc() { docker compose -f "$ROOT/docker-compose.yml" -f "$ROOT/docker/compose.game.yml" -p "$PROJECT" "$@"; }
psql_() { dc exec -T db psql -v ON_ERROR_STOP=1 -U "$USER_" -d "$DB_" "$@"; }

cleanup() { dc down -v >/dev/null 2>&1 || true; }
trap cleanup EXIT

cd "$ROOT"
dc down -v >/dev/null 2>&1 || true
GAME_DB_PORT="$PORT" dc up -d --wait db

export DATABASE_URL="postgres://$USER_:$PASS_@127.0.0.1:$PORT/$DB_"
echo "== migrate and seed, first run"
npm run db:migrate
echo "== migrate and seed, second run (idempotent)"
npm run db:migrate

echo "== constraint accepts match_board"
psql_ -c "BEGIN; INSERT INTO levels (id, world_id, sort_order, title, activity_type, min_items, max_items)
          VALUES ('check-ok', 'faith-village', 99, 'check', 'match_board', 1, 1); ROLLBACK;" >/dev/null

echo "== constraint rejects bogus"
if psql_ -c "BEGIN; INSERT INTO levels (id, world_id, sort_order, title, activity_type, min_items, max_items)
             VALUES ('check-bad', 'faith-village', 98, 'check', 'bogus', 1, 1); ROLLBACK;" >/dev/null 2>&1; then
  echo "FAIL: activity_type 'bogus' was accepted" >&2
  exit 1
fi

echo "== seeded rows"
boards="$(psql_ -At -c "SELECT count(*) FROM levels WHERE activity_type = 'match_board'")"
total="$(psql_ -At -c "SELECT count(*) FROM levels")"
[ "$boards" = "5" ] && [ "$total" = "10" ] || { echo "FAIL: expected 5 match_board of 10 levels, got $boards of $total" >&2; exit 1; }

echo "migration-check OK"
