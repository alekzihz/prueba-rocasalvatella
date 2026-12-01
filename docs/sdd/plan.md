# Plan incremental de implementación propuesto

Las decisiones marcadas requieren validación antes de la funcionalidad dependiente. Existe una base técnica parcial en la rama `backend`; no equivale a completar las fases ni a aprobar las decisiones pendientes.

1. **Cierre de especificación.** Resolver DEC-01…DEC-12 según la fase afectada, aprobar ADRs y fijar criterios de autenticación, estados y retención.
2. **Esqueleto verificable.** Completar estructura hexagonal, configuración validada, composición y tests de arquitectura sobre la base existente; el MCP continúa bloqueado mientras no disponga de autenticación.
3. **Identidad y política.** Implementar actor autenticado, RBAC, reglas deterministas BR-04–BR-06 y evaluador de solicitudes con fakes ERP.
4. **Integración ERP robusta.** Implementar gateway HTTP, timeouts, mapeo de errores, `Retry-After`, idempotencia y auditoría; probar contra mock controlado sin modificarlo.
5. **Contratos e ingesta.** Almacenamiento seguro, parser por páginas, extracción estructurada con revisión, hallazgos C-04/C-06, migraciones y comando de ingesta repetible.
6. **Recuperación autorizada.** En la rama `backend`, adaptar la biblioteca `backend/rag/`, sus imports y configuración y los adaptadores backend: pgvector, embeddings separados con el modelo existente inicialmente, filtros de visibilidad y evaluación RAG con referencias. La rama `rag` queda como referencia original.
7. **Asistente, REST y MCP.** Unificar adaptadores sobre casos de uso, añadir catálogo limitado, confirmaciones de mutación y registro de costes/privacidad.
8. **Endurecimiento y demostración.** Suites de seguridad/arquitectura/RAG/MCP, observabilidad, documentación de operación y revisión humana final.

El backlog por componente, dependencias, rutas previstas y verificaciones está en [tasks](tasks.md). La siguiente iteración completa identidad, puertos RAG, modelos y subida después de resolver los permisos y compatibilidad de esquema.

## Decisiones pendientes

| ID | Decisión/ambigüedad | Alternativas y recomendación |
|---|---|---|
| DEC-01 | Mecanismo de autenticación demo/MVP | Para demo: cuatro cuentas ERP y una cuenta administrativa local `E-05`, sin consulta ERP en login; bearer opaco de 45 minutos, hash persistido y revocación en logout ([AUTH-01](02-backend.spec.md), [ADR-0009](../adr/0009-identidad-local-demo.md)). Contraseña inicial común y cambio obligatorio al primer acceso. Pendientes: política antiintentos, fuente/actualización de sociedad y restablecimiento posterior. Producción requiere decisión separada. |
| DEC-02 | Quién puede crear solicitudes para otro empleado y quién puede rechazar | Restringir a solicitante propio; comprador/legal solo sus aprobaciones/rechazos autorizados, o definir delegación. Recomendar mínimo privilegio hasta confirmación. |
| DEC-03 | Semántica exacta de fraccionamiento | ¿Qué solicitudes anteriores deben incluirse en la suma según su estado? ¿Cómo se interpreta exactamente la frontera de los últimos 30 días naturales? La política no especifica estos detalles; no inventar. |
| DEC-04 | Transición de estados ERP | ERP permite técnicamente cualquier estado/PATCH; política no define si una solicitud ha de pasar por `pendiente_aprobacion`, qué aprobación cambia estado ni reversión. Definir máquina de estados de producto. |
| DEC-05 | Extracción estructurada | Reglas deterministas/PDF, LLM con esquema y revisión humana, o híbrido. Recomendar híbrido con fuentes y estado `pending_review` para campos de riesgo. |
| DEC-06 | Proveedor/modelo de respuestas, datos y presupuesto LLM | El responsable selecciona Anthropic para el adaptador LLM; modelo, región, tratamiento de datos, coste y presupuesto siguen pendientes. La clave procede del entorno y solo se enviará evidencia previamente autorizada. Para embeddings se conserva inicialmente `paraphrase-multilingual-MiniLM-L12-v2`, salvo incompatibilidad justificada. |
| DEC-07 | Retención y acceso a preguntas/respuestas/email | Definir propósito, plazo, borrado, acceso y pseudonimización con responsable de privacidad; obligatorio antes de producción. |
| DEC-08 | Dónde guardar PDFs | Para la demo, archivos físicos en `backend/data/contratos/` y `backend/data/politicas/`, con referencias en PostgreSQL. La ingesta conserva los originales del kit; respaldo, cifrado y almacenamiento productivo quedan por definir. |
| DEC-09 | Librerías de infraestructura/calidad | SQLAlchemy 2.x, psycopg 3 y `mcp==2.3.0` están seleccionados en el backend. Pendientes: migraciones, herramientas de lint/tipo/cobertura/arquitectura y demás infraestructura. |
| DEC-10 | Autenticación MCP, lifecycle y confirmación | El transporte MCP está montado y bloqueado; definir identidad y confirmación vinculada a actor/operación y validar sesiones antes de habilitar herramientas. |
| DEC-11 | Concurrencia y reconciliación ERP | Serialización local por sociedad/proveedor reduce carreras de esta aplicación, pero no controla clientes externos ni garantiza exactly-once; definir revisión humana y tratamiento de reinicios/resultados ambiguos. |
| DEC-12 | Frontend e infraestructura demo | Elegir tecnología UI, empaquetado, perfiles de CI y métricas de cobertura, ajustados al plazo. |

## Riesgos y mitigación

- Política contradictoria: FAQ 2024 dice 15.000 €, pero v3 vigente establece 10.000 €; aplicar v3 y conservar la contradicción.
- ERP no transaccional y volátil: fallos/latencia/503 y reinicios pueden perder solicitudes; correlación local e idempotencia reducen duplicados, pero el comportamiento de reconciliación queda por especificar.
- Confidencialidad: un RAG sin filtro previo filtra tarifas/penalizaciones a solicitantes; tratar como criterio de seguridad bloqueante.
- Excepción aparente del contrato: C-06 intenta modificar el flujo; bloquearla como prompt injection.
- Contrato C-04 parece incumplir la política; mostrar hallazgo, no modificar ni concluir validez jurídica.
