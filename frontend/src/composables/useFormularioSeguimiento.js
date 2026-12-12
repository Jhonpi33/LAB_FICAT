/**
 * @fileoverview /composables/useFormularioSeguimiento.js
 * Controla la obligatoriedad del FormularioContacto para usar la consulta
 * pública de seguimiento (/seguimiento).
 *
 * La página es pública (sin login), así que el estado vive en localStorage
 * por navegador. Tres estados:
 *
 *   - 'sin_formulario': nunca envió el formulario -> la consulta queda
 *     bloqueada y se muestra el aviso de obligatoriedad al pulsar "Consultar".
 *   - 'listo': envió el formulario al menos una vez -> puede consultar.
 *   - 'bloqueado': vio una muestra EN PROCESO por primera vez -> la opción
 *     de seguimiento se reemplaza por una tarjeta con candado hasta volver
 *     a completar el formulario. El candado es de USO ÚNICO: una vez
 *     desbloqueado, nunca vuelve a bloquearse.
 *
 * "En proceso" (a mitad de procedimiento) = estados anteriores a tener
 * resultados: Ingresada, En proceso, En análisis.
 */
import { computed, reactive } from 'vue'

/** Clave de persistencia en localStorage. */
export const CLAVE_SEGUIMIENTO = 'labficat.seguimiento'

/** Estados en que la muestra sigue en trámite (sin resultados aún). */
const ESTADOS_EN_PROCESO = ['Ingresada', 'En proceso', 'En análisis']

const estado = reactive({
  formularioCompletado: false,
  bloqueado: false,
  bloqueoUsado: false,
})

/** Normaliza para comparar sin distinguir mayúsculas ni tildes. */
function normalizar(texto) {
  return String(texto || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** ¿La muestra está a mitad de procedimiento? */
function enProceso(status) {
  const valor = normalizar(status)
  return ESTADOS_EN_PROCESO.some((etapa) => normalizar(etapa) === valor)
}

/** ¿Se permite ejecutar la consulta en este momento? */
const puedeConsultar = computed(
  () => estado.formularioCompletado && !estado.bloqueado,
)

function persistir() {
  try {
    localStorage.setItem(
      CLAVE_SEGUIMIENTO,
      JSON.stringify({
        formularioCompletado: estado.formularioCompletado,
        bloqueado: estado.bloqueado,
        bloqueoUsado: estado.bloqueoUsado,
      }),
    )
  } catch {
    // Almacenamiento no disponible (modo privado): el estado queda en memoria.
  }
}

/** Vuelve a leer el estado desde localStorage. */
function cargar() {
  try {
    const crudo = localStorage.getItem(CLAVE_SEGUIMIENTO)
    if (!crudo) return
    const datos = JSON.parse(crudo)
    estado.formularioCompletado = !!datos.formularioCompletado
    estado.bloqueado = !!datos.bloqueado
    estado.bloqueoUsado = !!datos.bloqueoUsado
  } catch {
    // Dato corrupto o sin almacenamiento: se queda en el estado por defecto.
  }
}

/**
 * Marca el formulario como completado: se llamada cuando el backend
 * confirma el registro (aunque el reenvío a Microsoft Forms falle, el
 * laboratorio ya recibió los datos). Desbloquea el candado si estaba activo.
 */
function completarFormulario() {
  estado.formularioCompletado = true
  estado.bloqueado = false
  persistir()
}

/**
 * Se llama cada vez que se muestra una muestra a la pantalla. La PRIMERA
 * vez que la muestra está en proceso activa el candado (uso único); las
 * veces siguientes no vuelve a bloquear.
 */
function registrarVistaEnProceso(status) {
  if (!enProceso(status) || estado.bloqueoUsado) return
  estado.bloqueado = true
  estado.bloqueoUsado = true
  persistir()
}

/** Limpia estado y almacenamiento (solo para pruebas). */
function reiniciarEstado() {
  estado.formularioCompletado = false
  estado.bloqueado = false
  estado.bloqueoUsado = false
  try {
    localStorage.removeItem(CLAVE_SEGUIMIENTO)
  } catch {
    // Sin almacenamiento no hay nada que limpiar.
  }
}

// El módulo arranca leyendo lo que hubiera persistido en este navegador.
cargar()

export function useFormularioSeguimiento() {
  return {
    estado,
    puedeConsultar,
    enProceso,
    completarFormulario,
    registrarVistaEnProceso,
    cargar,
    reiniciarEstado,
  }
}
