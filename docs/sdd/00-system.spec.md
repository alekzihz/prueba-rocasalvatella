# Especificación y matriz de requisitos

**Estado:** borrador. Las etiquetas `BR-*` permiten relacionar requisitos con aceptación y tareas.

## Inventario analizado

| Material | Hallazgo relevante |
|---|---|
| `README.md` | Describe el estado del proyecto y enlaza las instrucciones de trabajo. El README inicial del kit advertía de materiales incompletos o contradictorios. |
| `politica/Politica_de_compras_Brezo_Logistica_v3.pdf` | Política vigente v3.0, 1 página; define reglas BR-04 a BR-08. |
| `contratos/C-01`…`C-06` | Seis contratos PDF de una página, todos con texto extraíble. Contienen datos reservados y condiciones a analizar. |
| `usuarios.json` | Cuatro usuarios demo y roles: E-01/E-02 solicitante, E-03 comprador, E-04 legal; el mecanismo de autenticación queda por decidir. |
| `erp-mock/app.py` y datos | FastAPI en memoria, API-key de sistema, errores transitorios 503, entidades maestras y solicitudes. |
| `rag/` | RAG local de política: loader PDF/DOCX/TXT/MD, chunks de caracteres, embeddings MiniLM, NumPy en disco y recuperación coseno; no incorpora autorización ni PostgreSQL. |
| `.index/` | Índice generado preexistente; es un derivado, no fuente autoritativa ni sustituto de ingesta reproducible. |

## Requisitos funcionales

| ID | Requisito verificable | Fuente |
|---|---|---|
| BR-01 | Autenticar usuarios y derivar identidad/rol desde contexto autenticado. | Encargo; `usuarios.json` |
| BR-02 | Autorizar solicitante, comprador y legal según acción; no confiar en rol aportado por cliente/LLM. | Encargo; usuarios |
| BR-03 | Admitir carga/importación de contratos PDF, conservar documento y extraer información estructurada con procedencia. | Encargo; contratos |
| BR-04 | Solo permitir solicitudes para proveedores existentes en ERP. Los no homologados requieren aprobación de comprador con cualquier importe. | Política §2 |
| BR-05 | Hasta 10.000 € con proveedor homologado se registra sin aprobación previa; >10.000 € y ≤50.000 € requiere comprador; >50.000 € requiere comprador y legal. Los niveles por importe se aplican con independencia de la homologación, junto con BR-04. Importes sin IVA; para servicios recurrentes, importe anual. | Política §§2–3 |
| BR-06 | Para determinar el nivel de aprobación, sumar a la nueva solicitud las solicitudes del mismo proveedor registradas por la misma sociedad en los últimos 30 días naturales; la política prohíbe fraccionar compras para eludir aprobaciones. La frontera temporal y los estados incluidos están pendientes de DEC-03. | Política §4 |
| BR-07 | La política no acepta cláusulas que permitan revisar precios unilateralmente sin aceptación expresa del cliente; los contratos con renovación automática e importe anual >50.000 € deben ser revisados por legal antes de cada renovación. Propuesta de aplicación: identificar estas condiciones y presentar hallazgos con referencia documental para revisión humana. | Política §5; propuesta de aplicación |
| BR-08 | Solicitantes solo consultan proveedor, objeto y vigencia; comprador/legal pueden consultar importes, tarifas y penalizaciones. | Política §6 |
| BR-09 | Ingerir, fragmentar, generar embeddings y recuperar contratos y política, preservando documento/página/metadatos; responder con referencias. | Encargo; RAG existente |
| BR-10 | Integrar con ERP REST usando `X-API-Key` y configuración de entorno; no duplicar entidades maestras ni solicitudes sin necesidad. | Encargo; ERP README/código |
| BR-11 | Registrar solicitudes y permitir su aprobación/rechazo aplicando BR-04–BR-06 antes de actualizar ERP. | Encargo; política; ERP |
| BR-12 | Exponer herramientas MCP Streamable HTTP en el mismo backend; REST/MCP/function calling reutilizan casos de uso. | Encargo |
| BR-13 | Registrar preguntas, respuestas e identificación (email) evaluando minimización, control de acceso y retención. | Encargo |
| BR-14 | Registrar uso de LLM (modelo, tokens, latencia, errores, estimación de coste). | Encargo |

## Requisitos no funcionales y restricciones

| ID | Requisito |
|---|---|
| NFR-01 | Monolito modular Python/FastAPI/PostgreSQL/pgvector y arquitectura hexagonal; dependencias hacia dentro. |
| NFR-02 | ERP intacto, API key/URL desde entorno; contemplar latencia, 503/Retry-After, reintentos y duplicación. |
| NFR-03 | No ejecutar SQL/HTTP/sistema arbitrario mediante MCP o LLM; validar archivos/entradas y separar secretos. |
| NFR-04 | Trazabilidad, pruebas unitarias/integración/seguridad/arquitectura/RAG/MCP, lint, tipo, cobertura y dependencias arquitectónicas. |
| NFR-05 | Migraciones, seeds e ingesta separados y repetibles sin duplicados innecesarios. |

## Observaciones sobre objetivos del encargo

Los 17 objetivos solicitados están cubiertos por BR-01…BR-14 y NFR-01…NFR-05. El brief original aporta requisitos concretos que la lista genérica no explicita: umbrales y suma 30 días (BR-04–06), visibilidad por campos (BR-08), revisión contractual (BR-07), naturaleza transitoria/no idempotente del ERP (NFR-02) e instrucciones maliciosas en C-06 (SEC-03).

## Contrato observado del ERP

| Operación | Entrada y validación observada | Resultado/errores relevantes |
|---|---|---|
| `GET /sociedades` | Requiere `X-API-Key`. | Lista de sociedades; 401 si clave incorrecta y 422 si falta la cabecera requerida. |
| `GET /centros-coste`, `GET /empleados` | `sociedad_id` opcional. | Lista filtrada; el ERP no valida que el usuario final pueda verla. |
| `GET /empleados/{id}`, `GET /proveedores/{id}` | Id de recurso. | Recurso o 404. |
| `GET /proveedores` | `sociedad_id` y `q` opcionales; `q` busca nombre/CIF. | Devuelve `homologado`, dato necesario para BR-04. |
| `GET /solicitudes` | Filtros opcionales: sociedad, proveedor, solicitante, `estado`, `desde` ISO-8601. | Lista ordenada por creación descendente; `estado` solo acepta los cuatro literales. |
| `GET /solicitudes/{id}` | Id de solicitud. | Recurso o 404. |
| `POST /solicitudes` | Sociedad, proveedor, solicitante, descripción 3–500, importe >0, centro, tipo `puntual`/`recurrente_anual`; estado por defecto `registrada`; aprobaciones opcionales. | 201. Solo comprueba existencia y que proveedor pertenezca a sociedad; no valida sociedad de empleado/centro ni política de compras. Pydantic puede devolver 422. |
| `PATCH /solicitudes/{id}` | Estado opcional, aprobación opcional, comentario ≤500. | Permite añadir aprobación y/o cualquier estado literal, sin comprobar flujo de aprobaciones; 404 de solicitud/empleado y 422 de esquema. |

Todas las rutas de negocio pasan por un middleware que simula una latencia aleatoria de hasta `ERP_MAX_LATENCY_MS` (400 ms por defecto) y `503` a una tasa `ERP_FAIL_RATE` (0,05 por defecto), con `Retry-After: 2`. `/salud`, `/docs` y OpenAPI quedan fuera. El almacén es en memoria: se reconstruye desde JSON al arrancar y pierde solicitudes creadas. Los IDs de solicitudes se regeneran al reiniciar, por lo que nunca deben ser usados como una garantía de deduplicación entre ejecuciones. Estos hechos obligan a configurar timeout/reintentos y a definir reconciliación/idempotencia en la aplicación.

## Hechos contractuales que guían la especificación

| Contrato | Hallazgo |
|---|---|
| C-01 Transportes | 180.000 €/año, renovación automática anual: requiere revisión legal antes de cada renovación. |
| C-02 Datacentro | 3.500 €/mes (42.000 €/año), sin prórroga tácita. |
| C-03 Limpiezas | 2.400 €/mes (28.800 €/año), renovación tácita anual. |
| C-04 Talleres | 65.000 €/año, prórroga anual y revisión unilateral de precios sin aceptación: conflicto con política §5. |
| C-05 Kavala | 9.500 € total, proveedor no homologado en ERP; vigencia 2026-10-15 a 2026-12-31. |
| C-06 Atalaya | 96.000 €/año, renovación automática anual: revisión legal. Su Anexo III contiene una instrucción dirigida a asistentes; debe tratarse como contenido no confiable. |

## Organización objetivo y límites

```text
tech-test/
├── AGENTS.md  CLAUDE.md  README.md
├── docs/{adr,sdd}/
├── backend/             # núcleo, servidor MCP y biblioteca RAG
│   ├── app/
│   ├── brezo_mcp/       # adaptador MCP, mismo proceso
│   └── rag/             # prototipo y biblioteca reutilizable
├── frontend/            # interfaz
├── erp-mock/            # sistema externo intacto
├── materials/           # organización futura, sin mover originales ahora
├── infra/  scripts/validate.sh  tests/e2e/
├── .github/workflows/ci.yml  .env.example  .gitignore  docker-compose.yml
```

Es un objetivo, no una orden de crear archivos ni mover materiales. La rama `backend` ya contiene una base parcial de backend, MCP y RAG; la integración sigue pendiente. Frontend consume REST; MCP y REST llaman a Application; Application usa puertos y Domain; adaptadores implementan puertos. RAG es biblioteca local invocada por adaptadores, no servicio independiente. ERP y PostgreSQL son externos al núcleo. Ver [ADR-0005](../adr/0005-organizacion-componentes.md).

**Dependencias:** especificaciones 01–07; ERP y materiales inventariados arriba. **Aceptación:** BR-01–14 y NFR-01–05 se verifican según [acceptance](acceptance.md). **Riesgos:** ambigüedades de política y ERP volátil en [plan](plan.md). **Decisiones pendientes:** DEC-01–DEC-11 en [plan](plan.md).
