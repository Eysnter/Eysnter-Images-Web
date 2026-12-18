<template>
  <dialog
    ref="dialog"
    class="g-view"
    :style="{ '--photo-tint': tone?.tint }"
    @cancel.prevent="dismiss"
    @keydown.left="arrow($event, -1)"
    @keydown.right="arrow($event, 1)"
  >
    <img class="g-blur" :src="source(item.url)" alt="" />
    <section class="stage">
      <div
        class="g-frame"
        @dblclick="doubleClick"
        @wheel.prevent="zoom(scale * Math.exp(-$event.deltaY * 0.002))"
        @pointerdown="down"
        @pointermove="drag"
        @pointerup="up"
        @pointercancel="up"
      >
        <Transition :name="direction > 0 ? 'photo-next' : 'photo-prev'">
          <div class="photo-slide" :key="item.url">
            <img v-if="status === 'loading' && item.loadedPreview" class="g-placeholder"
              :src="item.loadedPreview" alt="" draggable="false" />
            <img
              ref="photo"
              fetchpriority="high"
              :src="source(item.url)"
              :alt="item.name"
              draggable="false"
              :style="{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }"
              @load="loaded"
              @error="loadFailed"
            />
          </div>
        </Transition>
        <span v-if="status">{{ t(status) }}</span>
      </div>
      <button class="round mobile-info" :title="t('info')" @click="details = true"><Info /></button>
      <button
        class="round g-favorite"
        :aria-pressed="favorite"
        :title="favorite ? '取消收藏' : '收藏图片'"
        @click="$emit('favorite', item)"
      >
        <Heart :fill="favorite ? 'currentColor' : 'none'" />
      </button>
      <button class="round g-share" :title="t('share')" @click="overlay = 'share'"><Share2 /></button>
      <button class="round g-close" :title="t('close')" @click="dismiss"><X /></button>
      <button class="round g-prev" :title="t('previous')" @click="step(-1)"><ChevronLeft /></button>
      <button class="round g-next" :title="t('next')" @click="step(1)"><ChevronRight /></button>
      <div class="g-react" :title="t('local')">
        <button
          v-for="emoji in ['👍', '😍', '🔥', '👏', '🌟', '🙌']"
          :key="emoji"
          :aria-pressed="note.reaction === emoji"
          @click="$emit('edit', { reaction: note.reaction === emoji ? '' : emoji })"
        >
          {{ emoji }}
        </button>
      </div>
    </section>
    <nav ref="film" class="g-film" @pointerdown="stopCentering" @wheel.prevent="stopCentering(); $refs.film.scrollLeft += $event.deltaY || $event.deltaX">
      <button v-for="p in items" :key="p.url" :aria-current="p.id === item.id" @click="select(p)">
        <img :src="previewUrl(source(p.url), p.preview, 120)"
          :style="{ aspectRatio: p.ratio ? 1 / p.ratio : undefined }"
          @error="fallbackImage($event, source(p.url))" @load="thumbnailLoaded"
          loading="lazy" decoding="async" :alt="p.name" />
      </button>
    </nav>
    <aside :class="{ visible: details }">
      <header>
        <b>{{ t('info') }}</b><button title="EXIF" @click="overlay = 'exif'"><Braces /></button
        ><button class="mobile-info" @click="details = false"><X /></button>
      </header>
      <slot />
      <template v-for="([key, rows], idx) in sections" :key="key">
        <section v-if="rows.length">
          <h4>{{ t(key) }}</h4>
          <div v-for="[label, value] in rows" :key="label" class="datum">
            <span>{{ t(label) }}</span><b>{{ value }}</b>
          </div>
        </section>
        <template v-if="idx === 0">
          <section v-if="item.params.length">
            <h4>{{ t('params') }}</h4>
            <PhotoParams :params="item.params" />
          </section>
          <section v-if="tone">
            <h4>{{ t('tone') }}</h4>
            <div class="datum"><span>{{ t('toneType') }}</span><b>{{ t(tone.kind) }}</b></div>
            <div class="g-stats">
              <div v-for="(k, i) in ['light', 'range', 'shadow', 'white']" :key="k" class="datum">
                <span>{{ t(k) }}</span><b>{{ tone.values[i] }}%</b>
              </div>
            </div>
            <h4>{{ t('hist') }}</h4>
            <svg class="g-hist" viewBox="0 0 128 100" preserveAspectRatio="none" role="img" :aria-label="t('hist') + ' RGB'">
              <path v-for="(d, i) in tone.channels" :key="i" :d="d" :stroke="['#fb5959','#48d76d','#419eff'][i]" />
            </svg>
          </section>
        </template>
      </template>
      <h4>{{ t('rating') }} · {{ t('local') }}</h4>
      <button
        v-for="n in 5"
        :key="n"
        :aria-label="n + ' stars'"
        @click="$emit('edit', { rating: note.rating === n ? 0 : n })"
      >
        <Star :fill="note.rating >= n ? '#fbd174' : 'none'" />
      </button>
      <form @submit.prevent="save">
        <input v-model="tags" :placeholder="t('tags') + ' ( , )'" /><button>{{ t('save') }}</button>
      </form>
    </aside>
    <div v-if="overlay" class="g-over" @click.self="overlay = ''">
      <section>
        <header>
          <b>{{ overlay === 'share' ? t('share') : 'EXIF' }}</b><button @click="overlay = ''"><X /></button>
        </header>
        <template v-if="overlay === 'share'">
          <small>{{ item.name }} {{ shared || formats ? '' : ' · ' + t('local') }}</small>
          <div class="g-link">
            <select v-model="kind">
              <option v-for="k in Object.keys(links)" :value="k" :key="k">{{ t(k) }}</option></select
            ><input readonly :value="links[kind]" @focus="$event.target.select()" /><button @click="copy">
              {{ t(message || 'copy') }}
            </button>
          </div>
          <img :src="source(item.url)" :alt="item.name" />
          <div class="share-actions">
            <button v-if="canShare" @click="systemShare">{{ t('share') }}</button><template v-if="shared"
              ><a
                v-for="(url, name) in social"
                :key="name"
                :href="url"
                target="_blank"
                rel="noopener noreferrer"
                >{{ name }}</a
              ></template
            >
            <a :href="source(item.url)" :download="item.name" target="_blank" rel="noopener">{{
              t('original')
            }}</a><button @click="preview">{{ t('preview') }}</button>
          </div>
        </template>
        <template v-else
          ><div v-if="!Object.keys(item.exif).length">EXIF · {{ t('failed') }}</div>
          <div v-for="(v, k) in item.exif" :key="k" class="datum">
            <span>{{ k }}</span><b>{{ v }}</b>
          </div></template
        >
      </section>
    </div>
  </dialog>
</template>
<script setup>
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { Heart, Info, Share2, X, ChevronLeft, ChevronRight, Braces, Star } from 'lucide-vue-next';
import PhotoParams from './PhotoParams.vue';
import { source, inspect, analyze, format, bytes, shutter } from './galleryData';
import { previewUrl, fallbackImage } from './gallerySources';
const props = defineProps({
  item: Object,
  items: Array,
  note: Object,
  t: Function,
  link: String,
  formats: Object,
  shared: Boolean,
  favorite: Boolean,
});
const emit = defineEmits(['open', 'close', 'edit', 'favorite']);
const dialog = ref(),
  film = ref(),
  photo = ref(),
  tone = ref(),
  status = ref('loading'),
  overlay = ref(''),
  details = ref(false),
  tags = ref(''),
  message = ref(''),
  kind = ref('link');
const scale = ref(1),
  x = ref(0),
  y = ref(0);
const sections = computed(() => {
  const p = props.item,
    e = p.exif;
  return [
    [
      'basic',
      [
        ['name', p.name],
        ['format', format(p)],
        ['size', p.size],
        ['bytes', bytes(p.bytes)],
        ['pixels', p.mp],
        [
          'space',
          e.ColorSpace === 65535 ? props.t('uncalibrated') : e.ColorSpace === 1 ? 'sRGB' : e.ColorSpace,
        ],
        ['date', e.DateTimeOriginal?.toLocaleString()],
        ['zone', e.OffsetTimeOriginal],
      ],
    ],
    [
      'device',
      [
        ['camera', p.camera],
        ['lens', e.LensModel],
        ['focal', e.FocalLength && e.FocalLength + 'mm'],
        ['35mm', e.FocalLengthIn35mmFormat && e.FocalLengthIn35mmFormat + 'mm'],
      ],
    ],
    [
      'mode',
      [
        ['exposure', e.ExposureMode],
        ['meter', e.MeteringMode],
        ['balance', e.WhiteBalance],
        ['flash', e.Flash],
      ],
    ],
    [
      'tech',
      [
        ['Tv', shutter(e.ExposureTime)],
        ['Av', e.FNumber && 'f/' + e.FNumber],
        ['ISO', e.ISO],
        ['EV', Number(e.ExposureCompensation) ? e.ExposureCompensation : undefined],
        ['Software', e.Software],
      ],
    ],
  ].map(([key, rows]) => [key, rows.filter(([, v]) => v !== undefined && v !== null && v !== '')]);
});
function save() {
  emit('edit', {
    tags: [
      ...new Set(
        tags.value
          .split(/[,，]/)
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ],
  });
}
function doubleClick() {
  if (Date.now() - lastTap > 500) zoom(scale.value > 1 ? 1 : 2);
}
function zoom(n) {
  scale.value = Math.max(1, Math.min(n, 6));
  if (scale.value === 1) x.value = y.value = 0;
}
const pointers = new Map();
let start = 0,
  distance = 0,
  lastTap = 0;
function dist() {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function down(e) {
  e.currentTarget.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  start = e.clientX;
  if (pointers.size === 2) {
    distance = dist();
    start = null;
  }
}
function drag(e) {
  const a = pointers.get(e.pointerId);
  if (!a) return;
  if (pointers.size === 1 && scale.value > 1) {
    x.value += e.clientX - a.x;
    y.value += e.clientY - a.y;
  }
  a.x = e.clientX;
  a.y = e.clientY;
  if (pointers.size === 2) {
    const d = dist();
    zoom((scale.value * d) / Math.max(distance, 1));
    distance = d;
  }
}
function up(e) {
  pointers.delete(e.pointerId);
  if (start == null || e.type === 'pointercancel') return;
  if (scale.value === 1 && Math.abs(e.clientX - start) > 60) step(e.clientX < start ? 1 : -1);
  else if (e.pointerType === 'touch' && Math.abs(e.clientX - start) < 6) {
    if (Date.now() - lastTap < 300) zoom(scale.value > 1 ? 1 : 2);
    lastTap = Date.now();
  }
}
const direction = ref(1);
function select(p) {
  if (p.id === props.item.id) return;
  direction.value = props.items.indexOf(p) > props.items.indexOf(props.item) ? 1 : -1;
  emit('open', p);
}
function step(n) {
  if (props.items.length < 2) return;
  direction.value = n;
  const i = props.items.findIndex(p => p.url === props.item.url),
    len = props.items.length;
  emit('open', props.items[(i + n + len) % len]);
}
function arrow(e, n) {
  if (!overlay.value && e.target.tagName !== 'INPUT') {
    e.preventDefault();
    step(n);
  }
}
function dismiss() {
  if (overlay.value) overlay.value = '';
  else if (details.value) details.value = false;
  else emit('close');
}
function loadFailed(e) {
  if (e.target === photo.value) status.value = 'failed';
}
function loaded(e) {
  if (e.target !== photo.value) return;
  status.value = '';
  const img = e.target;
  props.item.size = img.naturalWidth + ' × ' + img.naturalHeight;
  props.item.mp = ((img.naturalWidth * img.naturalHeight) / 1e6).toFixed(1) + ' MP';
  try {
    tone.value = analyze(img);
  } catch {
    tone.value = null;
  }
}
let centerFrame;
let manualScroll = false;
function stopCentering() {
  manualScroll = true;
  cancelAnimationFrame(centerFrame);
}
function thumbnailLoaded() {
  if (!manualScroll) scheduleCenter();
}
function scheduleCenter() {
  cancelAnimationFrame(centerFrame);
  centerFrame = requestAnimationFrame(() => {
    const strip = film.value;
    const current = strip?.querySelector('[aria-current=true]');
    if (!current) return;
    const offset = current.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    const target = strip.scrollLeft + offset + (current.offsetWidth - strip.clientWidth) / 2;
    strip.scrollLeft = Math.max(0, Math.min(target, strip.scrollWidth - strip.clientWidth));
  });
}
function sync() {
  zoom(1);
  status.value = 'loading';
  tone.value = null;
  tags.value = props.note.tags.join(', ');
  kind.value = props.shared ? 'link' : 'direct';
  inspect(props.item);
  manualScroll = false;
  nextTick(scheduleCenter);
}
watch(() => props.item, sync);
onMounted(() => {
  window.addEventListener('resize', scheduleCenter);
  dialog.value.showModal();
  dialog.value.focus();
  sync();
  if (photo.value.complete && photo.value.naturalWidth) loaded({ target: photo.value });
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', scheduleCenter);
  cancelAnimationFrame(centerFrame);
  dialog.value?.close();
});
const links = computed(() => {
  if (props.formats) return props.formats;
  const u = new URL(props.item.url, location.origin).href;
  return {
    ...(props.shared ? { link: props.link } : {}),
    direct: u,
    Markdown: '![](' + u + ')',
    HTML: '<img src="' + u.replaceAll('&', '&amp;') + '" alt="">',
    BBCode: '[img]' + u + '[/img]',
  };
});
const social = computed(() => {
  const u = encodeURIComponent(props.link);
  return {
    Twitter: 'https://twitter.com/intent/tweet?url=' + u,
    Telegram: 'https://t.me/share/url?url=' + u,
    Weibo: 'https://service.weibo.com/share/share.php?url=' + u,
  };
});
const canShare = !!navigator.share;
async function systemShare() {
  try {
    await navigator.share({ url: props.shared ? props.link : links.value.direct });
  } catch {}
}
function toast(k) {
  message.value = k;
  setTimeout(() => (message.value = ''), 1800);
}
async function copy() {
  try {
    await navigator.clipboard.writeText(links.value[kind.value]);
    toast('copied');
  } catch {
    toast('failed');
  }
}
function preview() {
  try {
    const img = photo.value,
      c = document.createElement('canvas'),
      s = Math.min(1, 1440 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = img.naturalWidth * s;
    c.height = img.naturalHeight * s;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/jpeg', 0.88);
    a.download = 'preview.jpg';
    a.click();
  } catch {
    toast('failed');
  }
}
</script>
