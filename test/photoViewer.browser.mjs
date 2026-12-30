// Standalone real-Chromium fixture for the actual Vue SFC, without a live gallery or API.
// Usage: node test/photoViewer.browser.mjs (set PLAYWRIGHT_MODULE if playwright is not locally installed)
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {deflateSync} from 'node:zlib';
import {build} from 'esbuild';
import {parse,compileScript} from '@vue/compiler-sfc';
let playwright;
try{playwright=await import('playwright')}catch(error){if(!process.env.PLAYWRIGHT_MODULE)throw new Error('Install playwright or set PLAYWRIGHT_MODULE to its local module path.',{cause:error});playwright=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)}
const {chromium}=playwright;
const root=fileURLToPath(new URL('../',import.meta.url));
const artifacts=fileURLToPath(new URL('../.local/photo-viewer-audit/',import.meta.url));mkdirSync(artifacts,{recursive:true});
const styles=['photo-wall.css','collection.css','photo-viewer-detail.css'].map(f=>readFileSync(new URL('../src/components/'+f,import.meta.url),'utf8').replace(/^\s*@import[^;]+;/gm,'')).join('\n');
const sfcPlugin={name:'fixture-vue',setup(b){b.onLoad({filter:/\.vue$/},async(args)=>{const source=readFileSync(args.path,'utf8'),parsed=parse(source,{filename:args.path});if(parsed.errors.length)throw Error(JSON.stringify(parsed.errors));return {contents:compileScript(parsed.descriptor,{id:args.path,inlineTemplate:true}).content,loader:'js',resolveDir:dirname(args.path)}})}};
const bundle=await build({stdin:{resolveDir:root,loader:'js',contents:`
 import {createApp,h,ref,reactive} from 'vue';
 import PhotoViewer from './src/components/PhotoViewer.vue';
 import {translate} from './src/components/photoLocale.js';
 const fixture=JSON.parse(document.getElementById('fixture').textContent);
 const items=reactive(fixture.items),current=ref(items[0]),open=ref(true);
 createApp({setup(){return ()=>open.value?h(PhotoViewer,{item:current.value,items,note:{tags:[],rating:0,reaction:''},t:k=>translate(k,fixture.lang||0),admin:fixture.admin,shared:!fixture.admin,link:location.href,favorite:false,onOpen:p=>current.value=p,onClose:()=>open.value=false}):h('p',{id:'closed'},'viewer closed')}}).mount('#app');
`},bundle:true,write:false,platform:'browser',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"','__VUE_OPTIONS_API__':'true','__VUE_PROD_DEVTOOLS__':'false','__VUE_PROD_HYDRATION_MISMATCH_DETAILS__':'false'},plugins:[sfcPlugin],logLevel:'silent'});
const crc32=(buf)=>{let c=0xffffffff;for(const byte of buf){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
const chunk=(type,data)=>{const name=Buffer.from(type),header=Buffer.alloc(4),crc=Buffer.alloc(4);header.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([header,name,data,crc])};
function png(w,h,seed){const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
 const raw=Buffer.alloc(h*(w*3+1));let state=seed;for(let i=0;i<raw.length;i++){if(i%(w*3+1)===0)continue;state=(Math.imul(state,1664525)+1013904223)>>>0;raw[i]=state>>>24}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
const photoBytes=png(200,150,42),previewBytes=png(60,45,13),requests=[],closed=[],timers=new Set();
const makeStats=(revision)=>{const bins=Array(128).fill(0);bins[37]=20;bins[75]=30;return {status:'ready',histogram:{version:1,bins:128,red:bins,green:bins,blue:bins,luminance:bins,values:[55,25,15,20],tint:[88,102,120],kind:'normal',revision,samplePixels:50}}};
const counts=new Map();
function fixture(admin){const item=(id,preview=true)=>({id,url:'/file/'+id+'.png'+(admin?'?from=admin':''),name:id==='a'?'LongFileName'.repeat(10)+'.png':id+'.png',preview:preview?{widths:[240,800],revision:'r'+id}:undefined,galleryRevision:'r'+id,ratio:.75,size:'200 × 150',bytes:photoBytes.length,mp:'0.03 MP',params:['f/2.8','ISO 400'],exif:{Make:'Camera maker',Model:'Long camera name',FNumber:2.8,ISO:400,LensModel:'A very long lens name '+('unbrokenword'.repeat(16))}});return {admin,items:[item('a'),item('b'),item('c',false),item('d')]}}
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'),path=u.pathname;
 if(path==='/'){const f=fixture(u.searchParams.has('admin'));f.lang=u.searchParams.has('en')?1:0;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html class="${u.searchParams.has('dark')?'dark':''}"><head><style>html,body{margin:0;width:100%;height:100%;--card:#fff;--ink:#20232a;--stroke:#d0d4d8;--secondary:#555;--inset:#eee;--action:#2f928b;--on-action:white;--accent:#2f928b}html.dark{--card:#222;--ink:#eee}*{box-sizing:border-box}${styles}</style></head><body><div id="app"></div><script id="fixture" type="application/json">${JSON.stringify(f)}</script><script src="/bundle.js"></script></body></html>`);return}
 if(path==='/bundle.js'){res.setHeader('Content-Type','application/javascript');res.end(bundle.outputFiles[0].text);return}
 if(!/^\/file\/[abcd]\.png$/.test(path)){res.statusCode=404;res.end();return}
 const id=path[6];requests.push({id,type:u.searchParams.has('galleryStats')?'stats':u.searchParams.has('galleryWidth')?'preview':'original',from:u.searchParams.get('from'),query:u.search});
 if(u.searchParams.has('galleryStats')){
  if(id==='b'){res.statusCode=404;res.end();return}
  const n=counts.get(id)||0;counts.set(id,n+1);
  res.setHeader('Content-Type','application/json');
  if(id==='c'&&n===0){res.statusCode=202;res.end(JSON.stringify({status:'pending'}));return}
  res.end(JSON.stringify(makeStats(u.searchParams.get('v')||'legacy-c')));return
 }
 if(u.searchParams.has('galleryWidth')){res.setHeader('Content-Type','image/png');res.end(previewBytes);return}
 if(id==="d"&&u.searchParams.get("galleryOriginal")==="1"){res.statusCode=409;res.end();return}
 res.setHeader('Content-Type','image/png');if(id==='a')res.setHeader('Content-Length',photoBytes.length);
 let pos=0;const step=Math.ceil(photoBytes.length/8);
 const send=()=>{if(res.destroyed)return;const end=Math.min(photoBytes.length,pos+step);res.write(photoBytes.subarray(pos,end));pos=end;if(pos===photoBytes.length){res.end();return}const timer=setTimeout(()=>{timers.delete(timer);send()},350);timers.add(timer)};
 res.on('close',()=>{if(pos<photoBytes.length)closed.push(id)});send()
});
server.listen(0,'127.0.0.1');await once(server,'listening');const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']});
let checks=0;const expect=(v,msg)=>{assert.ok(v,msg);checks++};
async function verifyCompactToast(page,tag,infoOpen=false){
 const state=await page.evaluate(()=>{const get=selector=>{const e=document.querySelector(selector);if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};return {toast:get('.g-original-progress'),stage:get('.stage'),film:get('.g-film'),info:get('.g-photo-info'),controls:['.g-react','.g-close','.g-share','.g-favorite','.stage .mobile-info'].map(get).filter(Boolean),spinner:get('.g-original-spinner')}});
 const {toast,stage,film,info,controls,spinner}=state;
 expect(!!toast&&toast.width<=224&&stage.right-toast.right>=0&&stage.right-toast.right<=20,tag+' compact at stage lower-right');
 expect(toast.bottom<=film.top&&toast.top>=stage.top,tag+' stays above film and inside stage');
 const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
 expect(controls.every(c=>!overlaps(c,toast)),tag+' no controls overlap');
 if(info)expect(!overlaps(info,toast),tag+' not hidden by info panel');
 expect(!!spinner&&spinner.width>8&&spinner.height>8,tag+' real loading spinner');
}
try{
 const page=await browser.newPage({viewport:{width:1440,height:950},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.locator('.g-view[open]').waitFor();
 await page.getByText('服务端预计算',{exact:true}).first().waitFor();
 expect(await page.locator('.g-original-progress').isVisible(),'server tone arrives before original');
 expect(await page.locator('.g-placeholder').isVisible(),'preview visible while original streams');
 await page.waitForFunction(()=>{const p=document.querySelector('.g-original-progress progress');return p&&p.hasAttribute('value')&&Number(p.value)>0&&Number(p.value)<100});
 expect(await page.locator('.g-original-progress strong').textContent().then(s=>/^\d+%$/.test(s)),'known content length gives real percent');
 expect(requests.filter(q=>q.id==='a'&&q.type==='original').length===1,'exactly one current original request');expect(requests.find(q=>q.id==='a'&&q.type==='original').query.includes('galleryOriginal=1')&&requests.find(q=>q.id==='a'&&q.type==='original').query.includes('v=ra'),'public viewer original uses revision gate');
 await verifyCompactToast(page,'desktop');
 await page.screenshot({path:artifacts+'desktop-real-progress.png'});
 expect(requests.filter(q=>q.type==='original'&&q.id!=='a').length===0,'inactive film does not request originals');
 expect(await page.locator('.g-info-section').count()===6,'five info groups plus local notes');
 expect(await page.locator('.g-params-detailed i').count()===2,'missing focal/shutter parameters not fabricated');
 expect(await page.locator('.g-params-detailed i').first().textContent().then(s=>s.includes('f/2.8')),'aperture correct despite absent focal length');
 await page.locator('.g-next').click();
 await page.getByText('预览图估算',{exact:true}).first().waitFor();
 expect(await page.locator('.g-original-progress progress').getAttribute('value')===null,'unknown length indeterminate');
 expect(await page.getByText('总量未知',{exact:false}).isVisible(),'unknown total stated');
 await page.getByRole('button',{name:'取消加载'}).click();await page.getByText('原图加载已取消',{exact:true}).waitFor();
 expect(await page.locator('.g-placeholder').isVisible(),'cancel retains preview');
 expect(await page.locator('.g-info-header small').textContent()==='b.png','cancel does not navigate');
 await page.screenshot({path:artifacts+'desktop-cancelled-preview.png'});
 await page.waitForTimeout(400);expect(closed.includes('b'),'cancel aborts server transfer');
 await page.getByRole('button',{name:'重试原图'}).click();await page.locator('.g-original-progress progress').waitFor();
 expect(await page.locator('.g-info-header small').textContent()==='b.png','retry does not navigate');
 await page.locator('.g-prev').click();await page.getByText('服务端预计算',{exact:true}).first().waitFor({timeout:3000});
 expect(await page.locator('.g-info-header small').textContent().then(s=>s.includes('LongFileName')),'obsolete tasks cannot change selected photo');
 await page.locator('.g-original-progress').waitFor({state:'detached',timeout:10000});
 expect(await page.locator('img[data-photo-key="/file/a.png"]').first().getAttribute('src').then(s=>s.startsWith('blob:')),'loaded original is a single downloaded blob');
 expect(await page.locator('.g-photo-info').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'no horizontal overflow with long values');
 await page.screenshot({path:artifacts+'desktop-loaded-info.png'});
  await page.locator('.g-film button').last().click();
 await page.getByText('照片已不再公开或版本已更新',{exact:true}).waitFor();
 expect(await page.locator('.g-placeholder').count()===0,'stale publication clears retained preview');
 expect(requests.some(q=>q.id==='d'&&q.type==='original'&&q.query.includes('galleryOriginal=1'))&&!requests.some(q=>q.id==='d'&&q.type==='original'&&!q.query.includes('galleryOriginal=1')),'stale gate never falls back to direct original');
 expect(await page.getByRole('button',{name:'重试原图'}).count()===0,'stale photo does not offer misleading retry');
 expect(errors.length===0,'no JS errors '+errors.join(','));
 await page.close();
 for(const width of [320,390]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});await p.goto(url+'?dark=1&admin=1');await p.locator('.g-view[open]').waitFor();
  await p.locator('.g-original-progress').waitFor();await verifyCompactToast(p,'mobile '+width);await p.screenshot({path:artifacts+'mobile-'+width+'-progress.png'});
  await p.locator('.stage .mobile-info').click();await p.locator('.g-photo-info.visible').waitFor();
  await verifyCompactToast(p,'mobile sheet '+width,true);
  expect(await p.locator('.g-photo-info').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'mobile info stays inside viewport '+width);
 await p.getByText('服务端预计算',{exact:true}).first().waitFor();await p.locator('.g-placeholder').waitFor({state:'visible'});await p.screenshot({path:artifacts+'mobile-'+width+'-info.png'});
  expect(requests.some(x=>x.id==='a'&&x.type==='stats'&&x.from==='admin'),'admin request retains context');expect(requests.some(x=>x.id==='a'&&x.type==='original'&&x.from==='admin'&&!x.query.includes('galleryOriginal')),'admin retains normal original URL');
  await p.keyboard.press('Escape');expect(await p.locator('.g-photo-info').isVisible()===false,'Escape closes mobile panel');
  await p.keyboard.press('ArrowRight');await p.locator('img[data-photo-key="/file/b.png?from=admin"]').first().waitFor();await p.keyboard.press('ArrowRight');
  await p.locator('.g-frame-empty').waitFor();expect(await p.getByText('暂无预览图',{exact:true}).isVisible(),'missing preview is honest placeholder');
  await p.locator('.stage .mobile-info').click();await p.getByText('服务端预计算',{exact:true}).first().waitFor({timeout:10000});
  expect(await p.locator('.g-photo-info .g-hist').isVisible(),'pending backend stats resolves independently');
  await p.close()
 }
 const en=await browser.newPage({viewport:{width:320,height:850},reducedMotion:'reduce'});await en.goto(url+'?dark=1&en=1');await en.locator('.g-original-progress').waitFor();await en.keyboard.press('ArrowRight');await en.getByText('Total unknown',{exact:false}).waitFor();await verifyCompactToast(en,'English unknown total');
 const noOverflow=await en.locator('.g-original-progress').evaluate(e=>e.scrollWidth<=e.clientWidth+1);expect(noOverflow,'long English unknown-total and cancel label fit compact toast');
 await en.screenshot({path:artifacts+'mobile-320-unknown-progress.png'});
 await en.getByRole('button',{name:'Cancel loading'}).click();expect(await en.getByRole('button',{name:'Retry original'}).isVisible(),'English cancel exposes accessible retry');expect(await en.locator('.g-original-spinner').count()===0,'spinner disappears when canceled');await en.close();
 console.log('Actual Vue viewer browser: '+checks+' assertions passed');
}finally{await browser.close();for(const timer of timers)clearTimeout(timer);server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve))}
