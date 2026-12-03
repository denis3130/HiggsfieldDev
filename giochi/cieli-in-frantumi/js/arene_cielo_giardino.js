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
const { caricatore, texturaRumore, GLSL_FBM_T, GLSL_DITHER, geometriaMasso, geometriaTronco, ZC, TH_MAX } = KIT_DIPINTI;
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
// livello: quota dell'acqua (sotto, la forma si schiaccia sul pelo dell'acqua e sopra c'è la fascia bagnata);
// specchio: l'immagine riflessa (ribaltata attorno al livello, vista dalla camera specchiata, tinta dall'acqua).
function materialeSolido(R, o, tempo, vento) {
  return R(new THREE.ShaderMaterial({
    defines: o.specchio ? { SPECCHIO: 1 } : {},
    uniforms: {
      uTempo: tempo, uVento: vento ?? { value: 0 }, uLivello: { value: o.livello ?? -1e9 }, uAcqua: { value: new THREE.Color(o.acqua ?? '#000000') },
      uChiave: { value: o.chiave.clone().normalize() }, uSole: { value: o.sole.clone().normalize() },
      uOmbra: { value: new THREE.Color(o.ombra) }, uLuce: { value: new THREE.Color(o.luce) },
      uCielo: { value: new THREE.Color(o.cielo) }, uRimbalzo: { value: new THREE.Color(o.rimbalzo) },
      uBordo: { value: new THREE.Color(o.bordo) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
      tCielo: { value: o.tCielo }, uPronto: o.pronto,
    },
    vertexShader: /* glsl */`
      attribute vec4 aMov, aRuota;
      attribute float aTipo;
      uniform float uLivello;
      varying vec3 vN, vMondo, vLoc, vCol;
      varying float vTipo, vSopra;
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
        vSopra = w.y - uLivello;
        vN = normalize(mat3(modelMatrix) * rn);
        w.y = max(w.y, uLivello);                         // sotto l'acqua: schiacciato sul pelo (non si vede)
        #ifdef SPECCHIO
          w.y = 2.0 * uLivello - w.y;
          float ff = w.x * 0.9 + w.z * 1.3;
          w.x += (sin(uTempo * W(260.0) + ff * 2.1) * 0.6 + sin(uTempo * W(410.0) - ff * 3.7) * 0.4) * 0.025 * (1.0 + 0.2 * vSopra);
          if (aTipo > 6.5) w.xyz = vec3(0.0, uLivello - 50.0, 0.0);   // le ninfee non hanno immagine
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uChiave, uSole, uOmbra, uLuce, uCielo, uRimbalzo, uBordo, uFoschiaDa, uAcqua;
      uniform sampler2D tCielo;
      uniform float uPronto, uLivello;
      varying vec3 vN, vMondo, vLoc, vCol;
      varying float vTipo, vSopra;
      ${GLSL_RUMORE}
      void main() {
        vec3 n = normalize(vN);
        vec3 cam = cameraPosition;
        #ifdef SPECCHIO
          if (gl_FrontFacing) n = -n;
          cam.y = 2.0 * uLivello - cam.y;
        #else
          if (!gl_FrontFacing) n = -n;
        #endif
        vec3 v = normalize(cam - vMondo);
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
        if (dist > uFoschiaDa.x) {
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 2.0 + 12.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z * uPronto);
        }
        c *= mix(0.6, 1.0, smoothstep(0.0, 0.2, vSopra));           // fascia bagnata sul pelo dell'acqua
        #ifdef SPECCHIO
          c = mix(uAcqua, c * vec3(0.82, 0.9, 0.92), 0.74 - 0.3 * smoothstep(0.0, 9.0, vSopra));
        #endif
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
  const rFusto = (y) => { const t = (y - fusto0) / (fusto1 - fusto0); return r * (0.98 - 0.12 * t + 0.05 * Math.sin(t * PI)); };
  const fusto = [];
  for (let k = 1; k <= nF; k++) fusto.push([rFusto(fusto0 + ((fusto1 - fusto0) * k) / nF), fusto0 + ((fusto1 - fusto0) * k) / nF]);
  // le colonne grandi (lati ≥ 60) hanno i giunti tra i rocchi: un solco sottile ogni sesto del fusto
  if (lati >= 60) {
    for (let j = 1; j < 6; j++) {
      const y = fusto0 + ((fusto1 - fusto0) * j) / 6 + (rnd() - 0.5) * 0.12;
      fusto.push([rFusto(y - 0.03), y - 0.03], [rFusto(y) * 0.955, y], [rFusto(y + 0.03), y + 0.03]);
    }
    fusto.sort((a, b) => a[1] - b[1]);
  }
  for (const [rr, y] of fusto) {
    if (y > hh) break;
    prof.push([rr, y]);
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
    defines: o.specchio ? { SPECCHIO: 1 } : {},
    uniforms: {
      uLivello: { value: o.livello ?? 0 }, uAcqua: { value: new THREE.Color(o.acqua ?? '#000000') },
      uTempo: tempo, uVento: vento ?? { value: 0 }, tAtlante: { value: o.atlante }, tCielo: { value: o.tCielo }, uPronto: o.pronto,
      uChiave: { value: o.chiave.clone().normalize() }, uSole: { value: o.sole.clone().normalize() },
      uOmbra: { value: new THREE.Color(o.ombra) }, uMedio: { value: new THREE.Color(o.medio) }, uLuce: { value: new THREE.Color(o.luce) },
      uBordo: { value: new THREE.Color(o.bordo) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aP, aN, aM;
      varying vec2 vUv;
      varying vec3 vNorm, vMondo;
      varying float vVar, vScuro;
      ${GLSL_TEMPO}
      uniform float uTempo, uVento, uLivello;
      void main() {
        float cella = floor(aN.w + 0.5);
        vScuro = max(aN.w - cella, 0.0);                                  // la parte decimale scurisce il ciuffo
        vUv = (uv + vec2(mod(cella, 2.0), 1.0 - floor(cella / 2.0))) * 0.5;
        vNorm = aN.xyz;
        vec3 p = aP.xyz;
        float f = p.x * 0.37 + p.z * 0.23 + p.y * 0.11;
        p.y += aM.x * sin(uTempo * W(aM.y) + aM.z);
        float ond = aM.w * (1.0 + 2.5 * uVento);
        p.x += ond * (sin(uTempo * W(170.0) + f) * 0.7 + sin(uTempo * W(430.0) + f * 3.1) * 0.3);
        p.z += ond * 0.5 * sin(uTempo * W(140.0) + f * 1.9);
        p.y += ond * 0.3 * sin(uTempo * W(210.0) + f * 2.7);
        p.x += aM.w * 2.2 * uVento * uVento;                           // la folata piega la chioma
        vMondo = p;
        vVar = fract(f * 7.31);
        #ifdef SPECCHIO
          p.y = 2.0 * uLivello - p.y;
        #endif
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float rot = (vVar - 0.5) * 1.2;
        vec2 q = position.xy * aP.w;
        #ifdef SPECCHIO
          q.y = -q.y;
        #endif
        mv.xy += vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tAtlante, tCielo;
      uniform vec3 uChiave, uSole, uOmbra, uMedio, uLuce, uBordo, uFoschiaDa, uAcqua;
      uniform float uPronto, uLivello;
      varying vec2 vUv;
      varying vec3 vNorm, vMondo;
      varying float vVar, vScuro;
      void main() {
        vec4 t = texture2D(tAtlante, vUv);
        float aw = fwidth(t.a) + 1e-3;
        float alfa = smoothstep(0.5 - aw, 0.5 + aw, t.a);
        if (alfa < 0.02) discard;
        float lit = (dot(vNorm, uChiave) * 0.5 + 0.5) * (1.0 - vScuro);
        float l = lit * 0.75 + t.r * 0.45 - t.g * 0.35;
        vec3 c = mix(uOmbra, uMedio, smoothstep(0.2, 0.6, l));
        c = mix(c, uLuce, smoothstep(0.62, 0.95, l));
        c *= 0.92 + 0.16 * vVar;
        vec3 v = normalize(cameraPosition - vMondo);
        float contro = smoothstep(-0.1, 0.7, dot(vNorm, uSole)) * smoothstep(0.0, 0.6, -dot(v, uSole) + 0.4);
        c = mix(c, uBordo, t.b * contro * 0.85);
        float dist = length(vMondo - cameraPosition);
        vec3 dv = -v;
        if (dist > uFoschiaDa.x) {
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 14.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z * uPronto);
        }
        #ifdef SPECCHIO
          c = mix(uAcqua, c * vec3(0.82, 0.9, 0.92), 0.7 - 0.25 * smoothstep(0.0, 10.0, vMondo.y - uLivello));
        #endif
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
    uTempo: o.tempo, uSposta: { value: new THREE.Vector3() }, uGiro: { value: 0 }, uForzaV: { value: 0 }, uOpacita: { value: o.opacita ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) },
    uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) }, uVortice: { value: new THREE.Vector4(...(o.vortice ?? [0, 0, 0, 0])) },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
    uSole: { value: (o.sole ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: o.rari ? { FORMA: o.forma ?? 0, RARI: 1 } : { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uOpacita, uGiro, uForzaV;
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
          // giro intero (1 o 2 volte uGiro: a uGiro = 2π ognuno è tornato al suo posto), pesato con la distanza
          float a = uGiro * (1.0 + floor(aSeme.y * 2.0));
          float pv = exp(-r / max(uVortice.z, 0.1));
          float ca = cos(a), sa = sin(a);
          vec2 giro = uVortice.xy + vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y) * (1.0 - 0.3 * pow(sin(a * 0.5), 2.0));
          p.xz = mix(p.xz, giro, pv);
          p.y += uVortice.w * pv * (0.5 + aSeme.z) * uForzaV;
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
          #if FORMA == 2
            vLuce = 0.84 + 0.16 * cos(g);   // il petalo è sottile: anche di schiena lascia passare la luce
          #else
            vLuce = 0.55 + 0.45 * cos(g);
          #endif
        #else
          vLuce = 1.0;
        #endif
        #ifdef RARI
          // i petali vicini all'obiettivo (grandi e sfocati) sono pochi (uno su otto) e mai sopra i lottatori: si
          // tengono solo nella fascia alta e ai lati dello schermo, e sfumano quando ci entrano
          float grande = s * projectionMatrix[1][1] / max(-mv.z, 0.1);
          vec4 cp = projectionMatrix * mv;
          vec2 nd = cp.xy / max(cp.w, 0.1);
          float fuori = max(smoothstep(0.3, 0.55, nd.y), smoothstep(0.62, 0.85, abs(nd.x)));
          float tieni = step(fract(aSeme.y * 53.7 + aSeme.x * 7.1), 0.125) * fuori;
          vAlfa *= mix(1.0, tieni, smoothstep(0.035, 0.06, grande));
        #endif
        mv.xy += v;
        vAlfa *= smoothstep(1.5, 4.0, -mv.z);   // non coprono l'obiettivo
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
// intarsi d'oro consumati. Il cielo si è squarciato, lontano: dalle fessure si vede un altro cielo (notte stellata con
// l'aurora) che pulsa di luce; pezzi di cielo volano e girano piano. Altre isole dondolano a distanze diverse.
// =============================================================================================
const CI = {
  sole: [-6, 3.5],                          // yaw, elevazione (come in pittura.py)
  // la mappa dello squarcio (come in pittura.py): yaw ed elevazione coperti, pixel, gradi codificati nel rosso
  crepe: { yaw: [-80, 80], el: [-2, 46], px: [2048, 640], range: 1.6 },
  // le due lastre di cielo spostate (1 e 2 nel blu della mappa): spostamento in yaw ed elevazione (gradi), luce in più
  lastre: [[-1.9, 1.3, 0.07], [1.5, -1.0, -0.06]],
  // dove lo squarcio si apre di più (i pezzi che mancano): yaw, elevazione, raggio. Le schegge grandi stanno lì vicino.
  finestre: [[-19.5, 14.2, 2.6], [9.0, 10.4, 2.0]],
  torri: { r: 380, y0: -70, y1: 175 },
  mare: -16,                                // quota del mare di nuvole
  bordo: -7,
};

// Contorno dell'isola su cui si combatte (vista dall'alto, x e z), dal fondo a destra al fondo a sinistra: il bordo
// dietro i lottatori sta a z ≈ -7 (con due morsi dove il cordolo è rotto), ai lati due promontori più profondi che
// reggono l'arco e il colonnato.
const CI_CONTORNO = [
  [36, -15.5], [30, -16.2], [24, -16.8], [19, -16.2], [15.5, -14.8], [12.6, -14.0], [10.6, -12.6], [9.6, -10.2], [8.7, -8.4], [7.7, -7.55],
  [6.5, -7.3], [6.0, -7.32], [5.7, -7.8], [5.35, -7.95], [5.0, -7.62], [4.75, -7.3], [3.0, -7.18], [1.0, -7.12], [-1.0, -7.12], [-3.0, -7.16],
  [-3.65, -7.2], [-3.95, -7.6], [-4.35, -7.78], [-4.75, -7.55], [-4.95, -7.24], [-6.4, -7.28], [-7.6, -7.6], [-8.8, -8.6], [-9.8, -10.6],
  [-11.0, -12.9], [-13.6, -14.5], [-17.0, -15.6], [-22.0, -16.6], [-28, -16.4], [-36, -15.2],
];
// il cordolo di marmo col filo d'oro lungo il bordo in fondo: tre pezzi (indici del contorno, da destra a sinistra);
// tra un pezzo e l'altro è rotto e manca un morso del pavimento
const CI_CORDOLO = [[7, 11], [15, 20], [24, 28]];

// Livelli dipinti su cilindri attorno all'arena (asse x 0, z ZC), calcolati nello shader del cielo e in quello del
// mare invece che come strisce trasparenti: il raggio dalla camera esce dal cilindro e lì si legge la texture.
// Le torri usano la u dell'arco del kit (∫ 1/(1+(θ/50)⁴), in forma chiusa); le fasce di cuscini una u lineare che
// scorre. Il colore si mescola in sRGB, come farebbe la fusione della scheda video.
const CI_FASCE = [
  // texture, raggio, y0, y1, periodo (gradi), giri in 1200 s, spostamento u, foschia. Masse di misure diverse con
  // qualche varco da cui sale la luce; le file lontane hanno bolle più piccole e sono più velate.
  ['tMare3', 300, -21, -1.5, 64, 2, 0.0, 0.45],
  ['tMare2', 170, -18.5, -3.5, 80, 3, 0.47, 0.22],
  ['tMare1', 95, -17.5, -5.0, 88, 4, 0.0, 0.06],
  ['tMare1', 55, -17.5, -9, 90, 5, 0.55, 0.0],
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
  // una fila di nuvole che scorre: f = (raggio, y0, y1, periodo), g = (giri, spostamento u, foschia verso orizz)
  vec4 fasciaCuscini(sampler2D tM, vec3 ro, vec3 rd, vec4 f, vec3 g, float tempo, float scia, vec3 orizz, out float dist) {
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
    t.rgb = mix(t.rgb, orizz, g.z);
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
  const tMare3 = L.tex('cielo_mare3.webp', { ripetiX: true });
  const tCiuffi = L.tex('comune_ciuffi.webp', { lineare: true });
  const tRumore = texturaRumore();

  // ---- Cielo: il dipinto, il sole coi raggi, le nuvole alte e le crepe con l'altro cielo dentro ----
  {
    const geo = R(new THREE.SphereGeometry(400, 48, 24));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, tCrepe: { value: tCrepe }, tRumore: { value: tRumore },
        tTorri: { value: tTorri }, uTempo: tempo, uPronto: pronto,
        uLastre: { value: CI.lastre.map(([a, b, c]) => new THREE.Vector3(a, b, c)) },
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
        uniform vec3 uLastre[2];
        varying vec3 vDir;
        ${GLSL_TEMPO}
        ${GLSL_FBM_T}
        ${GLSL_DITHER}
        ${GLSL_CILINDRI}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        const vec2 SOLE = vec2(${CI.sole[0].toFixed(1)}, ${CI.sole[1].toFixed(1)});
        // l'altro cielo: notte indaco con l'aurora che ondeggia e pulsa (puls 0…1) e le stelle che brillano
        vec3 altroCielo(float yawD, float el, float puls) {
          vec3 c = mix(vec3(0.03, 0.03, 0.13), vec3(0.2, 0.07, 0.36), smoothstep(-6.0, 40.0, el + 7.0 * sin(radians(yawD) * 3.0)));
          float cort = fbmT(vec2(yawD * 0.06 + uTempo * S(8.0), el * 0.02));
          float banda = exp(-pow((el - 12.0 - 16.0 * (cort - 0.5)) / 5.0, 2.0));
          float raggi = fbmT2(vec2(yawD * 0.6 + uTempo * S(24.0), el * 0.04));
          vec3 aur = mix(vec3(0.2, 1.0, 0.72), vec3(0.78, 0.4, 1.0), smoothstep(0.35, 0.68, cort));
          float tratti = 0.3 + 0.7 * smoothstep(0.4, 0.65, fbmT(vec2(yawD * 0.025 + uTempo * S(3.0), 1.7)));
          c += aur * banda * tratti * (0.12 + 0.16 * smoothstep(0.35, 0.8, raggi)) * (0.35 + 1.0 * puls);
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
          // la mappa dello squarcio: distanza dal bordo (gradi, meno dentro), distanza lungo, numero della lastra
          vec2 uvC = vec2((yawD - (${CI.crepe.yaw[0].toFixed(1)})) / ${(CI.crepe.yaw[1] - CI.crepe.yaw[0]).toFixed(1)}, (el - (${CI.crepe.el[0].toFixed(1)})) / ${(CI.crepe.el[1] - CI.crepe.el[0]).toFixed(1)});
          float inMappa = step(0.001, uvC.x) * step(uvC.x, 0.999) * step(0.001, uvC.y) * step(uvC.y, 0.999) * uPronto;
          vec3 cm = texture2D(tCrepe, uvC).rgb;
          float sdf = mix(${CI.crepe.range.toFixed(2)}, (cm.r - 0.5) * ${(2 * CI.crepe.range).toFixed(2)}, inMappa);
          float lungo = cm.g * 120.0;
          float fram = 0.0;
          if (inMappa > 0.5) fram = floor(texelFetch(tCrepe, ivec2(uvC * vec2(${CI.crepe.px[0]}.0, ${CI.crepe.px[1]}.0)), 0).b * 255.0 + 0.5);
          // le lastre spostate: il dipinto, il sole e le nuvole alte dentro la lastra sono presi un po' più in là (i due
          // lati della crepa non combaciano) e la lastra, inclinata, prende un'altra luce
          vec3 lastra = vec3(0.0);
          if (fram > 0.5) lastra = fram < 1.5 ? uLastre[0] : uLastre[1];
          float ys = yawD + lastra.x, es = el + lastra.y;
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
          // nuvole alte (sono dipinte sul cielo: si spostano con le lastre)
          float vn = (es + 2.0) / 48.0;
          if (vn > 0.0 && vn < 1.0) {
            vec4 nv = texture2D(tNuvole, vec2(ys / 120.0 + uTempo * S(2.0), vn));
            c = mix(c, nv.rgb, nv.a);
          }
          if (fram > 0.5) {
            c *= 1.0 + lastra.z;
            c += vec3(1.0, 0.82, 0.55) * 0.1 * exp(-max(sdf, 0.0) / 0.12);          // lo spigolo della lastra preso dalla luce
          }
          // lo squarcio: dentro la notte con le stelle e l'aurora che pulsa; appena dentro il bordo la luce calda che
          // filtra, sul bordo un filo d'oro e bianco caldo, fuori un alone caldo stretto; un'onda di luce corre piano
          // lungo la fessura
          float aa = max(fwidth(sdf), 0.003);
          float dentro = smoothstep(aa, -aa, sdf) * inMappa;
          float onda = pow(0.5 + 0.5 * cos(TAU * lungo / 16.0 - uTempo * W(320.0)), 4.0);
          float puls = 0.5 + 0.5 * sin(uTempo * W(110.0) + lungo * 0.12);
          float fuori = max(sdf, 0.0);
          c += vec3(1.0, 0.7, 0.38) * exp(-fuori / 0.22) * (0.1 + 0.1 * onda) * inMappa * (1.0 - dentro);
          if (dentro > 0.0) {
            float fondo = max(-sdf, 0.0);
            vec3 notte = altroCielo(yawD, el, puls);
            notte = mix(notte, vec3(1.0, 0.68, 0.34), exp(-fondo / 0.07) * (0.5 + 0.2 * onda));
            c = mix(c, notte, dentro);
          }
          float filo = exp(-pow(sdf / max(0.035, aa * 1.2), 2.0)) * inMappa;
          c = mix(c, mix(vec3(1.0, 0.76, 0.4), vec3(1.0, 0.95, 0.82), 0.3 + 0.7 * onda), filo * 0.92);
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
          { float df; vec4 k = fasciaCuscini(${t}, cameraPosition, dv, uF[${i}], uG[${i}], uTempo, scia, orizz, df);
            if (df < dist && k.a > 0.003) c = daS(mix(aS(c), aS(k.rgb), k.a * uPronto)); }`).join('');
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tRumore: { value: tRumore }, tCielo: { value: tCielo }, tTorri: { value: tTorri }, tMare1: { value: tMare1 }, tMare2: { value: tMare2 }, tMare3: { value: tMare3 },
        uTempo: tempo, uPronto: pronto, uSole: { value: SOLE },
        uF: { value: CI_FASCE.map(([, r, y0, y1, per]) => new THREE.Vector4(r, y0, y1, per)) },
        uG: { value: CI_FASCE.map(([, , , , , giri, du, velo]) => new THREE.Vector3(giri, du, velo)) },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tTorri, tMare1, tMare2, tMare3;
        uniform float uTempo, uPronto;
        uniform vec3 uSole;
        uniform vec4 uF[${CI_FASCE.length}];
        uniform vec3 uG[${CI_FASCE.length}];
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
  colonna(9.9, 0, -11.4, 7.4, 0.42, 0, null, 11, 60);
  colonna(13.7, 0, -12.6, 7.4, 0.42, 4.9, null, 12, 60);
  colonna(17.5, 0, -13.6, 7.4, 0.42, 2.5, null, 13, 60);
  colonna(21.2, 0, -14.4, 7.4, 0.42, 1.0, null, 14, 60);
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

  // -- Il cordolo di marmo lungo il bordo in fondo, col filo d'oro sul fianco verso di noi: segue il contorno (curva
//    lisciata), è rotto in due punti (capi spezzati e sbrecciati) e un pezzo caduto sta a terra accanto al varco --
  {
    const W = 0.42;
    const marmo = [[0.0, -0.06], [0.0, 0.2], [0.025, 0.255], [0.08, 0.285], [W - 0.08, 0.285], [W - 0.025, 0.255], [W, 0.2], [W, -0.06]];
    const filo = [[W - 0.01, 0.12], [W + 0.022, 0.127], [W + 0.03, 0.15], [W + 0.022, 0.173], [W - 0.01, 0.18]];
    // spazza un profilo [[s, y]] (s verso l'interno dal filo esterno) lungo una linea di punti [[x, z]]; i capi rotti
    // sono spostati a caso lungo la linea e sbrecciati in cima
    const spazza = (linea, prof, rotto0, rotto1) => {
      const n = linea.length, np = prof.length;
      const pos = [], idx = [];
      for (let i = 0; i < n; i++) {
        const a = linea[Math.max(0, i - 1)], b = linea[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1];
        const l = Math.hypot(tx, tz); tx /= l; tz /= l;
        const nx = tz, nz = -tx;                                      // verso l'interno
        const capo = (i === 0 && rotto0) || (i === n - 1 && rotto1);
        const verso = i === 0 ? 1 : -1;
        for (let j = 0; j < np; j++) {
          const [sv, y] = prof[j];
          const sposta = capo ? verso * (rnd() * 0.16 - 0.03) : 0;
          const giu = capo && y > 0.1 ? rnd() * 0.07 : 0;
          pos.push(linea[i][0] + nx * sv + tx * sposta, y - giu, linea[i][1] + nz * sv + tz * sposta);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < np; j++) {
        const a = i * np + j, b = i * np + ((j + 1) % np), c = a + np, d = b + np;
        idx.push(a, c, b, b, c, d);
      }
      for (const [i, inv] of [[0, true], [n - 1, false]]) {             // tappi
        const c = pos.length / 3;
        let cx = 0, cy = 0, cz = 0;
        for (let j = 0; j < np; j++) { cx += pos[(i * np + j) * 3]; cy += pos[(i * np + j) * 3 + 1]; cz += pos[(i * np + j) * 3 + 2]; }
        pos.push(cx / np, cy / np, cz / np);
        for (let j = 0; j < np; j++) {
          const a = i * np + j, b = i * np + ((j + 1) % np);
          if (inv) idx.push(c, a, b); else idx.push(c, b, a);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    // la linea del cordolo: il contorno lisciato (Catmull-Rom) e campionato ogni 0.25 m, il filo esterno 3 cm dentro
    const lineaDi = (i0, i1) => {
      const pts = CI_CONTORNO.slice(i0, i1 + 1).map(([x, z]) => new THREE.Vector3(x, 0, z));
      const cu = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const nS = Math.max(4, Math.round(cu.getLength() / 0.25));
      const out = cu.getSpacedPoints(nS).map((v) => [v.x, v.z]);
      return out.map((q, i) => {
        const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
        const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz);
        return [q[0] + (tz / l) * 0.03, q[1] - (tx / l) * 0.03];
      });
    };
    CI_CORDOLO.forEach(([i0, i1], k) => {
      const linea = lineaDi(i0, i1);
      const r0 = k > 0, r1 = k < CI_CORDOLO.length - 1;
      solidi.aggiungi(spazza(linea, marmo, r0, r1), { colore: '#efe1cf', tipo: 0 });
      solidi.aggiungi(spazza(linea.slice(r0 ? 1 : 0, r1 ? -1 : undefined), filo, false, false), { colore: COL.oro, tipo: 3 });
    });
    // i pezzi caduti: uno lungo sul pavimento davanti al varco di sinistra, uno corto davanti a quello di destra
    for (const [x, z, l, ry, rz] of [[-4.2, -6.45, 0.62, 0.55, 0.12], [5.45, -6.8, 0.34, -0.8, -0.18]]) {
      const linea = [];
      for (let i = 0; i <= 3; i++) linea.push([-l / 2 + (l * i) / 3, 0]);
      const g = spazza(linea, marmo, true, true);
      g.translate(0, 0, -W / 2);
      g.applyMatrix4(new THREE.Matrix4().compose(_p.set(x, -0.02, z), _q.setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), _s.set(1, 1, 1)));
      solidi.aggiungi(g, { colore: '#efe1cf', tipo: 0 });
    }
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
    // a cespi lungo il bordo dei promontori (in fondo c'è il cordolo): gruppi di 2-7 ciuffi a distanze irregolari
    let resto = 0;
    for (let i = 0; i < CI_CONTORNO.length - 1; i++) {
      const [x0, z0] = CI_CONTORNO[i], [x1, z1] = CI_CONTORNO[i + 1];
      const l = Math.hypot(x1 - x0, z1 - z0);
      const ix = (z1 - z0) / l, iz = -(x1 - x0) / l;          // verso l'interno (il contorno va da destra a sinistra)
      let d = resto;
      while (d < l) {
        const t = d / l, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        if (Math.abs(x) < 10.2 && z > -11) { d += 1.0; continue; }       // in fondo c'è il cordolo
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

  // ---- Pezzi di cielo: schegge di misure diverse col tramonto dipinto da un lato e la notte stellata dall'altro, il
  //      bordo e i fianchi d'oro. Le grandi stanno lontano, vicino allo squarcio (come cadute dalle finestre), le medie
  //      a mezza distanza, poche piccole vicino ai lati e in alto; qualcuna è caduta sul pavimento e resta lì ----
  {
    const NV = 5, sp = 0.022;
    const pos = [], kf = [];
    for (const f of [1, -1]) for (let k = 0; k < NV; k++) {
      const k2 = (k + 1) % NV;
      for (const kk of f > 0 ? [-1, k, k2] : [-1, k2, k]) { pos.push(0, 0, f * sp); kf.push(kk, f); }
    }
    for (let k = 0; k < NV; k++) {
      const k2 = (k + 1) % NV;
      for (const [kk, zz] of [[k, sp], [k2, -sp], [k2, sp], [k, sp], [k, -sp], [k2, -sp]]) { pos.push(0, 0, zz); kf.push(kk, 0); }
    }
    const pezzi = [];
    const daBase = new THREE.Vector3(0, 3.5, 14);
    // [posizione, grandezza, giri in 1200 s, dondolio (m)]
    for (const [yaw, el, dist, d] of [[-24.5, 9.6, 175, 7.0], [-15.5, 19.0, 215, 9.0], [-11.0, 8.6, 150, 4.2], [12.5, 14.6, 195, 7.5], [16.0, 5.6, 165, 4.6], [27.0, 17.5, 230, 6.0]]) {
      pezzi.push([_v.copy(daBase).addScaledVector(dirDa(yaw, el), dist).toArray(), d, 2 + Math.floor(rnd() * 3), d * 0.3]);
    }
    for (const [x, y, z] of [[-31, 15, -42], [27, 11, -36], [-47, 23, -62], [42, 27, -58], [-19, 27, -70], [9, 31, -64]]) pezzi.push([[x, y, z], 0.9 + rnd() * 1.3, 4 + Math.floor(rnd() * 6), 0.6]);
    for (const [x, y, z] of [[-14.5, 7.2, -8.5], [15.5, 8.6, -10.5], [-18.5, 11.2, -14.5], [19.5, 6.6, -6.5]]) pezzi.push([[x, y, z], 0.32 + rnd() * 0.32, 8 + Math.floor(rnd() * 9), 0.3]);
    const nVola = pezzi.length;
    // cadute sul pavimento, accanto alle crepe del pavimento e ai lati: ferme, inclinate, mezze infilate nel marmo
    const cadute = [[-6.9, -5.3, 0.3, 0.5, 1], [-5.1, -2.9, 0.22, 2.2, 0], [-8.3, -3.6, 0.17, 4.0, 1], [6.9, 2.6, 0.28, 1.1, 1], [5.6, 4.4, 0.2, 5.1, 0], [-13.0, 1.8, 0.34, 3.0, 1], [12.6, -3.6, 0.3, 0.4, 0]];
    const n = nVola + cadute.length;
    const aC = new Float32Array(n * 4), aA = new Float32Array(n * 4), aF = new Float32Array(n * 4), aT = new Float32Array(n * 4);
    // il lato del tramonto mostra un pezzo di cielo vicino al sole (oro e pesca, con le nuvole alte), più caldo del cielo
    // lilla in cui galleggiano; x = proporzioni della scheggia
    const tramonto = () => [-30 + rnd() * 48, -0.5 + rnd() * 9, 3.5 + rnd() * 4.5, 0.55 + rnd() * 0.8];
    pezzi.forEach(([p, d, giri, dond], i) => {
      _v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      aC.set([p[0], p[1], p[2], d], i * 4);
      aA.set([_v.x, _v.y, _v.z, (rnd() < 0.5 ? -1 : 1) * giri], i * 4);
      aF.set([rnd() * 6.3, rnd() * 100, dond, 14 + Math.floor(rnd() * 22)], i * 4);
      aT.set(tramonto(), i * 4);
    });
    cadute.forEach(([x, z, d, ry, notte], j) => {
      const i = nVola + j;
      const incl = 0.5 + rnd() * 0.4;
      _q.setFromAxisAngle(_v.set(0, 1, 0), ry).multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(1, 0, 0), -PI / 2 + incl + (notte ? PI : 0)));
      const ang = 2 * Math.acos(clamp(_q.w, -1, 1)), sa = Math.sqrt(Math.max(1e-9, 1 - _q.w * _q.w));
      aC.set([x, 0.02 + d * 0.25 * Math.sin(incl), z, d], i * 4);
      aA.set([_q.x / sa, _q.y / sa, _q.z / sa, 0], i * 4);
      aF.set([ang, rnd() * 100, 0, 0], i * 4);
      aT.set(tramonto(), i * 4);
    });
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aKF', new THREE.Float32BufferAttribute(kf, 2));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4));
    geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4));
    geo.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4));
    geo.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 4));
    geo.instanceCount = n;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore: { value: tRumore }, tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, uSole: { value: SOLE }, uPronto: pronto },
      vertexShader: /* glsl */`
        attribute vec2 aKF;
        attribute vec4 aC, aA, aF, aT;
        uniform float uTempo;
        varying vec3 vN, vMondo; varying vec2 vLoc; varying float vFaccia, vBordo; varying vec4 vT;
        ${GLSL_TEMPO}
        vec3 ruota(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
        void main() {
          // la sagoma: un ventaglio di ${NV} punte con angoli e raggi diversi per ogni pezzo (schegge storte)
          float k = aKF.x;
          vec2 xy;
          if (k < -0.5) { xy = (vec2(h11(aF.y * 2.3), h11(aF.y * 4.1)) - 0.5) * 0.3; vBordo = 0.0; }
          else {
            float a = (k + (h11(aF.y * 17.3 + k * 3.7) - 0.5) * 0.7) * TAU / ${NV}.0;
            xy = vec2(cos(a), sin(a)) * (0.3 + 0.95 * pow(h11(aF.y * 5.9 + k * 1.3), 1.4));
            vBordo = 1.0;
          }
          xy.x *= aT.w;
          vLoc = xy; vFaccia = aKF.y; vT = aT;
          vec3 nl = abs(aKF.y) > 0.5 ? vec3(0.0, 0.0, aKF.y) : normalize(vec3(xy, 0.0));
          float a = aF.x + uTempo * W(aA.w);
          vec3 p = ruota(vec3(xy, position.z) * aC.w, aA.xyz, a) + aC.xyz;
          vN = ruota(nl, aA.xyz, a);
          p.y += aF.z * sin(uTempo * W(aF.w) + aF.y);
          vMondo = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        uniform vec3 uSole;
        uniform sampler2D tCielo, tNuvole;
        varying vec3 vN, vMondo; varying vec2 vLoc; varying float vFaccia, vBordo; varying vec4 vT;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main() {
          vec3 dv = normalize(vMondo - cameraPosition);
          vec3 n = normalize(vN);
          vec3 c;
          if (vFaccia > 0.5) {
            // il tramonto dipinto: un pezzo del cielo attorno al sole (oro, pesca, rosa)
            vec2 st = vT.xy + vLoc * vT.z;
            c = texture2D(tCielo, vec2(st.x / 360.0 + 0.5, (clamp(st.y, -12.0, 78.0) + 12.0) / 90.0)).rgb;
            c += vec3(1.0, 0.86, 0.6) * exp(-length(st - vec2(${CI.sole[0].toFixed(1)}, ${CI.sole[1].toFixed(1)})) / 5.0) * 0.3;
            vec4 nv = texture2D(tNuvole, vec2(st.x / 120.0, clamp((st.y + 2.0) / 48.0, 0.01, 0.99)));
            c = mix(c, nv.rgb, nv.a);
            c *= 1.02 + 0.12 * max(dot(n, uSole), 0.0);
          } else if (vFaccia < -0.5) {
            // la notte dell'altro cielo, con l'aurora e le stelle
            c = mix(vec3(0.03, 0.03, 0.13), vec3(0.2, 0.08, 0.38), smoothstep(-0.9, 0.9, vLoc.y + (fbmT(vLoc * 0.7 + vT.xy * 0.03) - 0.5) * 0.9));
            float cort = fbmT(vec2(vLoc.x * 0.6 + vT.x * 0.07 + uTempo * S(8.0), vLoc.y * 0.4 + vT.y));
            c += mix(vec3(0.2, 1.0, 0.72), vec3(0.78, 0.4, 1.0), cort) * exp(-pow((vLoc.y - (cort - 0.5) * 1.4) / 0.3, 2.0)) * 0.4;
            vec2 g = vLoc * 9.0 + vT.xy;
            float h = h12(floor(g));
            c += vec3(1.0, 0.96, 1.0) * smoothstep(0.88, 1.0, h) * smoothstep(0.28, 0.0, length(fract(g) - 0.5)) * 1.5;
          } else {
            c = vec3(1.0, 0.7, 0.3) * (0.7 + 0.4 * max(dot(n, uSole), 0.0));           // i fianchi d'oro
          }
          // il filo d'oro sul bordo delle due facce
          float aa = fwidth(vBordo) + 1e-4;
          c = mix(c, vec3(1.0, 0.8, 0.42), smoothstep(0.87 - aa, 0.87 + aa, vBordo) * step(0.5, abs(vFaccia)) * 0.9);
          // lampo quando riflette il sole verso di noi; le lontane velate dalla foschia
          c += vec3(1.0, 0.9, 0.7) * pow(max(dot(reflect(dv, n), uSole), 0.0), 40.0) * 1.4;
          float dist = length(vMondo - cameraPosition);
          vec3 orizz = texture2D(tCielo, vec2(degrees(atan(dv.x, -dv.z)) / 360.0 + 0.5, (clamp(degrees(asin(dv.y)), -12.0, 78.0) + 12.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(60.0, 320.0, dist) * 0.42 * uPronto);
          c = mix(vec3(0.9, 0.85, 1.0), c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'pezzi-di-cielo'; m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Il pavimento: marmo vero al tramonto. Lastre di misure diverse con venature grigio caldo e oro, spigoli
  //      consumati e qualche angolo rotto; al centro un grande sole d'oro intarsiato, sbiadito; le ombre lunghe delle
  //      colonne, dell'arco e dei rocchi; il riflesso morbido del sole dietro ai lottatori; verso l'orizzonte una tinta
  //      pesca e rosa; due crepe con la notte stellata dentro ----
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
    // chi fa ombra col sole basso: colonne e gambe dell'arco (x, z, raggio, altezza), rocchi a terra (da, a)
    const ombreC = [[9.9, -11.4, 0.44, 7.4], [13.7, -12.6, 0.44, 4.9], [17.5, -13.6, 0.44, 2.5], [21.2, -14.4, 0.44, 1.0], [-11.1, -12.15, 0.32, 8], [-14.1, -11.05, 0.32, 8]];
    const ombreM = [[-15.2, -3.2, 1.1, 0.4], [-16.4, -1.2, 0.9, -0.3], [16.0, -2.6, 1.2, -0.7], [18.5, -8.5, 1.0, 0.2]].map(([x, z, l, ry]) => {
      const dx = Math.cos(ry) * l / 2, dz = -Math.sin(ry) * l / 2;
      return new THREE.Vector4(x - dx, z - dz, x + dx, z + dz);
    });
    // due crepe nel pavimento, lontano dai lottatori (dietro a sinistra, davanti a destra): linee spezzate a zig-zag,
    // larghe in mezzo e a punta ai capi, con un ramo ciascuna → segmenti (a, b) e mezze larghezze
    const segA = [], segB = [], scatole = [];
    const rc = casuale(4417);
    for (const [ctrl, wMax, ramo] of [
      [[[-9.0, -6.4], [-8.1, -5.1], [-7.5, -4.2], [-6.5, -3.3], [-5.7, -2.2]], 0.15, [0.45, 1.1, 2.6]],
      [[[5.0, 1.4], [5.9, 2.4], [6.4, 3.4], [7.5, 4.3], [8.1, 5.4]], 0.12, [0.5, 1.0, 0.1]],
    ]) {
      const P = [ctrl[0]];
      for (let i = 0; i < ctrl.length - 1; i++) {
        const [ax, az] = ctrl[i], [bx, bz] = ctrl[i + 1];
        const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
        const m = Math.max(2, Math.round(l / 0.32));
        for (let k = 1; k <= m; k++) {
          const t = k / m, j = k < m ? (rc() - 0.5) * 0.16 : 0;
          P.push([ax + (bx - ax) * t + nx * j, az + (bz - az) * t + nz * j]);
        }
      }
      const w = P.map((_, i) => 0.004 + wMax * Math.pow(Math.sin(PI * i / (P.length - 1)), 0.8) * (0.7 + rc() * 0.6));
      for (let i = 0; i < P.length - 1; i++) { segA.push(new THREE.Vector4(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])); segB.push(new THREE.Vector4(w[i], w[i + 1], 0, 0)); }
      // il ramo: parte da un punto della crepa e va di sbieco
      const [fr, lr, ar] = ramo;
      const i0 = Math.round(fr * (P.length - 1));
      let q = P[i0], wr = w[i0] * 0.55;
      const passi = 4;
      for (let k = 1; k <= passi; k++) {
        const a = ar + (rc() - 0.5) * 0.7;
        const q2 = [q[0] + Math.cos(a) * lr / passi, q[1] + Math.sin(a) * lr / passi];
        const w2 = wr * (1 - k / passi);
        segA.push(new THREE.Vector4(q[0], q[1], q2[0], q2[1])); segB.push(new THREE.Vector4(w[i0] * 0.55 * (1 - (k - 1) / passi), w2, 0, 0));
        q = q2;
      }
      const xs = segA.slice(-(P.length - 1 + passi)).flatMap((v) => [v.x, v.z]), zs = segA.slice(-(P.length - 1 + passi)).flatMap((v) => [v.y, v.w]);
      scatole.push(new THREE.Vector4(Math.min(...xs) - 0.4, Math.min(...zs) - 0.4, Math.max(...xs) + 0.4, Math.max(...zs) + 0.4));
    }
    const NS = segA.length;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tRumore: { value: tRumore }, tCielo: { value: tCielo }, tBordo: { value: tBordo }, uSole: { value: SOLE }, uChiave: { value: CHIAVE },
        uPronto: pronto, uTempo: tempo, uReg: { value: new THREE.Vector4(X0, X1, Z0, Z1) },
        uOmbreC: { value: ombreC.map((v) => new THREE.Vector4(...v)) }, uOmbreM: { value: ombreM },
        uSegA: { value: segA }, uSegB: { value: segB }, uScatole: { value: scatole },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tBordo;
        uniform vec3 uSole, uChiave;
        uniform vec4 uReg;
        uniform float uPronto, uTempo;
        uniform vec4 uOmbreC[6], uOmbreM[4], uSegA[${NS}], uSegB[${NS}], uScatole[2];
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float linea(float d, float w) { float fw = fwidth(d) + 1e-4; return 1.0 - smoothstep(w - fw, w + fw, abs(d)); }
        // ombre col sole basso dietro: una colonna (cilindro dritto) e un rocchio a terra (un muretto basso)
        float ombraColonna(vec2 p, vec4 o, vec2 u, float su) {
          vec2 cp = o.xy - p;
          float t = dot(cp, u);
          float d = abs(cp.x * u.y - cp.y * u.x);
          float w = 0.04 + 0.0047 * t;
          return step(0.0, t) * smoothstep(o.z + w, o.z - w, d) * smoothstep(o.w, o.w * 0.8, t * su);
        }
        float ombraMuro(vec2 p, vec4 m, float h, vec2 u, float su) {
          vec2 e = m.zw - m.xy, ap = m.xy - p;
          float den = u.x * e.y - u.y * e.x;
          float t = (ap.x * e.y - ap.y * e.x) / den, k = (ap.x * u.y - ap.y * u.x) / den;
          float w = (0.04 + 0.0047 * t) / length(e);
          return step(0.0, t) * smoothstep(-w, w, k) * smoothstep(1.0 + w, 1.0 - w, k) * smoothstep(h, h * 0.8, t * su);
        }
        void main() {
          vec2 p = vMondo.xz;
          // ---- le lastre: file di altezze diverse (si ripetono ogni 12 m), larghezze diverse in ogni fila ----
          float r12 = mod(p.y, 12.0);
          float fi = r12 < 2.4 ? 0.0 : r12 < 4.0 ? 1.0 : r12 < 7.2 ? 2.0 : r12 < 9.2 ? 3.0 : 4.0;
          vec2 fr = fi < 0.5 ? vec2(0.0, 2.4) : fi < 1.5 ? vec2(2.4, 1.6) : fi < 2.5 ? vec2(4.0, 3.2) : fi < 3.5 ? vec2(7.2, 2.0) : vec2(9.2, 2.8);
          float fila = floor(p.y / 12.0) * 5.0 + fi;
          float wl = 1.9 + 1.5 * h12(vec2(fila, 3.7));
          float sx = p.x + h12(vec2(fila, 9.1)) * wl;
          float k0 = floor(sx / wl);
          float b0 = (k0 + 0.6 * (h12(vec2(k0, fila) + 0.3) - 0.5)) * wl;
          float b1 = (k0 + 1.0 + 0.6 * (h12(vec2(k0 + 1.0, fila) + 0.3) - 0.5)) * wl;
          float kk = k0;
          if (sx < b0) { kk = k0 - 1.0; b1 = b0; b0 = (k0 - 1.0 + 0.6 * (h12(vec2(k0 - 1.0, fila) + 0.3) - 0.5)) * wl; }
          else if (sx >= b1) { kk = k0 + 1.0; b0 = b1; b1 = (k0 + 2.0 + 0.6 * (h12(vec2(k0 + 2.0, fila) + 0.3) - 0.5)) * wl; }
          vec2 f = vec2(sx - b0, r12 - fr.x), dim = vec2(b1 - b0, fr.y);
          vec2 id2 = vec2(kk, fila);
          // ---- il medaglione al centro dell'area di lotta: un disco e una corona di 16 settori ----
          vec2 q = p - vec2(0.0, -0.5);
          float rq = length(q), angq = atan(q.y, q.x);
          float med = step(rq, 4.6);
          float dj;
          if (med > 0.5) {
            if (rq < 1.3) { dj = 1.3 - rq; id2 = vec2(-50.0, 7.0); }
            else {
              float st = (angq + 3.14159265) / (TAU / 16.0);
              float a = fract(st) * (TAU / 16.0);
              dj = min(min(rq - 1.3, 4.6 - rq), rq * min(a, TAU / 16.0 - a));
              id2 = vec2(-40.0 - floor(st), 9.0);
            }
          } else {
            dj = min(min(min(f.x, dim.x - f.x), min(f.y, dim.y - f.y)), rq - 4.6);
          }
          // tre letture del rumore per tutto il marmo (ogni canale è un rumore diverso): grande, medio, fine
          float id = h12(id2 + 0.17);
          vec3 N1 = texture2D(tRumore, (p * 0.3 + id * 5.0) * 0.125).rgb;
          vec3 N2 = texture2D(tRumore, (p * 0.6 + id * 2.0) * 0.125).rgb;
          vec3 N3 = texture2D(tRumore, (p * 1.2 + id * 3.0) * 0.125).rgb;
          dj += (N3.r - 0.5) * 0.012;
          float fw = fwidth(dj) + 1e-4;
          float lg = mix(0.013, 0.007, med);                                // nel medaglione le lastre combaciano meglio
          float giunto = (1.0 - smoothstep(lg - fw, lg + fw, dj)) * mix(1.0, 0.45, med);
          float usura = 1.0 - smoothstep(0.0, 0.09, dj);
          // ---- il marmo: crema, sabbia, rosato, grigio caldo; nuvole morbide e venature ruotate per lastra ----
          vec3 marmo = mix(vec3(0.74, 0.64, 0.55), vec3(0.65, 0.56, 0.47), fract(id * 7.3));
          marmo = mix(marmo, vec3(0.71, 0.56, 0.52), step(0.78, fract(id * 3.1)) * 0.8);
          marmo = mix(marmo, vec3(0.58, 0.54, 0.5), step(0.88, fract(id * 5.7)) * 0.8);
          marmo *= 0.76 + 0.16 * (N1.b * 0.5 + N2.g * 0.5);                         // medio-chiaro, non bianco
          float av = id * TAU;
          vec2 rv = vec2(cos(av) * p.x + sin(av) * p.y, -sin(av) * p.x + cos(av) * p.y);
          float tv = rv.x * 0.3 + (N1.r - 0.5) * 3.6 + (N3.g - 0.5) * 0.5;
          float forza = smoothstep(0.3, 0.75, N2.g);                                  // la vena va e viene
          float wv = 0.008 + 0.022 * forza;
          float ven = (1.0 - smoothstep(wv, wv + fwidth(tv) * 1.3 + 0.004, abs(fract(tv) - 0.5))) * (0.35 + 0.65 * forza);
          float tf = rv.y * 0.9 + (N2.r - 0.5) * 3.0;
          float fini = (1.0 - smoothstep(0.006, 0.012 + fwidth(tf) * 1.3, abs(fract(tf) - 0.5))) * smoothstep(0.45, 0.8, N2.b);
          float tv2 = rv.y * 0.22 + (N1.g - 0.5) * 3.0;
          float venOro = (1.0 - smoothstep(0.008, 0.016 + fwidth(tv2) * 1.3, abs(fract(tv2) - 0.5))) * step(0.55, h12(id2 + 7.1)) * smoothstep(0.35, 0.7, N1.b);
          marmo = mix(marmo, vec3(0.44, 0.38, 0.34), ven * 0.42 + fini * 0.16);
          marmo = mix(marmo, vec3(0.8, 0.54, 0.22), venOro * 0.6);
          // spigoli rotti: qualche angolo di lastra manca (un triangolo frastagliato più in basso, in ombra)
          float scheggia = 0.0;
          if (med < 0.5) {
            vec2 cq = min(f, dim - f), cid = step(dim * 0.5, f);
            if (h12(id2 * 1.37 + cid * 5.1 + 0.7) < 0.3) {
              float s1 = 0.12 + 0.3 * h12(id2 + cid * 3.3 + 1.1), s2 = 0.1 + 0.24 * h12(id2 + cid * 2.1 + 2.3);
              float dch = cq.x / s1 + cq.y / s2 - 1.0 + (fbmT2(p * 6.0) - 0.5) * 0.4;
              scheggia = 1.0 - smoothstep(-0.04, 0.04, dch);
            }
          }
          vec3 c = marmo * (1.0 - 0.12 * usura);
          // ---- il sole d'oro intarsiato, grande e sbiadito: due anelli, sedici raggi a punta (lunghi e corti), un
          //      anello interno, una stella a otto punte e il centro ----
          float oro = 0.0;
          if (rq < 4.7) {
            oro = max(linea(rq - 4.33, 0.026), linea(rq - 4.45, 0.016));
            float st = (angq + 3.14159265) / (TAU / 16.0);
            float psi = (fract(st) - 0.5) * (TAU / 16.0);
            float lungo = mod(floor(st), 2.0) < 0.5 ? 4.1 : 3.05;
            float semi = 0.27 * (1.0 - clamp((rq - 1.45) / (lungo - 1.45), 0.0, 1.0));
            float dR = abs(psi) * rq - semi;
            float nelR = step(1.45, rq) * step(rq, lungo);
            oro = max(oro, (1.0 - smoothstep(-0.012, 0.012, dR)) * nelR * 0.5);
            oro = max(oro, linea(dR, 0.02) * nelR);
            oro = max(oro, linea(rq - 1.45, 0.022));
            float t8 = 1.0 - abs(fract(angq / (TAU / 8.0) + 0.5) - 0.5) * 2.0;
            oro = max(oro, linea(rq - (0.42 + 0.62 * pow(t8, 1.6)), 0.02) * step(rq, 1.1));
            oro = max(oro, (1.0 - smoothstep(0.2, 0.22, rq)) * 0.7);
            oro = max(oro, linea(rq - 1.12, 0.014));
            vec2 nO = texture2D(tRumore, (p * 0.6 + 3.3) * 0.125).rg;
            oro *= (0.45 + 0.55 * smoothstep(0.25, 0.6, nO.r)) * (0.8 + 0.2 * nO.g) * 0.8;
          }
          c = mix(c, vec3(0.76, 0.52, 0.2), oro);
          c = mix(c, vec3(0.4, 0.34, 0.31), scheggia * 0.85);
          c = mix(c, vec3(0.3, 0.25, 0.23), giunto * 0.8);
          // muschio ed erba solo ai lati, sui promontori delle rovine (in fondo c'è il cordolo)
          vec2 ub = vec2((p.x - uReg.x) / (uReg.y - uReg.x), (p.y - uReg.z) / (uReg.w - uReg.z));
          float db = texture2D(tBordo, clamp(ub, 0.0, 1.0)).r * 6.0;
          float lati = smoothstep(9.8, 11.5, abs(p.x));
          float verde = 0.0;
          if (lati > 0.0) {
            float invade = (1.0 - smoothstep(0.15, 1.2, db + (fbmT(p * 1.6) - 0.5) * 1.3)) * lati;
            float nelGiunto = giunto * (1.0 - smoothstep(1.0, 3.2, db + (fbmT2(p * 0.7) - 0.5) * 3.0)) * lati;
            vec3 erba = mix(vec3(0.4, 0.5, 0.25), vec3(0.62, 0.66, 0.32), rumT(p * 2.6));
            verde = max(nelGiunto * 0.9, invade * 0.85);
            c = mix(c, erba, verde);
          }
          c *= 0.86 + 0.14 * smoothstep(0.0, 0.12, db);
          // ---- le crepe del pavimento (calcolate solo nei loro riquadri) ----
          float dc = 10.0;
          for (int b = 0; b < 2; b++) {
            vec4 B = uScatole[b];
            if (p.x > B.x && p.x < B.z && p.y > B.y && p.y < B.w) {
              for (int i = 0; i < ${NS}; i++) {
                vec4 sA = uSegA[i];
                vec2 pa = p - sA.xy, ba = sA.zw - sA.xy;
                float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
                dc = min(dc, length(pa - ba * h) - mix(uSegB[i].x, uSegB[i].y, h));
              }
            }
          }
          float fess = 0.0;
          if (dc < 0.5) {
            dc += (fbmT2(p * 5.0) - 0.5) * 0.008;
            float aaC = fwidth(dc) + 1e-4;
            fess = smoothstep(aaC, -aaC, dc);
          }
          // ---- luce: le ombre lunghe col sole basso dietro, calde dove batte il sole e fredde nell'ombra ----
          vec2 u = normalize(uSole.xz);
          float su = uSole.y / length(uSole.xz);
          float om = 0.0;
          if (p.x < -8.4 || p.x > 9.2) {                                     // le ombre cadono solo ai lati
            for (int i = 0; i < 6; i++) om = max(om, ombraColonna(p, uOmbreC[i], u, su));
            for (int i = 0; i < 4; i++) om = max(om, ombraMuro(p, uOmbreM[i], 0.84, u, su));
          }
          c *= mix(vec3(1.05, 0.98, 0.9), vec3(0.64, 0.62, 0.8), om * 0.9);
          // il riflesso del cielo sul marmo levigato e quello morbido del sole, dietro ai lottatori
          vec3 v = normalize(cameraPosition - vMondo);
          vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
          float fres = pow(1.0 - max(v.y, 0.0), 4.0);
          vec3 rifl = texture2D(tCielo, vec2(atan(r.x, -r.z) / 6.2831853 + 0.5, (degrees(asin(r.y)) + 12.0) / 90.0)).rgb;
          float lucido = (1.0 - giunto) * (1.0 - verde) * (1.0 - scheggia) * (1.0 - fess);
          c = mix(c, rifl, fres * 0.34 * lucido * uPronto);
          float ry = degrees(atan(r.x, -r.z)), re = degrees(asin(clamp(r.y, -1.0, 1.0)));
          float lobo = exp(-pow((ry - (${CI.sole[0].toFixed(1)})) / 6.0, 2.0) - pow((re - ${CI.sole[1].toFixed(1)}) / 9.0, 2.0));
          c += vec3(1.0, 0.7, 0.4) * lobo * 0.42 * lucido * (1.0 - om * 0.9);
          // la tinta pesca e rosa che cresce verso l'orizzonte
          float lont = smoothstep(1.0, -11.0, p.y);
          c = mix(c, c * vec3(1.1, 0.88, 0.86) + vec3(0.05, 0.014, 0.02), lont * 0.75);
          // ombre di nuvole che passano piano, e il pavimento appena più scuro verso chi guarda
          float nub = fbmT(p * 0.028 + vec2(uTempo * S(16.0), uTempo * S(8.0)));
          c *= mix(vec3(1.0), vec3(0.82, 0.79, 0.92), smoothstep(0.46, 0.66, nub) * 0.6);
          c *= 0.8 + 0.2 * smoothstep(8.0, -2.0, p.y);
          // dentro le crepe la notte stellata dell'altro cielo, il bordo d'oro, attorno un alone viola che pulsa
          if (dc < 0.5) {
            float puls = 0.5 + 0.5 * sin(uTempo * W(110.0) + p.x * 0.4);
            vec3 dvv = -v;
            vec2 an = vec2(degrees(atan(dvv.x, -dvv.z)), degrees(asin(dvv.y)));
            vec3 notte = mix(vec3(0.02, 0.02, 0.1), vec3(0.17, 0.06, 0.32), 0.5 + 0.5 * sin(an.x * 0.21 + an.y * 0.33));
            vec2 g = an / 0.3;
            float hs = h12(floor(g));
            notte += vec3(1.0, 0.95, 1.0) * smoothstep(0.86, 1.0, hs) * smoothstep(0.32, 0.0, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(uTempo * W(300.0 + floor(hs * 200.0)) + hs * 40.0)) * 1.7;
            notte += vec3(0.25, 0.85, 0.7) * 0.1 * puls;
            c = mix(c, notte, fess);
            float aaC = fwidth(dc) + 1e-4;
            c = mix(c, vec3(1.0, 0.76, 0.4), exp(-pow(dc / max(0.008, aaC * 0.9), 2.0)) * 0.8);
            c += vec3(0.55, 0.4, 1.0) * exp(-max(dc, 0.0) / 0.1) * 0.1 * (1.0 - fess) * (0.5 + 0.5 * puls);
          }
          vec3 dv = -v;
          float dist = length(vMondo - cameraPosition);
          if (dist > 30.0) {
            vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, 14.0 / 90.0)).rgb;
            c = mix(c, orizz, smoothstep(30.0, 140.0, dist) * 0.8 * uPronto);
          }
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
// «Giardino dei Petali»: tardo pomeriggio di primavera, foschia calda. Un cortile di lastre irregolari col muschio nei
// giunti e i petali caduti che scivolano alle folate; uno stagno calmo (riflessi increspati, carpe koi, ninfee e fiori
// di loto), un ponte di legno ad arco basso verso l'isolotto col ciliegio piangente, i sassi da guado; il grande
// ciliegio a sinistra e il pergolato di glicine sull'acqua a destra. Dietro, dipinti: la riva con le azalee potate,
// le colline a terrazze col padiglione sul poggio, i monti azzurri. Ogni 6-8 s una folata fa girare i petali, piega le
// chiome e fa dondolare i grappoli del glicine.
// =============================================================================================
const GI = {
  sole: [-22, 8], acqua: -0.35, bordo: -6, fine: 43,
  mappa: [-34, 34, -34, 16],                  // regione della mappa del suolo: x0, x1, z0, z1
};
// contorno dello stagno (x, z): il bordo dietro i lottatori, le due sponde che vanno indietro fino alla riva dipinta
// (a 44 m dall'asse) e, fuori dal pavimento, la chiusura lontana
const GI_STAGNO = [
  [9.6, -6.0], [7.4, -5.75], [5.1, -6.05], [2.6, -5.7], [0.2, -5.9], [-2.4, -5.65], [-5.0, -5.95], [-7.6, -5.7], [-10.2, -6.05], [-12.4, -6.5],
  [-13.6, -8.4], [-14.6, -11.2], [-15.9, -14.4], [-17.6, -18.2], [-19.2, -21.6], [-20.7, -24.8],
  [-16, -30], [0, -32], [16, -30],
  [20.7, -24.8], [18.6, -21.0], [16.5, -17.6], [14.6, -14.0], [12.8, -10.6], [11.2, -7.6],
];
function giDistanzaStagno(x, z) {
  let d = 1e9, dentro = false;
  const P = GI_STAGNO, n = P.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, az] = P[j], [bx, bz] = P[i];
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
    d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
    if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * vx) dentro = !dentro;
  }
  return dentro ? -d : d;
}
// punto del contorno a una certa frazione di un lato (per mettere sassi e iris lungo le sponde)
function giSulBordo(i, t) {
  const [ax, az] = GI_STAGNO[i], [bx, bz] = GI_STAGNO[(i + 1) % GI_STAGNO.length];
  return [ax + (bx - ax) * t, az + (bz - az) * t];
}

// Folata: ogni 6-8 s il vento sale in 0,7 s, resta un poco e cala in 2 s; sotto, una brezza leggera che respira.
function folata(t) {
  let e = 0;
  const k0 = Math.floor(t / 7);
  for (let k = k0 - 1; k <= k0; k++) {
    const t0 = k * 7 + 0.9 * Math.sin(k * 2.3);
    const tau = t - t0;
    if (tau < 0 || tau > 3.8) continue;
    const s = 0.7 + 0.3 * Math.sin(k * 1.3) ** 2;
    const su = clamp(tau / 0.7, 0, 1), giu = clamp((tau - 1.5) / 2.3, 0, 1);
    e = Math.max(e, s * su * su * (3 - 2 * su) * (1 - giu * giu * (3 - 2 * giu)));
  }
  return e;
}

// GLSL comune al cielo e all'acqua: i tre livelli dipinti letti col raggio (anche riflesso) e il cielo in una direzione
// (il dipinto, il sole, le nuvole che scorrono). Servono tCielo, tNuvole, tRiva, tColline, tLontano, uTempo, uPronto.
const GLSL_GI = /* glsl */`
  ${GLSL_CILINDRI}
  uniform sampler2D tCielo, tNuvole, tRiva, tColline, tLontano;
  uniform float uTempo, uPronto;
  const vec2 SOLE_G = vec2(${GI.sole[0].toFixed(1)}, ${GI.sole[1].toFixed(1)});
  vec4 strato(sampler2D t, vec3 ro, vec3 rd, vec3 ry, out float dist) {
    vec3 h = suCilindro(ro, rd, ry.x);
    dist = h.z;
    float v = (h.y - ry.y) / (ry.z - ry.y);
    if (abs(h.x) > ${TH_MAX.toFixed(1)} || v < 0.0 || v > 1.0) return vec4(0.0);
    float u = 0.5 + intQ(h.x / 50.0) / (2.0 * intQ(${(TH_MAX / 50).toFixed(4)}));
    return texture2D(t, vec2(u, v));
  }
  vec3 cieloG(vec3 d, float morbido);
  // i tre livelli dipinti lungo il raggio, dal più vicino: se uno copre del tutto, quelli dietro e il cielo non si
  // calcolano nemmeno (le colline coprono quasi tutto sotto l'orizzonte)
  vec3 scena(vec3 ro, vec3 rd, float morbido) {
    float d1, d2, d3;
    vec4 k3 = strato(tRiva, ro, rd, vec3(44.0, -1.0, 13.0), d3);
    float a3 = k3.a * uPronto;
    if (a3 > 0.997) return k3.rgb;
    vec4 k2 = strato(tColline, ro, rd, vec3(72.0, -1.0, 31.0), d2);
    float a2 = k2.a * uPronto;
    vec3 c;
    if (a2 > 0.997) c = k2.rgb;
    else {
      vec4 k1 = strato(tLontano, ro, rd, vec3(400.0, -40.0, 110.0), d1);
      float a1 = k1.a * uPronto;
      if (a1 > 0.997) c = k1.rgb;
      else {
        c = cieloG(rd, morbido);
        if (a1 > 0.003) c = daS(mix(aS(c), aS(k1.rgb), a1));
      }
      if (a2 > 0.003) c = daS(mix(aS(c), aS(k2.rgb), a2));
    }
    if (a3 > 0.003) c = daS(mix(aS(c), aS(k3.rgb), a3));
    return c;
  }
  vec3 cieloG(vec3 d, float morbido) {
    float yawD = degrees(atan(d.x, -d.z));
    float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
    vec3 c = texture2D(tCielo, vec2(yawD / 360.0 + 0.5, (clamp(el, -12.0, 78.0) + 12.0) / 90.0)).rgb;
    vec2 ds = vec2((yawD - SOLE_G.x) * cos(radians(el)), el - SOLE_G.y);
    float r = length(ds);
    c += vec3(1.0, 0.84, 0.58) * exp(-r / 3.2) * 0.32;
    float aaS = max(fwidth(r), 0.03) + morbido;
    c = mix(c, vec3(1.0, 0.97, 0.9), smoothstep(1.25 + aaS, 1.25 - aaS, r));
    float vn = (el + 2.0) / 48.0;
    if (vn > 0.0 && vn < 1.0) {
      vec4 nv = texture2D(tNuvole, vec2(yawD / 120.0 + uTempo * S(3.0), vn));
      c = mix(c, nv.rgb, nv.a);
    }
    return mix(mix(vec3(0.98, 0.86, 0.76), vec3(0.62, 0.66, 0.86), smoothstep(-5.0, 40.0, el)), c, uPronto);
  }`;

// Tronchi e rami: la corteccia come in materialeCorteccia (striature lungo il tronco, muschio sopra, filo caldo dal
// lato del sole) con la luce di chiave del giardino, la foschia dal cielo dipinto e l'immagine riflessa nello stagno.
function materialeTronchi(R, o, tempo) {
  return R(new THREE.ShaderMaterial({
    defines: o.specchio ? { SPECCHIO: 1 } : {},
    uniforms: {
      uTempo: tempo, uChiave: { value: o.chiave.clone().normalize() }, uSole: { value: o.sole.clone().normalize() },
      uScuro: { value: new THREE.Color(o.scuro) }, uChiaro: { value: new THREE.Color(o.chiaro) }, uBordo: { value: new THREE.Color(o.bordo) },
      uMuschio: { value: new THREE.Color(o.muschio) }, uAcqua: { value: new THREE.Color(o.acqua) }, uLivello: { value: o.livello },
      uDentro: { value: new THREE.Color(o.dentro ?? o.scuro) }, tCielo: { value: o.tCielo }, uPronto: o.pronto,
    },
    vertexShader: /* glsl */`
      uniform float uTempo, uLivello;
      attribute float aOmbra;
      varying vec3 vN, vMondo; varying vec2 vUv; varying float vSopra, vOmbra;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        vOmbra = aOmbra;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        vSopra = w.y - uLivello;
        vN = normalize(mat3(modelMatrix) * normal);
        w.y = max(w.y, uLivello);
        #ifdef SPECCHIO
          w.y = 2.0 * uLivello - w.y;
          float ff = w.x * 0.9 + w.z * 1.3;
          w.x += (sin(uTempo * W(260.0) + ff * 2.1) * 0.6 + sin(uTempo * W(410.0) - ff * 3.7) * 0.4) * 0.025 * (1.0 + 0.2 * vSopra);
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uChiave, uSole, uScuro, uChiaro, uBordo, uMuschio, uAcqua, uDentro;
      uniform sampler2D tCielo;
      uniform float uPronto, uLivello;
      varying vec3 vN, vMondo; varying vec2 vUv; varying float vSopra, vOmbra;
      ${GLSL_RUMORE}
      void main() {
        vec3 n = normalize(vN);
        vec3 cam = cameraPosition;
        #ifdef SPECCHIO
          cam.y = 2.0 * uLivello - cam.y;
        #endif
        vec3 v = normalize(cam - vMondo);
        float strie = rumore(vec2(vUv.y * 9.0, vUv.x * 40.0)) * 0.6 + rumore(vec2(vUv.y * 21.0, vUv.x * 90.0)) * 0.4;
        float anelli = smoothstep(0.7, 0.95, rumore(vec2(vUv.x * 160.0, vUv.y * 2.0)));
        vec3 c = mix(uScuro, uChiaro, smoothstep(0.3, 0.8, strie) * 0.55);
        c *= 1.0 - 0.25 * anelli;
        float nl = dot(n, uChiave);
        c *= mix(0.62, 1.18, smoothstep(-0.3, 0.7, nl));
        float muschio = smoothstep(0.45, 0.85, n.y + (rumore(vMondo.xz * 1.9 + vMondo.y) - 0.5) * 0.6);
        c = mix(c, uMuschio, muschio * 0.7 * (1.0 - vOmbra));
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.5) * smoothstep(-0.3, 0.6, dot(n, uSole)) * (1.0 - smoothstep(0.45, 0.9, n.y));
        c = mix(c, uBordo, clamp(rim * 1.3, 0.0, 1.0) * 0.6 * (1.0 - vOmbra));
        // dentro la chioma il legno sta all'ombra dei fiori: più scuro e tinto di malva, così resta dietro ai ciuffi
        c = mix(c, uDentro, 0.5 * vOmbra) * (1.0 - 0.18 * vOmbra);
        float dist = length(vMondo - cameraPosition);
        vec3 dv = -v;
        if (dist > 25.0) {
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 14.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(25.0, 160.0, dist) * 0.8 * uPronto);
        }
        c *= mix(0.6, 1.0, smoothstep(0.0, 0.2, vSopra));
        #ifdef SPECCHIO
          c = mix(uAcqua, c * vec3(0.82, 0.9, 0.92), 0.74 - 0.3 * smoothstep(0.0, 9.0, vSopra));
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    // l'immagine riflessa ha i triangoli girati: si disegnano le facce di dietro, che sono quelle viste dallo specchio
    side: o.specchio ? THREE.BackSide : THREE.FrontSide, fog: false,
  }));
}

// Grappoli di glicine: quadrati verticali che girano attorno all'asse verticale verso la camera, appesi a un punto e
// piegati come un pendolo (dondolio lento, la folata li spinge di lato). aA = (punto, lunghezza), aB = (larghezza,
// grappolo dell'atlante 0-3, fase, -). Colore: lilla chiaro in cima, viola in punta, luce dall'atlante (R luce, G ombra,
// B bordo dalla parte del sole).
function creaGlicine(R, grappoli, o, tempo, vento) {
  const n = grappoli.length;
  const piano = new THREE.PlaneGeometry(1, 1, 1, 6);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(piano.index);
  geo.setAttribute('position', piano.attributes.position);
  geo.setAttribute('uv', piano.attributes.uv);
  const aA = new Float32Array(n * 4), aB = new Float32Array(n * 4);
  grappoli.forEach((g, i) => { aA.set([g.p[0], g.p[1], g.p[2], g.l], i * 4); aB.set([g.w, g.cella, g.fase, g.tipo ?? 0], i * 4); });
  // due tavolozze (in cima / in punta): 0 glicine (lilla che scurisce nei boccioli in punta), 1 ciliegio piangente
  const tav = (...h) => ({ value: h.map((x) => new THREE.Color(x)) });
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
  geo.instanceCount = n;
  piano.dispose();
  const mat = R(new THREE.ShaderMaterial({
    defines: o.specchio ? { SPECCHIO: 1 } : {},
    uniforms: {
      uTempo: tempo, uVento: vento, uLivello: { value: o.livello }, tAtlante: { value: o.atlante }, tCielo: { value: o.tCielo }, uPronto: o.pronto,
      uSole: { value: o.sole.clone().normalize() }, uAcqua: { value: new THREE.Color(o.acqua) },
      uOm: tav('#5b4486', '#3d2868', '#b87898', '#a86688'), uMe: tav('#a990da', '#7a58c2', '#f2b9d0', '#e9a3c1'),
      uLu: tav('#efe6ff', '#bda2ec', '#fff0f5', '#ffdbe8'),
    },
    vertexShader: /* glsl */`
      attribute vec4 aA, aB;
      uniform float uTempo, uVento, uLivello;
      varying vec2 vUv;
      varying float vV, vVar, vTipo, vCella;
      varying vec3 vMondo;
      ${GLSL_TEMPO}
      void main() {
        vTipo = aB.w;
        float v = 1.0 - uv.y;
        float L = aA.w, f = aB.z;
        float ang = 0.06 * sin(uTempo * W(190.0) + f) + 0.035 * sin(uTempo * W(470.0) + f * 2.3) + uVento * (0.42 + 0.12 * sin(uTempo * W(900.0) + f * 1.3)) * (1.0 - 0.5 * aB.w);
        float angZ = 0.05 * sin(uTempo * W(150.0) + f * 1.7) + uVento * 0.08 * sin(f * 3.1);
        float curva = pow(v, 1.4);
        vec3 p = aA.xyz + vec3(sin(ang) * L * curva, -L * v * (1.0 - 0.06 * uVento), sin(angZ) * L * curva);
        vec3 aCam = cameraPosition - p;
        vec3 dx = normalize(vec3(aCam.z, 0.0, -aCam.x) + vec3(1e-4, 0.0, 0.0));
        p += dx * position.x * aB.x * (1.0 - 0.15 * v);
        vMondo = p;
        #ifdef SPECCHIO
          p.y = 2.0 * uLivello - p.y;
        #endif
        vUv = vec2(position.x + 0.5, v);
        vCella = aB.y;
        vV = v;
        vVar = fract(f * 3.71);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tAtlante, tCielo;
      uniform vec3 uSole, uAcqua;
      uniform float uPronto, uLivello;
      uniform vec3 uOm[4], uMe[4], uLu[4];
      varying vec2 vUv;
      varying float vV, vVar, vTipo, vCella;
      varying vec3 vMondo;
      void main() {
        vec4 t;
        if (vTipo > 0.5) {
          // la tenda del ciliegio: due grappoli in fila che si accavallano
          t = vec4(0.0);
          for (int k = 0; k < 2; k++) {
            float vk = (vUv.y - float(k) * 0.4) / 0.6;
            vec4 tk = texture2D(tAtlante, vec2((vUv.x + mod(vCella + float(k), 4.0)) / 4.0, clamp(1.0 - vk, 0.0, 1.0)));
            tk.a *= step(0.0, vk) * step(vk, 1.0);
            if (tk.a > t.a) t = tk;
          }
        } else {
          t = texture2D(tAtlante, vec2((vUv.x + vCella) / 4.0, 1.0 - vUv.y));
        }
        float aw = fwidth(t.a) + 1e-3;
        float alfa = smoothstep(0.5 - aw, 0.5 + aw, t.a);
        if (alfa < 0.02) discard;
        float l = 0.47 + t.r * 0.45 - t.g * 0.35;
        vec3 om = mix(mix(uOm[0], uOm[1], vV), mix(uOm[2], uOm[3], vV), vTipo);
        vec3 me = mix(mix(uMe[0], uMe[1], vV), mix(uMe[2], uMe[3], vV), vTipo);
        vec3 lu = mix(mix(uLu[0], uLu[1], vV), mix(uLu[2], uLu[3], vV), vTipo);
        vec3 c = mix(om, me, smoothstep(0.2, 0.6, l));
        c = mix(c, lu, smoothstep(0.62, 0.95, l));
        c *= 0.92 + 0.16 * vVar;
        vec3 v = normalize(cameraPosition - vMondo);
        c = mix(c, vec3(1.0, 0.92, 0.82), t.b * smoothstep(0.0, 0.6, -dot(v, uSole) + 0.4) * 0.7);
        float dist = length(vMondo - cameraPosition);
        vec3 dv = -v;
        if (dist > 25.0) {
          vec3 orizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / 6.2831853 + 0.5, (clamp(degrees(asin(dv.y)), -6.0, 30.0) * 0.6 + 14.0) / 90.0)).rgb;
          c = mix(c, orizz, smoothstep(25.0, 160.0, dist) * 0.8 * uPronto);
        }
        #ifdef SPECCHIO
          c = mix(uAcqua, c * vec3(0.82, 0.9, 0.92), 0.7);
        #endif
        gl_FragColor = vec4(c, alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    alphaToCoverage: true, side: THREE.DoubleSide, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.name = o.nome ?? 'glicine';
  return m;
}

// Farfalle e libellule: due ali (un quadrato piegato sul corpo) che battono; posizione e direzione aggiornate in JS.
// aT = (tipo 0 farfalla / 1 libellula, apertura, fase del battito, tinta 0-2).
function creaInsetti(R, n, tempo) {
  const piano = new THREE.PlaneGeometry(2, 1, 2, 1);
  piano.rotateX(-PI / 2);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(piano.index);
  geo.setAttribute('position', piano.attributes.position);
  geo.setAttribute('uv', piano.attributes.uv);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  aP.setUsage(THREE.DynamicDrawUsage);
  const aT = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  geo.setAttribute('aP', aP);
  geo.setAttribute('aT', aT);
  geo.instanceCount = n;
  piano.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo },
    vertexShader: /* glsl */`
      attribute vec4 aP, aT;
      uniform float uTempo;
      varying vec2 vUv;
      varying float vTipo, vTinta, vLuce;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        vTipo = aT.x; vTinta = aT.w;
        vec3 q = position;
        float ali;
        if (aT.x < 0.5) ali = 0.2 + 1.05 * abs(sin(uTempo * W(6600.0) + aT.z));      // farfalla: battito ampio
        else ali = 0.12 + 0.22 * sin(uTempo * W(30000.0) + aT.z);                       // libellula: vibrano
        float lato = sign(q.x);
        float ax = abs(q.x);
        q = vec3(lato * ax * cos(ali), ax * sin(ali), q.z) * aT.y;
        if (aT.x > 0.5) q.z *= 1.6;
        float c = cos(aP.w), s = sin(aP.w);
        q = vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z);
        vLuce = 0.75 + 0.25 * cos(ali);
        gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + q, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying float vTipo, vTinta, vLuce;
      void main() {
        vec2 q = vec2(abs(vUv.x - 0.5) * 2.0, vUv.y - 0.5);   // q.x: dal corpo alla punta dell'ala, q.y: avanti/dietro
        float a; vec3 c;
        if (vTipo < 0.5) {
          // farfalla: ala anteriore grande e tonda, posteriore più piccola, bordo scuro, corpo sottile
          float ant = length((q - vec2(0.42, 0.16)) / vec2(0.5, 0.34));
          float pos = length((q - vec2(0.3, -0.2)) / vec2(0.34, 0.3));
          float d = min(ant, pos);
          a = 1.0 - smoothstep(0.92, 1.0, d);
          vec3 base = vTinta < 0.5 ? vec3(1.0, 0.93, 0.62) : (vTinta < 1.5 ? vec3(0.72, 0.84, 1.0) : vec3(1.0, 0.97, 0.94));
          vec3 punta = vTinta < 1.5 ? vec3(0.25, 0.2, 0.26) : vec3(1.0, 0.62, 0.3);
          c = mix(base, punta, smoothstep(0.62, 0.95, ant) * step(ant, pos + 0.2) * 0.9);
          c = mix(c, vec3(0.2, 0.16, 0.18), 1.0 - smoothstep(0.03, 0.07, q.x));
          a = max(a, (1.0 - smoothstep(0.03, 0.06, q.x)) * (1.0 - smoothstep(0.3, 0.38, abs(q.y))));
        } else {
          // libellula: corpo lungo verde-azzurro, quattro ali strette e trasparenti
          float corpo = (1.0 - smoothstep(0.035, 0.06, q.x)) * (1.0 - smoothstep(0.44, 0.5, abs(q.y)));
          float a1 = 1.0 - smoothstep(0.85, 1.0, length((q - vec2(0.5, 0.1)) / vec2(0.5, 0.075)));
          float a2 = 1.0 - smoothstep(0.85, 1.0, length((q - vec2(0.47, -0.08)) / vec2(0.47, 0.08)));
          float ali = max(a1, a2);
          a = max(corpo, ali * 0.45);
          c = mix(vec3(0.88, 0.95, 1.0), vec3(0.12, 0.55, 0.6), corpo);
        }
        if (a < 0.02) discard;
        gl_FragColor = vec4(c * vLuce, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.name = 'farfalle-e-libellule';
  m.userData.aP = aP; m.userData.aT = aT;
  return m;
}

function costruisciGiardino(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-giardino';
  gruppo.userData.bordo = GI.bordo;
  const agg = [];
  const tempo = { value: 0 };
  const vento = { value: 0 };          // brezza + folata (chiome)
  const folataU = { value: 0 };        // solo la folata (glicine, acqua)
  agg.push((dt, t) => { tempo.value = t % PERIODO; });
  const L = caricatore(R, CARTELLA);
  const pronto = L.pronto;
  const rnd = casuale(4401);
  const W_ = GI.acqua;
  const SOLE = dirDa(GI.sole[0], GI.sole[1]);
  const CHIAVE = new THREE.Vector3(-0.5, 0.68, 0.55).normalize();
  const ACQUA = '#3d5c58';

  // Luci per i lottatori: chiave calda da davanti a sinistra, controluce dorato dal sole basso dietro il ciliegio,
  // cielo rosa e lilla sopra, rimbalzo verde muschio da sotto.
  const luce = new THREE.DirectionalLight('#ffe4c8', 2.0);
  luce.position.set(-8, 7, 12);
  const contro = new THREE.DirectionalLight('#ffc890', 1.4);
  contro.position.set(-7, 4, -18);
  const emisfero = new THREE.HemisphereLight('#f0d2e2', '#7f9a6a', 1.1);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#f2d8c8', 90, 600);

  const tCielo = L.tex('giardino_cielo.webp');
  const tNuvole = L.tex('giardino_nuvole.webp', { ripetiX: true });
  const tLontano = L.tex('giardino_lontano.webp');
  const tColline = L.tex('giardino_colline.webp');
  const tRiva = L.tex('giardino_riva.webp');
  const tGlicine = L.tex('giardino_glicine.webp', { lineare: true });
  const tCiuffi = L.tex('comune_ciuffi.webp', { lineare: true });
  const tRumore = texturaRumore();
  const uniStrati = { tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, tRiva: { value: tRiva }, tColline: { value: tColline }, tLontano: { value: tLontano } };

  // ---- Mappa del suolo: R distanza con segno dalla sponda (±4 m), G cortile di lastre, B petali caduti ----
  const [X0, X1, Z0, Z1] = GI.mappa;
  let tMappa;
  {
    const NX = 272, NZ = 200;
    const dati = new Uint8Array(NX * NZ * 4);
    const onde = Array.from({ length: 6 }, () => [rnd() * 6.28, 0.18 + rnd() * 0.4, 0.5 + rnd() * 0.9]);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + ((i + 0.5) / NX) * (X1 - X0), z = Z0 + ((j + 0.5) / NZ) * (Z1 - Z0);
      const sd = giDistanzaStagno(x, z);
      let ru = 0;
      for (const [f, k, a] of onde) ru += Math.sin(x * k + f) * Math.cos(z * k * 0.8 + f * 1.7) * a * 0.5;
      const cort = Math.min(14.8 + ru - Math.abs(x), sd - 1.1 + ru * 0.3, z + 8.5 + ru * 0.6);
      const ciliegio = Math.exp(-((x + 12) ** 2 + (z + 12) ** 2) / (2 * 6.5 ** 2));
      const destra = Math.exp(-((x - 15) ** 2 + (z + 20) ** 2) / (2 * 6 ** 2));
      const orlo = Math.exp(-((sd - 0.7) ** 2) / 0.6);
      const pet = clamp(0.22 + 0.75 * ciliegio + 0.4 * destra + 0.3 * orlo - 0.12 * clamp(z / 10, 0, 1), 0, 1);
      dati.set([Math.round(clamp(sd / 8 + 0.5, 0, 1) * 255), Math.round(clamp(cort / 1.4 + 0.5, 0, 1) * 255), Math.round(pet * 255), 255], (j * NX + i) * 4);
    }
    tMappa = R(new THREE.DataTexture(dati, NX, NZ, THREE.RGBAFormat));
    tMappa.magFilter = tMappa.minFilter = THREE.LinearFilter;
    tMappa.needsUpdate = true;
  }
  const uReg = new THREE.Vector4(X0, X1, Z0, Z1);

  // ---- Cielo: il dipinto col sole, le nuvole che scorrono e i tre livelli dipinti (riva, colline, monti) ----
  {
    const geo = R(new THREE.SphereGeometry(400, 48, 24));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...uniStrati, uTempo: tempo, uPronto: pronto },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vDir;
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        ${GLSL_GI}
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = scena(cameraPosition, d, 0.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cielo-del-giardino';
    m.renderOrder = 1000;
    m.frustumCulled = false;
    m.onBeforeRender = (_r, _sc, cam) => {
      m.position.copy(cam.position);
      if (m.parent) m.parent.worldToLocal(m.position);
      m.updateMatrixWorld();
    };
    gruppo.add(m);
  }

  // ---- Lo stagno: increspature, riflesso del cielo e dei livelli dipinti, fondale (basso vicino alle sponde), carpe
  //      koi sotto il pelo, petali che galleggiano, scintille del sole; oltre la riva (dove il pavimento non c'è) i
  //      livelli dipinti davanti. Disegnato in fondo al buffer di profondità: le immagini riflesse lo coprono ----
  const KOI = [
    // centro x, z, raggi, velocità angolare (rad/s), fase, lunghezza, colori
    { c: [-6.5, -10.5], r: [4.2, 2.2], w: 0.16, f: 0.0, l: 0.62, a: '#f4f0ea', b: '#e0532c' },
    { c: [-2.0, -12.5], r: [3.2, 2.6], w: -0.13, f: 2.1, l: 0.55, a: '#f07a24', b: '#ffb040' },
    { c: [1.5, -9.5], r: [3.6, 1.8], w: 0.19, f: 4.0, l: 0.5, a: '#f6f2ec', b: '#272226' },
    { c: [-9.5, -15.0], r: [2.8, 3.4], w: -0.11, f: 1.0, l: 0.6, a: '#f3c242', b: '#fff2c0' },
    { c: [4.0, -15.5], r: [3.0, 2.4], w: 0.14, f: 5.2, l: 0.52, a: '#2a2428', b: '#ea6a2a' },
  ];
  const uKoi = KOI.map(() => new THREE.Vector4());
  const scivola = { a: new THREE.Vector2(), b: new THREE.Vector2(), c: new THREE.Vector2() };
  {
    // solo dove serve: il contorno dello stagno allargato di 0,6 m (il pavimento lo copre fino alla sponda), tagliato
    // a 44 m dalla camera, dove comincia la riva dipinta
    const contorno = [];
    for (let i = 0; i < GI_STAGNO.length; i++) {
      for (let k = 0; k < 6; k++) {
        const [x, z] = giSulBordo(i, k / 6);
        const e = 0.05;
        const gx = giDistanzaStagno(x + e, z) - giDistanzaStagno(x - e, z), gz = giDistanzaStagno(x, z + e) - giDistanzaStagno(x, z - e);
        const gl = Math.hypot(gx, gz) || 1;
        let X = x + (gx / gl) * 0.6, Z = z + (gz / gl) * 0.6;
        const dz = Z - 14, rr = Math.hypot(X, dz);
        if (rr > 43.95) { X *= 43.95 / rr; Z = 14 + dz * 43.95 / rr; }
        contorno.push(new THREE.Vector2(X, -Z));
      }
    }
    const geo = R(new THREE.ShapeGeometry(new THREE.Shape(contorno)));
    geo.rotateX(-PI / 2);
    geo.translate(0, W_, 0);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        ...uniStrati, tRumore: { value: tRumore }, tMappa: { value: tMappa }, uReg: { value: uReg }, uTempo: tempo, uPronto: pronto,
        uSole: { value: SOLE }, uFolata: folataU, uScivola: { value: scivola.c },
        uKoi: { value: uKoi }, uKoiA: { value: KOI.map((k) => new THREE.Color(k.a)) }, uKoiB: { value: KOI.map((k) => new THREE.Color(k.b)) },
        uKoiL: { value: KOI.map((k) => k.l) },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMondo = w.xyz;
          vec4 p = projectionMatrix * viewMatrix * w;
          gl_Position = vec4(p.xy, p.w * 0.99998, p.w);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tMappa;
        uniform vec4 uReg;
        uniform vec3 uSole;
        uniform float uFolata;
        uniform vec2 uScivola;
        uniform vec4 uKoi[5];
        uniform vec3 uKoiA[5], uKoiB[5];
        uniform float uKoiL[5];
        varying vec3 vMondo;
        ${GLSL_TEMPO}
        ${GLSL_FBM_T}
        ${GLSL_DITHER}
        ${GLSL_GI}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        // increspature: tre onde lunghe (con la derivata esatta) e il rumore che scorre (derivata a differenze);
        // durante le folate si arruffano a chiazze. Restituisce (altezza, pendenza x, pendenza z)
        vec3 onde(vec2 p) {
          vec2 k1 = vec2(0.82, 0.57) * 2.3, k2 = vec2(-0.45, 0.89) * 3.1, k3 = vec2(0.99, -0.12) * 4.7;
          float f1 = dot(p, k1) - uTempo * W(700.0), f2 = dot(p, k2) - uTempo * W(980.0), f3 = dot(p, k3) - uTempo * W(1500.0);
          float h = (sin(f1) * 0.5 + sin(f2) * 0.35 + sin(f3) * 0.2) * 0.012;
          vec2 g = (cos(f1) * 0.5 * k1 + cos(f2) * 0.35 * k2 + cos(f3) * 0.2 * k3) * 0.012;
          vec2 q = (p * 1.3 + vec2(uTempo * S(16.0), uTempo * S(8.0))) * 0.125;
          const float e = 0.06 * 1.3 * 0.125;
          float n0 = texture2D(tRumore, q).r;
          h += (n0 - 0.5) * 0.024;
          g += vec2(texture2D(tRumore, q + vec2(e, 0.0)).r - n0, texture2D(tRumore, q + vec2(0.0, e)).r - n0) * (0.024 / 0.06);
          if (uFolata > 0.02) {
            float chiazza = smoothstep(0.45, 0.75, texture2D(tRumore, (p * 0.12 - vec2(uTempo * S(24.0), 0.0)) * 0.125).g);
            vec2 q2 = (p * 4.0 + vec2(uTempo * S(64.0), 0.0)) * 0.125;
            const float e2 = 0.06 * 4.0 * 0.125;
            float m0 = texture2D(tRumore, q2).g;
            g += vec2(texture2D(tRumore, q2 + vec2(e2, 0.0)).g - m0, texture2D(tRumore, q2 + vec2(0.0, e2)).g - m0) * (0.02 / 0.06) * uFolata * (0.4 + chiazza);
          }
          return vec3(h, g);
        }
        void main() {
          vec3 dv = normalize(vMondo - cameraPosition);
          float dist = length(vMondo - cameraPosition);
          vec2 p = vMondo.xz;
          vec2 uv = (p - vec2(uReg.x, uReg.z)) / vec2(uReg.y - uReg.x, uReg.w - uReg.z);
          float sd = (texture2D(tMappa, clamp(uv, 0.0, 1.0)).r - 0.5) * 8.0;
          float prof = clamp(-sd / 2.6, 0.0, 1.0);
          // normale dalle increspature (più calma lontano: il riflesso si fa specchio)
          vec2 gr = onde(p).yz * mix(1.0, 0.35, smoothstep(20.0, 60.0, dist));
          vec3 n = normalize(vec3(-gr.x, 1.0, -gr.y));
          vec3 r = reflect(dv, n);
          r.y = max(r.y, 0.004);
          vec3 rifl = scena(vMondo, r, 0.4);
          // il corpo dell'acqua: verde scuro dove è fondo, più chiaro e caldo vicino alle sponde (il fondale di sassi)
          vec4 nb = texture2D(tRumore, p * (0.4 * 0.125));
          vec3 corpo = mix(vec3(0.24, 0.31, 0.22), vec3(0.08, 0.15, 0.16), smoothstep(0.0, 1.0, prof));
          corpo *= 0.9 + 0.2 * nb.r;
          // carpe koi sotto il pelo (spostate un poco dalla rifrazione); le macchie sono disegnate sul pesce
          vec2 pk = p + dv.xz / max(-dv.y, 0.05) * 0.25;
          float koiM = 0.0;
          vec3 koiC = vec3(0.0);
          for (int i = 0; i < 5; i++) {
            vec4 k = uKoi[i];
            vec2 d = pk - k.xy;
            float Lk = uKoiL[i];
            if (dot(d, d) > Lk * Lk * 2.6) continue;
            float ca = cos(k.z), sa = sin(k.z);
            vec2 l = vec2(dot(d, vec2(ca, sa)), dot(d, vec2(-sa, ca)));
            l.y -= sin(k.w - l.x * 5.0) * 0.06 * smoothstep(Lk * 0.4, -Lk, l.x);
            float xr = l.x / Lk;
            float larg = 0.2 * Lk * sqrt(max(0.0, 1.0 - xr * xr)) * (xr > 0.0 ? 1.0 : 1.0 + xr * 0.55);
            float corpoK = (1.0 - smoothstep(larg * 0.6, larg, abs(l.y))) * step(-Lk, l.x) * step(l.x, Lk);
            float coda = (1.0 - smoothstep(0.05, 0.13 * Lk / 0.6, abs(l.y) - (-l.x - Lk) * 0.6)) * step(l.x, -Lk * 0.9) * step(-Lk * 1.35, l.x);
            float pinne = (1.0 - smoothstep(0.0, 0.05, abs(abs(l.y) - larg * 1.35) - 0.02)) * step(abs(l.x - Lk * 0.35), 0.08);
            float m = max(max(corpoK, coda * 0.8), pinne * 0.5);
            float macchie = smoothstep(-0.2, 0.2, sin(l.x * 10.0 / Lk * 0.6 + float(i) * 2.3 + 1.0) * cos(l.y * 14.0 - l.x * 5.0 + float(i)));
            vec3 kc = mix(uKoiA[i], uKoiB[i], macchie);
            corpo = mix(corpo, kc * 0.78, m * (0.85 - 0.45 * prof));
            koiC = mix(koiC, kc, m); koiM = max(koiM, m);
          }
          // Fresnel (dipinto: anche guardando giù l'acqua tiene un po' di cielo)
          float cosv = max(dot(-dv, n), 0.0);
          float fres = 0.12 + 0.88 * pow(1.0 - cosv, 4.0);
          fres = mix(fres, 1.0, 0.2);
          vec3 c = mix(corpo, rifl, fres);
          // le carpe nuotano appena sotto il pelo: si vedono anche dove l'acqua riflette (come nei disegni)
          c = mix(c, koiC * 0.8, koiM * 0.5 * (1.0 - 0.5 * prof));
          // scintille del sole sulle increspature
          float sc = pow(max(dot(r, uSole), 0.0), 260.0);
          sc *= smoothstep(0.55, 0.8, texture2D(tRumore, (p * 3.0 + vec2(uTempo * S(80.0), 0.0)) * 0.125).r);
          c += vec3(1.0, 0.9, 0.72) * sc * 2.4;
          // petali che galleggiano e vanno col vento
          vec2 q = (p - uScivola) / 0.45;
          vec2 cel = floor(q);
          vec2 cm = mod(cel, 64.0);
          float hp = h12(cm + 3.1);
          if (hp < 0.16) {
            vec2 o = vec2(h12(cm + 7.7), h12(cm + 1.9)) * 0.6 + 0.2;
            float ang = h12(cm + 5.3) * 6.2832 + uTempo * W(20.0) * (hp < 0.08 ? 1.0 : -1.0);
            vec2 dd = fract(q) - o;
            dd = vec2(cos(ang) * dd.x + sin(ang) * dd.y, -sin(ang) * dd.x + cos(ang) * dd.y);
            float ep = length(dd / vec2(0.16, 0.1));
            float aa = fwidth(ep) + 0.05;
            float pe = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, ep);
            c = mix(c, mix(vec3(1.0, 0.82, 0.88), vec3(1.0, 0.94, 0.96), h12(cm + 9.9)), pe * 0.92);
          }
          // il filo chiaro dove l'acqua tocca la sponda
          c += vec3(0.5, 0.45, 0.4) * exp(-pow((sd + 0.12) / 0.09, 2.0)) * 0.18;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'stagno';
    m.frustumCulled = false;
    m.renderOrder = 900;
    gruppo.add(m);
  }
  agg.push((dt, t) => {
    for (let i = 0; i < KOI.length; i++) {
      const k = KOI[i];
      const a = k.f + k.w * t;
      const x = k.c[0] + k.r[0] * Math.cos(a) + 0.4 * Math.sin(a * 3 + i);
      const z = k.c[1] + k.r[1] * Math.sin(a);
      const vx = -k.r[0] * Math.sin(a) * k.w + 1.2 * Math.cos(a * 3 + i) * k.w, vz = k.r[1] * Math.cos(a) * k.w;
      uKoi[i].set(x, z, Math.atan2(vz, vx), (t * 5.5 + i) % (PI * 2));
    }
  });

  // ---- Il pavimento: lastre irregolari col muschio nei giunti, prato e muschio attorno, la sponda bagnata, i petali
  //      caduti che scivolano alle folate, luce a macchie sotto il grande ciliegio ----
  {
    const geo = R(new THREE.PlaneGeometry(110, 74, 1, 1));
    geo.rotateX(-PI / 2);
    geo.translate(0, 0, -15);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        tRumore: { value: tRumore }, tCielo: { value: tCielo }, tMappa: { value: tMappa }, uReg: { value: uReg },
        uSole: { value: SOLE }, uChiave: { value: CHIAVE }, uPronto: pronto, uTempo: tempo, uVento: vento,
        uScivolaA: { value: scivola.a }, uScivolaB: { value: scivola.b },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tCielo, tMappa;
        uniform vec3 uSole, uChiave;
        uniform vec4 uReg;
        uniform vec2 uScivolaA, uScivolaB;
        uniform float uPronto, uTempo, uVento;
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        ${GLSL_DITHER}
        float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        vec2 h22(vec2 p) { return vec2(h12(p), h12(p + 17.31)); }
        // petali sparsi su una griglia che scorre (si ripete ogni 64 celle: lo scorrimento si riavvolge senza salti)
        float petali(vec2 p, vec2 off, float cs, float dens, float seme, out float tono) {
          vec2 q = (p - off) / cs;
          vec2 cm = mod(floor(q), 64.0);
          tono = h12(cm + seme + 5.1);
          if (h12(cm + seme) > dens) return 0.0;
          vec2 o = h22(cm + seme * 1.7) * 0.6 + 0.2;
          float ang = h12(cm + seme + 9.3) * 6.2832;
          vec2 d = fract(q) - o;
          d = vec2(cos(ang) * d.x + sin(ang) * d.y, -sin(ang) * d.x + cos(ang) * d.y);
          float e = length(d / vec2(0.22, 0.13));
          float aa = fwidth(e) + 0.03;
          float m = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, e);
          m *= 1.0 - (1.0 - smoothstep(0.0, 0.035, abs(d.y))) * step(0.15, d.x);
          return m;
        }
        void main() {
          vec2 p = vMondo.xz;
          vec2 a0 = p - vec2(0.0, 14.0);
          if (dot(a0, a0) > ${(GI.fine * GI.fine).toFixed(1)}) discard;
          vec2 uv = (p - vec2(uReg.x, uReg.z)) / vec2(uReg.y - uReg.x, uReg.w - uReg.z);
          vec4 mp = texture2D(tMappa, clamp(uv, 0.0, 1.0));
          // quattro letture del rumore (tre canali indipendenti ciascuna) bastano per tutto il pavimento
          vec3 nA = texture2D(tRumore, p * (0.3 * 0.125)).rgb;    // larga: deformazione delle lastre, chiazze del prato
          vec3 nB = texture2D(tRumore, p * (0.8 * 0.125)).rgb;    // media: orlo della sponda, giunti, muschio
          float sd = (mp.r - 0.5) * 8.0 + (nB.r - 0.5) * 0.3;
          if (sd < 0.0) discard;
          vec3 nC = texture2D(tRumore, p * (1.6 * 0.125)).rgb;    // fine: macchie delle lastre, licheni, toni del muschio
          vec3 nD = texture2D(tRumore, p * (6.0 * 0.125)).rgb;    // finissima: grana della pietra e dell'erba
          // lastre: celle di Voronoi deformate
          vec2 q = p / 1.05 + (nA.rg - 0.5) * 0.7;
          vec2 cel = floor(q), fq = fract(q);
          float d1 = 8.0, d2 = 8.0;
          vec2 id = vec2(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = h22(cel + g) * 0.76 + 0.12;
            vec2 rr = g + o - fq;
            float dd = dot(rr, rr);
            if (dd < d1) { d2 = d1; d1 = dd; id = cel + g; } else if (dd < d2) d2 = dd;
          }
          float bl = sqrt(d2) - sqrt(d1);
          float fw = fwidth(bl) + 1e-3;
          float lg = 0.045 + 0.045 * nB.g;
          float giunto = 1.0 - smoothstep(lg - fw, lg + fw, bl);
          float hs = h12(id);
          // le lastre (toni pensati in sRGB e portati in lineare): grigio caldo, beige, grigio freddo, rosato, verdognolo
          vec3 ps = mix(vec3(0.6, 0.56, 0.51), vec3(0.69, 0.63, 0.54), smoothstep(0.15, 0.85, hs));
          ps = mix(ps, vec3(0.55, 0.55, 0.54), step(0.68, fract(hs * 7.13)) * 0.8);
          ps = mix(ps, vec3(0.68, 0.58, 0.56), step(0.8, fract(hs * 3.71)) * 0.75);
          ps = mix(ps, vec3(0.54, 0.56, 0.48), step(0.9, fract(hs * 13.7)) * 0.75);
          ps *= 0.88 + 0.2 * fract(hs * 29.3);
          ps *= 0.9 + 0.16 * mix(nC.g, nC.b, step(0.5, fract(hs * 17.1))) + 0.08 * (nD.b - 0.5);
          // licheni chiari a macchie su qualche lastra
          float lich = smoothstep(0.7, 0.78, nC.r) * step(0.55, fract(hs * 5.3));
          ps = mix(ps, vec3(0.76, 0.75, 0.6), lich * 0.45);
          vec3 pietra = pow(ps, vec3(2.2));
          // bordo smussato: più scuro verso il giunto
          float bomb = smoothstep(0.0, 0.24, bl);
          pietra *= 0.74 + 0.26 * bomb;
          // il muschio sale sulle lastre dove è umido (vicino all'acqua e sotto il grande ciliegio)
          vec2 dcl = p - vec2(-13.0, -11.0);
          float umido = clamp(1.0 - smoothstep(0.4, 3.0, sd) + exp(-dot(dcl, dcl) / 60.0) * 0.7, 0.0, 1.0);
          vec3 muschio = pow(mix(vec3(0.3, 0.38, 0.19), vec3(0.45, 0.52, 0.26), nC.b), vec3(2.2));
          pietra = mix(pietra, muschio, smoothstep(0.55, 0.78, nB.b) * (1.0 - bomb * 0.75) * (0.3 + 0.6 * umido));
          // nei giunti terra scura e muschio
          vec3 cGi = pow(mix(vec3(0.3, 0.28, 0.22), vec3(0.36, 0.44, 0.23), smoothstep(0.35, 0.65, nB.b)), vec3(2.2));
          vec3 cG = mix(pietra, cGi, giunto);
          // fuori dal cortile: prato a ciuffi, muschio, qualche fiorellino
          vec3 pr = mix(vec3(0.35, 0.45, 0.23), vec3(0.5, 0.58, 0.29), smoothstep(0.3, 0.75, nA.b));
          pr = mix(pr, vec3(0.3, 0.4, 0.2), smoothstep(0.45, 0.8, nC.g) * 0.6);
          pr *= 0.84 + 0.3 * nD.r * nD.g;
          vec3 prato = pow(pr, vec3(2.2));
          vec2 gf = p / 0.3;
          vec2 cf = floor(gf);
          float fiore = (1.0 - smoothstep(0.08, 0.2, length(fract(gf) - 0.5 - (h22(cf + 1.3) - 0.5) * 0.5))) * step(0.9, h12(cf + 0.5));
          prato = mix(prato, mix(vec3(1.0, 0.92, 0.74), vec3(0.74, 0.56, 0.95), step(0.5, h12(cf + 5.5))), fiore * 0.9);
          float pieno = smoothstep(0.38, 0.62, mp.g + (hs - 0.5) * 0.9);
          vec3 c = mix(prato, cG, pieno);
          // la sponda: terra bagnata e muschio scuro
          float bag = 1.0 - smoothstep(0.0, 0.7, sd);
          c = mix(c, vec3(0.05, 0.065, 0.04), bag * 0.75);
          // petali caduti (due strati che scivolano a velocità diverse)
          float t1, t2;
          float dens = mp.b * (1.0 - bag * 0.6);
          float pe1 = petali(p, uScivolaA, 0.24, dens * 0.5, 1.0, t1);
          float pe2 = petali(p, uScivolaB, 0.2, dens * 0.36, 7.0, t2);
          c = mix(c, mix(vec3(0.98, 0.56, 0.68), vec3(0.9, 0.38, 0.52), t1), pe1 * 0.95);
          c = mix(c, mix(vec3(1.0, 0.8, 0.86), vec3(0.96, 0.62, 0.72), t2), pe2 * 0.9 * (1.0 - pe1));
          // luce a macchie sotto il grande ciliegio (si muove col vento)
          vec2 dc = p - vec2(-13.0, -11.0);
          float sotto = exp(-dot(dc, dc) / 70.0);
          float macchie = smoothstep(0.4, 0.62, fbmT(p * 0.5 + vec2(uTempo * S(8.0), 0.0) + uVento * 0.3));
          c *= mix(1.0, mix(0.6, 1.1, macchie), sotto);
          // il cielo basso (riflesso radente sulle lastre e foschia in fondo) e luce calda radente verso il sole
          vec3 v = normalize(cameraPosition - vMondo);
          vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
          vec3 orizz = texture2D(tCielo, vec2(atan(-v.x, v.z) / 6.2831853 + 0.5, 14.0 / 90.0)).rgb;
          float fres = pow(1.0 - max(v.y, 0.0), 5.0);
          float lucido = pieno * (1.0 - giunto) * (1.0 - pe1);
          c = mix(c, orizz * 0.8, fres * 0.22 * lucido * uPronto);
          c += vec3(1.0, 0.78, 0.52) * pow(max(dot(r, uSole), 0.0), 10.0) * 0.2 * lucido;
          c *= 0.8 + 0.2 * smoothstep(12.0, -4.0, p.y);
          c *= vec3(1.0, 0.95, 0.94);
          float dist = length(vMondo - cameraPosition);
          c = mix(c, orizz, smoothstep(25.0, 120.0, dist) * 0.7 * uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'cortile-e-prato';
    m.frustumCulled = false;
    gruppo.add(m);
  }

  // ---- Le cose modellate: sassi della sponda, sassi da guado, l'isolotto, il ponte, la pedana e il pergolato, iris,
  //      ninfee e fiori di loto; tutto in una geometria, più la sua immagine riflessa nello stagno ----
  const solidi = new Insieme();
  const tronchi = [];
  const ciuffiRosa = [], ciuffiVerdi = [], grappoli = [];
  const LEGNO = new THREE.Color('#8d7462'), LEGNO_S = new THREE.Color('#6a5446'), LEGNO_C = new THREE.Color('#a98e78');

  function sasso(x, y, z, r, o = {}) {
    const g = geometriaMasso(Math.floor(rnd() * 1e6), 2, o.schiaccia ?? 0.62, o.tagli ?? 7);
    const base = new THREE.Color(o.base ?? '#a59a93').offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08);
    const muschio = new THREE.Color(o.muschio ?? '#6d8a4a');
    const verde = o.verde ?? 0.8;
    _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_v.set(0, 1, 0), rnd() * PI * 2), _s.set(r * (0.9 + rnd() * 0.3), r * (o.alto ?? 1), r * (0.9 + rnd() * 0.3)));
    solidi.aggiungi(g, { m: _m.clone(), tipo: 4, coloreDi: (p, n) => _c.copy(base).lerp(muschio, clamp((n.y - 0.5) * 2.4, 0, 1) * verde) });
  }
  function scatola(cx, cy, cz, sx, sy, sz, colore, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    _m.compose(_p.set(cx, cy, cz), _q.setFromEuler(new THREE.Euler(0, ry, rz)), _s.set(1, 1, 1));
    solidi.aggiungi(g, { m: _m.clone(), tipo: 4, colore });
  }
  function palo(x, y0, y1, z, r, colore, lati = 8) {
    const g = new THREE.CylinderGeometry(r * 0.92, r, y1 - y0, lati, 1);
    g.translate(x, (y0 + y1) / 2, z);
    solidi.aggiungi(g, { tipo: 4, colore });
    const cap = new THREE.SphereGeometry(r * 1.05, lati, 4, 0, PI * 2, 0, PI / 2);
    cap.scale(1, 0.6, 1);
    cap.translate(x, y1, z);
    solidi.aggiungi(cap, { tipo: 4, colore });
  }
  function trave(punti, r, colore, lati = 6) {
    const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)));
    solidi.aggiungi(new THREE.TubeGeometry(curva, Math.max(4, punti.length * 5), r, lati, false), { tipo: 4, colore });
  }

  // sassi lungo la sponda vicina e lungo le due sponde
  for (let i = 0; i < GI_STAGNO.length; i++) {
    const [ax, az] = GI_STAGNO[i], [bx, bz] = GI_STAGNO[(i + 1) % GI_STAGNO.length];
    if (i >= 15 && i <= 18) continue;                              // la chiusura lontana (oltre la riva dipinta)
    const len = Math.hypot(bx - ax, bz - az);
    let t = rnd() * 0.3;
    while (t < len) {
      const [x, z] = giSulBordo(i, t / len);
      if (Math.hypot(x, z - 14) < GI.fine - 0.8) {
        const r = 0.32 + rnd() * 0.5;
        const nx = (bz - az) / len, nz = -(bx - ax) / len;          // verso l'acqua? (il contorno gira in senso orario)
        const off = (rnd() - 0.4) * 0.5;
        sasso(x + nx * off, W_ - 0.15 + r * 0.25, z + nz * off, r, { alto: 0.8 + rnd() * 0.4 });
      }
      t += 0.7 + rnd() * 1.6;
    }
  }
  // sassi da guado verso la riva lontana (l'approdo è dipinto a 6,5°)
  const guado = [[3.6, -7.2], [4.9, -9.4], [3.5, -11.8], [5.0, -14.2], [3.7, -16.7], [5.2, -19.3], [4.0, -22.0], [5.4, -24.7], [4.6, -27.5]];
  for (const [x, z] of guado) sasso(x, W_ - 0.05, z, 0.62 + rnd() * 0.2, { schiaccia: 0.36, tagli: 9, alto: 0.7, base: '#b4a89c', verde: 0.45 });
  // l'isolotto: un dosso di prato con la riva di sassi
  {
    const g = new THREE.SphereGeometry(1, 28, 8, 0, PI * 2, 0, PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      _p.fromBufferAttribute(p, i);
      const a = Math.atan2(_p.z, _p.x);
      const k = 1 + 0.12 * Math.sin(a * 3 + 1.2) + 0.07 * Math.sin(a * 7 + 0.3);
      p.setXYZ(i, _p.x * 2.9 * k, _p.y * 0.85 - 0.2, _p.z * 2.4 * k);
    }
    g.computeVertexNormals();
    g.translate(-4.5, W_, -18.6);
    const erba = new THREE.Color('#6f8f4a'), terra = new THREE.Color('#5d5346');
    solidi.aggiungi(g, { tipo: 2, coloreDi: (q, n) => _c.copy(terra).lerp(erba, clamp((q.y - W_ - 0.12) * 4, 0, 1)) });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * PI * 2 + rnd() * 0.4;
      sasso(-4.5 + Math.cos(a) * 2.7, W_ - 0.05, -18.6 + Math.sin(a) * 2.25, 0.32 + rnd() * 0.3);
    }
  }
  // il ponte di legno: dalla sponda sinistra all'isolotto, ad arco basso; travi, assi, pali coi cappucci, due correnti
  {
    const A = new THREE.Vector3(-15.8, 0.15, -16.4), B = new THREE.Vector3(-6.9, 0.2, -17.6);
    const dir = B.clone().sub(A); const lung = dir.length(); dir.normalize();
    const lat = new THREE.Vector3(-dir.z, 0, dir.x);
    const quota = (t) => A.y + (B.y - A.y) * t + 0.85 * Math.sin(PI * t);
    const pt = (t, s, dy = 0) => A.clone().addScaledVector(dir, lung * t).addScaledVector(lat, s).setY(quota(t) + dy);
    const larg = 0.8;
    // le due travi
    for (const s of [-larg, larg]) trave(Array.from({ length: 9 }, (_, i) => pt(i / 8, s, -0.12).toArray()), 0.09, LEGNO_S);
    // le assi
    const nA = 26;
    for (let i = 0; i < nA; i++) {
      const t = (i + 0.5) / nA;
      const c = pt(t, 0, 0);
      const t2 = Math.min(1, t + 0.01);
      const pend = Math.atan2(quota(t2) - quota(t), lung * 0.01);
      const g = new THREE.BoxGeometry(lung / nA * 0.86, 0.06, larg * 2 + 0.24);
      const ang = Math.atan2(-dir.z, dir.x);
      _m.compose(c, _q.setFromEuler(new THREE.Euler(0, ang, pend, 'YXZ')), _s.set(1, 1, 1));
      const tinta = LEGNO.clone().offsetHSL(0, (rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.07);
      solidi.aggiungi(g, { m: _m.clone(), tipo: 4, colore: tinta });
    }
    // pali, correnti, piloni nell'acqua
    for (const s of [-larg - 0.04, larg + 0.04]) {
      const top = [], mid = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const c = pt(t, s, 0);
        palo(c.x, c.y - 0.05, c.y + 0.95, c.z, 0.07, LEGNO_S, 7);
        top.push(pt(t, s, 0.86).toArray());
        mid.push(pt(t, s, 0.45).toArray());
      }
      trave(top, 0.05, LEGNO_C);
      trave(mid, 0.035, LEGNO);
      for (const t of [0.3, 0.7]) { const c = pt(t, s * 0.9, 0); palo(c.x, W_ - 1, c.y - 0.1, c.z, 0.11, LEGNO_S, 8); }
    }
  }
  // la pedana sull'acqua e il pergolato di glicine (a destra)
  {
    const x0 = 7.3, x1 = 11.3, z0 = -6.3, z1 = -15.9, yP = 0.2;
    const nA = 18;
    for (let i = 0; i < nA; i++) {
      const x = x0 + ((i + 0.5) / nA) * (x1 - x0);
      const tinta = LEGNO.clone().offsetHSL(0, (rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.07);
      scatola(x, yP, (z0 + z1) / 2, (x1 - x0) / nA * 0.88, 0.07, z0 - z1, tinta);
    }
    scatola(x0 - 0.02, yP - 0.09, (z0 + z1) / 2, 0.12, 0.16, z0 - z1 + 0.1, LEGNO_S);
    scatola(x1 + 0.02, yP - 0.09, (z0 + z1) / 2, 0.12, 0.16, z0 - z1 + 0.1, LEGNO_S);
    for (const x of [x0 + 0.2, x1 - 0.2]) for (const z of [-7, -10, -13, -15.5]) palo(x, W_ - 1, yP - 0.05, z, 0.1, LEGNO_S, 7);
    // il pergolato: otto pali, due travi lunghe, i correnti di traverso
    const px = [7.7, 10.9], pz = [-6.8, -9.7, -12.6, -15.4], hP = 3.3;
    for (const x of px) for (const z of pz) palo(x, yP, hP, z, 0.12, LEGNO_S, 8);
    for (const x of px) scatola(x, hP + 0.06, (pz[0] + pz[3]) / 2, 0.16, 0.2, pz[0] - pz[3] + 1.2, LEGNO_S);
    for (let i = 0; i < 11; i++) {
      const z = pz[0] + 0.45 - (i / 10) * (pz[0] - pz[3] + 0.9);
      scatola((px[0] + px[1]) / 2, hP + 0.22, z, px[1] - px[0] + 0.9, 0.12, 0.1, LEGNO);
    }
    // i fusti del glicine che salgono attorcigliati ai due pali davanti e corrono sulle travi
    for (const [x, z, giri] of [[7.7, -6.8, 2.5], [10.9, -6.8, -2.2]]) {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, a = t * giri * PI * 2;
        pts.push([x + Math.cos(a) * 0.17, yP + t * (hP - yP + 0.1), z + Math.sin(a) * 0.17]);
      }
      for (let i = 1; i <= 8; i++) pts.push([x + Math.sin(i * 1.3) * 0.12, hP + 0.28 + Math.sin(i) * 0.06, z - i * 1.05]);
      tronchi.push({ punti: pts, r: (t) => 0.085 * (1 - 0.45 * t) * (1 + 0.15 * Math.sin(t * 40)), lati: 7, anelli: 60 });
    }
    // i grappoli: appesi sotto i correnti e le travi, fitti al centro, più corti ai bordi; le foglie sopra
    for (let i = 0; i < 280; i++) {
      // più fitti lungo i bordi (quelli che si vedono dal cortile) e sotto i correnti
      let x = px[0] - 0.35 + rnd() * (px[1] - px[0] + 0.7);
      let z = pz[0] + 0.45 - rnd() * (pz[0] - pz[3] + 0.9);
      if (rnd() < 0.35) x = rnd() < 0.5 ? px[0] - 0.3 + rnd() * 0.5 : px[1] + 0.3 - rnd() * 0.5;
      if (rnd() < 0.15) z = pz[0] + 0.45 - rnd() * 0.5;
      const bordo = Math.min(x - px[0] + 0.35, px[1] + 0.35 - x, pz[0] + 0.45 - z, z - pz[3] + 0.45);
      const l = (0.6 + rnd() * 0.75) * (0.6 + 0.4 * clamp(bordo / 1.0, 0, 1));
      grappoli.push({ p: [x, hP + 0.1 + rnd() * 0.12, z], l, w: 0.19 + rnd() * 0.08, cella: Math.floor(rnd() * 4), fase: rnd() * 6.28 });
    }
    for (let i = 0; i < 230; i++) {
      const x = px[0] - 0.5 + rnd() * (px[1] - px[0] + 1.0), z = pz[0] + 0.6 - rnd() * (pz[0] - pz[3] + 1.2);
      ciuffiVerdi.push({ p: [x, hP + 0.22 + rnd() * 0.32, z], d: 0.34 + rnd() * 0.26, n: [(x - 9.3) * 0.6 + (rnd() - 0.5), 0.5 + rnd() * 0.4, 0.3 + (rnd() - 0.5)], cella: 2 + Math.floor(rnd() * 2) + 0.15 + rnd() * 0.25, vento: 0.06 });
    }
    // qualche ciuffo di foglie che ricade dai bordi, tra i grappoli
    for (let i = 0; i < 40; i++) {
      const lato = i % 3;
      const x = lato === 0 ? px[0] - 0.25 : lato === 1 ? px[1] + 0.25 : px[0] + rnd() * (px[1] - px[0]);
      const z = lato === 2 ? pz[0] + 0.35 : pz[0] + 0.3 - rnd() * (pz[0] - pz[3] + 0.6);
      ciuffiVerdi.push({ p: [x, hP + 0.05 - rnd() * 0.25, z], d: 0.32 + rnd() * 0.24, n: [lato === 0 ? -1 : lato === 1 ? 1 : 0, -0.2, lato === 2 ? 1 : 0.3], cella: 2 + Math.floor(rnd() * 2) + 0.1 + rnd() * 0.2, vento: 0.08 });
    }
  }
  // iris e ciuffi d'erba lungo le sponde (foglie a spada che ondeggiano, qualche fiore viola)
  {
    const foglia = new THREE.Color('#4d7246'), punta = new THREE.Color('#8fae62'), viola = new THREE.Color('#6a4cae');
    const posti = [[-11.6, -6.6], [-8.8, -6.3], [-5.9, -6.4], [-1.2, -6.2], [1.6, -6.4], [6.4, -6.5], [8.6, -6.6], [-13.9, -9.6],
      [-15.1, -12.6], [-16.6, -15.8], [-18.3, -19.6], [13.5, -12.0], [15.4, -15.6], [17.4, -19.0], [-3.8, -16.6], [-6.4, -19.9]];
    for (const [x, z] of posti) {
      const n = 7 + Math.floor(rnd() * 6);
      const alto = 0.6 + rnd() * 0.5;
      for (let k = 0; k < n; k++) {
        const a = rnd() * PI * 2, inc = 0.1 + rnd() * 0.35, h = alto * (0.6 + rnd() * 0.4);
        const bx = x + Math.cos(a) * 0.12, bz = z + Math.sin(a) * 0.12;
        const pos = [], idx = [];
        for (let j = 0; j <= 4; j++) {
          const t = j / 4, w = 0.045 * (1 - t * 0.9);
          const cx = bx + Math.cos(a) * inc * h * t * t, cz = bz + Math.sin(a) * inc * h * t * t, cy = W_ + 0.05 + h * t;
          pos.push(cx - Math.sin(a) * w, cy, cz + Math.cos(a) * w, cx + Math.sin(a) * w, cy, cz - Math.cos(a) * w);
          if (j < 4) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        solidi.aggiungi(g, { tipo: 2, coloreDi: (q) => _c.copy(foglia).lerp(punta, clamp((q.y - W_) / h, 0, 1)), ondeggiaDi: (q) => clamp((q.y - W_) / h, 0, 1) ** 2 * 0.06 });
        if (rnd() < 0.3) {
          const fg = new THREE.OctahedronGeometry(0.075, 0);
          fg.scale(1, 0.7, 1);
          fg.translate(bx + Math.cos(a) * inc * h, W_ + 0.1 + h, bz + Math.sin(a) * inc * h);
          solidi.aggiungi(fg, { tipo: 6, colore: viola, ondeggiaDi: () => 0.06 });
        }
      }
    }
  }
  // ninfee (tipo 7: niente immagine) e fiori di loto
  {
    const gruppi = [[-9.2, -9.6, 8], [-1.6, -13.2, 6], [-7.0, -21.8, 6], [12.4, -19.6, 5], [-12.6, -15.8, 5], [1.8, -21.0, 5], [-3.6, -9.0, 3]];
    const verde = new THREE.Color('#4f7a40'), chiaro = new THREE.Color('#7da658'), rosso = new THREE.Color('#8a5a48');
    const loti = [];
    for (const [cx, cz, n] of gruppi) {
      for (let k = 0; k < n; k++) {
        const r = 0.3 + rnd() * 0.32;
        const x = cx + (rnd() - 0.5) * 2.6, z = cz + (rnd() - 0.5) * 1.9;
        if (giDistanzaStagno(x, z) > -r - 0.2) continue;
        const tacca = 0.45 + rnd() * 0.2;
        const g = new THREE.CircleGeometry(r, 18, tacca / 2, PI * 2 - tacca);
        g.rotateX(-PI / 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, (p.getX(i) ** 2 + p.getZ(i) ** 2) / (r * r) * 0.025);
        g.rotateY(rnd() * PI * 2);
        g.translate(x, W_ + 0.015, z);
        const bordo = rnd() < 0.3 ? rosso : verde;
        solidi.aggiungi(g, { tipo: 7, mov: [0.012, 40, rnd() * 6, 0], coloreDi: (q) => _c.copy(chiaro).lerp(bordo, clamp(Math.hypot(q.x - x, q.z - z) / r, 0, 1) ** 1.5) });
        if (rnd() < 0.3) loti.push([x + (rnd() - 0.5) * r * 0.6, z + (rnd() - 0.5) * r * 0.6, rnd() < 0.3]);
      }
    }
    const bianco = new THREE.Color('#fff2f4'), rosa = new THREE.Color('#ee86ac'), giallo = new THREE.Color('#ffd25a');
    for (const [x, z, boccio] of loti) {
      const prof = boccio
        ? [[0.0, 0.0], [0.05, 0.03], [0.07, 0.1], [0.05, 0.19], [0.0, 0.25]]
        : [[0.0, 0.0], [0.05, 0.02], [0.12, 0.07], [0.17, 0.14], [0.2, 0.2]];
      const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 24);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        _p.fromBufferAttribute(p, i);
        const a = Math.atan2(_p.z, _p.x);
        const punte = Math.abs(Math.cos(a * 4)) ** 3;
        if (!boccio) p.setY(i, _p.y + (_p.y / 0.2) ** 2 * (punte * 0.07 - 0.02));
      }
      g.computeVertexNormals();
      g.translate(x, W_ + 0.02, z);
      solidi.aggiungi(g, { tipo: 6, mov: [0.012, 40, x, 0], coloreDi: (q) => _c.copy(bianco).lerp(rosa, clamp((q.y - W_ - 0.05) / 0.22, 0, 1) ** 1.3) });
      if (!boccio) {
        const c = new THREE.CylinderGeometry(0.045, 0.05, 0.05, 10);
        c.translate(x, W_ + 0.07, z);
        solidi.aggiungi(c, { tipo: 6, colore: giallo, mov: [0.012, 40, x, 0] });
      }
    }
  }

  // ---- Gli alberi: il grande ciliegio a sinistra (tronco storto che si piega sull'acqua), il ciliegio piangente
  //      sull'isolotto, un ciliegio sulla sponda destra; le chiome sono mazzi di fiori dell'atlante (celle 0-1, a
  //      lobi) di misure diverse, più scuri sotto, con qualche varco e i ciuffetti sciolti in punta ai rametti ----
  // I ciliegi prendono i numeri casuali da rc; da rnd si consumano gli stessi numeri di prima (brucia), così le tende
  // del ciliegio piangente, i cespugli e le farfalle restano quelli di prima.
  const rc = casuale(7321);
  const brucia = (n) => { for (let i = 0; i < n; i++) rnd(); };
  const bruciaChioma = (n) => {
    for (let i = 0; i < n; i++) {
      rnd();
      let l;
      do { const x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.25);
      brucia(4);
    }
  };
  function chiomaFiori(centri, n, o) {
    // centri: [x, y, z, rx, ry, rz]. Ciuffi soprattutto verso la superficie, tanti piccoli e pochi grandi; in molti
    // lobi un varco (un cilindro verso chi guarda, spostato verso il bordo del lobo) lascia vedere i rami e il cielo;
    // la parte decimale della cella scurisce i ciuffi in basso. Normale dal centro generale.
    const g = o.centro;
    let y0 = Infinity, y1 = -Infinity;
    for (const [, cy, , , ry] of centri) { y0 = Math.min(y0, cy - ry); y1 = Math.max(y1, cy + ry); }
    const varchi = centri.map(([cx, cy, cz, rx, ry, rz]) => {
      if (rc() > (o.varchi ?? 0.5)) return null;
      const t = new THREE.Vector3(-cx / rx, (3.5 - cy) / ry, (14 - cz) / rz).normalize();
      const u = new THREE.Vector3().crossVectors(t, _v.set(0, 1, 0)).normalize();
      const w = new THREE.Vector3().crossVectors(u, t);
      const a = rc() * PI * 2, s = 0.38 + rc() * 0.3;
      return { t, c: u.multiplyScalar(Math.cos(a) * s).addScaledVector(w, Math.sin(a) * s), r: 0.26 + rc() * 0.14 };
    });
    for (let fatti = 0, tent = 0; fatti < n && tent < n * 30; tent++) {
      const li = Math.floor(rc() * centri.length);
      const [cx, cy, cz, rx, ry, rz] = centri[li];
      let x, y, z, l;
      do { x = rc() * 2 - 1; y = rc() * 2 - 1; z = rc() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.12);
      const vr = varchi[li];
      if (vr) {
        _v.set(x, y, z).sub(vr.c);
        const lungo = _v.dot(vr.t);
        if (_v.lengthSq() - lungo * lungo < vr.r * vr.r) continue;
      }
      const p = [cx + x * rx, cy + y * ry, cz + z * rz];
      const rel = (p[1] - y0) / Math.max(y1 - y0, 1e-3);
      ciuffiRosa.push({
        p, d: o.d[0] + (o.d[1] - o.d[0]) * Math.pow(rc(), 1.25), n: [p[0] - g[0], (p[1] - g[1]) * 1.3, p[2] - g[2]],
        cella: Math.floor(rc() * 2) + Math.min(0.45, (o.scuro ?? 0.44) * Math.pow(1 - rel, 1.3)),
        mov: [0.04, 30 + Math.floor(rc() * 20), rc() * 6], vento: o.vento ?? 0.09,
      });
      fatti++;
    }
  }
  // rametti sottili che escono dal fianco basso del lobo (di lato o in giù, mai verso chi guarda: così il legno si
  // vede contro il fondo e non sopra i fiori) con i ciuffetti sciolti lungo la metà esterna; la punta del legno resta
  // dentro l'ultimo ciuffetto, che sta un poco più avanti
  function rametti(lobo, dirs) {
    const [cx, cy, cz, rx, ry, rz] = lobo;
    for (const d0 of dirs) {
      const d = _v.set(...d0).normalize().toArray();
      const lung = 0.8 + rc() * 0.6;
      const da = [cx + d[0] * rx * 0.72, cy + d[1] * ry * 0.72, cz + d[2] * rz * 0.72];
      const a = [cx + d[0] * (rx + lung), cy + d[1] * (ry + lung) - 0.25 * lung, cz + d[2] * (rz + lung)];
      const mezzo = [(da[0] + a[0]) / 2 + (rc() - 0.5) * 0.25, (da[1] + a[1]) / 2 + 0.1, (da[2] + a[2]) / 2 + (rc() - 0.5) * 0.25];
      tronchi.push({ punti: [da, mezzo, a], r: (t) => 0.026 * (1 - 0.6 * t) + 0.01, lati: 5, anelli: 8 });
      const k = 5 + Math.floor(rc() * 3);
      for (let i = 0; i < k; i++) {
        const t = i === 0 ? 1 : 0.18 + 0.78 * (i - 1 + rc()) / (k - 1);
        const q = [0, 1, 2].map((j) => (1 - t) * (1 - t) * da[j] + 2 * (1 - t) * t * mezzo[j] + t * t * a[j]);
        const p = i === 0 ? [q[0], q[1] + 0.04, q[2] + 0.18] : [q[0] + (rc() - 0.5) * 0.3, q[1] + (rc() - 0.3) * 0.3, q[2] + 0.08 + rc() * 0.2];
        ciuffiRosa.push({ p, d: i === 0 ? 0.55 + rc() * 0.15 : 0.3 + rc() * 0.28, n: [d[0], d[1] * 1.3 + 0.15, d[2]],
          cella: Math.floor(rc() * 2) + (d[1] < 0 ? 0.18 : 0.0), mov: [0.02, 30 + Math.floor(rc() * 20), rc() * 6], vento: 0.05 });
      }
    }
  }
  function chioma(centri, n, o) {
    // centri: [x, y, z, rx, ry, rz]; i ciuffi stanno soprattutto verso la superficie; normale dal centro generale
    const g = o.centro;
    for (let i = 0; i < n; i++) {
      const [cx, cy, cz, rx, ry, rz] = centri[Math.floor(rnd() * centri.length)];
      let x, y, z, l;
      do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.25);
      const p = [cx + x * rx, cy + y * ry, cz + z * rz];
      (o.lista ?? ciuffiRosa).push({
        p, d: o.d[0] + rnd() * (o.d[1] - o.d[0]), n: [p[0] - g[0], (p[1] - g[1]) * 1.3, p[2] - g[2]],
        cella: (o.celle ?? [0, 1])[Math.floor(rnd() * (o.celle ?? [0, 1]).length)], mov: [0.04, 30 + Math.floor(rnd() * 20), rnd() * 6], vento: o.vento ?? 0.09,
      });
    }
  }
  // grande ciliegio
  tronchi.push({ punti: [[-16.3, -0.4, -11.6], [-16.0, 1.2, -12.0], [-15.2, 2.7, -12.4], [-14.0, 3.9, -12.6], [-12.6, 4.9, -12.6]], r: (t, a) => (0.62 - 0.28 * t) * (1 + 0.5 * Math.exp(-t * 10)) * (1 + 0.07 * Math.sin(a * PI * 8 + t * 9)), lati: 14, anelli: 26 });
  // la punta di un ramo grosso finisce dentro un ciuffo spostato verso chi guarda (la media delle direzioni delle
  // camere), e dentro la chioma il ramo porta qualche ciuffetto: dove un varco della chioma lo lascia scoperto si vede
  // un ramo fiorito che si perde tra i fiori, non un bastone tagliato (niente numeri casuali: il resto non cambia)
  let punte = 0;
  const dentroChioma = (p, lobi) => lobi.some(([cx, cy, cz, rx, ry, rz]) => Math.hypot((p[0] - cx) / rx, (p[1] - cy) / ry, (p[2] - cz) / rz) < 0.95);
  const fioriSulRamo = (b, g, verso, d, avanti) => {
    const k = punte++;
    ciuffiRosa.push({ p: [b[0] + verso[0] * avanti, b[1] + verso[1] * avanti, b[2] + verso[2] * avanti], d, n: [b[0] - g[0], (b[1] - g[1]) * 1.3, b[2] - g[2]],
      cella: (k % 2) + 0.12, mov: [0.04, 30 + (k * 7) % 20, k * 0.9], vento: 0.09 });
  };
  // rami: dal tronco verso i lobi della chioma, piegati e un po' storti; entrano nella chioma da sotto e finiscono
  // nel mezzo del lobo (niente rametti che spuntano tra i fiori)
  function ramo(a, b, piega, r0, nr) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), P = new THREE.Vector3(...piega);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const q = A.clone().lerp(B, t).addScaledVector(P, Math.sin(PI * t));
      if (i > 0 && i < 6) q.add(_v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.28));
      pts.push(q.toArray());
    }
    tronchi.push({ punti: pts, r: (t) => r0 * (1 - 0.85 * t) + 0.022, lati: 8, anelli: 16 });
    brucia(nr * 6 + (1 + nr) * 28);                                  // i rametti e i ciuffi di prima
    for (const q of [pts[4], pts[5]]) if (dentroChioma(q, LOBI)) fioriSulRamo(q, [-13, 8, -12.5], [0.45, -0.29, 0.85], 0.6, 0.2);
    fioriSulRamo(b, [-13, 8, -12.5], [0.45, -0.29, 0.85], 1.0, 0.3);
  }
  const LOBI = [[-18.4, 8.6, -15.2, 3.0, 1.9, 2.8], [-12.2, 9.1, -16.0, 3.2, 1.9, 2.8], [-7.4, 8.3, -10.8, 3.1, 1.7, 2.6], [-11.6, 9.8, -8.6, 2.8, 1.7, 2.6],
    [-19.4, 7.2, -9.2, 2.6, 1.7, 2.6], [-14.4, 10.2, -12.0, 3.4, 1.8, 3.2], [-9.4, 9.6, -13.8, 2.6, 1.6, 2.4]];
  ramo([-15.4, 2.4, -12.3], [-18.2, 8.0, -15.0], [-0.7, 0.2, 0.3], 0.3, 3);
  ramo([-14.0, 3.9, -12.6], [-12.4, 8.5, -15.6], [0.6, 0.1, 0.2], 0.28, 3);
  ramo([-12.8, 4.8, -12.6], [-7.8, 7.8, -10.9], [0.2, 0.9, 0.1], 0.27, 3);
  ramo([-12.8, 4.8, -12.6], [-11.6, 9.2, -8.9], [-0.5, 0.1, 0.2], 0.25, 3);
  ramo([-15.2, 2.9, -12.4], [-19.0, 6.8, -9.4], [0.1, 0.7, 0.2], 0.24, 3);
  ramo([-13.6, 4.4, -12.6], [-14.3, 9.6, -12.2], [0.4, 0.0, -0.4], 0.24, 3);
  ramo([-10.75, 6.7, -11.95], [-9.5, 9.0, -13.7], [0.3, 0.1, 0.1], 0.14, 2);   // nasce dal ramo grosso
  chiomaFiori(LOBI, 250, { centro: [-13, 8, -12.5], d: [0.8, 2.4] });
  bruciaChioma(230);
  rametti(LOBI[0], [[-0.9, -0.35, 0.1]]);
  rametti(LOBI[2], [[0.9, -0.3, 0.1], [0.45, -0.85, 0.15]]);
  rametti(LOBI[3], [[0.2, -0.95, 0.15]]);
  rametti(LOBI[4], [[-0.85, -0.45, 0.1], [-0.3, -0.9, 0.15]]);
  rametti(LOBI[6], [[0.95, -0.2, -0.1]]);
  // ciliegio piangente sull'isolotto: tronco corto, rami ad arco che ricadono, tende di fiori fino quasi all'acqua
  tronchi.push({ punti: [[-4.4, W_ + 0.2, -18.8], [-4.3, 1.6, -18.9], [-4.5, 3.0, -18.7], [-4.3, 4.2, -18.9]], r: (t) => 0.3 * (1 - 0.4 * t) * (1 + 0.4 * Math.exp(-t * 9)), lati: 10, anelli: 14 });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * PI * 2 + rnd() * 0.3, R2 = 2.0 + rnd() * 0.8;
    const ca = Math.cos(a), sa = Math.sin(a);
    const arco = (t) => [-4.4 + ca * R2 * Math.sin(t * PI * 0.55), 4.0 + 1.0 * Math.sin(t * PI * 0.9) - 3.0 * t * t, -18.8 + sa * R2 * Math.sin(t * PI * 0.55) * 0.9];
    if (k % 2 === 0) tronchi.push({ punti: [0, 0.25, 0.5].map(arco), r: (t) => 0.07 * (1 - 0.6 * t) + 0.015, lati: 5, anelli: 8 });
    // ciuffi lungo la parte alta dell'arco (la cupola)
    for (let j = 0; j < 4; j++) {
      const p = arco(0.06 + j * 0.1);
      brucia(5);
      ciuffiRosa.push({ p: [p[0] + (rc() - 0.5) * 0.3, p[1] + 0.1, p[2] + (rc() - 0.5) * 0.3], d: 0.48 + Math.pow(rc(), 1.5) * 0.55, n: [ca, 0.7, sa],
        cella: Math.floor(rc() * 2), mov: [0.03, 35, rc() * 6], vento: 0.06 });
    }
    // le tende: grappoli lunghi che pendono dall'arco fin quasi all'acqua (più corti vicino al tronco)
    for (let j = 0; j < 10; j++) {
      const t = 0.05 + rnd() * 0.7;
      const p = arco(t);
      const fondo = W_ + 0.2 + rnd() * 0.9 + (0.75 - t) * 1.3 * rnd();
      grappoli.push({ p: [p[0] + (rnd() - 0.5) * 0.35, p[1] + 0.05, p[2] + (rnd() - 0.5) * 0.35], l: Math.max(0.8, p[1] - fondo), w: 0.24 + rnd() * 0.18,
        cella: Math.floor(rnd() * 4), fase: rnd() * 6.28, tipo: 1 });
    }
  }
  chiomaFiori([[-4.4, 4.75, -18.8, 2.3, 0.85, 2.0]], 46, { centro: [-4.4, 3.9, -18.8], d: [0.55, 1.3], varchi: 0, scuro: 0.2 });
  bruciaChioma(46);
  // ciliegio sulla sponda destra, più in fondo
  const LOBI_D = [[14.4, 7.0, -21.6, 2.6, 1.6, 2.4], [19.6, 7.6, -25.6, 2.8, 1.7, 2.4], [16.6, 8.6, -24.6, 3.0, 1.7, 2.6]];
  tronchi.push({ punti: [[18.6, -0.3, -23.2], [18.4, 1.8, -23.4], [17.6, 3.6, -23.6], [16.8, 4.8, -23.8]], r: (t) => 0.45 * (1 - 0.4 * t) * (1 + 0.4 * Math.exp(-t * 9)), lati: 12, anelli: 18 });
  for (const r of [[[17.6, 3.6, -23.6], [15.8, 5.4, -22.6], [14.2, 6.4, -21.6]], [[17.0, 4.4, -23.7], [18.6, 6.2, -25.0], [19.8, 7.2, -26.0]], [[16.8, 4.8, -23.8], [16.6, 6.8, -24.8], [16.0, 7.8, -25.2]]]) {
    tronchi.push({ punti: r, r: (t) => 0.22 * (1 - 0.7 * t) + 0.03, lati: 7, anelli: 10 });
    const q = r[1].map((v, j) => (v + r[2][j]) / 2);
    if (dentroChioma(q, LOBI_D)) fioriSulRamo(q, [17, 7, -24], [-0.33, -0.13, 0.93], 0.6, 0.2);
    fioriSulRamo(r[2], [17, 7, -24], [-0.33, -0.13, 0.93], 1.0, 0.3);
  }
  chiomaFiori(LOBI_D, 160, { centro: [17, 7, -24], d: [0.8, 2.3] });
  bruciaChioma(150);
  rametti(LOBI_D[0], [[-0.9, -0.4, 0.1], [-0.35, -0.9, 0.15]]);
  rametti(LOBI_D[1], [[0.9, -0.35, 0.05]]);
  // cespugli verdi tondi ai piedi degli alberi e lungo le sponde (foglie)
  for (const [x, z, r] of [[-17.8, -8.4, 1.1], [-19.6, -13.4, 1.3], [-14.4, -5.0, 0.8], [13.6, -8.2, 0.9], [15.6, -11.8, 1.1], [19.2, -17.6, 1.2], [-20.6, -18.4, 1.0]]) {
    chioma([[x, r * 0.55, z, r, r * 0.6, r]], Math.round(26 * r), { centro: [x, 0, z], d: [0.45, 0.72], celle: [2, 3], lista: ciuffiVerdi, vento: 0.04 });
  }

  // materiali e meshe dei solidi, dei tronchi e delle chiome (con le immagini riflesse)
  const oSolidi = {
    chiave: CHIAVE, sole: SOLE, ombra: '#7f7896', luce: '#fff0e0', cielo: '#e8c8d8', rimbalzo: '#9aa880', bordo: '#ffe2b0',
    foschiaDa: [30, 260, 0.85], tCielo, pronto, livello: W_, acqua: ACQUA,
  };
  const geoSolidi = solidi.geometria(R);
  const mSolidi = new THREE.Mesh(geoSolidi, materialeSolido(R, oSolidi, tempo, vento));
  mSolidi.name = 'sponde-ponte-pergolato';
  mSolidi.frustumCulled = false;
  gruppo.add(mSolidi);
  const mSolidiS = new THREE.Mesh(geoSolidi, materialeSolido(R, { ...oSolidi, specchio: true }, tempo, vento));
  mSolidiS.name = 'sponde-ponte-pergolato-riflessi';
  mSolidiS.frustumCulled = false;
  mSolidiS.renderOrder = 850;
  gruppo.add(mSolidiS);
  {
    const geos = tronchi.map((tr) => geometriaTronco(tr.punti, tr.r, tr.lati, tr.anelli));
    const pos = [], nor = [], uv = [], idx = [];
    for (const g of geos) {
      const b = pos.length / 3;
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
      for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i));
      g.dispose();
    }
    const geo = R(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // quanto il legno sta dentro le chiome dei due ciliegi grandi (0 fuori, 1 nel mezzo di un lobo)
    const omb = new Float32Array(pos.length / 3), lobi = [...LOBI, ...LOBI_D];
    for (let i = 0; i < omb.length; i++) {
      for (const [cx, cy, cz, rx, ry, rz] of lobi) {
        const dn = Math.hypot((pos[i * 3] - cx) / rx, (pos[i * 3 + 1] - cy) / ry, (pos[i * 3 + 2] - cz) / rz);
        omb[i] = Math.max(omb[i], clamp((1.0 - dn) / 0.4, 0, 1));
      }
    }
    geo.setAttribute('aOmbra', new THREE.BufferAttribute(omb, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const oT = { chiave: CHIAVE, sole: SOLE, scuro: '#4c3d3c', chiaro: '#8c7468', bordo: '#ffcf9a', muschio: '#5f7448', dentro: '#7a5468', acqua: ACQUA, livello: W_, tCielo, pronto };
    const mT = new THREE.Mesh(geo, materialeTronchi(R, oT, tempo));
    mT.name = 'tronchi-e-rami'; mT.frustumCulled = false;
    const mTS = new THREE.Mesh(geo, materialeTronchi(R, { ...oT, specchio: true }, tempo));
    mTS.name = 'tronchi-riflessi'; mTS.frustumCulled = false; mTS.renderOrder = 850;
    gruppo.add(mT, mTS);
  }
  const oRosa = {
    atlante: tCiuffi, tCielo, pronto, chiave: CHIAVE, sole: SOLE, livello: W_, acqua: ACQUA,
    ombra: '#b0749a', medio: '#eba8c6', luce: '#ffe0ec', bordo: '#ffe4da', foschiaDa: [30, 260, 0.85], nome: 'fiori-di-ciliegio',
  };
  const oVerdi = { ...oRosa, ombra: '#273d30', medio: '#486a3e', luce: '#7c9c50', bordo: '#e0d494', nome: 'foglie' };
  const daCam = (q) => q.p[0] ** 2 + (q.p[1] - 3.5) ** 2 + (q.p[2] - 14) ** 2;
  for (const [lista, o] of [[ciuffiRosa, oRosa], [ciuffiVerdi, oVerdi]]) {
    lista.sort((a, b) => daCam(a) - daCam(b));
    const m = creaChiome(R, lista, o, tempo, vento);
    const s = creaChiome(R, lista, { ...o, specchio: true, nome: `${o.nome}-riflessi` }, tempo, vento);
    s.renderOrder = 850;
    gruppo.add(m, s);
  }
  // i grappoli del glicine e la loro immagine
  {
    const oG = { atlante: tGlicine, tCielo, pronto, sole: SOLE, livello: W_, acqua: ACQUA };
    grappoli.sort((a, b) => daCam(a) - daCam(b));
    const g1 = creaGlicine(R, grappoli, oG, tempo, folataU);
    const g2 = creaGlicine(R, grappoli, { ...oG, specchio: true, nome: 'glicine-riflesso' }, tempo, folataU);
    g2.renderOrder = 850;
    gruppo.add(g1, g2);
  }

  // ---- Raggi di sole tra i rami: un velo additivo davanti al fondo, a strisce che partono dal sole ----
  {
    const zR = -15;
    const tS = (zR - 14) / SOLE.z;
    const ancora = new THREE.Vector2(SOLE.x * tS, 3.5 + SOLE.y * tS);
    const geo = R(new THREE.PlaneGeometry(24, 9.6, 1, 1));
    geo.translate(ancora.x + 9, ancora.y - 4.2, zR);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { tRumore: { value: tRumore }, uTempo: tempo, uAncora: { value: ancora }, uPronto: pronto, uVento: vento },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform vec2 uAncora;
        uniform float uPronto, uVento, uTempo;
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        ${GLSL_TEMPO}
        void main() {
          vec2 d = vMondo.xy - uAncora;
          float l = length(d);
          float ang = atan(d.y, d.x);
          float giu = smoothstep(0.2, -0.5, d.y / max(l, 1e-3)) * smoothstep(-0.95, -0.3, d.y / max(l, 1e-3) + d.x / max(l, 1e-3) * 0.2);
          float strisce = smoothstep(0.42, 0.85, fbmT(vec2(ang * 9.0, uTempo * S(8.0)))) * (0.6 + 0.4 * fbmT2(vec2(ang * 23.0 + uVento * 0.5, uTempo * S(16.0))));
          float a = strisce * giu * exp(-l / 12.0) * smoothstep(1.5, 5.0, l) * smoothstep(-0.5, 2.5, vMondo.y) * 0.12 * uPronto;
          if (a < 0.002) discard;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const m = new THREE.Mesh(geo, mat);
    m.name = 'raggi-di-sole'; m.renderOrder = 2; m.frustumCulled = false;
    gruppo.add(m);
  }
  // ---- Velo di foschia bassa sull'acqua in fondo ----
  gruppo.add(creaVeli(R, [
    { x: 0, y: W_ - 0.3, z: -30, w: 70, h: 3.2, colore: '#f6e0d4', alfa: 0.3, vel: 2, scala: 0.05, seme: 1, basso: 0.25, cima: 0.55 },
    { x: -20, y: W_ - 0.2, z: -36, w: 60, h: 4.0, colore: '#f0dccf', alfa: 0.25, vel: 3, scala: 0.04, seme: 2, basso: 0.25, cima: 0.5 },
  ], tempo, 'foschia-sull-acqua', 1));

  // ---- Petali nell'aria (vanno col vento e girano nel vortice delle folate) e pulviscolo nella luce ----
  const petali = creaParticelle(R, {
    n: 680, seme: 91, tempo, nome: 'petali', forma: 2, min: [-28, -0.4, -30], taglia: [56, 13, 33],
    dim: [0.09, 0.15], vel: [4, -14, 1], oscilla: [0.9, 0.4, 0.7], vortice: [-3, -3.5, 5.5, 2.4],
    colore: '#ffc2d6', colore2: '#fff0f4', opacita: 0.95, ordine: 4, rari: true,
  });
  gruppo.add(petali);
  // i petali che la folata solleva dal cortile: stanno a terra (invisibili) e salgono girando nel vortice
  const turbine = creaParticelle(R, {
    n: 380, seme: 94, tempo, nome: 'petali-nel-vortice', forma: 2, min: [-9.5, -0.3, -10.0], taglia: [13, 1.6, 13],
    dim: [0.1, 0.17], vel: [1, 0, 1], oscilla: [0.6, 0.3, 0.6], vortice: [-3, -3.5, 3.4, 4.2],
    colore: '#ffb8d0', colore2: '#fff2f6', opacita: 0, ordine: 4, rari: true,
  });
  gruppo.add(turbine);
  const polvere = creaParticelle(R, {
    n: 130, seme: 92, tempo, nome: 'pulviscolo', forma: 0, additivo: true, min: [-26, 0, -18], taglia: [30, 9, 22],
    dim: [0.03, 0.08], vel: [1, 1, 0], oscilla: [0.5, 0.4, 0.5], colore: '#ffe2a8', colore2: '#ffffff', opacita: 0.5, ordine: 4,
  });
  gruppo.add(polvere);
  // ---- Farfalle (sotto il ciliegio e tra le azalee) e libellule sullo stagno ----
  const insetti = creaInsetti(R, 9, tempo);
  gruppo.add(insetti);
  const VOLI = [
    { c: [-9, 1.6, -5], r: [2.6, 0.7, 1.6], w: [0.31, 0.53, 0.43], tipo: 0, ap: 0.11, tinta: 0 },
    { c: [-12, 2.4, -8], r: [2.0, 0.9, 2.2], w: [-0.27, 0.61, 0.37], tipo: 0, ap: 0.1, tinta: 2 },
    { c: [13.5, 1.9, -5.5], r: [1.8, 0.8, 1.5], w: [0.35, 0.47, -0.29], tipo: 0, ap: 0.1, tinta: 1 },
    { c: [-6, 2.8, -14], r: [3.0, 1.0, 2.0], w: [0.22, 0.41, 0.33], tipo: 0, ap: 0.12, tinta: 0 },
    { c: [10.5, 2.6, -10], r: [1.5, 0.6, 2.6], w: [-0.33, 0.57, 0.39], tipo: 0, ap: 0.09, tinta: 2 },
    { c: [17, 1.6, -9], r: [2.4, 0.6, 1.8], w: [0.29, 0.5, 0.31], tipo: 0, ap: 0.1, tinta: 1 },
    { c: [-3, 0.7, -10], r: [3.5, 0.3, 2.5], tipo: 1, ap: 0.13, tinta: 0, seme: 11 },
    { c: [2, 0.8, -16], r: [4.0, 0.3, 3.0], tipo: 1, ap: 0.12, tinta: 0, seme: 23 },
    { c: [-9, 0.65, -18], r: [3.0, 0.3, 2.5], tipo: 1, ap: 0.12, tinta: 0, seme: 37 },
  ];
  {
    const aT = insetti.userData.aT;
    VOLI.forEach((v, i) => aT.setXYZW(i, v.tipo, v.ap * (v.tipo ? 2.2 : 3.2), rnd() * 6.28, v.tinta));
    aT.needsUpdate = true;
  }
  const h1 = (n) => { const x = Math.sin(n * 127.1 + 0.3) * 43758.5453; return x - Math.floor(x); };
  agg.push((dt, t) => {
    const aP = insetti.userData.aP;
    VOLI.forEach((v, i) => {
      let x, y, z, vx, vz;
      if (v.tipo === 0) {
        const [w1, w2, w3] = v.w;
        x = v.c[0] + v.r[0] * Math.sin(w1 * t * 2 + i) + 0.25 * Math.sin(t * 3.1 + i * 2);
        y = v.c[1] + v.r[1] * Math.sin(w2 * t * 2 + i * 1.7) + 0.12 * Math.sin(t * 7.3 + i);
        z = v.c[2] + v.r[2] * Math.sin(w3 * t * 2 + i * 0.7);
        vx = v.r[0] * w1 * 2 * Math.cos(w1 * t * 2 + i) + 0.78 * Math.cos(t * 3.1 + i * 2);
        vz = v.r[2] * w3 * 2 * Math.cos(w3 * t * 2 + i * 0.7);
      } else {
        // libellula: sta ferma a mezz'aria e ogni 2,5 s scatta in un altro punto
        const seg = Math.floor(t / 2.5), f = t / 2.5 - seg;
        const P = (k) => [v.c[0] + (h1(k * 3.1 + v.seme) - 0.5) * 2 * v.r[0], v.c[1] + (h1(k * 7.7 + v.seme) - 0.5) * 2 * v.r[1], v.c[2] + (h1(k * 5.3 + v.seme) - 0.5) * 2 * v.r[2]];
        const a = P(seg), b = P(seg + 1);
        const s = clamp((f - 0.82) / 0.12, 0, 1), k = s * s * (3 - 2 * s);
        x = a[0] + (b[0] - a[0]) * k + 0.03 * Math.sin(t * 9 + i);
        y = a[1] + (b[1] - a[1]) * k + 0.04 * Math.sin(t * 6 + i * 2);
        z = a[2] + (b[2] - a[2]) * k;
        vx = b[0] - a[0]; vz = b[2] - a[2];
      }
      aP.setXYZW(i, x, y, z, Math.atan2(-vx, -vz));
    });
    aP.needsUpdate = true;
  });

  // ---- Vento: brezza e folate. Le folate piegano chiome e grappoli, fanno girare i petali nel vortice (un giro o
  //      due, poi si fermano dove erano partiti), li spingono di lato e fanno scivolare quelli caduti ----
  let giro = 0, velGiro = 0;
  const box = petali.userData.u.uTaglia.value;
  agg.push((dt, t) => {
    const f = folata(t);
    const brezza = 0.14 + 0.06 * Math.sin(t * 0.43) + 0.04 * Math.sin(t * 1.1 + 2);
    vento.value = brezza + f;
    folataU.value = f;
    const up = petali.userData.u;
    up.uForzaV.value = f;
    if (f > 0.04) velGiro += (f * 2.8 - velGiro) * (1 - Math.exp(-dt * 3));
    else {
      const resto = PI * 2 - giro;
      velGiro = Math.max(Math.min(velGiro, resto * 1.6), 0.25);
    }
    if (giro > 0 || f > 0.04) {
      giro += velGiro * dt;
      if (f <= 0.04 && giro >= PI * 2) { giro = 0; velGiro = 0; }
      else giro %= PI * 2;
    }
    up.uGiro.value = giro;
    const ut = turbine.userData.u;
    ut.uGiro.value = giro;
    ut.uForzaV.value = f;
    ut.uOpacita.value = clamp(f * 1.8 - 0.15, 0, 1);
    const spinta = (0.15 + 2.2 * f) * dt;
    up.uSposta.value.x = (up.uSposta.value.x + spinta) % (box.x * 4);
    polvere.userData.u.uSposta.value.x = (polvere.userData.u.uSposta.value.x + spinta * 0.4) % (polvere.userData.u.uTaglia.value.x * 4);
    const sc = f * f * dt;
    scivola.a.set((scivola.a.x + sc * 0.9) % (64 * 0.24), (scivola.a.y + sc * 0.25) % (64 * 0.24));
    scivola.b.set((scivola.b.x + sc * 0.55) % (64 * 0.2), (scivola.b.y + sc * 0.12) % (64 * 0.2));
    scivola.c.set((scivola.c.x + (0.05 + 0.6 * f) * dt) % (64 * 0.45), (scivola.c.y + 0.02 * dt) % (64 * 0.45));
  });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 7711, detriti: ['#ffc8d8', '#f49ac0', '#b8aca0', '#7d9a5a', '#a88ad8', '#fff2f6'], polvere: ['#ffe8ee', '#e8dccc'] },
  };
}

// =============================================================================================
// Registrazione
// =============================================================================================
registraArena({
  id: 'cielo',
  nome: 'Il Cielo Spezzato',
  descrizione: 'Un’isola di marmo sospesa sopra un mare di nuvole al tramonto: il cielo si è squarciato e dalle fessure si vede una notte stellata che pulsa di luce.',
  coloreTema: '#ffd36b',
}, costruisciCielo);

registraArena({
  id: 'giardino',
  nome: 'Giardino dei Petali',
  descrizione: 'Un giardino di primavera nel tardo pomeriggio: lastre di pietra col muschio, uno stagno calmo con le carpe koi e le ninfee, ciliegi in fiore e un pergolato di glicine; a ogni folata i petali girano nell’aria.',
  coloreTema: '#ff9ec7',
}, costruisciGiardino);
