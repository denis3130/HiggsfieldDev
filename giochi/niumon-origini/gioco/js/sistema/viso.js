// La maschera di porcellana dei Caduti: segue la testa, s'accende quando parte un colpo, perde pezzi, e quando chi la porta cade finisce a terra e va in frantumi.
import * as THREE from '../../vendor/three.module.min.js';
import { F } from '../motore/effetti.js';

const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), caso = (a, b) => a + Math.random() * (b - a), V = () => new THREE.Vector3();
// quali volti porta ognuno, dove sta sul viso (metri, a riposo) e quanto e' grande
const VOLTI = { vuoto: ['vuota', 'serena', 'pianto'], guizzo: ['riso'], boia: ['urlo'], primo: ['regina'] }, POSTO = { y: 1.566, z: 0.112, k: 1.0, giu: 0.04 };
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e0 = new THREE.Euler(), s0 = V(), su = new THREE.Vector3(0, 0, 1);

export class Viso {
  constructor(G, n, L) {
    const t = VOLTI[n.id] || VOLTI.vuoto; this.G = G; this.n = n; this.m = L.mascheraViso({ tipo: t[Math.floor(Math.random() * t.length)], occhi: n.niumon ? 0 : 1, cocci: 0 }); this.m.matrixAutoUpdate = false; this.m.layers.enable(1); this.m.visible = false; this.o = this.m.viso;
    this.manca = n.niumon ? 0.46 : 0; this.o.z = this.manca; this.k = 0; this.lume = 0; this.via = false; this.p = V(); this.v = V(); this.w = V(); this.q = new THREE.Quaternion(); this.s = 1; this.t = 0; this.botte = 0; this.rotta = false;
  }
  entra(scena) { scena.add(this.m); }
  esce() { this.m.removeFromParent(); }
  butta() { this.esce(); this.m.material.dispose(); }
  // quanti cocci mancano (0..1): quelli nuovi saltano via
  crepa(z, colore = '#f4ead6') {
    if (z <= this.manca) return; this.manca = z; const G = this.G, c = this.p; for (let i = 0; i < 16; i++) G.fx.metti({ x: c.x + caso(-0.08, 0.08) * this.s, y: c.y + caso(-0.1, 0.1) * this.s, z: c.z + caso(-0.08, 0.08) * this.s, vx: caso(-2.2, 2.2), vy: caso(0.4, 3), vz: caso(-2.2, 2.2), g: 9, f: F.scintilla, c1: i % 3 ? colore : '#ffb84a', c2: '#ffffff', da: 0.07 * this.s, a: 0.03, vita: caso(0.4, 0.8), luce: i % 3 ? 0 : 1 }); this.lume = 1.6;
  }
  // dove sta il viso adesso, dalla matrice dell'osso della testa
  _testa(o) { const f = this.n.f, i = f.mod.nomi.Head, k = i * 12, h = i * 3, r = f.mod.rip, W = f.mondo; o.set(W[k], W[k + 1], W[k + 2], W[k + 3], W[k + 4], W[k + 5], W[k + 6], W[k + 7], W[k + 8], W[k + 9], W[k + 10], W[k + 11], 0, 0, 0, 1); e0.set(POSTO.giu, 0, 0); T.makeRotationFromEuler(e0); T.scale(s0.setScalar(POSTO.k)); T.setPosition(-r[h], POSTO.y - r[h + 1], POSTO.z - r[h + 2]); return o.multiply(T); }
  segue(dt) {
    const n = this.n, m = this.m, u = this.o; if (this.via) { this._cade(dt); return; }
    // compare per ultima: quando il corpo c'e' gia' quasi tutto
    const c = n.f.u.uDissolvi.value, su = n.f.mesh.visible && !n.fuori && c < 0.3; this.k = lim(this.k + (su ? dt / 0.22 : -dt / 0.12)); m.visible = this.k > 0.01; if (!m.visible) return;
    const a = n.att, arriva = !!a && !a.contatto && !n.niumon; this.lume += ((arriva ? 0.9 : n.fase > 2 ? 0.38 : n.fase > 1 && !n.niumon ? 0.2 : 0) - this.lume) * (1 - Math.exp(-dt * (arriva ? 16 : 5))); u.x = this.lume; u.z += (this.manca - u.z) * (1 - Math.exp(-dt * 14));
    this._testa(M); M.decompose(this.p, this.q, s0); this.s = s0.x; const b = this.k * this.k * (3 - 2 * this.k); m.matrix.compose(this.p, this.q, s0.multiplyScalar(0.55 + 0.45 * b)); m.matrixWorld.copy(m.matrix); m.matrixWorldNeedsUpdate = false;
  }
  // si stacca dal viso
  stacca() { if (this.via || !this.m.visible) return; this.via = true; this.t = 0; const g = this.n.giro, a = this.n.sx || 0, b = this.n.sz || 0; this.v.set(Math.sin(g) * 0.7 + a * 0.3, 1.5, Math.cos(g) * 0.7 + b * 0.3); this.w.set(caso(-5, 5), caso(-3, 3), caso(-5, 5)); }
  _cade(dt) {
    const G = this.G, p = this.p, m = this.m, L = G.luogo, y = L.base(p.x, p.z) + 0.035 * this.s; this.t += dt; this.lume *= Math.exp(-dt * 1.2); this.o.x = this.lume; this.o.y *= Math.exp(-dt * 0.9);
    if (this.botte < 3) {
      this.v.y -= 9.8 * dt; p.addScaledVector(this.v, dt); const l = this.w.length(); if (l > 0.01) { q1.setFromAxisAngle(s0.copy(this.w).divideScalar(l), l * dt); this.q.premultiply(q1).normalize(); }
      if (p.y < y && this.v.y < 0) { p.y = y; this.botte++; const f = Math.min(1, -this.v.y / 4); this.v.y *= -0.32; this.v.x *= 0.5; this.v.z *= 0.5; this.w.multiplyScalar(0.35); G.suona(this.botte === 1 ? 'rotto' : 'sasso', { pos: p, vol: 0.30 * f + 0.06, tono: 1.7 + 0.25 * this.botte }); if (this.botte === 1) { this.manca = Math.max(this.manca, 0.30); this.o.z = this.manca; for (let i = 0; i < 9; i++) G.fx.metti({ x: p.x, y: p.y + 0.05, z: p.z, vx: caso(-1.5, 1.5), vy: caso(0.5, 2.1), vz: caso(-1.5, 1.5), g: 8, f: F.scintilla, c1: '#f4ead6', c2: '#ffffff', da: 0.05, a: 0.03, vita: caso(0.35, 0.7) }); } if (this.botte >= 2) this.botte = 3; }
    } else { // coricata, col viso in su
      p.y += (y - p.y) * (1 - Math.exp(-dt * 14)); s0.set(0, 0, 1).applyQuaternion(this.q); q0.setFromUnitVectors(s0, V().set(0, 1, 0).addScaledVector(su, 0.12).normalize()); q1.copy(q0).multiply(this.q); this.q.slerp(q1, 1 - Math.exp(-dt * 12)); }
    const z = lim((this.t - 5.5) / 0.9); if (z > 0) this.o.z = this.manca + (1.01 - this.manca) * z; if (z >= 1) { m.visible = false; this.finita = true; return; } m.matrix.compose(p, this.q, s0.setScalar(this.s)); m.matrixWorld.copy(m.matrix); m.matrixWorldNeedsUpdate = false;
  }
}
