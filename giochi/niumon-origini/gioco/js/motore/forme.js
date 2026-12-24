// Forme piene per gli effetti: colonne, getti, trombe d'aria e sfere fatte di acqua, fuoco, vento, luce, ombra (Volumi)
// e pezzi solidi veri, illuminati e con la loro ombra: sassi, spuntoni, foglie, schegge di Guscio (Solidi).
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, FRAG_PROF, TRASPARENTE, lin } from './comune.js';
import { altezza } from '../mondo/mappa.js';

const tinte = {}, hex = (h) => (Array.isArray(h) ? h : tinte[h] ||= lin(h)), caso = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const M = { acqua: 0, fuoco: 1, vento: 2, luce: 3, ombra: 4, aurora: 5 };
const NV = 10, SU = 36, SV = 16;
const VV = `in vec2 position; uniform vec4 uA, uB, uG, uH; out vec2 vU; out vec3 vP, vN;
void main() { float u = position.x * 6.283185, v = position.y, seme = uG.w; bool sfera = uH.w > 0.5; vec3 ax = uB.xyz - uA.xyz; float l = max(length(ax), 0.001); ax /= l; if (sfera) ax = vec3(0.0, 1.0, 0.0);
  vec3 b1 = normalize(cross(ax, abs(ax.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), b2 = cross(ax, b1), d; float g = u + uTempo * uH.x; d = b1 * cos(g) + b2 * sin(g); vec3 p;
  if (sfera) { float f = v * 3.14159, n = rum(vec2(position.x * 1.0 + seme, v * 0.5 - uTempo * 0.22)).r - 0.5; vec3 q = d * sin(f) - ax * cos(f); vN = q; p = uA.xyz + q * uA.w * (1.0 + n * uG.x); }
  else { float n = rum(vec2(position.x * 1.0 + seme, v * 0.34 - uTempo * uH.z * 0.12)).r - 0.5, r = mix(uA.w, uB.w, v) + uH.y * sin(v * 3.14159); r *= 1.0 + n * uG.x; vec3 o = mix(uA.xyz, uB.xyz, v); if (uG.x > 0.0) o += (b1 * sin(v * 7.0 + uTempo * 9.0 + seme * 6.0) + b2 * cos(v * 6.0 - uTempo * 8.0)) * 0.10 * uG.x * r * v; vN = d; p = o + d * r; }
  vU = vec2(position.x, v); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const VF = `${FRAG_PROF} uniform vec4 uA, uB, uG, uH; uniform vec3 uC1, uC2; uniform vec3 uV; uniform float uF; in vec2 vU; in vec3 vP, vN;
// uV: vita (1 -> 0), testa e coda (da dove a dove si vede)
void main() { if (PASSATA_OMBRA) discard; float dav = smoothstep(0.0, 0.35, profSotto() - profMia()); if (dav <= 0.0) discard; float m = uG.y, seme = uG.w, t = uTempo * uH.z; vec3 v = normalize(uOcchio - vP), n = normalize(vN); float sfera = uH.w; vec3 ax = normalize(uB.xyz - uA.xyz + vec3(0.0, 1e-5, 0.0)); float f = min(1.0, abs(dot(n, v)) / (sfera > 0.5 ? 1.0 : max(length(v - ax * dot(v, ax)), 0.2))), or = 1.0 - f; if (dot(n, v) < 0.0) n = -n;
  float bo = sfera > 0.5 ? 1.0 : smoothstep(uV.z, uV.z + 0.10, vU.y) * smoothstep(uV.y, uV.y - 0.12, vU.y); float lato = sfera > 0.5 ? 1.0 : smoothstep(0.02, 0.42, f); vec2 q = vec2(vU.x * uG.z, vU.y); float lu0 = sfera > 0.5 ? 1.0 : max(length(uB.xyz - uA.xyz), 0.4), y = vU.y * lu0, qx = vU.x * max(1.0, floor(uG.z * 0.5 + 0.5)); vec3 c; float a, piu;
  if (m < 0.5) { // acqua: si vede attraverso, ondulata, con la schiuma che corre
    float s1 = rum(vec2(qx + seme, y * 0.13 - t * 0.20)).r, s2 = rum(vec2(qx * 2.0 + seme * 3.0, y * 0.22 - t * 0.34)).g, cr = sfera > 0.5 ? 0.0 : smoothstep(0.74, 0.98, vU.y + (s2 - 0.5) * 0.5 + (s1 - 0.5) * 0.2) * step(0.9, uV.y), sc = max(smoothstep(0.55, 0.74, s1 * 0.5 + s2 * 0.5 + or * 0.12 + (1.0 - uV.x) * 0.22) * 0.8, cr * 0.9); vec2 d = (vec2(s1, s2) - 0.5) * 0.05 + (viewMatrix * vec4(n, 0.0)).xy * or * 0.04; vec3 bg = textureLod(uSotto, clamp(gl_FragCoord.xy / uZ.zw + d, 0.002, 0.998), 0.0).rgb;
    float sp = pow(max(dot(reflect(-v, normalize(n + vec3(s1 - 0.5, s2 - 0.5, 0.0) * 0.9)), uSole), 0.0), 40.0); vec3 lu = ambiente(vec3(0.0, 1.0, 0.0)) + uLuce * 0.75 + lampade(vP, n); c = mix(bg * mix(vec3(1.0), uC2, 0.55), uC1 * lu * 1.2, 0.30 + 0.45 * or); c += cieloBase(reflect(-v, n)) * pow(or, 3.0) * 0.6; c = mix(c, mix(uC2, vec3(1.0), 0.75) * lu * 0.95, sc * 0.92) + uLuce * sp * 1.6; float er = rum(vec2(qx, y * 0.3 - t * 0.2)).g; a = bo * smoothstep(1.0 - uV.x - 0.12, 1.0 - uV.x + 0.10, er * 0.8 + 0.1) * dav; piu = 0.0;
  } else if (m < 1.5) { // fuoco: lingue che si arrotolano salendo
    float w = rum(vec2(qx + seme, y * 0.10 - t * 0.12)).g - 0.5, n1 = rum(vec2(qx + w * 0.40 + seme, y * 0.13 + w * 0.28 - t * 0.22)).g, n2 = rum(vec2(qx * 2.0 - w * 0.4, y * 0.30 - t * 0.46)).r, e = n1 * 0.68 + n2 * 0.42 + f * 0.30 - 0.30 - vU.y * 0.34 * (1.0 - sfera) - sfera * (0.10 + 0.22 * vU.y) - (1.0 - uV.x) * 0.9; a = smoothstep(0.06, 0.24, e) * bo * lato * dav; float h = clamp(e * (2.1 - 0.5 * sfera), 0.0, 1.0); c = mix(uC1 * 0.55, uC1, smoothstep(0.0, 0.25, h)); c = mix(c, uC2, smoothstep(0.25, 0.65, h)); c = mix(c, vec3(1.0, 0.90, 0.60), smoothstep(0.72, 1.0, h) * 0.6); c *= 0.95 + 0.95 * h * h; piu = 0.22;
  } else if (m < 2.5) { // vento: lame sottili che girano
    float yy = sfera > 0.5 ? vU.y * 1.6 : y, s1 = rum(vec2(qx + yy * 0.30 - t * 0.10 + seme, yy * 0.42 - t * 0.05)).r, s2 = rum(vec2(qx + yy * 0.55 - t * 0.16, yy * 0.85 + seme)).g, w1 = 0.035 + fwidth(s1), l1 = 1.0 - smoothstep(w1 * 0.4, w1 * 1.6, abs(s1 - 0.5)), l2 = 1.0 - smoothstep(0.02 + fwidth(s2), 0.06 + 2.0 * fwidth(s2), abs(s2 - 0.52)), ve = smoothstep(0.42, 0.75, s1) * 0.26 + or * 0.18; a = clamp(l1 * 0.80 + l2 * 0.45 + ve, 0.0, 0.92) * bo * lato * dav * uV.x; c = mix(uC1, uC2, clamp(l1 + l2 * 0.5, 0.0, 1.0)); c *= 0.75 * (ambiente(vec3(0.0, 1.0, 0.0)) + uLuce * 0.55) + 0.35 * l1; piu = 0.30;
  } else if (m < 3.5) { // luce: anima bianca e bordo colorato
    float s1 = rum(vec2(qx + seme, vU.y * 0.10 - t * 0.5)).r, core = pow(f, sfera > 0.5 ? 1.6 : 2.2); a = (0.30 * f + 0.85 * core) * (0.72 + 0.56 * s1) * bo * dav * uV.x; c = mix(uC1, uC2, f * f) * (1.0 + 0.8 * core) + vec3(1.0, 0.98, 0.92) * core * core * 1.8; a = min(a, 1.0); piu = 0.55;
  } else if (m < 4.5) { // ombra: un buio che mangia la luce, con l'orlo acceso
    float w = rum(vec2(qx + seme, vU.y * 0.5 - t * 0.12)).g - 0.5, s1 = rum(vec2(qx + w * 0.5 - t * 0.10, vU.y * 0.7 + w * 0.4 - t * 0.22)).g; float e = s1 + f * 0.55 * lato - (1.0 - uV.x) * 1.3 - (sfera > 0.5 ? 0.0 : vU.y * 0.25); a = smoothstep(0.30, 0.52, e) * bo * dav; if (sfera > 0.5) a *= smoothstep(0.0, 0.20, f); float ve = smoothstep(0.62, 0.80, s1), ri = smoothstep(0.30, 0.95, or); c = uC1 * (0.05 + 0.10 * s1) + mix(uC1, uC2, ve) * (ri * 1.9 + ve * 0.8 * ri + ve * 0.16); a *= 0.95; piu = 0.0;
  } else { // aurora: tende di luce che cambiano colore
    float s1 = rum(vec2(qx + seme + sin(vU.y * 3.0 + t) * 0.02, t * 0.05)).r, s2 = rum(vec2(qx * 4.0 + seme, vU.y * 0.06 + t * 0.12)).r, st = smoothstep(0.30, 0.85, s1) * (0.45 + 0.9 * s2); float al = pow(1.0 - vU.y, 0.8) * smoothstep(0.0, 0.05, vU.y); a = st * al * lato * dav * uV.x * smoothstep(uV.y, uV.y - 0.15, 1.0 - vU.y); c = mix(vec3(0.15, 1.0, 0.55), vec3(0.20, 0.65, 1.0), smoothstep(0.05, 0.45, vU.y + s1 * 0.2)); c = mix(c, vec3(1.0, 0.35, 0.85), smoothstep(0.45, 0.9, vU.y + s2 * 0.15)); c = mix(uC2, c, smoothstep(0.0, 0.22, vU.y)) * (1.5 + 1.8 * s2); piu = 0.88; }
  a *= uF; if (a < 0.003) discard; oCol = vec4(c * a, a * (1.0 - piu)); }`;
export class Volumi {
  constructor(scenaT) {
    const g = new THREE.BufferGeometry(), P = [], ix = []; for (let j = 0; j <= SV; j++) for (let i = 0; i <= SU; i++) { P.push(i / SU, j / SV); if (i < SU && j < SV) { const k = j * (SU + 1) + i; ix.push(k, k + 1, k + SU + 1, k + 1, k + SU + 2, k + SU + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.l = Array.from({ length: NV }, () => { const u = { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uG: { value: new THREE.Vector4(0, 0, 3, 0) }, uH: { value: new THREE.Vector4(0, 0, 1, 0) }, uV: { value: new THREE.Vector3(1, 1, 0) }, uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() }, uF: { value: 1 } }, m = new THREE.Mesh(g, materiale({ nome: 'volume', ...TRASPARENTE, vert: VV, frag: VF, uniforms: u, lato: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 4.7; scenaT.add(m); return { m, u, vivo: false, A: new THREE.Vector3(), B: new THREE.Vector3() }; });
  }
  // a e b: i due capi (b assente = sfera). r0/r1 raggi, pancia, mosso (quanto ondeggia), fitto (disegni attorno), giro e corsa (velocita'),
  // nasce/muore: quanta parte della vita serve per comparire e sparire. agg(o, k): si muove a mano a ogni fotogramma
  metti({ modo = 0, a, b = null, r0 = 0.5, r1 = r0, pancia = 0, mosso = 0.3, fitto = 3, giro = 0, corsa = 1, dur = 0.5, nasce = 0.25, muore = 0.35, c1 = '#ffffff', c2 = c1, testa = true, coda = false, cresce = 0, opaco = 1, agg = null }) {
    const o = this.l.find((q) => !q.vivo); if (!o) return null; o.vivo = true; o.t = 0; o.dur = dur; o.r0 = r0; o.r1 = r1; o.nasce = nasce; o.muore = muore; o.testa = testa; o.coda = coda; o.cresce = cresce; o.agg = agg; o.scala = 1; o.A.copy(a); o.sfera = !b; o.B.copy(b || a); const u = o.u; u.uF.value = opaco; u.uG.value.set(mosso, modo, fitto, Math.random()); u.uH.value.set(giro, pancia, corsa, b ? 0 : 1); u.uC1.value.set(...hex(c1)); u.uC2.value.set(...hex(c2)); o.m.renderOrder = modo === 4 ? 4.6 : 4.7; o.m.visible = true; this._posa(o); return o;
  }
  spegni(o, dur = 0.15) { if (o?.vivo) { o.dur = o.t + dur; o.muore = Math.min(1, dur / o.dur); } }
  _posa(o) { const k = o.t / o.dur, n = o.nasce > 0 ? lim(k / o.nasce) : 1, e = 1 - (1 - n) * (1 - n), v = o.muore > 0 ? lim((1 - k) / o.muore) : 1, s = o.scala * (o.sfera ? e : 1) * (1 + o.cresce * k), u = o.u; u.uA.value.set(o.A.x, o.A.y, o.A.z, Math.max(0.001, o.r0 * s)); u.uB.value.set(o.B.x, o.B.y, o.B.z, Math.max(0.001, o.r1 * s)); u.uV.value.set(v, o.testa ? e * 1.12 : 1.12, o.coda ? (1 - v) * 1.0 - 0.1 : -0.12); }
  aggiorna(dt) { for (const o of this.l) if (o.vivo) { o.t += dt; if (o.t >= o.dur) { o.vivo = false; o.m.visible = false; o.agg = null; continue; } o.agg?.(o, o.t / o.dur, dt); this._posa(o); } }
}

// --- pezzi solidi ---
const SVERT = `in vec3 position; in vec4 iP, iQ, iC; out vec3 vP; out vec3 vC; out vec3 vL; out vec3 vS; vec3 ruota(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() { vec3 p = position; float al = iC.w; p.y *= al; p = ruota(iQ, p * iP.w); vP = iP.xyz + p; vC = iC.rgb; vL = position; vS = ruota(iQ, position); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const SFRAG = `in vec3 vP, vC, vL, vS; void main() { if (PASSATA_OMBRA) { oCol = vec4(1.0); return; } vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(uOcchio - vP); if (dot(n, v) < 0.0) n = -n; vec3 c = vC;
#ifdef FOGLIA
  c *= 0.78 + 0.5 * smoothstep(0.02, 0.0, abs(vL.x) - 0.012) + 0.25 * vL.y; float tr = max(dot(-n, uSole), 0.0); vec3 l = illumina(c, ombra(vP, n), vP, n) + c * uLuce * tr * 0.7;
#else
  vec2 t = vL.xz * 0.30 + vL.y * vec2(0.21, 0.17); vec4 g = rum(t), g2 = rum(t * 2.7 + 0.3); vec3 s = normalize(vS); n = normalize(mix(n, s, 0.40) + (vec3(rum(t + 0.02).g, g2.r, rum(t.yx + 0.05).g) - 0.5) * 0.75); float cr = smoothstep(0.10, 0.0, abs(g.b - 0.42)) * 0.10; c *= (0.62 + 0.55 * g.g + 0.30 * g2.r) * (1.0 - cr); c = mix(c, c * vec3(1.35, 1.28, 1.12), smoothstep(0.15, 0.9, n.y)); c *= 0.72 + 0.28 * smoothstep(-0.8, 0.3, s.y); vec3 l = illumina(c, ombra(vP, n), vP, n);
#endif
  scrivi(nebbia(l, vP)); }`;
const MAXS = 56;
class Mucchio {
  constructor(scena, geo, defines) {
    this.terra = (x, z) => Math.max(altezza(x, z), -0.1);
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', geo.attributes.position); if (geo.index) g.setIndex(geo.index); this.at = ['iP', 'iQ', 'iC'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, materiale({ nome: 'solidi', vert: SVERT, frag: SFRAG, defines, lato: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.visible = false; this.m.layers.enable(1); scena.add(this.m); this.p = []; this.libere = Array.from({ length: MAXS }, () => ({}));
  }
  // modo 0: vola e rimbalza; 1: spunta dal terreno e poi rientra; 2: mosso a mano da agg(q, k)
  metti({ x, y, z, vx = 0, vy = 0, vz = 0, g = 12, s = 0.2, alto = 1, vita = 0.9, va = 6, col = '#8a6040', modo = 0, incl = 0, verso = 0, aria = 0, agg = null, ritardo = 0 }) {
    const q = this.libere.pop(); if (!q) return null; Object.assign(q, { x, y, z, vx, vy, vz, g, s, alto, vita, modo, agg, aria, t: -ritardo, y0: y, va: caso(-va, va), ang: modo === 1 ? incl : caso(6.28) }); const a = modo === 1 ? verso + Math.PI / 2 : caso(6.28), h = modo === 1 ? 0 : caso(-0.9, 0.9), r = Math.sqrt(1 - h * h); q.ax = Math.sin(a) * r; q.ay = h; q.az = Math.cos(a) * r; const c = hex(col); q.c = caso(0.8, 1.15); q.r = c[0]; q.gg = c[1]; q.b = c[2]; this.p.push(q); return q;
  }
  aggiorna(dt) {
    const L = this.p, [P, Q, C] = this.at; let n = 0; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.vita) { L[i] = L[L.length - 1]; L.pop(); q.agg = null; this.libere.push(q); } }
    for (const q of L) { if (q.t < 0) continue; const k = q.t / q.vita; let s = q.s; if (q.modo === 0) { if (q.aria) { const f = Math.exp(-q.aria * dt); q.vx *= f; q.vy *= f; q.vz *= f; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.ang += q.va * dt; const h = this.terra(q.x, q.z) + q.s * 0.35; if (q.y < h && q.vy < 0) { q.y = h; q.vy *= -0.34; q.vx *= 0.6; q.vz *= 0.6; q.va *= 0.5; } s *= k > 0.75 ? (1 - k) / 0.25 : 1; } else if (q.modo === 1) { const su = q.t < 0.11 ? 1 - (1 - q.t / 0.11) ** 3 * 1 : k > 0.68 ? 1 - ((k - 0.68) / 0.32) ** 2 : 1 + 0.10 * Math.exp(-(q.t - 0.11) * 14) * Math.cos((q.t - 0.11) * 34); q.y = q.y0 - q.s * q.alto * 1.05 * (1 - su); } else { q.ang += q.va * dt; q.agg?.(q, k, dt); s = q.s; }
      const j = n * 4, sn = Math.sin(q.ang / 2), A = P.array, B = Q.array, D = C.array; A[j] = q.x; A[j + 1] = q.y; A[j + 2] = q.z; A[j + 3] = s; B[j] = q.ax * sn; B[j + 1] = q.ay * sn; B[j + 2] = q.az * sn; B[j + 3] = Math.cos(q.ang / 2); D[j] = q.r * q.c; D[j + 1] = q.gg * q.c; D[j + 2] = q.b * q.c; D[j + 3] = q.alto; n++; }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
export class Solidi {
  constructor(scena) {
    // un sasso vero: una palla fitta tagliata da piani a caso, cosi' ha facce larghe e spigoli consumati
    const r = new THREE.IcosahedronGeometry(1, 3), p = r.attributes.position, T = [[0.1, 1, 0.2, 0.66], [0.9, 0.35, 0.2, 0.80], [-0.8, 0.5, 0.35, 0.74], [0.2, 0.3, 0.95, 0.78], [-0.1, 0.4, -0.9, 0.72], [0.6, -0.5, -0.6, 0.84], [-0.7, -0.4, -0.5, 0.80], [-0.3, -0.7, 0.7, 0.82], [0.75, -0.3, 0.7, 0.86], [0.5, 0.75, -0.55, 0.78]].map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d]; }); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let k = 1.02; for (const t of T) { const c = x * t[0] + y * t[1] + z * t[2]; if (c > 0.05) { const q = t[3] / c; k = q < k + 0.05 ? Math.min(k, q) - 0.02 * Math.max(0, 1 - Math.abs(q - k) / 0.05) : k; } } k *= 1 + 0.025 * Math.sin(x * 9 + z * 7) * Math.sin(y * 11 - x * 5); p.setXYZ(i, x * k, y * k * 0.94, z * k); }
    const f = new THREE.BufferGeometry(), F = [], X = [], n = 7; for (let j = 0; j <= n; j++) { const v = j / n, w = 0.34 * Math.sin(Math.min(1, v * 1.04) * Math.PI) ** 0.75 * (1.15 - 0.3 * v), z = 0.34 * Math.sin(v * 2.4); for (const e of [-1, 0, 1]) F.push(e * w, v * 2 - 1, z + Math.abs(e) * w * 0.45); if (j < n) for (let e = 0; e < 2; e++) { const k = j * 3 + e; X.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } } f.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); f.setIndex(X);
    this.sassi = new Mucchio(scena, r, {}); this.foglie = new Mucchio(scena, f, { FOGLIA: 1 });
  }
  aggiorna(dt) { this.sassi.aggiorna(dt); this.foglie.aggiorna(dt); }
}
