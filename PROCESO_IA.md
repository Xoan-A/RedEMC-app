# Proceso de uso de IA

La aplicacion esta publicada en Railway. Este documento describe el uso de IA durante el trabajo.

## Herramienta y uso

Use Codex 6.1 Sol desde VS Code para analizar la consigna, armar el plan y los archivos de requerimientos y decisiones. Tambien lo use para implementar, revisar el codigo, configurar Docker y preparar y ejecutar pruebas. Fui ajustando las propuestas para mantener el alcance y entender el motivo de cada decision.

## Prompts que me sirvieron

Estos son resumenes adaptados de los pedidos que hice, no copias literales:

1. "Crea un plan detallado para implementar la consigna. Diferencia lo obligatorio, los extras que aportan valor y lo que se puede dejar afuera. Crea archivos de plan y requerimientos, explicando por que incluir cada extra, y registra las decisiones tomadas y pendientes."

2. "Evalua todas las funciones, especialmente las de [app.js](public/assets/js/app.js). Revisa si conviene refactorizar o extraer subfunciones teniendo en cuenta responsabilidad unica, separacion de responsabilidades y evitar duplicacion. Aplica los cambios que simplifiquen el codigo y verifica con pruebas que no cambie el comportamiento."

3. "Implementa paso a paso usando ASCII para los emails. Toma como referencia los requerimientos, el plan y las decisiones registradas en los archivos .md. Prioriza prolijidad, escalabilidad, eficiencia y seguridad. Proba cada parte antes darla por completada y actualiza las decisiones cuando se defina algo nuevo."

## Algo que corregi o deje afuera

La IA propuso priorizar emails internacionales. Pedi revisar su aporte y decidi usar ASCII por ahora, evitando ampliar la validacion, normalizacion y unicidad, para este sistema no parecía tener sentido enfocarme en aceptar todo tipo de mail existente. Los nombres mantienen tildes y "ñ", como pide la consigna.

Tambien deje afuera un codigo QR para acceder a la demo, porque no mejora el ingreso ni el listado. Evalue usar colas, pero preferi mantener el alta sincrona: primero se guarda en MySQL y despues se confirma el resultado. Una cola agregaria estados pendientes, reintentos y mantenimiento. Tendria sentido para tareas futuras como notificaciones, sin demorar el guardado principal.

## Lo que aprendi

Me sirvio organizar los requerimientos, el plan y las decisiones en archivos .md, y marcar referencias entre ellos y el codigo. Eso permite dar contexto a los agentes y orientar el trabajo sin repetir todo en cada prompt. Tambien es necesario mantener esos archivos actualizados y diferenciar lo que se propuso, lo que se implemento y lo que realmente se probo.

Por mas simple que sea un sistema, se pueden aplicar medidas de seguridad y dejar el codigo preparado para extenderlo y crecer. Pero cada medida tiene un costo en tiempo, pruebas, recursos y mantenimiento. Aprendi a evaluar si ese costo se justifica para el problema, en vez de agregar herramientas o infraestructura solo porque estan disponibles.
