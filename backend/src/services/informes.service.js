import { analisisVigentes } from './analisis-vigentes.js';
import mongoose from 'mongoose';
import Analisis from '../models/AnalisisMuestra.js';
import { generarInformePdf } from './informe-pdf.js';
import { enviarCorreo, enlace } from './correo.service.js';
import Informe from '../models/Informe.js';
import Muestra from '../models/Muestra.js';
import { generarNumeroInforme } from './secuencias.service.js';
import { registrarEvento } from './eventos.service.js';
import { httpError } from '../utils/responses.js';

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Informe no encontrado');
}

function conRelaciones(informe) {
  return Informe.populate(informe, [
    { path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre' } }
  ]);
}

async function listar({ q, estado }) {
  const filtro = { eliminado: false };

  if (estado) filtro.estado = estado;

  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filtro.$or = [{ numero_informe: regex }];
  }

  return Informe.find(filtro)
    .populate({ path: 'muestra_id', select: 'codigo nombre_muestra cliente_id', populate: { path: 'cliente_id', select: 'nombre' } })
    .sort({ fecha_creacion: -1 });
}

/**
 * Genera el informe de una muestra (RF-094): solo para muestras con resultados
 * validados (RF-096). Si ya existe un informe vigente, se versiona.
 */
async function generar(muestraId, usuario) {
  validarId(muestraId);

  // Serializa la asignación de versiones de esta muestra y guarda los resultados del mismo corte.
  const id = await mongoose.connection.transaction(async session => {
    const muestra = await Muestra.findOneAndUpdate({ _id: muestraId, eliminado: false },
      { $inc: { __v: 1 } }, { session, new: true });
    if (!muestra) throw httpError(404, 'Muestra no encontrada');

    if (muestra.estado !== 'resultados_validados') {
      throw httpError(400, 'La muestra debe tener los resultados validados para generar el informe');
    }

    const resultados = analisisVigentes(await Analisis.find({ muestra_id: muestraId })
      .populate('parametro_id', 'nombre').sort({ _id: 1 }).session(session));
    if (!resultados.length) throw httpError(400, 'La muestra no tiene análisis para incluir en el informe');
    const parametros = new Set(resultados.filter(a => a.estado === 'validado').map(a => String(a.parametro_id?._id || a.parametro_id)));
    if (resultados.some(a => a.estado !== 'validado') || muestra.parametros_ids.some(id => !parametros.has(String(id))))
      throw httpError(400, 'La muestra todavía tiene análisis sin validar');

    const anterior = await Informe.findOne({ muestra_id: muestra._id, eliminado: false }).sort({ version: -1 }).session(session);

    const informe = new Informe({
      muestra_id: muestra._id,
      numero_informe: await generarNumeroInforme(),
      estado: 'generado',
      version: anterior ? anterior.version + 1 : 1,
      regenerado_de: anterior?._id || null,
      generado_por: usuario?.nombre || null,
      fecha_generacion: new Date()
    });

    informe.pdf = await generarInformePdf(informe, muestra, resultados);
    await informe.save({ session });
    return informe._id;
  });
  const informe = await Informe.findById(id);
  return conRelaciones(informe);
}

/**
 * Cambia el estado: generado -> disponible -> enviado (enlace por correo, RNF-019).
 * Al pasar a "disponible" se registra un evento público de cierre (RF-081).
 */
async function cambiarEstado(id, { estado }, usuario) {
  validarId(id);

  const informe = await Informe.findOne({ _id: id, eliminado: false });
  if (!informe) throw httpError(404, 'Informe no encontrado');

  const orden = ['borrador', 'generado', 'disponible', 'enviado'];
  if (!orden.includes(estado)) throw httpError(400, 'Estado no válido');

  if (estado === informe.estado) return conRelaciones(informe);
  if (orden.indexOf(estado) !== orden.indexOf(informe.estado) + 1)
    throw httpError(409, 'Avanza el informe una etapa a la vez.');
  if (!await Informe.exists({ _id: id, pdf: { $type: 'binData' } }))
    throw httpError(409, 'Este informe histórico requiere una nueva versión con PDF.');
  if (estado === 'enviado') {
    const muestra = await Muestra.findOne({ _id: informe.muestra_id, eliminado: false }).populate('cliente_id', 'email');
    if (!muestra?.cliente_id?.email || !muestra.codigo_seguimiento)
      throw httpError(409, 'Completa el correo y el código de seguimiento de esta muestra.');
    await enviarCorreo(muestra.cliente_id.email, 'LABFICAT · Informe disponible ' + informe.numero_informe,
      'Consulta el estado de tu informe en ' + enlace('seguimiento', muestra.codigo_seguimiento));
  }
  informe.estado = estado;
  if (estado === 'disponible') {
    informe.fecha_disponibilidad = new Date();
    await registrarEvento({
      muestra_id: informe.muestra_id,
      tipo_evento: 'cierre',
      descripcion: `Informe ${informe.numero_informe} disponible para el cliente`,
      visible_cliente: true,
      usuario_id: usuario?.id || null
    });
  }

  await informe.save();
  return conRelaciones(informe);
}

export async function descargar(id) {
  validarId(id);
  const informe = await Informe.findOne({ _id: id, eliminado: false }).select('+pdf');
  if (!informe?.pdf) throw httpError(404, 'Esta versión histórica no tiene PDF archivado. Genera una nueva versión desde resultados validados.');
  return informe.pdf;
}

export { listar, generar, cambiarEstado };
