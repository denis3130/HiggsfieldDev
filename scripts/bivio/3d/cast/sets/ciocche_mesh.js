// Capelli lunghi a ciocche, col metodo di Humanoit (skill .claude/skills/personaggi-3d-humanoit): prima le masse grandi con un nome, ognuna una linea
// dalla radice alla punta, poi ogni massa si divide in ciocche con curva, spessore e punta diversi. Codice nostro, scritto per lo stile piatto del cast.
// Tutte le ciocche finiscono in UNA geometria (un solo disegno), con le sfumature nei colori dei vertici: bordo scuro, riflesso morbido, radice più scura.
import { THREE, V, rnd } from './stile.js';
import { ciocche as trama, raggioTesta } from './pupazzi.js';

const liscio = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// masse: [{ punti: [[x, y, z] in mm dal centro della testa], w (mezza larghezza della massa, mm), n (quante ciocche), h (spessore, mm), punte (quanto variano, mm), strati }]
// o: { base, chiaro, scuro, seme, riflesso (0..1: a che punto della ciocca cade la luce), fuori (quanto stanno staccate dalla pelle: 1.05) }
export function ciocche3d(T, masse, o) {
  const r = rnd(o.seme || 5), NS = 34, NU = 10, pos = [], col = [], uv = [], idx = [], c = new THREE.Color(), B = new THREE.Color(o.base), L = new THREE.Color(o.chiaro), D = new THREE.Color(o.scuro);
  const FU = o.fuori || 1.05, spingi = (p, f) => { const q = raggioTesta(T, p.x, p.y, p.z); if (q < f && q > 0.05) p.multiplyScalar(f / q); return p; };
  for (const m of masse) {
    const linea = new THREE.CatmullRomCurve3(m.punti.map((p) => V(p[0] / 1000, p[1] / 1000, p[2] / 1000)), false, 'centripetal'), lung = linea.getLength();
    for (let i = 0; i < m.n; i++) {
      const a = m.n > 1 ? (i / (m.n - 1)) * 2 - 1 : 0, piano = i % 2, tono = r(-1, 1), fase = r(0, 6.28), am = r(0.5, 1), fine = 1 - (r(0, 1) * (m.punte ?? 18)) / 1000 / lung;
      const lw = ((m.w / Math.max(1, m.n - 1)) * r(1.35, 2.0)) / 1000, lh = ((m.h || 6) * r(0.8, 1.15)) / 1000, C = [];
      for (let j = 0; j <= NS; j++) { const s = (j / NS) * fine, p = linea.getPointAt(s), t = linea.getTangentAt(s), n = V(p.x, p.y > 0 ? p.y : 0, p.z); n.addScaledVector(t, -n.dot(t)).normalize(); const b = t.clone().cross(n).normalize();
        const apre = 0.55 + 0.45 * liscio(0, 0.3, s) - 0.16 * liscio(0.7, 1, s), onda = liscio(0.3, 1, s) * am * (m.onda ?? 4) / 1000;
        p.addScaledVector(b, (a * m.w * apre) / 1000 + onda * Math.sin(s * 8 + fase * 0.35 + a)).addScaledVector(n, (piano ? 0.0028 : 0) + onda * 0.6 * Math.cos(s * 7 + fase * 0.35));
        C.push(spingi(p, FU + (piano ? 0.02 : 0))); }
      const k0 = pos.length / 3;
      for (let j = 0; j <= NS; j++) { const s = j / NS, p = C[j], t = C[Math.min(NS, j + 1)].clone().sub(C[Math.max(0, j - 1)]).normalize(), n = V(p.x, p.y > 0 ? p.y : 0, p.z); n.addScaledVector(t, -n.dot(t)).normalize(); const b = t.clone().cross(n).normalize();
        const g = Math.pow(Math.max(0, 1 - Math.pow(s, 3.4)), 0.8) + 0.015, gh = g * (0.25 + 0.75 * liscio(0, 0.3, s));
        for (let u = 0; u <= NU; u++) { const w = (u / NU) * Math.PI * 2, cu = Math.cos(w), su = Math.sin(w);
          pos.push(p.x + g * (cu * lw * b.x + 0) + gh * su * lh * n.x, p.y + g * cu * lw * b.y + gh * su * lh * n.y, p.z + g * cu * lw * b.z + gh * su * lh * n.z); uv.push((cu * 0.5 + 0.5) * 0.22 + fase, s * 0.9);
          const luce = Math.exp(-(((s - (o.riflesso ?? 0.34) - tono * 0.03) / 0.1) ** 2)) * 0.55 * Math.max(0, su);
          c.copy(B).lerp(tono > 0 ? L : D, Math.abs(tono) * 0.22).lerp(D, 0.55 * Math.pow(Math.abs(cu), 4) + 0.35 * (1 - liscio(0, 0.14, s)) + 0.25 * liscio(0.75, 1, s)).lerp(L, luce); col.push(c.r, c.g, c.b); } }
      for (let j = 0; j < NS; j++) for (let u = 0; u < NU; u++) { const q = k0 + j * (NU + 1) + u, z = q + NU + 1; idx.push(q, z, q + 1, q + 1, z, z + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const map = trama('#ffffff', '#ffffff', '#b9aca2', 46, 21); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const me = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide })); me.castShadow = true; T.head.add(me); return me;
}
// Elena: riga di lato, due tende che seguono la fronte e aprono il viso, lati sopra le orecchie e massa dietro fino alle spalle, con un'onda larga.
// Sotto c'è una massa scura e liscia (il «sottopelo»): tra una ciocca e l'altra si vede ombra, mai lo sfondo.
export function chiomaElena(T, C) {
  const R = -16, lato = (s, x) => x.map(([a, y, z], i) => [i === 0 ? R + s * 1 : i === 1 ? R * 0.4 + s * a : s * a, y, z]);
  const masse = [];
  for (const s of [-1, 1]) { const co = s < 0 ? 0.85 : 1;      // dal lato corto della riga la tenda è più stretta: niente simmetria perfetta
    masse.push(
      { punti: lato(s, [[0, 108, -34], [34, 98, -60], [62, 50, -76], [76, -20, -74], [76, -90, -64], [66, -150, -62], [60, -200, -70]]), w: 34, n: 9, h: 8, punte: 34, onda: 5 },
      { punti: lato(s, [[0, 111, -6], [38, 108, -8], [70, 62, -14], [82, 0, -20], [83, -70, -22], [74, -132, -24], [70, -188, -34]]), w: 30, n: 9, h: 8, punte: 34, onda: 5 },
      { punti: lato(s, [[0, 110, 22], [25 * co, 102, 36], [48, 76, 49], [68, 34, 42], [80, -26, 24], [78, -84, 16], [70, -130, 20], [74, -170 - s * 6, 14]]), w: 17 * co, n: 6, h: 6, punte: 40, onda: 7 });
  }
  masse.unshift({ punti: [[R, 106, -40], [R * 0.4, 88, -80], [0, 30, -108], [0, -40, -104], [0, -110, -90], [0, -160, -86], [0, -212, -96]], w: 54, n: 13, h: 9, punte: 30, onda: 5 });
  const sotto = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 30), new THREE.MeshLambertMaterial({ color: '#3A2617' })); sotto.position.set(0, -0.058, -0.046); sotto.scale.set(0.072, 0.122, 0.044); T.head.add(sotto);
  return ciocche3d(T, masse, { base: C.capelli, chiaro: '#9A6F49', scuro: '#321F13', seme: 31, fuori: 1.045 });
}
