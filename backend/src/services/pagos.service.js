import mongoose from 'mongoose';
import Pago from '../models/Pago.js';
import Cotizacion from '../models/Cotizacion.js';
import Solicitud from '../models/Solicitud.js';
import Oferta from '../models/Oferta.js';
import CorreoOferta from '../models/CorreoOferta.js';
import { httpError } from '../utils/responses.js';

const ESTADOS = ['pendiente', 'confirmado', 'fallido'];

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Pago no encontrado');
}

function conRelaciones(pago) {
  return Pago.populate(pago, [
    {
      path: 'cotizacion_id',
      select: 'numero total estado',
      populate: {
        path: 'solicitud_id',
        select: 'descripcion',
        populate: { path: 'cliente_id', select: 'nombre' }
      }
    },
    { path: 'solicitud_id', select: 'descripcion' }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filtro.referencia = regex;
  }

  return Pago.find(filtro)
    .populate({
      path: 'cotizacion_id',
      select: 'numero total estado',
      populate: { path: 'solicitud_id', select: 'descripcion', populate: { path: 'cliente_id', select: 'nombre' } }
    })
    .sort({ fecha_creacion: -1 });
}

/**
 * Registra un pago SIMULADO (RNF-018) para una cotización aceptada (RF-010).
 */
async function crear({ cotizacion_id, referencia }) {
  validarId(cotizacion_id);

  const cotizacion = await Cotizacion.findOne({ _id: cotizacion_id, eliminado: false });
  if (!cotizacion) throw httpError(404, 'Cotización no encontrada');

  if (cotizacion.estado !== 'aceptada') {
    throw httpError(400, 'La cotización debe estar aceptada para registrar el pago');
  }

  const oferta = await Oferta.findOne({ cotizacion: cotizacion_id }).select('firmada solicitud');
  if (!await Solicitud.exists({ _id: cotizacion.solicitud_id, requiere_pago: true, estado: 'aceptada', eliminado: false }))
    throw httpError(409, 'El cupón requiere una solicitud aceptada con cobro.');
  if (oferta && !oferta.firmada) throw httpError(409, 'El cupón requiere una oferta firmada.');
  if (typeof referencia !== 'string' || !/^[A-Z0-9][A-Z0-9._/-]{0,59}$/i.test(referencia.trim()))
    throw httpError(400, 'Ingresa la referencia individual emitida por Producción (hasta 60 caracteres).');
  const existente = await Pago.findOne({ cotizacion_id, eliminado: false, estado: { $in: ['pendiente', 'confirmado'] } });
  if (existente) throw httpError(409, 'Ya existe un pago para esta cotización');

  let pago;
  try {
    pago = await Pago.create({
      cotizacion_id: cotizacion._id,
      solicitud_id: cotizacion.solicitud_id,
      referencia: referencia.trim().toUpperCase(),
      cotizacion_activa: cotizacion._id,
      monto: Number(cotizacion.total),
      metodo: 'simulado'
    });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'El cupón o la cotización ya tienen un pago asociado.');
    throw error;
  }

  return conRelaciones(pago);
}

/**
 * Simula el resultado del pago (RF-011): confirmado o fallido. Al confirmar,
 * la solicitud pasa a "pagada".
 */
async function cambiarEstado(id, estado) {
  validarId(id);

  if (!['confirmado', 'fallido'].includes(estado)) throw httpError(400, 'Estado no válido');

  let pago;
  await mongoose.connection.transaction(async session => {
    pago = await Pago.findOne({ _id: id, eliminado: false }).session(session);
    if (!pago) throw httpError(404, 'Pago no encontrado');
    if (pago.estado === estado) return;
    if (pago.estado !== 'pendiente') throw httpError(409, 'El pago ya tiene una decisión registrada.');
    pago.estado = estado;
    if (estado === 'fallido') pago.cotizacion_activa = undefined;
    if (estado === 'confirmado') pago.fecha_confirmacion = new Date();
    await pago.save({ session });
    if (estado === 'confirmado') {
      await Solicitud.updateOne({ _id: pago.solicitud_id }, { $set: { estado: 'pagada' } }, { session });
      if (await Oferta.exists({ cotizacion: pago.cotizacion_id, firmada: { $ne: null } }).session(session)) {
        await CorreoOferta.updateOne({ solicitud: pago.solicitud_id, evento: 'recibo' },
          { $setOnInsert: { estado: 'pendiente', proximoIntento: new Date() } }, { upsert: true, session });
      }
    }
  });

  return conRelaciones(pago);
}

export { listar, crear, cambiarEstado };
