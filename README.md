# Brezo Logística — Asistente de compras

Proyecto de gestión de compras asistida por inteligencia artificial para Brezo Logística. La solución está en fase de diseño y especificación.

## Estructura del proyecto

```text
.
├── AGENTS.md          # Instrucciones globales de desarrollo
├── backend/           # Backend previsto; actualmente, instrucciones locales
├── frontend/          # Interfaz prevista; actualmente, instrucciones locales
├── mcp/               # Adaptador MCP previsto; actualmente, instrucciones locales
├── rag/               # Prototipo existente de recuperación documental
├── erp-mock/          # ERP simulado y API de compras
├── docs/
│   ├── adr/           # Decisiones arquitectónicas
│   └── sdd/           # Especificaciones, criterios y plan de trabajo
├── scripts/           # Scripts de sincronización entre ramas
├── contratos/         # Contratos PDF originales
├── politica/          # Política de compras original
├── usuarios.json      # Usuarios de demostración
├── config.py          # Configuración del prototipo RAG
├── run.py             # Interfaz de línea de comandos del prototipo RAG
└── requirements.txt   # Dependencias del prototipo RAG
```

Los materiales originales pueden facilitarse por separado y no estar presentes en todos los clones. La distribución por carpetas corresponde a un monolito modular; los componentes previstos todavía no están implementados.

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
