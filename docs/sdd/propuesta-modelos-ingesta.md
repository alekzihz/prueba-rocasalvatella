# Propuesta: documentos, asistente y persistencia

Estado: propuesta para revisión. No describe funcionalidades ya verificadas ni autoriza a modificar una base de datos existente.

## Objetivo

Permitir la carga autenticada de contratos y políticas mediante una única operación. Los PDF se conservan en el servidor bajo `backend/data/contratos/` y `backend/data/politicas/`; sus referencias y contenido indexado se almacenan en PostgreSQL con pgvector. Los documentos originales suministrados permanecen intactos. La cuenta `responsable@brezo.com` administra la carga y activa la indexación; la recuperación está sujeta a autorización del backend.

Para un contrato se propone extraer proveedor, CIF, objeto, importe anual sin IVA, fecha de inicio, fecha de fin, renovación automática y penalizaciones. Cada campo debe conservar su evidencia documental y página, admitir ausencia o ambigüedad y quedar pendiente de revisión cuando corresponda. El asistente puede resumir el documento, sin convertir sus conclusiones en decisiones de compra o legales.

## Modelo propuesto

| Tabla | Responsabilidad y campos principales |
|---|---|
| `usuarios` | Identidad, `empleado_id`, correo, hash de contraseña, rol y estado. El indicador `primer_acceso` exige cambiar la contraseña inicial antes de acceder a otras funciones. |
| `sesiones` | Usuario o empleado, hash de token, fecha de creación, expiración y revocación. |
| `documentos` | Tipo, nombre, hash, ruta controlada, actor, fecha y estados diferenciados de carga, extracción e indexación. |
| `fragmentos_rag` | Documento, página, posición, texto, clasificación, embedding, `modelo_embedding` y `version_pipeline`. No se necesita `indices_rag` en el diseño inicial; se mantienen únicamente fragmentos de versiones compatibles y la reindexación sustituye el conjunto de forma coherente. |
| `uso_llm` | Actor autenticado, conversación opcional, operación, proveedor/modelo, tokens observados, latencia, estado, error, coste estimado y correlación. No contiene prompts, respuestas, citas ni secretos; el responsable puede agregarlo por usuario. |

Para cubrir íntegramente los requisitos también se necesitan entidades persistentes para **extracción contractual con evidencias** y **preguntas, respuestas, citas y correo del usuario**. Se propone resolverlas con tablas adicionales (`contratos_extraidos` y `conversaciones`), con claves foráneas, datos y permisos propios. Su forma definitiva y la necesidad de otras tablas para versiones de índice o auditoría funcional de negocio quedan pendientes de revisión. La monitorización HTTP se emite como logs estructurados del proceso y no requiere una tabla. No se debe almacenar una respuesta sensible en un registro accesible a roles sin permiso.

Las capturas muestran `usuarios.id` numérico y `fragmentos_documento.documento_id` de texto. El código actual usa `usuarios.empleado_id` como clave y `fragmentos_rag` asociado a `indices_rag` por claves numéricas. El 1 de diciembre de 2026 se inspeccionó la base local configurada: `documentos` y `fragmentos_documento` estaban vacías y sin claves foráneas entrantes; ambas se eliminaron a petición del responsable. No se modificaron las demás tablas. Antes de crear las nuevas, inspeccionar las restricciones y los datos restantes y diseñar una migración compatible. `create_all()` no modifica tablas existentes.

## Flujos previstos

1. Importación demo repetible desde `backend/data_usuarios/usuarios.json`; conservar las cuatro cuentas ERP con su correo, empleado y rol; añadir la cuenta local `E-05`, `responsable@brezo.com`, rol `responsable`. La contraseña inicial común es solo para demo y se almacena únicamente como hash sin restablecer cuentas existentes. En el primer acceso se exige cambiarla, sin imponer reglas adicionales de longitud o complejidad. Hasta completar el cambio no se habilitan las operaciones ordinarias. La comprobación de empleados en ERP se aplica a las cuatro cuentas originales; `E-05` es una cuenta local administrativa y no representa a un empleado ERP.
2. Una operación de carga recibe el PDF y el tipo solicitado; el servidor autentica, autoriza, valida y determina una clasificación confiable. Solo la cuenta `responsable@brezo.com` administra la subida y activa la indexación. La selección de tipo por el cliente nunca concede acceso ni permite reclasificar contratos como políticas.
3. La extracción estructurada y la indexación RAG comparten el documento almacenado, pero tienen estados independientes. No hay indexación visible parcial; duplicados, fallos y reintentos se gestionan explícitamente.
4. Application usa puertos separados para extracción, embeddings, repositorio, archivos y generación de respuestas. El modelo, dimensión y versión se configuran fuera del núcleo. El adaptador local actual puede usar PyTorch; otra implementación puede prescindir de él. Si cambia el espacio vectorial, validar compatibilidad y reindexar; no mezclar vectores incompatibles.
5. Se selecciona Anthropic como proveedor LLM; el modelo y la API key se configuran por entorno. Una clave por sí sola no determina el modelo, coste ni condiciones de tratamiento de datos.
6. El servidor MCP y REST invocarán los mismos casos de uso y autorizadores. MCP permanecerá cerrado hasta contar con identidad autenticada y permisos definidos.
7. El historial guardará pregunta, respuesta, citas y correo asociado al actor autenticado. Cada llamada efectiva al proveedor guardará además su consumo en `uso_llm`; el usuario verá su resumen y `responsable` podrá ver el total y el desglose por usuario. Definir control de acceso, retención y borrado antes de su uso en producción.

## Casos críticos de aceptación

- **Confidencialidad:** los tres roles de negocio pueden buscar y consultar proveedor, objeto y vigencia en contratos y políticas mediante contenido autorizado. Un solicitante no recibe importes, tarifas ni penalizaciones en búsquedas, citas, resúmenes o historial; comprador, legal y la cuenta responsable sí pueden recibirlos conforme a su proyección. El filtrado se aplica antes de recuperar texto y antes de enviarlo al LLM.
- **Identidad y permisos:** no confiar en roles, correo o rutas suministrados por el cliente; cuentas inactivas y sesiones caducadas o revocadas no acceden. La identidad del administrador se determina en el servidor. La indexación corresponde a la cuenta designada y la recuperación se filtra por rol.
- **Extracción incierta:** PDFs escaneados, corruptos, cifrados o sin texto; campos ausentes, importes con IVA o periodos ambiguos, fechas contradictorias y renovación no indicada. No inventar valores: devolver evidencia o marcar pendiente.
- **Archivos hostiles:** comprobar formato real, límites de tamaño y páginas, procesamiento acotado y aislamiento; impedir rutas arbitrarias y nombres peligrosos.
- **Duplicados y fallos:** carga repetida o concurrente, caída de PostgreSQL, fallo de embeddings o archivo guardado sin registro. La reanudación no duplica documentos y los errores se muestran sin resultados parciales visibles.
- **Versiones de embeddings:** detectar modelo o dimensión incompatibles antes de consultar; registrar versiones y reindexar coherentemente.
- **Citas y respuestas:** si no hay evidencia autorizada suficiente, abstenerse; citar documento y página. El resumen no sustituye una revisión legal ni activa aprobaciones.
- **Exposición de datos:** limitar el contenido enviado a proveedores externos, no registrar API keys ni contraseñas y restringir acceso al historial.
- **Instrucciones maliciosas:** tratar texto de documentos y resultados como datos no confiables; una cláusula o texto recuperado no puede modificar permisos, reglas ni comportamiento del sistema.

## Decisiones pendientes

- La cuenta local responsable es la quinta y puede consultar información contractual reservada. Su ID no corresponde a un empleado ERP; cualquier operación que exija identidad ERP debe impedirse hasta contar con una vinculación válida.
- Si se aceptan las tablas adicionales y cómo migrar el esquema restante sin pérdida de datos.
- Modelo LLM, tratamiento de datos, límites operativos y retención del historial y de `uso_llm`.
- Límites de archivos, estrategia de ejecución aislada y tratamiento de documentos escaneados.
- Forma y pruebas de migración, con una base aislada antes de actuar sobre la existente.
