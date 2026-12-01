# Criterios de aceptación y estrategia de verificación

Los criterios BR-04 a BR-08 se contrastan con la política v3, secciones 1–6. Los identificados como «propuesta» describen cómo verificar o presentar una regla; no son texto literal de la política. Los demás criterios proceden del encargo técnico, el ERP o decisiones de diseño, no necesariamente de la política.

| Requisitos | Criterios de aceptación | Nivel de prueba |
|---|---|---|
| BR-01/02 | El rol indicado en una petición o en los argumentos de una herramienta no concede permisos adicionales al usuario autenticado. Probar cada permiso aprobado y su denegación; los permisos no especificados siguen pendientes de decisión. Fuente: encargo técnico, no política. | Unitario Application + REST/MCP seguridad |
| BR-03 | Importar PDF válido conserva hash, páginas/procedencia y extracción versionada; reimportar mismo contenido no duplica chunks/vectores. PDF inválido o límite excedido queda rechazado sin contenido indexado. | Integración almacenamiento/DB |
| BR-04/05 | El proveedor debe estar dado de alta en ERP. Para proveedor homologado, hasta 10.000 € se registra sin aprobación previa; más de 10.000 € y hasta 50.000 € requiere comprador; más de 50.000 € requiere comprador y legal. Uno no homologado requiere siempre comprador, también por debajo de 10.000 €; las demás aprobaciones por importe siguen aplicando. Probar 10.000 €, 10.000,01 €, 50.000 € y 50.000,01 €, sin IVA y usando importe anual para servicios recurrentes. Propuesta: mostrar las aprobaciones requeridas. Fuente: política §§1–3. | Unitario Domain |
| BR-06 | Para determinar el nivel de aprobación, se suman a la nueva solicitud las solicitudes del mismo proveedor registradas por la misma sociedad en los últimos 30 días naturales. Las de otro proveedor, otra sociedad o fuera de la ventana no se incluyen. Probar una suma que cruza un umbral y otra que no: sumar no implica necesariamente cambiar el nivel. La inclusividad de la frontera y los estados incluidos están pendientes de DEC-03. Fuente: política §4. | Unitario + ERP fake |
| BR-07 | La política no acepta cláusulas de revisión unilateral de precios sin aceptación expresa del cliente; C-04 contiene una cláusula de ese tipo. También exige revisión por legal antes de cada renovación de contratos con renovación automática e importe anual superior a 50.000 €: C-01, C-04 y C-06 cumplen ambas condiciones; C-02, C-03 y C-05 no las cumplen para esta regla concreta. Propuesta: registrar hallazgos con referencia y permitir revisión humana; no afirmar que el software realiza la revisión legal. Fuente: política §5 y contratos. | Integración extracción/reglas |
| BR-08/09 | Según la política, el solicitante puede consultar proveedor, objeto y vigencia; importes contractuales, tarifas y penalizaciones quedan reservados a compradores y legal. Probar que esos datos reservados no aparecen en resultados, citas ni contexto enviado al LLM para solicitantes. Como requisito del encargo, las respuestas RAG deben aportar referencias documentales. Fuente: política §6 y encargo técnico. | Seguridad + evaluación RAG |
| BR-10/11 | El cliente envía `X-API-Key`; mapea 401/404/422; ante 503 respeta `Retry-After`; no duplica POST tras timeout/fallo ambiguo; aplica política antes de PATCH/POST. | Integración con servidor ERP controlado |
| BR-12 | MCP y REST para el mismo comando producen idéntica autorización, validación, resultado y auditoría. No existe herramienta de SQL/HTTP/shell arbitrario. | Contrato MCP/REST + seguridad |
| BR-13/14 | Registros de conversación/auditoría/uso se separan; ningún secreto se guarda; se registra actor, modelo/tokens/latencia/error/coste cuando haya llamada de IA. | Integración y revisión de logs |
| NFR-01/04/05 | Test de importaciones impide dependencias de Domain hacia frameworks; lint, tipo, cobertura acordada, escaneo de dependencias; migraciones/seeds/ingesta repetibles. | Arquitectura/CI |

## Carga e ingesta documental RAG propuesta

Los criterios detallan BR-03/07/09 y RAG-01 en [RAG](04-rag.spec.md); la autenticación y autorización HTTP deben aplicarse al actor de servidor:

- Un contrato PDF válido se almacena una sola vez por hash y su extracción estructurada conserva referencias de documento y página. Campos sin evidencia no se inventan y pueden quedar pendientes de revisión.
- Un PDF válido de cualquiera de los dos tipos (`contrato` o `politica`) puede incorporarse al corpus RAG. Los originales proceden de `contratos/` y `politica/`, se conservan intactos y se procesan mediante copias controladas en `backend/data/contratos/` o `backend/data/politicas/`. La ingesta de ambos tipos queda trazada por hash, origen, página, clasificación, pipeline y modelo de embeddings.
- El pipeline genera fragmentos y embeddings y los persiste en PostgreSQL/pgvector; repetir la ingesta del mismo documento y versiones no duplica vectores. Reprocesar con una versión distinta produce un conjunto coherente, sin resultados parciales visibles.
- Formato no permitido, fichero corrupto, límite excedido o ausencia de texto extraíble se informa como fallo; no deja contenido indexado parcialmente.
- Una única subida multipart (`POST /api/v1/documentos/upload`) recibe `tipo` (`contrato` o `politica`) y `archivo` (PDF binario), exige sesión válida, cambio inicial de contraseña completado y autorización de la cuenta designada del responsable de compras. No existen endpoints de subida separados por tipo. Cambiar tipo, rol o clasificación enviados por cliente no permite elevar permisos; las demás cuentas no pueden subir.
- El responsable puede listar metadatos, consultar un documento, descargar su PDF, activar su indexación y eliminarlo; una cuenta sin esa autorización recibe 403 y un identificador inexistente recibe 404. La eliminación retira el registro y el archivo físico asociado.
- Solicitantes no reciben importes, tarifas ni penalizaciones en resultados, citas ni contexto RAG; documentos recuperados no alteran instrucciones ni reglas.
- Por decisión del proyecto, el rol `responsable` puede consultar información contractual reservada, como comprador y legal; esta ampliación no se atribuye al texto de la política.
- El adaptador Anthropic se abstiene si no recibe evidencia y rechaza citas que no correspondan a documento, hash, página y texto suministrados. La extracción omite campos sin cita literal válida y mantiene la revisión humana; comprobar citas no garantiza por sí solo que la respuesta sea correcta.
- La ruta del asistente exige sesión y primer acceso completado; la recuperación se filtra con el rol autenticado y solo el texto autorizado llega al generador. Sin evidencia se abstiene sin llamar al modelo. El intercambio se guarda con el correo autenticado y las fuentes consultadas; si falla la persistencia, no se presenta como guardado.

## Identidad local de demo propuesta (AUTH-01)

Los siguientes criterios desarrollan BR-01/02 y NFR-05 y están pendientes de aprobación junto con [AUTH-01](02-backend.spec.md):

- Una cuenta activa con credenciales correctas inicia sesión; `/auth/me` devuelve su identidad sin hash ni secretos. Una cuenta inexistente, inactiva o contraseña incorrecta recibe error genérico equivalente.
- Una petición sin sesión, con sesión caducada o cerrada no accede a rutas protegidas; logout invalida la sesión y desactivar una cuenta impide el uso posterior de sus sesiones.
- Identidad o rol manipulados en peticiones o argumentos de herramientas no conceden privilegios; REST y MCP aplican los mismos autorizadores al actor autenticado.
- Con ERP no disponible, una cuenta local existente puede iniciar sesión si PostgreSQL está disponible; una operación dependiente de ERP informa de su indisponibilidad.
- La creación de cada cuenta ERP consulta la API ERP; empleado inexistente o ERP indisponible impiden crear la cuenta afectada. La quinta cuenta `E-05` es administrativa local y no se valida contra ERP. Repetir el comando no duplica cuentas ni restablece contraseñas existentes inadvertidamente.
- Las cuentas de demo requieren cambiar la contraseña inicial antes de acceder a operaciones ordinarias; el cambio persiste, no exige reglas adicionales de longitud o complejidad y no se revierte al repetir la importación.
- En DB solo se guardan hashes de contraseñas; contraseñas, hashes, tokens y credenciales de conexión no aparecen en respuestas ni logs. La conexión falla de forma controlada sin divulgar secretos.

Verificación prevista: pruebas unitarias de autenticación y autorización; integración PostgreSQL y ERP falso; pruebas HTTP de sesión, revocación y seguridad; pruebas de paridad REST/MCP cuando se concrete DEC-10.

## Suite propuesta

- **Unitarios:** entidades y reglas de política, transiciones, autorización y visibilidad.
- **Integración:** PostgreSQL/pgvector efímero, parsing PDF, repositorios, ERP HTTP fake con 401/404/422/503/latencia y operaciones ambiguas.
- **Seguridad:** IDOR, escalada de rol, prompt injection C-06, datos reservados en contexto/salida, carga maliciosa, secretos en logs.
- **RAG:** conjunto de preguntas esperadas sobre la política y siete documentos, con relevancia, exactitud de cita, denegación de contenido restringido y abstención sin evidencia.
- **MCP:** esquemas, sesión autenticada, autorización, confirmación e idempotencia de mutaciones.

La herramienta concreta de linting, typing, cobertura y test de arquitectura se elegirá en DEC-09; no se instala en esta fase.

La suite E2E ejercitará interfaz, REST y dependencias de prueba con un flujo permitido y otro denegado, confirmaciones y errores ambiguos. Véase [infraestructura](07-infrastructure.spec.md) para perfiles de validación y reglas de imports.
