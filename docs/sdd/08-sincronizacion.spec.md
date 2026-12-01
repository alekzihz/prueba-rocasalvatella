# V4 — Propuesta de flujo y sincronización

**Vigencia:** el resto de este documento conserva una propuesta histórica y no describe el flujo actual. La antigua rama `chore/ai-specs` fue sustituida por `docs/pr-sdd-arquitectura`, que centraliza la documentación y se integra mediante PR hacia `main`; la rama MCP independiente fue retirada y MCP se desarrolla en `backend/brezo_mcp/`. `backend` comparte historial con `main`; `rag`, `erp` y `frontend` conservan sus ramas independientes. Antes de recuperar archivos, revisar origen, destinos y cambios locales; no ejecutar scripts antiguos sin revisarlos. Las listas, comandos, aprobaciones pendientes y ramas mencionados a continuación son históricos, no instrucciones vigentes.

**Estado:** propuesta para revisión previa a implementar scripts. Origen lógico actual: rama `docs/pr-sdd-arquitectura`; no se hace fetch ni cambio de rama automático. Se requiere que la rama fuente contenga las versiones aprobadas y, para compartirlas, que el responsable las publique mediante su flujo habitual.

**Actualización posterior:** por indicación del responsable, los scripts cambian a la rama de destino después de comprobar que no hay cambios locales. El script de `main` aplica el diff completo de adiciones y modificaciones, excluyendo el README raíz; por tanto puede recuperar código si este cambia en la rama fuente de documentación. Los scripts de módulo limitan sus rutas a `AGENTS.md` global y local y a su propio script; no hay herramientas adicionales autorizadas actualmente. Se autoriza expresamente `erp-mock/AGENTS.md`. Las secciones siguientes describen la propuesta anterior y quedan como historial, no como comportamiento de estos scripts.

## Flujo

`docs/pr-sdd-arquitectura` mantiene SDD, ADR, instrucciones de agentes y herramientas autorizadas. Las ramas `erp`, `backend`, `frontend` y `mcp` integran su componente; `backend` abarca además la adaptación de `backend/rag/`. La rama `rag` conserva el código original en `rag/` como referencia y no se modifica para esa adaptación; `main` integra el conjunto estable. Desde la rama de componente: sincronizar, consultar instrucciones, crear rama temporal, implementar requisitos aprobados, probar y abrir PR al componente; después de validar compatibilidad, PR a `main`. Ninguna de esas acciones Git se automatiza por esta propuesta.

## Scripts propuestos

```text
scripts/
  sincronizar_main.sh
  sincronizar_erp.sh
  sincronizar_backend.sh
  sincronizar_frontend.sh
  sincronizar_rag.sh
  sincronizar_mcp.sh
  sincronizacion_comun.sh     # solo si la revisión demuestra que evita duplicación real
```

Se sitúan fuera de `erp-mock/`, por lo que no se solicita una excepción adicional para herramientas auxiliares dentro del ERP. Los scripts de componente comprueban la rama de igual nombre; el global exige `main`. Se ejecutan desde cualquier directorio dentro del repositorio y resuelven la raíz con Git. Los archivos locales de módulos inexistentes quedan pendientes hasta su creación autorizada.

## Rutas autorizadas

La lista efectiva será explícita en código y se revisará antes de ampliar; ninguna ruta de implementación se recupera. Los archivos opcionales ausentes en el origen se informan y se omiten, no provocan borrados ni se inventan.

| Destino | Lista propuesta |
|---|---|
| `main` | `AGENTS.md`, `erp-mock/AGENTS.md`, futuros `backend/AGENTS.md`, `frontend/AGENTS.md`, `rag/AGENTS.md`, `mcp/AGENTS.md`; `docs/sdd/*.md`, `docs/adr/*.md`; scripts de sincronización explícitamente identificados y skills autorizadas mediante rutas concretas cuando existan. |
| `erp` | `AGENTS.md`, `erp-mock/AGENTS.md`, `docs/sdd/constitution.md`, `00-system.spec.md`, `02-backend.spec.md`, `06-security.spec.md`, `08-sincronizacion.spec.md`, `acceptance.md`, `plan.md`, `tasks.md` bajo `docs/sdd/`, y ADR 0001 y 0003 bajo `docs/adr/`. |
| `backend` | Global y `backend/AGENTS.md`; constitución, sistema, backend, base de datos, seguridad, sincronización, aceptación, plan y tareas; ADR 0001, 0003 y 0004. |
| `frontend` | Global y `frontend/AGENTS.md`; constitución, sistema, frontend, seguridad, sincronización, aceptación, plan y tareas; ADR 0001. |
| `rag` | Global y `rag/AGENTS.md`; constitución, sistema, RAG, base de datos, seguridad, sincronización, aceptación, plan y tareas; ADR 0001, 0002 y 0004. |
| `mcp` | Global y `mcp/AGENTS.md`; constitución, sistema, MCP, backend, seguridad, sincronización, aceptación, plan y tareas; ADR 0001 y 0005. |

Los nombres abreviados en la tabla son archivos de `docs/sdd/` con el prefijo numérico indicado en el repositorio; la implementación enumerará cada ruta completa, sin globs que incluyan código. Las herramientas o skills específicas se incorporarán solo tras autorizar rutas concretas. `README.md` raíz queda excluido en todos los destinos. `erp-mock/AGENTS.md` es una excepción adicional necesaria para sincronizar ese archivo protegido: **pendiente de aprobación expresa**; mientras tanto se omite y se informa.

## Algoritmo y comandos Git propuestos

1. Obtener raíz con `git rev-parse --show-toplevel`, rama con `git symbolic-ref --quiet --short HEAD` y verificar que coincide exactamente con el destino; rechazar HEAD separado y rama inexistente.
2. Verificar origen con `git rev-parse --verify 'docs/pr-sdd-arquitectura^{commit}'`; comprobar árbol limpio, incluidos archivos no rastreados y cambios staged, mediante `git status --porcelain=v1 --untracked-files=all`. Comprobar expresamente que ninguna ruta de destino nueva colisiona con un archivo ignorado o con un directorio existente; abortar ante colisión. Ante dudas sobre submódulos o estado abortar.
3. Calcular diferencia desde destino a fuente con `git diff --name-status --no-renames -z <destino> docs/pr-sdd-arquitectura -- <lista-permitida>`. Los archivos añadidos o modificados se proponen para restauración; eliminaciones y renombrados requieren revisión manual y nunca se aplican. Con `--no-renames`, un renombrado aparece como eliminación más adición: bloquear la operación si se detecta una eliminación permitida, para evitar aplicar solo una mitad.
4. Mostrar rutas exactas, fuente, destino y advertir que `git restore` no realiza una fusión de tres vías. Una divergencia puede sobrescribir cambios ya confirmados en el destino; exigir revisión del diff por archivo y confirmación explícita. La limpieza del árbol no protege esos cambios confirmados.
5. Tras confirmación interactiva afirmativa, volver a verificar rama, limpieza y commit fuente/destino para reducir carreras; si cambia alguno, abortar. Ejecutar `git restore --source=docs/pr-sdd-arquitectura --worktree -- <rutas-validadas>` con arrays Bash y rutas literales, preservando espacios y sin `xargs` si la lista está vacía. Mostrar `git status --short` y `git diff` resultantes; no crear commit.

El resultado deja cambios locales para revisión; el control inicial y la comprobación de colisiones protegen archivos no rastreados, incluidos los ignorados. Los comandos definitivos se probarán en repositorios temporales aislados, no en ramas reales. La inspección de diferencias debe tener en cuenta cambios de tipo y enlaces simbólicos y bloquear cualquier ruta no regular o fuera de la lista. No se ejecuta `git clean`, `reset`, checkout de ramas, push ni merge.

## Aceptación y riesgos

- Rama incorrecta, HEAD separado, origen ausente, árbol sucio, fuente/destino cambiados o confirmación negativa: salida no cero y ningún archivo restaurado.
- Solo se muestran y recuperan rutas autorizadas añadidas/modificadas; README raíz y código/datos quedan intactos. Borrados, renombrados y cambios de tipo se bloquean y se revisan manualmente.
- Se comprueban rutas con espacios, lista vacía y estado final; se prueban divergencias confirmadas, archivos no rastreados y secretos fuera del alcance.
- No se garantiza atomicidad si Git falla a mitad de la restauración: mostrar error y estado, sin revertir cambios del usuario; documentar revisión manual.
- Las ramas de componente aún no existen localmente; el origen local puede estar desactualizado frente al remoto. La revisión humana debe comprobar la versión de origen antes de ejecutar.

## Pendientes antes de implementación

Confirmar listas por componente y excepción para `erp-mock/AGENTS.md`; decidir si incluir herramientas y skills concretas; validar el tratamiento de divergencias y renombrados. El diseño evita manifiestos YAML, Makefile, dependencias externas y GitHub Actions.
