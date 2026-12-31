// Lo scheletro in numeri piatti: riposo, ossa nel riferimento del personaggio e matrici per la scheda grafica. Quaternioni sempre (x, y, z, w).
import * as THREE from '../../lib/three/three.module.js';

export class Scheletro {
  constructor(ossa) {
    const n = this.n = ossa.length; this.nomi = ossa.map(o => o.n); this.padre = Int16Array.from(ossa, o => o.p); this.indice = Object.fromEntries(this.nomi.map((s, i) => [s, i]));
    this.t = Float32Array.from(ossa.flatMap(o => o.t)); this.r = Float32Array.from(ossa.flatMap(o => o.r)); this.W0 = new Float32Array(n * 4); this.P0 = new Float32Array(n * 3);
    this.altro = Int16Array.from(this.nomi, (s, i) => this.indice[s.replace(/ ([LR]) /, (_, l) => l === 'L' ? ' R ' : ' L ')] ?? i);
    this.mondo(this.r, this.t.subarray(0, 3), this.W0, this.P0); const i = this.indice, L = a => Math.hypot(this.t[a * 3], this.t[a * 3 + 1], this.t[a * 3 + 2]); this.gamba = L(i['Bip01 L Calf']) + L(i['Bip01 L Foot']);
  }

  // Rotazioni locali + bacino → ossa nel riferimento del personaggio. `E`/`ha`: rotazioni in piu' (nel riferimento del personaggio) per le ossa segnate.
  mondo(q, r, W, P, E = null, ha = null) {
    const { n, padre, t } = this;
    for (let o = 0; o < n; o++) {
      const a = o * 4, b = o * 3, p = padre[o], qx = q[a], qy = q[a + 1], qz = q[a + 2], qw = q[a + 3]; let x, y, z, w;
      if (p < 0) { x = qx; y = qy; z = qz; w = qw; P[b] = r[0]; P[b + 1] = r[1]; P[b + 2] = r[2]; }
      else {
        const c = p * 4, d = p * 3, px = W[c], py = W[c + 1], pz = W[c + 2], pw = W[c + 3], tx = t[b], ty = t[b + 1], tz = t[b + 2];
        x = pw * qx + px * qw + py * qz - pz * qy; y = pw * qy - px * qz + py * qw + pz * qx; z = pw * qz + px * qy - py * qx + pz * qw; w = pw * qw - px * qx - py * qy - pz * qz;
        const ux = 2 * (py * tz - pz * ty), uy = 2 * (pz * tx - px * tz), uz = 2 * (px * ty - py * tx); P[b] = P[d] + tx + pw * ux + py * uz - pz * uy; P[b + 1] = P[d + 1] + ty + pw * uy + pz * ux - px * uz; P[b + 2] = P[d + 2] + tz + pw * uz + px * uy - py * ux;
      }
      if (ha && ha[o]) { const ex = E[a], ey = E[a + 1], ez = E[a + 2], ew = E[a + 3], x1 = ew * x + ex * w + ey * z - ez * y, y1 = ew * y - ex * z + ey * w + ez * x, z1 = ew * z + ex * y - ey * x + ez * w; w = ew * w - ex * x - ey * y - ez * z; x = x1; y = y1; z = z1; }
      W[a] = x; W[a + 1] = y; W[a + 2] = z; W[a + 3] = w;
    }
  }

  // Matrici della pelle: ossa di adesso per l'inverso del riposo, colonna per colonna come le vuole three.js.
  matrici(W, P, M) {
    const { n, W0, P0 } = this;
    for (let o = 0; o < n; o++) {
      const a = o * 4, b = o * 3, m = o * 16, ax = W[a], ay = W[a + 1], az = W[a + 2], aw = W[a + 3], bx = -W0[a], by = -W0[a + 1], bz = -W0[a + 2], bw = W0[a + 3];
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, px = P0[b], py = P0[b + 1], pz = P0[b + 2];
      const m0 = 1 - yy - zz, m1 = xy + wz, m2 = xz - wy, m4 = xy - wz, m5 = 1 - xx - zz, m6 = yz + wx, m8 = xz + wy, m9 = yz - wx, m10 = 1 - xx - yy;
      M[m] = m0; M[m + 1] = m1; M[m + 2] = m2; M[m + 4] = m4; M[m + 5] = m5; M[m + 6] = m6; M[m + 8] = m8; M[m + 9] = m9; M[m + 10] = m10;
      M[m + 12] = P[b] - m0 * px - m4 * py - m8 * pz; M[m + 13] = P[b + 1] - m1 * px - m5 * py - m9 * pz; M[m + 14] = P[b + 2] - m2 * px - m6 * py - m10 * pz; M[m + 15] = 1;
    }
  }
}

// Lo scheletro che vede three.js: le matrici le scrive `Scheletro.matrici`, qui si dice solo quando vanno rimandate alla scheda.
export class Ossa extends THREE.Skeleton {
  constructor(n) { super(new Array(n).fill(null), Array.from({ length: n }, () => new THREE.Matrix4())); this.computeBoneTexture(); this.cambiate = true; }
  update() { if (this.cambiate) { this.boneTexture.needsUpdate = true; this.cambiate = false; } }
}

// ---- quaternioni e vettori dentro array piatti (indice gia' moltiplicato) ----
export function asse(E, a, x, y, z, ang) { // rotazione di `ang` radianti attorno a un asse lungo 1
  const s = Math.sin(ang / 2); E[a] = x * s; E[a + 1] = y * s; E[a + 2] = z * s; E[a + 3] = Math.cos(ang / 2);
}
export function vettore(E, a, x, y, z) { // rotazione data come vettore (asse per angolo)
  const g = Math.hypot(x, y, z), s = g > 1e-6 ? Math.sin(g / 2) / g : .5; E[a] = x * s; E[a + 1] = y * s; E[a + 2] = z * s; E[a + 3] = Math.cos(g / 2);
}
export function prodotto(O, o, A, a, B, b) { // O = A · B
  const ax = A[a], ay = A[a + 1], az = A[a + 2], aw = A[a + 3], bx = B[b], by = B[b + 1], bz = B[b + 2], bw = B[b + 3];
  O[o] = aw * bx + ax * bw + ay * bz - az * by; O[o + 1] = aw * by - ax * bz + ay * bw + az * bx; O[o + 2] = aw * bz + ax * by - ay * bx + az * bw; O[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function prodottoInv(O, o, A, a, B, b) { // O = A⁻¹ · B
  const ax = -A[a], ay = -A[a + 1], az = -A[a + 2], aw = A[a + 3], bx = B[b], by = B[b + 1], bz = B[b + 2], bw = B[b + 3];
  O[o] = aw * bx + ax * bw + ay * bz - az * by; O[o + 1] = aw * by - ax * bz + ay * bw + az * bx; O[o + 2] = aw * bz + ax * by - ay * bx + az * bw; O[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function ruota(O, o, Q, q, x, y, z) { // O = Q · (x, y, z)
  const qx = Q[q], qy = Q[q + 1], qz = Q[q + 2], qw = Q[q + 3], ux = 2 * (qy * z - qz * y), uy = 2 * (qz * x - qx * z), uz = 2 * (qx * y - qy * x);
  O[o] = x + qw * ux + qy * uz - qz * uy; O[o + 1] = y + qw * uy + qz * ux - qx * uz; O[o + 2] = z + qw * uz + qx * uy - qy * ux;
}
export function ruotaInv(O, o, Q, q, x, y, z) { // O = Q⁻¹ · (x, y, z)
  const qx = -Q[q], qy = -Q[q + 1], qz = -Q[q + 2], qw = Q[q + 3], ux = 2 * (qy * z - qz * y), uy = 2 * (qz * x - qx * z), uz = 2 * (qx * y - qy * x);
  O[o] = x + qw * ux + qy * uz - qz * uy; O[o + 1] = y + qw * uy + qz * ux - qx * uz; O[o + 2] = z + qw * uz + qx * uy - qy * ux;
}
export function mezzo(O, o, A, a, B, b, k) { // tra A e B, quota k (via piu' corta, normalizzata)
  const m = A[a] * B[b] + A[a + 1] * B[b + 1] + A[a + 2] * B[b + 2] + A[a + 3] * B[b + 3] < 0 ? -k : k, h = 1 - k, x = A[a] * h + B[b] * m, y = A[a + 1] * h + B[b + 1] * m, z = A[a + 2] * h + B[b + 2] * m, w = A[a + 3] * h + B[b + 3] * m, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  O[o] = x * l; O[o + 1] = y * l; O[o + 2] = z * l; O[o + 3] = w * l;
}
