# Registro de aclaraciones de especificación

## 2026-12-01 — Ruta del asistente documental

El responsable solicita conectar el asistente. Se implementa `POST /api/v1/asistente/preguntar` con actor autenticado, recuperación filtrada por rol, generador Anthropic y registro de la conversación. La integración con el proveedor real, la configuración de modelo y las condiciones de tratamiento de datos quedan pendientes de validar.

## 2026-12-01 — Adaptador LLM de Anthropic

El responsable selecciona Anthropic para el adaptador de respuestas y extracción estructurada. La aplicación conserva los puertos y la autorización previa; el modelo, región, coste, tratamiento de datos y habilitación de rutas siguen pendientes de configurar o validar.

## 2026-12-01 — Quinta cuenta responsable

El responsable decide conservar las cuatro cuentas ERP y añadir `responsable@brezo.com` con rol `responsable` y acceso a contratos reservados. Como el ERP suministrado contiene únicamente E-01 a E-04, se reserva `E-05` para esta cuenta administrativa local, sin validación ERP; las operaciones que exigen empleado ERP requieren una vinculación válida.

## 2026-12-01 — Rol de la cuenta responsable

El responsable establece que `responsable@brezo.com` tendrá el rol `responsable`. Se consulta si esa cuenta sustituye una de las cuatro existentes o se añade como quinta, y si podrá consultar información contractual reservada.

## 2026-12-01 — Responsable de carga e indexación

La cuenta `responsable@brezo.com` es la única autorizada para subir documentos y activar la indexación. Se consultó inicialmente si debía sustituir una de las cuatro cuentas; la decisión posterior establece una quinta cuenta local. El proveedor LLM permanece sin seleccionar y se prepara mediante un puerto.

## 2026-12-01 — Modelo inicial de documentos y acceso

El responsable decide usar `fragmentos_rag` con referencia al documento, `modelo_embedding` y `version_pipeline`, sin `indices_rag` en el diseño inicial; separar los archivos en `backend/data/contratos/` y `backend/data/politicas/`; y reservar la subida a la cuenta designada del responsable de compras. Se acordaron inicialmente cuatro cuentas demo, con contraseña inicial común almacenada como hash y cambio obligatorio al primer acceso, sin reglas adicionales de longitud o complejidad. La decisión posterior añade una quinta cuenta local; véase [propuesta de modelos e ingesta](propuesta-modelos-ingesta.md).

## 2026-11-30 — Ubicación de archivos de RAG

El responsable indicó inicialmente las rutas `backend/data/contratos/` y `backend/data/politica/`. La decisión posterior del 1 de diciembre cambia la segunda a `backend/data/politicas/`. PostgreSQL guardará referencias y contenido indexado, no el PDF binario. Los originales del kit se conservan intactos.

## 2026-11-30 — SQLAlchemy para persistencia backend

Se adopta SQLAlchemy 2.x con psycopg 3 para PostgreSQL. El motor y las sesiones por operación pertenecen a los adaptadores; Domain permanece independiente. Alembic y migraciones versionadas continúan pendientes en DEC-09. El README del backend describe el stack actual y aclara que `create_all()` no sustituye las migraciones.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [plan](plan.md) y [README del backend](../../backend/README.md).

## 2026-11-30 — Propuesta de identidad local para la demo

Se documenta la conexión PostgreSQL por entorno, cuentas locales con hash vinculadas al ERP, creación repetible con validación por API, login y revocación, y criterios de seguridad. La solución no consulta ERP en cada login. Se incorpora [ADR-0008](../adr/0008-identidad-local-demo.md) como propuesta y se mantienen explícitas las decisiones técnicas pendientes en DEC-01/09/10.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [seguridad](06-security.spec.md), [aceptación](acceptance.md), [plan](plan.md), [tareas](tasks.md) y ADR-0008. La propuesta no aprueba implementación, instalación ni uso en producción.

### Aclaración de rutas y alcance de ingesta

Se distingue el origen inmutable del kit (`contratos/` y `politica/`) del almacenamiento runtime del backend (`backend/data/contratos/` y `backend/data/politicas/`). La subida e indexación autenticadas admiten ambos tipos de documento; el directorio `politica/` y el índice local del prototipo no constituyen el flujo productivo.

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

Por indicación del responsable se permite sincronizar `erp-mock/AGENTS.md` y se simplifican los scripts: cambian a la rama destino con el árbol limpio y recuperan adiciones y modificaciones desde `docs/pr-sdd-arquitectura`. El de `main` excluye el README raíz; los de módulo limitan las rutas a instrucciones globales y locales y su propio script. La propuesta anterior se conserva como historial en [sincronización](08-sincronizacion.spec.md). Los scripts no se han ejecutado sobre ramas reales.

## Refinamiento RAG y backend

Se documenta la biblioteca `rag/` integrada en el proceso del backend, la persistencia y búsqueda productiva en pgvector, el modelo de embeddings inicial y la responsabilidad de la rama `backend` sobre ambos directorios. La rama `rag` queda como referencia original. Detalles en [RAG](04-rag.spec.md) y [ADR-0006](../adr/0006-integracion-rag.md). La sección de dependencias y ejecución queda pendiente de completar por el responsable.

## Ubicación de RAG dentro de backend

Por decisión posterior del responsable, la copia que se adaptará en la rama `backend` se ubica en `backend/rag/`; la rama `rag` mantiene el original en `rag/`. Se conserva el historial previo y se registra el cambio en [ADR-0007](../adr/0007-ubicacion-rag.md). Queda pendiente adaptar imports y configuración en el código de la rama `backend`.
