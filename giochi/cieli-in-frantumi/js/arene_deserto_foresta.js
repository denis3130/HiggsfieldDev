// Arene «Dune dell'Arco Rosso» (deserto) e «Radura dei Giganti» (foresta), rifatte: registra di nuovo gli stessi id
// (registraArena sostituisce il costruttore e l'arena tiene il suo posto nel menu).
// Stessa idea, stesso luogo e stessa ora di prima (le miniature di Denis in assets/arene_voidrise/), ma con le cose
// vicine modellate in 3D e dipinte nello shader, come le sei arene nuove; dei fondali dipinti di prima
// (assets/arene_voidrise2/, in sola lettura) restano il cielo, le nuvole, le montagne lontane, il colore e la quota
// del terreno. I dipinti nuovi sono in assets/arene_deserto_foresta/ (pittura.py).
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// camera di base (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40. Il fondale sta da z ≈ -6 in giù; davanti solo cose
// basse ai lati (|x| > 13).
//
// Tempo: negli shader uTempo = t mod PERIODO (1200 s); le frequenze fanno giri interi nel periodo (W(k) = 2πk/1200) e
// gli scorrimenti delle texture un numero intero di ripetizioni: dopo ore di gioco niente salta né perde precisione.
// Il vento a folate (integrato in JS) si riavvolge su multipli interi dei periodi di chi lo usa.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { GLSL_RUMORE, clamp } = KIT;
const {
  caricatore, caricaQuota, quotaIn, raffica, texturaRumore, GLSL_FBM_T, GLSL_DITHER, ZC, TH_MAX, uDaTheta, CIELO_EL, NUV_EL, NUV_PERIODO,
  creaCielo, creaArco, creaSuolo, creaParticelle, creaVeli, geometriaMasso, materialeMasso, geometriaTronco, materialeCorteccia, geometriaFelce,
} = KIT_DIPINTI;
const VECCHIA = new URL('../assets/arene_voidrise2/', import.meta.url).href;      // dipinti di prima, in sola lettura
const CARTELLA = new URL('../assets/arene_deserto_foresta/', import.meta.url).href;
const PI = Math.PI, GR = PI / 180;
const PERIODO = 1200;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();

// =============================================================================================
// Piccoli attrezzi
// =============================================================================================
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (t, periodo) => ((t % periodo) + periodo) % periodo;       // tempo che si riavvolge sul periodo
function hash(n) { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); }
// rumore 3D a valori (0…1, liscio) e la sua somma a ottave: per scolpire rocce e cortecce nei vertici
function h3(i, j, k) {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function rum3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = h3(i, j, k) + (h3(i + 1, j, k) - h3(i, j, k)) * u, b = h3(i, j + 1, k) + (h3(i + 1, j + 1, k) - h3(i, j + 1, k)) * u;
  const c = h3(i, j, k + 1) + (h3(i + 1, j, k + 1) - h3(i, j, k + 1)) * u, d = h3(i, j + 1, k + 1) + (h3(i + 1, j + 1, k + 1) - h3(i, j + 1, k + 1)) * u;
  const e = a + (b - a) * v, f = c + (d - c) * v;
  return e + (f - e) * w;
}
function fbm3(x, y, z, ott = 3) {
  let s = 0, am = 0.5, n = 0;
  for (let o = 0; o < ott; o++) { s += am * rum3(x, y, z); n += am; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; z = z * 2.03 + 5.3; am *= 0.5; }
  return s / n;
}
// direzione (gradi) → vettore: yaw 0 = verso -z, + a destra; el + in su
function dirDa(yaw, el) {
  return new THREE.Vector3(Math.sin(yaw * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(yaw * GR) * Math.cos(el * GR));
}
// colore → vec3 GLSL nello spazio lineare del renderer (THREE.Color converte da sRGB)
const col3 = (h, k = 1) => { _c.set(h); return `vec3(${(_c.r * k).toFixed(4)}, ${(_c.g * k).toFixed(4)}, ${(_c.b * k).toFixed(4)})`; };
const f1 = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

// Pezzi di GLSL comuni: tempo periodico, hash.
const GLSL_TEMPO = /* glsl */`
  #define TAU 6.2831853
  #define W(k) (6.2831853 * (k) / 1200.0)
  #define S(k) ((k) / 1200.0)
  float h11(float n) { return fract(sin(n * 127.1 + 0.3) * 43758.5453); }`;

// Quadratini rivolti alla camera (billboard) con dati per istanza.
function geometriaQuadratini(R, n, attributi) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  for (const [nome, dim, dati] of attributi) {
    const a = new THREE.InstancedBufferAttribute(dati ?? new Float32Array(n * dim), dim);
    if (!dati) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(nome, a);
  }
  geo.instanceCount = n;
  quad.dispose();
  return geo;
}

// Tubo lungo una curva con sezione sagomata: raggio(t, φ) (t lungo la curva 0…1, φ attorno), chiuso in giro.
function tubo(curva, nSeg, nLati, raggio, chiudi = true) {
  const fr = curva.computeFrenetFrames(nSeg, false);
  const pos = [], idx = [];
  const P = new THREE.Vector3();
  for (let j = 0; j <= nSeg; j++) {
    const t = j / nSeg;
    curva.getPointAt(t, P);
    const N = fr.normals[j], B = fr.binormals[j];
    for (let i = 0; i < nLati; i++) {
      const fi = (i / nLati) * PI * 2;
      const r = raggio(t, fi);
      pos.push(P.x + (Math.cos(fi) * N.x + Math.sin(fi) * B.x) * r, P.y + (Math.cos(fi) * N.y + Math.sin(fi) * B.y) * r, P.z + (Math.cos(fi) * N.z + Math.sin(fi) * B.z) * r);
    }
  }
  for (let j = 0; j < nSeg; j++) for (let i = 0; i < nLati; i++) {
    const a = j * nLati + i, b = j * nLati + ((i + 1) % nLati), c = a + nLati, d = b + nLati;
    idx.push(a, b, c, b, d, c);
  }
  if (chiudi) {
    for (const [j, verso] of [[0, -1], [nSeg, 1]]) {
      curva.getPointAt(j / nSeg, P);
      const c = pos.length / 3;
      pos.push(P.x, P.y, P.z);
      for (let i = 0; i < nLati; i++) {
        const a = j * nLati + i, b = j * nLati + ((i + 1) % nLati);
        if (verso < 0) idx.push(c, b, a); else idx.push(c, a, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Insieme di forme modellate in una sola geometria (una draw call): posizione, normale, colore per vertice, tipo di
// superficie e ondeggio nel vento. Ogni vertice ricorda il punto del terreno su cui posa (ancora): quando arriva la
// quota del terreno, applicaQuota alza i vertici della quota di quel punto (drappo: ogni vertice la sua).
class Insieme {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.mov = []; this.tipo = []; this.idx = []; this.anc = [];
  }
  // o: { colore | coloreDi(p, n), tipo, m (Matrix4), ondeggiaDi(p) → ondeggio, fase, ancora [x, z] | drappo }
  aggiungi(geo, o = {}) {
    const g = geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.m) g.applyMatrix4(o.m);
    const p = g.attributes.position, nn = g.attributes.normal;
    const base = this.pos.length / 3;
    const fisso = o.colore !== undefined ? new THREE.Color(o.colore) : null;
    for (let i = 0; i < p.count; i++) {
      _p.fromBufferAttribute(p, i); _n.fromBufferAttribute(nn, i);
      this.pos.push(_p.x, _p.y, _p.z);
      this.nor.push(_n.x, _n.y, _n.z);
      const c = fisso ?? o.coloreDi(_p, _n);
      this.col.push(c.r, c.g, c.b);
      this.mov.push(0, 0, o.fase ?? 0, o.ondeggiaDi ? o.ondeggiaDi(_p) : 0);
      this.tipo.push(o.tipo ?? 0);
      if (o.drappo) this.anc.push(_p.x, _p.z); else this.anc.push(o.ancora?.[0] ?? NaN, o.ancora?.[1] ?? NaN);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
  }
  geometria(R) {
    const geo = R(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('aMov', new THREE.Float32BufferAttribute(this.mov, 4));
    geo.setAttribute('aTipo', new THREE.Float32BufferAttribute(this.tipo, 1));
    geo.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    const y0 = Float32Array.from(this.pos.filter((_, i) => i % 3 === 1));
    const anc = Float32Array.from(this.anc);
    geo.userData.applicaQuota = (Q, reg) => {
      const pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const ax = anc[i * 2], az = anc[i * 2 + 1];
        pa.setY(i, y0[i] + (Number.isNaN(ax) ? 0 : quotaIn(Q, reg, ax, az)));
      }
      pa.needsUpdate = true;
      geo.computeBoundingSphere();
    };
    return geo;
  }
}

// Materiale dei livelli dipinti (archi del fondale) con le animazioni periodiche: tremolio [forza, q0, q1, frequenza]
// (aria calda sopra la sabbia, sotto la quota q0…q1); ondeggia [forza, quota da cui parte, giri nel periodo, scala].
function materialeDipinto(R, mappa, tempo, pronto, o = {}) {
  const defines = {};
  if (o.tremolio) defines.TREMOLIO = 1;
  if (o.ondeggia) defines.ONDEGGIA = 1;
  return R(new THREE.ShaderMaterial({
    defines,
    uniforms: {
      tMappa: { value: mappa }, uTempo: tempo, uPronto: pronto,
      uTremolio: { value: new THREE.Vector4(...(o.tremolio ?? [0, 0, 0, 0])) },
      uOndeggia: { value: new THREE.Vector4(...(o.ondeggia ?? [0, 0, 0, 0])) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vMondo;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tMappa;
      uniform float uTempo, uPronto;
      uniform vec4 uTremolio, uOndeggia;
      varying vec2 vUv;
      varying vec3 vMondo;
      ${GLSL_TEMPO}
      void main() {
        vec2 uv = vUv;
        #ifdef TREMOLIO
          float k = 1.0 - smoothstep(uTremolio.y, uTremolio.z, vMondo.y);
          float ond = sin(uTempo * W(1203.0) + vMondo.y * uTremolio.w + sin(vMondo.x * 0.11 + uTempo * W(248.0)) * 2.0)
                    + 0.5 * sin(uTempo * W(1853.0) - vMondo.y * uTremolio.w * 1.9 + vMondo.x * 0.05);
          uv.x += ond * uTremolio.x * k;
          uv.y += sin(uTempo * W(783.0) + vMondo.x * 0.21) * uTremolio.x * 0.6 * k;
        #endif
        #ifdef ONDEGGIA
          float h = smoothstep(uOndeggia.y, uOndeggia.y + 8.0, vMondo.y);
          uv.x += (sin(uTempo * W(uOndeggia.z) + vMondo.y * uOndeggia.w + vMondo.x * 0.07) * 0.7
                 + sin(uTempo * W(uOndeggia.z * 2.0 + 1.0) + vMondo.x * 0.31) * 0.3) * uOndeggia.x * h;
        #endif
        vec4 t = texture2D(tMappa, uv);
        float a = t.a * uPronto;
        if (a < 0.003) discard;
        gl_FragColor = vec4(t.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
}
// Livello dipinto su un arco di cilindro (centro in x 0, z ZC): r raggio, y0..y1 quote (come in arene_voidrise2).
function creaArcoDipinto(R, mappa, tempo, pronto, o) {
  const n = o.segmenti ?? 128;
  const pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= n; i++) {
    const th = -TH_MAX + (2 * TH_MAX * i) / n, u = uDaTheta(th);
    const x = Math.sin(th * GR) * o.r, z = ZC - Math.cos(th * GR) * o.r;
    pos.set([x, o.y0, z, x, o.y1, z], i * 6);
    uv.set([u, 0, u, 1], i * 4);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, materialeDipinto(R, mappa, tempo, pronto, o));
  m.name = o.nome; m.renderOrder = o.ordine; m.frustumCulled = false;
  return m;
}

// =============================================================================================
// Particelle con moto periodico (sabbia, pulviscolo, lucciole, foglie): scatola [min, taglia]; ogni particella va a
// velocità 'taglia × k / PERIODO' con k intero (al giro del periodo torna dov'era) e oscilla. uSposta (vento a folate,
// integrato in JS) si riavvolge di 4 scatole: i moltiplicatori sono quarti. allunga: stira il quadratino lungo x
// (la sabbia portata dal vento). forma 0: disco morbido; 1: lucciola (nucleo e alone).
// =============================================================================================
function creaParticelle2(R, o) {
  const n = o.n;
  const rnd = casuale(o.seme ?? 1);
  const semi = new Float32Array(n * 4);
  for (let i = 0; i < semi.length; i++) semi[i] = rnd();
  const geo = geometriaQuadratini(R, n, [['aSeme', 4, semi]]);
  const uni = {
    uTempo: o.tempo, uSposta: { value: new THREE.Vector3() }, uOpacita: { value: o.opacita ?? 1 }, uAllunga: { value: o.allunga ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) },
    uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
    uLampeggio: { value: o.lampeggio ?? 0 },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uOpacita, uAllunga, uLampeggio;
      uniform vec3 uSposta, uMin, uTaglia, uVel, uOscilla;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        vec3 k = floor(uVel * (1.0 + 2.0 * aSeme.yzw) + 0.5);
        vec3 p = uMin + aSeme.xyz * uTaglia + uTaglia * k * (uTempo / 1200.0);
        p += uSposta * (floor(aSeme.w * 4.0) + 3.0) * 0.25;
        p += uOscilla * vec3(sin(uTempo * W(150.0 + floor(aSeme.y * 60.0)) + f), sin(uTempo * W(110.0 + floor(aSeme.z * 50.0)) + f * 1.7), sin(uTempo * W(90.0 + floor(aSeme.x * 40.0)) + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        vec3 b = smoothstep(vec3(0.0), vec3(0.06), q) * (1.0 - smoothstep(vec3(0.94), vec3(1.0), q));
        vAlfa = b.x * b.y * b.z * uOpacita * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        if (uLampeggio > 0.0) {
          float l = 0.5 + 0.5 * sin(uTempo * W(floor(60.0 + aSeme.z * 120.0)) + f * 3.0);
          vAlfa *= smoothstep(0.25, 0.9, l);
        }
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec2 v = position.xy * s;
        v.x *= uAllunga;
        mv.xy += v;
        vAlfa *= smoothstep(1.5, 4.0, -mv.z);   // non coprono l'obiettivo
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        vec2 q = vUv - 0.5;
        float d = length(q) * 2.0;
        #if FORMA == 1
          float a = pow(max(0.0, 1.0 - d), 2.2) * 0.75 + (1.0 - smoothstep(0.05, 0.16, d));
        #else
          float a = pow(max(0.0, 1.0 - d), 1.6);
        #endif
        a *= vAlfa;
        if (a < 0.01) discard;
        vec3 c = mix(uColore, uColore2, vMisto);
        gl_FragColor = vec4(c, min(a, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
    blending: o.additivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.ordine ?? 3;
  mesh.name = o.nome ?? 'particelle';
  mesh.userData.u = uni;
  return mesh;
}

// Veli di nebbia e di sabbia: banchi verticali con la cima ondulata, scorrimenti periodici.
// strati: { x, y, z, w, h, colore, alfa, vel (giri della texture del rumore nel periodo, intero), scala, seme, ry, basso, cima }
function creaVeli2(R, strati, tempo, nome, ordine = 1) {
  const pos = [], uv = [], dati = [], dati2 = [], col = [], idx = [];
  for (const s of [...strati].sort((a, b) => a.z - b.z)) {
    const b = pos.length / 3;
    const ry = s.ry ?? 0, cx = Math.cos(ry), sx = Math.sin(ry);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * s.w;
      pos.push(s.x + lx * cx, s.y + v * s.h, s.z - lx * sx);
      uv.push(u, v);
      dati.push(s.alfa, Math.round(s.vel ?? 3), s.scala ?? 0.05, s.seme ?? 0);
      dati2.push(s.basso ?? 0, s.cima ?? 0.45);
      _c.set(s.colore);
      col.push(_c.r, _c.g, _c.b);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 4));
  geo.setAttribute('aDati2', new THREE.Float32BufferAttribute(dati2, 2));
  geo.setAttribute('aColore', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const uni = { uTempo: tempo, uForza: { value: 1 }, tRumore: { value: texturaRumore() } };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec4 aDati; attribute vec2 aDati2; attribute vec3 aColore;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      void main() {
        vUv = uv; vDati = aDati; vDati2 = aDati2; vColore = aColore;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vX = w.x;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo, uForza;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        float x = vX * vDati.z + vDati.w * 17.0;
        float cima = vDati2.y + 0.3 * (fbmT(vec2(x * 0.55 + uTempo * S(8.0 * vDati.y), vDati.w * 3.1 + uTempo * S(16.0))) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.32, cima + 0.04, vUv.y);
        a *= 0.5 + 0.5 * fbmT2(vec2(x * 1.6 + uTempo * S(16.0 * vDati.y), vUv.y * 2.4 - uTempo * S(24.0) + vDati.w));
        a *= smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        if (vDati2.x > 0.0) a *= smoothstep(0.0, vDati2.x, vUv.y);
        a *= vDati.x * uForza;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColore, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = nome; m.renderOrder = ordine; m.frustumCulled = false;
  m.userData.u = uni;
  return m;
}

// I colori scritti negli shader come sRGB: lin() li porta nello spazio lineare del renderer.
const GLSL_LIN = /* glsl */`
  vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }`;
// Rumore proiettato sui tre piani (pesato con la normale) e rilievo da una quota (derivate dello schermo).
const GLSL_TRI = /* glsl */`
  vec3 tri3(vec3 p, vec3 w, float s) {
    return texture2D(tRumore, p.zy * (s * 0.125)).rgb * w.x + texture2D(tRumore, (p.xz * s + 1.7) * 0.125).rgb * w.y
         + texture2D(tRumore, (p.xy * s + 3.1) * 0.125).rgb * w.z;
  }
  vec3 rilievo(vec3 p, vec3 n, float h) {
    vec3 dpx = dFdx(p), dpy = dFdy(p);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - gr);
  }`;

// =============================================================================================
// DESERTO — «Dune dell'Arco Rosso»
// Tramonto viola e pesca, il sole basso dietro la scena un poco a sinistra; a sinistra le montagne e la grande duna,
// a destra l'immenso arco di arenaria (ora modellato: strati, cenge, giunti, la luce radente sui fianchi). Vicino:
// torri, pinnacoli e piccoli altipiani di arenaria erosa che fanno da cornice ai lati, coi blocchi crollati al piede,
// lastre e sassi, cespugli secchi che tremano nel vento, colonne spezzate mezze sepolte in mezzo alla piana, lo
// scheletro di una bestia enorme; la sabbia ha le increspature del vento, dune basse, una pista di zampe e le ombre
// lunghe di tutto quello che sta in piedi.
// Animazioni: folate che sollevano la sabbia (strisce sul terreno, granelli, sbuffi, veli), creste che fumano,
// avvoltoi che girano sopra l'arco, nuvole che scorrono, raggi del sole e prime stelle che tremano, aria calda che
// tremola sulle montagne.
// =============================================================================================
const DS = {
  lontano: { r: 330, y0: -6, y1: 70 },
  suolo: [-130, 130, -210, 40],
  arcoZ: -80,
  ombra: [-48, -86, 96, 94],          // la mappa delle ombre lunghe: x0, z0, larghezza, profondità (m)
};
const DS_TAN_OMBRA = 0.15;            // il sole delle ombre è più basso di quello della luce (8,5° sull'orizzonte): ombre
                                      // lunghissime che vengono verso di noi a ventaglio dal sole, come la luce; quelle delle
                                      // colonne e dei cespugli in mezzo alla piana arrivano fin davanti ai lottatori
const DS_RAFFICA = 23;                // fase delle folate (negli scatti di prova passa una folata media)

// ---- La luce del tramonto, comune a rocce, cespugli e ossa ----
// Il sole è basso dietro la scena (yaw -4,6°): a destra del sole la luce arriva da sinistra, a sinistra da destra
// (come nel dipinto di prima), alzata perché le facce in su la prendano; il controluce accende i fianchi verso il sole.
// Le facce verso di noi restano nell'ombra viola-bruna (come nella miniatura): solo cielo e rimbalzo della sabbia.
const GLSL_CHIAVE_DS = /* glsl */`
  vec3 chiaveDS(vec3 p) {
    float xs = -(14.0 - p.z) * 0.0805;
    float lato = -tanh((p.x - xs) / 30.0);
    return normalize(vec3(-0.04 + lato * 0.85, 0.42, -0.55));
  }`;
const GLSL_LUCE_DS = /* glsl */`
  ${GLSL_CHIAVE_DS}
  vec3 luceDS(vec3 alb, vec3 n, vec3 n0, vec3 v, vec3 p, float ao) {
    vec3 L = chiaveDS(p);
    float nk = dot(n, L);
    vec3 c = alb * (${col3('#ffb98a', 1.4)} * smoothstep(-0.2, 0.75, nk) * (0.4 + 0.6 * ao)
                  + ${col3('#75659c', 0.95)} * (0.5 + 0.5 * n.y) * ao
                  + ${col3('#b8705e', 0.45)} * smoothstep(0.2, -0.9, n.y)
                  + ${col3('#8f6478', 0.16)} * max(n.z, 0.0) * ao);
    vec3 Lr = normalize(vec3(L.x * 0.9, 0.12, -0.8));
    // il controluce sui fianchi verso il sole: largo e morbido; dove il fianco gira sotto il pixel (sagome tonde, a filo
    // di vista) si spegne, se no resta una riga di un pixel a scalini
    float nv = max(dot(n0, v), 0.0);
    float rim = pow(1.0 - nv, 1.8) * smoothstep(-0.05, 0.55, dot(n0, Lr)) * (1.0 - smoothstep(0.55, 0.95, n0.y))
              * (1.0 - smoothstep(0.05, 0.18, fwidth(nv)));
    c += (alb * 0.6 + ${col3('#ff9f66', 0.25)}) * ${col3('#ffb07a')} * rim * 1.3;
    return c;
  }`;
// La foschia, per vertice (nel vertex shader): il colore dell'orizzonte nella direzione di vista, un poco verso il viola
// delle montagne, e quanto ne entra.
const GLSL_FOSCHIA_VS = /* glsl */`
  uniform sampler2D tCielo;
  uniform float uPronto;
  vec4 foschiaV(vec3 w) {
    vec3 dv = w - cameraPosition;
    float dist = length(dv);
    float yaw = atan(dv.x, -dv.z);
    vec3 o = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (1.5 + 12.0) / 90.0)).rgb;
    o = mix(mix(${col3('#d6a08f')}, o, uPronto), ${col3('#a08aa0')}, 0.35);
    float f = (1.0 - exp(-max(dist - 25.0, 0.0) / 300.0)) * 0.85;
    f = max(f, smoothstep(30.0, 90.0, dist) * (0.05 + 0.42 * smoothstep(9.0, -3.0, w.y)));
    return vec4(o, clamp(f, 0.0, 0.88));
  }`;
function chiaveDS(x, z) {
  const xs = -(14 - z) * 0.0805, lato = -Math.tanh((x - xs) / 30);
  return new THREE.Vector3(-0.04 + lato * 0.85, 0.42, -0.55).normalize();
}

// ---- Gli strati dell'arenaria: la stessa funzione nel JS (rilievo dell'arco) e negli shader (colori) ----
// Banchi spessi in media 3 m ma molto diversi tra loro (da un metro e mezzo a più di dieci), come l'arenaria vera.
const DS_PASSO = 3.0;
const capaDS = (x, y) => {
  const s = (y + 0.035 * x + 1.1 * Math.sin(0.045 * x + 1.3)) / DS_PASSO;
  return s + 0.22 * Math.sin(1.7 * s + 0.4) + 0.14 * Math.sin(3.1 * s + 2.0);
};
const DS_DUR = (k) => hash(k * 7.13 + 1.7);       // durezza dello strato k (i duri sporgono in cenge)
const DS_TONO = (k) => hash(k * 3.71 + 9.2);

// ---- L'arco: sagoma ricalcata dalla miniatura di Denis (le linee di DS_ARCO_* in dipingi.py, portate sul piano
// z = -80, in metri): pilastro a sinistra, campata, gamba a destra; DS_INN è il vano ----
const DS_EST = [[3.5, -3.7], [4.2, 2.4], [4.8, 6.2], [5.5, 9.8], [6.4, 13.2], [7.0, 16.5], [6.8, 19.1], [5.9, 21.1], [5.6, 23.1], [6.2, 24.8],
  [7.7, 25.5], [9.6, 25.9], [11.2, 27.2], [13.3, 28.1], [16.6, 28.1], [18.7, 27.3], [20.2, 26.1], [20.7, 24.7], [21.7, 23.7], [22.8, 23.3],
  [24.5, 23.9], [26.3, 24.8], [27.7, 25.9], [29.2, 27.0], [31.3, 28.1], [33.6, 29.3], [36.4, 30.5], [39.2, 31.7], [42.9, 33.1], [46.5, 34.1],
  [52.0, 35.0], [57.6, 35.1], [62.1, 34.4], [66.1, 32.1], [68.7, 27.5], [70.4, 20.2], [71.1, 11.8], [70.8, 3.4], [70.3, -5.2], [63.1, -7.1], [5.8, -7.1]];
const DS_INN = [[30.9, -10.0], [30.5, -1.4], [30.1, 3.4], [30.0, 7.0], [30.3, 10.7], [30.0, 14.1], [30.9, 16.9], [32.3, 19.5], [33.9, 21.3], [36.4, 22.5],
  [39.6, 23.0], [42.5, 22.7], [45.4, 21.2], [48.2, 19.0], [50.5, 16.2], [51.9, 13.5], [52.5, 10.9], [53.4, 7.2], [54.1, 2.4], [55.3, -2.3], [56.6, -10.0]];
// i giunti verticali (le crepe del dipinto): x, da y, a y, profondità, mezza larghezza, salto del pannello a destra.
// Pochi e disuguali: una fessura grande nel pilastro (come nella miniatura), due più corte, una sola in basso.
const DS_GIUNTI = [
  [6.4, 9, 30, 0.7, 0.4, 0.15], [10.7, -6, 27, 1.5, 0.6, -0.35], [16.3, -6, 33, 1.8, 0.7, 0.45], [19.9, -6, 13, 0.8, 0.4, -0.2],
  [57.6, -6, 23, 1.3, 0.55, -0.3], [64.9, 4, 31, 0.9, 0.45, 0.25],
];
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
// distanza col segno dal contorno (positiva dentro)
function distPoligono(P, x, y) {
  let d = Infinity, dentro = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    d = Math.min(d, distSeg(x, y, xi, yi, xj, yj));
  }
  return dentro ? d : -d;
}
// rilievo della faccia (metri verso di noi) e spostamento del contorno: cenge degli strati duri, incavi dei teneri,
// giunti tra gli strati, giunti verticali con i pannelli sfalsati, sulla campata le sfoglie che seguono la curva
function rilievoArcoDS(x, y, d, giunti) {
  const u = capaDS(x, y), k = Math.floor(u), t = u - k;
  const dur = DS_DUR(k);
  const bt = Math.min(t, 1 - t);
  const strato = dur > 0.5 ? (0.3 + 0.7 * (dur - 0.5)) * ss(0, 0.22, bt) : -(0.5 - dur) * Math.sin(PI * t);
  const giuntoS = Math.exp(-(((bt * DS_PASSO) / 0.16) ** 2));
  let solco = 0, salto = 0, tacca = 0;
  for (let i = 0; i < DS_GIUNTI.length; i++) {
    const [, ya, yb, pr, w, sl] = DS_GIUNTI[i];
    const dx = x - giunti[i];
    const lungo = ss(ya - 2, ya + 1, y) * ss(yb + 2, yb - 3, y);
    if (lungo <= 0) continue;
    salto += sl * (ss(-1.5 * w, 1.5 * w, dx) - ss(2.5, 7.5, dx)) * lungo;
    if (Math.abs(dx) < 4 * w) { const g = Math.exp(-((dx / w) ** 2)) * lungo; solco += pr * g; tacca += g; }
  }
  const span = ss(22, 30, x) * ss(60, 54, x) * ss(12, 16, y);
  if (span > 0) {
    for (let q = 0; q < 3; q++) {
      const dd = [1.6, 3.8, 6.3][q], nn = (fbm3(x * 0.08, y * 0.08, 30 + q) - 0.5) * 0.8;
      solco += 0.55 * Math.exp(-(((d - dd - nn) / 0.32) ** 2)) * span;
    }
  }
  const ru = (fbm3(x * 0.28, y * 0.28, 1.7) - 0.5) * 0.9 + (fbm3(x * 1.1, y * 1.1, 5.3) - 0.5) * 0.25;
  // le scanalature verticali lasciate dall'acqua che cola: larghe un paio di metri, lunghe decine
  const flute = (fbm3(x * 0.42, y * 0.035, 12.7) - 0.5) * 1.2 * ss(-6, 2, y);
  return {
    rel: strato - 0.25 * giuntoS + salto - solco + ru + flute,
    bordo: 0.55 * strato - 0.25 * giuntoS - 0.6 * tacca + (fbm3(x * 0.15, y * 0.15, 9.1) - 0.5) * 0.9,
  };
}
// La geometria dell'arco: griglia sul piano (passo 40 cm), contorno con i quadrati che marciano sulla distanza
// modulata; davanti la faccia gonfia verso di noi (spessore 5-8 m, spigoli arrotondati), dal contorno una fascia
// che va indietro di 9 m (i fianchi). Torna i dati per vertice (posizione, normale lisciata, dati) e gli indici.
function geometriaArcoDS() {
  const H = 0.4, X0 = 1.0, X1 = 74.0, Y0 = -8.8, Y1 = 37.2, Z0 = DS.arcoZ;
  const nx = Math.round((X1 - X0) / H), ny = Math.round((Y1 - Y0) / H), nxp = nx + 1;
  const N = nxp * (ny + 1);
  const Dm = new Float32Array(N), Zf = new Float32Array(N), Rel = new Float32Array(N), Tn = new Float32Array(N);
  const prof = (s) => 1 - Math.pow(1 - clamp(s / 2.6, 0, 1), 2.4);
  const giunti = new Float32Array(DS_GIUNTI.length);
  for (let j = 0; j <= ny; j++) {
    const y = Y0 + j * H;
    DS_GIUNTI.forEach(([xc], i) => { giunti[i] = xc + (fbm3(xc * 0.3, y * 0.07, i * 1.7) - 0.5) * 2.2 + Math.sin(y * 0.21 + i) * 0.25; });
    for (let i = 0; i <= nx; i++) {
      const x = X0 + i * H, k = j * nxp + i;
      const d = Math.min(distPoligono(DS_EST, x, y), -distPoligono(DS_INN, x, y));
      if (d < -2.5) { Dm[k] = d; continue; }
      const r = rilievoArcoDS(x, y, d, giunti);
      const dm = d + r.bordo;
      Dm[k] = dm;
      Rel[k] = r.rel;
      const spess = (5.0 + 3.0 * ss(30, 16, x) + 1.5 * ss(50, 62, x)) * (1 + 0.3 * ss(8, -5, y));
      Zf[k] = Z0 + spess * prof(dm) + r.rel * ss(0.2, 2.2, dm);
      Tn[k] = fbm3(x * 0.05, y * 0.05, 4.4);
    }
  }
  const pos = [], dat = [], idx = [];
  const nodo = new Int32Array(N).fill(-1);
  const latoH = new Int32Array(nx * (ny + 1)).fill(-1), latoV = new Int32Array(nxp * ny).fill(-1);
  const retro = new Map();
  const vN = (i, j) => {
    const k = j * nxp + i;
    if (nodo[k] < 0) {
      nodo[k] = pos.length / 3;
      const y = Y0 + j * H;
      pos.push(X0 + i * H, y, Zf[k]);
      const media = ((Rel[k - 2] ?? 0) + (Rel[k + 2] ?? 0) + (Rel[k - 2 * nxp] ?? 0) + (Rel[k + 2 * nxp] ?? 0)) / 4;
      const ao = clamp(1 - 0.75 * Math.max(0, media - Rel[k]), 0.4, 1) * (0.72 + 0.28 * ss(0, 2.0, Dm[k]));
      dat.push(0, y - 5.5, Tn[k], ao);
    }
    return nodo[k];
  };
  const vE = (ia, ja, ib, jb) => {
    let arr, key;
    if (ja === jb) { arr = latoH; key = ja * nx + Math.min(ia, ib); } else { arr = latoV; key = Math.min(ja, jb) * nxp + ia; }
    if (arr[key] < 0) {
      const ka = ja * nxp + ia, kb = jb * nxp + ib;
      const t = Dm[ka] / (Dm[ka] - Dm[kb]);
      const x = X0 + (ia + (ib - ia) * t) * H, y = Y0 + (ja + (jb - ja) * t) * H;
      arr[key] = pos.length / 3;
      pos.push(x, y, Z0);
      dat.push(0, y - 5.5, fbm3(x * 0.05, y * 0.05, 4.4), 0.72);
    }
    return arr[key];
  };
  const vR = (e) => {
    if (!retro.has(e)) {
      retro.set(e, pos.length / 3);
      pos.push(pos[e * 3], pos[e * 3 + 1], Z0 - 9);
      dat.push(0, pos[e * 3 + 1] - 5.5, dat[e * 4 + 2], 0.6);
    }
    return retro.get(e);
  };
  const bordo = [];
  const C = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const V = C.map(([a, b]) => Dm[(j + b) * nxp + i + a]);
    const den = V.map((v) => v > 0);
    const nin = den.filter(Boolean).length;
    if (nin === 0) continue;
    const ang = (q) => vN(i + C[q % 4][0], j + C[q % 4][1]);
    const lato = (q) => { const a = C[q % 4], b = C[(q + 1) % 4]; return vE(i + a[0], j + a[1], i + b[0], j + b[1]); };
    if (nin === 4) { const a = ang(0), b = ang(1), c = ang(2), d = ang(3); idx.push(a, b, c, a, c, d); continue; }
    if (nin === 2 && den[0] === den[2]) {                // sella: due angoli opposti dentro
      const q0 = den[0] ? 0 : 1;
      if ((V[0] + V[1] + V[2] + V[3]) / 4 > 0) {
        const poly = [ang(q0), lato(q0), lato(q0 + 1), ang(q0 + 2), lato(q0 + 2), lato(q0 + 3)];
        for (let q = 1; q < poly.length - 1; q++) idx.push(poly[0], poly[q], poly[q + 1]);
        bordo.push([poly[1], poly[2]], [poly[4], poly[5]]);
      } else {
        for (const q of [q0, q0 + 2]) { const a = ang(q), e1 = lato(q), e2 = lato(q + 3); idx.push(a, e1, e2); bordo.push([e1, e2]); }
      }
      continue;
    }
    const poly = [], tipo = [];
    for (let q = 0; q < 4; q++) {
      if (den[q]) { poly.push(ang(q)); tipo.push(0); }
      if (den[q] !== den[(q + 1) % 4]) { poly.push(lato(q)); tipo.push(1); }
    }
    for (let q = 1; q < poly.length - 1; q++) idx.push(poly[0], poly[q], poly[q + 1]);
    for (let q = 0; q < poly.length; q++) { const r = (q + 1) % poly.length; if (tipo[q] && tipo[r]) bordo.push([poly[q], poly[r]]); }
  }
  // i fianchi: dal contorno indietro (dentro a sinistra del segmento: fuori a destra)
  for (const [e1, e2] of bordo) { const b1 = vR(e1), b2 = vR(e2); idx.push(e1, b2, e2, e1, b1, b2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = Array.from(g.attributes.normal.array);
  g.dispose();
  return { pos, nor, idx, dat };
}

// ---- Poligoni convessi per i contorni delle rocce (dal Faro della Tempesta) ----
function scafo2D(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
function areaPoligono(P) {
  let a = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
function tagliaPoligono(P, o, nrm) {
  const out = [], s = P.map(([x, z]) => (x - o[0]) * nrm[0] + (z - o[1]) * nrm[1]);
  for (let i = 0; i < P.length; i++) {
    const j = (i + 1) % P.length;
    if (s[i] <= 0) out.push(P[i]);
    if ((s[i] < 0 && s[j] > 0) || (s[i] > 0 && s[j] < 0)) {
      const t = s[i] / (s[i] - s[j]);
      out.push([P[i][0] + (P[j][0] - P[i][0]) * t, P[i][1] + (P[j][1] - P[i][1]) * t]);
    }
  }
  return out;
}
function poligono(rnd, n, a, b, rot, cx, cz, tagli = 1 + Math.floor(rnd() * 2)) {
  const pts = [], f0 = rnd() * PI * 2, c = Math.cos(rot), s = Math.sin(rot);
  const mondo = (x, z) => [cx + x * c + z * s, cz - x * s + z * c];
  for (let k = 0; k < n; k++) {
    const t = f0 + ((k + (rnd() - 0.5) * 0.9) / n) * PI * 2, r = 0.8 + rnd() * 0.28;
    pts.push(mondo(Math.cos(t) * a * r, Math.sin(t) * b * r));
  }
  let P = scafo2D(pts);
  for (let k = 0; k < tagli; k++) {
    const t = rnd() * PI * 2, h = Math.hypot(a * Math.cos(t), b * Math.sin(t)) * (0.68 + rnd() * 0.18);
    const o = mondo(Math.cos(t) * h, Math.sin(t) * h), nn = [Math.cos(t) * c + Math.sin(t) * s, -Math.cos(t) * s + Math.sin(t) * c];
    const Q = tagliaPoligono(P, o, nn);
    if (Q.length >= 3 && areaPoligono(Q) > 0.62 * areaPoligono(P)) P = Q;
  }
  return P;
}
// ---- Rocce d'arenaria scolpite in una superficie sola ----
// Una torre (o un cumulo basso) è una pila di anelli attorno a un contorno a lobi: ogni banco tenero rientra con una
// gola tonda, i duri restano larghi e fanno da cengia, la sagoma si stringe salendo e si piega un poco, la cima si
// chiude arrotondata; sui fianchi le scanalature verticali dell'acqua. I banchi della forma e quelli del colore sono
// gli stessi: per vertice passa la coordinata del banco (indice + frazione) e lo shader ne fa colori, giunti e lamine.
// T (indicizzata): { pos, dat [parte = 1, quota sul terreno, banco, ao], anc, idx, ancora }
function normaliLisce(pos, idx) {
  const nor = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const v of [a, b, c]) { nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
  return nor;
}
// [x, z, cima, mezza larghezza x, mezza larghezza z, rotazione, banchi, seme, tipo]
// Il tipo decide la sagoma: 'torre' (teste spaccate di altezze molto diverse, si stringe salendo, falda di detriti al
// piede), 'mesa' (piccolo altipiano: parete dritta sotto la cengia del cappello, falda larga e concava), 'pinnacolo'
// (snello: piedistallo, collo scavato, cappello più largo), 'cumulo' (basso, la base scavata dal vento a fungo).
// Fessure verticali mordono il contorno e si aprono salendo: nessun lato resta dritto.
// La pianta è un poligono di giunti con gli spigoli appena consumati (minimo morbido delle distanze dai lati). In alto
// la roccia è spaccata in teste: colonne di altezze diverse separate da giunti verticali che l'erosione ha aperto a
// fessura dall'alto; ogni testa ha il labbro tondo e la cima un poco storta. I banchi teneri rientrano (di più dove il
// vento morde), i duri restano larghi e salendo si ritirano a gradini; sui fianchi le scanalature verticali dell'acqua,
// a spigolo; al piede la sabbia portata dal vento sale a scivolo (lo shader la dipinge e la sfuma nel terreno).
function torreArenaria(T, [x, z, cima, sx, sz, ry, ns, seme, tipo = 'torre']) {
  const rnd = casuale(seme);
  const fino = z > -36, grande = fino && cima > 3;
  const n = grande ? 40 : fino ? 30 : 16, B = -1.5;
  const P = poligono(rnd, 6 + Math.floor(rnd() * 3), sx, sz, ry, 0, 0);
  const lati = P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l, (dz / l) * a[0] + (-dx / l) * a[1]];
  });
  const kk = 0.035 * Math.min(sx, sz);
  const pianta = (th) => {
    const ux = Math.cos(th), uz = Math.sin(th);
    let s = 0;
    for (const [nx, nz, d] of lati) { const c = nx * ux + nz * uz; if (c > 1e-4) s += Math.exp(-d / c / kk); }
    return -kk * Math.log(s);
  };
  const Rm = 0.5 * (sx + sz);
  // i banchi: il primo e l'ultimo duri; la durezza è quella della tabella dello shader (kb + s)
  let kb = Math.floor(rnd() * 24);
  for (let k = 0; k < 30; k++, kb = (kb + 1) % 30) if (DS_DUR(kb) > 0.5 && DS_DUR(kb + ns - 1) > 0.5) break;
  const pesi = Array.from({ length: ns }, () => 0.6 + rnd() * 0.9);
  const tot = pesi.reduce((a, b) => a + b, 0);
  let acc = 0;
  const lim = [B, ...pesi.map((p) => B + ((acc += p) / tot) * (cima - B))];
  // i banchi duri restano quasi dritti (niente cuscini), i teneri rientrano
  const gola = Array.from({ length: ns }, (_, s) => (DS_DUR(kb + s) > 0.5 ? -0.01 - rnd() * 0.02 : 0.12 + rnd() * 0.13));
  const gradino = [1];
  for (let s = 1; s < ns; s++) gradino.push(gradino[s - 1] * (DS_DUR(kb + s) > 0.5 && rnd() < 0.75 ? 0.85 + rnd() * 0.09 : 0.97));
  const varia = Array.from({ length: ns }, () => [rnd() * PI * 2, 0.03 + rnd() * 0.05, 2 + Math.floor(rnd() * 3)]);
  const banco = (y) => {                 // [indice, frazione] del banco alla quota y
    let s = 0;
    while (s < ns - 1 && y >= lim[s + 1]) s++;
    return [s, clamp((y - lim[s]) / (lim[s + 1] - lim[s]), 0, 1)];
  };
  const inclX = (rnd() - 0.5) * 0.1 * sx, inclZ = (rnd() - 0.5) * 0.1 * sz;
  const ph = rnd() * 30;
  // le fessure verticali: rientranze strette del contorno, più aperte in alto
  // (torri e mesa: giunti profondi che spaccano la massa e intaccano il contorno della cima)
  const fess = Array.from({ length: tipo === 'cumulo' ? 1 : 1 + Math.floor(rnd() * 2.5) },
    () => [rnd() * PI * 2, 0.09 + rnd() * 0.05, (tipo === 'mesa' || tipo === 'torre' ? 0.1 + rnd() * 0.1 : 0.05 + rnd() * 0.06)]);
  const nfl = Math.max(5, Math.round(Rm * 2.4));
  const solco = (th, y) => tipo === 'cumulo' ? 0 : Math.pow(0.5 + 0.5 * Math.cos(th * nfl + 2.2 * fbm3(Math.cos(th) * 1.3 + ph, Math.sin(th) * 1.3, y * 0.08, 1)), 4);
  const fessura = (th, h) => {
    let k = 1;
    for (const [c, w, d] of fess) { const a = Math.abs((((th - c) % (2 * PI)) + 3 * PI) % (2 * PI) - PI); k -= d * (0.35 + 0.65 * h) * Math.exp(-((a / w) ** 2)); }
    return k;
  };
  // la sagoma del tipo: la falda di detriti (concava, larga al piede), il restringersi salendo, collo e cappello
  const yt = { mesa: 0.25, torre: 0.16, pinnacolo: 0.16, cumulo: 0 }[tipo] * cima;
  const falda = { mesa: 0.27, torre: 0.15, pinnacolo: 0.28, cumulo: 0 }[tipo];
  const rastr = { mesa: 0.12, torre: 0.3, pinnacolo: 0.34, cumulo: 0.12 }[tipo];
  const profilo = (y) => {
    const h = clamp(y / cima, 0, 1);
    let k = 1 - rastr * h;
    if (y < yt) k *= 1 + falda * Math.pow((yt - y) / (yt - B), 1.6);
    if (tipo === 'pinnacolo') k *= 1 - 0.36 * Math.exp(-(((h - 0.6) / 0.14) ** 2)) + 0.22 * ss(0.76, 0.86, h);
    return k;
  };
  // la base scavata dal vento: una gola larga poco sopra la sabbia (sopra la falda, se c'è)
  const yv = Math.max(yt, 0) + 0.22 + 0.1 * cima, wv = 0.16 + 0.09 * cima;
  const kv = { mesa: 0.05, torre: 0.14, pinnacolo: 0.12, cumulo: 0.4 }[tipo];
  // le teste: settori di vertici con la loro altezza; sul primo vertice di ogni testa il giunto
  const nt = 1; rnd();
  const alta = Math.floor(rnd() * nt);
  const quote = Array.from({ length: nt }, (_, k) => (k === alta ? cima : cima * (tipo === 'mesa' ? 0.88 + rnd() * 0.08 : tipo === 'pinnacolo' ? 0.76 + rnd() * 0.1 : 0.55 + rnd() * 0.25)));
  const pesiT = Array.from({ length: nt }, () => 0.7 + rnd());
  const totT = pesiT.reduce((a, b) => a + b, 0);
  const inizi = [];
  acc = 0;
  for (const p of pesiT) { inizi.push(Math.round((acc / totT) * n)); acc += p; }
  const i0 = Math.floor(rnd() * n);
  const testa = new Int32Array(n), giunto = new Float32Array(n), H = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = (i - i0 + n) % n;
    let k = 0;
    while (k + 1 < nt && inizi[k + 1] <= o) k++;
    testa[i] = k;
  }
  const jd = cima * (tipo === 'torre' ? 0.2 + rnd() * 0.14 : 0.12 + rnd() * 0.1);
  if (nt > 1) for (const o of inizi) {
    const ib = (i0 + o) % n;
    giunto[ib] = 1;
    for (const d of [-1, 1]) { const j = (ib + d + n) % n; giunto[j] = Math.max(giunto[j], 0.35); }
  }
  // torri, mesa e cumuli hanno in cima lo spigolo vivo (la cima ha i suoi vertici: niente labbro tondo da pagnotta, e lo
  // spigolo lo liscia l'antialias); i pinnacoli il labbro tondo del cappello
  const vivo = tipo !== 'pinnacolo';
  const rc = vivo ? 0.03 : Math.min(0.2, (cima - B) * 0.08, Math.min(sx, sz) * 0.18);
  const hs = Math.min(0.8, cima * 0.4);                              // fin dove sale la sabbia al piede
  const hBassa = Math.max(0.4 * cima + 0.15, hs + rc + 0.12);       // nessuna testa scende sotto (né nello scivolo)
  // la cima storta (le torri molto: un lato crollato più in basso) e per le torri a sella: due corna e due tacche; mai
  // più di quanto la larghezza regge (le torri strette finirebbero in un ago)
  const kS = { torre: 0.09 + rnd() * 0.07, mesa: 0.03 + rnd() * 0.03, cumulo: 0.07 + rnd() * 0.06 }[tipo];
  const storta = Math.min(vivo ? cima * kS : (cima > 3 ? 0.05 : 0.12) * (0.4 + rnd() * 0.6) * Rm, Rm * 0.42,
    Math.max(0, (cima - hBassa) * 0.8)), thS = rnd() * PI * 2;
  const sella = tipo === 'torre' ? Math.min(cima * (0.05 + rnd() * 0.05), Rm * 0.22, Math.max(0, (cima - hBassa) * 0.4)) : 0, thQ = rnd() * PI;
  let hMin = Infinity, hMed = 0;
  for (let i = 0; i < n; i++) {
    const th = (i / n) * PI * 2, k = testa[i];
    let h = quote[k];
    if (giunto[i] >= 1) h = Math.min(quote[k], quote[(k + nt - 1) % nt]) - jd;
    else h -= jd * giunto[i];
    h += storta * Math.cos(th - thS) + sella * Math.cos(2 * (th - thQ)) + (fbm3(Math.cos(th) * 2 + ph, Math.sin(th) * 2, 3.3, 2) - 0.5) * 0.12 * Rm;
    H[i] = Math.max(h, hBassa);
    hMin = Math.min(hMin, H[i]); hMed += H[i] / n;
  }
  const sk = Rm * (fino ? 0.26 : 0.18);
  const pl = new Float32Array(n), er = new Float32Array(n * ns), sab = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const th = (i / n) * PI * 2, ca = Math.cos(th), sa = Math.sin(th);
    pl[i] = pianta(th);
    sab[i] = sk * (0.5 + 0.8 * fbm3(ca * 1.5 + ph, sa * 1.5, 7.7, 2));
    for (let s = 0; s < ns; s++) er[i * ns + s] = Math.max(0.1, 0.15 + 1.7 * fbm3(ca * 1.5 + ph, sa * 1.5, s * 0.9 + 4.1, 2) - 0.25);
  }
  // il raggio della parete alla quota y sulla colonna i, con l'ombra delle gole e il banco per lo shader
  const parete = (i, y) => {
    const th = (i / n) * PI * 2, ca = Math.cos(th), sa = Math.sin(th);
    const [s, t] = banco(y), h = clamp(y / cima, 0, 1);
    const sopra = ss(yt - 0.2, yt + 0.4, y);                     // sulla falda niente cenge né gole
    const g = gola[s] * Math.pow(Math.sin(PI * t), 0.45) * (gola[s] > 0 ? er[i * ns + s] : 1) * sopra;
    const [vf, va, vk] = varia[s];
    const fl = 2 * fbm3(ca * Rm * 0.32 + ph, sa * Rm * 0.32, y * 0.04 + 1.7, 2) - 1;
    const ru = 1 + va * Math.cos(vk * th + vf) + 0.16 * (Math.sqrt(fl * fl + 0.012) - 0.24);
    const vento = kv * Math.exp(-(((y - yv) / wv) ** 2)) * (0.6 + 0.8 * er[i * ns]);
    const jn = giunto[i] * 0.15 * ss(B + (H[i] - B) * 0.4, H[i] - rc, y);
    const so = solco(th, y) * sopra;
    const r = pl[i] * fessura(th, h) * profilo(y) * (1 - g) * (1 - vento) * gradino[s] * ru * (1 - jn) * (1 - 0.075 * so)
      + sab[i] * Math.pow(clamp((hs - y) / (hs + 0.7), 0, 1), 1.4);
    const fald = y < yt ? clamp((yt - y) / (yt - B), 0, 1) : 0;
    return [r, clamp(1 - Math.max(g, 0) * 2.4 - vento * 1.6, 0.45, 1) * (1 - 3 * jn) * (1 - 0.3 * so), kb + s + t, fald];
  };

  // le righe dei fianchi per la torre alta cima: quelle dei banchi più quelle dello scivolo di sabbia; sopra il perno
  // yp si stringono (o si allungano) per arrivare alla testa di ogni colonna
  const perBanco = grande ? 4 : fino ? 3 : 2;
  const yy = [];
  for (let s = 0; s < ns; s++) for (let q = 0; q < perBanco; q++) yy.push(lim[s] + ((lim[s + 1] - lim[s]) * q) / perBanco);
  for (const y of fino ? [-0.7, -0.3, 0.05, hs * 0.5, hs, yv - wv, yv, yv + wv] : [-0.35, hs * 0.6, yv]) yy.push(y);
  yy.sort((a, b) => a - b);
  const righe = [];
  for (const y of yy) if (y < cima - rc - 0.08 && (!righe.length || y - righe[righe.length - 1] > 0.1)) righe.push(y);
  righe.push(cima - rc);
  const y1 = cima - rc, yp = Math.min(hs + 0.1, (hMin - rc) * 0.6);
  const NC = fino ? 3 : 2;
  const base = T.pos.length / 3;
  const v = (X, Y, Z, bc, w) => { T.pos.push(X, Y, Z); T.dat.push(1, Y, bc, w); T.anc.push(T.ancora); };
  for (const yr of righe) for (let i = 0; i < n; i++) {
    const y = yr <= yp ? yr : yp + ((yr - yp) * (H[i] - rc - yp)) / (y1 - yp);
    const [r, ao, bc, fald] = parete(i, y);
    const th = (i / n) * PI * 2, h = clamp(y / cima, 0, 1), sabbia = Math.max(ss(hs + 0.05, hs - 0.4, y), 0.42 * fald);
    v(x + inclX * h * h + Math.cos(th) * r, y, z + inclZ * h * h + Math.sin(th) * r, bc, sabbia > 0 ? 1 + sabbia : ao);
  }
  // il labbro tondo e la cima di ogni testa (pinnacoli e cumuli: il cappello)
  if (!vivo) for (let q = 1; q <= NC + 1; q++) for (let i = 0; i < n; i++) {
    const yt = H[i] - rc, [rp] = parete(i, yt), bc = kb + ns - 0.5, th = (i / n) * PI * 2, h = clamp(H[i] / cima, 0, 1);
    let y, r;
    if (q <= NC) { const psi = (q / NC) * PI / 2; y = yt + rc * Math.sin(psi); r = rp - rc * (1 - Math.cos(psi)); }
    else {
      const k = testa[i], hq = giunto[i] >= 1 ? Math.min(quote[k], quote[(k + nt - 1) % nt]) : quote[k];
      y = Math.max(hq + storta * 0.55 * Math.cos(th - thS), hBassa) + 0.015 * Rm; r = 0.55 * (rp - rc);
    }
    v(x + inclX * h * h + Math.cos(th) * r, y, z + inclZ * h * h + Math.sin(th) * r, bc, 1);
  }
  const nr = righe.length + (vivo ? 0 : NC + 1);
  const hCen = nt > 1 ? hMed : quote[0];
  const hc = clamp(hCen / cima, 0, 1), cxT = x + inclX * hc * hc, czT = z + inclZ * hc * hc;
  // fianchi (contorno antiorario visto dall'alto con x a destra e z in su: fuori = destra della tangente)
  for (let a = 0; a < nr - 1; a++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = base + a * n, Bq = base + (a + 1) * n;
    T.idx.push(A + i, Bq + j, A + j, A + i, Bq + i, Bq + j);
  }
  const top = base + (nr - 1) * n, bcT = kb + ns - 0.5;
  if (!vivo) {
    const c = T.pos.length / 3;
    v(cxT, hCen + 0.02 * Rm, czT, bcT, 1);
    for (let i = 0; i < n; i++) T.idx.push(top + i, c, top + ((i + 1) % n));
  } else {
    // la cima con lo spigolo vivo: l'anello del bordo ripetuto coi suoi vertici, un anello dentro e il centro; la
    // superficie segue la cima storta, appena bombata
    const e0 = T.pos.length / 3;
    for (let i = 0; i < n; i++) { const k = (top + i) * 3; v(T.pos[k], T.pos[k + 1], T.pos[k + 2], bcT, 1); }
    const e1 = T.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const k = (top + i) * 3, X = T.pos[k], Y = T.pos[k + 1], Z = T.pos[k + 2];
      v(cxT + (X - cxT) * 0.6, Y + (hCen - Y) * 0.4 + 0.04 * Rm, czT + (Z - czT) * 0.6, bcT, 1);
    }
    const c = T.pos.length / 3;
    v(cxT, hCen + 0.06 * Rm, czT, bcT, 1);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.idx.push(e0 + i, e1 + j, e0 + j, e0 + i, e1 + i, e1 + j); }
    for (let i = 0; i < n; i++) T.idx.push(e1 + i, c, e1 + ((i + 1) % n));
  }
  // per chi ci posa sopra i blocchi: la quota della falda a una certa distanza dal centro
  return (X, Z) => {
    if (yt <= 0) return 0;
    const th = (Math.atan2(Z - z, X - x) + 2 * PI) % (2 * PI), i = Math.round((th / (2 * PI)) * n) % n;
    const rho = Math.hypot(X - x, Z - z) / Math.max(pl[i], 0.1);
    if (rho <= 1) return yt;
    return Math.max(0, yt - (yt - B) * Math.pow((rho - 1) / falda, 1 / 1.6));
  };
}
// L'icosaedro (12 vertici, 20 triangoli) e diviso una volta (42 vertici, 80 triangoli), indicizzati, facce verso fuori.
const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((p) => { const l = Math.hypot(...p); return p.map((c) => c / l); });
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const fuori = (VV, FF) => {
    for (const f of FF) {
      const [a, b, c] = f.map((i) => VV[i]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (nn[0] * (a[0] + b[0] + c[0]) + nn[1] * (a[1] + b[1] + c[1]) + nn[2] * (a[2] + b[2] + c[2]) < 0) { const s = f[1]; f[1] = f[2]; f[2] = s; }
    }
    return FF;
  };
  const V0 = V.map((p) => p.slice()), F0 = fuori(V0, F.map((f) => f.slice()));
  const mezzi = new Map();
  const mezzo = (a, b) => {
    const k = a < b ? a * 64 + b : b * 64 + a;
    if (!mezzi.has(k)) { const m = V[a].map((c, i) => c + V[b][i]), l = Math.hypot(...m); mezzi.set(k, V.push(m.map((c) => c / l)) - 1); }
    return mezzi.get(k);
  };
  const F1 = [];
  for (const [a, b, c] of F0) { const ab = mezzo(a, b), bc = mezzo(b, c), ca = mezzo(c, a); F1.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return { 0: { V: V0, F: F0.flat() }, 1: { V, F: fuori(V, F1).flat() } };
})();
// un ciottolo o un masso tondo: l'icosaedro gonfiato col rumore, schiacciato, il fondo piatto, mezzo sepolto
function ciottolo(T, rnd, x, z, r, alto = 0.6, sepolto = 0.3) {
  const { V, F } = ICO[r > 0.2 ? 1 : 0];
  const ph = rnd() * 40, ry = rnd() * PI * 2, cr = Math.cos(ry), sr = Math.sin(ry);
  const sx = 1 + rnd() * 0.5, banco = 20 + Math.floor(rnd() * 10) + 0.5, base = T.pos.length / 3;
  for (const [vx, vy, vz] of V) {
    const k = 1 + (fbm3(vx * 1.3 + ph, vy * 1.3, vz * 1.3 + ph) - 0.5) * 0.7;
    const lx = vx * r * k * sx, lz = vz * r * k;
    const y = Math.max(vy * r * k * alto, -r * alto * 0.55);
    const Y = y + r * alto * (0.55 - sepolto * 1.1);
    T.pos.push(x + lx * cr - lz * sr, Y, z + lx * sr + lz * cr);
    T.dat.push(2, Y, banco, 1);
    T.anc.push(T.ancora);
  }
  for (const i of F) T.idx.push(base + i);
}
// Un blocco crollato: un superellissoide (facce quasi piatte) con uno o due angoli spaccati di netto, girato e inclinato
// a caso, mezzo sepolto; gli strati lo attraversano inclinati con lui. Ogni faccia ha i suoi vertici: gli spigoli
// restano vivi, una scheggia di roccia e non un cuscino. o: { e, nb, parte, tagli, incl }
function blocco(T, rnd, x, z, a, b, c, sepolto = 0.3, y0 = 0, kb = 20 + Math.floor(rnd() * 10), o = {}) {
  const { V, F } = ICO[Math.max(a, c) > 0.3 ? 1 : 0];
  const e = o.e ?? 0.3 + rnd() * 0.16, nb = o.nb ?? 1 + Math.floor(rnd() * 2), parte = o.parte ?? 2, incl = o.incl ?? 0.7;
  const tagli = Array.from({ length: o.tagli ?? 1 + Math.floor(rnd() * 2) }, () => {
    const t = rnd() * PI * 2, f = (rnd() - 0.25) * 1.3;
    return [Math.cos(t) * Math.cos(f), Math.sin(f), Math.sin(t) * Math.cos(f), 0.5 + rnd() * 0.3];
  });
  const ry = o.ry ?? rnd() * PI * 2, rx = (rnd() - 0.5) * incl, rz = (rnd() - 0.5) * incl;
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  const ph = rnd() * 40, P = [];
  for (const [vx, vy, vz] of V) {
    let px = Math.sign(vx) * Math.abs(vx) ** e, py = Math.sign(vy) * Math.abs(vy) ** e, pz = Math.sign(vz) * Math.abs(vz) ** e;
    for (const [nx, ny, nz, d] of tagli) { const s = px * nx + py * ny + pz * nz - d; if (s > 0) { px -= nx * s; py -= ny * s; pz -= nz * s; } }
    const k = 1 + (fbm3(vx * 1.7 + ph, vy * 1.7, vz * 1.7) - 0.5) * (parte > 2.5 ? 0.05 : 0.09);
    const bc = kb + 0.2 + (nb - 0.4) * clamp(py * 0.5 + 0.5, 0, 1);
    px *= a * k; py *= b * k; pz *= c * k;
    const y1 = py * cx - pz * sx, z1 = py * sx + pz * cx;
    const x2 = px * cz - y1 * sz, y2 = px * sz + y1 * cz;
    const Y = y0 + y2 + b * (1 - 2 * sepolto);
    P.push([x + x2 * cy - z1 * sy, Y, z + x2 * sy + z1 * cy, bc]);
  }
  for (const i of F) {
    const [X, Y, Z, bc] = P[i];
    T.pos.push(X, Y, Z); T.dat.push(parte, Y, bc, 1); T.anc.push(T.ancora);
    T.idx.push(T.pos.length / 3 - 1);
  }
}
const centroide = (Q) => [Q.reduce((s, p) => s + p[0], 0) / Q.length, Q.reduce((s, p) => s + p[1], 0) / Q.length];
// Un pezzo di lastra: un prisma sul contorno Q (convesso, nel verso degli anelli), il fianco dritto, lo smusso consumato,
// il piano di sopra inclinato; ogni faccia ha i suoi vertici, così gli spigoli restano vivi.
function prisma(T, Q, alto, tilt, kb, sm = 0.07, parte = 2, svasa = 0) {
  const [cx, cz] = centroide(Q);
  const giu = Q.map(([px, pz]) => [cx + (px - cx) * (1 + svasa), cz + (pz - cz) * (1 + svasa)]);
  const yTop = (px, pz) => alto + tilt[0] * (px - cx) + tilt[1] * (pz - cz);
  const dentro = Q.map(([px, pz]) => { const d = Math.hypot(px - cx, pz - cz) || 1; return [px - ((px - cx) / d) * sm, pz - ((pz - cz) / d) * sm]; });
  const v = (X, Y, Z, bc) => { T.pos.push(X, Y, Z); T.dat.push(parte, Y, bc, 1); T.anc.push(T.ancora); return T.pos.length / 3 - 1; };
  const m = Q.length;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, [ax, az] = Q[i], [bx, bz] = Q[j], [ix, iz] = dentro[i], [jx, jz] = dentro[j];
    const yA = yTop(ax, az) - sm, yB = yTop(bx, bz) - sm;
    const a0 = v(giu[i][0], -0.45, giu[i][1], kb + 0.12), a1 = v(giu[j][0], -0.45, giu[j][1], kb + 0.12), b0 = v(ax, yA, az, kb + 0.8), b1 = v(bx, yB, bz, kb + 0.8);
    T.idx.push(a0, b1, a1, a0, b0, b1);
    const c0 = v(ax, yA, az, kb + 0.8), c1 = v(bx, yB, bz, kb + 0.8), d0 = v(ix, yTop(ix, iz), iz, kb + 0.85), d1 = v(jx, yTop(jx, jz), jz, kb + 0.85);
    T.idx.push(c0, d1, c1, c0, d0, d1);
  }
  const c = v(cx, yTop(cx, cz), cz, kb + 0.85), t0 = T.pos.length / 3;
  for (const [ix, iz] of dentro) v(ix, yTop(ix, iz), iz, kb + 0.85);
  for (let i = 0; i < m; i++) T.idx.push(t0 + i, c, t0 + ((i + 1) % m));
}
// Un affioramento: un banco duro che esce dalla sabbia a gradini (due o tre strati, ognuno più piccolo e spostato
// sottovento), il contorno a lobi morso dall'erosione, i fianchi appena svasati; lo strato di sopra spaccato da una
// crepa in due pezzi scostati; schegge e lastrine cadute al piede.
function lastra(T, rnd, [x, z, a, b, sp, rot]) {
  const cr = Math.cos(rot), sr = Math.sin(rot), ph = rnd() * 30;
  const kb = 20 + Math.floor(rnd() * 10), da = rnd() * PI * 2, dip = 0.03 + rnd() * 0.05;
  const nS = sp > 0.38 ? 3 : 2;
  const lobato = (sc, nP, cx, cz, sm) => Array.from({ length: nP }, (_, k) => {
    const t = (k / nP) * PI * 2;
    const r = sc * (0.62 + 0.62 * fbm3(Math.cos(t) * 1.7 + sm, Math.sin(t) * 1.7, sm * 0.37, 2));
    const lx = Math.cos(t) * a * r, lz = Math.sin(t) * b * r;
    return [cx + lx * cr + lz * sr, cz - lx * sr + lz * cr];
  });
  let ox = 0, oz = 0, y = 0;
  for (let s = 0; s < nS; s++) {
    const sc = [1, 0.64, 0.36][s];
    const Q = lobato(sc, s === 0 ? 16 : 12, x + ox, z + oz, ph + s * 7.1);
    const h = y + sp * (s === 0 ? 0.5 : 0.42) * (0.85 + rnd() * 0.3);
    let pezzi = [Q];
    if (s === nS - 1) {
      const [qx, qz] = centroide(Q), t = rnd() * PI, nn = [Math.cos(t), Math.sin(t)];
      pezzi = [1, -1].map((sg) => tagliaPoligono(Q, [qx, qz], [nn[0] * sg, nn[1] * sg])).filter((P) => P.length >= 3);
    }
    for (const P of pezzi) {
      const [qx, qz] = centroide(P), Ps = pezzi.length > 1 ? P.map(([px, pz]) => [qx + (px - qx) * 0.93, qz + (pz - qz) * 0.93]) : P;
      prisma(T, Ps, h - (pezzi.length > 1 ? rnd() * 0.05 : 0), [dip * Math.cos(da) + (rnd() - 0.5) * 0.06, dip * Math.sin(da) + (rnd() - 0.5) * 0.06], kb + s, 0.07, 2, 0.06);
    }
    y = h;
    const k = 0.16 + rnd() * 0.14;
    ox += Math.cos(da + PI) * a * k; oz += Math.sin(da + PI) * b * k;
  }
  for (let k = 0; k < 7; k++) {
    const t = rnd() * PI * 2, r = 1.0 + rnd() * 0.35, s = 0.05 + rnd() * (k < 2 ? 0.22 : 0.1);
    blocco(T, rnd, x + Math.cos(t) * a * r, z + Math.sin(t) * b * r, s, s * (k < 2 ? 0.35 : 0.55), s * 0.8, 0.3, 0, kb, k < 2 ? { e: 0.3, tagli: 2, incl: 0.5 } : {});
  }
}
// Una colonna spezzata di pietra lavorata: dieci facce (spigoli vivi), il fusto appena rastremato, i rocchi segnati dai
// giunti, la rottura in cima storta e frastagliata. asse: direzione del fusto; la base è in (x, yb, z), mezzo sepolta.
function colonna(T, rnd, x, z, r, L, asse, yb, kb, fondo = false) {
  const nf = 16, nr = Math.max(3, Math.round(L / 0.6)), ph = rnd() * 9, fr = rnd() * PI * 2, rot = L * (0.12 + rnd() * 0.1);
  const a = new THREE.Vector3(...asse).normalize();
  const u = new THREE.Vector3().crossVectors(a, Math.abs(a.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const w = new THREE.Vector3().crossVectors(a, u);
  const cima = (f) => L - rot * (0.5 + 0.5 * Math.cos(f - fr)) - 0.07 * hash(Math.round((f / (2 * PI)) * nf * 2) + ph);
  const v = (l, f, rr, bc, ao = 1) => {
    const c = Math.cos(f) * rr, s = Math.sin(f) * rr;
    const X = x + a.x * l + u.x * c + w.x * s, Y = yb + a.y * l + u.y * c + w.y * s, Z = z + a.z * l + u.z * c + w.z * s;
    T.pos.push(X, Y, Z); T.dat.push(3, Y, bc, ao); T.anc.push(T.ancora);
    return T.pos.length / 3 - 1;
  };
  const rad = (l, k = 0) => r * (1 - 0.06 * clamp(l / 4, 0, 1)) * (k % 2 ? 0.93 : 1);
  for (let k = 0; k < nf; k++) {
    const f0 = (k / nf) * PI * 2, f1 = ((k + 1) / nf) * PI * 2, base = T.pos.length / 3;
    for (let q = 0; q <= nr; q++) {
      const t = q / nr, l0 = -0.6 + (cima(f0) + 0.6) * t, l1 = -0.6 + (cima(f1) + 0.6) * t;
      v(l0, f0, rad(l0, k), kb + (l0 + 0.6) / 0.95, k % 2 ? 0.7 : 1); v(l1, f1, rad(l1, k + 1), kb + (l1 + 0.6) / 0.95, (k + 1) % 2 ? 0.7 : 1);
    }
    for (let q = 0; q < nr; q++) { const A = base + q * 2, B2 = A + 2; T.idx.push(A, B2 + 1, A + 1, A, B2, B2 + 1); }
  }
  // la rottura: un ventaglio storto verso un centro più basso
  const lc = L - rot * 1.1, c = v(lc, 0, 0, kb + (lc + 0.6) / 0.95), t0 = T.pos.length / 3;
  for (let k = 0; k < nf; k++) { const f = (k / nf) * PI * 2, l = cima(f); v(l, f, rad(l) * 0.97, kb + (l + 0.6) / 0.95); }
  for (let k = 0; k < nf; k++) T.idx.push(t0 + k, c, t0 + ((k + 1) % nf));
  if (fondo) {
    const cb = v(-0.6, 0, 0, kb), b0 = T.pos.length / 3;
    for (let k = 0; k < nf; k++) v(-0.6, (k / nf) * PI * 2, rad(-0.6, k), kb);
    for (let k = 0; k < nf; k++) T.idx.push(b0 + ((k + 1) % nf), cb, b0 + k);
  }
}
// I resti di qualcosa di antico, mezzi sepolti in mezzo alla piana (niente di riconoscibile): tre colonne spezzate di
// altezze diverse, un fusto caduto, un architrave con due solchi, la base di un muro a blocchi squadrati, schegge.
function restiAntichi(T, punti) {
  const rnd = casuale(8803), kb = 24;
  const posa = (x, z, r) => { T.ancora = punti.length; punti.push({ x, z, r }); };
  const plinto = (x, z, s, k) => blocco(T, rnd, x, z, s, 0.28, s, 0.25, 0, kb + k, { e: 0.22, nb: 1, parte: 3, tagli: 1, incl: 0.06, ry: rnd() * 0.3 });
  posa(-3.8, -20.5, 0.8); plinto(-3.8, -20.5, 0.72, 0); colonna(T, rnd, -3.8, -20.5, 0.48, 3.1, [0.05, 1, -0.03], 0.3, kb);
  posa(-1.4, -23.4, 0.8); plinto(-1.4, -23.4, 0.7, 1); colonna(T, rnd, -1.4, -23.4, 0.46, 1.5, [-0.04, 1, 0.02], 0.3, kb + 1);
  posa(4.4, -25.4, 0.8); plinto(4.4, -25.4, 0.74, 2); colonna(T, rnd, 4.4, -25.4, 0.5, 2.3, [-0.09, 1, 0.04], 0.3, kb + 2);
  // un capitello caduto, rovesciato a metà nella sabbia
  posa(-5.6, -22.8, 1.0); blocco(T, rnd, -5.6, -22.8, 0.78, 0.36, 0.78, 0.35, 0, kb + 3, { e: 0.3, nb: 2, parte: 3, tagli: 2, incl: 0.5 });
  posa(1.0, -21.6, 1.5); colonna(T, rnd, 1.0, -21.6, 0.46, 2.7, [Math.cos(0.35), -0.04, Math.sin(0.35)], 0.16, kb + 3, true);
  posa(-0.8, -27.2, 1.3);
  blocco(T, rnd, -0.8, -27.2, 1.35, 0.46, 0.55, 0.38, 0, kb, { e: 0.24, nb: 3, parte: 3, tagli: 2, incl: 0.16, ry: 0.25 });
  for (let k = 0; k < 5; k++) {
    if (k === 2) continue;                                    // un blocco manca
    const x = 11.6 + k * 0.95, z = -24.6 - k * 0.55;
    posa(x, z, 0.5);
    blocco(T, rnd, x, z, 0.44, 0.3, 0.34, 0.3 + rnd() * 0.15, 0, kb + 1, { e: 0.3, nb: 1, parte: 3, tagli: 1, incl: 0.2, ry: -0.52 + (rnd() - 0.5) * 0.15 });
  }
  for (let k = 0; k < 9; k++) {
    const x = -4.5 + rnd() * 10, z = -19.5 - rnd() * 8, s = 0.08 + rnd() * 0.16;
    posa(x, z, 0.2);
    blocco(T, rnd, x, z, s * 1.2, s * 0.6, s, 0.35, 0, kb, { e: 0.35, parte: 3 });
  }
}
// Una pila: la roccia, i blocchi crollati sulla falda e al piede, i detriti minuti attorno.
function pilaArenaria(T, p) {
  const [x, z, cima, sx, sz, , , seme] = p;
  const rnd = casuale(seme + 1);
  const falda = torreArenaria(T, p);
  const fino = z > -36, tipo = p[8] ?? 'torre', ry = p[5];
  // i pezzi accanto: [direzione rispetto alla rotazione, distanza (in sx), grandezza, altezza, tipo]. Mai concentrici
  // (farebbero una torta a piani): il corno più alto sale da un fianco, filo con la parete; la spalla più bassa sta
  // dall'altra parte, verso la piana
  const pezzi = { mesa: [[0.4, 0.8, 0.5, 0.6, 'torre'], [2.5, 0.6, 0.4, 1.25, 'torre']],
    torre: [[3.6, 0.55, 0.42, 1.28, 'torre'], [0.5, 0.74, 0.55, 0.55, 'torre'], [5.3, 0.88, 0.42, 0.3, 'cumulo']],
    pinnacolo: [[1.2, 0.85, 0.75, 0.28, 'cumulo']], cumulo: [[2.4, 0.9, 0.55, 0.6, 'cumulo']] }[tipo];
  const altre = [];
  pezzi.forEach(([da, dd, gg, hh, tt], k) => {
    if (!fino && k > 0) return;
    if (tt === 'torre' && cima * hh < 1.2) return;
    const a = ry + da + (rnd() - 0.5) * 0.5, ex = x + Math.cos(a) * sx * dd, ez = z + Math.sin(a) * sz * dd;
    const alt = cima * hh * (hh > 1 ? 0.97 + rnd() * 0.06 : 0.85 + rnd() * 0.3);
    altre.push(torreArenaria(T, [ex, ez, alt, sx * gg, sz * gg * (0.8 + rnd() * 0.4), ry + rnd() * 2, Math.max(1, Math.round(p[6] * Math.min(hh, 1))), p[7] * 13 + k, tt]));
  });
  const nb = Math.round((cima > 3 ? 4 : cima > 1.6 ? 3 : 1.5) * (fino ? 1 : 0.5) + rnd());
  for (let k = 0; k < nb; k++) {
    const a = rnd() * PI * 2, rho = 0.98 + rnd() * 0.45;
    const bx = x + Math.cos(a) * sx * rho * 1.05, bz = z + Math.sin(a) * sz * rho * 1.05;
    const s = Math.max(0.22, (0.12 + rnd() * 0.16) * Math.min(sx, sz) * (cima > 2 ? 1.1 : 0.8));
    blocco(T, rnd, bx, bz, s * (0.9 + rnd() * 0.6), s * (0.5 + rnd() * 0.4), s * (0.7 + rnd() * 0.5), 0.3, Math.max(falda(bx, bz), ...altre.map((f) => f(bx, bz))) * 0.8);
  }
  const nd = fino ? 7 + Math.floor(rnd() * 6) : 2;
  for (let k = 0; k < nd; k++) {
    const a = rnd() * PI * 2, rho = 1.05 + rnd() * 0.7;
    const bx = x + Math.cos(a) * sx * rho, bz = z + Math.sin(a) * sz * rho, s = 0.05 + rnd() ** 2 * 0.18;
    blocco(T, rnd, bx, bz, s * (0.8 + rnd() * 0.6), s * (0.5 + rnd() * 0.4), s * (0.7 + rnd() * 0.5), 0.3, falda(bx, bz) * 0.85);
  }
}
// le pile: [x, z, cima, sx, sz, rotazione, banchi, seme, tipo]
const DS_PILE = [
  // la cornice a sinistra: una torre a teste spaccate con un pinnacolo accanto, un fungo di roccia più avanti
  [-17.2, -16.0, 6.4, 2.8, 2.4, 0.4, 4, 7101, 'torre'], [-12.9, -12.4, 3.6, 0.95, 0.85, 1.1, 3, 7103, 'pinnacolo'],
  [-14.6, -9.0, 1.25, 1.5, 1.2, 0.2, 2, 7161, 'cumulo'],
  // a destra: un piccolo altipiano con la falda larga, un pinnacolo, un fungo basso
  [17.8, -17.5, 4.6, 3.9, 3.1, 2.2, 3, 7107, 'mesa'], [21.8, -11.2, 2.9, 1.0, 0.9, 1.7, 2, 7111, 'pinnacolo'],
  [14.2, -9.8, 1.15, 1.4, 1.1, 0.3, 2, 7109, 'cumulo'],
  // la piana: tenute fuori dalle colonne dei lottatori, nella camera di gioco
  [28, -30, 2.6, 2.6, 2.1, 0.9, 2, 7113, 'torre'], [36, -42, 3.8, 3.8, 3.0, 1.4, 3, 7127, 'mesa'],
  [-6.5, -34, 2.2, 0.9, 0.8, 0.6, 2, 7131, 'pinnacolo'], [-19, -40, 1.8, 1.6, 1.3, 2.4, 2, 7133, 'torre'], [22, -50, 1.6, 2.0, 1.6, 1.0, 2, 7137, 'mesa'],
  [-26, -52, 2.8, 3.0, 2.4, 1.2, 2, 7157, 'torre'],
  // al piede dell'arco
  [12, -67, 2.4, 3.0, 2.4, 0.2, 2, 7141, 'mesa'], [22, -64, 1.9, 1.3, 1.1, 1.8, 2, 7143, 'pinnacolo'], [-3, -71, 2.6, 3.4, 2.6, 2.6, 2, 7147, 'torre'],
  [48, -71, 2.2, 3.0, 2.4, 0.8, 2, 7149, 'mesa'], [62, -69, 2.6, 3.2, 2.6, 2.0, 2, 7151, 'torre'], [4.0, -75.5, 4.2, 3.6, 2.8, 0.5, 3, 7153, 'torre'],
];
// le lastre affioranti: [x, z, a, b, spessore, rotazione, seme]
const DS_LASTRE = [
  [-15.9, -5.0, 2.0, 1.3, 0.45, 0.2, 7171], [15.8, -5.4, 1.8, 1.2, 0.4, 2.9, 7173], [-12, -47, 2.2, 1.4, 0.4, 0.7, 7175],
  [6, -56, 2.0, 1.4, 0.35, 2.1, 7177], [19.5, -24.5, 1.6, 1.0, 0.35, 1.2, 7179],
];
// Arco, pile e sassi in una sola geometria (una draw call) col materiale dell'arenaria.
function rocceDeserto(R, tCielo, tSuolo, pronto) {
  const T = { pos: [], dat: [], anc: [], idx: [], ancora: -1 };
  const punti = [];
  const conti = {}, conta = (k, i0) => { conti[k] = (conti[k] ?? 0) + (T.idx.length - i0) / 3; };
  for (const p of DS_PILE) { const i0 = T.idx.length; T.ancora = punti.length; punti.push({ x: p[0], z: p[1], r: Math.max(p[3], p[4]) * 1.05 }); pilaArenaria(T, p); conta(p[1] > -36 ? 'pile-vicine' : 'pile-lontane', i0); }
  let i0 = T.idx.length;
  for (const l of DS_LASTRE) { T.ancora = punti.length; punti.push({ x: l[0], z: l[1], r: Math.max(l[2], l[3]) * 0.8 }); lastra(T, casuale(l[6]), l); }
  conta('lastre', i0); i0 = T.idx.length;
  restiAntichi(T, punti);
  conta('resti', i0); i0 = T.idx.length;
  // sassi sparsi: pochi da soli, i più a gruppetti (dove la sabbia scopre il fondo), tondi e a scheggia
  const rnd = casuale(9091);
  const libero = liberoDS;
  const sasso = (x, z, r) => (rnd() < 0.5 ? ciottolo(T, rnd, x, z, r, 0.45 + rnd() * 0.3, 0.3) : blocco(T, rnd, x, z, r, r * 0.55, r * 0.8, 0.3));
  for (let g = 0, tent = 0; g < 9 && tent < 200; tent++) {
    const gx = (rnd() - 0.5) * 60, gz = 1 - rnd() * 36;
    if (!libero(gx, gz)) continue;
    g++;
    const ns = 3 + Math.floor(rnd() * 5);
    for (let k = 0; k < ns; k++) {
      const x = gx + (rnd() - 0.5) * 3.2, z = gz + (rnd() - 0.5) * 2.4;
      if (!libero(x, z)) continue;
      T.ancora = punti.length; punti.push({ x, z, r: 0.2 });
      sasso(x, z, 0.06 + rnd() ** 2 * 0.3);
    }
  }
  for (let n = 0, tent = 0; n < 14 && tent < 200; tent++) {
    const x = (rnd() - 0.5) * 64, z = 2 - rnd() * 40;
    if (!libero(x, z)) continue;
    n++;
    T.ancora = punti.length; punti.push({ x, z, r: 0.3 });
    sasso(x, z, 0.1 + rnd() ** 2 * 0.4);
  }
  // i sassolini vicini, anche davanti ai lottatori (mai sulla linea dove stanno): piatti, chiari in cima, scuri sotto
  for (let n = 0; n < 130; n++) {
    const x = (rnd() - 0.5) * 34, z = 7.5 - rnd() * 15;
    if (Math.abs(z) < 1.1 && Math.abs(x) < 12) continue;
    const r = 0.035 + rnd() ** 2.5 * 0.11;
    T.ancora = punti.length; punti.push({ x, z, r: 0.05 });
    const i0 = T.dat.length;
    ciottolo(T, rnd, x, z, r, 0.42 + rnd() * 0.2, 0.25);
    for (let i = i0 + 2; i < T.dat.length; i += 4) T.dat[i] = 44.5;          // il banco 44: sasso grigio, non arenaria
  }
  conta('sassi', i0);
  const A = geometriaArcoDS();
  conti.arco = A.idx.length / 3;
  const nA = A.pos.length / 3, nR = T.pos.length / 3, n = nA + nR;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), dat = new Float32Array(n * 4), anc = new Int32Array(n);
  pos.set(A.pos); nor.set(A.nor); dat.set(A.dat);
  for (let i = 0; i < nA; i++) anc[i] = -1;
  pos.set(T.pos, nA * 3); nor.set(normaliLisce(T.pos, T.idx), nA * 3); dat.set(T.dat, nA * 4);
  anc.set(T.anc, nA);
  const idx = new Uint32Array(A.idx.length + T.idx.length);
  idx.set(A.idx);
  for (let i = 0; i < T.idx.length; i++) idx[A.idx.length + i] = nA + T.idx[i];
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aDati', new THREE.BufferAttribute(dat, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const y0 = new Float32Array(n);
  for (let i = 0; i < n; i++) y0[i] = pos[i * 3 + 1];
  const m = new THREE.Mesh(geo, materialeArenaria(R, tCielo, tSuolo, pronto));
  m.name = 'arco-e-rocce'; m.renderOrder = -1250; m.frustumCulled = false;
  m.userData.conti = conti;
  // quando arriva la quota: ogni pila scende sul punto più basso del terreno sotto di lei; l'arco sa quanto è alto
  // sulla sabbia (la sabbia che gli si ammucchia al piede)
  m.userData.applicaQuota = (Q) => {
    const off = punti.map(({ x, z, r }) => {
      let h = quotaIn(Q, DS.suolo, x, z);
      for (let k = 0; k < 8; k++) h = Math.min(h, quotaIn(Q, DS.suolo, x + Math.cos(k * PI / 4) * r, z + Math.sin(k * PI / 4) * r));
      return h;
    });
    const pa = geo.attributes.position, da = geo.attributes.aDati;
    for (let i = nA; i < n; i++) {
      pa.array[i * 3 + 1] = y0[i] + off[anc[i]];
      da.array[i * 4 + 1] = pa.array[i * 3 + 1] - quotaIn(Q, DS.suolo, pos[i * 3], pos[i * 3 + 2]);
    }
    for (let i = 0; i < nA; i++) da.array[i * 4 + 1] = pos[i * 3 + 1] - quotaIn(Q, DS.suolo, pos[i * 3], Math.max(pos[i * 3 + 2], DS.arcoZ - 1));
    pa.needsUpdate = true; da.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  // le forme che fanno ombra sul terreno (prima della quota: le altezze sono sul terreno)
  m.userData.ombra = { pos: T.pos, idx: T.idx };
  return m;
}

// ---- Le ombre lunghe, cotte in una mappa (il sole è fermo): ogni triangolo di rocce, cespugli, erba e ossa proiettato
// sul terreno lungo la luce (più bassa di quella che illumina: ombre lunghe), poi sfumato ai bordi ----
function mappaOmbre(R, sorgenti) {
  const N = 512, [x0, z0, lx, lz] = DS.ombra;
  const m = new Uint8Array(N * N);
  const kx = N / lx, kz = N / lz;
  for (const { pos, idx } of sorgenti) {
    const nv = pos.length / 3, P = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = Math.max(0, pos[i * 3 + 1]), z = pos[i * 3 + 2];
      const L = chiaveDS(x, z), k = y / (DS_TAN_OMBRA * Math.hypot(L.x, L.z));
      P[i * 2] = (x - L.x * k - x0) * kx;
      P[i * 2 + 1] = (z - L.z * k - z0) * kz;
    }
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 2, b = idx[t + 1] * 2, c = idx[t + 2] * 2;
      const ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-6) continue;
      const s = area > 0 ? 1 : -1;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), i1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx) + 0.5));
      const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), j1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy) + 0.5));
      if (i0 > i1 || j0 > j1) continue;
      const lab = Math.hypot(bx - ax, by - ay) || 1, lbc = Math.hypot(cx - bx, cy - by) || 1, lca = Math.hypot(ax - cx, ay - cy) || 1;
      for (let j = j0; j <= j1; j++) {
        const py = j + 0.5;
        for (let i = i0; i <= i1; i++) {
          const px = i + 0.5;
          if (s * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / lab < -0.5) continue;
          if (s * ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / lbc < -0.5) continue;
          if (s * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / lca < -0.5) continue;
          m[j * N + i] = 255;
        }
      }
    }
  }
  // sfumatura: due passate di media su 5 texel per lato (penombra di una trentina di centimetri)
  const a = new Float32Array(N * N), b = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) a[i] = m[i];
  for (let passata = 0; passata < 2; passata++) {
    for (let j = 0; j < N; j++) {
      let s = 0;
      for (let i = -2; i <= 2; i++) s += a[j * N + clamp(i, 0, N - 1)];
      for (let i = 0; i < N; i++) {
        b[j * N + i] = s / 5;
        s += a[j * N + Math.min(i + 3, N - 1)] - a[j * N + Math.max(i - 2, 0)];
      }
    }
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let j = -2; j <= 2; j++) s += b[clamp(j, 0, N - 1) * N + i];
      for (let j = 0; j < N; j++) {
        a[j * N + i] = s / 5;
        s += b[Math.min(j + 3, N - 1) * N + i] - b[Math.max(j - 2, 0) * N + i];
      }
    }
  }
  // verso i bordi della mappa le ombre sfumano a zero (tre metri): fuori la texture ripete il bordo, e un'ombra che lo
  // tocca diventerebbe una striscia senza fine
  const bordo = (i) => ss(0, 16, Math.min(i, N - 1 - i));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m[j * N + i] = Math.round(a[j * N + i] * bordo(i) * bordo(j));
  const tex = R(new THREE.DataTexture(m, N, N, THREE.RedFormat, THREE.UnsignedByteType));
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// Il materiale dell'arenaria (arco, pile, sassi): banchi di colore diverso con le lamine sottili, i giunti scuri, la
// patina che cola dalle cenge, la sabbia sulle facce in su e al piede, i labbri arrotondati consumati e più chiari, il
// rilievo della grana; luce del tramonto, controluce; la foschia arriva dal vertex shader.
function materialeArenaria(R, tCielo, tSuolo, pronto) {
  const dur = new Float32Array(48), ton = new Float32Array(48);
  for (let i = 0; i < 48; i++) { dur[i] = DS_DUR(i - 12); ton[i] = DS_TONO(i - 12); }
  return R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, tCielo: { value: tCielo }, uPronto: pronto, uDur: { value: dur }, uTono: { value: ton },
      tSuolo: { value: tSuolo }, tOmbra: { value: null }, uRegS: { value: new THREE.Vector4(...DS.suolo) }, uRegO: { value: new THREE.Vector4(...DS.ombra) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      uniform sampler2D tSuolo, tOmbra;
      uniform vec4 uRegS, uRegO;
      varying vec3 vW, vN, vSuo; varying vec4 vDat, vFog;
      ${GLSL_FOSCHIA_VS}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vDat = aDati;
        vFog = foschiaV(w.xyz);
        // al piede la roccia entra nella sabbia: il colore del terreno sotto il vertice, con le sue ombre
        vSuo = vec3(0.0);
        if (aDati.y < 1.2 && aDati.x < 1.5) {
          vec2 uvs = vec2((w.x - uRegS.x) / (uRegS.y - uRegS.x), 1.0 - (w.z - uRegS.z) / (uRegS.w - uRegS.z));
          float om = texture2D(tOmbra, (w.xz - uRegO.xy) / uRegO.zw).r;
          vSuo = texture2D(tSuolo, uvs).rgb * mix(vec3(1.0), ${col3('#86709f', 1.8)}, om * 0.8);
        }
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uDur[48], uTono[48];
      varying vec3 vW, vN, vSuo; varying vec4 vDat, vFog;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      ${GLSL_TRI}
      ${GLSL_LUCE_DS}
      void main() {
        vec3 n0 = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(vW - cameraPosition);
        float parte = vDat.x;                                   // 0 l'arco, 1 le torri, 2 i sassi, 3 la pietra lavorata
        float lav = step(2.5, parte);
        float sabV = clamp(vDat.w - 1.0, 0.0, 1.0), aoV = min(vDat.w, 1.0);   // w > 1: lo scivolo di sabbia al piede
        vec3 w = pow(abs(n0), vec3(4.0)); w /= (w.x + w.y + w.z);
        vec3 A = tri3(vW, w, 0.22);
        vec2 uvB = w.y > max(w.x, w.z) ? vW.xz + 1.7 : (w.x > w.z ? vW.zy : vW.xy + 3.1);
        vec3 B = texture2D(tRumore, uvB * (0.85 * 0.125)).rgb;
        float vicino = 1.0 - smoothstep(40.0, 150.0, dist);
        // il rilievo della grana solo sui fianchi: sulle cime (sabbia) le derivate dei triangoli sottili facevano righe
        vec3 n = rilievo(vW, n0, (A.b * 0.55 + B.r * 0.3) * (0.3 + 0.7 * vicino) * (1.0 - 0.65 * lav) * smoothstep(0.08, 0.45, dot(n0, v)) * (1.0 - smoothstep(0.72, 0.9, n0.y)));
        float fianco = 1.0 - smoothstep(0.55, 0.85, n0.y);
        // il banco: per le rocce arriva dal vertice (le gole della forma), per l'arco dalla stessa funzione del JS
        float u;
        if (parte > 0.5) u = vDat.z + (B.r - 0.5) * 0.04;
        else {
          float s = (vW.y + 0.035 * vW.x + 1.1 * sin(0.045 * vW.x + 1.3)) / ${f1(DS_PASSO)};
          u = s + 0.22 * sin(1.7 * s + 0.4) + 0.14 * sin(3.1 * s + 2.0) + (B.r - 0.5) * 0.05;
        }
        float k = floor(u), t = u - k;
        int ik = int(clamp(k + 12.0, 0.0, 47.0));
        float dur = uDur[ik], ton = uTono[ik];
        vec3 alb = mix(lin(vec3(0.62, 0.36, 0.27)), lin(vec3(0.8, 0.54, 0.39)), ton);
        alb = mix(alb, lin(vec3(0.5, 0.27, 0.22)), smoothstep(0.55, 0.95, dur) * 0.5);
        alb *= 0.86 + 0.28 * A.r;
        alb = mix(alb, lin(vec3(0.86, 0.69, 0.56)) * (0.93 + 0.14 * A.r), 0.6 * lav);
        // a filo di vista (labbri, sagome) le righe si stringono sotto il pixel e fanno scalini: lì si sfumano
        float rad = smoothstep(0.1, 0.35, dot(n0, v));
        float bt = min(t, 1.0 - t);
        float lontano = 1.0 - smoothstep(60.0, 160.0, dist);
        float fu = fwidth(u);                                   // righe più fitte di un pixel: sfumate, niente seghettature
        alb *= 1.0 - 0.36 * smoothstep(0.06 + fu, 0.0, bt) * fianco * rad * (0.5 + 0.5 * lontano) * (1.0 - smoothstep(0.05, 0.14, fu));
        float lam = fract(u * 5.0 + (A.g - 0.5) * 1.2);
        float pietra = step(1.5, parte) * (1.0 - lav), sasso = step(40.0, vDat.z);
        alb *= 1.0 - 0.16 * smoothstep(0.14, 0.0, min(lam, 1.0 - lam)) * fianco * rad * lontano * (1.0 - smoothstep(0.03, 0.08, fu)) * (1.0 - 0.85 * pietra);
        float cola = texture2D(tRumore, vec2(vW.x * 0.55 + vW.z * 0.55, vW.y * 0.045) * 0.125).g;
        alb = mix(alb, lin(vec3(0.27, 0.15, 0.15)), smoothstep(0.56, 0.74, cola) * fianco * smoothstep(0.15, 0.95, t) * 0.55);
        alb = mix(alb, lin(vec3(0.5, 0.44, 0.4)) * (0.75 + 0.5 * A.r), sasso);
        float fy = min(fwidth(n0.y), 0.4);                     // il passaggio roccia-sabbia sul labbro: mai più stretto di un pixel
        float sab = smoothstep(0.5 - fy, 0.85 + fy, n.y + (B.g - 0.5) * 0.35);
        float piede = parte < 0.5 ? smoothstep(2.2, 0.0, vDat.y + (A.r - 0.5) * 1.8) * fianco
                    : parte < 1.5 ? max(smoothstep(0.45, 0.0, vDat.y + (A.r - 0.5) * 0.4) * fianco, smoothstep(0.25, 0.7, sabV + (A.r - 0.5) * 0.5))
                    : smoothstep(0.1, 0.0, vDat.y + (A.r - 0.5) * 0.1) * fianco;
        sab = max(sab, piede) * (1.0 - sasso);
        alb = mix(alb, lin(vec3(0.9, 0.62, 0.46)), sab * 0.85);
        // il chiaro dei bordi consumati; dove il bordo è più stretto di un pixel (fwidth grande) si spegne: niente scalini
        float spig = smoothstep(0.32 - fy, 0.6 + fy, n0.y) * (1.0 - smoothstep(0.82 - fy, 0.95 + fy, n0.y)) * smoothstep(0.3, 0.5, A.b * 0.5 + B.g * 0.5)
                   * (1.0 - smoothstep(0.1, 0.3, fwidth(n0.y)));
        alb = mix(alb, alb * 1.4 + lin(vec3(0.07, 0.045, 0.035)), spig * 0.5);
        float ao = aoV * (parte < 0.5 ? mix(1.0, 0.62, smoothstep(1.6, 0.0, vDat.y)) : mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 0.7, vDat.y), fianco * (1.0 - sabV)));
        vec3 c = luceDS(alb, n, n0, v, vW, ao);
        c += alb * ${col3('#d99a7e', 0.3)} * lav * (0.65 - 0.45 * n.y) * ao;          // la pietra lavorata, chiara, prende il riflesso della sabbia
        float fondo = parte > 1.5 ? 0.0 : parte < 0.5 ? smoothstep(0.7, 0.0, vDat.y + (A.r - 0.5) * 0.3)
                    : smoothstep(0.45, 0.0, vDat.y + (A.r - 0.5) * 0.3) * smoothstep(0.0, 0.3, sabV);
        c = mix(c, vSuo, fondo);
        c = mix(c, vFog.rgb, vFog.a);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
}

// ---- Cespugli secchi, erba secca e ossa: forme modellate in un Insieme, luce del tramonto, ondeggiano nel vento ----
function materialeSecco(R, tCielo, pronto, tempo, vento) {
  return R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: tCielo }, uPronto: pronto, uTempo: tempo, uVento: vento },
    vertexShader: /* glsl */`
      attribute vec4 aMov;
      attribute float aTipo;
      uniform float uTempo, uVento;
      varying vec3 vN, vW, vCol;
      varying float vTipo;
      varying vec4 vFog;
      ${GLSL_TEMPO}
      ${GLSL_FOSCHIA_VS}
      void main() {
        vec3 p = position;
        float ond = aMov.w;
        if (ond != 0.0) {
          float f = aMov.z * 3.7 + p.x * 0.3 + p.z * 0.2;
          float vv = 0.35 + 1.8 * uVento;
          p.x += ond * ((sin(uTempo * W(170.0) + f) * 0.6 + sin(uTempo * W(530.0) + f * 2.3) * 0.4) * vv + 1.4 * uVento * uVento);
          p.z += ond * 0.5 * sin(uTempo * W(140.0) + f * 1.7) * vv;
        }
        vCol = color; vTipo = aTipo;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vFog = foschiaV(w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vW, vCol;
      varying float vTipo;
      varying vec4 vFog;
      ${GLSL_LIN}
      ${GLSL_LUCE_DS}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        vec3 c = luceDS(vCol, n, n, v, vW, 1.0);
        if (vTipo > 2.5) c += vCol * (${col3('#ffc690', 0.45)} * smoothstep(-0.4, 0.8, dot(-v, chiaveDS(vW))) + ${col3('#b89aa8', 0.35)});   // l'erba: la luce passa i fili
        else if (vTipo > 1.5) c += vCol * ${col3('#ffcfa0', 0.25)} * pow(max(dot(reflect(-v, n), chiaveDS(vW)), 0.0), 12.0);   // l'osso lucido
        c = mix(c, vFog.rgb, vFog.a);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
}
// Un cespuglio secco: tanti fusti sottili e storti che si aprono a cupola dalla base, ognuno con i suoi rametti;
// grigio-bruno, più chiaro in punta. Quelli ancora vivi hanno pochi ciuffetti di foglie grigioverdi sulle punte.
function cespuglio(ins, rnd, x, z, alto, foglie) {
  const legno = new THREE.Color('#57443f'), legnoChiaro = new THREE.Color('#bba48f');
  const fogliaA = new THREE.Color('#6f6f52'), fogliaB = new THREE.Color('#c4ba8c');
  const fase = rnd() * 9;
  const colLegno = (p) => _c.copy(legno).lerp(legnoChiaro, clamp(p.y / alto, 0, 1) * 0.85);
  const ondeggia = (p) => 0.08 * Math.pow(clamp(p.y / alto, 0, 1), 2);
  const ciuffetto = (P, r) => {
    const { V, F } = ICO[0], ph = rnd() * 40;
    const pos = [];
    for (const [vx, vy, vz] of V) {
      const k = r * (1 + (fbm3(vx * 1.8 + ph, vy * 1.8, vz * 1.8) - 0.5) * 0.9);
      pos.push(P.x + vx * k * 1.3, P.y + vy * k * 0.7, P.z + vz * k * 1.3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(F.slice());
    g.computeVertexNormals();
    const tinta = rnd();
    ins.aggiungi(g, { coloreDi: (p, nn) => _c.copy(fogliaA).lerp(fogliaB, clamp(0.3 + 0.5 * nn.y + 0.3 * tinta, 0, 1)), tipo: 0, ondeggiaDi: ondeggia, fase, ancora: [x, z] });
  };
  const nf = Math.round((11 + Math.floor(rnd() * 5)) * (z < -30 ? 0.6 : 1));
  for (let k = 0; k < nf; k++) {
    const a = (k / nf) * PI * 2 + (rnd() - 0.5) * 0.7, incl = 0.4 + rnd() * 0.55, L = alto * (0.6 + rnd() * 0.45);
    const ca = Math.cos(a), sa = Math.sin(a);
    const pts = [];
    for (let q = 0; q <= 3; q++) {
      const t = q / 3, r = incl * L * (t * 0.7 + t * t * 0.3), st = (rnd() - 0.5) * 0.22 * t;
      pts.push(new THREE.Vector3(x + ca * r - sa * st, -0.12 + L * (t - 0.18 * t * t * incl), z + sa * r + ca * st));
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    const r0 = 0.018 + rnd() * 0.014;
    ins.aggiungi(tubo(curva, 3, 4, (t) => r0 * (1 - 0.8 * t) + 0.004, false), { coloreDi: colLegno, tipo: 1, ondeggiaDi: ondeggia, fase, ancora: [x, z] });
    for (let r = 0; r < 3; r++) {
      const P0 = curva.getPointAt(0.35 + rnd() * 0.55);
      const b = a + (rnd() - 0.5) * 2.0, lr = L * (0.18 + rnd() * 0.24);
      const P1 = new THREE.Vector3(P0.x + Math.cos(b) * lr * 0.75, P0.y + lr * (0.3 + rnd() * 0.5), P0.z + Math.sin(b) * lr * 0.75);
      ins.aggiungi(tubo(new THREE.LineCurve3(P0, P1), 1, 3, (t) => r0 * 0.42 * (1 - 0.7 * t) + 0.003, false), { coloreDi: colLegno, tipo: 1, ondeggiaDi: ondeggia, fase, ancora: [x, z] });
      if (foglie && rnd() < 0.45) ciuffetto(P1, alto * (0.045 + rnd() * 0.03));
    }
    if (foglie && rnd() < 0.6) ciuffetto(pts[3], alto * (0.05 + rnd() * 0.035));
  }
}
// Lo scheletro di una bestia enorme, mezzo sepolto sul fianco della duna: la spina a vertebre e le costole che si
// alzano e si piegano (qualcuna spezzata).
function scheletro(ins, rnd) {
  const osso = new THREE.Color('#f2dcbc'), ossoScuro = new THREE.Color('#b8957a');
  const colOsso = (p) => _c.copy(ossoScuro).lerp(osso, ss(-0.2, 0.5, p.y));
  const A = new THREE.Vector3(-10.8, 0, -22.4), Bp = new THREE.Vector3(-18.8, 0, -29.4);
  const spina = new THREE.CatmullRomCurve3([A.clone().setY(-0.25), new THREE.Vector3(-13.2, 0.32, -24.3), new THREE.Vector3(-15.9, 0.28, -26.8), Bp.clone().setY(-0.45)]);
  ins.aggiungi(tubo(spina, 90, 7, (t, fi) => {
    const r = 0.24 * (1 - 0.35 * t);
    const vert = Math.pow(Math.max(0, Math.cos(t * PI * 26)), 6);          // le vertebre
    const cresta = Math.max(0, Math.sin(fi)) * 0.12 * Math.pow(Math.max(0, Math.cos(t * PI * 26 + 0.4)), 4);
    return r * (1 + 0.5 * vert) + cresta;
  }), { coloreDi: colOsso, tipo: 2, drappo: true });
  const lat = new THREE.Vector3(Bp.z - A.z, 0, -(Bp.x - A.x)).normalize();        // le costole piegano da questa parte
  for (let i = 0; i < 8; i++) {
    const t = 0.06 + i * 0.105;
    const P = spina.getPointAt(t);
    const sz = (1 - 0.5 * t) * (0.9 + rnd() * 0.2);
    for (const lato of [1, -1]) {
      const rotta = rnd() < 0.3 ? 0.45 + rnd() * 0.3 : 1;
      if (lato < 0 && rnd() < 0.45) continue;                                         // dall'altra parte quasi tutte sepolte
      const l = lat.clone().multiplyScalar(lato);
      const pts = [0, 0.25, 0.5, 0.75, 1].map((u) => {
        const ang = u * PI * 0.92;
        const rx = Math.sin(ang) * 2.6 * sz, ry = (1 - Math.cos(ang)) * 0.5 * 3.4 * sz * (lato > 0 ? 1 : 0.55);
        return new THREE.Vector3(P.x + l.x * rx * (lato > 0 ? 0.55 : 1), P.y + (lato > 0 ? ry * 1.15 : 0.9 * Math.sin(ang) * sz), P.z + l.z * rx * (lato > 0 ? 0.55 : 1));
      });
      let curva = new THREE.CatmullRomCurve3(pts);
      if (rotta < 1) curva = new THREE.CatmullRomCurve3(curva.getSpacedPoints(24).slice(0, Math.round(24 * rotta) + 1));
      ins.aggiungi(tubo(curva, 14, 6, (u) => 0.13 * sz * (1 - 0.5 * u * rotta) + 0.02), { coloreDi: colOsso, tipo: 2, ancora: [P.x, P.z] });
    }
  }
  // un pezzo di osso lungo staccato e due vertebre sparse
  const pezzo = new THREE.CatmullRomCurve3([new THREE.Vector3(-8.4, 0.05, -26.2), new THREE.Vector3(-7.2, 0.22, -27.0), new THREE.Vector3(-5.9, 0.08, -27.4)]);
  ins.aggiungi(tubo(pezzo, 10, 6, (u) => 0.1 + 0.08 * Math.pow(Math.abs(u - 0.5) * 2, 4)), { coloreDi: colOsso, tipo: 2, drappo: true });
  for (const [x, z, r] of [[-12.6, -27.8, 0.32], [-20.4, -25.6, 0.27]]) {
    const g = new THREE.DodecahedronGeometry(r, 0);
    g.scale(1.3, 0.7, 1); g.translate(x, 0.08, z);
    ins.aggiungi(g, { coloreDi: colOsso, tipo: 2, ancora: [x, z] });
  }
}
// [x, z, altezza, con le foglie]
const DS_CESPUGLI = [
  [-12.2, -7.4, 1.6, 1], [-11.6, -13.5, 0.9, 0], [12.4, -8.0, 1.5, 0], [12.6, -14.6, 1.0, 1], [19.6, -8.2, 1.5, 1], [-19.6, -8.5, 1.6, 0],
  [5.5, -22, 0.8, 1], [-6, -26, 0.9, 0], [24, -24, 1.3, 1], [-24, -22, 1.2, 1], [2, -44, 1.0, 1], [-14, -36, 1.1, 0], [31, -16, 1.5, 1], [-30, -12, 1.5, 1],
  [9, -30, 0.9, 0], [-3, -36, 0.8, 1], [16, -38, 1.0, 0], [-19, -44, 1.0, 1],
];
// il piano di lotta resta libero, e dietro ai lottatori poco o niente
const liberoDS = (x, z) => !(Math.abs(x) < 11.8 && z > -7) && !(Math.abs(x) < 5 && z > -14);
// Un ciuffo d'erba secca: fili sottili che si piegano in fuori, bruni alla base e chiari in punta.
function ciuffoErba(ins, rnd, x, z, alto) {
  const base = new THREE.Color('#a8826a'), punta = new THREE.Color('#f4d8ae');
  const nb = 9 + Math.floor(rnd() * 9), fase = rnd() * 9;
  const pos = [], idx = [];
  for (let k = 0; k < nb; k++) {
    const a = rnd() * PI * 2, incl = 0.2 + rnd() * 0.6, L = alto * (0.5 + rnd() * 0.6), w = 0.014 + rnd() * 0.01;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
    const ox = x + (rnd() - 0.5) * 0.14, oz = z + (rnd() - 0.5) * 0.14, b = pos.length / 3;
    for (let q = 0; q <= 3; q++) {
      const t = q / 3, r = incl * L * t * t, y = -0.03 + L * t * (1 - 0.35 * incl * t), ww = w * (1 - 0.85 * t);
      const cx = ox + ca * r, cz = oz + sa * r;
      pos.push(cx - px * ww, y, cz - pz * ww, cx + px * ww, y, cz + pz * ww);
    }
    for (let q = 0; q < 3; q++) { const i = b + q * 2; idx.push(i, i + 1, i + 3, i, i + 3, i + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  ins.aggiungi(g, {
    coloreDi: (p) => _c.copy(base).lerp(punta, clamp(p.y / alto, 0, 1)), tipo: 3,
    ondeggiaDi: (p) => 0.12 * Math.pow(clamp(p.y / alto, 0, 1), 1.6), fase, ancora: [x, z],
  });
}

// ---- Le dune basse: una in mezzo alla piana davanti all'arco, due creste ai lati davanti. La cresta corre lungo x (il
// vento soffia verso di noi): il dorso lungo sale dal lato del sole, la faccia ripida scende verso la camera ed è in
// ombra, la cresta prende il controluce. Entrano nella quota (rocce e cespugli ci si posano sopra); lo shader del
// terreno ne dipinge netti l'ombra e la cresta, che la griglia da sola smusserebbe.
// [z della cresta in x0, pendenza, curvatura, x0, da x, a x, altezza, sopravvento, sottovento]
const DS_DUNE = [
  [-33.5, 0.08, -0.003, -2, -36, 32, 0.8, 9, 3.2],
  [-5.9, 0.04, -0.02, -16.5, -27, -9.2, 0.6, 6, 2.4],
  [-6.7, -0.04, -0.02, 16.5, 9.6, 28, 0.55, 6, 2.4],
];
function dunaDS(x, z) {
  let h = 0;
  for (const [z0, p, c, x0, xa, xb, H, Lw, Ls] of DS_DUNE) {
    const w = ss(xa, xa + 7, x) * ss(xb, xb - 7, x);
    if (w <= 0) continue;
    const dx = x - x0, s = z - (z0 + p * dx + c * dx * dx);
    h += H * w * (s < 0 ? 1 - ss(0, 1, -s / Lw) : 1 - ss(0, 1, s / Ls));
  }
  return h;
}
const GLSL_DUNE_DS = /* glsl */`
  vec2 duneDS(vec2 p) {                  // x: la faccia ripida in ombra, y: la cresta accesa
    vec2 r = vec2(0.0);
    ${DS_DUNE.map(([z0, pp, c, x0, xa, xb, , , Ls]) => `{
      float w = smoothstep(${f1(xa)}, ${f1(xa + 7)}, p.x) * smoothstep(${f1(xb)}, ${f1(xb - 7)}, p.x);
      float dx = p.x - (${f1(x0)});
      float s = p.y - (${f1(z0)} + (${f1(pp)}) * dx + (${f1(c)}) * dx * dx);
      r.x = max(r.x, w * smoothstep(-0.12, 0.3, s) * (1.0 - smoothstep(${f1(Ls * 0.5)}, ${f1(Ls * 1.15)}, s)));
      r.y = max(r.y, w * smoothstep(-1.1, -0.1, s) * (1.0 - smoothstep(-0.12, 0.1, s)));
    }`).join('')}
    return r;
  }`;

// ---- Il terreno: colore e quota dipinti di prima; la luce radente sulle dune (dalle normali della quota), le
// increspature del vento, le ombre lunghe cotte nella mappa, le strisce di sabbia delle folate ----
// Quello che cambia piano (foschia, luce delle dune, zone delle increspature, folate) si calcola per vertice.
function suoloDeserto(R, o, tempo, pronto) {
  const nx = 96, nz = 104, zA = 40, zB = -540;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), nor = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  for (let j = 0; j <= nz; j++) {
    const z = zA + (zB - zA) * Math.pow(j / nz, 1.9);
    const W = 46 + 1.25 * (zA - z);
    for (let i = 0; i <= nx; i++) {
      const k = (j * (nx + 1) + i) * 3;
      pos.set([-W + (2 * W * i) / nx, 0, z], k);
      nor[k + 1] = 1;
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const uni = {
    tColore: { value: o.colore }, tCielo: { value: o.cielo }, tRumore: { value: texturaRumore() }, tOmbra: { value: o.ombra },
    uTempo: tempo, uPronto: pronto, uSposta: { value: 0 }, uRaffica: { value: 0 },
    uReg: { value: new THREE.Vector4(...DS.suolo) }, uRegO: { value: new THREE.Vector4(...DS.ombra) },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      uniform sampler2D tCielo, tRumore;
      uniform float uPronto, uSposta;
      varying vec3 vMondo, vLuce;
      varying vec4 vFog;
      varying vec2 vZona;
      varying float vSole;
      ${GLSL_CHIAVE_DS}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        vec3 dv = w.xyz - cameraPosition;
        float dist = max(length(dv), 1e-3);
        vec3 dv0 = dv / dist;
        float yaw = atan(dv0.x, -dv0.z);
        vec3 orizz = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (0.4 + 12.0) / 90.0)).rgb;
        vFog = vec4(orizz, (1.0 - exp(-max(dist - 30.0, 0.0) / 230.0)) * 0.97);
        // la luce radente: la faccia della duna verso il sole si accende, quella sottovento va nel viola
        vec3 L = chiaveDS(w.xyz);
        vec3 Ld = normalize(vec3(L.x, 0.28, L.z));
        vec3 n = normalize(normal);
        float kk = dot(n, Ld) - Ld.y;
        vec3 lm = vec3(1.0 + 1.1 * max(kk, 0.0));
        vLuce = mix(lm, ${col3('#8f7ab0', 1.5)}, clamp(-kk * 1.9, 0.0, 0.62));
        vSole = pow(max(dot(dv0, normalize(vec3(-0.08, 0.0, -1.0))), 0.0), 40.0) * smoothstep(40.0, 160.0, dist);
        vZona = vec2(smoothstep(0.3, 0.62, texture2D(tRumore, (w.xz * 0.085 + 11.0) * 0.125).b),
                     smoothstep(0.35, 0.7, texture2D(tRumore, vec2(w.x * 0.02 - uSposta * 0.03, w.z * 0.06 + 7.0) * 0.125).g));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tColore, tRumore, tOmbra;
      uniform float uTempo, uPronto, uSposta, uRaffica;
      uniform vec4 uReg, uRegO;
      varying vec3 vMondo, vLuce;
      varying vec4 vFog;
      varying vec2 vZona;
      varying float vSole;
      ${GLSL_DITHER}
      ${GLSL_TEMPO}
      ${GLSL_DUNE_DS}
      // una pista di zampe che attraversa il davanti: impronte sfalsate, ognuna una buca col bordo lontano in ombra
      // (il sole è dietro) e quello vicino acceso. x: l'ombra della buca, y: il bordo
      vec2 impronta(vec2 p) {
        vec2 dir = vec2(-0.85, -0.527), nrm = vec2(0.527, -0.85);
        vec2 q = p - vec2(7.5, 6.0);
        float s = dot(q, dir);
        if (s < 0.0 || s > 27.0) return vec2(0.0);
        float l = dot(q, nrm) - 0.35 * sin(s * 0.33);
        if (abs(l) > 0.4) return vec2(0.0);
        float k = floor(s / 0.62 + 0.5), lato = mod(k, 2.0) * 2.0 - 1.0;
        vec2 d = vec2(s - k * 0.62, l - lato * 0.12);
        float r = length(d / vec2(0.1, 0.085));
        float dz = d.x * dir.y + d.y * nrm.y;
        return vec2((1.0 - smoothstep(0.7, 1.0, r)) * smoothstep(0.03, -0.06, dz),
                    smoothstep(0.85, 1.05, r) * (1.0 - smoothstep(1.05, 1.45, r)) * smoothstep(-0.02, 0.07, dz));
      }
      void main() {
        vec2 p = vMondo.xz;
        vec2 uvc = vec2((p.x - uReg.x) / (uReg.y - uReg.x), 1.0 - (p.y - uReg.z) / (uReg.w - uReg.z));
        vec3 c = texture2D(tColore, uvc).rgb * vLuce;
        float dist = length(vMondo - cameraPosition);
        // le ombre lunghe di rocce, colonne, cespugli e ossa: dentro non arriva il sole, quindi niente creste accese
        // (l'ombra resta una forma piatta e fredda che si legge da lontano, non una macchia più scura)
        // la mappa ha texel di 19 cm, sfumati: da vicino il bordo si stringe (penombra di una trentina di centimetri)
        float om = texture2D(tOmbra, (p - uRegO.xy) / uRegO.zw).r;
        om = mix(om, smoothstep(0.15, 0.75, om), 1.0 - smoothstep(15.0, 45.0, dist));
        float sole = 1.0 - om;
        // le dune basse: la faccia ripida verso di noi in ombra viola, la cresta accesa dal controluce
        vec2 du = duneDS(p);
        c = mix(c, c * ${col3('#7d68a3', 1.15)}, du.x * 0.78);
        c *= 1.0 + du.y * 0.42 * sole;
        // increspature del vento: dalla cresta in giù la faccia sottovento e l'ombra che la cresta getta sulla
        // successiva (il sole è basso, dietro), poi il dorso che si accende salendo verso la cresta. Forti vicino.
        float warp = texture2D(tRumore, p * (0.11 * 0.125)).r * 7.0 + texture2D(tRumore, (p * 0.42 + 3.7) * 0.125).g * 1.3;
        float fase = dot(p, vec2(-0.30, 0.954)) / 0.62 + warp;
        float fw = fwidth(fase);
        float amp = 1.0 - smoothstep(0.22, 0.55, fw);
        float gi = fract(fase - 0.72);
        float e = 0.035 + fw;
        float ombraR = smoothstep(0.0, e, gi) * (1.0 - smoothstep(0.36 - e, 0.38 + e, gi));
        float cresta = smoothstep(0.84 - e, 1.0, gi);
        float dorso = smoothstep(0.38, 0.86, gi);
        float forza = mix(0.6, 1.45, 1.0 - smoothstep(5.0, 28.0, dist));
        float kr = amp * (0.3 + 0.7 * vZona.x) * forza * (1.0 - du.x);
        float kl = 0.35 + 0.65 * sole;
        c *= 1.0 + ((dorso * 0.1 + cresta * 0.46) * sole - ombraR * 0.36 * kl) * kr;
        c = mix(c, c * ${col3('#9d86b0', 1.6)}, ombraR * kr * 0.34 * kl);
        // la pista
        vec2 im = impronta(p) * (1.0 - smoothstep(14.0, 30.0, dist));
        c = mix(c, c * ${col3('#7d679f', 1.2)}, im.x * 0.8 * kl);
        c *= 1.0 + im.y * 0.45 * sole;
        // grana fine da vicino
        vec3 g = texture2D(tRumore, (p * 1.7 + 5.0) * 0.125).rgb;
        c *= 1.0 + (g.b - 0.5) * 0.12 * (1.0 - smoothstep(4.0, 26.0, dist)) + (g.g - 0.5) * 0.1 * (1.0 - smoothstep(10.0, 60.0, dist));
        // strisce sottili di sabbia portate dalle folate, lungo il vento
        float vicino = 1.0 - smoothstep(25.0, 110.0, dist);
        vec2 qs = vec2(p.x * 0.32 - uSposta * 0.32, p.y * 1.5 + sin(p.x * 0.21 + p.y * 0.05) * 0.9 + uTempo * S(240.0));
        vec3 s3 = texture2D(tRumore, qs * 0.125).rgb;
        float filo = s3.b * 0.6 + s3.r * 0.4;
        float wf = 0.02 + dist * 0.0006;
        float striscia = smoothstep(0.62 - wf, 0.62 + wf * 2.0, filo);
        c = mix(c, ${col3('#ffe6cc')}, striscia * (0.35 + 0.65 * vZona.y) * vicino * (0.12 + 0.24 * uRaffica));
        // il colore dell'ombra: solo il cielo viola
        c *= mix(vec3(1.0), ${col3('#86709f', 1.8)}, om * 0.8);
        // controluce: la sabbia verso il sole si accende
        c += ${col3('#ffbf8c')} * vSole * 0.14;
        c = mix(c, vFog.rgb, vFog.a);
        c = mix(${col3('#d4927a')}, c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'terreno';
  m.renderOrder = -1150;
  m.frustumCulled = false;
  m.userData.uni = uni;
  m.userData.applicaQuota = (Q) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, quotaIn(Q, DS.suolo, p.getX(i), p.getZ(i), 30));
    p.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  return m;
}

// ---- Il cielo: il dipinto di prima con le nuvole che scorrono, più i raggi del sole e le prime stelle ----
// Disegnato dopo le cose opache e con la prova di profondità: lo shader gira solo dove il cielo si vede.
function cieloDeserto(R, tCielo, tNuvole, tempo, pronto) {
  const geo = R(new THREE.SphereGeometry(400, 48, 24));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, tRumore: { value: texturaRumore() }, uTempo: tempo, uPronto: pronto,
      uAlto: { value: new THREE.Color('#5d566e') }, uBasso: { value: new THREE.Color('#d8a08e') },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tNuvole;
      uniform float uTempo, uPronto;
      uniform vec3 uAlto, uBasso;
      varying vec3 vDir;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_TEMPO}
      float hs2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z);
        float yd = degrees(yaw);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 c = texture2D(tCielo, vec2(yaw / TAU + 0.5, (el - (${f1(CIELO_EL[0])})) / ${f1(CIELO_EL[1] - CIELO_EL[0])})).rgb;
        // le prime stelle, in alto dove il cielo è già viola scuro; tremano piano
        float stella = 0.0;
        if (el > 13.0) {
          vec2 g = vec2(yd, el) / 1.25;
          vec2 cel = floor(g);
          float hh = hs2(cel);
          vec2 off = vec2(hs2(cel + 17.3), hs2(cel + 41.9)) * 0.7 + 0.15;
          float dd = length((g - cel - off) * 1.25);
          float tw = 0.6 + 0.4 * sin(uTempo * W(floor(300.0 + hh * 900.0)) + hh * 40.0);
          stella = step(0.86, hh) * (0.35 + 0.65 * fract(hh * 13.7)) * tw * smoothstep(0.075, 0.0, dd) * smoothstep(13.0, 30.0, el);
        }
        float nub = 0.0;
        float vn = (el - (${f1(NUV_EL[0])})) / ${f1(NUV_EL[1] - NUV_EL[0])};
        if (vn > 0.0 && vn < 1.0) {
          vec4 n = texture2D(tNuvole, vec2(yd / ${f1(NUV_PERIODO)} + uTempo * S(1.0), vn));
          c = mix(c, n.rgb, n.a);
          nub = n.a;
        }
        c += ${col3('#fff1dc')} * stella * (1.0 - nub) * 0.6;
        // raggi del sole basso, larghi e morbidi, che cambiano piano
        vec2 ds = vec2(mod(yd + 4.6 + 180.0, 360.0) - 180.0, el - 1.2);
        float r = length(ds);
        if (r < 75.0) {
          float ang = atan(ds.y, ds.x);
          float rg = fbmT(vec2(ang / TAU * 16.0, r * 0.02 - uTempo * S(16.0)));
          float raggi = smoothstep(0.45, 0.72, rg) * exp(-r / 22.0) * smoothstep(1.5, 6.0, r) * smoothstep(-1.0, 2.0, ds.y);
          c += ${col3('#ffc896')} * raggi * 0.08 * (1.0 - 0.5 * nub);
        }
        c = mix(mix(uBasso, uAlto, smoothstep(-5.0, 40.0, el)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cielo';
  m.renderOrder = -700;
  m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => {
    m.position.copy(cam.position);
    if (m.parent) m.parent.worldToLocal(m.position);
    m.updateMatrixWorld();
  };
  return m;
}

// ---- Creste che fumano: pennacchi di sabbia sottili strappati alle creste delle dune dalle folate ----
function pennacchi(R, tempo) {
  const posti = [];
  for (const s of [10, 17, 24, 31, 38, 46]) {                  // la cresta della grande duna a mezzaluna
    const X = -15 - 0.86 * s + 0.5 * 0.0032 * s * s, Z = -10 - 0.5 * s - 0.86 * 0.0032 * s * s;
    posti.push([X, Z, 6 * Math.pow(Math.sin(PI * clamp(s / 85, 0, 1)), 0.6), 9 + s * 0.12]);
  }
  for (const [X, Z, h, w] of [[30, -42, 5.2, 11], [44, -48, 5.6, 12], [-4, -96, 4.0, 14]]) posti.push([X, Z, h, w]);
  const pos = [], uv = [], dati = [], idx = [];
  posti.forEach(([X, Z, h, w], i) => {
    const b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(X - 1.2 + u * w, h - 0.45 + v * (2.2 + w * 0.12), Z);
      uv.push(u, v);
      dati.push(0.55 + hash(i) * 0.4, i * 1.37);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 2));
  geo.setIndex(idx);
  const uni = { uTempo: tempo, uForza: { value: 0 }, tRumore: { value: texturaRumore() } };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec2 aDati;
      varying vec2 vUv, vD;
      void main() { vUv = uv; vD = aDati; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTempo, uForza;
      varying vec2 vUv, vD;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        float a = fbmT(vec2(vUv.x * 2.5 - uTempo * S(1600.0) + vD.y * 7.0, vUv.y * 1.6 + vD.y * 3.0));
        a = smoothstep(0.42, 0.78, a) * (0.6 + 0.4 * fbmT2(vec2(vUv.x * 6.0 - uTempo * S(2400.0), vUv.y * 3.0 + vD.y)));
        float yb = 0.12 + vUv.x * 0.35;
        a *= smoothstep(yb - 0.14, yb, vUv.y) * (1.0 - smoothstep(yb + 0.04, yb + 0.5 * (0.25 + vUv.x), vUv.y));
        a *= smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.45, 1.0, vUv.x));
        a *= vD.x * uForza;
        if (a < 0.004) discard;
        gl_FragColor = vec4(${col3('#f6cfae')}, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'creste-che-fumano'; m.renderOrder = -800; m.frustumCulled = false;
  m.userData.u = uni;
  return m;
}

// ---- Avvoltoi che girano larghi sopra l'arco ----
function avvoltoi(R) {
  const ala = [0, 0.05, 0, -0.55, 0.22, 0, -0.55, 0.1, 0, 0, 0.05, 0, -0.55, 0.1, 0, 0, -0.07, 0, -0.55, 0.22, 0, -1.25, -0.02, 0, -0.55, 0.1, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const dati = [
    { cx: 34, cy: 45, cz: -98, r: 15, w: 0.11, fase: 0.0, battito: 5.5, dim: 1.5 },
    { cx: 42, cy: 52, cz: -104, r: 21, w: -0.08, fase: 2.1, battito: 6.0, dim: 1.6 },
    { cx: 26, cy: 40, cz: -92, r: 10, w: 0.14, fase: 4.1, battito: 6.4, dim: 1.35 },
  ];
  const mesh = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: '#3b2a33', side: THREE.DoubleSide, fog: false })), dati.length));
  mesh.name = 'avvoltoi'; mesh.frustumCulled = false;
  mesh.userData.aggiorna = (t) => {
    dati.forEach((d, i) => {
      const a = d.fase + d.w * t;
      const plana = Math.sin(t * 0.37 + d.fase * 3) > -0.45;
      const al = plana ? 0.55 + 0.1 * Math.sin(t * 1.3 + d.fase) : Math.sin(t * d.battito + d.fase);
      _p.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(t * 0.5 + d.fase) * 1.2, d.cz + Math.sin(a) * d.r * 0.5);
      _q.setFromAxisAngle(_s.set(0, 0, 1), Math.sin(a) * 0.3 * Math.sign(d.w));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim, d.dim * al, d.dim)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

function costruisciDeserto(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-deserto';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = giro(t, PERIODO); });
  const L = caricatore(R, VECCHIA);
  const quota = { Q: null };

  // le luci servono ai lottatori (le cose dell'arena si accendono nei loro shader)
  const luce = new THREE.DirectionalLight('#ffc9a6', 2.2);
  luce.position.set(-8, 6, 12);
  const contro = new THREE.DirectionalLight('#ff9e70', 1.0);
  contro.position.set(-3, 2.5, -12);
  const emisfero = new THREE.HemisphereLight('#a993c6', '#c98a6c', 1.15);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#d79c8c', 90, 520);

  const tCielo = L.tex('deserto_cielo.webp', { ripetiX: true });
  const tNuvole = L.tex('deserto_nuvole.webp', { ripetiX: true });
  gruppo.add(cieloDeserto(R, tCielo, tNuvole, tempo, L.pronto));
  gruppo.add(creaArcoDipinto(R, L.tex('deserto_lontano.webp'), tempo, L.pronto, {
    ...DS.lontano, nome: 'montagne-lontane', ordine: -900, tremolio: [0.0009, 0.5, 12, 1.4],
  }));

  const tSuolo = L.tex('deserto_suolo.webp');
  const rocce = rocceDeserto(R, tCielo, tSuolo, L.pronto);
  gruppo.add(rocce);

  const vento = { value: 0 };
  const ins = new Insieme();
  const rc = casuale(5521);
  for (const [x, z, h, f] of DS_CESPUGLI) cespuglio(ins, rc, x, z, h, f);
  scheletro(ins, casuale(6607));
  // l'erba secca: ciuffi al piede delle rocce vicine, attorno ai cespugli e qualcuno da solo nella sabbia
  {
    const rg = casuale(4417), posti = [];
    for (const [x, z, , sx, sz] of DS_PILE) if (z > -36) for (let k = 0; k < 3; k++) { const a = rg() * PI * 2, d = 1.05 + rg() * 0.45; posti.push([x + Math.cos(a) * sx * d, z + Math.sin(a) * sz * d]); }
    for (const [x, z] of DS_CESPUGLI) for (let k = 0; k < 2; k++) { const a = rg() * PI * 2, d = 0.7 + rg() * 0.9; posti.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); }
    for (let n = 0, tent = 0; n < 16 && tent < 300; tent++) { const x = (rg() - 0.5) * 60, z = 3 - rg() * 40; if (liberoDS(x, z)) { posti.push([x, z]); n++; } }
    for (const [x, z] of posti) if (liberoDS(x, z)) ciuffoErba(ins, rg, x, z, 0.3 + rg() * 0.4);
  }
  const tOmbra = mappaOmbre(R, [rocce.userData.ombra, { pos: ins.pos, idx: ins.idx }]);
  rocce.material.uniforms.tOmbra.value = tOmbra;
  const secco = new THREE.Mesh(ins.geometria(R), materialeSecco(R, tCielo, L.pronto, tempo, vento));
  secco.name = 'cespugli-e-ossa'; secco.renderOrder = -1200; secco.frustumCulled = false;
  gruppo.add(secco);

  const suolo = suoloDeserto(R, { colore: tSuolo, cielo: tCielo, ombra: tOmbra }, tempo, L.pronto);
  gruppo.add(suolo);

  const creste = pennacchi(R, tempo);
  const uccelli = avvoltoi(R);
  gruppo.add(creste, uccelli);

  const granelli = creaParticelle2(R, {
    n: 380, seme: 71, tempo, nome: 'sabbia-in-volo', min: [-46, 0.05, -42], taglia: [92, 3.2, 56], dim: [0.05, 0.12], allunga: 7,
    vel: [1, 0, 0], colore: '#ffe0bc', colore2: '#eaa98a', opacita: 0.6, oscilla: [0.3, 0.22, 0.4],
  });
  const sbuffi = creaParticelle2(R, {
    n: 28, seme: 83, tempo, nome: 'sbuffi-di-sabbia', min: [-60, 0.4, -64], taglia: [120, 2.6, 58], dim: [3.0, 7.0],
    vel: [1, 0, 0], colore: '#f6c8a2', colore2: '#e6a88f', opacita: 0.16, oscilla: [0.6, 0.35, 0.6], ordine: 2,
  });
  const veli = creaVeli2(R, [
    { x: -10, y: -0.6, z: -22, w: 120, h: 3.2, colore: '#f2c2a0', alfa: 0.5, vel: 2, scala: 0.06, seme: 1.3, basso: 0.25, cima: 0.55 },
    { x: 20, y: -0.8, z: -38, w: 160, h: 5.0, colore: '#eab49a', alfa: 0.45, vel: 2, scala: 0.045, seme: 4.1, basso: 0.25, cima: 0.5 },
    { x: -30, y: -1.0, z: -60, w: 200, h: 7.0, colore: '#e2aa98', alfa: 0.4, vel: 1, scala: 0.035, seme: 7.7, basso: 0.25, cima: 0.5 },
  ], tempo, 'veli-di-sabbia', 1);
  gruppo.add(granelli, sbuffi, veli);

  const sp = { suolo: 0 };
  aggiornamenti.push((dt, t) => {
    const f = raffica(t + DS_RAFFICA);
    const spinta = (4 + 22 * f) * dt;
    vento.value = f;
    sp.suolo = (sp.suolo + spinta) % 800;
    suolo.userData.uni.uSposta.value = sp.suolo;
    suolo.userData.uni.uRaffica.value = f;
    const ug = granelli.userData.u, us = sbuffi.userData.u;
    ug.uSposta.value.x = (ug.uSposta.value.x + spinta) % (ug.uTaglia.value.x * 4);
    ug.uOpacita.value = 0.12 + 0.85 * f;
    us.uSposta.value.x = (us.uSposta.value.x + spinta * 0.8) % (us.uTaglia.value.x * 4);
    us.uOpacita.value = 0.03 + 0.2 * f;
    veli.userData.u.uForza.value = 0.15 + 0.85 * f;
    creste.userData.u.uForza.value = ss(0.12, 0.65, f);
    uccelli.userData.aggiorna(t);
  });

  const pronta = Promise.all([L.tutte(), caricaQuota('deserto_quota.webp', undefined, VECCHIA)]).then(([, Q]) => {
    if (Q) {
      for (let j = 0; j < Q.m; j++) for (let i = 0; i < Q.n; i++) {
        const x = DS.suolo[0] + (i / (Q.n - 1)) * (DS.suolo[1] - DS.suolo[0]), z = DS.suolo[2] + (j / (Q.m - 1)) * (DS.suolo[3] - DS.suolo[2]);
        Q.q[j * Q.n + i] += dunaDS(x, z);
      }
      quota.Q = Q;
      suolo.userData.applicaQuota(Q);
      rocce.userData.applicaQuota(Q);
      secco.geometry.userData.applicaQuota(Q, DS.suolo);
    }
    return true;
  });
  gruppo.userData.pronta = pronta;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 6611, detriti: ['#d98a63', '#b8644a', '#f2b48a', '#8c4b3f', '#e8a97c', '#6e3f4a'], polvere: ['#f8d0aa', '#c98e80'] },
  };
}

// =============================================================================================
// FORESTA — «Radura dei Giganti»
// Bosco scuro grigio-azzurro; il sole basso dietro gli alberi, al centro, accende la nebbia d'oro. Due alberi enormi
// fanno da cornice ai lati (come nella miniatura di Denis): tronchi a contrafforti, radici giganti che serpeggiano sul
// terreno, rami bassi che si incurvano sopra la radura con le chiome in controluce. Dietro, tronchi sempre più persi
// nella foschia azzurra (modellati fino a 75 m, poi il fondale dipinto). A terra muschio e foglie, felci, erba, fiori,
// funghi che brillano d'azzurro, sassi col muschio, un tronco caduto.
// Animazioni: raggi di sole che respirano, chiazze di luce che si muovono sul terreno, polvere nei raggi, lucciole,
// foglie che cadono, veli di nebbia che scorrono, felci e chiome che ondeggiano, funghi che pulsano piano.
// Tutto in JS: la quota del terreno (quotaFO) la usano terreno, radici, felci e sassi.
// =============================================================================================
const FO = {
  fondo: { r: 110, y0: -8, y1: 70 },
  sole: [4, 7],                                    // yaw, elevazione del bagliore (FO_SOLE in pittura.py)
  // i giganti: x, z, raggio del tronco, seme
  giganti: [[-13.2, -10.5, 1.75, 11], [12.8, -15.5, 2.05, 12], [20.5, -8.2, 1.4, 13], [-12.5, -23.5, 1.3, 14]],
};
const FO_V_NEBBIA = (0.8 - FO.fondo.y0) / (FO.fondo.y1 - FO.fondo.y0);     // riga del fondale con sola foschia
const FO_FQ = (() => {                               // ∫0^2,2 dx/(1+x⁴): normalizza u(θ) degli archi (TH_S 50, TH_MAX 110)
  const x = TH_MAX / 50, s = Math.SQRT2;
  return (Math.log((x * x + s * x + 1) / (x * x - s * x + 1)) + 2 * Math.atan(s * x + 1) + 2 * Math.atan(s * x - 1)) / (4 * s);
})();
// il piano di lotta e il corridoio dietro ai lottatori restano liberi
const liberoFO = (x, z) => !(Math.abs(x) < 12.4 && z > -7) && !(Math.abs(x) < 6.5 && z > -15);

// ---- La quota del terreno: piatta nella radura, ondulata fuori, gobbe ai piedi dei giganti, sale verso i lati ----
function quotaFO(x, z) {
  const ax = Math.abs(x);
  const fuori = Math.max(ss(-6, -14, z), ss(12.5, 18, ax));
  let y = fuori * ((fbm3(x * 0.07 + 3.1, 0.5, z * 0.07 + 1.3, 3) - 0.5) * 1.5 + (fbm3(x * 0.23 + 7.7, 2.5, z * 0.23, 2) - 0.5) * 0.4);
  for (const [gx, gz, r] of FO.giganti) {
    const d2 = ((x - gx) ** 2 + (z - gz) ** 2) / (r * 2.4) ** 2;
    if (d2 < 9) y += 0.5 * r * Math.exp(-d2);
  }
  y += ss(20, 45, ax) * 1.3 + ss(-28, -70, z) * 0.8;
  return y * (1 - ss(13.2, 11.6, ax) * ss(-7.5, -5.5, z));
}

// ---- La nebbia: il colore lo dà il fondale (la sua riga di sola foschia nella direzione in cui si guarda), più
// scuro guardando in alto; ne entra di più lontano e vicino a terra. Per vertice. ----
// Il lontano è grigio azzurro come nella miniatura: i toni medi e scuri del fondale si raffreddano, il bagliore no.
const GLSL_FREDDO_FO = /* glsl */`
  vec3 freddoFO(vec3 c) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(c, l * vec3(0.82, 0.96, 1.2), 0.62 * (1.0 - smoothstep(0.32, 0.8, l)));
  }`;
const GLSL_NEBBIA_FO = /* glsl */`
  uniform sampler2D tFondo;
  ${GLSL_FREDDO_FO}
  uniform float uPronto;
  float fqFO(float x) {
    float s = 1.41421356;
    return (log((x * x + s * x + 1.0) / (x * x - s * x + 1.0)) + 2.0 * atan(s * x + 1.0) + 2.0 * atan(s * x - 1.0)) / (4.0 * s);
  }
  vec4 nebbiaFO(vec3 w) {
    vec3 dv = w - cameraPosition;
    float dist = length(dv);
    vec3 d = dv / max(dist, 1e-3);
    vec2 o = vec2(cameraPosition.x, cameraPosition.z - ${f1(ZC)});
    vec2 dd = d.xz;
    float a = max(dot(dd, dd), 1e-4), b = 2.0 * dot(o, dd), c = dot(o, o) - ${f1(FO.fondo.r * FO.fondo.r)};
    float t = (-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
    vec2 h = o + t * dd;
    float th = clamp(degrees(atan(h.x, -h.y)), -109.0, 109.0);
    float u = (fqFO(th / 50.0) + ${FO_FQ.toFixed(6)}) / ${(2 * FO_FQ).toFixed(6)};
    vec3 f = freddoFO(texture2D(tFondo, vec2(u, ${FO_V_NEBBIA.toFixed(5)})).rgb);
    // la riga letta è la foschia a terra del fondale (la più chiara): più in alto e guardando in su è più scura
    f *= mix(1.0, 0.6, smoothstep(1.5, 24.0, w.y)) * mix(1.0, 0.82, smoothstep(2.0, 24.0, degrees(asin(clamp(d.y, -1.0, 1.0)))));
    f = mix(${col3('#5d6872')}, f, uPronto);
    float k = 1.0 - exp(-max(dist - 10.0, 0.0) / 210.0);
    k = max(k, smoothstep(38.0, 106.0, dist) * smoothstep(4.5, 0.0, w.y) * 0.88);
    return vec4(f, clamp(k, 0.0, 0.9));
  }`;

// ---- La luce del bosco: penombra fredda dall'alto, una luce morbida dall'apertura della radura (davanti a destra,
// in alto), il rimbalzo del muschio, il controluce dorato sui bordi verso il bagliore (più forte se dietro c'è lui) ----
const GLSL_LUCE_FO = /* glsl */`
  vec3 luceFO(vec3 alb, vec3 n, vec3 n0, vec3 v, float ao) {
    vec3 Lk = normalize(vec3(0.35, 0.8, 0.45));
    vec3 Ls = normalize(vec3(0.07, 0.22, -0.97));
    vec3 c = alb * (${col3('#8d9cab', 0.5)} * (0.55 + 0.45 * n.y) * ao
                  + ${col3('#ffe6c8', 0.3)} * max(dot(n, Lk), 0.0) * (0.35 + 0.65 * ao)
                  + ${col3('#5d6040', 0.25)} * max(-n.y, 0.0) * ao);
    float dietro = smoothstep(0.55, 0.97, dot(-v, Ls));
    float rim = pow(1.0 - max(dot(n0, v), 0.0), 2.0) * smoothstep(-0.25, 0.65, dot(n0, Ls));
    c += (alb * 1.6 + ${col3('#2a1a0c', 0.25)}) * ${col3('#ffc98e')} * rim * (0.45 + 1.1 * dietro) * (0.5 + 0.5 * ao);
    return c;
  }`;

// =============================================================================================
// Legno e sassi: tronchi, radici, rami, il tronco caduto, i sassi. Una geometria sola con le coordinate della corteccia
// (u attorno, in giri interi della texture del rumore; v lungo) e i dati [tipo, quota sul terreno, muschio, ao].
// tipo 0 corteccia, 1 legno tagliato, 2 sasso.
// =============================================================================================
class LegnoFO {
  constructor() { this.pos = []; this.uv = []; this.dat = []; this.idx = []; this.cuci = []; }
  // raggio(t, φ, P, dx, dz) → raggio (dx, dz: direzione del vertice nel piano); o: { tipo, rMedio, muschio(t, h), ao(t, φ, dx, dz) }
  tubo(curva, nSeg, nLati, raggio, o = {}) {
    const fr = curva.computeFrenetFrames(nSeg, false);
    const lung = curva.getLength();
    const giri = Math.max(1, Math.round((2 * PI * (o.rMedio ?? 0.5)) / 0.25 / 8)) * 8;
    const P = new THREE.Vector3();
    const base = this.pos.length / 3;
    for (let j = 0; j <= nSeg; j++) {
      const t = j / nSeg;
      curva.getPointAt(t, P);
      const N = fr.normals[j], B = fr.binormals[j];
      for (let i = 0; i <= nLati; i++) {
        const fi = (i / nLati) * PI * 2, c = Math.cos(fi), s = Math.sin(fi);
        const ex = c * N.x + s * B.x, ey = c * N.y + s * B.y, ez = c * N.z + s * B.z;
        const r = raggio(t, fi, P, ex, ez);
        const x = P.x + ex * r, y = P.y + ey * r, z = P.z + ez * r;
        this.pos.push(x, y, z);
        this.uv.push((i / nLati) * giri, (t * lung) / 0.25);
        const h = y - quotaFO(x, z);
        this.dat.push(o.tipo ?? 0, h, o.muschio ? o.muschio(t, h) : 0, o.ao ? o.ao(t, fi, ex, ez, h) : 1);
      }
      this.cuci.push(base + j * (nLati + 1), base + j * (nLati + 1) + nLati);
    }
    for (let j = 0; j < nSeg; j++) for (let i = 0; i < nLati; i++) {
      const a = base + j * (nLati + 1) + i, b = a + 1, c = a + nLati + 1, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
    return base;
  }
  // tappo (legno tagliato) sull'anello j di un tubo (base = quello che ha dato tubo()); inizio: true se è l'anello 0
  tappo(base, nLati, j, centro, inizio) {
    const ring = base + j * (nLati + 1), c = this.pos.length / 3;
    this.pos.push(...centro);
    this.uv.push(0, 0);
    this.dat.push(1, 0.5, 0, 1);
    for (let i = 0; i <= nLati; i++) {
      const k = (ring + i) * 3, x = this.pos[k], y = this.pos[k + 1], z = this.pos[k + 2];
      this.pos.push(x, y, z);
      this.uv.push(Math.hypot(x - centro[0], y - centro[1], z - centro[2]), 0);
      this.dat.push(1, 0.5, 0, 1);
    }
    for (let i = 0; i < nLati; i++) {
      if (inizio) this.idx.push(c, c + 2 + i, c + 1 + i); else this.idx.push(c, c + 1 + i, c + 2 + i);
    }
  }
  // la bocca di un tronco caduto e cavo (sull'anello j del tubo): l'orlo di corteccia che rientra appena, un anello di
  // legno consumato e sfrangiato, poi il buco scuro che entra per quasi un metro; il muschio sull'orlo di sopra.
  // asse: verso dentro il tronco.
  bocca(base, nLati, j, centro, asse, seme, inizio = true) {
    const rnd = casuale(seme), ring = base + j * (nLati + 1);
    const [cx, cy, cz] = centro, [ax, ay, az] = asse;
    const orlo = [];
    for (let i = 0; i <= nLati; i++) { const k = (ring + i) * 3; orlo.push([this.pos[k], this.pos[k + 1], this.pos[k + 2]]); }
    const rr = Math.hypot(orlo[0][0] - cx, orlo[0][1] - cy, orlo[0][2] - cz);
    const sfr = Array.from({ length: nLati }, () => rnd() - 0.5);
    // [scala, quanto entra (in raggi), tipo, ao, sfrangiato]
    const anelli = [[1, 0, 0, 0.85, 0], [0.88, 0.03, 0, 0.75, 0.02], [0.82, 0.06, 1, 0.75, 0.03], [0.6, 0.1, 1, 0.55, 0.12], [0.52, 0.45, 1, 0.22, 0.05], [0.46, 1.25, 1, 0.06, 0]];
    const primi = [];
    for (const [sc, dentro, tipo, ao, sf] of anelli) {
      primi.push(this.pos.length / 3);
      for (let i = 0; i <= nLati; i++) {
        const [px, py, pz] = orlo[i];
        const k = sc * (1 + sf * sfr[i % nLati] * 2), e = dentro * rr * (1 + sf * sfr[(i + 3) % nLati] * 3);
        const x = cx + (px - cx) * k + ax * e, y = cy + (py - cy) * k + ay * e, z = cz + (pz - cz) * k + az * e;
        this.pos.push(x, y, z);
        this.uv.push(Math.hypot(x - cx, y - cy, z - cz) * 0.6, 0);
        const su = (py - cy) / rr;
        this.dat.push(tipo, y - quotaFO(x, z), tipo === 0 || sc > 0.7 ? 0.9 * ss(0.15, 0.65, su) : 0, ao);
      }
    }
    const c = this.pos.length / 3;
    this.pos.push(cx + ax * rr * 1.35, cy + ay * rr * 1.35, cz + az * rr * 1.35);
    this.uv.push(0, 0);
    this.dat.push(1, 0.3, 0, 0.04);
    const tri = (a, b, q) => { if (inizio) this.idx.push(a, b, q); else this.idx.push(a, q, b); };
    for (let k = 0; k + 1 < primi.length; k++) {
      const A = primi[k], B = primi[k + 1];
      for (let i = 0; i < nLati; i++) { tri(B + i, A + i + 1, A + i); tri(B + i, B + i + 1, A + i + 1); }
    }
    const U = primi[primi.length - 1];
    for (let i = 0; i < nLati; i++) tri(c, U + i + 1, U + i);
  }
  // un sasso: l'icosaedro diviso, gonfiato col rumore, schiacciato, mezzo sepolto
  sasso(x, z, r, alto, seme, muschio = 0.7) {
    const { V, F } = ICO[1];
    const rnd = casuale(seme), ph = rnd() * 40, ry = rnd() * PI * 2, cr = Math.cos(ry), sr = Math.sin(ry), sx = 1 + rnd() * 0.4;
    const y0 = quotaFO(x, z), base = this.pos.length / 3;
    for (const [vx, vy, vz] of V) {
      const k = 1 + (fbm3(vx * 1.2 + ph, vy * 1.2, vz * 1.2 + ph) - 0.5) * 0.65;
      const lx = vx * r * k * sx, lz = vz * r * k;
      const y = Math.max(vy * r * k * alto, -r * alto * 0.4) + r * alto * 0.1;
      this.pos.push(x + lx * cr - lz * sr, y0 + y, z + lx * sr + lz * cr);
      this.uv.push(vx * 4, vz * 4);
      this.dat.push(2, y, muschio, 1);
    }
    for (const i of F) this.idx.push(base + i);
  }
  geometria(R) {
    const nor = normaliLisce(this.pos, this.idx);
    for (let k = 0; k < this.cuci.length; k += 2) {           // la cucitura dei tubi: stessa normale ai due lati
      const a = this.cuci[k] * 3, b = this.cuci[k + 1] * 3;
      for (let q = 0; q < 3; q++) { const m = (nor[a + q] + nor[b + q]) * 0.5; nor[a + q] = m; nor[b + q] = m; }
      const l = Math.hypot(nor[a], nor[a + 1], nor[a + 2]) || 1;
      for (let q = 0; q < 3; q++) { nor[a + q] /= l; nor[b + q] = nor[a + q]; }
    }
    const geo = R(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('aDati', new THREE.Float32BufferAttribute(this.dat, 4));
    geo.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

// Un ramo: tubo che si assottiglia lungo la spezzata, con i ciuffi di foglie dalla metà in poi (più fitti in fondo,
// spesso appesi sotto). Torna la curva (per i rametti).
function ramoFO(L, ciuffi, punti, r0, r1, rnd, o = {}) {
  const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)));
  const ph = rnd() * 20;
  L.tubo(curva, o.seg ?? 18, o.lati ?? 10, (t, fi, P, ex, ez) => (r1 + (r0 - r1) * Math.pow(1 - t, 1.4)) * (1 + 0.06 * Math.sin(fi * 3 + t * 9 + ph)), {
    rMedio: (r0 + r1) * 0.5, muschio: (t) => (1 - t) * 0.35, ao: () => 0.9,
  });
  const nf = Math.round((o.foglie ?? 0) * 0.5);
  const P = new THREE.Vector3();
  for (let k = 0; k < nf; k++) {
    const t = (o.daT ?? 0.4) + (1 - (o.daT ?? 0.4)) * Math.pow(rnd(), 0.55);
    curva.getPointAt(t, P);
    const a = rnd() * PI * 2, sotto = -0.35 - rnd() * 0.55, rr = 0.35 + rnd() * 0.85;
    const off = [Math.cos(a) * rr, sotto * rr, Math.sin(a) * rr * 0.8];
    const appeso = off[1] < -0.65 && rnd() < 0.55;
    const d = (o.grandezza ?? 2.1) * (1.25 + rnd() * 0.6);
    ciuffi.push({ p: [P.x + off[0], P.y + off[1] + (appeso ? -d * 0.25 : 0), P.z + off[2]], d, n: [off[0], off[1] + 0.9, off[2]],
      cella: (appeso ? 3 : Math.floor(rnd() * 3)) + Math.min(0.45, (1 - t) * 0.5), mov: [0.03, 90 + Math.floor(rnd() * 60), rnd() * 6], vento: 0.05 + 0.06 * t });
  }
  return curva;
}

// Un gigante: tronco a contrafforti (5-6 lobi che si allargano verso terra), le radici enormi che partono dai lobi e
// serpeggiano mezze sepolte, i rami bassi che si incurvano sopra la radura e quelli alti; i ciuffi sui rami.
// verso: +1 i rami vanno verso x positivo (gigante a sinistra), -1 verso x negativo.
function giganteFO(L, ciuffi, [gx, gz, r0, seme], verso, o = {}) {
  const rnd = casuale(seme * 97 + 5);
  const y0 = quotaFO(gx, gz);
  const H = 40;
  const pts = [];
  const ix = (rnd() - 0.5) * 0.05 - verso * 0.03, iz = (rnd() - 0.5) * 0.04;
  for (let k = 0; k <= 7; k++) {
    const h = -1.6 + (k / 7) * (H + 1.6);
    pts.push(new THREE.Vector3(gx + ix * h + Math.sin(h * 0.12 + seme) * 0.3, y0 + h, gz + iz * h + Math.cos(h * 0.1 + seme) * 0.25));
  }
  const curva = new THREE.CatmullRomCurve3(pts);
  // i contrafforti (e le radici che ne escono): tre verso la camera, gli altri dietro
  const vc = Math.atan2(14 - gz, -gx);
  const nb = 5 + Math.floor(rnd() * 2);
  const lobi = [-1.0, -0.25, 0.5, 1.55, 2.55, -2.05].slice(0, nb).map((da, k) => {
    const a = vc + da + (rnd() - 0.5) * 0.3;
    return [Math.cos(a), Math.sin(a), (k < 3 ? 0.7 : 0.55) + rnd() * 0.4, a];
  });
  const ph = rnd() * 30;
  // le scanalature: solchi stretti tra costole larghe, che ondeggiano salendo; più fondi al piede
  const scan = (fi, h) => Math.pow(0.5 + 0.5 * Math.cos(fi * 11 + 0.8 * Math.sin(h * 0.25 + fi * 3 + ph)), 3) * (0.35 + 0.65 * Math.exp(-Math.max(h, 0) / 7));
  const forma = (P, ex, ez) => {
    const h = P.y - y0;
    let lobo = 0, vicino = 0;
    for (const [cx, cz, k] of lobi) {
      const d = Math.acos(clamp(ex * cx + ez * cz, -1, 1));
      lobo = Math.max(lobo, k * Math.exp(-((d / 0.34) ** 2)));
      vicino = Math.max(vicino, Math.exp(-((d / 0.7) ** 2)));
    }
    const svasa = Math.exp(-Math.max(h, 0) / 2.3);
    return { h, lobo, vicino, svasa };
  };
  L.tubo(curva, o.seg ?? 44, o.lati ?? 56, (t, fi, P, ex, ez) => {
    const { h, lobo, svasa } = forma(P, ex, ez);
    const r = r0 * (1 - 0.32 * clamp(h / 34, 0, 1)) * (1 + svasa * (0.12 + 1.15 * lobo) + 0.1 * Math.exp(-Math.max(h, 0) / 6));
    const ru = 1 + 0.045 * (fbm3(ex * 2.2 + ph, h * 0.22, ez * 2.2, 2) - 0.5) - 0.085 * scan(fi, h);
    return r * ru;
  }, {
    rMedio: r0, muschio: (t, h) => ss(2.6, 0.2, h) * 0.85 + 0.1,
    ao: (t, fi, ex, ez, h) => {
      const { lobo, svasa } = forma({ y: h + y0 }, ex, ez);
      return clamp(0.5 + 0.5 * ss(-0.3, 2.2, h) - svasa * (1 - Math.min(1, lobo * 1.5)) * 0.35, 0.25, 1) * (1 - 0.4 * scan(fi, h));
    },
  });
  // le radici: dai lobi in fuori, mezze sepolte, serpeggiano; le più lunghe verso la radura girano attorno al piano
  for (const [cx, cz, k, a] of lobi) {
    const Lmax = r0 * (3.0 + 2.0 * k) + rnd() * 2;
    const pr = [], rr = r0 * (0.32 + 0.2 * k);
    const wob = rnd() * 6, c0 = (rnd() - 0.5) * 0.5;
    const via = (curv, L0, t) => { const aa = a + curv * t + Math.sin(t * 5 + wob) * 0.12, d = r0 * 0.7 + L0 * t; return [gx + Math.cos(aa) * d, gz + Math.sin(aa) * d]; };
    // fra cinque curvature la radice più lunga che non entra nella radura (con un margine pari al suo spessore)
    let curv = c0, L0 = 0;
    for (const cv of [c0, c0 + 0.7, c0 - 0.7, c0 + 1.3, c0 - 1.3]) {
      let l = Lmax;
      for (let prova = 0; prova < 10; prova++, l *= 0.86) {
        let ok = true;
        for (let q = 2; q <= 12 && ok; q++) {
          const t = q / 12, [x, z] = via(cv, l, t), m = rr * (1 - t) + 0.3;
          ok = !(Math.abs(x) < 12.4 + m && z > -7 - m) && !(Math.abs(x) < 6.5 + m && z > -15 - m);
        }
        if (ok) break;
      }
      if (l > L0 + 0.5) { L0 = l; curv = cv; }
    }
    const punto = (t) => via(curv, L0, t);
    // il raggio si assottiglia fino a niente; il centro scende sotto terra: la radice entra nel terreno e ci sparisce
    const rT = (t) => rr * Math.pow(1 - t, 1.1) * (1 + 0.15 * (1 - t)) + 0.03;
    for (let q = 0; q <= 14; q++) {
      const t = q / 14;
      const [x, z] = punto(t);
      const y = quotaFO(x, z) + rT(t) * (0.42 - 1.4 * t) - 0.1 * t + 0.06 * Math.sin(t * 9 + wob) * (1 - t) + 1.3 * rr * (1 - ss(0, 0.36, t));
      pr.push(new THREE.Vector3(x, y, z));
    }
    const cr = new THREE.CatmullRomCurve3(pr);
    const solco = (fi, t) => Math.pow(0.5 + 0.5 * Math.cos(fi * 4 + t * 2.5 + wob), 3) * (1 - 0.5 * t);
    L.tubo(cr, 24, 16, (t, fi, P, ex, ez) => rT(t) * (1 + 0.75 * Math.max(0, 1 - ex * ex - ez * ez) * (1 - ss(0, 0.55, t))) * (1 + 0.07 * Math.sin(fi * 2 + t * 13 + wob)) * (1 - 0.12 * solco(fi, t)), {
      rMedio: rr, muschio: (t, h) => 0.18 + 0.2 * ss(0.6, 0.0, h), ao: (t, fi, ex, ez, h) => clamp(0.4 + 0.6 * ss(-0.15, 0.45, h), 0.3, 1) * (1 - 0.35 * solco(fi, t)),
    });
  }
  // i rami bassi verso la radura e quelli alti
  const rami = o.rami ?? [];
  for (const [h0, yaw, sale, lung, rB, foglie] of rami) {
    const a = yaw * GR;
    const dx = Math.sin(a), dz = -Math.cos(a);
    const P0 = new THREE.Vector3();
    curva.getPointAt(clamp((h0 + 1.6) / (H + 1.6), 0, 1), P0);
    const p = [];
    for (let q = 0; q <= 7; q++) {
      const t = q / 7;
      // sale deciso dal tronco, poi si fa orizzontale e la punta piega un poco giù (il peso delle foglie)
      const salita = sale * lung * 0.85 * (1 - (1 - t) * (1 - t)) - 0.1 * lung * t * t;
      p.push([P0.x + dx * lung * t + Math.sin(t * 4 + h0) * 0.4, P0.y + salita + Math.sin(t * 6 + yaw) * 0.25, P0.z + dz * lung * t]);
    }
    const c = ramoFO(L, ciuffi, p, r0 * rB, 0.07, rnd, { foglie, daT: 0.38, grandezza: 2.2 });
    // due rametti dalla metà del ramo, verso l'alto e in fuori
    for (let s = 0; s < 2; s++) {
      const t0 = 0.45 + s * 0.22 + rnd() * 0.08;
      const Q = new THREE.Vector3(), T = new THREE.Vector3();
      c.getPointAt(t0, Q); c.getTangentAt(t0, T);
      const lato = s === 0 ? 1 : -1;
      const sx = -T.z * lato, sz = T.x * lato;
      const l2 = lung * (0.32 + rnd() * 0.12);
      const q2 = [[Q.x, Q.y, Q.z], [Q.x + (T.x * 0.6 + sx * 0.5) * l2 * 0.5, Q.y + l2 * 0.22, Q.z + (T.z * 0.6 + sz * 0.5) * l2 * 0.5],
        [Q.x + (T.x * 0.6 + sx * 0.6) * l2, Q.y + l2 * 0.3 - 0.4, Q.z + (T.z * 0.6 + sz * 0.6) * l2]];
      ramoFO(L, ciuffi, q2, r0 * rB * 0.42, 0.04, rnd, { foglie: Math.round(foglie * 0.45), daT: 0.25, grandezza: 1.9, seg: 10, lati: 8 });
    }
  }
  // la chioma in alto (si vede dalle camere alte e fa da tetto)
  const Pc = new THREE.Vector3();
  for (let k = 0; k < Math.round((o.chioma ?? 40) * 0.6); k++) {
    curva.getPointAt(0.33 + rnd() * 0.16, Pc);
    const a = rnd() * PI * 2, rr = 3 + rnd() * 6;
    const off = [Math.cos(a) * rr + verso * 2.5, (rnd() - 0.4) * 4, Math.sin(a) * rr * 0.7];
    ciuffi.push({ p: [Pc.x + off[0], Pc.y + off[1], Pc.z + off[2]], d: 4.6 + rnd() * 2.6, n: [off[0], off[1] + 1.5, off[2]],
      cella: Math.floor(rnd() * 3) + 0.25, mov: [0.05, 70 + Math.floor(rnd() * 40), rnd() * 6], vento: 0.12 });
  }
}

// Un tronco del bosco di mezzo (più semplice: quattro contrafforti bassi, niente rami visibili).
function troncoFO(L, x, z, r0, seme, H = 46) {
  const rnd = casuale(seme);
  const y0 = quotaFO(x, z);
  const pts = [];
  const ix = (rnd() - 0.5) * 0.04, ph = rnd() * 9;
  for (let k = 0; k <= 4; k++) { const h = -1.2 + (k / 4) * (H + 1.2); pts.push(new THREE.Vector3(x + ix * h + Math.sin(h * 0.09 + ph) * 0.3, y0 + h, z)); }
  const curva = new THREE.CatmullRomCurve3(pts);
  const f0 = rnd() * PI * 2;
  L.tubo(curva, 16, 14, (t, fi, P, ex, ez) => {
    const h = P.y - y0;
    const a = Math.atan2(ez, ex) - f0;
    const lobo = Math.pow(0.5 + 0.5 * Math.cos(a * 4), 3);
    return r0 * (1 - 0.3 * clamp(h / 40, 0, 1)) * (1 + Math.exp(-Math.max(h, 0) / 1.3) * (0.15 + 0.9 * lobo));
  }, { rMedio: r0, muschio: (t, h) => ss(2.0, 0.2, h) * 0.6, ao: (t, fi, ex, ez, h) => clamp(0.55 + 0.45 * ss(-0.2, 1.8, h), 0.4, 1) });
}

// ---- Il materiale del legno e dei sassi ----
function materialeLegnoFO(R, tFondo, pronto, tempo) {
  return R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, tFondo: { value: tFondo }, uPronto: pronto, uTempo: tempo },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      varying vec3 vW, vN;
      varying vec2 vUv;
      varying vec4 vDat, vFog;
      ${GLSL_NEBBIA_FO}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vUv = uv; vDat = aDati;
        vFog = nebbiaFO(w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tRumore;
      uniform float uTempo;
      varying vec3 vW, vN;
      varying vec2 vUv;
      varying vec4 vDat, vFog;
      ${GLSL_LIN}
      ${GLSL_TRI}
      ${GLSL_LUCE_FO}
      ${GLSL_TEMPO}
      void main() {
        vec3 n0 = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(vW - cameraPosition);
        float vicino = 1.0 - smoothstep(18.0, 60.0, dist);
        vec3 alb;
        float h, m;
        if (vDat.x < 0.5) {
          // corteccia: placche lunghe divise dai solchi, una grana più fine sopra
          vec3 r1 = texture2D(tRumore, vec2(vUv.x, vUv.y * 0.16) * 0.125).rgb;
          vec3 r2 = texture2D(tRumore, vec2(vUv.x * 2.7 + 0.3, vUv.y * 0.55) * 0.125).rgb;
          float pv = r1.r + (r2.g - 0.5) * 0.4, pw = fwidth(pv);
          float placca = smoothstep(0.38 - pw, 0.55 + pw, pv);
          h = placca * 0.75 + r2.b * 0.25;
          alb = mix(lin(vec3(0.055, 0.054, 0.052)), lin(vec3(0.29, 0.275, 0.25)), placca * (0.55 + 0.45 * r2.r));
          alb = mix(alb, lin(vec3(0.36, 0.37, 0.35)), smoothstep(0.62, 0.8, r1.g) * placca * 0.5);     // licheni grigi
          m = texture2D(tRumore, vec2(vUv.x * 0.45, vUv.y * 0.2) * 0.125 + 0.37).g;
        } else if (vDat.x < 1.5) {
          // legno consumato: grigio-bruno, anelli appena accennati, le venature
          float rr = length(vUv) * 3.0;
          vec3 rw = texture2D(tRumore, vW.xz * 0.6 * 0.125 + vW.y * 0.05).rgb;
          h = 0.5 + 0.5 * sin(rr * 6.2832 + rw.r * 3.0);
          alb = mix(lin(vec3(0.17, 0.155, 0.14)), lin(vec3(0.3, 0.27, 0.23)), h * 0.45 + rw.g * 0.4);
          m = rw.b;
        } else {
          vec3 w = pow(abs(n0), vec3(4.0)); w /= (w.x + w.y + w.z);
          vec3 A = tri3(vW, w, 0.55);
          h = A.r;
          alb = mix(lin(vec3(0.2, 0.21, 0.2)), lin(vec3(0.4, 0.4, 0.38)), A.g) * (0.85 + 0.3 * A.b);
          m = A.b;
        }
        vec3 n = rilievo(vW, n0, h * (vDat.x < 0.5 ? 0.08 : 0.045) * vicino);
        // muschio: dove i dati lo vogliono (in basso), sulle facce in su, a chiazze
        float su = smoothstep(0.3, 0.85, n0.y + (m - 0.5) * 0.7);
        float mu = clamp(vDat.z * smoothstep(0.32, 0.6, m + vDat.z * 0.25) + su * (0.6 + 0.4 * vDat.z) * step(vDat.x, 1.5), 0.0, 1.0);
        vec3 verde = mix(lin(vec3(0.2, 0.27, 0.1)), lin(vec3(0.38, 0.47, 0.18)), smoothstep(0.3, 0.8, m) * (0.5 + 0.5 * h));
        alb = mix(alb, verde, mu);
        float ao = vDat.w * (0.55 + 0.45 * h);
        vec3 c = luceFO(alb, n, n0, v, ao);
        if (vDat.x > 0.5 && vDat.x < 1.5) c *= 0.12 + 0.88 * smoothstep(0.05, 0.6, vDat.w);      // dentro il tronco cavo: buio
        c = mix(c, vFog.rgb, vFog.a);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
}

// =============================================================================================
// Le chiome: quadrati rivolti alla camera con l'atlante dei ciuffi; luce per ciuffo dalla sua direzione rispetto al
// ramo, il bordo dei ciuffi acceso dal controluce, ondeggiano piano.
// ciuffi: [{ p, d, n, cella (+ scuro), mov [ampiezza, giri, fase], vento }]
// =============================================================================================
function chiomeFO(R, ciuffi, o, tempo, vento) {
  const n = ciuffi.length;
  const aP = new Float32Array(n * 4), aN = new Float32Array(n * 4), aM = new Float32Array(n * 4);
  ciuffi.forEach((c, i) => {
    aP.set([c.p[0], c.p[1], c.p[2], c.d], i * 4);
    _v.set(...c.n).normalize();
    aN.set([_v.x, _v.y, _v.z, c.cella], i * 4);
    aM.set([c.mov[0], c.mov[1], c.mov[2], c.vento], i * 4);
  });
  // quanto un ciuffo sta sul bordo del suo gruppo (pochi vicini addosso): solo quelli hanno il controluce. Quelli in
  // mezzo cadono su altre masse e non sulla nebbia: col loro orlo la chioma sembrava un mucchio di nuvole disegnate.
  // Per rango, così vale qualunque sia la fittezza: il quarto più libero acceso, poi a sfumare, i più fitti appena.
  const dens = ciuffi.map((a, i) => {
    let s = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const b = ciuffi[j], r = 0.4 * (a.d + b.d);
      const q = ((b.p[0] - a.p[0]) ** 2 + (b.p[1] - a.p[1]) ** 2 + (b.p[2] - a.p[2]) ** 2) / (r * r);
      if (q < 1) s += 1 - q;
    }
    return s;
  });
  const aE = new Float32Array(n);
  dens.map((d, i) => [d, i]).sort((p, q) => p[0] - q[0]).forEach(([, i], k) => { aE[i] = 0.15 + 0.85 * ss(0.3, 0.75, 1 - k / Math.max(1, n - 1)); });
  const geo = geometriaQuadratini(R, n, [['aP', 4, aP], ['aN', 4, aN], ['aM', 4, aM], ['aE', 1, aE]]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: tempo, uVento: vento, tAtlante: { value: o.atlante }, tFondo: { value: o.tFondo }, uPronto: o.pronto,
      uChiave: { value: new THREE.Vector3(0.35, 0.8, 0.45).normalize() }, uSole: { value: new THREE.Vector3(0.07, 0.22, -0.97).normalize() },
    },
    vertexShader: /* glsl */`
      attribute vec4 aP, aN, aM;
      attribute float aE;
      uniform float uTempo, uVento;
      uniform vec3 uSole;
      varying vec2 vUv, vQ, vGlow;
      varying vec3 vNorm, vMondo, vFuori;
      varying float vVar, vScuro, vAcceso, vCentro, vEst;
      varying vec4 vFog;
      ${GLSL_TEMPO}
      ${GLSL_NEBBIA_FO}
      void main() {
        float cella = floor(aN.w);
        vScuro = aN.w - cella;
        vEst = aE;
        vUv = (uv + vec2(mod(cella, 2.0), 1.0 - floor(cella / 2.0))) * 0.5;
        vNorm = aN.xyz;
        vec3 p = aP.xyz;
        float f = p.x * 0.37 + p.z * 0.23 + p.y * 0.11;
        p.y += aM.x * sin(uTempo * W(aM.y) + aM.z);
        float ond = aM.w * (1.0 + 2.0 * uVento);
        p.x += ond * (sin(uTempo * W(170.0) + f) * 0.7 + sin(uTempo * W(430.0) + f * 3.1) * 0.3);
        p.z += ond * 0.5 * sin(uTempo * W(140.0) + f * 1.9);
        vMondo = p;
        vVar = fract(f * 7.31);
        vFog = nebbiaFO(p);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float rot = (vVar - 0.5) * 0.6 + (cella > 2.5 ? -(vVar - 0.5) * 0.4 : 0.0);
        // dove sta il bagliore sullo schermo rispetto al ciuffo (nel riferimento del quadrato girato)
        vec3 sv = mat3(viewMatrix) * uSole;
        vec2 g = sv.xy / max(-sv.z, 0.05) - mv.xy / max(-mv.z, 0.05);
        float lg = length(g);
        g = lg > 1e-3 ? g / lg : vec2(0.0, 1.0);
        vGlow = vec2(g.x * cos(rot) + g.y * sin(rot), -g.x * sin(rot) + g.y * cos(rot));
        // da che parte del ciuffo sta il fuori della chioma (la sua direzione dal ramo, sullo schermo): il controluce
        // va solo su quel lato, così si accende il contorno della chioma e non l'orlo di ogni ciuffo
        vec2 o2 = (mat3(viewMatrix) * aN.xyz).xy;
        float lo = length(o2);
        o2 = lo > 1e-3 ? o2 / lo : vec2(0.0, -1.0);
        vFuori = vec3(o2.x * cos(rot) + o2.y * sin(rot), -o2.x * sin(rot) + o2.y * cos(rot), smoothstep(0.15, 0.55, lo));
        vCentro = 1.0 - smoothstep(0.06, 0.28, lg);
        vAcceso = step(0.45, fract(f * 3.17 + 0.37)) * 0.8 + 0.2;
        vQ = position.xy * 2.0;
        vec2 q = position.xy * aP.w;
        mv.xy += vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tAtlante;
      uniform vec3 uChiave, uSole;
      uniform float uPronto;
      varying vec2 vUv, vQ, vGlow;
      varying vec3 vNorm, vMondo, vFuori;
      varying float vVar, vScuro, vAcceso, vCentro, vEst;
      varying vec4 vFog;
      void main() {
        if (uPronto < 0.5) discard;
        vec4 t = texture2D(tAtlante, vUv);
        float aw = fwidth(t.a) + 1e-3;
        float alfa = smoothstep(0.5 - aw, 0.5 + aw, t.a);
        if (alfa < 0.02) discard;
        float lit = (dot(vNorm, uChiave) * 0.5 + 0.5) * (1.0 - vScuro);
        float l = lit * 0.5 + t.r * 0.3 - t.g * 0.4;
        vec3 c = mix(${col3('#090c0d')}, ${col3('#121a1a')}, smoothstep(0.05, 0.5, l));
        c = mix(c, ${col3('#1f2b29')}, smoothstep(0.5, 0.92, l));
        c *= 0.93 + 0.14 * vVar;
        // controluce: solo i ciuffi davanti al bagliore (pochi gradi attorno al sole), sul bordo del loro gruppo (vEst) e
        // dal lato del bagliore. Dove la massa si assottiglia verso il contorno la luce passa e il colore si schiarisce
        // piano (B fino a 0,5: una fascia larga e morbida, volume e non una riga); poi le poche foglie accese (B da 0,75)
        vec3 v = normalize(cameraPosition - vMondo);
        float dietro = smoothstep(0.8, 0.985, -dot(v, uSole));
        vec2 dq = normalize(vQ + 1e-4);
        float falce = mix(smoothstep(-0.2, 0.9, dot(dq, vGlow)), 1.0, vCentro * 0.6);
        float fuori = mix(0.35, smoothstep(-0.15, 0.65, dot(dq, vFuori.xy)), vFuori.z);
        float luogo = dietro * falce * fuori * clamp(1.0 - 1.6 * vScuro, 0.0, 1.0) * vEst;
        c = mix(c, ${col3('#6b6240')}, smoothstep(0.0, 0.5, t.b) * 0.7 * luogo);
        c = mix(c, ${col3('#d9b77c')}, smoothstep(0.72, 0.9, t.b) * vAcceso * luogo * 0.85);
        c = mix(c, vFog.rgb, vFog.a);
        gl_FragColor = vec4(c, alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    alphaToCoverage: true, side: THREE.DoubleSide, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.name = o.nome ?? 'chiome';
  return m;
}

// =============================================================================================
// Il sottobosco (felci, erba, fiori, funghi): forme modellate in un Insieme; tipo 1 felce, 2 erba, 3 fiore,
// 4 cappello di fungo (brilla), 5 gambo.
// =============================================================================================
function materialeSottoboscoFO(R, tFondo, pronto, tempo, vento) {
  return R(new THREE.ShaderMaterial({
    uniforms: { tFondo: { value: tFondo }, uPronto: pronto, uTempo: tempo, uVento: vento },
    vertexShader: /* glsl */`
      attribute vec4 aMov;
      attribute float aTipo;
      uniform float uTempo, uVento;
      varying vec3 vN, vW, vCol;
      varying float vTipo, vFase;
      varying vec4 vFog;
      ${GLSL_TEMPO}
      ${GLSL_NEBBIA_FO}
      void main() {
        vec3 p = position;
        float ond = aMov.w;
        if (ond != 0.0) {
          float f = aMov.z * 3.7 + p.x * 0.3 + p.z * 0.2;
          float vv = 0.45 + 1.2 * uVento;
          p.x += ond * (sin(uTempo * W(130.0) + f) * 0.6 + sin(uTempo * W(410.0) + f * 2.3) * 0.4) * vv;
          p.z += ond * 0.6 * sin(uTempo * W(110.0) + f * 1.7) * vv;
          p.y += ond * 0.25 * sin(uTempo * W(170.0) + f * 1.3) * vv;
        }
        vCol = color; vTipo = aTipo; vFase = aMov.z;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vFog = nebbiaFO(w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec3 vN, vW, vCol;
      varying float vTipo, vFase;
      varying vec4 vFog;
      ${GLSL_TEMPO}
      ${GLSL_LUCE_FO}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        vec3 c = luceFO(vCol, n, n, v, 1.0);
        vec3 Ls = normalize(vec3(0.07, 0.22, -0.97));
        if (vTipo > 0.5 && vTipo < 3.5) {
          // foglie e fili sottili: in controluce la luce passa (verde caldo)
          float tr = smoothstep(0.2, 0.95, dot(-v, Ls)) * 0.7 + 0.15;
          c += vCol * ${col3('#ffd79a', 0.9)} * tr * (0.5 + 0.5 * abs(dot(n, v)));
        }
        if (vTipo > 3.5 && vTipo < 4.5) {
          float pulsa = 0.8 + 0.2 * sin(uTempo * W(97.0) + vFase * 6.2831);
          float orlo = 1.0 - abs(n.y);                    // il bordo (di taglio) brilla di più della cima
          c = vCol * (1.0 + 0.55 * orlo) * pulsa + vCol * vCol * 0.5;
        }
        c = mix(c, vFog.rgb, vFog.a);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
}

// Una felce: fronde ad arco (rachide con le pinne che si assottigliano verso la punta), ognuna con la sua curva.
function felceFO(ins, rnd, x, z, s) {
  const y0 = quotaFO(x, z);
  const nf = 7 + Math.floor(rnd() * 5), fase = rnd() * 9;
  const scuro = new THREE.Color('#1f3a1c'), chiaro = new THREE.Color('#5f8a3a'), punta = new THREE.Color('#8fae4c');
  const pos = [], col = [], idx = [];
  const metti = (px, py, pz, c) => { pos.push(px, py, pz); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let k = 0; k < nf; k++) {
    const a = (k / nf) * PI * 2 + rnd() * 0.5, L = s * (0.75 + rnd() * 0.5), alza = 0.55 + rnd() * 0.35;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
    const np = 11;
    const rach = (t) => {
      const r = L * t, y = L * (Math.sin(t * PI * 0.62) * alza - t * t * 0.32);
      return [x + ca * r, y0 + y, z + sa * r];
    };
    for (let q = 1; q <= np; q++) {
      const t = q / (np + 1);
      const [cx, cy, cz] = rach(t), [nx2, ny2, nz2] = rach(t + 0.04);
      const larg = L * 0.2 * Math.sin(PI * Math.min(1, t * 1.05)) * (1 - 0.3 * t);
      _c.copy(scuro).lerp(chiaro, Math.min(1, t * 1.4)).lerp(punta, ss(0.6, 1, t) * 0.6);
      for (const lato of [-1, 1]) {
        // la pinna: un rombo che scende un poco verso l'esterno
        const ex = px * lato, ez = pz * lato;
        const b = metti(cx, cy, cz, _c);
        const m1 = metti(cx + ex * larg * 0.5 + ca * L * 0.03, cy + 0.01 - larg * 0.12, cz + ez * larg * 0.5 + sa * L * 0.03, _c);
        const tip = metti(cx + ex * larg + ca * L * 0.015, cy - larg * 0.35, cz + ez * larg + sa * L * 0.015, _c);
        const m2 = metti(nx2 + ex * larg * 0.35, ny2 - larg * 0.08, nz2 + ez * larg * 0.35, _c);
        idx.push(b, m1, tip, b, tip, m2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const colori = g.attributes.color;
  let i0 = 0;
  ins.aggiungi(g, {
    coloreDi: () => { const c = new THREE.Color(colori.getX(i0), colori.getY(i0), colori.getZ(i0)); i0++; return c; },
    tipo: 1, ondeggiaDi: (p) => 0.05 * clamp((p.y - y0) / 0.8, 0, 1.4) + 0.03 * clamp(Math.hypot(p.x - x, p.z - z) / s, 0, 1), fase,
  });
}

// Un ciuffo d'erba del bosco: fili sottili, verdi scuri alla base e chiari in punta.
function erbaFO(ins, rnd, x, z, alto) {
  const y0 = quotaFO(x, z);
  const base = new THREE.Color('#24361c'), punta = new THREE.Color('#7a9a48');
  const nb = 8 + Math.floor(rnd() * 8), fase = rnd() * 9;
  const pos = [], idx = [];
  for (let k = 0; k < nb; k++) {
    const a = rnd() * PI * 2, incl = 0.15 + rnd() * 0.5, L = alto * (0.55 + rnd() * 0.6), w = 0.012 + rnd() * 0.01;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
    const ox = x + (rnd() - 0.5) * 0.12, oz = z + (rnd() - 0.5) * 0.12, b = pos.length / 3;
    for (let q = 0; q <= 3; q++) {
      const t = q / 3, r = incl * L * t * t, y = -0.02 + L * t * (1 - 0.3 * incl * t), ww = w * (1 - 0.85 * t);
      pos.push(ox + ca * r - px * ww, y0 + y, oz + sa * r - pz * ww, ox + ca * r + px * ww, y0 + y, oz + sa * r + pz * ww);
    }
    for (let q = 0; q < 3; q++) { const i = b + q * 2; idx.push(i, i + 1, i + 3, i, i + 3, i + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  ins.aggiungi(g, { coloreDi: (p) => _c.copy(base).lerp(punta, clamp((p.y - y0) / alto, 0, 1)), tipo: 2, ondeggiaDi: (p) => 0.06 * Math.pow(clamp((p.y - y0) / alto, 0, 1), 1.5), fase });
}

// Un fiore: gambo sottile e cinque petali chiari attorno a un bottone giallo.
function fioreFO(ins, rnd, x, z, alto, tinta) {
  const y0 = quotaFO(x, z), fase = rnd() * 9;
  const pos = [], idx = [], col = [];
  const cg = new THREE.Color('#3d5a2a'), cp = new THREE.Color(tinta), cb = new THREE.Color('#f2c84a');
  const metti = (px, py, pz, c) => { pos.push(px, py, pz); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const inc = (rnd() - 0.5) * 0.3, dir = rnd() * PI * 2;
  const tx = x + Math.cos(dir) * inc * alto, tz = z + Math.sin(dir) * inc * alto, ty = y0 + alto;
  // gambo (due quadrilateri incrociati)
  for (const [ex, ez] of [[0.008, 0], [0, 0.008]]) {
    const a = metti(x - ex, y0 - 0.02, z - ez, cg), b = metti(x + ex, y0 - 0.02, z + ez, cg), c = metti(tx + ex, ty, tz + ez, cg), d = metti(tx - ex, ty, tz - ez, cg);
    idx.push(a, b, c, a, c, d);
  }
  const rp = 0.045 + rnd() * 0.03, giro = rnd() * PI;
  const centro = metti(tx, ty + 0.012, tz, cb);
  for (let k = 0; k < 5; k++) {
    const a0 = giro + (k / 5) * PI * 2, a1 = a0 + 0.42, a2 = a0 - 0.42;
    const p1 = metti(tx + Math.cos(a1) * rp * 0.55, ty + 0.01, tz + Math.sin(a1) * rp * 0.55, cp);
    const p2 = metti(tx + Math.cos(a0) * rp, ty - 0.005, tz + Math.sin(a0) * rp, cp);
    const p3 = metti(tx + Math.cos(a2) * rp * 0.55, ty + 0.01, tz + Math.sin(a2) * rp * 0.55, cp);
    idx.push(centro, p1, p2, centro, p2, p3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  let i0 = 0;
  ins.aggiungi(g, { coloreDi: () => { const c = new THREE.Color(col[i0 * 3], col[i0 * 3 + 1], col[i0 * 3 + 2]); i0++; return c; }, tipo: 3, ondeggiaDi: (p) => 0.05 * clamp((p.y - y0) / alto, 0, 1), fase });
}

// Un gruppo di funghi che brillano: gambi torniti chiari (il bulbo alla base, curvi verso la luce), cappelli a cupola
// che seguono la punta del gambo; il cappello e le lamelle azzurri (tipo 4).
const _b2 = new THREE.Color(), _ax = new THREE.Vector3(), _mf = new THREE.Matrix4();
function funghiFO(ins, rnd, x, z, n, grande = 1) {
  const fase = rnd();
  const gScuro = new THREE.Color('#5d7774'), gChiaro = new THREE.Color('#b9d3cf');
  for (let k = 0; k < n; k++) {
    const a = rnd() * PI * 2, d = rnd() * 0.32 * grande;
    const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d, y0 = quotaFO(fx, fz) - 0.02;
    const h = (0.09 + rnd() * 0.16) * grande, rc = (0.05 + rnd() * 0.07) * grande * (0.7 + h * 2);
    const piega = (rnd() - 0.5) * 0.6 * h, dir = rnd() * PI * 2, cd = Math.cos(dir), sd = Math.sin(dir);
    // il gambo: profilo tornito (bulbo in basso, si assottiglia, si riallarga appena sotto il cappello), poi piegato
    const prof = [];
    for (let q = 0; q <= 6; q++) {
      const t = q / 6;
      prof.push(new THREE.Vector2(rc * (0.16 + 0.2 * Math.exp(-t * 5) + 0.05 * ss(0.7, 1, t)), t * h));
    }
    const gambo = new THREE.LatheGeometry(prof, 8);
    const pp = gambo.attributes.position;
    for (let i = 0; i < pp.count; i++) { const t = pp.getY(i) / h, o = piega * t * t; pp.setXYZ(i, fx + pp.getX(i) + o * cd, y0 + pp.getY(i), fz + pp.getZ(i) + o * sd); }
    gambo.computeVertexNormals();
    ins.aggiungi(gambo, { coloreDi: (q) => _c.copy(gScuro).lerp(gChiaro, clamp((q.y - y0) / h, 0, 1)), tipo: 5 });
    // cappello: profilo che gira (lamelle sotto, cupola sopra), inclinato come la punta del gambo
    const cp = [];
    for (let q = 0; q <= 6; q++) { const t = q / 6; cp.push(new THREE.Vector2(Math.sin(t * PI * 0.5) * rc, -0.25 * rc + Math.cos(t * PI * 0.5) * rc * 0.75)); }
    cp.reverse();
    cp.unshift(new THREE.Vector2(rc * 0.25, -0.18 * rc));
    const cap = new THREE.LatheGeometry(cp, 9);
    const ys = -0.12 * rc;
    const sotto = Array.from({ length: cap.attributes.position.count }, (_, i) => cap.attributes.position.getY(i) < ys);
    _mf.makeRotationAxis(_ax.set(sd, 0, -cd), Math.atan((2 * piega) / h));
    cap.applyMatrix4(_mf);
    cap.translate(fx + piega * cd, y0 + h, fz + piega * sd);
    let iv = 0;
    ins.aggiungi(cap, { coloreDi: (q) => { const lam = sotto[iv++]; return _c.set(lam ? '#6fe8ff' : '#58c4d8').lerp(_b2.set('#c4f6ff'), lam ? 0 : clamp((q.y - (y0 + h)) / (rc * 0.6), 0, 1) * 0.45); }, tipo: 4, fase: fase * 6.3 });
  }
}

// =============================================================================================
// Il terreno: la lettiera dipinta (due scale che si mescolano: niente ripetizioni), zone di muschio e terra, la radura
// più chiara, le pozze di luce dove arrivano i raggi, le chiazze di sole che si muovono, l'ombra ai piedi dei giganti,
// il bagliore dei funghi. La foschia per vertice.
// =============================================================================================
// La luce ferma del terreno calcolata una volta in una mappa: le pozze dei raggi (R), l'ombra ai piedi dei giganti (G),
// il bagliore dei funghi (B), la radura (A). Fuori dalla mappa vale il suo bordo (tutto neutro).
const FO_MAPPA = { x0: -36, x1: 36, z0: -46, z1: 14, n: 256 };
function mappaLuceFO(R, pozze, funghi) {
  const { x0, x1, z0, z1, n } = FO_MAPPA;
  const dati = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    const z = z0 + ((j + 0.5) / n) * (z1 - z0);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) / n) * (x1 - x0);
      let pz = 0, ao = 1, fu = 0;
      for (const [px, qz, f, ang, lu = 3.0, la = 1.0] of pozze) {
        const dx = x - px, dz = z - qz, ax = Math.sin(ang), az = Math.cos(ang);
        const lungo = dx * ax + dz * az, largo = dx * az - dz * ax;
        pz += f * Math.exp(-((lungo / lu) ** 2) - ((largo / la) ** 2));
      }
      for (const [gx, gz, r] of FO.giganti) { const d = Math.hypot(x - gx, z - gz) / r; ao *= 1 - 0.55 * Math.exp(-((d / 2.6) ** 2)); }
      for (const [fx, fz, r, f] of funghi) fu += f * Math.exp(-((x - fx) ** 2 + (z - fz) ** 2) / (r * r));
      // la radura: più stretta in x che in z, così anche dalla camera di gioco il centro è più chiaro dei lati
      const rad = Math.exp(-((x / 9.5) ** 2) - (((z + 5) / 11) ** 2));
      const k = (j * n + i) * 4;
      dati[k] = Math.round(clamp(pz, 0, 1) * 255);
      dati[k + 1] = Math.round(clamp(ao, 0, 1) * 255);
      dati[k + 2] = Math.round(clamp(fu, 0, 1) * 255);
      dati[k + 3] = Math.round(clamp(rad, 0, 1) * 255);
    }
  }
  const t = R(new THREE.DataTexture(dati, n, n, THREE.RGBAFormat));
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
function suoloFO(R, o, tempo, pronto) {
  const nx = 112, nz = 84, zA = 24, zB = -112;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  for (let j = 0; j <= nz; j++) {
    const z = zA + (zB - zA) * Math.pow(j / nz, 1.75);
    const W = 30 + 1.05 * (zA - z);
    for (let i = 0; i <= nx; i++) {
      const x = -W + (2 * W * i) / nx;
      pos.set([x, quotaFO(x, z), z], (j * (nx + 1) + i) * 3);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const { x0, x1, z0, z1 } = FO_MAPPA;
  const uni = {
    tLettiera: { value: o.lettiera }, tFondo: { value: o.fondo }, tRumore: { value: texturaRumore() }, tLuce: { value: mappaLuceFO(R, o.pozze, o.funghi) },
    uTempo: tempo, uPronto: pronto,
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec3 vMondo;
      varying vec4 vFog;
      varying float vNy;
      ${GLSL_NEBBIA_FO}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz; vNy = normal.y;
        vFog = nebbiaFO(w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tLettiera, tRumore, tLuce;
      uniform float uTempo, uPronto;
      varying vec3 vMondo;
      varying vec4 vFog;
      varying float vNy;
      ${GLSL_TEMPO}
      ${GLSL_DITHER}
      void main() {
        vec2 p = vMondo.xz;
        vec3 a1 = texture2D(tLettiera, p * 0.25).rgb;
        vec3 a2 = texture2D(tLettiera, mat2(0.87, -0.5, 0.5, 0.87) * p * 0.183 + 0.31).rgb;
        vec3 z3 = texture2D(tRumore, (p * 0.05 + 3.3) * 0.125).rgb;
        vec4 m = texture2D(tLuce, (p - vec2(${f1(x0)}, ${f1(z0)})) / vec2(${f1(x1 - x0)}, ${f1(z1 - z0)}));
        vec3 alb = mix(a1, a2, smoothstep(0.38, 0.62, z3.r));
        // zone grandi: muschio più verde (fresco, non oliva) e più chiaro, terra più scura; il tutto un poco spento
        alb *= mix(vec3(0.8), vec3(0.97, 1.1, 0.98), smoothstep(0.35, 0.7, z3.g));
        alb = mix(vec3(dot(alb, vec3(0.299, 0.587, 0.114))), alb, 0.78);
        // la penombra fredda del bosco; la radura molto più chiara dei bordi (la luce che scende dall'apertura della volta)
        vec3 luce = ${col3('#7f8f9e', 0.9)} * (0.42 + 0.5 * m.a) * (0.8 + 0.2 * vNy) + ${col3('#dfe6e0', 1.6)} * m.a * m.a;
        // le macchie di sole tra le foglie: due strati che scorrono piano in versi diversi e tremano col vento
        vec2 tre = vec2(sin(uTempo * W(1500.0)), cos(uTempo * W(1900.0))) * 0.035;
        float f1 = texture2D(tRumore, (p * 1.3 + tre + vec2(uTempo * S(4.0), uTempo * S(3.0)) * 8.0) * 0.125).b;
        float f2 = texture2D(tRumore, (p * 0.8 - tre * 1.4 + vec2(-uTempo * S(3.0), uTempo * S(5.0)) * 8.0) * 0.125 + 0.37).g;
        float macchie = smoothstep(0.55, 0.66, f1) * smoothstep(0.42, 0.58, f2);
        float gruppi = smoothstep(0.4, 0.66, z3.b);
        // le pozze dove arrivano i raggi: calde, chiare, i bordi morbidi, e dentro le macchie più accese
        float pozza = m.r;
        luce += ${col3('#ffd39c', 5.5)} * pozza * (0.55 + 0.45 * macchie);
        luce += ${col3('#ffd39c', 3.2)} * macchie * smoothstep(0.25, 0.8, m.a) * gruppi;
        // fuori dalla radura (i lati, gli angoli davanti) più buio: i lottatori stanno nella luce
        vec3 c = alb * luce * m.g * (0.7 + 0.3 * smoothstep(0.15, 0.65, m.a));
        c += ${col3('#ffcf96', 0.07)} * (pozza * (0.6 + 0.4 * macchie) + macchie * smoothstep(0.25, 0.8, m.a) * gruppi * 0.5);
        // il bagliore azzurro dei funghi
        c += ${col3('#6fe8ff', 0.5)} * m.b * (0.85 + 0.15 * sin(uTempo * W(97.0)));
        c = mix(c, vFog.rgb, vFog.a);
        c = mix(${col3('#2c3330')}, c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'terreno';
  m.renderOrder = -1150;
  m.frustumCulled = false;
  m.userData.uni = uni;
  return m;
}

// ---- Il fondale: arco opaco dipinto (cielo, bagliore, file di tronchi nella foschia, la volta lontana) ----
function fondoFO(R, tFondo, pronto) {
  const n = 128, { r, y0, y1 } = FO.fondo;
  const pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= n; i++) {
    const th = -TH_MAX + (2 * TH_MAX * i) / n, u = uDaTheta(th);
    const x = Math.sin(th * GR) * r, z = ZC - Math.cos(th * GR) * r;
    pos.set([x, y0, z, x, y1, z], i * 6);
    uv.set([u, 0, u, 1], i * 4);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tFondo: { value: tFondo }, uPronto: pronto },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tFondo;
      uniform float uPronto;
      varying vec2 vUv;
      ${GLSL_FREDDO_FO}
      void main() {
        vec3 c = mix(mix(${col3('#5d6872')}, ${col3('#22272c')}, smoothstep(0.1, 0.7, vUv.y)), freddoFO(texture2D(tFondo, vUv).rgb), uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fondale'; m.renderOrder = -1000; m.frustumCulled = false;
  return m;
}

// ---- I raggi di sole: lame di luce dalla volta alla radura, sempre girate verso la camera, che respirano; dentro, la
// polvere che scende piano ----
// raggi: [[xa, ya, za], [xb, yb, zb], larghezza in alto, in basso, forza]
function raggiFO(R, raggi, tempo) {
  const n = raggi.length;
  const aA = new Float32Array(n * 4), aB = new Float32Array(n * 4), aF = new Float32Array(n * 4);
  raggi.forEach(([A, B, wa, wb, f], i) => { aA.set([...A, wa], i * 4); aB.set([...B, wb], i * 4); aF.set([f, i * 1.7 + 0.3, 40 + i * 13, 0], i * 4); });
  const geo = geometriaQuadratini(R, n, [['aA', 4, aA], ['aB', 4, aB], ['aF', 4, aF]]);
  const uni = { uTempo: tempo, tRumore: { value: texturaRumore() }, uForza: { value: 1 } };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec4 aA, aB, aF;
      varying vec2 vUv;
      varying vec4 vF;
      varying float vVicino, vLung;
      void main() {
        vUv = uv; vF = aF;
        float t = 1.0 - uv.y;
        vec3 P = mix(aA.xyz, aB.xyz, t);
        vec3 asse = aB.xyz - aA.xyz;
        vec3 lato = normalize(cross(asse, cameraPosition - P));
        P += lato * (uv.x - 0.5) * mix(aA.w, aB.w, t);
        vVicino = smoothstep(3.0, 12.0, length(P - cameraPosition));
        vLung = length(asse);
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo, uForza;
      varying vec2 vUv;
      varying vec4 vF;
      varying float vVicino, vLung;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        float t = 1.0 - vUv.y;
        float x = abs(vUv.x * 2.0 - 1.0);
        float traverso = pow(1.0 - x * x, 1.6);
        float lungo = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.8, 1.0, t)) * (1.0 - 0.35 * smoothstep(0.5, 0.85, t));
        float fili = 0.55 + 0.45 * fbmT(vec2(vUv.x * 2.2 + vF.y * 3.0, t * vLung * 0.05));
        float polvere = rumT(vec2(vUv.x * 6.0 + vF.y, t * vLung * 0.3 + uTempo * S(10.0) * 8.0));
        float respiro = 0.55 + 0.45 * sin(uTempo * W(vF.z) + vF.y * 4.0);
        respiro = 0.35 + 0.65 * respiro * respiro;
        float a = traverso * lungo * (fili + smoothstep(0.66, 0.8, polvere) * 0.4) * respiro * vF.x * uForza * vVicino;
        if (a < 0.003) discard;
        gl_FragColor = vec4(${col3('#ffcf94')} * a, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'raggi-di-sole'; m.frustumCulled = false; m.renderOrder = 3;
  m.userData.u = uni;
  return m;
}

// ---- Veli di nebbia: banchi verticali con la cima che si sfrangia e scorre; caldi davanti al bagliore, azzurri ai
// lati ----
// strati: { z, y, w, h, alfa, vel (giri della texture nel periodo), scala, seme, cima, basso }
function veliFO(R, strati, tempo) {
  const pos = [], uv = [], dati = [], dati2 = [], idx = [];
  for (const s of [...strati].sort((a, b) => a.z - b.z)) {
    const b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push((s.x ?? 0) + (u - 0.5) * s.w, s.y + v * s.h, s.z);
      uv.push(u, v);
      dati.push(s.alfa, Math.round(s.vel ?? 3), s.scala ?? 0.05, s.seme ?? 0);
      dati2.push(s.basso ?? 0.2, s.cima ?? 0.5);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 4));
  geo.setAttribute('aDati2', new THREE.Float32BufferAttribute(dati2, 2));
  geo.setIndex(idx);
  const uni = { uTempo: tempo, uForza: { value: 1 }, tRumore: { value: texturaRumore() } };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec4 aDati; attribute vec2 aDati2;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vW;
      void main() {
        vUv = uv; vDati = aDati; vDati2 = aDati2;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo, uForza;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vW;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        float x = vW.x * vDati.z + vDati.w * 17.0;
        // una lettura sola: r per la cima che si sfrangia, g per i fiocchi dentro (scorrono in giri interi)
        vec3 q = texture2D(tRumore, vec2(x * 0.55 + uTempo * S(8.0 * vDati.y), vUv.y * 0.9 + vDati.w * 3.1) * 0.125).rgb;
        float cima = vDati2.y + 0.3 * (q.r - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.34, cima + 0.04, vUv.y);
        a *= 0.5 + 0.5 * q.g;
        a *= smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        a *= smoothstep(0.0, vDati2.x, vUv.y);
        a *= vDati.x * uForza;
        if (a < 0.004) discard;
        // il colore: caldo dove dietro c'è il bagliore, grigio azzurro ai lati
        float xs = 0.07 * (14.0 - vW.z);
        float caldo = exp(-pow((vW.x - xs) / (3.5 + 0.15 * (14.0 - vW.z)), 2.0));
        vec3 c = mix(${col3('#56677c')}, ${col3('#c6a57c')}, caldo * 0.7);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'veli-di-nebbia'; m.renderOrder = 1; m.frustumCulled = false;
  m.userData.u = uni;
  return m;
}

// ---- Il bagliore dei funghi: aloni azzurri morbidi sopra ogni gruppo, che pulsano piano ----
function bagliFO(R, punti, tempo) {
  const n = punti.length;
  const aP = new Float32Array(n * 4);
  punti.forEach(([x, y, z, s], i) => aP.set([x, y, z, s], i * 4));
  const geo = geometriaQuadratini(R, n, [['aP', 4, aP]]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo },
    vertexShader: /* glsl */`
      attribute vec4 aP;
      uniform float uTempo;
      varying vec2 vUv;
      varying float vA;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        vA = 0.8 + 0.2 * sin(uTempo * W(97.0) + aP.x);
        vec4 mv = viewMatrix * vec4(aP.xyz, 1.0);
        mv.xy += position.xy * aP.w * vec2(1.0, 0.6);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying float vA;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = exp(-d * d * 4.5) * (1.0 - smoothstep(0.75, 1.0, d)) * vA * 0.3;
        if (a < 0.004) discard;
        gl_FragColor = vec4(${col3('#6fe8ff')} * a, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'bagliore-funghi'; m.frustumCulled = false; m.renderOrder = 4;
  return m;
}

// ---- Foglie che cadono girando (moto periodico: tornano dove erano al giro del periodo) ----
function foglieFO(R, tempo) {
  const foglia = new THREE.BufferGeometry();
  const P = [[0, 0.5, 0], [-0.22, 0.02, 0.05], [0, -0.5, 0], [0.22, 0.02, 0.05], [0, 0, -0.04]];
  const tri = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
  foglia.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => t.flatMap((k) => P[k])), 3));
  const n = 46;
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setAttribute('position', foglia.attributes.position);
  const r2 = casuale(503);
  const semi = new Float32Array(n * 4);
  for (let i = 0; i < semi.length; i++) semi[i] = r2();
  geo.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
  geo.instanceCount = n;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: tempo, uMin: { value: new THREE.Vector3(-26, 0, -30) }, uTaglia: { value: new THREE.Vector3(52, 13, 30) }, uDim: { value: 0.16 },
      uColA: { value: new THREE.Color('#b8834e') }, uColB: { value: new THREE.Color('#8a9450') }, uFoschia: { value: new THREE.Color('#5d6872') },
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uDim; uniform vec3 uMin, uTaglia;
      varying float vLuce, vMisto, vDist;
      ${GLSL_TEMPO}
      mat3 ruota(vec3 a, float ang) {
        a = normalize(a); float s = sin(ang), c = cos(ang), k = 1.0 - c;
        return mat3(k * a.x * a.x + c, k * a.x * a.y + a.z * s, k * a.x * a.z - a.y * s,
                    k * a.x * a.y - a.z * s, k * a.y * a.y + c, k * a.y * a.z + a.x * s,
                    k * a.x * a.z + a.y * s, k * a.y * a.z - a.x * s, k * a.z * a.z + c);
      }
      void main() {
        float f = aSeme.w * 40.0 + aSeme.y * 7.0;
        vec3 p = uMin + aSeme.xyz * uTaglia;
        p.y -= uTaglia.y * floor(38.0 + aSeme.w * 18.0) * (uTempo / 1200.0);
        p.x += uTaglia.x * floor(5.0 + aSeme.z * 5.0) * (uTempo / 1200.0) + sin(uTempo * W(floor(120.0 + aSeme.x * 80.0)) + f) * 0.9;
        p.z += cos(uTempo * W(floor(90.0 + aSeme.y * 60.0)) + f * 1.3) * 0.6;
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        float bordo = smoothstep(0.0, 0.05, q.y) * (1.0 - smoothstep(0.93, 1.0, q.y)) * smoothstep(0.0, 0.05, q.x) * (1.0 - smoothstep(0.95, 1.0, q.x));
        mat3 Rm = ruota(vec3(sin(f), 0.6 + cos(f * 1.7), sin(f * 2.3)), uTempo * W(floor(200.0 + aSeme.x * 300.0)) + f);
        vec3 v = Rm * (position * uDim * (0.7 + 0.6 * aSeme.z) * bordo);
        vec3 nv = normalize(normalMatrix * (Rm * vec3(0.0, 0.0, 1.0)));
        vLuce = abs(nv.z) * 0.7 + max(0.0, nv.y) * 0.3;
        vMisto = fract(aSeme.y * 9.1);
        vec4 mv = modelViewMatrix * vec4(p + v, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColA, uColB, uFoschia;
      varying float vLuce, vMisto, vDist;
      void main() {
        vec3 c = mix(uColA, uColB, step(0.6, vMisto)) * (0.45 + 0.6 * smoothstep(0.3, 0.6, vLuce));
        c = mix(c, uFoschia, smoothstep(14.0, 60.0, vDist) * 0.8);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'foglie-che-cadono'; m.frustumCulled = false;
  return m;
}

function costruisciForesta(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-foresta';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = giro(t, PERIODO); });
  const L = caricatore(R, CARTELLA);

  // le luci servono ai lottatori: penombra fredda, una luce calda da davanti a destra, il controluce dorato
  const luce = new THREE.DirectionalLight('#ffe2c4', 1.9);
  luce.position.set(8, 9, 12);
  const contro = new THREE.DirectionalLight('#ffc27a', 1.3);
  contro.position.set(2, 5, -14);
  const emisfero = new THREE.HemisphereLight('#9fb0c0', '#3a4038', 1.25);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#59626c', 30, 220);

  const tFondo = L.tex('foresta_fondo.webp');
  const tCiuffi = L.tex('foresta_ciuffi.webp', { lineare: true, anisotropia: 4 });
  const tLettiera = L.tex('foresta_lettiera.webp', { ripeti: true, anisotropia: 4 });
  gruppo.add(fondoFO(R, tFondo, L.pronto));

  // ---- legno: i giganti con radici e rami, il bosco di mezzo, il tronco caduto, i sassi ----
  const legno = new LegnoFO();
  const ciuffi = [];
  const [G1, G2, G3, G4] = FO.giganti;
  // rami: [quota di partenza, direzione (gradi, 0 = verso il fondo, + a destra), salita, lunghezza, raggio relativo, ciuffi]
  giganteFO(legno, ciuffi, G1, 1, { rami: [[5.2, 62, 0.42, 11, 0.36, 26], [6.6, 25, 0.62, 9, 0.3, 20], [8.5, 118, 0.5, 7, 0.26, 12], [11, -40, 0.7, 7, 0.26, 10], [13.5, 80, 0.75, 8, 0.24, 12]], chioma: 30 });
  giganteFO(legno, ciuffi, G2, -1, { rami: [[5.6, -68, 0.38, 12, 0.34, 28], [7.0, -28, 0.6, 9, 0.28, 18], [9.5, -115, 0.5, 7, 0.25, 12], [12, 30, 0.7, 7, 0.24, 10], [14, -85, 0.7, 8, 0.22, 12]], chioma: 34 });
  giganteFO(legno, ciuffi, G3, -1, { rami: [[6.4, -50, 0.5, 8, 0.3, 14], [9, -120, 0.55, 6, 0.26, 8], [11.5, 40, 0.7, 6, 0.24, 8]], chioma: 18, lati: 40, seg: 34 });
  giganteFO(legno, ciuffi, G4, 1, { rami: [[6.8, 50, 0.5, 8, 0.3, 14], [9.5, -30, 0.6, 6, 0.26, 8]], chioma: 18, lati: 40, seg: 34 });
  // il bosco di mezzo: tronchi sempre più lontani (lasciano libero il bagliore al centro)
  const mezzo = [[-6.5, -27, 0.95], [6.8, -31, 0.85], [-14.5, -36, 1.1], [15.5, -38, 1.0], [-2.2, -44, 0.8], [9.5, -49, 0.95], [-24, -44, 1.2],
    [26, -47, 1.15], [-10.5, -56, 1.0], [2.8, -62, 0.9], [18, -64, 1.1], [-33, -58, 1.3], [35, -60, 1.3], [-19, -72, 1.1], [-4.5, -76, 1.0], [10, -79, 1.05],
    [44, -36, 1.4], [-42, -32, 1.4]];
  mezzo.forEach(([x, z, r], i) => troncoFO(legno, x, z, r, 300 + i));
  // ciuffi alti del bosco di mezzo (fanno il tetto per le camere che guardano in alto)
  {
    const rc = casuale(812);
    for (const [x, z, r] of mezzo) {
      for (let k = 0; k < 4; k++) {
        const a = rc() * PI * 2, rr = 1.5 + rc() * 3;
        ciuffi.push({ p: [x + Math.cos(a) * rr, 17 + rc() * 9 + (-z) * 0.06, z + Math.sin(a) * rr * 0.6], d: 5.0 + rc() * 2.8, n: [Math.cos(a), 0.4 + rc() * 0.4, Math.sin(a)],
          cella: Math.floor(rc() * 3) + 0.3, mov: [0.04, 60 + Math.floor(rc() * 30), rc() * 6], vento: 0.1 });
      }
    }
  }
  // il tronco caduto a sinistra, davanti: sdraiato, muschio sopra, il taglio verso di noi
  {
    const p = [[-13.8, 0, -0.6], [-17.6, 0, -2.3], [-21.5, 0, -4.6], [-25.5, 0, -6.2]].map(([x, , z], i) => [x, quotaFO(x, z) + 0.55 - i * 0.05, z]);
    const cr = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)));
    const b = legno.tubo(cr, 22, 16, (t, fi) => 0.72 * (1 - 0.12 * t) * (1 + 0.04 * Math.sin(fi * 5 + t * 20)), { rMedio: 0.7, muschio: () => 0.75, ao: (t, fi, ex, ez, h) => clamp(0.45 + 0.55 * ss(0, 0.8, h), 0.35, 1) });
    const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2], al = Math.hypot(ax, ay, az);
    legno.bocca(b, 16, 0, p[0], [ax / al, ay / al, az / al], 733);
  }
  // i sassi col muschio
  [[-16.8, -1.2, 0.75, 0.7], [-11.4, -8.2, 0.55, 0.6], [16.2, -3.4, 1.0, 0.65], [14.6, -9.4, 0.6, 0.6], [22.5, -3.5, 0.8, 0.7], [-19.5, -12.5, 0.9, 0.6],
    [8.5, -21.5, 0.7, 0.6], [-8.8, -19.5, 0.6, 0.65], [27, -14, 1.2, 0.6], [-28.5, -9.5, 1.1, 0.65]].forEach(([x, z, r, a], i) => legno.sasso(x, z, r, a, 700 + i));
  const mLegno = new THREE.Mesh(legno.geometria(R), materialeLegnoFO(R, tFondo, L.pronto, tempo));
  mLegno.name = 'giganti-e-legno'; mLegno.renderOrder = -1300; mLegno.frustumCulled = false;
  gruppo.add(mLegno);

  // ---- le chiome ----
  const vento = { value: 0 };
  const chiome = chiomeFO(R, ciuffi, { atlante: tCiuffi, tFondo, pronto: L.pronto }, tempo, vento);
  chiome.renderOrder = -1250;
  gruppo.add(chiome);

  // ---- il sottobosco ----
  const ins = new Insieme();
  const rs = casuale(9031);
  const funghi = [];
  {
    // felci: ai piedi dei giganti, negli angoli davanti, dietro
    const posti = [];
    for (const [gx, gz, r] of FO.giganti) for (let k = 0; k < 5; k++) { const a = rs() * PI * 2, d = r * (1.9 + rs() * 1.4); posti.push([gx + Math.cos(a) * d, gz + Math.sin(a) * d, 0.7 + rs() * 0.5]); }
    for (let k = 0; k < 14; k++) posti.push([(rs() < 0.5 ? -1 : 1) * (13.2 + rs() * 9), 7 - rs() * 12, 0.7 + rs() * 0.6]);
    for (let k = 0; k < 10; k++) posti.push([(rs() - 0.5) * 50, -16 - rs() * 16, 0.8 + rs() * 0.6]);
    for (const [x, z, s] of posti) if (liberoFO(x, z)) felceFO(ins, rs, x, z, s);
    // erba
    for (let n = 0, tent = 0; n < 130 && tent < 2000; tent++) {
      const x = (rs() - 0.5) * 64, z = 9 - rs() * 40;
      if (!liberoFO(x, z)) continue;
      erbaFO(ins, rs, x, z, 0.22 + rs() * 0.3); n++;
    }
    // fiori a gruppetti
    const tinte = ['#f4f1e6', '#f1e9c2', '#c9c2ec', '#f4f1e6'];
    for (let g = 0, tent = 0; g < 11 && tent < 400; tent++) {
      const x = (rs() - 0.5) * 56, z = 6 - rs() * 30;
      if (!liberoFO(x, z)) continue;
      const tinta = tinte[g % tinte.length];
      for (let k = 0; k < 4 + Math.floor(rs() * 4); k++) { const fx = x + (rs() - 0.5) * 1.2, fz = z + (rs() - 0.5) * 1.2; if (liberoFO(fx, fz)) fioreFO(ins, rs, fx, fz, 0.16 + rs() * 0.16, tinta); }
      g++;
    }
    // funghi che brillano: tra le radici dei giganti (dal lato della camera, fuori dai contrafforti), accanto al tronco
    // caduto, qua e là dietro
    const gruppiFunghi = [];
    for (const [gx, gz, r] of FO.giganti) {
      const verso = Math.atan2(14 - gz, -gx);
      for (const [da, dd, n, gr] of (r > 1.6 ? [[-0.55, 2.9, 7, 1.2], [0.5, 3.3, 4, 0.85]] : [[-0.3, 3.1, 5, 0.95]])) {
        const a = verso + da, x = gx + Math.cos(a) * r * dd, z = gz + Math.sin(a) * r * dd;
        if (liberoFO(x, z)) gruppiFunghi.push([x, z, n, gr]);
      }
    }
    gruppiFunghi.push([-15.2, 0.9, 5, 1.0], [-5.8, -23.5, 3, 0.8], [8.6, -29.0, 4, 0.9]);
    for (const [x, z, n, gr] of gruppiFunghi) {
      funghiFO(ins, rs, x, z, n, gr * 1.35);
      funghi.push([x, z, 0.7 * gr, 0.22 * gr]);
    }
  }
  const sotto = new THREE.Mesh(ins.geometria(R), materialeSottoboscoFO(R, tFondo, L.pronto, tempo, vento));
  sotto.name = 'sottobosco'; sotto.renderOrder = -1200; sotto.frustumCulled = false;
  gruppo.add(sotto);

  // ---- il terreno ----
  const DR = new THREE.Vector3(0.3, 0.84, -0.46).normalize();          // verso il sole dei raggi
  const raggi = [[-5.0, -9.5, 0.5, 1.3, 0.3], [1.0, -12.5, 0.65, 1.7, 0.34], [6.0, -10.0, 0.45, 1.2, 0.24], [-2.0, -19.5, 0.8, 2.0, 0.24]]
    .map(([x, z, wa, wb, f]) => {
      const y = quotaFO(x, z), L = (15 - y) / DR.y;
      return [[x + DR.x * L, 15, z + DR.z * L], [x, y, z], wa, wb, f];
    });
  const angR = Math.atan2(-DR.x, -DR.z);
  const pozze = [...raggi.map(([A, B, , , f]) => [B[0], B[2], 0.75 + f, Math.atan2(B[0] - A[0], B[2] - A[2]), 3.2, 1.15]),
    [-2.2, -4.6, 0.55, angR, 2.6, 1.3], [4.2, -6.4, 0.45, angR, 2.2, 1.0], [0.6, -0.9, 0.3, angR, 4.6, 2.4]];   // l'ultima, larga, dove stanno i lottatori
  const suolo = suoloFO(R, { lettiera: tLettiera, fondo: tFondo, pozze, funghi }, tempo, L.pronto);
  gruppo.add(suolo);

  // ---- luce e aria ----
  const lame = raggiFO(R, raggi, tempo);
  const veli = veliFO(R, [
    { z: -20, y: -0.6, w: 90, h: 3.6, alfa: 0.26, vel: -2, scala: 0.07, seme: 2.7, cima: 0.55, basso: 0.25 },
    { z: -36, y: -0.8, w: 130, h: 6.5, alfa: 0.34, vel: 2, scala: 0.05, seme: 4.3, cima: 0.6, basso: 0.25 },
    { z: -60, y: -1.0, w: 190, h: 11, alfa: 0.4, vel: -1, scala: 0.04, seme: 6.1, cima: 0.62, basso: 0.25 },
  ], tempo);
  const polvere = creaParticelle2(R, {
    n: 160, seme: 502, tempo, nome: 'polvere-nei-raggi', min: [-8, 0.4, -27], taglia: [21, 13, 19], dim: [0.04, 0.09], vel: [0, 0.3, 0],
    colore: '#fff1d2', colore2: '#ffd9a0', opacita: 0.6, oscilla: [0.7, 0.8, 0.6], additivo: true, ordine: 4,
  });
  const lucciole = creaParticelle2(R, {
    n: 48, seme: 501, tempo, nome: 'lucciole', min: [-30, 0.25, -30], taglia: [60, 3.6, 36], dim: [0.13, 0.24],
    colore: '#e9ff9a', colore2: '#c9ff8a', opacita: 1, oscilla: [1.3, 0.5, 1.1], lampeggio: 1, forma: 1, additivo: true, ordine: 4,
  });
  const aloni = bagliFO(R, funghi.map(([x, z, r]) => [x, quotaFO(x, z) + 0.12, z, 0.8 * r]), tempo);
  const cadono = foglieFO(R, tempo);
  gruppo.add(lame, veli, polvere, lucciole, aloni, cadono);

  aggiornamenti.push((dt, t) => {
    const f = raffica(t + 11);
    vento.value = f;
  });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7723, detriti: ['#5b6b4c', '#3d4a38', '#7d6a52', '#a8b48a', '#2f3330', '#c9a36b'], polvere: ['#c4ccb8', '#7d8a7a'] },
  };
}

registraArena({
  id: 'deserto', nome: 'Dune dell’Arco Rosso', coloreTema: '#e0794f',
  descrizione: 'Sabbia increspata dal vento al tramonto, ai piedi di un immenso arco di arenaria rossa: torri di roccia a strati, colonne spezzate mezze sepolte, le ossa di una bestia enorme e le ombre lunghe sulla sabbia.',
}, costruisciDeserto);
registraArena({
  id: 'foresta', nome: 'Radura dei Giganti', coloreTema: '#6f9f7e',
  descrizione: 'Una radura di muschio tra alberi giganti dalle radici enormi: raggi di sole nella nebbia, felci, funghi che brillano d’azzurro, lucciole e foglie che cadono nella penombra.',
}, costruisciForesta);
