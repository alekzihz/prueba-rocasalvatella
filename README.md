# Prototipo RAG local

Esta rama conserva el prototipo original de recuperación semántica local. `run.py` ejecuta el buscador, `config.py` define sus parámetros y `rag/` contiene las funciones de carga, fragmentación, embeddings e indexación.

Los documentos deben facilitarse en `politica/`; no se incluyen en la rama. El índice local se genera en `.index/`.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python run.py --reindex
python run.py "¿Cuál es la política de compras?"
```

La primera ejecución puede descargar el modelo de embeddings configurado. Este prototipo no implementa control de acceso ni almacenamiento PostgreSQL/pgvector; su adaptación para la aplicación corresponde al backend.
