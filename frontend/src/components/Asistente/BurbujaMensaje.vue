<script setup>
/**
 * /components/Asistente/BurbujaMensaje.vue
 * Burbuja del chat. El mensaje del bot lleva a Micro; el del
 * usuario se alinea a la derecha con el verde de la app.
 */
import AvatarAsistente from './AvatarAsistente.vue'

defineProps({
  mensaje: { type: Object, required: true },
})

const emit = defineEmits(['accion', 'sugerir'])
</script>

<template>
  <div class="burbuja" :class="`burbuja--${mensaje.autor}`">
    <AvatarAsistente v-if="mensaje.autor === 'bot'" :tamaño="26" class="burbuja__avatar" />

    <div class="burbuja__cuerpo">
      <div class="burbuja__texto">{{ mensaje.texto }}</div>

      <ol v-if="mensaje.pasos?.length" class="burbuja__pasos">
        <li v-for="(paso, i) in mensaje.pasos" :key="i">{{ paso }}</li>
      </ol>

      <div v-if="mensaje.accion" class="burbuja__accion">
        <q-btn
          dense
          no-caps
          unelevated
          color="primary"
          icon-right="arrow_forward"
          :label="mensaje.accion.etiqueta"
          @click="emit('accion', mensaje.accion)"
        />
      </div>

      <div v-if="mensaje.guia" class="burbuja__accion">
        <q-btn outline dense no-caps color="primary" icon="assistant_navigation"
          :label="mensaje.guia.etiqueta" @click="emit('accion', { ...mensaje.guia, tipo: 'guia' })" />
      </div>
      <div v-if="mensaje.sugerencias?.length" class="burbuja__sugerencias">
        <button
          v-for="(texto, i) in mensaje.sugerencias"
          :key="i"
          type="button"
          class="sugerencia"
          @click="emit('sugerir', texto)"
        >
          {{ texto }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.burbuja {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 100%;
  margin-bottom: 12px;

  &--usuario {
    justify-content: flex-end;
  }
}

.burbuja__avatar {
  margin-top: 2px;
}

.burbuja__cuerpo {
  max-width: 84%;
  min-width: 0;
}

.burbuja__texto {
  padding: 10px 13px;
  border-radius: 14px 14px 14px 4px;
  background: #fff;
  border: 1px solid #e4ebe5;
  box-shadow: 0 4px 14px rgba(25, 55, 36, 0.05);
  color: #263a2b;
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-line;
}

.burbuja--usuario {
  .burbuja__texto {
    background: linear-gradient(145deg, #2e7d32, #1b5e20);
    border-color: transparent;
    color: #fff;
    border-radius: 14px 14px 4px 14px;
  }
}

.burbuja__pasos {
  margin: 7px 0 0;
  padding: 9px 12px 9px 28px;
  border-radius: 10px;
  background: #f2f8f2;
  border: 1px dashed #cfe3d0;
  color: #3b4f3f;
  font-size: 12px;
  line-height: 1.55;

  li + li {
    margin-top: 4px;
  }
}

.burbuja__accion {
  margin-top: 8px;

  :deep(.q-btn) {
    font-size: 12px;
    padding-inline: 12px;
    border-radius: 9px;
  }
}

.burbuja__sugerencias {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.sugerencia {
  border: 1px solid #cfe3d0;
  background: #f7fbf7;
  color: #24733a;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;

  &:hover {
    background: #e8f5e9;
    transform: translateY(-1px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sugerencia {
    transition: none;
  }
}
</style>
