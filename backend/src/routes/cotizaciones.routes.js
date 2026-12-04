import express from 'express';
import * as controller from '../controllers/cotizaciones.controller.js';
import { crearRules, estadoRules } from '../validators/cotizaciones.validators.js';
import validar from '../middlewares/validar.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission } from '../middlewares/roles.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'encargado'), requireWritePermission);

router.get('/', controller.listar);
router.post('/', crearRules, validar, controller.crear);
router.patch('/:id/estado', estadoRules, validar, controller.cambiarEstado);

export default router;
