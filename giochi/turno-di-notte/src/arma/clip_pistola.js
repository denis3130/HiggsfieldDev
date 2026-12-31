// Animazioni della pistola. Ogni clip restituisce { durata, posa(t, e, k, vista), eventi }: `e` e' la posa da riempire, `k` quanto pesa la clip (0..1) all'entrata e all'uscita.
import * as THREE from '../../lib/three/three.module.js';
import { Curva, liscio, liscissimo, tra, mescolaMatrici } from './curve.js';
import { daAngoli, PosaDita, specchiaMatrice } from './braccia.js';
import { ispeziona } from './giro.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4(), UNO = V(1, 1, 1), g = Math.PI / 180, E = new THREE.Euler(0, 0, 0, 'YXZ');
// una traccia di spostamenti rispetto alla posa di base: [t, x, y, z, su, sinistra, rollio] (metri, gradi)
export class Traccia {
  constructor(k) { this.p = new Curva(k.map(c => [c[0], c.slice(1, 4)])); this.r = new Curva(k.map(c => [c[0], c.slice(4, 7)])); this.v = V(); this.w = [0, 0, 0]; this.q = Q(); }
  a(t, out) { this.p.a(t, this.v); this.r.a(t, this.v2 ||= V()); this.q.setFromEuler(E.set(this.v2.x * g, this.v2.y * g, this.v2.z * g)); return out.compose(this.v, this.q, UNO); }
}
// posa libera della mano sinistra, scritta con i versi delle dita e del dorso
export const manoS = (p, dita, dorso) => { const y = V(-dita[0], dita[1], dita[2]).normalize(), z = V(-dorso[0], dorso[1], dorso[2]); z.addScaledVector(y, -z.dot(y)).normalize(); const m = M().makeBasis(V().crossVectors(y, z), y, z).setPosition(-p[0], p[1], p[2]); return specchiaMatrice(m, m.clone()); };
const A = M(), B = M(), C = M(), D = M(), I = M();
export const RIPOSO_S = { palmo: .05, pollice: [-.10, .10, .05, .05, .10], indice: [.02, .40, .50, .30], medio: [0, .48, .55, .32], anulare: [-.01, .55, .60, .35], mignolo: [-.03, .60, .60, .35] };

// ---- ricarica ---- tempi in quote della durata, cosi' segue quella vera del gioco
function ricarica(vista, { arma: a, vuota = false, durata = vuota ? 1.95 : 1.45 }) {
  const T = durata, q = vuota ? .50 / .62 : 1, u = x => x * T * q; // nella ricarica a vuoto l'innesto cade prima: dopo c'e' il carrello da tirare
  // l'arma si gira verso chi guarda, si ferma per l'innesto, prende il colpo del caricatore, torna
  const pist = new Traccia([[0, 0, 0, 0, 0, 0, 0], [u(.10), -.020, .020, .004, 12, 8, -14], [u(.24), -.046, .050, .006, 22, 20, -34], [u(.42), -.050, .052, .006, 24, 22, -38], [u(.55), -.049, .048, .008, 23, 21, -37], [u(.615), -.047, .064, .004, 28, 21, -35], [u(.70), -.046, .052, .006, 22, 19, -30],
    ...(vuota ? [[T * .63, -.030, .022, -.050, 6, 44, -10], [T * .70, -.006, .004, -.092, 2, 56, -4], [T * .745, .004, .002, -.080, 5, 57, -4], [T * .79, -.022, .010, -.104, 0, 40, -6], [T * .90, -.012, .008, 0, 3, 6, -3], [T, 0, 0, 0, 0, 0, 0]] : [[u(.84), -.016, .014, .004, 7, 6, -9], [T, 0, 0, 0, 0, 0, 0]])]);
  const pos = vista.mani, dita = vista.dita, apertaS = daAngoli(vista.B.dati, RIPOSO_S), CINTA = manoS([-.10, -.40, -.16], [.35, .55, -.75], [-.60, -.60, -.50]), asse = V(...(a.corse.caricatore_asse || [0, -.955, .296]));
  const giu = u(.09), prende = u(.30), sotto = u(.47), dentro = u(.605), lascia = u(.70), torna = T * (vuota ? .90 : .92), tiraDa = T * .625, tiraPresa = T * .69, tiraFine = T * .75, molla = T * .762;
  const cadeV = V(), vecchio = { matrice: M(), visibile: true }, nuovo = { matrice: M(), visibile: true }, premuto = fletti2(dita[a.def.destra], vista);
  return {
    durata: T, entra: .001, uscita: .10, finisce: true, fermo: true,
    eventi: [[u(.075), 'suono', 'sgancio'], [u(.10), 'caricatore_cade'], [u(.27), 'suono', 'stoffa'], [u(.555), 'suono', 'inserisce'], [u(.605), 'suono', 'innesto'], ...(vuota ? [[T * .69, 'suono', 'mano'], [T * .715, 'suono', 'carrello_indietro'], [T * .762, 'suono', 'carrello_avanti']] : [])],
    posa(t, e, k, v) {
      pist.a(t, A); e.arma.multiply(A); const G = e.arma, S = e.sinistra;
      // pollice destro sullo sgancio
      const pr = liscio(tra(t, u(.03), u(.07))) * (1 - liscio(tra(t, u(.12), u(.20)))); if (pr > 0) e.ditaD.mescola(dita[a.def.destra], premuto, pr);
      if (vuota) { e.carrello = t < tiraPresa ? 1 : t < tiraFine ? 1 + .0 * tra(t, tiraPresa, tiraFine) : t < molla ? 1 : Math.max(0, 1 - (t - molla) / .030); v.vuota = t < molla; e.cane = 1; }
      // caricatore vecchio: cade lungo l'impugnatura e poi per conto suo
      if (t >= giu) { const c = t - giu, s = Math.min(.5, .35 * c + 4.6 * c * c); if (!vecchio.fermo) { vecchio.fermo = true; vecchio.G0 = G.clone(); } C.copy(s < .10 ? G : vecchio.G1 || (vecchio.G1 = G.clone())); cadeV.copy(asse).multiplyScalar(Math.min(s, .10)); B.makeTranslation(cadeV.x, cadeV.y, cadeV.z); vecchio.matrice.multiplyMatrices(C, B); if (s >= .10) { B.makeTranslation(0, -(s - .10) * 2.2, 0); vecchio.matrice.premultiply(B); } vecchio.visibile = vecchio.matrice.elements[13] > -.55; } else { vecchio.matrice.copy(G); vecchio.visibile = true; }
      // caricatore nuovo: nella mano sinistra dalla cintura fino a dentro
      const HOLD = pos.caric_s || pos[a.def.sinistra]; const pieno = t >= prende;
      const dist = t < sotto ? .085 : t < dentro ? .085 * (1 - liscio(tra(t, sotto, dentro)) * .80) - .017 * tra(t, dentro - .03, dentro) : 0; // quanto manca lungo il pozzetto
      B.makeTranslation(asse.x * Math.max(0, dist), asse.y * Math.max(0, dist), asse.z * Math.max(0, dist)); D.multiplyMatrices(G, B); // dove sta il caricatore quando la mano e' in linea
      I.multiplyMatrices(D, HOLD); // mano in linea col pozzetto
      if (t < giu) { const w = liscio(tra(t, u(.015), giu)); C.multiplyMatrices(G, a.sinistra); mescolaMatrici(C, CINTA, w * .12, S); e.ditaS.mescola(dita[a.def.sinistra], apertaS, w); }
      else if (t < prende) { const w = liscio(tra(t, giu, prende)); C.multiplyMatrices(G, a.sinistra); mescolaMatrici(C, CINTA, .12 + .88 * w, S, cadeV.set(-.03, -.02, .02)); e.ditaS.mescola(apertaS, dita.caric_s || apertaS, liscio(tra(t, u(.22), prende))); }
      else if (t < dentro) { const w = liscissimo(tra(t, prende, sotto)); mescolaMatrici(CINTA, I, w, S, cadeV.set(-.035, -.035, .03)); e.ditaS.copia(dita.caric_s || apertaS); }
      else if (t < lascia) { S.copy(I); if (t > dentro + .04) { const w = liscio(tra(t, dentro + .04, lascia)); B.makeTranslation(-.012 * w, -.030 * w, .004 * w); S.premultiply(B); } e.ditaS.mescola(dita.caric_s || apertaS, apertaS, liscio(tra(t, dentro + .05, lascia))); }
      else {
        B.makeTranslation(-.012, -.030, .004); C.copy(I).premultiply(B); I.multiplyMatrices(G, a.sinistra);
        if (!vuota) { mescolaMatrici(C, I, liscio(tra(t, lascia, torna)), S, cadeV.set(-.030, -.004, .01)); e.ditaS.mescola(apertaS, dita[a.def.sinistra], liscio(tra(t, lascia + .5 * (torna - lascia), torna))); }
        else {
          const TIRA = pos.tira_s || pos[a.def.sinistra], corsa = a.corse.carrello[2] * tra(t, tiraPresa, tiraFine) * .20; B.makeTranslation(0, 0, corsa + a.corse.carrello[2] * .8); D.multiplyMatrices(G, B).multiply(TIRA); // carrello gia' arretrato: la mano lo tira ancora un filo e lo lascia andare
          if (t < tiraPresa) { mescolaMatrici(C, D, liscio(tra(t, lascia, tiraPresa)), S, cadeV.set(-.055, .035, .02)); e.ditaS.mescola(apertaS, dita.tira_s || apertaS, liscio(tra(t, lascia + .4 * (tiraPresa - lascia), tiraPresa))); }
          else if (t < molla) { S.copy(D); e.ditaS.copia(dita.tira_s || apertaS); }
          else { const w = tra(t, molla, torna); B.makeTranslation(-.010, .022, .060); C.copy(D).premultiply(B); if (w < .28) mescolaMatrici(D, C, liscio(w / .28), S); else mescolaMatrici(C, I, liscio((w - .28) / .72), S, cadeV.set(-.045, -.01, .02)); e.ditaS.mescola(dita.tira_s || apertaS, dita[a.def.sinistra], liscio(tra(t, molla, torna))); }
        }
      }
      nuovo.matrice.copy(S).multiply(inversa(HOLD, C)); nuovo.visibile = pieno && t < dentro; if (t >= dentro) { e.caric = null; e.caric2 = vecchio; } else { e.caric = vecchio; e.caric2 = nuovo; } if (t < giu) { e.caric = null; e.caric2 = null; }
      e.staccata = true;
    },
  };
}
const cache = new WeakMap(); function inversa(m, out) { let i = cache.get(m); if (!i) cache.set(m, i = m.clone().invert()); return i; }
function fletti2(p, v) { const o = new PosaDita(p.v), i = 1 * 4, q = Q().fromArray(o.v, i).multiply(Q().setFromEuler(new THREE.Euler(-.10, .14, .22))); q.toArray(o.v, i); return o; } // pollice che si allunga sul pulsante

// ---- prenderla in mano ----
function estrai(vista, { arma: a, durata = .42 }) {
  const T = durata, pist = new Traccia([[0, .05, -.26, .06, -48, -8, -14], [T * .55, .006, .010, .004, 7, 2, 4], [T * .8, 0, .002, 0, 1, 0, 1], [T, 0, 0, 0, 0, 0, 0]]), apertaS = daAngoli(vista.B.dati, RIPOSO_S), DA = manoS([-.08, -.36, -.18], [.4, .5, -.75], [-.8, .2, -.4]);
  return { durata: T, entra: .001, uscita: .08, finisce: true, eventi: [[.02, 'suono', 'stoffa']], posa(t, e, k, v) { pist.a(t, A); e.arma.multiply(A); C.multiplyMatrices(e.arma, a.sinistra); mescolaMatrici(DA, C, liscio(tra(t, T * .22, T * .85)), e.sinistra); e.ditaS.mescola(apertaS, vista.dita[a.def.sinistra], liscio(tra(t, T * .5, T * .9))); e.staccata = true; } };
}
export const pistola = { ispeziona, ricarica, prende: estrai };
