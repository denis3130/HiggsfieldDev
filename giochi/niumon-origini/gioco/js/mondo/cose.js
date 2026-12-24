// Oggetti ripetuti (rocce, casse, colonne, tronchi, foglie): una sola chiamata per tipo, e solo quelli che si vedono
import * as THREE from '../../vendor/three.module.min.js';
import { materiale } from '../motore/comune.js';
import { caricaModello } from '../motore/modello.js';

const VERT = `in vec3 position; in vec3 normal; in mat4 instanceMatrix; in vec4 uvT; in float iDato; uniform vec3 uMin, uDim; uniform float uOnda; out vec3 vV; out vec3 vN; out vec3 vP; flat out float vD;
void main() { vec3 b = uMin + position * uDim; vV = position; b.x += uvT.w * sin(uTempo * 5.0 + instanceMatrix[3].x + b.x * 5.0) * 0.06; vec4 p = instanceMatrix * vec4(b, 1.0); vP = p.xyz; vN = mat3(instanceMatrix) * normal; vD = iDato; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FRAG = `uniform sampler3D tVol; uniform sampler2D tPal, tPal2; uniform float uId, uSpigoli; in vec3 vV; in vec3 vN; in vec3 vP; flat in float vD;
void main() {
  if (uPassata > 0.5) { oCol = vec4(1.0); return; } if (davanti(vP, 0.75, 0.93)) discard;
  vec3 n = normalize(vN); float L = dot(n, uSole), l = L > 0.02 ? ombra(vP, n) : 0.0; int tono = l < 0.5 ? 0 : L > 0.72 ? 2 : 1; int k = int(floor(texture(tVol, vV).r * 255.0 + 0.5)); vec4 a = vD > 0.5 ? texelFetch(tPal2, ivec2(tono, k), 0) : texelFetch(tPal, ivec2(tono, k), 0);
  if (a.a < 0.9) { a = vD > 0.5 ? texelFetch(tPal2, ivec2(1, k), 0) : texelFetch(tPal, ivec2(1, k), 0); scrivi(a.rgb, n, uId, uSpigoli); return; }
  vec3 g = l < 0.5 ? mix(uOmbraCol, vec3(1.0), 0.55) * mix(vec3(1.0), uLuce, 0.5) : uLuce; g += lampade(vP, n) * (0.25 + 0.75 * uNotte); scrivi(nebbia(a.rgb * g, vP), n, uId, uSpigoli);
}`;
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), sfera = new THREE.Sphere();
let idC = 3;
// un insieme di copie: tiene tutte le posizioni e a ogni giro passa alla scheda video solo quelle utili
export class Gruppo {
  constructor(scena, geomVicino, geomLontano, mat, { raggio = 1, alto = 1, lod = 38, vista = 190, max = 400, dato = false } = {}) {
    this.tutti = []; this.raggio = raggio; this.alto = alto; this.lod = lod; this.vista = vista; this.dato = dato; this.max = max;
    this.v = this._mesh(scena, geomVicino, mat); this.l = geomLontano ? this._mesh(scena, geomLontano, mat) : null;
  }
  _mesh(scena, geom, mat) { const g = geom.clone(); g.setAttribute('iDato', new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1)); const m = new THREE.InstancedMesh(g, mat, this.max); m.count = 0; m.frustumCulled = false; m.layers.enable(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scena.add(m); return m; }
  aggiungi(x, y, z, { giro = 0, scala = 1, scalaY = scala, dato = 0, inclina = 0, rolla = 0 } = {}) { _p.set(x, y, z); _e.set(inclina, giro, rolla, 'YXZ'); _q.setFromEuler(_e); _s.set(scala, scalaY, scala); _m.compose(_p, _q, _s); const o = { m: new Float32Array(_m.elements), x, y, z, r: this.raggio * Math.max(scala, scalaY), h: this.alto * scalaY, dato, visibile: true }; this.tutti.push(o); return o; }
  aggiorna(cam, frustum) {
    const o = cam.position; let a = 0, b = 0; const V = this.v, L = this.l, mv = V.instanceMatrix.array, ml = L?.instanceMatrix.array, dv = V.geometry.attributes.iDato.array, dl = L?.geometry.attributes.iDato.array;
    for (const q of this.tutti) { if (!q.visibile) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d > this.vista + q.r) continue; sfera.center.set(q.x, q.y + q.h * 0.5, q.z); sfera.radius = q.r + q.h * 0.55; if (d > 26 + q.r && !frustum.intersectsSphere(sfera)) continue; if (!L || d < this.lod) { if (a < this.max) { mv.set(q.m, a * 16); dv[a++] = q.dato; } } else if (b < this.max) { ml.set(q.m, b * 16); dl[b++] = q.dato; } }
    V.count = a; V.instanceMatrix.needsUpdate = true; V.geometry.attributes.iDato.needsUpdate = true; V.visible = a > 0; if (L) { L.count = b; L.instanceMatrix.needsUpdate = true; L.geometry.attributes.iDato.needsUpdate = true; L.visible = b > 0; }
  }
}
export async function gruppoCose(scena, id, { variante2 = null, spigoli = 0.7, ...o } = {}) {
  const mod = await caricaModello(id), j = mod.j, u = { uMin: { value: new THREE.Vector3(...j.min) }, uDim: { value: new THREE.Vector3(...j.dim) }, uOnda: { value: 1 }, tVol: { value: mod.vol }, tPal: { value: mod.pal.base }, tPal2: { value: mod.pal[variante2] || mod.pal.base }, uId: { value: (idC = idC >= 9 ? 3 : idC + 1) / 255 }, uSpigoli: { value: spigoli } };
  const g = new Gruppo(scena, mod.vicino, mod.lontano, materiale({ nome: 'cosa', vert: VERT, frag: FRAG, uniforms: u }), { raggio: mod.raggio, alto: mod.alto, ...o }); g.mod = mod; return g;
}
