#!/usr/bin/env bash
# Usage: export.sh <web|web-debug|linux|windows|android-debug>. Output goes to <repo>/build/<target>/ (absolute paths).
# web, linux and windows are release exports; web-debug (compiles in window.fokusTest) and android-debug are debug exports.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${1:-}"
case "$TARGET" in
  web)           FILE="index.html";  MODE="--export-release" ;;
  web-debug)     FILE="index.html";  MODE="--export-debug" ;;
  linux)         FILE="fokus-quest.x86_64"; MODE="--export-release" ;;
  windows)       FILE="fokus-quest.exe"; MODE="--export-release" ;;
  android-debug) FILE="fokus-quest-debug.apk"; MODE="--export-debug" ;;
  *) echo "usage: export.sh <web|web-debug|linux|windows|android-debug>" >&2; exit 64 ;;
esac
export XDG_CONFIG_HOME="$ROOT/.tools/config" XDG_DATA_HOME="$ROOT/.tools/data" XDG_CACHE_HOME="$ROOT/.tools/cache-xdg"
export JAVA_HOME="$ROOT/.tools/jdk" ANDROID_HOME="$ROOT/.tools/android-sdk"
export PATH="$JAVA_HOME/bin:$PATH"
if [ "$TARGET" = "android-debug" ]; then
  [ -f "$ROOT/.tools/env.game" ] || { echo "missing .tools/env.game: run install_tools.sh" >&2; exit 2; }
  # shellcheck disable=SC1091
  source "$ROOT/.tools/env.game"
fi
GODOT="$ROOT/.tools/godot/godot"
OUT="$ROOT/build/$TARGET"
mkdir -p "$OUT"
"$GODOT" --headless --path "$ROOT/game" --import >/dev/null 2>&1 || true
"$GODOT" --headless --path "$ROOT/game" "$MODE" "$TARGET" "$OUT/$FILE"
test -s "$OUT/$FILE"
# The debug hook must exist only in web-debug. The pck directory lists every packed path in clear text.
PCK="$(ls "$OUT"/*.pck 2>/dev/null | head -1 || true)"
if [ -n "$PCK" ]; then
  if grep -qa "debug_hook" "$PCK"; then
    [ "$TARGET" = "web-debug" ] || { echo "debug_hook.gd found in the $TARGET export" >&2; exit 1; }
  else
    [ "$TARGET" != "web-debug" ] || { echo "debug_hook.gd missing from the web-debug export" >&2; exit 1; }
  fi
fi
echo "exported $OUT/$FILE"
