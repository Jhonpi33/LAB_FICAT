import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';

const usuarioSchema = new mongoose.Schema(
  {
    verificadoEn: Date,
    tutorial: { version: Number, rol: String, completadoEn: Date },
    aprendiz: { type: String, enum: ['pendiente', 'validado', 'externo', 'rechazado'] },
    ficha: String,
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true,
      minlength: [3, 'El nombre debe tener minimo 3 caracteres'],
      maxlength: 120
    },
    email: {
      type: String,
      required: [true, 'El email es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'El email no es valido']
    },
    password: {
      type: String,
      required: [true, 'La contrasena es obligatoria'],
      minlength: [8, 'La contrasena debe tener minimo 8 caracteres'],
      select: false
    },
    rol: {
      type: String,
      enum: { values: ROLES, message: 'Rol no valido' },
      default: 'usuario'
    },
    activo: { type: Boolean, default: true },
    permiso_editar: { type: Boolean, default: false },
    permiso_eliminar: { type: Boolean, default: false },
    eliminado: { type: Boolean, default: false },
    eliminado_por: { type: String, default: null },
    fecha_eliminacion: { type: Date, default: null }
  },
  {
    timestamps: { createdAt: 'fecha_creacion', updatedAt: 'fecha_actualizacion' }
  }
);

usuarioSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

usuarioSchema.methods.compararPassword = function (password) {
  return bcrypt.compare(password, this.password);
};

export default mongoose.model('Usuario', usuarioSchema);
