# Registro de aclaraciones de especificación

## 2026-12-02 — Integración RAG/ERP y estados de aprobación

Se documenta la integración actual del dashboard conectado, el registro de uso
LLM y la gestión de solicitudes con catálogos ERP. El asistente aplica la
proyección por rol antes de RAG, permite a solicitantes consultar contratos sin
exponer metadatos de fuente y bloquea consultas económicas reservadas. Los
documentos recuperados siguen siendo datos no confiables aunque se delimiten
con XML; las alertas de seguridad se validan y solo se muestran a responsable,
por nombre de documento, sin hash ni reproducción de la instrucción.

La interfaz documental reserva el visor PDF a los roles autorizados y muestra
al solicitante los datos extraídos permitidos. El agente de compras carga
proveedores y centros de coste mediante backend; el backend deriva el
solicitante de la sesión y determina aprobaciones y estado. Para solicitudes
superiores a 50.000 €, una aprobación parcial conserva el estado pendiente hasta
que consten comprador y legal; la lista y el detalle reflejan ese estado incluso
si el ERP devuelve un estado incoherente.

**Archivos afectados:** [backend](02-backend.spec.md),
[frontend](03-frontend.spec.md), [RAG](04-rag.spec.md),
[aceptación](acceptance.md) y [tareas](tasks.md).

## 2026-12-02 — Visor PDF y nombres de documento en citas

Se concreta el comportamiento de la interfaz documental conectado a los
contratos REST existentes. Al seleccionar un contrato o una política, la ficha
`/documentos/{id}` muestra el PDF original en la misma página cuando el actor
autenticado está autorizado. El frontend obtiene el archivo mediante
`GET /api/v1/documentos/{id}/archivo` con bearer en la cabecera y utiliza un
visor integrado con PDF.js, cargado de forma diferida, para renderizar páginas
y localizar texto sin poner credenciales en la URL. Los estados de carga, error
y no autorización son explícitos y no se presenta una previsualización
simulada como resultado real. Cuando la navegación procede de una cita, el
visor salta a la página y resalta el fragmento encontrado; si no hay capa de
texto o no existe coincidencia, informa de ello sin ocultar el PDF.

El sombreado es una superposición visual calculada con PDF.js: se normalizan
mayúsculas, tildes, espacios, saltos de línea y signos separadores, se busca el
fragmento incluso cuando el chunk RAG empieza o termina a mitad de palabra y
se colocan rectángulos amarillos semitransparentes sobre las cajas de texto
coincidentes. El PDF original no se modifica ni se persiste una anotación.

Las citas del asistente resuelven `documento_id` contra el catálogo
`GET /api/v1/documentos/all` y muestran el nombre del documento junto a la
página. El enlace mantiene `/documentos/{id}` y, si el catálogo no está
disponible, la interfaz conserva `Documento {id}` como fallback. Documento,
hash, página y fragmento siguen siendo la referencia trazable.

**Archivos afectados:** [frontend SDD](03-frontend.spec.md),
[aceptación](acceptance.md), [tareas](tasks.md),
[tareas frontend](../../frontend/TASKS.md),
[ficha documental](../../frontend/src/pages/DocumentDetailPage.tsx),
[asistente](../../frontend/src/pages/AssistantPage.tsx) y
[estilos](../../frontend/src/styles.css).

## 2026-12-01 — Inicialización automática del esquema local

El perfil local de PostgreSQL monta `backend/migrations/` en
`/docker-entrypoint-initdb.d` para crear automáticamente la extensión vector,
tablas, restricciones e índices cuando se inicializa un volumen nuevo. Los
volúmenes existentes no vuelven a ejecutar SQL ni se eliminan; los seeds siguen
fuera del arranque.

**Archivos afectados:** [Compose local](../../infraestructura-local/compose.yaml),
[arranque](../../scripts/start-local.sh), [infraestructura](07-infrastructure.spec.md),
[datos](05-database.spec.md), [README](../../README.md) y
[README backend](../../backend/README.md).

## 2026-12-01 — Frontend conectado a solicitudes ERP

La pantalla de solicitudes deja de presentar fixtures como expedientes reales y
consume los contratos REST autenticados del backend: listado, detalle, alta,
aprobación y rechazo. Las mutaciones requieren confirmación explícita y
`Idempotency-Key`; un resultado ambiguo se muestra como pendiente de
reconciliación y no ofrece reintento automático. El agente de solicitudes
conserva una evaluación preliminar visual, pero la política y la autorización
efectivas siguen siendo responsabilidad de Application/backend.

El catálogo de sociedades, centros de coste y proveedores permanece como
dependencia pendiente de endpoints de maestros; sus identificadores actuales
están alineados con el `erp-mock` del entorno.

**Archivos afectados:** [frontend](../../frontend/), [frontend SDD](03-frontend.spec.md),
[tareas frontend](../../frontend/TASKS.md) y [README frontend](../../frontend/README.md).

## 2026-12-01 — Consulta documental y aprobaciones por rol

El responsable aclara que los tres roles de negocio —solicitante, comprador y
legal— deben poder visualizar el catálogo autorizado de contratos y políticas y
buscar en él. Todos pueden consultar proveedor, objeto y vigencia del contrato;
los importes, tarifas y penalizaciones continúan reservados a comprador, legal
y la cuenta administrativa `responsable` según la proyección autorizada. El PDF
original no se entrega como contenido sin filtrar a los roles de negocio.

También se fija que solo comprador puede aprobar la decisión de compra y solo
legal puede aprobar la decisión legal. Cuando se requieren ambas, comprador
actúa primero y legal después; ningún rol sustituye la aprobación del otro.
Estas reglas se aplican igual en REST, MCP, asistente y frontend mediante los
mismos casos de uso y autorizadores.

**Archivos afectados:** [sistema](00-system.spec.md), [MCP](01-mcp.spec.md),
[backend](02-backend.spec.md), [frontend](03-frontend.spec.md),
[RAG](04-rag.spec.md), [datos](05-database.spec.md),
[seguridad](06-security.spec.md), [aceptación](acceptance.md),
[plan](plan.md) y [tareas](tasks.md).

## 2026-12-01 — Aprobación e implementación de solicitudes ERP

El responsable aprueba DEC-03 y DEC-04 para el gateway REST: `registrada` se
incluye en la acumulación anti-fraccionamiento; la ventana son 30 fechas
naturales inclusivas desde las 00:00 de Europe/Madrid del primer día hasta el
instante de evaluación; la evaluación determinista asigna `aprobada` o
`pendiente_aprobacion`; Compras actúa antes que Legal y un rechazo autorizado
termina en `rechazada`.

Se implementan el dominio de evaluación, el caso de uso Application, el
gateway HTTP con `X-API-Key`, reintentos limitados de lecturas, reconciliación
de mutaciones ambiguas, idempotencia local por `Idempotency-Key` y las rutas
REST autenticadas `GET /api/v1/solicitudes`, `GET /api/v1/solicitudes/{id}`,
`POST /api/v1/solicitudes` y `PATCH /api/v1/solicitudes/{id}`. El ERP mock no
se modifica y continúa siendo la fuente de verdad de solicitudes.

**Archivos afectados:** [backend](../../backend/), [plan](plan.md),
[aceptación](acceptance.md), [sistema](00-system.spec.md) y
[backend SDD](02-backend.spec.md).

## 2026-12-01 — Identidad, acumulación y flujo de solicitudes ERP

Se aclara que usuarios actúan bajo los permisos asociados a su identidad
autenticada; el LLM nunca identifica ni elige al usuario. MCP propaga la
identidad autenticada hasta Application y aplica los mismos autorizadores que
REST.

Para fraccionamiento se acumulan solicitudes del mismo proveedor y sociedad,
sin filtrar por empleado; se incluyen las pendientes y aprobadas, se excluyen
las rechazadas, se anualiza el importe de servicios recurrentes y se suma la
nueva solicitud. Quedan sujetos a aprobación explícita la inclusión del estado
`registrada` y el límite exacto de la ventana. Se propone una ventana inclusiva
de 30 fechas naturales en Europe/Madrid.

El flujo propuesto asigna `aprobada` cuando la evaluación determinista no
requiere aprobación; si la requiere, se usa `pendiente_aprobacion`. El comprador
actúa antes que legal cuando hacen falta ambas aprobaciones. Solo usuarios
autorizados ejecutan la aprobación o el rechazo; el agente/LLM no aprueba.
Reversiones de estados finales quedan pendientes.

Ante timeout, consultar ERP y recuperar el resultado si se identifica
inequívocamente; reintentar solo tras confirmar que no se creó y enviar casos
indeterminados a revisión manual. No duplicar en la base propia las solicitudes
ERP. La pérdida de solicitudes del mock al reiniciarse se documenta como una
limitación, sin sustituir el ERP como fuente de verdad.

**Archivos afectados:** [sistema](00-system.spec.md), [backend](02-backend.spec.md),
[MCP](01-mcp.spec.md), [aceptación](acceptance.md), [plan](plan.md) y
[ADR-0003](../adr/0003-erp-como-sistema-externo-y-mutaciones-seguras.md).

## 2026-12-01 — Registro de consumo LLM por usuario y dashboard

Se concreta BR-14: cada llamada efectivamente enviada al proveedor LLM se
registra en `uso_llm` asociada al actor autenticado, con tokens de entrada,
salida y total cuando sean informados por el proveedor, modelo, latencia,
estado/error, correlación y coste estimado si existe tarifa configurada. Una
abstención previa a la llamada no genera consumo y no se inventan tokens o
costes desconocidos. La tabla queda separada de conversaciones, auditoría y
logs técnicos y no almacena prompts, respuestas, citas ni secretos.

El dashboard permite a cada usuario consultar sus propios agregados. La cuenta
con rol `responsable` puede consultar además el total y el desglose por
usuario/email, siempre con alcance derivado de la sesión y sin aceptar un rol o
identidad enviados por el cliente. El proveedor, modelo, precio definitivo y
retención siguen sujetos a las decisiones pendientes indicadas en `plan.md`.

**Archivos afectados:** [sistema](00-system.spec.md), [backend](02-backend.spec.md),
[frontend](03-frontend.spec.md), [datos](05-database.spec.md),
[seguridad](06-security.spec.md), [aceptación](acceptance.md),
[plan](plan.md), [propuesta de modelos](propuesta-modelos-ingesta.md) y
[tareas](tasks.md).

## 2026-12-01 — Auditoría de peticiones HTTP

Por decisión del responsable, emitir una línea JSON por cada petición HTTP de
la aplicación, incluidas las públicas y fallidas, con actor validado cuando
exista, método, plantilla de ruta, estado, resultado, duración y correlación.
Devolver el identificador de correlación en `X-Correlation-ID`. Excluir cuerpos,
cabeceras, consultas, direcciones IP y credenciales. El colector del entorno
debe conservar los logs 30 días; la aplicación no los persiste ni controla su
retención. La retención de conversaciones permanece pendiente.

**Archivos afectados:** [backend](02-backend.spec.md), [seguridad](06-security.spec.md),
[datos](05-database.spec.md), [aceptación](acceptance.md), [plan](plan.md) y
[tareas](tasks.md).

## 2026-12-01 — Extracción contractual REST

Se conecta la ingesta contractual completa: `POST /api/v1/documentos/{id}/extraer`
lee el PDF persistido, aplica reglas deterministas locales a los seis contratos
del kit, extrae proveedor, CIF, objeto, importe anual sin IVA, fechas, renovación
automática y penalizaciones con evidencia de página, y guarda el resultado
pendiente de revisión. `GET /api/v1/documentos/{id}/extraccion` permite
consultarlo; la ficha frontend muestra los campos, ausencias, estado y
referencias. La extracción del kit no requiere una clave LLM; Anthropic queda
para las respuestas del asistente y futuras ampliaciones de formatos.

**Archivos afectados:** [backend](../../backend/README.md),
[`backend/documentos.http`](../../backend/documentos.http),
[frontend](../../frontend/README.md), [backend SDD](02-backend.spec.md),
[frontend SDD](03-frontend.spec.md), [RAG SDD](04-rag.spec.md) y
[tareas](tasks.md).

## 2026-12-01 — Unicidad física y eliminación documental

Se concreta que la unicidad de documentos se determina por el contenido
SHA-256, no por el nombre ni por el tipo (`contrato`/`politica`). Una carga
repetida devuelve `422` sin crear otro registro ni escribir otra copia física.
La eliminación autorizada retira el registro y las copias controladas del
mismo hash, incluyendo residuos de cargas anteriores.

**Archivos afectados:** [backend](02-backend.spec.md), [RAG](04-rag.spec.md),
[datos](05-database.spec.md), [aceptación](acceptance.md),
[frontend](03-frontend.spec.md) y contrato manual
[`backend/documentos.http`](../../backend/documentos.http).

## 2026-12-01 — Ruta del asistente documental

El responsable solicita conectar el asistente. Se implementa `POST /api/v1/asistente/preguntar` con actor autenticado, recuperación filtrada por rol, generador Anthropic y registro de la conversación. La integración con el proveedor real, la configuración de modelo y las condiciones de tratamiento de datos quedan pendientes de validar.

## 2026-12-01 — Adaptador LLM de Anthropic

El responsable selecciona Anthropic para el adaptador de respuestas y extracción estructurada. La aplicación conserva los puertos y la autorización previa; el modelo, región, coste, tratamiento de datos y habilitación de rutas siguen pendientes de configurar o validar.

## 2026-12-01 — Quinta cuenta responsable

El responsable decide conservar las cuatro cuentas ERP y añadir `responsable@brezo.com` con rol `responsable` y acceso a contratos reservados. Como el ERP suministrado contiene únicamente E-01 a E-04, se reserva `E-05` para esta cuenta administrativa local, sin validación ERP; las operaciones que exigen empleado ERP requieren una vinculación válida.

## 2026-12-01 — Rol de la cuenta responsable

El responsable establece que `responsable@brezo.com` tendrá el rol `responsable`. Se consulta si esa cuenta sustituye una de las cuatro existentes o se añade como quinta, y si podrá consultar información contractual reservada.

## 2026-12-01 — Responsable de carga e indexación

La cuenta `responsable@brezo.com` es la única autorizada para subir documentos y activar la indexación. Se consultó inicialmente si debía sustituir una de las cuatro cuentas; la decisión posterior establece una quinta cuenta local. El proveedor LLM permanece sin seleccionar y se prepara mediante un puerto.

## 2026-12-01 — Modelo inicial de documentos y acceso

El responsable decide usar `fragmentos_rag` con referencia al documento, `modelo_embedding` y `version_pipeline`, sin `indices_rag` en el diseño inicial; separar los archivos en `backend/data/contratos/` y `backend/data/politicas/`; y reservar la subida a la cuenta designada del responsable de compras. Se acordaron inicialmente cuatro cuentas demo, con contraseña inicial común almacenada como hash y cambio obligatorio al primer acceso, sin reglas adicionales de longitud o complejidad. La decisión posterior añade una quinta cuenta local; véase [propuesta de modelos e ingesta](propuesta-modelos-ingesta.md).

## 2026-11-30 — Ubicación de archivos de RAG

El responsable indicó inicialmente las rutas `backend/data/contratos/` y `backend/data/politica/`. La decisión posterior del 1 de diciembre cambia la segunda a `backend/data/politicas/`. PostgreSQL guardará referencias y contenido indexado, no el PDF binario. Los originales del kit se conservan intactos.

## 2026-11-30 — SQLAlchemy para persistencia backend

Se adopta SQLAlchemy 2.x con psycopg 3 para PostgreSQL. El motor y las sesiones por operación pertenecen a los adaptadores; Domain permanece independiente. Alembic y migraciones versionadas continúan pendientes en DEC-09. El README del backend describe el stack actual y aclara que `create_all()` no sustituye las migraciones.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [plan](plan.md) y [README del backend](../../backend/README.md).

## 2026-11-30 — Propuesta de identidad local para la demo

Se documenta la conexión PostgreSQL por entorno, cuentas locales con hash vinculadas al ERP, creación repetible con validación por API, login y revocación, y criterios de seguridad. La solución no consulta ERP en cada login. Se incorpora [ADR-0008](../adr/0008-identidad-local-demo.md) como propuesta y se mantienen explícitas las decisiones técnicas pendientes en DEC-01/09/10.

**Archivos afectados:** [backend](02-backend.spec.md), [datos](05-database.spec.md), [seguridad](06-security.spec.md), [aceptación](acceptance.md), [plan](plan.md), [tareas](tasks.md) y ADR-0008. La propuesta no aprueba implementación, instalación ni uso en producción.

### Aclaración de rutas y alcance de ingesta

Se distingue el origen inmutable del kit (`contratos/` y `politica/`) del almacenamiento runtime del backend (`backend/data/contratos/` y `backend/data/politicas/`). La subida e indexación autenticadas admiten ambos tipos de documento; el directorio `politica/` y el índice local del prototipo no constituyen el flujo productivo.

## 2026-11-29 — Política de compras y criterios de aceptación

**Motivo:** distinguir los requisitos de la política v3 de las propuestas de comportamiento y pruebas de la aplicación. Fuente: `politica/Politica_de_compras_Brezo_Logistica_v3.pdf`, secciones 1–6; los ejemplos contractuales proceden de los PDFs C-01 a C-06.

- **BR-01/02:** se aclaró que el rol indicado en una petición o herramienta no concede permisos adicionales. Este criterio procede del encargo técnico, no de la política de compras.
- **BR-04/05:** se detallaron los umbrales sin IVA y la aprobación de comprador para proveedores no homologados, junto con las aprobaciones aplicables por importe.
- **BR-06:** se precisó que las solicitudes anteriores del mismo proveedor y sociedad se suman a la nueva; la suma no implica por sí sola un cambio de nivel. DEC-03 conserva pendientes la frontera temporal y los estados de las solicitudes anteriores que se incluyen.
- **BR-07:** se separaron las reglas contractuales de la propuesta de identificar y presentar hallazgos con referencias. La revisión legal antes de cada renovación automática con importe anual superior a 50.000 € sigue siendo una exigencia de la política.
- **C-04:** se propone señalar la cláusula de revisión unilateral para revisión humana; la política no indica el mecanismo de señalización ni asigna expresamente esa revisión a legal. La regla de revisión legal de renovaciones es independiente.
- **BR-08/09:** se distinguió la confidencialidad exigida por la política de las referencias documentales requeridas por el encargo.

**Archivos actualizados:** [criterios de aceptación](acceptance.md), [especificación de sistema](00-system.spec.md), [seguridad](06-security.spec.md), [plan y decisiones pendientes](plan.md) y [README](../../README.md). Este registro documenta aclaraciones; no aprueba decisiones pendientes ni modifica la política original.

## 2026-11-29 — V3: gobernanza de agentes

Se definió la jerarquía entre las instrucciones globales y locales, la consulta de contexto relevante y el control del alcance. Se creó el archivo local de `erp-mock/` con autorización expresa; la excepción de mantenimiento de `.http` permanece en las instrucciones globales. Los archivos locales de backend, frontend, MCP y RAG se dejan previstos hasta que existan sus directorios. El README resume las tres iteraciones de esta rama.

**Archivos actualizados:** [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md) y [README](../../README.md). No se modifican las decisiones arquitectónicas ni se aprueba la implementación.

## 2026-11-29 — V3.1: instrucciones del ERP

Se ampliaron las excepciones globales de `erp-mock/` para permitir el mantenimiento de `start.sh` y `.env.example` sin secretos, además de `.http`. Las instrucciones locales indican usar `start.sh` para el arranque, variables de entorno para la configuración y `.http` para pruebas manuales; mantienen la prohibición de credenciales reales y dependencias adicionales, y la preservación de la implementación, los datos y los contratos originales del ERP.

**Archivos afectados:** [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md), [README](../../README.md) y este registro. La V3.1 no implica aprobación de implementación ni modifica la arquitectura.

## 2026-11-29 — V4: propuesta de sincronización

Se documentaron el flujo de ramas y una propuesta de sincronización selectiva, con rutas por componente, comprobaciones y revisión humana. Se actualizaron las instrucciones globales y la referencia local del ERP. Los scripts y la excepción necesaria para recuperar el archivo de instrucciones protegido del ERP quedan pendientes de aprobación; no se han ejecutado operaciones de sincronización.

**Archivos afectados:** [propuesta V4](08-sincronizacion.spec.md), [AGENTS.md global](../../AGENTS.md), [AGENTS.md del ERP](../../erp-mock/AGENTS.md), [README](../../README.md) y este registro.

## 2026-11-29 — V4.1: scripts de sincronización

Por indicación del responsable se permite sincronizar `erp-mock/AGENTS.md` y se simplifican los scripts: cambian a la rama destino con el árbol limpio y recuperan adiciones y modificaciones desde `docs/pr-sdd-arquitectura`. El de `main` excluye el README raíz; los de módulo limitan las rutas a instrucciones globales y locales y su propio script. La propuesta anterior se conserva como historial en [sincronización](08-sincronizacion.spec.md). Los scripts no se han ejecutado sobre ramas reales.

## Refinamiento RAG y backend

Se documenta la biblioteca `rag/` integrada en el proceso del backend, la persistencia y búsqueda productiva en pgvector, el modelo de embeddings inicial y la responsabilidad de la rama `backend` sobre ambos directorios. La rama `rag` queda como referencia original. Detalles en [RAG](04-rag.spec.md) y [ADR-0006](../adr/0006-integracion-rag.md). La sección de dependencias y ejecución queda pendiente de completar por el responsable.

## Ubicación de RAG dentro de backend

Por decisión posterior del responsable, la copia que se adaptará en la rama `backend` se ubica en `backend/rag/`; la rama `rag` mantiene el original en `rag/`. Se conserva el historial previo y se registra el cambio en [ADR-0007](../adr/0007-ubicacion-rag.md). Queda pendiente adaptar imports y configuración en el código de la rama `backend`.
