import mongoose from 'mongoose';

/**
 * Formato interno diligenciado (oferta, orden de servicios o listado maestro)
 * asociado a una cotización o a una muestra. Antes se definía dentro de
 * routes/formatos.routes.js; vive aquí para seguir la convención de models/.
 */
const formatoInternoSchema = new mongoose.Schema(
  {
    tipo: String,
    registro: mongoose.ObjectId,
    valores: Object,
    pdf: Buffer,
    firmada: Date
  },
  { timestamps: true }
);

formatoInternoSchema.index({ tipo: 1, registro: 1 }, { unique: true });

export default mongoose.model('FormatoInterno', formatoInternoSchema);
