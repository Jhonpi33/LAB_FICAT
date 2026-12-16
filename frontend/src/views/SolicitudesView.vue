<script setup>
import SelectorVista from '@/components/SelectorVista.vue'
import { useVistaRegistros } from '@/composables/useVistaRegistros'
const vistaRegistros = useVistaRegistros('solicitudes', 'tarjetas')
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
/**
 * /views/SolicitudesView.vue
 * Solicitudes de servicio, con estilo profesional SENA:
 *   - Resumen por estado en píldoras (clic = filtrar la tabla)
 *   - Tabla con cliente + tipo, prioridad (con aviso de atención inmediata),
 *     estado con chip de color y fecha
 * El tipo de cliente (interno/externo) lo deriva el backend (RF-003).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRefrescoVisible } from '@/composables/useRefrescoVisible'

import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import RecepcionDialog from '@/components/RecepcionDialog.vue'
import OfertaDialog from '@/components/OfertaDialog.vue'
import AccionesRegistro from '@/components/AccionesRegistro.vue'

import { get, post, put, patch, del } from '@/services/api.service'
import { useGeneralStore } from '@/store/General'
import { useNotificar } from '@/composables/useNotificar'
import { useConfirmar } from '@/composables/useConfirmar'
import { puedeRecibirMuestras } from '@/utils/recepcionSolicitud'
import { formatDate } from '@/utils/formatDate'
import { requerido, seleccionRequerida } from '@/utils/reglas'

const general = useGeneralStore()
const router = useRouter()
const route = useRoute()
const { notificarOk, notificarError } = useNotificar()
const { confirmar } = useConfirmar()

const recepcionAbierta = ref(false)
const ofertaAbierta = ref(false)
const ofertaSolicitud = ref(null)
const origenOferta = ref(null)
function abrirOferta(id = null, origen = null) {
  ofertaSolicitud.value = id
  origenOferta.value = origen
  ofertaAbierta.value = true
}
const recepcionSolicitud = ref(null)
function abrirRecepcion(id) {
  recepcionSolicitud.value = id
  recepcionAbierta.value = true
}

const PRIORIDADES = [
  { label: 'Baja', value: 'baja' },
  { label: 'Media', value: 'media' },
  { label: 'Alta', value: 'alta' },
]
const ESTADOS = [
  { label: 'Pendiente', value: 'pendiente', icono: 'schedule', detalle: 'Falta cotizar' },
  { label: 'Cotizada', value: 'cotizada', icono: 'request_quote', detalle: 'Oferta preparada' },
  { label: 'Aceptada', value: 'aceptada', icono: 'task_alt', detalle: 'Cliente aceptó' },
  { label: 'Pagada', value: 'pagada', icono: 'paid', detalle: 'Pago confirmado' },
  { label: 'Rechazada', value: 'rechazada', icono: 'cancel', detalle: 'No continúa' },
]

const TIPO_LABEL = { interno: 'Interno', externo: 'Externo' }

// Qué toca hacer ahora con cada solicitud, para que el flujo
// cliente → oferta → pago → muestra se lea sin tener que adivinarlo.
function siguientePaso(solicitud) {
  switch (solicitud.estado) {
    case 'pendiente': return 'Prepara la oferta y envíala al cliente.'
    case 'cotizada': return 'Espera la firma del cliente o regístrala de forma presencial.'
    case 'aceptada': return solicitud.requiere_pago ? 'Registra y confirma el pago del cupón.' : 'Ya puedes recibir la muestra en el laboratorio.'
    case 'pagada': return 'Pago confirmado: recibe la muestra en el laboratorio.'
    default: return ''
  }
}
const estadoMeta = estado => ESTADOS.find(item => item.value === estado) || { label: estado, icono: 'help_outline', detalle: 'Estado actual' }

const solicitudes = ref([])
const clientes = ref([])
const cargando = ref(false)
const error = ref(null)

// Filtro por estado ('todas' o un valor de ESTADOS).
const filtroEstado = ref('todas')
const busqueda = ref('')
const pagina = ref(1)
const porPagina = 8
const filtroCliente = ref('')

const opcionesCliente = computed(() => clientes.value
  .filter(c => c._id === formulario.value.cliente_id || [c.nombre, c.numero_documento, c.email].some(valor => String(valor || '').toLowerCase().includes(filtroCliente.value.toLowerCase())))
  .map(c => ({ label: `${c.nombre} · ${c.numero_documento}`, value: c._id })))
function filtrarClientes(valor, update) { update(() => { filtroCliente.value = valor.trim() }) }

const conteoPorEstado = computed(() => {
  const conteo = {}
  for (const e of ESTADOS) conteo[e.value] = solicitudes.value.filter((s) => s.estado === e.value).length
  return conteo
})

const solicitudesFiltradas = computed(() => solicitudes.value.filter(s => {
  if (filtroEstado.value !== 'todas' && s.estado !== filtroEstado.value) return false
  const termino = (busqueda.value || '').trim().toLocaleLowerCase('es-CO')
  return !termino || [s.cliente_id?.nombre, s.cliente_id?.numero_documento, s.descripcion, estadoMeta(s.estado).label]
    .some(valor => String(valor || '').toLocaleLowerCase('es-CO').includes(termino))
}))
const paginas = computed(() => Math.max(1, Math.ceil(solicitudesFiltradas.value.length / porPagina)))
const solicitudesPagina = computed(() => solicitudesFiltradas.value.slice((pagina.value - 1) * porPagina, pagina.value * porPagina))
watch([filtroEstado, busqueda], () => { pagina.value = 1 })
function cotizarSolicitud(solicitud) {
  const cliente = clientes.value.find(item => item._id === solicitud.cliente_id?._id)
  if (!cliente) return notificarError('El cliente de esta solicitud no está disponible.')
  abrirOferta(null, { _id: solicitud._id, descripcion: solicitud.descripcion, cliente })
}

function accionPrincipalSolicitud(solicitud) {
  if (auth.puedeEditar && puedeRecibirMuestras(solicitud)) return { id: 'muestra', icono: 'science', label: 'Registrar muestra' }
  if (auth.puedeEditar && solicitud.estado === 'aceptada' && solicitud.requiere_pago && solicitud.cotizacionId)
    return { id: 'pago', icono: 'payments', label: 'Gestionar pago' }
  if (solicitud.tieneOferta) return { id: 'oferta', icono: 'description', label: 'Ver oferta' }
  if (solicitud.cotizacionId) return { id: 'cotizacion', icono: 'request_quote', label: 'Ver cotización' }
  if (auth.puedeEditar && solicitud.estado === 'pendiente') return { id: 'cotizar', icono: 'request_quote', label: 'Cotizar' }
  return null
}
function opcionesSolicitud(solicitud) {
  const opciones = []
  if (solicitud.tieneOferta && ['muestra', 'pago'].includes(accionPrincipalSolicitud(solicitud)?.id)) opciones.push({ id: 'oferta', icono: 'description', label: 'Ver oferta PDF' })
  if (['aceptada', 'pagada'].includes(solicitud.estado)) opciones.push({ id: 'recepcion', icono: 'description', label: 'Documento de recepción' })
  if (solicitud.estado === 'pendiente' && !solicitud.cotizacionId) opciones.push({ id: 'editar', icono: 'edit', label: 'Editar solicitud' })
  if (auth.puedeEditar && !solicitud.tieneOferta && !solicitud.cotizacionId && solicitud.estado === 'pendiente')
    opciones.push({ id: 'estado', icono: 'swap_horiz', label: 'Rechazar solicitud' })
  if (!solicitud.tieneOferta && !solicitud.cotizacionId && !solicitud.tieneMuestra && auth.esAdmin) opciones.push({ id: 'eliminar', icono: 'delete_outline', label: 'Eliminar solicitud', peligro: true })
  return opciones
}
async function eliminarSolicitud(solicitud) {
  const ok = await confirmar({ titulo: 'Eliminar solicitud', mensaje: `La solicitud de ${solicitud.cliente_id?.nombre || 'este cliente'} se ocultará del sistema.`, textoOk: 'Eliminar', color: 'negative' })
  if (!ok) return
  try {
    await del(`/solicitudes/${solicitud._id}`)
    notificarOk('Solicitud eliminada correctamente')
    await cargar()
  } catch (e) { notificarError(e) }
}
function ejecutarAccionSolicitud(solicitud, accion) {
  if (accion === 'cotizar') cotizarSolicitud(solicitud)
  if (accion === 'cotizacion') router.push({ name: 'cotizaciones' })
  if (accion === 'pago') router.push({ name: 'pagos', query: { cotizacion: solicitud.cotizacionId } })
  if (accion === 'oferta') abrirOferta(solicitud._id)
  if (accion === 'muestra') router.push({ name: 'muestras', query: { solicitud: solicitud._id } })
  if (accion === 'recepcion') abrirRecepcion(solicitud._id)
  if (accion === 'editar') abrirEdicion(solicitud)
  if (accion === 'estado') abrirCambioEstado(solicitud)
  if (accion === 'eliminar') eliminarSolicitud(solicitud)
}

const cargar = async () => {
  cargando.value = true
  error.value = null
  try {
    const [lista, listaClientes] = await Promise.all([get('/solicitudes'), get('/clientes')])
    solicitudes.value = lista
    clientes.value = listaClientes
    general.marcarSincronizacion()
  } catch (e) {
    error.value = e.mensaje
    notificarError(e)
  } finally {
    cargando.value = false
  }
}

onMounted(async () => {
  await cargar()
  const origen=solicitudes.value.find(s=>s._id===route.query.cotizar && s.estado==='pendiente')
  if(origen && auth.puedeEditar) cotizarSolicitud(origen)
})
useRefrescoVisible(async vigente => {
  if (cargando.value) return
  const lista = await get('/solicitudes')
  if (vigente()) solicitudes.value = lista
})

// --- Formulario --------------------------------------------------------------
const dialogo = ref(false)
const guardando = ref(false)
const solicitudEditando = ref(null)
const formularioRef = ref(null)
const avisarValidacion = campo => notificarError(`Completa o corrige ${campo?.$props?.label || 'el campo marcado'}.`)

const formularioVacio = () => ({
  cliente_id: null,
  descripcion: '',
  prioridad: 'media',
  atencion_inmediata: false,
  motivo_atencion_inmediata: '',
})
const formulario = ref(formularioVacio())

const esEdicion = computed(() => solicitudEditando.value !== null)

const abrirCreacion = () => {
  solicitudEditando.value = null
  filtroCliente.value = ''
  formulario.value = formularioVacio()
  dialogo.value = true
}

const abrirEdicion = (solicitud) => {
  solicitudEditando.value = solicitud
  formulario.value = {
    cliente_id: solicitud.cliente_id?._id || null,
    descripcion: solicitud.descripcion,
    prioridad: solicitud.prioridad,
    atencion_inmediata: solicitud.atencion_inmediata,
    motivo_atencion_inmediata: solicitud.motivo_atencion_inmediata || '',
  }
  dialogo.value = true
}

const guardar = async () => {
  guardando.value = true
  try {
    const datos = {
      descripcion: formulario.value.descripcion.trim(),
      prioridad: formulario.value.prioridad,
      atencion_inmediata: formulario.value.atencion_inmediata,
      motivo_atencion_inmediata: formulario.value.motivo_atencion_inmediata.trim(),
    }

    const respuesta = esEdicion.value
      ? await put(`/solicitudes/${solicitudEditando.value._id}`, datos)
      : await post('/solicitudes', { ...datos, cliente_id: formulario.value.cliente_id })

    notificarOk(respuesta.mensaje)
    dialogo.value = false
    await cargar()
  } catch (e) {
    notificarError(e)
  } finally {
    guardando.value = false
  }
}

// --- Cambio de estado --------------------------------------------------------
const dialogoEstado = ref(false)
const cambiandoEstado = ref(false)
const solicitudParaEstado = ref(null)
const estadoNuevo = ref('pendiente')

const abrirCambioEstado = (solicitud) => {
  solicitudParaEstado.value = solicitud
  estadoNuevo.value = 'rechazada'
  dialogoEstado.value = true
}

const guardarEstado = async () => {
  cambiandoEstado.value = true
  try {
    const respuesta = await patch(`/solicitudes/${solicitudParaEstado.value._id}/estado`, { estado: estadoNuevo.value })
    notificarOk(respuesta.mensaje)
    dialogoEstado.value = false
    await cargar()
  } catch (e) {
    notificarError(e)
  } finally {
    cambiandoEstado.value = false
  }
}

const prioridadLabel = (p) => PRIORIDADES.find((x) => x.value === p)?.label || p
</script>

<template>
  <q-page>
    <div class="contenedor-app" data-tour="vista-solicitudes">
      <EncabezadoPagina
        titulo="Solicitudes"
        subtitulo="Solicitudes de servicio de análisis"
        icono="assignment"
      >
        <template #acciones>
          <q-btn v-if="auth.puedeEditar" unelevated no-caps color="primary" icon="add" label="Solicitud y cotización" @click="abrirOferta()" />
          <q-btn v-if="auth.puedeEditar" flat no-caps color="primary" label="Solicitud simple" @click="abrirCreacion" />
        </template>
      </EncabezadoPagina>

      <q-banner v-if="error" dense class="bg-red-1 text-negative q-mb-md rounded-borders">
        <template #avatar><q-icon name="error_outline" /></template>
        {{ error }}
        <template #action><q-btn flat dense no-caps label="Reintentar" @click="cargar" /></template>
      </q-banner>

      <section class="resumen-estados" aria-label="Filtrar solicitudes por estado">
        <button type="button" class="estado-resumen estado-resumen--todas" :class="{ 'estado-resumen--activo': filtroEstado === 'todas' }"
          :aria-pressed="filtroEstado === 'todas'" @click="filtroEstado = 'todas'">
          <q-icon name="folder_open" size="23px" />
          <span class="estado-resumen__contenido"><strong>Todas</strong><small>Todos los registros</small></span>
          <b>{{ solicitudes.length }}</b>
        </button>
        <button v-for="estado in ESTADOS" :key="estado.value" type="button" class="estado-resumen"
          :class="[`estado-resumen--${estado.value}`, { 'estado-resumen--activo': filtroEstado === estado.value }]"
          :aria-pressed="filtroEstado === estado.value" @click="filtroEstado = estado.value">
          <q-icon :name="estado.icono" size="23px" />
          <span class="estado-resumen__contenido"><strong>{{ estado.label }}</strong><small>{{ estado.detalle }}</small></span>
          <b>{{ conteoPorEstado[estado.value] || 0 }}</b>
        </button>
      </section>

      <section class="solicitudes-panel" aria-label="Listado de solicitudes">
        <div class="solicitudes-panel__barra">
          <SelectorVista v-model="vistaRegistros" />
          <div><h2>Registros</h2><p>{{ solicitudesFiltradas.length }} solicitud{{ solicitudesFiltradas.length === 1 ? '' : 'es' }} {{ filtroEstado === 'todas' ? 'en total' : estadoMeta(filtroEstado).label.toLowerCase() }}</p></div>
          <q-input v-model="busqueda" outlined dense clearable debounce="200" class="solicitudes-panel__buscar" placeholder="Buscar cliente, documento o análisis" aria-label="Buscar solicitudes">
            <template #prepend><q-icon name="search" color="primary" /></template>
          </q-input>
        </div>

        <div v-if="cargando" class="solicitudes-vacio"><q-spinner color="primary" size="32px" /><span>Cargando solicitudes...</span></div>
        <div v-else-if="!solicitudesFiltradas.length" class="solicitudes-vacio">
          <q-icon name="inbox" size="42px" color="primary" />
          <strong>{{ solicitudes.length ? 'No hay solicitudes con estos filtros' : 'Aún no hay solicitudes' }}</strong>
          <span>{{ solicitudes.length ? 'Prueba otro estado o cambia la búsqueda.' : 'Crea la primera solicitud para empezar.' }}</span>
        </div>
        <div v-else class="solicitudes-grid" :class="'coleccion--' + vistaRegistros">
          <article v-for="solicitud in solicitudesPagina" :key="solicitud._id" class="solicitud-card" :class="'solicitud-card--' + solicitud.estado">
            <div class="solicitud-card__cabecera">
              <div class="solicitud-card__cliente">
                <span class="solicitud-card__avatar"><q-icon name="person" size="22px" /></span>
                <div class="solicitud-card__identidad"><h3>{{ solicitud.cliente_id?.nombre || 'Cliente sin nombre' }}</h3>
                  <span>{{ solicitud.cliente_id?.numero_documento || 'Sin documento' }} · {{ TIPO_LABEL[solicitud.tipo_cliente] || solicitud.tipo_cliente }}</span></div>
              </div>
              <span class="estado-chip" :class="'estado-chip--' + solicitud.estado"><q-icon :name="estadoMeta(solicitud.estado).icono" size="16px" />{{ estadoMeta(solicitud.estado).label }}</span>
            </div>
            <p class="solicitud-card__descripcion">{{ solicitud.descripcion }}</p>
            <div class="solicitud-card__metadatos">
              <span><q-icon name="event" size="17px" /> Creada {{ formatDate(solicitud.fecha_creacion) }}</span>
              <span><q-icon name="flag" size="17px" /> Prioridad {{ prioridadLabel(solicitud.prioridad) }}</span>
              <span v-if="solicitud.atencion_inmediata" class="solicitud-card__urgente"><q-icon name="bolt" size="17px" /> Atención inmediata</span>
            </div>
            <p v-if="siguientePaso(solicitud)" class="solicitud-card__siguiente">
              <q-icon name="arrow_forward" size="16px" /><span><strong>Siguiente paso:</strong> {{ siguientePaso(solicitud) }}</span>
            </p>
            <div class="solicitud-card__acciones">
              <AccionesRegistro :principal="accionPrincipalSolicitud(solicitud)" :opciones="opcionesSolicitud(solicitud)"
                @accion="ejecutarAccionSolicitud(solicitud, $event)" />
            </div>
          </article>
        </div>
        <div v-if="paginas > 1" class="solicitudes-panel__paginacion"><span>Página {{ pagina }} de {{ paginas }}</span><q-pagination v-model="pagina" :max="paginas" color="primary" direction-links boundary-links /></div>
      </section>
    </div>

    <RecepcionDialog v-model="recepcionAbierta" :solicitud="recepcionSolicitud" />
    <OfertaDialog v-model="ofertaAbierta" :solicitud="ofertaSolicitud" :origen="origenOferta" @guardado="cargar" />

    <!-- Formulario crear/editar -->
    <q-dialog v-model="dialogo" persistent @show="formularioRef?.resetValidation()">
      <q-card class="dialog-card" style="width: 640px">
        <q-card-section class="bg-primary text-white row items-center no-wrap q-px-lg q-py-md">
          <q-icon :name="esEdicion ? 'edit' : 'add'" size="28px" class="q-mr-md" />
          <div>
            <div class="dialog-title">{{ esEdicion ? 'Editar solicitud' : 'Nueva solicitud' }}</div>
            <div class="text-caption text-green-2">Qué análisis se necesita</div>
          </div>
          <q-space />
          <q-btn v-close-popup flat round dense icon="close" color="white" />
        </q-card-section>

        <q-form ref="formularioRef" @submit="guardar" @validation-error="avisarValidacion">
          <q-card-section class="form-solicitud q-px-lg q-pt-lg q-pb-md">
            <q-select
              v-if="!esEdicion"
              v-model="formulario.cliente_id"
              outlined hide-bottom-space use-input input-debounce="100" :options="opcionesCliente" emit-value map-options
              label="Cliente *" hint="Busca por nombre, correo o número de documento" @filter="filtrarClientes"
              :rules="[seleccionRequerida('el cliente')]" lazy-rules
            >
              <template #prepend><q-icon name="groups" /></template>
            </q-select>

            <q-input
              v-model="formulario.descripcion"
              type="textarea" outlined hide-bottom-space label="Descripción del análisis *" rows="3"
              :rules="[requerido('La descripción')]" lazy-rules
            />

            <q-select
              v-model="formulario.prioridad"
              outlined hide-bottom-space :options="PRIORIDADES" emit-value map-options label="Prioridad *"
              :rules="[seleccionRequerida('la prioridad')]" lazy-rules
            />

            <q-toggle
              v-model="formulario.atencion_inmediata"
              label="Atención inmediata" color="primary" left-label
              class="form-solicitud__toggle"
            />

            <q-input
              v-if="formulario.atencion_inmediata"
              v-model="formulario.motivo_atencion_inmediata"
              type="textarea" outlined hide-bottom-space label="Motivo de la atención inmediata" rows="2"
            />
          </q-card-section>

          <q-card-actions align="right" class="q-px-md q-pb-md">
            <q-btn v-close-popup flat no-caps label="Cancelar" color="dark" class="btn-cancel" />
            <q-btn v-if="auth.puedeEditar"
              unelevated no-caps type="submit" color="primary" class="btn-ok"
              :label="esEdicion ? 'Guardar cambios' : 'Registrar solicitud'"
              :loading="guardando"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>

    <!-- Cambio de estado -->
    <q-dialog v-model="dialogoEstado" persistent>
      <q-card class="dialog-card">
        <q-card-section class="bg-primary text-white row items-center no-wrap q-px-lg q-py-md">
          <q-icon name="swap_horiz" size="28px" class="q-mr-md" />
          <div>
            <div class="dialog-title">Cambiar estado</div>
            <div class="text-caption text-green-2">{{ solicitudParaEstado?.descripcion }}</div>
          </div>
          <q-space />
          <q-btn v-close-popup flat round dense icon="close" color="white" />
        </q-card-section>

        <q-card-section class="q-gutter-md">
          <q-select v-model="estadoNuevo" outlined dense :options="[{label:'Rechazada',value:'rechazada'}]" emit-value map-options label="Estado *" />
        </q-card-section>

        <q-card-actions align="right" class="q-px-md q-pb-md">
          <q-btn v-close-popup flat no-caps label="Cancelar" color="dark" class="btn-cancel" />
          <q-btn v-if="auth.puedeEditar" unelevated no-caps color="primary" label="Guardar estado" :loading="cambiandoEstado" @click="guardarEstado" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<style scoped lang="scss">
// Formulario del diálogo: columna con separación uniforme entre campos
// (sin q-gutter, que sumaba márgenes al espacio reservado de cada campo).
.form-solicitud {
  display: flex;
  flex-direction: column;
  gap: 16px;

  // Campos y toggle ocupan todo el ancho, sin márgenes propios
  > * {
    width: 100%;
    margin: 0 !important;
  }

  // Etiqueta e interruptor juntos (sin estirarse a todo el ancho del formulario)
  &__toggle {
    width: fit-content;
    align-self: flex-start;
    padding: 0 4px;

    :deep(.q-toggle__label) {
      padding-right: 12px;
    }
  }
}

.resumen-estados { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 22px; }
.estado-resumen {
  --estado: #476351;
  --fondo: #f3f7f3;
  display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 78px;
  padding: 13px 15px; text-align: left; font: inherit; cursor: pointer;
  color: var(--estado); background: var(--fondo); border: 1px solid color-mix(in srgb, var(--estado) 25%, white);
  border-radius: 14px; box-shadow: 0 3px 12px rgb(22 59 31 / 4%);
  transition: transform .2s, box-shadow .2s, border-color .2s;
  &:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgb(22 59 31 / 10%); }
  &:focus-visible { outline: 3px solid var(--estado); outline-offset: 2px; }
  &--activo { border-width: 2px; border-color: var(--estado); box-shadow: 0 7px 20px rgb(22 59 31 / 12%); }
  &--pendiente { --estado: #9a6200; --fondo: #fff7e6; }
  &--cotizada { --estado: #155c9c; --fondo: #edf6ff; }
  &--aceptada { --estado: #6952a0; --fondo: #f4f0fc; }
  &--pagada { --estado: #216b36; --fondo: #eaf6ec; }
  &--rechazada { --estado: #a93f43; --fondo: #fff0f0; }
  &__contenido { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 2px; }
  strong { font-size: 14px; line-height: 1.2; }
  small { font-size: 12px; color: #657368; line-height: 1.25; }
  b { display: grid; place-items: center; min-width: 31px; height: 31px; padding: 0 7px; border-radius: 9px; background: white; font-size: 16px; font-variant-numeric: tabular-nums; }
}
.solicitudes-panel { min-width: 0; border: 1px solid #dbe9dc; border-radius: 16px; background: #fff; box-shadow: 0 9px 26px rgb(24 67 34 / 5%); overflow: hidden; }
.solicitudes-panel__barra { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px 24px; padding: 18px 20px; border-bottom: 1px solid #e4eee5; }
.solicitudes-panel__barra h2 { margin: 0; color: #194e2a; font-size: 18px; line-height: 1.25; font-weight: 750; }
.solicitudes-panel__barra p { margin: 3px 0 0; color: #617367; font-size: 13px; }
.solicitudes-panel__buscar { width: min(100%, 390px); }
.solicitudes-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; padding: 20px; }
.solicitud-card { min-width: 0; display: flex; flex-direction: column; padding: 18px; border: 1px solid #dce9de; border-left: 4px solid #a9bbb0; border-radius: 13px; background: #fff; box-shadow: 0 3px 12px rgb(18 63 31 / 4%); }
.solicitud-card--pendiente { border-left-color: #c98b1b; }
.solicitud-card--cotizada { border-left-color: #2570aa; }
.solicitud-card--aceptada { border-left-color: #7965b0; }
.solicitud-card--pagada { border-left-color: #348a4a; }
.solicitud-card--rechazada { border-left-color: #bf5b5e; }
.solicitud-card__cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.solicitud-card__cliente { display: flex; align-items: center; gap: 10px; min-width: 0; }
.solicitud-card__avatar { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; flex: none; color: #286d39; background: #eaf5ec; }
.solicitud-card__identidad { min-width: 0; }
.solicitud-card__identidad h3 { margin: 0; color: #1a3121; font-size: 15px; line-height: 1.3; font-weight: 700; overflow-wrap: anywhere; }
.solicitud-card__identidad span { display: block; margin-top: 3px; color: #64736a; font-size: 12px; overflow-wrap: anywhere; }
.estado-chip { display: inline-flex; align-items: center; gap: 5px; flex: none; padding: 5px 8px; border-radius: 8px; font-size: 12px; font-weight: 700; }
.estado-chip--pendiente { color: #8a5c00; background: #fff1d4; }
.estado-chip--cotizada { color: #155c9c; background: #e6f2ff; }
.estado-chip--aceptada { color: #624890; background: #eee8fa; }
.estado-chip--pagada { color: #216b36; background: #e4f4e7; }
.estado-chip--rechazada { color: #9e383e; background: #fde9e9; }
.solicitud-card__descripcion { flex: 1; margin: 18px 0; color: #304639; font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; }
.solicitud-card__metadatos { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 18px; padding: 12px 0; border-top: 1px solid #edf2ed; color: #607166; font-size: 12px; }
.solicitud-card__metadatos span { display: inline-flex; align-items: center; gap: 4px; }
.solicitud-card__urgente { color: #a55700; font-weight: 700; }
.solicitud-card__acciones { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding-top: 13px; border-top: 1px solid #edf2ed; }
.solicitud-card__acciones :deep(.acciones-registro) { width: 100%; justify-content: flex-end; }
.solicitud-card__acciones :deep(.acciones-registro__principal) { margin-right: auto; }
.solicitudes-vacio { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; min-height: 230px; padding: 30px; text-align: center; color: #5e7062; }
.solicitudes-vacio strong { color: #245d35; }
.solicitudes-panel__paginacion { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 12px; padding: 12px 20px; border-top: 1px solid #e4eee5; color: #607166; font-size: 13px; }
@media (max-width: 1100px) { .solicitudes-grid { grid-template-columns: 1fr; } }
@media (max-width: 850px) { .resumen-estados { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  .resumen-estados { gap: 8px; }
  .estado-resumen { min-height: 72px; padding: 10px; gap: 7px; }
  .estado-resumen > .q-icon { display: none; }
  .estado-resumen b { min-width: 26px; height: 27px; font-size: 13px; }
  .estado-resumen small { font-size: 11px; }
  .solicitudes-grid { padding: 12px; gap: 12px; }
  .solicitud-card { padding: 14px; }
  .solicitud-card__cabecera { flex-wrap: wrap; }
}
</style>

<style scoped>
.solicitudes-grid.coleccion--lista { display:flex; flex-direction:column; gap:0; }
.coleccion--lista .solicitud-card { border-radius:0; border-width:0 0 1px; padding:16px 20px; display:grid; grid-template-columns:minmax(230px,1.2fr) minmax(180px,1fr) auto; align-items:center; gap:12px 20px; }
.coleccion--lista .solicitud-card__acciones { border:0; padding:0; grid-column:3; grid-row:1 / span 3; }
.coleccion--lista .solicitud-card p { margin:0; }
@media(max-width:900px) { .coleccion--lista .solicitud-card { grid-template-columns:1fr; } .coleccion--lista .solicitud-card__acciones { grid-column:auto; grid-row:auto; } }
.solicitud-card__siguiente {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: #f1f8f2;
  color: #24563a;
  font-size: 13px;
  line-height: 1.4;
}
.solicitud-card__siguiente .q-icon { margin-top: 1px; flex-shrink: 0; }
</style>
