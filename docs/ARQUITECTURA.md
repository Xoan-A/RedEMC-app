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

Se mantiene un servicio PHP/Apache para la pagina, assets y API, con MySQL en un servicio separado. Para esta prueba, paginacion SQL, indices, restricciones UNIQUE y responsabilidades separadas aportan una base de crecimiento proporcionada. No hay mediciones que justifiquen escalar o desplegar los assets de forma independiente. Separarlos ahora anadiria proxy, configuracion y cambios en el token inicial y las reglas compartidas, sin una mejora de capacidad demostrada.

Esta decision equilibra escalabilidad, prolijidad, eficiencia y seguridad. Permite replicar el servicio completo en el futuro, una vez compartidas las sesiones y comprobado el balanceo segun el procedimiento de esta guia. No acredita una capacidad de carga concreta. Revisar la separacion si aparecen despliegues independientes, varios clientes de API o necesidades de recursos diferentes entre frontend y backend.

## Responsabilidades y patrones

- **PersonValidator:** valida/normaliza las entradas y produce PersonData, un objeto inmutable. Usa reglas compartidas con JS; el servidor siempre valida.
- **PersonRepository:** encapsula SQL parametrizado, serialización y paginado. Implementa PersonStore.
- **PersonService:** coordina validación, duplicados y persistencia. Recibe validador y contrato del repositorio por constructor: inyección de dependencias sin contenedor.
- **PersonController:** traduce el contrato HTTP a operaciones de aplicación y errores de campo.
- **Http y Csrf:** concentran respuestas/cabeceras y verificación de sesión/origen.
- **Config/Database:** leen entorno y construyen la conexión PDO en el punto de composición de cada endpoint.

Se aplican separación de responsabilidades, dependencias explícitas y un Repository acotado. La interfaz PersonStore evita que el servicio dependa del detalle PDO. No se agregan capas CRUD genéricas, factorías, ORM ni microservicios para dos operaciones. Los patrones se usan donde clarifican una responsabilidad.

Se usa declare(strict_types=1), propiedades inmutables para configuración/datos y nombres que expresan intención. Bootstrap aporta grid/controles; CSS propio define la apariencia. JavaScript separa reglas puras de validación y estado/renderizado de la página.

people-view.js concentra DOM, tarjetas, paginación y foco del listado; app.js mantiene estado y coordinación Ajax/formulario/polling. La vista recibe el estado explícito; app conserva la autoridad sobre solicitudes y sus guardas de concurrencia. GET y POST tienen funciones separadas para inicio/resultado/finalización, con destino de foco local al envío. validation.js y PersonValidator delegan las reglas con varias ramas a helpers de nombre/email; PersonController separa GET y POST. Las [reglas de revisión de funciones](REVISION_FUNCIONES.md) guían futuras modificaciones. No se añaden dependencias ni capas genéricas.

## Integridad y eficiencia

- UNIQUE sobre email completo con ascii_general_ci impone unicidad sin mayúsculas.
- Teléfono opcional se guarda como NULL; un UNIQUE nullable permite varios ausentes.
- Consulta previa da mensajes de ambos campos; MySQL 1062 resuelve carreras que la consulta previa no puede evitar.
- Cada listado trae hasta 8 filas, ordenadas por created_at DESC, id DESC, con índice compuesto.
- COUNT y SELECT son consultas separadas: no se promete snapshot frente a escrituras simultáneas. OFFSET es suficiente para la escala de esta prueba; paginación por cursor se evaluaría con volumen/mediciones reales.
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

El límite protege disponibilidad y consumo bajo exceso; no aumenta capacidad de procesamiento ni sustituye protección de infraestructura frente a ataques distribuidos. No se añaden Redis ni brokers. app-test usa cuotas altas para la regresión y app-rate-test cuotas pequeñas reales para comprobar HTTP/concurrencia. La expiración se verifica con tiempo inyectado en pruebas MySQL, sin esperas de un minuto.

No se añade una cola: validar e insertar un registro es una operación corta y el 201 confirma persistencia. RabbitMQ exigiría broker, workers, reintentos, idempotencia y estados pendientes para un alta diferida. Una cola tendría sentido ante tareas de fondo reales, como importaciones o notificaciones, si se ampliara el alcance.

## Escalabilidad futura con multiples copias

La configuracion inicial usa una copia de PHP/Apache. Si las mediciones justifican escalar, se pueden poner dos o mas copias detras de un load balancer y conservar MySQL compartida. El proceso requiere estos cambios:

1. Medir latencia, errores, CPU/RAM y conexiones/consultas MySQL para identificar si el limite esta en PHP o en la base. No asumir que dos copias duplican la capacidad.
2. Reemplazar las sesiones locales usadas por Csrf por un almacenamiento compartido, con un manejador probado de MySQL o Redis. Resolver expiracion, limpieza y concurrencia; conservar cookies seguras y validacion de tokens. El formulario servido por A debe poder enviarse a B sin perder la sesion.
3. Incorporar un load balancer con un unico origen HTTPS y healthcheck de cada copia. En Compose, eliminar el mapeo fijo del puerto del host en las replicas y publicar solo el balanceador. En hosting, usar su balanceo de replicas si esta disponible.
4. Configurar la misma imagen, APP_URL, base de datos y politica de cuotas en todas las copias. Mantener datos fuera del disco local; aplicar las migraciones como paso controlado, no en cada arranque.
5. Revisar la IP recibida detras del proxy y configurar explicitamente su confianza antes de interpretar cuotas por cliente. El limiter MySQL puede compartir contadores entre copias si la clave de cliente y APP_URL son coherentes; no confiar en cabeceras reenviadas arbitrarias.
6. Ajustar procesos/conexiones de PHP y recursos de MySQL al conjunto de replicas. Evitar saturar la DB con mas conexiones, polling o escrituras de contadores. Mantener el alta sincrona: confirmar solo despues de persistir.
7. Probar con el balanceador real: token creado en A y usado en B, duplicados simultaneos, cuota compartida, caida/reinicio de una copia y visibilidad del alta. Comparar las mediciones con una sola copia antes de adoptar la configuracion.

Las sesiones deben compartirse sin depender de afinidad a una replica. Consultar las restricciones del proveedor sobre [balanceo y sticky sessions](https://docs.railway.com/deployments/scaling) y [volumenes con replicas](https://docs.railway.com/volumes/reference). Dos backends no dan por si solos alta disponibilidad de MySQL ni tolerancia a la caida del host si comparten maquina. Esta ampliacion es una posibilidad futura; no esta implementada.
