// Il numero con la pistola («ispeziona»): tre serie di giri attorno all'indice, come nel video di riferimento. I tempi delle chiavi sono quelli del video, il numero comincia a INIZIO.
// theta = angolo della canna nel suo piano: 0 in piano in avanti, 90 in su, 180 verso chi guarda, 270 in giu' (gradi, continui). Mai toccarli a caso: li ha dettati il video, fotogramma per fotogramma.
import * as THREE from '../../lib/three/three.module.js';
import { Curva, liscio, tra, mescolaMatrici } from './curve.js';
import { daAngoli, PosaDita, specchiaMatrice } from './braccia.js';

export const INIZIO = .42, FINE = 8.78;
const THETA = [
  [[1.00, 48], [1.03, 38], [1.07, 25], [1.10, 0], [1.13, -30], [1.17, -62], [1.20, -95], [1.23, -125], [1.27, -160], [1.30, -187], [1.33, -215], [1.37, -250], [1.40, -275], [1.43, -292], [1.47, -322], [1.50, -355], [1.53, -392], [1.57, -438], [1.60, -465], [1.63, -490], [1.67, -520], [1.70, -560], [1.73, -600], [1.77, -630], [1.80, -645], [1.83, -675], [1.87, -720], [1.90, -755], [1.93, -780], [1.97, -800], [2.00, -812], [2.05, -818], [2.15, -818], [2.20, -812], [2.23, -780], [2.27, -715], [2.30, -630], [2.33, -590], [2.37, -540], [2.40, -455], [2.43, -425], [2.47, -390], [2.50, -355], [2.53, -300], [2.57, -268], [2.60, -250], [2.63, -222], [2.67, -180], [2.70, -95], [2.73, -70], [2.77, -48], [2.80, -25], [2.83, 20], [2.87, 82], [2.90, 102], [2.93, 138], [2.97, 182], [3.00, 257], [3.03, 287], [3.07, 308], [3.10, 332], [3.13, 367], [3.17, 440], [3.20, 465], [3.23, 490], [3.27, 535], [3.30, 605], [3.33, 640], [3.37, 662], [3.40, 690], [3.43, 750], [3.47, 806], [3.50, 830], [3.53, 858], [3.57, 905], [3.60, 985], [3.63, 1005], [3.67, 1030], [3.70, 1052], [3.73, 1082], [3.77, 1150], [3.80, 1175], [3.83, 1195], [3.87, 1245], [3.90, 1335], [3.93, 1360], [3.97, 1382], [4.00, 1415], [4.03, 1445], [4.07, 1456], [4.12, 1457]],
  [[4.74, 150], [4.77, 140], [4.80, 125], [4.83, 100], [4.87, 72], [4.90, 45], [4.93, 15], [4.97, -10], [5.00, -35], [5.03, -62], [5.07, -95], [5.10, -122], [5.13, -150], [5.17, -174], [5.20, -207], [5.23, -250], [5.27, -280], [5.30, -312], [5.33, -350], [5.37, -385], [5.40, -416], [5.43, -452], [5.47, -500], [5.50, -530], [5.53, -543], [5.57, -545], [5.62, -545]],
  [[5.90, 72], [5.93, 80], [5.97, 115], [6.00, 165], [6.03, 205], [6.07, 255], [6.10, 285], [6.13, 315], [6.17, 350], [6.20, 395], [6.23, 450], [6.27, 475], [6.30, 520], [6.33, 565], [6.37, 615], [6.40, 642], [6.43, 675], [6.47, 712], [6.50, 775], [6.53, 815], [6.57, 836], [6.60, 885], [6.63, 925], [6.67, 975], [6.70, 1003], [6.73, 1035], [6.77, 1085], [6.80, 1165], [6.83, 1180], [6.87, 1200], [6.90, 1245], [6.93, 1300], [6.97, 1340], [7.00, 1365], [7.03, 1395], [7.07, 1450], [7.10, 1525], [7.13, 1542], [7.17, 1562], [7.20, 1605], [7.23, 1660], [7.27, 1700], [7.30, 1722], [7.33, 1755], [7.37, 1812], [7.40, 1885], [7.43, 1902], [7.47, 1922], [7.50, 1965], [7.53, 2020], [7.57, 2060], [7.60, 2085], [7.63, 2115], [7.67, 2175], [7.70, 2245], [7.73, 2270], [7.77, 2325], [7.80, 2385], [7.83, 2425], [7.87, 2470], [7.90, 2478], [7.95, 2478]],
];
// quando la pistola e' libera sul dito: [comincia, del tutto libera, si riprende, ripresa]
const LIBERA = [[1.00, 1.09, 4.02, 4.10], [4.765, 4.835, 5.53, 5.61], [5.935, 5.99, 7.86, 7.94]];
const g = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4(), UNO = V(1, 1, 1);
const arma = (x, y, z, imb, bec, rol) => M().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(bec * g, imb * g, rol * g, 'YXZ')), UNO); // imbardata a sinistra, beccheggio in su, rollio antiorario
const polso = (p, dita, dorso) => { const y = V(...dita).normalize(), z = V(...dorso); z.addScaledVector(y, -z.dot(y)).normalize(); return M().makeBasis(V().crossVectors(y, z), y, z).setPosition(...p); };
// A: pistola impugnata (posa dell'arma); P: mano aperta (posa del polso)
export const CHIAVI = [
  ['A', .30, .112, -.098, -.274, 3, 4, 2], ['A', .50, .114, -.096, -.272, 5, 7, 3], ['A', .70, .142, -.073, -.266, 22, 37, 13], ['A', .88, .149, -.060, -.262, 36, 51, 13], ['A', 1.00, .150, -.056, -.262, 41, 53, 13],
  ['P', 1.14, [.158, -.100, -.300], [-.10, .30, -.95], [.98, -.05, -.10]], ['P', 1.35, [.150, -.178, -.300], [-.05, .20, -.97], [.98, -.10, -.05]], ['P', 1.57, [.145, -.110, -.288], [-.10, .24, -.96], [.98, -.08, -.10]], ['P', 1.78, [.142, -.160, -.300], [0, .20, -.98], [.97, -.18, 0]], ['P', 1.97, [.136, -.140, -.294], [.04, .26, -.96], [.96, -.22, .04]], ['P', 2.12, [.134, -.158, -.294], [.08, .24, -.96], [.95, -.26, .06]],
  ['P', 2.42, [.134, -.111, -.282], [.14, .25, -.96], [.94, -.31, .08]], ['P', 2.57, [.142, -.146, -.294], [.08, .20, -.97], [.96, -.26, .04]], ['P', 2.73, [.148, -.122, -.298], [.08, .28, -.96], [.97, -.24, .04]], ['P', 2.87, [.148, -.146, -.302], [.04, .22, -.97], [.97, -.22, .02]], ['P', 3.02, [.148, -.126, -.302], [.04, .27, -.96], [.97, -.22, .02]], ['P', 3.18, [.150, -.138, -.306], [.02, .22, -.97], [.97, -.22, 0]], ['P', 3.32, [.150, -.128, -.306], [.02, .26, -.96], [.97, -.22, 0]],
  ['P', 3.48, [.150, -.148, -.312], [0, .20, -.98], [.97, -.22, -.02]], ['P', 3.62, [.150, -.134, -.312], [0, .25, -.97], [.97, -.22, -.02]], ['P', 3.76, [.150, -.152, -.314], [-.02, .20, -.98], [.97, -.20, -.04]], ['P', 3.92, [.146, -.118, -.314], [-.06, .28, -.96], [.98, -.12, -.06]],
  ['A', 4.08, .112, -.074, -.300, 24, 30, -4], ['A', 4.17, .132, -.060, -.256, 34, 51, 8], ['A', 4.30, .056, -.046, -.252, 35, 38, 12], ['A', 4.46, .052, -.050, -.262, 72, 8, 74], ['A', 4.60, .072, -.052, -.268, 105, -18, 117], ['A', 4.72, .078, -.050, -.275, 108, -20, 122],
  ['P', 4.86, [.172, .036, -.336], [-.80, .16, .56], [.47, -.42, .77]], ['P', 5.00, [.176, .072, -.342], [-.85, .10, .50], [.44, -.45, .77]], ['P', 5.20, [.170, .094, -.352], [-.82, .06, .56], [.50, -.48, .72]], ['P', 5.33, [.163, .098, -.360], [-.77, .02, .62], [.55, -.50, .66]], ['P', 5.50, [.168, .098, -.348], [-.70, -.06, .70], [.66, -.32, .66]],
  ['A', 5.70, .064, -.036, -.205, 56, -31, 61], ['A', 5.80, .066, -.050, -.225, 66, -8, 38], ['A', 5.88, .082, -.012, -.300, 60, 14, 8], ['A', 5.94, .084, -.012, -.300, 24, 64, 4],
  ['P', 6.03, [.170, -.030, -.300], [-.20, .46, -.87], [.95, -.14, -.28]], ['P', 6.23, [.190, -.066, -.312], [-.30, .48, -.82], [.92, -.10, -.36]], ['P', 6.38, [.200, -.070, -.318], [-.33, .55, -.77], [.91, -.08, -.41]], ['P', 6.55, [.194, -.090, -.312], [-.28, .50, -.82], [.91, -.12, -.39]], ['P', 6.70, [.184, -.092, -.304], [-.24, .56, -.79], [.90, -.18, -.40]], ['P', 6.84, [.176, -.116, -.298], [-.18, .52, -.83], [.90, -.22, -.36]], ['P', 7.00, [.168, -.104, -.290], [-.17, .58, -.79], [.89, -.25, -.38]],
  ['P', 7.12, [.164, -.118, -.284], [-.10, .50, -.86], [.90, -.27, -.30]], ['P', 7.30, [.160, -.102, -.276], [-.06, .50, -.86], [.90, -.29, -.24]], ['P', 7.42, [.156, -.114, -.268], [.02, .40, -.91], [.90, -.30, -.14]], ['P', 7.60, [.150, -.094, -.258], [.08, .30, -.95], [.90, -.32, .02]], ['P', 7.70, [.148, -.092, -.254], [.12, .18, -.97], [.90, -.33, .10]], ['P', 7.81, [.150, -.080, -.268], [.06, .26, -.96], [.93, -.26, .06]],
  ['A', 7.92, .128, -.026, -.312, 60, 8, 0], ['A', 8.02, .138, -.028, -.322, 24, 34, 1], ['A', 8.18, .106, -.022, -.238, 16, 52, 10], ['A', 8.34, .074, -.058, -.188, 13, 61, 16], ['A', 8.44, .072, -.060, -.186, 14, 62, 17], ['A', 8.57, .106, -.090, -.262, 8, 26, 6], ['A', 8.66, .113, -.103, -.276, 2, 2, 1], ['A', 8.78, .112, -.098, -.274, 3, 4, 2],
];
// dita: [tempo, posa]; ogni posa resta fino alla chiave dopo e sfuma nell'intervallo [t, t2]
export const MANI = {
  giro: { palmo: .05, pollice: [-.60, -.05, .38, -.32, -.38], indice: [.05, 1.08, .20, .18], medio: [.02, 1.18, 1.05, .55], anulare: [0, 1.22, 1.00, .55], mignolo: [.02, 1.18, .95, .50] },
  slancio: { palmo: .05, pollice: [-.38, -.05, .20, -.22, -.28], indice: [.05, .98, .15, .15], medio: [0, .70, .62, .35], anulare: [0, .72, .60, .35], mignolo: [.04, .70, .55, .30] },
  aperta: { palmo: .02, pollice: [-.53, .05, .08, -.29, -.32], indice: [.04, 1.12, .16, .15], medio: [-.05, .16, .33, .22], anulare: [-.10, .16, .28, .20], mignolo: [-.16, .30, .18, .12] },
  lungo: { palmo: .08, pollice: [-.10, .10, .10, -.25, -.15], indice: [.05, .85, .45, .35], medio: [0, .80, .90, .55], anulare: [0, .80, .90, .55], mignolo: [.02, .78, .85, .50] },
};
const DITA_T = [[0, 0, 'presa'], [.97, 1.07, 'slancio'], [1.14, 1.32, 'giro'], [3.95, 4.03, 'slancio'], [4.05, 4.15, 'presa'], [4.755, 4.93, 'aperta'], [5.52, 5.62, 'presa'], [5.80, 5.88, 'lungo'], [5.94, 6.02, 'giro'], [7.80, 7.87, 'slancio'], [7.90, 7.98, 'presa']];
const PERNO = V(0, .0158, -.0619), x = V(), y = V(), z = V(), P = V(), q = Q(), qr = Q(), m = M(), n = M(), X = V(1, 0, 0), SU = V(0, 1, 0);

export function ispeziona(vista, { arma: a }) {
  const presa = a.destra, inv = M().copy(presa).invert(), mani = Object.fromEntries(Object.entries(MANI).map(([k, v]) => [k, daAngoli(vista.B.dati, v)])); mani.presa = vista.dita[a.def.destra]; const p = [], r = [];
  for (const c of CHIAVI) { const w = c[0] === 'A' ? arma(...c.slice(2)).multiply(presa) : polso(...c.slice(2)); p.push([c[1], P.setFromMatrixPosition(w).toArray()]); r.push([c[1], q.setFromRotationMatrix(w).toArray()]); }
  const pos = new Curva(p), rot = new Curva(r, { giro: true }), theta = THETA.map(t => new Curva(morbida(t))), sPresa = a.sinistra, GP = M(), GL = M(), SA = M();
  // sinistra: lascia l'arma, esce in basso, rientra aperta da sotto a sinistra e richiude la presa
  const sin = (px, py, pz, d, s) => specchiaMatrice(polso([-px, py, pz], [-d[0], d[1], d[2]], [-s[0], s[1], s[2]]), M()), FUORI = sin(-.02, -.36, -.20, [.25, .35, -.90], [-.75, .1, -.4]), ENTRA = sin(.020, -.215, -.245, [.30, .55, -.78], [-.92, .15, -.30]), VICINA = sin(.052, -.128, -.268, [.38, .42, -.82], [-.90, .20, -.36]), apertaS = daAngoli(vista.B.dati, { palmo: .06, pollice: [-.35, -.1, .1, -.15, -.15], indice: [.02, .35, .40, .22], medio: [0, .40, .45, .25], anulare: [0, .45, .48, .25], mignolo: [-.02, .48, .45, .22] });
  // un fruscio a ogni giro completo della pistola attorno al dito: cosi' il suono segue la velocita' vera
  const giri = []; LIBERA.forEach(([i, , , f], j) => { let prima = theta[j].a(i); for (let t = i; t < f; t += 1 / 120) { const v = theta[j].a(t); if (Math.abs(v - prima) >= 360) { giri.push([t - INIZIO, 'suono', 'giro']); prima = v; } } });
  return {
    durata: FINE - INIZIO, entra: .10, uscita: .16, fermo: true,
    eventi: [...giri, [.30, 'suono', 'stoffa'], [.60, 'suono', 'molla'], [3.62, 'suono', 'presa'], [4.35, 'suono', 'molla'], [5.17, 'suono', 'presa'], [5.52, 'suono', 'molla'], [7.47, 'suono', 'presa'], [7.62, 'suono', 'mano']],
    posa(t0, e, k, v) {
      const t = t0 + INIZIO, D = e.destra; pos.a(t, P); rot.a(t, q); D.compose(P, q, UNO); GP.multiplyMatrices(D, inv);
      // dita
      let da = 'presa', a2 = 'presa', kd = 0; for (const [i, f, nome] of DITA_T) { if (t < i) break; da = a2; a2 = nome; kd = f > i ? tra(t, i, f) : 1; }
      const dd = v._dd ||= new PosaDita(); dd.mescola(mani[da], mani[a2], d => liscio(limita1(kd * 1.5 - .5 * ((d + 1) % 6) / 5)));
      // pistola appesa all'indice
      let w = 0, ind = 0; LIBERA.forEach(([i, l, s, f], j) => { const u = t < i || t > f ? 0 : t < l ? liscio(tra(t, i, l)) : t > s ? 1 - liscio(tra(t, s, f)) : 1; if (u > 0) { w = u; ind = j; } });
      let G = GP; if (w > 0) { appesa(vista.B.destra, D, dd, theta[ind].a(t) * g, GL); G = w < 1 ? mescolaMatrici(GP, GL, w, m) : GL; }
      // ingresso e uscita dal numero: si sfuma verso la presa normale
      if (k < 1) { n.copy(e.arma); mescolaMatrici(n, G, k, e.arma); n.multiplyMatrices(vista.G0, presa); mescolaMatrici(n, D, k, D); e.ditaD.mescola(mani.presa, dd, k); } else { e.arma.copy(G); e.ditaD.copia(dd); }
      e.libera = true; const av = liscio(tra(t, 4.32, 4.54)) * (1 - liscio(tra(t, 5.60, 5.84))); if (av > 0) { e.pesoD = av * k; e.spallaD.set(.34, -.08, .14); e.versoD.set(.6, .5, .2); }
      // sinistra
      SA.multiplyMatrices(e.arma, sPresa); const S = e.sinistra, sd = vista.dita[a.def.sinistra];
      if (t < .80) { const u = liscio(tra(t, .44, .80)); mescolaMatrici(SA, FUORI, u, S); e.ditaS.mescola(sd, apertaS, liscio(tra(t, .44, .60))); }
      else if (t < 7.70) { S.copy(FUORI); e.ditaS.copia(apertaS); }
      else if (t < 7.92) { const u = liscio(tra(t, 7.70, 7.92)); if (u < .55) mescolaMatrici(FUORI, ENTRA, u / .55, S); else mescolaMatrici(ENTRA, VICINA, (u - .55) / .45, S); e.ditaS.copia(apertaS); }
      else { const u = liscio(tra(t, 7.93, 8.10)); mescolaMatrici(VICINA, SA, u, S); e.ditaS.mescola(apertaS, sd, liscio(tra(t, 7.99, 8.12))); }
      if (k < 1) { n.multiplyMatrices(e.arma, sPresa); m.copy(S); mescolaMatrici(n, m, k, S); }
      e.staccata = true;
    },
  };
}
// toglie gli scalini della lettura a occhio lasciando fermi gli estremi
const morbida = t => { let v = t.map(c => c[1]); for (let k = 0; k < 2; k++) v = v.map((x, i) => i < 2 || i > v.length - 3 ? x : (v[i - 1] + 2 * x + v[i + 1]) / 4); return t.map((c, i) => [c[0], v[i]]); };
const limita1 = u => u < 0 ? 0 : u > 1 ? 1 : u;
// Matrice dell'arma appesa alla falange di mezzo dell'indice, con la canna all'angolo th nel piano perpendicolare al dito.
export function appesa(braccio, polso, dita, th, out) {
  braccio.posa(polso, dita); const i = braccio.indice, I = braccio.ossa[i.indice2].matrixWorld; y.setFromMatrixColumn(I, 1).normalize(); P.setFromMatrixPosition(I).addScaledVector(y, braccio.t0[i.indice3].length() * 1.12);
  x.copy(y).negate(); y.copy(SU).addScaledVector(x, -x.y).normalize(); z.crossVectors(x, y); out.makeBasis(x, y, z); qr.setFromAxisAngle(X, th); m.makeRotationFromQuaternion(qr); out.multiply(m); const o = z.copy(PERNO).applyMatrix4(out); return out.setPosition(P.x - o.x, P.y - o.y, P.z - o.z);
}
