import { isAnimatedImage } from './animatedImage';

// Serialize decodes so batch uploads don't keep several full-size bitmaps alive.
let queue = Promise.resolve();
export function attachPreviews(form, file) {
  queue = queue.then(() => encode(form, file)).catch(() => false);
  return queue;
}

async function encode(form, file) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size < 65536 ||
      file.size > 40 * 1024 * 1024 || typeof createImageBitmap !== 'function' ||
      await isAnimatedImage(file)) return false;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    if (bitmap.width * bitmap.height > 64000000) return false;
    const ctx = canvas.getContext('2d');
    let budget = Math.min(768 * 1024, file.size);
    const variants = [];
    for (const width of [240, 800, 1600]) {
      const height = Math.round(width * bitmap.height / bitmap.width);
      if (width >= bitmap.width || height > 4096 || height < 1) continue;
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', width === 240 ? 0.85 : 0.91));
      if (!blob || blob.type !== 'image/webp' || blob.size >= budget) continue;
      budget -= blob.size;
      variants.push([width, blob]);
    }
    if (!variants.length) return false;
    canvas.width = canvas.height = 1;
    ctx.drawImage(bitmap, 0, 0, 1, 1);
    const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
    form.set('previewColor', '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join(''));
    form.set('displayWidth', String(bitmap.width));
    form.set('displayHeight', String(bitmap.height));
    for (const [width, blob] of variants) form.set('preview' + width, blob, width + '.webp');
    return true;
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
