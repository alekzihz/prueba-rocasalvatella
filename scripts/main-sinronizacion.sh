#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ -n "$(git status --porcelain=v1 --untracked-files=all)" ]]; then
  printf 'Hay cambios locales; revísalos antes de sincronizar.\n' >&2
  exit 1
fi
git switch main
git diff --name-only --diff-filter=AM -z main chore/ai-specs -- . ':!README.md' |
  xargs -0 -r git restore --source=chore/ai-specs --
git status --short
