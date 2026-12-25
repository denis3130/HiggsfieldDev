// Motore grafico in alta definizione: ombre morbide su tre anelli, scena in HDR, poi acqua e scintille che leggono
// la profondita', riflessi, bagliore, raggi di sole, sfocatura da cinema e colori finali.
// Lo "stile DS" (pixel grossi) resta come opzione.
import * as THREE from '../../vendor/three.module.min.js';
import { U, FOGLI } from './comune.js';

const VS = 'precision highp float; in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const passaggio = (frag, uniforms = {}, defines = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; layout(location=0) out vec4 o;\n' + frag, uniforms, defines, depthTest: false, depthWrite: false });
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

const COPIA = 'uniform sampler2D t; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); }';
// primo passo del bagliore: si tiene solo cio' che splende, pesando i puntini troppo forti
const CHIARO = `uniform sampler2D t; uniform vec2 px; uniform float uSoglia; vec3 p(vec2 d) { vec3 c = min(texture(t, vUv + d * px).rgb, vec3(24.0)); float m = max(c.r, max(c.g, c.b)), k = max(m - uSoglia, 0.0); k = k * k / (k + 0.6); return c * (k / max(m, 0.001)); }
void main() { vec3 s = vec3(0.0); float w = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 c = p(vec2(i, j) * 1.4); float q = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); s += c * q; w += q; } o = vec4(s / w, 1.0); }`;
const GIU = `uniform sampler2D t; uniform vec2 px; void main() { vec3 a = texture(t, vUv).rgb * 4.0; a += texture(t, vUv + px * vec2(1.0, 1.0)).rgb + texture(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture(t, vUv + px * vec2(1.0, -1.0)).rgb + texture(t, vUv - px).rgb; o = vec4(a / 8.0, 1.0); }`;
const SU = `uniform sampler2D t, tSopra; uniform vec2 px; uniform float uMix; void main() { vec3 a = (texture(t, vUv + px * vec2(1.0, 1.0)).rgb + texture(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture(t, vUv + px * vec2(1.0, -1.0)).rgb + texture(t, vUv - px).rgb) * 2.0 + texture(t, vUv + px * vec2(2.0, 0.0)).rgb + texture(t, vUv - px * vec2(2.0, 0.0)).rgb + texture(t, vUv + px * vec2(0.0, 2.0)).rgb + texture(t, vUv - px * vec2(0.0, 2.0)).rgb; o = vec4(texture(tSopra, vUv).rgb + a / 12.0 * uMix, 1.0); }`;
// raggi di sole: quanto cielo si vede andando verso il sole
const RAGGI = `uniform sampler2D uProf; uniform vec4 uAstroS; float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() { vec2 d = (uAstroS.xy - vUv); float l = length(d * vec2(uAstroS.w, 1.0)); d *= min(1.0, 0.55 / max(l, 0.001)); float s = 0.0, k = 1.0, w = 0.0; vec2 q = vUv + d * ign(gl_FragCoord.xy) / 20.0; for (int i = 0; i < 20; i++) { float c = step(0.99999, textureLod(uProf, q, 0.0).r); s += c * k; w += k; k *= 0.955; q += d / 20.0; } float a = exp(-l * 2.3); o = vec4(vec3(s / w * a * uAstroS.z), 1.0); }`;
// quanto un angolo e' chiuso: ombra morbida dove le cose si toccano
const ANGOLI = `uniform sampler2D uProf; uniform vec4 uZ; uniform vec4 uInv; uniform vec2 px; float dist(float d) { return uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)); } float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 pos(vec2 u) { float z = dist(textureLod(uProf, u, 0.0).r); return vec3((u * 2.0 - 1.0) * uInv.xy * z, -z); }
void main() { vec3 p = pos(vUv); if (-p.z > 90.0) { o = vec4(1.0); return; } vec3 n = normalize(cross(dFdx(p), dFdy(p))); float r = clamp(0.55 / -p.z * uInv.w, 2.5 * px.y, 0.10), a0 = ign(gl_FragCoord.xy) * 6.2832, s = 0.0; for (int i = 0; i < 10; i++) { float f = (float(i) + 0.6) / 10.0, a = a0 + float(i) * 2.39996; vec2 u = vUv + vec2(cos(a) * uInv.z, sin(a)) * r * f; vec3 e = pos(u) - p; float l = length(e); s += max(dot(n, e) - 0.012 * -p.z * 0.12 - 0.02, 0.0) / (l * l + 0.03) * smoothstep(1.3, 0.35, l) * l * 2.0; } o = vec4(clamp(1.0 - s * 0.16, 0.0, 1.0)); }`;
const LISCIA = `uniform sampler2D t, uProf; uniform vec2 px; uniform vec4 uZ; float dist(float d) { return uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)); }
void main() { float z = dist(textureLod(uProf, vUv, 0.0).r), s = 0.0, w = 0.0; for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) { vec2 u = vUv + (vec2(i, j) + 0.5) * px; float q = 1.0 / (0.02 + abs(dist(textureLod(uProf, u, 0.0).r) - z) / z * 6.0); s += texture(t, u).r * q; w += q; } o = vec4(s / w); }`;
// sfocatura: dietro (e davanti) a chi conta, come un obiettivo vero
const SFOCA = `uniform sampler2D t, uProf; uniform vec2 px; uniform vec4 uZ, uFuoco; uniform float uAsp; float dist(float d) { return uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)); }
float coc(float z) { return clamp((abs(z - uFuoco.x) - uFuoco.y) / (z > uFuoco.x ? uFuoco.x * 1.6 + 2.0 : uFuoco.x * 0.6), 0.0, 1.0) * uFuoco.z; }
void main() { float z0 = dist(texture(uProf, vUv).r), c0 = coc(z0); vec3 s = texture(t, vUv).rgb; float w = 1.0; for (int i = 1; i < 34; i++) { float f = sqrt(float(i) / 34.0), a = float(i) * 2.39996; vec2 u = vUv + vec2(cos(a) / uAsp, sin(a)) * f * 0.016 * uFuoco.z; float z = dist(texture(uProf, u).r), c = coc(z); if (z > z0) c = min(c, c0 * 1.6); float q = smoothstep(f - 0.25, f + 0.05, c); vec3 v = min(texture(t, u).rgb, vec3(9.0)); q *= 1.0 + dot(v, vec3(0.12)); s += v * q; w += q; } o = vec4(s / w, c0); }`;
const FINE = `uniform sampler2D tColore, tBagliore, tRaggi, tAngoli, tSfoca, uProf; uniform vec4 uFuoco, uZ; uniform vec3 uLampoCol, uTintaOmbre, uTintaLuci, uRaggiCol; uniform float uBagliore, uEsp, uContrasto, uSat, uSaturo, uLampo, uBuio, uFoschiaV, uTempo, uRaggi, uAngoli, uDS, uNotte; uniform vec2 uDim;
vec3 neutro(vec3 c) { float x = min(c.r, min(c.g, c.b)), f = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= f; float p = max(c.r, max(c.g, c.b)); const float s = 0.62; if (p < s) return c; const float d = 1.0 - s; float n = 1.0 - d * d / (p + d - s); c *= n / p; return mix(vec3(n), c, 1.0 / (0.35 * (p - n) + 1.0)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = texture(tColore, vUv).rgb; if (uFuoco.w > 0.01) { vec4 b = texture(tSfoca, vUv); c = mix(c, b.rgb, smoothstep(0.02, 0.22, b.a) * uFuoco.w); } if (uAngoli > 0.0) { float a = mix(1.0, texture(tAngoli, vUv).r, uAngoli); c *= mix(vec3(a), vec3(1.0), clamp(c * 0.35, 0.0, 0.5)); }
  c += uRaggiCol * texture(tRaggi, vUv).r * uRaggi; c = mix(c, texture(tBagliore, vUv).rgb, 0.0) + texture(tBagliore, vUv).rgb * uBagliore; c *= uEsp * 0.50;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(uTintaOmbre, uTintaLuci, smoothstep(0.02, 0.55, l)); c = pow(max(c, 0.0) / 0.2, vec3(uContrasto)) * 0.2; l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSat * uSaturo), 0.0); c = neutro(c);
  vec2 q = vUv - 0.5; float v = dot(q, q); c *= 1.0 - v * 0.42; if (uFoschiaV > 0.0) { float f = smoothstep(0.10, 0.52, v + 0.06 * sin(vUv.x * 9.0 + uTempo) * sin(vUv.y * 7.0 - uTempo * 0.7)); c = mix(c, vec3(0.045, 0.02, 0.085), f * uFoschiaV * 0.9); }
  c = mix(c, uLampoCol * uLampoCol, clamp(uLampo, 0.0, 1.0)); c *= 1.0 - uBuio; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  if (uDS > 0.5) { ivec2 i = ivec2(gl_FragCoord.xy) & 3; const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); c = floor(c * 22.0 + (B[i.x + i.y * 4] + 0.5) / 16.0) / 22.0; } else c += (ign(gl_FragCoord.xy + fract(uTempo) * 61.0) - 0.5) / 255.0; o = vec4(c, 1.0); }`;
const FXAA = `uniform sampler2D t; uniform vec2 px; float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() { vec3 m = texture(t, vUv).rgb; float a = L(texture(t, vUv - px * 0.5).rgb), b = L(texture(t, vUv + px * vec2(0.5, -0.5)).rgb), c = L(texture(t, vUv + px * vec2(-0.5, 0.5)).rgb), d = L(texture(t, vUv + px * 0.5).rgb), e = L(m), mn = min(e, min(min(a, b), min(c, d))), mx = max(e, max(max(a, b), max(c, d))); if (mx - mn < max(0.035, mx * 0.12)) { o = vec4(m, 1.0); return; } vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float r = max((a + b + c + d) * 0.03125, 0.0078), k = 1.0 / (min(abs(g.x), abs(g.y)) + r); g = clamp(g * k, -8.0, 8.0) * px; vec3 x = 0.5 * (texture(t, vUv + g * (1.0 / 3.0 - 0.5)).rgb + texture(t, vUv + g * (2.0 / 3.0 - 0.5)).rgb), y = x * 0.5 + 0.25 * (texture(t, vUv - g * 0.5).rgb + texture(t, vUv + g * 0.5).rgb); float ly = L(y); o = vec4(ly < mn || ly > mx ? x : y, 1.0); }`;

export const LIVELLI = [
  { nome: 'bassa', righe: 620, dpr: 1.2, ms: 0, ombra: 2048, anelli: 2, bagliore: 4, raggi: 0, angoli: 0, sfoca: 0, specchio: 0 },
  { nome: 'media', righe: 820, dpr: 1.6, ms: 2, ombra: 3072, anelli: 3, bagliore: 5, raggi: 0, angoli: 0, sfoca: 1, specchio: 0.33 },
  { nome: 'alta', righe: 1080, dpr: 2, ms: 4, ombra: 4096, anelli: 3, bagliore: 5, raggi: 1, angoli: 1, sfoca: 1, specchio: 0.5 },
  { nome: 'ultra', righe: 1600, dpr: 3, ms: 4, ombra: 4096, anelli: 3, bagliore: 6, raggi: 1, angoli: 1, sfoca: 1, specchio: 0.75 },
];
if (!matchMedia('(pointer: coarse)').matches) Object.assign(LIVELLI[1], { righe: 1080, dpr: 2 });   // su un PC "media" resta nitida
const V = () => new THREE.Vector3();
export class Motore {
  constructor(canvas) {
    const r = this._accendi(canvas);
    const g = r.getContext(); this.hdr = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); this.tipo = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType; g.getExtension('OES_texture_float_linear');
    this.scenaQ = new THREE.Scene(); this.camQ = new THREE.Camera(); this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.scenaQ.add(this.quad); this.scala = 1; this.ds = false; this.raggi = [8.5, 27, 105]; this.n = 0; this.oscura = false; this.q = LIVELLI[2]; this.scenaT = new THREE.Scene(); this.scenaT.matrixWorldAutoUpdate = true; this.specchi = [];
    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), px = () => new THREE.Vector2(); const vuota = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vuota.needsUpdate = true; this.vuota = vuota; const bianca = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); bianca.needsUpdate = true; this.bianca = bianca;
    this.p = {
      copia: passaggio(COPIA, u({ t: null })), chiaro: passaggio(CHIARO, u({ t: null, px: px(), uSoglia: 1.7 })), giu: passaggio(GIU, u({ t: null, px: px() })), su: passaggio(SU, u({ t: null, tSopra: null, px: px(), uMix: 0.85 })),
      raggi: passaggio(RAGGI, { uProf: U.uProf, uAstroS: { value: new THREE.Vector4() } }), angoli: passaggio(ANGOLI, { uProf: U.uProf, uZ: U.uZ, ...u({ uInv: new THREE.Vector4(), px: px() }) }), liscia: passaggio(LISCIA, { uProf: U.uProf, uZ: U.uZ, ...u({ t: null, px: px() }) }),
      sfoca: passaggio(SFOCA, { uProf: U.uProf, uZ: U.uZ, ...u({ t: null, px: px(), uFuoco: new THREE.Vector4(6, 1.2, 0, 0), uAsp: 1.7 }) }), fxaa: passaggio(FXAA, u({ t: null, px: px() })),
      fine: passaggio(FINE, { uProf: U.uProf, uZ: U.uZ, uTempo: U.uTempo, uNotte: U.uNotte, ...u({ tColore: null, tBagliore: vuota, tRaggi: vuota, tAngoli: bianca, tSfoca: null, uFuoco: null, uLampoCol: new THREE.Vector3(1, 1, 1), uTintaOmbre: new THREE.Vector3(0.94, 0.99, 1.08), uTintaLuci: new THREE.Vector3(1.03, 1.0, 0.96), uRaggiCol: new THREE.Vector3(1, 0.85, 0.6), uBagliore: 0.20, uEsp: 1, uContrasto: 1.05, uSat: 1.04, uSaturo: 1, uLampo: 0, uBuio: 0, uFoschiaV: 0, uRaggi: 0, uAngoli: 0, uDS: 0, uDim: px() }) }),
    }; this.p.fine.uniforms.uFuoco = this.p.sfoca.uniforms.uFuoco; this.post = this.p.fine;
    this.camO = [0, 1, 2].map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300); c.layers.set(1); c.matrixAutoUpdate = true; return c; }); this._a = V(); this._b = V(); this._c = V(); this._m = new THREE.Matrix4();
    { const d = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; this.rt0 = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, depthTexture: d, type: THREE.UnsignedByteType }); r.setRenderTarget(this.rt0); r.clear(true, true, false); }   // un'ombra vuota da leggere mentre si disegna quella vera
  }
  // prepara tutti i programmi della scheda grafica prima del primo disegno, senza bloccare la pagina (su Windows il primo giro puo' durare qualche secondo)
  async scalda(scena, cam) {
    while (FOGLI.coda.length) { this.r.initTexture(FOGLI.coda.shift()); await new Promise((x) => setTimeout(x, 0)); }
    const r = this.r, q = new THREE.Scene(); for (const m of Object.values(this.p)) { const k = new THREE.Mesh(tri, m); k.frustumCulled = false; q.add(k); }
    const l = [[q, this.camQ], [scena, cam], [this.scenaT, cam]]; try { if (!r.getContext().getExtension('KHR_parallel_shader_compile')) for (const [s, c] of l) r.compile(s, c); else await Promise.race([Promise.all(l.map(([s, c]) => r.compileAsync(s, c))), new Promise((x) => setTimeout(x, 90000))]); } catch (e) { console.warn('scalda', e); }
  }
  // accende la scheda video su una tela; se si ferma lo dice a sistema/luce.js, che la riaccende
  _accendi(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'default' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.setClearColor(0x000000, 1);
    this.r = r; this.canvas = canvas; this.perso = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.canvas === canvas) { this.perso = true; this.suPersa?.(); } }); canvas.addEventListener('webglcontextrestored', () => { if (this.canvas !== canvas) return; if (this.suTornata) this.suTornata(); else this.rimetti().then(() => { this.perso = false; }); }); return r;
  }
  spento() { return this.perso || this.r.getContext().isContextLost(); }
  // su una tela nuova: forme, colori ed effetti sono ancora nella memoria del gioco e risalgono da soli
  riaccendi(canvas) { const v = this.r; this._accendi(canvas); this.togli(); for (const b of this.rtU || []) b.dispose(); this.rtU = null; try { v.dispose(); } catch { /* era gia' spenta */ } }
  async rimetti() { await FOGLI.rimetti((t) => this.r.initTexture(t)); this.primaOmbra = true; }
  livello(q) { this.q = LIVELLI[q] || LIVELLI[2]; this.oscura = false; this.togli(); }
  togli() { for (const k of ['rtO', 'rtA', 'rtB', 'rtL', 'rtR', 'rtN', 'rtN2', 'rtS', 'rtF']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } for (const b of this.rtG || []) b.dispose(); this.rtG = null; }
  misura(w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1) {
    const Q = this.q; let k; if (this.ds) k = 270 / Math.min(h, w * 1.05); else { k = Math.min(dpr, Q.dpr); const corto = Math.min(w, h) * k; if (corto > Q.righe) k *= Q.righe / corto; k *= this.scala; } this.w = Math.max(8, Math.round(w * k)); this.h = Math.max(8, Math.round(h * k)); this.k = k; this.cssPx = w / this.w; this.r.setPixelRatio(1); this.r.setSize(this.w, this.h, false); const s = this.canvas.style; s.width = w + 'px'; s.height = h + 'px'; s.imageRendering = this.ds ? 'pixelated' : 'auto'; this.togli(); this._crea();
  }
  _rt(w, h, o = {}) { const t = new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: this.tipo, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o }); return t; }
  _crea() {
    const { w, h, q: Q } = this, prof = () => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    this.rtA = this._rt(w, h, { depthBuffer: true, depthTexture: prof(), samples: this.ds ? 0 : Q.ms }); this.rtB = this._rt(w, h); this.rtG = []; for (let i = 0, a = w / 2, b = h / 2; i < Q.bagliore; i++, a /= 2, b /= 2) this.rtG.push(this._rt(a, b)); if (Q.raggi) this.rtR = this._rt(w / 4, h / 4); if (Q.angoli) { this.rtN = this._rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.rtN2 = this._rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); } if (Q.sfoca) this.rtS = this._rt(w / 2, h / 2); if (!Q.ms && !this.ds) this.rtF = this._rt(w, h, { type: THREE.UnsignedByteType });
    if (!this.rtO || this.rtO.width !== Q.ombra) { this.rtO?.dispose(); const d = new THREE.DepthTexture(Q.ombra, Q.ombra, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rtO = new THREE.WebGLRenderTarget(Q.ombra, Q.ombra, { depthBuffer: true, depthTexture: d, type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.primaOmbra = true; } U.uOmbraTex.value = this.rtO.depthTexture; U.uOmbraPx.value = 1 / Q.ombra; U.uProf.value = this.rtA.depthTexture;
  }
  _passa(mat, dest) { this.quad.material = mat; this.r.setRenderTarget(dest || null); this.r.render(this.scenaQ, this.camQ); }
  // un anello d'ombra: la camera del sole si muove a scatti di un punto, cosi' le ombre non tremano
  _ombra(k, centro) {
    const R = this.raggi[k], c = this.camO[k], lato = this.q.ombra / 2, px = (2 * R) / lato, s = U.uSole.value, su = this._a.set(0, 1, 0), dx = this._b.crossVectors(su, s).normalize(), al = this._c.crossVectors(s, dx).normalize(), a = Math.round(centro.dot(dx) / px) * px, b = Math.round(centro.dot(al) / px) * px, z = centro.dot(s), prof = k === 2 ? 260 : 130; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = prof * 2; c.position.set(0, 0, 0).addScaledVector(dx, a).addScaledVector(al, b).addScaledVector(s, z + prof); c.up.copy(al); this._m.lookAt(s, this._o0 ||= V(), al); c.quaternion.setFromRotationMatrix(this._m); c.updateMatrixWorld(true); c.updateProjectionMatrix(); U.uOmbraMat.value[k].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uOmbraP.value.setComponent(k, px);
  }
  ombre(scena, centro, tutte) {
    const r = this.r, L = this.q.ombra / 2; U.uPassata.value = 1; U.uOmbraTex.value = this.rt0.depthTexture; r.setRenderTarget(this.rtO); this.rtO.scissorTest = true; const vecchia = scena.matrixWorldAutoUpdate;
    for (let k = 0; k < 3; k++) { if (!tutte && ((k === 1 && this.n % 2) || (k === 2 && this.n % 4 !== 2))) continue; if (k === 2 && this.q.anelli < 3 && !tutte && this.n % 12) continue; this._ombra(k, centro); const x = k === 1 ? L : 0, y = k === 2 ? L : 0; this.rtO.viewport.set(x, y, L, L); this.rtO.scissor.set(x, y, L, L); r.setRenderTarget(this.rtO); r.clear(true, true, false); this.anello = k; this.perOmbra?.(k, this.camO[k], centro, this.raggi[k]); r.render(scena, this.camO[k]); scena.matrixWorldAutoUpdate = false; } scena.matrixWorldAutoUpdate = vecchia; U.uPassata.value = 0; U.uOmbraTex.value = this.rtO.depthTexture;
  }
  disegna(scena, cam, { ombre = true, centro } = {}) {
    if (this.perso) return; const r = this.r, Q = this.q, F = this.p.fine.uniforms; if (FOGLI.coda.length) r.initTexture(FOGLI.coda.shift()); r.info.reset(); this.n++; cam.updateMatrixWorld(); U.uOcchio.value.setFromMatrixPosition(cam.matrixWorld); U.uZ.value.set(cam.near, cam.far, this.w, this.h); U.uPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (ombre || this.primaOmbra) { this.ombre(scena, centro, this.primaOmbra || this.taglio); this.primaOmbra = this.taglio = false; } for (const s of this.specchi) s(this, scena, cam);
    r.setRenderTarget(this.rtA); r.clear(true, true, false); r.render(scena, cam);
    // sopra la scena finita: acqua, scintille, bagliori
    U.uSotto.value = this.rtA.texture; this.p.copia.uniforms.t.value = this.rtA.texture; this._passa(this.p.copia, this.rtB); if (this.scenaT.children.length) { r.setRenderTarget(this.rtB); r.render(this.scenaT, cam); } let fin = this.rtB.texture;
    if (Q.angoli && this.rtN && !this.ds) { const a = this.p.angoli.uniforms, t = Math.tan(cam.fov * Math.PI / 360); a.uInv.value.set(t * cam.aspect, t, 1 / cam.aspect, 0.5 / t); a.px.value.set(1 / this.rtN.width, 1 / this.rtN.height); this._passa(this.p.angoli, this.rtN); const l = this.p.liscia.uniforms; l.t.value = this.rtN.texture; l.px.value.copy(a.px.value); this._passa(this.p.liscia, this.rtN2); F.tAngoli.value = this.rtN2.texture; F.uAngoli.value = 0.85; } else F.uAngoli.value = 0;
    const s = this._a.copy(U.uSole.value).multiplyScalar(500).add(U.uOcchio.value).project(cam), av = this._b.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(U.uSole.value); if (this.rtR && av > 0.02 && Math.abs(s.x) < 2.2 && Math.abs(s.y) < 2.2) { this.p.raggi.uniforms.uAstroS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(av, 0.02, 0.45), cam.aspect); this._passa(this.p.raggi, this.rtR); F.tRaggi.value = this.rtR.texture; } else F.tRaggi.value = this.vuota;
    const fu = this.p.sfoca.uniforms; if (this.rtS && fu.uFuoco.value.w > 0.01 && fu.uFuoco.value.z > 0.01) { fu.t.value = fin; fu.px.value.set(1 / this.w, 1 / this.h); fu.uAsp.value = this.w / this.h; this._passa(this.p.sfoca, this.rtS); F.tSfoca.value = this.rtS.texture; } else if (!this.rtS) fu.uFuoco.value.w = 0;
    const G = this.rtG; let t = fin, tw = this.w, th = this.h; for (let i = 0; i < G.length; i++) { const m = i ? this.p.giu : this.p.chiaro; m.uniforms.t.value = t; m.uniforms.px.value.set(1 / tw, 1 / th); this._passa(m, G[i]); t = G[i].texture; tw = G[i].width; th = G[i].height; } this._sali(G); F.tBagliore.value = G[0].texture;
    F.tColore.value = fin; F.uDS.value = this.ds ? 1 : 0; F.uDim.value.set(this.w, this.h); this._passa(this.p.fine, this.rtF); if (this.rtF) { const x = this.p.fxaa.uniforms; x.t.value = this.rtF.texture; x.px.value.set(1 / this.w, 1 / this.h); this._passa(this.p.fxaa, null); }
  }
  _sali(G) { if (!this.rtU || this.rtU.length !== G.length || this.rtU[0]?.width !== G[0].width || this.rtU[0]?.height !== G[0].height) { for (const b of this.rtU || []) b.dispose(); this.rtU = G.map((b) => this._rt(b.width, b.height)); } const u = this.p.su.uniforms; let t = G[G.length - 1]; for (let i = G.length - 2; i >= 0; i--) { u.t.value = t.texture; u.tSopra.value = G[i].texture; u.px.value.set(1 / t.width, 1 / t.height); this._passa(this.p.su, this.rtU[i]); t = this.rtU[i]; } this.p.fine.uniforms.tBagliore.value = t.texture; const k = G[0]; G[0] = this.rtU[0]; this.rtU[0] = k; }
}
