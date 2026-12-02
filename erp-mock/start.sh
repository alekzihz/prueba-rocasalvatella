#!/usr/bin/env bash
# Arranca el ERP mock en http://127.0.0.1:8100 con su entorno virtual (.venv).
# Requisito: erp-mock/.env configurado a partir de .env.example.
set -euo pipefail

cd "$(dirname "$0")"

# Crea el entorno virtual e instala requirements.txt solo la primera vez.
if [[ ! -d .venv ]]; then
  uv venv .venv --python 3.12.3
  uv pip install --python .venv -r requirements.txt
fi

# Activa el entorno: Scripts/ en Windows (Git Bash), bin/ en Linux y macOS.
if [[ -f .venv/Scripts/activate ]]; then
  source .venv/Scripts/activate
else
  source .venv/bin/activate
fi

# Carga .env quitando los \r de los finales CRLF (Windows); si no, los valores
# acabarían en \r (API key distinta, ERP_DATA_DIR inexistente).
set -a
source <(tr -d '\r' < .env)
set +a

uvicorn app:app --host 127.0.0.1 --port 8100
