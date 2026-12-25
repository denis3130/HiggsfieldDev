// Mantello, gonna e pezzi appesi: catene di punti (verlet) appese alle ossa, con capsule sul corpo.
// Riconosce le ossa dal nome: Manto<colonna>_<n>, Gonna<colonna>_<n>, Fodero, Borsa, Chiave, Cordino. Se mancano non fa nulla.
import * as THREE from '../tre/three.module.min.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _s = V(), _q = Q(), _q2 = Q(), _qn = Q(), _qg = Q();
// rigidezza: ritorno alla forma cucita (1/s); aria: freno contro l'aria ferma (1/s); vento: quanto lo sente
const TIPI = {
  Manto: { rigido: 5, aria: 1.7, vento: 1, tela: true }, Gonna: { rigido: 9, aria: 3.2, vento: 0.45, tela: true, anello: true },
  Fodero: { rigido: 32, aria: 4, vento: 0 }, Borsa: { rigido: 34, aria: 5, vento: 0 }, Chiave: { rigido: 9, aria: 1.6, vento: 0.1 }, Cordino: { rigido: 6, aria: 2, vento: 0.3 },
};
// capsule del corpo: osso di partenza, osso d'arrivo, raggio; raggio per il primo tratto del mantello (più stretto: se no usciva dalla cintura come una mensola
// e poi cadeva a piombo) e per la gonna (più largo sulle cosce: se no la piastra la bucava)
const CORPO = [['Hips', 'Spine', 0.185, 0.152], ['Spine', 'neck', 0.17, 0.15], ['LeftArm', 'RightArm', 0.115], ['LeftUpLeg', 'LeftLeg', 0.115, 0.098, 0.13], ['RightUpLeg', 'RightLeg', 0.115, 0.098, 0.13],
  ['LeftLeg', 'LeftFoot', 0.085], ['RightLeg', 'RightFoot', 0.085], ['LeftArm', 'LeftForeArm', 0.075], ['RightArm', 'RightForeArm', 0.075]];
const PIEGA = [0, 18, 30, 40].map((g) => g * Math.PI / 180);      // quanto può piegare il mantello tra un tratto e il successivo: la piega si divide, non cade tutta su una riga
const GRAVITA = 9.8, PASSO = 1 / 60, TRA = [0.25, 0.5, 0.75], ASTA = [0.3, 0.5, 0.7, 0.9];

export class Molle {
  constructor(corpo, ossa, radice) {
    this.catene = []; this.radice = radice; this.tempo = 0; this.nuovo = true; this.precedente = V(); this.avanti = V(); this.vento = new THREE.Vector3(0.5, 0, 0.35);
    radice.updateMatrixWorld(true);
    const colonne = new Map();
    for (const n in ossa) {
      const m = /^(Manto|Gonna)(\d+)_(\d+)$/.exec(n);
      if (m) { const k = m[1] + m[2]; if (!colonne.has(k)) colonne.set(k, { tipo: m[1], col: +m[2], ossa: [] }); colonne.get(k).ossa.push([+m[3], ossa[n]]); } else if (TIPI[n]) colonne.set(n, { tipo: n, col: 0, ossa: [[0, ossa[n]]] });
    }
    for (const c of colonne.values()) { c.ossa.sort((a, b) => a[0] - b[0]); this.catene.push(this._catena(TIPI[c.tipo], c.tipo, c.col, c.ossa.map((o) => o[1]))); }
    this.fili = this._fili();
    this.capsule = CORPO.map(([a, b, r, manto = r, gonna = r]) => ({ a: ossa[a], b: ossa[b], r, manto, gonna, gamba: a.endsWith('Leg'), pa: V(), pb: V() })).filter((c) => c.a && c.b);
  }
  _catena(tipo, nome, col, ossa) {
    const C = { tipo, nome, col, padre: ossa[0].parent, nodi: [], qPadre: Q(), qNascita: ossa[0].parent.getWorldQuaternion(Q()) };
    ossa.forEach((o, i) => {
      // direzione del pezzo nel riferimento dell'osso: verso l'osso dopo, o come il precedente, o verso il basso
      const dir = V(); let l;
      if (ossa[i + 1]) { dir.copy(ossa[i + 1].position); l = dir.length(); } else if (i) { l = C.nodi[i - 1].l; dir.copy(C.nodi[i - 1].dir).multiplyScalar(l); if (o.userData.lungo) l = o.userData.lungo; } else if (nome === 'Fodero') { l = 0.87; dir.set(0, l, 0); } else { o.getWorldQuaternion(_q).invert(); l = 0.16; dir.set(0, -l, 0).applyQuaternion(_q); }
      dir.normalize();
      C.nodi.push({ o, l, dir, riposo: o.quaternion.clone(), testa: V(), testaP: V(), p: V(), prima: V(), ferma: V() });     // p: la punta del pezzo
    });
    return C;
  }
  // fili orizzontali tra colonne vicine: la stoffa non si apre a strisce
  _fili() {
    const F = [];
    for (const nome of ['Manto', 'Gonna']) {
      const L = this.catene.filter((c) => c.nome === nome).sort((a, b) => a.col - b.col); if (L.length < 2) continue;
      const coppie = L.slice(1).map((c, i) => [L[i], c]); if (TIPI[nome].anello && L.length > 3) coppie.push([L.at(-1), L[0]]);
      for (const [a, b] of coppie) for (let i = 0; i < Math.min(a.nodi.length, b.nodi.length); i++) { this._punta(a.nodi[i], _a); this._punta(b.nodi[i], _b); const l = _a.distanceTo(_b); if (l < 0.5) F.push([a.nodi[i], b.nodi[i], l]); }
    }
    return F;
  }
  _punta(n, out) { return out.copy(n.dir).multiplyScalar(n.l).applyMatrix4(n.o.matrixWorld); }
  azzera() { this.nuovo = true; }

  aggiorna(dt, radice) {
    if (!this.catene.length) return;
    const s = radice.scale.x; _a.setFromMatrixPosition(radice.matrixWorld);
    if (_a.distanceTo(this.precedente) > 1.2) this.nuovo = true; const sale = _a.y - this.precedente.y; this.precedente.copy(_a);
    // su un ascensore l'aria viaggia con la cabina: se no, scendendo a 9 m/s, la gonna gli si rovesciava in vita
    if (this.aTerra && !this.nuovo && dt > 0 && Math.abs(sale) > 3 * dt) for (const C of this.catene) { C.nodi[0].testa.y += sale; for (const n of C.nodi) { n.p.y += sale; n.prima.y += sale; } }
    this.avanti.set(0, 0, 1).applyQuaternion(radice.quaternion);
    for (const c of this.capsule) { c.pa.setFromMatrixPosition(c.a.matrixWorld); c.pb.setFromMatrixPosition(c.b.matrixWorld); }
    if (this.capsule[0]) this.dritto = Math.max(0, Math.min(1, ((this.capsule[0].pa.y - radice.position.y) / s - 0.6) / 0.16));      // bacino alto: in piedi (in guardia sta a 0,85 m del modello, in ginocchio a mezzo metro)
    for (const C of this.catene) {
      // forma cucita: dove starebbe la catena se fosse rigida, attaccata al suo osso
      // (le matrici delle ossa le ha appena rifatte js/character.js: getWorldQuaternion() risalirebbe tutto lo scheletro per ogni catena)
      C.padre.matrixWorld.decompose(_c, C.qPadre, _s); C.radiceP = (C.radiceP || V()).copy(C.nodi[0].testa); C.nodi[0].testa.copy(C.nodi[0].o.position).applyMatrix4(C.padre.matrixWorld);
      _q.copy(C.qPadre); _b.copy(C.nodi[0].testa);
      if (C.tipo.tela) {
        // la stoffa cade giù anche se il busto si piega: della schiena tiene quasi solo il verso, non l'inclinazione
        _q2.copy(C.qPadre).multiply(_qn.copy(C.qNascita).invert()); _q2.x = _q2.z = 0; if (_q2.lengthSq() < 1e-6) _q2.w = 1; _q.slerp(_q2.normalize().multiply(C.qNascita), 0.8);
      }
      for (const n of C.nodi) { _q.multiply(n.riposo); _b.addScaledVector(_c.copy(n.dir).applyQuaternion(_q), n.l * s); n.ferma.copy(_b); if (this.nuovo) { n.p.copy(_b); n.prima.copy(_b); } }
      if (this.nuovo) C.radiceP.copy(C.nodi[0].testa);
      // il fodero è appeso a due cinghie: in piedi sta al suo posto, ma da sdraiato (dopo mezzo secondo: una capriola non basta) il peso lo adagia sulla gamba o a terra
      if (C.nome === 'Fodero') { const su = Math.max(0.1, Math.min(1, _c.set(0, 1, 0).applyQuaternion(C.qPadre).y * 1.7 - 0.15)); C.su = this.nuovo ? su : C.su + (su - C.su) * (1 - Math.exp(-dt / 0.4)); }
    }
    if (dt > 0) {
      const n = Math.min(4, Math.max(1, Math.round(dt / PASSO))), h = Math.min(dt, 0.07) / n;
      for (let k = 1; k <= n; k++) this._passo(h, k / n, s);
    }
    this.nuovo = false; this._scrivi(s);
  }
  _passo(h, quota, s) {
    this.tempo += h; const raf = 0.55 + 0.45 * Math.sin(this.tempo * 0.7) * Math.sin(this.tempo * 1.9 + 1);
    const terra = this.radice.position.y + 0.02;
    for (const C of this.catene) {
      const T = C.tipo, tieni = Math.exp(-T.aria * h), k = 1 - Math.exp(-T.rigido * (C.su ?? 1) ** 3 * h); _d.lerpVectors(C.radiceP, C.nodi[0].testa, quota);
      for (let i = 0; i < C.nodi.length; i++) {
        const n = C.nodi[i]; _a.copy(n.p).sub(n.prima).multiplyScalar(tieni * (this.hP ? h / this.hP : 1)); if (_a.length() > 9 * h) _a.setLength(9 * h);
        n.prima.copy(n.p); n.p.add(_a); n.p.y -= GRAVITA * h * h;
        if (T.vento) { const o = this.tempo * 2.3 + C.col * 0.8 + i * 0.5; n.p.x += (this.vento.x * raf + Math.sin(o) * 0.35) * T.vento * h * h * 3; n.p.z += (this.vento.z * raf + Math.cos(o * 0.8) * 0.35) * T.vento * h * h * 3; }
        n.p.lerp(n.ferma, k * (T.tela ? 1 / (1 + i * 0.55) : 1));
      }
      n0(C, _d, s);
    }
    this.hP = h;
    for (let g = 0; g < 3; g++) {
      for (const [a, b, l] of this.fili) { _a.copy(b.p).sub(a.p); const d = _a.length() || 1e-6, e = (d - l * s) / d * 0.45; if (e > 0 || e < -0.2) { a.p.addScaledVector(_a, e); b.p.addScaledVector(_a, -e); } }
      for (const C of this.catene) {
        if (C.nome === 'Manto') this._piega(C, s);
        for (const n of C.nodi) { if (C.tipo.tela) this._fuori(n.p, s, C.nome === 'Gonna' ? 'gonna' : n === C.nodi[0] ? 'manto' : 'r'); if (n.p.y < terra) { n.p.y = terra; n.prima.lerp(n.p, 0.4); } }
        if (C.nome === 'Manto') { this._traPerni(C, s); this._schiena(C, s); } else if (C.nome === 'Fodero') this._asta(C.nodi[0], s);
        _d.lerpVectors(C.radiceP, C.nodi[0].testa, quota); n0(C, _d, s);
      }
    }
  }
  // tra un tratto e il successivo non piega oltre PIEGA: metà la prende quello sopra, metà quello sotto. In ginocchio e a terra no, lì si adagia
  _piega(C, s) {
    const k = this.dritto; if (k <= 0) return; let su = C.nodi[0].testa;
    for (let i = 1; i < C.nodi.length; i++) {
      const a = C.nodi[i - 1], b = C.nodi[i]; _a.copy(a.p).sub(su).normalize(); _b.copy(b.p).sub(a.p).normalize(); _c.crossVectors(_a, _b); const q = _c.length(), an = Math.atan2(q, _a.dot(_b)), oltre = an - PIEGA[i];
      if (oltre > 0.01 && q > 1e-5) { _c.multiplyScalar(1 / q); const g = oltre * 0.5 * k; _a.applyAxisAngle(_c, g); _b.applyAxisAngle(_c, -g); _d.copy(a.p); a.p.copy(su).addScaledVector(_a, a.l * s); _d.sub(a.p); b.p.copy(a.p).addScaledVector(_b, b.l * s); }
      su = a.p;
    }
  }
  // il mantello non passa davanti (al massimo si accosta alla schiena) e, anche in un giro di scatto, non sale sopra le spalle
  _schiena(C, s) {
    let lungo = 0; const y = C.nodi[0].testa.y;
    for (const n of C.nodi) {
      const d = _a.copy(n.p).sub(n.ferma).dot(this.avanti); if (d > 0.1) n.p.addScaledVector(this.avanti, 0.1 - d);
      lungo += n.l * s; const tetto = y - lungo * 0.22; if (n.p.y > tetto) { n.p.y = tetto; n.prima.y = Math.max(n.prima.y, tetto); }
    }
  }
  // anche la stoffa tra un perno e l'altro sta fuori dalle gambe: senza, correndo il polpaccio passa tra due punte e buca la coda. Il primo osso no: gonfierebbe il mantello sotto la cintura
  _traPerni(C, s) {
    for (let i = 1; i < C.nodi.length; i++) {
      const su = C.nodi[i - 1].p, giu = C.nodi[i].p;
      for (const w of TRA) for (const c of this.capsule) {
        if (!c.gamba) continue;
        _e.lerpVectors(su, giu, w); _a.copy(c.pb).sub(c.pa); const t = Math.max(0, Math.min(1, _b.copy(_e).sub(c.pa).dot(_a) / (_a.lengthSq() || 1e-6)));
        _c.copy(_e).sub(_b.copy(c.pa).addScaledVector(_a, t)); const d = _c.length(), r = c.r * s; if (d >= r || d < 1e-5) continue;
        const f = (r - d) / d / (w * w + (1 - w) * (1 - w)); giu.addScaledVector(_c, f * w); su.addScaledVector(_c, f * (1 - w));
      }
    }
  }
  // il fodero è un'asta: nessun punto della sua lunghezza entra nelle gambe
  _asta(n, s) {
    for (const w of ASTA) for (const c of this.capsule) {
      if (!c.gamba) continue;
      _e.lerpVectors(n.testa, n.p, w); _a.copy(c.pb).sub(c.pa); const t = Math.max(0, Math.min(1, _b.copy(_e).sub(c.pa).dot(_a) / (_a.lengthSq() || 1e-6)));
      _c.copy(_e).sub(_b.copy(c.pa).addScaledVector(_a, t)); const d = _c.length(), r = (c.r + 0.005) * s; if (d < r && d > 1e-5) n.p.addScaledVector(_c, (r - d) / d / w);
    }
  }
  _fuori(p, s, quale) {
    for (const c of this.capsule) {
      _a.copy(c.pb).sub(c.pa); const t = Math.max(0, Math.min(1, _b.copy(p).sub(c.pa).dot(_a) / (_a.lengthSq() || 1e-6)));
      _b.copy(c.pa).addScaledVector(_a, t); _c.copy(p).sub(_b); const d = _c.length(), r = c[quale] * s; if (d < r && d > 1e-5) p.addScaledVector(_c, (r - d) / d);
    }
  }
  // dai punti alle rotazioni delle ossa
  _scrivi(s) {
    for (const C of this.catene) {
      _q.copy(C.qPadre); _b.copy(C.nodi[0].testa);
      for (const n of C.nodi) {
        _q2.copy(_q).multiply(n.riposo); _a.copy(n.dir).applyQuaternion(_q2); _c.copy(n.p).sub(_b); if (_c.lengthSq() < 1e-8) _c.copy(_a); _c.normalize();
        _q2.premultiply(_qg.setFromUnitVectors(_a, _c));
        n.o.quaternion.copy(_q.invert()).multiply(_q2); _q.copy(_q2); _b.addScaledVector(_c, n.l * s);
      }
      C.nodi[0].o.updateMatrixWorld(true);
    }
  }
}
// ogni pezzo resta lungo uguale, dalla cucitura in giù
function n0(C, testa, s) { let p = testa; for (const n of C.nodi) { _a.copy(n.p).sub(p); const d = _a.length() || 1e-6; n.p.copy(p).addScaledVector(_a, (n.l * s) / d); p = n.p; } }
