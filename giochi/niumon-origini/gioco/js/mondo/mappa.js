// La valle: alture, sentieri, luoghi. Tutto nasce da funzioni, quindi e' sempre uguale e non pesa niente da scaricare.
export const META = 200, N = META * 2 + 1, LIVELLO_ACQUA = 0;
export const LUOGHI = {
  campo: { x: 0, z: 140, r: 21, nome: 'Campo Base' }, prato: { x: 0, z: 66, r: 48, nome: 'Prato delle Orecchie' }, bosco: { x: -108, z: 28, r: 60, nome: 'Bosco Fumoso' }, lago: { x: 108, z: 40, r: 50, nome: 'Lago Specchio' },
  balze: { x: -100, z: -92, r: 56, nome: 'Balze di Carbone' }, altopiano: { x: 100, z: -92, r: 56, nome: 'Altopiano del Vento' }, cerchio: { x: 0, z: -140, r: 34, nome: 'Cerchio Antico' },
};
export const SENTIERI = [
  [[0, 132], [5, 104], [-3, 84], [-2, 64]], [[-2, 64], [-38, 60], [-74, 44], [-108, 30], [-130, 2], [-124, -36], [-104, -78]], [[-2, 64], [30, 66], [55, 56], [60, 22], [66, -14], [84, -46], [102, -84]],
  [[-2, 64], [4, 30], [-6, -6], [2, -44], [0, -84], [0, -128]], [[-6, -6], [-44, -34], [-84, -70]], [[2, -44], [40, -52], [84, -72]], [[14, 142], [44, 128], [70, 100], [74, 76]],
  [[-108, 30], [-116, 38], [-121, 41]], [[102, -84], [106, -66], [104, -50], [109, -34], [112, -22]], [[102, -84], [108, -94], [112, -100]],
];
// luoghi grandiosi: la Cascata (dalla sorgente al salto), il Grande Albero nel cuore del bosco, il Cerchio del Vento in cima all'altopiano
export const CASCATA = { corso: [[111.5, -57], [114, -47], [118.5, -37], [117.5, -27], [120, -17], [120.6, -10.5]], letto: [[111.5, -57], [114, -47], [118.5, -37], [117.5, -27], [120, -17], [120.6, -10.5], [121, 5]], quota: 13.2, r: 11.5 }, ALBERO = { x: -132, z: 44, r: 15.5 }, VENTO = { x: 112, z: -108, r: 9.5 };
const dSpezzata = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], ex = P[i + 1][0] - ax, ez = P[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); m = Math.min(m, (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2); } return Math.sqrt(m); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lisc = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const casuale = hash;
export function rumore(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); }
export const fbm = (x, y) => (rumore(x, y) * 0.55 + rumore(x * 2.1 + 5.3, y * 2.1 + 1.7) * 0.28 + rumore(x * 4.3 + 2.1, y * 4.3 + 8.9) * 0.17) * 2 - 1;
const dLuogo = (l, x, z) => Math.hypot(x - l.x, z - l.z) / l.r;
function dSentieri(x, z) { let m = 1e9; for (const s of SENTIERI) for (let i = 0; i < s.length - 1; i++) { const [ax, az] = s[i], [bx, bz] = s[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), d = (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2; if (d < m) m = d; } return Math.sqrt(m) + (rumore(x * 0.23, z * 0.23) - 0.5) * 2.2; }

function calcola(x, z) {
  const L = LUOGHI, wx = x + (rumore(x * 0.03, z * 0.03 + 4) - 0.5) * 18, wz = z + (rumore(x * 0.03 + 9, z * 0.03) - 0.5) * 18, ds = dSentieri(x, z);
  const bal = 1 - lisc(0.62, 1.18, dLuogo(L.balze, wx, wz)), alt = 1 - lisc(0.62, 1.18, dLuogo(L.altopiano, wx, wz)), cer = 1 - lisc(0.95, 1.55, dLuogo(L.cerchio, x, z)), cam = 1 - lisc(0.85, 1.5, dLuogo(L.campo, x, z)), bos = 1 - lisc(0.75, 1.15, dLuogo(L.bosco, wx, wz)), dl = dLuogo(L.lago, x + (rumore(x * 0.05, z * 0.05) - 0.5) * 16, z + (rumore(x * 0.05 + 3, z * 0.05 + 7) - 0.5) * 16);
  let g = 3.6 + fbm(x / 62, z / 62) * 4.2 + fbm(x / 21 + 9, z / 21) * 0.9; g += bal * (13 + fbm(x / 30, z / 30 + 5) * 5) + alt * (15 + fbm(x / 34 + 3, z / 34) * 3.5); g = mix(g, 9, cer); g = mix(g, 4, cam); g = Math.max(g, 1.6);
  // terrazze con le pareti di roccia, come i gradoni dei percorsi; vicino ai sentieri diventano rampe
  const passo = 3.6, k = Math.floor(g / passo), f = g / passo - k, terr = passo * (k + lisc(0.40, 0.60, f)) + (rumore(x * 0.12, z * 0.12) - 0.5) * 0.5, forza = clamp(0.35 + bal * 0.65 + alt * 0.65, 0, 1) * lisc(3.5, 9, ds) * (1 - cam) * (1 - cer * 0.8) * (1 - bos * 0.75); let h = mix(g, terr, forza);
  // sperone della cascata: un braccio di roccia che esce dall'altopiano e finisce a picco sul lago, con il letto del torrente scavato in mezzo
  if (x > 88 && x < 150 && z > -72 && z < 8) { const d = dSpezzata(CASCATA.corso, x, z), bordo = (rumore(x * 0.16 + 3, z * 0.16) - 0.5) * 3.2 + (rumore(x * 0.45, z * 0.45 + 9) - 0.5) * 1.3, dentro = 1 - lisc(CASCATA.r - 1.6, CASCATA.r + 1.3, d + bordo + lisc(-16, -9, z) * 1.2); if (dentro > 0) { const l = dSpezzata(CASCATA.letto, x, z), q = CASCATA.quota - (z + 28) * 0.028 + (rumore(x * 0.11, z * 0.11 + 40) - 0.5) * 0.9 * lisc(1.5, 5, l) + lisc(5, 10, d) * (rumore(x * 0.07 + 8, z * 0.07) - 0.25) * 1.6; h = mix(h, Math.max(h * lisc(-40, -58, z), q), dentro); h -= dentro * (1 - lisc(1.2, 3.0, l)) * 1.15 * lisc(-60, -55, z); } }
  // lago
  const lago = 1 - lisc(0.70, 1.16, dl), sper = x > 88 && x < 150 && z < 6 ? 1 - lisc(CASCATA.r - 1.0, CASCATA.r + 1.2, dSpezzata(CASCATA.corso, x, z) + (rumore(x * 0.16 + 3, z * 0.16) - 0.5) * 3.2 + (rumore(x * 0.45, z * 0.45 + 9) - 0.5) * 1.3 + lisc(-16, -9, z) * 1.2) : 0; h = mix(h, mix(0.9, -5.5, lisc(0.30, 0.95, lago)), lisc(0, 0.42, lago) * (1 - sper)); { const d = Math.hypot(x - 121, z - 5); h -= (1 - lisc(3, 12, d)) * (1 - sper) * 2.6; }   // sotto il salto la pozza e' fonda
  { const d = Math.hypot(x - ALBERO.x, z - ALBERO.z); h = mix(h, 2.6 + 1.5 * (1 - lisc(0, 9, d)), 1 - lisc(9, 19, d)); }   // il Grande Albero sta su un dosso, in mezzo a una radura
  { const d = Math.hypot(x - VENTO.x, z - VENTO.z); h = mix(h, 21.6, 1 - lisc(VENTO.r - 1, VENTO.r + 7, d)); }
  // corona di colline tutt'attorno: pendii troppo ripidi per salire, ma bassi, cosi' dietro si vedono i monti lontani
  const R = Math.hypot(x, z) + (rumore(x * 0.045, z * 0.045) - 0.5) * 12, mo = lisc(172, 196, R); h += lisc(173, 187, R) * (12.5 + 5 * rumore(x * 0.04 + 2, z * 0.04)) + lisc(184, 214, R) * (6 + 12 * rumore(x * 0.03 + 7, z * 0.03)) + mo * fbm(x / 9, z / 9) * 0.8;
  // cerchio di pietra dell'arena, con un solo varco a sud
  const dc = Math.hypot(x, z - L.cerchio.z), varco = Math.abs(x) < 7 && z > L.cerchio.z; if (!varco) h += lisc(L.cerchio.r + 1, L.cerchio.r + 4.5, dc) * (1 - lisc(L.cerchio.r + 8, L.cerchio.r + 22, dc)) * 7.5;
  const sent = 1 - lisc(1.5, 2.6, ds), sab = lisc(0.02, 0.10, lago) * (1 - lisc(0.62, 0.9, lago));
  return { h, sent: sent * (1 - cer), sab: Math.max(sab * (1 - sper), sper * (1 - lisc(2.2, 3.3, dSpezzata(CASCATA.letto, x, z))) * lisc(-60, -56, z)), bos, bal, alt, cer: Math.max(1 - lisc(L.cerchio.r - 3, L.cerchio.r - 1, dc), 1 - lisc(5.4, 6.6, Math.hypot(x - VENTO.x, z - VENTO.z))), cam, lago: lago * (1 - sper), mo, ds };
}

export const H = new Float32Array(N * N), SUOLO = new Uint8Array(N * N * 4), SUOLO2 = new Uint8Array(N * N * 4), TINTE = new Uint8Array(N * N * 4);
export function preparaMappa() {
  for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { const c = calcola(k - META, j - META), q = (v) => Math.round(clamp(v, 0, 1) * 255); H[i] = c.h; SUOLO.set([q(c.sent), q(c.sab), q(c.bos), q(c.bal)], i * 4); SUOLO2.set([q(c.alt), q(c.cer), q(c.cam), q(c.lago)], i * 4); }
  TINTE.set(SUOLO2); for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) TINTE[i * 4 + 3] = Math.round(erbaAlta(k - META, j - META) * 255);
}
// altezza esatta sulla maglia (stessi triangoli che si vedono): i piedi non affondano e non volano
export function altezza(x, z) { const u = clamp(x + META, 0, N - 1.001), v = clamp(z + META, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i, h00 = H[k], h10 = H[k + 1], h01 = H[k + N], h11 = H[k + N + 1]; return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); }
export function normale(x, z, out = [0, 1, 0], e = 0.6) { const dx = (altezza(x - e, z) - altezza(x + e, z)) / (2 * e), dz = (altezza(x, z - e) - altezza(x, z + e)) / (2 * e), l = Math.hypot(dx, 1, dz); out[0] = dx / l; out[1] = 1 / l; out[2] = dz / l; return out; }
export function suolo(x, z) { const i = (clamp(Math.round(z + META), 0, N - 1) * N + clamp(Math.round(x + META), 0, N - 1)) * 4; return { sentiero: SUOLO[i] / 255, sabbia: SUOLO[i + 1] / 255, bosco: SUOLO[i + 2] / 255, balze: SUOLO[i + 3] / 255, altopiano: SUOLO2[i] / 255, cerchio: SUOLO2[i + 1] / 255, campo: SUOLO2[i + 2] / 255, lago: SUOLO2[i + 3] / 255 }; }
export const dTorrente = (x, z) => dSpezzata(CASCATA.corso, x, z);
export const nelTorrente = (x, z) => (x > 100 && x < 134 && z > -62 && z < 8 ? dSpezzata(CASCATA.letto, x, z) : 99);
export const inAcqua = (x, z) => altezza(x, z) < LIVELLO_ACQUA - 0.35;
export function luogoIn(x, z) { let best = null, m = 1.12; for (const [k, l] of Object.entries(LUOGHI)) { const d = dLuogo(l, x, z); if (d < m) { m = d; best = k; } } return best; }
// quanto e' fitta l'erba alta in un punto (0..1): macchie grandi, mai sui sentieri, nel campo, in acqua o sulle pareti
export function erbaAlta(x, z) { const s = suolo(x, z); if (s.sentiero > 0.1 || s.sabbia > 0.15 || s.campo > 0.35 || s.cerchio > 0.05 || s.lago > 0.02) return 0; const h = altezza(x, z); if (h < 0.7) return 0; const n = normale(x, z); if (n[1] < 0.86) return 0; const r = rumore(x * 0.075 + 40, z * 0.075 + 12) * 0.7 + rumore(x * 0.21, z * 0.21 + 30) * 0.3; return clamp((r - (s.balze > 0.5 ? 0.62 : 0.53)) * 9, 0, 1); }
