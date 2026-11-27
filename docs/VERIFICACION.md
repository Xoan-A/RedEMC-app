# Evidencia de verificación local

Fecha: **27 de noviembre de 2026**, Uruguay. Esta evidencia corresponde a ejecución local real, no a una publicación.

## Entorno

- Windows/PowerShell, Docker Desktop con contenedores Linux.
- PHP 8.4.28, Apache 2.4.71 y MySQL 8.4.13.
- Node 22.14.0, Playwright 1.65.1.
- Bootstrap 5.3.9 y jQuery completo 4.1.0, servidos localmente con licencias.
- Chromium 159.0.8154.6, Firefox 159.0 y WebKit 27.2 provistos por Playwright.

Se verificó tanto el entorno inicial como un segundo proyecto Compose redemc-cleancheck con volumen/base nuevos y puertos 18080/18081. Las pruebas no usaron SQLite ni la base normal de contactos.

## Resultados

| Verificación | Resultado | Evidencia reproducible |
| --- | --- | --- |
| Sintaxis PHP | Sin errores en todos los archivos PHP propios. | docker compose --profile test run --rm tests bin/lint.php |
| PHP/MySQL | **86 aserciones, 0 fallas.** | docker compose --profile test run --rm tests |
| Validación JavaScript | **49 casos, 0 fallas.** | npm run test:validation |
| Contrato HTTP y concurrencia | **13 pruebas reportadas, 0 fallas**: un grupo y 12 subcasos. | npm run test:api |
| Navegador | **57 casos, 0 fallas**: 19 escenarios por cada motor. | npm run test:e2e |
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
- Usuario runtime autorizado para SELECT/INSERT y rechazado para UPDATE/DELETE/CREATE/DROP.
- Alta Ajax sin navegación, inserción arriba desde página 2, conservación de valores y prevención de doble envío.
- Falla de red, CSRF renovado sin reenvío automático, falla del GET después de 201 y respuestas antiguas que no pisan el alta.
- Foco en el nuevo primer registro tras 201; conservación al reemplazar el listado, sin robar el foco si el usuario vuelve al formulario; comprobado también en viewport móvil.
- Foco del error real 409 y del 422 simulado después de habilitar los inputs, sin perder valores.
- 413 real de Apache: un único JSON, cabeceras y mensaje, con Content-Length y transferencia chunked. Se incluyen cuerpos de 8–17 KiB, por encima de los límites de Apache y PHP.
- 413 JSON y HTML simulado de infraestructura externa: rechazo claro, valores conservados y ningún reintento de POST ni GET adicional.
- Estados de error/vacío diferenciados y reintento del listado.
- Ausencia de tablas, uso de teclado, asociación de errores, máximo 8 tarjetas y ausencia de requests a assets externos.
- Anchos 320/375/768/1280, texto al 200%, email largo y preferencia de movimiento reducido.
- .env, .git/config, src/, bin/ y estructura SQL no accesibles desde la raíz pública.

## Hallazgos corregidos

El primer lote de 24 casos de navegador pasó. Los casos adicionales detectaron desborde con 320 px/texto al 200%; se corrigió el wrapping de cabecera, títulos y controles. Además una ejecución se inició mientras se recreaban contenedores, provocando fallas de entorno; la verificación final se hizo secuencialmente sobre servicios saludables.

La revisión posterior detectó que el foco de errores del servidor se intentaba aplicar mientras el input seguía deshabilitado. Se reprodujo con una prueba que fallaba y se corrigió habilitando antes de enfocar. A pedido del usuario, el éxito enfoca ahora la nueva primera tarjeta. Los seis escenarios adicionales de foco pasaron en los tres motores.

El primer intento de un ErrorDocument PHP para el 413 concatenó dos respuestas por la interacción con mod_php. Se sustituyó por JSON estático y se impide continuar la respuesta original cuando Apache ya respondió. Las pruebas HTTP comprueban que se parsea un único objeto, incluso con transferencia chunked y cuerpos mayores al límite PHP. La regresión completa final pasó: 86 aserciones PHP/MySQL, 49 casos JS, 13 pruebas HTTP y 57 casos de navegador.

Se inspeccionaron capturas reales de escritorio y móvil generadas por Playwright. Reportes/capturas se conservan localmente en playwright-report/ y test-results/ y no se versionan.

## Límites y pendientes

- No se ejecutó en Safari real, móviles físicos ni lectores de pantalla. WebKit y emulación de viewport no sustituyen esas verificaciones.
- No se hicieron pruebas de carga a gran escala, pentest ni auditoría exhaustiva de dependencias/infraestructura. El índice, límite SQL y pruebas de concurrencia comprueban decisiones concretas para esta escala.
- La simulación de fallas de red/GET/CSRF se realizó mediante interceptación de Playwright; no se afirma haber provocado una caída física de MySQL.
- No se conectaron GitHub/Railway, no se ejecutó la CI en GitHub y no se hizo prueba desde un dominio público.
- O-20 permanece diferido: el README está congelado por el usuario. El contenido de preparación vive en docs/DESPLIEGUE.md.
- PROCESO_IA.md requiere revisión personal del postulante antes de la entrega.
