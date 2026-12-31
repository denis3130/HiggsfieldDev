// Solo per le prove: muri, soffitto, porte e assi grezzi dalla mappa, quando l'ospedale vero non c'e' ancora.
import * as THREE from '../lib/three/three.module.js';
export async function mondoFinto({ motore, luci, mappa }) {
  const g = new THREE.Group(), mat = (c, r) => luci.mobile(new THREE.MeshStandardMaterial({ color: c, roughness: r })), muro = mat(0x8c9a94, .8), pav = mat(0x5b605a, .35), legno = mat(0x6b4c2f, .8), porta = mat(0x39595c, .5), box = new THREE.BoxGeometry(1, 1, 1), mobili = {};
  const metti = (x0, y0, z0, x1, y1, z1, m, dove = g) => { const o = new THREE.Mesh(box, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.scale.set(Math.max(.01, x1 - x0), Math.max(.01, y1 - y0), Math.max(.01, z1 - z0)); o.castShadow = o.receiveShadow = true; dove.add(o); return o; };
  for (const w of mappa.muri) { const h = w.s / 2; if (w.asse === 'x') metti(w.a, w.y0, w.q - h, w.b, w.y1, w.q + h, muro); else metti(w.q - h, w.y0, w.a, w.q + h, w.y1, w.b, muro); }
  for (const s of mappa.stanze) { metti(s.x0, -.02, s.z0, s.x1, 0, s.z1, pav); metti(s.x0, s.h, s.z0, s.x1, s.h + .02, s.z1, muro); }
  for (const a of mappa.aperture) {
    const ax = a.asse === 'x', l = mobili[a.id] = []; if (a.tipo === 'porta') { const n = a.l > 1.6 ? 2 : 1; for (let k = 0; k < n; k++) { const p = new THREE.Group(), lato = k ? 1 : -1, w = a.l / n; p.position.set(a.x + (ax ? lato * a.l / 2 : 0), 0, a.z + (ax ? 0 : lato * a.l / 2)); const o = metti(ax ? (lato < 0 ? 0 : -w) : -.02, 0, ax ? -.02 : (lato < 0 ? 0 : -w), ax ? (lato < 0 ? w : 0) : .02, a.h, ax ? .02 : (lato < 0 ? w : 0), porta, p); p.userData = { indice: k, apre: 1.7 * lato * (ax ? 1 : -1) }; g.add(p); l.push(p); } }
    if (a.tipo === 'entrata') for (let i = 0; i < a.assi; i++) { const p = new THREE.Group(); p.position.set(a.x + a.dentro[0] * .16, (a.d || 0) + a.h * (i + .5) / a.assi, a.z + a.dentro[1] * .16); metti(ax ? -a.l / 2 : -.012, -.06, ax ? -.012 : -a.l / 2, ax ? a.l / 2 : .012, .06, ax ? .012 : a.l / 2, legno, p); p.rotation[ax ? 'z' : 'x'] = (Math.sin(i * 7.7) * .09); p.userData = { indice: i }; g.add(p); l.push(p); }
  }
  return { gruppo: g, mobili, lotti: new Map(), mostra() {} };
}
