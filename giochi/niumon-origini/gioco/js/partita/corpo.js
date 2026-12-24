// Muoversi sul terreno senza attraversare niente: pendii troppo ripidi, acqua alta, alberi e rocce fermano.
import { normale } from '../mondo/mappa.js';
const n3 = [0, 1, 0];
const passa = (W, x, z, x0, z0, o) => { const h0 = W.base(x0, z0), h1 = W.base(x, z), d = Math.hypot(x - x0, z - z0) || 1e-4; if (o.soloAcqua) return h1 < -0.85; if (!o.acqua && h1 < -(o.fondo ?? 0.62) && h1 < h0 + 0.02) return false; if (Math.hypot(x, z) > 181) return false; return (h1 - h0) / d < (o.ripido ?? 1.25); };
// sposta p di (dx, dz); torna la strada fatta davvero
export function cammina(W, p, dx, dz, r, o = {}) {
  const tot = Math.hypot(dx, dz); if (tot < 1e-5) { const q = { x: p.x, z: p.z }; if (W.ost.risolvi(q, r, p.y) && passa(W, q.x, q.z, p.x, p.z, { ...o, ripido: 2.2 })) { p.x = q.x; p.z = q.z; } return 0; } const n = Math.ceil(tot / 0.2), ox = p.x, oz = p.z; let sx = dx / n, sz = dz / n; o.bloccato = false;
  for (let i = 0; i < n; i++) {
    let x = p.x + sx, z = p.z + sz;
    if (!passa(W, x, z, p.x, p.z, o)) { o.bloccato = true; normale(x, z, n3); let tx = -n3[2], tz = n3[0]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const s = tx * sx + tz * sz; x = p.x + tx * s; z = p.z + tz * s; if (Math.abs(s) < 1e-4 || !passa(W, x, z, p.x, p.z, o)) { if (passa(W, p.x + sx, p.z, p.x, p.z, o)) { x = p.x + sx; z = p.z; } else if (passa(W, p.x, p.z + sz, p.x, p.z, o)) { x = p.x; z = p.z + sz; } else break; } }
    const q = { x, z }, t = W.ost.risolvi(q, r, p.y); if (t) { o.tocco = t; if (!passa(W, q.x, q.z, p.x, p.z, { ...o, ripido: 2.2 })) {
      // stretto tra un ostacolo e un pendio: si passa soltanto allontanandosi dall'ostacolo, cosi' non si resta mai incastrati
      if (Math.hypot(x - t.x, z - t.z) <= Math.hypot(p.x - t.x, p.z - t.z)) break; q.x = x; q.z = z; } } p.x = q.x; p.z = q.z;
  }
  return Math.hypot(p.x - ox, p.z - oz);
}
