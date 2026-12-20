// Pick the smallest available variant that covers the rendered pixels.
// If none is large enough, keep the original, including for older gallery entries.
export function previewUrl(url, preview, cssWidth, density = window.devicePixelRatio || 1) {
  const width = preview?.widths?.find(w => w >= Math.ceil(cssWidth * density));
  if (!width && (!preview?.revision || !preview.widths?.includes(1600))) return url;
  return url + (url.includes('?') ? '&' : '?') + 'galleryWidth=' + (width || 1600) + (preview.revision ? '&v=' + preview.revision : '');
}

export function fallbackImage(event, original) {
  const img = event.target;
  if (img.getAttribute('src') !== original) img.src = original;
  else img.classList.add('unavailable');
}

export function applyDimensions(p, width, height) {
  if (!(width > 0 && height > 0)) return;
  p.ratio = height / width;
  p.size = width + ' × ' + height;
  p.mp = ((width * height) / 1e6).toFixed(1) + ' MP';
}

export function applyManifest(p, m) {
  p.preview = m?.Preview;
  if (m?.FileSizeBytes) p.bytes = Number(m.FileSizeBytes);
  applyDimensions(p, m?.Width, m?.Height);
}
