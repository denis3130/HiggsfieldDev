// Scultura: i modelli 3D di Niumon Origini nascono qui, da forme matematiche fuse in UNA superficie sola
// (niente pezzi incollati), con le ossa per muoverli e un "blocco di colore" a cubetti che da' il disegno a pixel.
// Si usa cosi': specie/*.mjs descrive la forma, genera.mjs la trasforma in gioco/modelli/*.json.
// Assi: y in alto, z avanti (il muso guarda +z), x a sinistra della creatura (S = +x, D = -x).

export const somma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const meno = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const per = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lun = (a) => Math.hypot(a[0], a[1], a[2]);
export const norma = (a) => { const l = lun(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const misto = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const G = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// matrice di rotazione (righe) da angoli in gradi, ordine z*y*x
function matRot([x = 0, y = 0, z = 0] = []) {
  const cx = Math.cos(x * G), sx = Math.sin(x * G), cy = Math.cos(y * G), sy = Math.sin(y * G), cz = Math.cos(z * G), sz = Math.sin(z * G);
  return [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz, cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz, -sy, sx * cy, cx * cy];
}
// p in coordinate locali = R^T * (p - c)
const locale = (R, c, p) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2]; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z]; };

export const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// ---------- le forme di base: ognuna torna { f(p) -> distanza, c: centro, R: raggio che la contiene, t(p) -> dove lungo la forma } ----------
export function ellissoide(c, r, rot) {
  const M = matRot(rot), rr = typeof r === 'number' ? [r, r, r] : r;
  return { c, R: Math.max(...rr), f(p) {
    const q = locale(M, c, p), a = q[0] / rr[0], b = q[1] / rr[1], d = q[2] / rr[2], k0 = Math.hypot(a, b, d);
    if (k0 < 1e-6) return -Math.min(...rr);
    const k1 = Math.hypot(a / rr[0], b / rr[1], d / rr[2]); return k0 * (k0 - 1) / k1;
  }, t: () => 0.5 };
}
function conoTondo(p, a, b, r1, r2) {   // capsula con due raggi diversi (iq)
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], y = px * bx + py * by + pz * bz, z = y - l2;
  const vx = px * l2 - bx * y, vy = py * l2 - by * y, vz = pz * l2 - bz * y, x2 = vx * vx + vy * vy + vz * vz, y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
export function capsula(a, b, ra, rb = ra) {
  const c = misto(a, b, 0.5), d = meno(b, a), l2 = dot(d, d);
  return { c, R: Math.sqrt(l2) / 2 + Math.max(ra, rb), f: (p) => conoTondo(p, a, b, ra, rb), t: (p) => clamp(dot(meno(p, a), d) / l2, 0, 1) };
}
function spline(P, n) {   // Catmull-Rom sui punti dati, n tratti in tutto
  const out = [], m = P.length - 1, g = (i) => P[clamp(i, 0, m)];
  for (let i = 0; i <= n; i++) {
    const u = i / n * m, j = Math.min(Math.floor(u), m - 1), t = u - j, a = g(j - 1), b = g(j), c = g(j + 1), d = g(j + 2), q = [];
    for (let k = 0; k < b.length; k++) q.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    out.push(q);
  }
  return out;
}
export function catena(punti, raggi, tratti = 14) {   // code, riccioli, corna, lingue di fuoco: un tubo curvo che cambia spessore
  const m = punti.length - 1, rag = Array.isArray(raggi) ? raggi : [raggi, raggi];
  const con = punti.map((p, i) => { const u = i / m * (rag.length - 1), j = Math.min(Math.floor(u), rag.length - 2); return [...p, rag[j] + (rag[j + 1] - rag[j]) * (u - j)]; });
  const S = spline(con, tratti).map((q) => [q[0], q[1], q[2], Math.max(q[3], 0.004)]);
  let mn = [9, 9, 9], mx = [-9, -9, -9]; for (const q of S) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k] - q[3]); mx[k] = Math.max(mx[k], q[k] + q[3]); }
  const c = misto(mn, mx, 0.5), R = lun(meno(mx, c));
  const cerca = (p) => { let best = 1e9, bt = 0; for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 1e-5) continue; const d = conoTondo(p, a, b, a[3], b[3]); if (d < best) { best = d; const e = meno(b, a); bt = (i + clamp(dot(meno(p, a), e) / dot(e, e), 0, 1)) / (S.length - 1); } } return [best, bt]; };
  return { c, R, f: (p) => cerca(p)[0], t: (p) => cerca(p)[1], spina: S };
}
const PROFILI = {   // quanto e' larga la lama lungo la sua lunghezza (0 = base, 1 = punta); a e b decidono dov'e' il punto piu' largo
  foglia: [0.62, 0.9], orecchio: [0.32, 0.72], coniglio: [0.34, 0.5], fiamma: [0.45, 1.15], piuma: [0.55, 0.62], pinna: [0.3, 0.55], spina: [0.12, 1.0], ciocca: [0.25, 1.0],
};
export function lama(base, punta, larga, spessa, o = {}) {   // foglie, orecchie, piume, pinne: una forma piatta a punta
  const Y0 = meno(punta, base), L = lun(Y0), Y = norma(Y0); let X = o.verso || [1, 0, 0]; X = norma(meno(X, per(Y, dot(X, Y)))); const Z = croce(X, Y);
  const [a, b] = PROFILI[o.profilo || 'foglia'], m = a / (a + b), top = Math.pow(m, a) * Math.pow(1 - m, b), prof = (s) => Math.pow(s, a) * Math.pow(1 - s, b) / top;
  const cx = (o.curva || [0, 0])[0], cz = (o.curva || [0, 0])[1], conca = o.conca || 0, denti = o.denti || 0, nd = o.nDenti || 5;
  const loc = (p) => { const q = meno(p, base), y = dot(q, Y), s = clamp(y / L, 0, 1); let x = dot(q, X) - cx * L * s * s, z = dot(q, Z) - cz * L * s * s; return [x, y, z, s]; };
  return { c: misto(base, punta, 0.5), R: L / 2 + larga + Math.abs(cx) * L + Math.abs(cz) * L + spessa, f(p) {
    let [x, y, z, s] = loc(p); const sc = clamp(s, 0.015, 0.985); let w = prof(sc);
    if (denti) { const u = (sc * nd) % 1; w *= 1 - denti * (1 - u) * (sc > 0.12 ? 1 : 0); }
    const W = Math.max(w * larga, 0.008), H = Math.max((0.4 + 0.6 * w) * spessa * Math.min(1, w * 3), 0.008); z -= conca * x * x / Math.max(larga, 0.01);
    const u = x / W, v = z / H, k0 = Math.hypot(u, v), k1 = Math.hypot(u / W, v / H) || 1e-6, d = k0 < 1e-6 ? -Math.min(W, H) : k0 * (k0 - 1) / k1, e = Math.max(-y, y - L);
    return e > 0 ? Math.hypot(Math.max(d, 0), e) : d;
  }, t: (p) => loc(p)[3], loc };
}
export function rivoluzione(c, prof, tondo = 0.02, rot) {   // cappelli di fungo, gusci, campane: un profilo fatto girare attorno a y. prof = [[raggio, altezza], ...] chiuso
  const M = matRot(rot), n = prof.length; let R = 0; for (const [r, y] of prof) R = Math.max(R, Math.hypot(r, y));
  return { c, R: R + tondo, f(p) {
    const q = locale(M, c, p), x = Math.hypot(q[0], q[2]), y = q[1]; let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [vx, vy] = prof[i], [wx, wy] = prof[j], ex = wx - vx, ey = wy - vy, fx = x - vx, fy = y - vy, h = clamp((fx * ex + fy * ey) / (ex * ex + ey * ey), 0, 1), bx = fx - ex * h, by = fy - ey * h; d = Math.min(d, bx * bx + by * by);
      const c1 = y >= vy, c2 = y < wy, c3 = ex * fy > ey * fx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d) - tondo;
  }, t: (p) => { const q = locale(M, c, p); return clamp(Math.hypot(q[0], q[2]) / R, 0, 1); } };
}
export function scatola(c, h, tondo = 0.02, rot) {
  const M = matRot(rot);
  return { c, R: lun(h) + tondo, f(p) { const q = locale(M, c, p), x = Math.abs(q[0]) - h[0] + tondo, y = Math.abs(q[1]) - h[1] + tondo, z = Math.abs(q[2]) - h[2] + tondo; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - tondo; }, t: () => 0.5 };
}

// ---------- lo scultore: raccoglie parti, ossa e vernice di una specie ----------
export class Scultore {
  constructor() { this.parti = []; this.ossa = []; this.nomi = {}; this.vernici = []; this.toppe = []; this.lato = 0; }
  _n(s) { return s == null ? s : s.replace('$', this.lato < 0 ? 'D' : 'S'); }
  _v(p) { return this.lato < 0 ? [-p[0], p[1], p[2]] : p; }
  _r(r) { return r && this.lato < 0 ? [r[0], -(r[1] || 0), -(r[2] || 0)] : r; }
  osso(nome, padre, pos) { nome = this._n(nome); if (nome in this.nomi) return nome; this.nomi[nome] = this.ossa.length; this.ossa.push({ nome, padre: this._n(padre), pos: this._v(pos) }); return nome; }
  sim(fn) { for (const l of [1, -1]) { this.lato = l; fn(l); } this.lato = 0; }
  _parte(forma, osso, o) {   // o: k = quanto si fonde con il resto, c = colore (nome o funzione), onda = quanto ondeggia (0..1 o funzione di t), taglia = scava invece di aggiungere
    const ossa = (Array.isArray(osso) ? osso : [osso]).map((n) => this._n(n)); this.parti.push({ ...forma, ossa, k: o.k ?? 0.04, col: o.c || 'base', onda: o.onda || 0, prio: o.prio || 0, lato: this.lato, taglia: !!o.taglia, sigma: o.sigma }); return forma;
  }
  ell(osso, c, r, o = {}) { return this._parte(ellissoide(this._v(c), r, this._r(o.rot)), osso, o); }
  cap(osso, a, b, ra, rb, o = {}) { return this._parte(capsula(this._v(a), this._v(b), ra, rb), osso, o); }
  tubo(osso, punti, raggi, o = {}) { return this._parte(catena(punti.map((p) => this._v(p)), raggi, o.tratti), osso, o); }
  lama(osso, a, b, w, t, o = {}) { const oo = { ...o, verso: this._v(o.verso || [1, 0, 0]) }; if (this.lato < 0) { oo.curva = o.curva ? [o.curva[0], -o.curva[1]] : undefined; oo.conca = -(o.conca || 0); } return this._parte(lama(this._v(a), this._v(b), w, t, oo), osso, o); }
  riv(osso, c, prof, tondo, o = {}) { return this._parte(rivoluzione(this._v(c), prof, tondo, this._r(o.rot)), osso, o); }
  box(osso, c, h, tondo, o = {}) { return this._parte(scatola(this._v(c), h, tondo, this._r(o.rot)), osso, o); }
  // coda / orecchio con le sue ossa create da sole lungo la forma
  coda(nome, padre, punti, raggi, n, o = {}) {
    const f = catena(punti.map((p) => this._v(p)), raggi, o.tratti || 16), nomi = []; let pa = padre;
    for (let i = 0; i < n; i++) { const q = f.spina[Math.round(i / n * (f.spina.length - 1))], nn = this._n(nome) + (i + 1), save = this.lato; this.lato = 0; this.osso(nn, save && pa === padre ? pa.replace('$', save < 0 ? 'D' : 'S') : pa, [q[0], q[1], q[2]]); this.lato = save; pa = nn; nomi.push(nn); }
    return this._parte(f, nomi, o);
  }
  orecchio(nome, padre, a, b, w, t, n = 2, o = {}) {
    const nomi = []; let pa = this._n(padre);
    for (let i = 0; i < n; i++) { const nn = this._n(nome) + (i + 1), save = this.lato, q = this._v(misto(a, b, i / n)); this.lato = 0; this.osso(nn, pa, q); this.lato = save; pa = nn; nomi.push(nn); }
    return this.lama(nomi, a, b, w, t, { profilo: 'orecchio', ...o });
  }
  // zampa: coscia + stinco + piede, con le due ossa
  zampa(nome, padre, anca, ginocchio, piede, raggi, o = {}) {
    const n = this._n(nome); this.osso(nome + '1', padre, anca); this.osso(nome + '2', nome + '1', ginocchio);
    const [r1, r2, r3] = raggi; this.cap(nome + '1', anca, ginocchio, r1, r2, { k: 0.06, ...o }); this.cap(nome + '2', ginocchio, piede, r2, r3, { k: 0.03, ...o });
    if (o.piede) this.ell(nome + '2', somma(piede, o.piede.d || [0, 0, 0.02]), o.piede.r, { k: 0.025, c: o.piede.c || o.c, sigma: o.sigma }); return n;
  }
  // vernice: cambia il colore di tutto cio' che cade dentro la forma (solo sulle parti di certi colori, se dato)
  tinta(forma, colore, solo) { this.vernici.push({ f: forma.f, colore, solo: solo ? new Set([].concat(solo)) : null }); }
  macchia(c, r, colore, o = {}) { this.tinta(ellissoide(this._v(c), r, this._r(o.rot)), colore, o.solo); }
  // toppa: un pezzetto di superficie col suo disegno a pixel (occhi, bocca). n = direzione in cui guarda, w/h = mezze misure
  toppa(tipo, osso, c, n, w, h, o = {}) { this.toppe.push({ tipo, osso: this._n(osso), c: this._v(c), n: norma(this._v(n)), w, h, lato: this.lato, giro: (o.giro || 0) * (this.lato < 0 ? -1 : 1), alza: o.alza ?? 0.007, disegno: o.disegno || tipo }); }

  distanza(p) {
    let d = 1e9;
    for (const q of this.parti) { const dx = p[0] - q.c[0], dy = p[1] - q.c[1], dz = p[2] - q.c[2], lim = d + q.k + q.R; if (!q.taglia && d < 1e8 && dx * dx + dy * dy + dz * dz > lim * lim && lim > 0) continue; const e = q.f(p); d = q.taglia ? Math.max(d, -e) : smin(d, e, q.k); }
    return d;
  }
  gradiente(p, e = 0.004) { const f = (x, y, z) => this.distanza([x, y, z]), [x, y, z] = p; return [(f(x + e, y, z) - f(x - e, y, z)) / (2 * e), (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), (f(x, y, z + e) - f(x, y, z - e)) / (2 * e)]; }
  coloreIn(p) {
    let best = 1e9, chi = null; for (const q of this.parti) { if (q.taglia) continue; const dx = lun(meno(p, q.c)) - q.R; if (dx - q.prio > best) continue; const d = q.f(p) - q.prio; if (d < best) { best = d; chi = q; } }
    let c = typeof chi.col === 'function' ? chi.col(p, chi.t(p)) : chi.col;
    for (const v of this.vernici) if ((!v.solo || v.solo.has(c)) && v.f(p) < 0) c = typeof v.colore === 'function' ? v.colore(p) : v.colore;
    return c;
  }
  pesi(p, quanti = 4) {   // quali ossa muovono questo punto, e quanto
    const D = this.parti.map((q) => q.taglia ? 1e9 : q.f(p)), m = Math.min(...D), W = {}; let onda = 0, ow = 0;
    this.parti.forEach((q, i) => {
      const sg = q.sigma || 0.03, w = Math.exp(-Math.max(0, D[i] - m) / sg); if (w < 0.02) return; const t = q.t(p), n = q.ossa.length;
      if (n === 1) W[q.ossa[0]] = (W[q.ossa[0]] || 0) + w; else { const u = clamp(t * n - 0.5, 0, n - 1), j = Math.min(Math.floor(u), n - 2), r = u - j; W[q.ossa[j]] = (W[q.ossa[j]] || 0) + w * (1 - r); W[q.ossa[j + 1]] = (W[q.ossa[j + 1]] || 0) + w * r; }
      const o = typeof q.onda === 'function' ? q.onda(t) : q.onda; onda += o * w; ow += w;
    });
    const L = Object.entries(W).map(([n, w]) => [this.nomi[n], w]).filter((e) => e[0] !== undefined).sort((a, b) => b[1] - a[1]).slice(0, quanti), s = L.reduce((a, e) => a + e[1], 0) || 1;
    return { ossa: L.map((e) => [e[0], e[1] / s]), onda: ow ? onda / ow : 0 };
  }
  riquadro(m = 0.05) { const mn = [9, 9, 9], mx = [-9, -9, -9]; for (const q of this.parti) { if (q.taglia) continue; const pts = q.spina ? q.spina.map((s) => [s, s[3]]) : [[q.c, q.R]]; for (const [c, r] of pts) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], c[k] - r); mx[k] = Math.max(mx[k], c[k] + r); } } return [mn.map((v) => v - m), mx.map((v) => v + m)]; }
}

// ---------- dalla forma alla superficie (surface nets) ----------
export function superficie(s, passo) {
  let [mn, mx] = s.riquadro(passo * 2); const nx = Math.ceil((mx[0] - mn[0]) / passo) + 1, ny = Math.ceil((mx[1] - mn[1]) / passo) + 1, nz = Math.ceil((mx[2] - mn[2]) / passo) + 1, F = new Float32Array(nx * ny * nz);
  // x simmetrico attorno allo zero: cosi' le due meta' vengono uguali
  const ax = Math.max(Math.abs(mn[0]), Math.abs(mx[0])), n2 = Math.ceil(ax / passo) + 1, NX = n2 * 2 + 1, G0 = new Float32Array(NX * ny * nz), x0 = -n2 * passo;
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let x = 0; x < NX; x++, i++) G0[i] = s.distanza([x0 + x * passo, mn[1] + j * passo, mn[2] + k * passo]);
  const id = (x, y, z) => x + NX * (y + ny * z), V = [], cella = new Int32Array(NX * ny * nz).fill(-1), T = [];
  const SP = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], SPI = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < NX - 1; x++) {
    const i0 = id(x, y, z), oz = NX * ny, neg = (G0[i0] < 0) + (G0[i0 + 1] < 0) + (G0[i0 + NX] < 0) + (G0[i0 + NX + 1] < 0) + (G0[i0 + oz] < 0) + (G0[i0 + oz + 1] < 0) + (G0[i0 + oz + NX] < 0) + (G0[i0 + oz + NX + 1] < 0); if (neg === 0 || neg === 8) continue; const v = SP.map(([a, b, c]) => G0[id(x + a, y + b, z + c)]);
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of SPI) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += SP[a][0] + (SP[b][0] - SP[a][0]) * t; sy += SP[a][1] + (SP[b][1] - SP[a][1]) * t; sz += SP[a][2] + (SP[b][2] - SP[a][2]) * t; n++; }
    let p = [x0 + (x + sx / n) * passo, mn[1] + (y + sy / n) * passo, mn[2] + (z + sz / n) * passo];
    for (let it = 0; it < 3; it++) { const d = s.distanza(p), g = s.gradiente(p), l = dot(g, g); if (l < 1e-4) break; const m = clamp(d / l, -passo * 0.6, passo * 0.6); p = [p[0] - g[0] * m, p[1] - g[1] * m, p[2] - g[2] * m]; }
    cella[id(x, y, z)] = V.length; V.push(p);
  }
  const quad = (a, b, c, d, gira) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (gira) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < NX - 1; x++) {
    const a = G0[id(x, y, z)] < 0;
    if (a !== (G0[id(x + 1, y, z)] < 0)) quad(cella[id(x, y - 1, z - 1)], cella[id(x, y, z - 1)], cella[id(x, y, z)], cella[id(x, y - 1, z)], a);
    if (a !== (G0[id(x, y + 1, z)] < 0)) quad(cella[id(x - 1, y, z - 1)], cella[id(x - 1, y, z)], cella[id(x, y, z)], cella[id(x, y, z - 1)], a);
    if (a !== (G0[id(x, y, z + 1)] < 0)) quad(cella[id(x - 1, y - 1, z)], cella[id(x, y - 1, z)], cella[id(x, y, z)], cella[id(x - 1, y, z)], a);
  }
  return { V, T };
}
