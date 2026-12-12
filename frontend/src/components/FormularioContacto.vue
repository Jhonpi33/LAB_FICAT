<script setup>
/**
 * @fileoverview /components/FormularioContacto.vue
 * Formulario OBLIGATORIO de la sección "Seguimiento de la muestra".
 *
 * Replica campo por campo el formulario oficial de Microsoft Forms
 * ("Formulario de Ingreso y Seguimiento – Laboratorio Alimentario (LAB_FICAT)").
 *
 * Al enviarlo el backend guarda la información en MongoDB y responde de
 * inmediato (envio='pendiente'); el reenvío al formulario de Microsoft con
 * Playwright corre en segundo plano y se notifica por Socket.IO:
 *   - seguimiento:progreso -> barra "página N de 8" en vivo.
 *   - seguimiento:resultado -> 'enviado' | 'fallido' (filtrado por cliente_id).
 * Si el socket no está conectado, se consulta el estado por HTTP
 * (obtenerEstadoEnvio) cada 4 s hasta el desenlace.
 *
 * Al confirmarse el registro se marca el formulario como completado
 * (useFormularioSeguimiento), lo que habilita la consulta pública de
 * seguimiento en /seguimiento.
 *
 * Todas las reglas de validación están en /utils/reglas.js; los campos con
 * marca * son obligatorios igual que en el formulario oficial.
 */
import { onBeforeUnmount, ref } from 'vue'
import { useFormularioSeguimiento } from '@/composables/useFormularioSeguimiento'
import { useNotificar } from '@/composables/useNotificar'
import { requerido, esEmail, maximo } from '@/utils/reglas'
import { enviarFormularioContacto, obtenerEstadoEnvio } from '@/services/seguimiento'
import { obtenerSocket } from '@/services/socket'

const { notificarOk, notificarError, notificarInfo } = useNotificar()
const { completarFormulario } = useFormularioSeguimiento()
const socket = obtenerSocket()

const enviando = ref(false) // POST en curso
const enCurso = ref(false) // Playwright corriendo en el backend
const enviado = ref(false) // resultado final recibido
const envioFallido = ref(false) // quedó registrado pero falló en Forms
const mensajeProgreso = ref('')
const paginaProgreso = ref(0)
const totalPaginas = ref(0)

/** uuid v4 de correlación con los eventos de socket (clave del envío actual). */
let clienteId = null
let terminado = false
let temporizadorRespaldo = null
const INTENTOS_RESPALDO = 30 // 30 x 4 s = 2 min máximo de polling

function generarUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  // Contextos no seguros (http por IP) no exponen crypto.randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function alProgreso(evento) {
  if (evento.clienteId !== clienteId) return
  mensajeProgreso.value = evento.mensaje || mensajeProgreso.value
  if (evento.pagina) {
    paginaProgreso.value = evento.pagina
    totalPaginas.value = evento.totalPaginas || 0
  }
}

function alResultado(evento) {
  if (evento.clienteId !== clienteId) return
  finalizar(evento.envio, evento.error_envio)
}

function finalizar(envio, errorEnvio) {
  if (terminado) return
  terminado = true
  limpiarSuscripciones()

  enCurso.value = false
  enviado.value = true
  envioFallido.value = envio !== 'enviado'
  void errorEnvio

  if (envio === 'enviado') {
    notificarOk('Formulario registrado y enviado al laboratorio correctamente')
  } else {
    // Se guardó en el laboratorio, pero Playwright no pudo completar el
    // formulario de Microsoft: se avisa sin bloquear al usuario.
    notificarInfo(
      'Tu información quedó registrada en el laboratorio, pero el envío al formulario oficial falló. El personal la recibirá igualmente.',
    )
  }
}

function limpiarSuscripciones() {
  socket.off('seguimiento:progreso', alProgreso)
  socket.off('seguimiento:resultado', alResultado)
  if (temporizadorRespaldo) {
    clearTimeout(temporizadorRespaldo)
    temporizadorRespaldo = null
  }
}

/** Respaldo sin socket: consulta el estado por HTTP hasta el desenlace. */
async function consultarEstado(id) {
  for (let intento = 0; intento < INTENTOS_RESPALDO && !terminado; intento++) {
    await new Promise((resolver) => setTimeout(resolver, 4000))
    if (terminado) break
    try {
      const estado = await obtenerEstadoEnvio(id)
      if (estado?.envio === 'enviado' || estado?.envio === 'fallido') {
        finalizar(estado.envio, estado.error_envio)
      }
    } catch {
      // Sin red o el backend aún no arrancó: se reintenta en el próximo ciclo.
    }
  }
}

async function enviar() {
  enviando.value = true
  enviado.value = false
  envioFallido.value = false
  enCurso.value = false
  terminado = false
  paginaProgreso.value = 0
  totalPaginas.value = 0
  mensajeProgreso.value = ''
  clienteId = generarUuid()

  // Suscripciones ANTES del POST para no perder ningún evento.
  limpiarSuscripciones()
  socket.on('seguimiento:progreso', alProgreso)
  socket.on('seguimiento:resultado', alResultado)

  try {
    const respuesta = await enviarFormularioContacto({ ...formulario.value, cliente_id: clienteId })
    const datos = respuesta?.datos || {}

    // El registro quedó en el laboratorio (aunque Playwright siga o falle):
    // esto habilita la consulta de seguimiento, que exige el formulario.
    completarFormulario()

    if (datos.envio === 'pendiente') {
      enCurso.value = true
      mensajeProgreso.value = 'Formulario registrado. Iniciando el envío al laboratorio…'

      if (socket.connected) {
        // Seguridad: si el resultado no llega en 90 s, se cae al polling HTTP.
        temporizadorRespaldo = setTimeout(() => {
          if (!terminado && datos.id) void consultarEstado(datos.id)
        }, 90000)
      } else if (datos.id) {
        void consultarEstado(datos.id)
      }
    } else {
      // Respuesta síncrona (compatibilidad): 'enviado' | 'fallido'.
      finalizar(datos.envio, datos.error_envio)
    }
  } catch (causa) {
    notificarError(causa)
    limpiarSuscripciones()
  } finally {
    enviando.value = false
  }
}

onBeforeUnmount(limpiarSuscripciones)

/** Opciones exactas del formulario oficial (mismo orden y texto). */
const OPCIONES = {
  privacidad: ['Sí, autorizo y acepto.', 'No autorizo ni acepto.'],
  clasificacion: [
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
    'Persona natural',
  ],
  contactoCupon: ['WhatsApp', 'Llamada Telefónica', 'Correo Electrónico'],
  tipoTramite: ['Ingreso de Nueva Muestra', 'Consulta de Resultados', 'Reclamo o PQRS'],
  estadoPago: [
    'Ya realicé el pago (enviaré el comprobante por WhatsApp)',
    'Necesito generar el cupón de pago',
    'Mi cupón se venció o no funciona.',
  ],
  preferenciaRespuesta: ['WhatsApp', 'Llamada telefónica', 'Correo electrónico'],
  calidad: ['Bueno', 'Muy deficiente', 'Deficiente', 'Excelente', 'Aceptable'],
  comoConocio: ['Referido', 'Redes', 'Paso por la sede'],
}

const formulario = ref({
  autoriza_privacidad: '',
  nombre_completo: '',
  identificacion: '',
  telefono: '',
  correo: '',
  clasificacion: '',
  departamento: '',
  ciudad: '',
  direccion: '',
  contacto_cupon: '',
  tipo_tramite: '',
  descripcion_muestra: '',
  cantidad_muestras: '',
  ensayos_solicitados: '',
  fecha_toma_muestra: '',
  observaciones: '',
  numero_cotizacion: '',
  estado_pago: '',
  referencia_cupon: '',
  reclamo: '',
  codigo_relacionado: '',
  preferencia_respuesta: '',
  calificacion_atencion: '',
  calificacion_oportuna: '',
  como_conocio: '',
  sugerencias: '',
})

</script>

<template>
  <section class="formulario-contacto q-pa-lg">
    <div class="text-subtitle1 text-weight-medium q-mb-xs">
      <q-icon name="description" color="primary" class="q-mr-xs" />
      Formulario de contacto LABFICAT
    </div>
    <p class="muted q-mb-md">
      Canal de comunicación directa con el laboratorio: envía solicitudes
      generales, novedades, sugerencias o solicita la creación de tu cuenta
      de usuario. Los campos con <strong>*</strong> son obligatorios.
    </p>

    <q-banner v-if="enviado && !envioFallido" class="status-success q-mb-md" rounded aria-live="polite">
      <template #avatar><q-icon name="check_circle" /></template>
      Tu información fue registrada y enviada al laboratorio. Gracias por
      contactarnos.
    </q-banner>

    <q-banner v-else-if="enviado && envioFallido" class="status-warning q-mb-md" rounded aria-live="polite">
      <template #avatar><q-icon name="warning" /></template>
      Tu información quedó registrada en el laboratorio, pero el envío al
      formulario oficial falló. El personal la recibirá igualmente.
    </q-banner>

    <!-- Progreso en vivo del envío a Microsoft Forms (Socket.IO) -->
    <q-banner v-if="enCurso" class="status-info q-mb-md" rounded aria-live="polite">
      <template #avatar><q-spinner color="primary" size="22px" /></template>
      <div class="text-weight-medium">
        {{ mensajeProgreso || 'Enviando al formulario oficial del laboratorio…' }}
      </div>
      <div v-if="paginaProgreso" class="text-caption muted">
        Página {{ paginaProgreso }} de {{ totalPaginas || '…' }}
      </div>
      <q-linear-progress
        v-if="paginaProgreso && totalPaginas"
        :value="paginaProgreso / totalPaginas"
        color="primary"
        class="q-mt-sm"
        style="height: 6px; border-radius: 3px"
      />
      <div class="text-caption muted q-mt-xs">
        Puede tardar hasta un minuto. No cierres esta ventana.
      </div>
    </q-banner>

    <q-form greedy class="formulario-contacto__form q-gutter-md" @submit="enviar">
      <!-- 1. Privacidad y datos personales -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Datos personales y autorización</legend>

        <q-select
          v-model="formulario.autoriza_privacidad"
          outlined
          emit-value
          map-options
          label="¿Autoriza el tratamiento de sus datos personales y acepta las políticas de privacidad del SENA? *"
          :options="OPCIONES.privacidad"
          :rules="[requerido('La autorización')]"
          lazy-rules
        />

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.nombre_completo"
              outlined
              label="Nombre Completo *"
              maxlength="150"
              :rules="[requerido('El nombre completo'), maximo(150, 'El nombre completo')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.identificacion"
              outlined
              label="Número de Identificación (Cédula/NIT) *"
              maxlength="20"
              :rules="[requerido('La identificación'), maximo(20, 'La identificación')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.telefono"
              outlined
              label="Teléfono de Contacto *"
              maxlength="20"
              :rules="[requerido('El teléfono'), maximo(20, 'El teléfono')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.correo"
              outlined
              type="email"
              label="Correo Electrónico *"
              maxlength="100"
              :rules="[requerido('El correo'), esEmail(), maximo(100, 'El correo')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.clasificacion"
              outlined
              label="Clasificación/Tipología *"
              :options="OPCIONES.clasificacion"
              :rules="[requerido('La clasificación')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.departamento"
              outlined
              label="Departamento *"
              maxlength="100"
              :rules="[requerido('El departamento'), maximo(100, 'El departamento')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.ciudad"
              outlined
              label="Ciudad o municipio *"
              maxlength="100"
              :rules="[requerido('La ciudad'), maximo(100, 'La ciudad')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.direccion"
              outlined
              label="Dirección"
              maxlength="150"
              :rules="[maximo(150, 'La dirección')]"
              lazy-rules
            />
          </div>
        </div>
      </fieldset>

      <!-- 2. Trámite y preferencias de contacto -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Trámite y contacto</legend>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.tipo_tramite"
              outlined
              label="Tipo de trámite *"
              :options="OPCIONES.tipoTramite"
              :rules="[requerido('El tipo de trámite')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.contacto_cupon"
              outlined
              label="¿Cómo prefiere ser contactado para el envío del cupón de pago? *"
              :options="OPCIONES.contactoCupon"
              :rules="[requerido('La forma de contacto')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.preferencia_respuesta"
              outlined
              label="¿Cómo prefiere que le respondamos? *"
              :options="OPCIONES.preferenciaRespuesta"
              :rules="[requerido('La preferencia de respuesta')]"
              lazy-rules
            />
          </div>
        </div>
      </fieldset>

      <!-- 3. Información de la muestra -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Información de la muestra</legend>

        <q-input
          v-model="formulario.descripcion_muestra"
          outlined
          type="textarea"
          rows="2"
          label='Descripción de la muestra: tipo y matriz (Ej: "Agua tratada", "Queso fresco", "Jugo de caja"). *'
          maxlength="1000"
          :rules="[requerido('La descripción de la muestra'), maximo(1000, 'La descripción')]"
          lazy-rules
        />

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.cantidad_muestras"
              outlined
              label="Cantidad de muestras *"
              maxlength="20"
              :rules="[requerido('La cantidad de muestras'), maximo(20, 'La cantidad')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.fecha_toma_muestra"
              outlined
              type="date"
              label="Fecha estimada de toma de la muestra. *"
              :rules="[requerido('La fecha estimada')]"
              lazy-rules
            />
          </div>
        </div>

        <q-input
          v-model="formulario.ensayos_solicitados"
          outlined
          type="textarea"
          rows="2"
          label="¿Qué ensayos o parámetros desea analizar? (Ej: humedad, pH, proteína, grasas) *"
          maxlength="1000"
          :rules="[requerido('Los ensayos solicitados'), maximo(1000, 'Los ensayos')]"
          lazy-rules
        />

        <q-input
          v-model="formulario.observaciones"
          outlined
          type="textarea"
          rows="2"
          label="Observaciones adicionales sobre la muestra (Condiciones de transporte, temperatura, etc.)."
          maxlength="1000"
          :rules="[maximo(1000, 'Las observaciones')]"
          lazy-rules
        />
      </fieldset>

      <!-- 4. Pago y cotización -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Pago y cotización</legend>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-input
              v-model="formulario.numero_cotizacion"
              outlined
              label="Número de cotización *"
              maxlength="50"
              :rules="[requerido('El número de cotización'), maximo(50, 'El número de cotización')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.estado_pago"
              outlined
              label="Estado del pago *"
              :options="OPCIONES.estadoPago"
              :rules="[requerido('El estado del pago')]"
              lazy-rules
            />
          </div>
        </div>

        <q-input
          v-model="formulario.referencia_cupon"
          outlined
          label="Si el cupón falló, indique el número de documento o referencia para que el laboratorio lo regenere manualmente."
          maxlength="100"
          :rules="[maximo(100, 'La referencia')]"
          lazy-rules
        />
      </fieldset>

      <!-- 5. Reclamo / PQRS -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Reclamo, petición o queja</legend>

        <q-input
          v-model="formulario.reclamo"
          outlined
          type="textarea"
          rows="2"
          label="Describa su reclamo, petición o queja. *"
          maxlength="1000"
          :rules="[requerido('El reclamo'), maximo(1000, 'El reclamo')]"
          lazy-rules
        />

        <q-input
          v-model="formulario.codigo_relacionado"
          outlined
          label="Código de muestra o número de cotización relacionado (si aplica)"
          maxlength="50"
          :rules="[maximo(50, 'El código relacionado')]"
          lazy-rules
        />
      </fieldset>

      <!-- 6. Calidad del servicio -->
      <fieldset class="formulario-contacto__grupo">
        <legend>Calidad del servicio</legend>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.calificacion_atencion"
              outlined
              label="¿Cómo califica la atención recibida por el laboratorio? *"
              :options="OPCIONES.calidad"
              :rules="[requerido('La calificación de atención')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.calificacion_oportuna"
              outlined
              label="¿La entrega de resultados fue oportuna? *"
              :options="OPCIONES.calidad"
              :rules="[requerido('La calificación de oportunidad')]"
              lazy-rules
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="formulario.como_conocio"
              outlined
              label="¿Cómo conoció el laboratorio?"
              :options="OPCIONES.comoConocio"
              clearable
              :rules="[maximo(100, 'Este campo')]"
              lazy-rules
            />
          </div>
        </div>

        <q-input
          v-model="formulario.sugerencias"
          outlined
          type="textarea"
          rows="2"
          label="Sugerencias o comentarios para mejorar el servicio"
          maxlength="1000"
          :rules="[maximo(1000, 'Las sugerencias')]"
          lazy-rules
        />
      </fieldset>

      <div class="row items-center q-gutter-sm">
        <q-btn
          type="submit"
          unelevated
          class="btn-primary"
          size="lg"
          icon="send"
          label="Enviar formulario"
          :loading="enviando || enCurso"
          :disable="enviando || enCurso"
        />
        <span class="text-caption muted">Los campos con * son obligatorios.</span>
      </div>
    </q-form>
  </section>
</template>

<style scoped lang="scss">
.formulario-contacto {
  border: 1px solid #c8e6c9;
  border-radius: 12px;
  background: linear-gradient(135deg, #f2f9f2 0%, #e8f5e9 100%);
}

.formulario-contacto__form {
  display: flex;
  flex-direction: column;
}

.formulario-contacto__grupo {
  border: 1px solid #c8e6c9;
  border-radius: 10px;
  background: #ffffff;
  padding: 16px 18px 18px;
  margin: 0;

  legend {
    font-size: 0.85rem;
    font-weight: 600;
    color: #2e7d32;
    padding: 0 6px;
  }

  :deep(.q-field) {
    margin-bottom: 4px;
  }
}
</style>
