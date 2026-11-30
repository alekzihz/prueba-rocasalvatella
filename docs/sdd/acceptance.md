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

## Suite propuesta

- **Unitarios:** entidades y reglas de política, transiciones, autorización y visibilidad.
- **Integración:** PostgreSQL/pgvector efímero, parsing PDF, repositorios, ERP HTTP fake con 401/404/422/503/latencia y operaciones ambiguas.
- **Seguridad:** IDOR, escalada de rol, prompt injection C-06, datos reservados en contexto/salida, carga maliciosa, secretos en logs.
- **RAG:** conjunto de preguntas esperadas sobre la política y siete documentos, con relevancia, exactitud de cita, denegación de contenido restringido y abstención sin evidencia.
- **MCP:** esquemas, sesión autenticada, autorización, confirmación e idempotencia de mutaciones.

La herramienta concreta de linting, typing, cobertura y test de arquitectura se elegirá en DEC-09; no se instala en esta fase.

La suite E2E ejercitará interfaz, REST y dependencias de prueba con un flujo permitido y otro denegado, confirmaciones y errores ambiguos. Véase [infraestructura](07-infrastructure.spec.md) para perfiles de validación y reglas de imports.

En la base actual de `backend`, `/salud` y el ciclo de vida MCP están probados; `/mcp` devuelve `503` mientras no haya autenticación y no expone herramientas. Estas comprobaciones parciales no cumplen todavía BR-01/02 ni BR-12: la aceptación requiere identidad, autorización y paridad REST/MCP según los criterios de la tabla.
