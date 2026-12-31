// Animazioni delle armi lunghe (fucile, mitraglietta, pompa) e del coltello, che vale per tutte. Stesso patto delle clip della pistola: vedi clip_pistola.js.
import * as THREE from '../../lib/three/three.module.js';
import { Curva, liscio, liscissimo, tra, mescolaMatrici } from './curve.js';
import { daAngoli } from './braccia.js';
import { Traccia, manoS, RIPOSO_S } from './clip_pistola.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4(), UNO = V(1, 1, 1);
const A = M(), B = M(), C = M(), D = M(), I = M(), P = M(), v0 = V(), sposta = (x, y, z) => B.makeTranslation(x, y, z);
const cache = new WeakMap(), inversa = m => { let i = cache.get(m); if (!i) cache.set(m, i = m.clone().invert()); return i; };
const BASSO = manoS([-.12, -.42, -.18], [.35, .55, -.75], [-.60, -.60, -.50]); // la sinistra alla cintura, fuori campo
const IDENTITA = M();

// ---- ricarica col caricatore ----  o: { corsa: metri per uscire dal pozzetto, chiude: 'schiaffo' | 'leva', tattica, vuota }
export const caricatore = o => (vista, { arma: a, vuota = false, durata }) => {
  const T = durata || (vuota ? o.vuota : o.tattica), q = vuota ? .78 : 1, u = x => x * T * q, d = a.def, pos = vista.mani, dita = vista.dita, apertaS = daAngoli(vista.B.dati, RIPOSO_S), asse = V(...(a.corse.caricatore_asse || [0, -1, 0]));
  const s = o.sposta || [0, 0, 0], k = (t, x, y, z, su, sin, rol) => [t, x + s[0], y + s[1], z + s[2], su, sin, rol];
  const giu = u(.10), prende = u(.27), sotto = u(.49), dentro = u(.625), lascia = u(.70), colpo = T * .690, torna = T * (vuota ? o.chiude === 'leva' ? .66 : .90 : .93), leva = { va: T * .60, presa: T * .715, fine: T * .800, torna: T * .945 };
  const fine = !vuota ? [[u(.85), -.012, .012, .006, 5, 4, -8]] : o.chiude === 'leva'
    ? [[T * .64, -.012, .010, -.004, 6, 7, 6], [T * .715, -.012, .006, -.022, 5, 10, 16], [T * .795, -.006, .002, -.004, 8, 8, 20], [T * .835, -.012, .004, -.026, 3, 10, 14], [T * .92, -.002, .002, -.004, 1, 2, 4]]
    : [[T * .635, -.030, .040, .014, 12, 10, -20], [colpo - .02, -.026, .040, .014, 11, 9, -17], [colpo + .035, -.010, .036, .010, 9, 5, -11], [T * .78, -.014, .026, .010, 8, 6, -12], [T * .90, -.004, .007, .003, 2, 2, -4]];
  const arma = new Traccia([[0, 0, 0, 0, 0, 0, 0], [u(.10), -.010, .018, .010, 8, 4, -11], k(u(.25), -.034, .044, .018, 16, 12, -29), k(u(.42), -.040, .050, .020, 18, 13, -33), k(u(.56), -.038, .045, .020, 16, 12, -31), k(u(.632), -.036, .062, .014, 20, 12, -29), k(u(.70), -.034, .050, .018, 16, 11, -26), ...fine, [T, 0, 0, 0, 0, 0, 0]]);
  const HOLD = pos[d.caric], presaC = dita[d.caric], TIRA = pos[d.tira], SCH = manoS([-.046, .044, -.006], [.10, .40, -.91], [-.98, .10, -.06]);
  const vecchio = { matrice: M(), visibile: true }, nuovo = { matrice: M(), visibile: true }, cade = V();
  return {
    durata: T, entra: .001, uscita: .10, finisce: true, fermo: true,
    eventi: [[u(.085), 'suono', 'sgancio'], [u(.25), 'suono', 'stoffa'], [u(.612), 'suono', 'innesto'], ...(!vuota ? [] : o.chiude === 'leva' ? [[leva.presa - .02, 'suono', 'mano'], [leva.presa + .03, 'suono', 'carrello_indietro'], [leva.fine - .01, 'suono', 'carrello_avanti']] : [[colpo - .01, 'suono', 'carrello_avanti']])],
    posa(t, e, _, v) {
      arma.a(t, A); e.arma.multiply(A); const G = e.arma, S = e.sinistra; e.staccata = true;
      if (vuota && o.chiude === 'schiaffo') { e.carrello = t < colpo ? 1 : Math.max(0, 1 - (t - colpo) / .035); v.vuota = t < colpo; }
      // il vecchio scivola fuori e cade
      if (t >= giu) { const c = t - giu, L = o.corsa, x = Math.min(.8, .45 * c + 4.7 * c * c); if (!vecchio.fermo) { vecchio.fermo = true; vecchio.G1 = null; } C.copy(x < L ? G : vecchio.G1 || (vecchio.G1 = G.clone())); cade.copy(asse).multiplyScalar(Math.min(x, L)); vecchio.matrice.multiplyMatrices(C, sposta(cade.x, cade.y, cade.z)); if (x >= L) vecchio.matrice.premultiply(sposta(-(x - L) * .15, -(x - L) * 1.9, 0)); vecchio.visibile = vecchio.matrice.elements[13] > -.75; }
      // il nuovo arriva dalla cintura e sale nel pozzetto
      const manca = t < sotto ? o.corsa : t < dentro ? o.corsa * (1 - liscio(tra(t, sotto, dentro - .035)) * .82) - o.corsa * .18 * tra(t, dentro - .035, dentro) : 0, m = Math.max(0, manca);
      D.multiplyMatrices(G, sposta(asse.x * m, asse.y * m, asse.z * m)); I.multiplyMatrices(D, HOLD);
      if (t < prende) { const w = liscio(tra(t, u(.02), prende)); C.multiplyMatrices(G, a.sinistra); mescolaMatrici(C, BASSO, w, S, v0.set(-.05, -.02, .03)); if (t < u(.18)) e.ditaS.mescola(dita[d.sinistra], apertaS, liscio(tra(t, 0, u(.10)))); else e.ditaS.mescola(apertaS, presaC, liscio(tra(t, u(.18), prende))); }
      else if (t < dentro) { mescolaMatrici(BASSO, I, liscissimo(tra(t, prende, sotto)), S, v0.set(-.040, -.030, .035)); e.ditaS.copia(presaC); }
      else {
        // spinge, apre la mano, si stacca verso di se'
        const w = liscio(tra(t, dentro + .035, lascia)); C.copy(I).premultiply(sposta(-.030 * w, -.022 * w, .010 * w));
        if (t < lascia) { S.copy(C); e.ditaS.mescola(presaC, apertaS, w); }
        else if (vuota && o.chiude === 'schiaffo') { // col palmo sullo sgancio dell'otturatore
          D.multiplyMatrices(G, SCH); I.copy(D).premultiply(sposta(-.060, .004, .020));
          if (t < colpo - .055) { mescolaMatrici(C, I, liscio(tra(t, lascia, colpo - .055)), S, v0.set(-.030, 0, .01)); e.ditaS.copia(apertaS); }
          else if (t < colpo + .03) { mescolaMatrici(I, D, tra(t, colpo - .055, colpo) ** 1.6, S); e.ditaS.copia(apertaS); }
          else { C.multiplyMatrices(G, a.sinistra); mescolaMatrici(D, C, liscio(tra(t, colpo + .03, torna)), S, v0.set(-.055, -.015, .01)); e.ditaS.mescola(apertaS, dita[d.sinistra], liscio(tra(t, colpo + .5 * (torna - colpo), torna))); }
        } else { I.multiplyMatrices(G, a.sinistra); mescolaMatrici(C, I, liscio(tra(t, lascia, torna)), S, v0.set(-.040, -.020, .01)); e.ditaS.mescola(apertaS, dita[d.sinistra], liscio(tra(t, lascia + .45 * (torna - lascia), torna))); }
      }
      // la destra lascia l'impugnatura e tira la leva
      if (vuota && o.chiude === 'leva' && t > leva.va && t < leva.torna) {
        const c = t < leva.presa ? 0 : t < leva.fine ? liscio(tra(t, leva.presa, leva.fine)) : Math.max(0, 1 - (t - leva.fine) / .035), [cx, cy, cz] = a.corse.carrello, f = t < leva.fine ? c : 1; e.carrello = c; D.multiplyMatrices(sposta(cx * f, cy * f, cz * f), TIRA);
        if (t < leva.presa) { mescolaMatrici(a.destra, D, liscio(tra(t, leva.va, leva.presa)), P, v0.set(.035, .010, .010)); e.ditaD.mescola(dita[d.destra], dita[d.tira], liscio(tra(t, leva.va, leva.presa - .03))); }
        else if (t < leva.fine) { P.copy(D); e.ditaD.copia(dita[d.tira]); }
        else { const w = tra(t, leva.fine, leva.torna); D.premultiply(sposta(.022 * liscio(w * 4), 0, .012 * liscio(w * 4))); mescolaMatrici(D, a.destra, liscio(w), P, v0.set(.030, 0, .010)); e.ditaD.mescola(dita[d.tira], dita[d.destra], liscio(w)); }
        e.prende = P;
      }
      nuovo.matrice.copy(S).multiply(inversa(HOLD)); nuovo.visibile = t >= prende - .02 && t < dentro; e.caric = t < giu ? null : t < dentro ? vecchio : null; e.caric2 = t < giu ? null : t < dentro ? nuovo : vecchio;
    },
  };
};

// ---- pompa: una cartuccia alla volta ---- la guida la partita: vista.fase = { n: 'apre' | 'cartuccia' | 'chiude', q: 0..1 }
const PORTA = new Traccia([[0, 0, 0, 0, 0, 0, 0], [1, -.052, .066, .030, 17, 17, -50]]);
const VIA_CARTUCCIA = new Traccia([[0, .004, -.105, -.070, 34, 0, 0], [.30, .001, -.034, -.106, 20, 0, 0], [.40, 0, -.016, -.116, 13, 0, 0], [.62, 0, .018, -.160, 3, 0, 0], [.74, 0, .0265, -.206, 0, 0, 0], [1, 0, .0265, -.206, 0, 0, 0]]); // fondello della cartuccia, nel sistema dell'arma
export function cartucce(vista, { arma: a, vuota = false }) {
  const d = a.def, dita = vista.dita, HOLD = vista.mani.pompa_cart_s, presa = dita.pompa_cart_s, apertaS = daAngoli(vista.B.dati, RIPOSO_S), FERMA = M(), SH = M(); let ultima = null, suonata = false, X = M();
  return {
    durata: 1e9, entra: .001, uscita: .08, finisce: true, fermo: true, eventi: [[.05, 'suono', 'stoffa']],
    posa(t, e, _, v) {
      const f = v.fase || ultima || { n: 'apre', q: 0 }; ultima = f; const { n, q } = f, S = e.sinistra; e.staccata = true;
      const w = n === 'apre' ? liscio(q) : n === 'cartuccia' ? 1 : 1 - (vuota ? liscio(tra(q, .10, .46)) : liscio(q)), urto = n === 'cartuccia' ? Math.sin(Math.PI * tra(q, .40, .80)) : 0;
      PORTA.a(w, A); e.arma.multiply(A).multiply(sposta(0, .005 * urto, -.007 * urto)); const G = e.arma;
      // la via della mano in questo gesto
      const inMano = c => { VIA_CARTUCCIA.a(Math.min(c, .655), SH); return X.multiplyMatrices(G, SH).multiply(HOLD); }; e.cart = null; e.elevatore = 0;
      if (n === 'apre') { C.multiplyMatrices(G, a.sinistra); mescolaMatrici(C, BASSO, liscio(q), S, v0.set(-.05, -.02, .02)); e.ditaS.mescola(dita[d.sinistra], q < .5 ? apertaS : presa, liscio(q)); }
      else if (n === 'cartuccia') {
        if (q < .30) mescolaMatrici(BASSO, inMano(.30), liscio(q / .30), S, v0.set(-.02, -.02, .02)); else if (q < .72) S.copy(inMano(q)); else { FERMA.copy(inMano(.72)); mescolaMatrici(FERMA, BASSO, liscio(tra(q, .72, 1)), S, v0.set(-.03, 0, .02)); }
        e.ditaS.mescola(presa, apertaS, liscio(tra(q, .66, .78)) * (1 - liscio(tra(q, .86, 1)))); if (q < .80) { VIA_CARTUCCIA.a(q, SH); if (q < .30) SH.multiplyMatrices(D.copy(G).invert(), S).multiply(inversa(HOLD)); e.cart = SH; } e.elevatore = liscio(tra(q, .34, .46)) * (1 - liscio(tra(q, .74, .84)));
      } else {
        const p = vuota ? tra(q, 0, .50) : tra(q, 0, .92); if (vuota) { e.carrello = liscio(tra(q, .54, .70)) * (1 - liscio(tra(q, .76, .93))); if (q > .54 && !suonata) { suonata = true; v.uscite.push(['suono', 'pompa']); } if (q > .68 && suonata === true) { suonata = 2; v.uscite.push(['bossolo']); } v.pompata(e); }
        C.multiplyMatrices(e.arma, sposta(0, 0, a.corse.carrello[2] * (e.carrello || 0))).multiply(a.sinistra); mescolaMatrici(BASSO, C, liscio(p), S, v0.set(-.05, -.02, .02)); e.ditaS.mescola(apertaS, dita[d.sinistra], liscio(tra(p, .4, 1)));
      }
    },
  };
}

// ---- metterla in mano ----
export function imbraccia(vista, { arma: a, durata = .55 }) {
  const T = durata, arma = new Traccia([[0, .03, -.30, .05, -40, -12, -20], [T * .56, .004, .013, .006, 6, 3, 5], [T * .80, -.001, .002, -.002, 0, 0, 1], [T, 0, 0, 0, 0, 0, 0]]), apertaS = daAngoli(vista.B.dati, RIPOSO_S);
  return { durata: T, entra: .001, uscita: .08, finisce: true, eventi: [[.02, 'suono', 'stoffa'], [T * .62, 'suono', 'mano']], posa(t, e) { arma.a(t, A); e.arma.multiply(A); const w = liscio(tra(t, T * .36, T * .74)); C.multiplyMatrices(e.arma, a.sinistra); C.premultiply(sposta(-.035 * (1 - w), -.045 * (1 - w), .035 * (1 - w))); e.sinistra.copy(C); e.ditaS.mescola(apertaS, vista.dita[a.def.sinistra], w); e.staccata = true; } };
}

// ---- guardarla: prima il fianco sinistro, poi il destro ----
export const guarda = (o = {}) => (vista, { arma: a }) => {
  const T = 4.7, arma = new Traccia([[0, 0, 0, 0, 0, 0, 0], [.55, -.060, .030, .010, 6, 36, -14], [.95, -.070, .040, .006, 8, 44, -18], [1.95, -.076, .044, .004, 6, 48, -21], [2.50, -.040, .050, .030, 26, 10, 16], [2.95, -.030, .052, .036, 32, -8, 40], [3.75, -.028, .050, .034, 30, -11, 44], [4.35, -.004, .010, .006, 4, 2, 5], [T, 0, 0, 0, 0, 0, 0]]); let s = 0;
  return { durata: T, entra: .10, uscita: .20, finisce: true, eventi: [[.04, 'suono', 'stoffa'], [2.2, 'suono', 'stoffa']], posa(t, e, k, v) { arma.a(t, A); mescolaMatrici(IDENTITA, A, k, D); e.arma.multiply(D); if (o.pompa) { e.carrello = .55 * liscio(tra(t, 3.0, 3.22)) * (1 - liscio(tra(t, 3.52, 3.70))); if (t > 3.0 && !s) { s = 1; v.uscite.push(['suono', 'pompa']); } } } };
};

// ---- coltello: fendente con la sinistra, da sinistra a destra; l'arma resta nella destra ----
class Lama { // chiavi [t, impugnatura, verso della lama, verso del filo]
  constructor(k) { const x = V(), y = V(), z = V(), m = M(); this.p = new Curva(k.map(c => [c[0], c[1]])); this.q = new Curva(k.map(([t, , l, f]) => { z.set(...l).normalize().negate(); y.set(...f).negate(); y.addScaledVector(z, -y.dot(z)).normalize(); x.crossVectors(y, z); return [t, Q().setFromRotationMatrix(m.makeBasis(x, y, z)).toArray()]; }), { giro: true }); this.v = V(); this.g = Q(); }
  a(t, out) { return out.compose(this.p.a(t, this.v), this.q.a(t, this.g), UNO); }
}
export function coltello(vista, { arma: a, durata = .72 }) {
  const T = durata, c = T / .72, HOLD = vista.mani.coltello_s, presa = vista.dita.coltello_s, apertaS = daAngoli(vista.B.dati, RIPOSO_S), K = M(), via = new Traccia([[0, 0, 0, 0, 0, 0, 0], [.10 * c, .060, -.060, .040, -13, -18, -18], [.32 * c, .070, -.075, .046, -16, -22, -22], [.56 * c, .018, -.018, .012, -4, -5, -6], [T, 0, 0, 0, 0, 0, 0]]);
  const lama = new Lama([[0, [-.36, -.30, -.20], [-.20, .80, -.56], [.75, .0, -.60]], [.055 * c, [-.340, -.200, -.250], [-.15, .85, -.50], [.75, -.05, -.60]], [.110 * c, [-.190, -.058, -.350], [.05, .86, -.50], [.80, -.20, -.50]], [.165 * c, [-.062, -.052, -.415], [.60, .62, -.50], [.55, -.55, -.55]], [.235 * c, [.030, -.095, -.390], [.93, .16, -.32], [.05, -.60, -.75]], [.33 * c, [.035, -.200, -.300], [.95, -.12, -.25], [-.20, -.70, -.65]], [.46 * c, [-.100, -.345, -.220], [.60, .30, -.70], [.30, -.60, -.60]], [.56 * c, [-.22, -.47, -.18], [.20, .50, -.84], [.70, -.20, -.50]]]), e2 = { matrice: K, visibile: true };
  return { durata: T, entra: .001, uscita: .08, finisce: true, fermo: true, eventi: [], posa(t, e) {
    via.a(t, A); e.arma.multiply(A); const S = e.sinistra; e.staccata = true; lama.a(t, K); I.multiplyMatrices(K, HOLD); C.multiplyMatrices(e.arma, a.sinistra);
    if (t < .055 * c) { const w = liscio(t / (.055 * c)); mescolaMatrici(C, I, w, S, v0.set(-.03, -.10, .03)); e.ditaS.mescola(vista.dita[a.def.sinistra], presa, Math.min(1, w * 2)); K.multiplyMatrices(S, inversa(HOLD)); e2.visibile = false; }
    else if (t < .54 * c) { S.copy(I); e.ditaS.copia(presa); e2.visibile = true; }
    else { const w = liscio(tra(t, .54 * c, T * .97)); mescolaMatrici(I, C, w, S, v0.set(-.05, -.02, .02)); e.ditaS.mescola(t < .60 * c ? presa : apertaS, vista.dita[a.def.sinistra], liscio(tra(t, .60 * c, T * .97))); e2.visibile = t < .565 * c; }
    e.lama = e2;
  } };
}
