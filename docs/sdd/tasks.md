# Backlog trazable por componente

Los estados describen el avance de la rama `backend` en `c694106`; una base parcial no implica aceptación completa. Las decisiones pendientes requieren validación. Los IDs BR y criterios se definen en [sistema](00-system.spec.md) y [aceptación](acceptance.md).

| ID / objetivo | Especificación y archivos previstos | Dependencias | Aceptación y verificaciones | Estado |
|---|---|---|---|---|
| T-01 Cerrar decisiones y contratos | 00–07, `docs/adr/`, `plan.md` | Revisión del responsable | DEC-01–12 resueltas según fase; revisión humana de trazabilidad | Pendiente |
| T-02 Preparar esqueleto y validación arquitectónica | 02, 07; `backend/app/`, `backend/tests/architecture/`, `scripts/validate.sh`, CI | DEC-09 | Imports prohibidos fallan, estructura ejecutable; lint/tipo y test arquitectura | Parcial: esqueleto y `/salud`; faltan controles de arquitectura y calidad |
| T-03 Identidad, autorización y reglas | 02, 06; `backend/app/domain/`, `application/`, `security/`, tests | T-02, DEC-01–04 | BR-01/02/04–06; unitarios, fronteras y seguridad | Parcial: umbrales y homologación; faltan identidad y suma de 30 días |
| T-04 Integración ERP y solicitudes | 02, 06; `backend/app/adapters/outbound/erp/`, casos de uso y tests | T-03, DEC-04/11 | BR-10/11; 401/422/404/503, timeout, concurrencia y duplicación con fake | Pendiente |
| T-05 Esquema, seeds y auditoría | 05, 06; `backend/migrations/`, persistencia y tests | T-02, DEC-07–09/11 | NFR-05 y BR-13/14; migración y seeds repetibles, integración DB | Pendiente |
| T-06 Importación y extracción contractual | 02, 04, 05; adaptadores PDF, `backend/rag/`, tests | T-03/05, DEC-05/08 | BR-03/07; extracción con fuente, reingesta, C-04/C-06; tests integración | Pendiente |
| T-07 RAG autorizado | 04–06; rama `backend`: `backend/rag/`, adaptadores RAG/pgvector, evaluaciones | T-05/06, DEC-09; modelo MiniLM inicial | BR-08/09; imports y configuración adaptados, indexación y búsqueda únicas en pgvector, reingesta idempotente, citas, abstención y filtración por rol; sin imports RAG a backend concreto | Pendiente |
| T-08 REST y MCP | 01, 02, 06; `backend/app/adapters/inbound/`, `backend/brezo_mcp/`, tests | T-03/04/07, DEC-10 | BR-12; contratos, paridad, identidad, lifecycle y mutaciones confirmadas | Parcial: MCP montado y bloqueado; faltan autenticación y herramientas |
| T-09 Interfaz | 03; `frontend/`, `tests/e2e/` | T-08, DEC-12 | UI-01; flujos por rol, confirmación y manejo de errores, E2E | Pendiente |
| T-10 Infraestructura y cierre | 07 y aceptación; `infra/`, compose, CI, `scripts/validate.sh` | T-02–09, DEC-09/12 | INF-01; suites completas, dependencias y arquitectura en CI reproducible | Pendiente |

El siguiente incremento debe cerrar decisiones de identidad y seguridad y completar las verificaciones de arquitectura antes de habilitar herramientas de negocio.
