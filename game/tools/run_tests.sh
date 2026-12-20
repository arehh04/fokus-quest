#!/usr/bin/env bash
# Runs the GUT suite headless. Exit code is GUT's exit code.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export XDG_CONFIG_HOME="$ROOT/.tools/config" XDG_DATA_HOME="$ROOT/.tools/data" XDG_CACHE_HOME="$ROOT/.tools/cache-xdg"
GODOT="$ROOT/.tools/godot/godot"
[ -x "$GODOT" ] || { echo "Godot missing: run bash game/tools/install_tools.sh" >&2; exit 2; }
# Import once so class_name scripts and resources are registered on a fresh checkout.
"$GODOT" --headless --path "$ROOT/game" --import >/dev/null 2>&1 || true
"$GODOT" --headless --path "$ROOT/game" -s res://addons/gut/gut_cmdln.gd -gconfig=res://.gutconfig.json -gexit
