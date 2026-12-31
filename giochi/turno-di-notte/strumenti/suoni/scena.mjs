// Una partita vera, giocata dal robot delle prove, fatta suonare al motore dei suoni dentro il browser senza casse: ne escono un mp3 da ascoltare e i numeri
// da controllare (voci insieme, suoni rifiutati, quante volte suona ogni nome). Qui c'è anche l'esempio completo di quale evento fa quale suono.
//   node strumenti/suoni/scena.mjs uscita.mp3 [--da 20] [--dura 60] [--seme 1] [--profilo normale] [--ondata 1] [--telefono 1]
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { avvia } from '../../prove/server.mjs';
import { arredi, mappa, Robot } from '../../prove/logica_robot.mjs';
import { Partita } from '../../src/logica/partita.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const [uscita, ...resto] = process.argv.slice(2), o = { da: 20, dura: 60, seme: 1, profilo: 'normale', ondata: 1, telefono: 0 }; for (let i = 0; i < resto.length; i += 2) o[resto[i].slice(2)] = resto[i + 1];
const FPS = 30, HZ = 48000;

// ---- la partita, fotogramma per fotogramma ----
function registra() {
  const P = new Partita({ mappa, arredi, seme: +o.seme }), R = new Robot(P, o.profilo, +o.seme), fotogrammi = []; let eventi = [], dal = -1, morto = 0;
  P.eventi.su('*', (dati, nome) => eventi.push([nome, dati]));
  for (let n = 0; n < 40000 && morto < 5 * FPS; n++) {       // dopo la morte si ascoltano ancora cinque secondi
    for (let k = 0; k < 2; k++) P.aggiorna(1 / 60, R.comandi(1 / 60));
    if (dal < 0 && P.ondata >= +o.ondata && P.tempo >= +o.da) dal = n; const g = P.giocatore;
    if (dal >= 0) fotogrammi.push({ p: [...P.occhi()], yaw: g.yaw, pitch: g.pitch, stanza: P.spazio.stanza(g.x, g.z), corre: g.corre, vita: g.vita / g.vitaMax, zombie: P.zombie.map(({ id, x, y, z, stato, passo, velocita, striscia, sesso }) => ({ id, x, y, z, stato, passo, velocita, striscia, sesso })), eventi });
    eventi = []; if (P.stato !== 'gioco') morto++; if (dal >= 0 && n - dal >= o.dura * FPS) break;
  }
  return { fotogrammi, vitaMax: P.giocatore.vitaMax, ondata: P.ondata, uccisioni: P.giocatore.uccisioni };
}

// ---- nel browser: ogni evento il suo suono ----
async function suona({ fotogrammi, vitaMax, mappa, arredi, telefono, FPS, HZ }) {
  const [{ Suono }, { Voci }, { Spazio }, { CONFIG }] = await Promise.all(['audio/suono', 'audio/voci', 'logica/spazio', 'logica/config'].map(f => import(`/src/${f}.js`)));
  const S = await Suono.carica('/assets/suoni/', { telefono }); await S.tutto; const c = new OfflineAudioContext(2, fotogrammi.length / FPS * HZ, HZ), V = new Voci(S), spazio = new Spazio(mappa, arredi, CONFIG); S.avvia(c);
  S.coperto = p => !spazio.vede(...S.posto, ...p);
  const conta = {}, n = { massimo: 0, rifiutate: 0, somma: 0 }, vera = S.suona.bind(S), posto = S.sgombra.bind(S); S.suona = (nome, k) => { conta[nome] = (conta[nome] ?? 0) + 1; return vera(nome, k); }; S.sgombra = (...a) => { const si = posto(...a); if (!si) n.rifiutate++; return si; };
  const { suona, dopo } = { suona: S.suona, dopo: (t, nome, k = {}) => S.suona(nome, { ritardo: t, ...k }) }, apertura = id => { const a = mappa.aperture.find(x => x.id === id); return [a.x, 1.3, a.z]; }, macchina = tipo => { const i = mappa.interazioni.find(x => x.tipo === tipo); return [i.x, 1, i.z]; };
  let F = fotogrammi[0]; const zombie = id => F.zombie.find(z => z.id === id), piedi = new Map(), arma = { ora: 'pistola' };
  const REGIA = {
    sparo(d) { arma.ora = d.arma; suona(`${d.arma}_sparo`, { tono: d.potenziata ? .86 : 1 }); if (d.arma === 'pompa') { dopo(.34, 'pompa_pompa_indietro'); dopo(.5, 'pompa_pompa_avanti'); dopo(1, 'bossolo_pompa', { p: [F.p[0] + .8, 0, F.p[2]] }); } else dopo(.5 + Math.random() * .2, 'bossolo', { p: [F.p[0] + .7, 0, F.p[2]] }); },
    vuoto(d) { suona(`${d.arma}_vuota`); }, impatto(d) { if (d.materiale !== 'carne') suona('impatto_' + d.materiale, { p: d.p }); },
    colpito(d) { suona(d.zona === 'testa' ? 'colpo_testa' : 'impatto_carne', { p: d.p }); if (d.arma === 'coltello') suona('coltello_colpo', { p: d.p }); const z = zombie(d.id); if (z && !d.morto && Math.random() < .5) V.di(z, 'colpito'); },
    zombie_morto(d) { const z = zombie(d.id); if (!z) return; if (d.zona === 'testa') V.taci(z); else V.di(z, 'muore'); dopo(.62, 'z_corpo_a_terra', { p: [z.x, .1, z.z] }); },
    zombie_stato(d) { const z = zombie(d.id); if (z && d.stato === 'attacca') V.di(z, 'attacca'); }, zombie_colpo(d) { V.evento(d.id, 'colpo'); },
    ferito(d) { suona('ferito'); S.salute(d.vita / vitaMax, d.danno / vitaMax); }, guarito() { S.salute(1); }, morto() { suona('morte'); dopo(1.2, 'monitor_piatto', { vol: .5 }); },
    ondata_inizio() { suona('ondata_inizio'); }, ondata_fine() { suona('ondata_fine'); }, negato() { suona('negato'); }, arma_presa() { suona('acquisto'); }, flebo() { suona('flebo'); },
    porta(d) { const a = mappa.aperture.find(x => x.id === d.id); suona('acquisto'); suona(a.stile?.startsWith('doppia') ? 'porta_doppia' : a.stile === 'metallo' ? 'porta_metallo' : 'porta_apre', { p: apertura(d.id) }); },
    asse_via(d) { suona('asse_strappata', { p: apertura(d.entrata) }); dopo(.5, 'asse_cade', { p: apertura(d.entrata) }); }, asse_messa(d) { suona('asse_inchiodata', { p: apertura(d.entrata) }); },
    arma_cambia(d) { arma.ora = d.a; suona('arma_cambia'); }, cartuccia() { suona('pompa_cartuccia'); }, coltello() { suona('coltello_fendente'); },
    ricarica(d) { const T = d.durata; if (d.arma === 'pompa') return; dopo(.075 * T, `${d.arma}_caricatore_via`); dopo(.1 * T + .5, 'caricatore_cade', { p: [F.p[0], 0, F.p[2]] }); dopo(.27 * T, 'stoffa'); dopo(.555 * T, `${d.arma}_caricatore_dentro`); if (d.vuota) { dopo(.715 * T, `${d.arma}_carrello_indietro`); dopo(.762 * T, `${d.arma}_carrello_avanti`); } },
    corrente() { suona('corrente_su'); S.ciclo('generatore_ciclo', { p: macchina('generatore') }); }, distributore(d) { const p = macchina('distributore'); if (d.fase === 'gira') suona('distributore_gira', { p }); if (d.fase === 'pronta') suona('distributore_cade', { p }); },
    tavolo(d) { if (d.fase === 'gira') suona('tavolo', { p: macchina('tavolo_operatorio') }); }, passo(d) { suona('passo_' + d.superficie, { vol: d.corsa ? 1 : .6 }); }, atterra(d) { suona('atterra', { vol: Math.min(1, Math.max(.3, d.forza)) }); },
  };
  S.ascolta(F.p, F.yaw, F.pitch); S.ciclo('notte', { vol: .7 }); S.ciclo('pioggia', { vol: .5 }); for (const l of mappa.luci.filter(l => l.emergenza || l.sf > 0).slice(0, 14)) S.ciclo('neon_ronzio', { p: [l.x, 2.8, l.z], vol: .5 });
  const giro = k => {
    F = fotogrammi[k]; S.ascolta(F.p, F.yaw, F.pitch); if (F.stanza) S.stanza(F.stanza); for (const [nome, d] of F.eventi) { if (nome === 'porta') spazio.porta(d.id, true); REGIA[nome]?.(d); }
    for (const z of F.zombie) { const q = (piedi.get(z.id) ?? Math.random()) + z.velocita / FPS / (z.passo === 'corsa' ? 1.1 : .62); piedi.set(z.id, q % 1); if (q >= 1) V.evento(z.id, z.striscia ? 'mano_dx' : 'piede_dx'); }
    S.salute(F.vita); V.aggiorna(1 / FPS, F.zombie); if (S.vita < .5 && F.corre && k % (1.1 * FPS | 0) === 0) suona('respiro_corsa'); n.massimo = Math.max(n.massimo, S.voci.length); n.somma += S.voci.length;
  };
  for (let k = 1; k < fotogrammi.length; k++) c.suspend(k / FPS).then(() => { giro(k); c.resume(); });
  giro(0); const inizio = performance.now(), b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), x = new Int16Array(b.length * 2); let picco = 0;
  for (let i = 0; i < b.length; i++) { picco = Math.max(picco, Math.abs(L[i]), Math.abs(R[i])); x[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; x[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const u = new Uint8Array(x.buffer); let t = ''; for (let i = 0; i < u.length; i += 32766) t += btoa(String.fromCharCode(...u.subarray(i, i + 32766)));
  return { t, numeri: { secondi: b.duration, picco: +picco.toFixed(3), calcolo: Math.round((performance.now() - inizio) / 100) / 10, vociMassime: n.massimo, vociMedie: +(n.somma / fotogrammi.length).toFixed(1), rifiutate: n.rifiutate, mancanti: S.mancanti, conta } };
}

const log = registra(); if (!log.fotogrammi.length) { console.log(`il robot è morto all'ondata ${log.ondata}, prima del punto chiesto: provare un altro --seme`); process.exit(1); }
const dir = mkdtempSync(`${tmpdir()}/scena-`); writeFileSync(`${dir}/vuota.html`, '<!DOCTYPE html><title>scena</title>');
const s = await avvia(0, { '/ref/': dir }), b = await chromium.launch(); let esito = 0;
try {
  const p = await b.newPage(); p.on('console', m => { if (m.type() !== 'debug') console.log(m.type(), m.text()); }); p.on('pageerror', e => { esito = 1; console.log(e.stack); }); await p.goto(s.url + 'ref/vuota.html');
  const { t, numeri } = await p.evaluate(suona, { ...log, mappa, arredi, telefono: !!+o.telefono, FPS, HZ }); console.log(JSON.stringify({ ondata: log.ondata, uccisioni: log.uccisioni, ...numeri }));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', HZ, '-ac', 2, '-i', '-', '-b:a', '160k', uscita], { input: Buffer.from(t, 'base64'), stdio: ['pipe', 'inherit', 'inherit'] }); esito ||= r.status;
} catch (e) { console.log(e.message); esito = 1; } finally { await b.close(); s.chiudi(); rmSync(dir, { recursive: true }); }
process.exit(esito);
