import express from 'express';
import { generarFormatoPdf } from '../services/formatos-pdf.js';
import Oferta from '../models/Oferta.js';
import Solicitud from '../models/Solicitud.js';
import CorreoOferta from '../models/CorreoOferta.js';
import mongoose from 'mongoose';
import { readFile } from 'node:fs/promises';
import Cliente from '../models/Cliente.js';
import Muestra from '../models/Muestra.js';
import Cotizacion from '../models/Cotizacion.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole, requireWritePermission } from '../middlewares/roles.js';
import { httpError } from '../utils/responses.js';

const base = new URL('../../plantillas/formatos/', import.meta.url);
const catalogo = JSON.parse(await readFile(new URL('fields.json', base), 'utf8'));
const esquema = new mongoose.Schema({ tipo: String, registro: mongoose.ObjectId, valores: Object, pdf: Buffer, firmada: Date }, { timestamps: true });
esquema.index({ tipo: 1, registro: 1 }, { unique: true });
const Documento = mongoose.model('FormatoInterno', esquema);
async function valoresIniciales(tipo, origen) {
  if (tipo !== 'oferta') {
    const fecha = valor => valor ? new Date(valor).toLocaleDateString('es-CO', { timeZone: 'America/Bogota' }) : '';
    const comunes = { A8: fecha(origen.fecha_recepcion || origen.fecha_creacion), B8: origen.codigo || '' };
    const fisico = { solido: 'Sólido', liquido: 'Líquido' }[origen.tipo_fisico] || '';
    if (tipo === 'orden') return { ...comunes, C8: fisico, D8: origen.nombre_muestra };
    const cliente = await Cliente.findById(origen.cliente_id).lean();
    const cotizacion = await Cotizacion.findOne({ solicitud_id: origen.solicitud_id, eliminado: false }).sort({ fecha_creacion: -1 }).lean();
    return { ...comunes, C8: cliente?.nombre || '', D8: cliente?.numero_documento || '',
      E8: cliente?.direccion || '', I8: cliente?.telefono || '', J8: cliente?.email || '',
      P8: fisico, Q8: origen.nombre_muestra, S8: cotizacion?.numero ? String(cotizacion.numero) : '',
      U8: fecha(origen.fecha_recepcion), W8: fecha(origen.fecha_estimada_entrega),
      Y8: String(origen.estado || '').replaceAll('_', ' ') };
  }
  const solicitud = await Solicitud.findById(origen.solicitud_id).populate('cliente_id').lean();
  const cliente = solicitud?.cliente_id;
  const inicial = { F2: String(origen.numero), I21: String(origen.subtotal), I22: String(origen.subtotal), I23: String(origen.total),
    B9: cliente?.nombre, B10: cliente?.numero_documento, B11: cliente?.direccion, F10: cliente?.nombre,
    F12: cliente?.email, F13: cliente?.telefono, C36: cliente?.nombre, C38: cliente?.numero_documento };
  origen.items.slice(0, 3).forEach((item, indice) => {
    const fila = 18 + indice;
    inicial['B' + fila] = item.descripcion;
    inicial['G' + fila] = String(item.cantidad);
    inicial['H' + fila] = String(item.precio_unitario);
    inicial['I' + fila] = String(item.subtotal);
  });
  return inicial;
}

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'encargado'), requireWritePermission);
router.use('/:tipo/:id', async (req, res, next) => {
  try {
    const { tipo, id } = req.params;
    if (!Object.hasOwn(catalogo, tipo) || !mongoose.isObjectIdOrHexString(id)) throw httpError(404, 'Formato no encontrado.');
    const modelo = tipo === 'oferta' ? Cotizacion : Muestra;
    const registro = await modelo.findOne({ _id: id, eliminado: false }).lean();
    if (!registro) throw httpError(404, 'Registro no encontrado.');
    req.formato = { tipo, registro: registro._id };
    req.origen = registro;
    res.set('Cache-Control','no-store');
    next();
  } catch (error) { next(error); }
});
router.get('/:tipo/:id', async (req,res,next) => {
  try {
    const doc = await Documento.findOne(req.formato).select('-pdf').lean();
    const origen = req.origen;
    const inicial = await valoresIniciales(req.formato.tipo, origen);
    res.json({ datos: { campos: catalogo[req.formato.tipo], valores: { ...inicial, ...doc?.valores }, guardado: Boolean(doc), revision: doc?.__v ?? 0, firmada: doc?.firmada } });
  } catch(error) { next(error); }
});
router.put('/:tipo/:id', async (req,res,next) => {
  try {
    const tipo = req.formato.tipo;
    const esOferta = tipo === 'oferta';
    if (esOferta && await Oferta.exists({ cotizacion: req.formato.registro }))
      throw httpError(409, 'Esta cotización utiliza la oferta firmada de Solicitudes.');
    const firmar = esOferta && req.body.acepto === true;
    const valores = {};
    for (const [, etiqueta, celda] of catalogo[tipo]) {
      const valor = req.body[celda] ?? '';
      if (typeof valor !== 'string' || valor.length > 180 || /[\x00-\x1F]/.test(valor)) throw httpError(400,'Revisa el campo '+etiqueta);
      valores[celda] = valor.trim();
    }
    const filtro = { ...req.formato };
    if (esOferta) {
      filtro.firmada = null;
      if (firmar) {
        if (req.origen.items.length > 3) throw httpError(409, 'Esta versión del formato admite tres ensayos. Utiliza la oferta de Solicitudes para incluirlos todos.');
        const obligatorias = ['F2','B9','B10','F12','F6','B14','F14'];
        for (const [, etiqueta, celda] of catalogo.oferta)
          if (obligatorias.includes(celda) && !valores[celda]) throw httpError(400, 'Completa ' + etiqueta + ' antes de firmar.');
        for (const [i, item] of req.origen.items.entries()) {
          const fila = 18 + i;
          if (!valores['B'+fila] || !valores['E'+fila] || !valores['F'+fila] ||
              Number(valores['G'+fila]) !== item.cantidad || Number(valores['H'+fila]) !== item.precio_unitario ||
              Number(valores['I'+fila]) !== item.subtotal)
            throw httpError(400, 'Completa el método y la técnica y comprueba los valores del ensayo ' + (i+1) + '.');
        }
        if (!valores.C36 || !valores.C38 || !valores.A27) throw httpError(400, 'Identifica al emisor y a la persona que acepta.');
        const borrador = await Documento.findOne({ ...filtro, __v: req.body.revision }).select('valores').lean();
        if (!borrador || Object.keys(valores).some(k => valores[k] !== borrador.valores[k]))
          throw httpError(409, 'Guarda y revisa los datos actuales antes de firmar.');
        filtro.__v = req.body.revision;
      }
    }
    const firmas = firmar ? [req.body.firmaEmisor, req.body.firmaCliente] : [];
    const pdf = await generarFormatoPdf(tipo, catalogo[tipo], valores, firmas);
    try {
      const cambios = { valores, pdf };
      if (firmar) cambios.firmada = new Date();
      const guardar = async session => {
        const doc = await Documento.findOneAndUpdate(filtro, { $set: cambios, $inc: { __v: 1 } }, { session, upsert: !firmar, new: true });
        if (!doc) throw httpError(409, 'El documento cambió. Ábrelo de nuevo.');
        if (!firmar) return;
        const cotizacion = await Cotizacion.findById(req.origen._id).session(session);
        const solicitud = await Solicitud.findById(cotizacion.solicitud_id).session(session).populate('cliente_id');
        if (!solicitud?.cliente_id || ['pagada','rechazada'].includes(solicitud.estado))
          throw httpError(409, 'Esta solicitud no admite una nueva aceptación.');
        if (Number(valores.I23) !== cotizacion.total) throw httpError(409, 'El total de la oferta debe coincidir con la cotización. Ingresa el valor en pesos sin separadores de miles.');
        await Oferta.create([{ solicitud: solicitud._id, cotizacion: cotizacion._id, clave: 'formato-' + cotizacion._id,
          numero: valores.F2 || String(cotizacion.numero), versionFormato: 6, cliente: solicitud.cliente_id.nombre,
          correo: solicitud.cliente_id.email, pdf, firmada: cambios.firmada }], { session });
        cotizacion.estado = 'aceptada';
        solicitud.estado = 'aceptada';
        await cotizacion.save({ session });
        await solicitud.save({ session });
        const eventos = solicitud.requiere_pago ? ['copia','produccion'] : ['copia'];
        await CorreoOferta.create(eventos.map(evento => ({ solicitud: solicitud._id, evento })), { session, ordered: true });
      };
      if (firmar) await mongoose.connection.transaction(guardar);
      else await guardar(null);
    } catch (error) {
      if (error.code === 11000) throw httpError(409, 'La oferta ya fue firmada.');
      throw error;
    }
    res.json({ok:true,mensaje:'Formato guardado.'});
  } catch(error) { next(error); }
});
router.get('/:tipo/:id/pdf', async (req,res,next) => {
  try {
    const doc = await Documento.findOne(req.formato).select('pdf');
    if (!doc) throw httpError(404,'Guarda el formulario primero.');
    res.type('application/pdf').send(doc.pdf);
  } catch(error) { next(error); }
});
export default router;
