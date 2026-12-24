// Il suolo della valle: stessa forma di mappa.js, dipinto con sei terreni che si fondono (prato, terra, roccia, sabbia, sottobosco, lastre)
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, U, lin, BASE } from '../motore/comune.js';
import { H, SUOLO, TINTE, N, META, altezza } from './mappa.js';

const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), v3 = (h, k) => `vec3(${lin(h, k).map((v) => v.toFixed(4)).join(', ')})`;
export const TESSUTI = { tS1: { value: null }, tS2: { value: null }, tNA: { value: null }, tAlt: { value: null }, tSuoli: { value: null } };
// colore dell'erba in un punto: serve al terreno e ai fili, cosi' combaciano. t: 0 radice, 1 punta; r: a caso
export const ERBA_COL = `
vec3 erbaCol(vec2 p, vec4 s1, vec4 s2, vec4 mac, float t, float r) {
  float gr = smoothstep(0.30, 0.72, mac.g), sc = mac.r; vec3 a = mix(${v3('#3f6d2c')}, ${v3('#567a2a')}, gr), b = mix(${v3('#6da23f')}, ${v3('#8fb23f')}, gr), c = mix(${v3('#b2d362')}, ${v3('#d6dc74')}, gr);
  float bo = smoothstep(0.35, 0.75, s1.b), ba = smoothstep(0.35, 0.75, s1.a), al = smoothstep(0.35, 0.75, s2.r), ce = smoothstep(0.2, 0.8, s2.g);
  a = mix(a, ${v3('#23483a')}, bo); b = mix(b, ${v3('#45784a')}, bo); c = mix(c, ${v3('#8ab568')}, bo); a = mix(a, mix(${v3('#6e4f26')}, ${v3('#5c5a2a')}, gr), ba); b = mix(b, mix(${v3('#bb8d3e')}, ${v3('#9c9440')}, gr), ba); c = mix(c, mix(${v3('#f3d28a')}, ${v3('#ded07a')}, gr), ba);
  a = mix(a, mix(${v3('#7d5a24')}, ${v3('#8c4a22')}, gr), al); b = mix(b, mix(${v3('#d3a03c')}, ${v3('#d27a34')}, gr), al); c = mix(c, mix(${v3('#f8dc7c')}, ${v3('#f4b454')}, gr), al); a = mix(a, ${v3('#3a3f5a')}, ce); b = mix(b, ${v3('#5f7a72')}, ce); c = mix(c, ${v3('#9fbf96')}, ce);
  vec3 k = t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); k *= 0.88 + 0.24 * r; return k * mix(vec3(0.94, 1.0, 1.05), vec3(1.07, 1.01, 0.88), sc); }
`;
const VERT = 'in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const FRAG = `precision highp sampler2DArray; uniform sampler2D tS1, tS2, tNA; uniform sampler2DArray tSuoli; in vec3 vP; ${ERBA_COL}
vec4 st(vec2 u, float k, vec2 dx, vec2 dy) { return textureGrad(tSuoli, vec3(u, k), dx, dy); }
void main() {
  if (PASSATA_OMBRA) { oCol = vec4(1.0); return; } vec3 p = vP; vec2 u = (p.xz + ${META}.5) / ${N}.0; vec4 s1 = texture(tS1, u), s2 = texture(tS2, u), na = texture(tNA, u); float d = length(p - uOcchio); vec4 mac = texture(uRumore, p.xz * 0.0085), med = texture(uRumore, p.xz * 0.055), fin = texture(uRumore, p.xz * 0.31);
  vec3 n = vec3(na.x * 2.0 - 1.0, 0.0, na.y * 2.0 - 1.0); n.y = sqrt(max(0.02, 1.0 - dot(n.xz, n.xz))); float ao = na.z, cu = na.w * 2.0 - 1.0; vec2 dx = dFdx(p.xz), dy = dFdy(p.xz); float vicino = 1.0 - smoothstep(26.0, 52.0, d);
  float bo = smoothstep(0.35, 0.75, s1.b), ba = smoothstep(0.35, 0.75, s1.a), al = smoothstep(0.35, 0.75, s2.r), ce = s2.g, cam = s2.b, um = (med.g - 0.5) * 0.5 + (fin.g - 0.5) * 0.35;
  // prato (con macchie di sottobosco nel bosco)
  vec4 e = st(p.xz * 0.36, 0.0, dx * 0.36, dy * 0.36); vec3 c = erbaCol(p.xz, s1, s2, mac, mix(0.30 + e.r * 0.42, 0.62 + (med.g - 0.5) * 0.35, 1.0 - vicino), 0.5); c *= mix(1.0, 0.72 + e.r * 0.5, vicino); vec2 nn = (e.gb * 2.0 - 1.0) * 0.55 * vicino; float al0 = e.a; float ruv = 0.0;
  float f = bo * smoothstep(0.42, 0.62, med.g * 0.7 + fin.r * 0.3); if (f > 0.01) { vec4 q = st(p.xz * 0.42, 4.0, dx * 0.42, dy * 0.42); vec3 k = mix(${v3('#2c2216')}, mix(${v3('#7a5a34')}, ${v3('#a87c40')}, mac.r), q.r); k = mix(k, ${v3('#2f5e34')}, smoothstep(0.55, 0.75, fin.g) * 0.7); c = mix(c, k, f); nn = mix(nn, (q.gb * 2.0 - 1.0) * 0.8, f); }
  // terra dei sentieri e del campo
  f = max(s1.r, cam * 0.90 * smoothstep(0.55, 0.30, med.g + (1.0 - cam) * 0.5)); f = max(f, al * 0.0); f = smoothstep(0.42, 0.62, f + um * 0.55 + (0.5 - al0) * 0.22); if (f > 0.01) { vec4 q = st(p.xz * 0.30, 1.0, dx * 0.30, dy * 0.30); vec3 t0 = mix(${v3('#94714c')}, ${v3('#6a5240')}, bo), t1 = mix(${v3('#e6c48c')}, ${v3('#b08a60')}, bo); t0 = mix(t0, ${v3('#7d4a34')}, ba); t1 = mix(t1, ${v3('#d99a68')}, ba); vec4 q2 = st(p.xz * 0.117 + 0.37, 1.0, dx * 0.117, dy * 0.117); vec3 k = mix(t0, t1, smoothstep(0.05, 0.95, q.r) * mix(0.42, 0.92, smoothstep(0.34, 0.66, med.r * 0.6 + fin.g * 0.4)) + (q2.r - 0.45) * 0.34) * (0.86 + 0.28 * mac.r); c = mix(c, k, f); nn = mix(nn, (q.gb * 2.0 - 1.0) * 0.85, f); }
  // sabbia e fondo del lago
  f = smoothstep(0.30, 0.70, s1.g + um * 0.4); f = max(f, smoothstep(0.35, -0.25, p.y)); if (f > 0.01) { vec4 q = st(p.xz * 0.16, 3.0, dx * 0.16, dy * 0.16); vec3 k = mix(${v3('#b98d5c')}, ${v3('#f3dca6')}, q.r * 0.75 + 0.15); k = mix(k, mix(${v3('#5d7a5a')}, ${v3('#9c9a68')}, q.r), smoothstep(-0.6, -3.0, p.y)); float ba2 = smoothstep(0.30, 0.02, p.y + um * 0.12); k *= mix(1.0, 0.62, ba2); ruv = ba2; c = mix(c, k, f); nn = mix(nn, (q.gb * 2.0 - 1.0) * 0.5, f); }
  // lastre del Cerchio
  f = smoothstep(0.45, 0.62, ce + um * 0.35); if (f > 0.01) { vec4 q = st(p.xz * 0.115, 5.0, dx * 0.115, dy * 0.115); vec3 k = mix(${v3('#4d4a66')}, ${v3('#b9aeb8')}, q.r); k = mix(k, ${v3('#4f7a56')}, smoothstep(0.42, 0.12, q.a) * 0.8 + smoothstep(0.60, 0.74, med.g) * 0.55 * (1.0 - q.r * 0.5)); c = mix(c, k, f); nn = mix(nn, (q.gb * 2.0 - 1.0) * 1.0, f); }
  n = normalize(n + vec3(-nn.x, 0.0, -nn.y) * (0.35 + 0.65 * vicino));
  // roccia sulle pareti: due proiezioni di fianco, strati, muschio in cima
  float ripido = smoothstep(0.86, 0.70, na.x * 0.0 + sqrt(max(0.02, 1.0 - dot(na.xy * 2.0 - 1.0, na.xy * 2.0 - 1.0))) + um * 0.16); if (ripido > 0.01) { vec3 g = vec3(na.x * 2.0 - 1.0, 0.0, na.y * 2.0 - 1.0); vec2 w = abs(g.xz) + 0.001; w = pow(w, vec2(4.0)); w /= w.x + w.y; vec2 sc = vec2(0.105, 0.19); vec2 ua = vec2(p.z * sign(g.x), -p.y - p.z * 0.12) * sc, ub = vec2(-p.x * sign(g.z), -p.y + p.x * 0.10) * sc, ax = dFdx(p.zy) * sc, ay = dFdy(p.zy) * sc, bx = dFdx(p.xy) * sc, by = dFdy(p.xy) * sc; float fr = smoothstep(18.0, 75.0, d) * 0.75; vec4 q = vec4(0.0); if (w.x > 0.02) q += mix(st(ua, 2.0, ax, ay), st(ua * 0.23 + mac.rg * 0.3, 2.0, ax * 0.23, ay * 0.23), fr) * w.x; if (w.y > 0.02) q += mix(st(ub, 2.0, bx, by), st(ub * 0.23 + mac.rg * 0.3, 2.0, bx * 0.23, by * 0.23), fr) * w.y;
    vec3 r0 = mix(${v3('#6f645f')}, ${v3('#4b5a55')}, bo), r1 = mix(${v3('#cfbfa6')}, ${v3('#97a48f')}, bo); r0 = mix(r0, ${v3('#7a4436')}, ba); r1 = mix(r1, ${v3('#eba268')}, ba); r0 = mix(r0, ${v3('#8f7060')}, al); r1 = mix(r1, ${v3('#f2dfb8')}, al); { float cr = max(ce, smoothstep(72.0, 50.0, length(p.xz - vec2(0.0, -140.0)))); r0 = mix(r0, ${v3('#4f4a68')}, cr); r1 = mix(r1, ${v3('#b3a9bd')}, cr); } float str = sin((p.y + mac.g * 5.0 + med.g * 0.9) * 2.4) * 0.5 + 0.5; vec3 k = mix(r0, r1, clamp(q.r * 1.05 + (str - 0.5) * 0.28, 0.0, 1.0)); k = mix(k, k * mix(vec3(1.10, 0.92, 0.84), vec3(0.86, 0.95, 1.10), mac.b), 0.6);
    k = mix(k, erbaCol(p.xz, s1, s2, mac, 0.35 + q.r * 0.3, 0.4), smoothstep(0.62, 0.80, n.y + (q.a - 0.5) * 0.5 + um * 0.3) * 0.85); c = mix(c, k, ripido); vec3 m = normalize(g + vec3(0.0, 0.22, 0.0)); vec2 t = (q.gb * 2.0 - 1.0) * 1.15; m = normalize(m + vec3(-t.x * g.z, t.y, t.x * g.x)); n = normalize(mix(n, m, ripido)); ao *= mix(1.0, 0.62 + 0.38 * smoothstep(0.1, 0.6, q.a), ripido); }
  ao *= 1.0 - 0.45 * smoothstep(0.25, 0.7, s2.a) * vicino; ao *= mix(1.0, 0.70 + 0.30 * smoothstep(0.25, 0.62, al0), vicino * (1.0 - ripido) * 0.6); c *= 1.0 + clamp(cu, -0.25, 0.35) * 0.55; float bg = max(uBagnato * 0.7, ruv); c *= 1.0 - 0.28 * bg;
  float l = ombra(p, n), nl = dot(n, uSole), dif = smoothstep(-0.10, 0.95, nl); vec3 o = c * ((ambiente(n) + (uSuolo * 0.55 + uLuce * 0.055) * ripido) * ao + uLuce * l * dif * mix(1.0, ao, 0.35) + lampade(p, n) * ao); vec3 v = normalize(uOcchio - p); { vec3 h = normalize(v + uSole); o += uLuce * l * pow(max(dot(n, h), 0.0), 60.0) * bg * 0.55 + cieloBase(reflect(-v, n)) * pow(1.0 - max(dot(n, v), 0.0), 4.0) * bg * 0.35; }
  // luce che balla sul fondo del lago
  if (p.y < 0.05) { vec2 q = p.xz * 0.22; float a = texture(uRumore, q + uTempo * 0.012).b, b = texture(uRumore, q * 1.13 - uTempo * 0.010 + 0.4).b; float k = pow(clamp(1.0 - abs(a - b) * 5.5, 0.0, 1.0), 3.0); o += c * uLuce * l * k * 0.85 * smoothstep(0.05, -0.35, p.y) * exp(p.y * 0.5); }
  scrivi(nebbia(o, p)); }`;
// quanto ogni punto e' riparato o sporgente: si calcola una volta sola dalle altezze
function analisi() {
  const o = new Uint8Array(N * N * 4), D = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]], Rg = [1, 2, 4, 7, 11], h = (i, j) => H[(j < 0 ? 0 : j >= N ? N - 1 : j) * N + (i < 0 ? 0 : i >= N ? N - 1 : i)];
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const c = H[j * N + i]; let nx = (h(i - 1, j) - h(i + 1, j)) * 2 + h(i - 1, j - 1) - h(i + 1, j - 1) + h(i - 1, j + 1) - h(i + 1, j + 1), nz = (h(i, j - 1) - h(i, j + 1)) * 2 + h(i - 1, j - 1) - h(i - 1, j + 1) + h(i + 1, j - 1) - h(i + 1, j + 1); const l = Math.hypot(nx, 8, nz); nx /= l; nz /= l; let s = 0; for (const [a, b] of D) { let m = 0; for (const r of Rg) m = Math.max(m, (h(Math.round(i + a * r), Math.round(j + b * r)) - c) / r); s += 1 - m / Math.sqrt(1 + m * m); } const m4 = (h(i - 2, j) + h(i + 2, j) + h(i, j - 2) + h(i, j + 2)) / 4; o[k] = (nx * 0.5 + 0.5) * 255; o[k + 1] = (nz * 0.5 + 0.5) * 255; o[k + 2] = cl(0.25 + 0.75 * (s / 8)) * 255; o[k + 3] = cl(0.5 + (c - m4) * 0.28) * 255; }
  return o;
}
async function caricaSuoli() {
  const im = new Image(); im.src = new URL('immagini/hd/suoli.webp', BASE).href; await im.decode(); const S = 512, K = 6, c = document.createElement('canvas'); c.width = S * 2; c.height = S * K; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, S * 2, S * K).data, o = new Uint8Array(S * S * K * 4), forza = [2.6, 3.4, 3.2, 2.2, 2.6, 3.6];
  for (let k = 0; k < K; k++) { const h = (x, y) => d[((k * S + (y & 511)) * S * 2 + S + (x & 511)) * 4]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = ((k * S + y) * S + x) * 4, a = (h(x + 1, y) - h(x - 1, y)) / 255 * forza[k], b = (h(x, y + 1) - h(x, y - 1)) / 255 * forza[k], l = Math.hypot(a, b, 1); o[q] = d[((k * S + y) * S * 2 + x) * 4]; o[q + 1] = (a / l * 0.5 + 0.5) * 255; o[q + 2] = (b / l * 0.5 + 0.5) * 255; o[q + 3] = h(x, y); } }
  const t = new THREE.DataArrayTexture(o, S, S, K); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function creaTerreno() {
  const g = new THREE.Group(), B = 50, nb = (N - 1) / B, tex = (d) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  TESSUTI.tS1.value = tex(SUOLO); TESSUTI.tS2.value = tex(TINTE); TESSUTI.tNA.value = tex(analisi()); const al = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); al.magFilter = al.minFilter = THREE.NearestFilter; al.needsUpdate = true; TESSUTI.tAlt.value = al; TESSUTI.tSuoli.value = await caricaSuoli();
  const mat = materiale({ nome: 'terreno', vert: VERT, frag: FRAG, uniforms: TESSUTI }), blocchi = [], hh = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]; let lontano = 140;
  const costruisci = (bx, bz, p) => {
    const m = B / p + 1, n = m * m, pos = new Float32Array(n * 3 + m * 4 * 3), idx = []; let k = 0; const metti = (i, j, giu) => { pos.set([i - META, hh(i, j) - giu, j - META], k * 3); return k++; };
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) metti(bx * B + a * p, bz * B + b * p, 0); for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) { const q = b * m + a; idx.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); }
    // orlo che scende: copre le fessure fra blocchi a dettaglio diverso
    for (const [f, inv] of [[(t) => [t, 0], 0], [(t) => [t, m - 1], 1], [(t) => [0, t], 1], [(t) => [m - 1, t], 0]]) { let pr = -1, pq = -1; for (let t = 0; t < m; t++) { const [a, b] = f(t), q = b * m + a, w = metti(bx * B + a * p, bz * B + b * p, 1.5); if (pr >= 0) { if (inv) idx.push(pq, pr, q, q, pr, w); else idx.push(pq, q, pr, q, w, pr); } pr = w; pq = q; } }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3)); ge.setIndex(idx); ge.computeBoundingSphere(); ge.computeBoundingBox(); return ge;
  };
  for (let bz = 0; bz < nb; bz++) for (let bx = 0; bx < nb; bx++) { const cx = (bx + 0.5) * B - META, cz = (bz + 0.5) * B - META; if (Math.hypot(cx, cz) > 262) continue; const f = costruisci(bx, bz, 1), md = costruisci(bx, bz, 2), l = costruisci(bx, bz, 5), m = new THREE.Mesh(f, mat); m.matrixAutoUpdate = false; m.layers.enable(1); m.renderOrder = 3; m.userData = { f, md, l, cx, cz }; g.add(m); blocchi.push(m); }
  g.aggiorna = (o) => { for (const m of blocchi) { const d = Math.max(Math.abs(o.x - m.userData.cx), Math.abs(o.z - m.userData.cz)), v = d < 62 ? m.userData.f : d < lontano ? m.userData.md : m.userData.l; if (m.geometry !== v) m.geometry = v; } }; g.lontano = (d) => { lontano = d; }; g.materiale = mat; void U; void altezza; return g;
}
