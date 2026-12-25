// Le cose che tutti gli shader condividono: luce, ombre morbide, cielo, nebbia, vento.
// Ogni materiale usa gli STESSI oggetti uniform: basta cambiarli qui una volta per fotogramma.
// I colori viaggiano "lineari" (come la luce vera): si scrivono in esadecimale e lin() li converte.
import * as THREE from '../../vendor/three.module.min.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const lin = (h, k = 1) => { const n = parseInt(h.slice(1), 16); return [s2l((n >> 16) / 255) * k, s2l(((n >> 8) & 255) / 255) * k, s2l((n & 255) / 255) * k]; };
export const linV = (h, k = 1) => V3(...lin(h, k));

// un quadretto di rumore che si ripete senza giunte: R morbido, G a nuvola, B a celle, A sparso
function quadroRumore() {
  const N = 256, d = new Uint8Array(N * N * 4), h = (x, y, s) => { let q = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const val = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10), m = (q) => ((q % p) + p) % p, A = h(m(i), m(j), s), B = h(m(i + 1), m(j), s), C = h(m(i), m(j + 1), s), D = h(m(i + 1), m(j + 1), s); return A + (B - A) * a + (C - A) * b + (A - B - C + D) * a * b; };
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) {
    const u = x / N, v = y / N; let f = 0, a = 0.5, t = 0; for (let o = 0, p = 4; o < 6; o++, p *= 2) { f += a * val(u * p, v * p, p, o + 3); t += a; a *= 0.52; }
    const p = 16, i = Math.floor(u * p), j = Math.floor(v * p); let m = 9; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const I = ((i + di) % p + p) % p, J = ((j + dj) % p + p) % p, X = i + di + h(I, J, 21) - u * p, Y = j + dj + h(I, J, 22) - v * p; m = Math.min(m, X * X + Y * Y); }
    d[k] = val(u * 8, v * 8, 8, 1) * 255; d[k + 1] = Math.max(0, Math.min(255, (f / t - 0.5) * 340 + 128)); d[k + 2] = Math.min(255, Math.sqrt(m) * 230); d[k + 3] = h(x, y, 77) * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const U = {
  uTempo: { value: 0 }, uPassata: { value: 0 }, uRumore: { value: quadroRumore() }, uFine: { value: 1 },
  uSole: { value: V3(0.45, 0.8, 0.4).normalize() }, uLuce: { value: V3(1, 1, 1) }, uCielo: { value: V3(0.3, 0.4, 0.55) }, uSuolo: { value: V3(0.2, 0.2, 0.14) }, uOmbraCol: { value: V3(0.62, 0.62, 0.82) },
  uNebbiaCol: { value: V3(0.75, 0.88, 0.96) }, uNebbiaCol2: { value: V3(0.6, 0.8, 0.95) }, uAlone: { value: V4(1, 0.8, 0.5, 0.3) }, uNebbiaD: { value: V4(0.0022, 0.02, 0, 0.94) },
  uOmbraTex: { value: null }, uOmbraMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uOmbraP: { value: V3(0.02, 0.06, 0.2) }, uOmbraOn: { value: 1 }, uOmbraPx: { value: 1 / 4096 }, uNuvole: { value: V4(0, 0, 0.0055, 0.3) },
  uVento: { value: V4(1, 0.35, 0.5, 0) }, uUrto: { value: V4(0, 0, 0, 0) }, uGuscio: { value: V4(0, 0, 0, 0) }, uRiempi: { value: new THREE.Vector3() }, uSpinte: { value: Array.from({ length: 8 }, () => V4(0, -999, 0, 0)) },
  uFoschia: { value: V4(0, 0, 0, 0) }, uFoschiaY: { value: 9 }, uFoschiaCol: { value: V3(...lin('#7a4fa0', 0.55)) }, uNotte: { value: 0 }, uBagnato: { value: 0 },
  uLampade: { value: Array.from({ length: 6 }, () => V4(0, -999, 0, 0)) }, uLampadeCol: { value: Array.from({ length: 6 }, () => V3(1, 0.7, 0.35)) },
  uOcchio: { value: V3(0, 0, 0) }, uGioc: { value: V4(0, -999, 0, 0) }, uGiocT: { value: 0.93 }, uGiocB: { value: V4(0, -999, 0, 0) }, uRadura: { value: V4(0, 0, 1, 0) },
  uLumi: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; })() },
  uProf: { value: null }, uSotto: { value: null }, uZ: { value: V4(0.1, 1500, 1, 1) }, uPV: { value: new THREE.Matrix4() },
};

const COMUNI = `uniform float uTempo, uPassata, uNotte, uFine; uniform vec4 uVento, uUrto, uGuscio; uniform vec3 uOcchio, uRiempi; uniform vec4 uSpinte[8]; uniform sampler2D uRumore; uniform vec4 uNuvole;
#define PASSATA_OMBRA (uPassata > 0.5)
vec4 rum(vec2 p) { return textureLod(uRumore, p, 0.0); }
// vene di brace delle Balze: x quanto arde, y quanto la terra attorno e' bruciata (li' l'erba non cresce)
vec2 veneDa(float a, float b, float c) { float v = abs(a + (b - 0.5) * 0.11 - 0.52), z = smoothstep(0.36, 0.50, c); return vec2(smoothstep(0.020, 0.004, v) + smoothstep(0.070, 0.010, v) * 0.20, smoothstep(0.062, 0.018, v)) * z; }
vec2 vene(vec3 p) { vec2 q = p.xz + p.y * vec2(0.55, 0.35); return veneDa(rum(q * 0.013 + 0.21).g, rum(q * 0.071).r, rum(q * 0.0062 + 0.4).g); }
`;
// ombre a tre anelli: vicinissimo (nitide), vicino, lontano; piu' le ombre delle nuvole che passano
const OMBRE = `uniform float uOmbraOn, uOmbraPx; uniform vec3 uOmbraP; uniform mat4 uOmbraMat[3]; uniform sampler2DShadow uOmbraTex;
float _pcf(vec2 u, float z) {
  vec2 s = u / uOmbraPx, b = floor(s + 0.5), t = s + 0.5 - b; b = (b - 0.5) * uOmbraPx; float r = uOmbraPx;
  vec3 a = vec3(4.0 - 3.0 * t.x, 7.0, 1.0 + 3.0 * t.x), c = vec3(4.0 - 3.0 * t.y, 7.0, 1.0 + 3.0 * t.y), x = vec3((3.0 - 2.0 * t.x) / a.x - 2.0, (3.0 + t.x) / 7.0, t.x / a.z + 2.0) * r, y = vec3((3.0 - 2.0 * t.y) / c.x - 2.0, (3.0 + t.y) / 7.0, t.y / c.z + 2.0) * r; float o = 0.0;
  for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) o += a[i] * c[j] * texture(uOmbraTex, vec3(b + vec2(x[i], y[j]), z)); return o / 144.0;
}
float _anello(int k, vec3 p, vec3 n, out float dentro) {
  float px = uOmbraP[k]; vec4 q = uOmbraMat[k] * vec4(p + n * px * 2.2, 1.0); vec2 e = abs(q.xy); dentro = 1.0 - smoothstep(0.86, 0.97, max(e.x, e.y)); if (dentro <= 0.0 || abs(q.z) > 0.999) { dentro = 0.0; return 1.0; }
  vec2 u = (q.xy * 0.5 + 0.5) * 0.5 + vec2(k == 1 ? 0.5 : 0.0, k == 2 ? 0.5 : 0.0); return _pcf(u, q.z * 0.5 + 0.5 - (k == 2 ? 0.0011 : 0.0006));
}
float nuvole(vec2 p) { return 1.0 - uNuvole.w * smoothstep(0.50, 0.68, textureLod(uRumore, p * uNuvole.z + uNuvole.xy, 1.0).g); }
float ombra(vec3 p, vec3 n) {
  float nu = nuvole(p.xz); if (uOmbraOn < 0.5) return nu; float d0, d1, d2, s = 1.0, r = 1.0;
  float a = _anello(0, p, n, d0); s = 0.0; r = 1.0; s += a * d0; r -= d0; if (r > 0.001) { a = _anello(1, p, n, d1); s += a * d1 * r; r *= 1.0 - d1; } if (r > 0.001) { a = _anello(2, p, n, d2); s += a * d2 * r; r *= 1.0 - d2; } return (s + r) * nu;
}
// una lettura sola: per l'erba e le foglie, che la chiedono dai vertici
float ombraVeloce(vec3 p) { float nu = nuvole(p.xz); if (uOmbraOn < 0.5) return nu; for (int k = 0; k < 3; k++) { vec4 q = uOmbraMat[k] * vec4(p, 1.0); if (max(abs(q.x), abs(q.y)) < 0.95 && abs(q.z) < 0.999) { vec2 u = (q.xy * 0.5 + 0.5) * 0.5 + vec2(k == 1 ? 0.5 : 0.0, k == 2 ? 0.5 : 0.0); return textureLod(uOmbraTex, vec3(u, q.z * 0.5 + 0.5 - 0.0012), 0.0) * nu; } } return nu; }
`;
export const VERT_TESTA = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
${COMUNI}
vec3 folata(vec3 p) { float t = uTempo * (0.9 + uVento.z); float a = rum(p.xz * 0.011 - vec2(t * 0.045, t * 0.02)).g, b = rum(p.xz * 0.05 + vec2(-t * 0.11, t * 0.03)).r; float f = smoothstep(0.25, 0.85, a) * 1.25 + (b - 0.5) * 0.5; vec3 o = vec3(0.92, 0.0, 0.38) * f * uVento.y * 2.0; if (uUrto.w > 0.0) { vec2 q = p.xz - uUrto.xy; float l = length(q), e = (l - uUrto.z) / 4.5; q *= uUrto.w * exp(-e * e) / (l + 0.5); o.xz += q; } return o; }
`;
export const LUCE = `${OMBRE}
uniform vec3 uSole, uLuce, uCielo, uSuolo, uOmbraCol, uNebbiaCol, uNebbiaCol2, uFoschiaCol; uniform vec4 uNebbiaD, uFoschia, uAlone; uniform float uFoschiaY; uniform float uBagnato;
uniform vec4 uLampade[6]; uniform vec3 uLampadeCol[6]; uniform sampler2D uLumi; uniform vec4 uGioc; uniform float uGiocT; uniform vec4 uGiocB;
float lumi(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float bayer(vec2 q) { ivec2 i = ivec2(q) & 3; int k = i.x + i.y * 4; const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); return (B[k] + 0.5) / 16.0; }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// il cielo in una direzione: serve al cielo stesso, alla nebbia e ai riflessi
vec3 cieloBase(vec3 v) { float y = max(v.y, 0.0), k = 1.0 - pow(1.0 - y, 2.6); vec3 c = mix(uNebbiaCol, uNebbiaCol2, k); c += vec3(0.075, 0.15, 0.085) * clamp((uNebbiaCol.r - uNebbiaCol.b) * 1.1, 0.0, 1.0) * k * (1.0 - k) * 4.0 * uNebbiaCol.r; float m = max(dot(v, uSole), 0.0); c += uAlone.rgb * uAlone.w * (pow(m, 5.0) * 0.30 * (1.0 - y * 0.6) + pow(m, 42.0) * 0.55); return c; }
vec3 ambiente(vec3 n) { return mix(uSuolo, uCielo, smoothstep(-0.75, 0.85, n.y)); }
// falo', lanterne e bagliori delle mosse; di notte si aggiunge la mappa dei lumi (funghi, lanterne dell'albero: vedi mondo/lumi.js)
vec3 lampade(vec3 p, vec3 n) { vec3 t = vec3(0.0); for (int i = 0; i < 6; i++) { float r = uLampade[i].w; if (r <= 0.0) continue; vec3 d = uLampade[i].xyz - p; float l = length(d); if (l >= r) continue; float a = 1.0 - l / r; a *= a; t += uLampadeCol[i] * a * smoothstep(-0.35, 0.75, dot(n, d / max(l, 0.01))); } t *= 0.45 + 0.75 * uNotte; if (uNotte > 0.03) { vec4 q = textureLod(uLumi, (p.xz + 200.5) / 401.0, 0.0); t += q.rgb * q.rgb * 4.0 * exp(-abs(p.y + 6.0 - q.a * 48.0) * 0.27) * (0.72 + 0.28 * n.y) * smoothstep(0.03, 0.7, uNotte); } return t; }
// luce generica: n normale, l ombra (0..1), ao quanto e' coperto
vec3 illumina(vec3 c, float l, vec3 p, vec3 n) { return c * (ambiente(n) + uLuce * l * max(dot(n, uSole), 0.0) + lampade(p, n)); }
vec3 illuminaAO(vec3 c, float l, vec3 p, vec3 n, float ao) { return c * (ambiente(n) * ao + uLuce * l * smoothstep(-0.12, 1.0, dot(n, uSole)) * mix(1.0, ao, 0.35) + lampade(p, n) * ao); }
vec3 nebbia(vec3 c, vec3 p) {
  vec3 e = p - uOcchio; float d = length(e); vec3 v = e / max(d, 0.001); float h = uNebbiaD.y, y = v.y * h * d, k = uNebbiaD.x * exp(-max(uOcchio.y, 0.0) * h) * d * (abs(y) > 0.001 ? (1.0 - exp(-y)) / y : 1.0); k = min((1.0 - exp(-k)) * smoothstep(0.0, 30.0, d + 6.0), uNebbiaD.w);
  c = mix(c, cieloBase(normalize(vec3(v.x, max(v.y, 0.0) * 0.6 + 0.02, v.z))), k);
  if (uNebbiaD.z > 0.0) { float b = uNebbiaD.z * exp(-max(uOcchio.y - 9.0, 0.0) * 0.07) * smoothstep(3.0, 26.0, d) * exp(-max(p.y - 2.5, 0.0) * 0.32) * (0.55 + 0.9 * texture(uRumore, p.xz * 0.012 + uTempo * vec2(0.0022, 0.001)).g); c = mix(c, mix(uCielo * 1.5, uNebbiaCol, 0.55) + uLuce * 0.10, clamp(b, 0.0, 0.8)); }
  // la foschia del Guardiano: un velo che cresce con la distanza e resta basso, e due strati di lingue che scorrono sul pavimento, visti in prospettiva
  if (uFoschia.w > 0.0) { float f = clamp((1.0 - length(p.xz - uFoschia.xy) / uFoschia.z) * 2.2, 0.0, 1.0) * uFoschia.w; if (f > 0.0) { float velo = clamp(d / 46.0, 0.0, 0.50) * exp(-max(p.y - uFoschiaY - 1.0, 0.0) * 0.085), m = 0.0, lu = 0.45;
    for (int i = 0; i < 2; i++) { float y = uFoschiaY + 0.30 + float(i) * 0.75, t = (y - uOcchio.y) / (abs(v.y) < 1e-4 ? 1e-4 : v.y); if (t <= 0.0 || t >= d) continue; vec2 q = uOcchio.xz + v.xz * t, s = float(i) * vec2(17.3, 5.1); float r = texture(uRumore, q * 0.030 + s + uTempo * vec2(0.011, -0.006)).g * 0.62 + texture(uRumore, q * 0.105 - s - uTempo * vec2(0.016, 0.012)).r * 0.38, k = smoothstep(0.43, 0.64, r) * smoothstep(1.5, 9.0, t) * smoothstep(0.0, 1.3, d - t) * 0.80; lu = mix(lu, r, k); m += k * (1.0 - m); }
    f *= 1.0 - (1.0 - velo) * (1.0 - m); c = mix(c, uFoschiaCol * (0.45 + 2.6 * lu * lu + 0.45 * m) * mix(1.0, 0.72, uNotte), clamp(f, 0.0, 0.94)); } }
  return c;
}
`;
export const FRAG_TESTA = `precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D; precision highp sampler2DShadow;
layout(location=0) out vec4 oCol;
uniform mat4 viewMatrix, projectionMatrix;
${COMUNI}${LUCE}
// vero se il punto sta fra la camera e chi conta: li' le cose si aprono per lasciar vedere
bool cono(vec3 p, vec4 g, float r, float tm) { vec3 a = uOcchio, e = g.xyz - a; float t = max(dot(p - a, e) / dot(e, e), 0.0); if (t > tm) return false; float d = length(p - a - e * t); return d < r * g.w * (0.45 + 0.55 * min(1.0, t * 1.6)) * (0.7 + 0.6 * ign(gl_FragCoord.xy)); }
bool davanti(vec3 p, float r, float tm) { if (uGioc.w < 0.5) return false; return cono(p, uGioc, r, tm) || (uGiocB.w > 0.1 && cono(p, uGiocB, r, 1.0 + 0.9 / max(1.0, distance(uGiocB.xyz, uOcchio)))); }
void scrivi(vec3 c) { oCol = vec4(c, 1.0); }
`;
export function materiale({ vert, frag, uniforms = {}, defines = {}, lato = THREE.FrontSide, nome = '', ...o }) {
  return new THREE.RawShaderMaterial({ name: nome, glslVersion: THREE.GLSL3, vertexShader: VERT_TESTA + vert, fragmentShader: FRAG_TESTA + frag, uniforms: { ...U, ...uniforms }, defines, side: lato, ...o });
}
// trasparenti (acqua, scintille, bagliori): si disegnano dopo, leggendo la profondita' di quello che c'e' gia'
export const TRASPARENTE = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const FRAG_PROF = `uniform sampler2D uProf, uSotto; uniform vec4 uZ;
float dist(float d) { return uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)); }
float profSotto() { return dist(texelFetch(uProf, ivec2(gl_FragCoord.xy), 0).r); }
float profMia() { return dist(gl_FragCoord.z); }
`;
export const b64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
export const BASE = new URL('../../', import.meta.url);
export async function leggiJson(f) { const r = await fetch(new URL(f, BASE)); if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); }
const caricatore = new THREE.TextureLoader(), caricatoreMezzo = (l) => ({ load: (f, ok, x, no) => caricatore.load(f, (t) => { const c = document.createElement('canvas'); c.width = c.height = l; c.getContext('2d').drawImage(t.image, 0, 0, l, l); t.image = c; ok(t); }, x, no) });   // sui telefoni leggeri i fogli si caricano a meta'
// i fogli si aprono fuori dal filo principale (niente scatti quando compare una creatura nuova) e vanno alla scheda video uno per fotogramma
const UA = navigator.userAgent, MELA = /AppleWebKit/.test(UA) && !/Chrom|Android|Edg/.test(UA) ? +(UA.match(/Version\/(\d+)/) || UA.match(/OS (\d+)[_ ]/) || [0, 0])[1] : 99, VOLPE = +(UA.match(/Firefox\/(\d+)/) || [0, 99])[1], SVELTO = typeof createImageBitmap === 'function' && MELA >= 17 && VOLPE >= 98;   // le versioni vecchie sbagliano la trasparenza
export const FOGLI = { coda: [], vivi: [], async rimetti(su) { const L = [...this.vivi]; let i = 0; const uno = async () => { while (i < L.length) { const t = L[i++]; t.image = await apri(t.userData.blob, t.userData.lato); t.needsUpdate = true; su?.(t); } }; await Promise.all([uno(), uno(), uno(), uno()]); } };   // rimetti: la scheda video ha perso tutto (telefono in tasca) e si ricomincia dai file gia' scesi
const apri = (blob, lato) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(lato ? { resizeWidth: lato, resizeHeight: lato, resizeQuality: 'high' } : {}) });
const svelto = async (f, lato) => { const r = await fetch(new URL(f, BASE)); if (!r.ok) throw new Error(f + ': ' + r.status); const blob = await r.blob(), t = new THREE.Texture(await apri(blob, lato)); t.userData = { blob, lato }; t.onUpdate = () => t.image.close?.(); FOGLI.vivi.push(t); return t; };
const lento = (f, lato) => new Promise((ok, no) => (lato ? caricatoreMezzo(lato) : caricatore).load(new URL(f, BASE).href, ok, undefined, () => no(new Error(f))));
export async function leggiTex(f, o = {}) { const t = SVELTO && !o.flipY ? await svelto(f, o.mezza) : await lento(f, o.mezza); t.flipY = o.flipY ?? false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = o.ripeti ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = o.mip ?? true; t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = o.aniso || 4; t.needsUpdate = true; FOGLI.coda.push(t); return t; }
