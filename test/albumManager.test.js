import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, nextTick } from 'vue';
import AlbumManager from '@/components/config/AlbumManager.vue';
import api from '@/utils/axios';

vi.mock('@/utils/axios',()=>({ default:{ get:vi.fn(), post:vi.fn() } }));
vi.mock('@/components/config/GalleryImagePicker.vue',()=>({ default:{render:()=>null} }));
vi.mock('element-plus',()=>({ElMessage:{success:vi.fn(),error:vi.fn()}}));

const initial = {id:'album1',title:'旅行',description:'照片记录',public:false,items:[{name:'a/one.jpg',stamp:'1'},{name:'b/two.jpg',stamp:'2'}],cover:'a/one.jpg'};
let apps;
async function mount() {
  // Real compiled SFC composition logic; stub render since the test plugin intentionally
  // compiles scripts only. The production candidate compiles the original template.
  const app=createApp({...AlbumManager, render:()=>null});
  const host=document.createElement('div');document.body.append(host);
  app.mount(host); apps.push({app,host});
  await nextTick();await nextTick();
  return app._instance.setupState;
}
beforeEach(()=>{apps=[];api.get.mockReset();api.post.mockReset();api.get.mockResolvedValue({data:{albums:[structuredClone(initial)]}})});
afterEach(()=>{for(const {app,host} of apps){app.unmount();host.remove()}});
describe('album manager controller',()=>{
  it('loads albums and makes a private draft with cross-folder names and ordering',async()=>{
    const vm=await mount();
    expect(vm.albums[0].id).toBe(initial.id);
    vm.startEdit();
    expect(vm.draft.public).toBe(false);
    vm.draft.title='新相册';
    vm.updateNames(['a/one.jpg','b/two.jpg']);
    expect(vm.hasUnsavedChanges).toBe(true);
    vm.moveName(1,-1);
    expect(vm.draft.items).toEqual(['b/two.jpg','a/one.jpg']);
    expect(vm.draft.cover).toBe('a/one.jpg');
    api.post.mockResolvedValue({data:{album:{...initial,id:'album2',title:'新相册'}}});
    await vm.saveAlbum();
    expect(api.post).toHaveBeenCalledWith('/api/manage/albums',{action:'save', title:'新相册',description:'',public:false,items:['b/two.jpg','a/one.jpg'],cover:'a/one.jpg'});
    expect(vm.draft).toBe(null);
    expect(vm.albums.map(a=>a.id)).toEqual(['album2','album1']);
  });
  it('retains draft and privacy/member changes when server rejects a save',async()=>{
    const vm=await mount();vm.startEdit(vm.albums[0]);vm.draft.public=true;
    vm.updateNames(['c/three.jpg']);
    api.post.mockRejectedValue({response:{data:{error:'文件已变更'}}});
    await vm.saveAlbum();
    expect(vm.draft.items).toEqual(['c/three.jpg']);
    expect(vm.draft.cover).toBe('c/three.jpg');
    expect(vm.editError).toBe('文件已变更');
    expect(vm.hasUnsavedChanges).toBe(true);
    expect(vm.saving).toBe(false);
    expect(vm.albums[0].public).toBe(false);
  });
  it('does not discard dirty edits or delete metadata without confirmation',async()=>{
    const vm=await mount();vm.startEdit(vm.albums[0]);vm.draft.title='新标题';
    const confirm=vi.fn().mockReturnValue(false);vi.stubGlobal('confirm',confirm);
    vm.discardEdit();expect(vm.draft.title).toBe('新标题');
    confirm.mockReturnValue(true);vm.discardEdit();expect(vm.draft).toBe(null);
    confirm.mockReturnValue(false);await vm.deleteAlbum(vm.albums[0]);expect(api.post).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    api.post.mockResolvedValue({data:{deleted:true}});
    await vm.deleteAlbum(vm.albums[0]);
    expect(api.post).toHaveBeenCalledWith('/api/manage/albums',{action:'delete',id:'album1'});
    expect(vm.albums).toEqual([]);
  });
});
