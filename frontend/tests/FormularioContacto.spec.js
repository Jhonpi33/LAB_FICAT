/**
 * @fileoverview tests/FormularioContacto.spec.js
 * Tests del formulario obligatorio de la sección de seguimiento.
 *
 * Cubren:
 *   - renderizado de los 26 campos del formulario oficial.
 *   - validación: no envía con campos obligatorios vacíos.
 *   - envío asíncrono: el backend responde 'pendiente' y el resultado
 *     llega por socket (seguimiento:progreso / seguimiento:resultado).
 *   - resultado 'fallido' (datos registrados igual) y error de red.
 *   - respaldo sin socket: polling de GET /seguimiento/:id/estado.
 *   - que el registro del formulario habilita la consulta de seguimiento.
 *
 * Mocks: servicio de seguimiento, socket y composable de notificaciones.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar } from 'quasar'

const mocks = vi.hoisted(() => {
  const handlers = {}
  return {
    handlers,
    socketMock: {
      connected: true,
      on: vi.fn((evento, manejador) => {
        handlers[evento] = manejador
      }),
      off: vi.fn((evento, manejador) => {
        if (handlers[evento] === manejador) delete handlers[evento]
      }),
    },
    enviarFormularioContacto: vi.fn(),
    obtenerEstadoEnvio: vi.fn(),
    notificar: {
      notificarOk: vi.fn(),
      notificarError: vi.fn(),
      notificarInfo: vi.fn(),
    },
  }
})

vi.mock('@/services/seguimiento', () => ({
  enviarFormularioContacto: mocks.enviarFormularioContacto,
  obtenerEstadoEnvio: mocks.obtenerEstadoEnvio,
}))
vi.mock('@/services/socket', () => ({ obtenerSocket: () => mocks.socketMock }))
vi.mock('@/composables/useNotificar', () => ({ useNotificar: () => mocks.notificar }))

import FormularioContacto from '@/components/FormularioContacto.vue'
import {
  CLAVE_SEGUIMIENTO,
  useFormularioSeguimiento,
} from '@/composables/useFormularioSeguimiento'

const { puedeConsultar, reiniciarEstado } = useFormularioSeguimiento()

/** Datos válidos que pasan todas las reglas del formulario. */
const DATOS_COMPLETOS = {
  autoriza_privacidad: 'Sí, autorizo y acepto.',
  nombre_completo: 'Juan Pérez',
  identificacion: '1000000001',
  telefono: '3001234567',
  correo: 'juan@example.com',
  clasificacion: 'Persona natural',
  departamento: 'Santander',
  ciudad: 'San Gil',
  direccion: 'Calle 1 # 2-3',
  contacto_cupon: 'WhatsApp',
  tipo_tramite: 'Ingreso de Nueva Muestra',
  descripcion_muestra: 'Agua tratada',
  cantidad_muestras: '2',
  ensayos_solicitados: 'Humedad, pH',
  fecha_toma_muestra: '2026-12-20',
  observaciones: '',
  numero_cotizacion: '0041-2026V1',
  estado_pago: 'Necesito generar el cupón de pago',
  referencia_cupon: '',
  reclamo: 'Sin novedad',
  codigo_relacionado: '',
  preferencia_respuesta: 'WhatsApp',
  calificacion_atencion: 'Bueno',
  calificacion_oportuna: 'Bueno',
  como_conocio: '',
  sugerencias: '',
}

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const wrappers = []

function montar() {
  const wrapper = mount(FormularioContacto, { global: { plugins: [Quasar] } })
  wrappers.push(wrapper)
  return wrapper
}

function llenar(wrapper) {
  Object.assign(wrapper.vm.formulario, DATOS_COMPLETOS)
}

async function enviarFormulario(wrapper) {
  // Los valores asignados al modelo deben propagarse a los campos ANTES del
  // submit: Quasar valida con los props del último render (si no, ve '' y
  // rechaza el formulario aunque el modelo esté lleno).
  await flushPromises()
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.keys(mocks.handlers).forEach((clave) => delete mocks.handlers[clave])
  mocks.socketMock.connected = true
  reiniciarEstado()
})

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.useRealTimers()
})

describe('FormularioContacto', () => {
  it('renderiza los 26 campos del formulario oficial', () => {
    const wrapper = montar()
    expect(wrapper.findAll('.q-field')).toHaveLength(26)
  })

  it('no envía con campos obligatorios vacíos', async () => {
    const wrapper = montar()
    await enviarFormulario(wrapper)

    expect(mocks.enviarFormularioContacto).not.toHaveBeenCalled()
  })

  it('envía con cliente_id UUID y muestra el progreso por socket', async () => {
    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000aa', envio: 'pendiente' },
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    // 1) Respuesta inmediata del backend: pendiente, no 'enviado'.
    expect(mocks.enviarFormularioContacto).toHaveBeenCalledTimes(1)
    const clienteId = mocks.enviarFormularioContacto.mock.calls[0][0].cliente_id
    expect(clienteId).toMatch(UUID_V4)

    // 2) Progreso por socket (página 3 de 8) -> barra visible.
    expect(mocks.socketMock.on).toHaveBeenCalledWith(
      'seguimiento:progreso',
      expect.any(Function),
    )
    expect(mocks.socketMock.on).toHaveBeenCalledWith(
      'seguimiento:resultado',
      expect.any(Function),
    )
    mocks.handlers['seguimiento:progreso']({
      clienteId,
      tipo: 'pagina',
      pagina: 3,
      totalPaginas: 8,
      mensaje: 'Llenando la página 3 de 8…',
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Llenando la página 3 de 8')
    expect(wrapper.text()).toContain('Página 3 de 8')
    expect(wrapper.find('.q-linear-progress').exists()).toBe(true)

    // 3) Mientras envía, el botón queda bloqueado.
    const boton = wrapper.find('button[type="submit"]')
    expect(boton.attributes('disabled')).toBeDefined()
  })

  it('muestra éxito cuando el socket confirma envio=enviado', async () => {
    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000bb', envio: 'pendiente' },
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    const clienteId = mocks.enviarFormularioContacto.mock.calls[0][0].cliente_id
    mocks.handlers['seguimiento:resultado']({ clienteId, envio: 'enviado' })
    await flushPromises()

    expect(mocks.notificar.notificarOk).toHaveBeenCalledWith(
      'Formulario registrado y enviado al laboratorio correctamente',
    )
    expect(wrapper.find('.status-success').exists()).toBe(true)
    expect(wrapper.find('.q-linear-progress').exists()).toBe(false)

    // Termina el envío: se desuscribe del socket.
    expect(mocks.socketMock.off).toHaveBeenCalledWith(
      'seguimiento:resultado',
      expect.any(Function),
    )
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('avisa sin bloquear cuando el envío a Forms falla', async () => {
    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000cc', envio: 'pendiente' },
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    const clienteId = mocks.enviarFormularioContacto.mock.calls[0][0].cliente_id
    mocks.handlers['seguimiento:resultado']({
      clienteId,
      envio: 'fallido',
      error_envio: 'No se pudo enviar el formulario de Microsoft Forms',
    })
    await flushPromises()

    expect(mocks.notificar.notificarInfo).toHaveBeenCalled()
    expect(wrapper.find('.status-warning').exists()).toBe(true)
    // Nunca se muestra el banner de éxito.
    expect(wrapper.find('.status-success').exists()).toBe(false)
  })

  it('ignora resultados de otros clientes (mismo evento, otro cliente_id)', async () => {
    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000dd', envio: 'pendiente' },
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    mocks.handlers['seguimiento:resultado']({
      clienteId: 'otro-cliente-uuid',
      envio: 'enviado',
    })
    await flushPromises()

    expect(mocks.notificar.notificarOk).not.toHaveBeenCalled()
    expect(wrapper.find('.status-success').exists()).toBe(false)
    expect(wrapper.find('.q-linear-progress').exists()).toBe(false)
  })

  it('notifica error cuando el backend no responde', async () => {
    mocks.enviarFormularioContacto.mockRejectedValue({
      mensaje: 'No hay conexión con el servidor del laboratorio',
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    expect(mocks.notificar.notificarError).toHaveBeenCalledWith({
      mensaje: 'No hay conexión con el servidor del laboratorio',
    })
    expect(wrapper.find('.status-success').exists()).toBe(false)
  })

  it('sin socket conectado, consulta el estado por HTTP hasta el desenlace', async () => {
    vi.useFakeTimers()
    mocks.socketMock.connected = false
    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000ee', envio: 'pendiente' },
    })
    mocks.obtenerEstadoEnvio.mockResolvedValue({
      id: '675f000000000000000000ee',
      envio: 'enviado',
    })

    const wrapper = montar()
    llenar(wrapper)
    await vi.advanceTimersByTimeAsync(0) // propaga valores al render
    await wrapper.find('form').trigger('submit')
    await vi.advanceTimersByTimeAsync(0) // resuelve el POST (microtareas)

    expect(mocks.obtenerEstadoEnvio).not.toHaveBeenCalled()

    // Primer chequeo a los 4 s.
    await vi.advanceTimersByTimeAsync(4100)
    expect(mocks.obtenerEstadoEnvio).toHaveBeenCalledWith('675f000000000000000000ee')
    expect(mocks.notificar.notificarOk).toHaveBeenCalled()
    expect(wrapper.find('.status-success').exists()).toBe(true)
  })

  it('al registrarse marca el formulario como completado (habilita seguimiento)', async () => {
    // Estado inicial: sin formulario -> la consulta de seguimiento bloqueada.
    expect(puedeConsultar.value).toBe(false)

    mocks.enviarFormularioContacto.mockResolvedValue({
      ok: true,
      datos: { id: '675f000000000000000000ff', envio: 'pendiente' },
    })
    const wrapper = montar()
    llenar(wrapper)
    await enviarFormulario(wrapper)

    // El backend confirmó el registro -> el seguimiento queda habilitado
    // y el estado persiste en localStorage (aunque Playwright siga o falle).
    expect(puedeConsultar.value).toBe(true)
    const crudo = localStorage.getItem(CLAVE_SEGUIMIENTO)
    expect(JSON.parse(crudo).formularioCompletado).toBe(true)
  })
})
