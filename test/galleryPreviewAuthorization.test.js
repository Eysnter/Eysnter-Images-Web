import {describe,it,expect} from 'vitest';
import {fallbackImage} from '@/components/gallerySources';
function image(src){const img=document.createElement('img');img.setAttribute('src',src);return img}
describe('gallery preview fallback does not bypass versioned authorization',()=>{
 it('never turns a rejected versioned public preview into an original share request',()=>{
  const src='/file/hidden.jpg?galleryWidth=240&v=old';const img=image(src);
  fallbackImage({target:img},'/file/hidden.jpg');
  expect(img.getAttribute('src')).toBe(src);expect(img.classList.contains('unavailable')).toBe(true);
 });
 it('permits administrator and unversioned legacy fallback',()=>{
  for(const original of ['/file/a.jpg?from=admin','/file/a.jpg']){
   const src=original+(original.includes('?')?'&':'?')+'galleryWidth=240'+(original.includes('admin')?'&v=old':'');const img=image(src);
   fallbackImage({target:img},original);expect(img.getAttribute('src')).toContain(original);
  }
 });
});
