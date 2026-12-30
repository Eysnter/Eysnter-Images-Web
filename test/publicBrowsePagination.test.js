import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/components/browse/TransformMedia.vue',()=>({default:{}}));
vi.mock('@/components/ToggleDark.vue',()=>({default:{}}));
vi.mock('@/utils/mediaManager',()=>({hardStopAll:vi.fn(),installGlobalMediaGuards:vi.fn()}));
const get=vi.fn();
import PublicBrowse from '@/views/PublicBrowse.vue';
const response=(data)=>({data});
const make=()=>{const context={...PublicBrowse.data(),...PublicBrowse.methods,$t:key=>key,$router:{push:vi.fn()},assignToColumn:vi.fn(),requestPublicList:get};Object.defineProperty(context,'mediaFiles',{get:()=>context.files.filter(f=>!f.isFolder)});return context};
const file=(name)=>({name,metadata:{FileType:'image/png'}});
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve}};
beforeEach(()=>get.mockReset());
describe('public browse pagination and encoded routes',()=>{
 it('retains a true zero total with folder-only contents, and never loads another page',async()=>{const x=make();get.mockResolvedValue(response({directories:['public-dir'],files:[],totalCount:0}));await x.loadFiles();expect(x.totalCount).toBe(0);expect(x.hasMore).toBe(false);await x.loadMore();expect(get).toHaveBeenCalledTimes(1);expect(x.files[0].isFolder).toBe(true)});
 it('counts a mixed page by file only, uses the actual next offset and stops an empty page',async()=>{const x=make();get.mockResolvedValueOnce(response({directories:['public-dir'],files:[file('a.png')],totalCount:9})).mockResolvedValueOnce(response({files:[],totalCount:9}));await x.loadFiles();expect(x.hasMore).toBe(true);await x.loadMore();expect(new URL(get.mock.calls[1][0],'https://fixture.test').searchParams.get('start')).toBe('1');expect(x.hasMore).toBe(false);expect(x.totalCount).toBe(1);await x.loadMore();expect(get).toHaveBeenCalledTimes(2)});
 it('ignores a stale search or directory response that arrives after a new request',async()=>{const x=make();const old=defer();get.mockReturnValueOnce(old.promise).mockResolvedValueOnce(response({files:[file('new.png')],totalCount:1}));const one=x.loadFiles();x.currentPath='new';await x.loadFiles();old.resolve(response({files:[file('old.png')],totalCount:20}));await one;expect(x.mediaFiles.map(f=>f.name)).toEqual(['new.png']);expect(x.totalCount).toBe(1);expect(x.loading).toBe(false)});
 it('network failures stop automatic paging but are explicitly retryable',async()=>{const x=make();get.mockResolvedValueOnce(response({files:[file('a.png')],totalCount:2})).mockRejectedValueOnce(Error('fixture timeout')).mockResolvedValueOnce(response({files:[file('b.png')],totalCount:2}));await x.loadFiles();await x.loadMore();expect(x.hasMore).toBe(false);expect(x.loadMoreError).toBe(true);await x.loadMore();expect(get).toHaveBeenCalledTimes(2);await x.retryLoadMore();expect(x.mediaFiles.map(f=>f.name)).toEqual(['a.png','b.png']);expect(x.hasMore).toBe(false);expect(x.loadMoreError).toBe(false)});
 it('encodes literal percent and fragment characters per path segment for folders and links',()=>{const x=make();x.rootDir='album #1';x.pathParts=['100%','资料?'];x.enterFolder('album #1/100%/资料?/');x.goToRoot();x.goToPath(1);expect(x.$router.push.mock.calls.map(([url])=>url)).toEqual(['/browse/album%20%231/100%25/%E8%B5%84%E6%96%99%3F','/browse/album%20%231','/browse/album%20%231/100%25/%E8%B5%84%E6%96%99%3F']);expect(new URL(x.getFileUrl('album #1/100%?photo.png')).pathname).toBe('/file/album%20%231/100%25%3Fphoto.png')});
});
