<template>
  <div class="g-settings">
    <div class="gs-title">
      <div>
        <small>GALLERY / HOME</small>
        <h1>首页展示</h1>
      </div>
      <router-link to="/">查看首页 ↗</router-link>
    </div>
    <p v-if="error" role="alert">{{ error }} <button @click="load">重试</button></p>
    <template v-else-if="ready">
      <p>选择访客打开图库时可以看到的图片。此设置同时控制首页 RSS，不会更改文件直链和独立的公开浏览设置。</p>
      <div class="gs-modes">
        <button v-for="opt in modes" :key="opt.id" :aria-pressed="mode === opt.id" @click="mode = opt.id">
          <component :is="opt.icon" /><strong>{{ opt.title }}</strong
          ><small>{{ opt.desc }}</small
          ><Check v-if="mode === opt.id" />
        </button>
      </div>
      <label v-if="mode === 'folder'" class="gs-folder"
        >展示目录
        <select v-model="folder">
          <option value="" disabled>选择文件夹</option>
          <option v-for="dir in folders" :key="dir" :value="dir">{{ dir }}</option>
        </select>
        <span v-if="!folders.length">请先在文件管理中新建文件夹</span></label
      >
      <details v-if="folderOptions.length && mode && mode !== 'off'" class="folder-exclusions">
        <summary>不在首页预览的文件夹 <span>已排除 {{ hidden.length }} 个</span></summary>
        <p>勾选后，该目录和子目录的照片将从首页和 RSS 隐藏，包括已收藏的照片。文件直链仍可访问。</p>
        <div>
          <label v-for="dir in folderOptions" :key="dir">
            <input type="checkbox" v-model="hidden" :value="dir" :disabled="saving" />
            <Folder :size="16" /><span>{{ dir }}</span>
          </label>
        </div>
      </details>
      <div class="gs-save">
        <span
          >{{ current }}　·　{{
            mode === 'off' ? '首页将隐藏全部图片' : '预计展示 ' + count + ' 张图片'
          }}</span
        >
        <button :disabled="saving || !mode || (mode === 'folder' && !folders.includes(folder))" @click="save">
          {{ saving ? '保存中…' : '保存展示设置' }}
        </button>
      </div>
      <section class="gs-curate gs-display-select">
        <h2>手动展示图片 <small>{{ files.filter(f => f.displayed).length }} / {{ files.length }}</small></h2>
        <p>首次操作将切换到手动选图，保留当前展示的图片。之后新上传的图片不会自动公开。收藏与原图直链不变。</p>
        <div class="gs-filter">
          <input v-model="displayQuery" type="search" placeholder="搜索图片名称或目录" aria-label="搜索手动展示图片" />
          <button :aria-pressed="displayOnly" @click="displayOnly = !displayOnly"><Eye /> 仅已展示</button>
        </div>
        <div class="gs-selection-actions">
          <button :disabled="saving || !displayMatches.length" @click="toggleVisible">选择/取消当前页</button>
          <button :disabled="saving || !checked.length" @click="applySelection(true)">展示所选</button>
          <button :disabled="saving || !checked.length" @click="applySelection(false)">取消所选展示</button>
          <span role="status">已选择 {{ checked.length }} 张</span>
        </div>
        <div class="gs-grid">
          <button v-for="f in displayMatches.slice(0, displayLimit)" :key="f.name" :disabled="saving" :aria-pressed="checked.includes(f.name)" :title="f.name" @click="toggleChecked(f.name)">
            <img :src="previewUrl(adminSrc(f.name), f.metadata?.Preview, 150)" loading="lazy" alt="" @error="fallbackImage($event, adminSrc(f.name))" />
            <span>{{ f.name }}<small class="gs-display-status">{{ f.displayed ? '已展示' : '未展示' }}</small></span>
            <Check v-if="checked.includes(f.name)" /><Eye v-else-if="f.displayed" /><EyeOff v-else />
          </button>
        </div>
        <p v-if="!displayMatches.length">没有匹配图片</p>
        <button v-if="displayMatches.length > displayLimit" @click="displayLimit += 48">加载更多</button>
      </section>
      <section class="gs-curate" v-if="candidates.length || progress">
        <h2>照片墙预览图 <small>待处理 {{ candidates.length }} 张</small></h2>
        <p>浏览器会逐张读取 S3 和 R2 中的旧照片，上传适合不同屏幕的 WebP 副本。会产生流量并占用额外存储，原图与链接保持不变。动图和无需缩小的图片会跳过。</p>
        <div class="gs-save">
          <span role="status">{{ progress || '请在处理期间保持此页面打开' }}</span>
          <button v-if="processing" :disabled="stopping" @click="stopping = true">{{ stopping ? '正在停止…' : '完成当前张后停止' }}</button>
          <button v-else :disabled="!candidates.length" @click="backfill">补生成预览图</button>
        </div>
      </section>
      <section class="gs-curate">
        <h2>
          管理收藏 <small>{{ files.filter((f) => f.favorite).length }} / {{ files.length }}</small>
        </h2>
        <p>点击爱心即可保存。首页设为「已收藏」时，增减收藏会立即影响访客可见的图片。</p>
        <div class="gs-filter">
          <input v-model="query" type="search" placeholder="搜索文件名或目录" /><button
            @click="liked = !liked"
            :aria-pressed="liked"
          >
            <Heart /> 仅看收藏
          </button>
        </div>
        <div class="gs-grid">
          <button
            v-for="f in matches.slice(0, limit)"
            :key="f.name"
            :disabled="saving"
            :aria-pressed="f.favorite"
            :title="f.name"
            @click="heart(f)"
          >
            <img :src="previewUrl(adminSrc(f.name), f.metadata?.Preview, 150)" loading="lazy" alt=""
              @error="fallbackImage($event, adminSrc(f.name))" /><span>{{ f.name }}</span
            ><Heart :fill="f.favorite ? 'currentColor' : 'none'" />
          </button>
        </div>
        <p v-if="!matches.length">暂无匹配图片</p>
        <button v-if="matches.length > limit" @click="limit += 48">加载更多</button>
      </section></template
    >
    <p v-else>正在读取图库…</p>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Folder, Images, Heart, Eye, EyeOff, Check } from 'lucide-vue-next';
import { ElMessage } from 'element-plus';
import api from '@/utils/axios';
import { source } from '../galleryData';
import { previewUrl, fallbackImage } from '../gallerySources';
import { attachPreviews } from '@/utils/upload/galleryPreviews';
const modes = [
  { id: 'manual', title: '手动选图', desc: '仅展示明确选中的图片', icon: Eye },
  { id: 'folder', title: '指定文件夹', desc: '包含其子文件夹', icon: Folder },
  { id: 'all', title: '全部文件夹', desc: '包含根目录和后续上传', icon: Images },
  { id: 'favorites', title: '已收藏', desc: '仅展示站主收藏', icon: Heart },
  { id: 'off', title: '暂停展示', desc: '保留文件和收藏', icon: EyeOff },
];
const ready = ref(false),
  saving = ref(false),
  error = ref(''),
  files = ref([]),
  folders = ref([]),
  hidden = ref([]),
  mode = ref(''),
  folder = ref(''),
  current = ref(''),
  liked = ref(false),
  query = ref(''),
  limit = ref(48);
const endpoint = '/api/manage/gallery';
const checked = ref([]), displayQuery = ref(''), displayOnly = ref(false), displayLimit = ref(48);
const displayMatches = computed(() => files.value.filter(f => (!displayOnly.value || f.displayed) && f.name.toLowerCase().includes(displayQuery.value.toLowerCase())));
function toggleChecked(name) {
  checked.value = checked.value.includes(name) ? checked.value.filter(id => id !== name) : [...checked.value, name];
}
function toggleVisible() {
  const page = displayMatches.value.slice(0, displayLimit.value).map(f => f.name);
  const all = page.every(name => checked.value.includes(name));
  checked.value = all ? checked.value.filter(name => !page.includes(name)) : [...new Set([...checked.value, ...page])];
}
async function applySelection(selected) {
  if (saving.value || !checked.value.length) return;
  if (checked.value.length > 500) { ElMessage.warning('每次最多选择500张，请分批操作'); return; }
  saving.value = true;
  try {
    await api.post(endpoint, { action: 'selection', names: checked.value, selected });
    checked.value = [];
    await load();
    ElMessage.success(selected ? '已展示所选图片' : '已取消所选图片展示');
  } catch (err) { ElMessage.error(err.response?.data?.error || '设置未保存，请检查图片是否被目录排除或刷新重试'); }
  finally { saving.value = false; }
}
const matches = computed(() =>
  files.value.filter(
    (f) => (!liked.value || f.favorite) && f.name.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
const folderOptions = computed(() => [...new Set([...folders.value, ...hidden.value])].sort());
const count = computed(
  () =>
    files.value.filter(
      (f) =>
        !hidden.value.some(dir => f.name.startsWith(dir + '/')) && (mode.value === 'all' ||
        (mode.value === 'folder' && folder.value && f.name.startsWith(folder.value + '/')) ||
        (mode.value === 'favorites' && f.favorite) || (mode.value === 'manual' && f.displayed)),
    ).length,
);
const src = (name) => source(location.origin + '/file/' + name.split('/').map(encodeURIComponent).join('/'));
const adminSrc = name => src(name) + '?from=admin';
const candidates = computed(() => files.value.filter(f => f.canPreview));
const processing = ref(false), stopping = ref(false), progress = ref('');
onBeforeUnmount(() => { stopping.value = true; });
async function backfill() {
  if (processing.value) return;
  const todo = [...candidates.value];
  processing.value = true;
  stopping.value = false;
  let done = 0, skipped = 0, failed = 0;
  for (const f of todo) {
    if (stopping.value) break;
    progress.value = '正在处理 ' + (done + skipped + failed + 1) + ' / ' + todo.length;
    try {
      const response = await fetch(src(f.name) + '?from=admin', { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw Error('Source unavailable');
      const blob = await response.blob();
      if (f.metadata.FileSizeBytes && blob.size !== f.metadata.FileSizeBytes) throw Error('Source changed');
      const form = new FormData();
      if (!await attachPreviews(form, new File([blob], f.name, { type: blob.type }))) {
        skipped++;
        f.canPreview = false;
        continue;
      }
      form.set('name', f.name);
      form.set('time', String(f.metadata.TimeStamp));
      const { data } = await api.post('/api/manage/previews', form, {
        headers: { 'X-Gallery-Preview': '1' }, timeout: 90000,
      });
      if (!data?.Preview) throw Error('Preview unavailable');
      f.metadata = data;
      f.canPreview = false;
      done++;
    } catch {
      failed++;
    }
  }
  progress.value = (stopping.value ? '已停止 · ' : '') + '已生成 ' + done + ' 张，跳过 ' + skipped + ' 张，失败 ' + failed + ' 张';
  processing.value = false;
}
function sync(config) {
  mode.value = config.mode === 'unset' ? '' : config.mode;
  hidden.value = [...(config.hiddenFolders || [])];
  folder.value = config.folder || '';
  current.value = mode.value
    ? '当前展示 · ' +
      modes.find((m) => m.id === mode.value)?.title +
      (mode.value === 'folder' && folder.value ? ' / ' + folder.value : '')
    : '尚未设置 · 沿用公开浏览';
}
async function load() {
  error.value = '';
  try {
    const { data } = await api.get(endpoint);
    sync(data.config);
    files.value = data.files;
    folders.value = data.folders;
    ready.value = true;
  } catch {
    error.value = '无法读取图库设置，请检查登录状态及后端版本。';
  }
}
async function save() {
  saving.value = true;
  try {
    const { data } = await api.post(endpoint, { action: 'publish', mode: mode.value, folder: folder.value, hiddenFolders: hidden.value });
    sync(data.config);
    await load();
    ElMessage.success('首页展示已更新');
  } catch {
    ElMessage.error('保存失败，请刷新后重试');
  } finally {
    saving.value = false;
  }
}
async function heart(f) {
  saving.value = true;
  try {
    const { data } = await api.post(endpoint, { action: 'favorite', name: f.name, favorite: !f.favorite });
    f.favorite = data.favorite;
  } catch {
    ElMessage.error('收藏未保存');
  } finally {
    saving.value = false;
  }
}
onMounted(load);
</script>

<style scoped>
.folder-exclusions {margin:20px 0 12px;padding:14px 16px;border:1px solid var(--stroke);border-radius:12px;background:var(--card)}
.folder-exclusions summary {cursor:pointer;font-weight:600}
.folder-exclusions summary span {float:right;font-size:13px;font-weight:400;color:var(--secondary)}
.folder-exclusions div {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:6px;max-height:240px;overflow:auto}
.folder-exclusions label {display:flex;align-items:center;gap:8px;padding:9px;border-radius:8px;cursor:pointer;overflow-wrap:anywhere}
.folder-exclusions label:hover {background:var(--inset)}
.folder-exclusions label:has(:checked) {background:var(--tint);color:var(--accent)}
.folder-exclusions input {accent-color:var(--accent);width:16px;height:16px;flex:none}
.gs-selection-actions {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}
.gs-display-status {display:block;font-size:11px;color:var(--secondary);margin-top:3px}
.gs-display-select .gs-grid button[aria-pressed="true"] {outline:2px solid var(--accent);outline-offset:-2px}
</style>
