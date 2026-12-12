/**
 * @fileoverview /services/socket.js
 * Conexión única de Socket.IO con el backend. Se usa para recibir el avance
 * y el resultado del envío al formulario oficial de Microsoft Forms:
 *
 *   - `seguimiento:progreso` -> { clienteId, tipo, pagina?, totalPaginas?, mensaje }
 *   - `seguimiento:resultado` -> { clienteId, id, envio: 'enviado'|'fallido', ... }
 *
 * El backend emite a todos los clientes; cada emisor filtra por su propio
 * `cliente_id` (uuid generado al enviar el formulario).
 *
 * Conexión perezosa: solo se abre cuando alguien llama a obtenerSocket()
 * (lo hace FormularioContacto.vue al montar), para no mantener un socket
 * abierto en vistas que no lo usan.
 */
import { io } from 'socket.io-client'

let socket = null

/** Origen del backend (sin sufijo /api): http://localhost:4000 */
function origenApi() {
  const configurada = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
  return configurada.replace(/\/+$/, '').replace(/\/api$/, '')
}

/** Devuelve la instancia única de socket (la conecta si no existía). */
export function obtenerSocket() {
  if (!socket) {
    socket = io(origenApi(), {
      transports: ['polling', 'websocket'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    })
  }
  return socket
}
