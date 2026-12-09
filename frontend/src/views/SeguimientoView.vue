<script setup>
/**
 * /views/SeguimientoView.vue
 * Consulta PÚBLICA de muestras (sin cuenta). El cliente escribe el código que
 * recibió al entregar la muestra y ve su estado, novedades, resultados,
 * facturación y, si el laboratorio lo solicita, responde una incidencia.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AsistenteFlotante from '@/components/Asistente/AsistenteFlotante.vue'
import { useAsistenteStore } from '@/store/Asistente'
import StatusBadge from '@/components/StatusBadge.vue'
import { obtenerMuestraPublica, responderIncidencia } from '@/services/seguimiento'
import { formatDate } from '@/utils/formatDate'
import { descargarPdf } from '@/services/pdf.service'
import { useNotificar } from '@/composables/useNotificar'
import logo from '@/assets/logo-labficat.png'

const asistente = useAsistenteStore()
asistente.configurar({}, { publico: true })
const route = useRoute()
const router = useRouter()
const { notificarError } = useNotificar()

const code = ref(route.params.codigo || '')
const muestra = ref(null)
const error = ref('')
const errorFormato = ref(false)
const cargando = ref(false)
const respuesta = ref('')
const enviado = ref(false)
const codigoConsultado = ref('')
const descargando = ref(false)
const enlacePrivado = computed(() => /^[A-F0-9]{32}$/.test(codigoConsultado.value))

const codigoNormalizado = computed(() => code.value.trim().toUpperCase())
const etapas = ['Ingresada', 'En proceso', 'En análisis', 'Resultados validados', 'Informe disponible']
const indiceEtapa = computed(() => {
  const idx = etapas.findIndex((e) => e.toLowerCase() === muestra.value?.status.toLowerCase())
  return idx >= 0 ? idx : 2
})
const incidenciaAbierta = computed(() => muestra.value?.incidentes?.find((i) => i.status === 'Abierta'))

watch([muestra, incidenciaAbierta, error, enviado], () => {
  asistente.contexto = {
    consultada: !!muestra.value,
    informeDisponible: !!muestra.value?.informeDisponible,
    informeDescargable: !!muestra.value?.informeDescargable,
    incidenciaAbierta: !!incidenciaAbierta.value && !enviado.value,
  }
}, { immediate: true })

async function buscar() {
  if (!/^(?:\d{4}-\d{4}|[A-F0-9]{32})$/.test(codigoNormalizado.value)) {
    error.value = 'Escribe el código de la muestra o el código de seguimiento de tu correo.'
    errorFormato.value = true
    muestra.value = null
    return
  }

  cargando.value = true
  error.value = ''
  errorFormato.value = false
  enviado.value = false
  router.replace(`/seguimiento/${codigoNormalizado.value}`)

  try {
    const codigo = codigoNormalizado.value
    muestra.value = await obtenerMuestraPublica(codigo)
    codigoConsultado.value = codigo
  } catch (causa) {
    muestra.value = null
    error.value = causa.mensaje
  } finally {
    cargando.value = false
  }
}

async function descargarInforme() {
  descargando.value = true
  try {
    await descargarPdf('/publico/muestras/' + codigoConsultado.value + '/informe', 'Informe-' + muestra.value.code + '.pdf')
  } catch {
    notificarError('No se pudo descargar el informe. Actualiza la consulta y vuelve a intentarlo.')
  } finally {
    descargando.value = false
  }
}

async function enviarRespuesta() {
  if (!respuesta.value.trim()) return

  enviado.value = false
  try {
    await responderIncidencia(incidenciaAbierta.value.id, respuesta.value.trim())
    enviado.value = true
  } catch (causa) {
    error.value = causa.mensaje
  }
}

watch(
  () => route.params.codigo,
  (valor) => {
    if (valor && valor !== code.value) {
      code.value = valor
      buscar()
    }
  },
)

onMounted(() => {
  if (route.params.codigo) buscar()
})
</script>

<template>
  <main class="public-page">
    <div class="row justify-between items-center">
      <router-link to="/login" class="row items-center no-wrap q-gutter-sm text-decoration-none text-black">
        <img :src="logo" alt="Logo" width="38" height="38" />
        <span>
          <strong>Laboratorio SENA</strong><br />
          <small class="muted">Consulta de muestras</small>
        </span>
      </router-link>
    </div>

    <div class="public-container">
      <section v-aparecer class="superficie-bandeja panel q-mb-lg">
        <div class="etiqueta-bandeja">Consulta sin cuenta</div>
        <h1 class="q-mt-sm q-mb-sm">Sigue el estado de tu muestra</h1>
        <p class="muted">Escribe el código que recibiste al entregar tu muestra.</p>

        <form data-tour="consulta-codigo" class="consulta-barra barra-bandeja" @submit.prevent="buscar">
          <div class="col">
            <q-input
              v-model="code"
              autofocus
              outlined
              label="Código de seguimiento"
              placeholder="0042-2026"
              maxlength="32"
              hide-bottom-space
              input-class="mono"
              :error="errorFormato"
              :error-message="errorFormato ? error : ''"
            />
          </div>
          <div class="col-auto">
            <q-btn type="submit" unelevated no-caps color="white" text-color="green-10" icon="search" label="Consultar" />
          </div>
        </form>
      </section>

      <div v-if="cargando" class="q-card tarjeta superficie-bandeja panel" aria-live="polite">
        <q-skeleton type="text" width="35%" />
        <q-skeleton type="rect" height="86px" class="q-mt-md" />
        <p class="muted q-mb-none">Buscando tu muestra…</p>
      </div>

      <q-banner
        v-else-if="error && !muestra && !errorFormato"
        class="status-danger q-mb-lg"
        rounded
        role="alert"
        aria-live="assertive"
      >
        <template #avatar><q-icon name="error_outline" /></template>
        {{ error }}
      </q-banner>

      <template v-if="muestra">
        <section data-tour="consulta-estado" v-aparecer class="q-card tarjeta superficie-bandeja panel q-mb-lg">
          <div class="row justify-between items-start q-gutter-md">
            <div>
              <div class="muted text-caption">Código de seguimiento</div>
              <div class="mono text-h5 q-mt-xs">{{ muestra.code }}</div>
              <div class="text-body1 q-mt-sm">{{ muestra.food }}</div>
            </div>
            <StatusBadge :status="muestra.status" />
          </div>

          <div class="row items-center q-gutter-sm q-mt-xl" aria-label="Etapa actual">
            <template v-for="(etapa, index) in etapas.slice(0, 3)" :key="etapa">
              <span class="step-dot" :class="{ active: index <= indiceEtapa }" />
              <span class="text-caption" :class="{ 'text-weight-bold': index === indiceEtapa }">{{ etapa }}</span>
              <q-separator v-if="index < 2" class="col" />
            </template>
          </div>

          <q-banner v-if="muestra.isDelayed" class="status-warning q-mt-lg" rounded>
            <template #avatar><q-icon name="schedule" /></template>
            Tu proceso presenta una demora. Nueva fecha estimada: {{ formatDate(muestra.dueDate) }}.
          </q-banner>
        </section>

        <div class="row q-col-gutter-lg">
          <div class="col-12 col-md-7">
            <section class="q-card tarjeta superficie-bandeja panel q-mb-lg">
              <h2 class="panel-title">Novedades de tu muestra</h2>
              <div v-if="muestra.publicEvents.length" class="timeline">
                <article v-for="evento in muestra.publicEvents" :key="evento.at + evento.title" class="timeline-event">
                  <time>{{ new Date(evento.at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) }}</time>
                  <p><strong>{{ evento.title }}</strong></p>
                  <p class="muted">{{ evento.description }}</p>
                </article>
              </div>
              <div v-else class="empty-state">Aún no hay novedades para mostrar.</div>
            </section>

            <section data-tour="consulta-informe" class="q-card tarjeta superficie-bandeja panel">
              <h2 class="panel-title">Resultados e informe</h2>
              <p class="muted">Cuando los resultados estén validados, podrás consultar aquí su disponibilidad.</p>
              <StatusBadge :status="muestra.resultStatus === 'Validado' ? 'Resultados disponibles' : 'En preparación'" />
              <template v-if="muestra.informeDisponible">
                <q-banner class="status-success q-mt-md" rounded>
                  <template #avatar><q-icon name="description" /></template>
                  El laboratorio ha publicado tu informe.
                  <div v-if="!enlacePrivado">Abre el enlace de seguimiento que recibiste por correo para descargarlo.</div>
                </q-banner>
                <q-btn v-if="muestra.informeDescargable" class="q-mt-md" unelevated no-caps color="primary"
                  icon="download" label="Descargar informe PDF" :loading="descargando" @click="descargarInforme" />
                <q-btn v-else-if="enlacePrivado" class="q-mt-md" unelevated no-caps color="primary" icon="rate_review"
                  label="Responder encuesta para descargar" :to="{ name: 'encuesta', params: { codigo: codigoConsultado } }" />
              </template>
            </section>
          </div>

          <div class="col-12 col-md-5">
            <section class="q-card tarjeta superficie-bandeja panel q-mb-lg">
              <h2 class="panel-title">Facturación</h2>
              <p class="muted">Información de facturación compartida por el laboratorio.</p>
              <StatusBadge :status="muestra.invoiceStatus === 'Generada' ? 'Factura generada' : 'Factura pendiente'" />
            </section>

            <section data-tour="consulta-incidencia" v-if="incidenciaAbierta" class="q-card tarjeta superficie-bandeja panel">
              <h2 class="panel-title">Necesitamos información</h2>
              <p>{{ incidenciaAbierta.text }}</p>
              <q-banner v-if="enviado" class="status-success q-mb-md" rounded aria-live="polite">
                Tu respuesta quedó registrada. Gracias.
              </q-banner>
              <q-banner v-if="error" class="status-danger q-mb-md" rounded aria-live="polite">
                {{ error }}
              </q-banner>
              <q-input v-model="respuesta" type="textarea" outlined label="Tu respuesta" rows="3" :disable="enviado" />
              <q-btn class="btn-primary full-width q-mt-md" label="Enviar respuesta" icon="send" :disable="!respuesta.trim() || enviado" @click="enviarRespuesta" />
            </section>
          </div>
        </div>
      </template>

      <p class="text-caption muted q-mt-xl">La consulta muestra únicamente información autorizada para compartir.</p>
    </div>
    <AsistenteFlotante />
  </main>
</template>

<style scoped>
.consulta-barra {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start;
  gap: 12px; padding: 16px; margin-top: 20px; border-radius: 12px;
}
.consulta-barra .q-btn { min-height: 56px; border-radius: 10px; font-weight: 700; }
.consulta-barra :deep(.q-field__bottom) { color: white; }
@media (max-width: 600px) {
  .consulta-barra { grid-template-columns: 1fr; }
  .consulta-barra .q-btn { min-height: 44px; }
}
</style>
