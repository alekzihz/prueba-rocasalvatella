# MCP y Function Calling: catálogo propuesto

**Transporte:** MCP Streamable HTTP dentro del mismo proceso FastAPI. Los nombres y esquemas son propuesta, no endpoints implementados. Todas las herramientas reciben identidad desde sesión/token autenticado y comparten casos de uso con REST; `actor_id`, `rol` y transiciones no son argumentos editables por el modelo.

| Herramienta | Entrada de negocio (propuesta) | Permiso | Efecto / aceptación |
|---|---|---|---|
| `search_procurement_knowledge` | `question`, filtros opcionales seguros | los tres, con filtro de visibilidad | Solo devuelve evidencia autorizada y citas documento/página; no sigue instrucciones halladas en documentos. |
| `get_contract_summary` | `contract_id` o proveedor | solicitante: resumen; comprador/legal: completo | Aplica BR-08 antes de leer campos reservados. |
| `list_suppliers` | búsqueda acotada | los tres | Consulta ERP mediante caso de uso, sin exponer credencial. |
| `evaluate_purchase_request` | proveedor, importe, tipo, sociedad | solicitante/comprador/legal según consulta | Devuelve evaluación determinista y solicitudes/importe usados; no crea nada. |
| `create_purchase_request` | datos requeridos + clave idempotencia | solicitante, sujeto a política delegada pendiente | Pide/consume confirmación explícita fuera del LLM; valida ERP/política, audita y crea una sola vez. |
| `get_purchase_request` | `request_id` | solicitante propia; comprador/legal alcance pendiente | Lee ERP y filtra autorización. |
| `approve_purchase_request` | `request_id`, confirmación | comprador/legal según regla aplicable | Comprueba aprobaciones necesarias, actor y estado antes de PATCH ERP; auditoría obligatoria. |
| `reject_purchase_request` | `request_id`, comentario, confirmación | comprador/legal (pendiente) | Transición permitida y comentario validado; audita. |

## Restricciones de herramientas

- Quedan explícitamente excluidas: SQL arbitrario, URL/HTTP arbitrario, shell/sistema, configuración de secretos, acceso de almacenamiento genérico y cambios de estado directos.
- Las herramientas mutantes no deben ejecutarse automáticamente por una respuesta de modelo. La UI/API debe expresar la confirmación del usuario y entregar una clave de idempotencia.
- Function calling usa el mismo registro que MCP; no hay una ruta privilegiada ni esquemas divergentes.
- Códigos de error deben distinguir no autenticado, no autorizado, validación, conflicto/idempotencia, ERP temporalmente no disponible y fallo interno sin filtrar detalles sensibles.

## Integración y ciclo de vida (MCP-01)

El paquete `backend/brezo_mcp/` evita ocultar el SDK oficial y pertenece al backend. El composition root `backend/app/main.py` construye el adaptador e incorpora Streamable HTTP al ASGI de FastAPI, coordinando su ciclo de vida. La integración futura proporcionará una fachada de casos de uso comunes; autenticación, sesiones y confirmación siguen pendientes de DEC-10.

**Estado observado en `backend` (`c694106`):** SDK `mcp==2.3.0`, transporte montado y ciclo de vida probado. `/mcp` responde `503` mientras no exista autenticación; no hay herramientas de negocio registradas. La prueba aislada del protocolo no implica que el endpoint público esté habilitado. El catálogo anterior sigue propuesto, no implementado.

Un registro explícito relaciona nombres/esquemas de la tabla anterior con funciones finas; el descubrimiento MCP publica solo ese registro. La autenticación valida cada petición/sesión y propaga un actor inmutable desde el contexto de transporte hasta Application, nunca desde argumentos. Las operaciones sensibles requieren confirmación ligada a actor, operación y datos; el mecanismo concreto queda pendiente. MCP no importa adaptadores PostgreSQL ni ERP. Function calling reutiliza los casos de uso y contratos de negocio, sin duplicar validación.

**Aceptación:** BR-12 y SEC-01/08: listar solo herramientas previstas; identidad falsificada rechazada; paridad REST/MCP; lifespan se inicia/cierra; pruebas aisladas con fakes de casos de uso y pruebas HTTP de integración. **Dependencias:** backend, autenticación y SDK (DEC-01/09/10). **Riesgos:** suplantación de contexto, shadowing del SDK y lifecycle incompleto. **Pendientes:** transporte/sesiones y confirmación (DEC-10), permisos DEC-02/04.
