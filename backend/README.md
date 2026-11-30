# Backend de Brezo Logística

Base del backend FastAPI y del servidor MCP integrado. RAG no forma parte de esta iteración.

## Ejecutar

Con Python 3.12.3 y `uv` instalado:

```bash
uv venv
uv pip sync --require-hashes requirements.lock
uv run --no-project uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`GET /salud` comprueba que la aplicación responde. El transporte MCP está montado en `/mcp`, pero devuelve 503 hasta definir e implementar autenticación de usuario; no hay herramientas de negocio expuestas todavía.

```bash
uv run --no-project python -m unittest discover -s tests -v
```

La evaluación de umbrales cubre solo las reglas deterministas por importe y homologación. La autenticación, suma de 30 días, integración ERP, persistencia, aprobaciones, asistente y RAG aún no están implementados.
