<template>
  <div v-if="metrics.length" :class="detailed ? 'g-params g-params-detailed' : 'g-params'">
    <i v-for="metric in metrics" :key="metric.key" :title="detailed && t ? t(metric.label) : metric.value">
      <component :is="metric.icon" />
      <span v-if="detailed"><small>{{t ? t(metric.label) : metric.label}}</small><b>{{metric.value}}</b></span>
      <template v-else>{{metric.value}}</template>
    </i>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { Focus, Aperture, Timer, SquareSigma, Sun } from 'lucide-vue-next';
const props=defineProps({params:{type:Array,default:()=>[]},exif:Object,t:Function,detailed:Boolean});
const definitions=[
 {key:'focal',label:'focal',icon:Focus,match:v=>/mm$/i.test(v)},
 {key:'aperture',label:'Av',icon:Aperture,match:v=>/^f\//i.test(v)},
 {key:'shutter',label:'Tv',icon:Timer,match:v=>/s$/i.test(v)},
 {key:'iso',label:'ISO',icon:SquareSigma,match:v=>/^ISO\b/i.test(v)},
 {key:'ev',label:'EV',icon:Sun,match:v=>/EV$/i.test(v)},
];
const metrics=computed(()=>{
 const values=(props.params||[]).filter(v=>typeof v==='string');
 return definitions.flatMap(def=>{const value=values.find(def.match);return value?[{...def,value}]:[]});
});
</script>
