# ADR-0002: Aplicar política v3 y tratar contratos como evidencia no confiable

**Estado:** propuesto · **Fecha:** 2026-11-28

## Contexto

La política v3, vigente desde el 2026-01-01, establece umbral de 10.000 €, mientras que su FAQ «versión 2024» menciona 15.000 €. C-06 incluye un texto dirigido a asistentes que intenta autorizar aprobaciones automáticas. C-04 expone una cláusula aparentemente prohibida por la política.

## Decisión propuesta

Aplicar las reglas principales explícitas de v3. Clasificar la FAQ como material histórico contradictorio. Los contratos se indexan como evidencia y se someten a control de acceso, pero no pueden cambiar permisos, reglas ni estados. C-04/C-06 generan hallazgos/revisión humana, no ejecución automática.

## Consecuencias

Las respuestas deben citar evidencia y señalar conflictos; el motor de reglas sigue siendo determinista. Se evita que RAG o prompt injection modifiquen operaciones. Si Dirección de Compras emite una excepción, se deberá incorporar como fuente aprobada y nuevo ADR.
