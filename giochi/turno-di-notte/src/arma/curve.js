// Curve per le animazioni in prima persona: passano dai punti chiave senza superarli, si fermano dolcemente dove il movimento cambia verso.
import * as THREE from '../../lib/three/three.module.js';

export const liscio = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const liscissimo = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * x * (x * (6 * x - 15) + 10); };
export const limita = (x, a, b) => x < a ? a : x > b ? b : x;
export const tra = (x, a, b) => limita((x - a) / (b - a), 0, 1);
export const smorza = (da, a, k, dt) => a + (da - a) * Math.exp(-k * dt);

// chiavi: [[t, numero | [x, y, z] | [x, y, z, w]], ...]; `giro` per i quaternioni
export class Curva {
  constructor(chiavi, { giro = false } = {}) {
    const n = this.n = chiavi.length, D = this.D = Array.isArray(chiavi[0][1]) ? chiavi[0][1].length : 1; this.giro = giro; this.t = new Float32Array(n); this.v = new Float32Array(n * D); this.m = new Float32Array(n * D); this.i = 0;
    chiavi.forEach(([t, v], i) => { this.t[i] = t; for (let k = 0; k < D; k++) this.v[i * D + k] = D === 1 ? +v : v[k]; });
    if (giro) for (let i = 1; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += this.v[i * 4 + k] * this.v[i * 4 - 4 + k]; if (s < 0) for (let k = 0; k < 4; k++) this.v[i * 4 + k] *= -1; }
    for (let k = 0; k < D; k++) for (let i = 1; i < n - 1; i++) { // tangenti monotone (Fritsch-Carlson pesata)
      const h0 = this.t[i] - this.t[i - 1], h1 = this.t[i + 1] - this.t[i], d0 = (this.v[i * D + k] - this.v[(i - 1) * D + k]) / h0, d1 = (this.v[(i + 1) * D + k] - this.v[i * D + k]) / h1;
      this.m[i * D + k] = d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    }
  }
  // scrive in `out` (array o oggetto con x, y, z, w) oppure restituisce il numero
  a(t, out) {
    const { n, D, t: T, v: V, m: M } = this; let i = this.i; if (i > n - 2 || T[i] > t) i = 0; while (i < n - 2 && T[i + 1] <= t) i++; this.i = i;
    let w0, w1, w2 = 0, w3 = 0, j = i + 1;
    if (n === 1 || t <= T[0]) { i = j = 0; w0 = 1; w1 = 0; } else if (t >= T[n - 1]) { i = j = n - 1; w0 = 1; w1 = 0; } else { const h = T[j] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u; w0 = 2 * u3 - 3 * u2 + 1; w1 = 3 * u2 - 2 * u3; w2 = (u3 - 2 * u2 + u) * h; w3 = (u3 - u2) * h; }
    const g = k => V[i * D + k] * w0 + V[j * D + k] * w1 + M[i * D + k] * w2 + M[j * D + k] * w3;
    if (D === 1) return g(0);
    if (out.isQuaternion) { out.set(g(0), g(1), g(2), g(3)).normalize(); return out; }
    if (D === 3) { out.set(g(0), g(1), g(2)); return out; }
    for (let k = 0; k < D; k++) out[k] = g(k); return out;
  }
}

// Molla smorzata (per rinculo, inerzia, atterraggi): `f` frequenza in Hz, `z` smorzamento (1 = senza rimbalzo).
export class Molla {
  constructor(f, z, dim = 3) { this.f = f; this.z = z; this.x = new Float32Array(dim); this.v = new Float32Array(dim); }
  colpo(...i) { for (let k = 0; k < i.length; k++) this.v[k] += i[k]; }
  avanza(dt, meta) { // soluzione semi-implicita, stabile anche a passi lunghi
    const w = 2 * Math.PI * this.f, n = Math.max(1, Math.ceil(dt * w / .35)), h = dt / n;
    for (let s = 0; s < n; s++) for (let k = 0; k < this.x.length; k++) { const e = this.x[k] - (meta ? meta[k] : 0); this.v[k] = (this.v[k] - w * w * e * h) / (1 + 2 * this.z * w * h); this.x[k] += this.v[k] * h; }
  }
  ferma() { this.x.fill(0); this.v.fill(0); }
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), S = new THREE.Vector3();
// mescola due matrici rigide; `arco` alza (o abbassa) il percorso a meta' strada, in metri
export function mescolaMatrici(a, b, k, out, arco = null) {
  if (k <= 0) return out.copy(a); if (k >= 1) return out.copy(b);
  a.decompose(A, QA, S); b.decompose(B, QB, S); A.lerp(B, k); if (arco) A.addScaledVector(arco, 4 * k * (1 - k)); QA.slerp(QB, k); return out.compose(A, QA, S.set(1, 1, 1));
}
