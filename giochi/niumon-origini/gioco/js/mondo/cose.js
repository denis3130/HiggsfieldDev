// Oggetti ripetuti (rocce, casse, colonne, tronchi, foglie): una sola chiamata per tipo e dettaglio, e solo quelli che si vedono
import * as THREE from '../../vendor/three.module.min.js';
import { caricaModello, materialeCosa } from '../motore/modello.js';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), sfera = new THREE.Sphere();
export const DETTAGLIO = { k: 1 };   // quanto lontano arrivano i dettagli: lo decide il livello di qualita'
// un insieme di copie: tiene tutte le posizioni e a ogni giro passa alla scheda video solo quelle utili.
// geom: una geometria per ogni livello di dettaglio, dalla piu' ricca; lod: fin dove arriva ciascuna (l'ultima arriva a "vista")
export class Gruppo {
  constructor(scena, geom, mat, { raggio = 1, alto = 1, lod = [38], vista = 190, max = 400, ombra = true, ordine = 0 } = {}) { this.tutti = []; this.raggio = raggio; this.alto = alto; this.lod = lod; this.vista = vista; this.max = max; this.m = [].concat(geom).map((g, i) => this._mesh(scena, g, Array.isArray(mat) ? mat[i] : mat, ombra, ordine)); this.n = this.m.map(() => 0); }
  _mesh(scena, geom, mat, ombra, ordine) { const g = new THREE.InstancedBufferGeometry(); g.index = geom.index; for (const k in geom.attributes) g.setAttribute(k, geom.attributes[k]); g.boundingSphere = geom.boundingSphere; g.setAttribute('iDato', new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, mat, this.max); m.count = 0; m.frustumCulled = false; if (ombra) m.layers.enable(1); m.renderOrder = ordine; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.matrixAutoUpdate = false; scena.add(m); return m; }
  aggiungi(x, y, z, { giro = 0, scala = 1, scalaY = scala, dato = 0, inclina = 0, rolla = 0 } = {}) { _p.set(x, y, z); _e.set(inclina, giro, rolla, 'YXZ'); _q.setFromEuler(_e); _s.set(scala, scalaY, scala); _m.compose(_p, _q, _s); const o = { m: new Float32Array(_m.elements), x, y, z, r: this.raggio * Math.max(scala, scalaY), h: this.alto * scalaY, dato, visibile: true }; this.tutti.push(o); return o; }
  aggiorna(cam, frustum) {
    const o = cam.position, n = this.n.fill(0), K = DETTAGLIO.k, U = this.m.length - 1, vista = this.vista * (0.55 + 0.45 * K), A = this._a ||= this.m.map((m) => m.instanceMatrix.array), D = this._d ||= this.m.map((m) => m.geometry.attributes.iDato.array);
    for (const q of this.tutti) { if (!q.visibile) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d > vista + q.r) continue; if (d > 24 + q.r) { sfera.center.set(q.x, q.y + q.h * 0.5, q.z); sfera.radius = q.r + q.h * 0.55 + (d < 60 ? 5 : 0); if (!frustum.intersectsSphere(sfera)) continue; } let l = 0; while (l < U && d > this.lod[l] * K) l++; if (n[l] < this.max) { A[l].set(q.m, n[l] * 16); D[l][n[l]++] = q.dato; } }
    this.m.forEach((m, i) => { m.count = m.geometry.instanceCount = n[i]; m.visible = n[i] > 0; if (n[i]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[i] * 16); m.instanceMatrix.needsUpdate = true; const d = m.geometry.attributes.iDato; d.clearUpdateRanges(); d.addUpdateRange(0, n[i]); d.needsUpdate = true; } });
  }
}
export async function gruppoCose(scena, id, o = {}) { const mod = await caricaModello(id), g = new Gruppo(scena, mod.geometrie, materialeCosa(mod, o), { raggio: mod.raggio, alto: mod.alto, ...o }); g.mod = mod; return g; }
