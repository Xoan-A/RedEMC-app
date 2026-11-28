# Estado de requerimientos

Referencia: consigna recibida y planificación externa. Esta matriz permite revisar el proyecto sin depender de los documentos fuera de Git.

## Obligatorios

| ID | Resultado | Implementación/evidencia |
| --- | --- | --- |
| O-01 | Implementado localmente. | HTML/CSS/Bootstrap/jQuery/PHP; MySQL real. Assets con licencias y hashes. |
| O-02 | Implementado y probado. | Formulario nombre/email/teléfono opcional, labels y acción de alta. |
| O-03 | Implementado y probado. | Regex Unicode para nombre, NFC, vacío/espacios y límites. |
| O-04 | Implementado y probado dentro del perfil elegido. | Regex de email ASCII, fixtures comunes PHP/JS. EAI/IDN directo fuera de alcance por decisión del usuario. |
| O-05 | Implementado y probado. | UNIQUE case-insensitive y errores de email; concurrencia/sesiones distintas. |
| O-06 | Implementado y probado. | Regex de 9 dígitos ASCII con 09 y sin saneamiento que acepte formatos prohibidos. |
| O-07 | Implementado y probado. | UNIQUE de teléfono informado; NULL para ausencia. |
| O-08 | Implementado y probado. | Errores por campo que se actualizan al corregir; inputs habilitados antes de enfocar el primer inválido; valores conservados. |
| O-09 | Implementado y probado localmente. | POST JSON por Ajax, INSERT PDO y fecha de DB. |
| O-10 | Implementado y probado. | Alta confirmada primera desde cualquier página y enfocada; protección ante GET tardío. |
| O-11 | Implementado y probado. | Listado SQL real y persistencia tras recarga/reinicio. |
| O-12 | Implementado y probado. | Paginación SQL/Ajax de hasta 8, pruebas 17 filas y navegación sin recarga. |
| O-13 | Implementado y probado. | DIVs para layout/listado; sin tablas; formulario semántico. |
| O-14 | Implementado y probado. | 320–1280 px, email largo y texto al 200%. |
| O-15 | Verificación local parcial de la matriz general. | Chromium/Firefox/WebKit pasaron; Safari real y dispositivos físicos pendientes. |
| O-16 | Controles y criterios implementados con pruebas concretas. | Separación de responsabilidades, repositorio/servicio, índices, PDO, privilegios, CSRF, CSP, límites y secretos externos. No equivale a auditoría exhaustiva. |
| O-17 | Diferido por el usuario. | Git local con main/develop; sin repo público ni remote. |
| O-18 | Diferido por el usuario. | Dockerfile/railway.json preparados; sin publicación. |
| O-19 | Implementado y probado. | database/schema.sql en repo, verificado sobre una base nueva. |
| O-20 | Diferido por instrucción expresa. | README mínimo intacto; preparación documentada en docs/DESPLIEGUE.md hasta autorizar completarlo. |
| O-21 | Archivo creado; revisión personal pendiente. | PROCESO_IA.md con herramientas/prompts/corrección y aprendizaje técnico reales. |
| O-22 | Pendiente de publicación. | Circuito probado localmente; falta repetir desde URL pública. |
| O-23 | Diferido por el usuario. | No se envió mensaje ni enlaces por LinkedIn; falta plazo confirmado. |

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
| B-11 | Límites, no-store y cookies/cabeceras configurados. HTTPS/Secure queda preparado según APP_URL; validación en dominio HTTPS pendiente. |
| B-12 | 112 aserciones PHP/MySQL, 49 casos JS, 17 pruebas HTTP reportadas y 96 escenarios de navegador. Incluye cuotas concurrentes, expiración, inicialización nueva y polling activo. |

## Extras de valor

| ID | Resultado |
| --- | --- |
| V-01 | Diseño propio de inputs, tipografía, espacios, estados y responsive; capturas inspeccionadas. |
| V-02 | Labels, aria-describedby/invalid/live, foco/teclado y movimiento reducido. Foco de alta conservado sin robarlo, enlace de salto y revisión axe en estados inicial/error/éxito, móvil y texto al 200%. |
| V-03 | Estados y reintento de GET; consulta al regresar y cada 30 segundos activos, sin superposición, con pausa, backoff y Retry-After. Formulario/página/foco/desplazamiento conservados. |
| V-04 | Mensaje de éxito y destaque breve de tarjeta, respetando movimiento reducido. |
| V-05 | Workflow de CI preparado con los comandos verificados localmente; ejecución en GitHub diferida. |
| V-06 | Decisiones y evidencia en docs/; incorporación al README diferida por instrucción del usuario. |
| V-07 | Healthcheck con conectividad/tabla y sin datos personales, probado. |
| V-08 | Rate limiter MySQL por cliente de conexión y método: 120 GET/30 POST por ventana de 60 s por defecto. Cuotas configurables, contador atómico, expiración, 429/Retry-After y pruebas de concurrencia/sesiones distintas. Identidad detrás del proxy público pendiente. |

No se incorporaron login, CRUD adicional, búsqueda, exportación, verificación de buzón/SMS, EAI/IDN directo, servicios externos ni seguimiento de usuarios.

Ver [instalación](INSTALACION.md), [arquitectura](ARQUITECTURA.md), [verificación](VERIFICACION.md), [preparación de despliegue](DESPLIEGUE.md) y [proceso IA](../PROCESO_IA.md).
