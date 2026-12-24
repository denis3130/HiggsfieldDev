// Il terreno: maglia a blocchi e tessere a pixel disegnate dal codice
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, U } from '../motore/comune.js';
import { H, SUOLO, TINTE, N, META, casuale } from './mappa.js';

const T = 128, hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
// tessere che si ripetono senza cuciture: 0 prato, 1 bosco, 2 sentiero, 3 sabbia, 4 roccia di sopra, 5 parete, 6 balze, 7 altopiano, 8 rovine
function tessere() {
  const L = 9, d = new Uint8Array(T * T * 4 * L), r = (x, y, s) => casuale(((x % T) + T) % T + s * 131, ((y % T) + T) % T + s * 57);
  const per = (x, y, p, s) => { const q = T / p, i = Math.floor(x / p), j = Math.floor(y / p), u = x / p - i, v = y / p - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (m, n) => casuale(((m % q) + q) % q + s * 71, ((n % q) + q) % q + s * 29); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  const P = [['#5fae48', '#74c456', '#86d162', '#a4e078'], ['#3a7a4a', '#4a8f52', '#5da35a', '#84b860'], ['#c39a62', '#d6b076', '#e4c48c', '#f0d8a6'], ['#dcc48c', '#ecd8a4', '#f6e8bc', '#fff6d8'], ['#8c8078', '#a4988c', '#b8ac9c', '#ccc2b0'], ['#7c5a48', '#96705a', '#b08a6c', '#cca888'], ['#6e6a5c', '#848068', '#98946e', '#b4b07c'], ['#8abc5c', '#a2cc68', '#b8d878', '#d4e898'], ['#a89c8c', '#c0b4a0', '#d4c8b2', '#e4dac4']].map((q) => q.map(hex));
  const put = (l, x, y, c, k = 0) => { const i = (l * T * T + (((y % T) + T) % T) * T + (((x % T) + T) % T)) * 4, q = typeof c === 'number' ? P[l][c] : hex(c); d[i] = q[0] + k; d[i + 1] = q[1] + k; d[i + 2] = q[2] + k; d[i + 3] = 255; };
  for (let l = 0; l < L; l++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let c = 1; const n = per(x, y, 16, l) * 0.6 + per(x, y, 8, l + 20) * 0.4;
    if (l === 5) { const riga = Math.floor((y + per(x, 0, 16, 3) * 5) / 12), dentro = (y + per(x, 0, 16, 3) * 5) % 12, sfasa = casuale(riga % 11, 7) * 32, bl = (x + sfasa) % (18 + (riga % 3) * 6); c = dentro < 2 ? 0 : dentro > 9 ? 3 : bl < 2 ? 0 : 1 + (per(x, y, 8, 5) > 0.55 ? 1 : 0); }
    else if (l === 8) { const bx = Math.floor(x / 32), by = Math.floor(y / 32), ox = x % 32, oy = y % 32; c = ox < 2 || oy < 2 ? 0 : ox > 29 || oy > 29 ? 1 : casuale(bx, by + 3) > 0.5 ? 2 : 1; if (ox === 3 || oy === 3) c = 3; if (n > 0.66) c = Math.max(0, c - 1); }
    else if (l === 4 || l === 6) { c = n > 0.60 ? 2 : n < 0.36 ? 0 : 1; } else c = n > 0.58 ? 2 : n < 0.34 ? 0 : 1;
    put(l, x, y, c);
  }
  // segni fatti a mano: fili d'erba, sassolini, crepe, fiorellini
  const segni = (l, n, f) => { for (let i = 0; i < n; i++) f(Math.floor(casuale(i, l * 9 + 1) * T), Math.floor(casuale(i + 77, l * 9 + 2) * T), casuale(i + 5, l * 9 + 3)); };
  const filo = (l) => (x, y, k) => { const c = k > 0.5 ? 3 : 0; put(l, x, y, c); put(l, x, y - 1, c); if (k > 0.25) { put(l, x + 2, y, c); put(l, x + 3, y - 1, c); } put(l, x - 1, y - 2, c); };
  segni(0, 110, filo(0)); segni(7, 130, filo(7)); segni(1, 90, filo(1)); segni(1, 46, (x, y, k) => { put(1, x, y, k > 0.5 ? '#a07848' : '#8a6a40'); put(1, x + 1, y, k > 0.5 ? '#b88a54' : '#8a6a40'); });
  segni(0, 9, (x, y, k) => { const c = k > 0.6 ? '#fff4d0' : k > 0.3 ? '#ffd84c' : '#ffb0c8'; for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [0, 2]]) put(0, x + a, y + b, c); put(0, x, y + 1, '#ffb030'); });
  segni(2, 40, (x, y, k) => { put(2, x, y, 3); put(2, x + 1, y, 3); put(2, x, y + 1, 0); put(2, x + 1, y + 1, 0); if (k > 0.6) { put(2, x + 2, y, 2); put(2, x + 2, y + 1, 0); } }); segni(3, 34, (x, y) => { put(3, x, y, 0); put(3, x + 1, y, 0); put(3, x + 2, y + 1, 0); }); segni(3, 10, (x, y) => { put(3, x, y, '#ffffff'); put(3, x + 1, y, '#f4b8a0'); });
  segni(4, 30, (x, y, k) => { for (let i = 0; i < 5; i++) put(4, x + i, y + (k > 0.5 ? i >> 1 : -(i >> 1)), 0); }); segni(6, 44, (x, y, k) => { if (k > 0.45) { for (let i = 0; i < 4; i++) put(6, x + i, y + (i >> 1), 0); } else filo(6)(x, y, 0.8); }); segni(6, 14, (x, y) => { put(6, x, y, '#4a4048'); put(6, x + 1, y, '#5a5058'); put(6, x, y + 1, '#3a3038'); }); segni(8, 26, (x, y, k) => { if (k > 0.5) { put(8, x, y, '#86a85a'); put(8, x + 1, y, '#9cbc68'); put(8, x, y + 1, '#86a85a'); } else for (let i = 0; i < 4; i++) put(8, x + i, y + (i & 1), 0); });
  const t = new THREE.DataArrayTexture(d, T, T, L); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const VERT = `in vec3 position; in vec3 normal; out vec3 vP; out vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform highp sampler2DArray tTess; uniform sampler2D tS1, tS2; in vec3 vP; in vec3 vN;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  if (uPassata > 0.5) { oCol = vec4(1.0); return; }
  vec3 n = normalize(vN); const float D = 20.0; vec2 tx = floor(vP.xz * D); vec2 uv = vP.xz * D / ${T}.0, uvS = (vP.xz + ${META}.0 + 0.5) / ${N}.0; float r = h21(tx) * 0.5 + h21(floor(tx / 3.0)) * 0.5, s = 0.5 + (r - 0.5) * 0.62;
  vec4 a = texture(tS1, uvS), b = texture(tS2, uvS); float strato = 0.0; vec3 c = texture(tTess, vec3(uv, 0.0)).rgb;
  if (b.r > s) c = texture(tTess, vec3(uv, 7.0)).rgb; if (a.b > s) c = texture(tTess, vec3(uv, 1.0)).rgb; if (a.a > s) c = texture(tTess, vec3(uv, 6.0)).rgb; if (b.g > s) c = texture(tTess, vec3(uv, 8.0)).rgb; if (a.g > s) c = texture(tTess, vec3(uv, 3.0)).rgb; if (a.r > s) c = texture(tTess, vec3(uv, 2.0)).rgb;
  if (b.a > s) c *= vec3(0.80, 0.90, 0.80);
  if (vP.y < -0.25) c = mix(c, vec3(0.35, 0.62, 0.66), clamp(-vP.y * 0.4, 0.15, 0.75));
  float pend = n.y; float so = 0.70 + (h21(floor(vP.xz * 7.0) + floor(vP.y * 7.0)) - 0.5) * 0.10; float contorno = 0.0;
  if (pend < so) { vec2 uw = abs(n.x) > abs(n.z) ? vec2(vP.z, vP.y) : vec2(vP.x, vP.y); vec3 k = texture(tTess, vec3(uw * D / ${T}.0 * vec2(1.0, -1.0), 5.0)).rgb; k = mix(k, k * vec3(0.72, 0.74, 0.84), step(s, a.a)); k = mix(k, k * vec3(0.92, 0.98, 1.0) + 0.04, step(s, b.r)); c = k; }
  else if (pend < so + 0.05) c = c * 0.80;
  float L = dot(n, uSole), l = L > 0.02 ? ombra(vP, n) : 0.0; float t = L < 0.30 ? 0.86 : L > 0.93 ? 1.05 : 1.0; c *= t; scrivi(nebbia(illumina(c, l, vP, n), vP), n, 0.0, contorno);
}`;
export function creaTerreno() {
  const g = new THREE.Group(), B = 25, nb = (N - 1) / B; const tex = (d) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const mat = materiale({ nome: 'terreno', vert: VERT, frag: FRAG, uniforms: { tTess: { value: tessere() }, tS1: { value: tex(SUOLO) }, tS2: { value: tex(TINTE) } } }); const blocchi = [];
  const hh = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  const costruisci = (bx, bz, p) => {
    const m = B / p + 1, n = m * m, pos = new Float32Array(n * 3 + m * 4 * 3), nor = new Int8Array((n + m * 4) * 4), idx = []; let k = 0; const orlo = [];
    const metti = (i, j, giu) => { const x = i - META, z = j - META, nx = hh(i - 1, j) - hh(i + 1, j), nz = hh(i, j - 1) - hh(i, j + 1), l = Math.hypot(nx, 2, nz); pos.set([x, hh(i, j) - giu, z], k * 3); nor.set([nx / l * 127, 2 / l * 127, nz / l * 127, 0], k * 4); return k++; };
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) metti(bx * B + a * p, bz * B + b * p, 0);
    for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) { const q = b * m + a; idx.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); }
    // orlo che scende: copre le fessure fra blocchi a dettaglio diverso
    if (p > 1) for (const [f, inv] of [[(t) => [t, 0], 0], [(t) => [t, m - 1], 1], [(t) => [0, t], 1], [(t) => [m - 1, t], 0]]) { let pr = -1, pq = -1; for (let t = 0; t < m; t++) { const [a, b] = f(t), q = b * m + a, w = metti(bx * B + a * p, bz * B + b * p, 1.5); if (pr >= 0) { if (inv) idx.push(pq, pr, q, q, pr, w); else idx.push(pq, q, pr, q, w, pr); } pr = w; pq = q; } } void orlo;
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, k * 4), 4, true)); ge.setIndex(idx); ge.computeBoundingSphere(); ge.computeBoundingBox(); return ge;
  };
  for (let bz = 0; bz < nb; bz++) for (let bx = 0; bx < nb; bx++) { const f = costruisci(bx, bz, 1), l = costruisci(bx, bz, 5), m = new THREE.Mesh(f, mat); m.matrixAutoUpdate = false; m.layers.enable(1); m.userData = { f, l, cx: (bx + 0.5) * B - META, cz: (bz + 0.5) * B - META }; g.add(m); blocchi.push(m); }
  g.aggiorna = (o) => { for (const m of blocchi) { const d = Math.max(Math.abs(o.x - m.userData.cx), Math.abs(o.z - m.userData.cz)), v = d < 78 ? m.userData.f : m.userData.l; if (m.geometry !== v) m.geometry = v; } }; g.materiale = mat; void U; return g;
}
