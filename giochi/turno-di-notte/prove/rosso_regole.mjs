// Prove delle regole di «Codice rosso»: squadra, barella, missione, carte, tipi speciali.
//   node --test prove/rosso_regole.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { POSTI, FINE } from '../src/logica/rosso.js';
import { DOTI, offri, prendi } from '../src/logica/doti.js';
import { largo } from '../src/logica/rotaia.js';
import { Sagome } from '../src/logica/sagome.js';
import { mappa, arredi } from './logica_robot.mjs';

const ROTAIE = JSON.parse(readFileSync(new URL('../dati/rotaie.json', import.meta.url))), PASSO = CONFIG.passo, F = { avanti: 0, lato: 0, pitch: 0 };
const umani = n => Array.from({ length: n }, (_, i) => ({ tipo: 'umano', nome: `P${i}` }));
const QUIETE = { rosso: { orda: { quanti: () => 0 } } };   // nessuno zombie da solo

// Una partita con comandi a mano per ognuno: p.vai(secondi, [comandi di ognuno]).
function rosso({ squadra = 1, config = QUIETE, seme = 3, ...altro } = {}) {
  const p = new Partita({ mappa, arredi, rotaie: ROTAIE, modo: 'rosso', seme, squadra: Array.isArray(squadra) ? squadra : umani(squadra), config: configura(config), ...altro }), detti = []; const invia = p.eventi.invia.bind(p.eventi); p.eventi.invia = (n, d = {}) => { detti.push([n, { ...d }]); invia(n, d); };
  p.detti = detti; p.di = n => detti.filter(q => q[0] === n).map(q => q[1]);
  p.vai = (s, com = []) => { for (let t = 0; t < s - 1e-9; t += PASSO) { p.squadra.forEach((q, i) => { if (i) q.ascolta({ ...F, yaw: q.comandi.yaw, ...com[i] }); }); p.aggiorna(PASSO, { ...F, yaw: p.comandi.yaw, ...com[0] }); } return p; };
  p.metti = (i, x, z, yaw = 0) => { const q = p.squadra[i]; q.comandi.yaw = yaw; q.metti(x, z); return p; };
  p.allaSbarra = (i, posto = 'dietro') => { const b = p.missione.barella, d = b.k[posto] + (posto === 'dietro' ? -0.1 : 0.1); return p.metti(i, b.x + Math.sin(b.giro) * d, b.z + Math.cos(b.giro) * d, posto === 'dietro' ? Math.atan2(-Math.sin(b.giro), -Math.cos(b.giro)) : Math.atan2(Math.sin(b.giro), Math.cos(b.giro))); };
  return p;
}
// Porta la missione allo spingi, con la persona 0 alla sbarra.
function spingi(p, posto = null) { p.missione.chiama(posto); p.allaSbarra(0).vai(0.6); p.vai(2.1, [{ usa: true }]); assert.equal(p.missione.fase, 'spingi'); return p; }
function zombie(p, x, z, piu = {}) { const q = p.branco.nasci(1, {}); assert.ok(q, 'nasce'); p.branco.liberaPosto(q); Object.assign(q, { stato: 'insegue', torna: 'insegue', x, z, y: 0, entrata: null, posto: -1, vita: 1e6, vitaMax: 1e6 }, piu); Object.assign(q.prima, { x, z }); Object.assign(q.vero, { x, z }); return q; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('fasi: si aspetta, chiamano, si corre, si sblocca, si spinge, si carica, si respira, richiamano', () => {
  const p = rosso(), m = p.missione; assert.equal(m.fase, 'attesa'); p.vai(3.6); assert.equal(m.fase, 'corri'); assert.equal(m.numero, 1); assert.equal(p.di('chiamata')[0].reparto, 'ambulatorio'); assert.ok(p.porte.p_ambulatorio.aperta && !p.porte.p_degenza.aperta);
  const c0 = m.cuore; p.vai(5); assert.ok(Math.abs((c0 - m.cuore) * m.tempoCuore - 5) < 0.1, 'il cuore scende col tempo');
  p.allaSbarra(0).vai(0.3); assert.equal(p.prossima.tipo, 'sblocca'); p.vai(1, [{ usa: true }]); assert.ok(p.prossima.progresso > 0.4 && p.prossima.progresso < 0.6); p.vai(0.1); assert.equal(p.prossima.progresso, 0); p.vai(2.05, [{ usa: true }]);
  assert.equal(m.fase, 'spingi'); assert.equal(m.barella.dietro, p.io, 'chi sblocca è già alla sbarra'); let t = 0; while (m.fase === 'spingi' && t < 60) { p.vai(0.5, [{ avanti: 1 }]); t += 0.5; }
  assert.equal(m.fase, 'carica'); assert.equal(m.salvati, 1); assert.ok(t > 9 && t < 24, `${t} s`); assert.ok(dist(m.barella, FINE) < 0.05); assert.equal(p.io.tiene, null); assert.equal(p.di('carte')[0].carte.length, 3);
  p.vai(2.8); assert.equal(m.fase, 'respiro'); assert.ok(!m.barella.attiva); p.vai(6.1); assert.equal(m.fase, 'corri'); assert.equal(m.numero, 2); assert.equal(m.reparto, 'farmacia'); assert.equal(m.cuore > 0.98, true);
});

test('la barella non si muove da sola; indietro va piano; in due va più veloce; mollandola si ferma', () => {
  const p = spingi(rosso({ squadra: 2 }), 'operatoria_1'), b = p.missione.barella; p.vai(3); assert.equal(b.s, 0); p.vai(4, [{ avanti: 1 }]); const uno = b.v; assert.ok(b.s > 3 && uno > 0.9, `${b.s} ${uno}`);
  p.vai(12, [{ avanti: 1 }]); p.allaSbarra(1, 'davanti').vai(0.1); assert.equal(p.squadra[1].prossima.id, 'davanti'); p.vai(0.1, [{ avanti: 1 }, { usa: true }]); assert.equal(b.davanti, p.squadra[1]); const s0 = b.s; p.vai(3, [{ avanti: 1 }, { avanti: 1 }]); const due = (b.s - s0) / 3; assert.ok(due > 1.75, `in due ${due}`);
  p.vai(0.1, [{}, {}]); p.vai(0.1, [{ usa: true }, {}]); assert.equal(b.dietro, null); const v = b.v; p.vai(1.2, [{}, {}]); assert.ok(v > 1 && b.v === 0, 'si ferma'); p.vai(2, [{}, { avanti: -1 }]); assert.ok(b.v < -0.3 && b.v > -1.1, `indietro ${b.v}`);
});

test('ogni strada: si spinge dal reparto all\'ambulanza senza passare nei muri, né con la barella né con chi la tiene', () => {
  const corpo = { radice: 0.3 };
  for (const id in POSTI) {
    const p = spingi(rosso({ squadra: 2 }), id), m = p.missione, b = m.barella; p.allaSbarra(1, 'davanti').vai(0.1); p.vai(0.1, [{}, { usa: true }]); assert.equal(b.davanti, p.squadra[1], id); m.cuore = 1; m.tempoCuore = 1e9; let t = 0, min = 9;
    while (m.fase === 'spingi' && t < 90) { p.vai(0.1, [{ avanti: 1 }, { avanti: 1 }]); t += 0.1; for (const q of p.squadra) if (q.tiene) { const g = q.giocatore; min = Math.min(min, largo(p.spazio, g.x, g.z, 1)); } const c = Math.cos(b.giro), n = Math.sin(b.giro); for (const u of [-0.99, 0, 0.99]) for (const w of [-0.36, 0.36]) assert.ok(largo(p.spazio, b.x + n * u + c * w, b.z + c * u - n * w) > 0.004, `${id}: la barella tocca a ${b.s.toFixed(1)}`); }
    assert.equal(m.fase, 'carica', `${id} non arriva: ${b.s.toFixed(1)} di ${b.lungo.toFixed(1)}`); assert.ok(min > corpo.radice - 0.012, `${id}: chi spinge a ${min.toFixed(3)} dal muro`);
  }
});

test('alla sbarra si usa solo la pistola, e mollandola torna l\'arma di prima; ricaricando non si spinge', () => {
  const p = rosso({ config: configura(QUIETE, configura({ giocatore: { armi: ['pistola', 'mitra'] } })) }); p.vai(0.1, [{ arma: 1 }]); p.vai(1); assert.equal(p.armi.mano.id, 'mitra'); spingi(p); p.vai(0.6); assert.equal(p.armi.mano.id, 'pistola'); p.vai(0.1, [{ arma: 1 }]); p.vai(0.8); assert.equal(p.armi.mano.id, 'pistola', 'non si cambia');
  p.vai(1.5, [{ avanti: 1 }]); p.vai(0.3, [{ avanti: 1, spara: true }]); assert.ok(p.di('sparo').length > 0); const v = p.missione.barella.v; p.vai(0.05, [{ avanti: 1, ricarica: true }]); assert.equal(p.armi.stato, 'ricarica'); p.vai(0.8, [{ avanti: 1 }]); assert.ok(p.missione.barella.v < v * 0.5, 'ricarica: la barella rallenta');
  p.vai(1.5); p.vai(0.05, [{ usa: true }]); assert.equal(p.io.tiene, null); p.vai(1); assert.equal(p.armi.mano.id, 'mitra');
});

test('a terra: si striscia e si spara, un compagno rialza in due secondi e mezzo; senza aiuto si muore in trenta secondi', () => {
  const p = rosso({ squadra: 3 }), [a, b, c] = p.squadra; p.missione.chiama(); p.metti(0, 0, 6).metti(1, 0.8, 6.3, Math.PI / 2).metti(2, 5, 8); b.ferisci(500, [0, 0]); assert.equal(b.stato, 'a_terra'); assert.equal(p.stato, 'gioco'); assert.equal(p.di('a_terra')[0].chi, 1);
  p.vai(2, [{}, { avanti: 1, corri: true }]); assert.ok(b.giocatore.altezza > 0.7 && b.giocatore.altezza < 0.85, 'occhi di chi sta seduto'); const v = Math.hypot(b.giocatore.vx, b.giocatore.vz); assert.ok(v > 0.4 && v < 0.7, `striscia ${v}`); p.metti(1, 0.8, 6.3).vai(0.2, [{}, { spara: true }]); assert.ok(p.di('sparo').some(e => e.chi === 1));
  p.metti(0, 0, 6, Math.atan2(-0.8, -0.3)).vai(0.1); assert.equal(p.prossima.tipo, 'rialza'); assert.match(p.prossima.testo, /P1/); p.vai(2.6, [{ usa: true }]); assert.equal(b.stato, 'vivo'); assert.equal(b.giocatore.vita, 50); assert.equal(a.rialzi, 1);
  c.ferisci(500, [0, 0]); p.vai(29.5); assert.equal(c.stato, 'a_terra'); p.vai(1); assert.equal(c.stato, 'morto'); assert.equal(p.stato, 'gioco');
  a.giocatore.tDanno = b.giocatore.tDanno = 9; a.ferisci(500, [0, 0]); b.ferisci(500, [0, 0]); p.vai(0.1); assert.equal(p.stato, 'morto'); assert.equal(p.di('fine')[0].perche, 'squadra');
});

test('da soli c\'è una siringa: la prima caduta ci si rialza, la seconda è finita', () => {
  const p = rosso(), q = p.io; p.missione.chiama(); q.ferisci(500, [0, 0]); p.vai(0.2); assert.equal(p.stato, 'gioco'); assert.equal(p.prossima.tipo, 'siringa'); p.vai(1.6, [{ usa: true }]); assert.equal(q.stato, 'vivo'); assert.equal(q.siringhe, 0); p.vai(1); q.ferisci(500, [0, 0]); p.vai(0.1); assert.equal(p.stato, 'morto');
});

test('due pazienti persi ed è finita; il primo si alza dalla barella come zombie', () => {
  const p = rosso({ squadra: 2 }), m = p.missione; p.metti(0, -8, 3).metti(1, -8, 5); m.chiama(); const corpo = m.paziente.corpo; m.cuore = 0.0001; p.vai(0.1); assert.equal(m.fase, 'perso'); assert.equal(m.persi, 1); assert.equal(p.di('paziente_perso')[0].restano, 1); p.vai(1.6); assert.equal(p.zombie.length, 1); assert.equal(p.zombie[0].corpo, corpo); assert.ok(!m.barella.attiva);
  p.vai(8); assert.equal(m.fase, 'corri'); m.cuore = 0.0001; p.vai(0.1); assert.equal(p.stato, 'gioco'); p.vai(4.2); assert.equal(p.stato, 'morto'); assert.deepEqual([p.di('fine')[0].perche, p.di('fine')[0].salvati], ['persi', 0]);
});

test('salvando un paziente tornano tutti: chi era morto riparte dall\'ambulanza, le armi si riempiono', () => {
  const p = spingi(rosso({ squadra: 3 })), [a, b, c] = p.squadra, m = p.missione; b.ferisci(500, [0, 0]); c.ferisci(500, [0, 0]); c.muori(); a.armi.mano.riserva = 3; m.barella.s = m.barella.lungo; p.vai(0.1, [{ avanti: 1 }]); assert.equal(m.fase, 'carica'); assert.deepEqual(p.squadra.map(q => q.stato), ['vivo', 'vivo', 'vivo']); assert.ok(c.giocatore.z > 11); assert.equal(a.armi.mano.riserva, a.armi.mano.riservaMax);
});

test('zombie: seguono la persona più vicina, lasciano stare i morti, e i golosi vanno dal paziente', () => {
  const p = rosso({ squadra: 2 }); p.missione.chiama(); p.metti(0, -6, 6).metti(1, 6, 6); p.spazio.campoDa(p.arrivi(), true); const z = zombie(p, 3, 7), w = zombie(p, -3, 7); p.vai(0.3); assert.equal(z.preda, p.squadra[1].giocatore); assert.equal(w.preda, p.squadra[0].giocatore);
  p.squadra[1].ferisci(900, [0, 0]); p.squadra[1].muori(); p.vai(0.4); assert.equal(z.preda, p.squadra[0].giocatore); p.vai(1.5); assert.ok(z.x < 2.9, 'torna indietro');
  const q = spingi(rosso()), b = q.missione.barella; q.metti(0, b.x, b.z); b.lasciaTutti(); q.metti(0, 7.8, -2.2); const g = zombie(q, 8.4, -6.3, { vuole: 0.01 }), n = zombie(q, 7.9, -1.2, { vuole: 0.99 }); const c0 = q.missione.cuore; q.vai(0.4); assert.equal(g.preda, g.suBarella); assert.equal(n.preda, q.giocatore); q.metti(0, 3, 9).vai(5); const colpi = q.di('paziente_colpito').length; assert.ok(colpi >= 1, `colpi al paziente: ${colpi}`); assert.ok(c0 - q.missione.cuore > colpi * CONFIG.rosso.cuore.colpo(1) * 0.98);
});

test('barella e zombie: in corsa li travolge e perde velocità, da ferma li tiene fuori; il primario la blocca', () => {
  const p = spingi(rosso(), 'operatoria_1'), b = p.missione.barella; p.missione.tempoCuore = 1e9; while (b.s < 18) p.vai(0.1, [{ avanti: 1 }]); const q = p.missione.barella.rotaia.posa(b.s + 2.4, {}), v = b.v, z = zombie(p, q.x + 0.1, q.z, { passoSuo: 0.1, tPausa: 99 }); p.vai(1.2, [{ avanti: 1 }]); assert.ok(p.di('urto').length >= 1, 'investito'); assert.ok(z.vita < 1e6); assert.ok(v > 1.4);
  for (let i = 0; i < 40; i++) { p.vai(0.05, [{ avanti: 1 }]); const dx = z.x - b.x, dz = z.z - b.z, lx = Math.abs(dx * Math.cos(b.giro) - dz * Math.sin(b.giro)), lz = Math.abs(dx * Math.sin(b.giro) + dz * Math.cos(b.giro)); assert.ok(Math.hypot(Math.max(0, lx - 0.36), Math.max(0, lz - 0.99)) > 0.2, `zombie dentro la barella ${lx.toFixed(2)} ${lz.toFixed(2)}`); }
  p.zombie.length = 0; while (b.s < 24) p.vai(0.1, [{ avanti: 1 }]); const r = b.rotaia.posa(b.s + 1.6, {}), boss = zombie(p, r.x, r.z, { tipo: 'primario', passoSuo: 0.05, tPausa: 99 }); p.vai(1.5, [{ avanti: 1 }]); const s = b.s; p.vai(1, [{ avanti: 1 }]); assert.ok(b.s - s < 0.12, `bloccata: ${b.s - s}`); assert.equal(boss.stato === 'cade', false);
});

test('chi cammina non passa attraverso la barella e non ci resta incastrato', () => {
  const p = spingi(rosso({ squadra: 2 }), 'operatoria_1'), b = p.missione.barella; p.missione.tempoCuore = 1e9; while (b.s < 20) p.vai(0.1, [{ avanti: 1 }]);
  const g = p.squadra[1].giocatore; p.metti(1, b.x + Math.sin(b.giro) * 2.2, b.z + Math.cos(b.giro) * 2.2); let min = 9; for (let i = 0; i < 80; i++) { p.vai(0.05, [{ avanti: 1 }, {}]); min = Math.min(min, b.solido.distanza(g.x, g.z)); } assert.ok(min > 0.2, `dentro la barella: ${min}`); assert.ok(b.s > 23, 'chi sta davanti viene spostato, la barella passa');
});

test('pazienti: solo quelli che ci sono (sul telefono se ne caricano meno), mai lo stesso due volte di fila', () => {
  const p = rosso({ config: { ...QUIETE } }); for (const c of ['paziente2', 'paziente3']) delete p.config.zombie.corpi[c]; const visti = [];
  for (let i = 0; i < 8; i++) { p.missione.chiama(); visti.push(p.missione.paziente.corpo); assert.ok(['m', 'f'].includes(p.missione.paziente.sesso)); } assert.deepEqual([...new Set(visti)].sort(), ['paziente1', 'paziente4']); assert.ok(visti.every((c, i) => !i || c !== visti[i - 1]));
});

test('carte: tre diverse, alla prima c\'è un\'arma, e ognuna fa quello che dice', () => {
  const p = rosso({ squadra: 2 }), m = p.missione, q = p.io; for (let s = 0; s < 60; s++) { const c = offri(p, q, p.caso.missione); assert.equal(new Set(c).size, 3); assert.ok(DOTI[c[0]].arma, 'la prima è un\'arma'); assert.ok(c.filter(id => DOTI[id].arma).length <= 2); }
  const danno = () => q.armi.danno(q.armi.portate[0], 'busto', 3), d0 = danno(); prendi(p, q, 'adrenalina'); assert.ok(Math.abs(danno() / d0 - 1.3) < 1e-9); prendi(p, q, 'adrenalina'); assert.ok(Math.abs(danno() / d0 - 1.6) < 1e-9); prendi(p, q, 'ossigeno'); assert.deepEqual([q.giocatore.vitaMax, q.giocatore.vita], [150, 150]); prendi(p, q, 'caricatori'); assert.equal(q.armi.portate[0].caricatore, 17);
  prendi(p, q, 'potenziata'); assert.equal(q.armi.portate[0].potenziata, true); assert.equal(q.armi.portate[0].nome, 'Ultimo respiro'); prendi(p, q, 'mitra'); p.vai(1); assert.equal(q.armi.mano.id, 'mitra'); prendi(p, q, 'siringa'); assert.equal(q.siringhe, 1); prendi(p, p.squadra[1], 'ruote'); assert.equal(m.doti.ruote, 1); assert.equal(p.squadra[1].effetto('adrenalina'), null, 'ognuno le sue');
  prendi(p, q, 'defibrillatore'); m.chiama(); m.cuore = 0.0001; p.vai(0.1); assert.equal(m.fase, 'corri'); assert.ok(m.cuore > 0.3); assert.equal(p.di('defibrillato').length, 1);
  const w = spingi(rosso()); w.missione.barella.s = w.missione.barella.lungo; w.vai(0.1, [{ avanti: 1 }]); const c = w.di('carte')[0].carte; w.vai(0.1, [{ carta: 1 }]); assert.deepEqual([w.di('carta')[0].id, w.di('carta').length], [c[1], 1]); const y = spingi(rosso({ seme: 5 })); y.missione.barella.s = y.missione.barella.lungo; y.vai(0.1, [{ avanti: 1 }]); y.vai(14.1); assert.equal(y.di('carta').length, 1, 'da sola dopo quattordici secondi');
});

test('guardia: al busto fa quasi niente, in testa sì. Infermiera: urla e gli altri corrono. Chirurgo: fermo se lo guardi', () => {
  const p = rosso(); p.missione.chiama(); p.metti(0, 0, 9, 0); p.spazio.campoDa(p.arrivi(), true); const colpo = zona => ({ zona, osso: 'x', p: [0, 1, 0], d: [0, 0, -1], danno: 100, forza: 1, arma: 'pistola', altri: [] }); const g = zombie(p, 0, 2, { tipo: 'guardia', passoSuo: 0.1 }); p.colpisci(g, colpo('busto')); assert.equal(g.vita, 1e6 - 25); assert.equal(p.di('colpito')[0].parato, true); p.colpisci(g, colpo('testa')); assert.equal(g.vita, 1e6 - 125); p.zombie.length = 0;
  const i = zombie(p, 0, 3, { tipo: 'infermiera', passoSuo: 2, tUrlo: 0 }), l = zombie(p, -3, 2, { passo: 'lento', passoSuo: 1 }); p.vai(0.9); assert.equal(i.stato, 'urla'); assert.equal(p.di('urlo').length, 1); const x0 = l.x, z0 = l.z; p.vai(1.4); assert.ok(l.tFuria > 3); assert.ok(Math.hypot(l.x - x0, l.z - z0) > 2.2, 'corre');
  const q = rosso(); q.missione.chiama(); q.metti(0, 0, 9, 0); q.spazio.campoDa(q.arrivi(), true); const j = zombie(q, 0, 3, { tipo: 'infermiera', passoSuo: 2, tUrlo: 0 }); q.vai(0.3); assert.equal(j.stato, 'urla'); q.colpisci(j, { ...colpo('testa'), danno: 6e5 }); q.vai(1); assert.equal(q.di('urlo').length, 0, 'interrotta');
  const c = rosso(); c.missione.chiama(); c.metti(0, 0, 9, 0); c.spazio.campoDa(c.arrivi(), true); const d = zombie(c, 0.5, 2, { tipo: 'chirurgo', passo: 'corsa', passoSuo: 4.5 }); c.vai(1.5); assert.ok(Math.hypot(d.x - 0.5, d.z - 2) < 0.6, 'guardato: fermo'); c.comandi.yaw = Math.PI; c.vai(1.3); assert.ok(d.z > 5, `di spalle: arriva (${d.z})`); c.comandi.yaw = 0; c.vai(0.2); const zz = d.z; c.vai(0.5); assert.ok(Math.abs(d.z - zz) < 0.1 || d.stato === 'attacca');
});

test('difficoltà: a ogni chiamata più zombie, più veloci; i tipi nuovi arrivano a turno; alla quinta il primario', () => {
  const p = rosso({ config: {} }), m = p.missione; const quanti = n => { m.numero = n; m.fase = 'spingi'; m.tFase = 99; return m.voluti(); }; const v = [1, 2, 3, 4, 6, 8, 10].map(quanti); for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1], v.join()); assert.ok(v[0] >= 3 && v[0] <= 9, v.join()); assert.ok(v.at(-1) <= 24);
  for (const [n, t] of [[2, 'guardia'], [3, 'infermiera'], [4, 'chirurgo'], [5, 'primario']]) { const q = rosso({ config: { zombie: { attacco: { danno: 0 } } }, seme: n + 10 }); q.missione.numero = n - 1; q.missione.chiama(); q.missione.tempoCuore = 1e9; q.metti(0, 0, -5); q.missione.sblocca(null); q.vai(9); assert.ok(q.di('speciale').some(e => e.tipo === t), `alla chiamata ${n} arriva ${t}`); assert.ok(q.zombie.some(z => z.tipo === t)); }
});

test('nessuno compare davanti agli occhi, neanche nel piazzale', () => {
  const p = rosso({ config: { zombie: { attacco: { danno: 0 } } } }), g = p.giocatore; let n = 0; p.missione.chiama(); p.missione.numero = 14; p.missione.tempoCuore = 1e9; p.metti(0, 0, 15, Math.PI);
  p.eventi.su('zombie_nato', ({ id }) => { const z = p.zombie.find(q => q.id === id), [ox, oy, oz] = p.occhio, dx = z.x - ox, dz = z.z - oz, D = Math.hypot(dx, dz), davanti = (-Math.sin(g.yaw) * dx - Math.cos(g.yaw) * dz) / D; n++; assert.ok(D > 5, `troppo vicino ${D}`); assert.ok(davanti < 0.42 || D > 20 || !p.spazio.vede(ox, oy, oz, z.x, 1.1, z.z), `visto comparire a ${D.toFixed(1)} m`); });
  for (let i = 0; i < 60; i++) { p.comandi.yaw = i * 0.35; p.vai(0.5); } assert.ok(n > 8, `nati ${n}`);
});

test('fuori si resta nel piazzale, e si passa solo dalla porta', () => {
  const p = rosso(), g = p.giocatore; p.metti(0, 5, 18, 0).vai(4, [{ lato: 1, corri: true }]); assert.ok(g.x <= 9.31); p.vai(4, [{ avanti: -1 }]); assert.ok(g.z <= 21.01); p.metti(0, 1.2, 13, 0).vai(2, [{ avanti: 1 }]); assert.ok(g.z > 11.2, `vetrata: ${g.z}`); p.metti(0, 0, 13, 0).vai(1.5, [{ avanti: 1 }]); assert.ok(g.z < 9.5, `porta: ${g.z}`);
});

test('ambulanza: dopo il carico parte e ne torna un\'altra; intanto il posto è libero e nessuno ci resta dentro', () => {
  const p = spingi(rosso()), m = p.missione, a = m.ambulanza; m.barella.s = m.barella.lungo; p.vai(0.1, [{ avanti: 1 }]); p.vai(4.7); assert.equal(a.fase, 'parte'); p.vai(4.5); assert.equal(a.fase, 'via'); assert.ok(a.d > 15); p.metti(0, -2.8, 18); p.vai(0.2); assert.ok(Math.abs(p.giocatore.x + 2.8) < 0.1, 'ci si passa'); p.vai(9); assert.equal(a.fase, 'qui'); const s = p.spazio.solidi.find(q => q.id === 'ambulanza_1'); assert.ok(s.distanza(p.giocatore.x, p.giocatore.z) > 0.25, 'spostato fuori'); assert.equal(p.spazio.mobili.length, 1);
});

test('armi appese: gratis, si sbloccano salvando pazienti; i colpi una volta per chiamata', () => {
  const p = rosso(), m = p.missione, i = mappa.interazioni.find(q => q.arma === 'pompa'), f = mappa.interazioni.find(q => q.arma === 'mitra'); m.chiama(); p.metti(0, i.x - 0.9, i.z, -Math.PI / 2).vai(0.1); assert.equal(p.prossima.testo, 'Prendi: Barella 12'); p.vai(0.1, [{ usa: true }]); p.vai(0.8); assert.equal(p.armi.mano.id, 'pompa'); p.armi.mano.riserva = 2; p.vai(0.1); assert.equal(p.prossima.puo, false); m.numero++; p.vai(0.1); p.vai(0.1, [{ usa: true }]); assert.equal(p.armi.mano.riserva, p.armi.mano.riservaMax);
  p.porte.p_corridoio.aperta = true; p.metti(0, f.x + 0.9, f.z, Math.PI / 2).vai(0.1); assert.match(p.prossima.testo, /tra 2 pazienti/); m.salvati = 2; p.vai(0.1); assert.match(p.prossima.testo, /^Prendi/);
});

test('stesso seme, stessa partita', () => {
  const una = () => { const p = rosso({ squadra: 2, config: {}, seme: 77 }); p.vai(4); p.allaSbarra(0); p.vai(2.1, [{ usa: true }]); for (let i = 0; i < 60; i++) p.vai(0.25, [{ avanti: 1, spara: i % 3 === 0, yaw: i * 0.3 }, { avanti: 0.5, yaw: i * 0.2, spara: i % 2 === 0 }]); return JSON.stringify([p.zombie.map(z => [z.id, z.x, z.z, z.vita]), p.squadra.map(q => [q.giocatore.x, q.giocatore.vita]), p.missione.cuore, p.detti.length]); }; assert.equal(una(), una());
});

test('quattro persone, barella e 24 zombie: un passo costa poco', t => {
  const p = rosso({ squadra: 4, config: { zombie: { attacco: { danno: 0 } }, rosso: { orda: { quanti: () => 60, ogni: () => 0.05 } } } }); spingi(p, 'operatoria_1'); p.missione.tempoCuore = 1e9; const c = i => [{ avanti: 1, yaw: i * 0.01, spara: i % 40 < 20 }, { avanti: 0.3, yaw: i * 0.02 }, { lato: 0.5, yaw: i * 0.015 }, { yaw: i * 0.01 }]; for (let i = 0; i < 900; i++) p.vai(PASSO, c(i)); const da = process.cpuUsage(); for (let i = 0; i < 1800; i++) p.vai(PASSO, c(i)); const u = process.cpuUsage(da), ms = (u.user + u.system) / 1000 / 1800; t.diagnostic(`${ms.toFixed(3)} ms a passo, ${p.zombie.length} zombie`); assert.ok(ms < 1.4, `${ms} ms`);
});

// ---- i colleghi guidati dal computer ----
const conColleghi = (n, piu = {}) => rosso({ squadra: CONFIG.rosso.squadra.slice(0, n), ...piu });
function vai(p, s, com = []) { for (let t = 0; t < s - 1e-9; t += PASSO) p.aggiorna(PASSO, { ...F, yaw: p.comandi.yaw, ...com[0] }); return p; }

test('colleghi: se la barella è libera la spingono loro, e non lasciano indietro chi gioca', () => {
  const p = conColleghi(2), m = p.missione; m.chiama('ambulatorio_1'); p.allaSbarra(0).vai(0.6); p.vai(2.1, [{ usa: true }]); assert.equal(m.fase, 'spingi'); m.barella.lasciaTutti(); const b = m.barella, q = p.squadra[1]; p.metti(0, b.x + 1.2, b.z + 1.6); p.metti(1, b.x - 1.2, b.z + 1.4); const da = b.s;
  vai(p, 8); assert.ok(b.s - da > 5, `percorsi ${(b.s - da).toFixed(1)} m`); vai(p, 6); const ferma = b.s; assert.ok(dist(b, p.giocatore) < 14.5, `barella a ${dist(b, p.giocatore).toFixed(1)} m da chi gioca`); vai(p, 2); assert.ok(b.s - ferma < 0.1, 'aspetta chi è rimasto indietro');
  vai(p, 14); assert.equal(m.salvati, 1, 'se non arriva nessuno, dopo un po\' salva lui il paziente'); assert.equal(q.stato, 'vivo');
});

test('colleghi: chi gioca può prendere il loro posto alla barella, loro non si rubano il posto a vicenda', () => {
  const p = conColleghi(2), m = p.missione, b = m.barella, q = p.squadra[1]; m.chiama('ambulatorio_1'); p.allaSbarra(0).vai(0.6); p.vai(2.1, [{ usa: true }]); b.lasciaTutti(); p.allaSbarra(1); assert.ok(b.tiene(q, 'dietro')); p.allaSbarra(0); q.comandi.yaw = p.comandi.yaw; p.vai(0.05);
  assert.equal(p.io.prossima.tipo, 'cambio'); assert.match(p.io.prossima.testo, /Dai il cambio a/); p.vai(0.1, [{ usa: true }]); assert.equal(b.dietro, p.io, 'ora la tiene chi gioca'); assert.equal(q.tiene, null);
  const r = conColleghi(3), c = r.missione.barella; r.missione.chiama('ambulatorio_1'); r.allaSbarra(0).vai(0.6); r.vai(2.1, [{ usa: true }]); c.lasciaTutti(); r.allaSbarra(1); c.tiene(r.squadra[1], 'dietro'); r.allaSbarra(2); assert.notEqual(r.interazioni.cerca(r.squadra[2])?.tipo, 'cambio');
});

test('colleghi: tirano su chi cade, e tra i vivi sparano loro agli zombie', () => {
  const p = conColleghi(2); p.missione.chiama('ambulatorio_1'); p.metti(0, 0, 6).metti(1, 3, 8); p.io.ferisci(900, [0, 0]); assert.equal(p.io.stato, 'a_terra'); vai(p, 9); assert.equal(p.io.stato, 'vivo', 'rialzato dal collega');
  const q = conColleghi(2); q.missione.chiama('ambulatorio_1'); q.metti(0, -6, 9).metti(1, 2, 5); const z = [zombie(q, 2, 0.6, { vita: 90, vitaMax: 90 }), zombie(q, 6, 1.2, { vita: 90, vitaMax: 90 }), zombie(q, -1, 1, { vita: 90, vitaMax: 90 })]; vai(q, 14); assert.ok(z.filter(w => w.vita <= 0).length >= 2, `uccisi ${z.filter(w => w.vita <= 0).length}`); assert.equal(q.squadra[1].stato, 'vivo');
});

test('colleghi: mirano al corpo com\'è davvero, anche quando pende da una parte', () => {
  const giro = storto => { const p = conColleghi(2); if (storto) { p.bersagli = new (class extends Sagome { raggio(ox, ...k) { return super.raggio(ox - storto, ...k); } centro(...k) { const c = super.centro(...k); return c && [c[0] + storto, c[1], c[2]]; } })(p.zombie); } p.missione.chiama('ambulatorio_1'); p.metti(0, -6, 9).metti(1, 2, 7); const z = zombie(p, 2, 1.5); for (let i = 0; i < 90; i++) { vai(p, 0.1); z.x = 2; z.z = 1.5; } const mio = d => d.chi === 1; return p.di('colpito').filter(mio).length / p.di('sparo').filter(mio).length; };
  const dritti = giro(0), storti = giro(0.32); assert.ok(dritti > 0.55, `dritti ${dritti.toFixed(2)}`); assert.ok(storti > dritti * 0.8, `storti ${storti.toFixed(2)} contro ${dritti.toFixed(2)}`);
});

test('colleghi: una chiamata intera riesce anche se chi gioca segue e basta', () => {
  const p = conColleghi(2), m = p.missione; m.chiama('ambulatorio_1'); p.metti(0, 4, 5); let t = 0; while (m.fase !== 'carica' && m.fase !== 'perso' && t < 110) { const b = m.barella, g = p.giocatore, d = Math.hypot(b.x - g.x, b.z - g.z), yaw = Math.atan2(-(b.x - g.x), -(b.z - g.z)); vai(p, 0.25, [{ yaw, avanti: d > 3 ? 1 : 0 }]); t += 0.25; } assert.equal(m.fase, 'carica', `dopo ${t} s: ${m.fase}`);
});
