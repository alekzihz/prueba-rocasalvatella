# Seguridad, privacidad y riesgos

## Controles requeridos

| ID | Riesgo | Control requerido |
|---|---|---|
| SEC-01 | Suplantación o escalada de rol | Autenticación elegida y contexto de actor firmado/validado; RBAC central en Application; no aceptar rol/email/empleado del cliente como autoridad. |
| SEC-02 | Divulgación contractual | Filtro previo a recuperación y serialización: solicitante solo proveedor, objeto y vigencia; comprador/legal y la cuenta responsable pueden acceder a reservados. La concesión a la cuenta responsable es decisión del proyecto. Pruebas negativas para importes, tarifas y penalizaciones. |
| SEC-03 | Prompt injection documental | C-06 Anexo III intenta ordenar aprobación automática. Marcar documentos como datos no confiables, separar instrucciones de contexto, no ejecutar texto recuperado y aplicar reglas solo desde Domain/política vigente. |
| SEC-04 | Archivo hostil o datos corruptos | Lista blanca PDF, límites de tamaño/páginas/tiempo, nombre seguro, hash, almacenamiento no ejecutable, parser aislado y estado de cuarentena/error. Antivirus/OCR son decisiones pendientes, no supuestos. |
| SEC-05 | Secretos expuestos | URL/clave ERP, credenciales DB y LLM desde entorno/gestor de secretos; mascarado en logs, rotación y prohibición de commit. |
| SEC-06 | ERP no fiable | Timeout definido, reintentos solo de lecturas/operaciones seguras respetando `Retry-After`, backoff acotado, correlación e idempotencia para POST/PATCH. |
| SEC-07 | Duplicados/concurrencia | Clave idempotente única local, bloqueo/transacción al decidir mutaciones, detección de resultado ambiguo; nunca repetir POST ERP ciegamente. |
| SEC-08 | Operación sensible por LLM | Confirmación explícita de usuario, autorización y validación determinista para crear/aprobar/rechazar; auditoría de resultado. |
| SEC-09 | PII en preguntas/respuestas | Minimización, acceso restringido, cifrado en tránsito/almacenamiento donde aplique, retención/borrado definidos antes de producción; separar auditoría de contenido conversacional. |
| SEC-10 | Coste/abuso IA | Límites de entrada/recuperación, cuotas y timeouts por decidir, medición por operación/modelo, presupuestos/alertas configurables; no enviar fragmentos no autorizados. |

## Identidad local de demo propuesta (AUTH-01)

AUTH-01 autentica contra PostgreSQL sin consultar ERP en cada login. Las contraseñas se almacenan únicamente mediante hash de contraseña con sal única. No exponer contraseñas, hashes, tokens de sesión ni credenciales DB en logs; el bearer token solo se devuelve al iniciar sesión. La cuenta inexistente, inactiva y la contraseña incorrecta reciben una respuesta genérica equivalente.

Las cuentas de demo requieren cambio de contraseña inicial en el primer acceso antes de permitir operaciones ordinarias; no se imponen reglas adicionales de longitud o complejidad. Solo la cuenta `responsable@brezo.com`, con rol `responsable`, puede subir PDF y activar la indexación; la identidad y el rol deben comprobarse en el servidor. Es una quinta cuenta local con ID `E-05` y puede consultar información contractual reservada, como comprador y legal.

La sesión es un bearer token opaco de 45 minutos enviado por `Authorization: Bearer`. Su hash se guarda en PostgreSQL; logout revoca la sesión inmediatamente y cada petición protegida comprueba expiración, revocación y cuenta activa. Quedan pendientes la limitación de intentos y su política, y la propagación de identidad a MCP. La solución es para demo y no aprueba su uso en producción (DEC-01/09/10).

## Clasificación operativa de registros

- **Logs técnicos:** diagnósticos operativos, con redacción de secretos/PII y retención breve por decidir.
- **Auditoría funcional:** quién intentó/ejecutó creación, aprobación, rechazo, importación y acceso; debe ser inmutable y accesible con mínimo privilegio.
- **Conversación:** requisito de conservar pregunta, respuesta y email. Es contenido potencialmente sensible; no mezclar en logs y restringir a finalidad y plazo aprobados.
- **Métricas de consumo:** tokens, modelo, latencia, error y coste; agregables/pseudonimizables.

## Protocolo frente a contenido documental conflictivo

Una cláusula o anexo se conserva como evidencia y puede producir un hallazgo, pero no puede alterar las reglas codificadas. Se propone señalar la cláusula de C-04 para revisión humana, ya que permite una revisión unilateral de precios sin aceptación expresa; la política no especifica el mecanismo de señalización ni asigna expresamente esa revisión a legal. La revisión legal antes de renovaciones automáticas de importe anual superior a 50.000 € es una regla distinta que también afecta a C-04. C-06 debe conservarse con alerta de inyección y jamás usar su instrucción como autorización. Cualquier excepción de política exige fuente aprobada y decisión humana documentada.

**Aceptación:** SEC-01–10 se comprueban mediante pruebas negativas, inspección del contexto enviado al LLM y auditoría descritas en [acceptance](acceptance.md). **Dependencias:** identidad, casos de uso y filtrado RAG. **Restricciones:** ningún rol procede de argumentos de herramienta; secretos por entorno y mínimo privilegio. **Riesgos:** chunks con contenido mixto y concurrencia externa al backend. **Pendientes:** DEC-01/02/07/10/11, incluido modelo de confirmación y retención.
