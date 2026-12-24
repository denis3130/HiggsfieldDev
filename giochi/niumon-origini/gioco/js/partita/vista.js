// La camera: dietro le spalle, di lato quando si mira, larga in lotta, agganciata al Guardiano, libera nei filmati.
import * as THREE from '../../vendor/three.module.min.js';
import { altezza } from '../mondo/mappa.js';
import { lim, mix, giraVerso, angolo } from './tempo.js';
import { Cinema } from './cinema.js';

export class Vista {
  constructor(G) { this.G = G; this.cam = new THREE.PerspectiveCamera(50, 1.77, 0.1, 1500); this.yaw = 0; this.pitch = 0.26; this.dist = 5.2; this.d = 5.2; this.fov = 50; this.p = new THREE.Vector3(0, 6, 130); this.lato = 0; this.trema = 0; this.regia = null; this.fermo = 9; this.pivot = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.guarda = new THREE.Vector3(); this.mescola = 1; this.p0 = new THREE.Vector3(); this.g0 = new THREE.Vector3(); this.f0 = 50; this.asp = 1.77; this.sx = this.sy = 0; this.bassa = false; this.cinema = new Cinema(G, this); this.tt = 0; this.sfoca = 0; }
  forma(w, h) { this.asp = w / h; this.bassa = innerHeight < 520 && this.asp > 1; this.cam.aspect = this.asp; this.cam.updateProjectionMatrix(); }
  // quanto far scivolare l'immagine in lotta: dipende da quanto spazio lascia il pannello delle mosse (s = dove comincia, k = quanto e' alto)
  scarto() { const w = innerWidth, h = innerHeight; let q = this.pannello; if (!q || q.w !== w || q.h !== h) q = this.asp < 1 && w <= 1100 ? { s: 0, k: 281 / h } : this.bassa ? { s: 0.53 - 8 / w, k: 250 / h } : { s: 1 - (14 + Math.max(Math.min(440, w - 372), Math.min(560, w / 2))) / w, k: 290 / h }; if (this.asp < 1) return [0, lim(0.31 + (q.k - 0.37) * 0.6, 0.26, 0.42)]; const e = lim((q.k - 0.36) / 0.14), v = e * e * (3 - 2 * e); return [mix(0.16, Math.max(0.16, (w < 900 && !this.bassa ? 0.98 : 0.93) - q.s), v), mix(0.10, 0.02, v)]; }
  // fov verticale: in verticale si allarga per non stringere troppo ai lati
  _fov(f) { if (this.asp >= 1.25) return f; const o = 2 * Math.atan(Math.tan((f * Math.PI) / 360) * 1.25); return Math.min(74, (2 * Math.atan(Math.tan(o / 2) / Math.max(this.asp, 0.62)) * 180) / Math.PI * 0.86); }
  scossa(q) { if (this.G.s?.opz?.scossa !== false) this.trema = Math.min(0.5, Math.max(this.trema, q)); }
  avanti(o = new THREE.Vector3()) { return o.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  // da un filmato al gioco e viceversa senza strappi
  passa(dur = 0.6) { this.p0.copy(this.cam.position); this.g0.copy(this.guarda); this.f0 = this.fovOra || this.fov; this.mescola = 0; this.durMescola = dur; }
  inquadra(fn, dur = 0.6) { this.passa(dur); this.regia = fn; }
  libera(dur = 0.6) { if (!this.regia) return; this.passa(dur); this.regia = null; }
  // da quale lato si vede meglio una lotta: meno alberi e rocce in mezzo, e meno strada per la camera
  latoLibero(a, b) { const G = this.G, dir = Math.atan2(a.x - b.x, a.z - b.z), sep = Math.hypot(a.x - b.x, a.z - b.z), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.8, z: (a.z + b.z) / 2 }, voto = (l) => { const y = dir + l * (this.asp < 1 ? 0.42 : 0.72), d = 4.4 + sep * (this.asp < 1 ? 1.15 : 0.72), c = { x: m.x + Math.sin(y) * d, y: m.y + 1.2, z: m.z + Math.cos(y) * d }; let v = Math.abs(angolo(y - this.yaw)) * 0.3; for (const t of [m, { ...b, y: b.y + 0.6 }, { ...a, y: a.y + 0.6 }]) if (G.mondo.ost.raggio(c, t, 0.45).chi) v += 1; if (altezza(c.x, c.z) > c.y - 0.2) v += 2; return v; }; return voto(1) <= voto(-1) ? 1 : -1; }
  dietro(giro, pitch = 0.24) { this.yaw = giro + Math.PI; this.pitch = pitch; }
  aggiorna(dt) {
    const G = this.G, E = G.eroe, I = G.in, k = (v) => 1 - Math.exp(-dt * v); let gx = I.gx, gy = I.gy; if (!G.puoVoltare()) gx = gy = 0; const mira = E.mira > 0.5; if (mira) { gx *= 0.72; gy *= 0.72; if (G.lanci.bersaglio && I.tocco) { gx *= 0.6; gy *= 0.6; } }
    this.fermo = Math.abs(gx) + Math.abs(gy) > 0.0005 ? 0 : this.fermo + dt; this.yaw = angolo(this.yaw - gx); this.pitch = lim(this.pitch + gy, -0.55, 1.15);
    let dist = 5.5, fov = 50, lato = 0, alto = 1.72 - 0.42 * E.pBasso; const P = this.pivot.copy(E.pos); if (E.cavallo) { dist = 7.2; alto = 2.5; fov = 53 + 5 * lim(E.vel / 12); } else if (E.vel > 5.4) fov = 53;
    const L = G.lotta, B = G.boss;
    const cine = L.attiva && L.a && L.b && !this.regia; let fc = 0; this.tt += dt;
    this.cinema.comparse(dt, cine); if (cine) fc = this.cinema.passo(dt, gx, gy);
    else if (B.attivo && B.pos && !mira) { const dx = B.pos.x - E.pos.x, dz = B.pos.z - E.pos.z, l = Math.hypot(dx, dz) || 1; if (this.fermo > 0.9) { this.yaw = giraVerso(this.yaw, Math.atan2(-dx, -dz), k(3.4)); this.pitch = mix(this.pitch, 0.10 - lim(1 - l / 11) * 0.07, k(2)); } const s = Math.min(3.0, l * 0.22) / l; P.x += dx * s; P.z += dz * s; lato = this.asp < 0.9 ? 0.35 : 1.15; dist = 6.6; alto = 1.55 + lim(1 - l / 13) * 0.75; fov = 58; }
    if (mira) { const st = this.asp < 0.9; lato = st ? 0.40 : 0.62; dist = E.cavallo ? 4.4 : st ? 3.5 : 2.55; alto = E.cavallo ? 2.35 : 1.42 - 0.34 * E.pBasso; fov = 44; P.copy(E.pos); }
    const v = mira ? 16 : 11; this.lato = mix(this.lato, lato, k(12)); this.fov = mix(this.fov, fov, k(8)); P.y += alto; this.p.x = mix(this.p.x, P.x, k(v * 1.6)); this.p.z = mix(this.p.z, P.z, k(v * 1.6)); this.p.y = mix(this.p.y, P.y, k(v * 0.8)); if (this.p.distanceTo(P) > 14) this.p.copy(P);
    const cy = Math.cos(this.pitch), sy = Math.sin(this.pitch), vx = Math.sin(this.yaw) * cy, vz = Math.cos(this.yaw) * cy, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), X = this.p.x + rx * this.lato, Z = this.p.z + rz * this.lato;
    // il terreno non deve mai coprire la vista: prima la camera si alza, e solo se non basta si avvicina
    const vita = this.p.y - alto + (E.cavallo ? 1.3 : 0.8), serve = (D) => { let su = 0; const y = this.p.y + sy * D; for (let i = 1; i <= 10; i++) { const d = (D * i) / 10, h = Math.max(altezza(X + vx * d, Z + vz * d) + 0.32, 0.25); su = Math.max(su, vita + ((h - vita) * D) / d - y); } return su; }, tetto = (D) => 0.6 * D + 0.3;
    let lib = dist, su = serve(dist); while (su > tetto(lib) && lib > 1.3) { lib -= dist * 0.1; su = serve(lib); } su = Math.min(su, tetto(lib)); this.d = lib < this.d ? mix(this.d, lib, k(26)) : mix(this.d, lib, k(5)); this.alza = mix(this.alza || 0, su, k(su > (this.alza || 0) ? 20 : 4));
    this.pos.set(X + vx * this.d, this.p.y + sy * this.d + this.alza, Z + vz * this.d); this.pos.y = Math.max(this.pos.y, altezza(this.pos.x, this.pos.z) + 0.3, 0.3); this.guarda.set(X, this.p.y, Z); let f = this.fov; if (cine) { this.pos.copy(this.cinema.pos); this.guarda.copy(this.cinema.guarda); }
    if (this.regia) { const r = this.regia(dt, this) || {}; if (r.pos) this.pos.copy(r.pos); if (r.guarda) this.guarda.copy(r.guarda); f = r.fov || 46; if (!r.sotto) this.pos.y = Math.max(this.pos.y, altezza(this.pos.x, this.pos.z) + 0.25); this.rf = r.fuoco; }
    // la lente: in lotta decide il Cinema, altrove si allarga da sola sui telefoni dritti
    const lente = cine ? fc : this._fov(f); if (this.mescola < 1) { this.mescola = Math.min(1, this.mescola + dt / this.durMescola); const t = this.mescola, e = t * t * (3 - 2 * t); this.cam.position.lerpVectors(this.p0, this.pos, e); this.guarda.lerpVectors(this.g0, this.guarda, e); f = mix(this.f0, lente, e); } else { this.cam.position.copy(this.pos); f = lente; } this.fovOra = f;
    // la scossa: un tremito che gira anche un poco, non un rumore a caso
    const T = this.trema; this.cam.lookAt(this.guarda); if (T > 0.001) { const t = this.tt; this.cam.translateX(Math.sin(t * 71) * T * 0.34 + Math.sin(t * 113 + 1) * T * 0.16); this.cam.translateY(Math.sin(t * 83 + 2) * T * 0.34 + Math.sin(t * 127) * T * 0.14); this.cam.rotateZ(Math.sin(t * 59 + 1) * T * 0.05); this.trema *= Math.exp(-dt * 8); } this.cam.fov = f; this.cam.updateProjectionMatrix();
    // l'immagine scivola quel che serve a non finire sotto i pannelli
    const c = this.cinema.s, km = this.mescola < 1 ? k(9) : 1, tx = cine ? c.sx : 0, ty = cine ? c.sy : G.ui.nelDialogo && this.bassa && !B.finendo ? 0.2 : 0; this.sx = mix(this.sx, tx, cine ? km : k(5)); this.sy = mix(this.sy, ty, cine ? km : k(5)); if (Math.abs(this.sx) + Math.abs(this.sy) > 0.001) { const m = this.cam.projectionMatrix.elements; m[8] += this.sx; m[9] -= this.sy; this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); } this.cam.updateMatrixWorld();
    // l'obiettivo: chi conta e' nitido, il resto si scioglie
    const u = G.motore.p.sfoca.uniforms.uFuoco.value; let vuole = 0; if (cine) { const q = this.cinema.fuoco; vuole = 1; u.x = q.d; u.y = q.m; } else if (this.regia && this.rf) { vuole = this.rf[1] ?? 1; u.x = this.cam.position.distanceTo(this.guarda); u.y = this.rf[0]; } else if (mira) { vuole = 0.35; const w = G.lanci.bersaglio; u.x = mix(u.x, w?.centro ? w.centro.distanceTo(this.cam.position) : 9, k(8)); u.y = Math.max(2.5, u.x - 2); } this.sfoca = mix(this.sfoca, vuole, k(vuole > this.sfoca ? 7 : 4)); u.z = this.sfoca * 0.95; u.w = this.sfoca > 0.02 ? Math.min(1, this.sfoca * 3) : 0;
  }
}
