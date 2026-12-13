<script setup>
import { useAuthStore } from '@/store/Auth'
const auth = useAuthStore()
import FirmaManuscrita from './FirmaManuscrita.vue'
import { ref, onBeforeUnmount, watch } from 'vue'
import { get } from '@/services/api.service'
import api from '@/plugins/axios'
import { descargarPdf, obtenerPdf } from '@/services/pdf.service'
const props = defineProps({ tipo: String, id: String, titulo: String, principal: Boolean, ocultarBoton: Boolean })
const abierto = ref(false), ocupado = ref(false), error = ref(''), datos = ref(null)
const ruta = () => '/formatos/' + props.tipo + '/' + props.id
async function ejecutar(fn) {
  ocupado.value = true
  error.value = ''
  try { await fn() } catch (e) { error.value = e.mensaje || 'No se pudo completar la operación.' }
  finally { ocupado.value = false }
}
const firmaEmisor = ref('')
const firmaCliente = ref('')
const acepto = ref(false)
const pdf = ref('')
function limpiar() {
  if (pdf.value) URL.revokeObjectURL(pdf.value)
  pdf.value = ''
  firmaEmisor.value = firmaCliente.value = ''
  acepto.value = false
}
async function previsualizar() {
  limpiar()
  pdf.value = await obtenerPdf(ruta() + '/pdf')
}
onBeforeUnmount(limpiar)
watch(abierto, valor => { if (!valor) limpiar() })
async function abrir() {
  abierto.value = true
  datos.value = null
  await ejecutar(async () => { datos.value = await get(ruta()); if (datos.value.guardado) await previsualizar() })
}
defineExpose({ abrir })
async function guardar(firmar = false) {
  await ejecutar(async () => {
    const valores = { ...datos.value.valores }
    if (firmar) Object.assign(valores, { acepto: acepto.value, revision: datos.value.revision,
      firmaEmisor: firmaEmisor.value, firmaCliente: firmaCliente.value })
    await api.put(ruta(), valores, { timeout: 75000 })
    datos.value = await get(ruta())
    await previsualizar()
  })
}
function descargar() { return descargarPdf(ruta() + '/pdf', props.tipo + '-' + props.id + '.pdf') }
</script>
<template>
  <q-btn v-if="!ocultarBoton" :flat="!principal" :unelevated="principal" dense no-caps color="primary" icon="description" :label="titulo"
    :class="{ 'formato-trigger--principal': principal }" @click="abrir"/>
  <q-dialog v-model="abierto" :persistent="ocupado">
    <q-card style="width: 820px; max-width: 95vw">
      <q-toolbar class="bg-primary text-white"><q-toolbar-title>{{ titulo }}</q-toolbar-title><q-btn v-close-popup flat round icon="close" aria-label="Cerrar" :disable="ocupado"/></q-toolbar>
      <q-linear-progress v-if="ocupado" indeterminate/>
      <q-banner v-if="error" class="bg-red-1 text-negative">{{ error }}</q-banner>
      <template v-if="datos">
        <q-banner v-if="tipo !== 'oferta'" class="bg-green-1 text-green-10">
          Revisa los datos precargados y completa los campos del laboratorio. Guardar este formato no cambia la etapa de la muestra. El PDF conserva la última versión guardada.
        </q-banner>
        <q-card-section class="row q-col-gutter-md">
          <div v-for="[,etiqueta,celda] in datos.campos" :key="celda" class="col-12 col-sm-6">
            <q-input outlined dense :label="etiqueta" :readonly="!auth.puedeEditar" :disable="ocupado || !!datos.firmada" maxlength="180" v-model="datos.valores[celda]" @update:model-value="datos.guardado=false; limpiar()"/>
          </div>
        </q-card-section>
        <q-card-section v-if="pdf">
          <iframe :src="pdf" title="Documento diligenciado" style="width:100%;height:42vh;border:0" />
          <template v-if="auth.puedeEditar && tipo === 'oferta' && !datos.firmada">
            <FirmaManuscrita v-model="firmaEmisor" etiqueta="Firma de quien emite" :disabled="ocupado" />
            <FirmaManuscrita v-model="firmaCliente" etiqueta="Firma de aceptación del cliente" :disabled="ocupado" />
            <q-checkbox v-model="acepto" label="Revisé la oferta y sus condiciones y autorizo mi firma de aceptación." />
            <q-btn v-if="auth.puedeEditar" outline color="primary" label="Guardar oferta firmada" :disable="ocupado || !firmaEmisor || !firmaCliente || !acepto" @click="guardar(true)" />
          </template>
        </q-card-section>
        <q-card-actions align="right"><q-btn v-if="datos.guardado" flat label="Descargar PDF" :disable="ocupado" @click="ejecutar(descargar)"/><q-btn v-if="auth.puedeEditar && (!datos.firmada)" unelevated color="primary" label="Guardar y ver PDF" :loading="ocupado" @click="guardar()"/></q-card-actions>
      </template>
    </q-card>
  </q-dialog>
</template>
<style scoped>
.formato-trigger--principal { min-height: 34px; border-radius: 9px; padding-inline: 13px; font-weight: 700; }
</style>
