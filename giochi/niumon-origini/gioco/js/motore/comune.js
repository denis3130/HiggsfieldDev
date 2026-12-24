// Le cose che tutti gli shader condividono: luce del giorno, ombre, nebbia, vento.
// Ogni materiale usa gli STESSI oggetti uniform: basta cambiarli qui una volta per fotogramma.
import * as THREE from '../../vendor/three.module.min.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const U = {
  uTempo: { value: 0 }, uPassata: { value: 0 },
  uSole: { value: V3(0.45, 0.8, 0.4).normalize() }, uLuce: { value: V3(1, 1, 1) }, uOmbraCol: { value: V3(0.62, 0.62, 0.82) },
  uNebbiaCol: { value: V3(0.75, 0.88, 0.96) }, uNebbiaCol2: { value: V3(0.6, 0.8, 0.95) }, uNebbiaD: { value: new THREE.Vector2(60, 230) },
  uOmbraTex: { value: null }, uOmbraMat: { value: new THREE.Matrix4() }, uOmbraOn: { value: 1 }, uOmbraPx: { value: 1 / 1024 },
  uVento: { value: new THREE.Vector4(1, 0.35, 0.5, 0) }, uSpinte: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uFoschia: { value: new THREE.Vector4(0, 0, 0, 0) }, uFoschiaCol: { value: V3(0.42, 0.30, 0.52) }, uNotte: { value: 0 },
  uLampade: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uLampadeCol: { value: Array.from({ length: 4 }, () => V3(1, 0.7, 0.35)) },
  uOcchio: { value: V3(0, 0, 0) }, uGioc: { value: new THREE.Vector4(0, -999, 0, 0) }, uGiocT: { value: 0.93 }, uRadura: { value: new THREE.Vector4(0, 0, 1, 0) },
};

export const VERT_TESTA = `precision highp float; precision highp int;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform float uTempo, uPassata; uniform vec4 uVento; uniform vec3 uOcchio; uniform vec4 uSpinte[8];
`;
export const FRAG_TESTA = `precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oInfo;
uniform mat4 viewMatrix; uniform float uTempo, uPassata, uOmbraOn, uOmbraPx, uNotte; uniform vec3 uSole, uLuce, uOmbraCol, uNebbiaCol, uNebbiaCol2, uFoschiaCol, uOcchio; uniform vec2 uNebbiaD; uniform vec4 uFoschia;
uniform sampler2D uOmbraTex; uniform mat4 uOmbraMat; uniform vec4 uLampade[4]; uniform vec3 uLampadeCol[4];
float ombra(vec3 p, vec3 n) {
  if (uOmbraOn < 0.5) return 1.0;
  vec4 q = uOmbraMat * vec4(p + n * 0.09, 1.0); vec3 s = q.xyz * 0.5 + 0.5; if (s.x < 0.01 || s.y < 0.01 || s.x > 0.99 || s.y > 0.99 || s.z > 1.0) return 1.0;
  return texture(uOmbraTex, s.xy).r < s.z - 0.0016 ? 0.0 : 1.0;
}
float bayer(vec2 q) { ivec2 i = ivec2(q) & 3; int k = i.x + i.y * 4; const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); return (B[k] + 0.5) / 16.0; }
vec3 lampade(vec3 p, vec3 n) { vec3 t = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uLampade[i].xyz - p; float r = uLampade[i].w; if (r <= 0.0) continue; float l = length(d), a = 1.0 - l / r; if (a <= 0.0) continue; a *= max(0.0, dot(n, d / max(l, 0.01)) * 0.6 + 0.4); t += uLampadeCol[i] * floor(a * 6.0 + bayer(gl_FragCoord.xy)) / 6.0; } return t; }
vec3 illumina(vec3 c, float l, vec3 p, vec3 n) { return c * (mix(uOmbraCol, uLuce, l) + lampade(p, n) * (0.35 + 0.65 * uNotte)); }
vec3 nebbia(vec3 c, vec3 p) {
  float d = length(p - uOcchio), k = clamp((d - uNebbiaD.x) / (uNebbiaD.y - uNebbiaD.x), 0.0, 1.0); k = k * k * (3.0 - 2.0 * k) * 0.92; vec3 v = (p - uOcchio) / max(d, 0.01);
  c = mix(c, mix(uNebbiaCol, uNebbiaCol2, clamp(v.y * 2.5 + 0.1, 0.0, 1.0)), k);
  if (uFoschia.w > 0.0) { float f = 1.0 - length(p.xz - uFoschia.xy) / uFoschia.z; f = clamp(f * 2.2, 0.0, 1.0) * uFoschia.w * clamp(d / 16.0, 0.12, 0.92); c = mix(c, uFoschiaCol, f); }
  return c;
}
uniform vec4 uGioc; uniform float uGiocT;
// vero se il punto sta fra la camera e chi conta (fino a tm volte la distanza): li' le cose si aprono per lasciar vedere
bool davanti(vec3 p, float r, float tm) { if (uGioc.w < 0.5) return false; vec3 a = uOcchio, e = uGioc.xyz - a; float t = max(dot(p - a, e) / dot(e, e), 0.0); if (t > tm) return false; float d = length(p - a - e * t); return d < r * uGioc.w * (0.45 + 0.55 * min(1.0, t * 1.6)) * (0.8 + 0.45 * bayer(gl_FragCoord.xy)); }
void scrivi(vec3 c, vec3 n, float id, float contorno) { oCol = vec4(c, 1.0); vec3 v = (viewMatrix * vec4(n, 0.0)).xyz; oInfo = vec4(v.xy * 0.5 + 0.5, id, contorno); }
`;
export function materiale({ vert, frag, uniforms = {}, defines = {}, lato = THREE.FrontSide, nome = '' }) {
  return new THREE.RawShaderMaterial({ name: nome, glslVersion: THREE.GLSL3, vertexShader: VERT_TESTA + vert, fragmentShader: FRAG_TESTA + frag, uniforms: { ...U, ...uniforms }, defines, side: lato });
}
export const b64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
export const BASE = new URL('../../', import.meta.url);
export async function leggiJson(f) { const r = await fetch(new URL(f, BASE)); if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); }
