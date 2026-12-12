<script setup>
import SelectorVista from '@/components/SelectorVista.vue'
import { useVistaRegistros } from '@/composables/useVistaRegistros'
const vistaRegistros = useVistaRegistros('muestras', 'tarjetas')
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
import FormatosMuestra from '@/components/FormatosMuestra.vue'
import InventarioMuestraDialog from '@/components/InventarioMuestraDialog.vue'
import AccionesRegistro from '@/components/AccionesRegistro.vue'
import RecepcionDialog from '@/components/RecepcionDialog.vue'
/**
 * /views/MuestrasView.vue
 * Recepción de muestras: registro, código automático y aceptación/rechazo.
 */
import { computed, onMounted, ref, watch } from 'vue'

import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'

import { get, patch } from '@/services/api.service'
import api from '@/plugins/axios'
import { useGeneralStore } from '@/store/General'
import { useNotificar } from '@/composables/useNotificar'
import { useConfirmar } from '@/composables/useConfirmar'
import { useRoute, useRouter } from 'vue-router'
import { puedeRecibirMuestras } from '@/utils/recepcionSolicitud'
import { formatDate } from '@/utils/formatDate'
import { requerido, seleccionRequerida, enteroMayorA } from '@/utils/reglas'

const route = useRoute()
const router = useRouter()
const general = useGeneralStore()
const { notificarOk, notificarError, notificarInfo } = useNotificar()
const { confirmar } = useConfirmar()
const inventarioDialog = ref(null)
const recepcionAbierta = ref(false)
const muestraParaFirma = ref(null)
const enviandoConfirmacion = ref(null)

function abrirFormato(muestra) {
  muestraParaFirma.value = muestra._id
  recepcionAbierta.value = true
}

async function reintentarConfirmacion(muestra) {
  enviandoConfirmacion.value = muestra._id
  try {
    const { data } = await api.post('/muestras/' + muestra._id + '/confirmacion', {}, { timeout: 30000 })
    muestra.confirmacion_enviada = data.datos.fecha
    notificarOk(data.mensaje)
  } catch (error) {
    notificarError(error)
  } finally {
    enviandoConfirmacion.value = null
  }
}

const TIPO_FISICO = [
  { label: 'Sólido', value: 'solido' },
  { label: 'Líquido', value: 'liquido' },
]
const RECEPCION_LABEL = { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada' }
const ETAPA_SIGUIENTE = { ingresada: 'en_proceso', en_proceso: 'en_analisis', en_analisis: 'resultados_validados' }
const ETAPA_LABEL = {
  ingresada: 'Ingresada', en_proceso: 'En proceso', en_analisis: 'En análisis',
  resultados_validados: 'Resultados validados', cerrada: 'Cerrada',
  rechazada: 'Rechazada', en_almacen: 'En almacén', devuelta: 'Devuelta', desechada: 'Desechada',
}

const muestras = ref([])
const solicitudes = ref([])
const parametros = ref([])
const cargando = ref(false)
const error = ref(null)
const busqueda = ref('')
const filtroRecepcion = ref('todas')
const pagina = ref(1)
const porPagina = 8
const filtrosRecepcion = [
  { id: 'todas', label: 'Todas', icono: 'inventory_2', detalle: 'Inventario completo' },
  { id: 'pendiente', label: 'Pendientes', icono: 'schedule', detalle: 'Por recibir' },
  { id: 'aceptada', label: 'Aceptadas', icono: 'task_alt', detalle: 'Recepción aprobada' },
  { id: 'rechazada', label: 'Rechazadas', icono: 'cancel', detalle: 'No recibidas' },
]
const conteoRecepcion = computed(() => Object.fromEntries(filtrosRecepcion.map(filtro => [
  filtro.id, filtro.id === 'todas' ? muestras.value.length : muestras.value.filter(m => m.estado_recepcion === filtro.id).length,
])))
const muestrasFiltradas = computed(() => muestras.value.filter(muestra => {
  if (filtroRecepcion.value !== 'todas' && muestra.estado_recepcion !== filtroRecepcion.value) return false
  const texto = (busqueda.value || '').trim().toLocaleLowerCase('es-CO')
  return !texto || [muestra.codigo, muestra.nombre_muestra, muestra.cliente_id?.nombre,
    muestra.cliente_id?.numero_documento, muestra.descripcion]
    .some(valor => String(valor || '').toLocaleLowerCase('es-CO').includes(texto))
}))
const paginas = computed(() => Math.max(1, Math.ceil(muestrasFiltradas.value.length / porPagina)))
const muestrasPagina = computed(() => muestrasFiltradas.value.slice((pagina.value - 1) * porPagina, pagina.value * porPagina))
watch([busqueda, filtroRecepcion], () => { pagina.value = 1 })

const opcionesSolicitud = computed(() => solicitudes.value.filter(puedeRecibirMuestras).map(s => ({
  label: [s.cliente_id?.nombre, s.descripcion].filter(Boolean).join(' · '), value: s._id,
})))
const opcionesParametro = computed(() => parametros.value.map((p) => ({ label: p.nombre, value: p._id })))

const cargar = async () => {
  cargando.value = true
  error.value = null
  try {
    const [m, s, p] = await Promise.all([
      get('/muestras'),
      get('/solicitudes'),
      get('/parametros?activos=true'),
    ])
    muestras.value = m
    solicitudes.value = s
    parametros.value = p
    general.marcarSincronizacion()
  } catch (e) {
    error.value = e.mensaje
    notificarError(e)
  } finally {
    cargando.value = false
  }
}



// --- Formulario --------------------------------------------------------------
const dialogo = ref(false)
const guardando = ref(false)
const formularioRef = ref(null)

const formularioVacio = () => ({
  solicitud_id: null,
  nombre_muestra: '',
  descripcion: '',
  tipo_fisico: 'solido',
  cantidad: null,
  unidad: 'g',
  parametros_ids: [],
  verificacion_fisica: false,
})
const formulario = ref(formularioVacio())
watch(() => formulario.value.solicitud_id, id => {
  const cotizados = solicitudes.value.find(solicitud => solicitud._id === id)?.parametrosCotizados || []
  formulario.value.parametros_ids = [...new Set(cotizados)].filter(id => parametros.value.some(parametro => parametro._id === id))
})

// RF-018: la unidad se ajusta al tipo físico (sólido -> g, líquido -> ml).
watch(() => formulario.value.tipo_fisico, (valor) => {
  formulario.value.unidad = valor === 'liquido' ? 'ml' : 'g'
})

// RF-019: aviso cuando la cantidad es menor a 300 g/ml.
const cantidadBaja = computed(() => Number(formulario.value.cantidad) > 0 && Number(formulario.value.cantidad) < 300)

const abrirCreacion = (solicitudId = null) => {
  formulario.value = { ...formularioVacio(), solicitud_id: solicitudId }
  dialogo.value = true
}

async function abrirDesdeSolicitud() {
  const solicitudId = route.query.solicitud
  if (!solicitudId || cargando.value || error.value || !auth.puedeEditar) return
  if (opcionesSolicitud.value.some(opcion => opcion.value === solicitudId)) {
    abrirCreacion(solicitudId)
  } else {
    notificarError('La solicitud no está habilitada para registrar muestras.')
  }
  const query = { ...route.query }
  delete query.solicitud
  await router.replace({ query })
}

onMounted(async () => {
  await cargar()
  await abrirDesdeSolicitud()
})
watch(() => route.query.solicitud, abrirDesdeSolicitud)

const guardar = async () => {
  guardando.value = true
  try {
    const datos = {
      solicitud_id: formulario.value.solicitud_id,
      nombre_muestra: formulario.value.nombre_muestra.trim(),
      descripcion: formulario.value.descripcion.trim(),
      tipo_fisico: formulario.value.tipo_fisico,
      cantidad: Number(formulario.value.cantidad),
      unidad: formulario.value.unidad,
      parametros_ids: formulario.value.parametros_ids,
      verificacion_fisica: formulario.value.verificacion_fisica,
    }

    const { data: respuesta } = await api.post('/muestras', datos, { timeout: 30000 })
    notificarOk(`Muestra registrada con el código ${respuesta.datos.codigo}`)
    if (respuesta.datos.avisoCorreo) notificarInfo(respuesta.datos.avisoCorreo)
    dialogo.value = false
    abrirFormato(respuesta.datos)
    await cargar()
  } catch (e) {
    notificarError(e)
  } finally {
    guardando.value = false
  }
}

// --- Recepción (aceptar / rechazar) -----------------------------------------
const aceptar = async (muestra) => {
  const ok = await confirmar({
    titulo: 'Aceptar muestra',
    mensaje: `¿Confirmas la recepción de la muestra ${muestra.codigo}?`,
    textoOk: 'Aceptar',
    color: 'positive',
  })
  if (!ok) return
  await enviarRecepcion(muestra, { aceptar: true })
}

const dialogoRechazo = ref(false)
const rechazando = ref(false)
const muestraParaRechazar = ref(null)
const motivoRechazo = ref('')

const abrirRechazo = (muestra) => {
  muestraParaRechazar.value = muestra
  motivoRechazo.value = ''
  dialogoRechazo.value = true
}

const confirmarRechazo = async () => {
  if (!motivoRechazo.value.trim()) return
  rechazando.value = true
  try {
    await enviarRecepcion(muestraParaRechazar.value, { aceptar: false, motivo_rechazo: motivoRechazo.value.trim() })
    dialogoRechazo.value = false
  } finally {
    rechazando.value = false
  }
}

const enviarRecepcion = async (muestra, body) => {
  try {
    const respuesta = await patch(`/muestras/${muestra._id}/recepcion`, body)
    notificarOk(respuesta.mensaje)
    await cargar()
  } catch (e) {
    notificarError(e)
  }
}

// --- Avance de etapa ---------------------------------------------------------
const avanzarEtapa = async (muestra) => {
  const siguiente = ETAPA_SIGUIENTE[muestra.estado]
  if (!siguiente) return

  const aceptado = await confirmar({
    titulo: 'Avanzar etapa',
    mensaje: `La muestra ${muestra.codigo} pasará a la etapa "${ETAPA_LABEL[siguiente]}".`,
    textoOk: `Pasar a ${ETAPA_LABEL[siguiente]}`,
    color: 'primary',
  })
  if (!aceptado) return

  try {
    const respuesta = await patch(`/muestras/${muestra._id}/etapa`, { etapa: siguiente })
    notificarOk(respuesta.mensaje)
    await cargar()
  } catch (e) {
    notificarError(e)
  }
}
function opcionesMuestra(muestra) {
  const opciones = [{ id:'inventario', icono:'inventory_2', label:'Rótulo, ubicación y conservación' }]
  if (!auth.puedeEditar) return opciones
  if (muestra.estado_recepcion === 'pendiente') {
    opciones.push({ id: 'aceptar', icono: 'check_circle', label: 'Aceptar recepción' })
    opciones.push({ id: 'rechazar', icono: 'cancel', label: 'Rechazar recepción', peligro: true })
  } else if (muestra.estado_recepcion === 'aceptada' && muestra.estado === 'en_analisis') {
    opciones.push({ id: 'resultados', icono: 'fact_check', label: 'Registrar o validar resultados' })
  } else if (muestra.estado === 'resultados_validados') {
    opciones.push({ id: 'informe', icono: 'description', label: 'Generar informe' })
  } else if (muestra.estado_recepcion === 'aceptada' && ETAPA_SIGUIENTE[muestra.estado]) {
    opciones.push({ id: 'etapa', icono: 'arrow_forward', label: 'Pasar a ' + ETAPA_LABEL[ETAPA_SIGUIENTE[muestra.estado]] })
  }
  if (!muestra.confirmacion_enviada)
    opciones.push({ id: 'confirmacion', icono: 'mail_outline', label: 'Enviar confirmación', deshabilitada: Boolean(enviandoConfirmacion.value) })
  return opciones
}
function accionPrincipalMuestra(muestra) {
  return { id: 'formato', icono: muestra.estado_recepcion === 'pendiente' ? 'draw' : 'visibility',
    label: muestra.estado_recepcion === 'pendiente' ? 'Recepción y firma' : 'Ver recepción' }
}
function ejecutarAccionMuestra(muestra, accion) {
  if (accion === 'inventario') inventarioDialog.value?.abrir(muestra._id)
  if (accion === 'formato') abrirFormato(muestra)
  if (accion === 'confirmacion') reintentarConfirmacion(muestra)
  if (accion === 'aceptar') aceptar(muestra)
  if (accion === 'rechazar') abrirRechazo(muestra)
  if (accion === 'etapa') avanzarEtapa(muestra)
  if (accion === 'resultados') router.push({ name: 'resultados', query: { muestra: muestra._id } })
  if (accion === 'informe') router.push({ name: 'informes', query: { muestra: muestra._id } })
}
</script>

<template>
  <q-page>
    <div class="contenedor-app" data-tour="vista-muestras">
      <EncabezadoPagina
        titulo="Muestras"
        subtitulo="Recepción e inventario de muestras"
        icono="science"
      >
        <template #acciones>
          <q-btn v-if="auth.puedeEditar" unelevated no-caps color="primary" icon="add" label="Registrar muestra" :disable="cargando || !opcionesSolicitud.length" @click="abrirCreacion()" />
        </template>
      </EncabezadoPagina>

      <q-banner v-if="error" dense class="bg-red-1 text-negative q-mb-md rounded-borders">
        <template #avatar><q-icon name="error_outline" /></template>
        {{ error }}
        <template #action><q-btn flat dense no-caps label="Reintentar" @click="cargar" /></template>
      </q-banner>

      <q-banner v-if="auth.puedeEditar && !cargando && !error && !opcionesSolicitud.length" dense class="bg-green-1 q-mb-md rounded-borders">
        Para registrar una muestra, necesitas una solicitud aceptada sin cobro o con pago confirmado.
        <template #action><q-btn flat no-caps color="primary" label="Ir a Solicitudes" :to="{ name: 'solicitudes' }" /></template>
      </q-banner>

      <section class="resumen-muestras" aria-label="Filtrar muestras por recepción">
        <button v-for="filtro in filtrosRecepcion" :key="filtro.id" type="button"
          class="resumen-muestras__filtro" :class="[`resumen-muestras__filtro--${filtro.id}`, { 'resumen-muestras__filtro--activo': filtroRecepcion === filtro.id }]"
          :aria-pressed="filtroRecepcion === filtro.id" @click="filtroRecepcion = filtro.id">
          <q-icon :name="filtro.icono" size="21px" />
          <span class="resumen-muestras__texto"><strong>{{ filtro.label }}</strong><small>{{ filtro.detalle }}</small></span>
          <span class="resumen-muestras__conteo">{{ conteoRecepcion[filtro.id] }}</span>
        </button>
      </section>

      <section class="muestras-panel" aria-label="Inventario de muestras">
        <div class="muestras-panel__barra">
          <SelectorVista v-model="vistaRegistros" />
          <div><h2>Inventario</h2><p>{{ muestrasFiltradas.length }} {{ muestrasFiltradas.length === 1 ? 'muestra' : 'muestras' }} en esta vista</p></div>
          <q-input v-model="busqueda" outlined dense clearable class="muestras-panel__buscar"
            placeholder="Buscar código, muestra o cliente" aria-label="Buscar muestras">
            <template #prepend><q-icon name="search" color="primary" /></template>
          </q-input>
        </div>
        <div v-if="cargando" class="muestras-panel__vacio"><q-spinner color="primary" size="32px" /><span>Cargando muestras…</span></div>
        <div v-else-if="!muestrasPagina.length" class="muestras-panel__vacio">
          <q-icon name="inventory_2" size="40px" color="grey-5" />
          <strong>{{ busqueda || filtroRecepcion !== 'todas' ? 'No hay muestras con este filtro' : 'Aún no hay muestras registradas' }}</strong>
          <span>Prueba otra búsqueda o cambia el estado de recepción.</span>
        </div>
        <div v-else class="muestras-grid" :class="'coleccion--' + vistaRegistros">
          <article v-for="muestra in muestrasPagina" :key="muestra._id" class="muestra-card" :class="`muestra-card--${muestra.estado_recepcion || 'pendiente'}`">
            <div class="muestra-card__cabecera">
              <span class="muestra-card__codigo"><q-icon name="science" size="18px" /> {{ muestra.codigo }}</span>
              <span class="muestra-card__recepcion" :class="`muestra-card__recepcion--${muestra.estado_recepcion || 'pendiente'}`">
                <q-icon :name="muestra.estado_recepcion === 'aceptada' ? 'check_circle' : muestra.estado_recepcion === 'rechazada' ? 'cancel' : 'schedule'" size="16px" />
                {{ RECEPCION_LABEL[muestra.estado_recepcion] || muestra.estado_recepcion }}
              </span>
            </div>
            <h3>{{ muestra.nombre_muestra || 'Muestra sin nombre' }}</h3>
            <p class="muestra-card__cliente"><q-icon name="person_outline" size="17px" /> {{ muestra.cliente_id?.nombre || 'Cliente sin identificar' }}</p>
            <p v-if="muestra.descripcion" class="muestra-card__descripcion">{{ muestra.descripcion }}</p>
            <div class="muestra-card__datos">
              <div><span>Etapa de análisis</span><strong>{{ ETAPA_LABEL[muestra.estado] || muestra.estado || 'Sin etapa' }}</strong></div>
              <div><span>Cantidad</span><strong>{{ muestra.cantidad }} {{ muestra.unidad }} · {{ TIPO_FISICO.find(t => t.value === muestra.tipo_fisico)?.label || muestra.tipo_fisico }}</strong></div>
              <div><span>Registrada</span><strong>{{ formatDate(muestra.fecha_recepcion) }}</strong></div>
            </div>
            <div class="muestra-card__acciones">
              <AccionesRegistro :principal="accionPrincipalMuestra(muestra)" :opciones="opcionesMuestra(muestra)"
                @accion="ejecutarAccionMuestra(muestra, $event)" />
              <FormatosMuestra :id="muestra._id" />
            </div>
          </article>
        </div>
        <div v-if="paginas > 1" class="muestras-panel__paginacion">
          <span>Página {{ pagina }} de {{ paginas }}</span>
          <q-pagination v-model="pagina" :max="paginas" color="primary" direction-links boundary-links />
        </div>
      </section>
    </div>

    <RecepcionDialog v-model="recepcionAbierta" :muestra="muestraParaFirma" />

    <!-- Formulario de registro de muestra -->
    <InventarioMuestraDialog ref="inventarioDialog" @guardado="cargar" />
    <q-dialog v-model="dialogo" persistent @show="formularioRef?.resetValidation()">
      <q-card class="dialog-card" style="width: 680px">
        <q-card-section class="bg-primary text-white row items-center no-wrap q-px-lg q-py-md">
          <q-icon name="science" size="28px" class="q-mr-md" />
          <div>
            <div class="dialog-title">Registrar muestra</div>
            <div class="text-caption text-green-2">Recepción de la muestra para análisis</div>
          </div>
          <q-space />
          <q-btn v-close-popup flat round dense icon="close" color="white" />
        </q-card-section>

        <q-form ref="formularioRef" greedy @submit="guardar">
          <q-card-section class="form-dialog q-px-lg q-pt-lg q-pb-md">
            <q-select
              v-model="formulario.solicitud_id"
              outlined hide-bottom-space :options="opcionesSolicitud" emit-value map-options label="Solicitud *"
              :rules="[seleccionRequerida('la solicitud')]" lazy-rules
            >
              <template #prepend><q-icon name="assignment" /></template>
            </q-select>

            <q-input
              v-model="formulario.nombre_muestra"
              outlined hide-bottom-space label="Nombre de la muestra *"
              :rules="[requerido('El nombre de la muestra')]" lazy-rules
            />

            <q-input
              v-model="formulario.descripcion"
              type="textarea" outlined hide-bottom-space label="Descripción del alimento *" rows="2"
              :rules="[requerido('La descripción')]" lazy-rules
            />

            <div class="form-dialog__fila">
              <div>
                <q-select
                  v-model="formulario.tipo_fisico"
                  outlined hide-bottom-space :options="TIPO_FISICO" emit-value map-options label="Tipo físico *"
                  :rules="[seleccionRequerida('el tipo físico')]" lazy-rules
                />
              </div>
              <div>
                <q-input
                  v-model.number="formulario.cantidad"
                  outlined hide-bottom-space type="number" label="Cantidad *" step="any"
                  :rules="[requerido('La cantidad'), enteroMayorA(-1, 'La cantidad')]" lazy-rules
                />
              </div>
              <div>
                <q-input v-model="formulario.unidad" outlined hide-bottom-space label="Unidad" readonly />
              </div>
            </div>

            <q-banner v-if="cantidadBaja" dense class="bg-orange-1 text-orange-9 rounded-borders">
              <template #avatar><q-icon name="warning" /></template>
              La cantidad es menor a 300 {{ formulario.unidad }}. Verifica que sea suficiente para el análisis.
            </q-banner>

            <q-select
              v-model="formulario.parametros_ids"
              outlined hide-bottom-space multiple use-chips :options="opcionesParametro" emit-value map-options
              label="Parámetros a analizar *" hint="Revisa los ensayos antes de registrar la muestra"
              :rules="[v => v.length > 0 || 'Selecciona al menos un ensayo']"
            >
              <template #prepend><q-icon name="tune" /></template>
            </q-select>

            <q-toggle v-model="formulario.verificacion_fisica" label="Verificación física completada" color="primary" left-label
              class="form-dialog__toggle" />
          </q-card-section>

          <q-card-actions align="right" class="q-px-md q-pb-md">
            <q-btn v-close-popup flat no-caps label="Cancelar" color="dark" class="btn-cancel" />
            <q-btn v-if="auth.puedeEditar" unelevated no-caps type="submit" color="primary" class="btn-ok" label="Registrar muestra" :loading="guardando" />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>

    <!-- Rechazo -->
    <q-dialog v-model="dialogoRechazo" persistent>
      <q-card class="dialog-card">
        <q-card-section class="bg-negative text-white row items-center no-wrap q-px-lg q-py-md">
          <q-icon name="close" size="28px" class="q-mr-md" />
          <div>
            <div class="dialog-title">Rechazar muestra</div>
            <div class="text-caption">{{ muestraParaRechazar?.codigo }}</div>
          </div>
          <q-space />
          <q-btn v-close-popup flat round dense icon="close" color="white" />
        </q-card-section>

        <q-card-section>
          <q-input
            v-model="motivoRechazo"
            type="textarea" outlined label="Motivo del rechazo *" rows="3"
            :rules="[requerido('El motivo de rechazo')]" lazy-rules
          />
        </q-card-section>

        <q-card-actions align="right" class="q-px-md q-pb-md">
          <q-btn v-close-popup flat no-caps label="Cancelar" color="dark" class="btn-cancel" />
          <q-btn v-if="auth.puedeEditar" unelevated no-caps color="negative" label="Confirmar rechazo" :loading="rechazando" :disable="!motivoRechazo.trim()" @click="confirmarRechazo" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<style scoped lang="scss">
// Formulario del diálogo: columna con separación uniforme entre campos.
// (Estilos locales para que no dependan de ningún otro archivo.)
.form-dialog {
  display: flex;
  flex-direction: column;
  gap: 20px;

  > * {
    width: 100%;
    margin: 0 !important;
  }

  // Tipo físico / Cantidad / Unidad en una sola fila
  &__fila {
    display: grid;
    grid-template-columns: 5fr 4fr 3fr;
    gap: 16px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  &__toggle {
    // left-label invierte el orden (row-reverse): frase primero, interruptor
    // a su lado. width/align-self anulan el width:100% de .form-dialog > *
    // para que la pareja quede pegada al borde IZQUIERDO (no al derecho).
    width: auto;
    align-self: flex-start;
    gap: 3px; // aún más pegado a la frase
    padding: 0;
  }
}

.resumen-muestras { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
.resumen-muestras__filtro { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 14px; border: 1px solid #dbe9dc; border-radius: 12px; background: #f6faf6; color: #315d3b; text-align: left; cursor: pointer; }
.resumen-muestras__filtro--pendiente { background: #fff8e9; color: #9a650e; border-color: #f1dfb8; }
.resumen-muestras__filtro--aceptada { background: #eaf6ec; color: #286d3b; border-color: #d0ead6; }
.resumen-muestras__filtro--rechazada { background: #fff0f0; color: #a74347; border-color: #f2d3d5; }
.resumen-muestras__filtro--activo { outline: 2px solid currentColor; outline-offset: -2px; }
.resumen-muestras__texto { display: grid; min-width: 0; }
.resumen-muestras__texto strong { font-size: 13px; }
.resumen-muestras__texto small { font-size: 11px; opacity: .8; }
.resumen-muestras__conteo { margin-left: auto; padding: 3px 9px; border-radius: 8px; background: #fff; font-weight: 700; }
.muestras-panel { overflow: hidden; border: 1px solid #dbe9dc; border-radius: 16px; background: #fff; box-shadow: 0 9px 26px rgb(24 67 34 / 5%); }
.muestras-panel__barra { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 18px 20px; border-bottom: 1px solid #e4eee5; }
.muestras-panel__barra h2 { margin: 0; color: #194e2a; font-size: 18px; line-height: 1.25; font-weight: 750; }
.muestras-panel__barra p { margin: 3px 0 0; color: #617367; font-size: 13px; }
.muestras-panel__buscar { width: min(100%, 360px); }
.muestras-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 14px; }
.muestra-card { display: flex; flex-direction: column; min-width: 0; padding: 18px; border: 1px solid #dce9de; border-left: 4px solid #c98b1b; border-radius: 13px; box-shadow: 0 3px 12px rgb(18 63 31 / 4%); }
.muestra-card--aceptada { border-left-color: #348a4a; }
.muestra-card--rechazada { border-left-color: #bf5b5e; }
.muestra-card__cabecera { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.muestra-card__codigo { display: inline-flex; align-items: center; gap: 5px; color: #26713a; font-weight: 750; font-size: 13px; }
.muestra-card__recepcion { display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 8px; background: #fff5dc; color: #9a650e; font-size: 12px; font-weight: 700; }
.muestra-card__recepcion--aceptada { background: #e5f4e9; color: #28713b; }
.muestra-card__recepcion--rechazada { background: #fce9e9; color: #a74347; }
.muestra-card h3 { margin: 15px 0 5px; color: #193422; font-size: 18px; line-height: 1.3; font-weight: 750; overflow-wrap: anywhere; }
.muestra-card__cliente { display: flex; align-items: center; gap: 5px; margin: 0; color: #52675a; font-size: 13px; }
.muestra-card__descripcion { margin: 13px 0 0; color: #44594b; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
.muestra-card__datos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 16px; padding: 13px 0; border-top: 1px solid #e8f0e9; }
.muestra-card__datos div { display: grid; gap: 3px; min-width: 0; }
.muestra-card__datos span { color: #6b7e70; font-size: 11px; }
.muestra-card__datos strong { color: #304738; font-size: 12px; font-weight: 700; overflow-wrap: anywhere; }
.muestra-card__acciones { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 12px; border-top: 1px solid #e8f0e9; }
.muestra-card__acciones :deep(.acciones-registro) { width: auto; gap: 5px; }
.muestra-card__acciones :deep(.acciones-registro__principal) { margin-right: 4px; }
.muestras-panel__vacio { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 9px; min-height: 230px; padding: 25px; color: #64766a; text-align: center; }
.muestras-panel__paginacion { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding: 12px 20px; border-top: 1px solid #e4eee5; }
@media (max-width: 1100px) { .muestras-grid { grid-template-columns: 1fr; } }
@media (max-width: 750px) { .resumen-muestras { grid-template-columns: repeat(2, minmax(0, 1fr)); } .muestra-card__datos { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 480px) { .resumen-muestras { grid-template-columns: 1fr 1fr; } .resumen-muestras__filtro { padding: 10px; gap: 5px; } .resumen-muestras__texto small { display: none; } .muestras-grid { padding: 9px; } .muestra-card { padding: 14px; } }
</style>

<style scoped>
.muestras-grid.coleccion--lista { display:flex; flex-direction:column; gap:0; }
.coleccion--lista .muestra-card { border-radius:0; border-width:0 0 1px; padding:16px 20px; display:grid; grid-template-columns:minmax(230px,1.2fr) minmax(180px,1fr) auto; align-items:center; gap:12px 20px; }
.coleccion--lista .muestra-card__acciones { border:0; padding:0; grid-column:3; grid-row:1 / span 3; }
.coleccion--lista .muestra-card p { margin:0; }
@media(max-width:900px) { .coleccion--lista .muestra-card { grid-template-columns:1fr; } .coleccion--lista .muestra-card__acciones { grid-column:auto; grid-row:auto; } }
</style>
