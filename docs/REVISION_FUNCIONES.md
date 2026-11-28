# Revisión de funciones y refactor

Fecha: 28/11/2026. Alcance: código propio de ejecución en public/assets/js/, src/ y entradas PHP públicas; revisión de scripts CLI y auxiliares de pruebas. No se modifica código de Bootstrap/jQuery. No se añaden funcionalidades de producto.

## Criterio

Se separa una función cuando combina tareas que pueden nombrarse y entenderse de forma independiente: construir DOM, coordinar una solicitud, aplicar su resultado o validar un campo. La cantidad de líneas es una señal para revisar, no una regla automática. Se conservan juntas las secuencias cortas que expresan una sola operación, especialmente cuando el orden protege concurrencia o seguridad.

El refactor puede aumentar las líneas totales por declaraciones y llamadas. El beneficio buscado es reducir responsabilidades y anidamiento por función, manteniendo dependencias explícitas. No se crea una clase para cada helper ni una biblioteca genérica de solicitudes.

## JavaScript

| Funciones o flujo revisado | Decisión y motivo |
| --- | --- |
| Antiguo render de app.js | Extraer a people-view.js. La vista construye tarjetas y paginación, presenta fecha/iniciales y conserva el foco del listado. Recibe un estado explícito y no consulta la API ni modifica el estado de negocio. |
| people-view: initials, personCard, renderPagination, render, focusPerson | Cada una expresa una tarea visual. Solo render/focusPerson son públicos; los constructores de DOM quedan privados. Los datos se insertan con text(), conservando datetime completo y zona America/Montevideo. |
| app: renderList | Coordina el estado que recibe la vista y la actualización de controles; no construye tarjetas. |
| app: listPage y callbacks GET | Mantener número de solicitud y cancelación en listPage; separar beginListRequest, applyListResponse, listFailed y finishListRequest. Las guardas de respuestas antiguas permanecen antes de ejecutar cada helper. |
| app: submit anónimo y callbacks POST | Nombrar submitPerson; separar savePerson, saveSucceeded, saveFailed y finishSave. El destino de foco es local a ese POST y se aplica al habilitar controles. No se agregan reenvíos automáticos. |
| app: renovación de sesión | recoverSession reúne sus avisos y la renovación; renewToken sigue haciendo una sola petición y actualizando el token. |
| app: anteponer alta/pinned | prependPerson concentra quitar duplicados por ID y limitar la lista. Se usa tanto al confirmar el alta como al recibir el GET posterior. |
| app: scheduleRefresh, refreshList, activityChanged | Conservar funciones separadas y el estado del temporizador en app, junto a loading/saving. Extraer cancelRefresh para centralizar cancelación y limpieza de la referencia. No añadir otra máquina de estados ni duplicar flags en un módulo de polling. |
| app: isPageActive, retrySeconds | Conservar helpers pequeños; ya expresan una condición o política concreta. Intervalo, backoff máximo y tamaño de página tienen constantes con nombre. |
| app: clearErrors, fieldError, validateForm, feedbackValue, fieldErrors, reviewField | Conservar agrupadas: coordinan feedback local/servidor, valor rechazado y resumen. reviewField es un flujo corto y no necesita un módulo con callbacks a todos los estados de app. Se centraliza la lista de campos. |
| app: status, controls, loadRules | Conservar: cada una actualiza un estado concreto o carga un recurso pequeño. No crear un helper por cada llamada a jQuery. |
| app: handlers de input/blur, paginación, retry y ciclo de página | Mantener callbacks breves junto al registro de eventos. El handler submit se nombra porque contiene un flujo mayor. pagehide usa cancelRefresh; pageshow conserva el tratamiento de BFCache. |
| validation.js: validate, matches | validate normaliza y reúne errores; matches conserva el consumo completo de la expresión regular. Se extraen nameError y emailError porque sus reglas tienen varias ramas. El teléfono sigue siendo una condición simple dentro del resultado. |

Orden de scripts con defer: jQuery, validation.js, people-view.js y app.js. No se añade npm al runtime, bundler, peticiones externas ni nuevas dependencias. El tamaño de página visual sigue fijado en 8, coherente con el backend; no se convierte en preferencia del usuario.

## PHP

| Clase y métodos revisados | Decisión y motivo |
| --- | --- |
| PersonController: constructor, handle | handle selecciona método; listPeople valida paginación y responde; createPerson verifica CSRF, lee el cuerpo y traduce errores. Se separan GET y POST sin router ni cambio de contrato. |
| PersonValidator: constructor, validate, matches | Constructor y matches permanecen pequeños. validate conserva normalización, orden de errores y DTO; se extraen assertStringFields, nameError y emailError. El teléfono sigue como condición breve. No cambian regex ni mensajes. |
| PersonService: constructor, create, list | Sin cambios: coordina el caso de uso y depende de PersonStore. No necesita subfunciones que solo reenvíen una llamada ya clara. |
| PersonRepository: constructor, conflicts, create, paginate, serialize | Sin cambios: cada método representa una operación de persistencia. conflicts tiene dos consultas parametrizadas explícitas; no generar SQL dinámico para ahorrar pocas líneas. create conserva manejo de UNIQUE y lectura del registro guardado. paginate mantiene SQL y metadatos juntos. |
| Http: securityHeaders, json, error, body | Sin cambios: el cuerpo se procesa en orden media type → lectura acotada → control de respuesta emitida → tamaño → JSON objeto. Dividir este flujo corto dispersaría las guardas del 413. |
| Config: constructor, fromEnvironment y lector local | Sin cambios: lectura/validación de un objeto de configuración. El lector local no justifica otra clase de entorno. |
| Database: connect | Sin cambios: configura una conexión PDO y su zona UTC. |
| Csrf: start, token, verify | Sin cambios: configuración de sesión, generación/liberación y verificación ya están separados. Mantener verificaciones de origen/token explícitas. |
| RateLimiter: constructor, retryAfter | Sin cambios: validación, limpieza acotada, incremento atómico y lectura del resultado en la misma conexión. Mantener cerca la explicación de LAST_INSERT_ID evita ocultar su dependencia del orden. |
| RateLimitPolicy: constructor, fromEnvironment/lector y forMethod | Sin cambios: configuración de cuotas y selección por método. No compartir el lector con Config: tienen reglas y defaults distintos. |
| PersonData, ValidationException, ConflictException | Sin cambios: DTO, error con campos y especialización mínima. No hay lógica extensa que dividir. |
| bootstrap y entradas index/api | Sin cambios funcionales. bootstrap carga clases; los endpoints componen dependencias. index añade el script de vista, manteniendo HTML fuera de las clases de aplicación. |

## Herramientas y pruebas

bin/lint.php, bin/migrate.php y bin/vendor-assets.mjs mantienen flujos CLI pequeños de una sola tarea; no se crea una arquitectura adicional de comandos. Los helpers de pruebas siguen próximos a sus escenarios: comparten intención dentro de cada archivo y no se crea un helper genérico con múltiples opciones para ahorrar llamadas simples.

La verificación se centra en resultados observables, sin exportar funciones privadas para probar que se llaman entre sí. Se conserva la suite de reglas compartidas PHP/JS y la regresión HTTP/navegador de errores, concurrencia, foco, feedback, polling y accesibilidad. Se añaden dos escenarios de presentación por motor: fecha de Uruguay con cambio de año en un navegador configurado en Tokio, y contenido de API mostrado como texto sin interpretar HTML. Este último intercepta GET para probar la defensa de la vista; no afirma que PHP acepte esos datos inválidos.

La primera regresión detectó una diferencia intermitente de 2 px en el caso de scroll de Chromium. La instrumentación comparó el app.js anterior y el refactor: ambos restauraban 400 px mediante scrollTo y podían terminar en 398 después. Con movimiento reducido, seis comparaciones por versión conservaron 400. El escenario de polling ahora usa reducedMotion=reduce para aislar su preparación de las animaciones nativas de foco/scroll con el reloj pausado; se mantiene la igualdad exacta de posición y no se añaden reintentos. No se cambia CSS ni el comportamiento de producción para acomodar la prueba.

Resultado final: 112 aserciones PHP/MySQL, 49 casos JS, 17 pruebas HTTP y 102 casos de navegador sin fallas; lint/sintaxis y 4 assets/licencias verificados. El escenario de scroll pasó además cinco veces por motor. Resultados reales y limitaciones en [VERIFICACION.md](VERIFICACION.md). README, publicación y conexiones cloud siguen diferidos.
