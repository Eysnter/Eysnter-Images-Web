import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const SW=readFileSync('public/sw.js','utf8');
function worker(quota=100, fetcher, blocked=false){
 const handlers={},cachesByName=new Map(),origin='https://gallery.test';
 let now=Date.now();const clock={now:()=>now};
 const key=r=>typeof r==='string'?r:r.url;
 const caches={open:async name=>{
  if(blocked)throw Error("CacheStorage unavailable");
  if(!cachesByName.has(name)){
   const entries=new Map();
   cachesByName.set(name,{keys:async()=>[...entries.keys()].map(url=>({url})),match:async req=>entries.get(key(req))?.clone(),put:async(req,res)=>{entries.set(key(req),res.clone());},delete:async req=>entries.delete(key(req))});
  }return cachesByName.get(name);
 },keys:async()=>[...cachesByName.keys()],delete:async name=>cachesByName.delete(name)};
 const self={location:{origin},addEventListener:(type,fn)=>handlers[type]=fn,clients:{claim:async()=>{}}};
 const makeResponse=(body='0123456789ab',status=200,headers={})=>{
  const r=new Response(status===304?null:body,{status,headers:{'content-type':'image/webp','x-gallery-cache':'validate','cache-control':'public,no-cache',etag:'"fixture"',...headers}});
  Object.defineProperty(r,'type',{value:'basic'});return r;
 };
 const network=vi.fn(fetcher||(()=>Promise.resolve(makeResponse())));
 runInContext(SW,createContext({self,caches,URL,Headers,Response,fetch:network,navigator:{storage:{estimate:async()=>({quota})}},Date:clock,Set,Map,Promise}));
 const url=n=>origin+'/file/'+n+'.jpg?galleryWidth=240&v='+'a'.repeat(32);
 const request=async n=>{
  let result;const waits=[];
  handlers.fetch({request:{method:'GET',destination:'image',url:url(n),headers:new Headers(),referrer:origin},respondWith:p=>result=p,waitUntil:p=>waits.push(p)});
  const response=await result;await Promise.all(waits);return response;
 };
 const sync=async urls=>{const waits=[];handlers.message({data:{type:'gallery-sync',urls},waitUntil:p=>waits.push(p)});await Promise.all(waits)};
 const images=async()=>{const cache=await caches.open('eysnter-gallery-images-v2');return (await cache.keys()).map(x=>x.url)};
 const allImages=async()=>{const result=[];for(const name of await caches.keys())if(name.includes('images'))result.push(...(await (await caches.open(name)).keys()).map(x=>x.url));return result;};
 return {request,sync,url,images,allImages,network,makeResponse,advance:ms=>now+=ms};
}

describe('gallery service worker cache safety',()=>{
 it('keeps anonymous network revalidation even when CacheStorage is unavailable',async()=>{
  const w=worker(10000,undefined,true);await w.request(1);
  expect(w.network.mock.calls[0][0]).toBe(w.url(1));
  expect(w.network.mock.calls[0][1]).toMatchObject({credentials:'omit',cache:'no-store',mode:'same-origin'});
 });
 it('enforces byte quota even if no gallery-sync follows image loading',async()=>{
  const w=worker();await w.request(1);await w.request(2);await w.request(3);
  expect(await w.allImages()).toEqual([w.url(3)]);
 });
 it('expires old thumbnails after 30 days and does not send their validator',async()=>{
  const w=worker(10000);await w.request(1);w.advance(31*86400000);await w.request(2);
  expect(await w.allImages()).toEqual([w.url(2)]);await w.request(1);
  expect(w.network.mock.calls.at(-1)[1].headers.get('If-None-Match')).toBeNull();
 });
 it('never resurrects a hidden image from an in-flight save after a new gallery-sync',async()=>{
  let release;const w=worker(10000,()=>new Promise(resolve=>release=resolve));
  const pending=w.request(1);await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
  await w.sync([]);release(w.makeResponse());await pending;
  expect(await w.allImages()).toEqual([]);
 });
 it('requires server revalidation, deletes denied cache and never serves a stale offline image',async()=>{
  const w=worker(10000);await w.request(1);expect(await w.allImages()).toEqual([w.url(1)]);
  w.network.mockResolvedValueOnce(w.makeResponse(null,304));expect((await w.request(1)).status).toBe(200);
  w.network.mockResolvedValueOnce(w.makeResponse(null,304,{'x-gallery-cache':'invalid'}));
  expect((await w.request(1)).status).toBe(200);expect(w.network.mock.calls.at(-1)[1].headers.get('If-None-Match')).toBeNull();
  w.network.mockRejectedValueOnce(new Error('offline'));await expect(w.request(1)).rejects.toThrow('offline');
  w.network.mockResolvedValueOnce(w.makeResponse('denied',403,{'cache-control':'private,no-store'}));expect((await w.request(1)).status).toBe(403);expect(await w.allImages()).toEqual([]);
 });
});

const source=readFileSync('src/components/galleryCache.js','utf8').replace("import api from '@/utils/axios';",'').replace(/export /g,'');
function pages({block=false}={}){
 const values=new Map();let opens=0;
 const db={close(){},transaction(){
  const tx={objectStore:()=>({get(key){const req={result:values.get(key)};queueMicrotask(()=>req.onsuccess?.());return req;},put(value,key){values.set(key,value);return {result:key};},clear(){values.clear();return {};},delete(key){values.delete(key);return {};}})};
  setTimeout(()=>tx.oncomplete?.(),0);return tx;
 }};
 const indexedDB={open(){const req={result:db};opens++;queueMicrotask(()=>block&&opens===1?req.onblocked?.():req.onsuccess?.());return req}};
 const api={get:vi.fn()};
 const context=createContext({api,indexedDB,Date,Promise,setTimeout,clearTimeout,Array,Error});runInContext(source,context);
 const galleryPage=runInContext('galleryPage',context);
 const response=(version='v1',status=200)=>({status,data:{version,files:[{name:version}]},headers:{'x-gallery-cache':'validate','cache-control':'public,no-cache',etag:'"'+version+'"'}});
 return {values,api,galleryPage,response,opens:()=>opens};
}

describe('public gallery IndexedDB cache safety',()=>{
 it('recovers an IndexedDB connection after a blocked open',async()=>{
  const p=pages({block:true});p.api.get.mockResolvedValue(p.response());
  await p.galleryPage(0);await p.galleryPage(0);await p.galleryPage(0);
  expect(p.opens()).toBeGreaterThan(1);expect(p.api.get.mock.calls.at(-1)[1].headers['If-None-Match']).toBe('"v1"');
 });
 it('invalid 304 validation headers are retried without a cached validator',async()=>{
  const p=pages();p.api.get.mockResolvedValueOnce(p.response());await p.galleryPage(0);
  await vi.waitFor(()=>expect(p.values.size).toBeGreaterThan(0));
  p.api.get.mockResolvedValueOnce({status:304,headers:{}}).mockResolvedValueOnce(p.response('v2'));
  expect((await p.galleryPage(0)).version).toBe('v2');expect(p.api.get.mock.calls.at(-1)[1].headers).toEqual({});
 });
 it('deletes persistent public snapshots on an authoritative denial',async()=>{
  const p=pages();p.api.get.mockResolvedValueOnce(p.response());await p.galleryPage(0);
  await vi.waitFor(()=>expect(p.values.size).toBeGreaterThan(0));
  p.api.get.mockRejectedValueOnce({response:{status:403}});await expect(p.galleryPage(0)).rejects.toMatchObject({response:{status:403}});
  expect(p.values.size).toBe(0);
 });
 it('a superseded page response cannot restore the old persisted revision',async()=>{
  const p=pages();let release;p.api.get.mockImplementationOnce(()=>new Promise(resolve=>release=resolve));
  const older=p.galleryPage(0);await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
  p.api.get.mockResolvedValueOnce(p.response('v2'));await p.galleryPage(0);release(p.response('v1'));await older;await new Promise(resolve=>setTimeout(resolve,20));
  await vi.waitFor(()=>expect(p.values.get('public:100:0')?.data.version).toBe('v2'));
 });
});
