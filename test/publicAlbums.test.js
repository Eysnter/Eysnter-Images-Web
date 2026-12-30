import {describe,it,expect,vi} from 'vitest';
import {albumRoute, albumPhoto, albumCover, usePublicAlbums, orderAlbumPhotos} from '@/components/publicAlbums';
const stamp='a'.repeat(32);
const file=(name)=>({name,metadata:{TimeStamp:1,GalleryRevision:stamp,Preview:{widths:[240,800],revision:stamp}}});
const album={id:'travel',title:'旅行',description:'路上的风景',count:2,cover:file('holiday/a.jpg')};
describe('public album browsing',()=>{
 it('preserves curated member order by default without changing source arrays',()=>{
  const photos=[{key:'first',time:20},{key:'second',time:30},{key:'third',time:10}];
  expect(orderAlbumPhotos(photos,'curated').map(p=>p.key)).toEqual(['first','second','third']);
  expect(orderAlbumPhotos(photos,'new').map(p=>p.key)).toEqual(['second','first','third']);
  expect(orderAlbumPhotos(photos,'old').map(p=>p.key)).toEqual(['third','first','second']);
  expect(photos.map(p=>p.key)).toEqual(['first','second','third']);
 });

 it('keeps all photos as the default and ignores album query outside home',()=>{
  expect(albumRoute({name:'home',query:{}})).toEqual({catalog:false,id:''});
  expect(albumRoute({name:'home',query:{albums:'1'}})).toEqual({catalog:true,id:''});
  expect(albumRoute({name:'home',query:{album:'travel'}})).toEqual({catalog:false,id:'travel'});
  expect(albumRoute({name:'favorites',query:{album:'travel'}})).toEqual({catalog:false,id:''});
 });
 it('requires revision tokens for album photos and cover, including encoded nested paths',()=>{
  expect(albumPhoto({name:'private.jpg',metadata:{}})).toBeNull();
  expect(albumPhoto(file('../a.jpg'))).toBeNull();
  expect(albumPhoto(file('a b/#图.jpg')).url).toContain('/file/a%20b/%23%E5%9B%BE.jpg');
  expect(albumCover({...album,cover:{name:'unversioned.jpg',metadata:{}}})).toBe('');
  expect(albumCover(album)).toContain('galleryWidth=800&v='+stamp);
  expect(albumCover({...album,cover:{...file('a.jpg'),metadata:{GalleryRevision:stamp}}})).toContain('galleryOriginal=1&v='+stamp);
 });
 it('loads album catalog and one bounded page at a time, merging only unique validated members',async()=>{
  const get=vi.fn(async(_path,{params})=>({data:params.id?{album,files:params.start===0?[file('a.jpg')]:[file('b.jpg')],totalCount:2}:{albums:[album]}}));
  const state=usePublicAlbums({get},1);
  await state.loadCatalog(); expect(state.albums.value).toHaveLength(1);
  await state.loadAlbum('travel'); expect(state.photos.value.map(x=>x.key)).toEqual(['a.jpg']); expect(state.hasMore.value).toBe(true);
  await state.loadMore(); expect(state.photos.value.map(x=>x.key)).toEqual(['a.jpg','b.jpg']);expect(state.hasMore.value).toBe(false);
  expect(get.mock.calls[2][1].params).toEqual({id:'travel',start:1,count:1});
 });
 it('discards stale results and never retains album photos after an unavailable album response',async()=>{
  let resolve;
  const get=vi.fn((_path,{params})=>params.id==='first'?new Promise(r=>resolve=r):Promise.resolve({data:{album:{...album,id:'second'},files:[file('second.jpg')],totalCount:1}}));
  const state=usePublicAlbums({get},1);
  const old=state.loadAlbum('first'); await state.loadAlbum('second');
  resolve({data:{album:{...album,id:'first'},files:[file('stale.jpg')],totalCount:1}});await old;
  expect(state.photos.value.map(x=>x.key)).toEqual(['second.jpg']);
  get.mockRejectedValueOnce(new Error('not public'));await state.loadAlbum('second');
  expect(state.photos.value).toEqual([]);expect(state.album.value).toBeNull();expect(state.error.value).toBe(true);
 });
 it('failed next-page authorization clears old photos and allows retry',async()=>{
  const get=vi.fn().mockResolvedValueOnce({data:{album,files:[file('a.jpg')],totalCount:2}}).mockRejectedValueOnce(new Error('revoked'));
  const state=usePublicAlbums({get},1);await state.loadAlbum('travel');await state.loadMore();
  expect(state.photos.value).toEqual([]);expect(state.error.value).toBe(true);expect(state.hasMore.value).toBe(false);
 });
});