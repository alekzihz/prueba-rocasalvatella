# Backlog trazable por componente

Los estados indican el trabajo restante; existe una implementación parcial en `backend`, todavía sin integración completa ni validación de extremo a extremo. Las rutas de la tabla son orientativas. Los IDs BR y criterios se definen en [sistema](00-system.spec.md) y [aceptación](acceptance.md).

| ID / objetivo | Especificación y archivos previstos | Dependencias | Aceptación y verificaciones | Estado |
|---|---|---|---|---|
| T-01 Cerrar decisiones y contratos | 00–07, `docs/adr/`, `plan.md` | Revisión del responsable | DEC-01–12 resueltas según fase; revisión humana de trazabilidad | Pendiente |
| T-02 Preparar esqueleto y validación arquitectónica | 02, 07; `backend/app/`, `backend/tests/architecture/`, `scripts/validate.sh`, CI | DEC-09 | Imports prohibidos fallan, estructura ejecutable; lint/tipo y test arquitectura | Parcial: esqueleto y `/salud`; faltan controles de arquitectura y calidad |
| T-03 Identidad, autorización y reglas | 02, 06; `backend/app/domain/`, `application/`, `security/`, tests | T-02, DEC-01–04 | BR-01/02/04–06; unitarios, fronteras y seguridad | Parcial: umbrales, homologación e identidad con primer acceso en la rama de desarrollo; falta integrar y completar la suma de 30 días |
| T-04 Integración ERP y solicitudes | 02, 06; `backend/app/adapters/outbound/erp/`, casos de uso y tests | T-03, DEC-04/11 | BR-10/11; 401/422/404/503, timeout, concurrencia y duplicación con fake | Pendiente |
| T-05 Esquema, seeds y auditoría | 05, 06; `backend/migrations/`, persistencia y tests | T-02, DEC-07–09/11 | NFR-05 y BR-13/14; migración y seeds repetibles, integración DB | Pendiente |
| T-06 Carga y extracción estructurada de contratos | 02, 04, 05, aceptación; endpoint/caso de uso de carga, almacenamiento, extracción PDF y persistencia | T-02/05, DEC-05/08 y DEC-01 para autorización | BR-03/07; validación, hash, extracción con procedencia por campo/página, estado de revisión, duplicado/error; integración DB y ERP cuando aplique | Pendiente |
| T-07 Ingesta RAG de contratos y política | 04–06, aceptación; rama `backend`: `backend/rag/`, puertos, adaptadores RAG/pgvector y evaluación | T-05/06, DEC-09; modelo MiniLM inicial; DEC-01 para autorización | BR-08/09; carga/ingesta de ambos corpus, indexación y búsqueda únicas en pgvector, hash/procedencia, reingesta idempotente, citas, abstención y filtración por rol; sin imports RAG a backend concreto | Pendiente |
| T-08 REST y MCP | 01, 02, 06; `backend/app/adapters/inbound/`, `backend/brezo_mcp/`, tests | T-03/04/07, DEC-10 | BR-12; contratos, paridad, identidad, lifecycle y mutaciones confirmadas | Parcial: MCP montado y bloqueado; faltan autenticación y herramientas |
| T-09 Interfaz | 03; `frontend/`, `tests/e2e/` | T-08, DEC-12 | UI-01; flujos por rol, confirmación y manejo de errores, E2E | Pendiente |
| T-10 Infraestructura y cierre | 07 y aceptación; `infra/`, compose, CI, `scripts/validate.sh` | T-02–09, DEC-09/12 | INF-01; suites completas, dependencias y arquitectura en CI reproducible | Pendiente |
| T-11 Identidad local y conexión PostgreSQL demo | AUTH-01 en 02, 05, 06 y ADR-0009; configuración, persistencia, usuarios, sesión y pruebas | Aprobación AUTH-01, DEC-01/09; validación de empleado por puerto ERP; DEC-10 para MCP | Criterios AUTH-01 en aceptación: conexión, seed repetible, login, revocación, aislamiento y ERP indisponible; paridad MCP tras DEC-10 | Pendiente |

La rama de desarrollo incorpora identidad, subida, puertos RAG y consulta del asistente. Quedan pendientes su integración a `main`, la conexión real de Anthropic, extracción contractual completa y definición de retención.
