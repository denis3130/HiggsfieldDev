// Muoversi senza attraversare niente: nella valle contano pendii, acqua e alberi; dentro i varchi muri e colonne.
import { cammina } from '../partita/corpo.js';
const H = Math.hypot;
export function sposta(L, p, dx, dz, r, o = {}) {
  if (L.W) return cammina(L.W, p, dx, dz, r, o);
  const n = Math.max(1, Math.ceil(H(dx, dz) / 0.15)), ox = p.x, oz = p.z; o.bloccato = false;
  for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; if (L.libera(p, r)) o.bloccato = true; }
  return H(p.x - ox, p.z - oz);
}
// due corpi non stanno nello stesso posto: ognuno cede secondo quanto pesa
export function separa(L, corpi) {
  for (let i = 0; i < corpi.length; i++) for (let j = i + 1; j < corpi.length; j++) {
    const a = corpi[i], b = corpi[j]; if (a.traspare || b.traspare) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = H(dx, dz), m = a.raggio + b.raggio; if (d >= m || Math.abs(a.pos.y - b.pos.y) > 1.6) continue;
    const nx = d > 0.001 ? dx / d : Math.sin(a.giro), nz = d > 0.001 ? dz / d : Math.cos(a.giro), k = (m - d) * 0.6, pa = b.peso / (a.peso + b.peso); sposta(L, a.pos, -nx * k * pa, -nz * k * pa, a.raggio); sposta(L, b.pos, nx * k * (1 - pa), nz * k * (1 - pa), b.raggio);
  }
}
