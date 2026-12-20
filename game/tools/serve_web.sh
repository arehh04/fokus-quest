#!/usr/bin/env bash
# Starts or stops the isolated game stack (compose project conf-game, game on http://localhost:8090, db on 127.0.0.1:55432).
#   serve_web.sh up [web-debug|web]   export (if missing) and start; web-debug is the default because web_acceptance.mjs needs the hook
#   serve_web.sh down                 remove containers, network, volume and the two game images
# It never touches the owner's `conf` project (port 8080) or its images (fokus-quest-api:latest, fokus-quest:latest).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROJECT="conf-game"
[ "$PROJECT" = "conf-game" ] || { echo "refusing compose project $PROJECT" >&2; exit 2; }
dc() { docker compose -f "$ROOT/docker-compose.yml" -f "$ROOT/docker/compose.game.yml" -p "$PROJECT" "$@"; }
export GAME_PORT="${GAME_PORT:-8090}"
cd "$ROOT"
case "${1:-}" in
  up)
    VARIANT="${2:-web-debug}"
    case "$VARIANT" in web|web-debug) ;; *) echo "variant must be web or web-debug" >&2; exit 64 ;; esac
    bash game/tools/export.sh "$VARIANT"
    export GAME_EXPORT_DIR="build/$VARIANT"
    # Refuse to start when a provider variable would reach the stack (AC-41).
    if dc config | grep -qE 'LLM_|NEBIUS_'; then echo "provider variable in the game stack config" >&2; exit 1; fi
    # migrate and api share one image tag; building them in one parallel `up --build` races on that tag.
    dc build api game
    dc up -d --no-build db migrate api game
    for _ in $(seq 1 60); do
      if curl -fsS "http://localhost:$GAME_PORT/api/v1/ready" >/dev/null 2>&1; then echo "game stack ready on http://localhost:$GAME_PORT ($VARIANT)"; exit 0; fi
      sleep 2
    done
    echo "game stack did not become ready" >&2; dc logs --tail 40 >&2 || true; exit 1 ;;
  down)
    dc down -v --remove-orphans
    docker image rm fokus-quest-api-game:dev fokus-quest-game:dev 2>/dev/null || true ;;
  *) echo "usage: serve_web.sh up [web-debug|web] | down" >&2; exit 64 ;;
esac
