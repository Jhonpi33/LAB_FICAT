/**
 * /services/seguimiento.js
 * Servicio de la consulta PÚBLICA de muestras y de la encuesta.
 * Consume los endpoints reales del backend (/api/publico), sin token.
 */
import { get, post } from '@/services/api.service'

/** Datos públicos de una muestra, proyectados para el cliente (RF-082). */
export async function obtenerMuestraPublica(codigo) {
  return get(`/publico/muestras/${encodeURIComponent(codigo)}`)
}

/** Registra la respuesta del cliente a una incidencia (RF-069/070). */
export async function responderIncidencia(id, mensaje, codigo, adjuntos = []) {
  return post(`/publico/incidencias/${id}/respuesta`, { mensaje, codigo, adjuntos })
}

/** Envía la encuesta de satisfacción (RF-098). */
export async function enviarEncuesta({ codigo, calificacion, comentario }) {
  return post('/publico/encuestas', { codigo, calificacion, comentario })
}

/**
 * Registra el formulario de contacto/ingreso de la sección de seguimiento.
 * El backend guarda en MongoDB y dispara el reenvío al formulario oficial de
 * Microsoft Forms EN SEGUNDO PLANO: esta llamada responde de inmediato con
 * { id, envio: 'pendiente' }. El avance llega por socket
 * (seguimiento:progreso / seguimiento:resultado, filtrado por cliente_id) y,
 * como respaldo, se puede consultar con obtenerEstadoEnvio(id).
 */
export async function enviarFormularioContacto(datos) {
  return post('/publico/seguimiento', datos)
}

/** Estado del reenvío a Microsoft Forms (respaldo del socket). */
export async function obtenerEstadoEnvio(id) {
  return get(`/publico/seguimiento/${encodeURIComponent(id)}/estado`)
}
