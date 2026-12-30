<template>
  <PhotoViewer
    v-if="photo"
    :item="photo"
    :items="photos"
    :note="note"
    :t="t"
    :favorite="favorites.includes(photo.key)"
    :formats="formats"
    admin
    @open="photo = $event"
    @edit="edit"
    @favorite="favorite"
    @close="$emit('close')"
  >
    <button class="manage-photo" @click="$emit('detail', photo.key)"><Settings2 />文件详情与链接</button>
  </PhotoViewer>
</template>
<script setup>
import { computed, ref, onMounted } from 'vue';
import { Settings2 } from 'lucide-vue-next';
import { ElMessage } from 'element-plus';
import PhotoViewer from '../PhotoViewer.vue';
import { translate } from '../photoLocale';
import { identity, readJSON, record } from '../galleryData';
import { applyManifest } from '../gallerySources';
import api from '@/utils/axios';
import { buildManagementFileLinks } from '@/utils/dashboard/fileLinks';
const props = defineProps({ files: Array, selected: String, rootUrl: String, fileLink: Function });
defineEmits(['close', 'detail']);
const photos = props.files.map((file) => {
  const path = '/file/' + file.name.split('/').map(encodeURIComponent).join('/');
  const p = record({
    url: props.fileLink(file.name),
    name: file.metadata?.FileName || file.name.split('/').pop(),
    time: Number(file.metadata?.TimeStamp) || 0,
  });
  p.key = file.name;
  applyManifest(p, file.metadata);
  p.id = identity(path);
  return p;
});
const photo = ref(photos.find((p) => p.key === props.selected));
const formats = computed(() => {
  const file = props.files.find((f) => f.name === photo.value.key);
  const { urls } = buildManagementFileLinks(file, props.rootUrl, 'originUrl');
  return { direct: urls.originUrl, Markdown: urls.mdUrl, HTML: urls.htmlUrl, BBCode: urls.bbUrl };
});
const language = readJSON('gallery.settings', {}).lang ?? 0;
const t = (k) => translate(k, language);
const notes = ref(readJSON('gallery.notes', {}));
const note = computed(() => notes.value[photo.value.id] || { tags: [], rating: 0, reaction: '' });
function edit(change) {
  notes.value[photo.value.id] = { ...note.value, ...change };
  localStorage.setItem('gallery.notes', JSON.stringify(notes.value));
}
const favorites = ref([]);
let busy = true;
onMounted(async () => {
  try {
    const { data } = await api.get('/api/manage/gallery');
    favorites.value = data.files.filter((f) => f.favorite).map((f) => f.name);
    busy = false;
  } catch {
    ElMessage.warning('未能读取收藏，请稍后重新打开预览');
  }
});
async function favorite(item) {
  if (busy) return;
  busy = true;
  const name = item.key,
    value = !favorites.value.includes(name);
  try {
    await api.post('/api/manage/gallery', { action: 'favorite', name, favorite: value });
    favorites.value = value ? [...favorites.value, name] : favorites.value.filter((k) => k !== name);
  } catch {
    ElMessage.error('未能保存收藏');
  } finally {
    busy = false;
  }
}
</script>
<style scoped>
.g-view .manage-photo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 9px;
  border-radius: 8px;
  background: #ffffff18;
  color: white;
  font-size: 14px;
  margin: 12px 0;
}
.g-view .manage-photo:hover {
  background: #ffffff30;
}
</style>
