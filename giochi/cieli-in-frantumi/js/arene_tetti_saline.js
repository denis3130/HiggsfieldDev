// Arene rifatte di «Cieli in frantumi»: Tetti di Porto Vela (tetti) e Saline di Cristallo (saline).
// Stesso posto, stessa ora e stessa idea delle arene di prima (js/arene.js), rifatte al livello delle sei arene nuove:
// fondali dipinti col codice (assets/arene_tetti_saline/pittura.py), forme modellate unite in poche geometrie, luce del
// tramonto (o del mezzogiorno) dipinta negli shader, tante cose che si muovono con calma.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// camera di base (miniature): (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40. Il fondale sta da z ≈ -6 in giù.
// Cielo dipinto: u = yaw su 360°, v = elevazione tra -12° e 78°; nuvole: fascia che si ripete ogni 120° (-2°…46°);
// livelli su archi di cilindro col centro in (x 0, z 14) (come KIT_DIPINTI di arene_voidrise2.js).
// Tutte le animazioni usano il tempo riavvolto su PERIODO secondi con frequenze intere: niente salti, anche dopo ore.
import { THREE, toon, materialeContorno, casuale, COLORI } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { matrice, pezzo, unisci, piatta, texturaCanvas, guscioScatola, creaCielo, creaNuvole, GLSL_RUMORE, clamp } = KIT;
const { caricatore, texturaRumore, GLSL_FBM_T, GLSL_DITHER, uDaTheta, creaArco, ZC, TH_MAX } = KIT_DIPINTI;
const CARTELLA = new URL('../assets/arene_tetti_saline/', import.meta.url).href;   // relativa a questo file
const PI = Math.PI;
const GR = PI / 180;
const PERIODO = 1200;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (t, p) => ((t % p) + p) % p;                               // tempo che si riavvolge sul periodo
const hash = (n) => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };
// direzione (gradi) → vettore: yaw 0 = verso -z, + a destra; el + in su
function dirDa(yaw, el) {
  return new THREE.Vector3(Math.sin(yaw * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(yaw * GR) * Math.cos(el * GR));
}
const v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
const f1 = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

// I colori scritti negli shader sono sRGB (come nei dipinti): lin() li porta nello spazio lineare del renderer.
const GLSL_COMUNE = /* glsl */`
  #define TAU 6.2831853
  #define W(k) (6.2831853 * (k) / ${f1(PERIODO)})
  #define S(k) ((k) / ${f1(PERIODO)})
  vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
  float h12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float h11(float n) { return fract(sin(n * 127.1 + 0.3) * 43758.5453); }`;

// =============================================================================================
// TETTI DI PORTO VELA
// Una terrazza di cotto su un tetto, sopra una cittadina di mare al tramonto. Davanti la balaustra a colonnine (tra
// le colonnine brilla il mare); ai lati le case vicine, modellate (persiane, balconi coi gerani, gronde, comignoli,
// panni stesi, buganvillea che scende); poi il paese a gradoni sulle due colline che scende fino al porticciolo col
// molo e le barche; a sinistra il campanile con la cupola di maiolica, sul capo il faro; il sole basso sul mare al
// centro, nuvole rosa e oro accese da sotto. Luce radente d'oro sui muri che guardano il sole, ombre viola.
// Animazioni: mare e luccichio, nuvole, panni nel vento, gabbiani e rondoni, barche che dondolano e una che passa
// con la scia, finestre che si accendono, faro e fanale del molo, fumo dei comignoli, buganvillea che ondeggia e
// petali che volano, pulviscolo nella luce.
// =============================================================================================
const TE = {
  mare: -8,                                   // quota del mare (la terrazza è a 0)
  sole: [6, 3],                               // yaw, elevazione del disco del sole (gradi): come TE_SOLE in pittura.py
  luce: [38, 17],                             // la luce sulle forme: dal sole, un poco più a destra e più alta (pittorica)
  pz: -5.84,                                  // asse della balaustra
  bordo: -5.62,                               // dove finisce il pavimento della terrazza
  baia: 0.25,                                 // la baia si apre verso l'orizzonte: mezza larghezza = baia·(14 - z)
  costa: { r: 330, y0: -14, y1: 66 },         // l'arco della costa lontana (TE_COSTA in pittura.py)
  porto: [-160, -148, -104, -92],             // z dove comincia e finisce la banchina del porticciolo (a destra)
  campanile: [-32, -68],
  faro: [-54, -158],
};
const DIR_SOLE = dirDa(TE.sole[0], TE.sole[1]);
const DIR_LUCE = dirDa(TE.luce[0], TE.luce[1]);
const baia = (z) => TE.baia * (14 - z);
const smin = (a, b, k) => -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k));

// Quota delle colline ai due lati della baia (dentro la baia è sotto il mare). Uguale a quotaCollina() in GLSL.
function quotaCollina(x, z) {
  const d = Math.abs(x) - baia(z);
  let y = TE.mare - 2.5 + d * 0.78;
  y = smin(Math.max(y, -60), 30 + 7 * Math.sin(x * 0.045 + z * 0.02), 4);
  y += Math.sin(x * 0.21 + z * 0.13) * 0.7 + Math.sin(x * 0.07 - z * 0.11) * 1.4;
  if (x > 0) {                                                 // il porticciolo: una riva piana prima della salita
    const [a0, a1, b1, b0] = TE.porto;
    const k = ss(a0, a1, z) * ss(b0, b1, z);
    if (k > 0) {
      const yq = d < 0.6 ? TE.mare - 3 : Math.min(TE.mare + 1.3 + Math.max(0, d - 8) * 0.78, y + 3);
      y += (yq - y) * k;
    }
  }
  if (z < -150) y -= (-150 - z) * 0.5;                         // in fondo i promontori scendono in mare
  return y;
}
const GLSL_COLLINA = /* glsl */`
  float sminG(float a, float b, float k) { return -k * log(exp(-a / k) + exp(-b / k)); }
  float quotaCollina(vec2 p) {
    float d = abs(p.x) - ${TE.baia.toFixed(3)} * (14.0 - p.y);
    float y = ${(TE.mare - 2.5).toFixed(2)} + d * 0.78;
    y = sminG(max(y, -60.0), 30.0 + 7.0 * sin(p.x * 0.045 + p.y * 0.02), 4.0);
    y += sin(p.x * 0.21 + p.y * 0.13) * 0.7 + sin(p.x * 0.07 - p.y * 0.11) * 1.4;
    if (p.x > 0.0) {
      float k = smoothstep(${f1(TE.porto[0])}, ${f1(TE.porto[1])}, p.y) * smoothstep(${f1(TE.porto[3])}, ${f1(TE.porto[2])}, p.y);
      if (k > 0.0) {
        float yq = d < 0.6 ? ${f1(TE.mare - 3)} : min(${(TE.mare + 1.3).toFixed(2)} + max(0.0, d - 8.0) * 0.78, y + 3.0);
        y += (yq - y) * k;
      }
    }
    if (p.y < -150.0) y -= (-150.0 - p.y) * 0.5;
    return y;
  }`;

// ---------------------------------------------------------------------------------------------
// Forme modellate unite in una sola geometria: posizione, normale, uv (in metri: lungo il muro e quota, o lungo la
// gronda e lungo la falda), colore (albedo sRGB), aDati (parte, seme, due numeri per la parte).
// Parti: 0 intonaco, 1 coppi, 2 gronda e travetti, 3 vetro, 4 persiana, 5 pietra chiara, 6 ferro, 7 legno, 8 coccio,
// 9 maiolica, 10 bronzo, 11 roccia, 12 cipresso, 13 luce, 14 tela (tende), 15 lastrico, 16 intonaco con finestre
// dipinte (case lontane), 17 quadrante (orologio, rosone), 18 tronco.
// ---------------------------------------------------------------------------------------------
class Costruttore {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.dati = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  vertice(x, y, z, nx, ny, nz, u, v, c, d) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v);
    this.col.push(c.r, c.g, c.b); this.dati.push(d[0], d[1], d[2], d[3]);
  }
  // quadrilatero piatto a, b, c, d (antiorario visto da fuori), uv in metri date ai quattro angoli
  quad(a, b, c, d, uv, colore, dati) {
    const col = colore.isColor ? colore : _c.set(colore).clone();
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _n.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    _v.cross(_n).normalize();
    const i = this.n;
    for (const [k, p] of [a, b, c, d].entries()) this.vertice(p[0], p[1], p[2], _v.x, _v.y, _v.z, uv[k * 2], uv[k * 2 + 1], col, dati);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, uv, colore, dati) {
    const col = colore.isColor ? colore : _c.set(colore).clone();
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _n.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _v.cross(_n).normalize();
    const i = this.n;
    for (const [k, p] of [a, b, c].entries()) this.vertice(p[0], p[1], p[2], _v.x, _v.y, _v.z, uv[k * 2], uv[k * 2 + 1], col, dati);
    this.idx.push(i, i + 1, i + 2);
  }
  // una BufferGeometry qualsiasi (con la matrice m): normali sue, uv sue (o zero)
  geo(g, m, colore, dati) {
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const col = colore.isColor ? colore : _c.set(colore).clone();
    const p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv;
    const b = this.n;
    for (let i = 0; i < p.count; i++) {
      this.vertice(p.getX(i), p.getY(i), p.getZ(i), nn.getX(i), nn.getY(i), nn.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col, dati);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(b + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(b + i);
    g.dispose();
  }
  geometria(R) {
    const geo = R(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('aDati', new THREE.Float32BufferAttribute(this.dati, 4));
    geo.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

// Sistema locale di una casa: origine (x, y, z), rotazione yaw attorno a y. loc(lx, ly, lz) → [x, y, z] del mondo.
function sistema(x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
}
// Scatola nel sistema S: lx0..lx1, ly0..ly1, lz0..lz1; facce da fare: 'f' davanti (+z), 'b' dietro, 'l' sinistra (-x),
// 'r' destra (+x), 't' sopra, 'u' sotto. uv: (lungo la faccia in metri da sinistra guardandola, quota del mondo).
function scatola(C, S, x0, x1, y0, y1, z0, z1, parte, colore, dati, facce = 'fblrt', uvQuota = true) {
  const col = colore.isColor ? colore : _c.set(colore).clone();
  const P = (x, y, z) => S(x, y, z);
  const v = (y) => (uvQuota ? P(0, y, 0)[1] : y - y0);
  const d = (lung) => [parte, dati?.[0] ?? 0, dati?.[1] ?? 0, dati?.[2] ?? lung];
  const W = x1 - x0, D = z1 - z0;
  if (facce.includes('f')) C.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), [0, v(y0), W, v(y0), W, v(y1), 0, v(y1)], col, d(W));
  if (facce.includes('b')) C.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), [0, v(y0), W, v(y0), W, v(y1), 0, v(y1)], col, d(W));
  if (facce.includes('r')) C.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), [0, v(y0), D, v(y0), D, v(y1), 0, v(y1)], col, d(D));
  if (facce.includes('l')) C.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), [0, v(y0), D, v(y0), D, v(y1), 0, v(y1)], col, d(D));
  if (facce.includes('t')) C.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), [x0, z1, x1, z1, x1, z0, x0, z0], col, d(W));
  if (facce.includes('u')) C.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), [x0, z0, x1, z0, x1, z1, x0, z1], col, d(W));
}

// ---------------------------------------------------------------------------------------------
// La luce del tramonto dipinta negli shader (tutto in lineare; i colori scritti sono sRGB e passano da lin()):
// il sole d'oro radente da destra (una luce «di pittura» un poco più alta e laterale del disco vero, così i muri
// che guardano la baia da sinistra si accendono), il cielo lilla dalla parte della camera e rosa-arancio dalla parte
// del mare, il rimbalzo caldo da sotto, il controluce d'oro sui fianchi verso il sole. La foschia prende il colore
// del cielo dipinto appena sopra l'orizzonte, nella direzione in cui si guarda (verso il sole è d'oro).
// ---------------------------------------------------------------------------------------------
const GLSL_LUCE = /* glsl */`
  const vec3 L_CHIAVE = ${v3(DIR_LUCE)};
  const vec3 L_SOLE = ${v3(DIR_SOLE)};
  vec3 luceTramonto(vec3 A, vec3 n, vec3 v, float ao, float sole) {
    float nl = dot(n, L_CHIAVE);
    vec3 c = A * lin(vec3(1.0, 0.72, 0.46)) * 1.55 * smoothstep(-0.12, 0.62, nl) * sole;
    vec3 cielo = mix(lin(vec3(0.7, 0.58, 0.86)), lin(vec3(1.0, 0.7, 0.62)), smoothstep(-0.7, 0.9, -n.z));
    c += A * cielo * (0.56 + 0.2 * n.y) * ao;
    c += A * lin(vec3(0.95, 0.6, 0.5)) * max(-n.y, 0.0) * 0.32 * ao;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(-0.25, 0.45, dot(n, L_SOLE)) * (1.0 - smoothstep(0.5, 0.92, n.y));
    c += lin(vec3(1.0, 0.76, 0.48)) * rim * 0.55 * ao;
    return c;
  }`;
const GLSL_FOSCHIA = /* glsl */`
  uniform sampler2D tCielo;
  uniform float uPronto;
  vec3 coloreOrizzonte(vec3 dv, float el) { return texture2D(tCielo, vec2(atan(dv.x, -dv.z) / TAU + 0.5, (el + 12.0) / 90.0)).rgb; }
  vec3 foschia(vec3 c, vec3 w, float da, float scala, float forza) {
    vec3 dv = w - cameraPosition;
    float f = (1.0 - exp(-max(length(dv) - da, 0.0) / scala)) * forza;
    return mix(c, coloreOrizzonte(dv, 1.2), f * uPronto);
  }`;

// ---- Il cielo: tinta dipinta, il disco del sole basso sul mare con l'alone, la fascia delle nuvole che scorre piano
// (si ripete ogni 120°: k giri della texture nel periodo, niente salti) ----
function tettiCielo(R, L, st) {
  const uni = {
    tCielo: { value: L.tex('tetti_cielo.webp', { ripetiX: true, anisotropia: 1 }) },
    tNuvole: { value: L.tex('tetti_nuvole.webp', { ripetiX: true, anisotropia: 1 }) },
    uPronto: L.pronto, uTempo: st.tempo,
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tNuvole;
      uniform float uPronto, uTempo;
      varying vec3 vDir;
      ${GLSL_COMUNE}
      ${GLSL_DITHER}
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z), yd = degrees(yaw);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 c = texture2D(tCielo, vec2(yaw / TAU + 0.5, (el + 12.0) / 90.0)).rgb;
        // il sole: alone largo, corona, disco appena schiacciato dall'aria
        vec2 ds = vec2((yd - ${f1(TE.sole[0])}) * cos(radians(el)), (el - ${f1(TE.sole[1])}) * 1.1);
        float rs = length(ds);
        c += lin(vec3(1.0, 0.8, 0.52)) * (exp(-rs * rs / 16.0) * 0.55 + exp(-rs / 8.0) * 0.22);
        c = mix(c, lin(vec3(1.0, 0.97, 0.86)) * 1.8, 1.0 - smoothstep(1.9, 2.15, rs));
        // nuvole (vicino al sole il bordo si accende d'oro)
        float vn = (el + 2.0) / 48.0;
        if (vn > 0.0 && vn < 1.0) {
          vec4 n = texture2D(tNuvole, vec2(yd / 120.0 + uTempo * S(2.0), vn));
          n.rgb += lin(vec3(1.0, 0.78, 0.45)) * exp(-rs / 9.0) * 0.9 * n.a * (1.0 - n.a);
          c = mix(c, n.rgb, n.a);
        }
        c = mix(lin(mix(vec3(1.0, 0.75, 0.55), vec3(0.55, 0.42, 0.62), smoothstep(-5.0, 50.0, el))), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(R(new THREE.SphereGeometry(400, 48, 24)), mat);
  m.name = 'cielo'; m.renderOrder = -700; m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => { m.position.copy(cam.position); if (m.parent) m.parent.worldToLocal(m.position); m.updateMatrixWorld(); };
  return { mesh: m, tCielo: uni.tCielo.value, tNuvole: uni.tNuvole.value };
}

// ---- Il mare della baia: griglia polare attorno a (0, ZC), fitta vicino e rada lontano, fino all'orizzonte vero.
// Increspature (rumore che scorre, periodico) e due onde lunghe; riflesso del cielo dipinto con le nuvole (Fresnel);
// riflesso delle colline col paese (la collina vista come un piano inclinato: dove il raggio riflesso la tocca,
// l'acqua prende i colori pastello delle case, tremolanti); la strada di luce del sole che luccica; acqua bassa più
// chiara e la spuma che lambisce le rive; la scia del peschereccio. Lontano sfuma nel colore dell'orizzonte ----
const GLSL_RIFLESSO_PAESE = /* glsl */`
  // il raggio riflesso P + t·rd contro la collina semplificata (quota lineare dal bordo della baia) del lato s
  float tocca(vec3 P, vec3 rd, float s) {
    float num = P.y - ${(TE.mare - 2.5).toFixed(2)} - 0.78 * (s * P.x - ${TE.baia.toFixed(3)} * (14.0 - P.z));
    float den = 0.78 * (s * rd.x + ${TE.baia.toFixed(3)} * rd.z) - rd.y;
    return den > 1e-4 && num > 0.0 ? num / den : 1e9;
  }`;
function tettiMare(R, L, st, cielo) {
  const nT = 120, nR = 66, r0 = 19, r1 = 1600, thMax = 80;
  const pos = [], idx = [], dentro = [];
  for (let j = 0; j <= nR; j++) {
    const r = r0 * (r1 / r0) ** (j / nR);
    for (let i = 0; i <= nT; i++) {
      const th = (-thMax + (2 * thMax * i) / nT) * GR;
      const x = Math.sin(th) * r, z = ZC - Math.cos(th) * r;
      pos.push(x, TE.mare, z);
      dentro.push(quotaCollina(x, z) < TE.mare + 1.6 ? 1 : 0);      // il mare si vede (non è sotto la terra)
    }
  }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nT; i++) {
    const a = j * (nT + 1) + i, b = a + 1, c = a + nT + 1, d = c + 1;
    if (dentro[a] + dentro[b] + dentro[c] + dentro[d] === 0) continue;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tCielo: { value: cielo.tCielo }, tNuvole: { value: cielo.tNuvole }, tRumore: { value: texturaRumore() },
      uPronto: L.pronto, uTempo: st.tempo, uBarca: st.barca,
    },
    vertexShader: /* glsl */`
      uniform float uTempo;
      uniform sampler2D tCielo;
      varying vec3 vW, vOrizz; varying float vF;
      ${GLSL_COMUNE}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float r = length(w.xz - cameraPosition.xz);
        float sw = 1.0 - smoothstep(70.0, 180.0, r);
        w.y += sw * (0.09 * sin(dot(w.xz, vec2(0.12, 0.21)) - uTempo * W(150.0)) + 0.05 * sin(dot(w.xz, vec2(-0.2, 0.33)) - uTempo * W(230.0)));
        vW = w.xyz;
        vec3 dv = w.xyz - cameraPosition;
        float dist = length(dv);
        vF = clamp((1.0 - exp(-max(dist - 45.0, 0.0) / 240.0)) * 0.92, 0.0, 1.0);
        vOrizz = texture2D(tCielo, vec2(atan(dv.x, -dv.z) / TAU + 0.5, 12.3 / 90.0)).rgb;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tNuvole;
      uniform float uPronto, uTempo;
      uniform vec4 uBarca;
      varying vec3 vW, vOrizz; varying float vF;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_COLLINA}
      ${GLSL_RIFLESSO_PAESE}
      vec3 cieloIn(vec3 r) {
        float ry = atan(r.x, -r.z), re = degrees(asin(clamp(r.y, 0.0, 1.0)));
        vec3 c = texture2D(tCielo, vec2(ry / TAU + 0.5, (re + 12.0) / 90.0)).rgb;
        float vn = (re + 2.0) / 48.0;
        if (vn < 1.0) { vec4 n = texture2D(tNuvole, vec2(degrees(ry) / 120.0 + uTempo * S(2.0), vn), 1.0); c = mix(c, n.rgb, n.a); }
        return c;
      }
      void main() {
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(vW - cameraPosition);
        float fp = length(fwidth(vW.xz)) + 1e-3;
        // normale: due onde lunghe e le increspature (allungate lungo x: la strada del sole si rompe in strisce)
        vec2 g = vec2(0.12, 0.21) * 0.09 * cos(dot(vW.xz, vec2(0.12, 0.21)) - uTempo * W(150.0))
               + vec2(-0.2, 0.33) * 0.05 * cos(dot(vW.xz, vec2(-0.2, 0.33)) - uTempo * W(230.0));
        float lr = 1.0 - smoothstep(0.35, 2.5, fp);
        vec2 sc = vec2(uTempo * S(24.0), uTempo * S(40.0)) * 8.0;
        vec3 t1 = texture2D(tRumore, (vW.xz * vec2(0.09, 0.3) + sc) * 0.125).rgb;
        vec3 t2 = texture2D(tRumore, (vW.xz * vec2(0.3, 0.95) - sc * 1.5) * 0.125).rgb;
        g += ((t1.rg - 0.5) * 0.6 + (t2.gb - 0.5) * 0.5 * lr) * (0.55 + 0.45 * lr);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        float ndv = max(dot(N, v), 0.0);
        float q1 = 1.0 - ndv, q2 = q1 * q1;
        float F = 0.025 + 0.975 * q2 * q2 * q1;
        vec3 r = reflect(-v, N);
        r.y = abs(r.y) + 0.002;
        vec3 rif = cieloIn(r);
        // il paese riflesso: dove il raggio riflesso tocca la collina, i colori delle case (più scuri, tremolanti)
        float tl = min(tocca(vW, r, -1.0), tocca(vW, r, 1.0));
        if (tl < 600.0) {
          vec3 H = vW + r * tl;
          float yh = H.y, lato = sign(H.x);
          float cima = 26.0 + 7.0 * sin(H.x * 0.045 + H.z * 0.02) - max(0.0, -150.0 - H.z) * 0.5;
          if (yh < cima) {
            vec2 cel = floor(vec2(H.z / 5.5, yh / 3.2));
            float h1 = h12(cel + lato * 7.0), h2 = h12(cel.yx + 3.1);
            vec3 casa = mix(mix(vec3(0.96, 0.66, 0.58), vec3(0.97, 0.82, 0.48), step(0.5, h1)), mix(vec3(0.76, 0.68, 0.9), vec3(0.98, 0.74, 0.6), step(0.5, h2)), step(0.35, fract(h1 * 7.3)));
            float paese = smoothstep(cima - 2.0, cima - 9.0, yh) * step(0.18, fract(h2 * 5.1));
            vec3 coll = mix(vec3(0.42, 0.42, 0.36), vec3(0.62, 0.52, 0.44), smoothstep(-6.0, 4.0, yh));
            vec3 col = mix(coll, casa, paese * 0.85);
            col *= lato < 0.0 ? 0.92 : 0.62;                  // la collina di sinistra è al sole, quella di destra in ombra
            col *= 0.78 + 0.22 * fbmT(vec2(H.z * 0.4, yh * 0.9));
            // finestre accese e luci del porto: puntini caldi stirati in giù dalle increspature
            float acc = step(0.93, h12(floor(vec2(H.z / 1.6, yh / 1.1)) + 5.0)) * paese;
            vec3 riflPaese = lin(col) * mix(lin(vec3(0.82, 0.64, 0.72)), vec3(1.0), 0.35) + lin(vec3(1.0, 0.72, 0.42)) * acc * 0.6;
            float bordo = smoothstep(cima, cima - 1.5, yh);
            rif = mix(rif, riflPaese, bordo * (1.0 - smoothstep(180.0, 420.0, tl)));
          }
        }
        rif *= 0.9;
        // l'acqua: verde-azzurra profonda, più chiara e turchese dove è bassa (vicino alle rive)
        vec3 acqua = lin(vec3(0.13, 0.27, 0.36));
        float qq = -9.0;                                   // profondità (quota del fondo meno il pelo dell'acqua)
        float dRiva = ${TE.baia.toFixed(3)} * (14.0 - vW.z) - abs(vW.x);
        if (dRiva < 9.0) qq = quotaCollina(vW.xz) - ${f1(TE.mare)};
        float bassa = smoothstep(-4.5, -0.3, qq);
        acqua = mix(acqua, lin(vec3(0.3, 0.55, 0.52)), bassa * 0.7);
        vec3 c = mix(acqua, rif, F);
        // la strada del sole: tante faccette che luccicano, e il riflesso largo
        vec3 Hs = normalize(L_SOLE + v);
        float ndh = max(dot(N, Hs), 0.0);
        float mg = mix(1600.0, 110.0, smoothstep(25.0, 420.0, dist));
        float gl = pow(ndh, mg) * (mg + 8.0) / 60.0 + pow(ndh, 60.0) * 0.18;
        c += lin(vec3(1.0, 0.86, 0.6)) * gl * (0.6 + 0.4 * F);
        // spuma che lambisce le rive: una riga che va e viene, rotta
        float onda = sin(uTempo * W(160.0) + vW.x * 0.3 + vW.z * 0.17) * 0.25;
        float sp = smoothstep(-1.1 + onda, -0.15, qq) * smoothstep(0.42, 0.62, t2.r + t1.b * 0.4);
        c = mix(c, lin(vec3(1.0, 0.9, 0.82)), sp * 0.8);
        // la scia del peschereccio (posizione x z, direzione, velocità in uBarca)
        vec2 rel = vW.xz - uBarca.xy;
        vec2 dirB = vec2(sin(uBarca.z), -cos(uBarca.z));
        float dietro = -dot(rel, dirB), lat = dot(rel, vec2(-dirB.y, dirB.x));
        if (dietro > -1.5 && dietro < 70.0) {
          float k = dietro * 0.36 + 0.6;
          float v1 = exp(-pow((abs(lat) - k) / (0.35 + dietro * 0.03), 2.0));
          float scia = (v1 * (0.6 + 0.4 * sin(dietro * 2.2 - uTempo * W(900.0))) + exp(-lat * lat / (0.5 + dietro * 0.06)) * 0.7) * exp(-dietro / 30.0);
          scia *= smoothstep(-1.5, 0.5, dietro) * smoothstep(0.35, 0.6, t2.g + 0.2);
          c = mix(c, lin(vec3(1.0, 0.9, 0.84)), clamp(scia, 0.0, 1.0) * 0.75 * uBarca.w);
        }
        c = mix(c, vOrizz, vF);
        c = mix(lin(vec3(0.85, 0.6, 0.55)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'mare'; m.renderOrder = -900; m.frustumCulled = false;
  return m;
}

// ---- Le colline ai due lati della baia: una griglia (solo dove sta sopra il mare), dipinta nello shader: macchia di
// verdi d'olivo e cespugli scuri, erba secca dorata a chiazze, le fasce coltivate coi muretti a secco lungo le curve
// di livello, roccia rosata sulle rive e dove è ripido, la riga bagnata sul pelo dell'acqua ----
function tettiColline(R, L, st, cielo) {
  const x0 = -174, x1 = 174, z0 = -264, z1 = -4, nx = 139, nz = 88;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), nor = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  const q = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, k = j * (nx + 1) + i;
    const y = quotaCollina(x, z);
    q[k] = y;
    pos.set([x, y, z], k * 3);
    const e = 0.6;
    _n.set(quotaCollina(x - e, z) - quotaCollina(x + e, z), 2 * e, quotaCollina(x, z - e) - quotaCollina(x, z + e)).normalize();
    nor.set([_n.x, _n.y, _n.z], k * 3);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (Math.max(q[a], q[b], q[c], q[d]) < TE.mare - 1.5) continue;             // tutto sott'acqua
    const xa = x0 + ((x1 - x0) * i) / nx, za = z0 + ((z1 - z0) * j) / nz;
    if (za > -7 && Math.abs(xa) < 30) continue;                                     // sotto la terrazza
    idx.push(a, c, b, b, c, d);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, tRumore: { value: texturaRumore() }, uPronto: L.pronto },
    vertexShader: /* glsl */`
      varying vec3 vW, vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW, vN;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FBM_T}
      ${GLSL_FOSCHIA}
      ${GLSL_DITHER}
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float h = vW.y - ${f1(TE.mare)};
        float pend = 1.0 - n.y;
        vec2 p = vW.xz;
        float m1 = fbmT(p * 0.09), m2 = fbmT2(p * 0.33 + 3.0), m3 = rumT(p * 0.9 + 1.7);
        float fp = length(fwidth(p)) + 1e-3;
        float vic = 1.0 - smoothstep(0.4, 1.6, fp);
        // macchia: verde d'olivo, cespugli scuri a ciuffi (accesi in cima), erba secca dorata a chiazze
        vec3 alb = mix(vec3(0.47, 0.5, 0.3), vec3(0.33, 0.39, 0.24), smoothstep(0.42, 0.62, m2));
        float cesp = smoothstep(0.5, 0.66, m3) * (0.6 + 0.4 * vic);
        alb = mix(alb, vec3(0.24, 0.3, 0.2), cesp * 0.75);
        alb = mix(alb, vec3(0.78, 0.64, 0.38), smoothstep(0.54, 0.72, m1) * (1.0 - cesp) * 0.85);
        // fasce coltivate: muretti a secco lungo le curve di livello (sulle pendenze dolci, a chiazze)
        float fas = (h + (m1 - 0.5) * 2.5) / 3.6;
        float fw = fwidth(fas) + 1e-3;
        float muro = 1.0 - smoothstep(0.0, max(0.06, fw * 1.5), fract(fas));
        float ombraMuro = smoothstep(0.06, 0.22, fract(fas)) * (1.0 - smoothstep(0.22, 0.4, fract(fas)));
        float coltivo = smoothstep(4.0, 9.0, h) * (1.0 - smoothstep(0.38, 0.55, pend)) * smoothstep(0.38, 0.55, m2) * (1.0 - smoothstep(0.35, 1.2, fw));
        alb = mix(alb, vec3(0.83, 0.74, 0.62), muro * coltivo * 0.8);
        alb *= 1.0 - ombraMuro * coltivo * 0.2;
        // roccia rosata sulle rive e dove è ripido, a strati
        float roccia = max(smoothstep(3.2, 0.8, h + (m3 - 0.5) * 2.0), smoothstep(0.45, 0.62, pend + (m3 - 0.5) * 0.35));
        vec3 pietra = vec3(0.7, 0.58, 0.54) * (0.78 + 0.3 * m3) * (0.9 + 0.1 * sin(vW.y * 3.1 + m1 * 6.0));
        alb = mix(alb, pietra, roccia);
        alb *= mix(0.5, 1.0, smoothstep(-0.2, 0.7, h));                  // la riga bagnata sul pelo dell'acqua
        vec3 c = luceTramonto(lin(alb), n, v, 1.0, 1.0);
        c = foschia(c, vW, 30.0, 190.0, 0.85);
        c = mix(lin(vec3(0.7, 0.56, 0.55)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'colline'; m.renderOrder = -1000; m.frustumCulled = false;
  return m;
}

// =============================================================================================
// Il paese: case modellate (muri, tetti di coppi a due o quattro falde con le gronde sporgenti e il colmo, terrazzini
// coi parapetti, comignoli, balconi), il campanile con la cupola di maiolica e la chiesa, il faro sul capo, il molo
// di scogli col fanale, la banchina del porticciolo con le bitte, i cipressi. Tutto in una geometria con il
// materiale dipinto (le parti in aDati.x). Le case vicine hanno finestre vere; quelle lontane dipinte nel muro.
// =============================================================================================
const PASTELLI_T = ['#f4b2a2', '#f6d27c', '#f8c49a', '#a8d8c2', '#a9c6ee', '#f2e4c8', '#eba3b8', '#c9b5e8', '#f0937c', '#fbe3a4', '#f9f1e4', '#e9b98e'];
const COPPI_T = ['#c4673f', '#d27a4e', '#b85e3a', '#cf8a5c', '#a9553a'];
const PERSIANE_T = ['#3f8a63', '#2f7f8f', '#3d64a8', '#8a5a3c', '#4f9a7a'];

// Tetto a due falde (colmo lungo x locale) o a padiglione, nel sistema S di una casa: muri x0..x1, z0..z1, gronda a
// quota yg; sporto delle gronde e dei timpani; pendenza p. Le falde hanno uv (lungo la gronda, su per la falda) in
// metri; i timpani sono muro (parte e colore del muro); sotto lo sporto la parte 2 (legno scuro).
function tetto(C, S, o) {
  const { x0, x1, z0, z1, yg } = o;
  const sp = o.sporto ?? 0.38, sv = o.sportoT ?? 0.24, p = o.pendenza ?? 0.42, spes = 0.14;
  const D = z1 - z0, W = x1 - x0;
  const colC = _c.set(o.coppi).clone(), colM = _c.set(o.muro).clone(), colG = _c.set('#5a3a2c').clone();
  const dC = [1, o.seme, 0, 0], dG = [2, o.seme, 0, 0], dM = [o.parteMuro ?? 16, o.seme, 0, 0];
  const yA = yg + (D / 2) * p;                                     // il colmo
  const Ys = (zz) => yg + (D / 2 - Math.abs(zz - (z0 + z1) / 2)) * p;      // quota della falda sopra il muro
  const ze0 = z0 - sp, ze1 = z1 + sp, ye = yg - sp * p;            // le gronde sporgenti scendono un poco
  const xa = x0 - sv, xb = x1 + sv;
  const L = Math.hypot(D / 2 + sp, (D / 2 + sp) * p);              // lunghezza della falda
  if (o.padiglione) {
    // quattro falde: il colmo corto al centro (se W > D), le falde di testa triangolari
    const r0 = x0 + D / 2, r1 = x1 - D / 2, xm = (x0 + x1) / 2;
    const ra = Math.min(r0, xm), rb = Math.max(r1, xm);
    const xe0 = x0 - sp, xe1 = x1 + sp;
    C.quad(S(xe0, ye, ze1), S(xe1, ye, ze1), S(rb, yA, (z0 + z1) / 2), S(ra, yA, (z0 + z1) / 2), [0, 0, xe1 - xe0, 0, rb - xe0, L, ra - xe0, L], colC, dC);
    C.quad(S(xe1, ye, ze0), S(xe0, ye, ze0), S(ra, yA, (z0 + z1) / 2), S(rb, yA, (z0 + z1) / 2), [0, 0, xe1 - xe0, 0, xe1 - ra, L, xe1 - rb, L], colC, dC);
    const Lt = Math.hypot(D / 2 + sp, (D / 2 + sp) * p);
    C.tri(S(xe0, ye, ze0), S(xe0, ye, ze1), S(ra, yA, (z0 + z1) / 2), [0, 0, ze1 - ze0, 0, (ze1 - ze0) / 2, Lt], colC, dC);
    C.tri(S(xe1, ye, ze1), S(xe1, ye, ze0), S(rb, yA, (z0 + z1) / 2), [0, 0, ze1 - ze0, 0, (ze1 - ze0) / 2, Lt], colC, dC);
    // il bordo (spessore) e il sotto della gronda, tutto in giro
    const giro = [[xe0, ze1], [xe1, ze1], [xe1, ze0], [xe0, ze0]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = giro[k], [bx, bz] = giro[(k + 1) % 4];
      const lung = Math.hypot(bx - ax, bz - az);
      C.quad(S(ax, ye - spes, az), S(bx, ye - spes, bz), S(bx, ye, bz), S(ax, ye, az), [0, 0, lung, 0, lung, spes, 0, spes], colG, dG);
    }
    C.quad(S(xe0, ye - spes, ze0), S(xe1, ye - spes, ze0), S(xe1, ye - spes, ze1), S(xe0, ye - spes, ze1), [0, 0, 1, 0, 1, 1, 0, 1], colG, dG);
    if (r1 > r0) colmo(C, S, ra, rb, yA, (z0 + z1) / 2, colC, dC);
    return { colmo: yA };
  }
  // due falde col colmo lungo x: davanti (verso +z) e dietro
  C.quad(S(xa, ye, ze1), S(xb, ye, ze1), S(xb, yA, (z0 + z1) / 2), S(xa, yA, (z0 + z1) / 2), [0, 0, xb - xa, 0, xb - xa, L, 0, L], colC, dC);
  C.quad(S(xb, ye, ze0), S(xa, ye, ze0), S(xa, yA, (z0 + z1) / 2), S(xb, yA, (z0 + z1) / 2), [0, 0, xb - xa, 0, xb - xa, L, 0, L], colC, dC);
  // timpani (muro): triangoli sopra i muri laterali
  C.tri(S(x0, yg, z0), S(x0, yg, z1), S(x0, yA, (z0 + z1) / 2), [0, yg - o.y0, D, yg - o.y0, D / 2, yA - o.y0], colM, dM);
  C.tri(S(x1, yg, z1), S(x1, yg, z0), S(x1, yA, (z0 + z1) / 2), [0, yg - o.y0, D, yg - o.y0, D / 2, yA - o.y0], colM, dM);
  // spessore lungo le gronde e sui timpani, sotto degli sporti
  C.quad(S(xa, ye - spes, ze1), S(xb, ye - spes, ze1), S(xb, ye, ze1), S(xa, ye, ze1), [0, 0, W, 0, W, spes, 0, spes], colG, dG);
  C.quad(S(xb, ye - spes, ze0), S(xa, ye - spes, ze0), S(xa, ye, ze0), S(xb, ye, ze0), [0, 0, W, 0, W, spes, 0, spes], colG, dG);
  // le testate delle falde sui timpani (spessore) e il sotto degli sporti dei timpani
  const zm = (z0 + z1) / 2, u1 = [0, 0, 1, 0, 1, 1, 0, 1];
  for (const [xx, xw, s] of [[xa, x0, -1], [xb, x1, 1]]) {
    const A = S(xx, ye - spes, ze1), B = S(xx, yA - spes, zm), Cc = S(xx, ye - spes, ze0);
    const A2 = S(xx, ye, ze1), B2 = S(xx, yA, zm), C2 = S(xx, ye, ze0);
    const Aw = S(xw, ye - spes, ze1), Bw = S(xw, yA - spes, zm), Cw = S(xw, ye - spes, ze0);
    if (s > 0) {
      C.quad(A, B, B2, A2, u1, colG, dG); C.quad(B, Cc, C2, B2, u1, colG, dG);
      C.quad(A, Aw, Bw, B, u1, colG, dG); C.quad(B, Bw, Cw, Cc, u1, colG, dG);
    } else {
      C.quad(B, A, A2, B2, u1, colG, dG); C.quad(Cc, B, B2, C2, u1, colG, dG);
      C.quad(Aw, A, B, Bw, u1, colG, dG); C.quad(Bw, B, Cc, Cw, u1, colG, dG);
    }
  }
  // il sotto delle gronde (davanti e dietro)
  C.quad(S(xb, ye - spes, ze1), S(xa, ye - spes, ze1), S(xa, yg - spes, z1), S(xb, yg - spes, z1), u1, colG, dG);
  C.quad(S(xa, ye - spes, ze0), S(xb, ye - spes, ze0), S(xb, yg - spes, z0), S(xa, yg - spes, z0), u1, colG, dG);
  colmo(C, S, xa, xb, yA, (z0 + z1) / 2, colC, dC);
  return { colmo: yA };
}
// la fila di coppi del colmo: un prisma basso a cuspide arrotondata
function colmo(C, S, xa, xb, y, z, col, d) {
  const r = 0.13, h = 0.1;
  const P = [[0, -r], [h * 0.8, -r * 0.5], [h, 0], [h * 0.8, r * 0.5], [0, r]];
  for (let k = 0; k < P.length - 1; k++) {
    const [ya, za] = P[k], [yb, zb] = P[k + 1];
    C.quad(S(xa, y + ya, z + za), S(xa, y + yb, z + zb), S(xb, y + yb, z + zb), S(xb, y + ya, z + za), [0, 0, 0.2, 0, 0.2, xb - xa, 0, xb - xa], col, [1, d[1], 1, 0]);
  }
}

// Una casa del paese. o: { x, z, yaw, w, d, base, piani, tipo ('falde' | 'padiglione' | 'piano'), muro, coppi, seme,
// dettaglio (0 lontana, 1 media) }. Muri con le finestre dipinte (parte 16), tetto, comignolo, balcone, terrazzino.
function casa(C, o) {
  const S = sistema(o.x, o.base, o.z, o.yaw);
  const H = o.piani * 3 + 0.55;
  const x0 = -o.w / 2, x1 = o.w / 2, z0 = -o.d / 2, z1 = o.d / 2;
  const dati = [o.seme, o.persiane ?? 0];
  const rnd = casuale(Math.floor(o.seme * 1e6) + 7);
  if (o.tipo === 'piano') {
    // tetto piano a terrazzino: il muro sale col parapetto, dentro il lastrico
    const hp = H + 0.6;
    scatola(C, S, x0, x1, 0, hp, z0, z1, 16, o.muro, dati, 'fblr', false);
    const i = 0.16, col = _c.set(o.muro).clone();
    C.quad(S(x0 + i, H, z1 - i), S(x1 - i, H, z1 - i), S(x1 - i, H, z0 + i), S(x0 + i, H, z0 + i), [x0, z1, x1, z1, x1, z0, x0, z0], '#d8c6b0', [15, o.seme, 0, 0]);
    // facce dentro il parapetto e la copertina di pietra
    const giro = [[x0 + i, z1 - i], [x1 - i, z1 - i], [x1 - i, z0 + i], [x0 + i, z0 + i]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = giro[k], [bx, bz] = giro[(k + 1) % 4];
      C.quad(S(bx, H, bz), S(ax, H, az), S(ax, hp, az), S(bx, hp, bz), [0, H, 1, H, 1, hp, 0, hp], col, [0, o.seme, 0, 0]);
    }
    const g2 = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = g2[k], [bx, bz] = g2[(k + 1) % 4], [cx, cz] = giro[(k + 1) % 4], [dx, dz] = giro[k];
      C.quad(S(ax, hp, az), S(bx, hp, bz), S(cx, hp, cz), S(dx, hp, dz), [0, 0, 1, 0, 1, 1, 0, 1], '#efe2cf', [5, o.seme, 0, 0]);
    }
    if (o.dettaglio > 0 && rnd() < 0.6) {
      // una pergola o un casottino della scala sul terrazzino
      const cx = x0 + 0.6 + rnd() * (o.w - 2.4);
      scatola(C, S, cx, cx + 1.6, H, H + 2.2, z0 + 0.4, z0 + 1.8, 0, o.muro, [o.seme, 0], 'fblrt', false);
    }
  } else {
    scatola(C, S, x0, x1, 0, H, z0, z1, 16, o.muro, dati, 'fblr', false);
    tetto(C, S, { x0, x1, z0, z1, yg: H, y0: 0, coppi: o.coppi, muro: o.muro, seme: o.seme, padiglione: o.tipo === 'padiglione', pendenza: 0.36 + rnd() * 0.12 });
    // cornicione sotto la gronda: una fascia di pietra appena sporgente sulla facciata
    if (o.dettaglio > 0) scatola(C, S, x0 - 0.05, x1 + 0.05, H - 0.32, H - 0.12, z1 - 0.02, z1 + 0.08, 5, '#f3e6d2', [o.seme], 'ftu', false);
  }
  // comignolo
  if (rnd() < (o.dettaglio > 0 ? 0.75 : 0.5)) {
    const cx = x0 + 0.5 + rnd() * (o.w - 1.0), cz = z0 + 0.6 + rnd() * (o.d * 0.4);
    const yb = o.tipo === 'piano' ? H : H + 0.2, yt = H + (o.tipo === 'piano' ? 1.6 : 1.5 + o.d * 0.25);
    scatola(C, S, cx - 0.28, cx + 0.28, yb, yt, cz - 0.24, cz + 0.24, 0, o.muro, [o.seme], 'fblr', false);
    scatola(C, S, cx - 0.36, cx + 0.36, yt, yt + 0.1, cz - 0.32, cz + 0.32, 5, '#e8d8c0', [o.seme], 'fblrtu', false);
    if (o.dettaglio > 0) scatola(C, S, cx - 0.2, cx + 0.2, yt + 0.1, yt + 0.42, cz - 0.16, cz + 0.16, 8, '#c56a45', [o.seme], 'fblr', false);
    if (o.fumo) o.fumo.push(S(cx, yt + 0.5, cz));
  }
  // un balcone sulla facciata (case medie): soletta, ringhiera dipinta (sbarre), un vaso
  if (o.dettaglio > 0 && o.piani >= 2 && rnd() < 0.65) {
    const k = 1 + Math.floor(rnd() * (o.piani - 1)), bw = Math.min(o.w - 0.6, 1.6 + rnd() * 1.4), bx = x0 + 0.3 + rnd() * (o.w - 0.6 - bw);
    const y = k * 3;
    scatola(C, S, bx, bx + bw, y - 0.12, y, z1, z1 + 0.75, 5, '#efe4d4', [o.seme], 'flrtu', false);
    scatola(C, S, bx, bx + bw, y, y + 0.95, z1 + 0.72, z1 + 0.75, 6, '#2a2a30', [o.seme, 1], 'fb', false);
    scatola(C, S, bx, bx + 0.03, y, y + 0.95, z1, z1 + 0.75, 6, '#2a2a30', [o.seme, 1], 'lr', false);
    scatola(C, S, bx + bw - 0.03, bx + bw, y, y + 0.95, z1, z1 + 0.75, 6, '#2a2a30', [o.seme, 1], 'lr', false);
    if (o.ciuffi && rnd() < 0.7) o.ciuffi.push({ p: S(bx + bw * (0.2 + rnd() * 0.6), y + 1.0, z1 + 0.6), d: 0.9, cella: rnd() < 0.5 ? 3 : 0, mov: 0.04 });
  }
  return { H, S };
}

// Un cipresso: fuso modellato (tornio a 7 lati), scuro, appena mosso; parte 12.
function cipresso(C, x, y, z, h, r, seme) {
  const pts = [];
  for (let k = 0; k <= 7; k++) {
    const t = k / 7, rr = r * Math.pow(Math.sin(Math.min(1, t * 1.15) * PI * 0.5 + 0.0001), 0.6) * (1 - t * 0.92) * (k === 0 ? 0.6 : 1);
    pts.push(new THREE.Vector2(Math.max(rr, 0.02), h * t));
  }
  pts[7].x = 0.001;
  const g = new THREE.LatheGeometry(pts, 7, seme * 6);
  g.translate(x, y, z);
  C.geo(g, null, '#2f4a2c', [12, seme, 0, 0]);
}

// Sistema di una faccia della scatola x0..x1, z0..z1 di una casa (nel suo sistema S): FS(u, y, n) con u lungo la faccia
// da sinistra guardandola da fuori, y in su, n verso fuori. Le terne restano destrorse: scatola() ci lavora sopra.
function facciaDi(S, b, f) {
  if (f === 'f') return (u, y, n) => S(b.x0 + u, y, b.z1 + n);
  if (f === 'b') return (u, y, n) => S(b.x1 - u, y, b.z0 - n);
  if (f === 'r') return (u, y, n) => S(b.x1 + n, y, b.z1 - u);
  return (u, y, n) => S(b.x0 - n, y, b.z0 + u);
}

// Finestra vera (case vicine): cornice di pietra o di stucco, davanzale, vetri con la croce, gli scuri (persiane) sui
// cardini, aperti a un angolo (gradi: 0 chiusi, 180 contro il muro), una fioriera coi gerani a volte.
function finestraVera(C, FS, o, out) {
  const { u, y, w, h } = o;
  const cor = o.cornice ?? '#f6ecdc', col = o.persiane ?? '#3f8a63';
  const sem = o.seme ?? 0.3;
  // cornice: due stipiti e l'architrave che sporgono dal muro (le facce dentro fanno lo spessore della finestra)
  scatola(C, FS, u - w / 2 - 0.11, u - w / 2, y - 0.02, y + h + 0.13, 0, 0.06, 5, cor, [sem], 'ftlr');
  scatola(C, FS, u + w / 2, u + w / 2 + 0.11, y - 0.02, y + h + 0.13, 0, 0.06, 5, cor, [sem], 'ftlr');
  scatola(C, FS, u - w / 2, u + w / 2, y + h, y + h + 0.13, 0, 0.06, 5, cor, [sem], 'fu');
  scatola(C, FS, u - w / 2, u + w / 2, y, y + h, 0, 0.006, 3, '#1c1a26', [sem, o.acceso ?? 0, h], 'f', false);      // vetri
  scatola(C, FS, u - 0.02, u + 0.02, y, y + h, 0.012, 0.04, 7, '#efe8dc', [sem], 'flr');                             // croce
  scatola(C, FS, u - w / 2, u + w / 2, y + h * 0.62 - 0.02, y + h * 0.62 + 0.02, 0.012, 0.04, 7, '#efe8dc', [sem], 'ftu');
  scatola(C, FS, u - w / 2 - 0.16, u + w / 2 + 0.16, y - 0.09, y - 0.01, 0, 0.17, 5, '#ece2d0', [sem], 'ftlru');     // davanzale
  if (o.scuri) o.scuri.forEach((gradi, k) => {
    // l'anta chiusa va dal cardine (sul bordo della cornice) verso il centro; aprendosi gira attorno al cardine:
    // a 90° sporge dal muro, a 180° è stesa contro il muro accanto alla finestra
    const lato = k ? 1 : -1, sw = w / 2 + 0.02, b = gradi * GR;
    const cu = u + lato * (w / 2 + 0.1), cn = 0.07;
    const dl = [-lato * Math.cos(b), Math.sin(b)], ml = [-dl[1], dl[0]];
    const P = (a, yy, t) => FS(cu + dl[0] * a + ml[0] * t, yy, cn + dl[1] * a + ml[1] * t);
    const y1 = y + h + 0.06, uv = [0, y, sw, y, sw, y1, 0, y1];
    C.quad(P(0, y, 0.018), P(sw, y, 0.018), P(sw, y1, 0.018), P(0, y1, 0.018), uv, col, [4, sem, 0, 0]);
    C.quad(P(sw, y, -0.018), P(0, y, -0.018), P(0, y1, -0.018), P(sw, y1, -0.018), uv, col, [4, sem, 0, 0]);
  });
  if (o.fioriera) {
    scatola(C, FS, u - w / 2 - 0.05, u + w / 2 + 0.05, y - 0.32, y - 0.09, 0.03, 0.27, 8, '#b9643f', [sem], 'flrt');
    for (let k = 0; k < 3; k++) out.ciuffi.push({ p: FS(u + (k - 1) * w * 0.36, y + 0.05, 0.2), d: 0.62, cella: 3, mov: 0.03 });
  }
  if (o.acceso) out.finestre.push(FS(u, y + h * 0.5, 0.2));
}

// Porta vera: cornice di pietra, battente di legno a doghe, gradino.
function portaVera(C, FS, u, y, w, h, colore, sem) {
  scatola(C, FS, u - w / 2 - 0.16, u + w / 2 + 0.16, y, y + h + 0.18, 0, 0.07, 5, '#e9dcc6', [sem], 'ftlr');
  scatola(C, FS, u - w / 2, u + w / 2, y, y + h, 0.07, 0.085, 7, colore, [sem, 1], 'f');
  scatola(C, FS, u - w / 2 - 0.25, u + w / 2 + 0.25, y - 0.16, y, 0, 0.42, 5, '#d9ccb6', [sem], 'ftlr');
}

// Ringhiera vera (balconi vicini): corrimano, fascia bassa, sbarre.
function ringhiera(C, FS, u0, u1, y, n0, n1, sem) {
  const nero = '#26252c';
  scatola(C, FS, u0, u1, y + 0.92, y + 0.96, n1 - 0.04, n1, 6, nero, [sem], 'ftbu');
  scatola(C, FS, u0, u1, y + 0.06, y + 0.1, n1 - 0.03, n1, 6, nero, [sem], 'ftb');
  const nb = Math.max(2, Math.round((u1 - u0) / 0.13));
  for (let k = 0; k <= nb; k++) {
    const uu = u0 + ((u1 - u0) * k) / nb;
    scatola(C, FS, uu - 0.012, uu + 0.012, y, y + 0.94, n1 - 0.03, n1 - 0.006, 6, nero, [sem], 'fb');
  }
  for (const uu of [u0, u1]) scatola(C, FS, uu - 0.015, uu + 0.015, y + 0.94, y + 0.96, n0, n1, 6, nero, [sem], 'tlr');
}

// Una buganvillea che ricade: una tenda fitta che scavalca il bordo e scende, più lunga dalla parte di x0 e sfrangiata
// in fondo (ogni colonna finisce a un'altezza sua); dietro ai fiori le foglie scure. Coordinate del mondo.
// o: { x0, x1 (il tratto del bordo; x0 è il lato dove scende di più), y, z, giu (quanto scende al massimo), seme }
function buganvillea(ciuffi, o) {
  const rnd = casuale(o.seme);
  const L = o.x1 - o.x0;
  const nCol = Math.max(3, Math.round(Math.abs(L) / 0.5));
  for (let c = 0; c < nCol; c++) {
    const t = (c + 0.5) / nCol;
    const xc = o.x0 + L * t;
    // la colonna: più lunga verso x0, con lo sfrangiato del fondo
    const lung = o.giu * (1 - 0.6 * t) * (0.45 + 0.55 * rnd()) + 0.3;
    const m = Math.max(1, Math.round(lung / 0.4));
    for (let j = 0; j <= m; j++) {
      const f = j / m, y = o.y + 0.25 - lung * f;
      const x = xc + (rnd() - 0.5) * 0.3;
      ciuffi.push({ p: [x, y, o.z + 0.05 + rnd() * 0.16], d: 0.72 - 0.18 * f + rnd() * 0.22, n: [(rnd() - 0.5) * 0.5, 0.45 - f * 0.6, 1], cella: rnd() * 0.18, mov: 0.05 + 0.02 * f });
      if ((j + c) % 2 === 0) ciuffi.push({ p: [x + (rnd() - 0.5) * 0.4, y + 0.12, o.z - 0.1], d: 0.78 - 0.15 * f, n: [0, 0.3, 1], cella: 1.12 + rnd() * 0.12, mov: 0.04 });
    }
    // sopra il bordo, il cuscino che scavalca
    ciuffi.push({ p: [xc + (rnd() - 0.5) * 0.3, o.y + 0.45 + rnd() * 0.2, o.z - 0.05 + rnd() * 0.2], d: 0.7 + rnd() * 0.25, n: [(rnd() - 0.5) * 0.4, 0.9, 0.6], cella: rnd() * 0.15, mov: 0.04 });
  }
}

// Le sei case vicine, fatte a mano (fanno da cornice ai due lati): base nell'acqua o sulla riva, piani da 3 m.
const BASE_V = -8.6;
const VICINE = [
  { id: 'L1', x0: -15.8, x1: -8.9, z0: -13.6, z1: -8.8, piani: 4, tipo: 'piano', muro: '#f4ac9c', persiane: '#3f8a63', seme: 0.11 },
  { id: 'L2', x0: -22.5, x1: -15.2, z0: -18.2, z1: -11.8, piani: 5, tipo: 'falde', muro: '#f6d07a', persiane: '#2f7f8f', seme: 0.27, colmo: 'z' },
  { id: 'L3', x0: -15.2, x1: -10.2, z0: -25.6, z1: -19.4, piani: 3, tipo: 'falde', muro: '#c6b3e6', persiane: '#3d64a8', seme: 0.43 },
  { id: 'R1', x0: 8.9, x1: 15.4, z0: -14.0, z1: -9.0, piani: 3, tipo: 'piano', muro: '#f3c46a', persiane: '#8a5a3c', seme: 0.59 },
  { id: 'R2', x0: 14.8, x1: 22.4, z0: -19.2, z1: -12.4, piani: 5, tipo: 'falde', muro: '#f7b994', persiane: '#4f9a7a', seme: 0.71, colmo: 'z' },
  { id: 'R3', x0: 10.4, x1: 15.8, z0: -26.2, z1: -20.0, piani: 3, tipo: 'padiglione', muro: '#eba0b6', persiane: '#2f7f8f', seme: 0.87 },
];
function caseVicine(C, out) {
  const S = sistema(0, BASE_V, 0, 0);
  const rnd = casuale(5521);
  for (const v of VICINE) {
    const b = { x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1 };
    const H = v.piani * 3 + 0.5;
    const yTop = BASE_V + H;
    const lato = v.x0 < 0 ? -1 : 1;
    // muri (intonaco con le macchie), zoccolo di pietra a filo d'acqua, marcapiani
    scatola(C, S, v.x0, v.x1, 0, H, v.z0, v.z1, 0, v.muro, [v.seme], 'fblr', false);
    scatola(C, S, v.x0 - 0.06, v.x1 + 0.06, -0.5, 1.6, v.z0 - 0.06, v.z1 + 0.06, 5, '#cbb9a0', [v.seme], 'fblr', false);
    for (let k = 1; k < v.piani; k++) scatola(C, S, v.x0 - 0.04, v.x1 + 0.04, k * 3 - 0.08, k * 3 + 0.06, v.z0 - 0.04, v.z1 + 0.04, 5, '#f3e7d4', [v.seme], 'fblrtu', false);
    scatola(C, S, v.x0 - 0.08, v.x1 + 0.08, H - 0.34, H - 0.1, v.z0 - 0.08, v.z1 + 0.08, 5, '#f6ead8', [v.seme], 'fblrtu', false);
    if (v.tipo === 'piano') {
      // terrazzino: parapetto, lastrico, copertina
      const hp = H + 0.95, i = 0.18;
      scatola(C, S, v.x0, v.x1, H, hp, v.z0, v.z1, 0, v.muro, [v.seme], 'fblr', false);
      C.quad(S(v.x0 + i, H, v.z1 - i), S(v.x1 - i, H, v.z1 - i), S(v.x1 - i, H, v.z0 + i), S(v.x0 + i, H, v.z0 + i), [v.x0, v.z1, v.x1, v.z1, v.x1, v.z0, v.x0, v.z0], '#dccab4', [15, v.seme, 0, 0]);
      const giro = [[v.x0 + i, v.z1 - i], [v.x1 - i, v.z1 - i], [v.x1 - i, v.z0 + i], [v.x0 + i, v.z0 + i]];
      const g2 = [[v.x0, v.z1], [v.x1, v.z1], [v.x1, v.z0], [v.x0, v.z0]];
      for (let k = 0; k < 4; k++) {
        const [ax, az] = giro[k], [bx, bz] = giro[(k + 1) % 4];
        C.quad(S(bx, H, bz), S(ax, H, az), S(ax, hp, az), S(bx, hp, bz), [0, H, 1, H, 1, hp, 0, hp], v.muro, [0, v.seme, 0, 0]);
        const [cx, cz] = g2[k], [dx, dz] = g2[(k + 1) % 4];
        scatola(C, (x, y, z) => S(x, y, z), Math.min(cx, dx) - 0.07, Math.max(cx, dx) + 0.07, hp, hp + 0.13, Math.min(cz, dz) - 0.07, Math.max(cz, dz) + 0.07, 5, '#f4e9d8', [v.seme], 'fblrtu', false);
      }
      out.terrazzini.push({ v, y: BASE_V + H, hp: BASE_V + hp, i });
      // sulla copertina verso la camera le cassette dei gerani; dall'angolo verso il centro scende la buganvillea
      const nb = Math.max(2, Math.round((v.x1 - v.x0) / 2.3));
      for (let k = 0; k < nb; k++) {
        const xc = v.x0 + ((k + 0.5) * (v.x1 - v.x0)) / nb + (rnd() - 0.5) * 0.3;
        scatola(C, S, xc - 0.48, xc + 0.48, hp + 0.13, hp + 0.36, v.z1 - 0.22, v.z1 + 0.02, 8, '#b9643f', [v.seme], 'fblrt', false);
        for (let j = 0; j < 3; j++) out.ciuffi.push({ p: S(xc + (j - 1) * 0.34, hp + 0.58 + rnd() * 0.08, v.z1 - 0.06), d: 0.66, n: [0, 0.5, 1], cella: 3, mov: 0.03 });
      }
      const xi = lato < 0 ? v.x1 : v.x0;
      buganvillea(out.ciuffi, { x0: xi + lato * 0.1, x1: xi + lato * 2.6, y: BASE_V + hp + 0.2, z: v.z1 + 0.28, giu: 3.4, seme: Math.round(v.seme * 1000) + 17 });
    } else {
      // tetto col colmo lungo z (le falde guardano i lati) o a padiglione
      if (v.colmo === 'z') {
        const xm = (v.x0 + v.x1) / 2, zm = (v.z0 + v.z1) / 2;
        const Sr = (lx, ly, lz) => S(xm + lz, ly, zm - lx);          // ruotato di 90°: x locale lungo -z del mondo
        const W = v.z1 - v.z0, D = v.x1 - v.x0;
        tetto(C, Sr, { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, yg: H, y0: 0, coppi: COPPI_T[Math.floor(v.seme * 5)], muro: v.muro, seme: v.seme, pendenza: 0.44, parteMuro: 0, sporto: 0.48, sportoT: 0.32 });
      } else {
        tetto(C, S, { x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, yg: H, y0: 0, coppi: COPPI_T[Math.floor(v.seme * 5)], muro: v.muro, seme: v.seme, pendenza: 0.42, parteMuro: 0, sporto: 0.48, sportoT: 0.32, padiglione: v.tipo === 'padiglione' });
      }
    }
    // finestre: sulla facciata verso la camera (f) e sul fianco verso la baia (r a sinistra, l a destra)
    for (const f of ['f', lato < 0 ? 'r' : 'l']) {
      const FS = facciaDi(S, b, f);
      const L = f === 'f' || f === 'b' ? v.x1 - v.x0 : v.z1 - v.z0;
      const nW = Math.max(1, Math.round(L / 2.3));
      for (let k = 1; k < v.piani; k++) {
        if (BASE_V + k * 3 + 2.6 < -1.8) continue;                     // sotto il parapetto della terrazza non si vede
        for (let i = 0; i < nW; i++) {
          const u = ((i + 0.5) * L) / nW;
          const aperto = rnd();
          const scuri = aperto < 0.2 ? [8, 4] : aperto < 0.55 ? [172, 168] : aperto < 0.8 ? [168, 96] : [176, 30];
          finestraVera(C, FS, {
            u, y: k * 3 + 0.9, w: 0.86, h: 1.42, persiane: v.persiane, seme: v.seme, scuri,
            acceso: rnd() < 0.28 ? 1 : 0, fioriera: rnd() < 0.3,
          }, out);
        }
      }
    }
    // un balcone col ferro battuto sulla facciata, al piano della terrazza o sopra
    const FSf = facciaDi(S, b, 'f');
    const kb = Math.min(v.piani - 1, 3 + (v.piani > 4 ? 1 : 0));
    const Lf = v.x1 - v.x0;
    const bw = Math.min(Lf - 1.0, 2.6), bu = lato < 0 ? Lf - bw - 0.5 : 0.5;
    scatola(C, FSf, bu, bu + bw, kb * 3 - 0.14, kb * 3, 0, 0.82, 5, '#efe4d2', [v.seme], 'flrtu');
    for (let k = 0; k < 4; k++) scatola(C, FSf, bu + 0.25 + k * (bw - 0.5) / 3 - 0.05, bu + 0.25 + k * (bw - 0.5) / 3 + 0.05, kb * 3 - 0.36, kb * 3 - 0.14, 0, 0.7, 5, '#e6dac6', [v.seme], 'flr');
    ringhiera(C, FSf, bu, bu + bw, kb * 3, 0, 0.82, v.seme);
    out.balconi.push({ v, FS: FSf, u0: bu, u1: bu + bw, y: kb * 3 });
    for (let k = 0; k < 3; k++) out.ciuffi.push({ p: FSf(bu + 0.3 + k * (bw - 0.6) / 2, kb * 3 + 1.0, 0.7), d: 0.75, cella: 3, mov: 0.04 });
    // la porta sul balcone
    portaVera(C, FSf, bu + bw / 2, kb * 3, 0.95, 2.2, v.persiane, v.seme);
    // grondaia e pluviale (un tubo di rame) sullo spigolo verso la camera
    const xp = lato < 0 ? v.x1 - 0.12 : v.x0 + 0.12;
    scatola(C, S, xp - 0.05, xp + 0.05, 0.5, H - 0.1, v.z1 + 0.02, v.z1 + 0.12, 10, '#7a5a3a', [v.seme], 'flr', false);
    // comignoli
    if (v.tipo !== 'piano' || v.id === 'L1') {
      const cx = v.id === 'L1' ? v.x0 + 1.2 : (v.x0 + v.x1) / 2 + lato * -0.8, cz = v.z0 + 1.4;
      const yb = v.tipo === 'piano' ? H + 0.9 : H + 1.0, yt = H + (v.tipo === 'piano' ? 2.5 : 3.2);
      scatola(C, S, cx - 0.32, cx + 0.32, yb - 1.4, yt, cz - 0.28, cz + 0.28, 0, v.muro, [v.seme], 'fblr', false);
      scatola(C, S, cx - 0.42, cx + 0.42, yt, yt + 0.1, cz - 0.38, cz + 0.38, 5, '#ead9c0', [v.seme], 'fblrtu', false);
      for (const dx of [-0.13, 0.15]) scatola(C, S, cx + dx - 0.1, cx + dx + 0.1, yt + 0.1, yt + 0.42, cz - 0.1, cz + 0.1, 8, '#c86c46', [v.seme], 'fblr', false);
      if (v.id === 'R2' || v.id === 'L2') out.fumo.push(S(cx, yt + 0.6, cz));
    }
  }
}

// ---- Il campanile e la chiesa (a sinistra, sulla collina), il faro sul capo ----
function campanile(C, out) {
  const [cx, cz] = TE.campanile;
  const yb = quotaCollina(cx, cz) - 0.8;
  const yaw = 0.42;
  const S = sistema(cx, 0, cz, yaw);
  const m = 2.3, muro = '#f2c79a', pietra = '#f4e6d0';
  const y1 = yb + 15.5;
  // il fusto: zoccolo, lesene agli spigoli, cornici marcapiano
  scatola(C, S, -m - 0.15, m + 0.15, yb, yb + 2.0, -m - 0.15, m + 0.15, 5, '#d9c4a6', [0.21], 'fblr');
  scatola(C, S, -m, m, yb + 2.0, y1, -m, m, 0, muro, [0.21], 'fblr');
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) scatola(C, S, sx > 0 ? m - 0.5 : -m - 0.08, sx > 0 ? m + 0.08 : -m + 0.5, yb + 2.0, y1, sz > 0 ? m - 0.5 : -m - 0.08, sz > 0 ? m + 0.08 : -m + 0.5, 5, pietra, [0.21], 'fblr');
  for (const yc of [yb + 2.0, yb + 6.5, yb + 11.0, y1]) scatola(C, S, -m - 0.18, m + 0.18, yc - 0.12, yc + 0.22, -m - 0.18, m + 0.18, 5, pietra, [0.21], 'fblrtu');
  // l'orologio sulla faccia verso la camera
  const FS = facciaDi(S, { x0: -m, x1: m, z0: -m, z1: m }, 'f');
  scatola(C, FS, m - 0.95, m + 0.95, yb + 12.3, yb + 14.2, 0, 0.06, 17, '#f8f2e6', [0.21], 'f', false);
  scatola(C, FS, m - 1.1, m + 1.1, yb + 12.15, yb + 14.35, 0, 0.04, 5, pietra, [0.21], 'f');
  // finestrelle strette
  for (const yy of [yb + 7.1, yb + 9.2]) scatola(C, FS, m - 0.22, m + 0.22, yy, yy + 1.0, 0, 0.03, 3, '#1c1a26', [0.21, 0, 1.0], 'f', false);
  // la cella campanaria: quattro pilastri, gli archi (un muro con l'arco vuoto per lato), la campana
  const y2 = y1 + 4.4;
  for (const f of ['f', 'b', 'l', 'r']) {
    const F = facciaDi(S, { x0: -m, x1: m, z0: -m, z1: m }, f);
    const forma = new THREE.Shape();
    forma.moveTo(0, 0); forma.lineTo(2 * m, 0); forma.lineTo(2 * m, y2 - y1); forma.lineTo(0, y2 - y1); forma.lineTo(0, 0);
    const buco = new THREE.Path();
    const a0 = m - 1.05, a1 = m + 1.05, ya = 2.5;
    buco.moveTo(a0, 0.0); buco.lineTo(a1, 0.0); buco.lineTo(a1, ya);
    buco.absarc(m, ya, 1.05, 0, PI, false);
    buco.lineTo(a0, 0.0);
    forma.holes.push(buco);
    const g = new THREE.ExtrudeGeometry(forma, { depth: 0.55, bevelEnabled: false, curveSegments: 7 });
    // (u, y, n) della faccia: la forma sta in u ∈ [0, 2m], y ∈ [0, alto], n ∈ [-0.55, 0]
    const p = g.attributes.position;
    const uvs = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const [X, Y, Z] = F(p.getX(i), y1 + p.getY(i), p.getZ(i) - 0.55);
      uvs[i * 2] = p.getX(i); uvs[i * 2 + 1] = y1 + p.getY(i);
      p.setXYZ(i, X, Y, Z);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.deleteAttribute('normal');
    g.computeVertexNormals();
    C.geo(g, null, muro, [0, 0.21, 0, 0]);
  }
  scatola(C, S, -m - 0.25, m + 0.25, y2, y2 + 0.4, -m - 0.25, m + 0.25, 5, pietra, [0.21], 'fblrtu');
  const campana = new THREE.LatheGeometry([[0.62, 0.02], [0.8, 0.0], [0.72, 0.12], [0.5, 0.55], [0.42, 1.02], [0.25, 1.22], [0.001, 1.25]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  campana.translate(0, y1 + 1.4, 0);
  C.geo(campana, null, '#6a5a3a', [10, 0.21, 0, 0]);
  // il tamburo ottagonale, la cupola a cipolla di maiolica, la lanterna, la croce
  const giro = (pts, lati, parte, colore, faccette = true) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), lati, PI / lati);
    const gg = faccette ? g.toNonIndexed() : g;
    if (faccette) { gg.computeVertexNormals(); g.dispose(); }
    const p = gg.attributes.position;
    for (let i = 0; i < p.count; i++) { const [X, Y, Z] = S(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, X, Y, Z); }
    if (faccette) gg.computeVertexNormals();
    else { gg.deleteAttribute('normal'); gg.computeVertexNormals(); }
    C.geo(gg, null, colore, [parte, 0.21, 0, 0]);
  };
  giro([[1.75, y2 + 0.4], [1.75, y2 + 2.0]], 8, 0, muro);
  giro([[1.95, y2 + 2.0], [1.95, y2 + 2.25], [1.7, y2 + 2.3]], 8, 5, pietra);
  const cip = [[1.7, 0], [2.05, 0.6], [2.12, 1.2], [1.9, 1.9], [1.4, 2.6], [0.8, 3.2], [0.38, 3.75], [0.22, 4.1]].map(([r, y]) => [r, y2 + 2.3 + y]);
  giro(cip, 8, 9, '#3fa48c', false);
  giro([[0.22, y2 + 6.4], [0.3, y2 + 6.5], [0.3, y2 + 7.1], [0.4, y2 + 7.2], [0.05, y2 + 7.6]], 6, 5, pietra);
  scatola(C, S, -0.05, 0.05, y2 + 7.5, y2 + 9.0, -0.05, 0.05, 6, '#2a2a30', [0.21], 'fblr');
  scatola(C, S, -0.42, 0.42, y2 + 8.35, y2 + 8.45, -0.05, 0.05, 6, '#2a2a30', [0.21], 'fblrtu');
  out.campanile = { cima: y2 + 9.0 };
  // la chiesa dietro: navata col tetto a due falde, la facciata col rosone e il portale
  const Sc = sistema(cx - 6.6, 0, cz - 6.0, yaw);
  const yc = quotaCollina(cx - 6.6, cz - 1) - 1.0;
  const nW = 4.2, nL = 9, hN = yc + 10.5;
  scatola(C, Sc, -nW, nW, yc, hN, -nL, nL, 0, '#f6e2c6', [0.33], 'fblr');
  const Scr = (lx, ly, lz) => Sc(lz, ly, -lx);                       // colmo lungo la navata
  tetto(C, Scr, { x0: -nL, x1: nL, z0: -nW, z1: nW, yg: hN, y0: yc, coppi: '#c4673f', muro: '#f6e2c6', seme: 0.33, pendenza: 0.5, parteMuro: 0 });
  const FSc = facciaDi(Sc, { x0: -nW, x1: nW, z0: -nL, z1: nL }, 'f');
  scatola(C, FSc, nW - 1.3, nW + 1.3, yc, yc + 4.2, 0, 0.18, 5, pietra, [0.33], 'ftlr');
  scatola(C, FSc, nW - 0.85, nW + 0.85, yc, yc + 3.6, 0.18, 0.2, 7, '#6a3f2c', [0.33, 1], 'f');
  scatola(C, FSc, nW - 1.1, nW + 1.1, yc + 6.0, yc + 8.2, 0, 0.05, 17, '#f8f2e6', [0.33, 1], 'f', false);
}

function faroCapo(C, out) {
  const [fx, fz] = TE.faro;
  const yb = quotaCollina(fx, fz) - 1.0;
  const S = sistema(fx, 0, fz, 0);
  const banda = (r0, y0, r1, y1, parte, colore, lati = 12) => {
    const g = new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], lati);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [X, Y, Z] = S(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, X, Y, Z); }
    C.geo(g, null, colore, [parte, 0.55, 0, 0]);
  };
  banda(2.6, yb, 2.3, yb + 2.5, 5, '#d8c8b0');
  const y0 = yb + 2.5, alto = 12;
  for (let k = 0; k < 4; k++) banda(1.6 - k * 0.12, y0 + k * 3, 1.6 - (k + 1) * 0.12, y0 + (k + 1) * 3, 0, k % 2 ? '#c8453a' : '#f6efe6');
  const yt = y0 + alto;
  banda(1.3, yt, 1.75, yt + 0.25, 5, '#ece2d2');
  banda(1.75, yt + 0.25, 1.75, yt + 0.4, 6, '#2a2a30');
  banda(0.9, yt + 0.4, 0.9, yt + 1.8, 13, '#fff0c0', 8);
  banda(1.05, yt + 1.8, 0.0, yt + 2.6, 6, '#3a3a40', 8);
  out.luci.push({ p: S(0, yt + 1.1, 0), tipo: 'faro' });
  // la casetta del guardiano accanto
  const Sg = sistema(fx + 3.6, 0, fz + 1.5, 0.3);
  const yg = quotaCollina(fx + 3.6, fz + 1.5) - 0.6;
  scatola(C, Sg, -2.2, 2.2, yg, yg + 3.4, -1.8, 1.8, 16, '#f6efe6', [0.57, 1], 'fblr');
  tetto(C, Sg, { x0: -2.2, x1: 2.2, z0: -1.8, z1: 1.8, yg: yg + 3.4, y0: yg, coppi: '#b85e3a', muro: '#f6efe6', seme: 0.57, pendenza: 0.45 });
}

// ---- Il porticciolo (a destra): la banchina di pietra con le bitte e i lampioni, il molo di scogli col fanale ----
const MOLO = [[37.2, -146.5], [21, -141.5], [9.5, -134.5]];
function porto(C, out) {
  const rnd = casuale(6173);
  const [a0, a1, b1, b0] = TE.porto;
  // il muro della banchina lungo la riva, dalla quota del mare in su
  const yq = TE.mare + 1.3;
  const pts = [];
  for (let z = a1 + 2; z <= b1 - 2; z += 2) pts.push([baia(z) + 0.6, z]);
  for (let k = 0; k < pts.length - 1; k++) {
    const [xa, za] = pts[k + 1], [xb, zb] = pts[k];
    const L = Math.hypot(xb - xa, zb - za);
    C.quad([xb, TE.mare - 1.2, zb], [xa, TE.mare - 1.2, za], [xa, yq, za], [xb, yq, zb], [0, TE.mare - 1.2, L, TE.mare - 1.2, L, yq, 0, yq], '#cdbb9f', [5, 0.61, 2, 0]);
    // la copertina di pietra
    C.quad([xb, yq, zb], [xa, yq, za], [xa + 0.6, yq, za], [xb + 0.6, yq, zb], [0, 0, L, 0, L, 0.6, 0, 0.6], '#e7dac4', [5, 0.61, 0, 0]);
  }
  // il piano della banchina (lastrico) fino al piede della collina
  for (let k = 0; k < pts.length - 1; k++) {
    const [xa, za] = pts[k + 1], [xb, zb] = pts[k];
    C.quad([xb + 0.6, yq + 0.01, zb], [xa + 0.6, yq + 0.01, za], [xa + 9, yq + 0.01, za], [xb + 9, yq + 0.01, zb], [xb, zb, xa, za, xa + 9, za, xb + 9, zb], '#d7c7ae', [15, 0.61, 0, 0]);
  }
  // bitte e lampioni
  for (let z = a1 + 5; z < b1 - 3; z += 7.5) {
    const x = baia(z) + 1.0;
    const g = new THREE.CylinderGeometry(0.16, 0.2, 0.55, 7);
    g.translate(x, yq + 0.27, z);
    C.geo(g, null, '#2c2a2e', [6, 0.62, 0, 0]);
    if ((Math.round(z) % 3) === 0) {
      const xl = baia(z) + 3.2;
      scatola(C, (lx, ly, lz) => [x + 2.2 + lx, ly, z + lz], -0.05, 0.05, yq, yq + 3.6, -0.05, 0.05, 6, '#2c2a2e', [0.63], 'fblr', false);
      scatola(C, (lx, ly, lz) => [x + 2.2 + lx, ly, z + lz], -0.16, 0.16, yq + 3.5, yq + 3.95, -0.16, 0.16, 13, '#ffe2a8', [0.63], 'fblr', false);
      out.luci.push({ p: [xl - 0.0, yq + 3.75, z], tipo: 'lampione' });
    }
  }
  // il molo: una cresta di scogli con la passeggiata piana in cima, il fanale verde in punta
  const scoglio = (x, y, z, s, seme) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const p = g.attributes.position;
    const r2 = casuale(seme);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * s * (0.8 + r2() * 0.5), p.getY(i) * s * (0.55 + r2() * 0.3), p.getZ(i) * s * (0.8 + r2() * 0.5));
    g.rotateY(r2() * PI);
    g.translate(x, y, z);
    C.geo(piatta(g), null, '#9c8f8a', [11, r2(), 0, 0]);
  };
  for (let k = 0; k < MOLO.length - 1; k++) {
    const [xa, za] = MOLO[k], [xb, zb] = MOLO[k + 1];
    const L = Math.hypot(xb - xa, zb - za), dx = (xb - xa) / L, dz = (zb - za) / L, nx = -dz, nz = dx;
    for (let t = 0; t < L; t += 1.7) {
      for (const s of [-1, 1]) {
        const x = xa + dx * t + nx * s * (1.9 + rnd() * 0.6), z = za + dz * t + nz * s * (1.9 + rnd() * 0.6);
        scoglio(x, TE.mare + 0.1 + rnd() * 0.5, z, 0.9 + rnd() * 0.7, 300 + k * 100 + Math.round(t * 10) + (s > 0 ? 7 : 0));
      }
    }
    // la passeggiata: una lastra con i fianchi di pietra
    const yw = TE.mare + 1.7;
    const A = [xa + nx * 1.4, za + nz * 1.4], B = [xb + nx * 1.4, zb + nz * 1.4], Cc = [xb - nx * 1.4, zb - nz * 1.4], D = [xa - nx * 1.4, za - nz * 1.4];
    C.quad([A[0], yw, A[1]], [B[0], yw, B[1]], [Cc[0], yw, Cc[1]], [D[0], yw, D[1]], [0, 0, L, 0, L, 2.8, 0, 2.8], '#d8cbb6', [15, 0.64, 0, 0]);
    C.quad([A[0], TE.mare - 0.5, A[1]], [B[0], TE.mare - 0.5, B[1]], [B[0], yw, B[1]], [A[0], yw, A[1]], [0, TE.mare - 0.5, L, TE.mare - 0.5, L, yw, 0, yw], '#c2b29a', [5, 0.64, 2, 0]);
    C.quad([Cc[0], TE.mare - 0.5, Cc[1]], [D[0], TE.mare - 0.5, D[1]], [D[0], yw, D[1]], [Cc[0], yw, Cc[1]], [0, TE.mare - 0.5, L, TE.mare - 0.5, L, yw, 0, yw], '#c2b29a', [5, 0.64, 2, 0]);
  }
  const [px, pz] = MOLO[MOLO.length - 1];
  const S = sistema(px, 0, pz, 0);
  const banda = (r0, y0, r1, y1, parte, colore, lati = 10) => {
    const g = new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], lati);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [X, Y, Z] = S(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, X, Y, Z); }
    C.geo(g, null, colore, [parte, 0.65, 0, 0]);
  };
  const yw = TE.mare + 1.7;
  banda(1.5, TE.mare - 0.4, 1.5, yw, 5, '#cdbfa8');
  banda(0.62, yw, 0.5, yw + 3.6, 0, '#3f9a6a');
  banda(0.7, yw + 3.6, 0.7, yw + 3.75, 6, '#2a2a30');
  banda(0.36, yw + 3.75, 0.36, yw + 4.4, 13, '#c8ffd8', 8);
  banda(0.46, yw + 4.4, 0.0, yw + 4.9, 6, '#2a2a30', 8);
  out.luci.push({ p: [px, yw + 4.05, pz], tipo: 'fanale' });
}

// ---- I lotti del paese: file di case lungo le curve di livello delle due colline, dalla riva in su; le facciate
// guardano la baia e un poco la camera. Si lasciano vuoti il campanile, il faro, la banchina del porto, qualche
// giardino (lì vanno pini e ulivi) ----
function lottiPaese() {
  const rnd = casuale(4407);
  const lotti = [], giardini = [];
  for (const s of [-1, 1]) {
    const nz = [s * 0.97, 0.243];
    for (let fila = 0; fila < 8; fila++) {
      const dR = 0.6 + fila * 6.2 + (rnd() - 0.5) * 1.4;
      let z = fila < 2 ? -27 - rnd() * 3 - fila * 1.5 : -6 - rnd() * 3;
      while (z > -186) {
        const w = 4.0 + rnd() * 3.8, d = 4.4 + rnd() * 2.2;
        const zc = z - w / 2;
        const off = dR + d / 2;
        const cx = s * baia(zc) + nz[0] * off, cz = zc + nz[1] * off;
        z -= w + (rnd() < 0.13 ? 3 + rnd() * 6 : 0.12 + rnd() * 0.5);
        const rag = 0.5 * Math.hypot(w, d);
        if (cz + rag > -7) continue;                                                     // dietro il pavimento della terrazza
        if (Math.abs(cx) - rag < 23.5 && cz > -29) continue;                             // le case vicine
        if (Math.hypot(cx - TE.campanile[0] + 3, cz - TE.campanile[1] + 3) < 13.5) continue;
        if (Math.hypot(cx - TE.faro[0] - 2, cz - TE.faro[1]) < 10) continue;
        if (s > 0 && cz < TE.porto[2] + 4 && cz > TE.porto[1] - 6 && dR < 9.5) continue;   // la banchina
        if (s > 0 && Math.hypot(cx - MOLO[0][0], cz - MOLO[0][1]) < 7) continue;
        // orientamento: verso la baia e un poco verso la camera
        const bx = -nz[0], bz = -nz[1];
        let dx = -cx, dz = 14 - cz;
        const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
        const fx = bx * 0.5 + dx * 0.5, fz = bz * 0.5 + dz * 0.5;
        const yaw = Math.atan2(fx, fz);
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        let qmin = 1e9, qmax = -1e9;
        for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, 0]]) {
          const q = quotaCollina(cx + lx * c + lz * sn, cz - lx * sn + lz * c);
          qmin = Math.min(qmin, q); qmax = Math.max(qmax, q);
        }
        const base = Math.max(qmin - 0.5, TE.mare - 0.7);
        if (base > 21 || qmax < TE.mare + 0.2) { if (base > 21 && base < 30) giardini.push([cx, cz]); continue; }
        if (rnd() < 0.1) { giardini.push([cx, cz]); continue; }
        let piani = Math.min(5, Math.max(2, Math.ceil((qmax - base + 2.2) / 3)) + (rnd() < 0.3 ? 1 : 0));
        if (fila === 0 && s > 0 && cz < TE.porto[2] + 10 && cz > TE.porto[1] - 10) piani = Math.max(piani, 4);
        const r = rnd();
        lotti.push({
          x: cx, z: cz, yaw, w, d, base, piani, s,
          tipo: r < 0.5 ? 'falde' : r < 0.72 ? 'padiglione' : 'piano',
          muro: PASTELLI_T[Math.floor(rnd() * PASTELLI_T.length)], coppi: COPPI_T[Math.floor(rnd() * COPPI_T.length)],
          persiane: Math.floor(rnd() * 5), seme: rnd(),
          dist: Math.hypot(cx, cz - 12),
        });
      }
    }
  }
  lotti.sort((a, b) => a.dist - b.dist);
  return { lotti, giardini };
}

// ---- Il materiale dipinto delle forme del paese (parti in aDati.x, colore per vertice in lineare) ----
function materialePaese(R, L, st, cielo) {
  return R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, tRumore: { value: texturaRumore() }, uPronto: L.pronto, uTempo: st.tempo },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normal; vC = color; vUv = uv; vD = aDati;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FBM_T}
      ${GLSL_FOSCHIA}
      ${GLSL_DITHER}
      vec3 cieloRif(vec3 r) {
        float re = clamp(degrees(asin(clamp(r.y, -1.0, 1.0))), -12.0, 78.0);
        return texture2D(tCielo, vec2(atan(r.x, -r.z) / TAU + 0.5, (re + 12.0) / 90.0)).rgb;
      }
      vec3 persiana(float k) {
        return k < 1.0 ? vec3(0.06, 0.25, 0.13) : k < 2.0 ? vec3(0.03, 0.21, 0.27) : k < 3.0 ? vec3(0.05, 0.13, 0.39) : k < 4.0 ? vec3(0.26, 0.1, 0.045) : vec3(0.08, 0.32, 0.2);
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float p = floor(vD.x + 0.5);
        // il seme arrotondato: l'interpolazione lo sporca di un niente, e i hash lo farebbero diventare puntini
        float seme = floor(vD.y * 4096.0 + 0.5) / 4096.0;
        vec2 uv = vUv;
        vec3 A = vC;
        float ao = 1.0, lucido = 0.0, sole = 1.0;
        vec3 emis = vec3(0.0);
        float fp = length(fwidth(vW)) + 1e-4;
        float dett = 1.0 - smoothstep(0.04, 0.14, fp);
        float aa = fp * 0.9 + 0.004;
        if (p < 0.5 || (p > 15.5 && p < 16.5)) {
          // intonaco: macchie larghe, colature d'umido, scrostature (sotto la pietra)
          float m = fbmT(vec2(uv.x * 0.42 + seme * 37.0, uv.y * 0.5 + seme * 11.0));
          float m2 = fbmT2(vec2(uv.x * 1.8 + seme * 13.0, uv.y * 0.15));
          A *= (0.9 + 0.18 * m) * (1.0 - 0.1 * smoothstep(0.55, 0.8, m2) * dett);
          // scrostature: poche, piccole, più in basso; sotto c'è l'intonaco grezzo chiaro, col bordino scuro
          float scr = fbmT(uv * vec2(0.8, 1.0) + seme * 5.0) * 0.65 + fbmT2(uv * 2.4 + seme * 3.0) * 0.35;
          scr += 0.05 * (1.0 - smoothstep(0.5, 3.5, uv.y));
          float into = smoothstep(0.705, 0.715, scr) * dett;
          float orlo = (smoothstep(0.69, 0.705, scr) - into) * dett;
          A = mix(A, lin(vec3(0.95, 0.9, 0.82)) * (0.85 + 0.2 * fbmT(uv * 3.0)), into * 0.55);
          A *= 1.0 - 0.12 * orlo;
          // l'umido in basso: il muro si scurisce e si fa più freddo vicino all'acqua (le case vicine)
          if (p < 0.5) A *= mix(vec3(0.8, 0.82, 0.86), vec3(1.0), smoothstep(${f1(TE.mare - 0.3)}, ${f1(TE.mare + 2.6)}, vW.y));
          lucido = 0.03;
          if (p > 15.5) {
            ao *= 0.66 + 0.34 * smoothstep(0.0, 1.8, uv.y);
            // le finestre dipinte: piani da 3 m, campate uguali lungo il muro
            float Lm = vD.w;
            float nW = max(1.0, floor(Lm / 2.6 + 0.5)), sp = Lm / nW;
            float k = floor(uv.y / 3.0), fy = uv.y - k * 3.0;
            float ii = floor(uv.x / sp), fx = uv.x - (ii + 0.5) * sp;
            float hh = h12(vec2(ii + seme * 91.0, k + seme * 37.0));
            float d2 = 1.0 - smoothstep(0.09, 0.32, fp);
            vec3 Ad = A;
            // marcapiano
            Ad = mix(Ad, Ad * 1.15 + lin(vec3(0.12)), (1.0 - smoothstep(0.06, 0.06 + aa, abs(fy - 0.03))) * step(0.5, k) * 0.7);
            bool terra = k < 0.5;
            if (!terra || hh < 0.6) {
              float hw = terra ? 0.5 : 0.36, y0 = terra ? 0.02 : 0.95, y1 = terra ? 2.2 : 2.3;
              float dx = abs(fx) - hw, dy = max(y0 - fy, fy - y1);
              float dentro = max(dx, dy);
              float corn = (1.0 - smoothstep(0.12, 0.12 + aa, dentro)) * smoothstep(-aa, 0.0, dentro) * (terra ? step(0.0, fy) : 1.0);
              Ad = mix(Ad, lin(vec3(0.97, 0.93, 0.86)), corn * 0.85);
              // davanzale e l'ombra sotto
              if (!terra) {
                float dav = (1.0 - smoothstep(hw + 0.16, hw + 0.16 + aa, abs(fx))) * smoothstep(y0 - 0.15 - aa, y0 - 0.15, fy) * (1.0 - smoothstep(y0 - 0.04, y0 - 0.04 + aa, fy));
                float omb = (1.0 - smoothstep(hw + 0.16, hw + 0.2, abs(fx))) * smoothstep(y0 - 0.45, y0 - 0.15, fy) * (1.0 - smoothstep(y0 - 0.15, y0 - 0.14, fy));
                Ad *= 1.0 - omb * 0.3;
                Ad = mix(Ad, lin(vec3(0.93, 0.89, 0.82)), dav);
              }
              float ap = 1.0 - smoothstep(-aa, 0.0, dentro);
              vec3 colP = persiana(floor(fract(seme * 5.31 + 0.13) * 5.0));
              float stato = fract(hh * 7.13);
              if (ap > 0.0) {
                float acc = step(fract(hh * 3.7 + uTempo * S(1.0)), 0.16) * step(0.5, k);
                vec3 vetro = lin(vec3(0.16, 0.13, 0.22)) * (0.75 + 0.5 * smoothstep(y0, y1, fy));
                // in alto l'ombra dell'architrave (lo spessore del muro)
                vetro *= 0.55 + 0.45 * smoothstep(y1 - 0.02, y1 - 0.3, fy) * smoothstep(-hw, -hw + 0.12, fx);
                float d4 = 1.0 - smoothstep(0.012, 0.03, fp);          // le stecche solo da vicino (lontano fanno puntini)
                vec3 chiusa = colP * (0.9 + 0.25 * (step(0.5, fract(fy / 0.075)) - 0.5) * d4);
                vec3 porta = mix(colP, lin(vec3(0.36, 0.22, 0.14)), step(0.5, fract(seme * 3.3))) * (0.75 + 0.25 * step(0.08, fract(fx / 0.18 + 0.5)));
                vec3 dentroC = terra ? porta : (stato < 0.28 ? chiusa : vetro);
                Ad = mix(Ad, dentroC, ap);
                if (!terra && stato >= 0.28) { lucido = mix(lucido, 0.6, ap); emis += lin(vec3(1.0, 0.7, 0.38)) * acc * ap * 0.9 * (0.75 + 0.35 * fbmT(vec2(fx * 4.0, fy * 2.0) + hh * 9.0)); }
              }
              // persiane aperte ai lati
              if (!terra && stato >= 0.28 && stato < 0.86) {
                float ps = (1.0 - smoothstep(hw + 0.13 + hw * 0.92, hw + 0.13 + hw * 0.92 + aa, abs(fx))) * smoothstep(hw + 0.13 - aa, hw + 0.13, abs(fx));
                ps *= smoothstep(y0 - aa, y0, fy) * (1.0 - smoothstep(y1 + 0.04, y1 + 0.04 + aa, fy));
                Ad = mix(Ad, colP * (0.9 + 0.25 * (step(0.5, fract(fy / 0.075)) - 0.5) * (1.0 - smoothstep(0.012, 0.03, fp))), ps);
              }
            }
            A = mix(A * 0.86, Ad, d2);
          }
        } else if (p < 1.5) {
          // coppi: i canali giù per la falda, i corsi sfalsati; luce che gira sul canale; muschio e annerimenti
          if (vD.z > 0.5) {
            A *= 0.92 + 0.16 * h12(vec2(floor(uv.y / 0.4), seme));
          } else {
            float uu = uv.x / 0.26, iu = floor(uu), fu = fract(uu);
            float vv = uv.y / 0.4 + h12(vec2(iu, seme * 17.0)) * 0.35, iv = floor(vv), fv = fract(vv);
            float d3 = 1.0 - smoothstep(0.025, 0.08, fp);
            A *= mix(1.0, 0.8 + 0.34 * h12(vec2(iu, iv) + seme * 13.0), d3);
            vec3 T = normalize(vec3(-n.z, 0.0, n.x) + 1e-4);
            n = normalize(n + T * sin(fu * TAU) * 0.5 * d3);
            ao *= mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.22, fv), d3);
            ao *= mix(1.0, 0.82 + 0.18 * smoothstep(0.0, 0.15, min(fu, 1.0 - fu)), d3);
          }
          float mu = smoothstep(0.58, 0.78, fbmT(vW.xz * 0.5 + vW.y * 0.3));
          A = mix(A, lin(vec3(0.44, 0.42, 0.3)), mu * 0.4);
          A *= 0.92 + 0.14 * fbmT2(vW.xz * 0.18);
          lucido = 0.12;
        } else if (p < 2.5) {
          // sotto le gronde: legno scuro, i travetti
          A *= 0.75 + 0.25 * step(0.35, fract((vW.x + vW.z) / 0.55)) * dett;
          ao *= 0.7;
        } else if (p < 3.5) {
          // vetri: scuri, riflettono il cielo; in alto e a sinistra l'ombra dello spessore del muro; accesi dentro
          // (la stanza calda)
          A = lin(vec3(0.1, 0.09, 0.14));
          float omb = smoothstep(0.02, 0.38, vD.w - uv.y) * smoothstep(0.0, 0.1, uv.x);
          ao *= 0.35 + 0.65 * omb;
          lucido = 0.9 * (0.35 + 0.65 * omb);
          if (vD.z > 0.5) emis += lin(vec3(1.0, 0.68, 0.36)) * (0.75 + 0.4 * fbmT(uv * 3.0 + seme * 7.0)) * (0.45 + 0.55 * omb);
        } else if (p < 4.5) {
          // persiane: le stecche (solo da vicino), la vernice saltata
          float sl = uv.y / 0.07;
          A *= 1.0 - 0.32 * dett * (1.0 - smoothstep(0.15, 0.55, fract(sl)));
          A = mix(A, lin(vec3(0.62, 0.58, 0.52)), smoothstep(0.62, 0.76, fbmT(vec2(uv.x * 3.0 + seme * 5.0, uv.y * 2.0))) * 0.5);
          lucido = 0.05;
        } else if (p < 5.5) {
          // pietra chiara: cornici, davanzali, balaustre, banchine (conci leggeri dove serve)
          A *= 0.88 + 0.2 * fbmT(vW.xz * 1.3 + vW.y * 1.1);
          if (vD.z > 2.5) {
            // muro a secco: pietre a corsi irregolari, ognuna del suo colore (grigio, ocra, rosa), fughe scure
            float corso = floor(uv.y / 0.26), lc = 0.36 + 0.22 * h12(vec2(corso, 4.1));
            float ux = uv.x / lc + h12(vec2(corso, 2.3)), cx = fract(ux), ip = floor(ux);
            float fy = fract(uv.y / 0.26);
            float g = min(min(cx, 1.0 - cx) * lc, min(fy, 1.0 - fy) * 0.26);
            float hp = h12(vec2(corso * 1.7, ip + 0.3));
            vec3 sasso = mix(vec3(0.95, 0.9, 0.82), vec3(1.05, 0.86, 0.8), step(0.6, hp)) * (0.78 + 0.34 * h12(vec2(ip, corso + 9.0)));
            float fuga = 1.0 - smoothstep(0.012, 0.035, g);
            A = mix(A, A * sasso, dett) * mix(1.0, 0.45, fuga * dett);
            ao *= 1.0 - 0.25 * fuga * dett;
          } else if (vD.z > 1.5) {
            float corso = floor(uv.y / 0.45), cx = fract(uv.x / 0.9 + h12(vec2(corso, 1.7)));
            float g = min(min(cx, 1.0 - cx) * 0.9, min(fract(uv.y / 0.45), 1.0 - fract(uv.y / 0.45)) * 0.45);
            A *= mix(1.0, (0.75 + 0.25 * smoothstep(0.0, 0.03, g)) * (0.88 + 0.2 * h12(vec2(corso, floor(uv.x / 0.9)))), dett);
            A *= mix(0.62, 1.0, smoothstep(${f1(TE.mare - 0.4)}, ${f1(TE.mare + 0.6)}, vW.y));       // bagnata
          }
          lucido = 0.05;
        } else if (p < 6.5) {
          // ferro: ringhiere, lampioni, croce; la ringhiera dipinta lontana è un pannello a sbarre
          A = lin(vec3(0.09, 0.085, 0.1));
          lucido = 0.3;
          if (vD.z > 0.5) {
            float sb = fract(uv.x / 0.12);
            float pieno = step(0.84, uv.y - floor(uv.y)) + step(uv.y - floor(uv.y), 0.08);
            if (fp < 0.03 && sb > 0.22 && pieno < 0.5) discard;
            A *= mix(1.0, 2.2, smoothstep(0.03, 0.06, fp));
          }
        } else if (p < 7.5) {
          // legno: porte e infissi (a doghe se dipinte)
          if (vD.z > 0.5) A *= 0.78 + 0.22 * step(0.1, fract(uv.x / 0.16)) * dett;
          A *= 0.9 + 0.15 * fbmT(uv * vec2(4.0, 0.6) + seme);
          lucido = 0.1;
        } else if (p < 8.5) {
          // coccio
          A *= 0.85 + 0.25 * fbmT(vW.xz * 3.0 + vW.y * 2.0);
          lucido = 0.06;
        } else if (p < 9.5) {
          // maiolica della cupola: squame verdi, gialle e blu, smaltate
          float az = atan(vW.x - ${f1(TE.campanile[0])}, vW.z - ${f1(TE.campanile[1])});
          vec2 q = vec2(az * 3.0, vW.y * 2.4);
          vec2 cq = vec2(fract(q.x + 0.5 * mod(floor(q.y), 2.0)) - 0.5, fract(q.y));
          float sq = length(cq * vec2(1.0, 0.8) - vec2(0.0, 0.85));
          float riga = mod(floor(q.y), 3.0);
          A = riga < 0.5 ? lin(vec3(0.16, 0.55, 0.42)) : riga < 1.5 ? lin(vec3(0.93, 0.74, 0.2)) : lin(vec3(0.17, 0.36, 0.66));
          A *= 0.65 + 0.35 * smoothstep(0.35, 0.8, sq);
          lucido = 0.75;
        } else if (p < 10.5) {
          A = lin(vec3(0.34, 0.27, 0.16)) * (0.8 + 0.3 * fbmT(vW.xy * 2.0));
          lucido = 0.45;
        } else if (p < 11.5) {
          // scogli: roccia grigio-rosa, bagnata e scura sotto il pelo dell'acqua
          A *= 0.75 + 0.45 * fbmT(vW.xz * 0.9 + vW.y);
          A *= mix(0.45, 1.0, smoothstep(${f1(TE.mare - 0.3)}, ${f1(TE.mare + 0.5)}, vW.y));
          lucido = 0.06;
        } else if (p < 12.5) {
          // cipressi: fogliame scuro a ciuffi
          A *= 0.7 + 0.6 * fbmT(vec2(atan(vN.x, vN.z) * 2.0 + seme * 7.0, vW.y * 1.3));
          lucido = 0.0;
        } else if (p < 13.5) {
          emis = lin(vec3(1.0, 0.82, 0.52)) * 1.6 * vC;
          A = vec3(0.0);
        } else if (p < 14.5) {
          A *= 0.8 + 0.25 * step(0.5, fract(uv.x / 0.3));
        } else if (p < 15.5) {
          // lastrico: lastre con le fughe
          vec2 g = fract(uv / vec2(0.8, 0.6));
          float f = min(min(g.x, 1.0 - g.x) * 0.8, min(g.y, 1.0 - g.y) * 0.6);
          A *= mix(1.0, 0.82 + 0.18 * smoothstep(0.0, 0.02, f), dett) * (0.9 + 0.15 * fbmT(uv * 0.7));
          lucido = 0.05;
        } else if (p < 17.5) {
          // quadrante dell'orologio (tacche e lancette) o rosone (vD.z): un quadrato, il disco dentro
          vec2 q = uv - vec2(vD.w * 0.5);
          float r = length(q) / (vD.w * 0.5), an = atan(q.y, q.x);
          float raggio = abs(fract(an / TAU * 12.0) - 0.5);
          if (vD.z > 0.5) {
            float pietraR = max(step(0.4, raggio), max(smoothstep(0.86, 0.92, r), 1.0 - smoothstep(0.22, 0.27, r)));
            vec3 vetroR = mix(lin(vec3(0.16, 0.13, 0.32)), lin(vec3(0.55, 0.16, 0.22)), step(0.62, r));
            A = mix(vetroR, lin(vec3(0.94, 0.89, 0.8)), pietraR);
            lucido = 0.5 * (1.0 - pietraR);
          } else {
            A = lin(vec3(0.96, 0.93, 0.86));
            float tacca = step(0.78, r) * step(r, 0.9) * step(0.42, raggio);
            vec2 qn = q / (vD.w * 0.5);
            vec2 dO = vec2(cos(radians(150.0)), sin(radians(150.0))), dM = vec2(cos(radians(30.0)), sin(radians(30.0)));
            float lO = step(abs(qn.x * dO.y - qn.y * dO.x), 0.045) * step(-0.05, dot(qn, dO)) * step(dot(qn, dO), 0.5);
            float lM = step(abs(qn.x * dM.y - qn.y * dM.x), 0.03) * step(-0.05, dot(qn, dM)) * step(dot(qn, dM), 0.74);
            A = mix(A, lin(vec3(0.1, 0.09, 0.1)), max(max(tacca, lO), lM));
            A = mix(A, lin(vec3(0.15, 0.13, 0.12)), smoothstep(0.9, 0.93, r) * (1.0 - smoothstep(0.97, 1.0, r)));
          }
          if (r > 1.0) A = lin(vec3(0.93, 0.88, 0.8));
        } else {
          A *= 0.8 + 0.3 * fbmT(uv * vec2(3.0, 0.5));
        }
        vec3 c = luceTramonto(A, n, v, ao, sole);
        if (lucido > 0.0) {
          vec3 r = reflect(-v, n);
          float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          c += cieloRif(r) * F * lucido * uPronto;
          c += lin(vec3(1.0, 0.85, 0.6)) * pow(max(dot(r, L_SOLE), 0.0), 40.0) * lucido * 1.2;
        }
        c += emis;
        c = foschia(c, vW, 22.0, 210.0, 0.88);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    vertexColors: true, fog: false, extensions: { derivatives: true },
  }));
}

// ---- Il pavimento della terrazza: cotto a quadri con le fughe di malta, ogni piastrella del suo tono, macchie e
// consumo, il muschio nelle fughe vicino al parapetto, una fila di maioliche lungo il parapetto (solo lì). Il sole
// radente passa tra le colonnine della balaustra: strisce d'oro e ombre viola che finiscono prima della zona di
// lotta. Verso il fondo il cotto lucido riflette appena il cielo d'oro ----
const BAL = { x: 22.4, z0: -6.06, z1: -5.62, zoc: 0.26, cor: [0.92, 1.08], passo: 0.418, pil: [-22.4, -18.9, -14.7, -10.5, -6.3, -2.1, 2.1, 6.3, 10.5, 14.7, 18.9, 22.4] };
const PASSO_PIL = (BAL.pil[BAL.pil.length - 2] - BAL.pil[1]) / (BAL.pil.length - 3);   // 4.2 m
const DIR_OMBRA = dirDa(TE.sole[0], 14);
const DIR_LUCIDO = dirDa(TE.sole[0], 6);
// le ombre delle case vicine sul pavimento: per ogni casa un piano verticale (z, x0, x1, quota) con il timpano
// (pendenza, x del colmo, mezza larghezza) dove il tetto ha il colmo lungo z
function ombreVicine() {
  const o = [];
  for (const v of VICINE) {
    const H = BASE_V + v.piani * 3 + 0.5;
    if (v.tipo === 'piano') o.push([v.z1, v.x0, v.x1, H + 1.0, 0, 0, 0]);
    else if (v.colmo === 'z') o.push([v.z1 + 0.32, v.x0 - 0.48, v.x1 + 0.48, H - 0.2, 0.44, (v.x0 + v.x1) / 2, (v.x1 - v.x0) / 2 + 0.48]);
    else {
      o.push([v.z1 + 0.48, v.x0 - 0.32, v.x1 + 0.32, H - 0.2, 0, 0, 0]);
      o.push([(v.z0 + v.z1) / 2, v.x0 - 0.32, v.x1 + 0.32, H + 0.42 * (v.z1 - v.z0) / 2, 0, 0, 0]);
    }
  }
  return o;
}
function tettiPavimento(R, L, st, cielo) {
  const geo = R(new THREE.PlaneGeometry(80, 21.62, 1, 1));
  geo.rotateX(-PI / 2);
  geo.translate(0, 0, TE.bordo + 21.62 / 2);
  const OC = ombreVicine();
  // la fascia in mezzo dove le ombre delle case non arrivano mai (lì il ciclo si salta)
  const zMax = TE.bordo + 21.62, LOx = DIR_OMBRA.x / -DIR_OMBRA.z;
  let xL = -1e9, xR = 1e9;
  for (const [zp, x0, x1] of OC) {
    const pen = 0.05 + ((zMax - zp) / -DIR_OMBRA.z) * 0.035;
    const s0 = (TE.bordo - zp) * LOx, s1 = (zMax - zp) * LOx;
    if (x1 < 0) xL = Math.max(xL, x1 + pen - Math.min(s0, s1));
    else xR = Math.min(xR, x0 - pen - Math.max(s0, s1));
  }
  const XOMBRA = [+(xL + 0.3).toFixed(2), +(xR - 0.3).toFixed(2)];
  const vec4s = (k) => OC.map((b) => `vec4(${[0, 1, 2, 3].map((i) => (b[k + i] ?? 0).toFixed(3)).join(', ')})`).join(', ');
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, tRumore: { value: texturaRumore() }, uPronto: L.pronto },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FBM_T}
      ${GLSL_FOSCHIA}
      ${GLSL_DITHER}
      const vec3 LO = ${v3(DIR_OMBRA)};
      const vec3 LL = ${v3(DIR_LUCIDO)};
      // quanto sole arriva qui: il raggio verso il sole fino al piano della balaustra (zoccolo, colonnine, corrimano,
      // pilastri), con la penombra che si allarga con la distanza
      float soleBalaustra(vec2 p) {
        float t = (${f1(BAL.z0 + 0.22)} - p.y) / LO.z;
        if (t <= 0.0) return 1.0;
        float y = t * LO.y, xb = p.x + t * LO.x;
        float pen = 0.018 + t * 0.03;
        float om = 1.0 - smoothstep(${f1(BAL.zoc)} - pen, ${f1(BAL.zoc)} + pen, y);
        float k = (xb - ${f1(-BAL.x)}) / ${BAL.passo.toFixed(3)};
        float dc = abs(fract(k) - 0.5) * ${BAL.passo.toFixed(3)};
        float rc = 0.06 + 0.035 * sin(clamp((y - 0.3) / 0.6, 0.0, 1.0) * 3.3);
        float col = (1.0 - smoothstep(rc - pen, rc + pen, dc)) * smoothstep(${f1(BAL.zoc)} - pen, ${f1(BAL.zoc)} + pen, y);
        float cor = smoothstep(${f1(BAL.cor[0])} - pen, ${f1(BAL.cor[0])} + pen, y) * (1.0 - smoothstep(${f1(BAL.cor[1])} - pen, ${f1(BAL.cor[1])} + pen, y));
        // i pilastri: passo regolare in mezzo, più i due di testa
        float kk = clamp(floor((xb - ${f1(BAL.pil[1])}) / ${PASSO_PIL.toFixed(3)} + 0.5), 0.0, ${f1(BAL.pil.length - 3)});
        float dpi = min(abs(xb - ${f1(BAL.pil[1])} - kk * ${PASSO_PIL.toFixed(3)}), abs(abs(xb) - ${f1(BAL.x)}));
        float pi = (1.0 - smoothstep(0.21 - pen, 0.21 + pen, dpi)) * (1.0 - smoothstep(1.18 - pen, 1.18 + pen, y));
        float sotto = 1.0 - smoothstep(${f1(BAL.cor[1])} - pen, ${f1(BAL.cor[1])} + pen, y);
        om = max(om, max(col * sotto, max(cor, pi)));
        return 1.0 - om;
      }
      // le ombre lunghe delle case vicine (solo ai lati: la zona di lotta resta al sole)
      float soleCase(vec2 p) {
        if (p.x > ${f1(XOMBRA[0])} && p.x < ${f1(XOMBRA[1])}) return 1.0;       // in mezzo non arrivano
        vec4 A[${OC.length}] = vec4[${OC.length}](${vec4s(0)});
        vec4 B[${OC.length}] = vec4[${OC.length}](${vec4s(4)});
        float om = 0.0;
        for (int i = 0; i < ${OC.length}; i++) {
          float t = (A[i].x - p.y) / LO.z;
          if (t <= 0.0) continue;
          float y = t * LO.y, xh = p.x + t * LO.x;
          float pen = 0.05 + t * 0.035;
          float cima = A[i].w + B[i].x * max(B[i].z - abs(xh - B[i].y), 0.0);
          float dx = smoothstep(A[i].y - pen, A[i].y + pen, xh) * (1.0 - smoothstep(A[i].z - pen, A[i].z + pen, xh));
          om = max(om, dx * (1.0 - smoothstep(cima - pen, cima + pen, y)));
        }
        return 1.0 - om;
      }
      void main() {
        vec2 p = vW.xz;
        vec2 fw = fwidth(p);
        float fp = max(fw.x, fw.y) + 1e-4;
        float dett = 1.0 - smoothstep(0.03, 0.12, fp);       // la piastrella si vede ancora (non è un puntino)
        // cotto a quadri da 40 cm, file parallele al parapetto; fughe sottili di malta (si sciolgono da lontano)
        const float T = 0.4;
        vec2 t = vec2(p.x / T, (p.y - ${f1(TE.bordo)}) / T);
        vec2 it = floor(t), ft = fract(t);
        vec2 e = min(ft, 1.0 - ft) * T;
        float h = h12(it + 3.7), h2 = h12(it.yx + 9.1), h3 = h12(it * 1.31 + 5.3);
        // spigolo smussato e qualche angolo scheggiato
        float sch = step(0.9, h3) * (1.0 - smoothstep(0.035, 0.05, length(min(ft, 1.0 - ft) * T)));
        vec2 aw = fw * 0.75 + 0.0004;
        float fuga = max(1.0 - smoothstep(0.0032 - aw.x, 0.0032 + aw.x, e.x), 1.0 - smoothstep(0.0032 - aw.y, 0.0032 + aw.y, e.y));
        fuga *= min(1.0, 0.0064 / (2.0 * max(aw.x, aw.y)));
        fuga = max(fuga, sch * dett);
        float bisello = (1.0 - smoothstep(0.004, 0.03, min(e.x, e.y))) * dett;
        // ogni piastrella del suo tono: arancio, rosa, cuoio, qualcuna più bruciata
        vec3 cotto = mix(vec3(0.78, 0.41, 0.27), vec3(0.84, 0.5, 0.33), h);
        cotto = mix(cotto, vec3(0.8, 0.46, 0.36), step(0.55, h2) * 0.55);
        cotto = mix(cotto, vec3(0.68, 0.35, 0.24), step(0.88, h3) * 0.6);
        cotto = mix(vec3(0.8, 0.45, 0.3), cotto, dett * 0.85 + 0.15);
        cotto *= 0.9 + 0.13 * fbmT(p * 1.4 + h * 7.0) + 0.05 * (fbmT2(p * 4.2) - 0.5) * dett;
        // consumo dove si cammina (più chiaro, più liscio), macchie scure d'acqua, salnitro bianco vicino al parapetto
        float usura = fbmT2(p * 0.16 + 2.0);
        cotto = mix(cotto, cotto * vec3(1.08, 1.06, 1.04) + vec3(0.03, 0.025, 0.02), smoothstep(0.45, 0.72, usura) * 0.5);
        cotto *= 1.0 - 0.13 * smoothstep(0.6, 0.82, fbmT(p * 0.3 + 5.0));
        float bordo = 1.0 - smoothstep(${f1(TE.bordo)}, ${f1(TE.bordo + 1.8)}, p.y);
        float sal = smoothstep(0.58, 0.8, fbmT(p * 0.9 + 11.0)) * (bordo * 0.8 + 0.2 * smoothstep(9.0, 16.0, abs(p.x)));
        cotto = mix(cotto, vec3(0.9, 0.82, 0.74), sal * 0.35);
        cotto = mix(cotto, cotto * vec3(0.8, 0.84, 0.74), bordo * 0.45);
        // la fila di maioliche lungo il parapetto: fiore a quattro petali blu e giallo su bianco
        if (it.y < 0.5) {
          vec2 q = ft - 0.5;
          float r = length(q), an = atan(q.y, q.x);
          float petali = smoothstep(0.03, 0.0, r - 0.22 - 0.1 * cos(an * 4.0));
          float anello = smoothstep(0.02, 0.0, abs(max(abs(q.x), abs(q.y)) - 0.43));
          vec3 m = mix(vec3(0.93, 0.9, 0.82), vec3(0.16, 0.32, 0.64), max(petali * 0.85, anello));
          m = mix(m, vec3(0.95, 0.72, 0.2), smoothstep(0.1, 0.07, r));
          m = mix(m, vec3(0.95, 0.72, 0.2), smoothstep(0.03, 0.0, abs(max(abs(q.x), abs(q.y)) - 0.34)) * 0.7);
          cotto = mix(cotto, m * (0.9 + 0.1 * fbmT(p * 3.0)), dett * 0.95 + 0.05);
        }
        vec3 malta = mix(vec3(0.6, 0.46, 0.38), vec3(0.42, 0.44, 0.32), bordo * smoothstep(0.4, 0.7, fbmT(p * 2.0)));
        vec3 A = mix(cotto, malta, fuga * 0.8);
        A *= 1.0 - 0.12 * bisello * (1.0 - fuga);
        A = lin(A);
        // luce: il sole radente (ombre della balaustra e delle case), il cielo lilla da sopra
        float s = soleBalaustra(p) * soleCase(p);
        vec3 v = normalize(cameraPosition - vW);
        vec3 c = A * (lin(vec3(1.0, 0.74, 0.5)) * 1.02 * s + lin(vec3(0.68, 0.56, 0.84)) * 0.6);
        c *= 1.0 - 0.28 * (1.0 - smoothstep(${f1(TE.bordo)}, ${f1(TE.bordo + 0.45)}, p.y));
        // verso la camera e verso i lati il cotto si spegne un poco e va verso il viola (incornicia la lotta)
        float vign = smoothstep(2.5, 15.0, p.y) * 0.75 + smoothstep(12.0, 26.0, abs(p.x)) * 0.5;
        c = mix(c, c * lin(vec3(0.84, 0.78, 0.9)), clamp(vign, 0.0, 1.0));
        // il cotto cerato riflette il sole basso: una lucentezza d'oro larga verso il fondo, rotta dalle ombre,
        // più viva sulle piastrelle consumate; e il cielo (Fresnel)
        vec3 N = normalize(vec3((h - 0.5) * 0.05 * dett, 1.0, (h2 - 0.5) * 0.05 * dett));
        vec3 r = reflect(-v, N);
        float rl = max(dot(r, LL), 0.0);
        float luc = (0.55 + 0.45 * smoothstep(0.4, 0.75, usura)) * (1.0 - fuga) * (1.0 - sal * 0.6);
        c += lin(vec3(1.0, 0.8, 0.52)) * (pow(rl, 14.0) * 0.4 + pow(rl, 90.0) * 0.5) * s * luc;
        float F = 0.03 + 0.97 * pow(1.0 - max(v.y, 0.0), 5.0);
        vec3 rc = texture2D(tCielo, vec2(atan(r.x, -r.z) / TAU + 0.5, (degrees(asin(clamp(r.y, 0.0, 1.0))) + 12.0) / 90.0)).rgb;
        c += rc * F * 0.28 * luc * uPronto;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'pavimento-di-cotto'; m.renderOrder = -1300; m.frustumCulled = false;
  return m;
}

// ---- La balaustra di pietra: zoccolo, colonnine a vaso (tornite), corrimano sagomato, pilastri col cappello; sui
// pilastri dei lati i vasi coi gerani e le lanterne di ferro, ai due capi i limoni in vaso; la buganvillea che scende
// dal parapetto ai lati ----
function balaustra(C, out) {
  const crema = '#f1e3cc', dati = [0.05];
  const I = (x, y, z) => [x, y, z];
  scatola(C, I, -BAL.x, BAL.x, 0, BAL.zoc, BAL.z0, BAL.z1, 5, crema, dati, 'fbt', false);
  scatola(C, I, -BAL.x, BAL.x, 0, 0.07, BAL.z0 - 0.04, BAL.z1 + 0.05, 5, '#e6d6bd', dati, 'ft', false);
  // corrimano: un profilo sagomato tirato lungo x
  const prof = [[BAL.z1 + 0.02, 0.92], [BAL.z1 + 0.03, 0.97], [BAL.z1 - 0.01, 1.03], [BAL.z1 - 0.08, 1.075], [BAL.z0 + 0.08, 1.075], [BAL.z0 + 0.01, 1.03], [BAL.z0 - 0.03, 0.97], [BAL.z0 - 0.02, 0.92]];
  for (let k = 0; k < prof.length - 1; k++) {
    const [za, ya] = prof[k], [zb, yb] = prof[k + 1];
    C.quad([BAL.x, ya, za], [-BAL.x, ya, za], [-BAL.x, yb, zb], [BAL.x, yb, zb], [0, ya, 1, ya, 1, yb, 0, yb], crema, [5, 0.05, 0, 0]);
  }
  C.quad([-BAL.x, 0.92, BAL.z1 + 0.02], [BAL.x, 0.92, BAL.z1 + 0.02], [BAL.x, 0.92, BAL.z0 - 0.02], [-BAL.x, 0.92, BAL.z0 - 0.02], [0, 0, 1, 0, 1, 1, 0, 1], '#e3d3ba', [5, 0.05, 0, 0]);
  // colonnine tornite (6 lati: lisce nello shader)
  const profilo = [[0.075, 0.26], [0.075, 0.31], [0.056, 0.34], [0.088, 0.45], [0.1, 0.53], [0.074, 0.65], [0.046, 0.74], [0.064, 0.8], [0.08, 0.85], [0.08, 0.92]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const zc = (BAL.z0 + BAL.z1) / 2;
  for (let i = 0; i < BAL.pil.length - 1; i++) {
    const a = BAL.pil[i] + 0.25, b = BAL.pil[i + 1] - 0.25;
    const n = Math.max(1, Math.round((b - a) / BAL.passo));
    for (let k = 0; k < n; k++) {
      const x = a + ((k + 0.5) * (b - a)) / n;
      const g = new THREE.LatheGeometry(profilo, 6);
      g.translate(x, 0, zc);
      C.geo(g, null, crema, [5, 0.05, 0, 0]);
    }
  }
  // pilastri e cappelli
  for (const x of BAL.pil) {
    scatola(C, I, x - 0.22, x + 0.22, BAL.zoc, 1.1, BAL.z0 - 0.02, BAL.z1 + 0.02, 5, crema, dati, 'fblr', false);
    scatola(C, I, x - 0.27, x + 0.27, 1.1, 1.19, BAL.z0 - 0.07, BAL.z1 + 0.07, 5, '#f4e8d4', dati, 'fblrtu', false);
    if (Math.abs(x) > 13 && Math.abs(x) < 20) {
      // vaso di coccio coi gerani
      const v = new THREE.LatheGeometry([[0.13, 0], [0.16, 0.05], [0.2, 0.3], [0.23, 0.33], [0.22, 0.36], [0.001, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
      v.translate(x, 1.19, zc);
      C.geo(v, null, '#c56a42', [8, 0.4, 0, 0]);
      out.ciuffi.push({ p: [x, 1.85, zc], d: 0.95, n: [0, 0.4, 1], cella: 3, mov: 0.04 });
      out.ciuffi.push({ p: [x + 0.25, 1.68, zc + 0.1], d: 0.7, n: [1, 0.2, 1], cella: 3.15, mov: 0.04 });
    }
    if (Math.abs(x) > 20) {
      // lanterna di ferro sul pilastro di testa
      scatola(C, I, x - 0.04, x + 0.04, 1.19, 1.62, zc - 0.04, zc + 0.04, 6, '#26252c', dati, 'fblr', false);
      const lan = new THREE.LatheGeometry([[0.001, 1.6], [0.12, 1.62], [0.15, 1.66], [0.15, 1.96], [0.2, 2.0], [0.08, 2.12], [0.001, 2.16]].map(([r, y]) => new THREE.Vector2(r, y)), 4, PI / 4);
      lan.translate(x, 0, zc);
      C.geo(piatta(lan), null, '#26252c', [6, 0.4, 0, 0]);
      const vetro = new THREE.LatheGeometry([[0.13, 1.67], [0.13, 1.95]].map(([r, y]) => new THREE.Vector2(r, y)), 4, PI / 4);
      vetro.translate(x, 0, zc);
      C.geo(piatta(vetro), null, '#ffe2b0', [13, 0.4, 0, 0]);
      out.luci.push({ p: [x, 1.81, zc], tipo: 'lanterna' });
    }
  }
  // limoni nani nei grandi vasi, ai due capi della terrazza: davanti alla balaustra si sta bassi (in cima a 1,4 m) e
  // solo ai lati. La chioma è una palla sola che esce dal vaso: ciuffi fitti sul guscio (la luce di ognuno dal centro
  // della palla) e qualche ciuffo scuro dentro, che chiude i buchi; i limoni lisci sulla superficie, dal lato che si vede
  for (const s of [-1, 1]) {
    const x = s * 15.9, z = -4.55;
    const v = new THREE.LatheGeometry([[0.001, 0], [0.27, 0], [0.3, 0.05], [0.37, 0.44], [0.42, 0.48], [0.42, 0.55], [0.38, 0.57], [0.001, 0.57]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    v.translate(x, 0, z);
    C.geo(v, null, '#c86c44', [8, 0.45, 0, 0]);
    const tr = new THREE.CylinderGeometry(0.03, 0.04, 0.45, 5);
    tr.translate(x, 0.75, z);
    C.geo(tr, null, '#6a5040', [18, 0.45, 0, 0]);
    const rr = casuale(880 + s), cy = 0.86;
    for (let k = 0; k < 17; k++) {
      const fuori = k < 13, a = rr() * PI * 2, e = Math.asin(rr() * 1.5 - 0.6);
      const px = Math.cos(e) * Math.cos(a), py = Math.sin(e), pz = Math.cos(e) * Math.sin(a);
      const rad = fuori ? 0.26 + rr() * 0.11 : 0.06 + rr() * 0.09;
      out.ciuffi.push({ p: [x + px * rad, cy + py * rad * 0.9, z + pz * rad * 0.85], d: fuori ? 0.42 + rr() * 0.14 : 0.6, n: [px, py * 1.2 + 0.15, pz + 0.3], cella: 1 + (fuori ? rr() * 0.15 : 0.4), mov: 0.025 });
    }
    for (let k = 0; k < 10; k++) {
      const a = PI / 2 + (rr() - 0.5) * 3.6, e = (rr() - 0.35) * 1.3;
      const g = new THREE.IcosahedronGeometry(0.05, 1);
      g.scale(1, 1.2, 1);
      g.translate(x + Math.cos(e) * Math.cos(a) * 0.42, cy + Math.sin(e) * 0.37, z + Math.cos(e) * Math.sin(a) * 0.37 + 0.03);
      C.geo(g, null, '#ffd43e', [8, 0.47, 0, 0]);
    }
  }
  // buganvillea che scende dal parapetto ai lati, e quella sulle case vicine
  for (const s of [-1, 1]) {
    buganvillea(out.ciuffi, { x0: s * 13.7, x1: s * 16.9, y: 1.3, z: BAL.z0 - 0.3, giu: 2.4, seme: 911 + s * 7 });
    buganvillea(out.ciuffi, { x0: s * 19.3, x1: s * 22.0, y: 1.3, z: BAL.z0 - 0.3, giu: 2.0, seme: 937 + s * 5 });
  }
}

// ---- Ciuffi (buganvillea, foglie, pini, gerani): quadrati rivolti alla camera con l'atlante dipinto; luce per ciuffo
// dalla sua direzione rispetto al centro della chioma; controluce d'oro sul bordo verso il sole; ondeggiano piano ----
function tettiChiome(R, L, st, cielo, ciuffi, nome = 'chiome') {
  const n = ciuffi.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aP = new Float32Array(n * 4), aN = new Float32Array(n * 4), aM = new Float32Array(n * 4);
  ciuffi.forEach((c, i) => {
    aP.set([c.p[0], c.p[1], c.p[2], c.d], i * 4);
    _v.set(...(c.n ?? [0, 0.3, 1])).normalize();
    aN.set([_v.x, _v.y, _v.z, c.cella], i * 4);
    aM.set([c.mov ?? 0.04, c.sotto ?? 0, hash(i * 1.37 + 0.2) * 6.28, c.lontano ? 1 : 0], i * 4);
  });
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  geo.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 4));
  geo.setAttribute('aM', new THREE.InstancedBufferAttribute(aM, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tAtlante: { value: L.tex('tetti_ciuffi.webp', { lineare: true }) }, tCielo: { value: cielo.tCielo }, uPronto: L.pronto, uTempo: st.tempo },
    vertexShader: /* glsl */`
      attribute vec4 aP, aN, aM;
      uniform float uTempo;
      varying vec2 vUv; varying vec3 vNorm, vW; varying float vVar, vScuro, vCella;
      ${GLSL_COMUNE}
      void main() {
        float cella = floor(aN.w + 0.001);
        vCella = cella;
        vScuro = aN.w - cella;
        vUv = (uv + vec2(mod(cella, 2.0), 1.0 - floor(cella / 2.0))) * 0.5;
        vNorm = aN.xyz;
        vec3 p = aP.xyz;
        float f = p.x * 0.37 + p.z * 0.23 + p.y * 0.11 + aM.z;
        float ond = aM.x;
        p.x += ond * (sin(uTempo * W(190.0) + f) * 0.7 + sin(uTempo * W(470.0) + f * 3.1) * 0.3);
        p.z += ond * 0.5 * sin(uTempo * W(150.0) + f * 1.9);
        p.y += ond * 0.3 * sin(uTempo * W(230.0) + f * 2.7);
        vW = p;
        vVar = fract(f * 7.31);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float rot = cella > 1.5 && cella < 2.5 ? (vVar - 0.5) * 0.25 : (vVar - 0.5) * 1.2;
        vec2 q = position.xy * aP.w;
        mv.xy += vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tAtlante;
      varying vec2 vUv; varying vec3 vNorm, vW; varying float vVar, vScuro, vCella;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FOSCHIA}
      void main() {
        vec4 t = texture2D(tAtlante, vUv);
        float aw = fwidth(t.a) + 1e-3;
        float alfa = smoothstep(0.5 - aw, 0.5 + aw, t.a);
        if (alfa < 0.02) discard;
        float lit = (dot(vNorm, L_CHIAVE) * 0.5 + 0.5) * (1.0 - vScuro);
        float l = lit * 0.62 + t.r * 0.52;
        vec3 fo0, fo1, fi0, fi1;
        if (vCella < 0.5) { fo0 = vec3(0.17, 0.24, 0.14); fo1 = vec3(0.5, 0.6, 0.3); fi0 = vec3(0.48, 0.08, 0.36); fi1 = vec3(1.0, 0.36, 0.7); }
        else if (vCella < 1.5) { fo0 = vec3(0.09, 0.16, 0.09); fo1 = vec3(0.4, 0.55, 0.25); fi0 = fo0; fi1 = fo1; }
        else if (vCella < 2.5) { fo0 = vec3(0.13, 0.19, 0.15); fo1 = vec3(0.42, 0.52, 0.32); fi0 = fo0; fi1 = fo1; }
        else { fo0 = vec3(0.16, 0.25, 0.13); fo1 = vec3(0.47, 0.62, 0.3); fi0 = vec3(0.52, 0.07, 0.1); fi1 = vec3(1.0, 0.34, 0.3); }
        vec3 c0 = mix(fo0, fi0, t.g), c1 = mix(fo1, fi1, t.g);
        vec3 c = lin(mix(c0, c1, smoothstep(0.28, 0.92, l)));
        c *= 0.9 + 0.2 * vVar;
        vec3 v = normalize(cameraPosition - vW);
        float contro = smoothstep(-0.2, 0.6, dot(vNorm, L_SOLE) + 0.3) * smoothstep(-0.2, 0.7, -dot(v, L_SOLE));
        c = mix(c, lin(vec3(1.0, 0.8, 0.5)) * (0.9 + 0.4 * t.g), t.b * contro * 0.55);
        c = foschia(c, vW, 25.0, 200.0, 0.88);
        gl_FragColor = vec4(c, alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    alphaToCoverage: true, side: THREE.DoubleSide, fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.name = nome; m.renderOrder = -1050;
  return m;
}

// ---- I panni stesi: lenzuola, camicie, asciugamani appesi ai fili tra le case vicine. Ogni panno è una griglia che il
// vento gonfia e fa sventolare (onde che corrono lungo il panno, frequenze intere); in controluce il sole passa
// attraverso la stoffa ----
function tettiPanni(R, st, fili) {
  const pos = [], dat = [], col = [], idx = [];
  const nu = 7, nv = 6;
  let g = 0;
  for (const f of fili) {
    for (const p of f.panni) {
      const b = pos.length / 3;
      _c.set(p.colore);
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv;
        const t = p.da + (p.a - p.da) * u;
        const x = f.A[0] + (f.B[0] - f.A[0]) * t, z = f.A[2] + (f.B[2] - f.A[2]) * t;
        const y = f.A[1] + (f.B[1] - f.A[1]) * t - f.pancia * 4 * t * (1 - t) - v * p.h;
        pos.push(x, y, z);
        dat.push(u, v, g, p.h);
        col.push(_c.r, _c.g, _c.b);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = b + j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
      g++;
    }
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aPanno', new THREE.Float32BufferAttribute(dat, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo, tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      attribute vec4 aPanno;
      uniform float uTempo;
      varying vec3 vW, vC; varying vec2 vUv;
      ${GLSL_COMUNE}
      void main() {
        vec3 p = position;
        float u = aPanno.x, v = aPanno.y, s = aPanno.z * 1.7;
        float gonfia = v * v * 0.55 + v * 0.25;
        float raff = 0.55 + 0.45 * sin(uTempo * W(23.0) + s) * sin(uTempo * W(61.0) + s * 0.7);
        float on = sin(u * 7.0 - uTempo * W(560.0) + s) * 0.6 + sin(u * 11.0 + v * 4.0 - uTempo * W(830.0) + s * 2.0) * 0.4;
        p.z += gonfia * aPanno.w * (0.55 + 0.35 * raff) + on * 0.09 * v * aPanno.w;
        p.x += on * 0.05 * v * aPanno.w;
        p.y += gonfia * aPanno.w * 0.25 * raff;
        vW = p; vC = color; vUv = aPanno.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW, vC; varying vec2 vUv;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 v = normalize(cameraPosition - vW);
        if (dot(n, v) < 0.0) n = -n;
        vec3 A = vC * (0.92 + 0.08 * step(0.5, fract(vUv.x * 6.0)) * step(0.9, fract(vC.r * 13.0)));
        vec3 c = luceTramonto(A, n, v, 0.95, 1.0);
        // il sole attraverso la stoffa (siamo controluce): più forte dove il panno è sottile e teso
        float tr = smoothstep(-0.3, 0.6, -dot(v, L_SOLE));
        c += A * lin(vec3(1.0, 0.76, 0.48)) * tr * 0.55;
        c *= 0.82 + 0.18 * smoothstep(0.0, 0.25, vUv.y);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, vertexColors: true, fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'panni'; m.renderOrder = -1150; m.frustumCulled = false;
  return m;
}

// ---- Le barche: tre a vela ancorate nella baia, il peschereccio che gira piano con la scia, i gozzi ormeggiati alla
// banchina. Scafi modellati (sezioni tirate da poppa a prua, prua affilata, il bordo che sale verso prua), alberi,
// boma, vele che il sole attraversa. Ogni barca dondola, rolla e beccheggia (posizioni nelle uniform, dal JS) ----
const BARCHE = [
  // tipo, x, z, yaw (gradi), colore dello scafo
  ['vela', -6.5, -117, 30, '#f4f0ea'], ['vela', 14, -192, -70, '#f2ede6'], ['vela', -21, -228, 110, '#eef0f2'],
  ['pesca', 0, 0, 0, '#3a6ea8'],
  ['gozzo', 0, -113, 0, '#f2f0ea'], ['gozzo', 0, -121, 0, '#5a9bd0'], ['gozzo', 0, -129.5, 0, '#e8c050'], ['gozzo', 0, -138, 0, '#d05a4a'],
  ['gozzo', -17.2, -63, -100, '#f2f0ea'], ['gozzo', -19.6, -72, -95, '#4aa070'],
];
const PESCA = { cx: -8, cz: -163, rx: 15, rz: 27, k: 4 };
function scafo(G, b, o) {
  const { L, W, alto, pescaggio } = o;
  const ns = 9, nl = 4;
  const sezione = (s) => {
    const hw = (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, s - 0.45) / 0.55, 1.7)), 0.8) * (0.86 + 0.14 * Math.sin(s * PI));
    const top = alto + 0.25 * s * s;
    const pts = [[0, -pescaggio * (1 - 0.4 * s)], [hw * 0.55, -pescaggio * 0.6 * (1 - 0.3 * s)], [hw * 0.92, 0.05], [hw, top * 0.6], [hw * 1.02, top]];
    return pts;
  };
  const pos = [], idx = [];
  const ring = [];
  for (let k = 0; k <= ns; k++) {
    const s = k / ns, z = L / 2 - s * L;          // poppa a +z, prua a -z (avanti)
    const P = sezione(s);
    const row = [];
    for (let i = P.length - 1; i >= 0; i--) row.push([-P[i][0], P[i][1], z]);
    for (let i = 1; i < P.length; i++) row.push([P[i][0], P[i][1], z]);
    ring.push(row);
  }
  const m = ring[0].length;
  for (const row of ring) for (const p of row) pos.push(...p);
  for (let k = 0; k < ns; k++) for (let i = 0; i < m - 1; i++) {
    const a = k * m + i, bb = a + 1, c = a + m, d = c + 1;
    idx.push(a, bb, c, bb, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  G.aggiungi(g, b, 0, o.colore);
  // lo specchio di poppa e il ponte
  const dk = [], di = [];
  const top = ring.map((row) => [row[m - 1], row[0]]);
  for (let k = 0; k <= ns; k++) { dk.push(...top[k][0]); dk.push(...top[k][1]); }
  for (let k = 0; k < ns; k++) { const a = k * 2; di.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const gd = new THREE.BufferGeometry();
  gd.setAttribute('position', new THREE.Float32BufferAttribute(dk, 3));
  gd.setIndex(di);
  gd.computeVertexNormals();
  G.aggiungi(gd, b, 1, o.ponte ?? '#c89a6a');
  const sp = [], si = [];
  for (const p of ring[0]) sp.push(...p);
  for (let i = 1; i < m - 1; i++) si.push(0, i + 1, i);
  const gs = new THREE.BufferGeometry();
  gs.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  gs.setIndex(si);
  gs.computeVertexNormals();
  G.aggiungi(gs, b, 0, o.colore);
}
class Flotta {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.b = []; this.idx = []; }
  aggiungi(g, barca, parte, colore) {
    const gg = g.index ? g : g;
    if (!gg.attributes.normal) gg.computeVertexNormals();
    const p = gg.attributes.position, n = gg.attributes.normal, base = this.pos.length / 3;
    _c.set(colore);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(_c.r, _c.g, _c.b);
      this.b.push(barca, parte, p.getY(i), 0);
    }
    if (gg.index) for (let i = 0; i < gg.index.count; i++) this.idx.push(base + gg.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
  }
}
function tettiBarche(R, L, st, cielo) {
  const G = new Flotta();
  BARCHE.forEach(([tipo, , , , colore], b) => {
    if (tipo === 'vela') {
      scafo(G, b, { L: 8.5, W: 2.7, alto: 0.95, pescaggio: 0.6, colore });
      const albero = new THREE.BoxGeometry(0.1, 11.5, 0.1); albero.translate(0, 0.9 + 5.75, -0.6); G.aggiungi(piatta(albero), b, 3, '#d8d4cc');
      const boma = new THREE.BoxGeometry(0.08, 0.08, 3.4); boma.translate(0, 2.0, 1.1); G.aggiungi(piatta(boma), b, 3, '#d8d4cc');
      // randa (dall'albero al boma) e fiocco (dalla cima alla prua), due facce
      const vela = (pts, col) => {
        for (const verso of [1, -1]) {
          const g = new THREE.BufferGeometry();
          const v = verso > 0 ? pts.flat() : [...pts[0], ...pts[2], ...pts[1]];
          g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
          g.computeVertexNormals();
          G.aggiungi(g, b, 2, col);
        }
      };
      vela([[0.02, 2.1, -0.5], [0.02, 12.2, -0.55], [0.3, 2.1, 2.7]], '#f6efe2');
      vela([[0.02, 11.4, -0.62], [0.02, 1.3, -4.0], [-0.25, 1.4, -0.75]], '#f9f3e8');
    } else if (tipo === 'pesca') {
      scafo(G, b, { L: 9.5, W: 3.2, alto: 1.15, pescaggio: 0.8, colore, ponte: '#9a7a5a' });
      const cab = new THREE.BoxGeometry(2.1, 1.7, 2.2); cab.translate(0, 1.15 + 0.85, 0.6); G.aggiungi(piatta(cab), b, 4, '#f4efe6');
      const tet = new THREE.BoxGeometry(2.3, 0.12, 2.4); tet.translate(0, 2.92, 0.6); G.aggiungi(piatta(tet), b, 3, '#c8453a');
      const alb = new THREE.BoxGeometry(0.09, 4.2, 0.09); alb.translate(0, 3.0 + 2.1, -1.2); G.aggiungi(piatta(alb), b, 3, '#3a3a40');
      const pic = new THREE.BoxGeometry(0.07, 0.07, 3.2); pic.rotateX(-0.6); pic.translate(0, 4.4, 0.4); G.aggiungi(piatta(pic), b, 3, '#3a3a40');
    } else {
      scafo(G, b, { L: 5.0, W: 1.9, alto: 0.72, pescaggio: 0.45, colore, ponte: '#b98a5e' });
      const sc = new THREE.BoxGeometry(0.12, 0.6, 0.12); sc.translate(0, 0.9, -2.45); G.aggiungi(piatta(sc), b, 1, '#8a5a3a');
    }
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
  geo.setAttribute('aB', new THREE.Float32BufferAttribute(G.b, 4));
  geo.setIndex(G.idx);
  const nb = BARCHE.length;
  const uB = { value: Array.from({ length: nb }, () => new THREE.Vector4()) }, uM = { value: Array.from({ length: nb }, () => new THREE.Vector4()) };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uB, uM, tCielo: { value: cielo.tCielo }, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aB;
      uniform vec4 uB[${nb}], uM[${nb}];
      varying vec3 vW, vN, vC; varying vec4 vB;
      void main() {
        int i = int(aB.x + 0.5);
        vec4 B = uB[i], M = uM[i];
        vec3 p = position, n = normal;
        float cr = cos(M.x), sr = sin(M.x), cp = cos(M.y), sp = sin(M.y);
        p = vec3(cr * p.x - sr * p.y, sr * p.x + cr * p.y, p.z); n = vec3(cr * n.x - sr * n.y, sr * n.x + cr * n.y, n.z);
        p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z); n = vec3(n.x, cp * n.y - sp * n.z, sp * n.y + cp * n.z);
        float c = cos(B.z), s = sin(B.z);
        p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
        p += vec3(B.x, ${f1(TE.mare)} + B.w, B.y);
        vW = p; vN = n; vC = color; vB = aB;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW, vN, vC; varying vec4 vB;
      ${GLSL_COMUNE}
      ${GLSL_LUCE}
      ${GLSL_FOSCHIA}
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        if (dot(n, v) < 0.0) n = -n;
        vec3 A = vC;
        float parte = vB.y;
        if (parte < 0.5) {
          A = mix(A, lin(vec3(0.55, 0.16, 0.12)), 1.0 - smoothstep(0.08, 0.12, vB.z));        // la linea di galleggiamento
          A = mix(A, lin(vec3(0.62, 0.45, 0.3)), smoothstep(0.08, 0.04, abs(vB.z - 0.62)) * 0.8);  // il bordo di legno
        }
        vec3 c = luceTramonto(A, n, v, 1.0, 1.0);
        if (parte > 1.5 && parte < 2.5) c += A * lin(vec3(1.0, 0.75, 0.48)) * smoothstep(-0.3, 0.6, -dot(v, L_SOLE)) * 0.5;
        c *= mix(0.55, 1.0, smoothstep(-0.25, 0.25, vW.y - ${f1(TE.mare)}));
        c = foschia(c, vW, 25.0, 200.0, 0.88);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'barche'; m.renderOrder = -1150; m.frustumCulled = false;
  // posizioni e moti (tutto periodico sul PERIODO)
  const fasi = BARCHE.map((_, i) => hash(i * 3.1 + 0.7) * PI * 2);
  const w = (k) => (2 * PI * k) / PERIODO;
  m.userData.aggiorna = (t) => {
    BARCHE.forEach(([tipo, x0, z0, yaw0], i) => {
      const f = fasi[i];
      let x = x0, z = z0, yaw = yaw0 * GR, alza = 0.06 * Math.sin(w(150 + i * 7) * t + f), rol = 0.035 * Math.sin(w(170 + i * 5) * t + f * 1.3), bec = 0.018 * Math.sin(w(130 + i * 3) * t + f * 0.7);
      if (tipo === 'vela') {
        x += 2.2 * Math.sin(w(1) * t + f); z += 1.4 * Math.sin(w(2) * t + f * 2.0);
        yaw += 0.16 * Math.sin(w(3) * t + f);
        rol += 0.05 + 0.03 * Math.sin(w(11) * t + f);
      } else if (tipo === 'pesca') {
        const a = w(PESCA.k) * t + f;
        x = PESCA.cx + PESCA.rx * Math.cos(a); z = PESCA.cz + PESCA.rz * Math.sin(a);
        const vx = -PESCA.rx * Math.sin(a), vz = PESCA.rz * Math.cos(a);
        yaw = Math.atan2(-vx, -vz);
        rol += 0.04 * Math.sin(w(120) * t);
        st.barca.value.set(x, z, -yaw, 1);
      } else {
        if (x === 0) x = baia(z0) - 1.7;
        yaw = (yaw0 ? yaw0 * GR : -0.24 + PI / 2 * 0) + 0.06 * Math.sin(w(5 + i) * t + f);
        if (!yaw0) yaw = Math.atan2(-0.24, -0.97) + PI / 2 + 0.05 * Math.sin(w(5 + i) * t + f);
        alza *= 0.7; rol *= 1.4;
      }
      uB.value[i].set(x, z, yaw, alza);
      uM.value[i].set(rol, bec, 0, 0);
    });
  };
  return m;
}

// ---- Gabbiani e rondoni: sagome controluce che girano sulla baia (i gabbiani planano a lungo, battono le ali ogni
// tanto; i rondoni sfrecciano a stormo, più in alto). Giri interi sul PERIODO ----
function tettiUccelli(R) {
  const ala = [0, 0.05, 0, -0.55, 0.22, 0, -0.55, 0.1, 0, 0, 0.05, 0, -0.55, 0.1, 0, 0, -0.07, 0, -0.55, 0.22, 0, -1.25, -0.02, 0, -0.55, 0.1, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const ng = 9, nr = 12;
  const gab = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: '#6b5566', side: THREE.DoubleSide, fog: false })), ng));
  const ron = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: '#3e2e44', side: THREE.DoubleSide, fog: false })), nr));
  for (const m of [gab, ron]) { m.frustumCulled = false; m.renderOrder = 1; }
  gab.name = 'gabbiani'; ron.name = 'rondoni';
  const rnd = casuale(7123);
  const G = Array.from({ length: ng }, (_, i) => ({
    cx: (rnd() - 0.5) * 50, cz: -40 - rnd() * 110, cy: 9 + rnd() * 22, rx: 14 + rnd() * 26, rz: 10 + rnd() * 22,
    k: (rnd() < 0.5 ? 1 : -1) * (5 + Math.floor(rnd() * 6)), f: rnd() * PI * 2, dim: 0.9 + rnd() * 0.5, battito: 40 + Math.floor(rnd() * 20),
  }));
  // due gabbiani più vicini, sopra le case dei lati
  G[0] = { cx: -17, cz: -22, cy: 12, rx: 7, rz: 6, k: 9, f: 0.3, dim: 1.1, battito: 47 };
  G[1] = { cx: 19, cz: -30, cy: 14, rx: 8, rz: 7, k: -8, f: 2.1, dim: 1.05, battito: 52 };
  const RS = Array.from({ length: nr }, () => ({ dx: (rnd() - 0.5) * 8, dy: (rnd() - 0.5) * 3, dz: (rnd() - 0.5) * 8, f: rnd() * PI * 2, k2: 3 + Math.floor(rnd() * 4) }));
  const w = (k) => (2 * PI * k) / PERIODO;
  const eul = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    mesh: [gab, ron],
    aggiorna(t) {
      G.forEach((g, i) => {
        const a = w(g.k) * t + g.f;
        const x = g.cx + Math.cos(a) * g.rx, z = g.cz + Math.sin(a) * g.rz, y = g.cy + Math.sin(w(13 + i) * t + g.f) * 1.4;
        const vx = -Math.sin(a) * g.rx * Math.sign(g.k), vz = Math.cos(a) * g.rz * Math.sign(g.k);
        const yaw = Math.atan2(vx, vz);
        const plana = Math.sin(w(31 + i * 3) * t + g.f * 2) > -0.3;
        const ali = plana ? 0.45 + 0.08 * Math.sin(w(170) * t + g.f) : Math.sin(w(g.battito * 30) * t + g.f);
        _q.setFromEuler(eul.set(0, yaw, -0.28 * Math.sign(g.k), 'YXZ'));
        gab.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(g.dim, g.dim * ali, g.dim)));
      });
      gab.instanceMatrix.needsUpdate = true;
      const a = w(14) * t, b = w(23) * t;
      const cx = -10 + Math.cos(a) * 36, cz = -120 + Math.sin(b) * 30, cy = 34 + Math.sin(w(9) * t) * 6;
      const vx = -Math.sin(a) * 36 * w(14), vz = Math.cos(b) * 30 * w(23);
      const yaw = Math.atan2(vx, vz);
      RS.forEach((r, i) => {
        const x = cx + r.dx + Math.sin(w(60 + i * 7) * t + r.f) * 3, y = cy + r.dy + Math.sin(w(80 + i * 5) * t + r.f) * 1.5, z = cz + r.dz + Math.cos(w(70 + i * 3) * t + r.f) * 3;
        const ali = Math.sin(w(1800 + i * 60) * t + r.f);
        _q.setFromEuler(eul.set(0, yaw + Math.sin(w(r.k2 * 20) * t + r.f) * 0.5, 0, 'YXZ'));
        ron.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(0.55, 0.55 * (0.3 + 0.7 * Math.abs(ali)), 0.4)));
      });
      ron.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- Fumo dei comignoli: sbuffi che salgono, si allargano e il vento di mare spinge verso destra; ogni sbuffo vive
// della sua età (che si riavvolge): niente stato ----
function tettiFumo(R, st, punti) {
  const N = 9;
  const n = punti.length * N;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aO = new Float32Array(n * 4);
  punti.forEach((p, j) => { for (let i = 0; i < N; i++) aO.set([p[0], p[1], p[2], i / N + j * 0.37], (j * N + i) * 4); });
  geo.setAttribute('aO', new THREE.InstancedBufferAttribute(aO, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo, tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      attribute vec4 aO;
      uniform float uTempo;
      varying vec2 vUv; varying float vEta, vSeme;
      ${GLSL_COMUNE}
      void main() {
        float eta = fract(uTempo * S(170.0) + aO.w);
        vEta = eta; vSeme = aO.w; vUv = uv;
        vec3 p = aO.xyz + vec3(eta * eta * 3.2 + sin(eta * 5.0 + aO.w * 9.0) * 0.2, eta * 2.6, eta * 0.9);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * (0.35 + eta * 1.6);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec2 vUv; varying float vEta, vSeme;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      void main() {
        vec2 q = vUv - 0.5;
        float nn = fbmT(vUv * 2.2 + vec2(vSeme * 7.0, -vEta * 2.0));
        float a = (1.0 - smoothstep(0.15, 0.5, length(q) + (nn - 0.5) * 0.35)) * smoothstep(0.0, 0.12, vEta) * (1.0 - smoothstep(0.45, 1.0, vEta)) * 0.42;
        if (a < 0.004) discard;
        vec3 c = mix(lin(vec3(0.86, 0.74, 0.78)), lin(vec3(1.0, 0.82, 0.62)), smoothstep(0.3, 0.7, nn + q.x));
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fumo'; m.renderOrder = 5; m.frustumCulled = false;
  return m;
}

// ---- Bagliori: il faro che lampeggia, il fanale verde del molo, i lampioni del porto e le lanterne della terrazza
// (quadrati additivi rivolti alla camera; il ritmo è nel tempo riavvolto) ----
function tettiBagliori(R, st, luci) {
  const n = luci.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aL = new Float32Array(n * 4), aT = new Float32Array(n * 4);
  const TIPI = { faro: [0, 9.0, '#fff0c8'], fanale: [1, 2.4, '#9affc0'], lampione: [2, 2.0, '#ffd08a'], lanterna: [3, 1.1, '#ffc078'] };
  luci.forEach((l, i) => {
    const [tipo, d, col] = TIPI[l.tipo];
    _c.set(col);
    aL.set([l.p[0], l.p[1], l.p[2], d], i * 4);
    aT.set([_c.r, _c.g, _c.b, tipo + hash(i + 0.5) * 0.5], i * 4);
  });
  geo.setAttribute('aL', new THREE.InstancedBufferAttribute(aL, 4));
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo },
    vertexShader: /* glsl */`
      attribute vec4 aL, aT;
      uniform float uTempo;
      varying vec2 vUv; varying vec3 vC; varying float vI;
      ${GLSL_COMUNE}
      void main() {
        float tipo = floor(aT.w), f = fract(aT.w) * 2.0;
        float I;
        if (tipo < 0.5) { float ph = fract(uTempo * S(200.0)); I = 0.25 + 1.4 * exp(-pow((ph - 0.1) / 0.05, 2.0)) + 0.9 * exp(-pow((ph - 0.3) / 0.05, 2.0)); }
        else if (tipo < 1.5) { float ph = fract(uTempo * S(300.0)); I = 0.15 + 1.0 * smoothstep(0.0, 0.03, ph) * (1.0 - smoothstep(0.25, 0.3, ph)); }
        else if (tipo < 2.5) I = 0.75 + 0.05 * sin(uTempo * W(2300.0) + f * 9.0);
        else I = 0.85 + 0.08 * sin(uTempo * W(4100.0) + f * 7.0) + 0.06 * sin(uTempo * W(2900.0) + f * 3.0);
        vI = I; vC = aT.rgb; vUv = uv;
        vec4 mv = viewMatrix * vec4(aL.xyz, 1.0);
        mv.xy += position.xy * aL.w * (0.8 + 0.2 * I);
        mv.z += aL.w * 0.4;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vC; varying float vI;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = (exp(-d * d * 7.0) * 0.6 + exp(-d * 18.0) * 0.6) * (1.0 - smoothstep(0.85, 1.0, d)) * vI;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vC * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'bagliori'; m.renderOrder = 6; m.frustumCulled = false;
  return m;
}

// ---- Veli di foschia sulla baia (come creaVeli, con scorrimenti periodici) ----
function tettiVeli(R, st, strati) {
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
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo, tRumore: { value: texturaRumore() } },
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
      uniform float uTempo;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      void main() {
        // lo scorrimento va dentro le coordinate del rumore, in giri interi della texture (8 unità) sul PERIODO:
        // fuori, moltiplicato per 0.55 o 1.6, al riavvolgimento del tempo farebbe un salto
        float x = vX * vDati.z + vDati.w * 17.0;
        float cima = vDati2.y + 0.3 * (fbmT(vec2(x * 0.55 + uTempo * S(8.0 * vDati.y), vDati.w * 3.1 + uTempo * S(16.0))) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.32, cima + 0.04, vUv.y);
        a *= 0.5 + 0.5 * fbmT2(vec2(x * 1.6 + uTempo * S(16.0 * vDati.y), vUv.y * 2.4 - uTempo * S(24.0) + vDati.w));
        a *= smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        if (vDati2.x > 0.0) a *= smoothstep(0.0, vDati2.x, vUv.y);
        a *= vDati.x;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColore, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'foschia'; m.renderOrder = 2; m.frustumCulled = false;
  return m;
}

// ---- Particelle periodiche (come in arene_cielo_giardino: velocità intere di scatole per periodo): petali di
// buganvillea che il vento porta dai lati, pulviscolo d'oro nella luce ----
function tettiParticelle(R, o) {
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
    uTempo: o.tempo, uOpacita: { value: o.opacita ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) },
    uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
    uLati: { value: o.lati ?? 0 },
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      attribute vec4 aSeme;
      uniform float uTempo, uOpacita, uLati;
      uniform vec3 uMin, uTaglia, uVel, uOscilla;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto, vLuce;
      ${GLSL_COMUNE}
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        vec3 k = floor(uVel * (1.0 + 2.0 * aSeme.yzw) + 0.5);
        vec3 p = uMin + aSeme.xyz * uTaglia + uTaglia * k * (uTempo / ${f1(PERIODO)});
        p += uOscilla * vec3(sin(uTempo * W(150.0 + floor(aSeme.y * 60.0)) + f), sin(uTempo * W(110.0 + floor(aSeme.z * 50.0)) + f * 1.7), sin(uTempo * W(90.0 + floor(aSeme.x * 40.0)) + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        vec3 b = smoothstep(vec3(0.0), vec3(0.06), q) * (1.0 - smoothstep(vec3(0.94), vec3(1.0), q));
        vAlfa = b.x * b.y * b.z * uOpacita * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec2 v = position.xy * s;
        #if FORMA == 1 || FORMA == 2
          float g = uTempo * W(200.0 + floor(aSeme.x * 200.0)) + f;
          float r = f + uTempo * W(60.0 + floor(aSeme.z * 80.0)) * (aSeme.y < 0.5 ? 1.0 : -1.0);
          v.x *= 0.25 + 0.75 * abs(cos(g));
          v = vec2(v.x * cos(r) - v.y * sin(r), v.x * sin(r) + v.y * cos(r));
          vLuce = 0.84 + 0.16 * cos(g);
        #elif FORMA == 3
          // scintilla: si accende e si spegne col suo ritmo (stella a quattro raggi quando è accesa)
          float tw = 0.5 + 0.5 * sin(uTempo * W(floor(20.0 + aSeme.y * 70.0)) + f * 3.0);
          tw = tw * tw * tw * tw * tw * tw;
          vLuce = 0.12 + 1.5 * tw;
          v *= 0.45 + 0.85 * tw;
        #else
          vLuce = 1.0;
        #endif
        // lontani dal centro dello schermo (mai sopra i lottatori) quando sono grandi e vicini
        if (uLati > 0.0) {
          vec4 cp = projectionMatrix * mv;
          vec2 nd = cp.xy / max(cp.w, 0.1);
          vAlfa *= uLati > 1.5 ? smoothstep(0.5, 0.78, abs(nd.x)) : max(smoothstep(0.35, 0.6, nd.y), smoothstep(0.55, 0.8, abs(nd.x)));
        }
        mv.xy += v;
        vAlfa *= smoothstep(1.5, 4.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto, vLuce;
      void main() {
        vec2 q = vUv - 0.5;
        float a;
        #if FORMA == 2
          float y = vUv.y;
          float larg = 0.42 * sqrt(max(0.0, sin(clamp(y, 0.0, 1.0) * 2.9)));
          a = 1.0 - smoothstep(larg * 0.8, larg, abs(q.x));
          a *= smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.95, 1.0, y));
        #elif FORMA == 3
          vec2 qq = abs(q) * 2.0;
          a = exp(-qq.y * 22.0) * (1.0 - qq.x) + exp(-qq.x * 22.0) * (1.0 - qq.y);
          a = a * 0.8 + exp(-dot(qq, qq) * 14.0);
          a *= 1.0 - smoothstep(0.85, 1.0, max(qq.x, qq.y));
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
  return mesh;
}

// ---- Alberi delle colline: pini a ombrello (tronco alto e chioma piatta, anche sul crinale contro il cielo), ulivi
// bassi nelle fasce, cipressi a gruppi; nei giardini lasciati tra le case e in alto sopra il paese ----
function alberiColline(C, ciuffi, lotti, giardini) {
  const rnd = casuale(8123);
  const libero = (x, z, r) => {
    if (Math.abs(x) < 27 && z > -31) return false;
    if (Math.hypot(x - TE.campanile[0] + 3, z - TE.campanile[1] + 3) < 12) return false;
    if (Math.hypot(x - TE.faro[0] - 1.5, z - TE.faro[1]) < 7.5) return false;
    if (x > 0 && z < TE.porto[2] + 2 && z > TE.porto[1] - 4 && Math.abs(x) - baia(z) < 11) return false;
    for (const l of lotti) if (Math.hypot(x - l.x, z - l.z) < Math.hypot(l.w, l.d) * 0.5 + r) return false;
    return true;
  };
  const tronco = (x, y, z, h, r0, r1, a, b, seme) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, 5, 1, true);
    g.translate(0, h / 2, 0);
    g.rotateZ(a); g.rotateY(b);
    g.translate(x, y, z);
    C.geo(g, null, '#6b5446', [18, seme, 0, 0]);
    return [x - h * Math.sin(a) * Math.cos(b), y + h * Math.cos(a), z + h * Math.sin(a) * Math.sin(b)];
  };
  // pino a ombrello: tronco piegato, due o tre rami grossi che si aprono a ventaglio, la chioma larga e piatta fatta di
  // nuvole di aghi in cima ai rami (più larga che alta)
  const pino = (x, y, z, s) => {
    const h = (5.2 + rnd() * 3.2) * s, rc = (3.6 + rnd() * 2.0) * s;
    const b = rnd() * PI * 2;
    const top = tronco(x, y - 0.3, z, h, 0.36 * s, 0.22 * s, (rnd() - 0.5) * 0.4, b, rnd());
    const nr = 2 + Math.floor(rnd() * 2);
    const cima = top[1] + 1.6 * s;
    ciuffi.push({ p: [top[0], cima + 0.5 * s, top[2]], d: rc * 1.05, n: [0, 1, 0.15], cella: 2.02, mov: 0.05 });
    for (let j = 0; j < nr; j++) {
      const f = b + (j / nr) * PI * 2 + rnd() * 0.9;
      const lr = rc * (0.45 + rnd() * 0.22);
      const fine = [top[0] + Math.cos(f) * lr, cima + (rnd() - 0.3) * 0.6 * s, top[2] + Math.sin(f) * lr * 0.85];
      asta(C, top, fine, 0.13 * s, 18, '#6b5446', [rnd(), 0, 0]);
      for (let k = 0; k < 3; k++) {
        const g = f + (k - 1) * 0.9 + rnd() * 0.4, rr = rc * (0.2 + rnd() * 0.32), dy = (rnd() - 0.45) * 0.8 * s;
        const P = [fine[0] + Math.cos(g) * rr, fine[1] + dy, fine[2] + Math.sin(g) * rr * 0.85];
        const ox = P[0] - top[0], oz = P[2] - top[2], ol = Math.hypot(ox, oz) + 1e-3;
        ciuffi.push({ p: P, d: rc * (0.78 + rnd() * 0.26), n: [ox / ol * 0.75, 0.75 + dy * 0.25, oz / ol * 0.75], cella: 2 + (dy < 0 ? 0.28 : 0.06), mov: 0.05 });
      }
    }
  };
  const ulivo = (x, y, z) => {
    const h = 1.3 + rnd() * 0.6;
    const top = tronco(x, y - 0.2, z, h, 0.2, 0.12, (rnd() - 0.5) * 0.5, rnd() * PI * 2, rnd());
    for (let j = 0; j < 3; j++) {
      const f = (j / 3) * PI * 2 + rnd(), rr = 0.7 + rnd() * 0.4;
      ciuffi.push({ p: [top[0] + Math.cos(f) * rr, top[1] + 0.5 + rnd() * 0.5, top[2] + Math.sin(f) * rr], d: 2.3 + rnd() * 0.7, n: [Math.cos(f), 0.6, Math.sin(f)], cella: 1 + 0.1 + rnd() * 0.1, mov: 0.04 });
    }
  };
  const gruppoCipressi = (x, y, z) => {
    const n = 2 + Math.floor(rnd() * 3);
    for (let j = 0; j < n; j++) {
      const xx = x + (rnd() - 0.5) * 4, zz = z + (rnd() - 0.5) * 4;
      cipresso(C, xx, quotaCollina(xx, zz) - 0.3, zz, 8 + rnd() * 5, 0.85 + rnd() * 0.35, rnd());
    }
  };
  let pini = 0, ulivi = 0, cipressi = 0;
  // i giardini tra le case
  for (const [x, z] of giardini) {
    const y = quotaCollina(x, z);
    if (y < TE.mare + 1 || !libero(x, z, 0)) continue;
    if (rnd() < 0.5) { pino(x, y, z, 1); pini++; } else { ulivo(x, y, z); ulivo(x + 3, quotaCollina(x + 3, z + 2), z + 2); ulivi += 2; }
  }
  // sparsi sulle colline: in alto i pini, in basso gli ulivi, qua e là i cipressi
  for (let i = 0; i < 1400 && (pini < 80 || ulivi < 90); i++) {
    const s = rnd() < 0.5 ? -1 : 1;
    const z = -32 - rnd() * 165;
    const off = 3 + Math.pow(rnd(), 0.8) * 80;
    const x = s * (baia(z) + off);
    if (Math.abs(x) > 168) continue;
    const y = quotaCollina(x, z);
    if (y < TE.mare + 1.2) continue;
    const alto = y > 15;
    if (alto && pini < 80 && rnd() < 0.75) { if (libero(x, z, 3)) { pino(x, y, z, 1.1); pini++; } continue; }
    if (!alto && rnd() < 0.1 && cipressi < 14) { if (libero(x, z, 3)) { gruppoCipressi(x, y, z); cipressi++; } continue; }
    if (!alto && ulivi < 90) { if (libero(x, z, 1.5)) { ulivo(x, y, z); ulivi++; } continue; }
    if (pini < 80 && libero(x, z, 3)) { pino(x, y, z, 0.95); pini++; }
  }
  // i cipressi attorno alla chiesa e lungo la salita verso il faro
  const [cx, cz] = TE.campanile;
  for (const [dx, dz] of [[-13, 2], [-12, -4], [5, -13], [8, -12]]) gruppoCipressi(cx + dx, 0, cz + dz);
  for (let k = 0; k < 4; k++) {
    const z = TE.faro[1] + 18 + k * 7, x = TE.faro[0] - 4 - k * 2.5;
    cipresso(C, x, quotaCollina(x, z) - 0.3, z, 7 + rnd() * 3, 0.8, rnd());
  }
}

// ---- I fianchi vicino alla terrazza (a specchio sui due lati): tre case strette che salgono sulla collina accanto
// alle case vicine; davanti alla casa alta un giardino di limoni dietro un muretto a secco a gradini, che continua
// come muro di sostegno fino alla prima casa; cipressi e macchia sul pendio ----
// (x a destra; lati: dove c'è posto tra le case vicine e il paese)
const FIANCHI = [
  { x0: 23.0, x1: 26.0, z0: -13.4, z1: -8.4, yaw: -0.1, sopra: 2, tipo: 'falde', muro: ['#f2e4c8', '#a9c6ee'], coppi: '#c4673f', seme: [0.312, 0.618], lati: [-1] },
  { x0: 23.0, x1: 26.2, z0: -20.0, z1: -14.4, yaw: -0.16, sopra: 2, tipo: 'padiglione', muro: ['#eba3b8', '#fbe3a4'], coppi: '#d27a4e', seme: [0.453, 0.774], lati: [-1, 1] },
  { x0: 16.4, x1: 21.6, z0: -26.4, z1: -20.6, yaw: -0.08, sopra: 2, tipo: 'falde', muro: ['#a8d8c2', '#f8c49a'], coppi: '#b85e3a', seme: [0.536, 0.891], lati: [-1, 1] },
];
const LIMONI_F = [[17.1, -8.9], [19.4, -10.5], [21.5, -8.4], [16.9, -10.9], [20.4, -11.0]];
function fianchi(C, ciuffi, fumo) {
  const rnd = casuale(6113);
  for (const s of [-1, 1]) {
    const k = s < 0 ? 0 : 1;
    for (const f of FIANCHI) {
      if (!f.lati.includes(s)) continue;
      const xc = s * (f.x0 + f.x1) / 2, zc = (f.z0 + f.z1) / 2, w = f.x1 - f.x0, d = f.z1 - f.z0;
      let qmin = 1e9, qmax = -1e9;
      for (const [x, z] of [[f.x0, f.z0], [f.x1, f.z0], [f.x0, f.z1], [f.x1, f.z1]]) {
        const q = quotaCollina(s * x, z);
        qmin = Math.min(qmin, q); qmax = Math.max(qmax, q);
      }
      const base = qmin - 0.6;
      casa(C, {
        x: xc, z: zc, yaw: s * f.yaw, w, d, base, piani: Math.ceil((qmax - base) / 3) + f.sopra, tipo: f.tipo,
        muro: f.muro[k], coppi: f.coppi, seme: f.seme[k], persiane: Math.floor(f.seme[k] * 5), dettaglio: 1, fumo, ciuffi,
      });
    }
    // il muretto a secco davanti al giardino (dietro la balaustra) e il muro di sostegno fino alla prima casa: a
    // gradini, ogni tratto col suo coronamento di lastre
    const I = (x, y, z) => [x, y, z];
    const tratti = 5, xa = 15.6, xb = s < 0 ? 26.2 : 25.3;
    for (let t = 0; t < tratti; t++) {
      const u0 = xa + ((xb - xa) * t) / tratti, u1 = xa + ((xb - xa) * (t + 1)) / tratti;
      let top = -1e9;
      for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 3) top = Math.max(top, quotaCollina(s * u, -7.4));
      top += 0.75;
      const [x0, x1] = s < 0 ? [-u1, -u0] : [u0, u1];
      scatola(C, I, x0 - 0.02, x1 + 0.02, -1.6, top, -6.95, -6.35, 5, '#cbb79c', [0.29, 3], 'fblr', false);
      scatola(C, I, x0 - 0.06, x1 + 0.06, top, top + 0.12, -7.02, -6.28, 5, '#e2d4bd', [0.29], 'fblrtu', false);
      // la macchia ai piedi del muro (dentro il giardino) e qualche ciuffo che scavalca
      if (rnd() < 0.8) ciuffi.push({ p: [s * (u0 + (u1 - u0) * (0.3 + rnd() * 0.4)), top + 0.25, -6.5], d: 0.8 + rnd() * 0.4, n: [-s * 0.3, 0.5, 1], cella: rnd() < 0.5 ? rnd() * 0.2 : 1 + rnd() * 0.2, mov: 0.04 });
    }
    // i limoni del giardino: tronco storto, chioma tonda di foglie lucide, i frutti
    for (const [lx, lz] of LIMONI_F) {
      const x = s * lx, z = lz, y = quotaCollina(x, z) - 0.2;
      const h = 1.3 + rnd() * 0.5;
      const g = new THREE.CylinderGeometry(0.07, 0.11, h, 5, 1, true);
      g.translate(0, h / 2, 0); g.rotateZ((rnd() - 0.5) * 0.3); g.translate(x, y, z);
      C.geo(g, null, '#6b5446', [18, rnd(), 0, 0]);
      const cy = y + h + 0.5;
      for (let j = 0; j < 7; j++) {
        const a = rnd() * PI * 2, r = 0.35 + rnd() * 0.5, yy = cy + (rnd() - 0.4) * 1.0;
        ciuffi.push({ p: [x + Math.cos(a) * r, yy, z + Math.sin(a) * r * 0.8], d: 1.05 + rnd() * 0.45, n: [Math.cos(a), (yy - cy) * 1.5 + 0.3, Math.sin(a) + 0.4], cella: 1 + rnd() * 0.22, mov: 0.03 });
      }
      for (let j = 0; j < 9; j++) {
        const a = -PI / 2 + (rnd() - 0.5) * 2.6, r = 0.65 + rnd() * 0.3, yy = cy - 0.4 + rnd() * 1.0;
        const lm = new THREE.IcosahedronGeometry(0.075, 1);
        lm.scale(1, 1.2, 1);
        lm.translate(x + Math.cos(a) * r * 0.9, yy, z - Math.sin(a) * r * 0.8 + 0.25);
        C.geo(lm, null, '#ffd43e', [8, 0.47, 0, 0]);
      }
    }
    // cipressi in coppia nell'angolo, contro le case che salgono
    const cip = s < 0 ? [[27.2, -7.6, 9.5], [27.9, -9.4, 7.5], [22.6, -24.4, 8.5]] : [[23.6, -8.0, 9.5], [24.4, -10.4, 7.5], [23.2, -12.8, 8.0], [22.6, -24.4, 8.5]];
    for (const [cx, cz, hh] of cip) {
      const x = s * cx;
      cipresso(C, x, quotaCollina(x, cz) - 0.3, cz, hh + rnd() * 1.5, 0.85, rnd());
    }
    // macchia sul pendio del giardino, tra i limoni e sotto la casa alta
    for (let j = 0; j < 9; j++) {
      const lx = 15.8 + rnd() * 6.4, lz = -7.6 - rnd() * 4.4;
      if (LIMONI_F.some(([a, b]) => Math.hypot(a - lx, b - lz) < 1.0)) continue;
      const x = s * lx;
      ciuffi.push({ p: [x, quotaCollina(x, lz) + 0.45, lz], d: 1.1 + rnd() * 0.6, n: [-s * 0.2, 0.7, 0.6], cella: 1 + 0.1 + rnd() * 0.15, mov: 0.03 });
    }
  }
}

// Un'asta a sezione quadrata da P0 a P1 (raggio r): pali, fili, aste.
function asta(C, P0, P1, r, parte, colore, dati = [0.5, 0, 0]) {
  const d = new THREE.Vector3(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]);
  const L = d.length();
  d.divideScalar(L);
  const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sd = new THREE.Vector3().crossVectors(d, up).normalize();
  const u2 = new THREE.Vector3().crossVectors(sd, d).normalize();
  const q = [[r, -r], [r, r], [-r, r], [-r, -r]];
  const pt = (P, [a, b]) => [P[0] + sd.x * a + u2.x * b, P[1] + sd.y * a + u2.y * b, P[2] + sd.z * a + u2.z * b];
  for (let k = 0; k < 4; k++) {
    const qa = q[k], qb = q[(k + 1) % 4];
    C.quad(pt(P0, qa), pt(P1, qa), pt(P1, qb), pt(P0, qb), [0, 0, L, 0, L, r * 2, 0, r * 2], colore, [parte, dati[0], dati[1], dati[2]]);
  }
}

// ---- I fili dei panni tra le case vicine: un gancio nel muro della casa alta, un palo sul terrazzino della bassa ----
const FILI = [
  {
    A: [-15.14, 6.2, -12.0], B: [-9.5, 5.95, -9.45], pancia: 0.26, palo: 3.9,
    panni: [
      { da: 0.07, a: 0.29, h: 1.15, colore: '#f7f2ea' }, { da: 0.33, a: 0.43, h: 0.7, colore: '#9fc2ec' },
      { da: 0.47, a: 0.56, h: 0.78, colore: '#f6d27c' }, { da: 0.6, a: 0.79, h: 1.0, colore: '#f2a6bc' },
      { da: 0.83, a: 0.91, h: 0.55, colore: '#a8d8c2' },
    ],
  },
  {
    A: [14.74, 4.0, -12.5], B: [9.7, 3.85, -9.7], pancia: 0.22, palo: 0.9,
    panni: [
      { da: 0.08, a: 0.31, h: 1.05, colore: '#f8f3ec' }, { da: 0.35, a: 0.45, h: 0.68, colore: '#f0937c' },
      { da: 0.49, a: 0.61, h: 0.72, colore: '#a9c6ee' }, { da: 0.65, a: 0.85, h: 0.95, colore: '#fbe3a4' },
    ],
  },
];
function filiEPali(C) {
  for (const f of FILI) {
    const n = 10;
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const P = [f.A[0] + (f.B[0] - f.A[0]) * t, f.A[1] + (f.B[1] - f.A[1]) * t - f.pancia * 4 * t * (1 - t), f.A[2] + (f.B[2] - f.A[2]) * t];
      if (prev) asta(C, prev, P, 0.014, 7, '#ece4d6');
      prev = P;
    }
    // il palo (con la traversina in cima) e il gancio nel muro
    asta(C, [f.B[0], f.palo, f.B[2]], [f.B[0], f.B[1] + 0.18, f.B[2]], 0.035, 6, '#4a4a52');
    asta(C, [f.B[0] - 0.3, f.B[1] + 0.05, f.B[2] - 0.12], [f.B[0] + 0.3, f.B[1] + 0.05, f.B[2] + 0.12], 0.022, 6, '#4a4a52');
    asta(C, [f.A[0] + (f.A[0] < 0 ? -0.06 : 0.06), f.A[1], f.A[2]], [f.A[0] + (f.A[0] < 0 ? 0.08 : -0.08), f.A[1], f.A[2]], 0.025, 6, '#3a3a40');
  }
}

// ---- Sui terrazzini delle case vicine: vasi di coccio coi gerani e le piante lungo il parapetto ----
function vasiTerrazzini(C, terrazzini, ciuffi) {
  const rnd = casuale(3301);
  const vaso = new THREE.LatheGeometry([[0.001, 0], [0.17, 0], [0.2, 0.04], [0.26, 0.36], [0.29, 0.39], [0.28, 0.42], [0.001, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
  for (const t of terrazzini) {
    const { v, y, i } = t;
    const lato = v.x0 < 0 ? -1 : 1;
    // lungo il parapetto verso la camera e lungo quello verso la baia
    const posti = [];
    for (let k = 0; k < 4; k++) posti.push([v.x0 + i + 0.45 + ((v.x1 - v.x0 - 2 * i - 0.9) * (k + 0.2 * rnd())) / 3.2, v.z1 - i - 0.42]);
    const xb = lato < 0 ? v.x1 - i - 0.42 : v.x0 + i + 0.42;
    for (let k = 0; k < 3; k++) posti.push([xb, v.z1 - i - 1.4 - k * 1.25]);
    for (const [x, z] of posti) {
      if (FILI.some((f) => Math.hypot(f.B[0] - x, f.B[2] - z) < 0.75)) continue;   // lì c'è il palo dei panni
      const s = 0.85 + rnd() * 0.4;
      const g = vaso.clone();
      g.scale(s, s, s);
      g.translate(x, y, z);
      C.geo(g, null, '#c56a42', [8, rnd(), 0, 0]);
      const fiori = rnd() < 0.6;
      ciuffi.push({ p: [x, y + 0.42 * s + 0.35, z], d: 0.85, n: [lato * -0.3, 0.6, 1], cella: fiori ? 3 : 1 + rnd() * 0.15, mov: 0.04 });
    }
  }
  vaso.dispose();
}

// =============================================================================================
// La costruzione dell'arena
// =============================================================================================
function costruisciTetti(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-tetti';
  gruppo.userData.bordo = TE.bordo;
  const agg = [];
  const tempo = { value: 0 };
  agg.push((dt, t) => { tempo.value = t % PERIODO; });
  const st = { tempo, barca: { value: new THREE.Vector4(0, -160, 0, 0) } };
  const L = caricatore(R, CARTELLA);

  // Luci per i lottatori: chiave calda da davanti a sinistra, controluce d'oro dal sole basso sul mare (a destra),
  // cielo lilla sopra, rimbalzo caldo del cotto da sotto.
  const luce = new THREE.DirectionalLight('#ffe2bc', 2.0);
  luce.position.set(-8, 7, 12);
  const contro = new THREE.DirectionalLight('#ffb070', 1.6);
  contro.position.set(8, 4.5, -13);
  const emisfero = new THREE.HemisphereLight('#b9a6e0', '#f0b090', 1.1);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#f6c4a0', 90, 600);

  // il fondale: cielo, la costa lontana dipinta, il mare, le colline
  const cielo = tettiCielo(R, L, st);
  gruppo.add(cielo.mesh);
  gruppo.add(creaArco(R, L.tex('tetti_costa.webp'), tempo, L.pronto, { r: TE.costa.r, y0: TE.costa.y0, y1: TE.costa.y1, nome: 'costa-lontana', ordine: -650, segmenti: 160 }));
  gruppo.add(tettiMare(R, L, st, cielo));
  gruppo.add(tettiColline(R, L, st, cielo));

  // il paese: case a gradoni, il campanile con la chiesa, il faro, il porticciolo, gli alberi
  const mat = materialePaese(R, L, st, cielo);
  const outP = { ciuffi: [], luci: [], finestre: [] };
  const Cp = new Costruttore();
  const { lotti, giardini } = lottiPaese();
  const fumoPaese = [];
  for (const l of lotti) casa(Cp, { ...l, dettaglio: l.dist < 80 ? 1 : 0, fumo: fumoPaese, ciuffi: outP.ciuffi });
  campanile(Cp, outP);
  faroCapo(Cp, outP);
  porto(Cp, outP);
  alberiColline(Cp, outP.ciuffi, lotti, giardini);
  fianchi(Cp, outP.ciuffi, fumoPaese);
  const paese = new THREE.Mesh(Cp.geometria(R), mat);
  paese.name = 'paese'; paese.renderOrder = -1100; paese.frustumCulled = false;
  gruppo.add(paese);

  // davanti: le case vicine, la balaustra, i fili dei panni, i vasi
  const outV = { ciuffi: [], luci: [], finestre: [], terrazzini: [], balconi: [], fumo: [] };
  const Cv = new Costruttore();
  caseVicine(Cv, outV);
  balaustra(Cv, outV);
  filiEPali(Cv);
  vasiTerrazzini(Cv, outV.terrazzini, outV.ciuffi);
  const vicine = new THREE.Mesh(Cv.geometria(R), mat);
  vicine.name = 'case-vicine'; vicine.renderOrder = -1200; vicine.frustumCulled = false;
  gruppo.add(vicine);

  gruppo.add(tettiPavimento(R, L, st, cielo));
  gruppo.add(tettiChiome(R, L, st, cielo, outV.ciuffi, 'chiome-vicine'));
  gruppo.add(tettiChiome(R, L, st, cielo, outP.ciuffi, 'chiome-paese'));
  gruppo.add(tettiPanni(R, st, FILI));

  // le barche
  const barche = tettiBarche(R, L, st, cielo);
  gruppo.add(barche);
  agg.push((dt, t) => barche.userData.aggiorna(t % PERIODO));

  // gabbiani e rondoni
  const uccelli = tettiUccelli(R);
  gruppo.add(...uccelli.mesh);
  agg.push((dt, t) => uccelli.aggiorna(t % PERIODO));

  // il fumo di pochi comignoli (i due vicini e quattro del paese, sparsi)
  const scelti = fumoPaese.filter((p) => { const d = Math.hypot(p[0], p[2] - 12); return d > 40 && d < 130; })
    .map((p, i) => ({ p, h: hash(i * 7.7 + 1.3) })).sort((a, b) => a.h - b.h);
  const fumo = [...outV.fumo];
  for (const s of [-1, 1]) fumo.push(...scelti.filter((q) => Math.sign(q.p[0]) === s).slice(0, 2).map((q) => q.p));
  if (fumo.length) gruppo.add(tettiFumo(R, st, fumo));

  // le luci: il faro, il fanale del molo, i lampioni del porto, le lanterne della terrazza
  gruppo.add(tettiBagliori(R, st, [...outP.luci, ...outV.luci]));

  // la foschia sulla baia e sui promontori lontani
  gruppo.add(tettiVeli(R, st, [
    { x: 0, y: TE.mare - 1, z: -232, w: 330, h: 24, alfa: 0.42, colore: '#fbcdb4', vel: 2, scala: 0.018, seme: 0.13, cima: 0.42 },
    { x: -62, y: TE.mare - 1, z: -150, w: 120, h: 14, alfa: 0.3, colore: '#f3bfc6', vel: 3, scala: 0.035, seme: 0.47, cima: 0.4, ry: 0.5 },
    { x: 66, y: TE.mare - 1, z: -165, w: 120, h: 14, alfa: 0.3, colore: '#f8c8b4', vel: 3, scala: 0.035, seme: 0.71, cima: 0.4, ry: -0.5 },
  ]));

  // petali di buganvillea che il vento porta dai lati e pulviscolo d'oro nella luce
  gruppo.add(tettiParticelle(R, {
    nome: 'petali', n: 70, seme: 61, tempo, forma: 2, lati: 2,
    min: [-24, 0.2, -9], taglia: [48, 6.5, 13], dim: [0.07, 0.12], vel: [3, 0, 1], oscilla: [0.5, 0.45, 0.4],
    colore: '#d8327e', colore2: '#f46aa8', opacita: 0.95, ordine: 4,
  }));
  gruppo.add(tettiParticelle(R, {
    nome: 'pulviscolo', n: 160, seme: 77, tempo, forma: 0, lati: 1, additivo: true,
    min: [-34, -2, -44], taglia: [68, 16, 38], dim: [0.05, 0.11], vel: [1, 0, 0], oscilla: [0.6, 0.45, 0.5],
    colore: '#ffd8a0', colore2: '#ffb27a', opacita: 0.55, ordine: 4,
  }));

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 4401, detriti: ['#ffb27a', '#ff8f8a', '#f7d9b0', '#c96f9e', '#fff1d6', '#e07a52'], polvere: ['#ffe2c6', '#d99a8c'] },
  };
}

// =============================================================================================
// SALINE DI CRISTALLO
// Una distesa di sale sotto il sole caldo del primo pomeriggio, di lato a sinistra (le ombre portate cadono verso
// destra, lunghe e azzurre). Sotto i piedi la crosta vera: celle a poligoni coi bordi rialzati, il fianco al sole
// bianco e quello in ombra grigio caldo (l'azzurro solo nelle ombre portate), il centro crema-rosato, il luccichio dei
// granelli, il sale bagnato e grigio sulle rive; lontano le creste si fanno sottili e basse, quasi lisce
// all'orizzonte. Pozze grandi a specchio (cielo, nuvole, cristalli e fenicotteri capovolti: le cose specchiate stanno sotto la
// crosta e si vedono dai buchi delle pozze), una rosa coi fenicotteri. Grappoli di cristalli viola e indaco con la luce
// dentro, il più grande vicino alla camera a fare da cornice, fino all'orizzonte; i segni del lavoro: i mucchi di sale, la passerella di assi, la carriola, i
// paletti con la corda, le vasche rettangolari, il casotto e il vecchio mulino a vento. I fenicotteri nella pozza
// rosa. Monti lontani nella foschia chiara col miraggio al piede, cumuli bianchi e cirri.
// Animazioni: nuvole, pale del mulino, fenicotteri che mangiano e camminano, increspature delle pozze, luce dei
// cristalli che respira e scintille sulle facce, tremolio del caldo sui monti, granelli che luccicano, pulviscolo
// e polvere di sale nel vento, veli di foschia sulla piana.
// =============================================================================================
const SA = {
  sole: [-95, 36],                            // yaw, elevazione del sole (SA_SOLE in pittura.py)
  monti: { r: 420, y0: -6, y1: 66 },          // l'arco dei monti (SA_MONTI in pittura.py)
  mulino: [61, -124],                         // il vecchio mulino delle saline (a destra, lontano)
};
const DIR_SOLE_SA = dirDa(SA.sole[0], SA.sole[1]);
const OMBRA_SA = new THREE.Vector2(-DIR_SOLE_SA.x, -DIR_SOLE_SA.z).normalize();       // verso cui cadono le ombre
const LUNGA_SA = 1 / Math.tan(SA.sole[1] * GR);                                          // ombra per metro d'altezza

// La luce del mezzogiorno (in lineare): sole bianco caldo, cielo azzurro (le ombre vengono azzurre-lilla), e il sale
// bianco che rimbalza la luce da sotto (le facce in basso e di lato non sono mai scure). 'sole' spegne il sole
// all'ombra delle nuvole. La foschia prende il colore del cielo dipinto appena sopra l'orizzonte, dove si guarda.
const GLSL_LUCE_SA = /* glsl */`
  const vec3 L_SA = ${v3(DIR_SOLE_SA)};
  const vec3 SOLE_SA = vec3(1.0, 0.831, 0.571);             // lin(1.0, 0.92, 0.78): sole caldo
  const vec3 CIELO_SA = vec3(0.349, 0.485, 0.956);          // lin(0.62, 0.72, 0.98): le ombre vengono azzurre
  vec3 luceSale(vec3 A, vec3 n, vec3 v, float ao, float sole) {
    float nl = dot(n, L_SA);
    vec3 c = A * SOLE_SA * 0.84 * clamp(nl * 0.9 + 0.1, 0.0, 1.0) * sole;
    c += A * CIELO_SA * (0.34 + 0.1 * n.y) * ao;
    c += A * lin(vec3(0.97, 0.95, 0.94)) * (max(-n.y, 0.0) * 0.4 + (1.0 - abs(n.y)) * 0.08) * ao;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * (1.0 - smoothstep(0.4, 0.9, n.y));
    c += lin(vec3(0.85, 0.9, 1.0)) * rim * 0.2 * ao;
    return c;
  }
  // la crosta piatta (la piana e i cumuli dei cristalli): la stessa luce, per farli combaciare. Il bianco pieno
  // arriva solo sulle creste girate verso il sole; il piano delle celle resta sotto (niente abbaglio). I fianchi
  // girati via dal sole scendono fino a un grigio caldo, crema scuro (la luce che rimbalza dal sale al sole tutto
  // intorno) e non oltre: un'ombra netta, da disegno, ma morbida di valore. L'azzurro resta alle ombre portate.
  const vec3 RIMBALZO_SA = vec3(0.52, 0.46, 0.4);
  vec3 luceCrosta(vec3 Al, vec3 n, float sole) {
    float nl = dot(n, L_SA);
    vec3 alSole = SOLE_SA * 1.25 * max(nl, 0.0) * sole + CIELO_SA * 0.25;
    vec3 inOmbra = mix(CIELO_SA * 0.25, RIMBALZO_SA, sole);
    return Al * mix(inOmbra, alSole, smoothstep(0.24, 0.46, nl));
  }`;
// Il colore dello specchio: tutto quello che si vede nelle pozze (il mondo capovolto sotto la crosta) perde un poco di
// luce e prende appena l'azzurro dell'acqua (uno specchio vero, non una piscina turchese)
const SPECCHIO_SA = 'vec3(0.448, 0.571, 0.745)';            // lin(0.70, 0.78, 0.88)
// L'ombra delle nuvole che passano sulla piana (0 sole, 1 ombra): macchie larghe e morbide (30-60 m) che scorrono
// col vento, periodiche sul PERIODO; all'ombra le cose prendono l'azzurro del cielo. Serve tRumore e uTempo.
const GLSL_NUVOLE_SA = /* glsl */`
  const vec3 OMBRA_NUV_SA = vec3(0.507, 0.604, 0.888);    // lin(0.74, 0.80, 0.95)
  float ombraNuvSa(vec2 p) {
    float n = texture2D(tRumore, p * 0.0042 + vec2(uTempo * S(9.0), uTempo * S(4.0))).r;
    return smoothstep(0.62, 0.72, n);
  }
  vec3 tintaNuvSa(float on) { return mix(vec3(1.0), OMBRA_NUV_SA, on); }`;
// La crosta di sale (la stessa nella piana e sui cumuli alla base dei cristalli): celle di Voronoi a 5-6 lati di
// grandezza diversa (1-2 m: la griglia si deforma piano) coi bordi rialzati in rilievo, bianchi e grumosi (larghi
// 13-38 cm, alti 4-20 cm, che cambiano lungo il bordo: la normale viene dal profilo del bordo, il fianco al sole
// bianco caldo e quello in ombra grigio caldo, netto); dentro le celle il sale crema-rosato, più scuro verso il centro; un solco
// fine sulla cresta, piastre di toni diversi (più rosa, più grigie, più chiare); vicino, i grumi fini. Allontanandosi
// (e dove le celle si fanno fitte sullo schermo) le creste si fanno più sottili e più basse; da lontano resta la media
// chiara. nA, nB, nC: rumore a p·0.00275, p·0.02, p·0.25; vis: 1 vicino, 0 dove il disegno si spegne; calma:
// sotto i lottatori il disegno è più tenue. Serve GLSL_COMUNE (h12) e le derivate.
const GLSL_CROSTA_SA = /* glsl */`
  // senza seni (costa poco: la crosta lo chiama 18 volte per pixel)
  vec2 h22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  vec3 salePiana(vec3 nA, vec3 nB) {
    // il sale fra i bordi: crema appena rosato; chiazze larghe più rosa, color sabbia, o grigie e fredde
    vec3 A = vec3(0.95, 0.915, 0.89);
    A = mix(A, vec3(0.96, 0.88, 0.87), smoothstep(0.55, 0.8, nA.g) * 0.7);
    A = mix(A, vec3(0.95, 0.9, 0.8), smoothstep(0.6, 0.85, nA.b) * 0.6);
    A = mix(A, vec3(0.88, 0.89, 0.92), smoothstep(0.35, 0.75, nA.r) * 0.45);
    return A * (0.94 + 0.08 * nB.b);
  }
  void crostaSa(vec2 p, vec3 nB, vec3 nC, vec3 nD, float vis, float calma, out vec3 n, out float bordo, out float solco, out float tono, out float dentro) {
    n = vec3(0.0, 1.0, 0.0); bordo = 0.0; solco = 0.0; tono = 0.5; dentro = 0.0;
    // quanto è grande un pixel sulla piana: di traverso al bordo (aa, per l'orlo) e in media (aaI, per il resto).
    // Dalle derivate di p, non della distanza dal bordo: quella salta dove cambia la seconda cella più vicina, e
    // farebbe righe di puntini dentro le celle.
    vec2 dpx = dFdx(p), dpy = dFdy(p);
    float aaI = 0.5 * (length(dpx) + length(dpy)) + 1e-4;
    if (vis <= 0.0) return;
    vec2 q = p / 1.5 + (nB.rg - 0.5) * 1.7;
    vec2 cel = floor(q), fq = fract(q);
    // la cella più vicina e la seconda (senza salti nel codice: costa meno)...
    float d1 = 8.0, d2 = 8.0;
    vec2 r1 = vec2(0.0), r2 = vec2(1.0), g1 = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 rr = g + h22(cel + g) * 0.86 + 0.07 - fq;
      float dd = dot(rr, rr);
      float s1 = step(dd, d1), s2 = step(dd, d2) * (1.0 - s1);
      d2 = mix(mix(d2, dd, s2), d1, s1); r2 = mix(mix(r2, rr, s2), r1, s1);
      d1 = mix(d1, dd, s1); r1 = mix(r1, rr, s1); g1 = mix(g1, g, s1);
    }
    vec2 dmin = r2 - r1;
    float bm = dot(r1 + 0.5 * dmin, normalize(dmin));
    // ...e vicino la distanza vera dal bordo: il lato più vicino fra tutti quelli della cella (con la sola seconda
    // cella il bordo salta vicino ai vertici e sulle creste si vedono gradini; lontano non si vede)
    if (aaI < 0.07) {
      bm = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = g1 + vec2(float(i), float(j));
        vec2 dr = g + h22(cel + g) * 0.86 + 0.07 - fq - r1;
        float l2 = dot(dr, dr);
        float dd = dot(r1 + 0.5 * dr, dr) * inversesqrt(max(l2, 1e-6)) + step(l2, 1e-5) * 8.0;
        float s = step(dd, bm);
        bm = mix(bm, dd, s); dmin = mix(dmin, dr, s);
      }
    }
    vec2 dir = normalize(dmin);
    bm *= 1.5;                                                 // distanza dal bordo della cella (m)
    vec2 id = cel + g1;
    float aa = abs(dot(dir, dpx)) + abs(dot(dir, dpy)) + 1e-4;
    float grumo = smoothstep(0.25, 0.75, nC.r);
    // la cresta cambia larghezza e altezza lungo il bordo, senza salti (rumore continuo, non un numero per lato)
    float lato = clamp(nB.r * 0.7 + nC.g * 0.6 - 0.15, 0.0, 1.0);
    // lontano, o dove le celle si fanno fitte sullo schermo, le creste si fanno sottili e basse (quasi lisce verso
    // l'orizzonte: niente rete di vene); vicino alla camera restano in rilievo
    float piano = max(smoothstep(6.0, 24.0, length(vec3(p.x, 0.0, p.y) - cameraPosition)), smoothstep(0.018, 0.07, aaI));
    float w = (0.17 + 0.1 * nB.g + 0.08 * grumo) * mix(0.75, 1.3, lato) * mix(1.0, 0.45, piano);
    float hh = (0.07 + 0.07 * grumo) * mix(0.6, 1.4, lato) * mix(1.0, 0.45, piano);
    float t = clamp(bm / (w + aa), 0.0, 1.0);
    float forza = vis * mix(1.0, 0.42, calma) * (1.0 - smoothstep(0.07, 0.18, aa)) * mix(1.0, 0.15, piano);
    // profilo h = hh · (1 - smoothstep(t)): la cresta tonda sul confine, il fianco, piatto dentro la cella; più i
    // grumi fini (vicino)
    float vicino = 1.0 - smoothstep(0.015, 0.05, aaI);
    vec2 gr = dir * (6.0 * t * (1.0 - t) / (w + aa) * hh * forza);
    gr += ((nD.gb - 0.5) * 0.22 + (nC.gb - 0.5) * 0.08) * forza * vicino;
    n = normalize(vec3(-gr.x, 1.0, -gr.y));
    bordo = (1.0 - smoothstep(0.55, 0.95, t)) * forza * mix(0.75, 1.0, lato);
    solco = (1.0 - smoothstep(0.004, 0.012 + aa, bm)) * forza * (1.0 - smoothstep(0.02, 0.05, aa));
    // il tono della piastra sfuma verso la media sul confine (niente scalini fra una cella e l'altra)
    tono = mix(0.5, h12(id + 3.7), smoothstep(0.0, 0.1 + aa * 2.0, bm) * (1.0 - smoothstep(0.08, 0.3, aaI)));
    dentro = vis * mix(1.0, 0.5, calma) * (1.0 - smoothstep(0.06, 0.24, aaI))
           * (0.35 + 0.65 * smoothstep(0.22, 0.8, bm)) * (1.0 + 0.6 * vicino * (nC.b - 0.5));
  }
  // bagnato: 1 sulla riva delle pozze, 0 lontano (il sale umido è più grigio e scuro dentro le celle; i bordi, più
  // alti, restano asciutti)
  vec3 tonoCrosta(vec3 A, float bordo, float tono, float dentro, float vis, float bagnato) {
    float tt = (tono - 0.5) * vis;
    A *= 1.0 + tt * 0.1;
    A = mix(A, A * vec3(1.02, 0.94, 0.95), smoothstep(0.7, 0.95, tono) * vis * 0.35);   // piastre più rosa
    A = mix(A, A * vec3(0.96, 0.98, 1.01), smoothstep(0.3, 0.05, tono) * vis * 0.35);   // piastre più grigie
    // verso il centro della cella il sale è più scuro e crema-rosato
    A *= mix(vec3(1.0), vec3(0.95, 0.9, 0.875), dentro);
    // lontano (dove il disegno si spegne) resta la media fra i bordi bianchi e le celle: più chiara
    A = mix(A, mix(A, vec3(1.0), 0.2), 1.0 - vis);
    A = mix(A, A * vec3(0.6, 0.63, 0.68), bagnato * (1.0 - bordo * 0.75));
    return mix(A, vec3(1.0, 0.99, 0.975), bordo * (1.0 - bagnato * 0.3));
  }`;
const GLSL_FOSCHIA_SA = /* glsl */`
  vec3 orizzonteSa(vec3 dv) { return texture2D(tCielo, vec2(atan(dv.x, -dv.z) / TAU + 0.5, 12.6 / 90.0)).rgb; }
  vec3 foschiaSa(vec3 c, vec3 w, float da, float scala, float forza) {
    vec3 dv = w - cameraPosition;
    float f = (1.0 - exp(-max(length(dv) - da, 0.0) / scala)) * forza;
    return mix(c, orizzonteSa(dv), f * uPronto);
  }`;

// ---- Il cielo: tinta dipinta e la fascia delle nuvole che scorre piano; sotto l'orizzonte lo stesso cielo
// specchiato (si vede solo dai buchi delle pozze), un poco più scuro e più azzurro ----
function salineCielo(R, L, st) {
  const uni = {
    tCielo: { value: L.tex('saline_cielo.webp', { ripetiX: true, anisotropia: 1 }) },
    tNuvole: { value: L.tex('saline_nuvole.webp', { ripetiX: true, anisotropia: 1 }) },
    uPronto: L.pronto, uTempo: st.tempo,
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tNuvole;
      uniform float uPronto, uTempo;
      varying vec3 vDir;
      ${GLSL_COMUNE}
      ${GLSL_DITHER}
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z), yd = degrees(yaw);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        // sotto l'orizzonte (lo specchio delle pozze) il cielo è tirato in alto: le pozze, che da qui guardano a
        // 3-7 gradi sotto l'orizzonte, specchiano il cielo più blu e i cumuli invece della foschia bianca (un riflesso
        // finto: i cristalli e i monti specchiati restano al loro posto vero)
        float ea = el < 0.0 ? -el * 1.7 : el;
        vec3 c = texture2D(tCielo, vec2(yaw / TAU + 0.5, (ea + 12.0) / 90.0)).rgb;
        float vn = (ea + 2.0) / 48.0;
        if (vn < 1.0) {
          vec4 n = texture2D(tNuvole, vec2(yd / 120.0 + uTempo * S(3.0), vn));
          c = mix(c, n.rgb, n.a);
        }
        c *= mix(vec3(1.0), ${SPECCHIO_SA}, smoothstep(-0.2, -1.5, el));
        c = mix(lin(mix(vec3(0.95, 0.95, 0.99), vec3(0.45, 0.6, 0.9), smoothstep(-2.0, 40.0, ea))), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(R(new THREE.SphereGeometry(400, 48, 24)), mat);
  m.name = 'cielo'; m.renderOrder = -700; m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => { m.position.copy(cam.position); if (m.parent) m.parent.worldToLocal(m.position); m.updateMatrixWorld(); };
  return { mesh: m, tCielo: uni.tCielo.value };
}

// ---- I monti su un arco (come creaArco del KIT_DIPINTI, con un materiale suo): il caldo che tremola al piede (onde
// periodiche sul PERIODO), e la stessa fascia specchiata sotto la piana per le pozze (più scura, solo sotto y = 0) ----
function salineArco(R, mappa, st, pronto, o) {
  const n = o.segmenti ?? 160;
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
  const mesh = [];
  for (const sp of [1, -1]) {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { tMappa: { value: mappa }, uTempo: st.tempo, uPronto: pronto },
      defines: sp < 0 ? { SPECCHIO: 1 } : {},
      vertexShader: /* glsl */`
        varying vec2 vUv; varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tMappa;
        uniform float uTempo, uPronto;
        varying vec2 vUv; varying vec3 vW;
        ${GLSL_COMUNE}
        void main() {
          #ifdef SPECCHIO
            if (vW.y > 0.0) discard;
            float y = -vW.y;
          #else
            if (vW.y < -0.2) discard;             // sotto la piana: dai buchi delle pozze si vede lo specchio
            float y = vW.y;
          #endif
          vec2 uv = vUv;
          float k = 1.0 - smoothstep(1.5, 16.0, y);
          float ond = sin(uTempo * W(3700.0) + y * 2.6 + sin(vW.x * 0.05 + uTempo * W(530.0)) * 2.0)
                    + 0.5 * sin(uTempo * W(5900.0) - y * 4.7 + vW.x * 0.031);
          uv.x += ond * 0.00022 * k;
          uv.y += sin(uTempo * W(2300.0) + vW.x * 0.19) * 0.0035 * k;
          vec4 t = texture2D(tMappa, uv);
          float a = t.a * uPronto;
          if (a < 0.003) discard;
          vec3 c = t.rgb;
          #ifdef SPECCHIO
            c *= ${SPECCHIO_SA};
          #endif
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(geo, mat);
    if (sp < 0) m.scale.y = -1;
    m.name = sp > 0 ? o.nome : `${o.nome}-specchio`;
    m.renderOrder = sp > 0 ? o.ordine : o.ordine - 20;
    m.frustumCulled = false;
    mesh.push(m);
  }
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Le pozze: forma (blob o vasca rettangolare), tipo d'acqua (0 turchese, 1 rosa, 2 lilla), bordo bagnato (m).
// Mai davanti ai lottatori (niente pozze con z > -4 tra x -14 e 14: i lottatori non si specchiano).
// ---------------------------------------------------------------------------------------------
const POZZE = [
  // ai lati, davanti (si vedono dalle camere di lato)
  { x: -19.5, z: 2.6, rx: 2.8, rz: 1.6, rot: 0.3, tipo: 0, bagno: 1.0, umido: 2.6 },
  { x: 20.2, z: 1.2, rx: 2.4, rz: 1.4, rot: -0.4, tipo: 0, bagno: 0.9, umido: 2.4 },
  // le due grandi a specchio dietro il piano di lotta: cielo, nuvole e cristalli capovolti
  { x: 2.0, z: -22.5, rx: 10.0, rz: 5.0, rot: 0.05, tipo: 0, bagno: 1.7, umido: 4.5 },
  { x: 15.5, z: -38.0, rx: 8.5, rz: 6.5, rot: -0.25, tipo: 0, bagno: 1.7, umido: 4.5 },
  // la pozza rosa dei fenicotteri, a sinistra
  { x: -19.0, z: -30.0, rx: 8.5, rz: 5.0, rot: 0.25, tipo: 1, bagno: 1.7, umido: 4.5 },
  // il lago lilla in mezzo alla piana
  { x: 5.0, z: -68.0, rx: 14, rz: 8.0, rot: 0.05, tipo: 2, bagno: 2.0 },
  { x: -24.5, z: -50.5, rx: 8.4, rz: 3.4, rot: 0.18, tipo: 1, bagno: 1.4 },
  { x: -50, z: -86, rx: 10, rz: 4.0, rot: 0.3, tipo: 0, bagno: 1.4 },
  { x: -21, z: -126, rx: 13, rz: 5.0, rot: 0.1, tipo: 1, bagno: 1.2 },
  { x: -96, z: -114, rx: 14, rz: 5.0, rot: 0.42, tipo: 0, bagno: 1.2 },
  { x: 22, z: -158, rx: 17, rz: 6.0, rot: -0.1, tipo: 0, bagno: 1.4 },
  { x: -62, z: -196, rx: 21, rz: 7.0, rot: 0.2, tipo: 1, bagno: 1.6 },
  { x: 95, z: -88, rx: 10, rz: 3.6, rot: -0.5, tipo: 2, bagno: 1.0 },
  // le vasche delle saline davanti al mulino (rettangoli in fila, divisi da argini di sale)
  { x: 41.5, z: -95.5, rx: 6.2, rz: 3.4, rot: -0.36, tipo: 1, vasca: true, bagno: 0.6 },
  { x: 53.0, z: -99.8, rx: 5.6, rz: 3.4, rot: -0.36, tipo: 0, vasca: true, bagno: 0.6 },
  { x: 44.5, z: -103.8, rx: 6.2, rz: 3.2, rot: -0.36, tipo: 2, vasca: true, bagno: 0.6 },
  { x: 56.0, z: -108.2, rx: 5.6, rz: 3.2, rot: -0.36, tipo: 1, vasca: true, bagno: 0.6 },
];
// Il contorno di una pozza: [x, z] per n punti, in senso antiorario visto dall'alto (da +y)
function contornoPozza(p, i, n) {
  const rnd = casuale(9001 + i * 31);
  const arm = [];
  for (let k = 2; k <= 6; k++) arm.push([k, (0.14 / k) * (0.4 + rnd()) * (p.vasca ? 0.08 : 1), rnd() * 2 * PI]);
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const pts = [];
  for (let j = 0; j < n; j++) {
    const a = (j / n) * 2 * PI;
    let r = 1;
    if (p.vasca) { const e = 8; r = (Math.abs(Math.cos(a)) ** e + Math.abs(Math.sin(a)) ** e) ** (-1 / e); }
    for (const [k, amp, ph] of arm) r += amp * Math.cos(k * a + ph);
    const lx = Math.cos(a) * r * p.rx, lz = -Math.sin(a) * r * p.rz;
    pts.push([p.x + lx * c - lz * s, p.z + lx * s + lz * c]);
  }
  return pts;
}

// ---- La crosta di sale: un piano grande coi buchi delle pozze (dai buchi si vede il mondo specchiato che sta sotto).
// Celle di Voronoi da 1,6 m coi bordi rialzati (la normale viene dal profilo del bordo: un fianco al sole, bianco,
// l'altro in un'ombra grigio calda; lontano le creste si fanno sottili e basse), un solco fine sulla cresta, piastre di toni appena diversi, chiazze larghe più fredde o rosate; i
// granelli che luccicano vicino alla camera; lontano la crosta specchia un poco il cielo (radente) e sfuma nella
// foschia chiara dell'orizzonte. Sotto i lottatori il disegno è più calmo. ----
function pianoConBuchi(contorno, buchi) {
  const v2 = (p) => new THREE.Vector2(p[0], p[1]);
  const C = contorno.map(v2), B = buchi.map((b) => b.map(v2));
  const facce = THREE.ShapeUtils.triangulateShape(C, B);
  const tutti = [...contorno, ...buchi.flat()];
  const pos = [], idx = [];
  for (const p of tutti) pos.push(p[0], 0, p[1]);
  for (const [a, b, c] of facce) {
    const [A, Bp, Cp] = [tutti[a], tutti[b], tutti[c]];
    const ny = (Bp[1] - A[1]) * (Cp[0] - A[0]) - (Bp[0] - A[0]) * (Cp[1] - A[1]);
    if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  }
  return { pos, idx };
}

// La mappa del bagnato attorno alle pozze (1 sulla riva, 0 lontano): distanza dal contorno di ogni pozza, larga
// quanto il suo 'bagno' (2-4 m), su una griglia da 0,5 m attorno al piano di lotta e alla piana di mezzo. Fuori
// dalla griglia (le pozze lontanissime) non serve: lì il disegno della crosta è già spento.
const UMIDO_SA = { x0: -64, z0: -136, passo: 0.5, nx: 256, nz: 320 };
function mappaUmido(R, pozze) {
  const { x0, z0, passo, nx, nz } = UMIDO_SA;
  const val = new Float32Array(nx * nz);
  for (const p of pozze) {
    const Q = p.contorno, n = Q.length, Wd = p.umido ?? 1.7 * p.bagno;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of Q) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); }
    const i0 = Math.max(0, Math.floor((a0 - Wd - x0) / passo)), i1 = Math.min(nx - 1, Math.ceil((a1 + Wd - x0) / passo));
    const j0 = Math.max(0, Math.floor((b0 - Wd - z0) / passo)), j1 = Math.min(nz - 1, Math.ceil((b1 + Wd - z0) / passo));
    for (let j = j0; j <= j1; j++) {
      const z = z0 + (j + 0.5) * passo;
      for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * passo;
        let d2 = Infinity;
        for (let k = 0; k < n; k++) {
          const [ax, az] = Q[k], [bx, bz] = Q[(k + 1) % n];
          const vx = bx - ax, vz = bz - az;
          const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz + 1e-9), 0, 1);
          const dx = x - ax - vx * t, dz = z - az - vz * t;
          d2 = Math.min(d2, dx * dx + dz * dz);
        }
        const u = 1 - Math.sqrt(d2) / Wd;
        if (u > 0) val[j * nx + i] = Math.max(val[j * nx + i], u * u * (3 - 2 * u));
      }
    }
  }
  const dati = new Uint8Array(nx * nz * 4);
  for (let i = 0; i < nx * nz; i++) { const b = Math.round(val[i] * 255); dati[i * 4] = b; dati[i * 4 + 1] = b; dati[i * 4 + 2] = b; dati[i * 4 + 3] = 255; }
  const t = R(new THREE.DataTexture(dati, nx, nz, THREE.RGBAFormat));
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

function salinePavimento(R, L, st, cielo, pozze) {
  const { pos, idx } = pianoConBuchi([[-700, 60], [700, 60], [700, -600], [-700, -600]], pozze.map((p) => p.contorno));
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const U = UMIDO_SA;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, tCielo: { value: cielo.tCielo }, uTempo: st.tempo, uPronto: L.pronto,
      tUmido: { value: mappaUmido(R, pozze) },
      uUmido: { value: new THREE.Vector4(U.x0, U.z0, 1 / (U.nx * U.passo), 1 / (U.nz * U.passo)) },
    },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tUmido;
      uniform vec4 uUmido;
      uniform float uTempo, uPronto;
      varying vec3 vW;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_FOSCHIA_SA}
      ${GLSL_LUCE_SA}
      ${GLSL_NUVOLE_SA}
      ${GLSL_CROSTA_SA}
      void main() {
        vec2 p = vW.xz;
        vec3 dv = vW - cameraPosition;
        float dist = length(dv);
        vec3 v = -dv / dist;
        vec3 nA = texture2D(tRumore, p * (0.022 * 0.125)).rgb;
        vec3 nB = texture2D(tRumore, p * (0.16 * 0.125)).rgb;
        vec3 nC = texture2D(tRumore, p * 0.25).rgb;
        vec3 nD = texture2D(tRumore, p * 1.1).rgb;            // i grumi fini e la grana (vicino)
        float calma = (1.0 - smoothstep(11.0, 16.0, abs(p.x))) * (1.0 - smoothstep(3.0, 7.5, abs(p.y)));
        float vis = 1.0 - smoothstep(32.0, 80.0, dist);
        // il sale bagnato attorno alle pozze, col bordo irregolare
        float bag = texture2D(tUmido, (p - uUmido.xy) * uUmido.zw).r;
        bag = smoothstep(0.08, 0.9, bag * (0.55 + 0.9 * nB.b));
        vec3 n; float bordo, solco, tono, dentro;
        crostaSa(p, nB, nC, nD, vis, calma, n, bordo, solco, tono, dentro);
        vec3 A = tonoCrosta(salePiana(nA, nB), bordo, tono, dentro, vis, bag);
        // vicino, la grana del sale (granelli di pochi centimetri, più chiari e più scuri)
        A *= 1.0 + (nD.r - 0.5) * 0.16 * (1.0 - smoothstep(5.0, 20.0, dist)) * (1.0 - bordo * 0.6);
        // l'ombra delle nuvole che passano (sotto i lottatori più leggera)
        float on = ombraNuvSa(p) * mix(1.0, 0.5, calma);
        vec3 c = luceCrosta(lin(A), n, 1.0) * tintaNuvSa(on);
        c = mix(c, c * lin(vec3(0.72, 0.68, 0.64)), solco * 0.45);
        // vicino alla camera la crosta è più scura e più calda (la profondità: lontano si schiarisce nella foschia);
        // il fianco delle creste girato al sole resta bianco
        float lume = bordo * smoothstep(0.62, 0.8, dot(n, L_SA));
        c *= mix(vec3(1.0), lin(vec3(0.93, 0.9, 0.89)), (1.0 - smoothstep(5.0, 34.0, dist)) * (1.0 - lume));
        // granelli che luccicano (vicino, di più sui bordi e sul bagnato): ognuno col suo ritmo
        if (dist < 30.0 && on < 0.5) {
          vec2 gq = p * 22.0;
          vec2 gc = floor(gq);
          float hs = h12(gc + 0.5);
          if (hs > 0.987) {
            vec2 o = h22(gc + 3.1) * 0.6 + 0.2;
            float dd = length(fract(gq) - o);
            float tw = 0.5 + 0.5 * sin(uTempo * W(floor(200.0 + hs * 2600.0)) + hs * 400.0 + dot(v, vec3(37.0, 19.0, 23.0)));
            tw = tw * tw * tw;
            float sz = 0.16 + fwidth(gq.x) * 0.7;
            vec3 gcol = mix(vec3(1.0, 0.98, 0.94), vec3(0.86, 0.93, 1.0), step(0.9935, hs));
            c += lin(gcol) * (1.0 - smoothstep(0.0, sz, dd)) * tw * 1.7 * (1.0 - smoothstep(16.0, 30.0, dist)) * (1.0 - calma * 0.4) * (1.0 - on * 2.0) * (0.35 + bordo + bag * 0.6);
          }
        }
        // radente la crosta specchia un poco il cielo; il sale bagnato (fra i bordi) di più
        float fres = pow(1.0 - max(v.y, 0.0), 5.0);
        float elr = degrees(asin(clamp(v.y, 0.0, 1.0)));
        vec3 rif = texture2D(tCielo, vec2(atan(-v.x, v.z) / TAU + 0.5, (elr + 12.0) / 90.0)).rgb;
        c = mix(c, rif * 0.85, fres * (0.24 + 0.12 * bag * (1.0 - bordo)) * uPronto);
        if (dist > 30.0) c = foschiaSa(c, vW, 30.0, 250.0, 0.9);    // (più vicino la foschia è zero)
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'crosta'; m.renderOrder = -1300; m.frustumCulled = false;
  return m;
}

// ---- Le pozze: un ventaglio per pozza (anelli dal centro alla riva, poi l'orlo di sale fuori dalla riva).
// L'acqua è un velo sopra il mondo specchiato: dall'alto si vede il fondo (turchese, rosa o lilla, più chiaro dove è
// bassa), radente si vede lo specchio (Fresnel): nelle pozze turchesi quasi tutto specchio (cielo, nuvole, cristalli e
// fenicotteri capovolti), in quelle rosa di più il colore dell'acqua; increspature che scorrono, l'orlo di sale bianco
// sulla riva (il sale bagnato attorno lo fa la crosta) ----
function salinePozze(R, L, st, cielo, pozze) {
  const pos = [], dati = [], idx = [];
  const ANELLI = [0.45, 0.75, 0.9, 0.97, 1.0];
  pozze.forEach((p, i) => {
    const Q = p.contorno, n = Q.length;
    // normali verso fuori del contorno
    const N = Q.map((q, j) => {
      const a = Q[(j + n - 1) % n], b = Q[(j + 1) % n];
      let nx = b[1] - a[1], nz = -(b[0] - a[0]);
      const l = Math.hypot(nx, nz) || 1;
      nx /= l; nz /= l;
      if (nx * (q[0] - p.x) + nz * (q[1] - p.z) < 0) { nx = -nx; nz = -nz; }
      return [nx, nz];
    });
    const base = pos.length / 3;
    pos.push(p.x, 0.012, p.z);
    dati.push(0, p.tipo, (i * 0.618) % 1, 0);
    const anelli = [...ANELLI.map((f) => ({ f, d: 0 })), { f: 2, d: 0.35 + p.bagno * 0.1 }];
    for (const a of anelli) {
      for (let j = 0; j < n; j++) {
        const q = Q[j];
        const x = a.d ? q[0] + N[j][0] * a.d : p.x + (q[0] - p.x) * a.f;
        const z = a.d ? q[1] + N[j][1] * a.d : p.z + (q[1] - p.z) * a.f;
        pos.push(x, 0.012, z);
        dati.push(a.f, p.tipo, (i * 0.618) % 1, 0);
      }
    }
    const giusto = (a, b, c) => {
      const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], cx = pos[c * 3], cz = pos[c * 3 + 2];
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (let j = 0; j < n; j++) giusto(base, base + 1 + j, base + 1 + ((j + 1) % n));
    for (let k = 0; k < anelli.length - 1; k++) {
      const r0 = base + 1 + k * n, r1 = r0 + n;
      for (let j = 0; j < n; j++) {
        const j1 = (j + 1) % n;
        giusto(r0 + j, r0 + j1, r1 + j1);
        giusto(r0 + j, r1 + j1, r1 + j);
      }
    }
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aP', new THREE.Float32BufferAttribute(dati, 4));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, tCielo: { value: cielo.tCielo }, uTempo: st.tempo, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aP;
      varying vec3 vW; varying vec4 vP;
      void main() { vP = aP; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo;
      uniform float uTempo, uPronto;
      varying vec3 vW; varying vec4 vP;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      ${GLSL_FOSCHIA_SA}
      ${GLSL_NUVOLE_SA}
      void main() {
        float f = vP.x;
        vec3 dv = vW - cameraPosition;
        float dist = length(dv);
        vec3 v = -dv / dist;
        vec2 sc = vec2(uTempo * S(24.0), uTempo * S(-17.0)) * 8.0;
        vec3 nA = texture2D(tRumore, vW.xz * (0.55 * 0.125) + sc).rgb;
        vec3 nB = texture2D(tRumore, vW.xz * (1.9 * 0.125) - sc * 1.25 + vP.z).rgb;   // giri interi sul PERIODO
        vec3 fondo, chiaro;
        float tetto, base;                         // quanto specchio al massimo, e quanto anche guardando dall'alto
        if (vP.y < 0.5) { fondo = vec3(0.04, 0.4, 0.54); chiaro = vec3(0.28, 0.74, 0.78); tetto = 0.86; base = 0.32; }
        else if (vP.y < 1.5) { fondo = vec3(0.93, 0.36, 0.56); chiaro = vec3(1.0, 0.66, 0.78); tetto = 0.46; base = 0.1; }
        else { fondo = vec3(0.46, 0.4, 0.88); chiaro = vec3(0.76, 0.72, 1.0); tetto = 0.74; base = 0.22; }
        vec3 c; float a;
        if (f < 1.0) {
          float basso = smoothstep(0.6, 1.0, f);
          c = lin(mix(fondo, chiaro, basso)) * (0.86 + 0.24 * nB.b);
          float F = 0.02 + 0.98 * pow(1.0 - max(v.y, 0.0), 5.0);
          float spe = clamp(F * 1.4 + base, 0.0, tetto) * (1.0 - basso * 0.3);
          a = 1.0 - spe;
          // increspature: righe più chiare che scorrono col vento (rompono appena lo specchio)
          float inc = smoothstep(0.62, 0.76, nA.r * 0.6 + nB.g * 0.4);
          c = mix(c, lin(vec3(0.96, 0.98, 1.0)), inc * 0.35);
          a = max(a, inc * 0.28);
          // l'orlo di sale sulla riva
          float orlo = smoothstep(0.95, 0.997, f + (nB.r - 0.5) * 0.04);
          c = mix(c, lin(vec3(1.0, 0.995, 0.98)), orlo * 0.9);
          a = max(a, orlo * 0.9);
        } else {
          // fuori dalla riva: l'orlo di sale bianco che si perde nella crosta bagnata
          float t = f - 1.0;
          c = lin(vec3(1.0, 0.995, 0.98));
          a = (1.0 - smoothstep(0.05, 0.85, t + (nB.r - 0.5) * 0.6)) * 0.85;
        }
        // all'ombra delle nuvole il fondo e la riva si scuriscono (lo specchio del cielo no)
        c *= tintaNuvSa(ombraNuvSa(vW.xz));
        c = foschiaSa(c, vW, 30.0, 250.0, 0.9);
        a *= mix(1.0, 0.55, smoothstep(150.0, 420.0, dist)) * uPronto;
        if (a < 0.003) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'pozze'; m.renderOrder = -600; m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Cristalli: grappoli di prismi a sei facce con la punta a piramide, irregolari (raggi diversi, punta spostata),
// sfaccettati (normali per faccia). Il più alto quasi dritto, gli altri inclinati verso fuori. Ogni grappolo nasce da
// un cumulo di sale. Tutto in una geometria, più la copia specchiata sotto la piana (per le pozze).
// aDati: specchio (1 / -1), fase della luce, punta (0 fianco / 1 punta), luce interna (+2 nel grappolo della cornice).
// ---------------------------------------------------------------------------------------------
const TINTE_CRI = ['#5470ff', '#7a5cff', '#a252ff', '#c45cf0', '#4a8cff'];
// x, z, altezza della punta più alta, quanti, tinta, seme[, cornice]
const GRAPPOLI = [
  // all'orizzonte
  [-72, -152, 38, 13, 0, 11], [52, -182, 44, 14, 2, 12], [-20, -210, 30, 10, 1, 13], [124, -146, 32, 11, 3, 14],
  [-138, -180, 36, 12, 1, 15], [17, -246, 26, 9, 4, 16], [-205, -218, 40, 12, 2, 17], [192, -208, 34, 11, 0, 18],
  [-104, -255, 28, 9, 3, 19], [96, -262, 30, 9, 1, 20],
  // a metà
  [-37, -58, 12, 9, 1, 21], [-60, -98, 18, 10, 0, 22], [74, -76, 16, 9, 3, 23], [-20, -88, 7, 7, 4, 24],
  [31, -60, 6, 6, 2, 25], [-92, -62, 15, 9, 3, 26], [100, -112, 13, 8, 0, 27], [-12, -150, 10, 7, 2, 28],
  // vicini, ai lati
  [-28.5, -21.5, 5.0, 8, 0, 31], [27, -26, 6.5, 8, 2, 32], [17.5, -15.5, 3.6, 6, 3, 34],
  // la cornice: il grappolo grande vicino alla camera, a sinistra (più dettagliato, più cupo e saturo)
  [-14.6, -9.8, 8.0, 18, 1, 35, 1],
  // davanti, bassi e solo ai lati
  [-14.4, -4.2, 1.2, 5, 0, 41], [14.8, -3.4, 0.9, 4, 2, 42], [-16.8, 0.8, 0.7, 4, 4, 43], [16.4, 2.6, 0.6, 3, 1, 44],
];

function cristallo(C, b, asse, r, h, col, rnd, dati) {
  const nf = 6;
  const A = _v.set(...asse).normalize().clone();
  const U = new THREE.Vector3(0, 0, 1).cross(A);
  if (U.lengthSq() < 1e-4) U.set(1, 0, 0);
  U.normalize();
  const V = A.clone().cross(U).normalize();
  const spalla = h * (0.74 + 0.1 * rnd());
  const rot = rnd() * PI;
  const rad = Array.from({ length: nf }, () => r * (0.8 + 0.4 * rnd()));
  const P = (k, t, rr) => {
    const ang = rot + (k / nf) * 2 * PI, cx = Math.cos(ang), sx = Math.sin(ang);
    return [b[0] + A.x * t + (U.x * cx + V.x * sx) * rr, b[1] + A.y * t + (U.y * cx + V.y * sx) * rr, b[2] + A.z * t + (U.z * cx + V.z * sx) * rr];
  };
  const sp = (rnd() - 0.5) * r * 0.5, sp2 = (rnd() - 0.5) * r * 0.5;
  const apice = [b[0] + A.x * h + U.x * sp + V.x * sp2, b[1] + A.y * h + U.y * sp + V.y * sp2, b[2] + A.z * h + U.z * sp + V.z * sp2];
  const vs = spalla / h;
  for (let k = 0; k < nf; k++) {
    const k2 = (k + 1) % nf;
    const p0 = P(k, 0, rad[k] * 0.92), p1 = P(k2, 0, rad[k2] * 0.92), p2 = P(k2, spalla, rad[k2]), p3 = P(k, spalla, rad[k]);
    C.quad(p0, p1, p2, p3, [0, 0, 1, 0, 1, vs, 0, vs], col, [1, dati[0], 0, dati[1]]);
    C.tri(p3, p2, apice, [0, vs, 1, vs, 0.5, 1], col, [1, dati[0], 1, dati[1]]);
  }
}

// Il cristallo più fine (per il grappolo della cornice, che si vede da vicino): i sei spigoli smussati da una faccetta
// stretta (che prende la luce), la punta con le sue faccette; uv.x delle faccette vicino a 0 (lo shader le accende).
function cristalloFine(C, b, asse, r, h, col, rnd, dati) {
  const nf = 6;
  const A = _v.set(...asse).normalize().clone();
  const U = new THREE.Vector3(0, 0, 1).cross(A);
  if (U.lengthSq() < 1e-4) U.set(1, 0, 0);
  U.normalize();
  const V = A.clone().cross(U).normalize();
  const spalla = h * (0.72 + 0.1 * rnd());
  const rot = rnd() * PI;
  const rad = Array.from({ length: nf }, () => r * (0.8 + 0.4 * rnd()));
  const da = (PI / nf) * (0.14 + 0.1 * rnd());                 // mezza apertura della faccetta sullo spigolo
  const P = (ang, t, rr) => {
    const cx = Math.cos(ang), sx = Math.sin(ang);
    return [b[0] + A.x * t + (U.x * cx + V.x * sx) * rr, b[1] + A.y * t + (U.y * cx + V.y * sx) * rr, b[2] + A.z * t + (U.z * cx + V.z * sx) * rr];
  };
  const sp = (rnd() - 0.5) * r * 0.5, sp2 = (rnd() - 0.5) * r * 0.5;
  const apice = [b[0] + A.x * h + U.x * sp + V.x * sp2, b[1] + A.y * h + U.y * sp + V.y * sp2, b[2] + A.z * h + U.z * sp + V.z * sp2];
  const vs = spalla / h;
  const ang = (k) => rot + (k / nf) * 2 * PI;
  for (let k = 0; k < nf; k++) {
    const k2 = (k + 1) % nf;
    const rk = rad[k] * 0.97, rk2 = rad[k2] * 0.97;
    // la faccia grande, fra le due faccette
    const p0 = P(ang(k) + da, 0, rk * 0.92), p1 = P(ang(k + 1) - da, 0, rk2 * 0.92);
    const p2 = P(ang(k + 1) - da, spalla, rk2), p3 = P(ang(k) + da, spalla, rk);
    C.quad(p0, p1, p2, p3, [0, 0, 1, 0, 1, vs, 0, vs], col, [1, dati[0], 0, dati[1]]);
    C.tri(p3, p2, apice, [0, vs, 1, vs, 0.5, 1], col, [1, dati[0], 1, dati[1]]);
    // la faccetta sullo spigolo k2
    const q0 = P(ang(k + 1) - da, 0, rk2 * 0.92), q1 = P(ang(k + 1) + da, 0, rk2 * 0.92);
    const q2 = P(ang(k + 1) + da, spalla, rk2), q3 = P(ang(k + 1) - da, spalla, rk2);
    C.quad(q0, q1, q2, q3, [0, 0, 0.05, 0, 0.05, vs, 0, vs], col, [1, dati[0], 0, dati[1]]);
    C.tri(q3, q2, apice, [0, vs, 0.05, vs, 0.02, 1], col, [1, dati[0], 1, dati[1]]);
  }
}

// un grappolo: i cristalli nel Costruttore C, il cumulo di sale alla base in CS; out.cime: dove brillano. Il grappolo
// della cornice: cristalli fini, non si piegano verso la camera né verso il centro; ai piedi una druse di cristallini.
function grappolo(C, CS, g, out) {
  const [x, z, H, n, ti, seme, cornice = 0] = g;
  const rnd = casuale(seme * 7919);
  const t0 = new THREE.Color(TINTE_CRI[ti]), t1 = new THREE.Color(TINTE_CRI[(ti + 1) % 5]), t2 = new THREE.Color(TINTE_CRI[(ti + 4) % 5]);
  const rb = H * 0.3;
  const fai = cornice ? cristalloFine : cristallo;
  for (let i = 0; i < n; i++) {
    const primo = i === 0;
    const h = primo ? H : H * (0.2 + 0.62 * rnd() ** 1.4);
    const r = h * (0.1 + 0.06 * rnd()) * (primo ? 1.1 : 1);
    const az = cornice ? PI * (0.9 + 1.0 * rnd()) : rnd() * 2 * PI;
    const incl = primo ? 0.04 + 0.1 * rnd() : 0.22 + 0.6 * rnd();
    const off = primo ? 0 : rb * (0.25 + 0.75 * rnd());
    const bx = x + Math.cos(az) * off, bz = z + Math.sin(az) * off;
    const asse = [Math.sin(incl) * Math.cos(az), Math.cos(incl), Math.sin(incl) * Math.sin(az)];
    const col = t0.clone().lerp(rnd() < 0.5 ? t1 : t2, rnd() * 0.55);
    fai(C, [bx, -r * 0.5, bz], asse, r, h, col, rnd, [rnd(), 0.6 + 0.4 * rnd() + (cornice ? 2 : 0)]);
    if (out && (primo || rnd() < (cornice ? 0.45 : 0.3))) out.cime.push({ p: [bx + asse[0] * h * 0.93, asse[1] * h * 0.93 - r * 0.5, bz + asse[2] * h * 0.93], r: h, col: TINTE_CRI[ti] });
  }
  if (cornice) {
    for (let i = 0; i < 16; i++) {
      const h = 0.25 + 0.85 * rnd() ** 1.5, r = h * (0.12 + 0.06 * rnd());
      const az = rnd() * 2 * PI, off = rb * (0.5 + 0.75 * rnd());
      const incl = 0.3 + 0.7 * rnd();
      const asse = [Math.sin(incl) * Math.cos(az), Math.cos(incl), Math.sin(incl) * Math.sin(az)];
      const col = t0.clone().lerp(rnd() < 0.5 ? t1 : t2, rnd() * 0.7);
      cristallo(C, [x + Math.cos(az) * off, -r * 0.3, z + Math.sin(az) * off], asse, r, h, col, rnd, [rnd(), 2.5 + 0.5 * rnd()]);
    }
  }
  // il cumulo di crosta alla base (più largo dei piedi): l'ombra del grappolo la calcola anche il suo shader
  const fase = hash(seme * 3.7 + 0.9);
  mucchio(CS, x, z, rb * 1.25 + 0.3, Math.max(0.12, H * 0.07), seme + 3, 0.45, 0, { cx: x, cz: z, H, fase, tinta: TINTE_CRI[ti] });
  // (all'orizzonte l'ombra semplice: le caustiche lì non si vedono, e costano)
  if (out) out.ombre.push({ x, z, h: H * 0.8, l: rb * 1.25 + 0.3, tinta: TINTE_CRI[ti], cristallo: z > -120, fase, forza: cornice ? 0.85 : 0.72 });
}

// Copia specchiata sotto la piana (y → -y) dei vertici [da, a) del Costruttore: normali ribaltate, giro dei
// triangoli invertito; il segno va nel dato 'campo' di aDati (componente k: 1 → -1, oppure parte → -(parte + 1)).
function specchia(C, campo) {
  const nv = C.n, ni = C.idx.length;
  for (let i = 0; i < nv; i++) {
    C.pos.push(C.pos[i * 3], -C.pos[i * 3 + 1], C.pos[i * 3 + 2]);
    C.nor.push(C.nor[i * 3], -C.nor[i * 3 + 1], C.nor[i * 3 + 2]);
    C.uv.push(C.uv[i * 2], C.uv[i * 2 + 1]);
    C.col.push(C.col[i * 3], C.col[i * 3 + 1], C.col[i * 3 + 2]);
    const d = C.dati.slice(i * 4, i * 4 + 4);
    if (campo === 'parte') d[0] = -(d[0] + 1); else d[0] = -1;
    C.dati.push(...d);
  }
  for (let i = 0; i < ni; i += 3) C.idx.push(C.idx[i] + nv, C.idx[i + 2] + nv, C.idx[i + 1] + nv);
}

// Il materiale dei cristalli: il cuore viola e indaco profondo (in basso e in mezzo alla faccia) che va verso gli
// spigoli chiari e la punta luminosa; le facce al sole più accese, quelle in ombra sature; la luce dentro che brilla
// nelle facce rivolte alla camera (respira piano); spigoli accesi; il riflesso sulle facce (cielo sopra, sale bianco
// sotto, Fresnel: le facce di taglio diventano specchi chiari); lampi del sole; foschia con la distanza. Il grappolo
// della cornice (aDati.w > 1.5) è più cupo e saturo, con la luce dentro più forte.
function materialeCristalli(R, L, st, cielo) {
  return R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, tRumore: { value: texturaRumore() }, uTempo: st.tempo, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      void main() {
        vD = aDati; vC = color; vUv = uv; vN = normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo;
      uniform float uTempo, uPronto;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      ${GLSL_FOSCHIA_SA}
      ${GLSL_NUVOLE_SA}
      const vec3 L_SA = ${v3(DIR_SOLE_SA)};
      void main() {
        float sp = vD.x;
        if (sp < 0.0 && vW.y > 0.02) discard;
        vec3 n = normalize(vN); n.y *= sp;
        vec3 P = vec3(vW.x, vW.y * sp, vW.z);
        vec3 dv = vec3(vW.x - cameraPosition.x, (vW.y - cameraPosition.y) * sp, vW.z - cameraPosition.z);
        vec3 v = -normalize(dv);
        float cornice = step(1.5, vD.w);
        float luceIn = vD.w - 2.0 * cornice;
        vec3 tinta = vC;
        float h = vUv.y;
        float e = min(vUv.x, 1.0 - vUv.x);                    // 0 sugli spigoli, 0.5 in mezzo alla faccia
        float ndv = max(dot(n, v), 0.0);
        // il colore come lo spessore: guardando attraverso il cuore del cristallo (facce di fronte, in basso) viola e
        // indaco profondo; verso i fianchi (facce di taglio, poco spessore) e verso la punta si schiarisce
        vec3 profondo = tinta * tinta * mix(0.5, 0.32, cornice);
        vec3 saturo = tinta * mix(0.85, 0.66, cornice);
        vec3 chiaro = mix(tinta, vec3(1.0), 0.42);
        float k = clamp(h * 0.7 + (1.0 - ndv) * 0.35 + vD.z * 0.3 - 0.1, 0.0, 1.0);
        vec3 corpo = mix(mix(profondo, saturo, smoothstep(0.0, 0.55, k)), chiaro, smoothstep(0.62, 1.0, k));
        float nl = dot(n, L_SA);
        // all'ombra di una nuvola (proiettata lungo la luce) le facce al sole si spengono
        float on = ombraNuvSa(P.xz - L_SA.xz / L_SA.y * P.y);
        float luce = smoothstep(-0.3, 0.8, nl) * (1.0 - 0.7 * on);
        // al sole la faccia si accende restando colorata (la luce passa per il cristallo), non sbianca
        vec3 c = corpo * (0.42 + 0.72 * luce) + tinta * 0.16 * luce;
        // le striature orizzontali delle facce del prisma (i gradini di crescita), appena accennate
        float stri = smoothstep(0.55, 1.0, sin(h * 52.0 + vD.y * 30.0 + sin(h * 9.0 + vD.y * 11.0) * 1.5));
        c *= 1.0 - 0.1 * stri * (1.0 - vD.z);
        // la luce dentro: il cuore che brilla, colorato e saturo (respira piano, ognuno col suo ritmo)
        float respiro = 0.75 + 0.25 * sin(uTempo * W(floor(24.0 + vD.y * 30.0)) + vD.y * 40.0);
        float cuore = exp(-pow((h - 0.4) / 0.34, 2.0)) * pow(ndv, 1.5) * (1.0 - vD.z * 0.6);
        c += tinta * cuore * mix(0.42, 0.7, cornice) * respiro * luceIn;
        // spigoli accesi
        float fw = fwidth(vUv.x) * 1.5;
        float spig = 1.0 - smoothstep(0.0, 0.06 + fw, e);
        c = mix(c, chiaro * 1.2, spig * (0.4 + 0.3 * luce));
        // il riflesso sulle facce: il cielo dipinto sopra l'orizzonte, il sale bianco sotto (Fresnel)
        vec3 rr = reflect(-v, n);
        float elr = degrees(asin(clamp(rr.y, -1.0, 1.0)));
        vec3 rif = texture2D(tCielo, vec2(atan(rr.x, -rr.z) / TAU + 0.5, (max(elr, 0.5) + 12.0) / 90.0)).rgb;
        rif = mix(rif, lin(vec3(0.95, 0.9, 0.86)) * 0.8, smoothstep(0.5, -3.0, elr));
        // la luce riflessa passa per il colore del cristallo: niente facce bianche di plastica
        rif *= mix(tinta * 1.5, vec3(1.0), 0.5);
        float F = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
        c = mix(c, rif, F * mix(0.45, 0.38, cornice));
        // lampi del sole sulle facce (qualcuna ogni tanto, quando la camera si sposta)
        vec3 Hh = normalize(L_SA + v);
        c += vec3(1.0) * pow(max(dot(n, Hh), 0.0), 110.0) * 1.6 * (1.0 - on);
        c *= mix(vec3(1.0), OMBRA_NUV_SA, on * 0.4);
        c = foschiaSa(c, P, 60.0, 320.0, 0.72);
        if (sp < 0.0) c *= ${SPECCHIO_SA};
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, fog: false, extensions: { derivatives: true },
  }));
}

// ---- Bagliori dei cristalli: un alone morbido attorno a qualche punta che respira, e stelline a quattro raggi che
// si accendono e si spengono sulle punte (additivi, rivolti alla camera) ----
function salineBagliori(R, st, cime) {
  const n = cime.length * 2;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aL = new Float32Array(n * 4), aT = new Float32Array(n * 4);
  cime.forEach((c, i) => {
    _c.set(c.col);
    const h = hash(i * 3.7 + 0.2);
    aL.set([c.p[0], c.p[1], c.p[2], Math.max(0.3, c.r * 0.06)], i * 8);
    aT.set([_c.r, _c.g, _c.b, h * 0.9], i * 8);
    aL.set([c.p[0], c.p[1], c.p[2], Math.max(0.3, c.r * 0.075)], i * 8 + 4);
    aT.set([1, 1, 1, 1 + h * 0.9], i * 8 + 4);
  });
  geo.setAttribute('aL', new THREE.InstancedBufferAttribute(aL, 4));
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 4));
  geo.instanceCount = n;
  quad.dispose();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo },
    vertexShader: /* glsl */`
      attribute vec4 aL, aT;
      uniform float uTempo;
      varying vec2 vUv; varying vec3 vC; varying float vI, vTipo;
      ${GLSL_COMUNE}
      void main() {
        float tipo = floor(aT.w), f = fract(aT.w);
        float I;
        if (tipo < 0.5) I = 0.55 + 0.3 * sin(uTempo * W(floor(30.0 + f * 40.0)) + f * 50.0);
        else {
          float ph = fract(uTempo * S(floor(40.0 + f * 70.0)) + f * 7.0);
          I = exp(-pow((ph - 0.5) / 0.045, 2.0)) * 1.3;
        }
        vI = I; vC = aT.rgb; vUv = uv; vTipo = tipo;
        vec4 mv = viewMatrix * vec4(aL.xyz, 1.0);
        float d = -mv.z;
        float s = aL.w * (tipo < 0.5 ? 1.0 : (0.5 + 0.5 * I)) * clamp(d / 60.0, 0.35, 1.0);
        mv.xy += position.xy * s;
        mv.z += s * 0.5;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vC; varying float vI, vTipo;
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float a;
        if (vTipo < 0.5) { float d = length(q); a = exp(-d * d * 5.0) * 0.2 * (1.0 - smoothstep(0.7, 1.0, d)); }
        else {
          float x = abs(q.x), y = abs(q.y);
          a = (exp(-y * 40.0) * (1.0 - x) + exp(-x * 40.0) * (1.0 - y)) * 0.9 + exp(-dot(q, q) * 30.0) * 0.8;
          a *= 1.0 - smoothstep(0.85, 1.0, max(x, y));
        }
        a *= vI;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vC * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'bagliori-cristalli'; m.renderOrder = 6; m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------------------------
// I segni del lavoro, modellati: mucchi di sale, argini delle vasche, la passerella di assi, la carriola e la pala,
// i paletti con la corda, il casotto e il mulino a vento con le pale che girano. Una geometria sola (più la copia
// specchiata). Parti: 0 sale, 1 legno vecchio, 2 metallo verniciato, 3 intonaco, 4 legno scuro, 5 corda, 6 gomma,
// 7 tela delle pale (girano), 8 coppi.
// ---------------------------------------------------------------------------------------------
// Mucchio di sale: profilo y = y0 + H·(1 - (1 - s)^e) dal bordo (s = 0) alla cima (s = 1), bordo irregolare, poche
// facce, normali lisce (anelli chiusi senza cucitura, una cima sola). e ≈ 1,1-1,3: cono di sale col piede che si
// allarga appena. Con 'crosta' ({ cx, cz, H, fase, tinta }) è il cumulo alla base di un grappolo di cristalli: la
// stessa crosta della piana, la stessa luce e l'ombra del grappolo calcolata nello shader (il bordo poggia appena
// sopra le decalcomanie delle ombre, che lì sotto non si vedono); uv = centro del grappolo, aDati.w = altezza.
function mucchio(C, x, z, R0, H, seme, e = 1.5, y0 = 0, crosta = null) {
  const rnd = casuale(seme * 104729 + 7);
  const nk = 16, m = 6;
  const ph = [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3];
  const pos = [], uv = [], idx = [];
  const piede = crosta ? 0.026 : -0.05;
  for (let j = 0; j < m; j++) {
    const s = j / m;
    for (let k = 0; k < nk; k++) {
      const a = (k / nk) * 2 * PI;
      const w = 1 + 0.1 * Math.sin(a * 2 + ph[0]) + 0.06 * Math.sin(a * 3 + ph[1]) + 0.04 * Math.sin(a * 5 + ph[2]);
      const r = R0 * (1 - s) * w;
      const y = y0 + (j === 0 ? piede : Math.max(piede, H * (1 - (1 - s) ** e) * (1 + 0.05 * Math.sin(a * 4 + ph[1]) * (1 - s))));
      pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
      uv.push(...(crosta ? [crosta.cx, crosta.cz] : [(k / nk) * 2 * PI * R0, y]));
    }
  }
  pos.push(x, y0 + H, z);
  uv.push(...(crosta ? [crosta.cx, crosta.cz] : [0, y0 + H]));
  const cima = m * nk;
  for (let j = 0; j < m - 1; j++) for (let k = 0; k < nk; k++) {
    const k1 = (k + 1) % nk;
    const a = j * nk + k, b = j * nk + k1, c = a + nk, d = b + nk;
    idx.push(a, c, b, b, c, d);
  }
  for (let k = 0; k < nk; k++) idx.push((m - 1) * nk + k, cima, (m - 1) * nk + ((k + 1) % nk));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (crosta) C.geo(g, null, crosta.tinta, [0, crosta.fase, 1, crosta.H]);
  else C.geo(g, null, '#f1ece4', [0, rnd(), 0, 0]);
}

// la passerella di assi su paletti, lungo una spezzata [x, z]; qualche asse manca, qualcuna è storta. Sui primi
// 'corda' tratti, dal lato di fuori, un parapetto di pali con la corda che pende.
function passerella(C, punti, seme, out, corda = 0) {
  const rnd = casuale(seme);
  const legno = ['#a39280', '#968676', '#b0a08c', '#8b7b6c'];
  const pali = [];
  for (let i = 0; i < punti.length - 1; i++) {
    if (i < corda) {
      const [x0, z0] = punti[i], [x1, z1] = punti[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
      const S = sistema(x0, 0, z0, yaw);
      const n = Math.max(1, Math.round(L / 2.6));
      for (let k = i === 0 ? 0 : 1; k <= n; k++) pali.push(S(-0.4, 0, (L * k) / n));
    }
  }
  if (pali.length > 1) paletti(C, pali.map((p) => [p[0], p[2]]), seme + 5, 0.95, 0.045);
  for (let i = 0; i < punti.length - 1; i++) {
    const [x0, z0] = punti[i], [x1, z1] = punti[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const S = sistema(x0, 0, z0, yaw);
    // due correnti sotto le assi
    for (const s of [-0.27, 0.27]) scatola(C, S, s - 0.04, s + 0.04, 0.16, 0.24, 0, L, 1, '#7d6e62', [0.2, 0, L], 'lrtfb', false);
    // le assi
    for (let t = 0.1; t < L - 0.05; t += 0.2) {
      if (rnd() < 0.07) continue;
      const corta = rnd() < 0.06 ? 0.3 + rnd() * 0.25 : 0;
      const dy = (rnd() - 0.5) * 0.025, dx = (rnd() - 0.5) * 0.06;
      const Sa = sistema(...S(dx, 0, t), yaw + (rnd() - 0.5) * 0.07);
      scatola(C, Sa, -0.38 + corta, 0.38, 0.24 + dy, 0.275 + dy, -0.08, 0.08, 1, legno[Math.floor(rnd() * 4)], [rnd(), 0, 0.76], 'fblrt', false);
    }
    // i paletti
    for (let t = 0; t < L; t += 1.8) {
      for (const s of [-0.33, 0.33]) {
        const Sp = sistema(...S(s, 0, t), yaw + rnd());
        const alto = rnd() < 0.15 ? 0.75 : 0.3;
        scatola(C, Sp, -0.045, 0.045, -0.15, alto, -0.045, 0.045, 1, '#86766a', [rnd(), 0, 0.09], 'fblrt', false);
      }
    }
    if (out) out.ombre.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, h: 0.3, l: L / 2, w: 0.55, yaw, forza: 0.5 });
  }
}

// la carriola (ruota davanti, +z locale), col carico di sale e la pala appoggiata
function carriola(C, x, z, yaw, out) {
  const S = sistema(x, 0, z, yaw);
  const P = (lx, ly, lz) => S(lx, ly, lz);
  const vasca = '#5f9aa3';
  // il cassone: fondo e quattro sponde (fuori e dentro)
  const b = [[-0.27, 0.36, -0.38], [0.27, 0.36, -0.38], [0.27, 0.36, 0.32], [-0.27, 0.36, 0.32]];
  const t = [[-0.38, 0.66, -0.5], [0.38, 0.66, -0.5], [0.38, 0.66, 0.5], [-0.38, 0.66, 0.5]];
  const fondo = b.map((p) => P(...p));
  C.quad(fondo[0], fondo[3], fondo[2], fondo[1], [0, 0, 0.7, 0, 0.7, 0.54, 0, 0.54], vasca, [2, 0.3, 0, 0.5]);
  C.quad(fondo[0], fondo[1], fondo[2], fondo[3], [0, 0, 0.54, 0, 0.54, 0.7, 0, 0.7], vasca, [2, 0.3, 0, 0.5]);
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    const a = P(...b[k]), bb = P(...b[k2]), c = P(...t[k2]), d = P(...t[k]);
    C.quad(a, d, c, bb, [0, 0, 0, 0.3, 0.7, 0.3, 0.7, 0], vasca, [2, 0.3, 0, 0.5]);
    C.quad(a, bb, c, d, [0, 0, 0.7, 0, 0.7, 0.3, 0, 0.3], vasca, [2, 0.3, 0, 0.5]);
  }
  // il carico di sale
  const pc = P(0, 0.5, 0);
  mucchio(C, pc[0], pc[2], 0.36, 0.34, 77, 1.3, 0.5);
  // stanghe, gambe, ruota
  for (const s of [-1, 1]) {
    asta(C, P(s * 0.3, 0.42, 0.42), P(s * 0.27, 0.6, -1.15), 0.025, 1, '#8c7766', [0.5, 0, 0]);
    asta(C, P(s * 0.24, 0.0, -0.36), P(s * 0.25, 0.45, -0.3), 0.02, 2, '#4d5a60', [0.5, 0, 0]);
  }
  const ruota = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14, 1);
  ruota.rotateZ(PI / 2);
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(...P(0, 0.2, 0.52));
  C.geo(ruota, m, '#3c363a', [6, 0, 0, 0]);
  // la pala piantata nel mucchio accanto
  if (out) out.ombre.push({ x, z, h: 0.65, l: 0.7, forza: 0.6 });
}

function pala(C, base, dir, lung) {
  const [x, y, z] = base;
  const tip = [x + dir[0] * lung, y + dir[1] * lung, z + dir[2] * lung];
  asta(C, base, tip, 0.02, 1, '#9a8470', [0.5, 0, 0]);
  const g = new THREE.BoxGeometry(0.24, 0.3, 0.015);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...dir), new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(PI / 2));
  m.setPosition(x - dir[0] * 0.12, y - dir[1] * 0.12, z - dir[2] * 0.12);
  C.geo(g, m, '#8d9599', [2, 0.8, 0, 0]);
}

// paletti con la corda che pende fra uno e l'altro (legata poco sotto la cima)
function paletti(C, punti, seme, alto = 0.9, r = 0.05) {
  const rnd = casuale(seme);
  const cima = punti.map(([x, z]) => {
    const h = alto * (0.9 + rnd() * 0.25), inc = (rnd() - 0.5) * 0.12;
    const top = [x + inc, h, z + (rnd() - 0.5) * 0.1];
    asta(C, [x, -0.15, z], top, r, 1, '#8f7f70', [0.5, 0, 0]);
    return [top[0], top[1] - 0.07, top[2]];
  });
  for (let i = 0; i < cima.length - 1; i++) {
    const a = cima[i], b = cima[i + 1];
    const n = 6, pancia = 0.05 * Math.hypot(b[0] - a[0], b[2] - a[2]);
    let prev = a;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - pancia * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      asta(C, prev, p, r * 0.32, 5, '#d9c7a2', [0.5, 0, 0]);
      prev = p;
    }
  }
}

// argini bassi di sale attorno a una vasca rettangolare
function argini(C, p) {
  const S = sistema(p.x, 0, p.z, -p.rot);
  const a = 0.42, l = 0.32, h = 0.22;
  scatola(C, S, -p.rx - a - l, p.rx + a + l, -0.05, h, p.rz + a, p.rz + a + l * 2, 0, '#efe9e0', [0.5, 0, 0], 'fblrt', false);
  scatola(C, S, -p.rx - a - l, p.rx + a + l, -0.05, h, -p.rz - a - l * 2, -p.rz - a, 0, '#efe9e0', [0.5, 0, 0], 'fblrt', false);
  scatola(C, S, p.rx + a, p.rx + a + l * 2, -0.05, h, -p.rz - a, p.rz + a, 0, '#efe9e0', [0.5, 0, 0], 'fblrt', false);
  scatola(C, S, -p.rx - a - l * 2, -p.rx - a, -0.05, h, -p.rz - a, p.rz + a, 0, '#efe9e0', [0.5, 0, 0], 'fblrt', false);
}

// il casotto dei salinari: muri imbiancati, tetto a due falde di coppi, porta e finestrella
function casotto(C, x, z, yaw, out) {
  const S = sistema(x, 0, z, yaw);
  const w = 1.7, d = 1.3, h = 2.3, hc = 3.2;
  scatola(C, S, -w, w, -0.1, h, -d, d, 3, '#f1ebe1', [0.3, 0, 0], 'fblr', true);
  // timpani
  C.tri(S(-w, h, d), S(w, h, d), S(0, hc, d), [0, h, 2 * w, h, w, hc], '#f1ebe1', [3, 0.3, 0, 0]);
  C.tri(S(w, h, -d), S(-w, h, -d), S(0, hc, -d), [0, h, 2 * w, h, w, hc], '#f1ebe1', [3, 0.3, 0, 0]);
  // falde (sporgono un poco)
  const sp = 0.25;
  C.quad(S(-w - sp, h - 0.12, -d - sp), S(-w - sp, h - 0.12, d + sp), S(0, hc + 0.06, d + sp), S(0, hc + 0.06, -d - sp), [0, 0, 2 * d + 0.5, 0, 2 * d + 0.5, 2, 0, 2], '#cf7d5b', [8, 0.4, 0, 0]);
  C.quad(S(w + sp, h - 0.12, d + sp), S(w + sp, h - 0.12, -d - sp), S(0, hc + 0.06, -d - sp), S(0, hc + 0.06, d + sp), [0, 0, 2 * d + 0.5, 0, 2 * d + 0.5, 2, 0, 2], '#cf7d5b', [8, 0.4, 0, 0]);
  // porta e finestrella sul davanti
  scatola(C, S, -0.45, 0.45, 0, 1.9, d, d + 0.04, 4, '#5f7f8a', [0.5, 0, 0], 'f', false);
  scatola(C, S, 0.85, 1.35, 1.2, 1.7, d, d + 0.04, 4, '#3d4652', [0.5, 0, 0], 'f', false);
  if (out) out.ombre.push({ x, z, h: hc, l: Math.max(w, d) * 1.3, forza: 0.7 });
}

// il mulino: torre tronco-conica imbiancata, cappello conico di legno scuro con la coda, sei pale di tela
function mulino(C, out) {
  const [x, z] = SA.mulino;
  const H = 8.6, r0 = 2.6, r1 = 1.95;
  const torre = new THREE.CylinderGeometry(r1, r0, H, 20, 3, true);
  torre.translate(0, H / 2 - 0.1, 0);
  C.geo(torre, new THREE.Matrix4().makeTranslation(x, 0, z), '#f2ece2', [3, 0.6, 0, 0]);
  const zoccolo = new THREE.CylinderGeometry(r0 + 0.2, r0 + 0.3, 0.6, 20, 1, true);
  zoccolo.translate(0, 0.2, 0);
  C.geo(zoccolo, new THREE.Matrix4().makeTranslation(x, 0, z), '#d8d0c4', [3, 0.2, 0, 0]);
  const capp = new THREE.ConeGeometry(r1 + 0.35, 2.5, 18, 1, false);
  capp.translate(0, H + 1.1, 0);
  C.geo(capp, new THREE.Matrix4().makeTranslation(x, 0, z), '#6a5650', [4, 0.5, 0, 0]);
  // verso dove guardano le pale: verso la camera, un poco di lato
  const yaw = Math.atan2(0 - x, 14 - z) + 0.3;
  const ax = Math.sin(yaw), az = Math.cos(yaw);
  const hub = [x + ax * (r1 + 0.55), H + 0.6, z + az * (r1 + 0.55)];
  asta(C, [x - ax * 1.2, H + 0.5, z - az * 1.2], [x - ax * 4.2, 1.2, z - az * 4.2], 0.08, 4, '#5d4a44');      // la coda
  // porta e finestre
  const S = sistema(x, 0, z, yaw);
  scatola(C, S, -0.55, 0.55, 0, 2.1, r0 - 0.12, r0 + 0.02, 4, '#5a4a46', [0.5, 0, 0], 'f', false);
  scatola(C, S, -0.3, 0.3, 5.2, 5.9, r1 + 0.2, r1 + 0.32, 4, '#3d4652', [0.5, 0, 0], 'f', false);
  // il mozzo e le sei pale (parte 7: girano nello shader attorno all'asse del mozzo)
  const mz = new THREE.CylinderGeometry(0.32, 0.4, 0.7, 10);
  mz.rotateX(PI / 2);
  C.geo(mz, new THREE.Matrix4().makeRotationY(yaw).setPosition(...hub), '#4f413d', [7, 0, 0, 0]);
  const Sh = sistema(hub[0], hub[1], hub[2], yaw);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 2 * PI;
    const ca = Math.cos(a), sa = Math.sin(a);
    const R2 = (r, s, f = 0) => Sh(ca * r - sa * s, sa * r + ca * s, 0.32 + f);
    asta(C, R2(0.3, 0), R2(6.3, 0), 0.07, 7, '#6b5a50', [0, 0, 0]);
    // la tela: trapezio a fianco dell'asta, appena svergolata (il materiale è a due facce)
    const q = [R2(1.0, 0.05, 0.02), R2(6.0, 0.05, 0.02), R2(5.8, 1.35, 0.2), R2(1.1, 0.55, 0.06)];
    C.quad(q[0], q[1], q[2], q[3], [0, 0, 5, 0, 5, 1, 0, 1], '#f3ede0', [7, 1, 0, 0]);
  }
  out.mulino = { hub, asse: [ax, 0, az] };
  out.ombre.push({ x, z, h: H + 2, l: r0 * 1.2, forza: 0.75 });
}

// un palo con la bandiera stinta che sventola verso +x (il vento della piana). Parte 9 = la tela (6 strisce, uv.x da
// 0 all'asta a 1 in punta); aDati: fase, lunghezza.
function bandiera(C, x, z, alto, col, seme, lung = 0.9, larg = 0.48) {
  const rnd = casuale(seme);
  const tx = x + (rnd() - 0.5) * 0.06, tz = z + (rnd() - 0.5) * 0.06;
  asta(C, [x, -0.15, z], [tx, alto, tz], 0.035, 1, '#8f7f70', [0.5, 0, 0]);
  const fase = rnd();
  const y1 = alto - 0.07, y0 = y1 - larg, ns = 6;
  for (let k = 0; k < ns; k++) {
    const u0 = k / ns, u1 = (k + 1) / ns;
    C.quad([tx + u0 * lung, y0, tz], [tx + u1 * lung, y0, tz], [tx + u1 * lung, y1, tz], [tx + u0 * lung, y1, tz],
      [u0, 0, u1, 0, u1, 1, u0, 1], col, [9, fase, lung, 0]);
  }
}

// Il materiale delle cose modellate: la luce del mezzogiorno, il rimbalzo del sale da sotto, l'ombra delle nuvole;
// venature delle assi, ruggine leggera, macchie al piede dei muri, file di coppi, la trama della tela. Le pale del
// mulino girano, le bandiere sventolano (con la luce del sole che passa attraverso la tela). I cumuli di crosta alla
// base dei cristalli sono fatti come la piana (stessa crosta, stessa luce) con l'ombra del loro grappolo.
const GLSL_OMBRA_CRI_SA = /* glsl */`
  // l'ombra di un grappolo in coordinate dell'ombra (s lungo la luce, da -1 a 1; t di traverso): prende il colore dei
  // cristalli e la luce passata attraverso disegna caustiche che si muovono piano. s0: dove sta il piede.
  vec3 ombraCri(float s, float t, float s0, float rap, vec3 tinta, float fase, float forza) {
    float k = clamp((s - s0) / max(1.0 - s0, 0.01), 0.0, 1.0);
    float r = length(vec2(s, t / mix(1.0, 0.42, k)));
    float a = 1.0 - smoothstep(0.45, 1.0, r);
    float d2 = pow((s - s0) * rap, 2.0) + t * t;
    float piede = exp(-d2 * 2.2);
    a = clamp(a * 0.85 + piede * 0.25, 0.0, 1.0) * forza;
    // l'ombra è azzurra e prende il colore dei cristalli
    vec3 tn = tinta / max(max(tinta.r, tinta.g), max(tinta.b, 1e-3));
    vec3 M = mix(vec3(1.0), mix(lin(vec3(0.56, 0.64, 0.92)), tn * 0.5 + 0.1, 0.4), a);
    // la luce passata attraverso i cristalli: caustiche colorate che si muovono piano
    float ca = sin(s * 11.0 + sin(t * 6.0 + uTempo * W(30.0) + fase * 6.0) * 1.6 + uTempo * W(18.0))
             * sin(t * 9.0 - s * 4.0 + uTempo * W(23.0) + fase * 9.0);
    M += tn * smoothstep(0.35, 0.95, ca) * (1.0 - smoothstep(0.2, 0.8, r)) * 0.9 * forza;
    // la luce colorata sul sale tutto attorno al piede
    float alone = exp(-d2 * 0.7) * (1.0 - piede * 0.5);
    return M * mix(vec3(1.0), 0.78 + tn * 0.5, alone * forza);
  }`;
function materialeSaline(R, L, st, cielo, mulino) {
  return R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, tCielo: { value: cielo.tCielo }, uTempo: st.tempo, uPronto: L.pronto,
      uMozzo: { value: new THREE.Vector3(...(mulino?.hub ?? [0, -100, 0])) }, uAsse: { value: new THREE.Vector3(...(mulino?.asse ?? [0, 0, 1])) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      uniform float uTempo;
      uniform vec3 uMozzo, uAsse;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      ${GLSL_COMUNE}
      vec3 ruota(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }
      void main() {
        vD = aDati; vC = color; vUv = uv;
        float sp = aDati.x < 0.0 ? -1.0 : 1.0;
        float parte = aDati.x < 0.0 ? -aDati.x - 1.0 : aDati.x;
        vec3 p = position, n = normal;
        if (parte > 6.5 && parte < 7.5) {
          p.y *= sp; n.y *= sp;
          float a = uTempo * W(70.0);
          p = uMozzo + ruota(p - uMozzo, uAsse, a);
          n = ruota(n, uAsse, a);
          p.y *= sp; n.y *= sp;
        } else if (parte > 8.5 && parte < 9.5) {
          // la bandiera: onde che corrono dall'asta alla punta, ampie in punta; la punta cade un poco
          p.y *= sp; n.y *= sp;
          float u = uv.x, f = aDati.y, Lb = aDati.z;
          float ph = uTempo * W(floor(560.0 + f * 220.0)) - u * 5.5 + f * 6.2832;
          float amp = 0.13 * u;
          p.z += sin(ph) * amp + sin(ph * 2.0 + 1.3 + f * 4.0) * amp * 0.25;
          p.y += -u * u * 0.05 + sin(ph + 0.7) * 0.025 * u;
          p.x -= (1.0 - cos(ph)) * 0.025 * u;
          float dz = (0.13 * sin(ph) - 5.5 * amp * cos(ph)) / Lb;      // pendenza della tela lungo x
          n = normalize(vec3(-dz, 0.0, 1.0)) * (n.z < 0.0 ? -1.0 : 1.0);
          p.y *= sp; n.y *= sp;
        }
        vN = n;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo;
      uniform float uTempo, uPronto;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vD;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      ${GLSL_LUCE_SA}
      ${GLSL_FOSCHIA_SA}
      ${GLSL_NUVOLE_SA}
      ${GLSL_CROSTA_SA}
      ${GLSL_OMBRA_CRI_SA}
      const vec2 OMBRA_SA = vec2(${OMBRA_SA.x.toFixed(4)}, ${OMBRA_SA.y.toFixed(4)});
      const float LUNGA_SA = ${LUNGA_SA.toFixed(4)};
      void main() {
        float sp = vD.x < 0.0 ? -1.0 : 1.0;
        if (sp < 0.0 && vW.y > 0.02) discard;
        float parte = vD.x < 0.0 ? -vD.x - 1.0 : vD.x;
        vec3 n = normalize(vN); n.y *= sp;
        if (!gl_FrontFacing) n = -n;
        vec3 P = vec3(vW.x, vW.y * sp, vW.z);
        vec3 dv = vec3(vW.x - cameraPosition.x, (vW.y - cameraPosition.y) * sp, vW.z - cameraPosition.z);
        vec3 v = -normalize(dv);
        // l'ombra delle nuvole, proiettata a terra lungo la luce
        float on = ombraNuvSa(P.xz - L_SA.xz / L_SA.y * P.y);
        if (vD.z > 0.5 && parte < 0.5) {
          // il cumulo di crosta alla base dei cristalli: la crosta della piana, piegata sul cumulo, e l'ombra del grappolo
          vec2 p = P.xz;
          vec3 nA = texture2D(tRumore, p * (0.022 * 0.125)).rgb;
          vec3 nB = texture2D(tRumore, p * (0.16 * 0.125)).rgb;
          vec3 nC = texture2D(tRumore, p * 0.25).rgb;
          vec3 nD = texture2D(tRumore, p * 0.7).rgb;
          float vis = 1.0 - smoothstep(32.0, 80.0, length(dv));
          float calma = (1.0 - smoothstep(11.0, 16.0, abs(p.x))) * (1.0 - smoothstep(3.0, 7.5, abs(p.y)));
          on *= mix(1.0, 0.5, calma);
          vec3 nc; float bordo, solco, tono, dentro;
          crostaSa(p, nB, nC, nD, vis, calma, nc, bordo, solco, tono, dentro);
          vec3 c = luceCrosta(lin(tonoCrosta(salePiana(nA, nB), bordo, tono, dentro, vis, 0.0)), normalize(n + vec3(nc.x, 0.0, nc.z)), 1.0) * tintaNuvSa(on);
          c = mix(c, c * lin(vec3(0.72, 0.68, 0.64)), solco * 0.45);
          c *= mix(vec3(1.0), lin(vec3(0.93, 0.9, 0.88)), 1.0 - smoothstep(6.0, 30.0, length(dv)));
          if (vD.w > 0.01) {
            float lun = vD.w * 0.8 * LUNGA_SA, l = vD.w * 0.375 + 0.3, a = lun * 0.5 + l;
            vec2 d = p - vUv - OMBRA_SA * (lun * 0.5);
            c *= mix(vec3(1.0), ombraCri(dot(d, OMBRA_SA) / a, dot(d, vec2(-OMBRA_SA.y, OMBRA_SA.x)) / l, -(lun * 0.5) / a, a / l, vC, vD.y, 0.7), 1.0 - 0.8 * on);
          }
          float fres = pow(1.0 - max(v.y, 0.0), 5.0);
          float elr = degrees(asin(clamp(v.y, 0.0, 1.0)));
          vec3 rif = texture2D(tCielo, vec2(atan(-v.x, v.z) / TAU + 0.5, (elr + 12.0) / 90.0)).rgb;
          c = mix(c, rif * 0.85, fres * 0.24 * uPronto);
          c = foschiaSa(c, P, 30.0, 250.0, 0.9);
          if (sp < 0.0) c *= ${SPECCHIO_SA};
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        vec3 A = vC;
        float ao = 1.0;
        vec2 pw = P.xz + P.y * 0.7;
        if (parte < 0.5) {                       // sale: grana, colature, chiazze grigie e sabbia, il piede bagnato
          A *= 0.94 + 0.1 * fbmT(pw * 1.7) - 0.05 * smoothstep(0.55, 0.75, fbmT2(pw * 0.4));
          A *= 0.95 + 0.09 * fbmT(vec2(dot(P.xz, vec2(0.8, 0.6)) * 2.6, P.y * 0.35 + vD.y * 7.0));
          A = mix(A, A * vec3(0.93, 0.89, 0.83), smoothstep(0.58, 0.8, fbmT2(pw * 0.9 + vD.y * 3.0)) * 0.45);
          A = mix(A * vec3(0.88, 0.88, 0.92), A, smoothstep(0.0, 0.15, P.y));
          ao = 0.82 + 0.18 * smoothstep(0.0, 0.5, P.y);
        } else if (parte > 8.5 && parte < 9.5) { // bandiera stinta: trama, macchie chiare, l'orlo sfilacciato in punta
          float sf = fbmT(vec2(vUv.y * 9.0, vD.y * 7.0));
          if (vUv.x > 0.86 + 0.12 * sf) discard;
          A *= 0.88 + 0.16 * fbmT(vUv * vec2(5.0, 2.5) + vD.y * 11.0);
          A = mix(A, A * 0.55 + 0.35, smoothstep(0.6, 0.85, fbmT2(vUv * vec2(3.0, 2.0) + vD.y * 5.0)) * 0.5);
        } else if (parte < 1.5) {                // legno vecchio: venature lungo l'asse, capi più scuri
          float ven = fbmT(vec2(vUv.x * 2.0, vUv.y * 30.0 + vD.y * 9.0));
          A *= 0.82 + 0.3 * ven;
          A = mix(A, A * vec3(0.9, 0.92, 0.98), smoothstep(0.6, 0.8, fbmT2(pw * 3.0)) * 0.5);
        } else if (parte < 2.5) {                // metallo verniciato: ruggine a macchie
          float rug = smoothstep(0.58, 0.72, fbmT(pw * 6.0 + vD.y * 5.0));
          A = mix(A, vec3(0.42, 0.24, 0.16) * 0.9, rug * 0.6);
        } else if (parte < 3.5) {                // intonaco: macchie e il piede più sporco
          A *= 0.94 + 0.08 * fbmT(vec2(vUv.x * 0.8, P.y * 1.3));
          A = mix(A * vec3(0.86, 0.84, 0.82), A, smoothstep(0.0, 0.9, P.y));
        } else if (parte > 6.5 && parte < 7.5) { // tela delle pale: trama a riquadri
          vec2 g = abs(fract(vUv * vec2(1.2, 2.0)) - 0.5);
          A *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.06, 0.5 - max(g.x, g.y))) * vD.y;
        } else if (parte > 7.5) {                // coppi: file
          A *= 0.85 + 0.15 * smoothstep(0.0, 0.5, abs(fract(vUv.x * 4.0) - 0.5) * 2.0);
          A *= 0.92 + 0.1 * fbmT(pw * 2.0);
        }
        vec3 c = luceSale(A, n, v, ao, 1.0);
        // la tela delle bandiere: il sole passa attraverso quando la si guarda in controluce
        if (parte > 8.5 && parte < 9.5) c += A * SOLE_SA * max(-dot(n, L_SA), 0.0) * 0.5;
        c *= tintaNuvSa(on);
        c = foschiaSa(c, P, 40.0, 260.0, 0.85);
        if (sp < 0.0) c *= ${SPECCHIO_SA};
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, fog: false, side: THREE.DoubleSide, extensions: { derivatives: true },
  }));
}

// ---------------------------------------------------------------------------------------------
// Fenicotteri: corpo, collo a S, testa col becco piegato, zampe lunghe (modellati, colori per vertice). Istanze col
// loro specchio. Nello shader: si chinano a mangiare (il collo ruota attorno alla spalla), qualcuno cammina piano
// avanti e indietro, uno sta su una zampa sola. aIst: x, z, yaw, fase; aIst2: specchio, scala, una zampa, cammino.
// ---------------------------------------------------------------------------------------------
function geometriaFenicottero() {
  const parti = [];
  const metti = (g, col, parte, peso = null) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const n = ng.attributes.position.count;
    const c = new Float32Array(n * 3), d = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const y = ng.attributes.position.getY(i), x = ng.attributes.position.getX(i);
      const cc = typeof col === 'function' ? col(x, y, ng.attributes.position.getZ(i)) : col;
      _c.set(cc);
      c.set([_c.r, _c.g, _c.b], i * 3);
      d.set([parte, peso ? peso(x, y) : 0], i * 2);
    }
    ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
    ng.setAttribute('aParte', new THREE.BufferAttribute(d, 2));
    ng.deleteAttribute('uv');
    parti.push(ng);
  };
  // corpo: ellissoide inclinato (coda su), ali chiuse coi remiganti neri dietro
  const corpo = new THREE.SphereGeometry(1, 12, 8);
  corpo.scale(0.3, 0.15, 0.14);
  corpo.rotateZ(0.16);
  corpo.translate(0, 0.96, 0);
  metti(corpo, (x, y, z) => (x < -0.17 && y > 0.94 ? '#2e2430' : (y > 0.98 && Math.abs(z) > 0.06 ? '#ee7f9f' : '#f7a3bb')), 0);
  // collo: tubo lungo una S, peso che cresce verso la testa
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.21, 1.0, 0), new THREE.Vector3(0.3, 1.16, 0), new THREE.Vector3(0.21, 1.33, 0),
    new THREE.Vector3(0.15, 1.47, 0), new THREE.Vector3(0.22, 1.6, 0)]);
  const collo = new THREE.TubeGeometry(curva, 12, 0.032, 5, false);
  metti(collo, '#f6a0b8', 1, (x, y) => clamp((y - 1.0) / 0.6, 0, 1));
  const testa = new THREE.SphereGeometry(0.055, 8, 6);
  testa.translate(0.25, 1.62, 0);
  metti(testa, '#f7a9be', 1, () => 1);
  const becco = new THREE.ConeGeometry(0.024, 0.12, 6);
  becco.rotateZ(-PI / 2 - 0.9);
  becco.translate(0.32, 1.585, 0);
  metti(becco, (x, y) => (y < 1.565 ? '#262026' : '#f4e3dc'), 1, () => 1);
  // zampe: dal piede al tallone (che piega all'indietro) e dal tallone all'anca, dentro la pancia
  const tratto = (A, B, r0, r1) => {
    const d = new THREE.Vector3().subVectors(B, A);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), 5, 1, true);
    g.translate(0, d.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(A.x, A.y, A.z);
    return g;
  };
  for (const s of [-1, 1]) {
    const z = s * 0.045;
    const piede = new THREE.Vector3(0.02, 0.0, z), tallone = new THREE.Vector3(-0.05, 0.45, z), anca = new THREE.Vector3(0.0, 0.9, z * 0.8);
    metti(tratto(piede, tallone, 0.011, 0.013), '#eb8fa6', s < 0 ? 2 : 3);
    metti(tratto(tallone, anca, 0.014, 0.022), '#ee96ad', s < 0 ? 2 : 3);
  }
  const g = mergeGeo(parti);
  for (const p of parti) p.dispose();
  return g;
}
function mergeGeo(parti) {
  let n = 0;
  for (const p of parti) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), par = new Float32Array(n * 2);
  let o = 0;
  for (const p of parti) {
    const c = p.attributes.position.count;
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    col.set(p.attributes.color.array, o * 3);
    par.set(p.attributes.aParte.array, o * 2);
    o += c;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aParte', new THREE.BufferAttribute(par, 2));
  return g;
}

function salineFenicotteri(R, L, st, cielo, uccelli) {
  const geo = R(geometriaFenicottero());
  const n = uccelli.length * 2;
  const a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 4);
  uccelli.forEach((u, i) => {
    for (const [k, sp] of [[0, 1], [1, -1]]) {
      a1.set([u.x, u.z, u.yaw, u.fase], (i * 2 + k) * 4);
      a2.set([sp, u.scala ?? 1, u.unaZampa ? 1 : 0, u.cammina ?? 0], (i * 2 + k) * 4);
    }
  });
  geo.setAttribute('aIst', new THREE.InstancedBufferAttribute(a1, 4));
  geo.setAttribute('aIst2', new THREE.InstancedBufferAttribute(a2, 4));
  geo.instanceCount = n;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, tRumore: { value: texturaRumore() }, uTempo: st.tempo, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aIst, aIst2;
      attribute vec2 aParte;
      uniform float uTempo;
      varying vec3 vW, vN, vC; varying float vSp;
      ${GLSL_COMUNE}
      vec2 rot2(vec2 p, float a) { return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
      void main() {
        vec3 p = position, n = normal;
        float f = aIst.w;
        // mangiare: il collo si distende in avanti e giù fino all'acqua e risale (ognuno col suo ritmo), la testa
        // fruga di lato; da fermo il collo ondeggia appena
        float ph = fract(uTempo * S(floor(40.0 + f * 30.0)) + f * 3.0);
        float giu = smoothstep(0.05, 0.2, ph) * (1.0 - smoothstep(0.62, 0.78, ph));
        if (aParte.x > 0.5 && aParte.x < 1.5) {
          float w = aParte.y;
          float a = -giu * (0.96 + 1.84 * w);
          p.xy = vec2(0.2, 0.98) + rot2(p.xy - vec2(0.2, 0.98), a) * (1.0 + 0.55 * w * giu);
          n.xy = rot2(n.xy, a);
          p.z += sin(uTempo * W(500.0) + f * 20.0) * 0.05 * giu * w;
          p.x += sin(uTempo * W(70.0) + f * 13.0) * 0.02 * w * (1.0 - giu);
        }
        // il corpo (col collo) si piega appena in avanti quando mangia, e respira
        if (aParte.x < 1.5) {
          p.xy = rot2(p.xy - vec2(0.0, 0.9), -giu * 0.12) + vec2(0.0, 0.9);
          n.xy = rot2(n.xy, -giu * 0.12);
          p.y += sin(uTempo * W(90.0) + f * 9.0) * 0.006;
        }
        // una zampa sola: l'altra ripiegata sotto la pancia
        if (aIst2.z > 0.5 && aParte.x > 2.5) { p.y = 0.86 - (0.86 - p.y) * 0.3; p.x -= 0.05; }
        // chi cammina gira piano in tondo (raggio aIst2.w), sempre in avanti, a un passo al secondo
        float yaw = aIst.z;
        vec2 o = vec2(0.0);
        if (aIst2.w > 0.0) {
          float th = uTempo * W(floor(24.0 + f * 12.0)) + f * 6.2832;
          o = aIst2.w * vec2(cos(th), sin(th));
          yaw = th + 1.5708;
          float sw = sin(uTempo * W(1200.0) + f * 30.0) * 0.32;
          if (aParte.x > 1.5) { float s = aParte.x < 2.5 ? 1.0 : -1.0; p.xy = rot2(p.xy - vec2(0.0, 0.9), sw * s) + vec2(0.0, 0.9); }
        }
        p *= aIst2.y;
        float cy = cos(yaw), sy = sin(yaw);
        vec3 w = vec3(aIst.x + o.x + p.x * cy - p.z * sy, p.y - 0.06, aIst.y + o.y + p.x * sy + p.z * cy);
        vec3 nw = vec3(n.x * cy - n.z * sy, n.y, n.x * sy + n.z * cy);
        float sp = aIst2.x;
        w.y *= sp; nw.y *= sp;
        vW = w; vN = nw; vC = color; vSp = sp;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo;
      uniform float uPronto, uTempo;
      varying vec3 vW, vN, vC; varying float vSp;
      ${GLSL_COMUNE}
      ${GLSL_FBM_T}
      ${GLSL_LUCE_SA}
      ${GLSL_FOSCHIA_SA}
      ${GLSL_NUVOLE_SA}
      void main() {
        float sp = vSp;
        if (sp < 0.0 && vW.y > 0.0) discard;
        vec3 n = normalize(vN); n.y *= sp;
        bool fronte = gl_FrontFacing;
        if (sp < 0.0) fronte = !fronte;                  // lo specchio è ribaltato nel vertice: il giro si inverte
        if (!fronte) n = -n;
        vec3 P = vec3(vW.x, vW.y * sp, vW.z);
        vec3 v = -normalize(vec3(vW.x - cameraPosition.x, (vW.y - cameraPosition.y) * sp, vW.z - cameraPosition.z));
        vec3 c = luceSale(vC, n, v, smoothstep(-0.1, 0.5, P.y) * 0.4 + 0.6, 1.0) * tintaNuvSa(ombraNuvSa(P.xz));
        c = foschiaSa(c, P, 40.0, 260.0, 0.85);
        if (sp < 0.0) c *= ${SPECCHIO_SA};
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fenicotteri'; m.frustumCulled = false; m.renderOrder = -1150;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Uno stormo di fenicotteri in volo, alto sopra la piana: collo teso avanti, zampe dritte dietro, ali rosa coi
// remiganti neri che battono (la parte di fuori in ritardo). Attraversano il cielo da sinistra a destra in fila larga,
// un passaggio al minuto (periodico); con la loro copia specchiata per le pozze. Modello locale: x avanti, z le ali.
// ---------------------------------------------------------------------------------------------
function geometriaFenicotteroVolo() {
  const parti = [];
  const metti = (g, col, ala = 0) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const n = ng.attributes.position.count;
    const c = new Float32Array(n * 3), d = new Float32Array(n * 2);
    _c.set(col);
    for (let i = 0; i < n; i++) { c.set([_c.r, _c.g, _c.b], i * 3); d.set([ala, 0], i * 2); }
    ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
    ng.setAttribute('aParte', new THREE.BufferAttribute(d, 2));
    if (ng.attributes.uv) ng.deleteAttribute('uv');
    parti.push(ng);
  };
  const corpo = new THREE.SphereGeometry(1, 10, 6);
  corpo.scale(0.32, 0.12, 0.12);
  metti(corpo, '#f6a2b8');
  const tubo = (A, B, r0, r1, col) => {
    const d = new THREE.Vector3().subVectors(B, A);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), 5, 1, true);
    g.translate(0, d.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(A.x, A.y, A.z);
    metti(g, col);
  };
  tubo(new THREE.Vector3(0.26, 0.02, 0), new THREE.Vector3(0.86, -0.05, 0), 0.04, 0.026, '#f5a0b6');
  const testa = new THREE.SphereGeometry(0.05, 7, 5);
  testa.translate(0.89, -0.05, 0);
  metti(testa, '#f7a9be');
  const becco = new THREE.ConeGeometry(0.022, 0.12, 5);
  becco.rotateZ(-PI / 2 - 0.5);
  becco.translate(0.96, -0.08, 0);
  metti(becco, '#2a2228');
  for (const s of [-1, 1]) tubo(new THREE.Vector3(-0.24, -0.03, s * 0.03), new THREE.Vector3(-0.98, -0.07, s * 0.035), 0.014, 0.011, '#ee8ea6');
  // le ali: la parte vicino al corpo rosa corallo, la punta coi remiganti neri (aParte: 1 dentro, 2 fuori)
  for (const s of [-1, 1]) {
    const q = (a, b, c, d, col, ala) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.computeVertexNormals();
      metti(g, col, ala);
    };
    q([0.18, 0.02, s * 0.08], [-0.14, 0.02, s * 0.08], [-0.16, 0.02, s * 0.5], [0.12, 0.02, s * 0.5], '#f0748f', 1);
    q([0.12, 0.02, s * 0.5], [-0.16, 0.02, s * 0.5], [-0.32, 0.02, s * 0.9], [-0.06, 0.02, s * 0.88], '#262028', 2);
  }
  const g = mergeGeo(parti);
  for (const p of parti) p.dispose();
  return g;
}

function salineStormo(R, L, st, cielo) {
  const geo = R(geometriaFenicotteroVolo());
  // posto nella fila (avanti, su, di lato), fase del battito, scala
  const fila = [[0, 0, 0], [-2.6, -0.5, -2.3], [-2.4, 0.4, 2.5], [-5.3, -0.9, -4.7], [-5.0, 0.6, 4.9], [-8.1, -1.3, -7.2], [-7.7, 0.3, 7.6]];
  const n = fila.length * 2;
  const a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 4);
  fila.forEach(([dx, dy, dz], i) => {
    for (const [k, sp] of [[0, 1], [1, -1]]) {
      a1.set([dx, dy, dz, hash(i * 2.3 + 0.7)], (i * 2 + k) * 4);
      a2.set([sp, 0.95 + 0.1 * hash(i * 5.1 + 0.2), 0, 0], (i * 2 + k) * 4);
    }
  });
  geo.setAttribute('aIst', new THREE.InstancedBufferAttribute(a1, 4));
  geo.setAttribute('aIst2', new THREE.InstancedBufferAttribute(a2, 4));
  geo.instanceCount = n;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tCielo: { value: cielo.tCielo }, uTempo: st.tempo, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aIst, aIst2;
      attribute vec2 aParte;
      uniform float uTempo;
      varying vec3 vW, vN, vC; varying float vSp;
      ${GLSL_COMUNE}
      void main() {
        vec3 p = position, n = normal;
        float f = aIst.w;
        // il battito: la parte dentro ruota attorno alla spalla, la punta in ritardo attorno al gomito
        float ph = uTempo * W(floor(2600.0 + f * 500.0)) + f * 40.0;
        if (aParte.x > 0.5) {
          float s = sign(p.z), r = abs(p.z) - 0.08, sy = n.y < 0.0 ? -1.0 : 1.0;
          float a = sin(ph) * 0.55 + 0.12;
          float y = r * sin(a), z = 0.08 + r * cos(a);
          if (aParte.x > 1.5) {
            float r2 = abs(p.z) - 0.5;
            float a2 = a + sin(ph - 0.7) * 0.35;
            y = 0.42 * sin(a) + r2 * sin(a2);
            z = 0.08 + 0.42 * cos(a) + r2 * cos(a2);
            n = sy * vec3(0.0, cos(a2), -s * sin(a2));
          } else {
            n = sy * vec3(0.0, cos(a), -s * sin(a));
          }
          p.y += y; p.z = s * z;
        }
        p.y -= sin(ph) * 0.03;                                    // il corpo va su e giù col battito
        // la rotta: da sinistra a destra a 18-23 m d'altezza, un passaggio al minuto; ondeggia piano
        float x = -500.0 + 1000.0 * fract(uTempo * S(20.0) + 0.42);
        vec3 c0 = vec3(x, 21.0 + sin(uTempo * W(37.0)) * 1.5, -104.0 + sin(uTempo * W(23.0)) * 3.0);
        vec3 w = c0 + aIst.xyz + vec3(0.0, sin(uTempo * W(90.0) + f * 6.0) * 0.25, 0.0) + p * 1.15 * aIst2.y;
        float sp = aIst2.x;
        w.y *= sp; n.y *= sp;
        vW = w; vN = n; vC = color; vSp = sp;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo;
      uniform float uPronto;
      varying vec3 vW, vN, vC; varying float vSp;
      ${GLSL_COMUNE}
      ${GLSL_LUCE_SA}
      ${GLSL_FOSCHIA_SA}
      void main() {
        float sp = vSp;
        if (sp < 0.0 && vW.y > 0.0) discard;
        vec3 n = normalize(vN); n.y *= sp;
        bool fronte = gl_FrontFacing;
        if (sp < 0.0) fronte = !fronte;
        if (!fronte) n = -n;
        vec3 P = vec3(vW.x, vW.y * sp, vW.z);
        vec3 v = -normalize(vec3(vW.x - cameraPosition.x, (vW.y - cameraPosition.y) * sp, vW.z - cameraPosition.z));
        vec3 c = luceSale(vC, n, v, 1.0, 1.0);
        // la luce del sole passa attraverso le ali rosa
        c += vC * SOLE_SA * max(-dot(n, L_SA), 0.0) * 0.4;
        c = foschiaSa(c, P, 40.0, 260.0, 0.85);
        if (sp < 0.0) c *= ${SPECCHIO_SA};
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'stormo'; m.frustumCulled = false; m.renderOrder = -1140;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Le ombre sul sale: decalcomanie a terra che moltiplicano quello che c'è sotto (fusione DstColor + SrcAlpha:
// scuriscono e possono anche schiarire). Ombre azzurre-lilla, allungate verso dove cade la luce del sole; più scure al
// piede delle cose. Sotto la passerella le righe di luce fra le assi; sotto i cristalli l'ombra prende il loro colore e
// la luce passata attraverso disegna caustiche che si muovono piano.
// Ogni ombra: { x, z, h (altezza), l (raggio del piede), forza, tinta, cristallo } oppure lunga { ..., yaw, w }.
// ---------------------------------------------------------------------------------------------
function salineOmbre(R, st, ombre) {
  const pos = [], uv = [], o4 = [], tin = [], rap = [], idx = [];
  ombre.forEach((s, i) => {
    let ux, uz, a, b, cx, cz, s0, tipo;
    if (s.yaw != null) {
      ux = Math.sin(s.yaw); uz = Math.cos(s.yaw);
      a = s.l + 0.15; b = s.w;
      const sp = s.h * LUNGA_SA;
      cx = s.x + OMBRA_SA.x * sp; cz = s.z + OMBRA_SA.y * sp;
      s0 = a; tipo = 1;
    } else {
      ux = OMBRA_SA.x; uz = OMBRA_SA.y;
      const lun = s.h * LUNGA_SA;
      a = lun / 2 + s.l; b = s.l;
      cx = s.x + (ux * lun) / 2; cz = s.z + (uz * lun) / 2;
      s0 = -(lun / 2) / a; tipo = s.cristallo ? 2 : 0;
    }
    const vx = -uz, vz = ux;
    const base = pos.length / 3;
    _c.set(s.tinta ?? '#ffffff');
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(cx + ux * a * p + vx * b * q, 0.02, cz + uz * a * p + vz * b * q);
      uv.push(p, q);
      o4.push(s0, s.forza ?? 0.7, tipo, s.fase ?? hash(i * 1.37 + 0.4));
      tin.push(_c.r, _c.g, _c.b);
      rap.push(a / b);
    }
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aO', new THREE.Float32BufferAttribute(o4, 4));
  geo.setAttribute('aTinta', new THREE.Float32BufferAttribute(tin, 3));
  geo.setAttribute('aRap', new THREE.Float32BufferAttribute(rap, 1));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: st.tempo, tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      attribute vec4 aO; attribute vec3 aTinta; attribute float aRap;
      varying vec2 vL, vXZ; varying vec4 vO; varying vec3 vT; varying float vRap;
      void main() {
        vL = uv; vO = aO; vT = aTinta; vRap = aRap;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      uniform sampler2D tRumore;
      varying vec2 vL, vXZ; varying vec4 vO; varying vec3 vT; varying float vRap;
      ${GLSL_COMUNE}
      ${GLSL_NUVOLE_SA}
      ${GLSL_OMBRA_CRI_SA}
      void main() {
        float s = vL.x, t = vL.y, tipo = vO.z;
        vec3 ombra = lin(vec3(0.58, 0.65, 0.9));
        vec3 M;
        if (tipo > 1.5) {
          // i cristalli (la stessa ombra che si calcola sui cumuli alla loro base). Fuori dall'ombra e lontano dal
          // piede non c'è niente da fare: via subito (le ombre lunghe coprono molto schermo)
          float k0 = clamp((s - vO.x) / max(1.0 - vO.x, 0.01), 0.0, 1.0);
          float d0 = pow((s - vO.x) * vRap, 2.0) + t * t;
          if (length(vec2(s, t / mix(1.0, 0.42, k0))) > 1.0 && d0 > 5.6) discard;
          M = ombraCri(s, t, vO.x, vRap, vT, vO.w, vO.y);
        } else {
          float a, r;
          if (tipo > 0.5) {
            r = pow(pow(abs(s), 6.0) + pow(abs(t), 6.0), 1.0 / 6.0);
            a = 1.0 - smoothstep(0.72, 1.0, r);
            float fessura = smoothstep(0.36, 0.44, abs(fract(s * vO.x / 0.2) - 0.5));
            a *= 1.0 - 0.6 * fessura;
          } else {
            float k = clamp((s - vO.x) / max(1.0 - vO.x, 0.01), 0.0, 1.0);
            r = length(vec2(s, t / mix(1.0, 0.42, k)));
            a = 1.0 - smoothstep(0.5, 1.0, r);
            // più scuro al piede (raggio del piede = 1 in t; lungo s si misura col rapporto a / l)
            float piede = exp(-(pow((s - vO.x) * vRap, 2.0) + t * t) * 2.2);
            a = clamp(a * 0.8 + piede * 0.4, 0.0, 1.0);
          }
          M = mix(vec3(1.0), ombra, a * vO.y);
        }
        // all'ombra di una nuvola il sole non c'è: le ombre delle cose quasi spariscono
        M = mix(vec3(1.0), M, 1.0 - 0.8 * ombraNuvSa(vXZ));
        if (abs(M.r - 1.0) + abs(M.g - 1.0) + abs(M.b - 1.0) < 0.01) discard;
        vec3 m = pow(max(M, vec3(0.0)), vec3(1.0 / 2.2));
        float al = clamp(min(min(m.r, m.g), m.b), 0.0, 1.0);
        gl_FragColor = vec4(clamp(m - al, 0.0, 1.0), al);
      }`,
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'ombre'; m.renderOrder = -590; m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Dove stanno le cose
// ---------------------------------------------------------------------------------------------
// mucchi di sale: x, z, raggio, altezza, profilo (coni col piede appena allargato, uno diverso dall'altro)
const MUCCHI_SA = [
  // la fila a sinistra, dietro la pozza dei fenicotteri
  [-13.6, -63.8, 2.4, 1.9, 1.15], [-18.2, -65.0, 3.1, 2.5, 1.1], [-21.8, -65.7, 2.2, 1.6, 1.2], [-26.6, -66.9, 2.8, 2.2, 1.12],
  [-30.2, -67.7, 2.1, 1.6, 1.2], [-35.0, -68.9, 3.0, 2.4, 1.1],
  // la fila a destra, davanti alle vasche
  [28.6, -82.2, 2.6, 2.0, 1.15], [32.6, -83.5, 2.1, 1.6, 1.2], [37.8, -84.9, 3.1, 2.5, 1.1], [42.0, -86.0, 2.3, 1.8, 1.18],
  [46.4, -87.1, 2.7, 2.1, 1.12],
  // il mucchio del cantiere vicino, con la pala piantata
  [16.6, -12.4, 1.2, 0.85, 1.2],
];
// le bandiere stinte sui pali (x, z, altezza, colore): danno il verso del vento e un poco di colore caldo
const BANDIERE_SA = [
  [12.9, -8.4, 2.7, '#d65a40'], [-12.9, -17.4, 2.4, '#e0a23e'], [23.2, -60.4, 3.2, '#d65a40'], [-29.6, -64.6, 2.6, '#e57d3c'],
  [35.6, -91.2, 2.4, '#e0a23e'], [61.0, -104.2, 2.4, '#d65a40'], [66.2, -104.0, 4.4, '#3fa7a2'],
];
// zolle di sale basse ai lati, davanti
const ZOLLE_SA = [
  [-13.6, -6.9, 0.55, 0.16], [-17.8, -2.4, 0.65, 0.2], [-22.6, 0.2, 0.5, 0.15], [-24.6, -6.4, 0.75, 0.24], [-14.2, 5.2, 0.45, 0.13],
  [18.8, -5.2, 0.6, 0.18], [22.2, -1.6, 0.45, 0.14], [24.9, -7.6, 0.7, 0.22], [13.8, 4.6, 0.4, 0.12],
];
// la passerella: dal lato destro, vicino, fino in mezzo alla piana (passa sopra due pozze)
const PASSERELLA_SA = [[13.4, -6.3], [14.6, -14], [16.2, -22.5], [17.8, -31.5], [19.4, -41], [21.2, -51], [22.6, -60]];
// i fenicotteri: x, z, verso, fase, scala; chi sta su una zampa, chi cammina (raggio del giro)
const FENICOTTERI = [
  // nella pozza rosa a sinistra, in piedi nell'acqua (col loro riflesso)
  { x: -19.25, z: -29.0, yaw: 0.2, fase: 0.11, scala: 0.95 },
  { x: -17.1, z: -30.96, yaw: 2.9, fase: 0.47, scala: 0.9, unaZampa: true },
  { x: -16.9, z: -27.8, yaw: -0.4, fase: 0.73, scala: 1.0, cammina: 1.1 },
  { x: -15.27, z: -29.25, yaw: 3.4, fase: 0.29, scala: 0.92 },
  { x: -14.63, z: -26.9, yaw: 0.6, fase: 0.86, scala: 0.97 },
  { x: -13.28, z: -29.8, yaw: 2.4, fase: 0.62, scala: 0.88, unaZampa: true },
  { x: -13.19, z: -27.7, yaw: 1.2, fase: 0.05, scala: 0.93 },
  { x: -20.26, z: -30.7, yaw: -2.6, fase: 0.38, scala: 0.9 },
  // nella pozza rosa dietro, in quella lontana e nella vasca rosa vicino al mulino
  { x: -27.5, z: -50.2, yaw: 0.9, fase: 0.52, scala: 0.95 },
  { x: -22.0, z: -51.2, yaw: 2.2, fase: 0.17, scala: 0.9, unaZampa: true },
  { x: -19.6, z: -49.8, yaw: -0.8, fase: 0.79, scala: 0.97 },
  { x: -26, z: -125.5, yaw: 0.3, fase: 0.21, scala: 1.0, cammina: 2.0 },
  { x: -19, z: -127, yaw: 2.8, fase: 0.57, scala: 0.95 },
  { x: -15, z: -124.5, yaw: -0.5, fase: 0.91, scala: 1.0 },
  { x: -23, z: -128.5, yaw: 1.9, fase: 0.33, scala: 0.92, unaZampa: true },
  { x: 40.0, z: -95.2, yaw: 0.4, fase: 0.68, scala: 0.95 },
  { x: 43.2, z: -96.6, yaw: 2.7, fase: 0.14, scala: 0.9 },
];

// =============================================================================================
// La costruzione dell'arena
// =============================================================================================
function costruisciSaline(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-saline';
  const agg = [];
  const tempo = { value: 0 };
  agg.push((dt, t) => { tempo.value = t % PERIODO; });
  const st = { tempo };
  const L = caricatore(R, CARTELLA);

  // Luci per i lottatori: il sole alto e bianco da davanti a sinistra, un controluce azzurro di lato da dietro,
  // il cielo sopra e il sale bianco che rimbalza la luce da sotto.
  const luce = new THREE.DirectionalLight('#fff6ea', 2.3);
  luce.position.set(-7, 15, 10);
  const contro = new THREE.DirectionalLight('#d4e6ff', 0.9);
  contro.position.set(9, 5, -12);
  const emisfero = new THREE.HemisphereLight('#cfe2ff', '#fff6ee', 1.25);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#f2eefc', 60, 470);

  // il fondale: cielo con le nuvole, i monti lontani (e il loro specchio)
  const cielo = salineCielo(R, L, st);
  gruppo.add(cielo.mesh);
  gruppo.add(...salineArco(R, L.tex('saline_monti.webp'), st, L.pronto, { r: SA.monti.r, y0: SA.monti.y0, y1: SA.monti.y1, nome: 'monti', ordine: -650 }));

  // la crosta di sale coi buchi delle pozze, e le pozze
  const pozze = POZZE.map((p, i) => ({ ...p, contorno: contornoPozza(p, i, p.rx > 9 ? 64 : 48) }));
  gruppo.add(salinePavimento(R, L, st, cielo, pozze));
  gruppo.add(salinePozze(R, L, st, cielo, pozze));

  // i cristalli (coi cumuli di sale alla base, che vanno con le altre cose di sale)
  const out = { cime: [], ombre: [], mulino: null };
  const Ck = new Costruttore(), Cp = new Costruttore();
  for (const g of GRAPPOLI) grappolo(Ck, Cp, g, out);
  specchia(Ck);
  const cristalli = new THREE.Mesh(Ck.geometria(R), materialeCristalli(R, L, st, cielo));
  cristalli.name = 'cristalli'; cristalli.renderOrder = -1100; cristalli.frustumCulled = false;
  gruppo.add(cristalli);

  // i segni del lavoro
  for (const [x, z, r, h, e] of MUCCHI_SA) {
    mucchio(Cp, x, z, r, h, Math.round(x * 7 - z * 3), e);
    out.ombre.push({ x, z, h, l: r * 0.85, forza: 0.55 });
  }
  BANDIERE_SA.forEach(([x, z, h, col], i) => bandiera(Cp, x, z, h, col, 401 + i));
  // le zolle sono la crosta stessa sollevata (la stessa crosta della piana, senza ombra di cristalli)
  for (const [x, z, r, h] of ZOLLE_SA) mucchio(Cp, x, z, r, h, Math.round(x * 5 - z * 11), 0.8, 0, { cx: x, cz: z, H: 0, fase: 0, tinta: '#ffffff' });
  passerella(Cp, PASSERELLA_SA, 71, out, 2);
  carriola(Cp, 15.3, -10.0, PI - 0.155, out);
  pala(Cp, [16.05, 0.47, -12.05], new THREE.Vector3(-0.45, 0.85, 0.3).normalize().toArray(), 1.15);
  paletti(Cp, [[-12.5, -60.5], [-18, -61.6], [-23.5, -62.8], [-29, -64]], 83, 1.0, 0.06);
  for (const p of POZZE) if (p.vasca) argini(Cp, p);
  casotto(Cp, 69, -106.5, Math.atan2(-69, 14 + 106.5), out);
  mulino(Cp, out);
  specchia(Cp, 'parte');
  const cose = new THREE.Mesh(Cp.geometria(R), materialeSaline(R, L, st, cielo, out.mulino));
  cose.name = 'saline-lavoro'; cose.renderOrder = -1050; cose.frustumCulled = false;
  gruppo.add(cose);

  gruppo.add(salineFenicotteri(R, L, st, cielo, FENICOTTERI));
  gruppo.add(salineStormo(R, L, st, cielo));
  gruppo.add(salineOmbre(R, st, out.ombre));
  gruppo.add(salineBagliori(R, st, out.cime));

  // la foschia chiara sulla piana lontana
  gruppo.add(tettiVeli(R, st, [
    { x: 0, y: -1, z: -235, w: 640, h: 20, alfa: 0.34, colore: '#f3f1fd', vel: 2, scala: 0.012, seme: 0.21, cima: 0.38 },
    { x: -40, y: -1, z: -120, w: 260, h: 8, alfa: 0.22, colore: '#f6f1fb', vel: 3, scala: 0.028, seme: 0.57, cima: 0.42 },
    { x: 70, y: -1, z: -140, w: 200, h: 9, alfa: 0.22, colore: '#f3f2fd', vel: 3, scala: 0.03, seme: 0.83, cima: 0.42, ry: -0.3 },
  ]));

  // scintille nell'aria (pulviscolo di sale nel sole) e polvere di sale che il vento porta, bassa, ai lati
  gruppo.add(tettiParticelle(R, {
    nome: 'scintille', n: 110, seme: 91, tempo, forma: 3, lati: 2, additivo: true,
    min: [-34, 0.3, -46], taglia: [68, 10, 40], dim: [0.08, 0.2], vel: [1, 0, 0], oscilla: [0.5, 0.35, 0.5],
    colore: '#ffffff', colore2: '#d8ecff', opacita: 0.9, ordine: 4,
  }));
  gruppo.add(tettiParticelle(R, {
    nome: 'polvere-sale', n: 70, seme: 37, tempo, forma: 0, lati: 2,
    min: [-28, 0.0, -14], taglia: [56, 1.6, 18], dim: [0.06, 0.18], vel: [3, 0, 0], oscilla: [0.5, 0.2, 0.3],
    colore: '#ffffff', colore2: '#ece8f8', opacita: 0.55, ordine: 4,
  }));

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of agg) f(dt, t); },
    impatti: { seme: 5503, detriti: ['#ffffff', '#e4f6ff', '#9fd6ff', '#b7a4ff', '#f0e9ff', '#7fe0e6'], polvere: ['#ffffff', '#c5d1f0'] },
  };
}

// =============================================================================================
// Registrazione
// =============================================================================================

registraArena({
  id: 'tetti',
  nome: 'Tetti di Porto Vela',
  descrizione: 'Una grande terrazza di cotto sopra una cittadina di mare al tramonto: case pastello a gradoni, il campanile, i panni stesi e il mare che brilla d’oro.',
  coloreTema: '#ff8a5c',
}, costruisciTetti);
registraArena({
  id: 'saline',
  nome: 'Saline di Cristallo',
  descrizione: 'Una distesa di sale sotto il sole caldo: crosta a celle con le ombre azzurre, pozze a specchio coi fenicotteri, il vecchio mulino e grappoli di cristallo viola e indaco fino all’orizzonte.',
  coloreTema: '#4fd2dc',
}, costruisciSaline);
