// Arene di Voidrise per «Cieli in frantumi», seconda parte: Deserto, Foresta e Montagne come FONDALI DIPINTI.
// Le miniature dei menu di Voidrise (assets/arene_voidrise/arena_*.webp) sono dipinti anime morbidi: qui li rifacciamo
// grandi, dipinti col codice (assets/arene_voidrise2/dipingi.py: rumore, sagome, luce di controluce, foschia a strati,
// pennellate) e montati in 2,5D: un cielo su cupola, livelli su archi di cilindro e piani a profondità diverse (i lontani
// si muovono poco, i vicini di più), il terreno in 3D con quota e colore dipinti, poche cose vicine in 3D dipinte allo
// stesso modo. Le animazioni (nuvole, sabbia, calore, raggi, nebbia, neve, foglie) girano negli shader.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// camera di base (miniature): (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40. Il fondale sta da z ≈ -6 in giù.
// Geometria dei livelli (UGUALE a dipingi.py): archi verticali col centro in (x 0, z 14) e raggio R; la colonna u della
// texture va con l'angolo θ (0 = verso -z) con più pixel al centro: densità 1/(1+(θ/50°)^4) tra -110° e +110°;
// la riga v va con la quota tra y0 e y1. Cielo: u = yaw su 360°, v = elevazione tra -12° e 78°. Nuvole: fascia che
// si ripete ogni 120° di yaw, elevazione tra -2° e 46°.
//
// Le texture si caricano da file (percorsi relativi alla pagina: assets/arene_voidrise2/...): le THREE.Texture nascono
// subito e prendono l'immagine quando arriva. Il costruttore restituisce 'pronta' (promessa: tutte le immagini sono
// arrivate e il terreno ha la sua quota); la stessa promessa è anche in gruppo.userData.pronta.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';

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
// Arena — Deserto: «Dune dell'Arco Rosso»
// Tramonto viola e pesca, il sole basso dietro la scena un poco a sinistra (controluce): montagne frastagliate a
// sinistra, cime chiare e lontane al centro, l'arco di arenaria a destra, dune con le increspature.
// Animazioni: sabbia portata dal vento a folate (strisce sulle dune, granelli, sbuffi e veli di sabbia), aria che
// tremola sull'orizzonte (montagne lontane e piedi dell'arco), nuvole lente.
// =============================================================================================
const DS = {
  lontano: { r: 330, y0: -6, y1: 70 },
  arco: { z: -80, x0: -2.4, x1: 74.1, y0: -8, y1: 38.1 },
  suolo: [-130, 130, -210, 40],
};

function costruisciDeserto(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-deserto';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });
  const L = caricatore(R);

  // Luci per i lottatori: il sole basso e caldo davanti a sinistra (si leggono bene), un controluce arancio dal sole
  // vero (dietro), cielo viola sopra e sabbia calda sotto.
  const luce = new THREE.DirectionalLight('#ffc9a6', 2.2);
  luce.position.set(-8, 6, 12);
  const contro = new THREE.DirectionalLight('#ff9e70', 1.0);
  contro.position.set(-3, 2.5, -12);
  const emisfero = new THREE.HemisphereLight('#a993c6', '#c98a6c', 1.15);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#d79c8c', 90, 520);

  const tCielo = L.tex('deserto_cielo.webp', { ripetiX: true });
  const tNuvole = L.tex('deserto_nuvole.webp', { ripetiX: true });
  gruppo.add(creaCielo(R, tCielo, tNuvole, tempo, L.pronto, { alto: '#5d566e', basso: '#d8a08e', velNuvole: 0.0011 }));

  // Montagne lontane: arco a 330 m; l'aria calda le fa tremolare vicino alla base.
  gruppo.add(creaArco(R, L.tex('deserto_lontano.webp'), tempo, L.pronto, {
    ...DS.lontano, nome: 'montagne-lontane', ordine: -900, tremolio: [0.0009, 0.5, 12, 1.4],
  }));
  // L'arco di arenaria: un piano a z = -80 (si sposta più delle montagne quando la camera si muove).
  gruppo.add(creaPiano(R, L.tex('deserto_arco.webp'), tempo, L.pronto, {
    ...DS.arco, nome: 'arco-di-roccia', ordine: -800, tremolio: [0.0011, -2, 5, 2.2],
  }));

  // ---- Terreno: dune dipinte (quota e colore da dipingi.py) con le folate di sabbia nello shader ----
  const vento = { sposta: 0, forza: 0 };
  const suolo = creaSuolo(R, {
    reg: DS.suolo, colore: L.tex('deserto_suolo.webp'), dettaglio: L.tex('deserto_sabbia.webp', { ripeti: true, lineare: true, anisotropia: 8 }), cielo: tCielo,
    periodo: 9, dettaglioDa: 18, dettaglioA: 90, foschia: [30, 230, 0.97, 0.4], ripiego: '#d4927a', sfumaQuota: 30,
    uniformi: { uSposta: { value: 0 }, uRaffica: { value: 0 }, uColSabbia: { value: new THREE.Color('#ffe2c6') } },
    uniformiGLSL: 'uniform float uSposta, uRaffica; uniform vec3 uColSabbia;',
    // sabbia portata dal vento: strisce chiare che corrono sulle dune, più forti nelle folate e vicino alla camera
    fx: /* glsl */`
      {
        float vicino = 1.0 - smoothstep(25.0, 110.0, dist);
        vec2 q = vec2((vMondo.x - uSposta) * 0.07, vMondo.z * 0.5 + uTempo * 0.1);
        float filo = rumT(q) * 0.65 + rumT(q * 2.3 + 4.1) * 0.35;
        float w = 0.02 + dist * 0.0006;
        float striscia = smoothstep(0.6 - w, 0.6 + w, filo);
        float folata = smoothstep(0.35, 0.7, fbmT2(vec2((vMondo.x - uSposta * 1.15) * 0.02, vMondo.z * 0.06 + 7.0)));
        c = mix(c, uColSabbia, striscia * folata * vicino * (0.15 + 0.55 * uRaffica));
        // controluce: la sabbia verso il sole luccica appena
        vec3 dv0 = normalize(vMondo - cameraPosition);
        float sole = pow(max(dot(dv0, normalize(vec3(-0.08, 0.0, -1.0))), 0.0), 40.0);
        c += vec3(1.0, 0.75, 0.55) * sole * 0.12 * smoothstep(40.0, 160.0, dist);
      }`,
  }, tempo, L.pronto);
  gruppo.add(suolo);
  aggiornamenti.push(() => { suolo.userData.uni.uSposta.value = vento.sposta; suolo.userData.uni.uRaffica.value = vento.forza; });

  // ---- Massi di arenaria ai lati della piana (mai sulla zona di lotta): scuri, col filo arancio dal sole ----
  const massi = [];
  {
    const rnd = casuale(3307);
    const posti = [[-17, -7, 1.6], [-21, -12, 2.4], [-15.5, -15, 1.3], [18, -8, 1.9], [23, -14, 2.8], [16, -17, 1.4], [-26, 3, 1.2], [27, 5, 1.4],
      [-32, -22, 3.2], [35, -26, 3.0], [-9, -34, 1.6], [12, -40, 2.2], [-44, -40, 4.0], [48, -48, 3.6], [4, -58, 2.6], [-24, -62, 3.2],
      // massi crollati ai piedi dell'arco
      [8, -66, 3.4], [14, -70, 2.2], [22, -64, 2.8], [-3, -72, 2.0], [40, -70, 3.0], [58, -74, 3.6], [30, -58, 1.6]];
    const lista = posti.map(([x, z, s]) => ({ x, z, s, ry: rnd() * PI * 2, sx: 1 + rnd() * 0.5, sy: 0.8 + rnd() * 0.5, tinta: ['#ffffff', '#f4e4e8', '#ead8d4'][Math.floor(rnd() * 3)] }));
    const geo = R(geometriaMasso(11, 3, 0.7));
    const mat = materialeMasso(R, {
      sole: [-0.75, 0.35, -0.55], ombra: '#3b2c37', luce: '#7c4a43', bordo: '#ff9a62', cielo: '#5d4a5e', rimbalzo: '#8f5a4f',
      sopra: '#a8705e', forzaSopra: 0.12, foschia: '#d39a8c', foschiaDa: [45, 280], strati: 6.0,
    });
    const im = R(new THREE.InstancedMesh(geo, mat, lista.length));
    im.name = 'massi'; im.frustumCulled = false;
    lista.forEach((o, i) => im.setColorAt(i, _c.set(o.tinta)));
    const posa = (Q) => {
      lista.forEach((o, i) => {
        const y = quotaIn(Q, DS.suolo, o.x, o.z) - o.s * 0.18;
        im.setMatrixAt(i, _m.compose(_p.set(o.x, y, o.z), _q.setFromAxisAngle(_s.set(0, 1, 0), o.ry), _s.set(o.s * o.sx, o.s * o.sy, o.s)));
      });
      im.instanceMatrix.needsUpdate = true;
    };
    posa(null);
    massi.push(posa);
    gruppo.add(im);
  }

  // ---- Sabbia portata dal vento: granelli allungati bassi, sbuffi che rotolano e veli di sabbia sollevata ----
  const granelli = creaParticelle(R, {
    n: 380, seme: 71, tempo, nome: 'sabbia-in-volo', min: [-46, 0.05, -42], taglia: [92, 3.2, 56], dim: [0.05, 0.12], allunga: 12,
    vento: [1, 0.03, 0], colore: '#ffe0bc', colore2: '#eaa98a', opacita: 0.6, oscilla: [0.3, 0.22, 0.4],
  });
  const sbuffi = creaParticelle(R, {
    n: 28, seme: 83, tempo, nome: 'sbuffi-di-sabbia', min: [-60, 0.4, -64], taglia: [120, 2.6, 58], dim: [3.0, 7.0],
    vento: [1, 0, 0], colore: '#f6c8a2', colore2: '#e6a88f', opacita: 0.16, oscilla: [0.6, 0.35, 0.6], ordine: 1,
  });
  const veli = creaVeli(R, [
    { x: -10, y: -0.6, z: -22, w: 120, h: 3.2, colore: '#f2c2a0', alfa: 0.55, vel: 0, scala: 0.06, seme: 1.3, basso: 0.25, cima: 0.55 },
    { x: 20, y: -0.8, z: -38, w: 160, h: 5.0, colore: '#eab49a', alfa: 0.5, vel: 0, scala: 0.045, seme: 4.1, basso: 0.25, cima: 0.5 },
    { x: -30, y: -1.0, z: -60, w: 200, h: 7.0, colore: '#e2aa98', alfa: 0.45, vel: 0, scala: 0.035, seme: 7.7, basso: 0.25, cima: 0.5 },
  ], tempo, 'veli-di-sabbia', { ordine: 1 });
  gruppo.add(granelli, sbuffi, veli);
  aggiornamenti.push((dt, t) => {
    const f = raffica(t);
    vento.forza = f;
    vento.sposta += (4 + 22 * f) * dt;
    granelli.userData.u.uSposta.value.set(vento.sposta, 0, 0);
    granelli.userData.u.uRaffica.value = f;
    granelli.userData.u.uOpacita.value = 0.12 + 0.85 * f;
    sbuffi.userData.u.uSposta.value.set(vento.sposta * 0.8, 0, 0);
    sbuffi.userData.u.uOpacita.value = 0.03 + 0.2 * f;
    veli.userData.u.uSposta.value = vento.sposta * 0.9;
    veli.userData.u.uForza.value = 0.15 + 0.85 * f;
  });

  // Pronta: immagini arrivate, quota letta, terreno e massi al loro posto.
  const pronta = Promise.all([L.tutte(), caricaQuota('deserto_quota.webp')]).then(([, Q]) => {
    if (Q) { suolo.userData.applicaQuota(Q); massi.forEach((f) => f(Q)); }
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
// Arena — Foresta: «Radura dei Giganti»
// Bosco scuro grigio-blu: due giganti fanno da cornice coi rami che si incurvano sopra la radura, tronchi nella nebbia
// sempre più chiari, il sole caldo dietro gli alberi al centro che passa tra le foglie. Animazioni: raggi di luce che
// pulsano, chiazze di sole che tremolano sul muschio, lucciole e pulviscolo, foglie che cadono, nebbia che scorre,
// rami e chiome che ondeggiano (i livelli dipinti si muovono nello shader sopra una certa quota).
// =============================================================================================
const FO = {
  lontano: { r: 150, y0: -6, y1: 60 },
  medio: { r: 70, y0: -5, y1: 40 },
  vicino: { r: 34, y0: -4, y1: 22 },
  suolo: [-90, 90, -150, 30],
};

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

function costruisciForesta(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-foresta';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });
  const L = caricatore(R);
  const rnd = casuale(4409);

  // Luci per i lottatori: penombra fredda del bosco, una luce calda da davanti a destra (si leggono bene) e il
  // controluce dorato del sole dietro gli alberi.
  const luce = new THREE.DirectionalLight('#ffe2c4', 1.9);
  luce.position.set(8, 9, 12);
  const contro = new THREE.DirectionalLight('#ffc27a', 1.3);
  contro.position.set(2, 5, -14);
  const emisfero = new THREE.HemisphereLight('#9fb0c0', '#3a4038', 1.25);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#59626c', 30, 220);

  const tCielo = L.tex('foresta_cielo.webp', { ripetiX: true });
  gruppo.add(creaCielo(R, tCielo, null, tempo, L.pronto, { alto: '#2c3238', basso: '#56606a' }));

  // I tre piani del bosco: le chiome (sopra una certa quota) ondeggiano piano, quelle vicine di più.
  gruppo.add(creaArco(R, L.tex('foresta_lontano.webp'), tempo, L.pronto, { ...FO.lontano, nome: 'bosco-lontano', ordine: -900, ondeggia: [0.0008, 24, 0.5, 0.05] }));
  gruppo.add(creaArco(R, L.tex('foresta_medio.webp'), tempo, L.pronto, { ...FO.medio, nome: 'bosco-medio', ordine: -850, ondeggia: [0.0016, 11, 0.7, 0.08] }));
  gruppo.add(creaArco(R, L.tex('foresta_vicino.webp'), tempo, L.pronto, { ...FO.vicino, nome: 'giganti', ordine: -800, ondeggia: [0.0026, 7, 0.9, 0.12] }));

  // ---- Terreno: muschio e radura con le chiazze di sole che tremolano (le foglie si muovono davanti al sole) ----
  const suolo = creaSuolo(R, {
    reg: FO.suolo, colore: L.tex('foresta_suolo.webp'), dettaglio: L.tex('foresta_muschio.webp', { ripeti: true, lineare: true, anisotropia: 8 }), cielo: tCielo,
    periodo: 6, dettaglioDa: 14, dettaglioA: 60, foschia: [12, 70, 0.9, 1.5], ripiego: '#3a403a', zB: -400, sfumaQuota: 20,
    fx: /* glsl */`
      {
        // chiazze di sole che tremolano (le foglie si muovono davanti al sole): piccole, morbide, solo nella radura
        vec2 q = vMondo.xz * 0.9 + vec2(uTempo * 0.06, uTempo * 0.04);
        float ch = rumT(q) * 0.5 + rumT(q * 2.1 - vec2(uTempo * 0.15, 0.0)) * 0.3 + rumT(vMondo.xz * 3.1 + uTempo * 0.3) * 0.2;
        float zona = exp(-pow(vMondo.x / 13.0, 2.0) - pow((vMondo.z + 6.0) / 13.0, 2.0)) * (1.0 - smoothstep(10.0, 40.0, dist));
        float chiazza = smoothstep(0.6, 0.74, ch) * zona;
        c *= 1.0 + vec3(0.95, 0.7, 0.4) * chiazza * 0.9;
      }`,
  }, tempo, L.pronto);
  gruppo.add(suolo);

  // ---- In 3D davanti ai giganti dipinti: un tronco caduto a sinistra, ceppi e radici a destra, sassi col muschio,
  // felci ai margini (mai sulla piana di lotta) ----
  const posa = [];
  {
    const mat = materialeCorteccia(R, { sole: [0.15, 0.4, -1], scuro: '#1d2125', chiaro: '#3a4046', bordo: '#c9a072', muschio: '#3c4a3a', foschia: '#4e5761', foschiaDa: [18, 110] });
    const geoT = geometriaTronco([[-27, 0.9, -14], [-21, 1.25, -10.5], [-15.5, 1.05, -9.2], [-12.6, 0.7, -9.6]], (t, a) => (1.05 - 0.25 * t) * (1 + 0.06 * Math.sin(a * PI * 10 + t * 13)), 14, 28);
    const tronco = new THREE.Mesh(R(geoT), mat);
    tronco.name = 'tronco-caduto';
    const ceppo = new THREE.Mesh(R(geometriaTronco([[16.5, -0.4, -10.5], [16.6, 1.4, -10.4], [16.4, 2.8, -10.6]], (t) => 1.55 * (1 - 0.18 * t) * (1 + 0.45 * Math.exp(-t * 6)), 16, 10)), mat);
    ceppo.name = 'ceppo';
    const radici = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + 0.3, L0 = 2.6 + rnd() * 1.6;
      radici.push(R(geometriaTronco([[16.5 + Math.cos(a) * 1.1, 0.7, -10.5 + Math.sin(a) * 1.1], [16.5 + Math.cos(a) * (1.6 + L0 * 0.4), 0.3, -10.5 + Math.sin(a) * (1.6 + L0 * 0.4)], [16.5 + Math.cos(a + 0.2) * (1.6 + L0), -0.2, -10.5 + Math.sin(a + 0.2) * (1.6 + L0)]], (t) => 0.42 * (1 - t * 0.8) + 0.05, 8, 8)));
    }
    gruppo.add(tronco, ceppo, ...radici.map((g) => { const m = new THREE.Mesh(g, mat); m.name = 'radice'; return m; }));

    const sassiPos = [[-13.5, -6.5, 0.9], [-19, -4, 1.2], [14, -6, 0.8], [21, -5, 1.4], [-24, 2, 1.0], [24, 3, 1.1], [-9, -16, 1.0], [10, -19, 1.3], [-17, -18, 1.6], [19, -22, 1.8]];
    const geoS = R(geometriaMasso(19, 3, 0.6));
    const matS = materialeMasso(R, { sole: [0.1, 0.5, -0.9], ombra: '#262b2e', luce: '#4a5054', bordo: '#c8a070', cielo: '#4e5a60', rimbalzo: '#2e3430', sopra: '#3c4c3a', forzaSopra: 0.75, foschia: '#4e5761', foschiaDa: [18, 110] });
    const imS = R(new THREE.InstancedMesh(geoS, matS, sassiPos.length));
    imS.name = 'sassi'; imS.frustumCulled = false;
    sassiPos.forEach((s, i) => imS.setColorAt(i, _c.set(['#ffffff', '#e8ece8', '#dde4dc'][i % 3])));
    const rot = sassiPos.map(() => rnd() * PI * 2);
    posa.push((Q) => {
      sassiPos.forEach(([x, z, s], i) => imS.setMatrixAt(i, _m.compose(_p.set(x, quotaIn(Q, FO.suolo, x, z) - s * 0.15, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rot[i]), _s.set(s * 1.3, s, s))));
      imS.instanceMatrix.needsUpdate = true;
    });
    gruppo.add(imS);

    // felci
    const felci = [];
    for (let n = 0; n < 400 && felci.length < 46; n++) {
      const z = 8 - rnd() * 34, x = (rnd() < 0.5 ? -1 : 1) * (12.5 + rnd() * 22);
      if (z > 3 && Math.abs(x) < 22) continue;
      felci.push({ x, z, s: 0.8 + rnd() * 1.0, r: rnd() * PI });
    }
    const geoF = R(geometriaFelce());
    const matF = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, uScuro: { value: new THREE.Color('#1f2a24') }, uChiaro: { value: new THREE.Color('#4a5d48') }, uBordo: { value: new THREE.Color('#b09a6a') }, uFoschia: { value: new THREE.Color('#4e5761') } },
      vertexShader: /* glsl */`
        uniform float uTempo;
        attribute float aT;
        varying float vT; varying vec3 vMondo;
        void main() {
          vT = aT;
          vec3 p = position;
          float fase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.5;
          p.x += sin(uTempo * 1.5 + fase) * 0.07 * aT * aT * 3.0;
          p.z += cos(uTempo * 1.2 + fase) * 0.05 * aT * aT * 3.0;
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
          vMondo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uScuro, uChiaro, uBordo, uFoschia;
        varying float vT; varying vec3 vMondo;
        void main() {
          vec3 c = mix(uScuro, uChiaro, smoothstep(0.1, 0.8, vT));
          c = mix(c, uBordo, smoothstep(0.75, 1.0, vT) * 0.35);
          c = mix(c, uFoschia, smoothstep(14.0, 60.0, length(vMondo - cameraPosition)) * 0.8);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    }));
    const imF = R(new THREE.InstancedMesh(geoF, matF, felci.length));
    imF.name = 'felci'; imF.frustumCulled = false;
    posa.push((Q) => {
      felci.forEach((f, i) => imF.setMatrixAt(i, _m.compose(_p.set(f.x, quotaIn(Q, FO.suolo, f.x, f.z) - 0.05, f.z), _q.setFromAxisAngle(_s.set(0, 1, 0), f.r), _s.set(f.s, f.s * (0.8 + 0.3 * ((f.r * 7) % 1)), f.s))));
      imF.instanceMatrix.needsUpdate = true;
    });
    gruppo.add(imF);
    posa.forEach((f) => f(null));
  }

  // ---- Raggi di luce: lame calde e morbide che scendono dai buchi delle chiome e respirano piano ----
  {
    const geo = R(new THREE.PlaneGeometry(1, 1));
    geo.translate(0, -0.5, 0);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, uColore: { value: new THREE.Color('#ffcf94') }, uForza: { value: 0.16 } },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying float vFase; varying float vDist;
        void main() {
          vUv = uv;
          vFase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vDist = length(w.xyz - cameraPosition);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uForza; uniform vec3 uColore;
        varying vec2 vUv; varying float vFase; varying float vDist;
        void main() {
          float x = abs(vUv.x * 2.0 - 1.0);
          float traverso = pow(1.0 - x, 1.8);
          float lungo = smoothstep(0.0, 0.55, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          float fili = 0.65 + 0.35 * sin(vUv.x * 15.0 + vFase * 5.0 + uTempo * 0.35);
          float respiro = 0.5 + 0.5 * sin(uTempo * 0.55 + vFase * 6.3);
          respiro = 0.25 + 0.75 * respiro * respiro;
          float a = traverso * lungo * fili * respiro * uForza * smoothstep(4.0, 14.0, vDist);
          if (a < 0.003) discard;
          gl_FragColor = vec4(uColore * a, 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    }));
    const raggi = [
      [-3, 22, -34, 3.5, 28, 0.36], [4, 24, -44, 5, 32, 0.31], [10, 21, -28, 2.6, 25, 0.4], [-11, 22, -48, 4, 30, 0.3],
      [14, 23, -56, 5.5, 32, 0.28], [0, 20, -24, 2.2, 22, 0.42],
    ];
    const im = R(new THREE.InstancedMesh(geo, mat, raggi.length));
    raggi.forEach(([x, y, z, w, l, inc], i) => im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(0.22, 0, inc)), _s.set(w, l, 1))));
    im.name = 'raggi-di-luce'; im.frustumCulled = false; im.renderOrder = 3;
    gruppo.add(im);
  }

  // ---- Nebbia che scorre tra i tronchi (più calda al centro, dove c'è il sole) ----
  {
    const strati = [];
    for (const [z, h, alfa, vel, col] of [[-16, 3.0, 0.42, 0.35, '#7d8690'], [-26, 5.0, 0.5, -0.25, '#858b90'], [-42, 8, 0.55, 0.22, '#9a968c'], [-64, 12, 0.6, -0.16, '#a59c8a'], [-100, 20, 0.6, 0.1, '#8f949a']]) {
      strati.push({ x: (rnd() - 0.5) * 8, y: -h * 0.3, z, w: 90 + (-z) * 2.4, h: h * 1.3, colore: col, alfa, vel, scala: 0.05, seme: rnd() * 9, cima: 0.58, basso: 0.3 });
    }
    strati.push({ x: -24, y: -0.8, z: 2, w: 24, h: 2.2, colore: '#7a838c', alfa: 0.35, vel: 0.3, scala: 0.09, seme: 3.3, cima: 0.6, basso: 0.33 });
    strati.push({ x: 25, y: -0.8, z: 1, w: 24, h: 2.2, colore: '#7a838c', alfa: 0.35, vel: -0.25, scala: 0.09, seme: 5.1, cima: 0.6, basso: 0.33 });
    gruppo.add(creaVeli(R, strati, tempo, 'nebbia-che-scorre'));
  }

  // ---- Lucciole, pulviscolo nella luce e foglie che cadono ----
  gruppo.add(creaParticelle(R, {
    n: 50, seme: 501, tempo, nome: 'lucciole', min: [-26, 0.3, -24], taglia: [52, 5.5, 32], dim: [0.2, 0.4],
    colore: '#eaff9c', colore2: '#ffd27a', opacita: 1, oscilla: [1.4, 0.7, 1.2], lampeggio: 1.3, forma: 1, additivo: true, ordine: 4,
  }));
  gruppo.add(creaParticelle(R, {
    n: 160, seme: 502, tempo, nome: 'pulviscolo', min: [-34, 0.5, -50], taglia: [68, 20, 50], dim: [0.06, 0.12],
    colore: '#fff1d2', colore2: '#ffd9a0', opacita: 0.5, oscilla: [0.9, 1.1, 0.8], additivo: true, ordine: 4,
  }));
  {
    const foglia = new THREE.BufferGeometry();
    const P = [[0, 0.5, 0], [-0.22, 0.02, 0.05], [0, -0.5, 0], [0.22, 0.02, 0.05], [0, 0, -0.04]];
    const tri = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
    foglia.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => t.flatMap((k) => P[k])), 3));
    const n = 44;
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', foglia.attributes.position);
    const r2 = casuale(503);
    const semi = new Float32Array(n * 4);
    for (let i = 0; i < semi.length; i++) semi[i] = r2();
    geo.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
    geo.instanceCount = n;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        uTempo: tempo, uMin: { value: new THREE.Vector3(-30, 0, -36) }, uTaglia: { value: new THREE.Vector3(60, 16, 33) }, uCaduta: { value: 0.75 }, uDim: { value: 0.4 },
        uColA: { value: new THREE.Color('#b8834e') }, uColB: { value: new THREE.Color('#7f8a52') }, uFoschia: { value: new THREE.Color('#59626c') },
      },
      vertexShader: /* glsl */`
        attribute vec4 aSeme;
        uniform float uTempo, uCaduta, uDim; uniform vec3 uMin, uTaglia;
        varying float vLuce, vMisto, vDist;
        mat3 ruota(vec3 a, float ang) {
          a = normalize(a); float s = sin(ang), c = cos(ang), k = 1.0 - c;
          return mat3(k * a.x * a.x + c, k * a.x * a.y + a.z * s, k * a.x * a.z - a.y * s,
                      k * a.x * a.y - a.z * s, k * a.y * a.y + c, k * a.y * a.z + a.x * s,
                      k * a.x * a.z + a.y * s, k * a.y * a.z - a.x * s, k * a.z * a.z + c);
        }
        void main() {
          float f = aSeme.w * 40.0 + aSeme.y * 7.0;
          vec3 p = uMin + aSeme.xyz * uTaglia;
          p.y -= uTempo * uCaduta * (0.7 + 0.6 * aSeme.w);
          p.x += sin(uTempo * 0.7 + f) * 1.1 + uTempo * 0.3;
          p.z += cos(uTempo * 0.5 + f * 1.3) * 0.7;
          vec3 q = mod(p - uMin, uTaglia) / uTaglia;
          p = uMin + q * uTaglia;
          float bordo = smoothstep(0.0, 0.05, q.y) * (1.0 - smoothstep(0.93, 1.0, q.y)) * smoothstep(0.0, 0.05, q.x) * (1.0 - smoothstep(0.95, 1.0, q.x));
          mat3 Rm = ruota(vec3(sin(f), 0.6 + cos(f * 1.7), sin(f * 2.3)), uTempo * (1.2 + aSeme.x * 2.0) + f);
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
          vec3 c = mix(uColA, uColB, step(0.6, vMisto)) * (0.55 + 0.6 * smoothstep(0.3, 0.6, vLuce));
          c = mix(c, uFoschia, smoothstep(14.0, 60.0, vDist) * 0.8);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    }));
    const foglie = new THREE.Mesh(geo, mat);
    foglie.name = 'foglie-che-cadono'; foglie.frustumCulled = false;
    gruppo.add(foglie);
  }

  const pronta = Promise.all([L.tutte(), caricaQuota('foresta_quota.webp')]).then(([, Q]) => {
    if (Q) { suolo.userData.applicaQuota(Q); posa.forEach((f) => f(Q)); }
    return true;
  });
  gruppo.userData.pronta = pronta;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7723, detriti: ['#5b6b4c', '#3d4a38', '#7d6a52', '#a8b48a', '#2f3330', '#c9a36b'], polvere: ['#c4ccb8', '#7d8a7a'] },
  };
}

// =============================================================================================
// Arena — Montagne: «Cengia delle Nebbie»
// Crepuscolo viola, il sole appena tramontato dietro le cime a sinistra del centro: catena innevata a facce nette,
// una cima scura davanti, banchi di nuvole tra le valli, rocce scure in primo piano; si combatte su una cengia di
// roccia con la neve sopra un mare di nuvole. Animazioni: nuvole del cielo, banchi tra le valli e mare di nuvole che
// scorrono, veli di nebbia sul bordo, neve a folate, pennacchi di neve sulle cime, uccelli lontani.
// =============================================================================================
const MO = {
  lontano: { r: 400, y0: -30, y1: 90 },
  catena: { r: 270, y0: -40, y1: 110 },
  medio: { r: 150, y0: -40, y1: 50 },
  rocce: { r: 44, y0: -6, y1: 20 },
  suolo: [-90, 90, -120, 30],
  quota: [-60, 30],
  pennacchi: [[16.9, 77.3, 1.0], [11.7, 62.4, 0.7], [-14.1, 51.3, 0.85], [4.8, 53.9, 0.6]],     // θ, quota sulla catena, grandezza
};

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

function costruisciMontagne(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-montagne';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });
  const L = caricatore(R);
  const rnd = casuale(5519);

  // Luci per i lottatori: crepuscolo rosa da davanti a sinistra, controluce dal tramonto, cielo lilla e roccia fredda.
  const luce = new THREE.DirectionalLight('#ffd6c8', 2.1);
  luce.position.set(-9, 9, 12);
  const contro = new THREE.DirectionalLight('#ffa48c', 0.9);
  contro.position.set(-3, 3, -14);
  const emisfero = new THREE.HemisphereLight('#b2aad6', '#4b475e', 1.2);
  gruppo.add(luce, contro, emisfero);
  const nebbia = new THREE.Fog('#a49cb6', 60, 480);

  const tCielo = L.tex('montagne_cielo.webp', { ripetiX: true });
  gruppo.add(creaCielo(R, tCielo, L.tex('montagne_nuvole.webp', { ripetiX: true }), tempo, L.pronto, { alto: '#625c7c', basso: '#b8a0b0', velNuvole: 0.0012 }));

  // Cime: lontane, la catena, la cima scura davanti; tra un piano e l'altro i banchi di nuvole che scorrono.
  gruppo.add(creaArco(R, L.tex('montagne_lontano.webp'), tempo, L.pronto, { ...MO.lontano, nome: 'cime-lontane', ordine: -950 }));
  gruppo.add(creaArco(R, L.tex('montagne_catena.webp'), tempo, L.pronto, { ...MO.catena, nome: 'catena', ordine: -900 }));
  const tNebbia1 = L.tex('montagne_nebbia1.webp', { ripetiX: true });
  const tNebbia2 = L.tex('montagne_nebbia2.webp', { ripetiX: true });
  gruppo.add(creaFascia(R, tNebbia1, tempo, L.pronto, { r: 225, y0: -40, y1: 20, periodo: 60, vel: 0.006, nome: 'nuvole-tra-le-valli', ordine: -880 }));
  gruppo.add(creaArco(R, L.tex('montagne_medio.webp'), tempo, L.pronto, { ...MO.medio, nome: 'cima-scura', ordine: -860 }));
  gruppo.add(creaFascia(R, tNebbia2, tempo, L.pronto, { r: 125, y0: -40, y1: 2, periodo: 50, vel: -0.009, nome: 'nuvole-basse', ordine: -840 }));
  gruppo.add(creaFascia(R, tNebbia2, tempo, L.pronto, { r: 80, y0: -34, y1: -9, periodo: 40, vel: 0.014, opacita: 0.6, nome: 'nuvole-vicine', ordine: -830 }));
  gruppo.add(creaArco(R, L.tex('montagne_rocce.webp'), tempo, L.pronto, { ...MO.rocce, nome: 'rocce-scure', ordine: -800 }));

  // ---- Mare di nuvole sotto la cengia: nuvole morbide a cuscini (cime chiare, valli fredde) che scorrono piano ----
  {
    const geo = R(new THREE.PlaneGeometry(1400, 700, 1, 1));
    geo.rotateX(-PI / 2);
    geo.translate(0, -30, -360);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: {
        uTempo: tempo, uPronto: L.pronto, tCielo: { value: tCielo }, tRumore: { value: texturaRumore() },
        uOmbra: { value: new THREE.Color('#6f6c8c') }, uMezzo: { value: new THREE.Color('#a39cbb') }, uLuce: { value: new THREE.Color('#e6d6e2') },
      },
      vertexShader: /* glsl */`
        varying vec3 vMondo;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTempo, uPronto; uniform vec3 uOmbra, uMezzo, uLuce; uniform sampler2D tCielo;
        varying vec3 vMondo;
        ${GLSL_FBM_T}
        void main() {
          vec2 p = vec2(vMondo.x * 0.014 + uTempo * 0.012, vMondo.z * 0.026);
          float d = fbmT(p) * 0.7 + fbmT2(p * 2.4 + vec2(-uTempo * 0.02, 3.0)) * 0.3;
          vec3 c = mix(uOmbra, uMezzo, smoothstep(0.3, 0.55, d));
          c = mix(c, uLuce, smoothstep(0.52, 0.72, d) * 0.85);
          vec3 dv = normalize(vMondo - cameraPosition);
          float yaw = atan(dv.x, -dv.z);
          vec3 orizz = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (0.0 - (${CIELO_EL[0].toFixed(1)})) / ${(CIELO_EL[1] - CIELO_EL[0]).toFixed(1)})).rgb;
          float dist = length(vMondo - cameraPosition);
          c = mix(c, orizz, smoothstep(80.0, 520.0, dist) * 0.9);
          c = mix(vec3(0.62, 0.6, 0.7), c, uPronto);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      fog: false,
    }));
    const mare = new THREE.Mesh(geo, mat);
    mare.name = 'mare-di-nuvole'; mare.renderOrder = -990;
    gruppo.add(mare);
  }

  // ---- La cengia: roccia piatta con la neve, il bordo frastagliato e lo strapiombo (quota da dipingi.py) ----
  const suolo = creaSuolo(R, {
    reg: MO.suolo, colore: L.tex('montagne_suolo.webp'), dettaglio: L.tex('montagne_ardesia.webp', { ripeti: true, lineare: true, anisotropia: 8 }), cielo: tCielo,
    periodo: 5, dettaglioDa: 14, dettaglioA: 70, foschia: [24, 160, 0.9, 0.5], ripiego: '#5a5c72', zB: -120, nz: 90,
  }, tempo, L.pronto);
  gruppo.add(suolo);

  // ---- Rocce scure a guglie ai lati della cengia, con un po' di neve sullo zoccolo (mai sulla piana di lotta).
  // Tre forme diverse (una InstancedMesh ciascuna), così due rocce vicine non si somigliano. ----
  const posa = [];
  {
    const posti = [[-16, -7, 1.5, 1.3], [-19.5, -12, 2.2, 2.1], [-14.5, -13, 1.6, 2.8], [-23, -5, 1.8, 1.6], [-17, 3, 0.9, 0.8], [-27, -16, 2.9, 3.0],
      [17, -9, 1.4, 1.2], [21, -14, 2.0, 1.8], [15.5, 2.5, 0.8, 0.7], [24, -6, 1.7, 1.5], [15.2, -14, 1.6, 2.4], [30, -12, 2.6, 2.6]];
    const mat = materialeMasso(R, { sole: [-0.6, 0.45, -0.65], ombra: '#23242f', luce: '#4a4b60', bordo: '#f0b09c', cielo: '#4a4862', rimbalzo: '#30303f', sopra: '#9e9bb4', forzaSopra: 0.4, foschia: '#9a94ae', foschiaDa: [30, 220] });
    const forme = [41, 57, 83].map((seme, k) => {
      const mie = posti.map((p, i) => [p, i]).filter(([, i]) => i % 3 === k);
      const im = R(new THREE.InstancedMesh(R(geometriaGuglie(seme)), mat, mie.length));
      im.name = 'rocce'; im.frustumCulled = false;
      mie.forEach(([, i], j) => im.setColorAt(j, _c.set(['#ffffff', '#eceaf4', '#e2e2ee'][i % 3])));
      gruppo.add(im);
      return { im, mie, rot: mie.map(() => rnd() * PI * 2) };
    });
    posa.push((Q) => {
      for (const { im, mie, rot } of forme) {
        mie.forEach(([[x, z, s, sy]], j) => im.setMatrixAt(j, _m.compose(_p.set(x, quotaIn(Q, MO.suolo, x, z) - s * 0.12, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rot[j]), _s.set(s * 1.35, sy * 1.25, s * 1.15))));
        im.instanceMatrix.needsUpdate = true;
      }
    });
    posa[0](null);
  }

  // ---- Pennacchi di neve strappati dal vento sulle cime più alte (sulla catena, a 270 m) ----
  {
    const geo = R(new THREE.PlaneGeometry(1, 1));
    geo.translate(0.5, 0, 0);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: tempo, uColore: { value: new THREE.Color('#f2eaf4') } },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying float vFase;
        void main() {
          vUv = uv; vFase = instanceMatrix[3].x * 0.1;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo; uniform vec3 uColore;
        varying vec2 vUv; varying float vFase;
        ${GLSL_RUMORE}
        float fbm3(vec2 p) { return rumore(p) * 0.57 + rumore(p * 2.07 + vec2(5.2, 1.3)) * 0.29 + rumore(p * 4.13 + vec2(1.7, 9.2)) * 0.14; }
        void main() {
          float x = vUv.x, y = vUv.y - 0.5;
          float largo = 0.1 + x * 0.3;
          float n = fbm3(vec2(x * 5.0 - uTempo * 1.3 + vFase * 7.0, y * 4.0 / largo + vFase));
          float corpo = 1.0 - smoothstep(largo * 0.3, largo, abs(y + x * 0.1 - 0.04));
          float a = corpo * smoothstep(0.35, 0.75, n) * (1.0 - smoothstep(0.3, 1.0, x)) * smoothstep(0.0, 0.05, x);
          a *= 0.5 + 0.5 * sin(uTempo * 0.5 + vFase * 9.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColore, a * 0.75);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    const im = R(new THREE.InstancedMesh(geo, mat, MO.pennacchi.length));
    MO.pennacchi.forEach(([th, y, k], i) => {
      const r = MO.catena.r - 6;
      im.setMatrixAt(i, _m.compose(_p.set(Math.sin(th * GR) * r, y - 2, ZC - Math.cos(th * GR) * r), _q.setFromAxisAngle(_s.set(0, 1, 0), -th * GR), _s.set(46 * k, 14 * k, 1)));
    });
    im.name = 'pennacchi-di-neve'; im.frustumCulled = false; im.renderOrder = -895;
    gruppo.add(im);
  }

  // ---- Veli di nebbia che salgono dal vuoto e passano sul bordo della cengia ----
  gruppo.add(creaVeli(R, [
    { x: -10, y: -9, z: -19, w: 90, h: 10, colore: '#cbc3d8', alfa: 0.5, vel: 0.6, scala: 0.035, seme: 1.1, basso: 0.35, cima: 0.6 },
    { x: 25, y: -11, z: -30, w: 120, h: 13, colore: '#c0b9d0', alfa: 0.55, vel: 0.5, scala: 0.03, seme: 2.7, basso: 0.35, cima: 0.6 },
    { x: -40, y: -14, z: -48, w: 160, h: 17, colore: '#b5afc8', alfa: 0.55, vel: 0.4, scala: 0.025, seme: 4.2, basso: 0.35, cima: 0.58 },
  ], tempo, 'nebbia-sul-bordo', { ordine: -820 }));

  // ---- Neve portata dal vento (a folate) e uccelli lontani ----
  const neve = creaParticelle(R, {
    n: 320, seme: 901, tempo, nome: 'neve-al-vento', min: [-46, -1, -34], taglia: [92, 15, 48], dim: [0.06, 0.14], allunga: 4,
    vento: [1, -0.12, 0.08], colore: '#ffffff', colore2: '#dcd8f0', opacita: 0.9, oscilla: [0.5, 0.6, 0.5],
  });
  gruppo.add(neve);
  const vento = { sposta: 0 };
  aggiornamenti.push((dt, t) => {
    const f = raffica(t + 7);
    vento.sposta += (3 + 17 * f) * dt;
    neve.userData.u.uSposta.value.set(vento.sposta, -vento.sposta * 0.12 - t * 0.6, vento.sposta * 0.05);
    neve.userData.u.uRaffica.value = f;
    neve.userData.u.uOpacita.value = 0.3 + 0.65 * f;
  });
  const uccelli = creaUccelli(R, rnd, 7, '#2e2b3c');
  gruppo.add(uccelli);
  aggiornamenti.push((dt, t) => uccelli.userData.aggiorna(t));

  const pronta = Promise.all([L.tutte(), caricaQuota('montagne_quota.webp', MO.quota)]).then(([, Q]) => {
    if (Q) { suolo.userData.applicaQuota(Q); posa.forEach((f) => f(Q)); }
    return true;
  });
  gruppo.userData.pronta = pronta;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 8831, detriti: ['#5d6072', '#3f4252', '#e8ecf7', '#b8c4e0', '#8a8fa6', '#ffffff'], polvere: ['#eef0fa', '#a8aec8'] },
  };
}

// =============================================================================================
// Registrazione: le arene entrano nella lista di arene.js (menu, «a caso», miniature, creaArena).
// =============================================================================================
registraArena({
  id: 'deserto',
  nome: 'Dune dell’Arco Rosso',
  descrizione: 'Sabbia compatta al tramonto ai piedi di un immenso arco di roccia rossa: dune che si perdono all’orizzonte, montagne viola e il vento che solleva la sabbia a folate.',
  coloreTema: '#e0794f',
}, costruisciDeserto);
registraArena({
  id: 'foresta',
  nome: 'Radura dei Giganti',
  descrizione: 'Una radura di muschio tra alberi enormi e scuri: raggi di sole tra i tronchi, nebbia che scorre, foglie che cadono e lucciole nella penombra.',
  coloreTema: '#6f9f7e',
}, costruisciForesta);
registraArena({
  id: 'montagne',
  nome: 'Cengia delle Nebbie',
  descrizione: 'Una cengia di roccia scura sopra un mare di nuvole, davanti a cime innevate al crepuscolo: la nebbia scorre tra le valli e il vento porta la neve.',
  coloreTema: '#8a86c4',
}, costruisciMontagne);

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
