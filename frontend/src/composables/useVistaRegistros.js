import { ref, watch } from 'vue'

export function useVistaRegistros(clave, inicial = 'lista') {
  const almacenamiento = `labficat:vista:${clave}`
  const vista = ref(inicial)
  try {
    const guardada = localStorage.getItem(almacenamiento)
    if (['lista', 'tarjetas'].includes(guardada)) vista.value = guardada
  } catch { /* La preferencia es opcional cuando el navegador bloquea el almacenamiento. */ }
  watch(vista, valor => {
    try { localStorage.setItem(almacenamiento, valor) } catch { /* Conserva la vista durante la sesión. */ }
  })
  return vista
}
