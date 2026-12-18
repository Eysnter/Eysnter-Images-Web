import { describe, expect, it, vi } from 'vitest';
import { applyManifest, previewUrl, fallbackImage } from '@/components/gallerySources';
import { attachPreviews } from '@/utils/upload/galleryPreviews';

describe('gallery preview quality and compatibility', () => {
  it('covers physical pixels, preserves query flags and never upscales the largest variant', () => {
    const src = '/file/photo.jpg?from=admin';
    const manifest = { widths: [240, 800, 1600] };
    expect(previewUrl(src, manifest, 120, 2)).toBe(src + '&galleryWidth=240');
    expect(previewUrl(src, manifest, 320, 2)).toBe(src + '&galleryWidth=800');
    expect(previewUrl(src, manifest, 320, 3)).toBe(src + '&galleryWidth=1600');
    expect(previewUrl(src, manifest, 820, 2)).toBe(src);
    expect(previewUrl(src, undefined, 130, 1)).toBe(src);
  });

  it('uses original dimensions for layout and falls back exactly once', () => {
    const p = {};
    applyManifest(p, { Width: 4096, Height: 3072, FileSizeBytes: 3000000 });
    expect(p).toMatchObject({ ratio: 0.75, size: '4096 × 3072', bytes: 3000000 });
    const target = document.createElement('img');
    target.src = '/file/photo.jpg?galleryWidth=800';
    fallbackImage({ target }, '/file/photo.jpg');
    expect(target.getAttribute('src')).toBe('/file/photo.jpg');
    fallbackImage({ target }, '/file/photo.jpg');
    expect(target.classList.contains('unavailable')).toBe(true);
  });

  it('generates bounded WebP variants without replacing the upload, skips animated formats and decode failures', async () => {
    const file = new File([new Uint8Array(100000)], '大图.jpg', {type:'image/jpeg'});
    const form = new FormData();
    form.set('file',file);
    const close = vi.fn();
    const bitmap = vi.fn().mockResolvedValue({ width: 1200, height: 600, close });
    vi.stubGlobal('createImageBitmap', bitmap);
    vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({
      drawImage() {}, getImageData: () => ({data:new Uint8Array([16,128,0,255])}),
    });
    vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback =>
      callback(new Blob(['test'], {type:'image/webp'})));
    expect(await attachPreviews(form,file)).toBe(true);
    expect(form.get('file').size).toBe(file.size);
    expect(form.get('previewColor')).toBe('#108000');
    expect(form.get('preview800').type).toBe('image/webp');
    expect(form.has('preview1600')).toBe(false);
    expect(close).toHaveBeenCalledOnce();
    expect(await attachPreviews(new FormData(),new File([file],'a.gif',{type:'image/gif'}))).toBe(false);
    bitmap.mockRejectedValueOnce(new Error('decode'));
    expect(await attachPreviews(new FormData(),file)).toBe(false);
  });
});
