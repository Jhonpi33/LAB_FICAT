/**
 * @fileoverview /services/microsoftForms.service.js
 * Envío AUTOMÁTICO del formulario oficial de Microsoft Forms con Playwright.
 *
 * El formulario oficial es MULTI-PÁGINA (8 páginas con botón "Siguiente" y
 * "Enviar" al final). El algoritmo por página es:
 *   1. Llena todos los campos de MAPEO visibles en la página actual.
 *   2. Si hay botón "Enviar" → lo pulsa y espera la confirmación.
 *   3. Si no, pulsa "Siguiente" y repite (máx. 12 páginas).
 *
 * Selectores reales verificados con inspección del DOM (scripts/dom-forms/):
 *   - Pregunta:  div[data-automation-id="questionItem"] con
 *                [id^="QuestionId_"] .text-format-content (título exacto)
 *   - Texto:     input[data-automation-id="textInput"] o textarea dentro del
 *                ítem, enlazado por aria-labelledby="QuestionId_<id>"
 *   - Opciones:  input[type="radio"][value="TEXTO EXACTO DE LA OPCIÓN"]
 *   - Fecha:     input[role="combobox"] con placeholder "Especifique la fecha
 *                (d/M/yyyy)" → se llena como d/M/yyyy (sin ceros).
 *
 * Playwright se importa de forma diferida para que el servidor pueda arrancar
 * aunque aún no esté instalado (npm install playwright).
 * Variables de entorno:
 *   FORMS_URL      -> URL del formulario (usa la oficial por defecto)
 *   FORMS_HEADLESS -> '0' para ver el navegador durante la ejecución
 */
import fs from 'node:fs';

const FORM_URL_OFICIAL =
  'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAa__XpuEmNUN01QVDdVMEFTVEFSNTkwNVVNNE1MUzRBVi4u'

/** Mapeo campo del backend -> título EXACTO del formulario oficial. */
const MAPEO = [
  { campo: 'autoriza_privacidad', tipo: 'opcion', titulo: '¿Autoriza el tratamiento de sus datos personales y acepta las políticas de privacidad del SENA?' },
  { campo: 'nombre_completo', tipo: 'texto', titulo: 'Nombre Completo' },
  { campo: 'identificacion', tipo: 'texto', titulo: 'Número de Identificación (Cédula/NIT)' },
  { campo: 'telefono', tipo: 'texto', titulo: 'Teléfono de Contacto' },
  { campo: 'correo', tipo: 'texto', titulo: 'Correo Electrónico' },
  { campo: 'clasificacion', tipo: 'opcion', titulo: 'Clasificación/Tipología' },
  { campo: 'departamento', tipo: 'texto', titulo: 'Departamento' },
  { campo: 'ciudad', tipo: 'texto', titulo: 'Ciudad o municipio' },
  { campo: 'direccion', tipo: 'texto', titulo: 'Dirección' },
  { campo: 'contacto_cupon', tipo: 'opcion', titulo: '¿Cómo prefiere ser contactado para el envío del cupón de pago?' },
  { campo: 'tipo_tramite', tipo: 'opcion', titulo: 'Tipo de trámite' },
  { campo: 'descripcion_muestra', tipo: 'texto', titulo: 'Descripción de la muestra: tipo y matriz (Ej: "Agua tratada", "Queso fresco", "Jugo de caja").' },
  { campo: 'cantidad_muestras', tipo: 'texto', titulo: 'Cantidad de muestras' },
  { campo: 'ensayos_solicitados', tipo: 'texto', titulo: '¿Qué ensayos o parámetros desea analizar? (Ej: humedad, pH, proteína, grasas)' },
  { campo: 'fecha_toma_muestra', tipo: 'fecha', titulo: 'Fecha estimada de toma de la muestra.' },
  { campo: 'observaciones', tipo: 'texto', titulo: 'Observaciones adicionales sobre la muestra (Condiciones de transporte, temperatura, etc.).' },
  { campo: 'numero_cotizacion', tipo: 'texto', titulo: 'Número de cotización' },
  { campo: 'estado_pago', tipo: 'opcion', titulo: 'Estado del pago' },
  { campo: 'referencia_cupon', tipo: 'texto', titulo: 'Si el cupón falló, indique el número de documento o referencia para que el laboratorio lo regenere manualmente.' },
  { campo: 'reclamo', tipo: 'texto', titulo: 'Describa su reclamo, petición o queja.' },
  { campo: 'codigo_relacionado', tipo: 'texto', titulo: 'Código de muestra o número de cotización relacionado (si aplica)' },
  { campo: 'preferencia_respuesta', tipo: 'opcion', titulo: '¿Cómo prefiere que le respondamos?' },
  { campo: 'calificacion_atencion', tipo: 'opcion', titulo: '¿Cómo califica la atención recibida por el laboratorio?' },
  { campo: 'calificacion_oportuna', tipo: 'opcion', titulo: '¿La entrega de resultados fue oportuna?' },
  { campo: 'como_conocio', tipo: 'opcion', titulo: '¿Cómo conoció el laboratorio?' },
  { campo: 'sugerencias', tipo: 'texto', titulo: 'Sugerencias o comentarios para mejorar el servicio' },
];

/** Import diferido: el servidor no necesita Playwright para arrancar. */
let chromiumRef = null;
async function cargarChromium() {
  if (!chromiumRef) {
    try {
      ({ chromium: chromiumRef } = await import('playwright'));
    } catch {
      throw new Error(
        'Playwright no está instalado. Ejecuta: npm install playwright'
      );
    }
  }
  return chromiumRef;
}

function escaparRegExp(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escaparAtributo(texto) {
  return String(texto).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Ítem de pregunta (div[data-automation-id="questionItem"]) cuyo título
 * coincide EXACTAMENTE con `titulo` (ignora la numeración "N." que vive en
 * un span hermano). La búsqueda se acota a questionItem para excluir los
 * TÍTULOS DE SECCIÓN (p. ej. la sección "Tipo de trámite" tiene el mismo
 * texto que la pregunta 11). Devuelve un locator; count() = ¿está en la página?
 */
function itemPregunta(page, titulo) {
  const rx = new RegExp('^\\s*' + escaparRegExp(titulo) + '\\s*$');
  return page
    .locator('[data-automation-id="questionItem"] [id^="QuestionId_"] .text-format-content')
    .filter({ hasText: rx })
    .first()
    .locator('xpath=ancestor::div[@data-automation-id="questionItem"][1]');
}

async function esperarItem(page, titulo) {
  const item = itemPregunta(page, titulo);
  await item.waitFor({ state: 'visible', timeout: 20000 });
  return item;
}

async function llenarTexto(page, titulo, valor) {
  const item = await esperarItem(page, titulo);
  const entrada = item
    .locator('input[data-automation-id="textInput"], textarea')
    .first();
  await entrada.waitFor({ state: 'visible', timeout: 10000 });
  await entrada.fill(String(valor ?? ''));
}

async function seleccionarOpcion(page, titulo, valor) {
  if (!valor) return; // campo opcional vacío: no se toca
  const item = await esperarItem(page, titulo);

  // A) Por rol accesible: sirve para opciones normales (aria-labelledby),
  //    preguntas tipo matriz/Likert (aria-label=" Bueno", value=1) y
  //    preguntas de selección múltiple (role="checkbox").
  //    Playwright normaliza los espacios del nombre accesible.
  const porRolRadio = item.getByRole('radio', { name: valor, exact: true });
  if ((await porRolRadio.count()) > 0) {
    await porRolRadio.first().click();
    return;
  }
  const porRolCheck = item.getByRole('checkbox', { name: valor, exact: true });
  if ((await porRolCheck.count()) > 0) {
    await porRolCheck.first().click();
    return;
  }

  // B) Respaldo: atributo value con el texto exacto de la opción.
  const escapado = escaparAtributo(valor);
  const porValor = item.locator(
    `input[type="radio"][value="${escapado}"], input[type="checkbox"][value="${escapado}"]`
  );
  if ((await porValor.count()) > 0) {
    await porValor.first().click();
    return;
  }

  throw new Error(`No se encontró la opción "${valor}" en "${titulo}"`);
}

async function llenarFecha(page, titulo, iso) {
  const item = await esperarItem(page, titulo);
  const entrada = item
    .locator('input[role="combobox"], input[type="date"]')
    .first();
  await entrada.waitFor({ state: 'visible', timeout: 10000 });

  const tipo = (await entrada.getAttribute('type')) || '';
  if (tipo === 'date') {
    await entrada.fill(String(iso));
    return;
  }
  // Placeholder oficial: "Especifique la fecha (d/M/yyyy)" → d/M/yyyy.
  const [anio, mes, dia] = String(iso).split('-');
  await entrada.fill(`${Number(dia)}/${Number(mes)}/${anio}`);
}

/** Total de páginas del formulario oficial (verificado en scripts/dom-forms/). */
const TOTAL_PAGINAS = 8;

/**
 * Abre el formulario oficial, navega sus páginas llenando los 26 campos y
 * pulsa "Enviar". Devuelve { envio: 'enviado' } o lanza Error con el detalle.
 *
 * @param {object} datos - 26 campos del formulario (ver MAPEO).
 * @param {(evento: {tipo: string, pagina?: number, totalPaginas?: number,
 *   mensaje: string}) => void} [emitir] - Callback de progreso para que el
 *   backend lo reenvíe por socket al frontend (opcional).
 */
export async function enviarFormularioMicrosoft(datos, emitir = () => {}) {
  const chromium = await cargarChromium();
  const url = process.env.FORMS_URL || FORM_URL_OFICIAL;
  const headless = process.env.FORMS_HEADLESS !== '0';

  emitir({ tipo: 'inicio', mensaje: 'Abriendo el formulario oficial…' });

  // Chromium de Playwright; si no está descargado, usa el Edge del sistema.
  let navegador;
  let pagina = null;
  try {
    navegador = await chromium.launch({ headless });
  } catch {
    navegador = await chromium.launch({ headless, channel: 'msedge' });
  }

  try {
    pagina = await navegador.newPage({ viewport: { width: 1280, height: 2400 } });
    await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pagina
      .locator('[data-automation-id="questionItem"]')
      .first()
      .waitFor({ state: 'visible', timeout: 40000 });
    // El pie de página (botones Siguiente/Enviar) renderiza DESPUÉS de las
    // preguntas: se espera a que aparezca algún botón antes de iterar.
    await pagina
      .locator('button')
      .first()
      .waitFor({ state: 'visible', timeout: 30000 })
      .catch(() => {});

    // Texto real de confirmación verificado: "La respuesta se ha enviado."
    const CONFIRMACION =
      /la respuesta se ha enviado|su respuesta se ha|respuesta registrada|gracias por|formulario enviado|thank you/i;

    // Hasta 3 intentos: si Forms rebota a una página anterior (validación al
    // enviar), se vuelve a llenar y a navegar hasta Enviar.
    let confirmado = false;
    for (let intento = 0; intento < 3 && !confirmado; intento++) {
      let envioIniciado = false;

      for (let paginaActual = 0; paginaActual < 12; paginaActual++) {
        emitir({
          tipo: 'pagina',
          pagina: paginaActual + 1,
          totalPaginas: TOTAL_PAGINAS,
          mensaje: `Llenando la página ${paginaActual + 1} de ${TOTAL_PAGINAS}…`
        });

        // 1) Llenar todo lo visible en esta página.
        for (const item of MAPEO) {
          const presencia = itemPregunta(pagina, item.titulo);
          if ((await presencia.count()) === 0) continue; // otra página
          if (!(await presencia.isVisible())) continue;

          if (item.tipo === 'texto') {
            await llenarTexto(pagina, item.titulo, datos[item.campo]);
          } else if (item.tipo === 'opcion') {
            await seleccionarOpcion(pagina, item.titulo, datos[item.campo]);
          } else if (item.tipo === 'fecha') {
            await llenarFecha(pagina, item.titulo, datos[item.campo]);
          }
        }

        // 2/3) Buscar Enviar o Siguiente (con reintentos: tardan en aparecer).
        let botonEnviar = null;
        let botonSiguiente = null;
        for (let reintento = 0; reintento < 8; reintento++) {
          const enviar = pagina.getByRole('button', { name: /^enviar$/i });
          const siguiente = pagina.getByRole('button', { name: /^siguiente$/i });
          botonEnviar = (await enviar.count()) > 0 ? enviar.first() : null;
          botonSiguiente = (await siguiente.count()) > 0 ? siguiente.first() : null;
          if (botonEnviar || botonSiguiente) break;
          await pagina.waitForTimeout(2000);
        }

        if (botonEnviar) {
          emitir({ tipo: 'enviando', mensaje: 'Pulsando "Enviar" y esperando confirmación…' });
          await botonEnviar.click();
          envioIniciado = true;
          break;
        }
        if (!botonSiguiente) {
          throw new Error('No se encontró el botón "Siguiente" ni "Enviar"');
        }
        await botonSiguiente.click();
        await pagina.waitForTimeout(2500);
      }

      if (!envioIniciado) {
        throw new Error('No se llegó a la página final del formulario');
      }

      // Confirmación de envío.
      try {
        await pagina.getByText(CONFIRMACION).first().waitFor({ timeout: 30000 });
        confirmado = true;
        emitir({ tipo: 'confirmado', mensaje: 'Microsoft Forms confirmó la respuesta.' });
      } catch {
        // Si aún hay preguntas en pantalla, Forms rechazó el envío (rebote
        // por validación): se reintenta. Si no hay preguntas, es la página de
        // agradecimiento con otro texto → se da por confirmado.
        const quedanPreguntas =
          (await pagina.locator('[data-automation-id="questionItem"]').count()) > 0;
        if (!quedanPreguntas) {
          confirmado = true;
          emitir({ tipo: 'confirmado', mensaje: 'Microsoft Forms confirmó la respuesta.' });
        } else {
          console.warn(
            `[microsoftForms] Forms devolvió al formulario (validación). Intento ${intento + 1}/3.`
          );
        }
      }
    }

    if (!confirmado) {
      throw new Error('Microsoft Forms no confirmó el envío tras 3 intentos');
    }

    return { envio: 'enviado' };
  } catch (error) {
    // Captura de pantalla para depuración (solo local).
    try {
      fs.mkdirSync('logs', { recursive: true });
      if (pagina) {
        await pagina.screenshot({ path: 'logs/forms-error.png', fullPage: true });
        console.error('[microsoftForms] Captura de error guardada en logs/forms-error.png');
      }
    } catch (capturaError) {
      console.error('[microsoftForms] No se pudo capturar la pantalla:', capturaError.message);
    }
    throw new Error(`No se pudo enviar el formulario de Microsoft Forms: ${error.message}`);
  } finally {
    await navegador.close();
  }
}
