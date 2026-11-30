/**
 * /data/menu.js
 *
 * Opciones del menú principal (mega-menú de la cabecera).
 *
 * Se comparten entre el layout (que las pinta filtradas por rol) y el recorrido
 * guiado (que usa `titulo` para nombrar exactamente la opción que debe pulsar
 * el usuario: «Facturación», «Disposición», «Consulta pública», etc.).
 */
export const OPCIONES_MENU = [
  { name: 'panel', titulo: 'Panel', icono: 'dashboard' },
  { name: 'clientes', titulo: 'Clientes', icono: 'groups', soloStaff: true },
  { name: 'solicitudes', titulo: 'Solicitudes', icono: 'assignment', soloStaff: true },
  { name: 'muestras', titulo: 'Muestras', icono: 'science', soloStaff: true },
  { name: 'parametros', titulo: 'Parámetros', icono: 'tune', soloStaff: true },
  { name: 'cotizaciones', titulo: 'Cotizaciones', icono: 'request_quote', soloStaff: true },
  { name: 'pagos', titulo: 'Pagos', icono: 'payments', soloStaff: true },
  { name: 'resultados', titulo: 'Resultados', icono: 'fact_check', soloStaff: true },
  { name: 'incidencias', titulo: 'Incidencias', icono: 'report_problem', soloStaff: true },
  { name: 'informes', titulo: 'Informes', icono: 'description', soloStaff: true },
  { name: 'notificaciones', titulo: 'Notificaciones', icono: 'mail', soloStaff: true },
  { name: 'facturas', titulo: 'Facturación', icono: 'receipt', soloStaff: true },
  { name: 'disposiciones', titulo: 'Disposición', icono: 'archive', soloStaff: true },
  { name: 'usuarios', titulo: 'Usuarios', icono: 'manage_accounts', soloAdmin: true },
  { name: 'seguimiento', titulo: 'Consulta pública', icono: 'travel_explore' },
]
