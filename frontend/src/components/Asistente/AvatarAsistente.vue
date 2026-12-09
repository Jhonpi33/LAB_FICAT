<script setup>
import saludo from '@/assets/micro-saludo.webp'
import guia from '@/assets/micro-guia.webp'
defineProps({ tamaño: {type:Number,default:48}, guiando:Boolean })
</script>
<template><img class="avatar-asistente" :src="guiando ? guia : saludo" :width="tamaño" :height="tamaño" :alt="guiando ? 'Micro señala el siguiente paso' : 'Micro saluda con su tableta'" /></template>
<style scoped>.avatar-asistente{object-fit:contain;flex:none;vertical-align:middle}</style>
