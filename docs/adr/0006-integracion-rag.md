# ADR-0006: Integrar RAG como biblioteca en el backend

**Estado:** precisado por ADR-0007 en cuanto a ubicación física; los demás principios permanecen · **Fecha:** 2026-11-29 · **Relaciona:** ADR-0001, ADR-0004 y ADR-0005.

## Contexto

El prototipo RAG emplea MiniLM, NumPy y un índice local. El backend necesita ingesta y recuperación autorizada con PostgreSQL/pgvector sin duplicar algoritmos ni crear otro servicio.

## Decisión

Mantener `rag/` como biblioteca Python independiente, integrada en el proceso del backend, sin API, contenedor ni reglas específicas de Brezo. Application coordina casos de uso y define puertos; los adaptadores del backend integran la biblioteca y proveen la única persistencia y búsqueda productiva PostgreSQL/pgvector. La autorización se deriva y aplica en el backend antes de devolver contenido. Mantener inicialmente `paraphrase-multilingual-MiniLM-L12-v2`, salvo incompatibilidad justificada.

La decisión original situaba `backend/` y `rag/` separados en la raíz. La nueva ubicación `backend/rag/` se recoge en ADR-0007; la rama `rag` conserva el código original como referencia.

## Consecuencias

Se requiere inyección de dependencias, referencia de procedencia, deduplicación/reindexación y pruebas de aislamiento y filtrado. La estrategia concreta de empaquetado, dependencias y ejecución queda pendiente: la solicitud recibida termina antes de completarla. Este ADR precisa la organización previa sin cambiar la arquitectura de monolito.
