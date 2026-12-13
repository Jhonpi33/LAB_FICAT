<script setup>
import saludo from '@/assets/micro-saludo.webp'
import guia from '@/assets/micro-guia.webp'
defineProps({ tamaño: {type:Number,default:48}, guiando:Boolean })
</script>
<template><img class="avatar-asistente" :class="{ 'avatar-asistente--vivo': !guiando }" :src="guiando ? guia : saludo" :width="tamaño" :height="tamaño" :alt="guiando ? 'Micro señala el siguiente paso' : 'Micro saluda con su tableta'" /></template>
<style scoped>
.avatar-asistente{object-fit:contain;flex:none;vertical-align:middle;transform-origin:50% 85%}
.avatar-asistente--vivo{animation:micro-respira 3.8s ease-in-out infinite}
@keyframes micro-respira{0%,100%{transform:translateY(0) rotate(0)}45%{transform:translateY(-3px) rotate(-1.2deg)}70%{transform:translateY(-1px) rotate(1deg)}}
@media (prefers-reduced-motion: reduce){.avatar-asistente--vivo{animation:none}}
</style>
