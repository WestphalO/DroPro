// DroPro – 3D-Simulator. Versteht dieselben Textbefehle wie die echte Drohne (Tello SDK),
// damit ein Programm im Simulator und an der Drohne genau gleich läuft.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const DRONE_COLORS = [0x0ea5e9, 0xf97316, 0x22c55e, 0xa855f7, 0xeab308, 0xef4444];
export const PADS = [
  { id: 1, x: 0, z: -1.0 }, { id: 2, x: 0, z: -2.0 }, { id: 3, x: -1.2, z: -2.0 }, { id: 4, x: 1.2, z: -2.0 },
];
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function labelSprite(text, color) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(0.16, 0.16, 1); return s;
}

function padTexture(id) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#111827'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#fbbf24'; g.lineWidth = 10; g.strokeRect(12, 12, 232, 232);
  // Pfeil zeigt die x-Richtung des Pads
  g.fillStyle = '#fbbf24'; g.beginPath(); g.moveTo(128, 30); g.lineTo(165, 85); g.lineTo(91, 85); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(id), 128, 158);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildDroneMesh(color) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const accent = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.13), bodyMat); body.position.y = 0.03; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.09), accent); top.position.y = 0.055; g.add(top);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x0ea5e9, emissiveIntensity: 0.6 }));
  eye.position.set(0, 0.03, -0.068); g.add(eye);
  g.userData.rotors = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.1), dark);
    arm.position.set(sx * 0.045, 0.035, sz * 0.045); arm.rotation.y = sx * sz * Math.PI / 4; g.add(arm);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.005, 6, 24), accent);
    guard.rotation.x = Math.PI / 2; guard.position.set(sx * 0.08, 0.04, sz * 0.08); g.add(guard);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.003, 0.012), dark);
    rotor.position.set(sx * 0.08, 0.05, sz * 0.08); g.add(rotor); g.userData.rotors.push(rotor);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02), dark); leg.position.set(sx * 0.035, 0.01, sz * 0.045); g.add(leg);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildTeddy() {
  const fur = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 1 });
  const light = new THREE.MeshStandardMaterial({ color: 0xd9b07c, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f1308, roughness: 0.4 });
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
  };
  const limb = (r, len, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat); m.castShadow = true; return m; };
  const g = new THREE.Group();
  g.add(ball(0.13, fur, 0, 0.17, 0, 1, 1.15, 0.9));            // Körper
  g.add(ball(0.085, light, 0, 0.15, 0.085, 1, 1.2, 0.55));      // Bauch
  for (const sx of [-1, 1]) {
    const leg = limb(0.05, 0.08, fur); leg.rotation.x = Math.PI / 2; leg.position.set(sx * 0.08, 0.05, 0.1); g.add(leg);
    g.add(ball(0.04, light, sx * 0.08, 0.05, 0.17, 1, 1, 0.4)); // Fußsohle
    const arm = limb(0.038, 0.1, fur); arm.position.set(sx * 0.13, 0.17, 0.05); arm.rotation.set(-0.5, 0, sx * 0.35); g.add(arm);
  }
  const head = new THREE.Group(); head.position.set(0, 0.28, 0.01);
  head.rotation.x = 0; // Kopf aufrecht
  head.add(ball(0.1, fur, 0, 0.09, 0));
  head.add(ball(0.045, light, 0, 0.065, 0.085, 1, 0.85, 0.8));  // Schnauze
  head.add(ball(0.017, dark, 0, 0.085, 0.122));                 // Nase
  for (const sx of [-1, 1]) {
    head.add(ball(0.012, dark, sx * 0.036, 0.12, 0.084));        // Augen
    head.add(ball(0.04, fur, sx * 0.075, 0.17, -0.01, 1, 1, 0.5)); // Ohren
    head.add(ball(0.024, light, sx * 0.075, 0.17, 0.008, 1, 1, 0.3));
  }
  g.add(head);
  // Zettel mit „Hallo“ an einer Schnur um den Hals
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const cx = c.getContext('2d');
  cx.fillStyle = '#fffdf5'; cx.fillRect(0, 0, 256, 160);
  cx.strokeStyle = '#d6cfc0'; cx.lineWidth = 6; cx.strokeRect(3, 3, 250, 154);
  cx.fillStyle = '#b91c1c'; cx.beginPath(); cx.arc(128, 18, 7, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = '#1e3a8a'; cx.font = 'bold 70px "Comic Sans MS", "Segoe Print", cursive'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText('Hallo', 128, 92);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.0875), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  sign.position.set(0, 0.2, 0.14); sign.rotation.x = -0.18; sign.castShadow = true; g.add(sign);
  const string = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6), string);
    cord.position.set(sx * 0.03, 0.265, 0.115); cord.rotation.set(-0.6, 0, sx * 0.55); g.add(cord);
  }
  return g;
}

class SimDrone {
  constructor(world, n) {
    this.world = world; this.n = n;
    this.color = DRONE_COLORS[(n - 1) % DRONE_COLORS.length];
    this.mesh = buildDroneMesh(this.color);
    this.label = labelSprite(String(n), this.color); this.label.position.y = 0.18; this.mesh.add(this.label);
    this.cam = new THREE.PerspectiveCamera(70, 4 / 3, 0.02, 60); this.cam.position.set(0, 0.03, -0.07); this.mesh.add(this.cam);
    world.scene.add(this.mesh);
    this.trailGeom = new THREE.BufferGeometry(); this.trailPts = [];
    this.trailGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2000 * 3), 3));
    this.trail = new THREE.Line(this.trailGeom, new THREE.LineBasicMaterial({ color: this.color, transparent: true, opacity: 0.7 }));
    world.scene.add(this.trail);
    this.reset();
  }

  reset() {
    this.home = new THREE.Vector3((this.n - 1) * 0.6, 0, 0);
    this.pos = this.home.clone(); this.yaw = 0; this.flipAngle = 0; this.flipAxis = 'x';
    this.flying = false; this.crashed = false; this.motion = null; this.speed = 100; this.rc = null;
    this.bat = this.world.settings.battery; this.flightTime = 0; this.padsOn = false; this.tilt = { p: 0, r: 0 };
    this.trailPts = []; this.trailGeom.setDrawRange(0, 0);
    this.sdk = false;
    this.applyPose();
  }

  // ---------------------------------------------------------------- Status wie bei der echten Drohne
  get status() {
    const pad = this.padsOn && this.flying ? this.detectPad() : null;
    const h = Math.round(this.pos.y * 100);
    const s = { mid: pad ? pad.id : -1, x: 0, y: 0, z: 0, pitch: Math.round(this.tilt.p), roll: Math.round(this.tilt.r),
      yaw: Math.round(((this.yaw + 180) % 360 + 360) % 360 - 180), templ: 40 + Math.round(this.flightTime / 30), temph: 42 + Math.round(this.flightTime / 25),
      tof: this.flying ? Math.max(10, h) : 10, h: this.flying ? h : 0, bat: Math.round(this.bat), time: Math.round(this.flightTime) };
    if (pad) {
      // Pad-Koordinaten: x in Pfeilrichtung (Welt -z), y nach links (Welt -x), z nach oben
      s.x = Math.round((pad.z - this.pos.z) * 100); s.y = Math.round((pad.x - this.pos.x) * 100); s.z = h;
    }
    return s;
  }

  detectPad() {
    if (this.pos.y < 0.3 || this.pos.y > 1.2) return null;
    for (const p of PADS) if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.3) return p;
    return null;
  }

  dirVectors() {
    const t = rad(this.yaw);
    return { fwd: new THREE.Vector3(Math.sin(t), 0, -Math.cos(t)), right: new THREE.Vector3(Math.cos(t), 0, Math.sin(t)), up: new THREE.Vector3(0, 1, 0) };
  }

  // ---------------------------------------------------------------- Befehl ausführen (Text rein, Antwort raus)
  exec(cmd) {
    const [c, ...a] = cmd.trim().split(/\s+/);
    const n = a.map(Number);
    const err = (m) => Promise.resolve('error ' + m);
    if (this.crashed && c !== 'command' && !c.endsWith('?')) return err('Die Drohne ist abgestürzt. Drücke "Zurücksetzen".');
    if (c === 'command') { this.sdk = true; return Promise.resolve('ok'); }
    if (c.endsWith('?')) {
      const st = this.status;
      const map = { 'battery?': st.bat, 'speed?': this.speed, 'time?': st.time + 's', 'height?': (st.h / 10) + 'dm', 'temp?': st.templ + '~' + st.temph + 'C', 'tof?': st.tof * 10 + 'mm', 'sdk?': '30', 'sn?': 'SIM00000' + this.n };
      return Promise.resolve(String(map[c] ?? 'unknown command: ' + c));
    }
    const needAir = ['up', 'down', 'left', 'right', 'forward', 'back', 'cw', 'ccw', 'flip', 'go', 'curve'];
    if (needAir.includes(c) && !this.flying) return err('Die Drohne ist nicht in der Luft. Zuerst abheben!');
    const { fwd, right, up } = this.dirVectors();
    switch (c) {
      case 'takeoff':
        if (this.flying) return Promise.resolve('ok');
        if (this.bat < 10) return err('Akku zu schwach zum Starten');
        this.flying = true;
        return this.animateTo(this.pos.clone().setY(0.8), 2.5);
      case 'land':
        if (!this.flying) return Promise.resolve('ok');
        return this.animateTo(this.pos.clone().setY(0), Math.max(1.5, this.pos.y * 2.5)).then((r) => { this.flying = false; return r; });
      case 'emergency':
        this.motion = null; this.flying = false; this.fallFrom = this.pos.y;
        return this.animateTo(this.pos.clone().setY(0), Math.sqrt(2 * this.pos.y / 9.81) + 0.01, 'fall');
      case 'stop': this.motion = null; return Promise.resolve('ok');
      case 'speed':
        if (!(n[0] >= 10 && n[0] <= 100)) return err('Geschwindigkeit muss zwischen 10 und 100 liegen');
        this.speed = n[0]; return Promise.resolve('ok');
      case 'mon': this.padsOn = true; return Promise.resolve('ok');
      case 'moff': this.padsOn = false; return Promise.resolve('ok');
      case 'mdirection': return Promise.resolve('ok');
      case 'streamon': case 'streamoff': return Promise.resolve('ok');
      case 'up': case 'down': case 'left': case 'right': case 'forward': case 'back': {
        const d = n[0];
        if (!(d >= 20 && d <= 500)) return err('Strecke muss zwischen 20 und 500 cm liegen');
        const vec = { up, down: up.clone().negate(), right, left: right.clone().negate(), forward: fwd, back: fwd.clone().negate() }[c];
        const target = this.pos.clone().addScaledVector(vec, d / 100);
        return this.animateTo(target, d / this.speed + 0.5, c);
      }
      case 'cw': case 'ccw': {
        if (!(n[0] >= 1 && n[0] <= 360)) return err('Winkel muss zwischen 1 und 360 Grad liegen');
        return this.animateYaw(this.yaw + (c === 'cw' ? n[0] : -n[0]), n[0] / 90 + 0.3);
      }
      case 'flip':
        if (this.bat < 50) return err('Akku unter 50 %: Salto nicht möglich');
        if (this.pos.y < 0.5) return err('Zu niedrig für einen Salto');
        return this.animateFlip(a[0]);
      case 'go': {
        const [x, y, z, s] = n; const mid = a[4];
        if (![x, y, z].every((q) => q >= -500 && q <= 500)) return err('x, y und z müssen zwischen -500 und 500 liegen');
        if ([x, y, z].every((q) => Math.abs(q) <= 20)) return err('Ziel zu nah: mindestens ein Wert muss über 20 liegen');
        if (!(s >= 10 && s <= 100)) return err('Geschwindigkeit muss zwischen 10 und 100 liegen');
        let target;
        if (mid) {
          const id = Number(mid.slice(1));
          const pad = this.detectPad();
          if (!this.padsOn) return err('Missionpad-Erkennung ist ausgeschaltet');
          if (!pad || pad.id !== id) return err(`Missionpad ${id} wird gerade nicht erkannt`);
          target = new THREE.Vector3(pad.x - y / 100, z / 100, pad.z - x / 100);
        } else {
          target = this.pos.clone().addScaledVector(fwd, x / 100).addScaledVector(right, -y / 100).addScaledVector(up, z / 100);
        }
        return this.animateTo(target, this.pos.distanceTo(target) * 100 / s + 0.5, 'go');
      }
      case 'curve': {
        const [x1, y1, z1, x2, y2, z2, s] = n;
        if (!(s >= 10 && s <= 60)) return err('Kurven-Geschwindigkeit muss zwischen 10 und 60 liegen');
        const P = (x, y, z) => this.pos.clone().addScaledVector(fwd, x / 100).addScaledVector(right, -y / 100).addScaledVector(up, z / 100);
        const p0 = this.pos.clone(), p1 = P(x1, y1, z1), p2 = P(x2, y2, z2);
        if (p0.distanceTo(p2) < 0.2) return err('Kurve zu klein');
        const ctrl = p1.clone().multiplyScalar(2).sub(p0.clone().add(p2).multiplyScalar(0.5));
        const curve = new THREE.QuadraticBezierCurve3(p0, ctrl, p2);
        return this.startMotion({ kind: 'curve', curve, dur: curve.getLength() * 100 / s + 0.5 });
      }
      case 'rc': {
        // Handsteuerung: links/rechts, vor/zurück, hoch/runter, drehen (je -100 bis 100)
        const c4 = n.slice(0, 4).map((q) => (Number.isFinite(q) ? Math.max(-100, Math.min(100, q)) : 0));
        this.rc = { lr: c4[0], fb: c4[1], ud: c4[2], yaw: c4[3] };
        return Promise.resolve('ok');
      }
      default: return err('Unbekannter Befehl: ' + c);
    }
  }

  animateTo(target, dur, kind = 'move') { return this.startMotion({ kind, from: this.pos.clone(), to: target, dur }); }
  animateYaw(to, dur) { return this.startMotion({ kind: 'yaw', fromYaw: this.yaw, toYaw: to, dur }); }
  animateFlip(dir) { return this.startMotion({ kind: 'flip', dir, dur: 1.1, from: this.pos.clone() }); }

  startMotion(m) {
    return new Promise((resolve) => { m.t = 0; m.resolve = resolve; this.motion = m; });
  }

  crash(reason) {
    if (this.crashed) return;
    this.crashed = true; this.flying = false;
    const m = this.motion; this.motion = null;
    if (m) m.resolve('error Absturz: ' + reason);
    this.world.onEvent?.({ type: 'crash', drone: this.n, reason });
    this.startMotion({ kind: 'fall', from: this.pos.clone(), to: this.pos.clone().setY(0), dur: Math.sqrt(2 * this.pos.y / 9.81) + 0.05 });
  }

  update(dt) {
    if (this.flying) { this.flightTime += dt; this.bat = Math.max(0, this.bat - dt * 0.12); }
    if (this.flying && this.bat <= 5 && !this.lowBatLanding) {
      this.lowBatLanding = true; this.world.onEvent?.({ type: 'warn', drone: this.n, reason: 'Akku fast leer, die Drohne landet automatisch.' });
    }
    const m = this.motion;
    this.tilt.p *= 0.9; this.tilt.r *= 0.9; this.flipAngle = 0;
    if (m) {
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      const e = m.kind === 'fall' ? k * k : ease(k);
      if (m.kind === 'yaw') this.yaw = m.fromYaw + (m.toYaw - m.fromYaw) * e;
      else if (m.kind === 'curve') this.pos.copy(m.curve.getPoint(e));
      else if (m.kind === 'flip') {
        this.flipAngle = Math.PI * 2 * ease(k); this.flipAxis = m.dir;
        this.pos.copy(m.from); this.pos.y = m.from.y + Math.sin(k * Math.PI) * 0.25;
      } else {
        this.pos.lerpVectors(m.from, m.to, e);
        if (m.kind !== 'fall') {
          const tiltAmt = Math.sin(k * Math.PI) * 12;
          if (m.kind === 'forward') this.tilt.p = -tiltAmt; else if (m.kind === 'back') this.tilt.p = tiltAmt;
          else if (m.kind === 'left') this.tilt.r = -tiltAmt; else if (m.kind === 'right') this.tilt.r = tiltAmt;
        }
      }
      if (k >= 1) { this.motion = null; m.resolve(m.kind === 'fall' ? 'ok' : 'ok'); }
    }
    // Handsteuerung (rc), nur wenn gerade kein anderer Flugbefehl läuft
    const rc = this.rc;
    if (rc && this.flying && !this.motion && !this.crashed) {
      const { fwd, right } = this.dirVectors();
      this.pos.addScaledVector(right, (rc.lr / 100) * 1.2 * dt).addScaledVector(fwd, (rc.fb / 100) * 1.2 * dt);
      this.pos.y = Math.max(0.2, this.pos.y + (rc.ud / 100) * 0.8 * dt);
      this.yaw += (rc.yaw / 100) * 100 * dt;
      this.tilt.p = -rc.fb * 0.15; this.tilt.r = rc.lr * 0.15;
    }
    // Wände und Decke des Raums
    const R = this.world.room;
    if (this.flying && !this.crashed) {
      if (Math.abs(this.pos.x) > R.w / 2 - 0.08 || Math.abs(this.pos.z) > R.d / 2 - 0.08) this.crash('Die Drohne ist gegen die Wand geflogen.');
      else if (this.pos.y > R.h - 0.06) this.crash('Die Drohne ist an die Decke gestoßen.');
    }
    // Wie die echte Drohne: nicht tiefer als 20 cm sinken (der Abstandssensor bremst)
    if (this.flying && ['down', 'go', 'curve'].includes(this.motion?.kind) && this.pos.y < 0.2) {
      this.pos.y = 0.2; const mm = this.motion; this.motion = null; mm.resolve('ok');
    }
    this.applyPose(dt);
    // Flugspur
    if (this.flying) {
      const last = this.trailPts[this.trailPts.length - 1];
      if (!last || last.distanceTo(this.pos) > 0.03) {
        this.trailPts.push(this.pos.clone().add(new THREE.Vector3(0, 0.03, 0)));
        if (this.trailPts.length > 2000) this.trailPts.shift();
        const attr = this.trailGeom.attributes.position;
        this.trailPts.forEach((q, i) => attr.setXYZ(i, q.x, q.y, q.z));
        attr.needsUpdate = true; this.trailGeom.setDrawRange(0, this.trailPts.length); this.trailGeom.computeBoundingSphere();
      }
    }
  }

  applyPose(dt = 0) {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.y = -rad(this.yaw);
    let px = rad(this.tilt.p), rz = -rad(this.tilt.r);
    if (this.flipAngle) {
      if (this.flipAxis === 'f') px -= this.flipAngle; else if (this.flipAxis === 'b') px += this.flipAngle;
      else if (this.flipAxis === 'l') rz += this.flipAngle; else rz -= this.flipAngle;
    }
    this.mesh.rotation.x = px; this.mesh.rotation.z = rz;
    const spin = this.flying || this.motion ? 60 : 0;
    this.mesh.userData.rotors.forEach((r, i) => { r.rotation.y += spin * dt * (i % 2 ? 1 : -1); });
  }
}

export class SimWorld {
  constructor(container, settings = {}) {
    this.container = container;
    this.settings = { battery: 100, timeScale: 1, ...settings };
    this.room = { w: 8, d: 8, h: 3 };
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbeafe);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
    this.camera.position.set(1.9, 1.7, 2.1);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.1, 0.5, -0.9); this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.update();
    this.buildRoom();
    this.drones = [];
    this.showPip = true;
    this.last = performance.now();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
    const loop = () => { requestAnimationFrame(loop); this.tick(); };
    loop();
  }

  buildRoom() {
    const { w, d, h } = this.room;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 2); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    const grid = new THREE.GridHelper(w, w * 2, 0x94a3b8, 0xcbd5e1); grid.position.y = 0.002; this.scene.add(grid);
    // Durchsichtige Wände zeigen die Raumgrenze
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: 0x60a5fa }));
    edges.position.y = h / 2; this.scene.add(edges);
    for (const [px, pz, ry, ww] of [[0, -d / 2, 0, w], [0, d / 2, 0, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, Math.PI / 2, d]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), wallMat); m.position.set(px, h / 2, pz); m.rotation.y = ry; this.scene.add(m);
    }
    // Startfeld und Missionpads
    const startMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35 });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), startMat); s.rotation.x = -Math.PI / 2; s.position.set(i * 0.6, 0.003, 0); this.scene.add(s);
    }
    for (const p of PADS) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: padTexture(p.id) }));
      m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.004, p.z); m.receiveShadow = true; this.scene.add(m);
    }
    // Ein paar Hindernisse zur Orientierung (Tisch, Kiste)
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0xfbbf24 }));
    box.position.set(-2.5, 0.3, -2.5); box.castShadow = box.receiveShadow = true; this.scene.add(box);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 12, 48), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    ring.position.set(0, 1.0, -3.2); ring.castShadow = true; this.scene.add(ring);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    pole.position.set(0, 0.3, -3.2); this.scene.add(pole);
    // Teddybär in der hinteren Ecke (hinter dem Startfeld), sitzt mit gesenktem Kopf
    const teddy = buildTeddy(); teddy.position.set(-3.3, 0, 3.3);
    teddy.rotation.y = Math.atan2(3.3, -3.3); this.scene.add(teddy);
    // Hindernisse, an denen die Drohne abstürzt (Mitte x/z, Radius, Höhe)
    this.obstacles = [
      { x: -2.5, z: -2.5, r: 0.42, h: 0.6, name: 'die Kiste' },
      { x: -3.3, z: 3.3, r: 0.3, h: 0.5, name: 'den Teddybären' },
    ];
  }

  drone(n) {
    while (this.drones.length < n) this.drones.push(new SimDrone(this, this.drones.length + 1));
    return this.drones[n - 1];
  }

  reset() { for (const d of this.drones) { d.motion?.resolve('error Abgebrochen'); d.lowBatLanding = false; d.reset(); } }

  resize() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  tick() {
    const now = performance.now(); const dt = Math.min(0.05, (now - this.last) / 1000) * this.settings.timeScale; this.last = now;
    for (const d of this.drones) d.update(dt);
    for (const d of this.drones) {
      if (!d.flying) continue;
      for (const o of this.obstacles) if (d.pos.y < o.h && Math.hypot(d.pos.x - o.x, d.pos.z - o.z) < o.r) d.crash(`Die Drohne ist gegen ${o.name} geflogen.`);
    }
    // Zusammenstöße zwischen Drohnen
    for (let i = 0; i < this.drones.length; i++) for (let j = i + 1; j < this.drones.length; j++) {
      const a = this.drones[i], b = this.drones[j];
      if ((a.flying || b.flying) && a.pos.distanceTo(b.pos) < 0.2) { a.crash(`Zusammenstoß mit Drohne ${b.n}.`); b.crash(`Zusammenstoß mit Drohne ${a.n}.`); }
    }
    this.controls.update();
    const r = this.renderer; const W = r.domElement.width / r.getPixelRatio(), H = r.domElement.height / r.getPixelRatio();
    r.setScissorTest(false); r.setViewport(0, 0, W, H); r.render(this.scene, this.camera);
    const d1 = this.drones[0];
    if (this.showPip && d1) {
      const pw = Math.round(Math.min(220, W * 0.32)), ph = Math.round(pw * 0.75);
      this.pipRect = { x: W - pw - 10, y: 10, w: pw, h: ph };
      d1.label.visible = false;
      // weißer Rahmen, dann das Bild der Drohnenkamera
      r.setScissorTest(true); r.setScissor(W - pw - 13, H - ph - 13, pw + 6, ph + 6);
      r.setClearColor(0xffffff); r.clear(); r.setClearColor(0x000000, 0);
      r.setScissor(W - pw - 10, H - ph - 10, pw, ph); r.setViewport(W - pw - 10, H - ph - 10, pw, ph);
      r.render(this.scene, d1.cam);
      r.setScissorTest(false); d1.label.visible = true;
    }
  }

  // Foto aus der Drohnenkamera
  photo(n) {
    const d = this.drone(n);
    const c = document.createElement('canvas'); c.width = 640; c.height = 480;
    const r = this.renderer; const size = new THREE.Vector2(); r.getSize(size);
    const pr = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(640, 480, false);
    d.label.visible = false; d.cam.aspect = 4 / 3; d.cam.updateProjectionMatrix();
    r.setScissorTest(false); r.setViewport(0, 0, 640, 480); r.render(this.scene, d.cam);
    c.getContext('2d').drawImage(r.domElement, 0, 0);
    d.label.visible = true; r.setPixelRatio(pr); r.setSize(size.x, size.y, false); this.resize();
    return c.toDataURL('image/jpeg', 0.9);
  }

  resetView() { this.camera.position.set(1.9, 1.7, 2.1); this.controls.target.set(0.1, 0.5, -0.9); }
}
