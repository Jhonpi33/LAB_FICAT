import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { httpError } from '../utils/responses.js';

export async function generarInformePdf(informe, muestra, analisis) {
  if (!analisis.length || analisis.some(a => a.estado !== 'validado'))
    throw httpError(409, 'Completa y valida todos los resultados antes de generar el informe.');

  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle('Informe ' + informe.numero_informe);
  let hoja, y;
  function nuevaPagina() {
    hoja = pdf.addPage([595, 842]);
    hoja.drawText('LABFICAT   /   Informe de resultados', { x: 44, y: 780, font: negrita, size: 18, color: rgb(.07, .30, .19) });
    hoja.drawText(informe.numero_informe + '   ·   Versión ' + informe.version, { x: 44, y: 754, font: normal, size: 11 });
    hoja.drawText(String(pdf.getPageCount()), { x: 530, y: 32, font: normal, size: 9 });
    y = 715;
  }
  function texto(valor, font = normal, size = 11) {
    let linea = '';
    function imprimir() {
      if (y < 62) nuevaPagina();
      hoja.drawText(linea.trimEnd(), { x: 44, y, font, size });
      y -= size + 5;
      linea = '';
    }
    for (const palabra of String(valor).normalize('NFC').split(/\s+/u)) {
      try {
        if (linea && font.widthOfTextAtSize(linea + palabra, size) > 505) imprimir();
        for (const letra of palabra) {
          if (font.widthOfTextAtSize(linea + letra, size) > 505) imprimir();
          linea += letra;
        }
      } catch {
        throw httpError(422, 'El informe contiene un carácter incompatible con la fuente. Revisa los resultados antes de emitirlo.');
      }
      linea += ' ';
    }
    imprimir();
  }
  nuevaPagina();
  texto('Muestra ' + muestra.codigo + ' · ' + muestra.nombre_muestra, negrita);
  texto('Fecha de emisión: ' + informe.fecha_generacion.toLocaleDateString('es-CO', { timeZone: 'America/Bogota' }));
  y -= 10;
  for (const fila of analisis) {
    if (y < 115) nuevaPagina();
    texto(fila.parametro_id?.nombre || 'Parámetro de análisis', negrita, 12);
    texto(fila.resultado);
    if (fila.valor != null) texto('Valor: ' + fila.valor + ' ' + (fila.unidad || ''));
    y -= 8;
  }
  return Buffer.from(await pdf.save());
}
