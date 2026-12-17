// DroPro – Oberfläche, Programmausführung und Anbindung an Simulator bzw. echte Drohnen.
/* global Blockly */
import { toolbox, theme, generateJS, generatePython, examples } from './blocks.js';
import { SimWorld } from './sim.js';
import { VideoPlayer } from './video.js';
import { media, Recorder, dataUrlToBlob } from './media.js';

const $ = (id) => document.getElementById(id);
const STORE = 'dropro.workspace.v1';
const SETTINGS = 'dropro.settings.v1';
const settings = Object.assign({ ips: '192.168.10.1', side: null }, JSON.parse(localStorage.getItem(SETTINGS) || '{}'));
const saveSettings = () => localStorage.setItem(SETTINGS, JSON.stringify(settings));

// ---------------------------------------------------------------- Protokoll & Meldungen
const logEl = $('log');
function log(text, cls = 'info') {
  const d = document.createElement('div'); d.className = cls;
  const t = new Date();
  d.innerHTML = `<span class="ts">${t.toLocaleTimeString('de-DE')}</span>`;
  d.appendChild(document.createTextNode(text));
  logEl.appendChild(d);
  while (logEl.children.length > 500) logEl.firstChild.remove();
  logEl.parentElement.scrollTop = logEl.parentElement.scrollHeight;
}
let toastTimer;
function toast(text, err = false, onClick = null) {
  const el = $('toast'); el.textContent = text; el.className = 'toast' + (err ? ' err' : '') + (onClick ? ' click' : ''); el.hidden = false;
  el.onclick = onClick ? () => { el.hidden = true; onClick(); } : null;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, err ? 6000 : 3000);
}

// ---------------------------------------------------------------- Blockly
const ws = Blockly.inject('blocklyDiv', {
  toolbox, theme, renderer: 'zelos', trashcan: true, media: 'vendor/blockly/media/',
  zoom: { controls: true, wheel: true, startScale: 0.85, maxScale: 2, minScale: 0.4 },
  grid: { spacing: 24, length: 2, colour: '#dbe3ee', snap: true },
  move: { scrollbars: true, drag: true, wheel: false },
});
function loadXml(xml) { ws.clear(); Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xml), ws); ws.scrollCenter(); }
try {
  const saved = localStorage.getItem(STORE);
  if (saved) Blockly.serialization.workspaces.load(JSON.parse(saved), ws);
  else loadXml(examples.quadrat.xml);
} catch { loadXml(examples.quadrat.xml); }

function updatePython() { $('pyCode').textContent = generatePython(ws); }
ws.addChangeListener((e) => {
  if (e.isUiEvent) return;
  localStorage.setItem(STORE, JSON.stringify(Blockly.serialization.workspaces.save(ws)));
  updatePython();
});
updatePython();

// ---------------------------------------------------------------- Simulator
const world = new SimWorld($('simView'));
world.drone(1);
window.dropro = { world }; // für Fehlersuche in der Browser-Konsole
world.onEvent = (e) => {
  if (e.type === 'crash') { log(`💥 Drohne ${e.drone}: ${e.reason}`, 'err'); toast(`💥 Absturz! ${e.reason}`, true); }
  if (e.type === 'warn') { log(`⚠️ Drohne ${e.drone}: ${e.reason}`, 'warn'); }
};

// ---------------------------------------------------------------- Echte Drohnen über die Bridge
const bridge = { available: false, base: '', status: new Map(), connected: new Set() };
const droneIps = () => settings.ips.split(/[\s,;]+/).filter(Boolean);

class RealDrone {
  constructor(n) { this.n = n; }
  get ip() { return droneIps()[this.n - 1]; }
  get status() { return bridge.status.get(this.ip) || {}; }
  async exec(cmd) {
    if (!this.ip) return `error Für Drohne ${this.n} ist keine IP-Adresse eingetragen (Reiter „Drohnen & WLAN“).`;
    try {
      const r = await fetch(bridge.base + '/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip: this.ip, cmd }) });
      const j = await r.json();
      return j.ok ? (j.response || 'ok') : (j.response.startsWith('error') ? j.response : 'error ' + j.response);
    } catch { return 'error Keine Verbindung zur DroPro-Bridge'; }
  }
}
const realDrones = new Map();
const realDrone = (n) => { if (!realDrones.has(n)) realDrones.set(n, new RealDrone(n)); return realDrones.get(n); };

async function detectBridge() {
  try {
    const r = await fetch('/api/ping', { cache: 'no-store' });
    const j = await r.json();
    bridge.available = j.ok === true;
  } catch { bridge.available = false; }
  $('bridgeHint').textContent = bridge.available
    ? 'Die DroPro-Bridge läuft. Verbinde den Rechner mit dem WLAN der Drohne (TELLO-…) oder mit dem Router des Schwarms, dann auf „Verbinden“ drücken.'
    : 'Für echte Drohnen muss DroPro über die Bridge gestartet werden (start-windows.bat bzw. start-mac.command). Der Simulator funktioniert auch ohne.';
  if (!bridge.available) return;
  const es = new EventSource('/api/events');
  es.addEventListener('status', (e) => { const { ip, status } = JSON.parse(e.data); bridge.status.set(ip, status); });
  es.addEventListener('log', (e) => { const { text, level } = JSON.parse(e.data); log('Bridge: ' + text, level === 'error' ? 'err' : level); });
}
detectBridge();

let connectToken = 0;
async function connectAll() {
  const token = ++connectToken;
  if (!bridge.available) { toast('Die Bridge läuft nicht. Starte DroPro mit start-windows.bat oder start-mac.command.', true); return; }
  settings.ips = $('droneIps').value.trim(); saveSettings();
  setBadge('Verbinde …', '');
  bridge.connected = new Set();
  let okCount = 0;
  for (const ip of droneIps()) {
    log(`Verbinde mit ${ip} …`, 'send');
    try {
      const r = await (await fetch('/api/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip }) })).json();
      if (r.ok) { okCount++; bridge.connected.add(ip); log(`✓ ${ip} verbunden, Akku ${r.battery} %`, 'recv'); }
      else log(`✗ ${ip}: ${r.response}`, 'err');
    } catch (e) { log(`✗ ${ip}: ${e.message}`, 'err'); }
  }
  if (token !== connectToken || mode !== 'real') return; // inzwischen neu verbunden oder Modus gewechselt
  const total = droneIps().length;
  setBadge(okCount ? `${okCount} von ${total} Drohne${total > 1 ? 'n' : ''} verbunden` : 'Keine Drohne verbunden', okCount ? 'ok' : 'bad');
  if (!okCount) toast('Keine Drohne gefunden. Ist der Rechner im WLAN der Drohne?', true);
}

// ---------------------------------------------------------------- Modus
let mode = 'sim';
function setBadge(text, cls) {
  const b = $('conn'); b.textContent = text; b.className = 'badge ' + (cls || '');
  $('homeConn').textContent = text; const cs = $('connState'); cs.textContent = text; cs.className = 'connState ' + (cls || '');
}
function setMode(m) {
  if (running) return;
  mode = m;
  if (m === 'sim') connectToken++;
  document.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  document.querySelectorAll('.simOnly').forEach((el) => { el.hidden = m !== 'sim'; });
  document.querySelectorAll('[data-choose]').forEach((b) => b.classList.toggle('on', b.dataset.choose === m));
  $('realSetup').hidden = m !== 'real'; $('flyReset').hidden = m !== 'sim';
  if (m === 'sim') { setBadge('Simulator bereit', ''); showView('sim'); }
  else {
    setBadge(bridge.connected.size ? `${bridge.connected.size} Drohne(n) verbunden` : 'Nicht verbunden', bridge.connected.size ? 'ok' : 'bad');
    if (bridge.available && !bridge.connected.size) connectAll();
  }
}
document.querySelectorAll('#mode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
const backend = (n) => (mode === 'sim' ? world.drone(n) : realDrone(n));

// ---------------------------------------------------------------- Programmausführung
class StopSignal extends Error {}
class DroneError extends Error {}
let running = false, stopRequested = false, lastBlockId = null, tickCount = 0;
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function num(v, name) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new DroneError(`${name} ist keine Zahl.`);
  return Math.round(n);
}
// Typische Fehlermeldungen der Drohne verständlich übersetzen
const ERRORS = [
  [/no valid imu/i, 'Die Lagesensoren sind nicht bereit. Drohne auf eine ebene Fläche stellen und kurz warten.'],
  [/motor stop/i, 'Die Motoren sind aus. Zuerst abheben.'],
  [/not joystick/i, 'Befehl gerade nicht möglich (die Drohne ist noch beschäftigt).'],
  [/out of range/i, 'Ein Wert liegt außerhalb des erlaubten Bereichs.'],
  [/low power|battery/i, 'Der Akku ist zu schwach.'],
  [/auto land/i, 'Die Drohne landet automatisch (Akku leer oder zu warm).'],
  [/^error$/i, 'Die Drohne hat den Befehl abgelehnt.'],
];
function explainError(res) {
  for (const [re, text] of ERRORS) if (re.test(res)) return text + ` (${res})`;
  return res.replace(/^error\s*/, '') || 'Befehl wurde abgelehnt';
}
function check() { if (stopRequested) throw new StopSignal(); }

const T = {
  async hl(id) { check(); lastBlockId = id; ws.highlightBlock(id); },
  async tick() { check(); if (++tickCount % 20 === 0) await sleep(0); },
  drone(n) { return { n }; },
  async cmd(d, c) {
    check();
    const label = `D${d.n}`;
    log(`${label} → ${c}`, 'send');
    const res = String(await backend(d.n).exec(c)).trim();
    log(`${label} ← ${res || '(keine Antwort)'}`, res.startsWith('error') ? 'err' : 'recv');
    if (res.startsWith('error')) throw new DroneError(`Drohne ${d.n}: ${explainError(res)}`);
    check();
    return res;
  },
  move(d, dir, cm) {
    const v = num(cm, 'Die Strecke');
    if (v < 20 || v > 500) throw new DroneError(`Die Strecke muss zwischen 20 und 500 cm liegen (du hast ${v}).`);
    return T.cmd(d, `${dir} ${v}`);
  },
  turn(d, dir, deg) {
    let v = num(deg, 'Der Winkel');
    if (v < 0) { v = -v; dir = dir === 'cw' ? 'ccw' : 'cw'; }
    if (v === 0) return Promise.resolve();
    if (v > 360) throw new DroneError(`Der Winkel muss zwischen 1 und 360 Grad liegen (du hast ${v}).`);
    return T.cmd(d, `${dir} ${v}`);
  },
  speed(d, s) {
    const v = num(s, 'Die Geschwindigkeit');
    if (v < 10 || v > 100) throw new DroneError(`Die Geschwindigkeit muss zwischen 10 und 100 cm/s liegen (du hast ${v}).`);
    return T.cmd(d, `speed ${v}`);
  },
  go(d, x, y, z, s) { return T.cmd(d, `go ${num(x, 'x')} ${num(y, 'y')} ${num(z, 'z')} ${num(s, 'Die Geschwindigkeit')}`); },
  goPad(d, x, y, z, s, pad) { return T.cmd(d, `go ${num(x, 'x')} ${num(y, 'y')} ${num(z, 'z')} ${num(s, 'Die Geschwindigkeit')} m${pad}`); },
  curve(d, ...a) { return T.cmd(d, 'curve ' + a.map((q, i) => num(q, i === 6 ? 'Die Geschwindigkeit' : 'Ein Kurvenwert')).join(' ')); },
  async wait(sec) {
    const s = Number(sec);
    if (!Number.isFinite(s) || s < 0) throw new DroneError('Die Wartezeit muss eine positive Zahl sein.');
    const scale = mode === 'sim' ? world.settings.timeScale : 1;
    const end = performance.now() + (s * 1000) / scale;
    while (performance.now() < end) { check(); await sleep(Math.min(100, end - performance.now())); }
  },
  print(v) { log('💬 ' + v, 'print'); },
  sensor(d, key) { const v = backend(d.n).status[key]; return typeof v === 'number' ? v : (key === 'mid' ? -1 : 0); },
  padSeen(d, id) { const m = T.sensor(d, 'mid'); return id === 0 ? m > 0 : m === id; },
  async photo(d) {
    check();
    let url;
    if (mode === 'sim') url = world.photo(d.n);
    else url = player.snapshot();
    if (!url) { log(`D${d.n}: Kein Kamerabild – zuerst „Video starten“.`, 'warn'); return; }
    addPhoto(url);
    log(`📸 Foto von Drohne ${d.n} gespeichert`, 'recv');
  },
};

async function runProgram() {
  if (running) return;
  const { code, startCount } = generateJS(ws);
  if (!startCount) { toast('Zieh zuerst einen Block „▶ Wenn Start gedrückt“ in die Arbeitsfläche.', true); return; }
  if (mode === 'real' && !bridge.connected.size) { toast('Keine Drohne verbunden. Bitte zuerst verbinden.', true); go('connect'); return; }
  ws.getAllBlocks(false).forEach((b) => b.setWarningText(null));
  running = true; stopRequested = false; lastBlockId = null; tickCount = 0;
  $('run').disabled = true; $('stop').disabled = false; setModeButtons(false);
  showPanel('log');
  log(`▶ Programm startet (${mode === 'sim' ? 'Simulator' : 'echte Drohne'})`, 'info');
  if (mode === 'real') for (const ip of bridge.connected) { /* SDK-Modus sicherstellen */ await fetch('/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip, cmd: 'command' }) }).catch(() => {}); }
  try {
    await new AsyncFunction('T', code)(T);
    log('✓ Programm fertig', 'recv');
    const flying = mode === 'sim' ? world.drones.filter((d) => d.flying).map((d) => d.n) : [];
    if (flying.length) log(`Hinweis: Drohne ${flying.join(', ')} ist noch in der Luft. Tipp: am Ende „landen“ nicht vergessen.`, 'warn');
  } catch (e) {
    if (e instanceof StopSignal) log('■ Programm gestoppt', 'warn');
    else {
      const msg = e instanceof DroneError ? e.message : `Programmfehler: ${e.message}`;
      log('✗ ' + msg, 'err'); toast(msg, true);
      const b = lastBlockId && ws.getBlockById(lastBlockId);
      if (b) { b.setWarningText(msg); b.select?.(); }
    }
  } finally {
    running = false; ws.highlightBlock(null);
    $('run').disabled = false; $('stop').disabled = true; setModeButtons(true);
  }
}
function setModeButtons(on) { document.querySelectorAll('#mode button').forEach((b) => { b.disabled = !on; }); }

function stopProgram() {
  if (!running) return;
  stopRequested = true;
  if (mode === 'sim') for (const d of world.drones) if (d.motion && d.motion.kind !== 'fall') { const m = d.motion; d.motion = null; m.resolve('ok'); }
}

async function landAll() {
  stopProgram();
  if (mode === 'sim') { for (const d of world.drones) if (d.flying) d.exec('land'); log('🛬 Alle Drohnen landen', 'send'); return; }
  for (const ip of bridge.connected) {
    log(`${ip} → land`, 'send');
    fetch('/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip, cmd: 'land' }) })
      .then((r) => r.json()).then((j) => log(`${ip} ← ${j.response}`, j.ok ? 'recv' : 'err'));
  }
}
async function emergencyAll() {
  stopProgram();
  log('⛔ NOTAUS: Motoren aus', 'err');
  if (mode === 'sim') { for (const d of world.drones) { d.motion = null; if (d.flying) d.exec('emergency'); } return; }
  for (const ip of bridge.connected) fetch('/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip, cmd: 'emergency' }) });
}

$('run').addEventListener('click', runProgram);
$('stop').addEventListener('click', stopProgram);
$('landAll').addEventListener('click', landAll);
$('estop').addEventListener('click', emergencyAll);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') stopProgram(); });

// ---------------------------------------------------------------- Telemetrie
setInterval(() => {
  const s = backend(1).status || {};
  const has = mode === 'sim' || bridge.status.size > 0;
  const f = (v, unit) => (has && typeof v === 'number' ? `${v}${unit}` : '–');
  $('tBat').textContent = f(s.bat, ' %'); $('tBatBar').style.width = (s.bat || 0) + '%';
  $('tBatBar').style.background = s.bat < 20 ? 'var(--danger)' : s.bat < 50 ? '#f59e0b' : 'var(--go)';
  $('tH').textContent = f(s.h, ' cm'); $('tTime').textContent = f(s.time, ' s'); $('tYaw').textContent = f(s.yaw, '°');
  $('tTemp').textContent = f(s.temph, ' °C'); $('tPad').textContent = has ? (s.mid > 0 ? `Nr. ${s.mid}` : 'keins') : '–';
}, 250);

// ---------------------------------------------------------------- Video & Fotos
const player = new VideoPlayer($('videoCanvas'), (msg) => { $('videoMsg').textContent = msg; $('videoMsg').hidden = !msg; });
let videoOn = false;
$('videoBtn').addEventListener('click', async () => {
  if (mode !== 'real' || !bridge.connected.size) { toast('Video gibt es nur mit verbundener Drohne.', true); return; }
  const ip = droneIps()[0];
  const cmd = (c) => fetch('/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip, cmd: c }) }).then((r) => r.json());
  if (!videoOn) {
    const r = await cmd('streamon');
    if (!r.ok) { toast('Video konnte nicht gestartet werden: ' + r.response, true); return; }
    videoOn = true; $('videoBtn').textContent = '■ Video stoppen'; player.start();
  } else {
    videoOn = false; $('videoBtn').textContent = '▶ Video starten'; player.stop(); cmd('streamoff');
    $('videoMsg').textContent = 'Video ist aus.'; $('videoMsg').hidden = false;
  }
});
$('snapBtn').addEventListener('click', () => { const u = player.snapshot(); if (u) addPhoto(u); else toast('Noch kein Videobild.', true); });
function addPhoto(url, source = mode === 'sim' ? 'Simulator' : 'Drohne') {
  return media.add(dataUrlToBlob(url), 'photo', source, bridge.available ? '' : null).then(announce);
}
function announce(item) {
  lastItemId = item.id;
  const lbl = item.type === 'photo' ? '📸 Foto' : '🎬 Video';
  toast(`${lbl} in der Mediathek gespeichert. Hier tippen zum Ansehen.`, false, () => openLibrary(item.id));
  updateLastShot(item);
}

// ---------------------------------------------------------------- Reiter, Menü, Dateien
function showView(v) {
  document.querySelectorAll('.viewTabs > button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  $('simView').hidden = v !== 'sim'; $('camView').hidden = v !== 'cam';
  if (v === 'sim') world.resize();
}
function showPanel(p) {
  document.querySelectorAll('.panelTabs button').forEach((b) => b.classList.toggle('on', b.dataset.panel === p));
  for (const id of ['log', 'py']) $('p-' + id).hidden = id !== p;
}
document.querySelectorAll('.viewTabs > button').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
document.querySelectorAll('.panelTabs button[data-panel]').forEach((b) => b.addEventListener('click', () => showPanel(b.dataset.panel)));

$('timeScale').addEventListener('change', (e) => { world.settings.timeScale = Number(e.target.value); });
$('pipToggle').addEventListener('click', () => { world.showPip = !world.showPip; });
$('viewReset').addEventListener('click', () => world.resetView());
$('simReset').addEventListener('click', () => { stopProgram(); world.reset(); log('↺ Simulator zurückgesetzt', 'info'); });
$('copyPy').addEventListener('click', () => { navigator.clipboard?.writeText($('pyCode').textContent); toast('Python-Code kopiert'); });
$('droneIps').value = settings.ips;
$('connectBtn').addEventListener('click', connectAll);
$('apBtn').addEventListener('click', async () => {
  const ssid = $('apSsid').value.trim(), pass = $('apPass').value;
  if (!/^[-\w.]+$/.test(ssid) || !/^[-\w.]+$/.test(pass)) { toast('WLAN-Name und Passwort dürfen nur Buchstaben, Zahlen, - _ und . enthalten.', true); return; }
  const r = await realDrone(1).exec(`ap ${ssid} ${pass}`);
  log(`Router-Modus: ${r}`, r.startsWith('error') ? 'err' : 'recv');
  if (!r.startsWith('error')) toast('Die Drohne startet neu und verbindet sich mit dem Router.');
});

const menu = $('menu');
$('menuBtn').addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; });
document.addEventListener('click', () => { menu.hidden = true; });
for (const [key, ex] of Object.entries(examples)) {
  const b = document.createElement('button'); b.textContent = '✈️ ' + ex.name;
  b.addEventListener('click', () => { if (!running) loadXml(examples[key].xml); });
  $('exampleList').appendChild(b);
}
menu.addEventListener('click', (e) => {
  const act = e.target.dataset.act; if (!act) return;
  if (act === 'new' && !running) { ws.clear(); Blockly.serialization.blocks.append({ type: 'dp_start', x: 40, y: 40 }, ws); }
  if (act === 'save') {
    let name = 'mein-flug'; try { name = (prompt('Name für dein Programm:', name) ?? '').trim(); } catch { /* kein Dialog möglich */ } if (!name) return;
    const blob = new Blob([JSON.stringify({ app: 'DroPro', version: 1, workspace: Blockly.serialization.workspaces.save(ws) }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[^\w\-äöüÄÖÜß ]/g, '') + '.dropro.json'; a.click();
  }
  if (act === 'open') $('fileInput').click();
  if (act === 'about') $('about').showModal();
});
$('fileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    ws.clear(); Blockly.serialization.workspaces.load(j.workspace || j, ws); toast('Programm geladen');
  } catch { toast('Diese Datei ist kein DroPro-Programm.', true); }
  e.target.value = '';
});
document.querySelectorAll('.aboutLink').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); $('about').showModal(); }));

// Breite der rechten Seite verstellbar
const side = $('side');
if (settings.side) side.style.width = settings.side;
$('splitter').addEventListener('pointerdown', (e) => {
  const move = (ev) => { side.style.width = Math.max(320, Math.min(window.innerWidth - 360, window.innerWidth - ev.clientX)) + 'px'; Blockly.svgResize(ws); world.resize(); };
  const up = () => { window.removeEventListener('pointermove', move); settings.side = side.style.width; saveSettings(); };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true }); e.preventDefault();
});
window.addEventListener('resize', () => Blockly.svgResize(ws));
new ResizeObserver(() => Blockly.svgResize(ws)).observe($('blocklyArea'));

// ---------------------------------------------------------------- Bildschirme (Start, Verbinden, Fliegen, Anleitung)
let screen = 'home';
function go(name) {
  if (screen === 'fly' && name !== 'fly') leaveFly();
  screen = name;
  for (const id of ['home', 'connect', 'fly', 'help']) $(id).hidden = id !== name;
  if (name === 'fly') enterFly();
  if (name === 'editor') { Blockly.svgResize(ws); world.resize(); }
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-go]'); if (t) { e.preventDefault(); go(t.dataset.go); }
  const c = e.target.closest('[data-choose]'); if (c) setMode(c.dataset.choose);
  const h = e.target.closest('.helpNav a'); if (h) { e.preventDefault(); document.querySelector(h.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' }); }
});
setMode('sim');

// ---------------------------------------------------------------- Fliegen: Joysticks, Tastatur, Knöpfe
const stickVal = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } };
function makeStick(el, key) {
  const knob = el.querySelector('.knob');
  let id = null;
  const set = (x, y) => {
    stickVal[key] = { x, y };
    const r = el.clientWidth / 2 - knob.clientWidth / 2;
    knob.style.transform = `translate(${x * r}px, ${-y * r}px)`;
  };
  const move = (e) => {
    const b = el.getBoundingClientRect(); const r = b.width / 2;
    let x = (e.clientX - b.left - r) / r, y = -(e.clientY - b.top - r) / r;
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    set(x, y);
  };
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; el.setPointerCapture(id); move(e); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId === id) { id = null; set(0, 0); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  return set;
}
const setL = makeStick($('stickL'), 'L'), setR = makeStick($('stickR'), 'R');
const keys = new Set();
const FLY_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
document.addEventListener('keydown', (e) => {
  if (screen !== 'fly' || e.target.matches('input, textarea, select')) return;
  const k = e.key.toLowerCase();
  if (FLY_KEYS.includes(k)) { keys.add(k); e.preventDefault(); updateKeySticks(); }
  if (k === ' ') { e.preventDefault(); if (!e.repeat) { const up = mode === 'sim' ? world.drone(flyN()).flying : (flyDrone().status.h || 0) > 0; flyCmd(up ? 'land' : 'takeoff'); } }
});
document.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (keys.delete(k)) updateKeySticks(); });
function updateKeySticks() {
  const has = (k) => (keys.has(k) ? 1 : 0);
  setL(has('d') - has('a'), has('w') - has('s'));
  setR(has('arrowright') - has('arrowleft'), has('arrowup') - has('arrowdown'));
}
const flyN = () => Number($('flyDrone').value);
const flyDrone = () => backend(flyN());
async function flyCmd(c) {
  const n = flyN();
  if (mode === 'real' && !bridge.connected.size) { toast('Keine Drohne verbunden.', true); go('connect'); return; }
  log(`D${n} → ${c}`, 'send');
  const r = String(await flyDrone().exec(c));
  log(`D${n} ← ${r}`, r.startsWith('error') ? 'err' : 'recv');
  if (r.startsWith('error')) toast(explainError(r), true);
}
$('flySpeed').addEventListener('input', (e) => { $('flySpeedVal').textContent = e.target.value + ' %'; });
$('flyTakeoff').addEventListener('click', () => flyCmd('takeoff'));
$('flyLand').addEventListener('click', () => flyCmd('land'));
document.querySelectorAll('[data-flip]').forEach((b) => b.addEventListener('click', () => flyCmd('flip ' + b.dataset.flip)));
$('flyEstop').addEventListener('click', emergencyAll);
$('flyReset').addEventListener('click', () => { world.reset(); log('↺ Simulator zurückgesetzt', 'info'); });
$('flyPhoto').addEventListener('click', () => {
  const url = mode === 'sim' ? world.photo(flyN()) : player.snapshot();
  if (url) addPhoto(url, mode === 'sim' ? 'Simulator' : `Drohne ${flyN()}`); else toast('Noch kein Kamerabild. Zuerst Video starten.', true);
});
$('flyVideo').addEventListener('click', () => {
  if (mode === 'sim') { world.showPip = !world.showPip; return; }
  $('videoBtn').click(); setTimeout(placeFlyView, 300);
});

// Steuerbefehle 10-mal pro Sekunde senden (rc links/rechts, vor/zurück, hoch/runter, drehen)
let rcTimer = null, lastRc = '';
function rcLoop() {
  const sp = Number($('flySpeed').value) / 100;
  const v = (q) => Math.round(Math.max(-1, Math.min(1, q)) * 100 * sp);
  const cmd = `rc ${v(stickVal.R.x)} ${v(stickVal.R.y)} ${v(stickVal.L.y)} ${v(stickVal.L.x)}`;
  if (cmd === lastRc && cmd === 'rc 0 0 0 0') return;
  lastRc = cmd;
  flyDrone().exec(cmd);
}
function placeFlyView() {
  const showCam = mode === 'real' && videoOn;
  $('simView').hidden = showCam; $('camView').hidden = !showCam;
  world.resize();
}
function enterFly() {
  $('flyStage').append($('simView'), $('camView'));
  placeFlyView();
  lastRc = ''; rcTimer = setInterval(rcLoop, 100);
}
function leaveFly() {
  clearInterval(rcTimer); setL(0, 0); setR(0, 0); keys.clear();
  flyDrone().exec('rc 0 0 0 0');
  $('telemetry').before($('simView'), $('camView'));
  showView(mode === 'real' && videoOn ? 'cam' : 'sim');
}
setInterval(() => {
  if (screen !== 'fly') return;
  const s = flyDrone().status || {};
  $('flyTele').textContent = typeof s.bat === 'number' ? `🔋 ${s.bat} %   📏 ${s.h} cm   ⏲ ${s.time} s` : '';
}, 250);

// ---------------------------------------------------------------- Videoaufnahme beim Fliegen
const recorder = new Recorder();
let recTimer = null;
async function toggleRecording() {
  if (!Recorder.supported()) { toast('Dieser Browser kann keine Videos aufnehmen.', true); return; }
  if (!recorder.active) {
    const canvas = mode === 'real' && videoOn ? $('videoCanvas') : world.renderer.domElement;
    try { recorder.start(canvas); } catch (e) { toast('Aufnahme nicht möglich: ' + e.message, true); return; }
    $('flyRec').classList.add('on'); $('flyRec').textContent = '⏹ Aufnahme stoppen'; $('recBadge').hidden = false;
    recTimer = setInterval(() => { const t = recorder.seconds; $('recTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, 250);
    log('⏺ Videoaufnahme läuft', 'info');
  } else {
    clearInterval(recTimer); $('recBadge').hidden = true; $('recTime').textContent = '0:00';
    $('flyRec').classList.remove('on'); $('flyRec').textContent = '⏺ Video aufnehmen';
    const blob = await recorder.stop();
    if (blob && blob.size) {
      const item = await media.add(blob, 'video', mode === 'sim' ? 'Simulator' : `Drohne ${flyN()}`, bridge.available ? '' : null);
      log('🎬 Video gespeichert', 'recv'); announce(item);
    }
  }
}
$('flyRec').addEventListener('click', toggleRecording);

// ---------------------------------------------------------------- Mediathek
let libFilter = 'all', lastItemId = null, libUrls = [], viewerItem = null;
const fmtDate = (t) => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
async function updateCounts() {
  const n = (await media.list()).length;
  document.querySelectorAll('.libCount').forEach((el) => { el.textContent = n ? String(n) : ''; });
}
function updateLastShot(item) {
  const b = $('lastShot'); const img = b.querySelector('img');
  b.classList.toggle('photo', item.type === 'photo');
  img.hidden = item.type !== 'photo';
  if (item.type === 'photo') img.src = URL.createObjectURL(item.blob);
  b.hidden = false; b.dataset.id = item.id;
}
async function renderLibrary(highlight) {
  libUrls.forEach((u) => URL.revokeObjectURL(u)); libUrls = [];
  const items = (await media.list()).filter((m) => libFilter === 'all' || m.type === libFilter);
  const grid = $('libGrid'); grid.textContent = '';
  if (!items.length) {
    const p = document.createElement('p'); p.className = 'libEmpty';
    p.textContent = 'Noch nichts hier. Beim Fliegen mit 📸 Foto oder ⏺ Video aufnehmen, oder im Programm den Block „📸 Foto aufnehmen“ benutzen.';
    grid.append(p); return;
  }
  for (const m of items) {
    const url = URL.createObjectURL(m.blob); libUrls.push(url);
    const b = document.createElement('button'); b.className = 'libItem' + (m.id === highlight ? ' new' : '');
    const el = m.type === 'photo' ? Object.assign(new Image(), { src: url, alt: '' }) : Object.assign(document.createElement('video'), { src: url + '#t=0.3', muted: true, preload: 'metadata', playsInline: true });
    const kind = document.createElement('span'); kind.className = 'kind'; kind.textContent = m.type === 'photo' ? '📸 Foto' : '🎬 Video';
    const meta = document.createElement('div'); meta.className = 'meta';
    const t = document.createElement('b'); t.textContent = fmtDate(m.created);
    const sm = document.createElement('small'); sm.textContent = m.source + (m.savedOnDisk ? ' · auch im Ordner' : '');
    meta.append(t, sm); b.append(el, kind, meta);
    b.addEventListener('click', () => openViewer(m));
    grid.append(b);
    if (m.id === highlight) setTimeout(() => b.scrollIntoView({ block: 'nearest' }), 50);
  }
}
async function openLibrary(highlightId = lastItemId) {
  $('library').hidden = false;
  $('libFolder').hidden = !bridge.available;
  $('libHint').textContent = bridge.available
    ? 'Alles wird hier und zusätzlich im Ordner „DroPro-Medien“ neben der DroPro-Startdatei gespeichert.'
    : 'Fotos und Videos bleiben in diesem Browser gespeichert. Zum Weitergeben antippen und herunterladen.';
  await renderLibrary(highlightId);
}
function closeLibrary() { $('library').hidden = true; closeViewer(); }
function openViewer(m) {
  viewerItem = m;
  const url = URL.createObjectURL(m.blob); libUrls.push(url);
  const box = $('viewerMedia'); box.textContent = '';
  box.append(m.type === 'photo' ? Object.assign(new Image(), { src: url, alt: 'Foto' }) : Object.assign(document.createElement('video'), { src: url, controls: true, autoplay: true, playsInline: true }));
  $('viewerInfo').textContent = `${m.type === 'photo' ? '📸 Foto' : '🎬 Video'} · ${fmtDate(m.created)} · ${m.source}`;
  $('viewerDl').href = url; $('viewerDl').download = m.name;
  $('viewer').hidden = false;
}
function closeViewer() { $('viewer').hidden = true; $('viewerMedia').textContent = ''; viewerItem = null; }
document.addEventListener('click', (e) => { if (e.target.closest('.libOpen')) { e.preventDefault(); openLibrary(e.target.closest('#lastShot') ? $('lastShot').dataset.id : lastItemId); } });
$('libClose').addEventListener('click', closeLibrary);
$('library').addEventListener('click', (e) => { if (e.target === $('library')) closeLibrary(); });
$('viewerClose').addEventListener('click', closeViewer);
$('viewer').addEventListener('click', (e) => { if (e.target === $('viewer')) closeViewer(); });
$('viewerDel').addEventListener('click', async () => {
  if (!viewerItem) return;
  const id = viewerItem.id; closeViewer(); await media.remove(id);
  if ($('lastShot').dataset.id === id) $('lastShot').hidden = true;
  renderLibrary(); toast('Gelöscht');
});
document.querySelectorAll('#libFilter button').forEach((b) => b.addEventListener('click', () => {
  libFilter = b.dataset.f; document.querySelectorAll('#libFilter button').forEach((x) => x.classList.toggle('on', x === b)); renderLibrary();
}));
$('libFolder').addEventListener('click', async () => {
  const j = await (await fetch('/api/media/folder', { method: 'POST' })).json().catch(() => ({}));
  if (j.local) toast('Ordner wird geöffnet: ' + j.path); else toast('Den Ordner gibt es auf dem Laptop: ' + (j.path || 'DroPro-Medien'));
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('library').hidden) { if (!$('viewer').hidden) closeViewer(); else closeLibrary(); } });
media.onChange(updateCounts); updateCounts();

log('Willkommen bei DroPro! Zieh Blöcke zusammen und drücke ▶ Start.', 'info');
