// La fotografia della partita che chi ospita manda agli amici una quindicina di volte al secondo, e quella più piccola che ogni amico manda a lui.
// Ogni fotografia basta a se stessa: se una si perde, la prossima rimette tutto a posto. Solo i fatti di un istante (spari, colpi, urla) viaggiano numerati e si ripetono finché tutti li hanno sentiti.
import { Penna, Lettore } from './codice.js';
import { CONFIG } from '../logica/config.js';
import { POSTI } from '../logica/rosso.js';
import { DOTI } from '../logica/doti.js';

const lista = (...v) => Object.assign(v, { di: Object.fromEntries(v.map((n, i) => [n, i])) }), ARTI = ['L', 'R'];
export const N = { // nomi e numeri: l'ordine non deve cambiare tra chi ospita e chi entra (è lo stesso gioco, quindi è uguale)
  stati: lista('arriva', 'strappa', 'scavalca', 'insegue', 'attacca', 'barcolla', 'urla'), corpi: lista(...Object.keys(CONFIG.zombie.corpi)), passi: lista('lento', 'medio', 'corsa'), tipi: lista(null, 'guardia', 'infermiera', 'chirurgo', 'primario'),
  armi: lista(...Object.keys(CONFIG.armi), 'coltello', 'barella'), zone: lista('busto', 'testa', 'collo', 'braccio', 'gamba'),
  ossa: lista('Bip01 Spine2', 'Bip01 Spine1', 'Bip01 Spine', 'Bip01 Pelvis', 'Bip01 Head', 'Bip01 Neck', ...ARTI.flatMap(l => ['UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot'].map(o => `Bip01 ${l} ${o}`))),
  fasi: lista('attesa', 'corri', 'spingi', 'carica', 'respiro', 'perso'), furgone: lista('qui', 'carica', 'parte', 'via', 'torna'), posti: lista(...Object.keys(POSTI)), doti: lista(...Object.keys(DOTI)),
  vite: lista('vivo', 'a_terra', 'morto'), mani: lista('pronta', 'cambia', 'ricarica', 'coltello', 'ispeziona'), gesti: lista(null, 'apre', 'cartuccia', 'chiude'), azioni: lista(null, 'rialza', 'sblocca', 'siringa'),
};
const num = (l, n) => l.di[n] ?? 0, NESSUNO = 84, ID = 85 * 85; // gli zombie si chiamano col loro numero, che dopo 7225 ricomincia
export const numero = z => z.id % ID;

// ---- zombie ----
// Chi è (corpo, seme, passo…) non cambia: si ripete solo ogni tanto, e sempre quando è appena nato.
function zombie(w, z, intero, entrate) {
  const s = z.stato, torna = z.torna !== 'insegue';
  w.n(numero(z), 2).si(z.striscia, torna, intero, z.guardato).n(num(N.stati, s)).x(z.x).z(z.z).giro(z.giro).sec(z.tStato).n(Math.ceil(Math.max(0, z.vita) / z.vitaMax * 7224), 2).n(num(N.tipi, z.tipo) * 32 + 1 + entrate.indexOf(z.entrata), 2);
  if (s === 'barcolla') w.q(z.durata, 0, 4.2, 2); else if (s === 'strappa') w.q(z.tAsse, -0.4, 3.8, 2); else if (s === 'scavalca') w.x(z.xa).z(z.za).x(z.xb).z(z.zb);
  if (intero) w.n(z.vitaMax, 3).n(num(N.corpi, z.corpo)).n(z.seme, 5).n(num(N.passi, z.passo)).q(z.passoSuo, 0, 6);
}
function leggiZombie(r) {
  const n = r.n(2), f = r.si(), z = { n, striscia: f(0), torna: f(1) ? 'strappa' : 'insegue', guardato: f(3), stato: N.stati[r.n()] ?? 'insegue', x: r.x(), z: r.z(), giro: r.giro(), tStato: r.sec(), quota: r.n(2) / 7224 }, t = r.n(2); z.tipo = N.tipi[Math.floor(t / 32)] ?? null; z.nEntrata = t % 32 - 1;
  if (z.stato === 'barcolla') z.durata = r.q(0, 4.2, 2); else if (z.stato === 'strappa') z.tAsse = r.q(-0.4, 3.8, 2); else if (z.stato === 'scavalca') { z.xa = r.x(); z.za = r.z(); z.xb = r.x(); z.zb = r.z(); }
  if (f(2)) z.fisso = { vitaMax: r.n(3), corpo: N.corpi[r.n()] ?? N.corpi[0], seme: r.n(5), passo: N.passi[r.n()] ?? 'lento', passoSuo: r.q(0, 6) }; return z;
}

// ---- persone ----
function persona(w, p) {
  const { giocatore: g, comandi: c, armi: a } = p, q = p.prossima, fa = q && q.progresso > 0 ? num(N.azioni, q.tipo) : 0;
  w.n(num(N.vite, p.stato)).x(g.x).z(g.z).q(g.y, 0, 1.6).q(g.altezza, 0.4, 1.8).giro(g.yaw).q(g.pitch, -1.6, 1.6).si(g.corre, g.accucciato, g.aTerra, c.spara, c.mira, c.usa).q(g.mira).n(Math.ceil(g.vita), 2).n(g.vitaMax, 2).sec(Math.max(0, p.tTerra));
  w.n(num(N.armi, a.mano.id) + (a.mano.potenziata ? 10 : 0)).n(num(N.mani, a.stato) * 5 + num(N.gesti, a.fase)).sec(a.tStato).q(a.durata, 0, 8.4).n(fa).q(fa ? q.progresso : 0).n(fa && q.chi != null ? q.chi : NESSUNO).n(p.siringhe).n((p.filo?.ingresso ?? 0) % 85).n(p.aiutato ?? NESSUNO).n(g.uccisioni, 2).n(g.teste, 2).n(p.rialzi ?? 0);
}
function leggiPersona(r) {
  const p = { stato: N.vite[r.n()] ?? 'vivo', x: r.x(), z: r.z(), y: r.q(0, 1.6), altezza: r.q(0.4, 1.8), yaw: r.giro(), pitch: r.q(-1.6, 1.6) }, f = r.si(); Object.assign(p, { corre: f(0), accucciato: f(1), aTerra: f(2), spara: f(3), prende: f(4), usa: f(5), mira: r.q(), vita: r.n(2), vitaMax: r.n(2), tTerra: r.sec() });
  const m = r.n(), s = r.n(); Object.assign(p, { arma: N.armi[m % 10] ?? 'pistola', potenziata: m >= 10, mani: N.mani[Math.floor(s / 5)] ?? 'pronta', gesto: N.gesti[s % 5] ?? null, tMani: r.sec(), durata: r.q(0, 8.4), azione: N.azioni[r.n()] ?? null, progresso: r.q() });
  const chi = r.n(); p.verso = chi === NESSUNO ? null : chi; p.siringhe = r.n(); p.ingresso = r.n(); const a = r.n(); p.aiutato = a === NESSUNO ? null : a; p.uccisioni = r.n(2); p.teste = r.n(2); p.rialzi = r.n(); return p;
}

// ---- missione ----
function missione(w, P) {
  const m = P.missione, b = m.barella, a = m.ambulanza;
  w.n(num(N.fasi, m.fase)).n(m.numero, 2).sec(Math.max(0, m.t)).n(m.salvati, 2).n(m.persi).q(m.cuore, 0, 1, 2).n(m.tempoCuore * 10, 2).n(m.posto ? 1 + num(N.posti, m.posto) : 0).n(num(N.corpi, m.paziente?.corpo)).si(b.attiva, P.corrente, P.stato !== 'gioco', m.perche === 'persi').q(b.s, 0, 72, 2).q(b.v, -3, 4).n(b.dietro?.id ?? NESSUNO).n(b.davanti?.id ?? NESSUNO).n(num(N.furgone, a.fase)).sec(a.t);
  for (const p of P.squadra) { const s = p.tipo === 'remoto' ? m.scelte.get(p) : null; w.n(s ? s.carte.length : 0); if (s) { for (const c of s.carte) w.n(num(N.doti, c)); w.sec(Math.max(0, s.t)); } }
  let porte = 0, i = 0; for (const id in P.porte) { if (P.porte[id].aperta) porte += 2 ** i; i++; } w.n(porte, 3); for (const id in P.entrate) w.n(P.entrate[id].assi);
}
function leggiMissione(r, quanti, P) {
  const m = { fase: N.fasi[r.n()] ?? 'attesa', n: r.n(2), t: r.sec(), salvati: r.n(2), persi: r.n(), cuore: r.q(0, 1, 2), tempoCuore: r.n(2) / 10, posto: N.posti[r.n() - 1] ?? null, corpo: N.corpi[r.n()] }, f = r.si(); Object.assign(m, { attiva: f(0), corrente: f(1), finita: f(2), perche: f(3) ? 'persi' : 'squadra', s: r.q(0, 72, 2), v: r.q(-3, 4) });
  const chi = () => { const n = r.n(); return n === NESSUNO ? null : n; }; m.dietro = chi(); m.davanti = chi(); m.furgone = N.furgone[r.n()] ?? 'qui'; m.tFurgone = r.sec();
  m.scelte = Array.from({ length: quanti }, () => { const n = r.n(); return n ? { carte: Array.from({ length: n }, () => N.doti[r.n()] ?? N.doti[0]), t: r.sec() } : null; });
  const porte = r.n(3); m.porte = Object.keys(P.porte).filter((_, i) => Math.floor(porte / 2 ** i) % 2); m.assi = Object.fromEntries(Object.keys(P.entrate).map(id => [id, r.n()])); return m;
}

// ---- tutta la fotografia ----
// giro: quale partita; t: l'ora di chi ospita; sentiti: fin dove ha ascoltato ogni amico; fatti: { da, testo } quelli ancora da ripetere
export function scatta(P, { giro, t, conta, sentiti, fatti }) {
  const w = new Penna(); w.n(giro).n(t * 250, 4).n(P.squadra.length); for (const n of sentiti) w.n(n % ID, 2); missione(w, P); for (const p of P.squadra) persona(w, p);
  const vivi = P.zombie.filter(z => z.stato !== 'cade' && z.stato !== 'via'), entrate = Object.keys(P.entrate); w.n(vivi.length); for (const z of vivi) zombie(w, z, (z.mandato = (z.mandato ?? 0) + 1) < 16 || z.id % 9 === conta % 9, entrate);
  return w.n(fatti.da % ID, 2).s + fatti.testo;
}
export function sviluppa(s, P) {
  const r = new Lettore(s), f = { giro: r.n(), t: r.n(4) / 250 }, q = r.n(); if (q !== P.squadra.length) throw new Error('squadra diversa'); f.sentiti = Array.from({ length: q }, () => r.n(2)); f.missione = leggiMissione(r, q, P); f.persone = Array.from({ length: q }, () => leggiPersona(r));
  f.zombie = new Map(); for (let n = r.n(); n > 0; n--) { const z = leggiZombie(r); f.zombie.set(z.n, z); } f.da = r.n(2); f.fatti = []; while (!r.finito) f.fatti.push(leggiFatto(r)); return f;
}
export const giroDi = s => new Lettore(s).n(); // di quale partita parla, senza leggere il resto

// ---- i fatti di un istante ----
// Da chi ospita a tutti, e dagli amici a lui. `chi`: il posto in squadra (nessuno: la barella).
const SCRIVI = {
  S: (w, d) => w.n(d.chi).n(num(N.armi, d.arma) + (d.potenziata ? 10 : 0)).giro(Math.atan2(-d.d[0], -d.d[2])).q(Math.asin(Math.max(-1, Math.min(1, d.d[1]))), -1.6, 1.6, 2),
  H: (w, d) => colpo(w, d), K: (w, d) => colpo(w, d),
  F: (w, d) => w.n(d.chi).n(d.danno).x(d.da?.[0] ?? 0).z(d.da?.[1] ?? 0), U: (w, d) => w.x(d.p[0]).z(d.p[2]).q(d.v, 0, 4), P: w => w, D: w => w, V: (w, d) => w.n(num(N.tipi, d.tipo)).n(d.id % ID, 2), L: (w, d) => w.n(d.id % ID, 2),
  C: (w, d) => w.n(d.chi).n(num(N.doti, d.id)), A: (w, d) => w.n(d.chi).n(num(N.armi, d.arma) + (d.potenziata ? 10 : 0)).n(d.dove ?? 0), R: (w, d) => w.n(d.chi).n(num(N.armi, d.arma)),
  // solo dagli amici: il colpo che hanno dato, il tasto premuto, la carta scelta
  h: (w, d) => colpo(w, d).n(d.danno, 2), u: w => w, c: (w, d) => w.n(d.i),
};
function colpo(w, d) { return w.n(d.chi ?? NESSUNO).n(d.id % ID, 2).n(num(N.zone, d.zona)).n(num(N.ossa, d.osso)).n(num(N.armi, d.arma)).giro(Math.atan2(d.d[0], d.d[2])).q(d.d[1], -1, 1).q(d.forza, 0, 8).q(d.p[1], -0.2, 2.4).si(d.parato); }
const arma = r => { const m = r.n(); return { arma: N.armi[m % 10] ?? 'pistola', potenziata: m >= 10 }; };
const LEGGI = {
  S: r => ({ chi: r.n(), ...arma(r), yaw: r.giro(), su: r.q(-1.6, 1.6, 2) }), H: r => leggiColpo(r), K: r => ({ ...leggiColpo(r), morto: true }), F: r => ({ chi: r.n(), danno: r.n(), da: [r.x(), r.z()] }), U: r => ({ x: r.x(), z: r.z(), v: r.q(0, 4) }), P: () => ({}), D: () => ({}), V: r => ({ tipo: N.tipi[r.n()] ?? 'guardia', n: r.n(2) }), L: r => ({ n: r.n(2) }),
  C: r => ({ chi: r.n(), id: N.doti[r.n()] ?? N.doti[0] }), A: r => ({ chi: r.n(), ...arma(r), dove: r.n() }), R: r => ({ chi: r.n(), ...arma(r) }), h: r => ({ ...leggiColpo(r), danno: r.n(2) }), u: () => ({}), c: r => ({ i: r.n() }),
};
function leggiColpo(r) { const chi = r.n(), c = { chi: chi === NESSUNO ? null : chi, n: r.n(2), zona: N.zone[r.n()] ?? 'busto', osso: N.ossa[r.n()] ?? N.ossa[0], arma: N.armi[r.n()] ?? 'pistola' }, g = r.giro(), y = r.q(-1, 1), q = Math.sqrt(Math.max(0, 1 - y * y)); c.d = [Math.sin(g) * q, y, Math.cos(g) * q]; c.forza = r.q(0, 8); c.h = r.q(-0.2, 2.4); c.parato = r.si()(0); return c; }
function leggiFatto(r) { const t = r.s[r.i++], f = LEGGI[t]; if (!f) throw new Error('fatto sconosciuto'); return { t, ...f(r) }; }
export const fatto = (t, d = {}) => t + SCRIVI[t](new Penna(), d).s;

// ---- quello che manda un amico ----
// ingresso: quante volte è entrato al suo posto (così chi ospita butta i messaggi di prima); sentito: l'ultimo fatto ascoltato
export function scriviAmico(P, { giro, ingresso, t, sentito, fatti }) {
  const { giocatore: g, comandi: c, armi: a } = P.io, w = new Penna(); w.n(giro).n(ingresso).n(t * 250, 4).n(sentito % ID, 2);
  w.x(g.x).z(g.z).q(g.y, 0, 1.6).q(g.altezza, 0.4, 1.8).giro(g.yaw).q(g.pitch, -1.6, 1.6, 2).q(g.vx, -8, 8).q(g.vz, -8, 8).q(c.avanti, -1, 1).q(c.lato, -1, 1).si(g.corre, g.accucciato, g.aTerra, c.spara, c.mira, c.usa).q(g.mira);
  w.n(num(N.armi, a.mano.id)).n(num(N.mani, a.stato) * 5 + num(N.gesti, a.fase)).sec(a.tStato).q(a.durata, 0, 8.4).n(a.portate.length); for (const q of a.portate) w.n(num(N.armi, q.id)).n(q.colpi, 2).n(q.riserva, 2);
  return w.n(fatti.da % ID, 2).s + fatti.testo;
}
export function leggiAmico(s) {
  const r = new Lettore(s), d = { giro: r.n(), ingresso: r.n(), t: r.n(4) / 250, sentito: r.n(2), x: r.x(), z: r.z(), y: r.q(0, 1.6), altezza: r.q(0.4, 1.8), yaw: r.giro(), pitch: r.q(-1.6, 1.6, 2), vx: r.q(-8, 8), vz: r.q(-8, 8), avanti: r.q(-1, 1), lato: r.q(-1, 1) }, f = r.si();
  Object.assign(d, { corre: f(0), accucciato: f(1), aTerra: f(2), spara: f(3), prende: f(4), usa: f(5), mira: r.q(), arma: N.armi[r.n()] ?? 'pistola' }); const m = r.n(); d.mani = N.mani[Math.floor(m / 5)] ?? 'pronta'; d.gesto = N.gesti[m % 5] ?? null; d.tMani = r.sec(); d.durata = r.q(0, 8.4);
  d.portate = Array.from({ length: Math.min(6, r.n()) }, () => ({ id: N.armi[r.n()] ?? 'pistola', colpi: r.n(2), riserva: r.n(2) })); d.da = r.n(2); d.fatti = []; while (!r.finito) d.fatti.push(leggiFatto(r)); return d;
}

// Armi e carte di un posto, per chi ci entra a partita iniziata.
export const borsa = p => { const w = new Penna(); w.n(p.armi.portate.length).n(Math.max(0, p.armi.indice)); for (const a of p.armi.portate) w.n(num(N.armi, a.id) + (a.potenziata ? 10 : 0)).n(a.colpi, 2).n(a.riserva, 2); for (const id in p.doti) if (p.doti[id]) w.n(num(N.doti, id)).n(p.doti[id]); return w.s; };
export function apriBorsa(s) { const r = new Lettore(s), n = r.n(), indice = r.n(), armi = Array.from({ length: Math.min(6, n) }, () => ({ ...arma(r), colpi: r.n(2), riserva: r.n(2) })), doti = {}; while (!r.finito) { const id = N.doti[r.n()]; doti[id] = r.n(); } return { armi, indice, doti }; }

// I fatti non ancora ascoltati da tutti, in fila coi loro numeri. Se diventano troppi i più vecchi si perdono.
export class Coda {
  constructor(massimo = 1500) { this.massimo = massimo; this.primo = 1; this.voci = []; this.lungo = 0; }
  get ultimo() { return this.primo + this.voci.length - 1; }
  metti(s) { this.voci.push(s); this.lungo += s.length; while (this.lungo > this.massimo) this.toglie(); }
  toglie() { this.lungo -= this.voci.shift().length; this.primo++; }
  sentiti(fino) { while (this.voci.length && this.primo <= fino) this.toglie(); }
  get pronti() { return { da: this.primo, testo: this.voci.join('') }; }
}
// Da numeri che ricominciano a quelli veri, sapendo più o meno dove si è.
export const intero = (n, vicino) => { const k = Math.round((vicino - n) / ID); return n + k * ID; };
