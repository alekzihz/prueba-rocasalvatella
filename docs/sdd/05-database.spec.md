# Modelo de datos propuesto

Este es un diseño lógico; no constituye una migración. Se adopta SQLAlchemy 2.x como ORM del backend y psycopg 3 como controlador PostgreSQL. La composición crea un motor compartido y cada operación web recibe una sesión ORM de ciclo de vida acotado. Los modelos viven en adaptadores de persistencia; Domain no importa SQLAlchemy. Alembic para migraciones sigue pendiente de decisión (DEC-09). Las entidades maestras (`proveedor`, `empleado`, `sociedad`, `centro_coste`, `solicitud`) pertenecen al ERP y se consultan por API. Solo se conserva en PostgreSQL la información necesaria para el producto, trazabilidad e idempotencia.

| Tabla/entidad | Campos principales | Finalidad e invariantes |
|---|---|---|
| `usuarios` | `empleado_id` (único), `email`, `password_hash`, `rol`, `activo`, `primer_acceso` | Propuesta de cuenta local demo vinculada al empleado ERP; email único según normalización por definir. Roles previstos: solicitante, comprador, legal y responsable. La fuente y actualización de `sociedad_id` quedan pendientes; no sustituye el empleado ERP. |
| `sesiones` | `id`, `empleado_id`, `token_hash` (único), `creada_at`, `expira_at`, `revocada_at` | Sesión bearer opaca vinculada a `usuarios.empleado_id`; conservar hash, nunca el token en claro. Duración demo 45 minutos; logout establece revocación. |
| `documentos` | `id`, `tipo`, `nombre_original`, `sha256`, `ruta`, `tipo_mime`, `paginas`, `cargado_por`, `cargado_en`, estados de carga, extracción e indexación | Archivo original y su trazabilidad; hash evita duplicación y permite distinguir estados y errores. |
| `contratos_extraidos` (propuesta) | `id`, `documento_id`, `proveedor`, `cif`, `objeto`, `importe_anual_sin_iva`, `fecha_inicio`, `fecha_fin`, `renovacion_automatica`, `penalizaciones`, `version_extraccion`, `estado_revision`, `referencias_fuente` | Hechos extraídos con campos nulos cuando no haya evidencia y referencia a documento/página por campo; revisión humana para incertidumbre. La vinculación con proveedor ERP queda por definir. |
| `contract_finding` | `id`, `contract_id`, `kind`, `status`, `source_page`, `source_quote_locator`, `detected_at`, `reviewed_by`, `reviewed_at` | Hallazgos como revisión unilateral o renovación legal; detección no equivale a decisión legal. |
| `fragmentos_rag` | `id`, `documento_id`, `pagina`, `posicion`, `texto`, `clasificacion`, `embedding`, `modelo_embedding`, `version_pipeline` | Texto y vector juntos. Sin tabla `indices_rag` en el diseño inicial; sustituir de forma coherente al reindexar y no mezclar modelos incompatibles. |
| `ingestion_run` | `id`, `document_id`, `pipeline_version`, `started_at`, `ended_at`, `status`, `error_summary` | Reproducibilidad y diagnóstico. |
| `purchase_request_link` | `erp_request_id` (único), `idempotency_key` (única), `policy_evaluation`, `created_by`, `created_at` | Correlación y evaluación local, sin replicar la solicitud ERP completa. |
| `functional_audit_event` | `id`, `occurred_at`, `actor_id`, `action`, `resource_type/id`, `outcome`, `reason`, `correlation_id`, `safe_metadata` | Evidencia de acciones de negocio, inmutable; no incluye secretos ni texto completo por defecto. |
| `conversaciones` (propuesta) | `id`, `actor_id`, `email`, `pregunta`, `respuesta`, `citas`, `creado_en`, `retener_hasta`, `clasificacion_acceso` | Guarda pregunta, respuesta y correo del actor autenticado, con citas y acceso restringido; retención y minimización pendientes. |
| `llm_usage` | `id`, `conversation_id?`, `operation`, `provider`, `model`, `input_tokens`, `output_tokens`, `latency_ms`, `estimated_cost`, `status`, `error_code` | Métrica de consumo separada de auditoría y logs técnicos. |

Los archivos originales de la demo residen en el servidor bajo `backend/data/contratos/` y `backend/data/politicas/`, no como binarios en PostgreSQL. La base almacena una referencia controlada, metadatos, fragmentos y vectores. Los materiales originales del kit permanecen intactos.

## Índices y ciclo de vida

- Índices propuestos por proveedor y fecha de fin de contratos, `fragmentos_rag.documento_id`, vectores y auditoría por actor/fecha; su definición física sigue pendiente.
- Los documentos originales y sus hashes son inmutables; una reimportación del mismo hash debe reutilizar contenido o informar duplicado de forma explícita.
- La carga del original y su ingesta RAG son operaciones identificables por separado. Los estados permiten distinguir validación, extracción, indexación, finalización y error; un fallo no deja fragmentos o vectores parciales visibles. Almacenar quién cargó el archivo requiere actor autenticado y está sujeto a DEC-01.
- Migraciones modifican esquema; seeds cargan datos demo aprobados; la ingesta procesa documentos. Son tres comandos distintos y repetibles.
- La creación de las cuatro cuentas demo del ERP valida el empleado por API ERP antes de crear cada cuenta y no restablece contraseñas existentes inadvertidamente. Una validación fallida o indisponible impide crear la cuenta afectada. La cuenta administrativa local `E-05` es la única excepción y no representa un empleado ERP. El hash se calcula antes de persistir y nunca se almacena la contraseña en claro. La persistencia y revocación de sesiones quedan sujetas a DEC-01.
- Los bearer tokens se generan aleatoriamente, se almacenan solo como hash y expiran a los 45 minutos; logout revoca el registro. Cada autenticación comprueba que la sesión no expiró ni fue revocada y que la cuenta sigue activa.
- Las cuentas de demo se importan de `backend/data_usuarios/usuarios.json`; su contraseña inicial común se guarda como hash con sal y el primer acceso requiere cambiarla antes de operaciones ordinarias. No se restablecen contraseñas en importaciones repetidas.
- La retención concreta de conversaciones y auditoría no está documentada: se bloqueará como DEC-07 antes de almacenar producción.

## Información de acceso

La visibilidad debe permitir al menos dos proyecciones: `resumen_solicitante` (proveedor, objeto, vigencia) y `reservado_compras_legal` (también importes, tarifas y penalizaciones). Por decisión del responsable, la cuenta con rol `responsable` puede consultar la información reservada. No se debe confiar únicamente en que el LLM omita información: el filtro se aplica al recuperar y serializar datos.

**Requisitos y restricciones (DB-01):** PostgreSQL/pgvector son persistencia propia; dimensiones de vector y estrategia de índices dependen del modelo elegido. Migraciones, seeds e ingesta permanecen separados. `erp_request_id` no es estable tras reinicios del mock: la unicidad global propuesta requiere ámbito de instancia o reconciliación (DEC-11); nunca garantiza por sí sola idempotencia. **Aceptación:** BR-03/09/13/14 y NFR-05 en [acceptance](acceptance.md), incluidas pruebas repetidas y aislamiento por rol. **Dependencias:** backend, RAG, decisión de modelo y retención. **Riesgos:** transacción local no atómica con ERP, duplicados por timeout y filtración por chunks mixtos. **Pendientes:** DEC-06–09/11.
