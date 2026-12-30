import api from '@/utils/axios';

let opening;
let generation=0;
function database() {
  if (!opening) {
    let settled=false;
    const pending=new Promise((resolve,reject)=>{
      const request=indexedDB.open('eysnter-gallery-cache',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('gallery');
      request.onerror=request.onblocked=()=>{settled=true;reject(new Error('Storage unavailable'));};
      request.onsuccess=()=>{
        if(settled){request.result.close();return;}
        request.result.onversionchange=()=>{request.result.close();if(opening===pending)opening=null;};
        resolve(request.result);
      };
    });
    opening=pending;
    // Permission, blocked upgrade or temporary I/O failures must not disable
    // this page's persistence permanently.
    pending.catch(()=>{if(opening===pending)opening=null;});
  }
  return opening;
}

// Pages contain only the public API projection, never sessions or admin records.
async function store(mode, action) {
  try {
    const db = await database();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('gallery', mode);
      const result = action(tx.objectStore('gallery'));
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = tx.onerror = reject;
    });
  } catch { return undefined; }
}

const validated=headers=>headers?.['x-gallery-cache']==='validate'&&typeof headers?.etag==='string'&&
  !/private|no-store/i.test(headers?.['cache-control']);
const bounded=promise=>{let timer;return Promise.race([promise,new Promise(resolve=>{timer=setTimeout(resolve,80);})]).finally(()=>clearTimeout(timer));};
const persist=action=>bounded(store('readwrite',action));
const syncEmpty=()=>{try{navigator.serviceWorker?.controller?.postMessage({type:'gallery-sync',urls:[]});}catch{}};

export async function galleryPage(start, version) {
  const run=start?generation:++generation;
  const key='public:100:'+start;
  const local=await bounded(store('readonly',s=>s.get(key)));
  const reuse=local&&(!version||local.data?.version===version)&&local.expires>Date.now()&&
    typeof local.etag==='string'&&Array.isArray(local.data?.files);
  const fetchPage=use=>api.get('/api/public/gallery',{
    params:{start,count:100,cache:1,snapshot:version},timeout:12000,
    headers:use?{'If-None-Match':local.etag}:{},
    validateStatus:status=>status===200||(status===304&&!!use),
  });
  try {
    let response=await fetchPage(reuse);
    if(response.status===304){
      if(reuse&&validated(response.headers)&&response.headers.etag===local.etag){
        if(run===generation)await persist(s=>{if(run===generation)s.put({...local,expires:Date.now()+86400000},key);});
        return local.data;
      }
      // An intermediary's unverified or mismatched validator does not authorize display.
      response=await fetchPage(false);
      if(response.status!==200)throw Object.assign(Error('Gallery validation failed'),{response});
    }
    const {data,headers}=response;
    if(run===generation){
      if(validated(headers)&&data.version&&Array.isArray(data.files)){
        const entry={data,etag:headers.etag,expires:Date.now()+86400000};
        await persist(s=>{
          if(run!==generation)return;
          if(!start&&local?.data?.version!==data.version)s.clear();
          s.put(entry,key);
        });
      }else{
        await persist(s=>{if(run===generation)s.clear();});
        if(run===generation)syncEmpty();
      }
    }
    return data;
  }catch(error){
    if(run===generation&&[401,403,409].includes(error.response?.status)){
      await persist(s=>{if(run===generation)s.clear();});
      if(run===generation)syncEmpty();
    }
    throw error;
  }
}

export function registerGalleryCache() {
  if (process.env.NODE_ENV !== 'production' || !navigator.serviceWorker) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
