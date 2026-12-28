#!/usr/bin/env bash
# Compila la app de Android en este equipo, con la firma guardada en Expo.
#
#   bash scripts/ubuntu/compilar.sh              AAB para Google Play (production)
#   bash scripts/ubuntu/compilar.sh preview      APK para probar
#   bash scripts/ubuntu/compilar.sh development  APK con recarga en caliente
#   bash scripts/ubuntu/compilar.sh rapido       APK solo para el emulador, sin EAS
#   bash scripts/ubuntu/compilar.sh login        inicia sesión en Expo
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/entorno.sh"

PROJECT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROFILE="${1:-production}"
# Cada hilo puede ocupar más de 1 GB al compilar C++.
THREADS="${THREADS:-4}"

[ "$PROFILE" != rapido ] || exec bash "$PROJECT/scripts/ubuntu/rapido.sh"

[ -x "$BASE/node/bin/eas" ] || { echo "Primero ejecuta: bash scripts/ubuntu/preparar.sh"; exit 1; }

case "$PROFILE" in
  login) exec eas login --device ;;
  production) EXT=aab ;;
  preview | development) EXT=apk ;;
  *) echo "Perfil desconocido: $PROFILE"; exit 1 ;;
esac

eas whoami >/dev/null 2>&1 || { echo "Primero inicia sesión: bash scripts/ubuntu/compilar.sh login"; exit 1; }

# Se compila una copia: el disco de Windows es lento desde WSL y sus node_modules no sirven aquí.
COPY="$BASE/src"
mkdir -p "$COPY"
rsync -a --delete \
  --exclude /node_modules --exclude /.expo --exclude /.claude --exclude /.serena \
  --exclude /android --exclude /ios --exclude /dist --exclude /coverage --exclude /builds \
  "$PROJECT/" "$COPY/"
cd "$COPY"

echo "Código: $(git log --oneline -1)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Aviso: se incluyen cambios sin commit:"
  git status --short
fi

# Los parches se aplican al instalar, así que también cuentan.
if ! cat package-lock.json patches/*.patch | cmp -s - "$BASE/lock-instalado.json"; then
  npm ci --no-audit --no-fund
  cat package-lock.json patches/*.patch >"$BASE/lock-instalado.json"
fi

NAME="nano-habits-$PROFILE-$(date +%Y%m%d-%H%M).$EXT"
OUT="$BASE/out/$NAME"
LOG="$BASE/out/$NAME.log"
mkdir -p "$BASE/out" "$PROJECT/builds"

echo "Compilando con $THREADS hilos. Registro: $LOG"
if ! taskset -c "0-$((THREADS - 1))" eas build --local --platform android --profile "$PROFILE" \
  --non-interactive --freeze-credentials --output "$OUT" >"$LOG" 2>&1; then
  tail -n 40 "$LOG"
  echo "La compilación ha fallado. Registro completo: $LOG"
  exit 1
fi

cp "$OUT" "$PROJECT/builds/$NAME"
echo "Listo: builds/$NAME"
