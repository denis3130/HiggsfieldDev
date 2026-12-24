// Pezzi di ripiego per lo sviluppo: spada, ceri, mantello d'ossa sul manichino finché il modello definitivo non li porta con sé.
import * as THREE from '../../tre/three.module.min.js';

function lama() {
  // sezione a losanga con sguscio, rastremata, punta vera
  const N = 26, S = 8, P = [], I = [], prof = [[0, 1], [0.55, 0.42], [1, 0], [0.55, -0.42]];
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = 0.1 + t * 0.98, l = 0.027 * (1 - 0.42 * t) * (t > 0.9 ? Math.sqrt(Math.max(0.0004, (1 - t) / 0.1)) : 1), sp = 0.0052 * (1 - 0.5 * t) * (t > 0.95 ? (1 - t) / 0.05 + 0.02 : 1);
    for (let k = 0; k < S; k++) { const a = prof[k % 4], v = k < 4 ? 1 : -1; P.push((k % 4 === 0 ? 0 : a[1]) * sp * 2 * v * (k % 4 === 0 ? 0 : 1) + (k % 4 === 0 ? sp * v * (t < 0.6 ? 0.45 : 1) : 0), y, a[0] * l * v); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + ((k + 1) % S); I.push(a, a + S, b, b, a + S, b + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}
function spada() {
  const G = new THREE.Group(); G.name = 'Spada';
  const acciaio = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.34, side: THREE.DoubleSide }), scuro = new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.9, roughness: 0.5 }), cuoio = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.85 });
  G.add(new THREE.Mesh(lama(), acciaio));
  const guardia = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.125, 0.115], [-0.07, 0.085], [0, 0.08], [0.07, 0.085], [0.125, 0.115]].map(([z, y]) => new THREE.Vector3(0, y, z))), 24, 0.0095, 10); G.add(new THREE.Mesh(guardia, scuro));
  G.add(new THREE.Mesh(new THREE.LatheGeometry([[0, -0.14], [0.011, -0.14], [0.0135, -0.1], [0.012, -0.03], [0.0145, 0.02], [0.012, 0.075], [0, 0.076]].map(([x, y]) => new THREE.Vector2(x, y)), 14), cuoio));
  G.add(new THREE.Mesh(new THREE.LatheGeometry([[0, -0.196], [0.012, -0.192], [0.022, -0.178], [0.024, -0.165], [0.016, -0.147], [0.011, -0.138]].map(([x, y]) => new THREE.Vector2(x, y)), 18), scuro));
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return G;
}
function cero(h) {
  const p = [[0, 0], [0.02, 0], [0.021, 0.006], [0.0165, 0.012], [0.017, h * 0.6], [0.0158, h - 0.006], [0.0125, h], [0.008, h - 0.006], [0, h - 0.008]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(p, 18), new THREE.MeshStandardMaterial({ color: 0xb9a67c, roughness: 0.55, emissive: 0x2a1405 })); m.castShadow = true; return m;
}
const mondo = (o) => { o.updateWorldMatrix(true, false); return o.matrixWorld; };
// figlio con posa data nel mondo (a riposo), qualunque sia l'orientamento dell'osso
function appendi(osso, figlio, x, y, z) { const inv = mondo(osso).clone().invert(); new THREE.Matrix4().makeTranslation(x, y, z).premultiply(inv).decompose(figlio.position, figlio.quaternion, figlio.scale); osso.add(figlio); }

// mantello: 7 colonne per 6 ossa cucite alle spalle, tela con pesi morbidi tra le ossa
function mantello(scena) {
  const petto = scena.getObjectByName('Spine'), COL = 7, OS = 6, L = 0.2, colonne = [], ossa = [];
  const pos = (u, r) => { const a = (u - 0.5) * 2.5; return new THREE.Vector3(Math.sin(a) * (0.235 + r * 0.03), 1.53 - r * L, -0.03 - Math.cos(a) * (0.15 + r * 0.028)); };
  for (let c = 0; c < COL; c++) { let padre = petto, pw = null; colonne.push([]); for (let r = 0; r < OS; r++) { const b = new THREE.Bone(); b.name = `Manto${c}_${r}`; const p = pos(c / (COL - 1), r); if (r === 0) appendi(petto, b, p.x, p.y, p.z); else { padre.add(b); b.position.copy(p).sub(pw); } pw = p; padre = b; ossa.push(b); colonne[c].push(b); } }
  const NU = 30, NV = 30, P = [], J = [], W = [], U = [], I = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, r = (j / NV) * OS, p = pos(u, r), piega = Math.sin(u * 34) * 0.012 * Math.min(1, r / 2); P.push(p.x * (1 + piega), p.y - (u - 0.5) ** 2 * 0.05, p.z - piega); U.push(u, 1 - j / NV);
    const cf = u * (COL - 1), c0 = Math.min(COL - 2, Math.floor(cf)), fc = cf - c0, r1 = Math.min(OS - 1, Math.floor(r)), r0 = Math.max(0, r1 - 1), fr = Math.min(1, 0.5 + (r - r1) / 2), k = (c, q) => c * OS + q;
    J.push(k(c0, r1), k(c0 + 1, r1), k(c0, r0), k(c0 + 1, r0)); W.push((1 - fc) * fr, fc * fr, (1 - fc) * (1 - fr), fc * (1 - fr));
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals();
  scena.updateMatrixWorld(true);
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color: 0x2b1716, roughness: 0.95, side: THREE.DoubleSide })); m.name = 'MantoProvvisorio'; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  (scena.children[0] || scena).add(m); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(ossa));
}
export function completa(scena, cavaliere) {
  scena.updateMatrixWorld(true);
  scena.getObjectByName('PresaD').add(spada());
  if (!cavaliere) return;
  const sp = scena.getObjectByName('LeftSpallaccio');
  [[0.150, 1.545, 0.045, 0.085], [0.196, 1.545, 0.0, 0.115], [0.160, 1.55, -0.045, 0.065]].forEach(([x, y, z, h], i) => { const c = cero(h); appendi(sp, c, x, y, z); const n = new THREE.Object3D(); n.name = 'Cero' + (i + 1); appendi(sp, n, x, y + h + 0.004, z); });
  mantello(scena);
}
