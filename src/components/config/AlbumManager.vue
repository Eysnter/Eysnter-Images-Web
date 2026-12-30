<template>
  <section class="album-manager">
    <header class="album-heading">
      <div>
        <h2>相册管理</h2>
        <p>按主题整理图片，不复制或移动原文件。不同相册可以使用同一张图片。</p>
      </div>
      <button v-if="!draft" class="album-primary" type="button" :disabled="loading || saving || !!loadError" @click="startEdit()">
        <Plus :size="16" /> 新建相册
      </button>
    </header>

    <div v-if="loadError" class="album-notice" role="alert">{{loadError}} <button type="button" @click="load">重试</button></div>
    <p v-else-if="loading && !draft" role="status">正在读取相册…</p>

    <template v-else-if="!draft">
      <div v-if="albums.length" class="album-list" aria-label="已创建相册">
        <article v-for="album in albums" :key="album.id" class="album-row">
          <div class="album-icon"><Images :size="22" /></div>
          <div class="album-row-info">
            <h3>{{album.title}} <span :class="['album-badge', {'is-public':album.public}]">
              <Globe2 v-if="album.public" :size="12" /><LockKeyhole v-else :size="12" />
              {{album.public?'公开相册':'私密相册'}}
            </span></h3>
            <p>{{album.items?.length || 0}} 张图片<span v-if="album.cover"> · 封面：{{album.cover.split('/').pop()}}</span></p>
            <p v-if="album.description" class="album-description">{{album.description}}</p>
          </div>
          <div class="album-row-actions">
            <button type="button" :disabled="saving" @click="startEdit(album)"><Pencil :size="15"/> 编辑</button>
            <button type="button" class="album-danger" :disabled="saving" @click="deleteAlbum(album)"><Trash2 :size="15"/> 删除</button>
          </div>
        </article>
      </div>
      <div v-else class="album-empty">
        <Images :size="30"/>
        <strong>还没有相册</strong>
        <p>可以先新建一个相册，再跨文件夹选择想要展示的图片。</p>
      </div>
    </template>

    <div v-if="draft" class="album-editor" aria-label="编辑相册">
      <header class="album-editor-heading">
        <h3>{{ draft.id ? '编辑相册' : '新建相册' }}</h3>
        <span>{{hasUnsavedChanges?'尚未保存':'设置相册内容'}}</span>
      </header>
      <div class="album-form">
        <label>
          <span>相册名称 <span aria-hidden="true" class="album-required">*</span></span>
          <input v-model="draft.title" type="text" :maxlength="ALBUM_TITLE_LIMIT" :disabled="saving" placeholder="例如：冬日随拍" required/>
        </label>
        <label>
          <span>可见范围</span>
          <select v-model="draft.public" :disabled="saving">
            <option :value="false">私密 · 仅站主管理</option>
            <option :value="true">公开 · 在前台相册中显示</option>
          </select>
        </label>
        <label class="album-full">
          <span>相册说明 <small>{{draft.description.length}} / {{ALBUM_DESCRIPTION_LIMIT}}</small></span>
          <textarea v-model="draft.description" :maxlength="ALBUM_DESCRIPTION_LIMIT" :disabled="saving" rows="2" placeholder="为照片记录一点故事（选填）"></textarea>
        </label>
      </div>
      <p class="album-privacy-note"><ShieldCheck :size="16"/><span>公开相册仅会展示已通过图库公开展示设置的图片，未公开或已隐藏的图片不会因为加入相册而公开。</span></p>
      <div class="album-picker-heading">
        <h4>相册图片</h4>
        <span>已选择 {{draft.items.length}} / {{ALBUM_LIMIT}} 张</span>
      </div>
      <GalleryImagePicker :key="draft.id || 'new'" mode="album" :model-value="draft.items" :disabled="saving" :max-selection="ALBUM_LIMIT" :refresh-key="refreshKey" @update:model-value="updateNames" />
      <div v-if="draft.items.length" class="album-cover">
        <label>
          <span>相册封面</span>
          <select v-model="draft.cover" :disabled="saving">
            <option v-for="name in draft.items" :key="name" :value="name">{{name}}</option>
          </select>
          <small>如果选中的封面不再公开，前台将使用其他可公开的相册图片。</small>
        </label>
        <details class="album-selected">
          <summary>查看已选图片（{{draft.items.length}} 张）</summary>
          <ul>
            <li v-for="(name,index) in draft.items" :key="name">
              <span :title="name">{{name}}</span>
              <div>
                <button type="button" :disabled="saving || index===0" :aria-label="'上移 '+name" @click="moveName(index,-1)"><ArrowUp :size="14"/></button>
                <button type="button" :disabled="saving || index===draft.items.length-1" :aria-label="'下移 '+name" @click="moveName(index,1)"><ArrowDown :size="14"/></button>
                <button type="button" :disabled="saving" :aria-label="'移除 '+name" @click="updateNames(draft.items.filter(item=>item!==name))"><X :size="14"/></button>
              </div>
            </li>
          </ul>
        </details>
      </div>
      <p v-if="editError" class="album-notice" role="alert">{{editError}}</p>
      <footer class="album-footer">
        <span>{{draft.items.length}} 张图片 · {{draft.public?'公开相册':'私密相册'}}</span>
        <div>
          <button type="button" :disabled="saving" @click="discardEdit">取消</button>
          <button type="button" class="album-primary" :disabled="saving || !draft.title.trim() || draft.items.length>ALBUM_LIMIT" @click="saveAlbum">{{saving?'保存中…':'保存相册'}}</button>
        </div>
      </footer>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Plus, Images, Pencil, Trash2, Globe2, LockKeyhole, ShieldCheck, ArrowUp, ArrowDown, X } from 'lucide-vue-next';
import { ElMessage } from 'element-plus';
import api from '@/utils/axios';
import GalleryImagePicker from './GalleryImagePicker.vue';
import { ALBUM_LIMIT, ALBUM_TITLE_LIMIT, ALBUM_DESCRIPTION_LIMIT, makeAlbumDraft, setAlbumNames, albumPayload, albumDraftKey } from '@/utils/albumDraft';

defineProps({refreshKey:{type:Number,default:0}});
const albums = ref([]);
const draft = ref(null);
const initialKey = ref('');
const loading = ref(false);
const saving = ref(false);
const loadError = ref('');
const editError = ref('');
const endpoint = '/api/manage/albums';
let alive = true;
let loadID = 0;
const hasUnsavedChanges = computed(() => !!draft.value && albumDraftKey(draft.value) !== initialKey.value);
function errorText(err, fallback) {
  const detail=err.response?.data?.error;
  return typeof detail === 'string' ? detail : fallback;
}
async function load() {
  const id = ++loadID;
  loading.value=true;
  loadError.value='';
  try {
    const {data}=await api.get(endpoint);
    if (!alive || id!==loadID) return;
    if (!Array.isArray(data?.albums)) throw Error('Missing albums');
    albums.value=data.albums;
  } catch (err) {
    if (alive && id===loadID) loadError.value=errorText(err,'无法读取相册，请检查登录状态后重试。');
  } finally {
    if (alive && id===loadID) loading.value=false;
  }
}
function startEdit(album) {
  if (saving.value || loading.value || draft.value) return;
  draft.value=makeAlbumDraft(album);
  initialKey.value=albumDraftKey(draft.value);
  editError.value='';
}
function updateNames(names) {
  if (saving.value || !draft.value) return;
  setAlbumNames(draft.value,names);
  editError.value='';
}
function moveName(index,step) {
  if (!draft.value || saving.value) return;
  const names=[...draft.value.items],next=index+step;
  if (next<0 || next>=names.length) return;
  [names[index],names[next]]=[names[next],names[index]];
  updateNames(names);
}
function discardEdit() {
  if (saving.value || (hasUnsavedChanges.value && !window.confirm('放弃未保存的相册修改？'))) return;
  draft.value=null;
  editError.value='';
}
async function saveAlbum() {
  if (saving.value || !draft.value) return;
  let payload;
  try { payload=albumPayload(draft.value); }
  catch(err) { editError.value=err.message;return; }
  saving.value=true;
  editError.value='';
  try {
    const {data}=await api.post(endpoint,payload);
    if (!alive) return;
    if (!data?.album?.id) throw Error('Missing album');
    const index=albums.value.findIndex(album=>album.id===data.album.id);
    if (index<0) albums.value=[data.album,...albums.value];
    else albums.value.splice(index,1,data.album);
    draft.value=null;
    ElMessage.success('相册已保存');
  } catch(err) {
    if (alive) editError.value=errorText(err,'保存失败，已保留本次编辑，请重试。');
  } finally {
    if (alive) saving.value=false;
  }
}
async function deleteAlbum(album) {
  if (saving.value || draft.value || !window.confirm('删除相册「'+album.title+'」？原文件不会被删除。')) return;
  saving.value=true;
  try {
    const {data}=await api.post(endpoint,{action:'delete',id:album.id});
    if (!alive) return;
    if (data?.deleted!==true) throw Error('Not deleted');
    albums.value=albums.value.filter(item=>item.id!==album.id);
    ElMessage.success('相册已删除，原图片保留');
  } catch (err) {
    if (alive) ElMessage.error(errorText(err,'删除失败，请重试。'));
  } finally {
    if (alive) saving.value=false;
  }
}
onMounted(load);
onBeforeUnmount(()=>{alive=false;loadID++});
defineExpose({hasUnsavedChanges,saving});
</script>

<style scoped>
.album-manager{margin-top:24px;padding:20px;min-width:0;border:1px solid var(--stroke);border-radius:12px;background:var(--card);color:var(--ink)}
.album-heading,.album-editor-heading,.album-picker-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.album-heading h2{font-size:17px;margin:0 0 7px}.album-heading p{margin:0;color:var(--secondary);line-height:1.6}
.album-manager button{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;min-height:36px;padding:8px 12px;cursor:pointer;font:inherit;color:var(--ink);border:1px solid var(--stroke);border-radius:7px;background:var(--inset)}
.album-manager button:disabled{opacity:.5;cursor:default}.album-manager button:focus-visible,.album-manager input:focus-visible,.album-manager textarea:focus-visible,.album-manager select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.album-manager .album-primary{background:var(--action);color:var(--on-action);font-weight:600;border-color:var(--action)}
.album-list{margin-top:16px;border:1px solid var(--stroke);border-radius:9px;overflow:hidden}
.album-row{display:flex;gap:14px;align-items:center;padding:14px;min-width:0}.album-row+.album-row{border-top:1px solid var(--stroke)}
.album-icon{background:var(--tint);color:var(--accent);width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:8px}
.album-row-info{min-width:0;flex:1}.album-row-info h3{margin:0;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;overflow-wrap:anywhere}
.album-row-info p{margin:4px 0 0;font-size:12px;overflow-wrap:anywhere;color:var(--secondary)}
.album-description{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.album-badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--secondary);border:1px solid var(--stroke);padding:3px 6px;border-radius:5px;font-weight:500;white-space:nowrap}
.album-badge.is-public{color:var(--accent);background:var(--tint)}
.album-row-actions{display:flex;flex:none;gap:8px}.album-danger:hover{border-color:#dc6666;color:#dc6666}
.album-empty{background:var(--inset);margin-top:16px;border:1px dashed var(--stroke);border-radius:10px;min-height:128px;text-align:center;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:20px;color:var(--secondary);gap:10px}
.album-empty strong{font-size:14px;color:var(--ink)}.album-empty p{margin:0}
.album-editor{margin-top:20px;padding-top:16px;border-top:1px solid var(--stroke)}
.album-editor-heading h3,.album-picker-heading h4{margin:0;font-size:15px;color:var(--ink)}
.album-editor-heading span,.album-picker-heading span{color:var(--secondary);font-size:12px}
.album-form{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;margin-top:18px}
.album-form label,.album-cover label{min-width:0;display:flex;flex-direction:column;gap:7px;color:var(--ink);font-size:13px;font-weight:550}
.album-form label>span{display:flex;align-items:center;gap:5px}.album-form label small{margin-left:auto;font-weight:400;color:var(--secondary)}
.album-required{color:var(--accent)}
.album-form input,.album-form select,.album-form textarea,.album-cover select{box-sizing:border-box;width:100%;min-width:0;padding:10px 12px;border:1px solid var(--stroke);border-radius:7px;background:var(--inset);color:var(--ink);font:inherit;font-weight:400}
.album-form textarea{resize:vertical;min-height:72px}.album-full{grid-column:1/-1}
.album-privacy-note{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;margin:16px 0;background:var(--inset);border-radius:7px;color:var(--secondary);font-size:12px;line-height:1.65}
.album-privacy-note svg{flex:none;color:var(--accent);margin-top:2px}
.album-picker-heading{margin:20px 0 12px;align-items:center}
.album-cover{margin-top:16px}.album-cover label small{font-weight:400;color:var(--secondary)}
.album-selected{margin-top:12px;border:1px solid var(--stroke);border-radius:8px;padding:10px 12px;background:var(--inset);font-size:13px}
.album-selected summary{cursor:pointer;font-weight:600}
.album-selected ul{list-style:none;max-height:190px;overflow:auto;margin:8px 0 0;padding:0}
.album-selected li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--stroke);min-width:0}
.album-selected li>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.album-selected li>div{display:flex;gap:4px;flex:none}.album-selected li button{padding:5px;min-height:30px;min-width:30px}
.album-footer{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-top:18px;padding-top:15px;border-top:1px solid var(--stroke)}
.album-footer>span{color:var(--secondary);font-size:13px}.album-footer>div{display:flex;gap:8px}
.album-notice{display:flex;align-items:center;gap:10px;margin:12px 0;font-size:13px;color:var(--ink);background:var(--inset);padding:10px 12px;border-left:2px solid var(--accent);overflow-wrap:anywhere}
@media(max-width:640px){.album-manager{padding:12px}.album-heading{gap:8px;flex-wrap:wrap}.album-heading>button{align-self:flex-start}.album-row{align-items:flex-start;flex-wrap:wrap;gap:9px;padding:10px}.album-row-info{min-width:calc(100% - 58px)}.album-row-actions{margin-left:auto}.album-form{grid-template-columns:1fr}.album-footer>div{width:100%}.album-footer button{flex:1}.album-selected li button{min-height:36px}}
</style>
