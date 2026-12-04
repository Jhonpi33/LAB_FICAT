<script setup>
/**
 * /components/Asistente/AvatarAsistente.vue
 *
 * Identidad visual del asistente: logo oficial del SENA ya presente en el
 * proyecto (mismo archivo que usa el menú superior). Se mantiene el nombre del
 * componente para no tocar el resto del chat.
 */
import logoSena from '@/assets/logo-labficat.png'

const props = defineProps({
  tamaño: { type: [Number, String], default: 30 },
})
</script>

<template>
  <img
    :src="logoSena"
    :style="{ width: `${props.tamaño}px`, height: 'auto' }"
    alt="Logo LABFICAT"
    class="avatar-asistente"
    draggable="false"
  />
</template>

<style scoped>
.avatar-asistente {
  display: block;
  flex: none;
  object-fit: contain;
}
</style>
