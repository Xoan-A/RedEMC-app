# Estado de requerimientos

Referencia: consigna recibida y planificación externa. Esta matriz permite revisar el proyecto sin depender de los documentos fuera de Git.

## Obligatorios

| ID | Resultado | Implementación/evidencia |
| --- | --- | --- |
| O-01 | Implementado. | HTML/CSS/Bootstrap/jQuery/PHP; MySQL real. Assets con licencias y hashes. |
| O-02 | Implementado y probado. | Formulario nombre/email/teléfono opcional, labels y acción de alta. |
| O-03 | Implementado y probado. | Regex Unicode para nombre, NFC, vacío/espacios y límites. |
| O-04 | Implementado y probado dentro del perfil elegido. | Regex de email ASCII, fixtures comunes PHP/JS. EAI/IDN directo fuera de alcance por decisión del usuario. |
| O-05 | Implementado y probado. | UNIQUE case-insensitive y errores de email; concurrencia/sesiones distintas. |
| O-06 | Implementado y probado. | Regex de 9 dígitos ASCII con 09 y sin saneamiento que acepte formatos prohibidos. |
| O-07 | Implementado y probado. | UNIQUE de teléfono informado; NULL para ausencia. |
| O-08 | Implementado y probado. | Errores por campo que se actualizan al corregir; inputs habilitados antes de enfocar el primer inválido; valores conservados. |
| O-09 | Implementado y probado. | POST JSON por Ajax, INSERT PDO y fecha de DB. |
| O-10 | Implementado y probado. | Alta confirmada primera desde cualquier página y enfocada; protección ante GET tardío. |
| O-11 | Implementado y probado. | Listado SQL real y persistencia tras recarga/reinicio. |
| O-12 | Implementado y probado. | Paginación SQL/Ajax de hasta 8, pruebas 17 filas y navegación sin recarga. |
| O-13 | Implementado y probado. | DIVs para layout/listado; sin tablas; formulario semántico. |
| O-14 | Implementado y probado. | 320–1280 px, email largo y texto al 200%. |
| O-15 | Tres motores automatizados y revision responsive informada. | Chromium/Firefox/WebKit pasaron localmente y en CI. El usuario informo pruebas manuales; no se atribuyen Safari real ni Android fisico sin confirmacion. |
| O-16 | Controles y criterios implementados con pruebas concretas. | Separación de responsabilidades, repositorio/servicio, índices, PDO, privilegios, CSRF, CSP, límites y secretos externos. No equivale a auditoría exhaustiva. |
| O-17 | Publicado y accesible. | Repositorio publico Xoan-A/RedEMC-app; PR inicial integrado en main y CI de main correcto. |
| O-18 | Publicada y funcionamiento confirmado por el usuario. | Aplicacion y MySQL en Railway; dominio HTTPS y healthcheck verificados. El usuario confirmo funcionamiento tras retirar el TCP Proxy publico de MySQL. La persistencia tras reiniciar PHP se comprobo en local; no se atribuye esa prueba al servicio publico. |
| O-19 | Implementado y probado. | database/schema.sql en repo, verificado sobre una base nueva. |
| O-20 | README con procedimiento reproducible. | Incluye dominio, Dockerfile, inicializacion SQL, variables de MySQL/PHP, red privada y verificaciones. |
| O-21 | Archivo incluido. | PROCESO_IA.md con herramientas/prompts/corrección y aprendizaje técnico reales. |
| O-22 | Alta publica confirmada por el usuario. | Lecturas publicas de formulario y healthcheck devuelven 200; archivos privados probados devuelven 403/404. La comprobacion de escritura publica fue realizada por el usuario, no por la auditoria de lectura. |
| O-23 | Accion externa al codigo. | La consigna exige enviar ambos enlaces por LinkedIn antes del deadline indicado por quien evalua. No hay evidencia de ese envio en este repositorio. |

## Base técnica

| ID | Resultado |
| --- | --- |
| B-01 | Reglas/fixtures compartidos, validación JS y autoridad PHP, probado. |
| B-02 | UNIQUE/NULL y concurrencia MySQL, probado. |
| B-03 | Email ASCII y collation explícita case-insensitive, probado. |
| B-04 | PDO nativo, parámetros y SELECT/INSERT para contactos. UPDATE/DELETE solo en rate_limits; operaciones sobre contactos rechazadas comprobadas. |
| B-05 | Renderizado como texto y escape PHP, pruebas de entrada maliciosa y salida segura. |
| B-06 | Entorno externo, .gitignore/.dockerignore y public/ como raíz; archivos privados inaccesibles. |
| B-07 | JSON/estados/captura de errores y logs sin PII; 413 de Apache uniforme en JSON, incluso con transferencia chunked; la UI conserva tolerancia a HTML externo. |
| B-08 | Orden/índice y máximo 8 en SQL, comprobado. |
| B-09 | Bloqueo de envío, conservación y sin reintento automático de POST, probado. |
| B-10 | CSRF de sesión, mismo origen y GET sin efectos, probado por HTTP/UI. |
| B-11 | Dominio HTTPS, cookie Secure/HttpOnly/SameSite=Lax, CSP, nosniff y no-store del listado comprobados publicamente. La identidad usada es REMOTE_ADDR; no se acredita una cuota por IP publica individual detras del proxy. |
| B-12 | Suites PHP/MySQL, fixtures JS, HTTP/concurrencia y navegadores, verificadas localmente y en CI. Incluyen cuotas concurrentes, expiracion, inicializacion nueva y polling activo. Los reportes del commit correspondiente son la evidencia, no un conteo historico. Carga local acotada ejecutada; resultados y limites en CARGA_LOCAL.md. |

## Extras de valor

| ID | Resultado |
| --- | --- |
| V-01 | Diseño propio de inputs, tipografía, espacios, estados y responsive; capturas inspeccionadas. |
| V-02 | Labels, aria-describedby/invalid/live, foco/teclado y movimiento reducido. Foco de alta conservado sin robarlo, enlace de salto y revisión axe en estados inicial/error/éxito, móvil y texto al 200%. |
| V-03 | Estados y reintento de GET; consulta al regresar y cada 30 segundos activos, sin superposición, con pausa, backoff y Retry-After. Formulario/página/foco/desplazamiento conservados. |
| V-04 | Mensaje de éxito y destaque breve de tarjeta, respetando movimiento reducido. |
| V-05 | Workflow ejecutado correctamente en GitHub para develop/PR y main del merge inicial. Cada ejecucion acredita su commit, no los cambios locales posteriores. |
| V-06 | Decisiones, criterios de mantenimiento y evidencia en docs/; README con arranque y despliegue centralizados. |
| V-07 | Healthcheck con conectividad/tabla y sin datos personales, probado. |
| V-08 | Rate limiter MySQL por cliente de conexión y método: 120 GET/30 POST por ventana de 60 s por defecto. Cuotas configurables, contador atómico, expiración, 429/Retry-After y pruebas de concurrencia/sesiones distintas. La cuota puede compartirse entre clientes del proxy; no se presenta como límite por usuario. |

No se incorporaron login, CRUD adicional, búsqueda, exportación, verificación de buzón/SMS, EAI/IDN directo, servicios externos ni seguimiento de usuarios.

Ver [mantenimiento local](INSTALACION.md), [arquitectura](ARQUITECTURA.md), [verificación](VERIFICACION.md), [despliegue](../README.md#despliegue-en-railway) y [proceso IA](../PROCESO_IA.md).

## Limites de evidencia

Las pruebas automatizadas usan datos sinteticos y MySQL local aislado. WebKit no acredita Safari real, Axe no certifica WCAG completa y la carga local no representa Railway. El circuito publico fue confirmado por el usuario; no se inspeccionaron desde esta revision los permisos privados del usuario runtime ni la atribucion de IP del proxy.

Esta matriz describe el codigo y la evidencia disponible, no certifica la publicacion de cambios locales ni el envio por LinkedIn. La secuencia de cierre se conserva como regla en VERIFICACION.md, sin una lista de funciones por implementar.
