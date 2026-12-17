// DroPro – Mediathek: Fotos und Videos aus dem Flug. Gespeichert im Browser (IndexedDB),
// und wenn DroPro über die Bridge läuft, zusätzlich als Datei im Ordner „DroPro-Medien“ auf dem Rechner.

const DB_NAME = 'dropro-media', STORE = 'items';
let dbPromise = null;
const memory = []; // Ersatz, falls der Browser keine Datenbank erlaubt

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return dbPromise;
}
async function tx(mode, fn) {
  const db = await openDb();
  if (!db) return fn(null);
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode); const st = t.objectStore(STORE);
    const r = fn(st); t.oncomplete = () => resolve(r?.result ?? r); t.onerror = () => reject(t.error);
  });
}

export const media = {
  listeners: new Set(),
  onChange(fn) { this.listeners.add(fn); },
  emit() { for (const fn of this.listeners) fn(); },

  async list() {
    const items = await tx('readonly', (st) => (st ? st.getAll() : null)) || memory.slice();
    return items.sort((a, b) => b.created - a.created);
  },
  async add(blob, type, source, bridgeBase = null) {
    const created = Date.now();
    const ext = type === 'photo' ? 'jpg' : (blob.type.includes('mp4') ? 'mp4' : 'webm');
    const name = `dropro-${stamp(new Date(created))}.${ext}`;
    const item = { id: `${created}-${Math.random().toString(36).slice(2, 7)}`, type, blob, created, source, name, savedOnDisk: false };
    if (bridgeBase !== null) {
      try {
        const r = await fetch(`${bridgeBase}/api/media?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob });
        item.savedOnDisk = (await r.json()).ok === true;
      } catch { /* nur im Browser gespeichert */ }
    }
    const ok = await tx('readwrite', (st) => (st ? st.put(item) : null)).then(() => true).catch(() => false);
    if (!ok || !(await openDb())) memory.push(item);
    this.emit();
    return item;
  },
  async remove(id) {
    await tx('readwrite', (st) => (st ? st.delete(id) : null)).catch(() => {});
    const i = memory.findIndex((m) => m.id === id); if (i >= 0) memory.splice(i, 1);
    this.emit();
  },
};

function stamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

export function dataUrlToBlob(url) {
  const [head, b64] = url.split(',');
  const mime = head.match(/:(.*?);/)[1];
  const bin = atob(b64); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// ---------------------------------------------------------------- Videoaufnahme eines Canvas
export class Recorder {
  constructor() { this.rec = null; this.chunks = []; this.started = 0; }
  static supported() { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; }
  get active() { return !!this.rec; }
  start(canvas) {
    const stream = canvas.captureStream(30);
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    this.rec = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 4e6 } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start(500); this.started = performance.now();
  }
  stop() {
    return new Promise((resolve) => {
      const rec = this.rec; if (!rec) return resolve(null);
      rec.onstop = () => { resolve(new Blob(this.chunks, { type: rec.mimeType || 'video/webm' })); rec.stream.getTracks().forEach((t) => t.stop()); };
      rec.stop(); this.rec = null;
    });
  }
  get seconds() { return this.rec ? Math.floor((performance.now() - this.started) / 1000) : 0; }
}
