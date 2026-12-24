// Il motore a pixel: disegna il mondo in piccolo (circa 270 punti di altezza), poi aggiunge i contorni scuri
// da sprite e i pochi colori del Nintendo DS. L'ingrandimento lo fa il browser, a quadretti netti.
import * as THREE from '../../vendor/three.module.min.js';
import { U } from './comune.js';

const POST_V = `precision highp float; in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_F = `precision highp float; precision highp int; uniform sampler2D tCol, tInfo, tProf; uniform vec2 uPx; uniform vec2 uZ; uniform float uLampo, uSaturo, uBuio, uFoschiaV, uTempo; uniform vec3 uLampoCol; in vec2 vUv; out vec4 o;
float lin(float d) { return uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)); }
float bayer(ivec2 q) { ivec2 i = q & 3; int k = i.x + i.y * 4; const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.); return (B[k] + 0.5) / 16.0 - 0.5; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(tCol, 0) - 1; vec3 c = texelFetch(tCol, p, 0).rgb; vec4 f = texelFetch(tInfo, p, 0); float d = lin(texelFetch(tProf, p, 0).r);
  if (f.a > 0.01) {
    float fuori = 0.0, dentro = 0.0, spigolo = 0.0; float nz = sqrt(max(0.05, 1.0 - dot(f.xy * 2.0 - 1.0, f.xy * 2.0 - 1.0)));
    for (int i = 0; i < 4; i++) {
      ivec2 q = clamp(p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), m); vec4 g = texelFetch(tInfo, q, 0); float e = lin(texelFetch(tProf, q, 0).r);
      if (abs(g.b - f.b) > 0.002) { if (e > d - 0.02) fuori = 1.0; } else if (e - d > (f.a < 0.6 ? 1.3 : 0.075) + d * 0.011 / nz) dentro = 1.0; else if (f.a > 0.6 && f.a < 0.8) { float k = dot(normalize(vec3(f.xy * 2.0 - 1.0, 0.4)), normalize(vec3(g.xy * 2.0 - 1.0, 0.4))); if (k < 0.8 && (i == 3 || i == 0)) spigolo = 1.0; }
    }
    float svan = 1.0 - smoothstep(26.0, 70.0, d); float k = max(fuori * f.a, dentro * 0.62 * f.a) * svan;
    vec3 scuro = c * vec3(0.30, 0.25, 0.36) + vec3(0.03, 0.02, 0.05); c = mix(c, scuro, k); c = mix(c, min(c * 1.22 + 0.04, vec3(1.0)), spigolo * (1.0 - k) * svan * 0.8);
  }
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, uSaturo);
  if (uFoschiaV > 0.0) { vec2 v = vUv * 2.0 - 1.0; float r = length(v * vec2(0.9, 1.0)) + 0.06 * sin(uTempo * 0.7 + v.x * 5.0) + 0.05 * sin(uTempo * 0.9 + v.y * 6.0); float a = smoothstep(0.75, 1.5, r) * uFoschiaV; a = floor(a * 5.0 + bayer(p) + 0.5) / 5.0; c = mix(c, vec3(0.20, 0.10, 0.28), a * 0.85); }
  c = mix(c, uLampoCol, uLampo); c *= 1.0 - uBuio;
  c = floor(c * 31.0 + 0.5 + bayer(p) * 0.55) / 31.0; o = vec4(c, 1.0);
}`;

export class MotorePixel {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.shadowMap.enabled = false; r.info.autoReset = false;
    this.righe = 270; this.rt = null; this.dimOmbra = 1024;
    this.rtOmbra = new THREE.WebGLRenderTarget(this.dimOmbra, this.dimOmbra, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    const dt = this.rtOmbra.depthTexture = new THREE.DepthTexture(this.dimOmbra, this.dimOmbra, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; U.uOmbraTex.value = dt; U.uOmbraPx.value = 1 / this.dimOmbra;
    this.camOmbra = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 220);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.post = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POST_V, fragmentShader: POST_F, depthTest: false, depthWrite: false, uniforms: { tCol: { value: null }, tInfo: { value: null }, tProf: { value: null }, uPx: { value: new THREE.Vector2() }, uZ: { value: new THREE.Vector2(0.1, 400) }, uLampo: { value: 0 }, uLampoCol: { value: new THREE.Vector3(1, 1, 1) }, uSaturo: { value: 1 }, uBuio: { value: 0 }, uFoschiaV: { value: 0 }, uTempo: U.uTempo } });
    this.scPost = new THREE.Scene(); const m = new THREE.Mesh(g, this.post); m.frustumCulled = false; this.scPost.add(m); this.camPost = new THREE.Camera(); this.raggioOmbra = 30; this.misura();
  }
  // punti interni: un punto = un numero intero di pixel veri dello schermo, cosi' i quadretti sono tutti uguali
  misura(w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1) {
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr)), corto = Math.min(W, H * 1.0), obiettivo = H > W ? this.righe * 0.86 : this.righe, k = Math.max(1, Math.round(corto / obiettivo));
    const iw = Math.ceil(W / k), ih = Math.ceil(H / k); this.k = k; this.w = iw; this.h = ih; this.r.setPixelRatio(1); this.r.setSize(iw, ih, false); this.canvas.style.width = iw * k / dpr + 'px'; this.canvas.style.height = ih * k / dpr + 'px'; this.cssPx = k / dpr;
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); const rt = this.rt = new THREE.WebGLRenderTarget(iw, ih, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    const u = this.post.uniforms; u.tCol.value = rt.textures[0]; u.tInfo.value = rt.textures[1]; u.tProf.value = rt.depthTexture; u.uPx.value.set(1 / iw, 1 / ih);
  }
  // le ombre seguono il punto guardato, agganciate alla griglia della mappa per non tremolare
  preparaOmbra(centro) {
    const c = this.camOmbra, s = U.uSole.value, R = this.raggioOmbra; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); c.up.set(0, 1, 0.001); c.position.copy(centro).addScaledVector(s, 110); c.lookAt(centro); c.updateMatrixWorld();
    const passo = 2 * R / this.dimOmbra, v = centro.clone().applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()), W = new THREE.Vector3(0, 0, 0).applyMatrix4(c.matrixWorldInverse), dx = W.x - Math.round(W.x / passo) * passo, dy = W.y - Math.round(W.y / passo) * passo; void v;
    c.translateX(dx); c.translateY(dy); c.updateMatrixWorld(); U.uOmbraMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
  disegna(scena, cam, { ombre = true, centro = null } = {}) {
    const r = this.r; r.info.reset(); cam.updateMatrixWorld(); U.uOcchio.value.setFromMatrixPosition(cam.matrixWorld);
    if (ombre) { this.preparaOmbra(centro || new THREE.Vector3()); U.uPassata.value = 1; const salva = U.uOmbraTex.value; U.uOmbraTex.value = null; cam.layers.enable(1); this.camOmbra.layers.set(1); r.setRenderTarget(this.rtOmbra); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.render(scena, this.camOmbra); U.uPassata.value = 0; U.uOmbraTex.value = salva; }
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(scena, cam);
    this.post.uniforms.uZ.value.set(cam.near, cam.far); r.setRenderTarget(null); r.render(this.scPost, this.camPost);
  }
}
