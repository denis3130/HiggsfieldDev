// Partite intere di «Codice rosso» giocate dal computer, per bilanciare e scovare blocchi.
//   node prove/rosso_ritmo.mjs [quanti in squadra 1-4] [profilo di chi gioca] [partite] [primo seme] [minuti massimi] [zombie vivi al massimo: 10 come sul telefono]
// Con `amici` al posto del profilo tutti giocano come persone vere (profilo normale).
import { readFileSync } from 'node:fs';
import { Partita } from '../src/logica/partita.js';
import { CONFIG } from '../src/logica/config.js';
import { Collega } from '../src/logica/collega.js';
import { mappa, arredi } from './logica_robot.mjs';
import { pathToFileURL } from 'node:url';

const ROTAIE = JSON.parse(readFileSync(new URL('../dati/rotaie.json', import.meta.url)));

// Chi gioca prende prima un'arma, poi la potenzia, poi danno, vita e quello che aiuta il paziente.
const GUSTI = ['pompa', 'mitra', 'potenziata', 'adrenalina', 'ossigeno', 'defibrillatore', 'ariete', 'fucile', 'ruote', 'coperta', 'morfina', 'siringa', 'caricatori', 'trasfusione', 'perforanti', 'caffeina', 'mani_ferme'];
const preferita = (carte, q) => carte.map((c, i) => [i, GUSTI.indexOf(c) + (['pompa', 'mitra', 'fucile'].includes(c) && q.armi.portate.length > 2 ? 9 : 0)]).sort((a, b) => a[1] - b[1])[0][0];

export function partita({ squadra = 1, profilo = 'normale', seme = 1, minuti = 20, config = CONFIG, dice = null }) {
  const amici = profilo === 'amici', gente = CONFIG.rosso.squadra.slice(0, squadra).map((q, i) => (i && !amici ? q : { tipo: 'umano', nome: `P${i}`, profilo: amici ? 'normale' : profilo })), p = new Partita({ mappa, arredi, rotaie: ROTAIE, modo: 'rosso', seme, squadra: gente, config });
  for (const q of p.squadra) if (!q.cervello) q.cervello = new Collega(q, q.profilo); const r = { chiamate: [], sblocchi: 0, massimo: 0, pausa: 0, fermi: 0, cadute: 0, rialzi: 0 }; let ora = null, tp = 0;
  const su = (n, f) => p.eventi.su(n, f); su('chiamata', e => { ora = { n: e.n, posto: p.missione.posto, t0: p.tempo, tempo: e.tempo, arrivo: null, uccisi: 0, colpi: 0, subiti: 0, cadute: 0 }; r.chiamate.push(ora); }); su('sbloccata', () => { ora.arrivo = p.tempo - ora.t0; });
  su('paziente_salvato', e => { ora.fine = p.tempo - ora.t0; ora.cuore = e.cuore; }); su('paziente_perso', () => { ora.fine = p.tempo - ora.t0; ora.cuore = 0; }); su('zombie_morto', () => { if (ora) ora.uccisi++; }); su('paziente_colpito', () => { ora.colpi++; }); su('ferito', () => { if (ora) ora.subiti++; }); su('a_terra', () => { if (ora) ora.cadute++; r.cadute++; }); su('rialzato', () => r.rialzi++); if (dice) dice(p);
  const scelta = new Map(); while (p.stato === 'gioco' && p.tempo < minuti * 60) {
    for (const [q, s] of p.missione.scelte) if (q.tipo !== 'collega') { if (!scelta.has(s)) scelta.set(s, p.tempo + 1.5); else if (p.tempo > scelta.get(s)) { q.cervello.c.carta = preferita(s.carte, q); } } else q.cervello.c.carta = null; for (const q of p.squadra) if (q.tipo !== 'collega' && !p.missione.scelte.has(q)) q.cervello.c.carta = null;
    p.aggiorna(CONFIG.passo); const v = p.zombie.filter(z => z.stato !== 'cade' && z.stato !== 'via').length; r.massimo = Math.max(r.massimo, v); if (ora && ['corri', 'spingi'].includes(p.missione.fase)) { const g = p.giocatore, n = p.zombie.some(z => z.stato !== 'cade' && z.stato !== 'via' && Math.hypot(z.x - g.x, z.z - g.z) < 12); tp += CONFIG.passo; if (!n) r.pausa += CONFIG.passo; }
  }
  Object.assign(r, { p, salvati: p.missione.salvati, persi: p.missione.persi, perche: p.missione.perche, minuti: p.tempo / 60, uccisi: p.squadra.map(q => q.giocatore.uccisioni), vuoto: r.pausa / (tp || 1), sblocchi: p.branco.sblocchi }); return r;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , squadra = 1, profilo = 'normale', quante = 6, primo = 1, minuti = 20, vivi = 0] = process.argv, R = [], config = +vivi ? { ...CONFIG, ondate: { ...CONFIG.ondate, vivi: +vivi } } : CONFIG; for (let i = 0; i < +quante; i++) { const r = partita({ squadra: +squadra, profilo, seme: +primo + i, minuti: +minuti, config }); R.push(r); console.log(`q${squadra} ${profilo} seme ${+primo + i}: salvati ${r.salvati}, ${r.minuti.toFixed(1)} min, ${r.perche ?? 'tempo'}, uccisi ${r.uccisi.join('/')}, cadute ${r.cadute} rialzi ${r.rialzi}, vivi max ${r.massimo}, senza nemici vicini ${(r.vuoto * 100).toFixed(0)}%  | ${r.chiamate.map(c => `${c.posto.replace(/(...).*_/, '$1')}:${c.arrivo?.toFixed(0) ?? '-'}+${c.fine ? (c.fine - (c.arrivo ?? 0)).toFixed(0) : '-'}/${c.tempo.toFixed(0)}s ${c.cuore == null ? '…' : Math.round(c.cuore * 100) + '%'}`).join(' ')}`); }
  const m = f => (R.reduce((s, r) => s + f(r), 0) / R.length).toFixed(1); console.log(`== q${squadra} ${profilo}: salvati ${m(r => r.salvati)}, minuti ${m(r => r.minuti)}, cadute ${m(r => r.cadute)}, vuoto ${m(r => r.vuoto * 100)}%`);
}
