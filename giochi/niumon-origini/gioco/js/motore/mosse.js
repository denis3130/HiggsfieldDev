// I movimenti veri del protagonista: pezzi registrati e ripuliti (piedi fermi negli appoggi), mescolati qui sullo stesso passo.
// Sopra ci stanno le cose vive: il piede che si appoggia al terreno com'e', la testa e gli occhi che cercano, il corpo che si inclina in curva.
import { leggiJson, b64 } from './comune.js';
import { gonfia, sciogli, qPer, qSfuma } from './attore.js';

const NB = 22, PI = Math.PI, PI2 = PI * 2, H2 = Math.hypot, lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k, lisc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, avv = (a) => { a %= PI2; return a > PI ? a - PI2 : a < -PI ? a + PI2 : a; }, verso = (dt, k) => 1 - Math.exp(-dt * k);
const cache = new Map();
export function caricaMosse(id = 'eroe_vero') {
  if (!cache.has(id)) cache.set(id, (async () => {
    const j = await leggiJson('modelli/' + id + '_mosse.json'), D = new Int16Array(sciogli(await gonfia(b64(j.d)), j.n, j.c, 2).buffer), M = {};
    for (const k in j.mosse) { const [a, n, giro, vel, ev, app] = j.mosse[k], m = M[k] = { nome: k, a, n, giro: !!giro, vel, ev, app, durata: (giro ? n : n - 1) / 30 }; if (giro && ev.passi?.Left?.length && ev.passi?.Right?.length) { m.pL = ev.passi.Left[0]; m.pR = ev.passi.Right[0]; m.LR = ((m.pR - m.pL) % n + n) % n; } }
    return { D, C: j.c, M };
  })()); return cache.get(id);
}
export class Posa { constructor() { this.q = new Float64Array(NB * 4); this.b = [0, 0.9, 0]; this.r = [0, 0, 0]; this.d = new Float32Array(10); this.p = [1, 1]; this.quota = 0; } copia(P) { this.q.set(P.q); for (let i = 0; i < 3; i++) { this.b[i] = P.b[i]; this.r[i] = P.r[i]; } this.d.set(P.d); this.p[0] = P.p[0]; this.p[1] = P.p[1]; this.quota = P.quota; return this; } }
// il fotogramma f (anche a meta' tra due) della mossa m
export function leggi(B, m, f, P) {
  const { D, C } = B; f = m.giro ? ((f % m.n) + m.n) % m.n : lim(f, 0, m.n - 1); const i = Math.min(m.n - 1, Math.floor(f)), k = f - i, j = m.giro ? (i + 1) % m.n : Math.min(i + 1, m.n - 1), a = (m.a + i) * C, b = (m.a + j) * C, h = 1 - k, q = P.q;
  for (let o = 0; o < 88; o += 4) { const x0 = D[a + o], y0 = D[a + o + 1], z0 = D[a + o + 2], w0 = D[a + o + 3], x1 = D[b + o], y1 = D[b + o + 1], z1 = D[b + o + 2], w1 = D[b + o + 3], s = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -k : k, x = x0 * h + x1 * s, y = y0 * h + y1 * s, z = z0 * h + z1 * s, w = w0 * h + w1 * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); q[o] = x * l; q[o + 1] = y * l; q[o + 2] = z * l; q[o + 3] = w * l; }
  const v = (c, s) => (D[a + c] * h + D[b + c] * k) / s; P.b[0] = v(88, 5000); P.b[1] = v(89, 5000); P.b[2] = v(90, 5000); P.r[0] = v(91, 2000); P.r[1] = v(92, 2000); P.r[2] = v(93, 5000); for (let c = 0; c < 10; c++) P.d[c] = v(94 + c, 30000); P.p[0] = v(104, 30000); P.p[1] = v(105, 30000); P.quota = v(106, 10000); return P;
}
export function sfuma(A, B, w, O) { if (w <= 0) return O === A ? O : O.copia(A); if (w >= 1) return O.copia(B); for (let i = 0; i < 88; i += 4) qSfuma(O.q, i, A.q, i, B.q, i, w); for (let i = 0; i < 3; i++) O.b[i] = mix(A.b[i], B.b[i], w); for (let i = 0; i < 10; i++) O.d[i] = mix(A.d[i], B.d[i], w); O.p[0] = mix(A.p[0], B.p[0], w); O.p[1] = mix(A.p[1], B.p[1], w); O.quota = mix(A.quota, B.quota, w); return O; }
// il passo: 0 = tocca il piede sinistro, 0.5 = tocca il destro, uguale per tutte le andature
const alPasso = (m, fase) => { fase -= Math.floor(fase); return fase < 0.5 ? m.pL + (fase * 2) * m.LR : m.pR + (fase * 2 - 1) * (m.n - m.LR); };

// ossa del busto in su: servono quando si fa qualcosa con le braccia camminando
const SOPRA = [0, 0.25, 0.6, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], T0 = new Float64Array(4), T1 = new Float64Array(4), asse = (x, y, z, a, o) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; };
// nomi che il gioco usa -> mosse registrate. sopra: se cammina muove solo il busto; entra/esce: secondi di sfumatura; passa: quanto si adatta alla durata chiesta
export const AZIONI = {
  rotola: { m: 'capriola', entra: 0.07, esce: 0.2 }, colpito: { m: 'colpito', entra: 0.05, esce: 0.25 }, lancio: { m: 'lancio', sopra: true, entra: 0.1, esce: 0.25 }, lancia: { m: 'lancio', sopra: true, entra: 0.1, esce: 0.25 }, raccogli: { m: 'raccogli', entra: 0.18, esce: 0.3 }, esulta: { m: 'pugno', entra: 0.2, esce: 0.35 }, saluta: { m: 'saluta', sopra: true, entra: 0.2, esce: 0.35 }, carezza: { m: 'carezza', entra: 0.35, esce: 0.45 }, soffia: { m: 'evoca', entra: 0.25, esce: 0.4 }, ripara: { m: 'para', entra: 0.1, esce: 0.3 }, evoca: { m: 'evoca', sopra: true, entra: 0.15, esce: 0.35 }, magia: { m: 'magia', sopra: true, entra: 0.12, esce: 0.3 }, vizio: { m: 'fermo2', entra: 0.5, esce: 0.5 },
};

export class Movenze {
  constructor(f, B) {
    this.f = f; this.B = B; this.M = B.M; const n = f.mod.nomi, L = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']; this.K = L.map((q) => n[q]); this.gambe = ['Left', 'Right'].map((s) => ({ U: n[s + 'UpLeg'], L: n[s + 'Leg'], F: n[s + 'Foot'], T: n[s + 'ToeBase'], fermo: false, x: 0, z: 0, g: 0, ex: 0, ez: 0, eg: 0, y: 0, su: 0 }));
    this.vel = 0; this.sterzo = 0; this.lato = 0; this.avanti = 1; this.guardaX = 0; this.guardaY = 0; this.gx = 0; this.gy = 0; this.vizi = true; this.vede = false; this.passi = 0; this.piede = 0; this.terra = null; this.stati = {}; this.s = { giu: 0, guardia: 0, aria: 0, ko: 0, mira: 0 }; this.fase = 0; this.t = 0; this.att = null; this.sopra = null; this.passo = [0, 0, 0]; this.P = new Posa(); this.A = new Posa(); this.X = new Posa(); this.Y = new Posa(); this.Z = new Posa(); this.off = new Float64Array(NB * 4); for (let i = 3; i < 88; i += 4) this.off[i] = 1; this.offB = [0, 0, 0]; this.offD = new Float32Array(10); this.offT = 1; this.offL = 0.2; this.ferma = 0; this.pende = 0; this.sale = 0; this.gir0 = f.giro; this.rate = 0; this.lama = 0; this.stretta = 0; this.v = 0; this.pronta = false; this.fidget = 6 + Math.random() * 6; this.libera = true; this.colpo = null; this.invul = false;
    this._loco(0); this.P.copia(this.A); this._scrivi(0);
  }
  stato(n, si) { this.stati[n] = !!si; }
  // il punto da cui si riparte: la posa mostrata adesso resta come differenza che si spegne in "quanto" secondi
  _stacca(nuova, quanto) { const o = this.off, a = this.P.q, b = nuova.q; for (let i = 0; i < 88; i += 4) { T0[0] = -b[i]; T0[1] = -b[i + 1]; T0[2] = -b[i + 2]; T0[3] = b[i + 3]; qPer(o, i, a, i, T0, 0); if (o[i + 3] < 0) for (let k = 0; k < 4; k++) o[i + k] *= -1; } for (let i = 0; i < 3; i++) this.offB[i] = this.P.b[i] - nuova.b[i]; for (let i = 0; i < 10; i++) this.offD[i] = this.P.d[i] - nuova.d[i]; this.offT = 0; this.offL = Math.max(0.02, quanto); }
  azione(nome, durata, o = {}) {
    const d = AZIONI[nome] || { m: nome, entra: 0.08, esce: 0.22 }, m = this.M[o.m || d.m]; if (!m) return null; const da = (o.da || 0) / 30, fin = o.a !== undefined ? o.a / 30 : m.durata, k = durata ? (fin - da) / durata : o.k || 1, a = { nome, m, t: da, fin, k, d, o, sopra: !!(d.sopra && this.vel > 0.35), entra: o.entra ?? d.entra, esce: o.esce ?? d.esce, r: [0, 0, 0], hit: 0, peso: 0 };
    if (a.sopra) { this.sopra = a; return a; } this.sopra = null; leggi(this.B, m, da * 30, this.X); a.r = [...this.X.r]; this.att = a; this.libera = false; this.colpo = null; this._stacca(this.X, a.entra); return a;
  }
  basta(esce = 0.2) { if (this.att) { this.att = null; this.libera = true; this.colpo = null; this.invul = false; this._loco(0); this._stacca(this.A, esce); } this.sopra = null; }
  // andature: da fermo allo scatto, tutte sullo stesso passo
  _andatura(L, v, O) {
    let i = 0; const m0 = L[0], m1 = L[1]; let P = m1.durata, w; if (v <= m1.vel || L.length < 3) { w = lisc(0, m1.vel * 0.5, v); P = m1.durata / lim(v / (m1.vel * Math.max(0.2, w)), 0.62, 1.7); leggi(this.B, m0, this.t * 30, O); if (w > 0) sfuma(O, leggi(this.B, m1, alPasso(m1, this.fase), this.Y), w, O); return P; }
    for (i = 1; i < L.length - 2 && v > L[i + 1].vel; i++); const a = L[i], b = L[i + 1], La = a.vel * a.durata, Lb = b.vel * b.durata; w = (v * a.durata - La) / (Lb - La - v * (b.durata - a.durata)); if (w > 1) { P = Lb / v; w = 1; } else { w = lim(w); P = mix(a.durata, b.durata, w); } leggi(this.B, a, alPasso(a, this.fase), O); if (w > 0) sfuma(O, leggi(this.B, b, alPasso(b, this.fase), this.Y), w, O); return P;
  }
  _loco(dt) {
    const M = this.M, s = this.s, st = this.stati, k = verso(dt, 9); s.giu += ((st.giu ? 1 : 0) - s.giu) * verso(dt, 11); s.guardia += ((st.guardia && this.v < 3.4 ? 1 : 0) - s.guardia) * verso(dt, 8); this.v += (this.vel - this.v) * verso(dt, 14); const gira = Math.abs(this.rate) * 0.30, v = Math.max(this.v, gira > 0.35 && this.v < 0.8 ? Math.min(gira, 0.9) : 0); void k;
    this.P1 ||= this._andature(); const G = this.P1; let P = this._andatura(G.libero, v, this.A);
    if (s.giu > 0.005 && G.basso) { const p = this._andatura(G.basso, v, this.X); sfuma(this.A, this.X, s.giu, this.A); P = mix(P, p, s.giu); }
    if (s.guardia > 0.005 && G.guardia) { const p = this._guardia(v, this.X); sfuma(this.A, this.X, s.guardia * (1 - s.giu), this.A); P = mix(P, p, s.guardia * (1 - s.giu)); }
    if (dt > 0 && v > 0.12) { const f0 = this.fase; this.fase += dt / P; if (Math.floor(this.fase * 2) !== Math.floor(f0 * 2)) { this.passi++; this.piede = Math.floor(this.fase * 2) & 1; } this.fase %= 1; } else if (v <= 0.12) this.fase = 0.08; void M;
  }
  _andature() { const M = this.M, q = (...n) => { const l = n.map((x) => M[x]).filter(Boolean); return l.length === n.length ? l : null; }; return { libero: q('fermo', 'cammina', 'corri', 'scatta'), basso: q('furtivo_fermo', 'furtivo'), guardia: q('guardia', 'guardia_avanti', 'guardia_indietro', 'guardia_sinistra', 'guardia_destra') }; }
  // in guardia si gira attorno al nemico: quattro direzioni mescolate secondo dove si va
  _guardia(v, O) {
    const [g, av, ind, si, de] = this.P1.guardia, a = this.avanti, l = this.lato, n = Math.abs(a) + Math.abs(l) || 1, A = a >= 0 ? av : ind, Lm = l >= 0 ? si : de, wl = Math.abs(l) / n, vm = mix(A.vel, Lm.vel, wl), w = lisc(0, vm * 0.5, v), P = mix(A.durata, Lm.durata, wl) / lim(v / (vm * Math.max(0.2, w)), 0.62, 1.9); leggi(this.B, g, this.t * 30, O); if (w > 0) { leggi(this.B, A, alPasso(A, this.fase), this.Y); if (wl > 0) sfuma(this.Y, leggi(this.B, Lm, alPasso(Lm, this.fase), this.Z), wl, this.Y); sfuma(O, this.Y, w, O); } return P;
  }
  aggiorna(dt) {
    const f = this.f, st = this.stati; this.t += dt; if (dt > 0) { const r = avv(f.giro - this.gir0) / dt; this.gir0 = f.giro; this.rate += (r - this.rate) * verso(dt, 12); } this.passo[0] = this.passo[1] = this.passo[2] = 0;
    this._loco(dt); let O = this.A; const a = this.att;
    // in aria e a terra
    const aria = !!st.aria; if (aria !== !!this._aria) { this._aria = aria; if (!a || a.nome === 'aria') { if (aria && this.M.aria) this.azione('aria', 0, { m: 'aria', entra: 0.16, gira: true }); else if (!aria && this.M.atterra) this.azione('atterra', 0, { entra: 0.06, esce: 0.2, a: this.vel > 1.5 ? 7 : undefined }); } } if (st.ko && this.M.sconfitta && a?.nome !== 'sconfitta') this.azione('sconfitta', 0, { entra: 0.12, resta: true }); else if (!st.ko && a?.nome === 'sconfitta') { if (this.M.rialzo) this.azione('rialzo', 0, { entra: 0.3 }); else this.basta(0.4); }
    const b = this.att; if (b) {
      const t0 = b.t; b.t += dt * b.k; const m = b.m, ev = m.ev, fr = b.t * 30; if (b.t >= b.fin && !b.o.resta && !(b.o.gira && m.giro)) { this.att = null; this.libera = true; this.colpo = null; this.invul = false; this._stacca(this.A, b.esce); b.o.fine?.(); if (this.att) O = this.X; /* se subito ne parte un'altra si mostra gia' la sua prima posa, non quella in piedi */ }
      else { const P = leggi(this.B, m, fr, this.X), c = Math.cos(b.r[2]), s = Math.sin(b.r[2]), dx = P.r[0] - b.r[0], dz = P.r[1] - b.r[1]; if (!m.giro) { this.passo[0] = c * dx - s * dz; this.passo[1] = s * dx + c * dz; this.passo[2] = P.r[2] - b.r[2]; this.muovi?.(this.passo[0], this.passo[1], this.passo[2]); this.gir0 = f.giro; } b.r[0] = P.r[0]; b.r[1] = P.r[1]; b.r[2] = P.r[2]; O = P; this.libera = ev.libera !== undefined && fr >= ev.libera; this.invul = !!ev.invulnerabile && fr >= ev.invulnerabile[0] && fr <= ev.invulnerabile[1]; this.colpo = null; for (const [i, q] of (ev.colpi || []).entries()) { if (fr >= q[0] && fr <= q[1]) this.colpo = i; if (t0 * 30 < q[2] && fr >= q[2]) b.o.colpisce?.(i); } }
    }
    // braccia che fanno altro mentre si cammina
    const u = this.sopra; if (u) { u.t += dt * u.k; const w = lisc(0, u.entra, (u.t) / u.k) * (1 - lisc(u.fin - u.esce, u.fin, u.t)); if (u.t >= u.fin) this.sopra = null; else if (w > 0) { leggi(this.B, u.m, u.t * 30, this.Z); if (O !== this.Y) this.Y.copia(O); O = this.Y; for (let i = 0; i < NB; i++) if (SOPRA[i]) qSfuma(O.q, i * 4, O.q, i * 4, this.Z.q, i * 4, w * SOPRA[i]); for (let i = 0; i < 10; i++) O.d[i] = mix(O.d[i], this.Z.d[i], w); for (const [i, q] of (u.m.ev.colpi || []).entries()) if ((u.t - dt * u.k) * 30 < q[2] && u.t * 30 >= q[2]) u.o.colpisce?.(i); } }
    if (this.vizi && !this.att && this.v < 0.05 && !st.giu && !st.guardia && !this.sopra) { this.fidget -= dt; if (this.fidget < 0) { this.fidget = 9 + Math.random() * 10; if (this.M.fermo2) this.azione('vizio'); } } else this.fidget = Math.max(this.fidget, 4);
    // la differenza con la posa di prima si spegne
    const P = this.P.copia(O); if (this.offT < 1) { this.offT = Math.min(1, this.offT + dt / this.offL); const k = 1 - lisc(0, 1, this.offT); if (k > 0) { T1[0] = T1[1] = T1[2] = 0; T1[3] = 1; for (let i = 0; i < 88; i += 4) { qSfuma(T0, 0, T1, 0, this.off, i, k); qPer(P.q, i, T0, 0, P.q, i); } for (let i = 0; i < 3; i++) P.b[i] += this.offB[i] * k; for (let i = 0; i < 10; i++) P.d[i] += this.offD[i] * k; } }
    this._scrivi(dt);
  }
  _scrivi(dt) {
    const f = this.f, P = this.P, K = this.K, q = f.q; for (let i = 0; i < NB; i++) { const a = K[i] * 4, b = i * 4; q[a] = P.q[b]; q[a + 1] = P.q[b + 1]; q[a + 2] = P.q[b + 2]; q[a + 3] = P.q[b + 3]; } f.bacino.set(P.b[0], P.b[1], P.b[2]); for (let i = 0; i < 10; i++) f.dita[i] = P.d[i]; this.stretta += ((this.lama ? 1 : 0) - this.stretta) * verso(dt || 1, 18); if (this.stretta > 0.01) { for (let i = 5; i < 10; i++) f.dita[i] = mix(f.dita[i], 1, this.stretta); f.presa[1] = 1; } else f.presa[1] = 0;
    // in curva ci si inclina dentro
    const pe = lim(-this.rate * this.v * 0.045, -0.24, 0.24) * lisc(1.2, 4, this.v) * (this.att ? 0.3 : 1); this.pende += (pe - this.pende) * verso(dt, 7); f.rolla = this.pende; this._testa(dt); this._piedi(dt);
  }
  // testa e occhi: gli occhi arrivano prima, poi la testa, un poco le spalle
  _testa(dt) {
    const f = this.f, q = f.q, h = f.mod.nomi.Head * 4, calma = this.att ? (this.att.d.sopra || this.att.nome === 'vizio' ? 0.6 : 0.25) : 1; this.gx += (lim(this.guardaX, -1.25, 1.25) - this.gx) * verso(dt, 6.5); this.gy += (lim(this.guardaY, -0.6, 0.7) - this.gy) * verso(dt, 6.5); const x = q[h], y = q[h + 1], z = q[h + 2], w = q[h + 3], fx = 2 * (x * z + w * y), fy = 2 * (y * z - w * x), fz = 1 - 2 * (x * x + y * y), g0 = Math.atan2(fx, fz), p0 = Math.asin(lim(-fy, -1, 1)), peso = this.vede ? 0.85 : 0.5, dg = avv(this.gx - g0) * peso * calma, dp = (this.gy - p0) * peso * calma;
    if (Math.abs(dg) + Math.abs(dp) > 0.002 && Math.abs(g0) < 1.6) { for (const [o, k] of [['Spine2', 0.14], ['Neck', 0.34], ['Head', 0.52]]) { const c = Math.cos(g0), s = Math.sin(g0); asse(0, 1, 0, dg * k, T0); asse(c, 0, -s, dp * k, T1); qPer(T0, 0, T0, 0, T1, 0); f.giraQ(f.mod.nomi[o], T0); } }
    const ex = this.vede || Math.abs(this.guardaX) > 0.05 ? lim(avv(this.guardaX - (g0 + dg)) / 0.5, -1, 1) : null; f.sguardo = ex === null ? null : [ex, lim(-(this.guardaY - (p0 + dp)) / 0.4, -1, 1)];
  }
  // piedi: chi appoggia resta dov'e' nel mondo, il ginocchio fa il resto; il bacino scende se il terreno manca
  _piedi(dt) {
    const f = this.f, G = this.gambe, s = f.scala, cg = Math.cos(f.giro), sg = Math.sin(f.giro), q = f.q, X = f.x, rip = f.mod.rip; f.catena(); let giu = 0; const segui = !(this.att && (this.att.o.sciolti || !this.att.m)), T = this.terra;
    for (let l = 0; l < 2; l++) {
      const g = G[l], i = g.F * 3, ax = X[i], az = X[i + 2], wx = f.pos.x + s * (cg * ax + sg * az), wz = f.pos.z + s * (cg * az - sg * ax), c = this.P.p[l], tocca = segui && !this.stati.aria && c > (g.fermo ? 0.35 : 0.65); g.wx = wx; g.wz = wz;
      if (tocca) { if (!g.fermo) { g.fermo = true; g.x = wx + g.ex; g.z = wz + g.ez; g.g = f.giro + g.eg; } g.ex = g.x - wx; g.ez = g.z - wz; g.eg = avv(g.g - f.giro); if (H2(g.ex, g.ez) > 0.17 * s || Math.abs(g.eg) > 0.75) g.fermo = false; } else g.fermo = false;
      if (!g.fermo) { const k = Math.exp(-dt * 13); g.ex *= k; g.ez *= k; g.eg *= k; }
      const px = wx + g.ex, pz = wz + g.ez; let y = 0, pend = 0, lat = 0; if (T && !this.stati.aria) { const d = f.giro + g.eg, dx = Math.sin(d), dz = Math.cos(d), h = T(px, pz), a = T(px + dx * 0.13 * s, pz + dz * 0.13 * s), b = T(px - dx * 0.07 * s, pz - dz * 0.07 * s); y = lim((Math.max(h, (a + b) / 2) - f.pos.y) / s, -0.42, 0.42); pend = lim(Math.atan2(a - b, 0.20 * s), -0.55, 0.55); lat = lim(Math.atan2(T(px + dz * 0.05 * s, pz - dx * 0.05 * s) - T(px - dz * 0.05 * s, pz + dx * 0.05 * s), 0.10 * s), -0.35, 0.35); } const k = verso(dt || 1, 18); g.y += (y - g.y) * k; g.pend = (g.pend || 0) + (pend * mix(0.45, 1, c) - (g.pend || 0)) * k; g.lat = (g.lat || 0) + (lat * c - (g.lat || 0)) * k; giu = Math.min(giu, g.y * mix(0.5, 1, c));
    }
    this.sale += (giu - this.sale) * verso(dt || 1, 12); f.bacino.y += this.sale; f.catena();
    for (let l = 0; l < 2; l++) {
      const g = G[l], ex = g.ex / s, ez = g.ez / s, tx = cg * ex - sg * ez, tz = sg * ex + cg * ez, dy = g.y - this.sale; if (Math.abs(tx) + Math.abs(tz) + Math.abs(dy) + Math.abs(g.eg) + Math.abs(g.pend) + Math.abs(g.lat) < 1e-4) continue; const i = g.F * 3; this._gamba(g, X[i] + tx, X[i + 1] + dy, X[i + 2] + tz);
      // il piede segue la pendenza e resta girato com'era
      asse(0, 1, 0, g.eg, T0); const c = Math.cos(g.eg), z = Math.sin(g.eg); asse(c, 0, -z, -g.pend, T1); qPer(T0, 0, T1, 0, T0, 0); asse(z, 0, c, g.lat, T1); qPer(T0, 0, T1, 0, T0, 0); for (const o of [g.F, g.T]) qPer(q, o * 4, T0, 0, q, o * 4);
    } void rip;
  }
  _gamba(g, x, y, z) {
    const f = this.f, X = f.x, u = g.U * 3, k = g.L * 3, c = g.F * 3, hx = X[u], hy = X[u + 1], hz = X[u + 2], ax = X[k] - hx, ay = X[k + 1] - hy, az = X[k + 2] - hz, bx = X[c] - X[k], by = X[c + 1] - X[k + 1], bz = X[c + 2] - X[k + 2], a = H2(ax, ay, az), b = H2(bx, by, bz); let ox = X[c] - hx, oy = X[c + 1] - hy, oz = X[c + 2] - hz, nx = x - hx, ny = y - hy, nz = z - hz; const o = H2(ox, oy, oz), n0 = H2(nx, ny, nz), mx = (a + b) * 0.997; let d = n0 > mx * 0.985 ? mx * 0.985 + mx * 0.012 * (1 - Math.exp(-(n0 - mx * 0.985) / (mx * 0.012))) : Math.max(n0, Math.abs(a - b) + 0.05); ox /= o; oy /= o; oz /= o; nx /= n0; ny /= n0; nz /= n0;
    // direzione del ginocchio, portata sulla nuova linea anca-caviglia
    const e = ax * ox + ay * oy + az * oz; let px = ax - ox * e, py = ay - oy * e, pz = az - oz * e; const w = px * nx + py * ny + pz * nz; px -= nx * w; py -= ny * w; pz -= nz * w; let pl = H2(px, py, pz); if (pl < 1e-4) { px = 0; py = 0; pz = 1; pl = 1; } px /= pl; py /= pl; pz /= pl; const co = lim((a * a + d * d - b * b) / (2 * a * d), -1, 1), si = Math.sqrt(1 - co * co), kx = nx * a * co + px * a * si, ky = ny * a * co + py * a * si, kz = nz * a * co + pz * a * si; this._porta(f.q, g.U * 4, ax / a, ay / a, az / a, kx / a, ky / a, kz / a); this._porta(f.q, g.L * 4, bx / b, by / b, bz / b, (nx * d - kx) / b, (ny * d - ky) / b, (nz * d - kz) / b);
  }
  // rotazione piu' breve da un verso all'altro, applicata all'osso
  _porta(q, i, ax, ay, az, bx, by, bz) { let l = 1 / (H2(bx, by, bz) || 1); bx *= l; by *= l; bz *= l; const w = 1 + ax * bx + ay * by + az * bz; T0[0] = ay * bz - az * by; T0[1] = az * bx - ax * bz; T0[2] = ax * by - ay * bx; T0[3] = w; l = 1 / (H2(T0[0], T0[1], T0[2], w) || 1); for (let k = 0; k < 4; k++) T0[k] *= l; qPer(q, i, T0, 0, q, i); }
}
// per la vetrina: la mossa com'e', al secondo t, senza niente sopra
let base = null; export async function preparaProva(id) { base = await caricaMosse(id); return base; }
export function posaDaMossa(f, nome, t) { const m = base.M[nome], P = f._pp ||= new Posa(), K = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']; leggi(base, m, t * 30, P); for (let i = 0; i < NB; i++) for (let k = 0; k < 4; k++) f.q[f.mod.nomi[K[i]] * 4 + k] = P.q[i * 4 + k]; f.bacino.set(...P.b); f.dita.set(P.d); return P; }
