import test from 'node:test'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { responder, puedeIrA } from '../src/utils/asistente/motorRespuestas.js'
import { useAsistenteStore } from '../src/store/Asistente.js'

const memoria = new Map()
globalThis.localStorage = { getItem: key => memoria.get(key), setItem: (key, value) => memoria.set(key, value), removeItem: key => memoria.delete(key) }
function store() { setActivePinia(createPinia()); return useAsistenteStore() }
const encargado = { id: 'persona-a', nombre: 'Ana Pérez', rol: 'encargado', permiso_editar: true }

test('preguntas naturales y acentos llevan a cotización, incluso con saludo o paso a paso', () => {
  for (const pregunta of ['Ey, ¿cómo hago para hacer una cotización?', 'Hola, ¿cómo hago una cotización?', 'Guíame paso a paso para hacer una cotizacion']) {
    const respuesta = responder(pregunta, 'encargado')
    assert.equal(respuesta.accion?.ruta, 'cotizaciones', pregunta)
    assert.equal(respuesta.guia?.id, 'cotizaciones', pregunta)
    assert.match(respuesta.texto, /Cotizar solicitud existente/)
  }
})

test('rutas y tutorial respetan los permisos del encargado y del usuario', () => {
  const s = store(); s.configurar(encargado)
  assert.ok(!s.pasosVisibles.some(p => ['usuarios', 'parametros'].includes(p.ruta)))
  assert.equal(puedeIrA('parametros', 'encargado'), false)
  assert.equal(puedeIrA('usuarios', 'usuario'), false)
  assert.equal(puedeIrA('panel', null), false)
  assert.equal(puedeIrA('seguimiento', null), true)
  s.configurar({ id: 'lector', rol: 'usuario' })
  assert.ok(!s.pasosVisibles.some(p => p.ruta && !['panel', 'seguimiento'].includes(p.ruta)))
})

test('bienvenida separada por usuario, rol y finalización; posponer no completa', async () => {
  memoria.clear()
  const s = store(); let sincronizaciones = 0
  s.configurar(encargado, { guardarTutorial: async () => { sincronizaciones++ } })
  assert.equal(s.mostrarBienvenida, true)
  s.omitirTour(); assert.equal(s.tourCompletado, false)
  // «Más tarde» no vuelve a saludar en el siguiente inicio de sesión.
  s.desconectar(); s.configurar(encargado); assert.equal(s.mostrarBienvenida, false)
  s.configurar(encargado, { guardarTutorial: async () => { sincronizaciones++ } })
  await s.terminarTour(); assert.equal(sincronizaciones, 1)
  s.desconectar(); s.configurar(encargado); assert.equal(s.mostrarBienvenida, false)
  s.configurar({ ...encargado, id: 'persona-b' }); assert.equal(s.mostrarBienvenida, true)
  s.configurar({ ...encargado, rol: 'admin' }); assert.equal(s.mostrarBienvenida, true)
})

test('tutorial completado en cuenta se reconoce en otro navegador y fallo de sincronización se informa', async () => {
  memoria.clear()
  const s = store()
  s.configurar({ ...encargado, tutorial: { version: 2, rol: 'encargado' } })
  assert.equal(s.mostrarBienvenida, false)
  s.configurar({ ...encargado, id: 'sin-red' }, { guardarTutorial: async () => { throw Error('sin red') } })
  await s.terminarTour()
  assert.match(s.aviso, /no se pudo sincronizar/)
})

test('consulta pública aísla conversación, contexto y acciones internas aunque haya una sesión', () => {
  const s = store(); s.configurar(encargado); s.preguntar('Datos internos de un cliente')
  s.configurar({}, { publico: true })
  assert.equal(s.mensajes.length, 1)
  assert.equal(s.mostrarBienvenida, false)
  assert.equal(s.iniciarGuia('cotizaciones', false), false)
  for (const pregunta of ['crear usuario admin', 'hacer cotización', 'ver parámetros', 'pagar factura']) {
    const r = responder(pregunta, 'admin', { publico: true })
    assert.equal(r.accion, undefined)
    assert.ok(!r.guia || r.guia.publico)
  }
  s.desconectar(); assert.equal(s.mensajes.length, 0)
})

test('cambiar a consulta pública y volver conserva la conversación privada sin repetir bienvenida', () => {
  memoria.clear()
  const s = store()
  s.configurar(encargado, { guardarTutorial: async () => {} })
  s.omitirTour()
  s.preguntar('¿Cómo funciona el flujo?')
  const mensajesPrivados = s.mensajes.length
  s.configurar({}, { publico: true })
  assert.equal(s.mensajes.length, 1)
  s.preguntar('¿Cómo consulto mi muestra?')
  assert.ok(s.mensajes.length > 1)
  s.configurar(encargado)
  assert.equal(s.mensajes.length, mensajesPrivados)
  assert.equal(s.mostrarBienvenida, false)
  assert.match(s.mensajes.at(-1).texto, /flujo|laboratorio|solicitud/i)
})

test('guía conserva paso entre preguntas y no registra operaciones al avanzar', () => {
  const s = store(); s.configurar(encargado)
  assert.equal(s.iniciarGuia('cotizaciones'), true)
  s.preguntar('siguiente'); assert.equal(s.pasoGuia, 1)
  s.preguntar('¿Cómo se actualiza la información?'); assert.equal(s.pasoGuia, 1)
  s.retrocederGuia(); assert.equal(s.pasoGuia, 0)
  for (let i = 0; i < 5; i++) s.avanzarGuia()
  assert.equal(s.guiaActiva, null)
  assert.match(s.mensajes.at(-1).texto, /no guarda ni envía datos/)
})

test('encargado de consulta no recibe guía para crear; ayuda pública usa estado visible', () => {
  const s = store(); s.configurar({ ...encargado, permiso_editar: false })
  assert.equal(s.iniciarGuia('cotizaciones'), false)
  assert.match(s.mensajes.at(-1).texto, /permiso de edición/)
  const r = responder('descargar informe', null, { informeDisponible: true, informeDescargable: true })
  assert.match(r.texto, /Descargar informe PDF/)
  assert.equal(r.guia.id, 'informe')
})

test('almacenamiento no disponible no impide la bienvenida ni la finalización', async () => {
  const storage = globalThis.localStorage
  globalThis.localStorage = { getItem() { throw Error() }, setItem() { throw Error() }, removeItem() { throw Error() } }
  try { const s = store(); s.configurar(encargado); assert.equal(s.mostrarBienvenida, true); await s.terminarTour(); assert.equal(s.tourCompletado, true) }
  finally { globalThis.localStorage = storage }
})
