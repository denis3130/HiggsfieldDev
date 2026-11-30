// Il Bivio — «Il testimone», episodio 5: «Sotto il pane» (ha vinto la B dell'episodio 4: chiedi aiuto a sua moglie). Approvato dall'utente il 30/11
// («ok vai») con lo schema in 8 parti che ha mandato lui: 1 hook (il coltello sotto il pane), 2 introduzione («Avete scelto la B», la mattina in cui
// non ti ha guardato, adesso ti guarda), 3 corpo (la sua frase, il coltello nascosto, Elena), 4 loop aperto (la sera, un telefono di sopra), 5 corpo
// (la sua voce gentile con tua madre: la polizia è lui), 6 loop aperto (la casa si spegne, la bambina dorme), 7 corpo (scende: la tua foto, la cassetta,
// «Cominciamo da lei», il coltello sotto la gamba), 8 chiamata all'azione (le tre carte).
// Funzione pura del tempo come gli altri episodi; ogni inquadratura è agganciata alle parole della voce (assets/parole.json).
// Regia (sezione 5 di data/horror/FORMATO_STORIA.md): noi sappiamo del coltello e lui no (Hitchcock); i silenzi (la casa che si spegne, la porta);
// la voce che non descrive; lui guarda in macchina una volta sola («Cominciamo da lei»); i dettagli che tornano (il vassoio, la cassetta, la porta in
// cima alla scala, i piedi dietro la porta, la foto che resterà in cantina); la violenza fuori campo.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE, luci } from './sets/stile.js';
import { cantinaSet, CANT } from './sets/cantina.js';
import { battito } from './sets/pupazzi.js';
const { W, H, E, prog, lerp, clamp, font, bump } = M;
let SC = null, RIGHE = [], WORDS = [], CHUNKS = [], END = 116, BOCCA = [], SEQ = [], IMG = {};
let T0 = 0;
const PI = Math.PI;
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z']/g, '');
const r = (n) => RIGHE[n - 1][0][0], rf = (n) => RIGHE[n - 1][RIGHE[n - 1].length - 1][1];
const w = (n, parola, fine = 0, quale = 0) => { const h = RIGHE[n - 1].filter((x) => norm(x[2]) === norm(parola)); const x = h[Math.min(quale, h.length - 1)]; return x ? x[fine] : r(n); };
function chunks(words, mx = 6) { const out = []; let cur = []; words.forEach((x, i) => { cur.push(x); if (/[.,:;?!…»]$/.test(x[2]) || cur.length >= mx || i === words.length - 1) { out.push(cur); cur = []; } }); return out; }
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const su = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const io = E.inOutSine, sin = Math.sin, cos = Math.cos;
const VOC = { a: [0.25, 0], e: [0.75, 0], i: [0.9, 0], o: [-0.2, 1], u: [-0.3, 0.9] };
// la bocca di chi parla: dal volume della voce (bocca.json) e dalla vocale della parola
function parla(chi, t, forza = 0.6) {
  const x = WORDS.find((q) => t >= q[0] - 0.03 && t <= q[1] + 0.05); let wide = 0.2, round = 0;
  if (x) { const vs = [...norm(x[2])].filter((ch) => VOC[ch]); if (vs.length) { const f = clamp((t - x[0]) / Math.max(0.05, x[1] - x[0])); [wide, round] = VOC[vs[Math.min(vs.length - 1, Math.floor(f * vs.length))]]; } }
  for (const b of BOCCA) { if (b.who !== chi) continue; const i = (t - b.t0) * b.fps; if (i < 0 || i >= b.vals.length - 1) continue;
    const k = Math.floor(i), open = lerp(b.vals[k], b.vals[k + 1], i - k); return { mouth: open * forza, wide: wide * 0.35, round: round * Math.min(1, open * 2) }; }
  return { mouth: 0, wide: 0, round: 0 };
}

// ------------------------------------------------------------------ pose di base
const PAURA = { fear: 1, browUp: 0.7, sad: 0.6, mouth: 0.16, open: 1, smile: -0.35 };
const ANSIA = { fear: 0.55, browUp: 0.45, sad: 0.5, mouth: 0.06, smile: -0.25 };
const SORRISO = (k) => ({ smile: lerp(0.25, 0.95, k), grin: 0.7 * k, wide: 0.2 * k, open: lerp(0.72, 1.25, k), angry: 0.22 * k, gazeY: 0.1 * k });      // il sorriso dell'episodio 2
const DITO = { a: [-0.03, 0.357, 0.154], gomito: [0.5, -1, -0.2], dita: [0.1, 1, 0.1], dorso: [-0.5, 0, 0.87], mano: 'indice' };                      // il dito sulle labbra dell'episodio 2
const cammina = (va, fase, amp = 0.3) => { const f = Math.max(0, Math.min(1, va / 0.12, (1 - va) / 0.2)), p = va * fase, a = amp * f; return { aL: a * sin(p), gL: f * (0.06 + 0.8 * amp * Math.max(0, -Math.cos(p))), aR: -a * sin(p), gR: f * (0.06 + 0.8 * amp * Math.max(0, Math.cos(p))) }; };
// ---- la cantina: tu ed Elena seduti a terra con la schiena al muro di destra, girati verso la stanza (yaw -90°), ammanettati al tubo
const TU_POS = [1.5, 0, -0.1], EL_POS = [1.5, 0, -1.2];
const MAN_T = { mondo: [1.69, 0.45, 0.2], ditaM: [0, -1, 0.15], dorsoM: [1, 0, 0], gomitoM: [0.4, -0.4, 0.8], mano: 'rilassata' };          // il polso sinistro (AR) al tubo
const GIN_T = { proprio: 'ginocchioD', delta: [0, 0.075, 0], gomito: [-1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'piatta' };  // la destra sul ginocchio
const MAN_E = { mondo: [1.69, 0.45, -1.5], ditaM: [0, -1, -0.15], dorsoM: [1, 0, 0], gomitoM: [0.4, -0.4, -0.8], mano: 'rilassata' };       // il polso destro di Elena (AL) al tubo
const GIN_E = { proprio: 'ginocchioS', delta: [0, 0.06, 0], gomito: [1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'rilassata' };
const tu = (t, x = {}) => ({ pos: TU_POS, yaw: -PI / 2, sit: 1, sedile: 0.03, gambe: { aL: 0.86, gL: 0.46, aR: 0.7, gR: 0.22 }, lean: -0.06, headPitch: 0.05, breathe: sin(t * 3.4), blink: battito(t, 7), ...ANSIA,
  armR: MAN_T, armL: GIN_T, ...x });
// Elena: prima accasciata (la testa sulle ginocchia, il cappotto rosso che respira), poi su
const elena = (t, su_ = 1, x = {}) => ({ pos: EL_POS, yaw: -PI / 2, sit: 1, sedile: 0.03, gambe: { aL: lerp(1.05, 0.8, su_), gL: lerp(1.35, 0.7, su_), aR: lerp(1.0, 0.75, su_), gR: lerp(1.3, 0.6, su_) },
  lean: lerp(0.55, 0.0, su_), headPitch: lerp(0.45, 0.02, su_), breathe: sin(t * 2.6), blink: su_ < 0.5 ? 1 : battito(t, 19), fear: 0.7 * su_, sad: 0.7 * su_, browUp: 0.5 * su_, open: lerp(0.5, 0.9, su_),
  armL: MAN_E, armR: GIN_E, ...x });
const RIVA_IN = { pos: [0.35, 0, -0.65], yaw: PI / 2 };
const FERMI = { taccuino: { pos: [0.8, 0, -0.38], yaw: 0.7 }, penna: { pos: [0.66, 0.0045, -0.22], yaw: 4.0 } };       // il taccuino e la penna per terra davanti a te (dove li ha lasciati cadere)
const riva = (t, x = {}) => ({ ...RIVA_IN, breathe: sin(t * 1.6), blink: battito(t, 21), open: 0.72, smile: 0.08, headPitch: 0.28, ...x });
const mog = (t, x = {}) => ({ breathe: sin(t * 2.8), blink: battito(t, 29), sad: 0.85, browUp: 0.35, open: 0.55, gazeY: -0.6, headPitch: 0.3, smile: -0.1, ...x });
// il vassoio in mano alla moglie: davanti alla pancia; le due maniglie prese davvero (sbarra) — v = centro del vassoio nel mondo, yaw = il suo
// il vassoio in mano alla moglie (29/11, l'utente: «migliora le mani della signora»: prima la presa automatica sulla maniglia lasciava la mano
// sopra la maniglia col palmo in su e le dita chiuse nel vuoto). Ora la presa è decisa qui: il polso fuori dalla maniglia, il palmo verso il
// vassoio, il pollice sopra il bordo e le dita che girano sotto la maniglia; il gomito in fuori e in basso. v = centro del vassoio, yaw = il suo
const PRESA_BORDO = { indice: { mcp: 38, pip: 46, dip: 24, ab: -2 }, medio: { mcp: 40, pip: 48, dip: 24 }, anulare: { mcp: 42, pip: 50, dip: 26, ab: 3 }, mignolo: { mcp: 44, pip: 52, dip: 26, ab: 6 }, pollice: { ab: 18, fl: 22, roll: 38, mcp: 14, ip: 10 } };
const PRESA_SOTTO = { indice: { mcp: 16, pip: 14, dip: 6, ab: -2 }, medio: { mcp: 16, pip: 14, dip: 6 }, anulare: { mcp: 18, pip: 16, dip: 8, ab: 3 }, mignolo: { mcp: 20, pip: 18, dip: 8, ab: 6 }, pollice: { ab: 46, fl: 18, roll: 30, mcp: 10, ip: 8 } };
function vassoioInMano(pos, yaw, dy = 0.92, avanti = 0.3, presa = 'bordo') {
  const fw = [sin(yaw), 0, Math.cos(yaw)], sx = [Math.cos(yaw), 0, -sin(yaw)], c = [pos[0] + fw[0] * avanti, pos[1] + dy, pos[2] + fw[2] * avanti];
  // (29/11 sera, l'utente sulla scala: «la mano della signora»: vista da sotto la mano sulla maniglia sembrava staccata dal vassoio. In piedi lo regge da
  //  sotto: i palmi in su sotto i due lati corti, le dita in avanti; per posarlo per terra lo prende per le maniglie: presa 'bordo')
  if (presa === 'sotto') { const ms = (s) => ({ mondo: [c[0] + s * 0.165 * sx[0] - 0.05 * fw[0], c[1] - 0.022, c[2] + s * 0.165 * sx[2] - 0.05 * fw[2]], ditaM: [-s * 0.5 * sx[0] + 0.85 * fw[0], 0.06, -s * 0.5 * sx[2] + 0.85 * fw[2]],
    dorsoM: [0, -1, 0], gomitoM: [s * 0.6 * sx[0] - 0.35 * fw[0], -0.75, s * 0.6 * sx[2] - 0.35 * fw[2]], mano: PRESA_SOTTO }); return { v: { pos: c, yaw }, armL: ms(-1), armR: ms(1) }; }
  const man = (s) => ({ mondo: [c[0] + s * 0.278 * sx[0], c[1] + 0.035, c[2] + s * 0.278 * sx[2]], ditaM: [-s * sx[0], -0.5, -s * sx[2]], dorsoM: [s * sx[0], 0.5, s * sx[2]],
    gomitoM: [s * sx[0] * 0.7 - 0.2 * fw[0], -0.7, s * sx[2] * 0.7 - 0.2 * fw[2]], mano: PRESA_BORDO });
  return { v: { pos: c, yaw }, armL: man(-1), armR: man(1) };
}
// la scala: dove sta il piede a una certa z (i gradini da 20 cm, pedata 24, il pianerottolo a 2,6 m oltre z = -1,23)
const SCA = CANT.SCALA, scalaY = (z) => (z < -1.23 ? SCA.pianerottolo : SCA.alzata * clamp(Math.ceil((SCA.zBasso - z) / SCA.pedata), 0, SCA.n));
// (il bacino sale lungo la pendenza della scala, senza scalini: a metà di ogni pedata è all'altezza giusta. Prima saltava di 20 cm a ogni gradino)
function scende(u, x0 = -1.47) { const z = lerp(-1.75, 1.95, u), s = (SCA.zBasso - z) / SCA.pedata; return { pos: [x0, SCA.alzata * clamp(s + 0.5, 0, SCA.n + 1), z], yaw: 0 }; }
// Entrare dalla porta in cima alla scala (29/11, l'utente: «quando si apre gli attraversa… prima si apra la porta poi si vedono e camminano giù»).
// Prima la porta si apre sul corridoio vuoto; poi la persona arriva da destra lungo il corridoio (dietro il muro, non si vede), si ferma sulla soglia,
// si gira verso la scala e scende. t0 = quando comincia a camminare nel corridoio; d = quanto dura la discesa; fino = fin dove scende (0..1 della scala).
const altezzaScala = (z) => (z < -1.35 ? SCA.pianerottolo : SCA.alzata * clamp((SCA.zBasso - z) / SCA.pedata + 0.5, 0, SCA.n + 1));
function entra(t, t0, d, fino = 0.62) {
  if (t < t0) return null;
  const u1 = io(prog(t, t0, t0 + 0.65)), u2 = io(prog(t, t0 + 0.5, t0 + 0.9)), u3 = prog(t, t0 + 0.85, t0 + 0.85 + d);
  const x = lerp(-0.5, -1.47, u1), z = u3 > 0 ? lerp(-2.1, lerp(-2.1, 1.95, fino), u3) : lerp(-2.5, -2.1, u2);
  const va = prog(t, t0, t0 + 0.85 + d);
  return { pos: [x, altezzaScala(z), z], yaw: lerp(-PI / 2, 0, u2), gambe: cammina(va, 4 + 22 * (0.85 + d) / 3, 0.26) };
}

const DEBUG_POS = false;
const GUARDA_M = [0.58, 0.95, -0.62];            // dove sta la testa della moglie accucciata (misurata)
// ------------------------------------------------------------------ episodio 5: posti fissi e luci delle ore
const VAS = { pos: [0.93, 0, -0.62], yaw: PI / 2 }, SIDE = -0.22, MOG_P = [0.4, 0, -0.62];
// Elena è rimasta accanto a te (alla fine dell'episodio 4 è scivolata lungo il tubo fino al tuo orecchio): il suo anello sul tubo a z -0,82
const ele = (t, x = {}) => elena(t, 1, { pos: [1.42, 0, -0.6], lean: 0.1, side: SIDE, headYaw: 0.25, armL: { ...MAN_E, mondo: [1.69, 0.45, -0.82] }, ...x });
// la moglie accucciata accanto al vassoio che ha appena posato, le mani sulle ginocchia
const MANI_GIN = { armL: { proprio: 'ginocchioD', delta: [0, 0.07, 0], gomito: [-1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'rilassata' },
  armR: { proprio: 'ginocchioS', delta: [0, 0.07, 0], gomito: [1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'rilassata' } };
const mogGiu = (t, x = {}) => mog(t, { pos: MOG_P, yaw: PI / 2, sit: 1, sedile: 0.24, lean: 0.24, gambe: { aL: 0.2, gL: 0.75, aR: 0.2, gR: 0.75 }, ...MANI_GIN, ...x });
// il coltello sotto la tua coscia destra (la destra è dal lato di Elena, -z): il manico che esce verso la stanza, la lama sotto la gamba
const GAMBA = { orig: [1.17, 0.02, -0.27], dir: [1, 0, 0.06], n: [0, 0.93, 0.36] };       // (la lama un po' inclinata verso di noi: rasoterra, piatta, si vedeva solo di taglio)
// lui che ti mostra la foto: come il distintivo dell'episodio 1 (posa «tessera»: dita dietro, pollice davanti)
const FOTO_SU = { a: [-0.1, 0.33, 0.33], gomito: [-1, -0.8, -0.1], dita: [0, 1, 0.05], dorso: [0, 0, -1], mano: 'tessera' };
// (30/11, dal render: alzata in un colpo solo, dal braccio lungo il fianco (dita in giù, dorso in avanti) alla foto (dita in su, dorso indietro),
//  le direzioni erano opposte: a metà la media passava per lo zero e la mano si rigirava in un fotogramma. Ora passa da una posa di mezzo:
//  la mano in avanti col dorso in su, a 90° da tutte e due; poi si gira verso di te)
const FOTO_MEZZO = { a: [-0.16, 0.08, 0.34], gomito: [-1, -0.8, -0.1], dita: [0, 0.05, 1], dorso: [0, 1, -0.05], mano: 'tessera' };
const alzaFoto = (al) => (al < 0.5 ? { ...FOTO_MEZZO, k: al / 0.5 } : { ...FOTO_SU, da: FOTO_MEZZO, k: (al - 0.5) / 0.5 });
// le ore: mattina (il ricordo), mezzogiorno, sera, notte
const MATT = { alba: 0.9, notte: 0, ricordo: 1 }, MEZZO = { alba: 1.15, notte: 0 }, SERA = { alba: 0.1, notte: 0.65, ambiente: 0.22 }, NOTTE = { alba: 0, notte: 1, luce: 1, ambiente: 0.26 };

// ------------------------------------------------------------------ la sequenza delle inquadrature
function sequenza() {
  const S = [], sc = (t0, f) => S.push({ t0, f });
  const B = { fotoImg: IMG.foto, anelloE: -0.82, cassetta: 0, ...FERMI, debugPos: DEBUG_POS };           // in tutte: la foto pronta, l'anello di Elena accanto a te, la cassetta chiusa, il taccuino e la penna per terra (dall'episodio 4)
  const PRANZO = { vassoio: VAS, cibo: 1 };
  // --- 1. HOOK «Sotto il pane… c'è un coltello.»: il vassoio per terra, da vicino: la pagnotta, il formaggio, il manico nero che esce da sotto il pane
  sc(0, (t, k) => ({ ...B, ...MEZZO, ...PRANZO, coltello: 'vassoio', id: 'pane', cam: v3([0.98, 0.8, -1.22], [0.96, 0.56, -1.0], io(k)), look: [0.93, 0.03, -0.55], fov: 38,
    tu: tu(t), elena: ele(t), moglie: mogGiu(t, { headPitch: 0.45, gazeY: -0.7 }) }));
  // --- 2. INTRODUZIONE «Avete scelto la B.»: la carta B dell'episodio 4 col segno di chi ha vinto
  const tSc = r(2) - 0.3, tMa = r(3) - 0.3, tSl = w(3, 'non') - 0.3, tGu = r(4) - 0.3;
  sc(tSc, (t) => ({ ...B, ...MEZZO, ...PRANZO, coltello: 'vassoio', id: 'scelta', scelta: 1, sfoca: 1, cam: [0.96, 0.56, -1.0], look: [0.93, 0.03, -0.55], fov: 38, tu: tu(t), elena: ele(t), moglie: mogGiu(t, { headPitch: 0.45, gazeY: -0.7 }) }));
  // («Stamattina hai chiesto aiuto a sua moglie.»: il ricordo, più spento. Lei accucciata a riprendere il vassoio delle tazzine; tu chino verso di lei che le parli;
  //  lei non alza gli occhi, si tira su col vassoio e si gira verso la scala)
  sc(tMa, (t, k, s) => { const su = io(prog(t, s.t0 + 0.5, s.t0 + 1.9)), va = prog(t, s.t0 + 2.0, s.t1 + 0.3), yw = lerp(PI / 2, -0.72, io(prog(t, s.t0 + 1.9, s.t0 + 2.5)));
    const P = [MOG_P[0] - 0.55 * va, 0, MOG_P[2] + 0.62 * va], vm = vassoioInMano(P, yw, lerp(0.0, 0.92, su), lerp(0.38, 0.3, su), 'bordo'), par = 0.5 + 0.5 * sin(t * 15);
    return { ...B, ...MATT, id: 'mattina', cam: v3([1.02, 1.0, 1.75], [1.0, 1.02, 1.65], io(k)), look: [0.82, 0.72, -0.4], fov: 52, vassoio: vm.v,
      moglie: mog(t, { pos: P, yaw: yw, sit: 1 - su, sedile: 0.24, lean: lerp(0.6, 0.0, su), gambe: { aL: 0.2 * (1 - su), gL: 0.75 * (1 - su), aR: 0.2 * (1 - su), gR: 0.75 * (1 - su), ...(va > 0 ? cammina(va, 7, 0.25) : {}) },
        headPitch: 0.45, gazeY: -0.75, armL: vm.armL, armR: vm.armR }),
      tu: tu(t, { lean: 0.1, headYaw: -0.3, headPitch: 0.1, gazeX: -0.3, sad: 0.8, browUp: 0.85, fear: 0.6, mouth: 0.1 + 0.12 * par * (1 - prog(t, s.t0 + 2.2, s.t0 + 2.6)) }), elena: ele(t, { headYaw: 0.1 }) }; });
  // («Non ti ha nemmeno guardato.»: risale la scala col vassoio, di spalle; in cima la porta si chiude)
  sc(tSl, (t, k, s) => { const va = prog(t, s.t0 - 0.1, s.t1 - 0.6), ch = io(prog(t, s.t1 - 0.6, s.t1 - 0.1)), p = scende(lerp(1.0, 0.04, va));
    const vm = vassoioInMano(p.pos, PI, 0.92, 0.3, 'sotto');
    return { ...B, ...MATT, id: 'sale', cam: v3([1.2, 1.05, 0.9], [1.15, 1.07, 0.92], io(k)), look: [-1.45, 1.6, 0.0], fov: 50, porta: 1 - ch, vassoio: va < 0.97 ? vm.v : null,
      moglie: va < 0.97 ? mog(t, { ...p, yaw: PI, gambe: cammina(va, 14, 0.26), headPitch: 0.2, armL: vm.armL, armR: vm.armR }) : null, tu: tu(t, { headYaw: -0.15, headPitch: -0.1, sad: 0.7 }), elena: ele(t) }; });
  // --- «Adesso ti guarda.»: mezzogiorno; lei accucciata accanto al vassoio che ha appena posato alza gli occhi su di te
  sc(tGu, (t, k, s) => { const al = io(prog(t, s.t0 + 0.4, s.t0 + 1.4));
    return { ...B, ...MEZZO, ...PRANZO, coltello: 'vassoio', id: 'guarda', cam: v3([1.12, 0.96, -0.4], [1.06, 0.95, -0.44], io(k)), look: [GUARDA_M[0], GUARDA_M[1] + 0.05, GUARDA_M[2]], fov: 32,
      moglie: mogGiu(t, { headPitch: lerp(0.45, 0.06, al), headYaw: -0.28 * al, gazeY: lerp(-0.75, 0.3, al), gazeX: 0.1 * al, sad: 0.9, browUp: 0.55, blink: al > 0.2 && al < 0.6 ? 0 : battito(t, 29) }), tu: tu(t), elena: ele(t) }; });
  // --- 3. CORPO «Non posso più vivere così… sapendo quanto è disumano mio marito.»: il suo viso da vicino, gli occhi su di te
  const tFr = r(5) - 0.3, tNa = rf(5) + 0.15, tRi = tNa + 1.55;
  sc(tFr, (t, k) => ({ ...B, ...MEZZO, ...PRANZO, coltello: 'vassoio', id: 'frase', cam: v3([1.0, 0.95, -0.5], [0.95, 0.94, -0.53], io(k)), look: [GUARDA_M[0], GUARDA_M[1] + 0.045, GUARDA_M[2]], fov: 30,
    moglie: mogGiu(t, { headPitch: 0.06, headYaw: -0.28, gazeY: 0.3, gazeX: 0.1, sad: 1, browUp: 0.7, open: 0.62, ...parla('mog', t, 0.4) }), tu: tu(t), elena: ele(t) }));
  // (senza voce: la tua destra prende il coltello da sotto il pane e lo fa scivolare sotto la coscia)
  // (30/11, dal render: la mano andava dal ginocchio al coltello in 0,25 s, scattava, e a metà strada l'avambraccio passava dentro quello di Elena.
  //  Ora in due tempi: prima va avanti sopra il pane, la mano in linea col braccio (NASC_SU, sopra il braccio di Elena), poi scende girandosi e stringe il manico)
  const NASC_SU = { a: [-0.35, 0.3, 0.62], gomito: [-0.5, -0.85, -0.07], dita: [-0.2, -0.35, 0.9], dorso: [0.3, 0.92, 0.25], mano: 'rilassata' };      // (la mano in linea col braccio, il dorso in su: niente polso piegato ad artiglio)
  sc(tNa, (t, k, s) => { const u = io(prog(t, s.t0 + 0.7, s.t0 + 1.48)), V0 = { orig: [0.86, 0.0235, -0.545], dir: [0.98, 0, 0.2] };
    const orig = v3(V0.orig, GAMBA.orig, u), dir = v3(V0.dir, GAMBA.dir, u), p1 = io(prog(t, s.t0, s.t0 + 0.4)), p2 = io(prog(t, s.t0 + 0.4, s.t0 + 0.7)), presa = p1 >= 1;
    return { ...B, ...MEZZO, ...PRANZO, id: 'nascondi', cam: [0.8, 1.22, -0.44], look: [1.04, 0.03, -0.4], fov: 42, coltello: { orig, dir, n: [0, 1, 0], ...(presa ? { su: 'tu' } : {}) },
      moglie: mogGiu(t, { headPitch: 0.35, gazeY: -0.5 }), tu: tu(t, { lean: 0.28 * (1 - 0.6 * u), headPitch: 0.4, gazeY: -0.6, armL: presa ? { da: NASC_SU, k: p2, gomitoM: [0.3, -0.8, -0.5] } : { ...NASC_SU, da: GIN_T, k: p1 } }),
      elena: ele(t, { headPitch: 0.3, gazeY: -0.5, armR: { ...GIN_E, gomito: [0.25, -0.95, -0.15] } }) }; });      // (il suo gomito sinistro stretto al fianco: sporgeva verso di te e il tuo braccio ci passava sotto)
  // (lei risale la scala senza voltarsi; in cima la porta si chiude)
  sc(tRi, (t, k, s) => { const va = prog(t, s.t0 - 0.2, s.t1 + 0.1), p = scende(lerp(0.42, 0.1, va));
    return { ...B, ...MEZZO, ...PRANZO, coltello: GAMBA, id: 'risale', cam: v3([-1.22, 0.42, 2.3], [-1.24, 0.44, 2.2], io(k)), look: [-1.45, 2.9, -1.4], fov: 46, porta: 1, corridoio: 1, luceDietro: 1,
      moglie: mog(t, { ...p, yaw: PI, gambe: cammina(va, 10, 0.28), headPitch: 0.25 }), tu: tu(t, { headYaw: -0.1, headPitch: -0.15 }), elena: ele(t) }; });
  // --- «Vuole che lo fermiamo noi», sussurra Elena.: voi due vicini, lei ti parla all'orecchio
  const tEl = r(6) - 0.3, tTe = rf(6) + 0.3;
  sc(tEl, (t, k) => ({ ...B, ...MEZZO, ...PRANZO, coltello: GAMBA, id: 'elena', cam: v3([0.2, 0.93, 0.38], [0.26, 0.92, 0.34], io(k)), look: [1.41, 0.81, -0.29], fov: 42, porta: 0,
    tu: tu(t, { headYaw: -0.5, gazeX: -0.4, fear: 0.7, browUp: 0.6 }), elena: ele(t, { headYaw: 0.8, gazeX: 0.4, lean: 0.14, ...parla('ele', t, 0.3), fear: 0.6, sad: 0.7 }) }));
  // (senza voce: il tempo passa; la luce della finestrella si abbassa e si scalda; sopra, il cartone animato)
  sc(tTe, (t, k, s) => { const u = io(prog(t, s.t0, s.t1)); return { ...B, ...PRANZO, coltello: GAMBA, id: 'tempo', alba: lerp(1.15, 0.3, u), notte: 0.35 * u, cam: v3([-0.75, 1.92, 1.75], [-0.7, 1.95, 1.62], io(k)), look: [1.0, 0.55, -0.55], fov: 50, porta: 0,
    tu: tu(t, { headPitch: 0.2 }), elena: ele(t, { headPitch: 0.25, headYaw: 0.1 }) }; });
  // --- 4. LOOP APERTO «La sera, la porta di casa. È tornato.»: il soffitto, la lampadina che dondola ai suoi passi, la polvere
  const tSe = r(7) - 0.3, tTo = w(7, 'è') - 0.25;
  sc(tSe, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'soffitto', cam: v3([1.1, 0.95, -0.2], [1.1, 0.98, -0.24], io(k)), look: v3([0.32, 2.02, 0.08], [0.3, 2.06, 0.06], io(k)), fov: 52, dondola: 1, polvere: 1, bagliore: 0.25,
    tu: tu(t), elena: ele(t) }));
  sc(tTo, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'tornato', cam: v3([0.25, 0.7, 0.4], [0.3, 0.7, 0.36], io(k)), look: [1.41, 0.86, -0.29], fov: 42, dondola: 0.5, polvere: 0.4,
    tu: tu(t, { headPitch: -0.35, gazeY: 0.5, fear: 0.8, browUp: 0.7 }), elena: ele(t, { headPitch: -0.3, gazeY: 0.5, headYaw: 0.15, fear: 0.8 }) }));
  // («Poi, di sopra, squilla un telefono.»: la camera sale piano lungo la scala verso la porta chiusa, la striscia di luce sotto)
  const tSq = r(8) - 0.3, tVo = r(9) - 0.3;
  sc(tSq, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'squilla', cam: v3([-1.45, 2.3, 0.6], [-1.45, 2.85, -0.45], io(k)), look: [-1.45, 2.66, -2.2], fov: 42, corridoio: 1, tu: tu(t), elena: ele(t) }));
  // --- 5. CORPO «La sua voce. Gentile.»: la tua faccia che ascolta
  const tSi = r(10) - 0.3, tMd = r(11) - 0.3, tPo = r(12) - 0.3;
  sc(tVo, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'voce', cam: v3([0.98, 0.92, -0.24], [1.02, 0.91, -0.22], io(k)), look: [1.47, 0.9, -0.11], fov: 30,
    tu: tu(t, { headPitch: -0.22, gazeY: 0.45, fear: 0.75, browUp: 0.6 }), elena: ele(t) }));
  // («Signora, non pianga. Suo figlio lo trovo io.»: in cima alla scala, sotto la porta, l'ombra dei suoi piedi che va avanti e indietro mentre parla)
  sc(tSi, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'signora', cam: v3([-1.45, 2.95, -0.72], [-1.45, 2.95, -0.88], io(k)), look: [-1.45, 2.66, -2.2], fov: 34, corridoio: 1,
    piedi: 0.5 + 0.42 * sin((t - 43) * 0.9), tu: tu(t), elena: ele(t) }));
  // («È tua madre. Ha chiamato la polizia per cercarti.»: la tua faccia)
  sc(tMd, (t, k) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'madre', cam: v3([0.95, 0.84, 0.14], [0.99, 0.85, 0.1], io(k)), look: [1.47, 0.9, -0.11], fov: 30,
    tu: tu(t, { headPitch: 0.08, gazeY: -0.15, sad: 0.95, fear: 0.8, browUp: 0.9 }), elena: ele(t, { headYaw: 0.6, gazeX: 0.3 }) }));
  // («E la polizia… è lui.»: la porta da vicino: i piedi si fermano in mezzo; la camera si avvicina piano)
  sc(tPo, (t, k, s) => ({ ...B, ...SERA, ...PRANZO, coltello: GAMBA, id: 'polizia', cam: v3([-1.45, 2.86, -1.05], [-1.45, 2.79, -1.45], io(k)), look: [-1.45, 2.64, -2.2], fov: 34, corridoio: 1,
    piedi: lerp(0.5 + 0.42 * sin((s.t0 - 43) * 0.9), 0.5, io(prog(t, s.t0, s.t0 + 0.8))), tu: tu(t), elena: ele(t) }));
  // --- 6. LOOP APERTO «Poi la casa si spegne.»: i piedi se ne vanno, la striscia di luce si spegne. «La bambina dorme.»: il buio; il manico sotto la tua gamba
  const tSp = r(13) - 0.3, tBu = w(13, 'la', 0, 1) - 0.25, tTn = tBu + 1.9;
  // (30/11, dal render: i piedi sparivano in un fotogramma e allo stacco dalla scena prima la cantina si scuriva di colpo con la stessa inquadratura:
  //  ora i piedi scivolano via sbiadendo e la luce della sera passa a quella della notte solo quando la casa si spegne)
  sc(tSp, (t, k, s) => { const va = io(prog(t, s.t0 + 0.3, s.t0 + 1.1)), sp = 1 - prog(t, w(13, 'spegne'), w(13, 'spegne') + 0.15);
    return { ...B, ...NOTTE, alba: 0.1 * sp, notte: lerp(1, 0.65, sp), ambiente: lerp(0.26, 0.22, sp), ...PRANZO, coltello: GAMBA, id: 'spegne', cam: [-1.45, 2.79, -1.45], look: [-1.45, 2.64, -2.2], fov: 34, corridoio: sp,
      piedi: va < 1 ? lerp(0.5, 0.95, va) : null, piediK: 1 - va, tu: tu(t), elena: ele(t) }; });
  sc(tBu, (t, k) => ({ ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'buio', corridoio: 0, cam: v3([1.17, 0.22, 0.46], [1.16, 0.21, 0.38], io(k)), look: [1.17, 0.04, -0.27], fov: 32,
    tu: tu(t, { headPitch: 0.1, blink: 0 }), elena: ele(t, { headPitch: 0.35 }) }));
  // (senza voce: la striscia di luce si riaccende; due piedi si fermano dietro la porta; la porta si apre; lui arriva dal corridoio e scende)
  sc(tTn, (t, k, s) => { const kc = prog(t, s.t0 + 0.2, s.t0 + 0.35), pi = t > s.t0 + 0.6 && t < s.t0 + 1.2 ? 0.5 : null, ap = io(prog(t, s.t0 + 1.1, s.t0 + 1.8)), en = entra(t, s.t0 + 1.8, 2.2);
    return { ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'torna', cam: v3([-1.22, 0.42, 2.3], [-1.24, 0.44, 2.2], io(k)), look: [-1.45, 3.25, -1.9], fov: 46, porta: ap, corridoio: kc, luceDietro: ap > 0.02 ? 1 : 0, piedi: pi,
      riva: en ? { ...en, breathe: sin(t * 1.6), open: 0.72, headPitch: 0.3 } : null, tu: tu(t), elena: ele(t) }; });
  // --- 7. CORPO «Sua madre mi ha dato questa», dice.: in piedi davanti a te, alza la tua foto
  const tFo = r(14) - 0.3, tFi = w(14, 'una') - 0.25, tBa = r(15) - 0.3, tAc = w(15, 'apre') - 0.1;
  sc(tFo, (t, k, s) => { const al = io(prog(t, s.t0 + 0.15, s.t0 + 0.95));
    return { ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'foto', cam: v3([1.3, 0.86, -0.6], [1.24, 0.88, -0.62], io(k)), look: [0.55, 1.55, -0.6], fov: 44, porta: 1, corridoio: 1,
      riva: riva(t, { ...parla('isp', t), headPitch: 0.25, smile: 0.12, foto: al > 0.02, armL: alzaFoto(al) }), tu: tu(t, { headPitch: -0.2, gazeY: 0.35 }), elena: ele(t, { headPitch: -0.15, gazeY: 0.3, headYaw: -0.1 }) }; });
  // («Una tua foto.»: la foto da vicino, nella sua mano)
  sc(tFi, (t, k) => ({ ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'fotoVicino', cam: v3([1.08, 1.5, -0.5], [1.04, 1.51, -0.51], io(k)), look: [0.7, 1.56, -0.55], fov: 24, porta: 1, corridoio: 1,
    riva: riva(t, { headPitch: 0.25, smile: 0.12, foto: true, armL: FOTO_SU }), tu: tu(t), elena: ele(t) }));
  // --- «La appoggia sul banco. Apre la cassetta.»: la foto contro la cassetta; la cassetta si apre (i due cassettini a ventaglio)
  sc(tBa, (t, k) => ({ ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'banco', cam: v3([0.16, 1.28, -1.02], [0.1, 1.24, -1.1], io(k)), look: [-0.2, 0.98, -1.86], fov: 36, porta: 1, corridoio: 1,
    cassetta: E.inOutCubic(prog(t, tAc, tAc + 0.9)), fotoBanco: { pos: [-0.04, 0.965, -1.71], yaw: -0.25, pitch: -0.28 },
    riva: { ...riva(t), pos: [0.42, 0, -1.48], yaw: PI + 0.75, headPitch: 0.45 }, tu: tu(t), elena: ele(t) }));
  // --- «Ti guarda. «Cominciamo da lei.»»: si gira e guarda in macchina (l'unica volta), il mezzo sorriso; poi lo dice
  const tCo = r(16) - 0.3, tGa = r(17) - 0.3, tAv = w(17, 'deve') - 0.25;
  sc(tCo, (t, k, s) => { const gi = io(prog(t, s.t0 + 0.1, s.t0 + 0.8));
    return { ...B, ...NOTTE, ...PRANZO, coltello: GAMBA, id: 'cominciamo', cassetta: 1, fotoBanco: { pos: [-0.04, 0.965, -1.71], yaw: -0.25, pitch: -0.28 }, cam: v3([1.36, 0.9, -0.3], [1.3, 0.91, -0.32], io(k)), look: [0.42, 1.7, -0.63], fov: 30, porta: 1, corridoio: 1,
      riva: riva(t, { headYaw: lerp(0.6, -0.38, gi), headPitch: lerp(0.2, 0.55, gi), gazeX: lerp(0.4, -0.45, gi), gazeY: -0.35 * gi, smile: 0.22 * gi, open: 0.8, blink: 0, ...parla('isp', t, 0.5) }), tu: tu(t, { headPitch: -0.25, gazeY: 0.4 }), elena: ele(t) }; });
  // --- «Il coltello è sotto la tua gamba.»: da vicino, il manico sotto la coscia; le tue dita lo cercano e lo stringono
  sc(tGa, (t, k, s) => { const pr = io(prog(t, s.t0 + 0.6, s.t0 + 1.6));
    return { ...B, ...NOTTE, ...PRANZO, id: 'gamba', cassetta: 1, fotoBanco: { pos: [-0.04, 0.965, -1.71], yaw: -0.25, pitch: -0.28 }, cam: v3([1.17, 0.21, 0.42], [1.16, 0.2, 0.34], io(k)), look: [1.17, 0.04, -0.27], fov: 30, porta: 1, corridoio: 1,
      coltello: { ...GAMBA, su: 'tu' }, tu: tu(t, { armL: { da: GIN_T, k: pr, gomitoM: [0.2, -0.85, -0.5] }, lean: 0.05 }), elena: ele(t) }; });
  // («Deve solo avvicinarsi.»: dai tuoi occhi, lui che viene avanti piano e ti guarda dall'alto; poi di nuovo la tua mano che stringe il manico)
  const tSt = tAv + 1.7;
  sc(tAv, (t, k, s) => { const va = prog(t, s.t0 - 0.2, s.t1 + 0.4), sh = [0.006 * M.noise1(t * 1.3, 3), 0.005 * M.noise1(t * 1.7, 4), 0];
    return { ...B, ...NOTTE, ...PRANZO, id: 'avvicina', cassetta: 1, fotoBanco: { pos: [-0.04, 0.965, -1.71], yaw: -0.25, pitch: -0.28 }, cam: su(v3([1.42, 0.82, -0.14], [1.4, 0.82, -0.16], io(k)), sh, 1), look: v3([0.4, 1.38, -0.62], [0.6, 1.3, -0.58], io(k)), fov: 46, porta: 1, corridoio: 1,
      coltello: { ...GAMBA, su: 'tu' }, riva: riva(t, { pos: [lerp(0.0, 0.5, va), 0, -0.64], gambe: cammina(va, 6, 0.24), headPitch: 0.55, headYaw: -0.15, gazeX: -0.2, gazeY: -0.2, smile: 0.18, blink: 0 }), tu: tu(t, { armL: { gomitoM: [0.2, -0.85, -0.5] } }), elena: ele(t, { fear: 0.9, headYaw: -0.2 }) }; });
  sc(tSt, (t, k) => ({ ...B, ...NOTTE, ...PRANZO, id: 'stringe', cassetta: 1, cam: v3([1.16, 0.2, 0.3], [1.16, 0.19, 0.22], io(k)), look: [1.17, 0.04, -0.27], fov: 26, porta: 1, corridoio: 1,
    coltello: { ...GAMBA, su: 'tu' }, riva: riva(t, { pos: [0.55, 0, -0.64] }), tu: tu(t, { armL: { gomitoM: [0.2, -0.85, -0.5] } }), elena: ele(t) }));
  // --- 8. CHIAMATA ALL'AZIONE: le tre carte
  const tCarte = r(18) - 0.2;
  sc(tCarte, (t) => ({ ...B, ...NOTTE, ...PRANZO, id: 'carte', carte: 1, sfoca: 1, cassetta: 1, cam: [1.16, 0.19, 0.22], look: [1.17, 0.04, -0.27], fov: 26, porta: 1, corridoio: 1,
    coltello: { ...GAMBA, su: 'tu' }, riva: riva(t, { pos: [0.55, 0, -0.64], headPitch: 0.55, smile: 0.18 }), tu: tu(t, { armL: { gomitoM: [0.2, -0.85, -0.5] } }), elena: ele(t) }));
  S.sort((a, b) => a.t0 - b.t0); S.forEach((s, i) => { s.t1 = i + 1 < S.length ? S[i + 1].t0 : END; });
  return S;
}

function shot(t) { let s = SEQ[0]; for (const x of SEQ) if (t >= x.t0) s = x; return s.f(t, clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0)), s); }

// ------------------------------------------------------------------ sopra l'immagine: sottotitoli, le carte
// ------------------------------------------------------------------ sopra l'immagine: sottotitoli, pioggia, il telefono, le carte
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
// un fotogramma di un set in una tela piccola (per le carte)
function scatto(set, o, wd = 540, luce = 1, hg = 0) { const cv = document.createElement('canvas'); cv.width = wd; cv.height = hg || Math.round(wd * H / W); const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  if (hg) set.camera.aspect = wd / hg; c.scale(wd / W, cv.height / H); if (luce !== 1) c.filter = `brightness(${luce})`; G.renderSet(c, set, 0, 0, o);
  if (hg) { set.camera.aspect = W / H; set.camera.updateProjectionMatrix(); } return cv; }

// tre carte (regola del 27/11): A e B, più la C con scritto solo «A VOSTRA SCELTA»
function carte(ctx, t) {
  const on = (n, m) => prog(t, r(n) - 0.1, r(n) + 0.15) * (1 - prog(t, r(m) - 0.15, r(m) + 0.1));
  const ent = (d) => E.outCubic(prog(t, r(18) - 0.1 + d, r(18) + 0.45 + d)), a = on(19, 20), b = on(20, 21), c = on(21, 22), H3 = 340;
  const fin = prog(t, r(22) - 0.1, r(22) + 0.3);
  carta(ctx, t, 420, 'A', '#F2B63C', ['LO COLPISCI', 'COL COLTELLO'], IMG.cartaA, a, ent(0), Math.max(b, c), H3);
  carta(ctx, t, 782, 'B', '#5CB8FF', ['RIVELI', 'LE PROVE'], IMG.cartaB, b, ent(0.18), Math.max(a, c), H3);
  carta(ctx, t, 1144, 'C', '#C77DFF', ['A VOSTRA', 'SCELTA'], IMG.cartaC, c, ent(0.36), Math.max(a, b), H3);
  if (fin > 0) { ctx.save(); ctx.globalAlpha = fin; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(60, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.fillStyle = '#fff'; ctx.fillText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.restore(); }
}
// «Avete scelto la B.»: la carta B dell'episodio 4 (la moglie col vassoio), col segno di chi ha vinto
function scelta(ctx, t) {
  const k = E.outCubic(prog(t, r(2) - 0.35, r(2) + 0.1)) * (1 - prog(t, rf(2) + 0.55, rf(2) + 0.85)), seg = E.outBack ? E.outBack(prog(t, r(2) + 0.15, r(2) + 0.55)) : E.outCubic(prog(t, r(2) + 0.15, r(2) + 0.55));
  carta(ctx, t, 720, 'B', '#5CB8FF', ['AIUTO', 'ALLA MOGLIE'], IMG.sceltaB, 1, k, 0);
  if (k > 0.01) { ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(64, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('AVETE SCELTO', W / 2, 640); ctx.fillStyle = '#fff'; ctx.fillText('AVETE SCELTO', W / 2, 640);
    if (seg > 0) { ctx.translate(840, 800); ctx.scale(seg, seg); ctx.fillStyle = '#30D158'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.fill(); ctx.strokeStyle = '#06210D'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-28, 2); ctx.lineTo(-8, 24); ctx.lineTo(30, -20); ctx.stroke(); }
    ctx.restore(); }
}

M.film({
  fonts: [font(74, 800, 'Display'), font(74, 500, 'UI')],
  samples: 1,
  async init() {
    RIGHE = await fetch('assets/parole.json').then((x) => x.json()); WORDS = RIGHE.flat();
    try { BOCCA = await fetch('assets/bocca.json').then((x) => (x.ok ? x.json() : [])); } catch { BOCCA = []; }
    CHUNKS = chunks(WORDS); T0 = Number(M.CFG.inizio_fotogramma || 0) / 30; END = Number(M.CFG.duration || 116) + T0;
    await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    SC = cantinaSet();
    // la tua foto (quella che tua madre ha dato alla polizia): tu in piedi, all'aperto, che sorridi
    IMG.foto = scatto(SC, { fondoFoto: 1, cam: [0, 1.6, 1.58], look: [0, 1.57, 2.2], fov: 24, ambiente: 0.55, fronte: 0.85, alba: 0, luce: 0.2,
      tu: { pos: [0, 0, 2.2], yaw: PI, breathe: 0, blink: 0, smile: 0.65, open: 0.9, headPitch: 0.02, headRoll: 0.05, manette: false } }, 240, 1.05, 346);
    SEQ = sequenza(); window.TEMPI = SEQ.map((s) => [Math.round(s.t0 * 100) / 100, s.f(s.t0 + 0.01, 0, s).id]);
    // le carte: quella votata nell'episodio 4 (la moglie col vassoio) e le tre nuove
    const base = { fotoImg: IMG.foto, anelloE: -0.82, alba: 1, porta: 0 };
    const vb = vassoioInMano([-0.6, 0, 0.35], PI / 2 + 0.35);
    IMG.sceltaB = scatto(SC, { ...base, cam: [0.3, 1.5, 0.9], look: [-0.55, 1.32, 0.38], fov: 34, vassoio: vb.v, moglie: mog(0, { pos: [-0.6, 0, 0.35], yaw: PI / 2 + 0.35, armL: vb.armL, armR: vb.armR }), tu: tu(0), elena: ele(0) }, 860, 1.35, 480);
    IMG.cartaA = scatto(SC, { ...base, ...NOTTE, vassoio: VAS, cibo: 1, coltello: { ...GAMBA, su: 'tu' }, cam: [1.16, 0.2, 0.34], look: [1.17, 0.04, -0.27], fov: 28, tu: tu(0, { armL: { gomitoM: [0.2, -0.85, -0.5] } }), elena: ele(0) }, 860, 1.5, 480);
    IMG.cartaB = scatto(SC, { ...base, ...NOTTE, vassoio: VAS, cibo: 1, coltello: GAMBA, cam: [0.98, 0.86, -1.0], look: [1.36, 0.8, -0.52], fov: 30, tu: tu(0), elena: ele(0, { headYaw: 0.55, gazeX: 0.5, sad: 0.9, fear: 0.7 }) }, 860, 1.5, 480);
    IMG.cartaC = scatto(SC, { ...base, ...NOTTE, porta: 1, corridoio: 1, cassetta: 1, vassoio: VAS, cibo: 1, coltello: GAMBA, cam: [-1.2, 1.9, 2.3], look: [0.6, 0.6, -1.0], fov: 50, riva: riva(0, { pos: [0.3, 0, -0.66] }), tu: tu(0), elena: ele(0) }, 860, 1.5, 480);
  },
  draw(ctx, u, t) {
    t += T0; { const k = t * 30; if (Math.abs(k - Math.round(k)) < 1e-6) t = Math.round(k) / 30; } u = M.U(t);
    const o = shot(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const set = SC;
    if (M.CFG.viste) {                                                          // controllo delle pose: la stessa scena da più lati, in chiaro
      M.CFG.viste.forEach((v, i) => { const c0 = v.centro || o.look, oo = { ...o, look: c0, cam: [c0[0] + v.dir[0] * v.dist, Math.max(0.25, c0[1] + v.dir[1] * v.dist), c0[2] + v.dir[2] * v.dist], fov: v.fov || 30, ambiente: 0.8, fronte: 0.45, roll: 0 };
        ctx.save(); ctx.translate((i % 2) * W / 2, Math.floor(i / 2) * H / 2); ctx.beginPath(); ctx.rect(0, 0, W / 2, H / 2); ctx.clip(); ctx.scale(0.5, 0.5); G.renderSet(ctx, set, t, u, oo); ctx.restore(); });
      ctx.fillStyle = '#ff0'; ctx.font = '700 26px Display'; ctx.fillText(`${o.id}  t=${(t - T0).toFixed(2)}`, 14, 34); return; }
    G.renderSet(ctx, set, t, u, o);
    // il ricordo (la mattina): più spento, quasi senza colore
    if (o.ricordo) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${0.62 * o.ricordo})`; ctx.fillRect(0, 0, W, H); ctx.restore();
      ctx.fillStyle = `rgba(40,34,28,${0.18 * o.ricordo})`; ctx.fillRect(0, 0, W, H); }
    if (o.sfoca) { ctx.fillStyle = `rgba(4,6,10,${0.72 * o.sfoca})`; ctx.fillRect(0, 0, W, H); }
    if (o.scelta) scelta(ctx, t);
    if (o.carte) carte(ctx, t);
    subtitles(ctx, t);
    const a = Math.max(1 - prog(t, 0, 0.3), prog(t, END - 0.7, END));
    if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
  },
  post(ctx, u, t) { const o = shot(t + T0); if (o.carte || o.scelta) return; const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
});
