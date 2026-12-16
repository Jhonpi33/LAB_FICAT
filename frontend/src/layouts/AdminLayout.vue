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

import { get, put } from '@/services/api.service'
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
const ahora = ref(new Date())
let timerNotificaciones = null
let timerReloj = null
let temporizadorSplash = null
let animacionMenu = null
const usarAnime = ref(false)
let temporizadorCierreMenu = null
const menuPausadoPorSeleccion = ref(false)

function abrirMenuHover() {
  if (!menuPausadoPorSeleccion.value && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    clearTimeout(temporizadorCierreMenu)
    // Intención de uso: solo se abre si el cursor se queda ~0,4 s. Al pasar de
    // camino hacia la tabla ya no se despliega ni tapa la información.
    temporizadorCierreMenu = setTimeout(() => { general.menuAbierto = true }, 400)
  }
}

function alternarNavMovil() {
  if (window.matchMedia('(max-width: 720px)').matches) general.menuAbierto = !general.menuAbierto
}

// Al sacar el cursor el menú se recoge casi de inmediato (antes esperaba 2 s
// y tapaba la información de la pantalla). Si el foco quedó en un botón por
// un clic con el ratón, se suelta para que :focus no lo mantenga abierto.
function programarCierreMenu(evento) {
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    clearTimeout(temporizadorCierreMenu)
    const rail = evento?.currentTarget
    temporizadorCierreMenu = setTimeout(() => {
      general.menuAbierto = false
      menuPausadoPorSeleccion.value = false
      const activo = document.activeElement
      if (evento?.type === 'mouseleave' && rail?.contains(activo) && !activo.matches(':focus-visible')) activo.blur()
    }, 150)
  }
}

function reactivarMenuHover() {
  menuPausadoPorSeleccion.value = false
  abrirMenuHover()
}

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

function configurarAsistente() {
  asistente.configurar(auth.usuario, {
    guardarTutorial: async () => {
      const id = auth.usuario?.id
      const respuesta = await put('/auth/tutorial')
      if (auth.usuario?.id === id) auth.usuario.tutorial = respuesta.datos
    },
  })
}
watch(() => [auth.usuario?.id, auth.rol, auth.usuario?.permiso_editar], () => {
  if (auth.estaAutenticado) configurarAsistente()
})

onMounted(() => {
  cargarPendientes()
  timerNotificaciones = setInterval(cargarPendientes, 30000)
  timerReloj = setInterval(() => { ahora.value = new Date() }, 60000)

  esperarSplash().then(() => {
    if (auth.estaAutenticado) configurarAsistente()
  })
})

onBeforeUnmount(() => {
  clearInterval(timerNotificaciones)
  clearInterval(timerReloj)
  clearTimeout(temporizadorSplash)
  clearTimeout(temporizadorCierreMenu)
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
const gruposMenu = computed(() => {
  const grupos = [
    { titulo: 'General', nombres: ['panel'] },
    { titulo: 'Gestión', nombres: ['clientes', 'solicitudes', 'cotizaciones', 'pagos', 'facturas'] },
    { titulo: 'Laboratorio', nombres: ['muestras', 'parametros', 'resultados', 'incidencias', 'informes', 'disposiciones'] },
    { titulo: 'Comunicación', nombres: ['notificaciones', 'seguimiento'] },
    { titulo: 'Administración', nombres: ['usuarios'] },
  ]
  return grupos.map(grupo => ({
    ...grupo,
    opciones: grupo.nombres.map(name => menuVisible.value.find(o => o.name === name)).filter(Boolean),
  })).filter(grupo => grupo.opciones.length)
})

function irA(opcion) {
  general.menuAbierto = false
  menuPausadoPorSeleccion.value = true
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

    </q-header>

    <Transition name="nav-rail">
      <aside
        v-if="auth.estaAutenticado"
        class="nav-rail"
        :class="{ 'nav-rail--expandido': general.menuAbierto }"
        aria-label="Navegación principal"
        data-tour="menu"
        @mouseenter="reactivarMenuHover"
        @pointerenter="reactivarMenuHover"
        @mouseleave="programarCierreMenu"
        @focusin="abrirMenuHover"
        @focusout="programarCierreMenu"
        @click="alternarNavMovil"
      >
        <button class="nav-rail__marca" type="button" aria-label="Abrir navegación" @click="alternarNavMovil">
          <img :src="logoSena" alt="" />
          <span class="nav-rail__marca-texto"><strong>LABFICAT</strong><small>Laboratorio de alimentos</small></span>
          <q-icon name="keyboard_double_arrow_right" class="nav-rail__expandir" size="18px" />
        </button>
        <nav class="nav-rail__grupos">
          <section v-for="grupo in gruposMenu" :key="grupo.titulo" class="nav-rail__grupo">
            <div class="nav-rail__grupo-titulo">{{ grupo.titulo }}</div>
            <button v-for="(opcion, index) in grupo.opciones" :key="opcion.name" type="button"
              class="nav-rail__enlace" :class="{ 'nav-rail__enlace--activo': route.name === opcion.name }"
              :aria-label="opcion.titulo" :aria-current="route.name === opcion.name ? 'page' : undefined"
              :data-tour="`menu-${opcion.name}`" :style="{ '--i': index }" @click="irA(opcion)">
              <span class="nav-rail__icono"><q-icon :name="opcion.icono" size="20px" /></span>
              <span class="nav-rail__texto">{{ opcion.titulo }}</span>
              <q-badge v-if="opcion.badge" color="negative" rounded :label="opcion.badge" class="nav-rail__badge" />
              <q-tooltip v-if="!general.menuAbierto" anchor="center right" self="center left" :offset="[10, 0]" :delay="150" class="nav-rail-tooltip">{{ opcion.titulo }}</q-tooltip>
            </button>
          </section>
        </nav>
        <div class="nav-rail__pie"><q-icon name="science" size="18px" /><span>Laboratorio · SENA</span></div>
      </aside>
    </Transition>

    <q-page-container :data-tour="`vista-${route.name}`" :class="{ 'q-page-container--nav': auth.estaAutenticado }">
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
        <span class="pie__item pie__reloj"><q-icon name="schedule" size="14px" />{{ ahora.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) }}</span>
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
  background: linear-gradient(105deg, #ffffff 0%, #f6faf7 56%, #edf5ef 100%);
  color: #20352a;
  border-bottom: 1px solid #dce8df;
  box-shadow: 0 5px 22px rgba(25, 55, 36, 0.075);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(16px);

  &::after {
    content: '';
    position: absolute;
    inset: auto 0 -1px;
    height: 1px;
    background: linear-gradient(90deg, #2f8a55 0%, #9bc9a8 38%, #dceadf 100%);
  }
}

.cabecera :deep(.q-toolbar) { min-height: 68px; padding-inline: clamp(14px, 2vw, 28px); }

.marca-cabecera {
  font-weight: 900;
  font-size: 0.92rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #287849;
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
  color: #42594a;
  padding: 7px 12px;
  border: 1px solid #dce8df;
  border-radius: 999px;
  background: rgba(255,255,255,.78);
}

.titulo-cabecera {
  display: flex;
  align-items: center;
  gap: 6px;
}

.boton-menu {
  color: #3d654b;
  transition: background 0.18s ease, color 0.18s ease, transform .18s ease;

  &:hover {
    background: #e4f1e7;
    color: #287849;
    transform: translateY(-1px);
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

.nav-rail {
  position: fixed; z-index: 2100; inset: 68px auto 54px 0; width: 76px;
  display: flex; flex-direction: column; overflow: hidden;
  color: #e7f1e9; background: linear-gradient(180deg, #173b2d 0%, #1e513b 48%, #173f31 100%);
  border-radius: 0 0 18px 0;
  box-shadow: 8px 0 28px rgba(16, 42, 28, .12);
  transition: width .16s ease-in, box-shadow .16s ease; // se recoge rápido
  &:has(:focus-visible), &--expandido { width: 216px; box-shadow: 12px 0 36px rgba(16,42,28,.2); transition: width .28s cubic-bezier(.2,.8,.2,1), box-shadow .28s ease; }
  &__marca { height:76px;width:100%;display:flex;align-items:center;gap:12px;padding:0 17px;border:0;border-bottom:1px solid rgba(255,255,255,.14);background:linear-gradient(145deg,rgba(255,255,255,.09),transparent);text-align:left;white-space:nowrap;color:white;cursor:pointer; }
  &__marca img { width:40px;height:40px;object-fit:contain;border-radius:12px;background:#fff;padding:4px;flex:none;box-shadow:0 4px 12px rgba(0,0,0,.15); }
  &__marca-texto { display:flex;flex-direction:column;gap:3px;min-width:0;opacity:0;transform:translateX(-5px);transition:opacity .18s ease,transform .22s ease; }
  &__marca-texto strong { font-size:13px;letter-spacing:.11em; }
  &__marca-texto small { color:#9cafA5;font-size:10px;letter-spacing:0; }
  &:has(:focus-visible) &__marca-texto, &--expandido &__marca-texto { opacity:1;transform:translateX(0);transition-delay:.08s; }
  &__expandir { margin-left:auto;opacity:0;color:#9cafA5;transition:opacity .16s ease,transform .25s ease; }
  &:has(:focus-visible) &__expandir, &--expandido &__expandir { opacity:1;transform:rotate(180deg); }
  &__grupos { flex:1; overflow:auto; padding:6px 12px 16px; scrollbar-width:thin; }
  &__grupo { padding:7px 0 8px; border-top:1px solid rgba(255,255,255,.13); }
  &__grupo:first-child { border-top:0; }
  &__grupo-titulo { height:24px;padding:3px 10px;color:#b4d0bd;font-size:10px;font-weight:750;letter-spacing:.13em;text-transform:uppercase;white-space:nowrap;opacity:0;transition:opacity .15s ease; }
  &:has(:focus-visible) &__grupo-titulo, &--expandido &__grupo-titulo { opacity:1; transition-delay:.12s; }
  &__enlace { width:100%; height:44px; display:flex; align-items:center; gap:13px; position:relative; margin:3px 0; padding:0 11px; border:0; border-radius:12px; color:#d2e2d7; background:transparent; text-align:left; cursor:pointer; transition:background .2s ease,color .2s ease,transform .2s ease; }
  &__enlace:hover { color:#fff; background:rgba(255,255,255,.14); transform:translateX(2px); }
  &__enlace--activo { color:#fff; background:linear-gradient(135deg,#37a96b,#238451); box-shadow:0 5px 16px rgba(35,132,81,.3); }
  &__icono { width:32px;height:32px;display:grid;place-items:center;flex:none;border-radius:10px; }
  &__enlace--activo &__icono { background:rgba(255,255,255,.17); }
  &__texto { white-space:nowrap;opacity:0;transform:translateX(-5px);transition:opacity .16s ease,transform .22s ease; }
  &:has(:focus-visible) &__texto, &--expandido &__texto { opacity:1;transform:translateX(0);transition-delay:.1s; }
  &__badge { margin-left:auto; }
  &__pie { min-height:54px;display:flex;align-items:center;gap:12px;padding:0 20px;border-top:1px solid rgba(255,255,255,.1);color:#9cafA5;white-space:nowrap; }
  &__pie span { opacity:0;transition:opacity .15s ease;font-size:12px;overflow:hidden;text-overflow:ellipsis; }
  &:has(:focus-visible) &__pie span, &--expandido &__pie span { opacity:1;transition-delay:.12s; }
}
/* Deja libre el ancho del menú lateral (76 px); con 0 el contenido quedaba
   debajo del menú y se cortaban títulos y la primera columna de las tablas. */
.q-page-container--nav { padding-left:76px !important; }
.nav-rail-enter-active,.nav-rail-leave-active { transition:opacity .2s ease,transform .3s ease; }
.nav-rail-enter-from,.nav-rail-leave-to { opacity:0;transform:translateX(-14px); }
@media (max-width: 720px) {
  .nav-rail { inset:68px 0 54px auto; width:min(300px,86vw); transform:translateX(100%); border-radius:0; transition:transform .28s ease; }
  .nav-rail--expandido { transform:translateX(0); }
  .nav-rail__grupo-titulo,.nav-rail__texto,.nav-rail__pie span,.nav-rail__marca-texto { opacity:1;transform:none; }
  .nav-rail__expandir { opacity:1;transform:rotate(180deg); }
  .q-page-container--nav { padding-left:0 !important; }
}
@media (prefers-reduced-motion: reduce) { .nav-rail,.nav-rail *,.q-page-container--nav { transition:none !important; } }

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

  // Pie en una sola línea: el nombre largo se recorta en vez de ocupar dos
  // filas y tapar contenido en pantallas pequeñas.
  .pie {
    padding: 8px 14px;
    flex-wrap: nowrap;
  }

  .pie__izq {
    min-width: 0;
  }

  .pie__izq span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pie__der {
    flex-shrink: 0;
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
