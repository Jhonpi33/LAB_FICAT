import { body, param } from 'express-validator';

const codigoRule = param('codigo')
  .trim()
  .notEmpty()
  .withMessage('El código es obligatorio');

/** Identificador Mongo de un registro de formulario (consulta de estado). */
const idFormularioRule = param('id')
  .isMongoId()
  .withMessage('Identificador de formulario no válido');

const respuestaRules = [
  body('mensaje')
    .trim()
    .notEmpty()
    .withMessage('La respuesta es obligatoria')
    .isLength({ max: 1000 })
    .withMessage('La respuesta es demasiado larga')
];

const encuestaRules = [
  body('codigo')
    .trim()
    .notEmpty()
    .withMessage('El código es obligatorio'),
  body('calificacion')
    .isInt({ min: 1, max: 5 })
    .withMessage('La calificación debe estar entre 1 y 5'),
  body('comentario')
    .optional({ values: 'falsy' })
    .isLength({ max: 1000 })
    .withMessage('El comentario es demasiado largo')
];

// --- Formulario obligatorio de la sección de seguimiento -------------------
// Replica las 26 preguntas del formulario oficial de Microsoft Forms.
// Los campos marcados como opcionales en el formulario oficial llegan como
// cadena vacía desde el frontend; optional({ values: 'falsy' }) los omite.

/** Texto obligatorio con longitud máxima. */
const textoRequerido = (campo, max) =>
  body(campo)
    .trim()
    .notEmpty()
    .withMessage(`${campo} es obligatorio`)
    .isLength({ max })
    .withMessage(`${campo} no puede superar ${max} caracteres`);

/** Texto opcional con longitud máxima (acepta cadena vacía). */
const textoOpcional = (campo, max) =>
  body(campo)
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max })
    .withMessage(`${campo} no puede superar ${max} caracteres`);

/** Selección obligatoria entre opciones exactas. */
const opcionRequerida = (campo, opciones) =>
  body(campo)
    .trim()
    .notEmpty()
    .withMessage(`${campo} es obligatorio`)
    .isIn(opciones)
    .withMessage(`${campo} tiene un valor no permitido`);

/** Selección opcional entre opciones exactas (o vacía). */
const opcionOpcional = (campo, opciones) =>
  body(campo)
    .optional({ values: 'falsy' })
    .trim()
    .isIn(opciones)
    .withMessage(`${campo} tiene un valor no permitido`);

const CLASIFICACIONES = [
  'Campesinos', 'Economía Popular', 'Aprendices SENA', 'Gremios Productivos',
  'Empresas', 'SER', 'Fondo Emprender', 'CampeSENA', 'Desplazados',
  'Comunidad SENA', 'Emprendedor', 'Victimas del Conflicto', 'Asociaciones',
  'Cooperativas de Aprendices', 'Cooperativas', 'Persona natural'
];
const AUTORIZACION = ['Sí, autorizo y acepto.', 'No autorizo ni acepto.'];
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

const seguimientoRules = [
  // Correlación con los eventos de socket (uuid v4 del frontend); opcional
  // porque el registro es válido aunque no llegue.
  body('cliente_id')
    .optional({ values: 'falsy' })
    .isUUID()
    .withMessage('cliente_id debe ser un UUID'),
  opcionRequerida('autoriza_privacidad', AUTORIZACION),
  textoRequerido('nombre_completo', 150),
  textoRequerido('identificacion', 20),
  textoRequerido('telefono', 20),
  body('correo')
    .trim()
    .notEmpty()
    .withMessage('correo es obligatorio')
    .isEmail()
    .withMessage('El correo no es válido')
    .isLength({ max: 100 })
    .withMessage('correo no puede superar 100 caracteres'),
  opcionRequerida('clasificacion', CLASIFICACIONES),
  textoRequerido('departamento', 100),
  textoRequerido('ciudad', 100),
  textoOpcional('direccion', 150),
  opcionRequerida('contacto_cupon', CONTACTO_CUPON),
  opcionRequerida('tipo_tramite', TIPOS_TRAMITE),
  textoRequerido('descripcion_muestra', 1000),
  textoRequerido('cantidad_muestras', 20),
  textoRequerido('ensayos_solicitados', 1000),
  body('fecha_toma_muestra')
    .trim()
    .notEmpty()
    .withMessage('fecha_toma_muestra es obligatoria')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('fecha_toma_muestra debe tener formato YYYY-MM-DD')
    .isISO8601()
    .withMessage('fecha_toma_muestra no es una fecha válida'),
  textoOpcional('observaciones', 1000),
  textoRequerido('numero_cotizacion', 50),
  opcionRequerida('estado_pago', ESTADOS_PAGO),
  textoOpcional('referencia_cupon', 100),
  textoRequerido('reclamo', 1000),
  textoOpcional('codigo_relacionado', 50),
  opcionRequerida('preferencia_respuesta', PREFERENCIA_RESPUESTA),
  opcionRequerida('calificacion_atencion', CALIDAD),
  opcionRequerida('calificacion_oportuna', CALIDAD),
  opcionOpcional('como_conocio', COMO_CONOCIO),
  textoOpcional('sugerencias', 1000)
];

export { codigoRule, respuestaRules, encuestaRules, seguimientoRules, idFormularioRule };
