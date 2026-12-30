import { describe, expect, it } from 'vitest';
import { makeAlbumDraft, setAlbumNames, albumPayload, albumDraftKey, ALBUM_LIMIT } from '@/utils/albumDraft';

describe('album drafts', () => {
  it('defaults a new album to private with no files', () => {
    expect(makeAlbumDraft()).toEqual({id:'', title:'',description:'',public:false,items:[],cover:''});
  });
  it('copies existing names and chooses a valid cover', () => {
    const original={ id:'abc', title:'Trip', description:'2026',public:true,items:[{name:'one/a.png',stamp:'1'},{name:'two/b.jpg',stamp:'2'}],cover:'two/b.jpg' };
    const draft=makeAlbumDraft(original);
    expect(draft).toEqual({id:'abc', title:'Trip',description:'2026',public:true,items:['one/a.png','two/b.jpg'],cover:'two/b.jpg'});
    setAlbumNames(draft,['three/c.jpg','one/a.png','three/c.jpg']);
    expect(draft.items).toEqual(['three/c.jpg','one/a.png']);
    expect(draft.cover).toBe('three/c.jpg');
    expect(original.items).toHaveLength(2);
  });
  it('preserves a chosen cover across paging and order changes; empties missing covers', () => {
    const draft=makeAlbumDraft({items:[{name:'a'},{name:'b'}],cover:'b'});
    setAlbumNames(draft,['c','b','a']);
    expect(draft.cover).toBe('b');
    setAlbumNames(draft,[]);
    expect(draft.cover).toBe('');
  });
  it('validates names and serializes a virtual album (no original mutation)', () => {
    const draft=makeAlbumDraft(); draft.title='   ';
    expect(()=>albumPayload(draft)).toThrow();
    draft.title='  海边  ';draft.description=' notes ';setAlbumNames(draft,['a/one.jpg']);
    expect(albumPayload(draft)).toEqual({action:'save', title:'海边',description:'notes',public:false,items:['a/one.jpg'],cover:'a/one.jpg'});
    draft.id='id'; expect(albumPayload(draft).id).toBe('id');
    draft.items=Array.from({length:ALBUM_LIMIT+1},(_,i)=>'a/'+i);
    expect(()=>albumPayload(draft)).toThrow();
  });
  it('tracks meaningful edits, including photo order and privacy', () => {
    const draft=makeAlbumDraft({id:'1',title:' Trip ',items:[{name:'a'},{name:'b'}],cover:'b'});
    const start=albumDraftKey(draft);
    draft.title='Trip'; expect(albumDraftKey(draft)).toBe(start);
    draft.public=true; expect(albumDraftKey(draft)).not.toBe(start);
    draft.public=false;setAlbumNames(draft,['b','a']);expect(albumDraftKey(draft)).not.toBe(start);
  });
});
