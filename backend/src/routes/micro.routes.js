import express from 'express';
import { requireAuth } from '../middlewares/auth.js';
const router = express.Router();
const temas = ['panel','clientes','solicitudes','muestras','cotizaciones','pagos','resultados','incidencias','informes','notificaciones','facturas','disposiciones'];
let minuto = 0;
let usos = 0;
async function orientar(req,res) {
  const clave = process.env.GEMINI_API_KEY;
  const pregunta = req.body?.pregunta;
  if (!clave || typeof pregunta !== 'string' || !pregunta.trim() || pregunta.length > 1000) return res.sendStatus(204);
  const ventana = Math.floor(Date.now()/60000);
  if (minuto !== ventana) { minuto = ventana; usos = 0; }
  if (++usos > 30) return res.sendStatus(204);
  const rol = req.usuario?.rol;
  const opciones = !rol ? ['consulta','informe','incidencia'] : rol === 'admin' ? [...temas,'usuarios','parametros'] : rol === 'encargado' ? temas : ['panel'];
  try {
    const modelo = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const respuesta = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(modelo)+':generateContent',{
      method:'POST',signal:AbortSignal.timeout(30000),headers:{'Content-Type':'application/json','x-goog-api-key':clave},
      body:JSON.stringify({systemInstruction:{parts:[{text:'Clasifica esta pregunta sobre LABFICAT. Devuelve únicamente el tema más relevante de esta lista, o ninguno si no corresponde: '+opciones.join(', ')}]},contents:[{parts:[{text:pregunta}]}]})
    });
    if (!respuesta.ok) return res.sendStatus(204);
    const tema = (await respuesta.json()).candidates?.[0]?.content?.parts?.at(-1)?.text?.trim();
    return opciones.includes(tema) ? res.json({tema}) : res.sendStatus(204);
  } catch { return res.sendStatus(204); }
}
router.post('/consulta', orientar);
router.post('/interno', requireAuth, orientar);
export default router;
