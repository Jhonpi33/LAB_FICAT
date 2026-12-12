import Notificacion from '../models/Notificacion.js';
import mongoose from 'mongoose';
import Disposicion from '../models/Disposicion.js';
import Muestra from '../models/Muestra.js';
import { registrarEvento } from './eventos.service.js';
import { notificarAutomatica } from './notificaciones.service.js';
import { httpError } from '../utils/responses.js';

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Disposición no encontrada');
}

function conRelaciones(disposicion) {
  return Disposicion.populate(disposicion, [
    { path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre email' } }
  ]);
}

async function listar({ q }) {
  const filtro = { eliminado: false };

  return Disposicion.find(filtro)
    .populate({ path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre email' } })
    .sort({ fecha_salida: -1 });
}

/**
 * Registra la salida final de la muestra (RF-086 a RF-093):
 * devolución al cliente o desecho. Actualiza el estado de la muestra, deja
 * evento público de cierre y, si se pide, notifica al cliente (RF-093).
 */
async function crear({ muestra_id, tipo, motivo, observacion, notificacion_cliente }, usuario) {
  validarId(muestra_id);

  let muestra;
  const disposicion = await mongoose.connection.transaction(async session => {
    muestra = await Muestra.findOneAndUpdate({ _id: muestra_id, eliminado: false }, { $inc:{__v:1} }, {new:true,session});
    if (!muestra) throw httpError(404, 'Muestra no encontrada');
    if (await Disposicion.exists({muestra_id}).session(session)) throw httpError(409,'La muestra ya tiene una disposición registrada');
    if (!['resultados_validados','cerrada','en_almacen'].includes(muestra.estado))
      throw httpError(409,'Finaliza y valida el análisis antes de registrar la salida física.');
    if (tipo === 'desecho') {
      if (!muestra.fecha_inicio_conservacion || !muestra.fecha_limite_conservacion)
        throw httpError(409,'Registra el periodo de conservación antes del desecho.');
      if (muestra.fecha_limite_conservacion > new Date()) throw httpError(409,'Todavía no terminó el periodo de conservación de siete días hábiles.');
      const aviso=await Notificacion.findOne({_id:muestra.aviso_disposicion_id,muestra_id,estado:'enviada',eliminado:false}).session(session);
      if (!aviso?.fecha_envio || aviso.fecha_envio > new Date()) throw httpError(409,'Envía el aviso previo al cliente antes de registrar el desecho.');
    }
    const [registro]=await Disposicion.create([{muestra_id,tipo,motivo,observacion:observacion || '',
      fecha_salida:new Date(),notificacion_cliente:Boolean(notificacion_cliente),realizada_por:usuario?.nombre || null}],{session});
    const anterior=muestra.estado;
    muestra.estado=tipo === 'devolucion' ? 'devuelta' : 'desechada';
    muestra.pendiente_disposicion=false;
    await muestra.save({session});
    await registrarEvento({muestra_id,tipo_evento:'cierre',estado_anterior:anterior,estado_nuevo:muestra.estado,
      descripcion:`Muestra ${tipo === 'devolucion' ? 'devuelta al cliente' : 'desechada'}: ${motivo}`,visible_cliente:true,usuario_id:usuario?.id || null},session);
    return registro;
  });

  if (notificacion_cliente) {
    await notificarAutomatica({
      muestra_id: muestra._id,
      cliente_id: muestra.cliente_id,
      tipo: 'conservacion',
      asunto: `Disposición final de tu muestra ${muestra.codigo}`,
      mensaje: `Tu muestra fue ${tipo === 'devolucion' ? 'devuelta' : 'desechada'}. Motivo: ${motivo}`
    });
  }

  return conRelaciones(disposicion);
}

export { listar, crear };
