import { nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useAsistenteStore } from '@/store/Asistente'
import { puedeIrA } from '@/utils/asistente/motorRespuestas'

export function useAsistente() {
  const asistente = useAsistenteStore()
  const router = useRouter()
  async function ejecutarAccion(accion) {
    if (!accion) return
    if (accion.tipo === 'ruta' && puedeIrA(accion.ruta, asistente.rol)) {
      await router.push({ name: accion.ruta })
    } else if (accion.tipo === 'tour') asistente.comenzarTour()
    else if (accion.tipo === 'guia') {
      if (asistente.iniciarGuia(accion.id, accion.publico ?? asistente.publico)) {
        const ruta = asistente.guiaActiva.ruta
        if (ruta) await router.push({ name: ruta })
      }
    }
  }
  async function mostrarPaso() {
    const paso = asistente.pasoAcompanamiento
    if (!paso) return
    if (paso.ruta && puedeIrA(paso.ruta, asistente.rol)) await router.push({ name: paso.ruta })
    await nextTick()
    const nodo = paso.ancla ? document.querySelector(`[data-tour="${paso.ancla}"]`) : null
    if (nodo) {
      asistente.cerrarChat()
      nodo.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
      const foco = nodo.matches('button,input,a') ? nodo : nodo.querySelector('input,button,a')
      foco?.focus({ preventScroll: true })
    } else if (paso.ancla) {
      asistente.aviso = 'Esta sección aún no está visible. Primero consulta tu muestra o abre el formulario indicado; después vuelve a intentar.'
    }
  }
  return { asistente, ejecutarAccion, mostrarPaso, preguntar: asistente.preguntar, sugerir: asistente.preguntar }
}
