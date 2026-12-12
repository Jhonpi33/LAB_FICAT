import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { httpError } from '../utils/responses.js';
export async function generarFacturaPdf(factura) {
  const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const page=pdf.addPage([595,842]); let y=770;
  const linea=(valor,size=12,f=font)=>{
    const texto=String(valor).replace(/\s+/g,' ').trim();let fragmento='';
    try { for(const letra of texto){if(f.widthOfTextAtSize(fragmento+letra,size)>505){page.drawText(fragmento,{x:44,y,size,font:f});y-=20;fragmento='';}fragmento+=letra;}page.drawText(fragmento,{x:44,y,size,font:f});y-=28; }
    catch {throw httpError(422,'Revisa los caracteres del documento académico.');}
  };
  linea('LABFICAT · Documento académico',20,bold);
  linea('PRUEBA SIN VALIDEZ FISCAL',13,bold);
  page.drawLine({start:{x:44,y:y+5},end:{x:550,y:y+5},color:rgb(.16,.4,.23),thickness:1});y-=15;
  linea('Número: '+factura.numero);
  linea('Fecha: '+factura.fecha_generacion.toLocaleDateString('es-CO',{timeZone:'America/Bogota'}));
  linea('Cliente: '+(factura.solicitud_id?.cliente_id?.nombre || 'Cliente'));
  linea('Servicio: '+(factura.solicitud_id?.descripcion || 'Análisis de laboratorio'));
  linea('Referencia de pago simulado: '+(factura.pago_id?.referencia || 'Sin referencia'));
  linea('Total: $ '+Number(factura.valor_total).toLocaleString('es-CO'),16,bold);
  y-=20;
  linea('Generado para fines académicos. No corresponde a una factura electrónica validada por la DIAN.',11);
  linea('El pago se representa mediante una simulación dentro de LABFICAT.',11);
  pdf.setTitle('Documento académico '+factura.numero);
  return Buffer.from(await pdf.save());
}
