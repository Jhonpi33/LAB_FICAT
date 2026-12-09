/**
 * @fileoverview /data/asistente/conocimiento.js
 *
 * Base de conocimiento del asistente de LAB_FICAT.
 *
 * REGLAS DE ORO:
 *  1. Aquí vive TODO lo que el bot sabe. No hay llamadas a API, ni a internet,
 *     ni a modelos externos: Si no está en este archivo, el bot no lo sabe.
 *  2. Cada entrada describe una sección REAL de la aplicación (o un proceso
 *     público) con su ruta, para que el bot pueda llevar al usuario hasta ella.
 *  3. `preguntas` son formas habituales de preguntar; el motor las usa para
 *     elegir la respuesta más precisa dentro de la sección.
 *
 * El contenido se construyó a partir de las vistas del frontend y del flujo
 * documentado en README.md / COBERTURA.md.
 */

/** Temas con ruta navegable dentro de la aplicación. */
export const SECCIONES = [
  {
    id: 'flujo',
    titulo: 'Cómo funciona LAB_FICAT',
    ruta: null,
    icono: 'account_tree',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Ciclo completo del servicio: clientes, solicitudes, cotización, pago, muestras, análisis, informes y facturación.',
    descripcion:
      'LAB_FICAT gestiona el ciclo completo del análisis de alimentos y grasas: se registra al cliente y su solicitud, se genera la cotización, se confirma el pago, se recibe la muestra, se registran los resultados, se atienden incidencias, se emite el informe, se factura y finalmente se dispone la muestra (devolución o desecho). El cliente puede consultar el avance por código sin necesidad de iniciar sesión.',
    pasos: [
      'Clientes y solicitudes: se identifica quién pide el análisis y qué se le pedirá.',
      'Cotización y pago: se calcula el valor de los parámetros y se registra el pago (simulado).',
      'Muestras y resultados: se recibe la muestra, avanza por etapas y se validan los análisis.',
      'Informes, facturación y disposición: cierre del servicio y salida física de la muestra.',
    ],
    palabrasClave: [
      'flujo', 'proceso', 'como funciona', 'ciclo', 'pasos', 'general', 'resumen',
      'sistema', 'aplicacion', 'laboratorio', 'analisis', 'servicio', 'que hace',
    ],
    preguntas: [
      {
        texto: '¿Qué hace esta aplicación?',
        respuesta:
          'LAB_FICAT es el sistema de gestión del Laboratorio de Alimentos y Grasas del SENA. Permite gestionar clientes, solicitudes, cotizaciones, pagos, recepción de muestras, resultados, incidencias, informes, facturación y disposición final, además del seguimiento público de cada muestra.',
      },
      {
        texto: '¿Cuál es el orden correcto del proceso?',
        respuesta:
          'El orden habitual es: Cliente → Solicitud → Cotización → Pago → Recepción de la muestra → Análisis y resultados → Incidencias (si aplica) → Informe → Factura → Disposición de la muestra. Cada etapa queda registrada en la ficha de la muestra.',
      },
    ],
  },
  {
    id: 'panel',
    titulo: 'Panel',
    ruta: 'panel',
    icono: 'dashboard',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Resumen del laboratorio con indicadores, gráficas, actividad reciente y accesos rápidos a los módulos.',
    descripcion:
      'El Panel es la pantalla de inicio después de iniciar sesión. Muestra indicadores (ingresos, solicitudes, muestras e incidencias activas), gráficas de ingresos y solicitudes por estado, la actividad reciente, las últimas solicitudes y una rejilla de accesos a los módulos. Los indicadores y accesos son clicables: al tocarlos se abre la sección correspondiente. La información se actualiza automáticamente cada 30 segundos y puedes cambiar el período entre 7D, 30D, 90D y 12M.',
    pasos: [
      'Elige el período en el selector 7D / 30D / 90D / 12M.',
      'Revisa los indicadores; si haces clic en uno, vas directo a esa sección.',
      'Usa «Accesos a módulos» para abrir rápidamente cualquier sección.',
    ],
    palabrasClave: [
      'panel', 'inicio', 'dashboard', 'kpi', 'indicadores', 'metricas', 'estadisticas',
      'graficas', 'resumen', 'actividad', 'accesos', 'periodo', '7d', '30d', '12m',
    ],
    preguntas: [
      {
        texto: '¿Qué indicadores muestra el Panel?',
        respuesta:
          'Muestra ingresos, solicitudes, muestras e incidencias activas, cada uno con su variación frente a los 30 días anteriores. También incluye gráficas de ingresos por mes, solicitudes por estado y la actividad del laboratorio.',
      },
      {
        texto: '¿Cómo cambio el período del Panel?',
        respuesta:
          'En la parte superior del Panel, a la derecha, están los botones 7D, 30D, 90D y 12M. Al elegir uno, los indicadores y las gráficas se recalculan para ese lapso.',
      },
    ],
  },
  {
    id: 'clientes',
    titulo: 'Clientes',
    ruta: 'clientes',
    icono: 'groups',
    roles: ['admin', 'encargado'],
    resumen: 'Alta, edición y consulta de clientes internos del SENA y externos.',
    descripcion:
      'En Clientes puedes registrar, editar y buscar clientes. Cada cliente se identifica como interno (SENA) o externo y cuenta con una ficha con sus datos de contacto y su historial de solicitudes. El buscador permite encontrar rápidamente un cliente por nombre, documento o correo.',
    pasos: [
      'Pulsa «Nuevo cliente» y completa el formulario; el sistema valida los campos obligatorios.',
      'Selecciona el tipo de cliente: interno SENA o externo.',
      'Para editar o ver el historial, abre la ficha del cliente desde la tabla.',
    ],
    palabrasClave: [
      'clientes', 'cliente', 'registrar cliente', 'alta cliente', 'nuevo cliente',
      'editar cliente', 'ficha cliente', 'interno', 'externo', 'sena', 'buscar cliente',
    ],
    preguntas: [
      {
        texto: '¿Cómo registro un cliente nuevo?',
        respuesta:
          'Abre el menú superior, entra a Clientes, pulsa «Nuevo cliente», completa los datos (tipo interno SENA o externo, identificación y contacto) y guarda. El formulario valida los campos obligatorios antes de crear el registro.',
      },
      {
        texto: '¿Dónde veo el historial de un cliente?',
        respuesta:
          'Abre la ficha del cliente desde la tabla de Clientes. Allí puedes consultar sus datos y las solicitudes asociadas.',
      },
    ],
  },
  {
    id: 'solicitudes',
    titulo: 'Solicitudes',
    ruta: 'solicitudes',
    icono: 'assignment',
    roles: ['admin', 'encargado'],
    resumen: 'Registro de peticiones de análisis, estados, prioridades y paso a la recepción de muestras.',
    descripcion:
      'En Solicitudes se registran las peticiones de análisis. Puedes crear una solicitud indicando el cliente, el tipo (interno o externo), la prioridad (baja, media, alta) y los parámetros solicitados. Las píldoras de estado filtran la lista: pendiente, cotizada, aceptada, pagada o rechazada. Desde una solicitud se puede aceptar la cotización, registrar el pago y abrir el formulario de Recepción para registrar la muestra.',
    pasos: [
      'Crea la solicitud y selecciona el cliente y el tipo (interno o externo).',
      'Asigna la prioridad; las solicitudes urgentes pueden marcarse como atención inmediata con su motivo.',
      'Cuando esté aceptada y pagada, usa la acción «Recepción» para registrar la muestra.',
    ],
    palabrasClave: [
      'solicitudes', 'solicitud', 'pedido', 'peticion', 'prioridad', 'atencion inmediata',
      'estado solicitud', 'pendiente', 'cotizada', 'aceptada', 'pagada', 'rechazada',
      'crear solicitud', 'nueva solicitud',
    ],
    preguntas: [
      {
        texto: '¿Cómo creo una solicitud de análisis?',
        respuesta:
          'Ve a Solicitudes y pulsa «Nueva solicitud». Indica el cliente, si es interna o externa, la prioridad y los análisis requeridos. La solicitud queda en estado pendiente hasta que se cotiza.',
      },
      {
        texto: '¿Qué significan los estados de una solicitud?',
        respuesta:
          'Pendiente: aún sin cotizar. Cotizada: se envió la cotización. Aceptada: el cliente la aprobó. Pagada: se registró el pago (necesario para seguir con muestras externas). Rechazada: el cliente no la aceptó.',
      },
      {
        texto: '¿Cómo marco una solicitud como urgente?',
        respuesta:
          'En la solicitud puedes activar «Atención inmediata» y escribir el motivo. También puedes asignar prioridad alta, que ordena la lista de atención.',
      },
    ],
  },
  {
    id: 'muestras',
    titulo: 'Muestras',
    ruta: 'muestras',
    icono: 'science',
    roles: ['admin', 'encargado'],
    resumen: 'Recepción, identificación, aceptación o rechazo y avance de etapas de las muestras.',
    descripcion:
      'En Muestras se registra la recepción física de cada muestra, vinculada a una solicitud. Se describe el alimento, se elige el tipo físico (sólido o líquido) y la unidad (g o ml) se ajusta automáticamente; si la cantidad es inferior a 300 g/ml aparece un aviso. El sistema asigna un código automático con formato consecutivo-año. Puedes aceptar o rechazar la muestra indicando el motivo, seleccionar los parámetros de análisis, imprimir el rótulo y enviar la recepción para firma. La ficha permite avanzar por las etapas: ingresada → en proceso → en análisis → resultados validados, registrar observaciones y consultar la línea de tiempo.',
    pasos: [
      'Abre «Recepción» desde una solicitud o desde Muestras y completa los datos de la muestra.',
      'Revisa el código generado, los parámetros y la vista previa del rótulo; imprímelo si lo necesitas.',
      'Acepta la muestra y envía la recepción para firma; después avanza las etapas desde su ficha.',
    ],
    palabrasClave: [
      'muestras', 'muestra', 'recepcion', 'recibir muestra', 'registrar muestra',
      'codigo muestra', 'rotulo', 'etiqueta', 'rechazar muestra', 'aceptar muestra',
      'firma', 'cantidad', '300', 'gramos', 'mililitros', 'tipo fisico', 'ficha muestra',
      'etapas', 'linea de tiempo', 'inventario', 'ubicacion',
    ],
    preguntas: [
      {
        texto: '¿Cómo registro una muestra?',
        respuesta:
          'Desde la sección Muestras (o desde una solicitud con la acción «Recepción»), completa el formulario: solicitud asociada, descripción del alimento, tipo físico, cantidad, unidad y parámetros a analizar. El sistema genera automáticamente el código de la muestra.',
      },
      {
        texto: '¿Qué pasa si la muestra pesa menos de 300 g o ml?',
        respuesta:
          'La pantalla muestra un aviso porque la cantidad podría ser insuficiente para todos los análisis. Puedes continuar si es correcto, o revisar los parámetros seleccionados.',
      },
      {
        texto: '¿Cómo se generan los códigos de las muestras?',
        respuesta:
          'El sistema asigna un consecutivo automático con el formato consecutivo-año (por ejemplo 0001-2026). Ese código es el que se usa para buscar la muestra y para el seguimiento público.',
      },
      {
        texto: '¿Puedo rechazar una muestra?',
        respuesta:
          'Sí. En la recepción puedes rechazarla indicando el motivo obligatoriamente. El rechazo queda conservado en el historial y genera el aviso correspondiente.',
      },
    ],
  },
  {
    id: 'parametros',
    titulo: 'Parámetros',
    ruta: 'parametros',
    icono: 'tune',
    roles: ['admin', 'encargado'],
    resumen: 'Catálogo de análisis disponibles con su precio y estado (activo o inactivo).',
    descripcion:
      'Parámetros es el catálogo de los análisis que ofrece el laboratorio. Cada parámetro tiene nombre, descripción, precio en pesos colombianos, unidad y un estado que permite activarlo o desactivarlo. Este catálogo alimenta la recepción de muestras y la generación de cotizaciones, por lo que solo se deben usar parámetros activos en los procesos nuevos.',
    pasos: [
      'Pulsa «Nuevo parámetro» para crear un análisis y define nombre, descripción, precio y unidad.',
      'Usa la tabla para buscar o editar un parámetro existente.',
      'Activa o desactiva un parámetro según esté disponible para nuevas solicitudes.',
    ],
    palabrasClave: [
      'parametros', 'parámetros', 'analisis', 'analitos', 'catalogo', 'precio',
      'precios', 'tarifas', 'costo', 'activar parametro', 'desactivar', 'nuevo parametro',
    ],
    preguntas: [
      {
        texto: '¿Qué son los parámetros?',
        respuesta:
          'Son los análisis que el laboratorio puede realizar sobre una muestra: por ejemplo humedad, grasa o proteína. Cada parámetro tiene un precio y se usa para armar la cotización y para indicar qué se analizará en la muestra.',
      },
      {
        texto: '¿Cómo agrego un análisis nuevo al catálogo?',
        respuesta:
          'Entra a Parámetros, pulsa «Nuevo parámetro» y completa nombre, descripción, precio en COP y unidad. Guarda y déjalo activo para que aparezca al cotizar y al registrar muestras.',
      },
      {
        texto: '¿Qué significa desactivar un parámetro?',
        respuesta:
          'El parámetro deja de estar disponible para procesos nuevos, pero se conserva en el historial de cotizaciones y muestras que ya lo usaron.',
      },
    ],
  },
  {
    id: 'cotizaciones',
    titulo: 'Cotizaciones',
    ruta: 'cotizaciones',
    icono: 'request_quote',
    roles: ['admin', 'encargado'],
    resumen: 'Cálculo del valor de una solicitud a partir de parámetros y cantidades, con envío y estados.',
    descripcion:
      'En Cotizaciones se genera la propuesta económica de una solicitud. Se seleccionan los parámetros y las cantidades, y el sistema calcula el subtotal y el total en pesos colombianos. La cotización puede estar en borrador, enviada, envío fallido, aceptada o rechazada. Desde aquí se puede descargar la oferta en PDF y registrar el envío al cliente.',
    pasos: [
      'Pulsa «Solicitud y cotización» para una oferta completa o «Cotizar solicitud existente».',
      'Agrega los parámetros y las cantidades; revisa subtotal y total.',
      'Guarda, envía la oferta al cliente y espera la aceptación para continuar al pago.',
    ],
    palabrasClave: [
      'cotizaciones', 'cotizacion', 'cotizar', 'presupuesto', 'propuesta', 'oferta',
      'precio total', 'valor', 'enviar cotizacion', 'aceptar cotizacion', 'pdf',
      'borrador', 'enviada', 'rechazada',
    ],
    preguntas: [
      {
        texto: '¿Cómo genero una cotización?',
        respuesta:
          'Entra a Cotizaciones y pulsa «Generar cotización», o hazlo desde la solicitud. Selecciona los parámetros del catálogo, indica las cantidades y el sistema calcula el subtotal y el total. Luego guarda y envía la oferta.',
      },
      {
        texto: '¿Cómo calcula el valor la cotización?',
        respuesta:
          'Multiplica el precio de cada parámetro por la cantidad indicada, suma los ítems y muestra el total en pesos colombianos. Puedes revisar el detalle antes de enviarla.',
      },
      {
        texto: '¿Qué hago después de que aceptan la cotización?',
        respuesta:
          'Cuando la cotización queda aceptada, registra el pago en la sección Pagos. Con el pago confirmado ya puedes avanzar con la recepción de la muestra (en solicitudes externas).',
      },
    ],
  },
  {
    id: 'pagos',
    titulo: 'Pagos',
    ruta: 'pagos',
    icono: 'payments',
    roles: ['admin', 'encargado'],
    resumen: 'Registro simulado de pagos de cotizaciones aceptadas, con estados y bandeja de consulta.',
    descripcion:
      'En Pagos se registran los pagos de las cotizaciones aceptadas. Es una simulación: no se capturan datos de tarjeta. Puedes confirmar un pago o simular un fallo, buscar en la bandeja (sin importar acentos), filtrar por estado y paginar los resultados. Un pago confirmado habilita el avance de la muestra cuando el cliente es externo.',
    pasos: [
      'Busca la cotización aceptada en la lista de Pagos.',
      'Registra el pago y usa «Confirmar» o simula un fallo para probar el flujo.',
      'Verifica que el estado cambie a confirmado antes de continuar con la muestra.',
    ],
    palabrasClave: [
      'pagos', 'pago', 'pagar', 'confirmar pago', 'pago confirmado', 'fallido',
      'pendiente', 'cotizacion aceptada', 'facturar', 'dinero', 'transaccion',
    ],
    preguntas: [
      {
        texto: '¿Cómo registro un pago?',
        respuesta:
          'En Pagos localiza la cotización aceptada y pulsa la acción de registro. Puedes confirmar el pago o simular un fallo para probar el flujo. No se solicitan datos bancarios porque el entorno es académico.',
      },
      {
        texto: '¿Por qué no me deja avanzar a resultados?',
        respuesta:
          'En las solicitudes externas el avance a resultados está condicionado a que exista un pago confirmado. Revisa la sección Pagos y confirma el pago asociado a esa solicitud.',
      },
    ],
  },
  {
    id: 'resultados',
    titulo: 'Resultados',
    ruta: 'resultados',
    icono: 'fact_check',
    roles: ['admin', 'encargado'],
    resumen: 'Registro de resultados por parámetro, validación o devolución y avance de etapa de la muestra.',
    descripcion:
      'Resultados funciona en dos paneles: a la izquierda la lista de muestras y a la derecha los análisis pendientes. Para cada parámetro se registra el valor obtenido. Después puedes validar el resultado o devolverlo a una etapa anterior indicando el motivo de la repetición. Solo cuando todos los resultados están validados la muestra puede avanzar y habilitar la generación del informe.',
    pasos: [
      'Selecciona una muestra en el panel izquierdo.',
      'Registra el valor de cada parámetro en el panel derecho.',
      'Valida los resultados o devuélvelos con motivo; al terminar avanza la etapa de la muestra.',
    ],
    palabrasClave: [
      'resultados', 'resultado', 'registrar resultado', 'validar resultado', 'devolver',
      'repetir analisis', 'valores', 'analisis', 'muestra en analisis', 'informe',
    ],
    preguntas: [
      {
        texto: '¿Cómo registro los resultados de una muestra?',
        respuesta:
          'Entra a Resultados, selecciona la muestra a la izquierda y escribe el valor obtenido para cada parámetro a la derecha. Guarda y luego usa «Validar» cuando el resultado esté confirmado.',
      },
      {
        texto: '¿Qué hago si un análisis salió mal?',
        respuesta:
          'Usa la acción de devolver el resultado a la etapa anterior e indica el motivo de la repetición. La muestra quedará lista para repetir ese análisis; el cambio queda registrado en la línea de tiempo.',
      },
      {
        texto: '¿Cuándo se puede generar el informe?',
        respuesta:
          'Cuando la muestra tiene todos sus resultados validados. Recién entonces aparece disponible para generar el informe en la sección Informes.',
      },
    ],
  },
  {
    id: 'incidencias',
    titulo: 'Incidencias',
    ruta: 'incidencias',
    icono: 'report_problem',
    roles: ['admin', 'encargado'],
    resumen: 'Novedades del proceso: informativas, demoras o solicitudes de información al cliente.',
    descripcion:
      'En Incidencias se registran las novedades asociadas a una muestra. Pueden ser informativas, de demora (con aviso y nueva fecha estimada) o requerir una acción del cliente. Cada incidencia tiene un estado (abierta, en revisión, esperando cliente, aprobada o cerrada), puede hacerse visible para el cliente en el seguimiento público y permite ver las respuestas que el cliente envía. También permite ajustar manualmente el estado de la muestra y conserva el historial de acciones.',
    pasos: [
      'Crea la incidencia y asígnala a la muestra correspondiente.',
      'Elige el tipo: informativa, demora o requiere acción del cliente; agrega descripción y observaciones.',
      'Si aplica, marca la visibilidad al cliente, registra la nueva fecha y revisa la respuesta recibida antes de aprobar y cerrar.',
    ],
    palabrasClave: [
      'incidencias', 'incidencia', 'novedades', 'problema', 'demora', 'retraso',
      'nueva fecha', 'fecha estimada', 'esperando cliente', 'respuesta cliente',
      'cerrar incidencia', 'aprobar incidencia', 'queja', 'aviso',
    ],
    preguntas: [
      {
        texto: '¿Cómo registro una incidencia?',
        respuesta:
          'Ve a Incidencias, pulsa «Nueva incidencia», selecciona la muestra y el tipo (informativa, demora o requiere acción del cliente), describe qué ocurrió y decide si será visible para el cliente en el seguimiento.',
      },
      {
        texto: '¿Cómo aviso al cliente de una demora?',
        respuesta:
          'Crea una incidencia de tipo demora, marca la opción de visibilidad al cliente y registra la nueva fecha estimada. El cambio aparecerá en la página pública de seguimiento de esa muestra.',
      },
      {
        texto: '¿Dónde veo lo que respondió el cliente?',
        respuesta:
          'Dentro de la incidencia, en el historial y en el apartado de respuestas. Desde allí puedes aprobar la respuesta, ajustar el estado de la muestra y cerrar la incidencia.',
      },
    ],
  },
  {
    id: 'informes',
    titulo: 'Informes',
    ruta: 'informes',
    icono: 'description',
    roles: ['admin', 'encargado'],
    resumen: 'Generación, vista previa, descarga y envío de informes desde muestras con resultados validados.',
    descripcion:
      'En Informes puedes generar el documento final a partir de una muestra cuyos resultados ya fueron validados. La vista previa muestra los resultados incluidos antes de generarlo. El informe pasa por los estados borrador, generado, disponible y enviado; permite descarga demostrativa y envío por correo simulado. Cuando está disponible, el cliente también puede ver el aviso en el seguimiento público.',
    pasos: [
      'Selecciona una muestra con resultados validados.',
      'Revisa la vista previa y genera el informe.',
      'Cámbialo a disponible, descárgalo y registra el envío al cliente.',
    ],
    palabrasClave: [
      'informes', 'informe', 'reporte', 'generar informe', 'descargar informe',
      'pdf', 'enviar informe', 'disponible', 'borrador', 'generado', 'enviado',
      'resultados validados',
    ],
    preguntas: [
      {
        texto: '¿Cómo genero un informe?',
        respuesta:
          'Entra a Informes, elige una muestra con resultados validados, revisa la vista previa y pulsa «Generar informe». Después puedes marcarlo como disponible y descargarlo o simular su envío por correo.',
      },
      {
        texto: '¿Por qué no aparece mi muestra para generar el informe?',
        respuesta:
          'El informe solo se puede generar cuando la muestra tiene todos sus resultados validados. Revisa la sección Resultados y valida los análisis pendientes.',
      },
    ],
  },
  {
    id: 'notificaciones',
    titulo: 'Notificaciones',
    ruta: 'notificaciones',
    icono: 'mail',
    roles: ['admin', 'encargado'],
    resumen: 'Bandeja simulada de correos: pendientes, enviados, reenvío y contador en la cabecera.',
    descripcion:
      'Notificaciones es una bandeja de correo simulado del laboratorio. Permite crear notificaciones manuales, ver todas, pendientes y enviadas, buscar sin importar acentos, simular el envío o un fallo y reenviar hasta tres intentos. La campana de la cabecera muestra el número de pendientes y lleva a esta sección.',
    pasos: [
      'Revisa el contador de la campana en la cabecera.',
      'Filtra entre todas, pendientes y enviadas; usa el buscador si necesitas localizar una.',
      'Simula el envío o reenvía la notificación; el sistema controla los intentos.',
    ],
    palabrasClave: [
      'notificaciones', 'notificacion', 'correo', 'bandeja', 'mensajes', 'campana',
      'pendientes', 'enviadas', 'reenviar', 'simular envio', 'mail',
    ],
    preguntas: [
      {
        texto: '¿Para qué sirve la campana de la cabecera?',
        respuesta:
          'Muestra cuántas notificaciones hay pendientes y, al hacer clic, abre la bandeja de Notificaciones. Solo aparece para los perfiles de administrador y encargado.',
      },
      {
        texto: '¿Los correos se envían de verdad?',
        respuesta:
          'No. Es una bandeja simulada para el entorno académico: puedes crear, simular envío, simular fallo y reenviar, pero no se envía correo real.',
      },
    ],
  },
  {
    id: 'facturas',
    titulo: 'Facturación',
    ruta: 'facturas',
    icono: 'receipt',
    roles: ['admin', 'encargado'],
    resumen: 'Facturación electrónica simulada contra Factus sandbox, a partir de pagos confirmados.',
    descripcion:
      'En Facturas se genera la factura electrónica de un pago confirmado usando Factus en modo sandbox (pruebas), sin conexión a la DIAN productiva. Puedes consultar el estado de la factura (pendiente, generada, enviada, anulada o error), ver su historial y registrar la generación manual. El cliente también puede ver el estado de facturación en su página de seguimiento público.',
    pasos: [
      'Busca el pago confirmado del que quieres facturar.',
      'Genera la factura; el sistema la envía al entorno sandbox.',
      'Consulta el estado y el historial de la factura; puedes anularla si aplica.',
    ],
    palabrasClave: [
      'facturas', 'factura', 'facturacion', 'facturar', 'factus', 'dian',
      'electronica', 'sandbox', 'generar factura', 'anular', 'pago confirmado',
      'estado factura',
    ],
    preguntas: [
      {
        texto: '¿Cómo genero una factura?',
        respuesta:
          'Ve a Facturación, localiza el pago confirmado y pulsa «Generar factura». La factura se crea en Factus modo sandbox (entorno de pruebas), por lo que no tiene validez tributaria real.',
      },
      {
        texto: '¿Por qué no aparece el botón para facturar?',
        respuesta:
          'La factura se genera solo a partir de un pago confirmado. Revisa la sección Pagos y confirma el pago antes de volver a Facturación.',
      },
    ],
  },
  {
    id: 'disposiciones',
    titulo: 'Disposición',
    ruta: 'disposiciones',
    icono: 'archive',
    roles: ['admin', 'encargado'],
    resumen: 'Salida final de la muestra: devolución al cliente o desecho, con fechas y motivo.',
    descripcion:
      'Disposición registra qué ocurre con la muestra al finalizar el servicio: devolución al cliente o desecho. Se registran las fechas de permanencia y de salida física, el motivo o las observaciones, y se conserva el registro de los siete días hábiles posteriores. Si lo deseas, el sistema notifica al cliente sobre la disposición.',
    pasos: [
      'Selecciona la muestra que ya terminó su análisis.',
      'Elige la salida: devolución o desecho, y registra la fecha y el motivo.',
      'Activa la notificación al cliente si aplica y guarda el registro.',
    ],
    palabrasClave: [
      'disposicion', 'disposiciones', 'desecho', 'devolucion', 'salida', 'bodega',
      'permanencia', '7 dias', 'siete dias', 'eliminar muestra', 'entregar muestra',
    ],
    preguntas: [
      {
        texto: '¿Qué es la disposición de una muestra?',
        respuesta:
          'Es el paso final del servicio: se decide si la muestra se devuelve al cliente o se desecha, se registra la fecha de salida y el motivo, y se conserva el registro durante siete días hábiles.',
      },
      {
        texto: '¿Cómo devuelvo o desecho una muestra?',
        respuesta:
          'Entra a Disposición, selecciona la muestra, elige «Devolución» o «Desecho», completa fecha, motivo y observaciones y guarda. Puedes activar la notificación al cliente.',
      },
    ],
  },
  {
    id: 'usuarios',
    titulo: 'Usuarios',
    ruta: 'usuarios',
    icono: 'manage_accounts',
    roles: ['admin'],
    resumen: 'Administración del personal, roles, fichas de aprendiz y estados de cuenta (solo administrador).',
    descripcion:
      'Usuarios es la sección exclusiva del administrador. Permite crear y editar cuentas del personal, asignar roles (administrador, encargado o usuario), validar o rechazar la ficha de aprendiz de los aprendices SENA y activar o desactivar cuentas. Los cambios de permisos se reflejan de inmediato en el menú y en las acciones disponibles.',
    pasos: [
      'Pulsa «Nuevo usuario» para crear una cuenta y asígnale un rol.',
      'Revisa las fichas de aprendiz pendientes y apruébalas o recházalas.',
      'Activa o desactiva cuentas según el personal que deba ingresar.',
    ],
    palabrasClave: [
      'usuarios', 'usuario', 'personal', 'roles', 'rol', 'permisos', 'admin',
      'administrador', 'encargado', 'aprendiz', 'ficha', 'crear usuario', 'activar cuenta',
      'desactivar cuenta',
    ],
    preguntas: [
      {
        texto: '¿Qué roles existen y qué puede hacer cada uno?',
        respuesta:
          'Administrador: acceso total, incluida la sección Usuarios. Encargado: gestiona clientes, solicitudes, muestras, resultados e informes. Usuario o cliente: consulta el Panel y el seguimiento público; no ve las secciones operativas.',
      },
      {
        texto: '¿Cómo creo un usuario?',
        respuesta:
          'Solo el administrador puede hacerlo. Entra a Usuarios, pulsa «Nuevo usuario», completa los datos y selecciona el rol. Si es aprendiz, podrás validar o rechazar su ficha desde esta misma sección.',
      },
      {
        texto: '¿Por qué no veo la opción Usuarios?',
        respuesta:
          'Porque esa sección está restringida al rol de administrador. Si necesitas una cuenta o un cambio de permisos, pide al administrador que la gestione en Usuarios.',
      },
    ],
  },
  {
    id: 'login',
    titulo: 'Ingreso a la aplicación',
    ruta: 'login',
    icono: 'login',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Inicio de sesión con correo y contraseña; acceso a la cuenta según el rol.',
    descripcion:
      'Para ingresar, abre la pantalla principal y pulsa «Ingresar». Escribe el correo y la contraseña registrados y pulsa «Iniciar sesión». Al entrar se abre el Panel con las opciones permitidas para tu rol. En el entorno académico existen cuentas de demostración para administrador, encargado y usuario. Si no tienes cuenta, puedes solicitar el enlace de registro desde la misma pantalla.',
    pasos: [
      'Entra a la dirección de la aplicación y pulsa «Ingresar».',
      'Digita tu correo y contraseña y confirma.',
      'Si no tienes cuenta, usa «Crear cuenta» para solicitar el enlace de registro.',
    ],
    palabrasClave: [
      'login', 'ingresar', 'iniciar sesion', 'entrar', 'acceso', 'contrasena',
      'password', 'correo', 'usuario', 'cuenta demo', 'salir', 'cerrar sesion', 'logout',
    ],
    preguntas: [
      {
        texto: '¿Cómo inicio sesión?',
        respuesta:
          'En la pantalla de ingreso escribe tu correo y contraseña y pulsa «Iniciar sesión». Después serás llevado al Panel con las secciones correspondientes a tu rol.',
      },
      {
        texto: '¿Cómo salgo de la aplicación?',
        respuesta:
          'Usa el botón de cerrar sesión en la cabecera, a la derecha. Cierra la sesión de forma segura y vuelve a la pantalla de ingreso.',
      },
    ],
  },
  {
    id: 'registro',
    titulo: 'Creación de cuenta',
    ruta: null,
    icono: 'person_add',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Solicitud de enlace de registro y confirmación con nombre, contraseña y ficha de aprendiz.',
    descripcion:
      'Si aún no tienes cuenta, desde la pantalla de ingreso puedes pulsar «Crear cuenta» para solicitar un enlace de registro. Al abrir el enlace (que incluye un token), escribe tu nombre y contraseña. Si eres aprendiz del SENA, puedes diligenciar la ficha de aprendiz para que el administrador la valide.',
    pasos: [
      'En la pantalla de ingreso, pulsa «Crear cuenta».',
      'Solicita el enlace y ábrelo desde tu correo.',
      'Completa nombre y contraseña; si eres aprendiz, diligencia la ficha y espera la validación.',
    ],
    palabrasClave: [
      'registro', 'registrarme', 'crear cuenta', 'nueva cuenta', 'enlace', 'token',
      'confirmar cuenta', 'aprendiz', 'ficha aprendiz', 'contraseña',
    ],
    preguntas: [
      {
        texto: '¿Cómo me registro en LAB_FICAT?',
        respuesta:
          'En la pantalla de ingreso pulsa «Crear cuenta», solicita el enlace de registro y ábrelo desde tu correo. Allí defines tu nombre y contraseña; si eres aprendiz, completa la ficha para que el administrador la apruebe.',
      },
    ],
  },
  {
    id: 'seguimiento',
    titulo: 'Consulta pública de muestras',
    ruta: 'seguimiento',
    icono: 'travel_explore',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Seguimiento por código sin iniciar sesión: etapas, novedades, resultados, factura y respuestas.',
    descripcion:
      'La página de seguimiento permite consultar una muestra sin cuenta. Ingresa el código con formato 0000-0000 para ver la etapa actual, el historial de eventos con fecha y hora, las novedades (incluidas demoras y nueva fecha estimada), el estado de los resultados, la disponibilidad del informe y el estado de la factura. Si hay una incidencia que requiere acción del cliente, puedes responder con texto y adjuntos. Esta página es de solo lectura excepto esa respuesta.',
    pasos: [
      'Entra a «Consulta de muestras» desde la pantalla de ingreso o desde el menú.',
      'Escribe el código de la muestra (por ejemplo 0001-2026).',
      'Revisa la etapa actual, el historial y las novedades; responde incidencias si te solicitan información.',
    ],
    palabrasClave: [
      'seguimiento', 'consultar muestra', 'consultar estado', 'codigo', '0000-0000',
      'rastrear', 'donde esta mi muestra', 'estado publico', 'sin cuenta', 'publico',
      'novedades', 'demora', 'incidencia cliente', 'adjuntos',
    ],
    preguntas: [
      {
        texto: '¿Cómo consulto el estado de mi muestra?',
        respuesta:
          'Entra a «Consulta de muestras», escribe el código que te entregaron (formato 0000-0000) y pulsa buscar. Verás la etapa actual, el historial, novedades, resultados, factura y disponibilidad del informe. No necesitas iniciar sesión.',
      },
      {
        texto: '¿Puedo ver los resultados en el seguimiento?',
        respuesta:
          'Sí. La página pública muestra el estado de los resultados y si el informe ya está disponible. No revela información interna que no esté habilitada para el cliente.',
      },
      {
        texto: '¿Cómo respondo una incidencia desde el seguimiento?',
        respuesta:
          'Cuando una incidencia requiere acción del cliente, aparece en la consulta de la muestra. Puedes escribir tu respuesta y adjuntar archivos; el personal del laboratorio la verá en la sección Incidencias.',
      },
    ],
  },
  {
    id: 'encuesta',
    titulo: 'Encuesta de satisfacción',
    ruta: null,
    icono: 'sentiment_satisfied',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Calificación de 1 a 5 y comentarios sobre el servicio, por código de muestra.',
    descripcion:
      'Al finalizar el servicio, el cliente puede acceder a la encuesta de satisfacción mediante un enlace con el código de la muestra. La página permite calificar de 1 a 5 y escribir comentarios. Es pública y no requiere iniciar sesión; los comentarios ayudan a mejorar el servicio del laboratorio.',
    pasos: [
      'Abre el enlace de la encuesta que recibiste (incluye el código).',
      'Selecciona una calificación del 1 al 5.',
      'Escribe tus comentarios y envía la encuesta.',
    ],
    palabrasClave: [
      'encuesta', 'satisfaccion', 'calificar', 'calificacion', 'opinion', 'comentarios',
      'estrellas', '1 a 5', 'feedback', 'valorar servicio',
    ],
    preguntas: [
      {
        texto: '¿Cómo envío la encuesta de satisfacción?',
        respuesta:
          'Abre el enlace que te enviaron con el código de la muestra, selecciona una calificación entre 1 y 5, escribe tus comentarios si quieres y pulsa «Enviar». No necesitas iniciar sesión.',
      },
    ],
  },
  {
    id: 'firma',
    titulo: 'Firma de la recepción',
    ruta: null,
    icono: 'draw',
    roles: ['admin', 'encargado', 'usuario'],
    resumen: 'Firma pública de la recepción de una muestra mediante enlace con token.',
    descripcion:
      'Cuando el laboratorio envía la recepción para firma, el cliente recibe un enlace con un token. En esa página se visualiza el PDF de la recepción, se sube una imagen de la firma (PNG o JPG de hasta 1 MB), se marca la autorización y se envía. No requiere iniciar sesión.',
    pasos: [
      'Abre el enlace de firma que recibiste.',
      'Revisa el PDF de la recepción y carga tu firma en PNG o JPG (máximo 1 MB).',
      'Marca la autorización y envía la firma.',
    ],
    palabrasClave: [
      'firma', 'firmar', 'recepcion firmar', 'token', 'autorizacion', 'png', 'jpg', '1 mb',
    ],
    preguntas: [
      {
        texto: '¿Cómo firmo la recepción de una muestra?',
        respuesta:
          'Abre el enlace de firma que te enviaron, revisa el PDF de la recepción, carga una imagen PNG o JPG de tu firma (hasta 1 MB), marca la autorización y envíala. No necesitas iniciar sesión.',
      },
    ],
  },
]

/** Preguntas que se muestran al abrir el chat por primera vez. */
export const SUGERENCIAS_INICIALES = [
  '¿Cómo registro una muestra?',
  '¿Qué son los parámetros?',
  '¿Cómo genero una factura?',
  'Explícame el recorrido de la app',
]

/** Preguntas de rescate cuando no se encontró ninguna coincidencia. */
export const SUGERENCIAS_FUERA_TEMA = [
  '¿Cómo consulto el estado de mi muestra?',
  '¿Qué significan los estados de una solicitud?',
  '¿Cómo genero un informe?',
]

/** Saludo que abre la conversación. */
export const MENSAJE_BIENVENIDA = {
  id: 'bienvenida',
  autor: 'bot',
  texto:
    '¡Hola! Soy el asistente de LAB_FICAT. Puedo explicarte cada sección de la aplicación y ayudarte a encontrarla. Solo respondo preguntas sobre esta aplicación.',
  sugerencias: SUGERENCIAS_INICIALES,
}

/** Pasos del recorrido guiado. `ancla` debe coincidir con un data-tour del DOM. */
export const PASOS_TOUR = [
  {
    id: 'flujo-inicial', titulo: 'Del cliente al informe', ancla: null, ruta: null,
    roles: ['admin', 'encargado', 'usuario'],
    texto: 'Micro te acompaña durante el servicio. El laboratorio registra al cliente y su solicitud, prepara la oferta, coordina la aceptación y el pago cuando corresponda, recibe la muestra, analiza y publica el informe.',
    lista: ['Cliente y solicitud → Oferta y aceptación.', 'Pago cuando corresponda → Recepción y análisis.', 'Validación → Informe, facturación y disposición.', 'El cliente consulta el avance con su código o enlace privado.'],
  },
  {
    id: 'actualizaciones', titulo: 'Cómo te mantienes al día', ancla: null, ruta: null,
    roles: ['admin', 'encargado', 'usuario'],
    texto: 'Espera la confirmación al guardar un cambio. El Panel y el contador de notificaciones se consultan cada 30 segundos. En las demás secciones vuelve a cargar la lista o entra de nuevo para consultar cambios. En la consulta pública pulsa «Consultar».',
    lista: ['Las acciones disponibles dependen de tu rol y de tus permisos de edición.', 'Micro explica los pasos; tú revisas y confirmas los datos de cada operación.', 'Puedes minimizar el chat y continuar la guía cuando lo necesites.'],
  },
  {
    id: 'bienvenida-menu',
    titulo: 'Tu punto de partida',
    ancla: 'menu',
    ruta: 'panel',
    roles: ['admin', 'encargado', 'usuario'],
    texto:
      'Este es el menú principal de LAB_FICAT: desde aquí se abre cada sección de la aplicación. En una pantalla pequeña puedes desplegarlo con el botón de menú. En la cabecera superior ves siempre la sección en la que estás, esta guía, las notificaciones pendientes y tu perfil con el botón de cerrar sesión. El menú se adapta a tu rol: solo aparecen las secciones que tienes permitidas.',
    lista: [
      'Menú lateral: accesos a las secciones disponibles para tu cuenta.',
      'Todas las secciones en un solo plano, sin submenús ni niveles.',
      'Al elegir una opción, el menú se cierra solo y entras a la sección.',
      'La campana muestra las notificaciones pendientes; al pulsarla abres la bandeja.',
      'Tu perfil y «Cerrar sesión» quedan a la derecha de la cabecera.',
    ],
    instrucciones: [
      'Localiza el menú lateral; en el móvil ábrelo con el botón de menú.',
      'Localiza la sección que necesitas; las que no corresponden a tu rol no aparecen.',
      'Haz clic en la opción: el menú se cierra y entras a la sección.',
      'Si vuelves a pulsar la hamburguesa, el menú se pliega de nuevo.',
    ],
  },
  {
    id: 'panel',
    titulo: 'Panel de control',
    ancla: 'vista-panel',
    ruta: 'panel',
    roles: ['admin', 'encargado', 'usuario'],
    texto:
      'El Panel de control es la pantalla inicial de LAB_FICAT y tu punto de partida en cada jornada. Resume en una sola vista lo que está pasando en el laboratorio: ingresos, solicitudes recibidas, muestras en curso e incidencias abiertas. Puedes cambiar el período de análisis, revisar indicadores y gráficas, y usar los accesos rápidos para abrir cualquier módulo sin volver a abrir el menú.',
    lista: [
      'Períodos: 7D, 30D, 90D y 12M; todo el contenido se recalcula al cambiarlo.',
      'Tarjetas de indicadores con su valor y su variación frente al período anterior.',
      'Gráficas de tendencia de solicitudes, muestras e ingresos.',
      'Accesos rápidos a las secciones más usadas por tu rol.',
      'Tanto indicadores como accesos son clicable.',
    ],
    instrucciones: [
      'Elige el período en la fila superior (7D, 30D, 90D o 12M).',
      'Revisa las tarjetas de indicadores: valor principal y comparación.',
      'Baja a las gráficas para ver la tendencia de cada dato en el período.',
      'Haz clic en un indicador o en un acceso rápido para ir directo a esa sección.',
      'Para volver aquí, pulsa Panel en el menú.',
    ],
  },
  {
    id: 'panel-kpis',
    titulo: 'Indicadores y gráficas',
    ancla: 'vista-panel',
    ruta: 'panel',
    roles: ['admin', 'encargado'],
    texto:
      'Este bloque reúne los números que interesan de un vistazo: ingresos acumulados, solicitudes recibidas, muestras activas e incidencias abiertas. Cada tarjeta es también un acceso directo: al pulsarla te lleva a la sección donde se gestiona ese dato, para que pases del dato a la acción sin buscar en el menú. Los miran principalmente el administrador y el encargado, que son quienes deciden con esta información.',
    lista: [
      'Ingresos: suma de los pagos confirmados en el período elegido.',
      'Solicitudes y muestras: el volumen de trabajo del laboratorio.',
      'Incidencias abiertas: novedades y demoras que siguen sin resolver.',
      'Cada tarjeta muestra la variación frente al período anterior.',
      'Las gráficas de abajo muestran la evolución en el tiempo.',
    ],
    instrucciones: [
      'Asegúrate de tener arriba el período que quieres analizar.',
      'Compara las cuatro tarjetas: ingresos, solicitudes, muestras e incidencias.',
      'Haz clic en la tarjeta que te interese para abrir su sección.',
      'Si el número de incidencias sube, entra a Incidencias y atiende las novedades.',
    ],
  },
  {
    id: 'clientes',
    titulo: 'Clientes',
    ancla: 'vista-clientes',
    ruta: 'clientes',
    roles: ['admin', 'encargado'],
    texto:
      'En Clientes registras y consultas a quienes usan el laboratorio: personas u organizaciones del SENA (interno) o de fuera (externo). Cada ficha concentra la identificación, los datos de contacto y el historial completo de solicitudes, así que siempre puedes ver qué ha pedido un cliente y en qué estado está. Es el primer paso del flujo: antes de crear una solicitud, el cliente debe estar aquí.',
    lista: [
      'Tabla con buscador por nombre, identificación o correo.',
      'Tipo de cliente: interno SENA o externo; define el flujo de cotización y pago.',
      'Ficha con datos de contacto e historial de solicitudes.',
      'Acciones: crear, editar y abrir el detalle de cada cliente.',
      'Solo administrador y encargado ven esta sección.',
    ],
    instrucciones: [
      'Pulsa «Nuevo cliente».',
      'Selecciona el tipo: interno SENA o externo.',
      'Completa identificación, nombre y datos de contacto; el formulario valida los campos obligatorios.',
      'Guarda: el cliente queda en la lista y ya puede usarse en una solicitud.',
      'Para ver su historial, haz clic en la fila y abre su ficha.',
      'Para corregir datos, abre la ficha y pulsa «Editar».',
    ],
  },
  {
    id: 'solicitudes',
    titulo: 'Solicitudes',
    ancla: 'vista-solicitudes',
    ruta: 'solicitudes',
    roles: ['admin', 'encargado'],
    texto:
      'Toda petición de análisis nace en Solicitudes. Aquí registras quién pide qué análisis, con qué prioridad y si es un trabajo interno o externo. La solicitud avanza por sus estados —pendiente, cotizada, aceptada, pagada o rechazada— y desde ella se lanzan las acciones siguientes: cotizar, registrar el pago y abrir la recepción de la muestra. Es el centro del flujo operativo del laboratorio.',
    lista: [
      'Píldoras de estado para filtrar: pendiente, cotizada, aceptada, pagada, rechazada.',
      'Prioridad baja, media o alta, con marca de atención inmediata y motivo.',
      'Acciones por fila: cotizar, registrar pago y abrir Recepción.',
      'Una solicitud pendiente es la que todavía no tiene cotización.',
      'Las urgentes destacan en la lista para que no se pierdan.',
    ],
    instrucciones: [
      'Pulsa «Nueva solicitud».',
      'Selecciona el cliente y el tipo: interna o externa.',
      'Asigna la prioridad; si es urgente, activa «Atención inmediata» y escribe el motivo.',
      'Indica los parámetros o análisis solicitados y guarda; queda en estado pendiente.',
      'Cuando la cotización esté aceptada y pagada, usa la acción «Recepción» para registrar la muestra.',
    ],
  },
  {
    id: 'muestras',
    titulo: 'Muestras y recepción',
    ancla: 'vista-muestras',
    ruta: 'muestras',
    roles: ['admin', 'encargado'],
    texto:
      'En Muestras se recibe la muestra física del cliente: se describe el alimento, se elige el tipo físico (sólido o líquido) y la cantidad, se seleccionan los parámetros a analizar y el sistema genera automáticamente el código con formato consecutivo-año. Desde la ficha aceptas o rechazas la muestra, imprimes el rótulo, envías la recepción para firma y avanzas por las etapas del análisis hasta los resultados validados.',
    lista: [
      'Recepción desde la solicitud o desde la propia sección Muestras.',
      'Código automático 0000-AAAA; es el que se usa en el seguimiento público.',
      'Aviso si la cantidad es inferior a 300 g o ml.',
      'Vista previa e impresión del rótulo con el código de la muestra.',
      'Etapas: ingresada → en proceso → en análisis → resultados validados.',
      'Línea de tiempo con cada evento de la muestra.',
    ],
    instrucciones: [
      'Abre «Recepción» desde la solicitud o pulsa «Nueva recepción» en Muestras.',
      'Describe el alimento, elige el tipo físico y la cantidad; la unidad (g/ml) se ajusta sola.',
      'Selecciona los parámetros a analizar y revisa el código y el rótulo generados.',
      'Acepta la muestra, o recházala indicando el motivo (obligatorio).',
      'Envía la recepción para firma y, cuando esté firmada, avanza las etapas desde la ficha.',
      'Registra observaciones y consulta la línea de tiempo en cada etapa.',
    ],
  },
  {
    id: 'parametros',
    titulo: 'Parámetros de análisis',
    ancla: 'vista-parametros',
    ruta: 'parametros',
    roles: ['admin', 'encargado'],
    texto:
      'Parámetros es el catálogo de los análisis que ofrece el laboratorio: humedad, grasa, proteína, cenizas… Cada parámetro tiene nombre, descripción, precio en pesos colombianos, unidad y estado activo o inactivo. Este catálogo alimenta las recepciones de muestras y las cotizaciones, así que mantenerlo al día es lo que hace que los precios de las propuestas sean correctos.',
    lista: [
      'Precio en pesos colombianos que se multiplica al cotizar.',
      'Unidad del resultado (%, g/100 g, mg/kg…).',
      'Estado activo o inactivo: los inactivos no aparecen en lo nuevo.',
      'Tabla con buscador para localizar un análisis rápido.',
      'Solo el administrador accede a la gestión del catálogo.',
    ],
    instrucciones: [
      'Pulsa «Nuevo parámetro».',
      'Escribe nombre, descripción, precio en COP y unidad.',
      'Guarda y déjalo activo para que aparezca al cotizar y al recibir muestras.',
      'Para editar precio o nombre, abre la fila desde la tabla.',
      'Para retirarlo del catálogo sin borrarlo, cámbiale el estado a inactivo.',
    ],
  },
  {
    id: 'cotizaciones',
    titulo: 'Cotizaciones',
    ancla: 'vista-cotizaciones',
    ruta: 'cotizaciones',
    roles: ['admin', 'encargado'],
    texto:
      'En Cotizaciones se calcula el valor del trabajo antes de que el cliente lo acepte. Se eligen los parámetros y las cantidades, y el sistema calcula subtotal y total en pesos colombianos. La propuesta se descarga en PDF y se envía al cliente; después sigue sus estados —borrador, enviada, aceptada o rechazada— hasta que la aceptación habilita el pago y, con él, el resto del flujo.',
    lista: [
      'Cálculo automático: precio del parámetro por la cantidad, más subtotal y total.',
      'Estados: borrador, enviada, envío fallido, aceptada y rechazada.',
      'Descarga de la oferta en PDF para enviarla al cliente.',
      'Se genera desde la lista o directamente desde la solicitud.',
    ],
    instrucciones: [
      'Pulsa «Solicitud y cotización» para una oferta completa o «Cotizar solicitud existente».',
      'Agrega los parámetros del catálogo e indica la cantidad de cada uno.',
      'Revisa el subtotal y el total calculados automáticamente en pesos.',
      'En la oferta completa firma y pulsa «Finalizar y ver PDF»; el correo para aceptación queda programado. En una solicitud existente pulsa «Generar cotización».',
      'Cuando el cliente la acepte, pásate a Pagos a registrar el pago.',
    ],
  },
  {
    id: 'pagos',
    titulo: 'Pagos',
    ancla: 'vista-pagos',
    ruta: 'pagos',
    roles: ['admin', 'encargado'],
    texto:
      'En Pagos se registra el pago de una cotización aceptada. Es una simulación pensada para el entorno académico: no se piden datos de tarjeta ni hay conexión con bancos, pero mantiene el flujo real. Un pago confirmado habilita el avance de la muestra cuando el cliente es externo; puedes confirmarlo o simular un fallo para probar los dos caminos.',
    lista: [
      'Solo aparecen cotizaciones aceptadas, listas para pagar.',
      'Confirmar el pago o simular un fallo para probar el flujo.',
      'Búsqueda sin importar acentos y filtro por estado.',
      'Estado confirmado: el avance de la muestra queda habilitado.',
    ],
    instrucciones: [
      'Entra a Pagos y localiza la cotización aceptada.',
      'Pulsa la acción de registro del pago.',
      'Elige «Confirmar» (o simula un fallo si quieres probar ese camino).',
      'Verifica que el estado pase a confirmado antes de seguir con la muestra.',
    ],
  },
  {
    id: 'resultados',
    titulo: 'Resultados',
    ancla: 'vista-resultados',
    ruta: 'resultados',
    roles: ['admin', 'encargado'],
    texto:
      'Resultados funciona en dos paneles: a la izquierda las muestras, a la derecha los análisis pendientes de la seleccionada. Para cada parámetro se escribe el valor obtenido y se valida; si un análisis salió mal, se devuelve a la etapa anterior con motivo de repetición. Solo cuando todos los resultados están validados la muestra avanza de etapa y se habilita la generación del informe.',
    lista: [
      'Panel izquierdo: lista de muestras; panel derecho: parámetros pendientes.',
      '«Validar» confirma el resultado; «Devolver» lo regresa con motivo obligatorio.',
      'Al validar todo, la muestra cambia de etapa automáticamente.',
      'Sin todos los validados no se puede generar el informe.',
      'Cada acción queda registrada en la línea de tiempo.',
    ],
    instrucciones: [
      'Selecciona una muestra en el panel izquierdo.',
      'Escribe el valor obtenido de cada parámetro en el panel derecho.',
      'Guarda y pulsa «Validar» en los resultados confirmados.',
      'Si un análisis falló, devuélvelo e indica el motivo de la repetición.',
      'Cuando todo esté validado, avanza la etapa para habilitar el informe.',
    ],
  },
  {
    id: 'incidencias',
    titulo: 'Incidencias',
    ancla: 'vista-incidencias',
    ruta: 'incidencias',
    roles: ['admin', 'encargado'],
    texto:
      'Incidencias registra las novedades del proceso: demoras, cambios de fecha y solicitudes de información al cliente. Cada incidencia se asocia a una muestra, tiene tipo y estado, y puede hacerse visible para que el cliente la vea en su seguimiento público y responda desde ahí. También desde esta sección se ajusta manualmente el estado de una muestra.',
    lista: [
      'Tipos: informativa, demora (con nueva fecha) o requiere acción del cliente.',
      'Estados: abierta, en revisión, esperando cliente, aprobada y cerrada.',
      'Visibilidad para el cliente en el seguimiento público de la muestra.',
      'Historial de respuestas que el cliente envía con texto y adjuntos.',
      'Ajuste manual del estado de la muestra.',
    ],
    instrucciones: [
      'Pulsa «Nueva incidencia».',
      'Selecciona la muestra y el tipo de incidencia.',
      'Describe la novedad; si es una demora, registra la nueva fecha estimada.',
      'Marca la visibilidad al cliente si debe aparecer en su seguimiento.',
      'Revisa la respuesta del cliente, aprueba y cierra la incidencia.',
    ],
  },
  {
    id: 'informes',
    titulo: 'Informes',
    ancla: 'vista-informes',
    ruta: 'informes',
    roles: ['admin', 'encargado'],
    texto:
      'En Informes se genera el documento final que recibe el cliente. Solo aparecen las muestras con todos los resultados validados, porque el informe refleja exactamente esos valores, y la vista previa muestra lo que se va a incluir. El documento pasa por los estados borrador, generado, disponible y enviado; permite descarga demostrativa y envío por correo simulado, y el cliente ve el aviso en su seguimiento.',
    lista: [
      'Requisito: todos los resultados de la muestra validados.',
      'Vista previa del contenido antes de generarlo.',
      'Estados: borrador → generado → disponible → enviado.',
      'Descarga demostrativa del documento.',
      'Envío simulado por correo al cliente.',
    ],
    instrucciones: [
      'Entra a Informes y elige una muestra con resultados validados.',
      'Revisa la vista previa con los resultados incluidos.',
      'Pulsa «Generar informe» y márcalo como disponible.',
      'Descárgalo y registra el envío simulado al cliente.',
    ],
  },
  {
    id: 'notificaciones',
    titulo: 'Notificaciones',
    ancla: 'vista-notificaciones',
    ruta: 'notificaciones',
    roles: ['admin', 'encargado'],
    texto:
      'Notificaciones es la bandeja de correo simulado del laboratorio: aquí quedan los avisos pendientes y los ya enviados. Puedes crear notificaciones manuales, filtrar por estado, buscar sin importar acentos, simular el envío o un fallo y reenviar hasta tres intentos. La campana de la cabecera muestra cuántas hay pendientes y lleva directo a esta sección.',
    lista: [
      'Filtros: todas, pendientes y enviadas.',
      'Buscador que ignora acentos y mayúsculas.',
      'Simulación de envío y de fallo, con hasta tres reintentos.',
      'Contador de pendientes en la campana de la cabecera.',
      'Entorno académico: no se envían correos reales.',
    ],
    instrucciones: [
      'Revisa el contador de la campana en la cabecera.',
      'Filtra entre todas, pendientes y enviadas; usa el buscador si necesitas localizar una.',
      'Crea una notificación manual o selecciona una existente.',
      'Simula el envío o reenvíala; el sistema controla los intentos permitidos.',
    ],
  },
  {
    id: 'facturas',
    titulo: 'Facturación',
    ancla: 'vista-facturas',
    ruta: 'facturas',
    roles: ['admin', 'encargado'],
    texto:
      'En Facturación se genera la factura electrónica de un pago confirmado, usando Factus en modo sandbox (pruebas, sin conexión con la DIAN productiva). Por eso solo se factura sobre pagos ya confirmados y por eso la factura no tiene validez tributaria real: es un simulacro fiel del proceso, pensado para entrenar el flujo completo. Puedes consultar el estado, ver el historial y anular cuando aplique.',
    lista: [
      'Origen obligatorio: un pago confirmado.',
      'Estados: pendiente, generada, enviada, anulada o error.',
      'Historial de cada factura y anulación cuando aplique.',
      'El cliente ve el estado de facturación en su seguimiento público.',
      'Modo sandbox: sin validez tributaria real.',
    ],
    instrucciones: [
      'Entra a Facturación y localiza el pago confirmado.',
      'Pulsa «Generar factura»: se crea en Factus modo sandbox.',
      'Consulta el estado y el historial resultantes.',
      'Si corresponde, anula la factura desde la misma fila.',
    ],
  },
  {
    id: 'disposiciones',
    titulo: 'Disposición final',
    ancla: 'vista-disposiciones',
    ruta: 'disposiciones',
    roles: ['admin', 'encargado'],
    texto:
      'Disposición es el último paso del servicio: se decide qué ocurre físicamente con la muestra cuando el análisis terminó. Puede devolverse al cliente o desecharse, y se registran la fecha de permanencia, la salida física y el motivo. El sistema conserva el registro durante los siete días hábiles exigidos y, si lo activas, notifica al cliente.',
    lista: [
      'Dos salidas posibles: devolución al cliente o desecho.',
      'Fechas de permanencia y de salida física.',
      'Motivo y observaciones del movimiento.',
      'Registro conservado durante siete días hábiles.',
      'Notificación opcional al cliente.',
    ],
    instrucciones: [
      'Selecciona la muestra que ya terminó su análisis.',
      'Elige la salida: «Devolución» o «Desecho».',
      'Registra la fecha de salida y el motivo (y observaciones si aplica).',
      'Activa la notificación al cliente si quieres avisarle.',
      'Guarda el registro para que quede en el historial.',
    ],
  },
  {
    id: 'usuarios',
    titulo: 'Usuarios (solo administrador)',
    ancla: 'vista-usuarios',
    ruta: 'usuarios',
    roles: ['admin'],
    texto:
      'Usuarios es la sección exclusiva del administrador. Aquí se crean las cuentas del personal, se asignan roles (administrador, encargado o usuario), se validan las fichas de aprendiz de los aprendices SENA y se activan o desactivan cuentas. Los cambios de permisos se reflejan de inmediato en el menú y en las acciones disponibles de cada pantalla; los demás perfiles no ven esta sección.',
    lista: [
      'Roles: administrador (total), encargado (operativo) y usuario (consulta).',
      'Creación y edición de cuentas con su rol.',
      'Fichas de aprendiz pendientes para aprobar o rechazar.',
      'Activar y desactivar cuentas sin borrar su historial.',
      'Visible solo para el rol administrador.',
    ],
    instrucciones: [
      'Pulsa «Nuevo usuario» y completa los datos de la cuenta.',
      'Asigna el rol: define qué secciones verá esa persona.',
      'Si es aprendiz, revisa su ficha y apruébala o recházala.',
      'Activa o desactiva cuentas según el personal que deba ingresar.',
    ],
  },
  {
    id: 'seguimiento',
    titulo: 'Seguimiento público y encuesta',
    ancla: null,
    ruta: null,
    roles: ['admin', 'encargado', 'usuario'],
    texto:
      'La consulta pública cierra el ciclo: con el código de la muestra cualquier persona puede ver el avance del servicio sin cuenta ni contraseña. Se muestran la etapa actual, el historial con fecha y hora, las novedades visibles, el estado de resultados e informe y la factura. Si una incidencia requiere la acción del cliente, este puede responder con texto, y al finalizar el servicio recibe el enlace de la encuesta de satisfacción.',
    lista: [
      'Código con formato 0000-0000 (por ejemplo 0001-2026).',
      'Historial de eventos con fecha y hora.',
      'Novedades y demoras que el laboratorio marcó como visibles.',
      'Estado de resultados, informe y factura.',
      'Encuesta de satisfacción del 1 al 5 al terminar el servicio.',
    ],
    instrucciones: [
      'Entra a «Consulta de muestras» desde la pantalla de ingreso o desde el menú.',
      'Escribe el código de la muestra (formato 0000-0000) y pulsa buscar.',
      'Revisa etapa, historial, novedades, resultados, informe y factura.',
      'Si te solicitan información, responde a la incidencia con texto.',
      'Al terminar el servicio, abre el enlace de la encuesta y califica del 1 al 5.',
    ],
  },
]
