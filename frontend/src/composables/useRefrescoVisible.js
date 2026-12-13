import { onMounted, onBeforeUnmount } from 'vue'

// Mantiene los estados externos (firma desde el correo) actualizados sin recargar la vista.
export function useRefrescoVisible(actualizar, intervalo = 15000) {
  let timer
  let ocupado = false
  let activo = true
  const ejecutar = async () => {
    if (!activo || ocupado || document.hidden) return
    ocupado = true
    try { await actualizar(() => activo) } catch { /* La carga manual conserva su propio aviso de error. */ }
    finally { ocupado = false }
  }
  onMounted(() => {
    timer = setInterval(ejecutar, intervalo)
    window.addEventListener('focus', ejecutar)
    document.addEventListener('visibilitychange', ejecutar)
  })
  onBeforeUnmount(() => {
    activo = false
    clearInterval(timer)
    window.removeEventListener('focus', ejecutar)
    document.removeEventListener('visibilitychange', ejecutar)
  })
}
