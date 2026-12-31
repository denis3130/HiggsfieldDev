// I piedi che toccano terra restano dove sono: qualunque cosa faccia il corpo sopra (spinte della folla, giri sul posto, velocita' che non torna con la clip), la gamba si piega per seguirli.
// Quando un piede resta troppo indietro si stacca e fa un passetto. `Appoggi`: in quali momenti di ogni clip il piede e' fermo sulla strada; `Piedi`: i due piedi di uno zombie.
import { asse, prodotto, ruota } from './scheletro.js';

const FERMO = .25, BASSO = .05; // m/s e metri: sotto, la punta e' piantata
const TIRA = .15, STORCE = .55, TORNA = .085; // metri e radianti di scarto prima di staccarsi, secondi per tornare al suo posto
const Q = new Float32Array(16), S = new Float64Array(6);

export class Appoggi {
  // Per ogni clip e lato: 1 dove la punta non si muove rispetto alla strada.
  constructor(sch, clip) {
    const { n, indice: i } = sch, q = new Float32Array(n * 4), r = new Float32Array(3), W = new Float32Array(n * 4), P = new Float32Array(n * 3), punte = [i['Bip01 L Toe0'] * 3, i['Bip01 R Toe0'] * 3]; this.di = new Map();
    for (const c of Object.values(clip)) {
      const { f, fps, ciclo, vel, strada } = c, x = punte.map(() => new Float32Array(f * 3)), giu = punte.map(() => new Uint8Array(f));
      for (let k = 0; k < f; k++) { c.posa(k / fps, q, r); sch.mondo(q, r, W, P); punte.forEach((b, l) => { x[l][k * 3] = P[b]; x[l][k * 3 + 1] = P[b + 1]; x[l][k * 3 + 2] = P[b + 2] + (ciclo ? vel * k / fps : c.avanti(k / fps)); }); }
      x.forEach((X, l) => {
        for (let k = 0; k < f; k++) { const a = ciclo ? (k + f - 1) % f : Math.max(k - 1, 0), b = ciclo ? (k + 1) % f : Math.min(k + 1, f - 1), giro = ciclo ? (k === 0) + (k === f - 1) : 0, d = Math.hypot(X[b * 3] - X[a * 3], X[b * 3 + 1] - X[a * 3 + 1], X[b * 3 + 2] - X[a * 3 + 2] + giro * strada); giu[l][k] = +(d * fps / (ciclo ? 2 : b - a) < FERMO && X[k * 3 + 1] < BASSO); }
        for (let k = 1; k < f - 1; k++) if (giu[l][k - 1] === giu[l][k + 1]) giu[l][k] = giu[l][k - 1]; // niente buchi di un fotogramma
      });
      this.di.set(c, giu);
    }
  }

  // Il piede `l` (0 sinistro, 1 destro) e' a terra al secondo t?
  giu(clip, t, specchio, l) { const g = this.di.get(clip)[specchio ? 1 - l : l], n = g.length; let k = Math.round(t * clip.fps); k = clip.ciclo ? ((k % n) + n) % n : k < 0 ? 0 : k >= n ? n - 1 : k; return g[k] === 1; }
}

export class Piedi {
  constructor({ indice: i, t }) {
    const l = b => Math.hypot(t[b * 3], t[b * 3 + 1], t[b * 3 + 2]); this.gambe = ['L', 'R'].map(s => { const c = i[`Bip01 ${s} Thigh`], g = i[`Bip01 ${s} Calf`], p = i[`Bip01 ${s} Foot`], d = i[`Bip01 ${s} Toe0`]; return { c, g, p, d, l1: l(g), l2: l(p) }; });
  }
  nuovo() { const uno = () => ({ fermo: false, via: false, x: 0, z: 0, g: 0, ox: 0, oz: 0, og: 0, da: 1 }); return { sx: uno(), dx: uno() }; } // `via`: si e' staccato e fa un passetto lungo `da`

  // W, P: ossa nel riferimento del personaggio (che sta in x, z, girato di `giro`, grande `scala`). Sposta gambe e piedi sul posto.
  pianta(stato, W, P, x, z, giro, scala, T, giuSx, giuDx) { const si = Math.sin(giro), co = Math.cos(giro); this.uno(stato.sx, stato.dx, this.gambe[0], W, P, x, z, giro, si, co, scala, T, giuSx); this.uno(stato.dx, stato.sx, this.gambe[1], W, P, x, z, giro, si, co, scala, T, giuDx); }

  uno(o, altro, { c, g, p, d, l1, l2 }, W, P, x, z, giro, si, co, scala, T, giu) {
    const D = d * 3, wx = x + (P[D] * co + P[D + 2] * si) * scala, wz = z + (P[D + 2] * co - P[D] * si) * scala; let alza = 0;
    if (giu && !o.via) {
      if (!o.fermo) { o.fermo = true; o.x = wx + o.ox; o.z = wz + o.oz; o.g = giro + o.og; } // si pianta dove lo si vede
      o.ox = o.x - wx; o.oz = o.z - wz; o.og = o.g - giro; o.og -= Math.PI * 2 * Math.round(o.og / (Math.PI * 2)); const q = Math.hypot(o.ox, o.oz);
      if ((q > TIRA * scala || Math.abs(o.og) > STORCE) && (!altro.via || q > TIRA * 1.6 * scala || Math.abs(o.og) > STORCE * 1.4)) { o.via = true; o.fermo = false; o.da = Math.max(q, .05); } // un piede per volta, finche' si puo'
    } else {
      o.fermo = false; const k = Math.exp(-T / TORNA), q = Math.hypot(o.ox, o.oz); o.ox *= k; o.oz *= k; o.og *= k; if (o.via) { const u = Math.min(1, q / o.da); alza = .16 * u * (1 - u); if (q < .02 && Math.abs(o.og) < .07) o.via = false; }
    }
    if (o.ox * o.ox + o.oz * o.oz < 1e-6 && Math.abs(o.og) < .004) return;
    // dove va la caviglia: la punta si sposta, il piede le gira attorno
    const C = c * 3, G = g * 3, F = p * 3, sg = Math.sin(o.og), cg = Math.cos(o.og), tx = P[D] + (o.ox * co - o.oz * si) / scala, ty = P[D + 1] + alza, tz = P[D + 2] + (o.ox * si + o.oz * co) / scala, ax = P[F] - P[D], ay = P[F + 1] - P[D + 1], az = P[F + 2] - P[D + 2];
    let ux = tx + ax * cg + az * sg - P[C], uy = ty + ay - P[C + 1], uz = tz + az * cg - ax * sg - P[C + 2], L = Math.hypot(ux, uy, uz); const massimo = (l1 + l2) * .9985; if (L > massimo) { const k = massimo / L; ux *= k; uy *= k; uz *= k; L = massimo; if (o.fermo) { o.fermo = false; o.via = true; o.da = Math.max(Math.hypot(o.ox, o.oz), .05); } }
    // il ginocchio resta nel piano di prima, girato con la gamba
    let vx = P[F] - P[C], vy = P[F + 1] - P[C + 1], vz = P[F + 2] - P[C + 2]; const L0 = Math.hypot(vx, vy, vz); vx /= L0; vy /= L0; vz /= L0; ux /= L; uy /= L; uz /= L; giraVerso(vx, vy, vz, ux, uy, uz); asse(Q, 4, -ux, -uy, -uz, o.og * .5); prodotto(Q, 0, Q, 4, Q, 0);
    const kx = P[G] - P[C], ky = P[G + 1] - P[C + 1], kz = P[G + 2] - P[C + 2], a0 = piega(l1, l2, L0), a1 = piega(l1, l2, L), b0 = piega(l2, l1, L0), b1 = piega(l2, l1, L); let nx = ky * vz - kz * vy, ny = kz * vx - kx * vz, nz = kx * vy - ky * vx, m = Math.hypot(nx, ny, nz); if (m < 1e-4) { ruota(S, 0, W, c * 4, 0, 0, -1); [nx, ny, nz] = S; m = 1; }
    ruota(S, 0, Q, 0, nx / m, ny / m, nz / m); asse(Q, 8, S[0], S[1], S[2], a0 - a1); prodotto(Q, 8, Q, 8, Q, 0); asse(Q, 12, S[0], S[1], S[2], b1 - b0); prodotto(Q, 12, Q, 12, Q, 0);
    ruota(S, 3, Q, 8, kx, ky, kz); prodotto(W, c * 4, Q, 8, W, c * 4); prodotto(W, g * 4, Q, 12, W, g * 4); P[G] = P[C] + S[3]; P[G + 1] = P[C + 1] + S[4]; P[G + 2] = P[C + 2] + S[5];
    P[F] = P[C] + ux * L; P[F + 1] = P[C + 1] + uy * L; P[F + 2] = P[C + 2] + uz * L; asse(Q, 0, 0, 1, 0, o.og); prodotto(W, p * 4, Q, 0, W, p * 4); prodotto(W, d * 4, Q, 0, W, d * 4); P[D] = P[F] - (ax * cg + az * sg); P[D + 1] = P[F + 1] - ay; P[D + 2] = P[F + 2] - (az * cg - ax * sg);
  }
}

// Angolo tra il primo osso e la retta anca-caviglia, note le tre lunghezze.
const piega = (a, b, L) => Math.acos(Math.min(1, Math.max(-1, (a * a + L * L - b * b) / (2 * a * L))));
// Q[0..3] = rotazione piu' corta che porta la direzione v sulla direzione u.
function giraVerso(vx, vy, vz, ux, uy, uz) { const w = 1 + vx * ux + vy * uy + vz * uz, x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = 1 / Math.hypot(x, y, z, w); Q[0] = x * l; Q[1] = y * l; Q[2] = z * l; Q[3] = w * l; }
