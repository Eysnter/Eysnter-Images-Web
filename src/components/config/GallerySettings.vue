<template>
  <div class="g-settings settings-gallery">
    <p v-if="error" class="gallery-load-error" role="alert">{{ error }} <button @click="load">重试</button></p>
    <template v-else-if="ready">
      <template v-if="section !== 'performance'">
        <p class="settings-intro">选择访客打开图库时可以看到的图片。此设置同时控制首页 RSS，不会更改文件直链和独立的公开浏览设置。</p>
        <section class="gallery-display-settings">
          <h2>展示方式</h2>
          <div class="gs-modes" aria-label="展示方式">
            <button v-for="opt in modes" :key="opt.id" type="button" :disabled="saving" :aria-pressed="mode === opt.id" @click="mode = opt.id">
              <component :is="opt.icon" /><span><strong>{{ opt.title }}</strong><small>{{ opt.desc }}</small></span><Check v-if="mode===opt.id" class="mode-check" />
            </button>
          </div>
          <label v-if="mode === 'folder'" class="gs-folder">展示目录
            <select v-model="folder" :disabled="saving">
              <option value="" disabled>选择文件夹</option><option v-for="dir in folders" :key="dir" :value="dir">{{ dir }}</option>
            </select>
            <span v-if="!folders.length">请先在文件管理中新建文件夹</span>
          </label>
          <details v-if="folderOptions.length && mode && mode !== 'off'" class="folder-exclusions">
            <summary>不在首页预览的文件夹 <span>已排除 {{ hidden.length }} 个</span></summary>
            <p>勾选后，该目录和子目录的照片将从首页和 RSS 隐藏，包括已收藏的照片。文件直链仍可访问。</p>
            <div><label v-for="dir in folderOptions" :key="dir"><input type="checkbox" v-model="hidden" :value="dir" :disabled="saving" /><Folder :size="16" /><span>{{ dir }}</span></label></div>
          </details>
          <div class="gs-save settings-publish-row">
            <div><strong>{{ current }}</strong><span>{{ mode==='off'?'首页将隐藏全部图片':configDirty?'保存后重新统计展示数量':'当前展示 '+summary.displayedCount+' 张图片' }} · {{configDirty?'未保存':'当前配置'}}</span></div>
            <div class="publish-actions">
              <button v-if="configDirty" type="button" class="gallery-discard" :disabled="saving" @click="discardDraft">撤销修改</button>
              <button type="button" :disabled="saving || !configDirty || !mode || (mode==='folder' && !folders.includes(folder))" @click="save">{{saving?'保存中…':'保存展示设置'}}</button>
            </div>
          </div>
        </section>
        <section class="gs-curate gs-display-select gallery-picker">
          <header class="picker-heading"><div><h2>图片展示与相册</h2><p>按原始文件夹或照片专题管理；相册引用图片，不复制原文件。</p></div></header>
          <div class="picker-tabs" aria-label="管理方式">
            <button :aria-pressed="curationMode==='display'" :disabled="saving || albumPanel?.saving" @click="setCurationMode('display')"><Eye /> 首页展示 <span>{{summary.displayedCount}} / {{summary.allCount}}</span></button>
            <button :aria-pressed="curationMode==='favorites'" :disabled="saving || albumPanel?.saving" @click="setCurationMode('favorites')"><Heart /> 收藏 <span>{{summary.favoriteCount}}</span></button>
            <button :aria-pressed="curationMode==='albums'" :disabled="saving || albumPanel?.saving" @click="setCurationMode('albums')"><Images /> 相册</button>
          </div>
          <template v-if="curationMode!=='albums'">
            <p class="picker-hint">{{curationMode==='display'?'按目录或分页选图，首次修改展示会切换为手动模式；之后新上传的图片不会自动展示。':'点击爱心保存收藏；当首页采用收藏模式时，将影响访客看到的图片。'}}</p>
            <GalleryImagePicker :key="curationMode" v-model="checked" :mode="curationMode" :disabled="saving" :refresh-key="pickerRefresh" @summary="updateSummary" @favorite="heart" @folder-action="applyFolderSelection">
              <template v-if="curationMode==='display'" #actions>
                <button type="button" :disabled="saving || !checked.length || configDirty" @click="applySelection(true)">展示所选</button>
                <button type="button" :disabled="saving || !checked.length || configDirty" @click="applySelection(false)">取消所选展示</button>
              </template>
            </GalleryImagePicker>
            <p v-if="configDirty && curationMode==='display'" class="picker-hint">请先保存或撤销上方展示方式修改。</p>
          </template>
          <AlbumManager v-else ref="albumPanel" :refresh-key="pickerRefresh" />
        </section>
      </template>
      <template v-else>
      <section class="gallery-performance">
        <h2>照片墙预览图</h2>
        <p>提前生成不同尺寸的 WebP 预览图，减少照片墙加载时间。生成过程会产生存储和读取流量，原图及直链不变。</p>
        <div class="preview-summary"><div><strong>{{candidates.length}}</strong><span>待处理图片</span></div><p>{{candidates.length?'浏览器会逐张处理符合条件的 S3 / R2 照片；动图和无需缩小的图片会跳过。':'当前没有待补生成的照片。'}}</p></div>
        <div class="gs-save"><span role="status">{{progress || '处理期间请保持此页面打开'}}</span>
          <button v-if="processing" :disabled="stopping" @click="stopping=true">{{stopping?'正在停止…':'完成当前张后停止'}}</button>
          <button v-else :disabled="!candidates.length" @click="backfill">补生成预览图</button>
        </div>
      </section>
      <section class="gallery-performance cache-policy">
        <h2>浏览器缓存</h2>
        <p>当前策略由图床程序管理，以下为实际缓存规则，并非可写入服务器的配置项。</p>
        <dl><div><dt>本浏览器缓存服务</dt><dd>{{cacheState}}</dd></div><div><dt>图片与静态资源</dt><dd>最大 300 MB，且不超过浏览器存储配额的 20%</dd></div><div><dt>公开资源缓存有效期</dt><dd>30 天，超限时优先回收较早使用的资源</dd></div><div><dt>公开图库列表</dt><dd>24 小时；使用缓存前仍向服务器验证</dd></div><div><dt>隐私保护</dt><dd>私有或禁止缓存的响应不持久化</dd></div></dl>
      </section>
      </template>
    </template>
    <p v-else role="status">正在读取图库设置…</p>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Folder, Images, Heart, Eye, EyeOff, Check } from 'lucide-vue-next';
import GalleryImagePicker from './GalleryImagePicker.vue';
import AlbumManager from './AlbumManager.vue';
import { ElMessage } from 'element-plus';
import api from '@/utils/axios';
import { source } from '../galleryData';

import { attachPreviews } from '@/utils/upload/galleryPreviews';
const props=defineProps({section:{type:String,default:'gallery'}});
const section=computed(()=>props.section);
const cacheState=ref('正在检测…');
async function inspectCache(){try{const registration=await navigator.serviceWorker?.getRegistration();cacheState.value=registration?.active?'已注册并激活':registration?'正在注册':'未启用'}catch{cacheState.value='当前浏览器无法检测'}}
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
  summary = ref({allCount:0,displayedCount:0,favoriteCount:0});
const endpoint = '/api/manage/gallery';
const curationMode=ref('display');
const savedConfig=ref(null);
const draftConfig=()=>({mode:mode.value,folder:folder.value,hidden:[...hidden.value].sort()});
const configDirty=computed(()=>!!savedConfig.value && JSON.stringify(draftConfig())!==JSON.stringify(savedConfig.value));
function discardDraft(){if(!savedConfig.value)return;mode.value=savedConfig.value.mode;folder.value=savedConfig.value.folder;hidden.value=[...savedConfig.value.hidden]}
const checked=ref([]),pickerRefresh=ref(0),albumPanel=ref(null);
const hasUnsavedChanges=computed(()=>configDirty.value||checked.value.length>0||!!albumPanel.value?.hasUnsavedChanges);
const busy=computed(()=>saving.value||!!albumPanel.value?.saving);
const folderOptions=computed(()=>[...new Set([...folders.value,...hidden.value])].sort());
function updateSummary(data){
  summary.value={allCount:data.allCount ?? 0,displayedCount:data.displayedCount ?? 0,favoriteCount:data.favoriteCount ?? 0};
  if(Array.isArray(data.folders))folders.value=data.folders;
}
function setCurationMode(mode){
  if(mode===curationMode.value||busy.value)return;
  if(albumPanel.value?.hasUnsavedChanges&&!window.confirm('相册有未保存的修改，确定离开吗？'))return;
  curationMode.value=mode;
}
async function applySelection(selected) {
  if(saving.value||!checked.value.length||configDirty.value)return;
  if(checked.value.length>500){ElMessage.warning('每次最多选择500张，请分批操作');return}
  saving.value=true;
  try{
    await api.post(endpoint,{action:'selection',names:checked.value,selected});
    checked.value=[];
    await load();
    pickerRefresh.value++;
    ElMessage.success(selected?'已展示所选图片':'已取消所选图片展示');
  }catch(err){ElMessage.error(err.response?.data?.error||'设置未保存，请检查图片是否被目录排除或刷新重试')}
  finally{saving.value=false}
}
async function applyFolderSelection({folder,recursive,selected}){
  if(saving.value)return;if(configDirty.value){ElMessage.warning('请先保存或撤销展示方式修改');return}
  const label=(folder||'根目录')+(recursive?'（包含子目录）':'（仅本级）');
  if(!window.confirm((selected?'展示':'取消展示')+' '+label+' 内所有符合条件的图片？'))return;
  saving.value=true;
  try{
    const {data}=await api.post(endpoint,{action:'selectionFolder',folder,recursive,selected});
    checked.value=checked.value.filter(name=>!(data.names||[]).includes(name));
    await load();pickerRefresh.value++;
    ElMessage.success('已更新 '+(data.names?.length||0)+' 张图片');
  }catch(err){ElMessage.error(err.response?.data?.error||'目录操作失败，请刷新重试')}
  finally{saving.value=false}
}
const src = (name) => source(location.origin + '/file/' + name.split('/').map(encodeURIComponent).join('/'));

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
  savedConfig.value=draftConfig();
  current.value = mode.value
    ? '当前展示 · ' +
      modes.find((m) => m.id === mode.value)?.title +
      (mode.value === 'folder' && folder.value ? ' / ' + folder.value : '')
    : '尚未设置 · 沿用公开浏览';
}
async function load() {
  error.value = '';
  try {
    const { data } = await api.get(endpoint,section.value==='performance'?{}:{params:{page:1,pageSize:1}});
    sync(data.config);
    if(section.value==='performance')files.value=data.files||[];
    else updateSummary(data);
    folders.value=data.folders||[];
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
    pickerRefresh.value++;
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
    pickerRefresh.value++;
  } catch {
    ElMessage.error('收藏未保存');
  } finally {
    saving.value = false;
  }
}
defineExpose({hasUnsavedChanges,saving:busy,processing});
onMounted(()=>{load();if(section.value==='performance')inspectCache()});
</script>

<style scoped>
.settings-gallery{max-width:1440px;text-align:left}
.settings-intro{margin:0 0 20px}.gallery-display-settings,.gallery-picker,.gallery-performance{border:1px solid var(--stroke);border-radius:12px;background:var(--card);padding:20px;min-width:0}
.gallery-display-settings h2,.gallery-performance h2,.picker-heading h2{font-size:17px;margin:0 0 9px;color:var(--ink)}
.gs-modes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin:12px 0}
.gs-modes button{display:grid;grid-template-columns:18px minmax(0,1fr) 16px;gap:8px;align-items:start;text-align:left;padding:12px 10px;min-width:0;background:var(--inset);border-radius:8px}
.gs-modes button strong{display:block;font-size:14px;line-height:1.5}.gs-modes button small{display:block;font-size:12px;margin-top:3px}
.gs-modes button svg{width:18px;height:18px;margin:2px 0 0}.gs-modes button svg:last-child{position:static}.gs-modes button .mode-check{width:16px}
.folder-exclusions{margin:12px 0;padding:13px;border:1px solid var(--stroke);border-radius:8px;background:var(--inset)}
.folder-exclusions summary{cursor:pointer;font-weight:600}.folder-exclusions summary span{float:right;font-weight:400;color:var(--secondary)}
.folder-exclusions div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));max-height:240px;overflow:auto}
.folder-exclusions label{display:flex;align-items:center;gap:8px;padding:9px;cursor:pointer;overflow-wrap:anywhere}
.folder-exclusions input{accent-color:var(--accent);width:16px;height:16px;flex:none}
.settings-publish-row{padding-top:14px;border-top:1px solid var(--stroke);margin-top:15px}.settings-publish-row strong,.settings-publish-row span{display:block}.settings-publish-row span{margin-top:4px}
.publish-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.publish-actions .gallery-discard{background:var(--inset);color:var(--ink)}
.gallery-picker{margin-top:24px}.picker-heading p{margin:0 0 14px}
.picker-tabs{display:flex;border-bottom:1px solid var(--stroke);gap:5px;margin-bottom:12px}
.picker-tabs button{display:flex;align-items:center;gap:7px;background:transparent;border:none;border-radius:7px 7px 0 0;border-bottom:2px solid transparent;color:var(--secondary);padding:11px 12px;white-space:nowrap;}
.picker-tabs button[aria-pressed=true]{color:var(--accent);border-bottom-color:var(--accent);font-weight:650}.picker-tabs svg{width:16px;height:16px}.picker-tabs span{font-size:12px;color:var(--secondary)}
.picker-hint{margin-bottom:14px}.gs-selection-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}
.gs-display-status{display:block;font-size:11px;color:var(--secondary);margin-top:3px}
.gs-grid button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:-2px}
 .cache-policy{margin-top:18px}.cache-policy dl{margin:18px 0 0}.cache-policy dl div{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px 0;border-top:1px solid var(--stroke)}.cache-policy dt{font-weight:550;color:var(--ink)}.cache-policy dd{margin:0;color:var(--secondary);text-align:right;max-width:67%;line-height:1.5}.picker-empty{padding:25px 10px;text-align:center}.preview-summary{display:flex;align-items:center;gap:24px;background:var(--inset);border-radius:8px;margin:20px 0;padding:16px}.preview-summary strong{display:block;font-size:26px;color:var(--ink)}.preview-summary span{white-space:nowrap}
@media(max-width:1120px){.gs-modes{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:640px){.gallery-display-settings,.gallery-picker,.gallery-performance{padding:12px}.gs-modes{grid-template-columns:1fr}.gs-modes button{grid-template-columns:18px 1fr 16px;min-height:48px}.gs-modes button small{margin-top:0}.gs-filter{flex-wrap:wrap}.gs-filter input{width:100%}.gs-filter button{min-height:40px}.publish-actions{width:100%}.publish-actions button{width:auto;flex:1}.picker-tabs{gap:2px}.picker-tabs button{padding:10px 6px;font-size:12px}.picker-tabs span{font-size:11px}.preview-summary{gap:12px}}
</style>
