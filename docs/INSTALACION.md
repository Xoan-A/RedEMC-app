# Instalación y verificación local

El README se mantiene mínimo por instrucción del usuario. Esta guía contiene las instrucciones de trabajo hasta que se autorice completarlo.

## Requisitos

- Docker con contenedores Linux y Docker Compose v2.
- Node.js 22.12.0 o posterior y npm, solo para verificaciones. La aplicación publicada no necesita Node.
- Puertos locales 8080, 8081 y 8082 libres; pueden cambiarse en .env. El tercero es exclusivo de pruebas de cuotas.

Entorno probado: PHP 8.4.28, MySQL 8.4.13, Bootstrap 5.3.9, jQuery completo 4.1.0 y Playwright 1.66.0-alpha-2026-11-28. La auditoría automatizada de accesibilidad usa @axe-core/playwright 4.14.1 solo durante las pruebas. Las imágenes base y MySQL están fijadas por digest; las dependencias Node por package-lock.json y los assets por hashes SHA-384.

Playwright usa temporalmente una version preliminar exacta por un [crash confirmado de Firefox en 1.65.x al combinar nombres accesibles y Axe](https://github.com/microsoft/playwright/issues/43967). Su Firefox r1584 contiene la correccion oficial del motor. Antes se evaluaron 1.64.1, con setViewportSize pendiente en Windows incluso en pagina vacia, y 1.63.0, con un fallo de protocolo al combinar Axe y nombres accesibles en Windows. Se conserva Axe completo, los tres motores y cero reintentos; no se cambia la app publicada. La version preliminar puede tener otros defectos: sustituirla por una estable que incluya el arreglo cuando este disponible, reinstalar los navegadores y pasar la suite completa en Linux y Windows, incluyendo cambios de viewport. No usar una referencia flotante como next.

## Arranque

Desde la raíz del repositorio:

~~~powershell
Copy-Item .env.example .env
~~~

En Linux/macOS, usar cp .env.example .env. Cambiar ambas contraseñas locales en .env antes del primer arranque. En esta ejecución se generaron valores aleatorios locales; no se guardan en Git.

~~~text
docker compose build app
docker compose up -d --wait db app
~~~

Abrir **http://localhost:8080**. La base arranca vacía; no se cargan contactos de ejemplo en la aplicación normal. MySQL no publica un puerto hacia el host.

El primer arranque crea las tablas people/rate_limits y restringe al usuario redemc a SELECT/INSERT, con UPDATE/DELETE únicamente para rate_limits. Los datos quedan en el volumen mysql-data. Los scripts de inicialización no se vuelven a ejecutar sobre un volumen ya existente. Cambiar las contraseñas de .env después de inicializarlo no cambia automáticamente las credenciales de MySQL.

Si se actualiza un volumen local creado antes del rate limiter, aplicar la tabla nueva y sus permisos sin borrar contactos:

~~~powershell
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot < /docker-entrypoint-initdb.d/20-permissions.sql'
~~~

Ese script es idempotente y está pensado únicamente para las bases locales conocidas. Para otro proveedor, seguir docs/DESPLIEGUE.md con credencial administrativa y nombres adaptados. RATE_LIMIT_GET/POST son opcionales: sus defaults son 120 lecturas y 30 envíos por ventana de 60 segundos.

Si se cambia APP_PORT, Compose actualiza APP_URL y el puerto publicado; recrear app. El binding 127.0.0.1 limita el acceso al equipo local y Docker Desktop puede usar esa IP al abrir el navegador. La entrada HTML redirige a localhost, configurado en APP_URL, antes de mostrar el formulario. Para Railway configurar una APP_URL HTTPS explícita. Un cambio de dirección no debe resolverse deshabilitando CSRF ni aceptando cualquier Origin.

## Pruebas: respetar este orden

~~~text
npm ci
npm run vendor:verify
npm run test:validation
docker compose --profile test run --rm tests bin/lint.php
docker compose --profile test run --rm tests
docker compose --profile test up -d --wait app-test app-rate-test
npm run test:api
npx playwright install chromium firefox webkit
npm run test:e2e
~~~

Comprobaciones adicionales:

~~~text
docker compose --profile test run --rm --no-deps -e PORT=9090 --entrypoint /bin/sh tests /workspace/tests/port-smoke.sh
node tests/api/persistence.cjs create
docker compose restart app-test
docker compose --profile test up -d --wait app-test
node tests/api/persistence.cjs check
~~~

La comprobación de persistencia debe ejecutarse sin otras escrituras entre create/check, para que el registro siga en la primera página.

En Linux, los navegadores pueden necesitar npx playwright install --with-deps chromium firefox webkit.

Las pruebas PHP crean/vacían únicamente la tabla de la base redemc_test, con credencial administrativa del contenedor de tests. El código exige APP_ENV=test y nombre de base terminado en _test antes de ejecutar esas operaciones. app-test usa la credencial limitada de aplicación.

Las pruebas HTTP/navegador escriben en http://localhost:8081, con la misma imagen que la app normal y otra base. No apuntarlas a la aplicación normal ni ejecutarlas mientras se recrean contenedores o se vacía la base. Si cambia TEST_PORT, definir TEST_URL con el mismo puerto al ejecutar Node/Playwright.

Las pruebas de cuotas usan además http://localhost:8082, con 6 GET y 3 POST por ventana, y la misma base aislada. Si cambia RATE_TEST_PORT, definir RATE_TEST_URL. app-test permite 10000 solicitudes por método para no agotar cuotas durante la regresión; el limiter sigue activo y app-rate-test comprueba los rechazos reales. Antes de repetir la suite HTTP dentro de un minuto, volver a ejecutar las pruebas PHP para reiniciar los contadores de la base de tests. Los archivos HTTP se ejecutan secuencialmente porque comparan cantidades en esa base compartida.

Las pruebas de actualización automática usan reloj pausado y eventos simulados de visibilidad/foco para comprobar 30 segundos activos sin esperar tiempo real. Eso no acredita una prueba física con Alt+Tab en cada sistema operativo.

Los reportes y capturas quedan en playwright-report/ y test-results/, ignorados por Git. WebKit automatizado no equivale a una prueba en Safari real.

## Comandos útiles

~~~text
docker compose logs --tail 50 app
docker compose ps
docker compose stop app
docker compose start app
docker compose --profile test down
~~~

down detiene y elimina los contenedores del proyecto, pero conserva el volumen de MySQL. No hace falta eliminar volúmenes para detener la aplicación.

Para desarrollar, reconstruir con docker compose build app y recrear app/app-test. Esa reconstrucción no borra la base. El servidor es Apache/PHP; php -S no se utiliza en este despliegue.

## Assets y licencias

Bootstrap CSS y jQuery se sirven desde public/assets/vendor/. No se carga JS de Bootstrap porque los controles usados no lo necesitan. Se conservan los textos de licencia originales y sus avisos.

bin/vendor-assets.mjs registra fuentes, versiones, tamaños y hashes; --verify funciona sin red. Para actualizar una dependencia, cambiar versión/fuente en el script, descargar nuevamente, verificar licencias y repetir las pruebas antes de hacer commit. Actualizar las imágenes fijadas también requiere reconstruir y verificar.

## Problemas frecuentes

- Docker inaccesible: comprobar que el engine Linux esté iniciado y que la cuenta tenga acceso.
- Puerto ocupado: cambiar APP_PORT/TEST_PORT en .env y recrear servicios.
- 403 origin_mismatch: abrir la dirección indicada por la app; no se resuelve renovando el token. Si el formulario quedó abierto en 127.0.0.1 antes de actualizar el contenedor, entrar nuevamente desde localhost.
- 403 csrf_failed: la UI renueva el token conservando los valores y permite un nuevo envío consciente. Si se repite desde la dirección correcta, revisar cookies y persistencia de sesión.
- 503: revisar conectividad, credenciales, existencia de tabla y permisos. No activar display_errors en la interfaz.
- El formulario carga pero no guarda: revisar el POST y su JSON, logs del servidor y conexión DB; una página HTML correcta no demuestra persistencia.
