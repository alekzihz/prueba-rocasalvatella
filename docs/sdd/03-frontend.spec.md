# Frontend: especificación de Brezo Workspace

**Estado:** propuesta ampliada. La interfaz mantiene fixtures para módulos aún
sin contrato, pero solicitudes de compra ya consume el backend REST aprobado.

El perfil `responsable` cuenta con una página ERP de solo lectura para consultar solicitudes por estado y los catálogos de proveedores y centros de coste. La navegación y la ruta se limitan a ese perfil; los datos se solicitan a los endpoints autenticados del backend, que conserva la API key ERP.

## 1. Objetivo y alcance

El frontend proporciona una aplicación empresarial para autenticación, consulta
de contratos y políticas, asistencia con citas, búsqueda de proveedores,
evaluación y registro de solicitudes, y revisión de aprobaciones. La interfaz
debe conservar la identidad visual de Brezo Workspace y separar los estados
visuales de los resultados confirmados por el servidor.

La primera fase implementable, inicialmente denominada **GUI-only**, incluye:

- navegación entre las pantallas previstas;
- layout común, sidebar, cabecera, breadcrumbs y responsive;
- componentes visuales y design tokens;
- formularios y validaciones locales;
- estados de carga, vacío, error, información insuficiente y resultado ambiguo;
- fixtures locales marcadas como datos de demostración;
- interacción local de tabs, filtros, paginación, modales y drawers;
- revisión visual de los tres roles: solicitante, comprador y legal;
- gráficas del dashboard alimentadas por fixtures, si se aprueba su dependencia.

La primera fase no incluye todavía:

- integraciones HTTP de módulos que todavía no tienen contrato aprobado;
- autenticación real, persistencia de sesión o autorización efectiva;
- consultas directas al ERP, RAG o proveedores de modelos;
- confirmación de una mutación como ejecutada;
- porcentajes o resultados inventados como si procedieran del backend.

Los adaptadores y tipos deben diseñarse para que los fixtures puedan sustituirse
por API sin rehacer las pantallas. Los controles visuales no sustituyen la
autorización del servidor.

## 2. Referencias visuales

Las referencias de `reference/stitch/` son exportaciones estáticas y no son
código de producción. Su correspondencia es:

| Referencia | Pantalla frontend |
| --- | --- |
| `acceso-corporativo.html` | Login |
| `control-operativo.html` | Dashboard principal |
| `gestion-de-contratos.html` | Gestión y carga de contratos |
| `detalle-contrato-ctr-2026-041.html` | Detalle de contrato |
| `politica-de-compras.html` | Política de compras |
| `solicitudes-de-compra.html` | Solicitudes y aprobaciones |
| `brezo-intelligence-consultar.html` | Asistente documental |
| `brezo-intelligence-gestionar.html` | Agente de solicitudes |
| `brezo-workspace-design-system.md` | Design system |

`reference/diseno/upload_pdf.png` define la jerarquía mínima de la primera
pantalla de ingesta. Los HTML de Stitch pueden contener datos, scripts o
porcentajes simulados; esos valores no se trasladarán como datos reales.

## 3. Identidad visual y accesibilidad

La interfaz seguirá el design system de Brezo Workspace:

- superficies oscuras mate y desaturadas;
- paleta de fondo `#171D1B`, superficies `#222B27` y `#2C3631`;
- acento sage `#A4B5A0`;
- acento ciruela reservado para Brezo Intelligence;
- estados semánticos diferenciados para éxito, advertencia, error e info;
- Manrope para titulares, Inter para interfaz y JetBrains Mono para IDs,
  CIFs, importes y fechas;
- grid de 8 px, radios entre 8 px y 12 px y bordes de 1 px;
- animaciones funcionales de 150–250 ms, respetando
  `prefers-reduced-motion`;
- textos visibles en español y tono operativo, directo y preciso.

La interfaz debe garantizar focus visible, navegación por teclado, labels
asociados, regiones `aria-live` para cambios de estado, contraste suficiente,
uso correcto de tablas y comportamiento responsive.

## 4. Mapa de navegación

Rutas previstas:

```text
/login
/
/contratos
/contratos/nuevo
/contratos/:id
/documentos/:id
/politica-compras
/intelligence/consultar
/intelligence/gestionar
/solicitudes
```

El dashboard es la entrada principal tras el login. La búsqueda de proveedores
forma parte del flujo de solicitud y no requiere una ruta independiente en la
primera versión.

## 5. Módulos y requisitos de interfaz

### UI-01. Login y sesión

La pantalla de acceso debe contemplar identidad corporativa Brezo, formulario,
validación local, carga, error genérico, sesión demo, logout y protección visual
de rutas. La fase GUI-only podrá ofrecer un selector de usuario demo; debe estar
marcado como mecanismo de demostración y no como autorización.

La integración futura necesita contratos para login, usuario actual, logout,
expiración y roles. La autenticación real se deriva del contexto autenticado y
no de un rol enviado por el cliente.

### UI-02. App shell y navegación

El shell compartido incluye sidebar expandible/colapsable, cabecera, sociedad,
usuario, rol, estado ERP, breadcrumbs y navegación principal. Los permisos
visibles cambian la navegación, pero nunca son la única barrera de seguridad.

### UI-03. Dashboard

El dashboard conectado obtiene documentos (`GET /api/v1/documentos/all`),
contratos con fechas extraídas (`GET /api/v1/contratos`) y solicitudes
(`GET /api/v1/solicitudes`) del backend. Los KPIs, la distribución por estado,
la actividad reciente y los vencimientos próximos se calculan solo con esas
respuestas. No incluir fixtures ni cifras de ejemplo en el inicio. Si faltan
fechas de vencimiento, mostrar un estado vacío explicativo; los errores de
carga se identifican por bloque o globalmente sin convertirlos en ceros.

En el dashboard conectado se añadirá un bloque de consumo LLM alimentado por
`GET /api/v1/dashboard/uso-llm`. Cada usuario verá únicamente su propio número
de llamadas, tokens de entrada/salida/total, latencia, errores y coste estimado
disponible para el periodo consultado. El rol `responsable` verá además el
total global y una gráfica de barras por usuario/email, sin mostrar
prompts, respuestas, citas ni secretos. El periodo y el origen de los datos
deben quedar visibles; si el proveedor no informa tokens o no hay tarifa, se
mostrará `No disponible`, nunca una cifra inventada. La UI no enviará un rol ni
un usuario para seleccionar el alcance: el backend lo determina por sesión.

amCharts 5 se utiliza para las gráficas 2D del dashboard y se carga de forma
diferida con los datos del backend. No se carga en login, ingesta ni pantallas
que no lo usan. La interfaz no mostrará una cinta general que califique
la sesión autenticada como demostración.

Three.js no es requisito funcional. Se podrá evaluar posteriormente para una
experiencia secundaria de mapa de módulos o flujo de aprobaciones, siempre que
se cargue de forma diferida, no bloquee la navegación y respete la reducción de
movimiento. La primera entrega no depende de Three.js.

### UI-04. Gestión de contratos

Debe cubrir listado, búsqueda, filtros, estados de extracción, subida de PDF,
detalle, documento asociado, datos extraídos, fechas, renovación, penalizaciones
y hallazgos.

En la ficha documental, el solicitante ve únicamente los datos extraídos
autorizados —proveedor, objeto y fechas de inicio/fin— y no recibe CIF, campos
adicionales ni visor PDF. Comprador, legal y responsable pueden consultar todos
los datos extraídos autorizados y abrir el PDF en el visor autenticado.

Al seleccionar un contrato o una política desde el catálogo, la ruta
`/documentos/:id` muestra la ficha y un visor integrado del PDF original en la
misma página. El frontend solicita `GET /api/v1/documentos/{id}/archivo` con la
sesión autenticada y renderiza sus páginas y capa de texto sin colocar el
bearer token en la URL. El visor debe distinguir carga, PDF disponible y
error/no autorizado; no presenta una vista simulada como PDF real. La
autorización efectiva para leer el original pertenece al backend y el frontend
conserva el estado de error cuando el servidor rechaza la consulta.

Cuando la navegación procede de una cita del asistente, la ficha recibe la
página y el fragmento citados, desplaza el visor hasta esa página y resalta el
texto localizado en amarillo. Si el PDF es escaneado o el fragmento no aparece
en su capa de texto, muestra un aviso explícito y mantiene el documento visible
sin afirmar que la coincidencia se haya encontrado.

El sombreado se realiza en la capa visual del visor, no editando el archivo:
PDF.js extrae los elementos de texto de la página, la búsqueda normaliza
mayúsculas, tildes, espacios, saltos de línea y signos separadores, y las cajas
de los elementos coincidentes reciben un rectángulo amarillo semitransparente.
Los fragmentos RAG pueden empezar o terminar a mitad de palabra; la búsqueda
debe tolerar ese caso y mantener el resaltado sobre las cajas encontradas.

Los tres roles de negocio y la cuenta responsable pueden abrir el catálogo de
contratos y políticas y buscar en el contenido autorizado. El visor y el detalle aplican la proyección
por rol: todos muestran proveedor, objeto y vigencia; importes, tarifas y
penalizaciones solo se muestran a comprador, legal o responsable cuando el
backend los autoriza. La cuenta responsable conserva las acciones de carga,
extracción, indexación y eliminación.

Para el catálogo conectado, la cuenta con rol `responsable` puede solicitar la
eliminación de un documento mediante confirmación explícita. La interfaz no
ofrece esta acción a otros roles, pero la autorización efectiva pertenece al
backend. Tras un `204`, retira el documento del listado; ante error conserva la
fila y muestra el estado de fallo.

La pantalla de subida conservará como mínimo:

- breadcrumb `Workspace / Contratos / Nuevo contrato`;
- título `Subir contrato` y descripción en español;
- zona de arrastre/selección de PDF;
- estado del archivo seleccionado;
- validación local de tipo, extensión, tamaño y archivo vacío;
- estado de procesamiento indeterminado cuando no exista progreso real;
- mensajes diferenciados de validación, extracción, red y backend no conectado.

La ficha de contrato consulta la extracción guardada y permite al responsable
solicitarla o actualizarla. Los ocho campos se muestran con ausencias explícitas,
estado de revisión y evidencias de página; no se presenta una extracción demo
como si fuera resultado del backend.

### UI-05. Detalle de contrato

Debe mostrar proveedor, objeto, vigencia, campos extraídos, campos ausentes,
errores OCR, evidencia documental y página de origen. El solicitante no verá
importes, tarifas ni penalizaciones; comprador y legal podrán ver información
reservada cuando el backend lo autorice.

Para el solicitante, esta ficha se limita a proveedor, objeto y fechas de
inicio/fin; no presenta CIF ni el PDF original. La autorización del endpoint
prevalece sobre cualquier ocultación visual.

### UI-06. Política de compras

Debe ofrecer acceso al visor documental mediante la ficha del documento,
metadatos, paginación visual, secciones de la política, pilares de cumplimiento
y acceso al asistente. No duplicará el RAG ni presentará contenido demo como
una respuesta normativa ejecutada.

### UI-07. Solicitudes de compra

Debe cubrir listado, filtros, detalle, proveedor, centro de coste, importe,
periodicidad, línea temporal, aprobaciones requeridas, aprobación y rechazo.

La aprobación de compra solo se ofrece al comprador y la aprobación legal solo
se ofrece a legal. La interfaz puede mostrar el estado de ambas aprobaciones a
los demás roles si el backend lo autoriza, pero nunca sustituye la autorización
del servidor.

El listado y el panel de detalle reflejan el estado efectivo devuelto por el
backend. Tras una aprobación parcial, muestran `Pendiente de aprobación` junto
con las aprobaciones ya registradas; no presentan la solicitud como aprobada
hasta completar todas las aprobaciones requeridas.

Antes de crear, aprobar o rechazar se presenta un resumen y una confirmación
explícita. El listado y el detalle se cargan mediante `GET
/api/v1/solicitudes`; las mutaciones usan `POST /api/v1/solicitudes` y `PATCH
/api/v1/solicitudes/{id}` con bearer e `Idempotency-Key`. La respuesta puede
terminar en éxito, rechazo, indisponibilidad o resultado ambiguo; este último
no habilita reintento automático y dirige a consulta/reconciliación.

### UI-08. Asistente documental

Debe incluir historial, nueva consulta, mensajes, estado de procesamiento,
respuestas con citas, ausencia de evidencia, error y contenido no autorizado.
Cada cita muestra el nombre del documento obtenido del catálogo autorizado y la
página; el enlace conserva `/documentos/{id}` como destino técnico y el ID se
usa como fallback visible si el catálogo no está disponible. Las referencias
siguen conservando documento, página, hash y fragmento para mantener la
trazabilidad. Al activar el enlace, la cita entrega página y fragmento al visor
para localizar y sombrear la evidencia; el resaltado es una superposición
visual y no una anotación persistida en el PDF. Las citas demo estarán marcadas
como tales. Las respuestas deberán respetar la visibilidad por rol incluso
usando fixtures.

El solicitante puede consultar todos los contratos indexados, pero la respuesta
no presenta nombre, ID, página, hash ni enlace al documento fuente. Puede ver
el texto de respuesta y los fragmentos de evidencia autorizados. Sus consultas
de importes anuales, tarifas o penalizaciones se bloquean antes de recuperar
documentos o llamar al LLM. Comprador, legal y responsable sí reciben las
referencias necesarias para abrir la cita autorizada. Las notas de seguridad
sobre instrucciones maliciosas se limitan a responsable, identifican el
documento por nombre y no exponen hash ni reproducen la instrucción.

El asistente mostrará un apartado de preguntas frecuentes mantenido como fuente
versionada, con fecha de vigencia y documento de política que la respalda. Si
una FAQ antigua contradice la política vigente, se mostrará solo la respuesta
vigente y la FAQ anterior quedará marcada como sustituida en el registro de
fuentes. La actualización requiere editar la fuente, citar la versión aprobada
y revisar los conflictos antes de publicarla.

### UI-09. Agente de solicitudes

Es un flujo guiado distinto del asistente documental. Carga proveedores y
centros de coste desde endpoints autenticados del backend; el selector muestra
el nombre del proveedor sin CIF y la sociedad del entorno es `BL`. Recoge
proveedor, necesidad, importe, periodicidad y centro de coste; muestra
validación, aprobaciones orientativas, resumen y confirmación. La creación se
delega al backend, que deriva el solicitante de la sesión, decide estado y
aprobaciones, y vuelve a validar referencias, política, autorización e
idempotencia. El cliente no envía identidad ni decisiones de aprobación.

## 6. Arquitectura frontend

La estructura propuesta es:

```text
src/
  app/{router,providers,AppShell}/
  pages/
  features/{auth,contracts,policy,procurement,assistant,dashboard}/
  components/{ui,layout,feedback,forms,tables,charts,chat}/
  stores/
  services/{demo,api}/
  types/{api,domain}/
  hooks/
  lib/{permissions,formatters,state-machines}/
  styles/
  assets/
```

La UI consume interfaces de servicio y no accede directamente a fixtures ni
endpoints. La primera fase usa:

```text
Página → feature → adaptador demo → fixtures
```

La integración futura sustituirá únicamente el adaptador:

```text
Página → feature → adaptador API → backend
```

## 7. Estado de aplicación

Zustand se utilizará solo para estado global de interfaz y flujos persistentes
entre componentes:

- `uiStore`: sidebar, modal, drawer, toast y preferencias visuales;
- `demoStore`: rol y escenario demo, solo durante la fase GUI-only;
- `authStore`: snapshot del usuario autenticado, sin almacenar credenciales;
- `procurementDraftStore`: borrador temporal del agente de solicitudes.

El estado efímero de inputs, tabs, drag-and-drop y upload permanecerá local al
componente. El estado remoto futuro se gestionará con TanStack Query u otra
solución equivalente, no con Zustand.

## 8. Dependencias

Las dependencias nuevas requieren aprobación y versión exacta, sin `^`, `~`,
rangos ni comodines. No se instalan como parte de esta actualización.

| Dependencia | Función | Alternativas | Prioridad |
| --- | --- | --- | --- |
| React Router | Routing | Router propio | P0 |
| Zustand | Estado global limitado | Context + reducers | P0 |
| Lucide React | Iconografía | SVG existente | P1 |
| `@amcharts/amcharts5` | Gráficas 2D | CSS/SVG | P1 |
| `pdfjs-dist` | Renderizado de PDF y localización visual de citas | Visor nativo sin resaltado de texto | P1 |
| TanStack Query | Estado remoto futuro | SWR | P1 futura |
| React Hook Form | Formularios complejos | Estado nativo | P1 futura |
| Zod | Validación de DTOs | Validadores manuales | P1 futura |
| Testing Library | Tests de componentes | Tests unitarios | P1 |
| Playwright | E2E | Cypress | P1 |
| MSW | Mock de API futura | Adaptadores demo | P1 futura |
| Three.js | Experiencia 3D opcional | SVG/CSS | P2 |

Se mantiene CSS con tokens centralizados; no se añade Tailwind ni una librería
de animaciones salvo decisión posterior justificada.

## 9. Contratos backend pendientes

No se inventan endpoints no implementados. Permanecen pendientes:

- autenticación y sesión;
- resumen, actividad y consumo LLM del dashboard;
- contratos de negocio para proveedores y catálogo de maestros ERP;
- documento y consulta de política;
- búsqueda de proveedores;
- conversaciones, citas y errores del asistente;
- métricas de consumo LLM propias y globales para `responsable`;
- auditoría y resultado de operaciones ambiguas.

Los contratos deben distinguir no autenticado, no autorizado, validación,
conflicto/idempotencia, ERP temporalmente no disponible y fallo interno.

## 10. Estados obligatorios

### Sesión

`loading`, `authenticated`, `expired`, `error`.

### Contratos

`idle`, `selected`, `validating`, `processing`, `completed`, `partial`,
`validation-error`, `extraction-error`, `backend-unavailable`.

### Asistente

`idle`, `asking`, `answered`, `no-evidence`, `forbidden`, `error`.

### Solicitudes

`draft`, `review`, `confirming`, `success`, `error`, `ambiguous`.

Un resultado ambiguo no habilita reintento automático de una mutación.

## 11. Rendimiento

Se aplicará la skill local `vercel-react-best-practices`:

- evitar waterfalls y paralelizar cargas independientes;
- usar imports directos y bundles analizables;
- cargar amCharts y Three.js solo bajo demanda;
- mantener login e ingesta libres de librerías de visualización;
- usar selectores estrechos de Zustand;
- evitar efectos para estado derivado;
- extraer componentes costosos y usar memoización solo cuando proceda;
- reducir serialización y props innecesarias en la integración futura;
- respetar `prefers-reduced-motion`.

## 12. Pruebas y aceptación

La primera fase debe incluir:

- tests unitarios de validadores, formateadores, estados y permisos visuales;
- tests de stores Zustand;
- tests de componentes y formularios;
- tests de routing y protección visual de rutas;
- tests de estados de upload, asistente y solicitudes;
- comprobación de que la aplicación no realiza llamadas de red;
- pruebas responsive y accesibilidad;
- revisión visual contra Stitch y `upload_pdf.png`.

La fase posterior añadirá tests de API, MSW, E2E, autorización real, citas,
confirmaciones, timeouts, errores ERP y resultados ambiguos.

**Aceptación UI-01:** todas las rutas previstas son navegables; los estados
principales tienen representación visual; la interfaz distingue datos demo de
resultados confirmados; el solicitante no ve campos reservados en las vistas
demo; las citas son visibles; las mutaciones requieren confirmación explícita;
un error ambiguo no ofrece reintento automático; y `npm test` y `npm run build`
son satisfactorios.

## 13. Plan de implementación

1. **P0 — Fundación GUI:** router, shell, tokens, componentes base, fixtures y
   modo demo.
2. **P0 — Login y contratos:** login demo, listado, subida local, estados y
   detalle documental.
3. **P1 — Compras:** listado, detalle, borrador, evaluación visual y revisión.
4. **P1 — Política y asistente:** visor, chat, citas, ausencia de evidencia y
   contenido restringido.
5. **P1 — Dashboard:** KPIs, actividad, gráficas y estados vacíos.
6. **P1 — Calidad:** accesibilidad, tests, responsive y revisión visual.
7. **P2 — Experiencia 3D:** spike independiente y decisión de inclusión.
8. **Fase posterior:** adaptadores API restantes, catálogo remoto de maestros,
   TanStack Query, RAG y E2E.

## 14. Decisiones y dependencias

La implementación completa depende de los contratos REST restantes,
autenticación y las decisiones DEC-01, DEC-05 y DEC-10. Solicitudes usa ya los
contratos aprobados DEC-03, DEC-04 y DEC-11; los catálogos de maestros siguen
siendo una dependencia pendiente y sus referencias deben mantenerse alineadas
con el entorno ERP.

Riesgos principales:

- confiar en ocultación visual como autorización;
- convertir fixtures en datos de producción por accidente;
- cargar librerías pesadas en rutas que no las necesitan;
- presentar porcentajes o extracciones ficticias como resultados reales;
- duplicar mutaciones después de un timeout o resultado ambiguo;
- incorporar Three.js sin valor funcional suficiente.
