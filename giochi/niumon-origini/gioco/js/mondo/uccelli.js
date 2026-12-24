// Stormi di uccelli bianchi: un corpo solo con le ali che battono, planano e si inclinano in curva. Di giorno girano sul lago e sulla valle.
import * as THREE from '../../vendor/three.module.min.js';
import { U, materiale } from '../motore/comune.js';

const STORMI = [{ n: 9, x: 98, z: 26, r: 64, h: 15, v: 8.5, s: 1 }, { n: 7, x: -24, z: 24, r: 118, h: 33, v: 10.5, s: -1 }], Q = STORMI.reduce((a, s) => a + s.n, 0);
// un uccello: fuso liscio dal becco alla coda, e ali con lo spessore di una piuma (dato: quanto e' lontano dal corpo, colore 0 bianco 1 punta scura 2 becco)
function uccello() {
  const P = [], D = [], I = [], m = (x, y, z, s, c) => { P.push(x, y, z); D.push(s, c); return P.length / 3 - 1; };
  const A = [[0.42, 0.003, 0.003, 0.004, 2], [0.355, 0.017, 0.014, 0.010, 2], [0.330, 0.032, 0.032, 0.014, 0], [0.285, 0.052, 0.050, 0.018, 0], [0.225, 0.056, 0.055, 0.018, 0], [0.150, 0.054, 0.052, 0.008, 0], [0.045, 0.084, 0.078, 0, 0], [-0.090, 0.080, 0.068, 0, 0], [-0.220, 0.048, 0.038, 0.004, 0], [-0.300, 0.034, 0.016, 0.008, 0], [-0.400, 0.066, 0.007, 0.010, 0.15], [-0.500, 0.092, 0.003, 0.010, 0.5]], N = 8;
  const giri = A.map(([z, rx, ry, y, c]) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832; return m(Math.cos(a) * rx, y + Math.sin(a) * ry, z, 0, c); })); for (let j = 0; j < giri.length - 1; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, [a, b, c, d] = [giri[j][i], giri[j][k], giri[j + 1][i], giri[j + 1][k]]; I.push(a, b, c, b, d, c); }
  for (const l of [1, -1]) { const S = Array.from({ length: 9 }, (_, i) => { const s = i / 8, x = l * (0.045 + 0.84 * s), c = 0.24 * (1 - 0.86 * Math.pow(s, 1.8)) + 0.010, z = 0.125 + 0.075 * Math.sin(Math.PI * Math.min(1, s * 1.3)) - 0.24 * s * s, k = THREE.MathUtils.smoothstep(s, 0.70, 0.92); return [m(x, 0.010, z, s, k * 0.9), m(x, 0.010 + 0.024 * (1 - s), z - c * 0.38, s, k * 0.8), m(x, 0.004, z - c, s, Math.max(k, 0.28))]; }); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const [a, b, c, d] = [S[i][j], S[i][j + 1], S[i + 1][j], S[i + 1][j + 1]]; if (l > 0) I.push(a, c, b, c, d, b); else I.push(a, b, c, c, b, d); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const VERT = `in vec3 position, normal; in vec2 dato; in vec4 iP, iQ; in float iA; out vec3 vP, vN; out float vC;
void main() {
  float s = dato.x, a = iA * sin(iQ.w - s * 1.25), b = iA * cos(iQ.w - s * 1.25); vec3 p = position, n = normal; float x = abs(p.x), l = sign(p.x + 1e-5);
  if (s > 0.0) { p.y += x * (a * 0.80 + 0.12) - s * s * 0.05; p.x *= 1.0 - 0.10 * abs(a) * s; p.z -= b * s * 0.05; n = normalize(n + vec3(-l * a * 0.80, 0.0, 0.0)); }
  p.y -= iA * 0.045 * sin(iQ.w); float cr = cos(iQ.z), sr = sin(iQ.z), cp = cos(iQ.y), sp = sin(iQ.y), cy = cos(iQ.x), sy = sin(iQ.x);
  mat3 R = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp) * mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
  vP = iP.xyz + R * p * iP.w; vN = R * n; vC = dato.y; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`, FRAG = `in vec3 vP, vN; in float vC;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(uOcchio - vP); vec3 c = vC > 1.2 ? vec3(0.80, 0.30, 0.04) : mix(vec3(0.84, 0.85, 0.88), vec3(0.07, 0.075, 0.10), clamp(vC, 0.0, 1.0));
  float l = smoothstep(-0.25, 0.80, dot(n, uSole)), tra = 0.35 * pow(max(dot(-v, uSole), 0.0), 2.0) + 0.42 * max(dot(-n, uSole), 0.0); c *= mix(ambiente(n), uCielo, 0.6) * 1.25 + uLuce * (l + tra); scrivi(nebbia(c, vP));
}`;
export function creaUccelli(scena) {
  const g = uccello(), aP = new THREE.InstancedBufferAttribute(new Float32Array(Q * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(Q * 4), 4), aA = new THREE.InstancedBufferAttribute(new Float32Array(Q), 1); for (const a of [aP, aQ, aA]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', aP); g.setAttribute('iQ', aQ); g.setAttribute('iA', aA); g.instanceCount = Q;
  const m = new THREE.Mesh(g, materiale({ nome: 'uccelli', vert: VERT, frag: FRAG, lato: THREE.DoubleSide })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 3; scena.add(m);
  const S = STORMI.map((s, i) => ({ ...s, a: 1.2 + i * 2.6, t: i * 11, dritto: null })), dir = [0, 0], fasi = Array.from({ length: Q }, (_, i) => i * 1.93);
  return {
    mesh: m,
    // manda il primo stormo dritto da un punto in una direzione (per i filmati); null: torna a girare
    manda(o) { S[0].dritto = o && { ...o, t: 0 }; },
    aggiorna(dt) {
      m.visible = U.uNotte.value < 0.7; if (!m.visible) return; let k = 0;
      for (const s of S) {
        s.t += dt; let x, y, z, rolla = 0, sale = 0, passo = 1.55, dt_ = s.dritto; if (dt_) { dt_.t += dt; const l = Math.hypot(dt_.dx, dt_.dz); dir[0] = dt_.dx / l; dir[1] = dt_.dz / l; x = dt_.x + dir[0] * dt_.v * dt_.t; z = dt_.z + dir[1] * dt_.v * dt_.t; y = dt_.y + dt_.su * dt_.t; sale = Math.atan2(dt_.su, dt_.v); passo = dt_.passo || 1.55; }
        else { s.a += s.s * s.v * dt / s.r; const r = s.r * (1 + 0.16 * Math.sin(s.a * 2.0 + 1)); x = s.x + Math.cos(s.a) * r; z = s.z + Math.sin(s.a) * r; y = s.h + 2.6 * Math.sin(s.t * 0.21); dir[0] = -Math.sin(s.a) * s.s; dir[1] = Math.cos(s.a) * s.s; rolla = s.s * 0.30; }
        const gx = Math.atan2(dir[0], dir[1]);
        for (let i = 0; i < s.n; i++, k++) {   // a freccia, con un po' di disordine
          const f = Math.ceil(i / 2), q = i & 1 ? 1 : -1, t = s.t + i * 3.7, lat = q * f * passo + Math.sin(t * 0.61) * 0.42, die = f * 1.35 + Math.cos(t * 0.47) * 0.40, plana = THREE.MathUtils.smoothstep(Math.sin(t * 0.52 + i), 0.15, 0.75), am = 0.92 - 0.78 * plana; fasi[k] += dt * (8.4 + (i % 3) * 0.5) * (1 - plana * 0.72);
          aP.setXYZW(k, x - dir[0] * die + dir[1] * lat, y + f * 0.16 + Math.sin(t * 0.8) * 0.30, z - dir[1] * die - dir[0] * lat, 0.92 + (i % 4) * 0.05); aQ.setXYZW(k, gx + Math.sin(t * 0.37) * 0.06, -sale - 0.05 + plana * 0.05, rolla + Math.sin(t * 0.7) * 0.10, fasi[k]); aA.setX(k, am);
        }
      } aP.needsUpdate = aQ.needsUpdate = aA.needsUpdate = true;
    },
  };
}
