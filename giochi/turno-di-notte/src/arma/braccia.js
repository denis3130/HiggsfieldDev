// Le braccia in prima persona: una sola maglia (destra), specchiata per la sinistra. Tutto nello spazio della telecamera: x destra, y su, -z avanti.
// Si danno la posa del polso e delle dita; gomito, spalla e torsione dell'avambraccio si calcolano qui.
import * as THREE from '../../lib/three/three.module.js';
import { leggiModello, creaGeometria, creaMateriale } from '../render/modello.js';

export const DITA = ['palmo', ...['pollice', 'indice', 'medio', 'anulare', 'mignolo'].flatMap(d => [d + '1', d + '2', d + '3'])];
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
const a = V(), b = V(), c = V(), d = V(), e = V(), q = Q(), q2 = Q(), m = M(), m2 = M(), UNO = V().set(1, 1, 1);

// Posa di una mano: polso (posizione e giro) e 16 rotazioni locali, scritte per la mano destra.
export class PosaDita {
  constructor(v) { this.v = new Float32Array(DITA.length * 4); if (v) this.v.set(v); }
  copia(o) { this.v.set(o.v); return this; }
  mescola(x, y, k) { // k numero, o funzione dell'indice del dito (0 palmo, 1 pollice ... 5 mignolo)
    for (let i = 0; i < DITA.length; i++) { const t = typeof k === 'function' ? k(i ? 1 + Math.floor((i - 1) / 3) : 0) : k, o = i * 4; THREE.Quaternion.slerpFlat(this.v, o, x.v, o, y.v, o, t); }
    return this;
  }
}

const XX = V().set(1, 0, 0), ZZ = V().set(0, 0, 1);
// Posa scritta con gli angoli delle giunture (radianti, piegare = positivo): { palmo, pollice: [x, y, z, piega2, piega3], indice: [apertura, piega1, piega2, piega3], medio, anulare, mignolo }
export function daAngoli(dati, g) {
  const o = new PosaDita(), r = Object.fromEntries(dati.ossa.map(x => [x.n, x.r])), metti = (n, ...giri) => { const k = Q().fromArray(r[n]); for (const x of giri) k.multiply(x); k.toArray(o.v, DITA.indexOf(n) * 4); }, x = t => Q().setFromAxisAngle(XX, t);
  metti('palmo', x(-(g.palmo || 0))); const [a1, a2, a3, p2, p3] = g.pollice, l = Math.hypot(a1, a2, a3); metti('pollice1', l > 1e-6 ? Q().setFromAxisAngle(V().set(a1 / l, a2 / l, a3 / l), l) : Q()); metti('pollice2', x(p2)); metti('pollice3', x(p3));
  for (const d of ['indice', 'medio', 'anulare', 'mignolo']) { const [ap, u, k, w] = g[d]; metti(d + '1', Q().setFromAxisAngle(ZZ, ap), x(-u)); metti(d + '2', x(-k)); metti(d + '3', x(-w)); }
  return o;
}

export class Braccio {
  constructor(dati, materiali, sinistro) {
    this.sinistro = sinistro; const s = sinistro ? -1 : 1, O = dati.ossa;
    this.ossa = O.map(o => { const k = new THREE.Bone(); k.name = o.n; k.matrixAutoUpdate = false; k.matrixWorldAutoUpdate = false; return k; });
    this.indice = Object.fromEntries(O.map((o, i) => [o.n, i])); this.padre = O.map(o => o.p);
    this.t0 = O.map(o => V().set(s * o.t[0], o.t[1], o.t[2])); this.r0 = O.map(o => Q().set(o.r[0], s * o.r[1], s * o.r[2], o.r[3]));
    const W = []; O.forEach((o, i) => { m.compose(this.t0[i], this.r0[i], UNO); W[i] = o.p < 0 ? m.clone() : W[o.p].clone().multiply(m); });
    this.scheletro = new THREE.Skeleton(this.ossa, W.map(x => x.clone().invert())); this.gruppo = new THREE.Group(); this.gruppo.name = sinistro ? 'braccio_s' : 'braccio_d'; this.pezzi = [];
    for (const p of dati.pezzi) {
      const g = creaGeometria(p); if (sinistro) specchia(g);
      const o = new THREE.SkinnedMesh(g, materiali[p.m]); o.bindMode = THREE.DetachedBindMode; o.bind(this.scheletro, M()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.gruppo.add(o); this.pezzi.push(o);
    }
    const i = this.indice; this.L1 = this.t0[i.gomito].length(); this.L2 = this.t0[i.giro1].length() + this.t0[i.giro2].length() + this.t0[i.polso].length();
    // giro del polso rispetto al gomito nella posa di riposo
    const Wg = Q().setFromRotationMatrix(W[i.gomito]), Wp = Q().setFromRotationMatrix(W[i.polso]); this.riposo = Wg.invert().multiply(Wp).invert();
    this.k = { t1: this.t0[i.giro1].length() / this.L2, t2: (this.t0[i.giro1].length() + this.t0[i.giro2].length()) / this.L2 };
    this.spalla = V().set(s * .20, -.25, .10); this.verso = V().set(s * .55, -1, .15); this.gomito = V(); this.torsione = 0; this.centro = s * -.45; // torsione di mezzo: le braccia vere girano di piu' verso il palmo in giu'
    this.polso = M(); this.dita = new PosaDita();
  }

  // `polso`: Matrix4 dell'osso del polso (spazio della telecamera); `dita`: PosaDita scritta per la destra.
  posa(polso, dita) {
    const { ossa: B, indice: i } = this, s = this.sinistro ? -1 : 1, P = a.setFromMatrixPosition(polso), S = b.copy(this.spalla), v = c.subVectors(P, S); let D = v.length(); const max = (this.L1 + this.L2) * .985;
    if (D > max) { S.addScaledVector(v, (D - max) / D); v.subVectors(P, S); D = max; } const min = Math.abs(this.L1 - this.L2) + .06; if (D < min) { S.addScaledVector(v, (D - min) / D); v.subVectors(P, S); D = min; }
    v.divideScalar(D); const x = (this.L1 * this.L1 - this.L2 * this.L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, this.L1 * this.L1 - x * x)), lato = d.copy(this.verso).addScaledVector(v, -this.verso.dot(v)).normalize(), E = this.gomito.copy(S).addScaledVector(v, x).addScaledVector(lato, h);
    // spalla e gomito: Y lungo l'osso, X lungo la cerniera
    const cer = e.crossVectors(d.subVectors(S, E), c.subVectors(P, E)).normalize().multiplyScalar(s), yb = d.negate().normalize(), ya = c.normalize();
    base(B[i.spalla].matrixWorld, cer, yb, S); base(B[i.gomito].matrixWorld, cer, ya, E);
    // torsione: quanto il polso e' girato attorno all'avambraccio rispetto al riposo
    q.setFromRotationMatrix(B[i.gomito].matrixWorld); q2.setFromRotationMatrix(polso); const r = q.clone().invert().multiply(q2).multiply(this.riposo); let t = 2 * Math.atan2(r.y, r.w); while (t > Math.PI + this.centro) t -= 2 * Math.PI; while (t < -Math.PI + this.centro) t += 2 * Math.PI; this.torsione = t;
    for (const [n, k, f] of [['giro1', this.k.t1, .38], ['giro2', this.k.t2, .80]]) { q2.setFromAxisAngle(b.set(0, 1, 0), t * f).premultiply(q); B[i[n]].matrixWorld.compose(d.copy(E).addScaledVector(ya, k * this.L2), q2, UNO); }
    B[i.polso].matrixWorld.copy(polso); this.polso.copy(polso); if (dita !== this.dita) this.dita.copia(dita);
    for (let k = 0; k < DITA.length; k++) { const n = i[DITA[k]], o = k * 4, w = dita.v; q.set(w[o], s * w[o + 1], s * w[o + 2], w[o + 3]); m.compose(this.t0[n], q, UNO); B[n].matrixWorld.multiplyMatrices(B[this.padre[n]].matrixWorld, m); }
    return this;
  }
  // posizione nel mondo della telecamera di un punto dato nel sistema di un osso
  punto(osso, v, out = V()) { return out.copy(v).applyMatrix4(this.ossa[this.indice[osso]].matrixWorld); }
}

function base(out, x, y, p) { const X = x.clone().addScaledVector(y, -x.dot(y)).normalize(), Z = V().crossVectors(X, y); out.makeBasis(X, y, Z).setPosition(p); }

function specchia(g) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array; for (let i = 0; i < P.length; i += 3) P[i] = -P[i]; for (let i = 0; i < N.length; i += 4) N[i] = -N[i];
  for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 2]; I[i + 2] = t; } g.computeBoundingSphere();
}

export async function caricaBraccia(url, { lato, materiali } = {}) {
  const dir = url.replace(/[^/]*$/, ''), j = await leggiModello(url), mats = materiali || await Promise.all(j.materiali.map(x => creaMateriale(x, dir, { lato })));
  return { destra: new Braccio(j, mats, false), sinistra: new Braccio(j, mats, true), materiali: mats, dati: j };
}
// Specchia una posa del polso (da destra a sinistra e viceversa).
export function specchiaMatrice(x, out = M()) { const k = out.copy(x).elements; k[1] = -k[1]; k[2] = -k[2]; k[4] = -k[4]; k[8] = -k[8]; k[12] = -k[12]; return out; }
