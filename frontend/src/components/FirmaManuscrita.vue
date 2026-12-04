<script setup>
import { ref, watch } from 'vue'

const firma = defineModel({ type: String, default: '' })
const props = defineProps({ etiqueta: { type: String, required: true }, disabled: Boolean })
const lienzo = ref(null)
const error = ref('')
let puntero = null
let limites
let dibujada = ''

function limpiar() {
  puntero = null
  limites = null
  dibujada = ''
  error.value = ''
  firma.value = ''
  const c = lienzo.value
  c?.getContext('2d').clearRect(0, 0, c.width, c.height)
}
watch(firma, valor => { if (!valor) limpiar() })

function punto(e) {
  const c = lienzo.value
  const r = c.getBoundingClientRect()
  const x = Math.max(0, Math.min(c.width, (e.clientX - r.left) * c.width / r.width))
  const y = Math.max(0, Math.min(c.height, (e.clientY - r.top) * c.height / r.height))
  limites = limites ? [Math.min(x, limites[0]), Math.min(y, limites[1]), Math.max(x, limites[2]), Math.max(y, limites[3])] : [x, y, x, y]
  return [x, y]
}
function iniciar(e) {
  if (props.disabled || puntero !== null || e.button !== 0) return
  puntero = e.pointerId
  const c = lienzo.value
  c.setPointerCapture(puntero)
  const ctx = c.getContext('2d')
  ctx.lineWidth = 3
  ctx.strokeStyle = '#162d23'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  const [x,y] = punto(e)
  ctx.moveTo(x,y)
  ctx.lineTo(x + 0.2,y)
  ctx.stroke()
}
function mover(e) {
  if (puntero !== e.pointerId) return
  const ctx = lienzo.value.getContext('2d')
  ctx.lineTo(...punto(e))
  ctx.stroke()
}
function terminar(e) {
  if (puntero !== e.pointerId) return
  puntero = null
  const [x,y,der,abajo] = limites
  if (Math.max(der-x, abajo-y) < 3) {
    limpiar()
    error.value = 'Traza tu firma antes de continuar.'
    return
  }
  const recorte = document.createElement('canvas')
  recorte.width = Math.ceil(der-x) + 12
  recorte.height = Math.ceil(abajo-y) + 12
  recorte.getContext('2d').drawImage(lienzo.value, 6-x, 6-y)
  dibujada = recorte.toDataURL('image/png').split(',')[1]
  firma.value = dibujada
  error.value = ''
}
function cargar(file) {
  if (!file) return
  if (!['image/png','image/jpeg'].includes(file.type) || file.size > 1000000) {
    error.value = 'Selecciona un PNG o JPG de hasta 1 MB.'
    return
  }
  const lector = new FileReader()
  lector.onload = () => {
    limpiar()
    firma.value = lector.result.split(',')[1]
  }
  lector.onerror = () => { error.value = 'No se pudo abrir la imagen.' }
  lector.readAsDataURL(file)
}
</script>

<template>
  <fieldset class="captura" :disabled="disabled">
    <legend>{{ etiqueta }}</legend>
    <p class="text-caption q-mb-xs">Firma con el mouse, el dedo o un lápiz.</p>
    <img v-if="firma && firma !== dibujada" :src="'data:image/png;base64,' + firma" :alt="etiqueta">
    <canvas v-else ref="lienzo" width="900" height="210" :aria-label="etiqueta"
      @pointerdown.prevent="iniciar" @pointermove.prevent="mover" @pointerup="terminar" @pointercancel="terminar" @lostpointercapture="terminar" />
    <div class="row items-center q-gutter-sm q-mt-xs">
      <q-btn outline dense no-caps color="primary" icon="delete_outline" type="button" label="Borrar firma" :disable="disabled || !firma" @click="limpiar" />
      <label class="archivo" :class="{ 'archivo--deshabilitado': disabled }"><q-icon name="attach_file" size="18px" /> Adjuntar firma<input type="file" accept="image/png,image/jpeg" :disabled="disabled"
        @change="cargar($event.target.files[0]); $event.target.value = ''"></label>
    </div>
    <small v-if="error" role="alert" class="text-negative">{{ error }}</small>
  </fieldset>
</template>

<style scoped>
.captura { min-width: 0; margin: 12px 0; padding: 12px; border: 1px solid #9fcfa7; border-radius: 10px; }
legend { font-weight: 600; padding: 0 4px; }
canvas, img { display: block; width: 100%; height: auto; aspect-ratio: 30 / 7; object-fit: contain; background: white; border: 1px dashed #83998b; }
canvas { touch-action: none; cursor: crosshair; }
.archivo { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; position: relative; padding: 7px 12px; border-radius: 6px; color: var(--q-primary, #2e7d32); border: 1px solid currentColor; font-weight: 500; line-height: 1.3; }
.archivo:hover { background: #eaf5eb; }
.archivo--deshabilitado { opacity: .5; cursor: default; }
.archivo input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
.archivo:focus-within { outline: 2px solid currentColor; }
</style>
