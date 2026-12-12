import { descargar } from '../services/facturas.service.js';
import express from 'express';
import * as controller from '../controllers/facturas.controller.js';
import { generarRules, estadoRules } from '../validators/facturas.validators.js';
import validar from '../middlewares/validar.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission, requireAdminWrite } from '../middlewares/roles.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'encargado'), requireWritePermission, requireAdminWrite);

router.get('/:id/pdf', async (req,res,next)=>{try{res.set('Cache-Control','no-store').type('pdf').send(await descargar(req.params.id));}catch(e){next(e);}});
router.get('/', controller.listar);
router.post('/', generarRules, validar, controller.generar);
router.patch('/:id/estado', estadoRules, validar, controller.cambiarEstado);

export default router;
