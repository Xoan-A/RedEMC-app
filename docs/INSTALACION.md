# Entorno y mantenimiento local

El [README](../README.md) concentra el arranque y el despliegue en Railway. Las secuencias de pruebas y los criterios de aceptación están en [VERIFICACION.md](VERIFICACION.md). Esta guía conserva los detalles de mantenimiento y diagnóstico.

## Versiones y herramientas

Docker Desktop con contenedores Linux y Compose v2 ejecuta PHP/Apache y MySQL. Node.js 22.12.0 o posterior se utiliza solo para verificar; no forma parte del runtime publicado.

Versiones fijadas: PHP 8.4.28, MySQL 8.4.13, Bootstrap 5.3.9, jQuery completo 4.1.0, @axe-core/playwright 4.14.1 y Playwright 1.66.0-alpha-2026-11-28. Dockerfile/Compose fijan imágenes por digest, package-lock.json fija las dependencias Node y el manifiesto de assets verifica hashes SHA-384.

Playwright está fijado en una versión preliminar exacta por el [crash de Firefox al combinar nombres accesibles y Axe](https://github.com/microsoft/playwright/issues/43967). Su Firefox r1584 incorpora el arreglo oficial. Las alternativas comprobadas 1.64.1 y 1.63.0 presentaron fallas de viewport/protocolo en Windows. La excepción afecta solo herramientas de desarrollo: conserva Axe, los tres motores y cero reintentos. Para actualizarla, exigir el arreglo, reinstalar los motores y comprobar la suite en Linux y Windows; no usar una referencia flotante como next.

## Configuración y datos

- Conservar un .env existente. Los scripts MySQL se ejecutan únicamente al inicializar un volumen vacío; editar variables de contraseña no rota las credenciales de un volumen existente.
- La base normal es redemc; la aislada es redemc_test. Las pruebas PHP limpian solo la base de pruebas bajo APP_ENV=test.
- Puertos por defecto: app 8080, app-test 8081 y app-rate-test 8082. APP_PORT/TEST_PORT/RATE_TEST_PORT permiten cambiarlos; ajustar TEST_URL/RATE_TEST_URL en las herramientas.
- app-test usa cuotas de 10000 por método para regresión y carga acotada. El limiter permanece activo. app-rate-test usa 6 GET y 3 POST para comprobar 429 reales.
- No ejecutar suites con escrituras simultáneamente, ni reinicializar datos durante ellas. Los escenarios comparan cantidades y comparten la base aislada.
- Los reportes de Playwright y carga quedan en playwright-report/ y test-results/, ignorados por Git.

Si se conserva un volumen local anterior a la incorporación del limiter, agregar su tabla y permisos sin borrar contactos:

~~~powershell
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot < /docker-entrypoint-initdb.d/20-permissions.sql'
~~~

Ese script es exclusivo de las bases locales conocidas. Para Railway usar el esquema y los permisos adaptados al nombre real de la base, como indica el README.

El binding 127.0.0.1 limita el acceso al equipo local. Docker Desktop puede abrir esa IP; la entrada HTML redirige a localhost según APP_URL antes de crear la sesión. Conservar el control de origen de la API.

## Operación

~~~text
docker compose ps
docker compose logs --tail 50 app
docker compose stop app
docker compose start app
docker compose --profile test down
~~~

down elimina contenedores y conserva mysql-data. No usar down -v para detener la aplicación: elimina el volumen y sus datos. Para cambios de código, reconstruir con docker compose build app y recrear los servicios afectados. El servidor es Apache/PHP.

## Assets y licencias

Bootstrap CSS y jQuery se sirven desde public/assets/vendor/, con licencias y avisos originales. No se carga JavaScript de Bootstrap porque los componentes usados no lo necesitan.

bin/vendor-assets.mjs registra fuentes, versiones, tamaños y hashes; --verify funciona sin red. Una actualización debe cambiar versión/fuente, descargar los archivos, verificar licencias y pasar las pruebas afectadas. Actualizar imágenes fijadas requiere reconstrucción y verificación.

## Diagnóstico

| Síntoma | Comprobación |
| --- | --- |
| Docker inaccesible | Engine Linux iniciado y acceso de la cuenta. |
| Puerto ocupado | Cambiar el puerto local en .env y recrear el servicio. |
| MySQL unhealthy | Revisar logs de db y coherencia entre las credenciales reales del volumen y .env; no borrar el volumen para ocultar el problema. |
| 403 origin_mismatch | Abrir la dirección indicada por la aplicación y revisar APP_URL. Renovar el token no corrige un origen incorrecto. |
| 403 csrf_failed repetido | Revisar cookies y persistencia de sesión desde el origen correcto; la UI conserva valores y no reenvía el POST automáticamente. |
| 503 | Revisar conexión, credenciales, tablas y permisos; no activar display_errors en la interfaz. |
| HTML carga pero no guarda | Revisar POST, JSON de respuesta y logs; una página visible no demuestra persistencia. |
