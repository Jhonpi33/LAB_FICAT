import express from 'express';
import { descargar } from '../services/informes.service.js';
import * as controller from '../controllers/informes.controller.js';
import { generarRules, estadoRules } from '../validators/informes.validators.js';
import validar from '../middlewares/validar.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission } from '../middlewares/roles.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'encargado'), requireWritePermission);

router.get('/', controller.listar);
router.get('/:id/pdf', async (req, res, next) => {
  try { res.set('Cache-Control', 'no-store').type('pdf').send(await descargar(req.params.id)); }
  catch (error) { next(error); }
});
router.post('/', generarRules, validar, controller.generar);
router.patch('/:id/estado', estadoRules, validar, controller.cambiarEstado);

export default router;
