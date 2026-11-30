// Episodio 2 della serie del taxi (hanno scelto la A: «aspetti che porti prima lui»). Testo dell'utente in
// data/horror/storie/20_il_taxi_delle_4.md, struttura hook / introduzione / corpo / loop aperto / … / chiamata all'azione.
// Stile dell'episodio 1 (video B di notte e più cupo: pupazzetti a stecchino, ambienti 3D pieni, sottotitoli una parola alla volta,
// il like del biondo, la telecamera notturna in qualche inquadratura dentro il taxi, le carte A/B/C), ma con la camera PIÙ LONTANA:
// l'utente il 30/11, «ricordati di riprendere da più lontano… il primo video aveva la cam troppo ravvicinata». Funzione pura del tempo.
// Tempi dalla voce montata (voce.py -> assets/parole.json: [inizio, fine, parola, riga, chi]).
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import { pupazzo, toon, impostaGradini } from '../taxi-scheda/sets/pupazzo.js';
import { taxi } from './sets/taxi.js';
import { fiera, citta, tela } from './sets/luoghi.js';
import { notte2, STERRATO_X, PORTA_Z } from './sets/strade2.js';
import { scatola, modello } from './sets/modelli.js';
import * as D from './sets/disegni.js';

const { W, H, E, lerp, clamp, font } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const io = E.inOutSine, lin = (k) => k;
const PI = Math.PI;
const WORDS = await fetch('assets/parole.json').then((r) => r.json());
const norm = (s) => s.toLowerCase().replace(/[.,:;!?…«»]/g, '');
const R = (n) => WORDS.find((x) => x[3] === n)[0];
const RF = (n) => { const q = WORDS.filter((x) => x[3] === n); return q[q.length - 1][1]; };
const w = (p, r) => { const x = WORDS.find((q) => norm(q[2]) === norm(p) && (r === undefined || q[3] === r)); if (!x) throw new Error('parola ' + p + ' riga ' + r); return x[0]; };
const PAR = {}; for (const p of WORDS) (PAR[p[4]] = PAR[p[4]] || []).push(p);
// le battute che Luc racconta e che il personaggio «dice» muovendo la bocca: il tassista (riga 6), il chirurgo (riga 33, sotto la mascherina)
const RACCONTA = { tassista: [6] };
const parlaRighe = {}; for (const [n, l] of Object.entries(RACCONTA)) parlaRighe[n] = l.flatMap((r) => WORDS.filter((x) => x[3] === r));
const parla = (n, t) => [...(PAR[n] || []), ...(parlaRighe[n] || [])].some((p) => t >= p[0] - 0.03 && t <= p[1] + 0.02);
const batte = (t, s) => ((t + s * 1.37) % 3.1) < 0.11;                   // le palpebre

// ------------------------------------------------------------------ i tempi
const e = {};
function eventi() {
  Object.assign(e, {
    hook: R(1), intro: R(2), ignari: w('ignari', 2), autostrada: R(3), guanti: R(4), guanto1: w('prima', 4), guanto2: w('poi', 4),
    specchio: R(5), bravi: R(6), cruscotto: R(7), tesserino: R(8), foto: w('foto', 8), gira: w('gira', 9), sorride: w('sorride', 9),
    peggiore: R(10), sedile: w('sedile', 11), biondo: R(12), like: w('like', 13), iscr: w('iscriviti', 13), nessuno: R(14),
    cade: w('cade', 15), chini: w('chini', 15), fascette: R(16), chiama: R(17), n112: w('112', 17), mano: R(18), prende: w('prende', 18),
    amici: R(19), polso: R(20), dita: R(21), battiti: w('battiti', 21), cenno: R(22), radio: R(23), sala: w('sala', 23), primi: R(24),
    esce: R(25), sterrata: R(26), capannone: R(27), tredici: w('13', 27), serranda: R(28), valigie: R(29), barella: R(30), camice: R(31),
    indica: R(32), primo: R(33), cosaFai: R(34), cartaA: R(35), cartaB: R(36), cartaC: R(37), commenti: R(38), fine: M.CFG.duration || 148,
  });
}

// ------------------------------------------------------------------ gli oggetti di scena e i personaggi
let F = null, C = null, N = null, T = null, TP = [], P = {}, cam = null, IMG = {};
let TEL = null, TEL2 = null, TEL3 = null, TESS = null, SPEC = null, RADIO = null, FASC = null, FARI = [];
const NOMI = ['tu', 'liscio', 'biondo', 'tassista', 'enorme', 'dottore'];
function sta(n, padre, x, y, z, ry, o = {}) {
  const p = P[n]; padre.add(p.g); const acc = (ob) => { if (ob.userData.prop || ob.userData.nascosto) return; ob.visible = true; for (const c of ob.children) acc(c); }; acc(p.g); p.g.position.set(x, y, z); p.g.rotation.set(0, ry, 0); p.g.scale.set(1, 1, 1); p.posa(o);
  return p;
}
const siede = (n, padre, x, z, o = {}, cuscino = 0.49) => sta(n, padre, x, cuscino - P[n].S.seduto.fondo, z, o.ry || 0, { ...o, seduto: true });
const faccia = (n, t, f = {}) => { const o = { ...f }; if (!o.occhi && batte(t, n.length * 0.7)) o.occhi = 'chiusi'; return o; };
const bocca = (t, aperta = 'aperta', chiusa = 'sorriso') => (Math.floor(t * 11) % 2 ? aperta : chiusa);
function verso(p, lato, punto, giu = 0.08) {
  const sopra = p.busto.children[0]; p.g.updateMatrixWorld(true);
  const q = sopra.worldToLocal(punto.clone()), s = lato === 'S' ? -1 : 1, S = p.S;
  const mano = [(q.x - s * S.braccio[0]) * s, q.y - S.braccio[1], q.z - S.braccio[2]];
  return { gomito: [mano[0] * 0.45 + 0.03, mano[1] * 0.45 - giu, mano[2] * 0.45], mano };
}
const inAuto = (x, y, z) => { T.corpo.updateMatrixWorld(true); return T.corpo.localToWorld(V(x, y, z)); };
// le inquadrature: { a, b, set, A, B, e, prep(t, k), o }
const SH = [];
const sh = (a, b, set, A, B, ez, prep, o = {}) => SH.push({ a, b, set, A, B: B || A, e: ez || io, prep, o });
const C_ = (p, l, f = 40, r = 0) => ({ p, l, f, r });

// ------------------------------------------------------------------ il taxi sulle strade della notte
const VA = 15.0;                                                       // in autostrada (m/s a misura dei pupazzetti)
function inAutostrada(t, z0, t0) {                                     // il taxi sulla corsia di destra, da z0 al tempo t0
  const z = z0 + VA * (t - t0); N.scene.add(T.g); T.g.position.set(-5.6, 0, z); T.g.rotation.set(0, 0, 0); T.gira(z); T.peso(1, -1); T.segno.accesa(1);
  N.luci(t, { vicino: z }); return z;
}
function inRampa(t, t0, t1) {                                          // la rampa dell'uscita: un quarto di cerchio verso destra, rallentando
  const k = E.inOutSine(clamp((t - t0) / (t1 - t0))), a = k * PI / 2, c = N.RAMPA.c, r = N.RAMPA.r;
  N.scene.add(T.g); T.g.position.set(c.x + r * Math.cos(a), 0, c.z + r * Math.sin(a)); T.g.rotation.set(0, -a, 0); T.gira(a * r); T.peso(1, -1); N.luci(t, {});
}
function sulloSterrato(t, z0, t0, v = 7, stop = null) {               // lo sterrato: va avanti sobbalzando, si ferma a stop
  let z = z0 + v * (t - t0); if (stop !== null && z > stop) z = stop;
  const fermo = stop !== null && z >= stop - 0.01, b = fermo ? 0 : 0.012 * Math.sin(t * 23) + 0.008 * Math.sin(t * 37);
  N.scene.add(T.g); T.g.position.set(STERRATO_X - 0.6, b, z); T.g.rotation.set(0, 0, 0); T.gira(z); T.peso(1, -1); T.corpo.rotation.x = fermo ? 0 : 0.012 * Math.sin(t * 17);
  N.luci(t, {}); return z;
}
// dentro il taxi: il tassista e il liscio davanti; dietro il biondo (sinistra), tu in mezzo schiacciato, l'uomo enorme a destra
function abitacolo(t, o = {}) {
  T.plafo.intensity = 0.1 * (o.plafo ?? 1.6); T.navLuce.intensity = 0.3; CRUSC.intensity = o.cruscotto ?? 0.35;
  const tf = o.f || {};
  siede('tassista', T.corpo, 0.36, 0.38, { faccia: faccia('tassista', t, tf.tassista || { occhi: 'felici', bocca: parla('tassista', t) ? bocca(t, 'aperta', 'sorrisone') : 'sorrisone' }), testa: o.tT || [0, 0, 0], ry: o.tRy || 0,
    braccia: o.tB || { S: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: 0.3 }, D: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: -0.3 } } });
  siede('liscio', T.corpo, -0.36, 0.2, { faccia: faccia('liscio', t, tf.liscio || { sopracciglia: 'preoccupate', bocca: 'piatta' }), testa: o.lT || [0, 0, 0], ry: o.lRy || 0, chino: o.lC || [0, 0], braccia: o.lB || {} });
  siede('biondo', T.corpo, 0.44, -0.68, { faccia: faccia('biondo', t, tf.biondo || { sopracciglia: 'preoccupate', bocca: 'piatta' }), testa: o.bT || [0, 0, 0], braccia: o.bB || {} });
  const tu = siede('tu', T.corpo, 0.03, -0.68, { faccia: faccia('tu', t, tf.tu || { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' }), testa: o.tuT || [0, 0, 0], chino: o.tuC || [0, 0], braccia: o.tuB || {} });
  tu.g.scale.set(0.82, 1, 1);
  siede('enorme', T.corpo, -0.4, -0.64, { faccia: faccia('enorme', t, tf.enorme || { occhi: 'piccoli', bocca: 'piatta' }), testa: o.eT || [0, 0, 0.08], chino: o.eC || [0.04, 0],
    braccia: o.eB || { S: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 }, D: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: -1.4 } } });
  P.enorme.pezzi.scarpaS.visible = P.enorme.pezzi.scarpaD.visible = false;
  guanti(t);
  RADIO.visible = true; P.enorme.busto.children[0].add(RADIO); RADIO.position.set(-0.2, 0.62, 0.2); RADIO.rotation.set(0.15, 0.4, 0.1); RADIO.scale.setScalar(1.6);
  TESS.visible = true;
}
// i guanti di lattice dell'uomo enorme: la mano diventa azzurra quando il guanto è su (prima la sinistra, poi la destra)
const AZZURRO = new THREE.Color('#7FB4E8'), PELLE_E = new THREE.Color();
function guanti(t) {
  for (const [lato, t0] of [['S', e.guanto1 + 0.35], ['D', e.guanto2 + 0.35]]) P.enorme.mani[lato].children[0].material.color.copy(t >= t0 ? AZZURRO : PELLE_E);
}
// gli occhi del tassista nello specchietto
function specchio(o = {}) { D.occhiSpecchietto(SPEC.tela.getContext('2d'), 256, 72, o); SPEC.tex.needsUpdate = true; }

function inquadrature() {
  const fine = e.fine, IN = { rif: () => T.corpo };
  // ================================================================ «Avete scelto la A.»: la carta A grande sull'autostrada buia
  sh(0, e.hook - 0.2, 'N', C_([-12, 9, 120], [-5.6, 0.6, 150], 40), C_([-11, 8.4, 124], [-5.6, 0.6, 152], 40), io, (t) => { inAutostrada(t, 140, 0); abitacolo(t); }, { scelta: true, buio: 0.2 });
  // ================================================================ 1 · hook: «Stanotte qualcuno deciderà quanto vale il tuo corpo.» il capannone 13 da lontano, la luce sotto la serranda
  const CAPw = (x, y, z) => [STERRATO_X + x, y, PORTA_Z + z];
  sh(e.hook - 0.2, e.intro - 0.2, 'N', C_(CAPw(-8.5, 1.6, -16), CAPw(0, 0.6, 0), 48), C_(CAPw(-7.2, 1.5, -12.5), CAPw(0, 0.7, 0), 46), lin, (t) => {
    N.alza(0.03); N.luci(t, { dentro: 0.6 }); }, { buio: 0.35, lama: true });
  // ================================================================ 2 · introduzione: il taxi lascia il posteggio della fiera alle 4, poi la città buia
  const notteF = (t) => { F.luci(t, 1); for (const x of TP) x.segno.accesa(0); T.segno.accesa(1); D.quadrante(F.orologio.tela.getContext('2d'), 512, 28.0); F.orologio.tex.needsUpdate = true; };
  sh(e.intro - 0.2, e.ignari - 0.15, 'F', C_([7.5, 2.8, 0.4], [1.6, 0.9, 4.4], 44), C_([6.8, 2.6, 0.8], [-4.0, 0.9, 4.4], 44), io, (t) => {
    const k = Math.max(0, t - e.intro + 0.4), dx = 0.3 * k * k; notteF(t); F.scene.add(T.g); T.g.rotation.set(0, -PI / 2, 0); T.g.position.set(2.0 - dx, 0, 4.4); T.gira(dx); T.peso(1, -1); abitacolo(t); });
  const zC = (t) => 20 + 9 * (t - e.ignari);
  sh(e.ignari - 0.15, e.autostrada - 0.2, 'C', C_([3.2, 7.0, 6], [-1.6, 0.6, 26], 44), C_([3.0, 7.4, 8], [-1.6, 0.6, 40], 44), io, (t) => {
    C.scene.add(T.g); T.g.position.set(-1.6, 0, zC(t)); T.g.rotation.set(0, 0, 0); T.gira(zC(t)); T.peso(1, -1); T.segno.accesa(1); C.luci(t, 0, zC(t)); abitacolo(t); });
  // ================================================================ 3 · corpo: le luci della città finiscono, l'autostrada buia (da dietro, in alto)
  sh(e.autostrada - 0.2, e.guanti - 0.2, 'N', C_([-1.5, 5.2, -11], [0, 1.0, 9], 50), C_([-1.2, 5.6, -12], [0, 1.0, 9], 50), lin, (t) => {
    inAutostrada(t, -78, e.autostrada - 0.2); abitacolo(t); }, { rif: () => T.g });
  // i guanti: da davanti (larga, tutto il sedile dietro), l'uomo enorme che si infila i guanti uno alla volta
  const camNotte = C_([0.0, 1.27, 0.56], [0, 0.86, -0.7], 84), camFronte = C_([0.0, 1.28, 0.6], [-0.12, 0.9, -0.68], 76);
  sh(e.guanti - 0.2, e.specchio - 0.2, 'N', camFronte, C_([-0.05, 1.26, 0.56], [-0.2, 0.9, -0.66], 68), io, (t) => {
    inAutostrada(t, 120, e.guanti);
    const k1 = sm(e.guanto1 - 0.5, e.guanto1 + 0.3, t), k2 = sm(e.guanto2 - 0.5, e.guanto2 + 0.3, t), su = sm(e.guanti - 0.1, e.guanti + 0.4, t) * (1 - sm(e.guanto2 + 0.8, e.guanto2 + 1.3, t));
    // le mani alte davanti al suo petto: sopra i sottotitoli e sopra la testa del liscio (in primo piano a sinistra)
    const prima = t < e.guanto1 + 0.4, c = (dx, y, dz) => inAuto(-0.34 + dx, y, -0.28 + dz), Y = 0.98;
    const pS = prima ? c(0.1, Y + 0.02 * su, 0.06) : c(0.02 - 0.06 * k2, Y, 0.06), pD = prima ? c(-0.02 + 0.06 * k1, Y, 0.06) : c(-0.1, Y + 0.02 * su, 0.06);
    abitacolo(t, { eT: [0.35, 0, 0], f: { enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0, 0.8] }, tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [-1, 0.4] }, biondo: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'piatta', guarda: [-1, 0.3] } } });
    if (su > 0.01) P.enorme.posa({ seduto: true, chino: [0.1, 0], testa: [0.35, 0, 0], faccia: faccia('enorme', t, { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0, 0.8] }),
      braccia: { S: { ...verso(P.enorme, 'S', pS, 0.06), forma: prima ? 'aperta' : 'presa', giro: 1.0 }, D: { ...verso(P.enorme, 'D', pD, 0.06), forma: prima ? 'presa' : 'aperta', giro: -1.0 } } });
    guanti(t); P.tu.posa({ seduto: true, testa: [0.15, -0.7, 0], faccia: faccia('tu', t, { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [-1, 0.4] }) });
  }, IN);
  // lo specchietto: dagli occhi di tu (larga sull'abitacolo, poi più vicino allo specchietto): gli occhi del tassista che vi guardano
  const camDietro = C_([0.0, 1.3, -1.2], [0.0, 1.02, 1.2], 62), camTu = C_([0.03, 1.17, -0.62], [0.0, 1.2, 0.9], 64);
  sh(e.specchio - 0.2, e.cruscotto - 0.25, 'N', camTu, C_([0.03, 1.18, -0.5], [0.0, 1.26, 0.9], 46), io, (t) => {
    inAutostrada(t, 200, e.specchio); abitacolo(t, { tT: [0.15, 0.1, 0] }); P.tu.testa.visible = false; specchio({ felici: parla('tassista', t) || t > e.bravi + 0.3, guarda: 0 }); }, IN);
  // il tuo amico davanti guarda il cruscotto (da davanti, larga: il liscio che abbassa gli occhi, il tassista accanto)
  sh(e.cruscotto - 0.25, e.tesserino - 0.15, 'N', C_([0.22, 1.08, 0.74], [-0.36, 1.02, 0.2], 60), C_([0.2, 1.07, 0.72], [-0.36, 1.0, 0.22], 56), io, (t) => {
    inAutostrada(t, 260, e.cruscotto); abitacolo(t, { lT: [0.55 * sm(e.cruscotto, e.cruscotto + 0.6, t), -0.25, 0], f: { liscio: { occhi: 'punto', sopracciglia: 'preoccupate', bocca: 'piatta', guarda: [0.3, 1] } } }); }, IN);
  // il tesserino: la foto di un altro uomo (sul cruscotto davanti al liscio); poi il tassista lo gira e sorride
  sh(e.tesserino - 0.15, e.gira - 0.1, 'N', C_([-0.34, 1.13, 0.5], [-0.36, 0.955, 0.77], 46), C_([-0.34, 1.11, 0.54], [-0.36, 0.955, 0.77], 42), io, (t) => {
    inAutostrada(t, 320, e.tesserino); abitacolo(t, { lT: [0.55, -0.25, 0], f: { liscio: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [0.3, 1] } } }); }, { ...IN, buio: 0.15 });
  sh(e.gira - 0.1, e.peggiore - 0.2, 'N', C_([-0.6, 1.55, 1.9], [0.12, 1.06, 0.42], 54), C_([-0.55, 1.52, 1.78], [0.12, 1.06, 0.42], 50), io, (t) => {
    inAutostrada(t, 380, e.gira); const k = sm(e.gira, e.gira + 0.45, t), sorr = t > e.sorride - 0.1;
    const mano = inAuto(lerp(0.2, -0.3, sm(e.gira - 0.3, e.gira, t)) + (k > 0.9 ? 0.3 * sm(e.gira + 0.5, e.gira + 0.9, t) : 0), 0.95, 0.74);
    abitacolo(t, { tT: [0.05, sorr ? -0.75 : -0.35, 0], lT: [0.3, 0.2, 0], f: { tassista: sorr ? { occhi: 'piccoli', sopracciglia: 'giu', bocca: 'sorrisone', boccaW: 86 } : { occhi: 'punto', bocca: 'piatta' }, liscio: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [1, 0] } } });
    const bD = verso(P.tassista, 'S', mano, 0.05); P.tassista.posa({ seduto: true, testa: [0.05, sorr ? -0.75 : -0.35, 0], faccia: faccia('tassista', t, sorr ? { occhi: 'piccoli', sopracciglia: 'giu', bocca: 'sorrisone', boccaW: 86 } : { occhi: 'punto', bocca: 'piatta' }),
      braccia: { D: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: -0.3 }, S: t < e.gira + 0.9 ? { ...bD, forma: 'aperta', giro: 1.2 } : { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: 0.3 } } });
    TESS.rotation.set(-PI + 0.9 + PI * k, 0, PI);
  }, { ...IN, luceSotto: true });
  // ================================================================ 4 · loop aperto: «la cosa peggiore è sotto il suo sedile» (la camera scende piano verso il buio sotto il sedile)
  sh(e.peggiore - 0.2, e.biondo - 0.2, 'N', C_([0.2, 1.05, -0.95], [0.33, 0.3, 0.05], 58), C_([0.27, 0.62, -0.45], [0.33, 0.23, 0.04], 56), lin, (t) => {
    inAutostrada(t, 140, e.peggiore); abitacolo(t); }, { ...IN, buio: 0.45 });
  // ================================================================ 5 · corpo: il biondo prova a sdrammatizzare: «Ehi! Like e iscriviti!» (largo, tutti e tre)
  sh(e.biondo - 0.2, e.nessuno - 0.15, 'N', C_([0.15, 1.22, 0.45], [0.2, 0.98, -0.7], 64), C_([0.17, 1.21, 0.42], [0.22, 0.98, -0.7], 62), io, (t) => {
    inAutostrada(t, 220, e.biondo); const p = parla('biondo', t);
    abitacolo(t, { bT: [0.05, -0.25, 0.08], bB: { D: { gomito: [0.1, 0.08, 0.04], mano: [0.13 + 0.04 * Math.sin(t * 11), 0.24, 0.06] } },
      f: { biondo: { occhi: p ? 'felici' : 'punto', bocca: p ? bocca(t) : 'sorriso', sopracciglia: 'preoccupate' }, tu: { occhi: 'punto', sopracciglia: 'preoccupate', bocca: 'piatta', guarda: [1, 0] } } }); }, { ...IN, like: true });
  // nessuno ride: la telecamera notturna, larga
  sh(e.nessuno - 0.15, e.cade - 0.2, 'N', camNotte, C_([0.0, 1.26, 0.52], [0, 0.88, -0.7], 78), io, (t) => {
    inAutostrada(t, 300, e.nessuno); abitacolo(t, { f: { biondo: { occhi: 'punto', bocca: 'piatta' }, tu: { occhi: 'punto', bocca: 'piatta' }, enorme: { occhi: 'piccoli', bocca: 'piatta', guarda: [-0.6, 0] } }, eT: [0, -0.5, 0.08] }); }, { ...IN, notte: true, ora: '04:44:51' });
  // ti cade il telefono, ti chini a prenderlo (larga, da davanti a destra)
  sh(e.cade - 0.2, e.fascette - 0.2, 'N', C_([0.3, 1.25, 0.05], [0.0, 0.62, -0.5], 62), C_([0.28, 1.2, 0.0], [0.02, 0.5, -0.45], 60), io, (t) => {
    inAutostrada(t, 360, e.cade); const giu = sm(e.chini - 0.1, e.chini + 0.6, t), cade = sm(e.cade, e.cade + 0.35, t);
    abitacolo(t, { tuC: [0.55 * giu, 0], tuT: [0.3 * giu, 0, 0], tuB: { D: { gomito: [0.04, -0.12, 0.12], mano: [0.0, -0.2 - 0.12 * giu, 0.24], forma: 'aperta' } } });
    TEL.g.visible = true; T.corpo.add(TEL.g); TEL.g.scale.setScalar(1.4); TEL.g.position.copy(T.corpo.worldToLocal(inAuto(0.02, lerp(0.62, PAV + 0.012, cade * cade), lerp(-0.42, -0.3, cade)))); TEL.g.rotation.set(-PI / 2 * cade, 0.4, 0);
    TEL.disegna({ chiama: 0 }); }, IN);
  // le fascette sotto il sedile del tassista, nella luce del telefono
  sh(e.fascette - 0.2, e.chiama - 0.15, 'N', C_([0.13, 0.62, -0.46], [0.3, 0.22, -0.03], 56), C_([0.14, 0.58, -0.4], [0.3, 0.22, -0.03], 52), io, (t) => {
    inAutostrada(t, 420, e.fascette); abitacolo(t); FASC.visible = true; LUCE_TEL.intensity = 0.55; LUCE_TEL.position.set(0.08, PAV + 0.12, -0.3); TEL.g.visible = true; T.corpo.add(TEL.g); TEL.g.position.set(0.04, PAV + 0.012, -0.3); TEL.g.rotation.set(-PI / 2, 0.4, 0); TEL.g.scale.setScalar(1.4); }, { ...IN, buio: 0.3 });
  // di nascosto provi a chiamare il 112 (da davanti, larga: tu chino col telefono basso, l'uomo enorme che guarda fuori)
  sh(e.chiama - 0.15, e.mano - 0.15, 'N', C_([0.02, 1.3, 0.2], [0.02, 0.76, -0.42], 54), C_([0.02, 1.27, 0.14], [0.02, 0.76, -0.42], 50), io, (t) => {
    inAutostrada(t, 160, e.chiama); const cif = '112'.slice(0, clamp(Math.floor((t - e.chiama - 0.3) / 0.45) + 1, 0, 3));
    abitacolo(t, { tuC: [0.25, 0], tuT: [0.45, 0, 0], eT: [0, -1.0, 0.05], f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'piatta', guarda: [0, 1] }, enorme: { occhi: 'piccoli', bocca: 'piatta', guarda: [-1, 0] } },
      tuB: { S: { gomito: [0.02, -0.12, 0.1], mano: [0.08, -0.12, 0.2], forma: 'presa', giro: 1.6 }, D: { gomito: [0.02, -0.12, 0.1], mano: [0.05, -0.1, 0.22], forma: 'indice', giro: -1.6 } } });
    TEL.g.visible = true; P.tu.g.add(TEL.g); TEL.g.position.set(0.0, 0.46, 0.22); TEL.g.rotation.set(-PI / 2, 0, 0); TEL.g.scale.setScalar(1.6);
    TEL.disegna112(cif); LUCE_TEL.intensity = 0.12; LUCE_TEL.position.copy(T.corpo.worldToLocal(inAuto(0.03, 0.8, -0.35))); }, IN);
  // una mano enorme ti stringe il polso e ti prende il telefono; poi prende anche quelli dei tuoi amici (larga, dal parabrezza)
  sh(e.mano - 0.15, e.polso - 0.2, 'N', C_([0.0, 1.27, 0.62], [0, 0.9, -0.65], 76), C_([0.0, 1.26, 0.58], [0, 0.9, -0.65], 74), io, (t) => {
    inAutostrada(t, 230, e.mano); const presa = sm(e.mano - 0.05, e.mano + 0.3, t), via = sm(e.prende + 0.1, e.prende + 0.7, t), amici = sm(e.amici, e.amici + 0.6, t), dato = sm(e.amici + 0.6, e.amici + 1.3, t);
    const polso = inAuto(0.0, 0.78, -0.36), pTel = polso.clone().lerp(inAuto(-0.32, 0.95, -0.42), via);
    abitacolo(t, { eT: [0, 0.6, 0.05], f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'urlo', boccaW: 50 }, enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta' }, biondo: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' } },
      tuB: { S: { gomito: [0.02, -0.12, 0.1], mano: [0.08, -0.12, 0.2], forma: 'presa', giro: 1.6 } } });
    const bD = verso(P.enorme, 'D', via > 0.5 ? pTel : polso.clone().lerp(polso, presa), 0.05), bS = verso(P.enorme, 'S', inAuto(-0.1 + 0.15 * amici, 0.92 + 0.06 * amici, -0.2 + 0.15 * amici), 0.05);
    P.enorme.posa({ seduto: true, chino: [0.06, 0], testa: [0, 0.6 - 0.9 * amici, 0.05], faccia: faccia('enorme', t, { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta' }),
      braccia: { D: { ...bD, forma: 'presa', giro: -1.4 }, S: amici > 0 ? { ...bS, forma: 'aperta', giro: 2.6 } : { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 } } });
    TEL.g.visible = true; T.corpo.add(TEL.g); TEL.g.scale.setScalar(1.6); TEL.g.position.copy(T.corpo.worldToLocal(pTel.clone().add(V(0, 0.03, 0)))); TEL.g.rotation.set(-0.6, PI, 0.3); TEL.disegna112('112');
    // gli amici gli danno i loro telefoni: il biondo da sinistra, il liscio da davanti (girato)
    if (amici > 0) {
      const mano = inAuto(-0.1 + 0.15 * amici, 0.94 + 0.06 * amici, -0.2 + 0.15 * amici);
      const pB = inAuto(0.36, 0.86, -0.4).lerp(mano, dato), pL = inAuto(-0.3, 1.0, 0.1).lerp(mano.clone().add(V(0, 0.03, 0)), dato);
      const bb = verso(P.biondo, 'D', pB, 0.05); P.biondo.posa({ seduto: true, faccia: faccia('biondo', t, { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' }), braccia: { D: { ...bb, forma: 'presa', giro: -1.2 } } });
      const bl = verso(P.liscio, 'S', pL, 0.05); P.liscio.posa({ seduto: true, testa: [0, 2.2, 0], faccia: faccia('liscio', t, { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' }), braccia: { S: { ...bl, forma: 'presa', giro: 1.2 } } });
      for (const [tt, p] of [[TEL2, pB], [TEL3, pL]]) { tt.visible = true; T.corpo.add(tt); tt.position.copy(T.corpo.worldToLocal(p.clone().add(V(0, 0.025, 0)))); tt.rotation.set(-0.8, PI, 0); tt.scale.setScalar(1.5); }
    }
  }, IN);
  // ma il tuo polso non lo lascia: due dita sulla vena, conta i battiti (da davanti a destra, larga sui due)
  sh(e.polso - 0.2, e.cenno - 0.2, 'N', C_([-0.36, 1.18, 0.35], [-0.18, 0.88, -0.55], 54), C_([-0.33, 1.15, 0.3], [-0.16, 0.86, -0.55], 48), io, (t) => {
    inAutostrada(t, 300, e.polso); const conta = t > e.dita;
    const polso = inAuto(-0.06, 0.8, -0.38);
    abitacolo(t, { eT: [0.35, 0.35, 0.05], f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: t > e.dita + 0.5 }, enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: conta ? bocca(t * 0.6, 'piatta', 'piatta') : 'piatta', guarda: [0.4, 0.8] } },
      tuB: { S: { ...verso(P.tu, 'S', polso.clone().add(V(0.03, 0, 0)), 0.05), forma: 'aperta', giro: 1.4 } } });
    const bD = verso(P.enorme, 'D', polso, 0.04); P.enorme.posa({ seduto: true, chino: [0.1, 0], testa: [0.35, 0.35, 0.05], faccia: faccia('enorme', t, { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0.4, 0.8] }),
      braccia: { D: { ...bD, forma: conta ? 'indice' : 'presa', giro: -1.6 }, S: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 } } });
    guanti(t); P.liscio.g.visible = false;                           // il liscio è davanti alla camera
  }, { ...IN, battito: true });
  // il cenno al tassista (gli occhi nello specchietto), la radio che gracchia: «La sala è pronta.» (da dietro, larga)
  sh(e.cenno - 0.2, e.radio - 0.1, 'N', camFronte, C_([0.0, 1.27, 0.56], [-0.14, 0.92, -0.68], 72), io, (t) => {
    inAutostrada(t, 360, e.cenno); const c = Math.sin(clamp((t - e.cenno - 0.2) / 0.6) * PI);
    abitacolo(t, { eT: [0.3 * c, 0.15, 0.05], f: { enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0.6, 0] } } }); }, IN);
  sh(e.radio - 0.1, e.primi - 0.2, 'N', C_([0.0, 1.27, 0.56], [-0.08, 0.9, -0.7], 80), C_([-0.02, 1.26, 0.52], [-0.12, 0.92, -0.7], 74), io, (t) => {
    inAutostrada(t, 420, e.radio); const su = sm(e.radio, e.radio + 0.5, t);
    const pR = inAuto(-0.28, lerp(0.95, 1.18, su), lerp(-0.42, -0.32, su));
    abitacolo(t, { eT: [0.1, 0.2, 0.05], f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [-1, 0] }, enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0, 0.4] } } });
    const bS = verso(P.enorme, 'S', pR, 0.05); P.enorme.posa({ seduto: true, chino: [0.04, 0], testa: [0.1, 0.2, 0.05], faccia: faccia('enorme', t, { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [0, 0.4] }),
      braccia: { S: { ...bS, forma: 'presa', giro: 1.4 }, D: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: -1.4 } } });
    T.corpo.add(RADIO); RADIO.position.copy(T.corpo.worldToLocal(pR.clone().add(V(0, 0.08, 0)))); RADIO.rotation.set(0, PI + 0.3, 0); RADIO.scale.setScalar(1.6);
    LED.visible = t > e.radio && t < RF(23) + 0.2 && Math.floor(t * 9) % 2 === 0; guanti(t);
  }, { ...IN, notte: true, ora: '04:52:30' });
  // ================================================================ 6 · loop aperto: «E tra poco capirai che non siete i primi.» il taxi solo nel buio, dall'alto
  sh(e.primi - 0.2, e.esce - 0.2, 'N', C_([-18, 14, 172], [-5.6, 0, 200], 42), C_([-15, 11, 190], [-5.6, 0, 222], 42), lin, (t) => {
    inAutostrada(t, 186, e.primi - 0.2); abitacolo(t); }, { buio: 0.3 });
  // ================================================================ 7 · corpo: l'uscita alle 5 e 47 (il cartello verde, la rampa), lo sterrato, il capannone 13
  sh(e.esce - 0.2, w('esce', 25) + 0.2, 'N', C_([-14, 6.5, 418], [-5.6, 2.0, 446], 48), C_([-14, 6.3, 422], [-5.6, 2.2, 452], 48), lin, (t) => {
    inAutostrada(t, 428, e.esce - 0.2); abitacolo(t); }, {});
  sh(w('esce', 25) + 0.2, e.sterrata - 0.2, 'N', C_([-19, 6, 474], [-9, 0.5, 487], 50), C_([-22, 5.5, 482], [-18, 0.5, 499], 50), io, (t) => {
    inRampa(t, w('esce', 25) + 0.2, e.sterrata + 0.3); abitacolo(t); }, {});
  sh(e.sterrata - 0.2, e.capannone - 0.2, 'N', C_([STERRATO_X + 6, 2.2, 150], [STERRATO_X - 0.6, 0.6, 132], 52), C_([STERRATO_X + 5.5, 2.4, 152], [STERRATO_X - 0.6, 0.6, 175], 52), io, (t) => {
    sulloSterrato(t, 128, e.sterrata - 0.2, 7); abitacolo(t); }, { polvere: true });
  sh(e.capannone - 0.2, e.tredici - 0.3, 'N', C_(CAPw(7, 3.2, -22), CAPw(-0.6, 1.2, -6), 46), C_(CAPw(6.5, 3.0, -20), CAPw(-0.6, 1.4, -4), 46), io, (t) => {
    sulloSterrato(t, 238, e.capannone - 0.2, 6, PORTA_Z - 7.0); abitacolo(t); }, {});
  sh(e.tredici - 0.3, e.serranda - 0.2, 'N', C_(CAPw(-4.5, 2.4, -14), CAPw(0, 4.0, 0), 44), C_(CAPw(-3.8, 2.6, -12), CAPw(0, 4.0, 0), 40), io, (t) => {
    sulloSterrato(t, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); abitacolo(t); }, {});
  // la serranda si alza: da fuori, dietro il taxi; la luce bianca che esce e investe il taxi
  sh(e.serranda - 0.2, e.valigie - 0.2, 'N', C_(CAPw(-1.7, 1.75, -13.6), CAPw(0, 1.5, 0), 44), C_(CAPw(-1.5, 1.7, -12.8), CAPw(0, 1.6, 0), 42), io, (t) => {
    sulloSterrato(t, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); const k = sm(e.serranda, e.serranda + 1.6, t); N.alza(k); N.luci(t, { dentro: 0.3 + 0.7 * k }); abitacolo(t); }, { bianco: (t) => 0.18 * sm(e.serranda + 0.4, e.serranda + 1.6, t) });
  // dentro: la montagna di valigie e zaini (larga, dalla porta)
  sh(e.valigie - 0.2, e.barella - 0.2, 'N', C_(CAPw(0.0, 1.5, -0.8), CAPw(0, 0.6, 6.0), 70), C_(CAPw(0.0, 1.45, 0.2), CAPw(0, 0.6, 7.0), 66), io, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); sulloSterrato(t, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); abitacolo(t); }, {});
  const dottore = (t, o = {}) => sta('dottore', N.CAP, 0.85 + (o.dx || 0), 0, N_BZ - 0.6 + (o.dz || 0), PI + (o.gira || 0), { faccia: faccia('dottore', t, { occhi: 'piccoli', sopracciglia: 'giu', bocca: 'piatta', baffi: false, mascherina: true, guarda: [o.guarda || 0, 0] }), testa: [0, o.testa || 0, 0], braccia: o.br || {} });
  // in fondo, sotto una luce bianca, la barella (larga, la camera avanza piano)
  sh(e.barella - 0.2, e.camice - 0.2, 'N', C_(CAPw(0.0, 1.45, 6.2), CAPw(0, 1.6, N_BZ), 52), C_(CAPw(0.0, 1.4, 7.4), CAPw(0, 1.6, N_BZ), 50), lin, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); dottore(t, { dx: 0.4, dz: 3.2, testa: 0 }); }, {});   // fermo nella penombra, oltre la luce: lo si vede prima che la voce lo dica
  // l'uomo in camice accanto alla barella, che vi guarda uno per uno (da dietro la serranda, larga)
  sh(e.camice - 0.2, e.indica - 0.15, 'N', C_(CAPw(-0.8, 1.35, 4.2), CAPw(0.6, 0.95, N_BZ - 0.6), 42), C_(CAPw(-0.6, 1.3, 5.6), CAPw(0.7, 0.98, N_BZ - 0.6), 40), io, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); const g = Math.sin((t - e.camice) * 2.2) * 0.55; dottore(t, { testa: g, guarda: g > 0 ? -0.8 : 0.8 }); }, {});
  // poi indica il biondo
  sh(e.indica - 0.15, e.primo - 0.1, 'N', C_(CAPw(-1.6, 1.15, N_BZ - 1.5), CAPw(0.5, 1.0, N_BZ - 0.9), 48), C_(CAPw(-1.5, 1.15, N_BZ - 1.4), CAPw(0.5, 1.0, N_BZ - 0.9), 46), io, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); const k = sm(e.indica, e.indica + 0.5, t);
    dottore(t, { gira: 0.25, testa: 0.1, guarda: -0.4, br: { D: { gomito: [0.02, 0.06 * k, 0.2 * k], mano: [0.0, 0.1 * k, 0.44 * k], forma: k > 0.5 ? 'indice' : 'aperta', giro: -1.4 } } }); }, {});
  // «Lui per primo.»: il biondo, terrorizzato, nella luce bianca (da fuori, il parabrezza, larga su tutti e tre)
  sh(e.primo - 0.1, e.cosaFai - 0.2, 'N', C_([0.0, 1.26, 0.3], [0.25, 1.05, -0.66], 66), C_([0.0, 1.25, 0.24], [0.28, 1.05, -0.66], 60), io, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); sulloSterrato(t, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0);
    abitacolo(t, { bT: [0, -0.25 * sm(e.primo, e.primo + 0.4, t), 0], f: { biondo: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'urlo', boccaW: 50, goccia: true }, tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [1, 0] }, liscio: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' } } }); }, { ...IN, scuoti: [e.primo, 0.6, 0.008] });
  // ================================================================ 8 · chiamata all'azione: cosa fai? Sotto le carte, il taxi davanti al capannone aperto
  sh(e.cosaFai - 0.2, fine + 1, 'N', C_(CAPw(-6.5, 2.6, -16.5), CAPw(-0.3, 1.2, -3), 46), C_(CAPw(-6.2, 2.5, -15.5), CAPw(-0.3, 1.2, -3), 44), io, (t) => {
    N.alza(1); N.luci(t, { dentro: 1 }); sulloSterrato(t, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); abitacolo(t); }, { carte: true });
}
let N_BZ = 12, PAV = 0.215, LUCE_TEL = null, LED = null, CRUSC = null;

// ------------------------------------------------------------------ una inquadratura al tempo t
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function inquadratura(t) {
  let s = SH[0]; for (const x of SH) if (t >= x.a) s = x;
  const k = s.e(clamp((t - s.a) / Math.max(0.001, s.b - s.a)));
  return { ...s, k, cam: v3(s.A.p, s.B.p, k), look: v3(s.A.l, s.B.l, k), fov: lerp(s.A.f, s.B.f, k), roll: lerp(s.A.r || 0, s.B.r || 0, k) };
}
const veloce = () => false;
function scena(t) {
  // tutto nascosto e in posizione di riposo: ogni inquadratura mette quello che le serve
  for (const n of NOMI) { P[n].g.visible = false; P[n].g.scale.set(1, 1, 1); }
  for (const x of [TEL.g, TEL2, TEL3, FASC, RADIO]) x.visible = false; LED.visible = false; LUCE_TEL.intensity = 0; CRUSC.intensity = 0;
  for (const p of Object.values(T.porte)) { p.apri(0); p.cern.position.x = p.lato * 0.75; } T.peso(0, -1); T.plafo.intensity = 0; T.corpo.rotation.x = 0;
  TESS.rotation.set(-PI + 0.9, 0, PI); TESS.visible = true; N.alza(0); N.luci(t, {});
  const q = inquadratura(t);
  q.prep(t, q.k);
  return q;
}
function camera(q, t) {
  let p = V(...q.cam), l = V(...q.look);
  if (q.o.segui) { const s = q.o.segui(t); if (s) l = V(...s); }
  if (q.o.rif) { const r = q.o.rif(); r.updateMatrixWorld(true); p = r.localToWorld(p); l = r.localToWorld(l); }
  if (q.o.scuoti) { const [t0, d, a] = q.o.scuoti; if (t > t0 && t < t0 + d) { const k = 1 - (t - t0) / d; p.add(V((M.hash01(Math.floor(t * 60), 1) - 0.5) * a * k * 2, (M.hash01(Math.floor(t * 60), 2) - 0.5) * a * k * 2, 0)); } }
  cam.position.copy(p); cam.up.set(Math.sin(q.roll), Math.cos(q.roll), 0); cam.lookAt(l); cam.fov = q.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
}
const SCENE = () => ({ F: F.scene, C: C.scene, N: N.scene });
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H, p.z]; };

// ------------------------------------------------------------------ le immagini delle carte (fatte una volta all'avvio)
function scatta(scene, c, w2 = 600, h2 = 480) {
  const cm = new THREE.PerspectiveCamera(c.f, w2 / h2, 0.03, 300); cm.position.set(...c.p); cm.lookAt(...c.l);
  const lt = new THREE.PointLight(0xFFE6CC, 2.5, 6, 1.5); lt.position.copy(cm.position); scene.add(lt);
  G.R.setSize(w2, h2, false); G.R.setClearColor(0x000000, 1); G.R.render(scene, cm);
  const cv = document.createElement('canvas'); cv.width = w2; cv.height = h2; cv.getContext('2d').drawImage(G.R.domElement, 0, 0, w2, h2);
  G.R.setSize(W, H, false); scene.remove(lt); return cv;
}

// ------------------------------------------------------------------ prova a vuoto (render.mjs --secco): la logica senza disegnare il 3D
let PROVA = null;
window.__prova = (t) => {
  try {
    if (!PROVA) { PROVA = document.createElement('canvas'); PROVA.width = W; PROVA.height = H; }
    const q = scena(t); camera(q, t); if ([...cam.position.toArray(), cam.fov].some((x) => !Number.isFinite(x))) throw new Error('camera non valida');
    const c = PROVA.getContext('2d'); post(c, t, q);
    for (const n of NOMI) { const p = P[n]; if (!p.g.visible || !p.testa.visible) continue; let vis = true; for (let o = p.g; o; o = o.parent) if (!o.visible) vis = false; if (!vis) continue;
      p.testa.updateMatrixWorld(true); const h = V().setFromMatrixPosition(p.testa.matrixWorld), sc = new THREE.Vector3(); p.testa.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
      const d = cam.position.distanceTo(h), lim = p.S.R * Math.max(sc.x, sc.y) * 1.12 + 0.05; if (d < lim) return `camera dentro la testa di ${n}: ${d.toFixed(3)} < ${lim.toFixed(3)}`; }
    return null;
  } catch (err) { return String((err && err.stack) || err).slice(0, 400); }
};

// ------------------------------------------------------------------ il film
function post(ctx, t, q) {
  if (q.o.buio) { const g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.15, W / 2, H * 0.5, H * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${q.o.buio + 0.3})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (q.o.bianco) { const k = q.o.bianco(t); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(225,235,255,${k})`; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
  if (q.o.notte) D.telecameraNotte(ctx, t, D.oraDi(t, q.a, q.o.ora || '04:40:00'), 0);
  if (q.o.like) D.likeIscriviti(ctx, t, e.like - 0.05, e.iscr - 0.05, e.nessuno - 0.15);
  // la vignettatura di notte e la grana
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.52, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (q.o.scelta) D.sceltaFatta(ctx, t, 0.15, e.hook - 0.25, IMG.sceltaA);
  if (q.o.carte) D.carte(ctx, t, e, IMG);
  D.sottotitolo(ctx, t, WORDS, { y: q.o.carte ? H * 0.8 : q.o.scelta ? H * 0.7 : H * 0.64 });
  if (t > e.fine - 0.6) { ctx.fillStyle = `rgba(0,0,0,${sm(e.fine - 0.6, e.fine, t)})`; ctx.fillRect(0, 0, W, H); }
}
M.film({
  fonts: [font(118, 800, 'Sub'), font(60, 700, 'Sub'), font(60, 900, 'Sub')],
  samples: 1, shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaGradini([26, 48, 100, 182, 255]); eventi();
    cam = G.camera(40, 0.03, 320);
    F = await fiera(); C = await citta(); N = await notte2(); N_BZ = N.BZ;
    T = await taxi({ insegna: 'TAXI' });
    for (const x of [-5.5, -1.8, 5.8]) { const t = await taxi({ insegna: 'TAXI' }); t.g.position.set(x, 0, 4.4); t.g.rotation.y = -PI / 2; F.scene.add(t.g); TP.push(t); }
    for (const n of NOMI) P[n] = await pupazzo(n === 'dottore' ? 'tassista' : n);
    PELLE_E.set(P.enorme.S.pelle); for (const l of ['S', 'D']) P.enorme.mani[l].children[0].material = P.enorme.mani[l].children[0].material.clone();
    // il chirurgo: il corpo del tassista col camice bianco, i pantaloni verdi, la cuffia, la mascherina e i guanti azzurri; niente coppola
    { const d = P.dottore; d.pezzi.cappello.visible = false; d.pezzi.cappello.userData.nascosto = true;
      const tinta = (pz, col) => { if (!pz) return; pz.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshToonMaterial) { o.material = o.material.clone(); o.material.color.set(col); } }); };
      tinta(d.pezzi.maglia, '#F1F1EC'); tinta(d.pezzi.sotto, '#6FA898'); tinta(d.pezzi.seduto, '#6FA898'); tinta(d.pezzi.scarpaS, '#E8E8E2'); tinta(d.pezzi.scarpaD, '#E8E8E2');
      for (const l of ['S', 'D']) tinta(d.mani[l], '#7FB4E8');
      if (d.pezzi.maglia) d.pezzi.maglia.traverse((o) => { if (o.isMesh && o.material.map) { o.material.map = null; o.material.needsUpdate = true; } });
      const cuf = await modello('cuffia', { spessore: 0.004 }); cuf.position.set(-d.S.testa[0], -d.S.testa[1], -d.S.testa[2]); d.testa.add(cuf); }
    // i telefoni (quello di tu ha lo schermo disegnato), il tesserino, lo specchietto, la radio col led, le fascette
    const telefono = (schermo = '#1E2A44') => { const g = new THREE.Group(); g.add(scatola(0.05, 0.095, 0.008, '#1B1B20', { spessore: 0.002 }));
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.086), new THREE.MeshBasicMaterial({ color: new THREE.Color(schermo) })); s.position.z = 0.0045; g.add(s); g.userData.prop = true; return g; };
    { const g = new THREE.Group(); g.add(scatola(0.05, 0.095, 0.008, '#1B1B20', { spessore: 0.002 }));
      const tx = tela(256, 512, () => {}); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.086), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); s.position.z = 0.0045; g.add(s);
      TEL = { g, disegna: (o) => { D.schermoTelefono(tx.image.getContext('2d'), 256, 512, o); tx.needsUpdate = true; }, disegna112: (c) => { D.schermoTelefono112(tx.image.getContext('2d'), 256, 512, c); tx.needsUpdate = true; } };
      g.userData.prop = true; }
    TEL2 = telefono('#2A3B5E'); TEL3 = telefono('#3A2A44');
    { const tx = tela(512, 330, (c, w2, h2) => D.tesserino(c, w2, h2)); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
      TESS = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.064), new THREE.MeshToonMaterial({ map: tx, side: THREE.DoubleSide })); TESS.position.set(-0.36, 0.955, 0.77); TESS.rotation.set(-PI + 0.9, 0, PI); T.corpo.add(TESS); }
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.048), new THREE.MeshBasicMaterial({ map: tex })); m.material.color.setScalar(0.85); m.position.set(0, 1.3 - 0.0035, 0.62 - 0.0135); m.rotation.set(0.1, PI, 0); T.corpo.add(m);
      SPEC = { tela: cv, tex }; D.occhiSpecchietto(cv.getContext('2d'), 256, 72, { felici: true }); tex.needsUpdate = true; }
    RADIO = await modello('radio', { spessore: 0.003 }); RADIO.userData.prop = true;
    LED = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.3) })); LED.position.set(-0.02, 0.07, 0.02); RADIO.add(LED);
    { const tap = scatola(1.16, 0.006, 2.2, '#1C1C21', { spessore: 0 }); tap.position.set(0, PAV + 0.003, 0.15); T.corpo.add(tap); }
    FASC = await modello('fascette', { colore: '#EDEDE6', spessore: 0, ombra: false }); FASC.position.set(0.191, PAV + 0.006, -0.018); FASC.rotation.y = 0.3; FASC.scale.setScalar(1.0); T.corpo.add(FASC); FASC.userData.prop = true;   // fascette senza contorno: sulle strisce sottili il guscio nero bucava la superficie
    LUCE_TEL = new THREE.PointLight(0xA8C8FF, 0, 1.2, 1.5); T.corpo.add(LUCE_TEL);
    CRUSC = new THREE.PointLight(0xFFD7A8, 0, 1.9, 1.4); CRUSC.position.set(0.0, 1.0, 0.55); T.corpo.add(CRUSC);
    // i fari del taxi: due coni di luce in avanti e in basso
    for (const s of [-1, 1]) { const f = new THREE.SpotLight(0xFFF1D0, 16, 36, 0.5, 0.5, 1.0); f.position.set(s * 0.5, 0.6, 1.55); f.target.position.set(s * 0.6, 0, 9); T.corpo.add(f, f.target); FARI.push(f); }
    for (const tt of [TEL2, TEL3]) T.corpo.add(tt);
    F.scene.updateMatrixWorld(true); C.scene.updateMatrixWorld(true); N.scene.updateMatrixWorld(true);
    inquadrature();
    D.schermoTassametro(T.met.tela.getContext('2d'), 256, 96); T.met.tex.needsUpdate = true;
    D.navigatoreInViaggio(T.nav.tela.getContext('2d'), 640, 400, 0.62); T.nav.tex.needsUpdate = true;   // il percorso dell'episodio 1, a metà strada
    console.error('INQUADRATURE ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
    // le immagini delle carte: la A dell'episodio 1 (tu schiacciato accanto all'uomo enorme), la A e la B di oggi
    scena(e.mano + 3.0); N.scene.add(T.g); T.g.position.set(-5.6, 0, 200); T.g.rotation.set(0, 0, 0); T.peso(1, -1); abitacolo(e.mano + 3.0, { f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } } }); T.g.updateMatrixWorld(true);
    { const p = (x, y, z) => T.corpo.localToWorld(V(x, y, z)).toArray(); IMG.sceltaA = scatta(N.scene, { p: p(0.0, 1.2, 0.45), l: p(0, 0.9, -0.7), f: 58 }); }
    scena(e.cartaA); sulloSterrato(e.cartaA, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); N.alza(1); N.luci(e.cartaA, { dentro: 1 });
    T.porte.PD.apri(1); sta('tu', N.scene, STERRATO_X - 0.6 - 1.25, 0, PORTA_Z - 7.3, -PI / 2, { faccia: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'piatta' }, braccia: { S: { gomito: [0.1, 0.06, 0.04], mano: [0.12, 0.22, 0.06], forma: 'aperta' }, D: { gomito: [0.1, 0.06, 0.04], mano: [0.12, 0.22, 0.06], forma: 'aperta' } } });
    N.scene.updateMatrixWorld(true);
    IMG.cartaA = scatta(N.scene, { p: [STERRATO_X - 3.2, 1.3, PORTA_Z - 9.6], l: [STERRATO_X - 1.6, 0.8, PORTA_Z - 6.8], f: 48 });
    scena(e.cartaA); sulloSterrato(e.cartaA, PORTA_Z - 7, 0, 0, PORTA_Z - 7.0); N.alza(1); N.luci(e.cartaA, { dentro: 1 }); abitacolo(e.cartaA, { bT: [0, 1.2, 0], f: { biondo: { occhi: 'spalancati', bocca: 'urlo' } } }); T.porte.PS.apri(1); T.g.updateMatrixWorld(true);
    { const p = (x, y, z) => T.corpo.localToWorld(V(x, y, z)).toArray(); IMG.cartaB = scatta(N.scene, { p: p(-0.1, 1.15, -0.2), l: p(1.4, 0.8, -0.6), f: 56 }); }
    IMG.cartaC = D.cartaC();
  },
  draw(ctx, u, t) {
    const q = scena(t); camera(q, t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = q.set === 'C' ? 1.12 : q.set === 'N' ? (q.o.rif && q.o.rif() === T.corpo ? 0.92 : 1.3) : 1.05;
    G.renderSet(ctx, { scene: SCENE()[q.set], camera: cam, bloom: 0.6, bloomThreshold: 1.0, bloomRadius: 0.5, update() {} }, t, u, {});
  },
  post(ctx, u, t) { post(ctx, t, inquadratura(t)); },
});
