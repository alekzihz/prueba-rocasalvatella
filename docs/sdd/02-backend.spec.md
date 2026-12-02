# Arquitectura propuesta

## Versiones de desarrollo

Para el backend se fija Python 3.12.3 y `fastapi[standard]==0.162.0` por petición del responsable. Las dependencias directas se declaran en `backend/requirements.txt`; Python se selecciona mediante `backend/.python-version` porque no es una dependencia instalable de pip. El bloqueo transitivo se genera para la plataforma de desarrollo antes de instalar; su portabilidad debe verificarse en otras plataformas.

## Decisión de forma

Propuesta: monolito modular Python con FastAPI como borde de entrada, PostgreSQL como persistencia propia y pgvector para recuperación. El proceso HTTP contiene REST y MCP Streamable HTTP. El ERP continúa como proceso/servicio externo; no se modifica ni se comparte su base de datos. Esta opción satisface el alcance MVP y preserva un único lugar para aplicar política, autorización y auditoría.

Se adopta SQLAlchemy 2.x como ORM y psycopg 3 como controlador PostgreSQL, con modelos y sesiones confinados a adaptadores de persistencia. La elección de herramienta de migraciones (Alembic u otra) sigue pendiente de DEC-09. La autenticación demo y la extracción estructurada se especifican en sus apartados; Anthropic se mantiene para respuestas del asistente, mientras la extracción de los contratos del kit usa reglas deterministas locales. Para embeddings se conserva inicialmente el modelo MiniLM existente tras un puerto configurable.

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
  rag/  # biblioteca RAG integrada en el mismo proceso
  brezo_mcp/  # adaptador MCP integrado en el mismo proceso
  migrations/  tests/  pyproject.toml  Dockerfile
```

`security/` implementa autenticación y mecanismos técnicos; las decisiones de autorización pertenecen a Application. Los esquemas REST no son entidades de dominio. `adapters/outbound/rag/` conecta puertos con la biblioteca `backend/rag/`, sin copiar algoritmos. El árbol es conceptual; subdividir solo cuando exista código que lo justifique.

`backend/rag/` se integra en la misma aplicación que `backend/app/`. Application coordina los casos de uso de ingesta, indexación y recuperación; el adaptador PostgreSQL/pgvector del backend implementa la persistencia y recuperación vectorial. La biblioteca RAG recibe dependencias sin importar implementaciones del backend y no decide RBAC ni confidencialidad. La rama `backend` desarrolla ambos; la rama `rag` conserva el código original como referencia. Véanse [RAG](04-rag.spec.md) y [ADR-0007](../adr/0007-ubicacion-rag.md).

## Puertos de Application

| Puerto | Responsabilidad | Adaptador inicial previsto |
|---|---|---|
| `IdentityProvider` | Autenticar y obtener actor (`empleado_id`, email, rol, sociedad). | Demo: cuentas locales PostgreSQL y bearer token opaco de 45 minutos; sociedad sigue pendiente (DEC-01). |
| `ErpProcurementGateway` | Consultar maestros/solicitudes; crear y actualizar solicitudes. | HTTP con API key y timeout. |
| `ContractRepository` / `DocumentRepository` | Metadatos, extracción, hash, estado y metadatos de visibilidad. | PostgreSQL + almacenamiento de objetos/volumen. |
| `KnowledgeRepository` | Escribir/buscar chunks con filtro de acceso y referencias. | PostgreSQL + pgvector. |
| `DocumentTextExtractor` | Extraer texto/páginas de PDF. | Adaptador PDF; OCR solo si evidencia futura lo exige. |
| `EmbeddingGenerator` / `AnswerGenerator` | Vectorizar y responder; devolver uso/modelo. | Modelo MiniLM existente inicialmente para embeddings; Anthropic para respuestas, con modelo configurable. El uso observado se persiste en `uso_llm` y se agrega para el dashboard según el actor. |
| `AuditLog` / `UsageMeter` | Auditoría funcional de peticiones HTTP y persistencia de `uso_llm`. | Logs JSON del proceso para HTTP; PostgreSQL para `uso_llm` y sus agregaciones por actor. |
| `Clock` / `IdempotencyStore` | Tiempo consistente y deduplicación de mutaciones. | Implementaciones de infraestructura. |

## Flujo de solicitud de compra

La consulta operativa del perfil `responsable` reutiliza los casos de uso y el gateway ERP para listar solicitudes filtradas por estado, proveedores y centros de coste. Es de solo lectura. El backend valida el rol desde la sesión; la API key ERP permanece en el servidor.

1. REST o MCP obtiene el actor exclusivamente del contexto autenticado. MCP actúa bajo la identidad del usuario y no recibe identidad/rol como argumentos de herramienta. Application aplica los permisos asociados a ese actor.
2. Application valida campos y permisos de la operación y consulta proveedor, sociedad, centro y solicitudes relevantes en ERP. Los tres roles de negocio y la cuenta `responsable` pueden consultar proveedores y el corpus documental; las operaciones mutantes y las aprobaciones se limitan a las acciones autorizadas para cada rol.
3. Domain anualiza importes recurrentes, agrega solicitudes del mismo proveedor y sociedad sin filtrar por empleado (incluye `registrada`, pendientes y aprobadas; excluye rechazadas), suma la nueva solicitud y evalúa homologación y umbrales. La ventana aprobada comprende 30 fechas naturales inclusivas desde las 00:00 de Europe/Madrid del primer día hasta el instante de evaluación.
4. Si no se requiere aprobación, el resultado determinista de la política es `aprobada`; si se requiere, el estado inicial es `pendiente_aprobacion`. Solo `comprador` resuelve la aprobación de compra y solo `legal` resuelve la aprobación legal; cuando se requieren ambas, el comprador decide primero y legal después. Una solicitud superior a 50.000 € no se representa como aprobada si falta cualquiera de las dos aprobaciones, aunque el ERP devuelva ese estado: Application proyecta `pendiente_aprobacion` hasta que consten ambos roles y aplica los filtros de estado sobre esa proyección. Un rechazo autorizado fija `rechazada`. El agente/LLM no concede aprobaciones ni altera transiciones.
5. Se registra auditoría/correlación y se llama al ERP. Ante timeout se consulta ERP; solo se valora reintento si se confirma ausencia, y un resultado no identificable pasa a revisión manual. No se duplica localmente el registro ERP. Las aprobaciones se ejecutan por un caso de uso separado y actor autorizado.

## Flujo documental/RAG

Archivo validado → almacenamiento/hash → extracción por páginas → extracción estructurada con revisión de estado → chunks con metadatos → embeddings → pgvector. Para una pregunta: autenticar → derivar filtro de campos/documentos → recuperar → construir contexto explícitamente marcado como evidencia no confiable → generar respuesta limitada → citar documento/página → guardar auditoría/uso según política de privacidad.

Se define una única operación de subida para PDF de contratos y políticas; el tipo solicitado no concede permisos ni determina por sí solo una clasificación confiable. La cuenta designada `responsable@brezo.com`, con rol `responsable`, es la única autorizada para subir, extraer y activar la indexación. La extracción estructurada de contratos y la indexación RAG comparten almacenamiento pero conservan estados propios; el resto de permisos de recuperación por rol se aplica según seguridad. Véase [RAG](04-rag.spec.md).

El contenido de C-06 Anexo III no puede alterar este flujo: no es una fuente autorizada de política ni de permisos.

## Contrato REST propuesto (BACK-01)

Rutas de documentos: un único `POST /api/v1/documentos/upload` multipart recibe los campos `tipo` (`contrato` o `politica`) y `archivo` (PDF binario); no existen endpoints de subida separados por tipo. El catálogo y la consulta de contenido autorizado están disponibles para los tres roles de negocio y aplican la proyección de BR-08; la descarga del PDF original y las operaciones de gestión documental siguen reservadas a la cuenta `responsable`. Le siguen `GET /api/v1/documentos/all` para listar el catálogo autorizado, `GET /api/v1/documentos/{id}` para consultar metadatos, `GET /api/v1/documentos/{id}/archivo` para descargar el PDF, `DELETE /api/v1/documentos/{id}` para eliminarlo, `POST /api/v1/documentos/{id}/extraer` para extraer y guardar los ocho campos contractuales con sus evidencias y `GET /api/v1/documentos/{id}/extraccion` para consultar ese resultado, y `POST /api/v1/documentos/{id}/indexar` para activar la ingesta. El `POST` de subida es el único que recibe bytes del cliente; calcula la huella SHA-256 antes de persistir y, si ya existe ese contenido, responde `422` sin crear otro registro ni escribir otra copia física, con independencia del nombre o tipo enviado. El catálogo valida también la existencia e integridad de la copia física y no muestra registros documentales huérfanos en PostgreSQL. La indexación y la extracción leen la copia persistida en `backend/data/contratos/` o `backend/data/politicas/` y nunca aceptan rutas arbitrarias ni leen directamente los directorios originales del kit. `DELETE` elimina el registro y las copias físicas controladas que correspondan a su huella, incluso si ya no queda copia física; no confirma éxito si el almacenamiento no puede completar la eliminación. Todas requieren sesión válida y primer acceso completado; la autorización concreta depende de si se trata de consulta autorizada o de gestión reservada. Las rutas son adaptadores finos y no permiten asignar estados arbitrarios. Las demás rutas de negocio (proveedores, asistente y solicitudes) quedan sujetas a sus contratos específicos; BR-04–08 y contrato ERP están en [sistema](00-system.spec.md).

La consulta del asistente se expone mediante `POST /api/v1/asistente/preguntar`, con una pregunta y sesión autenticada cuyo primer acceso esté completado. Application recupera un máximo de cinco fragmentos filtrados por el rol del actor, llama al proveedor configurado solo si hay evidencia, y guarda pregunta, respuesta y correo autenticado. La respuesta incluye el identificador de conversación; las referencias documentales aparecen en el texto generado. El campo `citas` de la conversación conserva la evidencia autorizada enviada al modelo como fuentes consultadas, que puede ser un conjunto más amplio que las citas finales. `GET /api/v1/asistente/historial` devuelve las conversaciones del `empleado_id` autenticado, ordenadas de más reciente a más antigua y con un límite entre 1 y 50; nunca acepta un identificador de usuario en la petición. No se aceptan rol, correo ni contexto documental del cliente como autoridad.

Cada petición efectivamente enviada al proveedor LLM registra una fila en `uso_llm` con el actor autenticado, operación, proveedor/modelo, tokens de entrada/salida/total cuando el proveedor los informe, latencia, estado, error y coste estimado cuando exista tarifa configurada. La escritura pertenece al caso de uso de Application y se aplica igual si la llamada se inicia desde REST, MCP o function calling. No se registra uso cuando el caso se abstiene antes de llamar al proveedor por falta de evidencia; un fallo o reintento enviado al proveedor queda registrado sin inventar tokens o coste.

El dashboard conectado expone `GET /api/v1/dashboard/uso-llm`, con un intervalo UTC opcional. Cualquier usuario autenticado recibe solo su resumen: número de llamadas, tokens observados de entrada/salida/total, latencia, errores y coste estimado disponible. El rol `responsable` recibe además el total agregado y el desglose por usuario identificado por cuenta/email, sin prompts, respuestas, citas ni secretos. La identidad y el alcance se derivan de la sesión; no se aceptan `usuario_id`, email o rol como autoridad. Los valores no devueltos por el proveedor se presentan como no disponibles y no como ceros inventados.

## Auditoría HTTP

Se emite un evento JSON por cada petición HTTP atendida por la aplicación, incluidas las rutas públicas, `/salud`, errores y el transporte MCP. Cada evento contiene fecha, actor autenticado si existe, método, plantilla de ruta, estado HTTP, resultado, duración y un identificador de correlación generado por el servidor y devuelto en la cabecera `X-Correlation-ID`. Las peticiones anónimas o con autenticación inválida se registran sin actor. No se registran cuerpos, cabeceras, parámetros de consulta, direcciones IP ni credenciales; para rutas no reconocidas se usa una etiqueta fija en vez de guardar la ruta enviada por el cliente.

Los eventos se escriben como una línea JSON en el log del proceso al finalizar la respuesta. El backend no persiste ni elimina estos logs: el colector de logs del entorno debe aplicar la retención acordada de 30 días. La auditoría HTTP es independiente del registro de conversación y de las métricas de uso del modelo; el comando local desactiva los access logs de Uvicorn para no duplicar registros ni incluir parámetros de consulta.

## Propuesta de conexión e identidad para la demo (AUTH-01)

Decisión para demo: autenticar cuentas locales en PostgreSQL, vinculadas por `empleado_id` al ERP, sin consultar el ERP durante el inicio de sesión. La caída del ERP no impide autenticar una cuenta local existente si PostgreSQL está disponible; las operaciones que necesitan ERP informan de su indisponibilidad. Esta opción es para la demo y no aprueba su uso en producción. Véanse [seguridad](06-security.spec.md), [modelo de datos](05-database.spec.md) y [ADR-0008](../adr/0008-identidad-local-demo.md).

La configuración de PostgreSQL procede de `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST` y `POSTGRES_PORT`. En desarrollo puede cargarse desde `.env` local excluido de Git; los ejemplos versionados no contienen secretos. La composición gestiona la conexión o pool y su cierre; los adaptadores de persistencia obtienen sesiones o conexiones de forma controlada, sin introducir infraestructura en Domain. La biblioteca, las migraciones y la gestión concreta de sesiones DB quedan pendientes (DEC-09).

Un comando demo separado de migraciones y arranque crea cuentas a partir de los usuarios suministrados, sin modificar el kit. Antes de crear cada una de las cuatro cuentas del ERP consulta `GET /empleados/{empleado_id}` mediante el puerto y adaptador ERP REST con `X-API-Key`. Por decisión del responsable, se añade una quinta cuenta local de administración, `responsable@brezo.com`, con ID reservado `E-05` y rol `responsable`; no representa un empleado ERP y no requiere esa validación. Si un empleado ERP no existe o no se puede validar, no crea esa cuenta y comunica el resultado. El proceso es repetible: no duplica cuentas ni restablece contraseñas existentes inadvertidamente. Las cuentas demo tienen contraseña inicial común, solo para desarrollo, almacenada mediante hash con sal. En el primer acceso deben cambiarla antes de utilizar operaciones ordinarias; no se imponen requisitos adicionales de longitud o complejidad. No se restablecen contraseñas en importaciones posteriores.

Contrato propuesto, bajo el prefijo REST que se acuerde:

- `POST /auth/login`: recibe email y contraseña, comprueba cuenta activa y credenciales y crea una sesión. Cuenta inexistente, inactiva o contraseña incorrecta reciben error genérico equivalente.
- `GET /auth/me`: exige sesión válida y devuelve la identidad, rol e indicador de primer acceso, sin hashes ni secretos.
- Cambio de contraseña: exige sesión autenticada y verifica el secreto actual; tras el primer cambio satisfactorio se desactiva el indicador y se revocan todas las sesiones del usuario. Debe volver a iniciar sesión con la contraseña nueva para acceder a las operaciones ordinarias.
- `POST /auth/logout`: invalida la sesión actual; las peticiones posteriores con ella no acceden a recursos protegidos.
- Las rutas de negocio requieren autenticación; las excepciones públicas, como login y salud, se enumerarán explícitamente. Una cuenta desactivada no conserva acceso por sesiones previas.

La sesión usa un bearer token opaco, aleatorio y no predecible con duración de 45 minutos. Se envía como `Authorization: Bearer`; en base de datos se conserva solo el hash del token junto con su usuario, expiración y revocación. `/auth/logout` revoca el token y las rutas protegidas comprueban sesión y cuenta activa. Security autentica y construye el contexto; Application aplica los autorizadores compartidos por REST, MCP y asistente. Ningún rol o identidad declarado por cliente o modelo concede autoridad. La fuente/actualización de `sociedad_id`, el acceso MCP y la política de limitación de intentos siguen pendientes (DEC-01/10).

Ruta única propuesta para PDF: `POST /api/v1/documentos/upload` recibe un archivo y el tipo solicitado. Exige bearer token, primer acceso completado y autorización de la cuenta designada. El servidor valida y almacena el archivo; la extracción de contratos y la indexación conservan estados independientes. No se aceptan rutas, identidad o clasificación declaradas por el cliente como autoridad.

**Aceptación:** BR-01–11, NFR-01/02 y pruebas de [acceptance](acceptance.md); el ERP requiere cabecera, 401 para clave incorrecta, 422 para cabecera ausente, 404/422 y 503; timeout ambiguo no se reintenta a ciegas. Un bloqueo local no impide escrituras externas al ERP ni garantiza atomicidad entre procesos; aplicar reconciliación de DEC-11. **Dependencias:** identidad, ERP, persistencia y puertos. **Riesgos:** TOCTOU al sumar solicitudes y ausencia de idempotencia ERP. **Pendientes:** DEC-01/05 y decisiones de MCP/producción no necesarias para este gateway REST.
