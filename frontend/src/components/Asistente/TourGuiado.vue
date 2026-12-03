<script setup>
/**
 * /components/Asistente/TourGuiado.vue
 *
 * Recorrido guiado estilo Loggro:
 *   1. Ventana de bienvenida con «Comenzar recorrido» / «Omitir».
 *   2. Pasos que resaltan elementos reales del DOM mediante [data-tour].
 *
 * Cuando un paso corresponde a otra sección NO se navega automáticamente: se
 * resalta la opción del menú y se espera a que el usuario haga clic en ella.
 * Así el recorrido enseña también cómo se usa el menú.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'

import { useGeneralStore } from '@/store/General'
import { OPCIONES_MENU } from '@/data/menu'
import { useAsistente } from '@/composables/useAsistente'
import AvatarAsistente from './AvatarAsistente.vue'

const { asistente } = useAsistente()
const general = useGeneralStore()
const route = useRoute()

const resaltado = shallowRef(null)
const tarjetaEstilo = ref({})
const tarjetaRef = ref(null)
const botonComenzar = ref(null)

const progreso = computed(() =>
  asistente.pasosVisibles.length
    ? Math.round(((asistente.pasoActual + 1) / asistente.pasosVisibles.length) * 100)
    : 0,
)

/** El paso exige que el usuario pulse la opción del menú por sí mismo. */
const pasoRequiereClick = computed(() => {
  const paso = asistente.paso
  return !!(paso?.ruta && route.name !== paso.ruta)
})

/** Ancla que se debe resaltar en este momento. */
const anclaActual = computed(() => {
  const paso = asistente.paso
  if (!paso) return null
  return pasoRequiereClick.value ? `menu-${paso.ruta}` : paso.ancla
})

/** Nombre EXACTO de la opción del menú que hay que pulsar en esta fase. */
const etiquetaMenu = computed(() => {
  const ruta = asistente.paso?.ruta
  if (!ruta) return asistente.paso?.titulo || ''
  return OPCIONES_MENU.find((opcion) => opcion.name === ruta)?.titulo || asistente.paso.titulo
})

function quitarResaltado() {
  document.querySelectorAll('.asistente-resaltado').forEach((nodo) => {
    nodo.classList.remove('asistente-resaltado')
  })
  resaltado.value = null
}

/** Mantiene un valor dentro de los límites de la ventana. */
function limitar(valor, min, max) {
  return Math.min(Math.max(valor, min), Math.max(min, max))
}

/**
 * Coloca la tarjeta a un costado del objetivo, NUNCA encima ni centrada:
 * primero intenta la derecha; si no cabe, la izquierda; si tampoco, reduce
 * el ancho hasta que entre en el lado con más sitio.
 */
function estiloLateral(anchoDeseado, rect) {
  const margen = 12
  const hueco = 14
  const alto = Math.min(tarjetaRef.value?.offsetHeight || 260, window.innerHeight - 24)
  const maximo = window.innerWidth - 2 * margen

  const espacioDerecha = window.innerWidth - rect.right - hueco - margen
  const espacioIzquierda = rect.left - hueco - margen

  let ancho
  let left

  if (espacioDerecha >= anchoDeseado) {
    // Hay sitio completo a la derecha: es el lado preferido.
    ancho = anchoDeseado
    left = rect.right + hueco
  } else if (espacioIzquierda >= anchoDeseado) {
    ancho = anchoDeseado
    left = rect.left - hueco - ancho
  } else if (espacioDerecha >= 240) {
    ancho = Math.min(Math.floor(espacioDerecha), maximo)
    left = rect.right + hueco
  } else if (espacioIzquierda >= 240) {
    ancho = Math.min(Math.floor(espacioIzquierda), maximo)
    left = rect.left - hueco - ancho
  } else {
    // Ningún lado tiene 240 px libres: se elige el que tenga más sitio y se
    // reduce la tarjeta, pero sigue pegada a un borde (nunca centrada).
    const derecha = espacioDerecha >= espacioIzquierda
    const disponible = derecha ? espacioDerecha : espacioIzquierda
    ancho = Math.min(Math.max(disponible, 240), maximo)
    left = derecha ? window.innerWidth - ancho - margen : margen
  }

  left = limitar(left, margen, maximo - ancho)

  // Alineada con la parte superior de la sección enmarcada, sin salirse.
  const top = limitar(rect.top, margen, window.innerHeight - alto - margen)

  return {
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
    width: `${Math.round(ancho)}px`,
  }
}

/** Ancho de la tarjeta: 490 px con instrucciones, 410 px sin ellas. */
function anchoBase() {
  const conInstrucciones = !pasoRequiereClick.value && asistente.paso?.instrucciones?.length
  return conInstrucciones ? 490 : 410
}

function ubicar(ancla = anclaActual.value, forzar = false) {
  // Si llega algo distinto de un texto (p. ej. un evento), se usa el paso actual.
  if (typeof ancla !== 'string') {
    ancla = anclaActual.value
    forzar = true
  }

  const destino = ancla ? document.querySelector(`[data-tour="${ancla}"]`) : null

  // Solo se (re)pinta el aro si el objetivo cambió o si se pide explícitamente.
  // Al hacer scroll con el mismo objetivo NO se toca la clase: así no parpadea
  // el resaltado ni se fuerza el repintado del oscurecido de pantalla completa.
  if (resaltado.value !== destino || forzar) {
    quitarResaltado()
    if (destino) {
      // Enmarca la parte que va a explicar el bot.
      destino.classList.add('asistente-resaltado')
      resaltado.value = destino
    }
  }

  if (!destino) {
    // Sin objetivo (último paso): el letrero se pega al borde derecho.
    const ancho = Math.min(anchoBase(), window.innerWidth - 24)
    tarjetaEstilo.value = {
      left: `${Math.max(12, window.innerWidth - ancho - 12)}px`,
      top: '50%',
      width: `${ancho}px`,
      transform: 'translateY(-50%)',
    }
    return
  }

  const rect = destino.getBoundingClientRect()
  const anchoDeseado = Math.min(anchoBase(), window.innerWidth - 24)

  tarjetaEstilo.value = estiloLateral(anchoDeseado, rect)
}

/**
 * Hace que el objetivo ya esté visible antes de resaltarlo.
 * SOLO se llama al cambiar de paso/sección (sincronizar), nunca desde el
 * listener de scroll: el desplazamiento del usuario nunca se mueve.
 */
async function enfocar(ancla) {
  if (!ancla) return
  const destino = document.querySelector(`[data-tour="${ancla}"]`)
  if (!destino?.scrollIntoView) return
  destino.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' })
  await new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(resolver)))
}

/** Ancla que le correspondería a un paso concreto en este momento. */
function anclaDePaso(paso) {
  if (!paso) return null
  const requiereClick = !!(paso.ruta && route.name !== paso.ruta)
  return requiereClick ? `menu-${paso.ruta}` : paso.ancla
}

/** ¿El paso necesita que el menú esté desplegado para poder hacer clic? */
function necesitaMenu(paso) {
  const ancla = anclaDePaso(paso)
  return !!ancla && (ancla === 'menu' || ancla.startsWith('menu-'))
}

async function sincronizar() {
  const paso = asistente.paso
  if (!paso) return

  const ancla = anclaActual.value

  // Si el objetivo está en el menú, desplegamos el mega-menú para que el
  // enlace exista y esté visible antes de resaltarlo. En caso contrario el
  // menú se cierra (igual que al hacer clic en un elemento del menú).
  if (ancla === 'menu' || ancla.startsWith('menu-')) {
    general.menuAbierto = true
  } else {
    general.menuAbierto = false
  }

  await nextTick()
  await enfocar(ancla)
  // `forzar`: al cambiar de paso el objetivo es nuevo y hay que enmarcarlo.
  ubicar(ancla, true)
  // preventScroll: enfocar la tarjeta no debe desplazar la página.
  tarjetaRef.value?.focus?.({ preventScroll: true })
}

function avanzar() {
  if (pasoRequiereClick.value) return
  if (asistente.esUltimoPaso) {
    general.menuAbierto = false
    asistente.terminarTour()
    return
  }

  // El menú se cierra al instante si el paso siguiente no lo necesita.
  const destino = asistente.pasosVisibles[asistente.pasoActual + 1]
  if (destino && !necesitaMenu(destino)) general.menuAbierto = false

  asistente.siguientePaso()
}

function retroceder() {
  const destino = asistente.pasosVisibles[asistente.pasoActual - 1]
  if (destino && !necesitaMenu(destino)) general.menuAbierto = false

  asistente.pasoAnterior()
}

/** Reposiciona la tarjeta si el usuario pide volver a ver el objetivo. */
function abrirSeccion() {
  sincronizar()
}

watch(
  () => asistente.mostrarBienvenida,
  async (visible) => {
    if (!visible) return
    await nextTick()
    botonComenzar.value?.$el?.focus?.({ preventScroll: true })
  },
)

// Escuchar scroll/resize SOLO mientras el recorrido está activo: fuera del
// tutorial la navegación normal no debe provocar ningún resaltado.
function escucharPantalla() {
  window.addEventListener('resize', reposicionar)
  window.addEventListener('scroll', reposicionar, true)
}

function dejarDeEscuchar() {
  window.removeEventListener('resize', reposicionar)
  window.removeEventListener('scroll', reposicionar, true)
}

watch(
  () => asistente.tourActivo,
  async (activo) => {
    if (!activo) {
      quitarResaltado()
      general.menuAbierto = false
      dejarDeEscuchar()
      return
    }
    escucharPantalla()
    await sincronizar()
  },
)

watch(() => asistente.pasoActual, sincronizar)
watch(() => route.name, async () => {
  if (!asistente.tourActivo) return
  general.menuAbierto = false
  await sincronizar()
})

/**
 * Reposiciona al cambiar el tamaño o la posición de la página.
 * Guarda de seguridad: si el tour no está activo, NO se pinta nada, aunque un
 * evento suelto llegue fuera del recorrido.
 */
function reposicionar() {
  if (!asistente.tourActivo || !asistente.paso) return
  ubicar()
}

onMounted(() => {
  if (asistente.tourActivo) {
    escucharPantalla()
    sincronizar()
  }
})

onBeforeUnmount(() => {
  quitarResaltado()
  dejarDeEscuchar()
})
</script>

<template>
  <Teleport to="body">
    <!-- ================= BIENVENIDA ================= -->
    <div
      v-if="asistente.mostrarBienvenida"
      class="tour-capa tour-capa--centro"
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenida al recorrido de LAB_FICAT"
    >
      <div class="tour-bienvenida">
        <AvatarAsistente :tamaño="56" />
        <div class="tour-bienvenida__kicker">Recorrido guiado</div>
        <h2>¡Bienvenido a LAB_FICAT!</h2>
        <p>
          Te mostraré paso a paso cada sección de la aplicación y qué puedes hacer en ella.
          Si prefieres explorar por tu cuenta, puedes omitir el recorrido y abrirme cuando
          tengas una pregunta.
        </p>
        <div class="tour-bienvenida__acciones">
          <q-btn
            ref="botonComenzar"
            unelevated
            no-caps
            color="primary"
            icon="play_arrow"
            label="Comenzar recorrido"
            @click="asistente.comenzarTour()"
          />
          <q-btn flat no-caps label="Omitir" @click="asistente.omitirTour()" />
        </div>
        <small>Solo necesitas unos minutos.</small>
      </div>
    </div>

    <!-- ================= PASOS ================= -->
    <div
      v-else-if="asistente.tourActivo && asistente.paso"
      class="tour-capa"
      role="dialog"
      aria-modal="true"
      :aria-label="`Paso ${asistente.pasoActual + 1} del recorrido: ${asistente.paso.titulo}`"
    >
      <div class="tour-capa__fondo" aria-hidden="true" />

      <div
        ref="tarjetaRef"
        class="tour-tarjeta"
        tabindex="-1"
        :style="tarjetaEstilo"
        @keydown.esc="asistente.omitirTour()"
      >
        <div class="tour-tarjeta__barra">
          <span class="tour-tarjeta__contador">
            Paso {{ asistente.pasoActual + 1 }} de {{ asistente.pasosVisibles.length }}
          </span>
          <q-btn
            flat
            dense
            round
            icon="close"
            color="primary"
            aria-label="Omitir recorrido"
            @click="asistente.omitirTour()"
          />
        </div>

        <div class="tour-tarjeta__progreso" aria-hidden="true">
          <span :style="{ width: `${progreso}%` }" />
        </div>

        <div class="tour-tarjeta__contenido">
          <h3>{{ asistente.paso.titulo }}</h3>

          <!-- FASE 1 — Solo pide el clic en el menú: sin texto largo. -->
          <template v-if="pasoRequiereClick">
            <div class="tour-tarjeta__pista">
              <q-icon name="touch_app" size="18px" />
              <span>
                Haz clic en <strong>{{ etiquetaMenu }}</strong> en el menú para ver
                la explicación de esta sección.
              </span>
            </div>
            <p class="tour-tarjeta__nota">
              Al entrar, la explicación aparecerá sola: no hace falta pulsar
              «Siguiente».
            </p>
          </template>

          <!-- FASE 2 — Explicación completa de la sección ya enmarcada. -->
          <template v-else>
            <p>{{ asistente.paso.texto }}</p>

            <ul v-if="asistente.paso.lista?.length" class="tour-tarjeta__lista">
              <li v-for="(item, i) in asistente.paso.lista" :key="i">{{ item }}</li>
            </ul>

            <div v-if="asistente.paso.instrucciones?.length" class="tour-tarjeta__como">
              <div class="tour-tarjeta__como-titulo">
                <q-icon name="format_list_numbered" size="16px" />
                <span>Cómo se hace</span>
              </div>
              <ol class="tour-tarjeta__pasos">
                <li v-for="(instruccion, i) in asistente.paso.instrucciones" :key="i">
                  {{ instruccion }}
                </li>
              </ol>
            </div>
          </template>
        </div>

        <div class="tour-tarjeta__acciones">
          <q-btn flat dense no-caps label="Omitir" @click="asistente.omitirTour()" />
          <q-space />
          <q-btn
            v-if="asistente.pasoActual > 0"
            flat
            dense
            no-caps
            icon="arrow_back"
            label="Anterior"
            @click="retroceder"
          />
          <q-btn
            unelevated
            dense
            no-caps
            color="primary"
            :disable="pasoRequiereClick"
            :icon-right="asistente.esUltimoPaso ? 'check' : 'arrow_forward'"
            :label="asistente.esUltimoPaso ? 'Finalizar' : 'Siguiente'"
            @click="avanzar"
          />
        </div>

        <q-btn
          v-if="asistente.paso.ruta && !pasoRequiereClick && asistente.paso.ancla"
          flat
          dense
          no-caps
          icon="open_in_new"
          label="Ver esta sección"
          class="tour-tarjeta__abrir"
          @click="abrirSeccion"
        />
      </div>
    </div>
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
  position: fixed;
  z-index: 2; // dentro de .tour-capa (5000): por encima del fondo y del resaltado
  pointer-events: auto;
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  border-radius: 18px;
  background: #fff;
  border: 1px solid #d4e5d5;
  box-shadow: 0 24px 65px rgba(9, 30, 16, 0.42);
  outline: none;
  animation: tour-aparece 0.2s ease-out both;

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
