import { computed, reactive, ref } from 'vue';
import { source, identity } from './galleryData';
import { applyManifest, galleryOriginalUrl, previewUrl } from './gallerySources';

export function albumRoute(route) {
  const id = route.name === 'home' && typeof route.query.album === 'string' ? route.query.album : '';
  return { id, catalog: route.name === 'home' && !id && route.query.albums === '1' };
}

// Album membership is public only as long as the server confirms each image revision.
// Do not share the galleryData record memo: the authenticated owner response can lack
// a GalleryRevision for a record with the same URL.
export function albumPhoto(file) {
  const name = file?.name, metadata = file?.metadata;
  const revision = metadata?.GalleryRevision;
  if (typeof name !== 'string' || !name || name.split('/').some(part => !part || part === '.' || part === '..') ||
      typeof revision !== 'string' || !revision) return null;
  const url = location.origin + '/file/' + name.split('/').map(encodeURIComponent).join('/');
  const p = reactive({key:name,name:name.split('/').pop(),url,id:identity(url),time:Number(metadata.TimeStamp)||0,exif:{},params:[]});
  applyManifest(p, {...metadata,Preview:metadata.Preview ? {...metadata.Preview,revision} : undefined});
  return p;
}

export function albumCover(album) {
  const p = albumPhoto(album?.cover);
  if (!p) return '';
  const url = source(p.url);
  const preview = previewUrl(url,p.preview,400,1);
  return preview === url ? galleryOriginalUrl(url,p.galleryRevision) : preview;
}

export function orderAlbumPhotos(photos,order='curated'){
  const result=[...photos];
  if(order==='old'||order==='new')result.sort((a,b)=>((a.time||0)-(b.time||0))*(order==='old'?1:-1));
  return result;
}

export function usePublicAlbums(api,pageSize=100) {
  const albums=ref([]), album=ref(null), photos=ref([]), loading=ref(false), error=ref(false);
  const total=ref(0), offset=ref(0);
  const hasMore=computed(()=>!!album.value && offset.value<total.value);
  let controller, generation=0, currentId='';
  function clear(){
    controller?.abort(); generation++;
    albums.value=[];album.value=null;photos.value=[];total.value=0;offset.value=0;error.value=false;loading.value=false;
    currentId='';
  }
  function begin(){
    controller?.abort(); controller=new AbortController();
    loading.value=true;error.value=false;
    return {id:++generation,signal:controller.signal};
  }
  function failed(id){
    if(id!==generation)return;
    album.value=null;photos.value=[];total.value=0;offset.value=0;albums.value=[];error.value=true;
  }
  async function loadCatalog(){
    clear();
    const {id,signal}=begin();
    try{
      const {data}=await api.get('/api/public/albums',{params:{},signal,timeout:12000});
      if(id!==generation)return;
      if(!Array.isArray(data?.albums))throw Error('Invalid album catalog');
      albums.value=data.albums.filter(a=>typeof a?.id==='string'&&typeof a.title==='string');
    }catch{failed(id)}
    finally{if(id===generation)loading.value=false;}
  }
  async function requestPage(albumId,start){
    const {id,signal}=begin();
    try{
      const {data}=await api.get('/api/public/albums',{params:{id:albumId,start,count:pageSize},signal,timeout:12000});
      if(id!==generation)return;
      if(data?.album?.id!==albumId || !Array.isArray(data.files) || !Number.isSafeInteger(data.totalCount) ||
        data.totalCount<0 || (start<data.totalCount&&!data.files.length))throw Error('Invalid album page');
      album.value=data.album;
      const members=data.files.map(albumPhoto).filter(Boolean);
      photos.value=[...new Map([...photos.value,...members].map(p=>[p.key,p])).values()];
      offset.value=start+data.files.length;
      total.value=data.totalCount;
    }catch{failed(id)}
    finally{if(id===generation)loading.value=false;}
  }
  async function loadAlbum(id){
    clear();currentId=id;
    if(id)await requestPage(id,0);
  }
  async function loadMore(){
    if(!loading.value&&hasMore.value&&currentId)await requestPage(currentId,offset.value);
  }
  return {albums,album,photos,total,loading,error,hasMore,clear,loadCatalog,loadAlbum,loadMore};
}
