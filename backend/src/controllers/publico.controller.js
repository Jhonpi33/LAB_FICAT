import * as service from '../services/publico.service.js';
import { ok } from '../utils/responses.js';

async function consultarMuestra(req, res, next) {
  try {
    const datos = await service.consultarMuestra(req.params.codigo);
    return ok(res, datos, 'Muestra encontrada');
  } catch (err) {
    next(err);
  }
}

async function responderIncidencia(req, res, next) {
  try {
    const datos = await service.responderIncidencia(req.params.id, req.body.mensaje, req.body.codigo, req.body.adjuntos);
    return ok(res, datos, 'Respuesta registrada correctamente');
  } catch (err) {
    next(err);
  }
}

async function registrarEncuesta(req, res, next) {
  try {
    const datos = await service.registrarEncuesta(req.body);
    return ok(res, datos, 'Encuesta registrada correctamente');
  } catch (err) {
    next(err);
  }
}

/**
 * Formulario obligatorio de la sección de seguimiento: guarda en MongoDB y
 * dispara el reenvío al formulario oficial de Microsoft Forms con Playwright
 * EN SEGUNDO PLANO. Responde de inmediato con envio='pendiente'; el avance y
 * el desenlace llegan por socket (eventos `seguimiento:progreso` y
 * `seguimiento:resultado`), correlacionados por el `cliente_id` que genera el
 * frontend. Si el socket no está disponible, el cliente puede consultar
 * GET /seguimiento/:id/estado.
 */
async function registrarFormularioSeguimiento(req, res, next) {
  try {
    const io = req.app.get('io');
    const clienteId = req.body.cliente_id;
    const emitir = (tipo, payload) => {
      if (!io || !clienteId) return;
      io.emit(`seguimiento:${tipo}`, { clienteId, ...payload });
    };

    const datos = await service.registrarFormularioSeguimiento(req.body, emitir);
    return ok(res, datos, 'Formulario registrado. Estamos enviándolo al laboratorio…');
  } catch (err) {
    next(err);
  }
}

/** Estado del reenvío (respaldo del socket). */
async function obtenerEstadoEnvio(req, res, next) {
  try {
    const datos = await service.obtenerEstadoEnvio(req.params.id);
    return ok(res, datos, 'Estado del envío');
  } catch (err) {
    next(err);
  }
}

export { consultarMuestra, responderIncidencia, registrarEncuesta, registrarFormularioSeguimiento, obtenerEstadoEnvio };
