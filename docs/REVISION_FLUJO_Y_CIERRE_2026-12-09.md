# Revisión del flujo y condiciones de cierre de LABFICAT

Fecha: 9 de diciembre de 2026. Evaluación del código local de DV, requerimientos y referencias remotas actualizadas. Este documento acompaña los cambios de interfaz de esta revisión; no certifica una puesta en producción.

## Cuánto está terminado

Estimación de ingeniería, no cobertura automática ni porcentaje de los 112 RF aprobados:

- **Frontend: aproximadamente 80%, intervalo orientativo 75–85%.** Existen las pantallas principales, formularios, navegación por roles, consulta pública, firma, PDF y Micro. En esta revisión se unificaron las presentaciones de registros. Aún faltan herramientas operativas y pruebas de aceptación del conjunto, especialmente rótulos, ubicaciones, adjuntos y cierre físico.
- **Backend: aproximadamente 70%, intervalo orientativo 65–75%.** El flujo principal ya persiste y funciona en integración. Faltan controles de ciclo de vida, historial de repeticiones, cierre de conservación, adjuntos y completar/verificar integraciones y operación.
- **Preparación para entrega: aproximadamente 60%, intervalo orientativo 50–70%.** Tener una ruta HTTP y una pantalla no demuestra que el laboratorio pueda completar el trabajo, recuperar una copia de seguridad y operar todas las excepciones.

Estos rangos valoran tres dimensiones: implementación visible, conexiones entre módulos y evidencia de funcionamiento. Las pruebas aprobadas se describen debajo. No se ejecutó una aceptación individual de los 112 requisitos; no interpretar 80% como “90 RF aprobados”. Los porcentajes no son una estimación de horas restantes: los pendientes de integridad pesan más que los retoques visuales.

La sensación de que falta mucho tiene una causa concreta: varias piezas existen de forma aislada, pero todavía hay que completar los pasos entre ellas y la salida final. El criterio de terminado debe ser un expediente completo con evidencias y excepciones, no el número de pestañas disponibles.

## Fuentes y diferencia con GitHub

- Requerimientos: `REQUERIMIENTOS_LABORATORIO.docx`, su copia `(2)` y `docs/PRD_LABFICAT_DV.docx`.
- Base local: rama DV, commit `107d571`, más cambios locales anteriores y los de esta revisión.
- Remoto `leon`: `Jhonpi33/LAB_FICAT`, DV en `c1c23f9`. Tiene dos commits adicionales: `26ef44f` y `c1c23f9`, principalmente login, muestras, panel y formulario público embebido. Se consultaron las diferencias; no se fusionaron sobre los cambios locales.
- También se actualizó la referencia de `origin/main` (`jhonpi33/fichero`). Los dos remotos no deben confundirse como una única versión publicada.
- `COBERTURA.md` describe una fase antigua con datos simulados. No sirve para calcular el avance actual.
- El documento distingue RF funcionales y RNF no funcionales. No encontré una tercera lista formal titulada “opcionales”. Micro avanzado y más modos de visualización son mejoras adicionales; no sustituyen los RF/RNF pendientes.

## Cómo completar un trabajo

### 1. Preparación del administrador

Crear encargados y asignar edición o consulta. Preparar el catálogo de parámetros: nombre del ensayo, descripción, unidad, precio y activo/inactivo. Configurar el remitente y buzón de Producción en el entorno adecuado.

**Parámetros no es un paso posterior a muestras ni una bandeja de trabajos.** Es el catálogo reutilizable. Ejemplo: Proteína, unidad %, precio por ensayo. Se selecciona al cotizar y al registrar la muestra; en Resultados se registra el valor medido de ese ensayo.

### 2. Registrar o encontrar al cliente

En Clientes → Nuevo cliente: documento, nombre, correo, teléfono, dirección, tipo interno/externo y datos SENA aplicables. Guardar crea únicamente la ficha del cliente. **No genera automáticamente una solicitud.** Un cliente puede tener muchos trabajos.

### 3. Abrir el trabajo en Solicitudes

Ruta recomendada: Solicitudes → **Solicitud y cotización**. Buscar el cliente existente, describir el trabajo, seleccionar ensayos del catálogo y cantidades, completar método/técnica y condiciones de entrega, identificar al responsable y firmar la emisión. Este flujo reúne solicitud y oferta.

La alternativa **Solicitud simple** registra primero la necesidad. Luego usar **Cotizar** en esa solicitud. No crear otra solicitud para el mismo trabajo. Cotizaciones es la vista comercial del trabajo ya iniciado, no otro expediente independiente.

### 4. Revisar y aceptar la oferta

El cliente revisa el PDF y firma por enlace o presencialmente. La firma corresponde a la revisión guardada y congela ese documento. Si rechaza o vence el enlace, atender ese estado antes de seguir. No asumir aceptación por el simple hecho de haber creado el cliente o la solicitud.

Hay dos versiones de oferta en el código: el flujo de Solicitudes y el formato V6 de cotizaciones anteriores. La V6 admite tres ensayos y bloquea firmas con más; conviene consolidar una versión aprobada para que el usuario no tenga que elegir una ruta técnica.

### 5. Cobro, cuando corresponda

Oferta aceptada con cobro → envío a Producción → registrar su referencia individual en Pagos → confirmar el pago simulado. El sistema impide registrar muestras de una solicitud con cobro sin pago confirmado. Los trabajos internos aceptados sin cobro continúan sin pago.

**Un pago simulado cumple RNF-018; no hace falta integrar una pasarela real para cerrar el alcance académico.** Facturación es una rama administrativa ligada al pago confirmado. No sustituye el análisis ni crea la muestra.

### 6. Recepción y muestras

Completar la recepción y las firmas. Registrar la muestra vinculada a la solicitud: nombre, descripción, estado físico, cantidad/unidad y ensayos. Revisar físicamente y aceptar o rechazar con motivo. El código interno y el de seguimiento se generan automáticamente.

La muestra aceptada avanza a En proceso y después En análisis. La interfaz permite abrir los formatos desde Muestras → Formatos. Completar y guardar una orden o un listado maestro **no cambia el estado de la muestra**.

Pendiente operativo: rótulo imprimible, ubicación física y movimientos. Hay campos en el modelo, pero no encontré el recorrido completo de API/pantalla para gestionarlos.

### 7. Resultados

Seleccionar la muestra. Al entrar en En análisis se crean los análisis iniciales por parámetro. Registrar el resultado y, cuando aplique, su valor numérico. Revisar y validar cada ensayo; si hay error, devolver con motivo. Solo con todos validados se permite pasar a Resultados validados.

Pendiente crítico: la devolución actual vacía el resultado en el mismo registro. Debe conservar la ejecución anterior y crear una nueva, con trazabilidad. Además, el servicio de resultado permite sobrescribir un análisis validado por petición directa: el control debe estar en backend, no depender del botón visible.

### 8. Informe y entrega

Generar el informe de resultados validados, revisar el PDF, publicarlo y enviarlo. El cliente consulta con su código; el PDF requiere el enlace privado y la encuesta del flujo actual. Las pruebas verifican que el PDF emitido conserva su contenido y que un código público por sí solo no descarga el documento privado.

El PDF actual de resultados es básico. Debe acordarse su contenido, presentación y aprobación con el laboratorio; no dar por finalizado el formato institucional solo porque descarga correctamente.

### 9. Incidencias y cambios de fecha

Se usan cuando ocurre una novedad, a lo largo del proceso; no son un paso obligatorio entre cotización y muestra. Registrar tipo, descripción y visibilidad. Si se requiere información, el cliente responde y el personal revisa/cierra. La respuesta pública actual admite texto; falta implementar documentos adjuntos (RF-070).

### 10. Conservación y salida

Después de la entrega, controlar conservación, aviso previo y devolución/desecho. **Esta parte aún no está cerrada**: la fecha actual suma siete días calendario al crear la muestra, mientras RF-092 pide siete días hábiles de conservación; registrar disposición no comprueba todos los estados y el aviso se genera después de la salida, no como aviso previo. No usar este recorrido como prueba de conformidad de RF-086–093.

## Qué hace cada rol

- **Administrador:** cuentas y permisos, mantenimiento del catálogo, operaciones del laboratorio, facturación y acciones administrativas autorizadas. Parámetros y Facturas restringen escritura a admin en el backend.
- **Encargado con edición:** clientes, solicitudes/ofertas, recepción, muestras, resultados, incidencias, informes, pagos y otras operaciones autorizadas. No administra usuarios ni el catálogo ni emite/cambia facturas; no tiene borrado administrativo.
- **Encargado de consulta:** lectura de las secciones autorizadas. La presentación en tarjetas no concede edición. Esta revisión oculta acciones de modificación que antes podían verse aunque la API las rechazara.
- **Cliente público:** consulta su seguimiento y usa los enlaces autorizados de firma, respuesta y descarga. No administra datos internos.

## Estado por bloques de requisitos

### RF-001–014: clientes, solicitud y oferta — avanzado

CRUD y flujo integrado, firma, aceptación/rechazo y relación con pago. Prueba de integración aprobada. Falta consolidar los dos formularios de oferta y validar la experiencia real de un expediente desde la ficha del cliente sin ayuda del desarrollador.

### RF-015–025: recepción — avanzado, aceptación operativa pendiente

Formulario, firmas, muestra y aceptación/rechazo existen. Se probó el bloqueo del avance sin aceptación. Deben probarse en aceptación las cantidades insuficientes, tipos físicos, rechazo y varios envases/muestras de una misma solicitud.

### RF-026–039: identificación e inventario — parcial

Código, parámetros, listados y filtros existen. Rótulo PDF/impresión y movimientos de ubicación no están completos aunque tengan campos en el modelo.

### RF-040–051: seguimiento y trazabilidad — parcial

Eventos y etapas están conectados y hay permisos. Falta verificar historial completo de correcciones, consulta histórica y comportamiento ante fallos entre escrituras. No confundir existencia de eventos con auditoría íntegra de todos los cambios.

### RF-052–058: resultados — parcial, pendiente de integridad

Camino normal registro → validación → informe probado. Repeticiones y prohibición de sobrescribir resultados validados requieren trabajo antes de cierre.

### RF-059–062: fechas — parcial

Existe incidencia de demora y evento. Falta aceptación específica de cambio de fecha con motivo, valor anterior/nuevo, persistencia en la muestra y notificación.

### RF-063–074: incidencias — parcial

Registro, estados y respuesta textual. Adjuntos pendientes. Probar aprobaciones, cierre y conservación del historial con los roles reales.

### RF-075–085: consulta pública — avanzado, pruebas negativas pendientes

Código público, estados y separación de documentos privados. Se probó acceso protegido al informe. Falta una revisión sistemática de cada campo expuesto y de todas las incidencias/adjuntos, además de la aceptación del formulario embebido de GitHub.

### RF-086–093: disposición — incompleto

Existe pantalla y registro de salida. Faltan reglas y control del periodo hábil, estados de cierre y aviso previo verificable. Prioridad alta para entrega.

### RF-094–098: informes — avanzado en camino normal

Generación, PDF guardado, publicación/envío y encuesta. Pendiente formato institucional y escenarios de nueva versión/corrección, muchos resultados y textos largos.

### RF-099–106: facturación — parcial

Documento ligado a pago confirmado y estados. `factusClient.js` construye una respuesta local simulada; no llama al sandbox de Factus. Eso respeta la prohibición de envío a DIAN, pero no demuestra integración con el proveedor de pruebas si ese es el criterio de aceptación.

### RF-107–112 y RNF-019: notificaciones — parcial

Hay dos recorridos: correos de ofertas/recepción/informes con proveedor configurado, y la bandeja general que simula estados. Unificar la cola y reflejar entrega/fallo/reintentos reales. Esta revisión usa un proveedor de correo simulado y no envía mensajes a clientes.

### RNF: operación y calidad — pendientes verificables

Vue/Quasar, API, autenticación y restricciones existen. Las pruebas HTTP de roles pasaron. El diseño se comprobó en navegador con datos ficticios y ancho reducido, sin certificar aún todos los navegadores. Hay instrucciones de respaldo con `mongodump`, pero en esta revisión no se demostró restauración. Falta medir consulta pública <2 s y listados <3 s con volumen representativo; validar límites de archivos/espacio, recuperación ante fallos, historial y borrado lógico de extremo a extremo.

## Plantillas: lo comprobado y lo pendiente

- Oferta del flujo nuevo y oferta V6: generación de PDF, revisiones y firma en el flujo de integración. La prueba genera imágenes sintéticas de firma, nunca firmas de personas.
- Recepción: PDF y ambas firmas, rechazo de revisión desactualizada.
- Orden y maestro: carga de datos, guardado, descarga, PDF válido, rechazo de campo excesivo sin perder la versión guardada. Se ampliaron precargas: fecha/tipo físico; el maestro incorpora cliente, documento, dirección, contacto, cotización y fechas/estado disponibles.
- Se renderizaron e inspeccionaron los seis PDFs generados (oferta, V6, recepción, orden, maestro e informe). La orden y el maestro son formatos muy anchos y pequeños a escala de pantalla; requieren prueba de impresión en el tamaño acordado. No hay validación física de impresión.
- No se inventan método, técnico responsable, ciudad, muestreo ni aprobaciones que no estén vinculados de forma fiable. Esos campos siguen manuales.
- Guardar el maestro crea un documento asociado a una muestra; no es todavía una exportación consolidada de todas las muestras del laboratorio.
- El ajuste automático de texto puede reducir mucho el tamaño; probar los máximos reales por celda antes de aprobar las plantillas. Un PDF técnicamente válido no equivale a un formulario legible y completo.

## Cambios de esta revisión

- Selector Lista/Tarjetas con preferencia por sección en el navegador.
- Clientes, solicitudes, muestras, parámetros, cotizaciones, pagos, resultados, incidencias, informes, facturas, disposiciones, usuarios y notificaciones. El componente común conserva búsqueda, paginación, formatos de importes/fechas y acciones; tarjetas ofrecen selector de orden donde hay columnas ordenables.
- Resultados conserva muestra → detalle; se puede cambiar la presentación de sus análisis. Se evita que una respuesta tardía muestre los resultados de otra muestra.
- Se corrigió visibilidad de acciones según permisos en varios módulos.
- Se ampliaron precargas de documentos internos y se aclaró que guardar PDF no avanza el trabajo.
- Se añadió un banco visual aislado en `frontend/tests/fixtures/vistas.html`; no usa la base real.

No se añadieron columnas jerárquicas ni galería de imágenes: estos registros no son carpetas ni fotografías. Lista y tarjetas cubren la comparación de datos y la lectura por expediente. Un tablero por etapas debe representar transiciones autorizadas, no permitir arrastrar y saltarse pagos/validaciones.

## Evidencia ejecutada

- `frontend`: `npm run build` y `npm test` (8 pruebas).
- `backend`: `node tests/ofertas.test.mjs`, flujo completo con replica set local desechable y correo interceptado; incluye orden/maestro.
- `backend`: `node --test tests/roles.test.mjs tests/tutorial.test.mjs` (5 pruebas).
- Navegador: pantallas reales con registros ficticios, conmutación de vistas, formulario desde tarjeta, estado de resultados y revisión en ancho reducido.
- Revisión estática de requisitos, modelos, servicios y rutas citados; comparación con GitHub.

No ejecutado: entrega real de correo, Factus externo, impresión física, prueba de carga, restauración de backup, aceptación completa de los 112 RF ni despliegue. Los cambios quedan locales; esta revisión no publica ni fusiona ramas.

## Orden recomendado para terminar y definición de “listo”

1. **Congelar la versión de entrega:** decidir el árbol DV que se publicará, integrar cuidadosamente los dos commits remotos con el trabajo local y ejecutar los checks de nuevo.
2. **Cerrar integridad:** conservar repeticiones, impedir sobrescritura validada, garantizar transiciones y escritura consistente ante error. Aceptación: probar caminos inválidos por API y confirmar que no alteran el expediente.
3. **Completar operación física:** rótulos, ubicaciones, siete días hábiles desde el inicio acordado, aviso previo y cierre. Aceptación: un encargado puede localizar y retirar la muestra con registro y sin saltar condiciones.
4. **Completar expediente documental:** una oferta aprobada, recepción completa, orden/maestro vinculados, informe institucional, adjuntos y nuevas versiones. Aceptación: revisar PDFs con datos cortos/largos, muchos ensayos y una impresión real.
5. **Cerrar comunicaciones y facturación académica:** correo verificable y reintentos consistentes; confirmar si se exige sandbox real de Factus. No introducir pagos reales ni DIAN.
6. **Ensayo de entrega:** un trabajo externo y uno interno completos, más rechazo, demora, repetición, adjunto y fallo de correo. Ejecutarlos como admin, encargado editor, encargado lector y cliente. Adjuntar evidencias por requisito.
7. **Operación:** backup restaurado en base aparte, tiempos medidos con volumen representativo, límites de archivos y prueba de navegadores. Cero fallos críticos abiertos, documentación coincidente y aprobación del responsable del laboratorio.

Micro debe acompañar ese recorrido y explicar por qué una acción está bloqueada. No debería convertirse en el único modo de descubrir el siguiente paso: la pantalla tiene que mostrarlo también.
