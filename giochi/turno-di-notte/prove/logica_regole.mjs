// Prove delle regole: punti, armi, ricariche, porte, assi, ondate, flebo, distributore, tavolo, vita e morte.   node --test prove/logica_regole.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { Eventi } from '../src/logica/eventi.js';
import { caso, pesca } from '../src/logica/caso.js';
import { mappa as arredata } from './logica_robot.mjs';

const mappa = { ...arredata, arredi: [] };   // senza mobili: qui contano le regole, e i mobili si possono spostare
const PASSO = CONFIG.passo, FERMO = { avanti: 0, lato: 0, yaw: 0, pitch: 0 };
const circa = (v, atteso, scarto, che = '') => assert.ok(Math.abs(v - atteso) <= scarto, `${che} ${v} invece di ${atteso} ± ${scarto}`);
const cosa = q => mappa.interazioni.find(i => i.id === q || i.quale === q || i.tipo === q);

// Una partita senza ondate, con il registro di tutto quello che annuncia.
function partita(modifiche = {}, seme = 1) {
  const p = new Partita({ mappa, seme, config: configura(modifiche, configura({ ondate: { prima: 1e9 } })) }), log = [];
  p.eventi.su('*', (dati, nome) => log.push([nome, dati]));
  p.log = log; p.di = nome => log.filter(e => e[0] === nome).map(e => e[1]);
  p.vai = (secondi, comandi = {}) => { for (let i = Math.round(secondi / PASSO); i > 0; i--) p.aggiorna(PASSO, { ...FERMO, yaw: p.comandi.yaw, ...comandi }); return p; };
  p.tocca = comandi => { p.vai(PASSO, comandi); return p.vai(PASSO); };  // preme e lascia
  return p;
}

// Uno zombie già dentro, in piedi in un punto, che non si muove se non glielo si chiede.
function metti(p, x, z, altro = {}) {
  const q = p.branco.nasci(1); Object.assign(q, { stato: 'insegue', passoSuo: 0, vita: 1e6, vitaMax: 1e6, giro: 0, ...altro });
  for (const v of [q, q.prima, q.vero]) Object.assign(v, { x, z, y: 0, giro: q.giro });
  return q;
}

// Davanti a una cosa da usare, guardandola.
function davanti(p, chi, lontano = 0.9) {
  const i = cosa(chi), a = i.giro * Math.PI / 180, q = p.spazio.griglia.libera(i.x + Math.sin(a) * lontano, i.z + Math.cos(a) * lontano, 0.3, 1.5);
  p.sposta(q.x, q.z, Math.atan2(-(i.x - q.x), -(i.z - q.z))); return p.vai(PASSO);
}
const apri = p => { for (const id in p.porte) { p.porte[id].aperta = true; p.porte[id].t = 1; } p.raggiungibili(); return p.vai(0.05); };
const colpisceSempre = (z, zona) => ({ raggio: () => ({ id: z.id, zona, osso: 'Bip01 Prova', t: 3 }) });
const CAMPO = [0, 4.6]; // in mezzo all'atrio, con spazio davanti

test('eventi: si ascolta, si smette, si ascolta tutto', () => {
  const e = new Eventi(), visti = []; const togli = e.su('a', d => { visti.push(d); togli(); }); e.su('a', d => visti.push(d * 10)); e.su('*', (d, nome) => visti.push(nome));
  e.invia('a', 1); e.invia('a', 2); e.invia('b', 3);
  assert.deepEqual(visti, [1, 10, 'a', 20, 'a', 'b']);
});

test('caso: ripetibile dal seme, uniforme, pesca secondo i pesi', () => {
  const a = caso(7), b = caso(7), c = caso(8), A = Array.from({ length: 5000 }, a);
  assert.deepEqual(A, Array.from({ length: 5000 }, b)); assert.notEqual(A[0], c());
  assert.ok(A.every(v => v >= 0 && v < 1)); circa(A.reduce((x, y) => x + y) / 5000, 0.5, 0.02, 'media');
  const n = { x: 0, y: 0, z: 0 }; for (const v of A) n[pesca({ x: 1, y: 3, z: 0 }, v)]++;
  assert.equal(n.z, 0); circa(n.y / 5000, 0.75, 0.03, 'peso 3 su 4');
});

test('configura cambia solo quello che si chiede e non tocca i numeri di partenza', () => {
  const c = configura({ ondate: { vivi: 12 } });
  assert.equal(c.ondate.vivi, 12); assert.equal(CONFIG.ondate.vivi, 24); assert.equal(c.ondate.pausa, CONFIG.ondate.pausa); assert.equal(c.armi, CONFIG.armi);
});

test('punti: 10 a segno, 60 uccisione, 100 alla testa, 130 col coltello', () => {
  for (const [zona, vita, atteso] of [['busto', 1e6, ['colpo', 10]], ['busto', 1, ['uccisione', 60]], ['testa', 1, ['testa', 100]], ['testa', 1e6, ['colpo', 10]]]) {
    const p = partita(); p.sposta(...CAMPO, 0); const z = metti(p, CAMPO[0], CAMPO[1] - 3, { vita, vitaMax: vita }); p.bersagli = colpisceSempre(z, zona);
    p.tocca({ spara: true });
    const [e] = p.di('punti'), [c] = p.di('colpito'); assert.equal(p.di('punti').length, 1);
    assert.deepEqual([e.motivo, e.delta], atteso); assert.equal(e.p.length, 3); assert.equal(p.giocatore.punti, 500 + atteso[1]);
    assert.equal(c.zona, zona); assert.equal(c.morto, vita === 1); assert.equal(p.di('zombie_morto').length, vita === 1 ? 1 : 0);
    assert.equal(p.giocatore.uccisioni, vita === 1 ? 1 : 0); assert.equal(p.giocatore.teste, vita === 1 && zona === 'testa' ? 1 : 0);
  }
  const p = partita(); p.sposta(...CAMPO, 0); metti(p, CAMPO[0], CAMPO[1] - 1.1, { vita: 100 }); p.vai(PASSO, { coltello: true }).vai(0.5);
  assert.deepEqual(p.di('coltello'), [{ colpito: true }]); assert.deepEqual(p.di('punti').map(e => [e.motivo, e.delta]), [['coltello', 130]]);
});

test('la pompa segna un colpo solo per zombie anche se arrivano più pallini', () => {
  const p = partita({ giocatore: { armi: ['pompa'] } }); p.sposta(...CAMPO, 0); metti(p, CAMPO[0], CAMPO[1] - 2.5); p.vai(0.05).tocca({ spara: true });
  const [c] = p.di('colpito'); assert.equal(p.di('sparo')[0].canne, 8); assert.equal(p.di('colpito').length, 1); assert.equal(p.giocatore.punti, 510);
  assert.ok(c.altri.length >= 3, `altri pallini: ${c.altri.length}`); assert.ok(c.danno > 70 * 3 && c.forza > 2);
});

test('danno: zona, distanza, potenziata, adrenalina', () => {
  const p = partita(), a = p.armi.mano, d = CONFIG.armi.pistola;
  assert.equal(p.armi.danno(a, 'busto', 5), d.danno); assert.equal(p.armi.danno(a, 'testa', 5), d.danno * d.zone.testa);
  circa(p.armi.danno(a, 'busto', 60), d.danno * d.distanza[2], 1e-9); assert.ok(p.armi.danno(a, 'busto', 24) < d.danno);
  assert.equal(p.armi.danno({ ...a, potenziata: true }, 'busto', 5), d.danno * 2);
  p.flebo.push('adrenalina'); assert.equal(p.armi.danno(a, 'busto', 5), d.danno * 1.5);
});

test('il fucile attraversa i corpi perdendo forza, la pistola si ferma sul primo', () => {
  for (const [arma, quanti] of [['fucile', 3], ['pistola', 1]]) {
    const p = partita({ giocatore: { armi: [arma] }, armi: { [arma]: { dispersione: { fianco: 0, moto: 0 } } } }); p.sposta(...CAMPO, 0);
    for (let i = 0; i < 4; i++) metti(p, CAMPO[0], CAMPO[1] - 2 - i * 0.9);
    p.vai(0.05).tocca({ spara: true, pitch: -0.08 }); const c = p.di('colpito'); assert.equal(c.length, quanti, arma);
    for (let i = 1; i < c.length; i++) assert.ok(c[i].danno < c[i - 1].danno);
  }
});

test('cadenza: la pistola un colpo a clic, il mitra a raffica col suo ritmo', () => {
  const p = partita(); p.vai(1, { spara: true }); assert.equal(p.di('sparo').length, 1); for (let i = 0; i < 5; i++) p.vai(0.1).vai(0.1, { spara: true }); assert.equal(p.di('sparo').length, 6);
  const m = partita({ giocatore: { armi: ['mitra'] } }); m.vai(2, { spara: true }); circa(m.di('sparo').length, 2 * CONFIG.armi.mitra.cadenza, 1.01, 'colpi in due secondi');
  const [s] = m.di('sparo'); circa(Math.hypot(...s.d), 1, 1e-9); circa(s.d[2], -1, 0.01); circa(s.o[1], 1.65, 0.01); assert.equal(s.arma, 'mitra');
});

test('mira: più stretta da fermi e col mirino, più larga muovendosi; il rinculo sale e rientra', () => {
  const p = partita(), d = CONFIG.armi.pistola; p.vai(0.5); circa(p.armi.dispersione, d.dispersione.fianco, 1e-6);
  p.vai(0.5, { mira: true }); assert.equal(p.giocatore.mira, 1); circa(p.armi.dispersione, d.dispersione.mira, 1e-6);
  p.vai(0.5); assert.equal(p.giocatore.mira, 0); p.vai(0.4, { avanti: 1 }); assert.ok(p.armi.dispersione > d.dispersione.fianco + 0.01);
  p.vai(1); p.vai(0.05, { spara: true }); assert.ok(p.giocatore.pitch > 0.01, `rinculo ${p.giocatore.pitch}`); p.vai(1.2); circa(p.giocatore.pitch, 0, 0.001, 'rientrato');
});

test('ricarica tattica: più corta, tiene il colpo in canna', () => {
  const p = partita(), a = p.armi.mano; assert.deepEqual([a.colpi, a.riserva], [13, 84]);
  p.tocca({ spara: true }).vai(0.3).tocca({ spara: true }); assert.equal(a.colpi, 11);
  p.vai(0.3).tocca({ ricarica: true }); const [r] = p.di('ricarica'); assert.deepEqual([r.arma, r.vuota, r.durata], ['pistola', false, CONFIG.armi.pistola.ricarica.tattica]);
  p.vai(0.5); assert.equal(a.colpi, 11); assert.equal(p.di('ricarica_fine').length, 0); p.vai(1); assert.deepEqual([a.colpi, a.riserva], [13, 82]); assert.deepEqual(p.di('ricarica_fine'), [{ arma: 'pistola', completa: true }]);
  p.tocca({ ricarica: true }); assert.equal(p.di('ricarica').length, 1, 'piena: non si ricarica');
});

test('ricarica a vuoto: parte da sola, è più lunga e non lascia il colpo in canna', () => {
  const p = partita(), a = p.armi.mano; a.colpi = 1; p.tocca({ spara: true }); assert.equal(a.colpi, 0); p.vai(0.5);
  const [r] = p.di('ricarica'); assert.ok(r.vuota); assert.ok(r.durata > CONFIG.armi.pistola.ricarica.tattica); p.vai(r.durata); assert.deepEqual([a.colpi, a.riserva], [12, 72]);
  a.colpi = 0; a.riserva = 0; p.vai(0.5).tocca({ spara: true }); assert.deepEqual(p.di('vuoto'), [{ arma: 'pistola' }]); p.vai(1); assert.equal(p.di('ricarica').length, 1, 'senza riserva non ricarica');
});

test('ricarica interrotta: prima che il caricatore entri non si guadagna niente, dopo sì', () => {
  for (const [dopo, colpi] of [[0.3, 5], [1.2, 13]]) {
    const p = partita({ giocatore: { armi: ['pistola', 'mitra'] } }), a = p.armi.mano; a.colpi = 5; p.tocca({ ricarica: true }).vai(dopo).tocca({ arma: 1 });
    assert.equal(a.colpi, colpi); assert.equal(p.di('ricarica_fine')[0].completa, false); assert.deepEqual(p.di('arma_cambia').map(e => [e.da, e.a]), [['pistola', 'mitra']]);
  }
});

test('pompa: una cartuccia alla volta, il grilletto interrompe e poi spara', () => {
  const p = partita({ giocatore: { armi: ['pompa'] } }), a = p.armi.mano, r = CONFIG.armi.pompa.ricarica; a.colpi = 2; p.tocca({ ricarica: true });
  circa(p.di('ricarica')[0].durata, r.apre + 4 * r.cartuccia + r.chiude, 1e-9); p.vai(r.apre + 2 * r.cartuccia); assert.equal(a.colpi, 4); assert.deepEqual(p.di('cartuccia').map(e => e.colpi), [3, 4]);
  p.tocca({ spara: true }).vai(r.chiude + 0.1); assert.equal(p.di('sparo').length, 1); assert.equal(a.colpi, 3); assert.equal(p.di('ricarica_fine')[0].completa, false); assert.equal(a.riserva, 40);
  p.vai(1).tocca({ ricarica: true }).vai(3); assert.equal(a.colpi, 6); assert.equal(p.di('ricarica_fine')[1].completa, true);
});

test('cambio arma: ci vuole il suo tempo e intanto non si spara', () => {
  const p = partita({ giocatore: { armi: ['pistola', 'mitra'] } }); p.tocca({ arma: 1 }); const [c] = p.di('arma_cambia'); assert.deepEqual([c.da, c.a, c.durata], ['pistola', 'mitra', CONFIG.armi.mitra.prende]);
  p.vai(0.3, { spara: true }); assert.equal(p.di('sparo').length, 0); p.vai(0.4, { spara: true }); assert.ok(p.di('sparo').length > 0); p.tocca({ arma: 5 }); assert.equal(p.di('arma_cambia').length, 1, 'un posto vuoto non conta');
});

test('coltello: affondo fino a due metri, niente se è lontano o alle spalle', () => {
  for (const [dz, yaw, preso] of [[-1.1, 0, true], [-2.0, 0, true], [-3, 0, false], [-1.1, Math.PI, false]]) {
    const p = partita(); p.sposta(...CAMPO, yaw); const z = metti(p, CAMPO[0], CAMPO[1] + dz); p.vai(PASSO, { coltello: true }).vai(1);
    assert.equal(p.di('coltello')[0].colpito, preso); assert.equal(z.vita, preso ? 1e6 - CONFIG.coltello.danno : 1e6, `a ${dz} m`); assert.equal(p.di('colpito')[0]?.arma, preso ? 'coltello' : undefined);
  }
});

test('numero con la pistola: comincia, finisce da solo, si interrompe sparando o correndo', () => {
  const p = partita(); p.tocca({ ispeziona: true }); assert.equal(p.armi.stato, 'ispeziona'); p.vai(CONFIG.ispeziona + 0.1); assert.equal(p.di('ferma_ispeziona').length, 1); assert.equal(p.armi.stato, 'pronta');
  p.tocca({ ispeziona: true }).vai(1).tocca({ spara: true }); assert.equal(p.di('ferma_ispeziona').length, 2); assert.equal(p.di('sparo').length, 1);
  p.vai(1).tocca({ ispeziona: true }).vai(0.5).vai(0.2, { avanti: 1, corri: true }); assert.equal(p.di('ferma_ispeziona').length, 3);
});

test('porte: si pagano, si aprono, i nuovi ingressi entrano in gioco', () => {
  const p = partita(), porta = mappa.aperture.find(a => a.id === 'p_corridoio'); p.sposta(porta.x, porta.z + 1, 0); p.vai(0.2);
  assert.deepEqual([p.prossima.id, p.prossima.costo, p.prossima.puo], ['p_corridoio', 750, false]); assert.match(p.prossima.testo, /Corridoio/i);
  p.sposta(porta.x, porta.z + 1, Math.PI); p.vai(PASSO); assert.equal(p.prossima, null, 'chi si gira dall\'altra parte non la usa'); assert.equal(p.interazioni.scheda.testo, ''); p.sposta(porta.x, porta.z + 1, 0); p.vai(PASSO);
  p.tocca({ usa: true }); assert.deepEqual(p.di('negato'), [{ motivo: 'punti' }]); assert.ok(!p.porte.p_corridoio.aperta); assert.ok(!p.entrate.e_nord_o.attiva);
  p.giocatore.punti = 800; p.vai(0.2); assert.ok(p.prossima.puo); p.tocca({ usa: true }); assert.equal(p.giocatore.punti, 50); assert.deepEqual(p.di('porta'), [{ id: 'p_corridoio' }]); assert.ok(p.entrate.e_nord_o.attiva, 'dal corridoio si arriva al trasversale');
  assert.ok(!p.entrate.e_caldaia.attiva); p.vai(0.6).vai(1.2, { avanti: 1 }); assert.equal(p.spazio.stanza(p.giocatore.x, p.giocatore.z), 'corridoio'); assert.equal(p.prossima?.id === 'p_corridoio', false);
});

test('assi: gli zombie le strappano una a una ed entrano; rimetterle dà 10 punti fino al tetto', () => {
  const p = partita(), e = p.entrate.e_atrio_se; p.sposta(-7, 3); const z = p.branco.nasci(1); p.branco.liberaPosto(z); z.entrata = e.id; Object.assign(z.vero, { x: e.x - e.fx * 2.5, z: e.z - e.fz * 2.5 });
  for (let i = 0; i < 3000 && z.stato !== 'insegue'; i++) p.vai(PASSO);
  assert.equal(z.stato, 'insegue'); assert.deepEqual(p.di('asse_via').map(a => a.resto), [5, 4, 3, 2, 1, 0]); assert.ok(p.di('asse_via').every(a => a.entrata === e.id));
  assert.deepEqual(p.di('zombie_stato').map(s => s.stato), ['strappa', 'scavalca', 'insegue']); assert.equal(p.spazio.stanza(z.x, z.z), 'atrio'); p.zombie.length = 0;
  p.sposta(e.x + e.fx, e.z + e.fz, Math.atan2(e.fx, e.fz)); p.vai(0.05); assert.equal(p.prossima.id, e.id);
  const tetto = CONFIG.assi.tetto(0); p.vai(CONFIG.assi.tempo * 6 + 0.2, { usa: true }); assert.equal(e.assi, 6); assert.deepEqual(p.di('asse_messa').map(a => a.resto), [1, 2, 3, 4, 5, 6]); assert.equal(p.giocatore.punti, 500 + tetto); assert.ok(tetto < 60);
  p.vai(0.2); assert.equal(p.prossima, null, 'finestra intera: niente da fare');
});

test('ondate: quanti, quanta vita, quanta gente insieme, quanto respiro', () => {
  const { ondate } = CONFIG; assert.ok(ondate.quanti(1) >= 6 && ondate.quanti(1) <= 7); assert.deepEqual([1, 2, 9, 10].map(ondate.vita), [150, 250, 950, 1045]); assert.ok(ondate.pausa >= 8 && ondate.pausa <= 10);
  for (let n = 1; n < 40; n++) { assert.ok(ondate.quanti(n + 1) > ondate.quanti(n) && ondate.vita(n + 1) > ondate.vita(n) && ondate.ogni(n + 1) <= ondate.ogni(n)); assert.ok(ondate.corsa(n + 1) >= ondate.corsa(n) && ondate.medio(n + 1) >= ondate.medio(n)); }
  assert.equal(ondate.medio(1) + ondate.corsa(1), 0, 'alla prima camminano tutti piano');
  const p = new Partita({ mappa, seme: 3, config: configura({ zombie: { attacco: { danno: 0 } }, ondate: { vivi: 12, quanti: () => 30, ogni: () => 0.1 } }) }), log = []; let massimo = 0; p.eventi.su('*', (d, n) => log.push([n, d, p.tempo]));
  for (let i = 0; i < 60 * 300 && p.ondata < 2; i++) { p.aggiorna(PASSO, FERMO); massimo = Math.max(massimo, p.ondate.vivi); if (p.zombie.length === 12 || p.ondate.daNascere === 0) for (const z of p.zombie) if (z.stato === 'insegue') p.colpisci(z, { zona: 'busto', danno: 1e6, forza: 1, arma: 'pistola', d: [0, 0, 1], p: [0, 0, 0] }); }
  const quando = nome => log.filter(e => e[0] === nome).map(e => e[2]); assert.equal(massimo, 12); assert.equal(quando('zombie_nato').length, 30); circa(quando('ondata_inizio')[0], ondate.prima, 0.05); circa(quando('ondata_inizio')[1] - quando('ondata_fine')[0], ondate.pausa, 0.05, 'respiro');
  assert.deepEqual(log.filter(e => e[0].startsWith('ondata')).map(e => [e[0], e[1].n]), [['ondata_inizio', 1], ['ondata_fine', 1], ['ondata_inizio', 2]]);
});

test('generatore: tre secondi col tasto premuto; se si lascia si ricomincia', () => {
  const p = apri(partita()); davanti(p, 'generatore'); assert.equal(p.prossima.id, 'generatore'); p.vai(2, { usa: true }); circa(p.prossima.progresso, 2 / 3, 0.02); p.vai(0.1).vai(2, { usa: true }); assert.ok(!p.corrente);
  p.vai(1.05, { usa: true }); assert.ok(p.corrente); assert.equal(p.di('corrente').length, 1); p.vai(0.2); assert.notEqual(p.prossima?.id, 'generatore');
});

test('flebo: serve la corrente, fanno quello che dicono, non si ripetono, al massimo quattro', () => {
  const p = apri(partita()), g = p.giocatore; g.punti = 50000; davanti(p, 'ossigeno').vai(0.15); assert.match(p.prossima.testo, /corrente/); p.tocca({ usa: true }); assert.deepEqual(p.di('negato'), [{ motivo: 'corrente' }]);
  p.accendi(); p.vai(0.2); assert.ok(p.prossima.puo); p.tocca({ usa: true }); assert.equal(g.vitaMax, 200); assert.equal(g.punti, 48000); p.vai(8); assert.equal(g.vita, 200); assert.notEqual(p.prossima?.tipo, 'flebo', 'già presa');
  davanti(p, 'morfina').tocca({ usa: true }); p.tocca({ spara: true }).vai(0.2).tocca({ ricarica: true }); circa(p.di('ricarica')[0].durata, CONFIG.armi.pistola.ricarica.tattica * 0.55, 1e-9); p.vai(2);
  davanti(p, 'caffeina').tocca({ usa: true }); davanti(p, 'adrenalina').tocca({ usa: true }); assert.deepEqual(p.di('flebo').map(e => e.quale), ['ossigeno', 'morfina', 'caffeina', 'adrenalina']); assert.deepEqual(p.flebo, ['ossigeno', 'morfina', 'caffeina', 'adrenalina']);
  p.sposta(0, 8, 0); p.vai(1, { avanti: 1, corri: true }); circa(Math.hypot(g.vx, g.vz), 5.4 * CONFIG.flebo.caffeina.corsa, 0.05, 'corsa con la caffeina');
  p.flebo.push('altra'); p.flebo.splice(0, 1); davanti(p, 'ossigeno').tocca({ usa: true }); assert.equal(p.di('negato').at(-1).motivo, 'troppe');
});

test('distributore: quattro secondi, un\'arma che non hai, dieci secondi per prenderla', () => {
  const p = partita({}, 5), g = p.giocatore; g.punti = 5000; davanti(p, 'distributore').vai(0.15).tocca({ usa: true }); assert.equal(p.di('negato')[0].motivo, 'corrente'); p.accendi();
  p.tocca({ usa: true }); assert.equal(g.punti, 4050); assert.equal(p.di('distributore')[0].fase, 'gira'); p.vai(1).tocca({ usa: true }); assert.equal(p.di('negato')[1].motivo, 'occupato'); p.vai(3.2);
  const d = p.di('distributore').at(-1); assert.equal(d.fase, 'pronta'); assert.notEqual(d.arma, 'pistola'); p.vai(0.2); assert.match(p.prossima.testo, /Prendi/); p.tocca({ usa: true }); assert.equal(p.armi.mano.id, d.arma); assert.equal(p.di('distributore').at(-1).fase, 'presa'); assert.equal(p.di('arma_presa')[0].arma, d.arma);
  p.vai(1).tocca({ usa: true }).vai(4.2).vai(CONFIG.distributore.resta); assert.equal(p.di('distributore').at(-1).fase, 'scaduta'); assert.equal(p.armi.portate.length, 2);
  const n = {}; for (let s = 0; s < 400; s++) { const a = pesca(CONFIG.distributore.pesi, caso(`giro ${s}`)()); n[a] = (n[a] ?? 0) + 1; } assert.ok(n.pistola < n.pompa && n.pompa > 60 && n.mitra > 60 && n.fucile > 60, JSON.stringify(n));
});

test('tavolo operatorio: danni doppi, caricatore più grande, nome nuovo; serve un\'altra arma in mano', () => {
  const p = apri(partita({ giocatore: { armi: ['pistola', 'fucile'] } })), g = p.giocatore; g.punti = 11000; p.accendi(); p.tocca({ arma: 1 }).vai(1); davanti(p, 'tavolo_operatorio', 1.4).vai(0.15);
  assert.match(p.prossima.testo, /Primario/); p.tocca({ usa: true }); assert.equal(g.punti, 6000); assert.deepEqual(p.armi.portate.map(a => a.id), ['pistola']); p.vai(0.2).tocca({ usa: true }); assert.equal(p.di('negato')[0].motivo, 'occupato');
  p.vai(CONFIG.tavolo.lavora); p.tocca({ usa: true }).vai(1); const a = p.armi.mano; assert.deepEqual([a.id, a.potenziata, a.nome, a.colpi], ['fucile', true, 'Autopsia', 45]); assert.equal(p.armi.danno(a, 'busto', 5), CONFIG.armi.fucile.danno * 2);
  assert.deepEqual(p.di('tavolo').map(e => e.fase), ['gira', 'pronta', 'presa']); p.tocca({ usa: true }); assert.equal(p.di('negato').at(-1).motivo, 'gia_potenziata');
  p.tocca({ arma: 0 }).vai(1).tocca({ usa: true }).vai(0.5); assert.equal(g.punti, 1000); p.vai(4).tocca({ usa: true }).vai(1); assert.deepEqual(p.armi.portate.map(q => q.nome).sort(), ['Autopsia', 'Ultimo respiro']);
  const solo = apri(partita()); solo.giocatore.punti = 6000; solo.accendi(); davanti(solo, 'tavolo_operatorio', 1.4).tocca({ usa: true }); assert.equal(solo.di('negato')[0].motivo, 'una_arma'); assert.equal(solo.giocatore.punti, 6000);
});

test('armi alla parete: prezzo pieno la prima volta, metà per le munizioni; la terza prende il posto di quella in mano', () => {
  const p = apri(partita()), g = p.giocatore; g.punti = 10000; davanti(p, 'm_pompa').vai(0.15); assert.equal(p.prossima.costo, 1000); p.tocca({ usa: true }); assert.equal(g.punti, 9000); assert.deepEqual(p.armi.portate.map(a => a.id), ['pistola', 'pompa']); assert.equal(p.armi.mano.id, 'pompa');
  p.vai(1).tocca({ usa: true }); assert.equal(p.di('negato')[0].motivo, 'pieno'); p.armi.mano.colpi = 1; p.armi.mano.riserva = 3; p.vai(0.2); assert.equal(p.prossima.costo, 500); p.tocca({ usa: true }); assert.equal(g.punti, 8500); assert.deepEqual([p.armi.mano.colpi, p.armi.mano.riserva], [6, 42]);
  p.tocca({ arma: 0 }).vai(1); davanti(p, 'm_mitra').tocca({ usa: true }); assert.deepEqual(p.armi.portate.map(a => a.id), ['mitra', 'pompa']);
});

test('vita: 40 a colpo, risale dopo qualche secondo, al terzo si muore', () => {
  const p = partita(), g = p.giocatore; p.sposta(...CAMPO, 0); p.ferisci(40, [0, 0]); assert.deepEqual(p.di('ferito'), [{ danno: 40, da: [0, 0], vita: 60 }]); p.ferisci(40, [0, 0]); assert.equal(g.vita, 60, 'un attimo di tregua dopo un colpo');
  p.vai(4.4); assert.equal(g.vita, 60); p.vai(1.2); assert.equal(g.vita, 100); assert.equal(p.di('guarito').length, 1);
  const z = metti(p, CAMPO[0], CAMPO[1] - 1, { giro: 0 }); p.vai(CONFIG.zombie.attacco.colpo + 0.1); assert.equal(g.vita, 60); assert.deepEqual(p.di('zombie_colpo'), [{ id: z.id }]); p.vai(6, { avanti: 0 });
  assert.equal(p.stato, 'morto'); const [m] = p.di('morto'); assert.equal(p.di('morto').length, 1); assert.deepEqual(Object.keys(m).sort(), ['ondata', 'punti', 'tempo', 'teste', 'uccisioni']); circa(m.tempo, p.tempo, 0.02);
  const f = partita(); f.ondate.numero = 1; f.sposta(...CAMPO, 0); metti(f, CAMPO[0], CAMPO[1] - 1, { giro: 0 }); f.vai(CONFIG.zombie.attacco.colpo + 0.1); assert.equal(f.giocatore.vita, 100 - 40 * CONFIG.ondate.forza(1), 'alla prima ondata picchiano più piano');
  const prima = p.log.length; p.vai(2, { avanti: 1, spara: true, usa: true }); assert.ok(!p.log.slice(prima).some(e => ['sparo', 'ferito', 'passo', 'morto'].includes(e[0]))); assert.equal(p.prossima, null);
});

test('zombie: colpisce solo chi ha davanti e vicino; chi si allontana in tempo si salva', () => {
  const p = partita(), g = p.giocatore, [x, z] = CAMPO; p.sposta(x, z, 0); const q = metti(p, x, z - 1, { giro: 0 }); p.vai(0.1); assert.equal(q.stato, 'attacca'); p.vai(1, { avanti: -1, yaw: 0 }); assert.equal(p.di('zombie_colpo').length, 1); assert.equal(g.vita, 100, 'si è allontanato');
  const m = partita(); m.sposta(x, z, 0); metti(m, x, z - 0.9, { giro: Math.PI }); m.vai(0.2); assert.equal(m.di('zombie_stato').length, 0, 'girato di spalle prima si volta');
});

test('zombie: i colpi forti lo fanno barcollare, quelli alle gambe possono metterlo a strisciare', () => {
  const p = partita(), [x, z] = CAMPO; p.sposta(x, z, 0); const q = metti(p, x, z - 4, { vita: 1000, vitaMax: 1000 }), colpo = (zona, danno, forza = 1) => p.colpisci(q, { zona, danno, forza, arma: 'fucile', d: [0, 0, -1], p: [0, 1, 0] });
  colpo('busto', 50); assert.equal(q.stato, 'insegue'); colpo('busto', 300); assert.equal(q.stato, 'barcolla'); p.vai(0.5); assert.ok(q.z < z - 4.05, 'spinto indietro'); p.vai(1); assert.equal(q.stato, 'insegue'); colpo('busto', 300); assert.equal(q.stato, 'insegue', 'non due volte di fila');
  let striscia = 0; for (let i = 0; i < 40; i++) { const s = metti(p, x + 3, z - 3, { vita: 1000, vitaMax: 1000 }); p.colpisci(s, { zona: 'gamba', danno: 400, forza: 1, arma: 'fucile', d: [0, 0, -1], p: [0, 0.3, 0] }); if (s.striscia) striscia++; p.zombie.splice(p.zombie.indexOf(s), 1); } circa(striscia / 40, CONFIG.zombie.striscia.quota, 0.2, 'quanti strisciano');
});

test('giocatore: 3,2 al passo, 5,4 di corsa finché ha fiato; pronto a partire e a fermarsi', () => {
  const p = partita(), g = p.giocatore, v = () => Math.hypot(g.vx, g.vz); p.sposta(9, 9.5, Math.PI / 2); // corre lungo l'atrio
  p.vai(0.2, { avanti: 1 }); assert.ok(v() > 3.2 * 0.85, `dopo 0,2 s va a ${v()}`); p.vai(0.4, { avanti: 1 }); circa(v(), 3.2, 0.01); p.vai(0.25); assert.ok(v() < 0.1, 'fermo in un quarto di secondo');
  p.vai(0.6, { avanti: 1, corri: true }); circa(v(), 5.4, 0.02); assert.ok(g.corre); p.vai(0.3, { avanti: 1, corri: true, mira: true }); assert.ok(!g.corre && v() < 3.2);
  const q = partita(), h = q.giocatore; let t = 0; while (!h.affannato && t < 20) { q.sposta(0, 4.6, 0); q.vai(PASSO, { avanti: 1, corri: true }); t += PASSO; } circa(t, CONFIG.giocatore.fiato, 0.1, 'secondi di corsa'); q.vai(0.1, { avanti: 1, corri: true }); assert.ok(!h.corre); q.vai(CONFIG.giocatore.recuperoFiato + 0.5); assert.equal(h.fiato, 1);
});

test('giocatore: salto basso, accucciata, passi', () => {
  const p = partita(), g = p.giocatore; let alto = 0; p.vai(PASSO, { salta: true }); for (let i = 0; i < 60; i++) { p.vai(PASSO); alto = Math.max(alto, g.y); } circa(alto, CONFIG.giocatore.salto, 0.03, 'salto'); assert.equal(g.y, 0); assert.ok(p.di('atterra')[0].forza > 2); assert.equal(p.di('salto').length, 1);
  p.vai(0.6, { accuccia: true, avanti: 1 }); circa(g.altezza, CONFIG.giocatore.occhiAccucciato, 0.02); circa(Math.hypot(g.vx, g.vz), CONFIG.giocatore.accucciato, 0.02); p.vai(0.8); circa(g.altezza, 1.65, 0.01);
  const prima = p.di('passo').length; p.sposta(9, 9.5, Math.PI / 2); p.vai(3, { avanti: 1 }); circa(p.di('passo').length - prima, 3 * 3.2 / CONFIG.giocatore.passo.cammina, 1.1, 'passi in tre secondi'); assert.equal(p.di('passo').at(-1).superficie, 'piastrella', 'graniglia');
});

test('stesso seme, stessa partita; e non importa quanto durano i fotogrammi', () => {
  const gioca = (dt, seme) => {
    const p = new Partita({ mappa, seme, config: configura({ zombie: { attacco: { danno: 0 } } }) }), log = []; p.eventi.su('*', (d, n) => { if (n !== 'passo') log.push(n + JSON.stringify(d)); });
    for (let t = 0; t < 40 - 1e-9; t += dt) p.aggiorna(dt, { ...FERMO, avanti: 0.2, lato: 0.3, spara: true, yaw: 0.3 }); return { log, p };
  }; const a = gioca(1 / 60, 4), b = gioca(1 / 60, 4), c = gioca(1 / 30, 4), d = gioca(1 / 240, 4), e = gioca(1 / 60, 5);
  assert.ok(a.log.length > 60); assert.deepEqual(a.log, b.log); assert.notDeepEqual(a.log, e.log);
  for (const q of [c, d]) { assert.deepEqual(q.p.zombie.map(z => [z.id, z.stato, z.vita]), a.p.zombie.map(z => [z.id, z.stato, z.vita])); circa(q.p.giocatore.x, a.p.giocatore.x, 1e-6); circa(q.p.zombie[0].x, a.p.zombie[0].x, 1e-6); }
});

test('tra un passo e l\'altro le posizioni scorrono lisce', () => {
  const p = partita(), g = p.giocatore; p.sposta(9, 9.5, Math.PI / 2); p.vai(0.5, { avanti: 1 }); let x = g.x; const salti = [];
  for (let i = 0; i < 200; i++) { p.aggiorna(1 / 144, { ...FERMO, avanti: 1, yaw: Math.PI / 2 }); salti.push(x - g.x); x = g.x; } const giusto = 3.2 / 144; assert.ok(salti.every(s => Math.abs(s - giusto) < giusto * 0.02), `da ${Math.min(...salti)} a ${Math.max(...salti)}`);
});
