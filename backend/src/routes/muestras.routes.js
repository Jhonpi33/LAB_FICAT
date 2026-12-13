import * as inventario from '../services/inventario.service.js';
import { ok } from '../utils/responses.js';
import express from 'express';
import * as controller from '../controllers/muestras.controller.js';
import { crearRules, recepcionRules, etapaRules } from '../validators/muestras.validators.js';
import validar from '../middlewares/validar.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission } from '../middlewares/roles.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'encargado'), requireWritePermission);

const inventarioAccion = (accion, mensaje) => async (req,res,next) => {
  try { return ok(res,await accion(req.params.id,req.body,req.usuario),mensaje); } catch(error){next(error);}
};
router.get('/:id/inventario', inventarioAccion(inventario.obtener,'Inventario obtenido'));
router.patch('/:id/ubicacion', inventarioAccion(inventario.ubicacion,'Ubicación e historial guardados'));
router.patch('/:id/conservacion', inventarioAccion(inventario.conservar,'Periodo de conservación iniciado'));
router.post('/:id/aviso-disposicion', inventarioAccion((id,body,user)=>inventario.avisar(id,user),'El proveedor aceptó el aviso previo'));
router.post('/:id/rotulo/confirmar', inventarioAccion((id,body,user)=>inventario.confirmarRotulo(id,user),'Impresión y colocación registradas'));
router.get('/:id/rotulo', async (req,res,next) => {
  try {const pdf=await inventario.rotulo(req.params.id);res.set('Content-Type','application/pdf');res.set('Cache-Control','no-store');res.set('Content-Disposition','inline; filename="rotulo.pdf"');res.send(pdf);}catch(error){next(error);}
});
router.get('/', controller.listar);
router.post('/', crearRules, validar, controller.crear);
router.post('/:id/confirmacion', controller.enviarConfirmacion);
router.patch('/:id/recepcion', recepcionRules, validar, controller.recepcion);
router.patch('/:id/etapa', etapaRules, validar, controller.avanzarEtapa);

export default router;
