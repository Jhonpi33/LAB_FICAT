<script setup>
/**
 * COMPONENTE REUTILIZABLE 2/2 — /components/Tables/TablaDatos.vue
 * Envoltorio sobre <q-table> con buscador, paginado, estado "cargando" y
 * mensaje cuando no hay datos.
 */
import { computed, ref, useSlots } from 'vue'
import { useRoute } from 'vue-router'
import SelectorVista from '@/components/SelectorVista.vue'
import { useVistaRegistros } from '@/composables/useVistaRegistros'

const props = defineProps({
  filas: { type: Array, required: true },
  columnas: { type: Array, required: true },
  cargando: { type: Boolean, default: false },
  filaClave: { type: String, default: '_id' },
  mensajeVacio: { type: String, default: 'No hay registros para mostrar' },
})

const busqueda = ref('')
const route = useRoute()
const vista = useVistaRegistros(String(route.name || 'registros'))
const paginacion = ref({ page: 1, rowsPerPage: 10, sortBy: null, descending: false })
const ordenables = computed(() => props.columnas.filter(c => c.sortable).map(c => ({ label: c.label, value: c.name })))
function celdaTarjeta(datos, col) {
  return { ...datos, col, value: col.value, colsMap: Object.fromEntries(datos.cols.map(c => [c.name, c])) }
}

const slotsPropios = ['default', 'top', 'no-data', 'acciones-tabla', 'item']
const slots = useSlots()
const slotsReenviados = computed(() =>
  Object.keys(slots).filter((nombre) => !slotsPropios.includes(nombre)),
)
</script>

<template>
  <q-table
    v-aparecer="45"
    v-model:pagination="paginacion"
    :grid="vista === 'tarjetas'"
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

        <SelectorVista v-model="vista" />
        <q-select v-if="vista === 'tarjetas' && ordenables.length" v-model="paginacion.sortBy" :options="ordenables" emit-value map-options clearable dense outlined label="Ordenar por" style="min-width: 150px" />
        <q-btn v-if="vista === 'tarjetas' && paginacion.sortBy" flat round :icon="paginacion.descending ? 'south' : 'north'" aria-label="Invertir orden" @click="paginacion.descending = !paginacion.descending" />
        <div v-if="$slots['acciones-tabla']" class="tabla-acciones">
          <slot name="acciones-tabla" />
        </div>
      </div>
    </template>

    <template v-for="nombre in slotsReenviados" :key="nombre" #[nombre]="datosDelSlot">
      <slot :name="nombre" v-bind="datosDelSlot || {}" />
    </template>

    <template #item="datos">
      <div class="col-12 col-sm-6 col-xl-4 q-pa-sm">
        <article class="registro-tarjeta">
          <table class="registro-tarjeta__datos">
            <caption>{{ datos.cols.find(c => c.name !== 'acciones')?.value || 'Registro' }}</caption>
            <tbody>
              <tr v-for="col in datos.cols" :key="col.name" :class="{ 'registro-tarjeta__acciones': col.name === 'acciones' }">
                <th scope="row">{{ col.label }}</th>
                <slot :name="`body-cell-${col.name}`" v-bind="celdaTarjeta(datos, col)">
                  <td>{{ col.value ?? '—' }}</td>
                </slot>
              </tr>
            </tbody>
          </table>
        </article>
      </div>
    </template>
    <template #no-data="estado">
      <div class="full-width column flex-center q-py-xl">
        <q-icon name="inbox" size="56px" color="grey-4" class="q-mb-sm" />
        <span class="empty-title">{{ estado.filter ? 'Ningún registro coincide con la búsqueda' : mensajeVacio }}</span>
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

<style scoped>
.registro-tarjeta { height:100%; padding:18px; border:1px solid #dce7df; border-radius:16px; background:white; }
.registro-tarjeta__datos { width:100%; border-collapse:collapse; table-layout:fixed; }
.registro-tarjeta caption { text-align:left; font-size:16px; font-weight:700; color:#183e28; padding-bottom:12px; overflow-wrap:anywhere; }
.registro-tarjeta th { width:35%; text-align:left; font-size:11px; font-weight:500; color:#617468; padding:8px 8px 8px 0; vertical-align:top; }
.registro-tarjeta :deep(td) { height:auto !important; text-align:left !important; padding:8px 0; white-space:normal; overflow-wrap:anywhere; font-size:13px; border:0; }
.registro-tarjeta__acciones { border-top:1px solid #e5ede7; }
.registro-tarjeta__acciones th { width:20%; }
.tabla-datos.q-table--grid { max-height:none; }
.tabla-datos :deep(.q-table__grid-content) { padding:8px; background:#f7faf8; }
</style>
