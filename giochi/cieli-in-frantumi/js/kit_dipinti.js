// Attrezzi per le arene DIPINTE (KIT_DIPINTI): fondali dipinti col codice (pittura.py di ogni arena) e montati in 2,5D.
// Il metodo è nato con le arene di Voidrise (Deserto, Foresta, Montagne): un cielo su cupola, livelli dipinti su archi di
// cilindro e piani a profondità diverse (i lontani si muovono poco, i vicini di più), il terreno in 3D con quota e colore
// dipinti, cose vicine in 3D dipinte allo stesso modo. Le animazioni (nuvole, sabbia, calore, raggi, nebbia, neve,
// foglie) girano negli shader. Le arene stanno nei loro moduli (js/arene_*.js) e importano KIT_DIPINTI da qui.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// camera di base (miniature): (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40. Il fondale sta da z ≈ -6 in giù.
// Geometria dei livelli (UGUALE a dipingi.py e ai pittura.py): archi verticali col centro in (x 0, z 14) e raggio R; la
// colonna u della texture va con l'angolo θ (0 = verso -z) con più pixel al centro: densità 1/(1+(θ/50°)^4) tra -110° e
// +110°; la riga v va con la quota tra y0 e y1. Cielo: u = yaw su 360°, v = elevazione tra -12° e 78°. Nuvole: fascia
// che si ripete ogni 120° di yaw, elevazione tra -2° e 46°.
//
// Le texture si caricano da file con caricatore(R, cartella): le THREE.Texture nascono subito e prendono l'immagine
// quando arriva; L.tutte() è la promessa che sono arrivate tutte (il costruttore di un'arena la restituisce come 'pronta').
import { THREE, casuale } from './stile.js';
import { KIT } from './arene.js';

const { GLSL_RUMORE, clamp } = KIT;
const CARTELLA = new URL('../assets/arene_voidrise2/', import.meta.url).href;   // relativa a questo file (vale anche da test/)
const PI = Math.PI;
const GR = PI / 180;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

// ---- Geometria condivisa con dipingi.py ----
const ZC = 14, TH_S = 50, TH_MAX = 110;
const CIELO_EL = [-12, 78], NUV_PERIODO = 120, NUV_EL = [-2, 46];
const QUOTA = [-4, 28];

// Vento a raffiche: 0…1, sale e scende in modo irregolare (in media una folata ogni 8 s, che dura 2-4 s).
function raffica(t) {
  const a = Math.sin(t * 0.75) * 0.6 + Math.sin(t * 1.7 + 1.3) * 0.35 + Math.sin(t * 0.31 + 4.0) * 0.45 + 0.1;
  return clamp(a, 0, 1) ** 1.5;
}

// u(θ) degli archi: integrale della densità, in tabella.
const U_TH = (() => {
  const n = 4001, th = new Float64Array(n), cum = new Float64Array(n);
  for (let i = 0; i < n; i++) th[i] = -TH_MAX + (2 * TH_MAX * i) / (n - 1);
  const f = (t) => 1 / (1 + (t / TH_S) ** 4);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + 0.5 * (f(th[i]) + f(th[i - 1])) * (th[i] - th[i - 1]);
  for (let i = 0; i < n; i++) cum[i] /= cum[n - 1];
  return { cum, n };
})();
function uDaTheta(gradi) {
  const { cum, n } = U_TH;
  const x = clamp(((gradi + TH_MAX) / (2 * TH_MAX)) * (n - 1), 0, n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  return cum[i] + (cum[i + 1] - cum[i]) * (x - i);
}

// =============================================================================================
// Caricamento delle texture dipinte
// =============================================================================================
function caricatore(R, cartella = CARTELLA) {
  const attese = [];
  const pronto = { value: 0 };
  function tex(nome, o = {}) {
    const t = R(new THREE.Texture());
    t.colorSpace = o.lineare ? THREE.NoColorSpace : THREE.SRGBColorSpace;      // lineare: tessere che moltiplicano
    t.wrapS = o.ripeti || o.ripetiX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = o.ripeti ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = o.anisotropia ?? 4;
    const img = new Image();
    img.decoding = 'async';
    attese.push(new Promise((ok) => {
      img.onload = () => { t.image = img; t.needsUpdate = true; ok(img); };
      img.onerror = () => { console.warn(`[arene] non trovo ${cartella + nome}`); ok(null); };
    }));
    img.src = cartella + nome;
    return t;
  }
  // tutte le immagini arrivate: si accendono i materiali (prima c'è un ripiego a tinta unita)
  const tutte = () => Promise.all(attese).then((r) => { pronto.value = 1; return r; });
  return { tex, tutte, pronto };
}

// Quota del terreno da una texture a 16 bit (rosso = byte alto, verde = byte basso): Float32Array n×n.
function leggiQuota(img, intervallo = QUOTA) {
  const n = img.width;
  const cv = document.createElement('canvas');
  cv.width = n; cv.height = img.height;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, n, img.height).data;
  const q = new Float32Array(n * img.height);
  for (let i = 0; i < q.length; i++) q[i] = intervallo[0] + ((d[i * 4] * 256 + d[i * 4 + 1]) / 65535) * (intervallo[1] - intervallo[0]);
  return { q, n, m: img.height };
}
// Carica la quota (Promise: { q, n, m } oppure null se manca il file).
function caricaQuota(nome, intervallo = QUOTA, cartella = CARTELLA) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(leggiQuota(img, intervallo));
    img.onerror = () => { console.warn(`[arene] non trovo ${cartella + nome}`); ok(null); };
    img.src = cartella + nome;
  });
}
// Quota bilineare nel punto (x, z) della regione [x0, x1] × [z0 (riga 0), z1]. Fuori dalla regione vale la quota del
// bordo più vicino; con 'sfuma' (metri) torna piano a 0 allontanandosi dal bordo (dune e muschio che finiscono).
function quotaIn(Q, reg, x, z, sfuma = 0) {
  if (!Q) return 0;
  const cx = clamp(x, reg[0], reg[1]), cz = clamp(z, reg[2], reg[3]);
  const fx = ((cx - reg[0]) / (reg[1] - reg[0])) * (Q.n - 1), fz = ((cz - reg[2]) / (reg[3] - reg[2])) * (Q.m - 1);
  const i = Math.min(Q.n - 2, Math.floor(fx)), j = Math.min(Q.m - 2, Math.floor(fz)), u = fx - i, v = fz - j;
  const a = Q.q[j * Q.n + i], b = Q.q[j * Q.n + i + 1], c = Q.q[(j + 1) * Q.n + i], d = Q.q[(j + 1) * Q.n + i + 1];
  const h = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  if (!sfuma) return h;
  const fuori = Math.hypot(x - cx, z - cz);
  return h * Math.exp(-fuori / sfuma);
}

// =============================================================================================
// Pezzi comuni
// =============================================================================================
// Rumore liscio in una texture 128×128 che si ripete (canali R, G, B: tre fBm diversi, 8 celle per lato): leggerlo costa
// un campione invece di una decina di calcoli per pixel (nebbie, mare di nuvole, sabbia e chiazze di sole sul terreno).
// È la stessa per tutte le arene e resta in memoria (64 KB): non passa dalla raccolta R.
let texRumore = null;
function texturaRumore() {
  if (texRumore) return texRumore;
  const n = 128, dati = new Uint8Array(n * n * 4);
  const rnd = casuale(20251202);
  for (let canale = 0; canale < 3; canale++) {
    const somma = new Float32Array(n * n);
    let peso = 0;
    for (const [celle, a] of [[8, 0.57], [16, 0.29], [32, 0.14]]) {
      const g = Float32Array.from({ length: celle * celle }, () => rnd());
      const passo = n / celle;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x / passo, fy = y / passo, i = Math.floor(fx), j = Math.floor(fy);
        let u = fx - i, v = fy - j;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const i1 = (i + 1) % celle, j1 = (j + 1) % celle;
        const p00 = g[j * celle + i], p10 = g[j * celle + i1], p01 = g[j1 * celle + i], p11 = g[j1 * celle + i1];
        somma[y * n + x] += a * (p00 + (p10 - p00) * u + (p01 - p00) * v + (p00 - p10 - p01 + p11) * u * v);
      }
      peso += a;
    }
    // contrasto come un rumore a un'ottava (media 0.5, scarto 0.2): le soglie degli shader restano quelle
    let m = 0, q = 0;
    for (let i = 0; i < n * n; i++) { somma[i] /= peso; m += somma[i]; }
    m /= n * n;
    for (let i = 0; i < n * n; i++) q += (somma[i] - m) ** 2;
    const s = Math.sqrt(q / (n * n)) + 1e-6;
    for (let i = 0; i < n * n; i++) dati[i * 4 + canale] = Math.round(clamp(0.5 + ((somma[i] - m) / s) * 0.2, 0, 1) * 255);
  }
  for (let i = 0; i < n * n; i++) dati[i * 4 + 3] = 255;
  const t = new THREE.DataTexture(dati, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  texRumore = t;
  return t;
}
// fbmT(p): come un fBm a tre ottave con una cella per unità (la texture ne ha 8 per lato).
const GLSL_FBM_T = /* glsl */`
  uniform sampler2D tRumore;
  float fbmT(vec2 p) { return texture2D(tRumore, p * 0.125).r; }
  float fbmT2(vec2 p) { return texture2D(tRumore, p * 0.125).g; }
  float rumT(vec2 p) { return texture2D(tRumore, p * 0.125).b; }`;

const GLSL_DITHER = /* glsl */`
  float ditherV2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }`;

// Cielo dipinto su una cupola che segue la camera (niente parallasse): la texture del cielo e la fascia delle nuvole,
// che scorre piano. Prima che arrivino le immagini: una sfumatura tra 'alto' e 'basso'.
function creaCielo(R, tCielo, tNuvole, tempo, pronto, o) {
  const geo = R(new THREE.SphereGeometry(400, 48, 24));
  const mat = R(new THREE.ShaderMaterial({
    defines: tNuvole ? { NUVOLE: 1 } : {},
    uniforms: {
      tCielo: { value: tCielo }, tNuvole: { value: tNuvole }, uTempo: tempo, uPronto: pronto,
      uVel: { value: o.velNuvole ?? 0.001 }, uAlto: { value: new THREE.Color(o.alto) }, uBasso: { value: new THREE.Color(o.basso) },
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
      uniform float uTempo, uVel, uPronto;
      uniform vec3 uAlto, uBasso;
      varying vec3 vDir;
      ${GLSL_DITHER}
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 c = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (el - (${CIELO_EL[0].toFixed(1)})) / ${(CIELO_EL[1] - CIELO_EL[0]).toFixed(1)})).rgb;
        #ifdef NUVOLE
          float vn = (el - (${NUV_EL[0].toFixed(1)})) / ${(NUV_EL[1] - NUV_EL[0]).toFixed(1)};
          if (vn > 0.0 && vn < 1.0) {
            vec4 n = texture2D(tNuvole, vec2(degrees(yaw) / ${NUV_PERIODO.toFixed(1)} + uTempo * uVel, vn));
            c = mix(c, n.rgb, n.a);
          }
        #endif
        c = mix(mix(uBasso, uAlto, smoothstep(-5.0, 40.0, el)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cielo-dipinto';
  m.renderOrder = -1000;
  m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => {
    m.position.copy(cam.position);
    if (m.parent) m.parent.worldToLocal(m.position);
    m.updateMatrixWorld();
  };
  return m;
}

// Materiale dei livelli dipinti (archi e piani). opz.tremolio [forza, q0, q1, frequenza]: aria che tremola sopra la
// sabbia calda vicino alla base del livello (sotto la quota q0…q1); opz.ondeggia [forza, quota, velocità, scala]: sopra
// la quota (chiome e rami) il disegno ondeggia piano nel vento.
function materialeDipinto(R, mappa, tempo, pronto, o = {}) {
  const defines = {};
  if (o.tremolio) defines.TREMOLIO = 1;
  if (o.ondeggia) defines.ONDEGGIA = 1;
  return R(new THREE.ShaderMaterial({
    defines,
    uniforms: {
      tMappa: { value: mappa }, uTempo: tempo, uPronto: pronto,
      uTremolio: { value: new THREE.Vector4(...(o.tremolio ?? [0, 0, 0, 0])) },     // forza, q0, q1, frequenza
      uOndeggia: { value: new THREE.Vector4(...(o.ondeggia ?? [0, 0, 0, 0])) },     // forza, quota da cui parte, velocità, scala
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
      void main() {
        vec2 uv = vUv;
        #ifdef TREMOLIO
          float k = 1.0 - smoothstep(uTremolio.y, uTremolio.z, vMondo.y);
          float ond = sin(uTempo * 6.3 + vMondo.y * uTremolio.w + sin(vMondo.x * 0.11 + uTempo * 1.3) * 2.0)
                    + 0.5 * sin(uTempo * 9.7 - vMondo.y * uTremolio.w * 1.9 + vMondo.x * 0.05);
          uv.x += ond * uTremolio.x * k;
          uv.y += sin(uTempo * 4.1 + vMondo.x * 0.21) * uTremolio.x * 0.6 * k;
        #endif
        #ifdef ONDEGGIA
          float h = smoothstep(uOndeggia.y, uOndeggia.y + 8.0, vMondo.y);
          uv.x += (sin(uTempo * uOndeggia.z + vMondo.y * uOndeggia.w + vMondo.x * 0.07) * 0.7
                 + sin(uTempo * uOndeggia.z * 2.3 + vMondo.x * 0.31) * 0.3) * uOndeggia.x * h;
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

// Livello su un arco di cilindro (centro in x 0, z ZC): r raggio, y0..y1 quote.
function creaArco(R, mappa, tempo, pronto, o) {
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

// Livello su un rettangolo verticale a z fissa (x0..x1, y0..y1).
function creaPiano(R, mappa, tempo, pronto, o) {
  const geo = R(new THREE.PlaneGeometry(o.x1 - o.x0, o.y1 - o.y0, 1, 1));
  geo.translate((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, o.z);
  const m = new THREE.Mesh(geo, materialeDipinto(R, mappa, tempo, pronto, o));
  m.name = o.nome; m.renderOrder = o.ordine; m.frustumCulled = false;
  return m;
}

// Fascia che scorre (banchi di nuvole tra le valli): arco con la u lineare nell'angolo che si ripete ogni 'periodo'
// gradi e scorre di 'vel' periodi al secondo; il bordo in alto respira un poco.
function creaFascia(R, mappa, tempo, pronto, o) {
  const n = o.segmenti ?? 96;
  const pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= n; i++) {
    const th = -TH_MAX + (2 * TH_MAX * i) / n, u = (th + TH_MAX) / o.periodo;
    const x = Math.sin(th * GR) * o.r, z = ZC - Math.cos(th * GR) * o.r;
    pos.set([x, o.y0, z, x, o.y1, z], i * 6);
    uv.set([u, 0, u, 1], i * 4);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tMappa: { value: mappa }, uTempo: tempo, uPronto: pronto, uVel: { value: o.vel ?? 0.003 }, uOpacita: { value: o.opacita ?? 1 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tMappa; uniform float uTempo, uPronto, uVel, uOpacita;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(vUv.x + uTempo * uVel, vUv.y);
        uv.y += sin(vUv.x * 18.0 + uTempo * 0.25) * 0.012 + sin(vUv.x * 41.0 - uTempo * 0.4) * 0.006;
        vec4 t = texture2D(tMappa, uv);
        float a = t.a * uPronto * uOpacita * smoothstep(0.0, 0.04, vUv.y);
        if (a < 0.003) discard;
        gl_FragColor = vec4(t.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = o.nome; m.renderOrder = o.ordine; m.frustumCulled = false;
  return m;
}

// Terreno 3D: griglia «a ventaglio» (righe più fitte vicino), quota dalla texture quando arriva, colore dipinto
// (regione reg = [x0, x1, z0 lontano, z1 vicino]) × tessera di dettaglio, foschia verso il colore dell'orizzonte preso
// dal cielo stesso (così il terreno sfuma nel fondale senza taglio). fx: GLSL in più sul colore (effetti animati).
function creaSuolo(R, o, tempo, pronto) {
  const nx = o.nx ?? 150, nz = o.nz ?? 120, zA = o.zA ?? 40, zB = o.zB ?? -540;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  for (let j = 0; j <= nz; j++) {
    const z = zA + (zB - zA) * Math.pow(j / nz, 1.9);
    const W = 46 + 1.25 * (zA - z);
    for (let i = 0; i <= nx; i++) pos.set([-W + (2 * W * i) / nx, 0, z], (j * (nx + 1) + i) * 3);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const reg = o.reg;
  const uni = {
    tColore: { value: o.colore }, tDettaglio: { value: o.dettaglio }, tCielo: { value: o.cielo },
    uTempo: tempo, uPronto: pronto,
    uReg: { value: new THREE.Vector4(...reg) },
    uDett: { value: new THREE.Vector4(o.periodo ?? 8, o.dettaglioDa ?? 20, o.dettaglioA ?? 70, o.forzaDettaglio ?? 1) },
    uFoschia: { value: new THREE.Vector4(...(o.foschia ?? [20, 200, 0.95, 0.5])) },   // da, scala, massimo, elevazione del colore
    uRipiego: { value: new THREE.Color(o.ripiego ?? '#888888') },
    tRumore: { value: texturaRumore() },
    ...(o.uniformi ?? {}),
  };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec3 vMondo;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tColore, tDettaglio, tCielo;
      uniform float uTempo, uPronto;
      uniform vec4 uReg, uDett, uFoschia;
      uniform vec3 uRipiego;
      ${o.uniformiGLSL ?? ''}
      varying vec3 vMondo;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      void main() {
        vec2 uvc = vec2((vMondo.x - uReg.x) / (uReg.y - uReg.x), 1.0 - (vMondo.z - uReg.z) / (uReg.w - uReg.z));
        vec3 c = texture2D(tColore, uvc).rgb;
        float dist = length(vMondo - cameraPosition);
        vec3 det = texture2D(tDettaglio, vMondo.xz / uDett.x).rgb * 2.0;
        c *= mix(vec3(1.0), det, uDett.w * (1.0 - smoothstep(uDett.y, uDett.z, dist)));
        ${o.fx ?? ''}
        vec3 dv = normalize(vMondo - cameraPosition);
        float yaw = atan(dv.x, -dv.z);
        vec3 orizz = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (uFoschia.w - (${CIELO_EL[0].toFixed(1)})) / ${(CIELO_EL[1] - CIELO_EL[0]).toFixed(1)})).rgb;
        float f = (1.0 - exp(-max(dist - uFoschia.x, 0.0) / uFoschia.y)) * uFoschia.z;
        c = mix(c, orizz, f);
        c = mix(uRipiego, c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'terreno';
  m.frustumCulled = false;
  m.userData.uni = uni;
  // quando arriva la quota: sposta i vertici (fuori dalla regione dipinta tiene il bordo, o torna a 0 con sfumaQuota)
  m.userData.applicaQuota = (Q) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, quotaIn(Q, reg, p.getX(i), p.getZ(i), o.sfumaQuota ?? 0));
    p.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  return m;
}

// ---------------------------------------------------------------------------------------------
// Particelle animate tutte nello shader (sabbia, neve, lucciole, pulviscolo): un quadratino per istanza.
// Ogni particella ha un seme (posto nella scatola, velocità); il vento la sposta di 'uSposta' (integrato in JS, così le
// raffiche accelerano senza scatti) e lo shader la riavvolge nella scatola, sfumandola ai bordi.
// forma 0: disco morbido, allungato lungo il vento se allunga > 0; forma 1: bagliore col nucleo (lucciole).
// ---------------------------------------------------------------------------------------------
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
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSposta: { value: new THREE.Vector3() }, uRaffica: { value: 0 }, uOpacita: { value: o.opacita ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVento: { value: new THREE.Vector3(...(o.vento ?? [1, 0, 0])).normalize() },
    uAllunga: { value: o.allunga ?? 0 }, uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) },
    uLampeggio: { value: o.lampeggio ?? 0 },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
  }]);
  uni.uTempo = o.tempo;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec4 aSeme;
      uniform float uTempo, uRaffica, uAllunga, uOpacita, uLampeggio;
      uniform vec3 uSposta, uMin, uTaglia, uVento, uOscilla;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        vec3 p = uMin + aSeme.xyz * uTaglia + uSposta * (0.65 + 0.7 * aSeme.w);
        p += uOscilla * vec3(sin(uTempo * 0.9 + f), sin(uTempo * 1.3 + f * 1.7), sin(uTempo * 0.7 + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        vec3 b = smoothstep(vec3(0.0), vec3(0.08), q) * (1.0 - smoothstep(vec3(0.92), vec3(1.0), q));
        float alfa = b.x * b.y * b.z * uOpacita * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        if (uLampeggio > 0.0) alfa *= smoothstep(0.1, 0.9, sin(uTempo * uLampeggio * (0.6 + aSeme.y) + f));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec2 dir = vec2(1.0, 0.0);
        vec3 dv = (modelViewMatrix * vec4(uVento, 0.0)).xyz;
        if (uAllunga > 0.0 && length(dv.xy) > 0.001) dir = normalize(dv.xy);
        float lung = 1.0 + uAllunga * (0.25 + uRaffica);
        mvPosition.xy += dir * position.x * s * lung + vec2(-dir.y, dir.x) * position.y * s;
        vAlfa = alfa;
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        #if FORMA == 1
          float a = pow(max(0.0, 1.0 - d), 1.8) * 0.7 + (1.0 - smoothstep(0.14, 0.28, d));
        #else
          float a = 1.0 - smoothstep(0.4, 1.0, d);
        #endif
        a *= vAlfa;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uColore, uColore2, vMisto), min(a, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
    blending: o.additivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.ordine ?? 2;
  mesh.name = o.nome ?? 'particelle';
  mesh.userData.u = uni;
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Veli che scorrono (nebbia, sabbia sollevata): banchi verticali con la cima ondulata, tutti in una geometria.
// strati: { x, y, z, w, h, colore, alfa, vel, scala, seme, ry, basso (sfumatura in fondo), cima (altezza della cima) }.
// uForza moltiplica l'alfa (per le folate).
// ---------------------------------------------------------------------------------------------
function creaVeli(R, strati, tempo, nome = 'nebbia', o = {}) {
  const pos = [], uv = [], dati = [], dati2 = [], col = [], idx = [];
  const ordinati = [...strati].sort((a, b) => a.z - b.z);
  for (const s of ordinati) {
    const b = pos.length / 3;
    const ry = s.ry ?? 0, cx = Math.cos(ry), sx = Math.sin(ry);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * s.w;
      pos.push(s.x + lx * cx, s.y + v * s.h, s.z - lx * sx);
      uv.push(u, v);
      dati.push(s.alfa, s.vel, s.scala ?? 0.05, s.seme ?? 0);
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
  const uni = { uTempo: tempo, uForza: { value: 1 }, uSposta: { value: 0 }, tRumore: { value: texturaRumore() } };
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
      uniform float uTempo, uForza, uSposta;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      ${GLSL_FBM_T}
      void main() {
        float x = (vX - uSposta) * vDati.z + uTempo * vDati.y + vDati.w * 17.0;
        float cima = vDati2.y + 0.3 * (fbmT(vec2(x * 0.55, vDati.w * 3.1 + uTempo * 0.02)) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.32, cima + 0.04, vUv.y);
        a *= 0.5 + 0.5 * fbmT2(vec2(x * 1.6, vUv.y * 2.4 - uTempo * 0.03 + vDati.w));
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
  m.name = nome;
  m.renderOrder = o.ordine ?? 1;
  m.frustumCulled = false;
  m.userData.u = uni;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Sassi e massi vicini «dipinti»: niente toon, la luce del fondale fatta nello shader (lato verso il sole caldo,
// controluce sul bordo, cielo sopra, rimbalzo sotto), strati e macchie, foschia con la distanza. InstancedMesh.
// ---------------------------------------------------------------------------------------------
// Unisce i vertici uguali (le geometrie a icosaedro di three non sono indicizzate): normali lisce, senza faccette.
function unisciVertici(geo) {
  const p = geo.attributes.position, mappa = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let j = mappa.get(k);
    if (j === undefined) { j = pos.length / 3; mappa.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  geo.dispose();
  return g;
}

// Masso scolpito: una palla un poco bozzata tagliata da qualche piano (facce larghe e spigoli vivi ma con le normali
// lisce: la luce scivola morbida sulle facce come nei massi dipinti), il sopra spianato, il fondo interrato.
function geometriaMasso(seme, dettaglio = 3, schiaccia = 0.62, tagli = 11) {
  const g = unisciVertici(new THREE.IcosahedronGeometry(1, dettaglio));
  const p = g.attributes.position;
  const rnd = casuale(seme);
  const piani = Array.from({ length: tagli }, () => [new THREE.Vector3(rnd() - 0.5, (rnd() - 0.35) * 1.1, rnd() - 0.5).normalize(), 0.52 + rnd() * 0.3]);
  piani.push([new THREE.Vector3((rnd() - 0.5) * 1.1, 1, (rnd() - 0.5) * 1.1).normalize(), 0.6 + rnd() * 0.15]);
  const bozzi = Array.from({ length: 5 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() * 0.6, rnd() - 0.5).normalize(), 0.15 + rnd() * 0.2]);
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    let k = 1 + 0.06 * Math.sin(_p.x * 5 + _p.y * 3) + 0.05 * Math.sin(_p.z * 7 - _p.y * 4);
    for (const [d, a] of bozzi) k += a * Math.max(0, _p.dot(d)) ** 4;
    _p.multiplyScalar(k);
    for (let k = 0; k < 2; k++) for (const [n, d] of piani) { const e = _p.dot(n) - d; if (e > 0) _p.addScaledVector(n, -e); }
    // facce non perfettamente piane (niente «scatola»)
    _p.multiplyScalar(1 + 0.07 * Math.sin(_p.x * 3.1 + _p.z * 2.3 + seme) + 0.05 * Math.sin(_p.y * 4.7 - _p.x * 2.9) + 0.03 * Math.sin(_p.z * 9.1 + _p.y * 7.3));
    p.setXYZ(i, _p.x, Math.max(-0.3, _p.y * schiaccia), _p.z);
  }
  g.computeVertexNormals();
  return g;
}

// Roccia scura a guglie (come le rocce in primo piano del dipinto delle montagne): una punta alta e storta, altre più
// basse attorno, tutte su uno zoccolo largo; facce nette (una normale per faccia), niente sopra piatto. Alta circa 1,
// larga circa 2. Lo spostamento dei vertici dipende solo dalla loro posizione, così le cuciture non si aprono.
function geometriaGuglie(seme) {
  const rnd = casuale(seme);
  const rum = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seme * 1.618) * 43758.5453; return s - Math.floor(s); };
  const parti = [];
  const parte = (r, alta, lati, piani, cx, cz, incl, ruvido) => {
    const g = new THREE.ConeGeometry(r, alta, lati, piani, true);
    const p = g.attributes.position;
    const ix = Math.cos(incl[0]) * incl[1], iz = Math.sin(incl[0]) * incl[1];
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = (y + alta / 2) / alta;                                    // 0 alla base, 1 in punta
      const j = 1 + (rum(x, y, z) - 0.5) * ruvido * (1 - 0.4 * f);
      const dy = (rum(z + 3.1, x - 1.7, y) - 0.5) * 0.14 * alta * (1 - f);
      x = x * j + ix * f * f; z = z * j + iz * f * f;
      p.setXYZ(i, x, y + alta / 2 + dy, z);
    }
    g.rotateY(rnd() * PI * 2);
    g.translate(cx, 0, cz);
    parti.push(g.toNonIndexed());
    g.dispose();
  };
  parte(1.05, 0.34, 8, 2, 0, 0, [rnd() * PI * 2, 0.08], 0.4);                      // zoccolo
  parte(0.78, 1.0, 7, 4, (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.2, [rnd() * PI * 2, 0.1 + rnd() * 0.08], 0.38);     // punta alta
  const n = 2 + Math.floor(rnd() * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * PI * 2 + rnd() * 1.2, d = 0.42 + rnd() * 0.25;
    parte(0.42 + rnd() * 0.22, 0.4 + rnd() * 0.32, 6, 3, Math.cos(a) * d, Math.sin(a) * d, [a, 0.05 + rnd() * 0.1], 0.4);
  }
  const pos = [];
  for (const g of parti) { pos.push(...g.attributes.position.array); g.dispose(); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

function materialeMasso(R, o) {
  return R(new THREE.ShaderMaterial({
    uniforms: {
      uSole: { value: new THREE.Vector3(...o.sole).normalize() },
      uOmbra: { value: new THREE.Color(o.ombra) }, uLuce: { value: new THREE.Color(o.luce) }, uBordo: { value: new THREE.Color(o.bordo) },
      uCielo: { value: new THREE.Color(o.cielo) }, uRimbalzo: { value: new THREE.Color(o.rimbalzo) },
      uFoschia: { value: new THREE.Color(o.foschia) }, uFoschiaDa: { value: new THREE.Vector2(...(o.foschiaDa ?? [30, 260])) },
      uStrati: { value: o.strati ?? 0 }, uSopra: { value: new THREE.Color(o.sopra ?? o.cielo) }, uForzaSopra: { value: o.forzaSopra ?? 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vN, vMondo, vLoc;
      varying vec3 vTinta;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        vLoc = position;
        // normale con la scala dell'istanza fatta bene (rotazione × scala: si divide per la scala al quadrato), così i
        // massi allungati o schiacciati non prendono la luce come se fossero più piatti o più ritti di quel che sono
        mat3 mi = mat3(instanceMatrix);
        vec3 ni = mi * (normal / vec3(dot(mi[0], mi[0]), dot(mi[1], mi[1]), dot(mi[2], mi[2])));
        vN = normalize(mat3(modelMatrix) * ni);
        #ifdef USE_INSTANCING_COLOR
          vTinta = instanceColor;
        #else
          vTinta = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSole, uOmbra, uLuce, uBordo, uCielo, uRimbalzo, uFoschia, uSopra;
      uniform vec2 uFoschiaDa;
      uniform float uStrati, uForzaSopra;
      varying vec3 vN, vMondo, vLoc, vTinta;
      ${GLSL_RUMORE}
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vMondo);
        float macchie = rumore(vLoc.xz * 3.1 + vLoc.y * 1.7) * 0.6 + rumore(vLoc.xy * 7.3) * 0.4;
        float nl = dot(n, uSole) + (macchie - 0.5) * 0.35;
        vec3 c = mix(uOmbra, uLuce, smoothstep(-0.05, 0.45, nl)) * vTinta;
        c = mix(c, uCielo * vTinta, smoothstep(0.35, 1.0, n.y) * 0.45);
        c = mix(c, uRimbalzo, smoothstep(-0.2, -0.8, n.y) * 0.45);
        c = mix(c, uSopra, smoothstep(0.55, 0.8, n.y + (macchie - 0.5) * 0.4) * uForzaSopra);
        if (uStrati > 0.0) c *= 0.93 + 0.07 * smoothstep(0.2, 0.8, sin(vMondo.y * uStrati + rumore(vMondo.xz * 0.8) * 3.0));
        // controluce solo sui fianchi verso il sole: sulle facce di sopra, viste di sbieco, faceva sembrare i massi
        // pagnotte glassate
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(-0.2, 0.5, dot(n, uSole)) * (1.0 - smoothstep(0.5, 0.9, n.y));
        c = mix(c, uBordo, clamp(rim * 1.4, 0.0, 1.0));
        float dist = length(vMondo - cameraPosition);
        c = mix(c, uFoschia, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * 0.9);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
}

// =============================================================================================
// Attrezzi per alberi, rocce e uccelli dipinti (li usano le arene che importano KIT_DIPINTI)
// =============================================================================================

// Tronco caduto e ceppi: un tubo storto con la corteccia «dipinta» nello shader (striature lungo il tronco, muschio
// sopra, filo caldo dal lato del sole, foschia).
function geometriaTronco(punti, raggio, lati = 14, anelli = 24) {
  const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curva, anelli, 1, lati, false);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i), k = raggio(t, uv.getY(i));
    curva.getPointAt(Math.min(1, t), c);
    _p.fromBufferAttribute(p, i).sub(c).multiplyScalar(k).add(c);
    p.setXYZ(i, _p.x, _p.y, _p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function materialeCorteccia(R, o) {
  return R(new THREE.ShaderMaterial({
    uniforms: {
      uSole: { value: new THREE.Vector3(...o.sole).normalize() }, uScuro: { value: new THREE.Color(o.scuro) }, uChiaro: { value: new THREE.Color(o.chiaro) },
      uBordo: { value: new THREE.Color(o.bordo) }, uMuschio: { value: new THREE.Color(o.muschio) }, uFoschia: { value: new THREE.Color(o.foschia) },
      uFoschiaDa: { value: new THREE.Vector2(...(o.foschiaDa ?? [20, 120])) },
    },
    vertexShader: /* glsl */`
      varying vec3 vN, vMondo; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSole, uScuro, uChiaro, uBordo, uMuschio, uFoschia;
      uniform vec2 uFoschiaDa;
      varying vec3 vN, vMondo; varying vec2 vUv;
      ${GLSL_RUMORE}
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vMondo);
        float strie = rumore(vec2(vUv.y * 40.0, vUv.x * 3.0)) * 0.6 + rumore(vec2(vUv.y * 90.0, vUv.x * 8.0)) * 0.4;
        vec3 c = mix(uScuro, uChiaro, smoothstep(0.35, 0.75, strie) * 0.6 + smoothstep(0.0, 0.9, n.y) * 0.25);
        float muschio = smoothstep(0.35, 0.75, n.y + (rumore(vMondo.xz * 1.7) - 0.5) * 0.5);
        c = mix(c, uMuschio, muschio * 0.8);
        float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5) * smoothstep(-0.3, 0.6, dot(n, uSole));
        c = mix(c, uBordo, clamp(rim * 1.2, 0.0, 1.0) * 0.8);
        c = mix(c, uFoschia, smoothstep(uFoschiaDa.x, uFoschiaDa.y, length(vMondo - cameraPosition)) * 0.85);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
}

// Felci: fronde ad arco (striscia di quattro tratti) che ondeggiano; colore e luce nello shader.
function geometriaFelce() {
  const pos = [], cuv = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + (k % 2) * 0.2;
    for (let j = 0; j < 5; j++) {
      const t0 = j / 5, t1 = (j + 1) / 5;
      const pt = (t) => [Math.cos(a) * t * 1.2, Math.sin(t * PI * 0.7) * 0.75 - t * t * 0.2, Math.sin(a) * t * 1.2];
      const [ax, ay, az] = pt(t0), [bx, by, bz] = pt(t1);
      const w0 = 0.2 * Math.sin(t0 * PI * 0.92 + 0.12), w1 = 0.2 * Math.sin(t1 * PI * 0.92 + 0.12);
      const lx = -Math.sin(a), lz = Math.cos(a);
      pos.push(ax - lx * w0, ay, az - lz * w0, bx - lx * w1, by, bz - lz * w1, bx + lx * w1, by, bz + lz * w1,
        ax - lx * w0, ay, az - lz * w0, bx + lx * w1, by, bz + lz * w1, ax + lx * w0, ay, az + lz * w0);
      for (const t of [t0, t1, t1, t0, t1, t0]) cuv.push(t);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(cuv, 1));
  return g;
}


// Uccelli lontani: sagome ad ali lunghe che girano larghe sulla valle, planano e ogni tanto battono le ali.
function creaUccelli(R, rnd, n, colore) {
  const ala = [0, 0.05, 0, -0.55, 0.22, 0, -0.55, 0.1, 0, 0, 0.05, 0, -0.55, 0.1, 0, 0, -0.07, 0, -0.55, 0.22, 0, -1.25, -0.02, 0, -0.55, 0.1, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const mesh = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: colore, side: THREE.DoubleSide, fog: false })), n));
  mesh.name = 'uccelli'; mesh.frustumCulled = false; mesh.renderOrder = 2;
  const dati = [];
  for (let i = 0; i < n; i++) {
    dati.push({
      cx: (rnd() - 0.5) * 120, cy: 4 + rnd() * 16, cz: -70 - rnd() * 80, r: 12 + rnd() * 20,
      w: (0.07 + rnd() * 0.07) * (rnd() < 0.5 ? -1 : 1), fase: rnd() * PI * 2, battito: 6 + rnd() * 2, dim: 1.1 + rnd() * 0.6,
    });
  }
  mesh.userData.aggiorna = (t) => {
    for (let i = 0; i < n; i++) {
      const d = dati[i];
      const a = d.fase + d.w * t;
      const plana = Math.sin(t * 0.37 + d.fase * 3) > -0.35;
      const ali = plana ? 0.55 + 0.1 * Math.sin(t * 1.3 + d.fase) : Math.sin(t * d.battito + d.fase);
      _p.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(t * 0.5 + d.fase) * 1.2, d.cz + Math.sin(a) * d.r * 0.5);
      _q.setFromAxisAngle(_s.set(0, 0, 1), Math.sin(a) * 0.3 * Math.sign(d.w));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim, d.dim * ali, d.dim)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// =============================================================================================
// Attrezzi per altre arene dipinte allo stesso modo (stesse convenzioni di geometria di dipingi.py: archi col centro
// in (0, ZC), u(θ) con uDaTheta, cielo e nuvole con CIELO_EL / NUV_EL / NUV_PERIODO). caricatore(R, cartella) e
// caricaQuota(nome, intervallo, cartella) prendono la cartella delle immagini dell'altra arena.
// =============================================================================================
export const KIT_DIPINTI = {
  caricatore, caricaQuota, leggiQuota, quotaIn, uDaTheta, raffica, texturaRumore, GLSL_FBM_T, GLSL_DITHER,
  creaCielo, materialeDipinto, creaArco, creaPiano, creaFascia, creaSuolo, creaParticelle, creaVeli,
  unisciVertici, geometriaMasso, geometriaGuglie, materialeMasso, geometriaTronco, materialeCorteccia, geometriaFelce, creaUccelli,
  ZC, TH_S, TH_MAX, CIELO_EL, NUV_PERIODO, NUV_EL, QUOTA,
};
