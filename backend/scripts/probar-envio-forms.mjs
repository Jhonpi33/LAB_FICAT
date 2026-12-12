// Prueba local del envío automático a Microsoft Forms (Fase 5).
// Uso:  node scripts/probar-envio-forms.mjs
// Requiere: npm install playwright && npx playwright install chromium
// IMPORTANTE: este script ENVIARÁ una respuesta de prueba al formulario real.
import { enviarFormularioMicrosoft } from '../src/services/microsoftForms.service.js';

const datosPrueba = {
  autoriza_privacidad: 'Sí, autorizo y acepto.',
  nombre_completo: 'Prueba Automatizada LABFICAT',
  identificacion: '1234567890',
  telefono: '3001234567',
  correo: 'prueba.labficat@example.com',
  clasificacion: 'Persona natural',
  departamento: 'Santander',
  ciudad: 'San Gil',
  direccion: 'Calle 1 # 2-3',
  contacto_cupon: 'WhatsApp',
  tipo_tramite: 'Ingreso de Nueva Muestra',
  descripcion_muestra: 'Prueba de automatización: agua tratada',
  cantidad_muestras: '2',
  ensayos_solicitados: 'Humedad, pH',
  fecha_toma_muestra: new Date().toISOString().slice(0, 10),
  observaciones: 'Envío de prueba automatizado',
  numero_cotizacion: 'PRUEBA-001',
  estado_pago: 'Necesito generar el cupón de pago',
  referencia_cupon: '',
  reclamo: 'Prueba de automatización del formulario (ignorar).',
  codigo_relacionado: '',
  preferencia_respuesta: 'Correo electrónico',
  calificacion_atencion: 'Bueno',
  calificacion_oportuna: 'Bueno',
  como_conocio: 'Redes',
  sugerencias: 'Prueba automatizada',
};

console.log('Enviando formulario de prueba a Microsoft Forms…');
const inicio = Date.now();

try {
  const resultado = await enviarFormularioMicrosoft(datosPrueba);
  console.log(`✅ Éxito (${((Date.now() - inicio) / 1000).toFixed(1)} s):`, resultado);
} catch (error) {
  console.error('❌ Falló:', error.message);
  console.error('Revisa la captura en logs/forms-error.png');
  process.exitCode = 1;
}
