import mongoose from 'mongoose';

const informeSchema = new mongoose.Schema(
  {
    muestra_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Muestra',
      required: [true, 'La muestra es obligatoria']
    },
    numero_informe: { type: String, required: true, unique: true }, // 'INF-2026-0001'
    estado: {
      type: String,
      enum: {
        values: ['borrador', 'generado', 'disponible', 'enviado'],
        message: 'Estado no valido'
      },
      default: 'generado'
    },
    pdf: { type: Buffer, select: false },
    archivo_id: { type: mongoose.Schema.Types.ObjectId, default: null }, // Identificador de archivos de versiones anteriores
    version: { type: Number, required: true, min: 1, default: 1 },
    regenerado_de: { type: mongoose.Schema.Types.ObjectId, default: null },
    generado_por: { type: String, default: null },
    fecha_generacion: { type: Date, default: null },
    fecha_disponibilidad: { type: Date, default: null },
    eliminado: { type: Boolean, default: false },
    eliminado_por: { type: String, default: null },
    fecha_eliminacion: { type: Date, default: null }
  },
  {
    timestamps: { createdAt: 'fecha_creacion', updatedAt: 'fecha_actualizacion' }
  }
);

informeSchema.index({ muestra_id: 1 });

export default mongoose.model('Informe', informeSchema);
