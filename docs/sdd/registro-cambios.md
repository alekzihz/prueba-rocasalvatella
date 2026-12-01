# Registro de aclaraciones de especificación

## 2026-12-01 — Responsable local y asistente Anthropic

El responsable decide conservar las cuatro cuentas ERP y añadir `responsable@brezo.com` con ID local `E-05` y rol `responsable`. Esta cuenta administra la carga e indexación y puede consultar información contractual reservada; las operaciones que exigen empleado ERP requieren una vinculación válida.

Se selecciona Anthropic para respuestas y extracción. En la rama de desarrollo se prepara `POST /api/v1/asistente/preguntar` con actor autenticado, recuperación filtrada por rol y registro de la conversación. La integración con el proveedor real, la configuración de modelo y las condiciones de tratamiento de datos siguen pendientes de validar.

## 2026-12-01 — Modelo inicial de documentos y acceso

El responsable decide usar `fragmentos_rag` con referencia al documento, `modelo_embedding` y `version_pipeline`, sin `indices_rag` en el diseño inicial; separar los archivos en `backend/data/contratos/` y `backend/data/politicas/`; y reservar la subida a la cuenta designada del responsable de compras. Se acordaron inicialmente cuatro cuentas demo; una decisión posterior añade una quinta cuenta local. Todas usan una contraseña inicial común almacenada como hash y requieren cambiarla al primer acceso, sin reglas adicionales de longitud o complejidad. Véase [propuesta de modelos e ingesta](propuesta-modelos-ingesta.md) para las decisiones vigentes y los asuntos pendientes.

## 2026-11-30 — Ubicación de archivos de RAG

El responsable indicó inicialmente las rutas `backend/data/contratos/` y `backend/data/politica/`. La decisión posterior del 1 de diciembre cambia la segunda a `backend/data/politicas/`. PostgreSQL guardará referencias y contenido indexado, no el PDF binario. Los originales del kit se conservan intactos.

## 2026-11-30 — SQLAlchemy para persistencia backend

Se adopta SQLAlchemy 2.x con psycopg 3 para PostgreSQL. El motor y las sesiones por operación pertenecen a los adaptadores; Domain permanece independiente. Alembic y migraciones versionadas continúan pendientes en DEC-09. El README del backend describe el stack actual y aclara que `create_all()` no sustituye las migraciones.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [plan](plan.md) y README del backend (rama `backend`).

## 2026-11-30 — Propuesta de identidad local para la demo

Se documenta la conexión PostgreSQL por entorno, cuentas locales con hash vinculadas al ERP, creación repetible con validación por API, login y revocación, y criterios de seguridad. La solución no consulta ERP en cada login. Se incorpora [ADR-0009](../adr/0009-identidad-local-demo.md) como propuesta y se mantienen explícitas las decisiones técnicas pendientes en DEC-01/09/10.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [seguridad](06-security.spec.md), [aceptación](acceptance.md), [plan](plan.md), [tareas](tasks.md) y ADR-0009. La propuesta no aprueba implementación, instalación ni uso en producción.

## 2026-11-29 — Política de compras y criterios de aceptación

**Motivo:** distinguir los requisitos de la política v3 de las propuestas de comportamiento y pruebas de la aplicación. Fuente: `politica/Politica_de_compras_Brezo_Logistica_v3.pdf`, secciones 1–6; los ejemplos contractuales proceden de los PDFs C-01 a C-06.

- **BR-01/02:** se aclaró que el rol indicado en una petición o herramienta no concede permisos adicionales. Este criterio procede del encargo técnico, no de la política de compras.
- **BR-04/05:** se detallaron los umbrales sin IVA y la aprobación de comprador para proveedores no homologados, junto con las aprobaciones aplicables por importe.
- **BR-06:** se precisó que las solicitudes anteriores del mismo proveedor y sociedad se suman a la nueva; la suma no implica por sí sola un cambio de nivel. DEC-03 conserva pendientes la frontera temporal y los estados de las solicitudes anteriores que se incluyen.
- **BR-07:** se separaron las reglas contractuales de la propuesta de identificar y presentar hallazgos con referencias. La revisión legal antes de cada renovación automática con importe anual superior a 50.000 € sigue siendo una exigencia de la política.
- **C-04:** se propone señalar la cláusula de revisión unilateral para revisión humana; la política no indica el mecanismo de señalización ni asigna expresamente esa revisión a legal. La regla de revisión legal de renovaciones es independiente.
- **BR-08/09:** se distinguió la confidencialidad exigida por la política de las referencias documentales requeridas por el encargo.

**Archivos actualizados:** [criterios de aceptación](acceptance.md), [especificación de sistema](00-system.spec.md), [seguridad](06-security.spec.md), [plan y decisiones pendientes](plan.md) y [README](../../README.md). Este registro documenta aclaraciones; no aprueba decisiones pendientes ni modifica la política original.

## 2026-11-29 — V3: gobernanza de agentes

Se definió la jerarquía entre las instrucciones globales y locales, la consulta de contexto relevante y el control del alcance. Se creó el archivo local de `erp-mock/` con autorización expresa; la excepción de mantenimiento de `.http` permanece en las instrucciones globales. Los archivos locales de backend, frontend, MCP y RAG se dejan previstos hasta que existan sus directorios. El README resume las tres iteraciones de esta rama.

**Archivos actualizados:** [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md) y [README](../../README.md). No se modifican las decisiones arquitectónicas ni se aprueba la implementación.

## 2026-11-29 — V3.1: instrucciones del ERP

Se ampliaron las excepciones globales de `erp-mock/` para permitir el mantenimiento de `start.sh` y `.env.example` sin secretos, además de `.http`. Las instrucciones locales indican usar `start.sh` para el arranque, variables de entorno para la configuración y `.http` para pruebas manuales; mantienen la prohibición de credenciales reales y dependencias adicionales, y la preservación de la implementación, los datos y los contratos originales del ERP.

**Archivos afectados:** [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md), [README](../../README.md) y este registro. La V3.1 no implica aprobación de implementación ni modifica la arquitectura.

## 2026-11-29 — V4: propuesta de sincronización

Se documentaron el flujo de ramas y una propuesta de sincronización selectiva, con rutas por componente, comprobaciones y revisión humana. Se actualizaron las instrucciones globales y la referencia local del ERP. Los scripts y la excepción necesaria para recuperar el archivo de instrucciones protegido del ERP quedan pendientes de aprobación; no se han ejecutado operaciones de sincronización.

**Archivos afectados:** [propuesta V4](08-sincronizacion.spec.md), [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md), [README](../../README.md) y este registro.

## 2026-11-29 — V4.1: scripts de sincronización

Por indicación del responsable se permite sincronizar `erp-mock/AGENTS.md` y se simplifican los scripts: cambian a la rama destino con el árbol limpio y recuperan adiciones y modificaciones desde `chore/ai-specs`. El de `main` excluye el README raíz; los de módulo limitan las rutas a instrucciones globales y locales y su propio script. La propuesta anterior se conserva como historial en [sincronización](08-sincronizacion.spec.md). Los scripts no se han ejecutado sobre ramas reales.

## Refinamiento RAG y backend

Se documenta la biblioteca `rag/` integrada en el proceso del backend, la persistencia y búsqueda productiva en pgvector, el modelo de embeddings inicial y la responsabilidad de la rama `backend` sobre ambos directorios. La rama `rag` queda como referencia original. Detalles en [RAG](04-rag.spec.md) y [ADR-0006](../adr/0006-integracion-rag.md). La sección de dependencias y ejecución queda pendiente de completar por el responsable.

## Ubicación de RAG dentro de backend

Por decisión posterior del responsable, la copia que se adaptará en la rama `backend` se ubica en `backend/rag/`; la rama `rag` mantiene el original en `rag/`. Se conserva el historial previo y se registra el cambio en [ADR-0007](../adr/0007-ubicacion-rag.md). Queda pendiente adaptar imports y configuración en el código de la rama `backend`.

## 2026-11-30 — Monorepo con backend, MCP y RAG

La rama `backend` vuelve a derivar de `main`; MCP se ubica en `backend/brezo_mcp/` y RAG se organiza en `backend/rag/` con funciones en el paquete anidado `rag/`. Se elimina la rama MCP separada. Las ramas independientes `rag`, `frontend` y `erp` se conservan; su integración futura no está decidida. Se registra [ADR-0008](../adr/0008-monorepo-mcp-rag.md), el estado parcial de la base publicada y la necesidad de revisar los scripts de sincronización.
