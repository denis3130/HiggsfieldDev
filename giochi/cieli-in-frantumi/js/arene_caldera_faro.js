// Arene originali di «Cieli in frantumi»: «Caldera di Brace» (id 'caldera') e «Faro della Tempesta» (id 'faro').
// Fondali dipinti col codice (assets/arene_caldera_faro/pittura.py) e montati in 2,5D come le arene di arene_voidrise2.js
// (cielo su cupola, livelli su archi di cilindro col centro in (0, ZC)); vicino, in 3D: terreno, acqua o lava,
// cose ai lati, particelle. Le animazioni girano negli shader e in poche righe di JS per fotogramma.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// camera di base (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40. Il fondale sta da z ≈ -6 in giù; davanti solo cose
// basse ai lati (|x| > 13).
//
// Tempo: le animazioni lunghe non ricevono il tempo «nudo» negli shader: ogni fase si riavvolge sul suo periodo
// (giro()), così dopo ore il disegno è lo stesso (niente salti né perdita di precisione). Gli eventi (fulmini, bolle,
// spruzzi) sono funzioni pure del tempo calcolate in JS: niente stato che si accumula.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './arene_voidrise2.js';

const { GLSL_RUMORE, clamp } = KIT;
const { caricatore, creaArco, creaParticelle, creaVeli, texturaRumore, GLSL_FBM_T, GLSL_DITHER, ZC, uDaTheta, TH_MAX } = KIT_DIPINTI;
const CARTELLA = new URL('../assets/arene_caldera_faro/', import.meta.url).href;
const PI = Math.PI;
const GR = PI / 180;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

// ---- piccoli attrezzi ----
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (t, periodo) => ((t % periodo) + periodo) % periodo;       // tempo che si riavvolge sul periodo
function hash(n) { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); }
// rumore 3D a valori (0…1, liscio) e la sua somma a ottave: per scolpire le rocce nei vertici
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
const SU = new THREE.Vector3(0, 1, 0);
// punto su un arco col centro in (0, ZC): θ in gradi (0 = verso -z), r raggio
const suArco = (th, r, y) => _p.set(Math.sin(th * GR) * r, y, ZC - Math.cos(th * GR) * r);

// I colori scritti negli shader sono sRGB (come nei dipinti): lin() li porta nello spazio lineare del renderer.
const GLSL_LIN = /* glsl */`
  vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }`;

// Quadratini rivolti alla camera (billboard) con dati per istanza: base comune di bolle, gocce, vapore.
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
  return geo;
}

// =============================================================================================
// CALDERA DI BRACE
// Notte dentro la caldera di un vulcano. Si combatte su una terrazza di lava raffreddata (crosta scura a lastre e
// corde, crepe sottili che «respirano»); oltre il bordo, più in basso, il lago di lava con le placche di crosta che
// scorrono; attorno le pareti dell'anello, accese d'arancio da sotto, con due cascate di lava; in fondo, da una
// apertura, il vulcano grande con la colonna dell'eruzione e la nube di cenere, dentro cui scoccano i fulmini.
// Animazioni: crepe che respirano, lago che scorre e ribolle (bolle che si gonfiano e scoppiano), cascate, colonna,
// fulmini nella nube, braci che salgono a spirale, cenere che cade, fumarole e vapore, aria che tremola sul lago.
// =============================================================================================
const CA = {
  lago: -2,
  vulc: [7.0, 5.4],                                  // yaw, elevazione della bocca del vulcano (gradi)
  // yaw delle due cascate di lava (la gola dipinta nell'orlo, pittura.py CA_CASCATE) e altezza della gola sul lago
  // a ~178 m; la forma delle cascate è nella texture caldera_cascate.webp
  cascate: [[-27, 42], [29, 43]],
  vicine: { r: 150, y0: -12, y1: 84 },
  lontane: { r: 300, y0: -16, y1: 104 },
  vulcano: { r: 380, y0: -20, y1: 96 },
  nube: { yaw: [-100, 100], el: [6, 40] },
  terrazza: [-40, 40, -22, 16],
  fumarole: [[-12.6, -8.0], [-21.5, -1.5], [18.6, -4.2], [13.4, -9.6]],
};
// bordo e quota della terrazza: le stesse funzioni di pittura.py (ca_bordo_z, ca_quota)
function caBordoZ(x) {
  return -9.4 + 0.8 * Math.sin(0.29 * x + 1.1) + 0.45 * Math.sin(0.83 * x + 0.4) + 0.2 * Math.sin(2.3 * x + 2.0) - 9.0 * ss(11, 26, Math.abs(x));
}
const CA_CALO = 0.8;                                 // oltre la zona di lotta la terrazza scende verso il lago
function caQuota(x, z) {
  const ax = Math.abs(x);
  const zb = caBordoZ(x);
  const lontano = ss(0.3, 5.0, z - zb);              // verso il bordo i dossi scendono: lo scalino resta basso
  const lati = ss(13.5, 30, ax) * (1.6 + 0.9 * Math.sin(0.23 * x + 1.3) + 0.5 * Math.sin(0.41 * z + 0.17 * x));
  const dietro = ss(16, 34, ax) * ss(-2, -16, z) * 1.5;
  const ond = 0.12 * Math.sin(x * 0.5 + 0.7) * Math.sin(z * 0.43 + 1.9) * ss(9, 16, ax);
  const labbro = 0.16 * Math.exp(-(((z - zb - 0.45) / 0.5) ** 2));
  return (lati + dietro) * lontano + ond + labbro - CA_CALO * ss(-3.5, zb, z);
}
// righe e colonne della texture della terrazza (pittura.py, ca_x_da_s e ca_z_da_t): x = 7·sinh(b·s),
// z = 4 + 1,6·sinh(t0 + (t1 - t0)·t): più pixel al centro e davanti, dove la camera guarda il suolo da vicino
const CA_AX = 7, CA_AZ = 1.6, CA_ZC = 4;
const CA_BX = Math.asinh(CA.terrazza[1] / CA_AX);
const CA_T0 = Math.asinh((CA.terrazza[2] - CA_ZC) / CA_AZ), CA_T1 = Math.asinh((CA.terrazza[3] - CA_ZC) / CA_AZ);
function caSDaX(x) { return Math.asinh(x / CA_AX) / CA_BX; }
function caTDaZ(z) { return (Math.asinh((z - CA_ZC) / CA_AZ) - CA_T0) / (CA_T1 - CA_T0); }

// ---- Cielo: tinta dipinta, stelle tra i fumi, fascia dei fumi che scorre, nube di cenere (che ribolle piano e si
// accende da dentro coi fulmini), bagliore dell'eruzione che pulsa ----
function cieloCaldera(R, L, st) {
  const uni = {
    tCielo: { value: L.tex('caldera_cielo.webp', { ripetiX: true }) },
    tFumi: { value: L.tex('caldera_fumi.webp', { ripetiX: true }) },
    tNube: { value: L.tex('caldera_nube.webp') },
    tRumore: { value: texturaRumore() },
    uPronto: L.pronto, uFumi: st.fumi, uBolle: st.bolle, uLampo: st.lampo, uStelle: st.stelle, uBagliore: st.bagliore,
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
      uniform sampler2D tCielo, tFumi, tNube;
      uniform float uPronto, uFumi, uStelle, uBagliore;
      uniform vec2 uBolle;
      uniform vec4 uLampo;
      varying vec3 vDir;
      ${GLSL_RUMORE}
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z);
        float yd = degrees(yaw);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 c = texture2D(tCielo, vec2(yaw / 6.2831853 + 0.5, (el + 12.0) / 90.0)).rgb;
        // bagliore dell'eruzione attorno alla colonna (pulsa piano)
        float dy = yd - ${CA.vulc[0].toFixed(1)};
        float sopra = max(el - 4.0, 0.0);
        c += lin(vec3(0.42, 0.16, 0.08)) * uBagliore * exp(-dy * dy / 260.0 - sopra * sopra / 90.0);
        // stelle (solo in alto, tra i fumi)
        vec2 sp = vec2(yd, el) / 0.75;
        vec2 ci = floor(sp);
        vec2 f = fract(sp) - 0.5;
        float h = hash12(ci), h2 = hash12(ci + 17.3);
        float r = length(f - (vec2(h, h2) - 0.5) * 0.6);
        float stella = step(0.93, hash12(ci + 41.7)) * (0.55 + 0.45 * sin(uStelle + h * 60.0)) * smoothstep(0.12, 0.0, r);
        c += lin(vec3(0.85, 0.82, 1.0)) * stella * smoothstep(8.0, 20.0, el) * (0.3 + 0.7 * h2);
        // fumi (si ripetono ogni 120°)
        float vn = (el + 2.0) / 48.0;
        if (vn > 0.0 && vn < 1.0) {
          vec4 fu = texture2D(tFumi, vec2(yd / 120.0 + uFumi, vn));
          c = mix(c, fu.rgb, fu.a);
        }
        // nube di cenere a ombrello sopra il vulcano
        vec2 un = vec2((yd + 100.0) / 200.0, (el - 6.0) / 34.0);
        if (un.x > 0.0 && un.x < 1.0 && un.y > 0.0 && un.y < 1.0) {
          vec2 wp = vec2(yd, el * 1.6) * 0.07;
          vec2 w = vec2(fbmT(wp + uBolle), fbmT2(wp - uBolle.yx)) - 0.5;
          vec4 n = texture2D(tNube, un + w * vec2(0.006, 0.012));
          float dl = length(vec2(yd - uLampo.x, (el - uLampo.y) * 1.25)) / uLampo.w;
          // il lampo accende la nube da dentro: più dove i cumuli dipinti sono già illuminati (resta la forma)
          float lum = dot(n.rgb, vec3(0.3, 0.5, 0.2));
          n.rgb += lin(vec3(0.76, 0.72, 0.95)) * uLampo.z * exp(-dl * dl) * n.a * n.a * clamp(0.3 + lum * 9.0, 0.0, 1.6);
          c = mix(c, n.rgb, n.a);
        }
        c = mix(lin(mix(vec3(0.3, 0.12, 0.14), vec3(0.1, 0.06, 0.12), smoothstep(-5.0, 40.0, el))), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  // il cielo sta sul piano lontano e si disegna DOPO terrazza e lago (opachi, che scrivono la profondità): dove
  // c'è terra il suo shader non gira (test di profondità anticipato); i livelli trasparenti vengono comunque dopo
  const m = new THREE.Mesh(R(new THREE.SphereGeometry(400, 48, 24)), mat);
  m.name = 'cielo'; m.renderOrder = -700; m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, cam) => { m.position.copy(cam.position); if (m.parent) m.parent.worldToLocal(m.position); m.updateMatrixWorld(); };
  return { mesh: m, tCielo: uni.tCielo.value };
}

// ---- Colonna dell'eruzione: un piano sull'arco del vulcano, dalla bocca fin dentro la nube. Riccioli che salgono,
// accesi da sotto (la bocca) e scuri in alto; si apre a fungo e sfuma nella nube dipinta ----
function colonnaEruzione(R, L, st) {
  const r = 372, th = CA.vulc[0];
  const yb = 3.5 + r * Math.tan(4.4 * GR), yt = 3.5 + r * Math.tan(17.5 * GR);
  const largo = 2 * r * Math.tan(6.0 * GR);
  const geo = R(new THREE.PlaneGeometry(largo, yt - yb, 1, 1));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, uPronto: L.pronto, uSale: st.sale, uLampo: st.lampoColonna, uBagliore: st.bagliore },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uPronto, uLampo, uBagliore;
      uniform vec2 uSale;
      varying vec2 vUv;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        float x = vUv.x * 2.0 - 1.0, h = vUv.y;
        // larghezza: stretta sulla bocca, si allarga salendo, in cima si apre a fungo dentro la nube
        float mezza = mix(0.16, 0.5, smoothstep(0.0, 0.8, h)) + 0.45 * smoothstep(0.6, 1.0, h);
        vec2 p = vec2(x * 2.4, h * 5.5 - uSale.x);
        float n1 = fbmT(p * 0.5);
        float n2 = fbmT2(vec2(x * 5.0, h * 11.0 - uSale.y));
        float bordo = abs(x) / mezza + (n1 - 0.5) * 1.2 + (n2 - 0.5) * 0.25;
        float a = 1.0 - smoothstep(0.62, 1.0, bordo);
        a *= smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.7, 1.0, h));
        // riccioli accesi da sotto: chiaro dove il rumore cala andando in giù
        float giu = fbmT((p + vec2(0.0, -0.4)) * 0.5);
        float luce = clamp((n1 - giu) * 4.0 + 0.4, 0.0, 1.0);
        float calore = exp(-h * 2.6) * (0.85 + 0.3 * uBagliore);
        vec3 c = mix(vec3(0.13, 0.09, 0.1), vec3(0.33, 0.19, 0.17), luce * (0.55 + 0.45 * n2));
        c = mix(c, vec3(1.0, 0.48, 0.18), calore * (0.25 + 0.75 * luce) * 0.85);
        c += vec3(1.0, 0.78, 0.42) * smoothstep(0.14, 0.0, h) * smoothstep(0.9, 0.2, abs(x) / mezza) * 0.6;
        c += vec3(0.6, 0.55, 0.85) * uLampo * (0.3 + 0.7 * luce);
        a *= uPronto;
        if (a < 0.004) discard;
        gl_FragColor = vec4(lin(c), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  suArco(th, r, (yb + yt) / 2);
  m.position.copy(_p);
  m.rotation.y = -th * GR;
  m.name = 'colonna'; m.renderOrder = -945; m.frustumCulled = false;
  return m;
}

// ---- Fulmini nella nube (atlante 2×2 di fulmini ramificati): uno ogni tanto, con due o tre guizzi ----
const LAMPO_P = 6.5;
function lampoVulcano(t) {
  const k = Math.floor(t / LAMPO_P), f = t - k * LAMPO_P;
  const h = (i) => hash(k * 7.31 + i * 1.37 + 0.5);
  if (h(1) > 0.78) return null;
  const t0 = 0.5 + h(2) * (LAMPO_P - 1.4);
  const d = f - t0;
  if (d < 0 || d > 0.62) return null;
  const forza = Math.max(0, 1 - d / 0.1) + 0.75 * Math.max(0, 1 - Math.abs(d - 0.24) / 0.07) + 0.45 * Math.max(0, 1 - Math.abs(d - 0.45) / 0.09);
  // dal ventre della nube (dentro, poco sopra il bordo basso: lo stesso profilo di ca_nube in pittura.py) giù fino
  // a toccare il fianco del cono (pendenza ~0,32° per grado di yaw dalla bocca)
  const dy = (h(3) - 0.5) * 16, ady = Math.abs(dy);
  const el = CA.vulc[1] - 0.32 * ady - 0.3 - h(4) * 0.6;
  const cima = 10.6 + 3.4 * (ady / 70) ** 1.3 - 2.2 * Math.exp(-((dy / 6) ** 2)) + 1.5 + h(6) * 2;
  return { yaw: CA.vulc[0] + dy, el, cella: Math.floor(h(5) * 4), scala: (cima - el) / 6.5, specchio: h(7) < 0.5, forza };
}
function fulminiNube(R, L) {
  const geo = R(new THREE.PlaneGeometry(1, 1));
  geo.translate(0, -0.5, 0);
  const uni = { tFulmini: { value: L.tex('fulmini.webp') }, uCella: { value: new THREE.Vector3() }, uForza: { value: 0 }, uPronto: L.pronto };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tFulmini; uniform vec3 uCella; uniform float uForza, uPronto;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(uCella.z > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y) * 0.5 + uCella.xy;
        vec4 t = texture2D(tFulmini, uv);
        float a = t.a * uForza * uPronto;
        if (a < 0.004) discard;
        gl_FragColor = vec4(t.rgb * vec3(0.85, 0.8, 1.0) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const m = new THREE.Mesh(geo, mat);
  // dopo la colonna (-945): i fulmini scoccano dentro il pennacchio, davanti al fumo; le pareti li coprono
  m.name = 'fulmini'; m.renderOrder = -940; m.frustumCulled = false; m.visible = false;
  const rr = 392;
  m.userData.aggiorna = (t, st) => {
    const l = lampoVulcano(t);
    m.visible = !!l;
    if (!l) { st.lampo.value.z = 0; st.lampoColonna.value = 0; return; }
    const alto = rr * (Math.tan((l.el + 6.5 * l.scala) * GR) - Math.tan(l.el * GR));
    suArco(l.yaw, rr, 3.5 + rr * Math.tan((l.el + 6.5 * l.scala) * GR));
    m.position.copy(_p);
    m.rotation.set(0, -l.yaw * GR, 0);
    m.scale.set(alto * 0.62, alto, 1);
    uni.uCella.value.set((l.cella % 2) * 0.5, l.cella < 2 ? 0.5 : 0.0, l.specchio ? 1 : 0);
    uni.uForza.value = Math.min(1.4, l.forza);
    st.lampo.value.set(l.yaw, l.el + 6.5 * l.scala, Math.min(1, l.forza) * 0.55, 5.5);
    st.lampoColonna.value = Math.min(1, l.forza) * 0.25 * Math.exp(-(((l.yaw - CA.vulc[0]) / 14) ** 2));
  };
  return m;
}

// ---- Cascate di lava: colano lungo le pareti vicine dalla gola nell'orlo; sui gradini di roccia si allargano in
// pozze e si dividono in lingue che cambiano larghezza, portano giù croste scure; alla base schizzi e vapore. La forma
// è nella texture dei dati (pittura.py, ca_cascate: copertura, cuore, tempo di viaggio, pozze; la stessa forma è
// dipinta sulla parete, coi gradini); qui sopra la lava scorre: croste e strisce vanno giù col tempo di viaggio, così
// rallentano sulle pozze e si stirano sui salti ----
const CASC_X = 9, CASC_Y = [-4.5, 39.5], CASC_TAU = 12, CASC_R = 148.6;
// dove le lingue entrano nel lago: [X lungo l'arco (m), larghezza] (le ultime punte dei rami in pittura.py)
const CASC_PIEDI = [[[-6.2, 3.0], [-2.6, 6.0], [5.6, 3.0]], [[-6.4, 3.2], [-0.4, 7.0], [5.0, 2.4]]];
function cascateLava(R, L, st) {
  const pos = [], uv = [], dati = [], idx = [];
  const NC = 10;
  CA.cascate.forEach(([th0], k) => {
    const b = pos.length / 3;
    for (let j = 0; j < 2; j++) {
      const Y = j ? CASC_Y[0] : CASC_Y[1];                                     // quota sull'arco delle pareti (R 150)
      const y = 3.5 + (Y - 3.5) * CASC_R / 150;                                // lo stesso punto visto dalla camera di base
      for (let i = 0; i <= NC; i++) {
        const X = (i / NC * 2 - 1) * CASC_X;
        suArco(th0 + X / 150 / GR, CASC_R, y);
        pos.push(_p.x, _p.y, _p.z);
        uv.push((k + i / NC) / 2, 1 - j);
        dati.push(X, k);
      }
    }
    for (let i = 0; i < NC; i++) { const a = b + i, c = a + NC + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 2));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tForma: { value: L.tex('caldera_cascate.webp', { lineare: true, anisotropia: 1 }) }, tRumore: { value: texturaRumore() },
      uPronto: L.pronto, uFlusso: st.flusso, uGuizzo: st.guizzo,
    },
    vertexShader: /* glsl */`
      attribute vec2 aDati;
      varying vec2 vUv, vD;
      void main() { vUv = uv; vD = aDati; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tForma;
      uniform float uPronto, uFlusso, uGuizzo;
      varying vec2 vUv, vD;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        vec4 f = texture2D(tForma, vUv);
        if (f.r < 0.02) discard;
        float cuore = f.g, pozza = clamp((f.a - 0.02) / 0.98, 0.0, 1.0);
        // il tempo di viaggio meno il tempo: le cose scendono con la lava (8 s e 2 s: i periodi del rumore)
        float s = f.b * ${CASC_TAU.toFixed(1)} - uFlusso;
        float sem = vD.y * 3.7;
        float n1 = fbmT(vec2(vD.x * 0.9 + sem, s * 2.0)) * 0.7 + fbmT2(vec2(vD.x * 1.9 - sem, s * 4.0 + 0.37)) * 0.3;   // croste
        float n2 = fbmT2(vec2(vD.x * 1.7 + sem, s * 4.0));           // strisce stirate lungo la colata
        float a = smoothstep(0.3, 0.7, f.r + (n2 - 0.5) * 0.4);
        if (a < 0.01) discard;
        vec3 c = mix(vec3(0.7, 0.15, 0.04), vec3(1.0, 0.45, 0.09), smoothstep(0.0, 0.7, cuore));
        c = mix(c, vec3(1.0, 0.86, 0.5), smoothstep(0.55, 0.95, cuore * (0.7 + 0.6 * n2)) * (1.0 - 0.45 * pozza));
        c *= 0.78 + 0.4 * n2;
        // croste scure trascinate giù: tante sulle pozze e ai bordi, strappate sui salti; filo acceso attorno
        float soglia = mix(0.74, 0.58, max(pozza, 1.0 - smoothstep(0.1, 0.6, cuore)));
        float cr = smoothstep(soglia, soglia + 0.09, n1);
        float orlo = smoothstep(soglia - 0.1, soglia, n1) * (1.0 - cr);
        c = mix(c, vec3(0.24, 0.08, 0.05), cr * 0.85);
        c += vec3(1.0, 0.45, 0.08) * orlo * 0.5;
        c *= 0.92 + 0.16 * uGuizzo;
        gl_FragColor = vec4(lin(c), a * uPronto);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cascate'; m.renderOrder = -845; m.frustumCulled = false;
  return m;
}

// ---- Schizzi alla base delle cascate: gocce di fuoco che saltano dove le lingue entrano nel lago (ognuna col suo
// giro, tutti divisori di 24 s) e un bagliore che pulsa su ogni piede ----
const SCHIZZI_P = 24;
function schizziCascate(R, st) {
  const rnd = casuale(5311);
  const piedi = [];
  CA.cascate.forEach(([th0], k) => CASC_PIEDI[k].forEach(([X, w]) => piedi.push([th0 + X / 150 / GR, w])));
  const PER = [0.8, 1.0, 1.2, 1.5, 2.0, 2.4];                                 // divisori di 24 s
  const N_G = 12, n = piedi.length * (N_G + 1);
  const base = new Float32Array(n * 4), vel = new Float32Array(n * 4), dati = new Float32Array(n * 4);
  let q = 0;
  for (const [th, w] of piedi) {
    const r0 = 146.6;
    const rx = Math.sin(th * GR), rz = -Math.cos(th * GR);                     // dal centro verso la parete
    for (let i = 0; i <= N_G; i++, q++) {
      const lat = (rnd() - 0.5) * w * 0.9;
      base.set([rx * r0 + Math.cos(th * GR) * lat, CA.lago, ZC + rz * r0 + Math.sin(th * GR) * lat, 0], q * 4);   // lungo la parete
      if (i === N_G) { dati.set([w * 1.6 + 3.0, 0, rnd(), 1], q * 4); continue; }     // bagliore sul piede
      const fuori = 1.2 + 2.8 * rnd(), su = 3.0 + 4.0 * rnd(), lato = (rnd() - 0.5) * 2.0;
      const volo = 2 * su / 9.8;                                                  // il giro non taglia il volo
      const P = PER.find((x) => x >= volo + 0.05 + rnd() * 0.5) ?? 3.0;
      vel.set([-rx * fuori + Math.cos(th * GR) * lato, su, -rz * fuori + Math.sin(th * GR) * lato, P], q * 4);
      dati.set([0.35 + 0.35 * rnd(), rnd(), rnd(), 0], q * 4);
    }
  }
  const geo = geometriaQuadratini(R, n, [['aBase', 4, base], ['aVel', 4, vel], ['aDati', 4, dati]]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uT: st.tSchizzi, uGuizzo: st.guizzo },
    vertexShader: /* glsl */`
      uniform float uT, uGuizzo;
      attribute vec4 aBase, aVel, aDati;
      varying vec2 vUv; varying float vT, vB, vA;
      void main() {
        vUv = uv; vB = aDati.w;
        if (aDati.w > 0.5) {
          vec4 mb = modelViewMatrix * vec4(aBase.xyz + vec3(0.0, 1.2, 0.0), 1.0);
          mb.xy += position.xy * aDati.x * vec2(1.0, 0.55);
          vA = 0.55 + 0.25 * sin(uT * 2.6 + aDati.z * 6.28) + 0.2 * uGuizzo; vT = 0.0;
          gl_Position = projectionMatrix * mb;
          return;
        }
        float te = fract(uT / aVel.w + aDati.y) * aVel.w;            // ogni goccia riparte col suo giro
        vec3 p = aBase.xyz + aVel.xyz * te - vec3(0.0, 4.9 * te * te, 0.0);
        vA = step(${CA.lago.toFixed(2)}, p.y);
        vT = clamp(te / 1.3, 0.0, 1.0);
        vec3 v = aVel.xyz - vec3(0.0, 9.8 * te, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec4 mv2 = modelViewMatrix * vec4(p - v * 0.06, 1.0);
        vec2 d = mv.xy - mv2.xy;
        float l = length(d);
        vec2 dir = l > 1e-4 ? d / l : vec2(0.0, 1.0);
        float g = aDati.x;
        mv.xy += vec2(dir.y, -dir.x) * position.x * g + dir * (position.y * (g + l) - 0.5 * l);
        gl_Position = vA < 0.5 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vT, vB, vA;
      ${GLSL_LIN}
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        if (vB > 0.5) {
          float b = pow(max(0.0, 1.0 - d), 2.0) * vA * 0.42;
          if (b < 0.004) discard;
          gl_FragColor = vec4(lin(vec3(1.0, 0.52, 0.18)) * b, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        float a = 1.0 - smoothstep(0.35, 1.0, d);
        if (a < 0.01) discard;
        vec3 c = mix(vec3(1.0, 0.84, 0.48), vec3(1.0, 0.42, 0.08), smoothstep(0.0, 0.6, vT));
        c = mix(c, vec3(0.6, 0.12, 0.03), smoothstep(0.6, 1.0, vT));
        gl_FragColor = vec4(lin(c) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'schizzi-cascate'; m.frustumCulled = false; m.renderOrder = -790;
  return m;
}

// ---- Bolle del lago: ogni «posto» ha un suo periodo; in ogni giro la bolla nasce in un punto diverso del lago
// (davanti alla camera), si gonfia, scoppia e lancia gocce di fuoco. Tutto funzione del tempo ----
const BOLLE = [[6.3, 0.1], [7.9, 0.45], [9.1, 0.7], [11.3, 0.25]];       // periodo, sfasamento
const GOCCE = 20;
function bolla(k, t) {
  const [P, sf] = BOLLE[k];
  const g = Math.floor(t / P + sf), f = t / P + sf - g;
  const h = (i) => hash(g * 3.17 + k * 51.3 + i * 0.731);
  const z = -20 - h(1) * 48;                                          // da poco oltre il bordo in giù: si vedono
  const x = (h(2) - 0.5) * (12 - z * 0.8);
  const raggio = 0.7 + h(3) * 0.9;
  return { g, f, x, z, raggio, h };
}
function bolleLago(R, L, st) {
  const gruppo = new THREE.Group();
  gruppo.name = 'bolle';
  // cupole (mezze sfere)
  const geo = R(new THREE.SphereGeometry(1, 18, 9, 0, PI * 2, 0, PI / 2));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      varying vec3 vN, vW, vC, vL;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz; vL = position;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vC = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vW, vC, vL;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 2.5);
        float tira = vC.x;                                   // quanto è gonfia (la pelle si assottiglia)
        float cr = fbmT(vL.xz * 2.2 + vC.z * 13.0) * 0.6 + fbmT2(vL.xz * 5.0 + vL.y * 3.0) * 0.4;
        float crepa = smoothstep(0.62 - tira * 0.14, 0.67 - tira * 0.12, cr);
        // pelle di crosta scura che si tende: le crepe si aprono solo quando è gonfia; al piede la lava del lago
        vec3 c = mix(vec3(0.09, 0.045, 0.045), vec3(1.0, 0.48, 0.1), crepa * (0.35 + 0.65 * tira));
        c += vec3(0.55, 0.18, 0.05) * fres * (0.12 + 0.3 * tira);
        c += vec3(0.6, 0.16, 0.04) * smoothstep(0.3, 0.0, vL.y) * 0.5;
        c = mix(c, vec3(1.0, 0.8, 0.45), vC.y * 0.8);
        gl_FragColor = vec4(lin(c), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
  const cupole = R(new THREE.InstancedMesh(geo, mat, BOLLE.length));
  cupole.name = 'cupole'; cupole.frustumCulled = false;
  for (let i = 0; i < BOLLE.length; i++) cupole.setColorAt(i, _c.setRGB(0, 0, i * 0.17));
  gruppo.add(cupole);
  // gocce di fuoco (quadratini che guardano la camera, additivi)
  const n = BOLLE.length * GOCCE;
  const ggeo = geometriaQuadratini(R, n, [['aPos', 4]]);
  const gmat = R(new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      attribute vec4 aPos;
      varying vec2 vUv; varying float vA;
      void main() {
        vUv = uv; vA = aPos.w > 0.0 ? 1.0 : 0.0;
        vec4 mv = modelViewMatrix * vec4(aPos.xyz, 1.0);
        mv.xy += position.xy * abs(aPos.w);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vA;
      ${GLSL_LIN}
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = (pow(max(0.0, 1.0 - d), 2.0) * 0.5 + (1.0 - smoothstep(0.18, 0.42, d))) * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(lin(vec3(1.0, 0.55, 0.16)) * a + lin(vec3(0.0, 0.4, 0.3)) * (1.0 - smoothstep(0.08, 0.26, d)) * vA, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const gocce = new THREE.Mesh(ggeo, gmat);
  gocce.name = 'gocce'; gocce.frustumCulled = false; gocce.renderOrder = 3;
  gruppo.add(gocce);
  const aPos = ggeo.attributes.aPos;
  const SCOPPIO = 0.8;
  gruppo.userData.aggiorna = (t) => {
    for (let k = 0; k < BOLLE.length; k++) {
      const [P] = BOLLE[k];
      const b = bolla(k, t);
      // 0…0.55 niente; 0.55…SCOPPIO si gonfia; poi scoppia (lampo breve) e le gocce volano per ~1,6 s
      const gonf = ss(0.55, SCOPPIO, b.f);
      const dopo = (b.f - SCOPPIO) * P;
      let sc = 0, lampo = 0;
      if (b.f > 0.55 && b.f < SCOPPIO) sc = b.raggio * (0.25 + 0.75 * gonf);
      else if (dopo >= 0 && dopo < 0.12) { sc = b.raggio * (1 + dopo * 3); lampo = 1 - dopo / 0.12; }
      _m.compose(_p.set(b.x, CA.lago - 0.3, b.z), _q.identity(), _s.set(sc || 1e-4, (sc || 1e-4) * (0.38 + 0.3 * gonf), sc || 1e-4));
      cupole.setMatrixAt(k, _m);
      cupole.setColorAt(k, _c.setRGB(gonf, lampo, k * 0.17 + (b.g % 7) * 0.031));
      st.bolle4[k].set(b.x, b.z, b.raggio, dopo >= 0 ? Math.max(0, 1 - dopo / 3.0) : gonf * 0.6);
      for (let i = 0; i < GOCCE; i++) {
        const j = k * GOCCE + i;
        if (dopo < 0 || dopo > 2.2) { aPos.setXYZW(j, 0, -50, 0, 0); continue; }
        const a = b.h(10 + i) * PI * 2, sp = 1.2 + b.h(30 + i) * 3.6, su = 4.0 + b.h(50 + i) * 6.0;
        const y = CA.lago + 0.2 + su * dopo - 4.9 * dopo * dopo;
        if (y < CA.lago - 0.2) { aPos.setXYZW(j, 0, -50, 0, 0); continue; }
        const dim = (0.3 + b.h(70 + i) * 0.45) * (1 - 0.5 * ss(0.8, 2.0, dopo));
        aPos.setXYZW(j, b.x + Math.cos(a) * sp * dopo, y, b.z + Math.sin(a) * sp * dopo * 0.8, dim);
      }
    }
    cupole.instanceMatrix.needsUpdate = true;
    cupole.instanceColor.needsUpdate = true;
    aPos.needsUpdate = true;
  };
  return gruppo;
}

// ---- Lago di lava viva: arancio-giallo incandescente con le placche di crosta scura che galleggiano e scorrono
// piano; tra una placca e l'altra crepe e canali accesi (gialli dove la lava è più calda, con la pelle che si
// increspa); più fuso a chiazze larghe, vicino alle cascate, alle bolle e alla fontana; foschia calda e chiara.
// Griglia ad anelli attorno alla camera di base: le cose larghe (zone fuse, calore delle cascate, foschia) si
// calcolano nei vertici, nei pixel restano due letture di texture ----
function lagoLava(R, L, st) {
  const NA = 144, raggi = [];
  for (let r = 15; r < 330; r *= 1.11) raggi.push(r);
  raggi.push(330);
  const pos = [], idx = [];
  for (const r of raggi) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * PI * 2;
    pos.push(Math.sin(a) * r, CA.lago, ZC - Math.cos(a) * r);
  }
  for (let j = 0; j < raggi.length - 1; j++) for (let i = 0; i < NA; i++) {
    const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const casc = CA.cascate.map(([th]) => new THREE.Vector4(Math.sin(th * GR) * 146, ZC - Math.cos(th * GR) * 146, 0, 0));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tLava: { value: L.tex('caldera_lava.webp', { ripeti: true, lineare: true, anisotropia: 4 }) },
      tRumore: { value: texturaRumore() }, uPronto: L.pronto,
      uDeriva: st.deriva, uRespiro: st.respiro, uFase: st.fase,
      uCasc: { value: casc }, uBolle: { value: st.bolle4 }, uFont: st.fontana,
    },
    vertexShader: /* glsl */`
      uniform vec2 uRespiro;
      uniform vec4 uCasc[2];
      varying vec3 vW, vNeb;
      varying vec3 vZ;                       // zone fuse, calore delle cascate, foschia
      ${GLSL_FBM_T}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        float dist = length(w.xyz - cameraPosition);
        float zona = smoothstep(0.36, 0.66, fbmT2(w.xz * 0.012 + uRespiro.yx));
        // sotto la terrazza il lago è più vivo: la crosta si rompe e affonda contro il bordo
        float x = w.x, ax = abs(x);
        float zb = -9.4 + 0.8 * sin(0.29 * x + 1.1) + 0.45 * sin(0.83 * x + 0.4) + 0.2 * sin(2.3 * x + 2.0) - 9.0 * smoothstep(11.0, 26.0, ax);
        zona = clamp(zona + 0.55 * smoothstep(18.0, 3.0, zb - w.z), 0.0, 1.0);
        float caldo = 0.0;
        for (int i = 0; i < 2; i++) { vec2 dd = w.xz - uCasc[i].xy; caldo += exp(-dot(dd, dd) / 600.0); }
        vZ = vec3(zona, caldo, smoothstep(45.0, 330.0, dist));
        // foschia calda sopra la lava: arancio chiaro vicino, rosso più cupo in fondo
        vNeb = mix(vec3(0.98, 0.52, 0.22), vec3(0.66, 0.26, 0.17), smoothstep(110.0, 300.0, dist));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tLava;
      uniform float uPronto, uFase;
      uniform vec2 uDeriva;
      uniform vec4 uBolle[4];
      uniform vec4 uFont;
      varying vec3 vW, vNeb;
      varying vec3 vZ;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      void main() {
        vec2 w = vW.xz;
        // placche (tessera di 128 m: grandi e piccole, coi bordi frastagliati) che scorrono piano
        vec2 q = w / 128.0 - uDeriva;
        vec4 nr = texture2D(tRumore, q * 0.5);
        vec2 qw = q + (nr.rg - 0.5) * 0.06;
        vec4 Lv = texture2D(tLava, qw);
        float eG = Lv.r * 8.0, eP = Lv.b * 1.333, id = Lv.g;
        float resp = 0.5 + 0.5 * sin(uFase + id * 18.85);
        // calore in più: bolle e fontana
        float caldo = vZ.y;
        for (int i = 0; i < 4; i++) { vec2 dd = w - uBolle[i].xy; float r = uBolle[i].z * 3.0; caldo += uBolle[i].w * exp(-dot(dd, dd) / (r * r)); }
        vec2 df = w - uFont.xy;
        caldo += uFont.z * 1.6 * exp(-dot(df, df) / 40.0);
        // (alfa della tessera: dove le placche sono piccole la crosta è rotta e la lava più aperta)
        float apri = clamp(vZ.x + caldo + Lv.a * 0.75, 0.0, 1.0);
        // le placche si stringono dove la lava è più calda: canali larghi e accesi tra l'una e l'altra
        float wG = mix(0.7, 3.0, apri) * (0.8 + 0.3 * resp) * (0.7 + 0.6 * nr.b);
        float aaG = fwidth(eG) * 0.8 + 0.02;
        float fuso = 1.0 - smoothstep(wG - aaG, wG + aaG, eG);
        // crosta quasi nera, lucida di viola a sguardo radente; sottile e ancora rossa vicino al bordo della placca
        vec3 crosta = mix(vec3(0.07, 0.045, 0.05), vec3(0.15, 0.085, 0.08), fract(id * 13.1));
        vec3 vv = normalize(cameraPosition - vW);
        crosta *= 0.75 + 0.45 * smoothstep(0.0, 0.5, eP);                   // la crosta è screpolata a sua volta
        crosta += vec3(0.2, 0.15, 0.3) * pow(1.0 - clamp(vv.y * 3.0, 0.0, 1.0), 4.0) * 0.4;
        float orlo = exp(-max(eG - wG, 0.0) / (0.28 + 0.35 * apri));
        vec3 c = mix(crosta, vec3(0.88, 0.25, 0.05), orlo * (0.5 + 0.35 * resp));
        // crepette sottili e rosse dentro alcune placche (la crosta si spacca, non è un alveare)
        float wP = (0.012 + 0.025 * resp + 0.03 * apri) * step(0.6, fract(id * 7.31));
        float aaP = fwidth(eP) * 0.8 + 0.006;
        c = mix(c, vec3(0.95, 0.36, 0.08), (1.0 - smoothstep(wP - aaP, wP + aaP, eP)) * (0.35 + 0.3 * resp));
        // la lava fusa: arancio vivo, gialla in mezzo ai canali (più calda), la pelle più rossa che s'increspa
        float cuore = clamp(1.0 - eG / max(wG, 0.1), 0.0, 1.0);
        vec3 fusa = mix(vec3(1.0, 0.47, 0.09), vec3(1.0, 0.84, 0.44), smoothstep(0.3, 1.0, cuore) * (0.55 + 0.45 * resp));
        fusa = mix(fusa, vec3(0.86, 0.27, 0.06), (1.0 - smoothstep(0.03, 0.16 + aaP, eP)) * 0.55 * (1.0 - 0.6 * cuore));
        c = mix(c, fusa, fuso);
        // lontano canali e placche sono più piccoli di un pixel: il colore medio (quanta lava è fusa)
        float lont = smoothstep(0.35, 1.4, aaG / max(wG, 0.05));
        float frac = 1.0 - pow(1.0 - min(wG / 3.6, 1.0), 2.0);
        c = mix(c, mix(crosta * 0.7 + vec3(0.22, 0.06, 0.02), vec3(1.0, 0.56, 0.16), frac), lont);
        // foschia calda
        c = mix(c, vNeb, vZ.z * 0.8);
        c = mix(vec3(0.6, 0.22, 0.06), c, uPronto);
        gl_FragColor = vec4(lin(c), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'lago'; m.renderOrder = -800; m.frustumCulled = false;
  return m;
}

// ---- Fontana di lava: ogni tanto, poco oltre il bordo, il lago si gonfia e spara in alto un getto di gocce di
// fuoco (strisce mosse) che ricadono ad arco raffreddandosi; si vede dalla camera di gioco, sopra il bordo.
// Funzione pura del tempo (fontana()); le gocce volano nello shader ----
const FONT_P = 8.5, FONT_D = 3.6;
const FONT_POSTI = [[-7.5, -22], [8.5, -24], [-15, -27], [2.5, -29], [15, -31], [-3, -25]];
const FONT_N = 97;                                                  // 14 grumi, 82 gocce, 1 bagliore
function fontana(t) {
  const k = Math.floor(t / FONT_P), f = t - k * FONT_P;
  const h = (i) => hash(k * 5.71 + i * 1.93 + 0.37);
  if (h(1) > 0.88) return null;                                   // ogni tanto salta un giro
  const t0 = 0.3 + h(2) * (FONT_P - FONT_D - 0.6);
  const eta = f - t0;
  if (eta < 0 || eta > FONT_D) return null;
  const p = FONT_POSTI[Math.floor(h(3) * FONT_POSTI.length)];
  return { x: p[0] + (h(4) - 0.5) * 3, z: p[1] + (h(5) - 0.5) * 3, eta, forza: 0.8 + 0.2 * h(6), giro: h(7) * PI * 2, alto: 0.85 + 0.3 * h(8) };
}
function fontanaLava(R, st) {
  const rnd = casuale(5303);
  const vel = new Float32Array(FONT_N * 4), dati = new Float32Array(FONT_N * 4);
  for (let i = 0; i < FONT_N - 1; i++) {
    const grossa = i < 14;                                         // le prime: il cumulo che ribolle alla base
    const a = rnd() * PI * 2, oriz = grossa ? 0.5 + rnd() * 1.2 : 0.5 + 2.8 * rnd() ** 1.3;   // si apre a ombrello
    const su = grossa ? 2.0 + rnd() * 2.2 : 5.5 + 5.0 * rnd();
    vel.set([Math.cos(a) * oriz, su, Math.sin(a) * oriz, grossa ? rnd() * 1.1 : 0.05 + 0.95 * rnd() ** 1.3], i * 4);
    dati.set([grossa ? 0.5 + rnd() * 0.35 : 0.16 + rnd() * 0.26, rnd(), rnd(), 0], i * 4);
  }
  dati.set([5.5, 0, 0, 1], (FONT_N - 1) * 4);                     // l'ultimo: il bagliore sopra la bocca
  const geo = geometriaQuadratini(R, FONT_N, [['aVel', 4, vel], ['aDati', 4, dati]]);
  const uni = { uFont: st.fontana, uGiro: { value: new THREE.Vector2(0, 1) } };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      uniform vec4 uFont;                    // x, z, forza, tempo dall'inizio
      uniform vec2 uGiro;                    // giro delle direzioni, altezza
      attribute vec4 aVel, aDati;
      varying vec2 vUv; varying float vT, vA, vB;
      void main() {
        vUv = uv;
        vB = aDati.w;
        if (aDati.w > 0.5) {                 // bagliore: un alone grande e morbido sopra la bocca
          vec4 mb = modelViewMatrix * vec4(uFont.x, ${(CA.lago + 1.4).toFixed(2)}, uFont.y, 1.0);
          mb.xy += position.xy * aDati.x;
          vA = uFont.z; vT = 0.0;
          gl_Position = uFont.w < 0.0 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mb;
          return;
        }
        float te = uFont.w - aVel.w;
        float c = cos(uGiro.x), s = sin(uGiro.x);
        vec3 v = vec3(aVel.x * c - aVel.z * s, aVel.y * uGiro.y, aVel.x * s + aVel.z * c);
        vec3 p = vec3(uFont.x, ${CA.lago.toFixed(2)}, uFont.y) + v * te - vec3(0.0, 4.9 * te * te, 0.0);
        vA = step(0.0, te) * step(${(CA.lago - 0.15).toFixed(2)}, p.y) * step(0.0, uFont.w);
        vT = clamp(te / 2.2 + aDati.y * 0.25, 0.0, 1.0);
        // striscia mossa: dal punto di adesso a dove era 70 ms fa
        vec3 vel = v - vec3(0.0, 9.8 * te, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec4 mv2 = modelViewMatrix * vec4(p - vel * 0.085, 1.0);
        vec2 d = mv.xy - mv2.xy;
        float l = length(d);
        vec2 dir = l > 1e-4 ? d / l : vec2(0.0, 1.0);
        float g = aDati.x * (1.0 - 0.35 * vT);
        mv.xy += vec2(dir.y, -dir.x) * position.x * g + dir * (position.y * (g + l) - 0.5 * l);   // base diretta: niente facce girate
        gl_Position = projectionMatrix * mv;
        if (vA < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vT, vA, vB;
      ${GLSL_LIN}
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float d = length(q);
        if (vB > 0.5) {
          float b = pow(max(0.0, 1.0 - d), 2.2) * vA * 0.5;
          if (b < 0.004) discard;
          gl_FragColor = vec4(lin(vec3(1.0, 0.5, 0.16)) * b, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        float a = (1.0 - smoothstep(0.35, 1.0, d)) * vA;
        if (a < 0.01) discard;
        // goccia di fuoco: bianca-gialla appena lanciata, poi arancio e rossa mentre si raffredda
        vec3 c = mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.46, 0.1), smoothstep(0.0, 0.5, vT));
        c = mix(c, vec3(0.55, 0.1, 0.03), smoothstep(0.55, 1.0, vT));
        c *= 0.75 + 0.6 * (1.0 - smoothstep(0.0, 0.6, d));
        gl_FragColor = vec4(lin(c) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fontana'; m.frustumCulled = false; m.renderOrder = 3;
  m.userData.aggiorna = (t) => {
    const f = fontana(t);
    if (!f) { st.fontana.value.set(0, -999, 0, -1); m.visible = false; return; }
    m.visible = true;
    // forza per la luce sul lago e sul bordo: sale di colpo, cala piano
    const luce = f.forza * Math.min(1, f.eta / 0.25) * (1 - ss(1.2, FONT_D, f.eta));
    st.fontana.value.set(f.x, f.z, luce, f.eta);
    uni.uGiro.value.set(f.giro, f.alto);
  };
  return m;
}

// ---- Terrazza: griglia che segue la quota (piana dove si combatte, dossi ai lati) fino al bordo, poi lo scalino
// di roccia che scende nel lago. Colore dipinto (luce già dentro) × tessera della crosta; le crepe (alfa della
// texture) respirano: si accendono e si spengono piano, a chiazze ----
function terrazza(R, L, st) {
  // colonne: fitte al centro, rade ai lati
  const xs = [];
  for (let x = -46; x <= 46.001;) { xs.push(x); x += Math.abs(x) < 17 ? 0.45 : 1.4; }
  const nz = 90;
  const pos = [], bordo = [], uv = [], idx = [];
  const nx = xs.length;
  const righe = nz + 1 + 3;
  const us = xs.map((x) => (caSDaX(x) + 1) / 2);                     // colonne non uniformi della texture
  for (let j = 0; j < righe; j++) {
    for (let i = 0; i < nx; i++) {
      const x = xs[i];
      const zb = caBordoZ(x);
      let z, y, db;
      if (j <= nz) {
        const v = j / nz;                                              // 0 vicino (z = 26) → 1 bordo
        z = 26 + (zb - 26) * (1 - (1 - v) ** 1.6);
        y = caQuota(x, z);
        db = z - zb;
      } else {
        const k = j - nz;                                              // lo scalino: giù fino sotto il lago
        const q = caQuota(x, zb);
        z = zb - [0.18, 0.45, 0.75][k - 1];
        y = [q - 0.4, (q + CA.lago) / 2 - 0.15, CA.lago - 1.6][k - 1];
        db = -k * 0.4;
      }
      pos.push(x, y, z);
      bordo.push(db);
      uv.push(us[i], 1 - clamp(caTDaZ(z), 0, 1));                   // righe non uniformi
    }
  }
  for (let j = 0; j < righe - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aBordo', new THREE.Float32BufferAttribute(bordo, 1));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tColore: { value: L.tex('caldera_terrazza.webp', { anisotropia: 4 }) },
      tCrosta: { value: L.tex('caldera_crosta.webp', { ripeti: true, lineare: true, anisotropia: 2 }) },
      tRumore: { value: texturaRumore() }, uPronto: L.pronto,
      uRespiro: st.respiroT, uGuizzo: st.guizzo, uFont: st.fontana,
    },
    vertexShader: /* glsl */`
      uniform vec2 uRespiro;
      uniform vec4 uFont;
      attribute float aBordo;
      varying vec3 vW; varying vec2 vUv; varying float vBordo, vResp, vFont;
      ${GLSL_FBM_T}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vUv = uv; vBordo = aBordo;
        // respiro delle crepe: chiazze lente e larghe (bastano i vertici)
        vec2 p = w.xz * 0.12;
        float b = fbmT(p + vec2(uRespiro.x, 0.0)) * 0.6 + fbmT2(p * 1.7 + vec2(0.0, uRespiro.y)) * 0.4;
        vResp = smoothstep(0.32, 0.68, b);
        // la fontana di lava accende il bordo lì vicino
        vec2 df = w.xz - uFont.xy;
        vFont = uFont.z * exp(-dot(df, df) / 110.0);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tColore, tCrosta;
      uniform float uPronto, uGuizzo;
      varying vec3 vW; varying vec2 vUv; varying float vBordo, vResp, vFont;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      void main() {
        vec4 t = texture2D(tColore, vUv);
        vec3 c = t.rgb;
        float dist = length(vW - cameraPosition);
        // da vicino il basalto: crepette, bollicine, granelli (tessera di 4 m)
        vec3 det = texture2D(tCrosta, vW.xz * 0.25).rgb * 2.0;
        c *= mix(vec3(1.0), det, 1.0 - smoothstep(12.0, 45.0, dist));
        // la brace nelle crepe respira: chiazze lente che si accendono e si spengono
        float resp = vResp, cr = t.a;
        vec3 brace = lin(mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.8, 0.45), smoothstep(0.45, 1.0, cr * resp)));
        c += brace * cr * (0.2 + 1.0 * resp);
        c += lin(vec3(0.55, 0.16, 0.05)) * smoothstep(0.0, 0.5, cr) * resp * 0.3;
        // il lago (e la fontana) accendono da sotto il bordo
        float bordo = exp(-max(vBordo, 0.0) / 1.1);
        c += lin(vec3(0.62, 0.26, 0.08)) * (0.3 + uGuizzo * 0.35 + vFont * 1.6) * bordo;
        // lo scalino di roccia sopra il lago: scuro in alto, acceso d'arancio da sotto
        if (vBordo < 0.0) {
          float giu = smoothstep(-0.7, -1.9, vW.y);
          float vena = fbmT(vec2((vW.x + vW.z) * 0.9, vW.y * 0.35));        // colate verticali sulla parete
          c = lin(mix(vec3(0.16, 0.08, 0.09), vec3(1.0, 0.46, 0.14), giu * 0.85 + 0.15) * (0.7 + 0.6 * vena));
          c *= 0.85 + 0.3 * uGuizzo + vFont * 1.5;
        }
        c = mix(lin(vec3(0.2, 0.17, 0.22)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'terrazza'; m.frustumCulled = false; m.renderOrder = -1200;    // per primo: copre lago e cielo
  return m;
}

// ---- Cristalli di ossidiana ai lati: gruppi di schegge di vetro nero (prismi irregolari con la punta tagliata
// di sbieco), facce nette che riflettono il lago arancio sotto e il cielo viola sopra ----
function geometriaCristalli(posti, seme) {
  const rnd = casuale(seme);
  const pos = [], alt = [];
  let y0 = 0;
  const tri = (a, b, c) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); alt.push(a.y - y0, b.y - y0, c.y - y0); };
  const scheggia = (base, dir, lung, r) => {
    const n = 5 + Math.floor(rnd() * 3);
    const up = dir.clone().normalize();
    const aux = Math.abs(up.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(up, aux).normalize(), w = new THREE.Vector3().crossVectors(up, u);
    const rad = Array.from({ length: n }, () => r * (0.65 + rnd() * 0.55));
    const a0 = rnd() * PI * 2;
    const anello = (h, k) => Array.from({ length: n }, (_, i) => {
      const t = a0 + (i / n) * PI * 2 + (rnd() - 0.5) * 0.25;
      return base.clone().addScaledVector(up, h).addScaledVector(u, Math.cos(t) * rad[i] * k).addScaledVector(w, Math.sin(t) * rad[i] * k);
    });
    const r0 = anello(-r * 1.2, 1.08), r1 = anello(lung * (0.55 + rnd() * 0.2), 0.9 + rnd() * 0.15);
    const punta = base.clone().addScaledVector(up, lung).addScaledVector(u, (rnd() - 0.5) * r * 0.9).addScaledVector(w, (rnd() - 0.5) * r * 0.9);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(r0[i], r0[j], r1[j]); tri(r0[i], r1[j], r1[i]);
      tri(r1[i], r1[j], punta);
    }
  };
  for (const [x, y, z, s] of posti) {
    y0 = y;
    const k = 3 + Math.floor(rnd() * 4);
    const base = new THREE.Vector3(x, y, z);
    const pend = new THREE.Vector3(Math.sign(x) * 0.35 + (rnd() - 0.5) * 0.3, 1, -0.15 + (rnd() - 0.5) * 0.3);
    scheggia(base, pend, 3.2 * s, 0.42 * s);                                          // la più alta
    for (let i = 0; i < k; i++) {
      const a = rnd() * PI * 2, d = (0.35 + rnd() * 0.5) * s;
      const b = base.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d));
      const dir = new THREE.Vector3(Math.cos(a) * (0.4 + rnd() * 0.6), 1, Math.sin(a) * (0.4 + rnd() * 0.6));
      scheggia(b, dir, (0.9 + rnd() * 1.6) * s, (0.2 + rnd() * 0.18) * s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAlt', new THREE.Float32BufferAttribute(alt, 1));
  g.computeVertexNormals();                                                           // non indicizzata: facce nette
  return g;
}
function cristalli(R) {
  const posti = [[-14.6, -9.4, 1.0], [-19, -6, 1.25], [-23.5, 0.5, 1.05], [-13.9, -4.4, 0.42], [-29, -8, 1.5],
    [14.8, -9.9, 1.1], [20.5, -3, 1.35], [25, 3, 0.95], [14.3, -5.4, 0.48], [30, -9, 1.45]].map(([x, z, s]) => [x, caQuota(x, z) - 0.1, z, s]);
  const geo = R(geometriaCristalli(posti, 3131));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uSopra: { value: new THREE.Vector3(0.25, 1, -0.6).normalize() }, uLago: { value: new THREE.Vector3(0, 0.15, -1).normalize() }, uGuizzo: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aAlt;
      varying vec3 vN, vW; varying float vAlt;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vAlt = aAlt; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSopra, uLago; uniform float uGuizzo;
      varying vec3 vN, vW; varying float vAlt;
      ${GLSL_LIN}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        // fratture concoidi: increspature curve sulle facce, così il riflesso non è una tinta unita
        float r1 = sin(dot(vW, vec3(5.3, 7.1, 4.4)) + 1.7 * sin(dot(vW, vec3(-3.1, 2.3, 6.7))));
        float r2 = sin(dot(vW, vec3(-8.9, 4.7, 7.9)) + 1.3);
        n = normalize(n + 0.17 * vec3(r1, r2, r1 * r2));
        vec3 r = reflect(-v, n);
        // ambiente riflesso: lago arancio sotto l'orizzonte (con la riga calda), cielo viola scuro sopra
        float e = r.y;
        vec3 amb = mix(vec3(0.7, 0.26, 0.08) * (0.85 + 0.15 * uGuizzo), vec3(0.09, 0.065, 0.15), smoothstep(-0.1, 0.2, e));
        amb += vec3(1.0, 0.58, 0.28) * exp(-pow((e + 0.03) / 0.05, 2.0)) * 0.55;
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 c = vec3(0.03, 0.024, 0.045) + amb * fres * 0.9;
        // lampi di luce sulle facce: viola dall'alto dietro, arancio dal lago
        c += vec3(0.78, 0.7, 1.0) * pow(max(dot(n, normalize(uSopra + v)), 0.0), 110.0) * 1.1;
        c += vec3(1.0, 0.62, 0.3) * pow(max(dot(n, normalize(uLago + v)), 0.0), 60.0) * 0.7;
        // al piede il bagliore delle crepe
        c += vec3(0.6, 0.16, 0.04) * exp(-vAlt * 1.8) * (0.45 + 0.25 * uGuizzo);
        gl_FragColor = vec4(lin(c), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cristalli'; m.frustumCulled = false;
  m.userData.uni = mat.uniforms;
  return m;
}

// ---- Vapore: sbuffi delle fumarole e nuvole di vapore ai piedi delle cascate. Ogni sbuffo sale, si allarga e
// sfuma in un giro di 7 s, sfasato dagli altri ----
const VAP_P = 7;
function vapori(R, st) {
  const sorgenti = [];
  for (const [x, z] of CA.fumarole) sorgenti.push([x, caQuota(x, z) + 0.05, z, 0.7, 0.85, 10]);
  // ai piedi delle cascate: vapore caldo (acceso da sotto) che sale lungo la parete da ogni lingua che entra nel lago
  CA.cascate.forEach(([th], k) => {
    for (const [X, w] of CASC_PIEDI[k]) { suArco(th + X / 150 / GR, 145, CA.lago + 0.3); sorgenti.push([_p.x, _p.y, _p.z, 3.5 + w * 0.9, 2.6, 4, 1]); }
  });
  const n = sorgenti.reduce((s, x) => s + x[5], 0);
  const base = new Float32Array(n * 4), dati = new Float32Array(n * 4);
  const rnd = casuale(4401);
  let i = 0;
  for (const [x, y, z, sc, su, k, caldo = 0] of sorgenti) {
    for (let j = 0; j < k; j++, i++) {
      base.set([x + (rnd() - 0.5) * sc * 0.3, y, z + (rnd() - 0.5) * sc * 0.3, sc * (0.8 + rnd() * 0.5)], i * 4);
      dati.set([j / k + rnd() * 0.08, su * (0.8 + rnd() * 0.4), (rnd() - 0.5) * 0.4, caldo + rnd() * 0.99], i * 4);
    }
  }
  const geo = geometriaQuadratini(R, n, [['aBase', 4, base], ['aDati', 4, dati]]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, uFase: st.vapore, uVento: st.vento },
    vertexShader: /* glsl */`
      uniform float uFase, uVento;
      attribute vec4 aBase, aDati;
      varying vec2 vUv; varying float vA, vT, vS, vC;
      void main() {
        vUv = uv;
        float tau = fract(uFase + aDati.x);
        vT = tau; vS = fract(aDati.w); vC = floor(aDati.w);
        vec3 p = aBase.xyz + vec3(aDati.z * aBase.w + uVento * tau * tau * aBase.w, aDati.y * tau * 7.0, 0.0);
        float s = aBase.w * (0.6 + 2.6 * tau);
        vA = smoothstep(0.0, 0.12, tau) * (1.0 - smoothstep(0.45, 1.0, tau));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * s;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vA, vT, vS, vC;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        vec2 q = vUv - 0.5;
        float d = length(q) * 2.0;
        float n = fbmT(vUv * 2.0 + vec2(vS * 7.0, -vT * 1.5)) * 0.65 + fbmT2(vUv * 4.2 + vS * 3.0) * 0.35;
        float a = (1.0 - smoothstep(0.1, 1.0, d + (n - 0.5) * 1.0)) * vA * (0.32 + 0.2 * vC);
        if (a < 0.004) discard;
        // vapore acceso di caldo da sotto, viola in cima (quello delle cascate più acceso: è sopra la lava)
        vec3 c = mix(vec3(0.82, 0.46, 0.34), vec3(0.46, 0.4, 0.54), smoothstep(0.1, 0.85, vUv.y * 0.5 + vT * 0.8));
        c = mix(c, vec3(1.0, 0.62, 0.4), vC * (1.0 - smoothstep(0.2, 0.9, vT)) * 0.7);
        gl_FragColor = vec4(lin(c), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'vapore'; m.frustumCulled = false; m.renderOrder = 2;
  return m;
}

function costruisciCaldera(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-caldera';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  const L = caricatore(R, CARTELLA);
  // fasi animate (si riavvolgono: vedi in cima al file)
  const st = {
    fumi: { value: 0 }, bolle: { value: new THREE.Vector2() }, lampo: { value: new THREE.Vector4(0, 0, 0, 9) }, stelle: { value: 0 },
    bagliore: { value: 0.5 }, sale: { value: new THREE.Vector2() }, lampoColonna: { value: 0 },
    deriva: { value: new THREE.Vector2() }, respiro: { value: new THREE.Vector2() }, fase: { value: 0 },
    bolle4: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 1, 0)),
    respiroT: { value: new THREE.Vector2() }, guizzo: { value: 0 }, vapore: { value: 0 }, vento: { value: 0 },
    fontana: { value: new THREE.Vector4(0, -999, 0, -1) }, flusso: { value: 0 }, tSchizzi: { value: 0 },
  };
  aggiornamenti.push((dt, t) => {
    tempo.value = t;
    st.fumi.value = giro(t * 0.0012, 1);
    st.bolle.value.set(giro(t * 0.02, 8), giro(t * 0.013, 8));
    st.stelle.value = giro(t * 1.7, PI * 2);
    st.bagliore.value = 0.55 + 0.25 * Math.sin(giro(t * 0.9, PI * 2)) + 0.2 * Math.sin(giro(t * 2.3, PI * 2) + 1.0);
    st.sale.value.set(giro(t * 0.07, 8), giro(t * 0.16, 8));
    st.deriva.value.set(giro(t * 0.0014, 2), giro(-t * 0.0006, 2));
    st.respiro.value.set(giro(t * 0.031, 8), giro(t * 0.017, 8));
    st.fase.value = giro(t * 0.6, PI * 2);
    st.respiroT.value.set(giro(t * 0.045, 8), giro(t * 0.03, 8));
    st.guizzo.value = 0.6 + 0.25 * Math.sin(giro(t * 3.1, PI * 2)) + 0.15 * Math.sin(giro(t * 7.3, PI * 2));
    st.vapore.value = giro(t / VAP_P, 1);
    st.vento.value = 0.6 + 0.5 * Math.sin(giro(t * 0.21, PI * 2));
    st.flusso.value = giro(t, 8);
    st.tSchizzi.value = giro(t, SCHIZZI_P);
  });

  // Luci per i lottatori: calda e morbida da davanti a sinistra (le crepe e il riverbero), controluce viola
  // fredda da sopra dietro, il lago arancio da dietro e da sotto; emisfero viola sopra, brace sotto.
  const luce = new THREE.DirectionalLight('#ffc29a', 1.55);
  luce.position.set(-7, 6, 12);
  const contro = new THREE.DirectionalLight('#a796ff', 1.25);
  contro.position.set(5, 12, -10);
  const lago = new THREE.DirectionalLight('#ff7a3a', 0.75);
  lago.position.set(0, -2, -12);
  const emisfero = new THREE.HemisphereLight('#6e5ea8', '#9a4a2a', 1.15);
  gruppo.add(luce, contro, lago, emisfero);
  const nebbia = new THREE.Fog('#2c1420', 70, 460);

  const cielo = cieloCaldera(R, L, st);
  gruppo.add(cielo.mesh);
  gruppo.add(creaArco(R, L.tex('caldera_vulcano.webp'), tempo, L.pronto, { ...CA.vulcano, nome: 'vulcano', ordine: -950, tremolio: [0.0005, -6, 14, 0.5] }));
  const fulmini = fulminiNube(R, L);
  gruppo.add(fulmini);
  aggiornamenti.push((dt, t) => fulmini.userData.aggiorna(t, st));
  gruppo.add(colonnaEruzione(R, L, st));
  gruppo.add(creaArco(R, L.tex('caldera_lontane.webp'), tempo, L.pronto, { ...CA.lontane, nome: 'pareti-lontane', ordine: -900, tremolio: [0.0007, -2, 12, 0.6] }));
  gruppo.add(creaArco(R, L.tex('caldera_vicine.webp'), tempo, L.pronto, { ...CA.vicine, nome: 'pareti-vicine', ordine: -850, tremolio: [0.0006, -2, 8, 0.9] }));
  gruppo.add(cascateLava(R, L, st));
  gruppo.add(lagoLava(R, L, st));
  gruppo.add(schizziCascate(R, st));
  const bolle = bolleLago(R, L, st);
  gruppo.add(bolle);
  aggiornamenti.push((dt, t) => bolle.userData.aggiorna(t));
  const font = fontanaLava(R, st);
  gruppo.add(font);
  aggiornamenti.push((dt, t) => font.userData.aggiorna(t));

  // foschia calda che scorre bassa sul lago
  gruppo.add(creaVeli(R, [
    { x: -20, y: CA.lago - 0.5, z: -34, w: 120, h: 7, colore: '#ff8a48', alfa: 0.26, vel: 0.35, scala: 0.03, seme: 1.3, basso: 0.2, cima: 0.55 },
    { x: 30, y: CA.lago - 1, z: -62, w: 170, h: 12, colore: '#f0703a', alfa: 0.3, vel: 0.25, scala: 0.022, seme: 2.9, basso: 0.2, cima: 0.55 },
    { x: -40, y: CA.lago - 1, z: -110, w: 260, h: 18, colore: '#c8502e', alfa: 0.36, vel: 0.2, scala: 0.016, seme: 4.4, basso: 0.2, cima: 0.5 },
    { x: 0, y: CA.lago - 1, z: -140, w: 300, h: 26, colore: '#e0683a', alfa: 0.22, vel: 0.15, scala: 0.012, seme: 6.1, basso: 0.15, cima: 0.45 },
  ], tempo, 'foschia-del-lago', { ordine: -820 }));

  gruppo.add(terrazza(R, L, st));
  const crist = cristalli(R);
  gruppo.add(crist);
  aggiornamenti.push(() => { crist.userData.uni.uGuizzo.value = st.guizzo.value; });
  gruppo.add(vapori(R, st));

  // braci che salgono a spirale col caldo, cenere grigia che scende piano
  const braci = creaParticelle(R, {
    n: 150, seme: 7101, tempo, nome: 'braci', min: [-40, -2, -46], taglia: [80, 18, 48], dim: [0.05, 0.13], allunga: 1.5,
    vento: [0.15, 1, 0], colore: '#ffb24a', colore2: '#ff5a1a', opacita: 1, oscilla: [0.9, 0.25, 0.9], lampeggio: 1.1, forma: 1, additivo: true,
  });
  const cenere = creaParticelle(R, {
    n: 220, seme: 7102, tempo, nome: 'cenere', min: [-42, -2, -50], taglia: [84, 22, 54], dim: [0.04, 0.085],
    vento: [1, -0.3, 0], colore: '#8c8088', colore2: '#5e5462', opacita: 0.65, oscilla: [0.7, 0.2, 0.7],
  });
  gruppo.add(braci, cenere);
  aggiornamenti.push((dt, t) => {
    // spostamenti lineari nel tempo (lo shader riavvolge ogni particella nella sua scatola)
    braci.userData.u.uSposta.value.set(t * 0.35, t * 1.25, 0);
    braci.userData.u.uRaffica.value = 0.3;
    cenere.userData.u.uSposta.value.set(t * 0.45, -t * 0.32, t * 0.08);
  });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = caBordoZ(0);

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 6611, detriti: ['#2a2230', '#3a3040', '#ff7a2a', '#ffb24a', '#141018', '#5a4a5e'], polvere: ['#5e4e58', '#ff9a50'] },
  };
}

registraArena({
  id: 'caldera',
  nome: 'Caldera di Brace',
  descrizione: 'Una terrazza di lava raffreddata dentro una caldera, di notte: il lago di lava che ribolle sotto il bordo, cascate di fuoco dalle pareti e in fondo il vulcano che erutta tra i fulmini.',
  coloreTema: '#ff6a2b',
}, costruisciCaldera);

// =============================================================================================
// FARO DELLA TEMPESTA
// Notte di tempesta sul mare. Si combatte sulla testa di un molo di grossi blocchi di granito bagnati e lucidi, con le
// pozzanghere che riflettono il cielo e il faro; il molo finisce dietro i lottatori e oltre c'è il mare grosso: onde
// lunghe che rotolano verso il molo, spuma sulle creste, e quando un'onda sbatte sul muro o sugli scogli lo spruzzo
// sale e ricade. A sinistra, su uno scoglio alto, il faro bianco a fasce rosse col fascio che gira nella pioggia; in
// cielo il banco basso delle nuvole con lo squarcio della luna; a destra la costa di scogliere col paese.
// Animazioni: onde e spuma, spruzzi a tempo con le onde (e le gocce che ricadono sul molo), pioggia obliqua che cambia
// inclinazione con le raffiche, cerchi nelle pozzanghere, fascio del faro che gira (bagliore quando punta verso di noi),
// fulmini ogni 6-12 s (le nuvole si accendono da dentro, la scena si schiarisce un attimo), nuvole che ribollono,
// nuvolaglia bassa che corre, cortine di pioggia lontane, lanterna del molo che dondola, foschia sul mare.
// =============================================================================================
const FA = {
  mare: -2.4,
  luna: [-10, 11],                                   // yaw, elevazione (gradi): la stessa di pittura.py (FA_LUNA)
  faro: [-34, -62],                                  // x, z dell'asse del faro
  alza: 1.4,                                         // il faro sta in cima a uno scoglio alto: tutto alzato di tanto
  lanterna: 18.2 + 1.4,                              // quota del centro della lanterna
  nubi: { yaw: [-100, 100], el: [0, 36] },          // finestra del banco di nuvole (FA_NUBI in pittura.py)
  costa: { r: 260, y0: -10, y1: 56 },
  molo: [-18, 18, -8, 22],                           // regione dipinta della pianta del molo
  fine: -6.5, lato: 17, angolo: 3,                   // fine del molo, mezza larghezza, raggio degli angoli lontani
  lampione: [14.7, 0, -5.7],                         // il lampione del molo (base del palo)
};
const DIR_LUNA = new THREE.Vector3(Math.sin(FA.luna[0] * GR) * Math.cos(FA.luna[1] * GR), Math.sin(FA.luna[1] * GR),
  -Math.cos(FA.luna[0] * GR) * Math.cos(FA.luna[1] * GR));
const DIR_CHIAVE = new THREE.Vector3(-8, 10, 6).normalize();          // la luce «di scena» dei lottatori
const LANTERNA = new THREE.Vector3(FA.faro[0], FA.lanterna, FA.faro[1]);
const GANCIO = new THREE.Vector3(FA.lampione[0] - 0.72, 3.02, FA.lampione[2]);  // perno della lanterna che dondola

// Onde di Gerstner (direzione verso cui vanno, lunghezza d'onda, ampiezza): arrivano dal largo verso il molo. Le fasi
// (ω t) le calcola il JS e le riavvolge su 2π; lo stesso conto dice quando una cresta sbatte sul muro (spruzzi).
const ONDE = [[0.27, 1, 34, 0.85], [-0.42, 1, 17, 0.5], [0.6, 1, 10.5, 0.3], [-0.12, 1, 6.2, 0.16], [0.85, 0.55, 3.7, 0.075]]
  .map(([dx, dz, l, a]) => { const n = Math.hypot(dx, dz), k = 2 * PI / l; return { dx: dx / n, dz: dz / n, l, k, a, w: Math.sqrt(9.81 * k) }; });
const Q_ONDE = 1.0;                                    // Σ Q·k·a ≈ 0,8: creste aguzze, mai a cappio
const GLSL_ONDE = /* glsl */`
  uniform vec4 uOnde[5];
  uniform float uFasi[5];
  const float Q_ONDE = ${Q_ONDE.toFixed(2)};`;

// vento: forza orizzontale (m/s) e il suo integrale (spostamento della pioggia), funzioni pure del tempo
const VENTO = [[1.6, 0.37, 0.0], [1.1, 0.83, 1.3], [0.6, 1.9, 0.4]];
function ventoX(t) { let v = 3.0; for (const [a, w, f] of VENTO) v += a * Math.sin(w * t + f); return v; }
function ventoXInt(t) { let v = 3.0 * t; for (const [a, w, f] of VENTO) v -= (a / w) * Math.cos(w * t + f); return v; }

// distanza dal bordo del molo (negativa dentro), come fa_molo_sdf in pittura.py
const GLSL_MOLO = /* glsl */`
  float sdfMolo(vec2 p) {
    vec2 u = vec2(abs(p.x) - ${(FA.lato - FA.angolo).toFixed(1)}, ${(FA.fine + FA.angolo).toFixed(1)} - p.y);
    return length(max(u, 0.0)) + min(max(u.x, u.y), 0.0) - ${FA.angolo.toFixed(1)};
  }`;
// direzione → coordinate del cielo dipinto e della finestra delle nuvole
const GLSL_CIELO_FARO = /* glsl */`
  vec2 uvCielo(float yaw, float el) { return vec2(yaw / 6.2831853 + 0.5, (el + 12.0) / 90.0); }
  vec2 uvNubi(float yd, float el) { return vec2((yd - (${FA.nubi.yaw[0].toFixed(1)})) / ${(FA.nubi.yaw[1] - FA.nubi.yaw[0]).toFixed(1)}, el / ${FA.nubi.el[1].toFixed(1)}); }`;

// Unisce geometrie non indicizzate (posizioni, normali) aggiungendo un numero per parte.
function unisci(R, parti) {
  let n = 0;
  const pronte = parti.map(([g, parte, extra]) => {
    const gg = g.index ? g.toNonIndexed() : g;
    if (!gg.attributes.normal) gg.computeVertexNormals();
    n += gg.attributes.position.count;
    return [gg, parte, extra ?? 0, g];
  });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), par = new Float32Array(n), ext = new Float32Array(n);
  let o = 0;
  for (const [gg, parte, extra, g] of pronte) {
    const c = gg.attributes.position.count;
    pos.set(gg.attributes.position.array, o * 3);
    nor.set(gg.attributes.normal.array, o * 3);
    if (gg.attributes.uv) uv.set(gg.attributes.uv.array, o * 2);
    par.fill(parte, o, o + c);
    ext.fill(extra, o, o + c);
    o += c;
    if (gg !== g) gg.dispose();
    g.dispose();
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aParte', new THREE.BufferAttribute(par, 1));
  geo.setAttribute('aExtra', new THREE.BufferAttribute(ext, 1));
  return geo;
}
const piatta = (g) => { const gg = g.toNonIndexed(); g.dispose(); gg.computeVertexNormals(); return gg; };

// ---- Cielo: tinta dipinta, luna nello squarcio (disco con i mari e l'alone), banco di nuvole che ribolle piano e si
// accende da dentro coi fulmini, nuvolaglia bassa che corre col vento ----
function cieloFaro(R, L, st) {
  const uni = {
    tCielo: { value: L.tex('faro_cielo.webp', { ripetiX: true, anisotropia: 1 }) },
    tNubi: { value: L.tex('faro_nubi.webp', { anisotropia: 1 }) },
    tScud: { value: L.tex('faro_scud.webp', { ripetiX: true, anisotropia: 1 }) },
    tRumore: { value: texturaRumore() },
    uPronto: L.pronto, uScud: st.scud, uBolle: st.bolle, uLampo: st.lampo, uFlash: st.flash,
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
      uniform sampler2D tCielo, tNubi, tScud;
      uniform float uPronto, uScud, uFlash;
      uniform vec2 uBolle;
      uniform vec4 uLampo;
      varying vec3 vDir;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      ${GLSL_CIELO_FARO}
      void main() {
        vec3 d = normalize(vDir);
        float yaw = atan(d.x, -d.z);
        float yd = degrees(yaw);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 c = texture2D(tCielo, uvCielo(yaw, el)).rgb;
        // la luna: disco coi mari, alone largo
        vec2 dm = vec2((yd - (${FA.luna[0].toFixed(1)})) * cos(radians(el)), el - ${FA.luna[1].toFixed(1)});
        float rm = length(dm);
        c += lin(vec3(0.42, 0.5, 0.68)) * exp(-rm * rm / 10.0) * 0.5 + lin(vec3(0.24, 0.3, 0.44)) * exp(-rm / 7.0) * 0.35;
        if (rm < 1.0) {
          float mari = fbmT(dm * 1.7 + 3.0);
          vec3 luna = lin(vec3(0.94, 0.96, 1.0)) * (1.5 - 0.45 * smoothstep(0.45, 0.62, mari));
          c = mix(c, luna, 1.0 - smoothstep(0.9, 1.0, rm));
        }
        // banco di nuvole
        vec2 un = uvNubi(yd, el);
        if (un.x > 0.0 && un.x < 1.0 && un.y > 0.0 && un.y < 1.0) {
          vec2 wp = vec2(yd, el * 1.7) * 0.07;
          vec2 w = vec2(fbmT(wp + uBolle), fbmT2(wp - uBolle.yx)) - 0.5;
          vec4 n = texture2D(tNubi, un + w * vec2(0.0028, 0.007) * smoothstep(1.0, 12.0, el));
          float lum = dot(n.rgb, vec3(0.3, 0.5, 0.2));
          float dl = length(vec2(yd - uLampo.x, (el - uLampo.y) * 1.3)) / uLampo.w;
          n.rgb += lin(vec3(0.72, 0.76, 1.0)) * uLampo.z * exp(-dl * dl) * clamp(0.4 + lum * 14.0, 0.0, 2.2);
          n.rgb *= 1.0 + uFlash * 1.6;
          c = mix(c, n.rgb, n.a);
        }
        c *= 1.0 + uFlash * 0.7;
        // nuvolaglia bassa (fascia che si ripete ogni 120° e corre col vento)
        float vn = (el + 2.0) / 48.0;
        if (vn > 0.0 && vn < 1.0) {
          vec4 s = texture2D(tScud, vec2(yd / 120.0 + uScud, vn));
          s.rgb *= 1.0 + uFlash * 1.4;
          c = mix(c, s.rgb, s.a * 0.92);
        }
        c = mix(lin(mix(vec3(0.16, 0.2, 0.26), vec3(0.06, 0.08, 0.11), smoothstep(-5.0, 30.0, el))), c, uPronto);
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
  return { mesh: m, tCielo: uni.tCielo.value, tNubi: uni.tNubi.value };
}

// ---- La costa dipinta su un arco (come creaArco), che il lampo schiarisce. L'arco si ferma appena sopra la roccia
// dipinta (COSTA_PROFILO: la quota più alta in centesimi per 128 fasce della texture, da profilo_costa() in
// pittura.py): così non si disegna il cielo trasparente ----
const COSTA_PROFILO = [37, 36, 36, 36, 38, 38, 38, 35, 34, 36, 38, 37, 37, 37, 35, 33, 31, 28, 24, 19, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11, 45,
  48, 47, 50, 61, 61, 60, 58, 48, 49, 54, 54, 60, 70, 75, 79, 78, 76, 76, 76, 100, 100, 85, 85, 81, 79, 80, 77, 76, 77, 75, 74, 74,
  69, 59, 42, 21, 0, 0, 0, 20, 27, 35, 46, 55, 61, 63, 63, 62, 62, 69, 69, 66, 63, 60, 61];
function costaFaro(R, L, st) {
  const { r, y0, y1 } = FA.costa;
  const n = 160, nb = COSTA_PROFILO.length;
  const us = Array.from({ length: n + 1 }, (_, i) => uDaTheta(-TH_MAX + (2 * TH_MAX * i) / n));
  // quota della cima di un vertice: la più alta delle fasce toccate dai due tratti accanto (più un margine)
  const cima = (ua, ub) => {
    let m = 0;
    for (let b = Math.max(0, Math.floor(ua * nb) - 1); b <= Math.min(nb - 1, Math.floor(ub * nb) + 1); b++) m = Math.max(m, COSTA_PROFILO[b]);
    return m ? Math.min(1, m / 100 + 0.02) : 0;
  };
  const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
  for (let i = 0; i <= n; i++) {
    const th = -TH_MAX + (2 * TH_MAX * i) / n, u = us[i];
    const x = Math.sin(th * GR) * r, z = ZC - Math.cos(th * GR) * r;
    const f = cima(us[Math.max(0, i - 1)], us[Math.min(n, i + 1)]);
    pos.set([x, y0, z, x, y0 + (y1 - y0) * f, z], i * 6);
    uv.set([u, 0, u, f], i * 4);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tMappa: { value: L.tex('faro_costa.webp', { anisotropia: 1 }) }, uPronto: L.pronto, uFlash: st.flash },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tMappa; uniform float uPronto, uFlash;
      varying vec2 vUv;
      ${GLSL_LIN}
      void main() {
        vec4 t = texture2D(tMappa, vUv);
        float a = t.a * uPronto;
        if (a < 0.003) discard;
        vec3 c = t.rgb * (1.0 + uFlash * 1.5) + lin(vec3(0.3, 0.36, 0.5)) * uFlash * 0.25;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'costa'; m.renderOrder = -660; m.frustumCulled = false;
  return m;
}

// ---- Il mare: griglia polare attorno a (0, ZC), fitta vicino; onde di Gerstner nel vertice (le piccole spariscono
// lontano, dove la griglia è rada), normali per pixel. Riflesso del cielo (Fresnel), luccichio della luna, creste
// trasparenti verdi in controluce, spuma sulle creste e strisce del vento, spuma che batte contro il molo e gli scogli.
// Lontano sfuma nel colore dell'orizzonte preso dal cielo dipinto ----
function mareFaro(R, L, st, cielo) {
  const nT = 168, nR = 108, r0 = 7, r1 = 254, thMax = 118;
  const pos = new Float32Array((nT + 1) * (nR + 1) * 3), idx = [];
  for (let j = 0; j <= nR; j++) {
    const r = r0 * (r1 / r0) ** (j / nR);
    for (let i = 0; i <= nT; i++) {
      const th = (-thMax + (2 * thMax * i) / nT) * GR;
      pos.set([Math.sin(th) * r, FA.mare, ZC - Math.cos(th) * r], (j * (nT + 1) + i) * 3);
    }
  }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nT; i++) {
    const a = j * (nT + 1) + i, b = a + 1, c = a + nT + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);                          // facce verso l'alto (si guarda il mare da sopra)
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const scogli = SCOGLI.map(([x, z, , sx, sz], i) => new THREE.Vector4(x, z, Math.max(sx, sz) * 0.8, (i * 2.4) % (2 * PI)));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tCielo: { value: cielo.tCielo }, tNubi: { value: cielo.tNubi }, tRumore: { value: texturaRumore() },
      uOnde: st.onde, uFasi: st.fasi, uPronto: L.pronto, uFlash: st.flash, uScorri: st.scorri, uGira: st.gira,
      uLuna: { value: DIR_LUNA }, uLanterna: { value: LANTERNA }, uScogli: { value: scogli },
    },
    vertexShader: /* glsl */`
      ${GLSL_ONDE}
      uniform vec4 uScogli[${SCOGLI.length}];
      uniform float uGira;
      uniform sampler2D tCielo;
      uniform vec3 uLanterna;
      varying vec3 vW; varying vec2 vP0; varying float vAlt;
      varying vec3 vGr; varying vec3 vUrto; varying vec3 vOrizz; varying vec4 vLant;
      ${GLSL_MOLO}
      ${GLSL_CIELO_FARO}
      void main() {
        vec4 w0 = modelMatrix * vec4(position, 1.0);
        vec2 p = w0.xz;
        float r = length(p - cameraPosition.xz);
        vec3 off = vec3(0.0);
        vec3 gr = vec3(0.0);
        float s1 = 0.0;
        for (int i = 0; i < 5; i++) {
          vec4 o = uOnde[i];
          float lam = 6.2831853 / o.z;
          float a = o.w * (1.0 - smoothstep(lam * 3.0, lam * 6.5, r));
          float th = o.z * dot(o.xy, p) - uFasi[i];
          float s = sin(th), c = cos(th);
          off.xz += o.xy * (Q_ONDE * a * c);
          off.y += a * s;
          // le due onde lunghe: pendenza e compressione qui nel vertice (variano piano), le altre nel pixel
          if (i < 2) {
            float wa = o.z * o.w * (1.0 - smoothstep(lam * 5.0, lam * 10.0, r));
            gr += vec3(-o.x * wa * c, -Q_ONDE * wa * s, -o.y * wa * c);
            if (i == 0) s1 = s;
          }
        }
        vec3 w = w0.xyz + off;
        vW = w; vP0 = p; vAlt = off.y; vGr = gr;
        // schiuma contro il muro del molo (più piena quando arriva la cresta) e attorno agli scogli: lì non un anello
        // pari ma a lobi che girano piano (i mulinelli), con le scie strappate dietro, nel verso delle onde
        float urto = exp(-max(sdfMolo(w.xz), 0.0) / 1.5) * (0.35 + 0.65 * smoothstep(0.2, 1.0, s1));
        float urtoS = 0.0;
        vec2 wd = uOnde[0].xy;
        for (int i = 0; i < ${SCOGLI.length}; i++) {
          vec2 rel = w.xz - uScogli[i].xy;
          float d = length(rel * vec2(1.0, 0.8)) - uScogli[i].z;
          if (d < 12.0) {
            float an = atan(rel.y, rel.x), se = uScogli[i].w;
            float lobi = 0.5 + 0.28 * sin(3.0 * an + se + uGira) + 0.22 * sin(5.0 * an - 2.0 * se - 2.0 * uGira);
            float dietro = max(dot(rel, wd), 0.0) / max(length(rel), 0.001);
            float scia = dietro * dietro * (0.55 + 0.45 * sin(7.0 * an + 3.0 * se - uGira));
            urtoS += exp(-max(d, 0.0) / (0.8 + 1.8 * lobi + 3.4 * scia)) * (0.3 + 0.7 * smoothstep(0.0, 1.0, s1)) * (0.4 + 0.6 * lobi);
          }
        }
        // foschia verso l'orizzonte: dove guardare nel cielo dipinto e quanto
        vec3 dv = w - cameraPosition;
        float dist = length(dv);
        float f = 1.0 - exp(-max(dist - 25.0, 0.0) / 150.0);
        f = max(f, smoothstep(205.0, 250.0, length(w.xz - vec2(0.0, ${ZC.toFixed(1)}))));
        vUrto = vec3(min(urto, 1.0), clamp(f, 0.0, 1.0), min(urtoS, 1.0));
        vOrizz = texture2D(tCielo, uvCielo(atan(dv.x, -dv.z), -1.0)).rgb;
        vec3 dl = uLanterna - w;
        vLant = vec4(normalize(dl), exp(-length(dl.xz) / 70.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCielo, tNubi;
      uniform float uPronto, uFlash;
      uniform vec2 uScorri;
      uniform vec3 uLuna, uLanterna;
      ${GLSL_ONDE}
      varying vec3 vW; varying vec2 vP0; varying float vAlt;
      varying vec3 vGr; varying vec3 vUrto; varying vec3 vOrizz; varying vec4 vLant;
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      ${GLSL_CIELO_FARO}
      void main() {
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(vW - cameraPosition);
        float fp = length(fwidth(vP0)) + 0.001;
        // normale: le onde lunghe dal vertice, le tre piccole qui (quelle più piccole del pixel spariscono);
        // la compressione J (creste) è la componente verticale prima delle increspature
        vec3 N = vec3(vGr.x, 1.0 + vGr.y, vGr.z);
        for (int i = 2; i < 5; i++) {
          vec4 o = uOnde[i];
          float lam = 6.2831853 / o.z;
          float wa = o.z * o.w * (1.0 - smoothstep(lam * 0.08, lam * 0.25, fp));
          float th = o.z * dot(o.xy, vP0) - uFasi[i];
          float s = sin(th), c = cos(th);
          N -= vec3(o.x * c, Q_ONDE * s, o.y * c) * wa;
        }
        float J = N.y;
        // increspature del vento (tre rumori per lettura)
        float lr = 1.0 - smoothstep(0.6, 3.0, fp);
        vec3 t1 = texture2D(tRumore, (vW.xz * vec2(0.22, 0.32) + uScorri) * 0.125).rgb;
        vec3 t2 = texture2D(tRumore, (vW.xz * vec2(0.7, 0.9) + uScorri * 1.7) * 0.125).rgb;
        vec2 rp = (t1.rg - 0.5) + (t2.gb - 0.5) * 0.7;
        N.xz += rp * 0.55 * lr;
        N = normalize(N);
        float ndv = max(dot(N, v), 0.0);
        float q1 = 1.0 - ndv, q2 = q1 * q1;
        float F = 0.02 + 0.98 * q2 * q2 * q1;
        vec3 r = reflect(-v, N);
        r.y = abs(r.y);
        float ry = atan(r.x, -r.z), re = degrees(asin(clamp(r.y, 0.0, 1.0)));
        vec3 cielo = texture2D(tCielo, uvCielo(ry, re)).rgb;
        vec2 un = uvNubi(degrees(ry), re);
        if (un.x > 0.0 && un.x < 1.0 && un.y < 1.0) { vec4 n = texture2D(tNubi, un, 1.0); cielo = mix(cielo, n.rgb, n.a); }
        cielo *= 0.55 * (1.0 + uFlash * 3.0);
        // acqua scura; creste più chiare e verdi in controluce (la luna è dietro le onde)
        vec3 acqua = lin(vec3(0.04, 0.085, 0.1));
        float cresta = smoothstep(-0.2, 0.9, vAlt);
        float contro = pow(max(dot(-v, normalize(vec3(uLuna.x, 0.0, uLuna.z))), 0.0), 2.0);
        acqua += lin(vec3(0.14, 0.32, 0.31)) * cresta * (0.25 + 0.75 * contro) * (0.35 + 0.65 * smoothstep(0.2, 0.7, ndv + 0.3));
        vec3 c = mix(acqua, cielo, F);
        // luccichio della luna (tante faccette piccole) e della lanterna del faro
        vec3 Hm = normalize(uLuna + v);
        float ndh = max(dot(N, Hm), 0.0);
        float mg = mix(900.0, 70.0, smoothstep(15.0, 170.0, dist));
        float gl = pow(ndh, mg) * (mg + 8.0) / 64.0 * 0.85 + pow(ndh, 40.0) * 0.12;
        c += lin(vec3(0.85, 0.9, 1.0)) * gl;
        float gL = pow(max(dot(N, normalize(vLant.xyz + v)), 0.0), 500.0) * 5.0 * vLant.w;
        c += lin(vec3(1.0, 0.8, 0.5)) * gL;
        // spuma (tre letture del rumore, tre rumori l'una)
        vec2 wd = uOnde[0].xy, wp = vec2(wd.y, -wd.x);
        float u = dot(vW.xz, wp), lv = dot(vW.xz, wd);           // lungo la cresta, nel verso delle onde
        vec3 A = texture2D(tRumore, vec2(u * 0.05, lv * 0.05) * 0.125 + uScorri * 0.008 + 0.37).rgb;   // macchie e tratti
        vec3 B = texture2D(tRumore, vec2(u * 0.42, lv * 0.5) * 0.125 - uScorri * 0.04).rgb;            // venature, rottura
        vec3 C = texture2D(tRumore, vec2(u * 0.9, lv * 1.1) * 0.125 + uScorri * 0.06 + 0.46).rgb;      // venature fini
        float rotto = B.r, nf = B.b, nf2 = C.g;
        // 1) le creste che si rompono: dove le onde si sommano e l'acqua si comprime
        float sch = smoothstep(0.6, 0.3, J + (rotto - 0.5) * 0.35) * (0.7 + 0.3 * rotto);
        // 2) la spuma lasciata dalle creste delle due onde lunghe: un merletto a venature che si apre e si spegne,
        //    a macchie (in certi tratti c'è, in altri no)
        float th0 = uOnde[0].z * dot(uOnde[0].xy, vP0) - uFasi[0], th1 = uOnde[1].z * dot(uOnde[1].xy, vP0) - uFasi[1];
        float dopo0 = mod(1.5707963 - th0, 6.2831853), dopo1 = mod(1.5707963 - th1, 6.2831853);
        float scia = exp(-dopo0 / 1.6) * smoothstep(0.0, 0.25, dopo0) + 0.7 * exp(-dopo1 / 1.1) * smoothstep(0.0, 0.25, dopo1);
        float ven = 1.0 - abs(B.g * 2.0 - 1.0);
        float ven2 = 1.0 - abs(C.r * 2.0 - 1.0);
        float rete = max(smoothstep(0.82, 0.93, ven), smoothstep(0.86, 0.95, ven2) * 0.8 * (1.0 - smoothstep(30.0, 80.0, dist)));
        float macchia = smoothstep(0.46, 0.7, A.r);
        sch += scia * macchia * (0.2 + 0.8 * rete) * 0.85;
        // 3) le creste delle due onde lunghe che si rompono a tratti: una riga bianca rotta sul colmo
        float vic0 = min(dopo0, 6.2831853 - dopo0), vic1 = min(dopo1, 6.2831853 - dopo1);
        //    (da vicino il bordo è sfrangiato e dentro ci sono bolle e buchi)
        float bolle = 0.55 + 0.45 * max(rete, smoothstep(0.4, 0.62, nf2));
        float bordo = (rotto - 0.5) * 0.3 + (nf2 - 0.5) * 0.3;
        sch += smoothstep(0.5, 0.12, vic0 + bordo) * smoothstep(0.5, 0.66, A.g) * 0.95 * bolle;
        sch += smoothstep(0.42, 0.1, vic1 + bordo) * smoothstep(0.52, 0.68, A.b) * 0.7 * bolle;
        // 4) contro il muro del molo: un bordo stretto (calcolato nel vertice), spuma che ribolle; attorno agli scogli
        //    a chiazze e merletti rotti, piena solo addosso alla roccia
        float urto = vUrto.x;
        sch += urto * mix(0.12, 1.0, max(rete, smoothstep(0.48, 0.7, nf2))) * smoothstep(0.15, 0.45, nf2 + urto * 0.3);
        float uS = vUrto.z;
        sch += uS * mix(0.1, 1.0, max(rete, smoothstep(0.5, 0.72, nf2))) * smoothstep(0.32, 0.62, nf2 * 0.55 + A.r * 0.45 + uS * 0.34);
        sch = clamp(sch, 0.0, 1.0);
        vec3 bianco = lin(vec3(0.72, 0.8, 0.85)) * (0.75 + 0.25 * nf) * (1.0 + uFlash * 1.5);
        c = mix(c, bianco, sch * 0.85);
        c *= 1.0 + uFlash * 0.6;
        // foschia verso l'orizzonte (il colore del cielo dipinto appena sotto l'orizzonte)
        c = mix(c, vOrizz * (1.0 + uFlash * 0.9), vUrto.y);
        c = mix(lin(vec3(0.12, 0.16, 0.2)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'mare'; m.renderOrder = -800; m.frustumCulled = false;
  return m;
}

// ---- Il molo: piano di granito (texture dipinta della pianta: lastre, coronamento, alghe; nell'alfa le pozzanghere),
// bordo arrotondato e muro a scarpa giù fino sotto il mare. Bagnato: riflette il cielo (sfocato sulla pietra, netto
// nelle pozzanghere, dove c'è anche il faro capovolto), strisce lunghe della luna e della lanterna, cerchi della
// pioggia nelle pozzanghere, la pozza di luce calda del lampione ----
function geometriaMolo(R) {
  const pos = [], tipo = [], idx = [];
  const add = (x, y, z, t) => { pos.push(x, y, z); tipo.push(t); return pos.length / 3 - 1; };
  const X0 = FA.lato - FA.angolo, ZA = FA.fine + FA.angolo, Z1 = 26;
  const xs = [];
  for (let x = -X0; x <= X0 + 1e-6; x += X0 / 20) xs.push(x);
  const zs = [];
  for (let z = ZA; z <= Z1 + 1e-6;) { zs.push(z); z += z < 8 ? 0.6 : 1.4; }
  if (zs[zs.length - 1] < Z1) zs.push(Z1);
  const g = zs.map((z) => xs.map((x) => add(x, 0, z, 0)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const a = g[j][i], b = g[j][i + 1], c = g[j + 1][i], d = g[j + 1][i + 1];
    idx.push(a, c, b, b, c, d);
  }
  // stazioni lungo il bordo: punto sul bordo interno (a 3 m) e normale verso fuori
  const st = [];
  for (let j = zs.length - 1; j >= 0; j--) st.push([g[j][0], -X0, zs[j], -1, 0]);
  for (let k = 1; k < 9; k++) { const a = PI + (k / 9) * (PI / 2); st.push([g[0][0], -X0, ZA, Math.cos(a), Math.sin(a)]); }
  for (let i = 0; i < xs.length; i++) st.push([g[0][i], xs[i], ZA, 0, -1]);
  for (let k = 1; k < 9; k++) { const a = 1.5 * PI + (k / 9) * (PI / 2); st.push([g[0][xs.length - 1], X0, ZA, Math.cos(a), Math.sin(a)]); }
  for (let j = 0; j < zs.length; j++) st.push([g[j][xs.length - 1], X0, zs[j], 1, 0]);
  // sezione: piano fino a 2,75 m, bordo tondo, muro a scarpa fino a -8
  const sez = [[1.2, 0, 0], [2.2, 0, 0], [2.75, 0, 0], [2.88, -0.035, 1], [2.96, -0.11, 1], [3.0, -0.22, 1], [3.0, -0.32, 2], [3.05, -2.2, 2], [3.14, -4.8, 2], [3.28, -8.5, 2]];
  const anelli = st.map(([i0, x, z, nx, nz]) => [i0, ...sez.map(([s, y, t]) => add(x + nx * s, y, z + nz * s, t))]);
  for (let k = 0; k < anelli.length - 1; k++) {
    const A = anelli[k], B = anelli[k + 1];
    for (let q = 0; q < A.length - 1; q++) {
      if (A[q] === B[q] && A[q + 1] === B[q + 1]) continue;
      idx.push(A[q], B[q], A[q + 1], A[q + 1], B[q], B[q + 1]);
    }
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // il piano deve guardare in su: se no si gira l'ordine dei triangoli
  if (geo.attributes.normal.getY(g[5][10]) < 0) {
    const ix = geo.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    geo.computeVertexNormals();
  }
  return geo;
}
function moloFaro(R, L, st, cielo) {
  const geo = geometriaMolo(R);
  const reg = FA.molo;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tMolo: { value: L.tex('faro_molo.webp', { anisotropia: 4 }) },
      tGranito: { value: L.tex('faro_granito.webp', { ripeti: true, lineare: true, anisotropia: 2 }) },
      tCielo: { value: cielo.tCielo }, tNubi: { value: cielo.tNubi }, tRumore: { value: texturaRumore() },
      uPronto: L.pronto, uFlash: st.flash, uPioggia: st.pioggiaFase, uLampada: st.lampada,
      uReg: { value: new THREE.Vector4(...reg) }, uLuna: { value: DIR_LUNA }, uLanterna: { value: LANTERNA },
      uFaro: { value: new THREE.Vector2(FA.faro[0], FA.faro[1]) }, uLampoDir: st.lampoDir,
    },
    vertexShader: /* glsl */`
      attribute float aTipo;
      uniform sampler2D tCielo;
      uniform vec4 uLampada;
      uniform vec3 uLanterna;
      varying vec3 vW, vN; varying float vTipo;
      varying vec4 vDirLP, vNebbia;
      ${GLSL_CIELO_FARO}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vTipo = aTipo;
        // da qui: dove stanno la lanterna del faro e il lampione (yaw, elevazione in gradi); variano piano
        vec3 dL = uLanterna - w.xyz, dP = vec3(uLampada.x, 2.75, uLampada.y) - w.xyz;
        vDirLP = vec4(degrees(atan(dL.x, -dL.z)), degrees(atan(dL.y, length(dL.xz))), degrees(atan(dP.x, -dP.z)), degrees(atan(dP.y, length(dP.xz))));
        // lontano dal centro di lotta il molo sfuma un poco nella foschia (il cielo dipinto appena sotto l'orizzonte)
        vec3 v = w.xyz - cameraPosition;
        vNebbia = vec4(texture2D(tCielo, uvCielo(atan(v.x, -v.z), -1.0)).rgb, smoothstep(35.0, 90.0, length(v)) * 0.5);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tMolo, tGranito, tCielo, tNubi;
      uniform float uPronto, uFlash, uPioggia;
      uniform vec4 uReg, uLampada, uLampoDir;
      uniform vec3 uLuna, uLanterna;
      uniform vec2 uFaro;
      varying vec3 vW, vN; varying float vTipo;
      varying vec4 vDirLP, vNebbia;
      ${GLSL_RUMORE}
      ${GLSL_FBM_T}
      ${GLSL_DITHER}
      ${GLSL_LIN}
      ${GLSL_CIELO_FARO}
      // cerchi della pioggia in una cella (anelli che si allargano e si spengono): pendenza in xz
      vec2 cerchi(vec2 p, float scala, float fase, float base) {
        vec2 g = p / scala;
        vec2 ci = floor(g), f = fract(g);
        float h = hash12(ci);
        float tt = fract(fase * (base + 0.25 * floor(h * 3.0)) + h * 7.0);
        vec2 c = 0.3 + 0.4 * vec2(hash12(ci + 3.1), hash12(ci + 7.7));
        vec2 dd = f - c;
        float rr = length(dd), R = tt * 0.42;
        float onda = sin((rr - R) * 55.0) * exp(-pow((rr - R) / 0.05, 2.0)) * (1.0 - tt) * step(0.25, hash12(ci + 1.9));
        return dd / max(rr, 1e-3) * onda;
      }
      // quanto un raggio riflesso (yaw, el gradi) passa vicino a una sorgente: striscia lunga verso chi guarda
      float striscia(float yr, float er, float ys, float es, float wy, float we) {
        float dy = mod(yr - ys + 180.0, 360.0) - 180.0;
        return exp(-dy * dy / (wy * wy) - (er - es) * (er - es) / (we * we));
      }
      void main() {
        vec2 uvc = vec2((vW.x - uReg.x) / (uReg.y - uReg.x), 1.0 - (vW.z - uReg.z) / (uReg.w - uReg.z));
        vec4 t = texture2D(tMolo, clamp(uvc, vec2(0.0), vec2(1.0)));
        vec3 alb = t.rgb;
        float dist = length(vW - cameraPosition);
        vec3 det = texture2D(tGranito, vW.xz / 2.5 + vW.y * 0.4).rgb * 2.0;
        alb *= mix(vec3(1.0), det, 1.0 - smoothstep(14.0, 40.0, dist));
        vec3 N = normalize(vN);
        float pozza = vTipo < 0.5 ? t.a : 0.0;
        if (vTipo > 1.5) {
          // il muro: conci a corsi, alghe scure e lucide nella fascia del mare, più scuro in basso
          float lungo = vW.x + vW.z;
          float corso = floor(-vW.y / 0.85);
          float cx = fract(lungo / (1.7 + 0.6 * hash12(vec2(corso, 3.0))) + hash12(vec2(corso, 1.0)));
          float cy = fract(-vW.y / 0.85);
          float giunto = min(min(cx, 1.0 - cx) * 1.9, min(cy, 1.0 - cy) * 0.85);
          alb = lin(vec3(0.27, 0.29, 0.31)) * (0.75 + 0.4 * hash12(vec2(corso, floor(lungo / 1.9)))) * (0.6 + 0.4 * smoothstep(0.0, 0.05, giunto));
          float alghe = smoothstep(-0.5, -1.2, vW.y);
          alb = mix(alb, lin(vec3(0.07, 0.1, 0.08)), alghe * (0.75 + 0.25 * fbmT(vec2(lungo * 0.8, vW.y * 2.0))));
          alb *= 1.0 - 0.5 * smoothstep(-2.5, -6.0, vW.y);
        }
        // cerchi della pioggia nelle pozzanghere
        if (pozza > 0.02) {
          vec2 dn = cerchi(vW.xz, 0.55, uPioggia, 0.75) + cerchi(vW.xz + 0.27, 0.38, uPioggia + 0.5, 1.0) * 0.8;
          N = normalize(N + vec3(dn.x, 0.0, dn.y) * 0.3 * pozza * (1.0 - smoothstep(8.0, 30.0, dist)));
        } else if (vTipo < 0.5) {
          vec2 rr = (texture2D(tRumore, vW.xz * (2.2 * 0.125)).bg - 0.5) * 0.18;
          N = normalize(N + vec3(rr.x, 0.0, rr.y));
        }
        vec3 v = normalize(cameraPosition - vW);
        float ndv = max(dot(N, v), 0.0);
        float q1 = 1.0 - ndv, q2 = q1 * q1;
        float F = 0.02 + 0.98 * q2 * q2 * q1;
        vec3 r = reflect(-v, N);
        float ry = atan(r.x, -r.z), yd = degrees(ry), re = degrees(asin(clamp(r.y, -1.0, 1.0)));
        vec3 cielo = texture2D(tCielo, uvCielo(ry, max(re, -2.0))).rgb;
        // luce: il colore dipinto ha già la luce; la luna e il lampo la cambiano poco
        vec3 c = alb * (1.0 + uFlash * 1.3);
        // la pozza di luce calda del lampione (dondola con lui)
        vec2 dlp = vW.xz - uLampada.xy;
        float pozzaLuce = uLampada.z / (1.0 + dot(dlp, dlp) / 2.6);
        c += alb * lin(vec3(1.0, 0.72, 0.4)) * pozzaLuce * 2.4;
        // bagnato: riflesso sfocato del cielo e strisce lunghe di luna, lanterna e lampione
        float bagnato = vTipo > 1.5 ? 0.55 + 0.45 * smoothstep(-0.5, -1.2, vW.y) : 1.0;
        vec3 sp = cielo * (0.55 + uFlash * 2.5);
        float yL = vDirLP.x, eL = vDirLP.y;
        sp += lin(vec3(0.8, 0.86, 1.0)) * striscia(yd, re, ${FA.luna[0].toFixed(1)}, ${FA.luna[1].toFixed(1)}, 1.6, 7.0) * 1.4;
        sp += lin(vec3(1.0, 0.78, 0.45)) * striscia(yd, re, yL, eL, 0.9, 5.5) * 1.6;
        sp += lin(vec3(1.0, 0.7, 0.36)) * striscia(yd, re, vDirLP.z, vDirLP.w, 2.5, 9.0) * uLampada.z * 1.6;
        sp += lin(vec3(0.85, 0.85, 1.0)) * striscia(yd, re, uLampoDir.x, uLampoDir.y, 1.4, 10.0) * uLampoDir.z * 2.5;
        c += sp * F * bagnato * (1.0 - pozza);
        if (pozza > 0.02) {
          // specchio: cielo con le nuvole, luna netta, il faro capovolto
          vec3 sc = cielo;
          vec2 un = uvNubi(yd, re);
          if (un.x > 0.0 && un.x < 1.0 && un.y > 0.0 && un.y < 1.0) { vec4 n = texture2D(tNubi, un); sc = mix(sc, n.rgb, n.a); }
          vec2 dm = vec2(mod(yd - (${FA.luna[0].toFixed(1)}) + 180.0, 360.0) - 180.0, re - ${FA.luna[1].toFixed(1)});
          sc += lin(vec3(0.9, 0.93, 1.0)) * (1.0 - smoothstep(0.85, 1.1, length(dm))) * 1.4 + lin(vec3(0.4, 0.46, 0.62)) * exp(-dot(dm, dm) / 12.0) * 0.5;
          vec2 dT = uFaro - vW.xz;
          float dT2 = length(dT);
          float yT = degrees(atan(dT.x, -dT.y));
          float dyT = mod(yd - yT + 180.0, 360.0) - 180.0;
          float hT = vW.y + dT2 * tan(radians(re));
          float largo = degrees(atan(2.2 - 0.04 * hT, dT2));
          if (abs(dyT) < largo && hT > 3.0 && hT < 21.0) {
            float banda = step(7.2, hT) * step(hT, 9.6) + step(12.0, hT) * step(hT, 14.4);
            vec3 torre = mix(lin(vec3(0.62, 0.65, 0.7)), lin(vec3(0.45, 0.1, 0.09)), banda);
            if (hT > 17.3) torre = hT < 19.1 ? lin(vec3(1.0, 0.82, 0.5)) * 2.0 : lin(vec3(0.12, 0.08, 0.08));
            if (hT < 4.4) torre = lin(vec3(0.3, 0.32, 0.35));
            sc = mix(sc, torre, 0.9 * smoothstep(largo, largo * 0.7, abs(dyT)));
          }
          sc += lin(vec3(1.0, 0.8, 0.48)) * striscia(yd, re, yL, eL, 0.5, 1.2) * 2.5;
          sc += lin(vec3(0.85, 0.85, 1.0)) * striscia(yd, re, uLampoDir.x, uLampoDir.y, 0.6, 4.0) * uLampoDir.z * 4.0;
          sc *= 1.0 + uFlash * 2.2;
          float Fp = 0.03 + 0.97 * pow(1.0 - ndv, 4.0);
          c = mix(c, mix(alb * 0.35, sc, clamp(Fp * 1.6 + 0.12, 0.0, 1.0)), pozza);
        }
        c = mix(c, vNebbia.rgb, vNebbia.a);
        c = mix(lin(vec3(0.16, 0.18, 0.2)), c, uPronto);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ditherV2(gl_FragCoord.xy) / 255.0;
      }`,
    fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'molo'; m.frustumCulled = false; m.renderOrder = -1200;     // per primo: copre mare e cielo
  return m;
}

// ---- Il faro sullo scoglio: torre tonda di muratura intonacata, un poco rastremata (profilo appena concavo), bianca a
// due fasce rosse, sullo zoccolo di conci di granito con la cornice; qualche finestrella con la cornice scura e il
// davanzale (due accese); il ballatoio sulle mensole con la ringhiera; la lanterna a vetri (accesa, più forte dove
// guarda il fascio) e il tetto a cupola col pomo. Accanto, la casetta del guardiano: muri di pietra intonacata e
// scrostata, tetto a falde sporgenti di coppi col colmo, comignolo di pietra coi vasi (il fumo: fumoComignolo),
// finestre con la cornice, il davanzale, l'architrave e gli scuri, la luce calda dietro i vetri rigati di pioggia, la
// porta con gli stipiti e il gradino, la lanterna accanto alla porta ----
function prisma(w, d, h) {
  const a = [-w / 2, 0, d / 2], b = [w / 2, 0, d / 2], c = [w / 2, h, 0], e = [-w / 2, h, 0], f = [-w / 2, 0, -d / 2], g = [w / 2, 0, -d / 2];
  const tri = [a, b, c, a, c, e, g, f, e, g, e, c, f, a, e, b, g, c];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  geo.computeVertexNormals();
  return geo;
}
// coordinate relative all'asse del faro (alla quota dell'alzata): la casa sta a destra della torre, il colmo lungo x
const CASA = { x0: 1.6, x1: 6.6, z0: -0.5, z1: 3.7, y0: 0.5, piano: 1.55, gronda: 5.4, falda: 0.78, porta: 4.15 };
CASA.colmo = CASA.gronda + ((CASA.z1 - CASA.z0) / 2) * CASA.falda;
const RIF_FARO = new THREE.Vector3(FA.faro[0], FA.alza, FA.faro[1]);
const LUME = new THREE.Vector3(4.83, 3.3, CASA.z1 + 0.25).add(RIF_FARO);          // la lanterna accanto alla porta
const COMIGNOLO = new THREE.Vector3(5.91, 8.84, (CASA.z0 + CASA.z1) / 2).add(RIF_FARO);   // da dove esce il fumo
// finestre: [faccia ('z' la facciata, 'x' il timpano di destra), centro lungo il muro (x sulla facciata, z sul timpano),
// quota del davanzale, larghezza, altezza, luce (0 spenta), scuri [sinistro, destro] in gradi (0 chiuso, 180 aperto
// contro il muro)]
const FINESTRE = [
  ['z', 2.75, 2.7, 0.72, 1.08, 1.0, [168, 116]],
  ['z', 5.9, 2.7, 0.72, 1.08, 0.7, [160, 0]],
  ['x', 1.6, 2.7, 0.72, 1.08, 0, [174, 150]],
  ['x', 1.6, 5.72, 0.46, 0.6, 0.85, null],
];
const raggioFusto = (y) => 1.66 + 0.8 * Math.pow(clamp(1 - (y - 4.2) / 12.4, 0, 1), 1.3);
function torreFaro(parti) {
  const banda = (r0, y0, r1, y1, parte, seg = 28) => parti.push([new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], seg), parte]);
  // zoccolo di granito a scarpa (giù dentro lo scoglio) con la cornice
  banda(3.2, -1.2, 2.98, 3.85, 5, 24);
  banda(2.98, 3.85, 3.13, 3.93, 5, 24);
  banda(3.13, 3.93, 3.13, 4.12, 5, 24);
  banda(3.13, 4.12, 2.4, 4.2, 5, 24);
  // il fusto tondo, rastremato
  const fusto = [];
  for (let k = 0; k <= 10; k++) { const y = 4.2 + (k / 10) * 12.4; fusto.push(new THREE.Vector2(raggioFusto(y), y)); }
  parti.push([new THREE.LatheGeometry(fusto, 32), 0]);
  // il ballatoio sporgente, sulle mensole; la ringhiera a 24 colonnine col corrimano e un corrente
  banda(1.64, 16.6, 2.62, 16.86, 1, 32);
  banda(2.62, 16.86, 2.64, 17.0, 1, 32);
  banda(2.64, 17.0, 1.3, 17.0, 1, 32);
  for (let k = 0; k < 16; k++) {
    const g = piatta(new THREE.BoxGeometry(0.15, 1, 1)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = p.getZ(i) + 0.5, t = p.getY(i) + 0.5;
      const r = 1.6 + 0.98 * s, yb = 16.02 + 0.6 * s, yt = 16.62 + 0.24 * s;
      p.setXYZ(i, p.getX(i), yb + (yt - yb) * t, r);
    }
    g.computeVertexNormals();
    g.rotateY(((k + 0.5) / 16) * PI * 2);
    parti.push([g, 0]);
  }
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * PI * 2, b = new THREE.BoxGeometry(0.04, 0.92, 0.04);
    b.translate(Math.sin(a) * 2.56, 17.46, Math.cos(a) * 2.56);
    parti.push([b, 1]);
  }
  for (const [y, r] of [[17.9, 0.042], [17.43, 0.022]]) { const tor = new THREE.TorusGeometry(2.56, r, 4, 40); tor.rotateX(PI / 2); tor.translate(0, y, 0); parti.push([tor, 1]); }
  // la lanterna: base, vetri, cerchio, cornicione, cupola, pomo, asta, montanti
  const lathe8 = (pts, parte) => parti.push([piatta(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 8, PI / 8)), parte]);
  lathe8([[1.3, 17.0], [1.3, 17.35]], 1);
  lathe8([[1.3, 17.35], [1.3, 19.1]], 2);
  lathe8([[1.33, 18.18], [1.33, 18.27]], 1);
  lathe8([[1.3, 19.1], [1.52, 19.14], [1.52, 19.3]], 1);
  lathe8([[1.52, 19.3], [1.3, 19.55], [0.86, 20.1], [0.36, 20.55], [0.0, 20.7]], 3);
  const sfera = new THREE.SphereGeometry(0.22, 8, 6); sfera.translate(0, 20.85, 0); parti.push([sfera, 1]);
  const asta = new THREE.CylinderGeometry(0.025, 0.025, 1.0, 4); asta.translate(0, 21.5, 0); parti.push([asta, 1]);
  for (let k = 0; k < 8; k++) {
    const a = PI / 8 + (k / 8) * PI * 2, b = new THREE.BoxGeometry(0.08, 1.75, 0.08);
    b.translate(Math.sin(a) * 1.31, 18.22, Math.cos(a) * 1.31);
    parti.push([b, 1]);
  }
  // finestrelle della scala, dalla parte della camera (sotto il tetto della casa non si vedrebbero): vetro, cornice
  // scura, davanzalino di pietra
  const fc = Math.atan2(-FA.faro[0], ZC - FA.faro[1]);
  for (const [da, y, acceso] of [[-0.8, 5.9, 0], [-0.3, 8.45, 1], [0.32, 10.9, 0], [-0.12, 13.25, 1], [0.38, 15.35, 0]]) {
    const a = fc + da, r = raggioFusto(y);
    const pz = (w, h, d, dx, dy, dr, parte, ex) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(dx, dy, 0); g.rotateY(a); g.translate(Math.sin(a) * (r + dr), y, Math.cos(a) * (r + dr));
      parti.push([g, parte, ex]);
    };
    pz(0.34, 0.6, 0.06, 0, 0, -0.012, acceso ? 8 : 7, acceso ? 0.75 : 0);
    for (const s of [-1, 1]) pz(0.06, 0.72, 0.08, s * 0.2, 0, 0, 1);
    for (const s of [-1, 1]) pz(0.46, 0.06, 0.08, 0, s * 0.33, 0, 1);
    pz(0.5, 0.05, 0.14, 0, -0.385, 0.04, 5);
  }
}
function casaGuardiano(parti) {
  const { x0, x1, z0, z1, y0, piano, gronda, falda, porta, colmo } = CASA;
  const W = x1 - x0, D = z1 - z0, XC = (x0 + x1) / 2, ZM = (z0 + z1) / 2;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // i muri (il fondo dentro lo scoglio) e i timpani
  const muri = box(W, gronda - y0, D); muri.translate(XC, (gronda + y0) / 2, ZM); parti.push([muri, 4]);
  const timpano = prisma(W, D, colmo - gronda); timpano.translate(XC, gronda, ZM); parti.push([timpano, 4]);
  // il tetto: due falde spesse, sporgenti sulla gronda (45 cm) e sui timpani (30 cm); il colmo di coppi
  const TH = Math.atan(falda), sp = 0.14, yT = colmo + sp / Math.cos(TH), L = (D / 2 + 0.45) / Math.cos(TH) + 0.06;
  for (const lato of [1, -1]) {
    const g = box(W + 0.6, sp, L);
    g.translate(0, -sp / 2, L / 2 - 0.06);
    g.rotateX(TH);
    if (lato < 0) g.rotateY(PI);
    g.translate(XC, yT, ZM);
    parti.push([g, 9]);
  }
  const cm = new THREE.CylinderGeometry(0.11, 0.11, W + 0.62, 7); cm.rotateZ(PI / 2); cm.translate(XC, yT + 0.02, ZM); parti.push([cm, 9]);
  // il comignolo sul colmo, verso il timpano di destra: canna di pietra, cappello, due vasi di coccio
  const canna = box(0.72, 2.5, 0.62); canna.translate(6.05, 7.05, ZM); parti.push([canna, 5]);
  const capp = box(0.92, 0.1, 0.82); capp.translate(6.05, 8.35, ZM); parti.push([capp, 5]);
  for (const [dx, h] of [[-0.14, 0.42], [0.17, 0.33]]) { const v = new THREE.CylinderGeometry(0.095, 0.12, h, 7); v.translate(6.05 + dx, 8.4 + h / 2, ZM); parti.push([v, 3]); }
  // un pezzo nel riferimento di una facciata: x lungo il muro (verso destra guardandolo), y su, z fuori dal muro
  const pezzo = (geo, f, base, du, dy, dn, parte, ex = 0) => {
    if (f === 'x') { geo.rotateY(PI / 2); geo.translate(base[0] + dn, base[1] + dy, base[2] - du); } else geo.translate(base[0] + du, base[1] + dy, base[2] + dn);
    parti.push([geo, parte, ex]);
  };
  for (const [f, u, ys, w, h, luce, scuri] of FINESTRE) {
    const base = f === 'z' ? [u, ys, z1] : [x1, ys, u];
    pezzo(box(w, h, 0.03), f, base, 0, h / 2, 0.012, luce > 0 ? 8 : 7, luce);
    for (const s of [-1, 1]) pezzo(box(0.07, h + 0.14, 0.09), f, base, s * (w / 2 + 0.035), h / 2, 0.045, 11);
    pezzo(box(w + 0.14, 0.07, 0.09), f, base, 0, h + 0.035, 0.045, 11);
    pezzo(box(0.035, h, 0.04), f, base, 0, h / 2, 0.03, 11);                     // la croce dei vetri
    pezzo(box(w, 0.035, 0.04), f, base, 0, h * 0.62, 0.03, 11);
    pezzo(box(w + 0.3, 0.07, 0.17), f, base, 0, -0.035, 0.07, 5);                // davanzale
    pezzo(box(w + 0.36, 0.16, 0.05), f, base, 0, h + 0.15, 0.025, 5);            // architrave
    if (scuri) scuri.forEach((gradi, k) => {
      const lato = k ? 1 : -1, sw = w / 2 + 0.035, b = gradi * GR;
      const g = box(sw, h + 0.1, 0.035);
      g.translate(-lato * sw / 2, 0, 0);                                          // chiuso: dal cardine verso il centro
      g.rotateY(lato < 0 ? -b : b);
      pezzo(g, f, base, lato * (w / 2 + 0.07), h / 2, 0.11, 10);
    });
  }
  // la porta: battente, stipiti e architrave di pietra, il gradino
  const bp = [porta, piano, z1];
  pezzo(box(0.92, 1.98, 0.05), 'z', bp, 0, 1.03, 0.015, 6);
  for (const s of [-1, 1]) pezzo(box(0.16, 2.2, 0.1), 'z', bp, s * 0.54, 1.1, 0.04, 5);
  pezzo(box(1.3, 0.2, 0.12), 'z', bp, 0, 2.3, 0.05, 5);
  pezzo(box(1.45, 0.17, 0.5), 'z', bp, 0, 0.02, 0.24, 5);
  // la lanterna accanto alla porta, appesa alla sua staffa
  const Lr = LUME.clone().sub(RIF_FARO);
  const staffa = box(0.035, 0.035, 0.3); staffa.translate(Lr.x, Lr.y + 0.24, z1 + 0.15); parti.push([staffa, 1]);
  const lat = (pts, parte) => { const g = piatta(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 4, PI / 4)); g.translate(Lr.x, Lr.y, Lr.z); parti.push([g, parte]); };
  lat([[0, 0.21], [0.04, 0.2], [0.13, 0.11], [0.12, 0.09], [0.09, 0.09]], 1);
  lat([[0.088, 0.09], [0.088, -0.13]], 12);
  lat([[0.1, -0.13], [0.07, -0.18], [0, -0.2]], 1);
}
function faroTorre(R, st) {
  const parti = [];
  torreFaro(parti);
  casaGuardiano(parti);
  const geo = unisci(R, parti);
  geo.translate(FA.faro[0], FA.alza, FA.faro[1]);
  // le finestre accese scaldano davanzali, cornici, scuri e il muro attorno
  const luci = FINESTRE.filter((f) => f[5] > 0).map(([f, u, ys, , h, luce]) => (f === 'z'
    ? new THREE.Vector4(u, ys + h / 2, CASA.z1 + 0.2, luce) : new THREE.Vector4(CASA.x1 + 0.2, ys + h / 2, u, luce)).add(new THREE.Vector4(FA.faro[0], FA.alza, FA.faro[1], 0)));
  const f2 = (v) => v.toFixed(2);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, uPronto: { value: 1 }, uFlash: st.flash, uFascio: st.fascio, uCade: st.cade, uLume: st.lume,
      uChiave: { value: DIR_CHIAVE }, uLuna: { value: DIR_LUNA }, uFinestre: { value: luci },
    },
    vertexShader: /* glsl */`
      attribute float aParte, aExtra;
      varying vec3 vW, vN; varying float vP, vX;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vP = aParte; vX = aExtra;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFlash, uFascio, uCade;
      uniform vec3 uChiave, uLuna;
      uniform vec4 uLume, uFinestre[${luci.length}];
      varying vec3 vW, vN; varying float vP, vX;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      float h12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      // muratura a corsi su una faccia (metri: x lungo il corso, y quota): (dentro la pietra 0…1 dal giunto, tono)
      vec2 conci(vec2 p, float alto, float lungo) {
        float corso = floor(p.y / alto);
        float l = lungo * (0.7 + 0.6 * h12(vec2(corso, 3.1)));
        float u = p.x / l + h12(vec2(corso, 1.7));
        float cx = fract(u), cy = fract(p.y / alto);
        float g = min(min(cx, 1.0 - cx) * l, min(cy, 1.0 - cy) * alto);
        return vec2(smoothstep(0.01, 0.045, g), h12(vec2(corso, floor(u))));
      }
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        vec3 q = vW - vec3(${f2(FA.faro[0])}, ${f2(FA.alza)}, ${f2(FA.faro[1])});
        float p = vP;
        float dist = length(vW - cameraPosition);
        vec2 fa = abs(n.z) > abs(n.x) ? q.xy : q.zy;                 // la faccia dritta che guarda di più
        vec2 ta = vec2(atan(q.x, q.z) * length(q.xz), q.y);          // sulla torre tonda: arco × quota
        vec3 alb = vec3(0.5);
        float lucido = 0.2;
        if (p < 0.5) {
          // torre: intonaco bianco e due fasce rosse, i corsi appena segnati, colature di ruggine dal ballatoio
          float banda = step(7.2, q.y) * step(q.y, 9.6) + step(12.0, q.y) * step(q.y, 14.4);
          alb = mix(vec3(0.86, 0.87, 0.85), vec3(0.66, 0.13, 0.11), banda);
          alb *= 0.93 + 0.07 * conci(ta, 0.62, 1.25).x;
          alb *= 0.88 + 0.16 * fbmT(vec2(ta.x * 0.5, q.y * 0.18)) - 0.14 * smoothstep(8.0, 4.6, q.y);
          alb *= 1.0 - 0.3 * smoothstep(0.58, 0.85, fbmT(vec2(ta.x * 2.2, q.y * 0.07))) * smoothstep(16.9, 12.5, q.y);
          lucido = 0.3;
        } else if (p < 1.5) { alb = vec3(0.13, 0.14, 0.15); lucido = 0.7; }
        else if (p < 2.5) alb = vec3(1.0);
        else if (p < 3.5) { alb = vec3(0.42, 0.14, 0.1); lucido = 0.4; }
        else if (p < 4.5) {
          // muro della casa: pietre a corsi irregolari sotto l'intonaco a calce, scrostato a chiazze (di più in basso,
          // agli spigoli); colature d'umido sotto la gronda e verde al piede; lo zoccolo grigio
          vec2 cz = conci(fa, 0.3, 0.55);
          vec3 pietra = vec3(0.42, 0.4, 0.37) * (0.72 + 0.45 * cz.y) * (0.4 + 0.6 * cz.x);
          float dAng = abs(n.z) > abs(n.x) ? min(abs(q.x - ${f2(CASA.x1)}), abs(q.x - ${f2(CASA.x0)})) : min(abs(q.z - ${f2(CASA.z1)}), abs(q.z - ${f2(CASA.z0)}));
          float scr = fbmT(fa * 0.85 + 7.0) * 0.65 + fbmT(fa * 2.9 + 1.3) * 0.35;
          float soglia = 0.39 + 0.07 * smoothstep(3.4, 1.8, q.y) + 0.08 * smoothstep(0.7, 0.0, dAng) + 0.03 * smoothstep(4.6, 5.4, q.y) - 0.05 * smoothstep(5.6, 6.6, q.y);
          float into = smoothstep(soglia - 0.012, soglia + 0.012, scr);
          vec3 calce = vec3(0.78, 0.76, 0.7) * (0.86 + 0.16 * fbmT(fa * 0.45 + 2.0));
          float umido = smoothstep(0.52, 0.82, fbmT(vec2(fa.x * 3.2, fa.y * 0.22))) * (0.35 + 0.65 * smoothstep(4.0, 5.3, q.y) + 0.5 * smoothstep(2.6, 1.7, q.y));
          calce *= 1.0 - 0.32 * umido;
          calce = mix(calce, vec3(0.45, 0.5, 0.38), smoothstep(2.6, 1.7, q.y) * 0.4);
          alb = mix(pietra, calce, into);
          alb *= 1.0 - 0.3 * smoothstep(0.03, 0.0, abs(scr - soglia));
          float zoc = smoothstep(${f2(CASA.piano + 0.6)}, ${f2(CASA.piano + 0.56)}, q.y);
          alb = mix(alb, vec3(0.36, 0.37, 0.38) * (0.8 + 0.3 * fbmT(fa * 1.5)), zoc * 0.85);
          alb *= 0.6 + 0.4 * smoothstep(${f2(CASA.piano)}, ${f2(CASA.piano + 0.4)}, q.y);
          lucido = 0.25;
        } else if (p < 5.5) {
          // granito a conci: lo zoccolo della torre (tondo), il comignolo, stipiti, davanzali, architravi, gradino
          vec2 pp = (length(q.xz) < 3.3 && q.y < 4.3) ? ta : fa;
          vec2 cz = conci(pp, 0.5, 1.0);
          alb = vec3(0.43, 0.43, 0.44) * (0.78 + 0.34 * cz.y) * (0.5 + 0.5 * cz.x) * (0.85 + 0.3 * fbmT(pp * 1.4));
          alb = mix(alb, vec3(0.62, 0.58, 0.46), smoothstep(0.63, 0.76, fbmT(pp * 0.8 + 3.0)) * 0.3);
          lucido = 0.35;
        } else if (p < 6.5) {
          // la porta: assi verticali verniciate di verde scuro, la vernice saltata qua e là
          float k = fa.x / 0.15, tv = fract(k);
          alb = vec3(0.15, 0.24, 0.2) * (0.8 + 0.3 * h12(vec2(floor(k), 2.0))) * (0.65 + 0.35 * smoothstep(0.0, 0.14, min(tv, 1.0 - tv)));
          alb = mix(alb, vec3(0.3, 0.27, 0.24), smoothstep(0.58, 0.72, fbmT(fa * 2.2)) * 0.6);
          lucido = 0.4;
        } else if (p < 7.5) { alb = vec3(0.04, 0.05, 0.07); lucido = 2.2; }
        else if (p < 8.5) alb = vec3(0.0);
        else if (p < 9.5) {
          if (n.y < 0.2) alb = vec3(0.1, 0.085, 0.075);               // sotto la gronda e le testate delle falde
          else {
            // coppi: corsi orizzontali, sfalsati, ognuno di un tono; l'ombra sotto il corso di sopra; muschio; bagnati
            float s = (${f2(CASA.colmo + 0.3)} - q.y) / 0.21;
            float corso = floor(s), fs = fract(s);
            float u = q.x / 0.23 + 0.5 * mod(corso, 2.0);
            float fine = 1.0 - smoothstep(0.25, 0.6, fwidth(u));
            alb = mix(vec3(0.4, 0.16, 0.1), vec3(0.56, 0.27, 0.16), mix(0.5, h12(vec2(corso, floor(u))), fine));
            alb *= (0.5 + 0.5 * smoothstep(0.0, 0.4, fs)) * (1.0 - 0.18 * fine * (1.0 - sin(fract(u) * 3.14159)));
            alb = mix(alb, vec3(0.32, 0.34, 0.2), smoothstep(0.6, 0.76, fbmT(q.xz * 0.8 + q.y)) * 0.55);
            alb *= 0.8;
            lucido = 1.4;
          }
        } else if (p < 10.5) {
          // scuri: verde acqua sbiadito, le stecche (solo se si vedono), la vernice saltata
          float sl = q.y / 0.075, fine = 1.0 - smoothstep(0.25, 0.6, fwidth(sl));
          alb = vec3(0.25, 0.42, 0.45) * (1.0 - 0.3 * fine * (1.0 - smoothstep(0.1, 0.6, fract(sl))));
          alb = mix(alb, vec3(0.37, 0.35, 0.32), smoothstep(0.56, 0.72, fbmT(vec2(q.x + q.z, q.y) * 2.6)) * 0.7);
          lucido = 0.35;
        } else if (p < 11.5) { alb = vec3(0.8, 0.79, 0.74) * (0.85 + 0.15 * fbmT(fa * 3.0)); lucido = 0.3; }
        else alb = vec3(0.0);
        vec3 A = lin(alb);
        float nk = dot(n, uChiave);
        vec3 c = A * (lin(vec3(0.52, 0.58, 0.74)) * smoothstep(-0.25, 0.85, nk) + lin(vec3(0.17, 0.21, 0.29)) * (0.65 + 0.35 * n.y));
        float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5) * smoothstep(-0.3, 0.6, dot(n, uLuna));
        c += lin(vec3(0.55, 0.62, 0.8)) * rim * 0.45;
        c += A * lin(vec3(1.0, 0.75, 0.42)) * exp(-abs(q.y - 18.2) / 1.1) * 0.9;
        // calde: la lanterna della porta (trema appena) e le finestre accese
        vec3 dL = uLume.xyz - vW;
        float dl = length(dL);
        c += A * lin(vec3(1.0, 0.68, 0.36)) * uLume.w * (0.25 + 0.75 * max(dot(n, dL / dl), 0.0)) * 2.2 / (1.0 + dl * dl * 1.6);
        for (int i = 0; i < ${luci.length}; i++) {
          vec3 dF = uFinestre[i].xyz - vW;
          float df = length(dF);
          c += A * lin(vec3(1.0, 0.7, 0.4)) * uFinestre[i].w * (0.2 + 0.8 * max(dot(n, dF / df), 0.0)) * 0.9 / (1.0 + df * df * 4.0);
        }
        // bagnato: il cielo nelle facce lisce (coppi, vetri, ferro) e la luna
        vec3 r = reflect(-v, n);
        float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        c += lin(vec3(0.22, 0.27, 0.36)) * F * lucido * (0.55 + 0.45 * r.y);
        c += lin(vec3(0.8, 0.86, 1.0)) * pow(max(dot(r, uLuna), 0.0), 60.0) * lucido * 0.7;
        c *= 1.0 + uFlash * 1.5;
        if (p > 1.5 && p < 2.5) {
          vec2 dir = vec2(sin(uFascio), cos(uFascio));
          float f = pow(abs(dot(normalize(q.xz), dir)), 6.0);
          c = lin(vec3(1.0, 0.84, 0.52)) * (1.2 + 2.4 * f);
        }
        // la pioggia che cola sui vetri: righe verticali che scendono piano
        float riv = smoothstep(0.58, 0.82, texture2D(tRumore, vec2(fa.x * 2.0, fa.y * 0.35 + uCade) * 0.125).g);
        if (p > 6.5 && p < 7.5) c += lin(vec3(0.3, 0.36, 0.48)) * riv * 0.3;
        if (p > 7.5 && p < 8.5) {
          // vetri accesi: la stanza calda dietro (più chiara in basso, dove sta il lume), rigati dalla pioggia
          float stanza = 0.78 + 0.45 * fbmT(fa * 1.8 + 11.0);
          c = lin(vec3(1.0, 0.68, 0.34)) * 1.3 * vX * stanza * (0.7 + 0.55 * riv);
          c += lin(vec3(0.55, 0.6, 0.75)) * F * 0.4;
        }
        if (p > 11.5) c = lin(vec3(1.0, 0.74, 0.42)) * (1.2 + 1.0 * uLume.w);
        c = mix(c, lin(vec3(0.22, 0.27, 0.35)) * (1.0 + uFlash), smoothstep(40.0, 300.0, dist) * 0.5);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false, side: THREE.DoubleSide, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'faro'; m.renderOrder = -1100; m.frustumCulled = false;
  return m;
}

// ---- Il fumo del comignolo: sbuffi che salgono appena e il vento strappa verso destra (x+): crescono, si sfilacciano
// e si spengono. Ogni sbuffo è funzione della sua età (la fase si riavvolge): niente stato ----
const FUMO_N = 26, FUMO_P = 6.5;
function fumoComignolo(R, st) {
  const rnd = casuale(9137);
  const dati = new Float32Array(FUMO_N * 4);
  for (let i = 0; i < FUMO_N; i++) dati.set([i / FUMO_N, rnd(), rnd(), rnd()], i * 4);
  const geo = geometriaQuadratini(R, FUMO_N, [['aDati', 4, dati]]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, uFase: st.fumo, uVento: st.vento, uFlash: st.flash, uO: { value: COMIGNOLO } },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      uniform float uFase, uVento;
      uniform vec3 uO;
      varying vec2 vUv, vSeme; varying float vA, vU;
      void main() {
        float u = fract(uFase + aDati.x);
        // esce in su, il vento la piega subito e la porta via verso x+ (più lontano nelle raffiche), serpeggiando
        float lungo = 5.5 + 4.5 * uVento;
        vec3 c = uO + vec3(lungo * u + 0.25 * sin(u * 9.0 + aDati.y * 6.28),
                           1.6 * sqrt(u) * (1.0 - 0.45 * uVento) + (aDati.z - 0.5) * 1.2 * u,
                           (aDati.w - 0.5) * 2.0 * u);
        float s = 0.38 + 2.4 * u;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * vec2(s * (1.0 + 0.9 * u), s);
        vUv = uv; vU = u; vSeme = aDati.yz;
        vA = smoothstep(0.0, 0.07, u) * pow(1.0 - u, 1.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tRumore;
      uniform float uFlash;
      varying vec2 vUv, vSeme; varying float vA, vU;
      ${GLSL_LIN}
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float d = dot(q, q);
        // batuffolo sfilacciato: invecchiando il rumore se lo mangia (il vento lo strappa)
        float r = texture2D(tRumore, vUv * 0.45 + vSeme * 7.0 - vec2(vU * 0.6, 0.0)).r * 0.65 + texture2D(tRumore, vUv * 1.1 + vSeme * 3.0).g * 0.35;
        float a = smoothstep(1.0, 0.15, d) * smoothstep(0.22 + 0.4 * vU, 0.6 + 0.3 * vU, r + 0.35 * (1.0 - d));
        a *= vA * 0.55;
        if (a < 0.004) discard;
        vec3 col = lin(vec3(0.52, 0.56, 0.63)) * (0.8 + 0.35 * r) * (1.0 + uFlash * 1.8);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fumo'; m.renderOrder = -655; m.frustumCulled = false;
  return m;
}

// ---- Scogli di granito: blocchi a facce piatte impilati a strati ----
// Ogni scoglio è una pila di blocchi. Un blocco è un prisma: un poligono convesso irregolare sul piano di posa, lo
// stesso rientrato sotto lo spigolo di cima (la scarpa: le facce pendono verso dentro; i vertici appena spostati, così
// le facce si rompono in triangoli storti), uno smusso sullo spigolo e la cima appena bombata. In uno scoglio i piani
// di posa hanno tutti la stessa pendenza (gli strati); ogni strato poggia tutto dentro la cima di quello sotto; quello
// in cima a volte è spaccato in due da un giunto; qualche blocco caduto giace al piede, mezzo in acqua. Gli spigoli
// (dove due facce si piegano di più di 14°) li trova il JS: per ogni triangolo dà a ogni vertice la distanza dal lato
// opposto, se quel lato è uno spigolo; lo shader ne ricava i metri dallo spigolo più vicino (lì la pietra è più chiara
// e bagnata). Nella stessa geometria il cordolo del molo (blocchi bassi lungo il bordo, con le alghe).
// [x, z, cima sopra il mare, mezza larghezza x, mezza larghezza z, rotazione, strati, seme]
const SCOGLI = [
  [-34, -62, 5.8, 10.0, 8.8, 0.3, 0, 4711],                         // lo scoglio del faro: scoglioFaro
  [-25.8, -56.6, 3.0, 4.0, 3.4, 1.2, 2, 4723], [-42.0, -57.4, 2.6, 4.2, 3.6, 2.1, 2, 4729], [-29.5, -70.5, 4.6, 5.2, 4.4, 0.8, 3, 4733],
  [-18.5, -34.0, 1.7, 2.4, 2.0, 0.5, 1, 4741],
  [13.6, -27.5, 2.6, 3.0, 2.5, 1.1, 2, 4747], [21.5, -31.5, 4.2, 4.4, 3.6, 2.6, 3, 4751], [28.5, -26.5, 2.1, 2.8, 2.3, 0.2, 2, 4759],
  [34.5, -37.5, 5.0, 5.2, 4.4, 1.9, 3, 4763], [9.0, -34.0, 1.4, 2.2, 1.9, 2.9, 1, 4769], [17.5, -39.5, 1.9, 2.6, 2.2, 0.7, 2, 4771],
];
const BITTE_BORDO = [[-8.4, 0, -6.22], [8.9, 0, -6.22]];   // le due bitte sul bordo lontano del molo (nei vuoti del cordolo)
// poligoni convessi nel piano (x, z), in senso antiorario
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
// la parte di un poligono convesso dove (p - o)·nrm <= 0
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
const intersecaPoligoni = (P, Q) => Q.reduce((S, a, i) => {
  const b = Q[(i + 1) % Q.length];
  return S.length < 3 ? S : tagliaPoligono(S, a, [b[1] - a[1], a[0] - b[0]]);
}, P);
// rientrato di d metri (d < 0: allargato; d può essere un numero per lato); se viene storto o troppo piccolo,
// scalato attorno al baricentro
function rientra(P, dd) {
  const n = P.length, ds = typeof dd === 'number' ? P.map(() => dd) : dd;
  const d = ds.reduce((s, v) => s + v, 0) / n;
  const L = P.map((a, i) => {
    const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / l, ez = (b[1] - a[1]) / l;
    return [a[0] - ez * ds[i], a[1] + ex * ds[i], ex, ez];
  });
  const Q = L.map((q, i) => {
    const p = L[(i + n - 1) % n], den = p[2] * q[3] - p[3] * q[2];
    if (Math.abs(den) < 1e-6) return [q[0], q[1]];
    const t = ((q[0] - p[0]) * q[3] - (q[1] - p[1]) * q[2]) / den;
    return [p[0] + p[2] * t, p[1] + p[3] * t];
  });
  let ok = areaPoligono(Q) > 0.15 * areaPoligono(P);
  for (let i = 0; ok && i < n; i++) {
    const a = Q[i], b = Q[(i + 1) % n], c = Q[(i + 2) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6) ok = false;
  }
  if (ok) return Q;
  let cx = 0, cz = 0, rm = 0;
  for (const [x, z] of P) { cx += x / n; cz += z / n; }
  for (const [x, z] of P) rm += Math.hypot(x - cx, z - cz) / n;
  const k = Math.max(0.2, 1 - d / Math.max(rm, 1e-3));
  return P.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
}
// poligono di roccia attorno a un'ellisse (semiassi a, b, ruotata di rot) centrata in (cx, cz): pochi lati storti di
// lunghezza diversa, poi uno o due tagli netti (i giunti del granito) che lasciano lati lunghi e dritti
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
const COS_SPIGOLO = Math.cos(14 * GR);
// scrive i triangoli di un blocco (V vertici, F facce): normali piatte verso fuori, spigoli, dati
const chiaveLato = (i, j) => (i < j ? i * 4096 + j : j * 4096 + i);
function emetti(T, V, F, cen, posa, d, str) {
  const N = F.map((f) => {
    const a = V[f[0]], b = V[f[1]], c = V[f[2]];
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const nn = new THREE.Vector3().crossVectors(_a, _b);
    const area2 = nn.length();
    nn.divideScalar(area2 || 1);
    const mx = (a[0] + b[0] + c[0]) / 3 - cen[0], my = (a[1] + b[1] + c[1]) / 3 - cen[1], mz = (a[2] + b[2] + c[2]) / 3 - cen[2];
    if (nn.x * mx + nn.y * my + nn.z * mz < 0) { const t = f[1]; f[1] = f[2]; f[2] = t; nn.negate(); }
    return [nn, area2];
  });
  const lati = new Map();
  F.forEach((f, k) => {
    for (let e = 0; e < 3; e++) { const c = chiaveLato(f[e], f[(e + 1) % 3]); if (!lati.has(c)) lati.set(c, []); lati.get(c).push(k); }
  });
  F.forEach((f, k) => {
    const [nn, area2] = N[k];
    const alt = [1e3, 1e3, 1e3];
    for (let e = 0; e < 3; e++) {
      const i = f[(e + 1) % 3], j = f[(e + 2) % 3], fs = lati.get(chiaveLato(i, j));
      if (fs.length !== 2) continue;
      if (nn.dot(N[fs[0] === k ? fs[1] : fs[0]][0]) < COS_SPIGOLO) alt[e] = area2 / Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]);
    }
    for (let e = 0; e < 3; e++) {
      const v = V[f[e]];
      T.pos.push(v[0], v[1], v[2]);
      T.nor.push(nn.x, nn.y, nn.z);
      T.bar.push(e === 0 ? 1 : 0, e === 1 ? 1 : 0, e === 2 ? 1 : 0);
      T.alt.push(alt[0], alt[1], alt[2]);
      T.dat.push(d[0], v[1] - posa(v[0], v[2]), d[1], typeof d[2] === 'function' ? d[2](v[0], v[2]) : d[2]);
      T.str.push(str[0], str[1], str[2]);
    }
  });
}
// un blocco: P poligono del piano di posa; sotto(x, z) e sopra(x, z) le quote dei piani di posa e di cima; sc la
// scarpa (m di rientro in cima alle facce); sm lo smusso (m); d [parte, tono, w (numero o funzione di (x, z))];
// str [gx, gz, fase] degli strati; posa(x, z): da dove si misura l'altezza per l'ombra al piede; ru quanto è grezzo
// (0 = pietra squadrata: il cordolo); piatta: la cima resta in piano (ci sta sopra la casa)
function blocco(T, P, sotto, sopra, sc, sm, rnd, d, str, posa = sotto, ru = 1, piatta = false) {
  const n = P.length;
  let cx = 0, cz = 0;
  for (const [x, z] of P) { cx += x / n; cz += z / n; }
  const V = [], F = [];
  // ogni faccia è un piano col suo pendio (qualcuna quasi a piombo) e si piega una volta sopra il pelo dell'acqua:
  // facce piane di inclinazione diversa, come i giunti del granito; lo smusso in cima è uguale per tutta la pietra
  const H = Math.max(sopra(cx, cz) - sotto(cx, cz), 0.1), hS = Math.max(H - sm, 0.05), kb = sc / hS;
  const pend1 = P.map(() => kb + ru * (rnd() * 0.15 - 0.035)), pend2 = P.map(() => kb + ru * (rnd() * 0.15 - 0.035));
  const anello = (Q, quota) => { const b = V.length; for (const [x, z] of Q) V.push([x, quota(x, z), z]); return b; };
  const anelli = [anello(P, sotto)];
  let dS = pend1.map((p) => p * hS);
  const hv = Math.max(0, FA.mare + 0.25 - sotto(cx, cz));          // la piega sopra il pelo dell'acqua, dove si vede
  if (ru > 0 && hS - hv > 0.6) {
    const hk = hv + (hS - hv) * (0.3 + rnd() * 0.4);
    anelli.push(anello(rientra(P, pend1.map((p) => p * hk)), (x, z) => sotto(x, z) + hk));
    dS = pend1.map((p, i) => p * hk + pend2[i] * (hS - hk));
  }
  const P1 = rientra(P, dS), P2 = rientra(P1, sm);
  anelli.push(anello(P1, (x, z) => sopra(x, z) - sm));
  anelli.push(anello(P2, sopra));
  for (let a = 0; a < anelli.length - 1; a++) {
    const A = anelli[a], B = anelli[a + 1];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([A + i, A + j, B + j], [A + i, B + j, B + i]); }
  }
  const S = anelli[anelli.length - 1];
  V.push([cx, sopra(cx, cz), cz]);
  for (let i = 0; i < n; i++) F.push([S + i, S + ((i + 1) % n), V.length - 1]);
  emetti(T, V, F, [cx, (sotto(cx, cz) + sopra(cx, cz)) / 2, cz], posa, d, str);
  return P2;
}
// uno scoglio qualunque: strati sempre più stretti, la cima spaccata a volte, blocchi caduti al piede
function pilaScoglio(T, [x, z, cima, sx, sz, ry, ns, seme], parte) {
  const rnd = casuale(seme);
  const M = FA.mare;
  const ga = rnd() * PI * 2, gm = 0.08 + rnd() * 0.14, g = [Math.cos(ga) * gm, Math.sin(ga) * gm];
  const str = [g[0], g[1], rnd() * 9];
  const piano = (y) => (X, Z) => y + g[0] * (X - x) + g[1] * (Z - z);
  const fr = ns === 1 ? [1] : ns === 2 ? [0.55 + rnd() * 0.12, 1] : ns === 3 ? [0.4 + rnd() * 0.1, 0.7 + rnd() * 0.1, 1] : [0.3, 0.52, 0.75, 1];
  // gli strati di sopra arretrano tutti dalla stessa parte: di là una parete sola, di qua i gradini
  const da = rnd() * PI * 2, ddx = Math.cos(da), ddz = Math.sin(da);
  let sotto = piano(M - 3), yPrima = M - 3;
  let P = poligono(rnd, 6 + Math.floor(rnd() * 2), sx, sz, ry, x, z);
  let ax = sx, az = sz, cx = x, cz = z;
  for (let s = 0; s < ns; s++) {
    const yTop = M + cima * fr[s], sopra = piano(yTop);
    const sc = 0.05 * (yTop - yPrima) + 0.04, sm = Math.min(0.3, 0.1 + 0.05 * Math.min(ax, az));
    const dati = () => [parte, rnd(), s ? 1 : 0];
    let cimaB = null;
    if (Math.min(ax, az) > 1.1 && rnd() < (s === ns - 1 ? 0.65 : 0.3)) {
      // un giunto spacca il blocco in due: una metà più bassa (lo strato di sopra sta sull'altra)
      const a = rnd() * PI, nx = Math.cos(a), nz = Math.sin(a), gap = 0.06 + rnd() * 0.07;
      const ox = cx + (rnd() - 0.5) * ax * 0.5, oz = cz + (rnd() - 0.5) * az * 0.5;
      const A = tagliaPoligono(P, [ox + nx * gap, oz + nz * gap], [nx, nz]);
      const B = tagliaPoligono(P, [ox - nx * gap, oz - nz * gap], [-nx, -nz]);
      if (A.length >= 3) cimaB = blocco(T, A, sotto, sopra, sc, sm, rnd, dati(), str);
      if (B.length >= 3) blocco(T, B, sotto, piano(yTop - (yTop - yPrima) * (0.15 + rnd() * 0.2)), sc, sm, rnd, dati(), str);
    } else cimaB = blocco(T, P, sotto, sopra, sc, sm, rnd, dati(), str);
    if (s === ns - 1 || !cimaB) break;
    // lo strato di sopra: poco più stretto, arretrato, appoggiato sulla cima vera di questo (sporge appena)
    const appoggio = rientra(cimaB, -0.1);
    ax *= 0.8 + rnd() * 0.15; az *= 0.8 + rnd() * 0.15;
    const sd = 0.1 + rnd() * 0.16;
    cx += ddx * sd * ax; cz += ddz * sd * az;
    P = intersecaPoligoni(poligono(rnd, 5 + Math.floor(rnd() * 3), ax, az, ry + (rnd() - 0.5) * 0.5, cx, cz), appoggio);
    if (P.length < 3) break;
    sotto = piano(yTop - 0.12); yPrima = yTop;
  }
  // lastre staccate appoggiate alla pila dalla parte dei gradini, inclinate in fuori
  const nl = Math.floor(rnd() * 2.5);
  for (let k = 0; k < nl; k++) {
    const a = da + PI + (rnd() - 0.5) * 2.4, dim = (0.32 + rnd() * 0.2) * Math.min(sx, sz), pend = 0.16 + rnd() * 0.22;
    const px = x + Math.cos(a) * sx * 0.86, pz = z + Math.sin(a) * sz * 0.86;
    const gb = [-Math.cos(a) * pend, -Math.sin(a) * pend], yb = M + cima * (0.3 + rnd() * 0.3);
    const pb = (y) => (X, Z) => y + gb[0] * (X - px) + gb[1] * (Z - pz);
    blocco(T, poligono(rnd, 5 + Math.floor(rnd() * 2), dim, dim * (0.55 + rnd() * 0.3), -a - PI / 2 + (rnd() - 0.5) * 0.6, px, pz), pb(M - 2.4), pb(yb), 0.05, 0.1, rnd, [parte, rnd(), 0], [gb[0], gb[1], rnd() * 9]);
  }
  // blocchi caduti al piede, bassi e larghi, mezzi in acqua, storti
  const nc = Math.floor(rnd() * 2.6);
  for (let k = 0; k < nc; k++) {
    const a = rnd() * PI * 2, dim = Math.max(0.55, (0.3 + rnd() * 0.18) * Math.min(sx, sz));
    const px = x + Math.cos(a) * sx * 1.05, pz = z + Math.sin(a) * sz * 1.05;
    const ta = rnd() * PI * 2, tp = 0.2 + rnd() * 0.3, gb = [Math.cos(ta) * tp, Math.sin(ta) * tp], yb = M + 0.15 + rnd() * 0.35;
    const pb = (y) => (X, Z) => y + gb[0] * (X - px) + gb[1] * (Z - pz);
    blocco(T, poligono(rnd, 5 + Math.floor(rnd() * 2), dim, dim * (0.6 + rnd() * 0.3), rnd() * 6, px, pz), pb(M - 2.2), pb(yb), 0.06, 0.08, rnd, [parte, rnd(), 0], [gb[0], gb[1], rnd() * 9]);
  }
}
// lo scoglio del faro, fatto a mano: la base larga, il ripiano piatto dove stanno lo zoccolo e la casetta, spuntoni
// dietro (a sinistra della torre e a destra della casa), gradini davanti più bassi del ripiano, blocchi caduti
function scoglioFaro(T) {
  const [x, z] = FA.faro, M = FA.mare;
  const rnd = casuale(4711);
  const str = [0.0, -0.04, 3.7];
  const piano = (y) => (X, Z) => y + str[0] * (X - x) + str[1] * (Z - z);
  blocco(T, poligono(rnd, 9, 10.0, 8.6, 0.3, x + 0.6, z + 0.3), piano(M - 3), piano(M + 2.7), 0.35, 0.3, rnd, [0, 0.5, 0], str);
  // il ripiano: copre lo zoccolo e la casetta (più un margine), la cima piatta a 1,55 m sopra l'alzata; i fianchi grezzi
  const req = [];
  for (let k = 0; k < 7; k++) { const a = ((k + 0.3) / 7) * PI * 2; req.push([x + Math.cos(a) * 3.9, z + Math.sin(a) * 3.9]); }
  for (const [dx, dz] of [[CASA.x0 - 0.4, CASA.z0 - 0.55], [CASA.x1 + 0.55, CASA.z0 - 0.55], [CASA.x1 + 0.55, CASA.z1 + 0.6], [CASA.x0 - 0.4, CASA.z1 + 0.7], [CASA.porta, CASA.z1 + 0.85]]) req.push([x + dx, z + dz]);
  for (let k = 0; k < 4; k++) { const a = rnd() * PI * 2; req.push([x + 2.2 + Math.cos(a) * 5.4, z + 1.1 + Math.sin(a) * 4.4]); }
  const yR = CASA.piano + FA.alza, base = piano(M + 2.7);
  blocco(T, rientra(scafo2D(req), -0.36), piano(M - 2.5), () => yR, 0.2, 0.16, rnd, [0, 0.42, 1], [0, 0, 1.3], base, 0.6, true);
  // [dx, dz, semiasse x, semiasse z, rotazione, cima sopra il mare, vertici]
  for (const [dx, dz, ax, az, ro, h, n] of [
    [-6.0, -3.4, 3.0, 2.4, 0.5, 6.9, 8], [-3.5, -6.6, 3.4, 2.2, 1.0, 6.2, 7], [8.7, -3.5, 2.2, 1.8, 2.2, 6.0, 7],
    [5.0, -6.2, 3.0, 2.0, 0.2, 5.6, 7], [-5.6, 4.7, 2.6, 1.9, 0.9, 3.9, 7], [-8.6, 0.8, 2.0, 1.7, 0.3, 3.3, 6],
  ]) blocco(T, poligono(rnd, n, ax, az, ro, x + dx, z + dz), piano(M - 2.0), piano(M + h), 0.04 * (h + 2) + 0.04, 0.14, rnd, [0, rnd(), 1], str, base);
  for (const [dx, dz, d, h] of [[3.2, 8.0, 1.5, 0.8], [9.4, 4.6, 1.3, 1.3], [-9.6, 4.4, 1.6, 1.0], [-1.6, 8.6, 1.1, 0.5]]) {
    const gb = [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5], px = x + dx, pz = z + dz;
    const pb = (y) => (X, Z) => y + gb[0] * (X - px) + gb[1] * (Z - pz);
    blocco(T, poligono(rnd, 6, d, d * 0.8, rnd() * 6, px, pz), pb(M - 2), pb(M + h), 0.06, 0.1, rnd, [0, rnd(), 0], [gb[0], gb[1], rnd() * 9]);
  }
}
// il cordolo del molo: blocchi lungo il bordo (12-16 cm sopra le lastre, la faccia esterna sul filo del muro), con
// giunti, smussi e qualche spigolo rotto; si salta dove stanno il lampione e le due bitte del bordo
function cordoloMolo(T) {
  const rnd = casuale(5101);
  const X0 = FA.lato - FA.angolo, ZA = FA.fine + FA.angolo, W = 0.47, Y0 = -0.45;
  const salta = [[FA.lampione[0], FA.lampione[2], 0.75], ...BITTE_BORDO.map(([bx, , bz]) => [bx, bz, 0.66])];
  const pietra = (pts, wfn) => {
    let mx = 0, mz = 0;
    for (const [px, pz] of pts) { mx += px / pts.length; mz += pz / pts.length; }
    if (salta.some(([sx, sz, r]) => Math.hypot(mx - sx, mz - sz) < r)) return;
    let P = scafo2D(pts);
    if (rnd() < 0.45) {                                   // uno spigolo rotto: l'angolo tagliato di sbieco
      const k = Math.floor(rnd() * P.length), a = P[(k + P.length - 1) % P.length], b = P[k], c = P[(k + 1) % P.length], t = 0.05 + rnd() * 0.08;
      const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      P.splice(k, 1, [b[0] + (a[0] - b[0]) * t / la, b[1] + (a[1] - b[1]) * t / la], [b[0] + (c[0] - b[0]) * t / lc, b[1] + (c[1] - b[1]) * t / lc]);
    }
    const h = 0.12 + rnd() * 0.045, gx = (rnd() - 0.5) * 0.03, gz = (rnd() - 0.5) * 0.03;
    blocco(T, P, () => Y0, (X, Z) => h + gx * (X - mx) + gz * (Z - mz), 0.006, 0.035 + rnd() * 0.025, rnd, [2, rnd(), wfn], [0, 0, 0], () => 0, 0);
  };
  const dritto = (ax, az, bx, bz, nx, nz) => {               // bordo esterno da a a b, normale verso il mare
    const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
    const o = (u, w) => [ax + tx * u - nx * w, az + tz * u - nz * w];
    for (let u = 0; u < L - 0.3;) {
      const l = Math.min(L - u, 1.05 + rnd() * 0.75), u1 = u + l - 0.035;
      pietra([o(u, -0.03), o(u1, -0.03), o(u1, W), o(u, W)], (X, Z) => (ax - X) * nx + (az - Z) * nz);
      u += l;
    }
  };
  const angolo = (cx, cz, a0, a1) => {
    const R1 = FA.angolo + 0.03, R0 = FA.angolo - W, da = (a1 - a0) / 4;
    const pt = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    for (let k = 0; k < 4; k++) {
      const b0 = a0 + da * k + 0.006, b1 = a0 + da * (k + 1) - 0.006;
      pietra([pt(b0, R1), pt((b0 + b1) / 2, R1 * 1.004), pt(b1, R1), pt(b1, R0), pt(b0, R0)], (X, Z) => FA.angolo - Math.hypot(X - cx, Z - cz));
    }
  };
  dritto(-FA.lato, 2.2, -FA.lato, ZA, -1, 0);
  angolo(-X0, ZA, PI, 1.5 * PI);
  dritto(-X0, FA.fine, X0, FA.fine, 0, -1);
  angolo(X0, ZA, 1.5 * PI, 2 * PI);
  dritto(FA.lato, ZA, FA.lato, 2.2, 1, 0);
}
function scogliFaro(R, st) {
  const T = { pos: [], nor: [], bar: [], alt: [], dat: [], str: [] };
  scoglioFaro(T);
  SCOGLI.forEach((s, i) => { if (i > 0) pilaScoglio(T, s, 1); });
  cordoloMolo(T);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(T.nor, 3));
  geo.setAttribute('aBari', new THREE.Float32BufferAttribute(T.bar, 3));
  geo.setAttribute('aAlt', new THREE.Float32BufferAttribute(T.alt, 3));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(T.dat, 4));
  geo.setAttribute('aStrato', new THREE.Float32BufferAttribute(T.str, 3));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, uFlash: st.flash, uOnde: st.onde, uFasi: st.fasi, uLampada: st.lampada, uLume: st.lume,
      uChiave: { value: DIR_CHIAVE }, uLuna: { value: DIR_LUNA }, uLanterna: { value: LANTERNA },
    },
    vertexShader: /* glsl */`
      attribute vec3 aBari, aAlt, aStrato;
      attribute vec4 aDati;
      varying vec3 vW, vN, vBar, vAlt, vStr; varying vec4 vDat;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vBar = aBari; vAlt = aAlt; vStr = aStrato; vDat = aDati;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFlash;
      uniform vec3 uChiave, uLuna, uLanterna;
      uniform vec4 uLampada, uLume;
      ${GLSL_ONDE}
      varying vec3 vW, vN, vBar, vAlt, vStr; varying vec4 vDat;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      // rumore proiettato sui tre piani, pesato con la normale; r, g, b sono tre rumori diversi della stessa lettura
      vec3 tri3(vec3 p, vec3 w, float s) {
        return texture2D(tRumore, p.zy * (s * 0.125)).rgb * w.x + texture2D(tRumore, (p.xz * s + 1.7) * 0.125).rgb * w.y
             + texture2D(tRumore, (p.xy * s + 3.1) * 0.125).rgb * w.z;
      }
      // rilievo da una quota (derivate dello schermo)
      vec3 rilievo(vec3 p, vec3 n, float h) {
        vec3 dpx = dFdx(p), dpy = dFdy(p);
        vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
        float det = dot(dpx, r1);
        vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
        return normalize(abs(det) * n - gr);
      }
      void main() {
        vec3 n0 = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(vW - cameraPosition);
        float parte = vDat.x;
        vec3 w = pow(abs(n0), vec3(4.0)); w /= (w.x + w.y + w.z);
        vec3 A = tri3(vW, w, 0.28), B = tri3(vW, w, 0.9);
        float m1 = A.r, cr = A.g, m2 = B.g;
        float vicino = 1.0 - smoothstep(35.0, 110.0, dist);
        // facce piatte: solo la grana
        vec3 n = rilievo(vW, n0, (A.b * 0.45 + B.r * 0.35 + m2 * 0.12) * vicino);
        float hO = 0.0;
        for (int i = 0; i < 3; i++) { vec4 o = uOnde[i]; hO += o.w * sin(o.z * dot(o.xy, vW.xz) - uFasi[i]); }
        float sopraM = vW.y - ${FA.mare.toFixed(2)};
        float sopra = sopraM - hO;
        // spigoli: metri dal più vicino (esatti sul piano del triangolo), sbocconcellati dal rumore
        float dS = min(min(vBar.x * vAlt.x, vBar.y * vAlt.y), vBar.z * vAlt.z);
        float wS = (0.045 + 0.0011 * dist) * (0.55 + 0.9 * B.b);
        float spig = smoothstep(wS, wS * 0.15, dS) * smoothstep(0.3, 0.52, A.b * 0.55 + m2 * 0.45);
        vec3 alb;
        float bag;
        if (parte < 1.5) {
          // granito grigio caldo a macchie (ogni blocco un poco diverso), crepe scure; gli strati: righe sottili e
          // fasce di tono sui fianchi, con la pendenza dello scoglio
          alb = mix(lin(vec3(0.27, 0.26, 0.25)), lin(vec3(0.46, 0.44, 0.41)), smoothstep(0.22, 0.82, m1));
          alb *= (0.78 + 0.44 * m2) * (0.84 + 0.32 * vDat.z);
          // le crepe: giunti che scendono lungo i fianchi (rumore stirato in quota), a tratti
          float crk = tri3(vW * vec3(1.0, 0.2, 1.0) + 5.3, w, 0.45).g;
          alb *= 1.0 - 0.6 * smoothstep(0.035, 0.0, abs(crk - 0.5)) * smoothstep(0.42, 0.6, B.r) * (1.0 - smoothstep(30.0, 90.0, dist));
          float sy = (vW.y - vStr.x * vW.x - vStr.y * vW.z) / 0.46 + vStr.z + (B.r - 0.5) * 0.45;
          float fy = fract(sy), fianco = 1.0 - smoothstep(0.5, 0.8, n0.y);
          alb *= 1.0 - 0.5 * smoothstep(0.075, 0.0, min(fy, 1.0 - fy)) * smoothstep(0.32, 0.55, A.g) * fianco * (1.0 - smoothstep(30.0, 95.0, dist));
          alb *= 1.0 + (fract(sin(floor(sy) * 12.9898 + vStr.z * 78.233) * 43758.5453) - 0.5) * 0.22 * fianco;
          // licheni gialli all'asciutto sulle facce che guardano in su
          alb = mix(alb, lin(vec3(0.52, 0.47, 0.3)), smoothstep(0.6, 0.72, B.b) * smoothstep(2.0, 3.2, sopraM) * smoothstep(0.3, 0.8, n.y) * 0.55);
          // ombra al piede dei blocchi impilati
          alb *= mix(1.0, 0.42 + 0.58 * smoothstep(0.1, 0.7, vDat.y), vDat.w);
          // il mare: bagnato più scuro in basso, alghe nere al pelo dell'acqua
          bag = smoothstep(2.6, 0.7, sopraM + (m1 - 0.5) * 0.8);
          alb *= 1.0 - 0.45 * bag;
          alb = mix(alb, lin(vec3(0.05, 0.065, 0.05)), smoothstep(1.3, 0.35, sopraM + (m1 - 0.5) * 1.0) * 0.8);
        } else {
          // il cordolo: granito come le lastre, ogni pietra di un tono; alghe verdi scure sulla faccia verso il mare e
          // sul filo esterno, a chiazze sulla cima (le onde ci passano sopra), nei giunti e al piede verso le lastre
          alb = mix(lin(vec3(0.26, 0.26, 0.25)), lin(vec3(0.36, 0.35, 0.33)), vDat.z) * (0.8 + 0.4 * m2);
          alb *= 1.0 - 0.45 * smoothstep(0.045, 0.0, abs(cr - 0.5)) * (1.0 - smoothstep(20.0, 60.0, dist));
          float fuori = smoothstep(0.3, -0.02, vDat.w + (m1 - 0.5) * 0.25);
          float chiazze = smoothstep(0.5, 0.66, B.b * 0.6 + m1 * 0.4);
          float giunto = (1.0 - smoothstep(0.3, 0.6, n0.y)) * smoothstep(0.1, 0.0, dS);
          float piede = smoothstep(0.075, 0.0, vDat.y + (m2 - 0.5) * 0.06) * (1.0 - smoothstep(0.3, 0.6, n0.y));
          float alghe = clamp(max(max(fuori * (0.55 + 0.45 * chiazze), chiazze * 0.75), max(giunto * 0.8, piede)), 0.0, 1.0);
          vec3 verde = mix(lin(vec3(0.16, 0.24, 0.09)), lin(vec3(0.3, 0.42, 0.13)), smoothstep(0.55, 0.8, B.r));
          alb = mix(alb, verde * (0.75 + 0.5 * m2), alghe * 0.9);
          alb *= 0.6 + 0.4 * smoothstep(0.0, 0.1, vDat.y);
          spig *= 0.4;
          bag = 0.6;
        }
        // gli spigoli: la pietra consumata, più chiara
        alb = mix(alb, alb * 1.85 + lin(vec3(0.03, 0.035, 0.04)), spig * 0.8);
        // luce: la chiave fredda di scena e il riempimento del cielo
        float nk = dot(n, uChiave);
        vec3 c = alb * (lin(vec3(0.74, 0.79, 0.92)) * smoothstep(-0.25, 0.9, nk) + lin(vec3(0.24, 0.28, 0.36)) * (0.6 + 0.4 * n.y));
        // bagnato: un poco di cielo nelle facce e qualche scintilla della luna; gli spigoli lucidi; controluce sui fianchi
        vec3 r = reflect(-v, n);
        float q1 = 1.0 - max(dot(n, v), 0.0), q2 = q1 * q1;
        float F = 0.04 + 0.96 * q2 * q2 * q1;
        c += lin(vec3(0.2, 0.25, 0.34)) * F * (0.12 + 0.5 * bag);
        c += lin(vec3(0.85, 0.9, 1.0)) * pow(max(dot(r, uLuna), 0.0), 80.0) * 1.2 * bag * smoothstep(0.5, 0.72, m2);
        c += lin(vec3(0.5, 0.57, 0.72)) * spig * (0.1 + 0.35 * F + 0.3 * pow(max(dot(r, uLuna), 0.0), 6.0));
        float rim = pow(1.0 - max(dot(n0, v), 0.0), 3.0) * smoothstep(-0.2, 0.5, dot(n0, uLuna)) * (1.0 - smoothstep(0.5, 0.9, n0.y));
        c += lin(vec3(0.42, 0.5, 0.68)) * rim * 0.4;
        if (parte < 0.5) {
          // la lanterna del faro accende un poco la cima del suo scoglio; la lanterna della porta il ripiano davanti
          vec3 dL = uLanterna - vW;
          float dl = length(dL);
          c += alb * lin(vec3(1.0, 0.74, 0.42)) * max(dot(n, dL / dl), 0.0) * 2.6 / (1.0 + dl * dl * 0.004);
          vec3 dP = uLume.xyz - vW;
          float dp = length(dP);
          c += alb * lin(vec3(1.0, 0.68, 0.36)) * uLume.w * max(dot(n, dP / dp), 0.0) * 2.0 / (1.0 + dp * dp * 1.2);
        } else if (parte > 1.5) {
          // il cordolo: la pozza di luce calda del lampione (dondola con lui)
          vec3 dP = vec3(uLampada.x, 2.75, uLampada.y) - vW;
          vec2 dlp = vW.xz - uLampada.xy;
          c += alb * lin(vec3(1.0, 0.72, 0.4)) * uLampada.z / (1.0 + dot(dlp, dlp) / 2.6) * 2.4 * (0.4 + 0.6 * max(dot(n, normalize(dP)), 0.0));
        }
        // l'onda che sbatte: l'acqua sale sulla roccia subito dopo la cresta, poi scende a rivoli bianchi
        vec4 o0 = uOnde[0];
        float s0 = mod(1.5707963 - (o0.z * dot(o0.xy, vW.xz) - uFasi[0]), 6.2831853) / sqrt(9.81 * o0.z);
        float corsa = 1.3 * smoothstep(0.0, 0.3, s0) * exp(-s0 / 0.8);
        float rn = tri3(vW * vec3(1.0, 0.22, 1.0) + vec3(0.0, s0 * 0.3, 0.0), w, 1.4).g;
        float sch = smoothstep(0.12, -0.08, sopra - corsa) * smoothstep(0.15, 0.5, corsa) * smoothstep(0.4, 0.62, rn * 0.7 + B.b * 0.3) * 0.9;
        sch += smoothstep(0.8, 0.9, rn) * smoothstep(0.45, 0.7, B.b) * smoothstep(1.5, 0.2, sopra) * exp(-s0 / 1.6) * 0.45;
        sch *= step(-0.05, sopra);
        c = mix(c, lin(vec3(0.68, 0.76, 0.82)) * (0.85 + 0.3 * smoothstep(0.0, 1.0, n.y)), clamp(sch, 0.0, 1.0) * 0.85);
        c *= 1.0 + uFlash * 1.6;
        c = mix(c, lin(vec3(0.16, 0.2, 0.25)) * (1.0 + uFlash), smoothstep(30.0, 330.0, dist) * 0.8);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false, extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'scogli'; m.renderOrder = -1100; m.frustumCulled = false;
  return m;
}

// ---- Il fascio del faro: due coni morbidi opposti che girano (un giro ogni 16 s); si vedono di fianco, attraverso la
// pioggia (strisce che scendono), e spariscono quando puntano verso di noi: lì c'è il bagliore ----
const FASCIO_P = 16;
function fascioFaro(R, st) {
  const LEN = 135, RAD = 5.2, seg = 28, nl = 14;
  const pos = [], s = [], idx = [];
  for (const verso of [1, -1]) {
    const b = pos.length / 3;
    for (let j = 0; j <= nl; j++) {
      const t = j / nl, r = 0.55 + t * RAD;
      for (let i = 0; i <= seg; i++) { const a = (i / seg) * PI * 2; pos.push(verso * t * LEN, Math.sin(a) * r, Math.cos(a) * r); s.push(t); }
    }
    for (let j = 0; j < nl; j++) for (let i = 0; i < seg; i++) {
      const a = b + j * (seg + 1) + i, c = a + seg + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, uFascio: st.fascio, uCade: st.cade, uFlash: st.flash, uLanterna: { value: LANTERNA } },
    vertexShader: /* glsl */`
      attribute float aS;
      uniform float uFascio;
      uniform vec3 uLanterna;
      varying float vS; varying vec3 vW, vN, vL;
      void main() {
        float ps = uFascio - 1.5707963, cp = cos(ps), sp = sin(ps);
        float ti = -0.035, ct = cos(ti), st_ = sin(ti);
        vec3 p = vec3(position.x * ct - position.y * st_, position.x * st_ + position.y * ct, position.z);
        vec3 n = vec3(normal.x * ct - normal.y * st_, normal.x * st_ + normal.y * ct, normal.z);
        p = vec3(p.x * cp + p.z * sp, p.y, -p.x * sp + p.z * cp);
        n = vec3(n.x * cp + n.z * sp, n.y, -n.x * sp + n.z * cp);
        vL = position;
        vec3 w = uLanterna + p;
        vW = w; vN = n; vS = aS;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uCade, uFlash;
      varying float vS; varying vec3 vW, vN, vL;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        vec3 v = normalize(cameraPosition - vW);
        float edge = abs(dot(normalize(vN), v));
        // più denso vicino alla lanterna, poi si apre e si spegne; raggi lunghi (la luce passa tra le gocce a fasci)
        float a = pow(edge, 2.2) * (pow(1.0 - vS, 1.7) + 1.6 * exp(-vS * 14.0)) * smoothstep(0.0, 0.03, vS);
        float raggi = fbmT(vec2(atan(vL.y, vL.z) * 1.6, abs(vL.x) * 0.008 + uCade * 0.03));
        float pi = fbmT2(vec2(vL.x * 0.05 + vL.z * 0.3, vW.y * 0.09 + uCade));
        a *= (0.45 + 0.75 * smoothstep(0.3, 0.75, raggi)) * (0.7 + 0.3 * smoothstep(0.35, 0.75, pi));
        gl_FragColor = vec4(lin(vec3(1.0, 0.95, 0.84)) * a * 0.085 * (1.0 + uFlash * 0.3), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fascio'; m.renderOrder = -600; m.frustumCulled = false;
  return m;
}

// ---- Bagliori: la lanterna del faro (col lampo quando il fascio guarda verso di noi), il lampione del molo, la
// finestra del guardiano, la luce rossa del porto in fondo che lampeggia ----
function bagliori(R, st) {
  const lista = [
    [LANTERNA.x, LANTERNA.y, LANTERNA.z, 10, 10, 0],
    [LANTERNA.x, LANTERNA.y, LANTERNA.z, 42, 2.2, 1],
    [GANCIO.x, GANCIO.y - 0.45, GANCIO.z, 1.9, 1.9, 2],
    [FA.faro[0] + FINESTRE[0][1], FA.alza + FINESTRE[0][2] + 0.55, FA.faro[1] + CASA.z1 + 0.3, 1.5, 1.5, 3],
    [LUME.x, LUME.y, LUME.z + 0.1, 1.2, 1.2, 3],
    [Math.sin(9.4 * GR) * 214, 1.2, ZC - Math.cos(9.4 * GR) * 214, 7, 7, 4],
  ];
  const n = lista.length;
  const geo = geometriaQuadratini(R, n, [['aCentro', 3, Float32Array.from(lista.flatMap((l) => l.slice(0, 3)))],
    ['aDim', 3, Float32Array.from(lista.flatMap((l) => l.slice(3, 6)))]]);
  geo.attributes.aCentro.setUsage(THREE.DynamicDrawUsage);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uFascio: st.fascio, uLampada: st.lampada, uRosso: st.rosso, uFlash: st.flash, uLanterna: { value: LANTERNA } },
    vertexShader: /* glsl */`
      attribute vec3 aCentro, aDim;
      uniform float uFascio, uRosso;
      uniform vec4 uLampada;
      uniform vec3 uLanterna;
      varying vec2 vUv; varying float vI, vTipo;
      void main() {
        vUv = uv; vTipo = aDim.z;
        vec4 mv = modelViewMatrix * vec4(aCentro, 1.0);
        float dist = -mv.z;
        mv.z += min(3.0, dist * 0.08);                       // un poco verso la camera: la lanterna non lo taglia
        vec3 tc = normalize(cameraPosition - uLanterna);
        vec3 b = vec3(sin(uFascio), 0.0, cos(uFascio));
        float lampo = pow(max(abs(dot(b, tc)), 0.0), 60.0);
        float I = 1.0;
        if (aDim.z < 0.5) I = 0.55 + 2.2 * lampo;
        else if (aDim.z < 1.5) I = lampo * 1.6;
        else if (aDim.z < 2.5) I = uLampada.z;
        else if (aDim.z < 3.5) I = 0.6;
        else I = uRosso;
        vI = I;
        mv.xy += position.xy * aDim.xy * (aDim.z < 0.5 ? 1.0 + lampo * 1.4 : 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFlash;
      varying vec2 vUv; varying float vI, vTipo;
      ${GLSL_LIN}
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float d = length(q);
        float a;
        vec3 col;
        if (vTipo > 0.5 && vTipo < 1.5) { a = exp(-q.x * q.x * 6.0 - q.y * q.y * 60.0) * (1.0 - smoothstep(0.7, 1.0, abs(q.x))); col = vec3(1.0, 0.86, 0.6); }
        else {
          a = exp(-d * d * 7.0) * 0.8 + exp(-d * 3.5) * 0.25;
          a *= 1.0 - smoothstep(0.8, 1.0, d);
          col = vTipo < 0.5 ? vec3(1.0, 0.86, 0.58) : vTipo < 2.5 ? vec3(1.0, 0.72, 0.4) : vTipo < 3.5 ? vec3(1.0, 0.7, 0.38) : vec3(1.0, 0.25, 0.18);
        }
        a *= vI * (1.0 - uFlash * 0.4);
        if (a < 0.003) discard;
        gl_FragColor = vec4(lin(col) * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'bagliori'; m.renderOrder = 6; m.frustumCulled = false;
  m.userData.aggiorna = () => {
    const a = st.oscilla.value;
    geo.attributes.aCentro.setXYZ(2, GANCIO.x + 0.45 * Math.sin(a), GANCIO.y - 0.45 * Math.cos(a), GANCIO.z);
    geo.attributes.aCentro.needsUpdate = true;
  };
  return m;
}

// ---- Spruzzi: quando la cresta dell'onda lunga arriva sul muro del molo o sugli scogli, una lama d'acqua sale (si
// apre a ventaglio, poi ricade e si sfa in nebbia) e le gocce volano: quelle del molo ricadono sulle lastre. Tutto
// dipende dalla fase dell'onda nel punto (la stessa del mare): niente stato, gli spruzzi vanno a tempo con le onde ----
// [x, z, forza, scala]
const EMETTITORI = [
  [-16.4, -6.0, 1.0, 1], [-11.6, -7.0, 0.9, 1], [-6.6, -7.0, 0.7, 1], [-1.4, -7.0, 0.45, 1], [3.8, -7.0, 0.5, 1],
  [8.8, -7.0, 0.8, 1], [13.0, -7.0, 0.95, 1], [16.4, -6.0, 1.0, 1],
  [21.5, -35.6, 1.0, 1.5], [34.5, -42.4, 1.0, 1.7], [13.6, -30.4, 0.9, 1.3], [28.5, -29.2, 0.85, 1.2], [-36.5, -71.0, 1.0, 1.9],
  [-42.0, -61.2, 0.9, 1.3], [-18.5, -36.4, 0.8, 1.1],
];
const SBUFFI = 16, GOCCE_SPRUZZO = 20;
function statoSpruzzi(t, out) {
  const o = ONDE[0], o2 = ONDE[1];
  EMETTITORI.forEach(([x, z, fe], e) => {
    const th = o.k * (o.dx * x + o.dz * z) - o.w * t;
    const giri = (PI / 2 - th) / (2 * PI);
    const n = Math.floor(giri);
    const tau = (giri - n) * 2 * PI / o.w;
    const th2 = o2.k * (o2.dx * x + o2.dz * z) - o2.w * (t - tau);
    const f = (0.5 + 0.5 * Math.cos(th2)) * (0.7 + 0.6 * hash(n * 3.71 + e * 11.3)) * fe;
    out[e].set(tau, Math.min(1, f), hash(n * 1.93 + e * 5.1), hash(n * 0.77 + e * 2.9));
  });
}
function spruzziFaro(R, L, st) {
  const nE = EMETTITORI.length, per = SBUFFI + GOCCE_SPRUZZO, n = nE * per;
  const rnd = casuale(9123);
  const d1 = new Float32Array(n * 4), d2 = new Float32Array(n * 4);
  let k = 0;
  for (let e = 0; e < nE; e++) {
    for (let j = 0; j < per; j++, k++) {
      d1.set([e, j < SBUFFI ? 0 : 1, rnd(), rnd()], k * 4);
      d2.set([rnd(), rnd(), rnd(), rnd()], k * 4);
    }
  }
  const geo = geometriaQuadratini(R, n, [['aDati', 4, d1], ['aDati2', 4, d2]]);
  const emit = EMETTITORI.map(([x, z, , sc]) => new THREE.Vector4(x, z, sc, 0));
  const stato = EMETTITORI.map(() => new THREE.Vector4(9, 0, 0, 0));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tSpruzzo: { value: L.tex('faro_spruzzo.webp', { anisotropia: 1 }) }, uEmit: { value: emit }, uStato: { value: stato }, uFlash: st.flash, uPronto: L.pronto },
    vertexShader: /* glsl */`
      attribute vec4 aDati, aDati2;
      uniform vec4 uEmit[${nE}], uStato[${nE}];
      varying vec2 vUv; varying float vA, vTipo, vEta, vCella;
      void main() {
        int e = int(aDati.x + 0.5);
        vec4 em = uEmit[0], s = uStato[0];
        for (int i = 0; i < ${nE}; i++) if (i == e) { em = uEmit[i]; s = uStato[i]; }
        float tau = s.x, f = s.y;
        vec3 base = vec3(em.x, ${(FA.mare + 0.7).toFixed(2)}, em.y);
        vec3 tc = cameraPosition - base; tc.y = 0.0; tc = normalize(tc);
        vec3 dx = vec3(tc.z, 0.0, -tc.x);
        base += tc * 0.9;
        vec4 mv;
        vUv = uv; vTipo = aDati.y;
        if (aDati.y < 0.5) {
          // sbuffo: parte un poco dopo l'urto, vola a ventaglio frenato dall'aria, il vento lo porta, si gonfia e si sfa
          float a = tau - aDati.z * aDati.z * 0.5;
          float ang = (aDati.w - 0.5) * 1.45;
          float vel = (3.2 + 6.5 * aDati2.x) * sqrt(f) * sqrt(em.z) * (1.0 - 0.3 * abs(aDati.w - 0.5) * 2.0);
          vec3 v0 = dx * sin(ang) * vel + vec3(0.0, cos(ang) * vel, 0.0) + tc * (aDati2.y - 0.5) * 2.5;
          float fr = (1.0 - exp(-1.5 * max(a, 0.0))) / 1.5;
          vec3 p = base + v0 * fr + vec3(1.3 * a, -2.2 * a * a, 0.0);
          float sz = (0.6 + 0.9 * aDati2.z) * em.z * (0.35 + 1.05 * (1.0 - exp(-max(a, 0.0) / 0.5))) * (0.75 + 0.5 * f);
          mv = viewMatrix * vec4(p, 1.0);
          mv.xy += position.xy * sz * 2.0;
          vA = step(0.28, f) * step(0.0, a) * smoothstep(0.0, 0.07, a) * (1.0 - smoothstep(1.1, 2.5, a)) * (0.7 + 0.3 * f);
          vEta = a;
          vCella = floor(fract(aDati2.w + s.z) * 3.999);
        } else {
          float td = tau - aDati.z * 0.3;
          vec3 v0 = dx * (aDati.w - 0.5) * 6.0 + vec3(0.0, (4.5 + 6.5 * aDati2.x) * sqrt(f) * sqrt(em.z), 0.0)
            + tc * (em.z > 1.05 ? (aDati2.y - 0.5) * 3.0 : 1.0 + 3.5 * aDati2.y);
          vec3 p0 = base + dx * (aDati2.z - 0.5) * 2.2 * em.z + vec3(0.0, 1.0, 0.0);
          vec3 p = p0 + v0 * td + vec3(0.0, -4.9 * td * td, 0.0);
          vec3 vel = v0 + vec3(0.0, -9.8 * td, 0.0);
          mv = viewMatrix * vec4(p, 1.0);
          vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
          vec2 dir = normalize(vv.xy + vec2(0.0, 1e-4));
          float sz = (0.035 + 0.05 * aDati2.w) * (0.8 + 0.4 * em.z);
          float lung = 1.0 + length(vv.xy) * 0.05;
          mv.xy += dir * position.y * sz * lung * 2.0 + vec2(-dir.y, dir.x) * position.x * sz;
          vA = step(0.28, f) * step(0.0, td) * smoothstep(2.3, 1.5, td) * step(${(FA.mare - 0.6).toFixed(2)}, p.y);
          vEta = td; vCella = 0.0;
        }
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tSpruzzo;
      uniform float uFlash, uPronto;
      varying vec2 vUv; varying float vA, vTipo, vEta, vCella;
      ${GLSL_LIN}
      void main() {
        float a;
        vec3 col;
        if (vTipo < 0.5) {
          vec2 cel = vec2(mod(vCella, 2.0), floor(vCella / 2.0)) * 0.5;
          vec4 t = texture2D(tSpruzzo, cel + vUv * 0.5, vEta * 0.8);
          float er = smoothstep(0.3, 2.3, vEta) * 0.8;
          a = smoothstep(er, er + 0.3, t.a) * vA;
          col = t.rgb * lin(vec3(0.78, 0.83, 0.9)) * 1.25;
        } else {
          float d = length(vUv - 0.5) * 2.0;
          a = (1.0 - smoothstep(0.25, 1.0, d)) * vA * 0.85;
          col = lin(vec3(0.72, 0.8, 0.88));
        }
        a *= uPronto;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * (1.0 + uFlash * 1.8), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'spruzzi'; m.renderOrder = 2; m.frustumCulled = false;
  m.userData.aggiorna = (t) => statoSpruzzi(t, stato);
  return m;
}

// ---- Cortine di pioggia lontane sul mare: veli a strisce che scendono, storti dal vento, che salgono nelle nuvole ----
function cortinePioggia(R, st) {
  // yaw, distanza, larghezza, cima, alfa
  const strati = [[-74, 300, 120, 50, 0.34], [-44, 330, 70, 46, 0.28], [1, 345, 80, 46, 0.22], [27, 208, 55, 36, 0.24], [56, 280, 120, 50, 0.32], [88, 300, 110, 50, 0.3]];
  const pos = [], uv = [], dati = [], idx = [];
  strati.forEach(([yaw, d, w, cima, alfa], i) => {
    const b = pos.length / 3;
    const cx = Math.sin(yaw * GR) * d, cz = ZC - Math.cos(yaw * GR) * d;
    const tx = Math.cos(yaw * GR), tz = Math.sin(yaw * GR);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(cx + tx * (u - 0.5) * w, FA.mare + v * (cima - FA.mare), cz + tz * (u - 0.5) * w);
      uv.push(u, v);
      dati.push(alfa, i * 7.3 + 1.1, w, cima - FA.mare);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 4));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { tRumore: { value: texturaRumore() }, uCade: st.cade, uDeriva: st.deriva, uVento: st.vento, uFlash: st.flash, uPronto: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aDati;
      varying vec2 vUv; varying vec4 vD;
      void main() { vUv = uv; vD = aDati; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uCade, uDeriva, uVento, uFlash;
      varying vec2 vUv; varying vec4 vD;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        float x = vUv.x * vD.z, y = vUv.y * vD.w;
        float xs = x + y * (0.25 + 0.12 * uVento) + uDeriva + vD.y * 13.0;
        float righe = fbmT(vec2(xs * 0.42, y * 0.03 + uCade));
        float corpo = fbmT2(vec2(xs * 0.035, y * 0.02 + vD.y));
        float a = (smoothstep(0.38, 0.72, righe) * 0.55 + 0.45) * smoothstep(0.25, 0.65, corpo);
        a *= smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(1.0, 0.5, vUv.y) * smoothstep(0.0, 0.04, vUv.y);
        a *= vD.x * (1.0 + uFlash * 1.2);
        if (a < 0.004) discard;
        gl_FragColor = vec4(lin(vec3(0.36, 0.42, 0.52)) * (1.0 + uFlash * 1.6), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cortine'; m.renderOrder = -650; m.frustumCulled = false;
  return m;
}

// ---- Fulmini sul mare: uno ogni 6-12 s (in uno slot di 9 s, a un momento a caso dei primi 3), due o tre guizzi,
// in tre zone del cielo (a sinistra oltre il faro, al centro a destra della luna, a destra oltre il promontorio) ----
const LAMPO_SLOT = 9;
function lampoFaro(t) {
  const k0 = Math.floor(t / LAMPO_SLOT);
  for (const k of [k0, k0 - 1]) {
    const h = (i) => hash(k * 7.13 + i * 1.37 + 11.1);
    const d = t - (k * LAMPO_SLOT + h(1) * 3.0);
    if (d < 0 || d > 1.2) continue;
    const n = 2 + Math.floor(h(2) * 2);
    let f = 0, tt = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) tt += 0.08 + h(3 + i) * 0.12;
      const dd = d - tt;
      if (dd >= 0) f = Math.max(f, (i === 0 ? 1 : 0.5 + 0.45 * h(7 + i)) * Math.exp(-dd / 0.055));
    }
    const coda = 0.25 * Math.exp(-d / 0.3);
    const z = h(10);
    const yaw = z < 0.3 ? -33 + h(11) * 8 : z < 0.65 ? 1 + h(11) * 11 : z < 0.92 ? 16 + h(11) * 14 : 44 + h(11) * 26;
    return { f, coda, yaw, dist: 212 + h(12) * 40, cella: Math.floor(h(13) * 4), specchio: h(14) < 0.5 };
  }
  return null;
}
function fulmineFaro(R, L) {
  const geo = R(new THREE.PlaneGeometry(1, 1));
  geo.translate(0, -0.5, 0);
  const uni = { tFulmini: { value: L.tex('fulmini.webp') }, uCella: { value: new THREE.Vector3() }, uForza: { value: 0 }, uPronto: L.pronto };
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tFulmini; uniform vec3 uCella; uniform float uForza, uPronto;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(uCella.z > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y) * 0.5 + uCella.xy;
        vec4 t = texture2D(tFulmini, uv);
        float a = t.a * uForza * uPronto * smoothstep(1.0, 0.7, vUv.y);
        if (a < 0.004) discard;
        gl_FragColor = vec4(t.rgb * vec3(0.82, 0.86, 1.0) * a * 1.3, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fulmine'; m.renderOrder = -645; m.frustumCulled = false; m.visible = false;
  m.userData.aggiorna = (t, st) => {
    const l = lampoFaro(t);
    if (!l) {
      m.visible = false;
      st.flash.value = 0; st.lampo.value.z = 0; st.lampoDir.value.z = 0;
      return;
    }
    const cima = 3.5 + l.dist * Math.tan(9.5 * GR), alto = cima - FA.mare;
    _p.set(Math.sin(l.yaw * GR) * l.dist, cima, 14 - Math.cos(l.yaw * GR) * l.dist);
    m.position.copy(_p);
    m.rotation.set(0, -l.yaw * GR, 0);
    m.scale.set(alto * 0.55, alto, 1);
    m.visible = l.f > 0.04;
    uni.uCella.value.set((l.cella % 2) * 0.5, l.cella < 2 ? 0.5 : 0.0, l.specchio ? 1 : 0);
    uni.uForza.value = Math.min(1.3, l.f * 1.2);
    const lum = Math.max(l.f, l.coda * 1.6);
    st.flash.value = 0.55 * Math.min(1, lum);
    st.lampo.value.set(l.yaw, 7.5, 1.3 * Math.min(1, lum), 14);
    st.lampoDir.value.set(l.yaw, Math.atan2(cima * 0.45, l.dist) / GR, Math.min(1, l.f), 0);
  };
  return m;
}

// ---- Oggetti sul molo, ai lati (|x| > 13, verso il fondo): bitte di ghisa, la vecchia ancora incrostata con la sua
// catena, rotoli di cima bagnata, il lampione con la lanterna che dondola nel vento (gira attorno al gancio nel
// vertice). Una geometria sola; parti: 0 bitte, 1 catena, 2 ancora, 3 cime, 4 palo, 5 lanterna, 6 vetri ----
const tubo = (punti, raggio, seg, rad = 6, chiuso = false) => {
  const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)), chiuso, 'catmullrom', 0.5);
  const g = new THREE.TubeGeometry(curva, seg, raggio, rad, chiuso);
  // u in metri lungo la corda (per i trefoli ritorti)
  const uv = g.attributes.uv, lung = curva.getLength();
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * lung);
  return g;
};
function bitta(seme) {
  const prof = [[0, 0], [0.34, 0], [0.35, 0.05], [0.29, 0.09], [0.26, 0.2], [0.24, 0.4], [0.26, 0.48], [0.34, 0.55], [0.37, 0.59], [0.35, 0.63], [0.27, 0.67], [0.12, 0.7], [0, 0.705]];
  const g = KIT_DIPINTI.unisciVertici(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 18).toNonIndexed());
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {                 // la ghisa vecchia non è mai tornita perfetta: ammaccature
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.03 * Math.sin(x * 9 + y * 7 + seme) + 0.022 * Math.sin(z * 11 - y * 5 + seme * 2);
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}
// catena: maglie ovali alternate (una distesa, una in piedi) lungo un percorso
function catena(percorso, parti) {
  const curva = new THREE.CatmullRomCurve3(percorso.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const passo = 0.125, n = Math.floor(curva.getLength() / passo);
  const t = new THREE.Vector3(), b = new THREE.Vector3(), nn = new THREE.Vector3(), z = new THREE.Vector3();
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    curva.getPointAt(u, _p);
    curva.getTangentAt(u, t);
    b.crossVectors(t, SU);
    if (b.lengthSq() < 1e-4) b.set(1, 0, 0);
    b.normalize();
    nn.crossVectors(b, t).normalize();
    const y = k % 2 ? nn : b;
    z.crossVectors(t, y);
    const g = new THREE.TorusGeometry(0.05, 0.016, 4, 8);
    g.scale(1.6, 1, 1);
    _m.makeBasis(t, y, z).setPosition(_p.x, Math.max(_p.y, k % 2 ? 0.064 : 0.017), _p.z);
    g.applyMatrix4(_m);
    parti.push([g, 1]);
  }
}
// ancora ammiragliato: fusto, braccia curve con le marre, ceppo con le palle, cicala; poi la si posa di sbieco
// (appoggiata su un braccio e su una punta del ceppo, come cade un'ancora vera)
function ancora(pos, yaw) {
  const pz = [];
  const fusto = new THREE.CylinderGeometry(0.055, 0.085, 2.0, 8, 4); fusto.translate(0, 1.05, 0); pz.push(fusto);
  const croce = new THREE.SphereGeometry(0.11, 8, 6); croce.scale(1.35, 0.9, 1.05); pz.push(croce);
  const braccia = [[-0.8, 0.68, 0], [-0.64, 0.3, 0], [-0.35, 0.06, 0], [0, -0.03, 0], [0.35, 0.06, 0], [0.64, 0.3, 0], [0.8, 0.68, 0]];
  pz.push(tubo(braccia, 0.068, 30, 7));
  for (const sx of [-1, 1]) {                         // marre: punte a freccia sulla cima delle braccia
    const A = new THREE.Vector3(0.8 * sx, 0.68, 0), T = new THREE.Vector3(0.16 * sx, 0.38, 0).normalize();
    const N = new THREE.Vector3(-T.y, T.x, 0).multiplyScalar(sx);
    const f = new THREE.Shape();
    f.moveTo(0.16, 0); f.lineTo(-0.3, -0.24); f.lineTo(-0.2, 0); f.lineTo(-0.3, 0.13); f.closePath();
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    g.translate(0, 0, -0.025);
    _m.makeBasis(T, N, new THREE.Vector3().crossVectors(T, N)).setPosition(A);
    g.applyMatrix4(_m);
    pz.push(g);
  }
  const ceppo = new THREE.CylinderGeometry(0.045, 0.05, 2.1, 7); ceppo.rotateX(PI / 2); ceppo.translate(0, 1.9, 0); pz.push(ceppo);
  for (const sz of [-1, 1]) { const s = new THREE.SphereGeometry(0.075, 7, 5); s.translate(0, 1.9, 1.06 * sz); pz.push(s); }
  const cicala = new THREE.TorusGeometry(0.17, 0.034, 6, 14); cicala.translate(0, 2.2, 0); pz.push(cicala);
  // posa: piano per la pancia del braccio destro, la sua punta e la punta del ceppo
  const C = new THREE.Vector3(0.45, 0.04, 0), F = new THREE.Vector3(0.86, 0.78, 0), S = new THREE.Vector3(0, 1.9, 1.13);
  const su = new THREE.Vector3().crossVectors(F.clone().sub(C), S.clone().sub(C)).normalize().negate();
  _q.setFromUnitVectors(su, SU);
  const rot = new THREE.Matrix4().makeRotationFromQuaternion(_q);
  let ymin = 1e9;
  for (const g of pz) { g.applyMatrix4(rot); g.computeBoundingBox(); ymin = Math.min(ymin, g.boundingBox.min.y); }
  const fin = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos[0], -ymin - 0.01, pos[2]);
  for (const g of pz) g.applyMatrix4(fin);
  // dove sta la cicala (per attaccarci la catena)
  const cic = new THREE.Vector3(0, 2.2, 0).applyMatrix4(rot).applyMatrix4(fin);
  return { pezzi: pz, cicala: cic };
}
// rotolo di cima: spire a elica un poco storte, con la coda che va alla bitta e ci fa due giri
function rotolo(c, r, giri, seme, coda) {
  const rnd = casuale(seme), pts = [];
  const n = Math.round(giri * 22);
  const fasi = [rnd() * 6, rnd() * 6, rnd() * 6];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = u * giri * PI * 2 + fasi[0];
    const rr = r * (1 + 0.07 * Math.sin(a * 0.5 + fasi[1]) + 0.05 * Math.sin(a * 1.7 + fasi[2])) * (1 - 0.06 * u);
    pts.push([c[0] + Math.cos(a) * rr * 1.08, 0.028 + u * giri * 0.05 + 0.012 * Math.sin(a * 2.3 + fasi[1]), c[2] + Math.sin(a) * rr]);
  }
  pts.push(...coda);
  return tubo(pts, 0.027, Math.round(pts.length * 3.2), 6);
}
function giriBitta(b, da, giri, quota = 0.33) {
  const pts = [];
  const a0 = Math.atan2(da[2] - b[2], da[0] - b[0]);
  for (let i = 0; i <= giri * 10; i++) {
    const a = a0 + (i / 10) * PI * 2;
    pts.push([b[0] + Math.cos(a) * 0.29, quota + 0.055 * (i / 10) - 0.02 * Math.sin(a * 2), b[2] + Math.sin(a) * 0.29]);
  }
  return pts;
}
function lampione(parti) {
  const [lx, , lz] = FA.lampione;
  const prof = [[0, 0], [0.3, 0], [0.3, 0.12], [0.24, 0.16], [0.22, 0.3], [0.16, 0.36], [0.14, 0.5], [0.1, 0.62], [0.085, 2.66], [0.11, 2.74], [0.11, 2.82], [0.085, 2.86], [0.07, 3.16], [0.095, 3.22], [0.045, 3.36], [0.012, 3.5], [0, 3.52]];
  const palo = KIT_DIPINTI.unisciVertici(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 10).toNonIndexed());
  palo.computeVertexNormals();
  palo.translate(lx, 0, lz);
  parti.push([palo, 4]);
  // braccio col ricciolo sotto, gancio in punta
  const bx = (pts) => pts.map(([x, y]) => [lx + x, y, lz]);
  parti.push([tubo(bx([[0, 3.0], [-0.3, 3.05], [-0.6, 3.07], [-0.74, 3.04], [-0.73, 2.98]]), 0.026, 16, 5), 4]);
  parti.push([tubo(bx([[0, 2.42], [-0.12, 2.47], [-0.28, 2.6], [-0.4, 2.78], [-0.46, 2.95], [-0.4, 3.02]]), 0.019, 14, 5), 4]);
  parti.push([tubo(bx([[-0.12, 2.47], [-0.2, 2.6], [-0.16, 2.7], [-0.08, 2.66], [-0.1, 2.58]]), 0.014, 10, 4), 4]);
  // la lanterna (attorno al gancio: il vertice la fa dondolare)
  const G = GANCIO;
  const lat = (pts, seg, parte) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, PI / 4); g.translate(G.x, G.y, G.z); parti.push([g, parte]); };
  const manico = new THREE.TorusGeometry(0.05, 0.009, 4, 10); manico.translate(G.x, G.y - 0.04, G.z); parti.push([manico, 5]);
  lat([[0, -0.08], [0.05, -0.1], [0.24, -0.2], [0.25, -0.225], [0.19, -0.23]], 4, 5);
  lat([[0.19, -0.23], [0.19, -0.255]], 4, 5);
  lat([[0.172, -0.255], [0.172, -0.6]], 4, 6);
  lat([[0.19, -0.415], [0.19, -0.44]], 4, 5);
  lat([[0.19, -0.6], [0.23, -0.62], [0.2, -0.68], [0.08, -0.72], [0, -0.725]], 4, 5);
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + (k / 4) * PI * 2, b = new THREE.BoxGeometry(0.03, 0.37, 0.03);
    b.translate(G.x + Math.sin(a) * 0.172, G.y - 0.43, G.z + Math.cos(a) * 0.172);
    parti.push([b, 5]);
  }
}
function oggettiMolo(R, st) {
  const parti = [];
  // destra: lampione sull'angolo, bitta sul fianco col rotolo di cima che le gira attorno
  lampione(parti);
  const bD = [15.55, 0, -1.7];
  parti.push([(() => { const g = bitta(1.3); g.translate(...bD); return g; })(), 0]);
  const ga = giriBitta(bD, [13.9, 0, -2.6], 2.2);
  parti.push([rotolo([13.85, 0, -2.75], 0.4, 4.6, 8821, [[14.3, 0.2, -2.4], [14.8, 0.04, -2.1], [15.15, 0.06, -1.95], ...ga, [bD[0] + 0.45, 0.12, bD[2] + 0.35], [bD[0] + 0.7, 0.028, bD[2] + 0.9], [bD[0] + 0.62, 0.028, bD[2] + 1.5]]), 3]);
  // sinistra: l'ancora coricata, la sua catena fino alla bitta d'angolo, un rotolo più piccolo
  const bS = [-15.25, 0, -5.15];
  parti.push([(() => { const g = bitta(4.1); g.translate(...bS); return g; })(), 0]);
  const an = ancora([-14.35, 0, -3.15], 2.25);
  for (const g of an.pezzi) parti.push([g, 2]);
  const c = an.cicala;
  const gc = giriBitta(bS, [c.x, 0, c.z], 1.15, 0.3);
  catena([[c.x, c.y, c.z], [c.x - 0.15, Math.max(0.03, c.y * 0.35), c.z - 0.25], [c.x - 0.1, 0.03, c.z - 0.6], [c.x - 0.45, 0.03, c.z - 0.95],
    [-14.4, 0.03, -4.75], [bS[0] + 0.55, 0.08, bS[2] + 0.2], ...gc, [bS[0] - 0.42, 0.03, bS[2] - 0.12]], parti);
  parti.push([rotolo([-13.55, 0, -5.55], 0.32, 3.4, 8823, [[-13.25, 0.15, -5.4], [-13.05, 0.03, -5.1], [-13.2, 0.03, -4.7]]), 3]);
  // sul bordo lontano, nei vuoti del cordolo: due bitte con la cima avvolta, che scende in mare oltre il bordo; il
  // capo libero posato sul cordolo
  const [b1, b2] = BITTE_BORDO;
  for (const [b, seme] of [[b1, 2.7], [b2, 5.9]]) { const g = bitta(seme); g.translate(...b); parti.push([g, 0]); }
  const g1 = giriBitta(b1, [b1[0] - 0.6, 0, b1[2] - 0.35], 2.3);
  parti.push([tubo([[b1[0] - 1.0, -1.9, b1[2] - 0.47], [b1[0] - 0.95, -0.9, b1[2] - 0.45], [b1[0] - 0.85, -0.12, b1[2] - 0.38], [b1[0] - 0.7, 0.14, b1[2] - 0.3],
    [b1[0] - 0.5, 0.26, b1[2] - 0.24], ...g1, [b1[0] + 0.36, 0.22, b1[2] + 0.06], [b1[0] + 0.62, 0.18, b1[2] - 0.02], [b1[0] + 0.9, 0.175, b1[2] - 0.08], [b1[0] + 1.12, 0.175, b1[2] - 0.05]], 0.027, 90, 6), 3]);
  const g2 = giriBitta(b2, [b2[0] + 0.6, 0, b2[2] - 0.35], 1.7, 0.31);
  parti.push([tubo([[b2[0] + 1.05, -1.8, b2[2] - 0.47], [b2[0] + 0.98, -0.8, b2[2] - 0.45], [b2[0] + 0.86, -0.1, b2[2] - 0.38], [b2[0] + 0.7, 0.15, b2[2] - 0.3],
    [b2[0] + 0.5, 0.25, b2[2] - 0.22], ...g2, [b2[0] - 0.4, 0.2, b2[2] + 0.02], [b2[0] - 0.66, 0.18, b2[2] - 0.06], [b2[0] - 0.95, 0.175, b2[2] - 0.12], [b2[0] - 1.18, 0.175, b2[2] - 0.08]], 0.027, 80, 6), 3]);
  const geo = unisci(R, parti);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      tRumore: { value: texturaRumore() }, uFlash: st.flash, uLampada: st.lampada, uOscilla: st.oscilla,
      uGancio: { value: GANCIO }, uChiave: { value: DIR_CHIAVE }, uLuna: { value: DIR_LUNA },
    },
    vertexShader: /* glsl */`
      attribute float aParte;
      uniform float uOscilla;
      uniform vec3 uGancio;
      varying vec3 vW, vN, vL; varying float vP; varying vec2 vUv;
      void main() {
        vec3 p = position, n = normal;
        if (aParte > 4.5) {
          vec3 q = p - uGancio;
          float c = cos(uOscilla), s = sin(uOscilla);
          p = uGancio + vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z);
          n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z);
        }
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vP = aParte; vUv = uv; vL = position;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFlash;
      uniform vec4 uLampada;
      uniform vec3 uChiave, uLuna;
      varying vec3 vW, vN, vL; varying float vP; varying vec2 vUv;
      ${GLSL_FBM_T}
      ${GLSL_LIN}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float p = vP;
        float m1 = fbmT(vL.xz * 3.1 + vL.y * 2.3), m2 = fbmT2(vL.xy * 7.0 + vL.z * 5.0), m3 = rumT(vL.zy * 13.0 + vL.x * 9.0);
        vec3 alb; float lucido = 1.0;
        if (p < 0.5) {
          // ghisa nera scrostata: ruggine dove la vernice è saltata, la gola lucidata dalle cime
          alb = mix(vec3(0.11, 0.12, 0.13), vec3(0.32, 0.17, 0.1), smoothstep(0.56, 0.7, m1 + 0.15 * m3));
          alb = mix(alb, vec3(0.3, 0.29, 0.28), smoothstep(0.42, 0.33, abs(vL.y - 0.36) * 4.0) * 0.5);
          lucido = 1.1;
        } else if (p < 1.5) {
          alb = mix(vec3(0.2, 0.13, 0.1), vec3(0.42, 0.21, 0.1), smoothstep(0.4, 0.75, m2));
          lucido = 0.7;
        } else if (p < 2.5) {
          // ancora: ruggine a croste, cirripedi chiari, alghe verdi scure
          alb = mix(vec3(0.24, 0.14, 0.1), vec3(0.47, 0.24, 0.12), smoothstep(0.35, 0.7, m1));
          alb = mix(alb, vec3(0.13, 0.17, 0.12), smoothstep(0.55, 0.75, m2) * 0.8);
          float cir = smoothstep(0.62, 0.7, m3) * smoothstep(0.4, 0.6, m1);
          alb = mix(alb, vec3(0.58, 0.57, 0.52), cir);
          lucido = 0.55 - 0.4 * cir;
        } else if (p < 3.5) {
          // cima di canapa bagnata: tre trefoli ritorti
          float tr = fract(vUv.x / 0.045 + vUv.y * 3.0);
          alb = mix(vec3(0.27, 0.22, 0.15), vec3(0.42, 0.35, 0.24), smoothstep(0.0, 0.5, tr) * smoothstep(1.0, 0.6, tr));
          alb *= 0.85 + 0.3 * m2;
          lucido = 0.6;
        } else if (p < 4.5) {
          alb = mix(vec3(0.09, 0.13, 0.12), vec3(0.3, 0.17, 0.1), smoothstep(0.6, 0.72, m1) * 0.8);
        } else alb = vec3(0.12, 0.11, 0.1);
        vec3 A = lin(alb);
        float nk = dot(n, uChiave);
        vec3 c = A * (lin(vec3(0.52, 0.58, 0.74)) * smoothstep(-0.25, 0.85, nk) + lin(vec3(0.15, 0.19, 0.26)) * (0.6 + 0.4 * n.y));
        // bagnato: il cielo e la luna nelle superfici, la luna dietro sul bordo (solo sui fianchi)
        vec3 r = reflect(-v, n);
        float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        c += lin(vec3(0.24, 0.29, 0.38)) * F * lucido * (0.6 + 0.4 * r.y);
        c += lin(vec3(0.8, 0.86, 1.0)) * (pow(max(dot(r, uLuna), 0.0), 80.0) * 1.6 + pow(max(dot(r, uChiave), 0.0), 40.0) * 0.35) * lucido;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * smoothstep(-0.2, 0.5, dot(n, uLuna)) * (1.0 - smoothstep(0.5, 0.9, n.y));
        c += lin(vec3(0.5, 0.58, 0.78)) * rim * 0.5;
        // la luce calda della lanterna
        vec3 dL = vec3(uLampada.x, ${(GANCIO.y - 0.45).toFixed(2)}, uLampada.y) - vW;
        float dl = length(dL);
        vec3 calda = lin(vec3(1.0, 0.72, 0.4)) * uLampada.z / (1.0 + dl * dl * 0.9);
        c += A * calda * max(dot(n, dL / dl), 0.0) * 3.0;
        c += calda * pow(max(dot(r, dL / dl), 0.0), 40.0) * lucido * 2.0;
        c *= 1.0 + uFlash * 1.5;
        if (p > 5.5) {
          // vetri accesi: più chiari al centro (la fiamma), le giunture dei vetri scure
          float lato = abs(fract(atan(vL.x - ${GANCIO.x.toFixed(2)}, vL.z - ${GANCIO.z.toFixed(2)}) / 1.5707963 + 0.5) - 0.5);
          float yy = (vL.y - ${GANCIO.y.toFixed(2)} + 0.43) / 0.17;
          c = lin(vec3(1.0, 0.78, 0.45)) * (0.9 + 1.4 * uLampada.z) * (0.75 + 0.6 * exp(-yy * yy * 2.0 - lato * lato * 10.0));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'oggetti-molo'; m.frustumCulled = false;
  return m;
}

function costruisciFaro(R) {
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-faro';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  const L = caricatore(R, CARTELLA);
  // stato animato (tutte le fasi si riavvolgono)
  const st = {
    scud: { value: 0 }, bolle: { value: new THREE.Vector2() }, lampo: { value: new THREE.Vector4(0, 0, 0, 14) }, flash: { value: 0 },
    lampoDir: { value: new THREE.Vector4() }, onde: { value: ONDE.map((o) => new THREE.Vector4(o.dx, o.dz, o.k, o.a)) },
    fasi: { value: ONDE.map(() => 0) }, scorri: { value: new THREE.Vector2() }, pioggiaFase: { value: 0 },
    lampada: { value: new THREE.Vector4(GANCIO.x, GANCIO.z, 1, 0) }, fascio: { value: 0 }, cade: { value: 0 },
    oscilla: { value: 0 }, rosso: { value: 0 }, deriva: { value: 0 }, vento: { value: 0 },
    fumo: { value: 0 }, gira: { value: 0 }, lume: { value: new THREE.Vector4(LUME.x, LUME.y, LUME.z, 1) },
  };
  aggiornamenti.push((dt, t) => {
    tempo.value = t;
    ONDE.forEach((o, i) => { st.fasi.value[i] = giro(o.w * t, 2 * PI); });
    st.fumo.value = giro(t / FUMO_P, 1);
    st.gira.value = giro(t * 0.3, 2 * PI);
    st.lume.value.w = 0.85 + 0.1 * Math.sin(giro(t * 9.1, 2 * PI)) + 0.05 * Math.sin(giro(t * 23.7, 2 * PI) + 1);
    st.scud.value = giro(t * 0.0045, 1);
    st.bolle.value.set(giro(t * 0.011, 8), giro(t * 0.007, 8));
    st.scorri.value.set(giro(-t * 0.12, 8), giro(-t * 0.35, 8));
    st.pioggiaFase.value = giro(t * 1.5, 4);
    st.fascio.value = giro((t * 2 * PI) / FASCIO_P, 2 * PI);
    st.cade.value = giro(t * 0.72, 8);
    st.deriva.value = giro(t * 1.2, 8 / 0.035);
    const wx = ventoX(t), g = ss(2, 6.5, wx);
    st.vento.value = g;
    // la lanterna dondola col vento (raffica + oscillazione propria del pendolo)
    const a = 0.08 + 0.12 * g + 0.11 * Math.sin(giro(t * 4.4, 2 * PI)) * (0.5 + 0.5 * g) + 0.04 * Math.sin(giro(t * 2.9, 2 * PI) + 1.0);
    st.oscilla.value = a;
    st.lampada.value.set(GANCIO.x + 0.45 * Math.sin(a), GANCIO.z, 0.88 + 0.08 * Math.sin(giro(t * 13.0, 2 * PI)) + 0.05 * Math.sin(giro(t * 7.3, 2 * PI)), 0);
    const r = giro(t, 3.0);
    st.rosso.value = 0.15 + 0.85 * ss(0, 0.12, r) * ss(1.1, 0.7, r);
  });

  // Luci per i lottatori: la luna fredda da davanti a sinistra (luce di scena), calda debole dal faro dietro a sinistra,
  // controluce fredda da dietro a destra, emisfero blu sopra e verde mare sotto. Col lampo tutto si alza un attimo.
  const luna = new THREE.DirectionalLight('#b8c8ff', 1.45);
  luna.position.copy(DIR_CHIAVE).multiplyScalar(10);
  const calda = new THREE.DirectionalLight('#ffb46c', 0.5);
  calda.position.set(-7, 4, -10);
  const contro = new THREE.DirectionalLight('#86aee0', 0.95);
  contro.position.set(8, 6, -8);
  const emisfero = new THREE.HemisphereLight('#4d6a8c', '#1e2c33', 1.05);
  gruppo.add(luna, calda, contro, emisfero);
  const nebbia = new THREE.Fog('#202b38', 45, 420);

  const cielo = cieloFaro(R, L, st);
  gruppo.add(cielo.mesh);
  gruppo.add(costaFaro(R, L, st));
  gruppo.add(cortinePioggia(R, st));
  const fulmine = fulmineFaro(R, L);
  gruppo.add(fulmine);
  gruppo.add(mareFaro(R, L, st, cielo));
  gruppo.add(moloFaro(R, L, st, cielo));
  gruppo.add(faroTorre(R, st));
  gruppo.add(fumoComignolo(R, st));
  gruppo.add(scogliFaro(R, st));
  gruppo.add(fascioFaro(R, st));
  const bag = bagliori(R, st);
  gruppo.add(bag);
  const spruzzi = spruzziFaro(R, L, st);
  gruppo.add(spruzzi);
  gruppo.add(oggettiMolo(R, st));

  // foschia di salsedine che corre bassa sul mare
  gruppo.add(creaVeli(R, [
    { x: -25, y: FA.mare - 0.6, z: -48, w: 110, h: 6, colore: '#4a5a6c', alfa: 0.22, vel: 0.5, scala: 0.035, seme: 1.7, basso: 0.15, cima: 0.55 },
    { x: 35, y: FA.mare - 0.8, z: -80, w: 150, h: 10, colore: '#435264', alfa: 0.26, vel: 0.4, scala: 0.025, seme: 3.1, basso: 0.15, cima: 0.5 },
    { x: -10, y: FA.mare - 1, z: -140, w: 260, h: 16, colore: '#3c4a5a', alfa: 0.3, vel: 0.3, scala: 0.018, seme: 5.3, basso: 0.15, cima: 0.5 },
  ], tempo, 'foschia-del-mare', { ordine: -630 }));

  // pioggia obliqua: l'inclinazione segue le raffiche
  const pioggia = creaParticelle(R, {
    n: 1500, seme: 7711, tempo, nome: 'pioggia', min: [-26, -2.5, -32], taglia: [52, 22, 36], dim: [0.013, 0.024], allunga: 28,
    vento: [0.3, -1, 0], colore: '#c2d2e2', colore2: '#93a6ba', opacita: 0.85, ordine: 3,
  });
  gruppo.add(pioggia);

  aggiornamenti.push((dt, t) => {
    fulmine.userData.aggiorna(t, st);
    const f = st.flash.value;
    luna.intensity = 1.45 * (1 + f * 1.1);
    contro.intensity = 0.95 * (1 + f * 1.6);
    emisfero.intensity = 1.05 * (1 + f * 1.3);
    bag.userData.aggiorna();
    spruzzi.userData.aggiorna(t);
    const wx = ventoX(t);
    const u = pioggia.userData.u;
    u.uSposta.value.set(ventoXInt(t), -10.5 * t, 0);
    u.uVento.value.set(wx, -10.5, 0).normalize();
    u.uRaffica.value = 0.15 + 0.6 * ss(2, 6.5, wx);
  });

  const pronta = L.tutte().then(() => true);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = FA.fine;

  return {
    gruppo, nebbia, sfondo: null, pronta,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7711, detriti: ['#3a424c', '#59626d', '#2a3038', '#c9d6e0', '#ffc878', '#1c2228'], polvere: ['#8fa2b4', '#5a6878'] },
  };
}

registraArena({
  id: 'faro',
  nome: 'Faro della Tempesta',
  descrizione: 'La testa di un molo di granito bagnato in una notte di tempesta: onde lunghe che si rompono in spruzzi, pioggia nel vento, il faro a fasce rosse col fascio che gira e i fulmini sul mare.',
  coloreTema: '#5fd3ff',
}, costruisciFaro);
