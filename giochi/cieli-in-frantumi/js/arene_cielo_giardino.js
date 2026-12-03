// Arene originali di «Cieli in frantumi»: «Il Cielo Spezzato» (cielo) e «Giardino dei Petali» (giardino).
// Fondali dipinti col codice (assets/arene_cielo_giardino/pittura.py) e cose vicine modellate e dipinte nello shader,
// con le stesse convenzioni di arene_voidrise2.js (archi col centro in (0, ZC), cielo u = yaw, v = elevazione).
//
// Tempo: tutte le animazioni negli shader usano uTempo = t mod PERIODO (1200 s) con frequenze che fanno giri interi
// nel periodo (W(k) = 2πk/PERIODO) e scorrimenti che fanno un numero intero di ripetizioni della texture: dopo ore di
// gioco niente perde precisione e al giro del periodo niente salta.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { GLSL_RUMORE, clamp } = KIT;
const { caricatore, uDaTheta, raffica, texturaRumore, GLSL_FBM_T, GLSL_DITHER, creaArco, ZC, TH_MAX } = KIT_DIPINTI;
const CARTELLA = new URL('../assets/arene_cielo_giardino/', import.meta.url).href;
const PI = Math.PI, GR = PI / 180;
const PERIODO = 1200;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();

// Pezzi di GLSL comuni: tempo periodico, hash.
const GLSL_TEMPO = /* glsl */`
  #define TAU 6.2831853
  #define W(k) (6.2831853 * (k) / 1200.0)
  #define S(k) ((k) / 1200.0)
  float h11(float n) { return fract(sin(n * 127.1 + 0.3) * 43758.5453); }
  vec2 h21(float n) { return fract(sin(vec2(n * 127.1 + 0.3, n * 311.7 + 1.7)) * 43758.5453); }`;

// direzione (gradi) → vettore: yaw 0 = verso -z, + a destra; el + in su
function dirDa(yaw, el) {
  return new THREE.Vector3(Math.sin(yaw * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(yaw * GR) * Math.cos(el * GR));
}
const vec3GLSL = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
const col3 = (h) => { _c.set(h); return `vec3(${_c.r.toFixed(4)}, ${_c.g.toFixed(4)}, ${_c.b.toFixed(4)})`; };

// =============================================================================================
// Insieme di forme modellate in una sola geometria (una draw call): posizione, normale, colore per vertice, tipo di
// superficie e movimento (dondolio delle isole, rotazione attorno a un perno verticale, ondeggiare di radici ed erba).
// =============================================================================================
class Insieme {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.mov = []; this.ruo = []; this.tipo = []; this.idx = [];
  }
  // geo: BufferGeometry (indicizzata o no). o: { colore | coloreDi(p, n) → THREE.Color, tipo, m (Matrix4),
  //   mov [ampiezza, giri nel periodo, fase, ondeggio], ondeggiaDi(p) → ondeggio per vertice, ruota [x, y, z, giri] }
  aggiungi(geo, o = {}) {
    const g = geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.m) g.applyMatrix4(o.m);
    const p = g.attributes.position, nn = g.attributes.normal;
    const base = this.pos.length / 3;
    const fisso = o.colore !== undefined ? new THREE.Color(o.colore) : null;
    const gc = g.attributes.color, gt = g.attributes.aTipo;          // colori e tipi già nella geometria
    const mov = o.mov ?? [0, 0, 0, 0], ruo = o.ruota ?? [0, 0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      _p.fromBufferAttribute(p, i); _n.fromBufferAttribute(nn, i);
      this.pos.push(_p.x, _p.y, _p.z);
      this.nor.push(_n.x, _n.y, _n.z);
      const c = fisso ?? (o.coloreDi ? o.coloreDi(_p, _n) : _c.fromBufferAttribute(gc, i));
      this.col.push(c.r, c.g, c.b);
      const ond = o.ondeggiaDi ? o.ondeggiaDi(_p) : mov[3];
      this.mov.push(mov[0], mov[1], mov[2], ond);
      this.ruo.push(ruo[0], ruo[1], ruo[2], ruo[3]);
      this.tipo.push(gt && o.tipo === undefined ? gt.getX(i) : (o.tipo ?? 0));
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
    geo.setAttribute('aRuota', new THREE.Float32BufferAttribute(this.ruo, 4));
    geo.setAttribute('aTipo', new THREE.Float32BufferAttribute(this.tipo, 1));
    geo.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

// Il movimento delle forme (uguale per solidi, chiome, cascate e nuvolette): dondolio verticale, rotazione attorno a
// un asse verticale, ondeggiare nel vento (radici, erba, rami) che cresce con 'ondeggio'.
const GLSL_MOTO = /* glsl */`
  uniform float uTempo, uVento;
  vec3 moto(vec3 p, vec4 mov, vec4 ruota, out vec3 rn, vec3 n) {
    rn = n;
    if (ruota.w != 0.0) {
      float a = uTempo * W(ruota.w);
      float ca = cos(a), sa = sin(a);
      vec3 q = p - ruota.xyz;
      p = ruota.xyz + vec3(ca * q.x + sa * q.z, q.y, -sa * q.x + ca * q.z);
      rn = vec3(ca * n.x + sa * n.z, n.y, -sa * n.x + ca * n.z);
    }
    if (mov.w != 0.0) {
      float f = mov.z * 3.7 + p.y * 0.35;
      p.x += mov.w * (sin(uTempo * W(160.0) + f) * 0.7 + sin(uTempo * W(410.0) + f * 2.3) * 0.3) * (1.0 + uVento);
      p.z += mov.w * 0.6 * sin(uTempo * W(130.0) + f * 1.7) * (1.0 + uVento);
    }
    p.y += mov.x * sin(uTempo * W(mov.y) + mov.z);
    return p;
  }`;

// Materiale delle forme modellate: niente toon, luce dipinta nello shader. Luce di chiave calda (da davanti a
// sinistra) e ombra fredda, cielo sopra, rimbalzo sotto, controluce del sole solo sui fianchi, strati nella roccia,
// riflesso dell'oro, foschia verso il colore dell'orizzonte (preso dal cielo dipinto).
// tipo: 0 marmo, 1 roccia a strati, 2 erba e prato, 3 oro, 4 corteccia e terra, 5 radici, 6 fiori (senza ombra forte)
function materialeSolido(R, o, tempo, vento) {
  return R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: tempo, uVento: vento ?? { value: 0 },
      uChiave: { value: o.chiave.clone().normalize() }, uSole: { value: o.sole.clone().normalize() },
      uOmbra: { value: new THREE.Color(o.ombra) }, uLuce: { value: new THREE.Color(o.luce) },
      uCielo: { value: new THREE.Color(o.cielo) }, uRimbalzo: { value: new THREE.Color(o.rimbalzo) },
      uBordo: { value: new THREE.Color(o.bordo) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
      tCielo: { value: o.tCielo }, uPronto: o.pronto,
    },
    vertexShader: /* glsl */`
      attribute vec4 aMov, aRuota;
      attribute float aTipo;
      varying vec3 vN, vMondo, vLoc, vCol;
      varying float vTipo;
      ${GLSL_TEMPO}
      ${GLSL_MOTO}
      void main() {
        vec3 rn;
        vec3 p = moto(position, aMov, aRuota, rn, normal);
        vLoc = position;
        vCol = color;
        vTipo = aTipo;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vMondo = w.xyz;
        vN = normalize(mat3(modelMatrix) * rn);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uChiave, uSole, uOmbra, uLuce, uCielo, uRimbalzo, uBordo, uFoschiaDa;
      uniform sampler2D tCielo;
      uniform float uPronto;
      varying vec3 vN, vMondo, vLoc, vCol;
      varying float vTipo;
      ${GLSL_RUMORE}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vMondo);
        float t = floor(vTipo + 0.5);
        float m = rumore(vLoc.xz * 1.3 + vLoc.y * 0.7) * 0.6 + rumore(vLoc.xy * 3.7 + vLoc.z) * 0.4;
        vec3 alb = vCol;
        if (t == 1.0) {                                   // roccia: strati e macchie
          float s = sin(vLoc.y * 2.1 + rumore(vLoc.xz * 0.35) * 4.0);
          alb *= 0.86 + 0.14 * smoothstep(-0.3, 0.6, s) + (m - 0.5) * 0.12;
        } else if (t == 0.0) {
          alb *= 0.95 + (m - 0.5) * 0.08;                 // marmo: macchie appena accennate
        } else if (t == 2.0 || t == 4.0) {
          alb *= 0.88 + (m - 0.5) * 0.3;
        }
        float nl = dot(n, uChiave) + (m - 0.5) * 0.25;
        vec3 c = alb * mix(uOmbra, uLuce, smoothstep(-0.15, 0.6, nl));
        if (t == 6.0) c = alb * mix(uOmbra, uLuce, 0.75);  // fiori: quasi piatti
        c += alb * uCielo * smoothstep(0.1, 1.0, n.y) * 0.22;
        c = mix(c, alb * uRimbalzo, smoothstep(-0.15, -0.9, n.y) * 0.45);
        vec3 r = reflect(-v, n);
        if (t == 3.0) {                                   // oro: metallo che riflette il cielo dipinto e il sole
          vec3 env = texture2D(tCielo, vec2(atan(r.x, -r.z) / 6.2831853 + 0.5, (clamp(degrees(asin(clamp(r.y, -1.0, 1.0))), -12.0, 78.0) + 12.0) / 90.0)).rgb;
          env = mix(vec3(0.75, 0.68, 0.7), env, uPronto);
          c = alb * (0.22 + 0.3 * smoothstep(-0.15, 0.6, nl)) + env * alb * 1.25;
          c += uBordo * pow(max(dot(r, uSole), 0.0), 14.0) * 1.1;
        } else if (t == 0.0) {
          c += uBordo * pow(max(dot(r, uSole), 0.0), 24.0) * 0.25;
        }
        // controluce solo sui fianchi verso il sole
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(-0.25, 0.45, dot(n, uSole)) * (1.0 - smoothstep(0.45, 0.9, n.y));
        c = mix(c, uBordo, clamp(rim * 1.35, 0.0, 1.0));
        // foschia verso l'orizzonte dipinto
        float dist = length(vMondo - cameraPosition);
        vec3 dv = -v;
        vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 2.0 + 12.0) / 90.0)).rgb;
        c = mix(c, orizz, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z * uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
}

// ---------------------------------------------------------------------------------------------
// Geometrie modellate
// ---------------------------------------------------------------------------------------------
// Griglia (colonne che girano attorno, righe in giù) → geometria indicizzata chiusa in giro (niente cucitura).
function griglia(na, righe, punto) {
  const pos = [], idx = [];
  for (let j = 0; j < righe; j++) for (let i = 0; i < na; i++) { const p = punto(i, j); pos.push(p[0], p[1], p[2]); }
  for (let j = 0; j < righe - 1; j++) for (let i = 0; i < na; i++) {
    const a = j * na + i, b = j * na + ((i + 1) % na), c = a + na, d = b + na;
    idx.push(a, b, c, b, d, c);                   // righe in giù, colonne in senso antiorario: normali verso fuori
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Massa di roccia a strati che pende, come una zolla strappata alla terra: dalla cima (y = 0, contorno irregolare
// raggioA(a)) giù fino alla punta (y = -h, spostata di 'punta'); gli strati hanno spessori, sporgenze e contorni
// diversi (le cenge), la sagoma resta larga per un tratto e poi si stringe. Con 'cima' sopra c'è il prato appena
// bombato con l'orlo di terra. Colori e tipi per vertice (prato, terra, strati di roccia alternati, muschio sulle
// cenge che guardano in su). Coordinate locali: la cima a y = 0.
const CI_STRATI = ['#c9a38c', '#a8839a', '#bb9084', '#9a7c94', '#d2b098', '#ad8c8c'].map((h) => new THREE.Color(h));
function geometriaMassa(o) {
  const rnd = casuale(o.seme);
  const na = o.na ?? 32;
  const f = Array.from({ length: 10 }, () => rnd() * PI * 2);
  const irr = o.irregolare ?? 0.2;
  const rA = o.raggioA ?? ((a) => o.r * (1 + irr * (0.5 * Math.sin(2 * a + f[0]) + 0.3 * Math.sin(3 * a + f[1]) + 0.17 * Math.sin(5 * a + f[2]) + 0.08 * Math.sin(9 * a + f[3]))));
  const K = o.strati ?? 6;
  const sp = Array.from({ length: K }, (_, k) => (0.6 + rnd()) * (0.65 + 0.7 * k / K));
  const tot = sp.reduce((s, v) => s + v, 0);
  const lim = [0];
  for (const v of sp) lim.push(lim[lim.length - 1] + v / tot);
  const sporg = Array.from({ length: K }, (_, k) => (k === 0 ? 0.02 : (rnd() - 0.5) * 0.17));
  const fasi = Array.from({ length: K }, () => rnd() * PI * 2);
  const colS = Array.from({ length: K }, () => CI_STRATI[Math.floor(rnd() * CI_STRATI.length)]);
  const esp = o.esp ?? 1.6;
  const tap = (t) => Math.pow(Math.max(0, 1 - Math.pow(t, esp)), 0.85);
  const punta = o.punta ?? [0, 0];
  const yTop = o.cima ? -0.7 : 0;                              // sotto il prato e la terra
  const righe = [];
  if (o.cima) {
    const bomba = o.r * 0.035;
    for (const r of [0, 0.4, 0.72, 0.92]) righe.push({ r, y: bomba * (1 - r * r), tipo: 2 });
    righe.push({ r: 1.0, y: -0.06, tipo: 2 });
    righe.push({ r: 1.025, y: -0.3, tipo: 4 });
  }
  for (let k = 0; k < K; k++) {
    for (const u of k === 0 ? [0, 0.5, 0.9] : [0, 0.1, 0.55, 0.92]) righe.push({ t: lim[k] + (lim[k + 1] - lim[k]) * u, k, tipo: 1 });
  }
  righe.push({ t: 1, k: K - 1, tipo: 1 });
  const g = griglia(na, righe.length, (i, j) => {
    const a = (i / na) * PI * 2;
    const rg = righe[j];
    if (rg.t === undefined) { const r = rA(a) * rg.r; return [Math.cos(a) * r, rg.y, Math.sin(a) * r]; }
    const t = rg.t, k = rg.k;
    const ruv = 1 + sporg[k] + 0.05 * Math.sin(4 * a + fasi[k]) + 0.035 * Math.sin(7 * a + 2 * fasi[k]) + 0.12 * t * t * Math.sin(3 * a + f[5] + t * 4);
    const r = rA(a) * tap(t) * ruv;
    return [Math.cos(a) * r + punta[0] * t * t, yTop - t * o.h, Math.sin(a) * r + punta[1] * t * t];
  });
  // colori e tipi per vertice
  const n = g.attributes.normal, cnt = g.attributes.position.count;
  const col = new Float32Array(cnt * 3), tipo = new Float32Array(cnt);
  const cPrato = new THREE.Color('#8fae55'), cPrato2 = new THREE.Color('#b4c262'), cTerra = new THREE.Color('#86604f'), cMusc = new THREE.Color('#7f9a50');
  for (let j = 0; j < righe.length; j++) for (let i = 0; i < na; i++) {
    const v = j * na + i, rg = righe[j];
    let tp = rg.tipo;
    if (tp === 2) _c.copy(cPrato).lerp(cPrato2, 0.5 + 0.5 * Math.sin(i * 0.9 + j * 1.7));
    else if (tp === 4) _c.copy(cTerra);
    else {
      _c.copy(colS[rg.k]).multiplyScalar(1 - 0.18 * rg.t);
      if (n.getY(v) > 0.42 && rg.t > 0.02) { _c.lerp(cMusc, 0.75); tp = 2; }     // muschio sulle cenge
    }
    col[v * 3] = _c.r; col[v * 3 + 1] = _c.g; col[v * 3 + 2] = _c.b;
    tipo[v] = tp;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aTipo', new THREE.BufferAttribute(tipo, 1));
  return { geo: g, raggioA: rA, yTop };
}

// Isola volante: la massa grande col prato in cima più due o tre masse più strette che pendono sotto, spostate dal
// centro (la sagoma ha più punte, come una montagna capovolta).
function geometriaIsola(o) {
  const rnd = casuale(o.seme * 7 + 3);
  const main = geometriaMassa({ r: o.r, h: o.h * 0.62, seme: o.seme, na: o.na ?? 36, strati: o.strati ?? 6, cima: true, irregolare: 0.22, esp: 1.5, punta: [(rnd() - 0.5) * o.r * 0.5, (rnd() - 0.5) * o.r * 0.5] });
  const pezzi = [main.geo];
  const nSub = o.sotto ?? 3;
  for (let k = 0; k < nSub; k++) {
    const a = rnd() * PI * 2 + k * 2.1, d = o.r * (0.22 + rnd() * 0.3);
    const r = o.r * (0.34 + rnd() * 0.2), h = o.h * (0.55 + rnd() * 0.45) * (k === 0 ? 1 : 0.8);
    const y0 = -0.7 - o.h * (0.12 + rnd() * 0.2);
    const s = geometriaMassa({ r, h, seme: o.seme * 13 + k, na: Math.max(14, Math.round((o.na ?? 36) * 0.6)), strati: 4 + Math.floor(rnd() * 2), irregolare: 0.25, esp: 1.3, punta: [(rnd() - 0.5) * r, (rnd() - 0.5) * r] });
    s.geo.translate(Math.cos(a) * d, y0, Math.sin(a) * d);
    pezzi.push(s.geo);
  }
  return { pezzi, raggioA: main.raggioA };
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
  if (chiudi) {                                   // tappi: un ventaglio al centro di ogni estremo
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

// Solido di rotazione verticale: profilo [[r, y], …] dal basso in alto, sagoma(φ, y) moltiplica il raggio
// (scanalature), cimaRotta(φ) → abbassa la riga più alta (colonna spezzata). Tappo in cima e in fondo.
function tornio(profilo, nLati, sagoma, cimaRotta) {
  const n = profilo.length;
  const pos = [], idx = [];
  for (let j = 0; j < n; j++) {
    const [r0, y0] = profilo[j];
    for (let i = 0; i < nLati; i++) {
      const fi = (i / nLati) * PI * 2;
      const r = r0 * (sagoma ? sagoma(fi, y0, j) : 1);
      const y = j === n - 1 && cimaRotta ? y0 + cimaRotta(fi) : y0;
      pos.push(Math.cos(fi) * r, y, Math.sin(fi) * r);
    }
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < nLati; i++) {
    const a = j * nLati + i, b = j * nLati + ((i + 1) % nLati), c = a + nLati, d = b + nLati;
    idx.push(a, c, b, b, c, d);
  }
  const giu = pos.length / 3; pos.push(0, profilo[0][1], 0);
  const su = pos.length / 3; pos.push(0, profilo[n - 1][1] + (cimaRotta ? -0.12 : 0), 0);
  for (let i = 0; i < nLati; i++) {
    idx.push(giu, i, (i + 1) % nLati);
    idx.push(su, (n - 1) * nLati + ((i + 1) % nLati), (n - 1) * nLati + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Estrusione di un profilo [[z, y], …] (chiuso) lungo x da x0 a x1: travi e cornici con le modanature.
function estrusione(profilo, x0, x1, rotto = null) {
  const n = profilo.length;
  const pos = [], idx = [];
  for (const [k, x] of [[0, x0], [1, x1]]) for (let i = 0; i < n; i++) {
    const [z, y] = profilo[i];
    const xx = rotto && k === 1 ? x + rotto(i / n) : x;
    pos.push(xx, y, z);
  }
  for (let i = 0; i < n; i++) {
    const a = i, b = (i + 1) % n, c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  // tappi
  const ca = pos.length / 3; pos.push(x0, profilo.reduce((s, p) => s + p[1], 0) / n, profilo.reduce((s, p) => s + p[0], 0) / n);
  const cb = pos.length / 3; pos.push(x1, pos[ca * 3 + 1], pos[ca * 3 + 2]);
  for (let i = 0; i < n; i++) { idx.push(ca, (i + 1) % n, i); idx.push(cb, n + i, n + ((i + 1) % n)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g.toNonIndexed();
}

// Colonna scanalata con base a tori, fusto con l'entasi e capitello a calice; alta h, raggio r. rotta: altezza a cui
// si spezza (0 = intera). Torna la geometria (base a y = 0).
function geometriaColonna(h, r, rotta = 0, seme = 1, lati = 40) {
  const rnd = casuale(seme);
  const hh = rotta || h;
  const prof = [];
  const fusto0 = 0.55, fusto1 = h - 0.75;
  // base: plinto e tori
  for (const [rr, y] of [[1.5, 0], [1.52, 0.16], [1.38, 0.2], [1.36, 0.27], [1.22, 0.35], [1.1, 0.42], [1.0, 0.5], [0.98, fusto0]]) prof.push([r * rr, y]);
  const nF = 10;
  for (let k = 1; k <= nF; k++) {
    const y = fusto0 + ((fusto1 - fusto0) * k) / nF;
    if (y > hh) break;
    const t = (y - fusto0) / (fusto1 - fusto0);
    prof.push([r * (0.98 - 0.12 * t + 0.05 * Math.sin(t * PI)), y]);
  }
  if (!rotta) {
    for (const [rr, y] of [[0.9, fusto1 + 0.08], [0.98, fusto1 + 0.16], [0.88, fusto1 + 0.24], [1.05, fusto1 + 0.4], [1.32, fusto1 + 0.6], [1.45, fusto1 + 0.68], [1.45, h]]) prof.push([r * rr, y]);
  } else if (prof[prof.length - 1][1] < hh - 0.05) {
    const t = (hh - fusto0) / (fusto1 - fusto0);
    prof.push([r * (0.98 - 0.12 * t + 0.05 * Math.sin(t * PI)), hh]);
  }
  const fasi = [rnd() * 6, rnd() * 6, rnd() * 6];
  const sagoma = (fi, y) => (y > fusto0 - 0.01 && y < fusto1 + 0.01 ? 1 + 0.035 * Math.cos(fi * 20) : 1);
  const cima = rotta ? (fi) => -0.25 * (0.5 + 0.5 * Math.sin(fi * 3 + fasi[0])) - 0.18 * Math.max(0, Math.sin(fi * 7 + fasi[1])) : null;
  return tornio(prof, lati, sagoma, cima);
}

// Capitello da solo (caduto): calice con l'abaco, base a y = 0.
function geometriaCapitello(r, lati = 32) {
  const prof = [[0.9, 0], [0.98, 0.08], [0.88, 0.16], [1.05, 0.32], [1.32, 0.52], [1.45, 0.6], [1.45, 0.74]].map(([a, y]) => [a * r, y]);
  return tornio(prof, lati, (fi, y) => (y < 0.3 ? 1 + 0.035 * Math.cos(fi * 20) : 1));
}

// Arco slanciato a sesto acuto: due gambe sottili che si incontrano in alto, sezione a quattro costoloni, fasce d'oro.
// Torna { marmo, oro } (geometrie): le fasce sono anelli a parte. larg = distanza tra le gambe, alto = altezza.
// Sezione a rettangolo smussato (superellisse): mezza larghezza a, mezza profondità b, angolo fi.
const sezioneSmussata = (a, b, fi) => Math.pow(Math.pow(Math.abs(Math.cos(fi)) / a, 4) + Math.pow(Math.abs(Math.sin(fi)) / b, 4), -0.25);

// Arco slanciato a sesto acuto: due gambe dritte che si curvano e si incontrano in alto; sezione a rettangolo
// smussato più grossa alla base, conci separati da giunti incisi, la chiave in cima che sporge, collari d'oro alle
// imposte. rotto < 1: l'arco finisce spezzato a quella frazione. Torna { marmo, oro } (geometrie).
function geometriaArcoAlto(larg, alto, spess, rotto = 1.0) {
  const a = larg / 2;
  const pts = [[-a, 0], [-a, alto * 0.25], [-a, alto * 0.5], [-a * 0.93, alto * 0.68], [-a * 0.7, alto * 0.84], [-a * 0.36, alto * 0.95], [0, alto],
    [a * 0.36, alto * 0.95], [a * 0.7, alto * 0.84], [a * 0.93, alto * 0.68], [a, alto * 0.5], [a, alto * 0.25], [a, 0]];
  const curva = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal', 0.5);
  const sottocurva = rotto < 1 ? new THREE.CatmullRomCurve3(curva.getSpacedPoints(80).slice(0, Math.round(80 * rotto) + 1)) : curva;
  const nConci = 22;
  const marmo = tubo(sottocurva, Math.round(260 * rotto), 12, (t, fi) => {
    const tt = t * rotto;
    const base = 1 + 0.45 * Math.pow(Math.max(0, 1 - Math.min(tt, 1 - tt) * 7), 2);       // più grossa ai piedi
    const chiave = 1 + 0.4 * Math.exp(-Math.pow((tt - 0.5) / 0.018, 2));                 // la chiave
    const fr = (tt * nConci) % 1, giunto = 1 - 0.09 * Math.exp(-Math.pow(Math.min(fr, 1 - fr) / 0.035, 2));
    const k = spess * base * chiave * giunto;
    return sezioneSmussata(k * 1.3, k, fi);
  });
  const oro = [];
  for (const tt of [0.06, 0.36, 0.64, 0.94]) {
    if (tt > rotto - 0.02) continue;
    const P = curva.getPointAt(tt), T = curva.getTangentAt(tt);
    const base = 1 + 0.45 * Math.pow(Math.max(0, 1 - Math.min(tt, 1 - tt) * 7), 2);
    const collare = tubo(new THREE.LineCurve3(new THREE.Vector3(0, 0, -0.07), new THREE.Vector3(0, 0, 0.07)), 1, 16, (t, fi) => sezioneSmussata(spess * base * 1.45, spess * base * 1.45, fi));
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
    collare.applyMatrix4(_m.compose(P, _q, _s.set(1, 1, 1)));
    oro.push(collare);
  }
  return { marmo, oro };
}

// Anello d'oro sospeso: fascia piatta (sezione rettangolare arrotondata) spezzata in tre archi.
function geometriaAnello(r, largo, spess, pezzi = 3, vuoto = 0.22) {
  const out = [];
  for (let k = 0; k < pezzi; k++) {
    const a0 = (k / pezzi) * PI * 2, a1 = ((k + 1 - vuoto) / pezzi) * PI * 2;
    const curva = new THREE.Curve();
    curva.getPoint = (t, v = new THREE.Vector3()) => { const a = a0 + (a1 - a0) * t; return v.set(Math.cos(a) * r, 0, Math.sin(a) * r); };
    out.push(tubo(curva, 24, 12, (t, fi) => {
      const c = Math.abs(Math.cos(fi)) / spess, s = Math.abs(Math.sin(fi)) / largo;      // rettangolo arrotondato
      return Math.pow(c ** 4 + s ** 4, -0.25) * (t < 0.04 || t > 0.96 ? 0.75 : 1);
    }));
  }
  return out;
}

// Radice che pende: tubo sottile che scende curvo da 'da' per 'lung' metri.
function geometriaRadice(rnd, da, lung, r0) {
  const pts = [];
  const dx = (rnd() - 0.5) * 0.6, dz = (rnd() - 0.5) * 0.6;
  for (let k = 0; k <= 5; k++) {
    const t = k / 5;
    pts.push(new THREE.Vector3(da.x + dx * lung * t + Math.sin(t * 5 + rnd()) * 0.25, da.y - lung * t, da.z + dz * lung * t + Math.cos(t * 4 + rnd()) * 0.2));
  }
  return tubo(new THREE.CatmullRomCurve3(pts), 10, 5, (t) => r0 * (1 - t * 0.85) + 0.012, false);
}

// Ciuffo d'erba: fili curvi (triangoli stretti in tre tratti) e qualche fiore a stella in cima. Torna i pezzi con il
// loro colore: [{ geo, colore, fiore }]. Coordinate locali: base a y = 0.
function ciuffoErba(rnd, alto, fili, fiori) {
  const pos = [];
  for (let k = 0; k < fili; k++) {
    const a = rnd() * PI * 2, incl = 0.25 + rnd() * 0.5, h = alto * (0.55 + rnd() * 0.6), w = 0.035 + rnd() * 0.02;
    const ox = (rnd() - 0.5) * 0.18, oz = (rnd() - 0.5) * 0.18;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pt = (t) => [ox + ca * incl * h * t * t, h * t, oz + sa * incl * h * t * t];
    for (let j = 0; j < 3; j++) {
      const t0 = j / 3, t1 = (j + 1) / 3;
      const A = pt(t0), B = pt(t1), w0 = w * (1 - t0), w1 = w * (1 - t1);
      const lx = -sa, lz = ca;
      pos.push(A[0] - lx * w0, A[1], A[2] - lz * w0, B[0] - lx * w1, B[1], B[2] - lz * w1, B[0] + lx * w1, B[1], B[2] + lz * w1,
        A[0] - lx * w0, A[1], A[2] - lz * w0, B[0] + lx * w1, B[1], B[2] + lz * w1, A[0] + lx * w0, A[1], A[2] + lz * w0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const out = [{ geo: g }];
  for (let k = 0; k < fiori; k++) {
    const fp = [];
    const cx = (rnd() - 0.5) * 0.3, cz = (rnd() - 0.5) * 0.3, cy = alto * (0.7 + rnd() * 0.4), r = 0.05 + rnd() * 0.03;
    for (let p = 0; p < 5; p++) {
      const a0 = (p / 5) * PI * 2, a1 = a0 + 0.9;
      fp.push(cx, cy, cz, cx + Math.cos(a0) * r, cy + 0.01, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r * 0.9, cy + 0.015, cz + Math.sin(a1) * r * 0.9);
    }
    const gf = new THREE.BufferGeometry();
    gf.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    gf.computeVertexNormals();
    out.push({ geo: gf, fiore: true });
  }
  return out;
}

// =============================================================================================
// Chiome a ciuffi: quadrati rivolti alla camera con l'atlante dei ciuffi (2×2: fiori, fiori, foglie, foglie); luce per
// ciuffo dalla sua direzione rispetto al centro della chioma, controluce sul bordo, ondeggiano nel vento.
// ciuffi: [{ p: [x,y,z], d (grandezza), n: [x,y,z] (verso fuori dalla chioma), cella, mov [a,k,f], vento }]
// =============================================================================================
function creaChiome(R, ciuffi, o, tempo, vento) {
  const n = ciuffi.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aP = new Float32Array(n * 4), aN = new Float32Array(n * 4), aM = new Float32Array(n * 4);
  ciuffi.forEach((c, i) => {
    aP.set([c.p[0], c.p[1], c.p[2], c.d], i * 4);
    _v.set(...c.n).normalize();
    aN.set([_v.x, _v.y, _v.z, c.cella], i * 4);
    aM.set([c.mov?.[0] ?? 0, c.mov?.[1] ?? 0, c.mov?.[2] ?? 0, c.vento ?? 0.1], i * 4);
  });
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  geo.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 4));
  geo.setAttribute('aM', new THREE.InstancedBufferAttribute(aM, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: tempo, uVento: vento ?? { value: 0 }, tAtlante: { value: o.atlante }, tCielo: { value: o.tCielo }, uPronto: o.pronto,
      uChiave: { value: o.chiave.clone().normalize() }, uSole: { value: o.sole.clone().normalize() },
      uOmbra: { value: new THREE.Color(o.ombra) }, uMedio: { value: new THREE.Color(o.medio) }, uLuce: { value: new THREE.Color(o.luce) },
      uBordo: { value: new THREE.Color(o.bordo) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aP, aN, aM;
      varying vec2 vUv;
      varying vec3 vNorm, vMondo;
      varying float vVar;
      ${GLSL_TEMPO}
      uniform float uTempo, uVento;
      void main() {
        float cella = floor(aN.w + 0.5);
        vUv = (uv + vec2(mod(cella, 2.0), 1.0 - floor(cella / 2.0))) * 0.5;
        vNorm = aN.xyz;
        vec3 p = aP.xyz;
        float f = p.x * 0.37 + p.z * 0.23 + p.y * 0.11;
        p.y += aM.x * sin(uTempo * W(aM.y) + aM.z);
        float ond = aM.w * (1.0 + 2.5 * uVento);
        p.x += ond * (sin(uTempo * W(170.0) + f) * 0.7 + sin(uTempo * W(430.0) + f * 3.1) * 0.3);
        p.z += ond * 0.5 * sin(uTempo * W(140.0) + f * 1.9);
        p.y += ond * 0.3 * sin(uTempo * W(210.0) + f * 2.7);
        vMondo = p;
        vVar = fract(f * 7.31);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float rot = (vVar - 0.5) * 1.2;
        vec2 q = position.xy * aP.w;
        mv.xy += vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tAtlante, tCielo;
      uniform vec3 uChiave, uSole, uOmbra, uMedio, uLuce, uBordo, uFoschiaDa;
      uniform float uPronto;
      varying vec2 vUv;
      varying vec3 vNorm, vMondo;
      varying float vVar;
      void main() {
        vec4 t = texture2D(tAtlante, vUv);
        float aw = fwidth(t.a) + 1e-3;
        float alfa = smoothstep(0.5 - aw, 0.5 + aw, t.a);
        if (alfa < 0.02) discard;
        float lit = dot(vNorm, uChiave) * 0.5 + 0.5;
        float l = lit * 0.75 + t.r * 0.45 - t.g * 0.35;
        vec3 c = mix(uOmbra, uMedio, smoothstep(0.2, 0.6, l));
        c = mix(c, uLuce, smoothstep(0.62, 0.95, l));
        c *= 0.92 + 0.16 * vVar;
        vec3 v = normalize(cameraPosition - vMondo);
        float contro = smoothstep(-0.1, 0.7, dot(vNorm, uSole)) * smoothstep(0.0, 0.6, -dot(v, uSole) + 0.4);
        c = mix(c, uBordo, t.b * contro * 0.85);
        float dist = length(vMondo - cameraPosition);
        vec3 dv = -v;
        vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 14.0) / 90.0)).rgb;
        c = mix(c, orizz, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z * uPronto);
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
// Particelle con moto periodico (pulviscolo, piume, petali): scatola [min, taglia]; ogni particella va a velocità
// 'taglia × k / PERIODO' con k intero (così al giro del periodo torna dov'era), oscilla e, per i petali e le piume,
// gira su sé stessa. uSposta (vento a folate, integrato in JS) si riavvolge di 4 scatole: i moltiplicatori sono quarti.
// forma 0: bagliore morbido; 1: piuma; 2: petalo.
// =============================================================================================
function creaParticelle(R, o) {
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
    uTempo: o.tempo, uSposta: { value: new THREE.Vector3() }, uGiro: { value: 0 }, uOpacita: { value: o.opacita ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) },
    uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) }, uVortice: { value: new THREE.Vector4(...(o.vortice ?? [0, 0, 0, 0])) },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
    uSole: { value: (o.sole ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uOpacita, uGiro;
      uniform vec3 uSposta, uMin, uTaglia, uVel, uOscilla;
      uniform vec4 uVortice;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto, vLuce;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        // velocità: k intero di scatole per periodo (k da 1 a 3 volte la base)
        vec3 k = floor(uVel * (1.0 + 2.0 * aSeme.yzw) + 0.5);
        vec3 p = uMin + aSeme.xyz * uTaglia + uTaglia * k * (uTempo / 1200.0);
        p += uSposta * (floor(aSeme.w * 4.0) + 3.0) * 0.25;
        p += uOscilla * vec3(sin(uTempo * W(150.0 + floor(aSeme.y * 60.0)) + f), sin(uTempo * W(110.0 + floor(aSeme.z * 50.0)) + f * 1.7), sin(uTempo * W(90.0 + floor(aSeme.x * 40.0)) + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        // vortice delle folate: gira attorno a un asse verticale in (x, z) = uVortice.xy, raggio uVortice.z
        if (uVortice.w > 0.0) {
          vec2 d = p.xz - uVortice.xy;
          float r = length(d);
          float a = uGiro * (0.6 + 0.8 * aSeme.y) * exp(-r / max(uVortice.z, 0.1));
          float ca = cos(a), sa = sin(a);
          p.xz = uVortice.xy + vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);
          p.y += uVortice.w * exp(-r / max(uVortice.z, 0.1)) * (0.5 + aSeme.z);
        }
        vec3 b = smoothstep(vec3(0.0), vec3(0.06), q) * (1.0 - smoothstep(vec3(0.94), vec3(1.0), q));
        vAlfa = b.x * b.y * b.z * uOpacita * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec2 v = position.xy * s;
        #if FORMA > 0
          // gira su sé stessa: rotazione nel piano e schiacciamento (il petalo che si volta)
          float g = uTempo * W(200.0 + floor(aSeme.x * 200.0)) + f;
          float r = f + uTempo * W(60.0 + floor(aSeme.z * 80.0)) * (aSeme.y < 0.5 ? 1.0 : -1.0);
          v.x *= 0.25 + 0.75 * abs(cos(g));
          v = vec2(v.x * cos(r) - v.y * sin(r), v.x * sin(r) + v.y * cos(r));
          vLuce = 0.55 + 0.45 * cos(g);
        #else
          vLuce = 1.0;
        #endif
        mv.xy += v;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto, vLuce;
      void main() {
        vec2 q = vUv - 0.5;
        float a;
        #if FORMA == 1
          // piuma: rachide e vessillo che si stringe in punta
          float y = vUv.y;
          float larg = 0.32 * sin(clamp(y, 0.0, 1.0) * 3.14159) * (0.7 + 0.3 * y);
          a = 1.0 - smoothstep(larg * 0.75, larg, abs(q.x + 0.04 * sin(y * 3.0)));
          a *= smoothstep(0.02, 0.1, y) * (1.0 - smoothstep(0.92, 1.0, y));
          a *= 0.75 + 0.25 * sin(y * 60.0 + q.x * 9.0);
          a = max(a, (1.0 - smoothstep(0.0, 0.02, abs(q.x))) * step(0.0, y) * (1.0 - smoothstep(0.85, 0.95, y)));
        #elif FORMA == 2
          // petalo: goccia con la tacca in punta
          float y = vUv.y;
          float larg = 0.42 * sqrt(max(0.0, sin(clamp(y, 0.0, 1.0) * 2.9)));
          a = 1.0 - smoothstep(larg * 0.8, larg, abs(q.x));
          a *= 1.0 - smoothstep(0.035, 0.0, abs(q.x)) * smoothstep(0.86, 0.97, y);
          a *= smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.95, 1.0, y));
        #else
          float d = length(q) * 2.0;
          a = pow(max(0.0, 1.0 - d), 2.0) * 0.8 + (1.0 - smoothstep(0.08, 0.22, d)) * 0.6;
        #endif
        a *= vAlfa;
        if (a < 0.01) discard;
        vec3 c = mix(uColore, uColore2, vMisto) * vLuce;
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

// Veli di nebbia e foschia: banchi verticali con la cima ondulata (come in arene_voidrise2, ma con scorrimenti
// periodici). strati: { x, y, z, w, h, colore, alfa, vel (giri della texture del rumore nel periodo), scala, seme, ry, basso, cima }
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

// Nuvolette e sbuffi (nebbia ai piedi delle cascate, ciuffi di nuvola attorno alle isole): quadrati rivolti alla
// camera con il bordo sfrangiato dal rumore, che respirano piano. pezzi: { p, d, colore, alfa, mov [a, k, f], seme }
function creaNuvolette(R, pezzi, tempo, nome, ordine = 2) {
  const n = pezzi.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aP = new Float32Array(n * 4), aC = new Float32Array(n * 4), aM = new Float32Array(n * 4);
  pezzi.forEach((s, i) => {
    aP.set([s.p[0], s.p[1], s.p[2], s.d], i * 4);
    _c.set(s.colore);
    aC.set([_c.r, _c.g, _c.b, s.alfa], i * 4);
    aM.set([s.mov?.[0] ?? 0, s.mov?.[1] ?? 0, s.mov?.[2] ?? 0, s.seme ?? i * 1.37], i * 4);
  });
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4));
  geo.setAttribute('aM', new THREE.InstancedBufferAttribute(aM, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      attribute vec4 aP, aC, aM;
      uniform float uTempo;
      varying vec2 vUv; varying vec4 vC; varying float vSeme;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv; vC = aC; vSeme = aM.w;
        vec3 p = aP.xyz;
        p.y += aM.x * sin(uTempo * W(aM.y) + aM.z);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * aP.w * vec2(1.6, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec2 vUv; varying vec4 vC; varying float vSeme;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float d = length(q * vec2(1.0, 1.25));
        float n = fbmT(vUv * vec2(2.4, 1.6) + vec2(vSeme * 3.1 + uTempo * S(8.0), vSeme * 1.7 - uTempo * S(8.0)));
        float a = (1.0 - smoothstep(0.25, 1.0, d + (n - 0.5) * 0.9)) * vC.a;
        a *= (1.0 - smoothstep(0.7, 1.0, abs(q.x))) * (1.0 - smoothstep(0.7, 1.0, abs(q.y)));   // mai il bordo del quadrato
        if (a < 0.004) discard;
        gl_FragColor = vec4(vC.rgb * (0.92 + 0.16 * n), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = nome; m.renderOrder = ordine; m.frustumCulled = false;
  return m;
}

// Stormo di uccelli: sagome ad ali lunghe che planano insieme su un grande giro, ognuno col suo posto nello stormo
// che si allarga e si stringe, battono le ali a turno.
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
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim, d.dim * ali, d.dim)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// =============================================================================================
// ARENA 1 — «Il Cielo Spezzato»
// Tramonto dorato sopra un mare di nuvole: si combatte in cima a un'isola volante di lastre di marmo bianco con gli
// intarsi d'oro consumati. Il cielo è rotto come un vetro: dalle crepe si vede un altro cielo (notte stellata con
// l'aurora) che pulsa di luce; frammenti di cielo volano e girano piano. Altre isole dondolano a distanze diverse.
// =============================================================================================
const CI = {
  sole: [-6, 3.5],                          // yaw, elevazione (come in pittura.py)
  crepe: { yaw: [-100, 100], el: [-4, 76], px: [2048, 768] },
  epicentri: [[-16, 11.5, 1.0], [14, 10, 0.72], [-41, 14, 0.55], [48, 12.5, 0.55], [-74, 9, 0.4], [82, 15, 0.35]],
  torri: { r: 380, y0: -70, y1: 175 },
  mare: -16,                                // quota del mare di nuvole
  bordo: -7,
};

// Contorno dell'isola su cui si combatte (vista dall'alto, x e z), dal fondo a destra al fondo a sinistra: il bordo
// dietro i lottatori sta a z ≈ -7, ai lati due promontori più profondi che reggono l'arco e il colonnato.
const CI_CONTORNO = [
  [36, -15.5], [30, -16.2], [24, -16.8], [19, -16.2], [15.5, -14.8], [12.6, -14.0], [10.6, -12.6], [9.6, -10.2], [8.7, -8.4], [7.6, -7.55],
  [6.2, -7.25], [5.3, -7.7], [4.4, -7.45], [3.1, -7.1], [2.0, -6.95], [0.6, -7.2], [-0.8, -7.05], [-1.7, -7.5], [-2.6, -7.3], [-3.9, -7.1],
  [-5.2, -7.25], [-6.4, -7.0], [-7.6, -7.5], [-8.8, -8.6], [-9.8, -10.6], [-11.0, -12.9], [-13.6, -14.5], [-17.0, -15.6], [-22.0, -16.6],
  [-28, -16.4], [-36, -15.2],
];

// Livelli dipinti su cilindri attorno all'arena (asse x 0, z ZC), calcolati nello shader del cielo e in quello del
// mare invece che come strisce trasparenti: il raggio dalla camera esce dal cilindro e lì si legge la texture.
// Le torri usano la u dell'arco del kit (∫ 1/(1+(θ/50)⁴), in forma chiusa); le fasce di cuscini una u lineare che
// scorre. Il colore si mescola in sRGB, come farebbe la fusione della scheda video.
const CI_FASCE = [
  // texture, raggio, y0, y1, periodo (gradi), giri in 1200 s, spostamento u
  ['tMare2', 300, -21, -1, 55, 3, 0.0],
  ['tMare2', 170, -18.5, -3.5, 43, 4, 0.47],
  ['tMare1', 95, -17.5, -5.5, 70, 5, 0.0],
  ['tMare1', 55, -17.5, -9, 71, 6, 0.31],
];
const GLSL_CILINDRI = /* glsl */`
  vec3 suCilindro(vec3 ro, vec3 rd, float r) {
    vec2 o = vec2(ro.x, ro.z - ${ZC.toFixed(1)});
    float a = max(dot(rd.xz, rd.xz), 1e-6), b = dot(o, rd.xz), c = dot(o, o) - r * r;
    float t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;
    vec3 p = ro + rd * t;
    return vec3(degrees(atan(p.x, ${ZC.toFixed(1)} - p.z)), p.y, t);
  }
  float intQ(float x) {
    float r2 = 1.41421356;
    return 0.1767767 * log((x * x + r2 * x + 1.0) / (x * x - r2 * x + 1.0)) + 0.3535534 * (atan(r2 * x + 1.0) + atan(r2 * x - 1.0));
  }
  vec3 aS(vec3 c) { return pow(max(c, 0.0), vec3(0.4545)); }
  vec3 daS(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  // le torri di cumulonembi: rgb, alfa, distanza
  vec4 torri(sampler2D tT, vec3 ro, vec3 rd, out float dist) {
    vec3 h = suCilindro(ro, rd, ${CI.torri.r.toFixed(1)});
    dist = h.z;
    float v = (h.y - (${CI.torri.y0.toFixed(1)})) / ${(CI.torri.y1 - CI.torri.y0).toFixed(1)};
    if (abs(h.x) > ${TH_MAX.toFixed(1)} || v < 0.0 || v > 1.0) return vec4(0.0);
    float u = 0.5 + intQ(h.x / 50.0) / (2.0 * intQ(${(TH_MAX / 50).toFixed(4)}));
    return texture2D(tT, vec2(u, v));
  }
  // una fascia di cuscini di nuvola che scorre: f = (raggio, y0, y1, periodo), g = (giri, spostamento u)
  vec4 fasciaCuscini(sampler2D tM, vec3 ro, vec3 rd, vec4 f, vec2 g, float tempo, float scia, out float dist) {
    vec3 h = suCilindro(ro, rd, f.x);
    dist = h.z;
    float v0 = (h.y - f.y) / (f.z - f.y);
    if (v0 < 0.0 || v0 > 1.0) return vec4(0.0);
    float u0 = (h.x + ${TH_MAX.toFixed(1)}) / f.w;
    vec2 uv = vec2(u0 + tempo * g.x / 1200.0 + g.y, v0);
    uv.y += sin(u0 * 18.0 + tempo * 6.2831853 * 48.0 / 1200.0) * 0.012 + sin(u0 * 41.0 - tempo * 6.2831853 * 76.0 / 1200.0) * 0.006;
    vec4 t = texture2D(tM, uv);
    t.a *= smoothstep(${CI.mare.toFixed(1)}, ${(CI.mare + 2.5).toFixed(1)}, h.y);                    // il piede sfuma nel mare
    t.rgb += vec3(0.35, 0.22, 0.08) * scia * smoothstep(0.4, 1.0, v0);      // il sole dietro: le cime si accendono
    return t;
  }`;

function costruisciCielo(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-cielo';
  gruppo.userData.bordo = CI.bordo;
  const agg = [];
  const tempo = { value: 0 };
  agg.push((dt, t) => { tempo.value = t % PERIODO; });
  const L = caricatore(R, CARTELLA);
  const pronto = L.pronto;
  const rnd = casuale(3301);
  const SOLE = dirDa(CI.sole[0], CI.sole[1]);
  const CHIAVE = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();

  // Luci per i lottatori: chiave calda da davanti a sinistra, controluce dorato dal sole basso, cielo azzurro e
  // rimbalzo rosa dal mare di nuvole.
  const luce = new THREE.DirectionalLight('#ffe2bc', 2.0);
  luce.position.set(-8, 7, 12);
  const contro = new THREE.DirectionalLight('#ffb878', 1.35);
  contro.position.set(-2, 3, -14);
  const emisfero = new THREE.HemisphereLight('#a9c2ee', '#efc4a4', 1.15);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#f4caa6', 90, 600);

  const tCielo = L.tex('cielo_cielo.webp');
  const tNuvole = L.tex('cielo_nuvole.webp', { ripetiX: true });
  const tCrepe = L.tex('cielo_crepe.webp', { lineare: true, anisotropia: 1 });
  const tTorri = L.tex('cielo_torri.webp');
  const tMare1 = L.tex('cielo_mare1.webp', { ripetiX: true });
  const tMare2 = L.tex('cielo_mare2.webp', { ripetiX: true });
  const tCiuffi = L.tex('comune_ciuffi.webp', { lineare: true });
  const tRumore = texturaRumore();

  // ---- Cielo: il dipinto, il sole coi raggi, le nuvole alte e le crepe con l'altro cielo dentro ----
  {
    const geo = R(new THREE.SphereGeometry(400, 48, 24));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, tCrepe: { value: tCrepe }, tRumore: { value: tRumore },
        tTorri: { value: tTorri }, uTempo: tempo, uPronto: pronto,
        uEpi: { value: CI.epicentri.map(([y, e, f]) => new THREE.Vector3(y, e, f)) },
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tNuvole, tCrepe, tTorri;
        uniform float uTempo, uPronto;
        uniform vec3 uEpi[6];
        varying vec3 vDir;
        ${GLSL_TEMPO}
        ${GLSL_FBM_T}
        ${GLSL_DITHER}
        ${GLSL_CILINDRI}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        const vec2 SOLE = vec2(${CI.sole[0].toFixed(1)}, ${CI.sole[1].toFixed(1)});
        // l'altro cielo: notte indaco con l'aurora che ondeggia e le stelle che brillano
        vec3 altroCielo(float yawD, float el) {
          vec3 c = mix(vec3(0.03, 0.03, 0.13), vec3(0.2, 0.07, 0.36), smoothstep(-6.0, 40.0, el + 7.0 * sin(radians(yawD) * 3.0)));
          float cort = fbmT(vec2(yawD * 0.06 + uTempo * S(8.0), el * 0.02));
          float banda = exp(-pow((el - 12.0 - 16.0 * (cort - 0.5)) / 5.0, 2.0));
          float raggi = fbmT2(vec2(yawD * 2.0 + uTempo * S(48.0), el * 0.05));
          vec3 aur = mix(vec3(0.2, 1.0, 0.72), vec3(0.78, 0.4, 1.0), smoothstep(0.35, 0.68, cort));
          c += aur * banda * (0.12 + 0.45 * smoothstep(0.45, 0.85, raggi));
          vec2 g = vec2(yawD, el) / 0.42;
          vec2 cel = floor(g);
          float h = h12(cel);
          vec2 jit = (vec2(h12(cel + 3.7), h12(cel + 9.1)) - 0.5) * 0.6;
          float st = smoothstep(0.93, 1.0, h) * smoothstep(0.2, 0.0, length(fract(g) - 0.5 - jit));
          st *= 0.55 + 0.45 * sin(uTempo * W(300.0 + floor(h * 400.0)) + h * 50.0);
          return c + vec3(1.0, 0.95, 1.0) * st * 1.6;
        }
        void main() {
          vec3 d = normalize(vDir);
          float yawD = degrees(atan(d.x, -d.z));
          float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
          // la mappa delle crepe
          vec2 uvC = vec2((yawD - (${CI.crepe.yaw[0].toFixed(1)})) / ${(CI.crepe.yaw[1] - CI.crepe.yaw[0]).toFixed(1)}, (el - (${CI.crepe.el[0].toFixed(1)})) / ${(CI.crepe.el[1] - CI.crepe.el[0]).toFixed(1)});
          float inMappa = step(0.001, uvC.x) * step(uvC.x, 0.999) * step(0.001, uvC.y) * step(uvC.y, 0.999) * uPronto;
          vec3 cm = texture2D(tCrepe, uvC).rgb;
          float sdf = mix(1.2, (cm.r - 0.5) * 2.4, inMappa);
          float lungo = cm.g * 120.0;
          float fram = 0.0;
          if (inMappa > 0.5) fram = floor(texelFetch(tCrepe, ivec2(uvC * vec2(${CI.crepe.px[0]}.0, ${CI.crepe.px[1]}.0)), 0).b * 255.0 + 0.5);
          // i frammenti chiusi dalle crepe sono un poco spostati (lo specchio rotto)
          vec2 off = vec2(0.0);
          float tintaF = 1.0;
          if (fram > 0.5) {
            off = (h21(fram) - 0.5) * vec2(2.6, 1.7);
            tintaF = 0.93 + 0.14 * h11(fram + 3.1);
          }
          float ys = yawD + off.x, es = el + off.y;
          vec3 c = texture2D(tCielo, vec2(ys / 360.0 + 0.5, (es + 12.0) / 90.0)).rgb;
          // il sole basso: disco, alone e raggi che girano piano
          vec2 ds = vec2((ys - SOLE.x) * cos(radians(es)), es - SOLE.y);
          float r = length(ds);
          float ang = atan(ds.y, ds.x);
          float raggi = (0.5 + 0.5 * sin(ang * 11.0 + 2.0 * sin(ang * 5.0 + uTempo * W(9.0)))) * (0.55 + 0.45 * sin(ang * 23.0 - uTempo * W(14.0) + 1.3));
          c += vec3(1.0, 0.8, 0.5) * raggi * exp(-r / 18.0) * smoothstep(1.6, 5.0, r) * 0.2;
          c += vec3(1.0, 0.86, 0.6) * exp(-r / 4.0) * 0.25;
          float aaS = fwidth(r) + 1e-3;
          c = mix(c, vec3(1.0, 0.97, 0.88), smoothstep(1.55 + aaS, 1.55 - aaS, r));
          // nuvole alte (passano davanti al dipinto e si spostano coi frammenti)
          float vn = (es + 2.0) / 48.0;
          if (vn > 0.0 && vn < 1.0) {
            vec4 nv = texture2D(tNuvole, vec2(ys / 120.0 + uTempo * S(2.0), vn));
            c = mix(c, nv.rgb, nv.a);
          }
          c *= tintaF;
          if (fram > 0.5) {
            vec2 dd = normalize(h21(fram + 7.7) - 0.5);
            c += vec3(1.0, 0.95, 0.9) * 0.06 * (0.5 + 0.5 * sin(dot(vec2(yawD, el), dd) * 0.35 + fram)) * (0.6 + 0.4 * sin(uTempo * W(90.0) + fram));
          }
          // le crepe: nelle fessure larghe e nei buchi si vede l'altro cielo, sul bordo un filo di luce (la luce
          // dell'aurora che passa), appena fuori un filo d'ombra (lo spessore del vetro) e un alone stretto; impulsi
          // che corrono lungo le crepe dagli epicentri verso fuori
          float aa = max(fwidth(sdf), 0.004);
          float dentro = smoothstep(aa, -aa, sdf) * inMappa;
          float onda = pow(0.5 + 0.5 * cos(TAU * lungo / 9.0 - uTempo * W(400.0)), 6.0);
          float respiro = 0.8 + 0.2 * sin(uTempo * W(150.0) + lungo * 0.2);
          // le crepe sottili sono fili di luce; dove la fessura si apre (vicino agli epicentri) e nei buchi si vede
          // l'altro cielo; lontano dagli epicentri i fili si spengono un poco
          float profondo = smoothstep(0.03, 0.09, -sdf) * (1.0 - smoothstep(8.0, 20.0, lungo));
          float vivo = mix(1.0, 0.55, smoothstep(10.0, 40.0, lungo));
          vec3 cFilo = mix(vec3(0.9, 0.93, 1.0), vec3(0.62, 0.96, 1.0), 0.3 + 0.7 * onda) * (1.0 + 0.35 * onda) * respiro;
          if (dentro > 0.0) {
            vec3 cd = profondo > 0.0 ? mix(cFilo, altroCielo(yawD, el) * (1.0 + 0.7 * onda), profondo) : cFilo;
            c = mix(c, cd, dentro * mix(vivo, 1.0, profondo));
          }
          float fuori = max(sdf, 0.0);
          float alone = exp(-fuori / 0.16) * (1.0 - dentro) * inMappa * vivo;
          c *= 1.0 - 0.1 * exp(-pow((sdf - 0.1) / 0.05, 2.0)) * inMappa * (1.0 - dentro);
          c = mix(c, c * vec3(0.9, 0.86, 1.08) + vec3(0.32, 0.3, 0.66) * 0.14, alone * 0.6);
          c += vec3(0.5, 0.85, 1.0) * alone * onda * 0.22;
          float filo = exp(-pow(sdf / max(0.04, aa * 1.2), 2.0)) * inMappa * profondo;
          c = mix(c, cFilo, filo);
          // bagliore attorno agli epicentri
          for (int i = 0; i < 6; i++) {
            vec3 e = uEpi[i];
            vec2 de = vec2((yawD - e.x) * cos(radians(el)), el - e.y);
            float re = length(de);
            c += vec3(0.6, 0.5, 1.0) * e.z * exp(-re / (0.9 + 1.4 * e.z)) * (0.2 + 0.1 * sin(uTempo * W(240.0) + float(i) * 1.7)) * uPronto;
          }
          // le torri di cumulonembi davanti al cielo (e alle sue crepe)
          float dT;
          vec4 tt = torri(tTorri, cameraPosition, d, dT);
          if (tt.a > 0.003) c = daS(mix(aS(c), aS(tt.rgb), tt.a * uPronto));
          c = mix(mix(vec3(0.97, 0.8, 0.66), vec3(0.45, 0.6, 0.85), smoothstep(-5.0, 40.0, el)), c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    // disegnato per ultimo tra gli opachi, sul fondo del buffer di profondità: i pixel coperti dall'isola, dal mare e
    // dalle rovine non lo calcolano nemmeno
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cielo-spezzato';
    m.renderOrder = 1000;
    m.frustumCulled = false;
    m.onBeforeRender = (_r, _sc, cam) => {
      m.position.copy(cam.position);
      if (m.parent) m.parent.worldToLocal(m.position);
      m.updateMatrixWorld();
    };
    gruppo.add(m);
  }

  // ---- Mare di nuvole: il piano (valli lilla, cime pesca e oro) e sopra, nello stesso shader, la base delle torri e
  //      tre file di cuscini che scorrono a distanze diverse (parallasse); disegnato dopo l'isola, solo dove si vede ----
  {
    const geo = R(new THREE.PlaneGeometry(5000, 5000, 1, 1));
    geo.rotateX(-PI / 2);
    geo.translate(0, CI.mare, -1500);
    const fasce = CI_FASCE.map(([t], i) => `
          { float df; vec4 k = fasciaCuscini(${t}, cameraPosition, dv, uF[${i}], uG[${i}], uTempo, scia, df);
            if (df < dist && k.a > 0.003) c = daS(mix(aS(c), aS(k.rgb), k.a * uPronto)); }`).join('');
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tRumore: { value: tRumore }, tCielo: { value: tCielo }, tTorri: { value: tTorri }, tMare1: { value: tMare1 }, tMare2: { value: tMare2 },
        uTempo: tempo, uPronto: pronto, uSole: { value: SOLE },
        uF: { value: CI_FASCE.map(([, r, y0, y1, per]) => new THREE.Vector4(r, y0, y1, per)) },
        uG: { value: CI_FASCE.map(([, , , , , giri, du]) => new THREE.Vector2(giri, du)) },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tTorri, tMare1, tMare2;
        uniform float uTempo, uPronto;
        uniform vec3 uSole;
        uniform vec4 uF[${CI_FASCE.length}];
        uniform vec2 uG[${CI_FASCE.length}];
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        ${GLSL_CILINDRI}
        void main() {
          vec2 p = vMondo.xz;
          vec2 flu = vec2(uTempo * S(16.0), uTempo * S(8.0));
          vec2 q = p * 0.04 + flu;
          vec2 q2 = p * 0.11 - flu * 1.5;
          float h = fbmT(q) * 0.62 + fbmT2(q2) * 0.38;
          // pendenza verso il sole (un campione spostato verso di lui): il fianco che sale verso il sole è in ombra,
          // quello che scende verso di noi prende la luce radente dell'oro
          vec2 sd = normalize(uSole.xz);
          float h2 = fbmT(q + sd * 0.12) * 0.62 + fbmT2(q2 + sd * 0.33) * 0.38;
          float verso = (h - h2) * 7.0;
          vec3 dv = normalize(vMondo - cameraPosition);
          float dist = length(vMondo - cameraPosition);
          // tra le file di cuscini: il corpo della nuvola in ombra (lilla, come il piede dei cuscini) fatto di gobbe
          // (rumore «a cavolfiore»: pieghe scure dove il rumore passa per il mezzo), la cima delle gobbe un po' accesa
          float gob = 1.0 - abs(2.0 * fbmT2(p * 0.085 + flu * 0.7 + 0.37) - 1.0);
          float gob2 = 1.0 - abs(2.0 * fbmT(p * 0.2 - flu * 0.9) - 1.0);
          float g = gob * 0.7 + gob2 * 0.3;
          vec3 c = mix(vec3(0.3, 0.23, 0.42), vec3(0.52, 0.38, 0.55), smoothstep(0.25, 0.75, g));
          c = mix(c, vec3(0.74, 0.5, 0.58), smoothstep(0.62, 0.9, g) * smoothstep(0.35, 0.7, h) * 0.8);
          c += vec3(0.5, 0.32, 0.18) * smoothstep(0.0, 0.5, verso) * smoothstep(0.5, 0.75, h) * 0.2;
          c *= 1.0 - 0.12 * smoothstep(0.0, -0.5, verso);
          c = mix(c, mix(vec3(0.36, 0.28, 0.48), vec3(0.6, 0.42, 0.56), smoothstep(0.35, 0.7, h)), smoothstep(90.0, 220.0, dist));
          // la scia del sole, solo lontano
          float dyaw = abs(atan(dv.x, -dv.z) - atan(uSole.x, -uSole.z));
          float giu = -degrees(asin(dv.y));
          c += vec3(1.0, 0.8, 0.5) * exp(-pow(dyaw / 0.22, 2.0)) * exp(-giu / 2.5) * smoothstep(150.0, 400.0, dist) * 0.4;
          // foschia: lontano il mare diventa il colore dell'orizzonte dipinto
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (-1.0 + 12.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(60.0, 420.0, dist) * uPronto);
          // la base delle torri e le file di cuscini, dalla più lontana alla più vicina
          float scia = exp(-pow(dyaw / 0.35, 2.0));
          float dT;
          vec4 tt = torri(tTorri, cameraPosition, dv, dT);
          if (dT < dist && tt.a > 0.003) c = daS(mix(aS(c), aS(tt.rgb), tt.a * uPronto));
          ${fasce}
          c = mix(vec3(0.95, 0.78, 0.7), c, uPronto);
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
    m.renderOrder = 900;                // dopo l'isola e le rovine: si calcola solo dove si vede
    gruppo.add(m);
  }

  // ---- Isole volanti, architetture, il bordo della nostra isola: tutto in una geometria ----
  const solidi = new Insieme();
  const ciuffi = [];
  const cascate = [];
  const sbuffi = [];
  const COL = {
    marmo: '#f3ede4', marmoOmbra: '#e6dccf', oro: '#d9a441', erba: '#9fbf5e', erbaScura: '#6f9a4a', terra: '#8c6656',
    roccia: '#b49aa0', rocciaScura: '#86728a', radice: '#6b4d52', corteccia: '#7a5a54',
  };
  const cMarmo = new THREE.Color(COL.marmo), cOro = new THREE.Color(COL.oro);

  // una isola con la sua roba: alberelli dorati, radici, cascata, rovine
  function isola(o) {
    const { pezzi, raggioA } = geometriaIsola(o);
    const mov = [o.dondola ?? 0.8, o.giri ?? 40, o.fase ?? rnd() * 6, 0];
    const top = 0.035 * o.r;
    for (const g of pezzi) solidi.aggiungi(g, { m: _m.makeTranslation(o.x, o.y, o.z).clone(), mov });
    // radici che pendono dall'orlo e da sotto
    for (let k = 0; k < (o.radici ?? 8); k++) {
      const a = rnd() * PI * 2, rr = raggioA(a) * (0.8 + rnd() * 0.18);
      const da = new THREE.Vector3(o.x + Math.cos(a) * rr, o.y - 0.5 - rnd() * 1.4, o.z + Math.sin(a) * rr);
      const lung = 1.5 + rnd() * (o.r * 0.4);
      solidi.aggiungi(geometriaRadice(rnd, da, lung, 0.04 + rnd() * 0.06), {
        colore: COL.radice, tipo: 5, mov: [mov[0], mov[1], mov[2], 0],
        ondeggiaDi: (p) => clamp((da.y - p.y) / lung, 0, 1) * 0.35,
      });
    }
    // alberelli dorati
    for (const [ax, az, h] of o.alberi ?? []) {
      const dr = Math.min(1, Math.hypot(ax, az) / o.r);
      const bx = o.x + ax, bz = o.z + az, by = o.y + top * (1 - dr * dr) - 0.05;
      const piega = (rnd() - 0.5) * 0.6;
      const tr = new THREE.CatmullRomCurve3([new THREE.Vector3(bx, by - 0.2, bz), new THREE.Vector3(bx + piega * 0.3, by + h * 0.35, bz), new THREE.Vector3(bx + piega, by + h * 0.7, bz + 0.2)]);
      solidi.aggiungi(tubo(tr, 8, 6, (t) => h * 0.05 * (1 - t * 0.6) * (t < 0.08 ? 1.5 : 1), true), { colore: COL.corteccia, tipo: 4, mov });
      const centro = new THREE.Vector3(bx + piega, by + h * 0.78, bz + 0.2);
      for (let c = 0; c < 9; c++) {
        const a = rnd() * PI * 2, e = (rnd() - 0.2) * 1.2;
        const nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e);
        const rr = h * 0.32;
        ciuffi.push({ p: [centro.x + nx * rr, centro.y + ny * rr * 0.7, centro.z + nz * rr], d: h * (0.45 + rnd() * 0.2), n: [nx, ny + 0.3, nz], cella: 2 + (c % 2), mov, vento: 0.06 });
      }
    }
    // cascata dall'orlo
    if (o.cascata) {
      const [a, lung, larg] = o.cascata;
      const rr = raggioA(a);
      cascate.push({ x: o.x + Math.cos(a) * rr * 0.98, y: o.y - 0.15, z: o.z + Math.sin(a) * rr * 0.98, a, lung, larg, mov });
      sbuffi.push({ p: [o.x + Math.cos(a) * (rr + 1.5), o.y - lung * 0.85, o.z + Math.sin(a) * (rr + 1.5)], d: larg * 3.2, colore: '#fbe8dc', alfa: 0.55, mov, seme: o.seme * 0.37 });
      sbuffi.push({ p: [o.x + Math.cos(a) * (rr + 2.5), o.y - lung * 1.0, o.z + Math.sin(a) * (rr + 2.5)], d: larg * 4.5, colore: '#f2d6d2', alfa: 0.4, mov, seme: o.seme * 0.71 });
    }
    // rovine sulla cima
    for (const r of o.rovine ?? []) r(o, mov, top);
    return mov;
  }

  // pezzi di architettura
  const colonna = (x, y, z, h, r, rotta, mov, seme, lati = 40) => {
    const g = geometriaColonna(h, r, rotta, seme, lati);
    solidi.aggiungi(g, {
      m: _m.makeTranslation(x, y, z).clone(), mov, tipo: 0,
      coloreDi: (p) => { const yl = p.y - y; return (yl > h - 0.8 && !rotta) || (yl > 0.12 && yl < 0.36) ? _c.copy(cOro).lerp(cMarmo, 0.35) : _c.copy(cMarmo); },
    });
  };
  const arcoAlto = (x, y, z, larg, alto, spess, ry, mov, rotto = 1) => {
    const { marmo, oro } = geometriaArcoAlto(larg, alto, spess, rotto);
    const m = new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromAxisAngle(_v.set(0, 1, 0), ry), _s.set(1, 1, 1));
    solidi.aggiungi(marmo, { m, colore: COL.marmo, tipo: 0, mov });
    for (const g of oro) solidi.aggiungi(g, { m, colore: COL.oro, tipo: 3, mov });
    // zoccoli delle gambe
    for (const sx of [-1, 1]) {
      if (rotto < 1 && sx > 0) continue;
      const z0 = tornio([[spess * 2.2, -0.3], [spess * 2.2, 0.25], [spess * 1.9, 0.35], [spess * 1.7, 0.5], [spess * 1.45, 0.62]], 16, (fi) => 1 + 0.06 * Math.cos(fi * 4));
      solidi.aggiungi(z0, { m: m.clone().multiply(_m.makeTranslation(sx * larg / 2, 0, 0)), colore: COL.marmoOmbra, tipo: 0, mov });
    }
  };
  const anello = (x, y, z, r, inclX, inclZ, giri, mov, largo = 0.075, spess = 0.028) => {
    for (const g of geometriaAnello(r, largo, spess)) {
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(inclX, 0, inclZ)));
      solidi.aggiungi(g, { m: _m.makeTranslation(x, y, z).clone(), colore: COL.oro, tipo: 3, mov, ruota: [x, y, z, giri] });
    }
  };

  // -- La nostra isola: il bordo di marmo e la roccia sotto il contorno (si vede ai fianchi dei promontori) --
  {
    const pts = CI_CONTORNO.map(([x, z]) => new THREE.Vector2(x, z));
    const nP = pts.length;
    const quote = [[0, 0, 0], [-0.32, 0.0, 0], [-0.38, 0.12, 1], [-1.6, 0.5, 1], [-3.4, 1.3, 1], [-6, 2.6, 1], [-9.5, 4.6, 1], [-14, 7.5, 1]];
    const pos = [], idx = [], tipi = [];
    for (let j = 0; j < quote.length; j++) {
      const [y, dentro] = quote[j];
      for (let i = 0; i < nP; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(nP - 1, i + 1)];
        _v.set(b.x - a.x, 0, b.y - a.y).normalize();          // tangente; l'interno è a destra andando da dx a sx: (−tz, tx)
        const nx = -_v.z, nz = _v.x;
        const ru = j > 1 ? Math.sin(i * 1.7 + j * 2.3) * 0.35 + Math.sin(i * 0.6 - j) * 0.5 : 0;
        const k = dentro + ru * (j / quote.length);
        pos.push(pts[i].x - nx * k, y + (j > 2 ? Math.sin(i * 2.1 + j) * 0.25 : 0), pts[i].y - nz * k);
      }
    }
    for (let j = 0; j < quote.length - 1; j++) for (let i = 0; i < nP - 1; i++) {
      const a = j * nP + i, b = a + 1, c = a + nP, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const cRoc = new THREE.Color(COL.roccia), cRocS = new THREE.Color(COL.rocciaScura);
    solidi.aggiungi(g, { tipo: 1, coloreDi: (p) => (p.y > -0.36 ? _c.copy(cMarmo).multiplyScalar(0.92) : _c.copy(cRoc).lerp(cRocS, clamp(-p.y / 14, 0, 1))) });
  }

  // -- Promontorio a sinistra: l'arco slanciato e attorno alla chiave due anelli d'oro che girano (una sfera armillare
  //    aperta) --
  arcoAlto(-12.6, 0, -11.6, 3.2, 9.2, 0.2, 0.35, null);
  anello(-12.6, 8.1, -11.6, 1.25, 1.25, 0.25, 7, [0.18, 30, 0.3, 0]);
  anello(-12.6, 8.1, -11.6, 1.65, 0.35, -0.3, -5, [0.18, 30, 0.3, 0], 0.06, 0.024);
  // -- Promontorio a destra: un colonnato in rovina (una colonna intera con un anello d'oro sopra il capitello, due
  //    spezzate e un moncone) e l'architrave caduto, di sbieco tra il pavimento e la colonna spezzata --
  colonna(9.9, 0, -11.4, 7.4, 0.42, 0, null, 11);
  colonna(13.7, 0, -12.6, 7.4, 0.42, 4.9, null, 12);
  colonna(17.5, 0, -13.6, 7.4, 0.42, 2.5, null, 13);
  colonna(21.2, 0, -14.4, 7.4, 0.42, 1.0, null, 14);
  {
    const prof = [[-0.62, 0], [0.62, 0], [0.62, 0.42], [0.7, 0.48], [0.7, 0.62], [0.56, 0.66], [0.56, 0.86], [0.78, 0.92], [0.78, 1.08], [-0.78, 1.08], [-0.78, 0.92], [-0.56, 0.86], [-0.56, 0.66], [-0.7, 0.62], [-0.7, 0.48], [-0.62, 0.42]];
    const tr = estrusione(prof, -0.9, 4.95, (u) => (u > 0.5 ? -0.35 - 0.25 * Math.sin(u * 20) : 0));
    const pa = tr.attributes.position, col = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      (y > 0.47 && y < 0.63 ? _c.copy(cOro) : _c.copy(cMarmo)).toArray(col, i * 3);
    }
    tr.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // il capo intero a terra davanti alla seconda colonna, il capo spezzato appoggiato sul moncone della terza
    const m = new THREE.Matrix4().compose(_p.set(14.07, 0.33, -11.07), _q.setFromEuler(new THREE.Euler(0, 0.611, 0.44, 'YZX')), _s.set(1, 1, 1));
    solidi.aggiungi(tr, { m, tipo: 0 });
  }
  anello(9.9, 8.25, -11.4, 0.72, 1.2, 0.25, 9, [0.12, 36, 2.2, 0], 0.055, 0.022);
  // -- Rocchi caduti, un capitello e una lastra spezzata ai lati, davanti (|x| > 13) --
  {
    // un rocchio scanalato con gli spigoli sbrecciati; i due più lunghi hanno un capo spezzato
    const rocchio = (x, z, r, l, ry) => {
      const f = [rnd() * 6, rnd() * 6, rnd() * 6], rotto = l > 1.05;
      const prof = [[r * 0.93, -l / 2], [r, -l / 2 + 0.05], [r, -l / 2 + 0.22], [r, 0], [r, l / 2 - 0.22], [r, l / 2 - 0.05], [r * 0.93, l / 2]];
      const sagoma = (fi, y, j) => {
        const capo = j <= 1 || j >= prof.length - 2 ? 1 : 0;
        const sbrecco = capo * 0.09 * Math.max(0, Math.sin(fi * 3 + f[0] + j) * Math.sin(fi * 5 + f[1]));
        return (1 + 0.035 * Math.cos(fi * 20)) * (1 - sbrecco);
      };
      const g = tornio(prof, 40, sagoma, rotto ? (fi) => -0.16 * (0.5 + 0.5 * Math.sin(fi * 3 + f[2])) - 0.1 * Math.max(0, Math.sin(fi * 7 + f[0])) : null);
      g.applyMatrix4(new THREE.Matrix4().makeRotationZ(PI / 2));
      const m = new THREE.Matrix4().compose(_p.set(x, r * 0.97, z), _q.setFromAxisAngle(_v.set(0, 1, 0), ry), _s.set(1, 1, 1));
      solidi.aggiungi(g, { m, colore: COL.marmo, tipo: 0 });
    };
    rocchio(-15.2, -3.2, 0.42, 1.1, 0.4);
    rocchio(-16.4, -1.2, 0.42, 0.9, -0.3);
    rocchio(16.0, -2.6, 0.42, 1.2, -0.7);
    rocchio(18.5, -8.5, 0.42, 1.0, 0.2);
    const cap = geometriaCapitello(0.42);
    cap.translate(0, -0.37, 0);
    solidi.aggiungi(cap, { m: new THREE.Matrix4().compose(_p.set(15.0, 0.58, 0.6), _q.setFromEuler(new THREE.Euler(0.15, 0.6, 1.5)), _s.set(1, 1, 1)), tipo: 0, colore: COL.marmo });
  }

  // -- Erba e fiori lungo il bordo e attorno alle rovine --
  {
    const cE = new THREE.Color('#8db054'), cE2 = new THREE.Color('#b9c86a');
    const fioriC = ['#fff4d8', '#ffd0dc', '#ffe28a', '#e8d4ff'];
    const metti = (x, z, s) => {
      for (const pz of ciuffoErba(rnd, 0.32 * s, 9, rnd() < 0.55 ? 1 + Math.floor(rnd() * 2) : 0)) {
        const m = new THREE.Matrix4().compose(_p.set(x, 0, z), _q.setFromAxisAngle(_v.set(0, 1, 0), rnd() * 6), _s.set(s, s, s));
        if (pz.fiore) solidi.aggiungi(pz.geo, { m, colore: fioriC[Math.floor(rnd() * fioriC.length)], tipo: 6, ondeggiaDi: (p) => clamp(p.y / 0.4, 0, 1) * 0.03 });
        else solidi.aggiungi(pz.geo, { m, tipo: 2, coloreDi: (p) => _c.copy(cE).lerp(cE2, clamp(p.y / 0.35, 0, 1)), ondeggiaDi: (p) => clamp(p.y / 0.4, 0, 1) * 0.04 });
      }
    };
    // a cespi lungo il bordo: gruppi di 2-7 ciuffi a distanze irregolari, più radi al centro, qualche ciuffo sparso
    // più dentro
    let resto = 0;
    for (let i = 0; i < CI_CONTORNO.length - 1; i++) {
      const [x0, z0] = CI_CONTORNO[i], [x1, z1] = CI_CONTORNO[i + 1];
      const l = Math.hypot(x1 - x0, z1 - z0);
      const ix = (z1 - z0) / l, iz = -(x1 - x0) / l;          // verso l'interno (il contorno va da destra a sinistra)
      let d = resto;
      while (d < l) {
        const t = d / l, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const centro = Math.abs(x) < 7.5;
        const nc = centro ? 1 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 6);
        for (let k = 0; k < nc; k++) {
          const dd = 0.2 + rnd() * (centro ? 0.4 : 0.9), lat = (rnd() - 0.5) * 1.0;
          metti(x + (x1 - x0) / l * lat + ix * dd, z + (z1 - z0) / l * lat + iz * dd, (centro ? 0.6 : 0.75) + rnd() * 0.8);
        }
        d += (centro ? 1.6 : 1.0) + rnd() * (centro ? 2.6 : 2.2);
      }
      resto = d - l;
    }
    for (const [x, z, n] of [[-12.6, -11.6, 10], [11.8, -12.0, 8], [17.5, -13.6, 6], [21.2, -14.4, 5], [-15.5, -2.4, 5], [16.2, -2.0, 5], [15.0, 0.6, 4]]) {
      for (let k = 0; k < n; k++) metti(x + (rnd() - 0.5) * 3.2, z + (rnd() - 0.5) * 2.6, 0.7 + rnd() * 0.8);
    }
  }

  // -- Le isole lontane --
  const rovinaArcoRotto = (o, mov, top) => arcoAlto(o.x + o.r * 0.1, o.y + top * 0.4, o.z, o.r * 0.42, o.r * 0.95, o.r * 0.03, 0.4, mov, 0.62);
  const rovinaColonnato = (o, mov, top) => {
    for (let k = 0; k < 4; k++) colonna(o.x - o.r * 0.45 + k * o.r * 0.3, o.y + top * 0.4, o.z - o.r * 0.1 - k * 0.6, o.r * 0.6, o.r * 0.035, k === 2 ? o.r * 0.3 : 0, mov, 40 + k, 16);
  };
  const rovinaTempietto = (o, mov, top) => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2;
      colonna(o.x + Math.cos(a) * o.r * 0.32, o.y + top * 0.4, o.z + Math.sin(a) * o.r * 0.32, o.r * 0.5, o.r * 0.03, k === 4 ? o.r * 0.22 : 0, mov, 60 + k, 12);
    }
    anello(o.x, o.y + o.r * 0.75, o.z, o.r * 0.42, 0.0, 0.0, 6, mov);
  };
  isola({ x: -46, y: 1.5, z: -62, r: 13, h: 24, seme: 101, dondola: 0.9, giri: 36, alberi: [[-5, -2, 4.2], [-2, 3, 3.4], [4, -4, 3.8]], cascata: [PI * 0.45, 30, 2.6], rovine: [rovinaArcoRotto], radici: 12 });
  isola({ x: 54, y: 5, z: -84, r: 12, h: 22, seme: 102, dondola: 1.1, giri: 30, alberi: [[5, 2, 3.6], [-6, -3, 3.0]], cascata: [PI * 0.62, 34, 2.2], rovine: [rovinaColonnato], radici: 10 });
  isola({ x: 8, y: -9, z: -150, r: 10, h: 18, seme: 103, dondola: 0.7, giri: 28, alberi: [[-4, 1, 3.0]], rovine: [rovinaTempietto], radici: 8, na: 30 });
  isola({ x: 33, y: 18.5, z: -50, r: 5.5, h: 11, seme: 104, dondola: 0.6, giri: 45, alberi: [[-1, 0.5, 2.6]], cascata: [PI * 0.55, 22, 1.2], radici: 7, na: 30, sotto: 2 });
  isola({ x: -118, y: 24, z: -215, r: 16, h: 28, seme: 105, dondola: 1.2, giri: 24, alberi: [[3, -2, 5]], rovine: [rovinaArcoRotto], radici: 6, na: 28 });
  isola({ x: 128, y: -4, z: -255, r: 18, h: 30, seme: 106, dondola: 1.3, giri: 22, alberi: [[-6, 2, 5.5], [5, -5, 4.5]], cascata: [PI * 0.7, 40, 4], radici: 6, na: 28 });
  isola({ x: 30, y: 64, z: -150, r: 6, h: 12, seme: 107, dondola: 0.8, giri: 33, alberi: [[0, 0, 2.6]], radici: 5, na: 24, sotto: 2 });
  isola({ x: -70, y: -2, z: -130, r: 7, h: 13, seme: 108, dondola: 0.9, giri: 38, radici: 5, na: 24, sotto: 2 });
  isola({ x: 95, y: 26, z: -175, r: 6, h: 11, seme: 109, dondola: 0.7, giri: 40, radici: 4, na: 24, sotto: 2 });

  const matSolidi = materialeSolido(R, {
    chiave: CHIAVE, sole: SOLE, ombra: '#8c7fae', luce: '#fff0dc', cielo: '#b4c4ee', rimbalzo: '#f0b8a8', bordo: '#ffe0a0',
    foschiaDa: [40, 300, 0.92], tCielo, pronto,
  }, tempo);
  const mSolidi = new THREE.Mesh(solidi.geometria(R), matSolidi);
  mSolidi.name = 'isole-e-rovine';
  mSolidi.frustumCulled = false;
  gruppo.add(mSolidi);

  // ---- Chiome dorate degli alberelli ----
  if (ciuffi.length) {
    gruppo.add(creaChiome(R, ciuffi, {
      atlante: tCiuffi, tCielo, pronto, chiave: CHIAVE, sole: SOLE,
      ombra: '#9a7a78', medio: '#e0a848', luce: '#ffe08a', bordo: '#fff4c4', foschiaDa: [40, 300, 0.92], nome: 'chiome-dorate',
    }, tempo));
  }

  // ---- Cascate: nastri che cadono dall'orlo e si sciolgono in nebbia prima delle nuvole ----
  if (cascate.length) {
    const pos = [], uv = [], mov = [], dati = [], idx = [];
    for (const c of cascate) {
      const b = pos.length / 3;
      const nS = 16;
      const fuori = new THREE.Vector3(Math.cos(c.a), 0, Math.sin(c.a));
      // il nastro guarda verso la camera di base
      const lato = new THREE.Vector3(0, 0, 0).set(-fuori.z, 0, fuori.x);
      for (let j = 0; j <= nS; j++) {
        const t = j / nS;
        const dOut = 0.6 + 2.2 * Math.sqrt(t);
        const y = c.y - c.lung * t;
        const w = c.larg * (1 + 0.9 * t);
        for (const s of [-1, 1]) {
          pos.push(c.x + fuori.x * dOut + lato.x * s * w * 0.5, y, c.z + fuori.z * dOut + lato.z * s * w * 0.5);
          uv.push(s < 0 ? 0 : 1, t);
          mov.push(c.mov[0], c.mov[1], c.mov[2], 0);
          dati.push(c.lung, c.larg);
        }
        if (j < nS) idx.push(b + j * 2, b + j * 2 + 1, b + j * 2 + 2, b + j * 2 + 1, b + j * 2 + 3, b + j * 2 + 2);
      }
    }
    const geo = R(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aMov', new THREE.Float32BufferAttribute(mov, 4));
    geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 2));
    geo.setIndex(idx);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore }, uPronto: pronto },
      vertexShader: /* glsl */`
        attribute vec4 aMov; attribute vec2 aDati;
        uniform float uTempo;
        varying vec2 vUv; varying vec2 vDati; varying vec3 vMondo;
        ${GLSL_TEMPO}
        void main() {
          vUv = uv; vDati = aDati;
          vec3 p = position;
          p.y += aMov.x * sin(uTempo * W(aMov.y) + aMov.z);
          vec4 w = modelMatrix * vec4(p, 1.0);
          vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        varying vec2 vUv; varying vec2 vDati; varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        void main() {
          float giu = vUv.y * vDati.x / 4.0;
          float s = fbmT(vec2(vUv.x * 4.0 + vDati.y, giu - uTempo * S(8.0 * 180.0)));
          float s2 = fbmT2(vec2(vUv.x * 9.0 - vDati.y, giu * 1.7 - uTempo * S(8.0 * 260.0)));
          float fili = smoothstep(0.35, 0.75, s * 0.6 + s2 * 0.5);
          float bordo = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          float a = (0.35 + 0.65 * fili) * bordo * (1.0 - smoothstep(0.35, 0.95, vUv.y + (s - 0.5) * 0.3)) * smoothstep(0.0, 0.03, vUv.y);
          a *= uPronto * 0.9;
          if (a < 0.004) discard;
          vec3 c = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.97, 0.9), fili);
          c = mix(c, vec3(1.0, 0.86, 0.76), smoothstep(0.3, 0.9, vUv.y) * 0.6);
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cascate'; m.frustumCulled = false; m.renderOrder = 1;
    gruppo.add(m);
  }

  // ---- Nebbia che sale dal vuoto oltre il bordo, sbuffi delle cascate e ciuffi di nuvola tra le isole ----
  gruppo.add(creaVeli(R, [
    { x: -6, y: -10, z: -15, w: 70, h: 9, colore: '#f6d2c4', alfa: 0.55, vel: 3, scala: 0.04, seme: 1.1, basso: 0.4, cima: 0.62 },
    { x: 18, y: -12, z: -26, w: 110, h: 11, colore: '#efc6c6', alfa: 0.55, vel: 2, scala: 0.03, seme: 2.7, basso: 0.4, cima: 0.6 },
    { x: -30, y: -14, z: -42, w: 150, h: 13, colore: '#e8c0cc', alfa: 0.5, vel: 2, scala: 0.025, seme: 4.2, basso: 0.4, cima: 0.58 },
  ], tempo, 'nebbia-dal-vuoto', -800));
  for (const [x, y, z, d, a] of [[-30, -4, -48, 14, 0.5], [38, 0, -70, 16, 0.45], [-90, 14, -170, 30, 0.4], [100, -10, -200, 34, 0.4], [16, -18, -120, 26, 0.45]]) {
    sbuffi.push({ p: [x, y, z], d, colore: '#fbe0d0', alfa: a, mov: [0.6, 20, rnd() * 6], seme: rnd() * 10 });
  }
  gruppo.add(creaNuvolette(R, sbuffi, tempo, 'sbuffi', 1));

  // ---- Frammenti di cielo: schegge di vetro sottili (triangoli allungati) che dentro mostrano l'altro cielo (la notte
  //      con le stelle e l'aurora, vista attraverso con la parallasse), riflettono il tramonto quando girano di taglio,
  //      hanno il filo di luce delle crepe e lampeggiano quando riflettono il sole ----
  {
    const n = 18;
    const pos = [], bari = [], lato = [];
    const tri = [[0.05, 1.0], [-0.62, -0.6], [0.7, -0.38]];
    const sp = 0.03;
    for (const [zz, ord] of [[sp, [0, 1, 2]], [-sp, [0, 2, 1]]]) for (const i of ord) { pos.push(tri[i][0], tri[i][1], zz); bari.push(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); lato.push(0); }
    for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3];
      for (const [x, y, z] of [[a[0], a[1], sp], [b[0], b[1], sp], [b[0], b[1], -sp], [a[0], a[1], sp], [b[0], b[1], -sp], [a[0], a[1], -sp]]) { pos.push(x, y, z); bari.push(0.3, 0.3, 0.3); lato.push(1); }
    }
    const base = new THREE.BufferGeometry();
    base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    base.computeVertexNormals();
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('normal', base.attributes.normal);
    geo.setAttribute('aBari', new THREE.Float32BufferAttribute(bari, 3));
    geo.setAttribute('aLato', new THREE.Float32BufferAttribute(lato, 1));
    const aC = new Float32Array(n * 4), aA = new Float32Array(n * 4), aF = new Float32Array(n * 4), aS = new Float32Array(n * 2);
    // pochi vicini, ai lati e in alto; altri a mezza distanza; i grandi lontani. Mai nella zona della lotta né davanti
    // ai due buchi del cielo.
    for (let i = 0; i < n; i++) {
      let x, y, z, d;
      if (i < 5) { x = (i % 2 ? -1 : 1) * (13 + rnd() * 8); y = 6.5 + rnd() * 6; z = -5 - rnd() * 12; d = 0.35 + rnd() * 0.35; }
      else if (i < 13) { x = (rnd() - 0.5) * 80; y = 5 + rnd() * 18; z = -20 - rnd() * 40; d = 0.8 + rnd() * 0.8; }
      else { x = (rnd() - 0.5) * 180; y = 8 + rnd() * 30; z = -80 - rnd() * 80; d = 2.2 + rnd() * 1.8; }
      if (Math.abs(x) < 12 && z > -10) z = -10 - rnd() * 6;
      const yaw = Math.atan2(x, 14 - z) / GR, el = Math.atan2(y - 3.5, Math.hypot(x, 14 - z)) / GR;
      for (const [ey, ee, ff] of CI.epicentri) if (Math.hypot(yaw - ey, el - ee) < 4 + 4 * ff) x += (x < 0 ? -1 : 1) * (6 + 6 * ff) * (-z / 40);
      _v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      aC.set([x, y, z, d], i * 4);
      aA.set([_v.x, _v.y, _v.z, (rnd() < 0.5 ? -1 : 1) * (6 + Math.floor(rnd() * 16))], i * 4);
      aF.set([rnd() * 6.3, rnd() < 0.7 ? 0 : 1, 0.25 + rnd() * 0.5, 18 + Math.floor(rnd() * 20)], i * 4);
      aS.set([0.55 + rnd() * 0.5, 0.9 + rnd() * 0.9], i * 2);
    }
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4));
    geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4));
    geo.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
    geo.instanceCount = n;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore }, tCielo: { value: tCielo }, uSole: { value: SOLE }, uPronto: pronto },
      vertexShader: /* glsl */`
        attribute vec3 aBari; attribute float aLato;
        attribute vec4 aC, aA, aF; attribute vec2 aS;
        uniform float uTempo;
        varying vec3 vBari, vN, vMondo; varying float vLato, vVar, vFase;
        ${GLSL_TEMPO}
        vec3 ruota(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
        void main() {
          vBari = aBari; vLato = aLato; vVar = aF.y; vFase = aF.x;
          float a = aF.x + uTempo * W(aA.w);
          vec3 q = position * vec3(aS, 1.0) * aC.w;
          vec3 p = ruota(q, aA.xyz, a);
          vN = ruota(normalize(normal / vec3(aS, 1.0)), aA.xyz, a);
          p += aC.xyz;
          p.y += aF.z * sin(uTempo * W(aF.w) + aF.x);
          vMondo = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        uniform vec3 uSole;
        uniform sampler2D tCielo;
        varying vec3 vBari, vN, vMondo; varying float vLato, vVar, vFase;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main() {
          vec3 dv = normalize(vMondo - cameraPosition);
          vec3 n = normalize(vN);
          if (dot(n, dv) > 0.0) n = -n;
          float cosv = abs(dot(n, dv));
          float yawD = degrees(atan(dv.x, -dv.z)), el = degrees(asin(dv.y));
          vec3 c;
          if (gl_FrontFacing) {
            // il davanti è un pezzo della volta caduto giù: mostra il cielo di più in alto (azzurro e lilla sopra il
            // tramonto), con una velatura che scorre sul vetro
            vec2 off = vec2(sin(vFase * 3.1) * 12.0, 9.0 + 7.0 * cos(vFase * 2.3));
            c = texture2D(tCielo, vec2((yawD + off.x) / 360.0 + 0.5, (clamp(el + off.y, -12.0, 78.0) + 12.0) / 90.0)).rgb;
            c *= 1.04 + 0.1 * sin(dot(vBari, vec3(5.0, -3.0, 2.0)) + vFase);
            c = mix(vec3(0.95, 0.8, 0.72), c, uPronto);
            c += vec3(1.0, 0.9, 0.75) * 0.3 * pow(1.0 - cosv, 2.0);
          } else {
            // il dietro è la notte dell'altro cielo, con le stelle e, in alcuni, l'aurora
            float yy = yawD + vFase * 50.0, ee = el + 8.0;
            c = mix(vec3(0.03, 0.03, 0.13), vec3(0.2, 0.08, 0.38), smoothstep(-10.0, 35.0, ee + (fbmT(vec2(yy * 0.05 + uTempo * S(8.0), ee * 0.04)) - 0.5) * 30.0));
            if (vVar > 0.5) {
              float cort = fbmT(vec2(yy * 0.06 + uTempo * S(8.0), ee * 0.03));
              c += mix(vec3(0.2, 1.0, 0.72), vec3(0.78, 0.4, 1.0), cort) * exp(-pow((ee - 12.0 - 20.0 * (cort - 0.5)) / 6.0, 2.0)) * 0.7;
            }
            vec2 g = vec2(yy, ee) / 0.5;
            float h = h12(floor(g));
            c += vec3(1.0, 0.96, 1.0) * smoothstep(0.94, 1.0, h) * smoothstep(0.24, 0.0, length(fract(g) - 0.5)) * 1.3;
          }
          vec3 r = reflect(dv, n);
          // il filo di luce sul bordo (come le crepe) e i fianchi accesi
          float e = min(min(vBari.x, vBari.y), vBari.z);
          float aa = fwidth(e) + 1e-4;
          float bordo = 1.0 - smoothstep(0.035 - aa, 0.035 + aa, e);
          vec3 cb = vec3(1.0, 0.96, 0.88);
          c = mix(c, cb, max(bordo, vLato) * 0.9);
          c += vec3(0.6, 0.85, 1.0) * 0.18 * (1.0 - smoothstep(0.0, 0.2, e));
          // lampo quando riflette il sole verso di noi
          c += vec3(1.0, 0.92, 0.75) * pow(max(dot(r, uSole), 0.0), 40.0) * 2.0;
          c = mix(vec3(0.9, 0.85, 1.0), c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide, fog: false,
    }));
    base.dispose();
    const m = new THREE.Mesh(geo, mat);
    m.name = 'frammenti-di-cielo'; m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Il pavimento: lastre di marmo con gli intarsi d'oro consumati, erba e fiorellini nei giunti ----
  {
    const forma = new THREE.Shape();
    forma.moveTo(-36, -30);
    forma.lineTo(36, -30);
    for (const [x, z] of CI_CONTORNO) forma.lineTo(x, -z);
    forma.lineTo(-36, -30);
    const geo = R(new THREE.ShapeGeometry(forma, 4));
    geo.rotateX(-PI / 2);
    // distanza dal bordo (dietro) in una texturina: 0 sul bordo, 1 a 6 m
    const NX = 144, NZ = 48, X0 = -36, X1 = 36, Z0 = -18, Z1 = 6;
    const dati = new Uint8Array(NX * NZ * 4);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + ((i + 0.5) / NX) * (X1 - X0), z = Z0 + ((j + 0.5) / NZ) * (Z1 - Z0);
      let d = 1e9;
      for (let k = 0; k < CI_CONTORNO.length - 1; k++) {
        const [ax, az] = CI_CONTORNO[k], [bx, bz] = CI_CONTORNO[k + 1];
        const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
        const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
        d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
      }
      const v = Math.round(clamp(d / 6, 0, 1) * 255);
      dati.set([v, v, v, 255], (j * NX + i) * 4);
    }
    const tBordo = R(new THREE.DataTexture(dati, NX, NZ, THREE.RGBAFormat));
    tBordo.magFilter = tBordo.minFilter = THREE.LinearFilter;
    tBordo.needsUpdate = true;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tRumore: { value: tRumore }, tCielo: { value: tCielo }, tBordo: { value: tBordo }, uSole: { value: SOLE }, uChiave: { value: CHIAVE },
        uPronto: pronto, uTempo: tempo, uReg: { value: new THREE.Vector4(X0, X1, Z0, Z1) },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tBordo;
        uniform vec3 uSole, uChiave;
        uniform vec4 uReg;
        uniform float uPronto, uTempo;
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main() {
          vec2 p = vMondo.xz;
          // lastre grandi: file da 2,2 m, larghezze diverse per fila, giunti sfalsati
          float fila = floor(p.y / 2.2);
          float larg = 2.4 + 1.3 * h12(vec2(fila, 3.7));
          float sx = p.x + h12(vec2(fila, 9.1)) * larg;
          float col = floor(sx / larg);
          vec2 f = vec2(fract(sx / larg) * larg, fract(p.y / 2.2) * 2.2);
          vec2 dd = min(f, vec2(larg, 2.2) - f);
          float dj = min(dd.x, dd.y);
          float id = h12(vec2(col, fila));
          float fw = fwidth(dj) + 1e-4;
          float giunto = 1.0 - smoothstep(0.016 - fw, 0.016 + fw, dj);
          float spigolo = 1.0 - smoothstep(0.0, 0.1, dj);                      // spigoli consumati, appena più scuri
          // intarsio d'oro: un filo parallelo ai giunti su qualche lastra, consumato a tratti
          float oro = (1.0 - smoothstep(0.011 - fw, 0.011 + fw, abs(dj - 0.17))) * step(0.5, h12(vec2(col, fila) + 4.4));
          oro *= smoothstep(0.38, 0.62, fbmT(p * 0.8 + id * 13.0));
          vec3 marmo = mix(vec3(0.85, 0.78, 0.7), vec3(0.92, 0.86, 0.78), fract(id * 7.3));
          marmo = mix(marmo, vec3(0.84, 0.79, 0.81), step(0.82, fract(id * 3.1)) * 0.6);
          float ven = fbmT(p * 0.28 + id * 5.0);
          marmo = mix(marmo, vec3(0.76, 0.68, 0.7), (1.0 - smoothstep(0.0, 0.022 + fw * 0.3, abs(ven - 0.5))) * 0.22);
          marmo *= 0.95 + 0.07 * fbmT2(p * 0.45 + id);
          vec3 c = marmo * (1.0 - 0.06 * spigolo);
          c = mix(c, vec3(0.8, 0.6, 0.27), oro * 0.7);
          c = mix(c, vec3(0.56, 0.48, 0.45), giunto * 0.75);
          // muschio ed erba nei giunti e sulle lastre vicino al bordo, qualche fiorellino
          vec2 ub = vec2((p.x - uReg.x) / (uReg.y - uReg.x), (p.y - uReg.z) / (uReg.w - uReg.z));
          float db = texture2D(tBordo, clamp(ub, 0.0, 1.0)).r * 6.0;
          float invade = 1.0 - smoothstep(0.15, 1.2, db + (fbmT(p * 1.6) - 0.5) * 1.3);
          float nelGiunto = giunto * (1.0 - smoothstep(1.0, 3.2, db + (fbmT2(p * 0.7) - 0.5) * 3.0));
          vec3 erba = mix(vec3(0.4, 0.5, 0.25), vec3(0.62, 0.66, 0.32), rumT(p * 2.6));
          float verde = max(nelGiunto * 0.9, invade * 0.85);
          c = mix(c, erba, verde);
          vec2 gf = p / 0.22;
          vec2 cf = floor(gf);
          float fiore = (1.0 - smoothstep(0.1, 0.22, length(fract(gf) - 0.5 - (vec2(h12(cf + 1.3), h12(cf + 2.9)) - 0.5) * 0.4))) * step(0.86, h12(cf + 0.5)) * invade;
          c = mix(c, mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.76, 0.84), step(0.5, h12(cf + 5.5))), fiore);
          // il bordo della lastra sul vuoto: un filo più scuro
          c *= 0.84 + 0.16 * smoothstep(0.0, 0.12, db);
          // riflesso morbido del cielo sul marmo levigato e la lucentezza calda verso il sole basso
          vec3 v = normalize(cameraPosition - vMondo);
          vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
          float fres = pow(1.0 - max(v.y, 0.0), 4.0);
          vec3 rifl = texture2D(tCielo, vec2(atan(r.x, -r.z) / 6.2831853 + 0.5, (degrees(asin(r.y)) + 12.0) / 90.0)).rgb;
          float lucido = (1.0 - giunto) * (1.0 - verde) * (1.0 - fiore);
          c = mix(c, rifl, fres * 0.38 * lucido * uPronto);
          c += vec3(1.0, 0.76, 0.46) * pow(max(dot(r, uSole), 0.0), 10.0) * 0.22 * lucido;
          // ombre di nuvole che passano piano, e il pavimento più scuro verso chi guarda
          float nub = fbmT(p * 0.028 + vec2(uTempo * S(16.0), uTempo * S(8.0)));
          c *= mix(vec3(1.0), vec3(0.78, 0.75, 0.9), smoothstep(0.44, 0.66, nub) * 0.7);
          c *= 0.78 + 0.22 * smoothstep(8.0, -2.0, p.y);
          c *= vec3(0.93, 0.88, 0.9);
          vec3 dv = -v;
          float dist = length(vMondo - cameraPosition);
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, 14.0 / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(30.0, 140.0, dist) * 0.8 * uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'pavimento-di-marmo';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Pulviscolo dorato, piume che girano, uno stormo che plana ----
  const polvere = creaParticelle(R, {
    n: 220, seme: 77, tempo, nome: 'pulviscolo-dorato', forma: 0, additivo: true, min: [-30, -2, -26], taglia: [60, 16, 34],
    dim: [0.04, 0.12], vel: [2, 3, 1], oscilla: [0.8, 0.6, 0.8], colore: '#ffd890', colore2: '#ffffff', opacita: 0.55, ordine: 4,
  });
  gruppo.add(polvere);
  const piume = creaParticelle(R, {
    n: 34, seme: 78, tempo, nome: 'piume', forma: 1, min: [-26, -1, -24], taglia: [52, 15, 30],
    dim: [0.18, 0.32], vel: [3, -2, 1], oscilla: [1.4, 0.8, 1.2], colore: '#fffaf0', colore2: '#ffe6c0', opacita: 0.95, ordine: 4,
  });
  gruppo.add(piume);
  const stormo = creaStormo(R, rnd, 11, '#6a5670', { cx: -10, cy: 22, cz: -95, rx: 70, rz: 30, w: 0.035, fase: 2.0 });
  gruppo.add(stormo);
  agg.push((dt, t) => stormo.userData.aggiorna(t));

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 6611, detriti: ['#f4efe6', '#e8b84a', '#c9a24a', '#8fb8e8', '#9a6cf0', '#7ff0f0'], polvere: ['#fff2dc', '#d9b8c8'] },
  };
}

// =============================================================================================
// Registrazione
// =============================================================================================
registraArena({
  id: 'cielo',
  nome: 'Il Cielo Spezzato',
  descrizione: 'Un’isola di marmo bianco sospesa sopra un mare di nuvole al tramonto: il cielo è crepato come un vetro e dalle fessure si vede una notte stellata che pulsa di luce.',
  coloreTema: '#ffd36b',
}, costruisciCielo);
