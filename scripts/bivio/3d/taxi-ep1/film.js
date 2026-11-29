// Episodio 1 della serie del taxi (storia dell'utente: data/horror/storie/20_il_taxi_delle_4.md), nello stile del video B
// (data/horror/VIDEO_B_stile.md) ma di notte e più cupo: pupazzetti a stecchino con la testa tonda e la faccia disegnata, ambienti 3D
// pieni, uno stacco ogni uno o due secondi, sottotitoli una parola alla volta al centro, «Like e iscriviti» detto dal biondo, battute
// dette dai personaggi, la telecamera notturna del taxi in qualche inquadratura dentro, le carte A/B/C alla fine. Funzione pura del tempo.
// I tempi vengono dalla voce montata (voce.py -> assets/parole.json: [inizio, fine, parola, riga, chi]).
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import { pupazzo, toon, impostaGradini } from '../taxi-scheda/sets/pupazzo.js';
import { taxi } from './sets/taxi.js';
import { fiera, citta, cameraLetto, tela } from './sets/luoghi.js';
import { scatola } from './sets/modelli.js';
import * as D from './sets/disegni.js';

const { W, H, E, lerp, clamp, font } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const io = E.inOutSine, esce = (k) => 1 - (1 - k) ** 3, scatto = (k) => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2), lin = (k) => k;
const PI = Math.PI;
const WORDS = await fetch('assets/parole.json').then((r) => r.json());
const norm = (s) => s.toLowerCase().replace(/[.,:;!?…«»]/g, '');
// le righe si chiamano coi numeri della prima versione (con l'elenco dei giochi e le voci dei personaggi): la mappa le porta alle righe nuove
const MAPPA = await fetch('assets/mappa_righe.json').then((r) => r.json());
const righe = (n) => { if (n >= 2 && n <= 6) throw new Error('riga tolta ' + n); return MAPPA[String(n)] || [n]; };
const R = (n) => { const rr = righe(n); return WORDS.find((x) => rr.includes(x[3]))[0]; };
const RF = (n) => { const rr = righe(n); const q = WORDS.filter((x) => rr.includes(x[3])); return q[q.length - 1][1]; };
const w = (p, r) => { const rr = r === undefined ? null : righe(r); const x = WORDS.find((q) => norm(q[2]) === norm(p) && (rr === null || rr.includes(q[3]))); if (!x) throw new Error('parola ' + p); return x[0]; };
const PAR = {}; for (const p of WORDS) (PAR[p[4]] = PAR[p[4]] || []).push(p);
const RACCONTA = { liscio: [[12, null], [28, null]], enorme: [[23, null]], tassista: [[25, 'per']], tu: [[28, null]], biondo: [[28, null]] };
const parlaRighe = {}; for (const [n, l] of Object.entries(RACCONTA)) parlaRighe[n] = l.flatMap(([r, da]) => { const q = WORDS.filter((x) => x[3] === r); const i = da ? q.findIndex((x) => norm(x[2]) === da) : 0; return q.slice(Math.max(0, i)); });
const parla = (n, t) => [...(PAR[n] || []), ...(['tu', 'liscio', 'biondo'].includes(n) ? PAR.tutti || [] : []), ...(parlaRighe[n] || [])].some((p) => t >= p[0] - 0.03 && t <= p[1] + 0.02);
const batte = (t, s) => ((t + s * 1.37) % 3.1) < 0.11;                   // le palpebre
const ondeggia = (t, s, a = 1) => [0.04 * a * Math.sin(t * 1.3 + s), 0.06 * a * Math.sin(t * 0.9 + s * 2), 0.02 * a * Math.sin(t * 1.1 + s * 3)];

// ------------------------------------------------------------------ i tempi
const e = {};
function eventi() {
  Object.assign(e, {
    chiamate: w('chiamate', 1), tassista1: w('tassista', 1), un1: w('un', 1), vi1: w('vi', 1),
    like: w('like', 7), iscr: w('iscriviti', 7),
    quattro: w('4', 9), e10: w('è', 10), vi10: w('vi', 10), subito: w('subito', 12), gratis: w('gratis', 20), tass21: w('tassista', 21),
    cinquanta: w('cinquanta', 28), scrive: w('scrive', 38), unora: w("un'ora", 38), quaranta: w('quaranta', 38), fregatura: w('fregatura', 42),
    cartaA: R(44), cartaB: R(45), cartaC: R(46), fine: M.CFG.duration || 115,
  });
  e.colpi = [RF(26) + 0.18, RF(26) + 0.43, RF(26) + 0.68];              // tre colpi sul finestrino, nella pausa dopo «finestrino»
  { const f0 = RF(1) + 0.12; e.fiera = [f0, f0 + 1.9, f0 + 3.5, f0 + 5.1, f0 + 6.8, R(7) - 0.25]; }   // le inquadrature larghe della fiera
  e.crash = e.fiera[1] + 0.75; e.pugno = e.fiera[3] + 0.4; e.sparo = e.fiera[3] + 1.35; e.lancio = e.fiera[4] + 0.3; e.atterra = e.fiera[4] + 1.0;
  e.navScrivi = e.scrive + 0.25; e.navRotta = e.unora - 0.15; e.navTempo = e.quaranta - 0.25;
  e.passa = R(39) + 1.45;                                               // il taxi passa davanti alla casa
}
// la strada del taxi in città: z del taxi nel tempo (passa davanti alla porta di casa quando i sedili dietro sono a z = 0)
const VEL = 7.0, zTaxi = (t) => 0.68 + VEL * (t - (e.passa + 0.15));

// ------------------------------------------------------------------ gli oggetti di scena e i personaggi
let F = null, C = null, L = null, T = null, TV = null, TP = [], P = {}, cam = null, IMG = {};
let TEL = null, SOLDI = null;
const NOMI = ['tu', 'liscio', 'biondo', 'tassista', 'enorme', 'vecchio'];
function sta(n, padre, x, y, z, ry, o = {}) {
  const p = P[n]; padre.add(p.g); const acc = (ob) => { if (ob.userData.prop) return; ob.visible = true; for (const c of ob.children) acc(c); }; acc(p.g); p.g.position.set(x, y, z); p.g.rotation.set(0, ry, 0); p.g.scale.set(1, 1, 1); p.posa(o);
  return p;
}
const siede = (n, padre, x, z, o = {}, cuscino = 0.49) => sta(n, padre, x, cuscino - P[n].S.seduto.fondo, z, o.ry || 0, { ...o, seduto: true });
const faccia = (n, t, f = {}) => { const o = { ...f }; if (!o.occhi && batte(t, n.length * 0.7)) o.occhi = 'chiusi'; return o; };
const bocca = (t, aperta = 'aperta', chiusa = 'sorriso') => (Math.floor(t * 11) % 2 ? aperta : chiusa);
// il passo delle gambe a stecchino (anca -> ginocchio -> piede), fase in giri
function passo(p, fase, amp = 0.055) {
  const S = p.S, g = {};
  for (const [lato, s, f] of [['S', -1, 0], ['D', 1, PI]]) {
    const ph = fase * 2 * PI + f, x = s * S.anca[0], y0 = S.anca[1] + 0.01, y1 = S.caviglia, z = Math.sin(ph) * amp, su = Math.max(0, Math.cos(ph)) * 0.035;
    g[lato] = { ginocchio: [x, (y0 + y1) / 2 + su * 0.6, z * 0.55 + 0.015], piede: [x, y1 + su, z] };
  }
  return g;
}
const bracciaPasso = (fase, a = 0.05) => ({ S: { gomito: [0.03, -0.1, -a * Math.sin(fase * 2 * PI)], mano: [0.03, -0.2, -a * 2 * Math.sin(fase * 2 * PI)] }, D: { gomito: [0.03, -0.1, a * Math.sin(fase * 2 * PI)], mano: [0.03, -0.2, a * 2 * Math.sin(fase * 2 * PI)] } });

// il braccio che arriva a un punto preciso del mondo (dopo aver messo il busto): { gomito, mano } per posa()
function verso(p, lato, punto, giu = 0.08) {
  const sopra = p.busto.children[0]; p.g.updateMatrixWorld(true);
  const q = sopra.worldToLocal(punto.clone()), s = lato === 'S' ? -1 : 1, S = p.S;
  const mano = [(q.x - s * S.braccio[0]) * s, q.y - S.braccio[1], q.z - S.braccio[2]];
  return { gomito: [mano[0] * 0.45 + 0.03, mano[1] * 0.45 - giu, mano[2] * 0.45], mano };
}
const inAuto = (x, y, z) => { T.corpo.updateMatrixWorld(true); return T.corpo.localToWorld(V(x, y, z)); };
// ------------------------------------------------------------------ le inquadrature: { a, b, set, A, B, e, rif, prep(t, k), o }
const SH = [];
const sh = (a, b, set, A, B, ez, prep, o = {}) => SH.push({ a, b, set, A, B: B || A, e: ez || io, prep, o });
const C_ = (p, l, f = 40, r = 0) => ({ p, l, f, r });
const vicino = (c, k = 0.08) => ({ ...c, p: c.p.map((x, i) => x + (c.l[i] - x) * k) });
function inquadrature() {
  const fine = e.fine;
  // ================================================================ 1. la casa vacanze, di sera
  const amici = (t, o = {}) => {
    const g = o.giro ?? -PI / 2, y = 0.14;
    sta('biondo', C.scene, 4.35, y, -0.62, g, { faccia: faccia('biondo', t, { occhi: 'felici', bocca: 'aperta' }), testa: ondeggia(t, 1), braccia: o.biondo || { S: { gomito: [0.09, 0.08, 0.02], mano: [0.1, 0.24 + 0.03 * Math.sin(t * 9), 0.04] } } });
    sta('liscio', C.scene, 4.35, y, 0.6, g, { faccia: faccia('liscio', t, { bocca: 'sorriso' }), testa: ondeggia(t, 2), braccia: o.liscio || { D: { gomito: [0.09, 0.08, 0.02], mano: [0.1, 0.24 + 0.03 * Math.sin(t * 8 + 1), 0.04] } } });
    sta('tu', C.scene, 4.35, y, 0.0, g, { faccia: faccia('tu', t, o.tuF || { occhi: 'felici', bocca: 'aperta' }), testa: o.tuT || ondeggia(t, 3), braccia: o.tu || { S: { gomito: [0.14, 0.0, 0.0], mano: [0.3, 0.06, 0.0] }, D: { gomito: [0.14, 0.0, 0.0], mano: [0.3, 0.02, 0.0] } } });
  };
  sh(0, R(1) - 0.12, 'C', C_([0.9, 1.0, -0.9], [4.35, 0.75, 0.0], 40), C_([1.75, 0.95, -0.55], [4.35, 0.72, 0.0], 40), io, (t) => { amici(t); C.luci(t, 1, 0); });
  // tu prende il telefono e lo guarda, poi il telefono da sopra la spalla: «Tassista Gino», chiama
  const telefonoInMano = (t, chiama) => {
    const tu = P.tu; tu.g.add(TEL.g); TEL.g.visible = true; TEL.g.position.set(0.06, 0.545, 0.2); TEL.g.rotation.set(1.0, PI, 0); TEL.g.scale.setScalar(1.5);
    TEL.disegna({ chiama, pollice: chiama > 0 ? null : [0.62, 0.92] });
  };
  const braccioTel = { D: { gomito: [0.02, -0.08, 0.08], mano: [-0.1, -0.03, 0.18], forma: 'presa', giro: -2.4 } };
  sh(R(1) - 0.12, e.chiamate - 0.1, 'C', C_([2.6, 0.95, 0.75], [4.35, 0.78, 0.05], 34), C_([2.9, 0.95, 0.6], [4.35, 0.78, 0.05], 34), io, (t) => {
    amici(t, { tu: braccioTel, tuT: [0.35, 0, 0], tuF: { occhi: 'punto', bocca: 'sorriso', guarda: [0, 0.6] } }); telefonoInMano(t, 0); C.luci(t, 1, 0); });
  sh(e.chiamate - 0.1, e.un1 - 0.12, 'C', C_([4.27, 0.9, 0.02], [4.15, 0.64, 0.06], 46), C_([4.25, 0.88, 0.03], [4.15, 0.64, 0.06], 42), io, (t) => {
    amici(t, { tu: braccioTel, tuT: [0.35, 0, 0], tuF: { occhi: 'punto', bocca: 'sorriso', guarda: [0, 0.6] } }); telefonoInMano(t, t > e.tassista1 ? 1 : 0); P.tu.testa.visible = false; C.luci(t, 1, 0); });
  // il vecchio tassista di fiducia arriva col suo taxi color crema e saluta dal finestrino
  const vecchioGuida = (t, saluta = true) => {
    TV.g.visible = true; siede('vecchio', TV.corpo, 0.36, 0.38, { faccia: faccia('vecchio', t, { bocca: 'sorriso', guance: true }), testa: [0, saluta ? 1.15 : 0, 0],
      braccia: saluta ? { D: { gomito: [0.16, 0.02, -0.08], mano: [0.34, 0.2 + 0.03 * Math.sin(t * 10), -0.2], giro: -1.6 }, S: { gomito: [-0.02, -0.06, 0.1], mano: [-0.08, 0.02, 0.2], forma: 'presa' } }
        : { D: { gomito: [-0.02, -0.06, 0.1], mano: [-0.08, 0.02, 0.2], forma: 'presa' }, S: { gomito: [-0.02, -0.06, 0.1], mano: [-0.08, 0.02, 0.2], forma: 'presa' } } });
  };
  sh(e.un1 - 0.12, e.vi1 - 0.08, 'C', C_([0.05, 1.0, -0.05], [1.24, 0.97, -0.08], 32), C_([0.15, 1.0, -0.06], [1.24, 0.97, -0.08], 30), io, (t) => {
    TV.g.position.set(1.6, 0, 0.3); TV.g.rotation.set(0, PI, 0); TV.vetro('AS', false); vecchioGuida(t); C.luci(t, 1, 0); });
  // e vi porta alla fiera: il taxi crema si allontana verso la ruota panoramica in fondo
  sh(e.vi1 - 0.08, e.fiera[0], 'C', C_([0.6, 1.45, 6.2], [1.4, 1.0, -8], 40), C_([0.7, 1.5, 5.6], [1.4, 1.0, -9], 40), io, (t) => {
    const k = Math.max(0, t - e.vi1 + 0.08); TV.g.position.set(1.6, 0, 0.3 - 1.6 * k * k - 1.5 * k); TV.g.rotation.set(0, PI, 0); TV.gira(1.6 * k * k + 1.5 * k); vecchioGuida(t, false);
    for (const [n, x] of [['biondo', -0.4], ['tu', 0.0], ['liscio', 0.4]]) siede(n, TV.corpo, x, -0.68, { faccia: faccia(n, t, { occhi: 'felici', bocca: 'aperta' }) });
    C.luci(t, 1, 0); });

  // ================================================================ 2. la fiera: inquadrature larghe di loro che si divertono, senza spiegare i giochi
  // («ampia la vista di quando stanno al luna park che si divertono, non spiegare ogni gioco»): solo musica e rumori della fiera
  const fieraSera = (t) => { F.luci(t, 0); D.quadrante(F.orologio.tela.getContext('2d'), 512, 21.0); F.orologio.tex.needsUpdate = true; }, FM = e.fiera;   // l'orologio dell'arco alle 21
  const AU = (x, y, z) => F.macchinine[0].g.parent.localToWorld(V(x, y, z)).toArray();
  const rel = (g, x, y, z) => [g.position.x + x, y, g.position.z + z];
  const PBw = (x, y, z) => rel(F.PB.g, x, y, z), TSw = (x, y, z) => rel(F.TS.g, x, y, z);
  const CEw = (x, y, z) => { F.CE.g.updateMatrixWorld(true); return F.CE.g.localToWorld(V(x, y, z)); }, CEr = (x, y, z) => rel(F.CE.g, x, y, z);
  const ride = (n, t, f = {}) => faccia(n, t, { occhi: 'felici', bocca: 'aperta', ...f });
  const braccia_su = (t, s = 0) => ({ S: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27 + 0.03 * Math.sin(t * 12 + s), 0] }, D: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27 + 0.03 * Math.sin(t * 12 + s + 1), 0] } });
  // 1) dall'alto: la camera sale davanti all'arco e gira verso la ruota accesa (l'orologio alle 21), i tre entrano nel viale
  sh(FM[0], FM[1], 'F', C_([3.0, 7.4, 8.8], [0.0, 0.6, -8], 52), C_([-1.5, 8.5, 5.5], [5.0, 1.0, -12], 52), io, (t) => {
    fieraSera(t);
    for (const [n, dx, rit] of [['liscio', -0.4, 0], ['tu', 0.0, 0.12], ['biondo', 0.42, 0.24]]) {
      const k = clamp((t - FM[0] - rit) / (FM[1] - FM[0])), z = lerp(-0.6, -3.4, k);
      sta(n, F.scene, 0.25 + dx, 0, z, PI, { faccia: ride(n, t), gambe: passo(P[n], t * 2.2 + rit * 3), braccia: bracciaPasso(t * 2.2 + rit * 3) });
    }
  });
  // 2) gli autoscontri visti dalla parte del biondo: tu che arriva ridendo e gli va addosso, il liscio che gira dietro, le scintille sulla rete
  sh(FM[1], FM[2], 'F', C_(AU(2.2, 1.35, 1.6), AU(-0.9, 0.55, 0.35), 44), C_(AU(2.05, 1.32, 1.52), AU(-0.85, 0.55, 0.35), 43), io, (t) => {
    fieraSera(t); const [ro, gi, bl] = F.macchinine, k = clamp((t - FM[1]) / (e.crash - FM[1])), dopo = Math.max(0, t - e.crash), rimb = 0.18 * (1 - Math.exp(-dopo * 9));
    ro.g.position.set(lerp(-2.3, -0.62, k * k) - rimb, 0.12, 0.42); ro.g.rotation.set(0, PI / 2 + (dopo > 0 ? 0.25 * Math.exp(-dopo * 5) * Math.sin(dopo * 30) : 0), 0);
    gi.g.position.set(0.55 + rimb * 0.8, 0.12, 0.46); gi.g.rotation.set(0, -PI / 2 + (dopo > 0 ? -0.2 * Math.exp(-dopo * 5) : 0), 0);
    bl.g.position.set(-2.4 + Math.sin(t * 1.3) * 0.6, 0.12, -1.7); bl.g.rotation.set(0, 1.2 + t * 0.6, 0);
    const colpo = dopo > 0 && dopo < 0.45;
    for (const [n, m] of [['tu', ro], ['biondo', gi], ['liscio', bl]]) {
      siede(n, m.g, 0, -0.12, { faccia: faccia(n, t, colpo ? { occhi: 'spalancati', bocca: 'urlo' } : { occhi: 'felici', bocca: 'aperta' }), testa: colpo ? [-0.15, 0, 0.1] : [0, 0, 0],
        braccia: { S: { gomito: [-0.02, -0.02, 0.14], mano: [-0.1, 0.08, 0.3], forma: 'presa', giro: 0.4 }, D: { gomito: [-0.02, -0.02, 0.14], mano: [-0.1, 0.08, 0.3], forma: 'presa', giro: -0.4 } } }, 0.3);
    }
    for (const m of F.macchinine) m.scint.visible = M.hash01(Math.floor(t * 24) + m.base[0] * 9, 3) > 0.45 || (colpo && m !== bl);
  });
  // 3) la ruota panoramica: la camera davanti alla navicella che sale (le facce dei tre), la ruota accesa dietro;
  //    seduti più in alto della panca, se no i piedi del biondo bucano il fondo della navicella
  const NAV = 6;
  const navP = (t, x, y, z) => { const R_ = F.ruota, b = R_.navicelle[NAV].a0 + R_.ang(t); return [R_.RU.position.x + Math.cos(b) * R_.RR + x, R_.HUB + Math.sin(b) * R_.RR - 1.95 + y, R_.RU.position.z + z]; };
  sh(FM[2], FM[3], 'F', C_(navP(FM[2], 0.1, 0.85, 2.9), [0, 0, 0], 58), C_(navP(FM[3], 0.45, 1.2, 2.35), [0, 0, 0], 55), io, (t) => {
    fieraSera(t); F.ruota.posa(t); const nav = F.ruota.navicelle[NAV].n;
    for (const [n, x] of [['biondo', -0.36], ['tu', 0.0], ['liscio', 0.36]]) siede(n, nav, x, -0.24, { faccia: ride(n, t), testa: ondeggia(t, x * 9), braccia: n === 'tu' ? {} : braccia_su(t, x * 5) }, 0.27 + P[n].S.seduto.fondo);
  }, { segui: () => { const n = F.ruota.navicelle[NAV].n; n.updateMatrixWorld(true); return n.localToWorld(V(0, 1.0, 0)).toArray(); } });
  // 4) il punching ball visto davanti al biondo (la sua faccia mentre tira, gli altri due dietro che esultano) e il tiro a segno visto da
  //    dentro il banco (il liscio che mira verso di noi, gli altri due dietro); il punteggio e la bottiglia rotta restano fuori: non si spiega il gioco
  const pugno = (t) => {
    const tp = e.pugno, cari = sm(FM[3] - 0.1, tp - 0.08, t), tira = sm(tp - 0.08, tp, t), torna = sm(tp + 0.35, tp + 0.8, t);
    const avanti = tira * (1 - torna), dietro = cari * (1 - tira);
    sta('biondo', F.scene, ...PBw(0.02, 0, 0.72), PI, { faccia: faccia('biondo', t, { occhi: avanti > 0.5 ? 'chiusi' : 'punto', sopracciglia: 'giu', bocca: avanti > 0.3 ? 'urlo' : 'ghigno' }),
      chino: [0.12 * avanti - 0.06 * dietro, 0], braccia: { D: { gomito: [0.04, -0.03, -0.06 * dietro + 0.14 * avanti], mano: [-0.02, 0.0, -0.12 * dietro + 0.25 * avanti], forma: 'pugno', giro: -1.2 }, S: { gomito: [0.06, -0.05, 0.06], mano: [-0.02, 0.02, 0.12], forma: 'pugno' } } });
    const colpo = Math.max(0, t - tp); F.PB.braccio.rotation.x = colpo > 0 ? -1.3 * Math.exp(-colpo * 2.2) * Math.cos(colpo * 4) : 0;
    const n = t < tp ? 0 : Math.min(999, 999 * E.outCubic(clamp((t - tp) / 0.5)));
    D.punteggio(F.PB.display.tela.getContext('2d'), 512, 256, n); F.PB.display.tex.needsUpdate = true;
    const tifo = sm(tp + 0.15, tp + 0.35, t);
    sta('tu', F.scene, ...PBw(-0.95, 0, 1.05), PI - 0.5, { faccia: faccia('tu', t, { occhi: tifo > 0.5 ? 'felici' : 'punto', bocca: tifo > 0.5 ? 'aperta' : 'sorriso' }), braccia: tifo > 0 ? braccia_su(t) : {} });
    sta('liscio', F.scene, ...PBw(-0.37, 0, 1.53), PI + 0.2, { faccia: faccia('liscio', t, { occhi: tifo > 0.5 ? 'felici' : 'punto', bocca: tifo > 0.5 ? 'aperta' : 'sorriso' }), braccia: tifo > 0 ? braccia_su(t, 2) : {} });
  };
  const liscioSpara = (t) => {
    const li = sta('liscio', F.scene, ...TSw(0.03, 0, 0.62), PI, { faccia: faccia('liscio', t, { occhi: 'piccoli', sopracciglia: 'giu', bocca: t > e.sparo + 0.1 ? 'aperta' : 'piatta' }), testa: [0.08, 0.05, 0.12],
      braccia: { D: { gomito: [0.03, -0.06, 0.12], mano: [-0.08, 0.05, 0.25], forma: 'presa', giro: -1.0 }, S: { gomito: [-0.06, -0.05, 0.2], mano: [-0.22, 0.07, 0.42], forma: 'presa', giro: 1.0 } } });
    const fu = F.TS.fucile; li.g.add(fu); fu.visible = true; fu.scale.setScalar(0.6); const rin = t > e.sparo ? 0.12 * Math.exp(-(t - e.sparo) * 12) : 0;
    fu.position.set(0.07, 0.6, 0.27 - rin * 0.3); fu.rotation.set(-0.02 - rin, 0, 0);
    F.TS.lampo.visible = t > e.sparo && t < e.sparo + 0.06; if (F.TS.lampo.visible) F.TS.lampo.position.copy(li.g.localToWorld(V(0.07, 0.6, 0.27 + 0.62 * 0.6)));
    const b = F.TS.bottiglie[17], rotta = t > e.sparo + 0.05; b.visible = !rotta; F.TS.g.updateMatrixWorld(true);
    F.TS.cocci.forEach((c, i) => { c.m.visible = rotta && t < e.sparo + 1.6; if (!c.m.visible) return; const d = t - e.sparo - 0.05; c.m.position.set(b.position.x + c.v.x * d * 0.4, b.position.y + 0.14 + c.v.y * d - 4.9 * d * d * 0.6, b.position.z + c.v.z * d * 0.5); c.m.rotation.set(c.w.x * d, c.w.y * d, c.w.z * d); if (c.m.position.y < 1.06 && c.m.position.z > -0.5) c.m.visible = false; });
  };
  sh(FM[3], FM[3] + 0.85, 'F', C_(PBw(1.4, 1.15, -0.4), PBw(-0.4, 0.6, 1.1), 54), C_(PBw(1.25, 1.12, -0.25), PBw(-0.4, 0.6, 1.1), 52), io, (t) => { fieraSera(t); pugno(t); }, { scuoti: [e.pugno, 0.25, 0.03] });
  sh(FM[3] + 0.85, FM[4], 'F', C_(TSw(0.1, 0.9, -0.5), TSw(-0.35, 0.78, 1.1), 60), C_(TSw(0.08, 0.89, -0.45), TSw(-0.35, 0.78, 1.1), 58), io, (t) => {
    fieraSera(t); liscioSpara(t);
    const tifo = sm(e.sparo + 0.1, e.sparo + 0.3, t);
    sta('tu', F.scene, ...TSw(-0.75, 0, 1.0), PI + 0.4, { faccia: faccia('tu', t, { occhi: tifo > 0.5 ? 'felici' : 'punto', bocca: tifo > 0.5 ? 'aperta' : 'sorriso' }), braccia: tifo > 0 ? braccia_su(t) : {} });
    sta('biondo', F.scene, ...TSw(-0.45, 0, 1.3), PI + 0.3, { faccia: faccia('biondo', t, { occhi: tifo > 0.5 ? 'felici' : 'punto', bocca: tifo > 0.5 ? 'aperta' : 'ghigno' }), braccia: tifo > 0 ? braccia_su(t, 1) : {} });
  }, { scuoti: [e.sparo + 0.05, 0.2, 0.015] });
  // 5) i cerchietti visti da dietro il tavolo: i vasi davanti, tu lancia, il cerchietto arriva verso la camera e si infila nel vaso, esultano tutti e tre
  const VASO = () => F.CE.vasi[7].position, partenza = () => V(...CEr(0.06, 0.55, 0.3));
  const anello = (t) => {
    const a = F.CE.anello; a.visible = true; const v = CEw(VASO().x, 0.9 + 0.352, VASO().z), p0 = partenza();
    if (t < e.lancio) { const tu = P.tu; tu.g.updateMatrixWorld(true); a.position.copy(tu.g.localToWorld(V(0.17, 0.42 + 0.1 * sm(FM[4] - 0.1, e.lancio, t), 0.08))); a.rotation.set(PI / 2, 0, 0.3); return; }
    const k = clamp((t - e.lancio) / (e.atterra - e.lancio));
    if (k < 1) { a.position.copy(p0.clone().lerp(v, k).add(V(0, 0.3 * 4 * k * (1 - k), 0))); a.rotation.set(PI / 2 + 0.25 * Math.sin(k * 3), 0, t * 6); return; }
    const d = t - e.atterra, giu = Math.min(0.05, d * 0.3); a.position.copy(v).add(V(0.008 * Math.exp(-d * 6) * Math.sin(d * 40), -giu, 0)); a.rotation.set(PI / 2 + 0.12 * Math.exp(-d * 5) * Math.sin(d * 30), 0, 0);
  };
  sh(FM[4], FM[5], 'F', C_(CEr(0.1, 0.95, -1.45), CEr(-0.38, 0.72, 0.6), 54), C_(CEr(0.0, 0.92, -1.3), CEr(-0.38, 0.72, 0.6), 52), io, (t) => {
    fieraSera(t); anello(t); const v = F.CE.vasi[7]; v.rotation.z = t > e.atterra ? 0.06 * Math.exp(-(t - e.atterra) * 4) * Math.sin((t - e.atterra) * 22) : 0;
    const k = sm(FM[4] - 0.1, e.lancio - 0.05, t), via = sm(e.lancio - 0.05, e.lancio + 0.12, t), festa = sm(e.atterra + 0.1, e.atterra + 0.3, t);
    sta('tu', F.scene, ...CEr(0.02, 0, 0.45), PI - 0.6 * festa, { faccia: faccia('tu', t, festa > 0.5 ? { occhi: 'felici', bocca: 'aperta' } : { occhi: 'punto', sopracciglia: 'giu', bocca: 'piatta', guarda: [0, -0.3] }),
      braccia: festa > 0 ? braccia_su(t) : { D: { gomito: [0.05, -0.02 + 0.05 * k, -0.05 * k + 0.12 * via], mano: [0.01, 0.06 + 0.1 * k - 0.04 * via, -0.1 * k + 0.3 * via], forma: via > 0.6 ? 'aperta' : 'presa' } } });
    sta('biondo', F.scene, ...CEr(-0.38, 0, 0.78), PI + 0.3 - 0.5 * festa, { faccia: faccia('biondo', t, festa > 0.5 ? { occhi: 'felici', bocca: 'aperta' } : { occhi: 'punto', bocca: 'sorriso' }), braccia: festa > 0 ? braccia_su(t, 1) : {} });
    sta('liscio', F.scene, ...CEr(-0.72, 0, 0.55), PI + 0.5 - 0.5 * festa, { faccia: faccia('liscio', t, festa > 0.5 ? { occhi: 'felici', bocca: 'aperta' } : { occhi: 'punto', bocca: 'sorriso' }), braccia: festa > 0 ? braccia_su(t, 2) : {} });
  });
  // «Ehi! Like e iscriviti!»: il biondo davanti alla camera, gli altri due che esultano dietro
  sh(R(7) - 0.25, R(8) - 0.15, 'F', C_(CEr(0.37, 0.92, 2.35), CEr(0.35, 0.8, 0.75), 34), C_(CEr(0.37, 0.9, 2.0), CEr(0.35, 0.8, 0.75), 34), io, (t) => {
    fieraSera(t); F.CE.anello.visible = true; F.CE.anello.position.copy(CEw(VASO().x, 0.9 + 0.352, VASO().z)).add(V(0, -0.05, 0)); F.CE.anello.rotation.set(PI / 2, 0, 0);
    const p = parla('biondo', t), clic = t > e.like + 0.3;
    sta('biondo', F.scene, ...CEr(0.35, 0, 0.75), 0, { faccia: faccia('biondo', t, { occhi: p ? 'felici' : 'punto', bocca: p ? bocca(t) : 'ghigno' }), testa: [0.05 * Math.sin(t * 3), 0.1 * Math.sin(t * 2), 0.1],
      braccia: { D: { gomito: [0.1, 0.08, 0.04], mano: [0.13 + 0.04 * Math.sin(t * 11), 0.25, 0.06] }, S: clic ? { gomito: [0.02, -0.04, 0.12], mano: [-0.06, 0.06, 0.24], forma: 'indice', giro: 1.2 } : {} } });
    sta('tu', F.scene, ...CEr(-0.2, 0, 0.35), 0.25, { faccia: faccia('tu', t, { occhi: 'felici', bocca: 'aperta' }), braccia: { S: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27 + 0.03 * Math.sin(t * 12), 0] }, D: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27 + 0.03 * Math.sin(t * 12 + 1), 0] } } });
    sta('liscio', F.scene, ...CEr(0.85, 0, 0.3), -0.25, { faccia: faccia('liscio', t, { occhi: 'felici', bocca: 'aperta' }), braccia: { D: { gomito: [0.08, 0.1, 0], mano: [0.1, 0.26 + 0.03 * Math.sin(t * 10), 0] } } });
  }, { like: true });
  // il tempo vola: l'orologio sull'arco corre, le luci lampeggiano, i tre passano veloci davanti
  const oreDi = (t) => 21 + 7 * E.inCubic(clamp((t - (R(8) - 0.15)) / (e.quattro - 0.02 - (R(8) - 0.15))));
  const orologio = (t) => { D.quadrante(F.orologio.tela.getContext('2d'), 512, oreDi(t)); F.orologio.tex.needsUpdate = true; };
  sh(R(8) - 0.15, R(9) - 0.15, 'F', C_([0.3, 1.6, -7.2], [0, 4.9, 0], 42), C_([0.15, 2.2, -5.0], [0, 5.5, 0], 38), io, (t) => {
    const k = (t - R(8)) * 3; F.luci(t, 0); F.bArco.accendi((i) => (M.hash01(i + Math.floor(t * 8) * 31, 4) > 0.3 ? 1 : 0.1)); orologio(t);
    for (const [n, dz, ritardo] of [['liscio', 0.0, 0], ['tu', 0.45, 0.1], ['biondo', 0.9, 0.2]]) {
      const ph = ((t - R(8) - ritardo) * 1.6) % 1.4, x = lerp(-3.5, 3.5, clamp(ph / 0.9));
      const p = sta(n, F.scene, x, 0, -3.4 - dz, PI / 2, { faccia: faccia(n, t, { occhi: 'felici', bocca: 'aperta' }), gambe: passo(P[n], t * 3.2 + dz), braccia: bracciaPasso(t * 3.2 + dz) });
      p.g.visible = ph < 0.9;
    }
  });
  sh(R(9) - 0.15, e.quattro - 0.05, 'F', C_([0, 4.5, -2.9], [0, 6.0, 0], 36), C_([0, 4.8, -2.5], [0, 6.0, 0], 34), io, (t) => { F.luci(t, 0); orologio(t); });
  sh(e.quattro - 0.05, R(10) - 0.15, 'F', C_([0, 4.8, -2.5], [0, 6.0, 0], 34), C_([0, 5.55, -1.3], [0, 6.0, 0], 28), scatto, (t) => {
    const k = sm(e.quattro + 0.3, R(10) - 0.2, t); F.luci(t, k * 0.8); F.bArco.accendi((i) => (i / 144 < 1 - k ? 1 : 0.06)); orologio(t); }, { scuoti: [e.quattro, 0.2, 0.02], veloce: true });
  // non volete chiamare il vostro tassista: il telefono col pollice sopra il tasto verde, poi le facce dispiaciute
  const tre4 = (t, o = {}) => {
    const y = 0, z = -1.4;
    sta('tu', F.scene, 0.0, y, z, 0, { faccia: faccia('tu', t, o.tuF || { sopracciglia: 'preoccupate', bocca: 'triste' }), testa: o.tuT || [0, 0, 0], braccia: o.tuB || {} });
    sta('liscio', F.scene, -0.5, y, z + 0.15, 0.4, { faccia: faccia('liscio', t, { sopracciglia: 'preoccupate', bocca: 'triste' }), testa: [0, 0.25 * Math.sin(t * 6) * (t > e.e10 ? 1 : 0), 0] });
    sta('biondo', F.scene, 0.52, y, z + 0.12, -0.4, { faccia: faccia('biondo', t, { sopracciglia: 'preoccupate', bocca: 'triste' }), testa: [0.1, 0, 0.1] });
  };
  sh(R(10) - 0.15, e.e10 - 0.15, 'F', C_([0.02, 0.76, -1.3], [0.06, 0.52, -1.2], 46), C_([0.02, 0.75, -1.29], [0.06, 0.52, -1.2], 42), io, (t) => {
    F.luci(t, 0.7); tre4(t, { tuB: braccioTel, tuT: [0.35, 0, 0], tuF: { occhi: 'punto', sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [0, 0.6] } });
    const tu = P.tu; tu.g.add(TEL.g); TEL.g.visible = true; TEL.g.position.set(0.06, 0.545, 0.2); TEL.g.rotation.set(1.0, PI, 0); TEL.g.scale.setScalar(1.5); tu.testa.visible = false;
    TEL.disegna({ chiama: 0, pollice: [0.5 + 0.05 * Math.sin(t * 5), 0.84 - 0.04 * Math.sin(t * 3)] }); });
  sh(e.e10 - 0.15, e.vi10 - 0.12, 'F', C_([0.0, 0.95, 0.15], [0, 0.8, -1.35], 38), C_([0.0, 0.93, -0.1], [0, 0.8, -1.35], 36), io, (t) => { F.luci(t, 0.7); tre4(t); });
  // il vecchio tassista che dorme
  sh(e.vi10 - 0.12, R(11) - 0.15, 'L', C_([0.75, 1.15, 0.6], [0.0, 0.55, -0.48], 40), C_([0.55, 1.0, 0.35], [0.0, 0.55, -0.5], 38), io, (t) => {
    const v = sta('vecchio', L.scene, 0, 0.6 - 0.76, -0.52, 0, { faccia: { occhi: 'chiusi', sopracciglia: 'su', colSopr: '#E8E6E0', bocca: Math.sin(t * 2.2) > 0 ? 'aperta' : 'piatta', boccaW: 40, baffi: '#F2F0EA', occhiali: false }, testa: [-PI / 2 + 0.25, 0, 0] });
    v.g.traverse((o) => { if (o.isMesh) o.visible = true; }); for (const ch of v.g.children) if (ch !== v.busto) ch.visible = false;
    v.busto.children[0].children.forEach((ch) => { ch.visible = ch === v.testa; });
  }, { zzz: true });

  // ================================================================ 3. il posteggio dei taxi alle 4
  const notteF = (t) => { F.luci(t, 1); for (const x of TP) x.segno.accesa(0); T.segno.accesa(1); D.quadrante(F.orologio.tela.getContext('2d'), 512, 28.0); F.orologio.tex.needsUpdate = true; };   // alle 4 l'orologio dell'arco segna le 4
  const camminano = (t, t0, da, a, dur) => {
    const k = clamp((t - t0) / dur);
    for (const [n, dx, ritardo] of [['liscio', -0.45, 0], ['tu', 0.0, 0.15], ['biondo', 0.45, 0.3]]) {
      const kk = clamp(k - ritardo / dur), x = lerp(da[0], a[0], kk) + dx, z = lerp(da[1], a[1], kk), muove = kk > 0 && kk < 1;
      sta(n, F.scene, x, z > 0.6 ? 0.12 : 0, z, Math.atan2(a[0] - da[0], a[1] - da[1]), { faccia: faccia(n, t, { occhi: 'punto', bocca: 'sorriso' }), gambe: muove ? passo(P[n], t * 2.1 + ritardo * 3) : null, braccia: muove ? bracciaPasso(t * 2.1 + ritardo * 3) : {} });
    }
  };
  sh(R(11) - 0.15, R(12) - 0.15, 'F', C_([-6.5, 1.75, 10.8], [-0.5, 1.1, 3.2], 40), C_([-3.5, 1.7, 11.0], [1.2, 1.1, 3.4], 40), io, (t) => {
    notteF(t); camminano(t, R(11), [0.2, -1.2], [1.2, 2.0], 3.6); tassistaFuori(t, 'aspetta'); });
  sh(R(12) - 0.15, e.subito - 0.12, 'F', C_([-1.2, 1.45, 0.4], [2.2, 1.0, 4.0], 40), C_([-0.9, 1.42, 0.55], [2.3, 1.0, 4.0], 40), io, (t) => {
    notteF(t); camminano(t, R(11), [0.2, -1.2], [1.2, 2.0], 3.6); tassistaFuori(t, 'aspetta'); });
  sh(e.subito - 0.12, R(13) - 0.15, 'F', C_([-0.9, 1.42, 0.55], [2.3, 1, 4], 40), C_([2.55, 1, 1.45], [2.85, 0.88, 3], 36), scatto, (t) => {
    notteF(t); tassistaFuori(t, 'saluta'); }, { veloce: true });
  // il tassista: simpaticissimo, sorride, sorride tanto, forse troppo
  sh(R(13) - 0.15, R(14) - 0.1, 'F', C_([2.75, 0.98, 1.6], [2.9, 0.82, 3], 34), C_([2.78, 0.98, 1.85], [2.9, 0.85, 3], 34), io, (t) => { notteF(t); tassistaFuori(t, 'saluta'); });
  sh(R(14) - 0.1, R(15) - 0.1, 'F', C_([2.88, 1, 2.15], [2.9, 0.95, 3], 30), C_([2.88, 0.99, 2.25], [2.9, 0.95, 3], 30), io, (t) => { notteF(t); tassistaFuori(t, 'sorride'); });
  sh(R(15) - 0.1, R(16) - 0.1, 'F', C_([2.89, 0.96, 2.37], [2.9, 0.9, 3], 30), C_([2.9, 0.94, 2.51], [2.9, 0.88, 3], 28), io, (t) => { notteF(t); tassistaFuori(t, 'sorride'); });
  sh(R(16) - 0.1, R(17) - 0.2, 'F', C_([2.9, 0.92, 2.28], [2.9, 0.905, 3], 33, 0.0), C_([2.9, 0.92, 2.4], [2.9, 0.905, 3], 30, 0.14), io, (t) => { notteF(t); tassistaFuori(t, 'troppo'); }, { buio: 0.45 });
  // quanto viene fino a casa nostra? (il liscio) — lui ve lo dice sottovoce — bsbsbs — è praticamente un giro gratis
  const treDavanti = (t, o = {}) => {
    const z = 2.2;
    for (const [n, x] of [['biondo', 2.12], ['tu', 2.5], ['liscio', 2.92]]) {
      const pp = parla(n, t), fx = (o.f && o.f[n]) || { occhi: 'punto', bocca: pp ? bocca(t) : 'sorriso' };
      sta(n, F.scene, x, 0.12, z, n === 'liscio' && o.chinoL ? 0 : 0.0, { faccia: faccia(n, t, fx), chino: n === 'liscio' && o.chinoL ? [o.chinoL, -0.05] : [0, 0], testa: (o.testa && o.testa[n]) || ondeggia(t, x), braccia: (o.br && o.br[n]) || {} });
    }
  };
  sh(R(17) - 0.2, R(18) - 0.2, 'F', C_([3.35, 1.02, 3.45], [2.92, 0.86, 2.2], 36), C_([3.32, 1.0, 3.38], [2.92, 0.86, 2.2], 34), io, (t) => {
    notteF(t); tassistaFuori(t, 'ascolta'); treDavanti(t, { br: { liscio: { D: { gomito: [0.06, -0.04, 0.08], mano: [0.02, 0.06, 0.16] } } } }); });
  sh(R(18) - 0.2, R(19) - 0.05, 'F', C_([5.6, 0.95, 2.48], [2.92, 0.86, 2.48], 38), C_([5.35, 0.95, 2.48], [2.92, 0.87, 2.48], 36), io, (t) => {
    notteF(t); tassistaFuori(t, 'sussurra', sm(R(18), R(19) - 0.3, t)); treDavanti(t, { chinoL: 0.12 * sm(R(18), R(19), t) }); });
  sh(R(19) - 0.05, R(20) - 0.25, 'F', C_([4.15, 0.92, 2.45], [2.92, 0.88, 2.45], 40), C_([4.05, 0.92, 2.45], [2.92, 0.88, 2.45], 36), io, (t) => {
    notteF(t); tassistaFuori(t, 'sussurra', 1); const k = sm(RF(19) - 0.2, RF(19) + 0.2, t);
    treDavanti(t, { chinoL: 0.12, f: { liscio: { occhi: k > 0.5 ? 'spalancati' : 'punto', bocca: k > 0.5 ? 'aperta' : 'piatta' } } }); });
  sh(R(20) - 0.25, R(21) - 0.2, 'F', C_([2.42, 0.94, 3.5], [2.52, 0.86, 2.15], 38), C_([2.44, 0.93, 3.33], [2.52, 0.86, 2.15], 36), io, (t) => {
    notteF(t); tassistaFuori(t, 'sorride'); const g = t > e.gratis - 0.05;
    const fx = g ? { occhi: 'felici', bocca: 'aperta' } : { occhi: 'spalancati', bocca: 'aperta' };
    treDavanti(t, { f: { tu: fx, liscio: fx, biondo: fx }, br: g ? { tu: { S: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27, 0] }, D: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27, 0] } }, biondo: { D: { gomito: [0.08, 0.1, 0], mano: [0.08, 0.27, 0] } } } : {} });
  }, { stelline: true });
  // mentre aprite le portiere il tassista si guarda intorno: è agitato, ma continua a sorridere
  sh(R(21) - 0.2, e.tass21 - 0.12, 'F', C_([3.95, 1.2, 1.2], [2.0, 0.8, 3.7], 44), C_([3.85, 1.18, 1.3], [2.0, 0.8, 3.7], 44), io, (t) => {
    notteF(t); const k = sm(R(21) + 0.2, R(21) + 0.9, t); T.porte.PD.apri(k); T.porte.AD.apri(k * 0.9);
    sta('tu', F.scene, 2.62, 0.12, 3.05, -0.25, { faccia: faccia('tu', t, { occhi: 'felici', bocca: 'sorriso' }), braccia: { S: { gomito: [-0.02, -0.06, 0.1], mano: [-0.06, 0.0, 0.2 + 0.1 * k], forma: 'presa' } } });
    sta('biondo', F.scene, 3.25, 0.12, 2.75, -0.5, { faccia: faccia('biondo', t, { occhi: 'felici', bocca: 'sorriso' }) });
    sta('liscio', F.scene, 1.55, 0.12, 3.05, 0.2, { faccia: faccia('liscio', t, { occhi: 'felici', bocca: 'sorriso' }), braccia: { D: { gomito: [-0.02, -0.06, 0.1], mano: [-0.06, 0.0, 0.2 + 0.1 * k], forma: 'presa' } } });
    tassistaFuori(t, 'portiera'); });
  sh(e.tass21 - 0.12, R(22) - 0.12, 'F', C_([0.9, 1.0, 7.9], [1.55, 0.92, 5.35], 38), C_([1.0, 0.98, 7.6], [1.55, 0.92, 5.35], 36), io, (t) => {
    notteF(t); T.porte.PD.apri(1); T.porte.AD.apri(0.9); tassistaFuori(t, 'guarda'); });
  sh(R(22) - 0.12, R(23) - 0.1, 'F', C_([1.48, 0.84, 6.5], [1.56, 0.8, 5.45], 36), C_([1.5, 0.84, 6.42], [1.56, 0.8, 5.45], 34), io, (t) => {
    notteF(t); T.porte.PD.apri(1); tassistaFuori(t, 'agitato'); });
  sh(R(23) - 0.1, R(24) - 0.15, 'F', C_([1.54, 0.83, 6.42], [1.56, 0.8, 5.45], 34), C_([1.55, 0.83, 6.32], [1.56, 0.8, 5.45], 32), io, (t) => {
    notteF(t); T.porte.PD.apri(1); tassistaFuori(t, 'agitato'); });

  // ================================================================ 4. dentro il taxi, al posteggio
  const IN = { rif: () => T.corpo };
  const dentro = (t, o = {}) => {
    notteF(t); T.plafo.intensity = 0.12 * (o.plafo ?? 0); T.navLuce.intensity = 0.2;
    const tf = o.f || {};
    siede('tassista', T.corpo, 0.36, 0.38, { faccia: faccia('tassista', t, tf.tassista || { bocca: parla('tassista', t) ? bocca(t, 'aperta', 'sorrisone') : 'sorrisone' }), testa: o.tT || [0, 0, 0], ry: o.tRy || 0,
      braccia: o.tB || { S: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: 0.3 }, D: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: -0.3 } } });
    siede('liscio', T.corpo, -0.36, 0.2, { faccia: faccia('liscio', t, tf.liscio || { bocca: parla('liscio', t) ? bocca(t) : 'sorriso' }), testa: o.lT || [0, 0, 0], ry: o.lRy || 0, braccia: o.lB || {} });
    siede('biondo', T.corpo, o.enorme ? 0.44 : 0.4, -0.68, { faccia: faccia('biondo', t, tf.biondo || { bocca: parla('biondo', t) ? bocca(t) : 'sorriso' }), testa: o.bT || [0, 0, 0], braccia: o.bB || {} });
    const tu = siede('tu', T.corpo, o.enorme ? 0.03 : -0.4, -0.68, { faccia: faccia('tu', t, tf.tu || { bocca: parla('tu', t) ? bocca(t) : 'sorriso' }), testa: o.tuT || [0, 0, 0], braccia: o.tuB || {} });
    if (o.enorme) { tu.g.scale.set(o.schiaccia ?? 0.8, 1, 1); siede('enorme', T.corpo, -0.4, -0.64, { faccia: faccia('enorme', t, tf.enorme || {}), testa: o.eT || [0, 0, 0.08], chino: [0.04, 0.0], braccia: o.eB || { S: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 }, D: { gomito: [0.03, -0.2, 0.1], mano: [-0.08, -0.386, 0.27], giro: -1.4 } } });
      P.enorme.pezzi.scarpaS.visible = P.enorme.pezzi.scarpaD.visible = false; }
  };
  sh(R(24) - 0.15, R(25) - 0.15, 'F', C_([0.0, 1.3, 0.55], [0, 0.92, -0.68], 72), C_([0.0, 1.29, 0.5], [0, 0.92, -0.68], 70), io, (t) => {
    dentro(t, { plafo: 4, f: { tu: { occhi: 'felici', bocca: 'aperta' }, biondo: { occhi: 'felici', bocca: 'aperta' }, liscio: { occhi: 'felici', bocca: 'aperta' } } }); }, IN);
  sh(R(25) - 0.15, R(26) - 0.15, 'F', C_([-0.16, 1.04, 0.5], [-0.2, 0.9, 0.82], 30), C_([-0.19, 0.97, 0.66], [-0.2, 0.9, 0.82], 26), io, (t) => { dentro(t, { plafo: 2 }); }, { ...IN, buio: 0.25 });
  // qualcuno bussa al finestrino: tre colpi del pugno enorme sul vetro di tu
  const enormeFuori = (t, o = {}) => {
    const pz = o.dove || [-1.0, 0.0, -0.45], en = sta('enorme', T.corpo, ...pz, o.ry ?? -PI / 2, { faccia: faccia('enorme', t, o.f || { bocca: parla('enorme', t) ? bocca(t, 'aperta', 'piatta') : 'piatta' }), chino: o.chino || [0, 0], testa: o.testa || [0, 0, 0], braccia: o.br || {} });
    return en;
  };
  sh(R(26) - 0.15, R(27) - 0.12, 'F', C_([0.27, 1.12, -0.42], [-0.55, 1.02, -0.56], 50), C_([0.22, 1.11, -0.44], [-0.55, 1.02, -0.56], 48), io, (t) => {
    const salto = e.colpi.some((c) => t > c && t < c + 0.15), dopo = t > e.colpi[0];
    dentro(t, { plafo: 2, f: { tu: dopo ? { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } : { occhi: 'felici', bocca: 'sorriso' } }, tuT: dopo ? [0, -0.9, 0] : [0, 0, 0] });
    if (salto) P.tu.g.position.y += 0.02;
    const colpo = e.colpi.reduce((a, c) => a + (t > c - 0.12 && t < c + 0.12 ? Math.cos(((t - c) / 0.12) * PI / 2) : 0), 0);
    enormeFuori(t, { dove: [-1.12, 0.12, -0.42], ry: PI / 2, br: { D: { gomito: [0.02, 0.05, 0.15], mano: [-0.02, 0.18 - 0.0, 0.28 + 0.06 * colpo], forma: 'pugno', giro: -1.5 } } });
    T.porte.PD.cern.position.x = -0.75 + (colpo > 0.6 ? 0.004 * Math.sin(t * 90) : 0);
  }, { ...IN, scuoti: [e.colpi[0], 0.9, 0.012] });
  // è un uomo enorme: da dietro, alto come il taxi (controluce del lampione); poi la sua faccia al finestrino
  sh(R(27) - 0.12, w('uomo', 27) + 0.05, 'F', C_([3.55, 0.42, 1.35], [2.45, 1.25, 3.3], 44), C_([3.45, 0.4, 1.55], [2.45, 1.3, 3.3], 44), io, (t) => {
    dentro(t, { plafo: 0.3 }); enormeFuori(t, { dove: [-1.12, 0.12, -0.42], ry: PI / 2, chino: [0.1, 0] }); }, {});
  sh(w('uomo', 27) + 0.05, R(28) - 0.2, 'F', C_([-0.44, 0.99, -0.58], [-1.0, 1.2, -0.4], 56), C_([-0.46, 0.99, -0.57], [-1.0, 1.22, -0.4], 50), io, (t) => {
    dentro(t, { plafo: 1, f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } }, tuT: [0, -0.9, 0] }); P.tu.testa.visible = false;
    enormeFuori(t, { dove: [-1.2, 0.12, -0.42], ry: PI / 2, chino: [0.38 * sm(w('uomo', 27), w('enorme', 27) + 0.3, t), 0], f: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta' } });
  }, { ...IN, buio: 0.3 });
  // porta prima me, abito lontano (dal finestrino del liscio, che si tira indietro); cinquanta euro: la banconota passa al tassista
  sh(R(28) - 0.2, e.cinquanta - 0.12, 'F', C_([0.24, 1.12, 0.05], [-0.85, 1.12, 0.42], 48), C_([0.2, 1.12, 0.08], [-0.85, 1.12, 0.42], 46), io, (t) => {
    T.vetro('AD', false);
    dentro(t, { plafo: 2, f: { liscio: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' } }, lT: [0, 0.6, 0.1] });
    P.liscio.posa({ seduto: true, chino: [-0.12, 0.08], faccia: faccia('liscio', t, { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' }), testa: [0, 0.6, 0.1] });
    enormeFuori(t, { dove: [-1.28, 0.12, 0.42], ry: PI / 2, chino: [0.42, 0] });
  }, IN);
  sh(e.cinquanta - 0.12, R(29) - 0.2, 'F', C_([-1.12, 1.3, 0.88], [-0.55, 1.0, 0.46], 38), C_([-1.08, 1.28, 0.84], [-0.55, 1.0, 0.46], 35), io, (t) => {
    T.vetro('AD', false); const k = sm(e.cinquanta + 0.1, e.cinquanta + 0.6, t), presa = t > e.cinquanta + 0.75;
    dentro(t, { plafo: 2, f: { liscio: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata' } } });
    const en = enormeFuori(t, { dove: [-1.28, 0.12, 0.42], ry: PI / 2, chino: [0.42, 0] });
    const pEn = inAuto(lerp(-0.62, -0.48, k), 1.0, 0.46), bEn = verso(en, 'S', pEn);
    en.posa({ faccia: faccia('enorme', t, { bocca: 'piatta' }), chino: [0.42, 0], braccia: { S: { ...bEn, forma: 'presa', giro: 1.6 } } });
    const ta = P.tassista, pTa = inAuto(lerp(0.12, -0.34, sm(e.cinquanta + 0.2, e.cinquanta + 0.75, t)), 0.99, 0.46), bTa = verso(ta, 'D', pTa);
    ta.posa({ seduto: true, faccia: faccia('tassista', t, { occhi: 'felici', bocca: 'sorrisone' }), testa: [0, -0.5, 0], braccia: { S: { gomito: [0.0, -0.06, 0.1], mano: [-0.04, 0.03, 0.21], forma: 'presa', giro: 0.3 }, D: { ...bTa, forma: presa ? 'presa' : 'aperta', giro: -1.4 } } });
    SOLDI.visible = true; T.corpo.add(SOLDI); SOLDI.scale.setScalar(1.8); SOLDI.rotation.set(0.25, -PI / 2, 0.15);
    SOLDI.position.copy(T.corpo.worldToLocal((presa ? pTa : pEn).clone())).add(V(presa ? -0.04 : 0.05, 0.03, 0));
  }, IN);
  // «Per voi è un problema?»: il tassista si gira verso dietro, i soldi in mano
  sh(R(29) - 0.2, R(30) - 0.2, 'F', C_([0.05, 1.08, -0.45], [0.32, 0.98, 0.36], 44), C_([0.07, 1.07, -0.4], [0.32, 0.98, 0.36], 42), io, (t) => {
    dentro(t, { plafo: 2.5, tRy: PI * 0.7, tT: [0, 0.35, 0], tB: { D: { gomito: [0.06, 0.0, 0.08], mano: [0.08, 0.12, 0.14], forma: 'presa', giro: -1.4 } } });
    SOLDI.visible = true; P.tassista.mani.D.add(SOLDI); SOLDI.position.set(0, -0.05, 0.03); SOLDI.rotation.set(0.2, 0, 0.3); SOLDI.scale.setScalar(1);
  }, IN);
  // siete stanchi (tu sbadiglia), siete ingenui, «No, no, tranquillo!»
  sh(R(30) - 0.2, R(31) - 0.15, 'F', C_([-0.2, 1.12, -0.22], [-0.4, 0.98, -0.64], 58), C_([-0.21, 1.11, -0.25], [-0.4, 0.98, -0.64], 55), io, (t) => {
    const s = sm(R(30), R(30) + 0.4, t) * (1 - sm(RF(30) + 0.2, RF(30) + 0.5, t));
    dentro(t, { plafo: 3, f: { tu: s > 0.4 ? { occhi: 'chiusi', bocca: 'urlo', boccaW: 80 } : { occhi: 'chiusi', bocca: 'piatta' }, biondo: { occhi: 'chiusi', bocca: 'piatta' } }, tuT: [-0.25 * s, 0, 0.1],
      tuB: { D: { gomito: [0.04, 0.02, 0.08], mano: [-0.1, 0.18 * s, 0.14], giro: -2.8 } } }); }, IN);
  sh(R(31) - 0.15, R(32) - 0.2, 'F', C_([0.0, 1.3, 0.55], [0, 0.95, -0.68], 66), C_([0.0, 1.29, 0.5], [0, 0.95, -0.68], 62), io, (t) => {
    dentro(t, { plafo: 3, f: { tu: { occhi: 'felici', bocca: 'sorriso', guance: true }, biondo: { occhi: 'felici', bocca: 'sorriso', guance: true } }, tuT: [0, 0, 0.2], bT: [0, 0, -0.2] }); }, IN);
  sh(R(32) - 0.2, R(33) - 0.3, 'F', C_([0.0, 1.3, 0.52], [0, 0.95, -0.68], 68), C_([0.0, 1.29, 0.46], [0, 0.95, -0.68], 64), io, (t) => {
    const no = (s) => ({ S: { gomito: [0.06, 0.0, 0.1], mano: [0.04 + 0.05 * Math.sin(t * 16 + s), 0.12, 0.2], giro: 0 }, D: { gomito: [0.06, 0.0, 0.1], mano: [0.04 + 0.05 * Math.sin(t * 16 + s + 1), 0.12, 0.2], giro: 0 } });
    dentro(t, { plafo: 3, f: { tu: { occhi: 'felici', bocca: parla('tu', t) ? bocca(t) : 'sorriso' }, biondo: { occhi: 'felici', bocca: parla('biondo', t) ? bocca(t) : 'sorriso' }, liscio: { occhi: 'felici', bocca: parla('liscio', t) ? bocca(t) : 'sorriso' } },
      tuB: no(0), bB: no(2), lB: no(4) }); }, IN);
  // l'uomo enorme sale dietro, accanto a te: la portiera, lui che si infila, il taxi che si abbassa; dentro tu schiacciato in mezzo
  sh(R(33) - 0.3, w('dietro', 33) + 0.05, 'F', C_([3.55, 1.25, 0.85], [2.3, 0.95, 3.6], 42), C_([3.45, 1.2, 1.05], [2.3, 0.95, 3.6], 42), io, (t) => {
    const k = sm(R(33) - 0.2, R(33) + 0.3, t), dentroK = sm(R(33) + 0.3, w('dietro', 33), t);
    dentro(t, { plafo: 0.3 }); T.porte.PD.apri(k);
    const en = enormeFuori(t, { dove: [-1.25 + 0.55 * dentroK, 0.12 - 0.12 * dentroK, -0.5], ry: -PI / 2 + PI * 0, chino: [0.55 * dentroK + 0.15, 0] });
    en.g.rotation.y = PI / 2 * (1 - dentroK) + 0 * dentroK; en.g.visible = dentroK < 0.92;
    T.peso(Math.min(1, 1.1 * dentroK), -1);
  }, {});
  const molla = (t, t0) => (t < t0 ? 0 : 1 - Math.exp(-(t - t0) * 5) * Math.cos((t - t0) * 14));
  sh(w('dietro', 33) + 0.05, R(34) - 0.12, 'F', C_([0.0, 1.3, 0.55], [0, 0.95, -0.68], 72), C_([0.0, 1.29, 0.5], [0, 0.95, -0.68], 70), io, (t) => {
    const k = molla(t, w('dietro', 33)); T.peso(k, -1); T.porte.PD.apri(1 - sm(w('accanto', 33) - 0.2, w('accanto', 33) + 0.3, t));
    dentro(t, { plafo: 2.5, enorme: true, schiaccia: 1 - 0.2 * Math.min(1, k), f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: t > w('accanto', 33) }, biondo: { occhi: 'spalancati', bocca: 'ondulata' } } });
  }, { ...IN, scuoti: [w('dietro', 33) + 0.1, 0.3, 0.02] });
  // ti ritrovi schiacciato in mezzo: la telecamera notturna del taxi
  const camNotte = C_([0.0, 1.27, 0.56], [0, 0.86, -0.7], 80);
  sh(R(34) - 0.12, R(35) - 0.12, 'F', camNotte, camNotte, io, (t) => {
    T.peso(1, -1); dentro(t, { plafo: 0, enorme: true, schiaccia: 0.8 + 0.02 * Math.sin(t * 7), f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true }, enorme: { occhi: 'piccoli', bocca: 'piatta' } } }); }, { ...IN, notte: true });
  // ha le mani quasi il triplo delle tue (×3), pronte ad afferrarti
  const maniGinocchia = (t, art) => {
    T.peso(1, -1);
    dentro(t, { plafo: 5, enorme: true, f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } } });
    const giu = art > 0 ? sm(0, 0.4, art) : 0;
    const bTu = verso(P.tu, 'S', inAuto(-0.1, 0.96 - 0.3 * giu, -0.46), 0.12);
    P.tu.posa({ seduto: true, faccia: faccia('tu', t, { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true, guarda: [-0.6, 0] }), testa: [0, -0.3, 0], braccia: { S: { ...bTu, giro: 0.2 } } });
    const bEn = verso(P.enorme, 'D', inAuto(-0.3 + 0.16 * art, 1.0 - 0.04 * art, -0.42), 0.15);
    P.enorme.posa({ seduto: true, chino: [0.04, 0], faccia: faccia('enorme', t, { occhi: 'piccoli', bocca: 'piatta' }), testa: [0, 0, 0.08],
      braccia: { S: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 }, D: { ...bEn, giro: -0.2, forma: art > 0.5 ? 'artiglio' : 'aperta' } } });
  };
  sh(R(35) - 0.12, R(36) - 0.12, 'F', C_([-0.12, 1.1, 0.25], [-0.24, 1.0, -0.45], 48), C_([-0.12, 1.09, 0.18], [-0.24, 1.0, -0.45], 45), io, (t) => maniGinocchia(t, 0), { ...IN, x3: true });
  sh(R(36) - 0.12, R(37) - 0.25, 'F', C_([-0.14, 1.08, 0.12], [-0.16, 1.0, -0.45], 40), C_([-0.14, 1.06, 0.02], [-0.16, 1.0, -0.45], 36), io, (t) => maniGinocchia(t, sm(R(36), RF(36), t)), { ...IN, buio: 0.4 });
  // partite tranquilli: il taxi se ne va dal posteggio
  sh(R(37) - 0.25, R(38) - 0.15, 'F', C_([6.2, 1.05, 1.5], [1.5, 0.9, 4.4], 40), C_([6.0, 1.05, 1.6], [0.5, 0.9, 4.4], 40), io, (t) => {
    const k = Math.max(0, t - R(37) + 0.1); notteF(t); T.peso(1, -1); dentro(t, { enorme: true });
    T.g.position.set(2.0 - 1.4 * k * k, 0, 4.4); T.gira(1.4 * k * k); }, {});

  // ================================================================ 5. in macchina, di notte, verso il capannone
  const guida = (t, o = {}) => {
    T.g.position.set(-1.6, 0, zTaxi(t)); T.g.rotation.set(0, 0, 0); T.gira(zTaxi(t)); T.peso(1, -1); T.segno.accesa(1);
    C.luci(t, 0, zTaxi(t)); C.scene.add(T.g);
    dentro(t, { plafo: 0, enorme: true, ...o });
  };
  const INC = { rif: () => T.corpo };
  sh(R(38) - 0.15, e.navRotta - 0.05, 'C', C_([0.0, 1.15, 0.38], [0.03, 0.96, 0.84], 42), C_([0.0, 1.13, 0.44], [0.03, 0.96, 0.84], 40), io, (t) => {
    const tap = Math.max(0, Math.sin(t * 2 * PI * 4.5)) * (t > e.navScrivi ? 1 : 0), k = sm(R(38) - 0.1, e.navScrivi, t);
    guida(t, { plafo: 1.2, eT: [0.2, 0.3, 0] }); T.navLuce.intensity = 0.12;
    P.enorme.posa({ seduto: true, chino: [0.35 * k, 0], faccia: faccia('enorme', t, { occhi: 'piccoli', bocca: 'piatta', guarda: [0.4, 0.5] }), testa: [0.2, 0.3, 0] });
    const dito = inAuto(lerp(-0.2, -0.01 + 0.012 * Math.sin(t * 7), k), lerp(0.75, 0.925 + 0.01 * Math.cos(t * 5), k), lerp(-0.1, 0.64 - 0.022 * tap, k)), bD = verso(P.enorme, 'D', dito, 0.02);
    P.enorme.posa({ seduto: true, chino: [0.35 * k, 0], faccia: faccia('enorme', t, { occhi: 'piccoli', bocca: 'piatta', guarda: [0.4, 0.5] }), testa: [0.2, 0.3, 0],
      braccia: { D: { ...bD, forma: 'indice', giro: -1.2 }, S: { gomito: [0.02, -0.2, 0.12], mano: [-0.02, -0.33, 0.28], giro: 1.4 } } });
    D.schermoNavigatore(T.nav.tela.getContext('2d'), 640, 400, t, e); T.nav.tex.needsUpdate = true; }, INC);
  sh(e.navRotta - 0.05, R(39) - 0.15, 'C', C_([0.03, 1.06, 0.5], [0.02, 0.96, 0.84], 40), C_([0.03, 1.05, 0.55], [0.02, 0.96, 0.84], 37), io, (t) => {
    guida(t); D.schermoNavigatore(T.nav.tela.getContext('2d'), 640, 400, t, e); T.nav.tex.needsUpdate = true; }, INC);
  // pochi secondi dopo passate davanti a casa vostra (da fuori: il taxi sfreccia davanti alla porta blu; da dentro: vi girate a guardarla)
  sh(R(39) - 0.15, e.passa - 0.05, 'C', C_([-4.3, 0.95, 2.1], [4.8, 1.25, -0.2], 42), C_([-4.2, 0.95, 2.0], [4.8, 1.2, -0.1], 42), io, (t) => { guida(t); C.luci(t, 0, 0); }, { veloce: true });
  sh(e.passa - 0.05, R(40) - 0.15, 'C', C_([-0.2, 1.15, 0.3], [0.3, 0.98, -0.7], 56), C_([-0.22, 1.14, 0.25], [0.3, 0.98, -0.7], 54), io, (t) => {
    const k = sm(e.passa - 0.1, e.passa + 0.9, t); const testa = [0, 1.0 + 1.1 * k, 0];
    guida(t, { tuT: [0, 0.9 + 1.2 * k, 0], bT: [0, 1.0 + 1.2 * k, 0], f: { tu: { sopracciglia: 'preoccupate', bocca: 'ondulata' }, biondo: { sopracciglia: 'preoccupate', bocca: 'ondulata' } } }); }, INC);
  // il tassista non rallenta
  sh(R(40) - 0.15, R(41) - 0.12, 'C', C_([-0.6, 1.08, 0.62], [0.36, 0.97, 0.4], 58), C_([-0.58, 1.07, 0.6], [0.36, 0.97, 0.4], 55), io, (t) => {
    guida(t, { f: { tassista: { occhi: 'felici', bocca: 'sorrisone' } } }); }, INC);
  // vi guardate
  sh(R(41) - 0.12, (R(41) + R(42)) / 2, 'C', C_([0.22, 1.2, -0.08], [0.22, 0.98, -0.68], 74), null, io, (t) => {
    guida(t, { tuT: [0, 0.8, 0], bT: [0, -0.8, 0], f: { tu: { sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [1, 0] }, biondo: { sopracciglia: 'preoccupate', bocca: 'ondulata', guarda: [-1, 0] } } }); }, INC);
  sh((R(41) + R(42)) / 2, R(42) - 0.2, 'C', C_([-0.2, 1.05, -0.25], [-0.36, 0.98, 0.2], 40), null, io, (t) => {
    guida(t, { lRy: 2.4, lT: [0, 0.6, 0], f: { liscio: { sopracciglia: 'preoccupate', bocca: 'ondulata', occhi: 'spalancati' } } }); }, INC);
  // è una fregatura: la telecamera notturna, l'uomo enorme che si gira piano verso di te, lo zoom
  sh(R(42) - 0.2, R(43) - 0.12, 'C', camNotte, C_([-0.1, 1.24, 0.5], [-0.4, 1.12, -0.62], 36), (k) => E.inOutCubic(clamp((k - 0.3) / 0.7)), (t) => {
    const g = sm(e.fregatura - 0.1, e.fregatura + 0.9, t);
    guida(t, { eT: [0.1, 0.95 * g, 0.05], f: { enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', guarda: [g, 0.2] }, tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } } }); }, { ...INC, notte: true, zoom: true });
  // cosa fai?
  sh(R(43) - 0.12, e.cartaA - 0.3, 'C', C_([0.03, 1.0, -0.08], [0.03, 0.97, -0.68], 42), C_([0.03, 0.99, -0.12], [0.03, 0.97, -0.68], 38), io, (t) => {
    guida(t, { f: { tu: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true } }, eT: [0.1, 0.95, 0.05] }); }, { ...INC, scuoti: [R(43), 0.8, 0.006] });
  // le carte: sotto, il taxi che si allontana nel buio
  sh(e.cartaA - 0.3, fine + 1, 'C', C_([-1.6, 0.7, zTaxi(e.cartaA) - 6], [-1.6, 0.8, zTaxi(e.cartaA) + 20], 40), C_([-1.6, 0.68, zTaxi(e.cartaA) - 5.5], [-1.6, 0.8, zTaxi(e.cartaA) + 20], 40), io, (t) => {
    guida(t); }, { carte: true });
}

// ------------------------------------------------------------------ il tassista fuori dal taxi (posteggio): le sue pose
function tassistaFuori(t, cosa, k = 1) {
  const pos = { aspetta: [2.9, 0.12, 3.0, PI], saluta: [2.9, 0.12, 3.0, PI], sorride: [2.9, 0.12, 3.0, PI], troppo: [2.9, 0.12, 3.0, PI], ascolta: [2.9, 0.12, 3.0, PI], sussurra: [2.9, 0.12, 2.75, PI],
    portiera: [1.6, 0.0, 5.45, -0.3], guarda: [1.6, 0.0, 5.45, 0.1], agitato: [1.6, 0.0, 5.45, 0.1] }[cosa];
  let f = { occhi: 'felici', bocca: 'sorrisone' }, br = {}, testa = [0, 0, 0], chino = [0, 0];
  if (cosa === 'aspetta') br = { S: { gomito: [0.05, -0.08, -0.04], mano: [0.02, -0.18, -0.06] } };
  if (cosa === 'saluta') br = { S: { gomito: [0.12, 0.08, 0.04], mano: [0.16 + 0.05 * Math.sin(t * 11), 0.28, 0.04] }, D: { gomito: [0.12, 0.08, 0.04], mano: [0.16 + 0.05 * Math.sin(t * 11 + 1.5), 0.28, 0.04] } };
  if (cosa === 'troppo') { f = { occhi: 'felici', bocca: 'sorrisone', boccaW: 82 }; testa = [0.05, 0, 0.08]; }
  if (cosa === 'sussurra') { chino = [0.28 * k, -0.18 * k]; testa = [0.1 * k, -0.35 * k, 0]; br = { D: { gomito: [0.06, 0.05, 0.08], mano: [-0.02, 0.22 * k, 0.1], giro: -2.2 } }; f = { occhi: 'felici', bocca: parla('bisbiglio', t) ? bocca(t, 'aperta', 'piatta') : 'sorrisone' }; }
  if (cosa === 'portiera') br = { D: { gomito: [0.02, -0.06, 0.1], mano: [-0.02, 0.02, 0.2], forma: 'presa' } };
  if (cosa === 'guarda') { const g = Math.sin((t - e.tass21) * 4.2); testa = [0, 1.0 * g, 0]; f = { occhi: 'felici', bocca: 'sorrisone', guarda: [g > 0 ? 1 : -1, 0] }; }
  if (cosa === 'agitato') { const g = Math.floor(t * 6) % 2 ? 1 : -1; f = { occhi: 'punto', occhiR: 30, bocca: 'sorrisone', goccia: true, guarda: [g, 0], sopracciglia: 'preoccupate' }; testa = [0, 0.08 * g, 0]; }
  if (cosa === 'ascolta') f = { occhi: 'felici', bocca: 'sorrisone' };
  sta('tassista', F.scene, pos[0], pos[1], pos[2], pos[3], { faccia: f, testa, chino, braccia: br });
}

// ------------------------------------------------------------------ una inquadratura al tempo t
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function inquadratura(t) {
  let s = SH[0]; for (const x of SH) if (t >= x.a) s = x;
  const k = s.e(clamp((t - s.a) / Math.max(0.001, s.b - s.a)));
  return { ...s, k, cam: v3(s.A.p, s.B.p, k), look: v3(s.A.l, s.B.l, k), fov: lerp(s.A.f, s.B.f, k), roll: lerp(s.A.r || 0, s.B.r || 0, k) };
}
const veloce = (t) => { const q = SH.find((x) => t >= x.a && t < x.b); return !!(q && (q.o.veloce || (q.e === scatto && t > q.a + 0.02 && t < q.b - 0.02))); };
function scena(t) {
  // tutto nascosto e in posizione di riposo: ogni inquadratura mette quello che le serve
  for (const n of NOMI) { P[n].g.visible = false; P[n].g.scale.set(1, 1, 1); }
  TEL.g.visible = false; SOLDI.visible = false; F.TS.fucile.visible = false; F.CE.anello.visible = false; F.TS.lampo.visible = false;
  for (const b of F.TS.bottiglie) b.visible = true; for (const c of F.TS.cocci) c.m.visible = false;
  for (const p of Object.values(T.porte)) { p.apri(0); p.cern.position.x = p.lato * 0.75; } T.vetro('AD', true); T.peso(0, -1); T.plafo.intensity = 0;
  F.scene.add(T.g); T.g.position.set(2.0, 0, 4.4); T.g.rotation.set(0, -PI / 2, 0); T.gira(0);
  TV.g.visible = false; F.PB.braccio.rotation.x = 0; F.ruota.posa(t);
  for (const m of F.macchinine) { m.g.position.set(m.base[0], 0.12, m.base[1]); m.g.rotation.set(0, m.base[2], 0); }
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
const SCENE = () => ({ F: F.scene, C: C.scene, L: L.scene });
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H, p.z]; };

// ------------------------------------------------------------------ le immagini delle carte (fatte una volta all'avvio)
function scatta(scene, c, w2 = 600, h2 = 480) {
  const cm = new THREE.PerspectiveCamera(c.f, w2 / h2, 0.03, 250); cm.position.set(...c.p); cm.lookAt(...c.l);
  const lt = new THREE.PointLight(0xFFE6CC, 0.35, 3, 2); lt.position.copy(cm.position); scene.add(lt);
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
  if (q.o.notte) D.telecameraNotte(ctx, t, D.oraDi(t, 80, '04:07:12'), q.o.zoom ? Math.max(0, (36 / q.fov) - 1) * (t > e.fregatura ? 1 : 0) : 0);
  if (q.o.zzz) { const v = P.vecchio.testa; v.updateMatrixWorld(true); const [x, y] = schermo(V().setFromMatrixPosition(v.matrixWorld).add(V(0.12, 0.15, 0))); D.zzz(ctx, t, x, y); }
  if (q.o.stelline && t > e.gratis - 0.05) { const pts = ['tu', 'liscio', 'biondo'].map((n) => { const h = P[n].testa; h.updateMatrixWorld(true); return schermo(V().setFromMatrixPosition(h.matrixWorld)).slice(0, 2); }); D.stelline(ctx, t, pts, sm(e.gratis - 0.05, e.gratis + 0.25, t)); }
  if (q.o.x3) { const h = P.enorme.mani.D; h.updateMatrixWorld(true); const [x, y] = schermo(V().setFromMatrixPosition(h.matrixWorld).add(V(0, -0.06, 0))); const k = M.spring(Math.max(0, t - w('triplo', 35) + 0.1), { stiffness: 240, damping: 15 }); D.etichetta(ctx, '×3', W * 0.3, H * 0.22, x - W * 0.3, y - H * 0.22 - 60, t > w('triplo', 35) - 0.1 ? k : 0); }
  if (q.o.like) D.likeIscriviti(ctx, t, e.like - 0.05, e.iscr - 0.05, R(8) - 0.15);
  // la vignettatura di notte e la grana
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.52, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (q.o.carte) D.carte(ctx, t, e, IMG);
  D.sottotitolo(ctx, t, WORDS, { y: q.o.carte ? H * 0.8 : H * 0.64 });
  if (t > e.fine - 0.6) { ctx.fillStyle = `rgba(0,0,0,${sm(e.fine - 0.6, e.fine, t)})`; ctx.fillRect(0, 0, W, H); }
}
M.film({
  fonts: [font(118, 800, 'Sub'), font(60, 700, 'Sub'), font(60, 900, 'Sub')],
  samples: (t) => (veloce(t) ? 5 : 1), shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaGradini([26, 48, 100, 182, 255]); eventi();
    cam = G.camera(40, 0.03, 260);
    F = await fiera(); C = await citta(); L = await cameraLetto();
    T = await taxi({ insegna: 'TAXI' });
    for (const x of [-5.5, -1.8, 5.8]) { const t = await taxi({ insegna: 'TAXI' }); t.g.position.set(x, 0, 4.4); t.g.rotation.y = -PI / 2; F.scene.add(t.g); TP.push(t); }
    TV = await taxi({ colore: '#E9D9A6', vecchio: true, insegna: 'TAXI' }); C.scene.add(TV.g); TV.segno.accesa(0.6);
    for (const n of NOMI) P[n] = await pupazzo(n);
    // il telefono di tu (schermo disegnato) e la banconota da cinquanta
    { const g = new THREE.Group(); const corpo = scatola(0.05, 0.095, 0.008, '#1B1B20', { spessore: 0.002 }); g.add(corpo);
      const tx = tela(256, 512, () => {}); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.086), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); sch.position.z = 0.0045; g.add(sch);
      TEL = { g, disegna: (o) => { const c = tx.image.getContext('2d'); D.schermoTelefono(c, 256, 512, o); tx.needsUpdate = true; } }; }
    { const tx = tela(512, 256, (c, w2, h2) => { c.fillStyle = '#E8955A'; c.fillRect(0, 0, w2, h2); c.strokeStyle = '#A5532A'; c.lineWidth = 10; c.strokeRect(12, 12, w2 - 24, h2 - 24); c.fillStyle = '#7A3A18'; c.font = '900 150px Sub'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('50', 40, h2 / 2 + 8); c.font = '800 54px Sub'; c.textAlign = 'right'; c.fillText('EURO', w2 - 40, h2 / 2 + 6); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(w2 * 0.62, h2 / 2, 60, 0, 7); c.fill(); });
      tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; SOLDI = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), new THREE.MeshToonMaterial({ map: tx, side: THREE.DoubleSide })); }
    // il vetro del finestrino davanti a destra si può abbassare (l'uomo enorme parla e passa i soldi da lì)
    for (const x of [T, TV]) x.vetro = (n, su) => { const v = x.porte[n].cern.children.find((c) => c.isMesh); if (v) v.visible = su; };
    TEL.g.userData.prop = true; SOLDI.userData.prop = true; F.TS.fucile.userData.prop = true;
    F.scene.updateMatrixWorld(true); C.scene.updateMatrixWorld(true);
    inquadrature();
    D.schermoTassametro(T.met.tela.getContext('2d'), 256, 96); T.met.tex.needsUpdate = true;
    D.quadrante(F.orologio.tela.getContext('2d'), 512, 21.0); F.orologio.tex.needsUpdate = true;
    console.error('INQUADRATURE ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
    // le immagini delle carte A e B
    scena(e.fregatura + 1.0); T.g.updateMatrixWorld(true);
    { const r = T.corpo; const p = (x, y, z) => r.localToWorld(V(x, y, z)).toArray();
      IMG.cartaA = scatta(C.scene, { p: p(0.0, 1.2, 0.45), l: p(0, 0.9, -0.7), f: 58 });
      dentroCartaB(); IMG.cartaB = scatta(C.scene, { p: p(0.25, 1.05, -0.1), l: p(0.62, 0.9, -0.55), f: 46 }); }
    IMG.cartaC = D.cartaC();
  },
  draw(ctx, u, t) {
    const q = scena(t); camera(q, t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = q.set === 'C' ? 1.12 : q.set === 'L' ? 1.05 : 1.05;
    G.renderSet(ctx, { scene: SCENE()[q.set], camera: cam, bloom: 0.6, bloomThreshold: 1.0, bloomRadius: 0.5, update() {} }, t, u, {});
  },
  post(ctx, u, t) { post(ctx, t, inquadratura(t)); },
});
// la carta B: tu che allunga la mano verso la maniglia della portiera (dalla parte del biondo)
function dentroCartaB() {
  const t = e.fregatura + 1.0;
  P.tu.posa({ seduto: true, faccia: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true, guarda: [1, 0] }, testa: [0, 0.9, 0], braccia: { D: { gomito: [0.12, 0.0, 0.1], mano: [0.42, 0.12, 0.2], forma: 'presa', giro: -1.2 } } });
  P.biondo.posa({ seduto: true, faccia: { occhi: 'spalancati', bocca: 'urlo' }, testa: [0, -0.6, 0] });
}
