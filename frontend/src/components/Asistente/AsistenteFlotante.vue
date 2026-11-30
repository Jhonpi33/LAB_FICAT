<script setup>
/**
 * /components/Asistente/AsistenteFlotante.vue
 *
 * Botón flotante + panel de chat. Se monta dentro de AdminLayout, por lo que
 * solo existe para usuarios autenticados. El avatar es la silueta original
 * (sin la palabra SENA); el botón usa un icono Material estándar.
 */
import { nextTick, ref, watch } from 'vue'

import { useAsistente } from '@/composables/useAsistente'
import AvatarAsistente from './AvatarAsistente.vue'
import BurbujaMensaje from './BurbujaMensaje.vue'

const { asistente, ejecutarAccion, preguntar, sugerir } = useAsistente()

const texto = ref('')
const inputRef = ref(null)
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

watch(() => asistente.mensajes.length, irAlFinal)

function enviar() {
  const pregunta = texto.value.trim()
  if (!pregunta) return
  preguntar(pregunta)
  texto.value = ''
  irAlFinal()
}

function limpiar() {
  asistente.limpiarChat()
  irAlFinal()
}
</script>

<template>
  <!-- Botón flotante (abajo a la derecha, como el chat de soporte de Loggro) -->
  <q-btn
    v-if="!asistente.chatAbierto"
    class="asistente-fab"
    round
    color="primary"
    icon="smart_toy"
    size="18px"
    aria-label="Abrir asistente LAB_FICAT"
    @click="asistente.abrirChat()"
  >
    <q-tooltip self="top middle">Asistente LAB_FICAT</q-tooltip>
  </q-btn>

  <!-- Panel de chat -->
  <section
    v-else
    class="asistente-panel"
    tabindex="-1"
    aria-label="Chat del asistente LAB_FICAT"
    @keydown.esc="asistente.cerrarChat()"
  >
    <header class="asistente-panel__cabecera">
      <AvatarAsistente :tamaño="32" class="avatar-cabecera" />
      <div class="asistente-panel__titulos">
        <strong>Asistente LAB_FICAT</strong>
        <small>Solo responde sobre esta aplicación</small>
      </div>
      <q-btn
        flat
        dense
        round
        icon="close"
        color="white"
        aria-label="Cerrar chat"
        @click="asistente.cerrarChat()"
      />
    </header>

    <div ref="scrollRef" class="asistente-panel__mensajes" aria-live="polite">
      <BurbujaMensaje
        v-for="mensaje in asistente.mensajes"
        :key="mensaje.id"
        :mensaje="mensaje"
        @accion="ejecutarAccion"
        @sugerir="sugerir"
      />
    </div>

    <footer class="asistente-panel__pie">
      <div class="asistente-panel__acciones">
        <q-btn
          class="chip-asistente"
          dense
          no-caps
          icon="map"
          label="Ver tutorial"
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
        placeholder="Pregunta sobre la app…"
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
            :disable="!texto.trim()"
            aria-label="Enviar pregunta"
            @click="enviar"
          />
        </template>
      </q-input>
    </footer>
  </section>
</template>

<style scoped lang="scss">
.asistente-fab {
  position: fixed;
  right: 22px;
  bottom: 76px;
  z-index: 3000;
  box-shadow: 0 10px 28px rgba(27, 94, 32, 0.34), 0 0 0 4px rgba(255, 255, 255, 0.75);
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);

  &:hover {
    transform: translateY(-3px) scale(1.04);
  }
}

.asistente-panel {
  position: fixed;
  right: 22px;
  bottom: 76px;
  z-index: 3001;
  display: flex;
  flex-direction: column;
  width: 372px;
  height: min(540px, calc(100vh - 110px));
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
    filter: brightness(0) invert(1);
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
    right: 14px;
    bottom: 72px;
  }

  .asistente-panel {
    left: 12px;
    right: 12px;
    bottom: 72px;
    width: auto;
    height: min(70vh, 560px);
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
