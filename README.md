# RedEMC

Prueba de desarrollo web para ingresar personas y consultar un listado guardado en MySQL. El alta y la paginación se realizan por Ajax, sin recargar la página.

- **Aplicación:** [redemc-app-production.up.railway.app](https://redemc-app-production.up.railway.app)
- **Repositorio:** [Xoan-A/RedEMC-app](https://github.com/Xoan-A/RedEMC-app)

## Tecnologías y funcionamiento

HTML, CSS, Bootstrap, JavaScript/jQuery y PHP con PDO/MySQL. Bootstrap CSS y jQuery se sirven desde archivos locales, con sus licencias incluidas. La aplicación usa Apache/PHP en un contenedor y MySQL en otro servicio.

- Nombre obligatorio, con letras, espacios, tildes y ñ; email obligatorio con formato ASCII y único sin distinguir mayúsculas; teléfono opcional, único y con formato `09` seguido de siete dígitos.
- Validaciones en frontend y backend, mensajes por campo y conservación de los datos ante errores. Las restricciones `UNIQUE` de MySQL también protegen frente a solicitudes simultáneas.
- Listado con ocho registros por página, altas nuevas al principio y fecha/hora de Uruguay. Se actualiza al regresar a la pestaña o ventana y cada 30 segundos de actividad.
- Diseño responsive, navegación por teclado, protección CSRF, consultas preparadas y límite de solicitudes con contadores compartidos en MySQL.

## Ejecución local

Requiere Docker Desktop con contenedores Linux y Docker Compose v2. Desde una copia nueva del repositorio:

```powershell
git clone https://github.com/Xoan-A/RedEMC-app.git
cd RedEMC-app
Copy-Item .env.example .env
```

Antes del primer arranque, reemplazar `MYSQL_ROOT_PASSWORD` y `DB_PASSWORD` en `.env` por dos contraseñas distintas. Si ya existe `.env`, conservarlo. Después:

```text
docker compose build app
docker compose up -d --wait db app
```

Abrir [http://localhost:8080](http://localhost:8080). Docker Desktop puede abrir `127.0.0.1`; la aplicación redirige al origen configurado antes de mostrar el formulario.

El primer arranque inicializa el esquema y los permisos locales. Los datos permanecen en el volumen `mysql-data`. Cambiar las variables de contraseña después de inicializar el volumen no cambia por sí solo las credenciales de MySQL. `.env` está excluido de Git y de la imagen Docker.

## Despliegue en Railway

El despliegue utiliza el [Dockerfile](Dockerfile) del repositorio. Incluye PHP/Apache, las extensiones necesarias y la instalación de Composer sin dependencias de desarrollo. Apache sirve únicamente `public/`; la lógica de `src/` queda fuera de la raíz pública.

Los siguientes pasos reproducen el procedimiento utilizado: crear MySQL, inicializarlo con el cliente del contenedor local, configurar la aplicación, generar su dominio y retirar el acceso público de la base.

### 1. Repositorio y servicios

Publicar el código en GitHub y conectar el repositorio a un servicio de aplicación en Railway. El trabajo se organiza en `develop`, con commits semánticos y un pull request hacia `main`. El workflow [Verify application](.github/workflows/verify.yml) ejecuta las comprobaciones automatizadas en push y pull request. La integración utiliza la Railway GitHub App autorizada para el repositorio y la cuenta GitHub vinculada en Railway.

Crear el servicio MySQL dentro del mismo proyecto y entorno de Railway, con almacenamiento persistente. Para la aplicación, usar la raíz del repositorio como directorio de build y revisar en **Source** la rama que se va a desplegar. El flujo de publicación utiliza `main` después de revisar el pull request.

En **Settings** del servicio de aplicación se puede activar **Wait for CI**, opción habilitada en este despliegue. Railway espera las verificaciones de GitHub Actions del commit antes de desplegar y omite el despliegue si un workflow falla. Requiere un workflow que se ejecute en `push` sobre la rama conectada; `Verify application` incluye `main`. Ver [documentación de Wait for CI](https://docs.railway.com/deployments/github-autodeploys#wait-for-ci).

En **Variables del servicio MySQL** aparecen las siguientes entradas. Son distintas de las variables `DB_*` que se configuran después en el servicio PHP:

| Variable de MySQL | Función |
| --- | --- |
| `MYSQL_DATABASE` | Nombre de la base que la imagen crea durante la primera inicialización; en este despliegue, `railway`. |
| `MYSQL_ROOT_PASSWORD` | Contraseña administrativa utilizada al inicializar MySQL. Se conserva como secreto. |
| `MYSQLDATABASE` | Nombre de la base expuesto por la plantilla para que otros servicios lo referencien; debe coincidir con la base utilizada. |
| `MYSQLHOST` | Host de conexión; para la aplicación se utiliza el privado `mysql.railway.internal`. |
| `MYSQLPORT` | Puerto de MySQL, `3306` dentro de la red privada. |
| `MYSQLUSER` | Usuario exportado por la plantilla. Revisar su valor: puede corresponder a la cuenta administrativa. |
| `MYSQLPASSWORD` | Contraseña del usuario exportado por la plantilla. Se conserva como secreto. |
| `MYSQL_URL` | Cadena de conexión que combina usuario, contraseña, host, puerto y base; contiene secretos y no se publica. |

Las variables sin guion bajo son datos de conexión exportados por la plantilla; no crean por sí solas otra base ni otro usuario. `MYSQL_DATABASE` y `MYSQL_ROOT_PASSWORD` configuran la inicialización de la imagen. Sobre un volumen ya inicializado, cambiar esas variables no renombra la base ni cambia automáticamente la contraseña existente. La aplicación usa su propia cuenta restringida, no las credenciales administrativas de la plantilla.

Se documentan los nombres y su finalidad, sin contraseñas ni URLs de conexión completas. Referencias: [MySQL en Railway](https://docs.railway.com/databases/mysql) e [imagen oficial de MySQL](https://hub.docker.com/_/mysql).

[railway.json](railway.json) selecciona el Dockerfile, configura `/api/health.php` como healthcheck y permite hasta cinco reinicios ante fallas. Los servicios locales de pruebas definidos en Compose no se despliegan en Railway.

### 2. Inicializar MySQL

Se habilitó temporalmente un **TCP Proxy** público en el servicio MySQL, dirigido a su puerto interno `3306`. Desde la PC se utilizó el cliente MySQL del contenedor local, sin instalar otro cliente:

```text
docker compose up -d --wait db
docker compose exec db mysql --protocol=TCP -h HOST_TCP_PUBLICO -P PUERTO_TCP_PUBLICO -uroot -p railway
```

Reemplazar host y puerto por los asignados al proxy. La contraseña administrativa se ingresa cuando la solicita el cliente, sin incluirla en el comando. El hostname privado `mysql.railway.internal` se utiliza entre servicios de Railway, no desde la PC.

Dentro del cliente:

```sql
SELECT DATABASE(), VERSION();
SOURCE /docker-entrypoint-initdb.d/10-schema.sql;
SHOW TABLES;
```

`SOURCE` lee [database/schema.sql](database/schema.sql), montado en el contenedor local, y ejecuta su contenido en la base remota seleccionada. Se crean las tablas `people` y `rate_limits`. El esquema es idempotente y no elimina contactos existentes. No ejecutar `docker/20-permissions.sql` contra Railway: ese archivo contiene nombres de bases y usuarios del entorno local.

Para configurar una credencial de aplicación con permisos limitados, crear un usuario separado del administrador. Este ejemplo corresponde a la base `railway`; reemplazar el marcador de contraseña solo en la sesión administrativa:

```sql
CREATE USER 'redemc_app'@'%' IDENTIFIED BY 'REEMPLAZAR_POR_UN_SECRETO_NUEVO';
GRANT SELECT, INSERT ON `railway`.* TO 'redemc_app'@'%';
GRANT UPDATE, DELETE ON `railway`.rate_limits TO 'redemc_app'@'%';
SHOW GRANTS FOR 'redemc_app'@'%';
```

Si el usuario ya existe, revisar sus permisos antes de cambiarlo. Esta cuenta no necesita permisos para modificar o borrar contactos, crear tablas ni administrar usuarios.

### 3. Configurar las variables de la aplicación

En **Variables** del servicio PHP:

| Variable | Valor |
| --- | --- |
| `APP_ENV` | `production` |
| `APP_URL` | `https://redemc-app-production.up.railway.app` |
| `DB_HOST` | `mysql.railway.internal` |
| `DB_PORT` | `3306` |
| `DB_DATABASE` | `railway` |
| `DB_USERNAME` | `redemc_app`, creado en el paso anterior |
| `DB_PASSWORD` | Contraseña del usuario de aplicación, configurada como secreto |

Los valores de host, puerto y base también pueden configurarse mediante referencias a las variables del servicio MySQL. El código lee las variables `DB_*` por separado; no utiliza `MYSQL_URL` para conectarse.

`RATE_LIMIT_GET` y `RATE_LIMIT_POST` son opcionales; sus valores por defecto son 120 lecturas y 30 altas por ventana de 60 segundos. El contador utiliza la dirección que ve el backend en `REMOTE_ADDR`; detrás de un proxy la cuota puede quedar compartida. No se confía automáticamente en cabeceras reenviadas.

### 4. Generar el dominio y desplegar

En **Settings → Networking** del servicio de aplicación se generó el dominio público, dirigido al puerto interno `8080`. `APP_URL` debe coincidir con el origen HTTPS exacto, sin barra final ni `:8080`, para que la validación de origen y la sesión funcionen correctamente.

Aplicar los cambios y desplegar nuevamente después de completar las variables. El script de inicio escucha el `PORT` del entorno; el Dockerfile establece `8080` como valor por defecto. Si se cambia, actualizar también el puerto de destino del dominio.

El [healthcheck](https://redemc-app-production.up.railway.app/api/health.php) debe responder HTTP 200 con `{"status":"ok"}`. Comprueba la conexión y la lectura de ambas tablas; todavía es necesario probar un alta para verificar los permisos de escritura y el circuito completo. Si responde 503, revisar conectividad, variables, tablas y permisos en los logs del despliegue.

### 5. Cerrar el acceso público de MySQL y verificar

Con la aplicación funcionando mediante `mysql.railway.internal:3306`, se retiró el TCP Proxy público de MySQL desde **Settings → Networking**. La aplicación conserva su dominio HTTPS público y la base se comunica por la red privada. Para administrar la base desde la PC más adelante se puede habilitar otro proxy temporal, cuyo host y puerto pueden ser distintos.

Desde el dominio público se comprobó el funcionamiento y se volvió a probar después de retirar el acceso público de la base. Antes de entregar o después de cambiar la configuración:

1. Agregar una persona de prueba y verla en la primera posición sin recargar la página.
2. Recargar manualmente y confirmar que el registro sigue guardado.
3. Probar duplicados de email variando mayúsculas y de teléfono, conservando los otros campos al recibir el error.
4. Superar ocho registros y navegar entre páginas sin recargar el documento.
5. Abrir dos ventanas y comprobar la actualización al regresar o tras 30 segundos activos.

La aplicación usa una réplica con sesiones en archivos del contenedor. Las restricciones para operar con varias copias están explicadas en [arquitectura](docs/ARQUITECTURA.md).

## Pruebas automatizadas

Se necesita Node.js 22.12.0 o posterior para las herramientas de verificación. La aplicación publicada no requiere Node. Con la imagen local y MySQL ya levantados, ejecutar en este orden:

```text
npm ci
npm run vendor:verify
npm run test:validation
docker compose --profile test run --rm tests bin/lint.php
docker compose --profile test run --rm tests
docker compose --profile test up -d --wait app-test app-rate-test
npm run test:api
npx playwright install chromium firefox webkit
npm run test:e2e
```

En PowerShell puede ser necesario usar `npm.cmd` y `npx.cmd`; en Linux, instalar los motores con `npx playwright install --with-deps chromium firefox webkit`.

Las pruebas PHP preparan y vacían la base aislada `redemc_test`. Las de HTTP y navegador escriben en las instancias locales de los puertos `8081` y `8082`; no ejecutarlas contra la demo pública ni simultáneamente con un reinicio de esa base. Los navegadores cubiertos son Chromium, Firefox y WebKit. Sus reportes quedan en `playwright-report/` y `test-results/`, fuera de Git.

Playwright está fijado temporalmente en una versión preliminar exacta que incorpora una corrección de Firefox para las auditorías de accesibilidad. El motivo, las alternativas comprobadas y el criterio para volver a una versión estable están en [instalación](docs/INSTALACION.md). Las pruebas conservan Axe y los tres motores, con cero reintentos.

La carga exploratoria local se ejecuta por separado con `npm run test:load`, sobre `app-test` y sin otros escritores. Sus [resultados y límites](docs/CARGA_LOCAL.md) incluyen latencia, recursos y persistencia; no es una prueba de capacidad de Railway.

## Documentación

- [Requerimientos y alcance comprobado](docs/REQUERIMIENTOS.md).
- [Mantenimiento y diagnóstico local](docs/INSTALACION.md).
- [Reglas de verificación y validación](docs/VERIFICACION.md).
- [Arquitectura y decisiones técnicas](docs/ARQUITECTURA.md).
- [Criterios de revisión de funciones](docs/REVISION_FUNCIONES.md).
- [Proceso de uso de IA](PROCESO_IA.md).
