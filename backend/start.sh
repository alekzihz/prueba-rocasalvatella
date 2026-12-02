#!/usr/bin/env bash
# Arranca el backend en http://127.0.0.1:8000 con su entorno virtual (.venv).
# Requisitos: backend/.env configurado, y PostgreSQL y ERP mock levantados.
set -euo pipefail

cd "$(dirname "$0")"

# Crea el entorno virtual e instala dependencias solo la primera vez.
if [[ ! -d .venv ]]; then
  uv venv .venv --python 3.12.3
  uv pip sync --python .venv --require-hashes --index-strategy unsafe-best-match requirements.lock
fi

# Activa el entorno: Scripts/ en Windows (Git Bash), bin/ en Linux y macOS.
if [[ -f .venv/Scripts/activate ]]; then
  source .venv/Scripts/activate
else
  source .venv/bin/activate
fi

uvicorn app.main:app --host 127.0.0.1 --port 8000 --env-file .env --no-access-log --reload
