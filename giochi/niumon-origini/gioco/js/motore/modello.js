// Carica le sculture (modelli/*.json) e le fa muovere: ogni Figura e' una superficie sola con le sue ossa.
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, b64, leggiJson } from './comune.js';

const VERT = `
in vec3 position; in vec3 normal; in vec4 si; in vec4 sw; in vec4 uvT; // uvT: u, v, toppa?, onda
uniform vec4 uOssa[NOSSA * 3]; uniform vec3 uMin, uDim; uniform vec4 uEspr; uniform float uOnda;
out vec3 vV; out vec3 vN; out vec3 vP; out vec3 vT;
void main() {
  vec3 b = uMin + position * uDim, p = vec3(0.0), n = vec3(0.0); vV = position; float o = uvT.w * uOnda;
  if (o > 0.0) b += o * vec3(sin(uTempo * 7.0 + b.y * 9.0) * 0.045, sin(uTempo * 9.0 + b.x * 14.0) * 0.02, cos(uTempo * 6.0 + b.y * 8.0) * 0.045);
  for (int i = 0; i < 4; i++) { float w = sw[i]; if (w <= 0.0) continue; int k = int(si[i] + 0.5) * 3; vec4 a = uOssa[k], c = uOssa[k + 1], d = uOssa[k + 2]; p += w * vec3(dot(a.xyz, b) + a.w, dot(c.xyz, b) + c.w, dot(d.xyz, b) + d.w); n += w * vec3(dot(a.xyz, normal), dot(c.xyz, normal), dot(d.xyz, normal)); }
  vN = n; vP = p; vT = vec3((uvT.x + (uvT.z > 0.75 ? uEspr.y : uEspr.x)) / 6.0, uvT.y, uvT.z); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = `
uniform sampler3D tVol; uniform sampler2D tPal, tTop; uniform float uId, uNc, uLampoM, uDissolvi, uContorno; uniform vec3 uTinta, uLampoC, uDim, uMin; uniform vec4 uOrlo;
in vec3 vV; in vec3 vN; in vec3 vP; in vec3 vT;
void main() {
  vec4 tp = vec4(0.0); if (vT.z > 0.25) { tp = texture(tTop, vT.xy); if (tp.a < 0.1) discard; }
  if (uDissolvi > 0.0) { vec3 q = floor(vV * uDim / 0.055); float h = fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5); if (h < uDissolvi) discard; }
  if (uPassata > 0.5) { oCol = vec4(1.0); oInfo = vec4(0.0); return; }
  vec3 n = normalize(vN); float L = dot(n, uSole), s = ombra(vP, n), lu = L > 0.02 ? s : 0.0; int tono = lu < 0.5 ? 0 : (L > 0.74 ? 2 : 1); float ac = 0.0; vec3 c;
  if (vT.z > 0.25) { c = tp.rgb; ac = tp.a < 0.9 ? 1.0 : 0.0; if (ac < 0.5) c *= lu < 0.5 ? 0.80 : 1.0; }
  else { float k = floor(texture(tVol, vV).r * 255.0 + 0.5); vec4 a = texelFetch(tPal, ivec2(tono, int(k)), 0); ac = a.a < 0.9 ? 1.0 : 0.0; if (ac > 0.5) { a = texelFetch(tPal, ivec2(L > 0.55 ? 2 : L < -0.35 ? 0 : 1, int(k)), 0); } c = a.rgb; if (tono == 0 && ac < 0.5) c = mix(c, texelFetch(tPal, ivec2(1, int(k)), 0).rgb, 0.36); }
  vec3 giorno = lu < 0.5 ? mix(uOmbraCol, vec3(1.0), 0.62) * mix(vec3(1.0), uLuce, 0.5) : uLuce; giorno += lampade(vP, n) * (0.25 + 0.75 * uNotte);
  c = ac > 0.5 ? min(c * 1.06, vec3(1.0)) : c * giorno; c *= uTinta;
  if (uOrlo.a > 0.0) { vec3 v = normalize(uOcchio - vP); float r = 1.0 - max(0.0, dot(v, n)); if (r > 0.55) c = mix(c, uOrlo.rgb, uOrlo.a); }
  c = mix(c, uLampoC, uLampoM); scrivi(ac > 0.5 ? c : nebbia(c, vP), n, uId, uContorno);
}`;

const NOSSA = 40, cache = new Map(); let idLibero = 10;
const urle = (a) => { let n = 0; for (let i = 0; i < a.length; i += 2) n += a[i]; const o = new Uint8Array(n); for (let i = 0, j = 0; i < a.length; i += 2) { o.fill(a[i + 1], j, j + a[i]); j += a[i]; } return o; };
const urle4 = (a, n) => { const o = new Uint8Array(n); for (let i = 0, j = 0; i < a.length; i += 5) for (let k = 0; k < a[i]; k++, j += 4) { o[j] = a[i + 1]; o[j + 1] = a[i + 2]; o[j + 2] = a[i + 3]; o[j + 3] = a[i + 4]; } return o; };

function geometria(j, m) {   // il corpo e le toppe (occhi, bocca) in un'unica geometria: una sola chiamata di disegno
  const t = j.toppe, n = m.n + t.n, g = new THREE.BufferGeometry(), pos = new Uint16Array(n * 3), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), uv = new Float32Array(n * 4);
  pos.set(new Uint16Array(b64(m.pos).buffer)); pos.set(new Uint16Array(b64(t.pos).buffer), m.n * 3); const n1 = new Int8Array(b64(m.nor).buffer), n2 = new Int8Array(b64(t.nor).buffer), on = b64(m.on), tu = new Float32Array(b64(t.uv).buffer), to = b64(t.osso);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = i < m.n ? n1[i * 3 + k] : n2[(i - m.n) * 3 + k];
  si.set(b64(m.si)); sw.set(b64(m.sw)); for (let i = 0; i < m.n; i++) uv[i * 4 + 3] = on[i] / 255;
  for (let i = 0; i < t.n; i++) { const q = m.n + i; si[q * 4] = to[i]; sw[q * 4] = 255; uv[q * 4] = tu[i * 2] * 6; uv[q * 4 + 1] = tu[i * 2 + 1]; uv[q * 4 + 2] = t.bocche && t.bocche[i] ? 1 : 0.5; }
  const i1 = new Uint16Array(b64(m.idx).buffer), i2 = new Uint16Array(b64(t.idx).buffer), idx = new Uint16Array(i1.length + i2.length); idx.set(i1); for (let i = 0; i < i2.length; i++) idx[i1.length + i] = i2[i] + m.n;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('si', new THREE.BufferAttribute(si, 4)); g.setAttribute('sw', new THREE.BufferAttribute(sw, 4, true)); g.setAttribute('uvT', new THREE.BufferAttribute(uv, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
export function caricaModello(id) {
  if (!cache.has(id)) cache.set(id, leggiJson('modelli/' + id + '.json').then((j) => {
    const v = j.vol, vol = new THREE.Data3DTexture(urle(b64(v.d)), v.n[0], v.n[1], v.n[2]); vol.format = THREE.RedFormat; vol.type = THREE.UnsignedByteType; vol.unpackAlignment = 1; vol.minFilter = vol.magFilter = THREE.NearestFilter; vol.needsUpdate = true;
    const atl = (d) => { const t = new THREE.DataTexture(urle4(b64(d), j.toppe.w * j.toppe.h * 4), j.toppe.w, j.toppe.h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }, tt = { base: atl(j.toppe.px) }; for (const [k, d] of Object.entries(j.toppe.pxVar || {})) tt[k] = atl(d);
    const pal = {}; for (const [k, righe] of Object.entries(j.colori)) { const n = righe.length, d = new Uint8Array(n * 3 * 4); righe.forEach((r, y) => { for (let x = 0; x < 3; x++) d.set([r[x * 3], r[x * 3 + 1], r[x * 3 + 2], j.luci[y] ? 128 : 255], (y * 3 + x) * 4); }); const t = pal[k] = new THREE.DataTexture(d, 3, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; }
    const volDim = v.n.map((n) => n * v.cubo); j.dimVol = volDim; const nomi = {}; j.ossa.forEach((o, i) => { nomi[o[0]] = i; });
    return { id, j, nomi, vol, tt, pal, vicino: geometria(j, j.mesh), lontano: geometria(j, j.lontano), alto: j.alto, raggio: j.raggio };
  })); return cache.get(id);
}
export class Figura {
  constructor(mod, variante = 'base') {
    this.mod = mod; const j = mod.j, n = this.n = j.ossa.length; this.rot = new Float32Array(n * 3); this.off = new Float32Array(n * 3); this.sca = new Float32Array(n * 3).fill(1); this.mondo = new Float32Array(n * 12); this.dati = new Float32Array(NOSSA * 12); for (let i = 0; i < NOSSA; i++) { this.dati[i * 12] = this.dati[i * 12 + 5] = this.dati[i * 12 + 10] = 1; }
    this.pos = new THREE.Vector3(); this.giro = 0; this.scala = 1; this.inclina = 0; this.rolla = 0; this.schiaccia = 1; this.id = idLibero; idLibero = idLibero >= 250 ? 10 : idLibero + 1;
    const u = this.u = { uOssa: { value: this.dati }, uMin: { value: new THREE.Vector3(...j.min) }, uDim: { value: new THREE.Vector3(...j.dim) }, uEspr: { value: new THREE.Vector4(0, 0, 0, 0) }, uOnda: { value: 1 }, tVol: { value: mod.vol }, tPal: { value: mod.pal[variante] || mod.pal.base }, tTop: { value: mod.tt[variante] || mod.tt.base }, uId: { value: this.id / 255 }, uNc: { value: 1 }, uLampoM: { value: 0 }, uLampoC: { value: new THREE.Vector3(1, 1, 1) }, uDissolvi: { value: 0 }, uContorno: { value: 1 }, uTinta: { value: new THREE.Vector3(1, 1, 1) }, uOrlo: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this.mesh = new THREE.Mesh(mod.vicino, materiale({ nome: 'figura', vert: VERT, frag: FRAG, uniforms: u, defines: { NOSSA } })); this.mesh.frustumCulled = false; this.mesh.layers.enable(1); this.mesh.matrixAutoUpdate = false; this.mesh.name = mod.id; this.occhi = 0; this.bocca = 0; this.aggiorna();
  }
  variante(v) { this.u.tPal.value = this.mod.pal[v] || this.mod.pal.base; this.u.tTop.value = this.mod.tt[v] || this.mod.tt.base; }
  vicina(si) { const g = si ? this.mod.vicino : this.mod.lontano; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
  osso(nome) { return this.mod.nomi[nome] ?? -1; }
  // gira un osso di (x, y, z) radianti, sommando alla posa
  gira(nome, x = 0, y = 0, z = 0) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.rot; r[i * 3] += x; r[i * 3 + 1] += y; r[i * 3 + 2] += z; }
  sposta(nome, x = 0, y = 0, z = 0) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.off; r[i * 3] += x; r[i * 3 + 1] += y; r[i * 3 + 2] += z; }
  scalaOsso(nome, x = 1, y = x, z = x) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.sca; r[i * 3] *= x; r[i * 3 + 1] *= y; r[i * 3 + 2] *= z; }
  azzera() { this.rot.fill(0); this.off.fill(0); this.sca.fill(1); }
  aggiorna() {
    const J = this.mod.j.ossa, M = this.mondo, D = this.dati, s = this.scala, sy = this.schiaccia, sx = 1 / Math.sqrt(sy), cg = Math.cos(this.giro), sg = Math.sin(this.giro), ci = Math.cos(this.inclina), si = Math.sin(this.inclina), cr = Math.cos(this.rolla), sr = Math.sin(this.rolla);
    // radice: giro attorno a y, inclinazione attorno a x, rollio attorno a z, poi scala
    const A = [cg * cr + sg * si * sr, -cg * sr + sg * si * cr, sg * ci, ci * sr, ci * cr, -si, -sg * cr + cg * si * sr, sg * sr + cg * si * cr, cg * ci], K = [s * sx, s * sy, s * sx], P = this.pos;
    for (let i = 0; i < this.n; i++) {
      const o = J[i], p = o[1], x = this.rot[i * 3], y = this.rot[i * 3 + 1], z = this.rot[i * 3 + 2], cx = Math.cos(x), sx1 = Math.sin(x), cy = Math.cos(y), sy1 = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), S = this.sca, a = S[i * 3], b = S[i * 3 + 1], c = S[i * 3 + 2];
      // R = Ry * Rx * Rz
      const r0 = (cy * cz + sy1 * sx1 * sz) * a, r1 = (-cy * sz + sy1 * sx1 * cz) * b, r2 = sy1 * cx * c, r3 = cx * sz * a, r4 = cx * cz * b, r5 = -sx1 * c, r6 = (-sy1 * cz + cy * sx1 * sz) * a, r7 = (sy1 * sz + cy * sx1 * cz) * b, r8 = cy * cx * c;
      let m0, m1, m2, m3, m4, m5, m6, m7, m8, t0, t1, t2, dx = o[2] + this.off[i * 3], dy = o[3] + this.off[i * 3 + 1], dz = o[4] + this.off[i * 3 + 2];
      if (p < 0) { m0 = A[0] * K[0]; m1 = A[1] * K[1]; m2 = A[2] * K[2]; m3 = A[3] * K[0]; m4 = A[4] * K[1]; m5 = A[5] * K[2]; m6 = A[6] * K[0]; m7 = A[7] * K[1]; m8 = A[8] * K[2]; t0 = P.x; t1 = P.y; t2 = P.z; }
      else { const q = p * 12, e = J[p]; m0 = M[q]; m1 = M[q + 1]; m2 = M[q + 2]; t0 = M[q + 3]; m3 = M[q + 4]; m4 = M[q + 5]; m5 = M[q + 6]; t1 = M[q + 7]; m6 = M[q + 8]; m7 = M[q + 9]; m8 = M[q + 10]; t2 = M[q + 11]; dx -= e[2]; dy -= e[3]; dz -= e[4]; }
      const k = i * 12; t0 += m0 * dx + m1 * dy + m2 * dz; t1 += m3 * dx + m4 * dy + m5 * dz; t2 += m6 * dx + m7 * dy + m8 * dz;
      M[k] = m0 * r0 + m1 * r3 + m2 * r6; M[k + 1] = m0 * r1 + m1 * r4 + m2 * r7; M[k + 2] = m0 * r2 + m1 * r5 + m2 * r8; M[k + 3] = t0; M[k + 4] = m3 * r0 + m4 * r3 + m5 * r6; M[k + 5] = m3 * r1 + m4 * r4 + m5 * r7; M[k + 6] = m3 * r2 + m4 * r5 + m5 * r8; M[k + 7] = t1; M[k + 8] = m6 * r0 + m7 * r3 + m8 * r6; M[k + 9] = m6 * r1 + m7 * r4 + m8 * r7; M[k + 10] = m6 * r2 + m7 * r5 + m8 * r8; M[k + 11] = t2;
      for (let q = 0; q < 3; q++) { const w = k + q * 4; D[w] = M[w]; D[w + 1] = M[w + 1]; D[w + 2] = M[w + 2]; D[w + 3] = M[w + 3] - M[w] * o[2] - M[w + 1] * o[3] - M[w + 2] * o[4]; }
    }
    this.u.uEspr.value.x = this.occhi; this.u.uEspr.value.y = this.bocca;
  }
  // punto del mondo attaccato a un osso (dx, dy, dz in coordinate di riposo relative all'osso)
  punto(nome, out = new THREE.Vector3(), dx = 0, dy = 0, dz = 0) { const i = this.mod.nomi[nome] ?? 0, k = i * 12, M = this.mondo; return out.set(M[k] * dx + M[k + 1] * dy + M[k + 2] * dz + M[k + 3], M[k + 4] * dx + M[k + 5] * dy + M[k + 6] * dz + M[k + 7], M[k + 8] * dx + M[k + 9] * dy + M[k + 10] * dz + M[k + 11]); }
  lampo(q, r = 1, g = 1, b = 1) { this.u.uLampoM.value = q; this.u.uLampoC.value.set(r, g, b); }
  butta() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
}
