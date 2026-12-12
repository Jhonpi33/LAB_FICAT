import mongoose from 'mongoose';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import Muestra from '../models/Muestra.js';
import Evento from '../models/EventoTrazabilidad.js';
import Notificacion from '../models/Notificacion.js';
import Cliente from '../models/Cliente.js';
import { registrarEvento } from './eventos.service.js';
import { reenviar } from './notificaciones.service.js';
import { limiteConservacion } from '../utils/dias-habiles.js';
import { httpError } from '../utils/responses.js';

function validar(id) { if (!mongoose.isObjectIdOrHexString(id)) throw httpError(404, 'Muestra no encontrada'); }
const activo = muestra => !['devuelta','desechada','rechazada'].includes(muestra.estado);
async function editar(id, usuario, operacion) {
  validar(id);
  return mongoose.connection.transaction(async session => {
    const muestra = await Muestra.findOneAndUpdate({ _id:id, eliminado:false }, { $inc:{__v:1} }, {new:true,session});
    if (!muestra) throw httpError(404,'Muestra no encontrada');
    if (!activo(muestra)) throw httpError(409,'La muestra ya no está activa en el laboratorio.');
    const evento = await operacion(muestra, session);
    await muestra.save({session});
    await registrarEvento({muestra_id:id, usuario_id:usuario?.id || null, ...evento}, session);
    return muestra;
  });
}

export async function ubicacion(id, datos, usuario) {
  const texto = typeof datos.ubicacion === 'string' ? datos.ubicacion.trim() : '';
  if (!texto || texto.length > 200 || !['ingresada','en_proceso','en_analisis'].includes(datos.clasificacion))
    throw httpError(400,'Indica una ubicación de hasta 200 caracteres y una clasificación válida.');
  return editar(id,usuario,async muestra => {
    const anterior=muestra.ubicacion || 'Sin ubicación';
    muestra.ubicacion=texto; muestra.ubicacion_clasificacion=datos.clasificacion; muestra.ubicacion_actualizado_en=new Date();
    return {tipo_evento:'ubicacion',ubicacion:texto,descripcion:`Ubicación: ${anterior} → ${texto} (${datos.clasificacion})`};
  });
}

export async function conservar(id, {fecha_inicio}, usuario) {
  const hoy = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota'}).format(new Date());
  let limite;
  try { limite=limiteConservacion(fecha_inicio); } catch { throw httpError(400,'Indica una fecha de inicio válida.'); }
  if (fecha_inicio > hoy) throw httpError(400,'El inicio de conservación no puede ser futuro.');
  return editar(id,usuario,async muestra => {
    if (!['resultados_validados','cerrada','en_almacen'].includes(muestra.estado)) throw httpError(409,'Finaliza y valida los resultados antes de iniciar la conservación.');
    if (muestra.fecha_inicio_conservacion) throw httpError(409,'La conservación ya tiene un inicio registrado.');
    const ingreso=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota'}).format(muestra.fecha_recepcion || muestra.fecha_creacion);
    const cierre=muestra.fecha_cierre ? new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota'}).format(muestra.fecha_cierre) : ingreso;
    if (fecha_inicio < ingreso || fecha_inicio < cierre) throw httpError(400,'La conservación debe empezar después de finalizar el análisis.');
    muestra.fecha_inicio_conservacion=new Date(fecha_inicio+'T00:00:00-05:00');
    muestra.fecha_limite_conservacion=limite; muestra.pendiente_disposicion=true;
    return {tipo_evento:'observacion',descripcion:`Inicio de conservación: ${fecha_inicio}. Periodo: 7 días hábiles. Límite: ${limite.toLocaleDateString('es-CO',{timeZone:'America/Bogota'})}`};
  });
}

export async function avisar(id, usuario, automatico = false) {
  const muestra = await editar(id,usuario,async (m,session) => {
    if (!m.fecha_inicio_conservacion) throw httpError(409,'Registra primero el inicio de conservación.');
    if (!m.aviso_disposicion_id) {
      const cliente=await Cliente.findOne({_id:m.cliente_id,eliminado:false}).session(session);
      if (!cliente?.email) throw httpError(409,'El cliente necesita un correo registrado.');
      const fecha=m.fecha_limite_conservacion.toLocaleDateString('es-CO',{timeZone:'America/Bogota'});
      const [aviso]=await Notificacion.create([{muestra_id:id,cliente_id:m.cliente_id,tipo:'conservacion',
        asunto:`LABFICAT · Aviso previo de disposición · ${m.codigo}`,
        mensaje:`La conservación de tu muestra ${m.codigo} finaliza el ${fecha}. Contacta al laboratorio para coordinar su retiro. Una vez vencido el periodo, el laboratorio podrá registrar su disposición final.`,
        correo_destino:cliente.email,envio_automatico:automatico}],{session});
      m.aviso_disposicion_id=aviso._id;
    }
    return {tipo_evento:'notificacion',descripcion:'Solicitud de envío del aviso previo de disposición'};
  });
  const aviso=await Notificacion.findById(muestra.aviso_disposicion_id);
  if (aviso?.estado !== 'enviada') await reenviar(muestra.aviso_disposicion_id);
  return obtener(id);
}

let programandoAvisos = false;
export async function programarAvisosConservacion() {
  if (programandoAvisos) return;
  programandoAvisos = true;
  try {
    const muestra=await Muestra.findOne({eliminado:false,pendiente_disposicion:true,
      fecha_inicio_conservacion:{$ne:null},fecha_limite_conservacion:{$lte:new Date(Date.now()+2*86400000)},
      aviso_disposicion_id:null,estado:{$in:['resultados_validados','cerrada','en_almacen']}})
      .sort({fecha_limite_conservacion:1}).select('_id');
    if(muestra) await avisar(muestra._id,null,true);
  } catch(error) {
    console.warn('No se completó el aviso de conservación. Revisa el correo del cliente y la bandeja de notificaciones.');
  } finally {programandoAvisos=false;}
}

export async function obtener(id) {
  validar(id);
  const muestra=await Muestra.findOne({_id:id,eliminado:false}).populate('parametros_ids','nombre unidad');
  if (!muestra) throw httpError(404,'Muestra no encontrada');
  const historial=await Evento.find({muestra_id:id,tipo_evento:{$in:['ubicacion','rotulo','observacion','notificacion']}}).sort({fecha:-1}).lean();
  const aviso=muestra.aviso_disposicion_id ? await Notificacion.findById(muestra.aviso_disposicion_id).select('estado fecha_envio error_ultimo_intento') : null;
  return {muestra,historial,aviso};
}

export async function rotulo(id) {
  const {muestra:m}=await obtener(id);
  const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const page=pdf.addPage([340,230]);
  page.drawRectangle({x:8,y:8,width:324,height:214,borderWidth:1,borderColor:rgb(.16,.4,.23)});
  let y=203;
  const linea=(texto,size=10,f=font) => {
    const palabras=String(texto).replace(/\s+/g,' ').trim().split(' '); let l='';
    for(const palabra of palabras){
      const candidato=l ? l+' '+palabra : palabra;
      if(f.widthOfTextAtSize(candidato,size)>300 && l){page.drawText(l,{x:18,y,size,font:f});y-=size+4;l=palabra;}
      else l=candidato;
    }
    page.drawText(l,{x:18,y,size,font:f});y-=size+6;
  };
  linea('LABFICAT · IDENTIFICACION DE MUESTRA',11,bold);
  linea(m.codigo,16,bold); linea(m.nombre_muestra);
  linea(`Tipo: ${m.tipo_fisico} · Cantidad: ${m.cantidad} ${m.unidad}`);
  linea('Ingreso: '+m.fecha_recepcion.toLocaleDateString('es-CO',{timeZone:'America/Bogota'}));
  linea('Ensayos: '+m.parametros_ids.map(p=>p.nombre).join(', '),9);
  if(y<12) throw httpError(400,'El rótulo tiene demasiado contenido. Revisa los nombres de la muestra y sus ensayos.');
  return Buffer.from(await pdf.save());
}

export async function confirmarRotulo(id, usuario) {
  return editar(id,usuario,async muestra => {muestra.rotulo_impreso=true;return {tipo_evento:'rotulo',descripcion:'El usuario confirmó la impresión y colocación del rótulo.'};});
}
