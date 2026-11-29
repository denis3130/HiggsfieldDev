// Il Bivio — «Il testimone», episodio 4: «Ospite» (ha vinto la A dell'episodio 3: vai da solo al ponte). Approvato dall'utente il 29/11
// («ok creami l'ep completo e mandamelo»). Funzione pura del tempo come gli altri episodi: ogni inquadratura è agganciata alle parole della voce
// (assets/parole.json; r(n) = inizio della riga n del copione, w(n, 'parola') = inizio di quella parola).
// Set: il ponte (l'apertura: arrivi da solo, lui esce da dietro il pilone col taser), la cantina di casa Riva (tu ed Elena ammanettati al tubo,
// lui, la moglie col vassoio, la finestrella sul giardino).
// Regia (sezione 5 di data/horror/FORMATO_STORIA.md): il pubblico vede lui uscire da dietro il pilone e tu no (Hitchcock); i silenzi (la porta che
// si apre, i passi piccoli di sopra); la voce che non descrive (sulla cassetta degli attrezzi aperta: «Stanotte, quando la bambina dorme»); il
// cattivo educato che guarda in macchina una volta sola (il dito sulle labbra dell'episodio 2, che torna); i dettagli che tornano (le sue manette,
// il tuo telefono, il cappotto rosso, la macchina grigia); la violenza resta fuori campo.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE, luci } from './sets/stile.js';
import { ponteSet, PONTE } from './sets/ponte.js';
import { cantinaSet, CANT } from './sets/cantina.js';
import { battito } from './sets/pupazzi.js';
const { W, H, E, prog, lerp, clamp, font, bump } = M;
let SN = null, SC = null, RIGHE = [], WORDS = [], CHUNKS = [], END = 128, BOCCA = [], SEQ = [], IMG = {};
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
// ---- il ponte: arrivi a piedi dalla pioggia, ti chini sul baule; lui esce da dietro il pilone col taser
const TU_BAULE = { pos: [-2.05, 0, 0.55], yaw: PI / 2 + 0.25, lean: 0.32, headPitch: 0.35, ...ANSIA,
  armL: { mondo: [-1.42, 0.99, 0.72], ditaM: [1, -0.1, 0.1], dorsoM: [0, 1, 0], gomitoM: [-0.3, -0.7, 0.6], mano: 'piatta' }, armR: { mondo: [-1.42, 0.99, 0.2], ditaM: [1, -0.1, -0.1], dorsoM: [0, 1, 0], gomitoM: [-0.3, -0.7, -0.6], mano: 'piatta' } };   // (armL è la destra: guardando +x la destra è a +z; prima erano scambiate e le braccia si incrociavano)
const TASER = { a: [-0.02, 0.32, 0.44], gomito: [-0.7, -0.6, -0.2], dita: [0.1, 0.05, 1], dorso: [-1, 0, 0.1], mano: 'pugno' };
const DEBUG_TASER = false;
// le mani sul paraurti, sotto il bordo del bagagliaio (da dentro non si vedono; armL = la destra, a +z): per «apre» e «taser»
const PARAURTI = { armL: { mondo: [-1.6, 0.74, 0.74], ditaM: [0.6, -0.8, 0], dorsoM: [-0.8, -0.2, 0], gomitoM: [-0.3, -0.6, 0.6], mano: 'piatta' },
  armR: { mondo: [-1.6, 0.74, 0.14], ditaM: [0.6, -0.8, 0], dorsoM: [-0.8, -0.2, 0], gomitoM: [-0.3, -0.6, -0.6], mano: 'piatta' } };
const TASER_GIU = { a: [-0.12, 0.02, 0.2], gomito: [-0.8, -0.6, -0.1], dita: [0.1, -0.3, 1], dorso: [-1, 0, 0.1], mano: 'pugno' };

// ------------------------------------------------------------------ la sequenza delle inquadrature
function sequenza() {
  const S = [], sc = (t0, f) => S.push({ t0, f });
  const trema = (t, a = 1) => [0.012 * a * M.noise1(t * 1.7, 5), 0.01 * a * M.noise1(t * 2.1, 7), 0];
  // (29/11 sera, l'utente: «rendi la parte iniziale più paurosa»: più buio, il neon che sfarfalla; apri il bagagliaio ed è vuoto, solo una scarpa di
  //  Elena e il sangue; lui è già dietro di te, fermo nel buio; il taser scatta a vuoto e gli illumina la faccia; ti giri… il colpo. 3 s in più)
  const tB1 = rf(1) + 0.55, tB2 = tB1 + 2.45, tAp = tB2 + 2.3, tVu = tAp + 1.45, tZ = tVu + 1.65, NERO = tZ + 0.74;
  const BUIO = { ambiente: 0.22, fronte: 0.07, sfarfalla: 1, telefono: 0 };
  // --- «Avete scelto la A.»: la carta votata nell'episodio 3, sul ponte
  sc(0, () => ({ set: 'N', id: 'scelta', scelta: 1, sfoca: 1, cam: [-2.9, 1.5, 2.6], look: [0.1, 1.25, 0.9], fov: 34, ambiente: 0.36, riva: { pos: [60, 0, 60] }, telefono: 0, tu: null }));
  // --- senza voce: arrivi a piedi, dalla pioggia all'asciutto sotto il ponte; la macchina grigia ferma; il neon che sfarfalla; nessuno
  // (le braccia pendono lungo i fianchi e oscillano al passo, al contrario delle gambe: i polsi nel mondo, a 84 cm; prima erano piegate, mani sui fianchi)
  sc(tB1, (t, k, s) => { const va = prog(t, s.t0 - 0.4, s.t1 + 0.3), P = [lerp(-6.4, -2.2, va), 0, lerp(1.05, 0.55, va)], yw = PI / 2 - 0.08, f = [sin(yw), cos(yw)], d = [-cos(yw), sin(yw)],
      inv = Math.max(0, Math.min(1, va / 0.12, (1 - va) / 0.2)), sw = 0.12 * inv * sin(va * 21);
    const braccio = (lato, av) => ({ mondo: [P[0] + d[0] * 0.2 * lato + f[0] * (0.02 + av), 0.84, P[2] + d[1] * 0.2 * lato + f[1] * (0.02 + av)], ditaM: [f[0] * (0.1 + av), -1, f[1] * (0.1 + av)],
      dorsoM: [d[0] * lato, 0, d[1] * lato], gomitoM: [-f[0] * 0.6 + d[0] * 0.25 * lato, -0.75, -f[1] * 0.6 + d[1] * 0.25 * lato], mano: 'rilassata' });
    return { set: 'N', id: 'arrivi', ...BUIO, cam: su(v3([-8.6, 1.35, 3.1], [-7.8, 1.4, 2.85], io(k)), trema(t, 0.5), 1), look: [-2.0, 0.95, 0.3], fov: 40,
      riva: { pos: [60, 0, 60] }, tu: { pos: P, yaw: yw, lean: 0.06, headPitch: 0.12, breathe: sin(t * 4), blink: battito(t, 7), ...ANSIA, gambe: cammina(va, 21, 0.32),
        armL: braccio(1, sw), armR: braccio(-1, -sw) } }; });
  // (da dentro il bagagliaio: il coperchio si alza, la lucina si accende, e c'è la tua faccia che guarda dentro)
  sc(tB2, (t, k, s) => { const ap = E.inOutCubic(prog(t, s.t0 + 0.35, s.t0 + 1.5)), ch = io(prog(t, s.t0, s.t0 + 0.5));
    return { set: 'N', id: 'apre', ...BUIO, cofano: ap, luceBaule: ap, cam: v3([-0.76, 0.58, 0.32], [-0.79, 0.6, 0.32], io(k)), look: [-1.74, 1.34, 0.42], fov: 50, riva: { pos: [60, 0, 60] },
      tu: { ...TU_BAULE, pos: v3([-2.2, 0, 0.55], TU_BAULE.pos, ch), lean: lerp(0.06, 0.42, ch), headPitch: lerp(0.12, 0.55, ch), breathe: sin(t * 4.4), blink: battito(t, 7), ...PAURA, mouth: 0.12,
        armL: { ...PARAURTI.armL, k: ch }, armR: { ...PARAURTI.armR, k: ch } } }; });
  // (dai tuoi occhi: dentro non c'è nessuno. Una scarpa di Elena, il sangue sul fondo)
  sc(tAp, (t, k) => ({ set: 'N', id: 'vuoto', ...BUIO, cofano: 1, luceBaule: 1, cam: v3([-1.7, 1.56, 0.22], [-1.6, 1.5, 0.21], io(k)), look: [-1.0, 0.5, 0.2], fov: 50, riva: { pos: [60, 0, 60] }, tu: null }));
  // (di lato, largo: tu chino sul bagagliaio aperto, fermo. Dietro di te, nel buio, c'è lui. Il taser scatta a vuoto e gli illumina la faccia; ti giri…)
  // (lui è al buio: niente luce d'ambiente su di lui, solo il neon dietro che sfarfalla; alza il taser davanti alla faccia e lo fa scattare: l'arco
  //  azzurro gliela illumina dal basso per un attimo. Tu sei nella luce gialla del bagagliaio)
  sc(tVu, (t, k, s) => { const cl = t >= s.t0 + 0.95 && t < s.t0 + 1.17 ? 1 : 0, gi = io(prog(t, s.t0 + 1.05, s.t1 + 0.4)), al = io(prog(t, s.t0 + 0.4, s.t0 + 0.9));
    return { set: 'N', id: 'dietro', ...BUIO, ambiente: 0.11, fronte: 0.02, cofano: 1, luceBaule: 1, taser: 1, scarica: cl, luceScarica: 3.4, debugTaser: DEBUG_TASER,
      taserBarra: { b: v3([-2.72, 0.93, 0.64], [-2.53, 1.26, 0.52], al), dir: v3([0.9, -0.42, 0], [0.06, 1, 0.02], al) }, cam: v3([-2.15, 1.3, 3.75], [-2.17, 1.3, 3.5], io(k)), look: [-2.25, 1.1, 0.42], fov: 46,
      tu: { ...TU_BAULE, lean: 0.42, headPitch: lerp(0.55, 0.25, gi), headYaw: -0.55 * gi, gazeX: -0.8 * gi, breathe: sin(t * 4.4), blink: battito(t, 7), ...PAURA },
      riva: { pos: [-2.78, 0, 0.45], yaw: PI / 2, open: 0.86, smile: 0.16, headPitch: 0.18, breathe: sin(t * 1.4), blink: 0, armL: { gomitoM: [-0.25, -1, 0.3] }, armR: { a: [0.2, -0.02, 0.06], mano: 'rilassata' } } }; });
  // (la scarica, da dentro il bagagliaio come quando l'hai aperto: la tua faccia nella luce gialla che si gira; dietro la tua spalla destra, al buio,
  //  lui, la faccia illuminata dal basso dall'arco già acceso che arriva al tuo collo. Il contatto: il lampo, buio)
  sc(tZ, (t, k, s) => { const al = io(prog(t, s.t0, s.t0 + 0.3)), z = prog(t, s.t0 + 0.32, s.t0 + 0.4), gi = io(prog(t, s.t0 - 0.6, s.t0 + 0.3));
    return { set: 'N', id: 'taser', ...BUIO, ambiente: 0.11, fronte: 0.02, cofano: 1, luceBaule: 1, taser: 1, scarica: 1, luceScarica: z > 0 ? 6 : 1.3, lampo: z > 0 ? 1 : 0, debugTaser: DEBUG_TASER,
      cam: su(v3([-0.92, 0.66, 0.5], [-0.96, 0.68, 0.5], io(k)), [0.012 * M.noise1(t * 40, 3), 0.012 * M.noise1(t * 37, 4), 0], z), look: [-1.78, 1.5, 0.72], fov: 50,
      taserBarra: { collo: [-0.06, -0.1, -0.03], dir: [0.68, -0.17, -0.71], gap: 0.06 * (1 - al) },
      tu: { ...TU_BAULE, ...PARAURTI, lean: 0.42, headPitch: lerp(0.36, 0.22, gi), headYaw: lerp(-0.36, -0.72, gi), headRoll: 0.25 * z, gazeX: -1, breathe: sin(t * 4.4), ...PAURA, open: 1.15 + 0.3 * z, mouth: 0.16 + 0.4 * z, browUp: 0.8 + 0.2 * z },
      riva: { pos: [-2.4, 0, 0.98], yaw: PI / 2 + 0.47, open: 0.86, smile: 0.16, headPitch: 0.32, blink: 0, armL: { gomitoM: [-0.05, -0.8, 0.4] }, armR: { a: [0.2, -0.02, 0.06], mano: 'rilassata' } } }; });
  sc(NERO, () => ({ set: 'C', id: 'nero', nero: 1, cam: [0.9, 0.9, 0], look: [1.5, 0.8, -0.1], fov: 30, tu: tu(0) }));

  // --- «Ti svegli al freddo.»: la tua faccia, gli occhi che si aprono; il fiato che fuma
  const tS = r(2) - 0.15, tM = w(2, 'le') - 0.1;
  sc(tS, (t, k, s) => { const ap = io(prog(t, s.t0 + 0.05, s.t0 + 1.0)), fi = ((t - s.t0 + 0.6) % 2.4) / 1.6;
    return { set: 'C', id: 'sveglia', cam: v3([0.95, 0.9, 0.05], [1.02, 0.9, 0.0], io(k)), look: [1.45, 0.86, -0.1], fov: 30, alba: 1, fiato: fi < 1 ? { chi: 'tu', k: fi } : null,
      tu: tu(t, { blink: lerp(1, battito(t, 7), ap), headPitch: lerp(0.35, 0.08, ap), headRoll: lerp(0.18, 0.04, ap), fear: 0.4 + 0.3 * ap, open: lerp(0.6, 1.0, ap) }), elena: elena(t, 0) }; });
  // --- «Le manette… sono le sue.»: il polso al tubo; tiri, la catena si tende e torna
  sc(tM, (t, k, s) => { const ti = bump(t, s.t0 + 0.55, 0.5) + 0.7 * bump(t, s.t0 + 1.25, 0.35);
    return { set: 'C', id: 'manette', cam: v3([1.22, 0.62, 0.66], [1.26, 0.6, 0.6], io(k)), look: [1.68, 0.44, 0.22], fov: 32, alba: 1,
      tu: tu(t, { armR: { ...MAN_T, mondo: [1.69 - 0.07 * ti, 0.45 + 0.03 * ti, 0.2 + 0.02 * ti] }, fear: 0.7, headYaw: 0.5 }), elena: elena(t, 0) }; });

  // --- «Sopra la tua testa… passi piccoli.»: il soffitto, la lampadina che dondola, la polvere che cade a ogni passo
  const tP = r(3) - 0.2, tCart = w(3, 'senti') - 0.08, tCasa = w(3, 'sei') - 0.3;      // (30/11: «Senti un cartone animato.», chiesto dall'utente)
  sc(tP, (t, k) => ({ set: 'C', id: 'soffitto', cam: v3([1.1, 0.95, -0.2], [1.1, 0.98, -0.24], io(k)), look: v3([0.75, 2.3, -0.85], [0.7, 2.33, -0.95], io(k)), fov: 52, dondola: 1, polvere: 1, bagliore: 0.25, alba: 1, tu: tu(t), elena: elena(t, 0) }));
  // --- «Un cartone animato.»: tu che guardi in su, la musichetta attutita
  sc(tCart, (t, k) => ({ set: 'C', id: 'guardi', cam: v3([0.86, 0.8, 0.3], [0.9, 0.81, 0.27], io(k)), look: [1.42, 0.86, -0.1], fov: 32, dondola: 0.8, polvere: 0.6, alba: 1,
    tu: tu(t, { headPitch: -0.35, gazeY: 0.5, headYaw: 0.1, fear: 0.6, browUp: 0.6 }), elena: elena(t, 0) }));
  // --- «Sei a casa sua.»: la camera gira sulla stanza: la bici rosa con le rotelle, l'orsetto sullo scatolone del Natale, la scala
  sc(tCasa, (t, k) => ({ set: 'C', id: 'casa', cam: v3([0.9, 1.15, -0.2], [0.75, 1.2, 0.1], io(k)), look: v3([-1.45, 0.45, -0.5], [-1.55, 0.75, 0.6], io(prog(k, 0.1, 0.9))), fov: 46, alba: 1, polvere: 0.3,
    tu: tu(t), elena: elena(t, 0) }));

  // (la frase «Poi il cappotto rosso respira.» e la sua inquadratura dall'alto le ha fatte togliere l'utente il 29/11)
  const tViva = w(4, 'elena') - 0.25;
  // --- «Elena è viva.»: alza la testa: la fasciatura, il livido; ti guarda
  sc(tViva, (t, k, s) => { const al = lerp(0.35, 1, io(prog(t, s.t0, s.t0 + 0.9)));        // (parte con la testa già mezza alzata: dall'alto la fasciatura non si leggeva)
    return { set: 'C', id: 'viva', cam: v3([0.9, 0.82, -1.0], [0.96, 0.8, -1.05], io(k)), look: [1.45, 0.74, -1.2], fov: 30, alba: 1,
      tu: tu(t), elena: elena(t, al, { headYaw: 0.45 * al, gazeX: 0.4 * al, blink: al < 0.4 ? 1 : battito(t, 19) }) }; });
  // --- «Gli servo viva finché non parlo», sussurra. «Ho le prove…»: voi due, lei ti parla piano
  const tSu = r(5) - 0.2, tSo = w(5, 'e') - 0.2;
  sc(tSu, (t, k) => ({ set: 'C', id: 'sussurra', cam: v3([0.95, 0.96, 1.62], [0.98, 0.95, 1.52], io(k)), look: [1.43, 0.8, -0.65], fov: 32, alba: 1,
    tu: tu(t, { headYaw: -0.55, gazeX: -0.3, fear: 0.7 }), elena: elena(t, 1, { headYaw: 0.6, gazeX: 0.4, lean: 0.08, ...parla('ele', t, 0.35), fear: 0.6 }) }));
  // («E solo io so… dove sono.»: il suo viso)
  sc(tSo, (t, k) => ({ set: 'C', id: 'solo', cam: v3([1.0, 0.8, -0.86], [1.05, 0.8, -0.9], io(k)), look: [1.45, 0.75, -1.18], fov: 28, alba: 1,
    tu: tu(t), elena: elena(t, 1, { headYaw: 0.55, gazeX: 0.3, ...parla('ele', t, 0.35), fear: 0.5, sad: 0.8 }) }));

  // --- senza voce: la porta in cima alla scala si apre, la luce del corridoio, lui in controluce che scende
  const tPo = rf(5) + 0.35, tCas = tPo + 2.6, tSt = w(6, 'torno') - 0.25;
  sc(tPo, (t, k, s) => { const ap = io(prog(t, s.t0 + 0.25, s.t0 + 1.0)), en = entra(t, s.t0 + 1.0, 2.2);
    return { set: 'C', id: 'porta', cam: v3([-1.22, 0.42, 2.3], [-1.24, 0.44, 2.2], io(k)), look: [-1.45, 3.25, -1.9], fov: 46, alba: 1, porta: ap, corridoio: 1, luceDietro: 1,
      tu: tu(t), elena: elena(t, 1), riva: en ? { ...en, breathe: sin(t * 1.6), open: 0.72, headPitch: 0.3 } : null }; });
  // --- «Stanotte, quando la bambina dorme…»: sul banco, la sua cassetta degli attrezzi aperta
  sc(tCas, (t, k) => ({ set: 'C', id: 'cassetta', cam: v3([0.12, 1.78, -0.92], [0.05, 1.7, -1.02], io(k)), look: [-0.22, 0.97, -1.9], fov: 40, alba: 1, porta: 1, cassetta: 1, tu: tu(t), elena: elena(t, 1) }));
  // («…torno giù.»: lui in piedi davanti a voi, calmo, il cappotto per uscire; la camera bassa, dal vostro punto)
  sc(tSt, (t, k) => ({ set: 'C', id: 'stanotte', cam: v3([1.3, 0.86, -0.6], [1.24, 0.88, -0.62], io(k)), look: [0.38, 1.55, -0.66], fov: 44, alba: 1, porta: 1,
    tu: tu(t, { headYaw: 0.05, headPitch: -0.25, gazeY: 0.4 }), elena: elena(t, 1, { headPitch: -0.2, gazeY: 0.4, headYaw: -0.1 }), riva: riva(t, { ...parla('isp', t), headPitch: 0.3 }) }));
  // --- «Comincio da lui», dice a Elena.: guarda lei; su «lui» gira gli occhi verso di te
  const tCo = r(7) - 0.2, tFi = w(7, 'finché') - 0.2;
  sc(tCo, (t, k) => { const gu = io(prog(t, w(7, 'lui') - 0.15, w(7, 'lui') + 0.25)) * (1 - io(prog(t, w(7, 'dice'), w(7, 'dice') + 0.4)));
    return { set: 'C', id: 'comincio', cam: v3([1.72, 1.08, -1.65], [1.7, 1.06, -1.58], io(k)), look: [0.38, 1.36, -0.68], fov: 40, alba: 1, porta: 1,
      tu: tu(t), elena: elena(t, 1, { headPitch: -0.2, gazeY: 0.4, headYaw: -0.1 }), riva: riva(t, { ...parla('isp', t), headYaw: lerp(-0.32, 0.25, gu), gazeX: lerp(-0.3, 0.3, gu), headPitch: 0.32 }) }; });
  // («Finché lei… non parla.»: il viso di Elena)
  sc(tFi, (t, k) => ({ set: 'C', id: 'finche', cam: v3([0.92, 0.86, -0.98], [0.97, 0.84, -1.02], io(k)), look: [1.45, 0.8, -1.2], fov: 30, alba: 1, porta: 1,
    tu: tu(t), elena: elena(t, 1, { headPitch: -0.22, gazeY: 0.45, headYaw: -0.15, fear: 1, browUp: 0.8, sad: 0.9, mouth: 0.08 }), riva: riva(t) }));
  // --- «Intanto scriva a sua madre.»: il taccuino cade per terra davanti a te, la penna rotola
  const tIn = r(8) - 0.2, tSp = w(8, 'le') - 0.2;
  sc(tIn, (t, k, s) => { const ca = E.inQuad(prog(t, s.t0 + 0.25, s.t0 + 0.62)), ro = E.outCubic(prog(t, s.t0 + 0.62, s.t0 + 1.4));
    return { set: 'C', id: 'taccuino', cam: v3([0.3, 0.42, 0.18], [0.33, 0.4, 0.14], io(k)), look: [0.8, 0.05, -0.35], fov: 38, alba: 1, porta: 1,
      taccuino: { pos: [0.8, lerp(1.0, 0.0, ca), -0.38], yaw: 0.2 + 0.5 * ca, pitch: 0.6 * (1 - ca) }, penna: { pos: [lerp(0.78, 0.66, ro), lerp(1.02, 0.0045, ca), lerp(-0.38, -0.22, ro)], yaw: 1.2 + 2.8 * ro, roll: 0 },
      tu: tu(t), elena: elena(t, 1), riva: riva(t) }; });
  // («Le spieghi… che la ragazza l'ha uccisa lei.»: tu, dall'alto, dal suo punto)
  sc(tSp, (t, k) => ({ set: 'C', id: 'spieghi', cam: v3([0.55, 1.62, -0.42], [0.62, 1.58, -0.38], io(k)), look: [1.45, 0.78, -0.1], fov: 36, alba: 1, porta: 1,
    ...FERMI,
    tu: tu(t, { headPitch: -0.3, gazeY: 0.4, headYaw: 0.15, ...PAURA, mouth: 0.1 }), elena: elena(t, 1), riva: null }));
  // --- «Se scrive male, sua madre…»: il tuo telefono in mano sua: la rubrica, «Mamma»
  const tTe = r(9) - 0.2, tTr = w(9, 'la') - 0.15;
  sc(tTe, (t, k) => ({ set: 'C', id: 'mamma', ui: 'mamma', sfoca: 0.6, cam: [1.1, 0.95, -0.45], look: [0.38, 1.4, -0.65], fov: 36, alba: 1, porta: 1, ...FERMI,
    tu: tu(t), elena: elena(t, 1), riva: riva(t) }));
  // («…la vado a trovare io.»: lui, la luce del telefono da sotto)
  sc(tTr, (t, k) => ({ set: 'C', id: 'trovare', cam: v3([1.38, 1.05, -0.5], [1.32, 1.07, -0.52], io(k)), look: [0.38, 1.7, -0.66], fov: 32, alba: 1, porta: 1, telefono: 1, ...FERMI,
    tu: tu(t), elena: elena(t, 1), riva: riva(t, { ...parla('isp', t, 0.45), smile: 0.1, headPitch: 0.22, armR: { a: [0.12, 0.06, 0.3], gomito: [1, -0.8, -0.1], dita: [-0.1, 0.9, -0.3], dorso: [0, 0.45, 1], mano: 'presa' } }), schermo: IMG.telMamma }));
  // --- in silenzio, poi «Da sopra, la bambina.»: i passi piccoli che corrono sul soffitto, la polvere
  const tBi = rf(9) + 0.3, tPa = w(10, 'papà') - 0.3;
  sc(tBi, (t, k) => ({ set: 'C', id: 'sopra', cam: v3([0.75, 1.0, -0.35], [0.74, 1.02, -0.38], io(k)), look: [-0.2, 2.3, 0.6], fov: 52, dondola: 1.3, polvere: 1, bagliore: 0.25, alba: 1, porta: 1, ...FERMI,
    tu: tu(t), elena: elena(t, 1), riva: riva(t) }));
  // --- «Papà! Chi c'è in cantina?»: lui alza gli occhi verso la scala; Elena anche (una speranza)
  sc(tPa, (t, k, s) => { const al = io(prog(t, s.t0 + 0.2, s.t0 + 0.9));
    return { set: 'C', id: 'papa', cam: v3([1.38, 0.95, -0.64], [1.34, 0.96, -0.64], io(k)), look: [0.38, 1.72, -0.66], fov: 36, alba: 1, porta: 1, dondola: 0.6, polvere: 0.4, ...FERMI,
      tu: tu(t, { headPitch: -0.2 }), elena: elena(t, 1, { headPitch: -0.3 * al, gazeY: 0.5 }), riva: riva(t, { headPitch: lerp(0.28, -0.42, al), headYaw: lerp(0, 0.85, al), gazeY: 0.3 * al, smile: 0 }) }; });
  // --- «Lui si porta il dito alle labbra.»: guarda in macchina (una volta sola), il dito sulle labbra, il sorriso dell'episodio 2
  const tDi = r(11) - 0.2, tNe = w(11, 'nessuno') - 0.25, tGu = rf(11) + 0.1;
  sc(tDi, (t, k, s) => { const gi = io(prog(t, s.t0, s.t0 + 0.6)), di = io(prog(t, s.t0 + 0.35, s.t0 + 1.15)), sr = io(prog(t, s.t0 + 0.4, s.t0 + 1.6));
    return { set: 'C', id: 'dito', cam: v3([1.62, 1.42, -0.62], [1.52, 1.45, -0.63], io(k)), look: [0.38, 1.58, -0.66], fov: 26, alba: 1, porta: 1, ...FERMI,
      tu: tu(t), elena: elena(t, 1), riva: riva(t, { headYaw: lerp(0.85, 0, gi), headPitch: lerp(-0.42, 0.12, gi), headRoll: 0.1 * sr, ...SORRISO(sr), blink: 0, armR: di > 0.01 ? { ...DITO, k: di } : undefined }) }; });
  // («Nessuno, amore. È il gatto.»: abbassa la mano, alza il viso verso la scala e risponde con la voce dolce del papà)
  sc(tNe, (t, k, s) => { const al = io(prog(t, s.t0, s.t0 + 0.5)), gi = io(prog(t, s.t0 + 0.05, s.t0 + 0.6));
    return { set: 'C', id: 'nessuno', cam: v3([1.5, 1.38, -0.55], [1.48, 1.4, -0.55], io(k)), look: [0.38, 1.56, -0.66], fov: 30, alba: 1, porta: 1, ...FERMI,
      tu: tu(t), elena: elena(t, 1), riva: riva(t, { headYaw: lerp(0, 0.8, gi), headPitch: lerp(0.12, -0.38, gi), smile: 0.55, open: 0.8, ...parla('isp', t), armR: al < 0.99 ? { ...DITO, k: 1 - al } : undefined }) }; });
  // (poi riabbassa gli occhi su di voi: il sorriso si spegne)
  sc(tGu, (t, k, s) => { const gi = io(prog(t, s.t0, s.t0 + 0.7));
    return { set: 'C', id: 'riguarda', cam: [1.48, 1.4, -0.55], look: [0.38, 1.56, -0.66], fov: 30, alba: 1, porta: 1, ...FERMI,
      tu: tu(t), elena: elena(t, 1), riva: riva(t, { headYaw: lerp(0.8, 0, gi), headPitch: lerp(-0.38, 0.2, gi), smile: lerp(0.55, 0.05, gi), open: 0.72 }) }; });
  // --- «Poi esce.»: risale la scala, di spalle; la porta si chiude, il chiavistello
  const tEs = r(12) - 0.2, tFin = w(12, 'va') - 0.3;
  sc(tEs, (t, k, s) => { const va = prog(t, s.t0 - 0.1, s.t1 + 0.4), ch = io(prog(t, s.t1 - 0.3, s.t1 + 0.2));
    const p = scende(lerp(0.92, 0.18, va)); return { set: 'C', id: 'esce', cam: v3([1.2, 1.05, 0.9], [1.15, 1.07, 0.92], io(k)), look: [-1.45, 1.45, 0.3], fov: 50, alba: 1, porta: 1 - ch, ...FERMI,
      tu: tu(t), elena: elena(t, 1), riva: { ...p, yaw: PI, breathe: sin(t * 1.6), open: 0.72, gambe: cammina(va, 14, 0.28), headPitch: 0.0 } }; });
  // --- «Va in commissariato… a fare il poliziotto.»: dalla finestrella a raso: le sue scarpe sulla ghiaia, poi la macchina che parte
  sc(tFin, (t, k, s) => { const pa = prog(t, s.t0 - 0.3, s.t0 + 2.4), ap = prog(t, s.t0 + 2.9, s.t1 + 0.2);
    return { set: 'C', id: 'finestra', cam: v3([0.65, 2.03, -1.74], [0.65, 2.04, -1.8], io(k)), look: [0.66, 1.93, -6], fov: 44, alba: 1, porta: 0, auto: 1.0 + 9 * E.inQuad(ap),
      riva: pa < 1 ? { pos: [lerp(-0.9, 1.55, pa), CANT.FUORI + 0.012, -2.78], yaw: PI / 2, breathe: 0, gambe: cammina(pa, 15, 0.3), open: 0.72 } : null, tu: tu(t), elena: elena(t, 1) }; });
  // --- «Il caffè ve lo porta… sua moglie.»: la porta si riapre; in cima alla scala lei, col vassoio, che scende piano
  const tMo = r(13) - 0.25, tSa = w(13, 'sa') - 0.2, tNo = w(13, 'e') - 0.15;
  sc(tMo, (t, k, s) => { const ap = io(prog(t, s.t0, s.t0 + 0.7)), en = entra(t, s.t0 + 0.7, 2.6, 0.82);
    const vm = en ? vassoioInMano(en.pos, en.yaw, 0.92, 0.3, 'sotto') : null;
    return { set: 'C', id: 'moglie', cam: v3([-1.22, 0.42, 2.3], [-1.24, 0.46, 2.2], io(k)), look: [-1.45, 2.9, -1.4], fov: 46, alba: 1, porta: ap, corridoio: 1, luceDietro: 1, vassoio: vm ? vm.v : null,
      moglie: en ? mog(t, { ...en, armL: vm.armL, armR: vm.armR, headPitch: 0.45 }) : null, tu: tu(t), elena: elena(t, 1) }; });
  // --- «Sa tutto.»: il suo viso, gli occhi bassi; le tazzine tremano
  sc(tSa, (t, k) => { const p = [-0.6, 0, 0.35], yw = PI / 2 + 0.35, vm = vassoioInMano([p[0] + 0.004 * M.noise1(t * 9, 2), 0, p[2]], yw, 0.92, 0.3, 'sotto');
    return { set: 'C', id: 'satutto', cam: v3([0.15, 1.55, 0.72], [0.12, 1.56, 0.68], io(k)), look: [-0.58, 1.5, 0.35], fov: 30, alba: 1, porta: 1, vassoio: vm.v,
      moglie: mog(t, { pos: p, yaw: yw, armL: vm.armL, armR: vm.armR }), tu: tu(t), elena: elena(t, 1), ...FERMI }; });
  // --- «E non vi guarda nemmeno… in faccia.»: si china, posa il vassoio per terra davanti a voi, senza alzare gli occhi; poi se ne va
  sc(tNo, (t, k, s) => { const ch = io(prog(t, s.t0 + 0.1, s.t0 + 1.4)) * (1 - io(prog(t, s.t0 + 2.6, s.t0 + 3.5))), mol = t >= s.t0 + 1.65 ? 1 : 0, va = io(prog(t, s.t0 + 3.3, s.t1 + 0.3));
    const P = [0.55, 0, -0.62], yw = PI / 2, vy = lerp(0.92, 0.0, ch), vm = vassoioInMano(P, yw, Math.max(0.065, vy + 0.0), lerp(0.3, 0.38, ch)), giu = { pos: [P[0] + 0.38, 0, P[2]], yaw: yw };
    // (quando lo lascia, il vassoio cade davvero gli ultimi 6 cm: prima spariva di colpo da 6,5 cm al pavimento in un fotogramma)
    const dt = t - (s.t0 + 1.65), cad = dt >= 0 ? { pos: [giu.pos[0], Math.max(0, 0.065 - 4.9 * dt * dt), giu.pos[2]], yaw: yw } : null;
    // (29/11, l'utente: «migliora le mani della signora»: lasciato il vassoio, le braccia tornano giù lungo i fianchi in 0,7 s, prima di rialzarsi)
    const lascia = vassoioInMano(P, yw, 0.065, 0.38), rel = io(prog(t, s.t0 + 1.7, s.t0 + 2.4));
    return { set: 'C', id: 'posa', cam: v3([1.55, 0.95, 0.75], [1.5, 0.95, 0.68], io(k)), look: [0.6, 0.6, -0.6], fov: 44, alba: 1, porta: 1, vassoio: cad || vm.v,
      moglie: mog(t, { pos: [P[0] - 0.6 * va, 0, P[2] + 0.9 * va], yaw: lerp(yw, -0.6, va), sit: ch, sedile: 0.24, lean: 0.55 * ch, gambe: { aL: 0.2 * ch, gL: 0.75 * ch, aR: 0.2 * ch, gR: 0.75 * ch, ...(va > 0 ? cammina(va, 9, 0.25) : {}) }, headPitch: 0.45, gazeY: -0.7,
        armL: mol < 0.5 ? vm.armL : { da: lascia.armL, k: rel }, armR: mol < 0.5 ? vm.armR : { da: lascia.armR, k: rel } }),
      tu: tu(t, { headYaw: 0.1, headPitch: 0.15 }), elena: elena(t, 1, { headPitch: 0.15 }), ...FERMI }; });
  // --- «Elena ti dice all'orecchio… dove sono le prove.»: scivola lungo il tubo (l'anello che striscia), le labbra al tuo orecchio
  const tOr = r(14) - 0.2, tAd = w(14, 'adesso') - 0.2;
  const VAS = { pos: [0.93, 0, -0.62], yaw: PI / 2 }, SIDE = -0.22;
  sc(tOr, (t, k, s) => { const sc_ = io(prog(t, s.t0, s.t0 + 1.3)), sus = (0.5 + 0.5 * sin(t * 17)) * prog(t, s.t0 + 1.3, s.t0 + 1.5);
    return { set: 'C', id: 'orecchio', cam: v3([0.88, 0.94, 0.7], [0.93, 0.93, 0.64], io(k)), look: [1.42, 0.82, -0.34], fov: 34, alba: 1, porta: 1, vassoio: VAS, anelloE: lerp(-1.5, -0.82, sc_),
      tu: tu(t, { headYaw: -0.2, gazeX: -0.6, fear: 0.6, open: lerp(1, 1.2, prog(t, s.t0 + 1.6, s.t0 + 2.6)), browUp: 0.7 }),
      elena: elena(t, 1, { pos: [lerp(1.5, 1.42, sc_), 0, lerp(-1.2, -0.5, sc_)], lean: 0.12, side: SIDE * sc_, headYaw: 0.95 * sc_, headPitch: 0.05, gazeX: 0.3, mouth: 0.05 * sus, round: 0.3 * sus, armL: { ...MAN_E, mondo: [1.69, 0.45, lerp(-1.5, -0.82, sc_)] } }),
      ...FERMI }; });
  // --- «Adesso lo sai anche tu.»: la camera si avvicina al tuo viso; poi scende sul taccuino e sulla penna
  sc(tAd, (t, k, s) => { const sc_ = prog(t, s.t0 + 1.9, s.t1);
    return { set: 'C', id: 'adesso', cam: v3([0.86, 0.88, -0.08], [1.0, 0.9, -0.1], io(prog(k, 0, 0.55))), look: v3([1.45, 0.86, -0.1], [0.8, 0.02, -0.36], io(sc_)), fov: lerp(30, 40, io(sc_)), alba: 1, porta: 1, vassoio: VAS, anelloE: -0.82,
      tu: tu(t, { headYaw: 0.05, gazeX: 0, gazeY: -0.2, ...PAURA, mouth: 0.06 }), elena: elena(t, 1, { pos: [1.42, 0, -0.5], lean: 0.12, side: SIDE, headYaw: 0.75, armL: { ...MAN_E, mondo: [1.69, 0.45, -0.82] } }),
      ...FERMI }; });
  // --- cosa fai?
  const tCarte = r(15) - 0.2;
  sc(tCarte, (t) => ({ set: 'C', id: 'carte', carte: 1, sfoca: 1, cam: [1.0, 0.9, -0.1], look: [0.8, 0.02, -0.36], fov: 40, alba: 1, porta: 1, vassoio: VAS, anelloE: -0.82,
    tu: tu(t), elena: elena(t, 1, { pos: [1.42, 0, -0.5], lean: 0.12, side: SIDE, headYaw: 0.75, armL: { ...MAN_E, mondo: [1.69, 0.45, -0.82] } }), ...FERMI }));
  S.sort((a, b) => a.t0 - b.t0); S.forEach((s, i) => { s.t1 = i + 1 < S.length ? S[i + 1].t0 : END; });
  return S;
}

function shot(t) { let s = SEQ[0]; for (const x of SEQ) if (t >= x.t0) s = x; return s.f(t, clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0)), s); }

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
// la scheda del contatto sul tuo telefono (in mano a lui): «Mamma», la foto, il numero, l'indirizzo di casa
function schedaMamma(c, w, h, k = 1) {
  c.save(); c.scale(w / 600, h / 1180);
  const g = c.createLinearGradient(0, 0, 0, 1180); g.addColorStop(0, '#1C2230'); g.addColorStop(1, '#0B0E14'); c.fillStyle = g; c.fillRect(0, 0, 600, 1180);
  c.fillStyle = '#E8EDF5'; c.font = font(32, 700, 'Display'); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('07:12', 40, 52); c.textAlign = 'right'; c.fillText('34%', 560, 52);
  c.textAlign = 'left'; c.fillStyle = '#5AA2FF'; c.font = font(30, 600, 'UI'); c.fillText('‹ Contatti', 30, 130);
  // la foto: un ritratto disegnato (sfondo caldo, capelli grigi raccolti, il sorriso)
  c.save(); c.beginPath(); c.arc(300, 330, 150, 0, 7); c.clip(); const fg = c.createLinearGradient(0, 180, 0, 480); fg.addColorStop(0, '#E9C9A0'); fg.addColorStop(1, '#B88A62'); c.fillStyle = fg; c.fillRect(150, 180, 300, 300);
  c.fillStyle = '#6A5A50'; c.beginPath(); c.ellipse(300, 470, 130, 80, 0, 0, 7); c.fill(); c.fillStyle = '#E2B596'; c.beginPath(); c.ellipse(300, 320, 62, 78, 0, 0, 7); c.fill();
  c.fillStyle = '#9C9389'; c.beginPath(); c.ellipse(300, 268, 70, 46, 0, Math.PI, 2 * Math.PI); c.fill(); c.beginPath(); c.arc(300, 232, 26, 0, 7); c.fill();
  c.fillStyle = '#3A2A22'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(300 + s * 24, 318, 6, 4, 0, 0, 7); c.fill(); } c.strokeStyle = '#8A4A40'; c.lineWidth = 5; c.beginPath(); c.arc(300, 342, 20, 0.2, Math.PI - 0.2); c.stroke(); c.restore();
  c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; c.font = font(64, 800, 'Display'); c.fillText('Mamma', 300, 560);
  c.fillStyle = '#FF5A6E'; c.beginPath(); const hx = 300, hy = 618; c.moveTo(hx, hy + 18); c.bezierCurveTo(hx - 40, hy - 8, hx - 16, hy - 34, hx, hy - 12); c.bezierCurveTo(hx + 16, hy - 34, hx + 40, hy - 8, hx, hy + 18); c.fill();
  const riga = (y, et, val) => { c.fillStyle = 'rgba(255,255,255,0.08)'; M.rrect(c, 40, y, 520, 120, 24); c.fill(); c.textAlign = 'left'; c.fillStyle = '#9AA6B8'; c.font = font(26, 600, 'UI'); c.fillText(et, 70, y + 38); c.fillStyle = '#E8EDF5'; c.font = font(34, 700, 'Display'); c.fillText(val, 70, y + 84); };
  riga(690, 'cellulare', '+39 3•• ••• 41 07'); riga(830, 'casa', 'Via dei Gelsi 14'); riga(970, 'ultima chiamata', 'ieri, 21:40');
  c.restore();
}
function telefonoMamma(ctx, t, s) {
  const k = E.outCubic(prog(t, s.t0, s.t0 + 0.4)), pw = 600, ph = 1180, x = (W - pw) / 2, y = 440 + (1 - k) * 220;
  ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.3);
  ctx.shadowColor = 'rgba(170,200,255,0.4)'; ctx.shadowBlur = 90; M.rrect(ctx, x, y, pw, ph, 64); ctx.fillStyle = '#0B0C0F'; ctx.fill(); ctx.shadowBlur = 0;
  ctx.save(); M.rrect(ctx, x + 16, y + 16, pw - 32, ph - 32, 50); ctx.clip(); ctx.translate(x + 16, y + 16); schedaMamma(ctx, pw - 32, ph - 32); ctx.restore();
  // il pollice di lui sul bordo dello schermo
  ctx.fillStyle = '#C9946E'; ctx.beginPath(); ctx.ellipse(x + pw - 30, y + 820, 60, 130, -0.25, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,230,215,0.35)'; ctx.beginPath(); ctx.ellipse(x + pw - 44, y + 740, 30, 24, -0.25, 0, 7); ctx.fill();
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
  carta(ctx, t, 420, 'A', '#F2B63C', ['LE PROVE', 'NELLA LETTERA'], IMG.cartaA, a, ent(0), Math.max(b, c), H3);
  carta(ctx, t, 782, 'B', '#5CB8FF', ['AIUTO', 'ALLA MOGLIE'], IMG.cartaB, b, ent(0.18), Math.max(a, c), H3);
  carta(ctx, t, 1144, 'C', '#C77DFF', ['A VOSTRA', 'SCELTA'], IMG.cartaC, c, ent(0.36), Math.max(a, b), H3);
  if (fin > 0) { ctx.save(); ctx.globalAlpha = fin; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(60, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.fillStyle = '#fff'; ctx.fillText('Scrivi A, B o C nei commenti', W / 2, 1556); ctx.restore(); }
}
// «Avete scelto la A.»: la carta A dell'episodio 3, da sola, con il segno di chi ha vinto
function scelta(ctx, t) {
  const k = E.outCubic(prog(t, 0.05, 0.5)) * (1 - prog(t, rf(1) + 0.25, rf(1) + 0.5)), seg = E.outBack ? E.outBack(prog(t, 0.55, 0.95)) : E.outCubic(prog(t, 0.55, 0.95));
  carta(ctx, t, 720, 'A', '#F2B63C', ['VAI', 'DA SOLO'], IMG.sceltaA, 1, k, 0);
  if (k > 0.01) { ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(64, 800, 'Display'); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineJoin = 'round';
    ctx.strokeText('AVETE SCELTO', W / 2, 640); ctx.fillStyle = '#fff'; ctx.fillText('AVETE SCELTO', W / 2, 640);
    if (seg > 0) { ctx.translate(840, 800); ctx.scale(seg, seg); ctx.fillStyle = '#30D158'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.fill(); ctx.strokeStyle = '#06210D'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-28, 2); ctx.lineTo(-8, 24); ctx.lineTo(30, -20); ctx.stroke(); }
    ctx.restore(); }
}
// un fotogramma di un set in una tela piccola (per le carte)
function scatto(set, o, wd = 540, luce = 1, hg = 0) { const cv = document.createElement('canvas'); cv.width = wd; cv.height = hg || Math.round(wd * H / W); const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  if (hg) set.camera.aspect = wd / hg; c.scale(wd / W, cv.height / H); if (luce !== 1) c.filter = `brightness(${luce})`; G.renderSet(c, set, 0, 0, o);
  if (hg) { set.camera.aspect = W / H; set.camera.updateProjectionMatrix(); } return cv; }

M.film({
  fonts: [font(74, 800, 'Display'), font(74, 500, 'UI')],
  samples: 1,
  async init() {
    RIGHE = await fetch('assets/parole.json').then((x) => x.json()); WORDS = RIGHE.flat();
    try { BOCCA = await fetch('assets/bocca.json').then((x) => (x.ok ? x.json() : [])); } catch { BOCCA = []; }
    CHUNKS = chunks(WORDS); T0 = Number(M.CFG.inizio_fotogramma || 0) / 30; END = Number(M.CFG.duration || 128) + T0;
    await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    SN = ponteSet({ ep4: true }); SC = cantinaSet();
    // lo schermo del tuo telefono in mano a lui (la scheda «Mamma»), per la luce sulla sua faccia
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 544; schedaMamma(cv.getContext('2d'), 256, 544); IMG.telMamma = cv; }
    SEQ = sequenza(); window.TEMPI = SEQ.map((s) => [Math.round(s.t0 * 100) / 100, s.f(s.t0 + 0.01, 0, s).id]);
    // le immagini fisse: la carta votata nell'episodio 3 (la A, lui sotto il ponte col telefono della signora Ada) e le tre carte nuove
    const ORECCHIO = { a: [0.12, 0.452, 0.082], gomito: [0.8, -1, -0.1], dita: [-0.1, 0.87, -0.48], dorso: [1, 0, -0.15], mano: 'orecchio' };
    IMG.sceltaA = scatto(SN, { cam: [-2.9, 1.5, 2.6], look: [0.1, 1.25, 0.9], fov: 34, ambiente: 0.42, riva: { pos: [-0.2, 0, 1.38], yaw: -1.2, open: 0.72, smile: 0.12, armR: ORECCHIO } }, 860, 1.35, 480);
    const fermi = { ...FERMI, alba: 1, porta: 1 };
    IMG.cartaA = scatto(SC, { ...fermi, cam: [0.55, 0.62, -0.05], look: [0.8, 0.0, -0.38], fov: 34, tu: tu(0), elena: elena(0, 1) }, 860, 1.25, 480);
    const vm = vassoioInMano([-1.47, 0.6, 0.85], 0);
    const vb = vassoioInMano([-0.6, 0, 0.35], PI / 2 + 0.35);
    IMG.cartaB = scatto(SC, { ...fermi, cam: [0.3, 1.5, 0.9], look: [-0.55, 1.32, 0.38], fov: 34, vassoio: vb.v, moglie: mog(0, { pos: [-0.6, 0, 0.35], yaw: PI / 2 + 0.35, armL: vb.armL, armR: vb.armR }), tu: tu(0), elena: elena(0, 1) }, 860, 1.35, 480);
    IMG.cartaC = scatto(SC, { ...fermi, cam: [-1.2, 1.9, 2.3], look: [0.6, 0.6, -1.2], fov: 50, tu: tu(0), elena: elena(0, 1) }, 860, 1.35, 480);
  },
  draw(ctx, u, t) {
    t += T0; { const k = t * 30; if (Math.abs(k - Math.round(k)) < 1e-6) t = Math.round(k) / 30; } u = M.U(t);
    const o = shot(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const set = { N: SN, C: SC }[o.set] || SC;
    if (M.CFG.viste) {                                                          // controllo delle pose: la stessa scena da più lati, in chiaro
      M.CFG.viste.forEach((v, i) => { const c0 = v.centro || o.look, oo = { ...o, look: c0, cam: [c0[0] + v.dir[0] * v.dist, Math.max(0.25, c0[1] + v.dir[1] * v.dist), c0[2] + v.dir[2] * v.dist], fov: v.fov || 30, ambiente: 0.8, fronte: 0.45, roll: 0 };
        ctx.save(); ctx.translate((i % 2) * W / 2, Math.floor(i / 2) * H / 2); ctx.beginPath(); ctx.rect(0, 0, W / 2, H / 2); ctx.clip(); ctx.scale(0.5, 0.5); G.renderSet(ctx, set, t, u, oo); ctx.restore(); });
      ctx.fillStyle = '#ff0'; ctx.font = '700 26px Display'; ctx.fillText(`${o.id}  t=${(t - T0).toFixed(2)}`, 14, 34); return; }
    if (!o.nero) G.renderSet(ctx, set, t, u, o);
    if (o.set === 'N' && (o.id === 'arrivi' || o.id === 'dietro')) pioggia(ctx, t, 0.3);
    // il lampo della scarica: tutto bianco-azzurro per due fotogrammi, poi il nero
    if (o.id === 'taser' && o.lampo) { const f = clamp(1 - (t - (SEQ.find((s) => s.f(s.t0 + 0.01, 0, s).id === 'taser').t0 + 0.32)) / 0.25); ctx.fillStyle = `rgba(200,225,255,${0.85 * f})`; ctx.fillRect(0, 0, W, H); }
    if (o.sfoca) { ctx.fillStyle = `rgba(4,6,10,${0.72 * o.sfoca})`; ctx.fillRect(0, 0, W, H); }
    if (o.ui === 'mamma') telefonoMamma(ctx, t, SEQ.find((s) => t >= s.t0 && t < s.t1));
    if (o.scelta) scelta(ctx, t);
    if (o.carte) carte(ctx, t);
    // dopo il nero: la tua faccia torna piano dal buio mentre apri gli occhi
    if (o.id === 'sveglia') { const s0 = SEQ.find((x) => t >= x.t0 && t < x.t1), a = 1 - E.inOutSine(prog(t, s0.t0, s0.t0 + 0.8)); if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); } }
    subtitles(ctx, t);
    const a = Math.max(1 - prog(t, 0, 0.3), prog(t, END - 0.7, END));
    if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
  },
  post(ctx, u, t) { const o = shot(t + T0); if (o.carte || o.scelta || o.ui || o.nero) return; const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); },
});
