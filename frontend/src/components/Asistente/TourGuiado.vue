<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { useAsistente } from '@/composables/useAsistente'
import { useGeneralStore } from '@/store/General'
import AvatarAsistente from './AvatarAsistente.vue'

const { asistente, ejecutarAccion } = useAsistente()
const general = useGeneralStore()
const route = useRoute()
const explorando = ref(false)
const navegando = ref(false)
const error = ref('')
const requiereNavegar = computed(() => !!asistente.paso?.ruta && route.name !== asistente.paso.ruta)
const visible = computed(() => asistente.mostrarBienvenida || (asistente.tourActivo && !explorando.value))
const progreso = computed(() => (asistente.pasoActual + 1) / Math.max(1, asistente.pasosVisibles.length))

function limpiarResaltados() {
  document.querySelectorAll('.asistente-resaltado').forEach(nodo => nodo.classList.remove('asistente-resaltado'))
}
function explorar() {
  explorando.value = true
  general.menuAbierto = requiereNavegar.value
  limpiarResaltados()
}
function volver() {
  explorando.value = false
  general.menuAbierto = false
}
function posponer() {
  volver()
  asistente.omitirTour()
}
async function avanzar() {
  error.value = ''
  if (requiereNavegar.value) {
    navegando.value = true
    try {
      await ejecutarAccion({ tipo: 'ruta', ruta: asistente.paso.ruta })
      general.menuAbierto = false
    } catch {
      error.value = 'No se pudo abrir la sección. Inténtalo de nuevo.'
    } finally { navegando.value = false }
    return
  }
  asistente.siguientePaso()
}
watch(() => asistente.pasoActual, () => { volver(); error.value = '' })
watch(() => asistente.tourActivo, () => { volver(); limpiarResaltados() })
// La navegación manual conserva la guía compacta para poder usar la pantalla.
onBeforeUnmount(limpiarResaltados)
</script>

<template>
  <q-dialog :model-value="visible" @update:model-value="posponer">
    <div v-if="asistente.mostrarBienvenida" class="tour-bienvenida">
      <AvatarAsistente :tamaño="100" />
      <h2>¡Hola, {{ asistente.nombre.split(' ')[0] || 'bienvenido' }}!</h2>
      <p>Soy Micro. Te mostraré el flujo de LABFICAT y las secciones disponibles para tu cuenta. Puedes explorar cada pantalla y regresar a la guía cuando quieras.</p>
      <div class="tour-bienvenida__acciones">
        <q-btn no-caps unelevated color="primary" label="Comenzar recorrido" @click="asistente.comenzarTour()" />
        <q-btn no-caps flat label="Más tarde" @click="posponer" />
      </div>
    </div>
    <section v-else-if="asistente.paso" class="tour-tarjeta" :aria-label="asistente.paso.titulo">
      <header class="tour-tarjeta__barra">
        <span class="tour-tarjeta__contador">Paso {{ asistente.pasoActual + 1 }} de {{ asistente.pasosVisibles.length }}</span>
        <q-btn flat round dense icon="close" aria-label="Posponer recorrido" @click="posponer" />
      </header>
      <q-linear-progress :value="progreso" color="primary" />
      <div class="tour-tarjeta__contenido">
        <div class="row items-center no-wrap q-gutter-sm q-mb-md">
          <AvatarAsistente guiando :tamaño="64" /><h3>{{ asistente.paso.titulo }}</h3>
        </div>
        <template v-if="requiereNavegar">
          <p>Abre esta sección con el botón de abajo y continuaremos con su explicación.</p>
          <p>También puedes pulsar «Explorar pantalla» y abrirla desde el menú.</p>
        </template>
        <template v-else>
          <p>{{ asistente.paso.texto }}</p>
          <details v-if="asistente.paso.lista?.length" class="q-mb-md">
            <summary>Qué puedes hacer aquí</summary>
            <ul class="tour-tarjeta__lista"><li v-for="item in asistente.paso.lista" :key="item">{{ item }}</li></ul>
          </details>
          <details v-if="asistente.paso.instrucciones?.length" class="q-mb-md">
            <summary>Cómo hacerlo paso a paso</summary>
            <ol class="tour-tarjeta__pasos"><li v-for="item in asistente.paso.instrucciones" :key="item">{{ item }}</li></ol>
          </details>
        </template>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <footer class="tour-tarjeta__acciones">
        <q-btn flat dense no-caps label="Explorar pantalla" @click="explorar" />
        <q-space />
        <q-btn v-if="asistente.pasoActual > 0" flat dense no-caps label="Anterior" :disable="navegando" @click="asistente.pasoAnterior()" />
        <q-btn unelevated dense no-caps color="primary" :loading="navegando"
          :label="requiereNavegar ? 'Abrir sección' : asistente.esUltimoPaso ? 'Finalizar' : 'Siguiente'" @click="avanzar" />
      </footer>
    </section>
  </q-dialog>
  <Teleport to="body">
    <button v-if="asistente.tourActivo && explorando" type="button" class="micro-retomar" @click="volver">
      <AvatarAsistente :tamaño="38" />
      <span>Volver a la guía · {{ asistente.pasoActual + 1 }}/{{ asistente.pasosVisibles.length }}</span>
    </button>
  </Teleport>
</template>
<style scoped lang="scss">
// Debe ir POR ENCIMA del elemento resaltado (4500). Si no, el panel resaltado
// tapa la tarjeta y los botones Siguiente / X dejan de responder.
.tour-capa {
  position: fixed;
  inset: 0;
  z-index: 5000;
  pointer-events: none;
}

.tour-capa--centro {
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(9, 30, 16, 0.55);
  backdrop-filter: blur(4px);
  pointer-events: auto;
}

// No oscurece: el oscurecido lo hace la sombra del elemento resaltado.
// Tampoco bloquea clics: el usuario debe poder pulsar la opción del menú.
.tour-capa__fondo {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: transparent;
  pointer-events: none;
}

.tour-bienvenida {
  width: min(460px, 100%);
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  padding: 30px 30px 24px;
  border-radius: 20px;
  background: #fff;
  border: 1px solid #dce8dd;
  box-shadow: 0 30px 80px rgba(9, 30, 16, 0.35);
  text-align: center;
  animation: tour-aparece 0.24s ease-out both;

  :deep(.avatar-asistente) {
    margin: 0 auto 12px;
  }

  &__kicker {
    color: #2e7d32;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  h2 {
    margin: 8px 0 10px;
    color: #14251a;
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  p {
    margin: 0 0 20px;
    color: #33473a;
    font-size: 14.5px;
    line-height: 1.6;
  }

  small {
    display: block;
    margin-top: 12px;
    color: #8a978d;
    font-size: 11px;
  }

  &__acciones {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
}

.tour-tarjeta {
  position: relative;
  width: 560px;
  max-width: calc(100vw - 24px);
  z-index: 2; // dentro de .tour-capa (5000): por encima del fondo y del resaltado
  pointer-events: auto;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  border-radius: 18px;
  background: #fff;
  border: 1px solid #d4e5d5;
  box-shadow: 0 24px 65px rgba(9, 30, 16, 0.42);
  outline: none;


  &__barra {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 14px 8px 18px;
    background: #fff;
    border-bottom: 1px solid #edf3ed;
    border-radius: 18px 18px 0 0;
  }

  &__contador {
    color: #1b5e20;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
  }

  &__progreso {
    height: 4px;
    background: #e8f2e9;

    span {
      display: block;
      height: 100%;
      background: #2e7d32;
      border-radius: 0 3px 3px 0;
      transition: width 0.25s ease;
    }
  }

  &__contenido {
    padding: 16px 18px 8px;
    border-left: 4px solid #2e7d32;
  }

  h3 {
    margin: 0 0 9px;
    color: #14251a;
    font-size: 19px;
    font-weight: 800;
    line-height: 1.25;
  }

  p {
    margin: 0 0 12px;
    color: #33473a;
    font-size: 14px;
    line-height: 1.6;
  }

  &__pista {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0 0 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #eaf5eb;
    border: 1px solid #cfe6d1;
    color: #1b5e20;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.45;

    .q-icon {
      flex: none;
      margin-top: 1px;
    }
  }

  &__lista {
    margin: 0;
    padding: 11px 13px 11px 30px;
    border-radius: 10px;
    background: #f1f8f2;
    border: 1px solid #dceedd;
    color: #263a2b;
    font-size: 13px;
    line-height: 1.55;

    li + li {
      margin-top: 5px;
    }

    &::marker {
      color: #2e7d32;
    }
  }

  &__nota {
    margin: 0;
    color: #8a978d;
    font-size: 12.5px;
    line-height: 1.5;
  }

  &__como {
    margin-top: 12px;
  }

  &__como-titulo {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    color: #1b5e20;
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
  }

  &__pasos {
    margin: 0;
    padding: 11px 13px 11px 34px;
    border-radius: 10px;
    background: #fff;
    border: 1px solid #dceedd;
    color: #263a2b;
    font-size: 13px;
    line-height: 1.55;

    li + li {
      margin-top: 6px;
    }

    &::marker {
      color: #2e7d32;
      font-weight: 700;
    }
  }

  &__acciones {
    position: sticky;
    bottom: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    padding: 11px 14px 12px 18px;
    background: #fff;
    border-top: 1px solid #edf3ed;
    border-radius: 0 0 18px 18px;

    :deep(.q-btn) {
      font-size: 13px;
      min-height: 36px;
    }
  }

  &__abrir {
    display: block;
    margin: 0 0 4px;
    padding: 0 18px 8px;
    color: #1b5e20;
    font-size: 12.5px;
    font-weight: 700;

    :deep(.q-btn) {
      min-height: 32px;
    }
  }
}

@keyframes tour-aparece {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

// Si el objetivo no existe, la tarjeta se centra con transform; la animación
// no debe sobrescribirlo.
.tour-tarjeta[style*='translate'] {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .tour-bienvenida,
  .tour-tarjeta {
    animation: none;
  }
}
</style>

<style scoped>
.tour-tarjeta { display:flex; flex-direction:column; overflow:hidden; }
.tour-tarjeta__contenido { overflow-y:auto; min-height:0; overscroll-behavior:contain; }
.tour-tarjeta__barra,.tour-tarjeta__acciones { flex-shrink:0; }
summary { cursor:pointer; font-weight:600; color:#24563a; padding:8px 0; }
.micro-retomar { position:fixed; bottom:12px; left:50%; transform:translateX(-50%); z-index:5001; display:flex; align-items:center; gap:8px; max-width:calc(100vw - 24px); padding:6px 14px; border:1px solid #b6d8c4; border-radius:30px; background:white; color:#174d39; box-shadow:0 4px 20px #174d3926; cursor:pointer; font:inherit; font-size:13px; }
@media(max-width:600px) { .tour-tarjeta__contenido{padding:12px;} .tour-tarjeta__acciones{padding:8px;} .tour-tarjeta h3{font-size:18px;} }
</style>
