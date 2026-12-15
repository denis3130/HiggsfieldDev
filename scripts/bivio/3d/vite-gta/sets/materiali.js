// materiali.js: il materiale di ogni modello nel video su Tesla rifatto (v2). Un nome -> la sua stoffa, il suo legno, il suo metallo.
//   const porta = await mod('porta_pannelli');            col materiale della tabella
//   const s = await mod('scaffale', { mat: legnoScuro }); con un altro materiale
import * as THREE from 'three';
import { pbr, T } from './look.js';
import { modello } from './modelli.js';

// ------------------------------------------------------------------ le famiglie
export const legno = (col = '#5A3A22', scala = 1.6) => pbr(col, { tex: T.mobile(col), scala, bump: 0.35, rough: 0.62 });
export const assi = (col = '#6B4A30', scala = 0.5, mondo = true) => pbr(col, { tex: T.legno(col), scala, bump: 0.6, mondo });
export const ottone = (col = '#C9A24E') => pbr(col, { tex: T.metallo(col), scala: 6, metal: 0.85, rough: 0.32, env: 0.9, bump: 0.15 });
export const ferro = (col = '#2E3034', ruggine = 0.08) => pbr(col, { tex: T.metallo(col, { ruggine }), scala: 3, metal: 0.55, rough: 0.55, env: 0.5, bump: 0.3 });
export const rame = (col = '#B8743A') => pbr(col, { tex: T.rame(col), scala: [3, 22, 3], metal: 0.8, rough: 0.3, env: 0.9, bump: 0.5 });
export const stoffa = (col, o = {}) => pbr(col, { tex: T.stoffa(col, o), scala: o.scala ?? 5, bump: 0.25, rough: 0.95 });
export const lana = (col, scala = 4) => pbr(col, { tex: T.lana(col), scala, bump: 0.3, rough: 1.0 });
export const velluto = (col) => pbr(col, { tex: T.lana(col), scala: 3, bump: 0.2, rough: 0.9, env: 0.1 });
export const pelle = (col = '#3A2218', scala = 4) => pbr(col, { tex: T.pelle(col), scala, bump: 0.4, rough: 0.5, env: 0.45 });
export const marmo = (col = '#E8E4DA', vena = '#9A948A', scala = 0.8, mondo = true) => pbr(col, { tex: T.marmo(col, vena), scala, rough: 0.22, env: 0.6, bump: 0.05, mondo });
export const intonaco = (col = '#CDBFA8', scala = 0.6, mondo = true) => pbr(col, { tex: T.intonaco(col), scala, bump: 0.35, mondo });
export const mattoni = (col = '#7A4232', scala = 0.55, mondo = true) => pbr(col, { tex: T.mattoni(col), scala, bump: 0.9, mondo });
export const pietra = (col = '#8A8478', scala = 0.5, mondo = true) => pbr(col, { tex: T.pietra(col), scala, bump: 0.8, mondo });
export const porcellana = (col = '#EEE8DC') => pbr(col, { rough: 0.18, env: 0.7 });
export const vetro = (col = '#C8D8D0', trasp = 0.55) => pbr(col, { rough: 0.05, metal: 0.1, env: 1.0, trasp });
export const carta = (col = '#EDE6D6') => pbr(col, { tex: T.carta(col), scala: 4, bump: 0.1 });

// ------------------------------------------------------------------ la tabella: nome del modello -> materiale
export const MAT = {
  applique: () => ottone(), cornice: () => ottone('#B8913E'), porta_pannelli: () => legno('#5A341E', 1.3),
  consolle: () => legno('#4E2A18'), vaso: () => porcellana('#E8E4D8'), fiori: () => pbr('#C2384A', { rough: 0.55 }),
  palma: () => pbr('#3E6A34', { rough: 0.6, env: 0.2 }), vaso_palma: () => pbr('#8A4A30', { tex: T.intonaco('#8A4A30'), scala: 6, bump: 0.3 }),
  letto2: () => legno('#4A2A18'), materasso: () => stoffa('#E8E2D2', { scala: 6 }), comodino: () => legno('#4E2A18'),
  abat_jour: () => stoffa('#E8D2A0', { scala: 8 }), termosifone: () => pbr('#C8C2B4', { tex: T.metallo('#C8C2B4'), scala: 4, rough: 0.6, metal: 0.3 }),
  tenda: () => velluto('#7A1E26'), armadio: () => legno('#4E2E1C', 1.2), scrittoio: () => legno('#4A2A18'),
  libri: () => pbr('#FFFFFF', { tex: T.dorsi(), scala: [2.2, 2.2, 2.2], bump: 0.3, rough: 0.7 }), carte: () => carta(),
  dinamo2: () => ferro('#26282C'), dinamo2_rame: () => rame(), albero_trasmissione: () => ferro('#3A3B40', 0.15),
  cinghia: () => pelle('#4A2A18', 6), banco: () => legno('#6A4A30', 1.2), attrezzi: () => ferro('#5A5C62', 0.05),
  scaffale: () => legno('#5A3A22'), barattoli: () => pbr('#FFFFFF', { tex: T.vetri(), scala: [1.6, 1.6, 1.6], rough: 0.12, env: 0.9, metal: 0.1 }),
  barile: () => pbr('#6A4428', { tex: T.legno('#6A4428', { assi: 8 }), scala: [2, 2, 2], bump: 0.5 }), bobina_filo: () => rame(),
  lavagna: () => legno('#3A2416'), libreria: () => legno('#3E2214', 1.2), globo: () => ottone('#9A7038'),
  lampada_banchiere: () => pbr('#2E6A44', { rough: 0.15, metal: 0.2, env: 0.9 }), poltrona: () => pelle('#5A2A1E'),
  colonna: () => marmo('#E6E0D4', '#A8A296', 0.7, false), sedia_alta: () => pelle('#201C1C'), bandiera: () => ottone('#B8913E'),
  auto30: () => pbr('#1E2A24', { rough: 0.25, metal: 0.4, env: 1.0 }), biplano2: () => pbr('#6F6448', { tex: T.stoffa('#6F6448'), scala: 3, rough: 0.8 }),
  ponte_brooklyn: () => pietra('#9A8E7C', 0.35, false),
  nave2_scafo: () => pbr('#FFFFFF', { tex: T.scafo(), scala: [0.7, 1 / 1.24, 0.7], off: [0, 0.32, 0], rough: 0.55, bump: 0.3 }),
  nave2_tuga: () => pbr('#E8E2D2', { tex: T.legno('#E8E2D2', { assi: 6 }), scala: [2, 2, 2], bump: 0.2 }),
  nave2_ciminiere: () => pbr('#FFFFFF', { tex: T.ciminiera(), scala: [3, 1 / 1.2, 3], off: [0, -1.3, 0], rough: 0.6, bump: 0.2 }),
  nave2_alberi: () => legno('#6A4A2A', 2),
  // i modelli del v1, rivestiti
  scrivania: () => legno('#5A3820'), sedia: () => legno('#4E2E1C'), letto: () => legno('#4A2A18'), culla: () => legno('#8A5A36'),
  panchina: () => legno('#6A4A2E'), scatolone: () => pbr('#B48B5A', { tex: T.carta('#B48B5A'), scala: 4, bump: 0.2 }),
  bobina: () => rame('#A86A34'), dinamo: () => ferro('#26282C'), dinamo_rame: () => rame(), lampada: () => ottone('#B8913E'),
  valigia: () => pelle('#6B4A2E', 5), piccione: () => pbr('#8C909A', { tex: T.lana('#ECECEC'), scala: 30, bump: 0.15 }),
  albero: () => pbr('#FFFFFF', { tex: T.erba('#4A6E38'), scala: 2.2, bump: 0.9, rough: 0.9 }), albero_tronco: () => pbr('#5A4030', { tex: T.mobile('#5A4030'), scala: [6, 1.5, 6], bump: 0.9 }),
  lampione: () => ferro('#25272B', 0.04), casa_muri: () => intonaco('#E6DCCB', 1.4, false), casa_tetto: () => pbr('#FFFFFF', { tex: T.tegole('#8A4A30'), scala: 2.2, bump: 0.9 }),
  chiesa_muri: () => intonaco('#E2D8C6', 0.9, false), chiesa_tetto: () => pbr('#FFFFFF', { tex: T.tegole('#6A3A28'), scala: 1.6, bump: 0.9 }),
  torre: () => legno('#6E4E30', 2.2), torre_cupola: () => pbr('#7A8A80', { tex: T.metallo('#7A8A80', { ruggine: 0.2 }), scala: 1.2, metal: 0.45, rough: 0.5, bump: 0.3 }),
  fagotto: () => stoffa('#EFE9DA', { scala: 12 }), nave_scafo: () => pbr('#1C1C20', { rough: 0.5 }),
};
// un modello col suo materiale (o quello dato); { spessore } per il contorno nero, { colore } per tingere la tabella
export async function mod(nome, { mat = null, spessore = 0.004, ombra = true } = {}) {
  const m = mat || (MAT[nome] ? MAT[nome]() : null);
  return modello(nome, { materiale: m, spessore, ombra });
}
