// Oggetti ripetuti (rocce, casse, colonne, tronchi, foglie): una sola chiamata per tipo e dettaglio, e solo quelli che si vedono
import * as THREE from '../../vendor/three.module.min.js';
import { caricaModello, materialeCosa } from '../motore/modello.js';
import { U } from '../motore/comune.js';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), sfera = new THREE.Sphere();
const tutti = [], frO = new THREE.Frustum(), mO = new THREE.Matrix4();
// chiamata dal motore prima di ogni anello d'ombra: lascia solo quello che ci cade dentro
export function ombreCose(k, camO, centro, R) { mO.multiplyMatrices(camO.projectionMatrix, camO.matrixWorldInverse); frO.setFromProjectionMatrix(mO); for (const g of tutti) g.ombre(k, frO, centro.x, centro.z, R * 2.2 + 14); }
// il palcoscenico delle mosse supreme: dentro questo cerchio alberi, massi e cespugli non ci sono (r 0 = spento)
export const PALCO = { x: 0, z: 0, r: 0 };
export const DETTAGLIO = { k: 1 };   // quanto lontano arrivano i dettagli: lo decide il livello di qualita'
// un insieme di copie: tiene tutte le posizioni e a ogni giro passa alla scheda video solo quelle utili.
// geom: una geometria per ogni livello di dettaglio, dalla piu' ricca; lod: fin dove arriva ciascuna (l'ultima arriva a "vista")
export class Gruppo {
  constructor(scena, geom, mat, { raggio = 1, alto = 1, lod = [38], vista = 190, max = 400, ombra = true, ordine = 0, basso = false } = {}) { this.basso = basso; this.tutti = []; this.scena = scena; this.raggio = raggio; this.alto = alto; this.lod = lod; this.vista = vista; this.max = max; this.conOmbra = ombra; this.ordine = ordine; this.m = []; this.n = []; if (geom) this.veste(geom, mat); }
  veste(geom, mat) { const G = [].concat(geom), M = (i) => (Array.isArray(mat) ? mat[i] : mat), s = this.scena; this.m = G.map((g, i) => this._mesh(s, g, M(i), false, this.ordine)); this.n = this.m.map(() => 0); if (this.conOmbra) { this.o = [Math.min(1, G.length - 1), G.length - 1].map((i) => this._mesh(s, G[i], M(i), true, 0)); tutti.push(this); } }
  _mesh(scena, geom, mat, ombra, ordine) { const g = new THREE.InstancedBufferGeometry(); g.index = geom.index; for (const k in geom.attributes) g.setAttribute(k, geom.attributes[k]); g.boundingSphere = geom.boundingSphere; g.setAttribute('iDato', new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, mat, this.max); m.count = 0; m.frustumCulled = false; if (ombra) m.layers.set(1); m.renderOrder = ordine; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.matrixAutoUpdate = false; scena.add(m); return m; }
  aggiungi(x, y, z, { giro = 0, scala = 1, scalaY = scala, dato = 0, inclina = 0, rolla = 0 } = {}) { _p.set(x, y, z); _e.set(inclina, giro, rolla, 'YXZ'); _q.setFromEuler(_e); _s.set(scala, scalaY, scala); _m.compose(_p, _q, _s); const o = { m: new Float32Array(_m.elements), x, y, z, r: this.raggio * Math.max(scala, scalaY), h: this.alto * scalaY, dato, visibile: true }; this.tutti.push(o); return o; }
  // dove si lotta si apre una radura: cespugli e felci si abbassano come l'erba, cosi' nessuno sta nascosto li' dietro (1 = intero, 0 = sparito)
  quanto(q) { const r = U.uRadura.value; if (PALCO.r > 0 && Math.hypot(q.x - PALCO.x, q.z - PALCO.z) < PALCO.r + q.r * 0.5) return 0; if (!this.basso || r.w < 0.01) return 1; const e = Math.hypot(q.x - r.x, q.z - r.y); if (e > r.z + q.r) return 1; const k = Math.max(0, Math.min(1, (e - r.z * 0.8) / (r.z * 0.2 + q.r))); return 1 - r.w * (1 - k * k * (3 - 2 * k)); }
  // chi fa ombra dentro questo anello (0 vicino col modello medio, 1 e 2 lontani con quello leggero); lontano = quanto conta la distanza dal centro
  ombre(k, fr, cx, cz, R) { const me = this.o[k ? 1 : 0], al = this.o[k ? 0 : 1]; if (al !== me) al.visible = false; const A = me.instanceMatrix.array, D = me.geometry.attributes.iDato.array; let n = 0; if (!(k === 2 && this.piccolo)) for (const q of this.tutti) { if (!q.visibile || Math.abs(q.x - cx) > R + q.r || Math.abs(q.z - cz) > R + q.r) continue; sfera.center.set(q.x, q.y + q.h * 0.5, q.z); sfera.radius = q.r + q.h * 0.55; if (!fr.intersectsSphere(sfera)) continue; if (this.quanto(q) < 0.6) continue; if (n < this.max) { A.set(q.m, n * 16); D[n++] = q.dato; } } this._manda(me, n); }
  _manda(m, n) { m.count = m.geometry.instanceCount = n; m.visible = n > 0; if (!n) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; const d = m.geometry.attributes.iDato; d.clearUpdateRanges(); d.addUpdateRange(0, n); d.needsUpdate = true; }
  aggiorna(cam, frustum) {
    if (!this.m.length) return;
    const o = cam.position, n = this.n.fill(0), K = DETTAGLIO.k, U = this.m.length - 1, vista = this.vista * (0.55 + 0.45 * K), A = this._a ||= this.m.map((m) => m.instanceMatrix.array), D = this._d ||= this.m.map((m) => m.geometry.attributes.iDato.array);
    for (const q of this.tutti) { if (!q.visibile) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d > vista + q.r) continue; if (d > 24 + q.r) { sfera.center.set(q.x, q.y + q.h * 0.5, q.z); sfera.radius = q.r + q.h * 0.55 + (d < 60 ? 5 : 0); if (!frustum.intersectsSphere(sfera)) continue; } let l = 0; while (l < U && d > this.lod[l] * K) l++; if (n[l] < this.max) { const s = this.quanto(q), b = n[l] * 16; if (s < 0.05) continue; A[l].set(q.m, b); if (s < 1) for (let i = 0; i < 11; i++) if (i % 4 !== 3) A[l][b + i] *= s; D[l][n[l]++] = q.dato; } }
    this.m.forEach((m, i) => this._manda(m, n[i]));
  }
}
// un tipo di oggetto: il posto delle copie si decide subito, il modello puo' arrivare anche dopo (arriva())
export function gruppoCose(scena, id, o = {}) { const g = new Gruppo(scena, null, null, o); g.arriva = async () => { const mod = await caricaModello(id); if (o.alto && Math.abs(mod.alto - o.alto) + Math.abs(mod.raggio - o.raggio) > 0.1) console.warn('misure da aggiornare in mondo.js:', id, mod.raggio, mod.alto); g.raggio = mod.raggio; g.alto = mod.alto; g.mod = mod; g.veste(mod.geometrie, materialeCosa(mod, o)); for (const m of [...g.m, ...(g.o || [])]) m.name = id; return g; }; return g; }
