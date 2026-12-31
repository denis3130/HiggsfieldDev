// Passaggi a tutto schermo: bagliore delle luci forti, resa cinematografica (AgX), grana, bordi puliti.
import * as THREE from '../../lib/three/three.module.js';

const VERT = `out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const triangolo = new THREE.BufferGeometry();
triangolo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cameraPiatta = new THREE.Camera();

export class Passaggio {
  constructor(frammento, uniformi = {}, extra = {}) {
    this.u = Object.fromEntries(Object.entries(uniformi).map(([k, v]) => [k, { value: v }]));
    this.materiale = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `in vec3 position; ${VERT}`, fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 uscita;\n${frammento}`, ...extra });
    this.mesh = new THREE.Mesh(triangolo, this.materiale); this.mesh.frustumCulled = false; this.scena = new THREE.Scene(); this.scena.add(this.mesh);
  }
  disegna(renderer, bersaglio) { renderer.setRenderTarget(bersaglio); renderer.render(this.scena, cameraPiatta); }
}

const UNISCI = `uniform sampler2D tScena, tArma; vec3 unito(vec2 u){ vec4 a = texture(tArma, u); return texture(tScena, u).rgb * (1. - clamp(a.a, 0., 1.)) + a.rgb; }`;

const GIU = primo => `${primo ? UNISCI : 'uniform sampler2D t; vec3 unito(vec2 u){ return texture(t, u).rgb; }'}
uniform vec2 passo; uniform float soglia;
vec3 c(vec2 d){ return unito(vUv + d * passo); }
float peso(vec3 v){ return 1. / (1. + max(v.r, max(v.g, v.b))); }
void main(){
  vec3 a=c(vec2(-2,2)),b=c(vec2(0,2)),d=c(vec2(2,2)),e=c(vec2(-2,0)),f=c(vec2(0)),g=c(vec2(2,0)),h=c(vec2(-2,-2)),i=c(vec2(0,-2)),j=c(vec2(2,-2)),k=c(vec2(-1,1)),l=c(vec2(1,1)),m=c(vec2(-1,-1)),n=c(vec2(1,-1));
  vec3 r;
  ${primo ? `vec3 q0=(k+l+m+n)*.25,q1=(a+b+e+f)*.25,q2=(b+d+f+g)*.25,q3=(e+f+h+i)*.25,q4=(f+g+i+j)*.25; float p0=peso(q0)*.5,p1=peso(q1)*.125,p2=peso(q2)*.125,p3=peso(q3)*.125,p4=peso(q4)*.125; r=(q0*p0+q1*p1+q2*p2+q3*p3+q4*p4)/(p0+p1+p2+p3+p4);
  float lum=max(r.r,max(r.g,r.b)); r*=smoothstep(soglia*.5,soglia*1.5,lum); r=min(r,vec3(60.));` : `r=f*.125+(a+d+h+j)*.03125+(b+e+g+i)*.0625+(k+l+m+n)*.125;`}
  uscita=vec4(max(r,vec3(0.)),1.);
}`;

const SU = `uniform sampler2D t; uniform vec2 passo; uniform float forza;
void main(){ vec3 r=texture(t,vUv).rgb*4.; r+=(texture(t,vUv+vec2(passo.x,0)).rgb+texture(t,vUv-vec2(passo.x,0)).rgb+texture(t,vUv+vec2(0,passo.y)).rgb+texture(t,vUv-vec2(0,passo.y)).rgb)*2.;
r+=texture(t,vUv+passo).rgb+texture(t,vUv-passo).rgb+texture(t,vUv+vec2(passo.x,-passo.y)).rgb+texture(t,vUv+vec2(-passo.x,passo.y)).rgb; uscita=vec4(r/16.*forza,1.); }`;

const FINALE = `${UNISCI}
uniform sampler2D tBagliore, tSangue; uniform float bagliore, esposizione, tempo, grana, vignetta, aberrazione, danno, lampo, saturazione, contrasto, nero; uniform vec2 misura; uniform vec3 tintaOmbre, tintaLuci;
const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956), B=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
const mat3 I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
const mat3 O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
vec3 agx(vec3 c){ c=I*(A*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  c=max(c,0.); c=pow(c,vec3(contrasto)); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(l+(c-l)*saturazione,0.); c=O*c; c=B*pow(max(c,0.),vec3(2.2)); return clamp(c,0.,1.); }
float caso(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 d=vUv-.5; float r2=dot(d,d); vec3 c;
  if(aberrazione>0.){ vec2 s=d*r2*aberrazione; c=vec3(unito(vUv+s).r,unito(vUv).g,unito(vUv-s).b); } else c=unito(vUv);
  c+=texture(tBagliore,vUv).rgb*bagliore; c*=esposizione;
  float asp=misura.x/misura.y; vec2 v=d*vec2(min(asp,1.6)/1.6*1.15,1.15); c*=mix(1.,smoothstep(1.05,.18,length(v)*1.25),vignetta);
  if(danno>.004){ // ferito: gocce sulla vista che piegano l'immagine, bordi bui, colori che si spengono
    float q=length(d*vec2(1.06,1.16))*1.45; vec4 g=texture(tSangue,d*vec2(asp,1.)/max(asp,1.)+.5); float k=g.b*smoothstep(0.,.16,q+.42-g.a*.62-mix(1.35,.62,danno)); vec2 n=g.rg*2.-1.;
    if(k>.01){ vec3 s=unito(vUv+n*k*.035)*esposizione; float m=smoothstep(.03,.34,k); c=mix(c,s*mix(vec3(.46,.030,.026),vec3(.11,.004,.004),k)+vec3(.010,.0002,.0002),m); c+=vec3(.9,.75,.72)*pow(max(dot(normalize(vec3(-n,.75)),vec3(-.36,.66,.66)),0.),30.)*m*.03; }
    float l=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(l)*vec3(1.06,.93,.90),danno*.55); c*=mix(vec3(1.),vec3(.34,.10,.09),smoothstep(.42,1.05,q)*danno); }
  c+=lampo; c=agx(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c*tintaOmbre,c*tintaLuci,smoothstep(0.,.55,l)); c=max(c-nero,0.)/(1.-nero);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float g=caso(gl_FragCoord.xy+fract(tempo*vec2(13.7,7.9))*311.)+caso(gl_FragCoord.xy*1.7+fract(tempo*vec2(3.1,17.3))*173.)-1.; float lum=dot(c,vec3(.3,.6,.1)); c+=g*grana*(1.-.65*lum);
  uscita=vec4(c,1.);
}`;

// contorni puliti (FXAA, versione «console» di Timothy Lottes riscritta) + un filo di nitidezza
const BORDI = `uniform sampler2D t; uniform vec2 passo; uniform float nitido;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec3 m=texture(t,vUv).rgb,a=texture(t,vUv+vec2(-1,-1)*passo).rgb,b=texture(t,vUv+vec2(1,-1)*passo).rgb,c=texture(t,vUv+vec2(-1,1)*passo).rgb,d=texture(t,vUv+vec2(1,1)*passo).rgb;
  float lm=L(m),la=L(a),lb=L(b),lc=L(c),ld=L(d),mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld)));
  if(mx-mn<max(.03,mx*.09)){ vec3 k=m*(1.+nitido)-(a+b+c+d)*.25*nitido; uscita=vec4(clamp(k,0.,1.),1.); return; }
  vec2 dir=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld)); float r=max((la+lb+lc+ld)*.25*.125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+r),-8.,8.)*passo;
  vec3 A=.5*(texture(t,vUv+dir*(1./3.-.5)).rgb+texture(t,vUv+dir*(2./3.-.5)).rgb),B=A*.5+.25*(texture(t,vUv+dir*-.5).rgb+texture(t,vUv+dir*.5).rgb); float lB=L(B);
  uscita=vec4(lB<mn||lB>mx?A:B,1.);
}`;

const SOMMA = `uniform sampler2D t; uniform float peso; void main(){ uscita=texture(t,vUv)*peso; }`;

const rt = (w, h, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...extra });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.giu0 = new Passaggio(GIU(true), { tScena: null, tArma: null, passo: new THREE.Vector2(), soglia: 1.1 });
    this.giu = new Passaggio(GIU(false), { t: null, passo: new THREE.Vector2(), soglia: 0 });
    this.su = new Passaggio(SU, { t: null, passo: new THREE.Vector2(), forza: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.somma = new Passaggio(SOMMA, { t: null, peso: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.finale = new Passaggio(FINALE, { tScena: null, tArma: null, tBagliore: null, tSangue: null, bagliore: .09, esposizione: 1, tempo: 0, grana: .013, vignetta: .55, aberrazione: .012, danno: 0, lampo: 0,
      saturazione: 1.12, contrasto: 1.18, nero: .0, misura: new THREE.Vector2(), tintaOmbre: new THREE.Color(.93, 1.0, 1.05), tintaLuci: new THREE.Color(1.02, 1.0, .97) });
    this.bordi = new Passaggio(BORDI, { t: null, passo: new THREE.Vector2(), nitido: .25 });
    this.livelli = []; this.w = this.h = 0;
  }
  ridimensiona(w, h, livelli = 5) {
    if (w === this.w && h === this.h && this.livelli.length === livelli) return; this.w = w; this.h = h;
    this.livelli.forEach(l => l.dispose()); this.livelli = []; this.ldr?.dispose();
    for (let i = 0, a = w >> 1, b = h >> 1; i < livelli && a > 3 && b > 3; i++, a >>= 1, b >>= 1) this.livelli.push(rt(a, b, { type: THREE.HalfFloatType }));
    this.ldr = rt(w, h, { type: THREE.UnsignedByteType }); this.finale.u.misura.value.set(w, h);
  }
  // scena, arma: texture lineari HDR; uscita su `bersaglio` (null = schermo)
  disegna(scena, arma, bersaglio = null) {
    const r = this.r, L = this.livelli, g0 = this.giu0.u; g0.tScena.value = scena; g0.tArma.value = arma; g0.passo.value.set(1 / this.w, 1 / this.h);
    this.giu0.disegna(r, L[0]);
    for (let i = 1; i < L.length; i++) { this.giu.u.t.value = L[i - 1].texture; this.giu.u.passo.value.set(1 / L[i - 1].width, 1 / L[i - 1].height); this.giu.disegna(r, L[i]); }
    const auto = r.autoClear; r.autoClear = false;
    for (let i = L.length - 1; i > 0; i--) { this.su.u.t.value = L[i].texture; this.su.u.passo.value.set(1 / L[i].width, 1 / L[i].height); this.su.disegna(r, L[i - 1]); }
    r.autoClear = auto;
    const f = this.finale.u; f.tScena.value = scena; f.tArma.value = arma; f.tBagliore.value = L[0].texture; this.finale.disegna(r, this.ldr);
    this.bordi.u.t.value = this.ldr.texture; this.bordi.u.passo.value.set(1 / this.w, 1 / this.h); this.bordi.disegna(r, bersaglio);
  }
}
export { rt as bersaglioHDR };
