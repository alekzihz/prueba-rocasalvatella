# Arquitectura propuesta

## Versiones de desarrollo

Para el backend se fija Python 3.12.3 y `fastapi[standard]==0.162.0` por petición del responsable; la base MCP utiliza `mcp==2.3.0`. Las dependencias directas se declaran en `backend/requirements.txt`; Python se selecciona mediante `backend/.python-version` porque no es una dependencia instalable de pip. El bloqueo transitivo se genera para la plataforma de desarrollo antes de instalar; su portabilidad debe verificarse en otras plataformas.

## Decisión de forma

Propuesta: monolito modular Python con FastAPI como borde de entrada, PostgreSQL como persistencia propia y pgvector para recuperación. El proceso HTTP contiene REST y MCP Streamable HTTP. El ERP continúa como proceso/servicio externo; no se modifica ni se comparte su base de datos. Esta opción satisface el alcance MVP y preserva un único lugar para aplicar política, autorización y auditoría.

La elección concreta de librería ORM, migraciones, autenticación, extracción estructurada y proveedor LLM/embeddings queda en ADRs pendientes: no se añade aún una dependencia.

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

**Estado real (`backend` en `c694106`):** FastAPI con `/salud`, routers sin endpoints de negocio, cálculo de umbrales de aprobación y transporte MCP montado pero bloqueado. La integración ERP, persistencia, autenticación, aprobaciones, asistente y RAG productivo no están implementados. La existencia de una base técnica no cierra las decisiones pendientes.

## Puertos de Application

| Puerto | Responsabilidad | Adaptador inicial previsto |
|---|---|---|
| `IdentityProvider` | Autenticar y obtener actor (`empleado_id`, email, rol, sociedad). | Pendiente de decisión de IdP/demo. |
| `ErpProcurementGateway` | Consultar maestros/solicitudes; crear y actualizar solicitudes. | HTTP con API key y timeout. |
| `ContractRepository` / `DocumentRepository` | Metadatos, extracción, hash, estado y metadatos de visibilidad. | PostgreSQL + almacenamiento de objetos/volumen. |
| `KnowledgeRepository` | Escribir/buscar chunks con filtro de acceso y referencias. | PostgreSQL + pgvector. |
| `DocumentTextExtractor` | Extraer texto/páginas de PDF. | Adaptador PDF; OCR solo si evidencia futura lo exige. |
| `EmbeddingGenerator` / `AnswerGenerator` | Vectorizar y responder; devolver uso/modelo. | Modelo MiniLM existente inicialmente para embeddings; proveedor de respuestas por decidir. |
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

El contenido de C-06 Anexo III no puede alterar este flujo: no es una fuente autorizada de política ni de permisos.

## Contrato REST propuesto (BACK-01)

Rutas propuestas, sujetas a diseño de contratos: sesión autenticada; consulta de proveedores; listar/detallar/importar contratos; consulta asistente; evaluar/crear/listar/detallar solicitudes y aprobar/rechazar. Las rutas son adaptadores finos y no permiten asignar estados arbitrarios. Sus esquemas, paginación y errores quedan por acordar; no constituyen requisitos originales nuevos. BR-04–08 y contrato ERP están en [sistema](00-system.spec.md).

**Aceptación:** BR-01–11, NFR-01/02 y pruebas de [acceptance](acceptance.md); el ERP requiere cabecera, 401 para clave incorrecta, 422 para cabecera ausente, 404/422 y 503; timeout ambiguo no se reintenta a ciegas. Un bloqueo local no impide escrituras externas al ERP ni garantiza atomicidad entre procesos: definir reconciliación y concurrencia en DEC-04/11. **Dependencias:** identidad, ERP, persistencia y puertos. **Riesgos:** TOCTOU al sumar solicitudes y ausencia de idempotencia ERP. **Pendientes:** DEC-01–05 y DEC-11.
