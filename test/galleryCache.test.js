import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { previewUrl } from '@/components/gallerySources';

describe('public thumbnail caching', () => {
  const origin = 'https://gallery.test';
  const file = origin + '/file/' + encodeURIComponent('风景 & #1.jpg');
  const revision = 'a'.repeat(32);
  const manifest = { widths: [240,800,1600], revision };

  it('keeps size, encoded filename and revision in the URL', () => {
    expect(previewUrl(file,manifest,320,2)).toBe(file + '?galleryWidth=800&v=' + revision);
    expect(previewUrl(file,manifest,1800,1)).toBe(file + '?galleryWidth=1600&v=' + revision);
  });

  it('does not intercept originals, admin previews, private routes, or cross-origin files', () => {
    const handlers = {};
    const self = { location:{origin}, addEventListener:(type,fn) => { handlers[type] = fn; } };
    runInNewContext(readFileSync('public/sw.js','utf8'), { self, URL });
    const url = previewUrl(file,manifest,120,1);
    for (const target of [file, url+'&from=admin', url.replace(origin,'https://other.test'),
      file+'?galleryWidth=240', origin+'/api/manage/gallery', origin+'/upload']) {
      const respondWith = vi.fn();
      handlers.fetch({request:{method:'GET',destination:'image',url:target,headers:new Map()},respondWith});
      expect(respondWith).not.toHaveBeenCalled();
    }
  });
});
