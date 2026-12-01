# Asistente de compras de Brezo Logística

Proyecto para definir un asistente que ayude a consultar información relacionada con compras.

## Inicio del proyecto

El proyecto combina diseño y especificación con una base parcial en la rama `backend`. Antes de implementar, consulta [AGENTS.md](./AGENTS.md), que recoge las instrucciones y límites de trabajo.

La documentación de compras en PDF y el archivo `data del erp` se facilitarán para el proyecto. El ERP simulado está en `erp-mock/`.

## Documentación para agentes

Las especificaciones y criterios de aceptación están en [docs/sdd](./docs/sdd/) y las decisiones arquitectónicas en [docs/adr](./docs/adr/). Consulta el [registro de aclaraciones](./docs/sdd/registro-cambios.md) para conocer las correcciones recientes y sus fuentes. Las decisiones pendientes permanecen en [plan.md](./docs/sdd/plan.md).

## Especificación frontend

La especificación ampliada del frontend está en
[docs/sdd/03-frontend.spec.md](./docs/sdd/03-frontend.spec.md). Define la
arquitectura visual de Brezo Workspace, sus rutas, estados, roles, criterios de
accesibilidad y contratos pendientes con backend.

La primera fase acordada es **GUI-only**: utiliza fixtures locales y no realiza
llamadas al backend, ERP, RAG o MCP. Las operaciones de subida, consulta y
compra deben distinguir siempre los datos de demostración de los resultados
confirmados por el servidor.

## Iteraciones de esta rama

- **V1 — Análisis y especificación:** inventario de materiales, requisitos, riesgos, arquitectura hexagonal, ADR y plan incremental. La implementación quedó pendiente de validación.
- **V2 — Refinamiento:** especificaciones separadas por componente, límites de integración para MCP, análisis del RAG existente y plan por dependencias. Se aclararon posteriormente los criterios frente a la política de compras.
- **V3 — Gobernanza de agentes:** jerarquía entre instrucciones globales y locales, alcance de trabajo y gestión de contexto. La excepción para solicitudes HTTP del ERP permanece en las instrucciones globales y se explica en su archivo local.
- **V3.1 — Instrucciones del ERP:** se añadieron excepciones para `start.sh` y `.env.example` junto a `.http`, y se precisó el uso local del servidor, la configuración y las pruebas manuales.
- **V4 — Flujo y sincronización:** [propuesta histórica de ramas, rutas y scripts](./docs/sdd/08-sincronizacion.spec.md); el flujo de ramas ha cambiado desde entonces.
- **V4.1 — Scripts de sincronización:** los scripts documentados en esa iteración requieren revisión antes de volver a usarse, pues pueden apuntar a ramas retiradas o recuperar archivos fuera del alcance documental.
- **Backend y RAG:** se actualizan las especificaciones de identidad y primer acceso, carga única de contratos y políticas, extracción de datos con referencias, almacenamiento local y persistencia de fragmentos en PostgreSQL/pgvector. La cuenta responsable local administra la subida y la indexación; el asistente usa un adaptador Anthropic con recuperación autorizada. Véanse [backend](./docs/sdd/02-backend.spec.md), [RAG](./docs/sdd/04-rag.spec.md) y la [propuesta de modelos e ingesta](./docs/sdd/propuesta-modelos-ingesta.md).
- **Catálogo documental:** la cuenta `responsable@brezo.com` puede listar mediante `GET /api/v1/documentos` todos los contratos y políticas cargados, manteniendo el listado protegido por autenticación y autorización.
- **V5 — Especificación frontend:** se amplió `03-frontend.spec.md` con el alcance GUI-only, el mapa de navegación, la arquitectura React, la estrategia de estado, las dependencias evaluadas, los criterios de aceptación y la integración backend futura.

Este resumen documenta el trabajo de esta rama. El backend sigue en desarrollo: quedan pendientes su integración en `main`, la configuración y prueba con Anthropic real y la política de retención.
