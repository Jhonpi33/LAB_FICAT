import express from 'express';
import microRoutes from './routes/micro.routes.js';
import cors from 'cors';
import helmet from 'helmet';
import config from './config/env.js';
import formatosRoutes from './routes/formatos.routes.js';
import firmasRoutes from './routes/firmas.routes.js';
import ofertasRoutes from './routes/ofertas.routes.js';
import authRoutes from './routes/auth.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import clientesRoutes from './routes/clientes.routes.js';
import solicitudesRoutes from './routes/solicitudes.routes.js';
import muestrasRoutes from './routes/muestras.routes.js';
import parametrosRoutes from './routes/parametros.routes.js';
import cotizacionesRoutes from './routes/cotizaciones.routes.js';
import pagosRoutes from './routes/pagos.routes.js';
import analisisRoutes from './routes/analisis.routes.js';
import incidenciasRoutes from './routes/incidencias.routes.js';
import publicoRoutes from './routes/publico.routes.js';
import informesRoutes from './routes/informes.routes.js';
import notificacionesRoutes from './routes/notificaciones.routes.js';
import facturasRoutes from './routes/facturas.routes.js';
import disposicionesRoutes from './routes/disposiciones.routes.js';
import eventosRoutes from './routes/eventos.routes.js';
import errorHandler from './middlewares/errorHandler.js';
import mongoose from 'mongoose';
import { requireDatabase } from './middlewares/database.js';
import { limitePublico, limiteAsistente } from './middlewares/limites.js';

const app = express();

// Render (y el túnel de Cloudflare) ponen un proxy delante: sin esto todas
// las peticiones parecerían venir de la misma IP y los límites no servirían.
app.set('trust proxy', 1);

app.use(helmet());
const originsPermitidos = config.FRONTEND_URL.split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: originsPermitidos, credentials: true }));
app.use('/api/firmas', express.json({ limit: '1500kb' }));
app.use('/api/ofertas', express.json({ limit: '1500kb' }));
app.use('/api/formatos/oferta', express.json({ limit: '3mb' }));
app.use('/api/publico/incidencias', express.json({ limit: '3mb' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  const baseDatosConectada = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    estado: baseDatosConectada ? 'operativo' : 'degradado',
    api: 'conectada',
    baseDatos: baseDatosConectada ? 'conectada' : 'desconectada'
  });
});

// Permite que Render compruebe la API mientras Atlas se recupera, pero evita
// que las rutas de negocio fallen con errores de Mongoose poco claros.
app.use('/api/micro/consulta', limiteAsistente);
app.use('/api/micro', microRoutes);
app.use('/api', requireDatabase);

app.use('/api/formatos', formatosRoutes);
app.use('/api/firmas', firmasRoutes);
app.use('/api/ofertas', ofertasRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/api/muestras', muestrasRoutes);
app.use('/api/parametros', parametrosRoutes);
app.use('/api/cotizaciones', cotizacionesRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/analisis', analisisRoutes);
app.use('/api/incidencias', incidenciasRoutes);
app.use('/api/publico', limitePublico, publicoRoutes);
app.use('/api/informes', informesRoutes);
app.use('/api/notificaciones', notificacionesRoutes);
app.use('/api/facturas', facturasRoutes);
app.use('/api/disposiciones', disposicionesRoutes);
app.use('/api/eventos', eventosRoutes);

app.use((req, res) => {
  res.status(404).json({ ok: false, mensaje: 'Ruta no encontrada' });
});

app.use(errorHandler);

export default app;

