import test from 'node:test';
import assert from 'node:assert/strict';
import { plantillaCorreo, correoConAccion } from '../src/services/correo-plantilla.js';

test('todos los mensajes escapan datos y conservan saltos y enlaces', () => {
  const html = plantillaCorreo({ titulo: '<script>prueba</script>', mensaje: 'Hola <cliente>\nhttps://lab.example/#/seguimiento/123?a=1&b=2' });
  assert.ok(!html.includes('<script>'));
  assert.match(html, /Hola &lt;cliente&gt;<br>/);
  assert.match(html, /href="https:\/\/lab.example\/#\/seguimiento\/123\?a=1&amp;b=2"/);
  assert.ok(!html.includes('vence en 24 horas'));
  assert.ok(!html.includes('La aceptación se registra'));
});

test('firma usa acción explícita y rechaza enlaces ejecutables', () => {
  const html = correoConAccion({ titulo: 'Oferta', mensaje: 'Revisa el PDF', url: 'https://lab.example/#/firmar/123', boton: 'Revisar y aceptar oferta' });
  assert.match(html, /Revisar y aceptar oferta/);
  assert.match(html, /confirmas y firmas/);
  assert.throws(() => correoConAccion({ url: 'javascript:alert(1)' }), /no válido/);
});
