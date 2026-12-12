import mongoose from 'mongoose';
import Oferta from '../models/Oferta.js';
import Cotizacion from '../models/Cotizacion.js';
import Solicitud from '../models/Solicitud.js';
import Cliente from '../models/Cliente.js';
import Muestra from '../models/Muestra.js';
import { httpError } from '../utils/responses.js';

const ESTADOS = ['pendiente', 'cotizada', 'aceptada', 'pagada', 'rechazada'];

function escapar(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Solicitud no encontrada');
}

function conCliente(solicitud) {
  return solicitud.populate('cliente_id', 'nombre numero_documento tipo_cliente');
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(escapar(q), 'i');
    filtro.$or = [{ descripcion: regex }];
  }

  const solicitudes = await Solicitud.find(filtro).sort({ fecha_creacion: -1 })
    .populate('cliente_id', 'nombre numero_documento tipo_cliente').lean();
  const ids = solicitudes.map(solicitud => solicitud._id);
  const [ofertas, cotizaciones, muestras] = await Promise.all([
    Oferta.find({ solicitud: { $in: ids } }).select('solicitud cotizacion').lean(),
    Cotizacion.find({ solicitud_id: { $in: ids }, eliminado: false }).select('solicitud_id items.parametro_id').sort({ fecha_creacion: 1 }).lean(),
    Muestra.distinct('solicitud_id', { solicitud_id: { $in: ids }, eliminado: false }),
  ]);
  const porOferta = new Map(ofertas.map(oferta => [String(oferta.solicitud), oferta.cotizacion]));
  const porCotizacion = new Map(cotizaciones.map(cotizacion => [String(cotizacion.solicitud_id), cotizacion]));
  const porIdCotizacion = new Map(cotizaciones.map(cotizacion => [String(cotizacion._id), cotizacion]));
  const conMuestra = new Set(muestras.map(String));
  return solicitudes.map(solicitud => {
    const id = String(solicitud._id);
    const oferta = porOferta.get(id);
    const cotizacion = oferta ? porIdCotizacion.get(String(oferta)) : porCotizacion.get(id);
    return { ...solicitud, tieneOferta: Boolean(oferta), tieneMuestra: conMuestra.has(id),
      cotizacionId: oferta || cotizacion?._id || null,
      parametrosCotizados: cotizacion?.items.map(item => item.parametro_id) || [] };
  });
}

async function crear(data) {
  validarId(data.cliente_id);

  const cliente = await Cliente.findOne({ _id: data.cliente_id, eliminado: false });
  if (!cliente) throw httpError(404, 'Cliente no encontrado');

  // RF-003: el tipo de cliente se deriva del cliente, no lo decide quien crea.
  const solicitud = await Solicitud.create({
    cliente_id: cliente._id,
    tipo_cliente: cliente.tipo_cliente,
    descripcion: data.descripcion,
    prioridad: data.prioridad || 'media',
    atencion_inmediata: Boolean(data.atencion_inmediata),
    motivo_atencion_inmediata: data.motivo_atencion_inmediata || '',
    requiere_pago: cliente.tipo_cliente === 'externo'
  });

  return conCliente(solicitud);
}

async function editar(id, data) {
  validarId(id);

  const solicitud = await Solicitud.findOne({ _id: id, eliminado: false });
  if (!solicitud) throw httpError(404, 'Solicitud no encontrada');

  if (solicitud.estado !== 'pendiente' || await Cotizacion.exists({solicitud_id:id,eliminado:false}))
    throw httpError(409,'La solicitud ya tiene una propuesta. Sus datos comerciales se conservan con el documento emitido.');
  solicitud.descripcion = data.descripcion;
  if (data.prioridad) solicitud.prioridad = data.prioridad;
  solicitud.atencion_inmediata = Boolean(data.atencion_inmediata);
  solicitud.motivo_atencion_inmediata = data.motivo_atencion_inmediata || '';

  await solicitud.save();
  return conCliente(solicitud);
}

async function cambiarEstado(id, estado) {
  validarId(id);

  if (!ESTADOS.includes(estado)) throw httpError(400, 'Estado no valido');

  const solicitud = await Solicitud.findOne({ _id: id, eliminado: false });
  if (!solicitud) throw httpError(404, 'Solicitud no encontrada');

  if (await Oferta.exists({ solicitud: id }))
    throw httpError(409, 'El estado de esta solicitud se actualiza desde su oferta y su cupón.');
  if (estado === 'pagada' || solicitud.estado === 'pagada')
    throw httpError(409, 'El pago se confirma desde el módulo de Pagos.');
  if (await Cotizacion.exists({ solicitud_id: id, eliminado: false }))
    throw httpError(409, 'Actualiza el estado desde la cotización vinculada.');
  if (estado !== 'rechazada' || solicitud.estado !== 'pendiente')
    throw httpError(409,'Cotiza y firma la oferta para aceptar la solicitud. Los estados se actualizan desde su proceso.');
  solicitud.estado = estado;
  await solicitud.save();
  return conCliente(solicitud);
}

async function eliminar(id, usuario) {
  validarId(id);
  const solicitud = await Solicitud.findOne({ _id: id, eliminado: false });
  if (!solicitud) throw httpError(404, 'Solicitud no encontrada');
  if (await Oferta.exists({ solicitud: id }) || await Cotizacion.exists({ solicitud_id: id, eliminado: false }))
    throw httpError(409, 'No se puede eliminar una solicitud que ya tiene cotización.');
  if (await Muestra.exists({ solicitud_id: id, eliminado: false })) throw httpError(409, 'No se puede eliminar una solicitud que ya tiene una muestra registrada.');
  solicitud.eliminado = true;
  solicitud.eliminado_por = usuario?.email || usuario?.id || null;
  solicitud.fecha_eliminacion = new Date();
  await solicitud.save();
  return solicitud;
}

export { listar, crear, editar, cambiarEstado, eliminar };
