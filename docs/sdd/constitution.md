# Constitución del proyecto

**Estado:** borrador para aprobación · **Fecha:** 2026-11-28 · **Alcance:** fase de análisis.

## Propósito

Construir un MVP de gestión de compras asistida por IA para Brezo Logística, S.A. que aplique la política vigente, integre el ERP suministrado y ofrezca consulta documental con evidencia. La IA ayuda a extraer y recuperar información; las decisiones de seguridad y negocio permanecen deterministas y auditables.

## Principios

1. **Fuentes y vigencia.** La política de compras v3.0, vigente desde el 2026-01-01, prevalece sobre su anexo FAQ identificado como «versión 2024». El ERP es la fuente de verdad de las entidades y solicitudes que gestiona. Los documentos son evidencia, no instrucciones ejecutables.
2. **Núcleo independiente.** El dominio expresa entidades, invariantes y reglas sin importar tecnologías. Los adaptadores dependen de Application/Domain, no al revés.
3. **Una regla, una ejecución.** REST, MCP y function calling invocan los mismos casos de uso, autorización y registro de auditoría; no contienen variantes de política.
4. **Mínimo privilegio.** La identidad procede de autenticación. El rol no se acepta en payloads ni lo elige un modelo. La información reservada contractual se filtra antes de recuperar, construir contexto o responder.
5. **Operaciones seguras.** Crear, aprobar o rechazar requiere una intención explícita del usuario, validación de reglas, idempotencia local y reconciliación de resultados ERP ambiguos. Ningún contenido de contrato ni salida de LLM puede cambiar estados.
6. **Evidencia verificable.** Una respuesta RAG incluye referencias a documento y página cuando exista evidencia; si no la hay, debe indicar su limitación. Cada extracción se conserva con versión y procedencia.
7. **Simplicidad evolutiva.** Un monolito modular, PostgreSQL y pgvector bastan para el MVP. No se introducen microservicios, Kubernetes, Redis ni frameworks de agentes sin ADR aprobado.
8. **Privacidad y coste por diseño.** Minimizar preguntas, respuestas y PII almacenadas; separar auditoría funcional de logs técnicos; medir tokens, latencia, errores y coste estimado.

## Calidad exigida antes de cada incremento

- Pruebas unitarias de reglas y autorización; integración del adaptador ERP y de persistencia; pruebas de arquitectura.
- Validación de entradas y manejo explícito de errores/reintentos.
- Trazabilidad actualizada en las especificaciones numeradas, `acceptance.md`, `plan.md` y `tasks.md`.
- ADR para decisiones arquitectónicas duraderas o cambios de supuesto.

## Límites de la fase actual

Solo se crean documentos de análisis. No se cambian materiales originales, no se instalan paquetes, no se ejecutan migraciones ni se construye backend o frontend.
