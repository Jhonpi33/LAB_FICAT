import mongoose from 'mongoose';
import Oferta from '../models/Oferta.js';
import Cotizacion from '../models/Cotizacion.js';
import Solicitud from '../models/Solicitud.js';
import ParametroAnalisis from '../models/ParametroAnalisis.js';
import { generarNumeroCotizacion } from './secuencias.service.js';
import { httpError } from '../utils/responses.js';

const ESTADOS = ['borrador', 'enviada', 'envio_fallido', 'aceptada', 'rechazada'];

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Cotización no encontrada');
}

function conRelaciones(cotizacion) {
  return Cotizacion.populate(cotizacion, [
    {
      path: 'solicitud_id',
      select: 'descripcion estado tipo_cliente requiere_pago',
      populate: { path: 'cliente_id', select: 'nombre numero_documento' }
    },
    { path: 'items.parametro_id', select: 'nombre unidad' }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    // Búsqueda por número de cotización.
    const numero = Number(q);
    filtro.numero = Number.isNaN(numero) ? -1 : numero;
  }

  const lista = await Cotizacion.find(filtro)
    .populate({
      path: 'solicitud_id',
      select: 'descripcion estado tipo_cliente requiere_pago',
      populate: { path: 'cliente_id', select: 'nombre numero_documento' }
    })
    .populate('items.parametro_id', 'nombre unidad')
    .sort({ fecha_creacion: -1 }).lean();
  const vinculadas = new Set((await Oferta.distinct('cotizacion', { cotizacion: { $in: lista.map(c => c._id) } })).map(String));
  return lista.map(c => ({ ...c, tieneOferta: vinculadas.has(String(c._id)) }));
}

/**
 * Crea la cotización a partir de la solicitud y sus ítems de parámetros
 * (RF-006). Calcula subtotales y total con el precio vigente de cada parámetro,
 * y deja la solicitud en estado "cotizada".
 */
async function crear({ solicitud_id, items }) {
  validarId(solicitud_id);

  const solicitud = await Solicitud.findOne({ _id: solicitud_id, eliminado: false });
  if (!solicitud) throw httpError(404, 'Solicitud no encontrada');
  if (solicitud.estado !== 'pendiente' || await Cotizacion.exists({ solicitud_id, eliminado: false }))
    throw httpError(409, 'Solo puedes cotizar una solicitud pendiente sin cotización.');

  if (!Array.isArray(items) || items.length === 0) {
    throw httpError(400, 'Debe incluir al menos un parámetro');
  }

  const lineas = [];
  for (const item of items) {
    const parametro = await ParametroAnalisis.findOne({ _id: item.parametro_id, eliminado: false });
    if (!parametro) throw httpError(404, 'Parámetro no encontrado');

    const cantidad = Number(item.cantidad);
    const precio = Number(parametro.precio);

    lineas.push({
      parametro_id: parametro._id,
      descripcion: parametro.nombre,
      cantidad,
      precio_unitario: precio,
      subtotal: cantidad * precio
    });
  }

  const subtotal = lineas.reduce((acc, linea) => acc + linea.subtotal, 0);
  const numero = await generarNumeroCotizacion();

  const cotizacion = await Cotizacion.create({
    solicitud_id: solicitud._id,
    numero,
    subtotal,
    total: subtotal,
    items: lineas
  });

  solicitud.estado = 'cotizada';
  await solicitud.save();

  return conRelaciones(cotizacion);
}

/**
 * Cambia el estado de la cotización. Al aceptarla, la solicitud pasa a
 * "aceptada" (RF-008).
 */
async function cambiarEstado(id, estado) {
  validarId(id);

  if (!ESTADOS.includes(estado)) throw httpError(400, 'Estado no válido');

  const cotizacion = await Cotizacion.findOne({ _id: id, eliminado: false });
  if (!cotizacion) throw httpError(404, 'Cotización no encontrada');

  if (await Oferta.exists({ cotizacion: id }))
    throw httpError(409, 'Usa la oferta vinculada para registrar el envío y la aceptación firmada.');
  if (estado !== 'rechazada' || !['borrador','enviada','envio_fallido'].includes(cotizacion.estado))
    throw httpError(409,'El envío se registra al enviar el correo y la aceptación requiere la firma de la oferta.');
  await mongoose.connection.transaction(async session => {
    const actual=await Cotizacion.findOneAndUpdate({_id:id,estado:cotizacion.estado},{$set:{estado:'rechazada'}},{session,new:true});
    if(!actual)throw httpError(409,'La cotización cambió. Actualiza la vista.');
    const solicitud=await Solicitud.findOneAndUpdate({_id:cotizacion.solicitud_id,eliminado:false,estado:'cotizada'},{$set:{estado:'rechazada'}},{session,new:true});
    if(!solicitud)throw httpError(409,'La solicitud ya avanzó y no admite este rechazo.');
  });
  cotizacion.estado='rechazada';

  return conRelaciones(cotizacion);
}

export { listar, crear, cambiarEstado };
