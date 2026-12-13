const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

export function plantillaCorreo({ titulo, mensaje, url, boton, nota = '' }) {
  if (url && !['http:', 'https:'].includes(new URL(url).protocol)) throw new Error('Enlace de correo no válido');
  const contenido = String(mensaje ?? '').split(/(https?:\/\/[^\s<>]+)/g).map(parte => {
    if (!/^https?:\/\//.test(parte)) return escapar(parte).replace(/\n/g, '<br>');
    return `<a style="color:#287849;overflow-wrap:anywhere" href="${escapar(parte)}">${escapar(parte)}</a>`;
  }).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f3f7f4;font-family:Arial,sans-serif;color:#20352a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:28px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #dce8df;border-radius:16px"><tr><td style="padding:28px"><p style="margin:0;color:#287849;font-weight:bold;letter-spacing:2px">LABFICAT</p><p style="margin:6px 0 28px;font-size:12px;color:#52675a">Laboratorio de Alimentos y Grasas · SENA</p><h1 style="font-size:23px;line-height:1.3;margin:0 0 20px">${escapar(titulo)}</h1><div style="font-size:15px;line-height:1.7;overflow-wrap:anywhere">${contenido}</div>${url ? `<p style="margin:28px 0"><a href="${escapar(url)}" style="display:inline-block;padding:15px 24px;background:#287849;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:bold">${escapar(boton || 'Abrir en LABFICAT')}</a></p><p style="font-size:12px;overflow-wrap:anywhere">Si el botón no abre, copia este enlace: <a style="color:#287849" href="${escapar(url)}">${escapar(url)}</a></p>` : ''}${nota ? `<p style="font-size:13px;line-height:1.6;color:#52675a">${escapar(nota)}</p>` : ''}<p style="border-top:1px solid #dce8df;padding-top:20px;margin-top:28px;font-size:12px;color:#52675a">Este mensaje corresponde a una gestión en LABFICAT. Los documentos y enlaces personales deben compartirse únicamente con las personas autorizadas.</p></td></tr></table></td></tr></table></body></html>`;
}

export const correoConAccion = datos => plantillaCorreo({ ...datos,
  nota: datos.nota ?? 'El botón abre el documento. La aceptación se registra únicamente cuando confirmas y firmas en la página. El enlace de firma vence en 24 horas.'
});
