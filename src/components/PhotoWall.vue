<template>
  <header class="photo-bar" @keydown.esc="menu = ''">
    <GalleryIdentity :owner="owner" :count="filtered.length" :back="t('back')" :feed="cloud.length ? feed : ''" @home="home">
      <button v-if="sample && !upload" class="sample" @click="hideDemo">{{ t('demo') }} ×</button>
    </GalleryIdentity>
    <div class="photo-actions">
      <button v-if="ownerSession && !upload" title="管理公开展示图片" aria-label="管理公开展示图片" @click="router.push('/systemConfig#gallery')"><Eye /></button>
      <button
        v-if="!upload"
        class="heart-nav"
        :aria-pressed="isFavorites"
        title="收藏图片"
        @click="switchFavorites"
      >
        <Heart :fill="isFavorites ? 'currentColor' : 'none'" />
      </button>
      <template v-if="!upload">
        <div class="layouts">
          <button :aria-pressed="!prefs.list" :title="t('grid')" @click="prefs.list = false">
            <LayoutGrid /></button
          ><button :aria-pressed="prefs.list" :title="t('list')" @click="prefs.list = true">
            <ListOrdered />
          </button>
        </div>
        <button :title="t('search')" @click="showSearch"><Search /></button>
        <button :title="t('view')" @click="toggle('view')"><Grid2X2 /></button>
        <button :title="t('language')" @click="toggle('lang')"><Languages /></button>
      </template>
      <button
        class="add-photo"
        :title="upload ? t('back') : t('add')"
        @click="
          menu = '';
          $emit('toggle');
        "
      >
        <X v-if="upload" /><Plus v-else />
      </button>
      <slot />
    </div>
    <section v-if="menu" class="g-menu">
      <template v-if="menu === 'view'">
        <b>{{ t('view') }}</b>
        <div class="compact-tools">
          <button @click="prefs.list = !prefs.list">{{ t(prefs.list ? 'grid' : 'list') }}</button><a
            v-if="github"
            :href="github"
            >GitHub</a
          ><a v-if="cloud.length" :href="feed">RSS</a>
        </div>
        <button :aria-pressed="prefs.original" @click="prefs.original = !prefs.original">
          {{ t('originalWall') }}<Check v-if="prefs.original" />
        </button>
        <small>{{ t('order') }}</small>
        <button v-for="(k, i) in ['new', 'old']" :key="k" @click="prefs.old = !!i">
          <ArrowDownWideNarrow v-if="!i" /><ArrowUpNarrowWide v-else />{{ t(k)
          }}<Check v-if="!!i === prefs.old" />
        </button>
        <hr />
        <small>{{ t('cols') }}</small>
        <input
          type="range"
          min="2"
          max="8"
          v-model.number="prefs.cols"
          :aria-label="t('cols')"
          @input="prefs.list = false"
        />
        <div class="g-ticks">
          <button
            v-for="n in 7"
            :key="n"
            :aria-pressed="prefs.cols === n + 1"
            @click="
              prefs.cols = n + 1;
              prefs.list = false;
            "
          >
            {{ n === 1 ? t('auto') : n + 1 }}
          </button>
        </div>
      </template>
      <button
        v-else
        v-for="(label, i) in languages"
        :key="label"
        @click="
          prefs.lang = i;
          menu = '';
        "
      >
        {{ label }}<Check v-if="prefs.lang === i" />
      </button>
    </section>
  </header>
  <main v-show="!upload" class="photos">
    <div class="heart-title" v-if="isFavorites">
      <button @click="switchFavorites">← 返回图库</button><strong><Heart /> 收藏图片</strong
      ><span>{{ ownerSession ? '站主收藏' : '当前浏览器' }} · {{ photos.length }}</span>
    </div>
    <p class="gallery-error" v-if="loadError">图库暂时无法读取 <button @click="loadCloud">重试</button></p>
    <div v-if="chips.length" class="g-chips">
      <button v-for="chip in chips" :key="chip.text" @click="chip.remove">{{ chip.text }} ×</button
      ><button @click="reset">{{ t('reset') }}</button>
    </div>
    <div
      v-if="filtered.length"
      :class="prefs.list ? 'photo-list' : 'photo-wall'"
      :style="{ height: prefs.list ? 'auto' : layout.height + 'px' }"
    >
      <div
        role="button"
        tabindex="0"
        @keydown.enter.self="open(item)"
        @keydown.space.self.prevent="open(item)"
        v-for="(item, i) in filtered"
        :key="item.url"
        v-near="item"
        class="shot"
        :style="prefs.list ? {} : layout.cells[i]"
        @mouseenter="inspect(item, true)"
        @focus="inspect(item, true)"
        @click="open(item)"
      >
        <img
          v-if="prefs.list || i < layout.count || item.near"
          :src="wallSource(item)"
          :style="{ backgroundColor: item.preview?.color }"
          :alt="item.name"
          :loading="i < (prefs.list ? 3 : layout.count) ? 'eager' : 'lazy'"
          :fetchpriority="i === 0 ? 'high' : 'auto'"
          decoding="async"
          @load="dimensions($event, item)"
          @error="fallbackImage($event, wallOriginal(item))"
        />
        <span
          ><b>{{ item.name.replace(/\.[^.]+$/, '') }}</b>
          <small v-if="prefs.list">{{ dateOf(item)?.toLocaleDateString() }}　{{ item.camera }}</small>
          <small>{{ [format(item), item.size, bytes(item.bytes)].filter(Boolean).join('  •  ') }}</small>
          <PhotoParams :params="item.params" />
        </span>
        <button v-if="ownerSession && item.key" class="shot-display" :disabled="pending" :aria-pressed="isDisplayed(item)" :title="isDisplayed(item) ? '取消公开展示' : '公开展示'" :aria-label="isDisplayed(item) ? '取消公开展示' : '公开展示'" @click.stop="changeDisplay(item)">
          <Eye v-if="isDisplayed(item)" /><EyeOff v-else />
        </button>
        <button
          class="shot-heart"
          :aria-pressed="liked(item)"
          :title="liked(item) ? '取消收藏' : '收藏图片'"
          @click.stop="heart(item)"
        >
          <Heart :fill="liked(item) ? 'currentColor' : 'none'" />
        </button>
      </div>
    </div>
    <div v-else class="photo-empty">
      <p>{{ t(loading ? 'loading' : 'empty') }}</p>
      <button v-if="!loading" @click="chips.length ? reset() : $emit('toggle')">
        {{ t(chips.length ? 'reset' : 'add') }}
      </button>
    </div>
  </main>
  <dialog
    ref="search"
    class="g-dialog g-search"
    @click.self="search.close()"
    @keydown.down.prevent="move(1)"
    @keydown.up.prevent="move(-1)"
    @keydown.enter.prevent="select(options[cursor])"
  >
    <section>
      <header>
        <Search /><input ref="field" :placeholder="t('search') + '…'" v-model="query" type="search" /><button
          @click="reset"
        >
          <RotateCcw />{{ t('reset') }}</button
        ><button @click="search.close()"><X />{{ t('close') }}</button>
      </header>
      <div class="g-match">
        <ListFilter /><button
          v-for="k in ['any', 'all']"
          :key="k"
          :aria-pressed="(k === 'all') === filters.all"
          @click="filters.all = k === 'all'"
        >
          {{ t(k) }}
        </button>
      </div>
      <div class="g-options">
        <button
          v-for="(o, i) in options"
          :key="o.kind + o.text + i"
          :class="{ highlight: cursor === i }"
          @mousemove="cursor = i"
          @click="select(o)"
        >
          <component :is="o.icon" /><span
            >{{ o.text }}<small>{{ t(o.kind) }}</small></span
          ><Check v-if="o.on" />
        </button>
      </div>
      <footer>
        ↑↓　↵ {{ t('choose') }} <span>{{ options.length }} {{ t('results') }}</span>
      </footer>
    </section>
  </dialog>
  <PhotoViewer
    v-if="active && !upload"
    :item="active"
    :items="sequence"
    :t="t"
    :link="permalink(active)"
    :shared="cloud.includes(active) || sample"
    :favorite="liked(active)"
    @favorite="heart"
    :note="note(active)"
    @edit="edit"
    @open="open"
    @close="close"
  />
</template>
<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import GalleryIdentity from './GalleryIdentity.vue';
import {
  Heart,
  Camera,
  LayoutGrid,
  ListOrdered,
  Search,
  Grid2X2,
  Languages,
  Plus,
  X,
  Check,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  RotateCcw,
  ListFilter,
  Star,
  Tag,
  Image as Picture, Eye, EyeOff,
} from 'lucide-vue-next';
import { ElMessage } from 'element-plus';
import { registerGalleryCache, galleryPage } from './galleryCache';
import api from '@/utils/axios';
const samples = [];
import PhotoViewer from './PhotoViewer.vue';
import PhotoParams from './PhotoParams.vue';
import { translate, languages } from './photoLocale';
import { source, record, inspect, readJSON, format, bytes, dateOf } from './galleryData';
import { applyManifest, applyDimensions, previewUrl, fallbackImage, galleryOriginalUrl } from './gallerySources';
const props = defineProps({ owner: String, upload: Boolean, zh: Boolean, history: Boolean });
const emit = defineEmits(['toggle', 'session']);
const github = 'https://github.com/Eysnter';
const feed = (process.env.NODE_ENV === 'development' ? '/api' : '') + '/api/public/feed';
const prefs = reactive({
  cols: 2,
  original: false,
  list: false,
  old: false,
  lang: props.zh ? 0 : 1,
  ...readJSON('gallery.settings', {}),
});
const t = (k) => translate(k, prefs.lang);
watch(prefs, () => localStorage.setItem('gallery.settings', JSON.stringify(prefs)));
watch(
  () => props.zh,
  (v) => (prefs.lang = v ? 0 : 1),
);
const notes = reactive(readJSON('gallery.notes', {}));
const note = (p) => notes[p.id] || { tags: [], rating: 0, reaction: '' };
function edit(change) {
  notes[active.value.id] = { ...note(active.value), ...change };
  localStorage.setItem('gallery.notes', JSON.stringify(notes));
}
const router = useRouter(),
  route = useRoute();
const menu = ref(''),
  search = ref(),
  field = ref(),
  cursor = ref(0),
  query = ref(''),
  width = ref(innerWidth);
const toggle = (k) => (menu.value = menu.value === k ? '' : k);
function outside(e) {
  if (!e.target.closest('.g-menu,.photo-actions > button')) menu.value = '';
}
function resize() {
  width.value = document.documentElement.clientWidth;
  density.value = window.devicePixelRatio || 1;
}
const density = ref(window.devicePixelRatio || 1);
// Native lazy loading can fetch several screens on fast connections. Keep the
// first row eager and only mount other grid images near the viewport.
const observed = new WeakMap();
const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const p = observed.get(entry.target);
    if (p) p.near = true;
    observer.unobserve(entry.target);
  }
}, { rootMargin: '360px 0px' });
const vNear = {
  mounted(el, { value }) {
    if (!observer) value.near = true;
    else if (!value.near) {
      observed.set(el, value);
      observer.observe(el);
    }
  },
  unmounted(el) {
    observer?.unobserve(el);
    observed.delete(el);
  },
};
const demo = samples.map(record);
const unset = ref(false),
  cloud = ref([]),
  loading = ref(true);
const dismissed = ref(localStorage.getItem('hidePhotoDemo') === 'yes');
const ownerSession = ref(false),
  loadError = ref(false),
  collection = ref([]),
  pending = ref(false);
const guest = ref(readJSON('gallery.visitorHearts', []));
const isFavorites = computed(() => route.name === 'favorites');
const sample = computed(() => demo.length > 0 && unset.value && !loading.value && !dismissed.value && !cloud.value.length);
const base = computed(() => (sample.value ? demo : cloud.value));
const photos = computed(() =>
  !isFavorites.value
    ? base.value
    : ownerSession.value
      ? [...collection.value, ...demo.filter((p) => sample.value && guest.value.includes(p.id))]
      : base.value.filter(liked),
);
function switchFavorites() {
  menu.value = '';
  router.push(isFavorites.value ? '/' : '/favorites');
}
const isDisplayed = item => cloud.value.some(p => p.key === item.key);
async function changeDisplay(item) {
  if (!ownerSession.value || !item.key || pending.value) return;
  pending.value = true;
  try {
    const selected = !isDisplayed(item);
    await api.post('/api/manage/gallery', { action:'selection', names:[item.key], selected });
    if (!selected) cloud.value = cloud.value.filter(p => p.key !== item.key);
    await loadCloud();
    ElMessage.success(selected ? '已公开展示' : '已取消公开展示');
  } catch { ElMessage.error('展示设置未保存，请刷新后重试'); }
  finally { pending.value = false; }
}
function liked(item) {
  return ownerSession.value && item.key
    ? collection.value.some((p) => p.key === item.key)
    : guest.value.includes(item.id);
}
async function heart(item) {
  if (pending.value) return;
  const favorite = !liked(item);
  if (ownerSession.value && item.key) {
    pending.value = true;
    try {
      await api.post('/api/manage/gallery', { action: 'favorite', name: item.key, favorite });
      collection.value = favorite
        ? [item, ...collection.value]
        : collection.value.filter((p) => p.key !== item.key);
      if (!favorite && !isFavorites.value) await loadCloud();
    } catch {
      ElMessage.error('收藏未保存，请确认登录状态。');
      return;
    } finally {
      pending.value = false;
    }
  } else {
    guest.value = favorite ? [...guest.value, item.id] : guest.value.filter((id) => id !== item.id);
    localStorage.setItem('gallery.visitorHearts', JSON.stringify(guest.value));
  }
  if (active.value === item && !favorite && isFavorites.value) close();
  if (!active.value && route.query.photo) close();
}

const split = (k) =>
  String(route.query[k] || '')
    .split(',')
    .filter(Boolean);
const filters = reactive({
  camera: split('cameras'),
  tags: split('tags'),
  rating: Number(route.query.rating) || 0,
  all: route.query.match === 'all',
});
const filtered = computed(() => {
  const result = photos.value.filter(
    (p) =>
      (!filters.camera.length || filters.camera.includes(p.camera)) &&
      note(p).rating >= filters.rating &&
      (!filters.tags.length || filters.tags[filters.all ? 'every' : 'some']((s) => note(p).tags.includes(s))),
  );
  if (!sample.value) result.sort((a, b) => ((a.time || 0) - (b.time || 0)) * (prefs.old ? 1 : -1));
  else if (prefs.old) result.reverse();
  return result;
});
watch(filters, () =>
  router.replace({
    query: {
      ...route.query,
      cameras: filters.camera.join(',') || undefined,
      tags: filters.tags.join(',') || undefined,
      rating: filters.rating || undefined,
      match: filters.all ? 'all' : undefined,
    },
  }),
);
const chips = computed(() => [
  ...['camera', 'tags'].flatMap((k) =>
    filters[k].map((text, i) => ({ text, remove: () => filters[k].splice(i, 1) })),
  ),
  ...(filters.rating ? [{ text: '★ ' + filters.rating + '+', remove: () => (filters.rating = 0) }] : []),
]);
const layout = computed(() => {
  const w = width.value,
    mobile = w < 769;
  const count =
    prefs.cols === 2
      ? Math.min(8, Math.max(1, Math.floor((w - (mobile ? 4 : 28)) / (mobile ? 154 : 254))))
      : Math.min(prefs.cols, Math.max(2, Math.floor(w / 115)));
  const col = (w - 4 * (count + 1)) / count,
    heights = Array(count).fill(0);
  const cells = filtered.value.map((p) => {
    const i = heights.indexOf(Math.min(...heights)),
      y = heights[i],
      height = col * (p.ratio || 0.85);
    heights[i] += height + 4;
    return { left: 4 + i * (col + 4) + 'px', top: y + 'px', width: col + 'px', height: height + 'px' };
  });
  return { height: Math.max(...heights), cells, col, count };
});
function wallOriginal(p) {
  let url = source(p.url);
  if (ownerSession.value && isFavorites.value && p.key && !p.galleryRevision) url += (url.includes('?') ? '&' : '?') + 'from=admin';
  return url;
}
function wallSource(p) {
  const url = wallOriginal(p);
  const target = prefs.list ? Math.max(242, 165 / (p.ratio || 1)) : layout.value.col;
  const preview = previewUrl(url, p.preview, target, density.value);
  return prefs.original || preview === url ? galleryOriginalUrl(url, p.galleryRevision) : preview;
}
function dimensions(e, p) {
  const img = e.target;
  img.classList.remove('unavailable');
  if (img.getAttribute('src') !== source(p.url)) {
    p.loadedPreview = img.src;
    if (!p.ratio) p.ratio = img.naturalHeight / img.naturalWidth;
    if (prefs.list) inspect(p, true);
    return;
  }
  applyDimensions(p, img.naturalWidth, img.naturalHeight);
  inspect(p);
}
const options = computed(() => {
  const q = query.value.toLowerCase().trim();
  const choices = ['camera', 'tags'].flatMap((kind) =>
    Array.from(
      new Set(photos.value.flatMap((p) => (kind === 'camera' ? [p.camera] : note(p).tags)).filter(Boolean)),
    ).map((text) => ({
      text,
      kind,
      on: filters[kind].includes(text),
      icon: kind === 'camera' ? Camera : Tag,
    })),
  );
  for (let i = 1; i <= 5; i++)
    choices.push({ text: '★ ' + i + ' +', kind: 'rating', rating: i, on: filters.rating === i, icon: Star });
  if (q) for (const p of photos.value) choices.push({ text: p.name, kind: 'name', p, icon: Picture });
  return choices.filter((o) =>
    [o.text, t(o.kind), o.p?.camera, ...(o.p ? note(o.p).tags : [])].join(' ').toLowerCase().includes(q),
  );
});
watch(query, () => (cursor.value = 0));
// Camera filters must also work for photos outside the visible rows.
function scanHeaders() {
  for (const photo of photos.value) if (!photo.pending) inspect(photo, true);
}
watch(
  photos,
  () => {
    if (filters.camera.length || search.value?.open) scanHeaders();
  },
  { immediate: true },
);
function showSearch() {
  scanHeaders();
  menu.value = '';
  query.value = '';
  cursor.value = 0;
  search.value.showModal();
  field.value.focus();
}
function reset() {
  query.value = '';
  Object.assign(filters, { camera: [], tags: [], rating: 0, all: false });
}
function move(n) {
  const len = options.value.length;
  if (len) {
    cursor.value = (cursor.value + n + len) % len;
    nextTick(() => search.value.querySelector('.highlight')?.scrollIntoView({ block: 'nearest' }));
  }
}
function select(o) {
  if (!o) return;
  if (o.p) {
    search.value.close();
    open(o.p);
    return;
  }
  if (o.rating) {
    filters.rating = o.on ? 0 : o.rating;
    return;
  }
  const arr = filters[o.kind];
  if (o.on) arr.splice(arr.indexOf(o.text), 1);
  else arr.push(o.text);
}
const active = computed(() => photos.value.find((p) => p.id === route.query.photo));
const sequence = computed(() => (filtered.value.includes(active.value) ? filtered.value : photos.value));
function permalink(p) {
  return location.origin + '/?photo=' + p.id;
}
function open(p) {
  router[active.value ? 'replace' : 'push']({ query: { ...route.query, photo: p.id } });
}
function close() {
  router.replace({ query: { ...route.query, photo: undefined } });
}
function home() {
  if (props.upload || isFavorites.value) return router.push('/');
  reset();
  prefs.list = false;
  menu.value = '';
}
function hideDemo() {
  dismissed.value = true;
  localStorage.setItem('hidePhotoDemo', 'yes');
}
function imageRecord({ name, metadata }) {
  const p = record({
    name: name.split('/').pop(),
    url: location.origin + '/file/' + name.split('/').map(encodeURIComponent).join('/'),
    time: Number(metadata?.TimeStamp) || 0,
  });
  p.key = name;
  applyManifest(p, metadata);
  return p;
}
let requestId = 0;
async function loadOwner(id) {
  try {
    const {data:session} = await api.get('/api/auth/sessionCheck');
    if (id !== requestId) return;
    emit('session', session.valid);
    const owner = !!session.valid && (session.authType === 'admin' || (!session.adminRequired && session.userRequired && session.authType === 'user'));
    if (!owner) return;
    // Do not show controls or private favorites until the admin endpoint itself confirms access.
    const {data} = await api.get('/api/manage/gallery');
    if (id !== requestId) return;
    collection.value = data.files.filter(p => p.favorite).map(imageRecord);
    ownerSession.value = true;
  } catch { if (id === requestId) { ownerSession.value = false; collection.value = []; } }
}
async function loadCloud(retry = true) {
  const id = ++requestId;
  loadError.value = false;
  ownerSession.value = false;
  collection.value = [];
  // Public rendering must not wait for an independent identity request.
  void loadOwner(id);
  try {
    const initial = await galleryPage(0);
    if (id !== requestId) return;
    const all = [];
    let start = 0,
      legacy = false;
    do {
      const data = start ? await galleryPage(start, initial.version) : initial;
      if (data.version !== initial.version) throw Object.assign(Error('Gallery changed'), { response: { status: 409 } });
      if (id !== requestId) return;
      if (!Array.isArray(data.files)) throw Error('invalid gallery response');
      legacy = !!data.unset;
      all.push(...data.files.map(imageRecord));
      start += data.files.length;
      if (start === 100 && !cloud.value.length) cloud.value = all.slice();
      if (data.files.length < 100 || start >= data.totalCount || !data.totalCount) break;
    } while (id === requestId);
    if (id !== requestId) return;
    cloud.value = [...new Map(all.map(item=>[item.key,item])).values()];
    unset.value = legacy;
    navigator.serviceWorker?.controller?.postMessage({
      type: 'gallery-sync',
      urls: all.flatMap(p => p.preview?.revision ? p.preview.widths.map(width => previewUrl(p.url, p.preview, width, 1)) : []),
    });

  } catch (err) {
    if (id === requestId) { cloud.value = []; unset.value = false; }
    if (id === requestId && retry && err.response?.status === 409) return loadCloud(false);
    if (id === requestId) {
      loadError.value = true;
    }
  } finally {
    if (id === requestId) loading.value = false;
  }
}
function refresh() {
  if (!document.hidden) loadCloud();
}
onMounted(() => {
  registerGalleryCache();
  loadCloud();
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('pointerdown', outside);
  document.addEventListener('visibilitychange', refresh);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  requestId++;
  window.removeEventListener('resize', resize);
  document.removeEventListener('pointerdown', outside);
  document.removeEventListener('visibilitychange', refresh);
});
watch(
  () => route.name,
  () => {
    if(chips.value.length) reset();
    loadCloud();
  },
);
defineExpose({ readLocal: loadCloud });
</script>

<style scoped>
.shot-display {position:absolute;right:50px;top:10px;z-index:2;width:32px;height:32px;display:grid;place-items:center;border:0;border-radius:50%;background:rgba(0,0,0,.62);color:#fff;cursor:pointer}
.shot-display svg {width:17px;height:17px}
.shot-display:focus-visible {outline:2px solid currentColor;outline-offset:2px}
</style>
