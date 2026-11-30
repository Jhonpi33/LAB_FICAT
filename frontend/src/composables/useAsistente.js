/**
 * @fileoverview /composables/useAsistente.js
 *
 * Puente entre el store del asistente y el router. El store se mantiene sin
 * router (igual que Auth.js) para evitar dependencias circulares; aquí se
 * resuelven las acciones que implican navegación o abrir el recorrido.
 */
import { useRouter } from 'vue-router'

import { useAsistenteStore } from '@/store/Asistente'

export function useAsistente() {
  const asistente = useAsistenteStore()
  const router = useRouter()

  /** Ejecuta el botón que acompaña a una respuesta del bot. */
  function ejecutarAccion(accion) {
    if (!accion) return

    if (accion.tipo === 'ruta' && accion.ruta) {
      router.push({ name: accion.ruta })
      asistente.cerrarChat()
      return
    }

    if (accion.tipo === 'tour') {
      asistente.comenzarTour()
    }
  }

  function preguntar(texto) {
    return asistente.preguntar(texto)
  }

  function sugerir(texto) {
    return asistente.preguntar(texto)
  }

  return { asistente, ejecutarAccion, preguntar, sugerir }
}
