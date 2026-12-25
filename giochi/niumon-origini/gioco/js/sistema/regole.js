// Ogni numero del gioco sta qui: per cambiare la difficolta' si tocca solo questo file.
// Tempi in secondi, distanze in metri, angoli in radianti.

export const REGOLE = {
  versione: 1,
  giorno: 1500,                                  // quanto dura un giorno nella valle

  livello: { massimo: 40, punti: 3, base: 55, cresce: 34, curva: 1.45 },
  iniziali: { forza: 5, agilita: 5, vitalita: 5, percezione: 5, spirito: 5 },
  vita: { base: 104, perPunto: 12, perLivello: 7, bassa: 0.25 },
  energia: { base: 42, perPunto: 6, ripresa: 2.2, aColpo: 3.2, aParata: 14, aSchivata: 10 },
  fiato: { base: 90, perPunto: 2, ripresa: 38, dopo: 0.55, scatto: 9, schivata: 20, guardia: 0.9, stanco: 1.3 },
  danno: { perForza: 0.045, perLivello: 0.03, caso: 0.06 },
  critico: { base: 0.04, perPunto: 0.011, forza: 1.6, perForza: 0.012 },
  velAttacco: { perPunto: 0.007, massimo: 1.32 },
  spirito: { perPunto: 0.026 },                  // quanto crescono le abilita'

  passo: { cammina: 1.55, corre: 4.79, scatta: 6.7, basso: 1.6, guardia: 1.6, prende: 21, frena: 26, gira: 14, giraAttacco: 18 },
  salto: { gravita: 22, cadutaMale: 15 },
  schivata: { perfetta: 0.22, perPercezione: 0.002, istante: 1.05, lento: 0.22, coda: 0.24 },
  parata: { perfetta: 0.19, perPercezione: 0.002, protegge: 0.82, arco: 1.25, tenuta: 34 },
  guardiaRotta: 1.5,

  // quanto pesa ogni colpo del protagonista: danno, tenuta tolta, spinta, fermo immagine, scossa
  colpi: {
    combo1:         { danno: 1.00, tenuta: 7,  spinta: 0.6, fermo: 0.045, scossa: 0.05 },
    combo2:         { danno: 1.05, tenuta: 7,  spinta: 0.6, fermo: 0.045, scossa: 0.05 },
    combo3:         { danno: 1.20, tenuta: 10, spinta: 0.9, fermo: 0.060, scossa: 0.08 },
    combo4:         { danno: 1.85, tenuta: 20, spinta: 1.3, fermo: 0.095, scossa: 0.20, atterra: true, area: 1.6 },
    affondo:        { danno: 1.55, tenuta: 13, spinta: 1.2, fermo: 0.080, scossa: 0.14 },
    montante:       { danno: 1.65, tenuta: 18, spinta: 1.2, fermo: 0.085, scossa: 0.16, solleva: true },
    colpo_caricato: { danno: 2.10, tenuta: 30, spinta: 1.6, fermo: 0.110, scossa: 0.26, atterra: true, carica: 1.7 },
    esecuzione:     { danno: 4.20, tenuta: 0,  spinta: 2.2, fermo: 0.160, scossa: 0.40, atterra: true },
    risposta:       { danno: 2.00, tenuta: 22, spinta: 1.6, fermo: 0.100, scossa: 0.20 },
  },
  // quanto crescono i mostri a ogni livello sopra il primo
  cresce: { vita: 0.17, danno: 0.085, tenuta: 0.03, esp: 0.14 },
  avanza: { massimo: 2.6, ferma: 1.15 },          // quanto un attacco puo' cercare il bersaglio, e a che distanza si ferma

  tenuta: { ripresa: 6, dopo: 2.6, aperto: 3.2, danni: 1.45 },
  aggancio: { raggio: 17, lascia: 24 },
  combo: { dura: 3.2 },
  bruciaCadavere: 7,                              // quanto resta la fiamma blu da richiamare

  richiamo: { tentativi: 3, base: 0.42, perSpirito: 0.012, perLivello: 0.03 },
  niumon: { danno: 0.45, vita: 0.8, torna: 25, insieme: { E: 1, D: 2, C: 3, B: 3, A: 3, S: 4 }, cala: [1, 0.72, 0.58, 0.5] },   // insieme: quanti camminano con te a ogni rango; cala: il danno del primo, del secondo...

  ranghi: ['E', 'D', 'C', 'B', 'A', 'S'],
  coloriRango: { E: '#7fd0ff', D: '#62e6b0', C: '#ffe08a', B: '#ff9f5a', A: '#ff5a6a', S: '#c78bff' },
  esame: { E: 6, D: 12, C: 19, B: 27, A: 35 },    // livello a cui il Sistema propone l'esame per salire di rango

  varco: { stanze: 3, livello: { E: 3, D: 8, C: 14, B: 21, A: 28, S: 36 }, riapre: 240, instabile: 0.14 },
  esito: { tempoS: 240, tempoA: 360, tempoB: 520 },
  penalita: { dura: 60 },
};

export const espPer = (l) => Math.round(REGOLE.livello.base + REGOLE.livello.cresce * Math.pow(Math.max(0, l - 1), REGOLE.livello.curva));
