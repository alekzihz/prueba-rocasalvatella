# Brezo Workspace — frontend

Frontend de Brezo Workspace para contratos, políticas, compras y Brezo
Intelligence.

La aplicación combina autenticación, carga documental y gestión de solicitudes
contra el backend FastAPI. Los módulos sin contrato REST siguen usando fixtures
locales identificadas como demostración.

## Estado actual

Incluido:

- shell común con sidebar, topbar, breadcrumbs y modo demo;
- login real contra `/api/v1/auth/login`, `/api/v1/auth/me` y
  `/api/v1/auth/logout`;
- cambio de contraseña de primer acceso;
- dashboard operativo;
- consumo LLM conectado: resumen propio y desglose global por usuario para `responsable`;
- listado y detalle de contratos;
- carga de PDF al catálogo documental para el rol `responsable`;
- selección de contrato o política de compras al cargar;
- catálogo de todos los documentos con nombre navegable y ficha documental;
- consulta, descarga e indexación desde la ficha documental;
- extracción y consulta de los datos contractuales, con evidencias y estado de revisión;
- eliminación confirmada de documentos desde el catálogo para el rol `responsable`;
- visor demo de política de compras;
- asistente documental conectado a la consulta autorizada, con historial por usuario, FAQ versionada, estados de carga, error, ausencia de evidencia y citas;
- agente de solicitudes conectado a `POST /api/v1/solicitudes`, con confirmación
  explícita e idempotencia;
- listado y detalle de solicitudes conectados a `GET /api/v1/solicitudes`;
- aprobación y rechazo conectados a `PATCH /api/v1/solicitudes/{id}`;
- responsive, focus visible y `prefers-reduced-motion`;
- fixtures tipadas y stores Zustand para estado de sesión/UI.

No conectado todavía:

- catálogo remoto de sociedades, centros de coste y proveedores;
- integración ERP/RAG/MCP;
- amCharts 5 y Three.js.

Los datos de negocio que todavía usan fixtures deben interpretarse como
demostración. La extracción documental de la ficha solo se muestra cuando la
devuelve el backend y conserva el estado de revisión recibido. La identidad y
el rol del usuario proceden del backend después de un login válido.

## Arranque

Requisitos: Node.js compatible con Vite y npm.

```bash
npm install
npm run dev
```

La aplicación se sirve por defecto en `http://localhost:5173`.

Para generar una build de producción y servirla localmente:

```bash
npm run build
npm run preview
```

## Validaciones

```bash
npm test
npm run build
```

Las dependencias se declaran con versiones exactas. No añadir rangos `^`, `~`,
comodines ni versiones abiertas. Si se modifica `package.json`, mantener
`package-lock.json` sincronizado.

## Rutas de la aplicación

| Ruta | Pantalla |
| --- | --- |
| `/login` | Acceso corporativo conectado al backend |
| `/` | Control operativo |
| `/contratos` | Gestión y catálogo documental |
| `/contratos/nuevo` | Carga documental de contrato o política |
| `/documentos/:documentId` | Ficha documental |
| `/contratos/:contractId` | Detalle de contrato |
| `/politica-compras` | Política de compras |
| `/intelligence/consultar` | Asistente documental |
| `/intelligence/gestionar` | Agente de solicitudes |
| `/solicitudes` | Solicitudes de compra |

El rol del login no se selecciona en el cliente: se obtiene de `/auth/me` y no
se utiliza como sustituto de la autorización efectiva del backend.

## Arquitectura actual

```text
src/
  app/                 # router y composición de la aplicación
  components/          # shell, layout, upload e iconos
  demo/                # fixtures y resultados de demostración
  lib/                 # validación y utilidades
  pages/               # pantallas navegables
  services/            # adaptadores de auth, documentos y carga documental
  stores/              # sesión real y estado global limitado con Zustand
  types/               # tipos de dominio y respuestas
```

El flujo de datos actual es:

```text
Login → API de autenticación → token bearer en sessionStorage → actor autenticado
Carga PDF → catálogo → ficha → descarga/indexación/eliminación autorizadas
Consulta → recuperación RAG filtrada por rol → respuesta con citas → conversación persistida
Solicitudes → adaptador API autenticado → backend → ERP
Módulos sin contrato → feature visual → fixtures locales
```

Los adaptadores API mantienen los detalles HTTP fuera de las páginas. El token
no se guarda en `localStorage`: se conserva en `sessionStorage`, se valida
contra `/auth/me` al recargar y se revoca en logout. Una nueva pestaña no
hereda la sesión.

### Estado global

Zustand se utiliza únicamente para:

- sesión y perfil demo;
- estado de navegación del sidebar;
- futuras preferencias globales de UI.

El estado efímero de formularios, selección de archivo, tabs y conversación se
mantiene local a cada componente. El estado remoto futuro deberá gestionarse con
una solución de caché específica, no convirtiendo Zustand en un almacén global
de todos los datos.

## Dependencias principales

| Paquete | Versión | Uso |
| --- | ---: | --- |
| `react` | `19.3.1` | UI |
| `react-dom` | `19.3.1` | Renderizado |
| `react-router-dom` | `7.18.7` | Routing |
| `zustand` | `5.1.0` | Estado global limitado |
| `vite` | `6.4.6` | Desarrollo y build |
| `typescript` | `5.9.3` | Tipado |
| `vitest` | `3.2.7` | Tests |
| `@amcharts/amcharts5` | `5.25.0` | Gráficas del dashboard |

amCharts 5 se carga de forma diferida únicamente en el dashboard y utiliza
fixtures claramente marcadas como demo. Three.js queda como experiencia
opcional y secundaria, siempre con carga diferida.

## Diseño y referencias

Las referencias visuales se mantienen en `reference/stitch/` y no se ejecutan
como código de producción. La primera pantalla de ingesta se contrasta con
`reference/diseno/upload_pdf.png`.

La interfaz sigue el design system de Brezo Workspace:

- superficies oscuras mate y desaturadas;
- textos visibles en español;
- Manrope, Inter y JetBrains Mono;
- grid de 8 px;
- estados semánticos para éxito, advertencia, error e información;
- animaciones funcionales y reducidas cuando el usuario lo solicita.

La especificación completa está en `docs/sdd/03-frontend.spec.md` de la rama
de especificaciones frontend.

## Integración backend pendiente

La autenticación, el ciclo documental completo (`upload`, `all`, detalle,
descarga, extracción, indexación y eliminación), la consulta documental del
asistente y las solicitudes están conectados al backend. Queda pendiente:

- historial del asistente y gestión de conversaciones;
- catálogo de sociedades, centros de coste y proveedores;
- conversaciones y citas del asistente;
- auditoría y resultados ambiguos del ERP.

La autorización real siempre pertenece al backend. El frontend no confía en un
rol enviado por el cliente, no repite automáticamente una mutación ambigua y
no presenta los fixtures restantes como datos autorizados del servidor.

## Seguimiento

El backlog operativo está en [`TASKS.md`](./TASKS.md). La siguiente fase es
conectar los catálogos maestros ERP y completar las pruebas de componentes y
E2E.
