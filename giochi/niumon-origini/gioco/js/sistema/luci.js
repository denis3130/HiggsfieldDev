// Luci che hanno una forma: il varco, la mezzaluna che si stacca dalla lama, la fiamma di chi e' caduto, la colonna del Giudizio.
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, TRASPARENTE, FRAG_PROF } from '../motore/comune.js';
const V = (c) => new THREE.Vector3(...c), P2 = 'in vec3 position; in vec2 uv; out vec2 vU; out vec3 vP; void main() { vU = uv; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
// sempre girato verso chi guarda, ma dritto in piedi
const DRITTO = 'in vec3 position; in vec2 uv; out vec2 vU; out vec3 vP; void main() { vU = uv; vec3 c = vec3(modelMatrix[3]), a = normalize(vec3(uOcchio.x - c.x, 0.0, uOcchio.z - c.z)), r = vec3(a.z, 0.0, -a.x); vec2 s = vec2(length(vec3(modelMatrix[0])), length(vec3(modelMatrix[1]))); vP = c + r * position.x * s.x + vec3(0.0, 1.0, 0.0) * position.y * s.y; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }';
const nuovo = (geo, vert, frag, u, ordine = 20) => { const m = new THREE.Mesh(geo, materiale({ nome: 'luce', vert, frag: FRAG_PROF + 'const float PG = 3.14159265; ' + frag, uniforms: u, lato: THREE.DoubleSide, ...TRASPARENTE })); m.frustumCulled = false; m.renderOrder = ordine; return m; };
const MORBIDO = 'if (PASSATA_OMBRA) discard; float dav = profSotto() - profMia(); if (dav < -0.02) discard; ';

// ---------- il varco: uno strappo nell'aria, con dentro un altro posto che gira ----------
const VF = `uniform float uApre, uInst, uVicino; uniform vec3 uC; in vec2 vU; in vec3 vP;
void main() { ${MORBIDO}
  vec2 p = (vU - 0.5) * 2.0; p.x *= 1.02; float a = atan(p.y, p.x), t = uTempo, gi = a / (2.0 * PG);
  float n1 = rum(vec2(gi * 2.0 + t * 0.012, t * 0.05)).r, n2 = rum(vec2(gi * 7.0 - t * 0.03, t * 0.11 + 0.4)).a, orlo = 0.74 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.09 * (1.0 + uInst); orlo *= uApre; float r = length(p), d = r - orlo;
  // dentro: un vortice profondo; piu' ci si avvicina al centro piu' e' lontano
  float q = clamp(r / max(orlo, 0.01), 0.0, 1.0), gira = a + 2.6 / (q + 0.28) - t * 0.55, v1 = rum(vec2(gira / (2.0 * PG) * 2.0, 0.16 / (q + 0.16) + t * 0.05)).r, v2 = rum(vec2(gira / (2.0 * PG) * 5.0 + 0.3, 0.42 / (q + 0.2) + t * 0.11)).a, filo = smoothstep(0.52, 0.80, v1 * 0.68 + v2 * 0.42);
  vec3 dentro = mix(vec3(0.004, 0.007, 0.020), uC * 0.20, smoothstep(0.0, 1.0, q)) + uC * filo * (0.16 + 0.95 * q * q) + vec3(0.65, 0.85, 1.0) * pow(filo, 4.0) * q * 0.75; dentro += uC * 0.5 * exp(-q * 9.0);
  float si = smoothstep(0.012, -0.018, d), bordo = exp(-abs(d) * 34.0), alone = exp(-max(0.0, d) * 7.0) * (1.0 - si), ling = smoothstep(0.40, 0.95, rum(vec2(gi * 9.0, r * 0.35 - t * 0.30)).r) * exp(-max(0.0, d) * 11.0) * (1.0 - si), ful = smoothstep(0.985, 1.0, 1.0 - abs(rum(vec2(gi * 3.0 + floor(t * 9.0) * 0.17, r * 0.5)).r - 0.5) * 2.0) * smoothstep(0.30, 0.0, abs(d)) * step(0.45, fract(t * 1.7 + n1));
  vec3 c = dentro * si + (uC * 1.7 + vec3(0.55, 0.75, 1.0)) * bordo * 1.35 + uC * alone * 0.34 + uC * ling * 1.1 + vec3(0.8, 0.93, 1.0) * ful * 1.6; float al = si * 0.985 + (1.0 - si) * (bordo * 0.55 + alone * 0.10); float fin = smoothstep(1.0, 0.9, max(abs(vU.x - 0.5), abs(vU.y - 0.5)) * 2.0) * smoothstep(-0.02, 0.35, dav + 0.02) * mix(1.0, smoothstep(1.4, 4.4, length(uOcchio - vP)), uVicino);   // giocando, da vicino si fa sottile: non copre lo schermo
  oCol = vec4(c * fin * smoothstep(0.0, 0.08, uApre), al * fin * smoothstep(0.0, 0.08, uApre)); }`;
export class LuceVarco {
  constructor(scena, colore = [0.10, 0.42, 1.0]) { this.u = { uApre: { value: 0 }, uInst: { value: 0 }, uVicino: { value: 0 }, uC: { value: V(colore) } }; this.m = nuovo(new THREE.PlaneGeometry(1, 1), P2, VF, this.u, 18); scena.add(this.m); }
  metti(p, giro, l = 3.7, h = 4.9) { this.m.position.set(p.x, p.y + h * 0.40, p.z); this.m.rotation.set(0, giro, 0); this.m.scale.set(l, h, 1); this.m.updateMatrixWorld(); }
  butta() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ---------- la mezzaluna ----------
const MF = `uniform float uVita, uGiu; uniform vec3 uC; in vec2 vU; in vec3 vP;
void main() { ${MORBIDO} vec2 p = (vU - 0.5) * 2.0; float r1 = length(p - vec2(0.0, -0.55)), r2 = length(p - vec2(0.0, -0.86)), d = max(r1 - 1.36, 1.42 - r2), l = smoothstep(0.0, 0.42, 1.0 - abs(p.x)); float filo = exp(-abs(r1 - 1.36) * 46.0), corpo = smoothstep(0.02, -0.20, d) * smoothstep(1.02, 1.36, r1), n = rum(vec2(p.x * 0.35, r1 * 0.6 - uTempo * 1.6)).r, coda = smoothstep(1.36, 0.55, r1) * smoothstep(0.45, 0.9, n) * step(r1, 1.36) * 0.35;
  float a = (filo * 1.4 + corpo * (0.35 + 0.6 * n) + coda * smoothstep(0.9, 1.3, r1)) * l * uVita * smoothstep(0.0, 0.25, dav + 0.05); oCol = vec4((mix(uC, vec3(0.86, 0.95, 1.0), clamp(filo, 0.0, 1.0)) * 2.1) * a, a * 0.30); }`;
export class Mezzaluna {
  constructor(scena, colore, l = 2.5) { this.u = { uVita: { value: 1 }, uGiu: { value: 0 }, uC: { value: V(colore) } }; this.m = nuovo(new THREE.PlaneGeometry(1, 1), P2, MF, this.u, 28); this.l = l; scena.add(this.m); }
  // la luna sta quasi piatta, col taglio avanti, inclinata come il fendente
  passo(q) { const k = Math.min(1, q.t / 0.08), v = 1 - Math.max(0, (q.t / q.vita - 0.72) / 0.28), m = this.m; m.position.copy(q.p); m.rotation.set(-Math.PI / 2 + 0.16, 0, 0, 'YXZ'); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(q.v.x, q.v.z) + Math.PI; m.rotation.x = -Math.PI / 2 + 0.12; m.rotation.z = q.piega || 0; m.scale.set(this.l * (0.6 + 0.4 * k), this.l * 0.62 * (0.6 + 0.4 * k), 1); m.updateMatrixWorld(); this.u.uVita.value = k * v; }
  butta() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ---------- la fiamma di chi e' caduto ----------
const FF = `uniform float uVita, uCarica, uSeme; uniform vec3 uC; in vec2 vU; in vec3 vP;
void main() { ${MORBIDO} vec2 p = vec2((vU.x - 0.5) * 2.0, vU.y); float t = uTempo + uSeme * 11.0, se = uSeme, on = rum(vec2(se, p.y * 0.10 - t * 0.13)).r - 0.5, x = p.x + on * 0.85 * p.y, y = p.y;
  // un campo solo che sale e si strappa: tre altezze dello stesso campo sono i tre toni, cosi' le lingue stanno una dentro l'altra
  float n = 0.50 * rum(vec2(x * 0.66 + se, y * 0.19 - t * 0.22)).r + 0.32 * rum(vec2(x * 1.35 - se, y * 0.40 - t * 0.43)).r + 0.18 * rum(vec2(x * 2.7 + se * 3.0, y * 0.85 - t * 0.78)).r, su = smoothstep(0.02, 0.40, y), v = 1.02 - pow(abs(x) / (0.62 - 0.40 * y), 1.7) - y * 0.98 + (n - 0.5) * 3.5 * su; v *= smoothstep(-0.03, 0.09, y); v -= smoothstep(0.78, 1.0, y) * 1.4 + smoothstep(0.72, 1.0, abs(p.x)) * 1.4 + (1.0 - uVita) * 1.3;
  float px = 0.04 + 0.10 * y, f1 = smoothstep(0.0, px, v), f2 = smoothstep(0.0, px, v - 0.24), f3 = smoothstep(0.0, px * 2.0, v - 0.56), filo = f1 * smoothstep(0.15, 0.03, v), al = exp(-length(vec2(p.x * 1.15, (y - 0.24) * 1.35)) * 3.2) * smoothstep(1.0, 0.6, length(vec2(p.x, y * 1.5 - 0.45)));
  // spenta e' un'ombra col filo acceso; quando la chiami si accende da dentro
  vec3 medio = pow(uC, vec3(1.45)), fondo = pow(uC, vec3(2.0)), spenta = mix(medio * 0.75, mix(fondo * 0.16, vec3(0.0012, 0.0018, 0.005), f3), f2) + uC * 2.1 * filo, accesa = mix(medio * 1.5, mix(uC * 2.2, mix(uC, vec3(1.0, 0.99, 0.95), 0.82) * 2.7, f3), f2);
  vec3 c = mix(spenta, accesa, uCarica) * f1 + uC * al * (0.20 + 0.62 * uCarica); float k = smoothstep(0.0, 0.25, uVita) * smoothstep(0.0, 0.3, dav + 0.08), a = max(f1 * mix(0.90, 0.96, f2), al * 0.08) * k; oCol = vec4(c * k, a); }`;
export class Fiamma {
  constructor(scena, colore, s = 1) { this.u = { uVita: { value: 0 }, uCarica: { value: 0 }, uSeme: { value: Math.random() }, uC: { value: V(colore) } }; this.m = nuovo(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), DRITTO, FF, this.u, 22); this.s = s; this.m.scale.set(1.6 * s, 1.95 * s, 1); scena.add(this.m); }
  metti(p) { this.p = p; this.m.position.set(p.x, p.y - 0.03, p.z); this.m.updateMatrixWorld(); }
  butta() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ---------- la colonna di luce ----------
const CF = `uniform float uK; uniform vec3 uC; in vec2 vU; in vec3 vP;
void main() { ${MORBIDO} float x = abs(vU.x - 0.5) * 2.0, k = uK, su = smoothstep(0.0, 0.12, k), giu = 1.0 - smoothstep(0.35, 1.0, k), w = mix(0.75, 0.10, smoothstep(0.1, 1.0, k)), n = rum(vec2(vU.x * 0.7, vU.y * 0.9 + uTempo * 1.7)).r, cuore = smoothstep(w * 0.55, w * 0.10, x), corpo = smoothstep(w, w * 0.2, x) * (0.45 + 0.8 * n); float a = (cuore * 1.3 + corpo * 0.7) * su * giu * smoothstep(1.0, 0.55, vU.y) * smoothstep(0.0, 0.35, dav + 0.05); oCol = vec4(mix(uC * 1.8, vec3(0.9, 0.97, 1.0) * 2.2, cuore) * a, a * 0.4); }`;
export class Colonna {
  constructor(scena, colore, r = 1.2, h = 9, dura = 0.7) { this.u = { uK: { value: 0 }, uC: { value: V(colore) } }; this.m = nuovo(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), DRITTO, CF, this.u, 26); this.m.scale.set(r * 2, h, 1); this.t = 0; this.dura = dura; scena.add(this.m); }
  metti(p) { this.m.position.copy(p); this.m.updateMatrixWorld(); return this; }
  aggiorna(dt) { this.t += dt; this.u.uK.value = Math.min(1, this.t / this.dura); if (this.t > this.dura) { this.butta(); return false; } return true; }
  butta() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

// ---------- il faro: un filo di luce che si vede da tutta la valle, sopra un varco aperto ----------
const AF = `uniform float uForza; uniform vec3 uC; in vec2 vU; in vec3 vP;
void main() { ${MORBIDO} float x = abs(vU.x - 0.5) * 2.0, n = rum(vec2(vU.x * 0.4, vU.y * 2.4 - uTempo * 0.05)).r, m = rum(vec2(vU.x * 0.8 + 0.3, vU.y * 6.0 - uTempo * 0.16)).a, c = exp(-x * x * 7.0) * 0.34 + exp(-x * x * 90.0) * 0.95, v = smoothstep(0.0, 0.05, vU.y) * pow(1.0 - vU.y, 1.3), a = c * v * (0.40 + 0.7 * n + 0.3 * m) * uForza * smoothstep(0.0, 1.5, dav); oCol = vec4((uC * 1.5 + vec3(0.16, 0.24, 0.34)) * a, a * 0.22); }`;
export class Faro {
  constructor(scena, colore, h = 95) { this.u = { uForza: { value: 0 }, uC: { value: V(colore) } }; this.m = nuovo(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), DRITTO, AF, this.u, 16); this.h = h; scena.add(this.m); }
  metti(p) { this.p = p; this.m.position.set(p.x, p.y + 2, p.z); return this; }
  // da lontano resta largo abbastanza da vedersi, da vicino si spegne e lascia guardare il varco
  aggiorna(dt, cam, vuole = 1) { const d = Math.hypot(cam.position.x - this.p.x, cam.position.z - this.p.z), k = Math.min(1, Math.max(0, (d - 9) / 22)); this.u.uForza.value += (vuole * k - this.u.uForza.value) * (1 - Math.exp(-dt * 2.5)); this.m.visible = this.u.uForza.value > 0.01; this.m.scale.set(Math.max(2.4, d * 0.034), this.h, 1); this.m.updateMatrixWorld(); }
  butta() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
