// Effetti: lama accesa, vetro e gocce delle fiale, scie, impatti, cenere, polvere, il lume che accompagna il protagonista. Tutto in due disegni istanziati (fuoco e particelle) piu' le scie.
// Vettori fissi, nessuna allocazione per fotogramma. I colori sono lineari e un poco oltre 1: il resto lo fa la mappa dei toni del gioco.
const QUALITA = { alta: { part: 900, lingue: 38, colonne: 120, k: 1 }, media: { part: 560, lingue: 28, colonne: 84, k: 0.72 }, bassa: { part: 300, lingue: 18, colonne: 56, k: 0.45 } };
const FIAMME = 4;                                       // fiammelle in viaggio
const caso = (a, b) => a + Math.random() * (b - a), su = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), liscia = (a, b, v) => { const t = su((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// tipi di particella
const BRACE = 0, STELLA = 1, ONDA = 2, CERCHIO = 3, FUMO = 4, SCAGLIA = 5, GOCCIA = 6;

const FINE = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// ---------- fuoco ----------
// tipo 0 fiammella, 1 alone, 2 lingua di fuoco (lama), 3 filo rovente della lama
const FUOCO_V = `
attribute vec4 iBase; attribute vec4 iPunta; attribute vec4 iForma;
varying vec2 vQ; varying vec4 vI; varying vec2 vM;
void main(){
  float tipo = iBase.w, y = uv.y, L = length(iPunta.xyz), larga = iForma.x; vec3 p; vI = vec4(tipo, iPunta.w, iForma.y, iForma.z);
  vec3 occhio = cameraPosition - iBase.xyz;
  if (tipo > 0.5 && tipo < 1.5) {
    vQ = position.xy * 2.0; p = iBase.xyz + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * vQ.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * vQ.y) * larga + normalize(occhio) * larga * 0.12;
  } else {
    vec3 asse = L > 1e-4 ? iPunta.xyz / L : vec3(0.0, 1.0, 0.0), lato = cross(asse, occhio); float l = length(lato);
    lato = l > 1e-3 ? lato / l : vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    if (tipo < 0.5) y = y * 1.42 - 0.12; else if (tipo < 2.5) y = y * 1.12 - 0.08;
    vQ = vec2(position.x * 2.0, y);
    float c = clamp(y, 0.0, 1.0); vec3 dritta = vec3(0.0, L * y, 0.0), piega = iPunta.xyz * y;                 // alla base sale dritta, poi va dove la porta l'aria
    p = iBase.xyz + (tipo > 2.5 ? piega : mix(dritta, piega, tipo < 0.5 ? c : 0.35 + 0.65 * c)) + lato * vQ.x * larga;
    if (tipo > 1.5) p += normalize(occhio) * iForma.z;                                                            // davanti o dietro il ferro
  }
  vM = vec2(dot(p, vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FUOCO_F = `
uniform float uT; uniform sampler2D uN; uniform vec3 uNucleo, uCorpo, uBordo, uBlu;
varying vec2 vQ; varying vec4 vI; varying vec2 vM;
float R(vec2 p){ return texture2D(uN, p).r; }
void main(){
  float tipo = vI.x, seme = vI.y, forza = vI.z, vento = vI.w; vec3 c = vec3(0.0); float a = 0.0;
  if (tipo < 0.5) {                                       // la fiammella
    float y = vQ.y, yy = clamp(y, 0.0, 1.0), lento = R(vec2(seme * 3.7 + yy * 0.10 - uT * 0.16, seme)) - 0.5, svelto = R(vec2(seme * 1.9 + 0.5, yy * 0.34 - uT * (0.62 + vento * 0.9))) - 0.5;
    float x = vQ.x * 1.75 - lento * yy * yy * 1.5 - svelto * yy * yy * (0.9 + vento * 1.4);
    float h = y / (1.0 + 0.10 * (R(vec2(uT * 0.33, seme * 5.3)) - 0.5));
    float w = 2.45 * pow(max(h + 0.055, 0.0), 0.62) * pow(max(1.02 - h, 0.0), 1.05); w *= mix(0.62, 1.0, smoothstep(0.0, 0.35, forza)); float d = abs(x) / max(w, 1e-3);
    float dentro = smoothstep(1.06, 0.72, d) * smoothstep(-0.055, 0.03, y) * step(h, 1.02), cuore = smoothstep(0.80, 0.05, d);
    float alto = smoothstep(0.02, 0.36, h), punta = smoothstep(0.62, 1.02, h);
    c = mix(uBordo * 0.95, uCorpo * 1.45, smoothstep(1.02, 0.50, d) * (1.0 - punta * 0.78));
    c = mix(c, uNucleo * 2.1, cuore * smoothstep(0.16, 0.40, h) * (1.0 - smoothstep(0.44, 0.88, h)));
    float stoppino = smoothstep(0.62, 0.0, abs(x) / 0.5) * smoothstep(0.30, 0.10, h);                            // la zona scura attorno allo stoppino
    c = mix(c, uBordo * 0.34, stoppino * 0.72);
    float blu = smoothstep(0.36, 0.03, h) * smoothstep(0.12, 0.8, d); c = mix(c, uBlu * 2.3, blu * 0.95);
    a = dentro * mix(0.30, 0.92, alto) * (1.0 - punta * 0.38);
    float velo = exp(-3.4 * max(d - 0.62, 0.0)) * smoothstep(-0.1, 0.12, y) * smoothstep(1.28, 0.75, h) * smoothstep(1.0, 0.72, abs(vQ.x));   // l'aria calda che la fascia
    float spenta = smoothstep(0.42, 0.0, forza); c = mix(c, uBlu * 1.5 + uBordo * 0.12, spenta * 0.7);
    c = c * a + uBordo * velo * 0.16 * (1.0 - a) * alto; a *= 0.86; float f = smoothstep(0.0, 0.10, forza); c *= f; a *= f;
  } else if (tipo < 1.5) {                                // l'alone: stretto e ripido, cosi' tre fiamme restano tre
    float r = length(vQ), k = max(1.0 - r, 0.0); k *= k; c = mix(uBordo, uCorpo, 0.55) * k * (0.30 / (1.0 + r * r * 46.0) + 0.030) * forza;
  } else if (tipo < 2.5) {                                // lingua di fuoco: mangiata da un rumore comune, cosi' le vicine si fondono
    float y = vQ.y, r1 = R(vec2(vM.x * 1.5 + seme * 0.02, vM.y * 0.75 - uT * 0.62)), r2 = R(vec2(vM.x * 4.1 + 0.37, vM.y * 2.0 - uT * 1.55));
    float n = r1 * 0.62 + r2 * 0.38, x = vQ.x + (r2 - 0.5) * y * 1.3; float corpo = (1.0 - x * x) * smoothstep(-0.08, 0.24, y) * max(1.0 - y, 0.0) * 1.12;
    float f = corpo * 1.18 - (n - 0.18) * (0.42 + 1.15 * y); float g = smoothstep(0.0, 0.30, f) * smoothstep(1.0, 0.78, y) * smoothstep(1.0, 0.66, abs(vQ.x)), k = smoothstep(0.18, 0.62, f);
    c = mix(uBordo * vec3(1.0, 0.62, 0.4) * 0.8, uCorpo * vec3(1.0, 0.86, 0.7) * 1.15, k); c = mix(c, uNucleo * 1.5, smoothstep(0.52, 0.95, f) * 0.7);
    a = g * forza * 0.50; c *= a; a *= 0.34;
  } else {                                                // il filo che arde: sottile, la lama sotto si vede
    float n = R(vec2(vQ.y * 1.6 + seme, vM.y * 0.7 - uT * 0.42)), m = R(vec2(vQ.y * 4.3 + seme, uT * 0.55)), x = abs(vQ.x + (m - 0.5) * 0.45), y = vQ.y;
    float capo = smoothstep(0.0, 0.04, y) * smoothstep(1.0, 0.96, y), acceso = smoothstep(0.24, 0.80, n * 0.78 + m * 0.22);
    c = (uCorpo * 1.0 * smoothstep(0.38, 0.0, x) * acceso + uBordo * (0.10 + 0.55 * acceso) * pow(max(1.0 - x, 0.0), 2.2)) * capo * forza;
  }
  if (max(c.r, max(c.b, a)) < 0.002) discard;
  gl_FragColor = vec4(c, a);${FINE}}`;

// ---------- particelle ----------
const PART_V = `
attribute vec4 iPos; attribute vec4 iVel; attribute vec4 iCol; attribute vec4 iAltro;
varying vec2 vQ; varying vec4 vC; varying vec4 vA; varying vec3 vP; varying float vR;
void main(){
  float tipo = iAltro.x, s = iPos.w; vec2 q = position.xy * 2.0; vQ = q; vC = iCol; vA = iAltro; vR = 1.0; vec4 mv;
  if (tipo > 2.5 && tipo < 3.5) { vec3 p = iPos.xyz + vec3(q.x, 0.0, q.y) * s; vP = p; mv = viewMatrix * vec4(p, 1.0); }
  else {
    mv = viewMatrix * vec4(iPos.xyz, 1.0); vec2 e = q * s;
    if (tipo < 0.5 || tipo > 5.5) {                        // braci e gocce si allungano nel verso in cui corrono
      vec3 v = mat3(viewMatrix) * iVel.xyz; vec2 d = (v.xy + mv.xy * v.z / max(-mv.z, 0.1)) * iVel.w; float l = length(d); vec2 u = l > 1e-5 ? d / l : vec2(0.0, 1.0); l = min(l, s * 26.0);
      e = u * q.y * (s + l * 0.5) + vec2(-u.y, u.x) * q.x * s; vR = 1.0 + l * 0.5 / s;
    } else if (tipo > 3.5) { float g = iAltro.y * 6.28 + iAltro.w, c = cos(g), n = sin(g); if (tipo > 4.5) e.y *= 0.25 + 0.75 * abs(sin(iAltro.w * 1.7 + iAltro.y * 9.0)); e = vec2(e.x * c - e.y * n, e.x * n + e.y * c); }
    else { float g = iAltro.y * 6.28, c = cos(g), n = sin(g); e = vec2(e.x * c - e.y * n, e.x * n + e.y * c); }
    if (tipo > 0.5 && tipo < 2.5) mv.xyz *= 1.0 - 0.6 / max(-mv.z, 1.2);      // il lampo sta davanti ai corpi, se no il fendente lo nasconde
    mv.xy += e; vP = (vec4(mv.xyz - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
  }
  gl_Position = projectionMatrix * mv;
}`;
const PART_F = `
uniform sampler2D uN; uniform vec3 uAria; uniform vec4 uLume;
varying vec2 vQ; varying vec4 vC; varying vec4 vA; varying vec3 vP; varying float vR;
void main(){
  float tipo = vA.x, seme = vA.y, eta = vA.z, r = length(vQ); vec3 c = vec3(0.0); float a = 0.0;
  if (tipo < 0.5) {                                       // brace o scintilla: un filo con la testa piu' calda
    float y = abs(vQ.y) * vR, d = length(vec2(vQ.x, max(y - (vR - 1.0), 0.0))), k = smoothstep(1.0, 0.0, d); k *= k; c = vC.rgb * (k * k * 1.6 + k * 0.22) * mix(1.0, smoothstep(-1.1, 0.7, vQ.y), step(1.4, vR)) * vC.a;
  } else if (tipo < 1.5) {                                // il lampo dell'acciaio: raggi disuguali e sottili, cuore piccolo
    float g = atan(vQ.y, vQ.x) / 6.28318, n = texture2D(uN, vec2(g * 2.0 + seme, seme * 3.0)).r, m = texture2D(uN, vec2(g * 7.0 + seme * 2.0, 0.2 + seme)).r;
    float l = 0.12 + 0.95 * n * n, k = max(1.0 - r / l, 0.0), raggio = pow(smoothstep(0.52 + 0.22 * r, 0.82, m), 1.5);
    c = vC.rgb * (raggio * k * 1.5 + 1.1 * exp(-r * r * 190.0) + 0.20 * pow(max(1.0 - r, 0.0), 3.0)) * vC.a;
  } else if (tipo < 2.5) {                                // l'onda corta della parata: aria piegata, non un cerchio al neon
    float g = atan(vQ.y, vQ.x) / 6.28318, n = texture2D(uN, vec2(g * 2.0 + seme, eta * 0.3)).r, k = smoothstep(0.86, 0.96, r) * smoothstep(1.0, 0.97, r) * smoothstep(0.40, 0.75, n); c = vC.rgb * k * vC.a;
  } else if (tipo < 3.5) {                                // cerchi nell'acqua
    float n = texture2D(uN, vQ * 0.18 + seme).r, k = smoothstep(0.80, 0.93, r) * smoothstep(1.0, 0.94, r) + 0.5 * smoothstep(0.44, 0.55, r) * smoothstep(0.66, 0.56, r); k *= smoothstep(0.36, 0.72, n);
    float lume = uLume.w / (1.0 + dot(vP - uLume.xyz, vP - uLume.xyz) * 2.2); c = (uAria * 1.6 + vec3(1.0, 0.62, 0.27) * lume * 0.5) * k * vC.a; a = k * vC.a * 0.12;
  } else {
    float lume = uLume.w / (1.0 + dot(vP - uLume.xyz, vP - uLume.xyz) * 2.2); vec3 luce = uAria + vec3(1.0, 0.60, 0.26) * lume;
    if (tipo < 4.5) {                                     // polvere e fumo: sbuffi sfilacciati, mai dischi
      vec2 u = vQ * 0.5; float n = texture2D(uN, u * 0.42 + vec2(seme * 7.3, seme * 3.1)).r, m = texture2D(uN, u * 1.15 + vec2(seme * 2.7, seme * 5.9 + eta * 0.06)).r;
      if (vA.w < -50.0) a = exp(-r * r * 3.2) * smoothstep(1.0, 0.7, r) * vC.a; else
      a = smoothstep(0.62, 0.0, r * 0.62 + (0.62 - n) * 0.95 + (0.5 - m) * 0.42) * smoothstep(1.0, 0.55, r) * vC.a * smoothstep(0.0, 0.14, vP.y - vA.w + 0.02);
      c = vC.rgb * luce * (0.75 + 0.5 * m) * a;
    } else if (tipo < 5.5) {                              // scaglie di cenere, schegge di pietra, cera: sagome spezzate
      float n = texture2D(uN, vQ * 0.21 + seme * 4.0).r; a = smoothstep(0.0, 0.10, 0.92 - length(vQ * vec2(1.0, 1.7)) - (0.80 - n) * 1.25) * min(vC.a, 1.0); c = vC.rgb * luce * (0.7 + 0.6 * step(vQ.x + vQ.y, 0.1)) * a;
      c += vec3(2.2, 0.46, 0.05) * a * max(vC.a - 1.0, 0.0) * smoothstep(0.62, 0.30, n);                 // bordo ancora acceso
    } else {                                              // gocce
      float y = abs(vQ.y) * vR, d = length(vec2(vQ.x, max(y - (vR - 1.0), 0.0))); a = smoothstep(1.0, 0.6, d) * vC.a; c = vC.rgb * luce * a * 0.5 + (uAria * 1.4 + vec3(1.0, 0.62, 0.3) * lume) * a * smoothstep(0.55, 0.0, length(vec2(vQ.x + 0.35, max(y - vR * 0.6, 0.0)))); a *= 0.45;
    }
  }
  if (max(max(c.r, c.b), a) < 0.0015) discard;
  gl_FragColor = vec4(c, a);${FINE}}`;

// ---------- scia ----------
const SCIA_V = 'attribute vec2 aQ; varying vec2 vQ; varying vec3 vP; void main(){ vQ = aQ; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const SCIA_F = `
uniform sampler2D uN; uniform float uT, uFuoco, uForza, uSeme; uniform vec3 uAria, uNucleo, uCorpo, uBordo, uColore; uniform vec4 uLume; varying vec2 vQ; varying vec3 vP;
void main(){
  float x = vQ.x, e = vQ.y, v = 1.0 - e, n = texture2D(uN, vec2(x * 0.55 + uSeme, e * 0.10 + uSeme * 2.3)).r, m = texture2D(uN, vec2(x * 2.1 + uSeme * 3.1, e * 0.16)).r;
  float lume = uLume.w / (1.0 + dot(vP - uLume.xyz, vP - uLume.xyz) * 1.4); vec3 luce = uAria * 1.5 + vec3(1.0, 0.68, 0.38) * lume * 0.55;
  float velo = smoothstep(0.05, 0.92, x) * smoothstep(1.0, 0.97, x) * v * v * (0.25 + 0.85 * smoothstep(0.34, 0.68, n * 0.55 + m * 0.45));
  float filo = smoothstep(0.90, 0.975, x) * smoothstep(1.0, 0.985, x) * v * v * v; velo *= smoothstep(0.0, 0.75, x); float a = velo * 0.12; vec3 c = uColore * luce * (velo * 0.26 + filo * 0.95);
  if (uFuoco > 0.001) {
    float f1 = texture2D(uN, vec2(x * 0.62 + uSeme, vP.y * 0.55 - uT * 0.5)).r, f2 = texture2D(uN, vec2(x * 1.9 + e * 0.5, vP.y * 1.5 - uT * 1.1)).r, f = f1 * 0.6 + f2 * 0.4;
    float k = smoothstep(0.36 + 0.42 * e, 0.66 + 0.42 * e, f + 0.14 * x) * smoothstep(0.10, 0.45, x) * smoothstep(1.0, 0.80, x + (f2 - 0.5) * 0.42) * smoothstep(1.0, 0.45, e);
    vec3 fuoco = mix(uCorpo * vec3(1.15, 0.92, 0.75), uBordo * vec3(1.0, 0.5, 0.35) * 0.75, smoothstep(0.0, 0.55, e + (0.5 - f) * 0.5)); fuoco = mix(fuoco, uNucleo * 1.6, smoothstep(0.16, 0.0, e) * smoothstep(0.5, 0.9, x) * 0.6);
    c = mix(c, fuoco * k * 0.50 + c * 0.08, uFuoco); a = mix(a, k * 0.20, uFuoco);
  }
  gl_FragColor = vec4(c, a) * uForza;${FINE}}`;

export function creaEffetti({ THREE, scena, camera, renderer, qualita = 'alta', base = '' }) {
  const Q = QUALITA[qualita] || QUALITA.alta, V3 = THREE.Vector3;
  const col = (h) => { const c = new THREE.Color(h); return new V3(c.r, c.g, c.b); };
  const NUCLEO = col('#FFF1C4'), CORPO = col('#FFB347'), BORDO = col('#E8611C'), BLU = col('#3C5A8C');
  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3(), SU = new V3(0, 1, 0);
  let tempo = Math.random() * 50, cam = camera, suolo = () => 0;

  // rumore morbido che si ripete senza giunte: tre ottave, contrasto pieno
  const rumore = (() => {
    const N = 128, d = new Uint8Array(N * N * 4), v = new Float32Array(N * N); let tot = 0;
    for (const [f, p] of [[4, 1], [8, 0.55], [16, 0.3], [32, 0.14]]) {
      const g = Float32Array.from({ length: f * f }, Math.random); tot += p;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * f, w = y / N * f, i = u | 0, j = w | 0, a = liscia(0, 1, u - i), b = liscia(0, 1, w - j), I = (i + 1) % f, J = (j + 1) % f;
        v[y * N + x] += p * ((g[j * f + i] * (1 - a) + g[j * f + I] * a) * (1 - b) + (g[J * f + i] * (1 - a) + g[J * f + I] * a) * b);
      }
    }
    for (let i = 0; i < N * N; i++) { const k = su((v[i] / tot - 0.5) * 1.75 + 0.5) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = k; d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  })();
  const U = { uT: { value: 0 }, uN: { value: rumore }, uNucleo: { value: NUCLEO }, uCorpo: { value: CORPO }, uBordo: { value: BORDO }, uBlu: { value: BLU }, uAria: { value: new V3(0.125, 0.135, 0.158) }, uLume: { value: new THREE.Vector4(0, -99, 0, 0) } };
  const materiale = (vertexShader, fragmentShader, altri) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...altri }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  function istanze(piano, max, nomi, mat, ordine, nome) {
    const g = new THREE.InstancedBufferGeometry(); g.index = piano.index; g.setAttribute('position', piano.attributes.position); g.setAttribute('uv', piano.attributes.uv);
    const A = nomi.map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = ordine; m.name = nome; m.castShadow = m.receiveShadow = false; scena.add(m);
    return { m, A, invia(n) { g.instanceCount = n; m.visible = n > 0; if (n) for (const a of A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } } };
  }

  // ---------- particelle ----------
  const MAX = Q.part, P = istanze(new THREE.PlaneGeometry(1, 1), MAX, ['iPos', 'iVel', 'iCol', 'iAltro'], materiale(PART_V, PART_F), 6, 'effetti: particelle');
  const [pos, vel, colr, altro] = P.A.map((a) => a.array); let np = 0;
  const F = (n = 1) => new Float32Array(MAX * n), vita = F(), durata = F(), grande = F(), cresce = F(), alfa = F(), peso = F(), freno = F(), gira = F(), quota = F();
  const VIVE = [vita, durata, grande, cresce, alfa, peso, freno, gira, quota];
  // tipo, dove, velocita', durata, grandezza, colore, opzioni in fila: opacita', peso (m/s2), freno (1/s), quanto cresce, allungo (s), giro (rad/s)
  function nasce(tipo, x, y, z, vx, vy, vz, d, g, r, gg, b, a = 1, p = 0, f = 0, k = 1, lungo = 0, giro = 0, q = 0) {
    if (np >= MAX) return;
    const i = np++, j = i * 4; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; pos[j + 3] = g; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; vel[j + 3] = lungo; colr[j] = r; colr[j + 1] = gg; colr[j + 2] = b; colr[j + 3] = 0;
    altro[j] = tipo; altro[j + 1] = Math.random(); altro[j + 2] = 0; altro[j + 3] = tipo === FUMO ? q : Math.random() * 6; vita[i] = d; durata[i] = d; grande[i] = g; cresce[i] = k; alfa[i] = a; peso[i] = p; freno[i] = f; gira[i] = giro; quota[i] = q;
  }
  function muoviParticelle(dt) {
    let i = 0;
    while (i < np) {
      vita[i] -= dt; const j = i * 4;
      if (vita[i] <= 0) { const u = --np, w = u * 4; if (u !== i) { for (const A of P.A) A.array.copyWithin(j, w, w + 4); for (const A of VIVE) A[i] = A[u]; } continue; }
      const t = 1 - vita[i] / durata[i], tipo = altro[j], k = Math.max(0, 1 - freno[i] * dt); altro[j + 2] = t;
      vel[j] *= k; vel[j + 1] = vel[j + 1] * k - peso[i] * dt; vel[j + 2] *= k;
      if (tipo === SCAGLIA) { altro[j + 3] += gira[i] * dt; if (peso[i] < 2) { const s = altro[j + 1] * 6.3 + tempo * 2.1; vel[j] += Math.sin(s) * dt * 0.9; vel[j + 2] += Math.cos(s * 1.3) * dt * 0.9; } }
      if (quota[i] < -50) { const h = pos[j + 1] * 34 - tempo * 5, u = t * dt * 1.5; vel[j] += Math.sin(h) * u; vel[j + 2] += Math.cos(h * 0.7) * u; }   // il filo di fumo si arriccia salendo
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      const q = quota[i] + 0.008;
      if (pos[j + 1] < q && vel[j + 1] < 0 && (tipo === BRACE || tipo === SCAGLIA || tipo === GOCCIA)) {
        pos[j + 1] = q;
        if (tipo === GOCCIA) { vita[i] = Math.min(vita[i], 0.03); vel[j + 1] = 0; } else { const e = tipo === BRACE ? 0.42 : 0.24; vel[j + 1] = vel[j + 1] < -0.35 ? -vel[j + 1] * e : 0; vel[j] *= 0.55; vel[j + 2] *= 0.55; gira[i] *= 0.4; }
      }
      // ogni tipo nasce e si consuma a modo suo
      let g = grande[i], a = alfa[i];
      if (tipo === BRACE) { a *= Math.min(1, (1 - t) * 2.4) * (0.75 + 0.25 * Math.sin(tempo * 31 + altro[j + 1] * 40)); g *= 0.55 + 0.45 * (1 - t); }
      else if (tipo === FUMO) { a *= Math.min(1, t * 9) * (1 - t) * (1 - t * 0.35); g *= 1 + (cresce[i] - 1) * (quota[i] < -50 ? t : Math.sqrt(t)); }
      else if (tipo === STELLA) { a *= (1 - t) * (1 - t); g *= 0.7 + 0.5 * Math.sqrt(t); }
      else if (tipo === ONDA || tipo === CERCHIO) { a *= (1 - t) * (1 - t); g *= 1 + (cresce[i] - 1) * (1 - (1 - t) * (1 - t)); }
      else if (tipo === SCAGLIA) { const c = Math.min(1, (1 - t) * 3.5); a = Math.min(a, 1) * c + Math.max(0, alfa[i] - 1) * Math.max(0, 1 - t * 2.2); }
      else a *= Math.min(1, (1 - t) * 4);
      pos[j + 3] = g; colr[j + 3] = a; i++;
    }
    P.invia(np);
  }

  // ---------- fuoco: fiammelle, aloni, lingue e filo della lama ----------
  const MAXF = FIAMME * 3 + (Q.lingue + 1) * 2, Fu = istanze(new THREE.PlaneGeometry(1, 1, 2, 12), MAXF, ['iBase', 'iPunta', 'iForma'], materiale(FUOCO_V, FUOCO_F), 7, 'effetti: fuoco');
  const [fb, fp, ff] = Fu.A.map((a) => a.array); let nf = 0;
  function fuoco(tipo, b, p, seme, larga, forza, vento) {
    if (nf >= MAXF) return; const j = nf++ * 4; fb[j] = b.x; fb[j + 1] = b.y; fb[j + 2] = b.z; fb[j + 3] = tipo; fp[j] = p.x; fp[j + 1] = p.y; fp[j + 2] = p.z; fp[j + 3] = seme; ff[j] = larga; ff[j + 1] = forza; ff[j + 2] = vento; ff[j + 3] = 0;
  }
  // la fiammella: punta con l'inerzia, tremolio, accensione, spegnimento
  function nuovaFiamma(alta, larga) {
    return { alta, larga, base: new V3(), prima: new V3(), punta: new V3(0, alta, 0), vp: new V3(), v: new V3(), seme: Math.random(), forza: 0, ora: 0, spinta: 0, nuova: true, luce: 1 };
  }
  function muoviFiamma(f, dt) {
    if (f.nuova || f.base.distanceToSquared(f.prima) > 4) { f.prima.copy(f.base); f.v.set(0, 0, 0); f.vp.set(0, 0, 0); f.nuova = false; }
    if (dt > 0) {
      _a.subVectors(f.base, f.prima).divideScalar(dt); f.v.lerp(_a, Math.min(1, dt * 16)); f.prima.copy(f.base);
      const su1 = f.forza > f.ora; f.ora += (f.forza - f.ora) * Math.min(1, dt * (su1 ? 9 : 7)); if (Math.abs(f.forza - f.ora) < 0.004) f.ora = f.forza;
      f.spinta *= Math.exp(-dt * 5.5);
    }
    const vento = Math.min(1, f.v.length() / 6), tremo = 1 + 0.10 * Math.sin(tempo * 7.3 + f.seme * 40) * Math.sin(tempo * 3.1 + f.seme * 17) + 0.05 * Math.sin(tempo * 19 + f.seme * 9);
    const lontana = 1 + 0.4 * liscia(1.6, 4.2, cam.position.distanceTo(f.base)), L = f.alta * lontana * tremo * (0.35 + 0.65 * liscia(0, 0.7, f.ora)) * (1 + f.spinta) * (1 - 0.22 * vento);
    // la punta resta indietro rispetto alla base, poi ci torna oscillando
    _b.copy(f.v).multiplyScalar(-0.24 * L); _b.y *= 0.5; const l = _b.length(), lim = L * 1.25; if (l > lim) _b.multiplyScalar(lim / l); _b.y += L;
    const passi = dt > 0.02 ? 2 : 1, h = dt / passi; for (let i = 0; i < passi; i++) { _c.subVectors(_b, f.punta).multiplyScalar(330); f.vp.addScaledVector(_c, h).multiplyScalar(Math.max(0, 1 - 17 * h)); f.punta.addScaledVector(f.vp, h); }
    if (dt > 0) { const n = f.punta.length(); f.punta.multiplyScalar(Math.min(1.35, Math.max(0.72, n / L)) * L / (n || 1)); if (f.punta.y < L * 0.18) f.punta.y = L * 0.18; }
    if (f.ora > 0.004) {
      const strizza = f.spinta > 0 && f.forza === 0 ? 0.72 : 1; fuoco(0, f.base, f.punta, f.seme, f.larga * 0.875 * lontana * (0.55 + 0.45 * f.ora) * strizza, f.ora, vento);
      _d.copy(f.base).addScaledVector(f.punta, 0.42); fuoco(1, _d, SU, f.seme, 0.115 * Math.min(1.09, Math.sqrt(f.alta / 0.065)), f.ora * f.ora * (0.92 + 0.08 * tremo) * f.luce, vento);
    }
  }

  // ---------- il lume: una luce morbida dalla parte di chi guarda, un passo sopra la spalla. Di notte l'armatura si legge anche di schiena ----------
  let lume = null;
  function accompagna(dove, { forza = 1.6, colore = 0xffd2a4 } = {}) {
    const l = new THREE.PointLight(colore, 0, 7.5, 1.35); l.castShadow = false; l.name = 'lume'; scena.add(l); lume = { l, dove, forza, calore: 0, base: new THREE.Color(colore), caldo: new THREE.Color(0xff9a48) };
    return { luce: l, scalda(k = 1) { lume.calore = Math.max(lume.calore, k); }, get forza() { return lume.forza; }, set forza(v) { lume.forza = v; } };
  }
  function muoviLume(dt) {
    if (!lume) { U.uLume.value.w = 0; return; }
    const c = lume, p = c.dove(); c.calore *= Math.exp(-dt * 1.9); _b.copy(p); _a.subVectors(cam.position, _b); _a.y = 0; const d = _a.length(); if (d > 1e-3) _a.divideScalar(d); const v = Math.min(0.95, d * 0.4);
    c.l.position.set(_b.x + _a.x * v - _a.z * 0.55, _b.y + 2.15, _b.z + _a.z * v + _a.x * 0.55); c.l.color.lerpColors(c.base, c.caldo, su(c.calore)); c.l.intensity = c.forza * (1 + 1.5 * c.calore);
    U.uLume.value.set(c.l.position.x, c.l.position.y, c.l.position.z, c.l.intensity * 0.2 + lampoLama);
  }

  // ---------- la fiammella che parte da un punto e va dove serve (l'ultima brace di chi cade) ----------
  const viaggi = Array.from({ length: 4 }, () => ({ f: nuovaFiamma(0.05, 0.02), vivo: false, t: 0, d: 1, da: null, a: null, fine: null, resto: 0, lato: 0 }));
  function viaggia(da, a, durataV = 0.7, alTermine = null) {
    const w = viaggi.find((x) => !x.vivo); if (!w) { alTermine?.(); return; }
    w.vivo = true; w.t = 0; w.d = durataV; w.da = da; w.a = a; w.fine = alTermine; w.lato = caso(0.13, 0.19); w.f.nuova = true; w.f.forza = 1; w.f.ora = 0.8; w.f.spinta = 0.4;
  }
  function muoviViaggi(dt) {
    for (const w of viaggi) {
      if (!w.vivo) continue; w.t += dt; const t = Math.min(1, w.t / w.d), k = t * t * (3 - 2 * t), A = w.da(); _e.copy(A); const B = w.a(); _f.copy(B);
      const alto = Math.sin(Math.PI * k), f = w.f; f.base.lerpVectors(_e, _f, k); f.base.y += alto * 0.13; _e.sub(_f).normalize(); _c.subVectors(cam.position, f.base).normalize(); _c.addScaledVector(_e, -_c.dot(_e)).normalize(); f.base.addScaledVector(_c, alto * w.lato);
      f.luce = 1.3; f.alta = 0.05 * (1 - 0.45 * k); f.larga = 0.02 * (1 - 0.3 * k); muoviFiamma(f, dt);
      w.resto += dt * 46 * Q.k; while (w.resto > 1) { w.resto--; nasce(BRACE, f.base.x + caso(-0.006, 0.006), f.base.y + caso(0, 0.02), f.base.z + caso(-0.006, 0.006), caso(-0.06, 0.06), caso(0.02, 0.2), caso(-0.06, 0.06), caso(0.3, 0.7), caso(0.0016, 0.003), 2.6, 1.05, 0.26, 0.9, -0.1, 1.2, 1, 0.012, 0, -99); }
      if (t >= 1) { w.vivo = false; const p = f.base; for (let i = 0; i < 16 * Q.k; i++) { const g = caso(0, 6.28), v = caso(0.15, 0.7); nasce(BRACE, p.x, p.y, p.z, Math.cos(g) * v, caso(-0.1, 0.75), Math.sin(g) * v, caso(0.35, 0.9), caso(0.0018, 0.0034), 2.7, 1.15, 0.3, 1, -0.5, 2.2, 1, 0.014, 0, -99); } w.fine?.(); }
    }
  }

  // ---------- lama accesa ----------
  let lampoLama = 0; const lame = [];
  function lama(genitore, { da = new V3(0, 0.12, 0), a = new V3(0, 1.05, 0), larga = 0.045 } = {}) {
    const p3 = (v) => (typeof v === 'number' ? new V3(0, v, 0) : new V3(v.x, v.y, v.z)), n = Q.lingue;
    const luce = new THREE.PointLight(0xff9a45, 0, 6, 1.9); luce.name = 'luce della lama'; genitore.add(luce);
    const s = { g: genitore, da: p3(da), a: p3(a), larga, luce, livello: 0, ora: 0, fronte: 0, auto: true, A: new V3(), B: new V3(), A0: new V3(), B0: new V3(), vA: new V3(), vB: new V3(), nuova: true, resto: 0, seme: Math.random(), n, fase: Float32Array.from({ length: n }, Math.random), passo: Float32Array.from({ length: n }, () => caso(1.7, 3.1)), alt: Float32Array.from({ length: n }, () => caso(0.6, 1.3)), dove: Float32Array.from({ length: n }, (_, i) => (i + caso(0.1, 0.9)) / n) };
    luce.position.lerpVectors(s.da, s.a, 0.6); lame.push(s);
    return { luce, get livello() { return s.livello; }, set livello(v) { v = su(v); if (v > 0 && s.livello === 0) { s.auto = true; s.fronte = 0; } s.livello = v; }, get fronte() { return s.fronte; }, set fronte(v) { s.auto = false; s.fronte = su(v); } };
  }
  function muoviLama(s, dt) {
    s.ora += (s.livello - s.ora) * Math.min(1, dt * (s.livello > s.ora ? 14 : 5)); if (s.livello === 0 && s.ora < 0.015) { s.ora = 0; s.fronte = 0; s.auto = true; }
    const corre = s.livello > 0 && s.fronte < 1; if (s.auto && s.livello > 0) s.fronte = Math.min(1, s.fronte + dt / 0.35);
    s.luce.intensity = 3.2 * s.ora * s.fronte * (0.88 + 0.12 * Math.sin(tempo * 13) * Math.sin(tempo * 5.7)); lampoLama = Math.max(lampoLama, s.luce.intensity * 0.16);
    s.g.updateWorldMatrix(true, false); s.A.copy(s.da).applyMatrix4(s.g.matrixWorld); s.B.copy(s.a).applyMatrix4(s.g.matrixWorld);
    if (s.nuova || s.A.distanceToSquared(s.A0) > 4) { s.A0.copy(s.A); s.B0.copy(s.B); s.vA.set(0, 0, 0); s.vB.set(0, 0, 0); s.nuova = false; }
    if (dt > 0) { const k = Math.min(1, dt * 26); s.vA.lerp(_a.subVectors(s.A, s.A0).divideScalar(dt), k); s.vB.lerp(_a.subVectors(s.B, s.B0).divideScalar(dt), k); s.A0.copy(s.A); s.B0.copy(s.B); }
    if (s.ora <= 0) return;
    _e.subVectors(s.B, s.A); _d.copy(_e).multiplyScalar(s.fronte); fuoco(3, s.A, _d, s.seme, s.larga * 0.7, s.ora, 0.028);
    const ripida = Math.abs(_e.y) / (_e.length() || 1);                     // lama dritta: le lingue le salgono addosso, piu' basse e strette
    for (let i = 0; i < s.n; i++) {
      s.fase[i] += dt * s.passo[i]; if (s.fase[i] >= 1) { s.fase[i] %= 1; s.passo[i] = caso(1.7, 3.1); s.alt[i] = caso(0.55, 1.35); s.dove[i] = (i + Math.random()) / s.n; }
      const u = s.dove[i]; if (u > s.fronte) continue; const t = s.fase[i], bordo = corre ? 1 + 0.9 * Math.exp(-(s.fronte - u) * 9) : 1;
      _c.lerpVectors(s.vA, s.vB, u); const v = _c.length(), h = 0.142 * s.alt[i] * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * (0.35 + 0.65 * s.ora) * bordo * (1 - 0.35 * u * u * 0.6);
      _b.copy(_c).multiplyScalar(-0.011); const l = _b.length(); if (l > 0.17) _b.multiplyScalar(0.17 / l); _b.y += h * (1 - 0.45 * Math.min(1, v / 14));
      _a.copy(s.A).addScaledVector(_e, u); _a.y += 0.018 * t - 0.012; fuoco(2, _a, _b, i * 0.618, 0.043 * (1 - 0.35 * ripida) * (0.8 + 0.4 * s.alt[i]), s.ora * liscia(0, 0.16, t) * (1 - liscia(0.62, 1, t)) * 0.8, 0.022 + 0.004 * (i % 3));
    }
    if (dt <= 0) return;
    s.resto += dt * ((corre ? 130 : 15) * Q.k * s.ora);
    while (s.resto > 1) {
      s.resto--; const u = corre ? s.fronte : Math.random() * s.fronte; _a.copy(s.A).addScaledVector(_e, u); _c.lerpVectors(s.vA, s.vB, u).multiplyScalar(0.22); const q = suolo(_a.x, _a.z);
      nasce(BRACE, _a.x, _a.y, _a.z, _c.x + caso(-0.35, 0.35), _c.y + caso(-0.1, corre ? 1.5 : 0.7), _c.z + caso(-0.35, 0.35), caso(0.5, 1.2), caso(0.0022, 0.0042), 2.7, 0.95, 0.2, 1, 3.6, 0.8, 1, 0.022, 0, q);
    }
  }

  // ---------- scia della lama ----------
  const scie = [], C = Q.colonne;
  function scia(puntoA, puntoB, { durata: dur = 0.13, colore = '#c9d3df', dentro = 0.42 } = {}) {
    const g = new THREE.BufferGeometry(), v = new Float32Array(C * 6), q = new Float32Array(C * 4), idx = [];
    for (let i = 0; i < C; i++) { q[i * 4 + 2] = 1; if (i < C - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const av = new THREE.BufferAttribute(v, 3).setUsage(THREE.DynamicDrawUsage), aq = new THREE.BufferAttribute(q, 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', av); g.setAttribute('aQ', aq); g.setIndex(idx);
    const un = { uFuoco: { value: 0 }, uForza: { value: 1 }, uSeme: { value: Math.random() }, uColore: { value: col(colore) } }, m = new THREE.Mesh(g, materiale(SCIA_V, SCIA_F, un)); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; m.name = 'effetti: scia'; scena.add(m);
    const N = 40, s = { puntoA, puntoB, dur, dentro, m, g, v, q, av, aq, un, N, camp: new Float32Array(N * 6), eta: new Float32Array(N), testa: -1, n: 0, attiva: false, fuoco: 0, sfuma: 0 }; scie.push(s);
    return { attiva(si) { if (si && !s.attiva) { s.n = 0; s.testa = -1; un.uSeme.value = Math.random(); } s.attiva = !!si; }, fuoco(si) { s.fuoco = si ? 1 : 0; un.uFuoco.value = s.fuoco; }, togli() { scena.remove(m); g.dispose(); m.material.dispose(); scie.splice(scie.indexOf(s), 1); } };
  }
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function muoviScia(s, dt) {
    const { N, camp, eta } = s, tieni = s.fuoco ? s.dur * 2.3 : s.dur;
    for (let i = 0; i < s.n; i++) eta[(s.testa - i + N) % N] += dt;
    if (s.attiva && dt > 0) {
      const A = s.puntoA(); _a.copy(A); const B = s.puntoB(); _b.copy(B); _a.lerp(_b, s.dentro); s.testa = (s.testa + 1) % N; const k = s.testa * 6;
      camp[k] = _a.x; camp[k + 1] = _a.y; camp[k + 2] = _a.z; camp[k + 3] = _b.x; camp[k + 4] = _b.y; camp[k + 5] = _b.z; eta[s.testa] = 0; if (s.n < N) s.n++;
    }
    while (s.n > 0 && eta[(s.testa - s.n + 1 + N) % N] > tieni) s.n--;
    if (s.n < 2) { s.m.visible = false; return; }
    // curva morbida tra i campioni (Catmull-Rom), poi i due bordi riportati alla lunghezza giusta
    const tratti = s.n - 1, per = Math.max(1, Math.min(8, Math.floor((C - 1) / tratti))), I = (i) => ((s.testa - Math.min(s.n - 1, Math.max(0, i)) + N * 2) % N); let c = 0;
    for (let i = 0; i < tratti && c < C - 1; i++) {
      const p0 = I(i - 1), p1 = I(i), p2 = I(i + 1), p3 = I(i + 2);
      for (let j = 0; j < per + (i === tratti - 1 ? 1 : 0) && c < C; j++, c++) {
        const t = j / per, o = c * 6; for (let k = 0; k < 6; k++) s.v[o + k] = cr(camp[p0 * 6 + k], camp[p1 * 6 + k], camp[p2 * 6 + k], camp[p3 * 6 + k], t);
        const l0 = lung(camp, p1 * 6), l1 = lung(camp, p2 * 6), l = lung(s.v, o) || 1, f = (l0 + (l1 - l0) * t) / l; for (let k = 0; k < 3; k++) s.v[o + 3 + k] = s.v[o + k] + (s.v[o + 3 + k] - s.v[o + k]) * f;
        const e = su(Math.max((eta[p1] + (eta[p2] - eta[p1]) * t) / tieni, liscia(0.55, 1, (i + t) / tratti), s.attiva ? 0 : 0.9 * (1 - liscia(0, 0.35, (i + t) / tratti)))); s.q[c * 4 + 1] = e; s.q[c * 4 + 3] = e;
      }
    }
    s.m.visible = true; s.g.setDrawRange(0, (c - 1) * 6); s.av.needsUpdate = true; s.aq.needsUpdate = true;
  }
  const lung = (a, i) => Math.hypot(a[i + 3] - a[i], a[i + 4] - a[i + 1], a[i + 5] - a[i + 2]);

  // ---------- impatti ----------
  // cono attorno a un verso: il risultato e' in _a
  function cono(d, apre) { _a.set(caso(-1, 1), caso(-1, 1), caso(-1, 1)).multiplyScalar(apre).add(d).normalize(); return _a; }
  function scintille(p, d, n, v, apre, g, q) {
    for (let i = 0; i < n * Q.k + 1; i++) { cono(d, apre); const k = v * (0.25 + Math.random() * Math.random() * 1.1), c = Math.random(); nasce(BRACE, p.x, p.y, p.z, _a.x * k, _a.y * k + 0.6, _a.z * k, caso(0.18, 0.62), g * caso(0.6, 1.2), 3.6, 0.95 + c * 0.95, 0.10 + c * 0.30, 1, 8.5, 1.1, 1, 0.030, 0, q); }
  }
  function schegge(p, d, n, v, r, g, b, grande, q, ap = 1, gr = 7) {
    for (let i = 0; i < n * Q.k + 1; i++) { cono(d, 0.8); const k = v * caso(0.3, 1.1); nasce(SCAGLIA, p.x, p.y, p.z, _a.x * k, _a.y * k + 0.5, _a.z * k, caso(0.6, 1.3), grande * caso(0.5, 1.3), r, g, b, ap, gr, gr < 3 ? 2.2 : 0.7, 1, 0, caso(-14, 14), q); }
  }
  function sbuffo(p, d, n, v, g, r, gg, b, a, durataS, q) {
    for (let i = 0; i < n * Q.k + 0.5; i++) { cono(d, 0.9); const k = v * caso(0.2, 1); { const l = caso(0.01, 0.15); nasce(FUMO, p.x + _a.x * l, p.y + _a.y * l, p.z + _a.z * l, _a.x * k, _a.y * k + 0.08, _a.z * k, durataS * caso(0.6, 1.3), g * caso(0.45, 1.15), r, gg, b, a * caso(0.4, 1), -0.12, 3.2, 2.6, 0, 0, q); } }
  }
  const ALTO = new V3(0, 1, 0), _dir = new V3(), _pos = new V3();
  // dir: il verso in cui va la lama. Quello che schizza torna indietro e di lato
  function impatto(p, dir, tipo = 'corpo') {
    _pos.copy(p); _dir.copy(dir || ALTO); if (_dir.lengthSq() < 1e-6) _dir.copy(ALTO); _dir.normalize(); const q = suolo(_pos.x, _pos.z), avanti = _f.copy(_dir), indietro = _dir.multiplyScalar(-0.75); indietro.y += 0.45; indietro.normalize();
    if (tipo === 'armatura') {
      scintille(_pos, indietro, 24, 5.2, 0.75, 0.0066, q); scintille(_pos, avanti, 11, 6.5, 0.4, 0.0056, q); nasce(STELLA, _pos.x, _pos.y, _pos.z, 0, 0, 0, 0.10, 0.42, 2.8, 1.7, 0.85, 0.95);
      schegge(_pos, indietro, 7, 2.6, 0.16, 0.15, 0.14, 0.016, q); sbuffo(_pos, indietro, 3, 1.1, 0.055, 0.55, 0.52, 0.5, 0.35, 0.5, q);
    } else if (tipo === 'parata') {
      nasce(STELLA, _pos.x, _pos.y, _pos.z, 0, 0, 0, 0.14, 0.44, 3.4, 1.95, 0.85, 1.05); nasce(ONDA, _pos.x, _pos.y, _pos.z, 0, 0, 0, 0.17, 0.08, 1.0, 0.72, 0.42, 0.42, 0, 0, 3.8);
      scintille(_pos, indietro, 40, 7.5, 1.0, 0.0070, q); scintille(_pos, ALTO, 14, 4, 0.9, 0.0060, q); sbuffo(_pos, indietro, 2, 1.0, 0.06, 0.6, 0.55, 0.5, 0.25, 0.4, q);
    } else if (tipo === 'pietra') {
      schegge(_pos, indietro, 16, 3.4, 0.42, 0.40, 0.37, 0.022, q); sbuffo(_pos, indietro, 11, 2.2, 0.085, 0.58, 0.55, 0.50, 0.7, 0.95, q); scintille(_pos, indietro, 11, 5, 0.7, 0.0034, q);
    } else {                                                                                     // corpo degli Spenti: cenere, cera nera, qualche favilla
      schegge(_pos, avanti, 18, 2.8, 0.34, 0.32, 0.305, 0.027, q, 1, 1.5); schegge(_pos, avanti, 10, 3.6, 0.034, 0.029, 0.026, 0.021, q, 1, 8.5); schegge(_pos, indietro, 8, 1.9, 0.2, 0.18, 0.165, 0.021, q, 1.8, 1.2);
      sbuffo(_pos, avanti, 9, 1.9, 0.09, 0.42, 0.405, 0.39, 0.8, 0.9, q); sbuffo(_pos, indietro, 6, 1.3, 0.075, 0.46, 0.44, 0.42, 0.75, 0.7, q);
      // la lama accesa lascia una vampata, quella fredda solo le ultime braci del corpo
      if (tipo === 'fuoco') { nasce(STELLA, _pos.x, _pos.y, _pos.z, 0, 0, 0, 0.13, 0.55, 3.4, 1.5, 0.42, 1.0); scintille(_pos, indietro, 34, 5.2, 1.0, 0.0075, q); scintille(_pos, avanti, 14, 5.0, 0.7, 0.0065, q); }
      else { nasce(STELLA, _pos.x, _pos.y, _pos.z, 0, 0, 0, 0.09, 0.36, 2.2, 1.35, 0.72, 0.9); scintille(_pos, indietro, 18, 4.0, 0.9, 0.0058, q); }
    }
  }
  function brace(p, n = 8) {
    const q = suolo(p.x, p.z); for (let i = 0; i < n * Q.k + 0.5; i++) nasce(BRACE, p.x + caso(-0.08, 0.08), p.y + caso(-0.05, 0.05), p.z + caso(-0.08, 0.08), caso(-0.4, 0.4), caso(0.3, 1.3), caso(-0.4, 0.4), caso(0.8, 1.9), caso(0.0022, 0.0045), 2.7, 0.95, 0.2, 1, -0.35, 1.1, 1, 0.02, 0, q);
  }

  // ---------- vetro: una fiala rotta. schegge ambrate, gocce, e una fiala vuota che vola via ----------
  function vetro(p, d, { quanto = 1, gocce = 1 } = {}) {
    _pos.copy(p); _dir.copy(d || ALTO).normalize(); const q = suolo(_pos.x, _pos.z);
    for (let i = 0; i < 13 * quanto * Q.k + 2; i++) { cono(_dir, 0.95); const k = caso(0.7, 2.7), c = Math.random(); nasce(SCAGLIA, _pos.x, _pos.y, _pos.z, _a.x * k, _a.y * k + 0.6, _a.z * k, caso(0.5, 1.1), caso(0.005, 0.012), 0.75 + c * 0.5, 0.52 + c * 0.45, 0.26 + c * 0.42, 0.9, 8.5, 0.5, 1, 0, caso(-20, 20), q); }
    for (let i = 0; i < 11 * gocce * Q.k; i++) { cono(_dir, 1.1); const k = caso(0.4, 1.9); nasce(GOCCIA, _pos.x, _pos.y, _pos.z, _a.x * k, _a.y * k + 0.4, _a.z * k, caso(0.3, 0.6), caso(0.0032, 0.0066), 0.95, 0.52, 0.18, 0.85, 9.8, 0.4, 1, 0.03, 0, q); }
  }
  // la fiala che vola: forma vera tornita, una sola, si vede solo in aria
  const profilo = [[0, 0], [0.0095, 0], [0.012, 0.004], [0.012, 0.036], [0.0095, 0.047], [0.0056, 0.054], [0.0056, 0.067], [0.0068, 0.069], [0.0068, 0.072], [0.0042, 0.073], [0.0038, 0.062], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y - 0.034));
  const volante = new THREE.Mesh(new THREE.LatheGeometry(profilo, 12), new THREE.MeshStandardMaterial({ color: 0x6b3a16, roughness: 0.16, metalness: 0.05 })); volante.visible = false; volante.name = 'effetti: fiala'; volante.frustumCulled = false; scena.add(volante);
  const volo = { vivo: false, v: new V3(), g: new V3(), fine: null };
  function getta(p, v, fine = null) { volante.position.copy(p); volo.v.copy(v); volo.g.set(caso(-9, 9), caso(-4, 4), caso(-14, -8)); volo.vivo = volante.visible = true; volo.fine = fine; }
  function muoviVolo(dt) {
    if (!volo.vivo) return; volo.v.y -= 9.8 * dt; const m = volante; m.position.addScaledVector(volo.v, dt); m.rotation.x += volo.g.x * dt; m.rotation.y += volo.g.y * dt; m.rotation.z += volo.g.z * dt;
    if (m.position.y <= suolo(m.position.x, m.position.z) + 0.02) { volo.vivo = m.visible = false; vetro(m.position, ALTO, { quanto: 0.8, gocce: 0.25 }); volo.fine?.(m.position); }
  }

  // ---------- terra: polvere, passi, capriola ----------
  function polvere(p, forza = 1, r = 0.60, g = 0.57, b = 0.52) {
    const q = suolo(p.x, p.z), n = Math.round((4 + 7 * forza) * Q.k) + 1;
    for (let i = 0; i < n; i++) { const a = caso(0, 6.28), k = caso(0.35, 1.1) * (0.55 + 0.75 * forza); nasce(FUMO, p.x + Math.cos(a) * 0.07, q + caso(0.03, 0.09), p.z + Math.sin(a) * 0.07, Math.cos(a) * k, caso(0.08, 0.34), Math.sin(a) * k, caso(0.6, 1.2), caso(0.07, 0.12) * (0.7 + 0.5 * forza), r, g, b, caso(0.22, 0.4) * Math.min(1.2, 0.55 + 0.5 * forza), -0.05, 3.4, 2.9, 0, 0, q); }
  }
  function passi(p, superficie = 'pietra', forza = 1) {
    const q = suolo(p.x, p.z);
    if (superficie === 'acqua') {
      const n = 13 * Q.k * forza + 2; for (let i = 0; i < n; i++) { const a = caso(0, 6.28), k = caso(0.4, 1.35); nasce(GOCCIA, p.x + Math.cos(a) * 0.08, q + 0.015, p.z + Math.sin(a) * 0.08, Math.cos(a) * k, caso(0.7, 2.1) * (0.6 + 0.4 * forza), Math.sin(a) * k, caso(0.35, 0.6), caso(0.0035, 0.0075), 0.55, 0.62, 0.7, 0.8, 9.8, 0.3, 1, 0.03, 0, q); }
      nasce(CERCHIO, p.x, q + 0.006, p.z, 0, 0, 0, 0.9, 0.09, 1, 1, 1, 0.42, 0, 0, 5.2); nasce(CERCHIO, p.x + 0.03, q + 0.007, p.z - 0.02, 0, 0, 0, 0.6, 0.06, 1, 1, 1, 0.34, 0, 0, 4); return;
    }
    const terra = superficie === 'terra', n = (terra ? 5 : 2.4) * Q.k * forza + 0.6;
    for (let i = 0; i < n; i++) { const a = caso(0, 6.28), k = caso(0.12, 0.45); nasce(FUMO, p.x + Math.cos(a) * 0.05, q + 0.03, p.z + Math.sin(a) * 0.05, Math.cos(a) * k, caso(0.05, 0.18), Math.sin(a) * k, caso(0.45, 0.85), caso(0.045, 0.075), terra ? 0.5 : 0.6, terra ? 0.44 : 0.58, terra ? 0.37 : 0.55, terra ? 0.5 : 0.3, -0.03, 2.8, 2.6, 0, 0, q); }
    if (terra) { _pos.set(p.x, q + 0.02, p.z); schegge(_pos, ALTO, 3 * forza, 1.1, 0.16, 0.135, 0.11, 0.008, q); }
  }
  // capriola: la polvere corre bassa nel verso opposto a chi rotola
  function soffio(p, dir) {
    const q = suolo(p.x, p.z), dx = dir ? dir.x : 0, dz = dir ? dir.z : 0;
    for (let i = 0; i < 14 * Q.k + 2; i++) { const a = caso(0, 6.28), k = caso(0.3, 1); nasce(FUMO, p.x + Math.cos(a) * 0.2, q + caso(0.03, 0.12), p.z + Math.sin(a) * 0.2, -dx * caso(0.2, 1.4) + Math.cos(a) * k, caso(0.08, 0.36), -dz * caso(0.2, 1.4) + Math.sin(a) * k, caso(0.7, 1.35), caso(0.10, 0.16), 0.6, 0.57, 0.52, caso(0.2, 0.36), -0.05, 2.9, 2.8, 0, 0, q); }
  }

  // ---------- il nemico finito: si disfa dal basso in cenere e braci ----------
  const roghi = Array.from({ length: 4 }, () => ({ p: new V3(), h: 1.8, t: 9, resto: 0, dur: 1.8 }));
  function cenere(p, altezza = 1.8, durataC = 1.8) { let r = roghi[0]; for (const x of roghi) if (x.t > r.t) r = x; r.p.copy(p); r.h = altezza; r.t = 0; r.resto = 0; r.dur = durataC; }
  function muoviRoghi(dt) {
    for (const r of roghi) {
      if (r.t > r.dur) continue; r.t += dt; const k = r.t / r.dur, q = suolo(r.p.x, r.p.z); r.resto += dt * 230 * Q.k * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1));
      while (r.resto > 1) {
        r.resto--; const y = r.p.y + r.h * su(k * 1.05 + caso(-0.10, 0.06)), a = caso(0, 6.28), l = caso(0.04, 0.27) * (r.h / 1.8), x = r.p.x + Math.cos(a) * l, z = r.p.z + Math.sin(a) * l, s = Math.random();
        if (s < 0.60) { const n = caso(0.08, 0.40); nasce(SCAGLIA, x, y, z, Math.cos(a) * caso(0.05, 0.5), caso(0.1, 0.95), Math.sin(a) * caso(0.05, 0.5), caso(1.1, 2.6), caso(0.011, 0.034), n, n * 0.96, n * 0.93, s < 0.2 ? 1.9 : 1, caso(-0.35, 0.5), 1.3, 1, 0, caso(-6, 6), q); }
        else if (s < 0.80) nasce(BRACE, x, y, z, Math.cos(a) * 0.25, caso(0.4, 1.5), Math.sin(a) * 0.25, caso(0.7, 1.8), caso(0.0024, 0.0046), 2.7, 0.9, 0.18, 1, -0.4, 0.9, 1, 0.02, 0, q);
        else nasce(FUMO, x, y, z, Math.cos(a) * 0.2, caso(0.15, 0.55), Math.sin(a) * 0.2, caso(0.9, 1.7), caso(0.09, 0.17), 0.34, 0.325, 0.315, 0.5, -0.1, 1.4, 2.4, 0, 0, q);
      }
    }
  }
  // soglia di dissolvenza nel materiale: livello 0 intero, 1 sparito. verso: 'basso' (dai piedi), 'alto', oppure 'colpo' con quota 0..1
  // La prima chiamata prepara i materiali: farla con livello 0 quando il nemico nasce, cosi' alla morte non si compila niente.
  const VERSO = { basso: 0, alto: 1, colpo: 2 };
  function prepara(m, bb) {
    const u = { uDis: { value: 0 }, uDisY: { value: new THREE.Vector4(bb.min.y, Math.max(1e-3, bb.max.y - bb.min.y), 0, 0.6) }, uDisN: U.uN };
    const cuci = (mat, colore) => {
      const prima = mat.onBeforeCompile, chiave = mat.customProgramCacheKey?.bind(mat);
      mat.onBeforeCompile = (s, r) => {
        prima?.call(mat, s, r); Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDis;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDis = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vDis; uniform float uDis; uniform vec4 uDisY; uniform sampler2D uDisN;
          float disResta(){
            if (uDis <= 0.0) return 1.0; vec3 p = vDis * (1.9 / uDisY.y); float h = (vDis.y - uDisY.x) / uDisY.y, o = uDisY.z < 0.5 ? h : uDisY.z < 1.5 ? 1.0 - h : min(1.0, abs(h - uDisY.w) * 1.4);
            float n = texture2D(uDisN, p.xy * 0.62).r * 0.5 + texture2D(uDisN, p.zy * 0.62 + 0.31).r * 0.5, m = texture2D(uDisN, (p.xy + p.z) * 2.3).r;
            return o + (n - 0.5) * 0.75 + (m - 0.5) * 0.22 - mix(-0.42, 1.45, uDis);
          }`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat disK = disResta(); if (disK < 0.0) discard;');
        if (colore) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(0.045, 0.042, 0.040), diffuseColor.rgb, smoothstep(0.04, 0.36, disK));')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uDis > 0.0) { float e = smoothstep(0.042, 0.0, disK), v = texture2D(uDisN, vDis.xy * (4.2 / uDisY.y) + vDis.z).r; totalEmissiveRadiance = totalEmissiveRadiance * smoothstep(0.0, 0.2, disK) + vec3(2.5, 0.60, 0.08) * e * e + vec3(0.62, 0.07, 0.008) * smoothstep(0.17, 0.02, disK) * smoothstep(0.56, 0.74, v) * 0.8; }');
      };
      mat.customProgramCacheKey = () => (chiave ? chiave() : '') + (colore ? '|dissolvi' : '|dissolvi-ombra'); return mat;
    };
    m.material = Array.isArray(m.material) ? m.material.map((x) => cuci(x.clone(), true)) : cuci(m.material.clone(), true);
    if (m.castShadow) m.customDepthMaterial = cuci(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
    m.userData.dissolvi = u; return u;
  }
  function dissolvi(oggetto, livello, { verso = 'basso', quota: qt = 0.6 } = {}) {
    if (!oggetto.userData.disBox) {                       // i pezzi con lo scheletro condividono la stessa altezza: si consumano insieme
      const b = oggetto.userData.disBox = new THREE.Box3(); oggetto.traverse((m) => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); if (m.isSkinnedMesh) b.union(m.geometry.boundingBox); });
    }
    oggetto.traverse((m) => { if (!m.isMesh) return; const u = m.userData.dissolvi?.uDis ? m.userData.dissolvi : prepara(m, m.isSkinnedMesh ? oggetto.userData.disBox : m.geometry.boundingBox); u.uDis.value = su(livello); u.uDisY.value.z = VERSO[verso] ?? 0; u.uDisY.value.w = qt; });
  }

  // ---------- ogni fotogramma ----------
  function aggiorna(dt, camera2) {
    if (camera2) cam = camera2; dt = Math.min(dt, 0.05); tempo += dt; U.uT.value = tempo; nf = 0; lampoLama = 0;
    for (const s of lame) muoviLama(s, dt);
    muoviViaggi(dt); muoviLume(dt); muoviVolo(dt); muoviRoghi(dt); for (const s of scie) muoviScia(s, dt); muoviParticelle(dt); Fu.invia(nf);
  }
  return {
    accompagna, viaggia, vetro, getta, scia, lama, impatto, polvere, passi, soffio, cenere, brace, dissolvi, aggiorna,
    // facoltativi: quota del suolo dall'arena, colore della luce che prendono polvere e cenere
    imposta({ suolo: s, aria } = {}) { if (s) suolo = s; if (aria) U.uAria.value.set(aria.r ?? aria.x, aria.g ?? aria.y, aria.b ?? aria.z); },
    stato: () => ({ particelle: np, fuoco: nf, massimo: MAX }),
  };
}
