// Le carte: dopo ogni paziente salvato se ne sceglie una su tre. Valgono per chi le prende; quelle con `squadra` per tutti.
// Ogni carta dà un effetto che le altre regole leggono con persona.effetto(nome), oppure fa qualcosa subito.
import { pesca } from './caso.js';

// massimo: quante volte si può prendere; peso: quanto spesso esce; dal: da quanti pazienti salvati
export const DOTI = {
  pompa: { nome: 'Barella 12', testo: 'Fucile a pompa: di vicino li stende', massimo: 1, peso: 8, arma: 'pompa' },
  mitra: { nome: 'Sirena 30', testo: 'Mitra: tanti colpi, veloce', massimo: 1, peso: 8, arma: 'mitra' },
  fucile: { nome: 'Bisturi', testo: "Fucile: passa da parte a parte", massimo: 1, peso: 5, dal: 2, arma: 'fucile' },
  potenziata: { nome: 'Sala operatoria', testo: "L'arma migliore che hai fa il doppio del danno", massimo: 3, peso: 6, dal: 2 },
  morfina: { nome: 'Morfina', testo: 'Ricarichi in metà tempo', massimo: 1, peso: 7, effetto: () => ({ ricarica: 0.55, prende: 0.7 }) },
  adrenalina: { nome: 'Adrenalina', testo: '+30% di danno', massimo: 3, peso: 9, effetto: n => ({ danno: 1 + 0.3 * n }) },
  caffeina: { nome: 'Caffeina', testo: 'Corri di più e più a lungo', massimo: 1, peso: 7, effetto: () => ({ corsa: 1.14, cammina: 1.08, fiato: 2.4 }) },
  ossigeno: { nome: 'Ossigeno', testo: '+50 di vita', massimo: 3, peso: 9 },
  ruote: { nome: 'Ruote nuove', testo: 'La barella va il 20% più veloce', massimo: 2, peso: 7, squadra: true },
  coperta: { nome: 'Coperta termica', testo: 'Il paziente perde meno vita a ogni colpo', massimo: 2, peso: 6, squadra: true },
  siringa: { nome: 'Siringa', testo: 'Se cadi ti rialzi da solo, una volta', massimo: 9, peso: 7 },
  perforanti: { nome: 'Colpi perforanti', testo: 'Ogni colpo passa anche a chi sta dietro', massimo: 2, peso: 6, effetto: n => ({ passa: n }) },
  caricatori: { nome: 'Caricatori lunghi', testo: '+40% di colpi', massimo: 2, peso: 7, effetto: n => ({ colpi: 1 + 0.4 * n }) },
  ariete: { nome: 'Ariete', testo: 'La barella in corsa travolge gli zombie', massimo: 1, peso: 6, squadra: true },
  trasfusione: { nome: 'Trasfusione', testo: 'Ogni zombie ucciso ti ridà 4 di vita', massimo: 2, peso: 6, effetto: n => ({ vita: 4 * n }) },
  defibrillatore: { nome: 'Defibrillatore', testo: 'Se il cuore si ferma riparte, una volta', massimo: 2, peso: 5, dal: 1, squadra: true },
  mani_ferme: { nome: 'Mani ferme', testo: 'Meno rinculo, colpi più precisi', massimo: 1, peso: 7, effetto: () => ({ cono: 0.6 }) },
};

const quante = (partita, persona, id) => (DOTI[id].squadra ? partita.missione.doti[id] ?? 0 : persona.doti[id] ?? 0);

// Questa carta gli serve?
function serve(partita, persona, id) {
  const d = DOTI[id], { armi } = persona; if (partita.missione.salvati < (d.dal ?? 0)) return false;
  if (d.arma) return !armi.portate.some(a => a.id === d.arma) && armi.portate.length < partita.config.armiMassime;
  if (id === 'potenziata') return armi.portate.some(a => !a.potenziata);
  if (id === 'siringa') return persona.siringhe < 2;
  if (id === 'defibrillatore') return (partita.missione.doti[id] ?? 0) < 1;
  return quante(partita, persona, id) < d.massimo;
}

// Tre carte diverse: mai tre armi insieme, e alla prima scelta almeno un'arma.
export function offri(partita, persona, r) {
  const pesi = {}, scelte = [], prima = !persona.armi.portate.some(a => a.id !== 'pistola'); for (const id in DOTI) if (serve(partita, persona, id)) pesi[id] = DOTI[id].peso;
  const armi = () => scelte.filter(id => DOTI[id].arma).length;
  while (scelte.length < 3) {
    const p = {}; for (const id in pesi) if (!scelte.includes(id) && !(DOTI[id].arma && armi() >= (prima ? 2 : 1)) && !(prima && !scelte.length && !DOTI[id].arma)) p[id] = pesi[id];
    const id = Object.keys(p).length ? pesca(p, r()) : Object.keys(pesi).find(q => !scelte.includes(q)); if (!id) break; scelte.push(id);
  }
  return scelte;
}

export function prendi(partita, persona, id) { if (DOTI[id].arma) persona.armi.prendi(DOTI[id].arma); indossa(partita, persona, id); }

// Quello che una carta lascia addosso (l'arma no: arriva a parte).
export function indossa(partita, persona, id) {
  const d = DOTI[id], { armi, giocatore: g } = persona, { missione } = partita, dove = d.squadra ? missione.doti : persona.doti; dove[id] = (dove[id] ?? 0) + 1;
  if (id === 'potenziata') { const a = migliore(armi.portate.filter(q => !q.potenziata)); if (a) armi.potenzia(a); }
  else if (id === 'ossigeno') { g.vitaMax += 50; g.vita += 50; }
  else if (id === 'siringa') persona.siringhe++;
  else if (d.effetto) { persona.effetti[id] = d.effetto(dove[id]); if (id === 'caricatori') for (const a of armi.portate) { armi.misura(a); armi.rifornisci(a); } }
  partita.eventi.invia('carta', { chi: persona.id, id, quante: dove[id] });
}

export const migliore = armi => armi.reduce((m, a) => (!m || a.dati.danno * a.dati.palle * a.dati.cadenza > m.dati.danno * m.dati.palle * m.dati.cadenza ? a : m), null);
