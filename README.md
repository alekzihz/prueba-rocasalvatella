# Brezo Logística — Asistente de compras

Prototipo de gestión de compras asistida por inteligencia artificial para Brezo Logística. El repositorio reúne las especificaciones y una implementación parcial: algunas capacidades ya tienen API y persistencia, mientras que varias pantallas de negocio siguen usando datos de demostración.

## Estructura del proyecto

```text
.
├── AGENTS.md          # Instrucciones globales de desarrollo
├── backend/           # API FastAPI, casos de uso, dominio, RAG y adaptador MCP
├── frontend/          # Interfaz React/TypeScript
├── rag/               # Prototipo original de recuperación documental
├── erp-mock/          # ERP simulado; se conserva sin cambios
├── infraestructura-local/ # PostgreSQL/pgvector para desarrollo
├── docs/
│   ├── adr/           # Decisiones arquitectónicas
│   └── sdd/           # Especificaciones, criterios y plan de trabajo
├── scripts/           # Arranque local y sincronización selectiva
├── contratos/         # Contratos PDF originales
├── politica/          # Política de compras original
└── usuarios.json      # Usuarios de demostración
```

El backend y el frontend describen con más detalle su estado en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md). Las pantallas que todavía usan fixtures son demostrativas y no representan datos confirmados por el servidor.

## Arranque local

Requisitos: `uv`, Node.js/npm, `curl` y Docker con Docker Compose v2. `uv` prepara Python 3.12.3 para el backend.

Si aún no existe `backend/.env`, créalo copiando `backend/.env.example` y configura al menos `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` y `ERP_API_KEY`. La clave `ERP_API_KEY` se comparte con el ERP mock. No guardes el archivo `.env` en Git.

Desde la raíz del repositorio:

```bash
./scripts/start-local.sh
```

El script sincroniza el backend desde `backend/requirements.lock`, instala el frontend con `npm ci` usando su lockfile, levanta PostgreSQL/pgvector y arranca los procesos locales:

| Servicio | URL |
|---|---|
| Frontend | `http://127.0.0.1:5173` |
| Backend | `http://127.0.0.1:8000` |
| ERP mock | `http://127.0.0.1:8100` |
| PostgreSQL | `127.0.0.1:5432` por defecto |

Pulsa Ctrl+C para detener frontend, backend y ERP mock. PostgreSQL y el volumen persisten; para detener el contenedor sin borrar datos, ejecuta `docker compose --env-file backend/.env -f infraestructura-local/compose.yaml down`. El lanzador no aplica migraciones ni seeds. El inventario del esquema declarado por las migraciones está en [docs/sdd/05-database.spec.md](docs/sdd/05-database.spec.md); revisa y aplica los SQL aparte antes de usar endpoints que requieran esas tablas.

## Soluciones contempladas

1. **Ingesta de contratos.** El kit incluye seis PDF en [contratos/](contratos/), que deben cargarse al catálogo para la demo. El flujo extrae proveedor, CIF, objeto, importe anual sin IVA, fechas de inicio y fin, renovación automática y penalizaciones. El backend aplica reglas deterministas a los seis contratos, conserva la extracción con evidencias de página y la deja pendiente de revisión; esta extracción no requiere una llamada al LLM.
2. **Asistente conversacional.** Permite consultar contratos y política de compras. Recupera contenido autorizado y responde con referencias al documento y la página que sustentan la respuesta; si no encuentra evidencia suficiente, debe comunicar esa limitación. También muestra una sección de preguntas frecuentes mantenida como referencia de la política vigente.
3. **Agente de solicitudes.** La lógica del backend registra solicitudes en el ERP, calcula las aprobaciones requeridas e informa el estado consultable. Con proveedor homologado, hasta 10.000 € no se requiere aprobación previa; por encima de 10.000 € y hasta 50.000 € se requiere Compras, y por encima de 50.000 € se requieren Compras y Legal. Un proveedor no homologado requiere aprobación de Compras con cualquier importe. Se consideran importes sin IVA, importes anuales para servicios recurrentes y compras relacionadas del mismo proveedor y sociedad en los últimos 30 días. Cada rol solo puede aprobar o rechazar la parte que le corresponde. La interfaz lista, crea y permite decidir solicitudes mediante los endpoints REST aprobados; el catálogo remoto de maestros ERP queda pendiente.
4. **Roles y acceso.** Solicitante, comprador y legal acceden a la información conforme a la sección 6 de la política. Los tres pueden consultar el catálogo y los datos permitidos del contrato; importes, tarifas y penalizaciones se reservan a comprador y legal. Las aprobaciones también están separadas por función: Compras no sustituye la revisión Legal ni viceversa. Existe además un rol administrativo para gestionar documentos y consultar métricas, pero no sustituye esas aprobaciones.

### Aclaración de la contradicción y límites del ERP

La política v3 vigente desde el 1 de enero de 2026 fija el umbral de 10.000 €. La mención de 15.000 € de la FAQ de 2024 se considera sustituida; la FAQ del asistente identifica la versión vigente y aclara la discrepancia. Las reglas de compras se aplican en el backend, no se delegan al LLM ni al ERP.

El ERP mock se mantiene intacto. La integración usa exclusivamente su API REST y la cabecera `X-API-Key`, configurada mediante el entorno. El ERP aporta los datos maestros y registra las solicitudes, pero no aplica la política de compras; las validaciones y aprobaciones corresponden a la aplicación.

## Tecnologías

| Componente | Tecnologías y uso |
|---|---|
| Backend | Python 3.12, FastAPI y Pydantic; arquitectura modular con dominio y casos de uso separados de los adaptadores. |
| Persistencia y RAG | PostgreSQL, SQLAlchemy, psycopg y pgvector; `pypdf` para leer PDF y Sentence Transformers/PyTorch para embeddings. La recuperación filtra por permisos y conserva referencias documentales. |
| Asistente | Anthropic para generar respuestas basadas en evidencia recuperada. La autenticación, las reglas de compras y las aprobaciones son deterministas y no las decide el modelo. |
| Frontend | React, TypeScript, Vite, React Router y Zustand; Vitest para pruebas. Algunas vistas de negocio todavía emplean fixtures. |
| Servicios de desarrollo | Docker Compose para PostgreSQL/pgvector; el ERP simulado expone una API REST. El adaptador MCP está integrado en el backend, pero sus herramientas permanecen bloqueadas mientras no haya un contexto autenticado. |

Las credenciales y opciones de conexión se configuran mediante variables de entorno; no se deben incluir secretos en el repositorio.

## Scripts del repositorio

| Script | Función |
|---|---|
| [`scripts/start-local.sh`](scripts/start-local.sh) | Sincroniza las dependencias fijadas, inicia PostgreSQL/pgvector y arranca ERP mock, backend y frontend. No ejecuta migraciones ni carga datos iniciales. |
| [`scripts/backend-sincronizacion.sh`](scripts/backend-sincronizacion.sh), [`scripts/frontend-sincronizacion.sh`](scripts/frontend-sincronizacion.sh), [`scripts/erp-sincronizacion.sh`](scripts/erp-sincronizacion.sh), [`scripts/mcp-sincronizacion.sh`](scripts/mcp-sincronizacion.sh) y [`scripts/rag-sincronizacion.sh`](scripts/rag-sincronizacion.sh) | Cambian a la rama del componente y recuperan de `chore/ai-specs` las instrucciones de agente del componente y el propio script; requieren un árbol de trabajo limpio. |
| [`scripts/main-sinronizacion.sh`](scripts/main-sinronizacion.sh) | Cambia a `main` y recupera desde `chore/ai-specs` los archivos añadidos o modificados, excepto `README.md`; requiere un árbol de trabajo limpio. |

## Monitorización

El backend emite una línea JSON por petición HTTP, con método, ruta, estado, resultado, duración, identificador de correlación y actor autenticado cuando corresponda. La respuesta incluye ese identificador en `X-Correlation-ID`. Los logs excluyen cuerpos, cabeceras, parámetros de consulta, direcciones IP y credenciales; el arranque desactiva los access logs estándar de Uvicorn.

El consumo observado del LLM se registra separadamente en PostgreSQL y se consulta desde el dashboard: cada usuario ve su propio resumen y el rol administrativo puede consultar el total y el desglose por usuario. El dashboard no expone prompts ni respuestas, y los tokens o costes que el proveedor no informe se muestran como no disponibles. La retención de logs por 30 días depende del colector del entorno; no la aplica el backend local.

## Documentación para agentes

Las especificaciones y criterios de aceptación están en [docs/sdd](./docs/sdd/) y las decisiones arquitectónicas en [docs/adr](./docs/adr/). Consulta el [registro de aclaraciones](./docs/sdd/registro-cambios.md) para conocer las correcciones recientes y sus fuentes. Las decisiones pendientes permanecen en [plan.md](./docs/sdd/plan.md).

## Especificación frontend

La especificación ampliada del frontend está en
[docs/sdd/03-frontend.spec.md](./docs/sdd/03-frontend.spec.md). Define la
arquitectura visual de Brezo Workspace, sus rutas, estados, roles, criterios de
accesibilidad y contratos pendientes con backend.

La interfaz combina autenticación, carga y consulta documental conectadas al
backend con vistas de negocio que todavía usan fixtures. Distingue los datos de
demostración de los resultados confirmados por el servidor; solicitudes usa ya
el backend para listar, crear, aprobar y rechazar.
