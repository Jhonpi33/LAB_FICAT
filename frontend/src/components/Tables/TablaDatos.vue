<script setup>
/**
 * COMPONENTE REUTILIZABLE 2/2 — /components/Tables/TablaDatos.vue
 * Envoltorio sobre <q-table> con buscador, paginado, estado "cargando" y
 * mensaje cuando no hay datos.
 */
import { computed, ref, useSlots } from 'vue'

defineProps({
  filas: { type: Array, required: true },
  columnas: { type: Array, required: true },
  cargando: { type: Boolean, default: false },
  filaClave: { type: String, default: '_id' },
  mensajeVacio: { type: String, default: 'No hay registros para mostrar' },
})

const busqueda = ref('')

const slotsPropios = ['default', 'top', 'no-data', 'acciones-tabla']
const slots = useSlots()
const slotsReenviados = computed(() =>
  Object.keys(slots).filter((nombre) => !slotsPropios.includes(nombre)),
)
</script>

<template>
  <q-table
    v-aparecer="45"
    :rows="filas"
    :columns="columnas"
    :row-key="filaClave"
    :loading="cargando"
    :filter="busqueda"
    :rows-per-page-options="[10, 25, 50, 0]"
    :no-data-label="mensajeVacio"
    no-results-label="Ningún registro coincide con la búsqueda"
    loading-label="Consultando al servidor..."
    rows-per-page-label="Registros por página"
    flat
    bordered
    class="tabla-datos my-sticky-header-table superficie-bandeja"
  >
    <template #top>
      <div class="tabla-barra barra-bandeja">
        <div class="tabla-buscador">
          <q-input v-model="busqueda" dense outlined clearable debounce="300" placeholder="Buscar registros…" aria-label="Buscar registros">
            <template #prepend>
              <q-icon name="search" />
            </template>
          </q-input>
        </div>

        <div v-if="$slots['acciones-tabla']" class="tabla-acciones">
          <slot name="acciones-tabla" />
        </div>
      </div>
    </template>

    <template v-for="nombre in slotsReenviados" :key="nombre" #[nombre]="datosDelSlot">
      <slot :name="nombre" v-bind="datosDelSlot || {}" />
    </template>

    <template #no-data>
      <div class="full-width column flex-center q-py-xl">
        <q-icon name="inbox" size="56px" color="grey-4" class="q-mb-sm" />
        <span class="empty-title">{{ mensajeVacio }}</span>
      </div>
    </template>
  </q-table>
</template>

<style scoped lang="scss">
.tabla-datos {
  height: auto;
  max-height: max(360px, 64vh);
  :deep(.q-table__top) { padding: 0; }
  :deep(thead tr:first-child th) {
    height: 44px;
    color: #36593b;
    background: #f1f8f1;
    border-bottom-color: var(--bandeja-borde);
  }
  :deep(tbody td) { height: 54px; border-color: #eaf2ea; }
  :deep(tbody .q-badge) { border-radius: 999px; padding: 4px 9px; font-weight: 600; }
  :deep(.q-table__bottom) { gap: 6px; background: #f9fcf9; color: #526455; }
  :deep(.q-table__bottom--nodata) { background: #fff; }
}
.tabla-barra {
  display: flex; align-items: center; flex-wrap: wrap;
  width: 100%; gap: 12px; padding: 14px 16px;
}
.tabla-buscador { flex: 1 1 240px; min-width: 0; max-width: 420px; }
.tabla-acciones { flex: 1 1 auto; }
@media (max-width: 700px) {
  .tabla-buscador { max-width: none; }
}

/* Centra encabezados y celdas de todas las tablas que usan este componente.
   Se usa mayor especificidad para ganar a las clases text-left/text-right
   que Quasar y algunas vistas aplican a las celdas. */
.tabla-datos :deep(thead th),
.tabla-datos :deep(tbody td) {
  text-align: center;
}
</style>
