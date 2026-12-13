/**
 * @fileoverview tests/SeguimientoView.spec.js
 * Obligatoriedad del formulario de contacto para la consulta pública:
 *
 *   - sin formulario: "Consultar" no consulta; muestra el aviso de
 *     obligatoriedad y lleva al formulario.
 *   - formulario completado: la consulta se ejecuta.
 *   - muestra EN PROCESO (1ª vez): el bloque de consulta se reemplaza
 *     por la tarjeta con candado.
 *   - candado de uso único: al completar el formulario otra vez se
 *     desbloquea y no vuelve a bloquearse.
 *   - enlace directo /seguimiento/:codigo respeta el mismo bloqueo.
 *
 * Mocks: animejs, ConsultaHero, FormularioContacto (stub que completa el
 * formulario real), store de autenticación y servicios de seguimiento.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar } from 'quasar'
import { createMemoryHistory, createRouter } from 'vue-router'

const mocks = vi.hoisted(() => ({
  obtenerMuestraPublica: vi.fn(),
  responderIncidencia: vi.fn(),
  enviarFormularioContacto: vi.fn(),
  obtenerEstadoEnvio: vi.fn(),
}))

vi.mock('@/services/seguimiento', () => mocks)
vi.mock('@/store/Auth', () => ({ useAuthStore: () => ({ estaAutenticado: false }) }))
// Integración con DV: la vista también monta el asistente público y usa
// el cliente HTTP — se stubean para no arrastrar Pinia/axios a los tests.
vi.mock('@/store/Asistente', () => ({
  useAsistenteStore: () => ({ configurar: vi.fn() }),
}))
vi.mock('@/components/Asistente/AsistenteFlotante.vue', () => ({
  default: { name: 'AsistenteFlotante', template: '<div class="asistente-stub" />' },
}))
vi.mock('@/plugins/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('animejs', () => ({
  animate: vi.fn(() => ({ revert: vi.fn() })),
  createTimeline: vi.fn(() => ({})),
  stagger: vi.fn(() => 0),
}))
vi.mock('@/components/ConsultaHero.vue', () => ({
  default: { name: 'ConsultaHero', template: '<div class="arte-stub" />' },
}))
// El stub del formulario llama a la función REAL del composable, igual que
// el componente verdadero al recibir la confirmación del backend.
vi.mock('@/components/FormularioContacto.vue', async () => {
  const { useFormularioSeguimiento } = await import('@/composables/useFormularioSeguimiento')
  const { completarFormulario } = useFormularioSeguimiento()
  return {
    default: {
      name: 'FormularioContacto',
      template:
        '<section class="formulario-contacto">' +
        '<button class="stub-completar" type="button" @click="completarFormulario">llenar</button>' +
        '</section>',
      methods: { completarFormulario },
    },
  }
})

import SeguimientoView from '@/views/SeguimientoView.vue'
import {
  CLAVE_SEGUIMIENTO,
  useFormularioSeguimiento,
} from '@/composables/useFormularioSeguimiento'

const { completarFormulario, cargar, reiniciarEstado } = useFormularioSeguimiento()

/** Fixture mínima de la muestra pública. */
function muestra(overrides = {}) {
  return {
    code: '0042-2026',
    food: 'Agua tratada',
    status: 'En proceso',
    publicEvents: [],
    invoiceStatus: 'Pendiente',
    resultStatus: 'Pendiente',
    informeDisponible: false,
    isDelayed: false,
    dueDate: null,
    incidentes: [],
    ...overrides,
  }
}

const scrollSpy = vi.fn()
const wrappers = []

async function montar(path = '/seguimiento') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/seguimiento', name: 'seguimiento', component: SeguimientoView },
      { path: '/seguimiento/:codigo', name: 'seguimiento-codigo', component: SeguimientoView },
      { path: '/login', name: 'login', component: { template: '<div />' } },
    ],
  })
  router.push(path)
  await router.isReady()

  const wrapper = mount(SeguimientoView, { global: { plugins: [Quasar, router] } })
  wrappers.push(wrapper)
  await flushPromises()
  return wrapper
}

async function consultar(wrapper, codigo = '0042-2026') {
  await wrapper.find('input').setValue(codigo)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  reiniciarEstado()
  scrollSpy.mockClear()
  Element.prototype.scrollIntoView = scrollSpy
})

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('SeguimientoView — formulario obligatorio', () => {
  it('sin formulario: no consulta y muestra el aviso de obligatoriedad', async () => {
    const wrapper = await montar()

    // La obligación se especifica ANTES de intentar consultar.
    expect(wrapper.find('.consulta-hero__requisito').exists()).toBe(true)

    await consultar(wrapper)

    expect(mocks.obtenerMuestraPublica).not.toHaveBeenCalled()
    expect(wrapper.find('.consulta-hero__aviso').exists()).toBe(true)
    expect(wrapper.text()).toContain('obligatorio para consultar')
    expect(scrollSpy).toHaveBeenCalled()
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
  })

  it('enlace directo sin formulario: aviso en vez de consulta automática', async () => {
    const wrapper = await montar('/seguimiento/0042-2026')

    expect(mocks.obtenerMuestraPublica).not.toHaveBeenCalled()
    expect(wrapper.find('.consulta-hero__aviso').exists()).toBe(true)
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
  })

  it('tras completar el formulario consulta y, al ver muestra en proceso, se bloquea', async () => {
    const wrapper = await montar()
    await wrapper.find('.stub-completar').trigger('click')
    await flushPromises()

    // La pista de obligatoriedad desaparece al completar el formulario.
    expect(wrapper.find('.consulta-hero__requisito').exists()).toBe(false)

    mocks.obtenerMuestraPublica.mockResolvedValue(muestra())
    await consultar(wrapper)

    expect(mocks.obtenerMuestraPublica).toHaveBeenCalledWith('0042-2026')
    expect(wrapper.text()).toContain('Agua tratada')

    // Candado: el bloque de consulta se reemplaza por la tarjeta.
    expect(wrapper.find('.consulta-hero__form').exists()).toBe(false)
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(true)
    expect(wrapper.text()).toContain('Seguimiento no disponible')
  })

  it('la tarjeta bloqueada se levanta al completar el formulario otra vez', async () => {
    const wrapper = await montar()
    await wrapper.find('.stub-completar').trigger('click')
    mocks.obtenerMuestraPublica.mockResolvedValue(muestra())
    await consultar(wrapper)
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(true)

    // 2º llenado: desbloquea (candado de uso único).
    await wrapper.find('.stub-completar').trigger('click')
    await flushPromises()

    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
    expect(wrapper.find('.consulta-hero__form').exists()).toBe(true)
  })

  it('el candado es de uso único: no vuelve a bloquear tras desbloquear', async () => {
    const wrapper = await montar()
    await wrapper.find('.stub-completar').trigger('click')
    mocks.obtenerMuestraPublica.mockResolvedValue(muestra())
    await consultar(wrapper)
    await wrapper.find('.stub-completar').trigger('click') // desbloquea
    await flushPromises()

    // Otra consulta con muestra sigue en proceso: ya no bloquea.
    mocks.obtenerMuestraPublica.mockResolvedValue(muestra())
    await consultar(wrapper)

    expect(mocks.obtenerMuestraPublica).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
    expect(wrapper.find('.consulta-hero__form').exists()).toBe(true)
  })

  it('una muestra con resultados no activa el candado', async () => {
    const wrapper = await montar()
    await wrapper.find('.stub-completar').trigger('click')
    mocks.obtenerMuestraPublica.mockResolvedValue(
      muestra({ status: 'Resultados validados' }),
    )
    await consultar(wrapper)

    expect(wrapper.find('.consulta-hero__form').exists()).toBe(true)
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
  })

  it('enlace directo con candado activo no consulta y muestra la tarjeta', async () => {
    // Estado persistido de una sesión anterior: completado + candado usado.
    localStorage.setItem(
      CLAVE_SEGUIMIENTO,
      JSON.stringify({ formularioCompletado: true, bloqueado: true, bloqueoUsado: true }),
    )
    cargar()

    const wrapper = await montar('/seguimiento/0042-2026')

    expect(mocks.obtenerMuestraPublica).not.toHaveBeenCalled()
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(true)
    expect(wrapper.find('.consulta-hero__form').exists()).toBe(false)
    expect(wrapper.find('.consulta-hero__aviso').exists()).toBe(false)
  })

  it('permite consultar directo por URL cuando el formulario está completado', async () => {
    completarFormulario()
    mocks.obtenerMuestraPublica.mockResolvedValue(muestra({ status: 'Cerrada' }))

    const wrapper = await montar('/seguimiento/0042-2026')

    expect(mocks.obtenerMuestraPublica).toHaveBeenCalledWith('0042-2026')
    expect(wrapper.text()).toContain('Agua tratada')
    expect(wrapper.find('.consulta-hero__bloqueo').exists()).toBe(false)
  })
})
