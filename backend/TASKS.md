# Tareas de implementación del backend

Plan de trabajo para la siguiente iteración. Los elementos marcados están terminados y verificados; una implementación parcial no cierra una tarea. La fuente de requisitos y criterios es [SDD](../docs/sdd/tasks.md), en particular [backend](../docs/sdd/02-backend.spec.md), [RAG](../docs/sdd/04-rag.spec.md), [datos](../docs/sdd/05-database.spec.md), [seguridad](../docs/sdd/06-security.spec.md) y [aceptación](../docs/sdd/acceptance.md).

## 1. Preparación y arquitectura

- [ ] Sincronizar las especificaciones aprobadas y revisar las instrucciones globales y locales; conservar los cambios de trabajo existentes.
- [x] Actualizar las instrucciones del backend para consultar las skills `library-skills` y FastAPI cuando correspondan.
- [x] Revisar el estado de PostgreSQL y del esquema antes de preparar migraciones: las tablas locales antiguas `documentos` y `fragmentos_documento` se eliminaron; Compose inicializa las tablas desde `backend/migrations/` solo en volúmenes nuevos.
- [ ] Completar la separación hexagonal: Domain sin dependencias de infraestructura; Application define casos de uso y puertos; REST, MCP y adaptadores externos invocan esos casos de uso.

## 2. Identidad y primer acceso

- [x] Adaptar los modelos de usuarios y sesiones al esquema aprobado sin perder cuentas existentes; preparar y probar la migración en una base aislada.
- [x] Importar de forma repetible las cuatro cuentas ERP desde `data_usuarios/usuarios.json` validándolas por API, añadir la cuenta administrativa local `E-05` y no restablecer contraseñas existentes. Las cinco cuentas de demo se han creado en la base local.
- [x] Aplicar la contraseña inicial común de demo sin guardarla en claro. En el primer acceso exigir cambio de contraseña antes de permitir operaciones ordinarias, sin reglas adicionales de longitud o complejidad.
- [x] Organizar login, consulta del actor, cambio de contraseña y logout mediante casos de uso y puertos; conservar sesiones de 45 minutos, revocación y comprobación de cuenta activa.
- [ ] Probar credenciales inválidas, sesión caducada o revocada, primer acceso, repetición de importación y ERP indisponible.

## 3. Documentos y modelos

- [x] Definir modelos y migraciones para `documentos` y `fragmentos_rag`; el diseño inicial guarda el vector, `modelo_embedding` y `version_pipeline` en cada fragmento, sin `indices_rag`. El esquema se ha creado en la base local inicialmente vacía.
- [x] Concretar y modelar la persistencia de contratos extraídos y conversaciones, incluyendo referencias documentales, clasificación y acceso restringido.
- [x] Crear una única operación autenticada de subida de PDF de contrato o política, autorizada solo para la cuenta designada del responsable de compras. El tipo y la identidad declarados por el cliente no conceden permisos.
- [x] Guardar los originales en `data/contratos/` y `data/politicas/`, con ruta controlada y hash; conservar sin modificar los archivos originales del kit.
- [x] Aplicar unicidad por contenido: una segunda carga del mismo SHA-256 devuelve `422` sin crear otro registro ni otra copia física, aunque cambien nombre o tipo.
- [x] Eliminar documentos del catálogo para el responsable y retirar el registro y las copias físicas controladas asociadas al hash.
- [x] No mostrar registros huérfanos cuando falta la copia física y permitir limpiar su metadata desde `DELETE`.
- [ ] Validar formato real, límites acordados y fallos de extracción; completar estados y recuperación sin resultados parciales visibles.
- [x] Extraer de contratos proveedor, CIF, objeto, importe anual sin IVA, fechas de inicio y fin, renovación automática y penalizaciones; conservar evidencia y marcar campos inciertos para revisión.

## 4. RAG, respuestas y MCP

- [x] Separar los puertos de extracción, embeddings, almacenamiento y recuperación; mover modelo, dimensión y versión de pipeline a configuración fuera de Application.
- [x] Adaptar PostgreSQL/pgvector al modelo elegido y comprobar compatibilidad de dimensiones; reindexar de forma coherente cuando cambie el modelo o pipeline.
- [x] Aplicar permisos antes de recuperar fragmentos y antes de enviar contexto al LLM; responder con referencias o abstenerse si no hay evidencia autorizada.
- [x] Conectar la consulta autenticada con Anthropic y guardar pregunta, respuesta, fuentes consultadas y correo del actor. La política de acceso y retención sigue pendiente.
- [x] Registrar por actor el uso observado de Anthropic en `uso_llm` y exponer el resumen propio o el desglose global del responsable en el dashboard.
- [x] Exponer el historial del asistente filtrado por el `empleado_id` de la sesión y conectarlo a la vista frontend.
- [x] Preparar el adaptador Anthropic de respuestas y un extractor contractual determinista sin dependencia externa; exponer la extracción por REST y persistirla pendiente de revisión.
- [ ] Mantener MCP bloqueado hasta disponer de identidad y autorización; después conectar sus herramientas a los mismos casos de uso que REST y verificar paridad.

## 4.1 Solicitudes de compra ERP

- [x] Cargar solicitudes desde el ERP mediante REST autenticado con `X-API-Key`, con reintentos solo para lecturas y tratamiento explícito de mutaciones ambiguas.
- [x] Exponer listado, detalle, alta y decisión de solicitudes bajo `/api/v1/solicitudes`, reutilizando casos de uso de Application y el contexto autenticado.
- [x] Aplicar acumulación de 30 días naturales, exclusión de rechazadas, cálculo determinista de aprobaciones y orden comprador → legal.
- [x] Proteger altas y decisiones con `Idempotency-Key` y reconciliación por lectura cuando el resultado de una mutación no sea observable.
- [x] Cubrir reglas de dominio, casos de uso, adaptador HTTP y contratos REST con pruebas automatizadas.

## 5. Validación y puesta en marcha

- [ ] Ejecutar pruebas de reglas, autenticación, permisos, carga de PDF, duplicados, reindexación, referencias y contenido no confiable.
- [x] Cubrir tokens observados, abstención sin llamada, errores del proveedor y alcance por rol del dashboard con pruebas unitarias y HTTP.
- [x] Verificar migración, persistencia y recuperación contra PostgreSQL con pgvector en una transacción aislada y revertida; se ha probado además el modelo de embeddings con un PDF real.
- [ ] Documentar configuración, instalación y arranque reproducibles, sin credenciales reales; validar las dependencias y el bloqueo para la plataforma de destino.
- [ ] Registrar resultados y limitaciones, y actualizar el estado de las tareas y criterios SDD correspondientes.

## Decisiones que faltan

- Impedir que la cuenta local `E-05` realice operaciones que requieran un empleado ERP hasta que exista una vinculación válida; el alta de solicitudes ya devuelve `403`.
- Modelo Anthropic, tratamiento de datos, límites de archivos y política de retención del historial.
- Forma definitiva de las tablas adicionales y de las migraciones compatibles con el esquema existente.
