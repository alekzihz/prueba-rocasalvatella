#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ -n "$(git status --porcelain=v1 --untracked-files=all)" ]]; then
  printf 'Hay cambios locales; revísalos antes de sincronizar.\n' >&2
  exit 1
fi
git switch frontend
git diff --name-only --diff-filter=AM -z frontend chore/ai-specs -- AGENTS.md frontend/AGENTS.md scripts/frontend-sincronizacion.sh |
  xargs -0 -r git restore --source=chore/ai-specs --
git status --short
