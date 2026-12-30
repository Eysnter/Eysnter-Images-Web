import { describe, it, expect } from 'vitest';
import { folderRows, pickerParams, toggleNames, selectedPage } from '@/utils/galleryPicker';

describe('gallery picker', () => {
  it('builds a real nested tree including implied parents and empty folders', () => {
    expect(folderRows(['photo/2026/Dec','photo/2026','art','empty'], new Set(['photo','photo/2026'])).map(x=>[x.path,x.depth,x.hasChildren])).toEqual([
      ['art',0,false],['empty',0,false],['photo',0,true],['photo/2026',1,true],['photo/2026/Dec',2,false]
    ]);
    expect(folderRows(['photo/2026','art'], new Set()).map(x=>x.path)).toEqual(['art','photo']);
  });
  it('distinguishes all folders from the exact root and preserves directory characters', () => {
    expect(pickerParams({page:2,pageSize:50,folder:null,recursive:true,query:'100% 猫',status:'displayed',sort:'old',format:'jpg'})).toEqual({page:2,pageSize:50,recursive:true,search:'100% 猫',status:'displayed',sort:'old',format:'jpg'});
    expect(pickerParams({page:1,pageSize:20,folder:'',recursive:false,query:'',status:'all',sort:'new',format:''}).dir).toBe('');
    expect(pickerParams({page:1,pageSize:20,folder:'相册/2026',recursive:true}).dir).toBe('相册/2026');
  });
  it('selects/unselects only the current page and preserves cross-page choices', () => {
    expect(toggleNames(['a','z'],['a','b'])).toEqual(['a','z','b']);
    expect(toggleNames(['a','z','b'],['a','b'])).toEqual(['z']);
    expect(toggleNames(['z'],['a','b'],2)).toEqual(['z']);
    expect(toggleNames(['z'],[])).toEqual(['z']);
  });
  it('shows already selected names independently from loaded pages and supports pagination', () => {
    expect(selectedPage(['b','dir/A','dir/C'],'dir',2,1)).toEqual({names:['dir/C'],totalCount:2});
    expect(selectedPage(['b','dir/A'],'a',1,50)).toEqual({names:['dir/A'],totalCount:1});
  });
});
