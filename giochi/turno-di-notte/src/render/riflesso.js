// Pavimento che riflette: prima della scena se ne disegna una copia vista da sotto il pavimento (specchio sul piano y = 0) a risoluzione ridotta;
// i pavimenti di luci.js la leggono sfocata secondo la ruvidezza e la distanza di cio' che si riflette. Di striscio la macchia si allunga in verticale:
// le lampade diventano strisce, come sul linoleum vero. Nel canale alfa c'e' l'altezza da terra di cio' che si vede. Si spegne con la qualita' (q.riflesso = 0).
import * as THREE from '../../lib/three/three.module.js';

export const GLSL_RIFLESSO = /* glsl */`
uniform sampler2D lSpecchio; uniform mat4 lSpecchioM; uniform vec4 lSpecchioN; uniform float lSpecchioSi;
// P punto del pavimento, V verso l'occhio, N normale con le sue ondine. Dodici assaggi a spirale sulla campana della ruvidezza (GGX: meta' della luce sta nelle code lunghe),
// ognuno letto sfocato quanto la parte di campana che rappresenta: niente grana e niente buchi
vec3 lRiflessoPavimento(vec3 P, vec3 V, vec3 N, float ruvido) {
  float alfa = max(ruvido * ruvido, .002); vec3 R = reflect(-V, N); vec4 q = lSpecchioM * vec4(P, 1.), s = vec4(0.); vec2 l = V.xz / max(length(V.xz), 1e-3);
  float d2 = clamp(textureLod(lSpecchio, q.xy / q.w, 4.).a / max(abs(R.y), .03), .02, 30.), largo = .51 * alfa * d2 / (length(cameraPosition - P) + d2) * lSpecchioN.y * sqrt(max(V.y, .04));  // d2: quanto e' lontano cio' che si riflette
  for (int i = 0; i < 12; i++) {
    float u = (float(i) + .5) / 12., t = u / (1. - u), a = float(i) * 2.39996; vec2 k = vec2(cos(a), sin(a)) * sqrt(t) * alfa; vec3 v = reflect(-V, normalize(N + vec3(l.x * k.x - l.y * k.y, 0., l.y * k.x + l.x * k.y)));
    float w = smoothstep(-.02, .06, v.y); v.y = max(v.y, .015); q = lSpecchioM * vec4(P + v * d2, 1.); vec2 uv = q.xy / q.w, m = min(uv, 1. - uv); w *= smoothstep(-.03, .01, min(m.x, m.y)) + 1e-4;
    s += vec4(min(textureLod(lSpecchio, clamp(uv, .002, .998), log2(max(largo * (1. + t), 1.))).rgb, vec3(60.)), 1.) * w;
  }
  return s.rgb / s.a;
}`;

const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _t = new THREE.Vector3(), _piano = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4(), SU = new THREE.Vector3(0, 1, 0);

export class Riflesso {
  constructor(motore) {
    this.motore = motore; this.camera = new THREE.PerspectiveCamera(); this.nascondi = new Set(); this.attivo = false;  // oggetti da non riflettere (le stanze si riflettono con la loro sagoma: luci.js)
    this.u = { lSpecchio: { value: motore.vuoto }, lSpecchioM: { value: new THREE.Matrix4() }, lSpecchioN: { value: new THREE.Vector4() }, lSpecchioSi: { value: 0 }, lSemplice: { value: 0 } };
    this.prima = m => this.disegna(m); motore.primaDellaScena.push(this.prima);
  }

  misura(W, H) {
    if (this.rt?.width === W && this.rt.height === H) return; this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true, samples: 0 }); this.rt.texture.name = 'riflesso';
  }

  disegna(m) {
    const k = m.q.riflesso, cam = m.camera, u = this.u, c = this.camera, r = m.renderer; cam.updateMatrixWorld(); _p.setFromMatrixPosition(cam.matrixWorld);
    if (!k || _p.y < .05) { u.lSpecchioSi.value = 0; return; }
    this.misura(Math.max(2, Math.round(m.W * k)), Math.max(2, Math.round(m.H * k)));
    c.position.set(_p.x, -_p.y, _p.z); _t.set(0, 0, -1).transformDirection(cam.matrixWorld); _t.set(_t.x, -_t.y, _t.z).add(c.position); _v.copy(SU).transformDirection(cam.matrixWorld); c.up.set(-_v.x, _v.y, -_v.z); c.lookAt(_t);
    c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); u.lSpecchioM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // il piano vicino diventa il pavimento: quello che sta sotto non si disegna (Lengyel)
    _piano.setFromNormalAndCoplanarPoint(SU, _v.set(0, -.004, 0)).applyMatrix4(c.matrixWorldInverse); const e = c.projectionMatrix.elements; _c.set(_piano.normal.x, _piano.normal.y, _piano.normal.z, _piano.constant);
    _q.set((Math.sign(_c.x) + e[8]) / e[0], (Math.sign(_c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const visti = [...this.nascondi].filter(o => o.visible), ombre = r.shadowMap.autoUpdate, bersaglio = r.getRenderTarget(); for (const o of visti) o.visible = false; this.attivo = true;
    r.shadowMap.autoUpdate = false; u.lSpecchioSi.value = 0; u.lSemplice.value = 1; u.lSpecchio.value = m.vuoto; r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(); r.render(m.scena, c);
    r.setRenderTarget(bersaglio); r.shadowMap.autoUpdate = ombre; for (const o of visti) o.visible = true; this.attivo = false;
    u.lSemplice.value = 0; u.lSpecchio.value = this.rt.texture; u.lSpecchioSi.value = 1; u.lSpecchioN.value.set(this.rt.width, this.rt.height * cam.projectionMatrix.elements[5], 0, 0);
  }

  via() { this.rt?.dispose(); const l = this.motore.primaDellaScena, i = l.indexOf(this.prima); if (i >= 0) l.splice(i, 1); }
}
