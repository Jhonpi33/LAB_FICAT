<script setup>
/**
 * COMPONENTE REUTILIZABLE 1/2 — /components/Encabezados/EncabezadoPagina.vue
 *
 * Encabezado estándar de cualquier pantalla: icono + título + subtítulo y un
 * espacio libre a la derecha para los botones de acción.
 *
 * Uso:
 *   <EncabezadoPagina titulo="Usuarios" subtitulo="Gestión del personal" icono="groups">
 *     <template #acciones>
 *       <q-btn label="Nuevo" @click="abrir" />
 *     </template>
 *   </EncabezadoPagina>
 */
defineProps({
  titulo: { type: String, required: true },
  subtitulo: { type: String, default: '' },
  icono: { type: String, default: '' },
})
</script>

<template>
  <header v-aparecer class="encabezado-pagina">
    <div class="row items-center justify-between q-col-gutter-md">
      <div class="col-12 col-sm">
        <div class="row items-center no-wrap">
          <q-avatar
            v-if="icono"
            square
            size="clamp(42px, 3.5vw, 58px)"
            color="primary"
            text-color="white"
            class="q-mr-md encabezado-pagina__icono"
          >
            <q-icon :name="icono" size="26px" />
          </q-avatar>

          <div>
            <h1 class="titulo-vista style-text">{{ titulo }}</h1>
            <p v-if="subtitulo" class="encabezado-pagina__subtitulo etiqueta-bandeja">{{ subtitulo }}</p>
          </div>
        </div>
      </div>

      <div v-if="$slots.acciones" class="col-12 col-sm-auto encabezado-pagina__acciones">
        <slot name="acciones" />
      </div>
    </div>

    <hr class="linea-titulo" />
  </header>
</template>

<style scoped lang="scss">
.encabezado-pagina {
  margin-bottom: clamp(18px, 2.2vw, 32px);
  .titulo-vista { color: #1b5e20; font-weight: 800; letter-spacing: -.01em; }
  &__icono {
    border-radius: 14px;
    background-image: linear-gradient(135deg, #43a047, #2e7d32);
    box-shadow: 0 8px 18px rgb(46 125 50 / 28%);
  }
  &__subtitulo { margin: 8px 0 0; }
  &__acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
}
@media (max-width: 600px) {
  .encabezado-pagina :deep(.row.items-center.no-wrap) { align-items: flex-start; }
  .encabezado-pagina :deep(.q-avatar) { width: 42px !important; height: 42px !important; margin-right: 12px; }
  .encabezado-pagina__acciones { justify-content: flex-start; }
  .encabezado-pagina__subtitulo { font-size: 11px; white-space: normal; }
}
</style>
