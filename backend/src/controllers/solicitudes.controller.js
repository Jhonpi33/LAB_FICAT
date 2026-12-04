import * as service from '../services/solicitudes.service.js';
import { ok } from '../utils/responses.js';

async function listar(req, res, next) {
  try {
    const datos = await service.listar(req.query);
    return ok(res, datos, 'Solicitudes obtenidas correctamente');
  } catch (err) {
    next(err);
  }
}

async function crear(req, res, next) {
  try {
    const datos = await service.crear(req.body);
    return ok(res, datos, 'Solicitud registrada correctamente');
  } catch (err) {
    next(err);
  }
}

async function editar(req, res, next) {
  try {
    const datos = await service.editar(req.params.id, req.body);
    return ok(res, datos, 'Solicitud actualizada correctamente');
  } catch (err) {
    next(err);
  }
}

async function cambiarEstado(req, res, next) {
  try {
    const datos = await service.cambiarEstado(req.params.id, req.body.estado);
    return ok(res, datos, 'Estado actualizado correctamente');
  } catch (err) {
    next(err);
  }
}

async function eliminar(req, res, next) {
  try {
    await service.eliminar(req.params.id, req.usuario);
    return ok(res, null, 'Solicitud eliminada correctamente');
  } catch (err) {
    next(err);
  }
}

export { listar, crear, editar, cambiarEstado, eliminar };
