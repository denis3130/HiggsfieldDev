// Tutti i numeri del bilanciamento in un posto solo. Tempi in fotogrammi a 60 al secondo (logica a passo fisso).
// Dove c'è «(video)» il valore viene dalla scheda dei video di riferimento.
export const CFG = {
  fps: 60,
  timer: 300,                 // (video) timer a 300, fermo durante i filmati
  vitaMax: 10000,
  barraMax: 7000, livello: 1000,   // (video) barra a livelli numerati
  recuperabileQuota: 0.45,    // parte del danno che si recupera stando in panchina
  recuperoAlFotogramma: 6,
  barraAttacco: 0.5, barraDifesa: 0.3,
  gravita: -40, gravitaGiocoAria: -26, salto: 15, saltoDoppio: 13,
  camminaAvanti: 4.4, camminaIndietro: 3.4,
  corsa: { velocita: 10.5, doppioTocco: 14 },          // doppio tocco avanti: corsa; indietro: salto all'indietro
  indietro: { velocita: 9, durata: 18, invul: 8 },
  scattoAria: { velocita: 12.5 },                       // doppio tocco in aria
  caricaKi: { alFotogramma: 22 },                       // giù + Energia tenuti: la barra sale
  limiteX: 11, distanzaMax: 11.5,
  scatto: { avvio: 15, durata: 42, velocita: 19, danno: 700, arresto: 14 },   // (video) scoppio bianco ~15 f, fermo ~14 f a contatto
  lampo: { costo: 1000, sparisce: 8, danno: 900 },
  aiuto: { ricarica: 240, entra: 14, esce: 20 },
  cambio: { tieni: 18 },
  ko: { fermo: 55, volo: 40, tenuta: 36, pausa: 85, ingresso: 84 },  // (video) fermo con zoom ~55 f, ingresso ~1,2 s, dal K.O. al nuovo via ~6 s
  colpoPesante: { zoom: 20 },  // (video) zoom stretto ~20 f sui colpi pesanti
  superFilm: { nero: 10, primiPiani: 100 },  // (video) nero ~10 f, poi 1,5–2 s di primi piani
  inizio: { pronti: 70, via: 40 },  // (video) «pronti», poi «via» ~40 f
  koFinale: 90,   // (video) scritta ~1,5 s
  scalaMin: 0.3, scalaPasso: 0.075,
  dannoMolt: 0.8,             // misurato coi critici: senza, una partita tra computer durava 83–114 s
};

// Mosse. box = [avanti, altezza, larghezza, altezza] del colpo rispetto ai piedi di chi colpisce.
// spinta = [orizzontale nel verso dell'attaccante, verticale] data a chi viene colpito; arresto = hitstop.
// pose = fotogrammi chiave [fotogramma, nome posa]. catena = mossa successiva della combo automatica col tasto leggero.
export const MOSSE = {
  L1: { pose: [[0, 'guardia'], [5, 'jab'], [12, 'jab'], [20, 'guardia']], avvio: 6, attivi: 3, recupero: 11, danno: 400, stordimento: 18, parata: 11, spinta: [1.2, 0], arresto: 6, box: [0.7, 1.35, 0.8, 0.5], avanza: 1.2, catena: 'L2' },
  L2: { pose: [[0, 'jab'], [6, 'diretto'], [13, 'diretto'], [22, 'guardia']], avvio: 7, attivi: 3, recupero: 12, danno: 500, stordimento: 19, parata: 12, spinta: [1.4, 0], arresto: 7, box: [0.75, 1.35, 0.9, 0.5], avanza: 1.6, catena: 'L3' },
  L3: { pose: [[0, 'diretto'], [8, 'calcio'], [15, 'calcio'], [26, 'guardia']], avvio: 9, attivi: 4, recupero: 14, danno: 600, stordimento: 21, parata: 13, spinta: [1.8, 0], arresto: 8, box: [0.85, 1.0, 1.0, 0.6], avanza: 1.4, catena: 'L4' },
  L4: { pose: [[0, 'guardia2'], [10, 'montante'], [18, 'montante'], [32, 'guardia']], avvio: 11, attivi: 5, recupero: 18, danno: 800, stordimento: 40, parata: 15, spinta: [0.8, 15.5], arresto: 10, box: [0.7, 1.7, 0.9, 1.1], lancia: true, pesante: true, avanza: 1.0, catena: 'INSEGUI' },
  M: { pose: [[0, 'guardia'], [9, 'circolare'], [17, 'circolare'], [30, 'guardia']], avvio: 10, attivi: 4, recupero: 17, danno: 750, stordimento: 24, parata: 14, spinta: [5.5, 2], arresto: 9, box: [0.95, 1.45, 1.1, 0.7], avanza: 0.8, catena: 'L4' },
  H: { pose: [[0, 'guardia2'], [12, 'montante'], [20, 'montante'], [36, 'guardia']], avvio: 13, attivi: 5, recupero: 22, danno: 900, stordimento: 42, parata: 16, spinta: [0.9, 16], arresto: 11, box: [0.75, 1.7, 0.9, 1.2], lancia: true, pesante: true, avanza: 1.2, catena: 'INSEGUI' },
  aL1: { aria: true, pose: [[0, 'salto'], [5, 'pugnoAria'], [11, 'pugnoAria'], [18, 'salto']], avvio: 6, attivi: 3, recupero: 10, danno: 500, stordimento: 22, parata: 11, spinta: [1.2, 5], arresto: 6, box: [0.7, 1.2, 0.9, 0.7], catena: 'aL2' },
  aL2: { aria: true, pose: [[0, 'pugnoAria'], [6, 'calcioAria'], [12, 'calcioAria'], [20, 'salto']], avvio: 7, attivi: 4, recupero: 11, danno: 550, stordimento: 24, parata: 12, spinta: [1.4, 5.5], arresto: 7, box: [0.8, 1.0, 1.0, 0.8], catena: 'aH' },
  aM: { aria: true, pose: [[0, 'salto'], [7, 'calcioAria'], [13, 'calcioAria'], [22, 'salto']], avvio: 8, attivi: 4, recupero: 13, danno: 650, stordimento: 24, parata: 12, spinta: [3, 4], arresto: 8, box: [0.85, 1.0, 1.1, 0.8], catena: 'aH' },
  aH: { aria: true, pose: [[0, 'martelloSu'], [10, 'martelloSu'], [14, 'martelloGiu'], [26, 'salto']], avvio: 13, attivi: 4, recupero: 18, danno: 1100, stordimento: 50, parata: 16, spinta: [1.5, -24], arresto: 12, box: [0.7, 0.9, 1.1, 1.0], schianto: true, pesante: true },
  S: { pose: [[0, 'guardia'], [8, 'palmo'], [22, 'palmo'], [34, 'guardia']], avvio: 11, attivi: 1, recupero: 22, proiettile: 'sfera', danno: 600, stordimento: 22, parata: 12, spinta: [2.2, 1.5], arresto: 6 },
  aS: { aria: true, pose: [[0, 'salto'], [8, 'palmo'], [22, 'palmo'], [32, 'salto']], avvio: 11, attivi: 1, recupero: 20, proiettile: 'sferaGiu', danno: 550, stordimento: 22, parata: 12, spinta: [2, -3], arresto: 6 },
  // super a 1 livello: raggio a più colpi; ultra a 3 livelli: filmato con primi piani
  SUPER: { pose: [[0, 'caricaRaggio'], [22, 'caricaRaggio'], [28, 'raggio'], [84, 'raggio'], [100, 'guardia']], avvio: 26, attivi: 56, recupero: 18, raggio: true, colpi: 9, danno: 2300, stordimento: 30, parata: 8, spinta: [3.5, 5], arresto: 4, costo: 1000 },
  ULTRA: { costo: 3000, danno: 4300 },
  // super diverse per personaggio (1 livello)
  SUPER_RAFFICA: { pose: [[0, 'potenza'], [12, 'scatto'], [19, 'calcio'], [26, 'circolare'], [33, 'calcio'], [40, 'circolare'], [48, 'montante'], [66, 'guardia']], avvio: 12, attivi: 42, recupero: 16, multi: { colpi: 6, ogni: 7 }, corsa: 9, danno: 2300, stordimento: 34, parata: 8, spinta: [2, 15], lancia: true, arresto: 5, box: [0.8, 1.2, 1.3, 1.5], costo: 1000, super: true },
  SUPER_ONDA: { pose: [[0, 'martelloSu'], [18, 'martelloSu'], [24, 'martelloGiu'], [62, 'martelloGiu'], [78, 'guardia']], avvio: 24, attivi: 1, recupero: 50, proiettile: 'onda', danno: 2500, stordimento: 40, parata: 10, spinta: [3, 14], lancia: true, arresto: 6, costo: 1000, super: true },
  SUPER_FALCE: { pose: [[0, 'caricaRaggio'], [12, 'palmo'], [20, 'caricaRaggio'], [28, 'palmo'], [36, 'caricaRaggio'], [44, 'palmo'], [64, 'guardia']], avvio: 12, attivi: 33, recupero: 18, spari: [12, 28, 44], danno: 2300, stordimento: 30, parata: 10, spinta: [3, 6], arresto: 6, costo: 1000, super: true },
  // aiuti
  aiuto_sfera: { pose: [[0, 'volo'], [10, 'palmo'], [28, 'palmo'], [40, 'volo']], avvio: 12, proiettile: 'sfera', danno: 650, stordimento: 34, parata: 14, spinta: [2.5, 3], arresto: 7 },
  aiuto_carica: { pose: [[0, 'volo'], [8, 'scatto'], [30, 'montante'], [42, 'volo']], avvio: 8, attivi: 22, danno: 750, stordimento: 44, parata: 14, spinta: [1, 14], arresto: 9, box: [0.7, 1.3, 1.1, 1.3], lancia: true, velocita: 13 },
  aiuto_pilastro: { pose: [[0, 'volo'], [8, 'potenza'], [36, 'potenza'], [44, 'volo']], avvio: 14, attivi: 24, colonna: true, colpi: 3, danno: 700, stordimento: 46, parata: 14, spinta: [0.5, 15], arresto: 6, lancia: true },
  ingresso: { danno: 600, stordimento: 30, parata: 12, spinta: [2, 6], arresto: 8, box: [0.6, 0.9, 1.0, 1.2] },
};

// Parole di lode accanto al contatore delle combo (originali).
export const LODI = [[8, 'Bene!'], [15, 'Splendido!'], [25, 'Furioso!'], [40, 'Inarrestabile!'], [60, 'Leggendario!']];
