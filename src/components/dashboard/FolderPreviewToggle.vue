<template>
  <button class="folder-preview-toggle" type="button" role="switch"
    :aria-label="'文件夹预览 · ' + item.name" :aria-checked="item.previewEnabled"
    :title="item.previewEnabled ? '关闭文件夹预览' : '显示文件夹内最新图片'"
    :disabled="busy" @click.stop="$emit('toggle')" @touchstart.stop @mousedown.stop>
    <Eye v-if="item.previewEnabled" :size="15" /><EyeOff v-else :size="15" />
    <span>预览</span>
  </button>
</template>
<script setup>
import { Eye, EyeOff } from 'lucide-vue-next'
defineProps({ item: { type:Object, required:true }, busy:Boolean })
defineEmits(['toggle'])
</script>
<style scoped>
.folder-preview-toggle {
  display:inline-flex; gap:5px; align-items:center; justify-content:center;
  padding:0 9px; height:29px; flex:none; cursor:pointer; border-radius:8px;
  background:var(--inset); color:var(--secondary); border:1px solid var(--stroke);
  font:500 12px/1 system-ui; white-space:nowrap;
}
.folder-preview-toggle[aria-checked=true] {background:var(--tint);color:var(--accent);border-color:var(--accent)}
.folder-preview-toggle:hover {border-color:var(--accent);color:var(--accent)}
.folder-preview-toggle:disabled {opacity:.65;cursor:wait}
.folder-card .folder-preview-toggle {position:absolute;z-index:12;top:9px;left:9px;box-shadow:0 1px 5px #0002}
.list-item .folder-preview-toggle {margin-left:10px}
@media(max-width:670px){
  .list-item .folder-preview-toggle span {display:none}
  .list-item .folder-preview-toggle {padding:0;width:29px;margin-left:5px}
}
</style>
