<script setup>
import { ref } from 'vue'
import FormatoInterno from './FormatoInterno.vue'

defineProps({ id: { type: String, required: true } })
const maestro = ref(null)
const orden = ref(null)
</script>

<template>
  <q-btn flat dense no-caps color="primary" icon="folder_open" label="Formatos" class="formatos-muestra">
    <q-menu anchor="bottom right" self="top right" :offset="[0, 6]">
      <q-list style="min-width: 200px">
        <q-item clickable v-close-popup @click="maestro?.abrir()"><q-item-section avatar><q-icon name="list_alt" color="primary" /></q-item-section><q-item-section>Listado maestro</q-item-section></q-item>
        <q-item clickable v-close-popup @click="orden?.abrir()"><q-item-section avatar><q-icon name="assignment" color="primary" /></q-item-section><q-item-section>Orden de servicios</q-item-section></q-item>
      </q-list>
    </q-menu>
  </q-btn>
  <FormatoInterno ref="maestro" tipo="maestro" titulo="Listado maestro" :id="id" ocultar-boton />
  <FormatoInterno ref="orden" tipo="orden" titulo="Orden de servicios" :id="id" ocultar-boton />
</template>

<style scoped>
.formatos-muestra { min-height: 34px; border-radius: 9px; padding-inline: 8px; background: #edf6ee; font-weight: 650; }
</style>
