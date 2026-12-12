/**
 * @fileoverview tests/useFormularioSeguimiento.spec.js
 * Reglas de obligatoriedad del formulario de contacto para la consulta
 * pública de seguimiento:
 *
 *   - sin formulario -> la consulta queda bloqueada (aviso de obligatoriedad).
 *   - formulario completado -> se habilita la consulta.
 *   - ver una muestra EN PROCESO por 1ª vez -> candado de uso único.
 *   - tras rellenar el formulario otra vez -> queda libre para siempre.
 *   - el estado persiste en localStorage (página pública sin login).
 */
import { describe, it, expect, beforeEach } from 'vitest'
import {
  CLAVE_SEGUIMIENTO,
  useFormularioSeguimiento,
} from '@/composables/useFormularioSeguimiento'

const {
  estado,
  puedeConsultar,
  enProceso,
  completarFormulario,
  registrarVistaEnProceso,
  cargar,
  reiniciarEstado,
} = useFormularioSeguimiento()

beforeEach(() => {
  reiniciarEstado()
})

describe('useFormularioSeguimiento', () => {
  it('arranca en sin_formulario y no permite consultar', () => {
    expect(estado.formularioCompletado).toBe(false)
    expect(estado.bloqueado).toBe(false)
    expect(puedeConsultar.value).toBe(false)
  })

  it('completarFormulario habilita la consulta', () => {
    completarFormulario()

    expect(estado.formularioCompletado).toBe(true)
    expect(puedeConsultar.value).toBe(true)
  })

  it('persiste el estado en localStorage y lo restaura al cargar', () => {
    completarFormulario()

    const crudo = localStorage.getItem(CLAVE_SEGUIMIENTO)
    expect(crudo).toBeTruthy()
    expect(JSON.parse(crudo).formularioCompletado).toBe(true)

    // Simula un navegador nuevo sobre el mismo almacenamiento.
    estado.formularioCompletado = false
    cargar()
    expect(estado.formularioCompletado).toBe(true)
    expect(puedeConsultar.value).toBe(true)
  })

  it('registrarVistaEnProceso activa el candado la primera vez', () => {
    completarFormulario()
    expect(puedeConsultar.value).toBe(true)

    registrarVistaEnProceso('En proceso')

    expect(estado.bloqueado).toBe(true)
    expect(estado.bloqueoUsado).toBe(true)
    expect(puedeConsultar.value).toBe(false)
  })

  it('el candado se levanta al completar el formulario y no se repite', () => {
    completarFormulario()
    registrarVistaEnProceso('En proceso')
    expect(puedeConsultar.value).toBe(false)

    // 2º llenado: desbloquea para siempre (uso único del candado).
    completarFormulario()
    expect(puedeConsultar.value).toBe(true)

    registrarVistaEnProceso('En proceso')
    expect(estado.bloqueado).toBe(false)
    expect(puedeConsultar.value).toBe(true)

    registrarVistaEnProceso('Ingresada')
    expect(estado.bloqueado).toBe(false)
  })

  it('una muestra con resultados no activa el candado', () => {
    completarFormulario()

    registrarVistaEnProceso('Resultados validados')
    registrarVistaEnProceso('Cerrada')

    expect(estado.bloqueado).toBe(false)
    expect(puedeConsultar.value).toBe(true)
  })

  it('enProceso reconoce los estados a mitad de procedimiento', () => {
    expect(enProceso('Ingresada')).toBe(true)
    expect(enProceso('En proceso')).toBe(true)
    expect(enProceso('En análisis')).toBe(true)
    // Ajuste de mayúsculas/tildes por si el backend cambia el formato.
    expect(enProceso('  en analisis ')).toBe(true)

    expect(enProceso('Resultados validados')).toBe(false)
    expect(enProceso('Cerrada')).toBe(false)
    expect(enProceso('Rechazada')).toBe(false)
    expect(enProceso('')).toBe(false)
    expect(enProceso(undefined)).toBe(false)
  })

  it('reiniciarEstado limpia estado y almacenamiento', () => {
    completarFormulario()
    registrarVistaEnProceso('En proceso')

    reiniciarEstado()

    expect(estado.formularioCompletado).toBe(false)
    expect(estado.bloqueado).toBe(false)
    expect(estado.bloqueoUsado).toBe(false)
    expect(localStorage.getItem(CLAVE_SEGUIMIENTO)).toBeNull()
    expect(puedeConsultar.value).toBe(false)
  })
})
