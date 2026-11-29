# Reglas de verificacion y validacion

Esta guia define que comprobar antes de dar un cambio por terminado y antes de entregar la aplicacion. No certifica una ejecucion previa: los resultados deben salir de los comandos y de las comprobaciones manuales realizadas sobre la version que se va a entregar.

## Preparar el entorno

- Trabajar desde la raiz del repositorio con Docker Desktop en modo Linux, Docker Compose y Node compatibles con package.json.
- Usar las versiones fijadas por Dockerfile, compose.yaml, package-lock.json y el manifiesto de assets. Registrar el entorno efectivo si cambia alguna dependencia.
- Completar npm ci y la instalacion de motores antes de ejecutar las pruebas de navegador. No modificar node_modules durante una instalacion de motores o una suite en curso.
- Crear .env desde .env.example solo si no existe. Reemplazar las contrasenas de ejemplo antes del primer arranque; no sobrescribir un .env existente ni asumir que editarlo cambia credenciales de un volumen MySQL ya inicializado.
- Mantener separadas la base normal redemc y redemc_test. Las pruebas que vacian tablas deben exigir APP_ENV=test y una base terminada en _test.
- No ejecutar las suites HTTP/navegador contra la demo publica o la base normal. No recrear contenedores ni reiniciar datos mientras esas suites estan corriendo.
- Si cambian puertos, configurar TEST_URL y RATE_TEST_URL para las instancias locales correspondientes. Usar el origen exacto de APP_URL.

## Secuencia automatizada

Ejecutar los comandos en este orden. Si alguno falla, resolver la causa antes de continuar; no interpretar el exito del ultimo comando como exito de toda la secuencia.

~~~powershell
npm.cmd ci
npm.cmd run vendor:verify
npm.cmd run test:validation
node --check public/assets/js/validation.js
node --check public/assets/js/people-view.js
node --check public/assets/js/app.js

docker compose build app
docker compose up -d --wait db
docker compose --profile test run --rm --no-deps tests bin/lint.php
docker compose --profile test run --rm tests

docker compose --profile test up -d --wait app-test app-rate-test
npm.cmd run test:api
npx.cmd playwright install chromium firefox webkit
npm.cmd run test:e2e
~~~

En Linux/macOS, usar npm/npx sin el sufijo .cmd; instalar las dependencias de sistema de Playwright con --with-deps si hacen falta. Los detalles del entorno y de actualizacion del esquema local estan en [INSTALACION.md](INSTALACION.md).

app-test usa cuotas altas para la regresion; app-rate-test usa cuotas pequenas para verificar rechazos reales. Antes de repetir las pruebas HTTP con cuotas agotadas, repetir la suite PHP para limpiar la base aislada, sin otras suites ejecutandose. El numero de casos puede cambiar al agregar pruebas: exigir cero fallas y revisar que no haya omisiones o skips injustificados, sin tomar un conteo historico como garantia.

## Comprobaciones adicionales

~~~powershell
docker compose --profile test run --rm --no-deps -e PORT=9090 --entrypoint /bin/sh tests /workspace/tests/port-smoke.sh
node tests/api/persistence.cjs create
docker compose restart app-test
docker compose --profile test up -d --wait app-test
node tests/api/persistence.cjs check
npm.cmd audit
~~~

No insertar otros contactos entre create/check: el verificador busca el registro dentro de la primera pagina. La auditoria npm cubre dependencias Node; revisar tambien los avisos de PHP, imagenes Docker y assets locales. Analizar los hallazgos antes de actualizar; no aplicar correcciones automaticas sin revisar y repetir las pruebas afectadas.

## Criterios que deben mantenerse

| Area | Validacion exigida |
| --- | --- |
| Nombre | Rechazar vacio/solo espacios y caracteres prohibidos; admitir tildes y enie; conservar NFC, limites y regex compartida. |
| Email y telefono | Mantener el perfil ASCII de email, unicidad sin mayusculas y telefono opcional con formato 09 mas siete digitos; rechazar formatos prohibidos y tipos incorrectos. Probar duplicados fuera de la pagina visible. |
| Persistencia y concurrencia | Confirmar que el alta se guarda en MySQL antes del 201, fecha completa asignada en DB y UNIQUE como autoridad frente a altas simultaneas. Permitir varios telefonos ausentes como NULL. |
| Listado y paginacion | Maximo ocho tarjetas, orden por fecha e id descendentes, navegacion Ajax y alta propia al principio desde cualquier pagina. Una respuesta vieja no debe pisar el alta. |
| Contrato HTTP | Probar metodos, parametros, campos desconocidos, JSON/tipos, media type y errores por campo. El 413 debe contener un unico JSON de Apache/PHP incluso con transferencia chunked y cuerpos mayores al limite PHP. |
| Feedback y red | Cada mensaje debe corresponder a la causa: obligatorio, formato, espacios, longitud, perfil ASCII o duplicado. El resumen debe incluir los errores activos; ocultar la ayuda general del campo rechazado y asociar solo su error con aria-describedby. Restaurar la ayuda al corregir, conservar inputs y retirar mensajes obsoletos sin solicitudes por tecla. Mantener el rechazo del mismo valor normalizado. Diferenciar guardado incierto de rechazo, sesion/origen, cuerpo excesivo y cuota; no reenviar POST automaticamente. |
| Sesion y foco | Distinguir csrf_failed de origin_mismatch. Renovar solo un token rechazado; conservar campos y mostrar la direccion correcta para origen incorrecto. Verificar GET/HEAD inicial por IP con 302 antes de crear cookie, y ausencia de recargas al guardar o rechazar duplicados. Habilitar campos antes de enfocarlos y enfocar el nuevo primer registro tras el alta. |
| Actualizacion automatica | Probar 30 segundos activos, pausa al ocultar/desenfocar, un GET al regresar, sin solicitudes superpuestas ni intervalos acumulados. Conservar pagina, formulario, foco y scroll; respetar backoff y Retry-After. |
| Rate limiter | Verificar cuotas por metodo, contador compartido, expiracion, limpieza acotada y rechazos concurrentes. Cookies o cabeceras reenviadas no confiables no deben evadir la cuota. Health/CSRF deben seguir disponibles. |
| Preparacion del formulario | Si falla la descarga de reglas, el reintento debe seguir disponible aunque se pagine o refresque el listado. Conservar los valores y comprobar un reintento fallido seguido de recuperacion por teclado, sin perder el foco ni la pagina del listado. |
| Configuracion | Aplicar defaults solo a variables ausentes o vacias. Rechazar DB_PORT=0 y otros valores fuera del rango, sin convertir una configuracion incorrecta en un puerto valido. |
| Seguridad de datos y archivos | SQL parametrizado, texto sin interpretar HTML, usuario runtime con permisos minimos y secretos fuera de Git. .env, .git, src, bin, esquema y configuracion privada no deben poder descargarse por HTTP. |
| Presentacion y accesibilidad | Probar fecha completa en hora de Uruguay desde otra zona, iniciales, telefono ausente, teclado, enlace de salto, labels/errores, maximo ocho tarjetas y ausencia de tablas y assets externos. Revisar 320/375/768/1280 px, texto al 200% y movimiento reducido. |
| Portabilidad | Ejecutar en Chromium, Firefox y WebKit. Revisar carga de clases PSR-4 en Linux, PORT del hosting y persistencia tras reiniciar el servicio. |

## Reglas para escribir y mantener pruebas

- Probar resultados observables y casos limite relevantes. No exportar funciones privadas ni duplicar la implementacion solo para poder probarla.
- Usar MySQL real en integracion y probar conflictos concurrentes con sesiones distintas.
- Mantener fixtures comunes para las reglas PHP/JS; comprobar el motivo del error ademas de los campos rechazados. Un cambio de perfil debe revisar ambos lados y los mensajes.
- Comprobar que los errores sean realmente visibles en los tres motores, no solo que exista texto en el DOM. Probar ayuda/error y su descripcion accesible antes de validar, durante el rechazo y despues de corregir; revisar mensajes largos con texto al 200%.
- Esperar estados verificables, no pausas arbitrarias. Simular tiempos de polling con reloj controlado y actividad con eventos, separando esa evidencia de las pruebas manuales del sistema operativo.
- Aislar el caso de conservacion de scroll de las animaciones nativas de preparacion con movimiento reducido. Mantener comparacion exacta; no agregar tolerancias o reintentos para ocultar fallas.
- Si aparece una falla intermitente, investigar y comparar con la version anterior antes de atribuirla al cambio. No modificar produccion solo para acomodar una prueba.
- Ante Page crashed, distinguir el cierre del motor de una violacion de accesibilidad o una asercion fallida. Revisar versiones y bugs oficiales, reproducir con un caso minimo y conservar la cobertura. Comprobar los nombres accesibles de las regiones antes y despues de Axe; no retirar aria-labelledby, reglas o navegadores para esconder un defecto de las herramientas. Al cambiar Playwright, actualizar el lockfile, reinstalar sus motores y verificar los tres proyectos sin reintentos.
- Ante diferencias de responsive entre CI y el equipo local, revisar las fuentes efectivas y comparar Linux/Windows. Medir tambien los fragmentos de texto: un titulo puede desbordar aunque su caja permanezca dentro del viewport. Mantener el limite exacto de ancho y permitir el quiebre necesario; no esconder el problema con overflow-x:hidden, tolerancias o reduccion del texto ampliado.
- Mantener los escenarios de foco, errores, exito y accesibilidad al refactorizar. Una respuesta GET/CSRF interceptada verifica la UI, no demuestra una caida real de MySQL ni validacion del servidor.

## Carga local acotada

La consigna no exige un benchmark. Para revisar concurrencia y latencia después de las pruebas funcionales:

~~~text
npm run test:load
~~~

La herramienta exige app-test local, APP_ENV=test y redemc_test. Ejecuta cinco y diez clientes de lectura durante 30 segundos por etapa, con una pausa de un segundo; después veinte altas con cinco sesiones CSRF. Mantiene el limiter activo con cuotas de regresión. No usar app-rate-test, la base normal ni el dominio público, ni ejecutar otros escritores/reset al mismo tiempo.

El reporte test-results/load-summary.json registra estados HTTP, fallas/timeouts, p50/p95/máxima, persistencia y muestras Docker CPU/RAM. Revisar también resourceErrors: las muestras no representan picos continuos. La herramienta verifica los veinte IDs persistidos y el aumento del total; termina con error ante fallas funcionales.

Los [resultados observados y límites de interpretación](CARGA_LOCAL.md) documentan la ejecución local. Al repetir o comparar cambios, registrar imagen/configuración/volumen de datos y todas las fallas. No extrapolar capacidad pública ni añadir umbrales arbitrarios de CI a partir de una pasada pequeña. Para conservar el JSON al correr Playwright después, usar --output=test-results/e2e-final.

## Validacion manual y publica

Priorizar Chrome y Edge actuales en Windows, Chrome real en Android y Firefox para cubrir otro motor. Brave y Opera de escritorio aportan comprobaciones complementarias de cookies, bloqueadores y configuracion, pero pertenecen a la misma familia Chromium. Si hay acceso a Safari real, comprobarlo tambien; WebKit automatizado no acredita Safari instalado. Registrar navegador/version, sistema y resultado sin atribuir una prueba a dispositivos no utilizados. En Android usar la URL HTTPS publica; localhost apunta al propio telefono y el binding local de Compose no publica la app en la red Wi-Fi.

Usar 320 CSS px como ancho minimo de referencia para reflow, ademas de texto al 200% y anchos habituales. La ayuda de email debe permitir cortar cadenas largas sin desbordar su contenedor. El recorte de un placeholder dentro de un input de una linea a menos de 200 px no equivale por sí solo a perdida del label. Comprobar limites de contenedores, accesibilidad del valor al editar y ausencia de scroll horizontal en los anchos objetivo; no resolverlo reduciendo globalmente la fuente o escondiendo contenido. Referencia: [WCAG 2.2 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

1. Levantar app y abrir desde Docker Desktop o http://127.0.0.1:8080: debe llegar a http://localhost:8080 antes de mostrar el formulario. Hacer un alta, comprobar el primer lugar sin recarga del documento y recargar manualmente para verificar persistencia.
2. Probar obligatorios vacios/solo espacios, nombre con tildes, email con formato incorrecto/espacios/caracteres internacionales, email repetido variando mayusculas y telefonos invalidos/repetidos. Un duplicado debe indicar que ya esta registrado, sin presentar una correccion de formato. Verificar resumen, error visible, foco y conservacion de otros campos; al corregir, restaurar la ayuda y retirar solo los errores resueltos.
3. Superar ocho contactos, navegar a pagina dos y agregar otro; comprobar retorno al inicio y foco en la tarjeta nueva.
4. Abrir dos ventanas. Agregar en una y comprobar la actualizacion en la otra al volver o tras 30 segundos activos. Revisar tambien Alt+Tab real y pausa al ocultar la pestana.
5. Recorrer el formulario solo con teclado, usar el enlace de salto y comprobar movil/texto ampliado. Si se dispone, revisar Safari real, dispositivo fisico y lector de pantalla.
6. Repetir el circuito desde el dominio HTTPS publico con sesion privada antes de entregar, despues de cualquier cambio final de codigo o configuracion. Verificar cookies, origen, permisos, persistencia y cuota efectiva detras del proxy.

## Evidencia y cierre

Conservar comandos/resultados, commit verificado, entorno y limitaciones en el reporte de pruebas o PR correspondiente. Los reportes de Playwright quedan en playwright-report/ y test-results/, fuera de Git; no guardar secretos ni contactos reales en capturas o logs.

Axe sin violaciones no demuestra conformidad completa con WCAG; WebKit no sustituye Safari real. Las pruebas funcionales no son un benchmark, pentest ni garantia de alta disponibilidad. No afirmar pruebas manuales o publicas que no se hayan realizado.

Cerrar el cambio solo cuando los checks pertinentes pasen y los requisitos tengan evidencia. Para la entrega, verificar ademas los enlaces reales, database/schema.sql, README con el despliegue y PROCESO_IA revisado. Las guias de [arquitectura](ARQUITECTURA.md), [revision de funciones](REVISION_FUNCIONES.md) y [despliegue del README](../README.md#despliegue-en-railway) completan estas reglas.
