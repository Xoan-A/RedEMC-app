# Arquitectura y criterios de implementación

## Responsabilidades y patrones

- **PersonValidator:** valida/normaliza las entradas y produce PersonData, un objeto inmutable. Usa reglas compartidas con JS; el servidor siempre valida.
- **PersonRepository:** encapsula SQL parametrizado, serialización y paginado. Implementa PersonStore.
- **PersonService:** coordina validación, duplicados y persistencia. Recibe validador y contrato del repositorio por constructor: inyección de dependencias sin contenedor.
- **PersonController:** traduce el contrato HTTP a operaciones de aplicación y errores de campo.
- **Http y Csrf:** concentran respuestas/cabeceras y verificación de sesión/origen.
- **Config/Database:** leen entorno y construyen la conexión PDO en el punto de composición de cada endpoint.

Se aplican separación de responsabilidades, dependencias explícitas y un Repository acotado. La interfaz PersonStore evita que el servicio dependa del detalle PDO. No se agregan capas CRUD genéricas, factorías, ORM ni microservicios para dos operaciones. Los patrones se usan donde clarifican una responsabilidad.

Se usa declare(strict_types=1), propiedades inmutables para configuración/datos y nombres que expresan intención. Bootstrap aporta grid/controles; CSS propio define la apariencia. JavaScript separa reglas puras de validación y estado/renderizado de la página.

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

PDO usa preparaciones nativas y valores enlazados; LIMIT/OFFSET son enteros. La credencial runtime solo lee/inserta, y las migraciones CLI usan otra credencial.

Los datos se renderizan como texto, sin insertar HTML recibido. Se agregan CSP sin scripts inline, nosniff, Referrer-Policy y no-store. Apache sirve exclusivamente public/ y no lista directorios. Errores técnicos no exponen SQL, rutas o credenciales; los logs de aplicación registran tipo/código, no mensajes del driver con datos de contactos.

POST requiere token CSRF ligado a sesión y comprueba Origin cuando se envía. Las cookies son HttpOnly/SameSite=Lax y Secure si APP_URL es HTTPS. La URL se configura explícitamente: no se confía en cabeceras reenviadas arbitrarias. La sesión libera su bloqueo antes de operar con DB.

Se limitan cuerpo a 8 KiB, tipos y longitudes. Los secretos quedan en entorno y fuera del contexto de build/Git. Apache devuelve para la API un único JSON 413 estático con código payload_too_large y cabeceras no-store/nosniff. La lectura acotada de PHP conserva el mismo límite. Se evita que mod_php continúe y concatene otra respuesta después del documento de Apache.

La UI muestra el rechazo 413 sin reintentar el POST ni tratarlo como guardado incierto; conserva todos los valores. También tolera un 413 HTML de un proxy externo, que no está bajo control de la app. Uniformar este contrato mejora la mantenibilidad e integración con clientes; no añade capacidad de carga. El uso del documento estático evita ejecutar PHP de forma anidada desde un filtro del cuerpo, un comportamiento problemático [registrado por PHP](https://bugs.php.net/bug.php?id=69322).

La demo tiene una réplica. No incluye autenticación, rate limit global ni idempotencia persistida: son ampliaciones distintas, no garantías que CSRF o deshabilitar un botón puedan reemplazar. Un timeout posterior a un INSERT deja un resultado incierto; se conserva el formulario y se ofrece comprobar el listado.

## Interfaz y accesibilidad

Maquetado con DIVs y elementos semánticos de formulario, sin tablas. Labels visibles, mensajes asociados por aria-describedby, aria-invalid y estado anunciado. Navegación con botones nativos y foco visible; el teléfono opcional está marcado.

El alta confirmada aparece arriba aun desde otra página; se invalidan respuestas anteriores y se vuelve a página 1. Una falla de listado posterior no oculta el alta confirmada ni propone guardarla otra vez. Se mantienen como máximo 8 tarjetas.

Después de un alta se enfoca la nueva primera tarjeta, identificada por el nombre y con tabindex=-1 para no agregar pasos a la navegación con Tab. Al reemplazar el listado se restaura ese foco sin volver a desplazar la página, únicamente si seguía allí: si la persona volvió al formulario, no se le roba el foco. Ante errores por campo se habilitan primero los inputs y después se enfoca el primer campo inválido, conservando los valores.

Estados de carga, vacío, error y guardado son distintos. La nueva tarjeta se destaca brevemente, con prefers-reduced-motion respetado. Los tests incluyen 320–1280 px, texto al 200%, email largo y teclado.
