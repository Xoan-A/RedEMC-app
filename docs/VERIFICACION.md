# Evidencia de verificación local

Ejecuciones: **27 y 28 de noviembre de 2026**, Uruguay. Esta evidencia corresponde a ejecución local real, no a una publicación. La última regresión, tras separar funciones y renderizado, se detalla abajo; la auditoría de dependencias, el reinicio de persistencia y la prueba de PORT corresponden a la ejecución inicial del día 27.

## Entorno

- Windows/PowerShell, Docker Desktop con contenedores Linux.
- PHP 8.4.28, Apache 2.4.71 y MySQL 8.4.13.
- Node 22.14.0, Playwright 1.65.1.
- @axe-core/playwright 4.14.1 como herramienta de desarrollo para auditoría automatizada.
- Bootstrap 5.3.9 y jQuery completo 4.1.0, servidos localmente con licencias.
- Chromium 159.0.8154.6, Firefox 159.0 y WebKit 27.2 provistos por Playwright.

Se verificó tanto el entorno inicial como un segundo proyecto Compose redemc-cleancheck con volumen/base nuevos y puertos 18080/18081. Las pruebas no usaron SQLite ni la base normal de contactos.

Tras incorporar los contadores también se verificó su inicialización y sus permisos desde una base nueva mediante redemc-rate-initcheck: 112 aserciones sin fallas. El proyecto temporal se detuvo y sus contenedores se retiraron, conservando el volumen.

## Resultados

| Verificación | Resultado | Evidencia reproducible |
| --- | --- | --- |
| Sintaxis PHP | Sin errores en todos los archivos PHP propios. | docker compose --profile test run --rm tests bin/lint.php |
| Sintaxis JavaScript | app.js y people-view.js sin errores; validation.js también se carga en los tests de reglas. | node --check public/assets/js/app.js y node --check public/assets/js/people-view.js |
| PHP/MySQL | **112 aserciones, 0 fallas.** | docker compose --profile test run --rm tests |
| Validación JavaScript | **49 casos, 0 fallas.** | npm run test:validation |
| Contrato HTTP y concurrencia | **17 pruebas reportadas, 0 fallas**: dos grupos y 15 subcasos. | npm run test:api |
| Navegador | **102 casos, 0 fallas**: 34 escenarios por cada motor. | npm run test:e2e |
| Accesibilidad automatizada | **12 análisis axe sin violaciones detectadas**, incluidos en los seis casos de accesibilidad de la suite de navegador. | tests/e2e/accessibility.spec.cjs |
| Assets/licencias | 4 archivos verificados por SHA-384. | npm run vendor:verify |
| Dependencias Node | npm audit informó 0 vulnerabilidades conocidas en esta ejecución. | npm audit |
| Persistencia | Registro recuperado tras reiniciar app-test y consultar con sesión nueva. | tests/api/persistence.cjs create/check |
| Puerto de hosting | PORT=9090 aceptado; healthcheck con DB devolvió HTTP 200. | tests/port-smoke.sh |
| Git/README | main conserva el commit inicial; README sin diferencias frente a main. | git diff main -- README.md |

El chequeo de npm no cubre por sí solo PHP, imágenes Docker ni las bibliotecas copiadas como assets; no equivale a una auditoría de seguridad completa.

## Casos cubiertos

- Nombre Unicode, NFC, espacios, longitud, caracteres prohibidos y payload HTML.
- Email ASCII con símbolos válidos/apóstrofe/+tag; longitudes y dominios inválidos; rechazo explícito de EAI/IDN directo.
- Teléfono ausente, vacío, formato uruguayo, prefijo/longitud, espacios, guiones, +598, dígitos no ASCII y newline final.
- Tipos incorrectos, JSON malformado, campos desconocidos, métodos, tamaño del cuerpo y parámetros de página.
- Email repetido con distinto casing, teléfono repetido, conflictos de ambos campos y coincidencias fuera de la página visible.
- Solicitudes concurrentes con sesiones distintas: un alta y un conflicto para el mismo email/teléfono.
- Múltiples NULL en teléfono, fecha asignada por DB, repetición del esquema sin pérdida de registros.
- 17 filas paginadas como 8/8/1, sin repeticiones, página fuera de rango y empate de fecha resuelto por id.
- Usuario runtime autorizado para SELECT/INSERT de contactos y rechazado para UPDATE/DELETE/CREATE/DROP sobre ellos. UPDATE/DELETE solo sobre contadores, comprobados al consumir/limpiar cuotas.
- Alta Ajax sin navegación, inserción arriba desde página 2, conservación de valores y prevención de doble envío.
- Falla de red, CSRF renovado sin reenvío automático, falla del GET después de 201 y respuestas antiguas que no pisan el alta.
- Foco en el nuevo primer registro tras 201; conservación al reemplazar el listado, sin robar el foco si el usuario vuelve al formulario; comprobado también en viewport móvil.
- Foco del error real 409 y del 422 simulado después de habilitar los inputs, sin perder valores.
- Actualización de mensajes y aria-invalid al corregir campos, sin requests por tecla, sin perder otros errores ni mover el foco.
- Revalidación al salir de campos previamente rechazados, comparación de duplicados sin distinguir mayúsculas, normalización NFC y conservación de avisos de guardado incierto.
- Reglas automatizables WCAG A/AA mediante axe en estados inicial/error/éxito, móvil y texto al 200%; recorrido de teclado y enlace de salto al contenido principal.
- 413 real de Apache: un único JSON, cabeceras y mensaje, con Content-Length y transferencia chunked. Se incluyen cuerpos de 8–17 KiB, por encima de los límites de Apache y PHP.
- 413 JSON y HTML simulado de infraestructura externa: rechazo claro, valores conservados y ningún reintento de POST ni GET adicional.
- Estados de error/vacío diferenciados y reintento del listado.
- Ausencia de tablas, uso de teclado, asociación de errores, máximo 8 tarjetas y ausencia de requests a assets externos.
- Anchos 320/375/768/1280, texto al 200%, email largo y preferencia de movimiento reducido.
- .env, .git/config, composer.json, bin/, estructura SQL y archivos de src/ (incluidas las nuevas subcarpetas Repository y Security) no accesibles desde la raíz pública.
- Rate limiter: configuración, cuota independiente por método/cliente, expiración, persistencia entre instancias y limpieza acotada de buckets vencidos.
- HTTP 429 con JSON/no-store/Retry-After, cuota compartida entre sesiones, cabeceras reenviadas que no permiten evadirla y 12 POST concurrentes con exactamente 3 altas y 9 rechazos.
- Healthcheck y renovación CSRF disponibles después de agotar cuotas. Healthcheck consulta ambas tablas.
- Refresco después de 30 segundos activos, pausa por pestaña oculta o ventana desenfocada, retorno con un único GET y sin intervalos acumulados.
- Polling sin superposición con GET/POST, conservación de formulario/página/foco/scroll y foco alternativo en el título cuando el registro sale de la página.
- Espera creciente ante fallas y respeto de Retry-After incluso al regresar; POST 429 sin pérdida de datos ni reenvío automático.

## Hallazgos corregidos

El primer lote de 24 casos de navegador pasó. Los casos adicionales detectaron desborde con 320 px/texto al 200%; se corrigió el wrapping de cabecera, títulos y controles. Además una ejecución se inició mientras se recreaban contenedores, provocando fallas de entorno; la verificación final se hizo secuencialmente sobre servicios saludables.

La revisión posterior detectó que el foco de errores del servidor se intentaba aplicar mientras el input seguía deshabilitado. Se reprodujo con una prueba que fallaba y se corrigió habilitando antes de enfocar. A pedido del usuario, el éxito enfoca ahora la nueva primera tarjeta. Los seis escenarios adicionales de foco pasaron en los tres motores.

El primer intento de un ErrorDocument PHP para el 413 concatenó dos respuestas por la interacción con mod_php. Se sustituyó por JSON estático y se impide continuar la respuesta original cuando Apache ya respondió. Las pruebas HTTP comprueban que se parsea un único objeto, incluso con transferencia chunked y cuerpos mayores al límite PHP. La regresión de esa etapa pasó: 86 aserciones PHP/MySQL, 49 casos JS, 13 pruebas HTTP y 57 casos de navegador.

La ampliación posterior verifica que los errores obsoletos se retiren al corregir cada campo sin consultar al servidor. Los casos reales de 409 comprueban que cambiar únicamente el casing del email no oculte el rechazo; un nuevo valor se vuelve a comprobar al guardar. Los errores 422 y los avisos de red tienen casos separados.

La revisión de teclado detectó que el enlace de salto desplazaba la vista sin enfocar el contenido principal. Se añadió tabindex=-1 a main y se comprueba su activación por teclado. WebKit omite enlaces según su [modo de navegación documentado](https://github.com/microsoft/playwright/issues/5609); en Windows, Alt+Tab no cambió ese comportamiento. Una comprobación directa mostró que tabindex=0 explícito en el enlace permite alcanzarlo con Tab. Se aplicó ese atributo y se conserva la prueba de teclado para los tres motores.

La verificación de esa revisión pasó: sintaxis PHP, 86 aserciones PHP/MySQL, 49 casos JS, 13 pruebas HTTP, 4 assets/licencias y 78 casos de navegador. Los cinco escenarios nuevos de feedback y los dos de accesibilidad se ejecutaron en Chromium, Firefox y WebKit. Los 12 análisis axe no detectaron violaciones dentro de las reglas seleccionadas; su alcance y pendientes se detallan abajo.

La actualización posterior incorporó polling activo y rate limiting. Las pruebas exactas de tiempos usan el reloj pausado, evitando sumar tiempo real a los límites de 30 segundos. La revisión detectó que la restauración de scroll heredaba la animación de Bootstrap; se cambió a desplazamiento instantáneo y pasó en los tres motores. La regresión completa final pasó: 112 aserciones PHP/MySQL, 49 casos JS, 17 pruebas HTTP, 4 assets/licencias y 96 casos de navegador.

Para añadir año y hora al texto visible se ejecutaron 12 casos existentes de accesibilidad, teclado y adaptación de pantalla: todos pasaron en Chromium, Firefox y WebKit. Una comprobación puntual adicional por motor usó un navegador configurado en Asia/Tokyo y un registro de 2027-01-01 02:05 UTC: se mostraron correctamente 31 de diciembre de 2026, 23:05 de Uruguay, conservando el ISO completo en datetime. Se verificaron anchos de 1280/768/375/320 px y texto al 200% sin desbordamiento horizontal. Esta revisión de presentación no repitió la suite completa de la etapa anterior.

El 28/11/2026 se reorganizó src/ con namespaces PSR-4 y se ajustaron los imports y la ruta del archivo de reglas. La primera ejecución PHP detectó un import faltante de ConflictException en PersonService; se corrigió y se reconstruyó la imagen antes de las pruebas HTTP/navegador. La regresión final pasó: lint PHP, 112 aserciones PHP/MySQL, 49 casos JS, 17 pruebas HTTP, 4 assets/licencias y 96 casos de navegador en Chromium, Firefox y WebKit, incluidos los 12 análisis axe. Se amplió el caso HTTP existente para comprobar las nuevas rutas internas, bootstrap y composer.json; todos devuelven 403/404. README sin diferencias frente a main. No se repitieron npm audit, reinicio de persistencia ni PORT=9090 en esta revisión de estructura.

Se inspeccionaron capturas reales de escritorio y móvil generadas por Playwright. Reportes/capturas se conservan localmente en playwright-report/ y test-results/ y no se versionan.

La revisión de funciones posterior del 28/11/2026 extrajo people-view.js y separó etapas GET/POST y validación de campos sin cambiar contratos. La primera corrida de navegador tuvo 101 éxitos y una diferencia intermitente de scroll de 2 px en Chromium. Una comparación instrumentada reprodujo la misma diferencia con el app.js anterior: scrollTo restauraba 400 y el navegador podía terminar en 398. Con movimiento reducido, seis ejecuciones por versión conservaron 400. Se aisló la preparación de ese escenario de las animaciones nativas usando reducedMotion=reduce, manteniendo la igualdad exacta y cero reintentos. Pasaron cinco repeticiones por motor (15 casos). No se cambió el CSS de producción para resolverlo.

La regresión final de funciones pasó: lint PHP, comprobación de sintaxis JS, 112 aserciones PHP/MySQL, 49 casos JS, 17 pruebas HTTP, 4 assets/licencias y 102 casos de navegador, incluidos 12 análisis axe. Los seis casos nuevos corresponden a dos escenarios en tres motores: fecha de Uruguay con cambio de año desde contexto Asia/Tokyo y texto API sin interpretación HTML. No se repitieron npm audit, reinicio de persistencia ni PORT=9090 en esta etapa. La evaluación completa está en [REVISION_FUNCIONES.md](REVISION_FUNCIONES.md).

## Límites y pendientes

- No se ejecutó en Safari real, móviles físicos ni lectores de pantalla. WebKit y emulación de viewport no sustituyen esas verificaciones.
- La visibilidad/foco de ventana y los intervalos se simularon con eventos y reloj de Playwright; no se realizó una prueba física de Alt+Tab en cada sistema operativo.
- El limiter usa REMOTE_ADDR; la identidad y las cuotas efectivas detrás del proxy público están pendientes de validación al desplegar. No se afirma protección contra ataques distribuidos ni mayor capacidad de procesamiento.
- Axe comprueba un subconjunto automatizable de accesibilidad; cero violaciones detectadas no equivale a conformidad completa con WCAG.
- No se hicieron pruebas de carga a gran escala, pentest ni auditoría exhaustiva de dependencias/infraestructura. El índice, límite SQL y pruebas de concurrencia comprueban decisiones concretas para esta escala.
- La simulación de fallas de red/GET/CSRF se realizó mediante interceptación de Playwright; no se afirma haber provocado una caída física de MySQL.
- No se conectaron GitHub/Railway, no se ejecutó la CI en GitHub y no se hizo prueba desde un dominio público.
- O-20 permanece diferido: el README está congelado por el usuario. El contenido de preparación vive en docs/DESPLIEGUE.md.
- PROCESO_IA.md requiere revisión personal del postulante antes de la entrega.
