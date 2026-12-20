#!/usr/bin/env bash
# Runs the main scene headless for 60 frames and fails when the log holds an error, a script error or a warning from the game.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export XDG_CONFIG_HOME="$ROOT/.tools/config" XDG_DATA_HOME="$ROOT/.tools/data" XDG_CACHE_HOME="$ROOT/.tools/cache-xdg"
GODOT="$ROOT/.tools/godot/godot"
[ -x "$GODOT" ] || { echo "Godot missing: run bash game/tools/install_tools.sh" >&2; exit 2; }
"$GODOT" --headless --path "$ROOT/game" --import >/dev/null 2>&1 || true
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
"$GODOT" --headless --path "$ROOT/game" --quit-after 60 >"$LOG" 2>&1 || { cat "$LOG"; exit 1; }
if grep -E "ERROR|SCRIPT ERROR|WARNING|Parse Error" "$LOG"; then
  echo "smoke_main: the main scene logged errors or warnings" >&2
  exit 1
fi
echo "smoke_main: ok"
