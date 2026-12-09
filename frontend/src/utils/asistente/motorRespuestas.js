/**
 * @fileoverview /utils/asistente/motorRespuestas.js
 *
 * Motor de respuestas DEL DOMINIO LAB_FICAT.
 *
 * No consulta internet, no llama a API y no usa IA externa: únicamente lee
 * /data/asistente/conocimiento.js. Eso garantiza que el asistente no pueda
 * responder preguntas ajenas a la aplicación ni inventar información.
 *
 * La coincidencia es deliberadamente simple y predecible: normalización,
 * palabras clave y puntaje. Si ninguna sección supera el umbral, se devuelve
 * el mensaje fijo de "fuera de tema" con sugerencias de preguntas válidas.
 */
import {
  SECCIONES,
  SUGERENCIAS_INICIALES,
  SUGERENCIAS_FUERA_TEMA,
} from '../../data/asistente/conocimiento.js'
import { obtenerGuia, SUGERENCIAS_PUBLICAS } from '../../data/asistente/guias.js'

const UMBRAL = 6

/** Términos demasiado generales: por sí solos no prueban que sea sobre LAB_FICAT. */
const GENERICAS = new Set([
  'aplicacion', 'aplicativo', 'sistema', 'programa', 'pagina', 'web',
  'herramienta', 'servicio', 'laboratorio', 'cosa', 'cosas', 'opinion', 'idea',
])

const STOP_WORDS = new Set([
  'el', 'los', 'las', 'una', 'uno', 'que', 'cual', 'cuales', 'como', 'donde', 'cuando',
  'para', 'por', 'con', 'sin', 'del', 'al', 'de', 'la', 'en', 'y', 'o', 'mi', 'me',
  'se', 'su', 'hay', 'puedo', 'puedes', 'debo', 'hacer', 'sabes', 'sabe', 'dime',
  'explica', 'explicame', 'quiero', 'necesito', 'tengo', 'esto', 'esta', 'este',
  'para', 'agua', 'porque', 'razon', 'algo', 'sobre', 'aca', 'aqui',
  'hace', 'hoy', 'ayer', 'mañana', 'manana',
])

/** Quita acentos, mayúsculas y signos de puntuación. */
export function normalizar(texto = '') {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Raíz muy simple: recorta plurales para que "muestras" ≈ "muestra". */
function raiz(palabra) {
  if (palabra.length > 5 && palabra.endsWith('es')) return palabra.slice(0, -2)
  if (palabra.length > 4 && palabra.endsWith('s')) return palabra.slice(0, -1)
  return palabra
}

function tokenizar(texto = '') {
  return normalizar(texto)
    .split(' ')
    .filter((p) => p.length > 2 && !STOP_WORDS.has(p))
    .map(raiz)
}

function coincidir(tokens, texto) {
  const base = tokenizar(texto)
  if (!base.length) return 0
  return tokens.filter((t) => base.includes(t)).length
}

function tieneFrase(preguntaNormalizada, texto) {
  const frase = normalizar(texto)
  return frase.length > 3 && preguntaNormalizada.includes(frase)
}

const RESPUESTA_SALUDO = {
  texto:
    '¡Hola! Soy el asistente de LAB_FICAT. Estoy aquí para explicarte las secciones de la aplicación y ayudarte a encontrarlas. Pregúntame, por ejemplo, por las muestras, las cotizaciones o el seguimiento.',
  sugerencias: SUGERENCIAS_INICIALES,
}

const RESPUESTA_GRACIAS = {
  texto: '¡Con gusto! Si necesitas otra explicación sobre LAB_FICAT, estoy aquí.',
  sugerencias: SUGERENCIAS_INICIALES,
}

const RESPUESTA_TOUR = {
  texto:
    'Puedo mostrarte un recorrido guiado por todas las secciones de LAB_FICAT. Se resaltará cada parte de la pantalla mientras avanzamos. ¿Quieres que lo iniciemos?',
  accion: { tipo: 'tour', etiqueta: 'Iniciar recorrido' },
}

const RESPUESTA_FUERA_TEMA = {
  texto:
    'Solo puedo ayudarte con preguntas sobre LAB_FICAT. ¿Te gustaría saber sobre las solicitudes, las muestras o los resultados?',
  sugerencias: SUGERENCIAS_FUERA_TEMA,
}

/** Rutas que solo puede abrir el personal del laboratorio. */
const RUTAS_STAFF = new Set([
  'clientes', 'solicitudes', 'muestras', 'parametros', 'cotizaciones', 'pagos',
  'resultados', 'incidencias', 'informes', 'notificaciones', 'facturas',
  'disposiciones', 'usuarios',
])

const RUTAS_ADMIN = new Set(['usuarios', 'parametros'])

/** Indica si el rol actual puede abrir una ruta (para no ofrecer botones inútiles). */
export function puedeIrA(ruta, rol) {
  if (!ruta) return false
  if (!rol || rol === 'publico') return ruta === 'seguimiento'
  if (ruta === 'panel') return ['admin', 'encargado', 'usuario'].includes(rol)
  if (RUTAS_ADMIN.has(ruta)) return rol === 'admin'
  if (RUTAS_STAFF.has(ruta)) return ['admin', 'encargado'].includes(rol)
  return ruta === 'seguimiento'
}

/**
 * Califica una sección frente a la pregunta.
 * Las palabras clave pesan más que el texto largo: son sinónimos escritos
 * expresamente para captar la forma en que la gente pregunta.
 */
function calificarSeccion(tokens, fraseNormalizada, seccion) {
  let puntos = 0
  const tokensDominio = tokens.filter((t) => !GENERICAS.has(t))

  puntos += coincidir(tokens, seccion.palabrasClave.join(' ')) * 5
  puntos += coincidir(tokens, seccion.titulo) * 15
  puntos += coincidir(tokensDominio, seccion.preguntas.map((p) => p.texto).join(' ')) * 4
  puntos += coincidir(tokens, seccion.resumen) * 2
  puntos += coincidir(tokens, seccion.descripcion) * 1

  const frasesClave = Array.isArray(seccion.palabrasClave) ? seccion.palabrasClave : []
  // Solo las frases de varias palabras reciben bonus: si una palabra suelta
  // también lo recibiera, «aplicación» bastaría para responder cualquier tema.
  if (frasesClave.some((c) => normalizar(c).includes(' ') && tieneFrase(fraseNormalizada, c))) {
    puntos += 8
  }
  if (tieneFrase(fraseNormalizada, seccion.titulo)) puntos += 6

  return puntos
}

function mejorPregunta(tokens, fraseNormalizada, seccion) {
  let mejor = null
  let mejorPuntos = 0

  for (const item of seccion.preguntas || []) {
    let puntos = coincidir(tokens, item.texto) * 5
    if (tieneFrase(fraseNormalizada, item.texto)) puntos += 10
    if (puntos > mejorPuntos) {
      mejor = item
      mejorPuntos = puntos
    }
  }

  return mejorPuntos >= 3 ? mejor : null
}

/**
 * Responde una pregunta del usuario.
 * @param {string} texto
 * @param {string|null} rol Rol del usuario, para ocultar acciones no permitidas.
 * @returns {{ texto: string, pasos?: string[], accion?: object, sugerencias?: string[], seccion?: string }}
 */
export function responder(texto = '', rol = null, contexto = {}) {
  const frase = normalizar(texto)

  if (contexto.publico || !rol || rol === 'publico' || (rol === 'usuario' && /muestra|informe|incidencia|codigo|descarg|consulta|resultado/.test(frase))) return responderPublico(frase, contexto)

  if (/actualiz|sincron|novedades/.test(frase) && !/cotiza|cliente|parametro/.test(frase)) {
    return { texto: 'Los cambios se reflejan cuando el sistema confirma que se guardaron. El Panel y el contador de notificaciones se consultan cada 30 segundos. En las demás vistas vuelve a cargar la lista o entra de nuevo para ver los cambios. La consulta pública se actualiza al pulsar «Consultar».', accion: puedeIrA('notificaciones', rol) ? { tipo: 'ruta', ruta: 'notificaciones', etiqueta: 'Ver notificaciones' } : undefined }
  }

  if (!frase) return { ...RESPUESTA_FUERA_TEMA }

  if (/^(hola|buenas|buenos dias|buenas tardes|hey|hi|hello|saludos)$/.test(frase)) {
    return { ...RESPUESTA_SALUDO }
  }

  if (/^(gracias|agradecido|mil gracias)$/.test(frase)) {
    return { ...RESPUESTA_GRACIAS }
  }

  if (
    frase.includes('que puedes hacer') ||
    frase.includes('que sabes') ||
    frase.includes('como me ayudas') ||
    frase.includes('que puedes explicar')
  ) {
    const disponibles = SECCIONES.filter(s => s.ruta && puedeIrA(s.ruta, rol)).map(s => s.titulo)
    return { texto: `Puedo explicarte el flujo y acompañarte en las secciones de tu perfil: ${disponibles.join(', ')}. También puedes volver a iniciar el tutorial desde el chat.`, accion: { tipo: 'tour', etiqueta: 'Ver tutorial' } }
  }

  if (
    /\b(tutorial|recorrido|guia|guiar|paso a paso|como usar la app|explicame la aplicacion)\b/.test(
      frase,
    ) && !SECCIONES.some(s => s.ruta && tokenizar(s.titulo).some(t => tokenizar(frase).includes(t)))
  ) {
    return { ...RESPUESTA_TOUR }
  }

  const tokens = [...new Set(tokenizar(frase))]
  let mejorSeccion = null
  let mejorPuntos = 0

  for (const seccion of SECCIONES) {
    if (!seccion.roles?.includes(rol) || (seccion.ruta && !puedeIrA(seccion.ruta, rol))) continue
    const puntos = calificarSeccion(tokens, frase, seccion)
    if (puntos > mejorPuntos) {
      mejorSeccion = seccion
      mejorPuntos = puntos
    }
  }

  // Una sola palabra puede coincidir por casualidad (p. ej. «tiempo» con
  // «línea de tiempo»). Exigimos una coincidencia mucho más fuerte en ese caso.
  const umbral = tokens.length === 1 ? 8 : UMBRAL

  if (!mejorSeccion || mejorPuntos < umbral) {
    return { ...RESPUESTA_FUERA_TEMA }
  }

  const pregunta = mejorPregunta(tokens, frase, mejorSeccion)
  const respuesta = pregunta?.respuesta || mejorSeccion.descripcion
  const resultado = {
    texto: respuesta,
    seccion: mejorSeccion.titulo,
  }

  const pasos = pregunta ? null : mejorSeccion.pasos
  if (pasos?.length) resultado.pasos = pasos

  if (mejorSeccion.ruta && puedeIrA(mejorSeccion.ruta, rol)) {
    resultado.accion = {
      tipo: 'ruta',
      ruta: mejorSeccion.ruta,
      etiqueta: `Ir a ${mejorSeccion.titulo}`,
    }
  }

  const guia = obtenerGuia(mejorSeccion.id)
  if (guia && puedeIrA(guia.ruta, rol)) resultado.guia = { id: mejorSeccion.id, etiqueta: 'Acompáñame paso a paso' }
  if (mejorSeccion.id === 'cotizaciones') {
    resultado.texto = 'En Cotizaciones puedes crear una oferta completa con «Solicitud y cotización», o elegir «Cotizar solicitud existente». Te acompaño desde los datos del cliente hasta la revisión y la aceptación.'
  }
  return resultado
}


function responderPublico(frase, contexto) {
  const resultado = { sugerencias: SUGERENCIAS_PUBLICAS }
  let id = 'consulta'
  if (/informe|descarg|resultado|encuesta/.test(frase)) {
    id = 'informe'
    resultado.texto = contexto.informeDisponible
      ? 'El informe ya está publicado. ' + (contexto.informeDescargable ? 'Puedes pulsar «Descargar informe PDF» en Resultados e informe.' : 'Abre el enlace privado de tu correo y completa la encuesta si la pantalla lo solicita para habilitar la descarga.')
      : 'En «Resultados e informe» puedes comprobar su disponibilidad. La descarga se habilita cuando el laboratorio publica el documento y se cumplen los requisitos indicados en la pantalla.'
  } else if (/inciden|responder|informacion|demora|retras/.test(frase)) {
    id = 'incidencia'
    resultado.texto = contexto.incidenciaAbierta
      ? 'Hay una solicitud de información abierta. Lee «Necesitamos información», escribe tu respuesta y pulsa «Enviar respuesta». Espera la confirmación antes de salir.'
      : 'Las novedades y demoras aparecen en tu consulta. Si hay una incidencia abierta, verás «Necesitamos información» y podrás escribir al laboratorio desde esa sección.'
  } else if (/cotiza|precio|pagar|pago|factur/.test(frase)) {
    resultado.texto = 'La cotización y el pago se coordinan con el laboratorio usando los enlaces e indicaciones que te envíe. Aquí puedes revisar el estado compartido en «Facturación». Micro no crea cotizaciones ni confirma pagos desde la consulta pública.'
    return resultado
  } else if (/actualiz|sincron/.test(frase)) {
    resultado.texto = 'Pulsa «Consultar» otra vez para obtener el avance más reciente. Los estados y novedades cambian cuando el laboratorio registra información; esta página no se actualiza automáticamente.'
  } else if (/codigo|consulta|muestra|seguimiento|hola|ayuda|guia|tutorial|paso|funciona|flujo|continu/.test(frase)) {
    resultado.texto = contexto.consultada
      ? 'Ya tienes una consulta abierta. Revisa la etapa, las novedades y los resultados; te puedo acompañar a responder una incidencia o a descargar el informe cuando esté disponible.'
      : 'Escribe el código que te entregó el laboratorio y pulsa «Consultar». También puedes abrir el enlace privado que recibiste por correo. Si no tienes el código, solicítalo al laboratorio.'
  } else {
    resultado.texto = /gracias/.test(frase) ? '¡Con gusto! Aquí sigo para acompañarte.' : 'Te ayudo con la consulta de tu muestra, las novedades y tu informe. Elige una de estas preguntas para continuar.'
    return resultado
  }
  resultado.guia = { id, etiqueta: 'Guíame paso a paso', publico: true }
  return resultado
}
