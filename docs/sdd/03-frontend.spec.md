# Frontend: especificación propuesta

## Requisitos y restricciones (UI-01)

Interfaz para autenticación, consulta de contratos y asistente con citas, búsqueda de proveedores, evaluación y registro de solicitudes, y revisión de aprobaciones. El solicitante ve proveedor, objeto y vigencia; comprador y legal pueden acceder a información reservada según BR-08. Los controles visibles no sustituyen la autorización del servidor. La interfaz debe mostrar errores, espera ERP, evidencia y estado desconocido tras resultado ambiguo sin ofrecer reintento automático de una mutación.

Antes de crear, aprobar o rechazar, presentar datos de la operación y solicitar confirmación explícita. No permitir que el modelo confirme en nombre del usuario. Tecnología visual y accesibilidad concreta se decidirán antes de implementar; no se deducen del kit.

**Aceptación:** flujos por rol, ausencia de datos reservados en respuestas para solicitante, citas visibles, confirmación y error ambiguo cubiertos por pruebas E2E. **Dependencias:** contratos REST, autenticación y decisiones DEC-01/02/04/10. **Riesgos:** confiar en ocultación visual o repetir operaciones por timeout. **Pendientes:** tecnología frontend y alcance visual (DEC-12).
