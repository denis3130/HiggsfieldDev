// I polsi. La svasatura della manopola ha un osso suo: segue la mano solo per i primi gradi e poi si ferma, come una manopola vera (attaccata
// alla mano, a polso piegato l'avambraccio le usciva da una parete). E la mano che tiene la spada si raddrizza un poco girando attorno
// all'impugnatura: la spada resta esattamente dov'è, cambiano solo polso e gomito. Si fa dopo le clip, prima delle stoffe.
import * as THREE from '../tre/three.module.min.js';
import { raggiungi } from './piedi.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), RAD = Math.PI / 180;
// gradi: quanto segue la svasatura (oltre tocca il bracciale); la piega del polso a cui si tende; quanto la mano può rotolare attorno
// all'impugnatura e quanto l'impugnatura può mettersi di traverso nel pugno
export const POLSO = { manica: 16, piega: 38, rotola: 26, traverso: 17 };
const _a = V(), _b = V(), _c = V(), _d = V(), _h = V(), _s = V(), _x = V(), _q = Q(), _q1 = Q(), _qm = Q(), _qp = Q();
const dolce = (x, m) => m * Math.tanh(x / m), giro = (o, out) => { o.matrixWorld.decompose(_x, out, _s); return out; }, luogo = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
// rotazione dal vettore asse per angolo
const daVettore = (v, out) => { const a = v.length(); return a < 1e-6 ? out.identity() : out.setFromAxisAngle(_x.copy(v).multiplyScalar(1 / a), a); };

// a braccio piegato la cubitiera si stringe sul gomito: di quanto rientra (metri) e di quanto si riduce. Quanto gira lo dice la clip
const GOMITO = { rientra: 0.03, riduce: 0.05 };
export class Gomiti {
  constructor(o) { this.lati = ['Left', 'Right'].map((l) => ({ b: o[l + 'ForeArm'], p: o[l + 'Gomito'] })).filter((L) => L.b && L.p); for (const L of this.lati) { L.y0 = V().set(0, 1, 0).applyQuaternion(L.b.quaternion); L.posto = L.p.position.clone(); } }      // con lo scheletro a riposo
  aggiorna() { for (const L of this.lati) { _d.set(0, 1, 0).applyQuaternion(L.b.quaternion); const k = Math.sin(_d.angleTo(L.y0) / 2) ** 3; L.p.position.copy(L.posto).addScaledVector(_d.sub(L.y0).normalize(), GOMITO.rientra * k); L.p.scale.setScalar(1 - GOMITO.riduce * k); } }
}

export class Polsi {
  static OSSA = ['RightArm', 'RightForeArm', 'RightHand', 'PresaD'];      // quelle che ritocca: prima della posa dopo vanno rimesse com'erano
  constructor(o) {
    this.maniche = ['Left', 'Right'].map((l) => ({ m: o[l + 'Hand'], p: o[l + 'Polsino'] })).filter((L) => L.m && L.p);
    for (const L of this.maniche) L.y0 = V().set(0, 1, 0).applyQuaternion(L.m.quaternion);      // con lo scheletro a riposo
    this.su = o.RightArm; this.giu = o.RightForeArm; this.mano = o.RightHand; this.presa = o.PresaD; this.arma = o.Spada || o.PresaD; this.ok = !!(this.su && this.giu && this.mano && this.presa); this.attivi = true;
  }
  aggiorna() { if (!this.attivi) return; if (this.ok) this._raddrizza(); for (const L of this.maniche) this._manica(L); }
  _raddrizza() {
    const { su, giu, mano, presa, arma } = this; mano.updateWorldMatrix(true, false); presa.updateWorldMatrix(false, true); luogo(giu, _a); luogo(mano, _b); _a.subVectors(_b, _a).normalize(); giro(mano, _qm); _d.set(0, 1, 0).applyQuaternion(_qm);      // avambraccio, polso, mano
    _c.crossVectors(_d, _a); const s = _c.length(), an = Math.atan2(s, _d.dot(_a)), via = an - dolce(an, POLSO.piega * RAD); if (via < 0.004 || s < 1e-6) return;
    luogo(presa, _a); giro(presa, _qp); _h.set(0, 1, 0).applyQuaternion(giro(arma, _q)); _c.multiplyScalar(via / s);      // _a: il centro del pugno, _h: l'impugnatura
    const lungo = _c.dot(_h); _c.addScaledVector(_h, -lungo); const tr = _c.length(); if (tr > 1e-6) _c.multiplyScalar(dolce(tr, POLSO.traverso * RAD) / tr); _c.addScaledVector(_h, dolce(lungo, POLSO.rotola * RAD));
    daVettore(_c, _q1); _qm.premultiply(_q1); _b.sub(_a).applyQuaternion(_q1).add(_a); raggiungi(su, giu, mano, _d.copy(_b), _qm);
    presa.quaternion.copy(giro(mano, _q).invert()).multiply(_qp); presa.updateMatrixWorld(true);
  }
  _manica({ m, p, y0 }) {
    _a.set(0, 1, 0).applyQuaternion(m.quaternion); _c.crossVectors(y0, _a); const s = _c.length(), an = Math.atan2(s, _a.dot(y0)); p.quaternion.copy(m.quaternion);
    if (s > 1e-6) p.quaternion.premultiply(_q.setFromAxisAngle(_c.multiplyScalar(1 / s), dolce(an, POLSO.manica * RAD) - an)); p.updateMatrixWorld(true);      // la torsione tutta, della piega solo i primi gradi
  }
}
