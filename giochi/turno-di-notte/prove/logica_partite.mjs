// Prove con partite intere: il robot gioca da solo, e intanto si controlla che nessuno si incastri, che le ondate finiscano e che il gioco sia difficile il giusto.
//   node --test prove/logica_partite.mjs        (due o tre minuti; stampa la tabella delle partite)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { mappa, arredi, gioca, media, PROFILI } from './logica_robot.mjs';

const PASSO = CONFIG.passo, SEMI = Array.from({ length: 10 }, (_, i) => i + 1);
const SVELTO = { ...PROFILI.normale, liberta: 0, giri: 0 }; // pensa meno: le partite di controllo costano poco
const dentro = z => z.stato === 'insegue' || z.stato === 'attacca' || z.stato === 'barcolla';
const cpu = da => { const c = process.cpuUsage(da); return (c.user + c.system) / 1000; }; // tempo di processore, in millisecondi: non dipende da quanto è occupata la macchina
const riga = (nome, v) => `${nome.padEnd(24)} ${v}`;

// Tutte le porte aperte e tanti zombie già in arrivo, contro un giocatore che non muore.
function mischia(modifiche = {}, seme = 2) {
  const p = new Partita({ mappa, arredi, seme, config: configura(modifiche, configura({ zombie: { attacco: { danno: 0 } }, ondate: { prima: 0.1, quanti: () => 400, ogni: () => 0.05, vita: () => 1e9 } })) });
  for (const id in p.porte) { p.porte[id].aperta = true; p.porte[id].t = 1; } p.raggiungibili(); return p;
}

test('prestazioni: con 24 zombie addosso un aggiornamento costa meno di un millisecondo', t => {
  const p = mischia(), c = { avanti: 1, lato: 0.3, yaw: 0, pitch: 0, corri: true, spara: true }, passo = i => { c.yaw = i * PASSO * 0.7; c.spara = i % 40 < 20; p.armi.mano.riserva = 84; p.aggiorna(PASSO, c); };
  let i = 0; for (; i < 3000; i++) passo(i); assert.equal(p.ondate.vivi, 24); const da = process.cpuUsage(), n = 3600; for (const fine = i + n; i < fine; i++) passo(i);
  const costo = cpu(da) / n; t.diagnostic(riga('24 zombie', `${costo.toFixed(3)} ms per aggiornamento`)); assert.ok(costo < 1, `${costo} ms`); assert.equal(p.ondate.vivi, 24);
});

test('dieci partite di dodici ondate: finiscono tutte, nessuno zombie nei muri, nessuno bloccato', t => {
  t.diagnostic('seme  ondata  minuti  punti   uccisi  teste  a segno  sblocchi  durata delle ondate (s)'); const D = []; let guardati = 0;
  for (const seme of SEMI) {
    let n = 0, massimo = 0;
    const r = gioca({ profilo: SVELTO, seme, ondate: 13, immortale: true, controlla(p) {
      if (n++ % 30) return; massimo = Math.max(massimo, p.ondate.vivi);
      for (const z of p.zombie) {
        if (!dentro(z) || (z.torna && z.torna !== 'insegue')) continue; guardati++;
        for (const s of p.spazio.solidi) if (s.attivo && s.cammino) assert.ok(s.distanza(z.vero.x, z.vero.z) > CONFIG.zombie.raggio - 0.003, `seme ${seme}: zombie ${z.id} dentro ${s.id}`);
        assert.ok(p.spazio.stanza(z.vero.x, z.vero.z), `seme ${seme}: zombie ${z.id} fuori dall'ospedale`);
      }
      const g = p.giocatore; assert.ok(p.spazio.stanza(g.x, g.z), 'il giocatore è uscito dai muri');
    } }); const d = r.durate.slice(0, 12); D.push(d);
    t.diagnostic(`${String(seme).padStart(4)}  ${String(r.ondata).padStart(6)}  ${(r.tempo / 60).toFixed(1).padStart(6)}  ${String(r.punti).padStart(5)}  ${String(r.uccisioni).padStart(6)}  ${(100 * r.teste / r.uccisioni).toFixed(0).padStart(4)}%  ${(100 * r.colpi / r.spari).toFixed(0).padStart(6)}%  ${String(r.sblocchi).padStart(8)}  ${d.map(v => v.toFixed(0)).join(' ')}`);
    assert.ok(r.ondata >= 13, `seme ${seme}: si è fermato all'ondata ${r.ondata}`); assert.ok(massimo <= CONFIG.ondate.vivi, `vivi insieme: ${massimo}`); assert.ok(Math.max(...d) < 400, `seme ${seme}: un'ondata è durata ${Math.max(...d).toFixed(0)} s`); assert.ok(r.sblocchi <= 6, `seme ${seme}: ${r.sblocchi} zombie bloccati`);
  }
  assert.ok(guardati > 50000, `controlli fatti: ${guardati}`); const medie = Array.from({ length: 12 }, (_, i) => media(D.map(d => d[i]))); t.diagnostic(riga('durata media', medie.map(v => v.toFixed(0)).join(' '))); assert.ok(medie[0] < 60 && medie[11] > medie[0], 'le ondate si allungano');
});

test('difficoltà: chi gioca la prima volta arriva tra la quinta e l\'ottava ondata; la prima è facile', t => {
  const R = SEMI.map(seme => { const ferite = []; let n = 0; const r = gioca({ profilo: 'normale', seme, controlla(p, b) { if (!n++) p.eventi.su('ferito', () => { ferite[p.ondata] = (ferite[p.ondata] ?? 0) + 1; }); } }); return { ...r, partita: null, robot: null, a: ferite }; }), O = R.map(r => r.ondata);
  t.diagnostic(riga('giocatore normale', `ondata media ${media(O).toFixed(1)} [${[...O].sort((a, b) => a - b).join(' ')}], ${media(R.map(r => r.tempo / 60)).toFixed(1)} minuti, ${media(R.map(r => r.punti)).toFixed(0)} punti, ${(100 * media(R.map(r => r.teste / r.uccisioni))).toFixed(0)}% alla testa`));
  assert.ok(media(O) >= 5 && media(O) <= 8, `ondata media ${media(O)}`); assert.ok(Math.min(...O) >= 3, 'nessuno muore subito'); assert.ok(media(R.map(r => r.a[1] ?? 0)) < 1, 'alla prima ondata si prendono pochi colpi');
  const prime = media(R.map(r => ((r.a[1] ?? 0) + (r.a[2] ?? 0)) / 2)), dopo = media(R.map(r => ((r.a[r.ondata] ?? 0) + (r.a[r.ondata - 1] ?? 0)) / 2)); assert.ok(dopo > prime * 2, `la tensione sale: ${prime} poi ${dopo} ferite a ondata`);
});

test('chi sta fermo muore presto', () => {
  const p = new Partita({ mappa, arredi, seme: 1 }); while (p.stato === 'gioco' && p.tempo < 180) p.aggiorna(PASSO, null); assert.equal(p.stato, 'morto'); assert.ok(p.tempo > 20 && p.tempo < 120, `${p.tempo} s`);
});

test('telefono: mai più di 12 vivi insieme, e le ondate finiscono lo stesso', () => {
  let massimo = 0; const r = gioca({ profilo: SVELTO, seme: 3, ondate: 10, vivi: 12, immortale: true, controlla(p) { massimo = Math.max(massimo, p.ondate.vivi); } }); assert.equal(massimo, 12); assert.ok(r.ondata >= 10);
});

test('la partita del robot si ripete identica dallo stesso seme', () => {
  const gira = seme => { const log = []; let n = 0; gioca({ profilo: 'normale', seme, ondate: 4, controlla(p) { if (!n++) p.eventi.su('*', (d, nome) => log.push(nome + JSON.stringify(d))); } }); return log; };
  const a = gira(6); assert.ok(a.length > 300, `eventi: ${a.length}`); assert.deepEqual(a, gira(6));
});

test('finestre: chi si prende il posto dalla parte sbagliata non blocca la coda', () => {
  for (let seme = 1; seme <= 8; seme++) {
    const p = mischia({ ondate: { quanti: () => 2 } }, seme), e = p.entrate.e_operatoria; p.sposta(-0.7, -9.6); const [a, b, ...coda] = Array.from({ length: 8 }, () => p.branco.nasci(8)); p.ondate.daNascere = 0;
    for (const z of p.zombie) { p.branco.liberaPosto(z); z.entrata = e.id; }
    [a, b].forEach((z, i) => { const suo = e.posti[1 - i], altro = e.posti[i]; z.posto = 1 - i; suo.chi = z.id; for (const v of [z, z.prima, z.vero]) Object.assign(v, { x: altro.x - e.fx * 0.05, z: altro.z - e.fz * 0.05 }); }); // ognuno davanti al posto dell'altro
    coda.forEach((z, i) => { for (const v of [z, z.prima, z.vero]) Object.assign(v, { x: e.x - e.fx * (2 + i * 0.15) + e.ux * (i % 3 - 1) * 0.6, z: e.z - e.fz * (2 + i * 0.15) + e.uz * (i % 3 - 1) * 0.6 }); });
    let t = 0; while (p.zombie.some(z => z.entrata === e.id && !dentro(z)) && t < 60) { p.aggiorna(PASSO, null); t += PASSO; } assert.ok(t < 30, `seme ${seme}: dopo ${t.toFixed(0)} s ce n'è ancora fuori`);
    assert.ok(p.branco.ricollocati <= 2, `seme ${seme}: ${p.branco.ricollocati} sono andati a un'altra apertura`); // devono entrare da lì
  }
});

test('folla: circonda chi sta fermo in mezzo alla sala, senza ammucchiarsi', t => {
  const p = mischia({ ondate: { vicino: 2 } }), g = p.spazio.griglia.libera(0.5, 5.5, 0.9, 3); p.sposta(g.x, g.z); for (let i = 0; i < 60 * 60; i++) p.aggiorna(PASSO, null);
  const angoli = p.zombie.filter(z => dentro(z) && Math.hypot(z.x - g.x, z.z - g.z) < 2.6).map(z => Math.atan2(z.x - g.x, z.z - g.z)).sort((a, b) => a - b), vuoto = Math.max(...angoli.map((a, i) => (i + 1 < angoli.length ? angoli[i + 1] : angoli[0] + Math.PI * 2) - a)) * 180 / Math.PI;
  let vicini = 0; const D = p.zombie.filter(dentro); for (const a of D) for (const b of D) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 0.4) vicini++;
  t.diagnostic(riga('attorno al giocatore', `${angoli.length} zombie, il varco più largo è di ${vuoto.toFixed(0)} gradi, ${vicini} coppie troppo strette`)); assert.ok(angoli.length >= 12 && vuoto < 100); assert.ok(vicini <= 3);
});

test('porte e corridoio: 24 zombie passano da una porta sola senza fare tappo e senza mettersi in fila indiana', t => {
  const p = mischia({ ondate: { quanti: () => 24 } }), caldaia = mappa.stanze.find(s => s.id === 'caldaia'), porta = mappa.aperture.find(a => a.id === 'p_caldaia'); for (const id of ['p_farmacia_s', 'p_farmacia_n']) { p.porte[id].aperta = false; p.porte[id].t = 0; p.spazio.porta(id, false); }
  p.sposta(6, 8.6); for (let i = 0; i < 24; i++) p.branco.nasci(8); let n = 0; const { griglia } = p.spazio;
  for (const z of p.zombie) { const q = griglia.libera(caldaia.x0 + 1.2 + (n % 6) * 1.2, caldaia.z0 + 0.8 + Math.floor(n / 6) * 1.2, 0.3, 2); n++; p.branco.liberaPosto(z); z.stato = 'insegue'; for (const v of [z, z.prima, z.vero]) Object.assign(v, { x: q.x, z: q.z, y: 0 }); }
  const dentroCaldaia = z => p.spazio.stanza(z.vero.x, z.vero.z) === 'caldaia'; assert.equal(p.zombie.filter(dentroCaldaia).length, 24);
  p.ondate.daNascere = 0; let tempo = 0; const lato = []; while (p.zombie.some(dentroCaldaia) && tempo < 90) { p.aggiorna(PASSO, null); tempo += PASSO; for (const z of p.zombie) if (Math.abs(z.vero.z - porta.z) < 0.03) lato.push(z.vero.x - porta.x); }
  const m = media(lato), largo = Math.sqrt(media(lato.map(v => (v - m) ** 2))); t.diagnostic(riga('una porta, 24 zombie', `passati in ${tempo.toFixed(0)} s, sparsi di ±${largo.toFixed(2)} m sulla larghezza di ${porta.l} m`)); assert.ok(tempo < 40, `${tempo} s`); assert.ok(largo > 0.12, `tutti in fila: ±${largo}`);
});

// Un varco largo quanto il giocatore (60 cm) sembra libero ma ci si resta piantati: successo tra la barella e la transenna dell'atrio (5,5 s; adesso meno di uno).
function fermate(pianta = mappa, semi = SEMI.slice(0, 8)) {
  let lunga = 0, dove = ''; for (const seme of semi) { let f = 0, x = 0, z = 0; gioca({ profilo: 'bravo', seme, ondate: 6, minuti: 4, immortale: true, mappa: pianta, controlla(p, r) {
    const g = p.giocatore, vuole = Math.abs(r.c.avanti) + Math.abs(r.c.lato) > .3; f = vuole && Math.hypot(g.x - x, g.z - z) < .002 ? f + PASSO : 0; x = g.x; z = g.z; if (f > lunga) { lunga = f; dove = `seme ${seme}, ${x.toFixed(1)} ${z.toFixed(1)}`; }
  } }); } return { lunga, dove };
}
test('varchi: chi cammina non resta mai piantato contro un mobile', t => {
  const { lunga, dove } = fermate(); t.diagnostic(riga('fermata più lunga', `${lunga.toFixed(1)} s (${dove})`)); assert.ok(lunga < 2.5, `fermo ${lunga.toFixed(1)} s a ${dove}`);
});
