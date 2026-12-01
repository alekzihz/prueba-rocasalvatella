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
PYTHON="$BACKEND_VENV/bin/python"
UVICORN="$BACKEND_VENV/bin/uvicorn"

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

printf 'Sincronizando dependencias fijadas del backend...\n'
uv venv "$BACKEND_VENV" --python 3.12.3
uv pip sync --python "$PYTHON" --require-hashes "$BACKEND_DIR/requirements.lock"

erp_api_key="$("$PYTHON" - "$BACKEND_ENV" <<'PY'
import sys
from dotenv import dotenv_values

api_key = dotenv_values(sys.argv[1]).get("ERP_API_KEY")
if not api_key:
    raise SystemExit("Configura ERP_API_KEY en backend/.env.")
print(api_key)
PY
)" || fail "No se pudo leer ERP_API_KEY de backend/.env."

printf 'Instalando dependencias fijadas del frontend...\n'
npm ci --prefix "$FRONTEND_DIR"

printf 'Iniciando PostgreSQL/pgvector e inicializando tablas si el volumen es nuevo...\n'
docker compose \
  --env-file "$INFRA_ENV" \
  --file "$COMPOSE_FILE" \
  up --detach --wait postgres

pids=()

cleanup() {
  local pid
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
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

printf 'Iniciando ERP mock en http://127.0.0.1:8100 ...\n'
(
  cd "$ROOT_DIR"
  exec env -i \
    "PATH=$PATH" \
    "HOME=${HOME:-}" \
    "ERP_API_KEY=$erp_api_key" \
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
