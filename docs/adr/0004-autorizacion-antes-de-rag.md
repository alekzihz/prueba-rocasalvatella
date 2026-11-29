# ADR-0004: Filtrar autorización antes de recuperación y LLM

**Estado:** propuesto · **Fecha:** 2026-11-28

## Contexto

La política reserva importes contractuales, tarifas y penalizaciones a compradores y legal. Los chunks y el contexto de modelos pueden revelar esos datos aunque una interfaz intente ocultarlos después.

## Decisión propuesta

Representar visibilidad en metadatos de documento/chunk y aplicar el filtro desde Application antes de la búsqueda vectorial, de la lectura de estructura contractual y de la construcción del prompt. El LLM recibe únicamente evidencia ya autorizada. Las respuestas conservan citas, pero una cita no habilita la lectura de campos reservados.

## Consecuencias

Se requieren pruebas negativas de recuperación y de payload hacia proveedor IA. Puede disminuir el recuerdo para solicitantes, pero preserva confidencialidad; la respuesta debe abstenerse o explicar la restricción, no inferir valores.
