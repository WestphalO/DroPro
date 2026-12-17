// DroPro – Live-Video der Drohne. Die Bridge reicht den rohen H.264-Datenstrom weiter,
// der Browser zerlegt ihn in Einzelbilder und dekodiert sie mit WebCodecs (ohne Zusatzprogramme).

export class VideoPlayer {
  constructor(canvas, onState) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onState = onState || (() => {});
    this.running = false; this.frames = 0;
  }

  static supported() { return 'VideoDecoder' in window; }

  async start(base = '') {
    if (!VideoPlayer.supported()) { this.onState('Dieser Browser kann kein Live-Video dekodieren (bitte Chrome, Edge oder Safari ab 16.4).'); return; }
    this.stop();
    this.running = true; this.abort = new AbortController();
    this.buf = new Uint8Array(0); this.params = []; this.configured = false; this.gotKey = false; this.ts = 0;
    this.makeDecoder();
    this.onState('Warte auf Bild …');
    try {
      const res = await fetch(base + '/api/video', { signal: this.abort.signal });
      const reader = res.body.getReader();
      while (this.running) {
        const { value, done } = await reader.read();
        if (done) break;
        this.push(value);
      }
    } catch (e) { console.error('Video', e); if (this.running) this.onState('Videoverbindung unterbrochen (' + e.message + ')'); }
  }

  makeDecoder() {
    try { if (this.decoder && this.decoder.state !== 'closed') this.decoder.close(); } catch { /* egal */ }
    this.configured = false; this.gotKey = false;
    this.decoder = new VideoDecoder({
      output: (frame) => {
        if (this.canvas.width !== frame.displayWidth) { this.canvas.width = frame.displayWidth; this.canvas.height = frame.displayHeight; }
        this.ctx.drawImage(frame, 0, 0); frame.close();
        if (this.frames++ === 0) this.onState('');
      },
      // Bei einem Fehler (z. B. verlorene Pakete) einfach neu anfangen und auf das nächste Schlüsselbild warten
      error: (e) => { console.warn('Video-Decoder:', e.message); if (this.running) setTimeout(() => this.running && this.makeDecoder(), 0); },
    });
  }

  stop() {
    this.running = false; this.abort?.abort();
    try { this.decoder?.close(); } catch { /* schon zu */ }
    this.decoder = null; this.frames = 0;
  }

  push(chunk) {
    const merged = new Uint8Array(this.buf.length + chunk.length);
    merged.set(this.buf); merged.set(chunk, this.buf.length);
    // NAL-Einheiten an den Startcodes 00 00 01 trennen
    const starts = [];
    for (let i = 0; i + 2 < merged.length; i++) {
      if (merged[i] === 0 && merged[i + 1] === 0 && merged[i + 2] === 1) { starts.push(i); i += 2; }
    }
    if (starts.length < 2) { this.buf = merged; return; }
    for (let k = 0; k < starts.length - 1; k++) this.nal(merged.subarray(starts[k] + 3, trimZeros(merged, starts[k + 1])));
    this.buf = merged.slice(starts[starts.length - 1]);
    if (this.buf.length > 2e6) this.buf = new Uint8Array(0);
  }

  nal(n) {
    if (!n.length || !this.decoder || this.decoder.state === 'closed') return;
    const type = n[0] & 0x1f;
    const withStart = (x) => { const o = new Uint8Array(x.length + 4); o.set([0, 0, 0, 1]); o.set(x, 4); return o; };
    if (type === 7) {
      if (!this.configured) {
        const codec = 'avc1.' + [n[1], n[2], n[3]].map((b) => b.toString(16).padStart(2, '0')).join('');
        this.decoder.configure({ codec, optimizeForLatency: true });
        this.configured = true;
      }
      this.params = [withStart(n)];
      return;
    }
    if (type === 8) { this.params.push(withStart(n)); return; }
    if (type !== 1 && type !== 5) return;
    if (!this.configured) return;
    const key = type === 5;
    if (!key && !this.gotKey) return;
    if (key) this.gotKey = true;
    const parts = key ? [...this.params, withStart(n)] : [withStart(n)];
    const size = parts.reduce((s, p) => s + p.length, 0);
    const data = new Uint8Array(size); let o = 0; for (const p of parts) { data.set(p, o); o += p.length; }
    // Zu langsam? Dann bis zum nächsten Schlüsselbild überspringen (einzelne Bilder auszulassen würde das Bild zerstören)
    if (!key && this.decoder.decodeQueueSize > 10) { this.gotKey = false; return; }
    try {
      this.decoder.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: (this.ts += 33333), data }));
    } catch (e) { this.gotKey = false; }
  }

  snapshot() { return this.frames ? this.canvas.toDataURL('image/jpeg', 0.9) : null; }
}

function trimZeros(buf, end) { while (end > 0 && buf[end - 1] === 0) end--; return end; }
