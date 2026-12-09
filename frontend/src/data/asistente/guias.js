import { SECCIONES, PASOS_TOUR } from './conocimiento.js'

export const VERSION_TUTORIAL = 2
export const NOMBRES_ROL = { admin: 'administrador', encargado: 'encargado', usuario: 'usuario de consulta' }
export const SUGERENCIAS_PUBLICAS = ['¿Cómo consulto mi muestra?', '¿Cómo descargo mi informe?', '¿Cómo respondo una incidencia?']

export const GUIAS_PUBLICAS = {
  consulta: {
    titulo: 'Consultar mi muestra',
    pasos: [
      { titulo: 'Ten tu código a mano', texto: 'Busca el código de muestra (por ejemplo, 0042-2026) o el enlace privado que recibiste por correo. No necesitas crear una cuenta.', ancla: 'consulta-codigo' },
      { titulo: 'Consulta el avance', texto: 'Escribe el código en «Código de seguimiento» y pulsa «Consultar». Si no aparece, revisa los caracteres y pide al laboratorio que confirme el código.', ancla: 'consulta-codigo' },
      { titulo: 'Revisa qué sigue', texto: 'Lee la etapa actual y las novedades. Si aparece «Necesitamos información», responde allí. Para consultar cambios vuelve a pulsar «Consultar».', ancla: 'consulta-estado' },
    ],
  },
  informe: {
    titulo: 'Obtener mi informe',
    pasos: [
      { titulo: 'Abre tu enlace privado', texto: 'Usa el enlace de seguimiento del correo del laboratorio. El código corto muestra el avance; la descarga requiere el enlace privado.', ancla: 'consulta-codigo' },
      { titulo: 'Comprueba la disponibilidad', texto: 'En «Resultados e informe» revisa si el laboratorio ya publicó el informe. Si sigue en preparación, aún no hay un documento para descargar.', ancla: 'consulta-informe' },
      { titulo: 'Encuesta y descarga', texto: 'Si aparece «Responder encuesta para descargar», completa la encuesta y vuelve a la consulta. Cuando esté habilitado, pulsa «Descargar informe PDF».', ancla: 'consulta-informe' },
    ],
  },
  incidencia: {
    titulo: 'Responder al laboratorio',
    pasos: [
      { titulo: 'Consulta tu muestra', texto: 'Abre tu enlace de seguimiento o introduce el código de muestra y pulsa «Consultar».', ancla: 'consulta-codigo' },
      { titulo: 'Lee la solicitud', texto: 'Busca «Necesitamos información». Esta sección aparece cuando hay una incidencia abierta. Lee qué información solicita el laboratorio.', ancla: 'consulta-incidencia' },
      { titulo: 'Envía tu respuesta', texto: 'Escribe en «Tu respuesta» y pulsa «Enviar respuesta». Espera el mensaje de confirmación; el laboratorio revisará lo que enviaste.', ancla: 'consulta-incidencia' },
    ],
  },
}

export function obtenerGuia(id, publico = false) {
  if (publico) return GUIAS_PUBLICAS[id] || null
  if (id === 'cotizaciones') return {
    titulo: 'Crear una cotización', ruta: 'cotizaciones', requiereEdicion: true,
    pasos: [
      { titulo: 'Elige cómo empezar', texto: 'Pulsa «Solicitud y cotización» para crear la oferta completa. Si ya existe una solicitud, usa «Cotizar solicitud existente».', ancla: 'cotizacion-crear' },
      { titulo: 'Identifica al cliente', texto: 'En la oferta, busca al cliente por nombre, correo o documento, o completa sus datos. Para una solicitud existente, selecciónala en «Solicitud». Revisa los datos antes de continuar.' },
      { titulo: 'Define los análisis', texto: 'Agrega los análisis del catálogo y sus cantidades. En la oferta completa también debes describir la muestra e indicar método, técnica, vigencia y plazo de entrega.' },
      { titulo: 'Revisa y guarda', texto: 'Verifica parámetros, cantidades y datos de contacto. En la oferta, firma como responsable y pulsa «Finalizar y ver PDF»; para una solicitud existente, revisa el total y pulsa «Generar cotización». Espera la confirmación de guardado.' },
      { titulo: 'Acompaña la aceptación', texto: 'En la oferta completa, revisa el PDF y el estado del correo para firma. La cotización simple permite cambiar el estado desde la tabla. Cuando esté aceptada y requiera pago, continúa en Pagos.', ruta: 'pagos' },
    ],
  }
  const seccion = SECCIONES.find(s => s.id === id)
  const recorrido = PASOS_TOUR.find(s => s.id === id)
  if (!seccion || !(recorrido?.instrucciones || seccion.pasos)?.length) return null
  return {
    titulo: seccion.titulo, ruta: seccion.ruta,
    pasos: (recorrido?.instrucciones || seccion.pasos).map((texto, i) => ({ titulo: `Paso ${i + 1}`, texto })),
  }
}

export function bienvenida(rol, nombre, publico) {
  return {
    id: 'bienvenida', autor: 'bot',
    texto: publico
      ? '¡Hola! Soy Micro, tu microscopio guía. Te acompaño a consultar tu muestra, responder al laboratorio y encontrar tu informe. Elige una pregunta para empezar.'
      : `¡Hola${nombre ? `, ${nombre.split(' ')[0]}` : ''}! Soy Micro, tu compañero de laboratorio. Te ayudaré como ${NOMBRES_ROL[rol] || 'usuario'}: puedes preguntarme qué hace una sección o pedirme que te acompañe paso a paso.`,
    sugerencias: publico || rol === 'usuario' ? SUGERENCIAS_PUBLICAS : ['¿Cómo hago una cotización?', '¿Cómo funciona el flujo?', '¿Cómo se actualiza la información?'],
  }
}
