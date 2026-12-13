<script setup>
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
/**
 * /views/ClientesView.vue
 * CRUD de clientes (internos y externos) del laboratorio.
 */
import { computed, onMounted, ref, watch } from 'vue'

import EncabezadoPagina from '@/components/Encabezados/EncabezadoPagina.vue'
import TablaDatos from '@/components/Tables/TablaDatos.vue'
import AccionesRegistro from '@/components/AccionesRegistro.vue'

import { get, post, put } from '@/services/api.service'
import { useGeneralStore } from '@/store/General'
import { useNotificar } from '@/composables/useNotificar'
import { requerido, esEmail, minimo, maximo, seleccionRequerida } from '@/utils/reglas'

const general = useGeneralStore()
const { notificarOk, notificarError, notificarInfo } = useNotificar()

const TIPO_DOC = [
  { label: 'CC - Cédula', value: 'CC' },
  { label: 'NIT', value: 'NIT' },
  { label: 'CE - Cédula extranjería', value: 'CE' },
  { label: 'TI - Tarjeta identidad', value: 'TI' },
]
const TIPO_CLIENTE = [
  { label: 'Interno SENA', value: 'interno' },
  { label: 'Externo', value: 'externo' },
]
const TIPO_CLIENTE_LABEL = { interno: 'Interno SENA', externo: 'Externo' }
const ROLES = [
  { label: 'Instructor', value: 'instructor' },
  { label: 'Aprendiz', value: 'aprendiz' },
  { label: 'Administrativo', value: 'administrativo' },
]
const ROL_LABEL = { instructor: 'Instructor', aprendiz: 'Aprendiz', administrativo: 'Administrativo' }

const columnas = [
  { name: 'nombre', label: 'Nombre', field: 'nombre', align: 'left', sortable: true },
  { name: 'numero_documento', label: 'Documento', field: 'numero_documento', align: 'left', sortable: true },
  { name: 'email', label: 'Email', field: 'email', align: 'left', sortable: true },
  { name: 'telefono', label: 'Teléfono', field: 'telefono', align: 'left' },
  { name: 'tipo_cliente', label: 'Tipo', field: 'tipo_cliente', align: 'center', sortable: true },
  { name: 'acciones', label: 'Acciones', field: 'acciones', align: 'right' },
]

const clientes = ref([])
const cargando = ref(false)
const error = ref(null)

const cargar = async () => {
  cargando.value = true
  error.value = null
  try {
    clientes.value = await get('/clientes')
    general.marcarSincronizacion()
  } catch (e) {
    error.value = e.mensaje
    notificarError(e)
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

// --- Formulario --------------------------------------------------------------
const dialogo = ref(false)
const guardando = ref(false)
const clienteEditando = ref(null)
const formularioRef = ref(null)

const formularioVacio = () => ({
  nombre: '',
  tipo_documento: 'CC',
  numero_documento: '',
  email: '',
  telefono: '',
  direccion: '',
  tipo_cliente: 'externo',
  rol: '',
  ficha: '',
  programa: '',
})
const formulario = ref(formularioVacio())

const esEdicion = computed(() => clienteEditando.value !== null)

// Limpia los datos que no aplican al tipo de cliente o rol elegido.
watch(
  () => formulario.value.tipo_cliente,
  (tipo) => {
    if (tipo !== 'interno') {
      formulario.value.rol = ''
      formulario.value.ficha = ''
      formulario.value.programa = ''
    }
  }
)

watch(
  () => formulario.value.rol,
  (rol) => {
    if (rol !== 'aprendiz') formulario.value.ficha = ''
    if (rol !== 'instructor') formulario.value.programa = ''
  }
)

const abrirCreacion = () => {
  clienteEditando.value = null
  formulario.value = formularioVacio()
  dialogo.value = true
}

const abrirEdicion = (cliente) => {
  clienteEditando.value = cliente
  formulario.value = {
    nombre: cliente.nombre,
    tipo_documento: cliente.tipo_documento,
    numero_documento: cliente.numero_documento,
    email: cliente.email,
    telefono: cliente.telefono || '',
    direccion: cliente.direccion || '',
    tipo_cliente: cliente.tipo_cliente,
    rol: cliente.rol || '',
    ficha: cliente.ficha || '',
    programa: cliente.programa || '',
  }
  dialogo.value = true
}

const guardar = async () => {
  guardando.value = true
  try {
    const datos = {
      nombre: formulario.value.nombre.trim(),
      tipo_documento: formulario.value.tipo_documento,
      numero_documento: formulario.value.numero_documento.trim(),
      email: formulario.value.email.trim(),
      telefono: formulario.value.telefono.trim(),
      direccion: formulario.value.direccion.trim(),
      tipo_cliente: formulario.value.tipo_cliente,
      rol: formulario.value.tipo_cliente === 'interno' ? formulario.value.rol : '',
      ficha: formulario.value.tipo_cliente === 'interno' && formulario.value.rol === 'aprendiz'
        ? formulario.value.ficha.trim()
        : '',
      programa: formulario.value.tipo_cliente === 'interno' && formulario.value.rol === 'instructor'
        ? formulario.value.programa.trim()
        : '',
    }

    if (!esEdicion.value) {
      const coincidencias = await get(`/clientes?q=${encodeURIComponent(datos.numero_documento)}`)
      const existente = coincidencias.find(cliente => cliente.numero_documento === datos.numero_documento)
      if (existente) {
        abrirEdicion(existente)
        notificarInfo(`${existente.nombre} ya está registrado con ese documento. Abrimos sus datos para que puedas actualizarlos.`)
        return
      }
    }

    if (!esEdicion.value) {
      const coincidencias = await get(`/clientes?q=${encodeURIComponent(datos.numero_documento)}`)
      const existente = coincidencias.find(cliente => cliente.numero_documento === datos.numero_documento)
      if (existente) {
        abrirEdicion(existente)
        notificarInfo(`${existente.nombre} ya está registrado con ese documento. Abrimos sus datos para que puedas actualizarlos.`)
        return
      }
    }

    const respuesta = esEdicion.value
      ? await put(`/clientes/${clienteEditando.value._id}`, datos)
      : await post('/clientes', datos)

    const id = respuesta.datos?._id
    const yaExiste = clientes.value.some(cliente => cliente._id === id)
    if (!yaExiste && id) clientes.value.unshift(respuesta.datos)
    notificarOk(respuesta.mensaje)
    dialogo.value = false
    await cargar()
  } catch (e) {
    notificarError(e)
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <q-page>
    <div class="contenedor-app" data-tour="vista-clientes">
      <EncabezadoPagina
        titulo="Clientes"
        subtitulo="Personas y organizaciones que solicitan análisis"
        icono="groups"
      >
        <template #acciones>
          <q-btn v-if="auth.puedeEditar" unelevated no-caps color="primary" icon="person_add" label="Nuevo cliente" @click="abrirCreacion" />
        </template>
      </EncabezadoPagina>

      <q-banner v-if="error" dense class="bg-red-1 text-negative q-mb-md rounded-borders">
        <template #avatar><q-icon name="error_outline" /></template>
        {{ error }}
        <template #action><q-btn flat dense no-caps label="Reintentar" @click="cargar" /></template>
      </q-banner>

      <TablaDatos :filas="clientes" :columnas="columnas" :cargando="cargando" mensaje-vacio="Aún no hay clientes registrados">
        <template #body-cell-numero_documento="celda">
          <q-td :props="celda">
            <span class="mono">{{ celda.row.tipo_documento }} · {{ celda.row.numero_documento }}</span>
          </q-td>
        </template>

        <template #body-cell-tipo_cliente="celda">
          <q-td :props="celda" class="text-center">
            <q-badge
              :color="celda.row.tipo_cliente === 'interno' ? 'green-2' : 'blue-1'"
              :text-color="celda.row.tipo_cliente === 'interno' ? 'green-10' : 'blue-9'"
              :label="TIPO_CLIENTE_LABEL[celda.row.tipo_cliente] || celda.row.tipo_cliente"
            />
          </q-td>
        </template>

        <template #body-cell-acciones="celda">
          <q-td :props="celda" class="text-right">
            <AccionesRegistro v-if="auth.puedeEditar" compacto :principal="{ id: 'editar', icono: 'edit', label: 'Editar' }" @accion="abrirEdicion(celda.row)" />
          </q-td>
        </template>
      </TablaDatos>
    </div>

    <!-- Formulario crear/editar -->
    <q-dialog v-model="dialogo" persistent @show="formularioRef?.resetValidation()">
      <q-card class="dialog-card" style="width: 640px">
        <q-card-section class="bg-primary text-white row items-center no-wrap q-px-lg q-py-md">
          <q-icon :name="esEdicion ? 'edit' : 'person_add'" size="28px" class="q-mr-md" />
          <div>
            <div class="dialog-title">{{ esEdicion ? 'Editar cliente' : 'Nuevo cliente' }}</div>
            <div class="text-caption text-green-2">Quién solicita el análisis</div>
          </div>
          <q-space />
          <q-btn v-close-popup flat round dense icon="close" color="white" />
        </q-card-section>

        <q-form ref="formularioRef" greedy @submit="guardar">
          <q-card-section class="campos-dialogo">
            <q-input
              v-model="formulario.nombre"
              outlined dense label="Nombre completo *"
              :rules="[requerido('El nombre'), minimo(3, 'El nombre'), maximo(120, 'El nombre')]"
              lazy-rules
            >
              <template #prepend><q-icon name="person" /></template>
            </q-input>

            <div class="fila-dialogo">
              <div class="campo-dialogo">
                <q-select
                  v-model="formulario.tipo_documento"
                  outlined dense :options="TIPO_DOC" emit-value map-options label="Tipo de documento *"
                  :rules="[seleccionRequerida('el tipo de documento')]" lazy-rules
                />
              </div>
              <div class="campo-dialogo">
                <q-input
                  v-model="formulario.numero_documento"
                  outlined dense label="Número de documento *" input-class="mono"
                  :rules="[requerido('El número de documento'), maximo(30, 'El documento')]" lazy-rules
                />
              </div>
            </div>

            <q-input
              v-model="formulario.email"
              outlined dense type="email" label="Email *"
              :rules="[requerido('El email'), esEmail()]" lazy-rules
            >
              <template #prepend><q-icon name="mail" /></template>
            </q-input>

            <q-input v-model="formulario.telefono" outlined dense bottom-slots label="Teléfono">
              <template #prepend><q-icon name="phone" /></template>
            </q-input>

            <q-input v-model="formulario.direccion" outlined dense bottom-slots label="Dirección">
              <template #prepend><q-icon name="place" /></template>
            </q-input>

            <q-select
              v-model="formulario.tipo_cliente"
              outlined dense :options="TIPO_CLIENTE" emit-value map-options label="Tipo de cliente *"
              :rules="[seleccionRequerida('el tipo de cliente')]" lazy-rules
            >
              <template #prepend><q-icon name="badge" /></template>
            </q-select>

            <!-- El campo adicional depende del rol interno. -->
            <div
              v-if="formulario.tipo_cliente === 'interno'"
              class="fila-dialogo"
              :class="{ 'fila-dialogo--rol-unico': !['aprendiz', 'instructor'].includes(formulario.rol) }"
            >
              <div class="campo-dialogo">
                <q-select
                  v-model="formulario.rol"
                  outlined dense :options="ROLES" emit-value map-options label="Rol *"
                  :rules="[seleccionRequerida('el rol')]" lazy-rules
                >
                  <template #prepend><q-icon name="assignment_ind" /></template>
                </q-select>
              </div>
              <div v-if="formulario.rol === 'aprendiz'" class="campo-dialogo">
                <q-input
                  v-model="formulario.ficha"
                  outlined dense bottom-slots label="Ficha *" input-class="mono"
                  :rules="[(v) => String(v || '').trim() !== '' || 'La ficha es obligatoria', maximo(30, 'La ficha')]"
                  lazy-rules
                >
                  <template #prepend><q-icon name="tag" /></template>
                </q-input>
              </div>
              <div v-else-if="formulario.rol === 'instructor'" class="campo-dialogo">
                <q-input
                  v-model="formulario.programa"
                  outlined dense bottom-slots label="Programa *" maxlength="120"
                  :rules="[(v) => String(v || '').trim() !== '' || 'El programa es obligatorio', maximo(120, 'El programa')]"
                  lazy-rules
                >
                  <template #prepend><q-icon name="school" /></template>
                </q-input>
              </div>
            </div>
          </q-card-section>

          <q-card-actions align="right" class="q-px-md q-pb-md">
            <q-btn v-close-popup flat no-caps label="Cancelar" color="dark" class="btn-cancel" />
            <q-btn v-if="auth.puedeEditar"
              unelevated no-caps type="submit" color="primary" class="btn-ok"
              :label="esEdicion ? 'Guardar cambios' : 'Registrar cliente'"
              :loading="guardando"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<style scoped>
/* Espaciado uniforme entre todos los campos del diálogo (sin gutter negativo).
   Cada campo de Quasar reserva 20px de zona de mensajes (bottom) debajo del
   cuadro; con gap 0 la distancia visible entre cuadros queda igual en todos. */
.campos-dialogo {
  display: flex;
  flex-direction: column;
  gap: 0;
}

/* Fila de dos campos: misma altura y misma distancia entre ellos. */
.fila-dialogo {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}

.campo-dialogo {
  flex: 1 1 200px;
  min-width: 0;
}

.fila-dialogo--rol-unico .campo-dialogo {
  flex-basis: 100%;
}

@media (max-width: 768px) {
  :deep(.q-table) {
    font-size: 13px;
  }
}

@media (max-width: 600px) {
  :deep(.q-table th),
  :deep(.q-table td) {
    padding: 8px 10px;
  }
}

@media (max-width: 480px) {
  :deep(.q-table) {
    font-size: 12px;
  }

  :deep(.q-table th),
  :deep(.q-table td) {
    padding: 6px 8px;
  }
}

@media (max-width: 360px) {
  :deep(.q-table) {
    font-size: 11.5px;
  }

  :deep(.q-table th),
  :deep(.q-table td) {
    padding: 5px 6px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}

@media (max-width: 300px) {
  :deep(.q-table) {
    font-size: 11px;
    table-layout: fixed;
    width: 100%;
  }

  :deep(.q-table th),
  :deep(.q-table td) {
    padding: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}
</style>
