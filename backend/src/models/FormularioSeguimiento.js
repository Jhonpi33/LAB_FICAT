import mongoose from 'mongoose';

/**
 * Formulario OBLIGATORIO de la seccion "Seguimiento de la muestra".
 * Replica campo por campo el formulario oficial de Microsoft Forms:
 *   "Formulario de Ingreso y Seguimiento - Laboratorio Alimentario (LAB_FICAT)"
 * Los valores de los enums son IDENTICOS a las opciones del formulario oficial
 * para que el reenvio automatico (Playwright) pueda seleccionarlos tal cual.
 */

const CLASIFICACIONES = [
  'Campesinos',
  'Economía Popular',
  'Aprendices SENA',
  'Gremios Productivos',
  'Empresas',
  'SER',
  'Fondo Emprender',
  'CampeSENA',
  'Desplazados',
  'Comunidad SENA',
  'Emprendedor',
  'Victimas del Conflicto',
  'Asociaciones',
  'Cooperativas de Aprendices',
  'Cooperativas',
  'Persona natural'
];

const CONTACTO_CUPON = ['WhatsApp', 'Llamada Telefónica', 'Correo Electrónico'];

const TIPOS_TRAMITE = ['Ingreso de Nueva Muestra', 'Consulta de Resultados', 'Reclamo o PQRS'];

const ESTADOS_PAGO = [
  'Ya realicé el pago (enviaré el comprobante por WhatsApp)',
  'Necesito generar el cupón de pago',
  'Mi cupón se venció o no funciona.'
];

const PREFERENCIA_RESPUESTA = ['WhatsApp', 'Llamada telefónica', 'Correo electrónico'];

const CALIDAD = ['Bueno', 'Muy deficiente', 'Deficiente', 'Excelente', 'Aceptable'];

const COMO_CONOCIO = ['Referido', 'Redes', 'Paso por la sede'];

const AUTORIZACION = ['Sí, autorizo y acepto.', 'No autorizo ni acepto.'];

const formularioSeguimientoSchema = new mongoose.Schema(
  {
    // 1. Privacidad
    autoriza_privacidad: {
      type: String,
      required: [true, 'La autorización de datos es obligatoria'],
      enum: { values: AUTORIZACION, message: 'Valor no valido en autorizacion' },
      trim: true
    },
    // 2-5. Datos de contacto
    nombre_completo: {
      type: String,
      required: [true, 'El nombre completo es obligatorio'],
      trim: true,
      maxlength: [150, 'El nombre no puede superar 150 caracteres']
    },
    identificacion: {
      type: String,
      required: [true, 'La identificación es obligatoria'],
      trim: true,
      maxlength: [20, 'La identificación no puede superar 20 caracteres']
    },
    telefono: {
      type: String,
      required: [true, 'El teléfono es obligatorio'],
      trim: true,
      maxlength: [20, 'El teléfono no puede superar 20 caracteres']
    },
    correo: {
      type: String,
      required: [true, 'El correo es obligatorio'],
      trim: true,
      maxlength: [100, 'El correo no puede superar 100 caracteres']
    },
    // 6. Tipología
    clasificacion: {
      type: String,
      required: [true, 'La clasificación es obligatoria'],
      enum: { values: CLASIFICACIONES, message: 'Valor no valido en clasificacion' },
      trim: true
    },
    // 7-9. Ubicación
    departamento: {
      type: String,
      required: [true, 'El departamento es obligatorio'],
      trim: true,
      maxlength: [100, 'El departamento no puede superar 100 caracteres']
    },
    ciudad: {
      type: String,
      required: [true, 'La ciudad es obligatoria'],
      trim: true,
      maxlength: [100, 'La ciudad no puede superar 100 caracteres']
    },
    direccion: {
      type: String,
      default: '',
      trim: true,
      maxlength: [150, 'La dirección no puede superar 150 caracteres']
    },
    // 10-11. Trámite y contacto
    contacto_cupon: {
      type: String,
      required: [true, 'La forma de contacto para el cupón es obligatoria'],
      enum: { values: CONTACTO_CUPON, message: 'Valor no valido en contacto_cupon' },
      trim: true
    },
    tipo_tramite: {
      type: String,
      required: [true, 'El tipo de trámite es obligatorio'],
      enum: { values: TIPOS_TRAMITE, message: 'Valor no valido en tipo_tramite' },
      trim: true
    },
    // 12-16. Muestra
    descripcion_muestra: {
      type: String,
      required: [true, 'La descripción de la muestra es obligatoria'],
      trim: true,
      maxlength: [1000, 'La descripción no puede superar 1000 caracteres']
    },
    cantidad_muestras: {
      type: String,
      required: [true, 'La cantidad de muestras es obligatoria'],
      trim: true,
      maxlength: [20, 'La cantidad no puede superar 20 caracteres']
    },
    ensayos_solicitados: {
      type: String,
      required: [true, 'Los ensayos solicitados son obligatorios'],
      trim: true,
      maxlength: [1000, 'Los ensayos no pueden superar 1000 caracteres']
    },
    // Fecha ISO (YYYY-MM-DD) tal como la genera el input nativo del navegador.
    fecha_toma_muestra: {
      type: String,
      required: [true, 'La fecha estimada de toma es obligatoria'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Fecha invalida (use YYYY-MM-DD)']
    },
    observaciones: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Las observaciones no pueden superar 1000 caracteres']
    },
    // 17-19. Pago
    numero_cotizacion: {
      type: String,
      required: [true, 'El número de cotización es obligatorio'],
      trim: true,
      maxlength: [50, 'El número de cotización no puede superar 50 caracteres']
    },
    estado_pago: {
      type: String,
      required: [true, 'El estado del pago es obligatorio'],
      enum: { values: ESTADOS_PAGO, message: 'Valor no valido en estado_pago' },
      trim: true
    },
    referencia_cupon: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'La referencia no puede superar 100 caracteres']
    },
    // 20-21. PQRS
    reclamo: {
      type: String,
      required: [true, 'El reclamo, petición o queja es obligatorio'],
      trim: true,
      maxlength: [1000, 'El reclamo no puede superar 1000 caracteres']
    },
    codigo_relacionado: {
      type: String,
      default: '',
      trim: true,
      maxlength: [50, 'El código relacionado no puede superar 50 caracteres']
    },
    // 22. Preferencia de respuesta
    preferencia_respuesta: {
      type: String,
      required: [true, 'La preferencia de respuesta es obligatoria'],
      enum: { values: PREFERENCIA_RESPUESTA, message: 'Valor no valido en preferencia_respuesta' },
      trim: true
    },
    // 23 y 25. Calidad del servicio
    calificacion_atencion: {
      type: String,
      required: [true, 'La calificación de atención es obligatoria'],
      enum: { values: CALIDAD, message: 'Valor no valido en calificacion_atencion' },
      trim: true
    },
    calificacion_oportuna: {
      type: String,
      required: [true, 'La calificación de oportunidad es obligatoria'],
      enum: { values: CALIDAD, message: 'Valor no valido en calificacion_oportuna' },
      trim: true
    },
    // 27-28. Origen y sugerencias
    como_conocio: {
      type: String,
      default: '',
      trim: true,
      enum: { values: ['', ...COMO_CONOCIO], message: 'Valor no valido en como_conocio' }
    },
    sugerencias: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Las sugerencias no pueden superar 1000 caracteres']
    },

    // --- Control del reenvío al formulario oficial de Microsoft Forms ---
    estado_envio: {
      type: String,
      enum: { values: ['pendiente', 'enviado', 'fallido'], message: 'Estado de envio no valido' },
      default: 'pendiente'
    },
    error_envio: { type: String, default: null },
    fecha_envio: { type: Date, default: null }
  },
  {
    timestamps: { createdAt: 'fecha_creacion', updatedAt: 'fecha_actualizacion' }
  }
);

formularioSeguimientoSchema.index({ fecha_creacion: -1 });
formularioSeguimientoSchema.index({ correo: 1 });

export default mongoose.model('FormularioSeguimiento', formularioSeguimientoSchema);
