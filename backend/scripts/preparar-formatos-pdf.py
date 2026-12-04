"""Regenera las bases de impresión al modificar los Excel. Requiere LibreOffice y pdfplumber."""
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

import pdfplumber

BASE = Path(__file__).resolve().parents[1] / 'plantillas' / 'formatos'
CAMPOS = json.loads((BASE / 'fields.json').read_text())
MARCAS = re.compile(rb'<t>X[0-9]{2}</t>')


def medir(archivo, tipo):
    with pdfplumber.open(archivo) as pdf:
        if len(pdf.pages) != 1:
            raise ValueError(f'El formato {tipo} debe ocupar una página.')
        pagina = pdf.pages[0]
        celdas = pagina.find_tables()[0].cells
        palabras = pagina.extract_words(extra_attrs=['size'])
        marcas = {p['text']: p for p in palabras if re.fullmatch(r'X\d\d', p['text'])}
        salida = {}
        for marca, _, direccion in CAMPOS[tipo]:
            p = marcas[marca]
            x, y = (p['x0'] + p['x1']) / 2, (p['top'] + p['bottom']) / 2
            izq, arriba, der, abajo = next(c for c in celdas if c[0] <= x <= c[2] and c[1] <= y <= c[3])
            if tipo == 'oferta' and marca in ('X00', 'X01'):
                # El encabezado institucional comparte celda con varios rótulos.
                izq, arriba, der, abajo = p['x0'], p['top'] - 2, p['x0'] + (der-izq)*.18, p['bottom'] + 2
            if tipo == 'oferta' and marca == 'X15':
                arriba = p['top'] - 3
            salida[direccion] = [round(n, 3) for n in (izq, pagina.height - abajo, der-izq, abajo-arriba, p['size'])]
        firmas = []
        if tipo == 'oferta':
            # Las dos imágenes transparentes bajo el encabezado marcan las firmas.
            for img in sorted(pagina.images, key=lambda i: i['top'])[1:]:
                firmas.append([round(img[k], 3) for k in ('x0', 'y0', 'width', 'height')])
            if len(firmas) != 2:
                raise ValueError('Verifica las posiciones de las dos firmas de la oferta.')
        return dict(celdas=salida, firmas=firmas)


def preparar():
    with tempfile.TemporaryDirectory() as temporal:
        tmp = Path(temporal)
        blanco = tmp / 'blanco'
        blanco.mkdir()
        def convertir(libros, carpeta):
            subprocess.run([os.environ.get('SOFFICE_BIN', 'soffice'),
                            '-env:UserInstallation=' + (tmp / 'perfil').as_uri(),
                            '--headless', '--convert-to', 'pdf', '--outdir', str(carpeta),
                            *map(str, libros)], check=True)
        libros = [BASE / (tipo + '.xlsx') for tipo in CAMPOS]
        convertir(libros, tmp)
        for libro in libros:
            with ZipFile(libro) as origen, ZipFile(blanco / libro.name, 'w', ZIP_DEFLATED) as copia:
                for nombre in origen.namelist():
                    contenido = origen.read(nombre)
                    if nombre == 'xl/worksheets/sheet1.xml':
                        contenido = MARCAS.sub(b'<t></t>', contenido)
                    copia.writestr(nombre, contenido)
        convertir([blanco / libro.name for libro in libros], blanco)
        geometria = {}
        for tipo in CAMPOS:
            nombre = tipo + '.pdf'
            geometria[tipo] = medir(tmp / nombre, tipo)
            (BASE / nombre).write_bytes((blanco / nombre).read_bytes())
        (BASE / 'celdas-pdf.json').write_text(json.dumps(geometria, indent=2) + '\n')


if __name__ == '__main__':
    preparar()
