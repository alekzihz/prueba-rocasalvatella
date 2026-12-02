#!/usr/bin/env bash
# Levanta el contenedor de PostgreSQL/pgvector solo si no está ya en marcha.
# Con el volumen vacío, PostgreSQL carga infraestructura-local/backup.sql.
set -euo pipefail

INFRA_DIR="$(cd "$(dirname "$0")/../infraestructura-local" && pwd)"
compose=(docker compose --env-file "$INFRA_DIR/.env" --file "$INFRA_DIR/compose.yaml")

[[ -f "$INFRA_DIR/.env" ]] || { echo "Falta infraestructura-local/.env (créalo desde .env.example)." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker no está disponible: abre Docker Desktop." >&2; exit 1; }

if [[ -n "$("${compose[@]}" ps --status running --quiet postgres)" ]]; then
  echo "PostgreSQL ya está levantado."
else
  echo "Levantando PostgreSQL..."
  "${compose[@]}" up --detach --wait postgres
fi
