// Come si tiene e si muove ogni arma vista in prima persona. Posizioni in metri nello spazio della telecamera dell'arma (x destra, y su, -z avanti); rotazioni [su, sinistra, rollio] in radianti.
import { pistola } from './clip_pistola.js';
const g = Math.PI / 180;

export const ARMI = {
  pistola: {
    destra: 'pistola_d', sinistra: 'pistola_s', prende: .30, ciclo: .085,
    anca: { p: [.112, -.098, -.274], r: [4 * g, 3 * g, 2 * g] }, mira: { distanza: .30, sotto: .0004 }, corsa: { p: [.150, -.135, -.235], r: [38 * g, 26 * g, 14 * g], unaMano: true }, giu: { p: [.15, -.34, -.22], r: [-38 * g, 10 * g, 10 * g] },
    rinculo: { t: .62, r: 2.6 }, vampata: { misura: .17, lunga: .24, luce: 3.2 }, gomitoD: [.55, -1, .15], gomitoS: [.75, -1, .1], clip: pistola,
  },
};
