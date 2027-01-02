// Prove della rete: chi ospita, chi entra, e la stanza tra i due con ritardi e messaggi persi.
//   node --test prove/rete_regole.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Banco, configura, CONFIG } from './rete_banco.mjs';
import { scatta, sviluppa, intero, Coda } from '../src/rete/foto.js';
import { Linea } from '../src/rete/linea.js';
import { vivo } from '../src/logica/zombie.js';

const QUIETE = configura({ rosso: { orda: { quanti: () => 0 } } }), F = { avanti: 0, lato: 0, pitch: 0 }, BUONA = { ritardo: 0.05, trema: 0.03, perde: 0 }, BRUTTA = { ritardo: 0.16, trema: 0.22, perde: 0.12 };
const q = (l, k) => { l = [...l].sort((a, b) => a - b); return l.length ? l[Math.floor((l.length - 1) * k)] : 0; }, conta = (l, n) => l.filter(e => e[1] === n).length, vivi = P => P.zombie.filter(vivo);
// Chi gioca con comandi a mano: a.fa = {…} per l'amico, b.faccio = {…} per chi ospita.
function aMano(k = {}) { const b = new Banco({ guida: false, config: QUIETE, ...k }); b.comandi = P => ({ ...F, yaw: P.comandi.yaw, ...b.faccio }); const vecchia = b.invita.bind(b); b.invita = (...x) => { const a = vecchia(...x); if (a) a.comandi = S => ({ ...F, yaw: S.comandi.yaw, ...a.fa }); return a; }; for (const a of b.amici) a.comandi = S => ({ ...F, yaw: S.comandi.yaw, ...a.fa }); return b; }
const sbarra = (b, P, posto = 'dietro') => { const d = b.k[posto] + (posto === 'dietro' ? -0.1 : 0.1); return [b.x + Math.sin(b.giro) * d, b.z + Math.cos(b.giro) * d, posto === 'dietro' ? Math.atan2(-Math.sin(b.giro), -Math.cos(b.giro)) : Math.atan2(Math.sin(b.giro), Math.cos(b.giro))]; };
function mettiti(P, x, z, yaw) { P.comandi.yaw = yaw; P.io.metti(x, z); }
function zombie(b, x, z, piu = {}) { const P = b.P, n = P.branco.nasci(1, {}); P.branco.liberaPosto(n); Object.assign(n, { stato: 'insegue', torna: 'insegue', x, z, y: 0, entrata: null, posto: -1 }, piu); for (const p of [n.prima, n.vero]) Object.assign(p, { x, y: 0, z }); return n; }

test('numeri che ricominciano, coda dei fatti, orologio', () => {
  assert.equal(intero(5, 7230), 7230); assert.equal(intero(7220, 7230), 7220); assert.equal(intero(0, 1), 0); const c = new Coda(10); for (let i = 0; i < 6; i++) c.metti('abc'); assert.equal(c.primo, 4); assert.equal(c.ultimo, 6); c.sentiti(5); assert.deepEqual(c.pronti, { da: 6, testo: 'abc' });
  const l = new Linea(); let ora = 50; for (let i = 0; i < 90; i++) { l.arriva(i / 15, i, ora + i / 15 + (i % 7 === 3 ? 0.06 : 0)); } assert.ok(l.ritardo > 0.1 && l.ritardo < 0.2, `${l.ritardo}`); assert.equal(l.arriva(2, 0, 60), false); let t = null; for (let i = 0; i < 60; i++) { const n = l.scorre(ora + 89 / 15 + i / 60, 1 / 60); if (t !== null) assert.ok(n > t && n - t < 0.03); t = n; }
});

test('la fotografia si rilegge uguale', () => {
  const b = new Banco({ squadra: 4, amici: 2, seme: 3 }); b.avanti(45); const P = b.P, M = P.missione, f = sviluppa(scatta(P, { giro: 3, t: 45.2, conta: 0, sentiti: [0, 12, 7300, 0], fatti: { da: 9, testo: '' } }), P); assert.equal(f.giro, 3); assert.ok(Math.abs(f.t - 45.2) < 0.005); assert.deepEqual(f.sentiti, [0, 12, 75, 0]); assert.equal(f.da, 9);
  assert.equal(f.missione.fase, M.fase); assert.equal(f.missione.n, M.numero); assert.ok(Math.abs(f.missione.s - M.barella.s) < 0.01 && Math.abs(f.missione.cuore - M.cuore) < 0.001); assert.deepEqual(f.missione.porte, Object.keys(P.porte).filter(id => P.porte[id].aperta)); for (const id in P.entrate) assert.equal(f.missione.assi[id], P.entrate[id].assi);
  P.squadra.forEach((p, i) => { const r = f.persone[i], g = p.giocatore; assert.ok(Math.hypot(r.x - g.x, r.z - g.z) < 0.01 && Math.abs(Math.sin(r.yaw - g.yaw)) < 0.001 && r.stato === p.stato && r.vita === Math.ceil(g.vita) && r.arma === p.armi.mano.id && r.uccisioni === g.uccisioni); });
  assert.equal(f.zombie.size, vivi(P).length); for (const z of vivi(P)) { const r = f.zombie.get(z.id); assert.ok(Math.hypot(r.x - z.x, r.z - z.z) < 0.01 && r.stato === z.stato && Math.abs(r.tStato - Math.min(72, z.tStato)) < 0.011 && r.tipo === z.tipo); if (r.fisso) assert.ok(r.fisso.corpo === z.corpo && r.fisso.seme === z.seme && r.fisso.passo === z.passo); }
});

for (const [nome, rete, metri] of [['buona', BUONA, 0.12], ['brutta', BRUTTA, 0.35]]) test(`rete ${nome}: quello che vede l'amico è quello che è successo un attimo prima`, () => {
  const b = new Banco({ squadra: 3, amici: 1, seme: 4, ...rete }), ez = [], es = [], ec = []; let diverse = 0, tot = 0, mancano = 0;
  b.dice = a => { const v = b.allora(a), S = a.S, M = S.missione; tot++; for (const z of vivi(S)) { const o = v.z.get(z.id); if (o) ez.push(Math.hypot(o.x - z.x, o.z - z.z)); } for (const n of v.z.keys()) if (!S.zombie.some(z => z.id === n)) mancano++; if (v.n === M.numero && v.attiva && M.barella.attiva) es.push(Math.abs(v.s - M.barella.s)); if (v.fase !== M.fase) diverse++; ec.push(Math.hypot(v.g[0].x - S.squadra[0].giocatore.x, v.g[0].z - S.squadra[0].giocatore.z)); };
  b.avanti(75); const [a] = b.amici; assert.ok(!a.errore, String(a.errore?.stack)); assert.ok(tot > 1500 && ez.length > 5000); assert.ok(q(ez, 0.5) < 0.03 && q(ez, 0.98) < metri, `zombie ${q(ez, 0.5)} ${q(ez, 0.98)}`); assert.ok(q(es, 0.99) < metri, `barella ${q(es, 0.99)}`); assert.ok(q(ec, 0.98) < metri, `compagno ${q(ec, 0.98)}`); assert.ok(diverse / tot < 0.02, `fasi ${diverse} su ${tot}`); assert.ok(mancano / ez.length < 0.03, `mancano ${mancano}`);
  const mio = b.P.squadra[a.posto].giocatore, suo = a.S.giocatore; assert.ok(Math.hypot(mio.x - suo.x, mio.z - suo.z) < 1.3, 'chi ospita sa dove sono'); assert.ok(a.S.linea.ritardo < 0.45);
});

test('l\'amico sblocca, spinge, lascia, riprende; la sbarra gli risponde subito', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); b.P.missione.chiama('operatoria_1'); b.avanti(1); const S = a.S, M = S.missione, B = b.P.missione.barella; assert.equal(M.fase, 'corri'); assert.equal(M.posto, 'operatoria_1'); assert.ok(S.porte.p_operatoria?.aperta ?? Object.values(S.porte).some(p => p.aperta));
  mettiti(S, ...sbarra(M.barella, S)); b.avanti(0.7); assert.equal(S.prossima?.tipo, 'sblocca'); a.fa = { usa: true }; b.avanti(1); assert.ok(S.prossima.progresso > 0.4); assert.ok(b.P.squadra[1].prossima?.progresso > 0.3, 'e gli altri lo vedono'); b.avanti(1.5); a.fa = {}; assert.equal(b.P.missione.fase, 'spingi'); assert.ok(B.dietro === b.P.squadra[1]); b.avanti(0.4); assert.equal(M.fase, 'spingi'); assert.ok(S.io.tiene); assert.equal(conta(a.eventi, 'sbloccata'), 1);
  a.fa = { avanti: 1 }; b.avanti(5); assert.ok(B.s > 3, `${B.s}`); assert.ok(Math.abs(B.s - M.barella.s) < 0.7); a.fa = { usa: true }; b.avanti(0.05); assert.ok(S.io.tiene === null, 'si stacca subito'); a.fa = {}; b.avanti(0.6); assert.ok(B.dietro === null); assert.ok(S.io.tiene === null); b.avanti(1.5); assert.ok(S.io.tiene === null);
  a.fa = { usa: true }; b.avanti(0.05); assert.ok(S.io.tiene, 'si attacca subito'); a.fa = {}; b.avanti(1.6); assert.ok(S.io.tiene && B.dietro === b.P.squadra[1]); a.fa = { lato: 1 }; b.avanti(1.2); a.fa = {}; assert.ok(B.dietro === null, 'di lato si molla'); b.avanti(1.6); assert.ok(S.io.tiene === null);
});

test('in due alla barella: uno da una parte e uno dall\'altra, e più svelti', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); const M = b.P.missione, B = M.barella; M.chiama('radiologia_1'); mettiti(b.P, ...sbarra(B, b.P)); b.avanti(0.5); b.faccio = { usa: true }; b.avanti(2.2); b.faccio = {}; assert.ok(B.dietro === b.P.io); b.avanti(0.5); assert.ok(a.S.missione.barella.dietro === a.S.squadra[0]);
  mettiti(a.S, ...sbarra(a.S.missione.barella, a.S, 'davanti')); b.avanti(0.6); assert.equal(a.S.prossima?.id, 'davanti'); a.fa = { usa: true }; b.avanti(0.1); a.fa = { avanti: 1 }; b.faccio = { avanti: 1 }; b.avanti(1.5); assert.ok(B.davanti === b.P.squadra[1]); const s = B.s; b.avanti(2); assert.ok(B.s - s > 2.2, `${B.s - s}`); assert.ok(a.S.squadra[0].tiene && a.S.io.tiene);
});

test('i colpi dell\'amico: lo zombie cade subito da lui, poi da tutti; le uccisioni sono sue', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); const z = zombie(b, 2.4, 15.5, { vita: 120, vitaMax: 120, stato: 'barcolla', durata: 4, tStato: 0 }); mettiti(b.P, -3, 13, 0); mettiti(a.S, 0, 15.5, -Math.PI / 2); b.avanti(0.6); const S = a.S, c = S.zombie[0]; assert.ok(c && c.id === z.id); a.fa = { yaw: Math.atan2(-(c.x - S.giocatore.x), -(c.z - S.giocatore.z)), pitch: -0.05 };
  let colpi = 0; for (let i = 0; i < 12 && vivo(c); i++) { a.fa = { ...a.fa, spara: true }; b.avanti(0.07); a.fa = { ...a.fa, spara: false }; b.avanti(0.13); colpi++; } assert.ok(!vivo(c), `dopo ${colpi} colpi`); const t = b.t; b.avanti(0.5); assert.ok(!vivo(z)); assert.equal(b.P.squadra[1].giocatore.uccisioni, 1); assert.equal(S.giocatore.uccisioni, 1); assert.equal(conta(a.eventi, 'zombie_morto'), 1); assert.equal(conta(b.detti, 'zombie_morto'), 1);
  const morto = a.eventi.find(e => e[1] === 'zombie_morto')[0], vero = b.detti.find(e => e[1] === 'zombie_morto')[0]; assert.ok(vero - morto > 0.03 && vero - morto < 0.35, `da lui ${vero - morto} s prima`); assert.ok(b.detti.filter(e => e[1] === 'sparo' && e[2].chi === 1).length >= colpi - 1, 'gli altri sentono i suoi spari'); assert.ok(t);
});

test('a terra e in piedi: l\'amico cade, chi ospita lo rialza, e viceversa', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); const { P } = b, io = P.squadra[1]; mettiti(P, 0, 13, 0); mettiti(a.S, 0, 14.5, 0); b.avanti(0.5); io.ferisci(500, [1, 14.5]); b.avanti(0.35); assert.equal(a.S.io.stato, 'a_terra'); assert.equal(conta(a.eventi, 'ferito'), 1); assert.equal(conta(a.eventi, 'a_terra'), 1);
  mettiti(P, 0, 13.6, Math.PI); b.avanti(0.2); assert.equal(P.prossima?.tipo, 'rialza'); b.faccio = { usa: true }; b.avanti(1); assert.ok(a.S.squadra[0].prossima?.tipo === 'rialza' && a.S.squadra[0].prossima.chi === 1, 'vede chi lo aiuta'); b.avanti(3); b.faccio = {}; assert.equal(io.stato, 'vivo'); assert.equal(a.S.io.stato, 'vivo'); assert.equal(a.eventi.find(e => e[1] === 'rialzato')[2].da, 0); assert.equal(P.io.rialzi, 1);
  P.io.ferisci(500, [1, 13]); b.avanti(0.4); assert.equal(a.S.squadra[0].stato, 'a_terra'); mettiti(a.S, 0, 14.4, 0); b.avanti(0.3); assert.equal(a.S.prossima?.tipo, 'rialza'); a.fa = { usa: true }; b.avanti(4.2); a.fa = {}; assert.equal(P.io.stato, 'vivo'); assert.equal(a.S.squadra[0].stato, 'vivo'); assert.equal(io.rialzi, 1);
});

test('carte e armi: l\'amico sceglie la sua, l\'arma gli arriva in mano, i colpi li conta lui', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); const { P } = b, M = P.missione; M.chiama('ambulatorio_1'); M.sblocca(P.io); M.barella.s = M.barella.lungo - 0.3; b.faccio = { avanti: 1 }; b.avanti(2); b.faccio = {}; assert.equal(M.fase, 'carica'); assert.equal(a.S.missione.fase, 'carica'); const s = a.S.missione.scelte.get(a.S.io); assert.ok(s?.carte.length === 3); assert.equal(conta(a.eventi, 'carte'), 1);
  const i = s.carte.findIndex(c => ['pompa', 'mitra', 'fucile'].includes(c)); assert.ok(i >= 0); const arma = s.carte[i]; a.fa = { carta: i }; b.avanti(0.1); a.fa = {}; b.avanti(0.5); assert.ok(a.S.armi.portate.some(q => q.id === arma)); assert.ok(P.squadra[1].armi.portate.some(q => q.id === arma)); assert.equal(conta(a.eventi, 'carta'), 1); assert.equal(conta(a.eventi, 'arma_presa'), 1); assert.ok(!a.S.missione.scelte.has(a.S.io)); assert.ok(!M.scelte.has(P.squadra[1]));
  b.avanti(1); assert.equal(a.S.armi.mano.id, arma); const prima = a.S.armi.mano.colpi; a.fa = { spara: true }; b.avanti(0.3); a.fa = {}; b.avanti(0.4); assert.ok(a.S.armi.mano.colpi < prima); assert.equal(P.squadra[1].armi.mano.id, arma); assert.equal(P.squadra[1].armi.mano.colpi, a.S.armi.mano.colpi);
});

test('si entra a turno iniziato al posto di un collega, con le sue armi; uscendo torna il collega', () => {
  const b = new Banco({ squadra: 3, amici: 0, seme: 6 }); b.avanti(50); const { P, O } = b, prima = P.squadra[1].armi.portate.map(q => q.id), dov = { ...P.squadra[1].giocatore }; assert.ok(P.squadra[1].cervello); const a = b.invita('anna', 'Anna'); assert.equal(a.posto, 1); b.avanti(0.3); assert.ok(P.squadra[1].cervello, 'finché non arriva lo guida il computer'); b.avanti(1.2); assert.ok(a.S, String(a.errore?.stack)); assert.ok(P.squadra[1].cervello === null); assert.equal(P.squadra[1].nome, 'Anna'); assert.equal(P.squadra[1].tipo, 'remoto');
  assert.deepEqual(a.S.armi.portate.map(q => q.id), prima); assert.ok(Math.hypot(a.S.giocatore.x - dov.x, a.S.giocatore.z - dov.z) < 9); assert.equal(a.S.missione.numero, P.missione.numero); assert.equal(a.S.squadra[0].nome, 'Denis'); assert.equal(a.S.squadra[2].tipo, 'collega'); b.avanti(12); assert.ok(Math.hypot(a.S.giocatore.x - P.squadra[1].giocatore.x, a.S.giocatore.z - P.squadra[1].giocatore.z) < 1.3);
  b.va(a); b.avanti(5); assert.ok(P.squadra[1].cervello, 'torna il collega'); assert.equal(P.squadra[1].nome, 'Marta'); assert.deepEqual(b.detti.filter(e => e[1] === 'squadra').map(e => e[2].entra), [true, false]); assert.equal(O.liberi, 1); b.avanti(41); assert.equal(O.liberi, 2); assert.equal(b.invita('carlo', 'Carlo').posto, 1); assert.equal(b.invita('dina', 'Dina').posto, 2); assert.ok(b.invita('ezio', 'Ezio') === null, 'squadra al completo');
});

test('chi perde il collegamento per un po\' ritrova il suo posto', () => {
  const b = new Banco({ squadra: 2, amici: 1, seme: 8 }), [a] = b.amici; b.avanti(20); a.su.perde = a.giu.perde = 1; b.avanti(6); assert.ok(b.P.squadra[1].cervello); assert.ok(a.S.silenzio > 5); a.su.perde = a.giu.perde = 0; b.avanti(1.5); assert.ok(b.P.squadra[1].cervello === null); assert.equal(b.P.squadra[1].tipo, 'remoto'); assert.ok(a.S.silenzio < 0.3); b.avanti(4); const g = b.P.squadra[1].giocatore, m = a.S.giocatore; assert.ok(Math.hypot(g.x - m.x, g.z - m.z) < 1.3, 'di nuovo insieme');
});

test('chi ospita si blocca un secondo ogni tanto: la copia si rimette a posto da sola', () => {
  const s = new Banco({ squadra: 2, amici: 1, seme: 3 }); s.avanti(12); const a = s.amici[0]; let peggio = 0, quanti = 0; for (let i = 0; i < 4; i++) { s.dice = null; s.avanti(2); s.tP += 1; s.avanti(1.6); s.dice = q => { const v = s.allora(q); for (const z of q.S.zombie) { const w = z.stato !== 'cade' && z.stato !== 'via' && v.z.get(z.id); if (w) { quanti++; peggio = Math.max(peggio, Math.hypot(w.x - z.x, w.z - z.z)); } } }; s.avanti(1); } assert.ok(quanti > 200, String(quanti)); assert.ok(peggio < 0.3, peggio.toFixed(2)); assert.equal(a.S.missione.fase, s.P.missione.fase);
});

test('il turno finisce mentre l\'amico ha appena sbloccato e tiene ancora premuto: niente si rompe', () => {
  const b = aMano({ squadra: 2, amici: 1 }), [a] = b.amici; b.avanti(1); b.P.missione.chiama('operatoria_1'); b.avanti(1); const S = a.S; mettiti(S, ...sbarra(S.missione.barella, S)); b.avanti(0.7); a.fa = { usa: true };
  for (let i = 0; i < 80 && !(S.interazioni.finito && S.prossima?.progresso === 1); i++) b.avanti(1 / 30); assert.ok(S.interazioni.finito, 'ha finito di tenere premuto'); b.P.missione.finisce('persi'); S.missione.finisce('persi'); S.stato = 'gioco'; S.prossima = null; // la fine arriva a metà di un passo
  b.avanti(1); assert.equal(S.stato, 'morto'); assert.equal(b.P.stato, 'morto');
});

test('la fine arriva uguale a tutti', () => {
  const b = new Banco({ squadra: 2, amici: 1, seme: 2, profilo: 'principiante' }), [a] = b.amici; for (let i = 0; i < 60 && b.P.stato === 'gioco'; i++) b.avanti(10); assert.equal(b.P.stato, 'morto'); b.avanti(1); assert.equal(a.S.stato, 'morto'); const vera = b.detti.find(e => e[1] === 'fine')[2], sua = a.eventi.find(e => e[1] === 'fine')[2]; assert.equal(sua.salvati, vera.salvati); assert.equal(sua.perche, vera.perche); assert.equal(sua.chiamata, vera.chiamata); assert.deepEqual(sua.squadra.map(p => [p.uccisioni, p.teste]), vera.squadra.map(p => [p.uccisioni, p.teste])); assert.deepEqual(sua.squadra.map(p => p.nome), ['Denis', 'Amico 1']); assert.equal(conta(a.eventi, 'fine'), 1);
  const s = a.eventi.filter(e => e[1] === 'zombie_morto').length, v = b.detti.filter(e => e[1] === 'zombie_morto').length; assert.ok(Math.abs(s - v) <= v * 0.03 + 1, `morti ${s} ${v}`);
});

test('quattro posti, rete brutta, tutti che sparano: il messaggio resta corto', () => {
  const b = new Banco({ squadra: 4, amici: 3, seme: 11, ...BRUTTA, config: configura({ rosso: { orda: { quanti: () => 40 } } }) }); for (let i = 0; i < 8 && b.P.stato === 'gioco'; i++) b.avanti(8); for (const a of b.amici) assert.ok(a.S && !a.errore, String(a.errore?.stack)); const m = Math.max(...b.amici.map(a => a.giu.massimo)), s = Math.max(...b.amici.map(a => a.su.massimo)); assert.ok(m < 3300, `giù ${m}`); assert.ok(s < 1200, `su ${s}`);
});

test('messaggi rovinati o di un\'altra partita: si buttano', () => {
  const b = new Banco({ squadra: 2, amici: 1, seme: 5 }), [a] = b.amici; b.avanti(12); const r = b.r, prima = JSON.stringify(b.P.squadra.map(p => p.nome)), buono = a.S.manda() ?? (b.avanti(0.1), a.S.manda()); for (let i = 0; i < 3000; i++) { const k = Array.from({ length: Math.floor(r() * 90) }, () => String.fromCharCode(32 + Math.floor(r() * 95))).join(''), rotto = typeof buono === 'string' ? buono.slice(0, Math.floor(r() * buono.length)) + k : k; for (const x of [k, rotto, null, 7, {}]) { b.O.riceve(1, x); a.S.riceve(x); } a.S.leggePosta(); b.O.riceve(9, k); }
  b.avanti(5); assert.equal(JSON.stringify(b.P.squadra.map(p => p.nome)), prima); for (const p of [...b.P.squadra, ...a.S.squadra]) for (const k of ['x', 'z', 'vita', 'yaw']) assert.ok(Number.isFinite(p.giocatore[k]), k); assert.equal(b.P.stato, 'gioco'); assert.ok(Math.abs(b.P.squadra[1].giocatore.x) < 17 && Math.abs(b.P.squadra[1].giocatore.z) < 33);
});

test('chi entra in un momento qualsiasi trova la partita com\'è', () => {
  for (const [dopo, seme] of [[1, 1], [6, 2], [14, 3], [21, 4], [24, 5], [27, 6], [33, 7], [58, 8], [95, 9]]) { const b = new Banco({ squadra: 3, amici: 0, seme }); b.avanti(dopo); const a = b.invita('x', 'X'); b.avanti(2.2); assert.ok(a.S, `${dopo} s: ${a.errore?.stack}`); const M = b.P.missione, S = a.S.missione; assert.ok(S.fase === M.fase || M.tFase < 0.5, `${dopo} s: ${S.fase} ${M.fase}`); assert.equal(S.barella.attiva, M.barella.attiva, `${dopo} s`); if (M.barella.attiva) assert.ok(Math.hypot(S.barella.x - M.barella.x, S.barella.z - M.barella.z) < 0.7, `${dopo} s`); assert.deepEqual(Object.values(a.S.porte).map(p => p.aperta), Object.values(b.P.porte).map(p => p.aperta)); b.avanti(8); assert.ok(!a.errore); }
});
