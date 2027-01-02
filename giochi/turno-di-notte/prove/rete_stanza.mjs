// Prove della stanza: trovarsi, entrare, giocare, uscire, ricominciare. Ogni pagina ha la sua ora; il canale è finto ma con i limiti di quello vero.
//   node --test prove/rete_stanza.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Canale } from './finta_room.mjs';
import { CONFIG, Collega, Specchio, ROTAIE } from './rete_banco.mjs';
import { mappa, arredi } from './logica_robot.mjs';
import { Stanza, leggiElenco, ATTESA, GIOCO, FINE } from '../src/rete/stanza.js';

const dado = seme => () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Una pagina del gioco, senza lo schermo: fa quello che fa principale.js.
class Pagina {
  constructor(sala, nome, { by = `u_${nome}`, fps = 30, regge = 24, chiave = null, profilo = 'normale' } = {}) {
    const scarto = sala.r() * 300; Object.assign(this, { sala, nome, fps, profilo, room: sala.canale.pagina({ by }), prossimo: 0, P: null, persi: [], vie: 0, cambi: 0, eventi: [], ferma: false });
    this.S = new Stanza(this.room, { nome, regge, chiave, orologio: () => 50 + scarto + sala.canale.t, caso: sala.r }); this.S.al = { cambio: () => { this.cambi++; }, via: () => { this.vie++; this.comincia(); }, perso: (m, di) => { this.persi.push([m, di]); this.P = null; } };
  }
  comincia() { this.P = this.S.nuova({ mappa, arredi, rotaie: ROTAIE, config: CONFIG, seme: 3 }); this.eventi = []; this.P.eventi.su('*', (d, n) => this.eventi.push([n, d])); this.P.io.cervello = new Collega(this.P.io, this.profilo); return this.P; }
  fotogramma(dt) { this.room.fotogramma(); this.S.passo(); const { P } = this; if (!P) return; this.S.prima(); P.aggiorna(dt, null); this.S.dopo(); if (P.stato === 'morto' && !this.detto) { this.detto = true; this.S.finito(); } if (P.stato === 'gioco') this.detto = false; }
}
class Sala {
  constructor({ seme = 1, ...k } = {}) { this.r = dado(seme); this.canale = new Canale({ ritardo: 0.05, trema: 0.05, perde: 0.01, ...k, caso: this.r }); this.pagine = []; }
  apre(nome, k) { const p = new Pagina(this, nome, k); p.prossimo = this.canale.t; this.pagine.push(p); return p; }
  chiude(p) { p.room.muori(); this.pagine.splice(this.pagine.indexOf(p), 1); }
  async avanti(s) { const c = this.canale, fine = c.t + s; while (c.t < fine - 1e-9) { c.t += 1 / 120; for (const p of this.pagine) if (!p.ferma && c.t >= p.prossimo) { p.prossimo = c.t + 1 / p.fps; p.fotogramma(1 / p.fps); } await null; await null; } }
}
// tutti e due nello stesso punto del turno, a meno dell'attimo che ci mette la notizia
async function pari(s, a, b) { const c = p => `${p.P.missione.numero} ${p.P.missione.fase} ${p.P.missione.barella.attiva}`; for (let i = 0; i < 8 && c(a) !== c(b); i++) await s.avanti(0.1); assert.equal(c(a), c(b)); }
// entra nell'unica squadra aperta, appena la vede
async function entra(s, p) { for (let i = 0; i < 50 && !p.S.squadre.length; i++) await s.avanti(0.1); p.S.entra(p.S.squadre[0].id); for (let i = 0; i < 50 && p.S.posto < 0; i++) await s.avanti(0.1); }
const nomi = p => p.S.elenco.map(q => `${q.n}:${q.t}`);

test('ci si trova: chi crea una squadra si vede, chi entra prende il primo posto, i posti si possono cambiare', async () => {
  const s = new Sala(), a = s.apre('Denis'), b = s.apre('Anna'), c = s.apre('Carlo'); b.S.saluta(); await s.avanti(0.5); assert.deepEqual(a.S.squadre, []); assert.deepEqual(a.S.attorno, ['Anna']); a.S.crea(3); await s.avanti(0.5); assert.deepEqual(b.S.squadre.map(q => [q.di, q.posti, q.liberi, q.fase]), [['Denis', 3, 2, ATTESA]]); assert.deepEqual(nomi(a), ['Denis:o', 'Marta:c', 'Bruno:c']);
  await entra(s, b); await s.avanti(0.8); assert.deepEqual(nomi(a), ['Denis:o', 'Anna:r', 'Bruno:c']); assert.deepEqual(nomi(b), ['Denis:o', 'Anna:r', 'Bruno:c']); assert.equal(b.S.posto, 1); assert.equal(c.S.squadre[0].liberi, 1); a.S.quanti(2); await s.avanti(0.6); assert.deepEqual(nomi(b), ['Denis:o', 'Anna:r']); assert.equal(c.S.squadre[0].liberi, 0);
  c.S.entra(c.S.squadre[0].id); await s.avanti(0.8); assert.equal(c.S.posto, -1, 'al completo'); a.S.quanti(4); await s.avanti(0.8); assert.equal(c.S.posto, 2, 'si libera un posto ed entra'); assert.deepEqual(nomi(a), ['Denis:o', 'Anna:r', 'Carlo:r', 'Elio:c']); a.S.quanti(2); assert.equal(a.S.posti, 3, 'non si caccia nessuno cambiando i posti');
  b.S.esci(); await s.avanti(0.8); assert.deepEqual(nomi(a), ['Denis:o', 'Carlo:r', 'Bruno:c']); assert.equal(c.S.posto, 1); a.S.esci(); await s.avanti(0.8); assert.deepEqual(c.persi, [['sciolta', 'Denis']]); assert.equal(c.S.ruolo, null); assert.deepEqual(b.S.squadre, []); assert.deepEqual(s.canale.rifiuti, []);
});

test('si comincia insieme, qualcuno entra a metà, qualcuno esce, si finisce e si ricomincia', async () => {
  const s = new Sala({ seme: 4 }), a = s.apre('Denis', { fps: 60 }), b = s.apre('Anna'), c = s.apre('Carlo', { regge: 12 }); await s.avanti(0.3); a.S.crea(3); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); a.comincia(); assert.deepEqual(a.P.squadra.map(p => [p.nome, p.armi.portate.length]), [['Tu', 1], ['Anna', 1], ['Bruno', 2]]); await s.avanti(1.5);
  assert.equal(b.vie, 1); assert.ok(b.P instanceof Specchio); assert.equal(a.P.squadra[1].tipo, 'remoto'); assert.deepEqual(a.eventi.filter(e => e[0] === 'squadra').map(e => e[1].nome === e[1].altro), [false]); assert.equal(c.S.squadre[0].fase, GIOCO); assert.equal(c.S.squadre[0].liberi, 1); await s.avanti(25); await pari(s, a, b);
  await entra(s, c); await s.avanti(2); assert.equal(c.vie, 1); assert.equal(c.S.posto, 2); assert.equal(a.P.squadra[2].nome, 'Carlo'); assert.equal(b.P.squadra[2].nome, 'Carlo'); assert.equal(a.P.limite, 12); await s.avanti(8); const g = a.P.squadra[2].giocatore, m = c.P.giocatore; assert.ok(Math.hypot(g.x - m.x, g.z - m.z) < 1.4);
  b.S.esci(); b.P = null; await s.avanti(1); assert.equal(a.P.squadra[1].nome, 'Marta', 'torna il collega'); assert.ok(a.P.squadra[1].cervello); assert.equal(c.P.squadra[1].nome, 'Marta'); assert.equal(c.S.squadre[0].liberi, 1); await entra(s, b); await s.avanti(2); assert.equal(b.S.posto, 1); assert.equal(a.P.squadra[1].nome, 'Anna');
  a.P.missione.finisce('persi'); await s.avanti(1); assert.equal(b.P.stato, 'morto'); assert.equal(c.P.stato, 'morto'); assert.equal(a.S.fase, FINE); const giro = a.S.giro; a.comincia(); await s.avanti(2); assert.equal(a.S.giro, giro + 1); assert.equal(b.vie, 3); assert.equal(c.vie, 2); assert.equal(b.P.stato, 'gioco'); assert.equal(b.P.giro, a.S.giro); assert.deepEqual(a.P.squadra.map(p => p.nome), ['Tu', 'Carlo', 'Anna']); assert.equal(a.S.posti, 3);
  a.P.missione.finisce('persi'); await s.avanti(0.6); a.S.inSala(); a.P = null; await s.avanti(0.6); assert.equal(b.S.fase, ATTESA); assert.deepEqual(nomi(b), ['Denis:o', 'Carlo:r', 'Anna:r']); a.comincia(); await s.avanti(1.5); assert.equal(b.P.stato, 'gioco'); assert.equal(b.vie, 4); assert.deepEqual(s.canale.rifiuti, []); assert.ok(s.canale.massimo < 2600, `${s.canale.massimo}`);
});

test('chi ospita sparisce: gli amici aspettano un poco, poi lo sanno', async () => {
  const s = new Sala({ seme: 5 }), a = s.apre('Denis'), b = s.apre('Anna'); await s.avanti(0.3); a.S.crea(2); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); a.comincia(); await s.avanti(6); a.ferma = true; await s.avanti(8); assert.ok(b.S.attesa > 6, 'tace'); assert.deepEqual(b.persi, []); a.ferma = false; await s.avanti(1.2); assert.ok(b.S.attesa < 0.5); assert.equal(b.P.stato, 'gioco'); await s.avanti(2); assert.equal(a.P.squadra[1].nome, 'Anna');
  s.chiude(a); await s.avanti(10); assert.deepEqual(b.persi, []); await s.avanti(8); assert.deepEqual(b.persi, [['uscito', 'Denis']]); assert.equal(b.S.ruolo, null);
});

test('chi ricarica la pagina o perde la linea ritrova il suo posto', async () => {
  const s = new Sala({ seme: 6 }), a = s.apre('Denis'), b = s.apre('Anna', { chiave: 'annaanna22' }); await s.avanti(0.3); a.S.crea(4); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); const c = s.apre('Carlo'); await s.avanti(0.3); await entra(s, c); await s.avanti(0.5); a.comincia(); await s.avanti(5); assert.equal(c.S.posto, 2);
  s.chiude(b); const b2 = s.apre('Anna', { chiave: 'annaanna22' }); await s.avanti(0.5); await entra(s, b2); await s.avanti(2.5); assert.equal(b2.S.posto, 1); assert.equal(a.P.squadra[1].nome, 'Anna'); assert.equal(a.P.squadra[1].tipo, 'remoto');
  c.room.su = false; await s.avanti(7); assert.ok(a.P.squadra[2].cervello, 'intanto lo guida il computer'); assert.equal(c.S.collegata, false); c.room.su = true; await s.avanti(2); assert.equal(a.P.squadra[2].tipo, 'remoto'); assert.ok(c.S.attesa < 0.5); assert.deepEqual(c.persi, []);
  for (const q of [a, c]) q.room.stanze.get(`sq-${a.S.id}`).rompi(); await s.avanti(4); assert.ok(a.S.canale.viva && c.S.canale.viva); await new Promise(ok => setTimeout(ok, 0)); await s.avanti(1); assert.ok(c.S.attesa < 0.5, `${c.S.attesa}`); assert.equal(a.P.squadra[2].tipo, 'remoto');
});

test('chi sta zitto a lungo perde il posto; se torna lo riprende, o glielo dicono', async () => {
  const s = new Sala({ seme: 7 }), a = s.apre('Denis'), b = s.apre('Anna'); await s.avanti(0.3); a.S.crea(2); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); a.comincia(); await s.avanti(4); b.ferma = true; await s.avanti(44); assert.equal(a.S.ospite.liberi, 1); b.ferma = false; await s.avanti(2); assert.equal(a.P.squadra[1].nome, 'Anna'); assert.equal(b.S.posto, 1); const g = a.P.squadra[1].giocatore, m = b.P.giocatore; assert.ok(Math.hypot(g.x - m.x, g.z - m.z) < 1.4);
  b.ferma = true; await s.avanti(44); const c = s.apre('Carlo'); await s.avanti(0.4); await entra(s, c); await s.avanti(1.5); assert.equal(a.P.squadra[1].nome, 'Carlo'); b.ferma = false; await s.avanti(8); assert.deepEqual(b.persi, [['posto', 'Denis']]); assert.equal(c.P.stato, 'gioco');
});

test('chi fa il furbo: finti capi, chiavi copiate, roba a caso', async () => {
  const s = new Sala({ seme: 8 }), a = s.apre('Denis'), b = s.apre('Anna'), x = s.canale.pagina({ by: 'u_x' }); await s.avanti(0.3); a.S.crea(3); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); a.comincia(); await s.avanti(2); const sx = await x.join(`sq-${a.S.id}`), kb = b.S.chiave; let i = 0; const vivo = async (o, t = 0.6) => { await sx.presence({ v: null, o: null, k: null, n: null, r: null, p: null, c: null, chi: null, f: null, st: null, g: null, ...o }); for (let j = 0; j < t * 30; j++) { x.fotogramma(); await s.avanti(1 / 30); } i++; };
  x.presence({ n: '<img src=x onerror=alert(1)>', sq: { id: '../../x', p: 9e9, l: 'a', f: -3, c: {} } }); await vivo({ v: 1, o: 1, st: 1, g: 1, c: 999, chi: [{ n: 'Finto', t: 'o' }, { n: 'Anna', t: 'r', k: kb }], f: 'aaaaaa' }); await vivo({ v: 1, k: kb, n: 'Ladro', r: 24, p: 'aaaaaaaaaaaaaaaaaaaaaaaaaaa' }); await vivo({ v: 1, k: { a: 1 }, n: 7 }); await vivo({ v: 1, k: '__proto__', n: 'x' }); assert.equal(a.P.squadra[1].nome, 'Anna'); assert.equal(b.P.squadra[0].nome, 'Denis'); assert.equal(a.S.sala.length, 1); assert.equal(b.S.squadre.length, 1, 'le squadre con la sigla rovinata non si vedono');
  await vivo({ v: 1, k: 'xxxxxxxx', n: ' \u202e<b>Lungo lungo lungo nome', r: -5, p: 'zzz' }, 1); assert.equal(a.S.sala.length, 2); assert.ok(!/[<>\u202e]/.test(a.S.sala[1].n) && a.S.sala[1].n.length <= 14); assert.ok(a.P.squadra[2].cervello, 'non dice niente di sensato: lo guida il computer'); await s.avanti(3); assert.equal(a.P.stato, 'gioco'); assert.ok(Number.isFinite(a.P.squadra[2].giocatore.x)); assert.ok(b.S.attesa < 0.5); assert.equal(i, 5);
  for (const l of [null, [], [1], 'x', [{}, {}, {}, {}, {}], { length: 2 }]) assert.equal(leggiElenco(l), null); assert.deepEqual(leggiElenco([null, { n: 5, t: 'q', k: 3, b: {}, d: -4 }]), [{ n: 'Amico', t: 'c', c: undefined, k: undefined, i: 0, b: undefined, d: 0 }, { n: 'Amico', t: 'c', c: undefined, k: undefined, i: 0, b: undefined, d: 0 }]);
});

test('se il canale si chiude per sempre si gioca lo stesso da soli', async () => {
  const s = new Sala({ seme: 9 }), a = s.apre('Denis'), b = s.apre('Anna'); await s.avanti(0.3); a.S.crea(2); await s.avanti(0.3); await entra(s, b); await s.avanti(0.6); a.comincia(); await s.avanti(2); for (const q of [a, b]) for (const v of [q.room, ...q.room.stanze.values()]) { for (const l of [...v.ascolta]) l.errore?.({ code: 'revoked', message: '' }); v.ascolta.clear(); } await s.avanti(0.5); assert.deepEqual(b.persi, [['linea', 'Denis']]); assert.ok(a.S.chiusa && b.S.chiusa); assert.deepEqual(a.S.squadre, []); assert.deepEqual(a.persi, [[null, '']]);
});
