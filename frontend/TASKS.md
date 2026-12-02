# Tareas frontend — Brezo Workspace

## Estado actual

- Rama: `frontend`.
- Alcance activo: **GUI + autenticación + solicitudes REST**; contratos
  documentales y solicitudes ya tienen adaptadores backend, mientras el resto
  de módulos conserva sus fixtures o contratos pendientes.
- SDD canónico actualizado en el worktree principal:
  `docs/sdd/03-frontend.spec.md`.
- Skill instalada: `vercel-react-best-practices`.
- La subida PDF usa `POST /api/v1/documentos/upload` para la cuenta
  `responsable`, admite `contrato` o `politica` y la ficha conecta los
  endpoints de extracción contractual.
- El catálogo consume el contrato previsto `GET /api/v1/documentos/all`.
- Tests actuales: 40 pasando.
- Router y Zustand instalados con versiones exactas.
- amCharts 5 está integrado en el dashboard; Three.js sigue fuera de alcance.

## Reglas de ejecución

- Trabajar únicamente en este worktree y en la rama `frontend`.
- No inventar endpoints de negocio que el backend todavía no exponga.
- No mostrar datos demo como confirmados por ERP, RAG o backend.
- No inventar porcentajes de subida, extracción o persistencia.
- Mantener `reference/` como referencia estática.
- Fijar todas las dependencias con versiones exactas.
- Antes de crear o modificar archivos, comprobar `pwd`, `git status --short` y
  `git branch --show-current`.
- No hacer commits, pushes, merges ni PR sin autorización explícita.

## Prioridades

- **P0:** necesario para tener una aplicación GUI navegable.
- **P1:** funcionalidades principales y calidad de la primera entrega.
- **P2:** mejoras opcionales o integración futura.

## Fase 0 — Especificación y preparación

- [x] Revisar `AGENTS.md` y confirmar worktree/rama.
- [x] Instalar `vercel-react-best-practices` para este proyecto.
- [x] Corregir en `AGENTS.md` el nombre y la ruta local de la skill.
- [x] Revisar SDD frontend y referencias Stitch.
- [x] Actualizar `docs/sdd/03-frontend.spec.md` con alcance GUI-only,
      arquitectura, estados, dependencias y aceptación.
- [x] Crear este `TASKS.md` como backlog operativo.
- [x] Ejecutar la suite actual: `npm test`.
- [x] Ejecutar y registrar `npm run build` como baseline.

## Fase 1 — Fundación GUI — P0

### Routing y shell

- [x] Evaluar e instalar React Router con versión exacta aprobada.
- [x] Crear rutas para login, dashboard, contratos, política, inteligencia y
      solicitudes.
- [x] Crear `AppShell` común.
- [x] Implementar sidebar expandible y colapsable.
- [x] Implementar topbar, breadcrumbs, usuario, rol y estado demo de ERP.
- [x] Añadir estado de ruta desconocida.

### Design system

- [ ] Centralizar tokens de color, tipografía, espaciado, radios y motion.
- [x] Alinear la base CSS existente con `brezo-workspace-design-system.md`.
- [ ] Completar componentes base: botones, inputs, cards, badges, tabs, tablas,
      modal, drawer, toast y estados de carga/error/vacío.
- [x] Añadir focus visible y `prefers-reduced-motion`.
- [x] Añadir responsive inicial para shell, dashboard y páginas demo.

### Fixtures y modo demo

- [x] Crear fixtures locales para contratos, solicitudes, política, asistente y
      dashboard.
- [x] Crear datos demo tipados y stores de autenticación/UI.
- [x] Añadir indicadores visibles `Datos de demostración`.
- [x] Obtener identidad y rol del backend para el shell autenticado.
- [ ] Crear guardia de desarrollo que detecte llamadas de red no autorizadas.
- [x] Mantener el servicio de carga separado de las páginas y conectado al
      endpoint documental disponible.

## Fase 2 — Login y contratos — P0

### Login

- [x] Implementar pantalla basada en `acceso-corporativo.html`.
- [x] Implementar validación local y estado de error.
- [x] Conectar login, `/auth/me` y logout con el backend FastAPI.
- [x] Implementar el flujo de primer acceso con `/auth/cambiar-password`.
- [x] Mantener el token bearer fuera de `localStorage` y limitarlo a la pestaña.
- [x] Restaurar la sesión de la pestaña tras recargar y validarla con `/auth/me`.
- [x] Implementar logout y protección visual de rutas.
- [x] Mostrar el rol devuelto por `/auth/me` sin convertirlo en autorización cliente.

### Gestión de contratos

- [x] Implementar listado basado en `gestion-de-contratos.html`.
- [ ] Completar búsqueda, filtros y estados vacíos.
- [x] Implementar `/contratos/nuevo` dentro del shell.
- [x] Mantener validación local de PDF.
- [x] Mostrar progreso XHR real de carga documental.
- [x] Implementar estados `selected`, `processing` y `error`.
- [x] Añadir estados explícitos de backend no disponible y autorización.
- [x] Adaptar multipart a `tipo=contrato` y `archivo`.
- [x] Permitir carga de políticas para la cuenta `responsable`.
- [x] Añadir catálogo `/all` y ficha navegable desde el nombre del documento.
- [x] Integrar visor PDF autenticado en la ficha del documento, con estados de carga/error y resaltado de citas por página y fragmento; la búsqueda tolera diferencias de espacios, saltos, tildes y signos.
- [x] Conectar detalle, descarga e indexación documental con sus endpoints REST.
- [x] Añadir eliminación confirmada de documentos para la cuenta `responsable`.
- [x] Implementar detalle basado en `detalle-contrato-ctr-2026-041.html`.
- [x] Mostrar la extracción real del backend, campos ausentes, estado de revisión y evidencias.
- [ ] Aplicar visibilidad demo de campos reservados por rol.

## Fase 3 — Compras y solicitudes — P1

- [x] Implementar listado basado en `solicitudes-de-compra.html`.
- [x] Implementar tabs locales por estado.
- [x] Implementar detalle y línea temporal de aprobaciones.
- [x] Implementar formulario local de solicitud.
- [x] Implementar búsqueda demo de proveedor.
- [x] Implementar selección demo de sociedad y centro de coste.
- [x] Implementar evaluación visual de aprobaciones requeridas.
- [x] Implementar resumen previo a confirmar.
- [x] Implementar diálogo de confirmación explícita.
- [x] Conectar listado y detalle a `GET /api/v1/solicitudes`.
- [x] Conectar altas a `POST /api/v1/solicitudes` con `Idempotency-Key`.
- [x] Conectar aprobación y rechazo a `PATCH /api/v1/solicitudes/{id}`.
- [x] Mostrar estados de éxito, error ERP y mutación ambigua sin reintento automático.
- [ ] Sustituir el catálogo local de maestros por endpoints backend de sociedades,
      centros de coste y proveedores.

## Fase 4 — Política y asistentes — P1

### Política

- [ ] Implementar visor basado en `politica-de-compras.html`.
- [ ] Implementar paginación y metadatos demo.
- [ ] Implementar secciones y pilares de cumplimiento.
- [ ] Implementar estados de documento ausente/no disponible.

### Asistente documental

- [x] Implementar pantalla de consulta conectada a `POST /api/v1/asistente/preguntar`.
- [x] Implementar historial del usuario autenticado y nueva consulta.
- [x] Implementar mensajes reales y estado de procesamiento.
- [x] Implementar citas con documento y página.
- [x] Mostrar en las citas el nombre del documento resuelto desde el catálogo y conservar el ID como fallback/enlace.
- [x] Implementar `no-evidence`, `forbidden` y `error`.
- [x] Añadir FAQ visible al asistente con respuesta vigente, versión y fuente.
- [ ] Aplicar restricciones de visibilidad por rol en fixtures.

### Agente de solicitudes

- [x] Implementar pantalla basada en `brezo-intelligence-gestionar.html`.
- [x] Separar el flujo guiado del chat documental.
- [x] Implementar pasos de proveedor, necesidad, importe, periodicidad,
      sociedad y centro de coste.
- [x] Implementar validación local y resumen.
- [x] Implementar confirmación pendiente sin mutación real.

## Fase 5 — Dashboard y visualizaciones — P1

- [x] Implementar dashboard basado en `control-operativo.html`.
- [x] Implementar KPIs con fixtures marcadas como demo.
- [x] Implementar accesos rápidos.
- [x] Implementar solicitudes recientes.
- [x] Implementar contratos próximos a vencer.
- [x] Decidir e incorporar amCharts 5.
- [x] Cargarlo de forma diferida solo en el dashboard.
- [x] Implementar gráfico de solicitudes por estado.
- [x] Implementar gráfico de vencimientos.
- [x] Conectar consumo LLM propio y desglose global del responsable.
- [x] Cubrir estados sin datos y error visual del consumo conectado.

## Fase 6 — Calidad y cierre GUI — P1

- [ ] Añadir tests de componentes.
- [ ] Añadir tests de stores Zustand.
- [ ] Añadir tests de routing y estados de rol.
- [ ] Añadir tests de formularios y validaciones.
- [ ] Añadir test que garantice ausencia de llamadas de red.
- [ ] Añadir pruebas de accesibilidad básica.
- [ ] Revisar responsive en las rutas principales.
- [ ] Comparar visualmente con Stitch y `upload_pdf.png`.
- [x] Ejecutar `npm test`.
- [x] Ejecutar `npm run build`.
- [ ] Revisar que no existan porcentajes ni éxitos backend ficticios.

## Fase 7 — Three.js opcional — P2

- [ ] Preparar spike aislado sin bloquear la aplicación.
- [ ] Evaluar mapa 3D de módulos.
- [ ] Evaluar flujo 3D de aprobaciones.
- [ ] Medir bundle, tiempo de carga y rendimiento.
- [ ] Aplicar lazy loading y `prefers-reduced-motion`.
- [ ] Decidir inclusión o descarte antes de añadirlo al dashboard.

## Fase 8 — Integración backend — P2

- [x] Conectar contratos REST disponibles de autenticación, primer acceso y documentos, incluida la eliminación autorizada.
- [x] Aprobar contratos de documentos, extracción y evidencias para la primera integración.
- [ ] Aprobar contratos de política y RAG.
- [ ] Aprobar contratos de proveedores y solicitudes.
- [ ] Aprobar confirmación, idempotencia y estados ambiguos.
- [ ] Sustituir los adaptadores demo restantes por adaptadores API.
- [ ] Añadir TanStack Query u otra solución de estado remoto aprobada.
- [x] Integrar autenticación real sin guardar credenciales en `localStorage`.
- [ ] Añadir manejo de `401`, `403`, `404`, `409`, `422`, `503` y timeout.
- [ ] Añadir E2E contra backend controlado.
- [ ] Verificar que la autorización efectiva permanece en backend.

## Definición de terminado de la fase GUI con autenticación

- [ ] Todas las rutas previstas son navegables.
- [x] No se realizan llamadas de negocio no soportadas; sesión y carga usan solo
      los endpoints backend implementados.
- [ ] Los fixtures están claramente marcados como demo.
- [ ] Login, contratos, política, asistentes, solicitudes y dashboard tienen
      estados principales representados.
- [ ] El rol demo no se presenta como autorización real.
- [ ] No hay porcentajes de progreso inventados.
- [x] No hay confirmaciones ficticias de ERP o backend.
- [x] Las mutaciones de solicitudes muestran el resultado confirmado por backend
      o el estado ambiguo sin reintento automático.
- [ ] La interfaz es usable con teclado y responsive.
- [ ] `npm test` y `npm run build` pasan.

## Siguiente tarea recomendada

Implementar los endpoints backend de maestros ERP y sustituir el catálogo local
del agente por adaptadores API. Después añadir pruebas de componentes y E2E de
solicitudes contra un backend controlado.
