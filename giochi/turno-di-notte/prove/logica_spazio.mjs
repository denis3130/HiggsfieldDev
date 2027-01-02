// Prove dello spazio, con gli arredi veri: nessuno entra nei muri, i proiettili si fermano dove devono, da ogni entrata si arriva a ogni stanza.   node --test prove/logica_spazio.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Spazio, assiDi } from '../src/logica/spazio.js';
import { Campo } from '../src/logica/campo.js';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { caso } from '../src/logica/caso.js';
import { mappa, arredi } from './logica_robot.mjs';

const ZOMBIE = CONFIG.zombie.raggio, GIOCATORE = CONFIG.giocatore.raggio, GIRO = Math.PI * 2;
const spazio = (porte = true) => { const s = new Spazio(mappa, arredi); if (porte) for (const id in s.porte) s.porta(id, true); return s; };
const circa = (v, atteso, scarto, che = '') => assert.ok(Math.abs(v - atteso) <= scarto, `${che} ${v} invece di ${atteso} ± ${scarto}`);
// Quanto spazio c'è attorno a un punto, guardando tutti i solidi uno per uno.
const largo = (s, x, z) => Math.min(...s.solidi.filter(o => o.attivo && o.cammino).map(o => o.distanza(x, z)));
const mezzo = r => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];

test('gli arredi della pianta ci sono tutti, con le loro scatole', () => {
  const s = spazio(), senza = mappa.arredi.filter(a => !a.solidi && !arredi[a.modello]).map(a => a.modello); assert.deepEqual([...new Set(senza)], []);
  const attesi = mappa.arredi.reduce((n, a) => n + (a.solidi ?? arredi[a.modello].solidi).length, 0); assert.equal(s.solidi.filter(o => o.tipo === 'arredo').length, attesi); assert.ok(attesi > 50);
});

test('un arredo girato occupa il posto giusto', () => {
  const vuota = { ...mappa, arredi: [{ id: 'a', modello: 'prova', x: 0, z: 5, giro: 90 }, { id: 'b', modello: 'prova', x: 5, z: 5, giro: 0, solidi: [[-0.2, 0, -0.2, 0.2, 0.5, 0.2]] }, { id: 'c', modello: 'prova', x: -5, z: 5, giro: 0, solidi: [] }] };
  const s = new Spazio(vuota, { prova: { solidi: [[0, 0, -0.5, 2, 1, 0.5]], suono: 'legno' } }), [a, b, ...altri] = s.solidi.filter(o => o.tipo === 'arredo'); assert.equal(altri.length, 0, 'solidi vuoti: non si urta');
  // il davanti (+x locale) a 90 gradi finisce verso -z, come rotation.y in three.js
  assert.equal(a.distanza(0, 3.5), 0); assert.equal(a.distanza(0.45, 4.5), 0); circa(a.distanza(1.5, 5), 1, 1e-9); circa(a.distanza(0, 5.5), 0.5, 1e-9);
  assert.equal(b.y1, 0.5); circa(b.distanza(5.7, 5), 0.5, 1e-9); const r = s.raggio(0, 0.5, 0.2, 0, 0, 1, 20); circa(r.t, 2.8, 1e-9); assert.deepEqual([r.materiale, r.id], ['legno', 'a']); circa(r.n[2], -1, 1e-9);
});

test('camminando a caso e di corsa non si entra mai in un muro o in un mobile', () => {
  const s = spazio(), r = caso('camminate'), e = { x: 0, z: 0, toccato: false }; let urti = 0, peggio = 9;
  for (const raggio of [ZOMBIE, GIOCATORE]) for (const stanza of mappa.stanze) for (let n = 0; n < 6; n++) {
    const q = s.griglia.libera(stanza.x0 + r() * (stanza.x1 - stanza.x0), stanza.z0 + r() * (stanza.z1 - stanza.z0), raggio + 0.02, 3); let { x, z } = q, a = r() * GIRO;
    for (let i = 0; i < 1200; i++) {
      if (r() < 0.03) a = r() * GIRO; const v = 6 / 60; s.muovi(x, z, raggio, Math.sin(a) * v, Math.cos(a) * v, null, e); if (e.toccato) urti++;
      assert.ok(Math.hypot(e.x - x, e.z - z) < 0.35, `salto di ${Math.hypot(e.x - x, e.z - z).toFixed(2)} m in ${x.toFixed(2)}, ${z.toFixed(2)}`); ({ x, z } = e);
      if (i % 5 === 0) { const d = largo(s, x, z) - raggio; if (d < peggio) peggio = d; assert.ok(d > -0.002, `${raggio}: dentro di ${(-d * 1000).toFixed(1)} mm in ${x.toFixed(2)}, ${z.toFixed(2)}`); assert.ok(s.stanza(x, z), `fuori dall'ospedale in ${x.toFixed(2)}, ${z.toFixed(2)}`); }
    }
  }
  assert.ok(urti > 5000, `urti provati: ${urti}`);
});

test('contro i muri si scivola, gli spigoli non trattengono', () => {
  const s = new Spazio({ ...mappa, arredi: [] }), e = {}; let x = -4, z = 0.6; // muro nord dell'atrio, camminando in diagonale
  for (let i = 0; i < 60; i++) { s.muovi(x, z, 0.3, 0.05, -0.05, null, e); ({ x, z } = e); } circa(x, -1, 0.02, 'scivola lungo il muro'); circa(z, 0.4, 0.02);
  const v = mappa.aperture.find(a => a.tipo === 'varco'); // un varco preso un po' di lato: lo spigolo accompagna dentro
  for (const lato of [-1, 1]) { const lungo = v.asse === 'x'; let a = v.l / 2 * lato - 0.2 * lato, b = -1.5; for (let i = 0; i < 120; i++) { const p = lungo ? [v.x + a, v.z + b] : [v.x + b, v.z + a]; s.muovi(...p, 0.3, lungo ? 0 : 0.05, lungo ? 0.05 : 0, null, e); a = lungo ? e.x - v.x : e.z - v.z; b = lungo ? e.z - v.z : e.x - v.x; } assert.ok(b > 1, `bloccato allo spigolo: ${b.toFixed(2)}`); }
});

test('raggi: stessa risposta di un calcolo indipendente, con arredi girati, porte chiuse e assi tolte', () => {
  const s = spazio(false), r = caso('raggi'); for (const id in s.entrate) s.entrate[id].assi = 0;
  const lento = (o, d, max) => { // entrata nella scatola con i punti trasformati, faccia per faccia
    let t = max, id = null; if (d[1] < 0) for (const fuori of [false, true]) { const q = ((fuori ? -0.1 : 0) - o[1]) / d[1]; if (q < t && (o[2] + d[2] * q > 11.13) === fuori) { t = q; id = 'pavimento'; } } // il piazzale sta dieci centimetri più giù
    for (const b of s.solidi) {
      if (!b.attivo || !b.colpi) continue; const g = Math.atan2(b.s, b.c), gira = (x, z) => [x * Math.cos(g) - z * Math.sin(g), x * Math.sin(g) + z * Math.cos(g)];
      const [px, pz] = gira(o[0] - b.x, o[2] - b.z), [vx, vz] = gira(d[0], d[2]), P = [px, o[1], pz], V = [vx, d[1], vz], A = [-b.hx, b.y0, -b.hz], B = [b.hx, b.y1, b.hz];
      for (let k = 0; k < 3; k++) for (const f of [A[k], B[k]]) { const q = (f - P[k]) / V[k]; if (!(q >= 0 && q < t)) continue; const dentro = [0, 1, 2].every(j => j === k || (P[j] + V[j] * q >= A[j] - 1e-9 && P[j] + V[j] * q <= B[j] + 1e-9)); if (dentro) { t = q; id = b.id; } }
    }
    return { t, id };
  };
  let colpiti = 0;
  for (let i = 0; i < 3000; i++) {
    const st = mappa.stanze[Math.floor(r() * mappa.stanze.length)], q = s.griglia.libera(st.x0 + r() * (st.x1 - st.x0), st.z0 + r() * (st.z1 - st.z0), 0.3, 3), a = r() * GIRO, b = (r() - 0.5) * 1.6, o = [q.x, 0.2 + r() * 2, q.z], d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    if (s.solidi.some(k => k.attivo && k.colpi && k.y0 < o[1] && k.y1 > o[1] && k.distanza(q.x, q.z) === 0)) continue; // non si parte da dentro un mobile
    const v = s.raggio(...o, ...d, 40), w = lento(o, d, 40); circa(v?.t ?? 40, w.t, 1e-6, `raggio ${i}`); if (!v) continue; colpiti++;
    circa(Math.hypot(...v.n), 1, 1e-9); assert.ok(v.n[0] * d[0] + v.n[1] * d[1] + v.n[2] * d[2] < 1e-9, 'la normale guarda chi spara'); assert.ok(typeof v.materiale === 'string');
  }
  assert.ok(colpiti > 1500, `raggi andati a segno: ${colpiti}`);
});

test('materiali: muri, pavimenti e soffitti secondo la stanza, porte, vetri', () => {
  const s = new Spazio({ ...mappa, arredi: [] }), da = (stanza, dx, dy, dz, y = 1.4) => { const [x, z] = mezzo(mappa.stanze.find(q => q.id === stanza)); return s.raggio(x, y, z, dx, dy, dz, 60).materiale; };
  assert.equal(da('operatoria', 0, 0, -1), 'piastrella'); assert.equal(da('operatoria', 0, 0, -1, 2.6), 'intonaco', 'sopra le piastrelle'); assert.equal(da('corridoio', 1, 0, 0), 'intonaco');
  assert.equal(da('atrio', 0, -1, 0), 'piastrella'); assert.equal(da('operatoria', 0, -1, 0), 'linoleum'); assert.equal(da('atrio', 0, 1, 0), 'carta', 'pannelli del soffitto'); assert.equal(da('caldaia', 0, 1, 0), 'intonaco');
  const porta = mappa.aperture.find(a => a.id === 'p_caldaia'), p = s.raggio(porta.x, 1.2, porta.z + 2, 0, 0, -1, 9); assert.deepEqual([p.id, p.materiale], ['p_caldaia', 'metallo']);
  const finestra = mappa.aperture.find(a => a.tipo === 'finestra'), verso = finestra.asse === 'x' ? [0, 1] : [1, 0], dentro = s.stanza(finestra.x + verso[0], finestra.z + verso[1]) ? 1 : -1;
  assert.equal(s.raggio(finestra.x + verso[0] * dentro, finestra.d + finestra.h / 2, finestra.z + verso[1] * dentro, -verso[0] * dentro, 0, -verso[1] * dentro, 9).materiale, 'vetro');
});

test('assi: fermano (in parte) i colpi dove sono inchiodate, e non dove manca il legno', () => {
  const s = spazio(), e = s.entrate.e_atrio_o, a = mappa.aperture.find(q => q.id === e.id), x = e.x + e.fx * 1.2, z = e.z + e.fz * 1.2, tira = y => s.raggio(x, y, z, -e.fx, 0, -e.fz, 9);
  assert.deepEqual(e.tavole, assiDi(a)); assert.equal(e.tavole.length, 6); for (const t of e.tavole) { const r = tira(t.y); assert.deepEqual([r.materiale, r.passa, r.id], ['legno', CONFIG.assi.passa, e.id]); circa(r.t, 1.2 - e.spessore / 2 - CONFIG.assi.spessa / 2, 1e-6); circa(r.n[0] * e.fx + r.n[2] * e.fz, 1, 1e-9); }
  e.assi = 5; assert.notEqual(tira(e.tavole[5].y)?.materiale, 'legno', 'tolta l\'ultima si passa'); assert.equal(tira(e.tavole[4].y).materiale, 'legno'); e.assi = 0;
  assert.equal(tira(e.davanzale - 0.1).materiale, 'intonaco', 'sotto il davanzale c\'è il muro'); assert.equal(tira(e.davanzale + e.h + 0.1).materiale, 'intonaco', 'sopra c\'è l\'architrave');
});

test('stanze: dentro, fuori, sul confine', () => {
  const s = spazio(); for (const q of mappa.stanze) assert.equal(s.stanza(...mezzo(q)), q.id); assert.equal(s.stanza(100, 0), null); assert.equal(s.stanza(mappa.giocatore.x, mappa.giocatore.z), 'atrio');
});

test('porte: chiuse fermano passi, colpi e sguardi; aperte no', () => {
  const s = spazio(false); for (const a of mappa.aperture.filter(q => q.tipo === 'porta')) {
    const [ux, uz] = a.asse === 'x' ? [0, 1] : [1, 0], attraversa = () => { let x = a.x - ux, z = a.z - uz; for (let i = 0; i < 60; i++) { const e = s.muovi(x, z, 0.3, ux * 0.05, uz * 0.05); ({ x, z } = e); } return (x - a.x) * ux + (z - a.z) * uz; };
    const vede = () => s.vede(a.x - ux * 0.5, 1.5, a.z - uz * 0.5, a.x + ux * 0.5, 1.5, a.z + uz * 0.5); assert.ok(attraversa() < -0.3 && !vede(), `${a.id} chiusa`); s.porta(a.id, true); assert.ok(attraversa() > 0.9 && vede(), `${a.id} aperta`);
  }
});

test('da ogni entrata si arriva a ogni stanza, e lungo la strada un corpo ci passa davvero', () => {
  const s = spazio(), e = { x: 0, z: 0 }, p = new Partita({ mappa, arredi, config: configura({}) }), strade = []; let provate = 0;
  for (const st of mappa.stanze) {
    const [mx, mz] = mezzo(st), m = s.griglia.libera(mx, mz, 0.4, 4); assert.equal(s.stanza(m.x, m.z), st.id); s.campo(m.x, m.z, true);
    for (const a of Object.values(p.entrate)) for (const posto of a.posti) {
      assert.ok(largo(s, posto.dx, posto.dz) >= ZOMBIE, `${a.id}: si atterra dentro un mobile`); const L = s.strada.distanza(posto.dx, posto.dz); assert.ok(L < 200, `${a.id} → ${st.id}: nessuna strada`);
      let x = posto.dx, z = posto.dz, t = 0; const v = 2.2 / 60; // un corpo da solo, che segue le indicazioni
      while (Math.hypot(m.x - x, m.z - z) > 0.6 && t < 60 * 60) { const [dx, dz] = s.direzione(x, z); s.muovi(x, z, ZOMBIE, dx * v, dz * v, null, e); ({ x, z } = e); t++; }
      assert.ok(t < 60 * 60, `${a.id} → ${st.id}: fermo in ${x.toFixed(2)}, ${z.toFixed(2)}`); strade.push(t * v / Math.max(1, Math.hypot(m.x - posto.dx, m.z - posto.dz))); provate++;
    }
  }
  assert.ok(provate >= 15 * 8 * 2); assert.ok(strade.reduce((a, b) => a + b) / strade.length < 1.7, 'le strade non fanno giri assurdi');
});

test('nessun rifugio: dove riesce a infilarsi il giocatore arrivano anche loro', () => {
  const s = spazio(), g = s.griglia, lato = 0.06, nx = Math.ceil(g.nx * g.lato / lato), nz = Math.ceil(g.nz * g.lato / lato), punto = c => [g.x0 + (c % nx + 0.5) * lato, g.z0 + (Math.floor(c / nx) + 0.5) * lato];
  const solidi = s.solidi.filter(o => o.attivo && o.cammino), sta = (x, z) => s.stanza(x, z) && !solidi.some(o => Math.abs(o.x - x) < 15 && o.distanza(x, z) < GIOCATORE);
  const partenza = mappa.giocatore, visti = new Uint8Array(nx * nz), coda = [Math.floor((partenza.z - g.z0) / lato) * nx + Math.floor((partenza.x - g.x0) / lato)]; let quanti = 0, soli = 0;
  s.campo(partenza.x, partenza.z, true); visti[coda[0]] = 1;
  while (coda.length) { const c = coda.pop(), [x, z] = punto(c); quanti++; if (s.strada.distanza(x, z) === Infinity) soli++; for (const d of [1, -1, nx, -nx]) if (!visti[c + d]) { visti[c + d] = 1; if (sta(...punto(c + d))) coda.push(c + d); } }
  assert.ok(quanti * lato * lato > 300, `${(quanti * lato * lato).toFixed(0)} m² a disposizione`); assert.equal(soli, 0, `${soli} punti da cui il giocatore non si raggiunge`);
});

test('fuori dalle aperture c\'è posto per nascere e per strappare le assi', () => {
  const p = new Partita({ mappa, arredi }), s = p.spazio;
  for (const e of Object.values(p.entrate)) { assert.ok(e.posti.length >= 2 && e.massimo === 6, e.id); assert.equal(s.stanza(...e.nascita), null); for (const q of e.posti) { assert.ok(largo(s, q.x, q.z) >= ZOMBIE - 0.001, `${e.id}: posto dentro il muro`); assert.equal(s.stanza(q.x, q.z), null); assert.equal(s.stanza(q.dx, q.dz), e.stanza); } }
});

test('fuori: da dove nasce ogni zombie va dritto alle assi, senza impuntarsi su quello che c\'è attorno all\'ospedale', () => {
  const tranquilla = configura({ ondate: { prima: 1e9 } });
  for (const { id, x, z: zz, stanza } of mappa.aperture.filter(a => a.tipo === 'entrata')) for (const seme of [1, 2, 3]) {
    const p = new Partita({ mappa, arredi, seme, config: tranquilla }), q = mezzo(mappa.stanze.find(s => s.id === stanza)); for (const porta in p.porte) p.spazio.porta(porta, true); p.sposta(...q); for (const e in p.entrate) p.entrate[e].attiva = e === id;
    const z = p.branco.nasci(1), dritto = Math.hypot(z.x - x, z.z - zz) / z.passoSuo; assert.equal(z.entrata, id); let t = 0; while (z.stato === 'arriva' && t < 30) { p.aggiorna(CONFIG.passo, null); t += CONFIG.passo; } assert.ok(t < dritto * 1.5 + 1, `${id}: ${t.toFixed(1)} s invece di ${dritto.toFixed(1)}`);
  }
});

test('a tutte le cose da usare ci si arriva e col tasto rispondono', () => {
  const p = new Partita({ mappa, arredi }), s = p.spazio, FERMO = { avanti: 0, lato: 0, pitch: 0 }; for (const id in p.porte) { p.porte[id].aperta = true; p.porte[id].t = 1; } p.raggiungibili(); p.aggiorna(0.05, FERMO); s.campo(mappa.giocatore.x, mappa.giocatore.z, true);
  for (const i of mappa.interazioni) {
    let trovata = false; const a0 = i.giro * Math.PI / 180;
    for (let k = 0; k < 9 && !trovata; k++) for (const r of [0.6, 0.9, 1.2, 1.5]) { // si prova da davanti, a varie distanze
      const a = a0 + (k - 4) * 0.2, x = i.x + Math.sin(a) * r, z = i.z + Math.cos(a) * r; if (largo(s, x, z) < GIOCATORE || s.strada.distanza(x, z) > 200) continue;
      p.sposta(x, z, Math.atan2(-(i.x - x), -(i.z - z))); p.aggiorna(0.12, { ...FERMO, yaw: p.comandi.yaw }); s.campo(mappa.giocatore.x, mappa.giocatore.z, true); if (p.prossima?.id === i.id) { trovata = true; break; }
    }
    assert.ok(trovata, `${i.id} non si riesce a usare`);
  }
});

test('campo di flusso: a pezzi o tutto insieme dà lo stesso risultato; aprendo una porta si accorcia la strada', () => {
  const s = spazio(false), g = s.griglia, a = new Campo(g), b = new Campo(g); a.inizia(0, 5); a.avanza(); b.inizia(0, 5); let n = 0; while (!b.avanza(250)) n++; assert.ok(n > 5, `pezzi: ${n}`); assert.deepEqual(a.dist, b.dist);
  const [x, z] = mezzo(mappa.stanze.find(q => q.id === 'corridoio')); assert.equal(a.distanza(x, z), Infinity); s.porta('p_corridoio', true); a.inizia(0, 5); a.avanza(); assert.ok(a.distanza(x, z) < 25);
  // la distanza vera non è mai più corta della linea d'aria
  for (let c = 0; c < g.n; c += 7) if (a.dist[c] < 1e6) assert.ok(a.dist[c] * g.lato / 10 > Math.hypot(g.cx(c), g.cz(c) - 5) * 0.9 - 0.4);
});

test('sfera (corpi che cadono): in aria niente, dentro il pavimento o un muro viene spinta fuori', () => {
  const s = new Spazio({ ...mappa, arredi: [] }); assert.equal(s.sfera(0, 1, 5, 0.1), null); circa(s.sfera(0, 0.02, 5, 0.1).y, 0.1, 1e-9); const m = s.sfera(-9.95, 1, 3.2, 0.1); assert.ok(m.x > -9.95 + 0.03 && Math.abs(m.z - 3.2) < 0.3);
});
