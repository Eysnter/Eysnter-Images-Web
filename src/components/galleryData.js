import { reactive } from 'vue';
import exifr from 'exifr';
import { galleryOriginalUrl } from './gallerySources';
export const source = (url) =>
  process.env.NODE_ENV === 'development' && url.startsWith(location.origin + '/file/')
    ? '/api' + url.slice(location.origin.length)
    : url;
export const format = (p) => p.name.split('.').pop().toUpperCase();
export const bytes = (n) =>
  n ? (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB') : '';
export const dateOf = (p) => p.exif?.DateTimeOriginal || (p.time ? new Date(p.time) : null);
export function identity(url) {
  const u = new URL(url, location.origin);
  const value = u.origin === location.origin ? u.pathname : u.origin + u.pathname;
  let h = 5381,
    k = 157;
  for (const c of value) {
    h = Math.imul(h, 33) ^ c.charCodeAt(0);
    k = Math.imul(k, 131) + c.charCodeAt(0);
  }
  return (h >>> 0).toString(36) + (k >>> 0).toString(36);
}
const memo = new Map();
export function record(p) {
  if (!memo.has(p.url)) memo.set(p.url, reactive({ ...p, id: identity(p.url), exif: {}, params: [] }));
  return memo.get(p.url);
}
export const shutter = (n) => (n > 0 ? (n < 1 ? '1/' + Math.round(1 / n) : n) + 's' : '');
export function applyExif(p, data) {
  const e = (p.exif = data || {});
  p.camera = [e.Make, e.Model].filter(Boolean).join(' ');
  const mm = e.FocalLengthIn35mmFormat || e.FocalLength;
  p.params = [
    mm && Math.round(mm) + 'mm',
    e.FNumber && 'f/' + Number(e.FNumber.toFixed(1)),
    shutter(e.ExposureTime),
    e.ISO && 'ISO ' + e.ISO,
    !!Number(e.ExposureCompensation) && e.ExposureCompensation + ' EV',
  ].filter(Boolean);
}
const queue = [];
let running = 0;
export function inspect(p,headOnly=false) {
  if (headOnly && p.headersRead) return;
  if (!headOnly && p.readingHeaders) {
    return p.pending.then(() => inspect(p));
  }
  if (p.pending) return p.pending;
  p.readingHeaders = headOnly;
  p.pending = new Promise((resolve) => {
    queue.push({ p, resolve, headOnly });
    pump();
  });
  return p.pending;
}
function pump() {
  if (running >= 3 || !queue.length) return;
  running++;
  const { p, resolve, headOnly } = queue.shift();
  read(p,headOnly)
    .catch(() => {
      p.unreadable = true;
    })
    .finally(() => {
      if (headOnly) {
        p.headersRead = true;
        p.readingHeaders = false;
        p.pending = null;
      }
      running--;
      resolve();
      pump();
    });
}
async function read(p,headOnly) {
  const response = await fetch(galleryOriginalUrl(source(p.url), p.galleryRevision), { headers:headOnly?{Range:'bytes=0-131071'}:{}, cache: p.galleryRevision ? 'no-store' : 'force-cache', signal: AbortSignal.timeout(18000) });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return;
  p.bytes = Number(response.headers.get('content-range')?.split('/').pop()) || Number(response.headers.get('content-length')) || p.bytes;
  if(headOnly && response.status!==206 && (!p.bytes || p.bytes>131072)){await response.body?.cancel();return;}
  if (p.bytes > 40 * 1024 * 1024) {
    await response.body?.cancel();
    return;
  }
  const blob = await response.blob();
  if(response.status!==206)p.bytes = blob.size;
  const data = await exifr.parse(blob, { gps: false, translateValues: true, reviveValues: true });
  // Do not display location, device serial numbers or embedded thumbnails.
  const clean = Object.fromEntries(
    Object.entries(data || {}).filter(
      ([k, v]) =>
        !/gps|latitude|longitude|serial|makernote|thumbnail/i.test(k) &&
        (typeof v === 'string' || typeof v === 'number' || v instanceof Date),
    ),
  );
  applyExif(p, clean);
}
export function analyze(img) {
  const c = document.createElement('canvas');
  const scale = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const pix = ctx.getImageData(0, 0, c.width, c.height).data;
  let n = 0,
    sum = 0,
    sq = 0,
    shadow = 0,
    light = 0;
  const bins = Array.from({length: 3}, () => new Uint32Array(128));
  const sums = [0, 0, 0];
  for (let i = 0; i < pix.length; i += 4) {
    if (pix[i + 3] < 16) continue;
    const y = Math.min(255, Math.round(0.2126 * pix[i] + 0.7152 * pix[i + 1] + 0.0722 * pix[i + 2]));
    for (let channel = 0; channel < 3; channel++) {
      const value = pix[i + channel];
      bins[channel][value >> 1]++;
      sums[channel] += value;
    }
    sum += y;
    sq += y * y;
    n++;
    if (y < 64) shadow++;
    if (y >= 192) light++;
  }
  if (!n) return null;
  const peak = Math.max(...bins[0], ...bins[1], ...bins[2]);
  const mean = sum / n,
    sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
  const values = [mean / 255, sd / 127.5, shadow / n, light / n].map((v) => Math.round(v * 100));
  return {
    values,
    tint: 'rgb(' + sums.map(v => Math.round(v / n)).join(' ') + ')',
    channels: bins.map(channel => Array.from(channel, (count, i) =>
      count ? 'M' + (i + 0.5) + ' 100V' + (100 - 100 * count / peak).toFixed(2) : ''
    ).join('')),
    kind: values[1] > 55 ? 'contrast' : mean < 85 ? 'low' : mean > 170 ? 'high' : 'normal',
  };
}
export function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
