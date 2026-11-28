// Il Bivio — «Il testimone», episodio 3: «Senza sirene» (ha vinto la B dell'episodio 2: porti il video ai carabinieri). Approvato dall'utente il 28/11
// («fai tutto subito non mandarmi niente, voglio che si veda meglio l'ambiente circostante però»): gli ambienti sono più chiari e ognuno ha la sua
// inquadratura larga. Funzione pura del tempo come gli episodi 1 e 2: ogni inquadratura è agganciata alle parole della voce (assets/parole.json;
// r(n) = inizio della riga n del copione, w(n, 'parola') = inizio di quella parola).
// Set: la caserma (il maresciallo, lo schermo con la targa e la scheda di Riva), fuori (la gazzella, la strada con l'incrocio, il rettangolo asciutto),
// il pianerottolo, il soggiorno della signora Ada, il ponte sul fiume.
// Regia (sezione 5 di data/horror/FORMATO_STORIA.md): il pubblico vede la macchina grigia che gira l'angolo e tu no (Hitchcock); i silenzi della
// gazzella e delle scale (Coen); i dettagli che tornano (la targa a metà che diventa intera, il pendolo, il telefono della signora Ada, i graffi);
// la voce che non descrive l'immagine (il medico «dirà»: intanto il maresciallo le cerca il polso); il cattivo gentile che una volta sola guarda in macchina.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE, luci } from './sets/stile.js';
import { caserma } from './sets/caserma.js';
import { fuoriSet, AUTO } from './sets/esterno_set.js';
import { pianerottoloSet } from './sets/testimone_set.js';
import { adaSet } from './sets/ada_set.js';
import { ponteSet, PONTE } from './sets/ponte.js';
import { porticoSet } from './sets/portico.js';
import { scalaSet } from './sets/scala.js';
import { ispettore } from './sets/adulti.js';
import { battito } from './sets/pupazzi.js';
const { W, H, E, prog, lerp, clamp, font, bump } = M;
let SC = null, SF = null, SL = null, AD = null, SN = null, RIGHE = [], WORDS = [], CHUNKS = [], END = 110, BOCCA = [], SEQ = [], IMG = {}, COLLO = [0, 1.0, -0.38];
let T0 = 0;
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z']/g, '');
const r = (n) => RIGHE[n - 1][0][0], rf = (n) => RIGHE[n - 1][RIGHE[n - 1].length - 1][1];
const w = (n, parola, fine = 0, quale = 0) => { const h = RIGHE[n - 1].filter((x) => norm(x[2]) === norm(parola)); const x = h[Math.min(quale, h.length - 1)]; return x ? x[fine] : r(n); };
function chunks(words, mx = 6) { const out = []; let cur = []; words.forEach((x, i) => { cur.push(x); if (/[.,:;?!…»]$/.test(x[2]) || cur.length >= mx || i === words.length - 1) { out.push(cur); cur = []; } }); return out; }
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const su = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const io = E.inOutSine, sin = Math.sin;
const VOC = { a: [0.25, 0], e: [0.75, 0], i: [0.9, 0], o: [-0.2, 1], u: [-0.3, 0.9] };
// la bocca di chi parla: dal volume della voce (bocca.json) e dalla vocale della parola
function parla(chi, t) {
  const x = WORDS.find((q) => t >= q[0] - 0.03 && t <= q[1] + 0.05); let wide = 0.2, round = 0;
  if (x) { const vs = [...norm(x[2])].filter((ch) => VOC[ch]); if (vs.length) { const f = clamp((t - x[0]) / Math.max(0.05, x[1] - x[0])); [wide, round] = VOC[vs[Math.min(vs.length - 1, Math.floor(f * vs.length))]]; } }
  for (const b of BOCCA) { if (b.who !== chi) continue; const i = (t - b.t0) * b.fps; if (i < 0 || i >= b.vals.length - 1) continue;
    const k = Math.floor(i), open = lerp(b.vals[k], b.vals[k + 1], i - k); return { mouth: open * 0.6, wide: wide * 0.35, round: round * Math.min(1, open * 2) }; }
  return { mouth: 0, wide: 0, round: 0 };
}

// ------------------------------------------------------------------ pose di base
const lontano = { pos: [60, 0, 60] }, via = { nascosta: true };
const PAURA = { fear: 1, browUp: 0.7, sad: 0.6, mouth: 0.16, open: 1, smile: -0.35 };
const ANSIA = { fear: 0.55, browUp: 0.45, sad: 0.5, mouth: 0.06, smile: -0.25 };
const cammina = (va, fase, amp = 0.3) => { const f = Math.max(0, Math.min(1, va / 0.12, (1 - va) / 0.2)), p = va * fase, a = amp * f; return { aL: a * sin(p), gL: f * (0.06 + 0.8 * amp * Math.max(0, -Math.cos(p))), aR: -a * sin(p), gR: f * (0.06 + 0.8 * amp * Math.max(0, Math.cos(p))) }; };
// il telefono in mano (AR, la sinistra): basso lungo il fianco, davanti per guardarlo, all'orecchio
const TEL_BASSO = { a: [0.13, 0.2, 0.26], gomito: [1, -0.7, -0.2], dita: [0, 0.92, 0.25], dorso: [0, 0, 1], mano: 'presa' };
const TEL_GUARDA = { a: [0.1, 0.3, 0.3], gomito: [1, -0.8, -0.1], dita: [-0.1, 0.9, -0.3], dorso: [0, 0.45, 1], mano: 'presa' };
const ORECCHIO = { a: [0.12, 0.452, 0.082], gomito: [0.8, -1, -0.1], dita: [-0.1, 0.87, -0.48], dorso: [1, 0, -0.15], mano: 'orecchio' };
const SORRISO = (k) => ({ smile: lerp(0.25, 0.95, k), grin: 0.7 * k, wide: 0.2 * k, open: lerp(0.72, 1.25, k), angry: 0.22 * k, gazeY: 0.1 * k });      // il sorriso dell'episodio 2
// il maresciallo seduto alla scrivania (laboratorio prova_caserma), col berretto
const SEDUTO = { pos: [0.05, 0, 0.47], yaw: Math.PI, sit: 1, sedile: 0.47, lean: 0.12, headPitch: 0.15,
  armL: { mondo: [0.25, 0.83, -0.08], ditaM: [0, -0.15, -1], dorsoM: [0, 1, 0], gomitoM: [0.6, -0.6, 0.4], mano: 'rilassata' }, armR: { mondo: [-0.18, 0.83, -0.06], ditaM: [0, -0.15, -1], dorsoM: [0, 1, 0], gomitoM: [-0.6, -0.6, 0.4], mano: 'rilassata' } };
const TU_C = [0.55, 0, 0.78], YAW_TU_C = -2.74;                    // tu, in piedi dietro la sua spalla destra, guardi lo schermo
// la signora Ada morta nella poltrona: gli occhi chiusi, la testa reclinata, il braccio che teneva il telefono scivolato sul bracciolo (il telefono non c'è più)
const ADA_MORTA = { pos: [0, 0, -0.38], yaw: 0, sit: 1, sedile: 0.47, lean: 0.0, headPitch: 0.3, headRoll: 0.3, headYaw: 0.1, blink: 1, mouth: 0.1, smile: 0, breathe: 0,
  armR: { mondo: [0.4, 0.71, -0.1], ditaM: [0, -0.6, 0.8], dorsoM: [0, 0.8, 0.6], gomitoM: [1, -0.4, -0.5], mano: 'rilassata' },
  armL: { a: [-0.16, -0.08, 0.3], gomito: [-0.8, -0.6, -0.2], dita: [0.2, -0.4, 1], dorso: [0, 1, 0.2], mano: 'rilassata' } };
const ADA = { set: 'A', ada: ADA_MORTA, riva: false, telAda: 0, ambiente: 0.2, fronte: 0.1 };
const FB = { set: 'F', cucina: 0, tenda: 0, elena: via, riva: lontano, ambiente: 0.5, fronte: 0.22, pioggia: 0.45, schizzi: 1 };
const TU_ADA = [1.35, 0, 1.55], YAW_TU_ADA = -2.53;
// indice e medio distesi, le altre dita chiuse (il polso sul collo)
const DUE_DITA = { indice: { mcp: 12, pip: 10, dip: 6, ab: -2 }, medio: { mcp: 14, pip: 12, dip: 6 }, anulare: { mcp: 72, pip: 92, dip: 52, ab: 4 }, mignolo: { mcp: 76, pip: 92, dip: 52, ab: 8 }, pollice: { ab: 24, fl: 30, roll: 25, mcp: 28, ip: 26 } };                 // tu, sulla soglia del soggiorno
// i percorsi delle due macchine (strada a x = 27,5; la grigia gira a destra all'incrocio, la gazzella entra nel parcheggio)
let PG = null, PZ = null;
const lungo = (c, s) => { const p = c.getPointAt(clamp(s)), d = c.getTangentAt(clamp(s)); return { pos: [p.x, 0, p.z], yaw: Math.atan2(d.x, d.z) }; };

// ------------------------------------------------------------------ la sequenza delle inquadrature
function sequenza() {
  const S = [], sc = (t0, f) => S.push({ t0, f });
  const trema = (t, a = 1) => [0.012 * a * M.noise1(t * 1.7, 5), 0.01 * a * M.noise1(t * 2.1, 7), 0];
  const tC1 = r(2) - 0.35, tC2 = w(2, 'dice') - 0.12, tC3 = r(3) - 0.1, tC4 = w(3, 'adesso') - 0.1, tC5 = r(4) - 0.25;
  const tG1 = rf(4) + 0.3, tG2 = tG1 + 3.4, tD1 = r(5) - 0.05, tD2 = w(5, 'è') - 0.3, tE1 = rf(5) + 0.45, tE2 = tE1 + 2.35;
  const tF1 = r(6) - 0.1, tF2 = w(6, 'il', 0, 1) - 0.1, tGt = r(7) - 0.25, tH = r(8) - 0.3, tI = r(9) - 0.25, tJ1 = r(10) - 0.3, tJ2 = w(10, 'chiama') - 0.15;
  const tK1 = r(11) - 0.2, tK2 = w(11, 'il') - 0.12, tL1 = r(12) - 0.2, tM1 = r(13) - 0.2, tM2 = w(13, 'con') - 0.25, tN = r(14) - 0.6, tO = rf(14) + 0.25, tCarte = r(15) - 0.2;

  // --- «Avete scelto la B.»: la carta votata nell'episodio 2, sulla caserma
  sc(0, (t) => ({ set: 'C', id: 'scelta', scelta: 1, sfoca: 1, cam: [-1.9, 2.1, -1.5], look: [0.4, 1.0, 0.6], fov: 60, schermo: 'video', mar: SEDUTO, tu: { pos: TU_C, yaw: YAW_TU_C } }));

  // --- «Mezza targa basta», dice il maresciallo.: alle sue spalle, lo schermo col tuo video fermo; il riquadro giallo si stringe sulla targa
  const marC = (t, x = {}) => ({ ...SEDUTO, breathe: sin(t * 1.6), blink: battito(t, 41), ...x });
  const tuC = (t, x = {}) => ({ pos: TU_C, yaw: YAW_TU_C, lean: 0.1, headPitch: 0.28, breathe: sin(t * 3.2), blink: battito(t, 7), ...ANSIA, ...x });
  sc(tC1, (t, k) => ({ set: 'C', id: 'targa', cam: v3([-0.3, 1.44, 1.12], [-0.22, 1.4, 0.96], io(k)), look: [0.08, 1.06, -0.42], fov: 40, schermo: 'video', zoom: io(prog(t, tC1 + 0.25, tC1 + 1.3)),
    mar: marC(t, { ...parla('mar', t), headPitch: 0.12 }), tu: tuC(t) }));
  // (la sua faccia: si gira verso di te)
  sc(tC2, (t, k, s) => { const gi = io(prog(t, s.t0 + 0.35, s.t0 + 1.2));
    return { set: 'C', id: 'mar', cam: v3([0.66, 1.3, -0.36], [0.6, 1.31, -0.28], io(k)), look: [0.06, 1.3, 0.45], fov: 34, schermo: 'video', zoom: 1,
      mar: marC(t, { headYaw: -0.75 * gi, headPitch: lerp(0.12, -0.12, gi), gazeX: -0.3 * gi, smile: 0.1 }), tu: tuC(t) }; });
  // --- «La macchina è intestata a un poliziotto.»: la tua faccia, illuminata dallo schermo che cambia pagina
  sc(tC3, (t, k) => ({ set: 'C', id: 'leggi', cam: v3([0.28, 1.62, -0.22], [0.33, 1.63, -0.08], io(k)), look: [0.55, 1.7, 0.78], fov: 34, luceSchermo: 0.65, schermo: t > tC3 + 0.3 ? 'riva' : 'video', zoom: 1, foto: IMG.foto,
    mar: marC(t, { headYaw: -0.4, headPitch: -0.05 }), tu: tuC(t, { gazeX: 0.25 * sin(t * 2.6), gazeY: -0.25, fear: 0.4 + 0.5 * prog(t, w(3, 'poliziotto'), w(3, 'poliziotto') + 0.6), browUp: 0.6 }) }));
  // --- «Adesso ha un nome: Dario Riva.»: lo schermo, la scheda e la foto tessera; la camera si avvicina alla foto sul nome
  sc(tC4, (t, k) => { const kn = io(prog(t, w(3, 'dario') - 1.0, w(3, 'riva', 1) + 0.4));
    return { set: 'C', id: 'scheda', cam: v3([0.46, 1.3, 0.62], [0.32, 1.2, 0.12], io(k)), look: v3([0.05, 1.08, -0.42], [0.25, 1.12, -0.42], kn), fov: lerp(38, 30, io(k)), schermo: 'riva', foto: IMG.foto,
      mar: marC(t, { headYaw: -0.3 }), tu: tuC(t) }; });
  // --- «Andiamo», dice. «Senza sirene. Non deve sentirci arrivare.»: si alza, si gira verso di te; poi verso la porta
  sc(tC5, (t, k, s) => { const al = io(prog(t, s.t0 + 0.05, s.t0 + 0.85)), gi = io(prog(t, s.t0 - 0.1, s.t0 + 0.5)), va = io(prog(t, rf(4) - 0.3, rf(4) + 0.6));
    const pos = [lerp(0.05, 0.25, al) + 0.5 * va, 0, lerp(0.47, 0.62, al) + 0.1 * va];
    return { set: 'C', id: 'andiamo', cam: v3([1.62, 1.5, 0.12], [1.55, 1.56, 0.16], io(k)), look: v3([0.2, 1.38, 0.55], [0.3, 1.62, 0.62], io(prog(k, 0, 0.25))), fov: 44, schermo: 'riva', foto: IMG.foto,
      mar: { pos, yaw: lerp(lerp(Math.PI, 1.75, gi), 1.3, va), sit: 1 - al, sedile: 0.47, lean: 0.12 + 0.25 * bump(al, 0.45, 0.45), breathe: sin(t * 1.6), blink: battito(t, 41), ...parla('mar', t), smile: -0.05, angry: 0.15,
        headPitch: 0.04, gambe: cammina(va, 4, 0.25), armL: al < 1 ? { ...SEDUTO.armL, k: 1 - al } : undefined, armR: al < 1 ? { ...SEDUTO.armR, k: 1 - al } : undefined },
      tu: tuC(t, { yaw: lerp(YAW_TU_C, -1.95, io(prog(t, s.t0 + 0.4, s.t0 + 1.3))), headPitch: 0.05 }) }; });

  // --- la gazzella sotto la pioggia, senza sirene (niente voce): da dietro, su per la strada; in fondo i fanali della macchina grigia girano l'angolo
  sc(tG1, (t, k) => { const kk = io(k);
    return { ...FB, id: 'strada', cam: su(v3([26.7, 1.75, -13.5], [27.0, 2.2, 1.0], E.outQuad(k)), trema(t, 0.6), 1), look: v3([27.6, 0.9, 18], [28.8, 0.7, 31], kk), fov: 44, pioggia: 0.6,
      gazzella: { ...lungo(PZ, prog(t, tG1 - 0.6, tG2 + 1.9) ** 0.9), fari: 1 }, grigia: { ...lungo(PG, prog(t, tG1 - 1.2, tG1 + 3.0)), fanali: 1 }, asciutto: 1 }; });
  // (dal parcheggio, rasoterra: la gazzella entra, i fari passano sull'asfalto e si fermano sul rettangolo)
  sc(tG2, (t, k) => ({ ...FB, id: 'arriva', cam: v3([3.4, 0.42, 13.6], [3.6, 0.42, 13.7], io(k)), look: [13, 0.7, 16.2], fov: 50, pioggia: 0.5,
    gazzella: { ...lungo(PZ, E.outCubic(clamp(prog(t, tG1 - 0.6, tG2 + 1.9) ** 0.9))), fari: 1 }, grigia: { via: true }, asciutto: 1 }));
  // --- «Sull'asfalto bagnato c'è un rettangolo asciutto.»: dall'alto; il maresciallo ci entra e si accovaccia, tu ti fermi sull'orlo. La pioggia lo ribagna.
  const marCh = (t, ch, x = {}) => ({ sit: ch, sedile: 0.24, lean: lerp(0.1, 0.95, ch), headPitch: lerp(0.15, -0.35, ch), breathe: sin(t * 2.2), blink: battito(t, 41),
    gambe: { aL: 0.15 * ch, gL: 0.85 * ch, aR: 0.3 * ch, gR: 0.95 * ch }, ...x });
  // (lui si accovaccia sul lato lungo del rettangolo, girato verso il centro; il palmo davanti a sé, un po' a destra)
  const P_CH = [7.75, 0, 16.22], Y_CH = -2.95, PALMO = [7.72, 0.018, 15.92], MANO_A = { mondo: PALMO, ditaM: [-0.19, -0.12, -0.97], dorsoM: [0, 1, 0], gomitoM: [0.8, -0.2, 0.55], mano: 'piatta' };
  sc(tD1, (t, k, s) => { const va = io(prog(t, s.t0, s.t0 + 1.6)), ch = io(prog(t, s.t0 + 1.5, s.t0 + 2.4)), tv = io(prog(t, s.t0 + 0.2, s.t0 + 1.7)), pa = io(prog(t, s.t0 + 2.1, s.t0 + 2.9));
    return { ...FB, id: 'asciutto', cam: v3([1.6, 7.4, 15.25], [1.85, 7.1, 15.24], io(k)), look: [7.8, 0.05, 15.2], fov: 40, pioggia: 0.45,
      gazzella: { pos: [12.9, 0, 16.4], yaw: -Math.PI / 2 - 0.45, fari: 0.5 }, grigia: { via: true }, asciutto: lerp(1, 0.82, k),
      mar: marCh(t, ch, { pos: [lerp(11.0, P_CH[0], va), 0, lerp(16.75, P_CH[2], va)], yaw: lerp(-1.68, Y_CH, ch), gambe: ch > 0.01 ? marCh(t, ch).gambe : cammina(va, 7, 0.3),
        armL: pa > 0.01 ? { ...MANO_A, k: pa } : undefined }),
      tu: { pos: [lerp(11.0, 8.9, tv), 0, lerp(14.1, 14.0, tv)], yaw: lerp(-1.6, -0.98, tv), breathe: sin(t * 4), blink: battito(t, 7), ...ANSIA, headPitch: 0.35, gambe: cammina(tv, 5, 0.28) } }; });
  // --- «È andato via da un minuto.»: rasoterra, la mano sull'asfalto asciutto; lui alza gli occhi verso la strada
  sc(tD2, (t, k) => { const al = io(prog(k, 0.35, 0.8));
    return { ...FB, id: 'mano', cam: v3([6.92, 0.34, 15.55], [6.98, 0.33, 15.6], io(k)), look: [7.72, 0.08, 15.95], fov: 46, pioggia: 0.8, ambiente: 0.55, fronte: 0.32,
      gazzella: { pos: [12.9, 0, 16.4], yaw: -Math.PI / 2 - 0.45, fari: 0.5 }, grigia: { via: true }, asciutto: 0.8,
      mar: marCh(t, 1, { pos: P_CH, yaw: Y_CH, headYaw: 0.7 * al, headPitch: lerp(-0.35, -0.08, al), gazeX: 0.3 * al, armL: MANO_A }),
      tu: { pos: [8.9, 0, 14.0], yaw: -0.98, breathe: sin(t * 4), ...ANSIA, headPitch: 0.35 } }; });

  // --- le scale, senza voce: il pianerottolo; la porta della signora Ada socchiusa, la luce di casa sua. Il maresciallo la spinge con il palmo.
  // (il palmo sull'anta: l'anta gira sul cardine a x = 0,1 verso casa sua; il punto a 0,72 m dal cardine segue l'anta e lui fa un passo dentro)
  const palmoPorta = (k11) => { const th = 0.34 * k11, nx = Math.sin(th), nz = Math.cos(th); return { mondo: [0.1 - 0.5 * Math.cos(th) - 0.025 * nx, 1.12, 3.44 + 0.5 * Math.sin(th) - 0.025 * nz], ditaM: [0, 1, 0.08], dorsoM: [-nx, 0, -nz], gomitoM: [0.6, -0.7, -0.4], mano: 'piatta' }; };
  sc(tE1, (t, k, s) => { const va = io(prog(t, s.t0, s.t0 + 1.3)), sp = io(prog(t, s.t0 + 1.15, s.t0 + 1.6)), ap = io(prog(t, s.t0 + 1.55, s.t0 + 2.35)), k11 = lerp(0.55, 1.6, ap);
    return { set: 'L', id: 'porta', cam: v3([1.3, 1.62, 0.3], [1.2, 1.6, 0.42], io(k)), look: [-0.4, 1.1, 3.2], fov: 56, isp: false, porta11: k11,
      mar: { pos: [lerp(-1.15, -0.45, va), 0, lerp(1.45, 2.92, va) + 0.2 * ap], yaw: lerp(0.6, 0.08, va), breathe: sin(t * 2.4), blink: battito(t, 41), headPitch: 0.06, gambe: cammina(va, 6, 0.28),
        armR: sp > 0.01 ? { ...palmoPorta(k11), k: sp } : undefined } }; });
  // (il pendolo, nel soggiorno in penombra: tic-tac)
  sc(tE2, (t, k) => ({ ...ADA, id: 'pendolo', cam: v3([0.42, 1.7, -0.95], [0.47, 1.69, -1.15], io(k)), look: [0.62, 1.74, -2.12], fov: 48, ambiente: 0.14, fronte: 0.06 }));
  // --- «Il pendolo batte ancora.»: la stanza; lei nella poltrona, la lampada ancora accesa; il maresciallo entra e si ferma
  sc(tF1, (t, k, s) => { const va = io(prog(t, s.t0 - 0.2, s.t0 + 1.6));
    return { ...ADA, id: 'stanza', cam: v3([-1.3, 1.62, 1.8], [-1.2, 1.6, 1.62], io(k)), look: [0.35, 0.95, -0.4], fov: 50,
      mar: { pos: [lerp(1.0, 0.6, va), 0, lerp(0.5, 0.1, va)], yaw: lerp(-2.3, -2.2, va), breathe: sin(t * 2), blink: battito(t, 41), headPitch: 0.25, gambe: cammina(va, 4, 0.25) } }; });
  // --- «Il cuore della signora Ada no.»: la sua faccia
  sc(tF2, (t, k) => ({ ...ADA, id: 'ada', cam: v3([0.3, 1.18, 0.55], [0.24, 1.16, 0.35], io(k)), look: [0.02, 1.16, -0.36], fov: 30, mar: { pos: [0.62, 0, 0.05], yaw: -2.2, headPitch: 0.3 } }));
  // --- «Sul tavolino, la scatola delle sue pastiglie è vuota.»: il tavolino (la tazzina del caffè, il bicchiere, la scatola aperta, il blister)
  sc(tGt, (t, k) => ({ ...ADA, id: 'tavolino', cam: v3([-0.12, 1.06, 0.24], [-0.28, 1.0, 0.2], io(k)), look: v3([-0.6, 0.67, -0.17], [-0.66, 0.67, -0.17], io(k)), fov: 34 }));
  // --- «Un malore», dirà il medico. «A ottant'anni succede.»: il maresciallo accanto a lei, a testa bassa, chiama il medico
  // (le dita sul collo non si leggevano da nessuna parte: la mano copriva la faccia o sembrava una presa)
  sc(tH, (t, k, s) => { const te = io(prog(t, s.t0 + 0.3, s.t0 + 1.2));
    return { ...ADA, id: 'medico', cam: v3([-0.95, 1.42, 1.35], [-0.82, 1.4, 1.18], io(k)), look: [0.4, 1.28, -0.2], fov: 46, telMar: 1,
      mar: { pos: [0.66, 0, 0.02], yaw: -2.2, headPitch: 0.38, headYaw: 0.1, breathe: sin(t * 1.8), blink: battito(t, 41), sad: 0.45, browUp: 0.2,
        armR: { ...ORECCHIO, k: te } } }; });
  // --- «L'hai lasciata sola con lui.»: tu sulla soglia
  sc(tI, (t, k) => ({ ...ADA, id: 'sola', cam: v3([0.88, 1.6, 0.92], [0.98, 1.61, 1.04], io(k)), look: [1.33, 1.6, 1.5], fov: 34,
    mar: { pos: [0.78, 0, -0.42], yaw: -2.0, headPitch: 0.3, breathe: sin(t * 1.8) },
    tu: { pos: TU_ADA, yaw: YAW_TU_ADA, breathe: sin(t * 3.4), blink: battito(t, 7) * 0.6, ...PAURA, sad: 0.9, browUp: 0.8, mouth: 0.1, smile: -0.5, gazeY: -0.2, headPitch: 0.12, armR: TEL_BASSO, telTu: 1 }, telTu: 1 }));
  // --- «Il telefono vibra.»: il telefono ti trema in mano, lo schermo si accende e ti illumina la faccia
  sc(tJ1, (t, k, s) => { const su2 = io(prog(t, s.t0 + 0.15, s.t0 + 0.9)), tr = 0.0025 * M.noise1(t * 6, 11);      // (un tremito lento: alternato a ogni fotogramma la mano scattava e la luce dello schermo sfarfallava sulla faccia)
    return { ...ADA, id: 'vibra', cam: v3([0.9, 1.46, 0.93], [0.95, 1.48, 0.99], io(k)), look: [1.3, 1.52, 1.42], fov: 44, telTu: 1, telSchermo: 0.25 + 0.6 * su2,
      mar: { pos: [0.78, 0, -0.42], yaw: -2.0, headPitch: 0.3 },
      tu: { pos: TU_ADA, yaw: YAW_TU_ADA, breathe: sin(t * 3.4), ...ANSIA, headPitch: lerp(0.12, 0.42, su2), armR: { ...TEL_GUARDA, a: su(TEL_GUARDA.a, [tr, tr * 0.5, 0], 1), da: TEL_BASSO, k: su2 } } }; });
  // --- «Chiama la signora Ada.»: lo schermo, sopra di lei nella poltrona
  sc(tJ2, (t, k) => ({ ...ADA, id: 'chiama', ui: 'arrivo', sfoca: 0.45, cam: [1.3, 1.6, 1.42], look: [0.0, 1.0, -0.38], fov: 34, telTu: 0, tu: false,
    mar: { pos: [0.78, 0, -0.42], yaw: -2.0, headPitch: 0.3 } }));
  // --- «Mi dispiace per la signora», dice lui.: il ponte sul fiume, da lontano: la pioggia controluce, la macchina grigia al riparo, lui al telefono
  const rivaTel = (t, x = {}) => ({ pos: PONTE.RIVA, yaw: 0.69, breathe: sin(t * 1.7), blink: battito(t, 21), open: 0.72, smile: 0.12, sad: 0.25, headPitch: 0.04, ...parla('isp', t), armR: ORECCHIO, ...x });
  sc(tK1, (t, k) => ({ set: 'N', id: 'ponte', cam: v3([9.5, 1.9, 2.3], [8.3, 1.85, 2.15], io(k)), look: [-2.2, 1.6, 0.35], fov: 38, ambiente: 0.42, riva: rivaTel(t, { yaw: lerp(-0.9, -0.6, k), headYaw: 0.2 }) }));
  // --- «Il cuore.»: lui da vicino, gentile
  sc(tK2, (t, k) => ({ set: 'N', id: 'riva', cam: v3([-1.52, 1.66, 1.66], [-1.6, 1.66, 1.56], io(k)), look: [-2.33, 1.7, 0.78], fov: 34, ambiente: 0.4, riva: rivaTel(t, { headPitch: 0.08, headRoll: -0.06 }) }));
  // --- «Lei vuole la macchina. Io le dico dove sta.»: tu, al telefono; dietro, il maresciallo chiama il medico e non sente
  const marTel = (t) => ({ pos: [-1.2, 0, 0.85], yaw: -1.5, breathe: sin(t * 1.8), blink: battito(t, 41), headPitch: 0.05, armR: ORECCHIO });
  sc(tL1, (t, k) => ({ ...ADA, id: 'ascolti', cam: v3([2.0, 1.64, 1.98], [1.9, 1.64, 1.93], io(k)), look: [0.98, 1.6, 1.36], fov: 44, telTu: 1, telMar: 1, telSchermo: 0.3,
    mar: marTel(t), tu: { pos: TU_ADA, yaw: 1.15, breathe: sin(t * 3.8), blink: battito(t, 7), ...PAURA, mouth: 0.06, gazeX: 0.2, headPitch: 0.1, armR: ORECCHIO } }));
  // --- «Ma viene da solo. Se vedo un lampeggiante, la macchina brucia.»: lui cammina lungo la macchina verso di noi; sul «brucia» batte la mano sul tetto
  sc(tM1, (t, k, s) => { const va = io(prog(t, s.t0, w(13, 'brucia') - 0.3)), tb = w(13, 'brucia'), batte = bump(t, tb - 0.05, 0.14) + bump(t, tb + 0.28, 0.14), mano = io(prog(t, tb - 0.55, tb - 0.2)) * (1 - io(prog(t, tb + 0.6, tb + 1.0)));
    const x = lerp(1.9, -0.55, va);
    return { set: 'N', id: 'cammina', cam: v3([-2.9, 1.55, 2.5], [-2.8, 1.55, 2.4], io(k)), look: [lerp(0.6, -0.4, va), 1.4, 1.05], fov: 40, ambiente: 0.42,
      riva: rivaTel(t, { pos: [x, 0, 1.38], yaw: -Math.PI / 2 + 0.35 * (1 - va) + 0.25, gambe: cammina(va, 8, 0.27), headYaw: 0.25,
        armL: mano > 0.01 ? { mondo: [x - 0.05, 1.47 - 0.025 * batte, 0.78], ditaM: [-0.3, 0, -0.95], dorsoM: [0, 1, 0], gomitoM: [0, -0.6, 0.8], mano: 'piatta', k: mano } : undefined }) }; });
  // --- «Con la ragazza dentro.»: il bagagliaio; la sua mano ci si posa sopra, la targa intera (ER 527KD)
  sc(tM2, (t, k, s) => { const ma = io(prog(t, s.t0 + 0.4, s.t0 + 1.1));
    return { set: 'N', id: 'baule', cam: v3([-3.45, 1.22, 0.62], [-3.2, 1.17, 0.58], io(k)), look: [-1.45, 0.88, 0.42], fov: 44, ambiente: 0.36,
      riva: { pos: [-0.95, 0, 1.18], yaw: -2.3, lean: 0.12 * ma, breathe: sin(t * 1.7), headPitch: 0.25, ...parla('isp', t), armR: ORECCHIO, armL: ma > 0.01 ? { mondo: [-1.12, 0.985, 0.76], ditaM: [-0.62, -0.05, -0.78], dorsoM: [0, 1, 0], gomitoM: [0.4, -0.6, 0.7], mano: 'piatta', k: ma } : undefined } }; });
  // --- «Un colpevole gli serve ancora. Anche morto.»: tu, il telefono giù; ti giri verso il maresciallo, che non ha sentito niente
  sc(tN, (t, k, s) => { const gu = io(prog(t, s.t0 + 0.6, s.t0 + 1.8)) * (1 - io(prog(t, s.t0 + 3.2, s.t0 + 4.2))), giu = io(prog(t, s.t0, s.t0 + 0.8));
    return { ...ADA, id: 'decidi', cam: v3([2.0, 1.64, 1.98], [1.86, 1.64, 1.9], io(k)), look: [1.1, 1.62, 1.42], fov: 40, telTu: 1, telMar: 1, telSchermo: 0.15,
      mar: marTel(t), tu: { pos: TU_ADA, yaw: lerp(1.15, 0.75, gu), breathe: sin(t * 3.0), blink: battito(t, 7), ...PAURA, mouth: 0.05, headYaw: -0.72 * gu, gazeX: -0.85 * gu, headPitch: 0.08,
        armR: { ...TEL_BASSO, da: ORECCHIO, k: giu } } }; });
  // --- senza voce: lui al buio accanto alla macchina; l'accendino scatta, la fiamma gli illumina la faccia; guarda in macchina e sorride
  sc(tO, (t, k, s) => { const fu = io(prog(t, s.t0 + 0.3, s.t0 + 1.2)), fi = t > s.t0 + 1.35 ? 1 : 0, gu = io(prog(t, s.t0 + 1.9, s.t0 + 2.6)), sr = io(prog(t, s.t0 + 2.3, s.t0 + 3.4));
    return { set: 'N', id: 'accendino', cam: v3([-1.95, 1.58, 1.95], [-2.0, 1.6, 1.78], io(k)), look: [-2.32, 1.55, 0.86], fov: 32, ambiente: lerp(0.18, 0.1, fu), fronte: 0.05, telefono: 0, accendino: fu > 0.02 ? 1 : 0, fiamma: fi * (0.85 + 0.15 * E.outCubic(prog(t, s.t0 + 1.35, s.t0 + 1.6))),
      riva: { pos: [-2.35, 0, 0.85], yaw: lerp(0.9, 0.33, gu), breathe: sin(t * 1.6), blink: battito(t, 21) * (1 - gu), open: 0.72, headPitch: lerp(0.25, 0.02, gu), headYaw: lerp(0.3, 0, gu), ...SORRISO(sr), gazeY: lerp(-0.4, 0.05, gu),
        armL: { a: [-0.05, 0.22, 0.32], gomito: [-0.7, -0.6, -0.2], dita: [0.25, 0.05, 1], dorso: [-1, 0, 0.25], mano: 'pugno', k: fu } } }; });
  // --- cosa fai?
  sc(tCarte, (t) => ({ set: 'N', id: 'carte', carte: 1, sfoca: 1, cam: [-2.0, 1.6, 1.78], look: [-2.32, 1.55, 0.86], fov: 32, ambiente: 0.1, fronte: 0.05, telefono: 0, accendino: 1, fiamma: 1,
    riva: { pos: [-2.35, 0, 0.85], yaw: 0.33, open: 0.72, headPitch: 0.02, ...SORRISO(1), blink: 0, armL: { a: [-0.05, 0.22, 0.32], gomito: [-0.7, -0.6, -0.2], dita: [0.25, 0.05, 1], dorso: [-1, 0, 0.25], mano: 'pugno' } } }));
  S.sort((a, b) => a.t0 - b.t0); S.forEach((s, i) => { s.t1 = i + 1 < S.length ? S[i + 1].t0 : END; });
  return S;
}

function shot(t) { let s = SEQ[0]; for (const x of SEQ) if (t >= x.t0) s = x; return s.f(t, clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0)), s); }

// ------------------------------------------------------------------ sopra l'immagine: sottotitoli, pioggia, schermo del telefono, carte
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
function pioggia(ctx, t, a) {
  ctx.save(); ctx.strokeStyle = 'rgba(190,205,235,1)'; ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const sp = 1500 + 900 * M.hash01(i, 3), x0 = M.hash01(i, 1) * (W + 300) - 100, y = ((M.hash01(i, 2) * (H + 300) + t * sp) % (H + 300)) - 150, len = 46 + 60 * M.hash01(i, 4);
    ctx.globalAlpha = a * (0.06 + 0.1 * M.hash01(i, 5)); ctx.lineWidth = 1.5 + 1.5 * M.hash01(i, 6); ctx.beginPath(); ctx.moveTo(x0 - y * 0.12, y); ctx.lineTo(x0 - (y + len) * 0.12, y + len); ctx.stroke(); }
  ctx.restore();
}
// la chiamata in arrivo (la stessa schermata dell'episodio 2): il nome della signora Ada, i due tasti; lo schermo vibra; il pollice preme il verde poco prima dello stacco
function chiamataArrivo(ctx, t, s, ora = '04:03', bat = '19%') {
  const k = E.outCubic(prog(t, s.t0, s.t0 + 0.35)), prem = prog(t, s.t1 - 0.55, s.t1 - 0.35), vib = (1 - prem) * (Math.floor(t * 6) % 2 ? 1 : 0), pw = 600, ph = 1180;
  const x = (W - pw) / 2 + 6 * vib * M.noise1(t * 60, 3), y = 430 + (1 - k) * 260 + 4 * vib * M.noise1(t * 55, 4);
  ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.3);
  ctx.shadowColor = 'rgba(170,200,255,0.4)'; ctx.shadowBlur = 90; M.rrect(ctx, x, y, pw, ph, 64); ctx.fillStyle = '#0B0C0F'; ctx.fill(); ctx.shadowBlur = 0;
  M.rrect(ctx, x + 16, y + 16, pw - 32, ph - 32, 50); const g = ctx.createLinearGradient(0, y, 0, y + ph); g.addColorStop(0, '#2A3140'); g.addColorStop(1, '#0F1218'); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = '#E8EDF5'; ctx.font = font(34, 700, 'Display'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(ora, x + 52, y + 64); ctx.textAlign = 'right'; ctx.fillText(bat, x + pw - 52, y + 64);
  ctx.textAlign = 'center'; ctx.fillStyle = '#9AA6B8'; ctx.font = font(30, 500, 'UI'); ctx.fillText(prem > 0.5 ? 'connessione…' : 'chiamata in arrivo…', x + pw / 2, y + 190);
  ctx.fillStyle = '#5A6272'; ctx.beginPath(); ctx.arc(x + pw / 2, y + 380, 92, 0, 7); ctx.fill(); ctx.fillStyle = '#E8EDF5'; ctx.font = font(96, 800, 'Display'); ctx.fillText('A', x + pw / 2, y + 384);
  ctx.font = font(52, 800, 'Display'); ctx.fillText('Sig.ra Ada', x + pw / 2, y + 560); ctx.font = font(36, 600, 'UI'); ctx.fillStyle = '#C9D2E0'; ctx.fillText('(int. 11) · casa', x + pw / 2, y + 616);
  const tasto = (cx, col, giu) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, y + 930, 78 - 6 * giu, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.save(); ctx.translate(cx, y + 930); if (col === '#FF453A') ctx.rotate(2.36);
    ctx.beginPath(); ctx.arc(0, 0, 30, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.restore(); };
  tasto(x + 150, '#FF453A', 0); tasto(x + pw - 150, '#30D158', prem);
  ctx.fillStyle = '#9AA6B8'; ctx.font = font(26, 600, 'UI'); ctx.fillText('Rifiuta', x + 150, y + 1040); ctx.fillText('Rispondi', x + pw - 150, y + 1040);
  ctx.restore();
  const pk = E.inOutCubic(prog(t, s.t1 - 1.05, s.t1 - 0.45)); if (pk > 0) { ctx.globalAlpha = 1; ctx.fillStyle = '#C98E6E'; ctx.beginPath(); ctx.ellipse(x + pw - 150 + 60 * (1 - pk) + 10, y + 960 + 380 * (1 - pk), 66, 130, -0.45, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,215,0.35)'; ctx.beginPath(); ctx.ellipse(x + pw - 150 + 60 * (1 - pk) - 6, y + 900 + 380 * (1 - pk), 34, 26, -0.45, 0, 7); ctx.fill(); }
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
// tre carte (regola del 27/11): A e B, più la C con scritto solo «A VOSTRA SCELTA»; alte 340 perché la scritta finale resti sopra i comandi di YouTube
function carte(ctx, t) {
  const on = (n, m) => prog(t, r(n) - 0.1, r(n) + 0.15) * (1 - prog(t, r(m) - 0.15, r(m) + 0.1));
  const ent = (d) => E.outCubic(prog(t, r(15) - 0.1 + d, r(15) + 0.45 + d)), a = on(16, 17), b = on(17, 18), c = on(18, 19), H3 = 340;
  const fin = prog(t, r(19) - 0.1, r(19) + 0.3);
  carta(ctx, t, 420, 'A', '#F2B63C', ['VAI', 'DA SOLO'], IMG.cartaA, a, ent(0), Math.max(b, c), H3);
  carta(ctx, t, 782, 'B', '#5CB8FF', ['LO DICI', 'AL MARESCIALLO'], IMG.cartaB, b, ent(0.18), Math.max(a, c), H3);
  carta(ctx, t, 1144, 'C', '#C77DFF', ['A VOSTRA', 'SCELTA'], IMG.cartaC, c, ent(0.36), Math.max(a, b), H3);
  if (fin > 0) { ctx.save(); ctx.globalAlpha = fin; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(60, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.fillStyle = '#fff'; ctx.fillText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.restore(); }
}
// «Avete scelto la B.»: la carta B dell'episodio 2, da sola, con il segno di chi ha vinto
function scelta(ctx, t) {
  const k = E.outCubic(prog(t, 0.05, 0.5)) * (1 - prog(t, r(2) - 0.55, r(2) - 0.35)), seg = E.outBack ? E.outBack(prog(t, 0.55, 0.95)) : E.outCubic(prog(t, 0.55, 0.95));
  carta(ctx, t, 720, 'B', '#5CB8FF', ['VAI DAI', 'CARABINIERI'], IMG.sceltaB, 1, k, 0);
  if (k > 0.01) { ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(64, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('AVETE SCELTO', W / 2, 640); ctx.fillStyle = '#fff'; ctx.fillText('AVETE SCELTO', W / 2, 640);
    if (seg > 0) { ctx.translate(840, 800); ctx.scale(seg, seg); ctx.fillStyle = '#30D158'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.fill(); ctx.strokeStyle = '#06210D'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-28, 2); ctx.lineTo(-8, 24); ctx.lineTo(30, -20); ctx.stroke(); }
    ctx.restore(); }
}
// un fotogramma di un set in una tela piccola (per le carte e per la foto tessera)
function scatto(set, o, wd = 540, luce = 1, hg = 0) { const cv = document.createElement('canvas'); cv.width = wd; cv.height = hg || Math.round(wd * H / W); const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  if (hg) set.camera.aspect = wd / hg; c.scale(wd / W, cv.height / H); if (luce !== 1) c.filter = `brightness(${luce})`; G.renderSet(c, set, 0, 0, o);
  if (hg) { set.camera.aspect = W / H; set.camera.updateProjectionMatrix(); } return cv; }
// la foto tessera di Riva: lui di fronte, su un fondo chiaro, luce piatta
function fotoSet() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#C3CCD8'); const cam = G.camera(20, 0.05, 20); scene.add(cam);
  const L = luci(scene, { amb: 0.62, fronte: 0.5, alto: 0.15, colore: 0xffffff, ombre: false }); const R = ispettore({ graffi: false }); scene.add(R.group);
  return { scene, camera: cam, bloom: 0, update(t, u, o) { G.lookFrom(cam, [0, 1.6, 1.25], [0, 1.585, 0], 0); cam.fov = 17; cam.updateProjectionMatrix(); L.segui(cam, [0, 1.585, 0]); R.pose({ pos: [0, 0, 0], yaw: 0, open: 0.72, smile: 0.02 }); } };
}

M.film({
  fonts: [font(74, 800, 'Display'), font(74, 500, 'UI')],
  samples: 1,
  async init() {
    RIGHE = await fetch('assets/parole.json').then((x) => x.json()); WORDS = RIGHE.flat();
    try { BOCCA = await fetch('assets/bocca.json').then((x) => (x.ok ? x.json() : [])); } catch { BOCCA = []; }
    CHUNKS = chunks(WORDS); T0 = Number(M.CFG.inizio_fotogramma || 0) / 30; END = Number(M.CFG.duration || 110) + T0;
    await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    SC = caserma(); SF = fuoriSet({ ep3: true }); SL = pianerottoloSet({ vano11: true, ep3: true }); AD = adaSet({ ep3: true }); SN = ponteSet();
    PZ = new THREE.CatmullRomCurve3([[27.5, 0, -12], [27.5, 0, 6], [27.2, 0, 12.0], [25.4, 0, 15.0], [21.5, 0, 15.6], [12.6, 0, 15.6]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    PG = new THREE.CatmullRomCurve3([[27.5, 0, 16], [27.5, 0, 28.5], [28.6, 0, 32.0], [31.5, 0, 33.0], [42, 0, 33.0]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    // il collo della signora Ada (per le dita del maresciallo): la posa è sempre la stessa
    AD.update(0, 0, { ...ADA }); AD.A.group.updateMatrixWorld(true); { const p = AD.A.parti.collo.localToWorld(new THREE.Vector3(0.045, -0.045, 0.045)); COLLO = [p.x, p.y, p.z]; }
    IMG.foto = scatto(fotoSet(), {}, 284, 1, 352);
    SEQ = sequenza(); window.TEMPI = SEQ.map((s) => [Math.round(s.t0 * 100) / 100, s.f(s.t0 + 0.01, 0, s).id]);
    // le immagini fisse: la carta votata nell'episodio 2 (la B, tu che te ne vai sotto la pioggia) e le tre carte nuove
    const PO = porticoSet(), SS = scalaSet();
    IMG.sceltaB = scatto(PO, { cam: [0.9, 1.6, -1.6], look: [3.5, 1.2, 6], fov: 40, pioggia: 1, tu: { pos: [2.3, 0, 4.2], yaw: 0.35, lean: 0.24, gambe: { aL: 0.5, gL: 0.3, aR: -0.45, gR: 0.6 }, armL: { a: [-0.24, 0.02, 0.24] }, armR: { a: [0.24, 0.02, -0.12] } } }, 860, 1.6, 480);
    IMG.cartaA = scatto(SN, { cam: [-2.9, 1.5, 2.6], look: [0.1, 1.25, 0.9], fov: 34, ambiente: 0.42, riva: { pos: [-0.2, 0, 1.38], yaw: -1.2, open: 0.72, smile: 0.12, armR: ORECCHIO } }, 860, 1.35, 480);
    IMG.cartaB = scatto(SC, { cam: [1.15, 1.64, 0.45], look: [0.3, 1.66, 0.64], fov: 30, schermo: 'riva', foto: IMG.foto, mar: { pos: [0.3, 0, 0.64], yaw: 1.75, open: 0.8, angry: 0.1 } }, 860, 1.2, 480);
    IMG.cartaC = scatto(SS, { cam: [0.03, 14.2, 0.04], look: [0, 0, 0], fov: 62, tu: { pos: [30, 0, 30] } }, 860, 1.9, 480);
  },
  draw(ctx, u, t) {
    t += T0; { const k = t * 30; if (Math.abs(k - Math.round(k)) < 1e-6) t = Math.round(k) / 30; } u = M.U(t);
    const o = shot(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const set = { C: SC, F: SF, L: SL, A: AD, N: SN }[o.set] || SC;
    if (M.CFG.viste) {                                                          // controllo delle pose: la stessa scena da più lati, in chiaro
      M.CFG.viste.forEach((v, i) => { const c0 = v.centro || o.look, oo = { ...o, look: c0, cam: [c0[0] + v.dir[0] * v.dist, Math.max(0.25, c0[1] + v.dir[1] * v.dist), c0[2] + v.dir[2] * v.dist], fov: v.fov || 30, ambiente: 0.8, fronte: 0.45, roll: 0 };
        ctx.save(); ctx.translate((i % 2) * W / 2, Math.floor(i / 2) * H / 2); ctx.beginPath(); ctx.rect(0, 0, W / 2, H / 2); ctx.clip(); ctx.scale(0.5, 0.5); G.renderSet(ctx, set, t, u, oo); ctx.restore(); });
      ctx.fillStyle = '#ff0'; ctx.font = '700 26px Display'; ctx.fillText(`${o.id}  t=${(t - T0).toFixed(2)}`, 14, 34); return; }
    G.renderSet(ctx, set, t, u, o);
    if (o.sfoca) { ctx.fillStyle = `rgba(4,6,10,${0.72 * o.sfoca})`; ctx.fillRect(0, 0, W, H); }
    if (o.pioggia) pioggia(ctx, t, o.pioggia);
    if (o.ui === 'arrivo') chiamataArrivo(ctx, t, SEQ.find((s) => t >= s.t0 && t < s.t1));
    if (o.scelta) scelta(ctx, t);
    if (o.carte) carte(ctx, t);
    subtitles(ctx, t);
    const a = Math.max(1 - prog(t, 0, 0.3), prog(t, END - 0.7, END));
    if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
  },
  post(ctx, u, t) { const o = shot(t + T0); if (o.carte || o.scelta || o.ui) return; const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
});
