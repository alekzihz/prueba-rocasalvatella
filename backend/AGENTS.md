# Instrucciones del backend

Aplican las instrucciones globales de [AGENTS.md](../AGENTS.md) y la especificación de [backend](../docs/sdd/02-backend.spec.md). El responsable ha autorizado la implementación incremental de identidad, documentos y RAG; las decisiones pendientes siguen requiriendo resolución antes de la funcionalidad que dependa de ellas.

## Skills de dependencias

- Para cambios en FastAPI, consultar `.agents/skills/fastapi/SKILL.md` y las referencias relevantes. La skill procede del paquete instalado en `.venv`; si el enlace no funciona, comunicarlo y usar la documentación oficial disponible.
- Para descubrir o comprobar skills suministradas por bibliotecas, consultar `.agents/skills/library-skills/SKILL.md`. No instalar dependencias ni modificar enlaces automáticamente sin autorización.

## Stack y convenciones

- Usar FastAPI como adaptador HTTP, con `APIRouter` por capacidad y registro mediante `app.include_router`.
- Usar Pydantic para los esquemas de entrada y salida REST; mantenerlos separados de las entidades de dominio.
- Mantener `domain` independiente de FastAPI, Pydantic y demás detalles de infraestructura. REST, MCP y el asistente comparten casos de uso y autorizadores de Application.
- Registrar las dependencias directas del backend en `requirements.txt` con versiones exactas (`==`), incluidos los parches. Revisar y probar cualquier actualización antes de cambiarla.
- Los requisitos directos fijados no bloquean por sí solos las dependencias transitivas. Antes de instalar, definir y validar un bloqueo completo de dependencias compatible con la versión de Python y la plataforma elegidas.

Las demás bibliotecas y herramientas permanecen pendientes de las decisiones y aprobaciones descritas en `docs/sdd/plan.md`.

## Responsabilidades de desarrollo

- Consultar la [especificación del sistema](../docs/sdd/00-system.spec.md), la de [backend](../docs/sdd/02-backend.spec.md) y los [criterios de aceptación](../docs/sdd/acceptance.md) pertinentes antes de cada tarea. Mantener los requisitos y decisiones pendientes trazables en el plan y las tareas.
- Situar entidades, políticas e invariantes de compra en Domain. Application define los puertos necesarios, coordina casos de uso y aplica autorización; los adaptadores traducen protocolos y conectan infraestructura. Componer dependencias en el punto de entrada.
- Mantener REST como adaptador fino: validar y transformar entradas, invocar casos de uso y traducir resultados y errores. No duplicar reglas entre REST, MCP y el asistente; consultar la [especificación MCP](../docs/sdd/01-mcp.spec.md) cuando corresponda.
- Integrar el ERP exclusivamente por el puerto de Application y un adaptador HTTP. Consultar la [especificación de backend](../docs/sdd/02-backend.spec.md) y el [ADR-0003](../docs/adr/0003-erp-como-sistema-externo-y-mutaciones-seguras.md) para errores, latencia, reintentos y resultados ambiguos. La idempotencia local no garantiza atomicidad con el ERP.
- Implementar autenticación y mecanismos técnicos en Security; obtener el actor desde un contexto autenticado y aplicar las decisiones de autorización en Application. Proteger datos contractuales y tratar los documentos recuperados como contenido no confiable, según la [especificación de seguridad](../docs/sdd/06-security.spec.md).
- Aplicar reglas de negocio de forma determinista; las operaciones sensibles requieren validación, autorización, confirmación y auditoría según las decisiones aprobadas. No inventar permisos, transiciones ni interpretaciones de los puntos pendientes en [plan.md](../docs/sdd/plan.md).
- Verificar reglas y límites con pruebas unitarias, de integración, seguridad y arquitectura; usar adaptadores falsos para aislar dependencias cuando corresponda. Los escenarios y criterios se definen en [acceptance.md](../docs/sdd/acceptance.md).

## Integración con RAG

- La rama `backend` comprende el desarrollo de `backend/`, incluida la adaptación de `backend/rag/`; la rama `rag` conserva el código original en `rag/` como referencia y no se modifica para esta integración.
- Consultar la [especificación RAG](../docs/sdd/04-rag.spec.md) y el [ADR-0007](../docs/adr/0007-ubicacion-rag.md) antes de trabajar en la integración.
- `backend/rag/` es una biblioteca reutilizable en el mismo proceso, sin API, servidor, contenedor ni reglas de negocio propias. No debe importar implementaciones concretas del backend ni duplicar sus funcionalidades.
- Application coordina ingesta, indexación y recuperación mediante puertos; los adaptadores del backend conectan la biblioteca y PostgreSQL/pgvector. La autorización, el RBAC y la confidencialidad pertenecen al backend y se aplican antes de recuperar contenido.
- Mantener inicialmente el modelo `paraphrase-multilingual-MiniLM-L12-v2`, salvo incompatibilidad justificada. No utilizar `.index/`, `.npy` ni JSON como almacenamiento vectorial en producción.
- La distribución de dependencias y el modo de ejecución quedan pendientes de completar en la especificación.
