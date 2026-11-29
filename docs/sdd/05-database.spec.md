# Modelo de datos propuesto

Este es un diseño lógico, no una migración ni decisión de ORM. Las entidades maestras (`proveedor`, `empleado`, `sociedad`, `centro_coste`, `solicitud`) pertenecen al ERP y se consultan por API. Solo se conserva en PostgreSQL la información necesaria para el producto, trazabilidad e idempotencia.

| Tabla/entidad | Campos principales | Finalidad e invariantes |
|---|---|---|
| `app_user` | `empleado_id` (único), `email`, `rol`, `sociedad_id`, `activo`, `source_version` | Proyección mínima del directorio para autorización; el origen y sincronización requieren decisión. No sustituye el empleado ERP. |
| `document` | `id`, `kind` (policy/contract), `original_name`, `sha256` (único por contenido), `storage_key`, `mime_type`, `page_count`, `ingested_at`, `status` | Archivo original y ciclo de ingesta; hash evita duplicación. |
| `contract` | `id`, `document_id` (único), `external_code`, `supplier_id`, `supplier_cif`, `subject`, `start_date`, `end_date`, `amount`, `amount_period`, `annual_amount`, `auto_renewal`, `extraction_version`, `review_status` | Hechos extraídos con campos nulos cuando no haya evidencia. `supplier_id` es referencia ERP, no copia. |
| `contract_finding` | `id`, `contract_id`, `kind`, `status`, `source_page`, `source_quote_locator`, `detected_at`, `reviewed_by`, `reviewed_at` | Hallazgos como revisión unilateral o renovación legal; detección no equivale a decisión legal. |
| `document_chunk` | `id`, `document_id`, `page`, `ordinal`, `text`, `content_hash`, `metadata`, `visibility` | Unidad de recuperación; único `(document_id, page, ordinal, content_hash)`. |
| `embedding` | `id`, `chunk_id`, `model_id`, `dimensions`, `vector`, `created_at` | Vector separado del chunk; único `(chunk_id, model_id)` para reindexación segura. |
| `ingestion_run` | `id`, `document_id`, `pipeline_version`, `started_at`, `ended_at`, `status`, `error_summary` | Reproducibilidad y diagnóstico. |
| `purchase_request_link` | `erp_request_id` (único), `idempotency_key` (única), `policy_evaluation`, `created_by`, `created_at` | Correlación y evaluación local, sin replicar la solicitud ERP completa. |
| `functional_audit_event` | `id`, `occurred_at`, `actor_id`, `action`, `resource_type/id`, `outcome`, `reason`, `correlation_id`, `safe_metadata` | Evidencia de acciones de negocio, inmutable; no incluye secretos ni texto completo por defecto. |
| `conversation_record` | `id`, `actor_id`, `email_snapshot`*, `question`, `answer`, `citations`, `created_at`, `retention_until`, `access_class` | Cumple el requisito de preguntas/respuestas/email; *minimizar/pseudonimizar según decisión pendiente y restringir acceso. |
| `llm_usage` | `id`, `conversation_id?`, `operation`, `provider`, `model`, `input_tokens`, `output_tokens`, `latency_ms`, `estimated_cost`, `status`, `error_code` | Métrica de consumo separada de auditoría y logs técnicos. |

## Índices y ciclo de vida

- Índices de `contract.supplier_id`, `contract.end_date`, chunks por `document_id`, embeddings vectoriales y auditoría por actor/fecha.
- Los documentos originales y sus hashes son inmutables; una reimportación del mismo hash debe reutilizar contenido o informar duplicado de forma explícita.
- Migraciones modifican esquema; seeds cargan datos demo aprobados; la ingesta procesa documentos. Son tres comandos distintos y repetibles.
- La retención concreta de conversaciones y auditoría no está documentada: se bloqueará como DEC-07 antes de almacenar producción.

## Información de acceso

La visibilidad debe permitir al menos dos proyecciones: `resumen_solicitante` (proveedor, objeto, vigencia) y `reservado_compras_legal` (también importes, tarifas y penalizaciones). No se debe confiar únicamente en que el LLM omita información: el filtro se aplica al recuperar y serializar datos.

**Requisitos y restricciones (DB-01):** PostgreSQL/pgvector son persistencia propia; dimensiones de vector y estrategia de índices dependen del modelo elegido. Migraciones, seeds e ingesta permanecen separados. `erp_request_id` no es estable tras reinicios del mock: la unicidad global propuesta requiere ámbito de instancia o reconciliación (DEC-11); nunca garantiza por sí sola idempotencia. **Aceptación:** BR-03/09/13/14 y NFR-05 en [acceptance](acceptance.md), incluidas pruebas repetidas y aislamiento por rol. **Dependencias:** backend, RAG, decisión de modelo y retención. **Riesgos:** transacción local no atómica con ERP, duplicados por timeout y filtración por chunks mixtos. **Pendientes:** DEC-06–09/11.
