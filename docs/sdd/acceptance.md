# Criterios de aceptación y estrategia de verificación

| Requisitos | Criterios de aceptación | Nivel de prueba |
|---|---|---|
| BR-01/02 | Un rol declarado en body/tool no permite una acción que el actor autenticado no puede realizar; cada rol permitido/denegado está cubierto. | Unitario Application + REST/MCP seguridad |
| BR-03 | Importar PDF válido conserva hash, páginas/procedencia y extracción versionada; reimportar mismo contenido no duplica chunks/vectores. PDF inválido o límite excedido queda rechazado sin contenido indexado. | Integración almacenamiento/DB |
| BR-04/05 | Casos frontera: 10.000 €, 10.000,01 €, 50.000 €, 50.000,01 €; no homologado bajo 10.000; recurrente usa anual. Resultado incluye aprobaciones requeridas. | Unitario Domain |
| BR-06 | Solicitudes del mismo proveedor/sociedad en 30 días alteran el nivel; otras sociedades/proveedores o fuera de ventana no. Definir inclusividad exacta de la frontera en DEC-03. | Unitario + ERP fake |
| BR-07 | C-04 genera hallazgo de revisión unilateral. C-01, C-04 y C-06 generan necesidad de revisión legal antes de renovación; C-02/C-03/C-05 no por esa regla. | Integración extracción/reglas |
| BR-08/09 | Consulta como solicitante no devuelve importes, tarifas ni penalizaciones en resultados, citas ni prompt LLM. Comprador/legal reciben solo evidencia relevante y citas documento/página. | Seguridad + evaluación RAG |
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
