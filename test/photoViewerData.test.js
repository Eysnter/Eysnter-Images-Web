import {describe,it,expect,vi} from 'vitest';
import {translate} from '@/components/photoLocale';
import {choosePhotoPreview,readOriginalImage,photoStatsUrl,photoOriginalUrl,normalizeHistogram,originalPercent,OriginalHTTPError} from '@/components/photoViewerData';
describe('photo viewer real original transfer and preview separation',()=>{
 it('uses readable shooting parameter labels across all six gallery languages',()=>{
  expect(['Av','Tv','ISO','EV','35mm','Software'].map(k=>translate(k,0))).toEqual(['光圈','快门速度','感光度','曝光补偿','等效焦距','处理软件']);
  for(const key of ['Av','Tv','EV','35mm','Software'])for(let lang=0;lang<6;lang++)expect(translate(key,lang)).not.toBe(key);
 });
 it('uses only real content-length and received bytes; compressed or missing totals stay indeterminate',async()=>{
  for(const [headers,total] of [[{'content-length':'4'},4],[{},null],[{'content-length':'4','content-encoding':'gzip'},null]]){
   const events=[];
   const fetcher=vi.fn(async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array([1,2]));c.enqueue(new Uint8Array([3,4]));c.close()}}),{headers:{'content-type':'image/png',...headers}}));
   const blob=await readOriginalImage('/file/a.png',{fetcher,onProgress:p=>events.push(p)});
   expect(blob.size).toBe(4);expect(fetcher).toHaveBeenCalledOnce();
   expect(events[0]).toEqual({received:0,total});expect(events.at(-1)).toEqual({received:4,total});
   expect(originalPercent(events[1])).toBe(total?50:null);
  }
 });
 it('does not fake 100 or a wrong percentage if length is inconsistent',async()=>{
  const events=[];
  await readOriginalImage('/file/a.png',{fetcher:async()=>new Response(new Uint8Array([1,2,3,4]),{headers:{'content-type':'image/png','content-length':'2'}}),onProgress:p=>events.push(p)});
  expect(events.at(-1)).toEqual({received:4,total:null});
  expect(originalPercent({received:3,total:2})).toBeNull();
  expect(originalPercent({received:4,total:4})).toBe(100);
 });
 it('never substitutes original for an absent preview or uses cross-photo thumbnail',()=>{
  const origin='https://gallery.invalid';
  expect(choosePhotoPreview({url:'/file/a.png'},'/file/a.png',320,origin)).toBe('');
  expect(choosePhotoPreview({loadedPreview:origin+'/file/a.png'},'/file/a.png',320,origin)).toBe('');
  expect(choosePhotoPreview({loadedPreview:origin+'/file/b.png?galleryWidth=240',preview:{widths:[240,800],revision:'rev'}},'/file/a.png',320,origin)).toBe('/file/a.png?galleryWidth=800&v=rev');
  expect(choosePhotoPreview({loadedPreview:origin+'/file/a.png?galleryWidth=240'},'/file/a.png',320,origin)).toBe(origin+'/file/a.png?galleryWidth=240');
  expect(choosePhotoPreview({loadedPreview:origin+'/file/a.png?galleryWidth=240'},'/file/a.png?from=admin',320,origin)).toBe('');
 });
 it('only requests protected histogram for actual same-origin file, with explicit admin context',()=>{
  expect(photoStatsUrl('/api/file/a%20b.png?from=admin','r1',true,'https://gallery.invalid')).toBe('/api/file/a%20b.png?from=admin&galleryStats=1&v=r1');
  expect(photoStatsUrl('https://other.invalid/file/a.png','r1',true,'https://gallery.invalid')).toBe('');
  expect(photoStatsUrl('/assets/demo.png','r1',false,'https://gallery.invalid')).toBe('');
 });
 it('revision gate applies only to explicit public viewer original and preserves private/admin/shared-link semantics',async()=>{
  const origin='https://gallery.invalid';
  expect(photoOriginalUrl('/file/a.png','v1',true,false,origin)).toBe('/file/a.png?galleryOriginal=1&v=v1');
  expect(photoOriginalUrl('/file/a.png','',true,false,origin)).toBe('/file/a.png');
  expect(photoOriginalUrl('/file/a.png?from=admin','v1',true,true,origin)).toBe('/file/a.png?from=admin');
  expect(photoOriginalUrl('/file/a.png','v1',false,false,origin)).toBe('/file/a.png');
  expect(photoOriginalUrl('https://outside.invalid/file/a.png','v1',true,false,origin)).toBe('https://outside.invalid/file/a.png');
  await expect(readOriginalImage('/file/a.png?galleryOriginal=1',{fetcher:async()=>new Response(null,{status:409})})).rejects.toBeInstanceOf(OriginalHTTPError);
 });
 it('validates precomputed count arrays, metrics and revision before SVG generation',()=>{
  const bins=Array(128).fill(0);bins[30]=8;
  const histogram={version:1,bins:128,red:bins,green:bins,blue:bins,luminance:bins,values:[20,30,40,50],tint:[11,22,33],kind:'low',samplePixels:8,revision:'r1'};
  const result=normalizeHistogram({status:'ready',histogram},'r1');
  expect(result).toMatchObject({values:[20,30,40,50],tint:'rgb(11 22 33)',kind:'low'});
  expect(result.channels[0]).toContain('M30.5 100V0.00');
  expect(normalizeHistogram({status:'ready',histogram},'r2')).toBeNull();
  expect(normalizeHistogram({status:'ready',histogram:{...histogram,red:['<script>']}},'r1')).toBeNull();
  expect(normalizeHistogram({status:'pending'},'r1')).toBeNull();
 });
});
