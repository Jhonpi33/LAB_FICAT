export function puedeRecibirMuestras(solicitud) {
  return solicitud.estado === 'pagada'
    || (solicitud.estado === 'aceptada' && !solicitud.requiere_pago)
}
