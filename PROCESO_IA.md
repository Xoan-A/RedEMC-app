# Proceso de uso de IA

Estado: registro del trabajo local. La publicación, la prueba desde un dominio público y la revisión personal del postulante están pendientes.

Se utilizó el asistente de IA de esta sesión para interpretar la consigna, investigar fuentes públicas, discutir alcance, implementar PHP/JavaScript/CSS, configurar Docker y escribir/ejecutar pruebas. La IA utilizó terminal, navegación web y la guía de Sites para implementación/revisión local. No se utilizaron imágenes generadas ni otros asistentes declarados sin haberlos usado.

## Prompts clave

Extractos literales de instrucciones reales del usuario:

1. “Crea un plan detallado de como implementar la siguiente consigna”.
2. “evalua si realmente es posible implementar todo para aceptar tildes o mas caracteres sin sobrecomplicar algo simple y si esta decision realmente aporta al producto que piden”.
3. “ok por ahora implementa todo paso a paso asumiendo ascii”.

La instrucción de implementación también exigió pruebas, principios/patrones y commits semánticos en develop. Después se indicó mantener el README sin cambios posteriores al primer commit; por eso la documentación detallada está en docs/.

## Propuesta corregida y motivo

La IA recomendó inicialmente priorizar emails internacionales. Al revisar el costo real se corrigió esa recomendación: no basta con aceptar tildes en la regex; hay que coordinar la validación del input, la comparación de dominios y la unicidad. Para el alcance de esta prueba no había una necesidad de producto demostrada que justificara priorizarlo. El usuario decidió asumir ASCII por ahora, conservando símbolos tradicionales válidos como + y apóstrofe. El nombre sí admite tildes y ñ.

Las pruebas también detectaron un desborde a 320 px con texto al 200%; se corrigió el layout flexible y se verificó nuevamente. Una primera ejecución adicional coincidió por error con la recreación de contenedores: el orden de verificación se corrigió para probar sobre un entorno estable.

## Aprendizaje técnico del trabajo

Una consulta previa de duplicados no garantiza unicidad frente a dos solicitudes simultáneas: la restricción UNIQUE de MySQL es la autoridad final. Guardar el teléfono ausente como NULL permite varios contactos sin teléfono, manteniendo unicidad para los informados. También se distinguió un INSERT fallido de una respuesta perdida después de guardar: la interfaz conserva datos y evita confirmar algo incierto.

Antes de entregar, el postulante debe revisar este registro y expresar con sus palabras su aprendizaje personal. Los resultados y límites de pruebas están en docs/VERIFICACION.md; no se presenta WebKit como Safari real ni la configuración preparada como un despliegue ya realizado.
