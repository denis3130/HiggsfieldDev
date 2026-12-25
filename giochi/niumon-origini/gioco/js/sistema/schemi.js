// Come attacca ogni mostro. da/a: a che distanza comincia; carica: secondi dall'inizio al colpo (il tempo per capire e rispondere);
// parabile: lampo bianco, altrimenti rosso (solo schivare); dopo: quanto resta scoperto; peso: quanto spesso lo sceglie; fase: da quale fase della vita.
const c = (m, carica, o = {}) => ({ m, carica, ...o }), ROSSO = { parabile: false };
export const SCHEMI = {
  eco: { giro: [2.6, 4.6], ritmo: [0.6, 1.3], regge: 3, para: 0.22, schiva: 0.20, impara: true, armi: [
    { id: 'due', da: 0, a: 2.6, peso: 3, colpi: [c('combo1', 0.62), c('combo2', 0.44)], dopo: 0.85 },
    { id: 'tre', da: 0, a: 2.6, peso: 2, colpi: [c('combo1', 0.62), c('combo2', 0.42), c('combo3', 0.55)], dopo: 1.0 },
    { id: 'lungo', da: 2.2, a: 6.5, peso: 3, colpi: [c('affondo', 0.72, { cerca: 5 })], dopo: 0.9 },
    { id: 'carico', da: 0, a: 4, peso: 1.6, colpi: [c('colpo_caricato', 1.15, { cerca: 3.4, ...ROSSO })], dopo: 1.25 },
    { id: 'quattro', da: 0, a: 2.8, peso: 2.5, fase: 2, colpi: [c('combo1', 0.55), c('combo2', 0.38), c('combo3', 0.48), c('combo4', 0.72, ROSSO)], dopo: 1.3 },
    { id: 'gira', da: 0, a: 3.2, peso: 1.6, fase: 2, colpi: [c('montante', 0.7), c('affondo', 0.62, { cerca: 4 })], dopo: 1.0 },
  ] },
  vuoto: { giro: [3.0, 5.4], ritmo: [1.5, 3.2], para: 0.04, schiva: 0.06, armi: [
    { id: 'uno', da: 0, a: 2.4, peso: 3, colpi: [c('combo1', 0.72)], dopo: 1.0 },
    { id: 'due', da: 0, a: 2.4, peso: 2, colpi: [c('combo1', 0.70), c('combo2', 0.50)], dopo: 1.15 },
    { id: 'lungo', da: 2.6, a: 5.6, peso: 2, colpi: [c('affondo', 0.85, { cerca: 4.4 })], dopo: 1.2 },
  ] },
  guizzo: { giro: [3.6, 6.4], ritmo: [1.0, 2.2], regge: 2, para: 0, schiva: 0.42, corre: 1.25, armi: [
    { id: 'lampo', da: 2.4, a: 7.2, peso: 4, colpi: [c('affondo', 0.55, { cerca: 6.4 })], dopo: 0.6, poi: 'indietro' },
    { id: 'due', da: 0, a: 2.2, peso: 3, colpi: [c('combo2', 0.50), c('combo3', 0.42)], dopo: 0.7, poi: 'indietro' },
    { id: 'gira', da: 0, a: 2.6, peso: 1, colpi: [c('montante', 0.62)], dopo: 0.8 },
  ] },
  boia: { giro: [2.4, 4.4], ritmo: [1.4, 2.6], para: 0, schiva: 0, corre: 0.72, duro: true, armi: [
    { id: 'cala', da: 0, a: 4.4, peso: 3, colpi: [c('colpo_caricato', 1.35, { cerca: 3.2, ...ROSSO, r: { area: 1.5, spinta: 3 } })], dopo: 1.6 },
    { id: 'spazza', da: 0, a: 3.2, peso: 3, colpi: [c('combo3', 0.95), c('combo1', 0.85)], dopo: 1.3 },
    { id: 'salta', da: 3.4, a: 8, peso: 2, colpi: [c('giudizio', 1.25, { cerca: 6.5, ...ROSSO, r: { danno: 1.7, tenuta: 20, area: 2.7, atterra: true, spinta: 3, fermo: 0.1, scossa: 0.3 } })], dopo: 1.8 },
  ] },
  primo: { giro: [2.8, 5.2], ritmo: [0.8, 1.7], regge: 3, para: 0.16, schiva: 0.08, corre: 0.95, duro: true, armi: [
    { id: 'due', da: 0, a: 3.6, peso: 3, colpi: [c('combo1', 0.78), c('combo2', 0.52)], dopo: 1.05 },
    { id: 'tre', da: 0, a: 3.6, peso: 2, colpi: [c('combo1', 0.72), c('combo2', 0.48), c('combo3', 0.70)], dopo: 1.25 },
    { id: 'lungo', da: 3, a: 9, peso: 3, colpi: [c('affondo', 0.85, { cerca: 7 })], dopo: 1.1 },
    { id: 'cala', da: 0, a: 5, peso: 2, colpi: [c('colpo_caricato', 1.25, { cerca: 3.6, ...ROSSO, r: { area: 2.2 } })], dopo: 1.5 },
    { id: 'onde', da: 3.5, a: 14, peso: 2.4, fase: 2, colpi: [c('combo3', 0.85, { onda: 1 }), c('combo2', 0.60, { onda: 1 }), c('combo1', 0.66, { onda: 1 })], dopo: 1.4 },
    { id: 'quattro', da: 0, a: 4, peso: 2.4, fase: 2, colpi: [c('combo1', 0.62), c('combo2', 0.44), c('combo3', 0.54), c('combo4', 0.95, { ...ROSSO, r: { area: 2.6, danno: 1.7 } })], dopo: 1.6 },
    { id: 'cielo', da: 0, a: 12, peso: 2.6, fase: 3, attesa: 11, colpi: [c('giudizio', 1.45, { cerca: 9, ...ROSSO, colonne: true, r: { danno: 1.9, area: 3.4, atterra: true, spinta: 3.4, fermo: 0.12, scossa: 0.4, tenuta: 20 } })], dopo: 2.0 },
    { id: 'raffica', da: 0, a: 10, peso: 2, fase: 3, attesa: 8, colpi: [c('affondo', 0.68, { cerca: 8 }), c('montante', 0.62, { cerca: 4 }), c('affondo', 0.60, { cerca: 8 }), c('colpo_caricato', 1.0, { cerca: 4, ...ROSSO, r: { area: 2.2 } })], dopo: 2.0 },
  ] },
};
