// cap/a.js — gruppo A: hook, introduzione, Cap.1 Dundee 1997, Cap.2 Vice City 2003 e primo «loop» (0 → 87,38 s = T0(5)).
// Set miei: banco e strada (condivisi), hotel, studio97, lord (sets/gta_a.js; guida: sets/ANCORE_a.md). Regole: camera sempre in movimento, personaggi interi,
// primi piani solo sugli oggetti, numeri solo quelli detti dalla voce, nessuna violenza esplicita, nessun marchio vero, nessuna scritta offensiva.
import * as H from '../regia.js';
import {
  setBanco, setStrada, setHotel, setStudio97, setLord,
  giornale, scatolaGioco, pilaBanconote, monete, timbro, calendario, martelletto, disco, pannello, cartella, scatoloneLicenziato, piedistallo, bottoneRosso, leggio, scrittaIn,
} from '../sets/gta_a.js';

const { sh, C_, io, svelto, out, lin, S, OGG, PI, V, su, sta, faccia, parla, bocca, pill, D, M, clamp, lerp, sm, PRIMA, luogo, w, wf, R, F, T0, fmtN, cifra, bolla, sopraTesta } = H;
const E = M.E;

export const SETS = { banco: setBanco, strada: setStrada, hotel: setHotel, studio97: setStudio97, lord: setLord };
export const TONO = {
  banco: { ombre: '#0A0610', luci: '#FFE0C0', forza: 0.14 }, strada: { ombre: '#10182A', luci: '#FFE4C0', forza: 0.14 }, hotel: { ombre: '#0A1020', luci: '#FFE0C0', forza: 0.14 },
  studio97: { ombre: '#101828', luci: '#FFF0D8', forza: 0.12 }, lord: { ombre: '#1A0A10', luci: '#FFE0B8', forza: 0.14 },
};
export const FILL = { banco: 0.5, strada: 0.7, hotel: 0.3, studio97: 0.5, lord: 0.4 };
export const ESPO = { banco: 1.15, strada: 1.15, hotel: 1.5, studio97: 1.25, lord: 1.2 };
export const GUE = [];
// i personaggi di questo gruppo (ricolorazioni dei nomi fissi del cast)
export const NOMI = {
  a_hacker: 'hacker', a_poli: 'poliziotto', a_senatrice: 'senatrice', a_giudice: 'giudice', a_pr: 'pr', a_dir: 'dirigente', a_mod: 'modder',
  a_dev1: 'dev1', a_dev2: 'dev2', a_dev3: 'dev3',
  a_dir3: ['dirigente', { colori: { maglia: '#2E3034', pettorina: '#E8E4DC', cravatta: '#E8C23A', capelli: '#8A8A90' } }],
  a_lord1: 'lord',
  a_lord2: ['lord', { colori: { capelli: '#8A8680', cravatta: '#7A1E26', maglia: '#22262E' } }],
  a_lord3: ['lord', { colori: { capelli: '#D8D4CC', cravatta: '#1E4A8A', maglia: '#2E2E34' } }],
  a_lord4: ['pr', { colori: { maglia: '#1E2430', sotto: '#1E2430', cravatta: '#2A5A3A', capelli: '#6A6A70' } }],
  a_lord5: ['lord', { colori: { capelli: '#B8B4AC', cravatta: '#2A2A30', maglia: '#33302C' } }],
  a_lord6: ['pr', { colori: { maglia: '#2A2030', sotto: '#2A2030', cravatta: '#7A6A2A', capelli: '#D0CCC4' } }],
  a_lord7: ['lord', { colori: { capelli: '#6A6A6E', cravatta: '#2A4A3A', maglia: '#3A3228' } }],
  a_lord8: ['pr', { colori: { maglia: '#2C2C34', sotto: '#2C2C34', cravatta: '#8A2A2A', capelli: '#B0AEA8' } }],
  a_lord9: ['lord', { colori: { capelli: '#C8C4BC', cravatta: '#4A2A6A', maglia: '#26282E' } }],
  a_lord10: ['pr', { colori: { maglia: '#34302A', sotto: '#34302A', cravatta: '#1E3A6A', capelli: '#E0DCD4' } }],
  a_pres: 'giudice',
};

// ------------------------------------------------------------------ aiuti
const ERR = new Set();
const sicuro = (id, f) => (...a) => { try { return f(...a); } catch (err) { if (!ERR.has(id)) { ERR.add(id); console.error(`a[${id}]: ${(err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err)}`); } } };
const SH = (a, b, set, A, B, ez, prep, o = {}) => { const id = `${a.toFixed(1)}-${b.toFixed(1)} ${set}`; sh(a, b, set, A, B, ez, sicuro(id, prep), o.post ? { ...o, post: sicuro(id + ' post', o.post) } : o); };
const K = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));
const pop = (t, t0, d = 0.4) => Math.max(0.001, E.outBack(K(t, t0, t0 + d)));
const FNT = (px, peso = 900) => M.font(px, peso, 'Sub');

// ------------------------------------------------------------------ gli oggetti (tutti in OGG con prefisso a_: film.js li toglie a ogni fotogramma, le inquadrature li rimettono con metti())
const TESTATE = ['IL QUOTIDIANO', 'LA CRONACA', 'IL SERALE', 'LA VOCE', 'IL PUNTO', 'L’ECO'];
const TITOLI = [
  ['SCANDALO!', 'Il gioco che fa discutere tutti', 'folla'], ['VIETARLO?', 'Polemica sul nuovo videogioco', 'scatola'], ['SOTTO ACCUSA', 'Le critiche non si fermano', 'uomo'],
  ['TUTTI NE PARLANO', 'Code davanti ai negozi', 'folla'], ['POLEMICA', 'Ora decide il tribunale', 'tribunale'], ['IL CASO', 'Se ne discute in Parlamento', 'schermo'],
  ['GIOCO SOTTO PROCESSO', 'Genitori in allarme', 'scatola'], ['CHE SCANDALO', 'Bufera sul videogioco', 'uomo'], ['ALLARME', 'Dibattito acceso', 'folla'], ['NE PARLA TUTTA LA CITTÀ', 'Il gioco fa discutere', 'schermo'],
  ['CAUSA IN TRIBUNALE', 'Il gioco finisce in aula', 'tribunale'], ['VIETATO?', 'Si decide la sorte del gioco', 'scatola'],
];
const PAG_VUOTA = '· · · ·';
export async function oggetti() {
  const O = OGG;
  O.a_cal = calendario(PAG_VUOTA, 0, 0);
  O.a_mart = martelletto();
  O.a_timbro = timbro('ACCUSA', { colore: '#B01818', larg: 0.1 });
  O.a_dossier = cartella('DOSSIER', { colore: '#C8A464' });
  O.a_causa = cartella('CAUSA', { colore: '#B8B8B0' });
  O.a_scatolone = scatoloneLicenziato();
  O.a_pied = piedistallo();
  O.a_bott = bottoneRosso();
  O.a_leggio = leggio();
  O.a_disco = disco(0.06);
  TITOLI.forEach(([t, s, f], i) => { O['a_g' + i] = giornale(t, { sotto: s, testata: TESTATE[i % TESTATE.length], data: ['GIOVEDÌ', 'VENERDÌ', 'SABATO', 'LUNEDÌ'][i % 4], foto: f, seme: 3 + i * 5, larg: 0.2, alto: 0.28 }); });
  for (let i = 0; i < TITOLI.length; i++) O['a_g' + i].rotation.order = 'YXZ';
  const cols = ['#E0407A', '#2AB8B0', '#F2A82A', '#6A4AE0', '#E04A2A', '#3A8AE0'];
  cols.forEach((c, i) => { O['a_sc' + i] = scatolaGioco(c, { titolo: '' }); });
  O.a_conto = pannello(0.9, 0.36, { sfondo: '#0C0E14', cornice: '#C9A24E' });
  O.a_dialogo = pannello(0.96, 0.46, { sfondo: '#101218', cornice: '#C9A24E', px: 1280 });
  O.a_frase = pannello(0.96, 0.46, { sfondo: '#F2EEE2', cornice: '#6A4A2A', px: 1280 });
  O.a_pub = pannello(0.7, 0.42, { sfondo: '#1A1020', cornice: '#C9A24E', px: 1024 });
  O.a_pub.disegna('pub', (c, ww, hh) => {
    const g = c.createLinearGradient(0, 0, ww, hh); g.addColorStop(0, '#2A0E3C'); g.addColorStop(1, '#8A1E5C'); c.fillStyle = g; c.fillRect(0, 0, ww, hh);
    c.save(); c.translate(ww * 0.2, hh * 0.5); for (let i = 0; i < 16; i++) { c.rotate(PI * 2 / 16); c.fillStyle = i % 2 ? 'rgba(255,220,120,0.20)' : 'rgba(255,220,120,0.05)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(ww, -hh * 0.13); c.lineTo(ww, hh * 0.13); c.closePath(); c.fill(); } c.restore();
    // il megafono
    c.save(); c.translate(ww * 0.13, hh * 0.52); const u = hh / 760; c.scale(u, u); c.fillStyle = '#F2EEE2'; c.strokeStyle = '#1A0A20'; c.lineWidth = 8; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-70, -34); c.lineTo(20, -34); c.lineTo(112, -96); c.lineTo(112, 96); c.lineTo(20, 34); c.lineTo(-70, 34); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#E04A2A'; c.beginPath(); c.moveTo(112, -96); c.lineTo(132, -108); c.lineTo(132, 108); c.lineTo(112, 96); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#FFD23F'; c.lineWidth = 10; c.lineCap = 'round'; for (const r of [150, 195, 240]) { c.beginPath(); c.arc(100, 0, r, -0.45, 0.45); c.stroke(); } c.restore();
    scrittaIn(c, 'PUBBLICITÀ', ww * 0.68, hh * 0.5, ww * 0.5, hh * 0.3, { colore: '#FFD23F', maxDim: hh * 0.36, contorno: '#1A0A20' });
  });
  O.a_banc = pilaBanconote(6);
}
// mette un oggetto in un set (scena) alla posizione data e lo accende
const metti = (n, scena, x, y, z, ry = 0, s = 1) => { const o = OGG[n]; if (!o) return null; scena.add(o); o.visible = true; o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); return o; };
const BAN = () => S.banco.scene;
const TAV = 0.42;

// un giornale che vola da `da` ad `a` tra t0 e t1 (arco, giri su sé stesso) e atterra piatto; prima di t0 non c'è
function giornaleVola(n, t, t0, t1, da, a, { ry1 = 0, giri = 1.5, arco = 0.3, scena = null } = {}) {
  const o = OGG[n]; if (!o || t < t0) return null; (scena || BAN()).add(o); o.visible = true;
  const k = clamp((t - t0) / Math.max(0.01, t1 - t0)), ke = E.outCubic(k), h = 4 * arco * k * (1 - k);
  o.position.set(lerp(da[0], a[0], ke), lerp(da[1], a[1], k) + h, lerp(da[2], a[2], ke)); o.scale.setScalar(1);
  o.rotation.set((1 - k) * 0.9, ry1 + (1 - k) * giri * 2 * PI, (1 - k) * 0.3); return o;
}
// i lampi dei fotografi (flash bianchi brevi a intervalli irregolari)
const lampi = (t) => { const x = Math.floor(t * 9), f = (t * 9) % 1; return M.hash01(x, 5) > 0.55 && f < 0.22 ? 0.45 * (1 - f / 0.22) : 0; };

// ============================================================================================================ HOOK (0 → 11,26)
// L'albergo (facciata 'hotel' di strada) sta a destra, centrato in z = −4,03, alto 8,3 m: la finestra accesa [3,2] è a (3,49 · 5,54 · −4,56).
function hook() {
  const fin = [3, 2], FIN = V(3.5, 5.5, -4.56);
  const kid = (t, f = {}, g = V(0.55, 0.6, -1.2)) => su('a_hacker', 'hotel', 'letto_bordo', { seduto: true, faccia: faccia('a_hacker', t, f), guarda: g });
  // 0 – 2,4 «Qualcuno di appena diciassette anni»: l'albergo di notte, la gru sale dall'ingresso fino alla finestra accesa
  SH(0, 2.4, 'strada', C_([-1.0, 0.5, -0.8], [3.3, 1.5, -4.2], 58), C_([-0.3, 3.0, -0.6], [3.5, 5.3, -4.5], 52), io, (t) => { S.strada.update(t, { modo: 'notte', facciata: 'hotel', finestra: fin }); });
  // 2,4 – 5,7 «ha rubato i filmati di GTA 6 da una camera d'albergo»: il ragazzo sul letto, il codice sulla TV
  SH(2.4, 5.7, 'hotel', C_([0.0, 1.0, 2.2], [-0.25, 0.7, -1.4], 50), C_([0.4, 0.95, 1.8], [-0.35, 0.65, -1.4], 48), io, (t) => { S.hotel.update(t, { tv: 'codice' }); kid(t, { bocca: parla(t, 2.6, 5.4, 'mezzo', 'piatta'), sopracciglia: 'giu' }); });
  // 5,7 – 7,6 «con la chiavetta della televisione»: la chiavetta in primo piano
  SH(5.7, 7.6, 'hotel', C_([1.45, 0.66, -0.4], [1.0, 0.62, -1.1], 30), C_([1.2, 0.66, -0.55], [0.85, 0.62, -1.1], 28), io, (t) => { S.hotel.update(t, { tv: 'codice' }); kid(t, { sopracciglia: 'giu' }); });
  // 7,6 – 9,2 «E la polizia sapeva benissimo»: fuori, l'auto della polizia davanti all'albergo, un agente guarda in su verso la finestra accesa
  SH(7.6, 9.2, 'strada', C_([-2.2, 0.6, -0.8], [2.4, 3.0, -4.4], 66), C_([-1.8, 0.7, -1.1], [2.6, 3.4, -4.4], 62), io, (t) => {
    S.strada.update(t, { modo: 'notte', facciata: 'hotel', finestra: fin, polizia: { p: [1.05, -4.8], ry: 0 } });
    sta('a_poli', S.strada.scene, 2.45, 0.07, -3.7, PI / 2, { faccia: faccia('a_poli', t, { sopracciglia: 'grosse' }), guarda: FIN });
  });
  // 9,2 – 11,26 «dov'era.»: dentro, i lampeggianti rosso e blu sul volto; il ragazzo, visto da dietro la tenda, guarda la finestra (la camera è tra la TV e il letto)
  SH(9.2, T0(1), 'hotel', C_([-0.05, 0.92, -0.95], [-1.0, 0.7, -0.2], 52), C_([-0.25, 0.9, -0.85], [-1.0, 0.7, -0.25], 48), io, (t) => {
    S.hotel.update(t, { tv: 'codice', polizia: 0.33 }); kid(t, { bocca: 'o', sopracciglia: 'preoccupate' }, V(-0.6, 0.9, -1.4));
  });
}

// ============================================================================================================ INTRODUZIONE (11,26 → 28,28)
function intro() {
  // 11,26 – 15,1 «ha venduto più di quattrocento milioni di copie»: il muro di scatole cresce, il contatore sale fino a 400.000.000
  SH(T0(1), 15.1, 'banco', C_([0, 0.75, 1.8], [0, 0.9, -2.4], 58), C_([0, 1.6, 0.8], [0, 1.6, -2.4], 64), io, (t) => { S.banco.update(t, { fondo: 'nero', muro: sm(11.4, 14.4, t), tavolo: 0 }); },
    { post: (ctx, t) => D.dato(ctx, t, 12.0, 15.1, { etichetta: 'VENDUTE', numero: fmtN(cifra(t, 12.0, wf('milioni', 1), 0, 400000000)), unita: 'COPIE' }) });
  // 15,1 – 17,8 «Ma quasi ogni capitolo è finito»: la luce vira al rosso, sul tavolo il martelletto, il leggio e un giornale (le tre cose che arrivano)
  SH(15.1, 17.8, 'banco', C_([0, 0.95, 2.4], [0, 0.6, 0], 42), C_([0, 0.8, 1.5], [0, 0.5, 0], 36), io, (t) => {
    S.banco.update(t, { fondo: 'rosso', muro: 1, luce: 1, raggio: 0 });
    metti('a_mart', BAN(), -0.42, TAV, 0.05, 0); OGG.a_mart.batti(0); metti('a_leggio', BAN(), 0.0, TAV, -0.1, 0, 1.4); metti('a_g0', BAN(), 0.4, TAV, 0.08, 0.35);
  }, { espo: 0.95 });
  // 17,8 – 18,7 «davanti a un giudice,»: il giudice dietro il tavolo, il martelletto batte sulla parola
  const tG = w('giudice', 1);
  SH(17.8, 18.7, 'banco', C_([0.3, 0.74, 1.35], [0, 0.62, -0.4], 36), C_([0.15, 0.72, 1.1], [0, 0.62, -0.4], 34), io, (t) => {
    S.banco.update(t, { fondo: 'grigio', muro: 0, luce: 0.8 });
    const kk = K(t, tG - 0.26, tG + 0.02); metti('a_mart', BAN(), -0.03, TAV, -0.36, 0); OGG.a_mart.batti(kk);
    su('a_giudice', 'banco', 'dietro', { faccia: faccia('a_giudice', t, { sopracciglia: 'grosse' }), mira: { D: { p: V(-0.12, TAV + 0.075 + 0.02 * (1 - kk), -0.36), forma: 'pugno' } } });
  });
  // 18,7 – 19,7 «a dei politici»: la senatrice al leggio, i flash dei fotografi
  SH(18.7, 19.7, 'banco', C_([0.25, 0.8, 1.15], [0, 0.74, -0.5], 36), C_([0.05, 0.78, 0.9], [0, 0.76, -0.5], 34), io, (t) => {
    S.banco.update(t, { fondo: 'notte', muro: 0, luce: 0.9 });
    metti('a_leggio', BAN(), 0, TAV, -0.3, 0);
    su('a_senatrice', 'banco', 'dietro', { faccia: faccia('a_senatrice', t, { bocca: parla(t, 18.85, 19.7), sopracciglia: 'su' }), mira: { S: { p: V(-0.08, 0.66, -0.35), forma: 'aperta' }, D: { p: V(0.08, 0.66, -0.35), forma: 'aperta' } } });
  }, { bianco: lampi });
  // 19,7 – 21,0 «o sulle prime pagine.»: i giornali volano sul tavolo e atterrano uno dopo l'altro
  const SPOT = [[-0.4, 0.25, 0.1], [0.35, -0.35, -0.2], [-0.05, 0.1, 0.35], [0.3, 0.45, -0.1], [-0.3, -0.3, 0.2], [0.05, -0.1, -0.3], [-0.55, -0.1, 0.5], [0.55, 0.1, -0.5]];
  const sparsi = (t, t0, quanti = 8) => SPOT.slice(0, quanti).forEach(([x, z, ry], i) => giornaleVola('a_g' + i, t, t0 + i * 0.11, t0 + 0.45 + i * 0.11, [(i % 2 ? 1 : -1) * 1.0, 0.95 + 0.06 * i, 1.3], [x, TAV + 0.004 + i * 0.004, z], { ry1: ry }));
  SH(19.7, 21.0, 'banco', C_([0, 0.95, 1.15], [0, 0.42, 0], 48), C_([0.1, 0.8, 0.95], [0, 0.45, 0], 44), io, (t) => { S.banco.update(t, { fondo: 'bordo', muro: 0 }); sparsi(t, 19.7); });
  // 21,0 – 22,0 «Tra scandali,»: dall'alto i giornali si aprono a ventaglio, in cima «SCANDALO!»
  SH(21.0, 22.0, 'banco', C_([0, 1.55, 0.45], [0, 0.42, 0.0], 42), C_([0, 1.3, 0.35], [0, 0.42, 0], 40), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 }); const a = sm(21.0, 21.55, t);
    for (let i = 0; i < 8; i++) { const ang = (i - 3.5) * 0.3 * a, o = metti('a_g' + (7 - i), BAN(), Math.sin(ang) * 0.5, TAV + 0.004 * (i + 1), 0.22 - Math.cos(ang) * 0.3, -ang); if (o) o.rotation.set(0, -ang, 0); }
  });
  // 22,0 – 23,1 «accuse di violenza»: il timbro «ACCUSA» cala sulla cartella alla parola «violenza»
  const tV = w('violenza', 1);
  SH(22.0, 23.1, 'banco', C_([0.1, 0.8, 0.55], [0, 0.45, 0], 36), C_([0.05, 0.7, 0.45], [0, 0.45, 0], 34), io, (t) => {
    S.banco.update(t, { fondo: 'rosso', muro: 0 }); metti('a_dossier', BAN(), 0, TAV, 0, 0.08);
    const tb = metti('a_timbro', BAN(), 0, TAV + 0.0097, -0.07, 0.08); tb.premi(t < tV ? clamp((t - (tV - 0.3)) / 0.3) : 1 - clamp((t - (tV + 0.12)) / 0.3)); tb.impronta.visible = t > tV;
  });
  // 23,1 – 24,15 «e licenziamenti,»: lo scatolone di chi se ne va
  SH(23.1, 24.15, 'banco', C_([0.3, 1.0, 0.75], [0, 0.5, 0], 38), C_([0.15, 0.95, 0.55], [0, 0.5, 0], 36), io, (t) => { S.banco.update(t, { fondo: 'grigio', muro: 0 }); metti('a_scatolone', BAN(), 0, TAV, 0, 0.35); });
  // 24,15 – 28,28 «questo è il lato oscuro di GTA.»: lenta spinta su un piedistallo nero e vuoto (il titolo, al centro, lo disegna la regia da 25,0 a 28,3)
  SH(24.15, T0(2), 'banco', C_([0, 0.62, 1.9], [0, 0.8, 0], 40), C_([0, 0.58, 1.2], [0, 0.84, 0], 36), io, (t) => { S.banco.update(t, { fondo: 'nero', muro: 0, tavolo: 0, luce: 0.6 }); metti('a_pied', BAN(), 0, 0, 0, 0); });
}

// ============================================================================================================ CAP.1 — Dundee 1997 (28,28 → 61,6)
function cap1() {
  const tF = w('1997', 2), tG = w('Grand', 2);
  // 28,28 – 31,9 «Il primo Grand Theft Auto esce nel 1997»: sul banco un calendario senza anno, la scatola rosa del gioco spunta, a «1997» la pagina vola via
  SH(T0(2), 31.9, 'banco', C_([0.3, 0.66, 0.85], [0, 0.52, 0], 34), C_([0.1, 0.62, 0.64], [0, 0.52, 0], 32), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 });
    const c = metti('a_cal', BAN(), 0.06, TAV, 0, -0.12), dopo = t >= tF - 0.1;
    c.imposta(dopo ? 1997 : PAG_VUOTA, 0, dopo ? 1997 : 0); c.volta(K(t, tF - 0.1, tF + 0.45), PAG_VUOTA, 0, 0);
    metti('a_sc0', BAN(), -0.17, TAV, 0.0, 0.2, pop(t, tG));
  });
  // 31,9 – 34,35 «uno studio … sviluppa un gioco»: lo studio, tre sviluppatori al lavoro
  const DEV = [['a_dev1', 'sedia1', -1.35], ['a_dev2', 'sedia2', -0.35], ['a_dev3', 'sedia3', 0.65]];
  const dev = (t, i, f = {}) => { const [n, anc, x] = DEV[i], ty = 0.012 * Math.sin(t * 15 + i * 2.3); su(n, 'studio97', anc, { seduto: true, faccia: faccia(n, t, f), mira: { S: { p: V(x - 0.06, 0.46 + ty, -1.18), forma: 'aperta' }, D: { p: V(x + 0.06, 0.46 - ty, -1.18), forma: 'aperta' } }, guarda: V(x, 0.6, -1.3) }); };
  const studio = (t) => { S.studio97.update(t, { luce: 1, monitor: 1 }); [0, 1, 2].forEach((i) => dev(t, i, { sopracciglia: i === 1 ? 'su' : 'giu' })); };
  SH(31.9, 34.35, 'studio97', C_([0.1, 1.0, 2.3], [0, 0.75, -1.4], 50), C_([-0.2, 0.95, 1.7], [0, 0.72, -1.4], 46), io, studio);
  // 34,35 – 36,35 «rapine e inseguimenti»: sul monitor a tubo la fuga vista dall'alto
  SH(34.35, 36.35, 'studio97', C_([-0.85, 0.8, -0.6], [-0.35, 0.64, -1.42], 30), C_([-0.8, 0.78, -0.7], [-0.35, 0.64, -1.42], 30), io, studio);
  // 36,35 – 37,4 «visto dall'alto»: la fuga vista davvero dall'alto, il taxi e la polizia dietro
  SH(36.35, 37.4, 'strada', C_([0, 9.5, -1.2], [0, 0, -6], 46), C_([0, 8.5, -2.5], [0, 0, -7], 46), io, (t) => {
    const k = K(t, 36.35, 37.4); S.strada.update(t, { modo: 'giorno', facciata: 'negozi', taxi: { p: [-0.7, lerp(-3, -8.5, k)], ry: PI }, polizia: { p: [-0.7, lerp(-1.4, -6.9, k)], ry: PI } });
  });
  // 37,4 – 39,25 «E alla vigilia dell'uscita»: la scatola chiusa gira nella luce viola
  SH(37.4, 39.25, 'banco', C_([0.4, 0.62, 0.62], [0, 0.52, 0], 34), C_([-0.35, 0.6, 0.62], [0, 0.52, 0], 30), io, (t) => {
    S.banco.update(t, { fondo: 'viola', muro: 0 }); metti('a_sc0', BAN(), 0, TAV, 0, 0.75 * Math.sin((t - 37.4) * 1.5), 1.4);
  });
  // 39,25 – 42,55 «la Camera dei Lord discusse se vietarne la vendita»: i Lord seduti, uno si alza e parla
  const LORD = [['a_lord1', 'sx0_4'], ['a_lord2', 'dx0_5'], ['a_lord3', 'sx1_6'], ['a_lord4', 'dx2_3'], ['a_lord5', 'sx2_2'], ['a_lord6', 'dx1_7'], ['a_lord7', 'sx0_7'], ['a_lord8', 'dx0_2'], ['a_lord9', 'sx1_2'], ['a_lord10', 'dx2_6']];
  const lord = (t, quale = -1, f = {}) => {
    S.lord.update(t, {});
    su('a_pres', 'lord', 'woolsack', { seduto: true, faccia: faccia('a_pres', t, { sopracciglia: 'grosse' }), guarda: quale >= 0 ? V(-1.2, 0.75, -0.34) : V(0, 0.7, 2.0) });
    LORD.forEach(([n, a], i) => { const inPiedi = i === quale; su(n, 'lord', inPiedi ? a + '_su' : a, { seduto: !inPiedi, faccia: faccia(n, t, inPiedi ? f : { sopracciglia: i % 3 === 0 ? 'preoccupate' : 'giu' }), guarda: inPiedi ? V(0, 0.8, -1.95) : V(quale >= 0 ? -1.2 : 0, 0.75, quale >= 0 ? -0.34 : -0.8) }); });
  };
  SH(39.25, 40.5, 'lord', C_([0, 0.85, 2.7], [0, 0.7, -2], 50), C_([0.3, 0.9, 2.3], [0, 0.7, -2], 48), io, (t) => lord(t));
  SH(40.5, 42.55, 'lord', C_([0.9, 0.95, -1.3], [-1.2, 0.75, -0.3], 36), C_([0.7, 0.9, -1.0], [-1.2, 0.78, -0.3], 34), io, (t) => lord(t, 0, { bocca: parla(t, 40.6, 42.4, 'aperta', 'piatta'), sopracciglia: 'grosse' }));
  // 42,55 – 44,7 «Secondo i suoi creatori … il clamore»: i creatori accanto a una pila di giornali
  const giorn = (t, n = 5, z0 = 0.15) => { for (let i = 0; i < n; i++) metti('a_g' + (i + 1), BAN(), -0.45 + i * 0.22, TAV + 0.003 * i, z0 + 0.07 * (i % 2), 0.12 * (i - 2)); };
  SH(42.55, 44.7, 'banco', C_([0, 0.85, 2.2], [0, 0.6, -0.4], 46), C_([0, 0.8, 1.7], [0, 0.6, -0.4], 42), io, (t) => {
    S.banco.update(t, { fondo: 'notte', muro: 0 }); giorn(t);
    su('a_dev1', 'banco', 'dietro_s', { faccia: faccia('a_dev1', t, { bocca: parla(t, 42.7, 44.5), sopracciglia: 'preoccupate' }), mira: { S: { p: V(-0.38, 0.6, -0.4), forma: 'aperta' } } });
    su('a_dev2', 'banco', 'dietro_d', { faccia: faccia('a_dev2', t, { sopracciglia: 'giu' }) });
  });
  // 44,7 – 47,0 «fu orchestrato»: una sola persona che dirige i giornali come un'orchestra
  const dirige = (t) => { const a = t * 2.4; return { S: { p: V(0.3 + 0.1 * Math.sin(a), 0.82 + 0.12 * Math.cos(a * 1.3), -0.38), forma: 'aperta' }, D: { p: V(-0.3 - 0.1 * Math.sin(a + 1), 0.82 + 0.12 * Math.cos(a * 1.1 + 1), -0.38), forma: 'aperta' } }; };
  SH(44.7, 47.0, 'banco', C_([0, 0.8, 2.2], [0, 0.75, -0.6], 46), C_([0.15, 0.85, 1.8], [0, 0.75, -0.6], 42), io, (t) => {
    S.banco.update(t, { fondo: 'viola', muro: 0, luce: 0.9 });
    su('a_pr', 'banco', 'dietro', { faccia: faccia('a_pr', t, { bocca: 'sorrisone', sopracciglia: 'alzate' }), mira: dirige(t) });
    for (let i = 0; i < 6; i++) { const ang = t * 1.7 + i * PI / 3, o = metti('a_g' + (i + 2), BAN(), Math.sin(ang) * 0.62, 0.62 + 0.1 * Math.sin(ang * 2 + i), -0.62 + Math.cos(ang) * 0.4); if (o) o.rotation.set(PI / 2, ang, 0); }
  });
  // 47,0 – 49,5 «una persona: Max Clifford»: lui solo, col nome sopra la testa
  const nomePR = (ctx, t) => pill(ctx, 'a_pr', 'Max Clifford', 48.3, 50.3, t);
  SH(47.0, 49.5, 'banco', C_([0.45, 0.62, 1.7], [0, 0.65, -0.6], 38), C_([0.2, 0.7, 1.45], [0, 0.7, -0.6], 36), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 });
    su('a_pr', 'banco', 'dietro', { faccia: faccia('a_pr', t, { bocca: 'ghigno', sopracciglia: 'su' }), mira: { S: { p: V(0.2, 0.62, -0.4), forma: 'aperta' } } });
  }, { post: nomePR });
  // 49,5 – 51,6 «un esperto di pubblicità»: accanto a lui un cartellone pubblicitario
  SH(49.5, 51.6, 'banco', C_([-0.2, 0.8, 2.0], [0.1, 0.7, -0.5], 44), C_([0.0, 0.85, 1.7], [0.1, 0.7, -0.5], 42), io, (t) => {
    S.banco.update(t, { fondo: 'viola', muro: 0, luce: 0.9 }); metti('a_pub', BAN(), 0.5, 0.72, -0.3, -0.18, 0.8 * pop(t, 49.9, 0.35));
    su('a_pr', 'banco', 'dietro', { faccia: faccia('a_pr', t, { bocca: 'sorrisone', sopracciglia: 'alzate' }), mira: { S: { p: V(0.36, 0.7, -0.36), forma: 'aperta' } } });
  }, { post: nomePR });
  // 51,6 – 53,45 «l'editore l'aveva ingaggiato»: il dirigente dell'editore stringe la mano a Clifford, in mezzo i soldi
  SH(51.6, 53.45, 'banco', C_([0, 0.85, 2.2], [0, 0.6, -0.5], 44), C_([0.1, 0.8, 1.6], [0, 0.6, -0.5], 40), io, (t) => {
    S.banco.update(t, { fondo: 'oro', muro: 0 }); metti('a_banc', BAN(), 0, TAV, -0.3, 0);
    const sd = (K(t, 52.6, 53.0) + 0.0), mano = V(0, 0.62 + 0.015 * Math.sin(t * 9) * K(t, 52.9, 53.4), -0.62);
    su('a_dir', 'banco', 'dietro_s', { ry: PI / 2 - 0.25, faccia: faccia('a_dir', t, { sopracciglia: 'su', bocca: 'sorriso' }), mira: { D: { p: mano, forma: 'aperta' } } });
    su('a_pr', 'banco', 'dietro_d', { ry: -PI / 2 + 0.25, faccia: faccia('a_pr', t, { bocca: 'sorrisone', sopracciglia: 'su' }), mira: { D: { p: mano, forma: 'aperta' } } });
  });
  // 53,45 – 56,1 «per ottenere pubblicità gratuita»: i giornali piovono sul tavolo, dietro il muro di scatole cresce
  const PIO = [[-0.45, 0.1, 0.3], [0.4, -0.2, -0.2], [0.0, 0.25, 0.9], [-0.2, -0.3, -0.5], [0.3, 0.2, 0.6], [-0.5, 0.35, 0.2], [0.55, 0.05, 0.0], [-0.1, -0.1, 0.3], [0.2, 0.4, -0.4], [-0.35, 0.0, 0.7], [0.1, -0.35, 0.1], [0.45, 0.3, -0.7]];
  SH(53.45, 56.1, 'banco', C_([0, 0.95, 1.5], [0, 0.45, -0.1], 46), C_([0, 1.2, 2.3], [0, 0.55, -0.4], 52), io, (t) => {
    S.banco.update(t, { fondo: 'rosso', muro: sm(53.6, 56.0, t) });
    PIO.forEach(([x, z, ry], i) => giornaleVola('a_g' + i, t, 53.5 + i * 0.16, 53.5 + i * 0.16 + 0.45, [x * 1.6, 1.4, z * 1.5 + 0.3], [x, TAV + 0.004 + i * 0.004, z], { ry1: ry, giri: 1, arco: 0.2 }));
  });
  // 56,1 – 58,5 «Fu lo scandalo di GTA»: un giornale gigante piomba sul tavolo alla parola «scandalo»
  const tS = w('scandalo', 2);
  SH(56.1, 58.5, 'banco', C_([0.1, 0.72, 1.2], [0, 0.45, 0], 44), C_([0.0, 0.6, 0.9], [0, 0.45, 0], 38), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 }); const k = K(t, tS - 0.3, tS), g = OGG.a_g0; BAN().add(g); g.visible = true; g.scale.setScalar(2.2);
    g.position.set(0, lerp(1.0, TAV + 0.004, E.inCubic(k)), 0); g.rotation.set(lerp(0.5, 0, E.inCubic(k)), 0.15 * (1 - k), 0);
    for (let i = 1; i < 7; i++) giornaleVola('a_g' + i, t, tS + 0.1 + i * 0.1, tS + 0.1 + i * 0.1 + 0.35, [(i % 2 ? 1 : -1) * 1.1, 0.9, 1.0], [(i - 3.5) * 0.16, TAV + 0.0005 + i * 0.001, 0.38 + 0.07 * (i % 3)], { ry1: (i - 3) * 0.1 });
  }, { scuoti: [tS, 0.4, 0.03] });
  // 58,5 – 61,6 «Non sarebbe stato l'ultimo»: le pagine del calendario volano via una dopo l'altra, dal 1997 al 2003
  const tA = 58.6, DUR = 0.5, NF = 5, pag = (j) => (j <= 0 ? 1997 : j >= NF ? 2003 : PAG_VUOTA);
  SH(58.5, T0(3), 'banco', C_([0.22, 0.62, 0.72], [0, 0.52, 0], 34), C_([0.1, 0.6, 0.55], [0, 0.52, 0], 30), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 });
    const c = metti('a_cal', BAN(), 0.06, TAV, 0, -0.12), idx = Math.floor((t - tA) / DUR), cur = clamp(idx + 1, 0, NF);
    c.imposta(pag(cur), 0, 0); if (idx >= 0 && idx < NF) c.volta(K(t - tA - idx * DUR, 0, DUR * 0.85), pag(cur - 1), 0, 0); else c.volta(0);
  });
}

// ============================================================================================================ CAP.2 — Vice City 2003 (61,6 → 78,96)
// pannello del dialogo: parole segnaposto a macchina da scrivere, poi le barre nere (la frase vera non si stampa mai)
const LINEE = [[5, 4, 6, 3], [4, 6, 5], [3, 5, 4, 6, 2]];
function disegnaDialogo(c, ww, hh, nP, kB) {
  c.fillStyle = '#101218'; c.fillRect(0, 0, ww, hh);
  c.fillStyle = '#C9A24E'; c.font = FNT(hh * 0.085); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('DIALOGO', ww * 0.05, hh * 0.13);
  c.strokeStyle = 'rgba(201,162,78,0.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ww * 0.05, hh * 0.22); c.lineTo(ww * 0.95, hh * 0.22); c.stroke();
  let n = 0; const u = ww * 0.026, gap = ww * 0.02;
  LINEE.forEach((li, r) => {
    const y = hh * (0.38 + r * 0.2), h2 = hh * 0.1, x0 = ww * 0.06; let x = x0;
    li.forEach((len) => { const wd = len * u; if (n < nP) { c.fillStyle = '#7A8196'; c.beginPath(); c.roundRect(x, y - h2 / 2, wd, h2, h2 * 0.3); c.fill(); } n++; x += wd + gap; });
    const xe = x - gap, kb = clamp(kB * 1.6 - r * 0.3);
    if (kb > 0) { c.fillStyle = '#000'; c.fillRect(x0 - 6, y - h2 * 0.7, (xe - x0 + 12) * kb, h2 * 1.4); c.strokeStyle = '#E8E8EC'; c.lineWidth = 3; c.strokeRect(x0 - 6, y - h2 * 0.7, (xe - x0 + 12) * kb, h2 * 1.4); }
  });
}
// pannello della frase cambiata: la vecchia (barre nere) cancellata con un tratto rosso, la nuova (blocchi verdi) con la spunta
function disegnaFrase(c, ww, hh, kS, kN) {
  c.fillStyle = '#F2EEE2'; c.fillRect(0, 0, ww, hh);
  c.fillStyle = '#6A4A2A'; c.font = FNT(hh * 0.085); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('FRASE', ww * 0.05, hh * 0.13);
  c.strokeStyle = 'rgba(106,74,42,0.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ww * 0.05, hh * 0.22); c.lineTo(ww * 0.95, hh * 0.22); c.stroke();
  const y1 = hh * 0.42, h2 = hh * 0.12;
  c.fillStyle = '#111'; c.fillRect(ww * 0.06, y1 - h2 / 2, ww * 0.42, h2); c.fillRect(ww * 0.51, y1 - h2 / 2, ww * 0.43, h2);
  if (kS > 0) { c.strokeStyle = '#D01818'; c.lineWidth = hh * 0.05; c.lineCap = 'round'; c.beginPath(); c.moveTo(ww * 0.05, y1 + h2 * 0.45); c.lineTo(ww * (0.05 + 0.9 * kS), y1 + h2 * 0.45 - h2 * 0.9 * kS); c.stroke(); }
  if (kN > 0) {
    const y2 = hh * 0.74; let x = ww * 0.06; [0.15, 0.1, 0.17, 0.12, 0.16].forEach((l, i) => { c.globalAlpha = clamp(kN * 3 - i * 0.45); c.fillStyle = '#2E8A5A'; c.beginPath(); c.roundRect(x, y2 - h2 / 2, ww * l, h2, h2 * 0.3); c.fill(); x += ww * (l + 0.02); }); c.globalAlpha = 1;
    if (kN > 0.55) { const a = clamp((kN - 0.55) * 4); c.strokeStyle = '#1E9A4A'; c.lineWidth = hh * 0.06; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(ww * 0.84, y2); c.lineTo(ww * (0.84 + 0.03 * a), y2 + h2 * 0.5 * a); if (a > 0.5) c.lineTo(ww * (0.87 + 0.07 * (a - 0.5) * 2), y2 - h2 * 0.7 * (a - 0.5) * 2 + h2 * 0.5); c.stroke(); }
  }
}
function cap2() {
  // 61,6 – 64,1 «Nel 2003 uscì Vice City»: lo stesso calendario ora segna 2003, la scatola azzurra spunta
  SH(T0(3), 64.1, 'banco', C_([0.22, 0.62, 0.72], [0, 0.52, 0], 34), C_([0.06, 0.6, 0.52], [0, 0.52, 0], 30), io, (t) => {
    S.banco.update(t, { fondo: 'notte', muro: 0 });
    metti('a_cal', BAN(), 0.06, TAV, 0, -0.12).imposta(2003, 0, 0); OGG.a_cal.volta(0); metti('a_sc1', BAN(), -0.17, TAV, 0.0, 0.2, pop(t, w('Vice', 3) - 0.1));
  });
  // 64,1 – 66,4 «alcune comunità di New York»: grattacieli, un taxi che arriva
  SH(64.1, 66.4, 'strada', C_([0, 1.0, 4.0], [0, 2.0, -10], 44), C_([0.6, 1.4, 2.8], [0, 2.4, -10], 46), io, (t) => {
    const k = K(t, 64.1, 66.4); S.strada.update(t, { modo: 'giorno', facciata: 'grattacieli', taxi: { p: [-1.0, lerp(-18, -2, k)], ry: 0 } });
  });
  // 66,4 – 68,25 «e della Florida protestarono»: villette con le palme, la gente con i cartelli (STOP, NO!, BASTA)
  SH(66.4, 68.25, 'strada', C_([0, 1.0, 3.5], [0, 1.1, -10], 42), C_([0, 1.1, 1.5], [0, 1.2, -10], 40), io, (t) => { S.strada.update(t, { modo: 'giorno', facciata: 'villette', palme: true, folla: 0.8 * sm(66.4, 67.4, t) + 0.0, cartelli: true }); });
  // 68,25 – 72,25 «un dialogo che invitava a uccidere gli haitiani»: il testo si scrive e viene subito oscurato (mai stampato)
  SH(68.25, 72.25, 'banco', C_([0, 0.74, 1.75], [0, 0.68, -0.15], 34), C_([0, 0.72, 1.4], [0, 0.68, -0.15], 32), io, (t) => {
    S.banco.update(t, { fondo: 'nero', muro: 0 }); const nP = clamp(Math.floor((t - 68.5) / 0.17), 0, 12), kB = K(t, 70.18, 70.75);
    OGG.a_dialogo.disegna(`${nP}|${Math.round(kB * 24)}`, (c, ww, hh) => disegnaDialogo(c, ww, hh, nP, kB)); metti('a_dialogo', BAN(), 0, 0.68, -0.15, 0);
  });
  // 72,25 – 74,0 «Ci furono manifestazioni»: la folla con i cartelli viene avanti, la camera ci entra
  SH(72.25, 74.0, 'strada', C_([0, 0.9, 3.5], [0, 0.9, -10], 40), C_([0, 1.0, -1.0], [0, 1.0, -10], 42), io, (t) => { S.strada.update(t, { modo: 'giorno', facciata: 'negozi', folla: 1, cartelli: true }); });
  // 74,0 – 75,05 «e una causa»: la cartella della causa e il martelletto che batte
  const tC = w('causa', 3);
  SH(74.0, 75.05, 'banco', C_([0.3, 0.7, 0.8], [0, 0.45, 0], 36), C_([0.15, 0.6, 0.6], [0, 0.45, 0], 32), io, (t) => {
    S.banco.update(t, { fondo: 'grigio', muro: 0 }); metti('a_causa', BAN(), 0.04, TAV, -0.04, 0.1); metti('a_mart', BAN(), -0.04, TAV, 0.2, 0.1); OGG.a_mart.batti(K(t, tC - 0.26, tC + 0.02));
  });
  // 75,05 – 78,96 «Take-Two accettò di cambiare quella frase nelle copie successive»: il dirigente cancella la frase e ne scrive una nuova
  const tTk = w('Take-Two', 3);
  SH(75.05, T0(4), 'banco', C_([0.0, 0.8, 2.0], [0, 0.7, -0.3], 42), C_([0.05, 0.78, 1.6], [0, 0.72, -0.3], 38), io, (t) => {
    S.banco.update(t, { fondo: 'ghiaccio', muro: 0 });
    const kS = K(t, 76.3, 77.0), kN = K(t, 77.28, 77.9); OGG.a_frase.disegna(`${Math.round(kS * 20)}|${Math.round(kN * 20)}`, (c, ww, hh) => disegnaFrase(c, ww, hh, kS, kN)); metti('a_frase', BAN(), -0.2, 0.74, -0.3, 0, 0.7);
    const sx = lerp(-0.52, 0.12, kS), sy = lerp(0.76, 0.8, kS), pen = kS > 0 && kS < 1;
    su('a_dir3', 'banco', 'dietro_d', { faccia: faccia('a_dir3', t, { bocca: parla(t, 75.5, 78.6), sopracciglia: kN > 0 ? 'su' : 'giu' }), mira: { D: { p: V(pen ? sx : 0.1, pen ? sy : 0.6, -0.3), forma: 'pugno' } } });
  }, { post: (ctx, t) => pill(ctx, 'a_dir3', 'Take-Two', tTk - 0.05, 76.3, t) });
}

// ============================================================================================================ LOOP 1 — il disco di San Andreas (78,96 → 87,38)
function loop1() {
  // 78,96 – 81,9 «Ma lo scandalo più grande era nascosto»: nel buio un disco che gira
  const disc = (t, y, tilt, s = 1) => { const o = metti('a_disco', BAN(), 0, y, 0, 0, s); o.rotation.set(tilt, 0, 0); o.disco.rotation.z = t * 3.5; return o; };
  SH(T0(4), 81.9, 'banco', C_([0.45, 0.6, 0.7], [0, 0.55, 0], 32), C_([-0.3, 0.64, 0.55], [0, 0.55, 0], 30), io, (t) => { S.banco.update(t, { fondo: 'bordo', muro: 0, luce: 0.7 }); disc(t, TAV + 0.1 + 0.008 * Math.sin(t * 2), 1.0, 1.6); });
  // 81,9 – 83,4 «nel disco di San Andreas»: la camera si avvicina al disco
  SH(81.9, 83.4, 'banco', C_([0.1, 0.58, 0.5], [0, 0.55, 0], 28), C_([0.02, 0.56, 0.3], [0, 0.55, 0], 24), io, (t) => { S.banco.update(t, { fondo: 'rosso', muro: 0, luce: 0.7 }); disc(t, TAV + 0.1, 1.15, 1.6); });
  // 83,4 – 85,1 «E bastò un appassionato»: l'appassionato (il modder) col disco in mano
  const tAcc = w('accenderlo', 4);
  SH(83.4, 85.1, 'banco', C_([0, 0.85, 2.0], [0, 0.62, -0.4], 42), C_([0, 0.8, 1.6], [0, 0.65, -0.4], 38), io, (t) => {
    S.banco.update(t, { fondo: 'viola', muro: 0 }); const m = V(-0.12, 0.72 + 0.03 * Math.sin(t * 2.4), -0.34);
    su('a_mod', 'banco', 'dietro', { faccia: faccia('a_mod', t, { bocca: 'sorriso', sopracciglia: 'su' }), mira: { D: { p: m, forma: 'pugno' } } });
    const o = metti('a_disco', BAN(), m.x - 0.0, m.y + 0.02, m.z + 0.04, 0, 1.0); o.rotation.set(PI / 2 - 0.2, 0, 0); o.disco.rotation.z = t * 3;
  });
  // 85,1 – 87,38 «per accenderlo»: il bottone rosso, la mano lo preme alla parola, un lampo bianco
  SH(85.1, T0(5), 'banco', C_([0.15, 0.78, 1.5], [0, 0.55, -0.3], 38), C_([0.05, 0.7, 1.1], [0, 0.5, -0.3], 34), io, (t) => {
    S.banco.update(t, { fondo: 'bordo', muro: 0 }); const kp = K(t, tAcc - 0.12, tAcc + 0.04), b = metti('a_bott', BAN(), -0.1, TAV, -0.4, 0, 1.2); b.premi(kp); b.luce(K(t, tAcc, tAcc + 0.2));
    su('a_mod', 'banco', 'dietro', { dz: 0.08, faccia: faccia('a_mod', t, { bocca: t > tAcc ? 'aperta' : 'sorriso', sopracciglia: 'su' }), mira: { D: { p: V(-0.1, TAV + lerp(0.2, 0.05, E.inCubic(kp)), -0.4), forma: 'pugno' } } });
  }, { bianco: (t) => (t < tAcc ? 0 : Math.max(0, 1 - (t - tAcc) / 0.55)) });
}

export function eventi() {}
export function inquadrature() {
  luogo(T0(2), T0(3), 'Dundee · Londra', 1997);
  luogo(T0(3), T0(4), 'New York · Florida', 2003);
  hook(); intro(); cap1(); cap2(); loop1();
}
