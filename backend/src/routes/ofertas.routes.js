import express from 'express';
import Solicitud from '../models/Solicitud.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission } from '../middlewares/roles.js';
import { ok } from '../utils/responses.js';
import * as service from '../services/ofertas.service.js';

const router = express.Router();
const manejar = fn => (req,res,next) => fn(req,res).catch(next);
router.use((req,res,next) => { res.set('Cache-Control','no-store'); next(); });
router.get('/firma/:token/pdf', manejar(async (req,res) => res.type('pdf').send((await service.consultarFirma(req.params.token)).borrador)));
router.get('/firma/:token', manejar(async (req,res) => {
  const oferta = await service.consultarFirma(req.params.token);
  ok(res, { cliente: oferta.cliente, numero: oferta.numero });
}));
router.post('/firma/:token', manejar(async (req,res) => ok(res,null,await service.firmar(req.params.token, req.body))));
router.post('/firma/:token/rechazo', manejar(async (req,res) => ok(res,null,await service.rechazar(req.params.token))));
router.use(requireAuth, requireRole('admin','encargado'), requireWritePermission);
router.get('/clientes', manejar(async (req,res) => ok(res,await service.buscarCliente(req.query.q))));
router.post('/', manejar(async (req,res) => ok(res,await service.crear(req.body),'Solicitud y cotización guardadas.')));
router.get('/:id', manejar(async (req,res) => {
  const oferta = await service.obtener(req.params.id);
  const solicitud = await Solicitud.findById(oferta.solicitud).select('estado requiere_pago').lean();
  ok(res, { numero: oferta.numero, cliente: oferta.cliente, correo: oferta.correo,
    requierePago: Boolean(solicitud?.requiere_pago), pagoConfirmado: solicitud?.estado === 'pagada', envios: oferta.envios,
    firmada: oferta.firmada, enviada: oferta.enviada, produccionEnviada: oferta.produccionEnviada,
    reciboEnviado: oferta.reciboEnviado, rechazada: oferta.rechazada, cotizacion: oferta.cotizacion });
}));
router.get('/:id/pdf', manejar(async (req,res) => {
  const oferta = await service.obtener(req.params.id);
  res.type('pdf').send(oferta.pdf || oferta.borrador);
}));
router.post('/:id/firma-presencial', manejar(async (req,res) => {
  ok(res, null, await service.firmarPresencial(req.params.id, req.body));
}));
router.post('/:id/enviar', manejar(async (req,res) => ok(res,null,await service.enviar(req.params.id,req.body.destino))));
export default router;
