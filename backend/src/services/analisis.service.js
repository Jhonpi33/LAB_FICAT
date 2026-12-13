import mongoose from 'mongoose';
import AnalisisMuestra from '../models/AnalisisMuestra.js';
import Muestra from '../models/Muestra.js';
import ParametroAnalisis from '../models/ParametroAnalisis.js';
import { registrarEvento } from './eventos.service.js';
import { httpError } from '../utils/responses.js';

function validarId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(404, 'Análisis no encontrado');
}

async function listarPorMuestra(muestraId) {
  if (!mongoose.Types.ObjectId.isValid(muestraId)) throw httpError(404, 'Muestra no encontrada');
  const registros = await AnalisisMuestra.find({ muestra_id: muestraId })
    .populate('parametro_id', 'nombre unidad').sort({ numero_ejecucion: 1 }).lean();
  const ultimos = new Map();
  for (const registro of registros) ultimos.set(String(registro.parametro_id?._id || registro.parametro_id), registro._id);
  return registros.map(registro => ({ ...registro,
    historico: String(ultimos.get(String(registro.parametro_id?._id || registro.parametro_id))) !== String(registro._id)
  }));
}

/**
 * Crea los análisis iniciales para cada parámetro asignado a la muestra
 * (si no existen). Se llama al pasar la muestra a "en_analisis".
 */
async function crearIniciales(muestraId, session) {
  const muestra = await Muestra.findOne({ _id: muestraId, eliminado: false }).session(session || null);
  if (!muestra) throw httpError(404, 'Muestra no encontrada');

  const creados = [];
  for (const parametroId of muestra.parametros_ids || []) {
    const existe = await AnalisisMuestra.findOne({ muestra_id: muestra._id, parametro_id: parametroId, numero_ejecucion: 1 }).session(session || null);
    if (existe) continue;

    const parametro = await ParametroAnalisis.findOne({ _id: parametroId, eliminado: false }).session(session || null);
    const [analisis] = await AnalisisMuestra.create([{
      muestra_id: muestra._id,
      parametro_id: parametroId,
      numero_ejecucion: 1,
      tipo: 'inicial',
      estado: 'en_curso',
      unidad: parametro?.unidad || '',
      fecha_inicio: new Date()
    }], session ? { session } : {});
    creados.push(analisis);
  }
  return creados;
}

// Serializa las escrituras del expediente y conserva cada ejecución anterior.
async function modificar(id, usuario, operacion) {
  validarId(id);
  const salida = await mongoose.connection.transaction(async session => {
    const analisis = await AnalisisMuestra.findById(id).session(session);
    if (!analisis) throw httpError(404, 'Análisis no encontrado');
    const muestra = await Muestra.findOneAndUpdate({ _id: analisis.muestra_id, eliminado: false,
      estado: 'en_analisis', estado_recepcion: 'aceptada' }, { $inc: { __v: 1 } }, { session, new: true });
    if (!muestra) throw httpError(409, 'Solo puedes modificar resultados de una muestra aceptada y en análisis.');
    const ultima = await AnalisisMuestra.findOne({ muestra_id: analisis.muestra_id,
      parametro_id: analisis.parametro_id }).sort({ numero_ejecucion: -1 }).session(session);
    if (!ultima || !ultima._id.equals(analisis._id)) throw httpError(409, 'Esta ejecución es histórica y no se puede modificar.');
    const { registro, evento } = await operacion(analisis, session);
    await registrarEvento({ muestra_id: analisis.muestra_id, visible_cliente: false,
      usuario_id: usuario?.id || null, ...evento }, session);
    return registro._id;
  });
  return AnalisisMuestra.findById(salida).populate('parametro_id', 'nombre unidad');
}

async function registrarResultado(id, { resultado, valor }, usuario) {
  const texto = typeof resultado === 'string' ? resultado.trim() : '';
  if (!texto || texto.length > 300) throw httpError(400, 'Registra un resultado de hasta 300 caracteres.');
  const numero = valor === undefined || valor === null || valor === '' ? null : Number(valor);
  if (numero !== null && !Number.isFinite(numero)) throw httpError(400, 'El valor debe ser numérico.');
  return modificar(id, usuario, async (analisis, session) => {
    if (analisis.estado !== 'en_curso') throw httpError(409, 'El resultado ya fue registrado. Devuélvelo a análisis para crear una nueva ejecución.');
    analisis.resultado = texto;
    analisis.valor = numero;
    analisis.estado = 'completado';
    analisis.fecha_finalizacion = new Date();
    analisis.realizado_por = usuario?.nombre || null;
    await analisis.save({ session });
    return { registro: analisis, evento: { tipo_evento: 'resultado',
      descripcion: `Resultado registrado para el parámetro #${analisis.parametro_id}, ejecución ${analisis.numero_ejecucion}` } };
  });
}

async function cambiarEstado(id, { estado, motivo }, usuario) {
  if (!['validado', 'en_curso'].includes(estado)) throw httpError(400, 'Estado no válido');
  if (estado === 'en_curso' && (typeof motivo !== 'string' || !motivo.trim() || motivo.trim().length > 500))
    throw httpError(400, 'Indica el motivo de repetición, hasta 500 caracteres.');
  return modificar(id, usuario, async (analisis, session) => {
    if (analisis.estado !== 'completado') throw httpError(409, 'Solo puedes validar o devolver un resultado completado.');
    if (estado === 'validado') {
      analisis.estado = 'validado';
      analisis.fecha_validacion = new Date();
      analisis.validado_por = usuario?.nombre || null;
      await analisis.save({ session });
      return { registro: analisis, evento: { tipo_evento: 'validacion', descripcion: 'Resultado validado' } };
    }
    const [nueva] = await AnalisisMuestra.create([{
      muestra_id: analisis.muestra_id, parametro_id: analisis.parametro_id,
      numero_ejecucion: analisis.numero_ejecucion + 1, tipo: 'repeticion',
      motivo_repeticion: motivo.trim(), unidad: analisis.unidad, estado: 'en_curso', fecha_inicio: new Date()
    }], { session });
    return { registro: nueva, evento: { tipo_evento: 'repeticion',
      descripcion: `Ejecución ${nueva.numero_ejecucion}: ${motivo.trim()}` } };
  });
}

export { listarPorMuestra, crearIniciales, registrarResultado, cambiarEstado };
