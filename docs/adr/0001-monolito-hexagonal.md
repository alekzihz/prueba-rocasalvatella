# ADR-0001: Monolito modular con arquitectura hexagonal

**Estado:** propuesto · **Fecha:** 2026-11-28

## Contexto

El MVP integra un ERP REST, documentos PDF, recuperación vectorial, REST y MCP. El encargo exige arquitectura hexagonal, evita microservicios/Kubernetes/Redis sin necesidad y requiere reglas coherentes entre canales.

## Decisión propuesta

Usar un único backend modular Python. Domain y Application no conocen los frameworks ni proveedores; los puertos se implementan en adaptadores. REST, MCP y function calling llaman a casos de uso comunes. PostgreSQL/pgvector se propone para estado propio y recuperación; ERP conserva sus datos y se accede vía HTTP.

## Consecuencias

Reduce complejidad operativa y duplicación de reglas, permite fakes en pruebas y conserva una futura vía de extracción de adaptadores. Requiere disciplina de importaciones y pruebas de arquitectura. No selecciona aún ORM, librería MCP ni proveedor IA.
