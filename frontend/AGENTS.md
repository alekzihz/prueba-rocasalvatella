# Instrucciones del módulo frontend

Este módulo vive en `frontend/` dentro del repositorio principal. Aplican las
instrucciones globales de [../AGENTS.md](../AGENTS.md); abrir este directorio
como workspace no cambia la raíz ni las reglas del repositorio.

## Forma de trabajo

1. Antes de editar, confirma la raíz del repo, `git status --short` y la rama.
2. Trabaja sobre `frontend/` en el worktree del repositorio principal. No uses
   ni modifiques worktrees auxiliares salvo que la tarea lo pida expresamente.
3. Consulta `docs/sdd/03-frontend.spec.md` y las referencias relevantes de
   `frontend/reference/stitch/` antes de cambiar pantallas o comportamiento.
4. No modifiques backend, ERP mock, RAG ni especificaciones desde este módulo;
   coordina esos cambios desde el worktree y alcance correspondientes.
5. No hagas commits, merges, push ni PR sin autorización explícita.
6. Mantén los HTML de `reference/stitch/` como referencias estáticas. No los
   sobrescribas como código de producción.
7. Usa dependencias con versiones exactas en `package.json` y conserva
   `package-lock.json` sincronizado si una dependencia aprobada cambia.

## Implementación React

Para cambios React/Next.js aplica la skill local
`.agents/skills/vercel-react-best-practices/SKILL.md`. Consulta las reglas
específicas relevantes, especialmente fetching en paralelo, control de renders
y carga de dependencias.

## Referencia de ingesta

`reference/diseno/upload_pdf.png` define la jerarquía mínima de la carga de
contratos: breadcrumb, título y descripción, selección/arrastre de PDF, progreso
real y estados diferenciados. No inventes porcentajes ni presentes extracción
ficticia como confirmada por el backend.
