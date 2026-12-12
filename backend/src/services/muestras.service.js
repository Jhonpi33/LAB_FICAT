import { analisisVigentes } from './analisis-vigentes.js';
import mongoose from 'mongoose';
import Muestra from '../models/Muestra.js';
import Solicitud from '../models/Solicitud.js';
import AnalisisMuestra from '../models/AnalisisMuestra.js';
import Cliente from '../models/Cliente.js';
import ParametroAnalisis from '../models/ParametroAnalisis.js';
import { enviarCorreo, enlace } from './correo.service.js';
import { generarCodigoMuestra, generarCodigoSeguimiento } from './secuencias.service.js';
import { registrarEvento } from './eventos.service.js';
import { crearIniciales } from './analisis.service.js';
import { notificarAutomatica } from './notificaciones.service.js';
import { httpError } from '../utils/responses.js';

const ETAPAS = ['ingresada', 'en_proceso', 'en_analisis', 'resultados_validados'];

function escapar(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Muestra no encontrada');
}

function conRelaciones(muestra) {
  return Muestra.populate(muestra, [
    { path: 'cliente_id', select: 'nombre numero_documento' },
    { path: 'solicitud_id', select: 'descripcion estado requiere_pago' },
    { path: 'parametros_ids', select: 'nombre' }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(escapar(q), 'i');
    filtro.$or = [{ nombre_muestra: regex }, { codigo: regex }];
  }

  return Muestra.find(filtro).sort({ fecha_recepcion: -1 }).populate('cliente_id', 'nombre').populate('solicitud_id', 'descripcion').populate('parametros_ids', 'nombre');
}

async function crear(data, usuario) {
  validarId(data.solicitud_id);

  const solicitud = await Solicitud.findOne({ _id: data.solicitud_id, eliminado: false });
  if (!solicitud) throw httpError(404, 'Solicitud no encontrada');
  const habilitada = solicitud.estado === 'pagada'
    || (solicitud.estado === 'aceptada' && !solicitud.requiere_pago);
  if (!habilitada) {
    throw httpError(409, 'Para registrar una muestra, la solicitud debe estar aceptada sin cobro o tener el pago confirmado.');
  }
  const parametros = [...new Set(data.parametros_ids || [])];
  if (!parametros.length) throw httpError(400, 'Selecciona al menos un ensayo para la muestra.');
  if (await ParametroAnalisis.countDocuments({ _id: { $in: parametros }, activo: true, eliminado: false }) !== parametros.length)
    throw httpError(400, 'Selecciona ensayos activos del catálogo.');


  // Código interno automático (RF-026/027) y código público impredecible (RF-075).
  const codigo = await generarCodigoMuestra();

  const muestra = await Muestra.create({
    solicitud_id: solicitud._id,
    cliente_id: solicitud.cliente_id,
    nombre_muestra: data.nombre_muestra,
    descripcion: data.descripcion,
    tipo_fisico: data.tipo_fisico,
    cantidad: Number(data.cantidad),
    unidad: data.unidad,
    parametros_ids: parametros,
    verificacion_fisica: Boolean(data.verificacion_fisica),
    estado_recepcion: 'pendiente',
    codigo,
    codigo_seguimiento: generarCodigoSeguimiento(),
    fecha_recepcion: new Date(),
    // La conservación se inicia explícitamente al finalizar el análisis.
    fecha_limite_conservacion: null
  });

  await registrarEvento({
    muestra_id: muestra._id,
    tipo_evento: 'ingreso',
    descripcion: `Muestra ${codigo} registrada en recepción`,
    visible_cliente: true,
    usuario_id: usuario?.id || null
  });

  return conRelaciones(muestra);
}

async function enviarConfirmacion(id) {
  validarId(id);
  const intento = new Date();
  const muestra = await Muestra.findOneAndUpdate({
    _id: id, eliminado: false, confirmacion_enviada: null,
    $or: [{ confirmacion_intento: null }, { confirmacion_intento: { $lt: new Date(+intento - 60000) } }]
  }, { confirmacion_intento: intento });
  if (!muestra) {
    const existente = await Muestra.findOne({ _id: id, eliminado: false }).select('confirmacion_enviada');
    if (!existente) throw httpError(404, 'Muestra no encontrada.');
    if (existente.confirmacion_enviada) return existente.confirmacion_enviada;
    throw httpError(409, 'El correo de confirmación ya se está procesando.');
  }

  try {
    const cliente = await Cliente.findOne({ _id: muestra.cliente_id, eliminado: false }).select('email nombre');
    if (!cliente?.email) throw httpError(400, 'Registra un correo para el cliente antes de enviar la confirmación.');
    if (!muestra.codigo_seguimiento) throw httpError(400, 'La muestra no tiene código de seguimiento.');
    await enviarCorreo(cliente.email, 'LABFICAT · Muestra registrada ' + muestra.codigo,
      'Hola ' + cliente.nombre + ',\n\nRegistramos tu muestra ' + muestra.nombre_muestra + ' con el código ' + muestra.codigo
      + '. La aceptación para análisis se confirma por separado.\n\nConsulta su estado: ' + enlace('seguimiento', muestra.codigo_seguimiento)
      + '\nCódigo de seguimiento: ' + muestra.codigo_seguimiento);
  } catch (error) {
    await Muestra.updateOne({ _id: id, confirmacion_intento: intento }, { $unset: { confirmacion_intento: 1 } });
    throw error;
  }

  const fecha = new Date();
  await Muestra.updateOne({ _id: id, confirmacion_intento: intento }, {
    $set: { confirmacion_enviada: fecha }, $unset: { confirmacion_intento: 1 }
  });
  return fecha;
}

/**
 * Acepta o rechaza la muestra en la recepción (RF-022/023/024).
 * El rechazo exige motivo (RF-023), validado en el validador.
 */
async function recepcion(id, { aceptar, motivo_rechazo }, usuario) {
  validarId(id);
  if(typeof aceptar !== 'boolean') throw httpError(400,'Indica si aceptas o rechazas la muestra.');
  if(!aceptar && (typeof motivo_rechazo !== 'string' || !motivo_rechazo.trim())) throw httpError(400,'Indica el motivo del rechazo.');
  const muestra=await mongoose.connection.transaction(async session => {
    const actual=await Muestra.findOneAndUpdate({_id:id,eliminado:false},{$inc:{__v:1}},{new:true,session});
    if(!actual)throw httpError(404,'Muestra no encontrada');
    const destino=aceptar ? 'aceptada' : 'rechazada';
    if(actual.estado_recepcion===destino) return actual;
    if(actual.estado_recepcion!=='pendiente' || actual.estado!=='ingresada')
      throw httpError(409,'La recepción ya tiene una decisión. Registra una nueva muestra si corresponde una nueva entrega.');
    actual.estado_recepcion=destino;
    actual.motivo_rechazo=aceptar ? '' : motivo_rechazo.trim();
    if(!aceptar)actual.estado='rechazada';
    await actual.save({session});
    await registrarEvento({muestra_id:id,tipo_evento:aceptar ? 'recepcion' : 'rechazo',
      descripcion:aceptar ? 'Muestra aceptada para su análisis' : `Muestra rechazada: ${motivo_rechazo.trim()}`,
      visible_cliente:true,usuario_id:usuario?.id || null},session);
    return actual;
  });
  return conRelaciones(muestra);
}

/**
 * Avanza la etapa de la muestra de una en una:
 * ingresada -> en_proceso -> en_analisis -> resultados_validados.
 *
 * Reglas:
 *  - RF-058: muestra externa con pago pendiente no puede iniciar proceso.
 *  - Al pasar a "en_analisis" se crean los análisis iniciales por parámetro.
 *  - RF-056: "resultados_validados" solo si TODOS los análisis están validados.
 */
async function avanzarEtapa(id, { etapa }, usuario) {
  validarId(id);

  if (!ETAPAS.includes(etapa)) throw httpError(400, 'Etapa no válida');

  const muestra = await mongoose.connection.transaction(async session => {
  const muestra = await Muestra.findOneAndUpdate({ _id: id, eliminado: false }, { $inc:{__v:1} }, {new:true,session});
  if (!muestra) throw httpError(404, 'Muestra no encontrada');

  const idxActual = ETAPAS.indexOf(muestra.estado);
  const idxNueva = ETAPAS.indexOf(etapa);
  if (muestra.estado_recepcion !== 'aceptada') throw httpError(409, 'Acepta la recepción de la muestra antes de avanzar.');

  if (idxActual < 0) throw httpError(400, 'La muestra no está en una etapa activa');
  if (idxNueva !== idxActual + 1) throw httpError(400, 'La etapa debe avanzar de una en una');

  if (etapa === 'en_proceso') {
    const solicitud = await Solicitud.findOne({ _id: muestra.solicitud_id, eliminado: false }).session(session);
    if (solicitud && solicitud.requiere_pago && solicitud.estado !== 'pagada') {
      throw httpError(400, 'No se puede iniciar el proceso: la solicitud externa aún no tiene el pago confirmado');
    }
  }

  if (etapa === 'en_analisis') {
    await crearIniciales(muestra._id, session);
  }

  if (etapa === 'resultados_validados') {
    const analisis = analisisVigentes(await AnalisisMuestra.find({ muestra_id: muestra._id }).select('parametro_id estado numero_ejecucion').session(session).lean());
    const validados = new Set(analisis.filter(item => item.estado === 'validado').map(item => String(item.parametro_id)));
    if (!analisis.length || analisis.some(item => item.estado !== 'validado')
      || muestra.parametros_ids.some(id => !validados.has(String(id))))
      throw httpError(400, 'Registra y valida todos los ensayos de la muestra antes de cerrar los resultados.');
  }

  const estadoAnterior = muestra.estado;
  muestra.estado = etapa;
  if (etapa === 'en_proceso' && !muestra.fecha_inicio) muestra.fecha_inicio = new Date();
  if (etapa === 'resultados_validados') muestra.fecha_cierre = new Date();
  muestra.ultimo_evento_tipo = 'cambio_estado';
  muestra.ultimo_evento_fecha = new Date();
  await muestra.save({session});

  await registrarEvento({
    muestra_id: muestra._id,
    tipo_evento: 'cambio_estado',
    descripcion: `La muestra pasó de ${estadoAnterior} a ${etapa}`,
    visible_cliente: true,
    estado_anterior: estadoAnterior,
    estado_nuevo: etapa,
    usuario_id: usuario?.id || null
  }, session);

  // RF-107/109: notificación automática por cambio de etapa o resultados listos.
  await notificarAutomatica({
    muestra_id: muestra._id,
    cliente_id: muestra.cliente_id,
    tipo: etapa === 'resultados_validados' ? 'resultados_disponibles' : 'cambio_etapa',
    asunto:
      etapa === 'resultados_validados'
        ? `Resultados listos para tu muestra ${muestra.codigo}`
        : `Tu muestra ${muestra.codigo} cambió de etapa`,
    mensaje:
      etapa === 'resultados_validados'
        ? 'Los resultados de tu muestra ya fueron validados por el laboratorio.'
        : `La muestra pasó de ${estadoAnterior} a ${etapa}.`
  }, session);
  return muestra;
  });

  return conRelaciones(muestra);
}

export { listar, crear, recepcion, avanzarEtapa, enviarConfirmacion };
