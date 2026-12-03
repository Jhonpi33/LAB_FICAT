/**
 * @fileoverview /store/Asistente.js
 *
 * Estado del asistente: conversación y recorrido guiado.
 *
 * PERSISTENCIA: se guardan `tourCompletado` y `mensajes` para que el tutorial
 * no vuelva a aparecer en cada recarga y se conserve el historial del chat.
 * NO se persiste si el chat está abierto: al recargar se abre cerrado.
 *
 * El store no importa router: las acciones de navegación las ejecuta el
 * componente que usa el store (ver /composables/useAsistente.js).
 */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { MENSAJE_BIENVENIDA, PASOS_TOUR } from '@/data/asistente/conocimiento'
import { responder } from '@/utils/asistente/motorRespuestas'

function mensajeInicial() {
  return {
    ...MENSAJE_BIENVENIDA,
    sugerencias: [...(MENSAJE_BIENVENIDA.sugerencias || [])],
  }
}

let contadorMensajes = 0
function nuevoId() {
  contadorMensajes += 1
  return `msg-${Date.now()}-${contadorMensajes}`
}

export const useAsistenteStore = defineStore(
  'asistente',
  () => {
    // --- state --------------------------------------------------------------
    const tourCompletado = ref(false)
    const chatAbierto = ref(false)
    const mensajes = ref([mensajeInicial()])

    const rol = ref(null)
    const mostrarBienvenida = ref(false)
    const tourActivo = ref(false)
    const pasoActual = ref(0)

    // --- getters ------------------------------------------------------------
    const pasosVisibles = computed(() =>
      PASOS_TOUR.filter((paso) => !rol.value || paso.roles.includes(rol.value)),
    )

    const paso = computed(() => pasosVisibles.value[pasoActual.value] || null)

    const esUltimoPaso = computed(() => pasoActual.value >= pasosVisibles.value.length - 1)

    // --- actions ------------------------------------------------------------
    /** Se llama al montar el layout con sesión activa. */
    function configurar(rolUsuario) {
      rol.value = rolUsuario || null
      if (!tourCompletado.value && !tourActivo.value && !mostrarBienvenida.value) {
        mostrarBienvenida.value = true
      }
    }

    function comenzarTour() {
      mostrarBienvenida.value = false
      chatAbierto.value = false
      tourActivo.value = true
      pasoActual.value = 0
    }

    function omitirTour() {
      mostrarBienvenida.value = false
      tourActivo.value = false
      pasoActual.value = 0
      tourCompletado.value = true
    }

    function terminarTour() {
      omitirTour()
    }

    function siguientePaso() {
      if (esUltimoPaso.value) {
        terminarTour()
        return
      }
      pasoActual.value += 1
    }

    function pasoAnterior() {
      if (pasoActual.value > 0) pasoActual.value -= 1
    }

    function abrirChat() {
      chatAbierto.value = true
    }

    function cerrarChat() {
      chatAbierto.value = false
    }

    function alternarChat() {
      chatAbierto.value = !chatAbierto.value
    }

    function limpiarChat() {
      mensajes.value = [mensajeInicial()]
    }

    /**
     * Procesa una pregunta del usuario con el motor de dominio.
     * @param {string} texto
     * @returns {object} mensaje del asistente
     */
    function preguntar(texto) {
      const limpio = String(texto || '').trim()
      if (!limpio) return null

      mensajes.value.push({ id: nuevoId(), autor: 'usuario', texto: limpio })

      const resultado = responder(limpio, rol.value)
      const mensaje = { id: nuevoId(), autor: 'bot', ...resultado }
      mensajes.value.push(mensaje)
      return mensaje
    }

    function reiniciarTour() {
      tourCompletado.value = false
      comenzarTour()
    }

    return {
      tourCompletado,
      chatAbierto,
      mensajes,
      rol,
      mostrarBienvenida,
      tourActivo,
      pasoActual,
      pasosVisibles,
      paso,
      esUltimoPaso,
      configurar,
      comenzarTour,
      omitirTour,
      terminarTour,
      siguientePaso,
      pasoAnterior,
      abrirChat,
      cerrarChat,
      alternarChat,
      limpiarChat,
      preguntar,
      reiniciarTour,
    }
  },
  { persist: { paths: ['tourCompletado', 'mensajes'] } },
)
