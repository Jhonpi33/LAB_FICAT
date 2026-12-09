<script setup>
defineProps({ modelValue: { type: String, required: true } })
const emit = defineEmits(['update:modelValue'])
</script>
<template>
  <div class="selector-vista" role="group" aria-label="Presentación de registros">
    <button v-for="opcion in [{ valor: 'lista', icono: 'view_list', titulo: 'Lista' }, { valor: 'tarjetas', icono: 'grid_view', titulo: 'Tarjetas' }]"
      :key="opcion.valor" type="button" :aria-pressed="modelValue === opcion.valor" :class="{ activo: modelValue === opcion.valor }"
      @click="emit('update:modelValue', opcion.valor)">
      <q-icon :name="opcion.icono" size="18px" /><span>{{ opcion.titulo }}</span>
    </button>
  </div>
</template>
<style scoped>
.selector-vista { display:inline-flex; flex:none; gap:3px; padding:4px; background:#f0f5f1; border:1px solid #d9e6dc; border-radius:12px; }
button { display:flex; gap:6px; align-items:center; border:0; padding:7px 10px; border-radius:8px; color:#52665a; font:inherit; font-size:12px; background:transparent; cursor:pointer; }
button.activo { background:#fff; color:#185d37; font-weight:700; }
button:focus-visible { outline:2px solid #24733a; outline-offset:1px; }
</style>
