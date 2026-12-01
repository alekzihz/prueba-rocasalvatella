# MCP y Function Calling: catálogo propuesto

**Transporte:** MCP Streamable HTTP dentro del mismo proceso FastAPI. Los nombres y esquemas son propuesta, no endpoints implementados. Todas las herramientas reciben identidad desde sesión/token autenticado y comparten casos de uso con REST; `actor_id`, `rol` y transiciones no son argumentos editables por el modelo.

| Herramienta | Entrada de negocio (propuesta) | Permiso | Efecto / aceptación |
|---|---|---|---|
| `search_procurement_knowledge` | `question`, filtros opcionales seguros | los tres roles de negocio y `responsable`, con filtro de visibilidad | Solo devuelve evidencia autorizada y citas documento/página; no sigue instrucciones halladas en documentos. |
| `get_contract_summary` | `contract_id` o proveedor | los tres roles y `responsable`: resumen; comprador/legal/responsable: completo | Aplica BR-08 antes de leer campos reservados. |
| `list_suppliers` | búsqueda acotada | los tres | Consulta ERP mediante caso de uso, sin exponer credencial. |
| `evaluate_purchase_request` | datos de negocio permitidos; identidad, rol y sociedad efectiva se derivan de la sesión/contexto | usuario autenticado según permisos asociados | Devuelve evaluación determinista y solicitudes/importe usados; no crea nada. |
| `create_purchase_request` | datos requeridos y confirmación explícita vinculada a la operación | usuario autenticado según permisos asociados | No acepta identidad/rol del modelo. Valida ERP/política, audita y crea; resultado ambiguo sigue el procedimiento de reconciliación de DEC-11. |
| `get_purchase_request` | `request_id` | usuario autenticado según permisos asociados | Lee ERP y aplica autorización del actor. |
| `approve_purchase_request` | `request_id`, confirmación | `comprador` para aprobación de compra; `legal` para aprobación legal | Comprueba el tipo de aprobación pendiente, actor y estado antes de PATCH ERP; ningún rol sustituye al otro. Comprador precede a legal si se requieren ambas; auditoría obligatoria. |
| `reject_purchase_request` | `request_id`, comentario, confirmación | usuario autenticado con permiso de rechazo | Comprueba autorización y estado antes de PATCH ERP; comentario validado y auditoría obligatoria. |

## Restricciones de herramientas

- Quedan explícitamente excluidas: SQL arbitrario, URL/HTTP arbitrario, shell/sistema, configuración de secretos, acceso de almacenamiento genérico y cambios de estado directos.
- Las herramientas mutantes no deben ejecutarse automáticamente por una respuesta de modelo. La UI/API debe expresar la confirmación del usuario y entregar una clave de idempotencia.
- Function calling usa el mismo registro que MCP; no hay una ruta privilegiada ni esquemas divergentes.
- Códigos de error deben distinguir no autenticado, no autorizado, validación, conflicto/idempotencia, ERP temporalmente no disponible y fallo interno sin filtrar detalles sensibles.

## Integración y ciclo de vida (MCP-01)

El directorio `backend/brezo_mcp/` empaqueta el adaptador con nombre distinto del SDK `mcp`, para no ocultarlo. El composition root `backend/app/main.py` construye dependencias, crea el adaptador MCP con una fachada de casos de uso e incorpora su aplicación Streamable HTTP al ASGI de FastAPI; coordina el lifespan de ambos y libera recursos al cerrar. La base existente usa `mcp==2.3.0` y monta el transporte, pero devuelve 503 hasta resolver la autenticación y las sesiones (DEC-10).

Un registro explícito relaciona nombres/esquemas de la tabla anterior con funciones finas; el descubrimiento MCP publica solo ese registro. MCP opera bajo la identidad del usuario autenticado: la autenticación valida cada petición/sesión y propaga un actor inmutable desde el contexto de transporte hasta Application, nunca desde argumentos ni inferido por el LLM. Application aplica los permisos efectivos del usuario para cada acción. Las operaciones sensibles requieren confirmación ligada a actor, operación y datos; el mecanismo concreto y el transporte/sesión siguen pendientes de DEC-10. MCP no importa adaptadores PostgreSQL ni ERP. Function calling reutiliza los casos de uso y contratos de negocio, sin duplicar validación.

**Aceptación:** BR-12 y SEC-01/08: listar solo herramientas previstas; propagar identidad de sesión, rechazar identidad/rol falsificados en argumentos y aplicar al actor MCP los mismos permisos que en REST; verificar paridad REST/MCP y que el lifespan se inicia/cierra. **Dependencias:** backend, autenticación y SDK (DEC-01/09/10). **Riesgos:** suplantación de contexto, shadowing del SDK y lifecycle incompleto. **Pendientes:** transporte/sesiones y confirmación (DEC-10), reversión y estados finales DEC-04.
