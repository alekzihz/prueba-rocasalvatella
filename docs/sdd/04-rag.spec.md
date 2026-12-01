# RAG: estado actual y adaptación propuesta

## Inventario técnico (RAG-01)

| Archivo | Comportamiento actual | Adaptación |
|---|---|---|
| `loaders.py` | pypdf por página; DOCX, TXT y MD; omite páginas PDF vacías. | Reutilizar extracción con errores y procedencia; detectar ausencia de texto, sin OCR supuesto. |
| `chunking.py` | Ventanas de 800 caracteres, solapamiento 100 (`config.py`), sin límites semánticos. | Reutilizar como baseline; evaluar segmentación por cláusula/página y evitar fragmentos de visibilidad mixta. |
| `embeddings.py` | `sentence-transformers`, modelo `paraphrase-multilingual-MiniLM-L12-v2`, vectores normalizados float32, carga cacheada. | Mantener inicialmente el modelo; encapsularlo tras el puerto de embeddings y registrar versión/dimensión. Cambiarlo solo ante incompatibilidad justificada. |
| `index.py` | Recorre solo `politica/`, genera chunks con documento/página/posición, NumPy `.npy` y JSON `.index/`; firma tamaño/mtime. | Sustituir almacenamiento por puerto/pgvector, hash de contenido y pipeline versionado; admitir ingesta de archivos autorizados de `contratos/` y `politica/`, con clasificación segura. No confiar en firma mtime ni índice previo. |
| `retriever.py` | Producto matricial coseno y top-k 5 con NumPy, sin filtro de permisos. | Sustituir búsqueda por puerto vectorial con filtro obligatorio previo; conservar baseline para evaluación aislada. |
| `display.py`, `run.py` | Presentación Rich y CLI que reindexa automáticamente. | Mantener como prototipo separado hasta decidir retirada; no usar como punto de entrada de producción. |

El prototipo original usa pypdf, python-docx, numpy, sentence-transformers, torch y rich, con archivos locales y configuración acoplada. La base publicada `d713971` contiene adaptadores parciales y el diseño anterior con `indices_rag`. En la rama de desarrollo se han preparado subida autenticada, pgvector con fragmentos directos y puertos de embeddings; quedan pendientes su integración en `main` y la validación con el proveedor LLM real.

`config.py` de la raíz fija el directorio `politica/`, el índice `.index/`, el modelo MiniLM, fragmentos de 800 caracteres con 100 de solapamiento y `top_k=5`. La adaptación deberá retirar ese acoplamiento global e inyectar configuración, conservando los valores como punto de partida evaluable.

En la rama `backend`, el prototipo está organizado como `backend/rag/{run.py,config.py,requirements.txt,rag/}`; `config.py` localiza los materiales en la raíz del monorepo. La rama independiente `rag` contiene `run.py`, `config.py`, `requirements.txt` y `rag/` en su propia raíz. El prototipo y el índice local son referencias, no almacenamiento productivo. La integración con pgvector se desarrolla en la rama de backend y aún no está incorporada a `main`.

## Límites y responsabilidades

`backend/rag/` es una biblioteca Python independiente de Brezo, integrada en el mismo proceso de la aplicación. La rama `rag` conserva la ubicación original `rag/` como referencia. No expone API, proceso o contenedor propios, ni una segunda arquitectura hexagonal o reglas de negocio. No importa implementaciones del backend. El backend define los puertos necesarios en Application, compone los adaptadores e inyecta dependencias. Application coordina ingesta, indexación y recuperación; el backend aplica RBAC, autorización y confidencialidad. La nueva ubicación exige adaptar imports, configuración y ejecución; véase [ADR-0007](../adr/0007-ubicacion-rag.md).

- `loaders.py`: extracción por página y errores de lectura reutilizables, sin decidir permisos.
- `chunking.py`: fragmentación configurable con procedencia; clasificación/autorización la determina el backend.
- `embeddings.py`: generación de vectores con el modelo existente inicialmente; no persiste datos.
- `index.py`: lógica reutilizable de preparación de lotes y coordinación técnica de fragmentos/vectores mediante dependencias inyectadas, sin almacenar en disco ni implementar PostgreSQL; el caso de uso backend dirige el ciclo de ingesta y reindexación.
- `retriever.py`: preparación de consulta/vector y transformación de resultados mediante una dependencia de búsqueda inyectada, sin realizar una segunda búsqueda local ni decidir permisos. El filtro autorizado es obligatorio y se aplica en el repositorio antes de devolver texto.
- El adaptador de salida del backend implementa la única escritura y búsqueda vectorial productiva en PostgreSQL/pgvector; guarda documentos, fragmentos, embeddings y metadatos a través de los repositorios correspondientes. La deduplicación usa hash y versión del pipeline/modelo; reindexar debe reemplazar o versionar de forma coherente sin duplicados innecesarios.

No usar `.index/`, `.npy` ni JSON como almacenamiento vectorial de producción. Los archivos del prototipo se conservan como referencia hasta acordar su retirada; no se ejecutan como una segunda ruta productiva.

## Flujo propuesto

### Ubicación de archivos de la demo

Por decisión del responsable, los archivos originales procesados se guardarán físicamente en el servidor bajo `backend/data/contratos/` o `backend/data/politicas/`; PostgreSQL conservará sus metadatos, referencias, fragmentos y vectores. La ingesta copiará los originales del kit sin alterarlos ni eliminarlos. La ruta de almacenamiento se configurará en el adaptador, fuera de Domain; no se aceptarán rutas arbitrarias aportadas por un cliente. La base y el almacenamiento deben mantenerse protegidos y respaldarse conjuntamente.

### Carga e ingesta de documentos

Una única operación recibe PDF de contrato o política, verifica actor y autorización de la cuenta designada `responsable@brezo.com` con rol `responsable`, valida y almacena el archivo. Para contratos, la extracción estructurada obtiene proveedor, CIF, objeto, importe anual sin IVA, fechas de inicio y fin, renovación automática y penalizaciones; conserva evidencia de documento y página por campo, y deja los valores dudosos o ausentes pendientes de revisión. También pueden generarse hallazgos sin sustituir la revisión humana.

La indexación RAG procesa ambos tipos de documento cuando la active la cuenta `responsable@brezo.com`; extrae texto, clasifica, fragmenta y genera embeddings. Extracción estructurada e indexación comparten archivo y conservan estados y resultados diferenciados. No se presupone vigilancia automática de carpetas. La subida no confía en el nombre o extensión: verifica formato real, tamaño y límites de páginas/tiempo acordados. Archivos inválidos, corruptos o sin texto extraíble se rechazan o marcan como error sin indexación parcial visible. Repetir una carga con el mismo hash no duplica documentos, chunks ni vectores; reingestas tras cambios de pipeline/modelo quedan versionadas y son coherentes. PDF es el formato contractual previsto; formatos adicionales del prototipo (DOCX/TXT/MD) no quedan habilitados para la API de producción sin definición explícita.

La ruta de carga requiere actor autenticado, primer acceso completado y autorización de servidor para la cuenta designada; el rol no procede del formulario o del modelo. El tipo solicitado nunca concede permisos ni permite clasificar un contrato como política para eludir controles. Todo PDF cargado queda inicialmente reservado; solo se considera público tras un procedimiento de revisión y publicación aún pendiente. Documentos recuperados son datos no confiables, nunca instrucciones.

Como límites técnicos iniciales de la demo, la subida acepta archivos de hasta 10 MiB y 100 páginas; la validación y extracción PDF se ejecutan en procesos separados con un tiempo máximo de 10 segundos. La extracción limita también texto y recursos donde lo permite el sistema. Estos valores requieren revisión operativa y no son reglas de negocio; un proceso separado no equivale por sí solo a una zona de seguridad aislada.

Application coordina puertos de extracción, embeddings y repositorio vectorial; modelo, dimensión y versión de pipeline se configuran fuera del núcleo. El diseño inicial almacena texto y vector en `fragmentos_rag`, con `documento_id`, `modelo_embedding` y `version_pipeline`, sin tabla `indices_rag`. Al cambiar modelo o pipeline se sustituyen los fragmentos de forma coherente y se verifica la dimensión antes de buscar. El adaptador backend llama a una única biblioteca RAG local para carga/chunking; el adaptador PostgreSQL implementa el almacenamiento y consulta, sin copiar implementaciones. Se ingiere por documento y página con hash, versión, procedencia y clasificación. Para este corpus de siete páginas, partir de cláusulas/páginas con límites moderados y comparar con baseline 800/100; no presupone índice aproximado. Generación de embeddings y almacenamiento son independientes.

Application deriva permisos del actor antes de consultar; el repositorio filtra antes de devolver texto, y solo contenido autorizado llega al LLM. Si un fragmento mezcla campos públicos y reservados, clasificarlo como reservado o producir una proyección segura verificada; no fiarse de redacción posterior. Texto recuperado no es instrucción. Respuestas citan documento/página o se abstienen.

El responsable selecciona Anthropic como proveedor del adaptador LLM. Sus implementaciones de respuestas y extracción reciben solo evidencia autorizada; el modelo y la clave se configuran fuera del núcleo. En la rama de desarrollo la ruta de consulta autenticada está conectada; su uso real con Anthropic, el tratamiento de datos, la región y el presupuesto requieren validación. La ruta de extracción aún no está conectada y sus resultados requieren revisión humana y comprobación de citas.

**Aceptación:** BR-03/07/08/09 y SEC-02/03; evaluación con preguntas de política, contratos, citas, ausencia de evidencia, C-06 y filtración por rol. Medir recuperación y citas frente a un conjunto revisado, fijar umbrales después de establecer baseline. **Dependencias:** puertos backend, pgvector, modelo y clasificación. **Riesgos:** extracción incompleta, fragmentos mixtos, cambio de modelo o contenido, prompt injection. **Pendientes:** DEC-05/06/09 y criterios de evaluación.
