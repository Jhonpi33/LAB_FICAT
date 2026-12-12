// node scripts/configurar-gmail.mjs /ruta/al/cliente-oauth-escritorio.json
// La autorización se hace en Google; las credenciales nunca se imprimen.
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile, rename, chmod } from 'node:fs/promises';

const archivo = process.argv[2];
if (!archivo) throw new Error('Indica el JSON del cliente OAuth de escritorio descargado de Google.');
const { installed: cliente } = JSON.parse(await readFile(archivo, 'utf8'));
if (!cliente?.client_id || !cliente.client_secret) throw new Error('Se requiere un cliente OAuth de tipo Escritorio.');
const correo = 'labficat2026@gmail.com';
const estado = randomBytes(32).toString('base64url');
const verificador = randomBytes(48).toString('base64url');
const desafio = createHash('sha256').update(verificador).digest('base64url');
const envPath = new URL('../.env', import.meta.url);
let terminado = false;
let redirect;
const server = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const url = new URL(req.url, redirect);
  if (url.pathname !== '/oauth2callback') { res.writeHead(404).end(); return; }
  if (terminado || url.searchParams.get('state') !== estado) { res.writeHead(400).end('Solicitud no válida.'); return; }
  terminado = true;
  try {
    if (url.searchParams.has('error') || !url.searchParams.get('code')) throw new Error('Google no concedió la autorización.');
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ client_id: cliente.client_id, client_secret: cliente.client_secret,
        redirect_uri: redirect, code: url.searchParams.get('code'), code_verifier: verificador, grant_type: 'authorization_code' })
    });
    if (!response.ok) throw new Error('No se pudo completar la autorización de Google.');
    const tokens = await response.json();
    if (!tokens.refresh_token || !tokens.scope?.split(' ').includes('https://www.googleapis.com/auth/gmail.send')) {
      throw new Error('Google no concedió el permiso de envío y la autorización sin conexión.');
    }
    const perfil = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + tokens.access_token }, signal: AbortSignal.timeout(15000)
    });
    if (!perfil.ok) throw new Error('No se pudo verificar la cuenta autorizada.');
    const identidad = await perfil.json();
    if (identidad.email !== correo || !identidad.email_verified) throw new Error('Debes autorizar únicamente la cuenta LABFICAT.');
    const valores = { MAIL_PROVIDER: 'gmail-api', GMAIL_USER: correo, GMAIL_CLIENT_ID: cliente.client_id,
      GMAIL_CLIENT_SECRET: cliente.client_secret, GMAIL_REFRESH_TOKEN: tokens.refresh_token };
    const actual = await readFile(envPath, 'utf8');
    const lineas = actual.split(/\r?\n/).filter(l => !Object.keys(valores).some(k => l.startsWith(k + '=')));
    for (const [k, v] of Object.entries(valores)) lineas.push(`${k}=${JSON.stringify(v)}`);
    const temporal = new URL('../.env.gmail.tmp', import.meta.url);
    await writeFile(temporal, lineas.join('\n').trimEnd() + '\n', { mode: 0o600 });
    await chmod(temporal, 0o600);
    await rename(temporal, envPath);
    res.end('LABFICAT: correo autorizado. Puedes cerrar esta pestaña.');
    console.log('GMAIL_CONFIGURADO: labficat2026@gmail.com. Reinicia el backend para aplicar.');
  } catch (error) {
    res.writeHead(400).end('No se completó la configuración. Revisa la terminal.');
    console.error(error.message);
    process.exitCode = 1;
  } finally { clearTimeout(limite); server.close(); }
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
redirect = `http://127.0.0.1:${server.address().port}/oauth2callback`;
const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
auth.search = new URLSearchParams({ client_id: cliente.client_id, redirect_uri: redirect, response_type: 'code',
  scope: 'openid email https://www.googleapis.com/auth/gmail.send', access_type: 'offline', prompt: 'consent',
  login_hint: correo, state: estado, code_challenge: desafio, code_challenge_method: 'S256' });
console.log('Abre en el navegador y autoriza la cuenta LABFICAT:\n' + auth.href);
const limite = setTimeout(() => { console.error('La autorización venció. Ejecuta de nuevo el asistente.'); server.close(); }, 15 * 60 * 1000);
