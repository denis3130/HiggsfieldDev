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
export function matRot([x = 0, y = 0, z = 0] = []) {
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
  return { c, R: Math.sqrt(l2) / 2 + Math.max(ra, rb), f: (p) => conoTondo(p, a, b, ra, rb), t: (p) => clamp(dot(meno(p, a), d) / l2, 0, 1), a: () => norma(d) };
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
  return { c, R, f: (p) => cerca(p)[0], t: (p) => cerca(p)[1], a: (p) => { const u = cerca(p)[1] * (S.length - 1), i = Math.min(S.length - 2, Math.floor(u)); return norma(meno(S[i + 1], S[i])); }, spina: S };
}
const PROFILI = {   // quanto e' larga la lama lungo la sua lunghezza (0 = base, 1 = punta); a e b decidono dov'e' il punto piu' largo
  foglia: [0.62, 0.9], orecchio: [0.32, 0.72], coniglio: [0.34, 0.5], fiamma: [0.45, 1.15], piuma: [0.55, 0.62], pinna: [0.3, 0.55], spina: [0.12, 1.0], ciocca: [0.25, 1.0], ventaglio: [0.85, 0.20],
};
export function lama(base, punta, larga, spessa, o = {}) {   // foglie, orecchie, piume, pinne: una forma piatta a punta
  const Y0 = meno(punta, base), L = lun(Y0), Y = norma(Y0); let X = o.verso || [1, 0, 0]; X = norma(meno(X, per(Y, dot(X, Y)))); const Z = croce(X, Y);
  const [a, b] = PROFILI[o.profilo || 'foglia'], m = a / (a + b), top = Math.pow(m, a) * Math.pow(1 - m, b), prof = (s) => Math.pow(s, a) * Math.pow(1 - s, b) / top;
  const cx = (o.curva || [0, 0])[0], cz = (o.curva || [0, 0])[1], conca = o.conca || 0, denti = o.denti || 0, nd = o.nDenti || 5, sm = o.smerlo || 0, ns = o.nSmerlo || 3;
  const loc = (p) => { const q = meno(p, base), y = dot(q, Y), s = clamp(y / L, 0, 1); let x = dot(q, X) - cx * L * s * s, z = dot(q, Z) - cz * L * s * s; return [x, y, z, s]; };
  return { c: misto(base, punta, 0.5), R: L / 2 + larga + Math.abs(cx) * L + Math.abs(cz) * L + spessa, f(p) {
    let [x, y, z, s] = loc(p); const sc = clamp(s, 0.015, 0.985); let w = prof(sc);
    if (denti) { const u = (sc * nd) % 1; w *= 1 - denti * (1 - u) * (sc > 0.12 ? 1 : 0); }
    const W = Math.max(w * larga, 0.0035), H = Math.max((0.4 + 0.6 * w) * spessa * Math.min(1, w * 3), 0.0035); z -= conca * x * x / Math.max(larga, 0.01);
    const u = x / W, v = z / H, k0 = Math.hypot(u, v), k1 = Math.hypot(u / W, v / H) || 1e-6, d = k0 < 1e-6 ? -Math.min(W, H) : k0 * (k0 - 1) / k1, e = Math.max(-y, y - L * (sm ? 1 - sm * (0.5 - 0.5 * Math.cos(6.2832 * ns * x / larga)) - sm * 0.9 * Math.min(1.4, (x / larga) ** 2) : 1));
    if (sm && e > -0.02) return Math.max(d, e * 0.8);
    return e > 0 ? Math.hypot(Math.max(d, 0), e) : d;
  }, t: (p) => loc(p)[3], loc, larga: (v) => prof(clamp(v, 0.015, 0.985)) * larga, a: (p) => { const s = loc(p)[3]; return norma([Y[0] * L + 2 * L * s * (cx * X[0] + cz * Z[0]), Y[1] * L + 2 * L * s * (cx * X[1] + cz * Z[1]), Y[2] * L + 2 * L * s * (cx * X[2] + cz * Z[2])]); } };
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
  const M = matRot(rot), i = h.indexOf(Math.max(...h)), as = [M[i], M[3 + i], M[6 + i]];
  return { c, R: lun(h) + tondo, a: () => as, f(p) { const q = locale(M, c, p), x = Math.abs(q[0]) - h[0] + tondo, y = Math.abs(q[1]) - h[1] + tondo, z = Math.abs(q[2]) - h[2] + tondo; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - tondo; }, t: () => 0.5 };
}

// stoffa: un tubo sottile a sezione ovale che scende (giacche, gonne, cappotti, risvolti, cinture), con le pieghe e un'apertura davanti. prof = [[y, rx, rz], ...] dall'alto in basso
export function stoffa(c, prof, spess = 0.006, o = {}) {
  const M = matRot(o.rot), n = prof.length, y0 = prof[0][0], y1 = prof[n - 1][0], RR = Math.max(...prof.map((q) => Math.max(q[1], q[2]))) * (1 + (o.ampia || 0) * 1.4) + spess, H = Math.max(Math.abs(y0), Math.abs(y1)), np = o.pieghe || 0, am = o.ampia || 0, fa = o.fase || 0, ap = o.apre, ga = o.gira || 0;
  const sez = (y) => { let i = 0; while (i < n - 2 && y < prof[i + 1][0]) i++; const u = clamp((prof[i][0] - y) / (prof[i][0] - prof[i + 1][0]), 0, 1), e = u * u * (3 - 2 * u) * 0.6 + u * 0.4; return [prof[i][1] + (prof[i + 1][1] - prof[i][1]) * e, prof[i][2] + (prof[i + 1][2] - prof[i][2]) * e]; };
  return { c, R: Math.hypot(RR, H) + 0.01, f(p) {
    const q = locale(M, c, p), y = clamp(q[1], y1, y0), s = (y0 - y) / (y0 - y1); let [a, b] = sez(y); const an = Math.atan2(q[0] / a, q[2] / b); if (np) { const w = 1 + am * Math.pow(s, 1.2) * (Math.sin(an * np + fa) + 0.35 * Math.sin(an * (np * 2 - 1) + fa * 2.3)); a *= w; b *= w; }
    const k0 = Math.hypot(q[0] / a, q[2] / b), k1 = Math.hypot(q[0] / (a * a), q[2] / (b * b)) || 1e-6, d = Math.abs(k0 * (k0 - 1) / k1) - spess; let e = Math.max(q[1] - y0, y1 + (o.orlo ? o.orlo[1] * (1 - Math.abs(Math.sin(an * o.orlo[0] * 0.5))) : 0) - q[1]); if (ap) { let g = Math.abs(an - ga); if (g > Math.PI) g = 2 * Math.PI - g; e = Math.max(e, (ap[0] + (ap[1] - ap[0]) * s - g) * Math.min(a, b)); }
    return e > 0 ? Math.hypot(Math.max(d, 0), e) - (d < 0 ? 0 : 0) : Math.max(d, -spess * 2);
  }, t: (p) => clamp((y0 - locale(M, c, p)[1]) / (y0 - y1), 0, 1) };
}

// ---------- lo scultore: raccoglie parti, ossa e vernice di una specie ----------
export class Scultore {
  constructor() { this.parti = []; this.ossa = []; this.nomi = {}; this.vernici = []; this.toppe = []; this.lato = 0; }
  _n(s) { return s == null ? s : s.replace('$', this.lato < 0 ? 'D' : 'S'); }
  _v(p) { return this.lato < 0 ? [-p[0], p[1], p[2]] : p; }
  _r(r) { return r && this.lato < 0 ? [r[0], -(r[1] || 0), -(r[2] || 0)] : r; }
  osso(nome, padre, pos) { nome = this._n(nome); if (nome in this.nomi) return nome; this.nomi[nome] = this.ossa.length; this.ossa.push({ nome, padre: this._n(padre), pos: this._v(pos) }); return nome; }
  sim(fn) { for (const l of [1, -1]) { this.lato = l; fn(l); } this.lato = 0; }
  _parte(forma, osso, o) { if (o.inc) { const f0 = forma.f, g = o.inc; forma = { ...forma, f: (p) => { const d = f0(p); return d > 0.25 ? d : d + g(p); } }; }   // o: k = quanto si fonde con il resto, c = colore (nome o funzione), onda = quanto ondeggia (0..1 o funzione di t), taglia = scava invece di aggiungere
    const ossa = (Array.isArray(osso) ? osso : [osso]).map((n) => this._n(n)); this.parti.push({ ...forma, ossa, k: o.k ?? 0.04, col: o.c || 'base', onda: o.onda || 0, prio: o.prio || 0, sf: o.sf, dritto: o.dritto, lato: this.lato, taglia: !!o.taglia, sigma: o.sigma, fitto: o.fitto || 0, tri: o.tri || 0 }); return forma;
  }
  ell(osso, c, r, o = {}) { if (o.c === 'naso') { const g = Math.max(0.0018, r[0] * 0.10); this.tinta(ellissoide(this._v(c), r.map((q) => q + g), this._r(o.rot)), 'naso', null, g * 0.5); } return this._parte(ellissoide(this._v(c), r, this._r(o.rot)), osso, o); }   // il naso ha il suo colore pieno, non mescolato col pelo intorno
  cap(osso, a, b, ra, rb, o = {}) { return this._parte(capsula(this._v(a), this._v(b), ra, rb), osso, o); }
  tubo(osso, punti, raggi, o = {}) { return this._parte(catena(punti.map((p) => this._v(p)), raggi, o.tratti), osso, o); }
  lama(osso, a, b, w, t, o = {}) { const oo = { ...o, verso: this._v(o.verso || [1, 0, 0]) }; if (this.lato < 0) { oo.curva = o.curva ? [o.curva[0], -o.curva[1]] : undefined; oo.conca = -(o.conca || 0); } return this._parte(lama(this._v(a), this._v(b), w, t, oo), osso, o); }
  riv(osso, c, prof, tondo, o = {}) { return this._parte(rivoluzione(this._v(c), prof, tondo, this._r(o.rot)), osso, o); }
  stoffa(osso, c, prof, spess, o = {}) { const l = this.lato < 0; return this._parte(stoffa(this._v(c), prof, spess, { ...o, rot: this._r(o.rot), gira: l ? -(o.gira || 0) : o.gira }), osso, o); }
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
  tinta(forma, colore, solo, sf) { this.vernici.push({ f: forma.f, colore, sf, solo: solo ? new Set([].concat(solo)) : null }); }
  macchia(c, r, colore, o = {}) { this.tinta(ellissoide(this._v(c), r, this._r(o.rot)), colore, o.solo, o.sf); }
  // toppa: un pezzetto di superficie col suo disegno a pixel (occhi, bocca). n = direzione in cui guarda, w/h = mezze misure
  toppa(tipo, osso, c, n, w, h, o = {}) { this.toppe.push({ tipo, osso: this._n(osso), c: this._v(c), n: norma(this._v(n)), w, h, lato: this.lato, giro: (o.giro || 0) * (this.lato < 0 ? -1 : 1), disegno: o.disegno || tipo, su: o.su && this._v(o.su) }); }

  // una copia con solo alcune parti (le ossa e la vernice restano quelle): serve per le cose minute, che hanno una maglia fitta tutta loro
  solo(f) { const t = Object.assign(new Scultore(), { ossa: this.ossa, nomi: this.nomi, vernici: this.vernici, toppe: this.toppe }); t.parti = this.parti.filter(f); return t.prepara(); }
  // porta una traccia a filo di quello che e' gia' scolpito (cinghie, tracolle): segue le curve e passa dritta sopra gli incavi
  posa(punti, fuori = 0.004, n = 30) {
    const P = catena(punti, [0.01, 0.01], n).spina.map((q) => q.slice(0, 3)), N = []; const su = (p) => { let g = [0, 0, 1]; for (let k = 0; k < 14; k++) { const d = this.distanza(p) - fuori; g = norma(this.gradiente(p)); if (Math.abs(d) < 0.0003) break; p = meno(p, per(g, Math.max(-0.03, Math.min(0.03, d * 0.9)))); } return [p, g]; };
    P.forEach((p, i) => { [P[i], N[i]] = su(p); }); for (let k = 0; k < 40; k++) for (let i = 1; i < P.length - 1; i++) { const m = misto(P[i - 1], P[i + 1], 0.5), e = dot(meno(m, P[i]), N[i]); if (e > 0) P[i] = somma(P[i], per(N[i], e)); }
    for (let k = 0; k < 24; k++) { const Q = P.map((p, i) => i && i < P.length - 1 ? misto(p, misto(P[i - 1], P[i + 1], 0.5), 0.7) : p); Q.forEach((p, i) => { const d = this.distanza(p); P[i] = d < fuori ? somma(p, per(N[i], (fuori - d) * (k < 16 ? 1 : 0.35))) : p; }); }
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + lun(meno(P[i], P[i - 1]))); const m = Math.max(8, Math.round(n * 0.4)), O = []; for (let k = 0, j = 0; k <= m; k++) { const u = L[L.length - 1] * k / m; while (j < P.length - 2 && L[j + 1] < u) j++; O.push(misto(P[j], P[j + 1], (u - L[j]) / Math.max(1e-6, L[j + 1] - L[j]))); } return O;   // punti a passo uguale: la curva non fa pieghe
  }

  // indice nello spazio: ogni cubetto di spazio ricorda solo le parti che lo riguardano, cosi' scolpire fine non costa di piu'
  prepara(cella = 0.02) { const [mn, mx] = this.riquadro(0.16); this.ix = { mn, c: cella, n: mx.map((v, k) => Math.ceil((v - mn[k]) / cella)), t: [] }; this.kmax = Math.max(0, ...this.parti.map((q) => q.k)); return this; }
  vicine(p) {
    const I = this.ix; if (!I) return this.parti; const x = Math.floor((p[0] - I.mn[0]) / I.c), y = Math.floor((p[1] - I.mn[1]) / I.c), z = Math.floor((p[2] - I.mn[2]) / I.c); if (x < 0 || y < 0 || z < 0 || x >= I.n[0] || y >= I.n[1] || z >= I.n[2]) return this.parti;
    const i = x + I.n[0] * (y + I.n[1] * z); let L = I.t[i]; if (L) return L; const c = [I.mn[0] + (x + 0.5) * I.c, I.mn[1] + (y + 0.5) * I.c, I.mn[2] + (z + 0.5) * I.c], h = I.c * 2.3, km = this.kmax * 0.4, D = this.parti.map((q) => q.f(c)); let m = 1e9, mp = 1e9; this.parti.forEach((q, j) => { if (!q.taglia) { m = Math.min(m, D[j]); mp = Math.min(mp, D[j] - q.prio); } });
    L = this.parti.filter((q, j) => q.taglia ? D[j] < h + 0.01 : D[j] - m < h + q.k + km || D[j] - q.prio - mp < h + 0.012); I.t[i] = L; return L;
  }
  distanza(p) { let d = 1e9; for (const q of this.vicine(p)) { const e = q.f(p); d = q.taglia ? Math.max(d, -e) : smin(d, e, q.k); } return d; }
  gradiente(p, e = 0.004) { const f = (x, y, z) => this.distanza([x, y, z]), [x, y, z] = p; return [(f(x + e, y, z) - f(x - e, y, z)) / (2 * e), (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), (f(x, y, z + e) - f(x, y, z - e)) / (2 * e)]; }
  coloreIn(p) {
    let best = 1e9, chi = null; for (const q of this.parti) { if (q.taglia) continue; const dx = lun(meno(p, q.c)) - q.R; if (dx - q.prio > best) continue; const d = q.f(p) - q.prio; if (d < best) { best = d; chi = q; } }
    let c = typeof chi.col === 'function' ? chi.col(p, chi.t(p), chi) : chi.col;
    for (const v of this.vernici) if ((!v.solo || v.solo.has(c)) && v.f(p) < 0) c = typeof v.colore === 'function' ? v.colore(p) : v.colore;
    return c;
  }
  // miscela di colori nel punto p: { nome: peso }. Una parte puo' dare un nome solo o [[nome, peso], ...]
  miscela(p, sf = 0.0022) {
    const L = this.vicine(p), D = []; let m = 1e9; for (const q of L) { const d = q.taglia ? 1e9 : q.f(p) - q.prio; D.push(d); if (d < m) m = d; } let W = {}, tot = 0;
    L.forEach((q, i) => { const w = Math.exp(-(D[i] - m) / (q.sf || sf)); if (w < 0.02) return; const c = typeof q.col === 'function' ? q.col(p, q.t(p), q) : q.col; if (typeof c === 'string') W[c] = (W[c] || 0) + w; else for (const [n, k] of c) W[n] = (W[n] || 0) + w * k; tot += w; }); for (const n in W) W[n] /= tot;
    for (const v of this.vernici) { const e = v.sf || sf, d = v.f(p); if (d > e) continue; const k = d < -e ? 1 : 0.5 - d / e * 0.5; let mosso = 0; for (const n in W) if (!v.solo || v.solo.has(n)) { mosso += W[n] * k; W[n] *= 1 - k; } if (mosso > 0) { const c = typeof v.colore === 'function' ? v.colore(p) : v.colore; if (Array.isArray(c)) for (const [n, k] of c) W[n] = (W[n] || 0) + mosso * k; else W[c] = (W[c] || 0) + mosso; } } return W;
  }
  chi(p) { let m = 1e9, r = null; for (const q of this.vicine(p)) { if (q.taglia) continue; const d = q.f(p) - q.prio; if (d < m) { m = d; r = q; } } return r; }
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
export function griglia(s, passo) { const [mn, mx] = s.riquadro(passo * 3), n2 = Math.ceil(Math.max(Math.abs(mn[0]), Math.abs(mx[0])) / passo / 4) * 4, B = (a) => Math.ceil(a / 8) * 8; return { passo, x0: -n2 * passo, y0: mn[1], z0: mn[2], nx: n2 * 2, ny: B((mx[1] - mn[1]) / passo), nz: B((mx[2] - mn[2]) / passo) }; }
export function riempi(s, g, F, zb0, zb1) {   // blocchi di 8x8x8: quelli lontani dalla superficie si saltano
  const { passo: h, nx, ny } = g, r = 8 * h * 0.87; for (let bz = zb0; bz < zb1; bz++) for (let by = 0; by < ny / 8; by++) for (let bx = 0; bx < nx / 8; bx++) {
    const d = s.distanza([g.x0 + (bx * 8 + 3.5) * h, g.y0 + (by * 8 + 3.5) * h, g.z0 + (bz * 8 + 3.5) * h]), via = Math.abs(d) > r * 1.5 + 0.012; for (let z = bz * 8; z < bz * 8 + 8; z++) for (let y = by * 8; y < by * 8 + 8; y++) { let i = bx * 8 + nx * (y + ny * z); for (let x = bx * 8; x < bx * 8 + 8; x++, i++) F[i] = via ? d : s.distanza([g.x0 + x * h, g.y0 + y * h, g.z0 + z * h]); } }
}
export function superficie(s, g, F) {
  const { passo, nx, ny, nz } = g, X = 1, Y = nx, Z = nx * ny, V = [], T = [], cella = new Int32Array(nx * ny * nz).fill(-1), SP = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], OF = SP.map(([a, b, c]) => a * X + b * Y + c * Z), SPI = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + nx * (y + ny * z); let neg = 0; for (let k = 0; k < 8; k++) { v[k] = F[i + OF[k]]; if (v[k] < 0) neg++; } if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of SPI) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += SP[a][0] + (SP[b][0] - SP[a][0]) * t; sy += SP[a][1] + (SP[b][1] - SP[a][1]) * t; sz += SP[a][2] + (SP[b][2] - SP[a][2]) * t; n++; }
    let p = [g.x0 + (x + sx / n) * passo, g.y0 + (y + sy / n) * passo, g.z0 + (z + sz / n) * passo];
    for (let it = 0; it < 2; it++) { const d = s.distanza(p), q = s.gradiente(p, passo * 0.4), l = dot(q, q); if (l < 1e-4) break; const m = clamp(d / l, -passo * 0.6, passo * 0.6); p = [p[0] - q[0] * m, p[1] - q[1] * m, p[2] - q[2] * m]; }
    cella[i] = V.length; V.push(p);
  }
  const quad = (a, b, c, d, gira) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (gira) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + nx * (y + ny * z), a = F[i] < 0; if (a !== (F[i + X] < 0)) quad(cella[i - Y - Z], cella[i - Z], cella[i], cella[i - Y], a); if (a !== (F[i + Y] < 0)) quad(cella[i - X - Z], cella[i - X], cella[i], cella[i - Z], a); if (a !== (F[i + Z] < 0)) quad(cella[i - X - Y], cella[i - Y], cella[i], cella[i - X], a); }
  return { V, T };
}
