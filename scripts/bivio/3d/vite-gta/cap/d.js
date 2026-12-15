// cap/d.js — gruppo D: Cap.9 (hotel 2022 → rilascio 2026), Cap.10 (licenziamenti 2025), Cap.11 (debutto di GTA 6, 19/11/2026) e la chiusura
// (titolo, domanda, commenti, iscriviti, scheda finale): dalla riga 14 (R(14) − 0,2 ≈ 330,16 s) fino alla fine del film (454,0 s). Nessun buco: ogni
// inquadratura arriva fino all'inizio della successiva. Regole: camera sempre in movimento, personaggi interi, primi piani solo sugli oggetti,
// numeri e date a schermo solo quando li dice la voce, nessuna violenza esplicita, nessun marchio vero.
import * as H from '../regia.js';
import {
  SETS as SD, TONO as TD, FILL as FD, ESPO as ED,
  creaManette, creaTessera, creaScatolone, creaCartellina, creaMegafono, creaCartello, creaBusta, creaValigetta, creaTrofeo, creaCoriandoli, creaSportiva, creaTorreSoldi, creaPortatile, creaNegozio, creaIcona,
} from '../sets/gta_d.js';
import { setStrada, setBanco, pilaBanconote, banconota, timbro, calendario, scatolaGioco } from '../sets/gta_a.js';
import { setTribunale, setPodio, TONO as TB, FILL as FB, ESPO as EB } from '../sets/gta_b.js';
import { neon, folla, postiFolla } from '../sets/aiuti.js';
import * as CAP_A from './a.js';
import * as CAP_B from './b.js';

const { sh, C_, io, svelto, out, lin, S, P, OGG, PI, V, su, sta, siede, faccia, bocca, parla, pill, D, M, THREE, clamp, lerp, sm, rg, fmtN, cifra, schermo, inMano, cammina, braccia, dondola, PRIMA, luogo } = H;
const E = M.E;
const w = H.w;
// il primo nome che esiste davvero nel cast (se un personaggio non è ancora arrivato si ripiega sul successivo)
const nm = (...c) => c.find((n) => P[n]) || c[c.length - 1];

// ------------------------------------------------------------------ i set: quelli miei più gli alias dei condivisi (si usano quelli dei proprietari se già registrati, se no una copia mia)
export const SETS = {
  ...SD,
  strada_d: async () => S.strada || await setStrada(),
  banco_d: async () => S.banco || await setBanco(),
  tribunale_d: async () => S.tribunale || await setTribunale(),
  podio_d: async () => S.podio || await setPodio(),
};
const da = (m, tab, nome, fb) => (m && m[tab] && m[tab][nome]) || fb;
export const TONO = { ...TD,
  strada_d: da(CAP_A, 'TONO', 'strada', { ombre: '#10182A', luci: '#FFE4C0', forza: 0.14 }),
  banco_d: da(CAP_A, 'TONO', 'banco', { ombre: '#0A0610', luci: '#FFE0C0', forza: 0.14 }),
  tribunale_d: da(CAP_B, 'TONO', 'tribunale', { ombre: '#1C1410', luci: '#FFE6BE', forza: 0.1 }),
  podio_d: TB.podio };
export const FILL = { ...FD, strada_d: da(CAP_A, 'FILL', 'strada', 0.7), banco_d: da(CAP_A, 'FILL', 'banco', 0.5), tribunale_d: da(CAP_B, 'FILL', 'tribunale', 1.5), podio_d: FB.podio };
export const ESPO = { ...ED, strada_d: da(CAP_A, 'ESPO', 'strada', 1.15), banco_d: da(CAP_A, 'ESPO', 'banco', 1.15), tribunale_d: da(CAP_B, 'ESPO', 'tribunale', 1.1), podio_d: EB.podio };
export const GUE = ['albergo', 'ufficio', 'lavoro'];
export const NOMI = {
  h_lapsus3: ['gente_a', { colori: { maglia: '#22262F', capelli: '#15110E' } }],            // il terzo del gruppo di hacker (felpa scura col cappuccio)
};

// ------------------------------------------------------------------ gli oggetti (tutti in H.OGG con prefisso d_: film.js li stacca a ogni fotogramma, qui si rimettono nel set giusto)
export async function oggetti() {
  const O = OGG;
  O.d_manette = creaManette(); O.d_tessera = creaTessera(); O.d_portatile = creaPortatile();
  O.d_valigetta = creaValigetta(pilaBanconote);
  O.d_calendario = calendario(23, 11, 2026);
  O.d_torre5 = creaTorreSoldi(pilaBanconote, 30, 2);                                        // i cinque milioni (Cap.9)
  O.d_neonGta = neon('GTA 6', { colore: '#FF3A8A', alto: 0.2 });                            // l'insegna rosa «GTA 6»
  // Cap.10: gli otto scatoloni dei licenziati, la cartellina «RISERVATO», il megafono, la busta della sentenza
  for (let i = 0; i < 8; i++) O['d_sc' + i] = creaScatolone(i % 4);
  O.d_cartellina = creaCartellina('RISERVATO'); O.d_megafono = creaMegafono(); O.d_busta = creaBusta();
  // Cap.11: il calendario del 19 novembre, il negozio del lancio, la fila di ragazzi, le torri di soldi, la coppa, i coriandoli, i cartelloni
  O.d_calendario19 = calendario(19, 11, 2026); O.d_negozio = creaNegozio();
  O.d_torre379 = creaTorreSoldi(pilaBanconote, 30, 3); O.d_torre24 = creaTorreSoldi(pilaBanconote, 19, 3);
  O.d_trofeo = creaTrofeo(); O.d_coriandoli = creaCoriandoli(220);
  ['tazza', 'martello', 'scatolone', 'giornale', 'portatile', 'megafono'].forEach((tp, i) => { O['d_ic' + i] = creaIcona(tp); }); O.d_icPunto = creaIcona('punto');
  O.d_scatolaMistero = scatolaGioco('#E0407A', { titolo: '?', dim: 2.4 });
  O.d_coda = await folla(postiFolla(-3.15, -2.05, -6.5, -3.3, 0.36, -3.6, -4.9, 5), { scala: 1.0, telefoni: 0.45, buio: 0.85 });   // la fila davanti al negozio (guarda il negozio)
}
// mette un oggetto nel set (scena) alla posizione data e lo accende
const metti = (n, scena, x, y, z, ry = 0, s = 1) => { const o = OGG[n]; if (!o) return null; scena.add(o); o.visible = true; o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); return o; };

export function eventi() {}

// ------------------------------------------------------------------ aiuti comuni a tutti i capitoli
const ERRORI = new Set();
// controlla che tutti i tempi siano numeri veri (un tempo mancante renderebbe la camera NaN per secondi interi)
const chk = (nome, obj) => { for (const [k, v] of Object.entries(obj)) if (!Number.isFinite(v)) throw new Error(`${nome}: tempo mancante «${k}»`); };
// la guardia: se un'inquadratura lancia un errore a metà rendering il film non si ferma (nel log compare una riga «cap/d.js [nome]»)
const G = (nome, f) => (tt, k) => { try { return f(tt, k); } catch (err) { const ch = nome + ':' + String(err && err.message); if (!ERRORI.has(ch)) { ERRORI.add(ch); console.error(`cap/d.js [${nome}] @${tt.toFixed(2)}: ${(err && err.stack) || err}`); } } };
// un segno che si disegna in un cerchio: spunta verde (ok) o croce rossa
function spunta(ctx, tt, t0, t1, cx, cy, s = 150, ok = true) {
  const a = sm(t0, t0 + 0.2, tt) * (1 - sm(t1 - 0.25, t1, tt)); if (a <= 0) return;
  const u = clamp((tt - t0) / 0.3), d = clamp((tt - t0 - 0.05) / 0.35);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(1 + 0.3 * (1 - E.outCubic(u)), 1 + 0.3 * (1 - E.outCubic(u)));
  ctx.fillStyle = ok ? '#1FBF5B' : '#E62117'; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = s * 0.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const segs = ok ? [[-0.28, 0.02, -0.08, 0.24], [-0.08, 0.24, 0.3, -0.2]] : [[-0.24, -0.24, 0.24, 0.24], [0.24, -0.24, -0.24, 0.24]];
  ctx.beginPath(); segs.forEach(([x0, y0, x1, y1], i) => { const k = clamp(d * segs.length - i); if (k <= 0) return; ctx.moveTo(x0 * s, y0 * s); ctx.lineTo((x0 + (x1 - x0) * k) * s, (y0 + (y1 - y0) * k) * s); }); ctx.stroke();
  ctx.restore();
}
// il tribunale britannico (la scena è quella condivisa di B)
const uk = (tt, o = {}) => S.tribunale_d.update(tt, { stile: 'uk', ...o });
const GIURATI = ['donna_a', 'collega1', 'cliente1', 'passante1', 'donna_c', 'gente_d', 'cliente2', 'pubblico1', 'collega2', 'donna_b', 'passante2', 'gente_e'];
// i dodici giurati seduti; con `cenno` (secondo) annuiscono insieme
function giuria(tt, { cenno = null } = {}) {
  GIURATI.forEach((n0, i) => {
    const n = nm(n0, 'gente_a'); if (!P[n]) return;
    const q = cenno !== null && tt > cenno ? Math.sin(clamp((tt - cenno) / 0.8) * PI) : 0;
    su(n, 'tribunale_d', 'giuria' + i, { seduto: true, faccia: faccia(n, tt, { bocca: 'piatta' }), guarda: V(0, 0.9 - 0.55 * q, -2.8) });
  });
}
const nomeGiudice = () => nm('giudice', 'giudice2');
// il giudice al banco; T = secondo in cui batte il martello (chiamare PRIMA uk(tt, { martello: kMartello(tt, T) }))
const kMartello = (tt, T) => (tt - (T - 0.6)) / 1.2;
function giudiceSu(tt, { voce = [0, 0], T = null } = {}) {
  const n = nomeGiudice(), k = T === null ? -1 : kMartello(tt, T);
  return su(n, 'tribunale_d', 'giudice', { seduto: true, faccia: faccia(n, tt, { bocca: parla(tt, voce[0], voce[1], 'aperta', 'piatta') }), guarda: V(0, 0.95, 2.5), mira: { S: { p: S.tribunale_d.martelloMano(clamp(k)), forma: 'pugno' } } });
}

// ============================================================================================================ Cap.9 (parte 1: fino ai filmati)
function cap9a() {
  const R14 = H.R(14), a0 = R14 - 0.2;
  const t = { // i tempi delle parole della riga 14
    sett: w('settembre', 14), faceva: w('faceva', 14), gruppo: w('gruppo', 14), hacker: w('hacker', 14), lapsus: w('lapsus', 14), arresto: w('arresto', 14), informatico: w('informatico', 14),
    alloggiava: w('alloggiava', 14), hotel: w('hotel', 14), polizia: w('polizia', 14),
    li: w('lì', 14), telefono: w('telefono', 14), televisione: w('televisione', 14), camera: w('camera', 14), chiavetta: w('chiavetta', 14), amazon: w('amazon', 14), entro: w('entrò', 14), sistemi: w('sistemi', 14), rockstar: w('rockstar', 14),
    fece: w('fece', 14), uscire: w('uscire', 14), novanta: w('novanta', 14), filmati: w('filmati', 14), gta: w('gta', 14), ancora: w('ancora', 14), lavorazione: w('lavorazione', 14),
    rockstar2: w('rockstar', 14, 1), disse: w('disse', 14), tribunale: w('tribunale', 14), attacco: w('quell\'attacco', 14), costato: w('costato', 14), cinque: w('cinque', 14), milioni: w('milioni', 14), dollari: w('dollari', 14),
    nel: w('nel', 14), anno23: w('2023', 14), giuria: w('giuria', 14), stabili: w('stabilì', 14), opera: w('opera', 14), sua: w('sua', 14),
    alla: w('alla', 14), giudice: w('giudice', 14), ordino: w('ordinò', 14), ricovero: w('ricovero', 14), ospedale: w('ospedale', 14), sicuro: w('sicuro', 14), senza: w('senza', 14), data: w('data', 14), duscita: w('d\'uscita', 14),
    poi: w('poi', 14), n23: w('23', 14), novembre: w('novembre', 14), anno26: w('2026', 14), quattro: w('quattro', 14), giorni: w('giorni', 14), luscita: w('l\'uscita', 14), gta2: w('gta', 14, 1), sentenza: w('sentenza', 14), sette: w('sette', 14), anni: w('anni', 14),
    ma: w('ma', 14), tempo: w('tempo', 14), custodia: w('custodia', 14), conteggiato: w('conteggiato', 14), rilascio: w('rilascio', 14), arrivo: w('arrivò', 14), stesso: w('stesso', 14), giorno: w('giorno', 14),
  };

  chk('cap9a', t);
  // ---- le didascalie in alto a sinistra: luogo e anno (la linea del tempo in alto a destra le segue)
  luogo(t.sett + 0.2, t.anno23 - 0.05, 'Inghilterra · settembre', '2022');
  luogo(t.anno23 - 0.1, t.ricovero + 0.35, 'Inghilterra', '2023');                          // fino a «ricovero»
  luogo(t.ricovero + 0.4, t.duscita + 0.5, 'Ospedale sicuro', '2023');                      // la stanza chiusa a chiave
  luogo(t.duscita + 0.52, t.anno26 - 0.05, 'Inghilterra', '2023');
  luogo(t.anno26 - 0.1, t.giorno + 0.9, 'Inghilterra', '2026');

  const hot = (tt, o = {}) => S.strada_d.update(tt, { modo: 'notte', facciataD: 'hotel', facciataS: 'negozi', finestra: [3, 2], ...o });

  // ---- 1. la strada di notte: l'hotel e l'auto della polizia (Settembre 2022)
  const tC1 = t.faceva - 0.14;
  sh(a0, tC1, 'strada_d', C_([-1.9, 1.45, 0.5], [3.3, 1.9, -8.2], 52), C_([-1.3, 1.4, -2.3], [3.3, 1.9, -8.2], 50), io, (tt) => { hot(tt, { polizia: { p: [1.15, -6.9], ry: PI } }); });

  // ---- 2. il covo: tre ragazzi coi cappucci davanti ai portatili (il gruppo di hacker)
  const covoPose = (tt) => {
    const d = S.covo.dim, z = d.tz - 0.04, nomi = [nm('modder', 'hacker'), 'hacker', 'h_lapsus3'];
    nomi.forEach((n, i) => { if (!P[n]) return; const x = [-0.95, 0, 0.95][i];
      su(n, 'covo', 's' + (i + 1), { seduto: true, chino: [0.2, 0], faccia: faccia(n, tt, { bocca: i === 1 ? 'ghigno' : 'mezzo' }), guarda: V(x, 0.55, d.tz),
        mira: { S: { p: V(x - 0.06, 0.447 + 0.007 * Math.sin(tt * 17 + i * 2), z), forma: 'aperta' }, D: { p: V(x + 0.06, 0.447 + 0.007 * Math.sin(tt * 19 + i), z), forma: 'aperta' } } }); });
  };
  const tLaps = t.lapsus - 0.1;
  sh(tC1, tLaps, 'covo', C_([1.1, 1.05, 1.3], [-0.05, 0.8, -1.2], 46), C_([0.5, 0.95, 0.95], [0, 0.82, -1.25], 42), io, (tt) => { S.covo.update(tt, {}); covoPose(tt); },
    { espo: 1.2, post: (ctx, tt) => pill(ctx, 'hacker', 'Hacker', t.hacker, t.lapsus + 1.2, tt) });
  const tManette = t.arresto - 0.5;
  sh(tLaps, tManette, 'covo', C_([0.5, 1.0, 1.4], [0, 1.0, -1.6], 46), C_([0.15, 1.05, 0.95], [0, 1.05, -1.8], 42), out, (tt) => { S.covo.update(tt, { titolo: tt >= t.lapsus ? 'LAPSUS' : null }); covoPose(tt); },
    { espo: 1.2, post: (ctx, tt) => pill(ctx, 'hacker', 'Hacker', t.hacker, t.lapsus + 1.2, tt) });

  // ---- 3. «un arresto per un altro attacco informatico»: le manette cadono sul banco accanto a un portatile con l'allarme
  const tHot1 = t.alloggiava - 0.2;
  sh(tManette, tHot1, 'banco_d', C_([0.32, 0.72, 0.85], [0.04, 0.46, 0.04], 36), C_([0.2, 0.6, 0.52], [0.06, 0.45, 0.06], 32), io, (tt) => {
    const fl = Math.floor(tt * 5) % 2;                                                        // le luci della polizia: rosso e blu a turno
    S.banco_d.update(tt, { fondo: fl ? 'rosso' : 'ghiaccio', rim: fl ? '#FF4A4A' : '#6A9CFF', luce: 1.2, polvere: 1 });
    const sc = S.banco_d.scene, k = clamp((tt - (t.arresto - 0.26)) / 0.26), caduta = k < 1 ? 0.42 * (1 - k * k) : 0.012 * Math.max(0, Math.sin((tt - t.arresto) * 22)) * Math.exp(-(tt - t.arresto) * 6);
    const p = metti('d_portatile', sc, -0.12, 0.42, -0.02, 0.35); if (p) p.schermo(tt, { modo: tt > t.informatico - 0.2 ? 'allarme' : 'codice' });
    if (tt > t.arresto - 0.28) metti('d_manette', sc, 0.13, 0.42 + caduta, 0.1, -0.5 + 0.8 * (1 - k), 1.15);
  }, { dof: 0.5 });

  // ---- 4. l'hotel assegnato dalla polizia (la strada, di notte, vicino al portone)
  const tReception = t.polizia - 0.4;
  // la camera sta in alto (1,9 m) sopra la strada: vede l'insegna HOTEL sopra la tettoia e i due che camminano verso il portone, senza l'auto davanti
  sh(tHot1, tReception, 'strada_d', C_([1.2, 1.9, -0.2], [2.7, 0.9, -6.5], 50), C_([2.2, 1.8, -2.8], [3.0, 1.1, -7.8], 46), io, (tt) => {
    hot(tt, { polizia: 0 });
    const sc = S.strada_d.scene, pol = nm('poliziotto', 'poliziotto2'), k0 = tHot1 + 0.1, k1 = tReception + 0.1;
    cammina(pol, sc, [2.0, -4.8], [3.0, -7.7], k0, k1, tt, { posa: { faccia: faccia(pol, tt, { bocca: 'piatta' }) }, dopo: { ry: PI / 2, faccia: faccia(pol, tt, { bocca: 'piatta' }) } });
    cammina('hacker', sc, [1.7, -4.2], [2.65, -7.1], k0 + 0.1, k1 + 0.1, tt, { posa: { faccia: faccia('hacker', tt, { bocca: 'mezzo' }), testa: [0.2, 0, 0] }, dopo: { ry: PI / 2, faccia: faccia('hacker', tt, { bocca: 'mezzo' }) } });
  });

  // ---- 5. la reception: la tessera della camera, accanto un poliziotto (Guè: albergo, reception a x = 8)
  const tStanza = t.li - 0.02;
  sh(tReception, tStanza, 'albergo', C_([9.3, 0.98, -2.4], [7.95, 0.8, -0.75], 44), C_([8.95, 0.94, -2.05], [7.95, 0.78, -0.7], 40), io, (tt) => {
    const sc = S.albergo.scene, k = clamp((tt - (tReception + 0.1)) / 0.8), ric = nm('receptionist', 'dirigente2'), pol = nm('poliziotto', 'poliziotto2');
    sta(ric, sc, 8.0, 0, -1.6, 0, { chino: [0.2, 0], faccia: faccia(ric, tt, { bocca: 'sorriso' }), guarda: V(7.8, 0.8, -0.7), mira: { D: { p: V(lerp(8.12, 8.0, k), 0.62, lerp(-1.33, -1.2, k)), forma: 'aperta' } } });
    sta('hacker', sc, 7.72, 0, -0.66, PI, { faccia: faccia('hacker', tt, { bocca: 'mezzo' }), guarda: V(7.9, 0.58, -1.1), testa: [0.1, 0, 0] });
    sta(pol, sc, 8.34, 0, -0.7, PI + 0.2, { faccia: faccia(pol, tt, { bocca: 'piatta' }), guarda: V(7.8, 0.8, -1.3) });
    metti('d_tessera', sc, lerp(8.12, 7.9, k), 0.59, lerp(-1.33, -1.08, k), 0.3, 1.2);
  }, { espo: 1.35, fill: 2.6, post: (ctx, tt) => { pill(ctx, nm('poliziotto', 'poliziotto2'), 'Polizia', t.polizia, tStanza + 0.2, tt); } });

  // ---- 6. la camera: il telefono, la TV, la chiavetta (di Amazon), il portatile: tutto con quello che c'è nella stanza
  const siedeHacker = (tt, o = {}) => {
    const d = S.camera_hotel.dim, y = 0.446, z = d.zf + 0.29, x = d.sx;
    return su('hacker', 'camera_hotel', 'sedia', { seduto: true, chino: [o.chino ?? 0.3, 0], faccia: faccia('hacker', tt, { bocca: o.bocca || 'mezzo' }), guarda: o.guarda || V(x, 0.58, z),
      mira: { S: { p: V(x - 0.07, y + 0.006 * Math.sin(tt * 18), z), forma: 'aperta' }, D: { p: V(x + 0.07, y + 0.006 * Math.sin(tt * 21 + 1), z), forma: 'aperta' } } });
  };
  const tTv = t.televisione - 0.12;
  sh(tStanza, tTv, 'camera_hotel', C_([0.5, 1.1, 0.6], [-1.0, 0.55, -1.0], 54), C_([-0.1, 1.0, 0.1], [-0.95, 0.5, -1.05], 48), io, (tt) => {
    S.camera_hotel.update(tt, { telefono: tt > t.telefono ? 'chat' : 'spento', laptop: 'codice', lampada: 1, chiave: false }); siedeHacker(tt);
  }, { espo: 1.25, fill: 1.7, post: (ctx, tt) => pill(ctx, 'hacker', 'Hacker', t.li + 0.1, t.televisione, tt) });
  const tChiave = t.chiavetta - 0.15;
  sh(tTv, tChiave, 'camera_hotel', C_([-0.1, 1.2, 0.3], [-1.0, 1.0, -1.4], 44), C_([-0.55, 1.05, -0.3], [-1.0, 0.95, -1.4], 40), io, (tt) => {
    S.camera_hotel.update(tt, { telefono: 'chat', tv: tt > t.camera ? 'codice' : 'acceso', laptop: 'codice', rete: clamp((tt - t.televisione) / 1.5) * 0.35, chiave: false }); siedeHacker(tt);
  }, { espo: 1.2, fill: 1.5 });
  const tEntro = t.entro - 0.1;
  sh(tChiave, tEntro, 'camera_hotel', C_([-0.05, 1.12, -0.7], [-0.62, 0.98, -1.42], 38), C_([-0.3, 1.04, -1.0], [-0.62, 0.97, -1.42], 34), io, (tt) => {
    S.camera_hotel.update(tt, { telefono: 'chat', tv: 'codice', laptop: 'codice', rete: 0.35 + clamp((tt - t.chiavetta) / 1.2) * 0.4 }); siedeHacker(tt);
  }, { post: (ctx, tt) => { const s = schermo(V(-0.56, 1.0, -1.42)), k = sm(t.amazon - 0.1, t.amazon + 0.3, tt) * (1 - sm(tEntro - 0.2, tEntro, tt)); if (k > 0) D.nome(ctx, s[0], s[1] - 70, 'Amazon', k, { colore: '#FFFFFF', dim: 40 }); } });
  const tFilm = t.fece - 0.1;
  sh(tEntro, tFilm, 'camera_hotel', C_([-0.3, 0.98, -0.2], [-1.0, 0.62, -1.3], 44), C_([-0.55, 0.8, -0.55], [-1.0, 0.6, -1.3], 38), io, (tt) => {
    const ac = clamp((tt - t.rockstar) / 0.5);
    S.camera_hotel.update(tt, { telefono: 'chat', tv: 'codice', laptop: tt >= t.rockstar ? 'accesso' : 'codice', accesso: ac, rete: 0.75 + 0.25 * clamp((tt - t.entro) / 1.2) }); siedeHacker(tt, { chino: 0.34 });
  });

  // ---- 7. i novanta filmati escono dal portatile e volano per la stanza
  const tTrib1 = t.rockstar2 - 0.2;
  sh(tFilm, tTrib1, 'camera_hotel', C_([1.5, 1.45, 1.38], [-0.5, 0.95, -0.5], 58), C_([1.35, 1.35, 1.0], [-0.45, 0.95, -0.55], 54), io, (tt) => {
    S.camera_hotel.update(tt, { telefono: 'chat', tv: 'codice', laptop: 'filmati', rete: 1, filmati: tt >= t.uscire - 0.1 ? tt - (t.uscire - 0.1) : null });
    siedeHacker(tt, { chino: tt > t.novanta ? 0.0 : 0.3, bocca: tt > t.novanta ? 'sorrisone' : 'ghigno', guarda: V(0.0, 1.2, 0.2) });
  }, { post: (ctx, tt) => {
    D.dato(ctx, tt, t.novanta - 0.5, t.lavorazione + 0.6, { etichetta: 'CIRCA', numero: String(Math.round(cifra(tt, t.novanta - 0.5, t.novanta + 0.05, 0, 90))), unita: 'FILMATI', y: H.H * 0.72 });
    D.scritta(ctx, 'GTA 6', H.W * 0.74, H.H * 0.26, sm(t.gta, t.gta + 0.25, tt) * (1 - sm(tTrib1 - 0.4, tTrib1, tt)), { dim: 150, glow: '#FF3A8A' });
    D.scritta(ctx, 'IN LAVORAZIONE', H.W * 0.74, H.H * 0.4, sm(t.ancora, t.ancora + 0.3, tt) * (1 - sm(tTrib1 - 0.4, tTrib1, tt)), { dim: 66, colore: '#FFD23F', ruota: -0.06 });
  } });
  return { t, a0, tTrib1 };
}
// ============================================================================================================ Cap.9 (parte 2: tribunale, ospedale sicuro, sentenza, rilascio)
function cap9b(x) {
  const { t, tTrib1 } = x, T15 = H.T0(15), W_ = H.W, H_ = H.H;
  const tB1b = t.attacco - 0.1, tB2 = t.costato - 0.2, tB3 = t.nel - 0.2, tB3b = t.stabili + 0.38, tB4 = t.alla - 0.1, tB5 = t.ricovero - 0.2, tB5b = t.sicuro - 0.02,
    tB6 = t.senza - 0.1, tB7 = t.poi, tB7b = t.quattro - 0.15, tB9 = t.sentenza - 0.62, tB9b = t.sette - 0.2, tB10 = t.ma - 0.14, tB10b = t.custodia - 0.04, tB11 = t.rilascio - 0.52, tB11b = t.stesso + 0.14;
  chk('cap9b', { tB1b, tB2, tB3, tB3b, tB4, tB5, tB5b, tB6, tB7, tB7b, tB9, tB9b, tB10, tB10b, tB11, tB11b, T15 });
  const rep = (tt, o = {}) => S.reparto.update(tt, o), zf = () => S.reparto.dim.zf;
  const av = nm('avvocata', 'avvocato');

  // ---- 1. «Rockstar disse in tribunale»: l'avvocata di Rockstar parla al giudice (tribunale britannico, vista di fianco con la giuria in fondo)
  sh(tTrib1, tB1b, 'tribunale_d', C_([3.4, 1.25, -2.0], [0, 0.8, -2.6], 52), C_([2.7, 1.2, -1.9], [0, 0.85, -2.7], 50), io, G('B1', (tt) => {
    uk(tt); giuria(tt); giudiceSu(tt);
    su(av, 'tribunale_d', 'leggio', { faccia: faccia(av, tt, { bocca: parla(tt, tTrib1 + 0.2, tB1b, 'aperta', 'piatta') }), guarda: V(0, 0.95, -4.0),
      mira: { D: { p: V(-0.19, 0.72 + 0.05 * Math.sin(tt * 5), -1.82), forma: 'aperta' }, S: { p: V(0.15, 0.56, -1.8), forma: 'aperta' } } });
  }), { post: (ctx, tt) => pill(ctx, av, 'Rockstar', t.rockstar2, tB1b - 0.1, tt) });

  // ---- 2. «quell'attacco»: il portatile con l'allarme che lampeggia
  sh(tB1b, tB2, 'banco_d', C_([0.14, 0.62, 0.62], [0.0, 0.5, 0.0], 36), C_([0.04, 0.54, 0.36], [0.0, 0.5, 0.0], 30), io, G('B1b', (tt) => {
    const fl = Math.floor(tt * 6) % 2;
    S.banco_d.update(tt, { fondo: fl ? 'rosso' : 'bordo', rim: '#FF4A4A', luce: 1.2, polvere: 1 });
    const p = metti('d_portatile', S.banco_d.scene, 0, 0.42, 0, 0.08); if (p) p.schermo(tt, { modo: 'allarme' });
  }), { dof: 0.5 });

  // ---- 3. «costato cinque milioni di dollari»: la torre di banconote sale e il numero con lei
  sh(tB2, tB3, 'banco_d', C_([1.05, 0.7, 2.0], [-0.05, 0.62, 0], 46), C_([0.8, 1.05, 1.6], [-0.05, 0.88, 0], 44), out, G('B2', (tt) => {
    S.banco_d.update(tt, { fondo: 'oro', luce: 1.1, polvere: 1 });
    const tor = metti('d_torre5', S.banco_d.scene, 0.1, 0.42, 0, 0.2); if (tor) tor.alza(30 * E.outCubic(clamp((tt - (t.costato - 0.05)) / 1.9)));
  }), { dof: 0.6, post: (ctx, tt) => D.dato(ctx, tt, t.costato - 0.05, t.dollari + 0.7, { etichetta: 'COSTATO', numero: fmtN(Math.round(cifra(tt, t.costato, t.milioni + 0.14, 0, 5000000))), unita: 'DOLLARI' }) });

  // ---- 4. «Nel 2023 una giuria stabilì»: i dodici giurati, alla parola «stabilì» annuiscono (spunta verde, senza parole)
  sh(tB3, tB3b, 'tribunale_d', C_([-0.2, 1.05, 0.3], [-3.0, 0.55, -1.6], 56), C_([-0.9, 1.0, -0.5], [-3.1, 0.55, -2.8], 50), io, G('B3', (tt) => {
    uk(tt); giuria(tt, { cenno: t.stabili });
  }), { post: (ctx, tt) => { pill(ctx, nm(GIURATI[2], 'gente_a'), 'Giuria', t.giuria - 0.05, t.stabili + 0.5, tt); spunta(ctx, tt, t.stabili + 0.1, tB3b, W_ * 0.74, H_ * 0.34); } });

  // ---- 5. «che era opera sua»: il ragazzo nel recinto degli imputati, a testa bassa, con una guardia accanto
  sh(tB3b, tB4, 'tribunale_d', C_([1.6, 1.1, -2.5], [3.1, 0.6, -0.9], 44), C_([1.95, 1.05, -2.25], [3.2, 0.6, -0.9], 40), io, G('B3b', (tt) => {
    uk(tt);
    su('hacker', 'tribunale_d', 'imputati0', { seduto: true, chino: [0.3, 0], faccia: faccia('hacker', tt, { bocca: 'triste' }), testa: [0.45, 0.1, 0] });
    const g = nm('poliziotto', 'poliziotto2'); su(g, 'tribunale_d', 'imputati1', { seduto: true, faccia: faccia(g, tt, { bocca: 'piatta' }), guarda: V(0, 0.9, -4.0) });
  }), { post: (ctx, tt) => pill(ctx, 'hacker', 'Hacker', t.opera - 0.1, tB4 - 0.1, tt) });

  // ---- 6. «un giudice ordinò»: il giudice al banco; al «ordinò» batte il martello
  sh(tB4, tB5, 'tribunale_d', C_([0.7, 1.2, 0.5], [0, 1.05, -4.0], 46), C_([0.55, 1.15, -1.2], [0, 1.05, -4.0], 38), io, G('B4', (tt) => {
    uk(tt, { martello: kMartello(tt, t.ordino) }); giudiceSu(tt, { voce: [t.giudice, t.ordino + 0.7], T: t.ordino });
  }), { scuoti: [t.ordino, 0.3, 0.004], post: (ctx, tt) => pill(ctx, nomeGiudice(), 'Giudice', t.giudice - 0.05, t.ordino + 0.8, tt) });

  // ---- 7. «il ricovero in un ospedale sicuro»: la porta pesante si apre, il ragazzo entra, la porta si chiude e la spia diventa rossa
  const portaK = (tt) => E.outCubic(clamp((tt - tB5) / 0.55)) * (1 - E.inCubic(clamp((tt - (t.sicuro - 0.15)) / 0.4)));
  const dott = nm('dottore', 'dirigente3');
  sh(tB5, tB5b, 'reparto', C_([0.75, 0.95, 0.95], [0.0, 0.65, -1.6], 46), C_([0.45, 0.9, 0.6], [0.05, 0.62, -1.6], 42), io, G('B5a', (tt) => {
    const z = zf(); rep(tt, { porta: portaK(tt), lock: tt < t.sicuro - 0.1 ? 'verde' : 'rosso' });
    const sc = S.reparto.scene;
    sta(dott, sc, -0.2, 0, z - 0.6, 0, { faccia: faccia(dott, tt, { bocca: 'piatta' }), guarda: V(0.1, 0.7, z + 1.0), mira: { D: { p: V(0.12, 0.62, z - 0.35), forma: 'indice' } } });
    cammina('hacker', sc, [0.12, z - 0.95], [0.3, z + 1.0], tB5 + 0.15, t.sicuro - 0.2, tt, { posa: { faccia: faccia('hacker', tt, { bocca: 'triste' }), testa: [0.25, 0, 0] }, dopo: { ry: 0.3, faccia: faccia('hacker', tt, { bocca: 'triste' }), testa: [0.2, 0, 0] } });
  }));
  sh(tB5b, tB6, 'reparto', C_([-1.25, 1.05, 0.55], [0.1, 0.62, -0.85], 50), C_([-1.1, 1.0, 0.6], [0.15, 0.62, -0.8], 46), io, G('B5b', (tt) => {
    const z = zf(); rep(tt, { porta: portaK(tt), lock: 'rosso' });
    sta('hacker', S.reparto.scene, 0.3, 0, z + 1.0, 0.3, { faccia: faccia('hacker', tt, { bocca: 'triste' }), guarda: V(0.0, 0.6, z + 0.1) });
  }));

  // ---- 8. «senza una data d'uscita»: il calendario sul muro, nessuna data, solo un punto interrogativo rosso
  sh(tB6, tB7, 'reparto', C_([-0.55, 1.02, -0.85], [-1.53, 1.0, -1.05], 40), C_([-0.85, 1.0, -0.95], [-1.53, 1.0, -1.05], 34), io, G('B6', (tt) => { rep(tt, { lock: 'rosso', cal: -1 }); }), { dof: 0.6 });

  // ---- 9. «Poi, il 23 novembre 2026»: il calendario da tavolo arriva e batte sul banco
  sh(tB7, tB7b, 'banco_d', C_([0.4, 0.8, 1.25], [0, 0.66, 0], 36), C_([0.22, 0.74, 0.95], [0, 0.66, 0], 32), io, G('B7a', (tt) => {
    S.banco_d.update(tt, { fondo: 'ghiaccio', luce: 0.8, polvere: 1 });
    const T = t.n23 - 0.06, k = clamp((tt - (T - 0.65)) / 0.65), rimb = tt > T ? 0.02 * Math.max(0, Math.sin((tt - T) * 20)) * Math.exp(-(tt - T) * 7) : 0;
    if (tt > T - 0.65) metti('d_calendario', S.banco_d.scene, 0, 0.42 + 0.9 * (1 - k) * (1 - k) + rimb, 0, -0.5 * (1 - k), 2.2);
  }), { dof: 0.5, espo: 0.75, bianco: (tt) => (tt > t.n23 - 0.06 ? 0.45 * Math.exp(-(tt - (t.n23 - 0.06)) * 12) : 0), scuoti: [t.n23 - 0.06, 0.25, 0.005] });

  // ---- 10. «quattro giorni dopo l'uscita di GTA 6»: quattro giorni, e l'insegna rosa si accende
  sh(tB7b, tB9, 'banco_d', C_([0.5, 0.78, 0.95], [0, 0.66, -0.1], 40), C_([-0.3, 0.72, 0.8], [0.0, 0.64, -0.1], 38), io, G('B7b', (tt) => {
    S.banco_d.update(tt, { fondo: 'viola', luce: 0.8, polvere: 1 });
    const sc = S.banco_d.scene; metti('d_calendario', sc, 0.2, 0.42, 0.05, -0.35, 1.7);
    const nn = metti('d_neonGta', sc, -0.12, 0.62, -0.25, 0, 1.4); if (nn) nn.accendi((i) => H.tremola(clamp((tt - (t.gta2 - 0.05 + 0.07 * i)) / 0.5), tt, i));
  }), { dof: 0.6, espo: 0.8, post: (ctx, tt) => D.dato(ctx, tt, t.quattro - 0.15, t.luscita + 2.0, { etichetta: 'DOPO', numero: '4', unita: 'GIORNI' }) });

  // ---- 11. «una nuova sentenza»: il giudice batte il martello
  sh(tB9, tB9b, 'tribunale_d', C_([-0.8, 1.2, 0.2], [0, 1.05, -4.0], 44), C_([-0.35, 1.1, -1.8], [0.0, 1.05, -4.0], 34), io, G('B9', (tt) => {
    uk(tt, { martello: kMartello(tt, t.sentenza) }); giudiceSu(tt, { voce: [t.sentenza - 0.4, t.sentenza + 0.8], T: t.sentenza });
  }), { scuoti: [t.sentenza, 0.3, 0.004] });

  // ---- 12. «sette anni»: il ragazzo di schiena nel recinto, il giudice in fondo; compare «7 ANNI»
  sh(tB9b, tB10, 'tribunale_d', C_([3.0, 1.1, 0.7], [2.9, 0.75, -3.6], 46), C_([2.9, 1.0, 0.35], [2.95, 0.75, -3.6], 40), io, G('B9b', (tt) => {
    uk(tt); giudiceSu(tt);
    su('hacker', 'tribunale_d', 'imputati0', { seduto: true, chino: [0.25, 0], faccia: faccia('hacker', tt, { bocca: 'triste' }), testa: [0.4, 0, 0] });
    const g = nm('poliziotto', 'poliziotto2'); su(g, 'tribunale_d', 'imputati1', { seduto: true, faccia: faccia(g, tt, { bocca: 'piatta' }), guarda: V(0, 0.9, -4.0) });
  }), { post: (ctx, tt) => D.scritta(ctx, '7 ANNI', W_ * 0.5, H_ * 0.3, sm(t.sette - 0.05, t.sette + 0.2, tt) * (1 - sm(tB10 - 0.35, tB10, tt)), { dim: 200, glow: '#FF2A2A' }) });

  // ---- 13. «il tempo già trascorso in custodia»: il ragazzo seduto sul letto, nella stanza chiusa
  sh(tB10, tB10b, 'reparto', C_([-0.9, 1.1, 1.1], [0.7, 0.55, -0.7], 52), C_([-0.4, 1.05, 0.9], [0.8, 0.5, -0.7], 48), io, G('B10a', (tt) => {
    rep(tt, { lock: 'rosso', cal: 0 }); su('hacker', 'reparto', 'letto', { seduto: true, chino: [0.2, 0], faccia: faccia('hacker', tt, { bocca: 'triste' }), guarda: V(-0.3, 0.45, -0.3) });
  }));
  // ---- 14. «fu conteggiato»: sul calendario compaiono le croci rosse, una dopo l'altra, poi la spunta verde
  sh(tB10b, tB11, 'reparto', C_([-0.7, 1.02, -0.7], [-1.53, 1.0, -1.05], 40), C_([-0.85, 1.0, -0.95], [-1.53, 1.0, -1.05], 34), io, G('B10b', (tt) => {
    rep(tt, { lock: 'rosso', cal: Math.floor(36 * clamp((tt - (t.custodia - 0.05)) / (t.conteggiato - t.custodia + 0.1))) });
  }), { dof: 0.6, post: (ctx, tt) => spunta(ctx, tt, t.conteggiato, tB11, W_ * 0.78, H_ * 0.4) });

  // ---- 15. «il rilascio arrivò»: la spia diventa verde, la porta si apre, il ragazzo va verso la porta
  const aperta = (tt) => E.outCubic(clamp((tt - (t.rilascio + 0.2)) / 0.6));
  sh(tB11, tB11b, 'reparto', C_([0.95, 0.98, 1.3], [0.0, 0.62, -1.1], 50), C_([0.5, 0.92, 0.85], [0.0, 0.64, -2.0], 46), io, G('B11a', (tt) => {
    const z = zf(); rep(tt, { porta: aperta(tt), lock: tt >= t.rilascio ? 'verde' : 'rosso' });
    cammina('hacker', S.reparto.scene, [0.3, z + 0.95], [0.0, z - 0.2], t.rilascio + 0.5, tB11b, tt, { prima: { ry: PI + 0.25, faccia: faccia('hacker', tt, { bocca: 'piatta' }) }, posa: { faccia: faccia('hacker', tt, { bocca: 'sorriso' }) }, dopo: { ry: PI, faccia: faccia('hacker', tt, { bocca: 'sorriso' }) } });
  }));
  // ---- 16. il corridoio verso la luce: la camera lo segue da dietro, sempre più chiaro, fino al bianco
  sh(tB11b, T15, 'reparto', C_([0.0, 0.85, -1.25], [0, 0.85, -4.9], 44), C_([0.0, 0.85, -2.75], [0, 0.85, -7.0], 44), lin, G('B11b', (tt) => {
    const z = zf(); rep(tt, { porta: 1, lock: 'verde', fondo: 0.32 + 0.68 * sm(tB11b + 0.3, T15 - 0.2, tt) });
    cammina('hacker', S.reparto.scene, [0.0, z - 0.3], [0.0, z - 3.3], tB11b, T15 - 0.1, tt, { posa: { faccia: faccia('hacker', tt, { bocca: 'sorriso' }) }, dopo: { faccia: faccia('hacker', tt, { bocca: 'sorriso' }) } });
  }), { espo: 1.0, bianco: (tt) => sm(tB11b + 0.9, T15 - 0.05, tt) });
}
// ============================================================================================================ Cap.10
function cap10() {
  const T15 = H.T0(15), T16 = H.T0(16), W_ = H.W, H_ = H.H;
  const t = { // i tempi delle parole della riga 15 (382,78 → 406,16)
    ott: w('ottobre', 15), a25: w('2025', 15), rock: w('rockstar', 15), licenzia: w('licenzia', 15), piu: w('più', 15), trenta: w('trenta', 15), dip: w('dipendenti', 15),
    sec: w('secondo', 15), azienda: w('l\'azienda', 15), avevano: w('avevano', 15), diffuso: w('diffuso', 15), info: w('informazioni', 15), riserv: w('riservate', 15),
    sec2: w('secondo', 15, 1), sind: w('sindacato', 15), lav: w('lavoratori', 15), video: w('videogiochi', 15), attacco: w('attacco', 15), sind2: w('sindacato', 15, 1), quasi: w('quasi', 15), tutti: w('tutti', 15), iscr: w('iscritti', 15),
    rock2: w('rockstar', 15, 1), nega: w('nega', 15), glasgow: w('glasgow', 15), trib: w('tribunale', 15), asc: w('ascoltato', 15), due: w('due', 15), vers: w('versioni', 15), meta: w('metà', 15), nov: w('novembre', 15),
    sent: w('sentenza', 15), non: w('non', 15), ancora: w('ancora', 15), arr: w('arrivata', 15),
  };
  const tA2 = t.rock - 0.16, tS3a = t.sec - 0.1, tS3b = t.riserv - 0.31, tS4a = t.sec2 - 0.07, tS4b = t.attacco - 0.35, tS4c = t.quasi - 0.1, tS5 = t.rock2 + 0.04, tS6a = t.glasgow - 0.42, tS6b = t.vers - 0.38, tS7 = t.sent - 0.02;
  chk('cap10', { ...t, T15, T16, tA2, tS3a, tS3b, tS4a, tS4b, tS4c, tS5, tS6a, tS6b, tS7 });
  luogo(T15 + 0.15, tS6a - 0.02, 'Regno Unito · ottobre', '2025');
  luogo(tS6a + 0.02, tS7 + 0.3, 'Glasgow · tribunale', '');

  const stT = (tt, o = {}) => S.strada_d.update(tt, { modo: 'tramonto', facciata: 'grattacieli', ...o });
  const uf = (tt, o = {}) => S.ufficio.update(tt, { tanta: false, oro: false, nomi: 0, arredo: true, ...o });
  const pod = (tt, o = {}) => S.podio_d.update(tt, { flash: 0.55, alo: 0.5, ...o });
  const sind = nm('sindacalista', 'gente_c'), capo = nm('dirigente', 'dirigente3'), e1 = nm('ex_dev1', 'gente_a'), e2 = nm('collega1', 'gente_b'), portavoce = nm('dirigente2', 'dirigente');

  // ---- 1. «Ottobre 2025.»: la strada davanti alla sede al tramonto, due passanti; il bianco del finale di prima si dissolve
  const pas1 = nm('passante1', 'gente_a'), pas2 = nm('passante2', 'gente_b');
  sh(T15, tA2, 'strada_d', C_([-0.6, 1.5, 1.2], [0.3, 1.1, -9], 52), C_([0.2, 0.95, -1.5], [0, 1.1, -10], 50), io, G('A1', (tt) => {
    stT(tt); const sc = S.strada_d.scene;
    cammina(pas1, sc, [2.55, -9.0], [2.55, -2.2], T15, tA2 + 1.0, tt, { y: 0.07, posa: { faccia: faccia(pas1, tt, { bocca: 'piatta' }) } });
    cammina(pas2, sc, [-2.25, -1.0], [-2.25, -8.5], T15, tA2 + 1.0, tt, { y: 0.07, posa: { faccia: faccia(pas2, tt, { bocca: 'piatta' }) } });
  }), { bianco: (tt) => 1 - sm(T15, T15 + 1.1, tt) });

  // ---- 2. «Rockstar licenzia più di trenta dipendenti.»: otto persone escono coi loro scatoloni; la camera arretra davanti a loro
  const DIP = ['ex_dev1', 'collega1', 'dev1', 'ex_dev2', 'collega2', 'dev2', 'collega3', 'dev3'].map((n, i) => nm(n, ['gente_a', 'gente_b', 'gente_c'][i % 3]));
  const FILA = [[-0.36, -2.2], [0.36, -2.45], [-0.36, -3.35], [0.36, -3.6], [-0.36, -4.5], [0.36, -4.75], [-0.36, -5.65], [0.36, -5.9]];
  // un dipendente che cammina da `da` ad `a` (x, z) tra t0 e t1 con lo scatolone tenuto con tutte e due le mani davanti al petto
  const marcia = (n, sc, da, a, t0, t1, tt, ogg, fase = 0) => {
    const k = clamp((tt - t0) / (t1 - t0)), px = lerp(da[0], a[0], k), pz = lerp(da[1], a[1], k), ry = Math.atan2(a[0] - da[0], a[1] - da[1]), c = Math.cos(ry), s = Math.sin(ry);
    const v = clamp(Math.hypot(a[0] - da[0], a[1] - da[1]) / (t1 - t0) / 0.32, 0.7, 1.8), y = dondola(tt, v);
    const loc = (lx, ly, lz) => V(px + lx * c + lz * s, ly, pz - lx * s + lz * c);
    sta(n, sc, px, y, pz, ry, { passo: Math.sin(tt * 7 * v + fase), faccia: faccia(n, tt, { bocca: 'triste' }), testa: [0.2, 0, 0], mira: { S: { p: loc(-0.13, 0.5 + y, 0.19), forma: 'aperta' }, D: { p: loc(0.13, 0.5 + y, 0.19), forma: 'aperta' } } });
    if (ogg) { sc.add(ogg); ogg.visible = true; ogg.position.copy(loc(0, 0.39 + y, 0.2)); ogg.rotation.set(0, ry, 0); }
  };
  sh(tA2, tS3a, 'strada_d', C_([0, 0.62, 0.3], [0, 0.55, -2.2], 50), C_([0, 0.62, 2.5], [0, 0.55, 0.0], 50), lin, G('A2', (tt) => {
    stT(tt); const sc = S.strada_d.scene;
    DIP.forEach((n, i) => marcia(n, sc, FILA[i], [FILA[i][0], FILA[i][1] + 2.2], tA2, tS3a, tt, OGG['d_sc' + i], i * 1.3));
  }), { post: (ctx, tt) => {
    D.nome(ctx, W_ * 0.5, H_ * 0.27, 'Rockstar', sm(t.rock - 0.05, t.rock + 0.3, tt) * (1 - sm(tS3a - 0.35, tS3a - 0.05, tt)), { colore: '#FFFFFF', dim: 56 });
    D.dato(ctx, tt, t.licenzia - 0.1, tS3a, { etichetta: 'PIÙ DI', numero: String(Math.round(cifra(tt, t.licenzia, t.trenta, 0, 30))), unita: 'DIPENDENTI' });
  } });

  // ---- 3. «Secondo l'azienda, avevano diffuso informazioni riservate.»: nell'ufficio il capo indica due dipendenti a testa bassa; sulla scrivania la cartellina
  sh(tS3a, tS3b, 'ufficio', C_([0.35, 1.0, 1.9], [0, 0.55, -0.9], 46), C_([-0.15, 0.95, 1.4], [0, 0.55, -0.9], 44), io, G('S3a', (tt) => {
    uf(tt, { contratto: [6, 6] }); const sc = S.ufficio.scene;
    siede(capo, sc, 0, -1.0, 0, { faccia: faccia(capo, tt, { bocca: parla(tt, t.sec + 0.1, tS3b, 'aperta', 'piatta'), sopracciglia: 'giu' }), guarda: V(0, 0.7, 0.55), mira: { D: { p: V(0.16 + 0.04 * Math.sin(tt * 5), 0.6, -0.3), forma: 'indice' } } }, 0.26);
    sta(e1, sc, -0.38, 0, 0.55, PI, { faccia: faccia(e1, tt, { bocca: 'triste' }), testa: [0.35, 0.1, 0] });
    sta(e2, sc, 0.34, 0, 0.55, PI, { faccia: faccia(e2, tt, { bocca: 'triste' }), testa: [0.4, -0.1, 0] });
    metti('d_cartellina', sc, 0.06, 0.42, -0.42, 0.25);
  }), { espo: 1.15, post: (ctx, tt) => pill(ctx, capo, 'Rockstar', t.sec + 0.05, t.avevano, tt) });
  // «riservate»: la cartellina in primo piano; il timbro RISERVATO batte sulla parola
  sh(tS3b, tS4a, 'banco_d', C_([0.22, 0.66, 0.5], [0.0, 0.42, 0.0], 38), C_([0.1, 0.56, 0.36], [0.0, 0.42, 0.0], 34), io, G('S3b', (tt) => {
    S.banco_d.update(tt, { fondo: 'grigio', luce: 0.7, polvere: 1 });
    const c = metti('d_cartellina', S.banco_d.scene, 0, 0.42, 0, -0.12, 1.1); if (c) c.stampa(clamp((tt - t.riserv) / 0.28));
  }), { dof: 0.5, espo: 0.7, scuoti: [t.riserv, 0.22, 0.004] });

  // ---- 4. «Secondo il sindacato dei lavoratori dei videogiochi»: il corteo al tramonto; in primo piano una sindacalista col megafono alla bocca
  const conMegafono = (tt, sc, x, z, ry, t0, t1) => {
    const fc = faccia(sind, tt, { bocca: parla(tt, t0, t1, 'aperta', 'piatta'), sopracciglia: 'giu' });
    sta(sind, sc, x, 0, z, ry, { faccia: fc, testa: [-0.08, 0, 0] });
    const m = H.bocca3(P[sind]);
    sta(sind, sc, x, 0, z, ry, { faccia: fc, testa: [-0.08, 0, 0], mira: { D: { p: m.clone().add(V(0, -0.02, 0)), forma: 'pugno' } } });
    inMano(OGG.d_megafono, sc, P[sind], 'D', { dir: V(Math.sin(ry), 0.12, Math.cos(ry)).normalize() });
  };
  sh(tS4a, tS4b, 'strada_d', C_([0.5, 1.0, 3.3], [0, 0.9, -8], 44), C_([0.1, 0.95, 1.1], [0.1, 0.8, -8], 44), io, G('S4a', (tt) => {
    stT(tt, { folla: 1, cartelli: true }); conMegafono(tt, S.strada_d.scene, 0.35, -0.6, -0.8, t.sec2 + 0.35, tS4b);
  }), { espo: 1.3, post: (ctx, tt) => pill(ctx, sind, 'Sindacato', t.sind - 0.05, t.attacco - 0.1, tt) });
  // «è un attacco al sindacato»: il megafono in primo piano sul banco, la scritta ATTACCO batte sulla parola
  sh(tS4b, tS4c, 'banco_d', C_([0.26, 0.56, 0.62], [0.0, 0.5, 0.0], 38), C_([0.12, 0.52, 0.4], [0.0, 0.5, 0.0], 34), io, G('S4b', (tt) => {
    S.banco_d.update(tt, { fondo: 'rosso', luce: 1.1, polvere: 1 });
    const m = metti('d_megafono', S.banco_d.scene, 0.17, 0.46, 0.0, -0.35, 1.7); if (m) m.rotation.set(0, -0.35, 1.3);
  }), { dof: 0.5, espo: 0.9, scuoti: [t.attacco, 0.3, 0.006], post: (ctx, tt) => D.scritta(ctx, 'ATTACCO', W_ * 0.5, H_ * 0.3, sm(t.attacco - 0.05, t.attacco + 0.2, tt) * (1 - sm(tS4c - 0.3, tS4c, tt)), { dim: 190, glow: '#FF2A2A' }) });
  // «quasi tutti ne erano iscritti»: dall'alto la folla intera, che salta sulla parola «tutti»
  sh(tS4c, tS5, 'strada_d', C_([0.0, 2.0, 3.2], [0, 0.6, -8], 50), C_([0.5, 1.5, 0.4], [0, 0.8, -8], 48), io, G('S4c', (tt) => {
    stT(tt, { folla: 1, cartelli: true, follaSalta: 0.9 * sm(t.tutti - 0.1, t.tutti + 0.25, tt) });
  }), { post: (ctx, tt) => {
    D.scritta(ctx, 'QUASI TUTTI', W_ * 0.5, H_ * 0.26, sm(t.quasi, t.quasi + 0.25, tt) * (1 - sm(tS5 - 0.3, tS5, tt)), { dim: 130, glow: '#FFD23F' });
    D.scritta(ctx, 'ISCRITTI AL SINDACATO', W_ * 0.5, H_ * 0.4, sm(t.iscr - 0.1, t.iscr + 0.2, tt) * (1 - sm(tS5 - 0.3, tS5, tt)), { dim: 66, colore: '#FFFFFF' });
  } });

  // ---- 5. «Rockstar lo nega.»: una portavoce al leggio scuote la testa tra i flash; croce rossa sulla parola «nega»
  sh(tS5, tS6a, 'podio_d', C_([1.5, 0.95, 0.6], [0, 0.66, -1.6], 46), C_([0.9, 0.95, 0.9], [0, 0.66, -1.6], 42), io, G('S5', (tt) => {
    pod(tt);
    const sc = clamp((tt - (t.rock2 + 0.95)) / 0.2) * (1 - sm(t.nega + 0.4, t.nega + 0.55, tt)), no = Math.sin(tt * 9) * 0.42 * sc;
    su(portavoce, 'podio_d', 'leggio', { faccia: faccia(portavoce, tt, { bocca: parla(tt, t.rock2, t.nega + 0.3, 'aperta', 'piatta'), sopracciglia: 'giu' }), testa: [0.05, no, 0],
      mira: { S: { p: V(-0.2 - 0.05 * Math.sin(tt * 8) * sc, 0.62, -1.2), forma: 'aperta' }, D: { p: V(0.2 + 0.05 * Math.sin(tt * 8) * sc, 0.62, -1.2), forma: 'aperta' } } });
  }), { post: (ctx, tt) => { pill(ctx, portavoce, 'Rockstar', t.rock2 - 0.05, tS6a - 0.1, tt); spunta(ctx, tt, t.nega, tS6a, W_ * 0.74, H_ * 0.36, 150, false); } });

  // ---- 6. «A Glasgow un tribunale ha ascoltato le due versioni fino a metà novembre»: l'aula (tribunale britannico), le due parti ai due tavoli davanti al giudice
  const parti = (tt) => {
    const a1 = nm('sindacalista', 'gente_c'), a2 = nm('avvocato', 'gente_a'), b1 = nm('avvocata', 'gente_b'), b2 = nm('dirigente', 'dirigente3');
    su(a1, 'tribunale_d', 'tavoloA', { seduto: true, faccia: faccia(a1, tt, { bocca: 'piatta' }) });
    su(a2, 'tribunale_d', 'tavoloA2', { seduto: true, faccia: faccia(a2, tt, { bocca: 'piatta' }) });
    su(b1, 'tribunale_d', 'tavoloB', { seduto: true, faccia: faccia(b1, tt, { bocca: 'piatta' }) });
    su(b2, 'tribunale_d', 'tavoloB2', { seduto: true, faccia: faccia(b2, tt, { bocca: 'piatta' }) });
  };
  sh(tS6a, tS6b, 'tribunale_d', C_([0, 1.3, 3.6], [0, 0.7, -3.0], 50), C_([0, 1.15, 2.2], [0, 0.75, -3.2], 46), io, G('S6a', (tt) => { uk(tt); giudiceSu(tt); parti(tt); }));
  sh(tS6b, tS7, 'tribunale_d', C_([0.0, 1.4, -3.1], [0, 0.7, 0.0], 60), C_([0.3, 1.35, -2.7], [0, 0.7, 0.0], 56), io, G('S6b', (tt) => {
    uk(tt); giudiceSu(tt); parti(tt);
    ['pubblico1', 'pubblico2', 'pubblico3', 'pubblico4'].forEach((n, i) => { const q = nm(n, 'gente_d'); su(q, 'tribunale_d', 'pubblico' + [1, 3, 7, 9][i], { seduto: true, faccia: faccia(q, tt, { bocca: 'piatta' }) }); });
  }), { post: (ctx, tt) => {
    pill(ctx, nm('sindacalista', 'gente_c'), 'Sindacato', t.due - 0.1, t.meta, tt); pill(ctx, nm('avvocata', 'gente_b'), 'Rockstar', t.due + 0.25, t.meta + 0.2, tt);
    D.scritta(ctx, 'FINO A METÀ NOVEMBRE', W_ * 0.5, H_ * 0.24, sm(t.meta - 0.35, t.meta - 0.1, tt) * (1 - sm(tS7 - 0.3, tS7, tt)), { dim: 74, colore: '#FFD23F' });
  } });

  // ---- 7. «La sentenza non è ancora arrivata.»: la busta sigillata arriva sul banco; sulla parola «ancora» compare il punto interrogativo
  sh(tS7, T16, 'banco_d', C_([0.5, 0.62, 0.9], [0.04, 0.44, 0], 38), C_([0.14, 0.52, 0.42], [0.02, 0.43, 0], 32), io, G('S7', (tt) => {
    S.banco_d.update(tt, { fondo: 'viola', luce: 0.9, polvere: 1 });
    const k = E.outCubic(clamp((tt - tS7) / 0.9)); metti('d_busta', S.banco_d.scene, lerp(0.34, 0.0, k), 0.42, 0.0, lerp(-0.5, 0.18, k), 1.5);
  }), { dof: 0.5, espo: 0.8, post: (ctx, tt) => {
    const f = 1 - sm(T16 - 0.35, T16, tt);
    D.scritta(ctx, 'SENTENZA', W_ * 0.5, H_ * 0.22, sm(t.sent, t.sent + 0.25, tt) * f, { dim: 84, colore: '#FFD23F' });
    D.scritta(ctx, '?', W_ * 0.5, H_ * 0.36, sm(t.ancora, t.ancora + 0.25, tt) * f, { dim: 230, glow: '#FF2A2A' });
  } });
}
// ============================================================================================================ Cap.11
function cap11(x) {}
// ============================================================================================================ chiusura
function chiusura(x) {}

export function inquadrature() {
  const guard = (nome, f) => { try { return f(); } catch (err) { console.error(`cap/d.js ${nome}: ${(err && err.stack) || err}`); } };
  const x = guard('cap9a', cap9a) || {};
  guard('cap9b', () => cap9b(x)); guard('cap10', () => cap10(x)); guard('cap11', () => cap11(x)); guard('chiusura', () => chiusura(x));
}
