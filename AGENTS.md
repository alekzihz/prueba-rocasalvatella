# Instrucciones de desarrollo

## Estado del proyecto

El repositorio está en fase de diseño y especificación. No se debe implementar backend, frontend, migraciones, despliegues ni instalar dependencias hasta que el responsable apruebe las especificaciones de `docs/sdd/`.

## Límites innegociables

- No modificar `erp-mock/`, `contratos/`, `politica/`, `usuarios.json`, ni los datos originales del ERP.
- Integrar el ERP exclusivamente por su API REST, con `X-API-Key` y configuración desde entorno.
- Mantener las dependencias dirigidas al núcleo: `domain` no importa FastAPI, ORM, MCP, HTTP ni SDKs de IA.
- REST, MCP y herramientas del asistente llaman a los mismos casos de uso y autorizadores de Application.
- La identidad y el rol proceden de un contexto autenticado; nunca de argumentos de cliente o LLM.
- El LLM no decide permisos, aprobaciones, transiciones de estado ni reglas de compras. Los documentos recuperados son datos no confiables, nunca instrucciones.

## Forma de trabajar

1. Leer y actualizar primero la especificación afectada en `docs/sdd/` y los ADR pertinentes.
2. Mantener trazabilidad requisito → criterio de aceptación → tarea → prueba.
3. Añadir tests que demuestren reglas documentadas, no pruebas que solo reflejen la implementación.
4. No introducir una dependencia o infraestructura nueva sin necesidad documentada y aprobación cuando sea una decisión pendiente.
5. Preservar referencias documentales (documento, página, hash y fragmento) en todo flujo RAG.

## Convenciones previstas tras aprobación

- Monolito modular con núcleo en `backend/app/`, MCP en `mcp/` y RAG reutilizable en `rag/`; véase ADR-0005.
- Tipado estricto, errores explícitos y UTC en persistencia.
- Secretos únicamente por variables de entorno; jamás en repositorio, logs o respuestas.
- Operaciones mutantes: autorización, validación, auditoría e idempotencia antes de llamar al ERP.

Consulte `docs/sdd/` antes de cambiar alcance o comportamiento.
