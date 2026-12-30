// Pick the smallest available variant that covers the rendered pixels.
// If none is large enough, keep the original, including for older gallery entries.
export function previewUrl(url, preview, cssWidth, density = window.devicePixelRatio || 1) {
  const width = preview?.widths?.find(w => w >= Math.ceil(cssWidth * density));
  if (!width && (!preview?.revision || !preview.widths?.includes(1600))) return url;
  return url + (url.includes('?') ? '&' : '?') + 'galleryWidth=' + (width || 1600) + (preview.revision ? '&v=' + preview.revision : '');
}

export function fallbackImage(event, original) {
  const img = event.target;
  const current = img.getAttribute('src');
  let url;
  try { url = new URL(current, window.location.origin); } catch { img.classList.add('unavailable'); return; }
  // A signed/versioned gallery request may have failed because visibility was revoked.
  // It must never fall back to the separate raw share URL.
  if (url.searchParams.has('v') && (url.searchParams.has('galleryWidth') || url.searchParams.has('galleryOriginal')) && url.searchParams.get('from') !== 'admin') {
    img.classList.add('unavailable'); return;
  }
  if (current !== original) img.src = original;
  else img.classList.add('unavailable');
}

export function applyDimensions(p, width, height) {
  if (!(width > 0 && height > 0)) return;
  p.ratio = height / width;
  p.size = width + ' × ' + height;
  p.mp = ((width * height) / 1e6).toFixed(1) + ' MP';
}

export function galleryOriginalUrl(url, rev) {
  return rev ? url + (url.includes('?') ? '&' : '?') + 'galleryOriginal=1&v=' + encodeURIComponent(rev) : url;
}
export function applyManifest(p, m) {
  p.galleryRevision = m?.GalleryRevision || m?.Preview?.revision;
  p.preview = m?.Preview;
  p.histogram = m?.Histogram?.version === 1 && m.Histogram.available === true ? {version:1,available:true} : undefined;
  if (m?.FileSizeBytes) p.bytes = Number(m.FileSizeBytes);
  applyDimensions(p, m?.Width, m?.Height);
}
