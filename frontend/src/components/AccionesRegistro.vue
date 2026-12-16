<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
const route = useRoute()
const lectura = new Set(['oferta', 'vista', 'historial', 'formato', 'respuestas', 'inventario'])
const permitida = accion => accion && (lectura.has(accion.id) || (['facturas', 'parametros', 'usuarios'].includes(route.name) ? auth.esAdmin : auth.puedeEditar))
const props = defineProps({
  principal: { type: Object, default: null },
  opciones: { type: Array, default: () => [] },
  compacto: { type: Boolean, default: false },
})
const opcionesVisibles = computed(() => props.opciones.filter(permitida))
const emit = defineEmits(['accion'])
</script>

<template>
  <div class="acciones-registro" :class="{ 'acciones-registro--compacto': compacto }">
    <q-btn v-if="permitida(principal)" unelevated no-caps color="green-1" text-color="primary" :dense="compacto"
      :icon="principal.icono" :label="principal.label" class="acciones-registro__principal"
      @click="emit('accion', principal.id)" />
    <q-btn v-for="opcion in opcionesVisibles" :key="opcion.id" flat round :dense="compacto"
      :color="opcion.peligro ? 'negative' : 'primary'" :icon="opcion.icono"
      :disable="opcion.deshabilitada" :aria-label="opcion.label" class="acciones-registro__opciones"
      @click="emit('accion', opcion.id)">
      <q-tooltip>{{ opcion.label }}</q-tooltip>
    </q-btn>
  </div>
</template>

<style scoped>
.acciones-registro { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px; width: 100%; }
.acciones-registro__principal { min-height: 38px; border-radius: 9px; padding-inline: 13px; font-weight: 700; border: 1px solid #c8e6c9; }
/* Botón principal suave: en tablas con muchas filas un verde sólido por fila
   compite con el contenido; el verde lleno queda para las acciones de página. */
.acciones-registro__principal:hover { background: #c8e6c9 !important; }
.acciones-registro__opciones { width: 38px; height: 38px; background: #edf6ee; }
.acciones-registro__opciones:hover { background: #deefdf; }
.acciones-registro--compacto .acciones-registro__principal,
.acciones-registro--compacto .acciones-registro__opciones { min-height: 34px; }
</style>
