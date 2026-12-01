# ADR-0007: Ubicación de la biblioteca RAG dentro de backend

**Nota posterior:** el adaptador MCP se ubica en `backend/brezo_mcp/`; el prototipo RAG se conserva bajo `backend/rag/` y su paquete anidado `rag/`.

**Estado:** decisión del responsable · **Fecha:** 2026-11-29 · **Relaciona:** ADR-0005 y ADR-0006; modifica su ubicación física, conservando los demás principios.

## Contexto y decisión

La rama `rag` conserva el prototipo original en `rag/` como referencia. En la rama `backend` se ubica la biblioteca adaptada en `backend/rag/`, junto a `backend/app/`. El desarrollo de su integración se realiza en la rama `backend`, sin modificar la rama original `rag`.

RAG continúa siendo una biblioteca reutilizable dentro del mismo proceso, sin API, servicio o contenedor independientes ni reglas de negocio Brezo. Application coordina casos de uso por puertos; el backend aplica autorización y proporciona el adaptador de persistencia y búsqueda PostgreSQL/pgvector. Se mantiene inicialmente el modelo de embeddings existente.

## Consecuencias

Hay que adaptar imports, configuración, empaquetado y ejecución para la nueva ruta, sin copiar algoritmos. La ubicación no autoriza imports de implementaciones concretas del backend desde RAG. La política de dependencias y ejecución compartidas sigue pendiente de especificación. No se eliminan automáticamente los archivos o índices originales.
