#!/usr/bin/env bash
# Installs Godot, export templates, JDK 17 and the Android SDK into <repo>/.tools (git-ignored).
# Downloads resume after an interruption and every archive is verified against a pinned hash.
# Android SDK licences are accepted with `sdkmanager --licenses` (needed to install the SDK).
# No secret is printed. The debug keystore password is written only to .tools/env.game (git-ignored).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TOOLS="$ROOT/.tools"
CACHE="$TOOLS/cache"
mkdir -p "$CACHE"

GODOT_VERSION="$(tr -d '[:space:]' < "$ROOT/game/.godot-version")"   # e.g. 4.8-stable
GODOT_ZIP="Godot_v${GODOT_VERSION}_linux.x86_64.zip"
GODOT_TPZ="Godot_v${GODOT_VERSION}_export_templates.tpz"
GODOT_BASE="https://github.com/godotengine/godot-builds/releases/download/${GODOT_VERSION}"
# Pinned hashes. Godot publishes SHA-512 for the 4.8-stable files; the others are SHA-256.
GODOT_ZIP_SHA512="3b56f9fe8f0ea24c9af9ed820d6f7897664aef4aa0fba5fa8cfc2ed6022782bba1a7a1ca69b940e680b0e942b3e154c651db1609c9eb9c96f31f2fad8352193b"
GODOT_TPZ_SHA512="1a9f118018565249d83751c9278940b08c1c00bf5c02951a55741a122cefed497fe7178832ec3818b3887f7adab03b0e4f07b0526080325292d2a08679f7e307"

JDK_TAR="OpenJDK17U-jdk_x64_linux_hotspot_17.0.21.1_2.tar.gz"
JDK_URL="https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/${JDK_TAR}"
JDK_SHA256="0b0ac5eab6db6abaec68c9913bcddb31321e5da411c45073d520d9c125e6f7b4"

CMDTOOLS_ZIP="commandlinetools-linux-11076708_latest.zip"
CMDTOOLS_URL="https://dl.google.com/android/repository/${CMDTOOLS_ZIP}"
CMDTOOLS_SHA256="2d2d50857e4eb553af5a6dc3ad507a17adf43d115264b1afc116f95c92e5e258"  # SHA-1 d313adb7... matches Google's repository2-3.xml

# cmdline-tools;latest is installed from the verified zip above.
SDK_PACKAGES=("platform-tools" "build-tools;36.1.0" "platforms;android-36" "ndk;29.0.14206865" "cmake;3.22.1")

fetch() { # url file algo hash
  local url="$1" file="$CACHE/$2" algo="$3" want="$4" got
  for attempt in 1 2 3 4 5 6 7 8; do
    if [ -f "$file" ] && got="$("${algo}sum" "$file" | cut -d' ' -f1)" && [ "$got" = "$want" ]; then
      echo "ok  $2 ($algo verified)"; return 0
    fi
    echo "get $2 (attempt $attempt)"
    curl -fL --retry 3 -C - -o "$file" "$url" || true
    got="$("${algo}sum" "$file" | cut -d' ' -f1)"
    if [ "$got" != "$want" ] && [ "$attempt" -ge 3 ]; then rm -f "$file"; fi
  done
  echo "hash check failed for $2" >&2; return 1
}

unzip_py() { python3 - "$1" "$2" <<'PY'
import sys, zipfile, os
z = zipfile.ZipFile(sys.argv[1]); dest = sys.argv[2]
for info in z.infolist():
    z.extract(info, dest)
    mode = info.external_attr >> 16
    if mode: os.chmod(os.path.join(dest, info.filename), mode & 0o777)
PY
}

# Godot editor
if [ ! -x "$TOOLS/godot/godot" ]; then
  fetch "$GODOT_BASE/$GODOT_ZIP" "$GODOT_ZIP" sha512 "$GODOT_ZIP_SHA512"
  mkdir -p "$TOOLS/godot"; unzip_py "$CACHE/$GODOT_ZIP" "$TOOLS/godot"
  mv "$TOOLS/godot/Godot_v${GODOT_VERSION}_linux.x86_64" "$TOOLS/godot/godot"
fi

# Export templates (folder name uses the version with "-stable" turned into ".stable")
TPL_DIR="$TOOLS/config/../data/godot/export_templates/${GODOT_VERSION/-/.}"
if [ ! -f "$TPL_DIR/web_nothreads_release.zip" ]; then
  fetch "$GODOT_BASE/$GODOT_TPZ" "$GODOT_TPZ" sha512 "$GODOT_TPZ_SHA512"
  mkdir -p "$TOOLS/tpl_tmp" "$TPL_DIR"; unzip_py "$CACHE/$GODOT_TPZ" "$TOOLS/tpl_tmp"
  cp -r "$TOOLS/tpl_tmp/templates/." "$TPL_DIR/"; rm -rf "$TOOLS/tpl_tmp"
fi

# JDK 17
if [ ! -x "$TOOLS/jdk/bin/keytool" ]; then
  fetch "$JDK_URL" "$JDK_TAR" sha256 "$JDK_SHA256"
  mkdir -p "$TOOLS/jdk"; tar -xzf "$CACHE/$JDK_TAR" -C "$TOOLS/jdk" --strip-components=1
fi
export JAVA_HOME="$TOOLS/jdk"; export PATH="$JAVA_HOME/bin:$PATH"

# Android SDK
SDK="$TOOLS/android-sdk"
if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  fetch "$CMDTOOLS_URL" "$CMDTOOLS_ZIP" sha256 "$CMDTOOLS_SHA256"
  mkdir -p "$SDK/cmdline-tools" "$TOOLS/cmd_tmp"; unzip_py "$CACHE/$CMDTOOLS_ZIP" "$TOOLS/cmd_tmp"
  rm -rf "$SDK/cmdline-tools/latest"; mv "$TOOLS/cmd_tmp/cmdline-tools" "$SDK/cmdline-tools/latest"; rm -rf "$TOOLS/cmd_tmp"
fi
SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
yes | "$SDKM" --sdk_root="$SDK" --licenses >/dev/null 2>&1 || true
"$SDKM" --sdk_root="$SDK" "${SDK_PACKAGES[@]}" >/dev/null   # sdkmanager verifies each package checksum itself

# Debug keystore and env file (git-ignored, never printed)
KS="$TOOLS/debug.keystore"; ENVF="$TOOLS/env.game"
if [ ! -f "$KS" ]; then
  PW="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 20)"
  keytool -genkeypair -v -keystore "$KS" -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PW" -keypass "$PW" -dname "CN=Fokus Quest Debug,O=Debug,C=US" >/dev/null 2>&1
  umask 077
  { echo "export GODOT_ANDROID_KEYSTORE_DEBUG_PATH=$KS"
    echo "export GODOT_ANDROID_KEYSTORE_DEBUG_USER=androiddebugkey"
    echo "export GODOT_ANDROID_KEYSTORE_DEBUG_PASSWORD=$PW"; } > "$ENVF"
fi

# Editor settings so headless export finds the SDK and JDK (XDG dirs live under .tools).
# Godot reads editor_settings-<major>.<minor>.tres; patch the two keys in place.
CFG="$TOOLS/config/godot"; mkdir -p "$CFG"
ES="$CFG/editor_settings-${GODOT_VERSION%%-*}.tres"
[ -f "$ES" ] || printf '[gd_resource type="EditorSettings" format=3]\n\n[resource]\n' > "$ES"
sed -i '/^export\/android\/\(java_sdk_path\|android_sdk_path\) *=/d' "$ES"
printf 'export/android/java_sdk_path = "%s"\nexport/android/android_sdk_path = "%s"\n' "$TOOLS/jdk" "$SDK" >> "$ES"
echo "tools ready in $TOOLS"
