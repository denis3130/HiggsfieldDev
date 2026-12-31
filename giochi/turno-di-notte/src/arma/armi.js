// Come si tiene e si muove ogni arma vista in prima persona. Posizioni in metri nello spazio della telecamera dell'arma (x destra, y su, -z avanti); rotazioni [su, sinistra, rollio] in radianti.
import { pistola } from './clip_pistola.js';
import { caricatore, cartucce, imbraccia, guarda, coltello } from './clip_lunghe.js';
const g = Math.PI / 180;
// di corsa le armi lunghe si portano di traverso sul petto, con tutte e due le mani
const LUNGA = { corsa: { p: [.050, -.205, -.215], r: [22 * g, 54 * g, 24 * g] }, giu: { p: [.10, -.48, -.12], r: [-34 * g, 8 * g, 10 * g] }, gomitoD: [.70, -1, .25], gomitoS: [.80, -1, .05] };

export const ARMI = {
  pistola: {
    destra: 'pistola_d', sinistra: 'pistola_s', prende: .30, ciclo: .085, fermoAperto: true,
    anca: { p: [.112, -.098, -.274], r: [4 * g, 3 * g, 2 * g] }, mira: { distanza: .30, sotto: .0004 }, corsa: { p: [.150, -.135, -.235], r: [38 * g, 26 * g, 14 * g], unaMano: true }, giu: { p: [.15, -.34, -.22], r: [-38 * g, 10 * g, 10 * g] },
    rinculo: { t: .62, r: 2.6 }, vampata: { misura: .17, lunga: .24, luce: 3.2 }, inciso: { z: [-.142, .012], y: .0545, alto: .0125, battito: .052, chiaro: 1 }, gomitoD: [.55, -1, .15], gomitoS: [.75, -1, .1], clip: { ...pistola, coltello },
  },
  fucile: {
    ...LUNGA, destra: 'fucile_d', sinistra: 'fucile_s', caric: 'fucile_caric_s', prende: .42, ciclo: .070, fermoAperto: true,
    anca: { p: [.094, -.186, -.205], r: [2.5 * g, 3.5 * g, 1.5 * g] }, mira: { distanza: .092 }, luce: { colore: 2, metallo: .6, ombre: .7 }, rinculo: { t: .40, r: 1.15 }, vampata: { misura: .19, lunga: .30, luce: 4 }, inciso: { z: [-.222, .014], y: .0915, alto: .0095, battito: .060 },
    clip: { ricarica: caricatore({ corsa: .115, chiude: 'schiaffo', tattica: 2.05, vuota: 2.75, sposta: [-.020, .030, -.012] }), prende: imbraccia, ispeziona: guarda(), coltello },
  },
  mitra: {
    ...LUNGA, destra: 'mitra_d', sinistra: 'mitra_s', caric: 'mitra_caric_s', tira: 'mitra_tira_d', prende: .36, ciclo: .058, fermoAperto: false,
    anca: { p: [.096, -.196, -.200], r: [2.5 * g, 3.5 * g, 1.5 * g] }, mira: { distanza: .088 }, luce: { colore: 2.3, metallo: .45, ombre: .7 }, rinculo: { t: .27, r: .85 }, vampata: { misura: .13, lunga: .20, luce: 2.8 }, inciso: { z: [-.196, .044], y: .1070, alto: .0125, battito: .060, tratto: .0005 },
    clip: { ricarica: caricatore({ corsa: .090, chiude: 'leva', tattica: 1.85, vuota: 2.45, sposta: [-.020, .030, -.012] }), prende: imbraccia, ispeziona: guarda(), coltello },
  },
  pompa: {
    ...LUNGA, destra: 'pompa_d', sinistra: 'pompa_s', prende: .42, bossolo: false, fermoAperto: false, pompa: { da: .17, indietro: .150, ferma: .035, avanti: .150 },
    anca: { p: [.090, -.114, -.200], r: [2 * g, 3 * g, 1 * g] }, mira: { distanza: .108, sotto: .0030, alza: .015 }, luce: { colore: 1.9, metallo: .6, ombre: .75 }, rinculo: { t: 1.15, r: 4.6 }, vampata: { misura: .30, lunga: .42, luce: 5.5, forza: 1.5 }, inciso: { z: [-.228, -.030], y: .0480, alto: .0098, battito: .050, tratto: .0005 },
    clip: { ricarica: cartucce, prende: imbraccia, ispeziona: guarda({ pompa: true }), coltello },
  },
};
