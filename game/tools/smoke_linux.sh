#!/usr/bin/env bash
# AC-20: the Linux export starts headless, runs 60 frames and logs no error. Uses a throwaway data directory.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="$ROOT/build/linux/fokus-quest.x86_64"
[ -x "$BIN" ] || { echo "missing $BIN: run bash game/tools/export.sh linux" >&2; exit 2; }
TMP="$(mktemp -d)"; LOG="$TMP/log.txt"
trap 'rm -rf "$TMP"' EXIT
XDG_DATA_HOME="$TMP" timeout 60 "$BIN" --headless --quit-after 60 >"$LOG" 2>&1 || { cat "$LOG"; exit 1; }
if grep -E "ERROR|SCRIPT ERROR|WARNING|Parse Error" "$LOG"; then echo "smoke_linux: errors in log" >&2; exit 1; fi
echo "smoke_linux: ok"
