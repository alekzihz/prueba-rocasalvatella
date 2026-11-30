# Backend de Brezo Logística

Backend FastAPI con servidor MCP integrado y persistencia PostgreSQL. El diseño contempla RAG; la ingesta y recuperación todavía están en desarrollo.

## Stack

- Python 3.12.3 y FastAPI; REST se organiza en routers.
- PostgreSQL mediante SQLAlchemy 2.x (ORM) y psycopg 3 (controlador).
- Dependencias directas fijadas en `requirements.txt`; `requirements.lock` fija el entorno transitivo con hashes.
- Dominio y Application no importan SQLAlchemy ni psycopg; ambos pertenecen a los adaptadores de persistencia.

La configuración local de PostgreSQL se lee de `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST` y `POSTGRES_PORT`. Se pueden definir en `.env` local, que no debe versionarse. No se incluyen credenciales reales en `.env.example`.

Los modelos ORM actuales definen usuarios, sesiones y metadatos de documentos. La aplicación crea las tablas con `Base.metadata.create_all()` al arrancar; todavía no hay migraciones versionadas. Alembic queda pendiente de decisión.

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

La evaluación de umbrales cubre solo las reglas deterministas por importe y homologación. El acceso ORM y las rutas de autenticación están en desarrollo y requieren completar la configuración de entorno y cuentas de usuario. Las subidas PDF, extracción e indexación RAG, suma de 30 días, integración ERP y aprobaciones aún no están implementadas.
