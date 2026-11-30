# ADR-0008: Backend con MCP y RAG en el monorepo

**Estado:** decisión del responsable · **Fecha:** 2026-11-30 · **Relaciona:** ADR-0005, ADR-0006 y ADR-0007; sustituye únicamente las decisiones de ubicación MCP y organización de ramas incompatibles.

## Contexto

Las ramas huérfanas no permiten una PR normal hacia `main`. Se necesita desarrollar una funcionalidad desde `backend`, abrir una PR a `backend` y otra a `main`, conservando la separación de responsabilidades.

## Decisión

La rama `backend` deriva de `main`. El monorepo mantiene `erp-mock/` externo al backend y `frontend/` separado. El backend contiene `app/`, el adaptador MCP en `brezo_mcp/` y el prototipo RAG en `rag/`, con `run.py`, `config.py`, `requirements.txt` y el paquete anidado `rag/`. MCP se ejecuta en el proceso FastAPI sin servicio propio. RAG no importa implementaciones concretas del backend ni contiene reglas Brezo; su futura persistencia productiva será PostgreSQL/pgvector a través de adaptadores del backend.

La rama independiente `rag` conserva el prototipo de referencia con su propia raíz ejecutable; las ramas `frontend` y `erp` independientes se conservan y su integración futura queda por decidir. La rama independiente `mcp` se retiró: el desarrollo MCP corresponde a `backend`.

## Consecuencias

El historial compartido permite PR de funcionalidades a `backend` y de `backend` a `main`. Las especificaciones y scripts requieren revisión para la nueva estructura. La base MCP está bloqueada hasta disponer de autenticación; no implica herramientas de negocio disponibles. Las ramas independientes conservadas no permiten una PR normal a `main` sin una estrategia de integración. La adaptación RAG a pgvector, sus dependencias de ejecución y la autorización siguen pendientes.
