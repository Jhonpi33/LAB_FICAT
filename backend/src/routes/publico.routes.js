import { servirAdjunto } from '../services/adjuntos-incidencia.service.js';
import express from 'express';
import * as controller from '../controllers/publico.controller.js';
import { codigoRule, respuestaRules, encuestaRules, seguimientoRules, idFormularioRule } from '../validators/publico.validators.js';
import validar from '../middlewares/validar.js';
import { descargarInforme } from '../services/publico.service.js';
import { limiteSeguimiento } from '../middlewares/limites.js';

// Rutas PÚBLICAS (sin token): consulta de muestra, respuesta a incidencia y
// encuesta de satisfacción (RF-075 a RF-084, RF-098, RNF-004).
const router = express.Router();

router.get('/muestras/:codigo', codigoRule, validar, controller.consultarMuestra);
router.get('/muestras/:codigo/informe', codigoRule, validar, async (req, res, next) => {
  try {
    const pdf = await descargarInforme(req.params.codigo);
    return res.set('Cache-Control', 'no-store').type('pdf').send(pdf);
  } catch (error) {
    next(error);
  }
});
router.get('/incidencias/:id/respuestas/:respuestaId/adjuntos/:adjuntoId', servirAdjunto(true));
router.post('/incidencias/:id/respuesta', respuestaRules, validar, controller.responderIncidencia);
router.post('/encuestas', encuestaRules, validar, controller.registrarEncuesta);
router.post('/seguimiento', limiteSeguimiento, seguimientoRules, validar, controller.registrarFormularioSeguimiento);
router.get('/seguimiento/:id/estado', idFormularioRule, validar, controller.obtenerEstadoEnvio);

export default router;
