import test from 'node:test';
import assert from 'node:assert/strict';
import { limiteConservacion, festivosColombia } from '../src/utils/dias-habiles.js';
test('conservación excluye fines de semana y festivos, incluso al cambiar de año', () => {
  assert.equal(limiteConservacion('2026-12-18').toISOString(),'2026-12-31T04:59:59.999Z');
  assert.equal(limiteConservacion('2026-12-24').toISOString(),'2027-01-07T04:59:59.999Z');
  assert.equal(limiteConservacion('2026-04-01',1).toISOString(),'2026-04-07T04:59:59.999Z');
  assert.ok(festivosColombia(2026).has('2026-07-13'));
  assert.ok(festivosColombia(2026).has('2026-06-15'));
  assert.throws(()=>limiteConservacion('2026-02-30'));
});
