# Preparación de GitHub y Railway

Estado: configuración preparada, sin repositorio remoto conectado, push, servicios cloud ni despliegue. El README permanece mínimo por instrucción expresa; antes de entregar la prueba habrá que autorizar completar ese archivo, porque la consigna pide explicar allí el despliegue.

## Git local

main conserva el commit inicial con README mínimo y .gitignore. develop contiene commits semánticos por bloques de requerimientos comprobados; sus cuerpos indican los IDs relacionados y la verificación.

Cuando corresponda publicar, crear el repositorio y agregar el remote. No hay una URL real todavía. Revisar secretos y contenido antes del push; proteger main y verificar develop por pull request. No se realizó un merge a main.

El workflow .github/workflows/verify.yml está preparado para push/PR: assets, fixtures JS, lint PHP, MySQL real, HTTP/concurrencia y Chromium/Firefox/WebKit. Usa datos/base de pruebas y guarda reportes durante 7 días. No ha sido ejecutado en GitHub; sus comandos funcionales se verifican localmente.

Para publicar manualmente desde redemc-app/:

1. Revisar git status y el contenido versionado. .env debe estar ignorado y fuera del historial; no publicar dumps ni reportes con contactos.
2. Crear en GitHub un repositorio publico vacio, sin inicializar README, licencia ni .gitignore, porque ya existe historial local.
3. Ejecutar estos comandos sustituyendo usuario/nombre. No repetir git init.

~~~powershell
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
git push -u origin develop
~~~

4. Abrir un pull request de develop hacia main y esperar que Verify application termine correctamente. Revisar cambios y hacer merge; main contiene solo el inicio hasta completar este paso.
5. Sincronizar main local con git switch main y git pull --ff-only origin main. Continuar futuros cambios en develop. En Railway elegir main para desplegar la version revisada.

El README minimo no cumple todavia la documentacion final pedida. Mantenerlo congelado hasta que el usuario levante esa instruccion; antes de entregar, completar el procedimiento efectivamente usado, variables sin secretos, esquema y URL publica. Revisar tambien el encabezado de boceto/despliegue pendiente de PROCESO_IA.md despues de publicar, preservando la autoria del usuario.

## Camino de despliegue elegido

Dockerfile con PHP/Apache es el camino preparado y probado localmente. Se elige en lugar de Railpack para reutilizar exactamente las extensiones, raíz web y servidor ya verificados. railway.json selecciona Dockerfile, healthcheck y reinicio ante fallas; no crea por sí solo el servicio MySQL.

1. Crear un proyecto Railway con servicio MySQL y servicio de aplicación conectado al futuro repositorio.
2. Mantener ambos en la misma red privada/proyecto y fijar una versión MySQL compatible con el esquema probado.
3. Configurar las variables de runtime indicadas abajo, usando referencias del servicio MySQL y una credencial restringida.
4. Crear tabla y usuario con credencial administrativa por un mecanismo CLI autenticado con conectividad real a esa DB.
5. Generar el dominio y establecer APP_URL a la URL HTTPS exacta, sin barra final ni path.
6. Desplegar la imagen. El script de inicio escucha el PORT provisto por Railway y solo sirve public/.
7. Probar el circuito desde la URL pública. El healthcheck verifica que la tabla sea consultable; no reemplaza un alta real.

La primera salud puede fallar hasta crear la tabla: preparar el esquema/usuario antes del despliegue definitivo. No usar la credencial runtime para migraciones ni exponer un instalador web.

## Variables

| Variable | Valor esperado |
| --- | --- |
| APP_ENV | production |
| APP_URL | Origen público exacto, por ejemplo https://dominio-asignado.example |
| DB_HOST | Host privado del servicio MySQL |
| DB_PORT | Puerto MySQL, normalmente 3306 |
| DB_DATABASE | Base creada dentro del proyecto |
| DB_USERNAME | SELECT/INSERT sobre contactos; UPDATE/DELETE solo sobre rate_limits |
| DB_PASSWORD | Secreto de ese usuario |
| PORT | Provisto por Railway; el contenedor tiene 8080 como valor local |
| RATE_LIMIT_GET | Opcional, default 120 solicitudes por ventana de 60 segundos |
| RATE_LIMIT_POST | Opcional, default 30 solicitudes por ventana de 60 segundos |

MYSQL_ROOT_PASSWORD y RUNTIME_DB_PASSWORD son exclusivos del Compose/pruebas locales; no configurarlos en el servicio público PHP. No guardar valores reales en railway.json, Dockerfile, README, Git o capturas.

## Esquema y permisos

Ejecutar database/schema.sql contra la base elegida. Alternativamente bin/migrate.php usa DB_* y APP_URL del entorno con credencial administrativa, desde CLI y con conectividad a MySQL.

El esquema inicial es idempotente y no elimina registros. No es un sistema de actualización automática de columnas: un cambio posterior requiere una migración explícita.

Después, crear un usuario de aplicación y otorgar SELECT/INSERT sobre la base, más UPDATE/DELETE únicamente sobre rate_limits. El usuario sigue sin permisos para modificar o borrar contactos de people. El script docker/20-permissions.sql es solo para Compose local con nombres conocidos; no copiar sus nombres de base a Railway sin adaptarlos. Nunca publicar la contraseña final en un .sql versionado.

El healthcheck consulta ambas tablas, por lo que el esquema actualizado debe estar aplicado antes del deploy. El rate limiter identifica REMOTE_ADDR e ignora cabeceras reenviadas no verificadas. Comprobar qué dirección presenta realmente el proxy del proveedor: si todos comparten esa dirección, también compartirán cuota. Antes de ampliar a límites por IP pública, definir explícitamente proxies confiables o usar el control equivalente de infraestructura; no confiar indiscriminadamente en X-Forwarded-For.

Si se usa un hostname privado desde una laptop, no va a resolver fuera de esa red. Usar ejecución autenticada dentro del proyecto o un acceso externo temporal apropiado, con credenciales fuera de comandos/capturas; retirar exposición externa si se habilitó.

### Inicializacion manual usando el cliente MySQL local de Docker

Con el servicio db local ya encendido, se puede usar su cliente para conectar al servidor remoto sin instalar herramientas adicionales. Primero crear MySQL en Railway, verificar compatibilidad con MySQL 8.4 del entorno local y comprobar su volumen persistente. No cambiar la version de una base ya inicializada sin evaluar su migracion.

En Settings / Networking del servicio MySQL habilitar temporalmente Public Access / TCP Proxy hacia 3306. Copiar el host y puerto externos; no usar el host privado desde la PC. Los datos administrativos se consultan en el panel del proveedor. Desde la raiz local del repositorio:

~~~powershell
docker compose exec db mysql --protocol=TCP -h HOST_TCP_PUBLICO -P PUERTO_TCP_PUBLICO -u USUARIO_ADMIN -p BASE_RAILWAY
~~~

La contrasena se ingresa en el prompt, no se agrega al comando. Antes de ejecutar SQL, confirmar que el host remoto y la base sean los del proyecto Railway. En el cliente MySQL:

~~~sql
SELECT DATABASE(), VERSION();
SOURCE /docker-entrypoint-initdb.d/10-schema.sql;
SHOW TABLES;
~~~

SOURCE lee el archivo database/schema.sql montado en el contenedor local y ejecuta su contenido en la conexion remota seleccionada. No ejecutar docker/20-permissions.sql: contiene nombres de bases locales y crea el entorno de pruebas.

Crear un usuario nuevo para PHP. En este ejemplo la base se llama railway; reemplazar ese nombre por el mostrado por SELECT DATABASE(). Sustituir la contrasena solo en la sesion administrativa, no en un archivo versionado:

~~~sql
CREATE USER 'redemc_app'@'%' IDENTIFIED BY 'REEMPLAZAR_POR_UN_SECRETO_NUEVO';
GRANT SELECT, INSERT ON `railway`.* TO 'redemc_app'@'%';
GRANT UPDATE, DELETE ON `railway`.rate_limits TO 'redemc_app'@'%';
SHOW GRANTS FOR 'redemc_app'@'%';
~~~

Si el usuario ya existe, revisar sus permisos antes de cambiarlo; no ignorar el error ni usar root como alternativa de runtime. Configurar en el servicio PHP DB_USERNAME=redemc_app y DB_PASSWORD con el secreto elegido; para DB_HOST/PORT/DATABASE usar referencias al servicio MySQL, apuntando a su red privada. Si se llama MySQL, la sintaxis es DB_HOST=${{MySQL.MYSQLHOST}}, DB_PORT=${{MySQL.MYSQLPORT}} y DB_DATABASE=${{MySQL.MYSQLDATABASE}}. No referenciar MYSQLUSER/MYSQLPASSWORD si corresponden a la cuenta administrativa.

Conectar la app al repositorio, rama main y raiz /. Dockerfile y railway.json estan en esa raiz; no seleccionar public/ como directorio de build. Generar el dominio HTTPS en Settings / Networking, configurar APP_URL con ese origen exacto y redeployar despues de completar las variables. PORT lo entrega Railway. Si el primer deploy automatico se inicia antes de terminar la configuracion, puede fallar el healthcheck; cerrar el proceso solo despues de una nueva version sana y de un alta real.

Al terminar la administracion, salir del cliente y retirar el TCP Proxy publico de MySQL. La conexion privada de la app debe seguir funcionando. Mantener una sola replica por ahora; el escalado requiere los cambios de sesiones descritos en arquitectura.

## Prueba previa a entrega

- Abrir la URL pública en sesión privada.
- Guardar un contacto de prueba, verlo arriba y confirmar persistencia al recargar.
- Probar email repetido con mayúsculas y teléfono repetido.
- Confirmar navegación sin recarga con más de 8 registros.
- Comprobar HTTPS, cookies Secure y que .env/.git/schema no se publiquen.
- Reiniciar el servicio PHP y confirmar persistencia en MySQL.
- Revisar disponibilidad/créditos para que el enlace siga funcionando durante la evaluación.

Estos pasos cloud siguen pendientes por decisión del usuario. Tampoco se envió un mensaje por LinkedIn.

Referencias: [Dockerfiles en Railway](https://docs.railway.com/builds/dockerfiles), [configuración como código](https://docs.railway.com/config-as-code/reference) y [MySQL](https://docs.railway.com/databases/mysql).

Referencias operativas: [repositorio local a GitHub](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github), [variables entre servicios](https://docs.railway.com/variables/reference), [TCP Proxy](https://docs.railway.com/networking/tcp-proxy) y [dominio publico](https://docs.railway.com/networking/public-networking). Verificar en la cuenta el credito y la vigencia efectiva del [trial/plan](https://docs.railway.com/pricing/free-plan); no asumir que alcanza durante toda la evaluacion.
