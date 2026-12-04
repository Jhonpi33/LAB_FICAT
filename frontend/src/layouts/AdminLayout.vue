<script setup>
/**
 * /layouts/AdminLayout.vue
 * Plantilla ÚNICA de la aplicación interna (con sesión).
 * El login, el seguimiento y la encuesta NO usan este layout.
 *
 * Diseño: cabecera blanca y limpia (estilo SaaS) con acentos en el verde de
 * marca, mega-menú desplegable a todo el ancho y pie de página con los datos
 * del entorno.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { get } from '@/services/api.service'
import { useGeneralStore } from '@/store/General'
import { OPCIONES_MENU } from '@/data/menu'
import { useAuthStore } from '@/store/Auth'
import { useAsistenteStore } from '@/store/Asistente'
import { useNotificar } from '@/composables/useNotificar'
import { formatDateTime } from '@/utils/formatDate'
import { mostrarSalpicadura } from '@/splash/controlador'
import AsistenteFlotante from '@/components/Asistente/AsistenteFlotante.vue'
import TourGuiado from '@/components/Asistente/TourGuiado.vue'
import logoSena from '@/assets/logo-labficat.png'

const general = useGeneralStore()
const auth = useAuthStore()
const asistente = useAsistenteStore()
const route = useRoute()
const router = useRouter()
const { notificarInfo } = useNotificar()

/**
 * BADGE DE NOTIFICACIONES PENDIENTES:
 * consulta la bandeja (GET /notificaciones?estado=pendiente) al entrar, al
 * cambiar de página y cada 30 segundos.
 */
const pendientes = ref(0)
let timerNotificaciones = null
let temporizadorSplash = null
let animacionMenu = null
const usarAnime = ref(false)

/** Rebote suave de los círculos del mega-menú (anime.js vía CDN, sin npm). */
async function animarCirculos() {
  try {
    const { waapi, spring, stagger } = await import(/* @vite-ignore */ 'https://esm.sh/animejs')
    animacionMenu?.cancel?.()
    animacionMenu = waapi.animate('.megamenu .circle', {
      y: [0, -12, 0],
      ease: spring({ stiffness: 120, damping: 16 }),
      delay: stagger(60),
      loop: false,
    })
    usarAnime.value = true
  } catch {
    // Sin conexión se usa la animación CSS de respaldo.
    usarAnime.value = false
  }
}

function detenerAnimacion() {
  animacionMenu?.cancel?.()
  animacionMenu = null
}

watch(
  () => general.menuAbierto,
  async (abierto) => {
    detenerAnimacion()
    if (!abierto) return
    await nextTick()
    await animarCirculos()
  },
)

/**
 * El tutorial se abre después de la pantalla de salpicadura: si se mostrara
 * antes, quedaría tapado por su z-index (2147483000).
 */
function esperarSplash() {
  return new Promise((resolver) => {
    function verificar() {
      if (!document.getElementById('salpicadura')) {
        resolver()
        return
      }
      temporizadorSplash = setTimeout(verificar, 120)
    }
    verificar()
  })
}

const cargarPendientes = async () => {
  if (!auth.esStaff) return
  try {
    const lista = await get('/notificaciones?estado=pendiente')
    pendientes.value = lista.length
  } catch {
    // Silencioso: si la API no responde, el badge simplemente no se actualiza.
  }
}

/**
 * BANDEJA RÁPIDA DE LA CAMPANA:
 * al abrir el menú se consultan las notificaciones más recientes (sin importar
 * el estado) para mostrarlas en el cuadro estilo YouTube/Facebook.
 */
const notificacionesRecientes = ref([])
const cargandoBandeja = ref(false)
const menuNotificaciones = ref(false)

const TIPO_INFO = {
  cambio_etapa: { icono: 'swap_horiz', color: 'blue' },
  incidencia: { icono: 'report_problem', color: 'orange' },
  cambio_fecha: { icono: 'event', color: 'purple' },
  resultados_disponibles: { icono: 'fact_check', color: 'green' },
  conservacion: { icono: 'ac_unit', color: 'cyan' },
  otro: { icono: 'mail', color: 'grey' },
}

const infoTipo = (tipo) => TIPO_INFO[tipo] || TIPO_INFO.otro

const cargarBandeja = async () => {
  if (!auth.esStaff) return
  cargandoBandeja.value = true
  try {
    const lista = await get('/notificaciones')
    notificacionesRecientes.value = lista.slice(0, 6)
  } catch {
    // Silencioso: el menú muestra su estado vacío.
    notificacionesRecientes.value = []
  } finally {
    cargandoBandeja.value = false
  }
}

const verTodasLasNotificaciones = () => {
  menuNotificaciones.value = false
  router.push({ name: 'notificaciones' })
}

/** Fecha amigable para la bandeja rápida: "Hace 5 min", "Hace 2 h"... */
const tiempoRelativo = (fecha) => {
  if (!fecha) return ''
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000)
  if (minutos < 1) return 'Ahora'
  if (minutos < 60) return `Hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `Hace ${horas} h`
  const dias = Math.floor(horas / 24)
  if (dias < 7) return `Hace ${dias} d`
  return formatDateTime(fecha)
}

onMounted(() => {
  cargarPendientes()
  timerNotificaciones = setInterval(cargarPendientes, 30000)

  esperarSplash().then(() => {
    if (auth.estaAutenticado) asistente.configurar(auth.rol)
  })
})

onBeforeUnmount(() => {
  clearInterval(timerNotificaciones)
  clearTimeout(temporizadorSplash)
  detenerAnimacion()
})

watch(() => route.name, () => {
  general.menuAbierto = false
  cargarPendientes()
})

const salir = () => {
  auth.cerrarSesion()

  // --- PANTALLA DE CARGA — 3.er USO ----------------------------------------
  // Sale aquí para cubrir la transición al login: se queda en pantalla hasta
  // que la ruta esté resuelta.
  // Sin `apiUrl` NO se llama a /health (no aporta nada al salir), así que
  // dura el mínimo de 1 s. El aviso se emite al FINAL: mientras la pintura
  // cubre la pantalla no se llegaría a ver.
  mostrarSalpicadura({
    router,
    contexto: { estado: 'Cerrando la sesión…' },
    alTerminar: () => notificarInfo('Sesión cerrada'),
  })

  router.push({ name: 'login' })
}

const menuVisible = computed(() =>
  OPCIONES_MENU
    .filter((o) => (!o.soloAdmin || auth.esAdmin) && (!o.soloStaff || auth.esStaff))
    .map((o) => (o.name === 'notificaciones' ? { ...o, badge: pendientes.value } : o)),
)

function irA(opcion) {
  general.menuAbierto = false
  if (route.name !== opcion.name) router.push({ name: opcion.name })
}

const tituloSeccion = computed(() => route.meta?.titulo || 'Panel')

const etiquetaRol = computed(() => {
  if (auth.esAdmin) return 'Administrador'
  if (auth.rol === 'encargado') return 'Encargado'
  return auth.rol || ''
})

/** Iniciales para el avatar del usuario (hasta 2). */
const iniciales = computed(() => {
  const nombre = auth.nombreUsuario || ''
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
})
</script>

<template>
  <q-layout view="lHh Lpr lFf">
    <!-- ================= CABECERA (blanca, estilo SaaS) ================= -->
    <q-header class="cabecera" data-tour="cabecera">
      <q-toolbar class="q-px-md">
        <q-btn
          v-if="auth.estaAutenticado"
          flat
          dense
          round
          icon="menu"
          aria-label="Abrir menú"
          class="boton-menu boton-menu--hamburguesa q-mr-sm"
          :aria-expanded="general.menuAbierto"
          @click="general.alternarMenu()"
        />

        <q-toolbar-title class="titulo-cabecera">
          <span class="marca-cabecera">LABFICAT</span>
          <q-icon name="chevron_right" size="16px" class="separador-cabecera" />
          <span class="seccion-cabecera">{{ tituloSeccion }}</span>
        </q-toolbar-title>

        <q-space />

        <template v-if="auth.estaAutenticado">
          <!-- Acceso directo al tutorial (estilo "Ayuda" de Loggro) -->
          <q-btn
            flat
            dense
            round
            icon="help_outline"
            aria-label="Guía rápida"
            class="boton-menu q-mr-sm"
            @click="asistente.reiniciarTour()"
          >
            <q-tooltip>Guía rápida de la aplicación</q-tooltip>
          </q-btn>

          <!-- Campana: abre la bandeja rápida (estilo YouTube/Facebook) -->
          <q-btn
            v-if="auth.esStaff"
            flat
            dense
            round
            icon="notifications"
            aria-label="Notificaciones"
            class="boton-menu q-mr-sm boton-campana"
          >
            <q-badge v-if="pendientes" floating color="negative" :label="pendientes > 99 ? '99+' : pendientes" />

            <q-menu
              v-model="menuNotificaciones"
              anchor="bottom right"
              self="top right"
              :offset="[0, 12]"
              class="menu-notificaciones"
              @before-show="cargarBandeja"
            >
              <div class="menu-notificaciones__cabecera">
                <span class="menu-notificaciones__titulo">Notificaciones</span>
                <q-badge v-if="pendientes" color="negative" class="q-ml-sm" :label="`${pendientes} pendiente(s)`" />
              </div>

              <q-separator />

              <div v-if="cargandoBandeja" class="menu-notificaciones__estado">
                <q-spinner color="primary" size="26px" />
                <span>Cargando notificaciones...</span>
              </div>

              <q-list v-else-if="notificacionesRecientes.length" class="menu-notificaciones__lista">
                <q-item v-for="notificacion in notificacionesRecientes" :key="notificacion._id" class="menu-notificaciones__item">
                  <q-item-section avatar>
                    <q-avatar size="38px" :color="`${infoTipo(notificacion.tipo).color}-1`" :text-color="`${infoTipo(notificacion.tipo).color}-9`">
                      <q-icon :name="infoTipo(notificacion.tipo).icono" size="20px" />
                    </q-avatar>
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="menu-notificaciones__asunto">{{ notificacion.asunto }}</q-item-label>
                    <q-item-label caption lines="2" class="menu-notificaciones__mensaje">
                      {{ notificacion.mensaje }}
                    </q-item-label>
                    <q-item-label caption class="menu-notificaciones__fecha">
                      {{ tiempoRelativo(notificacion.fecha_programada) }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side top>
                    <q-badge
                      :color="notificacion.estado === 'fallida' ? 'red-2' : notificacion.estado === 'pendiente' ? 'orange-2' : 'green-2'"
                      :text-color="notificacion.estado === 'fallida' ? 'red-10' : notificacion.estado === 'pendiente' ? 'orange-10' : 'green-10'"
                      :label="notificacion.estado === 'fallida' ? 'Fallida' : notificacion.estado === 'pendiente' ? 'Pendiente' : 'Enviada'"
                    />
                  </q-item-section>
                </q-item>
              </q-list>

              <div v-else class="menu-notificaciones__estado menu-notificaciones__estado--vacio">
                <q-icon name="notifications_none" size="40px" color="grey-4" />
                <span>No hay notificaciones recientes</span>
              </div>

              <q-separator />

              <q-item clickable class="menu-notificaciones__ver-todas" @click="verTodasLasNotificaciones">
                <q-item-section class="text-center text-primary text-weight-bold">
                  Ver todas las notificaciones
                </q-item-section>
                <q-item-section side>
                  <q-icon name="arrow_forward" size="18px" color="primary" />
                </q-item-section>
              </q-item>
            </q-menu>
          </q-btn>

          <!-- Usuario: avatar + nombre + rol -->
          <div class="usuario">
            <q-avatar size="34px" class="avatar-usuario">{{ iniciales }}</q-avatar>
            <div class="usuario__datos gt-xs">
              <div class="usuario__nombre">{{ auth.nombreUsuario }}</div>
              <div class="usuario__rol">{{ etiquetaRol }}</div>
            </div>
          </div>

          <q-separator vertical class="q-mx-sm separador-cabecera-vertical" />

          <q-btn
            flat
            dense
            round
            icon="logout"
            aria-label="Cerrar sesión"
            class="boton-menu"
            @click="salir"
          >
            <q-tooltip>Cerrar sesión</q-tooltip>
          </q-btn>
        </template>

        <q-btn v-else flat dense no-caps icon="login" label="Entrar" class="boton-menu" :to="{ name: 'login' }" />
      </q-toolbar>

      <!-- ================= MEGA-MENÚ (DESPLEGABLE A TODO EL ANCHO) ================= -->
      <Transition name="megamenu">
        <nav
          v-if="general.menuAbierto && auth.estaAutenticado"
          class="megamenu"
          :class="{ 'anime-activo': usarAnime }"
          aria-label="Menú principal"
          data-tour="menu"
        >
          <div class="megamenu__inner">
            <div class="megamenu__opciones">
              <button
                v-for="(opcion, index) in menuVisible"
                :key="opcion.name"
                type="button"
                class="megamenu__enlace"
                :class="{ 'megamenu__enlace--activo': route.name === opcion.name }"
                :data-tour="`menu-${opcion.name}`"
                :style="{ '--i': index }"
                @click="irA(opcion)"
              >
                <span class="circle"><q-icon :name="opcion.icono" size="16px" /></span>
                <span>{{ opcion.titulo }}</span>
                <q-icon v-if="opcion.badge" name="circle" size="7px" color="negative" />
              </button>
            </div>
          </div>
        </nav>
      </Transition>
    </q-header>

    <q-page-container>
      <router-view v-slot="{ Component, route: pagina }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="pagina.name || pagina.path" />
        </Transition>
      </router-view>
    </q-page-container>

    <!-- ================= PIE DE PÁGINA ================= -->
    <q-footer class="pie">
      <div class="pie__izq">
        <img :src="logoSena" alt="Logo LABFICAT" width="16" height="16" />
        <span>LABFICAT · Laboratorio de Alimentos y Grasas — SENA</span>
      </div>
      <div class="pie__der">
        <span class="pie__item">
          <q-icon name="dns" size="13px" />
          {{ general.urlApi }}
        </span>
        <span class="pie__separador">·</span>
        <span class="pie__item">
          <q-icon name="schedule" size="13px" />
          {{ general.ultimaSincronizacion ? formatDateTime(general.ultimaSincronizacion) : 'sin sincronizar' }}
        </span>
      </div>
    </q-footer>

    <!-- Asistente y recorrido guiado: solo en el área autenticada -->
    <AsistenteFlotante v-if="auth.estaAutenticado" />
    <TourGuiado v-if="auth.estaAutenticado" />
  </q-layout>
</template>

<style scoped lang="scss">
// =============================================================================
// Cabecera blanca limpia (estilo SaaS) + pie de página con datos del entorno.
// =============================================================================

// --- Cabecera ------------------------------------------------------------------
.cabecera {
  position: relative;
  background: rgba(255, 255, 255, 0.94);
  color: #14261a;
  border-bottom: 1px solid #e4e9e4;
  box-shadow: 0 8px 26px rgba(25, 55, 36, 0.055);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);

  &::after {
    content: '';
    position: absolute;
    inset: auto 0 -1px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(46, 125, 50, 0.38), transparent);
  }
}

.cabecera :deep(.q-toolbar) {
  min-height: 68px;
  padding-inline: clamp(14px, 2vw, 28px);
}

.marca-cabecera {
  font-weight: 900;
  font-size: 0.92rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #2e7d32;
  transition: letter-spacing 0.25s ease, color 0.25s ease;

  &:hover {
    letter-spacing: 0.12em;
    color: #1b5e20;
  }
}

.separador-cabecera {
  color: #c2cbc3;
}

.seccion-cabecera {
  font-size: 0.92rem;
  font-weight: 600;
  color: #4d594f;
}

.titulo-cabecera {
  display: flex;
  align-items: center;
  gap: 6px;
}

.boton-menu {
  color: #4d594f;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: rgba(46, 125, 50, 0.08);
    color: #2e7d32;
  }
}

.separador-cabecera-vertical {
  background: #eef1ee;
}

// main.scss reserva una franja fija para el scrollbar (`scrollbar-gutter:
// stable`); en páginas sin scroll esa franja queda vacía a la derecha de la
// cabecera, el contenido y el pie. Aquí se desactiva para que todo llegue
// hasta el borde (si la página sí tiene scroll, el scrollbar aparece normal).
:global(html) {
  scrollbar-gutter: auto;
}

// --- Bandeja rápida de notificaciones (campana) --------------------------------
.menu-notificaciones {
  width: 380px;
  max-width: calc(100vw - 24px);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 18px 48px rgba(20, 38, 26, 0.18);
}

.menu-notificaciones__cabecera {
  display: flex;
  align-items: center;
  padding: 14px 18px;
  background: #fff;
}

.menu-notificaciones__titulo {
  font-size: 15px;
  font-weight: 800;
  color: #14261a;
}

.menu-notificaciones__lista {
  max-height: 360px;
  overflow-y: auto;
  padding: 4px 0;
}

.menu-notificaciones__item {
  align-items: flex-start;
  padding: 10px 16px;

  &:hover {
    background: #f4f9f4;
  }
}

.menu-notificaciones__asunto {
  font-size: 13px;
  font-weight: 700;
  color: #1c2b20;
  white-space: normal;
  line-height: 1.3;
}

.menu-notificaciones__mensaje {
  font-size: 12px;
  color: #6c7a6f;
  margin-top: 2px;
}

.menu-notificaciones__fecha {
  font-size: 11px;
  color: #93a096;
  margin-top: 4px;
}

.menu-notificaciones__estado {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 18px;
  font-size: 13px;
  color: #8a978d;
}

.menu-notificaciones__estado--vacio {
  padding: 34px 18px;
}

.menu-notificaciones__ver-todas {
  padding: 12px 16px;
  color: #2e7d32;

  &:hover {
    background: #edf7ee;
  }
}

// Usuario en la cabecera
.usuario {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 10px 5px 5px;
  border: 1px solid #edf1ed;
  border-radius: 999px;
  background: rgba(248, 251, 248, 0.82);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: #d3e5d4;
    box-shadow: 0 4px 14px rgba(27, 94, 32, 0.08);
  }
}

.avatar-usuario {
  background: linear-gradient(145deg, #e6f5e8, #c9e8ce);
  color: #155b2b;
  font-weight: 800;
  font-size: 13px;
  letter-spacing: 0.5px;
}

.usuario__datos {
  line-height: 1.15;
}

.usuario__nombre {
  font-size: 13px;
  font-weight: 700;
  color: #14261a;
}

.usuario__rol {
  font-size: 11px;
  color: #8a978d;
}

// --- Mega-menú desplegable a todo el ancho ---------------------------------------
.boton-menu--hamburguesa[aria-expanded='true'] {
  background: rgba(46, 125, 50, 0.12);
  color: #1b5e20;
}

.megamenu {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 3000;
  background: rgba(255, 255, 255, 0.98);
  border-bottom: 1px solid #dce8dd;
  box-shadow: 0 26px 60px rgba(16, 42, 18, 0.22);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);

  // Dos zonas: el plano de opciones (llena el ancho) y la tarjeta a la derecha.
  &__inner {
    display: flex;
    align-items: stretch;
    gap: clamp(10px, 1.4vw, 18px);
    max-width: 1440px;
    margin: 0 auto;
    padding: clamp(10px, 1.4vw, 16px) clamp(12px, 2vw, 26px);
  }

  // Cada fila se reparte el sobrante: ninguna fila queda con hueco al final.
  &__opciones {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    flex: 1 1 auto;
    gap: 4px 6px;
    min-width: 0;
  }

  &__enlace {
    display: flex;
    align-items: center;
    gap: 9px;
    flex: 1 1 190px;
    min-height: 40px;
    padding: 5px 9px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: #4d594f;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 650;
    text-align: left;
    cursor: pointer;
    transition: color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;

    .circle {
      display: grid;
      flex: none;
      place-items: center;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #eaf5eb;
      color: #2e7d32;
      transition: transform 0.18s ease;
    }

    &:hover,
    &:focus-visible {
      background: #f0f7f0;
      color: #1b5e20;
      outline: none;

      .circle {
        transform: scale(1.08);
      }
    }

    &--activo {
      background: #e8f5e9;
      color: #17632e;
      box-shadow: inset 3px 0 0 #2e7d32;

      .circle {
        background: #cfe7d2;
        color: #17632e;
      }
    }
  }

}

// --- Cortina: el menú baja desde la cabecera cubriendo todo el ancho -------------
.megamenu-enter-active {
  transition: clip-path 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;

  .megamenu__inner {
    transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.megamenu-leave-active {
  transition: clip-path 0.28s cubic-bezier(0.55, 0, 0.65, 0.2), opacity 0.2s ease;
}

.megamenu-enter-from {
  opacity: 0.9;
  clip-path: inset(0 0 100% 0);

  .megamenu__inner {
    transform: translateY(-8px);
  }
}

.megamenu-leave-to {
  opacity: 0;
  clip-path: inset(0 0 100% 0);
}

// Respaldo si anime.js no está disponible: rebote suave y escalonado.
.megamenu:not(.anime-activo) .circle {
  animation: menu-circulo 0.6s ease-out both;
  animation-delay: calc(var(--i) * 60ms);
}

@keyframes menu-circulo {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-12px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .megamenu-enter-active,
  .megamenu-leave-active,
  .megamenu-enter-active .megamenu__inner {
    transition: opacity 0.15s ease;
  }

  .megamenu-enter-from {
    clip-path: none;

    .megamenu__inner {
      transform: none;
    }
  }
}

// --- Pie de página ------------------------------------------------------------------
.pie {
  background: rgba(255, 255, 255, 0.9);
  color: #7d8a80;
  border-top: 1px solid #e4e9e4;
  padding: 8px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  min-height: auto;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.pie__izq {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: #4d594f;
}

.pie__der {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pie__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: min(38vw, 360px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pie__separador {
  color: #c2cbc3;
}

@media (max-width: 768px) {

  .menu-notificaciones__item {
    padding: 10px 14px;
  }

  .menu-notificaciones__item :deep(.q-avatar) {
    width: 34px !important;
    height: 34px !important;
  }

  .cabecera :deep(.q-toolbar) {
    min-height: 60px;
    padding-inline: 12px;
  }

  .titulo-cabecera {
    min-width: 0;
  }

  .seccion-cabecera {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (max-width: 720px) {
  .megamenu__inner {
    flex-direction: column;
    max-height: calc(100vh - 80px);
    overflow-y: auto;
  }

  .megamenu__opciones {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {

  .menu-notificaciones {
    width: calc(100vw - 32px);
    max-width: calc(100vw - 32px) !important;
  }

  .menu-notificaciones__item {
    padding: 10px 12px;
  }

  .menu-notificaciones__item :deep(.q-avatar) {
    width: 32px !important;
    height: 32px !important;
  }

  .menu-notificaciones__item :deep(.q-badge) {
    font-size: 10px;
    padding: 4px 6px;
  }

  .seccion-cabecera {
    font-size: 0.82rem;
  }

  .pie {
    padding: 10px 14px;
  }

  .pie__der {
    width: 100%;
    flex-wrap: wrap;
  }

  .pie__item {
    max-width: 78vw;
  }
}

@media (max-width: 480px) {

  .menu-notificaciones__item {
    padding: 10px;
  }

  .menu-notificaciones__item :deep(.q-avatar) {
    width: 30px !important;
    height: 30px !important;
  }

  .menu-notificaciones__item :deep(.q-badge) {
    font-size: 9.5px;
    padding: 3px 5px;
  }

  .megamenu__opciones {
    grid-template-columns: 1fr;
  }

  .cabecera :deep(.q-toolbar) {
    min-height: 56px;
    padding-inline: 10px;
  }
}

@media (max-width: 360px) {

  .menu-notificaciones__item {
    padding: 9px 8px;
  }

  .menu-notificaciones__item :deep(.q-avatar) {
    width: 28px !important;
    height: 28px !important;
  }

  .menu-notificaciones__item :deep(.q-badge) {
    font-size: 9px;
    padding: 3px 5px;
  }

  .cabecera :deep(.q-toolbar) {
    padding-inline: 8px;
  }

  .cabecera :deep(.q-btn.q-mr-sm) {
    margin-right: 2px;
  }

  .marca-cabecera {
    font-size: 0.85rem;
    letter-spacing: 0.04em;
  }

  .seccion-cabecera {
    font-size: 0.8rem;
  }

  .menu-notificaciones {
    width: calc(100vw - 16px);
    max-width: calc(100vw - 16px) !important;
  }

  .pie {
    padding: 8px 10px;
  }

  .pie__izq {
    min-width: 0;
  }

  .pie__izq span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pie__der {
    width: 100%;
    flex-wrap: wrap;
    row-gap: 2px;
  }

  .pie__item {
    max-width: 100%;
  }
}

@media (max-width: 300px) {

  .menu-notificaciones__item {
    padding: 8px;
  }

  .menu-notificaciones__item :deep(.q-avatar) {
    width: 26px !important;
    height: 26px !important;
  }

  .menu-notificaciones__item :deep(.q-badge) {
    font-size: 9px;
    padding: 2px 4px;
  }

  .menu-notificaciones__mensaje {
    font-size: 11px;
  }

  :global(body) {
    min-width: 0;
  }

  :global(html) {
    overflow-x: clip;
  }

  .q-page :deep(.skyline__escena) {
    contain: paint;
  }

  .cabecera :deep(.q-toolbar) {
    min-height: 54px;
    padding-inline: 6px;
  }

  .cabecera :deep(.q-btn.q-mr-sm) {
    margin-right: 1px;
  }

  .titulo-cabecera {
    gap: 4px;
  }

  .marca-cabecera {
    font-size: 0.8rem;
    letter-spacing: 0.02em;
  }

  .seccion-cabecera {
    font-size: 0.78rem;
  }

  .q-page :deep(.donut-contenedor) {
    width: 120px;
    height: 120px;
  }

  :deep(.grafica-scroll .grafica-area) {
    min-width: 0;
    max-width: 100%;
    height: auto;
  }
}
</style>
