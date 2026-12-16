import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { PASOS_TOUR } from '../data/asistente/conocimiento.js'
import { bienvenida, obtenerGuia, VERSION_TUTORIAL } from '../data/asistente/guias.js'
import { puedeIrA, responder } from '../utils/asistente/motorRespuestas.js'

let secuencia = 0
const sesiones = new Map()
let instanciaActual = null
export const useAsistenteStore = defineStore('asistente', () => {
  const instancia = Symbol('micro-store')
  if (instanciaActual && instanciaActual !== instancia) sesiones.clear()
  instanciaActual = instancia
  const identidad = ref('')
  const nombre = ref('')
  const rol = ref(null)
  const publico = ref(false)
  const puedeEditar = ref(false)
  const contexto = ref({})
  const chatAbierto = ref(false)
  const formulariosAbiertos = ref(0)
  const mensajes = ref([])
  const mostrarBienvenida = ref(false)
  const tourActivo = ref(false)
  const tourCompletado = ref(false)
  const pasoActual = ref(0)
  const guiaActiva = ref(null)
  const pasoGuia = ref(0)
  const aviso = ref('')
  const guardandoTutorial = ref(false)
  let guardarRemoto = null
  let claveTutorial = ''
  // Clave aparte para recordar que el saludo ya se mostró y se pospuso:
  // «Más tarde» no completa el recorrido, pero tampoco debe volver a
  // saludar en cada inicio de sesión. El recorrido sigue en «Ver tutorial».
  let claveSaludo = ''
  const pasosVisibles = computed(() => PASOS_TOUR.filter(p => p.roles.includes(rol.value) && (!p.ruta || puedeIrA(p.ruta, rol.value))))
  const paso = computed(() => pasosVisibles.value[pasoActual.value] || null)
  const esUltimoPaso = computed(() => pasoActual.value >= pasosVisibles.value.length - 1)
  const pasoAcompanamiento = computed(() => guiaActiva.value?.pasos[pasoGuia.value])

  function desconectar() {
    sesiones.clear()
    identidad.value = ''; nombre.value = ''; rol.value = null; mensajes.value = []; contexto.value = {}; guiaActiva.value = null; chatAbierto.value = false; mostrarBienvenida.value = false; tourActivo.value = false; aviso.value = ''; guardarRemoto = null
  }
  function limpiarChat() { mensajes.value = [bienvenida(rol.value, nombre.value, publico.value)] }
  function configurar(usuario = {}, opciones = {}) {
    const esPublico = !!opciones.publico
    const id = esPublico ? 'publico' : `${usuario.id || usuario._id}:${usuario.rol}`
    let restaurada = false
    if (identidad.value !== id) {
      if (identidad.value) sesiones.set(identidad.value, {
        publico: publico.value, rol: rol.value, nombre: nombre.value, puedeEditar: puedeEditar.value,
        mensajes: mensajes.value, contexto: contexto.value, chatAbierto: chatAbierto.value,
        tourActivo: tourActivo.value, tourCompletado: tourCompletado.value, pasoActual: pasoActual.value,
        guiaActiva: guiaActiva.value, pasoGuia: pasoGuia.value, aviso: aviso.value,
      })
      identidad.value = id
      const guardada = sesiones.get(id)
      if (guardada) {
        restaurada = true
        publico.value = guardada.publico; rol.value = guardada.rol; nombre.value = guardada.nombre
        puedeEditar.value = guardada.puedeEditar; mensajes.value = guardada.mensajes
        contexto.value = guardada.contexto; chatAbierto.value = guardada.chatAbierto
        tourActivo.value = guardada.tourActivo; tourCompletado.value = guardada.tourCompletado
        pasoActual.value = guardada.pasoActual; guiaActiva.value = guardada.guiaActiva
        pasoGuia.value = guardada.pasoGuia; aviso.value = guardada.aviso
        mostrarBienvenida.value = false
      } else {
        publico.value = esPublico; rol.value = esPublico ? 'publico' : usuario.rol
        nombre.value = esPublico ? '' : usuario.nombre || ''
        chatAbierto.value = false; mostrarBienvenida.value = false; tourActivo.value = false
        pasoActual.value = 0; guiaActiva.value = null; pasoGuia.value = 0; contexto.value = {}; aviso.value = ''
        limpiarChat()
      }
    }
    puedeEditar.value = !esPublico && (usuario.rol === 'admin' || usuario.permiso_editar === true)
    guardarRemoto = opciones.guardarTutorial || null
    claveTutorial = `micro:tour:${id}:v${VERSION_TUTORIAL}`
    claveSaludo = `micro:saludo:${id}:v${VERSION_TUTORIAL}`
    let local = false
    try { local = localStorage.getItem(claveTutorial) === 'completado' } catch { /* almacenamiento opcional */ }
    tourCompletado.value = local || usuario.tutorial?.version === VERSION_TUTORIAL && usuario.tutorial?.rol === usuario.rol
    let saludoPospuesto = false
    try { saludoPospuesto = localStorage.getItem(claveSaludo) === 'pospuesto' } catch { /* almacenamiento opcional */ }
    if (!restaurada && !esPublico && !tourCompletado.value && !saludoPospuesto && !tourActivo.value) mostrarBienvenida.value = true
  }
  function comenzarTour() {
    if (publico.value) return iniciarGuia('consulta', true)
    mostrarBienvenida.value = false
    chatAbierto.value = false
    guiaActiva.value = null
    tourActivo.value = true
    pasoActual.value = 0
  }
  function omitirTour() {
    mostrarBienvenida.value = false
    tourActivo.value = false
    // «Más tarde» no marca el recorrido como completado, pero sí evita que el
    // saludo vuelva a aparecer en cada inicio de sesión.
    try { if (claveSaludo) localStorage.setItem(claveSaludo, 'pospuesto') } catch { /* opcional */ }
  }
  async function terminarTour() {
    omitirTour()
    tourCompletado.value = true
    try { localStorage.setItem(claveTutorial, 'completado') } catch { /* la API conserva el progreso */ }
    const actual = identidad.value
    guardandoTutorial.value = true
    try {
      await guardarRemoto?.()
      if (actual === identidad.value) aviso.value = ''
    } catch {
      if (actual === identidad.value) aviso.value = 'El recorrido quedó completado en este navegador, pero no se pudo sincronizar con tu cuenta.'
    } finally { guardandoTutorial.value = false }
    if (actual !== identidad.value) return
    chatAbierto.value = true
    agregar({ texto: '¡Recorrido terminado! Puedes volver a verlo desde «Ver tutorial». Dime qué necesitas hacer y te acompaño.', sugerencias: bienvenida(rol.value, nombre.value, false).sugerencias })
  }
  function siguientePaso() { if (esUltimoPaso.value) return terminarTour(); pasoActual.value++ }
  function pasoAnterior() { if (pasoActual.value > 0) pasoActual.value-- }
  function abrirChat() { chatAbierto.value = true }
  function cerrarChat() { chatAbierto.value = false }
  function agregar(respuesta) { mensajes.value.push({ id: `micro-${Date.now()}-${++secuencia}`, autor: 'bot', ...respuesta }); mensajes.value = mensajes.value.slice(-60) }
  function preguntar(texto) {
    const limpio = String(texto || '').trim().slice(0, 1000)
    if (!limpio) return
    mensajes.value.push({ id: `pregunta-${++secuencia}`, autor: 'usuario', texto: limpio })
    if (/^(siguiente|continuar|listo|ya esta|ya está)$/i.test(limpio) && guiaActiva.value) {
      avanzarGuia()
      return
    }
    if (/^(y ahora|que sigue|qué sigue|no entiendo|ayudame|ayúdame)[?¿.! ]*$/i.test(limpio) && pasoAcompanamiento.value) {
      agregar({ texto: `${pasoAcompanamiento.value.titulo}: ${pasoAcompanamiento.value.texto}` })
      return
    }
    agregar(responder(limpio, rol.value, { ...contexto.value, publico: publico.value }))
  }
  function iniciarGuia(id, esPublico = publico.value) {
    const guia = obtenerGuia(id, esPublico)
    if (!guia || (publico.value && !esPublico) || (guia.ruta && !puedeIrA(guia.ruta, rol.value))) return false
    if (guia.requiereEdicion && !puedeEditar.value) {
      agregar({ texto: 'Tu cuenta tiene acceso de consulta. Puedes revisar las cotizaciones, pero necesitas que el administrador habilite el permiso de edición para crear una.' })
      return false
    }
    omitirTour()
    guiaActiva.value = { ...guia, id }
    pasoGuia.value = 0
    abrirChat()
    return true
  }
  function avanzarGuia() {
    if (!guiaActiva.value) return
    if (pasoGuia.value < guiaActiva.value.pasos.length - 1) pasoGuia.value++
    else {
      guiaActiva.value = null
      agregar({ texto: 'Terminamos la guía. Comprueba en la pantalla la confirmación de la operación; avanzar por la guía no guarda ni envía datos. Estoy aquí si necesitas otro paso.' })
    }
  }
  function retrocederGuia() { if (pasoGuia.value > 0) pasoGuia.value-- }
  function cerrarGuia() { guiaActiva.value = null }
  return { identidad, nombre, rol, publico, puedeEditar, contexto, chatAbierto, formulariosAbiertos, mensajes, mostrarBienvenida, tourActivo, tourCompletado, pasoActual, pasosVisibles, paso, esUltimoPaso, guiaActiva, pasoGuia, pasoAcompanamiento, aviso, guardandoTutorial,
    desconectar, configurar, comenzarTour, reiniciarTour: comenzarTour, omitirTour, terminarTour, siguientePaso, pasoAnterior, abrirChat, cerrarChat, limpiarChat, preguntar, iniciarGuia, avanzarGuia, retrocederGuia, cerrarGuia }
})
