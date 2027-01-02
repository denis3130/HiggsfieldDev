// node --test prove/classifica.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Canale } from './finta_room.mjs';
import { Archivio } from './finto_db.mjs';
import { Classifica, chiave, leggi } from '../src/rete/classifica.js';

const respira = async () => { for (let i = 0; i < 6; i++) await null; };
function banco() {
  const c = new Canale(), A = new Archivio(), pagine = []; let giorno = 1000;
  const entra = (by, { scrive = true, puo = null, tasca = [], db = {} } = {}) => { const room = c.pagina({ by }), d = A.pagina({ scrive, ...db }), p = { room, d, tasca: [], C: new Classifica({ db: d, room, io: by, puo, tasca, orologio: () => c.t, adesso: () => ++giorno }) }; p.C.al.tasca = l => { p.tasca = structuredClone(l); }; p.C.apri(); pagine.push(p); return p; };
  const avanti = async s => { for (let i = 0; i < s * 20; i++) { c.t += 0.05; for (const p of pagine) { if (!p.via) { p.room.fotogramma(); p.C.passo(); } } await respira(); } }; const esce = p => { p.via = true; p.room.muori(); };
  return { c, A, entra, avanti, esce };
}
const solo = (u, v, a = 10, n = u) => ({ v, a, p: 1, g: [{ n, u }] }), insieme = (gente, v, a, p = gente.length) => ({ v, a, p, g: gente.map(u => ({ n: u, u })) }), nomi = (C, s) => C.lista(s).map(r => `${r.g.map(x => x.n).join('+')}:${r.v}/${r.a}`).join(' ');

test('resta il turno migliore di ognuno e di ogni squadra, in ordine', async () => {
  const b = banco(), io = b.entra('denis'), anna = b.entra('anna'); await b.avanti(1);
  assert.equal(io.C.registra(solo('denis', 5, 60)), 1); await b.avanti(1); assert.equal(anna.C.registra(solo('anna', 7, 40)), 1); await b.avanti(1);
  assert.equal(io.C.registra(solo('denis', 4, 99)), 0, 'peggio di prima'); assert.equal(io.C.registra(solo('denis', 7, 41)), 1, 'a pari salvati contano gli abbattuti'); await b.avanti(1);
  assert.equal(io.C.registra(insieme(['denis', 'anna'], 9, 120, 4)), 1); assert.equal(anna.C.registra(insieme(['anna'], 3, 50, 3)), 1); await b.avanti(2); assert.equal(io.C.registra(insieme(['anna', 'denis'], 8, 300, 4)), 0, 'la stessa squadra, in un altro ordine');
  for (const p of [io, anna]) { assert.equal(nomi(p.C, true), 'denis:7/41 anna:7/40'); assert.equal(nomi(p.C, false), 'denis+anna:9/120 anna:3/50'); assert.equal(p.tasca.length, 0); }
  assert.equal(io.C.lista(true)[0].mia, true); assert.equal(io.C.lista(true)[1].mia, false); assert.equal(b.A.docs.size, 4); assert.ok(![...b.A.docs.keys()].some(k => /denis|anna/.test(k)));
});

test('chi non può scrivere lo mostra, e lo scrive il primo che può: anche giorni dopo', async () => {
  const b = banco(), ospite = b.entra('marco', { scrive: false }); await b.avanti(1); assert.equal(ospite.C.registra(solo('marco', 6, 70)), 1); await b.avanti(2); assert.equal(ospite.C.puo, false); assert.equal(b.A.docs.size, 0); assert.equal(ospite.tasca.length, 1); assert.equal(nomi(ospite.C, true), 'marco:6/70', 'intanto lui lo vede'); b.esce(ospite);
  const dopo = b.entra('marco', { scrive: false, tasca: ospite.tasca }); await b.avanti(3); const io = b.entra('denis'); await b.avanti(3); assert.equal(nomi(io.C, true), 'marco:6/70'); assert.equal(dopo.tasca.length, 0, 'consegnato'); assert.equal(dopo.room.peers().find(p => p.sameTab).presence.r, undefined, 'e non lo mostra più'); const n = b.A.scritture; await b.avanti(5); assert.equal(b.A.scritture, n, 'nessuna scrittura a vuoto');
});

test('i furbi: turni di altri, numeri impossibili, roba a caso', async () => {
  const b = banco(), io = b.entra('denis'); await b.avanti(1); io.C.registra(solo('denis', 5)); await b.avanti(1); const f = b.c.pagina({ by: 'furbo' }); const prova = async r => { f.presence({ r }); for (let i = 0; i < 40; i++) { f.fotogramma(); await b.avanti(0.05); } };
  await prova([solo('denis', 900, 1, 'scemo')]); await prova([{ v: 1e9, a: 1, p: 1, g: [{ n: 'x', u: 'furbo' }] }]); await prova([null, 3, 'ciao', { g: 7 }, { v: 2, a: 2, p: 1, g: [] }]); await prova('tutto'); await prova([{ v: 3, a: 3, p: 2, g: [{ n: 'a', u: 'b' }, { n: 'c', u: 'd' }, { n: 'e', u: 'furbo' }] }]); assert.equal(nomi(io.C, true), 'denis:5/10'); assert.equal(nomi(io.C, false), '');
  await prova([solo('furbo', 2, 2, '<b>Un nome lunghissimo\u0000</b>')]); assert.equal(io.C.lista(true)[1].g[0].n, 'bUn nome lungh'); assert.equal(leggi({ v: 2.5, a: 1, p: 1, g: [{ n: 'a', u: 'b' }] }), null);
});

test('chi cambia nome lo cambia anche in classifica', async () => {
  const b = banco(), io = b.entra('denis'), anna = b.entra('anna', { scrive: false }); await b.avanti(1); io.C.registra(insieme(['denis', 'anna'], 9, 120)); io.C.registra(solo('denis', 4)); await b.avanti(2); io.C.rinomina('Den'); anna.C.rinomina('Annina'); await b.avanti(3); assert.equal(nomi(anna.C, false), 'Den+Annina:9/120'); assert.equal(nomi(anna.C, true), 'Den:4/10'); const n = b.A.scritture; await b.avanti(3); assert.equal(b.A.scritture, n);
});

test('archivio muto, lento o chiuso: si gioca lo stesso e il risultato resta in tasca', async () => {
  const b = banco(), zitto = b.entra('a', { db: { muto: true } }), rotto = b.entra('b', { db: { rotto: 'unavailable' } }); await b.avanti(1); assert.equal(zitto.C.registra(solo('a', 3)), 1); assert.equal(rotto.C.registra(solo('b', 4)), 1); await b.avanti(3); assert.equal(zitto.C.pronta, false); assert.equal(zitto.tasca.length, 1); assert.equal(rotto.tasca.length, 1); assert.notEqual(rotto.C.puo, false, 'un guasto non è un divieto'); rotto.d.rotto = null; await b.avanti(21); assert.equal(rotto.tasca.length, 0); rotto.d.chiudi(); assert.equal(rotto.C.rotta, true); rotto.C.registra(solo('b', 8)); await b.avanti(1); assert.equal(rotto.tasca.length, 1);
});

test('l’archivio tiene i quaranta migliori per parte', async () => {
  const b = banco(), io = b.entra('denis'); await b.avanti(1); for (let i = 0; i < 50; i++) { const r = { ...solo(`u${i}`, i + 1), q: 1 }; b.A.docs.set(`turni/${chiave(r)}`, r); } b.A.avvisa(); await b.avanti(1); io.C.registra(solo('denis', 60)); await b.avanti(12); assert.equal(b.A.docs.size, 40); assert.equal(io.C.lista(true)[0].v, 60); assert.equal(io.C.lista(true).at(-1).v, 12);
});
