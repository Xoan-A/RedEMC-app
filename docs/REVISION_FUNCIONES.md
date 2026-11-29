# Reglas para revisar funciones y refactorizar

Aplicar esta guia al codigo propio de public/assets/js/, src/, entradas PHP y herramientas del proyecto. Revisar dependencias de terceros mediante sus versiones, licencias y avisos; no editar Bootstrap/jQuery para adaptar el comportamiento de la aplicacion.

## Cuando conviene separar una funcion

- Identificar primero el resultado que debe producir y el contrato que debe conservar.
- Extraer una funcion cuando mezcle tareas que puedan nombrarse y entenderse de forma independiente: construir DOM, validar un campo, coordinar una solicitud o aplicar su resultado.
- Revisar responsabilidad unica, separacion de responsabilidades, dependencias explicitas y duplicacion antes de mover codigo.
- Preferir nombres que indiquen la accion y datos de entrada/salida claros. Mantener privados los helpers que no formen parte del contrato de otro modulo.
- Usar cantidad de lineas, anidamiento y repeticion como senales para revisar, sin imponer limites mecanicos.
- Conservar juntas las secuencias cortas de una sola operacion, especialmente si el orden protege seguridad o concurrencia. No crear helpers que solo obliguen a saltar entre archivos sin aclarar el flujo.
- Evaluar las abstracciones por su aporte al problema. No crear una clase por helper, repositorios CRUD genericos, una maquina de estados adicional o un framework para ahorrar unas pocas llamadas.

Un refactor puede aumentar las lineas totales por declaraciones y llamadas. Evaluar si facilita entender y cambiar el codigo, no si reduce su longitud. Si se quiere cambiar funcionalidad, explicitarlo y verificarlo como un cambio distinto.

## Limites de responsabilidad en JavaScript

| Parte | Regla de mantenimiento |
| --- | --- |
| people-view.js | Construir tarjetas y paginacion visual, presentar fecha/iniciales y conservar el foco del listado. Recibir estado explicito; no consultar la API ni modificar el estado de las solicitudes. Usar text() para datos recibidos y conservar datetime completo. |
| app.js: renderList | Coordinar la vista y los controles sin volver a construir tarjetas dentro del coordinador. |
| app.js: listPage y etapas GET | Mantener juntas la version de solicitud y su cancelacion. Verificar que una respuesta siga vigente antes de aplicar exito, error o finalizacion. Separar preparacion, resultado y cierre cuando facilite leer el flujo. |
| app.js: submitPerson y etapas POST | Separar validacion previa, envio, resultado y finalizacion. Mantener el destino de foco local al POST y habilitar los campos antes de enfocarlos. No agregar reenvios automaticos ni confirmar un resultado incierto. |
| Sesion y errores de red | Mantener recuperacion de sesion separada del guardado. Renovar el token conservando valores y dejar el reenvio como accion consciente del usuario. |
| Preparacion del formulario | Mantener su carga y reintento separados de la recuperacion del listado. Paginar o refrescar no debe ocultar su boton; evitar descargas simultaneas y conservar valores/foco al recuperar. |
| Alta propia y datos del listado | Centralizar anteposicion, deduplicacion por ID y limite de ocho tarjetas. Conservar el alta confirmada si falla su GET posterior, sin fijarla para siempre en el refresco automatico. |
| Polling y actividad | Mantener una sola autoridad sobre timer, loading/saving y bloqueos. Centralizar su cancelacion; no duplicar flags en otro modulo ni acumular intervalos al regresar. |
| Feedback del formulario | Mantener juntos campo rechazado, valor normalizado, mensaje y resumen. No anticipar errores nuevos al escribir ni convertir validacion local en confirmacion de unicidad. |
| Helpers y eventos breves | Conservar callbacks cortos proximos al registro de eventos. Nombrar los handlers con flujos mayores. No crear un wrapper por cada llamada jQuery. |
| validation.js | Mantener validacion pura, sin DOM ni red. Reunir resultados en validate y separar reglas con varias ramas por campo. Conservar normalizacion y coincidencia completa de regex. |

Mantener orden de scripts con defer: jQuery, validation.js, people-view.js y app.js. Antes de cambiar modulos, comprobar que se carguen en ese orden y que no se agreguen dependencias o requests externos sin necesidad.

## Limites de responsabilidad en PHP

| Parte | Regla de mantenimiento |
| --- | --- |
| PersonController | Seleccionar metodo HTTP y delegar GET/POST en handlers claros. Mantener paginacion, CSRF y traduccion de errores en el limite HTTP. No mover SQL al controlador. |
| PersonValidator | Validar tipos antes de procesar strings, normalizar, reunir errores en orden estable y producir PersonData. Extraer reglas complejas por campo; no fragmentar condiciones simples sin beneficio. |
| PersonService | Coordinar el caso de uso con dependencias por constructor y contrato PersonStore. No depender directamente de PDO ni convertirlo en una capa de reenvios genericos. |
| PersonRepository | Mantener SQL parametrizado, serializacion y paginacion. Conservar manejo de UNIQUE frente a carreras y lectura del registro persistido. No generar SQL dinamico para reemplazar consultas pequenas y claras. |
| Http | Mantener explicito el orden media type, lectura acotada, control de respuesta ya emitida, limite y JSON objeto. No dispersar las guardas que evitan duplicar el 413. |
| Config y Database | Separar lectura/validacion de entorno de construccion de PDO. No introducir una clase generica de configuracion por cada lector local. |
| Csrf | Separar inicio de sesion, token/liberacion y verificacion. Conservar comprobaciones de origen y token y liberar bloqueo antes de operar con la DB. |
| RateLimiter | Mantener en la misma conexion la secuencia de limpieza, incremento atomico y lectura del resultado. Considerar LAST_INSERT_ID al mover codigo; no introducir otra consulta que altere su valor entre operaciones dependientes. |
| RateLimitPolicy | Validar cuotas y elegir politica por metodo. No unificar lectores con Config si tienen contratos y defaults diferentes. |
| DTO y excepciones | Mantener objetos pequenos e inmutables cuando corresponda. No agregar jerarquias si solo sirven para anticipar casos inexistentes. |
| bootstrap y entradas publicas | Mantener el autoload PSR-4 y la composicion de dependencias. Las clases reutilizables deben quedar fuera de public; el HTML pertenece a la pagina/vista. |

Si una responsabilidad crece, revisar estos limites con evidencia. Las carpetas y reglas no deben impedir una mejora justificada, pero el cambio debe explicar su motivo y conservar o redefinir explicitamente los contratos afectados.

## Herramientas y pruebas

- Mantener los scripts CLI enfocados en una tarea. No construir una arquitectura de comandos para scripts pequenos.
- Dejar los helpers de pruebas proximos a sus escenarios mientras sean claros. Compartirlos cuando exista una politica realmente comun, sin crear un helper generico lleno de opciones.
- Probar resultados observables y riesgos del cambio, sin exportar funciones privadas ni comprobar solo que un helper llama a otro.
- Mantener fixtures PHP/JS y pruebas de concurrencia, respuestas antiguas, foco, feedback, polling y accesibilidad.
- Verificar presentacion de fecha completa de Uruguay desde otra zona y que el contenido recibido se trate como texto. Un GET interceptado comprueba la vista, no la aceptacion de esos datos por el backend.
- Aplicar [VERIFICACION.md](VERIFICACION.md) y ampliar pruebas solo si aparece un comportamiento nuevo o un riesgo que no este cubierto.

## Secuencia de trabajo

1. Leer requerimientos y [ARQUITECTURA.md](ARQUITECTURA.md); identificar dependencias y estados que toca la funcion.
2. Definir que problema concreto mejora el refactor y que comportamiento debe conservar.
3. Revisar pruebas existentes; si hay un defecto, reproducirlo antes de corregirlo. Agregar cobertura cuando falte para un riesgo real.
4. Hacer extracciones pequenas, actualizar imports/rutas/carga de scripts y conservar una sola autoridad por estado.
5. Ejecutar sintaxis y pruebas pertinentes. Ante fallas intermitentes, investigar su causa sin suavizar aserciones o agregar reintentos para ocultarlas.
6. Revisar diff, contratos, seguridad y accesibilidad. Actualizar las reglas/documentacion si cambia una decision y realizar un commit semantico con verificaciones concretas.

No dar un refactor por terminado solo porque el codigo compila: confirmar que el formulario guarda, el listado refleja el alta y los errores conservan los datos y el foco esperado.
