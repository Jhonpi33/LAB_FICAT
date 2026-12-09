<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import { useAsistenteStore } from '@/store/Asistente'
import AvatarAsistente from './AvatarAsistente.vue'
const asistente = useAsistenteStore()
onMounted(() => { asistente.formulariosAbiertos++ })
onBeforeUnmount(() => { asistente.formulariosAbiertos = Math.max(0, asistente.formulariosAbiertos - 1) })
function pedirAyuda() {
  if (asistente.iniciarGuia('cotizaciones')) {
    asistente.pasoGuia = 1
    asistente.cerrarChat()
  }
}
</script>
<template>
  <aside v-if="asistente.guiaActiva?.id === 'cotizaciones'" class="micro-formulario" aria-label="Micro te acompaña" aria-live="polite">
    <AvatarAsistente guiando :tamaño="48" />
    <div class="micro-formulario__contenido">
      <strong>Micro · {{ asistente.pasoAcompanamiento.titulo }}</strong>
      <p>{{ asistente.pasoAcompanamiento.texto }}</p>
      <div class="row items-center q-gutter-sm">
        <small>Paso {{ asistente.pasoGuia + 1 }} de {{ asistente.guiaActiva.pasos.length }}</small>
        <q-btn v-if="asistente.pasoGuia > 0" flat dense no-caps label="Anterior" @click="asistente.retrocederGuia()" />
        <q-btn flat dense no-caps color="primary" :label="asistente.pasoGuia === asistente.guiaActiva.pasos.length - 1 ? 'Terminar guía' : 'Ya lo hice'" @click="asistente.avanzarGuia()" />
        <q-btn flat dense no-caps label="Cerrar guía" @click="asistente.cerrarGuia()" />
      </div>
    </div>
  </aside>
  <div v-else-if="asistente.puedeEditar" class="micro-formulario">
    <AvatarAsistente guiando :tamaño="40" />
    <q-btn flat no-caps color="primary" label="Micro, ayúdame con esta cotización" @click="pedirAyuda" />
  </div>
</template>
<style scoped>
.micro-formulario { display: flex; align-items: flex-start; gap: 12px; padding: 16px; margin: 16px; border: 1px solid #c2dfce; border-radius: 14px; background: #eff8f2; color: #174d39; }
p { font-size: 13px; line-height: 1.5; margin: 5px 0; }
strong { font-size: 14px; }
.micro-formulario__contenido { min-width: 0; }
@media (max-width: 600px) { .micro-formulario { margin: 8px; padding: 10px; gap: 6px; } }
</style>
