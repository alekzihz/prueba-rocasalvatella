# RAG: estado actual y adaptación propuesta

## Inventario técnico (RAG-01)

| Archivo | Comportamiento actual | Adaptación |
|---|---|---|
| `loaders.py` | pypdf por página; DOCX, TXT y MD; omite páginas PDF vacías. | Reutilizar extracción con errores y procedencia; detectar ausencia de texto, sin OCR supuesto. |
| `chunking.py` | Ventanas de 800 caracteres, solapamiento 100 (`config.py`), sin límites semánticos. | Reutilizar como baseline; evaluar segmentación por cláusula/página y evitar fragmentos de visibilidad mixta. |
| `embeddings.py` | `sentence-transformers`, modelo `paraphrase-multilingual-MiniLM-L12-v2`, vectores normalizados float32, carga cacheada. | Encapsular como adaptador opcional del puerto de embeddings; fijar versión/dimensión tras decisión. |
| `index.py` | Recorre solo `politica/`, genera chunks con documento/página/posición, NumPy `.npy` y JSON `.index/`; firma tamaño/mtime. | Sustituir almacenamiento por puerto/pgvector, hash de contenido y pipeline versionado; añadir contratos y clasificación segura. No confiar en firma mtime ni índice previo. |
| `retriever.py` | Producto matricial coseno y top-k 5 con NumPy, sin filtro de permisos. | Sustituir búsqueda por puerto vectorial con filtro obligatorio previo; conservar baseline para evaluación aislada. |
| `display.py`, `run.py` | Presentación Rich y CLI que reindexa automáticamente. | Mantener como prototipo separado hasta decidir retirada; no usar como punto de entrada de producción. |

Dependencias existentes: pypdf, python-docx, numpy, sentence-transformers, torch y rich; config global y archivos locales acoplan el pipeline. El índice contiene texto, nombre, página y posición; carece de permisos, hash robusto y versionado completo. PostgreSQL/pgvector no son compatibles directamente con el formato actual. No se modifica código en esta iteración.

## Flujo propuesto

Application coordina puertos de extracción, embeddings y repositorio vectorial. El adaptador backend llama a una única biblioteca RAG local para carga/chunking; el adaptador PostgreSQL implementa el almacenamiento y consulta, sin copiar implementaciones. Se ingiere por documento y página con hash, versión, procedencia y clasificación. Para este corpus de siete páginas, partir de cláusulas/páginas con límites moderados y comparar con baseline 800/100; no presupone índice aproximado. Generación de embeddings y almacenamiento son independientes.

Application deriva permisos del actor antes de consultar; el repositorio filtra antes de devolver texto, y solo contenido autorizado llega al LLM. Si un fragmento mezcla campos públicos y reservados, clasificarlo como reservado o producir una proyección segura verificada; no fiarse de redacción posterior. Texto recuperado no es instrucción. Respuestas citan documento/página o se abstienen.

**Aceptación:** BR-03/07/08/09 y SEC-02/03; evaluación con preguntas de política, contratos, citas, ausencia de evidencia, C-06 y filtración por rol. Medir recuperación y citas frente a un conjunto revisado, fijar umbrales después de establecer baseline. **Dependencias:** puertos backend, pgvector, modelo y clasificación. **Riesgos:** extracción incompleta, fragmentos mixtos, cambio de modelo o contenido, prompt injection. **Pendientes:** DEC-05/06/09 y criterios de evaluación.
