# Backend de Brezo Logística

Backend FastAPI con servidor MCP integrado y persistencia PostgreSQL. El diseño contempla RAG; la ingesta y recuperación todavía están en desarrollo.

## Stack

- Python 3.12.3 y FastAPI; REST se organiza en routers.
- PostgreSQL mediante SQLAlchemy 2.x (ORM) y psycopg 3 (controlador).
- Dependencias directas fijadas en `requirements.txt`; `requirements.lock` fija el entorno transitivo con hashes.
- Dominio y Application no importan SQLAlchemy ni psycopg; ambos pertenecen a los adaptadores de persistencia.

La configuración local de PostgreSQL se lee de `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST` y `POSTGRES_PORT`. Se pueden definir en `.env` local, que no debe versionarse. No se incluyen credenciales reales en `.env.example`.

Los modelos ORM actuales definen usuarios, sesiones y metadatos de documentos. La aplicación crea esas tablas con `Base.metadata.create_all()` al arrancar. El esquema adicional de RAG está en `migrations/0001_rag_pgvector.sql` y requiere PostgreSQL con pgvector; no se ejecuta automáticamente. Alembic queda pendiente de decisión.

## Ejecutar

Con Python 3.12.3 y `uv` instalado:

```bash
uv venv
uv pip sync --require-hashes --index-strategy unsafe-best-match requirements.lock
uv run --no-project uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`GET /salud` comprueba que la aplicación responde. El transporte MCP está montado en `/mcp`, pero devuelve 503 hasta definir e implementar autenticación de usuario; no hay herramientas de negocio expuestas todavía.

```bash
uv run --no-project python -m unittest discover -s tests -v
```

## Persistencia RAG en desarrollo

El servicio de aplicación usa puertos para autorización, procesamiento, almacenamiento de archivos y repositorio. Los adaptadores extraen y fragmentan PDF, generan vectores y preparan su persistencia en PostgreSQL. Los originales se guardan bajo `data/contratos/` o `data/politica/`, con nombres derivados de su SHA-256; `RAG_DATA_DIR` permite configurar otra ubicación. Los documentos originales del repositorio se conservan intactos.

El esquema SQL presupone que ya existe la tabla `documentos` y debe aplicarse mediante un procedimiento de migración autorizado, con pgvector instalado. No hay subida ni búsqueda expuestas todavía: falta definir la autorización de ingesta y conectar el servicio al contexto autenticado. Los fragmentos devueltos incluyen documento, hash, página y texto. Si falla la escritura en la base de datos después de guardar el archivo, puede quedar un archivo sin referencia para revisión administrativa.

La evaluación de umbrales cubre solo las reglas deterministas por importe y homologación. El acceso ORM y las rutas de autenticación están en desarrollo y requieren completar la configuración de entorno y cuentas de usuario. La suma de 30 días, integración ERP y aprobaciones aún no están implementadas.
