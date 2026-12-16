import { prepararAdjuntos } from './adjuntos-incidencia.service.js';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Muestra from '../models/Muestra.js';
import EventoTrazabilidad from '../models/EventoTrazabilidad.js';
import Incidencia from '../models/Incidencia.js';
import Encuesta from '../models/Encuesta.js';
import Informe from '../models/Informe.js';
import Factura from '../models/Factura.js';
import FormularioSeguimiento from '../models/FormularioSeguimiento.js';
import { enviarFormularioMicrosoft } from '../services/microsoftForms.service.js';
import { httpError } from '../utils/responses.js';

const ETIQUETA_ESTADO = {
  ingresada: 'Ingresada',
  en_proceso: 'En proceso',
  en_analisis: 'En análisis',
  resultados_validados: 'Resultados validados',
  cerrada: 'Cerrada',
  rechazada: 'Rechazada',
  en_almacen: 'En almacén',
  devuelta: 'Devuelta',
  desechada: 'Desechada'
};

const TITULO_EVENTO = {
  ingreso: 'Muestra recibida',
  recepcion: 'Verificación completada',
  cambio_estado: 'Actualización de etapa',
  cambio_fecha: 'Fecha estimada actualizada',
  resultado: 'Resultado registrado',
  validacion: 'Resultados validados',
  observacion: 'Novedad del proceso',
  rechazo: 'Muestra rechazada',
  cierre: 'Proceso cerrado'
};

const TIPO_INCIDENCIA = {
  informativa: 'Informativa',
  demora: 'Demora',
  requiere_accion_cliente: 'Requiere acción del cliente'
};

async function buscarMuestra(codigo) {
  const buscado = String(codigo).trim().toUpperCase();

  let muestra = await Muestra.findOne({ codigo: buscado, eliminado: false });
  if (!muestra) muestra = await Muestra.findOne({ codigo_seguimiento: buscado.toLowerCase(), eliminado: false });

  if (!muestra) {
    throw httpError(404, 'No encontramos una muestra con ese código. Revisa los datos e inténtalo de nuevo.');
  }
  return muestra;
}

/**
 * Consulta PÚBLICA de una muestra (RF-075 a RF-084, RNF-004/005):
 * proyección sin datos internos, solo lo autorizado para compartir.
 */
async function consultarMuestra(codigo) {
  const muestra = await buscarMuestra(codigo);

  const [eventos, incidencias, demora, informe, factura] = await Promise.all([
    EventoTrazabilidad.find({ muestra_id: muestra._id, visible_cliente: true }).sort({ fecha: -1 }),
    Incidencia.find({
      muestra_id: muestra._id,
      eliminado: false,
      visible_cliente: true,
      estado: { $in: ['abierta', 'esperando_cliente', 'en_revision', 'aprobada', 'cerrada'] }
    }).sort({ fecha_creacion: -1 }),
    Incidencia.findOne({ muestra_id: muestra._id, eliminado: false, tipo: 'demora', estado: { $ne: 'cerrada' } }),
    Informe.findOne({ muestra_id: muestra._id, eliminado: false, estado: { $in: ['disponible', 'enviado'] } }).sort({version:-1}),
    Factura.findOne({ solicitud_id: muestra.solicitud_id, eliminado: false, estado: { $in: ['generada', 'enviada'] } })
  ]);
  const accesoInforme = informe && esCodigoPrivado(codigo)
    ? await Encuesta.exists({ muestra_id: muestra._id, estado: 'respondida', eliminado: false })
    : null;

  return {
    code: muestra.codigo,
    food: muestra.nombre_muestra,
    status: ETIQUETA_ESTADO[muestra.estado] || muestra.estado,
    dueDate: demora?.nueva_fecha_estimada || muestra.fecha_estimada_entrega || null,
    isDelayed: Boolean(demora),
    publicEvents: eventos.map((e) => ({
      at: e.fecha,
      title: TITULO_EVENTO[e.tipo_evento] || 'Actualización',
      description: e.descripcion
    })),
    incidentes: incidencias.map((i) => ({
      id: i._id,
      type: TIPO_INCIDENCIA[i.tipo] || i.tipo,
      text: i.descripcion,
      status: ({abierta:'Abierta',esperando_cliente:'Esperando tu respuesta',en_revision:'En revisión',aprobada:'Aprobada',cerrada:'Cerrada'})[i.estado],
      requiereRespuesta: i.estado === 'esperando_cliente'
    })),
    resultStatus: informe || muestra.estado === 'resultados_validados' ? 'Validado' : 'Pendiente',
    informeDisponible: Boolean(informe),
    informeDescargable: Boolean(accesoInforme),
    invoiceStatus: factura ? 'Generada' : 'Pendiente'
  };
}

const esCodigoPrivado = codigo => /^[a-f0-9]{32}$/i.test(codigo);

async function descargarInforme(codigo) {
  if (!esCodigoPrivado(codigo)) throw httpError(404, 'Abre el enlace privado que recibiste por correo.');
  const muestra = await buscarMuestra(codigo);
  const informe = await Informe.findOne({
    muestra_id: muestra._id, eliminado: false, estado: { $in: ['disponible', 'enviado'] }, pdf: { $ne: null },
  }).sort({ version: -1 }).select('+pdf');
  if (!informe?.pdf) throw httpError(404, 'El informe todavía no está disponible.');
  if (!await Encuesta.exists({ muestra_id: muestra._id, estado: 'respondida', eliminado: false }))
    throw httpError(403, 'Completa la encuesta para descargar el informe.');
  return informe.pdf;
}

/** Respuesta del cliente a una incidencia (RF-069/070). */
async function responderIncidencia(id, mensaje, codigo, archivos) {
  if (!mongoose.isObjectIdOrHexString(id)) throw httpError(404, 'Incidencia no encontrada');
  if (!esCodigoPrivado(String(codigo))) throw httpError(403,'Abre el enlace privado de seguimiento que recibiste por correo.');
  const muestra=await buscarMuestra(codigo);
  const texto=typeof mensaje === 'string' ? mensaje.trim() : '';
  if (!texto || texto.length>1000) throw httpError(400,'Escribe una respuesta de hasta 1000 caracteres.');
  const adjuntos=await prepararAdjuntos(archivos);
  const incidencia=await Incidencia.findOneAndUpdate({_id:id,muestra_id:muestra._id,eliminado:false,
    visible_cliente:true,estado:'esperando_cliente'},{$push:{respuestas:{tipo_usuario:'cliente',mensaje:texto,adjuntos,fecha:new Date()}},
      $set:{estado:'en_revision'}},{new:true});
  if (!incidencia) throw httpError(409,'La incidencia no pertenece a este seguimiento o ya recibió una respuesta.');
  return {ok:true};
}

/** Registra la encuesta de satisfacción (RF-098). */
async function registrarEncuesta({ codigo, calificacion, comentario }) {
  // Solo con el enlace privado: el código consecutivo (0042-2026) es fácil de
  // adivinar y permitiría calificar muestras de otros clientes.
  if (!esCodigoPrivado(String(codigo))) throw httpError(403, 'Abre el enlace privado de seguimiento que recibiste por correo.');
  const muestra = await buscarMuestra(codigo);
  // Una sola encuesta por muestra: si ya respondió, no se duplica la calificación.
  if (await Encuesta.exists({ muestra_id: muestra._id, estado: 'respondida', eliminado: false })) return { ok: true };

  const encuesta = await Encuesta.create({
    muestra_id: muestra._id,
    cliente_id: muestra.cliente_id,
    token: crypto.randomBytes(16).toString('hex'),
    estado: 'respondida',
    fecha_respuesta: new Date(),
    respuestas: [
      {
        pregunta: 'satisfaccion',
        calificacion: Number(calificacion),
        comentario: comentario || ''
      }
    ]
  });

  return { ok: true };
}

/**
 * Formulario OBLIGATORIO de la sección de seguimiento.
 * 1. Guarda la información en MongoDB (queda siempre registrada) y responde
 *    INMEDIATAMENTE con estado 'pendiente' (el envío a Microsoft Forms tarda
 *    ~30-60 s y no debe bloquear la petición ni el timeout del frontend).
 * 2. Dispara el reenvío al formulario oficial en segundo plano con Playwright,
 *    emitiendo el progreso por socket (callback `emitir`) y actualizando el
 *    registro al terminar. Si falla, el registro no se pierde: queda
 *    estado_envio='fallido' con el error.
 *
 * @param {object} datos - 26 campos del formulario.
 * @param {(tipo: 'progreso'|'resultado', payload: object) => void} [emitir]
 *   - notifica avance ('progreso') y desenlace ('resultado') por socket.
 */
async function registrarFormularioSeguimiento(datos, emitir = () => {}) {
  const registro = await FormularioSeguimiento.create(datos);

  // Fire-and-forget: la respuesta ya salió; el resultado llegará por socket
  // (o consultando GET /publico/seguimiento/:id/estado como respaldo).
  void enviarYActualizar(registro, datos, emitir);

  return {
    id: registro._id,
    envio: 'pendiente',
    fecha_creacion: registro.fecha_creacion
  };
}

/** Ejecuta Playwright, persiste el desenlace y notifica por socket. */
async function enviarYActualizar(registro, datos, emitir) {
  try {
    await enviarFormularioMicrosoft(datos, (evento) => emitir('progreso', evento));
    registro.estado_envio = 'enviado';
    registro.fecha_envio = new Date();
    registro.error_envio = null;
  } catch (error) {
    registro.estado_envio = 'fallido';
    registro.error_envio = String(error.message || error).slice(0, 500);
  }

  try {
    await registro.save();
  } catch (error) {
    console.error('[publico] No se pudo persistir el estado del envío:', error.message);
  }

  emitir('resultado', {
    id: registro._id,
    envio: registro.estado_envio,
    fecha_envio: registro.fecha_envio,
    ...(registro.estado_envio === 'fallido' ? { error_envio: registro.error_envio } : {})
  });
}

/** Estado del reenvío (respaldo si el socket no está disponible). */
async function obtenerEstadoEnvio(id) {
  const registro = await FormularioSeguimiento.findById(id)
    .select('estado_envio error_envio fecha_envio fecha_creacion');

  if (!registro) throw httpError(404, 'Formulario no encontrado');

  return {
    id: registro._id,
    envio: registro.estado_envio,
    fecha_envio: registro.fecha_envio,
    ...(registro.estado_envio === 'fallido' ? { error_envio: registro.error_envio } : {})
  };
}

export { consultarMuestra, responderIncidencia, registrarEncuesta, registrarFormularioSeguimiento, descargarInforme, obtenerEstadoEnvio };
