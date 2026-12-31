// Il corpo che cade: quindici pezzi rigidi uniti da giunture con limiti veri (gomiti e ginocchia piegano da una parte sola, collo e schiena poco).
// Le posizioni si correggono a piccoli passi (1/480 s) e le velocita' vengono da quanto ci si e' spostati: non esplode mai.
// I muscoli cedono in un tempo che dipende da dove arriva il colpo: alla testa si spegne tutto subito, al busto le gambe reggono ancora un attimo.
import { asse, mezzo, prodotto, prodottoInv, ruota, ruotaInv, vettore } from './scheletro.js';

// RIENTRO: con che calma (m/s, rad/s) si esce da una compenetrazione o da un limite gia' passato: di colpo, il corpo schizzerebbe via
const G = 9.81, PASSO = 1 / 480, RIENTRO = .4, RIENTRO_A = 1.5;
const A = Math.PI / 180, TORSO = 9, CHI = .30; // TORSO: quante sfere hanno bacino, busto e testa (le prime della lista); CHI: metri dagli occhi del giocatore in cui un corpo che cade non entra

// pezzo: osso guida, massa in kg, baricentro e mezze misure per l'inerzia (lungo l'osso, davanti, di lato), attrito, sfere che toccano le cose [lungo l'osso, davanti, di lato, raggio]
const TRONCO = [
  { n: 'bacino', osso: 'Spine', porta: ['Pelvis', 'Spine'], kg: 19, c: [-.08, 0, 0], m: [.13, .11, .17], mu: .6, sfere: [[-.15, -.015, .085, .115], [-.15, -.015, -.085, .115], [.03, .005, 0, .125]] },
  { n: 'busto', osso: 'Spine2', porta: ['Spine2', 'L Clavicle', 'R Clavicle'], kg: 23, c: [.02, 0, 0], m: [.19, .12, .19], mu: .6, sfere: [[.09, -.005, .095, .115], [.09, -.005, -.095, .115], [-.09, .015, .06, .115], [-.09, .015, -.06, .115]] },
  { n: 'testa', osso: 'Head', porta: ['Head', 'MJaw'], kg: 5, c: [.09, .005, 0], m: [.11, .11, .09], mu: .5, sfere: [[.122, -.018, 0, .097], [.05, .045, 0, .071]] },
];
const LATO = [
  { n: 'braccio', osso: 'UpperArm', kg: 2.3, c: [.13, 0, -.012], m: [.15, .05, .05], mu: .55, sfere: [[.03, -.005, -.02, .06], [.28, 0, -.014, .047]] },
  { n: 'avambraccio', osso: 'Forearm', kg: 1.6, c: [.12, 0, -.01], m: [.14, .04, .04], mu: .55, sfere: [[.12, 0, -.012, .045], [.25, 0, -.006, .033]] },
  { n: 'mano', osso: 'Hand', dita: true, kg: .6, c: [.07, .01, 0], m: [.09, .025, .045], mu: .6, sfere: [[.06, .012, -.006, .028], [.145, .022, 0, .02]] },
  { n: 'coscia', osso: 'Thigh', kg: 9, c: [.18, 0, 0], m: [.21, .08, .08], mu: .55, sfere: [[.12, -.01, 0, .088], [.27, -.003, 0, .07], [.39, .008, 0, .057]] },
  { n: 'polpaccio', osso: 'Calf', kg: 3.6, c: [.16, -.01, 0], m: [.2, .055, .055], mu: .55, sfere: [[.12, -.022, 0, .058], [.34, -.008, 0, .044]] },
  { n: 'piede', osso: 'Foot', porta: ['Toe0'], kg: 1.2, c: [.05, .05, 0], m: [.045, .13, .045], mu: .9, sfere: [[.056, -.04, 0, .045], [.08, .13, .028, .025], [.08, .13, -.028, .025], [.078, .195, 0, .021]] },
];
// giuntura: pezzo che regge, pezzo retto, posa di mezzo, limiti [di lato] [avanti] [torsione] in gradi attorno a quella posa (di lato: verso l'esterno), forza dei muscoli (N·m/rad), freno, durezza del limite (N·m/rad: legamenti, non cerniere d'acciaio); `molle`: il ginocchio di un morto tende a stendersi (N·m/rad)
const GIUNTURE = [
  { a: 'bacino', b: 'busto', y: [-24, 24], z: [-24, 52], t: [-28, 28], tondo: true, k: 420, c: 7, l: 5000 },
  { a: 'busto', b: 'testa', y: [-36, 36], z: [-48, 46], t: [-62, 62], tondo: true, k: 60, c: 9, l: 700 },
];
const GIUNTURE_LATO = [
  { a: 'busto', b: 'braccio', verso: [.62, -.62, .48], y: [-60, 105], z: [-95, 52], t: [-75, 75], tondo: true, k: 45, c: 3, l: 350 },
  { a: 'braccio', b: 'avambraccio', piega: -72, y: [-4, 4], z: [-72, 69], t: [-75, 75], k: 25, c: 3, l: 8000 },
  { a: 'avambraccio', b: 'mano', y: [-22, 22], z: [-58, 68], t: [-14, 14], k: 5, c: 6, l: 1200 },
  { a: 'bacino', b: 'coscia', verso: [.10, -.80, .58], y: [-24, 42], z: [-52, 72], t: [-38, 38], tondo: true, k: 420, c: 4, l: 3000 },
  { a: 'coscia', b: 'polpaccio', piega: -70, y: [-2, 2], z: [-72, 68], t: [-6, 6], k: 380, c: 4, l: 44000, molle: 11 },
  { a: 'polpaccio', b: 'piede', y: [-12, 12], z: [-46, 20], t: [-16, 16], k: 150, c: 6, l: 14000 },
];
// coppie di sfere che non si attraversano: [pezzo, sfera, pezzo, sfera]
const URTI = [
  ...['', ' dx'].flatMap(l => [['braccio' + l, 1], ['avambraccio' + l, 1], ['mano' + l, 1]].flatMap(p => [['busto', 0], ['busto', 1], ['busto', 2], ['busto', 3], ['bacino', 0], ['bacino', 1], ['bacino', 2], ['coscia', 0], ['coscia dx', 0]].map(q => [...p, ...q]))),
  ...[['coscia', 2, 'coscia dx', 2], ['polpaccio', 0, 'polpaccio dx', 0], ['polpaccio', 1, 'polpaccio dx', 1], ['coscia', 2, 'polpaccio dx', 0], ['polpaccio', 0, 'coscia dx', 2], ['piede', 0, 'piede dx', 0], ['polpaccio', 1, 'piede dx', 0], ['piede', 0, 'polpaccio dx', 1]],
];
// come si spegne: durata dei muscoli per schiena, collo, braccia, gambe (s) · spinta sul pezzo colpito e sul resto del corpo (m/s per unita' di forza)
export const MORTI = {
  testa: { schiena: .07, collo: .03, braccia: .06, gambe: .09, colpo: 1.5, corpo: .16 },
  busto: { schiena: .20, collo: .16, braccia: .22, gambe: .26, colpo: .62, corpo: .22 },
  gamba: { schiena: .34, collo: .30, braccia: .34, gambe: .30, colpo: 1.1, corpo: .10 },
  pompa: { schiena: .14, collo: .10, braccia: .12, gambe: .12, colpo: .25, corpo: .17 },
};

const FISSI = /testa|mano|piede/; // pezzi con le sfere messe a mano
const STESO = new Float64Array(4); asse(STESO, 0, 0, 0, 1, 35 * A);
const S = new Float64Array(34), Q1 = new Float64Array(4), Q2 = new Float64Array(4), Q3 = new Float64Array(4), V1 = new Float64Array(3), V2 = new Float64Array(3), V4 = new Float64Array(4);
const stringi = (v, a, b) => v < a ? a : v > b ? b : v;
function gira(O, o, Q, q, V, v) { // O = Q · V
  const x = V[v], y = V[v + 1], z = V[v + 2], qx = Q[q], qy = Q[q + 1], qz = Q[q + 2], qw = Q[q + 3], ux = 2 * (qy * z - qz * y), uy = 2 * (qz * x - qx * z), uz = 2 * (qx * y - qy * x); O[o] = x + qw * ux + qy * uz - qz * uy; O[o + 1] = y + qw * uy + qz * ux - qx * uz; O[o + 2] = z + qw * uz + qx * uy - qy * ux;
}
function giro(O, o, Q, P, c) { // il piccolo giro (vettore) che porta P in Q
  const ax = Q[c], ay = Q[c + 1], az = Q[c + 2], aw = Q[c + 3], bx = -P[c], by = -P[c + 1], bz = -P[c + 2], bw = P[c + 3], s = aw * bw - ax * bx - ay * by - az * bz < 0 ? -2 : 2; O[o] = (aw * bx + ax * bw + ay * bz - az * by) * s; O[o + 1] = (aw * by - ax * bz + ay * bw + az * bx) * s; O[o + 2] = (aw * bz + ax * by - ay * bx + az * bw) * s;
}

// Le sfere di contatto prendono la grossezza dalla maglia vera (`triangoli` del pezzo, nel riferimento dell'osso): un camice largo non affonda e una maglietta non galleggia.
function misura([x, y, z, r], triangoli, tronco) {
  const Y = [], Z = [], q = (a, k) => a[Math.round(k * (a.length - 1))]; for (let i = 0; i < triangoli.length; i += 9) if (Math.abs(triangoli[i] - x) < Math.min(r, .06)) { Y.push(triangoli[i + 1]); Z.push(triangoli[i + 2]); } if (Y.length < 8) return [x, y, z, r];
  if (tronco) { const a = Y.sort((a, b) => a - b), dietro = q(a, .06), davanti = q(a, .94), R = stringi((davanti - dietro) / 2, r * .8, r * 1.35), l = q(Z.map(Math.abs).sort((a, b) => a - b), .9); return [x, stringi((davanti + dietro) / 2, y - .03, y + .03), z && Math.sign(z) * Math.max(.03, l - R), R]; }
  const my = q([...Y].sort((a, b) => a - b), .5), mz = q([...Z].sort((a, b) => a - b), .5), R = Y.map((v, i) => Math.hypot(v - my, Z[i] - mz)).sort((a, b) => a - b); return [x, stringi(my, y - .02, y + .02), stringi(mz, z - .02, z + .02), stringi(q(R, .7), r * .75, r * 1.35)];
}

const fianchi = ([x, ...v], sagome) => { const d = -.12, [a, ...b] = misura([x - d, ...v], sagome.find(s => s.osso === 'Bip01 Pelvis').triangoli, true); return [a + d, ...b]; }; // il bacino e' 12 cm sotto l'osso guida

// Quello che non cambia da un corpo all'altro della stessa sigla. `sagome`: i pezzi di Bersagli, per misurare quanto e' grosso.
export class Fisico {
  constructor(sch, sagome = []) {
    this.sch = sch; const I = n => sch.indice['Bip01 ' + n], pezzi = this.pezzi = [...TRONCO.map(p => ({ ...p, segno: 1 }))];
    for (const [l, s, segno] of [['L', '', 1], ['R', ' dx', -1]]) for (const p of LATO) {
      const dita = p.dita ? [0, 1, 2, 3, 4].flatMap(k => [`${l} Finger${k}`, `${l} Finger${k}1`]) : [];
      pezzi.push({ ...p, n: p.n + s, osso: `${l} ${p.osso}`, porta: [`${l} ${p.osso}`, ...(p.porta ?? []).map(o => `${l} ${o}`), ...dita], segno });
    }
    const N = this.N = pezzi.length, num = Object.fromEntries(pezzi.map((p, i) => [p.n, i])); this.num = num;
    this.guida = Int16Array.from(pezzi, p => I(p.osso)); this.im = Float64Array.from(pezzi, p => 1 / p.kg); this.centro = Float64Array.from(pezzi.flatMap(p => [p.c[0], p.c[1], p.c[2] * p.segno]));
    this.ii = Float64Array.from(pezzi.flatMap(({ kg, m: [x, y, z] }) => { const i = [y * y + z * z, x * x + z * z, x * x + y * y], M = Math.max(...i); return i.map(v => 3 / (kg * Math.max(v, M * .16))); }));
    this.di = new Int16Array(sch.n).fill(-1); pezzi.forEach((p, i) => p.porta.forEach(o => { this.di[I(o)] = i; }));
    // ossa a meta' tra due pezzi: piegano per meta', cosi' schiena e collo fanno una curva
    this.mezze = [[I('Spine1'), num.bacino, num.busto, I('Spine2')], [I('Neck'), num.busto, num.testa, I('Head')]];
    const S = pezzi.flatMap((p, i) => p.sfere.map(([x, y, z, r]) => { const m = sagome.find(s => s.osso === `Bip01 ${p.osso}`), v = [x, y, z * p.segno, r]; return [...(!m || FISSI.test(p.n) ? v : x < -.1 ? fianchi(v, sagome) : misura(v, m.triangoli, i < 2)), i, p.mu]; })); this.nS = S.length; this.sr = Float64Array.from(S, s => s[3]); this.sp = Int16Array.from(S, s => s[4]); this.smu = Float64Array.from(S, s => s[5]);
    this.sl = Float64Array.from(S.flatMap(s => [0, 1, 2].map(k => s[k] - this.centro[s[4] * 3 + k])));
    const prima = pezzi.map((p, i) => S.findIndex(s => s[4] === i)); this.urti = Int16Array.from(URTI.flatMap(([p, i, q, j]) => [prima[num[p]] + i, prima[num[q]] + j])); this.prima = prima;
    // giunture
    const J = [...GIUNTURE.map(g => ({ ...g, segno: 1 })), ...[['', 1], [' dx', -1]].flatMap(([s, segno]) => GIUNTURE_LATO.map(g => ({ ...g, a: g.a === 'busto' || g.a === 'bacino' ? g.a : g.a + s, b: g.b + s, segno })))];
    this.nJ = J.length; this.ja = Int16Array.from(J, g => num[g.a]); this.jb = Int16Array.from(J, g => num[g.b]); this.tondo = J.map(g => !!g.tondo); this.k0 = Float64Array.from(J, g => g.k); this.freno = Float64Array.from(J, g => g.c); this.cede = Float64Array.from(J, g => 1 / g.l); this.molle = Float64Array.from(J, g => g.molle ?? 0);
    this.lim = Float64Array.from(J.flatMap(g => { const [y0, y1] = g.segno > 0 ? g.y : [-g.y[1], -g.y[0]], [t0, t1] = g.segno > 0 ? g.t : [-g.t[1], -g.t[0]]; return [y0, y1, ...g.z, t0, t1].map(v => v * A); }));
    this.da = Int16Array.from(S, (s, i) => { const b = s[4], g = J.find(g => num[g.b] === b); return i > prima[b] ? i - 1 : !g ? -1 : num[g.a] > 1 ? prima[num[g.a] + 1] - 1 : g.b === 'busto' ? prima[1] - 1 : prima[num[g.a]] + (g.segno < 0 ? 1 : 0); }); // la sfera che viene prima, andando dal bacino verso mani e piedi
    this.muscolo = J.map(g => g.b.startsWith('testa') ? 'collo' : g.b.startsWith('busto') ? 'schiena' : /braccio|mano/.test(g.b) ? 'braccia' : 'gambe');
    this.f = new Float64Array(this.nJ * 4); const W0 = sch.W0, q = new Float64Array(4), m = new Float64Array(4), x = new Float64Array(3);
    J.forEach((g, j) => { // posa di mezzo della giuntura, vista dal pezzo che regge
      const a = this.guida[this.ja[j]] * 4, b = this.guida[this.jb[j]] * 4;
      if (g.verso) { // dal riposo, la rotazione piu' corta che porta l'osso nella direzione voluta
        const v = [g.verso[0] * g.segno, g.verso[1], g.verso[2]], l = Math.hypot(...v); ruota(x, 0, W0, b, 1, 0, 0); const d = v.map(c => c / l), c = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]], h = 1 + x[0] * d[0] + x[1] * d[1] + x[2] * d[2], n = Math.hypot(...c, h);
        for (let k = 0; k < 3; k++) q[k] = c[k] / n; q[3] = h / n; prodotto(m, 0, q, 0, W0, b); prodottoInv(this.f, j * 4, W0, a, m, 0);
      } else { prodottoInv(m, 0, W0, a, W0, b); asse(q, 0, 0, 0, 1, (g.piega ?? 0) * A); prodotto(this.f, j * 4, m, 0, q, 0); }
    });
    // dita e mandibola di chi non c'e' piu': mezze chiuse, bocca aperta
    this.molli = []; for (const l of ['L', 'R']) for (let k = 0; k < 5; k++) for (const [d, g] of k ? [['', 24 + k * 4], ['1', 34 + k * 3]] : [['', 8], ['1', 16]]) this.molli.push([I(`${l} Finger${k}${d}`), g * A]); this.molli.push([I('MJaw'), 13 * A]);
  }
}

// Si calcola tutto a grandezza naturale del corpo, con l'origine ai suoi piedi: nel mondo un punto sta in (ox + x·scala, y·scala, oz + z·scala).
export class Caduta {
  constructor(fisico) {
    const { N, nS, nJ, sch } = this.F = fisico, f = n => new Float64Array(n);
    this.x = f(N * 3); this.q = f(N * 4); this.v = f(N * 3); this.w = f(N * 3); this.px = f(N * 3); this.pq = f(N * 4); this.J = f(N * 6);
    this.la = f(nJ * 3); this.lb = f(nJ * 3); this.k = f(nJ); this.tau = f(nJ); this.posa0 = f(nJ * 4); this.largo = f(nJ * 3);
    this.giu = f(nS); this.piano = f(nS * 8); this.fino = f(nS * 2); this.haPiano = new Uint8Array(nS * 2); this.muro = f(nS * 4); this.dietro = new Int8Array(nS); this.fondo = f(nS); this.tocchi = new Int16Array(nS * 3); this.nT = 0; this.cs = f(nS * 3); this.vicini = new Int16Array(fisico.urti.length); this.dmin = f(fisico.urti.length / 2);
    this.relW = new Float32Array(sch.n * 4); this.relP = new Float32Array(sch.n * 3); this.dopoW = new Float32Array(sch.n * 4);
    this.ox = 0; this.oz = 0; this.libero = [0, 0]; this.scala = 1; this.collisione = null; this.dorme = false; this.spinto = false; this.retto = null; this.energia = 0; this.eta = 0; this.quieto = 0; this.lento = 1; this.x0 = f(N * 3); this.q0 = f(N * 4);
  }

  // Parte dalla posa di adesso e da quella di `dt` secondi fa (stesso riferimento: assi del mondo, y = 0 a terra).
  inizia(W, P, Wp, Pp, dt) {
    const { F, x, q, v, w } = this, { sch, N, guida, centro, di } = F;
    this.eta = 0; this.lento = 1; this.dorme = false; this.spinto = true; this.k.fill(0); this.dietro.fill(-1);
    for (let b = 0; b < N; b++) {
      const o = guida[b], a = b * 3, c = b * 4; for (let i = 0; i < 4; i++) q[c + i] = W[o * 4 + i];
      ruota(V1, 0, W, o * 4, centro[a], centro[a + 1], centro[a + 2]); ruota(V2, 0, Wp, o * 4, centro[a], centro[a + 1], centro[a + 2]); prodottoInv(Q3, 0, Wp, o * 4, W, o * 4);
      let s = 0; for (let i = 0; i < 3; i++) { x[a + i] = P[o * 3 + i] + V1[i]; v[a + i] = (x[a + i] - Pp[o * 3 + i] - V2[i]) / dt; s += v[a + i] ** 2; }
      // giro = W · Wp⁻¹, nel mondo
      const g = Q3[3] < 0 ? -2 / dt : 2 / dt; ruota(w, a, Wp, o * 4, Q3[0] * g, Q3[1] * g, Q3[2] * g); const u = Math.hypot(w[a], w[a + 1], w[a + 2]), kv = Math.min(1, 6 / (Math.sqrt(s) + 1e-9)), kw = Math.min(1, 9 / (u + 1e-9)); for (let i = 0; i < 3; i++) { v[a + i] *= kv; w[a + i] *= kw; }
    }
    for (let o = 0; o < sch.n; o++) if (di[o] >= 0) { const b = di[o], g = guida[b]; prodottoInv(this.relW, o * 4, W, g * 4, W, o * 4); ruotaInv(this.relP, o * 3, W, g * 4, P[o * 3] - P[g * 3], P[o * 3 + 1] - P[g * 3 + 1], P[o * 3 + 2] - P[g * 3 + 2]); for (let i = 0; i < 3; i++) this.relP[o * 3 + i] -= centro[b * 3 + i]; }
    // le due ossa di mezzo stanno ferme rispetto al pezzo sotto; di quello sopra serve l'orientamento
    this.mezzeW = F.mezze.map(([o, a, b]) => { const r = new Float32Array(11), g = guida[a]; prodottoInv(r, 0, W, g * 4, W, o * 4); prodottoInv(r, 4, W, guida[b] * 4, W, o * 4); ruotaInv(r, 8, W, g * 4, P[o * 3] - P[g * 3], P[o * 3 + 1] - P[g * 3 + 1], P[o * 3 + 2] - P[g * 3 + 2]); for (let i = 0; i < 3; i++) r[8 + i] -= centro[a * 3 + i]; return r; });
    for (let j = 0; j < F.nJ; j++) { // attacchi: dove sono adesso le giunture
      const a = F.ja[j], b = F.jb[j], m = F.mezze[j], o = guida[b], c = [0, 1, 2].map(i => m ? (P[m[0] * 3 + i] + P[m[3] * 3 + i]) / 2 : P[o * 3 + i]);
      ruotaInv(this.la, j * 3, q, a * 4, c[0] - x[a * 3], c[1] - x[a * 3 + 1], c[2] - x[a * 3 + 2]); ruotaInv(this.lb, j * 3, q, b * 4, c[0] - x[b * 3], c[1] - x[b * 3 + 1], c[2] - x[b * 3 + 2]);
      this._angoli(j); this.posa0.set(S.subarray(30, 34), j * 4);
    }
    // dita e mandibola: dove vanno a finire
    const p = sch.padre; this.dopoW.set(this.relW); for (const [o, g] of F.molli) { asse(Q2, 0, 0, 0, 1, g); prodotto(Q3, 0, sch.r, o * 4, Q2, 0); if (di[p[o]] === di[o] && p[o] !== guida[di[o]]) prodotto(this.dopoW, o * 4, this.dopoW, p[o] * 4, Q3, 0); else this.dopoW.set(Q3, o * 4); }
    this.dita = 0;
  }

  // Chi e' morto come: `modo` e' una voce di MORTI, `caso` una funzione che da' numeri in [0, 1).
  spegni(modo, caso, ceduta = -1) {
    const { F } = this, corre = 1 - .6 * stringi((Math.hypot(this.v[0], this.v[2]) - 1.6) / 2, 0, 1); // chi corre cede prima: con le gambe ancora dure farebbe il salto con l'asta
    for (let j = 0; j < F.nJ; j++) { this.k[j] = F.k0[j]; this.tau[j] = modo[F.muscolo[j]] * corre * (.7 + .7 * caso()); if (ceduta >= 0 && F.jb[j] >= ceduta && F.jb[j] < ceduta + 3) this.tau[j] = .02; }
  }

  // Spinta istantanea nel punto (px, py, pz): `dv` metri al secondo se il pezzo fosse libero, direzione d.
  colpo(b, px, py, pz, dx, dy, dz, dv) {
    const a = b * 3, { x, v, w } = this, { im } = this.F; let rx = px - x[a], ry = py - x[a + 1], rz = pz - x[a + 2]; const l = Math.hypot(rx, ry, rz), k = l > .22 ? .22 / l : 1, j = dv / im[b]; rx *= k; ry *= k; rz *= k;
    v[a] += dx * dv; v[a + 1] += dy * dv; v[a + 2] += dz * dv; this._inerzia(b); const tx = (ry * dz - rz * dy) * j, ty = (rz * dx - rx * dz) * j, tz = (rx * dy - ry * dx) * j, J = this.J, i = b * 6;
    w[a] += J[i] * tx + J[i + 1] * ty + J[i + 2] * tz; w[a + 1] += J[i + 1] * tx + J[i + 3] * ty + J[i + 4] * tz; w[a + 2] += J[i + 2] * tx + J[i + 4] * ty + J[i + 5] * tz; const u = Math.hypot(w[a], w[a + 1], w[a + 2]); if (u > 14) for (let i = 0; i < 3; i++) w[a + i] *= 14 / u;
    this.sveglia();
  }

  sveglia() { this.dorme = false; this.spinto = true; this.lento = 1; this.eta = Math.min(this.eta, 2); }

  spinta(vx, vy, vz) { this.spinto = true; for (let b = 0; b < this.F.N; b++) { this.v[b * 3] += vx; this.v[b * 3 + 1] += vy; this.v[b * 3 + 2] += vz; } }

  // ---- un fotogramma ----
  // altri: le cadute in corso e i corpi a terra; chi: [x, z] del giocatore, che sta in piedi in mezzo.
  passo(dt, altri = null, chi = null) {
    if (this.dorme) { if (!this.retto || !chi || Math.hypot(chi[0] - this.retto[0], chi[1] - this.retto[1]) < .1) return false; this.sveglia(); } // era appoggiato al giocatore, che se n'e' andato
    if (this.spinto) { this.spinto = false; this._energia(false); } dt = Math.min(dt, 1 / 20); this._sonno(dt); const n = Math.max(3, Math.round(dt / PASSO)), h = dt * this.lento / n, { F } = this; if (this.dorme) return true;
    this._attorno(dt, altri, chi); for (let i = 0; i < n; i++) this._sotto(h);
    this.eta += dt; this.dita = Math.min(1, this.dita + dt / .4); for (let j = 0; j < F.nJ; j++) this.k[j] *= Math.exp(-dt / this.tau[j]);
    return true;
  }

  // Quando in un quarto di secondo nessun pezzo si e' spostato di 12 mm o girato di 5 gradi, il tempo rallenta fino a fermarsi: nessuno vede il momento in cui dorme.
  _sonno(dt) {
    if (this.lento < 1) { if ((this.lento -= dt / .4) <= 0) { this.dorme = true; this.v.fill(0); this.w.fill(0); } return; }
    if ((this.quieto += dt) < .25) return; this.quieto = 0; const { x, q, x0, q0 } = this; let m = this.eta > 5 ? 0 : -1;
    if (m < 0) { for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - x0[i]) / .012); for (let i = 0; i < q.length; i += 4) m = Math.max(m, (1 - Math.abs(q[i] * q0[i] + q[i + 1] * q0[i + 1] + q[i + 2] * q0[i + 2] + q[i + 3] * q0[i + 3])) / 9.5e-4); }
    x0.set(x); q0.set(q); if (m < 1) this.lento = .999;
  }

  // Una volta a fotogramma: dove sono le sfere, quali muri e arredi hanno vicino, quali corpi gia' a terra, quali pezzi si toccano tra loro.
  _attorno(dt, altri, chi) {
    const { F, x, q, v, w, cs, haPiano, fondo, ox, oz, scala, muro, dietro } = this, { nS, sp, sl, sr, urti } = F; haPiano.fill(0); fondo.fill(-.04); this.nT = 0;
    for (let i = 0; i < nS; i++) { const a = sp[i] * 3, c = i * 3; ruota(cs, c, q, sp[i] * 4, sl[c], sl[c + 1], sl[c + 2]); cs[c] += x[a]; cs[c + 1] += x[a + 1]; cs[c + 2] += x[a + 2]; }
    if (this.collisione && dietro[0] < 0) this._oltreMuri();
    for (let i = 0; i < nS; i++) {
      const b = sp[i], a = b * 3, c = i * 3, e = i * 4; this.giu[i] = Math.max(0, sr[i] - cs[c + 1]); const corre = dt * (Math.hypot(v[a], v[a + 1], v[a + 2]) + .25 * Math.hypot(w[a], w[a + 1], w[a + 2]) + .5);
      if (cs[c + 1] - sr[i] < corre) this.tocchi[this.nT++] = i * 4;
      if (!this.collisione) continue; // muri e arredi: si chiede con un margine e se ne ricava un piano da non passare
      const m = .02 + corre, y = Math.max(cs[c + 1], sr[i] + m + .001); if (dietro[i] && muro[e] * cs[c] + muro[e + 1] * y + muro[e + 2] * cs[c + 2] > muro[e + 3] - sr[i] / 2) dietro[i] = 0;
      if (!dietro[i]) { const l = this._chiede(i, cs[c], y, cs[c + 2], sr[i] + m, m); if (!l) { muro.fill(0, e, e + 3); continue; } if (l > sr[i] + m - .004 && (V4[0] || V4[1] || V4[2])) { dietro[i] = 1; for (let k = 0; k < 4; k++) muro[e + k] = V4[k]; } } // col centro dentro la cosa non si sa piu' da che parte uscire: vale il muro di prima
      this._piano(i, 0, muro[e], muro[e + 1], muro[e + 2], muro[e + 3], cs[c], y, cs[c + 2]);
    }
    if (altri) for (const o of altri) { // corpi vicini: sfera contro sfera, quella piu' addentro
      const g = o.scala / scala, ex = (o.ox - ox) / scala, ez = (o.oz - oz) / scala; if (o === this || (o.x[0] * g + ex - x[0]) ** 2 + (o.x[2] * g + ez - x[2]) ** 2 > 4.4) continue;
      for (let i = 0; i < nS; i++) for (let k = 0, c = i * 3; k < TORSO; k++) {
        const d = k * 3, nx = cs[c] - o.cs[d] * g - ex, ny = cs[c + 1] - o.cs[d + 1] * g, nz = cs[c + 2] - o.cs[d + 2] * g - ez, R = (sr[i] + o.F.sr[k] * g) * .92, l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (R - l < fondo[i] || l < 1e-3) continue;
        fondo[i] = R - l; this._piano(i, 1, nx / l, ny / l, nz / l, (cs[c] * nx + cs[c + 1] * ny + cs[c + 2] * nz) / l + R - l, cs[c], cs[c + 1], cs[c + 2]);
      }
    }
    this.retto = null; if (chi) for (let i = 0, ex = (chi[0] - ox) / scala, ez = (chi[1] - oz) / scala; i < nS; i++) { // chi cade addosso al giocatore gli scivola lungo il corpo, non gli passa attraverso
      const c = i * 3, nx = cs[c] - ex, nz = cs[c + 2] - ez, R = sr[i] + CHI / scala, l = Math.hypot(nx, nz); if (R - l < fondo[i] || l < 1e-3) continue;
      if (cs[c + 1] > sr[i] + .06) this.retto = [...chi]; fondo[i] = R - l; this._piano(i, 1, nx / l, 0, nz / l, (cs[c] * nx + cs[c + 2] * nz) / l + R - l, cs[c], cs[c + 1], cs[c + 2]);
    }
    for (let i = 0; i < nS * 2; i++) if (haPiano[i]) this.tocchi[this.nT++] = (i >> 1) * 4 + (i & 1) + 1;
    this.nV = 0; for (let k = 0; k < urti.length; k += 2) { const a = urti[k] * 3, b = urti[k + 1] * 3, d = Math.hypot(cs[a] - cs[b], cs[a + 1] - cs[b + 1], cs[a + 2] - cs[b + 2]), R = sr[urti[k]] + sr[urti[k + 1]]; if (d > R + .08) continue; this.vicini[this.nV * 2] = urti[k]; this.vicini[this.nV * 2 + 1] = urti[k + 1]; this.dmin[this.nV++] = Math.min(R, d); }
    for (let j = 0; j < F.nJ; j++) this._oltre(j);
  }

  // Una sfera contro muri e arredi: mette in `muro` il piano che la tiene fuori (quello di prima resta in V4) e dice di quanto e' dentro, 0 se non tocca.
  _chiede(i, x, y, z, r, m) {
    const { muro, ox, oz, scala } = this, e = i * 4, p = this.collisione(x * scala + ox, y * scala, z * scala + oz, r * scala); if (!p) return 0; const X = (p.x - ox) / scala, Y = p.y / scala, Z = (p.z - oz) / scala, nx = X - x, ny = Y - y, nz = Z - z, l = Math.hypot(nx, ny, nz); if (l < 1e-5) return 0;
    for (let k = 0; k < 4; k++) V4[k] = muro[e + k]; muro[e] = nx / l; muro[e + 1] = ny / l; muro[e + 2] = nz / l; muro[e + 3] = (X * nx + Y * ny + Z * nz) / l - m; return l;
  }

  // Chi muore con un braccio o la testa dentro un muro va tirato indietro, non spinto fuori dall'altra parte: si segue il corpo dal bacino in fuori e vale il primo muro che si incontra.
  _oltreMuri() {
    const { F, cs, muro, dietro, ox, oz, scala } = this; dietro.fill(0);
    for (let i = 0; i < F.nS; i++) {
      const a = F.da[i], c = i * 3, e = i * 4, p = a * 4; if (a >= 0 && dietro[a] && muro[p] * cs[c] + muro[p + 1] * cs[c + 1] + muro[p + 2] * cs[c + 2] < muro[p + 3]) { for (let k = 0; k < 4; k++) muro[e + k] = muro[p + k]; dietro[i] = 1; continue; }
      const x = a < 0 ? (this.libero[0] - ox) / scala : cs[a * 3], y = a < 0 ? .95 : cs[a * 3 + 1], z = a < 0 ? (this.libero[1] - oz) / scala : cs[a * 3 + 2], dx = cs[c] - x, dy = cs[c + 1] - y, dz = cs[c + 2] - z, n = Math.ceil(Math.hypot(dx, dy, dz) / .04);
      for (let k = 1; k <= n; k++) if (this._chiede(i, x + dx * k / n, Math.max(y + dy * k / n, F.sr[i] + .001), z + dz * k / n, F.sr[i], 0)) { dietro[i] = +(muro[e] * cs[c] + muro[e + 1] * cs[c + 1] + muro[e + 2] * cs[c + 2] < muro[e + 3] - F.sr[i] / 2); break; }
    }
  }

  _piano(i, k, nx, ny, nz, d, x, y, z) { // il centro della sfera deve restare con n·c >= d
    const p = i * 8 + k * 4; this.haPiano[i * 2 + k] = 1; this.piano[p] = nx; this.piano[p + 1] = ny; this.piano[p + 2] = nz; this.piano[p + 3] = Math.min(d, nx * x + ny * y + nz * z); this.fino[i * 2 + k] = d;
  }

  _oltre(j) { // di quanto la giuntura e' gia' oltre il limite
    this._angoli(j); const { largo } = this, L = this.F.lim, y = S[24], z = S[25], t = S[26], i = j * 6, c = j * 3;
    if (this.F.tondo[j]) largo[c] = Math.max(0, Math.hypot(y / (y > 0 ? L[i + 1] : L[i]), z / (z > 0 ? L[i + 3] : L[i + 2])) - 1); else { largo[c] = Math.max(0, y - L[i + 1], L[i] - y); largo[c + 1] = Math.max(0, z - L[i + 3], L[i + 2] - z); }
    largo[c + 2] = Math.max(0, t - L[i + 5], L[i + 4] - t);
  }

  // Inerzia inversa nel mondo (simmetrica: xx xy xz yy yz zz).
  _inerzia(b) {
    const { q, J } = this, { ii } = this.F, a = b * 4, k = b * 3, o = b * 6, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], A0 = ii[k], A1 = ii[k + 1], A2 = ii[k + 2];
    const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y + z * w), m2 = 2 * (x * z - y * w), m3 = 2 * (x * y - z * w), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z + x * w), m6 = 2 * (x * z + y * w), m7 = 2 * (y * z - x * w), m8 = 1 - 2 * (x * x + y * y);
    J[o] = m0 * m0 * A0 + m3 * m3 * A1 + m6 * m6 * A2; J[o + 1] = m0 * m1 * A0 + m3 * m4 * A1 + m6 * m7 * A2; J[o + 2] = m0 * m2 * A0 + m3 * m5 * A1 + m6 * m8 * A2; J[o + 3] = m1 * m1 * A0 + m4 * m4 * A1 + m7 * m7 * A2; J[o + 4] = m1 * m2 * A0 + m4 * m5 * A1 + m7 * m8 * A2; J[o + 5] = m2 * m2 * A0 + m5 * m5 * A1 + m8 * m8 * A2;
  }

  // I vettori di lavoro stanno in S e le funzioni prendono solo la loro posizione: niente numeri creati e buttati a ogni passo.
  _volta(b, i) { // gira il pezzo del vettore piccolo S[i]
    const q = this.q, a = b * 4, x = S[i], y = S[i + 1], z = S[i + 2], qx = q[a], qy = q[a + 1], qz = q[a + 2], qw = q[a + 3], X = qx + .5 * (x * qw + y * qz - z * qy), Y = qy + .5 * (y * qw + z * qx - x * qz), Z = qz + .5 * (z * qw + x * qy - y * qx), W = qw - .5 * (x * qx + y * qy + z * qz), l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W);
    q[a] = X * l; q[a + 1] = Y * l; q[a + 2] = Z * l; q[a + 3] = W * l;
  }

  _peso(b, r, n, o) { // S[o] = massa inversa del pezzo vista nel punto S[r] (dal baricentro) lungo S[n]
    const J = this.J, j = b * 6, rx = S[r], ry = S[r + 1], rz = S[r + 2], nx = S[n], ny = S[n + 1], nz = S[n + 2], x = ry * nz - rz * ny, y = rz * nx - rx * nz, z = rx * ny - ry * nx;
    S[o] = this.F.im[b] + x * x * J[j] + y * y * J[j + 3] + z * z * J[j + 5] + 2 * (x * y * J[j + 1] + x * z * J[j + 2] + y * z * J[j + 4]);
  }

  _spinge(b, r, n, o) { // spinta S[o] lungo S[n] nel punto S[r]
    const { x, J } = this, a = b * 3, j = b * 6, k = S[o], m = this.F.im[b], px = S[n] * k, py = S[n + 1] * k, pz = S[n + 2] * k, rx = S[r], ry = S[r + 1], rz = S[r + 2], X = ry * pz - rz * py, Y = rz * px - rx * pz, Z = rx * py - ry * px;
    x[a] += px * m; x[a + 1] += py * m; x[a + 2] += pz * m; S[27] = J[j] * X + J[j + 1] * Y + J[j + 2] * Z; S[28] = J[j + 1] * X + J[j + 3] * Y + J[j + 4] * Z; S[29] = J[j + 2] * X + J[j + 4] * Y + J[j + 5] * Z; this._volta(b, 27);
  }

  _torce(a, b, i, o, tetto) { // gira b rispetto ad a del vettore S[i], ognuno secondo la sua inerzia; S[o]: cedevolezza; `tetto`: scarto massimo che conta, radianti (un muscolo ha una forza massima)
    let x = S[i], y = S[i + 1], z = S[i + 2]; const g = Math.sqrt(x * x + y * y + z * z); if (g < 1e-9) return; const J = this.J, j = a * 6, p = b * 6; x /= g; y /= g; z /= g;
    const ax = J[j] * x + J[j + 1] * y + J[j + 2] * z, ay = J[j + 1] * x + J[j + 3] * y + J[j + 4] * z, az = J[j + 2] * x + J[j + 4] * y + J[j + 5] * z, bx = J[p] * x + J[p + 1] * y + J[p + 2] * z, by = J[p + 1] * x + J[p + 3] * y + J[p + 4] * z, bz = J[p + 2] * x + J[p + 4] * y + J[p + 5] * z;
    const l = Math.min(g, tetto) / (x * (ax + bx) + y * (ay + by) + z * (az + bz) + S[o]); S[27] = -ax * l; S[28] = -ay * l; S[29] = -az * l; this._volta(a, 27); S[27] = bx * l; S[28] = by * l; S[29] = bz * l; this._volta(b, 27);
  }

  _verso(j, V, v, o, tetto = .06) { // porta la giuntura nella posa V[v] (rispetto a quella di mezzo); S[o]: cedevolezza
    Q2[0] = -S[30]; Q2[1] = -S[31]; Q2[2] = -S[32]; Q2[3] = S[33]; prodotto(Q1, 0, V, v, Q2, 0); const s = Q1[3] < 0 ? -2 : 2; S[0] = Q1[0] * s; S[1] = Q1[1] * s; S[2] = Q1[2] * s; gira(S, 6, S, 20, S, 0); this._torce(this.F.ja[j], this.F.jb[j], 6, o, tetto);
  }

  // Angoli della giuntura j rispetto alla posa di mezzo, in S[24]: di lato, avanti, torsione. In S[20] resta la posa di mezzo nel mondo, in S[30] quella di adesso rispetto a lei.
  _angoli(j) {
    const { q, F } = this; prodotto(S, 20, q, F.ja[j] * 4, F.f, j * 4); prodottoInv(S, 30, S, 20, q, F.jb[j] * 4); const v = S[33] < 0 ? -1 : 1, x = S[30] * v, y = S[31] * v, z = S[32] * v, w = S[33] * v;
    const m = Math.sqrt(x * x + w * w) || 1e-9, uy = (y * w - z * x) / m, uz = (z * w + y * x) / m, s = Math.sqrt(uy * uy + uz * uz), k = s > 1e-6 ? 2 * Math.atan2(s, m) / s : 2; S[24] = uy * k; S[25] = uz * k; S[26] = 2 * Math.atan2(x, w);
  }

  _sotto(h) {
    const { x, q, v, w, px, pq, J, F } = this, { N, nJ, ja, jb, sp, sl, sr, smu, lim, tondo } = F, kv = Math.exp(-h * .1), kw = Math.exp(-h * .5) * h, ih = 1 / h;
    for (let b = 0, a = 0, c = 0; b < N; b++, a += 3, c += 4) {
      px[a] = x[a]; px[a + 1] = x[a + 1]; px[a + 2] = x[a + 2]; pq[c] = q[c]; pq[c + 1] = q[c + 1]; pq[c + 2] = q[c + 2]; pq[c + 3] = q[c + 3];
      v[a] *= kv; v[a + 1] = v[a + 1] * kv - G * h; v[a + 2] *= kv; x[a] += v[a] * h; x[a + 1] += v[a + 1] * h; x[a + 2] += v[a + 2] * h; S[27] = w[a] * kw; S[28] = w[a + 1] * kw; S[29] = w[a + 2] * kw; this._volta(b, 27); this._inerzia(b);
    }
    for (let i = 0; i < nJ * 3; i++) this.largo[i] = Math.max(0, this.largo[i] - RIENTRO_A * h);
    // muscoli e limiti: si calcola la posa voluta della giuntura e si gira di quello che manca
    S[19] = ih * ih; for (let j = 0; j < nJ; j++) {
      const c = j * 3, i = j * 6, { largo } = this; this._angoli(j); if (this.k[j] > .5) { S[17] = S[19] / this.k[j]; this._verso(j, this.posa0, j * 4, 17); this._angoli(j); } else if (F.molle[j]) { S[17] = S[19] / F.molle[j]; this._verso(j, STESO, 0, 17, 9); this._angoli(j); }
      const y = S[24], z = S[25], t = S[26]; let ny = y, nz = z; if (tondo[j]) { const ry = y / (y > 0 ? lim[i + 1] : lim[i]), rz = z / (z > 0 ? lim[i + 3] : lim[i + 2]), r = Math.sqrt(ry * ry + rz * rz), R = 1 + largo[c]; if (r > R) { ny *= R / r; nz *= R / r; } }
      else { ny = stringi(y, lim[i] - largo[c], lim[i + 1] + largo[c]); nz = stringi(z, lim[i + 2] - largo[c + 1], lim[i + 3] + largo[c + 1]); }
      const nt = stringi(t, lim[i + 4] - largo[c + 2], lim[i + 5] + largo[c + 2]); if (ny === y && nz === z && nt === t) continue;
      const f = Math.sqrt(ny * ny + nz * nz), k = f > 1e-6 ? Math.sin(f / 2) / f : .5, e = Math.cos(f / 2), st = Math.sin(nt / 2), ct = Math.cos(nt / 2); Q3[0] = e * st; Q3[1] = ny * k * ct + nz * k * st; Q3[2] = nz * k * ct - ny * k * st; Q3[3] = e * ct; S[18] = S[19] * F.cede[j]; this._verso(j, Q3, 0, 18);
    }
    // giunture: i due attacchi devono coincidere; poi braccia contro busto e gamba contro gamba
    for (let j = 0; j < nJ; j++) this._avvicina(ja[j], jb[j], this.la, this.lb, j * 3, j * 3, -1);
    for (let i = 0; i < this.nV; i++) { const s = this.vicini[i * 2], u = this.vicini[i * 2 + 1]; this.dmin[i] = Math.min(sr[s] + sr[u], this.dmin[i] + RIENTRO * h); this._avvicina(sp[s], sp[u], sl, sl, s * 3, u * 3, i); }
    // pavimento, muri, arredi, altri corpi
    for (let k = 0; k < this.nT; k++) {
      const t = this.tocchi[k], i = t >> 2, b = sp[i], a = b * 3, r = sr[i]; gira(S, 0, q, b * 4, sl, i * 3); let d;
      if ((t & 3) === 0) { const g = this.giu[i] = Math.max(0, this.giu[i] - RIENTRO * h); d = r - g - x[a + 1] - S[1]; if (d <= 0) continue; S[3] = S[5] = 0; S[4] = 1; } else { const D = this.piano, p = i * 8 + (t & 3) * 4 - 4; D[p + 3] = Math.min(this.fino[i * 2 + (t & 3) - 1], D[p + 3] + RIENTRO * h); S[3] = D[p]; S[4] = D[p + 1]; S[5] = D[p + 2]; d = D[p + 3] - S[3] * (x[a] + S[0]) - S[4] * (x[a + 1] + S[1]) - S[5] * (x[a + 2] + S[2]); if (d <= 0) continue; }
      S[0] -= S[3] * r; S[1] -= S[4] * r; S[2] -= S[5] * r; S[12] = d; S[13] = smu[i]; this._tocca(b);
    }
    // velocita' da quanto ci si e' spostati
    for (let b = 0, a = 0, c = 0; b < N; b++, a += 3, c += 4) { v[a] = (x[a] - px[a]) * ih; v[a + 1] = (x[a + 1] - px[a + 1]) * ih; v[a + 2] = (x[a + 2] - px[a + 2]) * ih; giro(w, a, q, pq, c); w[a] *= ih; w[a + 1] *= ih; w[a + 2] *= ih; }
    // freno delle giunture: tessuti e muscoli non sono cerniere oliate
    for (let j = 0; j < nJ; j++) {
      const a = ja[j] * 3, b = jb[j] * 3; let x = w[a] - w[b], y = w[a + 1] - w[b + 1], z = w[a + 2] - w[b + 2]; const g = Math.sqrt(x * x + y * y + z * z); if (g < 1e-6) continue; const o = a * 2, p = b * 2; x /= g; y /= g; z /= g;
      const ax = J[o] * x + J[o + 1] * y + J[o + 2] * z, ay = J[o + 1] * x + J[o + 3] * y + J[o + 4] * z, az = J[o + 2] * x + J[o + 4] * y + J[o + 5] * z, bx = J[p] * x + J[p + 1] * y + J[p + 2] * z, by = J[p + 1] * x + J[p + 3] * y + J[p + 4] * z, bz = J[p + 2] * x + J[p + 4] * y + J[p + 5] * z;
      const l = g * Math.min(1, F.freno[j] * h) / (x * (ax + bx) + y * (ay + by) + z * (az + bz)); w[a] -= ax * l; w[a + 1] -= ay * l; w[a + 2] -= az * l; w[b] += bx * l; w[b + 1] += by * l; w[b + 2] += bz * l;
    }
    this._energia(true);
  }

  // Da solo un corpo che cade non puo' guadagnare energia: se un incastro gliene da' (oltre 10 J), la si toglie rallentando tutto.
  _energia(frena) {
    const { x, q, v, w, F } = this, { im, ii, N } = F; let moto = 0, quota = 0;
    for (let b = 0, a = 0; b < N; b++, a += 3) { S[0] = w[a]; S[1] = w[a + 1]; S[2] = w[a + 2]; Q1[0] = -q[b * 4]; Q1[1] = -q[b * 4 + 1]; Q1[2] = -q[b * 4 + 2]; Q1[3] = q[b * 4 + 3]; gira(S, 3, Q1, 0, S, 0); moto += (v[a] * v[a] + v[a + 1] * v[a + 1] + v[a + 2] * v[a + 2]) / im[b] + S[3] * S[3] / ii[a] + S[4] * S[4] / ii[a + 1] + S[5] * S[5] / ii[a + 2]; quota += x[a + 1] / im[b]; }
    moto /= 2; quota *= G; if (!frena || moto + quota <= this.energia + 10) { this.energia = moto + quota; return; }
    const k = Math.sqrt(Math.max(0, this.energia - quota) / moto); for (let i = 0; i < N * 3; i++) { v[i] *= k; w[i] *= k; } this.energia = Math.max(this.energia, quota);
  }

  // Due punti attaccati a due pezzi: con `i` < 0 devono coincidere, altrimenti restare lontani almeno dmin[i].
  _avvicina(a, b, A, B, ka, kb, i) {
    const { x, q } = this, e = a * 3, g = b * 3; gira(S, 0, q, a * 4, A, ka); gira(S, 3, q, b * 4, B, kb);
    const nx = x[g] + S[3] - x[e] - S[0], ny = x[g + 1] + S[4] - x[e + 1] - S[1], nz = x[g + 2] + S[5] - x[e + 2] - S[2], l = Math.sqrt(nx * nx + ny * ny + nz * nz), d = i < 0 ? l : l - this.dmin[i]; if (l < 1e-9 || (i >= 0 && d >= 0)) return;
    S[6] = nx / l; S[7] = ny / l; S[8] = nz / l; this._peso(a, 0, 6, 9); this._peso(b, 3, 6, 10); S[9] = d / (S[9] + S[10]); S[10] = -S[9]; this._spinge(a, 0, 6, 9); this._spinge(b, 3, 6, 10);
  }

  // Contatto del punto S[0] lungo S[3], profondo S[12]: lo rimette fuori e lo frena di lato finche' l'attrito (S[13]) basta.
  _tocca(b) {
    const { x, px } = this, a = b * 3; this._peso(b, 0, 3, 14); S[14] = S[12] / S[14]; this._spinge(b, 0, 3, 14); giro(S, 6, this.q, this.pq, b * 4);
    let tx = x[a] - px[a] + S[7] * S[2] - S[8] * S[1], ty = x[a + 1] - px[a + 1] + S[8] * S[0] - S[6] * S[2], tz = x[a + 2] - px[a + 2] + S[6] * S[1] - S[7] * S[0]; const n = tx * S[3] + ty * S[4] + tz * S[5]; tx -= S[3] * n; ty -= S[4] * n; tz -= S[5] * n; const t = Math.sqrt(tx * tx + ty * ty + tz * tz); if (t < 1e-9) return;
    S[6] = tx / t; S[7] = ty / t; S[8] = tz / t; this._peso(b, 0, 6, 15); S[15] = -Math.min(t / S[15], S[13] * S[14]); this._spinge(b, 0, 6, 15);
  }

  // Rimette lo scheletro sui pezzi.
  scrivi(W, P) {
    const { F, x, q } = this, { sch, di, mezze, guida } = F, R = this.relW, L = this.relP, D = this.dopoW, u = this.dita * this.dita * (3 - 2 * this.dita);
    for (let o = 0; o < sch.n; o++) { const b = di[o]; if (b < 0) continue; prodotto(W, o * 4, q, b * 4, R, o * 4); ruota(P, o * 3, q, b * 4, L[o * 3], L[o * 3 + 1], L[o * 3 + 2]); for (let i = 0; i < 3; i++) P[o * 3 + i] += x[b * 3 + i]; }
    for (const [o] of F.molli) { const b = di[o], p = sch.padre[o]; prodotto(Q1, 0, q, b * 4, D, o * 4); mezzo(W, o * 4, W, o * 4, Q1, 0, u); if (p !== guida[b]) { ruota(P, o * 3, W, p * 4, sch.t[o * 3], sch.t[o * 3 + 1], sch.t[o * 3 + 2]); for (let i = 0; i < 3; i++) P[o * 3 + i] += P[p * 3 + i]; } }
    mezze.forEach(([o, a, b], i) => { const r = this.mezzeW[i]; prodotto(Q1, 0, q, a * 4, r, 0); prodotto(Q2, 0, q, b * 4, r, 4); mezzo(W, o * 4, Q1, 0, Q2, 0, .5); ruota(P, o * 3, q, a * 4, r[8], r[9], r[10]); for (let k = 0; k < 3; k++) P[o * 3 + k] += x[a * 3 + k]; });
  }
}
