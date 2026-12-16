import mongoose from 'mongoose';

/**
 * Registro de cuenta pendiente de confirmar por correo. El token se guarda
 * como hash y el documento se borra solo al vencer (índice TTL en `vence`).
 * Antes se definía dentro de services/registro.service.js.
 */
const registroPendienteSchema = new mongoose.Schema({
  email: { type: String, unique: true },
  token: String,
  vence: { type: Date, expires: 0 },
  enviado: Date
});

export default mongoose.model('RegistroPendiente', registroPendienteSchema);
