# Tareas de implementación del backend

Plan de trabajo de la rama de desarrollo `feat/backend-identidad-rag`, cuyo código aún no está integrado en `main`. Los cambios aplicados en una base local no se presuponen en otros entornos. Los elementos marcados están terminados y verificados; una implementación parcial no cierra una tarea. La fuente de requisitos y criterios es [SDD](../docs/sdd/tasks.md), en particular [backend](../docs/sdd/02-backend.spec.md), [RAG](../docs/sdd/04-rag.spec.md), [datos](../docs/sdd/05-database.spec.md), [seguridad](../docs/sdd/06-security.spec.md) y [aceptación](../docs/sdd/acceptance.md).

## 1. Preparación y arquitectura

- [ ] Sincronizar las especificaciones aprobadas y revisar las instrucciones globales y locales; conservar los cambios de trabajo existentes.
- [x] Actualizar las instrucciones del backend para consultar las skills `library-skills` y FastAPI cuando correspondan.
- [x] Revisar el estado de PostgreSQL y del esquema antes de preparar migraciones: las tablas locales antiguas `documentos` y `fragmentos_documento` se eliminaron; el arranque ya no crea tablas automáticamente.
- [ ] Completar la separación hexagonal: Domain sin dependencias de infraestructura; Application define casos de uso y puertos; REST, MCP y adaptadores externos invocan esos casos de uso.

## 2. Identidad y primer acceso

- [x] Adaptar los modelos de usuarios y sesiones al esquema aprobado sin perder cuentas existentes; preparar y probar la migración en una base aislada.
- [x] Importar de forma repetible las cuatro cuentas ERP desde `data_usuarios/usuarios.json` validándolas por API, añadir la cuenta administrativa local `E-05` y no restablecer contraseñas existentes. Las cinco cuentas de demo se han creado en la base local.
- [x] Aplicar la contraseña inicial común de demo sin guardarla en claro. En el primer acceso exigir cambio de contraseña antes de permitir operaciones ordinarias, sin reglas adicionales de longitud o complejidad.
- [x] Organizar login, consulta del actor, cambio de contraseña y logout mediante casos de uso y puertos; conservar sesiones de 45 minutos, revocación y comprobación de cuenta activa.
- [ ] Probar credenciales inválidas, sesión caducada o revocada, primer acceso, repetición de importación y ERP indisponible.

## 3. Documentos y modelos

- [x] Definir modelos y migraciones para `documentos` y `fragmentos_rag`; el diseño inicial guarda el vector, `modelo_embedding` y `version_pipeline` en cada fragmento, sin `indices_rag`. El esquema se ha creado en la base local inicialmente vacía.
- [ ] Concretar y modelar la persistencia de contratos extraídos y conversaciones, incluyendo referencias documentales, clasificación y acceso restringido.
- [x] Crear una única operación autenticada de subida de PDF de contrato o política, autorizada solo para la cuenta designada del responsable de compras. El tipo y la identidad declarados por el cliente no conceden permisos.
- [x] Guardar los originales en `data/contratos/` y `data/politicas/`, con ruta controlada y hash; conservar sin modificar los archivos originales del kit.
- [ ] Validar formato real, límites acordados y fallos de extracción; gestionar duplicados, estados y recuperación sin resultados parciales visibles.
- [ ] Extraer de contratos proveedor, CIF, objeto, importe anual sin IVA, fechas de inicio y fin, renovación automática y penalizaciones; conservar evidencia y marcar campos inciertos para revisión.

## 4. RAG, respuestas y MCP

- [x] Separar los puertos de extracción, embeddings, almacenamiento y recuperación; mover modelo, dimensión y versión de pipeline a configuración fuera de Application.
- [x] Adaptar PostgreSQL/pgvector al modelo elegido y comprobar compatibilidad de dimensiones; reindexar de forma coherente cuando cambie el modelo o pipeline.
- [x] Aplicar permisos antes de recuperar fragmentos y antes de enviar contexto al LLM; responder con referencias o abstenerse si no hay evidencia autorizada.
- [x] Conectar la consulta autenticada con Anthropic y guardar pregunta, respuesta, fuentes consultadas y correo del actor. La política de acceso y retención sigue pendiente.
- [x] Preparar los adaptadores Anthropic de respuestas y extracción con configuración por entorno y validación de referencias; la integración real con Anthropic y la ruta de extracción quedan pendientes.
- [ ] Mantener MCP bloqueado hasta disponer de identidad y autorización; después conectar sus herramientas a los mismos casos de uso que REST y verificar paridad.

## 5. Validación y puesta en marcha

- [ ] Ejecutar pruebas de reglas, autenticación, permisos, carga de PDF, duplicados, reindexación, referencias y contenido no confiable.
- [x] Verificar migración, persistencia y recuperación contra PostgreSQL con pgvector en una transacción aislada y revertida; se ha probado además el modelo de embeddings con un PDF real.
- [ ] Documentar configuración, instalación y arranque reproducibles, sin credenciales reales; validar las dependencias y el bloqueo para la plataforma de destino.
- [ ] Registrar resultados y limitaciones, y actualizar el estado de las tareas y criterios SDD correspondientes.

## Decisiones que faltan

- Impedir que la cuenta local `E-05` realice operaciones que requieran un empleado ERP hasta que exista una vinculación válida.
- Modelo Anthropic, tratamiento de datos, límites de archivos y política de retención del historial.
- Forma definitiva de las tablas adicionales y de las migraciones compatibles con el esquema existente.
