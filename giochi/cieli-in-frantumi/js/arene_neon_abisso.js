// Due arene originali di «Cieli in frantumi»: «Viale dei Neon» e «Abisso di Corallo».
//
// Viale dei Neon: notte di pioggerella in una metropoli del futuro. Si combatte all'incrocio di un viale
// che corre verso -z tra due file di palazzi pieni di insegne (parole e segni inventati); a metà strada passa un
// viadotto col treno sopraelevato, dietro i grattacieli e una grande carpa di luce. Asfalto bagnato con le pozzanghere
// che riflettono le insegne, vapore dai tombini, pioggerella, droni e auto volanti.
// Abisso di Corallo: sott'acqua, su un ripiano di sabbia al bordo di una barriera corallina, davanti a un arco di
// pietra antico coperto di coralli; oltre il ripiano il blu profondo con le guglie lontane e i raggi di luce.
//
// Tutto è fatto col codice: geometrie modellate e unite (poche draw call), shader per finestre, insegne, riflessi,
// acqua, caustiche e creature; le uniche immagini (atlante delle insegne, distributori, asfalto, caustiche, gorgonie)
// le dipinge assets/arene_neon_abisso/pittura.py.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11]; la camera guarda
// verso -z da z ≈ +8…+18. Il fondale comincia da z = -6; davanti solo cose basse ai lati (|x| > 13).
// Tempo negli shader: uTempo = t % PER, e tutte le animazioni degli shader sono periodiche in PER (frequenze e
// velocità arrotondate con W() e V()), così dopo ore non c'è nessun salto.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { GLSL_RUMORE, clamp } = KIT;
const { caricatore, texturaRumore, GLSL_FBM_T, GLSL_DITHER } = KIT_DIPINTI;
const CARTELLA = new URL('../assets/arene_neon_abisso/', import.meta.url).href;
const PI = Math.PI;
const GR = PI / 180;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

// ---- tempo periodico degli shader ----
const PER = 600;
// pulsazione (rad/s) vicina a f Hz che fa un numero intero di giri in PER secondi
const W = (f) => ((Math.max(1, Math.round(f * PER)) * 2 * PI) / PER).toFixed(6);
// velocità vicina a v che in PER secondi fa un numero intero di giri lunghi 'giro'
const V = (v, giro = 1) => ((Math.round((v * PER) / giro) * giro) / PER).toFixed(6);
const col = (h) => new THREE.Color(h);
const lin = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

const GLSL_HASH = /* glsl */`
  float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;
// Pozzanghere del Viale dei Neon (chiazze di 1-3 m, più frequenti lungo i cordoli): le usano il suolo e i riflessi.
const GLSL_POZZA = /* glsl */`
  float pozzaIn(vec2 xz) {
    float p = fbmT(xz * 0.42 + vec2(3.7, 1.3)) * 0.7 + fbmT2(xz * 1.3 + 2.0) * 0.3;
    p += 0.07 * smoothstep(6.5, 9.8, abs(xz.x)) * step(xz.y, -9.0);
    return smoothstep(0.56, 0.62, p);
  }`;

// =============================================================================================
// Fabbrica: accumula triangoli (posizione, normale, colore) e li dà come una sola geometria (una draw call).
// =============================================================================================
const ASSI = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const FACCIA = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };

class Fabbrica {
  constructor() { this.p = []; this.n = []; this.c = []; this.extra = []; this.x = null; }
  // valori extra per vertice (stessa lunghezza per tutti i vertici: es. [ondeggia, fase, …])
  con(x) { this.x = x; return this; }
  v(x, y, z, nx, ny, nz, c) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b);
    if (this.x) this.extra.push(...this.x);
  }
  tri(a, b, c, k) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.v(a[0], a[1], a[2], nx, ny, nz, k); this.v(b[0], b[1], b[2], nx, ny, nz, k); this.v(c[0], c[1], c[2], nx, ny, nz, k);
  }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  // scatola: centro, misure intere, rotazione attorno a y; 'senza' = facce da saltare (FACCIA.ny | …)
  scatola(cx, cy, cz, sx, sy, sz, k, ry = 0, senza = 0) {
    const h = [sx / 2, sy / 2, sz / 2], cr = Math.cos(ry), sr = Math.sin(ry);
    const rot = (v) => [v[0] * cr + v[2] * sr, v[1], -v[0] * sr + v[2] * cr];
    const misura = (v) => Math.abs(v[0]) * h[0] + Math.abs(v[1]) * h[1] + Math.abs(v[2]) * h[2];
    ASSI.forEach(([N, T, B], i) => {
      if (senza & (1 << i)) return;
      const hn = misura(N), ht = misura(T), hb = misura(B);
      const n = rot(N), t = rot(T), b = rot(B);
      const P = (st, sb) => [cx + n[0] * hn + t[0] * ht * st + b[0] * hb * sb, cy + n[1] * hn + t[1] * ht * st + b[1] * hb * sb, cz + n[2] * hn + t[2] * ht * st + b[2] * hb * sb];
      const a = P(-1, -1), bb = P(1, -1), c = P(1, 1), d = P(-1, 1);
      for (const q of [a, bb, c, a, c, d]) this.v(q[0], q[1], q[2], n[0], n[1], n[2], k);
    });
  }
  // tubo (cilindro o tronco di cono) da a a b, con normali lisce; tappi facoltativi
  tubo(a, b, r0, r1, lati, k, tappi = false) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1;
    const ax = [d[0] / L, d[1] / L, d[2] / L];
    const rif = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [ax[1] * rif[2] - ax[2] * rif[1], ax[2] * rif[0] - ax[0] * rif[2], ax[0] * rif[1] - ax[1] * rif[0]];
    const lu = Math.hypot(...u); u = u.map((x) => x / lu);
    const w = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
    const anello = (c, r, i) => {
      const t = (i / lati) * PI * 2, cs = Math.cos(t), sn = Math.sin(t);
      const n = [u[0] * cs + w[0] * sn, u[1] * cs + w[1] * sn, u[2] * cs + w[2] * sn];
      return { p: [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n };
    };
    for (let i = 0; i < lati; i++) {
      const p0 = anello(a, r0, i), p1 = anello(a, r0, i + 1), q0 = anello(b, r1, i), q1 = anello(b, r1, i + 1);
      for (const s of [p0, p1, q1, p0, q1, q0]) this.v(s.p[0], s.p[1], s.p[2], s.n[0], s.n[1], s.n[2], k);
      if (tappi) { this.tri(b, q0.p, q1.p, k); this.tri(a, p1.p, p0.p, k); }
    }
  }
  // cavo che pende fra due punti (freccia f al centro), sezione a 'lati' lati
  cavo(a, b, f, r, k, seg = 10, lati = 4) {
    let prima = a;
    for (let i = 1; i <= seg; i++) {
      const t = i / seg;
      const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - f * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      this.tubo(prima, q, r, r, lati, k);
      prima = q;
    }
  }
  get conta() { return this.p.length / 3; }
  geometria(nomeExtra = null, dimExtra = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (nomeExtra) g.setAttribute(nomeExtra, new THREE.Float32BufferAttribute(this.extra, dimExtra));
    g.computeBoundingSphere();
    return g;
  }
}

// Arco di cilindro verticale col centro in (0, 14): r raggio, da y0 a y1, θ da -110° a +110°.
function geometriaArco(r, y0, y1, n = 110) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const th = (-110 + (220 * i) / n) * GR, x = Math.sin(th) * r, z = 14 - Math.cos(th) * r;
    pos.push(x, y0, z, x, y1, z);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// Cupola che segue la camera (niente parallasse sull'orizzonte), disegnata per prima.
function cupola(R, mat, nome) {
  const m = new THREE.Mesh(R(new THREE.SphereGeometry(400, 48, 24)), mat);
  m.name = nome; m.renderOrder = -1000; m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => { m.position.copy(cam.position); if (m.parent) m.parent.worldToLocal(m.position); m.updateMatrixWorld(); };
  return m;
}

// Un quadratino per istanza (InstancedBufferGeometry): base per particelle, riflessi, aloni, droni.
function quadIstanze(R, n, attributi) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = R(new THREE.InstancedBufferGeometry());
  g.setIndex(quad.index);
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  for (const [nome, dim, dati] of attributi) g.setAttribute(nome, new THREE.InstancedBufferAttribute(dati instanceof Float32Array ? dati : new Float32Array(dati), dim));
  g.instanceCount = n;
  quad.dispose();
  return g;
}

const FOG_U = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

// =============================================================================================
// ARENA 1 — «Viale dei Neon»
// =============================================================================================
const NE = {
  marciapiede: 10, facciata: 13.5, fronte: -9, viadotto: -58,
  isolati: [[-9, -29], [-32.5, -52], [-64, -99], [-103, -147], [-152, -205]],
};
const PAL = {
  magenta: '#ff3fd2', ciano: '#3fe6ff', viola: '#a46bff', rosa: '#ff70b8', arancio: '#ffad3a', giallo: '#ffe066',
  bianco: '#f6eeff', rosso: '#ff4361', verde: '#4dffc6',
};
const COPPIE = [['magenta', 'ciano'], ['ciano', 'magenta'], ['viola', 'rosa'], ['arancio', 'magenta'], ['rosa', 'ciano'],
  ['rosso', 'arancio'], ['verde', 'viola'], ['ciano', 'viola'], ['giallo', 'rosa'], ['magenta', 'arancio'], ['bianco', 'magenta'], ['rosa', 'giallo']];
const PANNELLI = ['#ffe6cf', '#d6f4ff', '#ffd6ef', '#fff0b3', '#e6dbff'];
// celle dell'atlante (pixel, y in giù) e la frazione occupata dal contenuto (il resto è il margine del bagliore)
const CELLE = {
  v: (k) => ({ x: k * 256, y: 0, w: 256, h: 1024, fx: 160 / 256, fy: 928 / 1024 }),
  o4: (k) => ({ x: k * 1024, y: 1024, w: 1024, h: 256, fx: 928 / 1024, fy: 160 / 256 }),
  o2: (k) => ({ x: k * 512, y: 1280, w: 512, h: 256, fx: 416 / 512, fy: 160 / 256 }),
  q: (k) => ({ x: k * 256, y: 1536, w: 256, h: 256, fx: 160 / 256, fy: 160 / 256 }),
  led: (k) => ({ x: 0, y: 1792 + k * 128, w: 2048, h: 128, fx: 1, fy: 1 }),
};
const LAMPADA = CELLE.q(5);

// Luci della scena (le stesse negli shader dell'arena, così lottatori e fondale hanno la stessa luce).
const LUCI_NEON = {
  a: { dir: [-0.75, 0.42, -0.5], col: '#ff4fd8', i: 2.2 },      // magenta di taglio da sinistra
  b: { dir: [0.78, 0.38, -0.5], col: '#3fe0ff', i: 2.0 },       // ciano di taglio da destra
  c: { dir: [0.1, 0.55, 1.0], col: '#b8a6ff', i: 1.1 },         // riempimento viola da davanti
  cielo: '#6d55b8', terra: '#3a2045', emisfero: 1.15,
};
function uniformiLuci(L) {
  const d = (v) => new THREE.Vector3(...v).normalize();
  const k = (c, i) => new THREE.Color(c).multiplyScalar(i / PI);
  return {
    uDirA: { value: d(L.a.dir) }, uColA: { value: k(L.a.col, L.a.i) },
    uDirB: { value: d(L.b.dir) }, uColB: { value: k(L.b.col, L.b.i) },
    uDirC: { value: d(L.c.dir) }, uColC: { value: k(L.c.col, L.c.i) },
    uCieloL: { value: k(L.cielo, L.emisfero) }, uTerraL: { value: k(L.terra, L.emisfero) },
  };
}
const GLSL_LUCI = /* glsl */`
  uniform vec3 uDirA, uColA, uDirB, uColB, uDirC, uColC, uCieloL, uTerraL;
  vec3 luceScena(vec3 n) {
    vec3 l = mix(uTerraL, uCieloL, n.y * 0.5 + 0.5);
    l += uColA * max(dot(n, uDirA), 0.0) + uColB * max(dot(n, uDirB), 0.0) + uColC * max(dot(n, uDirC), 0.0);
    return l;
  }`;

// ---- Il piano della città: palazzi, insegne, luci ----
function pianoCitta(rnd) {
  const edifici = [];
  const stileCasuale = () => { const r = rnd(); return r < 0.4 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : 3; };
  const STILI = [
    { fh: 3.0, passo: 2.2 }, { fh: 3.3, passo: 2.6 }, { fh: 3.5, passo: 2.5 }, { fh: 3.1, passo: 1.6 },
  ];
  const MURI = ['#4d4a6e', '#5d4a66', '#3f5068', '#6a5260', '#4a5a66', '#5a5470', '#6e5a58', '#3e4560', '#584066'];
  for (const lato of [-1, 1]) {
    NE.isolati.forEach(([za, zb], b) => {
      let z = za;
      let hPrima = 0;
      while (z > zb + 0.01) {
        let w = 7 + rnd() * 7;
        if (z - w < zb + 5.5) w = z - zb;
        const zf = z - w;
        const dist = -z;
        let h;
        if (b === 0) h = 15 + rnd() * 9;
        else if (b === 1) h = 10 + rnd() * 6;
        else if (b === 2) h = 12 + rnd() * 9 + (rnd() < 0.25 ? 14 : 0);
        else if (b === 3) h = 16 + rnd() * 12 + (rnd() < 0.35 ? 22 + rnd() * 16 : 0);
        else h = 24 + rnd() * 20 + (rnd() < 0.4 ? 20 + rnd() * 20 : 0);
        const stile = stileCasuale();
        const S = STILI[stile];
        const xf = NE.facciata + (rnd() < 0.3 ? 0.3 + rnd() * 0.7 : 0);
        const prof = b === 0 && z === za ? 34 + rnd() * 6 : 14 + rnd() * 8;
        edifici.push({
          lato, za: z, zb: zf, xf, prof, h, stile, fh: S.fh, passo: S.passo, seme: rnd() * 100,
          acc: 0.38 + rnd() * 0.3, muro: MURI[Math.floor(rnd() * MURI.length)], primo: z === za, hPrima, isolato: b, dist,
          negozi: Math.max(1, Math.round(w / (4.2 + rnd() * 2))), chiusi: 0.15 + rnd() * 0.2,
        });
        hPrima = h;
        z = zf;
      }
    });
  }
  // la fila sulla traversa (facciate verso +z a z ≈ -9, dietro gli angoli): si vede dalle camere di lato
  const traversa = [];
  for (const lato of [-1, 1]) {
    const angolo = edifici.find((e) => e.lato === lato && e.primo && e.isolato === 0);
    let x = angolo.xf + angolo.prof;
    while (x < 78) {
      const w = 8 + rnd() * 7;
      const stile = stileCasuale();
      const S = STILI[stile];
      traversa.push({
        lato, x0: x, x1: x + w, zf: NE.fronte - (rnd() < 0.4 ? rnd() * 0.8 : 0), h: 12 + rnd() * 14, stile, fh: S.fh, passo: S.passo,
        seme: rnd() * 100, acc: 0.4 + rnd() * 0.3, muro: MURI[Math.floor(rnd() * MURI.length)],
        negozi: Math.max(1, Math.round(w / (4.5 + rnd() * 2))), chiusi: 0.2,
      });
      x += w;
    }
  }
  return { edifici, traversa };
}

function costruisciNeon(R) {
  const rnd = casuale(90917);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-neon';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t % PER; });
  const L = caricatore(R, CARTELLA);
  const tRumore = { value: texturaRumore() };
  const luciU = uniformiLuci(LUCI_NEON);

  // ---- luci della scena (illuminano i lottatori): magenta da sinistra, ciano da destra, viola davanti ----
  for (const k of ['a', 'b', 'c']) {
    const l = LUCI_NEON[k];
    const d = new THREE.DirectionalLight(l.col, l.i);
    d.position.set(...l.dir.map((v) => v * 10));
    gruppo.add(d, d.target);
  }
  gruppo.add(new THREE.HemisphereLight(LUCI_NEON.cielo, LUCI_NEON.terra, LUCI_NEON.emisfero));
  const nebbia = new THREE.Fog('#3b1c55', 50, 380);

  const { edifici, traversa } = pianoCitta(rnd);

  // =============================================================================================
  // Cielo: notte viola, bagliore magenta della città sull'orizzonte, nubi basse illuminate da sotto, qualche stella.
  // =============================================================================================
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec3 vDir;
        ${GLSL_FBM_T}
        ${GLSL_HASH}
        ${GLSL_DITHER}
        void main() {
          vec3 d = normalize(vDir);
          float e = degrees(asin(clamp(d.y, -1.0, 1.0)));
          float yaw = atan(d.x, -d.z);
          vec3 c = mix(${lin('#3b1c55')}, ${lin('#a03c8f')}, smoothstep(-3.0, 3.0, e));
          c = mix(c, ${lin('#5a2a78')}, smoothstep(3.0, 13.0, e));
          c = mix(c, ${lin('#241443')}, smoothstep(13.0, 34.0, e));
          c = mix(c, ${lin('#0d0920')}, smoothstep(34.0, 80.0, e));
          // nubi basse: rumore che scorre piano (24 unità per giro = 3 periodi della texture: niente cucitura)
          vec2 q = vec2(yaw / 6.2831853 * 24.0 + uTempo * ${V(0.012, 8)}, e * 0.2);
          float n = fbmT(q) * 0.62 + fbmT2(q * 2.1 + 5.0) * 0.38;
          float sopra = fbmT(q + vec2(0.0, 0.45)) * 0.62 + fbmT2((q + vec2(0.0, 0.45)) * 2.1 + 5.0) * 0.38;
          float banda = smoothstep(1.0, 6.0, e) * (1.0 - smoothstep(24.0, 38.0, e));
          float dens = smoothstep(0.47, 0.62, n) * banda;
          float acceso = clamp(0.35 + (n - sopra) * 5.0, 0.0, 1.0) * (1.0 - smoothstep(4.0, 30.0, e)) + 0.12;
          vec3 nuv = mix(${lin('#2a1840')}, ${lin('#ff5fc4')}, clamp(acceso, 0.0, 1.0) * 0.85);
          nuv = mix(nuv, ${lin('#ffb0e6')}, smoothstep(0.62, 0.8, n) * smoothstep(14.0, 4.0, e) * 0.35);
          c = mix(c, nuv, dens * 0.92);
          // stelle (poche: è il cielo di una città)
          vec2 st = vec2(yaw * 90.0, e * 1.6);
          vec2 cs = floor(st);
          float hs = h21(cs);
          float stella = step(0.993, hs) * smoothstep(0.35, 0.0, length(fract(st) - 0.5)) * smoothstep(30.0, 60.0, e) * (1.0 - dens);
          c += vec3(0.9, 0.85, 1.0) * stella * (0.5 + 0.5 * sin(uTempo * ${W(0.7)} + hs * 60.0));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    }));
    gruppo.add(cupola(R, mat, 'cielo-notte'));
  }

  // =============================================================================================
  // Grattacieli lontani: due archi disegnati nello shader (sagome a strati con riseghe, antenne con le luci rosse che
  // lampeggiano, finestre accese, strisce al neon e schermi), velati dalla foschia della città.
  // =============================================================================================
  const archi = [
    { nome: 'grattacieli-lontani', r: 420, y0: -20, y1: 200, ordine: -910, strati: [[0.16, 60, 170, 0.0], [0.24, 40, 120, 0.5], [0.3, 30, 80, 0.8]], foschia: 0.62 },
    { nome: 'grattacieli', r: 250, y0: -15, y1: 140, ordine: -900, strati: [[0.12, 30, 105, 0.0], [0.17, 26, 80, 0.45], [0.22, 18, 56, 0.75]], foschia: 0.3 },
  ];
  for (const a of archi) {
    const s = a.strati;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec3 vMondo;
        ${GLSL_HASH}
        const float RAGGIO = ${a.r.toFixed(1)};
        // un grattacielo per cella: larghezza, altezza, riseghe, antenna. d < 0 dentro (in gradi di θ e metri di y)
        vec4 torre(float th, float y, float dens, float hmin, float hmax, float off, out vec4 info) {
          float x = th * dens + off;
          float cella = floor(x), f = fract(x);
          float hA = h11(cella * 1.13 + off * 7.0), hB = h11(cella * 2.71 + 3.3 + off), hC = h11(cella * 5.17 + 9.1 + off);
          float centro = 0.5 + (hB - 0.5) * 0.25;
          float mezza = 0.18 + 0.27 * hA;
          float H = hmin + (hmax - hmin) * pow(hC, 1.4) * (0.75 + 0.25 * sin(th * 0.05 + off * 3.0));
          float k = 1.0;
          if (hB > 0.45 && y > H * 0.7) k = 0.74;
          if (hB > 0.75 && y > H * 0.86) k = 0.5;
          float tetto = H;
          if (hA > 0.7) tetto = H + (1.0 - smoothstep(0.0, mezza * k, abs(f - centro))) * H * 0.08;      // tetto a punta
          float dx = (abs(f - centro) - mezza * k) / dens;          // in gradi
          float dy = y - tetto;
          float antenna = (hC > 0.45) ? max(abs(f - centro) / dens - 0.05, y - (tetto + 6.0 + 14.0 * hB)) : 1e3;
          info = vec4(cella + off * 13.0, f - centro, mezza * k, tetto);
          return vec4(max(dx * RAGGIO * 0.01745, dy), antenna, hB, hC);
        }
        void main() {
          float th = degrees(atan(vMondo.x, -(vMondo.z - 14.0)));
          float y = vMondo.y;
          float pxm = length(vec2(dFdx(y), dFdy(y))) + 1e-3;      // metri per pixel (per l'antialias)
          vec3 c = vec3(0.0);
          float alfa = 0.0;
          float strato = 0.0;
          vec4 info;
          vec4 t;
          ${s.map((v, i) => `
          if (alfa < 0.99) {
            t = torre(th, y, ${v[0].toFixed(3)}, ${v[1].toFixed(1)}, ${v[2].toFixed(1)}, ${(v[3] * 17.3).toFixed(2)}, info);
            float dentro = 1.0 - smoothstep(-pxm, pxm, t.x);
            float ant = 1.0 - smoothstep(-pxm * 0.6, pxm * 0.6, t.y);
            float tutto = max(dentro, ant);
            if (tutto > 0.001) {
              float prof = ${v[3].toFixed(2)};
              vec3 corpo = mix(${lin('#120c26')}, ${lin('#2d1c4a')}, prof);
              corpo = mix(corpo, ${lin('#3a2252')}, smoothstep(0.0, 1.0, (info.y / max(info.z, 1e-3)) * 0.5 + 0.5) * 0.25);
              // finestre
              float largM = info.z * 2.0 / ${'max(1e-3,'}${v[0].toFixed(3)}) * RAGGIO * 0.01745;
              vec2 g = vec2((info.y / ${v[0].toFixed(3)}) * RAGGIO * 0.01745 / 1.9, y / 3.3);
              vec2 cg = floor(g), fg = fract(g);
              float acc = step(0.52 + 0.3 * h11(info.x * 3.1), h21(cg + info.x));
              float fin = step(abs(fg.x - 0.5), 0.27) * step(abs(fg.y - 0.5), 0.22);
              float lontano = clamp(pxm * 0.9 - 0.3, 0.0, 1.0);
              vec3 tintaF = mix(${lin('#ffc98a')}, ${lin('#8fd8ff')}, h21(cg * 1.7 + info.x));
              tintaF = mix(tintaF, ${lin('#ff8ad8')}, step(0.85, h21(cg * 0.7 + 3.0)));
              corpo += tintaF * mix(fin * acc, 0.16 * (0.5 + 0.3 * h11(info.x)), lontano) * (0.75 - prof * 0.35);
              // strisce al neon sugli spigoli e schermi in cima
              float hS = h11(info.x * 7.7);
              if (hS > 0.72) {
                float bordo = 1.0 - smoothstep(0.0, 0.025, abs(abs(info.y) - info.z * 0.92));
                vec3 nc = hS > 0.86 ? ${lin('#ff3fd2')} : ${lin('#3fe6ff')};
                corpo += nc * bordo * (0.7 + 0.3 * sin(uTempo * ${W(0.35)} + info.x)) * step(y, info.w);
              }
              if (hS < 0.12 && y > info.w - 16.0 && y < info.w - 5.0 && abs(info.y) < info.z * 0.8) {
                float onda = 0.5 + 0.5 * sin(y * 0.5 + uTempo * ${W(0.4)} + info.x);
                corpo = mix(corpo, mix(${lin('#ff4fd8')}, ${lin('#5fe8ff')}, onda), 0.8);
              }
              // luce rossa in cima all'antenna
              if (ant > 0.0 && t.z > 0.0) {
                float lamp = step(0.5, fract(uTempo * ${V(0.55)} + h11(info.x * 2.3)));
                corpo = mix(corpo, ${lin('#ff2a3a')} * 3.0, lamp * step(info.w + 5.0 + 14.0 * t.z, y) * ant);
              }
              // foschia della città: più forte in basso e negli strati dietro
              float f = clamp(${a.foschia.toFixed(2)} + prof * 0.3 + (1.0 - smoothstep(-10.0, 70.0, y)) * 0.45, 0.0, 0.95);
              corpo = mix(corpo, mix(${lin('#7a2c78')}, ${lin('#3b1c55')}, smoothstep(0.0, 90.0, y)), f);
              c = mix(corpo, c, alfa);
              alfa = alfa + tutto * (1.0 - alfa);
            }
          }`).join('')}
          if (alfa < 0.003) discard;
          gl_FragColor = vec4(c, alfa);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(R(geometriaArco(a.r, a.y0, a.y1)), mat);
    m.name = a.nome; m.renderOrder = a.ordine; m.frustumCulled = false;
    gruppo.add(m);
  }

  // =============================================================================================
  // Insegne: dove stanno, che cella, che colori, come sfarfallano. Servono a tutto il resto (le casse 3D, gli aloni,
  // i riflessi sull'asfalto e la luce dei neon «cotta» sui muri e sui dettagli).
  // =============================================================================================
  const insegne = [];
  // a sinistra (dove batte la luce magenta) prevalgono magenta, rosa e arancio; a destra ciano, viola e verde acqua
  const COPPIE_SX = [['magenta', 'arancio'], ['rosa', 'magenta'], ['arancio', 'rosa'], ['magenta', 'viola'], ['giallo', 'magenta'], ['rosa', 'ciano'], ['rosso', 'arancio'], ['magenta', 'ciano']];
  const COPPIE_DX = [['ciano', 'viola'], ['ciano', 'magenta'], ['verde', 'ciano'], ['viola', 'ciano'], ['bianco', 'ciano'], ['ciano', 'rosa'], ['giallo', 'ciano'], ['viola', 'rosa']];
  let latoCorrente = 0;
  const coppia = () => {
    const L = latoCorrente < 0 ? COPPIE_SX : latoCorrente > 0 ? COPPIE_DX : COPPIE;
    return L[Math.floor(rnd() * L.length)];
  };
  const nuova = (o) => {
    const [a, b] = o.coppia ?? coppia();
    const s = {
      cella: o.cella, x: o.x, y: o.y, z: o.z, ry: o.ry ?? 0, w: o.w, h: o.h,
      colA: col(PAL[a]).multiplyScalar(o.forza ?? 1.25), colB: col(PAL[b]).multiplyScalar((o.forza ?? 1.25) * 0.9),
      colC: col(o.pannello ?? PANNELLI[Math.floor(rnd() * PANNELLI.length)]).multiplyScalar(o.forzaPannello ?? 0.95),
      anim: [rnd() * 6.283, o.tipo ?? (rnd() < 0.12 ? 1 : rnd() < 0.08 ? 2 : 0), Math.floor(rnd() * 5), o.led ?? 0],
      cassa: o.cassa ?? true, alone: o.alone ?? 1, riflesso: o.riflesso ?? 1, nome: o.nome,
    };
    insegne.push(s);
    return s;
  };
  // luci piccole (lampade dei semafori e dei lampioni, lucine): la cella del disco, solo il canale R colorato
  // (il disco R prende il colore della lampada, così una lampada spenta resta un vetro scuro)
  const lampada = (x, y, z, d, c, o = {}) => {
    const s = nuova({
      cella: LAMPADA, x, y, z, w: d, h: d, ry: o.ry ?? 0, coppia: ['bianco', 'bianco'], cassa: false, tipo: o.tipo ?? 0,
      alone: o.alone ?? 0.8, riflesso: o.riflesso ?? 1, nome: o.nome, pannello: c, forzaPannello: o.forzaPannello ?? 1.2,
    });
    s.colA = col(c).multiplyScalar((o.forzaPannello ?? 1.2) * 0.9);
    s.colB = new THREE.Color(0, 0, 0);
    return s;
  };

  for (const e of edifici) {
    if (e.dist > 190) continue;
    latoCorrente = e.lato;
    const s = e.lato, larg = e.za - e.zb;
    const xs = s * e.xf;
    const ryFacciata = s > 0 ? -PI / 2 : PI / 2;
    // insegne delle botteghe sulla fascia sopra le vetrine (piatte sul muro)
    const sw = larg / e.negozi;
    for (let k = 0; k < e.negozi; k++) {
      if (rnd() < 0.18) continue;
      const zc = e.za - (k + 0.5) * sw;
      const r = rnd();
      let cella, w;
      if (r < 0.5) { cella = CELLE.o2(Math.floor(rnd() * 4)); w = Math.min(sw - 0.9, 3.4); }
      else if (r < 0.75 && sw > 5) { cella = CELLE.o4(Math.floor(rnd() * 2)); w = Math.min(sw - 0.9, 5.2); }
      else { cella = CELLE.q([0, 1, 2, 3, 4, 6, 7][Math.floor(rnd() * 7)]); w = 0.95; }
      const h = w * (cella.h * cella.fy) / (cella.w * cella.fx);
      nuova({ cella, x: xs - s * 0.16, y: 3.68, z: zc, ry: ryFacciata, w, h: Math.min(h, 0.95), riflesso: 0.6 });
    }
    // insegne a bandiera (verticali, sporgono verso la strada e guardano la camera)
    const nb = larg > 10 ? 2 : 1;
    for (let k = 0; k < nb; k++) {
      if (rnd() < 0.15) continue;
      const zc = e.za - larg * (nb === 1 ? 0.3 + rnd() * 0.4 : 0.2 + k * 0.55 + rnd() * 0.1);
      if (rnd() < 0.2) {          // icona quadrata a bandiera, più bassa
        const d = 1.2 + rnd() * 0.4;
        nuova({ cella: CELLE.q([0, 1, 2, 3, 4, 6][Math.floor(rnd() * 6)]), x: xs - s * (0.45 + d / 2), y: 5.0 + rnd() * 1.5, z: zc, w: d, h: d });
        continue;
      }
      const cella = CELLE.v(Math.floor(rnd() * 8));
      const w = 0.95 + rnd() * 0.45;
      let h = w * (cella.h * cella.fy) / (cella.w * cella.fx);
      h = Math.min(h, e.h - 6.0);
      if (h < 3) continue;
      const w2 = h * (cella.w * cella.fx) / (cella.h * cella.fy);
      nuova({ cella, x: xs - s * (0.45 + w2 / 2), y: 4.6 + h / 2 + rnd() * 1.2, z: zc, w: w2, h });
    }
    // sul tetto: cartellone acceso o schermo LED verso la camera
    if (rnd() < 0.3 && e.dist > 18) {
      const led = rnd() < 0.45;
      const w = 5 + rnd() * 4, h = led ? w * 0.36 : w / 5.8;
      const cella = led ? CELLE.led(Math.floor(rnd() * 2)) : CELLE.o4(Math.floor(rnd() * 2));
      nuova({ cella, x: s * (e.xf + w / 2 + 0.6), y: e.h + 1.2 + h / 2, z: e.za - 1.2, w, h, led: led ? 0.25 + rnd() * 0.3 : 0, tipo: led ? 3 : 0, forza: led ? 1.4 : 1.25 });
    }
    // sul fianco che spunta sopra il vicino davanti: una grande insegna verticale o uno schermo
    if (!e.primo && e.h - e.hPrima > 7 && rnd() < 0.8) {
      const libero = e.h - Math.max(e.hPrima, 4) - 2;
      const led = rnd() < 0.35;
      if (led) {
        const w = Math.min(e.prof * 0.6, 9), h = Math.min(libero * 0.8, w * 1.3);
        nuova({ cella: CELLE.led(Math.floor(rnd() * 2)), x: s * (e.xf + 1.2 + w / 2), y: Math.max(e.hPrima, 4) + 1 + h / 2, z: e.za + 0.08, w, h, led: -(0.2 + rnd() * 0.2), tipo: 3, forza: 1.4 });
      } else {
        const cella = CELLE.v(Math.floor(rnd() * 8));
        const h = Math.min(libero * 0.85, 16), w = h * (cella.w * cella.fx) / (cella.h * cella.fy);
        nuova({ cella, x: s * (e.xf + 1.4 + w / 2), y: Math.max(e.hPrima, 4) + 1 + h / 2, z: e.za + 0.1, w, h, forza: 1.4 });
      }
    }
  }
  // traversa: insegne piatte sulle fasce e qualche verticale grande, tutte verso +z
  for (const e of traversa) {
    latoCorrente = e.lato;
    const larg = e.x1 - e.x0, sw = larg / e.negozi;
    for (let k = 0; k < e.negozi; k++) {
      if (rnd() < 0.2) continue;
      const xc = e.lato * (e.x0 + (k + 0.5) * sw);
      const cella = rnd() < 0.6 ? CELLE.o2(Math.floor(rnd() * 4)) : CELLE.q([0, 1, 2, 3, 4, 6, 7][Math.floor(rnd() * 7)]);
      const w = cella.h === 256 && cella.w === 256 ? 0.95 : Math.min(sw - 0.9, 3.4);
      const h = w * (cella.h * cella.fy) / (cella.w * cella.fx);
      nuova({ cella, x: xc, y: 3.68, z: e.zf + 0.16, w, h: Math.min(h, 0.95), riflesso: 0.4 });
    }
    if (rnd() < 0.6) {
      const cella = CELLE.v(Math.floor(rnd() * 8));
      const h = Math.min(e.h - 7, 9), w = h * (cella.w * cella.fx) / (cella.h * cella.fy);
      nuova({ cella, x: e.lato * (e.x0 + 1.5 + rnd() * (larg - 3)), y: 5 + h / 2, z: e.zf + 0.2, w, h });
    }
  }

  // ---- arredo con le luci: semafori, lampioni, lucine sul cavo, il viadotto ----
  const semafori = [];
  for (const s of [-1, 1]) {
    // testa sul braccio sopra la strada (verso la camera) e testa bassa sul palo
    for (const [x, y, d] of [[s * 5.4, 5.55, 0.36], [s * 10.62, 3.25, 0.3]]) {
      const tre = [];
      for (let k = 0; k < 3; k++) tre.push(lampada(x, y + (1 - k) * 0.44 * (d / 0.36), -6.42, d, '#000000', { alone: 1.4, riflesso: 1.4 }));
      semafori.push(tre);
    }
    lampada(s * 7.8, 7.38, -6.5, 0.5, '#dce8ff', { alone: 1.1, riflesso: 1.0, forzaPannello: 1.6 });
  }
  const lampioni = [];
  for (const s of [-1, 1]) {
    for (const z of [-15, -39, -71, -95, -122, -170]) {
      lampioni.push({ x: s * 10.4, z });
      lampada(s * 8.7, 8.32, z, 0.55, '#dcecff', { alone: 1.2, riflesso: 1.0, forzaPannello: 1.6 });
    }
  }
  const lucine = [];
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, x = -NE.facciata + 2 * NE.facciata * t, y = 10.2 - 1.6 * 4 * t * (1 - t) - 0.45;
    lucine.push(lampada(x, y, -22.5, 0.38, ['#ff7ad0', '#ffe08a', '#7ae8ff'][i % 3], { alone: 0.9, riflesso: 0.5, tipo: 4 }));
  }
  // il viadotto: una scritta LED che scorre lungo il parapetto e una fila di luci sotto l'impalcato
  const zv = NE.viadotto;
  nuova({ cella: CELLE.led(0), x: 0, y: 14.85, z: zv + 3.66, w: 24, h: 0.95, led: 0.35, tipo: 3, cassa: false, forza: 1.5, coppia: ['arancio', 'arancio'], riflesso: 0.8 });
  for (let x = -22; x <= 22; x += 4) lampada(x, 12.25, zv + 3.2, 0.34, '#bfe4ff', { alone: 0.5, riflesso: 0.35, ry: 0 });

  // ---- sorgenti di luce per la luce cotta sui muri (le insegne più grandi pesano di più) ----
  const sorgenti = insegne.map((s) => {
    const c = new THREE.Color().copy(s.colA).multiplyScalar(0.6).add(_c.copy(s.colB).multiplyScalar(0.25)).add(_c.copy(s.colC).multiplyScalar(s.cella === LAMPADA ? 0.5 : 0.15));
    const area = Math.min(14, s.w * s.h);
    return { x: s.x, y: s.y, z: s.z, c, k: (s.cella === LAMPADA ? 0.5 : 0.35) * Math.sqrt(area) };
  }).filter((s) => s.k > 0);
  // vetrine: luce calda o colorata sui marciapiedi e sulle facciate vicine
  sorgenti.sort((a, b) => a.z - b.z);
  const zs = sorgenti.map((s) => s.z);
  function cuoci(pos, nor, out, forza = 1) {
    const n = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
      let r = 0, g = 0, b = 0;
      // ricerca binaria del primo z utile (sorgenti ordinate per z)
      let lo = 0, hi = zs.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (zs[mid] < z - 13) lo = mid + 1; else hi = mid; }
      for (let j = lo; j < zs.length && zs[j] < z + 13; j++) {
        const s = sorgenti[j];
        const dx = s.x - x, dy = s.y - y, dz = s.z - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 169) continue;
        const d = Math.sqrt(d2) + 1e-3;
        const ndl = (nx * dx + ny * dy + nz * dz) / d;
        const k = s.k * (0.25 + 0.75 * Math.max(0, ndl)) / (1 + d2 * 0.09) * (1 - d2 / 169);
        r += s.c.r * k; g += s.c.g * k; b += s.c.b * k;
      }
      out[i * 3] = r * forza; out[i * 3 + 1] = g * forza; out[i * 3 + 2] = b * forza;
    }
  }

  // =============================================================================================
  // Facciate: muri con finestre e botteghe disegnate nello shader (griglia di ogni palazzo negli attributi), la luce
  // dei neon cotta per vertice (le facciate sono divise in celle di ~2 m).
  // =============================================================================================
  {
    const P = [], N = [], UV = [], ED = [], ED2 = [], MU = [], NG = [];
    const faccia = (o, u0, u1, h, e, dirU, n, larg) => {
      // o: angolo in basso all'inizio; dirU: verso lungo la facciata; n: normale
      const nu = Math.max(1, Math.ceil((u1 - u0) / 2.2)), nv = Math.max(1, Math.ceil(h / 2.2));
      const S = { fh: e.fh, passo: e.passo };
      const usabile = larg - 1.2;
      const nc = Math.max(1, Math.floor(usabile / S.passo));
      const ui = (larg - nc * S.passo) / 2;
      const np = Math.max(0, Math.floor((h - 4.2 - 1.0) / S.fh));
      const m = col(e.muro);
      const vert = (iu, iv) => {
        const u = u0 + ((u1 - u0) * iu) / nu, v = (h * iv) / nv;
        P.push(o[0] + dirU[0] * u, v, o[2] + dirU[2] * u); N.push(...n); UV.push(u, v);
        ED.push(e.seme, e.stile, S.fh, S.passo); ED2.push(ui, nc, np, e.acc); MU.push(m.r, m.g, m.b);
        NG.push(larg / e.negozi, e.negozi, e.chiusi, h);
      };
      for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) {
        // due triangoli, girati in modo che la normale sia 'n'
        const quad = [[iu, iv], [iu + 1, iv], [iu + 1, iv + 1], [iu, iv], [iu + 1, iv + 1], [iu, iv + 1]];
        const croce = dirU[0] * n[2] - dirU[2] * n[0];          // verso del triangolo (u × y · n)
        const ordine = croce > 0 ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]];
        for (const [a, b] of ordine) vert(a, b);
      }
    };
    for (const e of edifici) {
      const s = e.lato, larg = e.za - e.zb;
      // facciata sul viale: u cresce allontanandosi dalla camera
      faccia([s * e.xf, 0, e.za], 0, larg, e.h, e, [0, 0, -1], [-s, 0, 0], larg);
      // fronte verso +z (si vede dove il vicino davanti è più basso, sugli angoli e oltre i vicoli)
      const fr = { ...e, negozi: Math.max(1, Math.round(e.prof / 5)) };
      faccia([s * e.xf, 0, e.za], 0, e.prof, e.h, fr, [s, 0, 0], [0, 0, 1], e.prof);
    }
    for (const e of traversa) {
      faccia([e.lato * e.x0, 0, e.zf], 0, e.x1 - e.x0, e.h, e, [e.lato, 0, 0], [0, 0, 1], e.x1 - e.x0);
    }
    // fondo dei vicoli e della traversa del viadotto: un muro scuro con qualche finestra
    for (const [za, zb] of [[-29, -32.5], [-52, -64], [-99, -103], [-147, -152]]) {
      for (const s of [-1, 1]) {
        const e = { seme: za * 3.7 + s, stile: 3, fh: 3.1, passo: 1.6, acc: 0.3, muro: '#2c2840', negozi: 1, chiusi: 1 };
        faccia([s * 46, 0, za], 0, za - zb, 26, e, [0, 0, -1], [-s, 0, 0], za - zb);
      }
    }
    const LU = new Float32Array(P.length);
    cuoci(P, N, LU, 1.15);
    const g = R(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('aEd', new THREE.Float32BufferAttribute(ED, 4));
    g.setAttribute('aEd2', new THREE.Float32BufferAttribute(ED2, 4));
    g.setAttribute('aMuro', new THREE.Float32BufferAttribute(MU, 3));
    g.setAttribute('aNeg', new THREE.Float32BufferAttribute(NG, 4));
    g.setAttribute('aLuce', new THREE.BufferAttribute(LU, 3));
    g.computeBoundingSphere();
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), ...luciU, uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec2 aUV; attribute vec4 aEd, aEd2, aNeg; attribute vec3 aMuro, aLuce;
        varying vec2 vUV; varying vec4 vEd, vEd2, vNeg; varying vec3 vMuro, vLuce, vN, vMondo;
        #include <fog_pars_vertex>
        void main() {
          vUV = aUV; vEd = aEd; vEd2 = aEd2; vNeg = aNeg; vMuro = aMuro; vLuce = aLuce; vN = normal;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMondo = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUV; varying vec4 vEd, vEd2, vNeg; varying vec3 vMuro, vLuce, vN, vMondo;
        #include <fog_pars_fragment>
        ${GLSL_RUMORE}
        ${GLSL_HASH}
        ${GLSL_LUCI}
        vec3 tintaInterno(float k) {
          return k < 0.3 ? vec3(1.0, 0.56, 0.24) : k < 0.47 ? vec3(0.52, 0.78, 1.0) : k < 0.58 ? vec3(1.0, 0.32, 0.7)
               : k < 0.76 ? vec3(1.0, 0.8, 0.38) : k < 0.87 ? vec3(0.3, 1.0, 0.82) : vec3(0.7, 0.44, 1.0);
        }
        float scatola(vec2 f, vec2 c, vec2 m, vec2 aa) {
          vec2 d = abs(f - c) - m;
          return (1.0 - smoothstep(-aa.x, aa.x, d.x)) * (1.0 - smoothstep(-aa.y, aa.y, d.y));
        }
        float barra(float v, float c, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, abs(v - c)); }
        vec3 tavolozza(float h) { return 0.5 + 0.5 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67))); }
        // L'interno di una bottega dietro il vetro. P: metri dal bordo sinistro e altezza; k, k2: il caso della bottega.
        vec3 bottega(vec2 P, float k, float k2, vec2 aa) {
          float X = P.x, Y = P.y;
          vec3 c;
          if (k < 0.36) {
            // minimarket: luce fredda, scaffali pieni di prodotti colorati, lampade al soffitto
            vec3 luce = vec3(0.82, 0.93, 1.0);
            c = luce * (0.5 + 0.3 * smoothstep(0.3, 2.8, Y));
            float sh = (Y - 0.42) / 0.44;
            float ks = floor(sh), fs = fract(sh);
            if (ks >= 0.0 && ks < 5.0) {
              float px = X / 0.14 + ks * 0.37;
              float hi = h21(vec2(floor(px), ks + k2 * 11.0));
              float alto = 0.4 + 0.45 * h21(vec2(floor(px) * 1.7, ks + 3.0));
              float prod = step(0.16, fs) * step(fs, alto) * step(0.12, hi) * step(0.12, fract(px));
              c = mix(c, tavolozza(hi) * luce * 0.95, prod * 0.9);
              c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.14, fs));
            }
            c += luce * 0.9 * barra(Y, 2.8, 0.035, aa.y);
          } else if (k < 0.66) {
            // locale caldo: bancone, lanterne tonde, clienti seduti in controluce
            vec3 luce = vec3(1.0, 0.6, 0.28);
            c = luce * (0.42 + 0.38 * smoothstep(0.5, 2.6, Y));
            c = mix(c, vec3(0.3, 0.14, 0.07), step(Y, 1.02));
            c += vec3(1.0, 0.7, 0.4) * barra(Y, 1.02, 0.025, aa.y) * 0.7;
            float sc = X / 0.95 + k2 * 3.0;
            float xc = (fract(sc) - 0.5) * 0.95;
            float hp = h21(vec2(floor(sc), k2 * 7.0));
            float testa = 1.0 - smoothstep(0.1, 0.1 + aa.x * 1.5, length(vec2(xc, Y - 1.6)));
            float busto = scatola(vec2(xc, Y), vec2(0.0, 1.22), vec2(0.17, 0.26), aa);
            c = mix(c, vec3(0.1, 0.04, 0.04), max(testa, busto) * step(0.42, hp) * 0.92);
            float sl = X / 1.15 + k2 * 5.0;
            float lant = 1.0 - smoothstep(0.12, 0.12 + aa.x * 1.5, length(vec2((fract(sl) - 0.5) * 1.15, (Y - 2.38) * 0.82)));
            c = mix(c, vec3(1.5, 0.45, 0.18), lant);
          } else if (k < 0.85) {
            // bar: penombra, mensole di bottiglie controluce, una striscia al neon sul fondo
            float ciano = step(0.5, k2);
            vec3 luce = mix(vec3(0.7, 0.22, 0.9), vec3(0.22, 0.5, 1.0), ciano);
            c = luce * (0.16 + 0.14 * smoothstep(0.5, 2.6, Y));
            float bott = 0.0, hb = 0.0;
            for (int r = 0; r < 2; r++) {
              float y0 = 1.35 + float(r) * 0.55;
              float xb = X / 0.09;
              float h = h21(vec2(floor(xb), float(r) + k2 * 5.0));
              float b = step(abs(fract(xb) - 0.5), 0.27) * step(y0, Y) * step(Y, y0 + 0.14 + 0.14 * h) * step(0.2, h);
              if (b > bott) { bott = b; hb = h; }
            }
            c = mix(c, tavolozza(hb) * luce * 1.3 + 0.08, bott);
            c += mix(vec3(1.4, 0.3, 1.0), vec3(0.3, 1.2, 1.4), ciano) * barra(Y, 2.45, 0.022, aa.y) * 1.6;
            c *= 1.0 - 0.7 * step(Y, 1.0);
          } else {
            // elettronica: file di schermi accesi che cambiano colore
            vec3 luce = vec3(0.55, 0.82, 1.0);
            c = luce * (0.26 + 0.2 * smoothstep(0.3, 2.8, Y));
            float xs = X / 0.9;
            float hs = h21(vec2(floor(xs), k2 * 9.0));
            float sch = scatola(vec2((fract(xs) - 0.5) * 0.9, Y), vec2(0.0, 1.75), vec2(0.34, 0.2 + 0.12 * hs), aa);
            c = mix(c, tavolozza(hs + uTempo * ${V(0.05)}) * 1.25, sch);
            c *= 1.0 - 0.5 * step(Y, 0.9);
          }
          return c;
        }
        void main() {
          vec3 n = normalize(vN);
          float seme = vEd.x, stile = vEd.y, fh = vEd.z, passo = vEd.w;
          vec2 uv = vUV;
          vec3 lucePar = luceScena(n) + vLuce;
          // muro: colature di sporco, chiazze, giunti dei pannelli ai piani
          float colat = rumore(vec2(uv.x * 2.1 + seme * 13.0, uv.y * 0.09 + seme));
          float chiazze = rumore(uv * vec2(0.3, 0.45) + seme * 3.0);
          vec3 muro = vMuro * (0.72 + 0.36 * chiazze) * (0.86 + 0.2 * colat);
          float giunto = 1.0 - smoothstep(0.0, 0.035, abs(fract((uv.y - 4.2) / fh) - 0.02)) * step(4.2, uv.y);
          muro *= 1.0 - 0.18 * (1.0 - giunto);
          vec3 c = muro * lucePar;
          vec3 em = vec3(0.0);
          float yv = uv.y - 4.2;
          float np = vEd2.z;
          if (yv > 0.0 && yv < np * fh) {
            float piano = floor(yv / fh);
            float u = uv.x - vEd2.x;
            float colonna = floor(u / passo);
            if (colonna >= 0.0 && colonna < vEd2.y) {
              vec2 f = vec2(fract(u / passo), fract(yv / fh));
              vec2 aa = fwidth(f) * 1.3;
              vec3 st = stile < 0.5 ? vec3(0.25, 0.29, 0.78) : stile < 1.5 ? vec3(0.3, 0.24, 0.8) : stile < 2.5 ? vec3(0.42, 0.2, 0.82) : vec3(0.17, 0.14, 0.86);
              vec2 cc = vec2(0.5, (st.y + st.z) * 0.5), mm = vec2(st.x, (st.z - st.y) * 0.5);
              float dentro = scatola(f, cc, mm, aa);
              float telaio = scatola(f, cc, mm + vec2(0.035, 0.03), aa) - dentro;
              float hc = h21(vec2(colonna, piano) + seme * 7.13);
              float soglia = vEd2.w + 0.05 * sin(uTempo * ${W(1 / 75)} + hc * 40.0);
              float accesa = step(hc, soglia);
              vec3 interno = tintaInterno(h21(vec2(colonna * 1.7 + 3.0, piano * 3.1) + seme));
              float fx = (f.x - 0.5) / st.x;                       // -1 … 1 nella larghezza della finestra
              float fy = (f.y - st.y) / (st.z - st.y);              // 0 … 1 dal davanzale in su
              float hk = h21(vec2(piano, colonna) * 1.3 + seme);
              // la stanza: luce dal soffitto, angoli in ombra, una lampada a sospensione ogni tanto
              vec3 luceDentro = interno * (0.4 + 0.6 * fy) * (1.0 - 0.4 * pow(abs(fx), 4.0));
              vec2 pl = vec2(fx * st.x * passo, (fy - 0.8) * (st.z - st.y) * fh);
              luceDentro += interno * step(0.72, fract(hk * 17.0)) * (1.0 - smoothstep(0.07, 0.11, length(pl))) * 1.4;
              if (hk < 0.28) luceDentro *= 1.0 - 0.55 * smoothstep(0.5, 0.85, abs(fx));                     // tende ai lati
              else if (hk < 0.42) luceDentro *= 1.0 - 0.6 * step(0.35 + 0.4 * fract(hk * 13.0), fy);         // tenda a rullo
              else if (hk < 0.56) luceDentro *= 0.74 + 0.26 * step(0.42, fract(fy * 11.0));                  // veneziane
              else if (hk < 0.64) {                                                                          // qualcuno alla finestra
                vec2 q = vec2(fx * st.x * passo, fy * (st.z - st.y) * fh);
                float pers = max(1.0 - smoothstep(0.11, 0.13, length(q - vec2(0.12, 0.95))), scatola(q, vec2(0.12, 0.35), vec2(0.22, 0.45), vec2(0.02)));
                luceDentro *= 1.0 - 0.85 * pers;
              }
              else if (hk < 0.7) luceDentro *= 1.0 - 0.8 * (1.0 - smoothstep(0.1, 0.16, fy - 0.1 * abs(sin(fx * 9.0))));   // piante
              if (hk > 0.955) luceDentro = vec3(0.32, 0.52, 1.0) * (0.55 + 0.45 * sin(uTempo * ${W(2.3)} + hc * 30.0) * sin(uTempo * ${W(0.9)}));
              // vetro spento: buio, col riflesso viola del cielo e dei neon vicini
              vec3 vetro = mix(${lin('#0e0a1c')}, mix(${lin('#341542')}, ${lin('#10303f')}, hk), 0.25 + 0.45 * fy) + vLuce * 0.3;
              vec3 fin = mix(vetro, luceDentro, accesa);
              // montanti: croce per i finestroni, traverso per le finestre normali
              float mont = 0.0;
              if (stile > 0.5 && stile < 2.5) mont = 1.0 - smoothstep(0.025, 0.025 + fwidth(fx) * 1.5, abs(fx));
              if (stile < 2.5) mont = max(mont, 1.0 - smoothstep(0.018, 0.018 + fwidth(fy) * 1.5, abs(fy - 0.72)));
              fin = mix(fin, muro * 0.3 * lucePar, mont);
              float lod = clamp(max(fwidth(u / passo), fwidth(yv / fh)) * 2.2 - 0.6, 0.0, 1.0);
              vec3 media = mix(c, interno * vEd2.w * 0.5 + vetro * 0.4, mm.x * mm.y * 4.0 * 0.7);
              vec3 dett = mix(c, muro * 0.55 * lucePar, telaio);
              dett = mix(dett, fin, dentro);
              c = mix(dett, media, lod);
            }
          }
          // piano terra: botteghe con la vetrina accesa o la saracinesca, la fascia scura delle insegne
          if (uv.y < 4.2) {
            float sw = vNeg.x;
            float b = floor(uv.x / sw);
            float X = uv.x - b * sw, Y = uv.y;
            float hb = h21(vec2(b, seme * 3.3));
            float hk = h21(vec2(b * 1.9 + 0.3, seme * 1.7));
            vec2 aa = vec2(fwidth(uv.x), fwidth(uv.y)) * 1.2;
            float vetrina = scatola(vec2(X, Y), vec2(sw * 0.5, 1.68), vec2(sw * 0.5 - 0.26, 1.33), aa);
            float fascia = step(3.15, Y);
            vec3 base = mix(muro * 0.5, ${lin('#141020')}, fascia) * lucePar;
            vec3 d;
            if (hb < vNeg.z) {
              // saracinesca abbassata: lamiera a costole, un po' ammaccata
              float costola = 0.62 + 0.38 * smoothstep(0.2, 0.5, abs(fract(Y * 5.0) - 0.5));
              d = ${lin('#57556e')} * costola * lucePar * (0.8 + 0.35 * rumore(vec2(X * 2.0, Y * 0.6) + seme));
              d *= 1.0 - 0.45 * barra(Y, 0.45, 0.04, aa.y);
            } else {
              d = bottega(vec2(X, Y), hk, hb, aa);
              // porta a vetri da un lato, montanti, traverso alto
              float xP = fract(hk * 7.3) < 0.5 ? 0.86 : sw - 0.86;
              float porta = scatola(vec2(X, Y), vec2(xP, 1.27), vec2(0.5, 1.0), aa);
              d = mix(d, d * 0.5, porta);
              float pm = (sw - 0.52) / max(1.0, floor((sw - 0.52) / 1.4));
              float dm = abs(fract((X - 0.26) / pm + 0.5) - 0.5) * pm;
              float telai = max(1.0 - smoothstep(0.03, 0.03 + aa.x, dm), barra(Y, 2.56, 0.03, aa.y));
              telai = max(telai, scatola(vec2(X, Y), vec2(xP, 1.27), vec2(0.55, 1.05), aa) - porta);
              d = mix(d, ${lin('#17131f')} * lucePar * 1.4, telai);
              d += vec3(0.9, 0.9, 1.0) * barra(X, xP + (xP < 1.0 ? 0.36 : -0.36), 0.015, aa.x) * step(abs(Y - 1.1), 0.25) * 0.5;
              // vetro: riflesso obliquo appena accennato
              d += vLuce * 0.25 * smoothstep(0.6, 1.0, sin((X * 0.9 - Y * 0.7) * 1.7 + seme) * 0.5 + 0.5);
              em += d * 0.04 * (1.0 - fascia);
            }
            c = mix(base, d, vetrina);
          }
          // cornicione in cima
          float cima = vNeg.w;
          c *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(uv.y - (cima - 0.55)) - 0.18));
          gl_FragColor = vec4(c + em, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'facciate';
    gruppo.add(m);
  }

  // =============================================================================================
  // Dettagli in rilievo (una sola geometria): cornici, davanzali, condizionatori, balconi, tubi, tende, parapetti
  // e ingombri sui tetti, casse e staffe delle insegne, viadotto, semafori, lampioni, distributori, cavi.
  // =============================================================================================
  const F = new Fabbrica();
  {
    const scuro = col('#2a2438'), metallo = col('#6b6a80'), grigio = col('#8a8aa0'), chiaro = col('#b9b4c8');
    for (const e of [...edifici]) {
      if (e.dist > 200) continue;
      const s = e.lato, larg = e.za - e.zb, x = s * e.xf;
      const muro = col(e.muro).multiplyScalar(0.85);
      const zc = (e.za + e.zb) / 2;
      // fascia sopra le vetrine e cornicione in cima
      F.scatola(x - s * 0.14, 4.18, zc, 0.28, 0.16, larg, muro);
      F.scatola(x - s * 0.18, e.h - 0.4, zc, 0.36, 0.32, larg, muro);
      F.scatola(x + s * 0.4, e.h + 0.45, zc, 0.24, 0.9, larg, muro, 0, FACCIA.ny);           // parapetto del tetto
      F.scatola(x + s * e.prof / 2, e.h - 0.06, zc, e.prof, 0.12, larg, col('#221d2e'), 0, FACCIA.ny);   // tetto
      if (e.stile === 1) for (let y = 4.2 + e.fh; y < e.h - 2; y += e.fh) F.scatola(x - s * 0.08, y, zc, 0.16, 0.12, larg, muro);
      // pilastri fra le botteghe
      const sw = larg / e.negozi;
      for (let k = 0; k <= e.negozi; k++) F.scatola(x - s * 0.08, 1.6, e.za - k * sw, 0.18, 3.2, 0.38, muro, 0, FACCIA.ny);
      // finestre: davanzali, condizionatori, balconi (stessa griglia dello shader)
      if (e.dist < 150) {
        const nc = Math.max(1, Math.floor((larg - 1.2) / e.passo));
        const ui = (larg - nc * e.passo) / 2;
        const np = Math.max(0, Math.floor((e.h - 4.2 - 1.0) / e.fh));
        const st = [[0.25, 0.29], [0.3, 0.24], [0.42, 0.2], [0.17, 0.14]][e.stile];
        const balconi = e.stile === 0 && rnd() < 0.55;
        for (let p = 0; p < np; p++) for (let c = 0; c < nc; c++) {
          const z = e.za - (ui + (c + 0.5) * e.passo);
          const yb = 4.2 + p * e.fh + st[1] * e.fh;
          const ww = 2 * st[0] * e.passo;
          if (balconi && p % 1 === 0 && (c % 2 === 0)) {
            F.scatola(x - s * 0.5, yb - 0.12, z, 1.0, 0.14, ww + 1.0, grigio, 0, 0);
            F.scatola(x - s * 0.98, yb + 0.38, z, 0.05, 0.86, ww + 1.0, scuro, 0, FACCIA.ny);
            F.scatola(x - s * 0.98, yb + 0.84, z, 0.09, 0.07, ww + 1.06, metallo);
            continue;
          }
          if (e.stile !== 2) F.scatola(x - s * 0.1, yb - 0.04, z, 0.22, 0.08, ww + 0.2, chiaro, 0, 0);
          if ((e.stile === 0 || e.stile === 3) && rnd() < 0.22) {
            F.scatola(x - s * 0.3, yb - 0.42, z + (rnd() - 0.5) * 0.4, 0.5, 0.55, 0.8, grigio, 0, 0);
            F.scatola(x - s * 0.56, yb - 0.42, z, 0.02, 0.4, 0.5, scuro, 0, 0);
          }
        }
        // tubi di scarico lungo la facciata
        for (let k = 0; k < (larg > 9 ? 2 : 1); k++) {
          const z = e.za - 0.35 - k * (larg - 0.7);
          F.tubo([x - s * 0.16, 0, z], [x - s * 0.16, e.h - 0.3, z], 0.09, 0.09, 6, metallo);
          for (let y = 2; y < e.h - 1; y += 3) F.scatola(x - s * 0.08, y, z, 0.18, 0.07, 0.12, scuro);
        }
        // tende sopra qualche vetrina
        for (let k = 0; k < e.negozi; k++) {
          if (rnd() > 0.32) continue;
          const z = e.za - (k + 0.5) * sw, w = sw * 0.84;
          const tinta = col(['#c8335f', '#2c6fb0', '#d8a02a', '#3a9a7a', '#7d44b8'][Math.floor(rnd() * 5)]);
          const a = [x - s * 0.05, 3.15, z - w / 2], b = [x - s * 1.25, 2.75, z - w / 2], cc = [x - s * 1.25, 2.75, z + w / 2], d = [x - s * 0.05, 3.15, z + w / 2];
          if (s > 0) F.quad(a, b, cc, d, tinta); else F.quad(d, cc, b, a, tinta);
          F.scatola(x - s * 1.25, 2.62, z, 0.05, 0.28, w, tinta.clone().multiplyScalar(0.7));
        }
      }
      // tetto: serbatoio d'acqua, antenne, condizionatori
      const r = rnd();
      const xt = x + s * (3 + rnd() * Math.min(6, e.prof - 5)), zt = e.zb + 2 + rnd() * Math.max(0.5, larg - 4);
      if (r < 0.3) {
        for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) F.tubo([xt + dx, e.h, zt + dz], [xt + dx * 0.9, e.h + 1.6, zt + dz * 0.9], 0.08, 0.08, 4, scuro);
        F.tubo([xt, e.h + 1.6, zt], [xt, e.h + 3.6, zt], 1.15, 1.15, 10, col('#5c4c5e'), true);
        F.tubo([xt, e.h + 3.6, zt], [xt, e.h + 4.3, zt], 1.2, 0.15, 10, col('#4a3c4e'));
        for (const y of [2.1, 2.9]) F.tubo([xt, e.h + y, zt], [xt, e.h + y + 0.08, zt], 1.19, 1.19, 10, scuro);
      } else if (r < 0.65) {
        const hA = 4 + rnd() * 7;
        F.tubo([xt, e.h, zt], [xt, e.h + hA, zt], 0.09, 0.05, 4, metallo);
        for (let k = 1; k < 3; k++) F.scatola(xt, e.h + hA * (0.45 + k * 0.2), zt, 1.4 - k * 0.4, 0.05, 0.05, metallo);
      }
      if (rnd() < 0.6) F.scatola(x + s * (1.5 + rnd() * 3), e.h + 0.55, e.za - 1.5 - rnd() * (larg - 3), 1.6, 1.1, 1.2, grigio, 0, FACCIA.ny);
    }
    for (const e of traversa) {
      const larg = e.x1 - e.x0, xc = e.lato * (e.x0 + larg / 2), muro = col(e.muro).multiplyScalar(0.85);
      F.scatola(xc, 4.18, e.zf + 0.14, larg, 0.16, 0.28, muro);
      F.scatola(xc, e.h - 0.4, e.zf + 0.18, larg, 0.32, 0.36, muro);
      const sw = larg / e.negozi;
      for (let k = 0; k <= e.negozi; k++) F.scatola(e.lato * (e.x0 + k * sw), 1.6, e.zf + 0.08, 0.38, 3.2, 0.18, muro, 0, FACCIA.ny);
    }

    // casse e staffe delle insegne
    for (const s of insegne) {
      if (!s.cassa) continue;
      const dentro = col('#17121f'), bordo = col('#3a3448');
      const verticale = Math.abs(s.ry) < 0.01;
      if (verticale) {
        F.scatola(s.x, s.y, s.z - 0.16, s.w + 0.22, s.h + 0.22, 0.28, dentro);
        // staffe verso il muro (le insegne a bandiera)
        const verso = Math.sign(s.x);
        const muroX = verso * NE.facciata;
        if (Math.abs(s.x) > 8 && Math.abs(Math.abs(s.x) - NE.facciata) < 4) {
          const bordoV = s.x + verso * (s.w / 2 + 0.11);
          for (const dy of [s.h * 0.4, -s.h * 0.4]) F.scatola((bordoV + muroX) / 2, s.y + dy, s.z - 0.16, Math.abs(muroX - bordoV) + 0.2, 0.08, 0.08, bordo);
        }
      } else {
        const nx = -Math.sin(s.ry), dirZ = Math.cos(s.ry);
        F.scatola(s.x + Math.sin(s.ry) * 0.07, s.y, s.z, 0.12, s.h + 0.12, s.w + 0.16, dentro, 0, 0);
        void nx; void dirZ;
      }
    }

    // ---- viadotto: impalcato, parapetti a pannelli, pile a martello, pali della linea aerea ----
    const cem = col('#4e4862'), cemS = col('#3a3550');
    F.scatola(0, 13.3, zv, 320, 1.8, 7, cem, 0, 0);
    F.scatola(0, 12.3, zv + 2.7, 320, 0.3, 0.9, cemS);
    F.scatola(0, 12.3, zv - 2.7, 320, 0.3, 0.9, cemS);
    for (const dz of [3.35, -3.35]) F.scatola(0, 14.8, zv + dz, 320, 1.2, 0.3, cem, 0, FACCIA.ny);
    for (let x = -60; x <= 60; x += 3) F.scatola(x, 14.75, zv + 3.53, 0.12, 1.1, 0.06, cemS, 0, FACCIA.ny);
    for (const x of [-12.2, 12.2, -44, 44, -80, 80]) {
      F.scatola(x, 6.2, zv, 1.4, 12.4, 1.8, cemS, 0, FACCIA.ny);
      F.quad([x - 0.7, 10.2, zv + 0.9], [x + 0.7, 10.2, zv + 0.9], [x + 1.2, 12.4, zv + 3.4], [x - 1.2, 12.4, zv + 3.4], cem);
      F.quad([x + 0.7, 10.2, zv - 0.9], [x - 0.7, 10.2, zv - 0.9], [x - 1.2, 12.4, zv - 3.4], [x + 1.2, 12.4, zv - 3.4], cem);
      F.scatola(x, 12.0, zv, 1.6, 0.8, 6.8, cem);
    }
    for (let x = -150; x <= 150; x += 16) {
      F.tubo([x, 14.2, zv - 3.0], [x, 20.4, zv - 3.0], 0.14, 0.12, 6, metallo);
      F.scatola(x, 20.2, zv - 1.0, 0.12, 0.12, 4.4, metallo);
    }
    for (const dz of [1.3, -1.3]) F.scatola(0, 19.65, zv + dz, 320, 0.05, 0.05, scuro);

    // ---- marciapiedi in rilievo: cordoli (le facce di sopra le disegna il materiale del suolo) ----
    // semafori: palo, braccio sopra la strada, teste con le visiere; pulsante dei pedoni
    for (const s of [-1, 1]) {
      const x = s * 10.62, z = -6.75;
      F.tubo([x, 0.15, z], [x, 7.75, z], 0.13, 0.1, 8, scuro);
      // in cima al palo il lampione dell'incrocio
      F.tubo([x, 7.6, z], [s * 9.6, 7.72, z], 0.07, 0.065, 6, scuro);
      F.tubo([s * 9.6, 7.72, z], [s * 7.95, 7.58, z], 0.065, 0.06, 6, scuro);
      F.scatola(s * 7.8, 7.5, z, 0.85, 0.15, 0.38, scuro);
      F.tubo([x, 5.95, z], [s * 4.6, 5.95, z], 0.08, 0.07, 6, scuro);
      F.tubo([x, 5.5, z], [s * 8.6, 5.95, z], 0.05, 0.05, 4, scuro);
      for (const [hx, hy, d] of [[s * 5.4, 5.55, 0.36], [x, 3.25, 0.3]]) {
        const k = d / 0.36;
        F.scatola(hx, hy, z + 0.1, 0.52 * k, 1.45 * k, 0.34, col('#18151f'));
        F.scatola(hx, hy, z + 0.03, 0.72 * k, 1.62 * k, 0.05, col('#22202c'));
        for (let j = 0; j < 3; j++) F.scatola(hx, hy + (1 - j) * 0.44 * k + 0.2 * k, z + 0.35, 0.46 * k, 0.04, 0.26, col('#18151f'));
      }
      F.scatola(x, 1.15, z + 0.2, 0.18, 0.3, 0.14, col('#d6c34a'));
    }
    // lampioni: palo alto con braccio piegato e la testa a led
    for (const l of lampioni) {
      const s = Math.sign(l.x);
      F.tubo([l.x, 0.15, l.z], [l.x, 8.2, l.z], 0.13, 0.09, 8, metallo);
      F.tubo([l.x, 8.2, l.z], [l.x - s * 0.7, 8.6, l.z], 0.09, 0.08, 6, metallo);
      F.tubo([l.x - s * 0.7, 8.6, l.z], [s * 8.4, 8.5, l.z], 0.08, 0.07, 6, metallo);
      F.scatola(s * 8.7, 8.45, l.z, 0.9, 0.16, 0.4, scuro);
    }
    // cavi elettrici fra i palazzi (alcuni con le lucine) e lungo le facciate
    for (const [z, y0, y1, f] of [[-16.5, 11.5, 10.2, 1.4], [-22.5, 10.2, 10.2, 1.6], [-26, 13.5, 12.4, 1.8], [-37, 9.4, 11.2, 1.2], [-44, 12.6, 11.5, 2.0],
      [-48, 8.8, 9.4, 0.8], [-71, 11.8, 13.0, 1.6], [-79, 9.5, 10.4, 1.1], [-88, 14.5, 13.2, 2.2], [-112, 12.0, 13.5, 1.4], [-126, 16.0, 15.0, 2.4]]) {
      F.cavo([-NE.facciata, y0, z], [NE.facciata, y1, z + (rnd() - 0.5) * 2], f, 0.035, scuro, 12, 3);
      if (rnd() < 0.5) F.cavo([-NE.facciata, y0 - 0.6, z + 0.8], [NE.facciata, y1 + 0.4, z + 1.2], f * 1.2, 0.025, scuro, 12, 3);
    }
    for (const s of [-1, 1]) for (const [za, zb, y] of [[-10, -28, 7.3], [-33, -51, 6.6], [-65, -97, 8.2]]) F.cavo([s * (NE.facciata - 0.12), y, za], [s * (NE.facciata - 0.12), y + 0.3, zb], 0.6, 0.03, scuro, 10, 3);
    // arredo basso agli angoli: dissuasori, idrante, bidoni, cassette, sacchi
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) F.tubo([s * (10.35 + k * 0.0), 0.15, -9.6 - k * 1.6], [s * 10.35, 0.95, -9.6 - k * 1.6], 0.11, 0.1, 6, col('#d8d2e0'), true);
      F.tubo([s * 12.6, 0.15, -7.2], [s * 12.6, 0.85, -7.2], 0.17, 0.15, 8, col(s < 0 ? '#c8343c' : '#3c6cc8'), true);
      F.scatola(s * 12.9, 0.62, -11.5, 0.7, 0.95, 0.7, col('#2e5e4a'));
      F.scatola(s * 12.9, 0.62, -12.4, 0.7, 0.95, 0.7, col('#5e4a2e'));
      for (let k = 0; k < 3; k++) F.scatola(s * (13.0 - rnd() * 0.4), 0.32 + 0.0, -14.5 - k * 0.7, 0.6, 0.38, 0.55, col(['#3a3a48', '#4a3858', '#2c3c4c'][k]), rnd());
    }
    // distributori: corpo e tettuccio (il fronte acceso è un quadro a parte)
    const distributori = [[-15.2, -8.62, 0], [-16.45, -8.62, 1], [15.4, -8.62, 2], [14.15, -8.62, 3], [-12.95, -18.4, 1, PI / 2], [12.95, -25.8, 3, -PI / 2]];
    for (const [x, z, k, ry = 0] of distributori) {
      const cc = col(['#d8263f', '#1f4fd0', '#e9ecf2', '#12a98f'][k]).multiplyScalar(0.8);
      F.scatola(x - Math.sin(ry) * 0.36, 1.0, z - Math.cos(ry) * 0.36 + (ry ? 0 : 0), ry ? 0.72 : 1.1, 2.0, ry ? 1.1 : 0.72, cc, 0, FACCIA.ny);
      F.scatola(x - Math.sin(ry) * 0.36, 2.06, z - Math.cos(ry) * 0.36, ry ? 0.86 : 1.18, 0.12, ry ? 1.18 : 0.86, col('#2a2633'));
    }
    gruppo.userData.distributori = distributori;
  }
  {
    const g = R(F.geometria());
    const LU = new Float32Array(g.attributes.position.count * 3);
    cuoci(g.attributes.position.array, g.attributes.normal.array, LU, 1.4);
    g.setAttribute('aLuce', new THREE.BufferAttribute(LU, 3));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), ...luciU },
      vertexShader: /* glsl */`
        attribute vec3 aLuce;
        varying vec3 vCol, vLuce, vN;
        #include <fog_pars_vertex>
        void main() {
          vCol = color; vLuce = aLuce; vN = normal;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vCol, vLuce, vN;
        #include <fog_pars_fragment>
        ${GLSL_LUCI}
        void main() {
          vec3 n = normalize(vN);
          vec3 c = vCol * (luceScena(n) + vLuce);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      vertexColors: true, fog: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'dettagli';
    gruppo.add(m);
  }

  // =============================================================================================
  // Suolo: asfalto bagnato con la segnaletica consumata, pozzanghere che riflettono il cielo, cerchi della pioggia,
  // tombini, marciapiedi a lastre (in rilievo) e cordoli.
  // =============================================================================================
  {
    const P = [], T = [];
    const quad = (a, b, c, d, t) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); T.push(t); } };
    // strada (un solo grande quadrato: la luce e i disegni sono tutti nello shader)
    quad([-260, 0, 60], [260, 0, 60], [260, 0, -330], [-260, 0, -330], 0);
    const H = 0.15;
    for (const s of [-1, 1]) {
      // marciapiede lungo il viale (z < -6.2) e davanti agli isolati sulla traversa
      const xa = s * NE.marciapiede, xb = s * NE.facciata;
      const lungo = [[xa, H, -6.2], [xb, H, -6.2], [xb, H, -330], [xa, H, -330]];
      const trav = [[xb, H, -6.2], [s * 90, H, -6.2], [s * 90, H, -9.3], [xb, H, -9.3]];
      if (s > 0) { quad(lungo[0], lungo[1], lungo[2], lungo[3], 1); quad(trav[0], trav[1], trav[2], trav[3], 1); } else { quad(lungo[1], lungo[0], lungo[3], lungo[2], 1); quad(trav[1], trav[0], trav[3], trav[2], 1); }
      // cordoli: lato verso il viale e lato verso la traversa
      const c1 = [[xa, 0, -6.2], [xa, 0, -330], [xa, H, -330], [xa, H, -6.2]];
      if (s > 0) quad(c1[0], c1[1], c1[2], c1[3], 2); else quad(c1[1], c1[0], c1[3], c1[2], 2);
      const c2 = [[xa, 0, -6.2], [s * 90, 0, -6.2], [s * 90, H, -6.2], [xa, H, -6.2]];
      if (s > 0) quad(c2[1], c2[0], c2[3], c2[2], 2); else quad(c2[0], c2[1], c2[2], c2[3], 2);
    }
    const g = R(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aTipo', new THREE.Float32BufferAttribute(T, 1));
    g.computeVertexNormals();
    const tombini = [[-4.6, -12.5], [5.8, -24.5], [-2.2, -41], [3.8, -78], [-6.5, 2.2], [7.5, -3.8]];
    // pozze di luce sul suolo: x, z, intensità, 1/r² (lampioni, lampioni dei semafori, distributori)
    const pozzeLuce = [];
    for (const s of [-1, 1]) {
      pozzeLuce.push([s * 7.4, -5.6, 0.8, 0.08, '#d6e2ff']);
      for (const z of [-15, -39, -71, -95]) pozzeLuce.push([s * 8.1, z, 0.85, 0.1, '#d6e4ff']);
      pozzeLuce.push([s * 15.7, -7.9, 0.75, 0.4, s < 0 ? '#9cc8ff' : '#b8ffe8']);
    }
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        ...FOG_U(), ...luciU, uTempo: tempo, tRumore, tAsfalto: { value: L.tex('neon_asfalto.webp', { ripeti: true, lineare: true, anisotropia: 8 }) },
        uPronto: L.pronto, uTombini: { value: tombini.map(([x, z]) => new THREE.Vector2(x, z)) },
        uPozze: { value: pozzeLuce.map(([x, z, i, k]) => new THREE.Vector4(x, z, i, k)) },
        uColPozze: { value: pozzeLuce.map((p) => col(p[4])) },
      },
      vertexShader: /* glsl */`
        attribute float aTipo;
        varying vec3 vMondo; varying float vTipo;
        #include <fog_pars_vertex>
        void main() {
          vTipo = aTipo;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMondo = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        uniform sampler2D tAsfalto;
        uniform vec2 uTombini[${tombini.length}];
        uniform vec4 uPozze[${pozzeLuce.length}];
        uniform vec3 uColPozze[${pozzeLuce.length}];
        varying vec3 vMondo; varying float vTipo;
        #include <fog_pars_fragment>
        ${GLSL_FBM_T}
        ${GLSL_POZZA}
        ${GLSL_HASH}
        ${GLSL_LUCI}
        float banda(float v, float c, float w) { float f = fwidth(v) * 0.8; return 1.0 - smoothstep(w - f, w + f, abs(v - c)); }
        float tra(float v, float a, float b) { float f = fwidth(v) * 0.8; return smoothstep(a - f, a + f, v) * (1.0 - smoothstep(b - f, b + f, v)); }
        void main() {
          vec2 xz = vMondo.xz;
          float x = xz.x, z = xz.y, ax = abs(x);
          vec3 v = normalize(vMondo - cameraPosition);
          float dist = length(vMondo - cameraPosition);
          vec3 det = mix(vec3(0.5, 0.0, 0.0), texture2D(tAsfalto, xz / 6.0).rgb, uPronto);
          float pozza = pozzaIn(xz);
          vec3 c;
          float bagnato;
          if (vTipo < 0.5) {
            c = ${lin('#26232f')} * (det.r * 2.0) * (0.8 + 0.4 * fbmT(xz * 0.08));
            c = mix(c, ${lin('#0f0d15')}, det.b * 0.6);
            // le ruote lisciano l'asfalto lungo le corsie
            if (z < -9.6) { float cors = fract(ax / 3.35); c *= 1.0 - 0.2 * (banda(cors, 0.28, 0.07) + banda(cors, 0.72, 0.07)); }
            // segnaletica consumata
            float bianco = 0.0, giallo = 0.0;
            if (ax < 9.5) {
              float strisce = banda(fract(x / 1.15 + 0.25), 0.5, 0.25);
              bianco = max(bianco, (tra(z, -8.95, -6.25) + tra(z, 6.6, 9.6)) * strisce);
            }
            if (ax > 10.3 && ax < 13.4) bianco = max(bianco, tra(z, -5.6, 6.2) * banda(fract(z / 1.15), 0.5, 0.25));
            if (z < -9.6) {
              giallo = max(banda(ax, 0.2, 0.06), 0.0);
              float tratt = step(fract(z / 9.0), 0.45);
              bianco = max(bianco, banda(ax, 3.35, 0.07) * tratt);
              bianco = max(bianco, banda(ax, 6.7, 0.07) * tratt);
              bianco = max(bianco, banda(ax, 9.55, 0.07));
              // frecce nelle corsie
              float fz = z + 21.0;
              float corsia = floor(ax / 3.35);
              float cx = (corsia + 0.5) * 3.35;
              if (corsia < 2.5 && fz > -4.0 && fz < 0.0) {
                float px = ax - cx, pz = fz;
                float asta = banda(px, 0.0, 0.08) * tra(pz, -4.0, -1.2);
                float punta = step(abs(px), (pz + 1.2) * 0.35 + 0.0) * tra(pz, -1.2, 0.0) * step(abs(px), 0.42);
                bianco = max(bianco, max(asta, punta));
              }
            }
            bianco = max(bianco, banda(z, -9.35, 0.14) * step(ax, 9.5));                      // linea d'arresto
            float usura = smoothstep(0.25, 0.75, fbmT(xz * 0.9 + 4.0)) * 0.55 + 0.25 + det.g * 0.25;
            c = mix(c, ${lin('#b9b4c6')}, bianco * usura * 0.8);
            c = mix(c, ${lin('#d6a43a')}, giallo * usura * 0.85);
            // tombini: ghisa a griglia
            for (int i = 0; i < ${tombini.length}; i++) {
              float d = length(xz - uTombini[i]);
              if (d < 0.65) {
                vec2 q = (xz - uTombini[i]) * 6.0;
                float griglia = 0.6 + 0.4 * step(0.5, fract(q.x)) * step(0.5, fract(q.y));
                c = mix(c, ${lin('#1d1a23')} * griglia, 1.0 - smoothstep(0.58, 0.62, d));
                c = mix(c, ${lin('#3c3846')}, banda(d, 0.6, 0.03));
              }
            }
            bagnato = mix(0.5, 1.0, pozza);
          } else if (vTipo < 1.5) {
            // marciapiede a lastre
            vec2 q = vec2(ax, z) / 0.75;
            vec2 fq = fract(q);
            float giunto = max(banda(fq.x, 0.0, 0.04) + banda(fq.x, 1.0, 0.04), banda(fq.y, 0.0, 0.04) + banda(fq.y, 1.0, 0.04));
            float lastra = h21(floor(q));
            c = ${lin('#4f4a5e')} * (0.82 + 0.24 * lastra) * (det.r * 1.6 + 0.2);
            c *= 1.0 - giunto * 0.4;
            bagnato = 0.3 + pozza * 0.45;
          } else {
            c = ${lin('#6a6478')} * (0.8 + 0.4 * det.r);
            bagnato = 0.2;
          }
          // luce: emisfero e luci di scena (deboli sul piano), le pozze di luce dei lampioni, la luce delle vetrine
          vec3 n = vec3(0.0, 1.0, 0.0);
          vec3 luce = luceScena(n) * 0.5;
          for (int i = 0; i < ${pozzeLuce.length}; i++) {
            vec2 d = xz - uPozze[i].xy;
            float q = dot(d, d) * uPozze[i].w;
            luce += uColPozze[i] * uPozze[i].z / (1.0 + q) * (1.0 - smoothstep(4.0, 9.0, q));
          }
          float vic = smoothstep(${(NE.facciata - 4.5).toFixed(2)}, ${NE.facciata.toFixed(2)}, ax) * step(z, -9.0);
          vec3 vet = mix(${lin('#ffb36b')}, mix(${lin('#ff6fd0')}, ${lin('#6fdcff')}, step(0.5, fbmT2(vec2(z * 0.13, x)))), step(0.45, fbmT(vec2(z * 0.08, x * 0.1))));
          luce += vet * vic * vic * 1.1;
          c *= luce * (1.0 - 0.5 * pozza);
          // riflesso: il cielo se il raggio specchiato esce sopra il viale, altrimenti le facciate buie
          vec3 r = reflect(v, n);
          float fres = 0.03 + 0.97 * pow(1.0 - max(-v.y, 0.0), 5.0);
          float er = degrees(asin(clamp(r.y, 0.0, 1.0)));
          vec3 cielo = mix(${lin('#a03c8f')}, ${lin('#4a2470')}, smoothstep(2.0, 12.0, er));
          cielo = mix(cielo, ${lin('#1a1032')}, smoothstep(12.0, 40.0, er));
          vec2 pH = xz + r.xz * (16.0 / max(r.y, 0.03));
          float aperto = 1.0 - smoothstep(11.5, 15.0, abs(pH.x));
          vec3 rif = mix(${lin('#140d1f')} + vet * vic * 0.12, cielo, aperto);
          c = mix(c, rif, clamp(fres * bagnato * 1.1, 0.0, 0.9));
          // cerchi della pioggia nelle pozze
          if (dist < 22.0 && pozza > 0.3) {
            vec2 q = xz * 2.2;
            vec2 cel = floor(q);
            vec2 fq = fract(q) - 0.5;
            float h = h21(cel);
            vec2 o = vec2(h21(cel + 3.1), h21(cel + 7.7)) - 0.5;
            float fase = fract(uTempo * ${V(0.7)} + h);
            float rr = length(fq - o * 0.5);
            float anello = (1.0 - smoothstep(0.0, 0.03, abs(rr - fase * 0.38))) * (1.0 - fase) * (1.0 - fase) * step(0.7, h);
            c += (cielo + 0.04) * anello * smoothstep(0.3, 0.8, pozza) * (1.0 - smoothstep(12.0, 22.0, dist)) * 0.9;
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'strada';
    gruppo.add(m);
  }

  // =============================================================================================
  // Insegne accese (InstancedMesh, additive): i tre canali dell'atlante colorati per insegna, il nucleo bianco dei tubi,
  // il ronzio, i segni che sfarfallano, gli schermi LED a puntini che scorrono.
  // =============================================================================================
  const tAtlante = L.tex('neon_insegne.webp', { anisotropia: 4 });
  const nI = insegne.length;
  const aRett = new Float32Array(nI * 4), aColA = new Float32Array(nI * 3), aColB = new Float32Array(nI * 3), aColC = new Float32Array(nI * 3), aAnim = new Float32Array(nI * 4);
  const aDim = new Float32Array(nI * 2);
  const insegneIM = new THREE.InstancedMesh(R(new THREE.PlaneGeometry(1, 1)), null, nI);
  insegne.forEach((s, i) => {
    const c = s.cella;
    aRett.set([c.x / 2048, 1 - (c.y + c.h) / 2048, (c.x + c.w) / 2048, 1 - c.y / 2048], i * 4);
    aColA.set([s.colA.r, s.colA.g, s.colA.b], i * 3); aColB.set([s.colB.r, s.colB.g, s.colB.b], i * 3); aColC.set([s.colC.r, s.colC.g, s.colC.b], i * 3);
    aAnim.set(s.anim, i * 4);
    aDim.set([s.w, s.h], i * 2);
    const sx = s.w / c.fx, sy = s.h / c.fy;
    const dz = 0.012;
    insegneIM.setMatrixAt(i, _m.compose(_p.set(s.x + Math.sin(s.ry) * dz, s.y, s.z + Math.cos(s.ry) * dz), _q.setFromEuler(_e.set(0, s.ry, 0)), _s.set(sx, sy, 1)));
  });
  const gI = insegneIM.geometry;
  gI.setAttribute('aRett', new THREE.InstancedBufferAttribute(aRett, 4));
  gI.setAttribute('aColA', new THREE.InstancedBufferAttribute(aColA, 3));
  gI.setAttribute('aColB', new THREE.InstancedBufferAttribute(aColB, 3));
  gI.setAttribute('aColC', new THREE.InstancedBufferAttribute(aColC, 3));
  gI.setAttribute('aAnim', new THREE.InstancedBufferAttribute(aAnim, 4));
  gI.setAttribute('aDim', new THREE.InstancedBufferAttribute(aDim, 2));
  const GLSL_SFARFALLIO = /* glsl */`
    // ronzio leggero per tutte; tipo 1: un segno (una banda) che ogni tanto sfarfalla; tipo 2: lampeggio lento;
    // tipo 4: lucine che si rincorrono
    float sfarfallio(vec4 an, float banda) {
      float f = 1.0 + 0.035 * sin(uTempo * ${W(7.7)} + an.x * 9.0) + 0.02 * sin(uTempo * ${W(13.3)} + an.x * 3.0);
      if (an.y > 0.5 && an.y < 1.5) {
        float ciclo = fract(uTempo * ${V(1 / 7.5)} + an.x * 0.159);
        float burst = step(ciclo, 0.09);
        float on = step(0.45, h21(vec2(floor(uTempo * 17.0), an.x * 31.0)));
        float colpita = step(abs(banda - an.z), 0.5);
        f *= mix(1.0, mix(0.08, 1.0, on), burst * colpita);
        f *= mix(1.0, 0.0, step(0.985, h21(vec2(floor(uTempo * 2.0), an.x))) * colpita);
      } else if (an.y > 1.5 && an.y < 2.5) {
        f *= 0.25 + 0.75 * smoothstep(0.2, 0.5, abs(fract(uTempo * ${V(0.4)} + an.x * 0.159) - 0.5) * 2.0);
      } else if (an.y > 3.5) {
        f *= 0.35 + 0.65 * smoothstep(0.3, 0.9, sin(uTempo * ${W(0.8)} - an.x * 2.0) * 0.5 + 0.5);
      }
      return f;
    }`;
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo, tAtlante: { value: tAtlante }, uPronto: L.pronto },
      vertexShader: /* glsl */`
        attribute vec4 aRett, aAnim; attribute vec3 aColA, aColB, aColC; attribute vec2 aDim;
        varying vec2 vUv, vLoc, vDim; varying vec3 vA, vB, vC; varying vec4 vAnim;
        #include <fog_pars_vertex>
        void main() {
          vLoc = uv; vUv = mix(aRett.xy, aRett.zw, uv); vA = aColA; vB = aColB; vC = aColC; vAnim = aAnim; vDim = aDim;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        uniform sampler2D tAtlante;
        varying vec2 vUv, vLoc, vDim; varying vec3 vA, vB, vC; varying vec4 vAnim;
        #include <fog_pars_fragment>
        ${GLSL_HASH}
        ${GLSL_SFARFALLIO}
        void main() {
          vec3 t;
          float f;
          if (abs(vAnim.w) > 0.0) {
            // schermo LED: la striscia scorre e si vede a puntini
            float asp = vDim.x / vDim.y;
            vec2 griglia = vec2(floor(asp * 18.0), 18.0);
            vec2 q = vLoc;
            vec2 cel = (floor(q * griglia) + 0.5) / griglia;
            float pallino = 1.0 - smoothstep(0.28, 0.45, length(fract(q * griglia) - 0.5));
            float u = fract(cel.x * asp * 0.0625 + uTempo * vAnim.w * ${V(1, 1)} / 1.0);
            float vv = mix(vUv.x * 0.0 + vUv.y, vUv.y, 0.0);
            vec2 uvS = vec2(u, mix(vUv.y, vUv.y, 0.0));
            float y0 = min(vUv.y, vUv.y);
            vec4 rr = vec4(0.0);
            float vS = mix(${(1 - 1920 / 2048).toFixed(5)}, ${(1 - 1792 / 2048).toFixed(5)}, cel.y);
            if (vAnim.w < 0.0) vS = mix(${(1 - 2048 / 2048).toFixed(5)}, ${(1 - 1920 / 2048).toFixed(5)}, cel.y);
            float s = texture2D(tAtlante, vec2(u, vS)).r;
            float riga = 0.88 + 0.12 * sin(cel.y * 40.0 + uTempo * ${W(1.2)});
            t = vec3(s * pallino * riga, 0.0, 0.06 * pallino + 0.05);
            f = 1.0;
            vv += y0 + rr.x;
          } else {
            t = texture2D(tAtlante, vUv).rgb * uPronto;
            f = sfarfallio(vAnim, floor(vLoc.y * 5.0));
          }
          vec3 c = vA * t.r * f + vB * t.g * f + vC * t.b * mix(1.0, f, 0.6);
          float ka = min(1.0, max(vA.r, max(vA.g, vA.b))), kb = min(1.0, max(vB.r, max(vB.g, vB.b)));
          c += vec3(1.0, 0.96, 1.0) * (pow(t.r, 5.0) * ka + pow(t.g, 5.0) * 0.8 * kb) * 0.55 * f;
          #ifdef USE_FOG
            float fogF = smoothstep(fogNear, fogFar, vFogDepth);
            c *= 1.0 - fogF * 0.75;
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    }));
    insegneIM.material = mat;
    insegneIM.name = 'insegne';
    insegneIM.frustumCulled = false;
    insegneIM.renderOrder = 3;
    gruppo.add(insegneIM);
  }
  // le lampade dei semafori cambiano colore: aggiorno i loro colori del pannello
  const colPannello = gI.attributes.aColC, colTubo = gI.attributes.aColA;

  // ---- aloni nell'aria umida attorno alle insegne (ellissi morbide nel piano dell'insegna, appena dietro) ----
  const aloni = new THREE.InstancedMesh(R(new THREE.PlaneGeometry(1, 1)), null, nI);
  {
    const aCol = new Float32Array(nI * 3), aAn = new Float32Array(nI * 4);
    insegne.forEach((s, i) => {
      const lamp = s.cella === LAMPADA;
      const c = lamp ? s.colC : _c.copy(s.colA).multiplyScalar(0.6).add(new THREE.Color().copy(s.colB).multiplyScalar(0.3)).add(new THREE.Color().copy(s.colC).multiplyScalar(0.25));
      aCol.set([c.r * s.alone, c.g * s.alone, c.b * s.alone], i * 3);
      aAn.set(s.anim, i * 4);
      const sx = lamp ? s.w * 7 : s.w * 1.9 + 2.2, sy = lamp ? s.h * 7 : s.h * 1.2 + 2.2;
      aloni.setMatrixAt(i, _m.compose(_p.set(s.x - Math.sin(s.ry) * 0.25, s.y, s.z - Math.cos(s.ry) * 0.25), _q.setFromEuler(_e.set(0, s.ry, 0)), _s.set(sx, sy, 1)));
    });
    aloni.geometry.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
    aloni.geometry.setAttribute('aAnim', new THREE.InstancedBufferAttribute(aAn, 4));
    aloni.material = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec3 aCol; attribute vec4 aAnim;
        varying vec2 vUv; varying vec3 vCol; varying vec4 vAnim;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv; vCol = aCol; vAnim = aAnim;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUv; varying vec3 vCol; varying vec4 vAnim;
        #include <fog_pars_fragment>
        ${GLSL_HASH}
        ${GLSL_SFARFALLIO}
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(p);
          float a = pow(max(1.0 - d, 0.0), 2.2) * 0.6;
          vec3 c = vCol * a * 0.42 * sfarfallio(vAnim, -9.0);
          #ifdef USE_FOG
            c *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth) * 0.8;
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    }));
    aloni.name = 'aloni'; aloni.frustumCulled = false; aloni.renderOrder = 2;
    gruppo.add(aloni);
  }
  const coloreAlone = aloni.geometry.attributes.aCol;

  // =============================================================================================
  // Riflessi sull'asfalto bagnato: per ogni luce una striscia sul suolo nel punto dove si specchia (calcolato nello
  // shader per la camera di quel momento), lunga verso chi guarda, rotta dalla ruvidità e nitida nelle pozzanghere.
  // =============================================================================================
  const riflessi = [];
  for (const s of insegne) {
    if (!s.riflesso) continue;
    const lamp = s.cella === LAMPADA;
    const c = lamp ? s.colC.clone() : s.colA.clone().multiplyScalar(0.7).add(_c.copy(s.colB).multiplyScalar(0.3)).add(_c.copy(s.colC).multiplyScalar(0.2));
    const facciata = Math.abs(s.ry) > 0.1;
    if (s.z < -160 && !lamp) continue;
    riflessi.push({ x: s.x, h0: s.y - s.h / 2, h1: s.y + s.h / 2, z: s.z, w: facciata ? 0.45 : Math.min(s.w, 3.2), c: c.multiplyScalar(s.riflesso), anim: s.anim, i: insegne.indexOf(s) });
  }
  // le vetrine (luce calda e colorata, bassa)
  for (const e of edifici) {
    if (e.dist > 110) continue;
    const sw = (e.za - e.zb) / e.negozi;
    for (let k = 0; k < e.negozi; k++) {
      if (rnd() < 0.3) continue;
      riflessi.push({ x: e.lato * (e.xf - 0.1), h0: 0.4, h1: 3.0, z: e.za - (k + 0.5) * sw, w: 0.7, c: col(['#ffb070', '#ff7ad8', '#7fd8ff', '#ffe08a'][Math.floor(rnd() * 4)]).multiplyScalar(0.3), anim: [0, 0, 0, 0], i: -1 });
    }
  }
  // il treno (si sposta: aggiornato a ogni fotogramma) e la carpa di luce
  const rTreno = riflessi.length;
  riflessi.push({ x: 0, h0: 15.3, h1: 17.2, z: zv, w: 10, c: col('#ffd9a8').multiplyScalar(0.0), anim: [0, 0, 0, 0], i: -1 });
  {
    const n = riflessi.length;
    const aS = new Float32Array(n * 4), aD = new Float32Array(n * 4), aC = new Float32Array(n * 3), aA = new Float32Array(n * 4);
    riflessi.forEach((r, i) => { aS.set([r.x, r.h0, r.h1, r.z], i * 4); aD.set([r.w, r.i, 0, 0], i * 4); aC.set([r.c.r, r.c.g, r.c.b], i * 3); aA.set(r.anim, i * 4); });
    const g = quadIstanze(R, n, [['aSorg', 4, aS], ['aDati', 4, aD], ['aCol', 3, aC], ['aAnim', 4, aA]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo, tRumore },
      vertexShader: /* glsl */`
        attribute vec4 aSorg, aDati, aAnim; attribute vec3 aCol;
        varying vec2 vQ; varying vec3 vCol, vMondo; varying vec4 vAnim;
        #include <fog_pars_vertex>
        void main() {
          vQ = vec2(position.x * 2.0, position.y + 0.5);
          vCol = aCol; vAnim = aAnim;
          vec3 C = cameraPosition;
          // altezza specchiata: dal piede dell'insegna fino oltre la cima (la ruvidità allunga il riflesso verso chi guarda)
          float h = mix(max(aSorg.y, 0.05), aSorg.z * 1.8 + 1.2, vQ.y);
          float t = C.y / (C.y + h);
          vec2 G = C.xz + t * (aSorg.xw - C.xz);
          vec2 dir = aSorg.xw - C.xz;
          dir = length(dir) > 0.001 ? normalize(dir) : vec2(0.0, -1.0);
          vec2 lato = vec2(-dir.y, dir.x);
          G += lato * position.x * aDati.x * t * 1.1;
          vec4 w = modelMatrix * vec4(G.x, 0.03, G.y, 1.0);
          vMondo = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vQ; varying vec3 vCol, vMondo; varying vec4 vAnim;
        #include <fog_pars_fragment>
        ${GLSL_FBM_T}
        ${GLSL_POZZA}
        ${GLSL_HASH}
        ${GLSL_SFARFALLIO}
        void main() {
          vec2 xz = vMondo.xz;
          float pozza = pozzaIn(xz);
          if (abs(vMondo.x) > ${NE.marciapiede.toFixed(1)} && vMondo.z < -6.2) pozza *= 0.4;
          // ogni fettina lungo la striscia si sposta di lato (le increspature) e si accende o si spegne (la ruvidità)
          float onda = (rumT(vec2(xz.x * 0.7, xz.y * 2.6) + vec2(0.0, uTempo * ${V(0.35, 8)})) - 0.5) * 1.3;
          float tr = abs(vQ.x + onda * (1.0 - pozza * 0.75));
          float largo = 1.0 - smoothstep(0.0, 1.0, tr);
          float lungo = smoothstep(0.0, 0.08, vQ.y) * (1.0 - smoothstep(0.3, 1.0, vQ.y));
          float rotto = 0.15 + 0.85 * smoothstep(0.38, 0.7, rumT(vec2(xz.x * 0.45, xz.y * 1.9) + vec2(9.0, uTempo * ${V(0.08, 8)})));
          float k = largo * lungo * mix(rotto * 0.16, 0.55, pozza);
          k *= 0.85 + 0.15 * sin(uTempo * ${W(3.1)} + xz.y * 3.0 + xz.x);
          vec3 c = vCol * k * sfarfallio(vAnim, -9.0);
          #ifdef USE_FOG
            c *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth) * 0.9;
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'riflessi'; m.frustumCulled = false; m.renderOrder = 1;
    gruppo.add(m);
    gruppo.userData.riflessi = m;
  }
  const rifl = gruppo.userData.riflessi.geometry;

  // =============================================================================================
  // Distributori automatici: il fronte acceso (texture dipinta) sui corpi 3D dei dettagli.
  // =============================================================================================
  {
    const lista = gruppo.userData.distributori;
    const im = new THREE.InstancedMesh(R(new THREE.PlaneGeometry(1, 1)), null, lista.length);
    const aK = new Float32Array(lista.length);
    lista.forEach(([x, z, k, ry = 0], i) => {
      aK[i] = k;
      im.setMatrixAt(i, _m.compose(_p.set(x + Math.sin(ry) * 0.012, 1.0, z + Math.cos(ry) * 0.012), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1.0, 1.96, 1)));
    });
    im.geometry.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1));
    im.material = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), tMappa: { value: L.tex('neon_distributori.webp') }, uPronto: L.pronto },
      vertexShader: /* glsl */`
        attribute float aK;
        varying vec2 vUv;
        #include <fog_pars_vertex>
        void main() {
          vUv = vec2((uv.x + aK) * 0.25, uv.y);
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tMappa; uniform float uPronto;
        varying vec2 vUv;
        #include <fog_pars_fragment>
        void main() {
          vec3 c = texture2D(tMappa, vUv).rgb * uPronto;
          float vetrina = step(0.34, vUv.y) * step(vUv.y, 0.81);
          gl_FragColor = vec4(c * mix(0.55, 1.15, vetrina), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true,
    }));
    im.name = 'distributori';
    gruppo.add(im);
    // la loro luce sull'asfalto
    for (const [x, z, k, ry = 0] of lista) void [x, z, k, ry];
  }

  // =============================================================================================
  // Il treno sopraelevato: quattro carrozze con i finestrini accesi (nello shader), la livrea, i fari; passa ogni 17 s,
  // una volta per binario. Scintille dal pantografo.
  // =============================================================================================
  const treno = new THREE.Group();
  treno.name = 'treno';
  {
    const T = new Fabbrica();
    const corpo = col('#a9abc4'), tetto = col('#77768f'), sotto = col('#24222c');
    const LC = 15.4, NC = 4;
    for (let k = 0; k < NC; k++) {
      const x0 = -k * (LC + 0.6);
      // carrozza: profilo arrotondato estruso lungo x
      const prof = [[-1.5, 0.3], [-1.55, 1.2], [-1.5, 2.6], [-1.25, 3.25], [-0.6, 3.55], [0.6, 3.55], [1.25, 3.25], [1.5, 2.6], [1.55, 1.2], [1.5, 0.3]];
      const xa = x0 - LC, xb = x0;
      for (let j = 0; j < prof.length - 1; j++) {
        const [z0, y0] = prof[j], [z1, y1] = prof[j + 1];
        const c = y0 > 3.1 && y1 > 3.1 ? tetto : corpo;
        T.quad([xa, y0, z0], [xb, y0, z0], [xb, y1, z1], [xa, y1, z1], c);
      }
      // musi: la prima carrozza è affusolata davanti
      const fronte = (x, verso, naso) => {
        const c = naso ? col('#d8dae8') : corpo;
        for (let j = 0; j < prof.length - 1; j++) {
          const [z0, y0] = prof[j], [z1, y1] = prof[j + 1];
          const sp = naso ? 1.6 * (1 - Math.max(0, (y0 - 0.3)) / 3.3) : 0;
          const sp1 = naso ? 1.6 * (1 - Math.max(0, (y1 - 0.3)) / 3.3) : 0;
          const a = [x, y0, z0], b = [x, y1, z1], cc = [x + verso * sp1, Math.min(y1, 2.4), z1 * 0.55], d = [x + verso * sp, Math.min(y0, 2.4), z0 * 0.55];
          if (verso > 0) T.quad(a, d, cc, b, c); else T.quad(a, b, cc, d, c);
        }
      };
      fronte(xb, 1, k === 0);
      fronte(xa, -1, false);
      T.scatola(x0 - LC / 2, 0.05, 0, LC - 2, 0.5, 2.6, sotto);
      for (const dx of [2.6, LC - 2.6]) T.scatola(x0 - dx, -0.05, 0, 2.6, 0.6, 2.2, sotto);
      // pantografo sulla seconda e sulla quarta carrozza
      if (k % 2 === 1) {
        const xp = x0 - LC / 2;
        T.scatola(xp, 3.7, 0, 1.4, 0.2, 1.2, sotto);
        T.tubo([xp - 0.6, 3.8, 0], [xp, 5.0, 0], 0.05, 0.05, 4, sotto);
        T.tubo([xp + 0.6, 3.8, 0], [xp, 5.0, 0], 0.05, 0.05, 4, sotto);
        T.scatola(xp, 5.05, 0, 0.12, 0.08, 1.6, sotto);
      }
    }
    const g = R(T.geometria());
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), ...luciU, uTempo: tempo },
      vertexShader: /* glsl */`
        varying vec3 vCol, vN, vLoc;
        #include <fog_pars_vertex>
        void main() {
          vCol = color; vN = normalize(mat3(modelMatrix) * normal); vLoc = position;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec3 vCol, vN, vLoc;
        #include <fog_pars_fragment>
        ${GLSL_HASH}
        ${GLSL_LUCI}
        void main() {
          vec3 n = normalize(vN);
          vec3 c = vCol * luceScena(n);
          float lato = step(1.3, abs(vLoc.z)) * step(abs(n.y), 0.6);
          // livrea: fascia magenta e filo ciano sotto i finestrini
          c = mix(c, ${lin('#ff3fd2')} * 0.9, lato * step(0.85, vLoc.y) * step(vLoc.y, 1.1));
          c = mix(c, ${lin('#3fe6ff')} * 1.2, lato * step(1.12, vLoc.y) * step(vLoc.y, 1.2));
          // finestrini accesi con le sagome dei passeggeri
          float xc = vLoc.x / 1.6;
          float f = fract(xc);
          float fin = lato * step(1.45, vLoc.y) * step(vLoc.y, 2.75) * step(0.12, f) * step(f, 0.88);
          float hc = h21(vec2(floor(xc), 3.0));
          float pers = (1.0 - smoothstep(0.18, 0.24, length(vec2((f - 0.5) * 1.5, (vLoc.y - 2.1) * 0.9)))) * step(0.5, hc);
          vec3 dentro = mix(${lin('#ffe2b8')}, ${lin('#c8e8ff')}, hc) * (0.75 + 0.25 * smoothstep(1.45, 2.75, vLoc.y)) * (1.0 - pers * 0.8);
          c = mix(c, dentro, fin);
          // porte
          float porta = lato * step(abs(fract(vLoc.x / 7.7) - 0.5), 0.05) * step(vLoc.y, 2.9);
          c *= 1.0 - porta * 0.5;
          // fari davanti
          float faro = step(0.5, n.x) * step(abs(abs(vLoc.z) - 0.95), 0.25) * step(abs(vLoc.y - 1.1), 0.18);
          c = mix(c, vec3(2.2, 2.1, 1.9), faro);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      vertexColors: true, fog: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    treno.add(m);
    treno.position.set(-400, 14.2, zv + 1.3);
    gruppo.add(treno);
  }
  // scintille: un piccolo pool aggiornato in JS (al massimo 48 punti)
  const NS = 48;
  const scPos = new Float32Array(NS * 3), scVita = new Float32Array(NS);
  const scVel = new Float32Array(NS * 3);
  const scintille = new THREE.Points(R(new THREE.BufferGeometry()), R(new THREE.ShaderMaterial({
    uniforms: { uScala: { value: 260 } },
    vertexShader: /* glsl */`
      attribute float aVita;
      uniform float uScala;
      varying float vVita;
      void main() { vVita = aVita; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = (0.06 + 0.12 * aVita) * uScala / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      varying float vVita;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vVita <= 0.0) discard;
        vec3 c = mix(vec3(0.6, 0.8, 1.6), vec3(1.6, 1.3, 0.7), 1.0 - vVita) * (1.0 - d) * vVita * 2.0;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  scintille.geometry.setAttribute('position', new THREE.BufferAttribute(scPos, 3));
  scintille.geometry.setAttribute('aVita', new THREE.BufferAttribute(scVita, 1));
  scintille.name = 'scintille'; scintille.frustumCulled = false; scintille.renderOrder = 4;
  gruppo.add(scintille);
  let prossimaScintilla = 0;
  const PERIODO_TRENO = 17, VEL_TRENO = 24;
  aggiornamenti.push((dt, t) => {
    // (sfasato di 6 s: appena si entra nell'arena il primo treno sta già passando sopra il viale)
    const tt = t + 6, giro = Math.floor(tt / PERIODO_TRENO), f = tt / PERIODO_TRENO - giro;
    const verso = giro % 2 === 0 ? 1 : -1;
    const x = -170 + f * PERIODO_TRENO * VEL_TRENO;             // da -170 a +238: passa tutto in 17 s
    treno.position.x = verso * x;
    treno.position.z = zv + (verso > 0 ? 1.3 : -1.3);
    treno.rotation.y = verso > 0 ? 0 : PI;
    // riflesso del treno: acceso quando è sopra il viale
    const vis = clamp(1 - (Math.abs(treno.position.x + verso * -30) - 20) / 30, 0, 1);
    rifl.attributes.aSorg.setX(rTreno, treno.position.x - verso * 30);
    rifl.attributes.aCol.setXYZ(rTreno, 0.32 * vis, 0.26 * vis, 0.2 * vis);
    rifl.attributes.aSorg.needsUpdate = true; rifl.attributes.aCol.needsUpdate = true;
    // scintille dai due pantografi
    for (let i = 0; i < NS; i++) {
      if (scVita[i] > 0) {
        scVita[i] = Math.max(0, scVita[i] - dt * 2.2);
        scVel[i * 3 + 1] -= 9.8 * dt;
        scPos[i * 3] += scVel[i * 3] * dt; scPos[i * 3 + 1] += scVel[i * 3 + 1] * dt; scPos[i * 3 + 2] += scVel[i * 3 + 2] * dt;
      }
    }
    if (Math.abs(treno.position.x) < 120 && dt > 0) {
      const lampo = Math.sin(t * 23.0) * Math.sin(t * 7.1 + 1.3) > 0.55;
      if (lampo) {
        for (let j = 0; j < 3; j++) {
          const i = prossimaScintilla++ % NS;
          const xp = treno.position.x - verso * ((j % 2 ? 3 : 1) * 16 - 8.1);
          scPos.set([xp, 14.2 + 5.2, treno.position.z], i * 3);
          scVel.set([(Math.random() - 0.5) * 6 - verso * 6, 1 + Math.random() * 3, (Math.random() - 0.5) * 3], i * 3);
          scVita[i] = 0.6 + Math.random() * 0.4;
        }
      }
    }
    scintille.geometry.attributes.position.needsUpdate = true;
    scintille.geometry.attributes.aVita.needsUpdate = true;
  });

  // =============================================================================================
  // La carpa di luce: un ologramma gigante che nuota sopra il viale, oltre il viadotto (sagoma vista dall'alto disegnata
  // nello shader: corpo che ondeggia, pinne che battono, coda a due lobi, macchie come una carpa vera, baffi, squame,
  // righe di scansione e ogni tanto un disturbo).
  // =============================================================================================
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying vec3 vMondo;
        void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUv; varying vec3 vMondo;
        ${GLSL_HASH}
        ${GLSL_RUMORE}
        // forma della carpa vista dall'alto: s = 0 la bocca, s = 1 l'attacco della coda
        float largCorpo(float s) { return 0.165 * sqrt(clamp(s / 0.17, 0.0, 1.0)) * (1.0 - 0.8 * smoothstep(0.24, 1.0, s)); }
        float spina(float s) { float ss = clamp(s, 0.0, 1.4); return (0.015 + 0.11 * ss * ss) * sin(ss * 4.4 - uTempo * ${W(0.45)}); }
        vec2 ruota(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
        void main() {
          vec2 p = (vUv - 0.5) * vec2(2.0, 1.0);
          // disturbo: ogni tanto le righe scivolano di lato e i colori si separano
          float ciclo = fract(uTempo * ${V(1 / 9.5)});
          float glitch = step(ciclo, 0.025);
          p.x += glitch * (h21(vec2(floor(p.y * 26.0), floor(uTempo * 20.0))) - 0.5) * 0.1;
          float fw = fwidth(p.y) * 1.5;
          float s = (p.x + 0.82) / 1.36;
          float y = p.y - spina(s);
          float wb = largCorpo(s);
          float corpo = (1.0 - smoothstep(-fw, fw, abs(y) - wb)) * step(0.0, s) * step(s, 1.03);
          float bordo = corpo * smoothstep(-0.028, -0.004, abs(y) - wb);
          // coda: due lobi velati con i raggi
          float c01 = (s - 0.98) / 0.34;
          float yc = p.y - spina(s);
          float wc = 0.02 + 0.27 * smoothstep(0.0, 0.9, c01);
          float fine = 0.62 + 0.38 * smoothstep(0.0, 0.22, abs(yc));
          float coda = step(0.0, c01) * (1.0 - smoothstep(fine - 0.04, fine, c01)) * (1.0 - smoothstep(-fw, fw, abs(yc) - wc));
          float raggi = 0.55 + 0.45 * sin(atan(yc, max(c01, 0.01)) * 26.0);
          float bordoCoda = coda * (1.0 - smoothstep(0.0, 0.05, fine - c01));
          // pinne pettorali grandi che battono, pinne ventrali piccole
          float pinne = 0.0, raggiP = 0.0;
          for (int k = 0; k < 2; k++) {
            float sg = k == 0 ? 1.0 : -1.0;
            vec2 a0 = vec2(-0.82 + 1.36 * 0.24, spina(0.24) + sg * (largCorpo(0.24) - 0.012));
            vec2 q = ruota(p - a0, sg * (0.6 + 0.35 * sin(uTempo * ${W(0.55)} + sg * 0.7)));
            q.y *= sg;
            float e = length(vec2(q.x / 0.15, (q.y - 0.075) / 0.075));
            float pk = (1.0 - smoothstep(0.92, 1.0, e)) * step(0.0, q.y);
            pinne = max(pinne, pk);
            raggiP = max(raggiP, pk * (0.5 + 0.5 * sin(atan(q.y, q.x) * 22.0)));
            vec2 a1 = vec2(-0.82 + 1.36 * 0.6, spina(0.6) + sg * (largCorpo(0.6) - 0.006));
            vec2 q1 = ruota(p - a1, sg * (0.95 + 0.25 * sin(uTempo * ${W(0.55)} + 1.5 + sg)));
            q1.y *= sg;
            float e1 = length(vec2(q1.x / 0.065, (q1.y - 0.04) / 0.04));
            pinne = max(pinne, (1.0 - smoothstep(0.9, 1.0, e1)) * step(0.0, q1.y));
          }
          // baffi: due archi sottili ai lati della bocca
          float baffi = 0.0;
          for (int k = 0; k < 2; k++) {
            float sg = k == 0 ? 1.0 : -1.0;
            vec2 b0 = vec2(-0.8, spina(0.0) + sg * 0.03);
            vec2 q = p - b0;
            float t = clamp(-q.x / 0.07, 0.0, 1.0);
            float curva = sg * (0.02 + 0.05 * t * t);
            baffi = max(baffi, (1.0 - smoothstep(0.004, 0.004 + fw, abs(q.y - curva))) * step(q.x, 0.0) * step(-0.07, q.x));
          }
          // macchie rosse come una carpa vera, squame, pinna dorsale, occhi
          float v = y / max(wb, 1e-3);
          float macchie = smoothstep(0.56, 0.61, rumore(vec2(s * 6.0, v * 1.2) + 4.0) + 0.1 * (1.0 - smoothstep(0.0, 0.25, s))) * corpo;
          float squame = 0.85 + 0.15 * smoothstep(0.3, 0.5, abs(fract(s * 34.0 + abs(v) * 1.5) - 0.5));
          float dorsale = (1.0 - smoothstep(0.0, 0.01 + fw, abs(y))) * step(0.3, s) * step(s, 0.8);
          float occhi = 0.0;
          for (int k = 0; k < 2; k++) { float sg = k == 0 ? 1.0 : -1.0; occhi = max(occhi, 1.0 - smoothstep(0.013, 0.02, length(p - vec2(-0.82 + 0.08, spina(0.06) + sg * 0.06)))); }
          vec3 ciano = vec3(0.3, 1.0, 1.25), rosa = vec3(1.45, 0.32, 0.85), arancio = vec3(1.5, 0.55, 0.25);
          vec3 c = vec3(0.0);
          c += mix(vec3(0.55, 0.95, 1.1), ciano, 0.5) * corpo * 0.26 * squame;
          c = mix(c, mix(rosa, arancio, smoothstep(0.3, 0.7, s)) * 0.7, macchie * 0.85);
          c += ciano * (bordo * 1.3 + dorsale * 0.7 + bordoCoda * 0.9 + baffi * 1.2);
          c += mix(ciano, rosa, 0.35) * (coda * (0.18 + 0.32 * raggi) + pinne * 0.2 + raggiP * 0.25);
          c *= 1.0 - occhi * 0.85;
          // righe di scansione che salgono, tremolio e disturbo
          float righe = 0.62 + 0.38 * smoothstep(0.25, 0.75, sin(vMondo.y * 6.5 - uTempo * ${W(0.8)}) * 0.5 + 0.5);
          float tremo = 0.9 + 0.1 * sin(uTempo * ${W(5.3)}) * sin(uTempo * ${W(1.7)});
          c *= righe * tremo * (1.0 + glitch * 0.7);
          c.r *= 1.0 + glitch * 0.6;
          // bagliore attorno
          float alone = (1.0 - smoothstep(0.0, 0.95, length(vec2(p.x * 0.62, (p.y - spina(clamp(s, 0.0, 1.0))) * 1.7)))) * 0.07;
          c += mix(ciano, rosa, 0.5) * alone;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const koi = new THREE.Mesh(R(new THREE.PlaneGeometry(52, 26)), mat);
    koi.position.set(0, 40, -136);
    koi.name = 'carpa-di-luce'; koi.renderOrder = -850; koi.frustumCulled = false;
    gruppo.add(koi);
    // la carpa ondeggia piano su e giù e gira un poco su se stessa
    aggiornamenti.push((dt, t) => {
      koi.position.y = 40 + Math.sin(t * 0.21) * 1.2;
      koi.position.x = Math.sin(t * 0.083) * 3.0;
      koi.rotation.y = Math.sin(t * 0.11) * 0.22;
      koi.rotation.z = Math.sin(t * 0.17 + 1) * 0.05;
    });
  }

  // =============================================================================================
  // Le corsie di luce del cielo: fari a intervalli che si accendono in sequenza, auto volanti con la scia, droni che
  // ronzano vicino ai palazzi (tutto nel vertex shader: posizione = corsia + velocità · t).
  // =============================================================================================
  {
    const corsie = [
      { a: [-170, 30, -100], b: [170, 30, -100], v: 15, n: 5, c: '#ff4fd8' },
      { a: [170, 37, -136], b: [-170, 37, -136], v: 12, n: 5, c: '#3fe6ff' },
      { a: [-8, 28, -330], b: [-8, 25, -45], v: 17, n: 4, c: '#ffad3a' },
      { a: [8, 33, -55], b: [8, 37, -340], v: 14, n: 3, c: '#ff4fd8' },
      { a: [210, 52, -222], b: [-210, 52, -222], v: 10, n: 4, c: '#3fe6ff' },
      { a: [-210, 23, -82], b: [210, 23, -82], v: 19, n: 3, c: '#a46bff' },
    ];
    const dati = [];
    corsie.forEach((c, ic) => {
      const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]);
      const vel = (Math.max(1, Math.round((c.v * PER) / len)) * len) / PER;          // periodico in PER
      const k = col(c.c);
      for (let j = 0; j < c.n; j++) {
        const off = (j / c.n) * len + rnd() * len * 0.1;
        for (const parte of [0, 1, 2]) dati.push([...c.a, len, ...c.b, vel, off, parte, k.r, k.g, k.b, rnd()]);
      }
      // i fari della corsia, ogni 18 m
      for (let s = 9; s < len; s += 18) {
        const t = s / len;
        const p = [c.a[0] + (c.b[0] - c.a[0]) * t, c.a[1] + (c.b[1] - c.a[1]) * t - 1.2, c.a[2] + (c.b[2] - c.a[2]) * t];
        dati.push([...p, len, ...p, 0, s, 4, k.r, k.g, k.b, t]);
      }
    });
    // droni fermi che ronzano vicino ai palazzi
    for (let k = 0; k < 10; k++) {
      const s = k % 2 ? 1 : -1;
      const p = [s * (7 + rnd() * 6), 9 + rnd() * 12, -18 - rnd() * 90];
      const c = rnd() < 0.5 ? [0.2, 1.4, 0.5] : [1.6, 0.15, 0.2];
      dati.push([...p, 0, ...p, 0, 0, 3, ...c, rnd()]);
    }
    const n = dati.length;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4), K = new Float32Array(n * 4);
    dati.forEach((d, i) => { A.set(d.slice(0, 4), i * 4); B.set(d.slice(4, 8), i * 4); C.set([d[8], d[9], d[13], 0], i * 4); K.set([d[10], d[11], d[12], 0], i * 4); });
    const g = quadIstanze(R, n, [['aA', 4, A], ['aB', 4, B], ['aC', 4, C], ['aK', 4, K]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec4 aA, aB, aC, aK;
        uniform float uTempo;
        varying vec2 vUv; varying vec3 vCol; varying float vAlfa, vScia;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv;
          float parte = aC.y;
          float dim = 0.5;
          vAlfa = 1.0; vScia = 0.0;
          vec4 mvPosition;
          if (parte < 2.5) {
            vec3 dir = normalize(aB.xyz - aA.xyz);
            float s = mod(uTempo * aB.w + aC.x, aA.w);
            vec3 pos = aA.xyz + dir * s;
            pos.y += sin(uTempo * ${W(0.3)} + aC.z * 6.0) * 0.4;
            vAlfa = smoothstep(0.0, 25.0, s) * (1.0 - smoothstep(aA.w - 25.0, aA.w, s));
            if (parte > 0.5 && parte < 1.5) {
              // scia: dal muso fino a 9 m dietro, larga quanto la macchina
              vec4 m0 = modelViewMatrix * vec4(pos, 1.0), m1 = modelViewMatrix * vec4(pos - dir * 9.0, 1.0);
              vec2 dd = m1.xy - m0.xy;
              vec2 u = length(dd) > 1e-4 ? normalize(dd) : vec2(1.0, 0.0);
              float k = max(1.0, -m0.z * 0.005);
              mvPosition = mix(m0, m1, position.y + 0.5);
              mvPosition.xy += vec2(-u.y, u.x) * position.x * 0.9 * k;
              vCol = aK.rgb * 0.75;
              vScia = 1.0;
            } else {
              pos += dir * (parte < 0.5 ? 1.0 : -1.0);
              vCol = parte < 0.5 ? vec3(1.7, 1.65, 1.8) : vec3(1.8, 0.15, 0.22);
              mvPosition = modelViewMatrix * vec4(pos, 1.0);
              float k = max(1.0, -mvPosition.z * 0.006);           // lontano restano almeno puntini
              mvPosition.xy += position.xy * (parte < 0.5 ? 0.8 : 0.6) * k;
            }
          } else if (parte < 3.5) {
            vec3 pos = aA.xyz + vec3(sin(uTempo * ${W(0.23)} + aC.z * 9.0), sin(uTempo * ${W(0.41)} + aC.z * 5.0) * 0.6, cos(uTempo * ${W(0.17)} + aC.z * 7.0)) * 0.8;
            float lamp = step(0.55, fract(uTempo * ${V(0.7)} + aC.z));
            vCol = aK.rgb * (0.25 + lamp);
            mvPosition = modelViewMatrix * vec4(pos, 1.0);
            mvPosition.xy += position.xy * 0.3 * max(1.0, -mvPosition.z * 0.006);
          } else {
            // faro della corsia: si accendono in sequenza, come una pista
            float onda = fract(aC.z * 6.0 - uTempo * ${V(0.35)});
            vCol = aK.rgb * (0.18 + 0.9 * smoothstep(0.88, 1.0, onda));
            mvPosition = modelViewMatrix * vec4(aA.xyz, 1.0);
            mvPosition.xy += position.xy * 0.45 * max(1.0, -mvPosition.z * 0.0055);
          }
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vCol; varying float vAlfa, vScia;
        #include <fog_pars_fragment>
        void main() {
          float a;
          if (vScia > 0.5) {
            float x = abs(vUv.x - 0.5) * 2.0;
            a = (1.0 - x * x) * pow(1.0 - vUv.y, 1.6) * 0.8;
          } else {
            float d = length(vUv - 0.5) * 2.0;
            a = pow(max(1.0 - d, 0.0), 2.0) + (1.0 - smoothstep(0.1, 0.25, d)) * 0.8;
          }
          vec3 c = vCol * a * vAlfa;
          #ifdef USE_FOG
            c *= 1.0 - smoothstep(fogNear, fogFar * 1.3, vFogDepth) * 0.6;
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'corsie-del-cielo'; m.frustumCulled = false; m.renderOrder = -840;
    gruppo.add(m);
  }

  // =============================================================================================
  // Pioggerella (strisce sottili che cadono, appena inclinate) e vapore dai tombini (pennacchi che salgono).
  // =============================================================================================
  {
    const n = 1100, rr = casuale(4711);
    const S = new Float32Array(n * 4);
    for (let i = 0; i < S.length; i++) S[i] = rr();
    const g = quadIstanze(R, n, [['aSeme', 4, S]]);
    const MIN = [-30, -1, -36], TAGLIA = [60, 17, 52];
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo },
      vertexShader: /* glsl */`
        attribute vec4 aSeme;
        uniform float uTempo;
        varying float vAlfa; varying vec2 vUv;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv;
          // velocità a passi di TAGLIA.y / PER: la caduta è periodica in PER
          float giri = floor(mix(9.0, 14.0, aSeme.w) * ${(PER / 17).toFixed(4)} + 0.5);
          float caduta = uTempo * giri * ${(17 / PER).toFixed(6)};
          vec3 p = vec3(${MIN[0].toFixed(1)}, ${MIN[1].toFixed(1)}, ${MIN[2].toFixed(1)}) + aSeme.xyz * vec3(${TAGLIA[0].toFixed(1)}, ${TAGLIA[1].toFixed(1)}, ${TAGLIA[2].toFixed(1)});
          p.y = ${MIN[1].toFixed(1)} + mod(p.y - ${MIN[1].toFixed(1)} - caduta, ${TAGLIA[1].toFixed(1)});
          p.x += (p.y - ${MIN[1].toFixed(1)}) * 0.12;
          vAlfa = smoothstep(0.0, 1.5, p.y - ${MIN[1].toFixed(1)}) * (1.0 - smoothstep(${(TAGLIA[1] - 3).toFixed(1)}, ${TAGLIA[1].toFixed(1)}, p.y - ${MIN[1].toFixed(1)}));
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vec3 giu = normalize((modelViewMatrix * vec4(0.12, -1.0, 0.0, 0.0)).xyz);
          vec2 d = normalize(giu.xy);
          float lung = 0.45 + 0.35 * aSeme.y, larg = 0.012 + 0.012 * aSeme.z;
          mvPosition.xy += d * position.y * lung + vec2(-d.y, d.x) * position.x * larg * max(1.0, -mvPosition.z * 0.04);
          vAlfa *= smoothstep(1.0, 4.0, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        varying float vAlfa; varying vec2 vUv;
        #include <fog_pars_fragment>
        void main() {
          float a = (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.4, vUv.y) * vAlfa * 0.28;
          gl_FragColor = vec4(vec3(0.82, 0.78, 1.0), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'pioggia'; m.frustumCulled = false; m.renderOrder = 6;
    gruppo.add(m);
  }
  {
    const pennacchi = [[-4.6, -12.5, '#ff8fe0'], [5.8, -24.5, '#8fe6ff'], [-2.2, -41, '#d0a0ff'], [3.8, -78, '#ff9fd0'], [12.2, -19.5, '#ffc08a'], [-12.6, -33.6, '#9fe8ff']];
    const n = pennacchi.length;
    const A = new Float32Array(n * 4), C = new Float32Array(n * 3);
    pennacchi.forEach(([x, z, c], i) => { A.set([x, z, rnd(), 1.0 + rnd() * 0.5], i * 4); const k = col(c); C.set([k.r, k.g, k.b], i * 3); });
    const g = quadIstanze(R, n, [['aA', 4, A], ['aC', 3, C]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { ...FOG_U(), uTempo: tempo, tRumore },
      vertexShader: /* glsl */`
        attribute vec4 aA; attribute vec3 aC;
        varying vec2 vUv; varying vec3 vC; varying float vSeme;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv; vC = aC; vSeme = aA.z;
          vec3 base = vec3(aA.x, 0.0, aA.y);
          // quadro verticale girato verso la camera attorno all'asse y
          vec3 vers = cameraPosition - base; vers.y = 0.0; vers = normalize(vers);
          vec3 lato = vec3(vers.z, 0.0, -vers.x);
          vec3 p = base + lato * position.x * 4.6 * aA.w + vec3(0.0, (position.y + 0.5) * 7.5 * aA.w, 0.0);
          vec4 mvPosition = viewMatrix * modelMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        varying vec2 vUv; varying vec3 vC; varying float vSeme;
        #include <fog_pars_fragment>
        ${GLSL_FBM_T}
        void main() {
          float y = vUv.y;
          // il pennacchio sale, si allarga, ondeggia e si sfilaccia
          float piega = (fbmT(vec2(y * 1.4 - uTempo * ${V(0.18, 8)}, vSeme * 5.0)) - 0.5) * 0.55 * y;
          float largo = 0.07 + 0.36 * y;
          float x = (vUv.x - 0.5 - piega) / largo;
          vec2 q = vec2(vUv.x * 2.2 + vSeme * 8.0, y * 1.7 - uTempo * ${V(0.32, 8)});
          float n = fbmT(q) * 0.6 + fbmT2(q * 2.3 + vec2(uTempo * ${V(0.05, 8)}, 0.0)) * 0.4;
          float a = (1.0 - smoothstep(0.15, 1.0, abs(x + (n - 0.5) * 0.7))) * smoothstep(0.0, 0.1, y) * (1.0 - smoothstep(0.3, 1.0, y));
          a *= smoothstep(0.3, 0.7, n) * 0.55;
          vec3 c = mix(vec3(0.66, 0.62, 0.8), vC, 0.55);
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'vapore'; m.frustumCulled = false; m.renderOrder = 5;
    gruppo.add(m);
  }

  // ---- semafori: verde 8 s, giallo 2 s, rosso 8 s (i due lati insieme); le luci si riflettono e fanno alone ----
  // (le lampade dall'alto in basso: rosso, giallo, verde)
  const COL_SEM = [col('#ff2a3a').multiplyScalar(1.8), col('#ffb020').multiplyScalar(1.8), col('#2affa8').multiplyScalar(1.6)];
  const spento = col('#2a1c24'), spentoTubo = col('#3a2630');
  const semIndici = semafori.map((tre) => tre.map((s) => {
    const i = insegne.indexOf(s);
    return { i, ir: riflessi.findIndex((r) => r.i === i) };
  }));
  let semPrima = -1;
  aggiornamenti.push((dt, t) => {
    const f = t % 18;
    const acceso = f < 8 ? 2 : f < 10 ? 1 : 0;              // 0 rosso, 1 giallo, 2 verde
    if (acceso === semPrima) return;
    semPrima = acceso;
    for (const tre of semIndici) {
      tre.forEach(({ i, ir }, k) => {
        const on = k === acceso;
        const c = on ? COL_SEM[k] : spento, ct = on ? COL_SEM[k] : spentoTubo;
        colPannello.setXYZ(i, c.r, c.g, c.b);
        colTubo.setXYZ(i, ct.r * 0.9, ct.g * 0.9, ct.b * 0.9);
        coloreAlone.setXYZ(i, on ? c.r * 0.7 : 0, on ? c.g * 0.7 : 0, on ? c.b * 0.7 : 0);
        if (ir >= 0) rifl.attributes.aCol.setXYZ(ir, on ? c.r * 0.9 : 0, on ? c.g * 0.9 : 0, on ? c.b * 0.9 : 0);
      });
    }
    colPannello.needsUpdate = true; colTubo.needsUpdate = true; coloreAlone.needsUpdate = true; rifl.attributes.aCol.needsUpdate = true;
  });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7717, detriti: ['#ff3fd2', '#3fe6ff', '#a46bff', '#ffad3a', '#2c2838', '#f6eeff'], polvere: ['#c9a6e8', '#4a3a66'] },
  };
}

registraArena({
  id: 'neon',
  nome: 'Viale dei Neon',
  descrizione: 'Notte di pioggia in mezzo a un viale di una metropoli del futuro: insegne al neon che si specchiano sull’asfalto bagnato, il treno sopraelevato che passa e una grande carpa di luce sopra i grattacieli.',
  coloreTema: '#ff3fd2',
}, costruisciNeon);

// =============================================================================================
// ARENA 2 — «Abisso di Corallo»
// =============================================================================================
// Dalla camera di base: la sabbia chiara del ripiano con le caustiche sotto i lottatori; negli angoli in basso cenge di
// roccia scura con colonie piccole; ai lati, appena dietro la linea della lotta (|x| > 12), due masse di barriera scure
// e sature che entrano dal bordo dell'inquadratura; più indietro (z -6…-18) le due pareti di barriera, alte 3-6 m, fatte
// di colonie calde posate sulla roccia (cupole a cervello e a lobi, tavole a piani, ramificati, ventagli, spugne a vaso,
// mensole); al centro, in fondo (z ≈ -21), l'arco antico a conci di pietra con le rovine attorno (il gradino, i
// basamenti, la colonna caduta); oltre il ciglio frastagliato i pinnacoli che salgono dal blu e tre strati di sagome
// dipinte (guglie, colonnato, muro con la finestra, acquedotto), sempre più chiari e velati, disegnati dall'acqua stessa.
// Sopra, la superficie che luccica; in mezzo il grande banco, i pesci di barriera attorno ai coralli, meduse, bolle e
// neve marina.
const AB = { bordo: -26.2, arcoZ: -21, superficie: 30, nebbia: 0.0165 };
const LUCI_ABISSO = {
  a: { dir: [-0.3, 1.0, -0.62], col: '#d2f4ff', i: 2.3 },      // il sole filtrato dall'acqua: dall'alto e da dietro
  b: { dir: [0.85, 0.32, -0.42], col: '#55f0e2', i: 1.5 },     // ciano di taglio da destra
  c: { dir: [-0.25, 0.3, 1.0], col: '#ffd2a6', i: 1.15 },      // caldo da davanti: il rimbalzo della sabbia chiara
  cielo: '#5ab9dc', terra: '#dcb27e', emisfero: 1.1,
};
const { geometriaMasso, ZC, TH_S, TH_MAX } = KIT_DIPINTI;
// Gli strati dipinti oltre il ciglio: archi di cilindro (centro x 0, z ZC) che l'acqua disegna pixel per pixel.
// [raggio, y0, y1, u0, u1, v0, v1 nell'atlante]
const STRATI_ABISSO = [[62, -14, 22, 0, 1, 0.375, 1], [112, -24, 44, 0, 0.5, 0, 0.375], [185, -36, 74, 0.5, 1, 0, 0.375]];
// u(θ) degli archi in forma chiusa (è l'integrale della densità 1 / (1 + (θ/TH_S)^4) che il KIT tiene in tabella)
const G_ARCO = (x) => { const r = Math.SQRT2 * x; return Math.log((x * x + r + 1) / (x * x - r + 1)) + 2 * Math.atan(r + 1) + 2 * Math.atan(r - 1); };

// Il colore dell'acqua guardando nella direzione d (blu profondo in basso, verde acqua in alto, più chiaro verso il
// sole) e la foschia: quello che è lontano sfuma nel colore dell'acqua dietro di lui, e più è in basso più è buio.
const GLSL_ACQUA = /* glsl */`
  uniform vec3 uSole;
  vec3 acquaDir(vec3 d) {
    float e = d.y;
    vec3 c = mix(${lin('#15648e')}, ${lin('#072a56')}, smoothstep(0.0, -0.4, e));
    c = mix(c, ${lin('#03122c')}, smoothstep(-0.4, -0.9, e));
    c = mix(c, ${lin('#2793b6')}, smoothstep(0.0, 0.28, e));
    c = mix(c, ${lin('#62d4d0')}, smoothstep(0.28, 0.8, e));
    float s = max(dot(d, uSole), 0.0);
    return c + ${lin('#3fb2b4')} * pow(s, 4.0) * 0.5 + ${lin('#d6fff4')} * pow(s, 32.0) * 0.4;
  }
  float nebbiaAcqua(float d) { return 1.0 - exp(-max(d - 3.0, 0.0) * ${AB.nebbia.toFixed(4)}); }
  vec3 nellAcqua(vec3 c, vec3 mondo) {
    vec3 v = mondo - cameraPosition;
    float d = length(v);
    c *= mix(1.0, 0.3, smoothstep(-1.0, -26.0, mondo.y));
    return mix(c, acquaDir(v / max(d, 1e-3)), nebbiaAcqua(d));
  }
  // come nellAcqua, col colore dell'acqua nella direzione di vista già calcolato (aq) e la distanza d
  vec3 nellAcquaA(vec3 c, vec3 mondo, vec3 aq, float d) {
    c *= mix(1.0, 0.3, smoothstep(-1.0, -26.0, mondo.y));
    return mix(c, aq, nebbiaAcqua(d));
  }`;
// Caustiche: due reticoli di luce (la texture dipinta) che scorrono in versi diversi, piegati da un rumore lento.
// Vuole uTempo e fbmT già dichiarati.
const GLSL_CAUSTICHE = /* glsl */`
  uniform sampler2D tCaust;
  float caustiche(vec2 xz) {
    vec2 w = texture2D(tRumore, (xz * 0.3 + vec2(uTempo * ${V(0.12, 8)}, uTempo * ${V(0.1, 8)})) * 0.125).rg - 0.5;
    float a = texture2D(tCaust, xz * 0.19 + w * 0.09 + vec2(uTempo * ${V(0.02)}, uTempo * ${V(0.011)})).r;
    float b = texture2D(tCaust, xz * 0.25 - w * 0.12 + vec2(-uTempo * ${V(0.014)}, uTempo * ${V(0.018)})).g;
    return pow(a * 0.6 + b * 0.55, 1.8);
  }`;
// La risacca: l'acqua va e viene (periodo di circa 9 s) e muove tutto insieme, con un'onda che attraversa il ripiano.
const GLSL_CORRENTE = /* glsl */`
  vec3 corrente(vec3 p, float fase) {
    float s = sin(uTempo * ${W(1 / 9)} + dot(p.xz, vec2(0.05, 0.07)) + fase);
    float s2 = sin(uTempo * ${W(1 / 4.7)} + dot(p.xz, vec2(-0.09, 0.06)) + fase * 1.7);
    return vec3(0.78, 0.0, 0.45) * (s * 0.8 + s2 * 0.2) + vec3(-0.35, 0.0, 0.55) * s2 * 0.3;
  }`;

// ---- rumore deterministico in JS: scolpisce pietre, massi e coralli ----
function hash3(i, j, k) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function rumore3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash3(i, j, k), b = hash3(i + 1, j, k), c = hash3(i, j + 1, k), d = hash3(i + 1, j + 1, k);
  const e = hash3(i, j, k + 1), f = hash3(i + 1, j, k + 1), g = hash3(i, j + 1, k + 1), h = hash3(i + 1, j + 1, k + 1);
  const x1 = a + (b - a) * u, x2 = c + (d - c) * u, x3 = e + (f - e) * u, x4 = g + (h - g) * u;
  const y1 = x1 + (x2 - x1) * v, y2 = x3 + (x4 - x3) * v;
  return y1 + (y2 - y1) * w;
}
function fbm3(x, y, z, ottave = 3) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < ottave; o++) {
    s += a * rumore3(x, y, z); n += a;
    x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.3; a *= 0.5;
  }
  return s / n;
}
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vMul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mixC = (a, b, t) => a.clone().lerp(b, t);

// Il ciglio della barriera (z in funzione di x): frastagliato (quattro onde di lunghezze diverse), più vicino al centro,
// dove sotto l'arco si vede il salto, e con due promontori ai lati. Gli stessi termini li usa lo shader del fondo.
const CIGLIO = [[1.3, 0.11, 0.7], [0.8, 0.27, 2.1], [0.55, 0.63, 1.1], [0.32, 1.41, 0.3]];
const zBordo = (x) => {
  const ax = Math.abs(x);
  return AB.bordo - 3.0 * ss(9, 17, ax) * (1 - ss(26, 36, ax)) + CIGLIO.reduce((s, [a, f, p]) => s + a * Math.sin(x * f + p), 0);
};
const GLSL_BORDO = /* glsl */`
  float zBordo(float x) {
    float ax = abs(x);
    return ${AB.bordo.toFixed(2)} - 3.0 * smoothstep(9.0, 17.0, ax) * (1.0 - smoothstep(26.0, 36.0, ax))${CIGLIO.map(([a, f, p]) => ` + ${a.toFixed(3)} * sin(x * ${f.toFixed(3)} + ${p.toFixed(3)})`).join('')};
  }`;
// La quota del fondo: sabbia piana dove si lotta (i piedi stanno a y = 0), che sale piano ai lati sotto le masse e le
// pareti di barriera, il dosso del ciglio e oltre il ciglio la parete che precipita nel blu.
function quotaFondo(x, z) {
  const ax = Math.abs(x), zb = zBordo(x);
  let h = 0.18 * (fbm3(x * 0.09, 0.5, z * 0.09, 2) - 0.5);
  h += ss(8.5, 16, ax) * ss(4, -4, z) * (0.3 + 0.9 * fbm3(x * 0.06 + 7, 1.5, z * 0.06 + 3, 2));
  h += 0.45 * ss(zb + 8, zb + 1.5, z) * ss(4, 12, ax);
  h *= 1 - 0.8 * (1 - ss(8.5, 12, ax)) * ss(-12, -6, z);
  h *= 1 - (1 - ss(11.5, 14.5, ax)) * (1 - ss(1.0, 4.0, Math.abs(z)));
  if (z < zb) { const d = zb - z; h -= d * 1.3 + d * d * 0.07; }
  return Math.max(h, -60);
}

// Mucchio: raccoglie triangoli (posizione, normale, colore e valori extra per vertice) in una geometria sola.
class Mucchio {
  constructor(extra = []) { this.p = []; this.n = []; this.c = []; this.extra = extra; this.e = extra.map(() => []); }
  v(x, y, z, nx, ny, nz, k, e = []) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(k.r, k.g, k.b);
    let o = 0;
    for (let j = 0; j < this.extra.length; j++) {
      const dim = this.extra[j][1], A = this.e[j];
      for (let d = 0; d < dim; d++) A.push(e[o++] ?? 0);
    }
  }
  // una geometria three.js con le normali. colore: THREE.Color, 'attributo' (il suo colore per vertice) o funzione
  // (x, y, z, nx, ny, nz); extra: array fisso o funzione (x, y, z, i, geometria) → array
  geo(g, colore, extra = []) {
    const ng = g.index ? g.toNonIndexed() : g;
    const P = ng.attributes.position.array, N = ng.attributes.normal.array, C = ng.attributes.color ? ng.attributes.color.array : null;
    for (let i = 0, j = 0; i < P.length; i += 3, j++) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      let k = colore;
      if (colore === 'attributo') k = _c.setRGB(C[i], C[i + 1], C[i + 2]);
      else if (typeof colore === 'function') k = colore(x, y, z, N[i], N[i + 1], N[i + 2]);
      this.v(x, y, z, N[i], N[i + 1], N[i + 2], k, typeof extra === 'function' ? extra(x, y, z, j, ng) : extra);
    }
    if (ng !== g) ng.dispose();
    g.dispose();
  }
  get conta() { return this.p.length / 3; }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    this.extra.forEach(([nome, dim], j) => g.setAttribute(nome, new THREE.Float32BufferAttribute(this.e[j], dim)));
    g.computeBoundingSphere();
    return g;
  }
}

// Tubo affusolato da a a b, normali lisce, colore che sfuma da c0 a c1; e0/e1 = valori extra ai due capi.
function tuboM(M, a, b, r0, r1, c0, c1, lati, e0 = [], e1 = e0) {
  const ax = vNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const rif = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = vNorm(vCross(ax, rif)), w = vCross(ax, u);
  const anello = (i, c, r) => {
    const t = (i / lati) * PI * 2, cs = Math.cos(t), sn = Math.sin(t);
    const n = [u[0] * cs + w[0] * sn, u[1] * cs + w[1] * sn, u[2] * cs + w[2] * sn];
    return [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, n];
  };
  for (let i = 0; i < lati; i++) {
    const p0 = anello(i, a, r0), p1 = anello(i + 1, a, r0), q0 = anello(i, b, r1), q1 = anello(i + 1, b, r1);
    for (const [s, k, e] of [[p0, c0, e0], [p1, c0, e0], [q1, c1, e1], [p0, c0, e0], [q1, c1, e1], [q0, c1, e1]]) M.v(s[0], s[1], s[2], s[3][0], s[3][1], s[3][2], k, e);
  }
  return ax;
}
// punta arrotondata in cima a un tubo (cono basso con le normali che girano verso l'asse)
function puntaM(M, b, ax, r, k, lati, e = []) {
  const rif = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = vNorm(vCross(ax, rif)), w = vCross(ax, u);
  const cima = vAdd(b, vMul(ax, r * 1.1));
  const n = (t) => [u[0] * Math.cos(t) + w[0] * Math.sin(t), u[1] * Math.cos(t) + w[1] * Math.sin(t), u[2] * Math.cos(t) + w[2] * Math.sin(t)];
  for (let i = 0; i < lati; i++) {
    const n0 = n((i / lati) * PI * 2), n1 = n(((i + 1) / lati) * PI * 2);
    const m0 = vNorm(vAdd(n0, vMul(ax, 0.8))), m1 = vNorm(vAdd(n1, vMul(ax, 0.8)));
    const p0 = vAdd(b, vMul(n0, r)), p1 = vAdd(b, vMul(n1, r));
    M.v(...p0, ...m0, k, e); M.v(...p1, ...m1, k, e); M.v(...cima, ...ax, k, e);
  }
}

// Blocco di pietra consumato: scatola di semimisure h con gli spigoli tondi (raggio r), suddivisa più fitta sugli
// spigoli, tagliata dai piani 'tagli' (le schegge grandi portate via: [nx, ny, nz, d] in coordinate locali), portata nel
// mondo da 'mappa' (che la può piegare: i conci dell'arco) e bozzata dal rumore lungo la normale, con le scheggiature
// piccole sugli spigoli e la frattura più ruvida sui tagli. aLoc = coordinate locali e quanto il punto sta sullo smusso
// (lo shader scurisce smussi e giunti: i blocchi si leggono come pietre squadrate). 'passo' (uno o tre, per asse) è la
// misura massima dei riquadri sulle facce; 'fine' smussa gli spigoli in tre tratti invece che in due.
function bloccoPietra(h, r, mappa, seme, bozza = 0.05, passo = 0.8, tagli = [], fine = false) {
  const passi = Array.isArray(passo) ? passo : [passo, passo, passo];
  const assi = h.map((hh, k) => {
    const rr = Math.min(r, hh * 0.45);
    const c = fine ? [-hh, -hh + rr * 0.35, -hh + rr] : [-hh, -hh + rr];
    const n = Math.max(1, Math.round((2 * (hh - rr)) / passi[k]));
    for (let i = 1; i < n; i++) c.push(-hh + rr + (2 * (hh - rr) * i) / n);
    if (fine) c.push(hh - rr, hh - rr * 0.35, hh); else c.push(hh - rr, hh);
    return { c, rr };
  });
  const pos = [], idx = [], chiavi = new Map();
  const vert = (p) => {
    const k = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)}`;
    let i = chiavi.get(k);
    if (i === undefined) { i = pos.length / 3; chiavi.set(k, i); pos.push(p[0], p[1], p[2]); }
    return i;
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, cb = assi[b].c, cc = assi[c].c, nb = cb.length;
    for (const s of [-1, 1]) {
      const id = [];
      for (let j = 0; j < cc.length; j++) for (let i = 0; i < nb; i++) {
        const p = [0, 0, 0]; p[a] = s * h[a]; p[b] = cb[i]; p[c] = cc[j];
        id.push(vert(p));
      }
      for (let j = 0; j < cc.length - 1; j++) for (let i = 0; i < nb - 1; i++) {
        const v00 = id[j * nb + i], v10 = id[j * nb + i + 1], v01 = id[(j + 1) * nb + i], v11 = id[(j + 1) * nb + i + 1];
        if (s > 0) idx.push(v00, v10, v11, v00, v11, v01); else idx.push(v00, v11, v10, v00, v01, v11);
      }
    }
  }
  const n = pos.length / 3, loc = new Float32Array(n * 4), P = new Float32Array(n * 3), spigolo = new Float32Array(n), rotto = new Float32Array(n);
  const q = [0, 0, 0], e = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    let L = 0, quanti = 0;
    for (let k = 0; k < 3; k++) {
      const lim = h[k] - assi[k].rr;
      q[k] = clamp(p[k], -lim, lim);
      e[k] = (p[k] - q[k]) / assi[k].rr;
      L += e[k] * e[k];
      if (Math.abs(e[k]) > 1e-4) quanti++;
    }
    L = Math.sqrt(L);
    spigolo[i] = quanti >= 2 ? 1 : 0;
    let smusso = quanti >= 2 ? Math.min(1, L) : 0;
    if (L > 1e-6) for (let k = 0; k < 3; k++) p[k] = q[k] + (e[k] / L) * assi[k].rr;
    for (const [nx, ny, nz, d] of tagli) {
      const s = p[0] * nx + p[1] * ny + p[2] * nz - d;
      if (s > 0) { p[0] -= nx * s; p[1] -= ny * s; p[2] -= nz * s; rotto[i] = 1; smusso = 0; }
    }
    loc[i * 4] = p[0]; loc[i * 4 + 1] = p[1]; loc[i * 4 + 2] = p[2]; loc[i * 4 + 3] = smusso;
    const w = mappa(p);
    P[i * 3] = w[0]; P[i * 3 + 1] = w[1]; P[i * 3 + 2] = w[2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aLoc', new THREE.BufferAttribute(loc, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const f = (fbm3(x * 0.9 + seme, y * 0.9, z * 0.9, 3) - 0.5) * 2;
    const sc = spigolo[i] * Math.max(0, fbm3(x * 2.3, y * 2.3 + seme, z * 2.3, 2) - 0.45) * 2.4;
    const fr = rotto[i] * (fbm3(x * 3.1 + seme, y * 3.1, z * 3.1, 2) - 0.5) * 2;
    const d = bozza * f - sc * bozza * 2.4 + fr * bozza * 1.6;
    P[i * 3] += N.getX(i) * d; P[i * 3 + 1] += N.getY(i) * d; P[i * 3 + 2] += N.getZ(i) * d;
  }
  g.computeVertexNormals();
  return g;
}
// qualche scheggia grande portata via dagli spigoli di un blocco di semimisure h (piani nelle coordinate locali)
function schegge(h, quante, rnd) {
  const out = [];
  for (let k = 0; k < quante; k++) {
    const s = [rnd() < 0.5 ? -1 : 1, rnd() < 0.5 ? -1 : 1, rnd() < 0.5 ? -1 : 1];
    const libero = Math.floor(rnd() * 3);      // lo spigolo è lungo questo asse
    const n = s.map((v, i) => (i === libero ? (rnd() - 0.5) * 0.3 : v * (0.6 + rnd() * 0.5)));
    const l = Math.hypot(...n);
    const nn = n.map((v) => v / l);
    const lontano = nn.reduce((a, v, i) => a + Math.abs(v) * h[i], 0);
    out.push([...nn, lontano - (0.12 + rnd() * 0.16)]);
  }
  return out;
}

// trasformazioni per i blocchi: spostamento + rotazione (Euler XYZ)
function mappaRuota(cx, cy, cz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(cx, cy, cz);
  const v = new THREE.Vector3();
  return (p) => v.set(p[0], p[1], p[2]).applyMatrix4(m).toArray();
}

// Salda i vertici uguali di una geometria (indicizzata o no) e toglie i triangoli che diventano degeneri (i poli delle
// sfere): una superficie sola con le normali lisce.
function salda(geo) {
  const p = geo.attributes.position, mappa = new Map(), pos = [], nuovo = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let j = mappa.get(k);
    if (j === undefined) { j = pos.length / 3; mappa.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    nuovo[i] = j;
  }
  const src = geo.index ? geo.index.array : null, n = src ? src.length : p.count, idx = [];
  for (let t = 0; t < n; t += 3) {
    const a = nuovo[src ? src[t] : t], b = nuovo[src ? src[t + 1] : t + 1], c = nuovo[src ? src[t + 2] : t + 2];
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  geo.dispose();
  return g;
}

// Guglia di roccia lontana: alta, storta, a ripiani, che sale dal blu profondo (base in y = 0).
function guglia(seme, alta, r) {
  const g = salda(new THREE.CylinderGeometry(r * 0.3, r, alta, 10, 16));
  const p = g.attributes.position;
  const rnd = casuale(Math.floor(seme * 1000));
  const sp = [(rnd() - 0.5) * 0.3 * alta, (rnd() - 0.5) * 0.3 * alta], fr = 5 + rnd() * 4;
  // una spalla: un rigonfiamento di lato a un'altezza a caso (la sagoma non è mai un cono dritto)
  const sa = rnd() * PI * 2, sf = 0.35 + rnd() * 0.35;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const y = p.getY(i), f = (y + alta / 2) / alta, a = Math.atan2(z, x);
    const rip = 1 + 0.3 * Math.pow(Math.max(0, Math.sin(f * fr * PI * 2 + seme)), 5);
    const spalla = 0.55 * Math.exp(-(((f - sf) / 0.12) ** 2)) * Math.max(0, Math.cos(a - sa)) ** 2;
    // la cima si chiude tonda e storta (mai un taglio piatto)
    const tetto = f > 0.74 ? Math.sqrt(Math.max(0, 1 - ((f - 0.74) / 0.26) ** 2)) * (0.85 + 0.3 * Math.max(0, Math.cos(a - sa - 1.2))) : 1;
    const k = tetto * rip * (1 + spalla + 1.1 * (fbm3(Math.cos(a) * 1.3 + seme, f * 11, Math.sin(a) * 1.3, 3) - 0.5) + 0.3 * (rumore3(Math.cos(a) * 3 + seme, f * 26, Math.sin(a) * 3) - 0.5));
    x = x * k + sp[0] * f * f; z = z * k + sp[1] * f * f;
    p.setXYZ(i, x, y + alta / 2, z);
  }
  g.computeVertexNormals();
  return g;
}
// Rocchio di colonna scanalata (16 scanalature), consumato, coi tagli rotti a caso. Asse y, centrato.
function rocchio(seme, r, h, rotto = 0.18) {
  const g = salda(new THREE.CylinderGeometry(r, r, h, 32, 3));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr > 1e-4) {
      const a = Math.atan2(z, x), f = ((a / (PI * 2)) * 16 % 1 + 1) % 1;
      const k = 1 - 0.07 * Math.sin(PI * f) + 0.06 * (fbm3(x * 2 + seme, y * 2, z * 2, 2) - 0.5);
      x *= k; z *= k;
    }
    if (Math.abs(y) > h / 2 - 1e-3) y += Math.sign(y) * (fbm3(x * 1.7 + seme, seme, z * 1.7, 2) - 0.5) * 2 * rotto * r;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// ---- coralli (nel mucchio dei coralli rigidi: aT = tipo, coordinate per il disegno) ----
// Ramificato (a corna di cervo o a cespuglio fitto): rami affusolati che si aprono verso l'alto, punte chiare.
function coralloRamificato(M, x, y, z, s, rnd, cB, cP, fitto = false) {
  const E = [0, 0, 0, 0];
  const ramo = (p, dir, len, r, liv, maxLiv) => {
    const t0 = liv / (maxLiv + 1), t1 = (liv + 1) / (maxLiv + 1);
    const lati = liv === 0 ? 5 : liv === 1 ? 4 : 3;
    const dir2 = vNorm(vAdd(dir, [(rnd() - 0.5) * 0.35, 0.12, (rnd() - 0.5) * 0.35]));
    let fine;
    if (liv === 0) {
      // il tronco si piega a metà; i rami sono un tubo solo
      const mid = vAdd(p, vMul(dir, len * 0.5)), tm = (t0 + t1) / 2;
      fine = vAdd(mid, vMul(dir2, len * 0.5));
      tuboM(M, p, mid, r, r * 0.88, mixC(cB, cP, t0), mixC(cB, cP, tm), lati, E);
      tuboM(M, mid, fine, r * 0.88, r * 0.74, mixC(cB, cP, tm), mixC(cB, cP, t1), lati, E);
    } else {
      fine = vAdd(p, vMul(vNorm(vAdd(dir, dir2)), len));
      tuboM(M, p, fine, r, r * 0.74, mixC(cB, cP, t0), mixC(cB, cP, t1), lati, E);
    }
    if (liv >= maxLiv) { puntaM(M, fine, dir2, r * 0.74, cP, lati, E); return; }
    const figli = fitto && liv === 0 ? 3 : 2;
    for (let k = 0; k < figli; k++) {
      const a = rnd() * PI * 2, apri = 0.45 + rnd() * 0.45;
      const nd = vNorm(vAdd(dir2, [Math.cos(a) * apri, 0.18, Math.sin(a) * apri]));
      ramo(fine, nd, len * (0.72 + rnd() * 0.18), r * 0.74, liv + 1, maxLiv);
    }
  };
  const tronchi = fitto ? 4 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 2);
  for (let k = 0; k < tronchi; k++) {
    const a = (k / tronchi) * PI * 2 + rnd() * 0.8, inc = 0.2 + rnd() * 0.55;
    const dir = vNorm([Math.cos(a) * inc, 1, Math.sin(a) * inc]);
    const base = [x + Math.cos(a) * s * 0.06, y - 0.06, z + Math.sin(a) * s * 0.06];
    ramo(base, dir, s * (fitto ? 0.3 : 0.38) * (0.8 + rnd() * 0.4), s * (fitto ? 0.055 : 0.06), 0, 2);
  }
}
// Cervello: cupola bozzata; i meandri li disegna lo shader.
function coralloCervello(M, x, y, z, s, rnd, c) {
  const g = salda(new THREE.SphereGeometry(1, s > 0.4 ? 14 : 11, s > 0.4 ? 6 : 5, 0, PI * 2, 0, PI * 0.6));
  const p = g.attributes.position, seme = rnd() * 40;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    const k = 1 + 0.18 * (fbm3(_p.x * 1.5 + seme, _p.y * 1.5, _p.z * 1.5, 2) - 0.5) * 2;
    p.setXYZ(i, _p.x * k * s, (_p.y * k + 0.25) * s * 0.7, _p.z * k * s * 0.9);
  }
  g.computeVertexNormals();
  g.rotateY(rnd() * PI * 2);
  g.translate(x, y, z);
  const scuro = c.clone().multiplyScalar(0.5);
  M.geo(g, (X, Y) => _c.copy(scuro).lerp(c, ss(y - 0.05, y + 0.22 * s, Y)), (X, Y, Z) => [1, ((X - x) / s) * 2.4 + seme, ((Y - y) / s) * 2.4, ((Z - z) / s) * 2.4]);
}
// Tavola: un piatto largo dal bordo ondulato su un gambo corto, coi raggi e gli anelli di crescita (nello shader);
// 'piani' > 1 aggiunge piatti più piccoli attorno.
function piattoCorallo(M, cx, cy, cz, R, rnd, c1, c2) {
  const NA = R > 0.75 ? 16 : R > 0.42 ? 12 : 9, NR = R > 0.75 ? 3 : 2, f = [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3];
  const incl = [(rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3];
  const raggio = (a) => R * (1 + 0.13 * Math.sin(3 * a + f[0]) + 0.07 * Math.sin(7 * a + f[1]) + 0.035 * Math.sin(15 * a + f[2]));
  const pos = [], idx = [];
  const punto = (a, t, sotto) => {
    const rr = raggio(a) * t, px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
    let py = 0.16 * R * t * t + 0.05 * R * Math.sin(5 * a + f[1]) * t * t * t + incl[0] * px + incl[1] * pz;
    if (sotto) py -= 0.05 * R * (1.2 - t) + 0.015;
    return [cx + px, cy + py, cz + pz];
  };
  for (const sotto of [false, true]) {
    const o = pos.length / 3;
    pos.push(...punto(0, 0, sotto));
    for (let r = 1; r <= NR; r++) for (let j = 0; j < NA; j++) pos.push(...punto((j / NA) * PI * 2, r / NR, sotto));
    const id = (r, j) => (r === 0 ? o : o + 1 + (r - 1) * NA + (j % NA));
    for (let j = 0; j < NA; j++) {
      if (!sotto) idx.push(id(0, 0), id(1, j + 1), id(1, j)); else idx.push(id(0, 0), id(1, j), id(1, j + 1));
      for (let r = 1; r < NR; r++) {
        const a = id(r, j), b = id(r, j + 1), c = id(r + 1, j + 1), d = id(r + 1, j);
        if (!sotto) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
      }
    }
  }
  const sopraB = (j) => 1 + (NR - 1) * NA + (j % NA), sottoB = (j) => 1 + NR * NA + 1 + (NR - 1) * NA + (j % NA);
  for (let j = 0; j < NA; j++) idx.push(sopraB(j), sopraB(j + 1), sottoB(j + 1), sopraB(j), sottoB(j + 1), sottoB(j));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  M.geo(g, (X, Y, Z, nx, ny) => {
    const t = Math.hypot(X - cx, Z - cz) / R;
    return _c.copy(c2).lerp(c1, ss(0.1, 0.95, t)).multiplyScalar(ny < -0.3 ? 0.55 : 1);
  }, (X, Y, Z) => [2, (X - cx) / R, (Y - cy) / R, (Z - cz) / R]);
}
function coralloTavola(M, x, y, z, s, rnd, c1, c2, piani = 1) {
  const hG = s * (0.13 + rnd() * 0.09);
  const cima = [x + (rnd() - 0.5) * 0.12 * s, y + hG, z + (rnd() - 0.5) * 0.12 * s];
  tuboM(M, [x, y - 0.1, z], cima, s * 0.09, s * 0.06, c2.clone().multiplyScalar(0.6), c2, 6, [2, 0, 0, 0]);
  piattoCorallo(M, cima[0], cima[1], cima[2], s, rnd, c1, c2);
  // i piani in più: piatti più piccoli su gambi corti, uno più su e uno più giù (a pagoda)
  for (let k = 1; k < piani; k++) {
    const a = rnd() * PI * 2, d = s * (0.35 + rnd() * 0.25), s2 = s * (0.45 + rnd() * 0.25);
    const q = [cima[0] + Math.cos(a) * d, cima[1] + s * (k % 2 ? 0.22 : -0.16) * (0.8 + rnd() * 0.4), cima[2] + Math.sin(a) * d];
    tuboM(M, [cima[0], cima[1] - 0.05 * s, cima[2]], q, s * 0.05, s * 0.04, c2.clone().multiplyScalar(0.6), c2, 5, [2, 0, 0, 0]);
    piattoCorallo(M, q[0], q[1], q[2], s2, rnd, c1, c2);
  }
}
// Spugne a vaso: uno, due o tre vasi (profilo girato) col labbro che ondeggia, scuri dentro; i pori li disegna lo shader.
function spugnaVaso(M, x, y, z, s, rnd, c1, quanti = 1 + Math.floor(rnd() * 3)) {
  const dentro = c1.clone().multiplyScalar(0.18), piede = c1.clone().multiplyScalar(0.5), orlo = mixC(c1, col('#fff2dc'), 0.22);
  for (let k = 0; k < quanti; k++) {
    const h = s * (k === 0 ? 1 : 0.5 + rnd() * 0.4), r = h * (0.27 + rnd() * 0.1);
    // piede stretto, pancia, bocca larga, labbro, poi giù dentro
    const prof = [[r * 0.42, -0.12 * h], [r * 0.58, 0.18 * h], [r * 0.86, 0.58 * h], [r, h], [r * 0.9, h * 0.99], [r * 0.76, h * 0.86], [r * 0.46, h * 0.28]];
    const np = prof.length, S = 9;
    const g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), S);
    const p = g.attributes.position, fase = rnd() * 6.3, cols = [];
    for (let i = 0; i < p.count; i++) {
      const j = i % np, a = (Math.floor(i / np) / S) * PI * 2;
      if (j >= 3) p.setY(i, p.getY(i) + 0.07 * h * Math.sin(3 * a + fase) * (j === 6 ? 0.4 : 1));
      const cc = j >= 5 ? dentro : j >= 3 ? orlo : mixC(piede, c1, j / 2);
      cols.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const a = rnd() * PI * 2, d = k === 0 ? 0 : s * (0.18 + rnd() * 0.2), inc = k === 0 ? 0.06 : 0.16 + rnd() * 0.16;
    g.rotateZ(-Math.cos(a) * inc);
    g.rotateX(Math.sin(a) * inc);
    g.translate(x + Math.cos(a) * d, y, z + Math.sin(a) * d);
    M.geo(g, 'attributo', (X, Y, Z) => [3, ((X - x) / s) * 3, ((Y - y) / s) * 3, ((Z - z) / s) * 3]);
  }
}
// Corallo a colonne: canne dritte e tozze che salgono vicine, coi polipi a ciuffi (li disegna lo shader).
function coralloColonne(M, x, y, z, s, rnd, c1) {
  const n = 3 + Math.floor(rnd() * 4), piede = c1.clone().multiplyScalar(0.55), E = [4, 0, 0, 0];
  for (let k = 0; k < n; k++) {
    const a = rnd() * PI * 2, d = k === 0 ? 0 : s * (0.14 + rnd() * 0.22);
    const h = s * (k === 0 ? 1 : 0.4 + rnd() * 0.55), r = s * (0.075 + rnd() * 0.035);
    const b = [x + Math.cos(a) * d, y - 0.08 * s, z + Math.sin(a) * d];
    const cima = [b[0] + (rnd() - 0.5) * 0.12 * h, b[1] + h, b[2] + (rnd() - 0.5) * 0.12 * h];
    const ax = tuboM(M, b, cima, r * 1.12, r * 0.92, piede, c1, 6, E);
    puntaM(M, cima, ax, r * 0.92, c1, 6, E);
  }
}
// Mensola: corallo a lastra che cresce di fianco a una parete (mezzo disco dal bordo a lobi, un poco rialzato), nella
// direzione orizzontale 'dir'; raggi e anelli di crescita come le tavole.
function coralloMensola(M, x, y, z, dir, s, rnd, c1, c2) {
  const NA = 8, NR = 3, f = [rnd() * 6.3, rnd() * 6.3];
  const d = vNorm([dir[0], 0, dir[2]]), perp = [-d[2], 0, d[0]], spess = 0.07 * s;
  const raggio = (ph) => s * (1 + 0.14 * Math.sin(3 * ph + f[0]) + 0.07 * Math.sin(7 * ph + f[1]));
  const punto = (r, j, sotto) => {
    const ph = -PI / 2 + (PI * j) / NA, t = 0.18 + 0.82 * (r / NR), rr = raggio(ph) * t;
    const a = Math.cos(ph) * rr, b = Math.sin(ph) * rr;
    let py = 0.12 * s * t * t + 0.04 * s * Math.sin(5 * ph + f[1]) * t * t;
    if (sotto) py -= spess * (1.15 - 0.6 * t);
    return [x + d[0] * a + perp[0] * b, y + py, z + d[2] * a + perp[2] * b];
  };
  const pos = [], idx = [];
  const id = (sotto, r, j) => (sotto ? (NR + 1) * (NA + 1) : 0) + r * (NA + 1) + j;
  for (const sotto of [false, true]) for (let r = 0; r <= NR; r++) for (let j = 0; j <= NA; j++) pos.push(...punto(r, j, sotto));
  for (let r = 0; r < NR; r++) for (let j = 0; j < NA; j++) {
    idx.push(id(false, r, j), id(false, r, j + 1), id(false, r + 1, j), id(false, r, j + 1), id(false, r + 1, j + 1), id(false, r + 1, j));
    idx.push(id(true, r, j), id(true, r + 1, j), id(true, r, j + 1), id(true, r, j + 1), id(true, r + 1, j), id(true, r + 1, j + 1));
  }
  for (let j = 0; j < NA; j++) {
    const tj = id(false, NR, j), tj1 = id(false, NR, j + 1), bj = id(true, NR, j), bj1 = id(true, NR, j + 1);
    idx.push(tj, tj1, bj1, tj, bj1, bj);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  M.geo(g, (X, Y, Z, nx, ny) => _c.copy(c2).lerp(c1, ss(0.15, 0.95, Math.hypot(X - x, Z - z) / s)).multiplyScalar(ny < -0.3 ? 0.5 : 1),
    (X, Y, Z) => [2, (X - x) / s, (Y - y) / s, (Z - z) / s]);
}
// Alghe che pendono (dal sotto dell'arco): nastri sottili che scendono e ondeggiano con la risacca.
function alghePendenti(M, x, y, z, s, rnd, cB, cP) {
  const n = 4 + Math.floor(rnd() * 4);
  for (let k = 0; k < n; k++) {
    const bx = x + (rnd() - 0.5) * 0.5 * s, bz = z + (rnd() - 0.5) * 0.5 * s;
    const h = s * (0.5 + rnd() * 0.7), w = 0.04 + rnd() * 0.03, fa = rnd() * PI, fx = Math.cos(fa), fz = Math.sin(fa), nrm = [fz, 0, -fx];
    const fase = rnd() * 0.8;
    let prima = null;
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      const c = [bx + Math.sin(t * 2 + fase * 5) * 0.06 * h, y - h * t, bz + Math.cos(t * 2.3 + fase * 4) * 0.05 * h];
      const hw = (w * (1 - 0.6 * t)) / 2;
      const Lp = [c[0] - fx * hw, c[1], c[2] - fz * hw], Rp = [c[0] + fx * hw, c[1], c[2] + fz * hw];
      const k2 = mixC(cB, cP, t);
      if (prima) {
        const e0 = [prima.t, fase, 0, 0.25 * h], e1 = [t, fase, 0, 0.25 * h];
        M.v(...prima.L, ...nrm, prima.k, e0); M.v(...prima.R, ...nrm, prima.k, e0); M.v(...Rp, ...nrm, k2, e1);
        M.v(...prima.L, ...nrm, prima.k, e0); M.v(...Rp, ...nrm, k2, e1); M.v(...Lp, ...nrm, k2, e1);
      }
      prima = { L: Lp, R: Rp, k: k2, t };
    }
  }
}

// Colonia massiccia che cresce dalla roccia lungo la normale n (girata verso l'alto di quanto dice 'alza': le colonie
// crescono verso la luce) e incassata per 'affonda' del raggio, così sembra nata lì: 'cervello' (cupola liscia, i meandri
// li disegna lo shader, sempre della stessa misura), 'lobi' (gonfia di lobi grossi, con le valli più scure e i polipi) o
// 'cuscino' (bassa, larga e bozzata). s = raggio. Rende la cima.
const _su = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
function coralloCupola(M, p, n, s, rnd, c, tipo = 'cervello', alza = 1.2, affonda = 0.26, vicina = false) {
  // i segmenti secondo la misura (le teste grandi si vedono anche da vicino, dalle camere ai lati: niente spigoli)
  const fitta = s > 0.5 || vicina, grande = s > 0.85, minima = s < 0.3 && !vicina;
  const g = salda(new THREE.SphereGeometry(1, grande ? 16 : fitta ? 12 : minima ? 8 : 10, grande ? 6 : fitta ? 5 : minima ? 3 : 4, 0, PI * 2, 0, PI * 0.56));
  const P = g.attributes.position, seme = rnd() * 40, cols = [];
  const lobi = tipo === 'lobi' ? Array.from({ length: 5 + Math.floor(rnd() * 3) }, () => [vNorm([rnd() - 0.5, 0.2 + rnd() * 0.8, rnd() - 0.5]), 0.17 + rnd() * 0.15]) : [];
  const alto = tipo === 'cuscino' ? 0.5 : tipo === 'lobi' ? 0.88 : 0.72, bozza = tipo === 'cuscino' ? 0.24 : 0.13;
  const scuro = c.clone().multiplyScalar(0.42);
  for (let i = 0; i < P.count; i++) {
    _p.fromBufferAttribute(P, i);
    let l = 0;
    for (const [d, a] of lobi) l += a * Math.max(0, _p.x * d[0] + _p.y * d[1] + _p.z * d[2]) ** 7;
    const k = 1 + l + bozza * (fbm3(_p.x * 1.7 + seme, _p.y * 1.7, _p.z * 1.7, 2) - 0.5) * 2;
    const y = (_p.y * k + 0.24) * alto;
    P.setXYZ(i, _p.x * k, y, _p.z * k);
    // più scura al piede e nelle valli tra i lobi
    _c.copy(scuro).lerp(c, ss(0.0, 0.55 * alto, y) * (tipo === 'lobi' ? 0.55 + 0.45 * ss(0.92, 1.22, k) : 1));
    cols.push(_c.r, _c.g, _c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  _su.set(n[0], n[1] + alza, n[2]).normalize();
  g.rotateY(rnd() * PI * 2);
  g.scale(s, s, s);
  g.applyQuaternion(_q.setFromUnitVectors(_y, _su));
  const b = [p[0] - _su.x * affonda * s, p[1] - _su.y * affonda * s, p[2] - _su.z * affonda * s];
  g.translate(b[0], b[1], b[2]);
  const T = tipo === 'cervello' ? 1 : tipo === 'lobi' ? 4 : 0, kL = (2.4 * Math.max(1, s / 0.55)) / s;
  M.geo(g, 'attributo', T === 1 ? (X, Y, Z) => [1, (X - b[0]) * kL + seme, (Y - b[1]) * kL, (Z - b[2]) * kL] : [T, 0, 0, 0]);
  // la cima, appena sotto la superficie (ci si posa sopra un'altra cosa)
  const h = (tipo === 'cuscino' ? 0.52 : tipo === 'lobi' ? 0.92 : 0.77) * s;
  return [b[0] + _su.x * h, b[1] + _su.y * h, b[2] + _su.z * h];
}

// Masso della barriera: il masso scolpito del KIT (palla bozzata tagliata da piani: facce larghe e spigoli vivi, mai una
// pagnotta), scalato, inclinato, girato e reso ruvido dal rumore lungo la normale (le incrostazioni). Già nel mondo.
function massoBarriera(seme, dett, sc, pos, ry = 0, schiaccia = 1, incl = 0, ruvido = 0.06) {
  const g = geometriaMasso(seme, dett, schiaccia);
  g.scale(sc[0], sc[1], sc[2]);
  if (incl) g.rotateZ(incl);
  g.rotateY(ry);
  g.translate(pos[0], pos[1], pos[2]);
  g.computeVertexNormals();
  if (ruvido > 0) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = ruvido * ((fbm3(x * 0.7 + seme, y * 0.7, z * 0.7, 3) - 0.5) * 2 + 0.6 * (rumore3(x * 2.4, y * 2.4 + seme, z * 2.4) - 0.5));
      p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    }
    g.computeVertexNormals();
  }
  g.computeBoundingSphere();
  return g;
}
// La quota più alta della geometria vicino a (x, z) (entro r in orizzontale): serve a posare un masso sull'altro.
function cimaDi(g, x, z, r) {
  const p = g.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) - x, dz = p.getZ(i) - z;
    if (dx * dx + dz * dz < r * r) y = Math.max(y, p.getY(i));
  }
  return y;
}
// Il punto più alto di una geometria.
function piuAlto(g) {
  const p = g.attributes.position;
  let k = 0;
  for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(k)) k = i;
  return [p.getX(k), p.getY(k), p.getZ(k)];
}
// Punti d'appoggio veri sulla superficie (vertici con la loro normale): 'sopra' dove la faccia guarda in su, 'lati' sui
// fianchi. Servono a posare i coralli proprio sulla roccia.
function appoggi(g) {
  const p = g.attributes.position, n = g.attributes.normal, sopra = [], lati = [];
  for (let i = 0; i < p.count; i++) {
    const ny = n.getY(i);
    const v = { p: [p.getX(i), p.getY(i), p.getZ(i)], n: [n.getX(i), ny, n.getZ(i)] };
    if (ny > 0.72) sopra.push(v); else if (ny > -0.25 && ny < 0.5) lati.push(v);
  }
  return { sopra, lati };
}

// ---- cose che ondeggiano (aS = peso dell'ondeggiare, fase, bagliore, ampiezza in metri) ----
// Anemone: colonna corta e due corone di tentacoli che si aprono, con le punte che si accendono.
function anemone(M, x, y, z, s, rnd, cCorpo, cTent, cPunta, luce) {
  const fase = rnd() * 6.3;
  tuboM(M, [x, y - 0.06, z], [x, y + 0.2 * s, z], 0.15 * s, 0.19 * s, cCorpo.clone().multiplyScalar(0.6), cCorpo, 8, [0, fase, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * PI * 2, a1 = ((i + 1) / 8) * PI * 2, r = 0.19 * s, yy = y + 0.2 * s;
    M.v(x, yy + 0.03 * s, z, 0, 1, 0, cCorpo, [0, fase, 0, 0]);
    M.v(x + Math.cos(a1) * r, yy, z + Math.sin(a1) * r, 0, 1, 0, cCorpo, [0, fase, 0, 0]);
    M.v(x + Math.cos(a0) * r, yy, z + Math.sin(a0) * r, 0, 1, 0, cCorpo, [0, fase, 0, 0]);
  }
  const nT = 10;
  for (let k = 0; k < nT; k++) {
    const a = (k / nT) * PI * 2 + rnd() * 0.15, interno = k % 2 === 1;
    const r0 = (interno ? 0.09 : 0.16) * s;
    let p = [x + Math.cos(a) * r0, y + 0.2 * s, z + Math.sin(a) * r0];
    let dir = vNorm([Math.cos(a) * (interno ? 0.35 : 0.8), 1, Math.sin(a) * (interno ? 0.35 : 0.8)]);
    const len = (interno ? 0.26 : 0.34) * s * (0.8 + rnd() * 0.4), ft = fase + rnd() * 1.5, r = 0.024 * s;
    for (let j = 0; j < 2; j++) {
      const t0 = j / 2, t1 = (j + 1) / 2;
      const q = vAdd(p, vMul(dir, len / 2));
      tuboM(M, p, q, r * (1 - t0 * 0.55), r * (1 - t1 * 0.55), mixC(cTent, cPunta, t0 * t0), mixC(cTent, cPunta, t1 * t1), 3,
        [t0, ft, luce * t0 * t0, 0.16 * s], [t1, ft, luce * t1 * t1, 0.16 * s]);
      dir = vNorm(vAdd(dir, [Math.cos(a) * 0.45, -0.18, Math.sin(a) * 0.45]));
      p = q;
    }
    puntaM(M, p, dir, r * 0.45, cPunta, 3, [1, ft, luce, 0.16 * s]);
  }
}
// Ciuffo d'alghe: nastri sottili che salgono dalla sabbia (o dalla quota y0) e si piegano.
function ciuffoAlghe(M, x, z, s, rnd, cB, cP, y0 = null) {
  const n = 6 + Math.floor(rnd() * 4);
  for (let k = 0; k < n; k++) {
    const a = rnd() * PI * 2, d = rnd() * 0.3 * s;
    const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, by = (y0 ?? quotaFondo(bx, bz)) - 0.03;
    const h = s * (0.45 + rnd() * 0.6), w = 0.03 + rnd() * 0.025;
    const lx = Math.cos(a) * 0.3 + (rnd() - 0.5) * 0.3, lz = Math.sin(a) * 0.3 + (rnd() - 0.5) * 0.3;
    const fa = rnd() * PI, fx = Math.cos(fa), fz = Math.sin(fa), nrm = [fz, 0, -fx];
    const fase = rnd() * 0.8;
    let prima = null;
    const nS = s < 0.32 ? 2 : 3;
    for (let j = 0; j <= nS; j++) {
      const t = j / nS;
      const c = [bx + lx * h * t * t, by + h * t * (1 - 0.1 * t), bz + lz * h * t * t];
      const hw = (w * (1 - 0.75 * t)) / 2;
      const L = [c[0] - fx * hw, c[1], c[2] - fz * hw], Rr = [c[0] + fx * hw, c[1], c[2] + fz * hw];
      const k2 = mixC(cB, cP, t);
      if (prima) {
        const e0 = [prima.t, fase, 0, 0.3 * h], e1 = [t, fase, 0, 0.3 * h];
        M.v(...prima.L, ...nrm, prima.k, e0); M.v(...prima.R, ...nrm, prima.k, e0); M.v(...Rr, ...nrm, k2, e1);
        M.v(...prima.L, ...nrm, prima.k, e0); M.v(...Rr, ...nrm, k2, e1); M.v(...L, ...nrm, k2, e1);
      }
      prima = { L, R: Rr, k: k2, t };
    }
  }
}
// Gorgonie a frusta: bacchette sottili rosse o arancio che oscillano.
function frustate(M, x, y, z, s, rnd, c, cP) {
  const n = 4 + Math.floor(rnd() * 4);
  for (let k = 0; k < n; k++) {
    const a = rnd() * PI * 2, d = rnd() * 0.25 * s;
    const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
    const h = s * (0.8 + rnd() * 0.8), fase = rnd() * 6.3;
    const lx = (rnd() - 0.5) * 0.3, lz = (rnd() - 0.5) * 0.3;
    let p = [bx, y - 0.05, bz];
    for (let j = 0; j < 5; j++) {
      const t0 = j / 5, t1 = (j + 1) / 5;
      const q = [bx + lx * h * t1 * t1 + Math.sin(t1 * 4 + fase) * 0.05 * h, y + h * t1, bz + lz * h * t1 * t1];
      tuboM(M, p, q, 0.02 * s * (1 - t0 * 0.5), 0.02 * s * (1 - t1 * 0.5), mixC(c, cP, t0), mixC(c, cP, t1), 3, [t0, fase, 0, 0.3 * h], [t1, fase, 0, 0.3 * h]);
      p = q;
    }
  }
}

// ---- creature ----
// Pesce lungo 1 (muso verso +z): corpo a fuso di anelli ellittici, coda a forbice e pinna dorsale.
// aDati = (quanto batte la coda, 0 corpo / 1 pinna).
function geometriaPesce() {
  const anelli = [[0.5, 0, 0], [0.37, 0.085, 0.052], [0.12, 0.14, 0.073], [-0.16, 0.1, 0.05], [-0.32, 0.035, 0.02]];
  const L = 4, pos = [], nor = [], dati = [];
  const coda = (z) => clamp((0.3 - z) / 0.82, 0, 1);
  const P = (i, k) => { const [z, h, w] = anelli[i], a = (k / L) * PI * 2; return [Math.cos(a) * w, Math.sin(a) * h, z]; };
  const N = (i, k) => {
    const [, h, w] = anelli[i], a = (k / L) * PI * 2;
    return h === 0 ? [0, 0, 1] : vNorm([Math.cos(a) / w, Math.sin(a) / h, i === 1 ? 0.6 : 0]);
  };
  const add = (p, n, parte) => { pos.push(...p); nor.push(...n); dati.push(coda(p[2]), parte); };
  for (let i = 0; i < anelli.length - 1; i++) for (let k = 0; k < L; k++) {
    const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), d = P(i, k + 1);
    add(a, N(i, k), 0); add(b, N(i + 1, k), 0); add(c, N(i + 1, k + 1), 0);
    if (i > 0) { add(a, N(i, k), 0); add(c, N(i + 1, k + 1), 0); add(d, N(i, k + 1), 0); }
  }
  // coda a forbice e pinna dorsale (doppia faccia nello shader)
  for (const t of [[[0, 0.03, -0.3], [0, 0.17, -0.53], [0, 0, -0.43]], [[0, -0.03, -0.3], [0, 0, -0.43], [0, -0.17, -0.53]], [[0, 0.12, 0.18], [0, 0.1, -0.12], [0, 0.22, 0.0]]])
    for (const p of t) add(p, [1, 0, 0], 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 2));
  return g;
}
// Medusa larga 1: campana (profilo girato), quattro braccia orali a velo e i tentacoli sottili.
// aDati = (0 campana / 1 braccia / 2 tentacoli, posizione lungo il pezzo, angolo).
function geometriaMedusa() {
  const pos = [], nor = [], dati = [];
  const add = (p, n, d) => { pos.push(...p); nor.push(...n); dati.push(...d); };
  const prof = [[0, 0.55], [0.17, 0.53], [0.31, 0.47], [0.41, 0.37], [0.47, 0.24], [0.5, 0.1], [0.5, 0.02], [0.46, -0.03]];
  const S = 16, np = prof.length;
  const nP = (j) => {
    const a = prof[Math.max(0, j - 1)], b = prof[Math.min(np - 1, j + 1)];
    return vNorm([-(b[1] - a[1]), b[0] - a[0], 0]);
  };
  const V3 = (j, k) => { const a = (k / S) * PI * 2, [r, y] = prof[j]; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const N3 = (j, k) => { const a = (k / S) * PI * 2, n = nP(j); return [Math.cos(a) * n[0], n[1], Math.sin(a) * n[0]]; };
  for (let j = 0; j < np - 1; j++) for (let k = 0; k < S; k++) {
    const q = [[j, k], [j + 1, k], [j + 1, k + 1], [j, k], [j + 1, k + 1], [j, k + 1]];
    for (const [a, b] of q) add(V3(a, b), N3(a, b), [0, a / (np - 1), (b / S) * PI * 2]);
  }
  const nastro = (x0, z0, lung, larg0, larg1, seg, tipo, ondula, ang) => {
    for (let j = 0; j < seg; j++) {
      const t0 = j / seg, t1 = (j + 1) / seg;
      const p0 = [x0 + Math.sin(t0 * ondula) * 0.06, -lung * t0, z0], p1 = [x0 + Math.sin(t1 * ondula) * 0.06, -lung * t1, z0];
      const w0 = larg0 + (larg1 - larg0) * t0, w1 = larg0 + (larg1 - larg0) * t1;
      const a = [p0[0] - w0 / 2, p0[1], p0[2]], b = [p0[0] + w0 / 2, p0[1], p0[2]], c = [p1[0] + w1 / 2, p1[1], p1[2]], d = [p1[0] - w1 / 2, p1[1], p1[2]];
      for (const [p, t] of [[a, t0], [b, t0], [c, t1], [a, t0], [c, t1], [d, t1]]) add(p, [0, 0, 1], [tipo, t, ang]);
    }
  };
  for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2 + 0.4; nastro(Math.cos(a) * 0.06, Math.sin(a) * 0.06, 1.1 + k * 0.08, 0.13, 0.05, 8, 1, 9 + k, a); }
  for (let k = 0; k < 14; k++) { const a = (k / 14) * PI * 2; nastro(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 1.7 + ((k * 7) % 5) * 0.2, 0.022, 0.012, 9, 2, 5, a); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 3));
  return g;
}
// Grande razza (forma inventata): ali larghe a punta con il bordo d'uscita a festoni, due lobi davanti, coda lunga.
// Mezza apertura 1, muso verso +z. aM = (distanza dall'asse, z).
function geometriaRazza() {
  const NU = 26, NV = 8, pos = [], idx = [], dati = [];
  const le = (x) => 0.45 - 0.45 * Math.pow(x, 1.6) - 0.25 * Math.pow(x, 4);
  const te = (x) => -0.55 + 0.45 * Math.pow(x, 0.7) - 0.15 * Math.pow(x, 6) + 0.03 * Math.sin(x * 19) * x;
  const sp = (x, v) => (0.11 * (1 - ss(0, 0.32, x)) + 0.012) * Math.sin(PI * v);
  for (const lato of [1, -1]) {
    const o = pos.length / 3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const x = -1 + (2 * i) / NU, ax = Math.abs(x), v = j / NV;
      const z = te(ax) + (le(ax) - te(ax)) * v;
      pos.push(x, lato * sp(ax, v) * 0.5 - 0.07 * ax * ax, z);
      dati.push(ax, z);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = o + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
      if (lato > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  // lobi davanti e coda (nastri sottili)
  const quad = (p) => { const k = pos.length / 3; for (const q of p) { pos.push(...q); dati.push(Math.abs(q[0]), q[2]); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const s of [-1, 1]) quad([[s * 0.09, 0, 0.42], [s * 0.17, 0, 0.42], [s * 0.15, -0.06, 0.62], [s * 0.1, -0.05, 0.6]]);
  quad([[-0.012, 0, -0.5], [0.012, 0, -0.5], [0.004, 0.01, -1.55], [-0.004, 0.01, -1.55]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(dati, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Un'istanza per oggetto su una geometria base qualunque (pesci, meduse, ventagli).
function istanze(R, base, n, attributi) {
  const g = R(new THREE.InstancedBufferGeometry());
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  if (base.index) g.setIndex(base.index);
  for (const [nome, dim, dati] of attributi) g.setAttribute(nome, new THREE.InstancedBufferAttribute(dati instanceof Float32Array ? dati : new Float32Array(dati), dim));
  g.instanceCount = n;
  return g;
}

function costruisciAbisso(R) {
  let rnd = casuale(31337);   // let: qualche tratto usa per un momento un generatore suo
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-abisso';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t % PER; });
  const L = caricatore(R, CARTELLA);
  const tRumore = { value: texturaRumore() };
  // la stessa immagine due volte: le caustiche che scorrono (grandi, basta il filtro semplice) e la grana della sabbia
  // (fine, vista di sbieco: col filtro anisotropo)
  const tCaust = { value: L.tex('abisso_caustiche.webp', { ripeti: true, lineare: true, anisotropia: 1 }) };
  const tGrana = { value: L.tex('abisso_caustiche.webp', { ripeti: true, lineare: true, anisotropia: 4 }) };
  const tVentagli = { value: L.tex('abisso_ventagli.webp', { anisotropia: 2 }) };
  const tPietra = { value: L.tex('abisso_pietra.webp', { ripeti: true, lineare: true, anisotropia: 2 }) };
  const tLontano = { value: L.tex('abisso_lontano.webp', { lineare: true, anisotropia: 1 }) };
  const luciU = uniformiLuci(LUCI_ABISSO);
  const uSole = { value: new THREE.Vector3(...LUCI_ABISSO.a.dir).normalize() };
  const uni = (extra = {}) => ({ ...luciU, uTempo: tempo, tRumore, tCaust, uSole, uPronto: L.pronto, ...extra });
  const TESTA = /* glsl */`
    uniform float uTempo, uPronto;
    ${GLSL_FBM_T}
    ${GLSL_HASH}
    ${GLSL_LUCI}
    ${GLSL_ACQUA}
    ${GLSL_CAUSTICHE}`;
  const CODA = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;

  // ---- luci della scena (illuminano i lottatori): azzurro dall'alto, ciano di taglio, caldo dalla sabbia ----
  for (const k of ['a', 'b', 'c']) {
    const l = LUCI_ABISSO[k];
    const d = new THREE.DirectionalLight(l.col, l.i);
    d.position.set(...l.dir.map((v) => v * 10));
    gruppo.add(d, d.target);
  }
  gruppo.add(new THREE.HemisphereLight(LUCI_ABISSO.cielo, LUCI_ABISSO.terra, LUCI_ABISSO.emisfero));
  const nebbia = new THREE.Fog('#1a6a92', 18, 160);

  // =============================================================================================
  // L'acqua: blu profondo in basso, verde acqua in alto e la superficie che luccica, vista da sotto. Oltre il ciglio
  // l'acqua disegna anche i tre strati di sagome dipinte (guglie, colonnato, muro con la finestra, acquedotto): per ogni
  // pixel il raggio incontra i tre archi di cilindro, dal più lontano al più vicino; il colore lo dà l'acqua nella
  // direzione di vista (la luce dipinta la schiarisce o la scurisce, i coralli la scaldano, in basso sparisce nel blu).
  // Così sono una passata sola e si colorano solo i pixel dove si vede l'acqua.
  // =============================================================================================
  {
    const f = (v) => v.toFixed(3);
    const strati = STRATI_ABISSO.map(([r, y0, y1, u0, u1, v0, v1], s) => /* glsl */`
            t = strato(d, ${f(r)}, ${f(y0)}, ${f(y1)}, vec4(${f(u0)}, ${f(u1)}, ${f(v0)}, ${f(v1)}), yh);
            c = mix(c, tinta(t, ${f(s / 2)}, aq, yh), t.a);`).reverse().join('');
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, tRumore, tCaust, tLontano, uSole, uPronto: L.pronto },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto;
        uniform sampler2D tCaust, tLontano;
        varying vec3 vDir;
        ${GLSL_FBM_T}
        ${GLSL_DITHER}
        ${GLSL_ACQUA}
        float gArco(float x) { float r = 1.41421356 * x; return log((x * x + r + 1.0) / (x * x - r + 1.0)) + 2.0 * atan(r + 1.0) + 2.0 * atan(r - 1.0); }
        // uno strato: dove il raggio d incontra l'arco di raggio R (y del punto in yh) e il colore dipinto lì
        vec4 strato(vec3 d, float R, float y0, float y1, vec4 at, out float yh) {
          vec2 o = vec2(cameraPosition.x, cameraPosition.z - ${f(ZC)});
          float a = dot(d.xz, d.xz), b = dot(o, d.xz), q = dot(o, o) - R * R;
          float t = (sqrt(max(b * b - a * q, 0.0)) - b) / max(a, 1e-6);
          vec3 h = cameraPosition + d * t;
          yh = h.y;
          float th = degrees(atan(h.x, ${f(ZC)} - h.z));
          float u = 0.5 + gArco(th / ${f(TH_S)}) * ${(0.5 / G_ARCO(TH_MAX / TH_S)).toFixed(6)};
          float v = (h.y - y0) / (y1 - y0);
          vec4 tx = texture2D(tLontano, vec2(mix(at.x, at.y, u), mix(at.z, at.w, clamp(v, 0.0, 1.0))));
          tx.a *= step(0.0, v) * step(v, 1.0) * uPronto;
          return tx;
        }
        vec3 tinta(vec4 t, float s, vec3 aq, float yh) {
          vec3 c = mix(aq * mix(0.36, 0.78, s), aq * mix(1.3, 1.08, s), t.r);
          c = mix(c, aq * vec3(1.55, 0.8, 0.74), t.g * mix(0.65, 0.0, s));
          return mix(c, aq, smoothstep(-2.0, -12.0, yh) * 0.6);
        }
        void main() {
          vec3 d = normalize(vDir);
          vec3 aq = acquaDir(d);
          vec3 c = aq;
          if (d.y > 0.09) {
            // la superficie a 30 m: un reticolo di luce che trema, che svanisce lontano
            float t = (${AB.superficie.toFixed(1)} - cameraPosition.y) / d.y;
            vec2 p = cameraPosition.xz + d.xz * t;
            vec2 w = texture2D(tRumore, (p * 0.05 + vec2(uTempo * ${V(0.03, 8)}, uTempo * ${V(0.025, 8)})) * 0.125).rg - 0.5;
            float a = texture2D(tCaust, p * 0.03 + w * 0.1 + vec2(uTempo * ${V(0.006)}, 0.0)).r;
            float b = texture2D(tCaust, p * 0.045 - w * 0.12 + vec2(0.0, uTempo * ${V(0.005)})).g;
            float luce = pow(a * 0.6 + b * 0.5, 2.0);
            float vicino = exp(-t * 0.011) * smoothstep(0.09, 0.3, d.y);
            c += ${lin('#c9fff0')} * luce * vicino * 0.7;
            c += ${lin('#7fe8de')} * smoothstep(0.55, 0.85, d.y) * 0.25;
          }
          // gli strati dipinti (sopra i 25° di elevazione non c'è più niente di dipinto)
          if (d.y < 0.42) {
            vec4 t; float yh;${strati}
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    // disegnata dopo le cose opache e col test di profondità: si colorano solo i pixel dove si vede l'acqua
    const acqua = cupola(R, mat, 'acqua');
    acqua.renderOrder = 1;
    gruppo.add(acqua);
  }

  // =============================================================================================
  // Le cose sul ripiano, raccolte per materiale: pietre (arco, rovine, massi della barriera e del ciglio), coralli rigidi,
  // cose che ondeggiano (alghe, anemoni, gorgonie a frusta) e gorgonie a ventaglio.
  // aP = (0 pietra lavorata / 1 roccia, fregio o quanto è «scura», seme), aL = coordinate locali e smusso.
  // =============================================================================================
  const MP = new Mucchio([['aP', 3], ['aL', 4]]);
  const MC = new Mucchio([['aT', 4]]);
  const MS = new Mucchio([['aS', 4]]);
  const ventagli = [];
  const ombre = [];          // [x, z, raggio, forza]: ombre di contatto sul fondo
  const ingombri = [];       // [x, z, raggio]: posti già presi sulla sabbia
  const occupati = [];       // [x, y, z, raggio]: posti già presi dai coralli
  const teste = [];          // [x, y, z, raggio]: colonie attorno a cui girano i pesci di barriera
  const fessure = [];        // [x, y, z, quanto conta]: da dove escono le bolle
  const PIETRA = col('#b9ac95'), CHIAVE = col('#cdbf9c');
  // la roccia della barriera è fredda e più scura dei coralli (così le colonie calde si staccano); la cornice ancora di più
  const ROCCIA = col('#6a6482'), SCURA = col('#5e3470'), GRIGIA = col('#7c7888'), SASSO = col('#a0968a');
  const tinta = (base) => (x, y, z) => _c.copy(base).multiplyScalar(0.6 + 0.4 * ss(-0.15, 0.9, y - quotaFondo(x, z)));
  let nPietre = 0;
  const semePietra = () => (nPietre++ * 0.618034) % 1;
  const blocco = (h, r, mappa, seme, fregio = 0, o = {}) => {
    const g = bloccoPietra(h, r, mappa, seme, o.bozza ?? 0.05, o.passo ?? 1.0, o.tagli ?? [], o.fine ?? false);
    const sp = o.spostaL ?? [0, 0, 0], sb = semePietra();
    MP.geo(g, tinta(o.base ?? PIETRA), (x, y, z, i, ng) => {
      const a = ng.attributes.aLoc;
      return [0, fregio, sb, a.getX(i) + sp[0], a.getY(i) + sp[1], a.getZ(i) + sp[2], a.getW(i)];
    });
  };
  // rocchi di colonna (già nel mondo): le coordinate locali sono quelle rispetto al loro centro
  const pietraTonda = (g, cx, cy, cz) => { const sb = semePietra(); MP.geo(g, tinta(PIETRA), (X, Y, Z) => [0, 4, sb, X - cx, Y - cy, Z - cz, 0]); };
  const roccia = (g, base, scura = 0) => { const sb = semePietra(); MP.geo(g, tinta(base), [1, scura, sb, 0, 0, 0, 0]); };

  // ---- tavolozze ----
  // coralli caldi delle pareti (tavole e mensole: [bordo chiaro, centro]; rami: [piede, punte])
  const TAVOLE = [[col('#ff9a6a'), col('#c2502e')], [col('#ffc24a'), col('#c47a1a')], [col('#ff7aa8'), col('#b8356e')], [col('#ffd86a'), col('#b8902a')], [col('#c79aff'), col('#7a46b8')]];
  const RAMI = [[col('#d2486a'), col('#ffc6d4')], [col('#e8642a'), col('#ffd6a8')], [col('#e0a020'), col('#fff2b8')], [col('#e23a3a'), col('#ffa898')], [col('#b04cd8'), col('#ecccff')]];
  const CERVELLI = [col('#e0a040'), col('#c9cc58'), col('#ff8a4a'), col('#d474b8'), col('#f2c64a'), col('#8fc4a0')];
  const SPUGNE = [col('#9a4ae0'), col('#ff7a2a'), col('#f6c23a'), col('#e0407a'), col('#ff5a5a')];
  const COLONNE = [col('#e8c690'), col('#f2a8b4'), col('#d8d088')];
  const VENTAGLI = [col('#b03ad8'), col('#ff5a3a'), col('#ffb02a'), col('#ff4f8f'), col('#d84ad0'), col('#ffd040')];
  const ANEMONI = [
    [col('#c2304a'), col('#ff7ac0'), col('#ffe0f4'), 0.45], [col('#2a6a7a'), col('#4fe8d8'), col('#d8fff8'), 1.0],
    [col('#d0502a'), col('#ffb060'), col('#fff0c0'), 0.3], [col('#5a2a8a'), col('#b88aff'), col('#f0e0ff'), 0.7],
  ];
  // scuri e saturi: le masse in primo piano
  const VENT_SCURI = [col('#8a1c6e'), col('#a8182c'), col('#5c1c96'), col('#b4381a')];
  const RAMI_SCURI = [[col('#5a1640'), col('#d8407e')], [col('#401860'), col('#a85ee8')], [col('#6a2010'), col('#f0703a')]];
  const TAV_SCURE = [[col('#c04a78'), col('#5a1a40')], [col('#a05ad8'), col('#3a1a68')], [col('#e0702a'), col('#6a2410')]];
  const ANEM_SCURI = [[col('#5a1020'), col('#ff4a7a'), col('#ffd0e0'), 0.9], [col('#20304a'), col('#3fd8e8'), col('#d8fff8'), 1.2], [col('#4a1060'), col('#c070ff'), col('#f0d8ff'), 1.0]];
  const ALGHE = [[col('#4f6a2a'), col('#b6c95a')], [col('#3f6a4a'), col('#8fd08a')], [col('#6a5a2a'), col('#d2b85a')], [col('#6a2a3a'), col('#d86a7a')]];
  // le colonie massicce: a lobi (rosa corallo, lilla, senape, pesca, magenta, verde mare) e a cuscino; quelle scure
  const LOBI = [col('#ff8a78'), col('#c49ae8'), col('#e8b040'), col('#ffa070'), col('#e0509a'), col('#7fc8a8')];
  const CUSCINI = [col('#5fb89a'), col('#d0bc5a'), col('#e88a9a'), col('#a07ad8'), col('#f09a4a')];
  const CUP_SCURE = [col('#8a1c4e'), col('#4e1c74'), col('#93361a'), col('#1c5a6a'), col('#6a1c2a')];
  const CUPOLE = { cervello: CERVELLI, lobi: LOBI, cuscino: CUSCINI };
  const scegli = (a) => a[Math.floor(rnd() * a.length)];
  const ventaglio = (x, y, z, h, colore, yaw = (rnd() - 0.5) * 1.1) => {
    ventagli.push([x, y - 0.04 * h, z, yaw, h * (0.9 + rnd() * 0.25), h, Math.floor(rnd() * 4), colore.r, colore.g, colore.b, rnd() * 6.3]);
  };
  // un ventaglio si gira (non del tutto) verso la camera di base
  const versoCamera = (x, z) => Math.atan2(-x, 14 - z) * 0.7 + (rnd() - 0.5) * 0.5;
  const ramificato = (x, y, z, s, fitto = false, tav = RAMI) => { const [a, b] = scegli(tav); coralloRamificato(MC, x, y, z, s, rnd, a.clone().multiplyScalar(0.6), b, fitto); };
  const tavola = (x, y, z, s, piani = 1, tav = TAVOLE) => { const [a, b] = scegli(tav); coralloTavola(MC, x, y, z, s, rnd, a, b, piani); };
  const cervello = (x, y, z, s, tav = CERVELLI) => coralloCervello(MC, x, y, z, s, rnd, scegli(tav));
  const vasi = (x, y, z, s, quanti) => spugnaVaso(MC, x, y, z, s, rnd, scegli(SPUGNE), quanti);
  const colonne = (x, y, z, s) => coralloColonne(MC, x, y, z, s, rnd, scegli(COLONNE));
  const mensola = (x, y, z, dir, s, tav = TAVOLE) => { const [a, b] = scegli(tav); coralloMensola(MC, x, y, z, dir, s, rnd, a, b); };
  // mensole a gradini: la seconda più su, un poco di lato e più piccola (come i funghi sugli alberi)
  const mensole = (x, y, z, dir, s, quante = 1, tav = TAVOLE) => {
    const d = vNorm([dir[0], 0, dir[2]]), lat = [-d[2], 0, d[0]], [a, b] = scegli(tav);
    for (let k = 0; k < quante; k++) {
      const sp = k ? (rnd() < 0.5 ? -1 : 1) * 0.3 * s : 0;
      coralloMensola(MC, x + lat[0] * sp - d[0] * 0.07 * k, y + k * 0.36 * s, z + lat[2] * sp - d[2] * 0.07 * k, d, s * (k ? 0.72 : 1), rnd, a, b);
    }
  };
  const colonia = (p, n, s, tipo = 'cervello', tav = CUPOLE[tipo], alza = 1.2, affonda = 0.26, vicina = false) => coralloCupola(MC, p, n, s, rnd, scegli(tav), tipo, alza, affonda, vicina);
  const anem = (x, y, z, s, quale = Math.floor(rnd() * 4), tav = ANEMONI) => { const [a, b, c, l] = tav[quale % tav.length]; anemone(MS, x, y, z, s, rnd, a, b, c, l); };
  const alghe = (x, z, s, y0 = null) => { const [a, b] = scegli(ALGHE); ciuffoAlghe(MS, x, z, s, rnd, a, b, y0); };
  const fruste = (x, y, z, s) => frustate(MS, x, y, z, s, rnd, col('#c8322a'), col('#ff9a5a'));
  const pendono = (x, y, z, s) => { const [a, b] = scegli(ALGHE); alghePendenti(MS, x, y, z, s, rnd, a, b); };

  // =============================================================================================
  // L'arco antico (z = -21). Pilastri: zoccolo a due gradini, tre rocchi squadrati di altezze diverse (a destra quello di
  // mezzo è scivolato in avanti), echino con gli anelli scolpiti e abaco. L'anello: tredici conci di misure diverse,
  // smussati e scheggiati, la chiave più grande e sporgente con la spirale, il nono scivolato giù e in avanti; sopra, la
  // ghiera di conci sottili, dove ne manca uno (è caduto davanti al pilastro sinistro).
  // =============================================================================================
  const AZ = AB.arcoZ, PX = 7, R_IN = 6.15, R_EST = 7.85;
  let Y_IMP = 0;
  for (const s of [-1, 1]) {
    const x = s * PX;
    const z1 = [1.32, 0.17, 1.22], z2 = [1.12, 0.14, 1.02];
    blocco(z1, 0.1, mappaRuota(x, 0.12, AZ, 0, s * 0.03, 0), 11 + s, 0, { tagli: schegge(z1, 2, rnd) });
    blocco(z2, 0.09, mappaRuota(x + s * 0.03, 0.43, AZ + 0.02, 0, -s * 0.02, 0), 13 + s, 0, { tagli: schegge(z2, 2, rnd) });
    let y = 0.57;
    (s < 0 ? [0.62, 0.46, 0.55] : [0.5, 0.6, 0.53]).forEach((hh, k) => {
      const scivola = s > 0 && k === 1 ? 0.1 : 0;
      const h = [0.84 - k * 0.02, hh, 0.8 - k * 0.02];
      blocco(h, 0.1, mappaRuota(x + scivola * 0.6, y + hh, AZ + scivola, 0, (rnd() - 0.5) * 0.09, 0), 20 + k + s * 5, 0, { tagli: schegge(h, 1 + Math.floor(rnd() * 2), rnd), passo: 0.9 });
      y += hh * 2;
    });
    blocco([0.98, 0.24, 0.93], 0.12, mappaRuota(x, y + 0.24, AZ), 30 + s, 1, { fine: true, passo: 0.6 });
    const ab = [1.1, 0.18, 1.02];
    blocco(ab, 0.07, mappaRuota(x, y + 0.66, AZ, 0, s * 0.015, 0), 32 + s, 0, { tagli: schegge(ab, 2, rnd) });
    Y_IMP = y + 0.84;
    ombre.push([x, AZ, 1.9, 0.6]);
    ingombri.push([x, AZ, 1.8]);
  }
  // l'anello dei conci (gli angoli da sinistra, 180°, a destra, 0°)
  const conci = [];
  {
    const PESI = [1.06, 0.92, 1.12, 0.86, 1.0, 0.94, 1.3, 0.9, 1.08, 1.0, 0.84, 1.14, 0.96];
    const SOMMA = PESI.reduce((a, b) => a + b, 0);
    let ang = PI;
    PESI.forEach((w, k) => {
      const da = (w / SOMMA) * PI, phi = ang - da / 2;
      ang -= da;
      const chiave = k === 6, scivolato = k === 9;
      const rIn = R_IN - (chiave ? 0.12 : 0);
      const rOut = R_IN + 1.22 + (chiave ? 0.35 : (rnd() - 0.5) * 0.22);
      const RM = (rIn + rOut) / 2, hr = (rOut - rIn) / 2;
      const hx = RM * (da / 2) - 0.0015 + (scivolato ? 0.05 : 0);
      const hz = chiave ? 0.92 : 0.74 + (rnd() - 0.5) * 0.08;
      const cala = scivolato ? 0.2 : 0, avanti = (chiave ? 0.12 : 0) + (scivolato ? 0.14 : 0), gira = scivolato ? 4 * GR : 0;
      const cg = Math.cos(gira), sg = Math.sin(gira);
      const mappa = (p) => {
        const px = p[0] * cg - p[1] * sg, py = p[0] * sg + p[1] * cg;
        const a = phi - px / RM, rho = RM + py - cala;
        return [Math.cos(a) * rho, Y_IMP + Math.sin(a) * rho, AZ + avanti + p[2]];
      };
      const h = [hx, hr, hz];
      blocco(h, 0.09, mappa, 40 + k, chiave ? 2 : 3, {
        bozza: 0.04, passo: [0.32, 1.2, 1.2], fine: chiave, base: chiave ? CHIAVE : PIETRA,
        tagli: chiave ? [] : schegge(h, 1 + Math.floor(rnd() * 2), rnd), spostaL: chiave ? [0, 0, 0] : [0, hr, 0],
      });
      conci.push([phi, rIn - cala, rOut - cala, da]);
    });
  }
  // la ghiera: diciassette conci sottili un poco arretrati; il quinto manca
  {
    const N = 17, R0 = 7.32;
    for (let k = 0; k < N; k++) {
      if (k === 4) continue;
      const da = PI / N, phi = PI - (k + 0.5) * da;
      const r0 = R0 + (rnd() - 0.5) * 0.04, r1 = R_EST + (rnd() - 0.5) * 0.1;
      const RM = (r0 + r1) / 2, hr = (r1 - r0) / 2;
      const mappa = (p) => { const a = phi - p[0] / RM, rho = RM + p[1]; return [Math.cos(a) * rho, Y_IMP + Math.sin(a) * rho, AZ - 0.12 + p[2]]; };
      const h = [RM * (da / 2) - 0.0015, hr, 0.55];
      blocco(h, 0.06, mappa, 70 + k, 0, { bozza: 0.03, passo: [0.35, 1, 1.2], tagli: schegge(h, rnd() < 0.5 ? 1 : 0, rnd) });
    }
    // il concio caduto: per terra davanti al pilastro sinistro, un poco interrato e storto
    const h = [0.7, 0.26, 0.55];
    blocco(h, 0.06, mappaRuota(-5.3, 0.22, -18.9, 0.08, 0.6, -0.12), 77, 0, { tagli: schegge(h, 2, rnd) });
    ombre.push([-5.3, -18.9, 0.9, 0.5]);
    ingombri.push([-5.3, -18.9, 0.9]);
  }
  // il gradino davanti all'arco: due file di lastre consumate e un poco storte (in quella alta ne manca una)
  for (const [z0, x0, x1, hy, hz, yc, manca] of [[-19.05, -6.3, 6.3, 0.15, 0.6, 0.11, -1], [-20.45, -5.7, 5.7, 0.14, 0.55, 0.38, 2]]) {
    let x = x0, k = 0;
    while (x < x1 - 0.3) {
      const w = Math.min(x1 - x, 1.25 + rnd() * 0.75);
      if (k !== manca) {
        const h = [w / 2 - 0.015, hy, hz - rnd() * 0.06];
        blocco(h, 0.07, mappaRuota(x + w / 2, yc, z0 + (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.03),
          90 + k * 3 + z0, 0, { tagli: schegge(h, Math.floor(rnd() * 3), rnd), passo: 1.2 });
      }
      x += w; k++;
    }
  }
  ombre.push([0, -19.6, 3.2, 0.25]);
  ingombri.push([-3, -19.6, 1.5], [0, -19.6, 1.5], [3, -19.6, 1.5]);
  // i basamenti: a sinistra col moncone della sua colonna, a destra vuoto (la colonna è caduta in avanti)
  for (const [bx, bz, ry, moncone] of [[-10.6, -20.6, 0.25, true], [10.9, -22.4, -0.3, false]]) {
    const y0 = quotaFondo(bx, bz), b1 = [1.05, 0.22, 1.05], b2 = [0.86, 0.16, 0.86];
    blocco(b1, 0.09, mappaRuota(bx, y0 + 0.14, bz, 0, ry, 0), bx * 3.7, 0, { tagli: schegge(b1, 2, rnd) });
    blocco(b2, 0.07, mappaRuota(bx, y0 + 0.5, bz, 0, ry + 0.05, 0), bx * 4.1, 0, { tagli: schegge(b2, 2, rnd) });
    if (moncone) {
      const g = rocchio(bx * 10, 0.6, 1.5, 0.45);
      g.rotateY(ry); g.translate(bx, y0 + 0.66 + 0.75, bz);
      pietraTonda(g, bx, y0 + 1.41, bz);
    }
    ombre.push([bx, bz, 1.6, 0.55]);
    ingombri.push([bx, bz, 1.5]);
  }
  // la colonna caduta (dal basamento destro, in avanti e verso il centro): tre rocchi in fila, un poco scomposti, e il
  // capitello rotolato in fondo
  {
    const da = [10.0, -20.6], a = [7.0, -17.4];
    const dir = vNorm([a[0] - da[0], 0, a[1] - da[1]]), ry = Math.atan2(-dir[2], dir[0]);
    let t = 0.1;
    for (const [lung, seme] of [[1.15, 81], [0.95, 82], [1.25, 83]]) {
      const c = [da[0] + dir[0] * (t + lung / 2) + (rnd() - 0.5) * 0.12, da[1] + dir[2] * (t + lung / 2) + (rnd() - 0.5) * 0.12];
      const g = rocchio(seme, 0.56, lung, 0.25);
      g.rotateZ(PI / 2); g.rotateY(ry + (rnd() - 0.5) * 0.25);
      const y = quotaFondo(c[0], c[1]) + 0.45;
      g.translate(c[0], y, c[1]);
      pietraTonda(g, c[0], y, c[1]);
      ombre.push([c[0], c[1], 1.0, 0.5]);
      ingombri.push([c[0], c[1], 0.9]);
      t += lung + 0.08 + rnd() * 0.22;
    }
    const c = [da[0] + dir[0] * (t + 0.6), da[1] + dir[2] * (t + 0.6)];
    blocco([0.95, 0.22, 0.9], 0.1, mappaRuota(c[0], quotaFondo(c[0], c[1]) + 0.3, c[1], 0.22, 0.8, 0.12), 85, 1, { fine: true, passo: 0.6 });
    ombre.push([c[0], c[1], 1.1, 0.5]);
    ingombri.push([c[0], c[1], 1.0]);
    cervello(da[0] + dir[0] * 1.6, quotaFondo(da[0], da[1]) + 0.95, da[1] + dir[2] * 1.6 + 0.1, 0.3);
    anem(da[0] + dir[0] * 3.1, quotaFondo(da[0], da[1]) + 0.95, da[1] + dir[2] * 3.1, 0.55, 2);
    alghe(da[0] - 0.3, da[1] + 0.9, 0.7);
  }
  // blocchi sparsi attorno all'arco
  for (const [cx, cz, h, ry, rx] of [[-3.9, -23.5, [0.42, 0.28, 0.34], 0.5, 0.15], [4.4, -23.1, [0.5, 0.25, 0.4], 1.1, -0.1], [8.2, -23.8, [0.55, 0.3, 0.45], 0.3, 0.2],
    [-8.2, -23.2, [0.4, 0.3, 0.36], 0.9, -0.2], [-2.6, -17.6, [0.3, 0.18, 0.26], 0.4, 0.1], [3.9, -16.4, [0.36, 0.2, 0.3], 1.9, -0.12]]) {
    blocco(h, 0.08, mappaRuota(cx, quotaFondo(cx, cz) + h[1] * 0.45, cz, rx, ry, rx * 0.6), cx * 3.1, 0, { tagli: schegge(h, 2, rnd) });
    ombre.push([cx, cz, Math.max(h[0], h[2]) * 1.6, 0.45]);
    ingombri.push([cx, cz, Math.max(h[0], h[2]) + 0.3]);
  }
  // i coralli cresciuti sull'arco, le alghe che pendono dal sotto, le mensole sui pilastri
  const sullArco = (gradi, sopra = 0, dz = 0) => { const a = gradi * GR; return [Math.cos(a) * (R_EST + sopra), Y_IMP + Math.sin(a) * (R_EST + sopra), AZ - 0.12 + dz]; };
  { const p = sullArco(90, -0.12, 0.62); cervello(p[0], p[1] - 0.06, p[2], 0.46); }
  { const p = sullArco(122, -0.06); ventaglio(p[0], p[1], p[2], 2.2, VENTAGLI[0], 0.2); }
  { const p = sullArco(104, -0.05, -0.2); ventaglio(p[0], p[1], p[2], 1.5, VENTAGLI[3], -0.15); }
  { const p = sullArco(52, -0.08); ramificato(p[0], p[1], p[2], 0.95); }
  { const p = sullArco(70, -0.06, 0.15); vasi(p[0], p[1], p[2], 0.72, 3); }
  { const p = sullArco(30, -0.1); tavola(p[0], p[1], p[2], 0.85, 2); }
  { const p = sullArco(142, -0.1, 0.2); cervello(p[0], p[1] - 0.05, p[2], 0.34); }
  { const p = sullArco(158, -0.15, 0.15); anem(p[0], p[1], p[2], 0.75, 3); }
  { const p = sullArco(15, -0.2, 0.3); colonne(p[0], p[1], p[2], 0.8); }
  { const p = sullArco(80, -0.08, -0.35); fruste(p[0], p[1], p[2], 1.0); }
  for (const g of [63, 76, 97, 113, 131]) {
    const k = conci.findIndex(([phi, , , da]) => Math.abs(phi - g * GR) <= da / 2 + 1e-6);
    const rIn = k >= 0 ? conci[k][1] : R_IN;
    const a = g * GR;
    pendono(Math.cos(a) * (rIn - 0.03), Y_IMP + Math.sin(a) * (rIn - 0.03), AZ + (rnd() - 0.5) * 1.0, 0.9 + rnd() * 0.5);
  }
  for (const s of [-1, 1]) {
    mensola(s * PX - s * 0.25, 2.3 + rnd() * 0.5, AZ + 0.78, [0.15 * -s, 0, 1], 0.42);
    cervello(s * PX + s * 0.55, Y_IMP - 0.02, AZ + 0.4, 0.38);
    anem(s * PX - s * 1.0, 0.62, AZ + 0.75, 0.6, s < 0 ? 1 : 0);
    alghe(s * PX + s * 1.6, AZ + 1.4, 0.9);
    alghe(s * PX - s * 1.3, AZ - 1.3, 0.8);
    fessure.push([s * PX + s * 0.9, 0.4, AZ + 0.9, 1]);
  }
  fessure.push([0.4, Y_IMP + R_IN + 1.3, AZ + 0.2, 0.6]);

  // =============================================================================================
  // La barriera ai lati del ripiano. Ogni gruppo ha un cuore di roccia, ma la parete la fanno le colonie: le teste
  // grandi (cervelli, colonie a lobi, cuscini) ai piedi verso la camera e in cima alla roccia; sopra di loro e sulla
  // roccia le tavole a piani, i ventagli, i ramificati, i vasi; sui fianchi le mensole a gradini, cuscini, anemoni.
  // 'c' = cornice (davanti, scura e satura: entra dal bordo dell'inquadratura), 'p' = le pareti del piano medio
  // (coralli caldi), 't' = passaggio basso verso la sabbia. Qui il lato destro; il sinistro è lo specchio, un poco
  // spostato in fuori e indietro, con altre misure e altri coralli.
  // Lungo il volo del K.O. (z tra -7,3 e -1) solo cose alte oltre |x| 13,8 o basse oltre |x| 12,5; le fronti delle
  // pareti stanno dietro z = -7,6.
  // [x, z, tipo, pezzi di roccia: [sx, sy, sz, dx, dz, schiaccia, inclinazione]]: nelle pareti e nella cornice la roccia
  // è solo il primo pezzo, più basso; al posto del secondo c'è una testa di corallo grande posata sulla roccia.
  // =============================================================================================
  const BARRIERA = [
    [13.0, -9.3, 'c', [[2.5, 3.8, 2.0], [1.7, 2.8, 1.4, 0.45, -0.25, 1, -0.12]]],
    [15.6, -8.0, 'c', [[1.7, 4.8, 1.6, 0, 0, 1.12]]],
    [19.4, -7.6, 'c', [[3.2, 3.6, 2.6], [2.2, 2.8, 1.8, 0.5, -0.4]]],
    [14.3, -3.0, 'c', [[1.9, 2.4, 1.6, 0, 0, 0.95]]],
    [22.6, -3.4, 'c', [[3.0, 3.4, 2.6]]],
    [11.2, -12.2, 'p', [[2.2, 3.0, 1.8], [1.5, 2.4, 1.3, 0.3, -0.2]]],
    [11.8, -15.3, 'p', [[2.4, 3.6, 1.9], [1.7, 2.8, 1.4, 0.2, 0.1, 1, 0.1]]],
    [13.6, -17.9, 'p', [[2.1, 2.7, 1.7], [1.4, 2.1, 1.2, -0.2, 0]]],
    [15.8, -13.4, 'p', [[2.8, 4.0, 2.3], [2.0, 3.2, 1.7, 0.3, -0.2]]],
    [17.0, -10.4, 'p', [[2.9, 4.2, 2.3], [2.0, 3.0, 1.6, 0.4, 0.1]]],
    [20.8, -12.8, 'p', [[3.2, 4.4, 2.5], [2.2, 3.2, 1.8]]],
    [23.0, -8.8, 'p', [[3.0, 3.8, 2.4], [1.8, 2.4, 1.5, -0.3, 0.2]]],
    [17.9, -17.6, 'p', [[2.6, 3.0, 2.2], [1.6, 2.2, 1.4, 0.2, 0.2]]],
    [24.6, -16.4, 'p', [[3.2, 4.0, 2.6]]],
    [9.6, -9.7, 't', [[1.4, 1.6, 1.1, 0, 0, 0.95]]],
    [13.4, -0.9, 't', [[1.1, 1.3, 0.9, 0, 0, 0.9]]],
  ];
  // quanto un punto d'appoggio guarda verso la camera di base (1 = dritto verso di lei, in orizzontale)
  const verso = (a) => {
    const hl = Math.hypot(a.n[0], a.n[2]) || 1, cx = -a.p[0], cz = 14 - a.p[2], cl = Math.hypot(cx, cz);
    return (a.n[0] * cx + a.n[2] * cz) / (hl * cl);
  };
  const lontanoDa = (p, usati, d) => usati.every(([q, r]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= Math.max(d, r));
  const pesca = (lista) => { for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; } return lista; };
  // un ventaglio che esce da un fianco: il piede appena fuori dalla roccia, girato verso la camera
  const ventaglioFianco = (p, n, h, tav) => ventaglio(p[0] + n[0] * 0.12, p[1] - 0.1, p[2] + n[2] * 0.12, h, scegli(tav), versoCamera(p[0], p[2]));
  // una colonia posata su (p) regge la sua grandezza solo se il bordo poggia (sulla roccia o sulla sabbia): sennò si
  // rimpicciolisce (mai cappelli che sporgono nel vuoto)
  const reggeSu = (geos, p, s) => {
    for (let k = 0; k < 5; k++, s *= 0.85) {
      let ok = true;
      for (let i = 0; i < 8 && ok; i++) {
        const a = (i / 8) * PI * 2, qx = p[0] + Math.cos(a) * s * 0.8, qz = p[2] + Math.sin(a) * s * 0.8;
        let y = quotaFondo(qx, qz);
        for (const g of geos) y = Math.max(y, cimaDi(g, qx, qz, 0.3));
        if (y < p[1] - 0.36 * s) ok = false;
      }
      if (ok) return s;
    }
    return 0;
  };
  // punti sparsi a caso sulle facce di una roccia (in proporzione all'area), con la normale interpolata
  const puntiFacce = (g, quanti) => {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, nT = I ? I.count / 3 : P.count / 3, aree = [];
    const v = (t, j) => (I ? I.getX(t * 3 + j) : t * 3 + j), C3 = (A, i) => [A.getX(i), A.getY(i), A.getZ(i)];
    let somma = 0;
    for (let t = 0; t < nT; t++) {
      const a = C3(P, v(t, 0)), b = C3(P, v(t, 1)), c = C3(P, v(t, 2));
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      somma += 0.5 * Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
      aree.push(somma);
    }
    const punti = [];
    for (let k = 0; k < quanti; k++) {
      const r = rnd() * somma;
      let lo = 0, hi = nT - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (aree[m] < r) lo = m + 1; else hi = m; }
      let u = rnd(), w = rnd();
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const i0 = v(lo, 0), i1 = v(lo, 1), i2 = v(lo, 2), u0 = 1 - u - w;
      const mix3 = (A) => { const a = C3(A, i0), b = C3(A, i1), c = C3(A, i2); return [0, 1, 2].map((j) => u0 * a[j] + u * b[j] + w * c[j]); };
      punti.push({ p: mix3(P), n: vNorm(mix3(N)), k: 0 });
    }
    return punti;
  };
  // una colonia in cima a una roccia: grande quanto la roccia la regge (sennò al suo posto un anemone)
  let rocceQui = [];
  const coloniaSopra = (p, n, s, tipo, tav) => {
    const s2 = reggeSu(rocceQui, p, s);
    if (s2 >= 0.2) colonia(p, n, s2, tipo, tav);
    else anem(p[0], p[1] - 0.02, p[2], 0.5, Math.floor(rnd() * 3), tav === CUP_SCURE ? ANEM_SCURI : ANEMONI);
  };
  // le colonie: in cima (una grande e le medie) e sui fianchi, per ogni tipo di gruppo; ognuna dice quanto spazio prende
  const COLONIE = {
    p: {
      grande: ({ p: [x, y, z] }) => {
        const r = rnd();
        if (r < 0.3) { tavola(x, y - 0.05, z, 1.0 + rnd() * 0.4, 2 + (rnd() < 0.5 ? 1 : 0)); return 1.6; }
        if (r < 0.62) { ventaglio(x, y - 0.05, z, 2.3 + rnd() * 0.9, scegli(VENTAGLI), versoCamera(x, z)); return 1.2; }
        if (r < 0.82) { ramificato(x, y, z, 1.2 + rnd() * 0.4, true); return 1.3; }
        vasi(x, y - 0.05, z, 1.0 + rnd() * 0.35, 3 + (rnd() < 0.5 ? 1 : 0)); return 1.1;
      },
      medio: ({ p: [x, y, z], n }) => {
        const r = rnd();
        if (r < 0.22) tavola(x, y - 0.04, z, 0.6 + rnd() * 0.3, rnd() < 0.5 ? 2 : 1);
        else if (r < 0.44) ventaglio(x, y - 0.04, z, 1.3 + rnd() * 0.7, scegli(VENTAGLI), versoCamera(x, z));
        else if (r < 0.6) ramificato(x, y, z, 0.7 + rnd() * 0.3);
        else if (r < 0.76) { const tp = rnd() < 0.5 ? 'lobi' : 'cervello'; coloniaSopra([x, y, z], n, 0.5 + rnd() * 0.3, tp, CUPOLE[tp]); }
        else if (r < 0.9) vasi(x, y - 0.04, z, 0.6 + rnd() * 0.3, 2 + (rnd() < 0.4 ? 1 : 0));
        else if (r < 0.96) colonne(x, y, z, 0.6 + rnd() * 0.3);
        else anem(x, y, z, 0.65 + rnd() * 0.2);
        return 1.25;
      },
      // sui fianchi (le mensole poche: dalla camera di base si vedono di taglio, come righe)
      lato: ({ p, n }) => {
        const r = rnd(), [x, y, z] = p;
        if (n[1] < 0.2) {
          if (r < 0.55) { colonia(p, n, 0.36 + rnd() * 0.24, r < 0.3 ? 'cuscino' : 'lobi', undefined, 1.5, 0.3); return 0.85; }
          if (r < 0.85) { ventaglioFianco(p, n, 1.0 + rnd() * 0.5, VENTAGLI); return 0.9; }
          anem(x + n[0] * 0.06, y, z + n[2] * 0.06, 0.55 + rnd() * 0.2); return 0.8;
        }
        if (r < 0.45) { colonia(p, n, 0.4 + rnd() * 0.3, r < 0.15 ? 'cervello' : r < 0.3 ? 'lobi' : 'cuscino', undefined, 1.4); return 0.95; }
        if (r < 0.65) { vasi(x + n[0] * 0.05, y - 0.05, z + n[2] * 0.05, 0.42 + rnd() * 0.2, 1 + Math.floor(rnd() * 2)); return 0.8; }
        if (r < 0.8) { ventaglioFianco(p, n, 1.0 + rnd() * 0.4, VENTAGLI); return 0.85; }
        if (r < 0.9) { mensole(x - n[0] * 0.05, y, z - n[2] * 0.05, [n[0], 0, n[2]], 0.38 + rnd() * 0.22, 2); return 0.9; }
        anem(x + n[0] * 0.06, y, z + n[2] * 0.06, 0.55 + rnd() * 0.2); return 0.8;
      },
      medi: 3, lati: 8, piedi: true,
    },
    c: {
      grande: ({ p: [x, y, z] }) => {
        const r = rnd();
        if (r < 0.5) ventaglio(x, y - 0.05, z, 2.6 + rnd() * 0.9, scegli(VENT_SCURI), versoCamera(x, z));
        else if (r < 0.78) ramificato(x, y, z, 1.3 + rnd() * 0.4, true, RAMI_SCURI);
        else tavola(x, y - 0.05, z, 1.1 + rnd() * 0.3, 2, TAV_SCURE);
        return 0;
      },
      medio: ({ p: [x, y, z], n }) => {
        const r = rnd();
        if (r < 0.45) ventaglio(x, y - 0.04, z, 1.5 + rnd() * 0.7, scegli(VENT_SCURI), versoCamera(x, z));
        else if (r < 0.7) anem(x, y, z, 0.7 + rnd() * 0.25, Math.floor(rnd() * 3), ANEM_SCURI);
        else coloniaSopra([x, y, z], n, 0.5 + rnd() * 0.25, 'lobi', CUP_SCURE);
        return 1.25;
      },
      lato: ({ p, n }) => {
        const r = rnd(), [x, y, z] = p;
        if (r < 0.5) { colonia(p, n, 0.36 + rnd() * 0.28, rnd() < 0.5 ? 'lobi' : 'cuscino', CUP_SCURE, n[1] < 0.2 ? 1.5 : 1.3, 0.3); return 0.75; }
        if (r < 0.8) { ventaglioFianco(p, n, 1.0 + rnd() * 0.5, VENT_SCURI); return 0.8; }
        anem(x + n[0] * 0.06, y, z + n[2] * 0.06, 0.6 + rnd() * 0.25, Math.floor(rnd() * 3), ANEM_SCURI); return 0.75;
      },
      medi: 2, lati: 11, piedi: true,
    },
    // il sasso di passaggio è piccolo: le cose stanno più strette (passo e ingombro della cima più corti)
    t: {
      grande: ({ p, n }) => { const tp = rnd() < 0.5 ? 'lobi' : 'cervello'; coloniaSopra(p, n, 0.42 + rnd() * 0.1, tp, CUPOLE[tp]); return 0; },
      medio: ({ p: [x, y, z] }) => { anem(x, y - 0.02, z, 0.5 + rnd() * 0.15); return 0.5; },
      lato: ({ p, n }) => {
        const r = rnd();
        if (r < 0.62) colonia(p, n, 0.22 + rnd() * 0.1, r < 0.3 ? 'cuscino' : 'lobi', undefined, 1.5, 0.3);
        else anem(p[0] + n[0] * 0.06, p[1], p[2] + n[2] * 0.06, 0.42 + rnd() * 0.15);
        return 0.5;
      },
      medi: 1, lati: 4, piedi: false, passo: 0.6, cima: 0.6, fianco: 0.45,
    },
  };
  {
    const gruppi = [];
    let nPezzi = 0;
    for (const [x, z, tipo, pezzi] of BARRIERA) {
      gruppi.push([x, z, tipo, pezzi, 1]);
      gruppi.push([-(x + rnd() * 0.6), z - rnd() * 0.5, tipo, pezzi, 0.9 + rnd() * 0.14]);
    }
    for (const [x, z, tipo, pezzi, scala] of gruppi) {
      const lato = Math.sign(x), geos = [], C = COLONIE[tipo], usati = [], cupole = [], cime = [];
      const fR = tipo === 'p' ? [0.92, 0.98, 0.92] : tipo === 'c' ? [0.95, 0.9, 0.95] : [1, 1, 1];
      let testa = null;
      pezzi.forEach(([sx, sy, sz, dx = 0, dz = 0, sch = 1, incl = 0], k) => {
        const px = x + dx * lato, pz = z + dz;
        if (k > 0 && tipo !== 't') { testa = [px, pz, 0.31 * (sx + sz) * scala]; return; }
        const S = [sx * scala * fR[0], sy * scala * fR[1], sz * scala * fR[2]];
        let py;
        if (k === 0) py = quotaFondo(px, pz) - 0.1 * S[1];
        else {
          py = -Infinity;
          for (const g of geos) py = Math.max(py, cimaDi(g, px, pz, 0.35 * Math.min(S[0], S[2])));
          if (!Number.isFinite(py)) py = quotaFondo(px, pz);
          py -= 0.06 * S[1];
        }
        const dett = Math.max(S[0], S[1]) > 3.6 ? 3 : 2;
        geos.push(massoBarriera(1000 + nPezzi++ * 37, dett, S, [px, py, pz], rnd() * PI * 2, sch, incl * lato, Math.min(0.16, 0.035 * Math.max(S[0], S[1]))));
      });
      // dove i coralli si possono posare: sulla roccia vera, non dentro un altro masso né sotto, né dentro una testa
      const centri = geos.map((g) => { g.computeBoundingBox(); return g.boundingBox.getCenter(new THREE.Vector3()); });
      const dentroAltro = (p, k) => geos.some((g, j) => {
        if (j === k) return false;
        const c = centri[j], d = [p[0] - c.x, p[1] - c.y, p[2] - c.z], Ld = Math.hypot(d[0], d[1], d[2]);
        if (Ld < 1e-3) return true;
        const P = g.attributes.position;
        let meglio = -2, rr = 0;
        for (let i = 0; i < P.count; i++) {
          const vx = P.getX(i) - c.x, vy = P.getY(i) - c.y, vz = P.getZ(i) - c.z, vl = Math.hypot(vx, vy, vz);
          const cs = (vx * d[0] + vy * d[1] + vz * d[2]) / (vl * Ld);
          if (cs > meglio) { meglio = cs; rr = vl; }
        }
        return Ld < rr + 0.15;
      });
      const coperto = (p, k) => geos.some((g, j) => {
        if (j === k) return false;
        const P = g.attributes.position;
        for (let i = 0; i < P.count; i++) if (P.getY(i) > p[1] + 0.05 && Math.hypot(P.getX(i) - p[0], P.getZ(i) - p[2]) < 0.5) return true;
        return false;
      });
      const dentroCupola = (p, salta = null) => cupole.some((c) => c !== salta && Math.hypot(p[0] - c.c[0], p[1] - c.c[1], p[2] - c.c[2]) < c.s * 0.95);
      const nuovaCupola = (cima, s, tp, regge) => {
        const c = { c: [cima[0], cima[1] - 0.5 * s, cima[2]], s };
        cupole.push(c);
        if (regge && tp !== 'cuscino') cime.push({ p: cima, n: [0, 1, 0], k: -1, cupola: c });
        return c;
      };
      // la roccia in pianta: centro, raggio medio e la direzione della camera di base
      const bb = geos[0].boundingBox, rr = 0.25 * (bb.max.x - bb.min.x + bb.max.z - bb.min.z);
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, aCam = Math.atan2(-cx, 14 - cz);
      // la testa grande in cima alla roccia (nelle pareti, al posto del secondo masso)
      if (testa) {
        const [px, pz, s0] = testa;
        let py = -Infinity;
        for (const r of [0.35 * s0, 0.7 * s0]) if (!Number.isFinite(py)) for (const g of geos) py = Math.max(py, cimaDi(g, px, pz, r));
        const p = [px, py, pz], s = Number.isFinite(py) ? reggeSu(geos, p, s0) : 0;
        if (s > 0.42) {
          const tp = tipo === 'c' ? 'lobi' : rnd() < 0.55 ? 'cervello' : 'lobi';
          nuovaCupola(colonia(p, [0, 1, 0], s, tp, tipo === 'c' ? CUP_SCURE : CUPOLE[tp], 1.2, 0.3), s, tp, true);
        }
      }
      // ai piedi, verso la camera (sulla sabbia, addosso alla roccia): soprattutto teste di corallo di misure diverse,
      // ogni tanto un ciuffo di vasi, un ramificato o una tavola bassa
      if (C.piedi) {
        const nPiedi = rr > 1.05 ? 3 : 2;
        for (let i = 0; i < nPiedi; i++) {
          const a = aCam + (nPiedi === 3 ? (i - 1) * 0.95 : (i - 0.5) * 1.15) + (rnd() - 0.5) * 0.35;
          const s = rr * (0.42 + rnd() * 0.4) * (tipo === 'c' ? 0.9 : 1), d = rr * (0.8 + rnd() * 0.18);
          const px = cx + Math.sin(a) * d, pz = cz + Math.cos(a) * d, py = quotaFondo(px, pz);
          if (Math.abs(px) - s < 13.8 && pz + s > -7.6) continue;   // il volo del K.O.
          const r = tipo === 'c' ? 0 : rnd();
          if (r < 0.62) {
            const tp = tipo === 'c' ? (rnd() < 0.5 ? 'lobi' : 'cuscino') : scegli(['cervello', 'lobi', 'lobi', 'cuscino', 'cervello']);
            nuovaCupola(colonia([px, py, pz], [Math.sin(a), 0, Math.cos(a)], s, tp, tipo === 'c' ? CUP_SCURE : CUPOLE[tp], 2.2, 0.22), s, tp, false);
          } else {
            if (r < 0.76) vasi(px, py, pz, 0.75 + rnd() * 0.3, 3);
            else if (r < 0.88) ramificato(px, py, pz, 0.8 + rnd() * 0.3);
            else tavola(px, py, pz, 0.55 + rnd() * 0.25, 2);
            cupole.push({ c: [px, py + 0.4, pz], s: 0.7 });
          }
          ingombri.push([px, pz, s]);
          ombre.push([px, pz, s * 1.05, 0.45]);
        }
      }
      const sopra = [...cime], fianchi = [];
      rocceQui = geos;
      geos.forEach((g, k) => {
        const a = appoggi(g);
        for (const s of a.sopra) sopra.push({ ...s, k });
        for (const s of a.lati) fianchi.push({ ...s, k });
      });
      sopra.sort((a, b) => b.p[1] - a.p[1]);
      // la cosa grande sulla cima più alta, poi le medie
      for (const a of sopra) {
        if (usati.length >= 1 + C.medi) break;
        if (!lontanoDa(a.p, usati, usati.length ? C.passo ?? 1.3 : 0) || coperto(a.p, a.k) || dentroCupola(a.p, a.cupola)) continue;
        if (!a.cupola && dentroAltro(a.p, a.k)) continue;
        if (!usati.length) {
          const r = C.grande(a);
          if (r > 0) teste.push([a.p[0], a.p[1] + r * 0.5, a.p[2], r + 0.6]);
          usati.push([a.p, C.cima ?? 1.6]);
        } else usati.push([a.p, C.medio(a)]);
      }
      // i fianchi verso la camera (sulle rocce più alte più colonie)
      const nLati = C.lati + Math.round(Math.max(0, bb.max.y - quotaFondo(cx, cz) - 2.6) * 2);
      let messi = 0, bolla = tipo !== 'p';
      for (const a of pesca(fianchi)) {
        if (messi >= nLati) break;
        const suolo = quotaFondo(a.p[0], a.p[2]);
        if (a.p[1] < suolo + 0.45 || verso(a) < 0.25 || !lontanoDa(a.p, usati, C.fianco ?? (tipo === 'c' ? 0.7 : 0.8)) || dentroCupola(a.p) || dentroAltro(a.p, a.k)) continue;
        usati.push([a.p, C.lato(a)]);
        messi++;
        if (!bolla && a.p[1] < suolo + 1.6) { fessure.push([a.p[0] + a.n[0] * 0.2, a.p[1], a.p[2] + a.n[2] * 0.2, 1]); bolla = true; }
      }
      // la cornice si vede da vicino dalle camere ai lati: nei buchi che restano, ventagli scuri, cuscini e anemoni
      if (tipo === 'c') {
        let altri = 0;
        for (const a of fianchi) {
          if (altri >= 4) break;
          const suolo = quotaFondo(a.p[0], a.p[2]);
          if (a.p[1] < suolo + 0.4 || verso(a) < 0.2 || dentroCupola(a.p) || dentroAltro(a.p, a.k)) continue;
          if (!usati.every(([q, r]) => Math.hypot(a.p[0] - q[0], a.p[1] - q[1], a.p[2] - q[2]) >= Math.max(0.55, r * 0.62))) continue;
          const r = rnd(), [px, py, pz] = a.p;
          if (r < 0.55) ventaglioFianco(a.p, a.n, 0.7 + rnd() * 0.4, VENT_SCURI);
          else if (r < 0.85) colonia(a.p, a.n, 0.26 + rnd() * 0.08, 'cuscino', CUP_SCURE, 1.5, 0.3);
          else anem(px + a.n[0] * 0.06, py, pz + a.n[2] * 0.06, 0.5, Math.floor(rnd() * 3), ANEM_SCURI);
          usati.push([a.p, 0.55]);
          altri++;
        }
        // e sulle facce larghe che restano nude (i fianchi e le facce in pendenza, che dall'alto si vedono di più; sono
        // fatte di pochi vertici, quindi qui i punti si prendono sparsi sulle facce) ancora ventagli scuri e cuscini, con un
        // generatore suo (così il resto della barriera resta com'è)
        const salva = rnd;
        rnd = casuale(9100 + Math.round(x * 10));
        altri = 0;
        for (const a of puntiFacce(geos[0], 260)) {
          if (altri >= 9) break;
          const suolo = quotaFondo(a.p[0], a.p[2]);
          if (a.n[1] < -0.25 || a.n[1] > 0.92 || a.p[1] < suolo + 0.5 || verso(a) < 0.3 || dentroCupola(a.p)) continue;
          if (Math.abs(a.p[0]) < 13.8 && a.p[2] > -7.6) continue;   // il volo del K.O.
          if (!usati.every(([q, r]) => Math.hypot(a.p[0] - q[0], a.p[1] - q[1], a.p[2] - q[2]) >= Math.max(0.6, r * 0.7))) continue;
          const pend = a.n[1] > 0.5, r = rnd();
          if (r < (pend ? 0.5 : 0.7)) ventaglioFianco(a.p, a.n, 0.8 + rnd() * 0.5, VENT_SCURI);
          else colonia(a.p, a.n, 0.24 + rnd() * 0.1, pend && r > 0.8 ? 'lobi' : 'cuscino', CUP_SCURE, pend ? 1.2 : 1.5, 0.3);
          usati.push([a.p, 0.6]);
          altri++;
        }
        rnd = salva;
      }
      const base = tipo === 'c' ? SCURA : tipo === 't' ? GRIGIA : ROCCIA;
      let r0 = 0;
      for (const g of geos) {
        g.computeBoundingSphere();
        r0 = Math.max(r0, Math.hypot(g.boundingSphere.center.x - x, g.boundingSphere.center.z - z) + g.boundingSphere.radius * 0.7);
        roccia(g, base, tipo === 'c' ? 0.7 : 0);
      }
      ombre.push([x, z, r0 * 0.85, 0.5]);
      ingombri.push([x, z, r0]);
      // le alghe ai piedi (del sasso di passaggio, dalla parte della camera: un ciuffo basso e un cuscinetto)
      if (tipo !== 't') for (let k = 0; k < 2; k++) {
        const a = rnd() * PI * 2, d = r0 * (1.0 + rnd() * 0.25), ax = x + Math.cos(a) * d, az = z + Math.sin(a) * d;
        if (az > -7.4 && Math.abs(ax) < 12.5) continue;
        alghe(ax, az, 0.7 + rnd() * 0.5);
      }
      else for (let k = 0; k < 2; k++) {
        const a = aCam + (k - 0.5) * 1.3 + (rnd() - 0.5) * 0.4, d = r0 * (0.9 + rnd() * 0.15);
        const ax = cx + Math.sin(a) * d, az = cz + Math.cos(a) * d;
        if (az > -7.4 && Math.abs(ax) < 12.5) continue;
        if (k === 0) alghe(ax, az, 0.4 + rnd() * 0.15);
        else colonia([ax, quotaFondo(ax, az), az], [Math.sin(a), 0, Math.cos(a)], 0.2 + rnd() * 0.06, 'cuscino', CUSCINI, 2.2, 0.22);
        ingombri.push([ax, az, 0.3]);
      }
    }
  }

  // =============================================================================================
  // Il ciglio frastagliato: massi e sassi lungo il bordo, coi coralli in cima; proprio sul bordo le tavole che sporgono
  // sul blu e le gorgonie in controluce. Al centro (sotto l'arco si vedono le rovine dipinte) tutto più basso e rado.
  // =============================================================================================
  {
    let x = -34, k = 0;
    while (x < 34) {
      const ax = Math.abs(x);
      if (ax > 1.0) {
        const s = 0.5 + rnd() * (0.4 + 1.5 * ss(4, 15, ax));
        const z = zBordo(x) + 0.5 + rnd() * 0.9, y0 = quotaFondo(x, z);
        const g = massoBarriera(3000 + k * 7, s > 0.85 ? 2 : 1, [s, s * (0.5 + rnd() * 0.35), s * (0.75 + rnd() * 0.3)], [x, y0 - 0.12 * s, z], rnd() * PI * 2, 1, (rnd() - 0.5) * 0.3, 0.035 * s);
        const cima = piuAlto(g);
        roccia(g, GRIGIA, 0.25);
        ombre.push([x, z, s * 0.9, 0.4]);
        ingombri.push([x, z, s * 0.9]);
        const r = rnd(), piccolo = ax < 6 ? 0.55 : 1;
        if (r < 0.26) tavola(cima[0], cima[1] - 0.05, cima[2], (0.45 + s * 0.35) * piccolo, rnd() < 0.3 ? 2 : 1);
        else if (r < 0.52) ventaglio(cima[0], cima[1] - 0.05, cima[2], (0.9 + s * 0.7) * piccolo, scegli(VENTAGLI), versoCamera(cima[0], cima[2]));
        else if (r < 0.66) ramificato(cima[0], cima[1], cima[2], (0.5 + s * 0.3) * piccolo);
        else if (r < 0.86) { const tp = rnd() < 0.5 ? 'cervello' : 'lobi'; rocceQui = [g]; coloniaSopra(cima, [0, 1, 0], (0.26 + s * 0.18) * piccolo, tp, CUPOLE[tp]); }
        k++;
      }
      x += 1.9 + rnd() * 1.8;
    }
    for (const x of [-21.5, -16.8, -12.6, -8.9, -5.3, -2.4, 1.1, 3.9, 7.2, 10.6, 14.4, 18.8, 23.2]) {
      const z = zBordo(x) + 0.12, y = quotaFondo(x, z + 0.3), ax = Math.abs(x), r = rnd();
      if (ax < 6) { if (r < 0.5) tavola(x, y, z, 0.45 + rnd() * 0.15); else cervello(x, y - 0.04, z + 0.2, 0.22); }
      else if (r < 0.5) tavola(x, y, z, 0.8 + rnd() * 0.5, rnd() < 0.4 ? 2 : 1);
      else ventaglio(x, y - 0.1, z, 1.4 + rnd() * 1.0, scegli(VENTAGLI), (rnd() - 0.5) * 0.6);
    }
  }
  // oltre il ciglio, giù nel blu: pinnacoli di massi impilati che salgono dalla parete (si perdono nell'acqua scura),
  // con una gorgonia o un ramificato in cima
  for (const [x, dz, cima, s] of [[-19.5, 3.6, 1.6, 1.7], [-12.6, 3.0, 0.4, 1.3], [6.8, 4.2, 0.8, 1.4], [13.4, 3.2, 2.2, 1.8], [-27.5, 3.4, 3.2, 2.1], [28.5, 3.6, 2.6, 2.0]]) {
    const z = zBordo(x) - dz;
    let y = quotaFondo(x, z) - 0.5, g = null, k = 0;
    while (y < cima - 0.4 * s && k < 6) {
      const sk = s * (1 - k * 0.12), h = sk * (1.1 + rnd() * 0.4);
      const px = x + (rnd() - 0.5) * 0.4 * s, pz = z + (rnd() - 0.5) * 0.4 * s;
      g = massoBarriera(6000 + Math.round(x * 31) + k * 13, 1, [sk, h, sk * 0.9], [px, y + h * 0.3, pz], rnd() * PI * 2, 1, (rnd() - 0.5) * 0.25, 0.05 * sk);
      y = piuAlto(g)[1] - 0.12 * h;
      roccia(g, ROCCIA, 0.55);
      k++;
    }
    if (!g) continue;
    const p = [x, y, z];
    if (rnd() < 0.6) ventaglio(p[0], p[1] - 0.15, p[2], 1.4 + rnd() * 0.8, scegli(VENTAGLI), (rnd() - 0.5) * 0.5);
    else ramificato(p[0], p[1], p[2], 0.8 + rnd() * 0.3);
  }

  // =============================================================================================
  // Davanti, negli angoli in basso dell'inquadratura di base (z 4,4-6,6, fuori dalla zona di lotta): macchie di
  // barriera basse attorno a un sasso piatto, colonie scure e sature (lobi, cuscini, un cervello) strette l'una
  // all'altra, anemoni, un ventaglietto e alghe; niente più alto di 60 cm (non coprono i piedi dei lottatori da nessuna
  // camera di gioco).
  // =============================================================================================
  for (const [x, z, s] of [[5.4, 5.5, 1.0], [8.3, 4.6, 0.8], [-5.6, 5.4, 1.0], [-8.5, 4.8, 0.85]]) {
    const sg = Math.sign(x);
    const g = massoBarriera(4000 + Math.round(x * 10), 2, [1.0 * s, 0.32, 0.72 * s], [x + sg * 0.3 * s, quotaFondo(x, z) - 0.05, z], rnd() * PI, 0.6, 0, 0.03);
    roccia(g, ROCCIA, 0.6);
    ombre.push([x, z, 1.25 * s, 0.4]);
    ingombri.push([x, z, 1.2 * s]);
    // le macchie dentro l'inquadratura fitte (undici cose strette), quelle più in fuori più rade; a turno: lobi scuri,
    // un ramificato basso e fitto, un cervello caldo, cuscini, anemoni, le dita (colonne), un ventaglietto
    const SEQ = ['lobi', 'rami', 'cervello', 'anem', 'cuscino', 'rami', 'lobi', 'colonne', 'anem', 'cuscino', 'ventaglio'];
    const fitta = Math.abs(x) < 7, quante = fitta ? 11 : 6, passo = fitta ? 0.34 : 0.44;
    const posti = [], quota = (px, pz) => Math.max(quotaFondo(px, pz), cimaDi(g, px, pz, 0.12) - 0.02);
    for (let k = 0; k < 160 && posti.length < quante; k++) {
      const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * 1.2 * s, px = x - sg * 0.12 * s + Math.cos(a) * d, pz = z + Math.sin(a) * d * 0.72;
      if (posti.some((q) => Math.hypot(q[0] - px, q[2] - pz) < passo)) continue;
      const y = quota(px, pz), sulSasso = y > quotaFondo(px, pz) + 0.1, cosa = SEQ[posti.length], k2 = sulSasso ? 0.75 : 1;
      if (cosa === 'lobi' || cosa === 'cuscino') colonia([px, y, pz], [0, 1, 0], (0.24 + rnd() * 0.08) * k2, cosa, CUP_SCURE, 1.2, 0.3, true);
      else if (cosa === 'cervello') colonia([px, y, pz], [0, 1, 0], 0.26 * k2, 'cervello', CERVELLI, 1.2, 0.3, true);
      else if (cosa === 'rami') ramificato(px, y, pz, 0.36 * k2, false, RAMI_SCURI);
      else if (cosa === 'colonne') colonne(px, y, pz, 0.3 * k2);
      else if (cosa === 'anem') anem(px, y - 0.02, pz, 0.32 + rnd() * 0.06, Math.floor(rnd() * 3), ANEM_SCURI);
      else if (!sulSasso) ventaglio(px, y - 0.04, pz, 0.45, scegli(VENT_SCURI), versoCamera(px, pz));
      posti.push([px, y, pz]);
    }
    alghe(x + (rnd() - 0.5) * s, z + s * 0.75, 0.3);
    alghe(x - sg * s * 1.25, z + (rnd() - 0.5) * s * 0.5, 0.26);
  }

  // =============================================================================================
  // Sulla sabbia: ai lati le praterie (ciuffi bassi veri sulle chiazze d'alghe che dipinge il fondo), mucchietti di
  // sassi, conchiglie e coralli piccoli (il centro, dove si lotta, resta tranquillo); più indietro, davanti all'arco e ai
  // piedi delle pareti, sassi e coralli un poco più grandi.
  // =============================================================================================
  {
    const libero = (x, z, r) => !ingombri.some(([a, b, q]) => (x - a) ** 2 + (z - b) ** 2 < (q + r) ** 2);
    const sasso = (x, z, s) => {
      const g = massoBarriera(5000 + Math.round(x * 13 + z * 7), 1, [s, s * (0.45 + rnd() * 0.3), s * (0.7 + rnd() * 0.3)], [x, quotaFondo(x, z) - 0.08 * s, z], rnd() * PI * 2, 1, 0, 0.02);
      roccia(g, rnd() < 0.6 ? SASSO : GRIGIA, 0);
      ombre.push([x, z, s * 0.8, 0.3]);
    };
    // le chiazze d'alghe del fondo, con la stessa maschera dello shader (il rumore è la stessa texture, letta qui)
    const RT = texturaRumore().image.data;
    const rumoreT = (u, v, ch) => {
      const X = u * 128 - 0.5, Y = v * 128 - 0.5, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j;
      const at = (a, b) => RT[((b & 127) * 128 + (a & 127)) * 4 + ch] / 255;
      return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
    };
    const prateria = (x, z) => {
      const ax = Math.abs(x), zb = zBordo(x);
      const zolle = Math.max(Math.max(ss(7.0, 9.5, ax), ss(2.6, 4.6, z) * ss(4, 6.5, ax)), ss(-9, -14, z) * 0.8) * (1 - ss(zb + 3, zb + 0.8, z));
      const u = x * 0.056 + 0.31, v = z * 0.056 + 0.31, q = rumoreT(u, v, 2) * 0.62 + rumoreT(u, v, 1) * 0.38;
      return ss(0.56, 0.6, q + zolle * 0.05 - 0.04) * zolle;
    };
    // prima i posti buoni (dentro le chiazze, fitti), poi un ciuffo ogni tanto: al massimo 170
    const prato = [];
    for (let zz = -18.5; zz < 6.4; zz += 0.6) for (let xx = 7.6; xx < 19; xx += 0.6) for (const sg of [-1, 1]) {
      const x = sg * (xx + (rnd() - 0.5) * 0.45), z = zz + (rnd() - 0.5) * 0.45;
      if (Math.abs(x) < 8.5 && Math.abs(z) < 4) continue;
      const m = prateria(x, z);
      if (m > 0.5) prato.push([x, z, m]);
    }
    let fatti = 0;
    for (const [x, z, m] of pesca(prato)) {
      if (fatti >= 170) break;
      if (rnd() > 0.4 + 0.6 * m || !libero(x, z, 0.2)) continue;
      alghe(x, z, 0.16 + rnd() * 0.14 + (z < -8 ? 0.12 : 0));
      ingombri.push([x, z, 0.2]);
      fatti++;
    }
    // davanti e lungo il volo del K.O.: solo cose basse (fino a 35-45 cm), mai dove si lotta
    for (let k = 0, fatti = 0; k < 500 && fatti < 30; k++) {
      const lato = rnd() < 0.5 ? -1 : 1, x = lato * (8 + rnd() ** 1.6 * 9), z = -7.3 + rnd() * 13.5;
      if ((Math.abs(z) < 1.8 && Math.abs(x) < 12) || !libero(x, z, 0.45)) continue;
      const y = quotaFondo(x, z), r = rnd();
      if (r < 0.3) {
        // un mucchietto di sassi
        const n = 2 + Math.floor(rnd() * 3);
        for (let i = 0; i < n; i++) sasso(x + (rnd() - 0.5) * 0.7, z + (rnd() - 0.5) * 0.5, (i ? 0.12 : 0.22) + rnd() * 0.16);
      } else if (r < 0.52) alghe(x, z, 0.3 + rnd() * 0.15);
      else if (r < 0.7) colonia([x, y, z], [0, 1, 0], 0.13 + rnd() * 0.07, rnd() < 0.5 ? 'cervello' : 'cuscino');
      else if (r < 0.84) anem(x, y, z, 0.35 + rnd() * 0.1);
      else if (r < 0.93) colonne(x, y, z, 0.3 + rnd() * 0.08);
      else vasi(x, y, z, 0.3 + rnd() * 0.08, 1 + Math.floor(rnd() * 2));
      ingombri.push([x, z, 0.4]);
      fatti++;
    }
    // dietro (davanti all'arco e ai piedi delle pareti)
    for (let k = 0, fatti = 0; k < 400 && fatti < 24; k++) {
      const lato = rnd() < 0.5 ? -1 : 1, x = lato * (2.5 + rnd() * 9), z = -18.5 + rnd() * 11;
      if ((Math.abs(x) < 6.8 && z < -17.8) || !libero(x, z, 0.6)) continue;
      const y = quotaFondo(x, z), r = rnd();
      if (r < 0.3) alghe(x, z, 0.5 + rnd() * 0.4);
      else if (r < 0.48) sasso(x, z, 0.25 + rnd() * 0.35);
      else if (r < 0.62) colonia([x, y, z], [0, 1, 0], 0.22 + rnd() * 0.12, rnd() < 0.5 ? 'cervello' : 'lobi');
      else if (r < 0.74) anem(x, y, z, 0.45 + rnd() * 0.25);
      else if (r < 0.84) vasi(x, y, z, 0.4 + rnd() * 0.2, 1 + Math.floor(rnd() * 2));
      else if (r < 0.92) fruste(x, y, z, 0.7 + rnd() * 0.3);
      else colonne(x, y, z, 0.4 + rnd() * 0.15);
      ingombri.push([x, z, 0.6]); ombre.push([x, z, 0.45, 0.25]);
      fatti++;
    }
  }

  // =============================================================================================
  // Il fondo: sabbia chiara a increspature con conchiglie e sassolini; ai lati e davanti all'arco chiazze d'alghe basse
  // (verdi, qualcuna rossa); detriti di roccia attorno ai massi e sul ciglio; le caustiche che danzano; oltre il ciglio
  // la parete che sparisce nel blu.
  // =============================================================================================
  {
    const xs = [];
    for (let x = 0; x < 160; x += x < 16 ? 1 : x < 32 ? 1.5 : x < 60 ? 4 : 20) xs.push(x);
    xs.push(160);
    const X = [...xs.slice(1).map((v) => -v).reverse(), ...xs];
    const zs = [];
    for (let z = 42; z > -72; z -= z > 16 ? 4 : z > -34 ? 1 : 2.5) zs.push(z);
    zs.push(-72);
    const nx = X.length, nz = zs.length;
    const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), omb = new Float32Array(nx * nz), roc = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X[i], z = zs[j], k = j * nx + i, e = 0.3;
      pos[k * 3] = x; pos[k * 3 + 1] = quotaFondo(x, z); pos[k * 3 + 2] = z;
      const n = vNorm([quotaFondo(x - e, z) - quotaFondo(x + e, z), 2 * e, quotaFondo(x, z - e) - quotaFondo(x, z + e)]);
      nor[k * 3] = n[0]; nor[k * 3 + 1] = n[1]; nor[k * 3 + 2] = n[2];
      let o = 1, r = 0;
      for (const [cx, cz, cr, ck] of ombre) {
        const dx = x - cx, dz = z - cz;
        if (Math.abs(dx) > cr * 2.5 || Math.abs(dz) > cr * 2.5) continue;
        const d2 = (dx * dx + dz * dz) / (cr * cr);
        o *= 1 - ck * Math.exp(-d2 * 1.1);
        r = Math.max(r, Math.exp(-Math.max(0, d2 - 0.6) * 1.6) * ck);
      }
      omb[k] = o; roc[k] = Math.min(1, r * 1.4);
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = R(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aOmbra', new THREE.BufferAttribute(omb, 1));
    g.setAttribute('aRoccia', new THREE.BufferAttribute(roc, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni({ tGrana }),
      vertexShader: /* glsl */`
        attribute float aOmbra, aRoccia;
        varying vec3 vMondo, vN; varying float vOmbra, vRoccia;
        void main() {
          vOmbra = aOmbra; vRoccia = aRoccia; vN = normal;
          vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        ${GLSL_BORDO}
        uniform sampler2D tGrana;
        varying vec3 vMondo, vN; varying float vOmbra, vRoccia;
        void main() {
          vec2 xz = vMondo.xz;
          float dist = length(vMondo - cameraPosition);
          vec3 n = normalize(vN);
          float pend = 1.0 - n.y, ax = abs(xz.x);
          // increspature della sabbia: più deboli dove si lotta, sfumate da lontano
          float fuori = clamp(smoothstep(6.0, 13.0, ax) + smoothstep(-8.0, -16.0, xz.y), 0.0, 1.0);
          float amp = mix(0.75, 1.0, fuori) * (1.0 - smoothstep(14.0, 32.0, dist)) * (1.0 - vRoccia);
          vec3 nG = texture2D(tRumore, xz * 0.009).rgb;
          vec3 nP = texture2D(tRumore, xz * 0.056 + 0.31).rgb;
          vec2 dirR = vec2(0.42, 0.91);
          float fase = dot(xz, dirR) * 7.0 + (nG.b - 0.5) * 16.0 + (nP.r - 0.5) * 3.0;
          float cr = sin(fase) + 0.35 * sin(2.0 * fase);
          float pendR = cos(fase) + 0.7 * cos(2.0 * fase);
          n = normalize(n + vec3(-dirR.x, 0.0, -dirR.y) * pendR * 0.42 * amp);
          float gr = mix(0.5, texture2D(tGrana, xz * 0.85).b, uPronto);
          vec3 sab = mix(${lin('#d9ae88')}, ${lin('#efcfac')}, smoothstep(0.3, 0.75, nG.r));
          sab = mix(sab, ${lin('#c79c78')}, smoothstep(0.55, 0.8, nG.g) * 0.55);
          sab *= (0.86 + 0.26 * gr) * (0.9 + 0.15 * cr * amp);
          float zb = zBordo(xz.x);
          // chiazze d'alghe basse ai lati, negli angoli davanti e davanti all'arco (dove si lotta niente): piccole, dal
          // bordo sfrangiato, a ciuffetti (la grana della sabbia fa i fili), verdi, qualcuna rossiccia
          float zolle = max(max(smoothstep(7.0, 9.5, ax), smoothstep(2.6, 4.6, xz.y) * smoothstep(4.0, 6.5, ax)), smoothstep(-9.0, -14.0, xz.y) * 0.8)
            * (1.0 - smoothstep(zb + 3.0, zb + 0.8, xz.y));
          if (zolle > 0.01 && dist < 60.0) {
            float q = nP.b * 0.62 + nP.g * 0.38 + (gr - 0.5) * 0.22;
            float m = smoothstep(0.56, 0.6, q + zolle * 0.05 - 0.04) * zolle;
            // (la grana sta quasi tutta tra 0,24 e 0,49: i fili chiari e il verde scuro in mezzo, mezzo e mezzo)
            float fil = smoothstep(0.26, 0.48, gr);
            vec3 alga = mix(${lin('#3e5a26')}, ${lin('#a4bf55')}, fil);
            alga = mix(alga, ${lin('#7a3c2c')} * (0.8 + 0.4 * fil), smoothstep(0.58, 0.64, nG.b) * 0.8);
            alga *= 0.8 + 0.35 * smoothstep(0.6, 0.68, q);
            sab = mix(sab, alga, m * (0.74 + 0.26 * fil));
          }
          // conchiglie, sassolini e pezzetti di corallo bianco (rari al centro, più fitti ai lati)
          if (dist < 30.0) {
            vec2 g = xz / 0.85;
            vec2 cel = floor(g);
            float h = h21(cel);
            if (h > mix(0.92, 0.72, fuori)) {
              vec2 o = vec2(h21(cel + 1.7), h21(cel + 5.3)) - 0.5;
              // ai lati le conchiglie e i sassolini più grandi
              vec2 q = (fract(g) - 0.5 - o * 0.6) * 0.85 / mix(1.0, 1.7, fuori);
              float an = h21(cel + 9.1) * 6.2832;
              q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q;
              float k = h21(cel + 3.3);
              if (k > 0.62) {
                vec2 qs = q + vec2(0.0, 0.035);
                float r = length(qs), a = atan(qs.x, qs.y);
                float dentro = (1.0 - smoothstep(0.06, 0.068, r)) * (1.0 - smoothstep(1.0, 1.12, abs(a)));
                vec3 cc = mix(${lin('#f3d9c6')}, ${lin('#ee9474')}, step(0.85, k)) * (0.8 + 0.2 * cos(a * 15.0)) * (0.85 + 0.25 * smoothstep(0.0, 0.06, r));
                sab = mix(sab, cc, dentro);
              } else if (k > 0.25) {
                float e = length(q / vec2(0.045, 0.03));
                sab *= mix(1.0, 0.72, (1.0 - smoothstep(0.9, 1.5, length((q + vec2(0.0, -0.012)) / vec2(0.05, 0.035)))) * step(1.0, e));
                sab = mix(sab, ${lin('#8f8a86')} * (0.75 + 0.5 * h21(cel + 7.0)) * (1.05 - 0.25 * smoothstep(0.2, 1.0, e)), 1.0 - smoothstep(0.85, 1.0, e));
              } else {
                float e = length(q / vec2(0.07, 0.016));
                sab = mix(sab, ${lin('#f4efe6')}, 1.0 - smoothstep(0.8, 1.0, e));
              }
            }
          }
          // detriti di corallo e roccia attorno ai massi, sul ciglio e sulla parete che scende
          vec3 base = sab;
          float ciglio = smoothstep(zb + 3.2, zb + 0.2, xz.y) * (0.6 + 0.4 * nP.g);
          float quantaMax = max(max(vRoccia, ciglio), smoothstep(0.12, 0.35, pend));
          if (quantaMax > 0.004) {
            vec3 nR = nP.brg;
            vec3 roc = mix(${lin('#8a7e78')}, ${lin('#9c6c86')}, smoothstep(0.4, 0.7, nR.g));
            roc = mix(roc, ${lin('#6d7a50')}, smoothstep(0.55, 0.75, nR.r) * 0.6);
            roc *= 0.7 + 0.5 * nP.b;
            float quanta = clamp(max(max(vRoccia, ciglio) * smoothstep(0.3, 0.7, nR.b + max(vRoccia, ciglio) * 0.5), smoothstep(0.12, 0.35, pend)), 0.0, 1.0);
            base = mix(sab, roc, quanta);
          }
          float caust = caustiche(xz) * smoothstep(0.2, 0.85, n.y) * mix(1.0, 0.4, smoothstep(14.0, 45.0, dist));
          vec3 luce = luceScena(n) * vOmbra + uColA * caust * 1.1 * mix(0.25, 1.0, vOmbra);
          gl_FragColor = vec4(nellAcqua(base * luce, vMondo), 1.0);
          ${CODA}
        }`,
    }));
    const m = new THREE.Mesh(g, mat);
    // dopo la barriera, l'arco e i lottatori: la sabbia nascosta dietro di loro non si colora
    m.name = 'fondo'; m.renderOrder = 0.3;
    gruppo.add(m);
  }

  // =============================================================================================
  // Pietre. La pietra lavorata (arco e rovine): la sua texture proiettata sulle facce del blocco, i fregi scolpiti, gli
  // spigoli smussati più scuri, le croste rosa e le alghe sopra. La roccia della barriera: dipinta come i massi del KIT,
  // fredda e morbida (le macchie e le crepe della texture in tre direzioni, le croste rosate appena accennate, il tappeto
  // d'alghe sulle facce in alto), così il colore lo danno le colonie posate sopra; la cornice davanti più scura e
  // satura. Caustiche sulle facce in alto.
  // =============================================================================================
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni({ tPietra }),
      vertexShader: /* glsl */`
        attribute vec3 aP; attribute vec4 aL;
        varying vec3 vMondo, vN, vCol, vP; varying vec4 vL;
        void main() {
          vP = aP; vL = aL; vCol = color; vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        uniform sampler2D tPietra;
        varying vec3 vMondo, vN, vCol, vP; varying vec4 vL;
        void main() {
          vec3 n = normalize(vN);
          vec3 p = vMondo;
          vec3 dv = p - cameraPosition;
          float dist = length(dv);
          vec3 v = dv / dist;
          vec3 aq = acquaDir(v);
          // la faccia del blocco nelle sue coordinate (costante su ogni triangolo: niente salti nelle derivate)
          vec3 nl = abs(cross(dFdx(vL.xyz), dFdy(vL.xyz)));
          float lav = step(vP.x, 0.5), scura = (1.0 - lav) * vP.y;
          float caust = (dist < 50.0 && n.y > 0.05) ? caustiche(p.xz + p.y * vec2(0.3, 0.62)) * smoothstep(0.05, 0.9, n.y) : 0.0;
          vec3 luce = luceScena(n);
          vec3 c;
          if (lav > 0.5) {
            vec2 uv = nl.x > max(nl.y, nl.z) ? vL.zy : (nl.y > nl.z ? vL.xz : vL.xy);
            vec3 t = mix(vec3(0.5, 1.0, 0.0), texture2D(tPietra, uv * 0.42 + vP.z * 7.31).rgb, uPronto);
            c = vCol * (0.72 + 0.56 * t.r) * mix(0.32, 1.0, t.g);
            // i fregi: anelli sull'echino dei capitelli, la rosetta a spirale sulla chiave, la modanatura dei conci
            float solco = 0.0;
            vec3 Lc = vL.xyz;
            if (vP.y > 0.5 && vP.y < 1.5 && abs(n.y) < 0.6) {
              float u = abs(n.z) > abs(n.x) ? Lc.x : Lc.z;
              vec2 q = vec2(fract(u * 2.0) - 0.5, Lc.y * 2.0);
              solco = max(1.0 - smoothstep(0.035, 0.07, abs(length(q) - 0.3)), 1.0 - smoothstep(0.02, 0.045, abs(abs(Lc.y) - 0.21)));
            } else if (vP.y > 1.5 && vP.y < 2.5 && abs(n.z) > 0.5) {
              float r = length(Lc.xy) / 0.5, a = atan(Lc.y, Lc.x);
              float sp = fract(a / 6.2832 + r * 2.2);
              solco = max((1.0 - smoothstep(0.05, 0.11, abs(sp - 0.5))) * (1.0 - smoothstep(0.9, 1.0, r)), 1.0 - smoothstep(0.03, 0.07, abs(r - 1.08)));
            } else if (vP.y > 2.5 && vP.y < 3.5 && abs(n.z) > 0.5) {
              solco = max(1.0 - smoothstep(0.02, 0.05, abs(Lc.y - 0.24)), 1.0 - smoothstep(0.02, 0.05, abs(Lc.y - 0.5)));
            }
            c *= (1.0 - 0.45 * solco) * (1.0 - 0.38 * vL.w);
            // le incrostazioni: croste rosa e viola (di più sugli spigoli), alghe verdi sopra
            vec3 nW = texture2D(tRumore, (p.xz * 0.9 + p.y * vec2(0.37, 0.61)) * 0.07).rgb;
            float cr = smoothstep(0.6, 0.74, t.b * 0.5 + nW.r * 0.55 + (1.0 - n.y) * 0.05 + vL.w * 0.12);
            c = mix(c, mix(${lin('#d97aa8')}, ${lin('#8f5ad0')}, nW.g) * (0.75 + 0.5 * t.r), cr * 0.5);
            float alga = smoothstep(0.4, 0.8, n.y) * smoothstep(0.44, 0.64, nW.b * 0.7 + t.r * 0.4);
            c = mix(c, mix(${lin('#5d7a33')}, ${lin('#a0b54e')}, t.r), alga * 0.75);
            c *= luce + uColA * caust * 1.5;
          } else {
            vec3 w = pow(abs(n), vec3(4.0));
            w /= w.x + w.y + w.z;
            vec3 q = p * 0.3 + vP.z * 7.31;
            vec3 t = texture2D(tPietra, q.zy).rgb * w.x + texture2D(tPietra, q.xz).rgb * w.y + texture2D(tPietra, q.xy).rgb * w.z;
            t = mix(vec3(0.5, 1.0, 0.3), t, uPronto);
            c = vCol * (0.74 + 0.52 * t.r) * mix(0.42, 1.0, t.g);
            // croste di alghe coralline: la roccia si fa appena più rosa e viola, morbida
            c = mix(c, c * vec3(1.32, 0.94, 1.2), smoothstep(0.25, 0.75, t.b) * 0.55);
            // il tappeto d'alghe sulle facce in alto
            float sopra = smoothstep(0.5, 0.92, n.y + (t.r - 0.5) * 0.5) * (1.0 - scura * 0.6);
            c = mix(c, mix(${lin('#4a5a2a')}, ${lin('#7d8c3c')}, t.r) * (0.7 + 0.3 * t.g), sopra * 0.55);
            c *= mix(luce + uColA * caust * 1.3, (luce + uColA * caust * 0.5) * 0.82, scura);
            float gg = dot(c, vec3(0.3, 0.55, 0.15));
            c = max(mix(vec3(gg), c, 1.0 + 0.4 * scura), 0.0);
            // controluce solo sui fianchi dalla parte del sole
            c += aq * pow(1.0 - abs(dot(n, v)), 3.0) * 0.14 * smoothstep(-0.2, 0.5, dot(n, uSole)) * (1.0 - smoothstep(0.5, 0.9, n.y));
          }
          gl_FragColor = vec4(nellAcquaA(c, p, aq, dist), 1.0);
          ${CODA}
        }`,
      vertexColors: true,
    }));
    const m = new THREE.Mesh(R(MP.geometria()), mat);
    m.name = 'pietre';
    gruppo.add(m);
  }

  // =============================================================================================
  // Coralli rigidi: rami coi polipi, cervelli coi meandri, tavole e mensole coi raggi, spugne coi pori, colonne coi ciuffi.
  // =============================================================================================
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        attribute vec4 aT;
        varying vec3 vMondo, vN, vCol; varying vec4 vT;
        void main() {
          vT = aT; vCol = color; vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        varying vec3 vMondo, vN, vCol; varying vec4 vT;
        void main() {
          vec3 n = normalize(vN);
          vec3 c = vCol;
          vec3 L = vT.yzw;
          if (vT.x < 0.5) {
            c *= 0.82 + 0.32 * smoothstep(0.35, 0.7, rumT(vMondo.xy * 9.0 + vMondo.z * 5.0));
          } else if (vT.x < 1.5) {
            float q = fbmT(L.xz * 0.9 + L.y * 0.6) * 10.0 + fbmT2(L.xy * 0.7 + L.z * 0.3) * 4.0;
            c *= mix(0.55, 1.1, smoothstep(0.1, 0.75, abs(sin(q * 3.14159))));
          } else if (vT.x < 2.5) {
            float a = atan(L.z, L.x), r = length(L.xz);
            c *= (0.84 + 0.2 * (0.5 + 0.5 * sin(a * 70.0 + r * 4.0))) * (0.9 + 0.12 * sin(r * 40.0));
          } else if (vT.x < 3.5) {
            vec2 q = vec2(atan(L.z, L.x) * 1.6, L.y * 2.2);
            c *= 1.0 - 0.4 * (1.0 - smoothstep(0.12, 0.24, length(fract(q) - 0.5)));
          } else {
            c *= 0.8 + 0.38 * smoothstep(0.4, 0.72, rumT(vMondo.xy * 14.0 + vMondo.z * 9.0));
          }
          vec3 dv = vMondo - cameraPosition;
          float dist = length(dv);
          vec3 v = dv / dist, aq = acquaDir(v);
          float caust = dist < 50.0 ? caustiche(vMondo.xz + vMondo.y * vec2(0.3, 0.62)) * smoothstep(0.1, 0.9, n.y) : 0.0;
          c *= luceScena(n) + uColA * caust * 1.3 + 0.1;
          c += aq * pow(1.0 - abs(dot(n, v)), 3.0) * 0.12 * (1.0 - smoothstep(0.25, 0.7, n.y));
          gl_FragColor = vec4(nellAcquaA(c, vMondo, aq, dist), 1.0);
          ${CODA}
        }`,
      vertexColors: true,
    }));
    const m = new THREE.Mesh(R(MC.geometria()), mat);
    m.name = 'coralli';
    gruppo.add(m);
  }

  // =============================================================================================
  // Cose che ondeggiano con la risacca: alghe (anche quelle che pendono dall'arco), tentacoli degli anemoni (con le punte
  // che si accendono), gorgonie a frusta.
  // =============================================================================================
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec4 aS;
        varying vec3 vMondo, vN, vCol; varying float vLuce;
        ${GLSL_CORRENTE}
        void main() {
          vec3 p = position;
          float w = pow(aS.x, 1.5) * aS.w;
          vec3 cor = corrente(p, aS.y * 0.4);
          p += cor * w + vec3(sin(uTempo * ${W(0.55)} + aS.y * 6.2831), 0.0, cos(uTempo * ${W(0.47)} + aS.y * 4.0)) * w * 0.3;
          p.y -= w * 0.18 * length(cor.xz);
          vN = normalize(mat3(modelMatrix) * normal); vCol = color; vLuce = aS.z;
          vec4 wp = modelMatrix * vec4(p, 1.0); vMondo = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        varying vec3 vMondo, vN, vCol; varying float vLuce;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 v = normalize(vMondo - cameraPosition);
          vec3 c = vCol * (luceScena(n) * 0.85 + 0.14 + uColA * pow(max(dot(v, uSole), 0.0), 3.0) * 0.6);
          c += vCol * vLuce * (0.9 + 0.5 * sin(uTempo * ${W(0.4)} + vMondo.x * 2.0));
          gl_FragColor = vec4(nellAcqua(c, vMondo), 1.0);
          ${CODA}
        }`,
      vertexColors: true, side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(R(MS.geometria()), mat);
    m.name = 'ondeggia'; m.frustumCulled = false;
    gruppo.add(m);
  }

  // =============================================================================================
  // Gorgonie a ventaglio: il merletto dipinto (4 forme), colorato nello shader, che si piega con la risacca. Opache con
  // l'alfa che diventa copertura (bordi morbidi senza ordinare le trasparenze).
  // =============================================================================================
  {
    const n = ventagli.length;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 3);
    ventagli.forEach((v, i) => { A.set(v.slice(0, 4), i * 4); B.set([v[4], v[5], v[6], v[10]], i * 4); C.set(v.slice(7, 10), i * 3); });
    const base = new THREE.PlaneGeometry(1, 1, 1, 4);
    const g = istanze(R, base, n, [['aA', 4, A], ['aB', 4, B], ['aC', 3, C]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni({ tVentagli }),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec4 aA, aB; attribute vec3 aC;
        varying vec2 vUv; varying vec3 vC, vMondo, vNw; varying float vCella;
        ${GLSL_CORRENTE}
        void main() {
          vUv = uv; vC = aC; vCella = aB.z;
          float yy = position.y + 0.5;
          vec3 dx = vec3(cos(aA.w), 0.0, -sin(aA.w)), nz = vec3(sin(aA.w), 0.0, cos(aA.w));
          vec3 p = aA.xyz + dx * position.x * aB.x + vec3(0.0, yy * aB.y, 0.0);
          vec3 cor = corrente(aA.xyz, aB.w);
          p += (nz * dot(cor, nz) * 0.16 + dx * dot(cor, dx) * 0.04) * aB.y * yy * yy;
          vNw = nz;
          vec4 w = modelMatrix * vec4(p, 1.0); vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        uniform sampler2D tVentagli;
        varying vec2 vUv; varying vec3 vC, vMondo, vNw; varying float vCella;
        void main() {
          vec2 uvC = vec2(mod(vCella, 2.0) * 0.5, 0.5 - floor(vCella / 2.0) * 0.5) + vUv * 0.5;
          vec4 t = texture2D(tVentagli, uvC);
          float a = smoothstep(0.08, 0.55, t.a) * uPronto;
          if (a < 0.3) discard;
          vec3 v = normalize(vMondo - cameraPosition);
          vec3 n = vNw * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 c = vC * t.r;
          float contro = pow(max(dot(v, uSole), 0.0), 2.0);
          c = c * (luceScena(n) * 0.7 + luceScena(-n) * 0.3 + 0.15) + vC * contro * 0.6 * t.r;
          gl_FragColor = vec4(nellAcqua(c, vMondo), a);
          ${CODA}
        }`,
      side: THREE.DoubleSide, alphaToCoverage: true,
    }));
    base.dispose();
    const m = new THREE.Mesh(g, mat);
    m.name = 'ventagli'; m.frustumCulled = false;
    gruppo.add(m);
  }

  // =============================================================================================
  // Raggi di luce dalla superficie: fasci obliqui che pulsano piano, con le strie che tremano.
  // =============================================================================================
  {
    const raggi = [
      // x, z dove arriverebbe a y = 0, larghezza, intensità, y dove sparisce
      [-1.5, -24, 4.5, 0.5, 0.5], [7.5, -31, 3.0, 0.42, -6], [-13, -29, 5.5, 0.46, -4], [17, -42, 6.0, 0.45, -20],
      [-25, -46, 7.0, 0.42, -22], [3, -58, 8.0, 0.38, -30], [-8, -75, 9.0, 0.32, -35], [27, -70, 9.0, 0.32, -35],
      [-17.5, -12, 4.5, 0.17, 4], [16.5, -8, 4.0, 0.15, 5],
    ];
    const n = raggi.length;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    raggi.forEach(([x, z, w, k, y], i) => { A.set([x, z, w, rnd()], i * 4); B.set([k, y, 0, 0], i * 4); });
    const g = quadIstanze(R, n, [['aA', 4, A], ['aB', 4, B]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform vec3 uSole;
        attribute vec4 aA, aB;
        varying vec2 vUv; varying float vFase, vK, vY, vFondo, vDist;
        void main() {
          vUv = uv; vFase = aA.w; vK = aB.x; vFondo = aB.y;
          vec3 giu = -normalize(uSole);
          vec3 tocca = vec3(aA.x, 0.0, aA.y);
          vec3 cima = tocca - giu * (${AB.superficie.toFixed(1)} / -giu.y);
          float lung = (${AB.superficie.toFixed(1)} - aB.y) / -giu.y;
          vec3 c = cima + giu * lung * (0.5 - position.y);
          vec3 lato = normalize(cross(giu, normalize(c - cameraPosition)));
          vec3 p = c + lato * position.x * aA.z;
          vY = p.y;
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        ${GLSL_FBM_T}
        varying vec2 vUv; varying float vFase, vK, vY, vFondo, vDist;
        void main() {
          float x = vUv.x - 0.5;
          float prof = exp(-x * x * 14.0);
          float strie = fbmT(vec2(vUv.x * 4.0 + vFase * 7.0, uTempo * ${V(0.05, 8)} + vFase * 3.0)) * 0.7 + fbmT2(vec2(vUv.x * 9.0 - uTempo * ${V(0.03, 8)}, vFase * 5.0)) * 0.6;
          float pulsa = 0.55 + 0.45 * sin(uTempo * ${W(0.045)} + vFase * 6.2831);
          float a = prof * smoothstep(0.25, 0.85, strie) * pulsa * vK;
          a *= smoothstep(vFondo, vFondo + 6.0, vY) * (0.35 + 0.65 * smoothstep(0.0, 0.8, vUv.y));
          a *= smoothstep(2.0, 10.0, vDist) * exp(-vDist * 0.006);
          gl_FragColor = vec4(${lin('#b8fff0')}, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'raggi'; m.frustumCulled = false; m.renderOrder = 4;
    gruppo.add(m);
  }

  // =============================================================================================
  // Pesci. Il grande banco d'argento passa nel piano medio, davanti all'arco e alle pareti (ogni pesce segue il percorso
  // del banco con un ritardo: il banco gira tutto insieme come un'onda); un banco di pesci gialli davanti alla parete
  // sinistra; pochi pesci grandi oltre il ciglio; e attorno alle colonie più grandi i pesci di barriera colorati, che
  // girano a gruppetti. Coda che batte e lampi quando si girano verso il sole.
  // =============================================================================================
  {
    const banchi = [
      { n: 150, lag: 4.5, lat: 2.6, ver: 1.3, taglia: [0.26, 0.36], dorso: '#2f6fd8', ventre: '#e6f4ff', pinne: '#ffd23a' },
      { n: 46, lag: 2.8, lat: 1.3, ver: 0.75, taglia: [0.2, 0.27], dorso: '#ffd23a', ventre: '#fff4c8', pinne: '#2f7cff' },
      { n: 6, lag: 0, lat: 2.5, ver: 1.2, taglia: [0.7, 1.0], dorso: '#22c6a8', ventre: '#a6f2dc', pinne: '#ff7ab8' },
    ];
    // i pesci di barriera: sei gruppetti attorno alle colonie più in vista (le più vicine al centro dell'inquadratura)
    const BARRIERA_PESCI = [
      ['#ff7a2a', '#fff2e0', '#2a2a40'], ['#3a6aff', '#ffe25a', '#ffe25a'], ['#9a4ae0', '#ffd23a', '#ffd23a'],
      ['#e8344a', '#ffd0d0', '#fff2f2'], ['#2ad0c8', '#e8fff8', '#1a3a5a'], ['#ffcf3a', '#fff6c8', '#1a1a2a'],
    ];
    const giri = teste.map((t) => [...t, Math.abs(t[0]) / (14 - t[2])]).sort((a, b) => a[4] - b[4]).slice(0, 6);
    giri.forEach(([x, y, z, r], k) => banchi.push({ n: 9, giro: [x, y, z, r], k, taglia: [0.13, 0.2], dorso: BARRIERA_PESCI[k][0], ventre: BARRIERA_PESCI[k][1], pinne: BARRIERA_PESCI[k][2] }));
    const n = banchi.reduce((a, b) => a + b.n, 0);
    const F = new Float32Array(n * 4), G = new Float32Array(n * 4), O = new Float32Array(n * 4);
    const C1 = new Float32Array(n * 3), C2 = new Float32Array(n * 3), C3 = new Float32Array(n * 3);
    let i = 0;
    banchi.forEach((b, k) => {
      const cd = col(b.dorso), cv = col(b.ventre), cp = col(b.pinne);
      for (let j = 0; j < b.n; j++, i++) {
        const v = 0.85 + rnd() * 0.3;
        if (b.giro) {
          // ognuno col suo giro attorno alla colonia (a 30 giri ogni 600 s circa, metà in un verso metà nell'altro)
          const giriPer = (18 + Math.floor(rnd() * 18)) * (j % 2 ? 1 : -1), rr = b.giro[3] * (0.75 + rnd() * 0.5);
          F.set([0, (rnd() - 0.5) * 0.5, 0, b.taglia[0] + rnd() * (b.taglia[1] - b.taglia[0])], i * 4);
          G.set([3 + b.k, rnd(), (giriPer * PI * 2) / PER, rnd() * PI * 2], i * 4);
          O.set([b.giro[0], b.giro[1] + (rnd() - 0.3) * 0.6, b.giro[2], rr], i * 4);
        } else {
          const r = Math.sqrt(rnd()), a = rnd() * PI * 2;
          const ritardo = k === 2 ? (j / b.n) * 100 + rnd() * 6 : rnd() * b.lag;
          F.set([ritardo, Math.sin(a) * r * b.ver, Math.cos(a) * r * b.lat, b.taglia[0] + rnd() * (b.taglia[1] - b.taglia[0])], i * 4);
          G.set([k, rnd(), 0, 0], i * 4);
        }
        C1.set([cd.r * v, cd.g * v, cd.b * v], i * 3); C2.set([cv.r, cv.g, cv.b], i * 3); C3.set([cp.r * v, cp.g * v, cp.b * v], i * 3);
      }
    });
    const base = geometriaPesce();
    const g = istanze(R, base, n, [['aF', 4, F], ['aG', 4, G], ['aO', 4, O], ['aDorso', 3, C1], ['aVentre', 3, C2], ['aPinne', 3, C3]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec2 aDati; attribute vec4 aF, aG, aO; attribute vec3 aDorso, aVentre, aPinne;
        varying vec3 vMondo, vN, vLoc, vDorso, vVentre, vPinne; varying float vParte, vBanco;
        vec3 percorso(float b, float t) {
          if (b < 0.5) {
            float a = t * ${W(1 / 70)};
            float s = sin(a);
            return vec3(9.0 * s, 5.0 + 2.2 * s * s + 0.7 * sin(2.0 * a + 0.4), -12.0 + 5.0 * cos(a));
          }
          if (b < 1.5) return vec3(-11.0 + 3.0 * sin(t * ${W(1 / 20)} + 1.0), 3.6 + 0.8 * sin(t * ${W(1 / 12)}), -14.0 + 2.4 * sin(t * ${W(1 / 15)}));
          if (b < 2.5) { float a = t * ${W(1 / 100)}; return vec3(30.0 * sin(a), 3.0 + 1.5 * sin(2.0 * a), -32.0 + 5.0 * cos(a)); }
          float a = t * aG.z + aG.w;
          return aO.xyz + vec3(cos(a) * aO.w, 0.25 * sin(a * 2.0 + aG.w * 3.0), sin(a) * aO.w);
        }
        void main() {
          float tt = uTempo - aF.x;
          vec3 P = percorso(aG.x, tt);
          vec3 T = normalize(percorso(aG.x, tt + 0.25) - percorso(aG.x, tt - 0.25));
          vec3 S = normalize(cross(vec3(0.0, 1.0, 0.0), T));
          vec3 U = cross(T, S);
          float s = aG.y * 6.2831;
          vec2 dondola = vec2(sin(uTempo * ${W(0.21)} + s), sin(uTempo * ${W(0.17)} + s * 1.7)) * vec2(0.3, 0.18) * (aG.x > 2.5 ? 0.4 : 1.0);
          vec3 centro = P + S * (aF.z + dondola.x) + U * (aF.y + dondola.y);
          vec3 loc = position;
          loc.x += sin(uTempo * ${W(2.3)} + s * 3.0 - loc.z * 7.0) * 0.075 * aDati.x;
          vec3 w = centro + (S * loc.x + U * loc.y + T * loc.z) * aF.w;
          vN = S * normal.x + U * normal.y + T * normal.z;
          vLoc = position; vParte = aDati.y; vBanco = aG.x;
          vDorso = aDorso; vVentre = aVentre; vPinne = aPinne;
          vMondo = (modelMatrix * vec4(w, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vMondo, 1.0);
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        varying vec3 vMondo, vN, vLoc, vDorso, vVentre, vPinne; varying float vParte, vBanco;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 c = mix(vVentre, vDorso, smoothstep(-0.03, 0.07, vLoc.y));
          // la striscia gialla dei fucilieri, quella blu dei pesci gialli, le bande dei pesci di barriera
          if (vBanco < 0.5) c = mix(c, vPinne, smoothstep(0.03, 0.045, vLoc.y) * (1.0 - smoothstep(0.075, 0.09, vLoc.y)) * step(vLoc.z, 0.3));
          else if (vBanco > 0.5 && vBanco < 1.5) c = mix(c, vPinne, (1.0 - smoothstep(0.012, 0.022, abs(vLoc.y - 0.005))) * step(vLoc.z, 0.36));
          else if (vBanco > 2.5) {
            float banda = (1.0 - smoothstep(0.025, 0.045, abs(vLoc.z - 0.2))) + (1.0 - smoothstep(0.025, 0.045, abs(vLoc.z + 0.08)));
            c = mix(vDorso, vVentre, min(banda, 1.0) * (1.0 - vParte));
          }
          c = mix(c, vPinne, vParte);
          float occhio = (1.0 - smoothstep(0.016, 0.026, length(vec2(vLoc.z - 0.37, vLoc.y - 0.03)))) * (1.0 - vParte);
          c = mix(c, vec3(0.02), occhio);
          vec3 v = normalize(vMondo - cameraPosition);
          float lampo = pow(max(dot(reflect(-uSole, n), -v), 0.0), 10.0) * (1.0 - vParte) * (vBanco > 2.5 ? 0.4 : 1.0);
          c = c * (luceScena(n) + 0.12) + vec3(0.85, 1.0, 1.0) * lampo * 0.9;
          gl_FragColor = vec4(nellAcqua(c, vMondo), 1.0);
          ${CODA}
        }`,
      side: THREE.DoubleSide,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'pesci'; m.frustumCulled = false;
    gruppo.add(m);
  }

  // =============================================================================================
  // Meduse luminose che salgono piano: la campana si stringe di colpo e si rilassa piano, e si accende quando pulsa.
  // =============================================================================================
  {
    const meduse = [
      [-7, 1.5, -16, 0.9, 20, '#5ff7ff'], [9, 3, -28, 1.2, 22, '#ff6fe0'], [-15, 2, -32, 1.4, 22, '#a98bff'], [4, 4, -40, 1.6, 20, '#5ff7ff'],
      [11.5, 5, -19.5, 0.8, 18, '#ff8fd8'], [-9, 7, -9, 0.7, 16, '#7ffff0'], [-2, -2, -44, 2.3, 26, '#a98bff'], [-3, 6, -22.5, 1.0, 18, '#ff6fe0'],
    ];
    const n = meduse.length;
    const P = new Float32Array(n * 4), J = new Float32Array(n * 4), C = new Float32Array(n * 3);
    meduse.forEach(([x, y, z, s, esc, c], i) => {
      const f = Math.round((0.38 + rnd() * 0.2) * PER) / PER;
      const v = (Math.max(1, Math.round(((0.22 + rnd() * 0.15) * PER) / esc)) * esc) / PER;
      P.set([x, y, z, s], i * 4); J.set([rnd(), f, v, esc], i * 4);
      const k = col(c); C.set([k.r, k.g, k.b], i * 3);
    });
    const base = geometriaMedusa();
    const g = istanze(R, base, n, [['aPos', 4, P], ['aJ', 4, J], ['aCol', 3, C]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec3 aDati; attribute vec4 aPos, aJ; attribute vec3 aCol;
        varying vec3 vN, vMondo, vCol, vDati; varying float vK, vAlfa;
        void main() {
          float ph = fract(uTempo * aJ.y + aJ.x);
          float k = smoothstep(0.0, 0.22, ph) * (1.0 - smoothstep(0.22, 0.95, ph));
          float yRel = mod(uTempo * aJ.z + aJ.x * aJ.w, aJ.w);
          vAlfa = smoothstep(0.0, 3.0, yRel) * (1.0 - smoothstep(aJ.w - 4.0, aJ.w, yRel));
          vec3 p = position;
          if (aDati.x < 0.5) {
            p.xz *= 1.0 - 0.2 * k * smoothstep(0.1, 1.0, aDati.y);
            p.y *= 1.0 + 0.12 * k;
          } else {
            float t = aDati.y;
            p.x += sin(uTempo * ${W(0.35)} + aJ.x * 6.2831 - t * 3.0) * 0.22 * t;
            p.z += cos(uTempo * ${W(0.29)} + aJ.x * 4.0 - t * 2.6) * 0.18 * t;
            p.y *= 1.0 - 0.08 * k;
            p.xz *= 1.0 - 0.15 * k * (1.0 - t);
          }
          vec3 w = vec3(aPos.x, aPos.y + yRel + 0.1 * sin(ph * 6.2831), aPos.z) + p * aPos.w;
          vN = normal; vCol = aCol; vDati = aDati; vK = k;
          vMondo = (modelMatrix * vec4(w, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vMondo, 1.0);
        }`,
      fragmentShader: /* glsl */`
        ${GLSL_ACQUA}
        varying vec3 vN, vMondo, vCol, vDati; varying float vK, vAlfa;
        void main() {
          vec3 v = normalize(vMondo - cameraPosition);
          float fres = 1.0 - abs(dot(normalize(vN), v));
          float a;
          vec3 c;
          if (vDati.x < 0.5) {
            float bordo = smoothstep(0.75, 1.0, vDati.y);
            float canali = smoothstep(0.85, 1.0, cos(vDati.z * 4.0)) * (1.0 - bordo) * 0.5;
            float gonadi = 1.0 - smoothstep(0.25, 0.55, abs(vDati.y - 0.35) * 2.0 + abs(sin(vDati.z * 2.0)) * 0.6);
            a = 0.12 + pow(fres, 2.0) * 0.6 + bordo * 0.5 + canali + gonadi * 0.35;
            c = mix(vCol, vec3(1.0), 0.25 + bordo * 0.3);
          } else if (vDati.x < 1.5) {
            a = 0.3 * (1.0 - vDati.y * 0.6);
            c = vCol;
          } else {
            a = 0.55 * (1.0 - vDati.y);
            c = mix(vCol, vec3(1.0), 0.3);
          }
          a *= vAlfa * (0.75 + 0.6 * vK) * (1.0 - nebbiaAcqua(length(vMondo - cameraPosition)) * 0.85);
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'meduse'; m.frustumCulled = false; m.renderOrder = 5;
    gruppo.add(m);
  }

  // =============================================================================================
  // Bolle a grappoli dalle fessure (tra le pietre dell'arco, nelle pareti di barriera, sul ciglio) e neve marina che
  // cade piano, con qualche puntino di plancton che si accende.
  // =============================================================================================
  {
    const sorgenti = [...fessure.slice(0, 8).map(([x, y, z]) => [x, y, z]), [-3.5, -0.2, zBordo(-3.5) + 0.6], [21.5, 1.5, -20.2]];
    const H = 24, n = sorgenti.length * 36;
    const A = new Float32Array(n * 4), S = new Float32Array(n * 4);
    let i = 0;
    for (const [x, y, z] of sorgenti) for (let c = 0; c < 4; c++) for (let b = 0; b < 9; b++, i++) {
      A.set([x + (rnd() - 0.5) * 0.3, y, z + (rnd() - 0.5) * 0.3, c / 4 + rnd() * 0.025 + b * 0.004], i * 4);
      S.set([rnd(), 0.035 + rnd() * 0.05, 0, 0], i * 4);
    }
    const g = quadIstanze(R, n, [['aA', 4, A], ['aS', 4, S]]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec4 aA, aS;
        varying vec2 vUv; varying float vAlfa; varying vec3 vMondo;
        void main() {
          vUv = uv;
          float y = mod(uTempo * ${V(1.0, H)} + aA.w * ${H.toFixed(1)}, ${H.toFixed(1)});
          float s = aS.x * 6.2831;
          vec3 p = aA.xyz + vec3(y * 0.06 + sin(uTempo * ${W(1.6)} + s + y * 0.9) * 0.08 * (1.0 + y * 0.04), y, cos(uTempo * ${W(1.3)} + s * 1.3 + y * 0.8) * 0.08 * (1.0 + y * 0.04));
          vAlfa = smoothstep(0.0, 0.3, y) * (1.0 - smoothstep(${(H - 5).toFixed(1)}, ${H.toFixed(1)}, y));
          vMondo = (modelMatrix * vec4(p, 1.0)).xyz;
          vec4 mv = viewMatrix * vec4(vMondo, 1.0);
          mv.xy += position.xy * aS.y * (1.0 + y * 0.025) * 2.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        ${GLSL_ACQUA}
        varying vec2 vUv; varying float vAlfa; varying vec3 vMondo;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          if (d > 1.0) discard;
          float anello = smoothstep(0.62, 0.9, d) * (1.0 - smoothstep(0.9, 1.0, d));
          float lucc = 1.0 - smoothstep(0.0, 0.3, length(vUv - vec2(0.36, 0.66)));
          float a = (anello * 0.75 + lucc * 0.9 + (1.0 - d) * 0.1) * vAlfa;
          a *= 1.0 - nebbiaAcqua(length(vMondo - cameraPosition)) * 0.8;
          gl_FragColor = vec4(${lin('#e6fffb')}, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'bolle'; m.frustumCulled = false; m.renderOrder = 6;
    gruppo.add(m);
  }
  {
    const n = 650, rr = casuale(2718);
    const S = new Float32Array(n * 4);
    for (let i = 0; i < S.length; i++) S[i] = rr();
    const g = quadIstanze(R, n, [['aSeme', 4, S]]);
    const MIN = [-34, -2, -46], TAGLIA = [68, 26, 64];
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec4 aSeme;
        varying vec2 vUv; varying float vAlfa, vPlancton; varying vec3 vMondo;
        void main() {
          vUv = uv;
          float giri = max(1.0, floor(mix(2.6, 7.0, aSeme.w) * ${(PER / (TAGLIA[1] * 60)).toFixed(5)} + 0.5));
          float caduta = uTempo * giri * ${(TAGLIA[1] / PER).toFixed(6)};
          vec3 p = vec3(${MIN[0].toFixed(1)}, ${MIN[1].toFixed(1)}, ${MIN[2].toFixed(1)}) + aSeme.xyz * vec3(${TAGLIA[0].toFixed(1)}, ${TAGLIA[1].toFixed(1)}, ${TAGLIA[2].toFixed(1)});
          p.y = ${MIN[1].toFixed(1)} + mod(p.y - ${MIN[1].toFixed(1)} - caduta, ${TAGLIA[1].toFixed(1)});
          float s = aSeme.w * 6.2831;
          p.x += sin(uTempo * ${W(0.05)} + s) * 0.8 + sin(uTempo * ${W(1 / 9)} + p.z * 0.07) * 0.35;
          p.z += cos(uTempo * ${W(0.04)} + s * 1.3) * 0.6;
          vPlancton = step(0.88, fract(aSeme.x * 37.1 + aSeme.z * 11.3));
          float yr = p.y - ${MIN[1].toFixed(1)};
          vAlfa = smoothstep(0.0, 1.5, yr) * (1.0 - smoothstep(${(TAGLIA[1] - 3).toFixed(1)}, ${TAGLIA[1].toFixed(1)}, yr));
          vMondo = (modelMatrix * vec4(p, 1.0)).xyz;
          vec4 mv = viewMatrix * vec4(vMondo, 1.0);
          float taglia = mix(0.025, 0.06, fract(aSeme.y * 7.3)) * (1.0 + vPlancton * 0.6);
          taglia = max(taglia, -mv.z * 0.0022);
          mv.xy += position.xy * taglia;
          vAlfa *= smoothstep(0.6, 2.5, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo;
        ${GLSL_ACQUA}
        varying vec2 vUv; varying float vAlfa, vPlancton; varying vec3 vMondo;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.3, 1.0, d)) * vAlfa;
          float acceso = 0.55 + 0.45 * sin(uTempo * ${W(0.8)} + vMondo.x * 3.0 + vMondo.z * 2.0);
          a *= mix(0.55, 0.95 * acceso, vPlancton);
          a *= 1.0 - nebbiaAcqua(length(vMondo - cameraPosition)) * 0.9;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(${lin('#d4ecef')}, ${lin('#8ffcff')} * 1.6, vPlancton), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }));
    const m = new THREE.Mesh(g, mat);
    m.name = 'neve-marina'; m.frustumCulled = false; m.renderOrder = 7;
    gruppo.add(m);
  }

  // =============================================================================================
  // La grande razza: ogni 37,5 s passa lontano, alta, da una parte all'altra (una volta per verso), con le ali che
  // battono piano. Da sotto è una sagoma scura contro l'acqua chiara.
  // =============================================================================================
  {
    const g = R(geometriaRazza());
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute vec2 aM;
        varying vec3 vMondo, vN;
        void main() {
          vec3 p = position;
          float ax = aM.x;
          p.y += sin(uTempo * ${W(0.16)} - ax * 1.6) * pow(ax, 1.5) * 0.32 + sin(uTempo * ${W(0.16)} - ax * 1.6 - p.z * 2.5) * 0.04 * ax;
          p.x += sin(uTempo * ${W(0.32)} - p.z * 3.0) * 0.03 * smoothstep(-0.5, -1.5, p.z);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(p, 1.0); vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${TESTA}
        varying vec3 vMondo, vN;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 c = mix(${lin('#9fb2bc')}, ${lin('#1d2834')}, smoothstep(-0.3, 0.3, n.y));
          c *= luceScena(n) * 0.7 + 0.04;
          vec3 v = vMondo - cameraPosition;
          float d = length(v);
          gl_FragColor = vec4(mix(c, acquaDir(v / d), nebbiaAcqua(d) * 0.82), 1.0);
          ${CODA}
        }`,
      side: THREE.DoubleSide,
    }));
    const razza = new THREE.Mesh(g, mat);
    razza.name = 'razza'; razza.frustumCulled = false; razza.scale.setScalar(9);
    gruppo.add(razza);
    const PASSO = 37.5;
    aggiornamenti.push((dt, t) => {
      const tt = t % PER, i = Math.floor(tt / PASSO), f = (tt - i * PASSO) / 30;
      razza.visible = f <= 1;
      if (!razza.visible) return;
      const verso = i % 2 ? 1 : -1, quale = i % 4;
      razza.position.set(verso * (-85 + 170 * f), 19 + quale * 2 + 2 * Math.sin(f * PI * 2.2), -76 - quale * 7);
      razza.rotation.set(0.07 * Math.sin(f * PI * 3), verso > 0 ? PI / 2 : -PI / 2, 0.1 * Math.sin(f * PI * 2));
    });
  }

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 3131, detriti: ['#ff6f91', '#2fe0c8', '#f1e4c8', '#8f8a80', '#a35cff', '#ffcc3a'], polvere: ['#e9dcc0', '#bff6ff'] },
  };
}

registraArena({
  id: 'abisso',
  nome: 'Abisso di Corallo',
  descrizione: 'Trenta metri sott’acqua, su un ripiano di sabbia chiara al bordo della barriera: pareti di coralli caldi ai lati, un arco di pietra antico con le rovine attorno, banchi di pesci, meduse che si accendono e, oltre il ciglio, le guglie e la città sommersa che si perdono nel blu.',
  coloreTema: '#2fe0c8',
}, costruisciAbisso);
