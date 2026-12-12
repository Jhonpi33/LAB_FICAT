<script setup>
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
import GuiaFormulario from '@/components/Asistente/GuiaFormulario.vue'
import { useAsistenteStore } from '@/store/Asistente'
const asistente = useAsistenteStore()
import PoliticasSena from './PoliticasSena.vue'
import FirmaManuscrita from '@/components/FirmaManuscrita.vue'
import { ref, watch, onBeforeUnmount } from 'vue'
import { get, post } from '@/services/api.service'
import { obtenerPdf } from '@/services/pdf.service'
import { useNotificar } from '@/composables/useNotificar'
import { useRefrescoVisible } from '@/composables/useRefrescoVisible'

const abierto = defineModel({ type: Boolean })
const props = defineProps({ solicitud: String, origen: Object })
const emit = defineEmits(['guardado'])
const { notificarError, notificarOk, notificarInfo } = useNotificar()
const ocupado = ref(false)
const error = ref('')
const busqueda = ref('')
const coincidencias = ref([])
const buscando = ref(false)
const fechaMinima = ref('')
const fechaRegistro = ref('')
const clienteId = ref(null)
const cliente = ref({})
const parametros = ref([])
const datos = ref({})
const descripcion = ref('')
const ensayos = ref([])
const firma = ref(null)
const firmaCliente = ref('')
const acepto = ref(false)
const id = ref(null)
const documento = ref(null)
const pdf = ref('')
let clave = ''
let busquedaTimer
let busquedaVersion = 0
useRefrescoVisible(async vigente => {
  if (!abierto.value || ocupado.value || !id.value || !documento.value) return
  const solicitudActual = id.value
  const anterior = documento.value
  const actual = await get('/ofertas/' + solicitudActual)
  if (!vigente() || !abierto.value || id.value !== solicitudActual) return
  documento.value = actual
  if (actual.firmada !== anterior.firmada || actual.rechazada !== anterior.rechazada) {
    const url = await obtenerPdf('/ofertas/' + solicitudActual + '/pdf')
    if (!vigente() || !abierto.value || id.value !== solicitudActual) return URL.revokeObjectURL(url)
    limpiarPdf()
    pdf.value = url
    emit('guardado')
  }
})
const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const conValor = valor => String(valor ?? '').trim().length > 0
const vigenciaValida = valor => valor >= fechaMinima.value || 'Elige hoy o una fecha posterior'
function avisarValidacion(campo) {
  const etiqueta = campo?.$props?.label || 'el campo marcado'
  notificarError(`Completa o corrige ${etiqueta}.`)
}
const campos = [
  ['ciudad','Ciudad'], ['departamento','Departamento'], ['cargo','Cargo del cliente'],
  ['contacto','Persona de contacto'], ['clasificacion','Clasificación / tipología'],
  ['vigencia','Validez de la oferta'], ['entrega','Plazo de entrega de resultados'],
  ['aceptante','Nombre de quien acepta'], ['documentoAceptante','Documento de quien acepta'],
  ['responsable','Elaborada y emitida por'], ['cargoResponsable','Cargo del responsable'], ['observaciones','Observaciones de la propuesta'],
]
const clienteCampos = [['nombre','Nombre / razón social'],['numero_documento','Cédula / NIT'],['email','Correo electrónico'],['telefono','Celular / teléfono'],['direccion','Dirección']]
function limpiarPdf() { if (pdf.value) URL.revokeObjectURL(pdf.value); pdf.value = '' }
onBeforeUnmount(() => { clearTimeout(busquedaTimer); limpiarPdf() })
watch(abierto, async valor => {
  limpiarPdf()
  clearTimeout(busquedaTimer)
  busquedaVersion++
  if (!valor) return
  clave = crypto.randomUUID()
  fechaMinima.value = hoyBogota()
  fechaRegistro.value = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'full', timeStyle: 'short' }).format(new Date())
  const vigencia = new Date(fechaMinima.value + 'T12:00:00Z')
  vigencia.setUTCDate(vigencia.getUTCDate() + 30)
  id.value = props.solicitud || null
  documento.value = null
  clienteId.value = null
  cliente.value = { tipo_documento: 'CC', tipo_cliente: 'externo' }
  datos.value = { entrega: '15 días hábiles desde la recepción de la muestra', vigencia: vigencia.toISOString().slice(0, 10) }
  descripcion.value = ''
  busqueda.value = ''
  coincidencias.value = []
  firma.value = null
  firmaCliente.value = ''
  acepto.value = false
  ensayos.value = [{}]
  await ejecutar(async () => {
    if (id.value) await cargarDocumento()
    else {
      if (props.origen) {
        seleccionar(props.origen.cliente)
        descripcion.value = props.origen.descripcion
      }
      parametros.value = (await get('/parametros')).filter(p => p.activo)
    }
  })
})
watch(busqueda, valor => {
  clearTimeout(busquedaTimer)
  busquedaVersion++
  coincidencias.value = []
  if (!abierto.value || clienteId.value || valor.trim().length < 2) { buscando.value = false; return }
  const version = busquedaVersion
  busquedaTimer = setTimeout(async () => {
    buscando.value = true
    try {
      const lista = await get('/ofertas/clientes?q=' + encodeURIComponent(valor.trim()))
      if (version === busquedaVersion) coincidencias.value = lista
    } catch (e) { if (version === busquedaVersion) notificarError(e) }
    finally { if (version === busquedaVersion) buscando.value = false }
  }, 250)
})
async function ejecutar(fn) {
  ocupado.value = true; error.value = ''
  try { await fn() }
  catch (e) { error.value = e.mensaje || 'No se pudo completar la operación.'; notificarError(e) }
  finally { ocupado.value = false }
}
function otroCliente() {
  clienteId.value = null
  cliente.value = { tipo_documento: 'CC', tipo_cliente: 'externo' }
  for (const campo of ['contacto', 'aceptante', 'documentoAceptante']) datos.value[campo] = ''
  coincidencias.value = []
  busqueda.value = ''
}
function buscar() {
  ejecutar(async () => {
    const termino = busqueda.value.trim()
    if (termino.length < 2) return notificarInfo('Escribe al menos dos caracteres para buscar.')
    const lista = await get('/ofertas/clientes?q=' + encodeURIComponent(termino))
    coincidencias.value = lista
    const exacto = lista.find(c => c.numero_documento === termino || c.email?.toLowerCase() === termino.toLowerCase())
    if (exacto) seleccionar(exacto)
    else if (!lista.length) notificarInfo('No hay coincidencias. Completa los datos para registrar un cliente nuevo.')
  })
}
function seleccionar(c) {
  clienteId.value = c._id
  cliente.value = { ...c }
  datos.value.contacto = c.nombre
  datos.value.aceptante = c.nombre
  datos.value.documentoAceptante = c.numero_documento
  busqueda.value = `${c.nombre} · ${c.numero_documento}`
  coincidencias.value = []
}
function seleccionarEnsayo(fila) {
  const p = parametros.value.find(p => p._id === fila.parametro_id)
  fila.unidad = p?.unidad || ''; fila.cantidad = 1
}
async function cargarDocumento() {
  documento.value = await get('/ofertas/' + id.value)
  limpiarPdf()
  pdf.value = await obtenerPdf('/ofertas/' + id.value + '/pdf')
}
function guardar() {
  ejecutar(async () => {
    if (!firma.value) { notificarError('Adjunta o dibuja la firma del responsable.'); return }
    if (!clienteId.value) {
      const documento = String(cliente.value.numero_documento || '').trim()
      const correo = String(cliente.value.email || '').trim().toLowerCase()
      const termino = documento || correo
      if (termino) {
        const encontrados = await get('/ofertas/clientes?q=' + encodeURIComponent(termino))
        const existente = encontrados.find(c => c.numero_documento === documento || c.email === correo)
        if (existente) {
          seleccionar(existente)
          notificarInfo(`${existente.nombre} ya estaba registrado. Usaremos sus datos en esta solicitud.`)
        }
      }
    }
    const r = await post('/ofertas', { clave, solicitud_id: props.origen?._id, cliente_id: clienteId.value, cliente: cliente.value, descripcion: descripcion.value,
      formulario: datos.value, ensayos: ensayos.value, firmaResponsable: firma.value })
    id.value = r.datos.solicitud
    if (asistente.guiaActiva?.id === 'cotizaciones') asistente.pasoGuia = 4
    emit('guardado')
    await cargarDocumento()
    notificarOk('Solicitud guardada. El correo al cliente quedó programado.')
  })
}
function firmarEnPersona() {
  ejecutar(async () => {
    await post('/ofertas/' + id.value + '/firma-presencial', { imagen: firmaCliente.value, acepto: acepto.value })
    firmaCliente.value = ''
    await cargarDocumento()
    notificarOk('La oferta firmada está disponible en la vista previa.')
  })
}
function reenviar(destino) { ejecutar(async () => { const r = await post('/ofertas/' + id.value + '/enviar', { destino }); notificarOk(r.mensaje); await cargarDocumento() }) }
const obligatorio = v => !!String(v ?? '').trim() || 'Campo obligatorio'
</script>

<template>
  <q-dialog v-model="abierto" :persistent="ocupado">
    <q-card class="oferta">
      <q-card-section class="oferta__header row items-center">
        <div><div class="text-caption">CAT–ST–OC–F–002 · Oferta de servicios</div><h2 class="text-h6 q-my-none">{{ documento ? documento.numero : 'Solicitud y cotización' }}</h2></div>
        <q-space /><q-btn flat round icon="close" v-close-popup :disable="ocupado" aria-label="Cerrar" />
      </q-card-section>
      <GuiaFormulario />
      <q-linear-progress v-if="ocupado" indeterminate />
      <q-banner v-if="error" class="bg-red-1 text-red-10 q-ma-md" role="alert">{{ error }}</q-banner>
      <q-form v-if="auth.puedeEditar && !id" class="q-pa-lg" @submit="guardar" @validation-error="avisarValidacion">
        <q-banner class="oferta__fecha q-mb-md rounded-borders">
          <q-icon name="event_available" size="20px" class="q-mr-sm" />
          Fecha y hora de radicación: <strong>{{ fechaRegistro }}</strong>
          <div class="text-caption">El servidor registra la hora definitiva al guardar.</div>
        </q-banner>
        <h3 class="text-subtitle1 q-mt-none">Datos del cliente</h3>
        <div v-if="!origen" class="row q-gutter-sm q-mb-md">
          <q-input v-model="busqueda" outlined dense class="col" label="Nombre, correo o número de documento" :loading="buscando" autocomplete="off" @keydown.enter.prevent="buscar" />
          <q-btn outline color="primary" label="Buscar cliente" :disable="ocupado || !busqueda.trim()" @click="buscar" />
        </div>
        <q-list v-if="coincidencias.length && !clienteId" bordered separator class="oferta__resultados q-mb-md" aria-label="Clientes encontrados">
          <q-item v-for="c in coincidencias" :key="c._id" clickable v-ripple @click="seleccionar(c)">
            <q-item-section avatar><q-icon name="person_search" color="primary" /></q-item-section>
            <q-item-section><q-item-label>{{ c.nombre }}</q-item-label><q-item-label caption>{{ c.numero_documento }} · {{ c.email }}</q-item-label></q-item-section>
            <q-item-section side><q-icon name="arrow_forward" color="primary" /></q-item-section>
          </q-item>
        </q-list>
        <q-banner v-if="clienteId" class="oferta__fecha q-mb-md">Cliente registrado. Sus datos se completaron automáticamente.<q-btn v-if="!origen" flat color="primary" label="Usar otro cliente" @click="otroCliente" /></q-banner>
        <div class="oferta__grid">
          <q-select v-model="cliente.tipo_documento" outlined dense label="Tipo de documento" :class="{ 'campo-lleno': conValor(cliente.tipo_documento) }" :options="['CC','NIT','CE','TI']" :readonly="!!clienteId" />
          <q-select v-model="cliente.tipo_cliente" outlined dense label="Tipo de cliente" :class="{ 'campo-lleno': conValor(cliente.tipo_cliente) }" :options="[{label:'Interno SENA',value:'interno'},{label:'Externo',value:'externo'}]" emit-value map-options :readonly="!!clienteId" />
          <q-select v-if="cliente.tipo_cliente === 'interno'" v-model="cliente.rol" outlined dense label="Rol SENA" :class="{ 'campo-lleno': conValor(cliente.rol) }" :options="['instructor','aprendiz','administrativo']" :readonly="!!clienteId" :rules="[obligatorio]" />
          <q-input v-if="cliente.tipo_cliente === 'interno'" v-model="cliente.ficha" outlined dense label="Ficha SENA" :class="{ 'campo-lleno': conValor(cliente.ficha) }" :readonly="!!clienteId" :rules="[obligatorio]" />
          <q-input v-for="[campo,label] in clienteCampos" :key="campo" v-model="cliente[campo]" outlined dense :label="label" :class="{ 'campo-lleno': conValor(cliente[campo]) }" :type="campo === 'email' ? 'email' : 'text'" :readonly="!!clienteId" :rules="[obligatorio]" />
          <template v-for="[campo,label] in campos" :key="campo">
            <q-input v-if="campo === 'vigencia'" v-model="datos.vigencia" outlined dense readonly label="Validez de la oferta" class="campo-lleno" :rules="[obligatorio, vigenciaValida]">
              <template #append><q-icon name="event" color="primary" class="cursor-pointer" aria-label="Elegir fecha de vigencia"><q-popup-proxy cover transition-show="scale" transition-hide="scale"><q-date v-model="datos.vigencia" mask="YYYY-MM-DD" color="primary" :options="fecha => fecha >= fechaMinima.replaceAll('-', '/')"><div class="row justify-end"><q-btn v-close-popup flat color="primary" label="Listo" /></div></q-date></q-popup-proxy></q-icon></template>
            </q-input>
            <q-input v-else v-model="datos[campo]" outlined dense :label="label" :class="{ 'campo-lleno': conValor(datos[campo]) }" :maxlength="160" :rules="campo === 'observaciones' ? [] : [obligatorio]" />
          </template>
        </div>
        <h3 class="text-subtitle1">Propuesta técnica y económica</h3>
        <q-input v-model="descripcion" outlined dense label="Descripción de la muestra a ensayar" :class="{ 'campo-lleno': conValor(descripcion) }" :maxlength="160" :rules="[obligatorio]" />
        <section v-for="(fila,i) in ensayos" :key="i" class="oferta__ensayo q-mb-md">
          <div class="row items-center q-mb-sm"><strong>Ensayo {{ i+1 }}</strong><q-space /><q-btn v-if="ensayos.length > 1" outline dense no-caps color="primary" icon="delete_outline" label="Quitar ensayo" @click="ensayos.splice(i,1)" /></div>
          <div class="oferta__grid">
            <q-select v-model="fila.parametro_id" outlined dense label="Ensayo del catálogo" :class="{ 'campo-lleno': conValor(fila.parametro_id) }" :options="parametros.map(p => ({label:p.nombre + ' · $' + p.precio, value:p._id}))" emit-value map-options :rules="[obligatorio]" @update:model-value="seleccionarEnsayo(fila)" />
            <q-input v-model.number="fila.cantidad" outlined dense type="number" min="1" max="9999" label="Cantidad" :class="{ 'campo-lleno': Number(fila.cantidad) > 0 }" :rules="[v => v > 0 || 'Indica la cantidad']" />
            <q-input v-for="[campo,label] in [['codigo','Código de referencia'],['unidad','Unidades'],['metodo','Método'],['tecnica','Técnica']]" :key="campo" v-model="fila[campo]" outlined dense :label="label" :class="{ 'campo-lleno': conValor(fila[campo]) }" :maxlength="100" :rules="['metodo','tecnica'].includes(campo) ? [obligatorio] : []" />
          </div>
        </section>
        <q-btn outline no-caps color="primary" icon="add" label="Agregar ensayo" :disable="ensayos.length >= 5" @click="ensayos.push({})" />
        <FirmaManuscrita v-model="firma" etiqueta="Firma del responsable que emite la oferta" :disabled="ocupado" />
        <p class="text-caption">Al finalizar se guarda la solicitud y se programa el envío al correo del cliente para aceptar y firmar la oferta.</p>
        <q-btn v-if="auth.puedeEditar" type="submit" unelevated color="primary" label="Finalizar y ver PDF" :loading="ocupado" />
        <PoliticasSena />
      </q-form>
      <div v-else-if="documento" class="q-pa-md">
        <div class="row items-center q-mb-md"><div><strong>{{ documento.cliente }}</strong><div>{{ documento.correo }}</div></div><q-space /><q-badge :color="documento.rechazada ? 'negative' : documento.firmada ? 'positive' : 'warning'">{{ documento.rechazada ? 'Oferta rechazada' : documento.firmada ? 'Oferta aceptada y firmada' : 'Pendiente de firma del cliente' }}</q-badge></div>
        <iframe :src="pdf" title="Vista previa de la oferta de servicios" />
        <div class="row q-gutter-sm q-mt-md">
          <q-btn outline color="primary" icon="download" label="Descargar PDF" :href="pdf" :download="documento.numero + '.pdf'" />
          <q-btn flat label="Actualizar" :disable="ocupado" @click="ejecutar(cargarDocumento)" />
          <q-btn v-if="auth.puedeEditar && !documento.rechazada" unelevated color="primary" :label="documento.firmada ? 'Reenviar oferta firmada' : 'Reenviar correo para firma'" :disable="ocupado" @click="reenviar('cliente')" />
          <q-btn v-if="auth.puedeEditar && (documento.firmada && documento.requierePago)" outline color="primary" :label="documento.produccionEnviada ? 'Reenviar a Producción' : 'Enviar a Producción'" :disable="ocupado" @click="reenviar('produccion')" />
          <q-btn v-if="auth.puedeEditar && documento.firmada && documento.pagoConfirmado" outline color="primary"
            :label="documento.reciboEnviado ? 'Reenviar recibo de pago' : 'Enviar recibo de pago'" :disable="ocupado" @click="reenviar('recibo')" />
        </div>
        <section v-if="auth.puedeEditar && !documento.firmada && !documento.rechazada" class="q-mt-md">
          <FirmaManuscrita v-model="firmaCliente" etiqueta="Aceptación presencial del cliente" :disabled="ocupado" />
          <q-checkbox v-model="acepto" label="Revisé la oferta y autorizo incorporar mi firma de aceptación." />
          <q-btn v-if="auth.puedeEditar" outline label="Firmar aquí" color="primary" :disable="ocupado || !firmaCliente || !acepto" @click="firmarEnPersona" />
        </section>
        <p v-for="(envio,i) in documento.envios" :key="i" class="text-caption">{{ envio.remitente }} → {{ envio.correo }} · {{ new Date(envio.fecha).toLocaleString('es-CO') }}</p>
        <p v-if="documento.firmada && documento.requierePago" class="text-caption q-mt-md">
          {{ documento.reciboEnviado ? 'Recibo enviado al cliente.' : documento.pagoConfirmado ? 'Pago confirmado. El recibo está pendiente de envío.' : 'Registra el cupón individual y confirma el pago para enviar el recibo.' }}
        </p>
      </div>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.oferta { width: 1080px; max-width: 96vw; border-radius: 16px; }
.oferta__header { background: #174b29; color: white; }
.oferta__grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.oferta__ensayo { padding: 16px; border: 1px solid #dce9df; border-radius: 12px; }
.oferta__fecha { background: #eaf5eb; color: #174b29; border: 1px solid #b9dbc0; }
.oferta__resultados { max-height: 260px; overflow-y: auto; border-color: #b9dbc0; border-radius: 10px; }
.oferta :deep(.campo-lleno:not(.q-field--error) .q-field__control:before) { border-color: #2e7d32; border-width: 1.5px; }
.oferta :deep(.campo-lleno:not(.q-field--error) .q-field__label) { color: #276b31; }
iframe { width: 100%; height: 65vh; border: 1px solid #dce9df; border-radius: 8px; }
@media (max-width: 640px) { .oferta__grid { grid-template-columns: 1fr; } }
</style>
