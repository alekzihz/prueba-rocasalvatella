# Instrucciones del worktree `frontend`

## Contexto del proyecto

Este worktree corresponde exclusivamente a la rama `frontend` del proyecto
Brezo Workspace.

- Ruta del worktree actual: `/home/alexis/github/prueba-rocasalvatella-frontend`
- Rama esperada: `frontend`
- Worktree principal del proyecto: `/home/alexis/github/prueba-rocasalvatella`
- Especificación frontend SDD: `/home/alexis/github/prueba-rocasalvatella/docs/sdd/03-frontend.spec.md`
- Referencias visuales Stitch de esta rama: `reference/stitch/`
- Referencia visual de la primera pantalla: `reference/diseno/upload_pdf.png`

La especificación `03-frontend.spec.md` está actualmente en el worktree
principal y no forma parte todavía del árbol de archivos de `frontend`. Debe
consultarse como referencia de solo lectura. No copiarla, moverla ni modificarla
desde esta rama salvo indicación explícita.

## Reglas de trabajo

1. Trabajar únicamente en este worktree y en la rama `frontend`.
2. Antes de modificar archivos, comprobar `pwd`, `git status --short` y
   `git branch --show-current`.
3. No ejecutar `git switch`, `git checkout` ni modificar otros worktrees.
4. No realizar commits, pushes, merges ni PR sin autorización explícita.
5. No modificar backend, ERP Mock, RAG ni las especificaciones del worktree
   principal.
6. Revisar el SDD frontend y las referencias de Stitch antes de implementar
   nuevas pantallas.
7. Mantener los HTML de `reference/stitch/` como referencias estáticas; no
   tratarlos como código de producción ni sobrescribirlos sin analizar su
   procedencia.
8. Usar únicamente dependencias con versiones exactas en `package.json`.
   Nunca introducir rangos con `^`, `~`, `>`, `>=` o comodines. Mantener
   `package-lock.json` sincronizado y revisar cambios de dependencias antes de
   instalarlas.

## Skill de implementación React

Para cualquier implementación, revisión o refactor de React/Next.js se debe
aplicar la skill local `vercel-react-best-practices` de Vercel:

- `SKILL.md`: `.agents/skills/vercel-react-best-practices/SKILL.md`
- Fuente de instalación: `vercel-labs/agent-skills@vercel-react-best-practices`
- Reinstalación desde este worktree: `npx skills add vercel-labs/agent-skills@vercel-react-best-practices`

Consultar las reglas específicas relevantes antes de escribir código. Dar
prioridad a evitar waterfalls, reducir el bundle, paralelizar operaciones
independientes, controlar renders innecesarios y no cargar terceros antes de
necesitarlos.

## Primera pantalla de diseño

`reference/diseno/upload_pdf.png` es la referencia visual de la primera prueba
de ingesta de contratos PDF. La pantalla debe conservar, como mínimo, su
jerarquía visual y estados previstos:

- Breadcrumb `Workspace / Contratos / Nuevo contrato`.
- Título `Subir contrato` y descripción en español.
- Zona de arrastre/selección de PDF.
- Estado del archivo seleccionado y progreso real de subida/procesamiento.
- Mensajes diferenciados para validación, extracción y errores.

No inventar porcentajes ni presentar una extracción ficticia como confirmada
por el backend.

## Estado inicial conocido

La rama parte sin aplicación frontend inicializada. La carpeta
`reference/stitch/` contiene las exportaciones estáticas de diseño y su índice
de correspondencia. Antes de implementar React/TypeScript, revisar la
arquitectura y contratos definidos en el SDD.
