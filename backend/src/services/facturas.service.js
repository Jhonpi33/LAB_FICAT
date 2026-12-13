import { enviarCorreo } from './correo.service.js';
import { generarFacturaPdf } from './factura-pdf.js';
import mongoose from 'mongoose';
import Factura from '../models/Factura.js';
import Pago from '../models/Pago.js';
import Solicitud from '../models/Solicitud.js';
import Cliente from '../models/Cliente.js';
import { generarNumeroFactura } from './secuencias.service.js';
import { emitirFacturaSandbox } from './factus/factusClient.js';
import { httpError } from '../utils/responses.js';

const ESTADOS = ['pendiente', 'generada', 'enviada', 'anulada', 'error'];

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Factura no encontrada');
}

function conRelaciones(factura) {
  return Factura.populate(factura, [
    {
      path: 'solicitud_id',
      select: 'descripcion estado',
      populate: { path: 'cliente_id', select: 'nombre email numero_documento' }
    },
    { path: 'pago_id', select: 'referencia monto estado' }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filtro.$or = [{ numero: regex }];
  }

  return Factura.find(filtro)
    .populate({
      path: 'solicitud_id',
      select: 'descripcion estado',
      populate: { path: 'cliente_id', select: 'nombre email numero_documento' }
    })
    .populate('pago_id', 'referencia monto estado')
    .sort({ fecha_creacion: -1 });
}

/**
 * Genera la factura desde un pago confirmado (RF-099/101/102/103).
 * Emite contra FACTUS SANDBOX (simulado) y guarda la respuesta en documento.
 */
async function generar(pagoId, usuario) {
  validarId(pagoId);

  const id=await mongoose.connection.transaction(async session => {
  const pago = await Pago.findOneAndUpdate({ _id: pagoId, eliminado: false },{$inc:{__v:1}},{session,new:true});
  if (!pago) throw httpError(404, 'Pago no encontrado');

  if (pago.estado !== 'confirmado') {
    throw httpError(400, 'El pago debe estar confirmado para generar la factura');
  }

  const existente = await Factura.findOne({ pago_id: pago._id, eliminado: false }).session(session);
  if (existente) throw httpError(409, 'Ya existe una factura para este pago');

  const solicitud = await Solicitud.findOne({ _id: pago.solicitud_id, eliminado: false }).session(session);
  const cliente = solicitud ? await Cliente.findOne({ _id: solicitud.cliente_id, eliminado: false }).session(session) : null;

  const numero = await generarNumeroFactura();

  // RNF-017: solo sandbox. La respuesta simulada nunca se expone al cliente.
  const documento = await emitirFacturaSandbox({
    numero,
    valor_total: Number(pago.monto),
    cliente_nombre: cliente?.nombre || 'Cliente'
  });

  const [factura] = await Factura.create([{
    solicitud_id: pago.solicitud_id,
    pago_id: pago._id,
    numero,
    valor_total: Number(pago.monto),
    estado: 'generada',
    documento,
    generado_por: usuario?.nombre || null,
    fecha_generacion: new Date(),
    historial: [{ estado: 'generada', usuario: usuario?.nombre || null, fecha: new Date() }]
  }],{session});
  return factura._id;
  });

  return conRelaciones(await Factura.findById(id));
}

/** Cambia el estado y deja el cambio en el historial (RF-104/106). */
export async function descargar(id) {
  validarId(id);
  const factura=await Factura.findOne({_id:id,eliminado:false});
  if(!factura)throw httpError(404,'Factura no encontrada');
  return generarFacturaPdf(await conRelaciones(factura));
}

async function cambiarEstado(id, { estado, motivo }, usuario) {
  validarId(id);
  if(!['enviada','anulada','error'].includes(estado)) throw httpError(400,'Estado no válido');
  const bloqueo=new Date(Date.now()+60000);
  const factura=await Factura.findOneAndUpdate({_id:id,eliminado:false,estado:'generada',
    $or:[{envio_bloqueado_hasta:null},{envio_bloqueado_hasta:{$lte:new Date()}}]},{$set:{envio_bloqueado_hasta:bloqueo}},{new:true});
  if(!factura)throw httpError(409,'La factura cambió de estado o tiene un envío en curso.');
  try {
    if(estado==='enviada') {
      const completa=await conRelaciones(factura);
      const correo=completa.solicitud_id?.cliente_id?.email;
      if(!correo)throw httpError(409,'Completa el correo del cliente antes de enviar el documento.');
      const pdf=await generarFacturaPdf(completa);
      await enviarCorreo(correo,'LABFICAT · Documento académico '+factura.numero,
        'Adjuntamos el documento de facturación de prueba de tu servicio. Es un documento académico sin validez fiscal y no fue enviado a la DIAN.',
        [{filename:factura.numero+'.pdf',content:pdf.toString('base64')}]);
    }
    const actual=await Factura.findOneAndUpdate({_id:id,envio_bloqueado_hasta:bloqueo,estado:'generada'},{$set:{estado,
      ...(estado==='enviada' ? {fecha_envio:new Date()} : {})},$push:{historial:{estado,usuario:usuario?.nombre || null,fecha:new Date(),motivo:motivo || ''}}},{new:true});
    return conRelaciones(actual);
  } finally {await Factura.updateOne({_id:id,envio_bloqueado_hasta:bloqueo},{$set:{envio_bloqueado_hasta:null}});}
}

export { listar, generar, cambiarEstado };
