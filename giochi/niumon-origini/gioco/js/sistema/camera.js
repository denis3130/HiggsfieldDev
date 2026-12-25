// La camera: dietro le spalle, agganciata al nemico, o in mano alla regia nei filmati.
import * as THREE from '../../vendor/three.module.min.js';
import { U } from '../motore/comune.js';
import { V3, lim, mix, avv, lisc } from './combattente.js';

const PI = Math.PI, H = Math.hypot;
export class Camera {
  constructor(G) { this.G = G; this.cam = new THREE.PerspectiveCamera(50, 1.77, 0.08, 1500); this.yaw = 0; this.pitch = 0.16; this.p = V3(); this.pos = V3(0, 2, 5); this.guarda = V3(); this.d = 4.4; this.lato = 0.4; this.alza = 0; this.fov = 50; this.trema = 0; this.bot = 0; this.asp = 1.77; this.fermo = 9; this.tt = 0; this.regia = null; this.mescola = 1; this.durM = 0.6; this.p0 = V3(); this.g0 = V3(); this.f0 = 50; this.sfoca = 0; this.riempi = 0; this.incl = 0; this.nuovo = true; this.sotto = 0; }
  forma(w, h) { this.asp = w / h; this.cam.aspect = this.asp; this.cam.updateProjectionMatrix(); }
  // l'angolo e' verticale: sul telefono dritto si allarga, per non stringere ai lati
  lente(f) { if (this.asp >= 1.25) return f; const o = 2 * Math.atan(Math.tan((f * PI) / 360) * 1.25); return Math.min(76, (2 * Math.atan(Math.tan(o / 2) / Math.max(this.asp, 0.6)) * 180) / PI * 0.86); }
  scossa(q) { if (this.G.s.p.opz.scossa !== false) this.trema = Math.min(0.5, Math.max(this.trema, q)); }
  calcio(q) { if (Math.abs(q) > Math.abs(this.bot)) this.bot = q; }   // la lente stringe o allarga di colpo e torna piano
  avanti(o = V3()) { return o.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  dietro(giro, pitch = 0.15) { this.yaw = avv(giro + PI); this.pitch = pitch; }
  passa(dur) { this.p0.copy(this.cam.position); this.g0.copy(this.guarda); this.f0 = this.fovOra || this.fov; this.mescola = dur < 0.05 ? 1 : 0; this.durM = dur; this.stacco = dur < 0.05; }
  inquadra(fn, dur = 0) { this.passa(dur); this.regia = fn; }
  libera(dur = 0.7) { if (!this.regia) return; this.passa(dur); this.regia = null; this.incl = 0; if (dur < 0.05) this.nuovo = true; }

  aggiorna(dt, gx = 0, gy = 0) {
    const G = this.G, E = G.eroe, L = G.luogo, k = (v) => 1 - Math.exp(-dt * v); this.tt += dt; if (!E) return; const q = E.aggancio && !E.aggancio.fuori && !E.aggancio.morto ? E.aggancio : null; let dist = 3.55, fov = 50, lato = this.asp < 0.9 ? 0.16 : 0.46, alto = 1.42, px = E.pos.x, pz = E.pos.z;
    if (Math.abs(gx) + Math.abs(gy) > 0.0005) this.fermo = 0; else this.fermo += dt;
    if (q) {
      const dx = q.pos.x - px, dz = q.pos.z - pz, l = H(dx, dz) || 1, gr = q.alto / 1.75, vuole = Math.atan2(-dx, -dz) + (this.asp < 0.9 ? 0.06 : 0.16 * lisc(7, 1.6, l) + 0.06), d = avv(vuole - this.yaw), m = 0.05; this.yaw = avv(this.yaw + (Math.abs(d) > m ? d - Math.sign(d) * m : 0) * k(l < 1.6 ? 3.2 : 6.5)); const alta = this.asp < 0.9 ? 0.17 : 0; this.pitch = mix(this.pitch, lim(0.175 + alta - (gr - 1) * 0.15 - l * 0.004, -0.04, 0.2 + alta), k(3)); this.pitch = lim(this.pitch + gy * 0.4, -0.2, 0.7);
      const s = Math.min(1.6, l * 0.26) / l; px += dx * s; pz += dz * s; dist = 3.35 + Math.min(1.7, l * 0.20) + (gr - 1) * 1.9; lato = this.asp < 0.9 ? 0.52 : 0.92; alto = 1.22 + Math.min(0.9, (gr - 1) * 0.6); fov = 50;
    } else {
      this.yaw = avv(this.yaw - gx); this.pitch = lim(this.pitch + gy, -0.5, 1.15); if (E.v > 5.4) { fov = 56; dist = 3.9; } if (G.inLotta) { dist = 4.2; fov = 53; lato = this.asp < 0.9 ? 0.1 : 0.3; }
      if (this.fermo > (G.in.tocco ? 0.8 : 2.4) && E.v > 1.2) { const d = avv(E.giro + PI - this.yaw); this.yaw = avv(this.yaw + d * k(0.75) * lisc(3.0, 1.2, Math.abs(d))); this.pitch = mix(this.pitch, 0.17, k(0.7)); }
    }
    if (this.asp < 0.9) dist *= 1.12; const K = this.nuovo ? 1 : 0; this.lato = K ? lato : mix(this.lato, lato, k(5)); this.fov = K ? fov : mix(this.fov, fov, k(5)); this.dv = K ? dist : mix(this.dv, dist, k(4)); const P = this.p, py = E.pos.y + alto; if (K) P.set(px, py, pz); else { P.x = mix(P.x, px, k(15)); P.z = mix(P.z, pz, k(15)); P.y = mix(P.y, py, k(9)); }
    const cy = Math.cos(this.pitch), sy = Math.sin(this.pitch), vx = Math.sin(this.yaw) * cy, vz = Math.cos(this.yaw) * cy, X = P.x + Math.cos(this.yaw) * this.lato, Z = P.z - Math.sin(this.yaw) * this.lato; let lib = this.dv, su = 0;
    if (L.terreno) { const T = L.terreno, vita = P.y - 0.5, serve = (D) => { let u = 0; const y = P.y + sy * D; for (let i = 1; i <= 9; i++) { const d = (D * i) / 9, h = T(X + vx * d, Z + vz * d) + 0.32; u = Math.max(u, vita + ((h - vita) * D) / d - y); } return u; }, tetto = (D) => 0.6 * D + 0.3; su = serve(lib); while (su > tetto(lib) && lib > 1.3) { lib -= this.dv * 0.1; su = serve(lib); } su = Math.min(su, tetto(lib)); }
    else { const a = this.g1 ||= V3(), b = this.g2 ||= V3(); a.copy(P); b.set(X, P.y, Z); let v = L.vista(a, b); if (v < 1) { this.lato *= v; b.set(P.x + Math.cos(this.yaw) * this.lato * v, P.y, P.z - Math.sin(this.yaw) * this.lato * v); } a.copy(b); b.set(a.x + vx * lib, a.y + sy * lib, a.z + vz * lib); v = L.vista(a, b); if (v < 1) lib = Math.max(0.9, lib * v - 0.12); }
    this.d = K ? lib : lib < this.d ? mix(this.d, lib, k(24)) : mix(this.d, lib, k(4)); this.alza = K ? su : mix(this.alza, su, k(su > this.alza ? 18 : 4)); this.nuovo = false;
    this.pos.set(X + vx * this.d, P.y + sy * this.d + this.alza, Z + vz * this.d); const pav = (L.terreno || L.base)(this.pos.x, this.pos.z); if (this.pos.y < pav + 0.28) this.pos.y = pav + 0.28; this.vuole = this.vuole || V3(); this.vuole.set(X, P.y, Z); let f = this.lente(this.fov), fu = null;
    if (this.regia) { const r = this.regia(dt, this) || {}; if (r.pos) this.pos.copy(r.pos); if (r.guarda) this.vuole.copy(r.guarda); f = this.lente(r.fov || 40); fu = r.fuoco || null; this.incl = r.rolla || 0; if (!r.sotto) { const h = (L.terreno || L.base)(this.pos.x, this.pos.z); this.pos.y = Math.max(this.pos.y, h + 0.12); } }
    if (this.mescola < 1) { this.mescola = Math.min(1, this.mescola + dt / this.durM); const e = lisc(0, 1, this.mescola); this.cam.position.lerpVectors(this.p0, this.pos, e); this.guarda.lerpVectors(this.g0, this.vuole, e); f = mix(this.f0, f, e); } else { this.cam.position.copy(this.pos); this.guarda.copy(this.vuole); } this.fovOra = f;
    // la scossa e' un tremito che gira anche un poco; il calcio e' la lente che si stringe
    this.bot *= Math.exp(-dt * 7); const C = this.cam, T = this.trema; C.lookAt(this.guarda); if (this.incl) C.rotateZ(this.incl); if (T > 0.001) { const t = this.tt; C.translateX(Math.sin(t * 71) * T * 0.34 + Math.sin(t * 113 + 1) * T * 0.16); C.translateY(Math.sin(t * 83 + 2) * T * 0.34 + Math.sin(t * 127) * T * 0.14); C.rotateZ(Math.sin(t * 59 + 1) * T * 0.05); this.trema *= Math.exp(-dt * 9); } C.fov = f + this.bot; C.updateProjectionMatrix(); C.updateMatrixWorld();
    // controluce: un poco di luce dalla parte di chi guarda, cosi' le facce non restano nere
    { const s = U.uSole.value, m = C.matrixWorld.elements, bk = lim(-(m[8] * s.x + m[9] * s.y * 0.4 + m[10] * s.z) * 1.35 + 0.1), r = (this.regia ? 0.17 + 0.40 * bk : 0.05 + 0.16 * bk) * (L.riempi ?? 1); this.riempi = this.stacco ? r : mix(this.riempi, r, k(5)); U.uRiempi.value.copy(U.uLuce.value).multiplyScalar(this.riempi); }
    const u = G.motore.p.sfoca.uniforms.uFuoco.value, vu = fu ? fu[1] ?? 1 : 0; if (fu) { u.x = C.position.distanceTo(fu[2] || this.guarda); u.y = fu[0]; } this.sfoca = this.stacco ? vu : mix(this.sfoca, vu, k(6)); this.stacco = false; u.z = this.sfoca * 0.95; u.w = this.sfoca > 0.02 ? Math.min(1, this.sfoca * 3) : 0;
  }
  // dove cade un punto del mondo sullo schermo, in pixel
  proietta(x, y, z) { const v = (this.pr ||= V3()).set(x, y, z).project(this.cam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 }; }
}
