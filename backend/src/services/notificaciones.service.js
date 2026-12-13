import mongoose from 'mongoose';
import Notificacion from '../models/Notificacion.js';
import Cliente from '../models/Cliente.js';
import { enviarCorreo, comprobarCorreo } from './correo.service.js';
import { httpError } from '../utils/responses.js';

const TIPO_LABEL = {
  cambio_etapa: 'Cambio de etapa',
  incidencia: 'Incidencia',
  cambio_fecha: 'Cambio de fecha',
  resultados_disponibles: 'Resultados disponibles',
  conservacion: 'Conservación',
  otro: 'Otro'
};

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Notificación no encontrada');
}

function conRelaciones(notificacion) {
  return Notificacion.populate(notificacion, [
    { path: 'muestra_id', select: 'codigo nombre_muestra' },
    { path: 'cliente_id', select: 'nombre email' }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filtro.$or = [{ asunto: regex }, { correo_destino: regex }];
  }

  return Notificacion.find(filtro)
    .populate('muestra_id', 'codigo nombre_muestra')
    .populate('cliente_id', 'nombre email')
    .sort({ fecha_programada: -1 });
}

/**
 * Encola una notificación automática de un evento del sistema
 * (cambio de etapa, incidencia, demora, resultados...).
 * Si la muestra tiene cliente con correo, se usa como destinatario.
 */
export async function notificarAutomatica({ muestra_id = null, cliente_id = null, tipo, asunto, mensaje }, session) {
  let correo = null;

  if (cliente_id) {
    const cliente = await Cliente.findOne({ _id: cliente_id, eliminado: false }).session(session || null);
    correo = cliente?.email || null;
  }

  const [notificacion] = await Notificacion.create([{
    muestra_id,
    cliente_id,
    tipo,
    asunto,
    mensaje,
    correo_destino: correo,
    estado: 'pendiente',
    envio_automatico: true,
    fecha_programada: new Date()
  }], session ? { session } : {});
  return notificacion;
}

/** Crea una notificación manual (RF-112: correo preparado para enviar). */
async function crearManual({ muestra_id, cliente_id, asunto, mensaje }, usuario) {
  let correo = null;

  if (cliente_id) {
    const cliente = await Cliente.findOne({ _id: cliente_id, eliminado: false });
    if (!cliente) throw httpError(404, 'Cliente no encontrado');
    correo = cliente.email;
  }

  const notificacion = await Notificacion.create({
    muestra_id: muestra_id || null,
    cliente_id: cliente_id || null,
    tipo: 'otro',
    asunto,
    mensaje,
    correo_destino: correo,
    estado: 'pendiente',
    fecha_programada: new Date()
  });

  return conRelaciones(notificacion);
}

/** Envía el correo y registra únicamente el resultado real del proveedor. */
async function enviarNotificacion(id, estados) {
  validarId(id);
  comprobarCorreo();
  const ahora = new Date();
  const bloqueo = new Date(ahora.getTime() + 60000);
  const notificacion = await Notificacion.findOneAndUpdate({
    _id: id, eliminado: false, estado: { $in: estados }, intentos: { $lt: 3 },
    $or: [{ envio_bloqueado_hasta: null }, { envio_bloqueado_hasta: { $lte: ahora } }]
  }, { $set: { envio_bloqueado_hasta: bloqueo }, $inc: { intentos: 1 } }, { new: true });
  if (!notificacion) {
    if (!await Notificacion.exists({ _id: id, eliminado: false })) throw httpError(404, 'Notificación no encontrada');
    throw httpError(409, 'El correo ya fue enviado, está en proceso o alcanzó el máximo de 3 intentos.');
  }
  try {
    if (!notificacion.correo_destino) throw httpError(400, 'El cliente no tiene correo registrado.');
    await enviarCorreo(notificacion.correo_destino, notificacion.asunto, notificacion.mensaje);
  } catch (error) {
    await Notificacion.updateOne({ _id: id, envio_bloqueado_hasta: bloqueo }, { $set: {
      estado: 'fallida', error_ultimo_intento: error.status ? error.message : 'No se pudo enviar el correo.',
      envio_bloqueado_hasta: null, proximo_intento: new Date(Date.now()+300000)
    } });
    throw error;
  }
  const enviada = await Notificacion.findOneAndUpdate({ _id: id, envio_bloqueado_hasta: bloqueo }, { $set: {
    estado: 'enviada', fecha_envio: new Date(), error_ultimo_intento: null, envio_bloqueado_hasta: null
  } }, { new: true });
  return conRelaciones(enviada);
}

async function cambiarEstado(id, { estado }, usuario) {
  if (estado !== 'enviada') throw httpError(400, 'El estado del correo lo determina el proveedor de envío.');
  return enviarNotificacion(id, ['pendiente']);
}

async function reenviar(id) {
  return enviarNotificacion(id, ['fallida', 'pendiente']);
}

export { TIPO_LABEL, listar, crearManual, cambiarEstado, reenviar };

let procesandoAutomaticas = false;
export async function procesarNotificacionesAutomaticas() {
  if (procesandoAutomaticas) return;
  procesandoAutomaticas = true;
  try {
    const pendiente = await Notificacion.findOne({ envio_automatico:true, eliminado:false,
      estado:{$in:['pendiente','fallida']},intentos:{$lt:3},proximo_intento:{$lte:new Date()} }).sort({fecha_programada:1}).select('_id');
    if (pendiente) await reenviar(pendiente._id);
  } catch (error) {
    // El envío conserva su error y próximo intento en la bandeja; no se simula éxito.
  } finally { procesandoAutomaticas = false; }
}
