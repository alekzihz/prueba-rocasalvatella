# Brezo Workspace — frontend

Frontend de Brezo Workspace para contratos, políticas, compras y Brezo
Intelligence.

La rama `frontend` se encuentra actualmente en la primera fase **GUI-only**:
la aplicación es navegable y utiliza datos de demostración locales. No realiza
llamadas al backend, ERP, RAG ni MCP.

## Estado actual

Incluido:

- shell común con sidebar, topbar, breadcrumbs y modo demo;
- login demo en memoria con perfiles solicitante, comprador y legal;
- dashboard operativo;
- listado y detalle de contratos;
- selección local de PDF y vista previa de extracción demo;
- visor demo de política de compras;
- asistente documental y agente de solicitudes en modo demo;
- listado demo de solicitudes de compra;
- responsive, focus visible y `prefers-reduced-motion`;
- fixtures tipadas y stores Zustand para estado de sesión/UI.

No incluido todavía:

- autenticación real;
- comunicación HTTP o persistencia;
- carga real de contratos;
- integración ERP/RAG/MCP;
- creación, aprobación o rechazo real de solicitudes;
- amCharts 5 y Three.js.

Los datos visibles en esta fase deben interpretarse como demostración. La UI no
presenta una extracción, persistencia, aprobación o registro en ERP como
confirmado por un servidor.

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
| `/login` | Acceso demo |
| `/` | Control operativo |
| `/contratos` | Gestión de contratos |
| `/contratos/nuevo` | Subida y vista previa de contrato |
| `/contratos/:contractId` | Detalle de contrato |
| `/politica-compras` | Política de compras |
| `/intelligence/consultar` | Asistente documental |
| `/intelligence/gestionar` | Agente de solicitudes |
| `/solicitudes` | Solicitudes de compra |

El selector de rol del login es exclusivamente una herramienta de demostración;
no implementa autorización.

## Arquitectura actual

```text
src/
  app/                 # router y composición de la aplicación
  components/          # shell, layout, upload e iconos
  demo/                # fixtures y resultados de demostración
  lib/                 # validación y utilidades
  pages/               # pantallas navegables
  services/            # contratos de servicios; API futura
  stores/              # estado global limitado con Zustand
  types/               # tipos de dominio y respuestas
```

El flujo de datos de la primera fase es:

```text
Página → feature visual → datos demo locales
```

La integración futura sustituirá el origen de datos por adaptadores API sin
hacer que las páginas conozcan los detalles del backend.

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

amCharts 5 y Three.js no forman parte todavía de las dependencias. amCharts se
evaluará para las gráficas del dashboard; Three.js queda como experiencia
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

## Integración backend futura

La integración se realizará después de cerrar los contratos REST y las
decisiones de autenticación, permisos, extracción, confirmación e idempotencia.
Como mínimo deberán definirse contratos para:

- sesión y usuario autenticado;
- contratos, extracción y evidencias;
- política y consultas RAG;
- proveedores;
- solicitudes, evaluaciones y aprobaciones;
- conversaciones y citas del asistente;
- auditoría y resultados ambiguos del ERP.

La autorización real siempre pertenecerá al backend. El frontend no debe
confiar en un rol enviado por el cliente, repetir automáticamente una mutación
ambigua ni mostrar datos reservados al solicitante.

## Seguimiento

El backlog operativo está en [`TASKS.md`](./TASKS.md). La siguiente fase es
completar componentes base, estados de contrato, filtros y pruebas de la
interfaz antes de incorporar gráficas o integración API.
