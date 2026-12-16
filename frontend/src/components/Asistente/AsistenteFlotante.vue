<script setup>
import { computed, onBeforeUnmount, nextTick, ref, watch } from 'vue'
import { post } from '@/services/api.service'
import { responder } from '@/utils/asistente/motorRespuestas'
import { useRoute } from 'vue-router'

import { useAsistente } from '@/composables/useAsistente'
import AvatarAsistente from './AvatarAsistente.vue'
import BurbujaMensaje from './BurbujaMensaje.vue'

const { asistente, ejecutarAccion, mostrarPaso } = useAsistente()

const route = useRoute()
const ayudaActual = computed(() => !asistente.publico && route.meta.titulo ? `¿Cómo uso ${route.meta.titulo}?` : '')
const texto = ref('')
const inputRef = ref(null)
const fabRef = ref(null)
const scrollRef = ref(null)

function irAlFinal() {
  nextTick(() => {
    const area = scrollRef.value
    if (area) area.scrollTop = area.scrollHeight
  })
}

watch(
  () => asistente.chatAbierto,
  async (abierto) => {
    if (!abierto) return
    await nextTick()
    inputRef.value?.focus?.()
    irAlFinal()
  },
)

watch(() => asistente.mensajes.at(-1)?.id, irAlFinal)
watch(() => asistente.pasoGuia, () => { asistente.aviso = '' })

const pensando = ref(false)
const parcial = ref('')
let turno = 0
function cancelar() { turno++; pensando.value = false; parcial.value = '' }
onBeforeUnmount(cancelar)
watch(() => asistente.identidad, cancelar, { flush: 'sync' })
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms))
async function preguntar(pregunta) {
  if (pensando.value || parcial.value) return
  const actual = ++turno
  asistente.preguntar(pregunta)
  const mensaje = asistente.mensajes.at(-1)
  if (mensaje?.autor !== 'bot') return
  const respuesta = asistente.mensajes.pop()
  pensando.value = true
  irAlFinal()
  try {
    if (!respuesta.guia && !respuesta.accion && !asistente.guiaActiva) {
      const datos = await post('/micro/' + (asistente.publico ? 'consulta' : 'interno'), { pregunta }, { timeout: 35000 })
      if (actual !== turno) return
      if (datos?.tema) Object.assign(respuesta, responder(datos.tema, asistente.rol, {...asistente.contexto, publico:asistente.publico}))
    }
  } catch { /* La guía local sigue disponible. */ }
  await pausa(320)
  if (actual !== turno) return
  pensando.value = false
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const palabra of respuesta.texto.match(/\S+\s*/g) || []) {
      if (actual !== turno) return
      parcial.value += palabra
      irAlFinal()
      await pausa(23)
    }
  }
  if (actual !== turno) return
  parcial.value = ''
  asistente.mensajes.push(respuesta)
}
const sugerir = preguntar
function enviar() {
  const pregunta = texto.value.trim()
  if (!pregunta || pensando.value || parcial.value) return
  preguntar(pregunta)
  texto.value = ''
  irAlFinal()
}

async function minimizar() {
  asistente.cerrarChat()
  await nextTick()
  fabRef.value?.$el?.focus?.({ preventScroll: true })
}

function limpiar() {
  cancelar()
  asistente.limpiarChat()
  irAlFinal()
}
</script>

<template>
  <Teleport to="body">
  <!-- Botón flotante (abajo a la derecha, como el chat de soporte de Loggro) -->
  <q-btn
    v-if="!asistente.chatAbierto && !asistente.tourActivo && !asistente.mostrarBienvenida && !asistente.formulariosAbiertos"
    ref="fabRef"
    class="asistente-fab"
    no-caps
    unelevated
    aria-label="Abrir Micro, asistente del laboratorio"
    aria-controls="micro-chat"
    :aria-expanded="asistente.chatAbierto"
    @click="asistente.abrirChat()"
  >
    <AvatarAsistente :tamaño="46" />
    <span class="micro-fab-texto" :class="{ 'micro-fab-texto--fijo': asistente.guiaActiva }"><strong>{{ asistente.guiaActiva ? 'Continuar guía' : 'Soy Micro' }}</strong><small>{{ asistente.guiaActiva ? `Paso ${asistente.pasoGuia + 1} de ${asistente.guiaActiva.pasos.length}` : '¿Te acompaño?' }}</small></span>
    <q-tooltip self="top middle">Tu compañero de laboratorio</q-tooltip>
  </q-btn>

  <!-- Panel de chat -->
  <section
    v-if="asistente.chatAbierto && !asistente.tourActivo && !asistente.mostrarBienvenida && !asistente.formulariosAbiertos"
    id="micro-chat"
    class="asistente-panel"
    tabindex="-1"
    aria-label="Chat del asistente LAB_FICAT"
    @keydown.esc="minimizar"
  >
    <header class="asistente-panel__cabecera">
      <AvatarAsistente :tamaño="52" class="avatar-cabecera" />
      <div class="asistente-panel__titulos">
        <strong>Micro <span class="micro-en-linea" aria-hidden="true">●</span></strong>
        <small>{{ asistente.publico ? 'Te acompaño en tu consulta' : 'Tu compañero de laboratorio' }}</small>
      </div>
      <q-btn
        flat
        dense
        round
        icon="remove"
        color="white"
        aria-label="Minimizar chat"
        @click="minimizar"
      />
    </header>

    <div v-if="asistente.aviso" class="micro-aviso" role="status">{{ asistente.aviso }}</div>
    <div ref="scrollRef" class="asistente-panel__mensajes" aria-live="polite" role="log" aria-label="Conversación con Micro">
      <p class="micro-privacidad">Guías de LAB FICAT · Tú decides cada acción</p>
      <BurbujaMensaje
        v-for="mensaje in asistente.mensajes"
        :key="mensaje.id"
        :mensaje="mensaje"
        @accion="ejecutarAccion"
        @sugerir="sugerir"
      />
      <div v-if="pensando" role="status" class="micro-pensando"><AvatarAsistente :tamaño="44" /><span>Micro está pensando</span><q-spinner-dots size="24px" /></div>
      <div v-if="parcial" aria-hidden="true" class="micro-parcial">{{ parcial }}</div>
    </div>

    <section v-if="asistente.guiaActiva" class="micro-guia" aria-label="Guía en curso" aria-live="polite">
      <div class="micro-guia__barra"><span>{{ asistente.guiaActiva.titulo }}</span><q-btn flat dense round icon="close" size="sm" aria-label="Cerrar guía" @click="asistente.cerrarGuia()" /></div>
      <q-linear-progress :value="(asistente.pasoGuia + 1) / asistente.guiaActiva.pasos.length" color="primary" rounded />
      <small>Paso {{ asistente.pasoGuia + 1 }} de {{ asistente.guiaActiva.pasos.length }}</small>
      <strong>{{ asistente.pasoAcompanamiento.titulo }}</strong>
      <p>{{ asistente.pasoAcompanamiento.texto }}</p>
      <div class="micro-guia__botones">
        <q-btn v-if="asistente.pasoGuia" flat dense no-caps label="Anterior" @click="asistente.retrocederGuia()" />
        <q-btn v-if="asistente.pasoAcompanamiento.ancla || asistente.pasoAcompanamiento.ruta" flat dense no-caps label="Mostrar" @click="mostrarPaso" />
        <q-btn unelevated dense no-caps color="primary" :label="asistente.pasoGuia === asistente.guiaActiva.pasos.length - 1 ? 'Terminar guía' : 'Ya lo hice'" @click="asistente.avanzarGuia()" />
      </div>
    </section>
    <footer class="asistente-panel__pie">
      <q-btn v-if="ayudaActual" flat dense no-caps color="primary" icon="support_agent" :label="`Soporte en ${route.meta.titulo}`" @click="sugerir(ayudaActual)" class="q-mb-xs" />
      <div class="asistente-panel__acciones">
        <q-btn
          class="chip-asistente"
          dense
          no-caps
          icon="map"
          :label="asistente.publico ? 'Guía de consulta' : 'Ver tutorial'"
          @click="asistente.reiniciarTour()"
        />
        <q-btn
          class="chip-asistente chip-asistente--limpiar"
          dense
          no-caps
          icon="delete_outline"
          label="Limpiar"
          @click="limpiar"
        />
      </div>

      <q-input
        ref="inputRef"
        v-model="texto"
        outlined
        dense
        :placeholder="asistente.publico ? '¿Cómo veo mi informe?' : '¿Cómo hago una cotización?'"
        maxlength="1000"
        aria-label="Escribe tu pregunta"
        @keyup.enter="enviar"
      >
        <template #append>
          <q-btn
            round
            dense
            flat
            icon="send"
            color="primary"
            :disable="!texto.trim() || pensando || !!parcial"
            aria-label="Enviar pregunta"
            @click="enviar"
          />
        </template>
      </q-input>
    </footer>
  </section>
  </Teleport>
</template>

<style scoped lang="scss">
.asistente-fab {
  position: fixed;
  right: 22px;
  bottom: 76px;
  z-index: 6001;
  background: white;
  color: #174d39;
  border: 1px solid #c9e5d4;
  border-radius: 999px;
  padding: 3px;
  box-shadow: 0 6px 18px rgba(27, 94, 32, 0.22);
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);

  &:hover {
    transform: translateY(-2px);
    padding-right: 14px;
  }
}

.asistente-panel {
  position: fixed;
  right: 22px;
  bottom: 76px;
  z-index: 6002;
  display: flex;
  flex-direction: column;
  width: 400px;
  height: min(720px, calc(100dvh - 110px));
  border-radius: 16px;
  overflow: hidden;
  background: #f8fbf8;
  border: 1px solid #dce8dd;
  box-shadow: 0 24px 60px rgba(16, 42, 18, 0.28);
  outline: none;
}

.asistente-panel__cabecera {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 12px 12px 14px;
  color: #fff;
  background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%);
  flex: none;

  // El logo es verde; sobre el verde de la cabecera se vuelve blanco para que
  // se vea sin necesidad de añadirle un marco.
  :deep(.avatar-cabecera) {
    filter: none;
  }
}

.asistente-panel__titulos {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  min-width: 0;
  flex: 1;

  strong {
    font-size: 14px;
    font-weight: 800;
  }

  small {
    font-size: 10.5px;
    color: rgba(255, 255, 255, 0.78);
  }
}

.asistente-panel__mensajes {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 13px 6px;
  scroll-behavior: smooth;
}

.asistente-panel__pie {
  flex: none;
  padding: 8px 10px 10px;
  background: #fff;
  border-top: 1px solid #e8efe8;

  :deep(.q-field__control) {
    border-radius: 11px;
    background: #fbfdfb;
  }
}

.asistente-panel__acciones {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #e0ebe1;

  :deep(.chip-asistente) {
    flex: 1;
    min-height: 34px;
    background: #fff;
    border: 1px solid #2e7d32;
    border-radius: 999px;
    color: #1b5e20;
    font-size: 12.5px;
    font-weight: 800;
    box-shadow: 0 2px 6px rgba(27, 94, 32, 0.1);
    transition: background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;

    &:hover {
      background: #eaf5eb;
      box-shadow: 0 5px 14px rgba(27, 94, 32, 0.18);
      transform: translateY(-1px);
    }

    .q-btn__content {
      min-height: 34px;
    }
  }

  :deep(.chip-asistente--limpiar) {
    border-color: #c9d8cb;
    color: #4d594f;

    &:hover {
      background: #f4f7f4;
      border-color: #9db8a1;
      color: #33473a;
    }
  }
}

@media (max-width: 600px) {
  .asistente-fab {
    right: 12px;
    bottom: 64px;
  }

  .asistente-panel {
    left: 12px;
    right: 12px;
    bottom: 72px;
    width: auto;
    height: min(740px, calc(100dvh - 92px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .asistente-fab {
    transition: none;
  }

  .asistente-panel__mensajes {
    scroll-behavior: auto;
  }
}
</style>

<style scoped>
/* Botón compacto: solo el avatar. El texto aparece al pasar el ratón o con el
   teclado, para no tapar la paginación ni los botones de las tablas. */
.micro-fab-texto { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.4; margin-left: 0; max-width: 0; overflow: hidden; white-space: nowrap; opacity: 0; transition: max-width .25s ease, opacity .2s ease, margin .25s ease; }
.micro-fab-texto--fijo, .asistente-fab:hover .micro-fab-texto, .asistente-fab:focus-visible .micro-fab-texto { max-width: 160px; opacity: 1; margin-left: 8px; }
.micro-fab-texto strong { font-size: 14px; }
.micro-fab-texto small { font-size: 11px; font-weight: 400; }
.micro-en-linea { color: #a4f0ba; font-size: 9px; vertical-align: middle; margin-left: 4px; }
.micro-privacidad { color: #637467; font-size: 10px; text-align: center; margin: 0 0 16px; }
.micro-aviso { background: #fff3cd; color: #604c15; font-size: 12px; padding: 8px 14px; }
.micro-guia { flex: 0 1 auto; overflow-y: auto; max-height: 42%; padding: 10px 16px; border-top: 1px solid #c7dfce; background: #edf7f0; color: #174d39; }
.micro-guia__barra, .micro-guia__botones { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.micro-guia__barra { font-size: 12px; font-weight: 700; }
.micro-guia small { display: block; font-size: 10px; margin-top: 7px; }
.micro-guia strong { display: block; font-size: 14px; }
.micro-guia p { font-size: 12px; line-height: 1.5; margin: 6px 0 10px; }
@media (max-width: 600px) { .micro-fab-texto { display: none; } .asistente-fab { padding: 3px; } }
</style>

<style scoped>.micro-pensando{display:flex;align-items:center;gap:8px;color:#24563a}.micro-parcial{background:white;padding:12px;border-radius:12px;white-space:pre-line}</style>
