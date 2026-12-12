import { enlace } from './correo.service.js';
import mongoose from 'mongoose';
import Incidencia from '../models/Incidencia.js';
import Muestra from '../models/Muestra.js';
import { registrarEvento } from './eventos.service.js';
import { notificarAutomatica } from './notificaciones.service.js';
import { httpError } from '../utils/responses.js';

const ESTADOS = ['abierta', 'en_revision', 'esperando_cliente', 'aprobada', 'cerrada'];

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Incidencia no encontrada');
}

function conRelaciones(incidencia) {
  return Incidencia.populate(incidencia, [
    { path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre' } }
  ]);
}

async function listar({ q, muestra_id, estado }) {
  const filtro = { eliminado: false };

  if (muestra_id) filtro.muestra_id = muestra_id;
  if (estado) filtro.estado = estado;

  return Incidencia.find(filtro)
    .populate({ path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre' } })
    .sort({ fecha_creacion: -1 });
}

/**
 * Crea la incidencia (RF-063 a RF-068).
 * Si es visible al cliente y requiere respuesta, queda "esperando_cliente".
 * Si es una demora, se registra evento público de cambio de fecha (RF-080).
 */
async function crear(data, usuario) {
  validarId(data.muestra_id);
  const id = await mongoose.connection.transaction(async session => {
    const muestra = await Muestra.findOneAndUpdate({_id:data.muestra_id,eliminado:false},{$inc:{__v:1}},{new:true,session});
    if (!muestra) throw httpError(404,'Muestra no encontrada');
    if (['devuelta','desechada'].includes(muestra.estado)) throw httpError(409,'La muestra ya tiene una salida final registrada.');
    if (data.requiere_respuesta && !data.visible_cliente) throw httpError(400,'Una solicitud de respuesta debe ser visible para el cliente.');
    if (data.tipo === 'demora' && !data.nueva_fecha_estimada) throw httpError(400,'Indica la nueva fecha estimada de entrega.');
    const [incidencia] = await Incidencia.create([{
      muestra_id:muestra._id,tipo:data.tipo,titulo:data.titulo,descripcion:data.descripcion,
      observaciones_internas:data.observaciones_internas || '',visible_cliente:Boolean(data.visible_cliente),
      requiere_respuesta:Boolean(data.requiere_respuesta),estado:data.requiere_respuesta ? 'esperando_cliente' : 'abierta',
      nueva_fecha_estimada:data.nueva_fecha_estimada || null,creada_por:usuario?.nombre || null
    }],{session});
    if(data.tipo === 'demora') {muestra.fecha_estimada_entrega=data.nueva_fecha_estimada;await muestra.save({session});}
    await registrarEvento({muestra_id:muestra._id,tipo_evento:data.tipo==='demora' ? 'cambio_fecha' : 'observacion',
      descripcion:data.tipo==='demora' ? `Nueva fecha estimada: ${new Date(data.nueva_fecha_estimada).toLocaleDateString('es-CO',{timeZone:'America/Bogota'})}. ${data.descripcion}` : `${data.titulo}: ${data.descripcion}`,
      visible_cliente:Boolean(data.visible_cliente),usuario_id:usuario?.id || null},session);
    if(data.visible_cliente) await notificarAutomatica({muestra_id:muestra._id,cliente_id:muestra.cliente_id,
      tipo:data.tipo==='demora' ? 'cambio_fecha' : 'incidencia',asunto:`Novedad en tu muestra ${muestra.codigo}: ${data.titulo}`,
      mensaje:data.descripcion+'\n\nRevisa el seguimiento'+(data.requiere_respuesta ? ' y envía la información solicitada' : '')+': '+enlace('seguimiento',muestra.codigo_seguimiento)
    },session);
    return incidencia._id;
  });
  return conRelaciones(await Incidencia.findById(id));
}

/** Cambia el estado de la incidencia (RF-071/072/073). */
async function cambiarEstado(id, { estado, motivo }, usuario) {
  validarId(id);
  if (!ESTADOS.includes(estado)) throw httpError(400,'Estado no válido');
  const cambios = {abierta:['en_revision','esperando_cliente','cerrada'],en_revision:['esperando_cliente','aprobada','cerrada'],
    esperando_cliente:['en_revision','cerrada'],aprobada:['cerrada'],cerrada:[]};
  const registro = await mongoose.connection.transaction(async session => {
    const incidencia=await Incidencia.findOne({_id:id,eliminado:false}).session(session);
    if (!incidencia) throw httpError(404,'Incidencia no encontrada');
    if(estado === incidencia.estado) return incidencia;
    if(!cambios[incidencia.estado]?.includes(estado)) throw httpError(409,'Ese cambio no corresponde al estado actual de la incidencia.');
    if(estado==='esperando_cliente' && !incidencia.visible_cliente) throw httpError(409,'La solicitud debe ser visible para el cliente.');
    const anterior=incidencia.estado;
    const actual=await Incidencia.findOneAndUpdate({_id:id,estado:anterior},{$set:{estado,revisada_por:usuario?.nombre || null,
      ...(estado==='esperando_cliente' ? {requiere_respuesta:true} : {}),
      ...(estado==='cerrada' ? {fecha_cierre:new Date(),motivo:motivo || ''} : {})},
      $push:{acciones:{tipo:`cambio_estado:${estado}`,usuario:usuario?.nombre || null,fecha:new Date(),comentario:motivo || ''}}},{new:true,session});
    if(!actual) throw httpError(409,'La incidencia cambió. Actualiza la vista.');
    await registrarEvento({muestra_id:actual.muestra_id,tipo_evento:'observacion',descripcion:`Incidencia ${actual.titulo}: ${estado}. ${motivo || ''}`,
      visible_cliente:actual.visible_cliente,usuario_id:usuario?.id || null},session);
    if(estado==='esperando_cliente') {
      const muestra=await Muestra.findById(actual.muestra_id).session(session);
      await notificarAutomatica({muestra_id:muestra._id,cliente_id:muestra.cliente_id,tipo:'incidencia',asunto:`Información pendiente · ${actual.titulo}`,
        mensaje:`El laboratorio solicita tu respuesta. ${motivo || actual.descripcion}\n\nResponde desde: ${enlace('seguimiento',muestra.codigo_seguimiento)}`},session);
    }
    return actual;
  });
  return conRelaciones(registro);
}

/**
 * Registra la respuesta del CLIENTE desde el seguimiento público (RF-069/070).
 * La incidencia pasa a "en_revision" para que el personal la revise.
 */
async function responderCliente(id, mensaje) {
  validarId(id);
  const texto=typeof mensaje==='string' ? mensaje.trim() : '';
  if(!texto || texto.length>1000) throw httpError(400,'Escribe una respuesta de hasta 1000 caracteres.');
  const incidencia=await Incidencia.findOneAndUpdate({_id:id,eliminado:false,visible_cliente:true,estado:'esperando_cliente'},
    {$push:{respuestas:{tipo_usuario:'cliente',mensaje:texto,fecha:new Date()}},$set:{estado:'en_revision'}},{new:true});
  if(!incidencia)throw httpError(409,'La incidencia ya recibió una respuesta o no está disponible.');
  return conRelaciones(incidencia);
}

export { listar, crear, cambiarEstado, responderCliente };
