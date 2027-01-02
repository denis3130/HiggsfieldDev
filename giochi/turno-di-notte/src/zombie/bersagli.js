// Le sagome per i proiettili. Ogni pezzo del corpo ha un involucro (capsula a sezione ovale attaccata all'osso, misurata sulla maglia quando si carica)
// e i suoi triangoli veri: l'involucro scarta in fretta, i triangoli dicono dove entra il colpo. La testa vale solo se la tocca davvero.
import { ruota, ruotaInv } from './scheletro.js';

// osso di riferimento, zona, ossa di cui raccoglie i triangoli
const PEZZI = [
  ['Bip01 Head', 'testa', ['Bip01 Head', 'Bip01 MJaw']], ['Bip01 Neck', 'collo', ['Bip01 Neck']],
  ['Bip01 Spine2', 'busto', ['Bip01 Spine2', 'Bip01 L Clavicle', 'Bip01 R Clavicle']], ['Bip01 Spine1', 'busto', ['Bip01 Spine1']], ['Bip01 Spine', 'busto', ['Bip01 Spine']], ['Bip01 Pelvis', 'busto', ['Bip01 Pelvis']],
  ...['L', 'R'].flatMap(l => [
    [`Bip01 ${l} UpperArm`, 'braccio', [`Bip01 ${l} UpperArm`]], [`Bip01 ${l} Forearm`, 'braccio', [`Bip01 ${l} Forearm`]], [`Bip01 ${l} Hand`, 'braccio', [`Bip01 ${l} Hand`, ...[0, 1, 2, 3, 4].flatMap(k => [`Bip01 ${l} Finger${k}`, `Bip01 ${l} Finger${k}1`])]],
    [`Bip01 ${l} Thigh`, 'gamba', [`Bip01 ${l} Thigh`]], [`Bip01 ${l} Calf`, 'gamba', [`Bip01 ${l} Calf`]], [`Bip01 ${l} Foot`, 'gamba', [`Bip01 ${l} Foot`, `Bip01 ${l} Toe0`]],
  ]),
];
export const ZONA = Object.fromEntries(PEZZI.map(([osso, zona]) => [osso, zona]));
const LARGO = 1.22; // l'involucro e' piu' largo della carne: decide solo se vale la pena guardare i triangoli
const quota = (a, k) => a[Math.round(k * (a.length - 1))], v = new Float64Array(3), u = new Float64Array(3);

export class Bersagli {
  // `geometrie`: i pezzi del livello di dettaglio migliore (con skinIndex/skinWeight), nella posa di riposo
  constructor(sch, geometrie) {
    const gruppo = this.gruppo = new Int16Array(sch.n).fill(-1), punti = PEZZI.map(() => [[], [], []]), T = PEZZI.map(() => []); PEZZI.forEach((p, i) => p[2].forEach(n => { if (n in sch.indice) gruppo[sch.indice[n]] = i; }));
    for (const g of geometrie) {
      const P = g.attributes.position.array, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, X = g.index.array, c = new Float64Array(9);
      const chi = k => { let m = 0; for (let j = 1; j < 4; j++) if (W[k * 4 + j] > W[k * 4 + m]) m = j; return gruppo[I[k * 4 + m]]; };
      for (let i = 0; i < X.length; i += 3) {
        const a = chi(X[i]), b = chi(X[i + 1]), q = b === chi(X[i + 2]) ? b : a; if (q < 0) continue; const o = sch.indice[PEZZI[q][0]];
        for (let k = 0; k < 3; k++) { const p = X[i + k] * 3; ruotaInv(c, k * 3, sch.W0, o * 4, P[p] - sch.P0[o * 3], P[p + 1] - sch.P0[o * 3 + 1], P[p + 2] - sch.P0[o * 3 + 2]); for (let j = 0; j < 3; j++) punti[q][j].push(c[k * 3 + j]); }
        T[q].push(c[0], c[1], c[2], c[3] - c[0], c[4] - c[1], c[5] - c[2], c[6] - c[0], c[7] - c[1], c[8] - c[2]);
      }
    }
    this.pezzi = PEZZI.map(([osso, zona], i) => {
      const [X, Y, Z] = punti[i].map(a => Float32Array.from(a).sort()); if (!X.length) return null;
      const [a, b, c] = [X, Y, Z].map(L => [quota(L, .01), quota(L, .99)]), ry = (b[1] - b[0]) / 2, rz = (c[1] - c[0]) / 2, rx = Math.min(zona === 'testa' ? 1 : Math.min(ry, rz), (a[1] - a[0]) / 2);
      return { osso, zona, i: sch.indice[osso], x0: a[0] + rx, x1: a[1] - rx, cy: (b[0] + b[1]) / 2, cz: (c[0] + c[1]) / 2, rx, ry, rz, triangoli: Float32Array.from(T[i]) };
    }).filter(Boolean); this.mira = { testa: this.pezzi.find(p => p.zona === 'testa'), busto: this.pezzi.find(p => p.zona === 'busto') };
  }

  // Il centro della testa o del petto nel riferimento del personaggio, in `o`.
  centro(W, P, zona, o) { const s = this.mira[zona], k = s.i * 3; ruota(o, 0, W, s.i * 4, (s.x0 + s.x1) / 2, s.cy, s.cz); for (let j = 0; j < 3; j++) o[j] += P[k + j]; return o; }

  // Raggio nel riferimento del personaggio (direzione lunga quanto si vuole: `t` resta nella sua misura). Mette in `esito` il primo pezzo toccato entro `max`.
  raggio(W, P, ox, oy, oz, dx, dy, dz, max, esito) {
    let preso = false;
    for (const s of this.pezzi) {
      const a = s.i * 4, b = s.i * 3, lx = s.rx * LARGO, ly = s.ry * LARGO, lz = s.rz * LARGO; ruotaInv(v, 0, W, a, ox - P[b], oy - P[b + 1], oz - P[b + 2]); ruotaInv(u, 0, W, a, dx, dy, dz);
      const px = (v[0] - s.x0) / lx, py = (v[1] - s.cy) / ly, pz = (v[2] - s.cz) / lz, qx = u[0] / lx, qy = u[1] / ly, qz = u[2] / lz; // qui l'involucro ha raggio 1
      const dentro = px * px + py * py + pz * pz < 1, t = capsula(px, py, pz, qx, qy, qz, (s.x1 - s.x0) / lx); if (!dentro && (t < 0 || t >= max)) continue;
      const f = triangoli(s.triangoli, v, u, max); if (f < 0) continue;
      max = f; preso = true; esito.t = f; esito.zona = s.zona; esito.osso = s.osso;
    }
    return preso;
  }
}

function triangoli(T, o, d, max) {
  let si = -1; const [ox, oy, oz] = o, [dx, dy, dz] = d;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i + 3], ay = T[i + 4], az = T[i + 5], bx = T[i + 6], by = T[i + 7], bz = T[i + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, e = ax * px + ay * py + az * pz; if (e < 1e-12 && e > -1e-12) continue;
    const f = 1 / e, sx = ox - T[i], sy = oy - T[i + 1], sz = oz - T[i + 2], g = (sx * px + sy * py + sz * pz) * f; if (g < 0 || g > 1) continue;
    const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, h = (dx * qx + dy * qy + dz * qz) * f; if (h < 0 || g + h > 1) continue;
    const t = (bx * qx + by * qy + bz * qz) * f; if (t >= 0 && t < max) { max = t; si = t; }
  }
  return si;
}

// Entrata in una capsula di raggio 1 lungo x da 0 ad `a`; -1 se la manca.
function capsula(ox, oy, oz, dx, dy, dz, a) {
  const A = dy * dy + dz * dz, B = oy * dy + oz * dz, H = B * B - A * (oy * oy + oz * oz - 1); if (H < 0) return -1;
  let c = dx > 0 ? 0 : a; if (A > 1e-12) { const t = (-B - Math.sqrt(H)) / A, x = ox + dx * t; if (x >= 0 && x <= a) return t; c = x > a ? a : 0; }
  const x = ox - c, D = A + dx * dx, E = B + x * dx, G = E * E - D * (oy * oy + oz * oz - 1 + x * x); return G < 0 ? -1 : (-E - Math.sqrt(G)) / D;
}
