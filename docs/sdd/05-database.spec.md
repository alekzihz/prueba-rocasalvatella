# Modelo de datos y estado del esquema

Este es un diseño lógico; no constituye una migración. Se adopta SQLAlchemy 2.x como ORM del backend y psycopg 3 como controlador PostgreSQL. La composición crea un motor compartido y cada operación web recibe una sesión ORM de ciclo de vida acotado. Los modelos viven en adaptadores de persistencia; Domain no importa SQLAlchemy. Alembic para migraciones sigue pendiente de decisión (DEC-09). Las entidades maestras (`proveedor`, `empleado`, `sociedad`, `centro_coste`, `solicitud`) pertenecen al ERP y se consultan por API. Solo se conserva en PostgreSQL la información necesaria para el producto, trazabilidad e idempotencia.

## Esquema declarado por las migraciones existentes

La siguiente lista refleja los `CREATE TABLE` de `backend/migrations/` y los cambios posteriores, no una inspección de una instancia PostgreSQL. Si se aplican las migraciones en orden y sobre una base compatible, el esquema declarado contiene:

| Tabla | Migración de creación | Estado posterior |
|---|---|---|
| `usuarios` | `0000_base_identidad.sql` | `primer_acceso` se añade en `0003`; `email` se hace único sin distinguir mayúsculas en `0004`; `responsable` se agrega al CHECK de roles en `0005`. |
| `sesiones` | `0000_base_identidad.sql` | Sin cambios posteriores declarados. |
| `documentos` | `0000_documentos.sql` | Sin cambios posteriores declarados. |
| `contratos_extraidos` | `0000_documentos.sql` | Sin cambios posteriores declarados. |
| `conversaciones` | `0000_documentos.sql` | Esquema creado en la migración inicial de documentos. |
| `indices_rag` | `0001_rag_pgvector.sql` | La tabla se crea; `0002` elimina `fragmentos_rag.indice_id`, pero no elimina esta tabla. Queda sin relación declarada desde `fragmentos_rag`. |
| `fragmentos_rag` | `0001_rag_pgvector.sql` | `0002` sustituye `indice_id` por `documento_id`, `modelo_embedding` y `version_pipeline`, y declara unicidad por `(documento_id, posicion)`. |
| `uso_llm` | `0006_uso_llm.sql` | Incluye índices por `(empleado_id, creado_en)` y por `creado_en`. |

`0001_rag_pgvector.sql` también habilita la extensión `vector`; `0004_email_unico.sql` crea el índice único `usuarios_email_normalizado_unico` sobre `lower(email)`. Las migraciones no crean `contract_finding`, `ingestion_run` ni `purchase_request_link`; son entidades de diseño pendientes. Las entidades maestras de proveedores, empleados, sociedades, centros de coste y solicitudes pertenecen al ERP, no a esta base.

La existencia de estos archivos no demuestra que una base local ya tenga el esquema aplicado. Compose ejecuta las migraciones montadas en `docker-entrypoint-initdb.d` únicamente al crear un volumen PostgreSQL nuevo; no las repite sobre volúmenes existentes ni carga seeds. Revisar las precondiciones indicadas en los SQL antes de aplicarlas a bases con datos existentes.

| Tabla/entidad | Campos principales | Finalidad e invariantes |
|---|---|---|
| `usuarios` | `empleado_id` (único), `email`, `password_hash`, `rol`, `activo`, `primer_acceso` | Propuesta de cuenta local demo vinculada al empleado ERP; `email` es único sin distinguir mayúsculas mediante el índice de `0004`. Roles previstos: solicitante, comprador, legal y responsable. La fuente y actualización de `sociedad_id` quedan pendientes; no sustituye el empleado ERP. |
| `sesiones` | `id`, `empleado_id`, `token_hash` (único), `creada_at`, `expira_at`, `revocada_at` | Sesión bearer opaca vinculada a `usuarios.empleado_id`; conservar hash, nunca el token en claro. Duración demo 45 minutos; logout establece revocación. |
| `documentos` | `id`, `tipo`, `nombre_original`, `sha256`, `ruta`, `tipo_mime`, `paginas`, `cargado_por`, `cargado_en`, estados de carga, extracción e indexación | Archivo original y su trazabilidad; `sha256` es único por contenido, evita duplicar registros y se coordina con una única copia física controlada. |
| `contratos_extraidos` | `id`, `documento_id`, `proveedor`, `cif`, `objeto`, `importe_anual_sin_iva`, `fecha_inicio`, `fecha_fin`, `renovacion_automatica`, `penalizaciones`, `estado_revision`, `referencias_fuente` | Hechos extraídos por `POST /documentos/{id}/extraer`, con campos nulos cuando no haya evidencia y referencia a documento/página por campo; la revisión humana permanece pendiente. La vinculación con proveedor ERP queda por definir. |
| `contract_finding` | `id`, `contract_id`, `kind`, `status`, `source_page`, `source_quote_locator`, `detected_at`, `reviewed_by`, `reviewed_at` | Hallazgos como revisión unilateral o renovación legal; detección no equivale a decisión legal. |
| `fragmentos_rag` | `id`, `documento_id`, `pagina`, `posicion`, `texto`, `clasificacion`, `embedding`, `modelo_embedding`, `version_pipeline` | Texto y vector juntos. Sin tabla `indices_rag` en el diseño inicial; sustituir de forma coherente al reindexar y no mezclar modelos incompatibles. |
| `ingestion_run` | `id`, `document_id`, `pipeline_version`, `started_at`, `ended_at`, `status`, `error_summary` | Reproducibilidad y diagnóstico. |
| `purchase_request_link` | `erp_request_id` (único), `idempotency_key` (única), `policy_evaluation`, `created_by`, `created_at` | Correlación y evaluación local, sin replicar la solicitud ERP completa. |
| `conversaciones` | `id`, `empleado_id`, `email`, `pregunta`, `respuesta`, `citas`, `creado_en` | Guarda pregunta y respuesta con el actor autenticado y citas; retención y minimización siguen pendientes. El esquema actual se crea en `0000_documentos.sql`. |
| `uso_llm` | `id`, `empleado_id`, `conversacion_id?`, `operacion`, `proveedor`, `modelo`, `tokens_entrada?`, `tokens_salida?`, `tokens_totales?`, `latencia_ms`, `coste_estimado?`, `moneda?`, `estado`, `codigo_error?`, `correlacion_id`, `creado_en` | Una fila por intento real de llamada al proveedor, asociada al actor autenticado; métrica de consumo separada de conversaciones y logs técnicos. Los tokens y el coste son nulos si el proveedor no los devuelve o no existe tarifa fiable; nunca se inventan. |

La auditoría de peticiones HTTP se emite como logs JSON del proceso y no crea una tabla en PostgreSQL; su retención de 30 días depende del colector configurado en el entorno. Los archivos originales de la demo residen en el servidor bajo `backend/data/contratos/` y `backend/data/politicas/`, no como binarios en PostgreSQL. El adaptador crea `backend/data` y ambas carpetas al componer el servicio, las mantiene con permisos `0700` (lectura, escritura y eliminación para el propietario) y no sigue enlaces simbólicos; no es necesario versionar directorios vacíos. La base almacena una referencia controlada, metadatos, fragmentos y vectores. Los materiales originales del kit permanecen intactos.

## Índices y ciclo de vida

- Índices propuestos por proveedor y fecha de fin de contratos, `fragmentos_rag.documento_id` y vectores.
- Los documentos originales y sus hashes son inmutables; una reimportación del mismo hash responde como duplicado de forma explícita (`422`) sin escribir otro fichero ni crear otro registro. El borrado autorizado elimina el registro y la copia física asociada, incluidas copias residuales del mismo hash en las carpetas controladas.
- La carga del original y su ingesta RAG son operaciones identificables por separado. Los estados permiten distinguir validación, extracción, indexación, finalización y error; un fallo no deja fragmentos o vectores parciales visibles. Almacenar quién cargó el archivo requiere actor autenticado y está sujeto a DEC-01.
- Migraciones modifican esquema; seeds cargan datos demo aprobados; la ingesta procesa documentos. Son tres comandos distintos y repetibles.
- La creación de las cuatro cuentas demo del ERP valida el empleado por API ERP antes de crear cada cuenta y no restablece contraseñas existentes inadvertidamente. Una validación fallida o indisponible impide crear la cuenta afectada. La cuenta administrativa local `E-05` es la única excepción y no representa un empleado ERP. El hash se calcula antes de persistir y nunca se almacena la contraseña en claro. La persistencia y revocación de sesiones quedan sujetas a DEC-01.
- Los bearer tokens se generan aleatoriamente, se almacenan solo como hash y expiran a los 45 minutos; logout revoca el registro. Cada autenticación comprueba que la sesión no expiró ni fue revocada y que la cuenta sigue activa.
- Las cuentas de demo se importan de `backend/data_usuarios/usuarios.json`; su contraseña inicial común se guarda como hash con sal y el primer acceso requiere cambiarla antes de operaciones ordinarias. No se restablecen contraseñas en importaciones repetidas.
- La retención de logs HTTP depende del colector del entorno. La retención de conversaciones y métricas LLM sigue pendiente de DEC-07.
- `uso_llm.empleado_id` referencia la cuenta local autenticada, incluida la cuenta administrativa `E-05`; no se acepta desde el payload ni desde el modelo. Se indexará por actor y fecha para consultas del dashboard. No se guardan prompts, respuestas, citas, claves ni contenido documental en esta tabla.
- Se registra una fila por cada petición efectivamente enviada al proveedor, aunque falle; un rechazo previo por falta de evidencia no llama al proveedor y no genera consumo. Los reintentos del proveedor son intentos independientes y conservan `correlacion_id`. `tokens_totales` debe coincidir con entrada más salida cuando ambos valores estén disponibles.
- El coste se calcula en servidor a partir de la configuración de proveedor/modelo y se expresa con su moneda; si no hay precio vigente, se muestra como no disponible. Las agregaciones del dashboard se calculan sobre los registros retenidos y no sustituyen el detalle operativo.

## Información de acceso

La visibilidad debe permitir al menos dos proyecciones: `resumen_solicitante` (proveedor, objeto, vigencia), disponible para los tres roles de negocio en el catálogo y la búsqueda, y `reservado_compras_legal` (también importes, tarifas y penalizaciones), disponible para comprador y legal. Por decisión del responsable, la cuenta con rol `responsable` puede consultar la información reservada y gestionar el corpus. El PDF original no se entrega como acceso sin filtrar a los roles de negocio. No se debe confiar únicamente en que el LLM omita información: el filtro se aplica al recuperar, serializar y presentar los datos.

**Requisitos y restricciones (DB-01):** PostgreSQL/pgvector son persistencia propia; dimensiones de vector y estrategia de índices dependen del modelo elegido. Migraciones, seeds e ingesta permanecen separados. `erp_request_id` no es estable tras reinicios del mock: la unicidad global propuesta requiere ámbito de instancia o reconciliación (DEC-11); nunca garantiza por sí sola idempotencia. **Aceptación:** BR-03/09/13/14, SEC-11 y NFR-05 en [acceptance](acceptance.md), incluidas pruebas repetidas, emisión segura de logs HTTP, exactitud de uso observado y aislamiento por rol. **Dependencias:** backend, RAG y decisión de modelo. **Riesgos:** transacción local no atómica con ERP, duplicados por timeout, exposición del consumo de terceros y filtración por chunks mixtos. **Pendientes:** DEC-06/08/09/11 y retención de conversaciones y métricas (DEC-07).
