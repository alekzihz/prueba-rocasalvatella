# Infraestructura y verificación

## Requisitos y restricciones (INF-01)

Propuesta local: un contenedor de aplicación que integra FastAPI y MCP; PostgreSQL con pgvector y ERP mock como dependencias separadas. Frontend puede servirse de forma local o como recurso estático; su empaquetado queda pendiente. Una red interna limita el acceso a base de datos y ERP, con configuración por entorno y `.env.example` sin secretos reales. Persistencia propia mediante volúmenes controlados; el ERP mantiene su comportamiento volátil. Compose es una propuesta para reproducibilidad, no despliegue realizado. IaC adicional solo si aparece una necesidad real.

## Validación propuesta

`scripts/validate.sh` será un punto de entrada versionado, con fallo temprano y salida no cero: lint, tipos, análisis de dependencias, unitarios, arquitectura, integración, seguridad, RAG, MCP y E2E. Perfiles explícitos `fast` y `all` permitirán al agente ejecutar controles rápidos y a CI ejecutar la suite completa con servicios efímeros. No omitir silenciosamente un control requerido: informar prerrequisitos ausentes. CI ejecuta desde checkout limpio, dependencias fijadas y secretos de prueba, sin acceso a credenciales reales. Herramientas candidatas para evaluar: pytest/coverage, Ruff, mypy, import-linter y auditor de dependencias; selección y versiones DEC-09.

Reglas automáticas: Domain no importa Application, adapters, infraestructura ni frameworks; Application no importa adapters, MCP, RAG concreto, ORM ni clientes HTTP; MCP no importa adaptadores de salida ni SDK ERP/DB; RAG reutilizable no importa backend ni MCP; prohibir ciclos. Complementar análisis de imports con tests de contratos, porque no prueba filtración en tiempo de ejecución.

**Aceptación:** script y CI fallan ante violación sembrada, suites completas ejecutables reproduciblemente; E2E cubre un flujo permitido y uno denegado. **Dependencias:** selección DEC-09, infraestructura y componentes implementados. **Riesgos:** CI verde con pruebas omitidas, dependencias flotantes, secretos en logs. **Pendientes:** versiones, herramientas, perfiles y política de cobertura (DEC-09/12).
