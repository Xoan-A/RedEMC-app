# Preparación de GitHub y Railway

Estado: configuración preparada, sin repositorio remoto conectado, push, servicios cloud ni despliegue. El README permanece mínimo por instrucción expresa; antes de entregar la prueba habrá que autorizar completar ese archivo, porque la consigna pide explicar allí el despliegue.

## Git local

main conserva el commit inicial con README mínimo y .gitignore. develop contiene commits semánticos por bloques de requerimientos comprobados; sus cuerpos indican los IDs relacionados y la verificación.

Cuando corresponda publicar, crear el repositorio y agregar el remote. No hay una URL real todavía. Revisar secretos y contenido antes del push; proteger main y verificar develop por pull request. No se realizó un merge a main.

El workflow .github/workflows/verify.yml está preparado para push/PR: assets, fixtures JS, lint PHP, MySQL real, HTTP/concurrencia y Chromium/Firefox/WebKit. Usa datos/base de pruebas y guarda reportes durante 7 días. No ha sido ejecutado en GitHub; sus comandos funcionales se verifican localmente.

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
