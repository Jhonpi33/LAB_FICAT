<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { animate, stagger } from 'animejs'
import { useAuthStore } from '@/store/Auth'
import { formatDate } from '@/utils/formatDate'
const props = defineProps({
  muestras: { type: Array, default: () => [] },
  incidencias: { type: Array, default: () => [] },
  cargando: Boolean,
  error: Boolean,
})
const auth = useAuthStore()
const categoria = ref('recepcion')
const busqueda = ref('')
const grupos = computed(() => [
  { id: 'recepcion', titulo: 'Por recibir', descripcion: 'Verificar y aceptar la recepción', icono: 'inventory_2', ruta: 'muestras', registros: props.muestras.filter(m => m.estado_recepcion === 'pendiente' && m.estado !== 'rechazada') },
  { id: 'analisis', titulo: 'En análisis', descripcion: 'Consultar avances y registrar resultados', icono: 'science', ruta: 'resultados', registros: props.muestras.filter(m => ['en_proceso', 'en_analisis'].includes(m.estado)) },
  { id: 'incidencias', titulo: 'Incidencias abiertas', descripcion: 'Revisar novedades y respuestas', icono: 'report_problem', ruta: 'incidencias', registros: props.incidencias.filter(i => ['abierta', 'en_revision', 'esperando_cliente'].includes(i.estado)) },
])
const activo = computed(() => grupos.value.find(g => g.id === categoria.value))
const estados = { pendiente: 'Recepción pendiente', ingresada: 'Ingresada', en_proceso: 'En proceso', en_analisis: 'En análisis', abierta: 'Abierta', en_revision: 'En revisión', esperando_cliente: 'Esperando al cliente' }
const filas = computed(() => activo.value.registros.map(r => ({
  id: r._id,
  codigo: r.codigo || r.muestra_id?.codigo || 'Incidencia',
  titulo: r.nombre_muestra || r.descripcion || r.tipo || 'Sin descripción',
  estado: estados[categoria.value === 'recepcion' ? r.estado_recepcion : r.estado] || r.estado,
  fecha: r.fecha_estimada_entrega || r.fecha_creacion,
})).filter(r => `${r.codigo} ${r.titulo} ${r.estado}`.toLocaleLowerCase('es').includes((busqueda.value || '').trim().toLocaleLowerCase('es')))
  .sort((a, b) => (new Date(a.fecha).getTime() || 0) - (new Date(b.fecha).getTime() || 0)))
// Animaciones locales: no se repiten al buscar ni durante el refresco automático.
const raiz = ref(null)
const animaciones = new Map()
let preferenciaMovimiento
function detener(clave) {
  animaciones.get(clave)?.revert()
  animaciones.delete(clave)
}
function entrada(clave, selector, opciones = {}) {
  detener(clave)
  if (!raiz.value || preferenciaMovimiento?.matches) return
  const elementos = raiz.value.querySelectorAll(selector)
  if (!elementos.length) return
  animaciones.set(clave, animate(elementos, {
    opacity: [0.55, 1],
    translateY: [10, 0],
    duration: 380,
    delay: stagger(45),
    ease: 'outQuart',
    ...opciones,
    onComplete(animacion) {
      animacion.revert()
      if (animaciones.get(clave) === animacion) animaciones.delete(clave)
    },
  }))
}
function detenerTodo() {
  for (const clave of animaciones.keys()) detener(clave)
}
function cambiarPreferencia(evento) {
  if (evento.matches) detenerTodo()
}
onMounted(() => {
  preferenciaMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)')
  preferenciaMovimiento.addEventListener('change', cambiarPreferencia)
  entrada('entrada', '.operacion__permiso, .operacion__indicador, .operacion__acceso')
})
watch(categoria, () => {
  entrada('pendientes', '.operacion__fila, .operacion__vacio', { duration: 260, translateY: [6, 0], ease: 'outCubic', delay: stagger(25) })
}, { flush: 'post' })
onBeforeUnmount(() => {
  preferenciaMovimiento?.removeEventListener('change', cambiarPreferencia)
  detenerTodo()
})

const accesos = [
  { ruta: 'solicitudes', titulo: 'Solicitudes', texto: 'Servicio, cotización y recepción', icono: 'assignment' },
  { ruta: 'informes', titulo: 'Informes', texto: 'Consultar documentos y resultados', icono: 'description' },
  { ruta: 'disposiciones', titulo: 'Disposición', texto: 'Devolución y salida de muestras', icono: 'inventory' },
  { ruta: 'notificaciones', titulo: 'Comunicaciones', texto: 'Avisos y mensajes del laboratorio', icono: 'mail' },
]
</script>

<template>
  <section ref="raiz" class="operacion" aria-label="Trabajo del laboratorio" :aria-busy="cargando">
    <div class="operacion__permiso">
      <q-icon :name="auth.puedeEditar ? 'edit_note' : 'visibility'" size="24px" />
      <div><strong>{{ auth.puedeEditar ? 'Acceso operativo' : 'Acceso de consulta' }}</strong>
        <p>{{ auth.puedeEditar ? 'Puedes registrar y actualizar la operación del laboratorio.' : 'Puedes revisar registros y descargar documentos disponibles. La edición la habilita el administrador.' }}</p>
      </div>
    </div>
    <div class="operacion__resumen">
      <button v-for="grupo in grupos" :key="grupo.id" type="button" class="operacion__indicador"
        :class="{ 'operacion__indicador--activo': categoria === grupo.id }" :aria-pressed="categoria === grupo.id"
        @click="categoria = grupo.id; busqueda = ''">
        <span class="operacion__indicador-top"><q-icon :name="grupo.icono" size="24px" /><strong>{{ cargando || error ? '—' : grupo.registros.length }}</strong></span>
        <span class="operacion__titulo">{{ grupo.titulo }}</span><span class="operacion__ayuda">{{ grupo.descripcion }}</span>
      </button>
    </div>
    <q-card flat bordered class="operacion__bandeja">
      <q-card-section class="operacion__cabecera">
        <div><h2>{{ activo.titulo }}</h2><p>Registros del laboratorio · ordenados por fecha, del más antiguo al más reciente.</p></div>
        <q-btn outline no-caps color="primary" :label="'Abrir ' + (categoria === 'analisis' ? 'resultados' : activo.ruta)" :to="{ name: activo.ruta }" icon-right="arrow_forward" />
      </q-card-section>
      <q-card-section class="q-pt-none">
        <q-input v-model="busqueda" outlined dense clearable @clear="busqueda = ''" label="Buscar por código, descripción o estado"><template #prepend><q-icon name="search" /></template></q-input>
      </q-card-section>
      <div v-if="cargando" class="operacion__vacio" role="status"><q-spinner color="primary" size="28px" /><span>Cargando pendientes…</span></div>
      <div v-else-if="error" class="operacion__vacio">No se pudieron actualizar los pendientes. Usa Reintentar para volver a consultar.</div>
      <template v-else>
        <q-list v-if="filas.length" separator>
          <q-item v-for="fila in filas.slice(0, 8)" :key="fila.id" class="operacion__fila">
            <q-item-section><q-item-label class="text-weight-bold">{{ fila.codigo }}</q-item-label><q-item-label caption lines="2">{{ fila.titulo }}</q-item-label></q-item-section>
            <q-item-section side><q-badge color="green-1" text-color="green-10">{{ fila.estado }}</q-badge><q-item-label caption class="q-mt-xs">{{ formatDate(fila.fecha) }}</q-item-label></q-item-section>
          </q-item>
        </q-list>
        <div v-else class="operacion__vacio"><q-icon :name="busqueda ? 'search_off' : 'task_alt'" size="32px" /><strong>{{ busqueda ? 'No encontramos coincidencias' : 'Sin pendientes en esta categoría' }}</strong><span>{{ busqueda ? 'Prueba otro código o descripción.' : 'Puedes continuar con las otras tareas del laboratorio.' }}</span></div>
        <div v-if="filas.length" class="operacion__pie">Mostrando {{ Math.min(filas.length, 8) }} de {{ filas.length }} · Consulta el resto en el módulo.</div>
      </template>
    </q-card>
    <h2 class="operacion__seccion">Continuar con otra tarea</h2>
    <div class="operacion__accesos">
      <router-link v-for="acceso in accesos" :key="acceso.ruta" :to="{ name: acceso.ruta }" class="operacion__acceso">
        <q-icon :name="acceso.icono" size="25px" /><div><strong>{{ acceso.titulo }}</strong><span>{{ acceso.texto }}</span></div><q-icon name="chevron_right" />
      </router-link>
    </div>
  </section>
</template>

<style scoped>
.operacion { display: grid; gap: 22px; padding-bottom: 24px; }
.operacion__permiso { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 14px; background: #eef6ef; color: #285835; }
.operacion p { margin: 4px 0 0; font-size: 13px; line-height: 1.5; }
.operacion__resumen { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.operacion__indicador { text-align: left; font: inherit; padding: 22px; border: 1px solid #dce6de; background: white; color: #243c2b; border-radius: 16px; cursor: pointer; display: grid; gap: 9px; }
.operacion__indicador--activo { border-color: #2e7d32; box-shadow: inset 0 0 0 1px #2e7d32; background: #f5faf5; }
.operacion__indicador-top { display: flex; justify-content: space-between; align-items: center; color: #2e7d32; }
.operacion__indicador-top strong { font-size: 32px; }
.operacion__titulo { font-weight: 750; font-size: 16px; }
.operacion__ayuda, .operacion__acceso span { font-size: 12px; color: #607165; line-height: 1.5; }
.operacion__bandeja { border-radius: 16px; border-color: #dce6de; overflow: hidden; }
.operacion__cabecera { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.operacion h2 { font-size: 18px; font-weight: 750; line-height: 1.4; margin: 0; }
.operacion__cabecera p, .operacion__pie { color: #607165; }
.operacion__fila { padding: 16px; }
.operacion__vacio { padding: 36px 20px; display: grid; justify-items: center; gap: 10px; text-align: center; color: #607165; }
.operacion__pie { padding: 14px 16px; background: #f7f9f7; font-size: 12px; }
.operacion__accesos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.operacion__acceso { display: flex; align-items: center; gap: 14px; padding: 20px; border: 1px solid #dce6de; border-radius: 14px; background: white; color: #285835; text-decoration: none; }
.operacion__acceso div { flex: 1; display: grid; gap: 4px; }
.operacion__acceso:hover { background: #f0f7f0; }
.operacion__indicador:focus-visible, .operacion__acceso:focus-visible { outline: 3px solid #2e7d32; outline-offset: 3px; }
@media (max-width: 650px) { .operacion__resumen, .operacion__accesos { grid-template-columns: 1fr; } .operacion__indicador { padding: 16px; } }
</style>
