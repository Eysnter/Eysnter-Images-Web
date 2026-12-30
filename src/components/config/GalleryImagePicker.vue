<template>
  <div class="asset-picker">
    <div class="asset-layout">
      <aside class="asset-folders" aria-label="图片目录">
        <div class="asset-folder-title"><FolderTree :size="17" /> 文件夹</div>
        <button type="button" :class="{active:folder===null && status!=='selected'}" @click="navigate(null)"><Images :size="17" /> 全部图片</button>
        <button type="button" :class="{active:folder==='' && status!=='selected'}" @click="navigate('')"><Folder :size="17" /> 根目录</button>
        <button v-if="mode!=='favorites'" type="button" :class="{active:status==='selected'}" @click="showSelected"><CheckSquare :size="17" /> 已选图片 <small>{{ modelValue.length }}</small></button>
        <div class="asset-tree" v-if="rows.length">
          <div class="asset-tree-row" v-for="row in rows" :key="row.path" :style="{'--depth':Math.min(row.depth,8)}">
            <button v-if="row.hasChildren" type="button" class="tree-expander" :aria-label="(expanded.has(row.path)?'收起 ':'展开 ')+row.path" :aria-expanded="expanded.has(row.path)" @click="expand(row.path)"><ChevronDown v-if="expanded.has(row.path)" :size="15" /><ChevronRight v-else :size="15" /></button>
            <span v-else class="tree-spacer"></span>
            <button type="button" class="tree-folder" :class="{active:folder===row.path && status!=='selected'}" :title="row.path" @click="navigate(row.path)"><Folder :size="15" /><span>{{ row.name }}</span></button>
          </div>
        </div>
        <p v-if="!rows.length && !loading" class="asset-no-folders">暂无子文件夹</p>
      </aside>
      <section class="asset-content">
        <div class="asset-location">
          <div class="asset-crumb" :title="folderTitle"><button v-if="folder!==null && status!=='selected'" type="button" aria-label="返回上一级目录" @click="goUp"><ArrowLeft :size="16"/></button><strong>{{folderTitle}}</strong></div>
          <label v-if="folder!==null && status!=='selected'" class="asset-recurse"><input v-model="recursive" type="checkbox" /> 包含子目录</label>
        </div>
        <div class="asset-toolbar">
          <label class="asset-search"><Search :size="16"/><input v-model="query" type="search" placeholder="搜索图片名称或路径" aria-label="搜索图片名称或路径" /></label>
          <select v-model="status" aria-label="筛选展示状态">
            <option value="all">全部状态</option>
            <option v-if="mode!=='favorites'" value="displayed">已展示</option>
            <option v-if="mode!=='favorites'" value="hidden">未展示</option>
            <option v-if="mode==='favorites'" value="favorite">已收藏</option>
            <option v-if="mode==='favorites'" value="notFavorite">未收藏</option>
            <option v-if="mode!=='favorites'" value="selected">已选图片</option>
          </select>
          <select v-if="status!=='selected'" v-model="format" aria-label="图片格式"><option value="">全部格式</option><option value="jpg">JPG / JPEG</option><option value="png">PNG</option><option value="webp">WebP</option><option value="gif">GIF</option><option value="avif">AVIF</option><option value="svg">SVG</option><option value="bmp">BMP</option></select>
          <select v-if="status!=='selected'" v-model="sort" aria-label="图片排序"><option value="new">最新上传</option><option value="old">最早上传</option><option value="name">文件名称</option></select>
        </div>
        <div class="asset-selection">
          <span role="status">{{ loading?'正在读取…':total+' 张匹配图片' }}</span>
          <button v-if="mode!=='favorites'" type="button" :disabled="disabled || loading || folderBatch || !visible.length" @click="togglePage">{{ allOnPage ? '取消本页选择' : '全选本页' }}</button>
          <button v-if="mode!=='favorites' && folder!==null && status!=='selected'" type="button" :disabled="disabled || loading || folderBatch" @click="pickFolder">{{ folderBatch?'正在选择…':'选中整个目录' }}</button>
          <template v-if="mode==='display' && folder!==null && status!=='selected'">
            <button type="button" :disabled="disabled || loading" @click="folderAction(true)">展示{{recursive?'目录及子目录':'当前目录'}}</button>
            <button type="button" :disabled="disabled || loading" @click="folderAction(false)">取消目录展示</button>
          </template>
        </div>
        <div class="asset-results" :aria-busy="loading">
          <p v-if="error" role="alert" class="asset-feedback">无法读取图片，请检查网络或登录状态。 <button type="button" @click="load">重试</button></p>
          <div v-else-if="loading" class="asset-grid asset-skeleton" aria-hidden="true"><div v-for="n in 8" :key="n"></div></div>
          <div v-else-if="visible.length" class="gs-grid asset-grid">
            <button v-for="f in visible" :key="f.name" type="button" :disabled="disabled" :aria-pressed="mode==='favorites'?!!f.favorite:modelValue.includes(f.name)" :title="f.name" @click="pick(f)">
              <img :src="previewUrl(adminSrc(f.name),f.metadata?.Preview,150)" loading="lazy" decoding="async" alt="" @error="fallbackImage($event,adminSrc(f.name))" />
              <span>{{ f.metadata?.FileName || basename(f.name) }}<small>{{ mode==='favorites'?(f.favorite?'已收藏':'未收藏'):(f.displayed===undefined?'已选图片':f.displayed?'已展示':'未展示') }}</small></span>
              <template v-if="mode==='favorites'"><Heart :fill="f.favorite?'currentColor':'none'" /></template>
              <template v-else><Check v-if="modelValue.includes(f.name)" /><Eye v-else-if="f.displayed" /><EyeOff v-else /></template>
            </button>
          </div>
          <p v-else class="asset-feedback">{{ status==='selected'?'尚未选中符合条件的图片。':'当前目录没有匹配图片，请调整筛选条件。' }}</p>
        </div>
        <div class="asset-pagination">
          <label>每页 <select v-model.number="pageSize" aria-label="每页图片数量"><option :value="20">20</option><option :value="50">50</option><option :value="100">100</option></select></label>
          <div><button type="button" :disabled="page<=1 || loading" aria-label="上一页" @click="setPage(page-1)"><ChevronLeft :size="17"/></button><span>{{page}} / {{pageCount}}</span><button type="button" :disabled="page>=pageCount || loading" aria-label="下一页" @click="setPage(page+1)"><ChevronRight :size="17"/></button></div>
        </div>
      </section>
    </div>
    <footer v-if="mode!=='favorites'" class="asset-footer">
      <strong>已选择 {{modelValue.length}} 张 <small>跨目录、跨页保留</small></strong>
      <button type="button" :disabled="disabled || folderBatch || !modelValue.length" @click="emit('update:modelValue',[])">清空选择</button>
      <slot name="actions"/>
    </footer>
  </div>
</template>
<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { ArrowLeft, Check, CheckSquare, ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, Folder, FolderTree, Heart, Images, Search } from 'lucide-vue-next';
import { ElMessage } from 'element-plus';
import api from '@/utils/axios';
import { source } from '../galleryData';
import { previewUrl, fallbackImage } from '../gallerySources';
import { folderRows, pickerParams, toggleNames, selectedPage } from '@/utils/galleryPicker';
const props=defineProps({mode:{type:String,default:'display'},modelValue:{type:Array,default:()=>[]},disabled:Boolean,refreshKey:{type:Number,default:0},maxSelection:{type:Number,default:500}});
const emit=defineEmits(['update:modelValue','favorite','folder-action','summary']);
const folder=ref(null),recursive=ref(true),query=ref(''),status=ref('all'),sort=ref('new'),format=ref('');
const page=ref(1),pageSize=ref(50),files=ref([]),totalCount=ref(0),folders=ref([]),expanded=ref(new Set()),loading=ref(true),error=ref(false),folderBatch=ref(false);
const savedRecords=new Map();
const folderTitle=computed(()=>status.value==='selected'?'已选图片':folder.value===null?'全部图片':folder.value||'根目录');
const rows=computed(()=>folderRows(folders.value,expanded.value));
const chosen=computed(()=>selectedPage(props.modelValue,query.value,page.value,pageSize.value));
const total=computed(()=>status.value==='selected'?chosen.value.totalCount:totalCount.value);
const pageCount=computed(()=>Math.max(1,Math.ceil(total.value/pageSize.value)));
const visible=computed(()=>status.value==='selected'?chosen.value.names.map(name=>savedRecords.get(name)||{name}):files.value);
const allOnPage=computed(()=>visible.value.length>0&&visible.value.every(f=>props.modelValue.includes(f.name)));
const basename=name=>name.split('/').pop();
const adminSrc=name=>source(location.origin+'/file/'+name.split('/').map(encodeURIComponent).join('/'))+'?from=admin';
let seq=0,timer=null,dead=false;
function expand(path){const next=new Set(expanded.value);if(next.has(path))next.delete(path);else next.add(path);expanded.value=next}
function navigate(path){folder.value=path;if(path!==null)recursive.value=false; if(path!==null){const next=new Set(expanded.value);const parts=path.split('/');while(parts.length){next.add(parts.join('/'));parts.pop()}expanded.value=next}if(status.value==='selected')status.value='all'}
function goUp(){if(folder.value==='')navigate(null);else navigate(folder.value.slice(0,Math.max(0,folder.value.lastIndexOf('/'))))}
function showSelected(){status.value='selected';query.value=''}
function setPage(n){page.value=Math.max(1,Math.min(n,pageCount.value));schedule(false)}
function warn(){ElMessage.warning('最多选择 '+props.maxSelection+' 张，请分批操作')}
function togglePage(){const names=visible.value.map(f=>f.name);const next=toggleNames(props.modelValue,names,props.maxSelection);if(!allOnPage.value&&next.length===props.modelValue.length&&names.some(n=>!props.modelValue.includes(n))){warn();return}emit('update:modelValue',next)}
function pick(f){if(props.mode==='favorites'){emit('favorite',f);return}const selected=props.modelValue.includes(f.name);if(!selected&&props.modelValue.length>=props.maxSelection){warn();return}emit('update:modelValue',selected?props.modelValue.filter(name=>name!==f.name):[...props.modelValue,f.name])}
async function pickFolder(){
  if(props.disabled||folderBatch.value||folder.value===null||status.value==='selected')return;
  const chosenFolder=folder.value,deep=recursive.value;
  folderBatch.value=true;
  try{
    const names=[];
    for(let index=1;;index++){
      const {data}=await api.get('/api/manage/gallery',{params:pickerParams({page:index,pageSize:100,folder:chosenFolder,recursive:deep,status:'all'})});
      if(dead||folder.value!==chosenFolder||recursive.value!==deep||status.value==='selected')return;
      if(!Number.isInteger(data.totalCount)||!Array.isArray(data.files))throw Error('Invalid folder response');
      if(data.totalCount>props.maxSelection){warn();return}
      names.push(...data.files.filter(f=>props.mode!=='display'||!(data.config?.hiddenFolders||[]).some(dir=>f.name.startsWith(dir+'/'))).map(f=>f.name));
      if(index*100>=data.totalCount||!data.files.length)break;
      if(index>=Math.ceil(props.maxSelection/100))throw Error('Folder changed');
    }
    if(!names.length){ElMessage.info('该目录没有可选择的图片');return}
    const next=[...new Set([...props.modelValue,...names])];
    if(next.length>props.maxSelection){warn();return}
    emit('update:modelValue',next);
  }catch{if(!dead)ElMessage.error('无法选择文件夹，请重试')}
  finally{folderBatch.value=false}
}

function folderAction(selected){emit('folder-action',{folder:folder.value,recursive:recursive.value,selected})}
function schedule(reset=true){if(reset)page.value=1;clearTimeout(timer);seq++; error.value=false;if(status.value==='selected'){loading.value=false;return}loading.value=true;timer=setTimeout(load,query.value?220:0)}
async function load(){
  clearTimeout(timer);
  const id=++seq;
  if(status.value==='selected'){loading.value=false;return}
  loading.value=true;error.value=false;
  try{
    const params=pickerParams({page:page.value,pageSize:pageSize.value,folder:folder.value,recursive:recursive.value,query:query.value,status:status.value,sort:sort.value,format:format.value});
    // Axios encodes empty dir as dir=, distinct from the all-folders request.
    const {data}=await api.get('/api/manage/gallery',{params});
    if(dead||id!==seq)return;
    if(!Number.isInteger(data.totalCount)||!Array.isArray(data.files))throw Error('Missing paginated response');
    files.value=data.files;totalCount.value=data.totalCount;folders.value=data.folders||[];
    // Keep only records the user actually chose (and current page). Never store the full gallery.
    for(const name of savedRecords.keys())if(!props.modelValue.includes(name))savedRecords.delete(name);
    for(const f of data.files)savedRecords.set(f.name,f);
    emit('summary',data);
    if(page.value>pageCount.value){page.value=pageCount.value;schedule(false);return}
  }catch{if(!dead&&id===seq){error.value=true;files.value=[];totalCount.value=0}}
  finally{if(!dead&&id===seq)loading.value=false}
}
watch([folder,recursive,query,status,sort,format,pageSize,()=>props.mode],()=>schedule());
watch(()=>props.refreshKey,()=>schedule(false));
watch(pageCount,n=>{if(page.value>n&&!loading.value){page.value=n;if(status.value!=='selected')schedule(false)}});
onMounted(load);
onBeforeUnmount(()=>{dead=true;seq++;clearTimeout(timer)});
</script>
<style scoped>
.asset-picker{min-width:0;border:1px solid var(--stroke);border-radius:10px;background:var(--card);overflow:visible;color:var(--ink)}
.asset-layout{display:grid;grid-template-columns:minmax(162px,212px) minmax(0,1fr);min-height:380px}
.asset-folders{padding:12px 8px;background:var(--inset);border-right:1px solid var(--stroke);min-width:0;border-radius:9px 0 0 0}
.asset-folder-title{display:flex;align-items:center;gap:7px;font-weight:650;font-size:13px;padding:8px 10px 12px}
.asset-folders button,.tree-folder{width:100%;display:flex;align-items:center;gap:8px;min-width:0;text-align:left;border:1px solid transparent;background:none;color:var(--ink);padding:8px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer}
.asset-folders button:hover,.asset-folders button.active{background:var(--tint);color:var(--accent)}
.asset-folders button.active{border-color:var(--accent);font-weight:600}
.asset-folders button svg{flex:none}.asset-folders button small{margin-left:auto;color:var(--secondary)}
.asset-tree{border-top:1px solid var(--stroke);margin:8px 0 0;padding-top:8px;max-height:470px;overflow:auto}
.asset-tree-row{display:flex;align-items:center;padding-left:calc(var(--depth)*10px);min-width:0}
.asset-folders .tree-expander{width:24px;flex:0 0 24px;padding:4px;justify-content:center}
.tree-spacer{width:24px;flex:none}
.asset-folders .tree-folder{flex:1;overflow:hidden;padding:7px 4px}
.tree-folder span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.asset-no-folders{font-size:12px;padding:8px;color:var(--secondary)}
.asset-content{padding:12px 14px;min-width:0}
.asset-location,.asset-toolbar,.asset-selection,.asset-pagination,.asset-footer{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.asset-location{justify-content:space-between;margin-bottom:12px}
.asset-crumb{display:flex;align-items:center;gap:8px;min-width:0;flex:1}
.asset-crumb strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.asset-recurse{font-size:12px;display:flex;align-items:center;gap:6px;white-space:nowrap}
.asset-recurse input{accent-color:var(--accent)}
.asset-toolbar select,.asset-search,.asset-pagination select{min-height:36px;border:1px solid var(--stroke);border-radius:6px;background:var(--inset);color:var(--ink);padding:5px 8px;font:inherit;font-size:13px;box-sizing:border-box}
.asset-search{display:flex;align-items:center;gap:8px;flex:1 1 180px;min-width:0}
.asset-search input{border:0;background:none!important;color:var(--ink);width:100%;min-width:0;padding:0;box-shadow:none}
.asset-selection{font-size:12px;color:var(--secondary);margin:12px 0}
.asset-selection span{margin-right:auto}
.asset-content button:not(.asset-grid button),.asset-footer>button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:34px;border:1px solid var(--stroke);background:var(--inset);color:var(--ink);border-radius:6px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer}
.asset-content button:disabled,.asset-footer button:disabled{opacity:.45;cursor:not-allowed}
.asset-results{max-height:min(52vh,540px);min-height:216px;overflow:auto;overscroll-behavior:contain;padding:2px}
.asset-grid{grid-template-columns:repeat(auto-fill,minmax(128px,1fr));margin:0;gap:9px}
.asset-grid button{min-width:0;border:1px solid var(--stroke);border-radius:7px;cursor:pointer;color:var(--ink)}
.asset-grid button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:-2px;background:var(--tint)}
.asset-grid img{height:auto;aspect-ratio:1.45;object-fit:cover;background:var(--inset)}
.asset-grid button span{padding:7px 8px;color:var(--ink)}
.asset-grid small{display:block;margin-top:3px;color:var(--secondary);font-size:11px}
.asset-grid button svg{box-sizing:content-box;color:white}
.asset-skeleton div{height:112px;background:var(--inset);border-radius:7px}
.asset-feedback{text-align:center;margin:60px 8px;color:var(--secondary);font-size:14px}
.asset-pagination{justify-content:space-between;margin-top:12px;border-top:1px solid var(--stroke);padding-top:12px;font-size:13px;color:var(--secondary)}
.asset-pagination div{display:flex;align-items:center;gap:9px;font-variant-numeric:tabular-nums}
.asset-footer{justify-content:flex-end;padding:12px 14px;border-top:1px solid var(--stroke);background:var(--card);position:sticky;bottom:0;z-index:2;border-radius:0 0 9px 9px}
.asset-footer strong{margin-right:auto;font-size:13px}.asset-footer small{font-weight:400;color:var(--secondary);margin-left:5px}
.asset-picker button:focus-visible,.asset-picker input:focus-visible,.asset-picker select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:700px){.asset-layout{grid-template-columns:1fr}.asset-folders{border-right:0;border-bottom:1px solid var(--stroke);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}.asset-folder-title,.asset-tree{grid-column:1/-1}.asset-tree{max-height:145px}.asset-content{padding:10px}.asset-results{max-height:48vh}.asset-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.asset-toolbar select{flex:1;max-width:100%}.asset-footer small{display:block;margin-left:0}.asset-pagination label{white-space:nowrap}}
</style>
