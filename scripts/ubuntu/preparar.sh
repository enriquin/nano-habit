#!/usr/bin/env bash
# Instala en Ubuntu (o WSL) lo necesario para compilar la app de Android.
# Se puede repetir: solo descarga lo que falta. No necesita sudo.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/entorno.sh"

for tool in curl git python3 rsync tar xz; do
  command -v "$tool" >/dev/null || { echo "Falta $tool. Instálalo con: sudo apt install curl git python3 rsync tar xz-utils"; exit 1; }
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
descarga() { curl -fsSL --retry 5 "$1" -o "$2"; }

if [ ! -x "$BASE/node/bin/node" ]; then
  echo "Node $NODE_VERSION"
  file="node-v$NODE_VERSION-linux-x64.tar.xz"
  descarga "https://nodejs.org/dist/v$NODE_VERSION/$file" "$TMP/$file"
  descarga "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" "$TMP/sums"
  (cd "$TMP" && grep " $file\$" sums | sha256sum -c -)
  mkdir -p "$BASE/node"
  tar -xJf "$TMP/$file" -C "$BASE/node" --strip-components=1
fi

if [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo "JDK $JDK_MAJOR"
  descarga "https://api.adoptium.net/v3/assets/latest/$JDK_MAJOR/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse" "$TMP/jdk.json"
  info="$(python3 -c 'import json, sys; p = json.load(open(sys.argv[1]))[0]["binary"]["package"]; print(p["link"], p["checksum"])' "$TMP/jdk.json")"
  read -r url sum <<<"$info"
  descarga "$url" "$TMP/jdk.tgz"
  echo "$sum  $TMP/jdk.tgz" | sha256sum -c -
  mkdir -p "$JAVA_HOME"
  tar -xzf "$TMP/jdk.tgz" -C "$JAVA_HOME" --strip-components=1
fi

REPO=https://dl.google.com/android/repository
if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/android" ] || [ ! -f "$ANDROID_HOME/licenses/android-sdk-license" ]; then
  descarga "$REPO/repository2-3.xml" "$TMP/repo.xml"
fi

if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/android" ]; then
  echo "Herramientas de Android"
  info="$(python3 - "$TMP/repo.xml" <<'PY'
import sys
import xml.etree.ElementTree as ET

for package in ET.parse(sys.argv[1]).getroot().iter("remotePackage"):
    if package.get("path") == "cmdline-tools;latest":
        for archive in package.iter("archive"):
            if archive.findtext("host-os") == "linux":
                complete = archive.find("complete")
                print(complete.findtext("url"), complete.findtext("checksum"))
                sys.exit()
sys.exit("No encuentro las herramientas de Android para Linux")
PY
)"
  read -r url sum <<<"$info"
  descarga "$REPO/$url" "$TMP/tools.zip"
  echo "$sum  $TMP/tools.zip" | sha1sum -c -
  python3 -m zipfile -e "$TMP/tools.zip" "$TMP/tools"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  mv "$TMP/tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  chmod +x "$ANDROID_HOME/cmdline-tools/latest/bin/"*
fi

if [ ! -f "$ANDROID_HOME/licenses/android-sdk-license" ]; then
  echo "El SDK de Android exige aceptar su licencia: https://developer.android.com/studio/terms"
  read -r -p "¿La aceptas? (s/N) " answer
  [[ "$answer" == [sS] ]] || { echo "Sin aceptarla no se puede instalar el SDK."; exit 1; }
  mkdir -p "$ANDROID_HOME/licenses"
  # Gradle reconoce la licencia aceptada por el SHA-1 de su texto normalizado.
  python3 - "$TMP/repo.xml" >"$TMP/license" <<'PY'
import hashlib
import re
import sys
import xml.etree.ElementTree as ET

for license in ET.parse(sys.argv[1]).getroot().iter("license"):
    if license.get("id") == "android-sdk-license":
        text = re.sub(r"(?<=\s)[ \t]*", "", license.text)
        text = re.sub(r"(?<!\n)\n(?!\n)", " ", text)
        text = re.sub(r" +", " ", text).strip()
        print("\n" + hashlib.sha1(text.encode()).hexdigest(), end="")
        sys.exit()
sys.exit("No encuentro la licencia del SDK")
PY
  mv "$TMP/license" "$ANDROID_HOME/licenses/android-sdk-license"
fi

for package in "${ANDROID_PACKAGES[@]}"; do
  for _ in 1 2 3; do
    [ -f "$ANDROID_HOME/$package/source.properties" ] && break
    echo "$package"
    android --no-metrics --sdk="$ANDROID_HOME" sdk install "$package" </dev/null || true
  done
  [ -f "$ANDROID_HOME/$package/source.properties" ] || { echo "No se ha podido instalar $package"; exit 1; }
done

if ! eas --version 2>/dev/null | grep -q "eas-cli/$EAS_VERSION "; then
  npm install --global --no-audit --no-fund "eas-cli@$EAS_VERSION"
fi

# Una tarea cada vez: compilar varias librerías de C++ en paralelo agota 16 GB.
mkdir -p "$GRADLE_USER_HOME"
cat >"$GRADLE_USER_HOME/gradle.properties" <<'PROPS'
org.gradle.daemon=false
org.gradle.parallel=false
org.gradle.workers.max=1
org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8
PROPS

echo "Listo."
if ! eas whoami >/dev/null 2>&1; then
  echo "Falta iniciar sesión en Expo: bash scripts/ubuntu/compilar.sh login"
fi
