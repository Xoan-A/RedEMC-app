# Carga local acotada

## Entorno y método

Ejecución sobre el código de aplicación de 8a94583 y la herramienta local agregada en esta revisión. Windows x64, Node 22.14.0, 12 CPU lógicas y 15,87 GiB de RAM del host; Docker Desktop con contenedores Linux, PHP 8.4.28/Apache y MySQL 8.4.13. Docker informó 7,695 GiB disponibles para sus contenedores. Sin límites CPU/RAM propios por servicio.

Se usó exclusivamente app-test, http://localhost:8081 y redemc_test, con credencial de aplicación limitada y limiter activo en 10000 solicitudes por método/ventana. La herramienta rechaza destinos remotos y verifica APP_ENV, base y origen del contenedor antes de enviar carga. No se utilizó Railway ni la base normal.

Dos etapas de lecturas de 30 segundos con 5 y 10 clientes lógicos, cada uno esperando un segundo después de cada respuesta; después, una ráfaga de 20 altas con 5 clientes. Cada cliente de escritura obtuvo su cookie y token CSRF, usó email distinto y omitió teléfono. Las altas no incluyen el tiempo de crear sesiones en sus percentiles. Los clientes comparten la IP vista desde Docker y no representan 10 identidades de red distintas.

La latencia mide desde fetch hasta consumir/validar el JSON; se contabilizan errores y timeouts de 5 segundos. Son solicitudes HTTP a la API, sin navegador ni descarga de assets. No se ejecutaron otros escritores sobre redemc_test durante la medición.

## Resultados observados

| Etapa | Clientes | Solicitudes | HTTP | Fallas | p50 | p95 | Máxima |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| Sesiones CSRF | 5 | 5 | 200 | 0 | 19,21 ms | 52,55 ms | 52,55 ms |
| Lecturas, 30 s | 5 | 148 | 200 | 0 | 8,47 ms | 17,70 ms | 1321,22 ms |
| Lecturas, 30 s | 10 | 300 | 200 | 0 | 10,94 ms | 24,85 ms | 29,59 ms |
| Altas, ráfaga de 0,103 s | 5 | 20 | 201 | 0 | 20,98 ms | 36,93 ms | 37,32 ms |
| Verificación del listado | 1 | 5 | 200 | 0 | 9,11 ms | 10,51 ms | 10,51 ms |

Las 20 altas devolvieron IDs distintos, aumentaron el total en 20 y se encontraron en las primeras tres páginas. No hubo 429, 5xx, errores de contrato ni timeouts. Los rechazos por cuota corresponden a las pruebas funcionales con app-rate-test.

Docker stats tomó 10 muestras por servicio durante las lecturas, sin fallas de recolección:

| Servicio | CPU máxima muestreada | Memoria usada observada |
| --- | ---: | --- |
| PHP/Apache app-test | 10,87% | 33,31–39,02 MiB |
| MySQL | 9,72% | 483,7–484,4 MiB |

El porcentaje usa la convención de Docker; no está normalizado como porcentaje de toda la máquina. El muestreo espaciado no captura todos los picos, especialmente la ráfaga corta de escrituras. MySQL comparte el servidor con la base normal y otros contenedores conservan sus healthchecks.

## Interpretación y límites

La aplicación resolvió este escenario pequeño sin fallas y con persistencia comprobada. Al duplicar los clientes de lectura, el p95 aumentó de 17,70 a 24,85 ms. La lectura de 1321,22 ms se conserva en el resultado; estas métricas no permiten atribuir su causa a PHP, MySQL, Docker o el host.

La consigna no define un objetivo de latencia. Esta comprobación no busca el punto de saturación ni representa carga sostenida, una tabla grande, uso real desde Internet, alta disponibilidad o capacidad de Railway. La tasa de la ráfaga no debe extrapolarse como escrituras sostenibles por segundo. Tampoco compara arquitecturas alternativas.

El resultado no aporta un motivo para separar frontend/API, introducir Redis o encolar altas. Se conserva el servicio conjunto y la confirmación síncrona después de persistir. La justificación y las restricciones de despliegue están en [ARQUITECTURA.md](ARQUITECTURA.md).

La verificación funcional que acompañó esta medición terminó con lint PHP correcto, 168 comprobaciones PHP/MySQL, 55 pruebas JS, 18 de API y 111 de navegador sin fallas ni reintentos. También pasaron la comprobación de PORT=9090, persistencia tras reiniciar app-test y los cuatro assets/licencias locales. npm audit no informó vulnerabilidades en las dependencias Node consultadas; no cubre las imágenes ni equivale a un pentest. Los cuatro servicios locales quedaron saludables. Esta evidencia no se atribuye a un nuevo CI remoto ni a cambios posteriores.

## Reproducción

Con las suites funcionales terminadas y app-test saludable:

~~~text
npm run test:load
~~~

Si cambió TEST_PORT, definir TEST_URL con el origen exacto de app-test. No correr otros escritores/reset de datos a la vez. La herramienta agrega 20 personas sintéticas en redemc_test y termina con código distinto de cero ante errores HTTP/JSON o persistencia incorrecta. El reporte bruto queda en test-results/load-summary.json, sin cookies, tokens ni emails. Las métricas de recursos son auxiliares: revisar resourceErrors y la cantidad de muestras.

Ejecutar Playwright con --output=test-results/e2e-final si se quiere conservar el reporte de carga; el directorio de salida de Playwright se limpia al empezar. No incorporar esta prueba exploratoria a CI como un umbral de rendimiento.
