import test from 'node:test';
import assert from 'node:assert/strict';
import Usuario from '../src/models/Usuario.js';
import { completarTutorial } from '../src/services/auth.service.js';
import { completarTutorial as controlador } from '../src/controllers/auth.controller.js';

test('completar tutorial conserva el rol de la cuenta y guarda solo el progreso', async () => {
  const findOne = Usuario.findOne;
  let guardados = 0;
  const usuario = { rol: 'encargado', save: async () => { guardados++; } };
  Usuario.findOne = async filtro => {
    assert.deepEqual(filtro, { _id: 'usuario-autenticado', eliminado: false, activo: true });
    return usuario;
  };
  try {
    const progreso = await completarTutorial('usuario-autenticado');
    assert.equal(guardados, 1);
    assert.equal(progreso.version, 2);
    assert.equal(progreso.rol, 'encargado');
    assert.ok(progreso.completadoEn instanceof Date);
  } finally { Usuario.findOne = findOne; }
});

test('cuenta inexistente o inactiva no puede guardar tutorial', async () => {
  const findOne = Usuario.findOne;
  Usuario.findOne = async () => null;
  try { await assert.rejects(completarTutorial('inexistente'), /Usuario no encontrado/); }
  finally { Usuario.findOne = findOne; }
});

test('controlador ignora id y rol enviados y usa la identidad autenticada', async () => {
  const findOne = Usuario.findOne;
  let identidad;
  Usuario.findOne = async filtro => { identidad = filtro._id; return { rol: 'usuario', save: async () => {} }; };
  let payload;
  const res = { status() { return this; }, json(value) { payload = value; return this; } };
  try {
    await controlador({ usuario: { id: 'yo' }, body: { id: 'otra-cuenta', rol: 'admin', version: 999 } }, res, error => { throw error; });
    assert.equal(identidad, 'yo');
    assert.equal(payload.datos.rol, 'usuario');
    assert.equal(payload.datos.version, 2);
  } finally { Usuario.findOne = findOne; }
});
