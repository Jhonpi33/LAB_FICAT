import { body } from 'express-validator';

const regRules = [
  body('nombre')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('El nombre debe tener entre 3 y 120 caracteres'),
  body('password')
    .isString()
    .bail()
    .custom(valor => Buffer.byteLength(valor) <= 72)
    .withMessage('La contraseña supera el máximo de 72 bytes')
    .isLength({ min: 8 })
    .withMessage('La contrasena debe tener minimo 8 caracteres')
    .matches(/\d/)
    .withMessage('La contrasena debe incluir al menos un numero')
];

const loginRules = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('El email no es valido')
    .customSanitizer(email => String(email).toLowerCase()),
  body('password')
    .notEmpty()
    .withMessage('La contrasena es obligatoria')
];

const perfilRules = [
  body('nombre')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('El nombre debe tener entre 3 y 120 caracteres'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('El email no es valido')
    .customSanitizer(email => String(email).toLowerCase()),
  body('password')
    .optional({ nullable: true })
    .custom((valor) => {
      if (valor === undefined || valor === null || valor === '') return true;
      if (String(valor).length < 8 || !/\d/.test(String(valor))) {
        throw new Error('La contrasena debe tener minimo 8 caracteres y al menos un numero');
      }
      return true;
    }),
  // Para cambiar la contraseña hay que confirmar la actual: una sesión robada
  // no basta para quedarse con la cuenta.
  body('password_actual')
    .if(body('password').notEmpty())
    .isString()
    .notEmpty()
    .withMessage('Escribe tu contraseña actual para cambiarla')
];

export { regRules, loginRules, perfilRules };
