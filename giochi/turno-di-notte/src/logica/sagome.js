// Sagome semplici degli zombie per i proiettili: servono finché il gioco non mette le sue, attaccate alle ossa vere (partita.bersagli).

import { quota } from '../mondo/quota.js';

// zona, osso, capo a, capo b, raggio. In piedi e strisciando; x = sinistra, y = alto, z = avanti.
const lati = (zona, osso, [ax, ay, az], [bx, by, bz], r) => [[zona, `Bip01 L ${osso}`, [ax, ay, az], [bx, by, bz], r], [zona, `Bip01 R ${osso}`, [-ax, ay, az], [-bx, by, bz], r]];
const IN_PIEDI = [
  ['testa', 'Bip01 Head', [0, 1.62, 0.07], [0, 1.68, 0.07], 0.105], ['collo', 'Bip01 Neck', [0, 1.44, 0.03], [0, 1.53, 0.05], 0.065],
  ['busto', 'Bip01 Spine2', [0, 1.16, 0.02], [0, 1.33, 0.03], 0.17], ['busto', 'Bip01 Spine', [0, 0.93, 0], [0, 1.1, 0.01], 0.155],
  ...lati('braccio', 'UpperArm', [0.21, 1.36, 0.02], [0.24, 1.14, 0.14], 0.055), ...lati('braccio', 'Forearm', [0.24, 1.14, 0.14], [0.18, 1.16, 0.4], 0.045),
  ...lati('gamba', 'Thigh', [0.1, 0.88, 0], [0.11, 0.5, 0.04], 0.085), ...lati('gamba', 'Calf', [0.11, 0.5, 0.04], [0.11, 0.08, -0.02], 0.062),
];
const A_TERRA = [
  ['testa', 'Bip01 Head', [0, 0.4, 0.6], [0, 0.44, 0.62], 0.105], ['collo', 'Bip01 Neck', [0, 0.31, 0.46], [0, 0.36, 0.52], 0.065],
  ['busto', 'Bip01 Spine2', [0, 0.23, 0.12], [0, 0.27, 0.38], 0.17], ['busto', 'Bip01 Spine', [0, 0.17, -0.18], [0, 0.2, 0.05], 0.15],
  ...lati('braccio', 'UpperArm', [0.2, 0.28, 0.36], [0.3, 0.14, 0.52], 0.055), ...lati('braccio', 'Forearm', [0.3, 0.14, 0.52], [0.22, 0.07, 0.78], 0.045),
  ...lati('gamba', 'Thigh', [0.1, 0.13, -0.25], [0.12, 0.1, -0.62], 0.08), ...lati('gamba', 'Calf', [0.12, 0.1, -0.62], [0.12, 0.07, -1.02], 0.06),
];

// Il centro della testa o del petto nel mondo: lì mirano i colleghi.
export function centro(z, zona) {
  const [, , a, b] = (z.striscia ? A_TERRA : IN_PIEDI).find(f => f[0] === zona), c = Math.cos(z.giro), s = Math.sin(z.giro), x = (a[0] + b[0]) / 2, w = (a[2] + b[2]) / 2; return [z.x + x * c + w * s, z.y + quota(z.z) + (a[1] + b[1]) / 2, z.z + w * c - x * s];
}

export class Sagome {
  constructor(zombie) { this.zombie = zombie; }
  centro(z, zona) { return centro(z, zona); }

  // La prima sagoma lungo una direzione di lunghezza 1.
  raggio(ox, oy, oz, dx, dy, dz, max = 100) {
    let t = max, preso = null, chi = null;
    for (const z of this.zombie) {
      if (z.stato === 'cade' || z.stato === 'via') continue;
      const x = ox - z.x, y = oy - z.y - quota(z.z), w = oz - z.z, my = y - 0.9, lungo = x * dx + my * dy + w * dz;
      if (x * x + my * my + w * w - lungo * lungo > 1.9) continue; // passa lontano
      const c = Math.cos(z.giro), s = Math.sin(z.giro), lx = x * c - w * s, lz = x * s + w * c, vx = dx * c - dz * s, vz = dx * s + dz * c;
      for (const f of z.striscia ? A_TERRA : IN_PIEDI) {
        const q = capsula(lx, y, lz, vx, dy, vz, f[2], f[3], f[4]);
        if (q >= 0 && q < t) { t = q; preso = f; chi = z; }
      }
    }
    return preso && { id: chi.id, zona: preso[0], osso: preso[1], t };
  }
}

// Distanza a cui un raggio entra in una capsula (segmento a-b, raggio r), o -1.
function capsula(ox, oy, oz, dx, dy, dz, a, b, r) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = ox - a[0], py = oy - a[1], pz = oz - a[2];
  const bb = bx * bx + by * by + bz * bz, bd = bx * dx + by * dy + bz * dz, bp = bx * px + by * py + bz * pz, dp = dx * px + dy * py + dz * pz, pp = px * px + py * py + pz * pz;
  const A = bb - bd * bd; let y = bp;
  if (A > 1e-9) {
    const B = bb * dp - bp * bd, H = B * B - A * (bb * pp - bp * bp - r * r * bb); if (H < 0) return -1;
    const t = (-B - Math.sqrt(H)) / A; y = bp + t * bd;
    if (y > 0 && y < bb) return t;
  }
  const qx = y <= 0 ? px : ox - b[0], qy = y <= 0 ? py : oy - b[1], qz = y <= 0 ? pz : oz - b[2];
  const B = dx * qx + dy * qy + dz * qz, H = B * B - (qx * qx + qy * qy + qz * qz - r * r);
  return H < 0 ? -1 : -B - Math.sqrt(H);
}
