import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { httpError } from '../utils/responses.js';
import { validarFirma } from './oferta-pdf.js';

const base = new URL('../../plantillas/formatos/', import.meta.url);
const formatos = JSON.parse(await readFile(new URL('celdas-pdf.json', base), 'utf8'));

function lineasDeTexto(valor, ancho, fuente, tamano) {
  const lineas = [];
  let linea = '';
  for (const palabra of valor.trim().split(/\s+/u)) {
    const siguiente = linea ? linea + ' ' + palabra : palabra;
    if (fuente.widthOfTextAtSize(siguiente, tamano) <= ancho) {
      linea = siguiente;
      continue;
    }
    if (linea) lineas.push(linea);
    linea = '';
    for (const letra of palabra) {
      if (linea && fuente.widthOfTextAtSize(linea + letra, tamano) > ancho) {
        lineas.push(linea);
        linea = '';
      }
      linea += letra;
    }
  }
  if (linea) lineas.push(linea);
  return lineas;
}

function escribir(pagina, fuente, caja, valor, etiqueta) {
  const [x, y, ancho, alto] = caja;
  let tamano = Math.min(9, alto - 1);
  try {
    while (tamano >= 2.25) {
      const lineas = lineasDeTexto(valor, ancho - 2, fuente, tamano);
      const paso = tamano * 1.15;
      if (paso * lineas.length <= alto - 1) {
        const inicio = y + (alto + paso * lineas.length) / 2 - tamano;
        lineas.forEach((linea, i) => pagina.drawText(linea, { x: x + 1, y: inicio - i * paso, font: fuente, size: tamano }));
        return;
      }
      tamano -= .25;
    }
  } catch {
    throw httpError(400, 'Revisa los caracteres del campo ' + etiqueta + '.');
  }
  throw httpError(400, 'El texto de ' + etiqueta + ' excede el espacio del formato.');
}

export async function generarFormatoPdf(tipo, campos, valores, firmas = []) {
  const formato = formatos[tipo];
  const pdf = await PDFDocument.load(await readFile(new URL(tipo + '.pdf', base)));
  const pagina = pdf.getPage(0);
  const fuente = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [, etiqueta, celda] of campos) {
    if (valores[celda]) escribir(pagina, fuente, formato.celdas[celda], valores[celda], etiqueta);
  }
  for (const [indice, valor] of firmas.entries()) {
    const imagen = await pdf.embedPng(await validarFirma(valor));
    const [x, y, ancho, alto] = formato.firmas[indice];
    const size = imagen.scaleToFit(ancho, alto);
    pagina.drawImage(imagen, { x, y: y + (alto - size.height) / 2, ...size });
  }
  return Buffer.from(await pdf.save());
}
