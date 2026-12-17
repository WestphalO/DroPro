#!/usr/bin/env node
// DroPro-Bridge: verbindet die Block-Oberfläche im Browser mit Tello-(EDU)-Drohnen.
// Browser können kein UDP, darum übersetzt dieses kleine Programm HTTP <-> UDP.
// Keine Abhängigkeiten: nur Node.js (ab Version 18) wird gebraucht.
'use strict';

const http = require('http');
const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const HTTP_PORT = Number(process.env.PORT || 8080);
const TELLO_CMD_PORT = 8889;
const STATUS_PORT = 8890;
const VIDEO_PORT = 11111;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MEDIA_DIR = path.join(__dirname, 'DroPro-Medien');

// ---------------------------------------------------------------- Ereignisse an Browser (SSE)
const sseClients = new Set();
function broadcast(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) res.write(msg);
}
function log(text, level = 'info') {
  console.log(`[${level}] ${text}`);
  broadcast('log', { text, level, t: Date.now() });
}

// ---------------------------------------------------------------- Drohnen
// Ein Socket für alle Drohnen; Antworten werden über die Absender-IP zugeordnet.
const drones = new Map(); // ip -> {ip, queue, pending, lastCmd, status, statusAt}
const cmdSocket = dgram.createSocket('udp4');

cmdSocket.on('message', (buf, rinfo) => {
  const d = drones.get(rinfo.address);
  const text = buf.toString('utf8').trim();
  if (!d) return;
  if (d.pending) {
    const p = d.pending;
    d.pending = null;
    clearTimeout(p.timer);
    p.resolve(text);
  }
});
cmdSocket.on('error', (e) => log('UDP-Fehler (Befehle): ' + e.message, 'error'));
cmdSocket.bind(0);

function getDrone(ip) {
  let d = drones.get(ip);
  if (!d) {
    d = { ip, chain: Promise.resolve(), pending: null, lastCmd: 0, status: null, statusAt: 0, keepalive: null };
    drones.set(ip, d);
  }
  return d;
}

function timeoutFor(cmd) {
  const c = cmd.split(' ')[0];
  if (c === 'takeoff' || c === 'land') return 20000;
  if (c === 'go' || c === 'curve' || c === 'jump') return 30000;
  if (c.endsWith('?') || c === 'command' || c === 'speed' || c === 'streamon' || c === 'streamoff' ||
      c === 'mon' || c === 'moff' || c === 'mdirection' || c === 'emergency' || c === 'rc' || c === 'stop') return 6000;
  return 15000;
}

// Befehle pro Drohne nacheinander senden, auf "ok"/"error"/Wert warten.
function sendCommand(ip, cmd, { noReply = false } = {}) {
  const d = getDrone(ip);
  const run = () => new Promise((resolve) => {
    d.lastCmd = Date.now();
    cmdSocket.send(Buffer.from(cmd, 'utf8'), TELLO_CMD_PORT, ip, (err) => {
      if (err) return resolve({ ok: false, response: 'Sendefehler: ' + err.message });
      if (noReply) return resolve({ ok: true, response: '' });
      const timer = setTimeout(() => {
        d.pending = null;
        resolve({ ok: false, response: 'Zeitüberschreitung: keine Antwort von ' + ip });
      }, timeoutFor(cmd));
      d.pending = {
        timer,
        resolve: (text) => resolve({ ok: !text.startsWith('error'), response: text }),
      };
    });
  });
  // "emergency" und "rc" überholen die Warteschlange (Notaus muss sofort wirken).
  if (cmd === 'emergency' || cmd.startsWith('rc ')) {
    cmdSocket.send(Buffer.from(cmd, 'utf8'), TELLO_CMD_PORT, ip);
    return Promise.resolve({ ok: true, response: 'gesendet' });
  }
  const p = d.chain.then(run);
  d.chain = p.catch(() => {});
  return p;
}

// Die Tello landet automatisch, wenn sie 15 s keinen Befehl bekommt.
// Darum schicken wir bei Leerlauf regelmäßig eine harmlose Abfrage.
setInterval(() => {
  for (const d of drones.values()) {
    if (!d.connected) continue;
    if (Date.now() - d.lastCmd > 9000 && !d.pending) sendCommand(d.ip, 'battery?');
  }
}, 2000);

// ---------------------------------------------------------------- Status (Port 8890)
const statusSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
statusSocket.on('message', (buf, rinfo) => {
  const status = {};
  for (const part of buf.toString('utf8').trim().split(';')) {
    if (!part) continue;
    const [k, v] = part.split(':');
    if (k === 'mpry') { status.mpry = v; continue; }
    const n = Number(v);
    status[k] = Number.isFinite(n) ? n : v;
  }
  const d = drones.get(rinfo.address);
  if (d) { d.status = status; d.statusAt = Date.now(); }
  broadcast('status', { ip: rinfo.address, status });
});
statusSocket.on('error', (e) => log('Status-Port 8890 nicht verfügbar: ' + e.message, 'warn'));
statusSocket.bind(STATUS_PORT);

// ---------------------------------------------------------------- Video (Port 11111)
// Die Rohdaten (H.264) werden unverändert an den Browser gestreamt; dort dekodiert WebCodecs.
const videoClients = new Set();
const videoSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
videoSocket.on('message', (buf) => {
  for (const res of videoClients) res.write(buf);
});
videoSocket.on('error', (e) => log('Video-Port 11111 nicht verfügbar: ' + e.message, 'warn'));
videoSocket.bind(VIDEO_PORT);

// ---------------------------------------------------------------- HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.cur': 'image/x-icon', '.wav': 'audio/wav', '.ico': 'image/x-icon',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
const IP_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/ping') return json(res, 200, { ok: true, app: 'dropro-bridge', version: 1 });

    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 2000\n\n');
      sseClients.add(res);
      const hb = setInterval(() => res.write(': hb\n\n'), 15000);
      req.on('close', () => { clearInterval(hb); sseClients.delete(res); });
      return;
    }

    if (url.pathname === '/api/video') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
      videoClients.add(res);
      req.on('close', () => videoClients.delete(res));
      return;
    }

    if (url.pathname === '/api/connect' && req.method === 'POST') {
      const { ip } = await readBody(req);
      if (!IP_RE.test(ip || '')) return json(res, 400, { ok: false, response: 'Ungültige IP-Adresse' });
      const d = getDrone(ip);
      const r = await sendCommand(ip, 'command');
      if (r.ok) {
        d.connected = true;
        const bat = await sendCommand(ip, 'battery?');
        const sdk = await sendCommand(ip, 'sdk?');
        log(`Verbunden mit ${ip} (Akku ${bat.response} %, SDK ${sdk.response})`);
        return json(res, 200, { ok: true, battery: bat.response, sdk: sdk.response });
      }
      log(`Keine Verbindung zu ${ip}: ${r.response}`, 'error');
      return json(res, 200, r);
    }

    if (url.pathname === '/api/disconnect' && req.method === 'POST') {
      const { ip } = await readBody(req);
      const d = drones.get(ip);
      if (d) d.connected = false;
      return json(res, 200, { ok: true });
    }

    if (url.pathname === '/api/cmd' && req.method === 'POST') {
      const { ip, cmd } = await readBody(req);
      if (!IP_RE.test(ip || '')) return json(res, 400, { ok: false, response: 'Ungültige IP-Adresse' });
      if (typeof cmd !== 'string' || !/^[a-z?]+( [-\w.?]+)*$/i.test(cmd) || cmd.length > 120)
        return json(res, 400, { ok: false, response: 'Ungültiger Befehl' });
      const r = await sendCommand(ip, cmd);
      return json(res, 200, r);
    }

    // Mediathek: Fotos und Videos zusätzlich als Datei auf dem Rechner ablegen
    if (url.pathname === '/api/media' && req.method === 'POST') {
      const name = String(url.searchParams.get('name') || '');
      if (!/^dropro-[\w-]+\.(jpg|webm|mp4)$/.test(name)) return json(res, 400, { ok: false, response: 'Ungültiger Dateiname' });
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const out = fs.createWriteStream(path.join(MEDIA_DIR, name));
      let size = 0;
      req.on('data', (c) => { size += c.length; if (size > 500 * 1024 * 1024) { req.destroy(); out.destroy(); } });
      req.pipe(out);
      out.on('finish', () => { log(`Gespeichert: DroPro-Medien/${name}`); json(res, 200, { ok: true, file: name }); });
      out.on('error', (e) => json(res, 500, { ok: false, response: e.message }));
      return;
    }
    if (url.pathname === '/api/media/folder') {
      // Ordner nur auf dem Rechner selbst öffnen, nicht von Tablets aus
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
      if (req.method === 'POST' && local) {
        fs.mkdirSync(MEDIA_DIR, { recursive: true });
        const opener = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
        try { spawn(opener, [MEDIA_DIR], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch { /* egal */ }
      }
      return json(res, 200, { ok: true, path: MEDIA_DIR, local });
    }

    // Statische Dateien
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(PUBLIC_DIR, p));
    if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Nicht gefunden'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  } catch (e) {
    json(res, 500, { ok: false, response: 'Interner Fehler: ' + e.message });
  }
});

server.listen(HTTP_PORT, '0.0.0.0', () => {
  const addrs = [];
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) addrs.push(a.address);
  console.log('\n  DroPro läuft!');
  console.log(`  Auf diesem Rechner:   http://localhost:${HTTP_PORT}`);
  for (const a of addrs) console.log(`  Im Netzwerk (Tablet): http://${a}:${HTTP_PORT}`);
  console.log('\n  Zum Beenden: Strg+C\n');
});
