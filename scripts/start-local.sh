#!/usr/bin/env bash

set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
ERP_DIR="$ROOT_DIR/erp-mock"
COMPOSE_FILE="$ROOT_DIR/infraestructura-local/compose.yaml"
INFRA_ENV="$ROOT_DIR/infraestructura-local/.env"
BACKEND_ENV="$BACKEND_DIR/.env"
BACKEND_VENV="$BACKEND_DIR/.venv"

# Windows (Git Bash/MSYS2/Cygwin): el venv usa Scripts/ y ejecutables .exe.
case "$(uname -s)" in
  MINGW* | MSYS* | CYGWIN*)
    IS_WINDOWS=1
    VENV_BIN="$BACKEND_VENV/Scripts"
    EXE_SUFFIX=".exe"
    ;;
  *)
    IS_WINDOWS=0
    VENV_BIN="$BACKEND_VENV/bin"
    EXE_SUFFIX=""
    ;;
esac
PYTHON="$VENV_BIN/python$EXE_SUFFIX"
UVICORN="$VENV_BIN/uvicorn$EXE_SUFFIX"

fail() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

for command in uv node npm docker curl; do
  command -v "$command" >/dev/null 2>&1 || fail "No se encontró '$command'. Instálalo antes de continuar."
done

docker compose version >/dev/null 2>&1 || fail "Se necesita Docker Compose v2."
[[ -f "$BACKEND_ENV" ]] || fail "Falta backend/.env. Crea ese archivo a partir de backend/.env.example y configura sus valores locales."
[[ -f "$INFRA_ENV" ]] || fail "Falta infraestructura-local/.env. Crea ese archivo a partir de infraestructura-local/.env.example."
[[ -f "$BACKEND_DIR/requirements.lock" ]] || fail "No se encontró backend/requirements.lock."
[[ -f "$FRONTEND_DIR/package-lock.json" ]] || fail "No se encontró frontend/package-lock.json."

# Instalación incremental: tras instalar, se guarda la suma de control del lock
# junto a las dependencias (dentro de .venv y node_modules). Si el lock no ha
# cambiado y la marca existe, se omite la instalación. FORCE_INSTALL=1 la fuerza.
lock_checksum() {
  cksum <"$1"
}

dependencies_current() {
  local lock_file="$1"
  local stamp_file="$2"
  [[ "${FORCE_INSTALL:-0}" != "1" ]] &&
    [[ -f "$stamp_file" ]] &&
    [[ "$(<"$stamp_file")" == "$(lock_checksum "$lock_file")" ]]
}

BACKEND_LOCK="$BACKEND_DIR/requirements.lock"
BACKEND_STAMP="$BACKEND_VENV/.requirements.lock.cksum"
FRONTEND_LOCK="$FRONTEND_DIR/package-lock.json"
FRONTEND_STAMP="$FRONTEND_DIR/node_modules/.package-lock.json.cksum"

printf 'Preparando el entorno del backend...\n'
# Se reutiliza el venv si ya tiene la versión fijada; recrearlo en cada arranque
# pregunta de forma interactiva y en Windows falla si algún archivo está en uso.
if [[ -x "$PYTHON" ]] && [[ "$("$PYTHON" -c 'import platform; print(platform.python_version(), end="")' 2>/dev/null)" == "3.12.3" ]]; then
  printf 'Reutilizando el entorno virtual existente (Python 3.12.3).\n'
else
  uv venv "$BACKEND_VENV" --python 3.12.3 --clear
fi
# El lock es universal (--universal): sus marcadores eligen los paquetes de cada
# plataforma. Misma estrategia de índices con la que se generó (PyPI + índice CPU
# de PyTorch); los hashes exigidos impiden instalar un paquete distinto del fijado.
if dependencies_current "$BACKEND_LOCK" "$BACKEND_STAMP"; then
  printf 'Dependencias del backend al día; se omite la instalación.\n'
else
  printf 'Sincronizando dependencias fijadas del backend...\n'
  uv pip sync --python "$PYTHON" --require-hashes \
    --index-strategy unsafe-best-match \
    "$BACKEND_LOCK"
  lock_checksum "$BACKEND_LOCK" >"$BACKEND_STAMP"
fi

# sys.stdout.write evita el "\r\n" final que print() emite en Windows.
erp_api_key="$("$PYTHON" - "$BACKEND_ENV" <<'PY'
import sys
from dotenv import dotenv_values

api_key = dotenv_values(sys.argv[1]).get("ERP_API_KEY")
if not api_key:
    raise SystemExit("Configura ERP_API_KEY en backend/.env.")
sys.stdout.write(api_key)
PY
)" || fail "No se pudo leer ERP_API_KEY de backend/.env."

if dependencies_current "$FRONTEND_LOCK" "$FRONTEND_STAMP"; then
  printf 'Dependencias del frontend al día; se omite la instalación.\n'
else
  printf 'Instalando dependencias fijadas del frontend...\n'
  npm ci --prefix "$FRONTEND_DIR"
  lock_checksum "$FRONTEND_LOCK" >"$FRONTEND_STAMP"
fi

printf 'Iniciando PostgreSQL/pgvector y cargando backup.sql si el volumen es nuevo...\n'
docker compose \
  --env-file "$INFRA_ENV" \
  --file "$COMPOSE_FILE" \
  up --detach --wait postgres

pids=()

# En Windows, kill solo detiene el proceso indicado; npm/vite y el vigilante
# de --reload dejarían hijos huérfanos ocupando los puertos. taskkill /T
# termina el árbol completo a partir del PID de Windows.
stop_process() {
  local pid="$1"
  local winpid
  if (( IS_WINDOWS )) && [[ -r "/proc/$pid/winpid" ]]; then
    winpid="$(<"/proc/$pid/winpid")"
    taskkill //T //F //PID "$winpid" >/dev/null 2>&1 || true
  fi
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  local pid
  for pid in "${pids[@]}"; do
    stop_process "$pid"
  done
  for pid in "${pids[@]}"; do
    wait "$pid" 2>/dev/null || true
  done
}

wait_for_http() {
  local service="$1"
  local url="$2"
  local pid="$3"
  local attempt

  for ((attempt = 0; attempt < 30; attempt++)); do
    if curl --noproxy '*' --silent --fail --max-time 1 --output /dev/null "$url"; then
      return 0
    fi
    kill -0 "$pid" 2>/dev/null || fail "$service terminó antes de estar disponible."
    sleep 1
  done

  fail "$service no respondió en aproximadamente 60 segundos: $url"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Entorno mínimo del ERP mock. En Windows, Python necesita además SYSTEMROOT
# (sockets) y las rutas temporales y de perfil del usuario.
erp_env=("PATH=$PATH" "HOME=${HOME:-}" "ERP_API_KEY=$erp_api_key")
if (( IS_WINDOWS )); then
  for var in SYSTEMROOT WINDIR TEMP TMP USERPROFILE APPDATA LOCALAPPDATA; do
    if [[ -n "${!var:-}" ]]; then
      erp_env+=("$var=${!var}")
    fi
  done
fi

printf 'Iniciando ERP mock en http://127.0.0.1:8100 ...\n'
(
  cd "$ROOT_DIR"
  exec env -i \
    "${erp_env[@]}" \
    "$UVICORN" app:app --app-dir "$ERP_DIR" --host 127.0.0.1 --port 8100
) &
erp_pid=$!
pids+=("$erp_pid")
wait_for_http "ERP mock" "http://127.0.0.1:8100/salud" "$erp_pid"

printf 'Iniciando backend en http://127.0.0.1:8000 ...\n'
(
  cd "$BACKEND_DIR"
  exec "$UVICORN" app.main:app \
    --host 127.0.0.1 \
    --port 8000 \
    --env-file .env \
    --no-access-log \
    --reload
) &
backend_pid=$!
pids+=("$backend_pid")
wait_for_http "Backend" "http://127.0.0.1:8000/salud" "$backend_pid"

printf 'Iniciando frontend en http://127.0.0.1:5173 ...\n'
npm --prefix "$FRONTEND_DIR" run dev -- --host 127.0.0.1 --port 5173 --strictPort &
frontend_pid=$!
pids+=("$frontend_pid")
wait_for_http "Frontend" "http://127.0.0.1:5173/" "$frontend_pid"

printf 'Servicios disponibles. Pulsa Ctrl+C para detener las aplicaciones; PostgreSQL conservará su volumen.\n'

set +e
wait -n "${pids[@]}"
status=$?
set -e

if (( status == 0 )); then
  printf 'Un servicio terminó inesperadamente.\n' >&2
  status=1
fi

exit "$status"
