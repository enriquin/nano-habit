#!/usr/bin/env bash
# APK para probar en el emulador, sin pasar por EAS. Lo llama `compilar.sh rapido`.
#
# Tarda menos porque conserva lo compilado en ~/nano-build/rapido y solo hace la arquitectura del emulador.
# Va firmado con la clave de pruebas: no sirve para publicar ni se instala encima de un APK hecho con EAS.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/entorno.sh"

PROJECT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
THREADS="${THREADS:-6}"
# Con ARCH=arm64-v8a sirve para un móvil.
ARCH="${ARCH:-x86_64}"
COPY="$BASE/rapido"
OUT="nano-habits-rapido.apk"

[ -x "$BASE/node/bin/node" ] || { echo "Primero ejecuta: bash scripts/ubuntu/preparar.sh"; exit 1; }

mkdir -p "$COPY" "$BASE/out" "$PROJECT/builds"
rsync -a --delete \
  --exclude /node_modules --exclude /.expo --exclude /.claude --exclude /.serena \
  --exclude /android --exclude /ios --exclude /dist --exclude /coverage --exclude /builds --exclude /.huella-* \
  "$PROJECT/" "$COPY/"
cd "$COPY"

huella() { find "$@" -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum; }

# Los parches se aplican al instalar, así que también cuentan.
if [ "$(huella package-lock.json patches)" != "$(cat .huella-npm 2>/dev/null)" ]; then
  rm -f .huella-npm
  npm ci --no-audit --no-fund
  huella package-lock.json patches >.huella-npm
fi

# La carpeta nativa solo se rehace si cambia algo de lo que sale.
nativo=(app.json package.json package-lock.json plugins assets)
if [ "$(huella "${nativo[@]}")" != "$(cat .huella-nativo 2>/dev/null)" ]; then
  antes="$(huella "${nativo[@]}")"
  rm -f .huella-nativo
  CI=1 npx expo prebuild --platform android --clean --no-install
  echo "$antes" >.huella-nativo
fi

LOG="$BASE/out/$OUT.log"
echo "Compilando $ARCH con $THREADS hilos. Registro: $LOG"
if ! (cd android && taskset -c "0-$((THREADS - 1))" ./gradlew :app:assembleRelease \
  -PreactNativeArchitectures="$ARCH" --build-cache --parallel --max-workers=2 --console=plain) >"$LOG" 2>&1; then
  tail -n 40 "$LOG"
  echo "La compilación ha fallado. Registro completo: $LOG"
  exit 1
fi

cp android/app/build/outputs/apk/release/app-release.apk "$PROJECT/builds/$OUT"
echo "Listo: builds/$OUT ($((SECONDS / 60)) min $((SECONDS % 60)) s)"
