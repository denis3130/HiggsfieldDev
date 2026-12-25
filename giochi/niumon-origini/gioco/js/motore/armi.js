// Le armi in mano: modelli fatti di facce vere (filo, piatto, dorso), che si materializzano dalla guardia alla punta, e la scia che lasciano nell'aria.
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, TRASPARENTE, FRAG_PROF, U } from './comune.js';

// ---------- costruzione: facce piatte con lo spigolo netto, tranne il manico che e' liscio ----------
class Pezzi {
  constructor() { this.p = []; this.n = []; this.k = []; this.i = []; }
  tri(a, b, c, m, na, nb, nc) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-12) return; x /= l; y /= l; z /= l; const o = this.p.length / 3; for (const [q, n] of [[a, na], [b, nb], [c, nc]]) { this.p.push(...q); this.n.push(...(n || [x, y, z])); this.k.push(m); } this.i.push(o, o + 1, o + 2); }
  quad(a, b, c, d, m, ...n) { this.tri(a, b, c, m, n[0], n[1], n[2]); this.tri(a, c, d, m, n[0], n[2], n[3]); }
  // sagoma (x, y) in senso antiorario, spessa 2z, con lo smusso
  sagoma(P, z, s, m) { const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]), Q = P.map((p) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]), k = Math.max(0.2, 1 - s / d); return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; }), n = P.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], b = P[j], e = Q[i], f = Q[j]; this.quad([a[0], a[1], z - s], [a[0], a[1], s - z], [b[0], b[1], s - z], [b[0], b[1], z - s], m); this.quad([a[0], a[1], z - s], [b[0], b[1], z - s], [f[0], f[1], z], [e[0], e[1], z], m); this.quad([a[0], a[1], s - z], [e[0], e[1], -z], [f[0], f[1], -z], [b[0], b[1], s - z], m); this.tri([c[0], c[1], z], [e[0], e[1], z], [f[0], f[1], z], m); this.tri([c[0], c[1], -z], [f[0], f[1], -z], [e[0], e[1], -z], m); } }
  fatto() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.i); return g; }
}
const lisc = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// Lama del Varco: +y la punta, +x il filo. Il manico sta nella mano con il centro in 0.
export const LAMA = { base: 0.20, punta: 0.985 };
function lamaDelVarco() {
  const g = new Pezzi(), S = [], Y = [0.108, 0.13, 0.20, 0.30, 0.40, 0.432, 0.55, 0.68, 0.80, 0.85, 0.88, 0.905, 0.93, 0.95, 0.967, 0.985];
  for (const y of Y) { const u = Math.min(1, Math.max(0, (y - 0.845) / 0.14)), e = mix(0.027, 0.0225, lisc(0.12, 0.82, y)) - 0.036 * Math.pow(u, 1.55), d = mix(0.0185, 0.0125, lisc(0.40, 0.432, y)) - 0.0005 * u, t = mix(0.0048, 0.0033, lisc(0.11, 0.85, y)) * (1 - 0.72 * u), b = Math.max(e - mix(0.0125, 0.006, u), -d + 0.0012); S.push([[e, y, 0], [b, y, t], [-d + 0.0035 * (1 - u), y, t * 0.86], [-d, y, 0], [-d + 0.0035 * (1 - u), y, -t * 0.86], [b, y, -t]]); }
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; g.quad(S[i][j], S[i][k], S[i + 1][k], S[i + 1][j], j === 0 || j === 5 ? 1 : 0); } for (let j = 1; j < 5; j++) g.tri(S[S.length - 1][0], S[S.length - 1][j], S[S.length - 1][j + 1], 0);
  g.sagoma([[-0.030, 0.082], [0.026, 0.082], [0.046, 0.094], [0.066, 0.122], [0.058, 0.128], [0.036, 0.116], [-0.018, 0.116], [-0.034, 0.104], [-0.040, 0.090]], 0.0125, 0.0042, 2); g.sagoma([[-0.0155, -0.132], [0.0155, -0.132], [0.0205, -0.118], [0.0165, -0.100], [-0.0165, -0.100], [-0.0205, -0.118]], 0.0115, 0.0038, 2);
  const N = 14, R = [[-0.104, 0.0128], [-0.09, 0.0136], [-0.03, 0.0130], [0.03, 0.0131], [0.084, 0.0140]], c = (i, r) => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r * 1.10, 0, Math.sin(a) * r * 0.90]; }; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < N; j++) { const q = (y, k, r) => { const p = c(k, r); p[1] = y; return p; }, n = (k) => { const a = (k / N) * Math.PI * 2; return [Math.cos(a), 0, Math.sin(a)]; }; g.quad(q(R[i][0], j, R[i][1]), q(R[i + 1][0], j, R[i + 1][1]), q(R[i + 1][0], j + 1, R[i + 1][1]), q(R[i][0], j + 1, R[i][1]), 3, n(j), n(j), n(j + 1), n(j + 1)); }
  return g.fatto();
}
const VERT = 'in vec3 position, normal; in float k; out vec3 vR, vP, vN; flat out int vK; void main() { vR = position; vK = int(k + 0.5); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }';
const FRAG = `
uniform vec3 uGlow; uniform float uAcceso, uForma, uLampo; in vec3 vR, vP, vN; flat in int vK;
vec3 riflesso(vec3 r) { return mix(uSuolo * 0.55 + uLuce * 0.02, cieloBase(vec3(r.x, max(r.y, 0.03), r.z)), smoothstep(-0.30, 0.30, r.y)); }
void main() {
  float gi = (vR.y + 0.14) / 1.13, rn = rum(vR.xy * vec2(9.0, 3.0) + vR.z * 7.0).r, fr = gi - uForma * 1.08 + (rn - 0.5) * 0.10; if (fr > 0.0) discard; if (PASSATA_OMBRA) { oCol = vec4(1.0); return; }
  vec3 n = normalize(vN), v = normalize(uOcchio - vP); if (dot(n, v) < 0.0 && vK != 3) n = normalize(n - v * dot(n, v) * 1.02); float l = ombra(vP, n), nl = max(0.0, dot(n, uSole)); vec3 o; float br = rum(vec2(vR.x * 34.0, vR.y * 1.6)).r;
  if (vK == 3) { // fasciatura a rombi
    float a = atan(vR.z, vR.x) / 6.2832, s1 = fract(vR.y * 42.0 + a * 2.0), s2 = fract(vR.y * 42.0 - a * 2.0), h = max(smoothstep(0.0, 0.18, s1) * smoothstep(0.74, 0.56, s1), smoothstep(0.0, 0.18, s2) * smoothstep(0.74, 0.56, s2)); vec3 c = mix(vec3(0.30, 0.33, 0.40), vec3(0.020, 0.024, 0.040), h); float t = 0.55 + 0.45 * h; o = c * (ambiente(n) * t + uLuce * l * nl * t + lampade(vP, n)); }
  else { float ta = vK == 1 ? 1.0 : 0.0; vec3 c = vK == 2 ? vec3(0.055, 0.062, 0.085) : mix(vec3(0.085, 0.095, 0.125), vec3(0.50, 0.54, 0.60), ta), r = reflect(-v, n); float ru = vK == 2 ? 0.45 : mix(0.34, 0.16, ta) + (br - 0.5) * 0.10, f = pow(1.0 - max(0.0, dot(n, v)), 5.0); vec3 e = mix(riflesso(r), ambiente(r), ru); o = c * (ambiente(n) * 0.30 + uLuce * l * nl * 0.35 + lampade(vP, n)) + (c * 1.15 + 0.03 + f * 0.55) * e * mix(0.75, 1.1, br); float sp = max(0.0, dot(r, uSole)); o += uLuce * l * (pow(sp, 26.0) * 0.35 + pow(sp, 260.0) * 2.4) * (c + 0.12);
    if (vK == 0) { // il taglio di luce: corre lungo il piatto, spezzato dove il dorso si stringe
      float y = vR.y, x = vR.x + mix(0.0065, 0.0030, smoothstep(0.38, 0.46, y)), bu = smoothstep(0.150, 0.165, y) * smoothstep(0.745, 0.72, y) * (1.0 - smoothstep(0.0, 0.004, 0.011 - abs(y - 0.415 - x * 1.6))), d = abs(x), w = 0.0016, px = fwidth(x) + 1e-5, so = (1.0 - smoothstep(w - px, w + px, d)) * bu, al = exp(-max(0.0, d - w) * 420.0) * bu, on = 0.75 + 0.25 * sin(y * 26.0 - uTempo * 5.0); o = mix(o, uGlow * 2.6 * on, so * uAcceso); o += uGlow * al * 0.30 * uAcceso * (1.0 - so); }
    if (vK == 2) { float d = length(vR.xy - vec2(0.012, 0.099)), so = 1.0 - smoothstep(0.0045, 0.0055, d); o = mix(o, uGlow * 2.2, so * uAcceso); o += uGlow * exp(-d * 260.0) * 0.25 * uAcceso; } }
  float bo = exp(fr * 26.0); o += (uGlow * 3.2 + 0.6) * bo * step(uForma, 0.999); o = mix(o, uGlow * 2.0 + 1.2, uLampo * 0.8); scrivi(nebbia(o, vP));
}`;
let geo = null; const I4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3();
export class Spada {
  constructor(colore = [0.10, 0.42, 1.0]) { geo ||= lamaDelVarco(); this.u = { uGlow: { value: new THREE.Vector3(...colore) }, uAcceso: { value: 1 }, uForma: { value: 1 }, uLampo: { value: 0 } }; this.mesh = new THREE.Mesh(geo, materiale({ nome: 'spada', vert: VERT, frag: FRAG, uniforms: this.u, lato: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.layers.enable(1); this.scala = 1; }
  // nella mano: s = 0 sinistra, 1 destra
  impugna(f, s = 1) { f.impugna(s, O, Y, X); Z.crossVectors(X, Y).normalize(); const k = this.scala * f.scala; I4.makeBasis(X, Y, Z).scale(new THREE.Vector3(k, k, k)).setPosition(O); this.mesh.matrix.copy(I4); this.mesh.matrixWorld.copy(I4); }
  punto(y, o = new THREE.Vector3()) { return o.set(0, y, 0).applyMatrix4(this.mesh.matrix); }
  butta() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
}
// ---------- la scia: la superficie spazzata dal filo negli ultimi istanti ----------
const NS = 44, SV = 'in vec3 position; in vec2 k; out vec2 vK; out vec3 vP; void main() { vK = k; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const SF = `${FRAG_PROF} uniform vec3 uC; uniform float uForza; in vec2 vK; in vec3 vP; void main() { if (PASSATA_OMBRA) discard; float dav = smoothstep(-0.03, 0.10, profSotto() - profMia()); if (dav <= 0.0) discard; float e = 1.0 - vK.x, s = vK.y;
  // striature che corrono lungo il taglio: la coda si sfilaccia, il filo resta netto
  float r = rum(vec2(s * 1.15 + 0.13, vK.x * 0.05 + 0.31)).r, n = rum(vec2(s * 2.7, vK.x * 0.22 - uTempo * 0.6)).a, st = smoothstep(0.30, 0.72, r * 0.8 + n * 0.25), filo = smoothstep(0.925, 0.985, s) * (1.0 - smoothstep(0.985, 1.0, s) * 0.5), corpo = pow(s, 1.55) * (0.22 + 1.05 * st), coda = smoothstep(0.0, 0.25 + 0.75 * (1.0 - st), e);
  float a = (corpo * coda * (0.35 + 0.65 * e) + filo * pow(e, 0.6)) * uForza * dav * smoothstep(0.0, 0.05, vK.x + 0.03); vec3 c = mix(uC * 1.35, vec3(0.78, 0.92, 1.0), clamp(filo * 0.95 + corpo * e * e * 0.55, 0.0, 1.0)) * (1.0 + 1.7 * filo * e + 0.7 * corpo * e); oCol = vec4(c * a, min(0.75, a * 0.5)); }`;
export class Scia {
  constructor(scena, colore = [0.12, 0.45, 1.0], dura = 0.19) { this.dura = dura; this.L = []; this.g = new THREE.BufferGeometry(); this.p = new Float32Array(NS * 6); const k = [], ix = []; for (let i = 0; i < NS; i++) { k.push(i / (NS - 1), 0, i / (NS - 1), 1); if (i < NS - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('k', new THREE.Float32BufferAttribute(k, 2)); this.g.setIndex(ix); this.u = { uC: { value: new THREE.Vector3(...colore) }, uForza: { value: 1 } }; this.mesh = new THREE.Mesh(this.g, materiale({ nome: 'sciaSpada', vert: SV, frag: SF, uniforms: this.u, lato: THREE.DoubleSide, ...TRASPARENTE })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 30; scena.add(this.mesh); this.forza = 0; }
  // a, b: base e punta della lama adesso; attiva = sta fendendo l'aria
  punto(a, b, attiva, dt) {
    this.forza += ((attiva ? 1 : 0) - this.forza) * (1 - Math.exp(-dt * (attiva ? 60 : 16))); const L = this.L; for (const q of L) q.t += dt; L.unshift({ a: a.clone(), b: b.clone(), t: 0 }); while (L.length > 2 && L[L.length - 2].t > this.dura) L.pop(); this.mesh.visible = this.forza > 0.02 && L.length > 2; if (!this.mesh.visible) return; this.u.uForza.value = this.forza;
    const P = this.p, cr = (p, q, r, s, k) => 0.5 * (2 * q + (r - p) * k + (2 * p - 5 * q + 4 * r - s) * k * k + (3 * q - p - 3 * r + s) * k * k * k), fine = Math.min(this.dura, L[L.length - 1].t); let i = 0; for (let n = 0; n < NS; n++) { const t = (n / (NS - 1)) * fine; while (i < L.length - 2 && L[i + 1].t < t) i++; const q = L[i], r = L[i + 1], p = L[Math.max(0, i - 1)], s = L[Math.min(L.length - 1, i + 2)], k = Math.min(1, Math.max(0, (t - q.t) / Math.max(1e-5, r.t - q.t))); for (const [w, o] of [['a', 0], ['b', 3]]) for (const [c, d] of [['x', 0], ['y', 1], ['z', 2]]) P[n * 6 + o + d] = cr(p[w][c], q[w][c], r[w][c], s[w][c], k); } this.g.attributes.position.needsUpdate = true;
  }
  butta() { this.mesh.removeFromParent(); this.g.dispose(); this.mesh.material.dispose(); }
}
void U;
