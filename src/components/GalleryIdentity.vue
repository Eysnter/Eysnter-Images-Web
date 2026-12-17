<template>
  <button type="button" class="camera" :title="back" :aria-label="back" @click="$emit('home')">
    <img v-if="avatar && !failed" :src="avatar" alt="" @error="failed = true" /><Camera v-else />
  </button>
  <strong @click="$emit('home')">{{ owner }}’s Photo Gallery</strong>
  <span v-if="count != null" class="total">{{ count }}</span>
  <slot />
  <div class="social">
    <a href="https://github.com/Eysnter" title="GitHub" target="_blank" rel="noopener"><Github /></a>
    <a v-if="feed" :href="feed" title="RSS" target="_blank" rel="noopener"><Rss /></a>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { Camera, Github, Rss } from 'lucide-vue-next';
defineProps({ owner: String, count: Number, back: String, feed: String });
defineEmits(['home']);
const store = useStore();
const failed = ref(false);
const avatar = computed(() => {
  const config = store.getters.userConfig;
  const src = String(config?.logoUrl || config?.siteIcon || '').trim();
  return process.env.NODE_ENV === 'development' && src.startsWith('/file/') ? '/api' + src : src;
});
watch(avatar, () => { failed.value = false; });
</script>
<style src="./photo-wall.css"></style>
<style src="./collection.css"></style>
<style>
.photo-bar .camera img { width:100%; height:100%; display:block; object-fit:cover; border-radius:inherit; }
.photo-bar > strong {
  cursor: pointer;
}
</style>
