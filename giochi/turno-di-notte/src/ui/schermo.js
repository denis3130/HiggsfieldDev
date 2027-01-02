// Quello che si legge sullo schermo: vita, colpi, punti, avvisi, menù. Non decide niente: mostra quello che dice la partita.
import { Amici } from './amici.js';
import { aggiorna as aggiornaClassifica, disegna as disegnaClassifica } from './classifica.js';
import { SchermoRosso } from './rosso.js';
import { nomePulito } from '../rete/codice.js';

const $ = s => document.querySelector(s), limita = (v, a, b) => Math.min(b, Math.max(a, v)), num = n => Math.round(n).toLocaleString('it-IT');
const CHIAVE = 'turno-di-notte', VERSIONE = 1, PREDEFINITE = { sensibilita: 1, qualita: 'auto', volume: .9, luminosita: 1, campo: 74, aiuto: true, sparoAutomatico: false, inverti: false, squadra: 3, nome: '', recordRosso: null, record: null, sigla: '', tasca: [] };
const LIQUIDI = { ossigeno: '#7fc4e8', morfina: '#8d8fe0', caffeina: '#b8793a', adrenalina: '#e2483a' };

export function leggiOpzioni() { try { const d = JSON.parse(localStorage.getItem(CHIAVE)); if (d?.versione === VERSIONE) return { ...PREDEFINITE, ...d.opzioni }; } catch { /* memoria non disponibile: si usano le predefinite */ } return { ...PREDEFINITE }; }
export function salvaOpzioni(opzioni) { try { localStorage.setItem(CHIAVE, JSON.stringify({ versione: VERSIONE, opzioni })); } catch { /* pazienza */ } }
export async function caricaCaratteri(url) { const l = await (await fetch(url)).json(); await Promise.all(l.map(async c => { const b = Uint8Array.from(atob(c.dati), x => x.charCodeAt(0)); document.fonts.add(await new FontFace(c.famiglia, b.buffer, { weight: String(c.peso) }).load()); })); }

// Il tracciato di un elettrocardiogramma, disegnato come sui monitor veri: la penna corre verso destra e cancella davanti a sé.
const NIENTE = { testo: '', costo: 0, puo: true, progresso: 0 };
const gobba = (f, c, l) => Math.exp(-(((f - c) / l) ** 2)), battito = f => .11 * gobba(f, .17, .028) - .11 * gobba(f, .283, .011) + gobba(f, .31, .0125) - .24 * gobba(f, .338, .013) + .25 * gobba(f, .54, .05);
class Tracciato {
  constructor(tela) { this.tela = tela; this.c = tela.getContext('2d'); this.x = 0; this.f = .6; this.y = null; }
  misura() { const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.tela.clientWidth * k), h = Math.round(this.tela.clientHeight * k); if (w && (w !== this.tela.width || h !== this.tela.height)) { this.tela.width = w; this.tela.height = h; this.x = 0; this.y = null; } this.k = k; return w; }
  passo(dt, { bpm = 70, ampiezza = 1, colore = '#83e6ad', velocita = 95, giro = true } = {}) {
    if (!this.misura()) return; const { c, k } = this, W = this.tela.width, H = this.tela.height, n = Math.max(1, Math.ceil(dt * velocita * k)), y = f => H * .70 - H * .60 * ampiezza * battito(f) + (Math.random() - .5) * .5 * k; c.lineWidth = 1.9 * k; c.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      this.f = (this.f + dt / n * bpm / 60) % 1; const b = y(this.f); if (giro) c.clearRect(this.x, 0, 13 * k, H); if (this.y !== null) { c.strokeStyle = colore; c.shadowColor = colore; c.shadowBlur = 5 * k; c.beginPath(); c.moveTo(this.x - 1, this.y); c.lineTo(this.x, b); c.stroke(); c.shadowBlur = 0; }
      this.y = b; if (++this.x >= W) { if (!giro) { this.x = W; return; } this.x = 0; this.y = null; }
    }
  }
}

export class Schermo {
  constructor({ opzioni, alCambio, vai }) {
    Object.assign(this, { opzioni, alCambio, vai, pila: [], prima: {}, tSegno: 9, tAnnuncio: 9, tAvviso: 9, danni: [], punti: 0, tPunti: 9 }); this.vita = new Tracciato($('#vita')); this.barra = new Tracciato($('#carica canvas')); this.fatto = 0;
    document.addEventListener('click', e => { const b = e.target.closest('[data-vai]'); if (b) this.scegli(b.dataset.vai); }); this.el = Object.fromEntries(['hud', 'mirino', 'segno', 'danni', 'ondata', 'annuncio', 'punti', 'aggiunte', 'arma', 'flebo', 'invito', 'avviso', 'dita'].map(n => [n, $('#' + n)]));
    for (let i = 0; i < 4; i++) { this.el.danni.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 260 260"><path d="M84 24a116 116 0 0 1 92 0"/></svg>'); this.danni.push({ el: this.el.danni.lastChild, t: 9, da: [0, 0] }); }
    this.record(); this.rosso = new SchermoRosso(this); this.amici = new Amici(this);
  }
  salva() { salvaOpzioni(this.opzioni); }

  // ---- caricamento ----
  caricamento(k, testo) { this.fatto = k; if (testo) $('#carica p').textContent = testo; }
  penna(dt) { const b = this.barra; if (!b.misura()) return; const meta = this.fatto * b.tela.width; if (b.x < meta) b.passo(dt, { bpm: 60, velocita: Math.max(60, (meta - b.x) / b.k * 2.2), giro: false }); }
  pronto() { $('#carica').classList.add('via'); setTimeout(() => { $('#carica').hidden = true; }, 700); }

  // un'attesa dal menu (la squadra che arriva); null: finita
  attendi(testo) { const c = $('#carica'); c.hidden = testo === null; c.classList.toggle('via', testo === null); if (testo !== null) $('#carica p').textContent = testo; }

  // ---- cartelli ----
  mostra(quale) { for (const n of ['menu', 'pausa', 'fine', 'foglio', 'amici']) $('#' + n).hidden = n !== quale; this.aperto = quale; this.amici?.aggiorna(); const g = quale === null; this.el.hud.classList.toggle('via', !g); this.el.dita.classList.toggle('vivo', g); if (!g) { this.el.invito.hidden = true; $('#' + quale)?.querySelector('button.prima, button')?.focus({ preventScroll: true }); } }
  // le parole dei cartelli quando si gioca con gli amici: chi ospita chiude per tutti, chi entra esce da solo
  conAmici(ruolo = null) {
    const scrivi = (s, t, vai) => { const b = $(s); b.lastChild.textContent = t; if (vai) b.dataset.vai = vai; }; scrivi('#pausa_via', ruolo === 'capo' ? 'Chiudi il turno per tutti' : ruolo ? 'Esci dalla squadra' : 'Abbandona il turno', ruolo ? 'lascia' : 'menu'); scrivi('#fine_via', ruolo ? 'Torna alla squadra' : 'Torna al menù', ruolo ? 'sala' : 'menu'); $('#fine_ancora').hidden = ruolo === 'amico';
  }
  scegli(n) {
    if (['comandi', 'opzioni', 'crediti', 'classifica'].includes(n)) { this.da = this.aperto; this.foglio(n); } else if (n === 'indietro') this.mostra(this.da || 'menu'); else this.vai(n);
  }
  async foglio(n) {
    const t = $('#foglio_testo'), dita = document.documentElement.classList.contains('tocco'); $('#foglio_titolo').textContent = { comandi: 'Comandi', opzioni: 'Opzioni', crediti: 'Crediti', classifica: 'Classifica' }[n]; this.quale = $('#foglio').dataset.foglio = n; $('#foglio_sotto').textContent = { comandi: 'Più colpi alla testa, più punti. I punti servono per porte, armi e flebo.', opzioni: '', crediti: 'Persone, armi, stanze e suoni vengono da autori che li hanno condivisi con licenze libere.', classifica: 'Pazienti salvati in un solo turno di Codice rosso.' }[n]; $('#foglio_sotto').hidden = n === 'opzioni'; t.innerHTML = '';
    if (n === 'comandi') t.innerHTML = `<div class="testo"><dl>${(dita ? [['Pollice sinistro', 'cammina; spinto a fondo in avanti, corri'], ['Pollice destro', 'guarda; anche tenendo premuto il fuoco'], ['Cartello al centro', 'tienilo premuto per porte, assi, armi e flebo'], ['Colpi in basso', 'tocca per cambiare arma'], ['Pallottola, mirino', 'spara, prendi la mira']] : [['W A S D', 'cammina'], ['Mouse', 'guarda; sinistro spara, destro prende la mira'], ['Maiusc', 'corri'], ['F', 'usa: porte, assi, armi, flebo'], ['R', 'ricarica'], ['1, 2, rotella', 'cambia arma'], ['V', 'bisturi'], ['Spazio, C', 'salta, accucciati'], ['T', 'torcia'], ['X', 'fai roteare la pistola'], ['P', 'pausa']]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p>Riaccendi la corrente dal generatore: senza, distributore, flebo e sala operatoria restano spenti.</p></div>`;
    if (n === 'opzioni') this.opzioniIn(t); if (n === 'classifica') disegnaClassifica(t, this.classifica, this.opzioni.nome, v => this.chiama(v, true));
    if (n === 'crediti') { t.innerHTML = '<div class="testo">…</div>'; try { const l = await (await fetch('dati/crediti.json')).json(), v = document.createElement('div'); let area, ul; for (const c of l) { if (c.area !== area) { const h = document.createElement('h3'); h.textContent = area = c.area; ul = document.createElement('ul'); v.append(h, ul); } const li = document.createElement('li'); li.textContent = `${c.cosa}. ${c.autore}, ${c.licenza}. ${c.fonte.replace(/^https?:\/\//, '')}`; ul.append(li); } t.firstChild.replaceChildren(v); } catch { t.firstChild.textContent = 'Elenco completo nel file CREDITI.md del progetto.'; } }
    this.mostra('foglio');
  }
  // la classifica c'è (o è cambiata mentre la si guarda)
  conClassifica(c) { this.classifica = c; $('#voce_classifica').hidden = !c; if (c && this.aperto === 'foglio' && this.quale === 'classifica') aggiornaClassifica(c); }
  // il nome con cui mi vedono gli altri; finito = non sto più scrivendo
  chiama(v, finito = false) { const o = this.opzioni, n = nomePulito(v, '') || o.nome; if (n !== o.nome) { o.nome = n; this.salva(); } this.amici.stanza?.chiama(n); if (finito) { this.amici.campo.value = n; this.classifica?.rinomina(n); } return n; }
  opzioniIn(t) {
    const o = this.opzioni, cambia = (k, v) => { o[k] = v; salvaOpzioni(o); this.alCambio(k, v); }, riga = (nome, fine) => { const d = document.createElement('div'); d.className = 'riga opzione'; const l = document.createElement('label'); l.textContent = nome; d.append(l, fine); t.append(d); return l; };
    const barra = (nome, k, min, max, passo) => { const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step: passo, value: o[k], id: 'o_' + k }); i.addEventListener('input', () => cambia(k, +i.value)); riga(nome, i).htmlFor = i.id; };
    const scelte = (nome, k, voci) => { const d = document.createElement('div'); d.className = 'scelte'; for (const [v, s] of voci) { const b = document.createElement('button'); b.textContent = s; b.setAttribute('aria-pressed', o[k] === v); b.addEventListener('click', () => { cambia(k, v); for (const x of d.children) x.setAttribute('aria-pressed', x === b); }); d.append(b); } riga(nome, d); };
    barra('Sensibilità dello sguardo', 'sensibilita', .3, 2.5, .05); barra('Volume', 'volume', 0, 1, .05); barra('Luminosità', 'luminosita', .6, 1.8, .05); barra('Campo visivo', 'campo', 62, 92, 1); scelte('Grafica', 'qualita', [['auto', 'Auto'], ['bassa', 'Bassa'], ['media', 'Media'], ['alta', 'Alta']]); if (this.fps?.()) { const n = document.createElement('p'); n.className = 'nota'; n.textContent = `Adesso: ${this.fps()}`; t.append(n); } scelte('Sguardo invertito', 'inverti', [[false, 'No'], [true, 'Sì']]);
    if (document.documentElement.classList.contains('tocco')) { scelte('Aiuto alla mira', 'aiuto', [[true, 'Sì'], [false, 'No']]); scelte('Sparo automatico', 'sparoAutomatico', [[false, 'No'], [true, 'Sì']]); }
  }
  record() { const r = this.opzioni.record; $('#record').textContent = r ? `Record: ondata ${r.ondata}, ${num(r.punti)} punti` : ''; }
  fine(d, precisione) {
    const o = this.opzioni, meglio = !o.record || d.ondata > o.record.ondata || (d.ondata === o.record.ondata && d.punti > o.record.punti); if (meglio) { o.record = { ondata: d.ondata, punti: d.punti }; salvaOpzioni(o); this.record(); }
    const min = 22 * 60 + d.tempo * .2, ora = `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`; $('#fine h2').textContent = 'Sei morto'; $('#compagni').replaceChildren(); $('#referto').textContent = `Ora del decesso ${ora}. ${meglio ? 'È il tuo turno più lungo.' : `Il tuo record resta l’ondata ${o.record.ondata}.`}`;
    $('#numeri').innerHTML = [[d.ondata, 'ondata raggiunta'], [num(d.punti), 'punti guadagnati'], [d.uccisioni, 'abbattuti'], [d.teste, 'alla testa'], [`${Math.round(precisione * 100)}%`, 'colpi a segno'], [`${Math.floor(d.tempo / 60)}:${String(Math.floor(d.tempo % 60)).padStart(2, '0')}`, 'minuti di turno']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join(''); this.mostra('fine');
  }

  // ---- avvisi del momento ----
  segno({ testa = false, morto = false, parato = false } = {}) { const s = this.el.segno.classList; s.toggle('parato', parato && !morto); s.toggle('testa', testa && !morto); s.toggle('morto', morto); this.tSegno = 0; this.forte = morto ? 1 : testa ? .8 : .6; }
  annuncia(testo, sotto = '') { const [a, b] = this.el.annuncio.children; a.textContent = testo; b.textContent = sotto; this.tAnnuncio = 0; }
  avvisa(testo) { this.el.avviso.textContent = testo; this.tAvviso = 0; }
  ferito(da) { const d = this.danni.reduce((a, b) => b.t > a.t ? b : a); d.t = 0; d.da = da; }
  // i premi dello stesso colpo si sommano; quelli dopo si mettono in fila sopra, poi volano nel contatore
  guadagno(delta) {
    if (!delta) return; const ora = performance.now(), scrivi = (s, v) => { s.v = v; s.textContent = (v > 0 ? '+' : '−') + num(Math.abs(v)); s.style.color = v > 0 ? 'var(--ambra)' : 'var(--sangue)'; }, u = this.premio;
    const vicini = [...this.el.aggiunte.children].filter(x => ora - x.nato < 420).length;
    if (u?.isConnected && (ora - u.nato < 90 || vicini > 3) && Math.sign(u.v) === Math.sign(delta)) return scrivi(u, u.v + delta);
    const s = this.premio = document.createElement('span'); s.nato = ora; scrivi(s, delta); const posto = Math.min(3, vicini); this.el.aggiunte.append(s);
    s.animate([{ transform: `translate(4px, ${-posto * 23}px)`, opacity: 1 }, { transform: `translate(4px, ${-posto * 23}px)`, opacity: 1, offset: .45 }, { transform: 'translate(0, 26px)', opacity: 0 }], { duration: 680, easing: 'cubic-bezier(.5,0,.8,.5)' }).onfinish = () => { s.remove(); this.tPunti = 0; };
  }

  // ---- a ogni fotogramma ----
  scrivi(k, v, fn) { if (this.prima[k] !== v) { this.prima[k] = v; fn(v); } }
  aggiorna(dt, p, { apri = 8, mirino = 1 } = {}) {
    const e = this.el, g = p.giocatore, a = p.armi.mano, m = p.modo === 'rosso' ? p.io.prossima || NIENTE : p.interazioni.scheda;
    this.scrivi('ondata', p.ondata, v => { e.ondata.lastChild.textContent = v || 1; }); this.scrivi('nome', a.potenziata ? a.dati.nomePotenziata || a.nome : a.nome, v => { e.arma.querySelector('.nome').textContent = v; }); this.scrivi('colpi', a.colpi, v => { e.arma.querySelector('b').textContent = v; }); this.scrivi('riserva', a.riserva, v => { e.arma.querySelector('small').textContent = v; }); this.scrivi('poche', a.colpi <= a.caricatore * .25, v => e.arma.classList.toggle('poche', v));
    this.scrivi('flebo', p.flebo.join(), () => { e.flebo.innerHTML = p.flebo.map(f => `<span style="--liquido:${LIQUIDI[f] || '#57c98c'}" title="${p.config.flebo[f].nome}">${p.config.flebo[f].nome[0]}</span>`).join(''); });
    // i punti corrono verso il valore vero
    if (Math.abs(this.punti - g.punti) > .5) { this.punti += (g.punti - this.punti) * Math.min(1, dt * 11) + Math.sign(g.punti - this.punti) * .4; if (Math.abs(this.punti - g.punti) < 1) this.punti = g.punti; } this.scrivi('punti', num(this.punti), v => { e.punti.textContent = v; }); this.tPunti += dt; e.punti.style.transform = this.tPunti < .2 ? `scale(${1 + .14 * Math.sin(this.tPunti / .2 * Math.PI)})` : '';
    this.scrivi('apri', Math.round(apri * 2) / 2, v => e.mirino.style.setProperty('--apri', v + 'px')); this.scrivi('mirino', Math.round(mirino * 10) / 10, v => { e.mirino.style.opacity = v; });
    this.tSegno += dt; const ts = this.tSegno / (.16 + .16 * this.forte); e.segno.style.opacity = ts < 1 ? 1 - ts * ts : 0; if (ts < 1) e.segno.style.transform = `scale(${1.25 - .35 * Math.min(1, ts * 2.4) + .2 * this.forte})`;
    for (const d of this.danni) { d.t += dt; d.el.style.opacity = d.t < 1.1 ? .9 * (1 - (d.t / 1.1) ** 2) : 0; if (d.t < 1.1) d.el.style.transform = `rotate(${g.yaw - Math.atan2(-(d.da[0] - g.x), -(d.da[1] - g.z))}rad)`; }
    this.tAnnuncio += dt; const n = this.tAnnuncio; e.annuncio.style.opacity = n < .3 ? n / .3 : n < 2.6 ? 1 : Math.max(0, 1 - (n - 2.6) / .8); this.tAvviso += dt; e.avviso.style.opacity = this.tAvviso < 1.3 ? 1 : Math.max(0, 1 - (this.tAvviso - 1.3) / .4);
    const si = !!m.testo && p.stato === 'gioco' && !this.aperto; this.scrivi('invito', si, v => { e.invito.hidden = !v; }); if (si) { this.scrivi('che', m.testo, v => { e.invito.querySelector('.che').textContent = v; }); this.scrivi('costo', m.costo, v => { e.invito.querySelector('.costo').textContent = v ? num(v) : ''; }); this.scrivi('puo', m.puo, v => e.invito.classList.toggle('no', !v)); this.scrivi('piano', m.tipo === 'lascia' || m.tipo === 'cambio', v => e.invito.classList.toggle('piano', v)); this.scrivi('fatto', Math.round((m.progresso || 0) * 50) / 50, v => e.invito.style.setProperty('--fatto', v)); }
    const vita = limita(g.vita / g.vitaMax, 0, 1), rosso = 1 - limita((vita - .25) / .5, 0, 1); this.vita.passo(dt, { bpm: p.stato === 'morto' ? 0 : 62 + 88 * (1 - vita), ampiezza: p.stato === 'morto' ? 0 : .55 + .45 * vita, colore: `rgb(${Math.round(131 + 95 * rosso)},${Math.round(230 - 158 * rosso)},${Math.round(173 - 115 * rosso)})` });
  }
}
