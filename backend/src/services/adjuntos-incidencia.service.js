import sharp from 'sharp';
import mongoose from 'mongoose';
import Incidencia from '../models/Incidencia.js';
import Muestra from '../models/Muestra.js';
import { httpError } from '../utils/responses.js';

export async function prepararAdjuntos(archivos = []) {
  if (!Array.isArray(archivos) || archivos.length > 2) throw httpError(400,'Adjunta como máximo dos archivos PDF, PNG o JPG de hasta 1 MB cada uno.');
  const salida=[];
  for (const archivo of archivos) {
    if (typeof archivo.contenido !== 'string' || archivo.contenido.length > 1398104 || !/^[A-Za-z0-9+/]*={0,2}$/.test(archivo.contenido)) throw httpError(400,'El archivo no es válido o supera 1 MB.');
    let contenido=Buffer.from(archivo.contenido,'base64'), tipo;
    if (!contenido.length || contenido.length > 1048576) throw httpError(400,'El archivo no es válido o supera 1 MB.');
    if (contenido.subarray(0,5).toString() === '%PDF-' && contenido.subarray(-1024).toString().includes('%%EOF')) tipo='application/pdf';
    else {
      try {
        const imagen=sharp(contenido,{limitInputPixels:12000000});
        const meta=await imagen.metadata();
        if (!['png','jpeg'].includes(meta.format)) throw Error();
        contenido=await imagen.rotate().png().toBuffer(); tipo='image/png';
        if(contenido.length > 1048576) throw Error();
      } catch { throw httpError(400,'Solo se admiten documentos PDF e imágenes PNG o JPG válidas de hasta 1 MB.'); }
    }
    const nombre=String(archivo.nombre || 'documento').replace(/[\\/\r\n\x00-\x1f]/g,'_').slice(0,100);
    salida.push({nombre,tipo,tamano:contenido.length,contenido});
  }
  return salida;
}

export async function descargarAdjunto({id,respuestaId,adjuntoId}, codigo) {
  if (![id,respuestaId,adjuntoId].every(mongoose.isObjectIdOrHexString)) throw httpError(404,'Documento no encontrado');
  const filtro={_id:id,eliminado:false};
  if (codigo !== undefined) {
    if (!/^[a-f0-9]{32}$/i.test(String(codigo))) throw httpError(404,'Usa el enlace privado de seguimiento.');
    const muestra=await Muestra.findOne({codigo_seguimiento:String(codigo).toLowerCase(),eliminado:false});
    if (!muestra) throw httpError(404,'Documento no encontrado');
    filtro.muestra_id=muestra._id; filtro.visible_cliente=true;
  }
  const incidencia=await Incidencia.findOne(filtro).select('+respuestas.adjuntos.contenido');
  const respuesta=incidencia?.respuestas.id(respuestaId);
  const archivo=respuesta && !respuesta.eliminado ? respuesta.adjuntos.id(adjuntoId) : null;
  if (!archivo) throw httpError(404,'Documento no encontrado');
  return archivo;
}

export const servirAdjunto = publico => async (req,res,next) => {
  try {
    const archivo=await descargarAdjunto(req.params,publico ? req.query.codigo || '' : undefined);
    res.set('Cache-Control','no-store'); res.set('X-Content-Type-Options','nosniff'); res.set('Content-Security-Policy',"sandbox");
    res.set('Content-Disposition',`attachment; filename="documento"; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`);
    res.type(archivo.tipo).send(archivo.contenido);
  } catch(error){next(error);}
};
