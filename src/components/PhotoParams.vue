<template>
  <div v-if="params.length" class="g-params">
    <i v-for="(v, i) in params" :key="i"><component :is="icons[i]" />{{ v }}</i>
  </div>
</template>
<script setup>
import { Focus, Aperture, Timer, SquareSigma, Sun } from 'lucide-vue-next';
const icons = [Focus, Aperture, Timer, SquareSigma, Sun];
defineProps({ params: Array });
</script>
