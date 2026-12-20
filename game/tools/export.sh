#!/usr/bin/env bash
# Usage: export.sh <web|linux|windows|android-debug>. Output goes to <repo>/build/<target>/ (absolute paths).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${1:-}"
case "$TARGET" in
  web)           FILE="index.html" ;;
  linux)         FILE="fokus-quest.x86_64" ;;
  windows)       FILE="fokus-quest.exe" ;;
  android-debug) FILE="fokus-quest-debug.apk" ;;
  *) echo "usage: export.sh <web|linux|windows|android-debug>" >&2; exit 64 ;;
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
"$GODOT" --headless --path "$ROOT/game" --export-debug "$TARGET" "$OUT/$FILE"
test -s "$OUT/$FILE"
echo "exported $OUT/$FILE"
