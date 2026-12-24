// Passata finale: bagliore delle sole luci forti, viraggio freddo nelle ombre e caldo nelle luci, vignettatura, grana.
// In qualità bassa non c'è: si disegna dritto a schermo.
import * as THREE from '../tre/three.module.min.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SOGLIA = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
vec3 p(vec2 o){ return min(texture2D(t, vUv + o * px).rgb, vec3(14.)); }
void main(){ vec3 a = p(vec2(-1.,-1.)), b = p(vec2(1.,-1.)), c = p(vec2(-1.,1.)), d = p(vec2(1.,1.));
  // media pesata: un pixel solo molto acceso non fa sfarfallare il bagliore
  vec4 w = 1. / (1. + vec4(max(a.r,max(a.g,a.b)), max(b.r,max(b.g,b.b)), max(c.r,max(c.g,c.b)), max(d.r,max(d.g,d.b))));
  vec3 s = (a*w.x + b*w.y + c*w.z + d*w.w) / (w.x+w.y+w.z+w.w); float l = max(s.r, max(s.g, s.b));
  gl_FragColor = vec4(s * smoothstep(.95, 2.4, l), 1.); }`;
const SFOCA = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main(){ vec3 s = texture2D(t, vUv).rgb * .204; s += (texture2D(t, vUv + px*1.407).rgb + texture2D(t, vUv - px*1.407).rgb) * .304; s += (texture2D(t, vUv + px*3.294).rgb + texture2D(t, vUv - px*3.294).rgb) * .094; gl_FragColor = vec4(s, 1.); }`;
const FINALE = `varying vec2 vUv; uniform sampler2D t, b0, b1, b2; uniform float livelli, forza, tempo, freddo; uniform vec2 dim;
float gr(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tempo) * 43758.5453); }
void main(){
  vec3 c = texture2D(t, vUv).rgb; vec3 b = texture2D(b0, vUv).rgb * .55 + texture2D(b1, vUv).rgb * .6; if (livelli > 2.5) b += texture2D(b2, vUv).rgb * .75;
  c += b * forza;
  float l = dot(c, vec3(.2126, .7152, .0722)); float k = smoothstep(.02, .55, l);
  c = mix(c, vec3(l), .10 * freddo) * mix(vec3(.90, .985, 1.10), vec3(1.05, 1., .93), mix(.5, k, freddo));
  gl_FragColor = vec4(max(c, 0.), 1.);
  #include <tonemapping_fragment>
  vec2 v = (vUv - .5) * vec2(min(1.25, dim.x / dim.y), min(1.25, dim.y / dim.x)); float vi = 1. - smoothstep(.28, .92, length(v)) * .62;
  gl_FragColor.rgb *= vi;
  #include <colorspace_fragment>
  gl_FragColor.rgb += (gr(gl_FragCoord.xy) - .5) * .026;
}`;
const MAT = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: true });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.freddo = 1; this.attiva = false;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.Camera();
    this.soglia = MAT(SOGLIA, { t: null, px: new THREE.Vector2() }); this.sfoca = MAT(SFOCA, { t: null, px: new THREE.Vector2() });
    this.finale = MAT(FINALE, { t: null, b0: null, b1: null, b2: null, livelli: 0, forza: 0.85, tempo: 0, freddo: 1, dim: new THREE.Vector2(1, 1) });
  }
  qualita(q) { this.q = q; const gl = this.r.extensions; this.attiva = q.post && (gl.has('EXT_color_buffer_half_float') || gl.has('EXT_color_buffer_float')); this.dim = null; if (!this.attiva) this._libera(); }
  _libera() { for (const t of [this.rt, ...(this.liv || []).flat()]) if (t) t.dispose(); this.rt = null; this.liv = []; }
  misura(l, a) {
    if (!this.attiva || (this.dim && this.dim[0] === l && this.dim[1] === a)) return; this.dim = [l, a]; this._libera(); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(l, a, { type: THREE.HalfFloatType, samples: this.q.campioni }); this.liv = [];
    for (let i = 0; i < this.q.bagliore; i++) { const s = 4 << i; this.liv.push([0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, Math.round(l / s)), Math.max(2, Math.round(a / s)), o))); }
  }
  _passa(m, a) { this.quad.material = m; this.r.setRenderTarget(a); this.r.render(this.sc, this.cam); }
  disegna(scena, camera, dt) {
    const r = this.r; if (!this.attiva) { r.setRenderTarget(null); r.render(scena, camera); return; }
    const d = r.getDrawingBufferSize(this.finale.uniforms.dim.value); this.misura(d.x, d.y);
    r.setRenderTarget(this.rt); r.render(scena, camera); this.chiamate = r.info.render.calls; this.tri = r.info.render.triangles;
    let sorg = this.rt.texture, l = d.x, a = d.y;
    this.liv.forEach(([x, y], i) => {
      const m = i ? this.sfoca : this.soglia, u = m.uniforms;
      if (!i) { u.t.value = sorg; u.px.value.set(1 / l, 1 / a); this._passa(m, y); } else { u.t.value = sorg; u.px.value.set(0.5 / l, 0.5 / a); this._passa(m, y); }
      l = x.width; a = x.height; const s = this.sfoca.uniforms; s.t.value = y.texture; s.px.value.set(1 / l, 0); this._passa(this.sfoca, x); s.t.value = x.texture; s.px.value.set(0, 1 / a); this._passa(this.sfoca, y); sorg = y.texture;
    });
    const u = this.finale.uniforms; u.t.value = this.rt.texture; const L = this.liv; u.b0.value = L[0][1].texture; u.b1.value = (L[1] || L[0])[1].texture; u.b2.value = (L[2] || L[0])[1].texture; u.livelli.value = L.length;
    u.tempo.value = (u.tempo.value + dt * 7.3) % 61; u.freddo.value = this.freddo; this._passa(this.finale, null);
  }
}
