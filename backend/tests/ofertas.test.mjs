import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import sharp from 'sharp';
import jwt from 'jsonwebtoken';
import config from '../src/config/env.js';
import app from '../src/app.js';
import Analisis from '../src/models/AnalisisMuestra.js';
import Informe from '../src/models/Informe.js';
import Usuario from '../src/models/Usuario.js';
import Cliente from '../src/models/Cliente.js';
import Oferta from '../src/models/Oferta.js';
import CorreoOferta from '../src/models/CorreoOferta.js';
import Parametro from '../src/models/ParametroAnalisis.js';
import { procesarCorreosOferta } from '../src/services/correos-oferta.service.js';

// Base local desechable con replica set. Nunca utiliza la URI de Atlas del entorno.
await mongoose.connect('mongodb://127.0.0.1:27019/labficat_ofertas_' + Date.now() + '?replicaSet=labficatOfertas');
await Promise.all(Object.values(mongoose.models).map(model => model.init()));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening',resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/api';
const originalFetch = globalThis.fetch;
const mails = [];
process.env.PRODUCCION_EMAIL = 'produccion@example.invalid';
process.env.MAIL_PROVIDER = 'gmail-api';
for (const key of ['GMAIL_CLIENT_ID','GMAIL_CLIENT_SECRET','GMAIL_REFRESH_TOKEN']) process.env[key] = 'prueba-local';
process.env.GMAIL_USER = 'labficat2026@gmail.com';
globalThis.fetch = async (url, options) => {
  if (String(url).startsWith('https://oauth2.googleapis.com')) return new Response(JSON.stringify({ access_token: 'prueba' }));
  if (String(url).startsWith('https://gmail.googleapis.com')) { mails.push(JSON.parse(options.body)); return new Response('{}'); }
  return originalFetch(url,options);
};
try {
  const user = await Usuario.create({ nombre: 'Administrador pruebas', email: 'ofertas-test@example.com', password: 'SoloPruebaLocal2026', rol:'admin' });
  const token = jwt.sign({ id:user._id }, config.JWT_SECRET);
  async function api(path, method='GET', body, auth=true) {
    const r = await fetch(base+path, { method, headers: { 'Content-Type':'application/json', ...(auth ? {Authorization:'Bearer '+token} : {}) }, ...(body ? {body:JSON.stringify(body)} : {}) });
    const data = await r.json(); return { status:r.status, ...data };
  }
  const parametro = await Parametro.create({ nombre: 'Proteína prueba oferta', unidad:'%', precio:15000 });
  const imagen = await sharp({ create:{width:200,height:40,channels:3,background:'#345641'} }).png().toBuffer();
  const input = { clave: crypto.randomUUID(), descripcion:'Muestra de alimento para prueba',
    cliente: {nombre:'Cliente de prueba',numero_documento:'OFERTA-PRUEBA-01',tipo_documento:'CC',email:'cliente@example.com',telefono:'3001234567',direccion:'Calle de prueba 123',tipo_cliente:'externo'},
    formulario: {ciudad:'San Gil',departamento:'Santander',cargo:'Solicitante',contacto:'Cliente de prueba',clasificacion:'Persona natural',vigencia:'2026-12-31',entrega:'15 días hábiles',responsable:'Responsable de prueba',cargoResponsable:'Encargado del laboratorio',observaciones:''},
    ensayos:[{parametro_id:String(parametro._id),cantidad:2,codigo:'3',unidad:'%',metodo:'AOAC 981.10:2023 Modificado',tecnica:'Volumetría (Kjeldahl)'}],
    firmaResponsable:imagen.toString('base64') };
  const created = await api('/ofertas','POST',input);
  assert.equal(created.status,200,JSON.stringify(created));
  const id = created.datos.solicitud;
  assert.equal((await api('/ofertas','POST',input)).datos.solicitud,id);
  assert.equal(await Cliente.countDocuments(),1);
  assert.equal((await api('/ofertas/clientes?q=cliente%40example.com')).datos.length,1);
  assert.equal((await api('/ofertas/clientes?q=OFERTA-PRUEBA')).datos.length,1);
  assert.equal((await api('/ofertas/clientes?q=Cliente%20de')).datos.length,1);
  const ayer = new Date(Date.now()-86400000).toLocaleDateString('en-CA', { timeZone:'America/Bogota' });
  assert.equal((await api('/ofertas','POST',{...input,clave:crypto.randomUUID(),formulario:{...input.formulario,vigencia:ayer}})).status,400);
  assert.equal((await api('/ofertas/'+id+'/enviar','POST',{destino:'recibo'})).status,409);
  assert.equal((await api('/ofertas/'+id,'GET',undefined,false)).status,401);
  await procesarCorreosOferta();
  assert.equal(mails.length,1);
  const mime = Buffer.from(mails[0].raw,'base64url').toString();
  const decoded = mime.replace(/=\r?\n/g,'').replace(/=([A-F0-9]{2})/g,(_,h)=>String.fromCharCode(parseInt(h,16)));
  const firmaToken = decoded.match(/firmar-oferta\/([a-f0-9]{64})/)?.[1];
  assert.ok(firmaToken, 'El correo debe incluir el enlace de firma');
  assert.match(decoded,/labficat2026/);
  const signed = await api('/ofertas/firma/'+firmaToken,'POST',{acepto:true,imagen:imagen.toString('base64')},false);
  assert.equal(signed.status,200,JSON.stringify(signed));
  assert.equal((await api('/ofertas/firma/'+firmaToken,'POST',{acepto:true,imagen:imagen.toString('base64')},false)).status,410);
  await procesarCorreosOferta();
  await procesarCorreosOferta();
  const cupon = { cotizacion_id: created.datos.cotizacion, referencia: 'PROD-123' };
  const datosMuestra = { solicitud_id: id, nombre_muestra: 'Muestra de ensayo', descripcion: 'Control',
    tipo_fisico: 'solido', cantidad: 300, unidad: 'g', parametros_ids: [String(parametro._id)] };
  assert.equal((await api('/muestras', 'POST', datosMuestra)).status, 409);
  const pago = await api('/pagos','POST',cupon);
  assert.equal(pago.status,200,JSON.stringify(pago));
  const paid = await api('/pagos/'+pago.datos._id+'/estado','PATCH',{estado:'confirmado'});
  assert.equal(paid.status,200,JSON.stringify(paid));
  await procesarCorreosOferta();
  assert.equal(await CorreoOferta.countDocuments({estado:'enviado'}),4);
  assert.equal((await api('/pagos','POST',cupon)).status,409);
  assert.equal((await api('/pagos/'+pago.datos._id+'/estado','PATCH',{estado:'fallido'})).status,409);
  const repetido = await api('/pagos/'+pago.datos._id+'/estado','PATCH',{estado:'confirmado'});
  assert.equal(repetido.datos.fecha_confirmacion,paid.datos.fecha_confirmacion);
  const oferta = await Oferta.findOne({solicitud:id});
  assert.match(oferta.formulario.hora,/^\d{1,2}:\d{2}$/);
  assert.ok(oferta.envios.some(e => e.destino === 'produccion' && e.correo === process.env.PRODUCCION_EMAIL));
  assert.ok(oferta.envios.every(e => e.remitente === process.env.GMAIL_USER));
  const presencial = await api('/ofertas','POST',{...input,clave:crypto.randomUUID(),cliente_id:(await Cliente.findOne())._id});
  const sign = { acepto:true, imagen:imagen.toString('base64') };
  const ruta = '/ofertas/'+presencial.datos.solicitud+'/firma-presencial';
  assert.equal((await api(ruta,'POST',sign)).status,200);
  assert.equal((await api(ruta,'POST',sign)).status,409);
  assert.equal((await api('/pagos','POST',{...cupon,cotizacion_id:presencial.datos.cotizacion})).status,409);
  const otroPago = await api('/pagos','POST',{referencia:'PROD-124',cotizacion_id:presencial.datos.cotizacion});
  assert.equal(otroPago.datos.estado,'pendiente');

  const recepcion = '/firmas/solicitud/'+id;
  const formulario = {recibe:'Receptor de prueba', entrega:'Cliente de prueba', muestras:[{tipo:'Sólido',matriz:'Alimento'}], firmaRecibe:sign.imagen};
  assert.equal((await api(recepcion,'PUT',formulario)).status,200);
  const doc = (await api(recepcion)).datos;
  assert.equal((await api(recepcion+'/presencial','POST',{...sign,revision:doc.revision+1})).status,409);
  assert.equal((await api(recepcion+'/presencial','POST',{...sign,revision:doc.revision})).status,200);
  const clienteId = (await Cliente.findOne())._id;
  const registroMuestra = await api('/muestras', 'POST', datosMuestra);
  assert.equal(registroMuestra.status, 200, JSON.stringify(registroMuestra));
  const muestra = registroMuestra.datos;
  const rutaMuestra = '/muestras/' + muestra._id;
  const avanzar = etapa => api(rutaMuestra + '/etapa', 'PATCH', { etapa });
  assert.equal(muestra.estado_recepcion, 'pendiente');
  assert.equal((await avanzar('en_proceso')).status, 409);
  assert.equal((await api(rutaMuestra + '/recepcion', 'PATCH', { aceptar: true })).status, 200);
  assert.equal((await avanzar('en_proceso')).status, 200);
  assert.equal((await avanzar('en_analisis')).status, 200);
  assert.equal((await api('/informes', 'POST', { muestra_id: muestra._id })).status, 400);
  assert.equal((await avanzar('resultados_validados')).status, 400);
  const analisis = await Analisis.findOne({ muestra_id: muestra._id });
  const rutaAnalisis = '/analisis/' + analisis._id;
  assert.equal((await api(rutaAnalisis + '/resultado', 'PUT', { resultado: 'Resultado controlado', valor: 22 })).status, 200);
  assert.equal((await api(rutaAnalisis + '/estado', 'PATCH', { estado: 'validado' })).status, 200);
  assert.equal((await avanzar('resultados_validados')).status, 200);
  const informe = (await api('/informes','POST',{muestra_id:muestra._id})).datos;
  const rutaPdf = '/informes/'+informe._id+'/pdf';
  assert.equal((await api(rutaPdf,'GET',undefined,false)).status,401);
  const descargar = async ruta => {
    const r = await fetch(base+ruta,{headers:{Authorization:'Bearer '+token}});
    assert.equal(r.status,200);
    assert.match(r.headers.get('content-type'),/pdf/);
    return Buffer.from(await r.arrayBuffer());
  };
  const emitido = await descargar(rutaPdf);
  assert.equal(emitido.subarray(0,4).toString(),'%PDF');
  analisis.resultado = 'Modificación posterior';
  await analisis.save();
  assert.deepEqual(await descargar(rutaPdf),emitido);
  assert.equal((await api('/informes/'+informe._id+'/estado','PATCH',{estado:'disponible'})).status,200);
  assert.equal((await api('/informes/'+informe._id+'/estado','PATCH',{estado:'enviado'})).status,200);
  const seguimiento = '/publico/muestras/' + muestra.codigo_seguimiento;
  const vistaPublica = await api(seguimiento);
  assert.ok(vistaPublica.datos.informeDisponible);
  assert.equal(vistaPublica.datos.informeDescargable, false);
  assert.equal((await api(seguimiento + '/informe', 'GET', undefined, false)).status, 403);
  assert.equal((await api('/publico/muestras/' + muestra.codigo + '/informe', 'GET', undefined, false)).status, 404);
  assert.equal((await api('/publico/encuestas', 'POST', { codigo: muestra.codigo_seguimiento, calificacion: 5 }, false)).status, 200);
  assert.equal((await api(seguimiento)).datos.informeDescargable, true);
  const informePublico = await fetch(base + seguimiento + '/informe');
  assert.equal(informePublico.status, 200);
  assert.equal(informePublico.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await informePublico.arrayBuffer()), emitido);
  assert.equal(await Informe.countDocuments(),1);
  await writeFile('/tmp/labficat-informe-prueba.pdf',emitido);

  const solicitudSimple = (await api('/solicitudes','POST',{cliente_id:clienteId, descripcion:'Oferta en formato anterior'})).datos;
  const cotizacion = (await api('/cotizaciones','POST',{solicitud_id:solicitudSimple._id,items:[{parametro_id:parametro._id,cantidad:1}]})).datos;
  const formato = '/formatos/oferta/'+cotizacion._id;
  const inicial = (await api(formato)).datos.valores;
  assert.equal(inicial.B9, input.cliente.nombre);
  const campos = { ...inicial, F6:'2026-12-02', B14:'2026-12-31', F14:'15 días hábiles', E18:'Método de prueba', F18:'Técnica de prueba', F2:'V6-ENSAYO', A27:'Emisor de prueba', C36:'Cliente de prueba', C38:'111111', I23:'15000' };
  assert.equal((await api(formato,'PUT',campos)).status,200);
  const revision = (await api(formato)).datos.revision;
  const firmadaV6 = await api(formato,'PUT',{ ...campos, revision, acepto:true, firmaEmisor:sign.imagen, firmaCliente:sign.imagen });
  assert.equal(firmadaV6.status,200,JSON.stringify(firmadaV6));
  assert.equal((await api(formato,'PUT',campos)).status,409);
  await writeFile('/tmp/labficat-oferta-v6-prueba.pdf',await descargar(formato+'/pdf'));
  assert.equal((await api('/ofertas/'+solicitudSimple._id)).datos.requierePago,true);
  await writeFile('/tmp/labficat-recepcion-prueba.pdf',await descargar(recepcion+'/pdf'));
  await writeFile('/tmp/labficat-oferta-prueba.pdf',oferta.pdf);
  assert.equal((await api('/ofertas','POST',{...input,clave:crypto.randomUUID()})).status,409);

  const pendiente = (await api('/solicitudes', 'POST', { cliente_id: clienteId, descripcion: 'Solicitud para rechazar' })).datos;
  const cotizada = await api('/ofertas', 'POST', { ...input, clave: crypto.randomUUID(), solicitud_id: pendiente._id });
  assert.equal(cotizada.status, 200, JSON.stringify(cotizada));
  assert.equal(cotizada.datos.solicitud, pendiente._id);
  assert.equal((await api('/ofertas', 'POST', { ...input, clave: crypto.randomUUID(), solicitud_id: pendiente._id })).status, 409);
  assert.equal((await api('/ofertas/' + pendiente._id + '/enviar', 'POST', { destino: 'cliente' })).status, 200);
  const ultimoCorreo = Buffer.from(mails.at(-1).raw, 'base64url').toString().replace(/=\r?\n/g, '');
  const enlaceRechazo = ultimoCorreo.match(/firmar-oferta\/([a-f0-9]{64})/)?.[1];
  assert.ok(enlaceRechazo);
  assert.equal((await api('/ofertas/firma/' + enlaceRechazo + '/rechazo', 'POST', {}, false)).status, 200);
  assert.equal((await api('/ofertas/firma/' + enlaceRechazo, 'POST', sign, false)).status, 410);
  assert.equal((await api('/solicitudes?estado=rechazada')).datos[0]._id, pendiente._id);
  assert.equal((await api('/cotizaciones?estado=rechazada')).datos[0]._id, cotizada.datos.cotizacion);
  assert.equal(await CorreoOferta.countDocuments({ solicitud: pendiente._id, evento: 'produccion' }), 0);

  const interno = await api('/ofertas', 'POST', {
    ...input, clave: crypto.randomUUID(),
    cliente: { ...input.cliente, email: 'interno@example.invalid', numero_documento: 'OFERTA-INTERNA-01',
      tipo_cliente: 'interno', rol: 'aprendiz', ficha: '12345' },
  });
  assert.equal(interno.status, 200, JSON.stringify(interno));
  const idInterno = interno.datos.solicitud;
  assert.equal((await api('/ofertas/' + idInterno + '/firma-presencial', 'POST', sign)).status, 200);
  assert.equal((await api('/pagos', 'POST', { cotizacion_id: interno.datos.cotizacion, referencia: 'INT-01' })).status, 409);
  assert.equal((await api('/muestras', 'POST', { ...datosMuestra, solicitud_id: idInterno })).status, 200);
  assert.equal(await CorreoOferta.countDocuments({ solicitud: idInterno, evento: 'produccion' }), 0);
  // Los formatos internos se deben guardar y volver a descargar sin perder los datos.
  for (const tipo of ['orden', 'maestro']) {
    const rutaFormato = `/formatos/${tipo}/${muestra._id}`;
    const inicialFormato = await api(rutaFormato);
    assert.equal(inicialFormato.status, 200);
    assert.equal(inicialFormato.datos.valores.B8, muestra.codigo);
    assert.ok(inicialFormato.datos.valores.A8);
    if (tipo === 'maestro') assert.equal(inicialFormato.datos.valores.C8, input.cliente.nombre);
    assert.equal((await api(rutaFormato+'/pdf')).status, 404);
    const valores = { ...inicialFormato.datos.valores };
    assert.equal((await api(rutaFormato,'PUT',valores)).status, 200);
    assert.equal((await api(rutaFormato)).datos.guardado, true);
    const pdf = await descargar(rutaFormato+'/pdf');
    assert.equal(pdf.subarray(0,4).toString(), '%PDF');
    await writeFile(`/tmp/labficat-${tipo}-prueba.pdf`, pdf);
    assert.equal((await api(rutaFormato,'PUT',{...valores,B8:'X'.repeat(181)})).status, 400);
    assert.equal((await api(rutaFormato)).datos.valores.B8, muestra.codigo);
  }
  console.log('OK: solicitud, firma y rechazo, pago individual, recepción, análisis, informe y correos con proveedor simulado.');
} finally {
  globalThis.fetch = originalFetch;
  await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
}
