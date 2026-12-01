# ADR-0005: Organización del monorepo y composición MCP

**Nota posterior:** la ubicación MCP indicada en este ADR es histórica. El responsable decidió ubicar el adaptador en `backend/brezo_mcp/` y retirar la rama MCP independiente; se conserva su ejecución en el mismo proceso y el resto de principios de composición.

**Estado:** propuesto · **Fecha:** 2026-11-29 · **Relaciona:** ADR-0001, lo precisa sin sustituir su decisión de monolito.

La iteración 02 cambia el árbol conceptual anterior `src/brezo_procurement/`: el núcleo pasa a `backend/app/`, el adaptador MCP se ubica físicamente en `mcp/` con paquete Python `brezo_mcp`, y `rag/` permanece como biblioteca. El composition root construye y monta MCP en el mismo proceso ASGI y contenedor. La separación física no implica servicios independientes. Se evita llamar al paquete local `mcp` para no ocultar el SDK oficial.

La elección concreta del SDK, su lifespan, autenticación y distribución de paquetes requiere validación (DEC-09/10). Las dependencias deben comprobarse con reglas automatizadas. Los materiales originales permanecen en sus rutas actuales; `materials/` es solo objetivo futuro sujeto a decisión.
