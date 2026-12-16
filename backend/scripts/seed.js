import mongoose from 'mongoose';
import { connectDB } from '../src/config/database.js';
import { randomBytes } from 'node:crypto';
import Usuario from '../src/models/Usuario.js';

// Cuentas iniciales. Las contraseñas YA NO van escritas en el código: se leen
// de las variables SEED_ADMIN_PASSWORD, SEED_ENCARGADO_PASSWORD y
// SEED_USUARIO_PASSWORD del .env. Si falta alguna, se genera una aleatoria y
// se muestra UNA sola vez en la consola para que la guardes.
// Los correos se pueden cambiar con SEED_ADMIN_EMAIL, etc.
function clave(variable) {
  const valor = process.env[variable]?.trim();
  if (valor) {
    if (valor.length < 12) throw new Error(`${variable} debe tener al menos 12 caracteres.`);
    return { valor, generada: false };
  }
  return { valor: randomBytes(12).toString('base64url'), generada: true };
}

const CUENTAS = [
  {
    nombre: 'Encargado',
    email: process.env.SEED_ENCARGADO_EMAIL || 'lab@sena.edu.co',
    clave: clave('SEED_ENCARGADO_PASSWORD'),
    rol: 'encargado',
    activo: true,
    permiso_editar: true,
    permiso_eliminar: false
  },
  {
    nombre: 'Administrador',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@sena.edu.co',
    clave: clave('SEED_ADMIN_PASSWORD'),
    rol: 'admin',
    activo: true,
    permiso_editar: true,
    permiso_eliminar: true
  },
  {
    nombre: 'Usuario Cliente',
    email: process.env.SEED_USUARIO_EMAIL || 'lectura@sena.edu.co',
    clave: clave('SEED_USUARIO_PASSWORD'),
    rol: 'usuario',
    activo: true,
    permiso_editar: false,
    permiso_eliminar: false
  }
];

// Crea la cuenta si no existe; si existe, la actualiza (rol, permisos y
// contraseña). La contraseña se hashea en el hook pre('save') del modelo.
async function upsertCuenta({ email, clave: { valor: password, generada }, ...datos }) {
  const existe = await Usuario.findOne({ email });

  if (existe) {
    Object.assign(existe, datos, { eliminado: false });
    existe.password = password;
    await existe.save();
    console.log(`Actualizada: ${email} (${datos.rol})`);
  } else {
    await Usuario.create({ email, password, ...datos });
    console.log(`Creada: ${email} (${datos.rol})`);
  }
  if (generada) console.log(`  Contraseña generada para ${email}: ${password}  (guárdala; no se volverá a mostrar)`);
}

async function run() {
  await connectDB();

  for (const cuenta of CUENTAS) {
    await upsertCuenta(cuenta);
  }

  await mongoose.disconnect();
  console.log('Semilla finalizada.');
}

run().catch((err) => {
  console.error('Error en la semilla:', err.message);
  process.exit(1);
});
