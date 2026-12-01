# Asistente de compras de Brezo Logística

Proyecto para definir un asistente que ayude a consultar información relacionada con compras.

## Inicio del proyecto

El proyecto está en fase de diseño y especificación. Antes de implementar, consulta [AGENTS.md](./AGENTS.md), que recoge las instrucciones y límites de trabajo.

La documentación de compras en PDF y el archivo `data del erp` se facilitarán para el proyecto. El ERP simulado está en `erp-mock/`.

## Documentación para agentes

Las especificaciones y criterios de aceptación están en [docs/sdd](./docs/sdd/) y las decisiones arquitectónicas en [docs/adr](./docs/adr/). Consulta el [registro de aclaraciones](./docs/sdd/registro-cambios.md) para conocer las correcciones recientes y sus fuentes. Las decisiones pendientes permanecen en [plan.md](./docs/sdd/plan.md).

## Especificación frontend

La especificación ampliada del frontend está en
[docs/sdd/03-frontend.spec.md](./docs/sdd/03-frontend.spec.md). Define la
arquitectura visual de Brezo Workspace, sus rutas, estados, roles, criterios de
accesibilidad y contratos pendientes con backend.

La primera fase aprobada para planificación es **GUI-only**: utiliza fixtures
locales y no realiza llamadas al backend, ERP, RAG o MCP. Las operaciones de
subida, consulta y compra deben distinguir siempre los datos de demostración de
los resultados confirmados por el servidor.

## Iteraciones de esta rama

- **V1 — Análisis y especificación:** inventario de materiales, requisitos, riesgos, arquitectura hexagonal, ADR y plan incremental. La implementación quedó pendiente de validación.
- **V2 — Refinamiento:** especificaciones separadas por componente, límites de integración para MCP, análisis del RAG existente y plan por dependencias. Se aclararon posteriormente los criterios frente a la política de compras.
- **V3 — Gobernanza de agentes:** jerarquía entre instrucciones globales y locales, alcance de trabajo y gestión de contexto. La excepción para solicitudes HTTP del ERP permanece en las instrucciones globales y se explica en su archivo local.
- **V3.1 — Instrucciones del ERP:** se añadieron excepciones para `start.sh` y `.env.example` junto a `.http`, y se precisó el uso local del servidor, la configuración y las pruebas manuales.
- **V4 — Flujo y sincronización:** [propuesta de ramas, rutas y scripts](./docs/sdd/08-sincronizacion.spec.md), pendiente de revisión antes de implementar las herramientas.
- **V4.1 — Scripts de sincronización:** `scripts/main-sinronizacion.sh` sincroniza adiciones y modificaciones excepto el README raíz; los scripts de módulo recuperan únicamente las instrucciones globales y locales y su script. Deben ejecutarse con `bash` desde un árbol limpio; las ramas de destino deben existir.
- **V5 — Especificación frontend:** se amplió `03-frontend.spec.md` con el alcance GUI-only, el mapa de navegación, la arquitectura React, la estrategia de estado, las dependencias evaluadas, los criterios de aceptación y la integración backend futura.

Este resumen documenta el trabajo de esta rama; no implica aprobación de las decisiones pendientes ni inicio de implementación.
