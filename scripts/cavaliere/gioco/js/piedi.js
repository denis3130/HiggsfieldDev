// I piedi non slittano quando si ferma: una catena di due ossa che arriva dove le si dice, e il passetto per rimettersi in posa.
import * as THREE from '../tre/three.module.min.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _h = V(), _k = V(), _a = V(), _t = V(), _u = V(), _p = V(), _n = V(), _s = V(), _x = V(), _q = Q(), _q1 = Q(), _q2 = Q(), _qp = Q(), _qs = Q(), _qg = Q();
const giro = (o, out) => { o.matrixWorld.decompose(_x, out, _s); return out; }, luogo = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
const dolce = (a, b, x) => { const y = Math.min(1, Math.max(0, (x - a) / (b - a))); return y * y * (3 - 2 * y); };

// su, giu, fine: le ossa (coscia, stinco, piede o braccio, avambraccio, mano); dove: il punto nel mondo; verso: il giro nel mondo di `fine`.
// Il ginocchio (o il gomito) resta dalla parte in cui era. Le matrici del mondo devono essere fresche; alla fine lo sono di nuovo
export function raggiungi(su, giu, fine, dove, verso) {
  luogo(su, _h); luogo(giu, _k); luogo(fine, _a); const lu = _k.distanceTo(_h), lf = _a.distanceTo(_k), max = (lu + lf) * 0.997; _t.copy(dove);
  if (_t.distanceTo(_h) > max) { const y = _t.y - _h.y, r = Math.sqrt(Math.max(0, max * max - y * y)), m = Math.hypot(_t.x - _h.x, _t.z - _h.z) || 1e-6; if (r > 0) { _t.x = _h.x + (_t.x - _h.x) * r / m; _t.z = _h.z + (_t.z - _h.z) * r / m; } else _t.sub(_h).setLength(max).add(_h); }
  _u.copy(_t).sub(_h); const d = Math.max(1e-4, _u.length()); _u.multiplyScalar(1 / d);
  // da che parte piega: il ginocchio di adesso, visto dalla linea anca-caviglia di adesso e girato con lei
  _n.copy(_a).sub(_h).normalize(); _p.copy(_k).sub(_h); _p.addScaledVector(_n, -_p.dot(_n)); _p.applyQuaternion(_q.setFromUnitVectors(_n, _u)); _p.addScaledVector(_u, -_p.dot(_u)); if (_p.lengthSq() < 1e-8) _p.set(0, 0, 1).addScaledVector(_u, -_u.z); _p.normalize();
  const c = Math.min(1, Math.max(-1, (lu * lu + d * d - lf * lf) / (2 * lu * d))), g = _n.copy(_u).multiplyScalar(c).addScaledVector(_p, Math.sqrt(1 - c * c));      // verso il ginocchio nuovo
  _q1.setFromUnitVectors(_x.copy(_k).sub(_h).normalize(), g); const f = _p.copy(_a).sub(_k).applyQuaternion(_q1).normalize(); _k.copy(_h).addScaledVector(g, lu); _q2.setFromUnitVectors(f, _u.copy(_t).sub(_k).normalize());
  giro(su, _qs).premultiply(_q1); giro(giu, _qg).premultiply(_q1).premultiply(_q2);
  su.quaternion.copy(giro(su.parent, _qp).invert()).multiply(_qs); giu.quaternion.copy(_qs.invert()).multiply(_qg); if (verso) fine.quaternion.copy(_qg.invert()).multiply(verso); su.updateMatrixWorld(true);
}

// Quando si ferma: il piede che era a terra resta dov'è, l'altro scende al suo posto, poi tocca al primo, con un passetto. La dissolvenza da sola li
// faceva strisciare anche di mezzo metro. Si corregge la posa dopo le clip, prima delle stoffe. Il posto dei piedi da fermo si impara mentre sta fermo
const PASSETTO = 0.26, POI = 0.18, FINE = 1.1, LONTANO = 1.3, SCIOGLIE = 0.15;
export class Piedi {
  constructor(o) {
    this.lati = ['Left', 'Right'].map((l) => ({ su: o[l + 'UpLeg'], giu: o[l + 'Leg'], fine: o[l + 'Foot'], p: V(), q: Q(), da: V(), daQ: Q(), dove: V(), qv: Q(), cp: V(), cq: Q(), parte: 0, ossa: [o[l + 'UpLeg'], o[l + 'Leg'], o[l + 'Foot']], clip: [Q(), Q(), Q()], mie: [Q(), Q(), Q()], tocco: false })); this.ok = this.lati.every((L) => L.su && L.giu && L.fine);
    this.t = this.s = -1; this.prima = false; this.nuovo = true; this.fermi = {};
  }
  // dopo la posa finita: dove stanno i piedi adesso
  ricorda() { if (this.ok) for (const L of this.lati) { luogo(L.fine, L.p); giro(L.fine, L.q); } this.nuovo = false; }
  azzera() { this.t = this.s = -1; this.nuovo = true; }
  // sta fermo in questa posa: è qui che i piedi devono arrivare quando si ferma (nel riferimento del corpo)
  impara(nome, radice) { if (!this.ok || this.fermi[nome]) return; radice.updateMatrixWorld(true); this.fermi[nome] = this.lati.map((L) => ({ p: radice.worldToLocal(luogo(L.fine, V())), q: giro(radice, Q()).invert().multiply(giro(L.fine, _qp)) })); }
  // dove deve arrivare il piede n: miscela delle pose da ferme, pesi = { nome: peso }. Se non le conosce ancora, dove lo porta la clip
  _meta(n, radice, pesi) {
    let w = 0; for (const k in this.fermi) { const x = pesi[k] || 0; if (x <= 0) continue; const f = this.fermi[k][n]; w += x; if (w === x) { _a.copy(f.p); _qp.copy(f.q); } else { _a.lerp(f.p, x / w); _qp.slerp(f.q, x / w); } }
    const L = this.lati[n]; if (!w) { luogo(L.fine, _a); giro(L.fine, _qp); return; } radice.localToWorld(_a); _qp.premultiply(giro(radice, _qs));
  }
  // il mescolatore riscrive un osso solo se la sua posa è cambiata: dove è rimasta la mia, si rimette quella della clip
  _ripulisci() { for (const L of this.lati) if (L.tocco) { L.ossa.forEach((b, i) => { if (b.quaternion.equals(L.mie[i])) b.quaternion.copy(L.clip[i]); }); L.tocco = false; } }
  // riparte, o comincia una mossa: lo scarto tra il piede disegnato e quello della clip si scioglie in un attimo, nel riferimento del corpo.
  // Prima il piede a mezz'aria saltava al suo posto in un fotogramma
  _sciogli(dt, radice) {
    this.s += dt; const r = 1 - dolce(0, SCIOGLIE, this.s); if (r <= 0) { this.s = -1; return; } radice.updateMatrixWorld(true);
    for (const L of this.lati) {
      luogo(L.fine, _a); L.dove.copy(L.cp); radice.localToWorld(L.dove).lerp(_a, 1 - r); L.qv.copy(L.cq).premultiply(giro(radice, _qs)).slerp(giro(L.fine, _qp), 1 - r);
      L.ossa.forEach((b, i) => L.clip[i].copy(b.quaternion)); raggiungi(L.su, L.giu, L.fine, L.dove, L.qv); L.ossa.forEach((b, i) => L.mie[i].copy(b.quaternion)); L.tocco = true;
    }
  }
  // andava: si muoveva coi passi; fermo: si sta fermando o è fermo
  aggiorna(dt, radice, andava, fermo, pesi) {
    if (this.ok) this._ripulisci(); if (!this.ok || this.nuovo) { this.prima = andava; return; }
    if (this.prima && fermo) {      // si ferma adesso
      const [a, b] = this.lati, terra = a.p.y <= b.p.y ? a : b; this.t = 0; this.s = -1; for (const L of this.lati) { L.da.copy(L.p); L.daQ.copy(L.q); L.parte = L === terra ? POI : 0; }
    }
    this.prima = andava;
    if (!fermo && this.t >= 0) { this.t = -1; this.s = 0; radice.updateMatrixWorld(true); giro(radice, _qs).invert(); for (const L of this.lati) { radice.worldToLocal(L.cp.copy(L.p)); L.cq.copy(_qs).multiply(L.q); } }
    if (this.s >= 0) { this._sciogli(dt, radice); return; }
    if (this.t < 0) return; this.t += dt; if (this.t >= FINE) { this.t = -1; return; }
    radice.updateMatrixWorld(true); let vicini = 0; const scioglie = dolce(FINE - 0.1, FINE, this.t);
    this.lati.forEach((L, n) => {
      const k = dolce(L.parte, L.parte + PASSETTO, this.t); this._meta(n, radice, pesi); const via = Math.hypot(_a.x - L.da.x, _a.z - L.da.z); if (via > LONTANO) { vicini = 2; return; }
      L.dove.copy(L.da).lerp(_a, k); L.dove.y += Math.sin(Math.PI * k) * Math.min(0.13, via * 0.22); L.qv.copy(L.daQ).slerp(_qp, k);
      luogo(L.fine, _a); if (k >= 1 && _a.distanceTo(L.dove) < 0.012) vicini++; if (scioglie > 0) { L.dove.lerp(_a, scioglie); L.qv.slerp(giro(L.fine, _qp), scioglie); } L.ossa.forEach((b, i) => L.clip[i].copy(b.quaternion)); raggiungi(L.su, L.giu, L.fine, L.dove, L.qv); L.ossa.forEach((b, i) => L.mie[i].copy(b.quaternion)); L.tocco = true;
    });
    if (vicini >= 2) this.t = -1;
  }
}
