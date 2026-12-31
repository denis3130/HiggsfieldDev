// Le braccia dei vivi girano attorno alla spalla per non passare dove non devono: davanti agli occhi del giocatore (si vedrebbe l'interno delle maniche) e dentro muri e mobili.
import { prodotto, ruota, vettore } from './scheletro.js';

const RAGGIO = .31, PUNTA = .17, LATO = .10, MASSIMO = .9, MOLLA = 45; // metri: bolla attorno agli occhi, dal polso alla punta delle dita, preferenza per l'esterno; radianti; prontezza con cui il braccio si scansa (1/s)
const MANO = .05, GIU = .35, PASSO = .1; // metri: mezzo spessore della mano; quanto un braccio contro un muro preferisce scendere; ogni quanto si guarda, dalla spalla in fuori
const Q = new Float32Array(4), A = new Float32Array(12), G = new Float32Array(3);

export class Braccia {
  constructor({ indice }) {
    const i = n => indice[`Bip01 ${n}`]; this.lati = ['L', 'R'].map((l, k) => { const tre = ['UpperArm', 'Forearm', 'Hand'].map(n => i(`${l} ${n}`)); return { segno: k ? -1 : 1, tre, tutte: [...tre, ...[0, 1, 2, 3, 4].flatMap(d => [i(`${l} Finger${d}`), i(`${l} Finger${d}1`)])] }; });
  }

  // a: lo zombie, gia' in posa (a.schiva: i giri in corso attorno alle due spalle e la loro velocita'); occhi: quelli del giocatore nel riferimento dello zombie, o null; muro: (x, y, z, r) → {x, y, z} | null, nel mondo, o null.
  scansa(a, occhi, muro, T) {
    const { W, P, schiva: v } = a, e = Math.exp(-T * MOLLA);
    for (let l = 0; l < 2; l++) {
      const { segno, tre: [s, g, m], tutte } = this.lati[l], j = l * 3; ruota(A, 9, W, m * 4, PUNTA, 0, 0); for (let i = 0; i < 3; i++) { A[i] = P[s * 3 + i]; A[3 + i] = P[g * 3 + i]; A[6 + i] = P[m * 3 + i]; A[9 + i] += A[6 + i]; }
      G.fill(0); if (muro) this.muro(segno, a, muro); if (occhi) this.occhi(segno, ...occhi);
      for (let i = j; i < j + 3; i++) { const x = v[i] - G[i - j], y = v[6 + i] + MOLLA * x; v[i] = G[i - j] + (x + y * T) * e; v[6 + i] = (v[6 + i] - MOLLA * y * T) * e; } // molla smorzata: niente scatti
      if (Math.hypot(v[j], v[j + 1], v[j + 2]) < .002) continue; vettore(Q, 0, v[j], v[j + 1], v[j + 2]); for (const o of tutte) { const k = o * 3; prodotto(W, o * 4, Q, 0, W, o * 4); if (o === s) continue; ruota(A, 3, Q, 0, P[k] - A[0], P[k + 1] - A[1], P[k + 2] - A[2]); P[k] = A[0] + A[3]; P[k + 1] = A[1] + A[4]; P[k + 2] = A[2] + A[5]; }
    }
  }

  // Il punto del braccio piu' vicino agli occhi esce dalla bolla.
  occhi(segno, cx, cy, cz) {
    let d = RAGGIO, x = 0, y = 0, z = 0;
    for (let k = 0; k < 9; k += 3) { const ux = A[k + 3] - A[k], uy = A[k + 4] - A[k + 1], uz = A[k + 5] - A[k + 2], t = Math.min(1, Math.max(0, ((cx - A[k]) * ux + (cy - A[k + 1]) * uy + (cz - A[k + 2]) * uz) / (ux * ux + uy * uy + uz * uz))), px = A[k] + ux * t, py = A[k + 1] + uy * t, pz = A[k + 2] + uz * t, q = Math.hypot(px - cx, py - cy, pz - cz); if (q < d) { d = q; x = px; y = py; z = pz; } }
    if (d === RAGGIO) return; let nx = x - cx + segno * LATO, ny = y - cy, nz = z - cz; const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
    const rx = x - A[0], ry = y - A[1], rz = z - A[2], ax = ry * nz - rz * ny, ay = rz * nx - rx * nz, az = rx * ny - ry * nx, leva = Math.max(Math.hypot(ax, ay, az), .12), k = Math.min((RAGGIO - d) / leva, MASSIMO) / leva; G[0] += ax * k; G[1] += ay * k; G[2] += az * k;
  }

  // Dalla spalla in fuori, il primo muro che la mano o il gomito incontra: il braccio ci si appoggia invece di entrarci.
  muro(segno, { x, z, giro, scala: k }, chiedi) {
    const si = Math.sin(giro), co = Math.cos(giro), dove = (X, Y, Z, r) => chiedi(x + (X * co + Z * si) * k, Y * k, z + (Z * co - X * si) * k, r * k); let tanto = 0;
    if (!dove((A[3] + A[9]) / 2, (A[4] + A[10]) / 2, (A[5] + A[11]) / 2, Math.hypot(A[9] - A[3], A[10] - A[4], A[11] - A[5]) / 2 + MANO)) return; // di solito attorno all'avambraccio non c'e' niente
    for (const f of [9, 3]) {
      const rx = A[f] - A[0], ry = A[f + 1] - A[1], rz = A[f + 2] - A[2], L = Math.hypot(rx, ry, rz), n = Math.ceil(L / PASSO);
      for (let i = 1; i <= n; i++) {
        const X = A[0] + rx * i / n, Y = A[1] + ry * i / n, Z = A[2] + rz * i / n, q = dove(X, Y, Z, MANO); if (!q) continue;
        const wx = q.x - x - (X * co + Z * si) * k, wy = q.y - Y * k, wz = q.z - z - (Z * co - X * si) * k, l = Math.hypot(wx, wy, wz) || 1, nx = (wx * co - wz * si) / l, ny = wy / l, nz = (wx * si + wz * co) / l, a = rx * nx + ry * ny + rz * nz, fuori = a * i / n + l / k; if (a >= fuori) break; // il muro e' a `fuori` metri dalla spalla, il punto ad `a`
        // si gira attorno a un asse che porta il braccio via dal muro e un po' in giu': di quanto basta
        const mx = nx + segno * GIU / 2, my = ny - GIU, ax = ry * nz - rz * my, ay = rz * mx - rx * nz, az = rx * my - ry * mx, g = Math.hypot(ax, ay, az) || 1, b = (L * L * (nx * mx + ny * my + nz * nz) - a * (rx * mx + ry * my + rz * nz)) / g, angolo = Math.min(MASSIMO, Math.atan2(b, a) - Math.acos(Math.min(1, fuori / Math.hypot(a, b))));
        if (angolo > tanto) { tanto = angolo; G[0] = ax * angolo / g; G[1] = ay * angolo / g; G[2] = az * angolo / g; } break;
      }
    }
  }
}
