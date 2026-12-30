// Private helpers for the detail viewer. Never request originals to fill missing thumbnails.
const defaultOrigin=()=>location.origin;
const sameVariant=(candidate,original,origin,revision)=>{
 try{
  const a=new URL(candidate,origin),b=new URL(original,origin);
  return a.origin===b.origin&&a.pathname===b.pathname&&a.protocol===b.protocol&&
    /^\d+$/.test(a.searchParams.get('galleryWidth')||'')&&
    a.searchParams.get('from')===b.searchParams.get('from')&&(!revision||a.searchParams.get('v')===String(revision));
 }catch{return false}
};
export function choosePhotoPreview(item,original,cssWidth=320,origin=defaultOrigin()){
 const revision=item?.galleryRevision||item?.preview?.revision;
 if(item?.loadedPreview&&sameVariant(item.loadedPreview,original,origin,revision))return item.loadedPreview;
 const available=(Array.isArray(item?.preview?.widths)?item.preview.widths:[]).filter(n=>Number.isInteger(n)&&n>0&&n<=8192).sort((a,b)=>a-b);
 if(!available.length)return '';
 const width=available.find(n=>n>=cssWidth)||available.at(-1);
 const separator=original.includes('?')?'&':'?';
 return original+separator+'galleryWidth='+width+(revision?'&v='+encodeURIComponent(revision):'');
}
export function photoStatsUrl(original,revision,admin=false,origin=defaultOrigin()){
 try{
  const u=new URL(original,origin);
  if(u.origin!==origin||!/^\/(?:api\/)?file\/.+/.test(u.pathname))return '';
  u.searchParams.delete('galleryWidth');
  u.searchParams.set('galleryStats','1');
  if(admin)u.searchParams.set('from','admin');
  else u.searchParams.delete('from');
  if(revision)u.searchParams.set('v',String(revision));
  else u.searchParams.delete('v');
  return u.pathname+u.search;
 }catch{return ''}
}
export function photoOriginalUrl(original,revision,shared=false,admin=false,origin=defaultOrigin()){
 if(!shared||admin||!revision)return original;
 try{
  const u=new URL(original,origin);
  if(u.origin!==origin||!/^\/(?:api\/)?file\/.+/.test(u.pathname))return original;
  u.searchParams.delete('galleryWidth');u.searchParams.delete('galleryStats');u.searchParams.delete('from');
  u.searchParams.set('galleryOriginal','1');u.searchParams.set('v',String(revision));
  return u.pathname+u.search;
 }catch{return original}
}
export class OriginalHTTPError extends Error {
 constructor(status){super('HTTP '+status);this.status=status}
}
const totalFrom=headers=>{
 const raw=headers.get('content-length'),encoding=headers.get('content-encoding');
 if(encoding&&encoding.toLowerCase()!=='identity')return null;
 if(!/^\d+$/.test(raw||''))return null;
 const total=Number(raw);return Number.isSafeInteger(total)&&total>0?total:null;
};
export const originalPercent=({received,total})=>Number.isSafeInteger(total)&&total>0&&Number.isFinite(received)&&received>=0&&received<=total?Math.floor(received/total*100):null;
export class NativeOriginalNeeded extends Error {}
export async function readOriginalImage(url,{signal,onProgress=()=>{},fetcher=fetch,maxBytes=128*1024*1024}={}){
 const response=await fetcher(url,{signal,credentials:'same-origin',cache:'default'});
 if(!response.ok)throw new OriginalHTTPError(response.status);
 const contentType=response.headers.get('content-type')?.split(';')[0]?.trim()||'';
 if(contentType&&!contentType.startsWith('image/')&&contentType!=='application/octet-stream')throw Error('Image response expected');
 let total=totalFrom(response.headers),received=0;
 if(total&&total>maxBytes){await response.body?.cancel();throw new NativeOriginalNeeded('Original too large for streaming buffer')}
 if(!response.body?.getReader){
  onProgress({received:0,total:null});
  const blob=await response.blob();if(blob.size>maxBytes)throw new NativeOriginalNeeded('Original too large for streaming buffer');onProgress({received:blob.size,total:null});return blob
 }
 onProgress({received,total});
 const reader=response.body.getReader(),chunks=[];
 try{
  while(true){
   signal?.throwIfAborted?.();
   const {done,value}=await reader.read();if(done)break;
   if(!value?.byteLength)continue;
   received+=value.byteLength;
   if(received>maxBytes){await reader.cancel();throw new NativeOriginalNeeded('Original too large for streaming buffer')}
   if(total!==null&&received>total)total=null;
   chunks.push(value);
   onProgress({received,total});
  }
  signal?.throwIfAborted?.();
  if(total!==null&&received!==total){total=null;onProgress({received,total})}
  return new Blob(chunks,{type:contentType||'application/octet-stream'});
 }catch(e){try{await reader.cancel()}catch{}throw e}
 finally{reader.releaseLock()}
}
export function normalizeHistogram(payload,expectedRevision){
 const h=payload?.histogram;
 if(payload?.status!=='ready'||!h||h.version!==1||h.bins!==128||!Number.isSafeInteger(h.samplePixels)||h.samplePixels<=0||
 !Array.isArray(h.values)||h.values.length!==4||!h.values.every(v=>Number.isFinite(v)&&v>=0&&v<=100)||
 !Array.isArray(h.tint)||h.tint.length!==3||!h.tint.every(v=>Number.isInteger(v)&&v>=0&&v<=255)||
 !['contrast','low','high','normal'].includes(h.kind)||typeof h.revision!=='string'||
 (expectedRevision&&h.revision!==expectedRevision))return null;
 const channels=[h.red,h.green,h.blue,h.luminance];
 if(!channels.every(b=>Array.isArray(b)&&b.length===128&&b.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=h.samplePixels)&&b.reduce((a,n)=>a+n,0)===h.samplePixels))return null;
 const peak=Math.max(...channels[0],...channels[1],...channels[2]);
 const path=b=>b.map((count,i)=>count?'M'+(i+.5)+' 100V'+(100-100*count/peak).toFixed(2):'').join('');
 return {values:h.values.map(v=>Math.round(v)),tint:'rgb('+h.tint.join(' ')+')',kind:h.kind,channels:channels.slice(0,3).map(path)}
}
