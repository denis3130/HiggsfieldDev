// Il Bivio — «La gabbia» (1/12): video a sé da 1:15, tema scelto da me su richiesta dell'utente («crea un video da 1.15m spettacolare seguendo
// lo schema e con un tema a tua scelta»). Schema in 8 parti: 1 hook (il ferito che sussurra «Non gli apra», la torcia fuori dalla grata), 2 introduzione
// (le due di notte, chiami l'ascensore, arriva col ferito, ti tira dentro e lo ferma tra due piani, il telefono non prende), 3 corpo (il coltello, «L'ho
// tolto a lui», la goccia), 4 loop aperto (qualcuno scende: la tromba vista dall'alto), 5 corpo (il medico del terzo piano, calmo, sa il tuo nome),
// 6 loop aperto («Gli guardi le mani»), 7 corpo (i guanti di lattice: un medico, o chi non vuole lasciare impronte), 8 chiamata all'azione (tre carte).
// Regia (sezione 5 di data/horror/FORMATO_STORIA.md): la suspense di chi non sai chi è (Hitchcock), la tromba delle scale vista dall'alto con lo zoom che
// la deforma («La donna che visse due volte»), il cattivo educato e calmo, i dettagli che tornano (il coltello, i guanti, la goccia), la voce che non descrive.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './sets/stile.js';
import { gabbiaSet, GAB } from './sets/gabbia.js';
import { battito } from './sets/pupazzi.js';
const { W, H, E, prog, lerp, clamp, font } = M;
let SC = null, RIGHE = [], WORDS = [], CHUNKS = [], END = 75.6, BOCCA = [], SEQ = [], IMG = {};
let FONDO = null, TCF = 0;   // le carte: l'immagine scurita sotto è sempre la stessa, resa una volta sola (allo stesso istante per tutti i worker)
const PI = Math.PI;
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z']/g, '');
const r = (n) => RIGHE[n - 1][0][0], rf = (n) => RIGHE[n - 1][RIGHE[n - 1].length - 1][1];
const w = (n, parola, fine = 0, quale = 0) => { const h = RIGHE[n - 1].filter((x) => norm(x[2]) === norm(parola)); const x = h[Math.min(quale, h.length - 1)]; return x ? x[fine] : r(n); };
function chunks(words, mx = 6) { const out = []; let cur = []; words.forEach((x, i) => { cur.push(x); if (/[.,:;?!…»]$/.test(x[2]) || cur.length >= mx || i === words.length - 1) { out.push(cur); cur = []; } }); return out; }
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const io = E.inOutSine, sin = Math.sin, cos = Math.cos;
const VOC = { a: [0.25, 0], e: [0.75, 0], i: [0.9, 0], o: [-0.2, 1], u: [-0.3, 0.9] };
function parla(chi, t, forza = 0.6) {
  const x = WORDS.find((q) => t >= q[0] - 0.03 && t <= q[1] + 0.05); let wide = 0.2, round = 0;
  if (x) { const vs = [...norm(x[2])].filter((ch) => VOC[ch]); if (vs.length) { const f = clamp((t - x[0]) / Math.max(0.05, x[1] - x[0])); [wide, round] = VOC[vs[Math.min(vs.length - 1, Math.floor(f * vs.length))]]; } }
  for (const b of BOCCA) { if (b.who !== chi) continue; const i = (t - b.t0) * b.fps; if (i < 0 || i >= b.vals.length - 1) continue;
    const k = Math.floor(i), open = lerp(b.vals[k], b.vals[k + 1], i - k); return { mouth: open * forza, wide: wide * 0.35, round: round * Math.min(1, open * 2) }; }
  return { mouth: 0, wide: 0, round: 0 };
}

// ------------------------------------------------------------------ i posti e le pose
const DEBUG_POS = false;
const CAB = 1.0;                                              // dove si ferma la cabina: il pavimento a un metro, tra il pianterreno e il primo piano
const ANSIA = { fear: 0.6, browUp: 0.55, sad: 0.5, mouth: 0.05, smile: -0.25 };
// il ferito seduto in fondo alla cabina, la schiena alla grata di dietro, girato verso il cancello: pallido, il fiato corto.
// La destra (AL, verso le scale) premuta sul fianco, poi col coltello; la sinistra (AR, dal tuo lato) sul ginocchio, poi sul tuo polso
const FE_P = [0.17, 0, 0.12];
const fe = (t, cy, x = {}) => ({ pos: [FE_P[0], cy, FE_P[2]], yaw: PI, sit: 1, sedile: 0.03, gambe: { aL: 0.9, gL: 0.55, aR: 0.5, gR: 0.2 }, lean: -0.14, side: 0.05,
  headPitch: 0.12, breathe: sin(t * 5.2), blink: battito(t, 13), fear: 0.65, sad: 0.9, browUp: 0.75, open: 0.95, mouth: 0.1, smile: -0.2,
  armR: { mondo: [0.02, cy + 0.42, -0.02], ditaM: [-0.2, -0.4, -0.9], dorsoM: [0, 1, 0], gomitoM: [-0.6, -0.6, 0.4], mano: 'rilassata' },
  armL: { mondo: [0.3, cy + 0.68, 0.0], ditaM: [-0.75, -0.2, -0.6], dorsoM: [0.4, 0.3, -0.85], gomitoM: [0.8, -0.5, 0.1], mano: 'piatta' }, ...x });
// tu dentro la cabina, davanti a sinistra, girato verso di lui e verso le scale (+x); la sinistra (AR) avanti, dove lui la tiene
const TU_P = [-0.22, 0, -0.17];
const tu = (t, cy, x = {}) => ({ pos: [TU_P[0], cy, TU_P[2]], yaw: PI / 2 - 0.25, breathe: sin(t * 3.6), blink: battito(t, 7), ...ANSIA, headPitch: 0.25, gazeY: -0.3,
  armL: { a: [-0.2, -0.32, 0.1], gomito: [-1, -0.4, -0.2], mano: 'rilassata' }, armR: { a: [0.2, -0.3, 0.2], gomito: [1, -0.5, -0.1], mano: 'rilassata' }, ...x });
// il medico fermo sulla rampa accanto alla cabina, girato verso la grata
const ME_Z = 0.12;
const me = (t, x = {}) => ({ pos: [0.98, SC.gradino(ME_Z), ME_Z], yaw: -PI / 2, breathe: sin(t * 1.7), blink: battito(t, 23), open: 0.8, smile: 0.12, headPitch: 0.18, headYaw: 0, ...x });
// i punti che contano (misurati con debugPos): le teste, la mano del ferito sul tuo polso
const TESTA_TU = [-0.19, 2.63, -0.18], OCCHI_TU = [-0.11, 2.64, -0.16], VOLTO_FE = [0.2, 1.81, 0.17], VOLTO_ME = [0.88, 2.47, 0.12];
const COLT = { su: 'ferito', orig: [0.3, CAB + 0.74, -0.08], dir: [-0.25, 0.55, -0.8], n: [0.95, 0.2, -0.15] };       // in alto davanti al petto, la punta verso di te

// ------------------------------------------------------------------ la sequenza delle inquadrature
function sequenza() {
  const S = [], sc = (t0, f) => S.push({ t0, f });
  // --- 1. HOOK «Non gli apra», sussurra l'uomo che sanguina. «È stato lui.»: in soggettiva, la sua faccia nella luce rossa; la torcia che passa sulla grata
  const tFuori = w(1, 'è') - 0.4;
  sc(0, (t, k) => { const v = [0.22 + 0.14 * sin(t * 0.9), CAB + 0.86 + 0.1 * sin(t * 0.63), 0.1 + 0.16 * sin(t * 0.71)];
    return { id: 'hook', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, soggettiva: 1, cam: v3(OCCHI_TU, [0.0, 2.42, -0.06], io(k) * 0.6), look: VOLTO_FE, fov: 40,
      tu: tu(t, CAB), ferito: fe(t, CAB, { headPitch: -0.38, headYaw: 0.05, gazeX: -0.12, gazeY: 0.62, ...parla('fe', t, 0.45) }), stringe: 1,
      coltello: COLT, medico: me(t), torcia: { verso: v, forza: 0.12 } }; });   // forza: a piena luce la macchia sul viso era bianca bruciata
  // («È stato lui.»: dietro la sua spalla destra, fuori dalla cabina, verso le scale: la torcia che ci punta in faccia, la sagoma)
  sc(tFuori, (t, k) => ({ id: 'hookFuori', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: v3([0.38, 1.66, -0.38], [0.4, 1.68, -0.36], io(k)), look: [0.9, 2.42, 0.12], fov: 42,
    tu: tu(t, CAB), ferito: fe(t, CAB, { headPitch: -0.15, headYaw: -0.65, ...parla('fe', t, 0.45) }), stringe: 1, coltello: COLT,
    medico: me(t, { headPitch: 0.3, headYaw: 0.4 }), torcia: { verso: v3([0.3, 1.5, -0.3], [0.38, 1.67, -0.37], k), dove: [0.12, 1.15, 0.3] } }));
  // --- 2. INTRODUZIONE «Due di notte. Al pianterreno chiami l'ascensore.»: il dito sul pulsante d'ottone; la cabina scende col ferito dentro
  const tCh = r(2) - 0.3, tSc = w(2, 'chiami') + 0.25, tAr = r(3) - 0.3, tTi = w(3, 'ti') - 0.15, tFe = w(3, 'ferma') - 0.6, tFe2 = w(3, 'ferma') + 0.15;
  const premi = w(2, 'chiami') + 0.12;
  const cabScende = (t) => lerp(7.5, 0, E.outCubic(prog(t, tSc - 0.4, tAr + 0.35)));
  sc(tCh, (t, k) => { const p = io(prog(t, premi - 0.55, premi)); return { id: 'chiama', cabY: cabScende(t), lampadina: 1, luceScale: 1, chiamata: t > premi ? 1 : 0, occupato: t > premi + 0.2 ? 1 : 0,
    cam: v3([0.7, 1.48, -1.42], [0.68, 1.45, -1.36], io(k)), look: [0.5, 1.16, -0.68], fov: 32, ambiente: 0.14, fronte: 0.1,
    tu: { pos: [0.24, 0, -1.08], yaw: 0, breathe: sin(t * 2), blink: battito(t, 5), headPitch: 0.15, armL: { a: [-0.18, -0.36, 0.06], gomito: [-1, -0.4, -0.2], mano: 'rilassata' },
      armR: { mondo: [0.5, 1.165, lerp(-0.98, -0.83, p)], ditaM: [0.0, 0.05, 1], dorsoM: [1, 0.15, 0], gomitoM: [0.7, -0.7, -0.2], mano: 'indice', k: io(prog(t, tCh, premi - 0.5)) } },
    ferito: fe(t, cabScende(t), { lean: 0.25, headPitch: 0.6, blink: 1, fear: 0.3 }) }; });
  sc(tSc, (t, k) => ({ id: 'scende', cabY: cabScende(t), lampadina: 1, luceScale: 1, occupato: 1, cam: v3([0.12, 0.35, -1.02], [0.1, 0.32, -1.0], io(k)), look: v3([0.02, 5.6, 0.0], [0.02, 2.2, 0.0], io(k)), fov: 62, ambiente: 0.1,
    ferito: fe(t, cabScende(t), { lean: 0.25, headPitch: 0.6, blink: 1, fear: 0.3 }) }));
  // («Arriva con dentro un uomo ferito.»: dietro di te; apri il cancello del pianterreno, poi quello della cabina; lui alza la testa)
  sc(tAr, (t, k, s) => { const ap = io(prog(t, s.t0 + 0.9, s.t0 + 1.7)), ac = io(prog(t, s.t0 + 1.5, s.t0 + 2.2)), su = io(prog(t, s.t0 + 1.3, s.t0 + 2.0));
    return { id: 'arriva', cabY: 0, lampadina: 1, luceScale: 1, porte: { 0: ap }, cancello: ac, cam: v3([-0.62, 1.86, -2.02], [-0.55, 1.8, -1.92], io(k)), look: [0.12, 0.62, 0.02], fov: 44, ambiente: 0.12,
      tu: { pos: [0.02, 0, -1.02], yaw: 0.05, breathe: sin(t * 2.4), blink: battito(t, 9), headPitch: 0.3, gazeY: -0.3, fear: 0.4 * su, browUp: 0.5 * su,
        armR: { mondo: [-0.1 + 0.55 * ap, 1.06, -0.72 - 0.4 * ap], ditaM: [1, 0, 0.2], dorsoM: [0, 1, 0], gomitoM: [0.6, -0.7, -0.3], mano: 'presa', k: io(prog(t, s.t0 + 0.3, s.t0 + 0.9)) },
        armL: { a: [-0.18, -0.36, 0.06], gomito: [-1, -0.4, -0.2], mano: 'rilassata' } },
      ferito: fe(t, 0, { lean: lerp(0.3, -0.05, su), headPitch: lerp(0.6, -0.25, su), blink: su > 0.3 ? battito(t, 13) : 1, gazeY: 0.5 * su }) }; });
  // («Ti tira dentro…»: da dentro la cabina, l'angolo in fondo a sinistra: la sua sinistra ti prende il polso e ti tira; inciampi dentro; i cancelli si chiudono)
  sc(tTi, (t, k, s) => { const ti = E.inOutCubic(prog(t, s.t0 + 0.15, s.t0 + 0.75)), ch = io(prog(t, s.t0 + 0.85, s.t0 + 1.35)), gira = io(prog(t, s.t0 + 0.7, s.t0 + 1.4));
    const P = v3([0.02, 0, -1.02], [TU_P[0], 0, TU_P[2]], ti);
    return { id: 'tira', cabY: 0, lampadina: 1, luceScale: 1, porte: { 0: 1 - ch }, cancello: 1 - ch, cam: [-0.36, 1.45, 0.38], look: [-0.02, 1.0, -0.9], fov: 60, ambiente: 0.1,
      tu: tu(t, 0, { pos: [P[0], 0, P[2]], yaw: lerp(0.05, PI / 2 - 0.25, gira), lean: 0.35 * sin(PI * ti), headPitch: 0.2, fear: 0.9, browUp: 0.8, mouth: 0.25, open: 1.1 }), stringe: 1,
      ferito: fe(t, 0, { lean: lerp(0.15, -0.1, ti), headPitch: -0.2, fear: 0.9, browUp: 0.9 }) }; });
  // («e lo ferma tra due piani»: la sua destra insanguinata preme 1, poi ALT; fuori: la cabina sale, si ferma di colpo, la lampadina muore, la luce rossa)
  const premi1 = tFe + 0.22, premiAlt = w(3, 'ferma') + 0.02, salita = (t) => (M.CFG.cab0 || t < premi1 + 0.1 ? 0 : t < premiAlt + 0.06 ? CAB * E.inQuad(prog(t, premi1 + 0.1, premiAlt + 0.06)) : CAB + 0.025 * Math.exp(-(t - premiAlt - 0.06) * 9) * sin((t - premiAlt - 0.06) * 40));
  const muore = (t) => (t < premiAlt + 0.1 ? 1 : t < premiAlt + 0.55 ? (sin(t * 73) > 0.1 ? 0.9 : 0.15) : 0), rossa = (t) => io(prog(t, premiAlt + 0.65, premiAlt + 0.85));
  // il dito: la punta dell'indice sul «1» (il bottone si accende quando lo tocca), poi si stacca appena, scende e preme ALT
  const P1 = [0.481, 0.988, -0.32], PA = [0.481, 0.88, -0.32], DD = [0.985, 0.123, 0.123], LD = M.CFG.ld ?? 0.175;
  // per arrivare alla pulsantiera si è spostato verso il cancello e si sporge (seduto contro la parete di fondo il braccio non ci arrivava)
  const FE_PULS = (cy) => ({ pos: [0.22, cy, -0.1], lean: 0.55, side: 0.2, sedile: 0.08 });
  const ditoSu = (t, cy) => { const g = E.inOutCubic(prog(t, premiAlt - 0.26, premiAlt - 0.02)), p = v3(P1, PA, g), st = 0.035 * sin(PI * g);
    return [p[0] - LD * DD[0] - st - 0.024, cy + p[1] - LD * DD[1], p[2] - LD * DD[2]]; };   // -0.024: misurato dalle viste, senza la punta entrava 2,4 cm nella piastra
  sc(tFe, (t, k) => { const cy = salita(t);
    return { id: 'pulsanti', cabY: cy, lampadina: muore(t), emergenza: rossa(t), bottone: t > premi1 && t < premiAlt ? '1' : null, alt: t > premiAlt ? 1 : 0,
      cam: [0.28, cy + 1.32, -0.06], look: [0.46, cy + 1.0, -0.32], fov: 32, ambiente: 0.08, luceScale: 1, stringe: 1,
      tu: tu(t, cy), ferito: fe(t, cy, { armL: { mondo: ditoSu(t, cy), ditaM: DD, dorsoM: [0, 1, 0], gomitoM: [0.2, -0.8, 0.5], mano: 'indice', k: io(prog(t, tFe - 0.08, tFe + 0.22)) }, ...FE_PULS(cy), headYaw: -0.5 }) }; });
  sc(tFe2, (t, k) => { const buio = prog(t, premiAlt + 1.25, premiAlt + 1.3), sh = Math.exp(-Math.max(0, t - premiAlt) * 6) * 0.02;
    return { id: 'ferma', cabY: salita(t), lampadina: muore(t), emergenza: rossa(t), alt: 1, luceScale: 1 - buio, cam: v3([1.25, 0.5, -1.95], [1.2, 0.46, -1.9], io(k)).map((c, i) => c + (i === 1 ? sh * sin(t * 60) : 0)), look: [0.0, 1.85, 0.0], fov: 46, ambiente: 0.07,
      tu: tu(t, salita(t), { headPitch: -0.1, fear: 0.9 }), ferito: fe(t, salita(t)), stringe: 1 }; });
  // («Il telefono non prende.»: sopra la tua spalla, il telefono nella tua destra)
  const tTel = r(4) - 0.3, tCo = r(5) - 0.3, tTo = w(5, "l'ho") - 0.3, tGo = rf(5) + 0.15;
  sc(tTel, (t, k) => ({ id: 'telefono', cabY: CAB, emergenza: 1, lampadina: 0, telefono: 1, sangue: 1, soggettiva: 'testa', cam: v3([-0.13, 2.66, -0.16], [-0.1, 2.62, -0.15], io(k)), look: [0.09, 2.07, -0.09], fov: 34,
    tu: tu(t, CAB, { headPitch: 0.42, gazeY: -0.5, armL: { a: [-0.06, 0.02, 0.32], gomito: [-1, -0.6, -0.1], dita: [0.1, 0.92, 0.35], dorso: [0, -0.35, 0.94], mano: 'telefono' } }), ferito: fe(t, CAB), stringe: 1 }));
  // --- 3. CORPO «Ha un coltello. «L'ho tolto a lui», dice.»: il coltello nella sua destra, sporco; la sua faccia; la goccia che cade nel vano
  const feColt = (t, x = {}) => fe(t, CAB, { armL: { mondo: [0.36, CAB + 0.7, 0.0], dita: [0, 0, 1], mano: 'rilassata' }, ...x });
  sc(tCo, (t, k) => ({ id: 'coltello', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: v3([0.06, 1.98, -0.42], [0.09, 1.95, -0.4], io(k)), look: [0.27, 1.76, -0.12], fov: 30,
    tu: tu(t, CAB), ferito: feColt(t, { headPitch: 0.15 }), stringe: 1, coltello: COLT }));
  sc(tTo, (t, k) => ({ id: 'tolto', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, soggettiva: 1, cam: v3([-0.08, 2.52, -0.12], [-0.03, 2.44, -0.07], io(k)), look: VOLTO_FE, fov: 32,
    tu: tu(t, CAB), ferito: feColt(t, { headPitch: -0.35, headYaw: 0.25, gazeX: 0.25, gazeY: 0.5, ...parla('fe', t, 0.55) }), stringe: 1, coltello: COLT }));
  sc(tGo, (t, k, s) => { const c = prog(t, s.t0 + 0.05, s.t1 - 0.12); return { id: 'goccia', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, goccia: c < 1 ? { x: 0.26, y: lerp(CAB - 0.05, 0.01, E.inQuad(c)), z: 0.53 } : null, schizzo: prog(t, s.t1 - 0.14, s.t1 - 0.02),
    cam: [0.27, 1.22, 0.56], look: [0.26, 0.0, 0.52], fov: 48, ambiente: 0.05, tu: tu(t, CAB), ferito: feColt(t), coltello: COLT, stringe: 1 }; });
  // --- 4. LOOP APERTO «Poi, sulle scale, qualcuno scende. Piano.»: la tromba vista dall'alto, la torcia che scende; le pantofole che passano accanto alla cabina
  const tVe = r(6) - 0.3, tPa = w(6, 'piano') - 0.1, tMe = r(7) - 0.3;
  const L0 = SC.lunghezza;
  const passo = (t, s0, s1, a, b) => lerp(s0, s1, prog(t, a, b));
  const camminaP = (s) => { const f = s * 2.6; return { aL: 0.32 * sin(f), gL: 0.12 + 0.3 * Math.max(0, -cos(f)), aR: -0.32 * sin(f), gR: 0.12 + 0.3 * Math.max(0, cos(f)) }; };
  const meCam = (t, s, x = {}) => { const [px, py, pz, yw] = SC.discesa(s); return me(t, { pos: [px, py, pz], yaw: yw, gambe: camminaP(s), headPitch: 0.35, ...x }); };
  const avanti = (s, d = 1.6) => { const b = SC.discesa(Math.min(L0, s + d)); return [b[0], b[1] + 0.1, b[2]]; };
  sc(tVe, (t, k) => { const s = passo(t, 2.5, 6.0, tVe, tPa); return { id: 'vertigine', cabY: CAB, emergenza: 1, lampadina: 0, cam: v3([0.03, 14.0, 0.93], [0.03, 13.0, 0.93], E.inOutCubic(k)), look: [0.0, 0.0, 0.92], fov: lerp(34, 60, E.inOutCubic(k)), roll: 0.25 * k,
    ambiente: 0.05, tu: tu(t, CAB), ferito: fe(t, CAB), medico: meCam(t, s), torcia: { verso: avanti(s), dove: [0.12, 1.1, 0.3] } }; });
  sc(tPa, (t, k) => { const s = passo(t, L0 - 8.2, L0 - 6.9, tPa, tMe + 0.1), pd = SC.discesa(s), pv = SC.discesa(Math.min(L0, s + 0.45));
    return { id: 'passa', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: v3([0.36, 2.5, 0.22], [0.33, 2.48, 0.2], io(k)), look: v3([-0.9, 2.75, -0.35], [-0.9, 2.55, 0.25], io(k)), fov: 50,
      tu: tu(t, CAB, { headYaw: 1.0, headPitch: -0.25, gazeX: 0.6, gazeY: 0.4, fear: 0.9 }), ferito: fe(t, CAB, { headYaw: -0.4, headPitch: -0.2 }), stringe: 1, medico: meCam(t, s), torcia: { verso: [-0.2, 2.55, -0.1], dove: [0.12, 1.05, 0.32] } }; });
  // --- 5. CORPO «Buonasera. Sono il medico del terzo piano. Mi apra, sta morendo.» / «È calmo. E sa il tuo nome.»
  const tCa = r(8) - 0.3, tNo = w(8, 'e', 0, 1) - 0.2, tPo = r(9) - 0.3;
  const MED = (t, x = {}) => me(t, { headPitch: 0.15, smile: 0.16, open: 0.82, ...x });
  const TORCIA_GIU = { verso: [0.3, CAB + 0.25, 0.05], dove: [0.12, 1.02, 0.28] };
  sc(tMe, (t, k) => ({ id: 'medico', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: v3([-0.16, CAB + 1.6, -0.02], [-0.02, CAB + 1.56, 0.02], io(k)), look: VOLTO_ME, fov: 30,
    tu: tu(t, CAB), ferito: fe(t, CAB, { headYaw: -0.7, headPitch: -0.1 }), stringe: 1, coltello: COLT, medico: MED(t, { ...parla('me', t, 0.5) }), torcia: TORCIA_GIU }));
  sc(tCa, (t, k) => ({ id: 'tuoVolto', cabY: CAB, emergenza: 1, lampadina: 0, cam: v3([0.26, 2.63, -0.42], [0.22, 2.63, -0.4], io(k)), look: [-0.16, 2.63, -0.18], fov: 30, fascio: 0,
    tu: tu(t, CAB, { yaw: PI / 2 - 0.05, headYaw: 0.05, headPitch: 0.02, gazeY: 0, fear: 0.95, browUp: 0.85, blink: 0 }), ferito: fe(t, CAB), stringe: 1, medico: MED(t), torcia: { verso: [-0.16, 2.6, -0.18], dove: [0.12, 1.12, 0.3], k: 0.18 } }));
  sc(tNo, (t, k) => ({ id: 'nome', cabY: CAB, emergenza: 1, lampadina: 0, cam: v3([0.54, 2.46, 0.06], [0.58, 2.46, 0.08], io(k)), look: VOLTO_ME, fov: 30,
    tu: tu(t, CAB), ferito: fe(t, CAB), stringe: 1, medico: MED(t, { smile: 0.22, headPitch: 0.05, gazeY: -0.1, mouth: t > w(8, 'nome') - 0.1 && t < w(8, 'nome') + 0.45 ? 0.16 * Math.abs(sin((t - w(8, 'nome')) * 14)) : 0 }), torcia: TORCIA_GIU }));
  // --- 6. LOOP APERTO «Il ferito ti stringe il polso. «Gli guardi le mani.»»: la sua mano sul tuo polso, attraverso il cancello; la sua faccia che sussurra
  const tSu = w(9, 'gli') - 0.3, tGu = rf(9) + 0.25, tIm = r(11) - 0.3, tIm2 = w(11, 'e') - 0.25;
  // (dall'alto, come guardi tu: la sua mano chiusa sul tuo polso, la tua mano sotto, il suo braccio che viene dal basso, le gocce sul legno;
  //  la torcia del medico, da fuori, illumina proprio le due mani. Da vicino e di lato le dita sembravano salsicciotti su un palo)
  sc(tPo, (t, k) => ({ id: 'polso', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: M.CFG.pc ?? [0.7, 2.13, -0.74], look: M.CFG.pl ?? [0.0, 1.86, -0.3], fov: lerp(32, 27, io(k)),
    tu: tu(t, CAB), ferito: fe(t, CAB), stringe: 1, coltello: COLT, medico: MED(t), torcia: { verso: [0.0, 1.84, -0.3], dove: [0.12, 1.02, 0.28], forza: M.CFG.fp ?? 0.12 } }));
  sc(tSu, (t, k) => ({ id: 'sussurra', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, cam: v3([0.05, 2.15, -0.38], [0.07, 2.12, -0.34], io(k)), look: VOLTO_FE, fov: 28,
    tu: tu(t, CAB), ferito: fe(t, CAB, { headPitch: -0.25, headYaw: 0.4, gazeX: 0.5, gazeY: 0.3, fear: 0.9, ...parla('fe', t, 0.5) }), stringe: 1, coltello: COLT, medico: MED(t), torcia: TORCIA_GIU }));
  // --- 7. CORPO «Guanti di lattice.» / «Li usa un medico, per toccare una ferita. E li usa chi non vuole lasciare impronte.»
  const MANO_G = (t, a) => ({ mondo: [0.8, 2.06 + 0.02 * sin(t * 2), 0.32], ditaM: [-0.2, 0.9, 0.1], dorsoM: [0.9, 0.1, 0.2], gomitoM: [0, -0.7, 0.7], mano: a });
  // (le dita col guanto si chiudono e si riaprono piano: prima saltavano da aperte a chiuse in un fotogramma)
  sc(tGu, (t, k) => { const fl = 0.5 + 0.5 * sin((t - tGu) * 4.2); return { id: 'guanti', cabY: CAB, emergenza: 1, lampadina: 0, cam: v3([0.62, 2.3, -0.12], [0.64, 2.28, -0.08], io(k)), look: [0.8, 2.05, 0.32], fov: 30, fascio: 0,
    tu: tu(t, CAB), ferito: fe(t, CAB), stringe: 1, medico: MED(t, { headPitch: 0.35, armR: { ...MANO_G(t, 'presa'), k: Math.min(0.999, E.inOutCubic(fl)), da: MANO_G(t, 'aperta') } }), torcia: { verso: [0.8, 2.02, 0.32], dove: [0.14, 1.0, 0.24], k: 0.22, forza: 0.3 } }; });
  const BARRA = { a: [0.6, CAB + 1.02, 0.25], b: [0.6, CAB + 0.86, 0.25] };
  sc(tIm, (t, k, s) => { const g = 0.9 * io(prog(t, s.t0 + 0.4, s.t1 - 0.15)); return { id: 'impronte',
      // la mano aperta arriva alla sbarra per tutta l'inquadratura e la stringe solo dopo lo stacco (in «dilemma»): verso la fine della
      // sfumatura verso una presa su `sbarra` le dita restavano aperte e poi si chiudevano in un fotogramma (scatto a 48,13 s, anche con k < 1)
      cabY: CAB, emergenza: 1, lampadina: 0, cam: v3([1.08, 2.3, 0.52], [1.02, 2.26, 0.48], io(k)), look: [0.6, 1.95, 0.22], fov: 34,   // da dietro la sua spalla: il guanto che si chiude sulla sbarra, dentro la gabbia voi due
    tu: tu(t, CAB), ferito: fe(t, CAB), stringe: 1, coltello: COLT, medico: MED(t, { armR: { sbarra: { a: BARRA.a, b: BARRA.b, r: 0.009 }, k: g, da: MANO_G(t, 'aperta') } }), torcia: TORCIA_GIU }; });
  sc(tIm2, (t, k) => ({ id: 'dilemma', cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, soggettiva: 'testa', cam: v3([-0.13, 2.66, -0.16], [-0.09, 2.64, -0.14], io(k)), look: v3([0.5, 2.14, 0.12], [0.55, 2.2, 0.12], io(k)), fov: 66,
    tu: tu(t, CAB, { headYaw: 0.1, headPitch: 0.1 }), ferito: fe(t, CAB, { headYaw: -0.5 }), stringe: 1, coltello: COLT, medico: MED(t, { armR: { sbarra: { a: BARRA.a, b: BARRA.b, r: 0.009 } } }), torcia: TORCIA_GIU }));
  // --- 8. CHIAMATA ALL'AZIONE: le tre carte sopra l'ultima inquadratura scurita
  const tCarte = r(12) - 0.2;
  sc(tCarte, (t, k) => ({ id: 'carte', carte: 1, sfoca: 1, cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1, soggettiva: 'testa', cam: [-0.09, 2.64, -0.14], look: [0.55, 2.2, 0.12], fov: 66,
    tu: tu(t, CAB), ferito: fe(t, CAB, { headYaw: -0.5 }), stringe: 1, coltello: COLT, medico: MED(t, { armR: { sbarra: { a: BARRA.a, b: BARRA.b, r: 0.009 } } }), torcia: TORCIA_GIU }));
  S.sort((a, b) => a.t0 - b.t0); S.forEach((s, i) => { s.t1 = i + 1 < S.length ? S[i + 1].t0 : END; });
  return S.map((s) => ({ ...s, f: (t, k, ss) => ({ debugPos: DEBUG_POS || !!M.CFG.pos, ...s.f(t, k, ss) }) }));
}
function shot(t) { let s = SEQ[0]; for (const x of SEQ) if (t >= x.t0) s = x; return s.f(t, clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0)), s); }

// ------------------------------------------------------------------ sopra l'immagine: sottotitoli e carte
function subtitles(ctx, t) {
  let ci = -1;
  for (let i = 0; i < CHUNKS.length; i++) if (t >= CHUNKS[i][0][0] - 0.05) ci = i;
  if (ci < 0) return;
  const ch = CHUNKS[ci], next = CHUNKS[ci + 1];
  if (t > ch[ch.length - 1][1] + 0.4 && (!next || t < next[0][0] - 0.05)) return;
  const size = 74, fB = font(size, 800, 'Display'), fR = font(size, 500, 'UI');
  ctx.save(); ctx.textBaseline = 'alphabetic';
  const veil = ctx.createLinearGradient(0, 0, 0, H * 0.3); veil.addColorStop(0, 'rgba(0,0,0,0.5)'); veil.addColorStop(0.6, 'rgba(0,0,0,0.28)'); veil.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = veil; ctx.fillRect(0, 0, W, H * 0.3);
  const items = ch.map((x) => { ctx.font = fB; return { w: x, width: ctx.measureText(x[2]).width }; });
  const space = size * 0.28, maxW = W * 0.82, lines = [[]]; let lw = 0;
  items.forEach((it) => { if (lw + it.width > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(it); lw += it.width + space; });
  const y0 = H * 0.145;
  lines.forEach((line, li) => {
    const tot = line.reduce((a, it) => a + it.width, 0) + space * (line.length - 1);
    let x = (W - tot) / 2; const y = y0 + li * size * 1.12;
    line.forEach((it) => {
      const [s0, s1, txt] = it.w, said = t >= s1, now = t >= s0 && t < s1 + 0.04;
      ctx.font = now ? fB : fR; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
      ctx.globalAlpha = now || said ? 1 : 0.28; ctx.strokeText(txt, x, y);
      ctx.fillStyle = now ? '#ffffff' : said ? '#c9c9c9' : '#ffffff'; ctx.fillText(txt, x, y);
      x += it.width + space;
    });
  });
  ctx.restore();
}
function carta(ctx, t, y, lettera, col, testo, img, acc, k, spenta, chh = 480) { if (k <= 0) return; const x = 70, cw = 860, sc = 1 + 0.035 * acc;
  ctx.save(); ctx.globalAlpha = k * (1 - 0.45 * spenta); ctx.translate(x + cw / 2 + (1 - k) * 220, y + chh / 2); ctx.scale(sc, sc); ctx.translate(-cw / 2, -chh / 2);
  ctx.shadowColor = acc > 0.1 ? col : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30 + 50 * acc; M.rrect(ctx, 0, 0, cw, chh, 36); ctx.fillStyle = '#0D1016'; ctx.fill(); ctx.shadowBlur = 0;
  M.rrect(ctx, 0, 0, cw, chh, 36); ctx.save(); ctx.clip();
  if (img) { const z = 1.05 + 0.04 * sin(t * 0.5 + y), iw = cw * z, ih = iw * img.height / img.width; ctx.drawImage(img, (cw - iw) / 2, (chh - ih) / 2, iw, ih); }
  const g = ctx.createLinearGradient(0, chh * 0.45, 0, chh); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.88)'); ctx.fillStyle = g; ctx.fillRect(0, 0, cw, chh);
  ctx.restore(); M.rrect(ctx, 0, 0, cw, chh, 36); ctx.lineWidth = 5 + 4 * acc; ctx.strokeStyle = acc > 0.1 ? col : 'rgba(255,255,255,0.28)'; ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(74, 74, 46, 0, 7); ctx.fill(); ctx.fillStyle = '#0D1016'; ctx.font = font(60, 800, 'Display'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lettera, 74, 79);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = font(58, 800, 'Display'); testo.forEach((riga, i) => ctx.fillText(riga, 40, chh - 46 - (testo.length - 1 - i) * 66));
  ctx.restore(); }
function scatto(set, o, wd = 540, luce = 1, hg = 0) { const cv = document.createElement('canvas'); cv.width = wd; cv.height = hg || Math.round(wd * H / W); const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  if (hg) set.camera.aspect = wd / hg; c.scale(wd / W, cv.height / H); if (luce !== 1) c.filter = `brightness(${luce})`; G.renderSet(c, set, 0, 0, o);
  if (hg) { set.camera.aspect = W / H; set.camera.updateProjectionMatrix(); } return cv; }
function carte(ctx, t) {
  const on = (n, m) => prog(t, r(n) - 0.1, r(n) + 0.15) * (1 - prog(t, r(m) - 0.15, r(m) + 0.1));
  const ent = (d) => E.outCubic(prog(t, r(12) - 0.1 + d, r(12) + 0.45 + d)), a = on(13, 14), b = on(14, 15), c = on(15, 16), H3 = 340;
  const fin = prog(t, r(16) - 0.1, r(16) + 0.3);
  carta(ctx, t, 420, 'A', '#F2B63C', ['APRI', 'AL MEDICO'], IMG.cartaA, a, ent(0), Math.max(b, c), H3);
  carta(ctx, t, 782, 'B', '#5CB8FF', ['RESTI', 'CHIUSO'], IMG.cartaB, b, ent(0.18), Math.max(a, c), H3);
  carta(ctx, t, 1144, 'C', '#C77DFF', ['A VOSTRA', 'SCELTA'], IMG.cartaC, c, ent(0.36), Math.max(a, b), H3);
  if (fin > 0) { ctx.save(); ctx.globalAlpha = fin; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(60, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.fillStyle = '#fff'; ctx.fillText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.restore(); }
}

M.film({
  fonts: [font(74, 800, 'Display'), font(74, 500, 'UI')],
  samples: 1,
  async init() {
    RIGHE = await fetch('assets/parole.json').then((x) => x.json()); WORDS = RIGHE.flat();
    try { BOCCA = await fetch('assets/bocca.json').then((x) => (x.ok ? x.json() : [])); } catch { BOCCA = []; }
    CHUNKS = chunks(WORDS); END = Number(M.CFG.duration || 75.6);
    await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    SC = gabbiaSet();
    SEQ = sequenza(); window.TEMPI = SEQ.map((s) => [Math.round(s.t0 * 100) / 100, s.f(s.t0 + 0.01, 0, s).id]); TCF = window.TEMPI.find((x) => x[1] === 'carte')[0] + 0.6;
    // le carte
    const base = { cabY: CAB, emergenza: 1, lampadina: 0, sangue: 1 };
    // A: la sua faccia con gli occhiali dietro la grata, come in «E sa il tuo nome» (prima la camera era a 30 cm dal cappotto: solo bordeaux)
    IMG.cartaA = scatto(SC, { ...base, cam: M.CFG.cac ?? [0.5, 2.46, 0.05], look: M.CFG.cal ?? VOLTO_ME, fov: M.CFG.caf ?? 30, tu: tu(0, CAB), ferito: fe(0, CAB), medico: me(0, { smile: 0.2, armR: { sbarra: { a: [0.6, CAB + 1.02, 0.25], b: [0.6, CAB + 0.86, 0.25], r: 0.009 } } }), torcia: { verso: [0.3, CAB + 0.25, 0.05], dove: [0.12, 1.02, 0.28] } }, 860, 1.3, 480);
    // B: lui seduto che ti guarda dal basso, col coltello in mano (prima: la maglietta da vicino, una macchia rosa)
    IMG.cartaB = scatto(SC, { ...base, cam: M.CFG.cbc ?? [-0.13, 2.55, -0.17], look: M.CFG.cbl ?? [0.25, 1.77, 0.03], fov: M.CFG.cbf ?? 34, tu: tu(0, CAB), ferito: fe(0, CAB, { headPitch: -0.3, gazeY: 0.5, armL: { mondo: [0.36, CAB + 0.7, 0.0], dita: [0, 0, 1], mano: 'rilassata' } }), coltello: COLT }, 860, 1.4, 480);
    IMG.cartaC = scatto(SC, { ...base, cam: [0.03, 13.6, 0.93], look: [0, 0, 0.92], fov: 44, roll: 0.2, tu: tu(0, CAB), ferito: fe(0, CAB), medico: me(0, { pos: SC.discesa(7).slice(0, 3), yaw: SC.discesa(7)[3] }), torcia: { verso: [0, 3, 0.9], dove: [0.12, 1.1, 0.3] } }, 860, 1.6, 480);
  },
  draw(ctx, u, t) {
    { const k = t * 30; if (Math.abs(k - Math.round(k)) < 1e-6) t = Math.round(k) / 30; } u = M.U(t);
    const o = shot(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (M.CFG.viste) {
      M.CFG.viste.forEach((v, i) => { const c0 = v.centro || o.look, oo = { ...o, look: c0, cam: [c0[0] + v.dir[0] * v.dist, c0[1] + v.dir[1] * v.dist, c0[2] + v.dir[2] * v.dist], fov: v.fov || 30, ambiente: 0.8, fronte: 0.45, roll: 0 };
        ctx.save(); ctx.translate((i % 2) * W / 2, Math.floor(i / 2) * H / 2); ctx.beginPath(); ctx.rect(0, 0, W / 2, H / 2); ctx.clip(); ctx.scale(0.5, 0.5); G.renderSet(ctx, SC, t, u, oo); ctx.restore(); });
      ctx.fillStyle = '#ff0'; ctx.font = '700 26px Display'; ctx.fillText(`${o.id}  t=${t.toFixed(2)}`, 14, 34); return; }
    if (o.carte && !M.CFG.carte3d) {
      if (!FONDO) { const c = document.createElement('canvas'); c.width = G.R.domElement.width; c.height = G.R.domElement.height; G.renderSet(c.getContext('2d'), SC, TCF, M.U(TCF), shot(TCF)); FONDO = c; }
      ctx.drawImage(FONDO, 0, 0);
    } else G.renderSet(ctx, SC, t, u, o);
    // l'inizio sale dal nero
    if (t < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.5})`; ctx.fillRect(0, 0, W, H); }
    if (o.sfoca) { ctx.fillStyle = `rgba(4,6,10,${0.72 * o.sfoca})`; ctx.fillRect(0, 0, W, H); }
    if (o.carte) carte(ctx, t);
    subtitles(ctx, t);
  },
});
