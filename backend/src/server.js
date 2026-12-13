import { createServer } from 'node:http';
import { Server } from 'socket.io';
import app from './app.js';
import { procesarNotificacionesAutomaticas } from './services/notificaciones.service.js';
import { programarAvisosConservacion } from './services/inventario.service.js';
import mongoose from 'mongoose';
import config from './config/env.js';
import { connectDB } from './config/database.js';
import { procesarCorreosOferta } from './services/correos-oferta.service.js';

async function main() {
  // HTTP server + Socket.IO: el envío al formulario de Microsoft Forms corre
  // en segundo plano y notifica el progreso por `seguimiento:progreso` y
  // `seguimiento:resultado` (correlacionados por cliente_id en el payload).
  const server = createServer(app);
  const originsPermitidos = config.FRONTEND_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const io = new Server(server, {
    cors: { origin: originsPermitidos, credentials: true }
  });
  app.set('io', io);

  server.listen(config.PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${config.PORT}`);
    console.log(`Socket.IO listo (origenes permitidos: ${originsPermitidos.join(', ')})`);
  });

  // Abrimos el puerto primero para que Render pueda validar /api/health aunque
  // Atlas tarde o rechace temporalmente la conexión. Mongo reintenta aparte.
  void connectDB();
  const correoTimer = setInterval(() => {
    if (mongoose.connection.readyState === 1) {
      void procesarCorreosOferta();
      void procesarNotificacionesAutomaticas();
      void programarAvisosConservacion();
    }
  }, 15000);
  correoTimer.unref();

  const cerrar = (signal) => {
    clearInterval(correoTimer);
    console.log(`Recibida señal ${signal}; cerrando servidor...`);
    io.close();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.once('SIGTERM', () => cerrar('SIGTERM'));
  process.once('SIGINT', () => cerrar('SIGINT'));
}

main();
