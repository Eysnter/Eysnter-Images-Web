import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const s=readFileSync('src/components/PhotoWall.vue','utf8');
const logic=s.slice(s.indexOf('let requestId = 0;'),s.indexOf('function refresh()'));
function deferred(){let resolve; const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function harness(api,galleryPage){
 const refs=Object.fromEntries(['loadError','ownerSession','collection','cloud','unset','loading'].map(k=>[k,{value:['collection','cloud'].includes(k)?[]:false}]));
 const emit=vi.fn();
 const create=new Function('api','galleryPage','emit','imageRecord','navigator','previewUrl',...Object.keys(refs),logic+';return {loadCloud};');
 const {loadCloud}=create(api,galleryPage,emit,f=>({...f,key:f.name}),{},()=>'',...Object.values(refs));
 return {...refs,loadCloud,emit};
}
describe('gallery owner authorization is independent of public launch',()=>{
 it('renders validated public first page without waiting for identity, then loads admin only after authorization',async()=>{
  const session=deferred(), admin=deferred();
  const api={get:vi.fn(path=>path.endsWith('sessionCheck')?session.promise:admin.promise)};
  const state=harness(api,async()=>({files:[{name:'public.png'}],totalCount:1,version:'one'}));
  await state.loadCloud();
  expect(state.cloud.value.map(x=>x.key)).toEqual(['public.png']);
  expect(state.ownerSession.value).toBe(false); expect(api.get).toHaveBeenCalledTimes(1);
  session.resolve({data:{valid:true,adminRequired:true,authType:'admin'}});
  await Promise.resolve(); await Promise.resolve();
  expect(api.get).toHaveBeenCalledWith('/api/manage/gallery'); expect(state.ownerSession.value).toBe(false);
  admin.resolve({data:{files:[{name:'private.png',favorite:true}]}});
  await Promise.resolve(); await Promise.resolve();
  expect(state.ownerSession.value).toBe(true);expect(state.collection.value.map(x=>x.key)).toEqual(['private.png']);
 });
 it('guest session never requests management data and old public rows clear on authorization/network failure',async()=>{
  const api={get:vi.fn(async()=>({data:{valid:true,adminRequired:true,authType:'user'}}))};
  let ok=true;const state=harness(api,async()=>{if(!ok)throw Error('offline');return {files:[{name:'public.png'}],totalCount:1,version:'one'}});
  await state.loadCloud(); expect(state.cloud.value.length).toBe(1); expect(api.get).toHaveBeenCalledTimes(1);
  ok=false;await state.loadCloud();expect(state.cloud.value).toEqual([]);expect(state.ownerSession.value).toBe(false);
 });
});
