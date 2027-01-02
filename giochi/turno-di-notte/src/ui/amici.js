// Il cartello «Con gli amici»: il nome, le squadre aperte, la sala d'attesa. I nomi li scrivono gli altri: qui diventano sempre e solo testo.
import { ATTESA, GIOCO } from '../rete/stanza.js';

const $ = s => document.querySelector(s), SU = 'M15 27V5M6 13l9-9 9 9', QUI = 'M4 15h21M17 6l9 9-9 9', VIA = 'M26 15H5M13 6l-9 9 9 9';
const el = (tag, classe, testo = '') => { const e = document.createElement(tag); if (classe) e.className = classe; e.textContent = testo; return e; };
const freccia = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 30 30'); p.setAttribute('d', d); s.append(p); return s; };
const tasto = (vai, testo, { prima = false, segno = QUI, dopo = '', spento = false } = {}) => { const b = el('button', `riga${prima ? ' prima' : ''}`); b.dataset.vai = vai; b.disabled = spento; b.append(freccia(segno), el('span', 'nome', testo)); if (dopo) b.append(el('em', '', dopo)); return b; };
const posti = n => (n === 0 ? 'al completo' : n === 1 ? 'un posto libero' : `${n} posti liberi`), elenco = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
// perché ci si ritrova fuori dalla squadra
export const ADDII = { sciolta: d => `${d} ha chiuso la squadra.`, uscito: d => `${d} non risponde più: il turno si è fermato lì.`, linea: () => 'Il collegamento si è interrotto.', posto: () => 'Mancavi da un po’: il tuo posto nel frattempo è stato preso.' };

export class Amici {
  constructor(schermo) {
    Object.assign(this, { schermo, stanza: null, stato: 'niente', avviso: '', disegnato: '' }); const n = this.campo = $('#amici_nome'); n.value = schermo.opzioni.nome ||= `Turnista ${10 + Math.floor(Math.random() * 89)}`;
    n.addEventListener('input', () => { schermo.opzioni.nome = n.value.trim() || schermo.opzioni.nome; schermo.salva(); this.stanza?.chiama(schermo.opzioni.nome); }); n.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); }); n.addEventListener('blur', () => { n.value = schermo.opzioni.nome; }); this.riga();
  }
  // stato: «niente» la pagina non può (aperta fuori da Claude) · «cerco» · «pronta» · «no» qui il collegamento non c'è
  collega(stato, stanza = null) { Object.assign(this, { stato, stanza }); this.aggiorna(); }
  dice(testo) { this.avviso = testo; this.aggiorna(); }

  // la voce nel menu: se c'è già una squadra che aspetta, lo dice subito
  riga() {
    const s = this.stanza, l = s?.squadre.find(q => q.liberi > 0), a = s?.attorno ?? []; $('#riga_amici').hidden = this.stato === 'niente'; $('#amici_stato').textContent = this.stato === 'cerco' ? 'mi collego…' : this.stato === 'no' ? 'qui non si può' : l ? `${l.di} ti aspetta` : a.length ? `${a[0]} è qui` : ''; $('#riga_amici').classList.toggle('chiama', !!l);
  }
  aggiorna() {
    const dove = this.schermo.aperto; if (dove !== 'menu' && dove !== 'amici') return; this.riga(); if (dove !== 'amici') return; const s = this.stanza, r = s?.ruolo ?? null, dati = r ? [r, s.fase, s.posto, s.posti, s.di, s.collegata, s.elenco.map(q => [q.n, q.t]), !!s.canale] : [this.stato, s?.squadre, s?.attorno, s?.collegata], k = JSON.stringify([dati, this.avviso]); if (k === this.disegnato) return; this.disegnato = k;
    const c = $('#amici_corpo'), su = document.activeElement?.dataset?.vai; $('#amici_chi').hidden = !!r || this.stato === 'no'; c.replaceChildren(...(r === 'capo' ? this.capo(s) : r ? this.amico(s) : this.fuori(s))); if (su) [...c.querySelectorAll('[data-vai]')].find(b => b.dataset.vai === su)?.focus({ preventScroll: true });
  }
  titolo(t, sotto) { $('#amici_titolo').textContent = t; $('#amici_sotto').textContent = sotto; }

  fuori(s) {
    const indietro = tasto('indietro_menu', 'Indietro', { segno: VIA }); if (this.stato === 'no') { this.titolo('Con gli amici', 'Da qui non riesco a collegarmi. Apri il gioco dal suo link di Claude, entrando col tuo account.'); return [indietro]; }
    const pronta = this.stato === 'pronta' && s.collegata, l = pronta ? s.squadre : [], a = pronta ? s.attorno : []; this.titolo('Con gli amici', this.avviso || 'Fino a quattro, ognuno dal suo telefono o computer. I posti vuoti li tengono i colleghi.');
    return [tasto('crea', 'Crea una squadra', { prima: true, segno: SU, spento: !pronta }), ...l.map(q => tasto(`entra:${q.id}`, `Squadra di ${q.di}`, { spento: !q.liberi, dopo: q.fase === GIOCO && q.chiamata ? `chiamata ${q.chiamata}, ${posti(q.liberi)}` : posti(q.liberi) })), el('p', 'nota', !pronta ? 'Mi collego…' : l.length ? 'Tocca una squadra per entrare, anche a turno iniziato.' : a.length ? `${a.length > 1 ? 'Sono' : 'È'} su questa pagina: ${elenco(a)}. Crea una squadra e la vedranno.` : 'Nessuna squadra aperta. Gli altri devono avere aperta questa stessa pagina.'), indietro];
  }
  gente(s) { return s.elenco.map((q, i) => { const d = el('div', 'riga posto'); d.append(el('span', 'nome', q.n), el('em', '', q.t === 'c' ? 'guidato dal computer' : (s.ruolo === 'capo' ? i === 0 : i === s.posto) ? 'sei tu' : q.t === 'o' ? 'ospita' : 'c’è')); d.classList.toggle('vuoto', q.t === 'c'); return d; }); }
  capo(s) {
    const q = s.sala.length, r = el('div', 'riga opzione'), d = el('div', 'scelte'); this.titolo('La tua squadra', !s.collegata || !s.canale ? 'Mi collego…' : q ? 'Quando siete pronti comincia. Si può entrare anche dopo.' : 'Gli altri aprono questa pagina, vedono la tua squadra ed entrano. Puoi anche cominciare subito: entreranno dopo.');
    for (const n of [2, 3, 4]) { const b = el('button', '', `In ${n}`); b.dataset.vai = `posti:${n}`; b.setAttribute('aria-pressed', s.posti === n); b.disabled = n < q + 1; d.append(b); } r.append(el('span', '', 'Siete'), d); return [tasto('parti', 'Comincia', { prima: true, segno: SU }), ...this.gente(s), r, tasto('lascia', 'Sciogli la squadra', { segno: VIA })];
  }
  amico(s) {
    this.titolo(`Squadra di ${s.di}`, !s.collegata || !s.elenco.length ? `Aspetto una risposta da ${s.di}…` : s.posto < 0 ? 'È al completo. Se si libera un posto entri da solo.' : s.fase === ATTESA ? `Il turno lo fa cominciare ${s.di}. Resta qui.` : s.fase === GIOCO ? 'Stai entrando in corsia…' : `${s.di} sta per ricominciare. Resta qui.`); return [...this.gente(s), tasto('lascia', 'Esci dalla squadra', { segno: VIA })];
  }
}
