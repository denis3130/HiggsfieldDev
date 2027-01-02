// Quello che schizza, fuma, rimbalza e resta sui muri: sangue, polvere, scintille, bossoli, fori, pulviscolo nel fascio della torcia.
// Tutto a posti contati: niente si crea durante il gioco. La luce di ogni granello è quella vera del punto in cui si trova.
import * as THREE from '../../lib/three/three.module.js';
import { disegni } from './macchie.js';
import { quota } from '../mondo/quota.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), r = Math.random, tra = (a, b) => a + (b - a) * r(), _v = V(), _n = V(), _u = V(), _q = Q(), _m = new THREE.Matrix4(), _s = V(), SU = V(0, 1, 0), AVANTI = V(0, 0, 1);
const [NUBE, GOCCIA, SCINTILLA, SCHEGGIA] = [0, 1, 2, 3];
const POLVERE = { intonaco: [.62, .60, .56], piastrella: [.66, .68, .66], linoleum: [.34, .36, .33], legno: [.42, .30, .19], carta: [.70, .68, .62], stoffa: [.52, .52, .50], plastica: [.45, .45, .46], vetro: [.70, .78, .78], metallo: [.30, .30, .31], cemento: [.50, .49, .47] };

const VERTICE = `
attribute vec4 a, b, c; varying vec4 vC; varying vec3 vU; uniform vec2 schermo;
void main() { // a: posto, grandezza   b: colore, copertura   c: forma, giro, allungo, seme
  vec4 p = viewMatrix * vec4(a.xyz, 1.); float s = sin(c.y), k = cos(c.y); vec2 q = position.xy * vec2(1., c.z); p.xy += mat2(k, s, -s, k) * q * a.w; vC = b; vU = vec3(position.xy * 2., c.x + c.w * .999); gl_Position = projectionMatrix * p; if (a.w <= 0.) gl_Position = vec4(2.); }`;
const FRAMMENTO = `
varying vec4 vC; varying vec3 vU; uniform sampler2D tFumo;
void main() { float f = floor(vU.z), seme = fract(vU.z), d = length(vU.xy), al;
  if (f < .5) { vec4 n = texture2D(tFumo, vU.xy * .23 + vec2(seme * 7.1, seme * 3.7)); al = smoothstep(1., 0., d + (n.r - .5) * .7) * (.55 + .5 * n.g); al *= al; }
  else if (f < 1.5) al = smoothstep(1., .72, d); else if (f < 2.5) al = exp(-dot(vU.xy * vec2(3.2, 1.1), vU.xy * vec2(3.2, 1.1)) * 1.4); else al = step(abs(vU.x) + abs(vU.y) * .8, .8);
  al *= abs(vC.a); if (al < .004) discard; gl_FragColor = vec4(vC.rgb * al, vC.a < 0. ? 0. : al); }`;

export class Effetti {
  constructor({ motore, luci, spazio, telefono = false, bossolo = null }) {
    Object.assign(this, { motore, luci, spazio, telefono, tempo: 0, alRimbalzo: null, alSuolo: null }); this.gruppo = new THREE.Group(); this.gruppo.name = 'effetti'; motore.scena.add(this.gruppo); this.granelli(telefono ? 220 : 520); this.macchie(telefono ? 26 : 60); this.bossoli(bossolo, telefono ? 14 : 30); this.pulviscolo(telefono ? 260 : 900); this.piove(telefono ? 900 : 2600);
  }

  // ---- granelli ----
  granelli(n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const k of 'abc') { const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); this.A[k] = t; }
    const mat = new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAMMENTO, uniforms: { tFumo: { value: disegni.fumo() }, schermo: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20; m.name = 'granelli'; this.gruppo.add(m); this.maglia = m; g.instanceCount = 0; this.P = Array.from({ length: n }, () => ({ vivo: false, p: V(), v: V(), c: [0, 0, 0] })); this.giro = 0;
  }
  // luce che cade nel punto: quella calcolata dell'ospedale, la torcia, la vampata
  luce(p) {
    const L = this.luci, e = L.irradianza ? [...L.irradianza(p.x, p.y, p.z)] : [.3, .3, .3], f = L.faro; if (f?.intensity > 0) { _v.subVectors(p, f.position); const d = _v.length(), k = _v.divideScalar(d || 1).dot(_u.subVectors(f.target.position, f.position).normalize()), c = Math.cos(f.angle); if (k > c) { const q = f.intensity / Math.max(d * d, .3) * Math.min(1, (k - c) / (1 - c) * 2.2) * .5; e[0] += q * f.color.r; e[1] += q * f.color.g; e[2] += q * f.color.b; } }
    return e.map(x => x / Math.PI + .0015);
  }
  metti(forma, p, v, { colore = [.5, .5, .5], luce = null, copre = 1, misura = .02, cresce = 0, dura = 1, cade = 0, frena = 0, allunga = 0, gira = 0, accende = 0, suolo = false }) {
    const x = this.P[this.giro]; this.giro = (this.giro + 1) % this.P.length; const l = accende ? [accende, accende, accende] : luce || this.luce(p); x.vivo = true; x.p.copy(p); x.v.copy(v); x.c = colore.map((c, i) => c * l[i]); x.tinta = accende ? null : colore; Object.assign(x, { forma, copre, misura, cresce, dura, t: 0, cade, frena, allunga, gira, angolo: r() * 6.28, seme: r(), accende, suolo }); return x;
  }
  // sangue: goccioli pesanti nel verso del colpo, una nebbiolina, e la macchia su quello che c'è dietro
  sangue(p, d, { forza = 1, testa = false } = {}) {
    // due schizzi: quello della ferita verso chi spara (e' quello che si vede) e quello che esce dall'altra parte
    const D = _p2.set(...d).normalize(), P = _p1.set(...p).addScaledVector(D, -.05), l = this.luce(P), q = Math.sqrt(forza), n = Math.round((this.telefono ? 16 : 40) * Math.min(1.8, .7 + forza * .4) * (testa ? 1.5 : 1)), rosso = [.20, .008, .007];
    for (let i = 0; i < n; i++) { const avanti = r() < .5, a = tra(.5, avanti ? 2.6 : 5.0) * q * (avanti ? -1 : 1), w = avanti ? 1.5 : 1.1; _v2.set(D.x * a + tra(-w, w), D.y * a + tra(-.5, 2.1), D.z * a + tra(-w, w)); this.metti(GOCCIA, P, _v2, { colore: rosso, luce: l, misura: .0014 + .0075 * r() ** 2.4, dura: tra(.5, 1.1), cade: 9.8, frena: .7, allunga: .014, suolo: true }); }
    for (let i = 0; i < (testa ? 10 : 7); i++) { const avanti = i % 3 < 2, a = avanti ? -tra(.35, 1.2) * q : tra(.5, 1.5) * q, w = avanti ? .5 : .25; this.metti(NUBE, P, _v2.set(D.x * a + tra(-w, w), D.y * a + tra(-.15, .5), D.z * a + tra(-w, w)), { colore: [.165, .010, .009], luce: l, copre: avanti ? .80 : .6, misura: tra(.028, .065), cresce: tra(.45, .95), dura: tra(.24, .52), frena: 5.5, cade: 1.2 }); }
    if (r() < (testa ? .95 : .55)) { const c = this.spazio.raggio(P.x, P.y, P.z, D.x, D.y - .06, D.z, 2.6); if (c) this.macchia(r() < .5 ? 'schizzo' : 'schizzo2', _v2.set(P.x + D.x * c.t, P.y + (D.y - .06) * c.t, P.z + D.z * c.t), _n.set(...c.n), tra(.34, .66) * (testa ? 1.3 : 1) * (1 - c.t * .12)); }
  }
  impatto(p, n, materiale) {
    const P = _p1.set(...p), N = _n.set(...n), l = this.luce(_v3.copy(P).addScaledVector(N, .06)), c = POLVERE[materiale] || POLVERE.intonaco, duro = materiale === 'metallo', k = this.telefono ? .5 : 1; if (materiale === 'carne') return;
    this.raffica = this.tempo - (this.ultimo ?? -9) < .06 ? this.raffica + 1 : 0; this.ultimo = this.tempo; const lieve = 1 / (1 + this.raffica * .55); // i pallini della stessa rosa si dividono la polvere
    for (let i = 0; i < (duro ? 1 : 3) * k; i++) this.metti(NUBE, P, _v2.copy(N).multiplyScalar(tra(.35, 1.1)).add(_v.set(tra(-.25, .25), tra(-.1, .3), tra(-.25, .25))), { colore: c, luce: l, copre: (duro ? .16 : .30) * lieve, misura: tra(.02, .045), cresce: tra(.28, .62), dura: tra(.6, 1.3), frena: 4.5, cade: .05 });
    if (duro) for (let i = 0; i < 9 * k; i++) this.metti(SCINTILLA, P, _v2.copy(N).multiplyScalar(tra(.6, 3.2)).add(_v.set(tra(-2.2, 2.2), tra(-1, 2.6), tra(-2.2, 2.2))), { colore: [1, .62, .26], copre: -1, accende: tra(4, 13), misura: tra(.0018, .0034), dura: tra(.10, .34), cade: 9.8, frena: 1, allunga: .030 });
    else for (let i = 0; i < 7 * k; i++) this.metti(SCHEGGIA, P, _v2.copy(N).multiplyScalar(tra(.5, 2.4)).add(_v.set(tra(-.9, .9), tra(-.2, 1.7), tra(-.9, .9))), { colore: c.map(x => x * tra(.6, 1)), luce: l, misura: tra(.0018, .0055), dura: tra(.35, .8), cade: 9.8, frena: .4, gira: tra(-14, 14), suolo: true });
    this.macchia(duro ? 'foro_metallo' : materiale === 'vetro' ? 'foro_vetro' : 'foro', P, N, duro ? .042 : materiale === 'vetro' ? .17 : tra(.075, .11));
  }
  // legno delle assi strappate, vetri, calcinacci
  schegge(p, d, materiale = 'legno', n = 14) { const P = _p1.set(...p), l = this.luce(P), c = POLVERE[materiale]; for (let i = 0; i < n * (this.telefono ? .5 : 1); i++) this.metti(SCHEGGIA, _v3.copy(P).add(_v.set(tra(-.3, .3), tra(-.12, .12), tra(-.1, .1))), _v2.set(d[0] * tra(.4, 2) + tra(-.8, .8), tra(-.2, 2), d[2] * tra(.4, 2) + tra(-.8, .8)), { colore: c.map(x => x * tra(.5, 1)), luce: l, misura: tra(.003, .012), allunga: .0, dura: tra(.5, 1.1), cade: 9.8, frena: .5, gira: tra(-12, 12), suolo: true }); for (let i = 0; i < 3; i++) this.metti(NUBE, P, _v2.set(tra(-.4, .4), tra(0, .4), tra(-.4, .4)), { colore: c, luce: l, copre: .3, misura: .08, cresce: .6, dura: 1, frena: 3 }); }
  fumoCanna(p, d, k = 1) { const l = this.luce(p); this.metti(NUBE, p, _v2.copy(d).multiplyScalar(tra(.5, 1.1)).add(_v.set(tra(-.05, .05), tra(.06, .16), tra(-.05, .05))), { colore: [.72, .73, .76], luce: l, copre: .10 * k, misura: .018, cresce: .26, dura: tra(.5, .9), frena: 3.5, cade: -.14 }); }

  // ---- macchie e fori ----  una maglia per disegno, posti contati: le più vecchie lasciano il posto
  macchie(n) {
    this.M = {}; const quadro = new THREE.PlaneGeometry(1, 1); for (const [nome, posti, op] of [['schizzo', n, {}], ['schizzo2', n, {}], ['pozza', 16, {}], ['foro', n, { sangue: false }], ['foro_metallo', n >> 1, { sangue: false, metallo: .7 }], ['foro_vetro', 14, { sangue: false }]]) {
      const t = disegni[nome](), m = new THREE.MeshStandardMaterial({ map: t.colore, normalMap: t.normale, normalScale: new THREE.Vector2(.9, .9), roughness: op.sangue === false ? .85 : .17, metalness: op.metallo || 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.luci.mobile?.(m); const i = new THREE.InstancedMesh(quadro, m, posti); i.count = 0; i.frustumCulled = false; i.receiveShadow = true; i.renderOrder = 3; i.name = 'macchia_' + nome; this.gruppo.add(i); this.M[nome] = { i, posti, giro: 0 };
    }
    this.crescono = [];
  }
  macchia(nome, p, n, misura, { giro = null, cresce = 0 } = {}) {
    const m = this.M[nome], k = m.giro; m.giro = (k + 1) % m.posti; m.i.count = Math.max(m.i.count, k + 1); _q.setFromUnitVectors(AVANTI, _u.copy(n).normalize()); if (Math.abs(n.y) < .5 && giro === null) { _x.crossVectors(SU, _u).normalize(); _m.makeBasis(_x, SU, _u); _q.setFromRotationMatrix(_m); _q.multiply(_q2.setFromAxisAngle(AVANTI, nome.startsWith('foro') ? r() * 6.28 : tra(-.25, .25))); } else _q.multiply(_q2.setFromAxisAngle(AVANTI, giro ?? r() * 6.28));
    const o = { p: V().copy(p).addScaledVector(_u, .0035 + (k % 7) * .0003), q: Q().copy(_q), misura, m, k, t: 0, cresce }; this.scriviMacchia(o, cresce ? .12 : 1); if (cresce) this.crescono.push(o); return o;
  }
  scriviMacchia(o, k) { m4.compose(o.p, o.q, _s.set(o.misura * k, o.misura * k, 1)); o.m.i.setMatrixAt(o.k, m4); o.m.i.instanceMatrix.needsUpdate = true; }
  pozza(x, z, misura = 1) { this.macchia('pozza', _v3.set(x, quota(z), z), SU, misura * tra(.75, 1.15), { cresce: tra(5, 9) }); }
  pulisci() { for (const m of Object.values(this.M)) { m.i.count = 0; m.giro = 0; } this.crescono.length = 0; for (const x of this.P) x.vivo = false; for (const b of this.B) b.vivo = false; }

  // ---- bossoli ----
  bossoli(modello, n) {
    let g, m; if (modello) { g = modello.geometria; m = modello.materiale; } else { g = new THREE.LatheGeometry([[0, 0], [.0044, 0], [.0049, .0004], [.0049, .0012], [.0042, .0016], [.0042, .0024], [.0048, .003], [.0049, .0185], [.0047, .0191], [.0043, .0191], [.0043, .0035], [0, .0035]].map(([a, b]) => new THREE.Vector2(a, b - .0095)), 14); m = new THREE.MeshStandardMaterial({ color: 0xc79a4b, metalness: 1, roughness: .28 }); }
    this.luci.mobile?.(m); const i = this.iB = new THREE.InstancedMesh(g, m, n); i.count = 0; i.frustumCulled = false; i.castShadow = false; i.name = 'bossoli'; this.gruppo.add(i); this.gB = 0;
    // cartuccia del fucile a pompa gia' sparata: plastica rossa aperta in cima (la stella si e' distesa), fondello d'ottone
    const tornio = (punti, giri = 20) => new THREE.LatheGeometry(punti.map(([a, b]) => new THREE.Vector2(a, b - .032)), giri), plastica = tornio([[.0101, .0085], [.0102, .012], [.0102, .058], [.0098, .0632], [.0090, .0645], [.0086, .0630], [.0090, .0580], [.0091, .0200], [.0001, .0190]]), fondello = tornio([[.0001, .0006], [.0030, .0006], [.0032, .0002], [.0104, .0002], [.0112, .0006], [.0112, .0019], [.0105, .0024], [.0104, .0088], [.0101, .0092]]), u = new THREE.BufferGeometry(), conta = [plastica, fondello].map(x => x.toNonIndexed());
    for (const k of ['position', 'normal', 'uv']) { const v = conta.map(x => x.getAttribute(k)), t = new Float32Array(v[0].array.length + v[1].array.length); t.set(v[0].array); t.set(v[1].array, v[0].array.length); u.setAttribute(k, new THREE.BufferAttribute(t, v[0].itemSize)); } const n0 = conta[0].getAttribute('position').count, n1 = conta[1].getAttribute('position').count; u.addGroup(0, n0, 0); u.addGroup(n0, n1, 1);
    const rosso = new THREE.MeshStandardMaterial({ color: 0x8c1410, roughness: .42, side: THREE.DoubleSide }), ottone = new THREE.MeshStandardMaterial({ color: 0xb98d45, metalness: 1, roughness: .34 }); for (const x of [rosso, ottone]) this.luci.mobile?.(x);
    const c = this.iC = new THREE.InstancedMesh(u, [rosso, ottone], n); c.count = 0; c.frustumCulled = false; c.name = 'cartucce'; this.gruppo.add(c); this.B = Array.from({ length: n }, () => ({ vivo: false, p: V(), v: V(), q: Q(), w: V(), t: 0, fermo: false, k: 1 }));
  }
  bossolo(p, v, k = 1) { const b = this.B[this.gB]; this.gB = (this.gB + 1) % this.B.length; this.iB.count = this.iC.count = Math.max(this.iB.count, this.gB || this.B.length); b.vivo = true; b.fermo = false; b.suonato = false; b.t = 0; b.k = k; b.p.copy(p); b.v.copy(v); b.q.set(r() - .5, r() - .5, r() - .5, r() - .5).normalize(); b.w.set(tra(-22, 22), tra(-22, 22), tra(-22, 22)); }

  // ---- pulviscolo ----  gira attorno a chi guarda e si vede solo dove c'è luce
  pulviscolo(n) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { a[i * 3] = r(); a[i * 3 + 1] = r(); a[i * 3 + 2] = r(); s[i] = r(); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('seme', new THREE.BufferAttribute(s, 1)); const u = this.uP = { t: { value: 0 }, occhio: { value: V() }, faroP: { value: new THREE.Vector4() }, faroD: { value: new THREE.Vector4(0, 0, -1, .5) }, fondo: { value: V() }, alto: { value: 720 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute float seme; uniform float t, alto; uniform vec3 occhio, fondo; uniform vec4 faroP, faroD; varying vec3 vC; void main() { vec3 B = vec3(7., 3.2, 7.), q = position * B + vec3(sin(t * .11 + seme * 40.) * .35, -t * .014 * (.4 + seme) + sin(t * .23 + seme * 70.) * .08, cos(t * .09 + seme * 55.) * .35); q = mod(q - occhio + B * .5, B) - B * .5 + occhio; vec4 p = viewMatrix * vec4(q, 1.); vec3 v = q - faroP.xyz; float d = length(v), k = dot(v / d, faroD.xyz), c = inversesqrt(1. + faroD.w * faroD.w); float l = faroP.w / max(d * d, .5) * smoothstep(c, mix(c, 1., .5), k); vC = fondo * .10 + vec3(1., .95, .86) * l * .035; vC *= (.3 + seme) * smoothstep(.25, .9, -p.z) * smoothstep(3.6, 2.2, -p.z); gl_PointSize = clamp((.0016 + .0022 * seme * seme) * alto / -p.z, 1., 5.); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .1, length(q)); gl_FragColor = vec4(vC * a, 1.); }' })); m.frustumCulled = false; m.renderOrder = 19; m.name = 'pulviscolo'; this.gruppo.add(m);
  }

  // ---- pioggia ----  solo fuori dai muri: si vede dalle finestre, contro il lampione, nella torcia, nel blu dell'ambulanza e nei lampi
  piove(n) {
    const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seme', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const u = this.uG = { t: { value: 0 }, pixel: { value: 1 / 700 }, occhio: { value: V() }, faroP: this.uP.faroP, faroD: this.uP.faroD, lampo: { value: 0 }, blu: { value: V() } };
    const m = this.gocce = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seme; uniform float t, pixel, lampo; uniform vec3 occhio, blu; uniform vec4 faroP, faroD; varying vec3 vC; varying vec2 vU;
        float da(vec3 q, vec3 l) { vec3 d = l - q; return 1. / max(dot(d, d), .6); }
        void main() { vec3 B = vec3(30., 11., 30.), d = vec3(-.13 + .05 * seme.w, -1., .06); float v = 7.6 + 1.8 * seme.w; vec3 q = seme.xyz * B + d * v * t; q = mod(q - occhio + B * .5, B) - B * .5 + occhio;
          bool casa = (abs(q.x) < 10.3 && q.z > -30.3 && q.z < 11.3) || (q.x > -13.3 && q.x < 10.3 && q.z > -30.3 && q.z < -19.3); vec3 p = q - d * (.10 + .09 * seme.w) * position.y; vec4 a = viewMatrix * vec4(p, 1.); vec3 giu = mat3(viewMatrix) * d, lato = normalize(cross(giu, a.xyz) + vec3(1e-5, 0., 0.)); float z = max(-a.z, .05), largo = .0011, minimo = z * pixel * .5; a.xyz += lato * position.x * max(largo, minimo);
          vec3 w = q - faroP.xyz; float D = length(w), k = dot(w / D, faroD.xyz), c = inversesqrt(1. + faroD.w * faroD.w), f = faroP.w / max(D * D, .6) * smoothstep(c, mix(c, 1., .5), k);
          vec3 luce = vec3(.0035, .0045, .0065) + vec3(1., .62, .30) * 1.9 * da(q, vec3(4.2, 5.2, 19.5)) + vec3(1., .95, .86) * f * .10 + vec3(.62, .74, 1.) * lampo * .10 + blu.y * vec3(.05, .22, 1.) * da(q, vec3(blu.x, 2.9, blu.z)) * 2.2;
          vC = luce * min(1., largo / minimo) * smoothstep(.4, 1.6, z) * smoothstep(15., 9., z); vU = position.xy; gl_Position = casa || q.y < -.1 ? vec4(0., 0., -9., 1.) : projectionMatrix * a; }`,
      fragmentShader: 'varying vec3 vC; varying vec2 vU; void main() { gl_FragColor = vec4(vC * (1. - vU.x * vU.x) * smoothstep(0., .25, vU.y) * smoothstep(1., .55, vU.y), 1.); }' })); m.frustumCulled = false; m.renderOrder = 18; m.name = 'pioggia'; this.gruppo.add(m);
  }

  aggiorna(dt, camera) {
    this.tempo += dt; const G = this.uG; G.t.value = this.tempo % 900; G.occhio.value.copy(camera.position); G.pixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (this.motore.H || 720); G.lampo.value = this.lampo || 0; if (this.blu) G.blu.value.copy(this.blu); const { a, b, c } = this.A; let n = 0; _x.set(1, 0, 0).applyQuaternion(camera.quaternion); _y.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const x of this.P) {
      if (!x.vivo) continue; x.t += dt; const u = x.t / x.dura; if (u >= 1) { x.vivo = false; continue; } x.v.y -= x.cade * dt; if (x.frena) x.v.multiplyScalar(Math.exp(-x.frena * dt)); x.p.addScaledVector(x.v, dt); x.angolo += x.gira * dt; if (x.forma === NUBE && x.tinta && x.p.distanceToSquared(camera.position) < 200) { const l = this.luce(x.p), k = 1 - Math.exp(-14 * dt); for (let i = 0; i < 3; i++) x.c[i] += (x.tinta[i] * l[i] - x.c[i]) * k; } // la torcia si sposta: la polvere non resta accesa
      if (x.suolo && x.p.y < .004 + quota(x.p.z)) { const y = quota(x.p.z); if (x.forma === GOCCIA) { x.vivo = false; if (r() < .10) this.macchia('schizzo2', _v3.set(x.p.x, y, x.p.z), SU, tra(.02, .07)); continue; } x.p.y = y + .004; x.v.set(x.v.x * .4, Math.abs(x.v.y) * .22, x.v.z * .4); x.gira *= .4; }
      const s = x.misura + x.cresce * x.t * (1 - u * .4), A = n * 4; let lungo = 1, ang = x.angolo; if (x.allunga) { const sx = x.v.dot(_x), sy = x.v.dot(_y); lungo = 1 + Math.hypot(sx, sy) * x.allunga / Math.max(s * 2, .003); ang = Math.atan2(sy, sx) - Math.PI / 2; }
      a.array[A] = x.p.x; a.array[A + 1] = x.p.y; a.array[A + 2] = x.p.z; a.array[A + 3] = s; const f = x.forma === NUBE ? Math.min(1, u * 12) * (1 - u) ** 1.6 : x.accende ? 1 - u * u : 1; b.array[A] = x.c[0]; b.array[A + 1] = x.c[1]; b.array[A + 2] = x.c[2]; b.array[A + 3] = x.copre * f; c.array[A] = x.forma; c.array[A + 1] = ang; c.array[A + 2] = Math.min(lungo, 26); c.array[A + 3] = x.seme; n++;
    }
    this.maglia.geometry.instanceCount = n; for (const k of [a, b, c]) { k.clearUpdateRanges?.(); k.addUpdateRange?.(0, n * 4); k.needsUpdate = n > 0; }
    for (const o of this.crescono) { o.t += dt; const u = Math.min(1, o.t / o.cresce); this.scriviMacchia(o, .12 + .88 * (1 - (1 - u) ** 2.4)); o.fatto = u >= 1; } this.crescono = this.crescono.filter(o => !o.fatto);
    let mosso = false; this.B.forEach((o, i) => {
      if (!o.vivo) { if (i < this.iB.count) { m4.makeScale(0, 0, 0); this.iB.setMatrixAt(i, m4); this.iC.setMatrixAt(i, m4); } return; } if (o.fermo) return; mosso = true; o.t += dt; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const w = o.w.length(); if (w > .01) o.q.premultiply(_q.setFromAxisAngle(_v.copy(o.w).divideScalar(w), w * dt));
      const terra = quota(o.p.z) + (o.k > 1.3 ? .0112 : .006); if (o.p.y < terra) { o.p.y = terra; if (!o.suonato) { o.suonato = true; this.alRimbalzo?.(o.p, o.k); } if (Math.abs(o.v.y) < .5) { o.fermo = true; _u.set(0, 1, 0).applyQuaternion(o.q); _v.set(_u.x, 0, _u.z); if (_v.lengthSq() < .01) _v.set(1, 0, 0); o.q.premultiply(_q.setFromUnitVectors(_u, _v.normalize())); } else { o.v.set(o.v.x * .55 + tra(-.2, .2), -o.v.y * .36, o.v.z * .55 + tra(-.2, .2)); o.w.multiplyScalar(-.6).add(_v.set(tra(-8, 8), tra(-8, 8), tra(-8, 8))); } }
      const grande = o.k > 1.3; m4.compose(o.p, o.q, _s.setScalar(1)); (grande ? this.iC : this.iB).setMatrixAt(i, m4); m4.makeScale(0, 0, 0); (grande ? this.iB : this.iC).setMatrixAt(i, m4);
    }); if (mosso) this.iB.instanceMatrix.needsUpdate = this.iC.instanceMatrix.needsUpdate = true;
    const u = this.uP, f = this.luci.faro; u.t.value = this.tempo % 2000; u.occhio.value.copy(camera.position); u.alto.value = this.motore.H || 720; if (f) { u.faroP.value.set(f.position.x, f.position.y, f.position.z, f.intensity); _v.subVectors(f.target.position, f.position).normalize(); u.faroD.value.set(_v.x, _v.y, _v.z, Math.tan(f.angle)); } if (((this.giroP = (this.giroP || 0) + 1) & 7) === 0 && this.luci.irradianza) u.fondo.value.set(...this.luci.irradianza(camera.position.x, camera.position.y, camera.position.z));
  }
}
const _p1 = V(), _p2 = V(), _v2 = V(), _v3 = V(), _x = V(), _y = V(), _q2 = Q(), m4 = new THREE.Matrix4();
