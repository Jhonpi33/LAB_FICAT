import { rateLimit } from 'express-rate-limit';

// Límites de peticiones por IP para las rutas sin sesión o sensibles.
// Protegen contra fuerza bruta de contraseñas, envío masivo de correos y,
// sobre todo, el formulario público de seguimiento, que abre un navegador
// (Playwright) por cada envío y puede agotar el servidor gratuito.
const mensaje = (texto) => ({ ok: false, mensaje: texto });

function limite(minutos, maximo, texto, extra = {}) {
  return rateLimit({
    windowMs: minutos * 60_000,
    limit: maximo,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: mensaje(texto),
    // Las pruebas automáticas hacen muchas peticiones seguidas.
    skip: () => process.env.NODE_ENV === 'test',
    ...extra
  });
}

export const limiteLogin = limite(15, 10,
  'Demasiados intentos de inicio de sesión. Espera 15 minutos e inténtalo de nuevo.',
  { skipSuccessfulRequests: true });

export const limiteRegistro = limite(15, 5,
  'Demasiadas solicitudes de registro. Espera unos minutos e inténtalo de nuevo.');

export const limitePublico = limite(1, 60,
  'Demasiadas consultas seguidas. Espera un minuto e inténtalo de nuevo.');

export const limiteSeguimiento = limite(10, 5,
  'Ya enviaste varios formularios. Espera unos minutos antes de enviar otro.');

export const limiteAsistente = limite(1, 20,
  'El asistente recibió muchas preguntas seguidas. Espera un minuto.');
