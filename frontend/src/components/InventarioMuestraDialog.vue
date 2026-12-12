<script setup>
import { computed, ref } from 'vue'
import { useAuthStore } from '@/store/Auth'
import api from '@/plugins/axios'
import { get, patch, post } from '@/services/api.service'
import { useNotificar } from '@/composables/useNotificar'
import { formatDateTime } from '@/utils/formatDate'
const auth = useAuthStore()
const { notificarOk, notificarError } = useNotificar()
const emit = defineEmits(['guardado'])
const abierto = ref(false), cargando = ref(false), guardando = ref(false), pestana = ref('identificacion')
const id = ref(''), datos = ref(null), ubicacion = ref(''), clasificacion = ref('ingresada'), fecha = ref('')
const activa = computed(() => datos.value && !['devuelta','desechada','rechazada'].includes(datos.value.muestra.estado))
const hoy = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota'}).format(new Date())
const clasificaciones = [{label:'Muestra ingresada',value:'ingresada'},{label:'Muestra en proceso',value:'en_proceso'},{label:'Muestra en análisis',value:'en_analisis'}]
async function cargar() {
  cargando.value = true
  try {
    datos.value = await get(`/muestras/${id.value}/inventario`)
    ubicacion.value = datos.value.muestra.ubicacion
    clasificacion.value = datos.value.muestra.ubicacion_clasificacion || 'ingresada'
  } catch(e) { notificarError(e) } finally { cargando.value = false }
}
async function abrir(muestraId) {
  id.value = muestraId; datos.value = null; pestana.value = 'identificacion'; fecha.value = hoy(); abierto.value = true
  await cargar()
}
async function ejecutar(ruta, cuerpo, metodo = post) {
  if (guardando.value) return
  guardando.value = true
  try {
    const respuesta = await metodo(`/muestras/${id.value}/${ruta}`,cuerpo)
    notificarOk(respuesta.mensaje); await cargar(); emit('guardado')
  } catch(e) { notificarError(e) } finally { guardando.value = false }
}
async function descargar() {
  guardando.value = true
  try {
    const {data} = await api.get(`/muestras/${id.value}/rotulo`,{responseType:'blob'})
    const url = URL.createObjectURL(data), a = document.createElement('a')
    a.href=url; a.download=`rotulo-${datos.value.muestra.codigo}.pdf`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),60000)
  } catch(e) { notificarError(e) } finally { guardando.value = false }
}
defineExpose({ abrir })
</script>

<template>
  <q-dialog v-model="abierto" :persistent="guardando">
    <q-card class="inventario-dialog">
      <q-card-section class="row items-center q-gutter-sm">
        <q-icon name="inventory_2" color="primary" size="28px" />
        <div class="col"><div class="text-h6">Identificación y conservación</div><div class="text-caption">{{ datos?.muestra.codigo }} · {{ datos?.muestra.nombre_muestra }}</div></div>
        <q-btn flat round icon="close" aria-label="Cerrar inventario" :disable="guardando" v-close-popup />
      </q-card-section>
      <q-tabs v-model="pestana" dense no-caps active-color="primary" align="left" outside-arrows mobile-arrows>
        <q-tab name="identificacion" label="Identificación" /><q-tab name="ubicacion" label="Ubicación" /><q-tab name="conservacion" label="Conservación" />
      </q-tabs><q-separator />
      <q-card-section v-if="cargando && !datos"><q-spinner color="primary" /> Cargando expediente…</q-card-section>
      <q-card-section v-else-if="!datos"><p>No se pudo cargar el expediente.</p><q-btn flat label="Reintentar" @click="cargar" /></q-card-section>
      <q-tab-panels v-else v-model="pestana" animated>
        <q-tab-panel name="identificacion">
          <p>Descarga el rótulo y abre el PDF para imprimirlo. Confirma la colocación cuando lo hayas adherido a la muestra.</p>
          <div class="inventario-resumen"><strong>{{ datos.muestra.codigo }}</strong><span>{{ datos.muestra.nombre_muestra }}</span><span>{{ datos.muestra.cantidad }} {{ datos.muestra.unidad }} · {{ datos.muestra.tipo_fisico }}</span><span>Ensayos: {{ datos.muestra.parametros_ids.map(p => p.nombre).join(', ') }}</span></div>
          <div class="row q-gutter-sm q-mt-md"><q-btn unelevated no-caps color="primary" icon="download" label="Descargar rótulo PDF" :loading="guardando" @click="descargar" /><q-btn v-if="auth.puedeEditar && activa && !datos.muestra.rotulo_impreso" outline no-caps color="primary" label="Ya imprimí y coloqué el rótulo" :disable="guardando" @click="ejecutar('rotulo/confirmar',{})" /></div>
          <p v-if="datos.muestra.rotulo_impreso" class="text-positive q-mt-md"><q-icon name="check_circle" /> Impresión y colocación confirmadas por el personal.</p>
        </q-tab-panel>
        <q-tab-panel name="ubicacion">
          <p>Ubicación actual: <strong>{{ datos.muestra.ubicacion || 'Sin registrar' }}</strong></p>
          <q-form v-if="auth.puedeEditar && activa" class="q-gutter-md" @submit="ejecutar('ubicacion',{ubicacion,clasificacion},patch)">
            <q-input v-model="ubicacion" outlined label="Ubicación física" hint="Ejemplo: Refrigerador 1 · Bandeja B" maxlength="200" :rules="[v=>!!v?.trim() || 'Indica la ubicación']" />
            <q-select v-model="clasificacion" outlined label="Clasificación" :options="clasificaciones" emit-value map-options />
            <q-btn type="submit" unelevated no-caps color="primary" label="Guardar movimiento" :loading="guardando" />
          </q-form>
          <div class="text-subtitle2 q-mt-lg">Historial de movimientos</div>
          <q-list separator><q-item v-for="evento in datos.historial.filter(e=>e.tipo_evento==='ubicacion')" :key="evento._id"><q-item-section><q-item-label>{{ evento.descripcion }}</q-item-label><q-item-label caption>{{ formatDateTime(evento.fecha) }}</q-item-label></q-item-section></q-item></q-list>
        </q-tab-panel>
        <q-tab-panel name="conservacion">
          <p>El periodo empieza en la fecha registrada al finalizar los análisis. Se conservan siete días hábiles, excluyendo fines de semana y festivos de Colombia. El aviso se prepara automáticamente desde dos días antes del vencimiento; también puedes enviarlo aquí.</p>
          <template v-if="datos.muestra.fecha_inicio_conservacion">
            <div class="inventario-resumen"><span>Inicio: {{ formatDateTime(datos.muestra.fecha_inicio_conservacion) }}</span><strong>Límite: {{ formatDateTime(datos.muestra.fecha_limite_conservacion) }}</strong><span>Aviso previo: {{ datos.aviso?.estado || 'Sin enviar' }}</span></div>
            <q-banner v-if="datos.aviso?.error_ultimo_intento" class="bg-orange-1 q-mt-md">{{ datos.aviso.error_ultimo_intento }}</q-banner>
            <q-btn v-if="auth.puedeEditar && activa && datos.aviso?.estado !== 'enviada'" class="q-mt-md" unelevated no-caps color="primary" icon="outgoing_mail" label="Enviar aviso previo al cliente" :loading="guardando" @click="ejecutar('aviso-disposicion',{})" />
            <p class="text-caption q-mt-md">El desecho requiere que el periodo haya terminado y que el proveedor haya aceptado el aviso previo. La salida física se registra en Disposición.</p>
          </template>
          <q-form v-else-if="auth.puedeEditar && activa && ['resultados_validados','cerrada','en_almacen'].includes(datos.muestra.estado)" class="q-gutter-md" @submit="ejecutar('conservacion',{fecha_inicio:fecha},patch)">
            <q-input v-model="fecha" outlined type="date" label="Inicio de conservación" :max="hoy()" :rules="[v=>!!v || 'Selecciona la fecha']" />
            <q-btn type="submit" unelevated no-caps color="primary" label="Iniciar conservación" :loading="guardando" />
          </q-form>
          <q-banner v-else class="bg-green-1">La conservación se registra después de finalizar y validar los análisis.</q-banner>
        </q-tab-panel>
      </q-tab-panels>
    </q-card>
  </q-dialog>
</template>
<style scoped>
.inventario-dialog { width:720px;max-width:95vw;max-height:90vh;overflow:auto;border-radius:18px;color:#20352a; }
.inventario-resumen { display:grid;gap:8px;padding:18px;background:#f3f7f4;border:1px solid #dce8df;border-radius:12px;overflow-wrap:anywhere; }
</style>
