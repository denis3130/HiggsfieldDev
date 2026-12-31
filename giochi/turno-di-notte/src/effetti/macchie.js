// I disegni di sangue, fori e fumo, calcolati una volta all'avvio: prima lo spessore, poi da quello colore, trasparenza e rilievo (il sangue fresco luccica sui bordi).
import * as THREE from '../../lib/three/three.module.js';

function casuale(seme) { let s = seme >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rumore(seme, n = 64) { const r = casuale(seme), a = Float32Array.from({ length: n * n }, r), g = (x, y) => a[((y % n + n) % n) * n + (x % n + n) % n]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a_ = u * u * (3 - 2 * u), b_ = v * v * (3 - 2 * v); return (g(i, j) * (1 - a_) + g(i + 1, j) * a_) * (1 - b_) + (g(i, j + 1) * (1 - a_) + g(i + 1, j + 1) * a_) * b_; }; }
const sfuma = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mescola = (a, b, t) => a + (b - a) * t;

function daCampo(L, h, tinta, rilievo) { // h: spessore; tinta(h, x, y) → [r, g, b, copertura] 0..1 (colori come si vedono)
  const c = new Uint8Array(L * L * 4), n = new Uint8Array(L * L * 4), H = (x, y) => h[Math.min(L - 1, Math.max(0, y)) * L + Math.min(L - 1, Math.max(0, x))];
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4, t = tinta(h[y * L + x], x / L, y / L), bordo = sfuma(0, .03, Math.min(x, y, L - 1 - x, L - 1 - y) / L); for (let k = 0; k < 3; k++) c[i + k] = 255 * t[k]; c[i + 3] = 255 * t[3] * bordo;
    const dx = (H(x + 1, y) - H(x - 1, y)) * rilievo, dy = (H(x, y + 1) - H(x, y - 1)) * rilievo, l = Math.hypot(dx, dy, 1); n[i] = 127.5 - 127.5 * dx / l; n[i + 1] = 127.5 - 127.5 * dy / l; n[i + 2] = 127.5 + 127.5 / l; n[i + 3] = 255;
  }
  const fai = (d, s) => { const t = new THREE.DataTexture(d, L, L, THREE.RGBAFormat); t.colorSpace = s; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; return { colore: fai(c, THREE.SRGBColorSpace), normale: fai(n, THREE.NoColorSpace) };
}
// goccia allungata: aggiunge spessore dove non ce n'è gia' di piu'
function goccia(h, L, cx, cy, r, lungo = 1, ang = 0, alto = 1, storto = null) {
  const R = Math.ceil(r * lungo * 1.3), c = Math.cos(ang), s = Math.sin(ang); for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(L, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(L, cx + R); x++) { const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / lungo, v = -dx * s + dy * c; let d = Math.hypot(u, v) / r; if (storto) d *= 1 + (storto(x * .06, y * .06) - .5) * .55 + (storto(x * .21 + 9, y * .21) - .5) * .22; if (d < 1) { const k = alto * Math.sqrt(1 - d * d), i = y * L + x; h[i] = Math.max(h[i], k) + .10 * Math.min(h[i], k); } }
}
const SANGUE = (h) => { const s = Math.min(1, h); return [mescola(.56, .27, sfuma(.08, .95, s)), mescola(.050, .020, s), mescola(.045, .020, s), sfuma(.02, .20, s) * mescola(.70, .96, sfuma(.05, .5, s))]; };

function schizzo(L, seme, cola) {
  const h = new Float32Array(L * L), r = casuale(seme), z = rumore(seme + 7), c = L / 2, giu = -1; let x = c, y = cola ? c * 1.32 : c, a = r() * 6.28;
  for (let i = 0; i < 22; i++) { goccia(h, L, x, y, L * mescola(.014, .058, r() ** 1.6), 1 + r() * 1.1, a, .28 + r() * .55, z); a += (r() - .5) * 2.4; x += Math.cos(a) * L * .052; y += Math.sin(a) * L * .046; x = mescola(x, c, .14); y = mescola(y, cola ? c * 1.32 : c, .14); }
  for (let i = 0; i < 330; i++) { const q = r() * 6.28, d = L * (.05 + .42 * r() ** 1.25), g = L * mescola(.0028, .0175, r() ** 4) * (1.25 - d / L), px = c + Math.cos(q) * d, py = (cola ? c * 1.32 : c) + Math.sin(q) * d * (cola ? .8 : 1); goccia(h, L, px, py, g, 1 + 2.6 * r() * d / L * 2, q, .35 + r() * .5, r() < .5 ? z : null); if (r() < .16) for (let k = 1; k < 5; k++) goccia(h, L, px + Math.cos(q) * g * k * 1.8, py + Math.sin(q) * g * k * 1.8, g * (.55 - k * .09), 1.4, q, .3); }
  if (cola) for (let i = 0; i < 9; i++) { const px = c + (r() - .5) * L * .30, py = c * 1.30 + (r() - .5) * L * .1, l = L * mescola(.10, .52, r() ** 1.4), g = L * mescola(.0035, .0085, r()); let q = px; for (let k = 0; k < l; k += g * .8) { q += (r() - .5) * g * .22; goccia(h, L, q, py + giu * k, g * (1 - .35 * k / l), 1.3, Math.PI / 2, .34); } goccia(h, L, q, py + giu * l, g * 1.75, 1.35, Math.PI / 2, .85); }
  return daCampo(L, h, SANGUE, L / 40);
}
function pozza(L) {
  const h = new Float32Array(L * L), z = rumore(31), c = L / 2, r = casuale(5); const M = Array.from({ length: 9 }, () => { const a = r() * 6.28, d = r() * .15; return [.5 + Math.cos(a) * d, .5 + Math.sin(a) * d, .15 + r() * .13]; });
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { let f = 0; for (const [a, b, k] of M) f += Math.exp(-(((x / L - a) / k) ** 2 + ((y / L - b) / k) ** 2) * 1.6); f += (z(x * 14 / L, y * 14 / L) - .5) * .34 + (z(x * 46 / L, y * 46 / L) - .5) * .07; h[y * L + x] = sfuma(1.05, 1.5, f) * .55 + sfuma(1.5, 4, f) * .3; }
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = L * (.34 + .12 * r()); goccia(h, L, c + Math.cos(a) * d, c + Math.sin(a) * d, L * mescola(.004, .016, r() ** 2), 1.2, a, .5, z); } return daCampo(L, h, h_ => { const [a, b, c_, d] = SANGUE(h_ * 1.25); return [a * .82, b, c_, d]; }, L / 34);
}
function foro(L, tipo) {
  const h = new Float32Array(L * L), z = rumore(tipo === 'metallo' ? 12 : 44), r = casuale(9), raggi = Array.from({ length: 13 }, () => [r() * 6.28, .16 + r() * .32, .5 + r()]);
  const D = (x, y) => { const u = x - .5, v = y - .5, a = Math.atan2(v, u), d = Math.hypot(u, v); return [d * (1 + (z(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9) - .5) * (tipo === 'metallo' ? .3 : 1.1) + (z(x * 34, y * 34) - .5) * .28), a, d]; };
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const [d] = D(x / L, y / L); h[y * L + x] = tipo === 'metallo' ? .5 - .5 * sfuma(.22, .02, d) + .22 * Math.exp(-(((d - .235) / .035) ** 2)) : .5 - .22 * sfuma(.34, .27, d) - .28 * sfuma(.16, .06, d) + (d < .3 ? (z(x * 60 / L, y * 60 / L) - .5) * .16 : 0); }
  if (tipo === 'vetro') return daCampo(L, h.fill(0), (_, x, y) => { const u = x - .5, v = y - .5, d = Math.hypot(u, v), a = Math.atan2(v, u); let k = sfuma(.055, .035, d) * .9; for (const [q, l, s] of raggi) { let e = a - q + (z(d * 20 + q * 9, q * 5) - .5) * .26; e -= Math.round(e / 6.2832) * 6.2832; const w = Math.abs(e) * d; if (d < l) k = Math.max(k, sfuma(.0036 * s, .0008, w) * (1 - d / l * .7)); } k = Math.max(k, sfuma(.0045, .001, Math.abs(d - .10 - (z(a * 2 + 9, 3) - .5) * .07)) * .55 * (z(a * 3 + 20, 8) > .42 ? 1 : 0)); const buio = sfuma(.038, .026, d); return [mescola(.86, .03, buio), mescola(.92, .04, buio), mescola(.92, .04, buio), k]; }, 1);
  return daCampo(L, h, (_, x, y) => { const [d, a, v] = D(x, y), n = z(x * 50, y * 50); if (tipo === 'metallo') { const buio = sfuma(.17, .13, d), c = mescola(.52 + .3 * Math.exp(-(((d - .20) / .03) ** 2)), .02, buio) * (.85 + .3 * n); return [c, c, c * 1.01, sfuma(.30, .22, d)]; } const buio = sfuma(.115, .07, d), rotto = sfuma(.33, .29, d), c = mescola(.70, .62, n) * mescola(1, .10, buio); return [c, c * .965, c * .90, Math.max(rotto * .94, sfuma(.5, .2, v) * .20 * n)]; }, L / 9);
}
const LATO = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 256 : 512;
export const disegni = {
  schizzo: () => schizzo(LATO, 21, false), schizzo2: () => schizzo(LATO, 77, true), pozza: () => pozza(LATO), foro: () => foro(256, 'muro'), foro_metallo: () => foro(128, 'metallo'), foro_vetro: () => foro(256, 'vetro'),
  // sangue sulla vista quando si viene feriti: rosso e verde = pendenza (piega l'immagine), blu = spessore, alfa = quanto tardi compare ogni goccia
  schermo() {
    const L = LATO * 2, h = new Float32Array(L * L), a = new Uint8Array(L * L).fill(255), d = new Uint8Array(L * L * 4), r = casuale(404), z = rumore(91);
    // schizzi a gruppi: una goccia grossa storta, le piu' fini sparse a ventaglio nel verso del colpo; tutto il gruppo compare insieme
    const segna = (x, y, R, k) => { for (let j = Math.max(0, Math.floor(y - R)); j < Math.min(L, y + R); j++) for (let u = Math.max(0, Math.floor(x - R)); u < Math.min(L, x + R); u++) if ((u - x) ** 2 + (j - y) ** 2 < R * R) a[j * L + u] = Math.min(a[j * L + u], k); };
    const metti = (x, y, g, lungo, ang, alto, k) => { if (x < 0 || y < 0 || x > L || y > L) return; g = Math.max(g, 1.3); goccia(h, L, x, y, g, lungo, ang, alto, g > 4 ? z : null); segna(x, y, g * lungo * 1.35 + 2, k); };
    for (let i = 0; i < 46; i++) {
      const q = i * 2.39996 + r() * .5, dove = .27 + .33 * r() ** .8, x = L * (.5 + Math.cos(q) * dove), y = L * (.5 + Math.sin(q) * dove), verso = q + (r() - .5) * 1.9, tardi = r(), forza = .35 + .65 * r() ** 1.5, k = () => 255 * Math.min(1, tardi * .86 + r() * .14);
      const g = L * mescola(.0045, .0165, forza ** 2) * (.7 + .5 * r()); metti(x, y, g, 1.1 + r() * .7, verso, .55 + r() * .45, k()); for (let j = 0; j < 3; j++) metti(x + Math.cos(verso + (r() - .5) * 2) * g * (.6 + r()), y + Math.sin(verso + (r() - .5) * 2) * g * (.6 + r()), g * (.3 + .4 * r()), 1 + r() * .8, verso, .4 + r() * .5, k());
      for (let j = 0, n = 12 + 30 * forza; j < n; j++) { const v = verso + (r() - .5) * (1.1 + r()), D = L * (.012 + .105 * forza * r() ** 1.5), px = x + Math.cos(v) * D, py = y + Math.sin(v) * D; metti(px, py, L * mescola(.0011, .0052, r() ** 3) * (1.15 - .5 * D / (L * .117)), 1 + 1.7 * r() * D / (L * .117), v, .35 + r() * .5, k()); }
      if (g > L * .009 && r() < .55) { const kk = k(); let px = x, w = g * .36, l = L * mescola(.03, .13, r()); for (let t = 0; t < l; t += w * .7) { px += (r() - .5) * w * .3; goccia(h, L, px, y - t, w * (1 - .35 * t / l), 1.2, 1.57, .30); segna(px, y - t, w * 1.6 + 1, kk); } }
    }
    const H = (x, y) => h[Math.min(L - 1, Math.max(0, y)) * L + Math.min(L - 1, Math.max(0, x))]; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = y * L + x, m = L / 90; d[i * 4] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (H(x + 1, y) - H(x - 1, y)) * m)); d[i * 4 + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (H(x, y + 1) - H(x, y - 1)) * m)); d[i * 4 + 2] = 255 * Math.min(1, h[i]); d[i * 4 + 3] = a[i]; }
    const t = new THREE.DataTexture(d, L, L, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  },
  fumo() { const L = 256, d = new Uint8Array(L * L * 4), a = rumore(3, 8), b = rumore(5, 16), c = rumore(8, 32), e = rumore(13, 64); for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const u = x / L, v = y / L, i = (y * L + x) * 4, f = a(u * 8, v * 8) * .5 + b(u * 16, v * 16) * .28 + c(u * 32, v * 32) * .15 + e(u * 64, v * 64) * .07; d[i] = 255 * f; d[i + 1] = 255 * sfuma(.25, .75, b(u * 16 + .5, v * 16) * .5 + c(u * 32, v * 32) * .3 + e(u * 64, v * 64) * .2); d[i + 3] = 255; } const t = new THREE.DataTexture(d, L, L, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; },
};
