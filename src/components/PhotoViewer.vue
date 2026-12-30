<template>
  <dialog
    ref="dialog"
    class="g-view"
    :style="{ '--photo-tint': tone?.tint }"
    @cancel.prevent="dismiss"
    @keydown.left="arrow($event, -1)"
    @keydown.right="arrow($event, 1)"
  >
    <img v-if="backdropSrc" class="g-blur" :src="backdropSrc" alt="" />
    <section class="stage">
      <div class="g-frame" @dblclick="doubleClick"
        @wheel.prevent="zoom(scale * Math.exp(-$event.deltaY * 0.002))"
        @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="up">
        <Transition :name="direction > 0 ? 'photo-next' : 'photo-prev'">
          <div class="photo-slide" :key="item.url">
            <img v-if="previewSrc && !originalReady" ref="previewImage" class="g-placeholder"
              :data-photo-key="item.url" :src="previewSrc" :alt="item.name + ' · ' + t('preview')"
              draggable="false" :style="imageTransform" @load="previewLoaded" @error="previewFailed" />
            <img v-if="originalSrc" ref="photo" :data-photo-key="item.url" fetchpriority="high"
              :src="originalSrc" :alt="item.name" draggable="false"
              :style="imageTransform" :class="{'original-decoding':!originalReady}"
              @load="loaded" @error="loadFailed" />
            <div v-if="!previewSrc && !originalReady" class="g-frame-empty"><ImageIcon size="30"/><p>{{ t('noPreview') }}</p></div>
          </div>
        </Transition>
        <div v-if="status" class="g-original-progress" @pointerdown.stop @pointerup.stop @pointermove.stop @pointercancel.stop @dblclick.stop @wheel.stop>
          <div class="g-original-heading">
            <b role="status"><i v-if="status==='loading'||status==='decoding'" class="g-original-spinner" aria-hidden="true"></i>{{ t(statusLabel) }}</b>
            <strong v-if="status==='loading' && percent!==null">{{percent}}%</strong>
          </div>
          <progress v-if="status==='loading'||status==='decoding'" :value="percent===null?undefined:percent" max="100" :aria-label="t('originalLoading')" />
          <div class="g-original-footer">
            <small v-if="status==='loading'">{{progress.received?bytes(progress.received):'0 KB'}} <template v-if="progress.total!==null">/ {{bytes(progress.total)}}</template><template v-else> · {{ t('unknownTotal') }}</template></small>
            <small v-else-if="status==='decoding'">{{t('originalDecodingHint')}}</small>
            <small v-else>{{previewSrc?t('previewOnly'):t('noPreview')}}</small>
            <button v-if="status==='loading'||status==='decoding'" type="button" @click="cancelOriginal">{{t('cancelOriginal')}}</button>
            <button v-else-if="status!=='unpublished'" type="button" @click="startOriginal">{{t('retryOriginal')}}</button>
          </div>
        </div>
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
        <img v-if="thumbnailFor(p)" :src="thumbnailFor(p)"
          :style="{ aspectRatio: p.ratio ? 1 / p.ratio : undefined }"
          @error="markFilmFailed(p)" @load="thumbnailLoaded"
          loading="lazy" decoding="async" :alt="p.name" />
        <span v-else class="g-film-placeholder" :title="p.name"><ImageIcon /></span>
      </button>
    </nav>
    <aside :class="{ visible: details }" class="g-photo-info">
      <header class="g-info-header">
        <div><b>{{ t('info') }}</b><small :title="item.name">{{ item.name }}</small></div>
        <button type="button" title="EXIF" aria-label="EXIF" @click="overlay = 'exif'"><Braces /></button>
        <button type="button" class="mobile-info" :aria-label="t('close')" @click="details = false"><X /></button>
      </header>
      <slot />
      <section class="g-info-section">
        <h4><Info />{{ t('basic') }}</h4>
        <div v-for="[label, value] in basicRows" :key="label" class="datum"><span>{{ t(label) }}</span><b>{{ value }}</b></div>
      </section>
      <section class="g-info-section">
        <h4><Aperture />{{ t('params') }}</h4>
        <PhotoParams :params="item.params || []" :exif="item.exif || {}" :t="t" detailed />
        <p v-if="!item.params?.length && !shootingRows.length" class="g-info-empty">{{ t('noExif') }}</p>
        <div v-for="[label, value] in shootingRows" :key="label" class="datum"><span>{{ t(label) }}</span><b>{{ value }}</b></div>
      </section>
      <section class="g-info-section">
        <h4><Palette />{{ t('tone') }}<small v-if="tone" class="g-tone-source">{{t(toneSource)}}</small></h4>
        <template v-if="tone">
          <div class="datum"><span>{{t('toneType')}}</span><b>{{t(tone.kind)}}</b></div>
          <div class="g-tone-grid">
            <div v-for="(k, i) in ['light', 'range', 'shadow', 'white']" :key="k" class="g-tone-metric">
              <div><span>{{t(k)}}</span><b>{{tone.values[i]}}%</b></div>
              <div class="g-tone-meter"><i :style="{width:tone.values[i]+'%'}"></i></div>
            </div>
          </div>
        </template>
        <p v-else class="g-info-empty" role="status">{{ t(statsLoading || previewPending ? 'statsLoading' : 'statsUnavailable') }}</p>
      </section>
      <section class="g-info-section">
        <h4><BarChart3 />{{ t('hist') }}</h4>
        <template v-if="tone">
          <svg class="g-hist" viewBox="0 0 128 100" preserveAspectRatio="none" role="img" :aria-label="t('hist') + ' RGB'">
            <path v-for="(d, i) in tone.channels" :key="i" :d="d" :stroke="['#fb5959','#48d76d','#419eff'][i]" />
          </svg>
          <div class="g-hist-legend"><i style="--channel:#fb5959"></i>R<i style="--channel:#48d76d"></i>G<i style="--channel:#419eff"></i>B<span>{{t(toneSource)}}</span></div>
        </template>
        <div v-else class="g-hist-empty" role="status">{{t(statsLoading || previewPending ? 'statsLoading' : 'statsUnavailable')}}</div>
      </section>
      <section class="g-info-section">
        <h4><Camera />{{ t('device') }}</h4>
        <div v-for="[label, value] in deviceRows" :key="label" class="datum"><span>{{ t(label) }}</span><b>{{ value }}</b></div>
        <p v-if="!deviceRows.length" class="g-info-empty">{{ t('noExif') }}</p>
      </section>
      <section class="g-info-section g-note-section">
        <h4><Star />{{t('rating')}} · {{t('local')}}</h4>
        <div class="g-rating">
          <button v-for="n in 5" :key="n" :aria-label="n + ' stars'" :aria-pressed="note.rating===n"
            @click="$emit('edit', { rating: note.rating === n ? 0 : n })">
            <Star :fill="note.rating >= n ? '#fbd174' : 'none'" />
          </button>
        </div>
        <form @submit.prevent="save">
          <input v-model="tags" :placeholder="t('tags') + ' ( , )'" :aria-label="t('tags')" /><button>{{t('save')}}</button>
        </form>
      </section>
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
          <img v-if="backdropSrc" :src="backdropSrc" :alt="item.name" />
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
            <a v-if="status!=='unpublished'" :href="originalDownloadUrl" :download="item.name" target="_blank" rel="noopener">{{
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
import { Heart, Info, Share2, X, ChevronLeft, ChevronRight, Braces, Star, Aperture, Palette, BarChart3, Camera, Image as ImageIcon } from 'lucide-vue-next';
import PhotoParams from './PhotoParams.vue';
import { source, applyExif, analyze, format, bytes } from './galleryData';
import exifr from 'exifr';
import {choosePhotoPreview,readOriginalImage,photoStatsUrl,photoOriginalUrl,normalizeHistogram,originalPercent,NativeOriginalNeeded,OriginalHTTPError} from './photoViewerData';
import './photo-viewer-detail.css';
const props = defineProps({
  item: Object,
  items: Array,
  note: Object,
  t: Function,
  link: String,
  formats: Object,
  shared: Boolean,
  favorite: Boolean,
  admin: Boolean,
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
const cleanRows = (rows) => rows.filter(([, value]) => value !== undefined && value !== null && value !== '');
const basicRows = computed(() => {
 const p=props.item,e=p.exif||{};
 const captured=e.DateTimeOriginal;
 return cleanRows([
  ['name',p.name],['format',format(p)],['size',p.size],['bytes',bytes(p.bytes)],['pixels',p.mp],
  ['space',e.ColorSpace===65535?props.t('uncalibrated'):e.ColorSpace===1?'sRGB':e.ColorSpace],
  ['date',captured instanceof Date?captured.toLocaleString():captured],['zone',e.OffsetTimeOriginal],
 ]);
});
const shootingRows = computed(()=>{
 const e=props.item.exif||{};
 return cleanRows([['exposure',e.ExposureMode],['meter',e.MeteringMode],['balance',e.WhiteBalance],['flash',e.Flash]]);
});
const deviceRows = computed(()=>{
 const p=props.item,e=p.exif||{};
 return cleanRows([['camera',p.camera||[e.Make,e.Model].filter(Boolean).join(' ')],['lens',e.LensModel],
 ['focal',e.FocalLength&&e.FocalLength+'mm'],['35mm',e.FocalLengthIn35mmFormat&&e.FocalLengthIn35mmFormat+'mm'],['Software',e.Software]]);
});
const previewSrc=ref(''),originalSrc=ref(''),originalReady=ref(false),previewPending=ref(false),
 previewImage=ref(),toneSource=ref(''),statsLoading=ref(false),progress=ref({received:0,total:null});
const backdropSrc=computed(()=>previewSrc.value||(originalReady.value?originalSrc.value:''));
const percent=computed(()=>originalPercent(progress.value));
const originalDownloadUrl=computed(()=>photoOriginalUrl(source(props.item.url),props.item.galleryRevision||props.item.preview?.revision,props.shared,props.admin));
const statusLabel=computed(()=>({loading:'originalLoading',decoding:'originalDecoding',cancelled:'originalCancelled',failed:'originalFailed',unpublished:'originalUnpublished'}[status.value]||'loading'));
const imageTransform=computed(()=>({transform:'translate('+x.value+'px,'+y.value+'px) scale('+scale.value+')'}));
const failedFilm=ref(new Set());
const thumbnailFor=(p)=>failedFilm.value.has(p.url)?"":choosePhotoPreview(p,source(p.url),120);
function markFilmFailed(p){failedFilm.value=new Set([...failedFilm.value,p.url])}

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
let start = null,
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
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  const began=start;start=null;
  if (began == null || e.type === 'pointercancel') return;
  if (scale.value === 1 && Math.abs(e.clientX - began) > 60) step(e.clientX < began ? 1 : -1);
  else if (e.pointerType === 'touch' && Math.abs(e.clientX - began) < 6) {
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
  if (!overlay.value && !e.target.closest('input,textarea,select,[contenteditable=true]')) {
    e.preventDefault();
    step(n);
  }
}
function dismiss() {
  if (overlay.value) overlay.value = '';
  else if (details.value) details.value = false;
  else emit('close');
}
let viewEpoch=0,originalEpoch=0,originalController=null,statsController=null,ownedUrl='';
function sameViewImage(e,src){return e.target.dataset.photoKey===props.item.url&&e.target.getAttribute('src')===src}
function setLocalTone(img,which){
 if(toneSource.value==='toneServer'||(tone.value&&which==='toneOriginal'))return;
 try{const result=analyze(img);if(result){tone.value=result;toneSource.value=which}}catch{/* A CORS-tainted or unreadable thumbnail is not a real histogram. */}
}
function previewLoaded(e){
 if(!sameViewImage(e,previewSrc.value))return;
 previewPending.value=false;setLocalTone(e.target,'tonePreview');
}
function previewFailed(e){
 if(!sameViewImage(e,previewSrc.value))return;
 previewPending.value=false;previewSrc.value='';
}
function clearOriginal(){
 originalEpoch++;originalController?.abort();originalController=null;
 if(photo.value&&!originalReady.value)photo.value.removeAttribute('src');
 originalSrc.value='';originalReady.value=false;
 if(ownedUrl){URL.revokeObjectURL(ownedUrl);ownedUrl=''}
}
function cancelOriginal(){clearOriginal();status.value='cancelled';progress.value={received:0,total:null}}
async function parseOriginalMetadata(blob,item,epoch){
 if(blob.size>40*1024*1024||Object.keys(item.exif||{}).length)return;
 try{
  const parsed=await exifr.parse(blob,{gps:false,translateValues:true,reviveValues:true});
  if(epoch!==viewEpoch||item!==props.item)return;
  const clean=Object.fromEntries(Object.entries(parsed||{}).filter(([k,v])=>!(/gps|latitude|longitude|serial|makernote|thumbnail/i.test(k))&&(typeof v==='string'||typeof v==='number'||v instanceof Date)));
  if(Object.keys(clean).length)applyExif(item,clean);
 }catch{/* EXIF may be missing or unsupported; image viewing must still succeed. */}
}
async function startOriginal(){
 clearOriginal();const epoch=originalEpoch,view=viewEpoch,item=props.item,plain=source(item.url),url=originalDownloadUrl.value,controller=new AbortController();
 originalController=controller;status.value='loading';progress.value={received:0,total:null};
 const current=()=>epoch===originalEpoch&&view===viewEpoch&&!controller.signal.aborted;
 try{
  const blob=await readOriginalImage(url,{signal:controller.signal,onProgress:p=>{if(current())progress.value=p}});
  if(!current())return;
  ownedUrl=URL.createObjectURL(blob);originalSrc.value=ownedUrl;status.value='decoding';
  item.bytes=blob.size;void parseOriginalMetadata(blob,item,view);
 }catch(error){
  if(!current())return;
  // Browser image decoding is the only fallback when a public CDN disallows CORS
  // or an extremely large original exceeds the bounded in-memory transfer buffer.
  if(error instanceof OriginalHTTPError && url!==plain && [404,409].includes(error.status)){
   status.value='unpublished';previewSrc.value='';previewPending.value=false;tone.value=null;toneSource.value='';
   statsController?.abort();statsLoading.value=false;
  }else if(error instanceof TypeError||error instanceof NativeOriginalNeeded){
   progress.value={received:0,total:null};originalSrc.value=url;status.value='loading';
  }else status.value='failed';
 }finally{if(epoch===originalEpoch)originalController=null}
}
function loadFailed(e){
 if(e.target!==photo.value||!sameViewImage(e,originalSrc.value))return;
 originalReady.value=false;status.value='failed';
 if(ownedUrl){URL.revokeObjectURL(ownedUrl);ownedUrl=''}
 originalSrc.value='';
}
function loaded(e){
 if(e.target!==photo.value||!sameViewImage(e,originalSrc.value))return;
 const img=e.target;originalReady.value=true;previewPending.value=false;status.value='';
 props.item.size=img.naturalWidth+' × '+img.naturalHeight;
 props.item.mp=((img.naturalWidth*img.naturalHeight)/1e6).toFixed(1)+' MP';
 if(!tone.value)setLocalTone(img,'toneOriginal');
}
function waitForRetry(ms,signal){
 return new Promise(resolve=>{
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve()};
  const timer=setTimeout(finish,ms);signal.addEventListener('abort',finish,{once:true});
  if(signal.aborted)finish()
 });
}
async function loadStats(item,epoch){
 statsController?.abort();const controller=new AbortController();statsController=controller;
 const revision=item.galleryRevision||item.preview?.revision;
 const url=photoStatsUrl(source(item.url),revision,props.admin);
 if(!url){statsLoading.value=false;return}
 statsLoading.value=true;
 try{
  for(let attempt=0;attempt<3;attempt++){
   if(controller.signal.aborted||epoch!==viewEpoch)return;
   const response=await fetch(url,{credentials:'same-origin',signal:controller.signal,cache:'no-store'});
   if(controller.signal.aborted||epoch!==viewEpoch)return;
   if(response.status===202){
    if(attempt<2){await waitForRetry(attempt===0?1000:2200,controller.signal);continue}return
   }
   if(!response.ok)return;
   const data=await response.json();if(controller.signal.aborted||epoch!==viewEpoch)return;
   const stats=normalizeHistogram(data,revision);
   if(stats){tone.value=stats;toneSource.value='toneServer'}
   return
  }
 }catch{/* independently loaded thumbnail can still supply a labeled estimate */}
 finally{if(epoch===viewEpoch&&!controller.signal.aborted)statsLoading.value=false}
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
  clearOriginal();statsController?.abort();
  const epoch=++viewEpoch,item=props.item;
  pointers.clear();start=null;zoom(1);tone.value=null;toneSource.value='';statsLoading.value=false;
  previewSrc.value=choosePhotoPreview(item,source(item.url),800);previewPending.value=!!previewSrc.value;
  tags.value=(props.note?.tags||[]).join(', ');
  kind.value=props.shared?'link':'direct';
  manualScroll=false;
  nextTick(scheduleCenter);
  void loadStats(item,epoch);
  void startOriginal();
}
watch(() => props.item, sync);
onMounted(() => {
  window.addEventListener('resize', scheduleCenter);
  dialog.value.showModal();
  dialog.value.focus();
  sync();
});
onBeforeUnmount(() => {
  viewEpoch++;clearOriginal();statsController?.abort();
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
    const img = originalReady.value?photo.value:previewImage.value,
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
