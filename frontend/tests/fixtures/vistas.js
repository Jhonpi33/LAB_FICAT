// Prueba visual aislada de las pantallas reales, sin peticiones a la base de datos.
import { createApp, h } from 'vue'
import { QLayout, QPageContainer } from 'quasar'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import { instalarQuasar } from '../../src/plugins/quasar'
import { useAuthStore } from '../../src/store/Auth'
import api from '../../src/plugins/axios'
import '../../src/styles/main.scss'
const cliente = {_id:'cliente-demo',nombre:'Alimentos del laboratorio',numero_documento:'DEMO-001',tipo_documento:'NIT',email:'prueba@example.invalid',telefono:'3001234567',tipo_cliente:'externo'}
const solicitud = {_id:'solicitud-demo',cliente_id:cliente,descripcion:'Análisis de alimento',estado:'pendiente',fecha_creacion:'2026-12-09'}
const parametro = {_id:'parametro-demo',nombre:'Proteína',descripcion:'Determinación de proteína en alimentos',unidad:'%',precio:25000,activo:true}
const muestra = {_id:'muestra-demo',solicitud_id:solicitud,cliente_id:cliente,codigo:'M-2026-001',nombre_muestra:'Alimento de prueba',estado:'en_analisis',estado_recepcion:'aceptada',cantidad:300,unidad:'g',tipo_fisico:'solido',parametros_ids:[parametro]}
const cotizacion = {_id:'cotizacion-demo',solicitud_id:solicitud,numero:'C-001',items:[{descripcion:'Proteína',cantidad:1,precio_unitario:25000,subtotal:25000}],total:25000,estado:'pendiente',fecha_creacion:'2026-12-09'}
const pago = {_id:'pago-demo',solicitud_id:solicitud,cotizacion_id:cotizacion,referencia:'P-001',monto:25000,estado:'pendiente',fecha_creacion:'2026-12-09'}
const datos = { clientes:Array.from({length:12},(_,i)=>({...cliente,_id:'cliente-'+i,nombre:i===0?cliente.nombre:'Cliente de prueba '+String(i+1).padStart(2,'0')})), solicitudes:[solicitud], muestras:[muestra], parametros:[parametro], cotizaciones:[cotizacion], pagos:[pago],
  informes:[{_id:'informe-demo',muestra_id:muestra,numero_informe:'I-001',version:1,estado:'generado',fecha_generacion:'2026-12-09'}],
  incidencias:[{_id:'incidencia-demo',muestra_id:muestra,tipo:'otro',titulo:'Revisar identificación de la muestra',estado:'abierta',visible_cliente:true,fecha_creacion:'2026-12-09'}],
  facturas:[{_id:'factura-demo',solicitud_id:solicitud,pago_id:pago,numero:'F-001',valor_total:25000,estado:'generada',fecha_generacion:'2026-12-09'}],
  disposiciones:[{_id:'disposicion-demo',muestra_id:muestra,tipo:'devolucion',motivo:'Entrega al cliente',fecha_salida:'2026-12-09',realizada_por:'Administrador'}],
  usuarios:[{_id:'usuario-demo',nombre:'Encargado de prueba',email:'prueba@example.invalid',rol:'encargado',activo:true,fecha_creacion:'2026-12-09'}],
  notificaciones:[{_id:'notif-demo',cliente_id:cliente,muestra_id:muestra,tipo:'cambio_etapa',asunto:'Muestra en análisis',mensaje:'Se inició el análisis de la muestra de alimento.',correo_destino:'prueba@example.invalid',estado:'pendiente',intentos:0,fecha_programada:'2026-12-09T14:00:00Z'}],
  analisis:[{_id:'analisis-demo',parametro_id:parametro,numero_ejecucion:1,estado:'completado',resultado:'Proteína total',valor:12.5}]
}
const historialInventario = []
api.defaults.adapter = async config => {
  let respuesta = datos[config.url.split('/')[1].split('?')[0]] || []
  if (config.url.endsWith('/inventario')) respuesta = {muestra,historial:historialInventario,aviso:null}
  if (config.url.startsWith('/publico/muestras/')) respuesta = {code:'0001-2026',food:'Alimento de prueba',status:'Resultados validados',publicEvents:[],incidentes:[],informeDisponible:true,informeDescargable:false}
  if (config.url.endsWith('/ubicacion')) {
    const entrada = JSON.parse(config.data)
    muestra.ubicacion=entrada.ubicacion; muestra.ubicacion_clasificacion=entrada.clasificacion
    historialInventario.push({_id:String(historialInventario.length),tipo_evento:'ubicacion',descripcion:'Ubicación: '+entrada.ubicacion,fecha:new Date().toISOString()})
    respuesta=muestra
  }
  return {status:200,statusText:'OK',headers:{},config,data:{ok:true,datos:respuesta,mensaje:'Guardado en datos ficticios'}}
}
const nombres = ['Clientes','Solicitudes','Muestras','Parametros','Cotizaciones','Pagos','Resultados','Incidencias','Informes','Facturas','Disposiciones','Usuarios','Notificaciones']
const vistas = import.meta.glob('../../src/views/*View.vue')
const router = createRouter({history:createWebHashHistory(),routes:[{path:'/',redirect:'/clientes'},
  {path:'/seguimiento/:codigo',name:'seguimiento-codigo',component:vistas['../../src/views/SeguimientoView.vue']},
  {path:'/seguimiento',name:'seguimiento',component:vistas['../../src/views/SeguimientoView.vue']},
  {path:'/encuesta/:codigo',name:'encuesta',component:vistas['../../src/views/EncuestaView.vue']},
  ...nombres.map(n=>({path:'/'+n.toLowerCase(),name:n.toLowerCase(),component:vistas[`../../src/views/${n}View.vue`]}))]})
const app = createApp({render:()=>h(QLayout,()=>[h('nav',{style:'padding:12px;display:flex;gap:12px;flex-wrap:wrap'},nombres.map(n=>h('a',{href:'#/'+n.toLowerCase()},n))),h(QPageContainer,()=>h(RouterView))])})
app.use(createPinia())
useAuthStore().guardarSesion({token:'prueba-aislada',usuario:{id:'vistas-demo',nombre:'Prueba',rol:new URLSearchParams(location.search).get('lectura') ? 'encargado':'admin',permiso_editar:false}})
app.directive('aparecer',{})
app.use(router)
instalarQuasar(app)
app.mount('#app')
