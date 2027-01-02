// Tutti i numeri del gioco stanno qui. Metri, secondi, radianti; «al secondo» dove c'è un tasso. I prezzi di porte, armi e flebo stanno
// nella pianta (dati/pianta.mjs), perché dipendono dal posto.
import { ROSSO } from './config_rosso.js';

export const CONFIG = {
  rosso: ROSSO,         // i numeri di «Codice rosso» (config_rosso.js)
  passo: 1 / 60,        // durata del passo interno: la partita va avanti solo a passi di questa misura
  dtMassimo: 0.25,      // un fotogramma più lungo di così (scheda in secondo piano) non fa recuperare tempo

  giocatore: {
    raggio: 0.30, alto: 1.80,
    occhi: 1.65, occhiAccucciato: 1.05, tempoAccuccia: 0.13,   // tempoAccuccia: costante di tempo del movimento della testa
    punti: 500,                                                // con cui si comincia
    armi: ['pistola'],
    // velocità
    cammina: 3.2, corre: 5.4, accucciato: 1.7,
    indietro: 0.82, diLato: 0.92, inMira: 0.60,                // fattori sulla velocità
    spinta: 12, freno: 15, inAria: 2.0,                        // quanto in fretta la velocità arriva dove vuoi tu (al secondo)
    // salto
    salto: 0.42, gravita: 13,
    // fiato della corsa (0..1)
    fiato: 7.0, recuperoFiato: 3.8, attesaFiato: 0.4, ripartenza: 0.22, // secondi di corsa a fiato pieno; per tornare pieno; prima che risalga; quota minima per ripartire dopo averlo finito
    uscitaCorsa: 0.16,                                         // dalla corsa al primo colpo
    // vita
    vita: 100, rigeneraDopo: 4.5, rigenera: 50,                // rigenera: punti vita al secondo
    protezione: 0.70,                                          // dopo un colpo preso, gli altri per questo tempo non contano
    colpito: { fattore: 0.85, per: 0.30 },                     // rallenta quando prende un colpo
    peso: 0.65,                                                // andando addosso a uno zombie, quanta parte dell'urto si prende il giocatore
    // lunghezza di un passo (suoni e oscillazione delle braccia)
    passo: { cammina: 0.78, corre: 1.18, accucciato: 0.58 },
  },

  // tasto «usa»
  usa: { cono: 1.15, distanza: { porta: 1.7, entrata: 1.9, arma_muro: 1.6, distributore: 1.8, flebo: 1.5, generatore: 1.9, tavolo_operatorio: 2.1 } },

  punti: { colpo: 10, uccisione: 60, testa: 100, coltello: 130, asse: 10 },

  assi: {
    tempo: 0.85,                                               // per rimettere un'asse tenendo premuto «usa»
    tetto: n => Math.min(40 + 20 * n, 300),                    // punti massimi dalle assi in ogni ondata
    alta: 0.15, spessa: 0.025, sborda: 0.12,                   // misura di un'asse e di quanto supera l'apertura per lato
    passa: 0.85,                                               // danno che resta a un proiettile dopo un'asse
  },

  porte: { apertura: 0.45, spessore: 0.08 },                   // apertura: dopo quanto il varco è libero

  // Armi. `cadenza`: colpi al secondo. `zone`: moltiplicatori del danno. `distanza`: [danno pieno fino a, minimo da, quota minima].
  // `passa`: quanti zombie attraversa un proiettile, `dopo`: danno che resta dopo ognuno. `forza`: spinta sul corpo (1 = un colpo di pistola).
  // Per chi disegna: `mira.tempo` per alzare l'arma, `mira.zoom` quanto si stringe il campo visivo; `dispersione` = semiapertura del cono;
  // `rinculo` = scatto della vista a ogni colpo (già dentro giocatore.yaw/pitch) e `ritorno` quanto in fretta rientra (al secondo).
  armi: {
    pistola: {
      nome: 'Veglia 9', nomePotenziata: 'Ultimo respiro', auto: false, palle: 1, cadenza: 6.5,
      caricatore: 12, canna: 1, riserva: 84, caricatorePotenziata: 20, riservaPotenziata: 160,
      danno: 42, zone: { testa: 3.6, collo: 2.4, busto: 1, braccio: 0.75, gamba: 0.7 }, distanza: [14, 35, 0.6], passa: 1, dopo: 0.6, forza: 1,
      ricarica: { tattica: 1.45, vuota: 1.95, inserito: 0.62 },          // inserito: a che punto della ricarica i colpi ci sono davvero
      prende: 0.42,                                                      // per metterla in mano
      mira: { tempo: 0.16, zoom: 1.25 },
      dispersione: { fianco: 0.018, mira: 0.0022, moto: 0.014, aria: 0.05, colpo: 0.011, massima: 0.06, ritorno: 7 },
      rinculo: { su: 0.024, lato: 0.007, ritorno: 9 },
    },
    pompa: {
      nome: 'Barella 12', nomePotenziata: 'Rianimazione', auto: false, palle: 8, cadenza: 1.2,
      caricatore: 6, canna: 0, riserva: 42, caricatorePotenziata: 10, riservaPotenziata: 80,
      danno: 70, zone: { testa: 1.9, collo: 1.6, busto: 1, braccio: 0.8, gamba: 0.8 }, distanza: [5, 16, 0.25], passa: 2, dopo: 0.5, forza: 1.1,
      ricarica: { apre: 0.42, cartuccia: 0.50, chiude: 0.34, chiudeVuota: 0.72, inserito: 0.7 }, // una cartuccia alla volta; sparando si interrompe
      prende: 0.60,
      mira: { tempo: 0.22, zoom: 1.15 },
      dispersione: { fianco: 0.060, mira: 0.046, moto: 0.012, aria: 0.03, colpo: 0.010, massima: 0.10, ritorno: 5 },
      rinculo: { su: 0.075, lato: 0.018, ritorno: 6.5 },
    },
    mitra: {
      nome: 'Sirena 30', nomePotenziata: 'Emorragia', auto: true, palle: 1, cadenza: 13.5,
      caricatore: 30, canna: 0, riserva: 180, caricatorePotenziata: 50, riservaPotenziata: 300,
      danno: 85, zone: { testa: 3.4, collo: 2.2, busto: 1, braccio: 0.75, gamba: 0.7 }, distanza: [11, 28, 0.55], passa: 1, dopo: 0.5, forza: 0.8,
      ricarica: { tattica: 1.85, vuota: 2.45, inserito: 0.66 },
      prende: 0.50,
      mira: { tempo: 0.18, zoom: 1.25 },
      dispersione: { fianco: 0.032, mira: 0.008, moto: 0.014, aria: 0.05, colpo: 0.0035, massima: 0.06, ritorno: 8 },
      rinculo: { su: 0.0085, lato: 0.0065, ritorno: 8 },
    },
    fucile: {
      nome: 'Bisturi', nomePotenziata: 'Autopsia', auto: true, palle: 1, cadenza: 10,
      caricatore: 30, canna: 0, riserva: 180, caricatorePotenziata: 45, riservaPotenziata: 300,
      danno: 130, zone: { testa: 3.6, collo: 2.4, busto: 1, braccio: 0.75, gamba: 0.7 }, distanza: [24, 50, 0.75], passa: 3, dopo: 0.6, forza: 1.5,
      ricarica: { tattica: 2.05, vuota: 2.75, inserito: 0.66 },
      prende: 0.62,
      mira: { tempo: 0.24, zoom: 1.40 },
      dispersione: { fianco: 0.030, mira: 0.0032, moto: 0.018, aria: 0.06, colpo: 0.0045, massima: 0.07, ritorno: 7 },
      rinculo: { su: 0.012, lato: 0.005, ritorno: 7.5 },
    },
  },
  armiMassime: 2,          // oltre al coltello
  potenziata: { danno: 2, munizioni: 1.25 },  // danno per; prezzo delle munizioni alla parete rispetto al prezzo dell'arma
  munizioniMuro: 0.5,      // idem, per l'arma normale
  gittata: 70,
  memoriaGrilletto: 0.14,  // un clic dato appena prima che l'arma sia pronta vale lo stesso
  ricaricaSola: 0.25,      // a caricatore vuoto, dopo quanto parte da sola la ricarica
  ispeziona: 8.36,         // durata del numero con la pistola

  coltello: {
    nome: 'Coltello', danno: 150, durata: 0.72, colpo: 0.16,    // colpo: quando la lama arriva
    portata: 1.45, affondo: 2.25, cono: 0.55, scatto: 5.2,     // fino ad `affondo` il giocatore si butta avanti a `scatto` m/s
    forza: 2.2, dopo: 0.10,                                    // dopo: attesa prima di un altro fendente
  },

  zombie: {
    raggio: 0.27, alto: 1.78,
    // dove compaiono: fuori, di lato all'apertura (metri), più vicini o più lontani dalla facciata del punto di nascita; mai dove li puoi vedere apparire
    compare: { lato: [1.8, 4.8], fondo: [-2.4, 1.6], prove: 16, sguardo: 0.42 },
    // sigla del corpo → sesso (per la voce); il corpo si sceglie tra i meno visti in quel momento
    corpi: { medico1: 'm', medico3: 'm', chirurgo: 'm', barelliere: 'm', infermiera: 'f', dottoressa: 'f', guardia: 'm', paziente1: 'm', paziente2: 'm', paziente3: 'm', paziente4: 'f' },
    // andatura: velocità [da, a], quanto gira in fretta, accelerazione, quanto sbanda (radianti)
    passi: {
      lento: { vel: [0.85, 1.25], gira: 2.6, spinta: 2.5, sbanda: 0.30 },
      medio: { vel: [1.70, 2.30], gira: 3.8, spinta: 5.0, sbanda: 0.15 },
      corsa: { vel: [3.10, 3.90], gira: 5.6, spinta: 9.0, sbanda: 0.06 },
    },
    striscia: { vel: [0.55, 0.85], gira: 1.8, spinta: 2.0, sbanda: 0.12, soglia: 0.35, quota: 0.6, danno: 0.6, portata: 0.85 }, // soglia: danno alle gambe (quota della vita) oltre cui, con probabilità `quota`, perde le gambe
    // alle aperture
    fuori: 0.42, dentro: 0.55,                                 // distanza dal muro di chi strappa le assi e di dove atterra chi scavalca
    strappa: { lento: 1.9, medio: 1.6, corsa: 1.25 },          // per un'asse
    scavalca: 1.9,
    // attacco: comincia entro `inizia`, il colpo parte dopo `colpo` e arriva se sei ancora entro `arriva` e davanti (`cono`)
    attacco: { inizia: 1.12, arriva: 1.45, cono: 1.05, durata: 1.15, colpo: 0.46, danno: 40, pausa: [0.10, 0.45], avanza: 0.45 },
    ferma: 0.80,                                               // non viene più vicino di così
    accerchia: 3.6,                                            // da questa distanza, se davanti c'è già qualcuno, ti gira attorno
    // reazioni ai colpi
    barcolla: { durata: [0.55, 0.85], quota: 0.28, forza: 3.2, ogni: 1.6, spinta: 0.9 }, // barcolla se un colpo toglie `quota` della vita o ha più di `forza`; mai due volte entro `ogni`
    frenata: { fattore: 0.55, per: 0.22 },                     // ogni colpo lo rallenta un attimo
    // pensieri
    pensa: 0.13,                                               // ogni quanto rivede la strada
    anticipo: 0.55,                                            // punta fino a questi secondi avanti a dove stai andando (diverso per ognuno)
    // corpi a terra
    resta: 16, corpi_a_terra: 14, sparisce: 1.5,               // secondi; quanti al massimo; durata dello stato «via»
    // chi resta lontano (cammino oltre `oltre` metri per `per` secondi) e non si vede rinasce più vicino; chi non avanza per `fermo` secondi si sblocca
    ricolloca: { oltre: 27, per: 6, fermo: 5, coda: 40 },     // coda: chi aspetta fuori da più di così va a un'altra apertura
  },

  ondate: {
    prima: 3.0, pausa: 9.0,                                    // attesa della prima ondata; tra un'ondata e l'altra
    vivi: 24,                                                  // massimo vivi insieme (sul telefono 12)
    quanti: n => Math.round(4.7 + 1.9 * n + 0.07 * n * n),
    vita: n => (n <= 9 ? 50 + 100 * n : Math.round(950 * 1.1 ** (n - 9))),
    ogni: n => Math.max(0.50, 2.1 * 0.96 ** (n - 1)),          // tra una nascita e l'altra
    forza: n => [0.6, 0.7, 0.85][n - 1] ?? 1,                  // quanto picchiano: alla prima ondata servono cinque colpi per buttarti giù, alla seconda quattro, dopo tre
    // quota di chi cammina svelto e di chi corre
    medio: n => Math.min(0.75, Math.max(0, 0.13 * (n - 2))),
    corsa: n => Math.min(0.85, Math.max(0, 0.05 * (n - 4))),
    vicino: 7,                                                 // preferenza per le aperture vicine: il peso si dimezza ogni `vicino` metri di cammino
    oltre: 30,                                                 // aperture più lontane di così non si usano, se ce n'è altre
  },

  // Flebo (dopo la corrente)
  flebo: {
    massimo: 4,
    ossigeno: { nome: 'Ossigeno', testo: 'più vita', vita: 200 },
    morfina: { nome: 'Morfina', testo: 'ricarichi in fretta', ricarica: 0.55, prende: 0.7 },
    caffeina: { nome: 'Caffeina', testo: 'corri di più', corsa: 1.12, cammina: 1.06, fiato: 2.2 },
    adrenalina: { nome: 'Adrenalina', testo: 'colpi più forti', danno: 1.5 },
  },
  generatore: { tieni: 3.0 },
  distributore: { gira: 4.0, resta: 10.0, pesi: { pistola: 8, pompa: 30, mitra: 34, fucile: 28 }, potenziata: 0.07 }, // potenziata: probabilità che esca già potenziata
  tavolo: { lavora: 3.5 },

  // Folla: distanza a cui due zombie cominciano a scansarsi e quanto si spingono quando si toccano
  folla: { scansa: 0.95, spinta: 0.5 },

  // Griglia dei passi: `cella` di lato, `comodo` = margine dai muri oltre cui la strada non costa di più
  campo: { cella: 0.25, comodo: 0.55, perPasso: 2600, ogni: 0.35, guarda: 26 },

  // Che materiale colpiscono i proiettili e che passo si sente, stanza per stanza (come sono fatte: strumenti/guscio/edificio.py). `zoccolo`: piastrelle fino a questa altezza
  superfici: {
    atrio: { muro: 'intonaco', pavimento: 'piastrella', soffitto: 'carta', passo: 'piastrella' },
    corridoio: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    ambulatorio: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    radiologia: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    caldaia: { muro: 'intonaco', pavimento: 'intonaco', soffitto: 'intonaco', passo: 'cemento' },
    farmacia: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    trasversale: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    degenza: { muro: 'intonaco', pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    operatoria: { muro: 'intonaco', zoccolo: 2.10, pavimento: 'linoleum', soffitto: 'carta', passo: 'linoleum' },
    fuori: { muro: 'intonaco', pavimento: 'intonaco', soffitto: 'intonaco', passo: 'cemento' },
    piazzale: { muro: 'intonaco', pavimento: 'intonaco', soffitto: 'intonaco', passo: 'cemento' },
  },
  vetriRotti: 1.1,         // fin dove, dentro una finestra rotta, si cammina sui vetri
};

// Copia la configurazione cambiando solo le voci date: configura({ ondate: { vivi: 12 } })
export function configura(modifiche, base = CONFIG) {
  const r = { ...base };
  for (const k in modifiche) {
    const v = modifiche[k];
    r[k] = v && typeof v === 'object' && !Array.isArray(v) ? configura(v, base[k] ?? {}) : v;
  }
  return r;
}
