# Arquitectura y criterios de implementación

## Estructura y raíz pública

Apache configura DocumentRoot en public/, nunca en la raíz del repositorio. public/index.php entrega la página; public/api/people.php, csrf.php y health.php son puntos de entrada HTTP. public/assets/ contiene los recursos que descarga el navegador. src/, database/, bin/, pruebas y configuración del proyecto quedan fuera de esa raíz.

Mantener puntos de entrada PHP dentro de public/ es correcto: deben ser accesibles por HTTP para ejecutar la API, mientras las clases reutilizables permanecen en src/. Los scripts públicos cargan bootstrap, componen dependencias y delegan las operaciones; no contienen el SQL ni las reglas de validación. Los secretos se obtienen del entorno. Estar fuera de DocumentRoot impide el acceso directo por URL con esta configuración; no sustituye los demás controles de seguridad.

La separación coincide con la [raíz pública documentada por Symfony](https://symfony.com/doc/current/setup/web_server_configuration.html). El [front controller descrito por Slim](https://www.slimframework.com/docs/v4/start/web-servers.html) centraliza solicitudes en un único index.php y resulta útil cuando crecen rutas y controles comunes. Para los tres endpoints actuales se mantienen entradas explícitas y URLs existentes: no se añade un router ni se presenta esta decisión como una exigencia universal.

~~~text
src/
├── Controller/  PersonController
├── Service/     PersonService
├── Repository/  PersonStore, PersonRepository
├── Validation/  PersonValidator
├── Data/        PersonData
├── Exception/   ValidationException, ConflictException
├── Security/    Csrf, RateLimiter, RateLimitPolicy
├── Config.php
├── Database.php
├── Http.php
└── bootstrap.php
~~~

Cada subcarpeta corresponde a su namespace: RedEMC\Repository\PersonRepository se carga desde src/Repository/PersonRepository.php. La configuración RedEMC\ → src/ de Composer y el cargador local ya permiten esa correspondencia según [PSR-4](https://www.php-fig.org/psr/psr-4/); no requieren aliases ni clases puente. Se actualizan imports en endpoints y pruebas. PersonValidator resuelve las reglas compartidas desde la raíz del proyecto, ajustando la profundidad de su nueva ubicación.

Las carpetas organizan responsabilidades existentes, sin añadir capas ni cambiar comportamiento. No se introduce Domain: esta aplicación tiene dos operaciones y un DTO inmutable, sin un modelo de negocio complejo que justifique esa división. Config, Database y Http permanecen en la raíz de src/ como utilidades compartidas pequeñas. PersonStore se agrupa con su implementación en Repository/; el servicio sigue dependiendo de la interfaz, no de PDO.

## Despliegue conjunto de frontend y API

La página, assets y API comparten un servicio PHP/Apache; MySQL está separado. Las responsabilidades están divididas en código, aunque se despliegan juntas. Mantener el mismo origen simplifica sesión, CSRF y configuración. Separar contenedores no aumenta por sí solo la capacidad de procesamiento ni mejora el cumplimiento de esta prueba.

La [carga local acotada](CARGA_LOCAL.md) completó 448 lecturas y 20 altas sin errores, con p95 de 24,85 ms en la etapa de diez clientes y 36,93 ms en las altas. Se verificó la persistencia de los 20 registros. Hubo una lectura de 1321,22 ms; el informe conserva ese máximo y los límites del muestreo. Esta evidencia no mide saturación ni compara despliegues separados, pero tampoco aporta un motivo para añadir esa complejidad al alcance actual.

Se conserva una réplica, paginación SQL, índices y restricciones UNIQUE. El resultado representa esta carga y este entorno local; no garantiza una capacidad concreta en Railway.

## Responsabilidades y patrones

- **PersonValidator:** valida/normaliza las entradas y produce PersonData, un objeto inmutable. Usa reglas compartidas con JS; el servidor siempre valida.
- **PersonRepository:** encapsula SQL parametrizado, serialización y paginado. Implementa PersonStore.
- **PersonService:** coordina validación, duplicados y persistencia. Recibe validador y contrato del repositorio por constructor: inyección de dependencias sin contenedor.
- **PersonController:** traduce el contrato HTTP a operaciones de aplicación y errores de campo.
- **Http y Csrf:** concentran respuestas/cabeceras y verificación de sesión/origen.
- **Config/Database:** leen entorno y construyen la conexión PDO en el punto de composición de cada endpoint.

Se aplican separación de responsabilidades, dependencias explícitas y un Repository acotado. La interfaz PersonStore evita que el servicio dependa del detalle PDO. No se agregan capas CRUD genéricas, factorías, ORM ni microservicios para dos operaciones. Los patrones se usan donde clarifican una responsabilidad.

Se usa declare(strict_types=1), propiedades inmutables para configuración/datos y nombres que expresan intención. Bootstrap aporta grid/controles; CSS propio define la apariencia. JavaScript separa reglas puras de validación y estado/renderizado de la página.

people-view.js concentra DOM, tarjetas, paginación y foco del listado; app.js mantiene estado y coordinación Ajax/formulario/polling. La vista recibe el estado explícito; app conserva la autoridad sobre solicitudes y sus guardas de concurrencia. GET y POST tienen funciones separadas para inicio/resultado/finalización, con destino de foco local al envío. validation.js y PersonValidator delegan las reglas con varias ramas a helpers de nombre/email; PersonController separa GET y POST. Las [reglas de revisión de funciones](REVISION_FUNCIONES.md) guían el mantenimiento. No se añaden dependencias ni capas genéricas.

## Integridad y eficiencia

- UNIQUE sobre email completo con ascii_general_ci impone unicidad sin mayúsculas.
- Teléfono opcional se guarda como NULL; un UNIQUE nullable permite varios ausentes.
- Consulta previa da mensajes de ambos campos; MySQL 1062 resuelve carreras que la consulta previa no puede evitar.
- Cada listado trae hasta 8 filas, ordenadas por created_at DESC, id DESC, con índice compuesto.
- COUNT y SELECT son consultas separadas: no se promete snapshot frente a escrituras simultáneas. OFFSET mantiene simple la navegación por número de página; su costo crece con páginas profundas y no se midió sobre una tabla grande.
- No se agrega transacción a un INSERT único atómico.
- created_at se genera en DB, con conexión UTC. Se entrega ISO 8601 y se muestra fecha en America/Montevideo.
- IDs BIGINT se entregan como strings para evitar pérdida de precisión en JavaScript.

## Política de entradas

Nombre: NFC, trim de espacios U+0020 en extremos, letras/marcas Unicode y espacios interiores; hasta 120 caracteres. Se rechazan guiones, números, apóstrofes y saltos de línea.

Email: perfil ASCII, dot-atom antes de @, dominio con punto y sufijo alfabético de 2–63 caracteres; total hasta 254 y local-part hasta 64. Se admiten símbolos tradicionales como + y apóstrofe; no se recortan espacios, eliminan puntos ni +tags. EAI/IDN directo, local-parts entre comillas y dominios literales quedan fuera de este perfil. Es una limitación de alcance elegida, no una afirmación de que esos otros formatos sean inválidos universalmente.

Teléfono: exactamente 09 seguido de siete dígitos ASCII, sin trim ni transformación. Ausente/string vacío se guarda como NULL. null enviado explícitamente en JSON se rechaza como tipo incorrecto.

Las reglas residen en public/assets/validation-rules.json. PHP ancla con inicio/fin absolutos; JS exige que el match consuma toda la cadena. Los fixtures comunes prueban la equivalencia.

## Seguridad

PDO usa preparaciones nativas y valores enlazados; LIMIT/OFFSET son enteros. La credencial runtime solo lee/inserta contactos; UPDATE/DELETE se conceden únicamente sobre rate_limits para contar y limpiar vencimientos. Las migraciones CLI usan otra credencial.

Los datos se renderizan como texto, sin insertar HTML recibido. Se agregan CSP sin scripts inline, nosniff, Referrer-Policy y no-store. Apache sirve exclusivamente public/ y no lista directorios. Errores técnicos no exponen SQL, rutas o credenciales; los logs de aplicación registran tipo/código, no mensajes del driver con datos de contactos.

POST requiere token CSRF ligado a sesión y comprueba Origin cuando se envía. Las cookies son HttpOnly/SameSite=Lax y Secure si APP_URL es HTTPS. La URL se configura explícitamente: no se confía en cabeceras reenviadas arbitrarias. La sesión libera su bloqueo antes de operar con DB.

La entrada HTML por GET/HEAD redirige con 302 al host/puerto de APP_URL antes de crear la sesión si se abrió otro host. Así, el enlace local de Docker Desktop por 127.0.0.1 llega a localhost antes de mostrar el formulario. La URL de destino sale exclusivamente de configuración, nunca de Host o de una cabecera reenviada; el proxy del hosting debe preservar el Host público. Esta navegación inicial es distinta del envío: altas y listado siguen por Ajax, sin recargar el documento.

La API conserva el control estricto de Origin. Devuelve origin_mismatch con la dirección correcta cuando no coincide, y csrf_failed para un token ausente/vencido. La UI solo renueva sesión para csrf_failed; un rechazo de origen conserva los campos y muestra la dirección configurada, sin entrar en un ciclo de renovación ni reenviar el POST.

Se limitan cuerpo a 8 KiB, tipos y longitudes. Los secretos quedan en entorno y fuera del contexto de build/Git. Apache devuelve para la API un único JSON 413 estático con código payload_too_large y cabeceras no-store/nosniff. La lectura acotada de PHP conserva el mismo límite. Se evita que mod_php continúe y concatene otra respuesta después del documento de Apache.

La UI muestra el rechazo 413 sin reintentar el POST ni tratarlo como guardado incierto; conserva todos los valores. También tolera un 413 HTML de un proxy externo, que no está bajo control de la app. Uniformar este contrato mejora la mantenibilidad e integración con clientes; no añade capacidad de carga. El uso del documento estático evita ejecutar PHP de forma anidada desde un filtro del cuerpo, un comportamiento problemático [registrado por PHP](https://bugs.php.net/bug.php?id=69322).

La demo tiene una réplica. Incluye rate limiting por dirección de conexión y método, con contadores compartidos en MySQL. No incluye autenticación ni idempotencia persistida. Un timeout posterior a un INSERT deja un resultado incierto; se conserva el formulario y se ofrece comprobar el listado.

## Interfaz y accesibilidad

Maquetado con DIVs y elementos semánticos de formulario, sin tablas. Labels visibles, mensajes asociados por aria-describedby, aria-invalid y estado anunciado. Navegación con botones nativos y foco visible; el teléfono opcional está marcado.

El alta confirmada aparece arriba aun desde otra página; se invalidan respuestas anteriores y se vuelve a página 1. Una falla de listado posterior no oculta el alta confirmada ni propone guardarla otra vez. Se mantienen como máximo 8 tarjetas.

Después de un alta se enfoca la nueva primera tarjeta, identificada por el nombre y con tabindex=-1 para no agregar pasos a la navegación con Tab. Al reemplazar el listado se restaura ese foco sin volver a desplazar la página, únicamente si seguía allí: si la persona volvió al formulario, no se le roba el foco. Ante errores por campo se habilitan primero los inputs y después se enfoca el primer campo inválido, conservando los valores.

Después de un error se revisa únicamente el feedback del campo editado, usando las reglas locales compartidas, sin requests ni cambios de foco. Mientras haya un error visible se actualiza al escribir; después de corregirlo se vuelve a comprobar al salir del campo, evitando errores nuevos en cada tecla. No se anticipan errores en campos aún no rechazados. El resumen de validación se retira cuando no quedan errores visibles; los avisos de red/sesión se conservan.

Un rechazo del servidor permanece asociado al valor enviado, normalizado con las mismas reglas del formulario. En email se compara sin distinguir mayúsculas. Cambiar a otro dato retira el rechazo obsoleto, pero no confirma que el nuevo sea único; el siguiente POST vuelve a comprobarlo en PHP/MySQL. Si se vuelve al dato rechazado, el mensaje se restaura al salir del campo.

Estados de carga, vacío, error y guardado son distintos. La nueva tarjeta se destaca brevemente, con prefers-reduced-motion respetado. Los tests incluyen 320–1280 px, texto al 200%, email largo y teclado.

La recuperación de las reglas del formulario tiene un botón propio, visible solo si falla su carga. No comparte el estado de reintento del listado: paginar o refrescar no puede ocultar la recuperación del formulario. Se evita repetir una descarga en curso y se conservan los valores. Al recuperarse, el foco vuelve al nombre solo si seguía en ese botón.

Los avisos son mensajes dentro de la pagina, no modales. Se conserva el exito hasta el siguiente envio; los errores permanecen hasta corregir o reintentar, segun su causa. No se agregan temporizadores de cierre: leer el resultado no debe exigir rapidez ni perder instrucciones. El destaque del alta es transitorio porque el registro y su confirmacion siguen disponibles. Foco, hover y estado de guardado aportan feedback suficiente; nuevos efectos deben comunicar un estado concreto, respetar movimiento reducido y evitar desplazar el contenido.

Esta politica aplica los criterios de [mensajes de estado](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) y [tiempo suficiente](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html); no se interpreta como una prohibicion universal de notificaciones temporales.

La revisión automatizada usa axe durante Playwright para comprobar reglas WCAG A/AA aplicables en estados inicial, de error y de éxito, además de teclado, móvil y texto ampliado. El enlace de salto tiene tabindex=0 para entrar en el orden natural incluso en el modo de WebKit que omite enlaces. Apunta a un main con tabindex=-1 para recibir foco sin añadir otro paso al recorrido normal de Tab. Axe es una dependencia de desarrollo y no añade scripts ni requests a la app publicada. No sustituye una revisión con lector de pantalla ni certifica conformidad completa.

## Actualización automática y capacidad

El listado se consulta al cargar la página, paginar, reintentar un fallo y después de un alta; una falla de resultado incierto también permite verificarlo mediante GET. Además se actualiza al volver a una pestaña/ventana activa y cada 30 segundos activos. Activa significa documento visible y document.hasFocus() verdadero. visibilitychange y focus/blur se unifican para evitar consultas duplicadas. Al ocultar o desenfocar se cancela el temporizador; al regresar se consulta una vez y comienza un ciclo nuevo, sin recuperar intervalos perdidos.

Se implementa polling periódico, no long polling: cada GET termina y se programa el siguiente después de completarlo. No se inicia una consulta automática durante otro GET o un POST. Las actualizaciones conservan formulario, página, foco y desplazamiento; si la tarjeta enfocada sale de la página, se enfoca el título sin desplazar la vista. La restauración usa scroll instantáneo para evitar las animaciones de Bootstrap. El refresco automático respeta el orden real de la DB, sin mantener el alta propia fijada indefinidamente. No se añaden botones, BroadcastChannel, SSE ni WebSocket.

Ante fallas de listado la espera crece de 30 a 60/120/240 segundos, con máximo de 300. Se conserva el último listado confirmado. Un 429 respeta Retry-After incluso al regresar o usar el reintento del listado; después de un GET exitoso vuelve al intervalo de 30 segundos. Un POST 429 conserva los inputs, muestra cuánto esperar y nunca se reenvía automáticamente.

La fecha se guarda una sola vez como created_at DATETIME(6), en UTC, y la API devuelve su representación ISO 8601 completa. El elemento time conserva ese valor completo en datetime; el texto visible muestra día, mes, año y hora/minutos de Uruguay en formato de 24 horas. Intl.DateTimeFormat fija America/Montevideo independientemente de la zona del navegador. El texto puede ocupar varias líneas en móvil o con letras ampliadas; no se añade otro campo almacenado.

El rate limiter permite por defecto 120 GET y 30 POST de people.php por ventana de 60 segundos, configurables mediante RATE_LIMIT_GET/POST entre 1 y 10000. Cada ventana comienza con la primera solicitud de ese cliente/método. La clave incluye APP_URL, método y REMOTE_ADDR normalizada; solo se almacena su SHA-256. No depende de cookies o sesiones. Se ignoran Forwarded/X-Forwarded-For no confiables; detrás de un proxy los clientes pueden compartir la dirección de conexión y, por tanto, la cuota. Verificar la identidad real y ajustar límites al desplegar antes de afirmar límites por usuario público.

RateLimitPolicy valida configuración y RateLimiter consume el contador compartido con un upsert InnoDB atómico. LAST_INSERT_ID devuelve el incremento de esta conexión, evitando decidir con un SELECT que haya visto incrementos ajenos. Los rechazos devuelven un único JSON 429, no-store y Retry-After en segundos. Una limpieza indexada elimina hasta 100 buckets vencidos por solicitud. Los permisos adicionales de UPDATE/DELETE se limitan a la tabla de contadores; contactos conserva SELECT/INSERT. GET/POST people.php están limitados; healthcheck y renovación CSRF quedan excluidos. Una falla de MySQL impide continuar y conserva el contrato 503.

El almacenamiento compartido permite que distintos procesos PHP consuman la misma cuota y evita que reiniciar un proceso borre su contador. No se conserva un historial de solicitudes: solo clave, cantidad y vencimiento. Usar MySQL es una eleccion proporcionada porque ya es una dependencia obligatoria y evita mantener otro servicio; no es un requisito universal del rate limiting. Cada solicitud admitida agrega una limpieza acotada y un upsert, por lo que tambien consume recursos de la base. Si las mediciones muestran contencion o un volumen mayor, evaluar un almacenamiento dedicado como Redis con operaciones atomicas y expiracion, o controles del proxy. Referencias: [almacenamiento configurable del rate limiter en Laravel](https://laravel.com/docs/13.x/rate-limiting) y [contadores y expiracion en Redis](https://redis.io/docs/latest/develop/use-cases/rate-limiter/).

El límite protege disponibilidad y consumo bajo exceso; no aumenta capacidad de procesamiento ni sustituye protección de infraestructura frente a ataques distribuidos. La comprobacion actual necesita abrir conexion a MySQL, por lo que no protege a la base de todo el trabajo previo al rechazo. No se añaden Redis ni brokers. app-test usa cuotas altas para la regresión y app-rate-test cuotas pequeñas reales para comprobar HTTP/concurrencia. La expiración se verifica con tiempo inyectado en pruebas MySQL, sin esperas de un minuto.

No se añade una cola: validar e insertar un registro es una operación corta y el 201 confirma persistencia. RabbitMQ exigiría broker, workers, reintentos, idempotencia y estados intermedios para un alta diferida. No hay tareas de fondo en el alcance implementado.

## Alcance del escalado

La configuración desplegada tiene una réplica y sesiones PHP en archivos locales. No ofrece balanceador ni sesiones compartidas: aumentar réplicas sin cambiar ese almacenamiento puede romper la validación CSRF al alternar contenedores.

Para operar con varias copias se requiere compartir sesiones, mantener imagen/APP_URL/base/política de cuotas coherentes y publicar un único origen mediante un balanceador con healthchecks. También debe definirse la confianza del proxy para la identidad del limiter y dimensionar las conexiones MySQL del conjunto. La validación debe alternar token entre copias, comprobar cuota/duplicados compartidos y simular la pérdida de una réplica. Es una restricción de la arquitectura actual, no un trabajo comprometido para esta entrega.

Redis es una alternativa para sesiones y contadores si las mediciones justifican mantener otro servicio. El limiter actual ya comparte contadores en MySQL; la sesión es el estado local que impide replicar directamente.

Dos copias de PHP no hacen redundante MySQL. Referencias operativas: [balanceo y sesiones en Railway](https://docs.railway.com/deployments/scaling) y [restricciones de volúmenes](https://docs.railway.com/volumes/reference).
