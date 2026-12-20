#!/usr/bin/env bash
# AC-22: every pack under game/assets/third_party has LICENSE.txt, source.txt and a row in THIRD_PARTY_ASSETS.md that names
# its directory and every file in it. Every row that names a third_party directory must point at a directory that exists.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TP="$ROOT/game/assets/third_party"
DOC="$ROOT/THIRD_PARTY_ASSETS.md"
fail=0
err() { echo "check_assets: $*" >&2; fail=1; }
[ -f "$DOC" ] || { echo "check_assets: THIRD_PARTY_ASSETS.md missing" >&2; exit 1; }
for dir in "$TP"/*/; do
  [ -d "$dir" ] || continue
  name="$(basename "$dir")"
  for req in LICENSE.txt source.txt; do
    [ -s "$dir$req" ] || err "$name: $req missing or empty"
  done
  row="$(grep -F "game/assets/third_party/$name/" "$DOC" || true)"
  [ -n "$row" ] || { err "$name: no row in THIRD_PARTY_ASSETS.md"; continue; }
  while IFS= read -r f; do
    base="$(basename "$f")"
    case "$base" in LICENSE.txt|source.txt|*.import|*.uid) continue ;; esac
    grep -qF "$base" <<<"$row" || err "$name: file $base not listed in its row"
  done < <(find "$dir" -type f | sort)
done
while IFS= read -r ref; do
  [ -d "$ROOT/$ref" ] || err "row points at missing directory $ref"
done < <(grep -o 'game/assets/third_party/[A-Za-z0-9._-]*/' "$DOC" | sort -u)
# Nothing outside own/ and third_party/ may hold assets.
for d in "$ROOT"/game/assets/*/; do
  case "$(basename "$d")" in own|third_party) ;; *) err "unexpected asset directory $(basename "$d")" ;; esac
done
[ "$fail" -eq 0 ] && echo "check_assets: ok"
exit "$fail"
