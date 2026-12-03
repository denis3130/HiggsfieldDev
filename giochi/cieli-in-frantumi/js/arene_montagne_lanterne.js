// «Cengia delle Nebbie» (montagne) e «Gola delle Lanterne» (lanterne), rifatte.
// Fondali dipinti col codice (assets/arene_montagne_lanterne/pittura.py) e cose vicine modellate e dipinte nello shader,
// con le convenzioni di arene_voidrise2.js (archi col centro in (0, ZC), cielo u = yaw, v = elevazione).
// Tempo: le animazioni negli shader usano uTempo = t mod PERIODO (1200 s) con frequenze che fanno giri interi nel periodo
// (W(k) = 2πk/PERIODO) e scorrimenti che fanno un numero intero di ripetizioni: dopo ore di gioco niente salta.
import { THREE, toon, materialeContorno, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { matrice, pezzo, unisci, piatta, texturaCanvas, GLSL_RUMORE, clamp } = KIT;
const { caricatore, raffica, texturaRumore, GLSL_FBM_T, GLSL_DITHER, geometriaMasso, unisciVertici, ZC, TH_MAX } = KIT_DIPINTI;
const CARTELLA = new URL('../assets/arene_montagne_lanterne/', import.meta.url).href;
const PI = Math.PI;
const GR = PI / 180;
const PERIODO = 1200;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

const GLSL_TEMPO = /* glsl */`
  #define TAU 6.2831853
  #define W(k) (6.2831853 * (k) / 1200.0)
  #define S(k) ((k) / 1200.0)`;
const GLSL_HASH = /* glsl */`
  float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;

// direzione (gradi) → vettore: yaw 0 = verso -z, + a destra; el + in su
function dirDa(yaw, el) {
  return new THREE.Vector3(Math.sin(yaw * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(yaw * GR) * Math.cos(el * GR));
}
const col3 = (h) => { _c.set(h); return `vec3(${_c.r.toFixed(4)}, ${_c.g.toFixed(4)}, ${_c.b.toFixed(4)})`; };
const g1 = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const liscio = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// =============================================================================================
// Pezzi comuni alle due arene
// =============================================================================================
// Forme modellate in una sola geometria (una draw call): posizione, normale, colore per vertice, tipo di superficie e
// movimento (aMov: per le stoffe distanza dal nodo, fase, lunghezza, 1).
class Insieme {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mov = []; this.tipo = []; this.idx = []; }
  aggiungi(geo, o = {}) {
    const g = geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.m) g.applyMatrix4(o.m);
    const p = g.attributes.position, nn = g.attributes.normal;
    const base = this.pos.length / 3;
    const fisso = o.colore !== undefined ? new THREE.Color(o.colore) : null;
    const gc = g.attributes.color, gm = g.attributes.aMov;
    for (let i = 0; i < p.count; i++) {
      _p.fromBufferAttribute(p, i); _n.fromBufferAttribute(nn, i);
      this.pos.push(_p.x, _p.y, _p.z);
      this.nor.push(_n.x, _n.y, _n.z);
      const c = fisso ?? (o.coloreDi ? o.coloreDi(_p, _n) : _c.fromBufferAttribute(gc, i));
      this.col.push(c.r, c.g, c.b);
      if (gm) this.mov.push(gm.getX(i), gm.getY(i), gm.getZ(i), gm.getW(i)); else this.mov.push(0, 0, 0, 0);
      this.tipo.push(o.tipo ?? 0);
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
    return geo;
  }
}

// Tubo lungo una curva con sezione sagomata raggio(t, φ), chiuso ai capi.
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

// Veli di nebbia: banchi verticali con la cima ondulata che scorrono (scorrimenti periodici).
// strati: { x, y, z, w, h, colore, alfa, vel (giri nel periodo), scala, seme, ry, basso, cima }
function creaVeli(R, strati, tempo, nome, ordine = 1) {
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
        float x = vX * vDati.z + uTempo * S(8.0 * vDati.y) + vDati.w * 17.0;
        float cima = vDati2.y + 0.3 * (fbmT(vec2(x * 0.55, vDati.w * 3.1 + uTempo * S(16.0))) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.32, cima + 0.04, vUv.y);
        a *= 0.5 + 0.5 * fbmT2(vec2(x * 1.6, vUv.y * 2.4 - uTempo * S(24.0) + vDati.w));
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

// Fiocchi e granelli con moto periodico in una scatola [min, taglia]: ognuno va a 'taglia × k / PERIODO' con k intero
// (al giro del periodo torna dov'era), oscilla, e le folate (uSposta, integrato in JS e riavvolto di 4 scatole) li
// spingono lungo x. Con 'allunga' diventano strisce lungo il vento, più lunghe nelle folate.
function creaFiocchi(R, o) {
  const n = o.n;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const rnd = casuale(o.seme ?? 1);
  const semi = new Float32Array(n * 4);
  for (let i = 0; i < semi.length; i++) semi[i] = rnd();
  geo.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
  geo.instanceCount = n;
  quad.dispose();
  const uni = {
    uTempo: o.tempo, uSposta: { value: 0 }, uRaffica: { value: 0 }, uOpacita: { value: o.opacita ?? 1 }, uAllunga: { value: o.allunga ?? 0 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) },
    uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) }, uVento: { value: new THREE.Vector3(...(o.vento ?? [1, 0, 0])).normalize() },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uOpacita, uSposta, uRaffica, uAllunga;
      uniform vec3 uMin, uTaglia, uVel, uOscilla, uVento;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        vec3 k = floor(uVel * (1.0 + 2.0 * aSeme.yzw) + 0.5);
        vec3 p = uMin + aSeme.xyz * uTaglia + uTaglia * k * (uTempo / 1200.0);
        p.x += uSposta * (floor(aSeme.w * 4.0) + 3.0) * 0.25;
        p += uOscilla * vec3(sin(uTempo * W(150.0 + floor(aSeme.y * 60.0)) + f), sin(uTempo * W(110.0 + floor(aSeme.z * 50.0)) + f * 1.7), sin(uTempo * W(90.0 + floor(aSeme.x * 40.0)) + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        vec3 b = smoothstep(vec3(0.0), vec3(0.06), q) * (1.0 - smoothstep(vec3(0.94), vec3(1.0), q));
        vAlfa = b.x * b.y * b.z * uOpacita * (0.5 + 0.5 * fract(aSeme.y * 13.7));
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec3 dv = (modelViewMatrix * vec4(uVento, 0.0)).xyz;
        vec2 dir = length(dv.xy) > 0.001 ? normalize(dv.xy) : vec2(1.0, 0.0);
        float lung = 1.0 + uAllunga * (0.3 + uRaffica);
        mv.xy += dir * position.x * s * lung + vec2(-dir.y, dir.x) * position.y * s;
        vAlfa *= smoothstep(1.5, 4.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = (pow(max(0.0, 1.0 - d), 1.6) * 0.7 + (1.0 - smoothstep(0.15, 0.32, d)) * 0.5) * vAlfa;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uColore, uColore2, vMisto), min(a, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
    blending: o.additivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.ordine ?? 3;
  mesh.name = o.nome ?? 'fiocchi';
  mesh.userData.u = uni;
  return mesh;
}

// Stormo che plana su un grande giro, ognuno col suo posto nello stormo; battono le ali a turno.
function creaStormo(R, rnd, n, colore, o) {
  const ala = [0, 0.05, 0, -0.55, 0.22, 0, -0.55, 0.1, 0, 0, 0.05, 0, -0.55, 0.1, 0, 0, -0.07, 0, -0.55, 0.22, 0, -1.25, -0.02, 0, -0.55, 0.1, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const mesh = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: colore, side: THREE.DoubleSide, fog: false })), n));
  mesh.name = 'stormo'; mesh.frustumCulled = false; mesh.renderOrder = 2;
  const dati = [];
  for (let i = 0; i < n; i++) {
    const fila = Math.floor((i + 1) / 2), lato = i % 2 ? 1 : -1;
    dati.push({ dx: lato * fila * 2.2 + (rnd() - 0.5) * 1.2, dz: fila * 1.8 + (rnd() - 0.5) * 1.4, dy: (rnd() - 0.5) * 1.5, fase: rnd() * PI * 2, battito: 6 + rnd() * 2, dim: 0.9 + rnd() * 0.4 });
  }
  const dir = new THREE.Vector3(), lat = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  mesh.userData.aggiorna = (t) => {
    const a = o.fase + t * o.w;
    const cx = o.cx + Math.cos(a) * o.rx, cz = o.cz + Math.sin(a) * o.rz, cy = o.cy + Math.sin(t * 0.21) * 2.5;
    dir.set(-Math.sin(a) * o.rx, 0, Math.cos(a) * o.rz).normalize().multiplyScalar(Math.sign(o.w));
    lat.set(-dir.z, 0, dir.x);
    const respira = 1 + 0.25 * Math.sin(t * 0.13);
    const yaw = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < n; i++) {
      const d = dati[i];
      _p.set(cx, cy + d.dy + Math.sin(t * 0.7 + d.fase) * 0.4, cz).addScaledVector(lat, d.dx * respira).addScaledVector(dir, -d.dz * respira);
      const plana = Math.sin(t * 0.45 + d.fase * 2) > -0.25;
      const ali = plana ? 0.5 + 0.08 * Math.sin(t * 1.4 + d.fase) : Math.sin(t * d.battito + d.fase);
      _q.setFromEuler(eul.set(0, yaw, Math.sin(a) * 0.15 * Math.sign(o.w), 'YXZ'));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim * (o.scala ?? 1), d.dim * ali * (o.scala ?? 1), d.dim * (o.scala ?? 1))));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// =============================================================================================
// «Cengia delle Nebbie» — tramonto d'alta quota, fedele alla miniatura di Denis (assets/arene_voidrise/arena_montagne.webp):
// il bagliore del sole basso tra le cime un poco a sinistra del centro, la coppia di cime a sinistra, il grande massiccio a
// destra (neve rosa e oro in cima, ombre azzurre sotto), la cima scura al centro davanti, il mare di nuvole tra le valli,
// a sinistra la roccia scura col palo. Si combatte su una cengia di neve e roccia a strati che finisce nel vuoto; oltre il
// ciglio la nebbia sale dal vuoto.
// Il fondale è in due shader: la cupola (cielo, raggi, nuvole alte, i tre livelli dipinti e le file di cuscini) e il piano
// del mare di nuvole (gobbe che scorrono e, davanti, gli stessi livelli): ogni pixel si calcola una volta sola.
// =============================================================================================
const MO = {
  sole: [-4.0, 1.5],                      // yaw, elevazione del sole (come ML_SOLE in pittura.py)
  // livelli dipinti sugli archi: raggio, y0, y1 (come ML_LIV in pittura.py)
  lontano: [400, -24, 90], catena: [270, -24, 110], medio: [150, -24, 26],
  // file di cuscini del mare (come ML_CUSCINI): texture, raggio, y0, y1, periodo (gradi), giri in 1200 s, spostamento u, foschia
  // dal più lontano al più vicino; le due file vicine salgono quasi al ciglio, grandi
  cuscini: [
    ['tC3', 230, -18, -2, 64, 1, 0.37, 0.4],
    ['tC3', 140, -18, -3, 64, 2, 0.0, 0.16],
    ['tC2', 85, -16, -1.5, 56, 3, 0.0, 0.05],
    ['tC1', 52, -14, 1.5, 50, 4, 0.55, 0.0],
  ],
  mare: -7,                               // quota del mare di nuvole: sale fin quasi sotto il ciglio
  ciglio: -10,                            // il ciglio della cengia dietro ai lottatori (z)
  bordo: -9.4,                            // da qui in là non c'è pavimento (per l'ombra dei lottatori)
  // pennacchi di neve sulle cime della catena: θ, y sull'arco, grandezza
  pennacchi: [[16.95, 78.4, 1.0], [11.8, 65.3, 0.7], [-14.5, 48.8, 0.8], [-21.8, 38.9, 0.55]],
  palo: [-8.6, -8.8],                    // a sinistra, dentro la camera di gioco (come nella miniatura)
  // masse di roccia scolpite (geometriaRupe): posto (x, quota della base, z) e forma. Ai due capi della cengia, dietro
  // il ciglio: una massa grande, la sua spalla, uno scoglio basso davanti e in fondo un torrione che sale dal vuoto e
  // chiude la cengia; nel mare di nuvole, scogli larghi che ne escono.
  masse: [
    { x: -21.5, y: -0.4, z: -15.6, rx: 6.4, rz: 5.0, h: 14.0, sotto: 12, strato: 3.0, rastrema: 0.42, piega: [0.9, 0.6], seme: 31 },
    { x: -26.8, y: 0, z: -10.6, rx: 4.3, rz: 3.6, h: 7.2, sotto: 4.5, strato: 2.2, rastrema: 0.3, piega: [-0.4, 0.3], seme: 33 },
    { x: -16.4, y: 0, z: -12.3, rx: 2.8, rz: 2.3, h: 3.4, sotto: 2.5, strato: 1.4, rastrema: 0.28, piega: [0.3, 0.2], seme: 34 },
    { x: -34, y: -22, z: -28, rx: 9.5, rz: 7.5, h: 40, sotto: 2, rastrema: 0.4, piega: [2.0, 0.5], blocchi: 1.4, seme: 35 },
    { x: 21.8, y: -0.4, z: -15.2, rx: 6.0, rz: 5.2, h: 15.5, sotto: 12, strato: 3.2, rastrema: 0.45, piega: [-0.8, 0.4], seme: 41 },
    { x: 26.4, y: 0, z: -10.0, rx: 4.0, rz: 3.6, h: 8.0, sotto: 4.5, strato: 2.3, rastrema: 0.32, piega: [0.4, 0.3], seme: 43 },
    { x: 17.2, y: 0, z: -12.6, rx: 2.6, rz: 2.2, h: 4.2, sotto: 2.5, strato: 1.5, rastrema: 0.3, piega: [-0.2, 0.3], seme: 44 },
    { x: 35, y: -22, z: -29, rx: 9.0, rz: 7.5, h: 38, sotto: 2, rastrema: 0.4, piega: [-2.0, 0.4], blocchi: 1.4, seme: 45 },
    { x: -43.4, y: -26, z: -44.7, rx: 7, rz: 6, h: 35, sotto: 0, rastrema: 0.35, piega: [1.5, 0], blocchi: 1.6, pilastri: 5, largo: 1.2, seme: 63 },
    { x: -50, y: -26, z: -58, rx: 12, rz: 9, h: 33, sotto: 0, rastrema: 0.35, piega: [2.5, 0], blocchi: 1.8, pilastri: 7, largo: 1.2, seme: 61 },
    { x: 43.4, y: -26, z: -44.7, rx: 7, rz: 6, h: 35, sotto: 0, rastrema: 0.35, piega: [-1.5, 0], blocchi: 1.6, pilastri: 5, largo: 1.2, seme: 69 },
    { x: 54, y: -26, z: -70, rx: 12, rz: 9, h: 35, sotto: 0, rastrema: 0.35, piega: [-2.5, 0.5], blocchi: 1.8, pilastri: 7, largo: 1.2, seme: 67 },
    { x: -86, y: -26, z: -108, rx: 15, rz: 11, h: 46, sotto: 0, rastrema: 0.4, piega: [3, -1], blocchi: 2, pilastri: 7, largo: 1.2, seme: 71 },
    { x: 104, y: -26, z: -134, rx: 15, rz: 11, h: 44, sotto: 0, rastrema: 0.4, piega: [-3, 0], blocchi: 2, pilastri: 7, largo: 1.2, seme: 73 },
  ],
  // massi ai piedi delle masse e, piccoli col cappuccio di neve, sul ciglio dietro dove si combatte: x, z, rx, rz, h, seme
  massi: [
    [-19.6, -10.6, 1.7, 1.4, 1.5, 401], [-23.6, -8.4, 2.0, 1.6, 1.8, 403], [-14.0, -10.2, 1.2, 1.0, 1.1, 405],
    [19.4, -10.4, 1.6, 1.3, 1.4, 407], [23.2, -7.4, 1.9, 1.6, 1.7, 409], [14.4, -10.4, 1.1, 0.9, 1.0, 411],
    [-11.9, -9.5, 0.8, 0.6, 0.7, 421], [-5.6, -9.8, 0.55, 0.45, 0.45, 423], [-1.8, -10.0, 0.4, 0.35, 0.32, 425],
    [3.4, -9.8, 0.6, 0.5, 0.5, 427], [8.2, -9.6, 0.75, 0.6, 0.62, 429], [11.7, -9.7, 0.9, 0.7, 0.8, 431],
  ],
  // sassi col cappuccio di neve: x, z, grandezza
  sassi: [
    [-7.4, -8.8, 0.3], [3.9, -8.9, 0.24], [8.7, -8.5, 0.32], [-3.1, -9.2, 0.18], [10.6, -8.8, 0.26], [-10.4, -8.0, 0.22],
    [-14.6, -6.2, 0.8], [-16.6, -2.6, 0.62], [-15.2, 3.0, 0.5], [-18.2, -8.2, 1.1], [-13.8, 8.0, 0.42],
    [14.8, -5.2, 0.72], [16.6, -1.2, 0.56], [15.6, 4.0, 0.46], [17.6, -9.0, 1.0], [14.1, 9.0, 0.44],
    [-22.5, -4.0, 1.8], [22.8, -3.0, 1.6], [-25.0, 4.0, 2.0], [25.5, 5.0, 1.9],
  ],
  // ciuffi d'erba secca: zone (x, z, mezza larghezza x, mezza larghezza z, quanti)
  erba: [[-19, -11, 5, 2.5, 8], [19, -11, 5, 2.5, 8], [-13.6, -9.3, 1.6, 0.5, 4], [13.6, -9.3, 1.6, 0.5, 4], [-15.6, 2, 2.2, 7, 7],
    [15.6, 3, 2.2, 7, 7], [-8.6, -8.8, 0.7, 0.4, 3], [-24, -4, 3, 6, 6], [24, -3, 3, 6, 6], [-10.5, -9.2, 1.2, 0.4, 2], [10.2, -9.2, 1.2, 0.4, 2]],
  // lastre di ghiaccio sulla cengia: x, z, raggi
  ghiaccio: [[-3.4, -7.7, 1.9, 0.75], [8.6, -7.1, 1.7, 0.7], [-15.4, 2.8, 2.0, 1.1], [14.6, 5.4, 1.7, 0.9]],
  // chiazze di roccia scoperta messe apposta (oltre a quelle del rumore): x, z, raggi
  chiazze: [[-10.6, -6.5, 1.5, 0.6], [9.8, -8.5, 1.3, 0.5], [-6.6, 4.4, 2.6, 0.95], [6.4, 4.0, 2.1, 0.8], [13.6, -4.2, 2.0, 1.2], [-14.2, 0.2, 1.7, 1.3]],
  // la traccia di passi: da davanti a sinistra fino al palo
  passi: [-15.6, 11.5, -9.2, -7.9],
};

// Il ciglio della cengia (z per ogni x): dietro ai lottatori a z ≈ -10 con qualche dente, ai lati gira all'indietro
// attorno alle torri di roccia.
function zCiglio(x) {
  const ax = Math.abs(x);
  return MO.ciglio + 0.32 * Math.sin(x * 0.83 + 1.3) + 0.22 * Math.sin(x * 2.1 + 0.4) + 0.1 * Math.sin(x * 4.7) - Math.max(0, ax - 13) ** 1.5 * 0.16;
}
// La quota della neve sulla cengia: piatta dove si combatte, dune basse dietro e davanti, ai lati sale verso le rocce;
// sul ciglio la neve portata dal vento fa un cornicione.
function quotaCengia(x, z) {
  const ax = Math.abs(x);
  const lato = liscio(13, 34, ax);
  let h = lato * lato * (6.5 + 1.5 * Math.sin(z * 0.21 + x * 0.13));
  const libero = Math.max(lato, liscio(-5.5, -8.5, z), liscio(8, 12, z));
  h += libero * (0.16 * Math.sin(x * 0.47 + z * 0.33 + 0.7) + 0.1 * Math.sin(x * 1.13 - z * 0.71 + 1.3) + 0.05 * Math.sin(x * 2.9 + z * 1.7));
  const d = z - zCiglio(x);
  h += 0.22 * liscio(2.4, 0.5, d) * (1 - lato * 0.6);
  return h;
}
// La cengia in una griglia: colonne in x (più fitte al centro), righe da davanti (z = 26) al ciglio, poi il labbro del
// cornicione e la parete che scende nel vuoto. aBordo: distanza dal ciglio (m, + verso l'interno) e parte (0 neve sopra,
// 1 labbro, 2 parete).
function geometriaCengia() {
  const NX = 181, NT = 56;
  const LABBRO = [[0.26, 0.12], [0.08, 0.12], [-0.06, -0.04], [0.0, -0.36], [0.16, -0.76]];
  const PARETE = [[-0.3, -1.9], [0.35, -3.4], [-0.55, -5.2], [0.15, -7.6], [-1.1, -11], [-0.4, -15.5], [-2.0, -21], [-1.4, -29], [-3.4, -41]];
  const righe = NT + LABBRO.length + PARETE.length;
  const pos = new Float32Array(NX * righe * 3), bor = new Float32Array(NX * righe * 2);
  for (let i = 0; i < NX; i++) {
    const t = (i / (NX - 1)) * 2 - 1;
    const x = 70 * (0.42 * t + 0.58 * t * t * t);
    const ze = zCiglio(x);
    const he = quotaCengia(x, ze + 0.5);
    for (let j = 0; j < righe; j++) {
      let z, y, b, parte;
      if (j < NT) {
        const s = j / (NT - 1);
        z = ze + 0.5 + (26 - ze - 0.5) * Math.pow(1 - s, 1.7);
        y = quotaCengia(x, z); b = z - ze; parte = 0;
      } else if (j < NT + LABBRO.length) {
        const [dz, dy] = LABBRO[j - NT];
        z = ze + dz; y = he + dy; b = dz; parte = 1;
      } else {
        const k = j - NT - LABBRO.length;
        const [dz, dy] = PARETE[k];
        // la parete: costoloni e canali che scendono (più marcati in basso), scaglioni e sporgenze irregolari (ogni
        // vertice un poco dentro o fuori, più in basso più mossa). aBordo.x: + sul costolone, - nel canale
        const hz = Math.sin(x * 12.9898 + k * 78.233) * 43758.5453, rz = hz - Math.floor(hz);
        const hy = Math.sin(x * 39.346 + k * 11.135) * 24634.6345, ry = hy - Math.floor(hy);
        const cost = Math.sin(x * 0.62 + 0.9 * Math.sin(x * 0.21 + 1.1) + k * 0.12);
        z = ze + dz + 0.45 * Math.sin(x * 0.7 + k * 1.3) + 0.3 * Math.sin(x * 1.9 + k) + (rz - 0.5) * (0.5 + k * 0.25) - cost * (0.25 + k * 0.3);
        y = he + dy + (k > 0 ? (ry - 0.5) * 0.8 : 0); b = cost; parte = 2;
      }
      const q = (j * NX + i);
      pos.set([x, y, z], q * 3);
      bor.set([b, parte], q * 2);
    }
  }
  const idx = [];
  for (let j = 0; j < righe - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBordo', new THREE.BufferAttribute(bor, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Rumore a valori in 3D (liscio) e la sua somma a ottave: serve a mosse e bozze delle rocce, calcolate una volta sola.
function rumore3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), u), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w);
}
function fbm3(x, y, z, ottave = 3) {
  let s = 0, a = 0.5, t = 0;
  for (let o = 0; o < ottave; o++) { s += a * rumore3(x, y, z); t += a; x = x * 2.03 + 1.7; y = y * 2.03 + 3.1; z = z * 2.03 + 5.3; a *= 0.5; }
  return s / t;
}

// Blocco di roccia di uno strato: una palla tagliata da piani come geometriaMasso, ma con i fianchi quasi dritti (piani
// quasi verticali), la cima larga e quasi piana (un poco inclinata: lì si posa la neve), qualche smusso tra la cima e i
// fianchi e il fondo piano. Le normali restano lisce: gli spigoli sono addolciti, la luce scivola sulle facce larghe.
// Misure come geometriaMasso (y da -0.3 a circa 0.47, largo circa 1.6).
const _pb = new THREE.Vector3();
function geometriaBlocco(seme, dettaglio = 2) {
  const g = unisciVertici(new THREE.IcosahedronGeometry(1, dettaglio));
  const p = g.attributes.position;
  const rnd = casuale(seme);
  const piani = [];
  const nf = 6 + Math.floor(rnd() * 3), a0 = rnd() * PI * 2;
  for (let i = 0; i < nf; i++) {
    const a = a0 + ((i + (rnd() - 0.5) * 0.7) / nf) * PI * 2;
    piani.push([new THREE.Vector3(Math.cos(a), (rnd() - 0.6) * 0.45, Math.sin(a)).normalize(), 0.64 + rnd() * 0.14]);
  }
  // gli smussi in cima (dove la neve fa l'orlo, che si vede anche da sotto) e in fondo (niente pancia tonda)
  for (let i = 0; i < 4; i++) {
    const a = a0 + ((i + 0.5 + (rnd() - 0.5) * 0.5) / 4) * PI * 2;
    piani.push([new THREE.Vector3(Math.cos(a), 0.8 + rnd() * 0.6, Math.sin(a)).normalize(), 0.73 + rnd() * 0.07]);
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * PI * 2;
    piani.push([new THREE.Vector3(Math.cos(a), -0.8 - rnd() * 0.4, Math.sin(a)).normalize(), 0.66 + rnd() * 0.06]);
  }
  const cima = new THREE.Vector3((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6).normalize();
  piani.push([cima, 0.5 + rnd() * 0.1]);
  piani.push([new THREE.Vector3(0, -1, 0), 0.5]);
  const f1 = rnd() * 9, f2 = rnd() * 9;
  for (let i = 0; i < p.count; i++) {
    _pb.fromBufferAttribute(p, i);
    for (let k = 0; k < 2; k++) for (const [n, d] of piani) { const e = _pb.dot(n) - d; if (e > 0) _pb.addScaledVector(n, -e); }
    // facce non perfettamente piane: si gonfiano e si scavano un poco in orizzontale (la cima resta quasi piana)
    const k = 1 + 0.06 * Math.sin(_pb.x * 3.1 + _pb.z * 2.3 + f1) + 0.04 * Math.sin(_pb.y * 5.7 - _pb.x * 2.9 + f2) + 0.025 * Math.sin(_pb.z * 9.1 + _pb.y * 7.3);
    p.setXYZ(i, _pb.x * k, (_pb.y + 0.5) * 0.7 - 0.3 + 0.012 * Math.sin(_pb.x * 6.3 + _pb.z * 4.1 + f2), _pb.z * k);
  }
  g.computeVertexNormals();
  return g;
}

// Rupe: una massa di roccia come le rocce del disegno, fatta di pilastri affiancati di altezze diverse (il più alto in
// mezzo, gli altri attorno e più bassi verso il bordo): la sagoma in cima è a gradini, spezzata, con fessure verticali tra
// un pilastro e l'altro. Ogni pilastro è fatto di blocchi (geometriaBlocco) più alti che larghi, uno sopra l'altro,
// ognuno un poco più stretto e spostato: tra un blocco e l'altro resta una cengia dove si posa la neve (gli strati). Sotto
// il terreno (y < 0) i blocchi sono più grossi e più semplici. Coordinate locali: y = 0 è il terreno, sotto scende di
// 'sotto' m.
// aMov: (chiuso: in fondo a ogni blocco, tinta del blocco, quota, -t con t da 0 in fondo al blocco a 1 in cima).
function geometriaRupe(seme, o) {
  const rnd = casuale(seme);
  const { rx, rz, h } = o;
  const sotto = o.sotto ?? 1, rastrema = o.rastrema ?? 0.4, [pgx, pgz] = o.piega ?? [0, 0];
  const ins = new Insieme();
  let nb = 0;
  const blocco = (sx, hh, sz, x, y0, z, giu, incl) => {
    const g = giu ? geometriaMasso(seme * 37 + nb * 7, 1, 0.62, 12) : geometriaBlocco(seme * 37 + nb * 7, o.dett ?? 2);
    nb++;
    g.scale(sx, hh / 0.75, sz);
    g.rotateY(rnd() * PI * 2);
    g.rotateX(incl[1] + (rnd() - 0.5) * 0.06);
    g.rotateZ(-incl[0] + (rnd() - 0.5) * 0.06);
    g.translate(x, y0 + 0.4 * hh, z);
    const p = g.attributes.position, mv = new Float32Array(p.count * 4), tinta = rnd();
    for (let i = 0; i < p.count; i++) {
      const t = clamp((p.getY(i) - y0) / hh, 0, 1);
      mv[i * 4] = (1 - liscio(0, 0.25, t)) * 0.45;
      mv[i * 4 + 1] = tinta;
      mv[i * 4 + 2] = p.getY(i);
      mv[i * 4 + 3] = -t * 0.99;
    }
    g.setAttribute('aMov', new THREE.BufferAttribute(mv, 4));
    ins.aggiungi(g, { colore: '#ffffff' });
  };
  // i pilastri: il primo in mezzo, gli altri in giro (in ordine, così non lasciano buchi), più bassi verso il bordo
  const np = o.pilastri ?? 4 + Math.floor(rnd() * 3);
  const a0 = rnd() * PI * 2;
  const pil = [];
  for (let i = 0; i < np; i++) {
    const a = a0 + ((i - 1 + (rnd() - 0.5) * 0.5) / (np - 1)) * PI * 2;
    const r = i === 0 ? 0 : 0.5 + rnd() * 0.3;
    const w = (i === 0 ? 0.6 + rnd() * 0.1 : 0.36 + rnd() * 0.18) * (o.largo ?? 1);
    const alt = i === 0 ? h : h * (0.3 + rnd() * 0.55) * (1.15 - 0.45 * r);
    pil.push({ x: Math.cos(a) * r * rx * 0.72, z: Math.sin(a) * r * rz * 0.72, w, alt, incl: [Math.cos(a) * r * 0.08, Math.sin(a) * r * 0.08] });
  }
  for (const P of pil) {
    // sotto il terreno: un blocco grosso e semplice (fino a dove si vede, nel vuoto)
    let y = -sotto;
    if (sotto > 2.5) {
      blocco(rx * P.w * 1.15, sotto + 0.6, rz * P.w * 1.15, P.x * 1.05, y, P.z * 1.05, true, [0, 0]);
      y = -0.6;
    }
    let ox = 0, oz = 0;
    while (y < P.alt - 0.4) {
      const yy = clamp(y / h, 0, 1);
      const k = 1 - rastrema * yy;
      const wx = rx * P.w * k, wz = rz * P.w * k;
      // blocchi più alti che larghi; l'ultimo arriva in cima (niente fette sottili)
      let hs = Math.min(P.alt - y, (wx + wz) * (0.75 + rnd() * 0.55) * (o.blocchi ?? 1));
      if (P.alt - y - hs < (wx + wz) * 0.4) hs = P.alt - y;
      ox += (rnd() - 0.5) * wx * 0.16; oz += (rnd() - 0.5) * wz * 0.16;
      const sx = wx * (0.9 + rnd() * 0.16), sz = wz * (0.9 + rnd() * 0.16);
      // la fetta che avanza in cima dopo l'ultimo blocco (sembrava un piatto posato sul pilastro): niente blocco, ma
      // gli stessi numeri casuali, così le altre rocce restano quelle
      if (hs < (wx + wz) * 0.3) { nb++; rnd(); rnd(); rnd(); rnd(); }
      else blocco(sx, hs * 1.06, sz, P.x + ox + pgx * yy * yy, y, P.z + oz + pgz * yy * yy, false, P.incl);
      y += hs * 0.94;
    }
  }
  // ai piedi, fuori terra: qualche blocco basso caduto
  const ncad = o.caduti ?? 0;
  for (let i = 0; i < ncad; i++) {
    const a = rnd() * PI * 2, s = (0.22 + rnd() * 0.14) * (rx + rz) * 0.5;
    blocco(s * 1.2, s * (0.7 + rnd() * 0.4), s, Math.cos(a) * rx * 0.95, -s * 0.25, Math.sin(a) * rz * 0.95, false, [(rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3]);
  }
  return ins.geometria((x) => x);
}

// Ciuffo d'erba secca: steli sottili (nastri) che partono dal piede e si aprono a ventaglio, piegati in punta; scuri al
// piede e color paglia chiara in punta. aMov: (punto lungo lo stelo 0…1, fase, lunghezza, 2): nello shader si piegano col
// vento.
function geometriaCiuffo(rnd, x, y, z, n, alto) {
  const pos = [], mov = [], col = [], idx = [];
  const c0 = new THREE.Color('#5e4a46'), c1 = new THREE.Color('#a8845c'), c2 = new THREE.Color('#ecc88c'), cc = new THREE.Color();
  const fase = rnd() * PI * 2;
  for (let k = 0; k < n; k++) {
    const a = rnd() * PI * 2, apre = 0.2 + rnd() * 0.5;
    const L = alto * (0.55 + rnd() * 0.6), w = 0.016 + rnd() * 0.014;
    const dx = Math.cos(a), dz = Math.sin(a);
    const ox = x + dx * 0.05 * rnd(), oz = z + dz * 0.05 * rnd();
    const fk = fase + rnd() * 0.8;
    const b = pos.length / 3;
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      const r = Math.sin(apre) * L * t + 0.3 * L * t * t * apre;
      const hh = Math.cos(apre) * L * t - 0.14 * L * t * t;
      const px = ox + dx * r, pz = oz + dz * r, py = y + hh;
      const ww = w * (1 - t * 0.85);
      pos.push(px - dz * ww, py, pz + dx * ww, px + dz * ww, py, pz - dx * ww);
      if (t < 0.5) cc.copy(c0).lerp(c1, t * 2); else cc.copy(c1).lerp(c2, (t - 0.5) * 2);
      for (let q = 0; q < 2; q++) { mov.push(t, fk, L, 2); col.push(cc.r, cc.g, cc.b); }
      if (j < 3) { const q = b + j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aMov', new THREE.Float32BufferAttribute(mov, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Striscia di stoffa legata al palo: parte dal nodo e va col vento, la larghezza in verticale. aMov: distanza dal nodo,
// fase, lunghezza, 1 (nello shader sventola con un'onda che corre verso la punta).
function geometriaStriscia(da, dir, lung, larg, fase, nSeg = 18) {
  const pos = [], mov = [], idx = [];
  for (let j = 0; j <= nSeg; j++) {
    const s = (j / nSeg) * lung;
    const w = larg * (1 - 0.25 * (j / nSeg));
    const cx = da.x + dir.x * s, cy = da.y - 0.06 * s * s, cz = da.z + dir.z * s;
    for (const k of [-0.5, 0.5]) { pos.push(cx, cy + k * w, cz); mov.push(s, fase, lung, 1); }
    if (j < nSeg) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aMov', new THREE.Float32BufferAttribute(mov, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// La luce del tramonto sulle cose vicine, come sui monti dipinti (pittura.py, ml_tono): il sole è dietro le cime, quindi
// la luce si prende nel piano dello schermo (la parte del sole perpendicolare allo sguardo, più un poco dall'alto): da ogni
// camera le facce che guardano il bagliore sono calde (rosa e oro) e le altre in ombra blu, con sfumature morbide.
// tonoRoccia: la roccia con la sua tinta (alb) e quanto è chiusa (negli spacchi, sotto gli strapiombi); tonoNeve: la neve.
const GLSL_TRAMONTO = /* glsl */`
  vec3 luceTramonto(vec3 S, vec3 v) {
    vec3 perp = S - dot(S, v) * v;
    float lp = length(perp);
    perp = lp > 1e-4 ? perp / lp : vec3(0.0, 1.0, 0.0);
    return normalize(perp * 0.85 + vec3(0.0, 0.3, 0.0) - v * 0.05);
  }
  vec3 tonoRoccia(vec3 alb, vec3 n, vec3 L, float chiuso) {
    float nl = dot(n, L);
    float sole = smoothstep(0.02, 0.5, nl) * (1.0 - chiuso * 0.9);
    vec3 ombra = mix(${col3('#2e3168')}, ${col3('#5560b0')}, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 caldo = mix(vec3(0.98, 0.38, 0.42), vec3(1.22, 0.64, 0.36), smoothstep(0.45, 1.0, nl));
    return alb * mix(ombra, caldo, sole) * (1.0 - chiuso * 0.4);
  }
  vec3 tonoNeve(vec3 n, vec3 L, float chiuso) {
    float nl = dot(n, L);
    vec3 o = mix(${col3('#5c64aa')}, ${col3('#8c8ecc')}, smoothstep(0.3, 1.0, n.y));
    vec3 l = mix(${col3('#f2c4c6')}, ${col3('#ffe2be')}, smoothstep(0.45, 1.0, nl));
    return mix(o, l, smoothstep(0.0, 0.5, nl) * (1.0 - chiuso * 0.7));
  }`;

// Materiale delle cose modellate della cengia (masse di roccia, massi e sassi, palo, stoffe, erba): la luce del tramonto
// nel piano dello schermo (GLSL_TRAMONTO), neve su tutto quello che guarda in su e ai piedi delle rocce (aMov.z: la quota
// sopra la neve), il controluce caldo solo sui fianchi, i piedi che si perdono nel mare di nuvole, foschia verso
// l'orizzonte dipinto. tipo: 0 roccia (aMov: chiuso, tinta dello strato), 1 legno, 2 stoffa (in controluce si accende),
// 3 sassi, 4 erba secca. aMov.w: 1 la stoffa sventola, 2 l'erba si piega col vento.
function materialeCengia(R, o, tempo, uRaffica) {
  return R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: tempo, uRaffica, uPronto: o.pronto, tCielo: { value: o.tCielo }, tRumore: { value: texturaRumore() },
      uSole: { value: o.sole.clone().normalize() }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aMov;
      attribute float aTipo;
      uniform float uTempo, uRaffica;
      varying vec3 vN, vMondo, vCol;
      varying vec4 vMov;
      varying float vTipo, vPiega;
      ${GLSL_TEMPO}
      void main() {
        vec3 p = position;
        vPiega = 0.0;
        if (aMov.w > 1.5) {
          // l'erba secca: lo stelo si piega col vento (verso +x), più in punta e nelle folate, e ondeggia
          float t = aMov.x, fa = aMov.y, k = t * t * aMov.z;
          float o1 = sin(uTempo * W(1300.0) + fa) * 0.65 + sin(uTempo * W(2900.0) + fa * 2.3) * 0.35;
          p.x += k * (0.12 + 0.3 * uRaffica + o1 * (0.06 + 0.1 * uRaffica));
          p.z += k * o1 * 0.05;
          p.y -= k * t * (0.04 + 0.12 * uRaffica);
        } else if (aMov.w > 0.5) {
          // la stoffa sventola: un'onda che corre verso la punta, più ampia verso la punta e nelle folate
          float s = aMov.x, a = s / aMov.z, fa = aMov.y, q = aMov.z / 1.7;
          float o1 = sin(s * 3.4 - uTempo * W(1500.0) + fa), o2 = sin(s * 6.3 - uTempo * W(2300.0) + fa * 1.7);
          float onda = o1 * 0.65 + o2 * 0.35;
          p.z += onda * a * (0.16 + 0.22 * uRaffica) * q;
          p.y += (sin(s * 2.3 - uTempo * W(1100.0) + fa) * a * (0.06 + 0.08 * uRaffica) - a * a * 0.22 * (1.0 - uRaffica)) * q;
          p.x -= a * a * 0.18 * (1.0 - uRaffica) * q;
          vPiega = cos(s * 3.4 - uTempo * W(1500.0) + fa) * a;
        }
        vCol = color;
        vTipo = aTipo;
        vMov = aMov;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vMondo = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSole, uFoschiaDa;
      uniform sampler2D tCielo;
      uniform float uPronto;
      varying vec3 vN, vMondo, vCol;
      varying vec4 vMov;
      varying float vTipo, vPiega;
      ${GLSL_FBM_T}
      ${GLSL_TRAMONTO}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vMondo);
        float dist = length(cameraPosition - vMondo);
        float t = floor(vTipo + 0.5);
        vec3 L = luceTramonto(uSole, v);
        vec3 N1 = texture2D(tRumore, (vMondo.xz * 0.7 + vMondo.y * vec2(0.37, -0.29)) * 0.125).rgb;
        vec3 alb = vCol;
        vec3 c;
        if (t == 0.0 || t == 3.0) {
          // le facce larghe dei blocchi tagliati: la normale della faccia vera pesa metà, così ogni piano prende una luce
          // sola (caldo o blu) e gli spigoli restano morbidi
          vec3 nf = normalize(cross(dFdx(vMondo), dFdy(vMondo)));
          if (dot(nf, v) < 0.0) nf = -nf;
          n = normalize(mix(n, nf, t == 0.0 ? 0.08 : 0.15));
          // la roccia: strati sottili che ondeggiano dentro gli strati grandi, la tinta di ogni strato, macchie
          vec3 N2 = texture2D(tRumore, vec2(vMondo.x * 0.11 + vMondo.z * 0.09, vMondo.y * 0.05) + 0.5).rgb;
          float s = sin(vMondo.y * 4.3 + (N2.g - 0.5) * 6.0 + (N1.b - 0.5) * 2.0);
          // ogni strato è più chiaro in cima (dove prende la luce) e scuro in fondo, come una pennellata
          float tq = clamp(-vMov.w, 0.0, 1.0);
          alb *= (0.88 + 0.1 * smoothstep(-0.7, 0.8, s)) * (0.86 + 0.22 * vMov.y) * (0.9 + (N1.g - 0.5) * 0.3) * (0.84 + 0.22 * smoothstep(0.1, 0.9, tq));
          // righe sottili degli strati, a pezzi, e crepe verticali che scendono lungo le facce (da lontano spariscono)
          float yS = (vMondo.y + (N2.g - 0.5) * 2.2 + (N1.b - 0.5) * 0.8) * 0.85;
          float wy = fwidth(yS);
          float riga = (1.0 - smoothstep(0.0, 0.05 + wy, fract(yS))) * smoothstep(0.5, 0.7, N2.r) * (1.0 - smoothstep(0.12, 0.35, wy));
          vec2 pf = abs(n.xz) / (abs(n.x) + abs(n.z) + 1e-4);
          float cx = texture2D(tRumore, vec2(vMondo.x * 0.07, vMondo.y * 0.016) + 0.17).r;
          float cz = texture2D(tRumore, vec2(vMondo.z * 0.07, vMondo.y * 0.016) + 0.61).r;
          float lc = mix(abs(cx - 0.5), abs(cz - 0.5), pf.x);
          float crepa = (1.0 - smoothstep(0.0, 0.008 + fwidth(lc) * 1.3, lc)) * smoothstep(0.46, 0.62, N2.b) * (1.0 - smoothstep(0.02, 0.05, fwidth(lc))) * (1.0 - smoothstep(0.55, 0.8, abs(n.y)));
          alb *= 1.0 - max(riga * 0.22, crepa * 0.5);
          float chiuso = clamp(vMov.x, 0.0, 1.0);
          vec3 nn = normalize(n + (N1 - 0.5) * 0.35);
          c = tonoRoccia(alb, nn, L, chiuso);
          // la neve: su tutto quello che guarda in su (le cenge tra gli strati, la cima, i cappucci dei sassi) e ai piedi
          float neve = smoothstep(0.5, 0.72, nn.y + (N2.r - 0.5) * 0.45);
          // in cima a ogni blocco la neve fa il cappuccio sullo smusso: da sotto si vede come un orlo bianco
          neve = max(neve, smoothstep(0.84, 0.95, tq + (N2.r - 0.5) * 0.14) * smoothstep(0.12, 0.42, nn.y) * (1.0 - t / 3.0));
          float piede = (1.0 - smoothstep(0.05, 0.75, vMov.z + (N2.b - 0.5) * 0.9)) * smoothstep(-0.4, 0.2, n.y);
          neve = max(neve, piede) * (1.0 - chiuso * 0.5);
          c = mix(c, tonoNeve(nn, L, chiuso), neve);
          // controluce morbido sui fianchi verso il sole, solo da vicino
          float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(0.0, 0.6, dot(n, uSole)) * (1.0 - smoothstep(0.45, 0.9, n.y));
          c = mix(c, ${col3('#ffcfa2')}, clamp(rim * 1.2, 0.0, 1.0) * 0.32 * (1.0 - smoothstep(30.0, 60.0, dist)));
        } else if (t == 1.0) {
          alb *= 0.78 + 0.3 * smoothstep(0.2, 0.8, N1.b) + 0.1 * sin(vMondo.y * 31.0 + N1.r * 9.0);
          c = tonoRoccia(alb, n, L, 0.0) * 1.15;
        } else if (t == 2.0) {
          // stoffa sottile: in controluce il sole basso la attraversa e si accende; le pieghe dell'onda
          float tras = smoothstep(-0.2, 0.9, dot(-v, uSole));
          c = alb * (0.55 + 0.18 * vPiega) + alb * vec3(1.0, 0.72, 0.45) * tras * (0.55 + 0.3 * vPiega);
        } else {
          // l'erba secca: blu in ombra, calda dove guarda il bagliore, la punta in controluce si accende d'oro
          float tras = smoothstep(-0.3, 0.9, dot(-v, uSole));
          c = alb * mix(vec3(0.5, 0.54, 0.86), vec3(1.05, 0.88, 0.78), smoothstep(-0.3, 0.6, dot(n, L)) * 0.7 + 0.15);
          c += alb * vec3(1.0, 0.72, 0.4) * tras * vMov.x * 0.55;
        }
        // i piedi delle rocce si perdono nel mare di nuvole
        c = mix(c, ${col3('#5c5084')}, smoothstep(${(MO.mare + 5).toFixed(1)}, ${(MO.mare - 1).toFixed(1)}, vMondo.y) * 0.92);
        if (dist > uFoschiaDa.x) {
          vec3 dv = -v;
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 2.0 + 12.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z * uPronto);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
}

function costruisciMontagne(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-montagne';
  gruppo.userData.bordo = MO.bordo;
  const agg = [];
  const tempo = { value: 0 };
  const uRaffica = { value: 0 };
  const vento = { sposta: 0, neve: 0 };
  agg.push((dt, t) => {
    tempo.value = t % PERIODO;
    const f = raffica(t + 7);
    uRaffica.value = f;
    vento.sposta = (vento.sposta + (2 + 9 * f) * dt) % 400;
  });
  const L = caricatore(R, CARTELLA);
  const pronto = L.pronto;
  const rnd = casuale(5519);
  const SOLE = dirDa(MO.sole[0], MO.sole[1]);
  const SOLE_ALTO = dirDa(MO.sole[0], 14);              // per la luce sulle cose vicine: il sole un poco più alto

  // Luci per i lottatori: chiave fredda e chiara da davanti a sinistra, controluce caldo del tramonto, cielo lilla e
  // rimbalzo chiaro dalla neve.
  const luce = new THREE.DirectionalLight('#ffe4d6', 1.9);
  luce.position.set(-8, 7, 12);
  const contro = new THREE.DirectionalLight('#ffae78', 1.45);
  contro.position.set(-2, 3, -14);
  const emisfero = new THREE.HemisphereLight('#aaa4dc', '#e2cee2', 1.15);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#c9a2b4', 90, 600);

  const tCielo = L.tex('montagne_cielo.webp', { ripetiX: true });
  const tNuvole = L.tex('montagne_nuvole.webp', { ripetiX: true });
  const tRumore = texturaRumore();
  const U = {
    tLontano: { value: L.tex('montagne_lontano.webp') }, tCatena: { value: L.tex('montagne_catena.webp') }, tMedio: { value: L.tex('montagne_medio.webp') },
    tC1: { value: L.tex('montagne_cuscini1.webp', { ripetiX: true }) }, tC2: { value: L.tex('montagne_cuscini2.webp', { ripetiX: true }) },
    tC3: { value: L.tex('montagne_cuscini3.webp', { ripetiX: true }) },
    uF: { value: MO.cuscini.map(([, r, y0, y1, per]) => new THREE.Vector4(r, y0, y1, per)) },
    uG: { value: MO.cuscini.map(([, , , , , giri, du, velo]) => new THREE.Vector3(giri, du, velo)) },
    tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, tRumore: { value: tRumore }, uTempo: tempo, uPronto: pronto, uSole: { value: SOLE },
  };
  const v3 = (a) => `vec3(${a.map(g1).join(', ')})`;
  // ∫0..x dt/(1+t^4): la u degli archi dipinti (fitta al centro), la stessa di pittura.py
  const intQ = (x) => 0.1767767 * Math.log((x * x + Math.SQRT2 * x + 1) / (x * x - Math.SQRT2 * x + 1)) + 0.3535534 * Math.atan2(Math.SQRT2 * x, 1 - x * x);
  const fascia = (i) => `stendi(g, fasciaCuscini(${MO.cuscini[i][0]}, ro, rd, uF[${i}], uG[${i}], scia, orizz, dMax));`;
  // i livelli si stendono uno sull'altro in uno spazio «chiaro» (radice quadrata: costa poco e i bordi sfumano come nel
  // dipinto); un livello più lontano di dMax (nel piano del mare: la distanza del mare) non si guarda nemmeno
  const GLSL_FONDALE = /* glsl */`
    uniform sampler2D tLontano, tCatena, tMedio, tC1, tC2, tC3;
    uniform vec4 uF[4];
    uniform vec3 uG[4];
    float suCilindro(vec3 ro, vec3 rd, float r) {
      vec2 o = vec2(ro.x, ro.z - ${ZC.toFixed(1)});
      float a = max(dot(rd.xz, rd.xz), 1e-6), b = dot(o, rd.xz), c = dot(o, o) - r * r;
      return (-b + sqrt(max(b * b - a * c, 0.0))) / a;
    }
    float angolo(vec3 p) { return degrees(atan(p.x, ${ZC.toFixed(1)} - p.z)); }
    float intQ(float x) {
      return 0.1767767 * log((x * x + 1.41421356 * x + 1.0) / (x * x - 1.41421356 * x + 1.0)) + 0.3535534 * atan(1.41421356 * x, 1.0 - x * x);
    }
    // un livello dipinto su un arco (raggio, y0, y1): rgb, alfa
    vec4 arcoDipinto(sampler2D tA, vec3 ro, vec3 rd, vec3 f, float dMax) {
      float t = suCilindro(ro, rd, f.x);
      float v = (ro.y + rd.y * t - f.y) / (f.z - f.y);
      if (t > dMax || v < 0.0 || v > 1.0) return vec4(0.0);
      float th = angolo(ro + rd * t);
      if (abs(th) > ${TH_MAX.toFixed(1)}) return vec4(0.0);
      return texture2D(tA, vec2(0.5 + intQ(th / 50.0) * ${(0.5 / intQ(TH_MAX / 50)).toFixed(6)}, v));
    }
    // una fila di cuscini del mare che scorre e si gonfia: f = (raggio, y0, y1, periodo), g = (giri, spostamento, foschia)
    vec4 fasciaCuscini(sampler2D tM, vec3 ro, vec3 rd, vec4 f, vec3 g, float scia, vec3 orizz, float dMax) {
      float t = suCilindro(ro, rd, f.x);
      if (t > dMax) return vec4(0.0);
      vec3 h = ro + rd * t;
      float u0 = (angolo(h) + ${TH_MAX.toFixed(1)}) / f.w;
      float gonfia = sin(u0 * 9.0 + uTempo * W(40.0) + g.y * 7.0) * 0.035 + sin(u0 * 23.0 - uTempo * W(68.0)) * 0.015;
      float v0 = (h.y - f.y) / (f.z - f.y) - gonfia;
      if (v0 < 0.0 || v0 > 1.0) return vec4(0.0);
      vec4 k = texture2D(tM, vec2(u0 + uTempo * g.x / 1200.0 + g.y, v0));
      k.a *= smoothstep(${MO.mare.toFixed(1)}, ${(MO.mare + 2.5).toFixed(1)}, h.y);
      k.rgb += vec3(0.3, 0.19, 0.08) * scia * smoothstep(0.4, 1.0, v0) * (0.35 + 0.65 * smoothstep(40.0, 200.0, f.x));
      k.rgb = mix(k.rgb, orizz, g.z);
      return k;
    }
    void stendi(inout vec3 g, vec4 k) {
      if (k.a > 0.003) g = mix(g, sqrt(max(k.rgb, 0.0)), k.a * uPronto);
    }
    // i livelli dal più lontano al più vicino
    void strati(inout vec3 c, vec3 ro, vec3 rd, float dMax, float el, vec3 orizz, float scia) {
      vec3 g = sqrt(max(c, 0.0));
      if (el < 14.0) stendi(g, arcoDipinto(tLontano, ro, rd, ${v3(MO.lontano)}, dMax));
      if (el < 25.0) stendi(g, arcoDipinto(tCatena, ro, rd, ${v3(MO.catena)}, dMax));
      if (el < 1.0) { ${fascia(0)} }
      if (el < 11.0) stendi(g, arcoDipinto(tMedio, ro, rd, ${v3(MO.medio)}, dMax));
      if (el < 2.0) { ${fascia(1)} ${fascia(2)} ${fascia(3)} }
      c = g * g;
    }`;

  // ---- Cielo: il dipinto, i raggi del sole basso che girano piano, le nuvole alte che scorrono, i monti e le file del
  //      mare di nuvole sopra l'orizzonte ----
  {
    const geo = R(new THREE.SphereGeometry(400, 48, 24));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: U,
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
        varying vec3 vDir;
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        ${GLSL_FONDALE}
        const vec2 SOLE = vec2(${MO.sole[0].toFixed(1)}, ${MO.sole[1].toFixed(1)});
        void main() {
          vec3 d = normalize(vDir);
          float yawD = degrees(atan(d.x, -d.z));
          float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
          vec3 c = texture2D(tCielo, vec2(yawD / 360.0 + 0.5, (clamp(el, -11.9, 77.9) + 12.0) / 90.0)).rgb;
          // i raggi del sole dietro le cime: ventaglio che gira piano e respira
          vec2 ds = vec2((yawD - SOLE.x) * cos(radians(el)), el - SOLE.y);
          float r = length(ds);
          float ang = atan(ds.y, ds.x);
          float raggi = (0.5 + 0.5 * sin(ang * 9.0 + 2.0 * sin(ang * 4.0 + uTempo * W(7.0)))) * (0.55 + 0.45 * sin(ang * 21.0 - uTempo * W(12.0) + 1.3));
          c += vec3(1.0, 0.78, 0.52) * raggi * exp(-r / 24.0) * smoothstep(3.0, 9.0, r) * smoothstep(-1.0, 4.0, el) * (0.13 + 0.04 * sin(uTempo * W(30.0)));
          // le nuvole alte (orli accesi dal sole basso)
          float vn = (el + 2.0) / 48.0;
          if (vn > 0.0 && vn < 1.0) {
            vec4 nv = texture2D(tNuvole, vec2(yawD / 120.0 + uTempo * S(2.0), vn));
            c = mix(c, nv.rgb, nv.a);
          }
          if (el < 25.0) {
            // il colore dell'orizzonte e la scia del sole servono solo alle file di cuscini, giù in basso
            vec3 orizz = vec3(0.0);
            float scia = 0.0;
            if (el < 2.0) {
              orizz = texture2D(tCielo, vec2(yawD / 360.0 + 0.5, 11.0 / 90.0)).rgb;
              float sx = radians(yawD - SOLE.x) / 0.35;
              scia = exp(-sx * sx);
            }
            strati(c, cameraPosition, d, 1e6, el, orizz, scia);
          }
          c = mix(mix(${col3('#e8b0a8')}, ${col3('#4a4680')}, smoothstep(-5.0, 40.0, el)), c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cielo-e-monti';
    m.renderOrder = 1000;
    m.frustumCulled = false;
    m.onBeforeRender = (_r, _sc, cam) => {
      m.position.copy(cam.position);
      if (m.parent) m.parent.worldToLocal(m.position);
      m.updateMatrixWorld();
    };
    gruppo.add(m);
  }

  // ---- Mare di nuvole: il piano (gobbe che scorrono, lilla nelle pieghe e rosa sulle cime, la scia del sole) e davanti,
  //      nello stesso shader, le file di cuscini e i piedi dei monti; disegnato dopo la cengia, solo dove si vede ----
  {
    const geo = R(new THREE.PlaneGeometry(1300, 1300, 1, 1));
    geo.rotateX(-PI / 2);
    geo.translate(0, MO.mare, -540);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo;
        uniform float uTempo, uPronto;
        uniform vec3 uSole;
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        ${GLSL_FONDALE}
        void main() {
          vec2 p = vMondo.xz;
          vec3 dv = normalize(vMondo - cameraPosition);
          float dist = length(vMondo - cameraPosition);
          vec2 flu = vec2(uTempo * S(16.0), uTempo * S(8.0));
          vec2 q = p * 0.035 + flu;
          vec2 q2 = p * 0.1 - flu * 1.5;
          float h = fbmT(q) * 0.62 + fbmT2(q2) * 0.38;
          vec2 sd = normalize(uSole.xz);
          float h2 = fbmT(q + sd * 0.12) * 0.62 + fbmT2(q2 + sd * 0.33) * 0.38;
          float verso = (h - h2) * 7.0;
          // il corpo della nuvola fatto di gobbe (pieghe scure dove il rumore passa per il mezzo), le cime accese
          float gob = 1.0 - abs(2.0 * fbmT2(p * 0.075 + flu * 0.7 + 0.37) - 1.0);
          float gob2 = 1.0 - abs(2.0 * fbmT(p * 0.18 - flu * 0.9) - 1.0);
          float g = gob * 0.7 + gob2 * 0.3;
          vec3 c = mix(${col3('#342c55')}, ${col3('#5e5181')}, smoothstep(0.25, 0.75, g));
          c = mix(c, ${col3('#a6819f')}, smoothstep(0.62, 0.9, g) * smoothstep(0.35, 0.7, h) * 0.8);
          c += vec3(0.5, 0.3, 0.16) * smoothstep(0.0, 0.5, verso) * smoothstep(0.5, 0.75, h) * 0.22;
          c *= 1.0 - 0.14 * smoothstep(0.0, -0.5, verso);
          c = mix(c, mix(${col3('#4a3e6c')}, ${col3('#86709c')}, smoothstep(0.35, 0.7, h)), smoothstep(90.0, 220.0, dist));
          float dyaw = abs(atan(dv.x, -dv.z) - atan(uSole.x, -uSole.z));
          float giu = -degrees(asin(dv.y));
          float dy1 = dyaw / 0.22, dy2 = dyaw / 0.35;
          c += vec3(1.0, 0.76, 0.5) * exp(-dy1 * dy1) * exp(-giu / 2.5) * smoothstep(150.0, 400.0, dist) * 0.4;
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, 11.0 / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(60.0, 450.0, dist) * uPronto);
          float scia = exp(-dy2 * dy2);
          strati(c, cameraPosition, dv, dist, -giu, orizz, scia);
          c = mix(${col3('#a890b0')}, c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'mare-di-nuvole';
    m.frustumCulled = false;
    m.renderOrder = 900;
    gruppo.add(m);
  }

  // ---- La cengia: neve con le increspature del vento e roccia a strati, lastre di ghiaccio che riflettono il cielo,
  //      il cornicione sul ciglio acceso in controluce, le ombre lunghe delle torri e del palo, scintille sulla neve e la
  //      neve sollevata dal vento che corre a folate ----
  {
    const geo = R(geometriaCengia());
    // le ombre lunghe (x, z, raggio, altezza): le masse vicine, il palo e l'ometto
    const ombre = MO.masse.filter((o) => Math.abs(o.z) < 20).map((o) => [o.x, o.z, Math.min(o.rx, o.rz) * 0.8, o.h]);
    ombre.push([MO.palo[0], MO.palo[1], 0.09, 4.6], [MO.palo[0] + 0.05, MO.palo[1] + 0.05, 0.42, 0.75]);
    const uni = {
      tRumore: { value: tRumore }, tCielo: { value: tCielo }, uTempo: tempo, uPronto: pronto, uRaffica, uSposta: { value: 0 },
      uSole: { value: SOLE }, uSoleA: { value: SOLE_ALTO }, uOmbre: { value: ombre.map((o) => new THREE.Vector4(...o)) },
      uGhiaccio: { value: MO.ghiaccio.map((o) => new THREE.Vector4(...o)) }, uPassi: { value: new THREE.Vector4(...MO.passi) },
      uChiazze: { value: MO.chiazze.map((o) => new THREE.Vector4(...o)) },
    };
    agg.push(() => { uni.uSposta.value = vento.sposta; });
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: /* glsl */`
        attribute vec2 aBordo;
        varying vec3 vMondo, vN;
        varying vec2 vB;
        void main() {
          vB = aBordo;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMondo = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo;
        uniform vec3 uSole, uSoleA;
        uniform float uTempo, uPronto, uRaffica, uSposta;
        uniform vec4 uOmbre[${ombre.length}], uGhiaccio[4], uPassi, uChiazze[6];
        varying vec3 vMondo, vN;
        varying vec2 vB;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_HASH}
        ${GLSL_DITHER}
        ${GLSL_TRAMONTO}
        // ombra di una forma verticale (x, z, raggio, altezza) col sole basso; u: verso il sole, su: tangente dell'altezza
        float ombraDi(vec2 p, vec4 o, vec2 u, float su) {
          vec2 cp = o.xy - p;
          float t = dot(cp, u);
          float d = abs(cp.x * u.y - cp.y * u.x);
          float w = 0.02 + o.z * 0.18 + 0.02 * max(t, 0.0);
          return smoothstep(o.z + w, o.z - w, d) * (1.0 - smoothstep(o.w * 0.65, o.w, max(t, 0.0) * su)) * smoothstep(-o.z, 0.0, t);
        }
        void main() {
          vec2 p = vMondo.xz;
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vMondo);
          float dist = length(cameraPosition - vMondo);
          float bd = vB.x;
          float sopra = 1.0 - step(0.5, vB.y), labbro = step(0.5, vB.y) * (1.0 - step(1.5, vB.y)), parete = step(1.5, vB.y);
          // dove stanno i lottatori la neve è battuta e più calma (ma non vuota); vicino a chi guarda più contrasto
          float calmo = (1.0 - smoothstep(11.0, 14.0, abs(p.x))) * smoothstep(-4.5, -1.5, p.y) * (1.0 - smoothstep(2.5, 5.0, p.y));
          float vicino = 1.0 - smoothstep(6.0, 24.0, dist);
          vec3 G = texture2D(tRumore, p * 0.0025).rgb;
          vec3 M = texture2D(tRumore, vec2(p.x * 0.006, p.y * 0.016) + 0.31).rgb;
          vec3 Q = texture2D(tRumore, p * 0.019 + 0.73).rgb;
          // ombre lunghe col sole basso dietro: il palo e l'ometto ovunque, le masse solo ai lati (dove cadono)
          vec2 u = normalize(uSole.xz);
          float om = max(ombraDi(p, uOmbre[${ombre.length - 2}], u, 0.2126), ombraDi(p, uOmbre[${ombre.length - 1}], u, 0.2126));
          if (abs(p.x) > 11.0) for (int i = 0; i < ${ombre.length - 2}; i++) om = max(om, ombraDi(p, uOmbre[i], u, 0.2126));
          om *= sopra;
          // la neve battuta dal vento: creste corte e sfalsate (a scaglie) di traverso al vento, col profilo dei sastrugi
          // (il fianco lungo sale piano verso il bagliore ed è rosa, quello corto cade ripido ed è in ombra blu), la cresta
          // accesa; da lontano sfumano (niente tremolio) e resta la grana
          float ra = (G.r - 0.5) * 1.4;
          vec2 dR = vec2(0.6 * cos(ra) - 0.8 * sin(ra), 0.6 * sin(ra) + 0.8 * cos(ra)), dT = vec2(-dR.y, dR.x);
          float fase = (dot(p, dR) * 0.66 + (M.r - 0.5) * 1.1 + (G.g - 0.5) * 1.6 + (Q.b - 0.5) * 0.6) * (0.85 + 0.4 * M.g);
          float kb = floor(fase), fr = fase - kb;
          float hk = h12(vec2(kb, 5.0));
          float pezzo = smoothstep(-0.3, 0.7, sin(dot(p, dT) * (0.9 + 0.6 * hk) + hk * 37.0 + (Q.r - 0.5) * 4.0 + (M.r - 0.5) * 7.0));
          float cr = 0.6 + 0.16 * (hk - 0.5);
          float sr = fr < cr ? fr / cr : (fr - cr) / (1.0 - cr);
          float der = 6.0 * sr * (1.0 - sr) * (fr < cr ? 0.5 / cr : -0.5 / (1.0 - cr));
          float fw = fwidth(fase);
          float forza = smoothstep(0.3, 0.6, Q.r * 0.6 + M.g * 0.4) * mix(1.0, 0.72, calmo) * sopra * (1.0 - smoothstep(0.25, 0.7, fw)) * pezzo;
          float cresta = (1.0 - smoothstep(0.0, 0.04 + fw * 1.5, abs(fr - cr))) * forza;
          float lato = der * forza;
          float luceS = (1.0 - om) * clamp(0.45 + 0.7 * dot(n, normalize(vec3(uSole.x, 0.3, uSole.z))), 0.0, 1.0);
          vec3 c = mix(${col3('#8984bb')}, ${col3('#c9a3b0')}, luceS * 0.2);
          c = mix(c, ${col3('#5c62aa')}, smoothstep(0.0, -0.9, lato) * (0.4 + 0.35 * vicino));
          c = mix(c, ${col3('#d6a6ba')}, smoothstep(0.0, 0.8, lato) * (0.3 + 0.4 * vicino) * (1.0 - om * 0.6));
          c = mix(c, ${col3('#ffd6c4')}, cresta * 0.6 * (1.0 - om));
          c = mix(c, ${col3('#53518e')}, om * 0.72);
          c *= 0.93 + (G.r - 0.5) * 0.22 + (Q.g - 0.5) * 0.18 * (0.4 + vicino);
          // a chiazze larghe: la neve portata dal vento (più chiara e calda) e quella dura, lisciata (più fredda e azzurra);
          // vicino a chi guarda si vede di più
          float dune = smoothstep(0.32, 0.72, M.g * 0.55 + Q.b * 0.25 + Q.r * 0.2);
          c = mix(c, c * vec3(0.8, 0.85, 1.1), (1.0 - dune) * (0.3 + 0.45 * vicino) * sopra);
          c = mix(c, c * vec3(1.07, 1.01, 0.98) + ${col3('#2a1c1c')}, dune * (0.25 + 0.4 * vicino) * sopra * (1.0 - om));
          // chiazze di roccia scoperte dal vento, a gradini (gli strati), più spesso verso il ciglio e ai lati; sul gradino
          // più basso e nelle pieghe resta un velo di neve
          float roccia = 0.0;
          vec3 rc = c;
          float ql = Q.g * 0.62 + M.b * 0.38 + 0.03 * smoothstep(-5.0, -9.5, p.y) + 0.1 * smoothstep(13.0, 19.0, abs(p.x)) - 0.3 * calmo;
          // e qualche chiazza messa apposta dove si vede (davanti, dietro ai lottatori, accanto al palo), col bordo mosso
          float qe = -1.0;
          for (int i = 0; i < 6; i++) qe = max(qe, 1.0 - length((p - uChiazze[i].xy) / uChiazze[i].zw));
          ql = max(ql, 0.665 + (qe + (Q.g - 0.5) * 0.7 + (M.b - 0.5) * 0.3 + (Q.b - 0.5) * 0.45) * 0.26);
          float chiazza = smoothstep(0.665, 0.685, ql) * sopra;
          if (chiazza > 0.0) {
            // gli strati che affiorano: lastre sottili quasi parallele e mosse (la roccia è inclinata), ognuna un gradino
            // con l'alzata presa dal bagliore (calda) o in ombra blu e il piano grigio malva con la grana; fessure di
            // traverso spezzano ogni lastra in blocchi, sfalsati da una lastra all'altra. Gli spigoli sono sfumati quanto
            // un pixel (niente scalette) e da lontano i dettagli si perdono (niente tremolio)
            float lv = (ql - 0.665) * 12.0;
            vec3 F = texture2D(tRumore, p * 0.11 + 0.53).rgb;
            float sb = dot(p, vec2(0.3, 0.95)) * 1.9 + (Q.g - 0.5) * 3.2 + (M.b - 0.5) * 2.6 + (G.r - 0.5) * 2.6 + (F.r - 0.5) * 1.0;
            float fl = fract(sb), flw = fwidth(sb), kb2 = floor(sb);
            float nitido = 1.0 - smoothstep(0.3, 0.8, flw);
            float aw = smoothstep(0.0, 0.03 + flw * 1.2, fl);
            float alzata = (1.0 - smoothstep(0.1, 0.26 + flw, fl)) * aw * nitido * (0.35 + 0.65 * smoothstep(0.3, 0.6, F.b));
            float tinta = mix(h12(vec2(kb2 - 1.0, 7.0)), h12(vec2(kb2, 7.0)), aw);
            vec3 alb = mix(${col3('#6a6090')}, ${col3('#ae9cb8')}, clamp(0.3 + 0.5 * tinta + (G.b - 0.5) * 0.5, 0.0, 1.0));
            // (il rumore resta più debole della pendenza, sennò le fessure si chiudono ad anello)
            float sc = dot(p, vec2(0.95, -0.3)) * 0.75 + (Q.r - 0.5) * 1.2 + (F.g - 0.5) * 0.4 + h12(vec2(kb2, 11.0)) * 7.0;
            float fc = abs(fract(sc) - 0.5), fcw = fwidth(sc);
            float fessura = (1.0 - smoothstep(0.0, 0.02 + fcw * 1.2, fc)) * step(0.62, h12(vec2(kb2, floor(sc)))) * nitido * aw;
            float coda = max(smoothstep(0.45, 1.0, fl), 1.0 - aw);
            alb *= (1.0 - fessura * 0.45) * (0.98 - 0.16 * coda) * (1.0 + (texture2D(tRumore, p * 0.42 + 0.17).b - 0.5) * 0.34 * vicino);
            float caldo = smoothstep(0.3, 0.6, mix(h12(vec2(kb2 - 1.0, 3.0)), h12(vec2(kb2, 3.0)), aw) * 0.6 + Q.r * 0.4);
            rc = mix(alb, ${col3('#f4b098')}, alzata * caldo * 0.85);
            rc = mix(rc, ${col3('#34346c')}, alzata * (1.0 - caldo) * 0.7);
            rc *= 1.0 - om * 0.35;
            // il velo di neve: sull'orlo della chiazza, in fondo a ogni lastra e a macchie
            float velo = (1.0 - smoothstep(0.02, 0.18, lv)) * 0.85 + smoothstep(0.6, 0.85, G.b * 0.5 + Q.r * 0.5) * 0.35 + max(smoothstep(0.72, 0.95, fl), 1.0 - aw) * smoothstep(0.42, 0.58, Q.b) * 0.65;
            rc = mix(rc, mix(c, ${col3('#e0d6ee')}, 0.3), clamp(velo, 0.0, 1.0));
            roccia = chiazza;
          }
          // i pendii ripidi ai lati e la parete sotto il ciglio: roccia scolpita come le masse (strati sottili, una tinta per
          // strato, la luce del tramonto), neve su quello che guarda in su e nei canali tra i costoloni
          float rp = max(smoothstep(0.93, 0.8, n.y + (G.b - 0.5) * 0.24) * sopra * (1.0 - calmo), parete);
          if (rp > 0.0) {
            // niente fasce di colore (sembravano una torta): la roccia ha piani larghi che girano verso il bagliore o
            // nell'ombra blu, righe sottili degli strati e crepe; la neve solo su quello che guarda in su
            vec3 L = luceTramonto(uSoleA, v);
            float yS = vMondo.y + (M.r - 0.5) * 2.4 + (Q.g - 0.5) * 1.2;
            vec3 alb = vec3(0.7) * (0.86 + 0.22 * Q.g) * (0.95 + 0.05 * sin(yS * 4.6 + Q.r * 5.0));
            alb *= 1.0 - (1.0 - smoothstep(0.0, 0.05 + fwidth(yS * 0.6), fract(yS * 0.6))) * smoothstep(0.5, 0.7, M.g) * 0.25;
            vec3 Pf = texture2D(tRumore, vec2(vMondo.x * 0.045 + vMondo.z * 0.03, vMondo.y * 0.06) + 0.41).rgb;
            vec3 nr = normalize(n + (Pf - 0.5) * 1.3 + vec3(Q.g - 0.5, (Q.r - 0.5) * 0.3, Q.b - 0.5) * 0.35);
            float chiuso = parete * smoothstep(-0.2, -0.8, bd) * 0.55;
            vec3 pc = tonoRoccia(alb, nr, L, chiuso);
            float neveR = smoothstep(0.55, 0.8, nr.y + (G.r - 0.5) * 0.4);
            float canale = smoothstep(-0.3, -0.75, bd) * smoothstep(0.5, 0.66, Q.r) * smoothstep(0.1, 0.45, nr.y) * parete;
            pc = mix(pc, tonoNeve(nr, L, chiuso), max(neveR, canale * 0.5));
            rc = mix(rc, pc, rp);
            roccia = max(roccia, rp);
          }
          c = mix(c, rc, roccia);
          // il riflesso del cielo e il bagliore del sole radente sulla neve lontana, verso il ciglio
          vec3 r = reflect(-v, normalize(n + vec3(0.0, 0.0, der * forza * 0.1)));
          float ry = degrees(atan(r.x, -r.z)), re = degrees(asin(clamp(r.y, -1.0, 1.0)));
          float lobo = exp(-pow((ry - (${MO.sole[0].toFixed(1)})) / 16.0, 2.0) - pow((re - 3.0) / 11.0, 2.0));
          // lastre di ghiaccio: dove il vento ha spazzato la neve; specchiano il cielo e il bagliore, con un orlo di neve
          float gh = 0.0, orlo = 0.0, dentro = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 e = (p - uGhiaccio[i].xy) / uGhiaccio[i].zw;
            float de = length(e) - 1.0 + (M.b - 0.5) * 0.9 + (G.g - 0.5) * 0.3;
            gh = max(gh, smoothstep(0.03, -0.03, de));
            dentro = max(dentro, smoothstep(-0.02, -0.16, de));
            orlo = max(orlo, smoothstep(0.18, 0.05, de) * smoothstep(-0.06, 0.02, de));
          }
          gh *= sopra * (1.0 - roccia); orlo *= sopra * (1.0 - roccia);
          c = mix(c, ${col3('#f0e8f8')}, orlo * 0.5 * (1.0 - om * 0.5));
          if (gh > 0.0) {
            // il ghiaccio: una lastra lucida che specchia il cielo del tramonto (rosa e oro verso il sole) e il bagliore;
            // sotto, un azzurro chiaro che si vede solo guardandolo dall'alto. Strisce di luce lucide, crepe e brina
            // bianche sull'orlo: mai un buco scuro
            // il ghiaccio è liscio: specchia col suo piano, non con le creste della neve
            vec3 ri = reflect(-v, n);
            float rei = degrees(asin(clamp(ri.y, -1.0, 1.0)));
            float ly = (degrees(atan(ri.x, -ri.z)) - (${MO.sole[0].toFixed(1)})) / 14.0, le = (rei - 3.0) / 9.0;
            vec3 env = texture2D(tCielo, vec2(atan(ri.x, -ri.z) / 6.2831853 + 0.5, (clamp(rei, -11.0, 40.0) + 12.0) / 90.0)).rgb;
            float gv = 1.0 - max(v.y, 0.0);
            float fres = 0.62 + 0.3 * gv * gv;
            vec3 ice = mix(${col3('#6a78c4')}, env * vec3(1.02, 1.0, 1.1) * 1.18, fres * uPronto) + ${col3('#ffc08a')} * exp(-ly * ly - le * le) * 1.4;
            // l'azzurro del ghiaccio e la brina sull'orlo, dove è sottile
            ice = mix(ice, ${col3('#a6b6f0')}, 0.28);
            ice = mix(ice, ${col3('#e2daf2')}, (1.0 - dentro) * 0.35);
            float lu = sin(dot(p, vec2(0.92, 0.38)) * 2.6 + (M.r - 0.5) * 5.0);
            ice = mix(ice, ${col3('#f6f2ff')}, smoothstep(0.8, 0.98, lu) * 0.32 + smoothstep(0.965, 1.0, lu) * 0.35);
            float fa = p.x * 1.3 + (M.r - 0.5) * 4.0 + p.y * 0.5, fwa = fwidth(fa);
            float fe = abs(fract(fa) - 0.5);
            ice = mix(ice, ${col3('#f2eeff')}, (1.0 - smoothstep(0.0, 0.025 + fwa * 1.5, fe)) * smoothstep(0.45, 0.65, Q.g) * 0.45 * (1.0 - smoothstep(0.15, 0.45, fwa)));
            c = mix(c, ice * (1.0 - om * 0.3), gh * 0.95);
          }
          c += ${col3('#ffb98a')} * lobo * 0.36 * (1.0 - om) * (1.0 - roccia) * (1.0 - 0.5 * calmo) * (sopra + labbro) * (1.0 - gh);
          // il cornicione sul ciglio: un labbro di neve che in controluce si accende di rosa e oro; qua e là rotto, e lì si
          // vede la roccia
          float vs = exp(-pow((degrees(atan(-v.x, v.z)) - (${MO.sole[0].toFixed(1)})) / 40.0, 2.0));
          float rotto = smoothstep(0.6, 0.7, M.b * 0.5 + Q.r * 0.5) * labbro;
          float ciglio = (1.0 - smoothstep(0.15, 1.3, bd)) * sopra * 0.55 + labbro * (1.0 - rotto);
          c = mix(c, ${col3('#ffd6c4')}, ciglio * 0.5 * (0.55 + 0.45 * vs) * (1.0 - om * 0.6) * (1.0 - roccia));
          if (rotto > 0.0) c = mix(c, tonoRoccia(vec3(0.62), normalize(n + (Q - 0.5) * 0.6), luceTramonto(uSoleA, v), 0.2), rotto);
          // la traccia di passi che va al palo: un solco di neve pestata e dentro le orme allungate, alternate, in ombra blu
          // (la parete in fondo all'orma presa dalla luce)
          vec2 pa = uPassi.xy, dp = uPassi.zw - pa;
          float lp = length(dp);
          vec2 du = dp / lp, rel = p - pa;
          float tp = dot(rel, du), lat = du.x * rel.y - du.y * rel.x, ftp = fwidth(tp);
          if (tp > 0.0 && tp < lp && abs(lat) < 0.6) {
            // ogni orma è la suola di uno scarpone (pianta e tacco, la punta un poco in fuori), un piede e poi l'altro;
            // dentro la neve pestata, la parete in fondo in ombra blu, quella davanti presa dal bagliore e il labbro in
            // fondo acceso dal sole basso. Da lontano resta solo il solco
            float k = floor(tp / 0.72);
            float lt = mod(k, 2.0) * 2.0 - 1.0;
            float hk = h12(vec2(k, 3.0));
            vec2 q = vec2(tp - (k + 0.5) * 0.72 + (hk - 0.5) * 0.08, lat - lt * 0.14 + (hk - 0.5) * 0.06);
            float ca = cos(lt * 0.14), sa = sin(lt * 0.14);
            q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
            vec2 q1 = (q - vec2(0.066, 0.0)) / vec2(0.126, 0.06), q2 = (q - vec2(-0.126, 0.0)) / vec2(0.066, 0.052);
            float e1 = length(q1), e2 = length(q2);
            float e = min(e1, e2), lx = e1 < e2 ? q1.x : q2.x;
            float fine = smoothstep(0.0, 2.5, tp) * (1.0 - smoothstep(lp - 1.6, lp - 0.4, tp)) * sopra * (1.0 - roccia);
            c = mix(c, ${col3('#7c7cb8')}, (1.0 - smoothstep(0.2, 0.55, abs(lat))) * 0.28 * fine);
            fine *= 1.0 - smoothstep(0.08, 0.2, ftp);
            float dentro = 1.0 - smoothstep(0.8, 1.0, e);
            c = mix(c, ${col3('#7478bc')}, dentro * 0.55 * fine);
            c = mix(c, ${col3('#4a4c9a')}, dentro * smoothstep(0.3, 0.9, e) * smoothstep(0.0, 0.5, lx) * 0.65 * fine);
            c = mix(c, ${col3('#c0a4c8')}, dentro * smoothstep(0.4, 0.9, e) * smoothstep(0.0, -0.5, lx) * 0.35 * fine);
            c = mix(c, ${col3('#f0dce6')}, smoothstep(0.92, 1.02, e) * (1.0 - smoothstep(1.02, 1.25, e)) * smoothstep(0.1, 0.6, lx) * 0.28 * fine);
          }
          // scintille sulla neve vicina, che brillano piano
          vec2 gs = p / 0.085;
          float hs = h12(floor(gs));
          float sp = step(0.986, hs) * smoothstep(0.35, 0.05, length(fract(gs) - 0.5));
          sp *= 0.35 + 0.65 * (0.5 + 0.5 * sin(uTempo * W(700.0 + floor(hs * 900.0)) + hs * 70.0));
          c += vec3(1.0, 0.94, 0.86) * sp * (1.0 - smoothstep(5.0, 24.0, dist)) * (1.0 - roccia) * (1.0 - gh) * (0.5 + lobo) * 0.9 * sopra;
          // la neve sollevata dal vento: strisce che corrono lungo il vento, a folate
          float s1 = texture2D(tRumore, vec2(p.x * 0.4 - uSposta * 0.4, p.y * 3.0) * 0.125).r;
          float s2 = texture2D(tRumore, vec2(p.x * 1.1 - uSposta * 1.1, p.y * 6.5) * 0.125 + 0.5).g;
          float drift = smoothstep(0.58, 0.86, s1 * 0.62 + s2 * 0.48) * (0.15 + 0.85 * uRaffica) * sopra;
          c = mix(c, ${col3('#d6d2f4')}, drift * 0.24 * (1.0 - roccia * 0.5));
          // un poco più scura davanti, verso chi guarda; foschia lontano (ai lati)
          c *= 0.86 + 0.14 * smoothstep(13.0, 3.0, p.y);
          if (dist > 35.0) {
            vec3 dv = -v;
            vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, 13.0 / 90.0)).rgb;
            // la parete in controluce si perde in una foschia fredda, non nel rosa del tramonto
            orizz = mix(orizz, ${col3('#5a5280')}, parete * 0.75);
            c = mix(c, orizz, smoothstep(35.0, 180.0, dist) * mix(0.5, 0.42, parete) * uPronto);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cengia';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Le cose modellate: le masse di roccia scolpite (ai capi della cengia, i torrioni che la chiudono, gli scogli nel
  //      mare di nuvole), i massi ai loro piedi e sul ciglio, i sassi col cappuccio di neve, il palo con le strisce lunghe e
  //      l'ometto di sassi, i ciuffi d'erba secca. Tutto in una geometria ----
  {
    const solidi = new Insieme();
    // aMov.z: la quota sopra la neve (per la neve ai piedi); 99 dove sotto non c'è la cengia (oltre il ciglio)
    const alSuolo = (g) => {
      const p = g.attributes.position, mv = g.attributes.aMov;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        mv.setZ(i, z > zCiglio(x) + 0.3 ? p.getY(i) - quotaCengia(x, z) : 99);
      }
      return g;
    };
    const posa = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return alSuolo(g); };
    for (const o of MO.masse) {
      // le masse sulla cengia partono dalla neve (y è uno scarto); i torrioni e gli scogli dal mare di nuvole (y assoluta)
      const base = o.y <= -10 ? o.y : quotaCengia(o.x, o.z) + o.y;
      solidi.aggiungi(posa(geometriaRupe(o.seme, { ...o, dett: Math.abs(o.z) < 25 ? 3 : 2 }), o.x, base, o.z), { colore: Math.abs(o.z) > 40 ? '#ccc2d4' : '#dcd2dc', tipo: 0 });
    }
    // massi e sassi: blocchi tozzi tagliati a piani (le facce larghe, gli spigoli addolciti), mezzi sepolti; la neve si
    // posa sulle facce in alto. Il piede piatto del masso sta 'giu' metri sotto la neve
    const masso = (seme, rx, rz, h, dett, giu) => {
      const g = geometriaMasso(seme, dett, 0.62, 9);
      g.scale(rx, h / 0.75, rz);
      g.translate(0, 0.4 * h - giu, 0);
      g.setAttribute('aMov', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
      return g;
    };
    for (const [x, z, rx, rz, h, seme] of MO.massi) {
      solidi.aggiungi(posa(masso(seme, rx, rz, h, 3, h * 0.3), x, quotaCengia(x, z), z, seme * 0.77), { colore: '#bcb2c6', tipo: 0 });
    }
    // i sassi col cappuccio di neve, mezzi sepolti (di più sui pendii, perché non restino sospesi)
    MO.sassi.forEach(([x, z, s], i) => {
      const g = masso(101 + i * 7, s * 1.1, s * 0.95, s * 0.8, 2, s * (0.22 + 0.4 * liscio(13, 26, Math.abs(x))));
      solidi.aggiungi(posa(g, x, quotaCengia(x, z), z, rnd() * PI * 2), { colore: '#b0a6bc', tipo: 3 });
    });
    // il palo: legno vecchio, un poco storto, alto; il nodo di stoffa sotto la cima e tre strisce lunghe che sventolano
    // col vento (verso destra, un poco verso di noi)
    const [px, pz] = MO.palo;
    const y0 = quotaCengia(px, pz), H = 4.6;
    const lungoPalo = (t) => new THREE.Vector3(px + 0.12 * t * t, y0 + H * t, pz - 0.05 * t);
    const fusto = new THREE.CatmullRomCurve3([new THREE.Vector3(px, y0 - 0.5, pz), lungoPalo(0.35), lungoPalo(0.7), lungoPalo(1)]);
    solidi.aggiungi(tubo(fusto, 20, 8, (t, fi) => 0.1 * (1 - 0.3 * t) * (1 + 0.07 * Math.sin(fi * 5 + t * 31) + 0.04 * Math.sin(fi * 3 - t * 57)), true), { colore: '#7a675c', tipo: 1 });
    const pk = lungoPalo((H - 0.5) / H);
    const nodo = new THREE.CatmullRomCurve3([new THREE.Vector3(pk.x, pk.y - 0.13, pk.z), new THREE.Vector3(pk.x + 0.004, pk.y + 0.12, pk.z)]);
    solidi.aggiungi(tubo(nodo, 2, 10, (t) => 0.112 + 0.014 * Math.sin(t * 9), true), { colore: '#9c4a40', tipo: 2 });
    const dirV = new THREE.Vector3(1, 0, 0.18).normalize();
    for (const [dy, lung, larg, colore, fase] of [[0.08, 2.7, 0.22, '#a8443c', 0.0], [-0.02, 2.2, 0.18, '#c8963e', 2.1], [-0.1, 1.7, 0.15, '#d8cec0', 4.3]]) {
      solidi.aggiungi(geometriaStriscia(new THREE.Vector3(pk.x + 0.1, pk.y + dy, pk.z + 0.02), dirV, lung, larg, fase, 24), { colore, tipo: 2 });
    }
    // l'ometto di sassi attorno al piede del palo
    for (const [dx, dy, dz, s, seme] of [[-0.34, 0.0, 0.12, 0.34, 3], [0.3, 0.0, 0.08, 0.3, 5], [0.02, 0.0, -0.32, 0.32, 7], [-0.08, 0.24, 0.12, 0.25, 9], [0.18, 0.22, -0.1, 0.21, 11], [-0.1, 0.42, -0.02, 0.17, 13]]) {
      solidi.aggiungi(posa(masso(500 + seme, s, s * 0.85, s * 0.7, 2, s * 0.12), px + dx, y0 + dy, pz + dz, seme * 1.3), { colore: '#b8aec4', tipo: 3 });
    }
    // ciuffi d'erba secca: attorno alle rocce, ai lati, ai capi del ciglio e al palo (mai davanti dove si combatte)
    const rE = casuale(7781);
    for (const [cx, cz, ax, az, quanti] of MO.erba) {
      for (let k = 0; k < quanti; k++) {
        const x = cx + (rE() * 2 - 1) * ax, z = cz + (rE() * 2 - 1) * az;
        if ((Math.abs(x) < 13.2 && z > -6.2) || z < zCiglio(x) + 0.5) continue;
        solidi.aggiungi(geometriaCiuffo(rE, x, quotaCengia(x, z) - 0.03, z, 7 + Math.floor(rE() * 6), 0.32 + rE() * 0.3), { tipo: 4 });
      }
    }
    const mat = materialeCengia(R, { pronto, tCielo, sole: SOLE_ALTO, foschiaDa: [30, 260, 0.72] }, tempo, uRaffica);
    const m = new THREE.Mesh(solidi.geometria(R), mat);
    m.name = 'rocce-e-palo';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Pennacchi di neve strappati dal vento alle cime della catena ----
  {
    const geo = R(new THREE.PlaneGeometry(1, 1));
    geo.translate(0.5, 0, 0);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, uRaffica, tRumore: { value: tRumore }, uColore: { value: new THREE.Color('#ffe0d4') } },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying float vFase;
        void main() {
          vUv = uv; vFase = instanceMatrix[3].x * 0.1;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uRaffica; uniform vec3 uColore;
        varying vec2 vUv; varying float vFase;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        void main() {
          float x = vUv.x, y = vUv.y - 0.5;
          float largo = 0.08 + x * 0.32;
          float n = fbmT(vec2(x * 4.0 - uTempo * S(1200.0) + vFase * 7.0, y * 3.0 / largo + vFase)) * 0.65 + fbmT2(vec2(x * 9.0 - uTempo * S(2400.0), y * 6.0 / largo)) * 0.35;
          float corpo = 1.0 - smoothstep(largo * 0.25, largo, abs(y + x * 0.12 - 0.05));
          float a = corpo * smoothstep(0.3, 0.62, n) * (1.0 - smoothstep(0.3, 1.0, x)) * smoothstep(0.0, 0.03, x);
          a *= (0.65 + 0.35 * sin(uTempo * W(40.0) + vFase * 9.0)) * (0.8 + 0.5 * uRaffica) * 2.1;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColore * (0.9 + 0.25 * n), min(a * 0.75, 0.85));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    const im = R(new THREE.InstancedMesh(geo, mat, MO.pennacchi.length));
    MO.pennacchi.forEach(([th, y, k], i) => {
      const r = MO.catena[0] - 6;
      im.setMatrixAt(i, _m.compose(_p.set(Math.sin(th * GR) * r, y - 1.5, ZC - Math.cos(th * GR) * r), _q.setFromAxisAngle(_s.set(0, 1, 0), -th * GR), _s.set(46 * k, 14 * k, 1)));
    });
    im.name = 'pennacchi-di-neve'; im.frustumCulled = false; im.renderOrder = 2;
    gruppo.add(im);
  }

  // ---- La nebbia che sale dal vuoto oltre il ciglio ----
  gruppo.add(creaVeli(R, [
    { x: -4, y: -9, z: -18, w: 70, h: 9, colore: '#dcbccc', alfa: 0.14, vel: 3, scala: 0.045, seme: 1.3, basso: 0.45, cima: 0.75 },
    { x: 16, y: -9, z: -30, w: 96, h: 9, colore: '#c8aac8', alfa: 0.14, vel: 2, scala: 0.034, seme: 2.9, basso: 0.4, cima: 0.7 },
    { x: -26, y: -9, z: -46, w: 140, h: 9, colore: '#b8a0c4', alfa: 0.16, vel: 2, scala: 0.026, seme: 4.4, basso: 0.4, cima: 0.6 },
  ], tempo, 'nebbia-dal-vuoto', 1));

  // ---- Neve portata dal vento: fiocchi vicini (strisce nelle folate) e un pulviscolo più fine lontano ----
  const neve = creaFiocchi(R, {
    n: 380, seme: 901, tempo, nome: 'neve-al-vento', min: [-36, -1, -26], taglia: [72, 13, 40], dim: [0.05, 0.12], allunga: 3.5,
    vel: [5, -1, 0], oscilla: [0.5, 0.6, 0.5], vento: [1, -0.12, 0.08], colore: '#ffffff', colore2: '#dcd6f2', opacita: 0.85, ordine: 3,
  });
  gruppo.add(neve);
  const polvere = creaFiocchi(R, {
    n: 260, seme: 902, tempo, nome: 'neve-lontana', min: [-80, -12, -90], taglia: [160, 40, 60], dim: [0.12, 0.3], allunga: 1.5,
    vel: [3, -1, 0], oscilla: [1.2, 0.8, 1.0], vento: [1, -0.1, 0.0], colore: '#f4e8f0', colore2: '#cfc6ea', opacita: 0.55, ordine: 3,
  });
  gruppo.add(polvere);
  agg.push((dt, t) => {
    vento.neve = (vento.neve + (2.5 + 14 * uRaffica.value) * dt) % (4 * 72);
    neve.userData.u.uSposta.value = vento.neve;
    neve.userData.u.uRaffica.value = uRaffica.value;
    neve.userData.u.uOpacita.value = 0.4 + 0.5 * uRaffica.value;
    polvere.userData.u.uSposta.value = (vento.neve * 0.5) % (4 * 160);
    polvere.userData.u.uRaffica.value = uRaffica.value;
  });

  // ---- Uccelli che planano tra le cime ----
  const stormo = creaStormo(R, rnd, 9, '#3b3250', { cx: -24, cy: 15, cz: -118, rx: 70, rz: 26, w: 0.03, fase: 1.0 });
  gruppo.add(stormo);
  const stormo2 = creaStormo(R, rnd, 5, '#4a4060', { cx: 40, cy: 30, cz: -200, rx: 60, rz: 30, w: -0.022, fase: 3.0, scala: 1.4 });
  gruppo.add(stormo2);
  agg.push((dt, t) => { stormo.userData.aggiorna(t); stormo2.userData.aggiorna(t); });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 8831, detriti: ['#3a3852', '#5a5070', '#eef0fa', '#c4c0e2', '#8d8cc0', '#ffd8c8'], polvere: ['#f4f2ff', '#c8c4e4'] },
  };
}

// =============================================================================================
// «Gola delle Lanterne» — notte in una gola di roccia a strati, tutta col codice (niente immagini).
// Si combatte su una terrazza di tavole all'imbocco della gola: lungo il bordo lanterne di carta posate sulle tavole, oltre
// la balaustra il vuoto. Le pareti salgono a strati, con cenge, strapiombi e pini aggrappati; una passerella di legno, un
// ponte di corda e fili di lanterne tesi da una parete all'altra; due cascate sottili cadono nella nebbia. Il fiume sul
// fondo porta lo sguardo alla luna, sopra la fine della gola. Dal fondo salgono centinaia di lanterne di carta: vicine
// (modellate), medie (sagome) e lontane (punti di luce), che si spengono piano salendo.
// =============================================================================================
const LA = {
  luna: [-3, 9.8], raggioLuna: 2.5,
  chiaro: [-28, 36],    // da dove la luna illumina le rocce (alta, dietro a sinistra): la parete destra presa in pieno,
                        // la sinistra in ombra, scaldata dalle lanterne

  bordo: -6.3,          // il bordo della terrazza: oltre c'è il vuoto della gola
  spalla: 17.5,         // dove finisce la balaustra e comincia la roccia (|x|)
  NL: 16,               // lanterne ferme che illuminano le rocce vicine (sui vertici)
  NT: 14,               // le prime NT (quelle della terrazza) illuminano anche le tavole (per pixel)
};
// La gola: il centro (x) e la mezza larghezza a ogni z, la quota e la larghezza del fiume. In fondo piega a destra e si
// stringe: lo sguardo finisce sempre su una parete nella nebbia, mai sul vuoto oltre la fine.
function cxGola(z) {
  const d = Math.max(0, -z - 40), g = Math.max(0, -z - 360);
  return 8 * Math.sin(d * 0.012) * Math.min(1, d / 90) - 6 * Math.sin(d * 0.0052) + 0.0028 * g * g;
}
function hwGola(z) {
  const d = Math.max(0, -z - 8);
  return (LA.spalla + 0.8 + d * 0.028 + 2.4 * Math.sin(d * 0.041 + 0.4) * Math.min(1, d / 25)) * (1 - 0.9 * liscio(-400, -486, z));
}
const yFiume = (z) => -25 + 0.03 * Math.max(0, -z - 30);
const rwFiume = (z) => 5.5 + 0.02 * Math.max(0, -z - 40);
const hash1 = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// Quanto la parete rientra (m, + dentro la roccia) all'altezza y e alla distanza u lungo la parete: strati di 3-6 m con il
// labbro in fuori in cima e l'incavo sotto (così ogni strato fa la sua cengia e il suo strapiombo), ma il labbro a tratti
// manca (crollato); costole verticali larghe che sporgono, separate da spacchi stretti e profondi; ogni 15-30 m una faglia
// sposta gli strati in su o in giù (le righe non corrono dritte lungo la gola); la cima sporge un poco sul vuoto.
// i: indice dello strato, h: il suo caso.
function recessoGola(y, u, seme) {
  let d = 4.2 * (fbm3(u * 0.02, y * 0.015, seme) - 0.5) * 2 + 1.8 * (fbm3(u * 0.065, y * 0.04, seme + 7.7) - 0.5) * 2;
  // le faglie: ogni 15-30 m (il bordo un poco storto in altezza) gli strati saltano in su o in giù e si inclinano in un
  // altro verso; lungo la faglia uno spacco
  const vf = u / 21 + 0.4 * Math.sin(u * 0.05 + seme) + 0.16 * Math.sin(y * 0.07 + seme * 1.7);
  const cf = Math.floor(vf), ff = vf - cf;
  const salto = (hash1(cf * 3.7 + seme) - 0.5) * 3.8;
  const incl = (hash1(cf * 5.9 + seme * 1.1) - 0.5) * 0.15;
  let yy = y + salto + incl * (ff - 0.5) * 21 + 1.7 * Math.sin(u * 0.012 + seme) + 0.9 * Math.sin(u * 0.037 + y * 0.021 + seme * 2);
  yy += 1.1 * Math.sin(yy * 0.37 + seme * 1.3);               // strati di spessore diverso
  const L = 4.6;
  const i = Math.floor(yy / L), f = yy / L - i;
  const h = hash1(i * 7.13 + seme * 3.7);
  let amp = (0.45 + 1.45 * h) * (0.25 + 0.95 * rumore3(u * 0.045, i * 1.73, seme));
  if (h > 0.8) amp *= 1.9;
  amp *= 0.3 + 0.7 * liscio(0.32, 0.6, rumore3(u * 0.09, i * 2.1, seme + 4.4));
  d += amp * (0.38 * (1 - f) + 0.8 * Math.max(0, 1 - f / 0.24) ** 2);
  // le costole: larghe 5-13 m, coi bordi storti che salgono; sporgono fino a 2 m, a tratti; tra l'una e l'altra uno
  // spacco, anche lui a tratti
  const cb = u / 9 + 0.7 * Math.sin(u * 0.031 + seme * 1.3) + 0.5 * Math.sin(y * 0.09 + u * 0.013 + seme) + 0.22 * Math.sin(y * 0.23 + seme * 2.1);
  const kb = Math.floor(cb), fb = cb - kb;
  const hb = hash1(kb * 5.3 + seme * 1.9);
  d -= Math.sin(PI * fb) ** 2 * (0.3 + 1.7 * hb) * liscio(0.3, 0.6, rumore3(kb * 1.7, y * 0.06, seme + 2.2));
  d += 1.4 * Math.max(0, 1 - Math.min(fb, 1 - fb) / 0.07) ** 2 * liscio(0.35, 0.6, rumore3(kb * 2.3, y * 0.07, seme + 5.1));
  d += 1.3 * Math.max(0, 1 - (Math.min(ff, 1 - ff) * 21) / 0.8) ** 2;
  d += 0.45 * Math.pow(1 - Math.abs(Math.sin(u * 0.16 + 2.6 * fbm3(u * 0.03, y * 0.025, seme + 3.3))), 5) * (0.4 + rumore3(u * 0.05, y * 0.09, seme + 1.9));
  d -= y * 0.018;
  return { d, i, h, yy };
}

// Una parete della gola: una superficie sola (griglia) che parte di fronte, accanto alla terrazza, gira l'angolo e corre
// lungo la gola fino in fondo. Colonne lungo la parete (più fitte vicino alla camera), righe in altezza (più fitte dove si
// vede); in cima due righe che vanno indietro fanno l'orlo e l'altopiano. Lontano (oltre z = -100) basta una riga su due:
// le colonne lontane fanno una seconda griglia e sulla colonna di giunzione le righe in più stanno a metà fra le due
// accanto (niente fessure). aMov: la normale verso la gola (xz), la quota degli strati e 3. nicchie: [z, y] dove la roccia
// si spiana per la nicchia. Restituisce anche punto(z, y) per appoggiare alla roccia alberi, ponti e passerelle, e
// appeso(z, y, L) per i fili che pendono (rampicanti, radici).
function geometriaParete(lato, seme, nicchie = []) {
  const s = lato;
  const pp = [];
  for (const x of [56, 43, 32, 24.5]) pp.push(new THREE.Vector3(s * x, 0, -6.05));
  pp.push(new THREE.Vector3(s * 20.8, 0, -6.6));
  pp.push(new THREE.Vector3(s * (LA.spalla + 0.9), 0, -8.6));
  for (let z = -13; z >= -486; z -= 8) pp.push(new THREE.Vector3(cxGola(z) + s * hwGola(z), 0, z));
  const curva = new THREE.CatmullRomCurve3(pp, false, 'centripetal');
  curva.arcLengthDivisions = 600;
  const lung = curva.getLength();
  const cols = [];
  for (let u = 0; u <= lung;) {
    const t = Math.min(1, u / lung);
    const P = curva.getPointAt(t), T = curva.getTangentAt(t);
    const N = (s < 0 ? new THREE.Vector3(-T.z, 0, T.x) : new THREE.Vector3(T.z, 0, -T.x)).normalize();
    const piede = liscio(-7.0, -6.3, P.z);           // davanti, accanto alla terrazza: il piede sta sulle tavole
    const ybot = (yFiume(P.z) - 3) * (1 - piede) - 3 * piede;
    const yLungo = 41 + 12 * (fbm3(u * 0.012, 2.7, seme) - 0.5) - 0.042 * Math.max(0, -P.z - 70);
    const ytop = yLungo + (30 + 9 * fbm3(u * 0.05, 1.3, seme) - yLungo) * piede;
    cols.push({ u, P, N, piede, ybot, ytop });
    const dist = Math.hypot(P.x, P.z - 14);
    u += 0.7 + 0.021 * dist;
  }
  const nc = cols.length;
  const colDaZ = (z) => {
    let best = cols[0], bd = Infinity;
    for (const c of cols) { const d = Math.abs(c.P.z - z) + (c.piede > 0.2 ? 1e3 : 0); if (d < bd) { bd = d; best = c; } }
    return best;
  };
  const Y = [];
  for (let y = -40; y < -14; y += 2) Y.push(y);
  for (let y = -14; y < 30; y += 0.9) Y.push(y);
  for (let y = 30; y <= 60.01; y += 1.6) Y.push(y);
  const NY = Y.length;
  // roccia grigia appena calda (il blu e l'arancio li mette la luce): strati chiari e scuri alternati
  const tinte = ['#6a6670', '#4a4854', '#7a7480', '#565260', '#6e6470', '#44424e', '#605c68'].map((h) => new THREE.Color(h));
  // dove c'è una nicchia la roccia si spiana (un pannello liscio attorno all'arco)
  const piani = nicchie.map(([z, y]) => { const c = colDaZ(z); return { u: c.u, y: y + 0.5, d: recessoGola(y + 0.5, c.u, seme).d }; });
  const recesso = (c, y) => {
    const r = recessoGola(y, c.u, seme);
    for (const pn of piani) {
      const w = liscio(2.3, 1.1, Math.hypot(c.u - pn.u, (y - pn.y) * 0.85));
      if (w > 0) r.d += (pn.d - r.d) * w;
    }
    // il piede davanti resta sulla linea (niente fessure tra roccia e tavole); in cima l'orlo si arrotonda all'indietro
    r.d *= 1 - c.piede * (1 - liscio(0, 3.5, y));
    r.d += Math.max(0, y - (c.ytop - 3)) ** 2 * 0.35;
    return r;
  };
  let ig = cols.findIndex((c) => c.P.z < -100);
  if (ig < 2) ig = nc - 1;
  const tutte = Y.map((_, k) => k), rade = [];
  for (let k = 0; k < NY; k += 2) rade.push(k);
  if (rade[rade.length - 1] !== NY - 1) rade.push(NY - 1);
  const pos = [], col = [], mov = [], idx = [];
  for (const c of cols) { c.dr = new Float32Array(NY); c.yr = new Float32Array(NY); }
  const griglia = (c0, c1, righe, giunta) => {
    const base = pos.length / 3, nr = righe.length + 2;
    for (let ci = c0; ci <= c1; ci++) {
      const c = cols[ci];
      let dTop = 0;
      righe.forEach((k, kk) => {
        const y = c.ybot + ((Y[k] + 40) / 100) * (c.ytop - c.ybot);
        const r = recesso(c, y);
        c.dr[k] = r.d; c.yr[k] = y;
        if (kk === righe.length - 1) dTop = r.d;
        pos.push(c.P.x - c.N.x * r.d, y, c.P.z - c.N.z * r.d);
        _c.copy(tinte[Math.floor(hash1(r.i * 3.1 + seme) * tinte.length)]).multiplyScalar(0.92 + 0.16 * hash1(r.i + 0.37));
        col.push(_c.r, _c.g, _c.b);
        // la normale verso la gola (davanti, accanto alla terrazza, non guarda la gola: niente bagliore dal fondo) e la
        // quota degli strati (lo shader ci ritrova il bordo netto di ogni cengia)
        mov.push(c.N.x * (1 - c.piede), c.N.z * (1 - c.piede), r.yy, 3);
      });
      // l'orlo e l'altopiano dietro
      for (const [dd, dy] of [[2.4, 0.7], [34, 2.6]]) {
        pos.push(c.P.x - c.N.x * (dTop + dd), c.ytop + dy, c.P.z - c.N.z * (dTop + dd));
        _c.set('#4c4c58');
        col.push(_c.r, _c.g, _c.b);
        mov.push(0, 0, 0, 0);
      }
    }
    if (giunta) {
      const q0 = base + (c1 - c0) * nr;
      for (let k = 1; k < NY - 1; k += 2) for (let a = 0; a < 3; a++) pos[(q0 + k) * 3 + a] = (pos[(q0 + k - 1) * 3 + a] + pos[(q0 + k + 1) * 3 + a]) / 2;
    }
    for (let ci = 0; ci < c1 - c0; ci++) for (let k = 0; k < nr - 1; k++) {
      const a = base + ci * nr + k, b = a + nr;
      if (s < 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  };
  griglia(0, ig, tutte, ig < nc - 1);
  if (ig < nc - 1) griglia(ig, nc - 1, rade, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aMov', new THREE.Float32BufferAttribute(mov, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // il punto della parete più vicino a una z (sul tratto lungo la gola) a una certa altezza, con la normale verso la gola;
  // 'sporge': il rientro minimo fra y0 e y1 (per appoggiare tavole e travi davanti alle sporgenze)
  const punto = (z, y) => {
    const c = colDaZ(z);
    const r = recesso(c, y);
    return { p: new THREE.Vector3(c.P.x - c.N.x * r.d, y, c.P.z - c.N.z * r.d), N: c.N.clone(), base: c.P.clone(), c };
  };
  const sporge = (z, y0, y1) => {
    const c = colDaZ(z);
    let m = Infinity;
    for (let y = y0; y <= y1; y += 0.3) m = Math.min(m, recesso(c, y).d);
    return m;
  };
  // Un filo che pende dalla roccia a una z qualsiasi (fra due colonne): parte dal bordo della cengia più vicina a yCerca
  // (il punto che sporge di più fra yCerca ± 2.4) e scende per L metri, sempre fuori dalla superficie: segue la
  // sporgenza più forte che ha sopra, presa sui vertici della griglia (così non entra mai nella roccia).
  const riga = (c, y) => { let k = 0; while (k < NY - 2 && c.yr[k + 1] <= y) k++; return k; };
  const appeso = (z, yCerca, L, fuori = 0.1, cerca = 2.4, passo = 0.25) => {
    let ia = -1;
    for (let i = 0; i < ig - 1; i++) if (cols[i].piede < 0.05 && (cols[i].P.z - z) * (cols[i + 1].P.z - z) <= 0) { ia = i; break; }
    if (ia < 0) return null;
    const A = cols[ia], B = cols[ia + 1];
    const f = clamp((z - A.P.z) / (B.P.z - A.P.z), 0, 1);
    const P = A.P.clone().lerp(B.P, f), N = A.N.clone().lerp(B.N, f).normalize();
    const dIn = (y) => {
      const ka = riga(A, y), kb = riga(B, y);
      return Math.min(A.dr[ka], A.dr[ka + 1], B.dr[kb], B.dr[kb + 1], A.dr[Math.max(0, ka - 1)], B.dr[Math.max(0, kb - 1)]);
    };
    let y0 = yCerca, d0 = Infinity;
    for (let y = yCerca - cerca; y <= yCerca + cerca; y += 0.1) { const d = dIn(y); if (d < d0) { d0 = d; y0 = y; } }
    const pts = [];
    let dm = d0;
    for (let y = y0; y >= y0 - L - 1e-6; y -= passo) {
      dm = Math.min(dm, dIn(y));
      pts.push(P.clone().addScaledVector(N, -dm + fuori).setY(y));
    }
    return { pts, N, P };
  };
  return { geo: g, punto, sporge, appeso, cols };
}

// Un ciuffo di aghi di pino: una cupola bassa col bordo a punte (gli aghi a mazzetti; le punte cadono un poco, i rientri
// stanno su) e il sotto quasi piatto. m vertici sul bordo, metà punte e metà rientri. Colore per vertice: le punte più
// chiare, il sotto scuro.
function geometriaCiuffoAghi(rnd, r, hh, m, chiaro, medio, scuro) {
  const pos = [(rnd() - 0.5) * r * 0.2, hh, (rnd() - 0.5) * r * 0.2], col = [];
  const tinta = (c, k = 1) => col.push(c.r * k, c.g * k, c.b * k);
  tinta(medio, 1.08);
  for (let i = 0; i < m; i++) {
    const a = ((i + 0.5) / m) * PI * 2 + (rnd() - 0.5) * 0.3;
    const ra = r * 0.6 * (0.85 + 0.3 * rnd());
    pos.push(Math.cos(a) * ra, hh * (0.68 + 0.14 * rnd()), Math.sin(a) * ra);
    tinta(medio, 0.95 + 0.15 * rnd());
  }
  for (let i = 0; i < m; i++) {
    const a = (i / m) * PI * 2 + (rnd() - 0.5) * 0.22;
    const punta = i % 2 === 0;
    const rb = r * (punta ? 0.88 + 0.37 * rnd() : 0.6 + 0.12 * rnd());
    pos.push(Math.cos(a) * rb, hh * (punta ? 0.08 + 0.42 * rnd() : 0.48 + 0.1 * rnd()), Math.sin(a) * rb);
    if (punta) tinta(chiaro, 0.9 + 0.2 * rnd()); else tinta(medio, 0.8);
  }
  pos.push(0, 0, 0);
  tinta(scuro);
  const A0 = 1, B0 = 1 + m, bot = 1 + 2 * m, idx = [];
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    // A_i sta fra B_i e B_j (gli angoli di A sono sfalsati di mezzo passo)
    idx.push(0, A0 + j, A0 + i);
    idx.push(A0 + i, B0 + j, B0 + i, A0 + i, A0 + j, B0 + j);
    idx.push(bot, B0 + i, B0 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const TINTE_PINO = [['#40624f', '#2c4a42', '#1b2f2c'], ['#3a5c50', '#28443e', '#182a28'], ['#466650', '#2e4c40', '#1d322c']].map((t) => t.map((h) => new THREE.Color(h)));
// Pino aggrappato alla roccia: il tronco esce quasi orizzontale verso il vuoto e poi si alza storto; quattro o cinque rami
// alternati, più corti verso la cima. In cima a ogni ramo una nuvola di ciuffi d'aghi (uno al centro, gli altri attorno a
// quote diverse): la sagoma è frastagliata e fra una nuvola e l'altra passa il cielo. dett: 1 da vicino, 0 da lontano.
function pinoGola(ins, rnd, base, fuori, h, seme, dritto = 0, dett = 1) {
  const su = new THREE.Vector3(0, 1, 0);
  const lat = new THREE.Vector3().crossVectors(su, fuori).normalize();
  const pts = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    pts.push(base.clone()
      .addScaledVector(fuori, h * (1 - dritto) * (0.6 * t - 0.2 * t * t) - 0.35)
      .addScaledVector(su, h * ((0.12 + dritto * 0.5) * t + (0.75 - dritto * 0.3) * t * t))
      .addScaledVector(lat, h * 0.16 * Math.sin(t * 2.6 + seme)));
  }
  const curva = new THREE.CatmullRomCurve3(pts);
  ins.aggiungi(tubo(curva, dett ? 10 : 6, dett ? 5 : 4, (t) => (0.036 - 0.022 * t) * h + 0.02), { colore: '#2c2220', tipo: 5 });
  const cime = [{ p: curva.getPointAt(1).addScaledVector(su, h * 0.03), s: 1 }];
  const nr = dett ? 4 + Math.floor(rnd() * 2) : 3;
  for (let k = 0; k < nr; k++) {
    const t = 0.32 + k * (0.58 / nr) + rnd() * 0.05;
    const P = curva.getPointAt(t);
    const lungo = h * (0.36 - 0.14 * (k / nr)) * (0.8 + 0.4 * rnd());
    const dir = lat.clone().multiplyScalar((k % 2 ? 1 : -1) * (0.75 + 0.5 * rnd())).addScaledVector(fuori, 0.45 + 0.4 * rnd()).addScaledVector(su, 0.08 + 0.18 * rnd()).normalize();
    const Q = P.clone().addScaledVector(dir, lungo);
    const M = P.clone().lerp(Q, 0.5).addScaledVector(su, h * 0.05);
    ins.aggiungi(tubo(new THREE.CatmullRomCurve3([P, M, Q]), dett ? 4 : 2, dett ? 4 : 3, (tt) => 0.02 * h * (1 - 0.6 * tt) + 0.01), { colore: '#2c2220', tipo: 5 });
    cime.push({ p: Q, s: 0.6 + 0.25 * rnd() - 0.12 * (k / nr) });
  }
  const [chiaro, medio, scuro] = TINTE_PINO[Math.floor(rnd() * TINTE_PINO.length)];
  // ogni nuvola è un mucchio tondo: un giro di ciuffi sotto, più larghi, e uno o due sopra, al centro; i ciuffi un poco
  // inclinati a caso, così il bordo a punte non fa una riga dritta
  for (const c of cime) {
    const R = h * 0.25 * c.s;
    const sotto = dett ? (c.s > 0.9 ? 4 : 3) : 1, sopra = dett ? (c.s > 0.9 ? 2 : 1) : 1;
    const a0 = rnd() * PI * 2;
    for (let j = 0; j < sotto + sopra; j++) {
      const su2 = j >= sotto;
      const a = su2 ? rnd() * PI * 2 : a0 + (j / sotto) * PI * 2 + (rnd() - 0.5) * 0.8;
      const rr = su2 ? R * 0.25 * rnd() : dett ? R * (0.42 + 0.2 * rnd()) : 0;
      const r = R * (su2 ? 0.5 + 0.15 * rnd() : dett ? 0.56 + 0.16 * rnd() : 0.8);
      const g = geometriaCiuffoAghi(rnd, r, r * (0.75 + 0.25 * rnd()), dett ? 12 : 8, chiaro, medio, scuro);
      g.rotateX((rnd() - 0.5) * 0.7); g.rotateZ((rnd() - 0.5) * 0.7); g.rotateY(rnd() * PI);
      g.translate(c.p.x + Math.cos(a) * rr, c.p.y + (su2 ? R * (0.05 + 0.2 * rnd()) : -R * (0.35 + 0.15 * rnd())), c.p.z + Math.sin(a) * rr);
      ins.aggiungi(g, { tipo: 3 });
    }
  }
}

// Un filo di rampicante: un nastro di foglie lungo i punti (larghe e strette alternate, a zig-zag, così il bordo è
// frastagliato), girato un poco attorno al filo; più stretto in fondo. aMov: ondeggia piano, più verso la punta.
function nastroFoglie(pts, N, larg, rr, tinta) {
  const pos = [], col = [], mov = [], idx = [];
  const S0 = new THREE.Vector3(-N.z, 0, N.x);
  const n = pts.length, fase = rr() * 6.28, amp = 0.08 + 0.08 * rr();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const giro = 0.6 * Math.sin(t * 4 + fase);
    const S = S0.clone().multiplyScalar(Math.cos(giro)).addScaledVector(N, Math.sin(giro));
    // foglie alterne e tonde: ogni foglia occupa tre righe (si allarga, piena, si stringe); quelle dei due lati sono
    // sfalsate di due righe
    const ga = 1 - 0.45 * t, prof = [0.12, 0.8, 1.0, 0.45];
    const wl = larg * prof[i % 4] * (0.8 + 0.4 * rr()) * ga, wr = larg * prof[(i + 2) % 4] * (0.8 + 0.4 * rr()) * ga;
    const k = 0.8 + 0.4 * rr();
    for (const lato of [-wl, wr]) {
      const p = pts[i].clone().addScaledVector(S, lato);
      pos.push(p.x, p.y, p.z);
      col.push(tinta.r * k, tinta.g * k, tinta.b * k);
      mov.push(t * 0.5, fase, amp, 2);
    }
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aMov', new THREE.Float32BufferAttribute(mov, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Asse di legno (o trave) da a a b, sezione larga w e alta h; mov: [s, fase, ampiezza] per i ponti che ondeggiano.
function asse(ins, a, b, w, h, colore, tipo = 1, mov = null, pezzi = 1) {
  const d = _v.subVectors(b, a);
  const L = d.length();
  const g = new THREE.BoxGeometry(w, h, L, 1, 1, pezzi);
  const z = d.clone().normalize();
  let y = new THREE.Vector3(0, 1, 0);
  if (Math.abs(z.y) > 0.97) y.set(0, 0, 1);
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  y = new THREE.Vector3().crossVectors(z, x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.clone().add(b).multiplyScalar(0.5));
  g.applyMatrix4(m);
  if (mov) conMov(g, mov);
  ins.aggiungi(g, { colore, tipo });
}
// aMov per i pezzi che ondeggiano con un ponte: s (0-1 lungo la campata) calcolato da ogni vertice.
function conMov(g, mov) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const s = mov.A ? clamp((p.getX(i) - mov.A.x) * mov.dir.x + (p.getZ(i) - mov.A.z) * mov.dir.z, 0, mov.L) / mov.L : mov.s;
    a.set([s, mov.fase, mov.amp, 2], i * 4);
  }
  g.setAttribute('aMov', new THREE.BufferAttribute(a, 4));
  return g;
}

// Il cielo e la foschia in una direzione (senza luna e stelle): le cose lontane ci si perdono dentro.
const GLSL_GOLA = /* glsl */`
  const vec2 LUNA = vec2(${LA.luna[0].toFixed(1)}, ${LA.luna[1].toFixed(1)});
  vec2 yawEl(vec3 d) { return vec2(degrees(atan(d.x, -d.z)), degrees(asin(clamp(d.y, -1.0, 1.0)))); }
  vec3 foschiaGola(vec3 d) {
    vec2 ye = yawEl(d);
    vec3 c = mix(${col3('#3a4a8c')}, ${col3('#192458')}, smoothstep(0.0, 24.0, ye.y));
    c = mix(c, ${col3('#090d28')}, smoothstep(24.0, 78.0, ye.y));
    float r = length(vec2((ye.x - LUNA.x) * cos(radians(ye.y)), ye.y - LUNA.y));
    c += ${col3('#5a68b4')} * exp(-r / 15.0) * 0.5;
    // sotto l'orizzonte: la nebbia della gola, scaldata dalle lanterne che salgono dal fondo
    c = mix(c, ${col3('#3a3f78')}, smoothstep(0.0, -5.0, ye.y));
    return c;
  }
  float foschiaDa(float dist) { return (1.0 - exp(-max(dist - 15.0, 0.0) / 170.0)) * 0.95; }`;

// Le lanterne che salgono: ognuna ha x, z, i giri nel periodo (intero: al giro del periodo torna dov'era), la fase, la
// grandezza, quanto ondeggia, quanto sale e da dove parte. Nasce piccola nella nebbia, sale, si spegne piano e sparisce.
const GLSL_SALITA = /* glsl */`
  attribute vec4 aA;
  attribute vec4 aB;
  attribute vec2 aD;   // quanto il vento la sposta (xz) alla fine della salita: in gola salgono quasi dritte, sopra si aprono
  float qSalita() { return fract(aA.w + uTempo * aA.z / 1200.0); }
  vec3 centroSalita(float q) {
    vec3 c = vec3(aA.x, aB.w + q * aB.z, aA.y);
    c.xz += aD * q * q;
    float f = aA.w * 40.0;
    c.x += aB.y * sin(uTempo * W(37.0 + floor(aA.w * 23.0)) + f);
    c.z += aB.y * 0.6 * sin(uTempo * W(29.0 + floor(aA.w * 17.0)) + f * 0.7);
    return c;
  }
  float vitaSalita(float q) { return smoothstep(0.0, 0.1, q) * (1.0 - smoothstep(0.8, 1.0, q)); }
  float luceSalita(float q) { return (1.0 - 0.55 * smoothstep(0.4, 0.95, q)) * (0.86 + 0.14 * sin(uTempo * W(700.0 + floor(aA.w * 400.0)) + aA.w * 77.0)); }`;

// Materiale delle cose modellate della gola: roccia a strati (0), legno (1), corda (2), aghi di pino (3), corteccia (5).
// Luce: cielo notturno freddo dall'alto, la luna dietro (solo sulle facce che la guardano, e di taglio sui fianchi), il
// bagliore caldo delle lanterne che salgono dal fondo (sulle facce che guardano dentro la gola, a chiazze che salgono) e le
// lanterne ferme vicine (uLuci). Lontano tutto si perde nella foschia del cielo, in basso nella nebbia della gola.
function materialeGola(R, o) {
  return R(new THREE.ShaderMaterial({
    uniforms: { uTempo: o.tempo, tRumore: { value: texturaRumore() }, uLuna: { value: o.luna.clone().normalize() }, uLuci: { value: o.luci }, uNic: { value: o.nicchie } },
    // Quello che cambia piano (la foschia, la linea d'ombra, le chiazze di caldo) si calcola sui vertici: sul software
    // renderer ogni lettura di texture per pixel costa cara.
    vertexShader: /* glsl */`
      attribute vec4 aMov;
      attribute float aTipo;
      uniform float uTempo;
      uniform sampler2D tRumore;
      uniform vec4 uLuci[${LA.NL}];
      uniform vec4 uNic[${o.nicchie.length}];
      varying vec3 vN, vMondo, vCol, vNebbia, vNic;
      varying vec4 vMov;
      varying vec3 vLento;
      varying float vTipo, vFerme;
      ${GLSL_TEMPO}
      ${GLSL_GOLA}
      void main() {
        vec3 p = position;
        if (aMov.w > 1.5 && aMov.w < 2.5) {
          // ponti e fili: oscillano piano, più a metà campata
          float b = sin(3.14159 * aMov.x);
          p.z += aMov.z * b * sin(uTempo * W(170.0) + aMov.y);
          p.y += aMov.z * 0.3 * b * sin(uTempo * W(230.0) + aMov.y * 1.3);
        }
        vCol = color; vTipo = aTipo; vMov = aMov;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vMondo = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        // le lanterne ferme (tutte vicino alla terrazza): la loro luce si calcola sui vertici, che lì sono fitti (le travi
        // lunghe sono spezzate a ogni palo)
        // la nicchia più vicina: dove sta il vertice rispetto alla soglia (lungo la parete, in su, in fuori); la sua lanterna
        // scalda la roccia attorno
        vec4 nb = uNic[0];
        float nd = 1e9;
        for (int i = 0; i < ${o.nicchie.length}; i++) { vec3 d = w.xyz - uNic[i].xyz; float dd = dot(d, d); if (dd < nd) { nd = dd; nb = uNic[i]; } }
        vec2 nn = vec2(cos(nb.w), sin(nb.w));
        vec3 dn = w.xyz - nb.xyz;
        vNic = vec3(dot(dn.xz, vec2(-nn.y, nn.x)), dn.y, dot(dn.xz, nn));
        vec3 ln = nb.xyz + vec3(nn.x * 0.2, 0.3, nn.y * 0.2) - w.xyz;
        float l2 = dot(ln, ln) + 0.05;
        vFerme = 1.2 / (1.0 + l2 * 0.6) * (0.35 + 0.65 * max(dot(vN, ln) * inversesqrt(l2), 0.0));
        if (w.z > -30.0) {
          for (int i = 0; i < ${LA.NL}; i++) {
            vec3 dl = uLuci[i].xyz - w.xyz;
            float d2 = dot(dl, dl) + 0.05;
            vFerme += uLuci[i].w / (1.0 + d2 * 0.45) * (0.3 + 0.7 * max(dot(vN, dl) * inversesqrt(d2), 0.0));
          }
        }
        vec3 vv = cameraPosition - w.xyz;
        float dist = length(vv);
        // lontano si perde nella foschia, ma resta un poco più scuro del cielo: le pareti fanno quinte una dietro l'altra
        vNebbia = foschiaGola(-vv / dist) * 0.78;
        // x: quanta foschia, y: la quota dell'ombra della parete di fronte, z: le chiazze di caldo che salgono
        vLento = vec3(foschiaDa(dist) * 0.9,
          13.0 + 18.0 * (texture2D(tRumore, vec2(w.z * 0.004 + w.x * 0.002, 0.61)).r - 0.5),
          texture2D(tRumore, vec2((w.z + w.x) * 0.004, w.y * 0.006 - uTempo * S(8.0))).r);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uLuna;
      uniform sampler2D tRumore;
      varying vec3 vN, vMondo, vCol, vNebbia, vNic;
      varying vec4 vMov;
      varying vec3 vLento;
      varying float vTipo, vFerme;
      void main() {
        vec3 ng = normalize(vN);
        if (!gl_FrontFacing) ng = -ng;
        vec3 n = ng;
        vec3 v = normalize(cameraPosition - vMondo);
        float dist = length(cameraPosition - vMondo);
        float t = floor(vTipo + 0.5);
        vec3 N1 = texture2D(tRumore, (vMondo.xz * 0.7 + vMondo.y * vec2(0.37, -0.29)) * 0.125).rgb;
        vec3 alb = vCol;
        float fine = 1.0 - smoothstep(30.0, 110.0, dist);
        float cavo = 1.0, bordo = 0.0, fenda = 0.0;
        if (t == 0.0) {
          // il rilievo: blocchi di un paio di metri e, da vicino, grana fine muovono la normale
          float lungo = abs(ng.z) > abs(ng.x) ? vMondo.x : vMondo.z;
          vec3 T = normalize(vec3(-ng.z, 0.0, ng.x) + vec3(1e-4, 0.0, 0.0));
          vec3 U = normalize(cross(T, ng));
          // la grana fine solo da vicino (da lontano non si vede e costa)
          float vic = 1.0 - smoothstep(22.0, 45.0, dist);
          vec3 b2 = vec3(0.0);
          if (vic > 0.0) b2 = (texture2D(tRumore, vec2(lungo, vMondo.y) * 0.21 + 0.77).rgb - 0.5) * vic;
          n = normalize(ng + (T * (N1.r - 0.5) + U * (N1.g - 0.5)) * (0.1 + 0.25 * fine) + (T * b2.r + U * b2.g) * 0.22);
          // strati sottili dentro gli strati grandi (a pezzi, un poco inclinati), muschio sulle cenge
          float s = sin(vMondo.y * 2.6 + lungo * 0.11 + (N1.g - 0.5) * 5.0);
          alb *= 1.0 + (0.26 * smoothstep(-0.6, 0.9, s) - 0.13) * fine * smoothstep(0.3, 0.6, N1.b) + (N1.r - 0.5) * 0.3 + b2.b * 0.25;
          // colature: righe verticali chiare e scure che scendono dalle cenge (rompono le righe orizzontali)
          float co = sin(lungo * 1.9 + (N1.r - 0.5) * 7.0 + 2.5 * sin(lungo * 0.43));
          alb *= 1.0 + (smoothstep(0.55, 1.0, co) * 0.16 - smoothstep(-0.55, -1.0, co) * 0.22) * smoothstep(0.3, 0.7, N1.g) * fine;
          float muschio = smoothstep(0.5, 0.78, ng.y + (N1.b - 0.5) * 0.5);
          alb = mix(alb, ${col3('#3c5a52')} * (0.75 + 0.5 * N1.g), muschio * 0.8);
          // sotto le cenge e gli strapiombi il cielo non arriva
          cavo = mix(1.0, 0.35, smoothstep(-0.1, -0.55, ng.y));
          // gli strati veri (la quota viene dalla geometria): il bordo di ogni cengia netto, chiaro dove prende il cielo, la
          // fessura scura subito dietro, il colore che cambia di netto da uno strato all'altro, i letti sottili e qualche
          // giunto verticale, sfalsato da uno strato all'altro
          if (vMov.w > 2.9) {
            float q = vMov.z / 4.6;
            float is = floor(q), fs = q - is;
            float hs = fract(sin(is * 78.233 + 1.7) * 43758.5453);
            alb *= 0.88 + 0.24 * hs;
            float fw = fwidth(q) * 1.2 + 0.002;
            float vis = 1.0 - smoothstep(120.0, 280.0, dist);
            // il bordo della cengia e la fessura dietro, a tratti (dove il labbro è crollato non ci sono)
            float tratto = smoothstep(0.32, 0.5, N1.g * 0.7 + fract(sin(floor(lungo * 0.09 + hs * 7.0) * 17.3 + is) * 4375.85) * 0.5);
            bordo = (1.0 - smoothstep(0.0, 0.03 + fw, fs)) * vis * tratto;
            fenda = smoothstep(0.03, 0.05 + fw, fs) * (1.0 - smoothstep(0.075, 0.11 + fw, fs)) * vis * (0.35 + 0.65 * tratto);
            float g = lungo * 0.13 + hs * 9.0 + (N1.r - 0.5) * 0.35;
            float on = step(0.45, fract(sin(floor(g + 0.5) * 12.989 + is * 4.1) * 43758.55));
            fenda += (1.0 - smoothstep(0.0, 0.03 + fwidth(g), 0.5 - abs(fract(g) - 0.5))) * on * smoothstep(0.12, 0.25, fs) * fine * 0.8;
          }
        } else if (t == 1.0) {
          alb *= 0.8 + 0.28 * smoothstep(0.2, 0.8, N1.b) + 0.08 * sin(dot(vMondo, vec3(13.0, 7.0, 11.0)) + N1.r * 9.0);
        } else if (t == 3.0) {
          alb *= 0.7 + 0.55 * smoothstep(0.3, 0.75, N1.g);
        } else if (t == 2.0) {
          alb *= 0.8 + 0.35 * smoothstep(-0.4, 0.4, sin(dot(vMondo, vec3(31.0, 23.0, 29.0))));
        }
        // La luna alta dietro a sinistra: sulla roccia luce e ombra quasi nette, come dipinte. In basso la gola è
        // nell'ombra della parete di fronte (una linea mossa), lì restano il cielo e il caldo delle lanterne.
        float nm = dot(n, uLuna);
        float alLuna = smoothstep(vLento.y - 1.5, vLento.y + 1.5, vMondo.y);
        float lit = t == 0.0 ? smoothstep(-0.02, 0.3, nm) : smoothstep(-0.1, 0.6, nm);
        vec3 fredda = mix(${col3('#080b1e')}, ${col3('#26336a')}, n.y * 0.5 + 0.5) * cavo;
        fredda += ${col3('#8294da')} * (lit * alLuna * 1.2 + 0.1 * smoothstep(-0.3, 0.3, nm)) * cavo;
        // il bagliore delle lanterne che salgono dal fondo: sulle facce che guardano la gola e su quelle che guardano in
        // giù (il sotto delle cenge e degli strapiombi), più forte in basso, a chiazze che salgono. Dove c'è, prende il
        // posto del freddo (arancio, non rosa)
        float dentro = vMov.w > 2.5 ? max(dot(n.xz, vMov.xy), 0.0) : (t == 3.0 && vMov.w > 1.5) ? 0.8 : 0.3 + 0.2 * n.y;
        float sotto = max(-ng.y, 0.0);
        float basso = smoothstep(52.0, -10.0, vMondo.y);
        float caldo = (dentro * 0.85 + sotto * 1.4) * basso * basso * (0.25 + 1.1 * smoothstep(0.4, 0.78, vLento.z)) * (1.0 - smoothstep(70.0, 300.0, dist));
        vec3 luce = fredda * (1.0 - 0.65 * min(caldo, 1.0)) + ${col3('#ff8638')} * caldo;
        // le lanterne ferme (calcolate sui vertici)
        luce += ${col3('#ffa458')} * vFerme;
        vec3 c = alb * luce;
        c = mix(c, c * 0.3, min(fenda, 1.0));
        c += alb * (${col3('#34447e')} + ${col3('#8294da')} * alLuna + ${col3('#ff8638')} * caldo * 0.5) * bordo * 0.9;
        if (t == 3.0) c += alb * ${col3('#ff8a40')} * 0.25 * smoothstep(0.2, -0.6, n.y) * basso;
        // controluce della luna sui fianchi (sulla roccia appena: le pareti viste di taglio non devono accendersi)
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(0.0, 0.5, nm) * (1.0 - smoothstep(0.45, 0.9, n.y));
        c += ${col3('#a6b4ff')} * rim * (t == 0.0 ? 0.08 : (t == 5.0 || (t == 3.0 && vMov.w > 1.5)) ? 0.12 : 0.5) * (1.0 - smoothstep(60.0, 220.0, dist));
        // la nicchia: il vano scavato, scaldato dalla lanterna sulla soglia (chiaro in basso al centro, buio sotto la volta e
        // sui fianchi)
        if (vMov.w > 2.9 && abs(vNic.x) < 0.7 && vNic.y > -0.1 && vNic.y < 1.25 && abs(vNic.z) < 1.6) {
          vec2 q = vNic.xy;
          float rr = q.y > 0.62 ? length(vec2(q.x, q.y - 0.62)) : abs(q.x);
          float fw = fwidth(rr) + 0.004;
          float vano = (1.0 - smoothstep(0.46 - fw, 0.46 + fw, rr)) * smoothstep(-fw, fw, q.y);
          vec3 cv = mix(${col3('#ffb46c')}, ${col3('#3c1c14')}, smoothstep(0.05, 0.9, length((q - vec2(0.0, 0.18)) * vec2(1.15, 0.85))));
          cv *= (1.0 - 0.5 * smoothstep(0.2, 0.46, abs(q.x))) * (1.0 - 0.45 * smoothstep(0.7, 1.08, q.y));
          c = mix(c, cv * 1.15, vano);
        }
        c = mix(c, vNebbia, vLento.x);
        c = mix(c, ${col3('#3a4178')}, smoothstep(-4.0, -22.0, vMondo.y) * 0.7 * smoothstep(10.0, 40.0, dist));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
}

// Unisce geometrie (rese non indicizzate) tenendo position, normal, aProf e aParte.
function fondiLanterna(parti) {
  const pos = [], nor = [], prof = [], parte = [];
  for (const [g0, k] of parti) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (k === 1 || !g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      prof.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      parte.push(k === 1 ? 1 : 0);
    }
    g.dispose(); if (g !== g0) g0.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aProf', new THREE.Float32BufferAttribute(prof, 2));
  g.setAttribute('aParte', new THREE.Float32BufferAttribute(parte, 1));
  return g;
}
const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
// Lanterna volante: sacco di carta più largo in alto, chiuso a cupola, aperto sotto (anello di bambù).
function geometriaLanternaVolante() {
  const g = new THREE.LatheGeometry(v2([[0.2, 0.0], [0.25, 0.1], [0.3, 0.3], [0.32, 0.5], [0.31, 0.66], [0.26, 0.8], [0.16, 0.9], [0.0, 0.94]]), 10);
  g.translate(0, -0.47, 0);
  return fondiLanterna([[g, 0]]);
}
// Lanterna tonda appesa: cordino, tappo di legno, pancia di carta a costole, tappo sotto. L'attacco è in y = 0.
function geometriaLanternaTonda(conCorda = true) {
  const corda = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 3); corda.translate(0, -0.13, 0);
  const sopra = new THREE.LatheGeometry(v2([[0.085, -0.32], [0.1, -0.305], [0.085, -0.26], [0.0, -0.26]]), 7);
  const pancia = new THREE.LatheGeometry(v2([[0.11, -0.765], [0.19, -0.72], [0.236, -0.64], [0.252, -0.54], [0.236, -0.44], [0.19, -0.36], [0.11, -0.315]]), 10);
  const sotto = new THREE.LatheGeometry(v2([[0.0, -0.82], [0.085, -0.82], [0.1, -0.775], [0.085, -0.76]]), 7);
  if (!conCorda) corda.dispose();
  return fondiLanterna([...(conCorda ? [[corda, 1]] : []), [sopra, 1], [pancia, 0], [sotto, 1]]);
}
// Le lanterne di carta posate sulle tavole (in piedi o cadute su un fianco), spente: carta chiara (o rossa) presa dalla
// luna e scaldata dalle lanterne accese vicine (sui vertici). aP: posizione e grandezza, aS: inclinazione e giro.
function materialePosate(R, luci) {
  return R(new THREE.ShaderMaterial({
    uniforms: { uLuci: { value: luci } },
    vertexShader: /* glsl */`
      attribute vec2 aProf;
      attribute float aParte;
      attribute vec4 aP;
      attribute vec4 aS;
      attribute vec4 aC;
      uniform vec4 uLuci[${LA.NL}];
      varying vec3 vN, vMondo;
      varying vec2 vProf;
      varying float vParte, vRosso, vCaldo;
      void main() {
        float ct = cos(aS.x), st = sin(aS.x), cy = cos(aS.y), sy = sin(aS.y);
        vec3 p = position * aP.w, n = normal;
        p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
        n = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
        p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
        n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
        vec4 w = modelMatrix * vec4(aP.xyz + p, 1.0);
        vMondo = w.xyz; vN = n; vProf = aProf; vParte = aParte; vRosso = aC.x;
        vCaldo = 0.0;
        for (int i = 0; i < ${LA.NT}; i++) {
          vec3 dl = uLuci[i].xyz - w.xyz;
          float d2 = dot(dl, dl) + 0.05;
          vCaldo += uLuci[i].w / (1.0 + d2 * 0.3) * (0.3 + 0.7 * max(dot(n, dl) * inversesqrt(d2), 0.0));
        }
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vMondo;
      varying vec2 vProf;
      varying float vParte, vRosso, vCaldo;
      ${GLSL_GOLA}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vMondo);
        vec3 alb;
        if (vParte > 0.5) alb = ${col3('#3a2a20')};
        else {
          float costa = 1.0 - smoothstep(0.03, 0.08, abs(fract(vProf.y * 9.0) - 0.5));
          alb = mix(${col3('#ece2d0')}, ${col3('#d0442e')}, vRosso) * (1.0 - costa * 0.35);
        }
        vec3 luce = mix(${col3('#0c1030')}, ${col3('#34417c')}, n.y * 0.5 + 0.5) * 1.3 + ${col3('#ffa458')} * vCaldo * 1.2;
        luce += ${col3('#8294da')} * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25;
        vec3 c = alb * luce;
        c = mix(c, foschiaGola(-v), foschiaDa(length(cameraPosition - vMondo)) * 0.45);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, fog: false,
  }));
}
// Una corda arrotolata posata sulle tavole: una spirale piatta (gli ultimi giri un poco sopra gli altri) e il capo che se
// ne va verso 'verso' in una curva morbida. Tipo 2 (corda).
function rotoloCorda(ins, rnd, cx, cz, r1, giri, verso, colore) {
  const rc = 0.028, pts = [], N = Math.round(giri * 14), a0 = rnd() * PI * 2;
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = a0 + t * giri * PI * 2, r = 0.08 + (r1 - 0.08) * t;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * r, rc + liscio(0.75, 1, t) * rc * 1.5 + 0.004 * Math.sin(a * 3), cz + Math.sin(a) * r));
  }
  const fine = pts[pts.length - 1], aE = a0 + giri * PI * 2;
  const tg = new THREE.Vector3(-Math.sin(aE), 0, Math.cos(aE));
  const meta = verso.clone().setY(rc);
  const c1 = fine.clone().addScaledVector(tg, 0.35).setY(rc);
  for (let k = 1; k <= 6; k++) {
    const t = k / 6, u = 1 - t;
    pts.push(new THREE.Vector3().addScaledVector(fine, u * u).addScaledVector(c1, 2 * u * t).addScaledVector(meta, t * t).setY(rc + (1 - t) * rc * 1.2));
  }
  ins.aggiungi(tubo(new THREE.CatmullRomCurve3(pts), pts.length + 8, 4, () => rc), { colore, tipo: 2 });
}
// Lanterna da terra: base e tappo di legno, quattro pannelli di carta con il telaio, quattro montanti agli spigoli.
function geometriaLanternaQuadra() {
  const base = new THREE.LatheGeometry(v2([[0.0, 0.0], [0.21, 0.0], [0.21, 0.05], [0.19, 0.06]]), 4, PI / 4);
  const corpo = new THREE.LatheGeometry(v2([[0.18, 0.06], [0.165, 0.44]]), 4, PI / 4);
  const tappo = new THREE.LatheGeometry(v2([[0.165, 0.44], [0.25, 0.45], [0.25, 0.48], [0.09, 0.55], [0.0, 0.56]]), 4, PI / 4);
  const parti = [[base, 1], [corpo, 1], [tappo, 1]];
  parti[1][1] = 0;
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + k * PI / 2;
    const m = new THREE.BoxGeometry(0.03, 0.4, 0.03);
    m.translate(Math.cos(a) * 0.173, 0.25, Math.sin(a) * 0.173);
    parti.push([m, 1]);
  }
  const g = fondiLanterna(parti.map(([gg, k]) => [k === 0 ? gg.toNonIndexed() : gg, k]));
  g.computeVertexNormals();
  return g;
}

// Ponte di corda tra A e B (i capi del piano di tavole) con 'cala' m di freccia: tavole di traverso (qualcuna manca), due
// corde sotto i capi delle tavole, due corrimano coi tiranti, i pali e un pianerottolo ai capi. Le lanterne pendono dal
// corrimano e ondeggiano col ponte.
function ponteDiCorda(ins, rnd, A, B, cala, o, tonde) {
  const L = Math.hypot(B.x - A.x, B.z - A.z);
  const dir = new THREE.Vector3(B.x - A.x, 0, B.z - A.z).normalize();
  const lat = new THREE.Vector3(-dir.z, 0, dir.x);
  const mov = { A, dir, L, fase: o.fase, amp: o.amp };
  const punto = (s, off, su) => new THREE.Vector3().lerpVectors(A, B, s).addScaledVector(lat, off).add(new THREE.Vector3(0, su - cala * 4 * s * (1 - s), 0));
  const passo = o.passo ?? 0.3;
  const n = Math.floor(L / passo);
  const X = lat.clone().negate();
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    if (rnd() < 0.05) continue;
    const c = punto(s, (rnd() - 0.5) * 0.08, 0);
    const Z = punto(Math.min(1, s + 0.01), 0, 0).sub(punto(Math.max(0, s - 0.01), 0, 0)).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const g = new THREE.BoxGeometry(o.largo * (0.9 + 0.14 * rnd()), 0.045, passo * 0.72);
    g.rotateY((rnd() - 0.5) * 0.08);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(c));
    ins.aggiungi(conMov(g, mov), { colore: rnd() < 0.5 ? '#4a3427' : '#3c2b22', tipo: 1 });
  }
  const r = o.corda ?? 0.035;
  for (const lato of [-1, 1]) {
    for (const su of [-0.035, 1.0]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) pts.push(punto(i / 24, lato * o.largo * 0.48, su));
      ins.aggiungi(conMov(tubo(new THREE.CatmullRomCurve3(pts), 48, 5, () => r), mov), { colore: '#2e2620', tipo: 2 });
    }
    for (let s = 0.04; s < 0.97; s += 1.25 / L) {
      const g = tubo(new THREE.LineCurve3(punto(s, lato * o.largo * 0.48, 1.0), punto(s, lato * o.largo * 0.48, 0.0)), 1, 3, () => r * 0.5);
      ins.aggiungi(conMov(g, mov), { colore: '#2e2620', tipo: 2 });
    }
    // pali ai capi
    for (const [P, verso] of [[A, -1], [B, 1]]) {
      const base = P.clone().addScaledVector(lat, lato * o.largo * 0.55).addScaledVector(dir, verso * 0.15);
      asse(ins, base.clone().add(_s.set(0, -0.5, 0)), base.clone().add(_s.set(0, 1.35, 0)), 0.17, 0.17, '#3a2a21');
    }
  }
  // pianerottoli verso la roccia
  for (const [P, verso] of [[A, -1], [B, 1]]) {
    for (let k = 0; k < 6; k++) {
      const c = P.clone().addScaledVector(dir, verso * (0.15 + k * 0.3));
      asse(ins, c.clone().addScaledVector(lat, -o.largo * 0.6), c.clone().addScaledVector(lat, o.largo * 0.6), 0.27, 0.05, k % 2 ? '#4a3427' : '#3f2d23');
    }
    const c = P.clone().addScaledVector(dir, verso * 0.9);
    for (const lato of [-1, 1]) asse(ins, c.clone().addScaledVector(lat, lato * o.largo * 0.5).add(_s.set(0, -0.1, 0)), c.clone().addScaledVector(lat, lato * o.largo * 0.5).addScaledVector(dir, -verso * 1.0).add(_s.set(0, -1.4, 0)), 0.12, 0.12, '#33261e');
  }
  let lato = 1;
  for (let s = o.primaLanterna ?? 0.1; s < 0.95; s += o.passoLanterne / L) {
    tonde.push({ p: punto(s, lato * o.largo * 0.5, 0.98), s: o.scala ?? 0.9, osc: 0.06, fase: rnd() * 6.28, ps: s, pa: o.amp, pf: o.fase, rosso: rnd() < 0.3 ? 1 : 0, luce: 1.0 });
    lato = -lato;
  }
}
// Filo di lanterne teso da una parete all'altra.
function filoDiLanterne(ins, rnd, A, B, cala, o, tonde) {
  const L = Math.hypot(B.x - A.x, B.z - A.z);
  const dir = new THREE.Vector3(B.x - A.x, 0, B.z - A.z).normalize();
  const mov = { A, dir, L, fase: o.fase, amp: o.amp };
  const punto = (s) => new THREE.Vector3().lerpVectors(A, B, s).add(new THREE.Vector3(0, -cala * 4 * s * (1 - s), 0));
  const pts = [];
  for (let i = 0; i <= 24; i++) pts.push(punto(i / 24));
  ins.aggiungi(conMov(tubo(new THREE.CatmullRomCurve3(pts), 48, 4, () => o.corda), mov), { colore: '#2a221e', tipo: 2 });
  for (const P of [A, B]) asse(ins, P.clone().add(_s.set(0, -0.6, 0)), P.clone().add(_s.set(0, 0.5, 0)), 0.22, 0.22, '#33261e');
  for (let k = 1; k <= o.n; k++) {
    const s = (k - 0.5 + rnd() * 0.3) / o.n * 0.9 + 0.05;
    tonde.push({ p: punto(s), s: o.scala, osc: 0.1, fase: rnd() * 6.28, ps: s, pa: o.amp, pf: o.fase, rosso: k % 3 === 1 ? 1 : 0, luce: o.luce ?? 1 });
  }
}
// Passerella di tavole lungo una parete, da (z0, y0) a (z1, y1): tavole di traverso appoggiate davanti alle sporgenze,
// travi infilate nella roccia con i saettoni sotto, montanti col corrimano di corda e una lanterna ogni due montanti.
function passerella(ins, rnd, parete, z0, z1, y0, y1, tonde) {
  const passi = Math.ceil(Math.abs(z1 - z0) / 0.33);
  const dati = [];
  for (let i = 0; i <= passi; i++) {
    const t = i / passi, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t;
    const pt = parete.punto(z, y);
    dati.push({ y, N: pt.N, base: pt.base, dm: parete.sporge(z, y - 0.2, y + 2.6) });
  }
  // il bordo verso la roccia segue la sporgenza più forte nei dintorni, lisciato
  const dm = dati.map((d, i) => Math.min(...dati.slice(Math.max(0, i - 8), i + 9).map((e) => e.dm)));
  const dl = dm.map((d, i) => { const w = dm.slice(Math.max(0, i - 5), i + 6); return w.reduce((a, b) => a + b, 0) / w.length; });
  const fuori = [], dentro = [];
  dati.forEach((d, i) => {
    const inn = d.base.clone().addScaledVector(d.N, -dl[i] + 0.3).setY(d.y);
    const out = inn.clone().addScaledVector(d.N, 1.3);
    dentro.push(inn); fuori.push(out);
    asse(ins, inn, out, 0.27, 0.05, rnd() < 0.5 ? '#4a3427' : '#3e2c22');
  });
  const ogni = 7;
  const rail = [];
  for (let i = 0; i <= passi; i++) {
    const k = i % ogni, d = dati[i];
    const su = 0.95 - 0.12 * Math.sin((k / ogni) * PI);
    rail.push(fuori[i].clone().add(_s.set(0, su, 0)));
    if (k !== 0) continue;
    const inn = dentro[i], out = fuori[i];
    asse(ins, inn.clone().addScaledVector(d.N, -0.9).add(_s.set(0, -0.1, 0)), out.clone().add(_s.set(0, -0.1, 0)), 0.12, 0.12, '#33261e');
    asse(ins, out.clone().addScaledVector(d.N, -0.08).add(_s.set(0, -0.15, 0)), inn.clone().addScaledVector(d.N, -0.4).add(_s.set(0, -1.6, 0)), 0.1, 0.1, '#33261e');
    asse(ins, out.clone().add(_s.set(0, -0.12, 0)), out.clone().add(_s.set(0, 1.02, 0)), 0.09, 0.09, '#3a2a21');
    if ((i / ogni) % 2 === 1) tonde.push({ p: out.clone().addScaledVector(d.N, 0.16).add(_s.set(0, 0.98, 0)), s: 0.75, osc: 0.05, fase: rnd() * 6.28, ps: 0, pa: 0, pf: 0, rosso: rnd() < 0.3 ? 1 : 0, luce: 1.0 });
  }
  ins.aggiungi(tubo(new THREE.CatmullRomCurve3(rail), rail.length * 2, 4, () => 0.025), { colore: '#2e2620', tipo: 2 });
  for (let i = 0; i <= passi; i += ogni) asse(ins, fuori[i].clone().addScaledVector(dati[i].N, 0.16).add(_s.set(0, 0.98, 0)), fuori[i].clone().add(_s.set(0, 0.98, 0)), 0.05, 0.05, '#33261e');
}
// Le cascate: escono dal labbro della roccia, si staccano dalla parete, si allargano cadendo e si sfanno in polvere
// d'acqua. Ogni vertice tiene il centro della cascata a quella quota; la larghezza (aLato) si apre verso la camera nel
// vertex shader, così da ogni camera si vede la cascata intera e non un filo di taglio.
function geometriaCascate(lista) {
  const pos = [], uv = [], dati = [], lato = [], idx = [];
  for (const c of lista) {
    const b = pos.length / 3, NR = 32;
    const H = c.T.y - c.ybasso;
    for (let j = 0; j <= NR; j++) {
      const v = j / NR;
      const y = c.T.y - H * v, cade = c.T.y - y;
      const o = 0.3 + c.fuori * (1 - Math.pow(1 - Math.min(1, cade / 7), 2)) + v * 2.5;
      const w = c.largo * (0.5 + 0.8 * v);
      const cx = c.T.x + c.N.x * o, cz = c.T.z + c.N.z * o;
      for (const k of [-0.5, 0.5]) {
        pos.push(cx, y, cz);
        lato.push(w * k);
        uv.push(k + 0.5, v);
        dati.push(H, c.seme);
      }
      if (j < NR) { const a = b + j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 2));
  g.setAttribute('aLato', new THREE.Float32BufferAttribute(lato, 1));
  g.setIndex(idx);
  return g;
}
// Il fiume sul fondo: una striscia che segue la gola da muro a muro (l'acqua al centro, le rive bagnate ai lati).
function geometriaFiume() {
  const NZ = 72, NX = 8, pos = [], uv = [], riva = [], idx = [];
  for (let k = 0; k <= NZ; k++) {
    const z = -40 - Math.pow(k / NZ, 1.5) * 452;
    const hb = hwGola(z) + 4, cx = cxGola(z), y = yFiume(z);
    for (let i = 0; i <= NX; i++) {
      const a = (i / NX) * 2 - 1;
      pos.push(cx + a * hb, y, z);
      uv.push(i / NX, -z);
      riva.push(rwFiume(z) / hb);
    }
  }
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
    const a = k * (NX + 1) + i, b = a + NX + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRiva', new THREE.Float32BufferAttribute(riva, 1));
  g.setIndex(idx);
  return g;
}

// Le lanterne ferme (tonde appese e quadre da terra): accese da dentro, ondeggiano appese (e col ponte, se ci stanno).
const GLSL_FERME = /* glsl */`
  attribute vec4 aP;   // attacco (le tonde) o base (le quadre), grandezza
  attribute vec4 aS;   // quanto ondeggia, fase, s sul ponte, ampiezza del ponte
  attribute vec4 aC;   // rossa, fase del ponte, luce, seme
  vec3 ondeggia(inout vec3 p) {
    float a1 = aS.x * sin(uTempo * W(97.0 + floor(aC.w * 40.0)) + aS.y);
    float a2 = aS.x * 0.7 * sin(uTempo * W(71.0 + floor(aC.w * 30.0)) + aS.y * 1.7);
    p = vec3(p.x, p.y * cos(a1) - p.z * sin(a1), p.y * sin(a1) + p.z * cos(a1));
    p = vec3(p.x * cos(a2) - p.y * sin(a2), p.x * sin(a2) + p.y * cos(a2), p.z);
    vec3 c = aP.xyz;
    float b = sin(3.14159 * aS.z);
    c.z += aS.w * b * sin(uTempo * W(170.0) + aC.y);
    c.y += aS.w * 0.3 * b * sin(uTempo * W(230.0) + aC.y * 1.3);
    return c;
  }
  float luceFerma() { return aC.z * (0.9 + 0.1 * sin(uTempo * W(900.0 + floor(aC.w * 500.0)) + aC.w * 60.0)); }`;

function materialeFerme(R, tempo, quadra) {
  return R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo },
    vertexShader: /* glsl */`
      attribute vec2 aProf;
      attribute float aParte;
      uniform float uTempo;
      varying vec3 vN, vMondo;
      varying vec2 vProf;
      varying float vParte, vRosso, vLuce;
      ${GLSL_TEMPO}
      ${GLSL_FERME}
      void main() {
        vec3 p = position * aP.w, nn = normal;
        vec3 c = ondeggia(p);
        vec3 q = nn;
        ondeggia(q);
        vN = q; vProf = aProf; vParte = aParte; vRosso = aC.x; vLuce = luceFerma();
        vec4 w = modelMatrix * vec4(c + p, 1.0);
        vMondo = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vMondo;
      varying vec2 vProf;
      varying float vParte, vRosso, vLuce;
      ${GLSL_GOLA}
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vMondo);
        float nv = abs(dot(n, v));
        vec3 c;
        if (vParte > 0.5) {
          c = ${col3('#2a1b14')} * (0.5 + 0.9 * vLuce);
        } else {
          float y = vProf.y;
          ${quadra ? `
          float fu = fract(vProf.x * 4.0);
          float telaio = max(1.0 - smoothstep(0.02, 0.045, abs(fu - 0.5)), 1.0 - smoothstep(0.012, 0.03, min(abs(y - 0.36), abs(y - 0.7))));
          c = mix(${col3('#fff2cc')}, ${col3('#ffc070')}, smoothstep(0.0, 1.0, y));
          c *= 1.0 - telaio * 0.6;
          c *= 1.0 - (1.0 - smoothstep(0.0, 0.16, min(fu, 1.0 - fu))) * 0.35;` : `
          float costa = 1.0 - smoothstep(0.03, 0.08, abs(fract(y * 9.0) - 0.5));
          float m = smoothstep(0.0, 1.0, abs(y - 0.45) * 2.1);
          c = mix(mix(${col3('#ffe6a6')}, ${col3('#ff9c3c')}, m), mix(${col3('#ffb294')}, ${col3('#d8392a')}, m), vRosso);
          c = mix(c, c * vec3(1.0, 0.62, 0.42), pow(1.0 - nv, 2.0) * 0.5);
          c *= 1.0 - costa * 0.3;`}
          c *= 1.2 * vLuce;
        }
        float dist = length(cameraPosition - vMondo);
        c = mix(c, foschiaGola(-v), foschiaDa(dist) * 0.45);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, fog: false,
  }));
}

// L'alone di una lanterna, sempre rivolto alla camera; lontano non scende sotto qualche pixel e tiene un nucleo acceso.
const GLSL_ALONE_FS = /* glsl */`
  varying vec2 vUv;
  varying float vLuce, vNucleo;
  varying float vGlow;
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    // a zero sul bordo del quadrato (niente riquadri chiari attorno alle lanterne)
    float glow = (exp(-r * r * 5.0) * 0.26 + exp(-r * 8.0) * 0.2) * (1.0 - smoothstep(0.6, 1.0, r)) * vGlow;
    float core = vNucleo > 0.0 ? 1.0 - smoothstep(vNucleo * 0.5, vNucleo, r) : 0.0;
    vec3 c = ${col3('#ff9238')} * glow + ${col3('#ffdc98')} * core * 1.2;
    gl_FragColor = vec4(c * vLuce, 1.0);
    #include <colorspace_fragment>
  }`;

function costruisciLanterne(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-lanterne';
  gruppo.userData.bordo = LA.bordo;
  const agg = [];
  const tempo = { value: 0 };
  agg.push((dt, t) => { tempo.value = t % PERIODO; });
  const rnd = casuale(7311);
  const tRumore = texturaRumore();
  const CHIARO = dirDa(LA.chiaro[0], LA.chiaro[1]);

  // Luci per i lottatori: la luna dietro (taglio freddo sui fianchi), il caldo delle lanterne davanti, il cielo blu e il
  // rimbalzo caldo delle tavole.
  const lunaL = new THREE.DirectionalLight('#a9b8ff', 1.6);
  lunaL.position.set(-4, 8, -12);
  const caldaL = new THREE.DirectionalLight('#ffb070', 1.3);
  caldaL.position.set(3, 3, 10);
  const emisfero = new THREE.HemisphereLight('#5a68b0', '#8a5434', 1.0);
  gruppo.add(lunaL, caldaL, emisfero);
  const nebbia = new THREE.Fog('#1f2858', 90, 600);

  const tonde = [], quadre = [];
  const ins = new Insieme();

  // ---- Le pareti della gola (con il posto delle nicchie: z e quota della soglia, accanto alle passerelle) ----
  const NICCHIE = [[[-13, 2.8], [-24, 6.3], [-43, 15.0]], [[-12, 2.2], [-45, 11.7], [-62, 16.0]]];
  const pareti = [geometriaParete(-1, 11, NICCHIE[0]), geometriaParete(1, 23, NICCHIE[1])];
  for (const pa of pareti) ins.aggiungi(pa.geo, { tipo: 0 });
  const [sx, dx] = pareti;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- La terrazza: la trave di bordo, la balaustra sul vuoto, i pali con le lanterne appese ai lati, i massi ai piedi
  //      delle pareti ----
  const zB = -6.05;
  asse(ins, V(-LA.spalla - 0.4, -0.14, LA.bordo + 0.02), V(LA.spalla + 0.4, -0.14, LA.bordo + 0.02), 0.18, 0.3, '#2c1f19', 1, null, 28);
  asse(ins, V(-LA.spalla, 1.04, zB), V(LA.spalla, 1.04, zB), 0.13, 0.09, '#4a3326', 1, null, 28);
  asse(ins, V(-LA.spalla, 0.13, zB), V(LA.spalla, 0.13, zB), 0.1, 0.07, '#3c2a20', 1, null, 28);
  for (let i = 0; i <= 14; i++) {
    const x = -LA.spalla + i * 2.5;
    asse(ins, V(x, -0.2, zB), V(x, 1.12, zB), 0.15, 0.15, '#3e2b21');
    const cap = new THREE.ConeGeometry(0.13, 0.12, 4); cap.rotateY(PI / 4); cap.translate(x, 1.18, zB);
    ins.aggiungi(piatta(cap), { colore: '#2c1f19', tipo: 1 });
    if (i < 14) for (let k = 1; k <= 5; k++) {
      const b = new THREE.CylinderGeometry(0.026, 0.034, 0.86, 4); b.rotateY(PI / 4);
      b.translate(x + (k * 2.5) / 6, 0.585, zB);
      ins.aggiungi(piatta(b), { colore: '#3a281f', tipo: 1 });
    }
  }
  for (const x of [-15.4, -9.9, -4.9, 4.9, 9.9, 15.4]) quadre.push({ p: V(x, 0, -5.5), s: 1 });
  for (const s of [-1, 1]) for (const z of [-2.2, 3.4]) quadre.push({ p: V(s * 18.6, 0, z), s: 1.1 });
  for (const s of [-1, 1]) for (const [x, z] of [[13.7, -5.45], [16.6, 2.6]]) {
    const X = s * x;
    asse(ins, V(X, -0.2, z), V(X, 2.36, z), 0.16, 0.16, '#3a2a21');
    asse(ins, V(X + s * 0.05, 2.22, z), V(X - s * 0.62, 2.22, z), 0.1, 0.1, '#33261e');
    asse(ins, V(X, 1.86, z), V(X - s * 0.4, 2.2, z), 0.07, 0.07, '#33261e');
    const pietra = geometriaMasso(500 + x * 10 + s, 1, 0.5); pietra.scale(0.42, 0.42, 0.42); pietra.translate(X, 0.02, z);
    ins.aggiungi(pietra, { colore: '#5c5a66', tipo: 0 });
    tonde.push({ p: V(X - s * 0.52, 2.17, z), s: 1.05, osc: 0.05, fase: rnd() * 6.28, ps: 0, pa: 0, pf: 0, rosso: 0, luce: 1.15, vicina: 1 });
  }
  for (const s of [-1, 1]) {
    for (const [x, z, k, sy] of [[18.2, -6.7, 1.5, 0.7], [20.6, -5.7, 1.1, 0.6], [24.6, -5.3, 1.7, 0.55], [29.6, -5.1, 1.3, 0.6], [34.2, -5.5, 2.0, 0.6]]) {
      const g = geometriaMasso(700 + x * 3 + s, 2, sy); g.scale(k, k, k * 0.8); g.rotateY(rnd() * PI); g.translate(s * x, -0.15, z);
      ins.aggiungi(g, { colore: '#5a5864', tipo: 0 });
    }
  }

  // ---- Ai lati della terrazza (|x| > 13, lontano dal piano di lotta): un rotolo di corda che va al palo della lanterna,
  //      lanterne di carta posate in attesa di essere appese e una caduta su un fianco ----
  rotoloCorda(ins, rnd, -14.5, -3.1, 0.38, 5, V(-13.85, 0, -5.2), '#7a6448');
  rotoloCorda(ins, rnd, 15.3, -2.3, 0.3, 4, V(16.45, 0, 2.35), '#6e5a42');
  // x, z, inclinazione (0 in piedi, circa π/2 sdraiata), giro, rossa, grandezza
  const posate = [[-15.6, -3.9, PI / 2 - 0.06, 0.7, 1, 1], [-16.1, -4.75, 0, 0.3, 0, 1], [-15.45, -5.05, 0, 1.4, 0, 0.9],
    [14.55, -3.85, PI / 2 + 0.08, 2.5, 0, 1], [16.0, -4.6, 0, 0.8, 1, 1], [15.35, -4.95, 0, 2.0, 0, 0.88]];


  const ancora = (parete, z, y, fuori) => {
    const pt = parete.punto(z, y);
    const dm = parete.sporge(z, y - 0.3, y + 2.2);
    return pt.base.clone().addScaledVector(pt.N, -dm + fuori).setY(y);
  };
  // Le quote sono scelte per la luna: dalla camera di base e da quella di gioco solo il ponte lontano le passa davanti
  // (in basso); il ponte vicino e il filo lontano restano sotto, gli altri due fili sopra.
  ponteDiCorda(ins, rnd, ancora(sx, -34, 8, 1.4), ancora(dx, -36.5, 9, 1.4), 3.0, { largo: 1.3, fase: 0.7, amp: 0.22, passoLanterne: 3.4, primaLanterna: 0.12 }, tonde);
  ponteDiCorda(ins, rnd, ancora(sx, -97, 21, 1.4), ancora(dx, -101, 23, 1.4), 4.2, { largo: 1.2, fase: 2.1, amp: 0.3, passo: 0.42, corda: 0.05, passoLanterne: 4.2, scala: 1.25, primaLanterna: 0.08 }, tonde);
  filoDiLanterne(ins, rnd, ancora(sx, -21, 15.1, 0.2), ancora(dx, -23, 16.6, 0.2), 3.0, { corda: 0.03, fase: 1.3, amp: 0.25, n: 9, scala: 0.75 }, tonde);
  filoDiLanterne(ins, rnd, ancora(sx, -63, 29.5, 0.2), ancora(dx, -60, 27.5, 0.2), 4.4, { corda: 0.05, fase: 3.3, amp: 0.3, n: 11, scala: 0.95 }, tonde);
  filoDiLanterne(ins, rnd, ancora(sx, -142, 23, 0.2), ancora(dx, -147, 21, 0.2), 6.0, { corda: 0.08, fase: 4.6, amp: 0.4, n: 13, scala: 1.5 }, tonde);
  passerella(ins, rnd, sx, -7.4, -32.6, 0.0, 8.0, tonde);
  passerella(ins, rnd, dx, -38.5, -72, 9.0, 17.5, tonde);

  // ---- Pini aggrappati alle cenge e sull'orlo delle pareti ----
  // ---- Rampicanti e radici che pendono dalle cenge ----
  const verdi = ['#4a7048', '#58784a', '#3e6444', '#5e7c46'].map((h) => new THREE.Color(h));
  const rampicante = (parete, z, y, L, largo, seme) => {
    const rr = casuale(seme);
    const n = Math.max(4, Math.round(largo / 0.32));
    const tinta = verdi[Math.floor(rr() * verdi.length)];
    for (let i = 0; i < n; i++) {
      const e = i / (n - 1) - 0.5;
      const f = parete.appeso(z + e * largo + (rr() - 0.5) * 0.3, y + (rr() - 0.5) * 0.4, L * (0.35 + 0.65 * rr()) * (1 - 0.6 * Math.abs(e)), 0.1 + rr() * 0.08, 2.4, 0.2);
      if (f && f.pts.length > 2) ins.aggiungi(nastroFoglie(f.pts, f.N, 0.26 + 0.14 * rr(), rr, tinta), { tipo: 3 });
    }
  };
  const radici = (parete, z, y, n, seme, cerca = 0.5) => {
    const rr = casuale(seme);
    for (let i = 0; i < n; i++) {
      const f = parete.appeso(z + (rr() - 0.5) * 1.4, y, 1.6 + rr() * 3.2, 0.08, cerca, 0.3);
      if (!f || f.pts.length < 3) continue;
      const S = new THREE.Vector3(-f.N.z, 0, f.N.x), fase = rr() * 6, m = f.pts.length;
      const pts = f.pts.map((q, j) => q.clone().addScaledVector(S, (0.22 * Math.sin(j * 0.8 + fase) + 0.1 * Math.sin(j * 2.1 + fase * 2)) * (j / m)));
      const r0 = 0.07 + rr() * 0.05;
      ins.aggiungi(tubo(new THREE.CatmullRomCurve3(pts), Math.min(12, m), 4, (t) => r0 * (1 - 0.8 * t) + 0.01), { colore: rr() < 0.5 ? '#3c3028' : '#4a3a30', tipo: 5 });
    }
  };
  for (const [z, y, L, w] of [[-10.5, 8, 4.5, 2.2], [-17.5, 12.5, 6, 3], [-29, 16, 5, 2.4], [-37, 11.5, 5.5, 2.8], [-46.5, 19, 6, 3], [-59, 12, 5, 2.4], [-68, 22, 6.5, 3]]) rampicante(sx, z, y, L, w, 300 - z * 7);
  for (const [z, y, L, w] of [[-11, 9, 4.5, 2.4], [-18, 14, 6, 3], [-25, 6, 4.5, 2.2], [-33, 17, 5.5, 3], [-52, 21, 6, 2.8], [-57, 7.5, 5, 2.4], [-75, 24, 6, 3]]) rampicante(dx, z, y, L, w, 500 - z * 5);
  for (const [z, y] of [[-33, 13], [-15, 6.5]]) radici(sx, z, y, 4, 70 - z, 2.4);
  for (const [z, y] of [[-21, 11], [-40, 18]]) radici(dx, z, y, 4, 90 - z, 2.4);

  const pinoSu = (parete, z, y, h, seme) => {
    const pt = parete.punto(z, y);
    pinoGola(ins, rnd, pt.p, pt.N, h, seme, 0, z > -70 ? 1 : 0);
    if (z > -70) radici(parete, z, y, 4, seme * 3 + 11);
  };
  const pinoInCima = (parete, z, h, seme) => {
    const c = parete.punto(z, 0).c;
    const pt = parete.punto(z, c.ytop - 0.4);
    pinoGola(ins, rnd, pt.p.clone().addScaledVector(pt.N, -1.6).setY(c.ytop + 0.5), pt.N, h, seme, 0.65, z > -70 ? 1 : 0);
  };
  for (const [z, y, h] of [[-24, 17, 4.4], [-41, 4, 4], [-55, 21, 5], [-78, 11, 4.8], [-120, 26, 5.8], [-150, 9, 5.6]]) pinoSu(sx, z, y, h, z * 0.37);
  for (const [z, y, h] of [[-28, 22, 4.6], [-47, 7, 3.8], [-66, 28, 5.2], [-90, 14, 5], [-130, 18, 6], [-170, 24, 6.4]]) pinoSu(dx, z, y, h, z * 0.53);
  for (const [z, h] of [[-46, 6], [-70, 7], [-95, 6.5], [-125, 8], [-160, 8.5], [-200, 9], [-240, 9.5]]) pinoInCima(sx, z, h, z * 0.21);
  for (const [z, h] of [[-40, 6.5], [-62, 6], [-88, 7.5], [-115, 7], [-150, 8.5], [-190, 9], [-230, 9], [-270, 10]]) pinoInCima(dx, z, h, z * 0.29);

  // Le lanterne ferme che illuminano tavole e rocce: quelle da terra, quelle sui pali e le due della passerella più vicine.
  const luci = [];
  for (const q of quadre) luci.push(new THREE.Vector4(q.p.x, 0.28 * q.s, q.p.z, 0.9));
  for (const t of tonde.filter((t) => t.vicina)) luci.push(new THREE.Vector4(t.p.x, t.p.y - 0.54 * t.s, t.p.z, 1.3));
  const altre = tonde.filter((t) => !t.vicina && !t.pa).sort((a, b) => a.p.distanceTo(V(0, 2, 0)) - b.p.distanceTo(V(0, 2, 0)));
  for (const t of altre) if (luci.length < LA.NL) luci.push(new THREE.Vector4(t.p.x, t.p.y - 0.54 * t.s, t.p.z, 1.0));
  while (luci.length < LA.NL) luci.push(new THREE.Vector4(0, -100, 0, 0));

  // ---- Le nicchie: la roccia spianata attorno (la fa la parete), l'arco di pietra in rilievo, la soglia e la lanterna; il
  //      vano scaldato dalla lanterna lo dipinge lo shader della roccia (uNic: la soglia e la direzione della parete) ----
  const nicchie = [];
  NICCHIE.forEach((lista, li) => {
    for (const [z, y] of lista) {
      const pt = pareti[li].punto(z, y);
      const N = pt.N, T = new THREE.Vector3(-N.z, 0, N.x), Su = new THREE.Vector3(0, 1, 0);
      const B = pt.p.clone();
      nicchie.push(new THREE.Vector4(B.x, B.y, B.z, Math.atan2(N.z, N.x)));
      const W = (x, yy, d) => B.clone().addScaledVector(T, x).addScaledVector(Su, yy).addScaledVector(N, d);
      const arco = [W(-0.53, -0.05, 0.03)];
      for (let k = 0; k <= 10; k++) { const a = PI - (k / 10) * PI; arco.push(W(Math.cos(a) * 0.53, 0.62 + Math.sin(a) * 0.53, 0.03)); }
      arco.push(W(0.53, -0.05, 0.03));
      ins.aggiungi(tubo(new THREE.CatmullRomCurve3(arco), 22, 4, () => 0.065), { colore: '#76707c', tipo: 0 });
      const sg = geometriaMasso(900 + z * 7 + li, 1, 0.5);
      sg.computeBoundingBox();
      sg.translate(0, -sg.boundingBox.max.y, 0);
      sg.scale(0.7, 0.2, 0.32);
      sg.applyMatrix4(new THREE.Matrix4().makeBasis(T, Su, N).setPosition(W(0, 0.01, 0.12)));
      ins.aggiungi(sg, { colore: '#6a6470', tipo: 0 });
      quadre.push({ p: W(0, 0.0, 0.16), s: 0.8 });
    }
  });

  {
    const m = new THREE.Mesh(ins.geometria(R), materialeGola(R, { tempo, luna: CHIARO, luci, nicchie }));
    m.name = 'gola';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Il pavimento: tavole lunghe di traverso, coi giunti sfalsati e i chiodi; umide di rugiada, specchiano la luna e
  //      le lanterne da terra; pozze di luce calda lungo il bordo, al centro più tranquillo ----
  {
    const geo = R(new THREE.PlaneGeometry(80, 36.3));
    geo.rotateX(-PI / 2);
    geo.translate(0, 0, LA.bordo + 18.15);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore }, uLuci: { value: luci } },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        uniform vec4 uLuci[${LA.NL}];
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_HASH}
        ${GLSL_DITHER}
        ${GLSL_GOLA}
        void main() {
          vec2 p = vMondo.xz;
          vec3 v = normalize(cameraPosition - vMondo);
          float dist = length(cameraPosition - vMondo);
          const float PW = 0.34;
          float fj = p.y / PW, j = floor(fj), fz = fract(fj);
          float rj = h12(vec2(j, 7.31));
          float L = 2.6 + rj * 2.6;
          float xo = p.x / L + rj * 5.7, k = floor(xo), fx = fract(xo);
          float rk = h12(vec2(j * 1.37 + 0.5, k + 3.17));
          float fwz = max(fwidth(fj), 1e-4), fwx = max(fwidth(xo), 1e-4);
          float liscia = 1.0 - smoothstep(0.08, 0.4, fwz);
          float fessura = (1.0 - smoothstep(0.03, 0.03 + fwz * 1.5, min(fz, 1.0 - fz))) * (1.0 - smoothstep(0.25, 0.6, fwz));
          float giunto = (1.0 - smoothstep(0.004, 0.004 + fwx * 1.5, min(fx, 1.0 - fx))) * (1.0 - smoothstep(0.06, 0.25, fwx));
          // il legno: ogni tavola il suo (brune di toni diversi, qualcuna grigia di sole e pioggia, qualcuna rossiccia, qualcuna
          // nuova e chiara, qualcuna scura), venatura lungo le tavole
          float ven = texture2D(tRumore, vec2(p.x * 0.045 + rk * 3.0, (j + fz * 0.5) * 0.093)).r;
          float ven2 = texture2D(tRumore, vec2(p.x * 0.16 + rk * 7.0, (j + fz) * 0.37) + 0.5).g;
          float fam = h12(vec2(k * 2.71 + 1.3, j * 0.913 + 5.1));
          vec3 alb = mix(${col3('#46362c')}, ${col3('#6c5242')}, clamp(rk * 0.8 + (ven - 0.5) * 0.6, 0.0, 1.0));
          vec3 fc = fam < 0.17 ? ${col3('#686460')} : fam < 0.31 ? ${col3('#6e4a3e')} : fam < 0.43 ? ${col3('#86705a')} : fam < 0.56 ? alb * 0.6 : alb;
          alb = mix(alb, fc * (0.88 + 0.24 * rk), 0.5);
          alb *= 1.0 + (smoothstep(0.35, 0.75, ven2) * 0.26 - 0.13) * liscia;
          // l'usura: dove si cammina il legno è più chiaro e liscio, a chiazze (di più al centro); graffi lungo le tavole;
          // gli spigoli delle tavole scuri di sporco
          vec2 U = texture2D(tRumore, p * vec2(0.05, 0.08) + 0.31).rg;
          float centro = 1.0 - smoothstep(5.0, 13.0, abs(p.x));
          float usura = smoothstep(0.45, 0.78, U.x * 0.7 + U.y * 0.3 + centro * 0.12) * (0.4 + 0.6 * centro);
          alb = mix(alb, alb * vec3(1.3, 1.26, 1.2) + ${col3('#0c0b0a')}, usura * 0.5);
          float graffi = smoothstep(0.62, 0.8, ven2) * smoothstep(0.55, 0.8, U.y) * liscia;
          alb *= (1.0 + graffi * 0.3) * mix(0.8, 1.0, smoothstep(0.0, 0.14, min(fz, 1.0 - fz)));
          // i chiodi: in file sulle travi sotto (una ogni 90 cm), due per tavola, con l'alone di ruggine; due ai capi di ogni
          // tavola
          float vicC = 1.0 - smoothstep(7.0, 18.0, dist);
          vec2 dn = vec2((fract(p.x / 0.9) - 0.5) * 0.9, (abs(fz - 0.5) - 0.25) * PW);
          vec2 ch = vec2(min(fx, 1.0 - fx) * L, abs(fz - 0.5) * PW);
          float chiodo = (1.0 - smoothstep(0.01, 0.019, min(length(dn), length(ch - vec2(0.07, 0.09))))) * liscia * vicC;
          float ruggine = (1.0 - smoothstep(0.012, 0.055, length(dn * vec2(0.75, 1.0)))) * (1.0 - smoothstep(12.0, 26.0, dist));
          alb = mix(alb, alb * vec3(0.66, 0.46, 0.34), ruggine * 0.6);
          // tavole un poco imbarcate e storte
          vec3 n = normalize(vec3((rk - 0.5) * 0.05, 1.0, (rj - 0.5) * 0.05 + (fz - 0.5) * 0.14 * liscia));
          vec3 r = reflect(-v, n);
          float caldo = 0.0, lucc = 0.0;
          for (int i = 0; i < ${LA.NT}; i++) {
            vec3 dl = uLuci[i].xyz - vMondo;
            float d2 = dot(dl, dl);
            caldo += uLuci[i].w * (0.95 / (1.0 + d2 * 0.18) + 0.9 / (1.0 + d2 * 2.2));
            float sp = max(dot(r, dl) * inversesqrt(d2), 0.0);
            sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp;
            lucc += uLuci[i].w * sp / (1.0 + d2 * 0.015);
          }
          // verso il vuoto un poco del bagliore delle lanterne che salgono dal fondo
          caldo += 0.22 * smoothstep(-1.5, -6.3, p.y);
          // il cielo e la luna da sopra (freddo), le lanterne (caldo): davanti le tavole restano al chiaro di luna
          vec3 c = alb * (${col3('#34417c')} * 1.25 + ${col3('#ffa458')} * caldo * 1.25);
          float umido = (0.3 + 0.7 * smoothstep(0.35, 0.7, texture2D(tRumore, p * 0.03 + 0.17).b)) * (0.45 + 0.55 * rk);
          float fres = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          c += ${col3('#ffb066')} * lucc * umido * 0.55 * (0.3 + fres);
          vec2 ry = yawEl(r);
          float lobo = exp(-pow((ry.x - LUNA.x) / 4.5, 2.0) - pow((ry.y - LUNA.y) / 4.0, 2.0));
          c += ${col3('#c8d0ff')} * lobo * umido * fres * 1.0;
          c += foschiaGola(r) * fres * umido * 0.3;
          c = mix(c, ${col3('#0c0708')}, fessura * 0.85);
          c = mix(c, ${col3('#120b0a')}, giunto * 0.7);
          c = mix(c, ${col3('#141012')}, chiodo * 0.7);
          c += ${col3('#c8d0ff')} * chiodo * fres * 0.4;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'terrazza';
    gruppo.add(m);
  }

  // ---- Il cielo: notte blu, la luna sopra la fine della gola col suo alone, stelle che tremano, banchi di nuvole sottili
  //      che passano (davanti alla luna si accendono d'argento), due file di monti lontanissimi oltre la gola ----
  {
    const geo = R(new THREE.SphereGeometry(400, 48, 24));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore } },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec3 vDir;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_HASH}
        ${GLSL_DITHER}
        ${GLSL_GOLA}
        void main() {
          vec3 d = normalize(vDir);
          vec2 ye = yawEl(d);
          vec3 c = foschiaGola(d);
          vec2 dm = vec2((ye.x - LUNA.x) * cos(radians(ye.y)), ye.y - LUNA.y);
          float r = length(dm);
          c += ${col3('#c4ccff')} * (exp(-r / 2.2) * 0.4 + exp(-r / 8.0) * 0.12);
          // stelle
          vec2 g = ye * 0.85;
          vec2 cel = floor(g);
          float hs = h12(cel);
          vec2 off = vec2(h12(cel + 7.13), h12(cel + 3.71)) - 0.5;
          float st = step(0.9, hs) * (1.0 - smoothstep(0.035, 0.09 + 0.05 * fract(hs * 13.0), length(fract(g) - 0.5 - off * 0.6)));
          st *= (0.5 + 0.5 * sin(uTempo * W(500.0 + floor(hs * 700.0)) + hs * 91.0)) * smoothstep(4.0, 16.0, ye.y) * (1.0 - exp(-r / 7.0));
          // nuvole
          float u = ye.x / 360.0;
          vec2 pc = vec2(u * 16.0 + uTempo * S(16.0), ye.y * 0.075 + 0.3);
          float w = fbmT2(vec2(u * 8.0 + uTempo * S(8.0), ye.y * 0.04 + 1.7));
          float n1 = fbmT(pc + vec2(w * 1.2, 0.0));
          float n2 = fbmT2(vec2(u * 32.0 + uTempo * S(32.0), ye.y * 0.2 + 1.1));
          float fascia = smoothstep(4.0, 10.0, ye.y) * (1.0 - smoothstep(48.0, 72.0, ye.y));
          float den = smoothstep(0.5, 0.74, n1 * 0.75 + n2 * 0.38 - 0.06 + 0.08 * smoothstep(18.0, 40.0, ye.y)) * fascia;
          // davanti alla luna il cielo resta sgombro: le nuvole le passano accanto e si accendono d'argento
          den *= smoothstep(${(LA.raggioLuna + 0.4).toFixed(2)}, ${(LA.raggioLuna + 5.0).toFixed(2)}, r);
          float vicina = exp(-r / 16.0);
          vec3 nc = mix(${col3('#1f2858')}, ${col3('#4c5692')}, vicina);
          float orlo = smoothstep(0.0, 0.3, den) * (1.0 - smoothstep(0.3, 0.85, den));
          nc += ${col3('#cdd5ff')} * orlo * vicina * 0.8;
          // la luna
          float disco = 1.0 - smoothstep(${(LA.raggioLuna - 0.05).toFixed(2)}, ${(LA.raggioLuna + 0.05).toFixed(2)}, r);
          if (disco > 0.0) {
            vec2 q = dm / ${LA.raggioLuna.toFixed(2)};
            float m1 = texture2D(tRumore, q * 0.16 + vec2(0.31, 0.47)).r;
            float m2 = texture2D(tRumore, q * 0.42 + vec2(0.13, 0.71)).g;
            float mari = smoothstep(0.5, 0.68, m1 * 0.72 + m2 * 0.4);
            vec3 lc = mix(${col3('#fdf7e4')}, ${col3('#d2cbbb')}, mari * 0.85);
            lc *= 0.86 + 0.14 * sqrt(max(0.0, 1.0 - dot(q, q)));
            c = mix(c, lc, disco);
          }
          c += vec3(1.0, 0.96, 0.88) * st * (1.0 - den);
          c = mix(c, nc, den * 0.9);
          // i monti lontanissimi oltre la gola, col filo d'argento della luna
          float yr = ye.x;
          float cr1 = 1.3 + 2.4 * fbmT(vec2(yr * (16.0 / 360.0), 0.37)) + 0.7 * fbmT2(vec2(yr * (64.0 / 360.0), 0.71));
          float cr2 = 0.3 + 1.5 * fbmT(vec2(yr * (24.0 / 360.0) + 3.1, 0.83)) + 0.45 * fbmT2(vec2(yr * (96.0 / 360.0), 0.27));
          float vl = exp(-abs(yr - LUNA.x) / 22.0);
          vec3 mc1 = mix(${col3('#28346e')}, ${col3('#3e4a88')}, vl);
          mc1 += ${col3('#9aa8ff')} * smoothstep(cr1 - 0.35, cr1, ye.y) * vl * 0.4;
          c = mix(c, mc1, 1.0 - smoothstep(cr1 - 0.03, cr1 + 0.03, ye.y));
          vec3 mc2 = mix(${col3('#1e2759')}, ${col3('#2c3670')}, vl);
          mc2 += ${col3('#8a98f0')} * smoothstep(cr2 - 0.25, cr2, ye.y) * vl * 0.3;
          c = mix(c, mc2, 1.0 - smoothstep(cr2 - 0.03, cr2 + 0.03, ye.y));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cielo';
    m.renderOrder = 1000;
    m.frustumCulled = false;
    m.onBeforeRender = (_r, _sc, cam) => {
      m.position.copy(cam.position);
      if (m.parent) m.parent.worldToLocal(m.position);
      m.updateMatrixWorld();
    };
    gruppo.add(m);
  }

  // ---- Il fiume sul fondo: scorre verso di noi, specchia la luna (la scia sotto la luna) e le lanterne; qualche lanterna
  //      posata sull'acqua scende con la corrente ----
  {
    const geo = R(geometriaFiume());
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore } },
      vertexShader: /* glsl */`
        attribute float aRiva;
        varying vec3 vMondo; varying vec2 vUv; varying float vRiva;
        void main() { vUv = uv; vRiva = aRiva; vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec3 vMondo; varying vec2 vUv; varying float vRiva;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_HASH}
        ${GLSL_GOLA}
        void main() {
          vec3 v = normalize(cameraPosition - vMondo);
          float dist = length(cameraPosition - vMondo);
          float a = abs(vUv.x * 2.0 - 1.0);
          float s = vUv.y;
          float n1 = texture2D(tRumore, vec2(vUv.x * 2.0, s * 0.06 - uTempo * S(120.0))).r;
          float n2 = texture2D(tRumore, vec2(vUv.x * 5.0 + 0.3, s * 0.16 - uTempo * S(300.0)) + 0.5).g;
          float bordo = texture2D(tRumore, vec2(s * 0.01, 0.37)).b;
          float acqua = 1.0 - smoothstep(vRiva * (0.75 + 0.4 * bordo), vRiva * (1.05 + 0.4 * bordo), a);
          vec3 n = normalize(vec3((n1 - 0.5) * 0.22, 1.0, (n2 - 0.5) * 0.6));
          vec3 rr = reflect(-v, n);
          vec2 ry = yawEl(rr);
          float fres = 0.1 + 0.9 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 c = mix(${col3('#0a1130')}, foschiaGola(rr), fres * 0.85);
          float lobo = exp(-pow((ry.x - LUNA.x) / 1.6, 2.0) - pow((ry.y - LUNA.y) / 2.6, 2.0));
          c += ${col3('#fff2d8')} * lobo * (0.6 + 1.6 * smoothstep(0.5, 0.8, n2)) * 1.4;
          // riflessi delle lanterne che salgono: punti caldi che tremano e scorrono
          vec2 ce = vec2(vUv.x * 26.0, s * 0.22 - uTempo * S(264.0));
          vec2 ci = floor(ce);
          float hc = h12(ci);
          float sp = step(0.86, hc) * (1.0 - smoothstep(0.08, 0.3, length((fract(ce) - 0.5) * vec2(1.0, 0.35))));
          c += ${col3('#ffa24c')} * sp * (0.5 + 0.5 * sin(uTempo * W(900.0 + floor(hc * 300.0)) + hc * 50.0)) * 0.9;
          c += ${col3('#ff9a48')} * 0.07 * fres;
          // lanterne sull'acqua che scendono con la corrente
          vec2 ql = vec2(vUv.x * 7.0, s * 0.05 + uTempo * S(72.0));
          vec2 li = floor(ql);
          float hl = h12(li + 3.3);
          vec2 fl = fract(ql) - vec2(0.3 + 0.4 * h12(li + 9.1), 0.5);
          float lan = step(0.55, hl) * (1.0 - smoothstep(0.05, 0.16, length(fl * vec2(1.0, 2.6))));
          float sciaL = step(0.55, hl) * (1.0 - smoothstep(0.02, 0.1, abs(fl.x))) * smoothstep(0.0, -0.4, fl.y) * (1.0 - smoothstep(-0.4, -0.5, fl.y)) * 0.5;
          c += ${col3('#ffc070')} * (lan * 2.0 + sciaL) * smoothstep(0.85, 0.3, a / max(vRiva, 0.01));
          c = mix(${col3('#11131f')} * (0.8 + 0.4 * n1), c, acqua);
          c = mix(c, foschiaGola(-v), foschiaDa(dist) * 0.85);
          c = mix(c, ${col3('#3a4178')}, 0.25);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'fiume';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Le cascate ----
  {
    const lista = [];
    for (const [parete, z, yT, largo, seme] of [[sx, -52, 27, 2.6, 0.3], [dx, -84, 33, 3.4, 0.7]]) {
      const pt = parete.punto(z, yT);
      const dT = _v.subVectors(pt.base, pt.p).dot(pt.N);
      const dmin = parete.sporge(z, yFiume(z), yT - 0.5);
      lista.push({ T: pt.p.clone().addScaledVector(pt.N, 0.05), N: pt.N, Tw: V(pt.N.z, 0, -pt.N.x), fuori: Math.max(0, dT - dmin) + 1.2, ybasso: yFiume(z) + 0.5, largo, seme });
    }
    const geo = R(geometriaCascate(lista));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore } },
      vertexShader: /* glsl */`
        attribute vec2 aDati;
        attribute float aLato;
        varying vec2 vUv; varying vec2 vDati; varying vec3 vMondo;
        void main() {
          vUv = uv; vDati = aDati;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec2 vc = cameraPosition.xz - w.xz;
          w.xz += normalize(vec2(-vc.y, vc.x)) * aLato;
          vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUv; varying vec2 vDati; varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_GOLA}
        void main() {
          float x = vUv.x, y = vUv.y;
          float yy = y * vDati.x;
          // fili d'acqua che scendono veloci, più fitti al centro; i bordi si sfrangiano cadendo
          float st = texture2D(tRumore, vec2(x * 0.5 + vDati.y, yy * 0.025 - uTempo * S(240.0))).r;
          float st2 = texture2D(tRumore, vec2(x * 1.4 + vDati.y * 3.0, yy * 0.07 - uTempo * S(600.0)) + 0.5).g;
          float fili = smoothstep(0.38, 0.78, st * 0.55 + st2 * 0.55);
          float e = abs(x - 0.5) * 2.0;
          float bordo = 1.0 - smoothstep(0.3 + 0.25 * st2 - 0.15 * y, 1.0, e);
          // in alto acqua piena, poi si sfa in polvere d'acqua che si perde nella nebbia
          float piena = 1.0 - smoothstep(0.25, 0.75, y);
          float a = bordo * (0.12 + 0.62 * fili * (0.35 + 0.65 * piena)) * smoothstep(0.0, 0.03, y) * (1.0 - smoothstep(0.7, 1.0, y));
          vec3 c = mix(${col3('#5e6cb0')}, ${col3('#d6defc')}, fili * (0.5 + 0.5 * piena));
          c += ${col3('#ff9a50')} * 0.18 * y;
          vec3 v = normalize(cameraPosition - vMondo);
          c = mix(c, foschiaGola(-v), foschiaDa(length(cameraPosition - vMondo)) * 0.7);
          if (a < 0.01) discard;
          gl_FragColor = vec4(c, a * 0.8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cascate';
    m.renderOrder = 2;
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- La nebbia della gola: banchi che salgono dal fondo e scorrono piano ----
  {
    const strati = [];
    for (const [z, y, h, al, col] of [[-13, -11, 12, 0.4, '#4a4f8a'], [-30, -15, 17, 0.42, '#454c88'], [-60, -18, 20, 0.45, '#4a5290'], [-105, -19, 22, 0.45, '#4e5694'], [-180, -17, 22, 0.45, '#525a98'], [-290, -15, 20, 0.4, '#56609c'], [-385, -13, 28, 0.5, '#5a64a0']]) {
      const w = 2 * (hwGola(z) - 3.5);
      strati.push({ x: cxGola(z), y, z, w, h, colore: col, alfa: al, vel: 2, scala: 0.05 * 40 / w, seme: z * 0.13, basso: 0.3, cima: 0.62 });
    }
    for (const [z, y] of [[-50, -22], [-83, -20]]) strati.push({ x: cxGola(z) + (z < -60 ? 12 : -12), y, z, w: 16, h: 10, colore: '#8a90c8', alfa: 0.5, vel: 4, scala: 0.12, seme: z * 0.7, basso: 0.2, cima: 0.55 });
    gruppo.add(creaVeli(R, strati, tempo, 'nebbia-della-gola', 2));
  }

  // ---- Le lanterne ferme ----
  const mettiFerme = (geo0, lista, quadra, nome) => {
    const n = lista.length;
    const geo = R(new THREE.InstancedBufferGeometry().copy(geo0));
    geo0.dispose();
    geo.instanceCount = n;
    const P = new Float32Array(n * 4), S = new Float32Array(n * 4), C = new Float32Array(n * 4);
    lista.forEach((t, i) => {
      P.set([t.p.x, t.p.y, t.p.z, t.s], i * 4);
      S.set([t.osc ?? 0, t.fase ?? 0, t.ps ?? 0, t.pa ?? 0], i * 4);
      C.set([t.rosso ?? 0, t.pf ?? 0, t.luce ?? 1, rnd()], i * 4);
    });
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
    const m = new THREE.Mesh(geo, materialeFerme(R, tempo, quadra));
    m.name = nome; m.frustumCulled = false;
    gruppo.add(m);
    return { P, S, C };
  };
  {
    const base = geometriaLanternaTonda(false);
    const geo = R(new THREE.InstancedBufferGeometry().copy(base));
    base.dispose();
    geo.instanceCount = posate.length;
    const P = new Float32Array(posate.length * 4), Sa = new Float32Array(posate.length * 4), C = new Float32Array(posate.length * 4);
    posate.forEach(([x, z, inc, giro, rossa, sc], i) => {
      // in piedi: il fondo (y = -0.82) sulle tavole; sdraiata: la pancia (raggio 0.25) sulle tavole
      const y = inc < 0.5 ? 0.82 * sc : sc * (0.25 + 0.54 * Math.cos(inc)) - 0.01;
      P.set([x, y, z, sc], i * 4);
      Sa.set([inc, giro, 0, 0], i * 4);
      C.set([rossa, 0, 0, 0], i * 4);
    });
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(Sa, 4));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
    const m = new THREE.Mesh(geo, materialePosate(R, luci));
    m.name = 'lanterne-posate'; m.frustumCulled = false;
    gruppo.add(m);
  }
  const dT = mettiFerme(geometriaLanternaTonda(), tonde, false, 'lanterne-appese');
  const dQ = mettiFerme(geometriaLanternaQuadra(), quadre, true, 'lanterne-da-terra');
  {
    const n = tonde.length + quadre.length;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setIndex(quad.index); geo.setAttribute('position', quad.attributes.position);
    quad.dispose();
    geo.instanceCount = n;
    const cat = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(cat(dT.P, dQ.P), 4));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(cat(dT.S, dQ.S), 4));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(cat(dT.C, dQ.C), 4));
    const H = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) H.set(i < tonde.length ? [-0.54, 1.1] : [0.26, 0.95], i * 2);
    geo.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 2));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec2 aH;
        uniform float uTempo;
        varying vec2 vUv; varying float vLuce, vNucleo, vGlow;
        ${GLSL_TEMPO}
        ${GLSL_FERME}
        void main() {
          vUv = position.xy * 2.0;
          vec3 o = vec3(0.0, aH.x * aP.w, 0.0);
          vec3 c = ondeggia(o);
          vec4 mv = modelViewMatrix * vec4(c + o, 1.0);
          float px = -mv.z * 0.00101;
          float r = max(aH.y * aP.w, px * 4.5);
          vNucleo = 0.0;
          vLuce = luceFerma();
          vGlow = min(1.0, aH.y * aP.w / r * 1.5);
          mv.xy += position.xy * 2.0 * r;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: GLSL_ALONE_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'aloni-fermi'; m.frustumCulled = false; m.renderOrder = 7;
    gruppo.add(m);
  }

  // ---- Le lanterne che salgono: vicine (modellate), medie (sagome) e lontane (punti di luce) ----
  // Vicine e medie salgono dentro la gola e il vento le apre a ventaglio sopra le pareti; le lontane salgono dal fondo
  // della gola e (meno) dagli altopiani ai lati, così il cielo si riempie piano invece di fare una colonna sola.
  const volanti = [];
  const inGola = (z, margine) => cxGola(z) + (rnd() * 2 - 1) * (hwGola(z) - margine);
  const NV = 30, NM = 130, NG = 170, NF = 90;
  for (let i = 0; i < NV; i++) {
    const z = -9.5 - Math.pow(rnd(), 1.2) * 34, x = inGola(z, 3.5);
    volanti.push({ x, z, k: 5 + Math.floor(rnd() * 4), fase: rnd(), s: 0.8 + rnd() * 0.25, osc: 0.6 + rnd() * 0.8, H: 82, y0: -32, nucleo: 0, dx: (x - cxGola(z)) * 0.5 + (rnd() - 0.5) * 10, dz: -rnd() * 16 });
  }
  for (let i = 0; i < NM; i++) {
    const z = -44 - Math.pow(rnd(), 1.1) * 120, x = inGola(z, 2.5);
    volanti.push({ x, z, k: 4 + Math.floor(rnd() * 4), fase: rnd(), s: 0.8 + rnd() * 0.3, osc: 0.8 + rnd(), H: 105, y0: -30, nucleo: 1, dx: (x - cxGola(z)) * 1.3 + (rnd() - 0.5) * 30, dz: -rnd() * 35 });
  }
  for (let i = 0; i < NG + NF; i++) {
    const fuori = i >= NG, lato = rnd() < 0.5 ? -1 : 1;
    const z = fuori ? -120 - rnd() * 340 : -165 - Math.pow(rnd(), 0.9) * 300;
    const x = fuori ? cxGola(z) + lato * (hwGola(z) + 5 + rnd() * 80) : inGola(z, 2);
    volanti.push({
      x, z, k: 3 + Math.floor(rnd() * 4), fase: rnd(), s: 0.8 + rnd() * 0.35, osc: 1 + rnd() * 1.5, H: fuori ? 70 + rnd() * 25 : 130, y0: fuori ? 28 + rnd() * 10 : -26, nucleo: 1,
      dx: fuori ? lato * rnd() * 40 : (x - cxGola(z)) * 2 + (rnd() - 0.5) * 60, dz: -rnd() * 50,
    });
  }
  const attributi = (lista) => {
    const A = new Float32Array(lista.length * 4), B = new Float32Array(lista.length * 4), D = new Float32Array(lista.length * 2), Nn = new Float32Array(lista.length);
    lista.forEach((l, i) => { A.set([l.x, l.z, l.k, l.fase], i * 4); B.set([l.s, l.osc, l.H, l.y0], i * 4); D.set([l.dx, l.dz], i * 2); Nn[i] = l.nucleo; });
    return { A, B, D, Nn };
  };
  const metti = (geo, lista) => {
    const { A, B, D, Nn } = attributi(lista);
    geo.instanceCount = lista.length;
    geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
    geo.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 2));
    geo.setAttribute('aNucleo', new THREE.InstancedBufferAttribute(Nn, 1));
  };
  const vicine = volanti.slice(0, NV), medie = volanti.slice(NV, NV + NM);
  {
    const base = geometriaLanternaVolante();
    const geo = R(new THREE.InstancedBufferGeometry().copy(base));
    base.dispose();
    metti(geo, vicine);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec2 aProf;
        uniform float uTempo;
        varying vec3 vN, vMondo; varying vec2 vProf; varying float vLuce;
        ${GLSL_TEMPO}
        ${GLSL_SALITA}
        void main() {
          float q = qSalita();
          vec3 c = centroSalita(q);
          float vita = vitaSalita(q);
          vLuce = luceSalita(q) * smoothstep(0.0, 0.5, vita);
          float giro = uTempo * W(9.0 + floor(aA.w * 7.0)) + aA.w * 50.0;
          float inc = 0.07 * sin(uTempo * W(61.0 + floor(aA.w * 11.0)) + aA.w * 31.0);
          float cg = cos(giro), sg = sin(giro), ci = cos(inc), si = sin(inc);
          vec3 p = position * aB.x * (0.35 + 0.65 * vita), nn = normal;
          p = vec3(p.x * ci - p.y * si, p.x * si + p.y * ci, p.z);
          nn = vec3(nn.x * ci - nn.y * si, nn.x * si + nn.y * ci, nn.z);
          p = vec3(p.x * cg + p.z * sg, p.y, -p.x * sg + p.z * cg);
          nn = vec3(nn.x * cg + nn.z * sg, nn.y, -nn.x * sg + nn.z * cg);
          vN = nn; vProf = aProf;
          vec4 w = modelMatrix * vec4(c + p, 1.0);
          vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vN, vMondo; varying vec2 vProf; varying float vLuce;
        ${GLSL_GOLA}
        void main() {
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vMondo);
          float nv = abs(dot(n, v));
          float y = vProf.y;
          float costa = 1.0 - smoothstep(0.025, 0.06, abs(fract(vProf.x * 10.0 + 0.5) - 0.5));
          vec3 c = mix(${col3('#fff2c6')}, ${col3('#ffa944')}, smoothstep(0.02, 0.75, y));
          c = mix(c, ${col3('#ff6f26')}, pow(1.0 - nv, 2.0) * 0.55);
          c *= 1.0 - smoothstep(0.72, 1.0, y) * 0.5;
          c *= 1.0 - costa * 0.4;
          c *= 1.0 - (1.0 - smoothstep(0.0, 0.07, y)) * 0.55;
          if (!gl_FrontFacing) c = ${col3('#fff4d0')} * 1.1;
          c *= 1.25 * vLuce;
          float dist = length(cameraPosition - vMondo);
          c = mix(c, foschiaGola(-v), foschiaDa(dist) * 0.4);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'lanterne-vicine'; m.frustumCulled = false;
    gruppo.add(m);
  }
  const quadInst = () => {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setIndex(quad.index); geo.setAttribute('position', quad.attributes.position);
    quad.dispose();
    return geo;
  };
  {
    const geo = quadInst();
    metti(geo, medie);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUv; varying float vLuce; varying vec3 vMondo;
        ${GLSL_TEMPO}
        ${GLSL_SALITA}
        void main() {
          vUv = position.xy;
          float q = qSalita();
          vec3 c = centroSalita(q);
          float vita = vitaSalita(q);
          vLuce = luceSalita(q) * smoothstep(0.0, 0.5, vita);
          vec4 w = modelMatrix * vec4(c, 1.0);
          vMondo = w.xyz;
          vec4 mv = viewMatrix * w;
          mv.xy += position.xy * vec2(0.7, 0.95) * aB.x * (0.35 + 0.65 * vita);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying float vLuce; varying vec3 vMondo;
        ${GLSL_GOLA}
        void main() {
          vec2 q = vUv;
          float hw = 0.3 + 0.16 * smoothstep(-0.5, 0.3, q.y);
          if (q.y > 0.3) hw *= sqrt(max(0.0, 1.0 - pow((q.y - 0.3) / 0.2, 2.0)));
          if (abs(q.x) > hw) discard;
          float e = abs(q.x) / max(hw, 1e-3);
          vec3 c = mix(${col3('#fff0c0')}, ${col3('#ffa444')}, smoothstep(-0.5, 0.35, q.y));
          c = mix(c, ${col3('#ff7028')}, e * e * 0.6);
          c *= 1.0 - smoothstep(0.22, 0.5, q.y) * 0.45;
          vec3 v = normalize(cameraPosition - vMondo);
          c = mix(c * 1.2 * vLuce, foschiaGola(-v), foschiaDa(length(cameraPosition - vMondo)) * 0.4);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'lanterne-medie'; m.frustumCulled = false;
    gruppo.add(m);
  }
  {
    const geo = quadInst();
    metti(geo, volanti);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        attribute float aNucleo;
        uniform float uTempo;
        varying vec2 vUv; varying float vLuce, vNucleo, vGlow;
        ${GLSL_TEMPO}
        ${GLSL_SALITA}
        void main() {
          vUv = position.xy * 2.0;
          float q = qSalita();
          vec3 c = centroSalita(q) - vec3(0.0, 0.2 * aB.x, 0.0);
          float vita = vitaSalita(q);
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          float px = -mv.z * 0.00101;
          // l'alone poco più grande della lanterna; lontano non scende sotto qualche pixel ma si affievolisce
          float alone = aB.x * 1.35;
          float r = max(alone, px * 4.5);
          vGlow = min(1.0, alone / r * 1.6);
          vNucleo = aNucleo * max(aB.x * 0.3, px * 1.15) / r;
          vLuce = luceSalita(q) * vita * mix(1.0, 1.25, aNucleo) * (1.0 - 0.45 * smoothstep(120.0, 420.0, -mv.z));
          mv.xy += position.xy * 2.0 * r;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: GLSL_ALONE_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'aloni-delle-lanterne'; m.frustumCulled = false; m.renderOrder = 6;
    gruppo.add(m);
  }

  // ---- Lucciole e faville sopra il vuoto, dietro ai lottatori ----
  gruppo.add(creaFiocchi(R, {
    n: 110, seme: 77, tempo, nome: 'lucciole', min: [-26, -1.5, -19], taglia: [52, 9, 12.5], dim: [0.05, 0.12],
    vel: [0, 1, 0], oscilla: [0.9, 0.5, 0.7], colore: '#ffd27a', colore2: '#ffae50', opacita: 0.95, additivo: true, ordine: 6,
  }));

  const pronta = Promise.resolve(true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 8111, detriti: ['#3a2a20', '#6a4630', '#2e3456', '#ffb347', '#ff7a3a', '#8a92c8'], polvere: ['#8a90c0', '#3a3f66'] },
  };
}

registraArena({
  id: 'montagne',
  nome: 'Cengia delle Nebbie',
  descrizione: 'Una cengia di neve e roccia a strati sospesa sul vuoto al tramonto d\'alta quota: sotto scorre il mare di nuvole, le cime si accendono di rosa e d\'oro e il vento strappa la neve e le strisce di stoffa del vecchio palo.',
  coloreTema: '#8a86c4',
}, costruisciMontagne);
registraArena({
  id: 'lanterne',
  nome: 'Gola delle Lanterne',
  descrizione: 'Notte su una terrazza di tavole all\'imbocco di una gola di roccia a strati: dal fiume sul fondo salgono centinaia di lanterne di carta verso la luna, tra ponti di corda, passerelle e cascate nella nebbia.',
  coloreTema: '#ffb347',
}, costruisciLanterne);
