# Infraestructura y verificación

## Requisitos y restricciones (INF-01)

El perfil de desarrollo local aprobado usa `scripts/start-local.sh` para sincronizar las dependencias del backend desde `backend/requirements.lock` y las del frontend desde `frontend/package-lock.json`, y después iniciar tres procesos locales: ERP mock en `127.0.0.1:8100`, backend en `127.0.0.1:8000` y frontend Vite en `127.0.0.1:5173`. El ERP mock reutiliza el entorno virtual del backend porque sus requisitos FastAPI/Uvicorn están cubiertos por el lock existente; no se modifica su implementación ni sus datos.

PostgreSQL/pgvector es el único servicio del Compose local, definido en `infraestructura-local/compose.yaml` con la imagen `pgvector/pgvector:pg16`. El puerto se publica solo en loopback, el volumen conserva los datos y el healthcheck comprueba disponibilidad. Compose obtiene `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_PORT` de `infraestructura-local/.env`, cuyo ejemplo versionado no contiene secretos. En un volumen nuevo monta `backend/migrations/` como `/docker-entrypoint-initdb.d` para crear en orden la extensión, tablas, índices y restricciones. Backend y ERP/frontend siguen siendo procesos locales, no contenedores.

El arranque no carga seeds ni elimina volúmenes. PostgreSQL ejecuta las
migraciones automáticamente solo cuando inicializa un volumen nuevo; un volumen
existente no se modifica ni repite SQL. Al terminar el script se detienen los
tres procesos de aplicación; PostgreSQL y su volumen permanecen activos.

La arquitectura de despliegue sigue siendo una propuesta independiente: aplicación contenerizada con FastAPI/MCP, red interna y empaquetado frontend están pendientes. IaC adicional solo se añade si aparece una necesidad real.

### Aceptación del perfil local

- El lanzador falla con instrucciones claras si faltan `uv`, Node/npm, `curl`, Docker Compose o `backend/.env`; usa el lock de Python con hashes y `npm ci`, sin alterar manifiestos.
- PostgreSQL informa estado saludable antes de iniciar las aplicaciones; el lanzador comprueba `/salud` del ERP y backend y la página raíz de Vite antes de declarar los servicios disponibles.
- Interrumpir el lanzador detiene solo los procesos que inició y conserva el contenedor y los datos de PostgreSQL.
- Las tablas declaradas por las migraciones existentes se inventarían en [05-database.spec.md](05-database.spec.md); el arranque las aplica automáticamente solo al crear el volumen local por primera vez.

## Validación propuesta

`scripts/validate.sh` será un punto de entrada versionado, con fallo temprano y salida no cero: lint, tipos, análisis de dependencias, unitarios, arquitectura, integración, seguridad, RAG, MCP y E2E. Perfiles explícitos `fast` y `all` permitirán al agente ejecutar controles rápidos y a CI ejecutar la suite completa con servicios efímeros. No omitir silenciosamente un control requerido: informar prerrequisitos ausentes. CI ejecuta desde checkout limpio, dependencias fijadas y secretos de prueba, sin acceso a credenciales reales. Herramientas candidatas para evaluar: pytest/coverage, Ruff, mypy, import-linter y auditor de dependencias; selección y versiones DEC-09.

Reglas automáticas: Domain no importa Application, adapters, infraestructura ni frameworks; Application no importa adapters, MCP, RAG concreto, ORM ni clientes HTTP; MCP no importa adaptadores de salida ni SDK ERP/DB; RAG reutilizable no importa backend ni MCP; prohibir ciclos. Complementar análisis de imports con tests de contratos, porque no prueba filtración en tiempo de ejecución.

**Aceptación:** el perfil local cumple los criterios anteriores. El futuro script de validación y CI fallan ante violaciones sembradas; suites completas reproducibles y E2E de un flujo permitido y uno denegado siguen pendientes. **Dependencias:** selección DEC-09 y componentes implementados. **Riesgos:** CI verde con pruebas omitidas, dependencias flotantes, secretos en logs. **Pendientes:** herramientas, perfiles de CI y política de cobertura (DEC-09/12).
