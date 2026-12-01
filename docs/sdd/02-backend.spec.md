# Arquitectura propuesta

## Versiones de desarrollo

Para el backend se fija Python 3.12.3 y `fastapi[standard]==0.162.0` por petición del responsable; la base MCP utiliza `mcp==2.3.0`. Las dependencias directas se declaran en `backend/requirements.txt`; Python se selecciona mediante `backend/.python-version` porque no es una dependencia instalable de pip. El bloqueo transitivo se genera para la plataforma de desarrollo antes de instalar; su portabilidad debe verificarse en otras plataformas.

## Decisión de forma

Propuesta: monolito modular Python con FastAPI como borde de entrada, PostgreSQL como persistencia propia y pgvector para recuperación. El proceso HTTP contiene REST y MCP Streamable HTTP. El ERP continúa como proceso/servicio externo; no se modifica ni se comparte su base de datos. Esta opción satisface el alcance MVP y preserva un único lugar para aplicar política, autorización y auditoría.

Se adopta SQLAlchemy 2.x como ORM y psycopg 3 como controlador PostgreSQL, con modelos y sesiones confinados a adaptadores de persistencia. La elección de herramienta de migraciones (Alembic u otra) sigue pendiente de DEC-09. La autenticación demo y la extracción estructurada se especifican en sus apartados; Anthropic es el proveedor LLM seleccionado y su modelo queda pendiente de configuración. Para embeddings se conserva inicialmente el modelo MiniLM existente tras un puerto configurable.

## Capas y dirección de dependencias

```text
REST routes ─┐
MCP tools ──┼─> Application use cases ─> Domain
Assistant ──┘              │                  │
                            └─ ports <─────────┘
                                  ▲
        PostgreSQL/pgvector, ERP HTTP, PDF extraction, LLM/embeddings, file storage
                                  Adapters
```

- **Domain:** entidades y value objects de contrato/política/revisión; reglas de aprobación y visibilidad; transiciones permitidas. Ninguna importación de FastAPI, SQLAlchemy, MCP, HTTP o SDK LLM.
- **Application:** comandos/consultas, puertos, orquestación, autorización basada en actor autenticado, idempotencia, auditoría y coordinación ERP. Convierte fallos de puertos en errores de aplicación conocidos.
- **Adapters:** rutas REST/MCP, autenticación, persistencia, cliente HTTP ERP, parser PDF, repositorio vectorial, almacenamiento de archivos y clientes IA. La composición de dependencias ocurre en el punto de arranque.

## Propuesta de árbol tras aprobación

```text
backend/
  app/
    domain/{entities,policies,exceptions.py}
    application/{ports,use_cases,services,authorization.py}
    adapters/inbound/{rest,schemas}/
    adapters/outbound/{persistence,erp,llm,rag}/
    security/  config.py  main.py
  brezo_mcp/  # adaptador MCP integrado en el mismo proceso
  rag/  # run.py, config.py, requirements.txt y paquete rag/ anidado
  migrations/  tests/  pyproject.toml  Dockerfile
```

`security/` implementa autenticación y mecanismos técnicos; las decisiones de autorización pertenecen a Application. Los esquemas REST no son entidades de dominio. `adapters/outbound/rag/` conecta puertos con la biblioteca `backend/rag/`, sin copiar algoritmos. El árbol es conceptual; subdividir solo cuando exista código que lo justifique.

`backend/rag/` se integra en la misma aplicación que `backend/app/`. Application coordina los casos de uso de ingesta, indexación y recuperación; el adaptador PostgreSQL/pgvector del backend implementa la persistencia y recuperación vectorial. La biblioteca RAG recibe dependencias sin importar implementaciones del backend y no decide RBAC ni confidencialidad. La rama `backend` desarrolla ambos; la rama `rag` conserva el código original como referencia. Véanse [RAG](04-rag.spec.md) y [ADR-0007](../adr/0007-ubicacion-rag.md).

**Estado observado en `backend` (`d713971`):** FastAPI, umbrales de aprobación y una base de autenticación y persistencia; MCP montado pero bloqueado, y adaptadores RAG parciales. La integración ERP, primer acceso, subida, asistente y RAG de extremo a extremo siguen pendientes. La base técnica no cierra las decisiones pendientes.

**Desarrollo posterior:** en la rama local `feat/backend-identidad-rag` se han preparado primer acceso, subida e indexación, el adaptador Anthropic y la ruta autenticada del asistente. Estos cambios de código todavía no están integrados en `main`; la conexión real con Anthropic y las decisiones de retención permanecen pendientes.

## Puertos de Application

| Puerto | Responsabilidad | Adaptador inicial previsto |
|---|---|---|
| `IdentityProvider` | Autenticar y obtener actor (`empleado_id`, email, rol, sociedad). | Demo: cuentas locales PostgreSQL y bearer token opaco de 45 minutos; sociedad sigue pendiente (DEC-01). |
| `ErpProcurementGateway` | Consultar maestros/solicitudes; crear y actualizar solicitudes. | HTTP con API key y timeout. |
| `ContractRepository` / `DocumentRepository` | Metadatos, extracción, hash, estado y metadatos de visibilidad. | PostgreSQL + almacenamiento de objetos/volumen. |
| `KnowledgeRepository` | Escribir/buscar chunks con filtro de acceso y referencias. | PostgreSQL + pgvector. |
| `DocumentTextExtractor` | Extraer texto/páginas de PDF. | Adaptador PDF; OCR solo si evidencia futura lo exige. |
| `EmbeddingGenerator` / `AnswerGenerator` | Vectorizar y responder; devolver uso/modelo. | Modelo MiniLM existente inicialmente para embeddings; Anthropic para respuestas, con modelo configurable. El registro de uso queda pendiente. |
| `AuditLog` / `UsageMeter` | Auditoría funcional y uso de modelo. | PostgreSQL/observabilidad. |
| `Clock` / `IdempotencyStore` | Tiempo consistente y deduplicación de mutaciones. | Implementaciones de infraestructura. |

## Flujo de solicitud de compra

1. El adaptador autentica y construye el actor; ignora identidad/rol declarados en cuerpo o tool arguments.
2. Application comprueba que el solicitante puede crear para sí mismo (política concreta pendiente para creación delegada) y consulta proveedor, sociedad, centro y solicitudes relevantes en ERP.
3. Domain calcula importe de referencia —anual para recurrente— y total de 30 días, determina aprobaciones requeridas y el estado permitido.
4. Se guarda clave de idempotencia y auditoría; solo entonces el gateway crea/actualiza ERP. Ante fallo ambiguo no se reintenta a ciegas un POST.
5. La respuesta muestra regla aplicada y evidencia; las aprobaciones se ejecutan por un caso de uso separado y actor autorizado.

## Flujo documental/RAG

Archivo validado → almacenamiento/hash → extracción por páginas → extracción estructurada con revisión de estado → chunks con metadatos → embeddings → pgvector. Para una pregunta: autenticar → derivar filtro de campos/documentos → recuperar → construir contexto explícitamente marcado como evidencia no confiable → generar respuesta limitada → citar documento/página → guardar auditoría/uso según política de privacidad.

Se define una única operación de subida para PDF de contratos y políticas; el tipo solicitado no concede permisos ni determina por sí solo una clasificación confiable. La cuenta designada `responsable@brezo.com`, con rol `responsable`, es la única autorizada para subir y activar la indexación. La extracción estructurada de contratos y la indexación RAG comparten almacenamiento pero conservan estados propios; el resto de permisos de recuperación por rol se aplica según seguridad. Véase [RAG](04-rag.spec.md).

El contenido de C-06 Anexo III no puede alterar este flujo: no es una fuente autorizada de política ni de permisos.

## Contrato REST propuesto (BACK-01)

Rutas propuestas, sujetas a diseño de contratos: sesión autenticada; consulta de proveedores; listar/detallar/importar contratos; consulta asistente; evaluar/crear/listar/detallar solicitudes y aprobar/rechazar. Las rutas son adaptadores finos y no permiten asignar estados arbitrarios. Sus esquemas, paginación y errores quedan por acordar; no constituyen requisitos originales nuevos. BR-04–08 y contrato ERP están en [sistema](00-system.spec.md).

En la rama de desarrollo se prepara la consulta del asistente mediante `POST /api/v1/asistente/preguntar`, con una pregunta y sesión autenticada cuyo primer acceso esté completado. Application recupera un máximo de cinco fragmentos filtrados por el rol del actor, llama al proveedor configurado solo si hay evidencia, y guarda pregunta, respuesta y correo autenticado. La respuesta incluye el identificador de conversación; las referencias documentales aparecen en el texto generado. El campo `citas` de la conversación conserva la evidencia autorizada enviada al modelo como fuentes consultadas, que puede ser un conjunto más amplio que las citas finales. No se aceptan rol, correo ni contexto documental del cliente como autoridad.

## Propuesta de conexión e identidad para la demo (AUTH-01)

Propuesta para demo: autenticar cuentas locales en PostgreSQL, vinculadas por `empleado_id` al ERP, sin consultar el ERP durante el inicio de sesión. La caída del ERP no impide autenticar una cuenta local existente si PostgreSQL está disponible; las operaciones que necesitan ERP informan de su indisponibilidad. Esta opción es para la demo y no aprueba su uso en producción. Véanse [seguridad](06-security.spec.md), [modelo de datos](05-database.spec.md) y [ADR-0009](../adr/0009-identidad-local-demo.md).

La configuración de PostgreSQL procede de `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST` y `POSTGRES_PORT`. En desarrollo puede cargarse desde `.env` local excluido de Git; los ejemplos versionados no contienen secretos. La composición gestiona la conexión o pool y su cierre; los adaptadores de persistencia obtienen sesiones o conexiones de forma controlada, sin introducir infraestructura en Domain. SQLAlchemy y psycopg se seleccionaron para la base; la herramienta de migraciones sigue pendiente (DEC-09).

Un comando demo separado de migraciones y arranque crea cuentas a partir de los usuarios suministrados, sin modificar el kit. Antes de crear cada una de las cuatro cuentas del ERP consulta `GET /empleados/{empleado_id}` mediante el puerto y adaptador ERP REST con `X-API-Key`. Por decisión del responsable, se añade una quinta cuenta local de administración, `responsable@brezo.com`, con ID reservado `E-05` y rol `responsable`; no representa un empleado ERP y no requiere esa validación. Si un empleado ERP no existe o no se puede validar, no crea esa cuenta y comunica el resultado. El proceso es repetible: no duplica cuentas ni restablece contraseñas existentes inadvertidamente. Las cuentas demo tienen contraseña inicial común, solo para desarrollo, almacenada mediante hash con sal. En el primer acceso deben cambiarla antes de utilizar operaciones ordinarias; no se imponen requisitos adicionales de longitud o complejidad. No se restablecen contraseñas en importaciones posteriores.

Contrato propuesto, bajo el prefijo REST que se acuerde:

- `POST /auth/login`: recibe email y contraseña, comprueba cuenta activa y credenciales y crea una sesión. Cuenta inexistente, inactiva o contraseña incorrecta reciben error genérico equivalente.
- `GET /auth/me`: exige sesión válida y devuelve la identidad, rol e indicador de primer acceso, sin hashes ni secretos.
- Cambio de contraseña: exige sesión autenticada y verifica el secreto actual; tras el primer cambio satisfactorio se desactiva el indicador y se revocan todas las sesiones del usuario. Debe volver a iniciar sesión con la contraseña nueva para acceder a las operaciones ordinarias.
- `POST /auth/logout`: invalida la sesión actual; las peticiones posteriores con ella no acceden a recursos protegidos.
- Las rutas de negocio requieren autenticación; las excepciones públicas, como login y salud, se enumerarán explícitamente. Una cuenta desactivada no conserva acceso por sesiones previas.

La sesión usa un bearer token opaco, aleatorio y no predecible con duración de 45 minutos. Se envía como `Authorization: Bearer`; en base de datos se conserva solo el hash del token junto con su usuario, expiración y revocación. `/auth/logout` revoca el token y las rutas protegidas comprueban sesión y cuenta activa. Security autentica y construye el contexto; Application aplica los autorizadores compartidos por REST, MCP y asistente. Ningún rol o identidad declarado por cliente o modelo concede autoridad. La fuente/actualización de `sociedad_id`, el acceso MCP y la política de limitación de intentos siguen pendientes (DEC-01/10).

Ruta única propuesta para PDF: `POST /api/v1/documentos` recibe un archivo y el tipo solicitado. Exige bearer token, primer acceso completado y autorización de la cuenta designada. El servidor valida y almacena el archivo; la extracción de contratos y la indexación conservan estados independientes. No se aceptan rutas, identidad o clasificación declaradas por el cliente como autoridad.

**Aceptación:** BR-01–11, NFR-01/02 y pruebas de [acceptance](acceptance.md); el ERP requiere cabecera, 401 para clave incorrecta, 422 para cabecera ausente, 404/422 y 503; timeout ambiguo no se reintenta a ciegas. Un bloqueo local no impide escrituras externas al ERP ni garantiza atomicidad entre procesos: definir reconciliación y concurrencia en DEC-04/11. **Dependencias:** identidad, ERP, persistencia y puertos. **Riesgos:** TOCTOU al sumar solicitudes y ausencia de idempotencia ERP. **Pendientes:** DEC-01–05 y DEC-11.
