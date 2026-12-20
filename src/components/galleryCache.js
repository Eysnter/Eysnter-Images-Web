import api from '@/utils/axios';

let opening;
function database() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('eysnter-gallery-cache', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('gallery');
    request.onerror = request.onblocked = () => reject(new Error('Storage unavailable'));
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); opening = null; };
      resolve(request.result);
    };
  });
  return opening;
}

// Pages contain only the public API projection, never sessions or admin records.
async function store(mode, action) {
  try {
    const db = await database();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('gallery', mode);
      const result = action(tx.objectStore('gallery'));
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = tx.onerror = reject;
    });
  } catch { return undefined; }
}

export async function galleryPage(start, version) {
  const key = 'public:100:' + start;
  const local = await Promise.race([
    store('readonly', s => s.get(key)),
    new Promise(resolve => setTimeout(resolve, 80)),
  ]);
  const reuse = local && (!version || local.data.version === version) &&
    local.expires > Date.now() && Array.isArray(local.data.files);
  const response = await api.get('/api/public/gallery', {
    params: { start, count: 100, cache: 1, snapshot: version },
    timeout: 12000,
    headers: reuse ? { 'If-None-Match': local.etag } : {},
    validateStatus: status => status === 200 || (status === 304 && !!reuse),
  });
  if (response.status === 304) return local.data;
  const { data, headers } = response;
  if (headers['x-gallery-cache'] === 'validate' && headers.etag && data.version &&
      !/private|no-store/i.test(headers['cache-control']) && Array.isArray(data.files)) {
    const entry = { data, etag: headers.etag, expires: Date.now() + 86400000 };
    void store('readwrite', s => {
      if (!start && local?.data.version !== data.version) s.clear();
      s.put(entry, key);
    });
  } else {
    void store('readwrite', s => s.clear());
  }
  return data;
}

export function registerGalleryCache() {
  if (process.env.NODE_ENV !== 'production' || !navigator.serviceWorker) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
