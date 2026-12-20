#!/usr/bin/env bash
# Runs every game check. Exit code is non-zero when any check fails.
#   1. compose isolation, part 1 (AC-41): provider variables absent from the game stack config; snapshot of the owner's stack
#   2. vector and content-pack staleness (npm test -w @fokus-quest/shared)
#   3. Arabic scan over game/ (AC-24)
#   4. asset licence check (AC-22)
#   5. main scene smoke run (no errors)
#   6. GUT suite, headless
#   7. compose isolation, part 2 (AC-41): the owner's stack and images are unchanged
# Docker is only asked for `config`, `ps` and `image inspect` here. It never starts, stops or builds anything.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export XDG_CONFIG_HOME="$ROOT/.tools/config" XDG_DATA_HOME="$ROOT/.tools/data" XDG_CACHE_HOME="$ROOT/.tools/cache-xdg"
GODOT="$ROOT/.tools/godot/godot"
[ -x "$GODOT" ] || { echo "Godot missing: run bash game/tools/install_tools.sh" >&2; exit 2; }

GAME_PROJECT="conf-game"
OWNER_PROJECT="conf"
[ "$GAME_PROJECT" = "conf-game" ] || { echo "refusing compose project $GAME_PROJECT" >&2; exit 2; }
game_dc() { docker compose -f "$ROOT/docker-compose.yml" -f "$ROOT/docker/compose.game.yml" -p "$GAME_PROJECT" "$@"; }

owner_snapshot() {
  (cd "$ROOT" && docker compose -p "$OWNER_PROJECT" ps -a --format '{{.Name}} {{.ID}} {{.Image}} {{.State}}' | sort || true)
  docker image inspect --format '{{.RepoTags}} {{.Id}}' fokus-quest-api:latest fokus-quest:latest 2>/dev/null || true
}

echo "== [1/7] compose isolation (before)"
CFG="$(game_dc config)"
grep -q '^name: conf-game$' <<<"$CFG" || { echo "game stack config is not project conf-game" >&2; exit 1; }
grep -q 'fokus-quest-api-game:dev' <<<"$CFG" && grep -q 'fokus-quest-game:dev' <<<"$CFG" \
  || { echo "game stack does not use its own image names" >&2; exit 1; }
for svc in api migrate; do
  img="$(awk -v s="  $svc:" '$0==s{f=1;next} f&&/^  [a-z]/{f=0} f&&/image:/{print $2}' <<<"$CFG")"
  [ "$img" = "fokus-quest-api-game:dev" ] || { echo "service $svc uses image '$img'" >&2; exit 1; }
done
PROVIDER_VARS="$(grep -oE '^#?\s*(LLM_|NEBIUS_)[A-Z_]*' "$ROOT/.env.example" | sed -E 's/^#?\s*//' | sort -u)"
[ -n "$PROVIDER_VARS" ] || { echo "no provider variables found in .env.example" >&2; exit 1; }
for v in $PROVIDER_VARS; do
  if grep -q "$v" <<<"$CFG"; then echo "provider variable $v appears in the game stack config" >&2; exit 1; fi
done
if grep -qE '^\s+env_file:' <<<"$CFG"; then echo "game stack config still has an env_file" >&2; exit 1; fi
BEFORE="$(owner_snapshot)"
echo "$BEFORE" | sed 's/^/   owner: /'

echo "== [2/7] vector and content-pack staleness"
(cd "$ROOT" && npm test -w @fokus-quest/shared --silent)

echo "== [3/7] Arabic scan"
if grep -rlP '[\x{0600}-\x{06FF}\x{0750}-\x{077F}\x{08A0}-\x{08FF}\x{FB50}-\x{FDFF}\x{FE70}-\x{FEFF}]' \
    "$ROOT/game" --include='*.gd' --include='*.json' --include='*.tscn' --include='*.tres' --include='*.svg' --include='*.cfg' \
    --include='*.md' --exclude-dir=.godot --exclude-dir=addons --exclude-dir=third_party; then
  echo "Arabic script found in game files (list above)" >&2; exit 1
fi

echo "== [4/7] asset licences"
bash "$ROOT/game/tools/check_assets.sh"

echo "== [5/7] main scene smoke"
bash "$ROOT/game/tools/smoke_main.sh"

echo "== [6/7] GUT"
"$GODOT" --headless --path "$ROOT/game" --import >/dev/null 2>&1 || true
"$GODOT" --headless --path "$ROOT/game" -s res://addons/gut/gut_cmdln.gd -gconfig=res://.gutconfig.json -gexit

echo "== [7/7] compose isolation (after)"
AFTER="$(owner_snapshot)"
if [ "$BEFORE" != "$AFTER" ]; then
  echo "the owner's conf stack or images changed during the run" >&2
  diff <(echo "$BEFORE") <(echo "$AFTER") >&2 || true
  exit 1
fi
echo "run_tests: all checks passed"
