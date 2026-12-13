// Banco visual aislado: todos los datos y respuestas HTTP son ficticios.
// Abrir /tests/fixtures/micro.html con Vite. No inicia sesión ni modifica la BD.
import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import { instalarQuasar } from '../../src/plugins/quasar'
import { useAuthStore } from '../../src/store/Auth'
import api from '../../src/plugins/axios'
import AdminLayout from '../../src/layouts/AdminLayout.vue'
import CotizacionesView from '../../src/views/CotizacionesView.vue'
import '../../src/styles/main.scss'

api.defaults.adapter = async config => {
  let datos = []
  if (config.url === '/auth/tutorial') datos = { version: 2, rol: 'encargado' }
  if (config.url?.startsWith('/parametros')) datos = [{ _id: 'parametro-demo', nombre: 'Humedad', precio: 25000, activo: true }]
  if (config.url === '/solicitudes') datos = [{ _id: 'solicitud-demo', descripcion: 'Muestra de prueba', estado: 'pendiente', cliente_id: { nombre: 'Cliente de prueba', numero_documento: 'DEMO' } }]
  if (config.method === 'post') datos = { numero: 'DEMO' }
  return { status: 200, statusText: 'OK', headers: {}, config, data: { ok: true, datos } }
}
const app = createApp({ render: () => h(RouterView) })
app.use(createPinia())
useAuthStore().guardarSesion({ token: 'solo-pruebas', usuario: { id: 'micro-visual-demo', nombre: 'Encargado de prueba', rol: 'encargado', permiso_editar: true } })
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/', component: AdminLayout, children: [
  { path: '', redirect: '/panel' },
  { path: 'panel', name: 'panel', component: { render: () => h('div', { class: 'q-pa-xl' }, [h('h1', 'Prueba del asistente'), h('p', 'Datos ficticios · sin conexión al laboratorio')]) }, meta: { titulo: 'Panel' } },
  { path: 'cotizaciones', name: 'cotizaciones', component: CotizacionesView, meta: { titulo: 'Cotizaciones' } },
  ...['clientes', 'solicitudes', 'muestras', 'pagos', 'resultados', 'incidencias', 'informes', 'notificaciones', 'facturas', 'disposiciones', 'seguimiento'].map(name => ({ path: name, name, component: { render: () => h('div', { class: 'q-pa-xl' }, 'Sección de prueba') }, meta: { titulo: name } })),
] }] })
app.directive('aparecer', {})
app.use(router)
instalarQuasar(app)
app.mount('#app')
