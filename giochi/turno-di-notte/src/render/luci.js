// Luce dell'ospedale. Le superfici ferme leggono la luce calcolata prima (strumenti/luce): le facce grandi da due texture, le parti minute dai vertici;
// L0 = sempre accese, L1 = neon. Le cose che si muovono la leggono da una griglia di sonde. Qui ci sono anche corrente, sfarfallii, riflessi delle stanze, ombre morbide
// sotto i corpi, torcia e vampate. I valori sono «irradianza / pi»: il colore che avrebbe li' una superficie bianca.
//
//   const luci = await Luci.carica('assets/mondo/', motore)      legge i dati; mette nella scena torcia e vampata
//   const mondo = await luci.costruisci()                        stanze e oggetti mobili (classe Mondo, in fondo); motore.scena.add(mondo.gruppo); mondo.mostra(camera) a ogni fotogramma
//   luci.fermo(materiale, stanza) · luci.mobile(materiale, { arma })   preparano un materiale, una volta sola; `arma`: braccia e armi di scenaArma
//   luci.aggiorna(dt, camera)     a ogni fotogramma, prima di disegnare
//   luci.corrente(si) · luci.torcia(si) · luci.vampata([x, y, z], forza) · luci.corpi([[ax, ay, az, bx, by, bz, raggio], …]) ombre dei corpi vicini
//   luci.livello(stanza) → 0..1 · luci.irradianza(x, y, z) → [r, g, b] · luci.alSfarfallio = ({ stanza, gruppo, acceso }) => … (per i suoni)
//   luci.mira = (origine, direzione) => distanza    (facoltativa: dove batte la torcia; se manca si usano i muri della stanza)
import * as THREE from '../../lib/three/three.module.js';
import { caricaTexture, creaMateriale, daBase64 } from './modello.js';
import { prendi } from './pacchi.js';
import { GLSL_RIFLESSO, Riflesso } from './riflesso.js';

export const REGOLE = {
  prima: .62,  // neon delle stanze autonome (accese anche senza generatore) prima che torni la corrente
  torcia: { forza: 60, calo: 1.7, colore: [1, .93, .8], portata: 18, apertura: 27, spalla: [.17, -.2, -.1], ritardo: .055, rimbalzo: .5 },  // calo: un po' meno del 2 vero, come quando l'occhio si abitua (vicino non brucia, lontano si vede ancora)
  vampata: { forza: 24, colore: [1, .7, .4], durata: .06, portata: 13 },
};
const STANZE = 12, CORPI = 12, QUOTE = 28, LUM = [.2126, .7152, .0722], lum = c => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2];

// ------------------------------------------------------------------ shader
const COMUNE = /* glsl */`
uniform highp sampler3D lSonde; uniform sampler2D lViste; uniform vec3 lSondeN; uniform vec2 lSondeY, lVisteN; uniform float lSemplice, lVero;
const vec3 L_LUM = vec3(.2126, .7152, .0722);
// quota di luce che arriva su una faccia rivolta verso n (1 = la media): d e' la direzione media, lunga quanto e' concentrata la luce
float lForma(vec3 d, vec3 n) { float r = min(length(d), .97), p = 1. + 2. * r, a = (1. - r) / (1. + r); return a + (1. - a) * (p + 1.) * pow(max(.5 + .5 * dot(d, n) / max(r, 1e-4), 1e-4), p); }
// la stessa quota col secondo ordine (q = xx, zz, xy, xz del tensore, qyz): giusta anche accanto a muri e soffitti
float lForma2(vec3 d, vec4 q, float qyz, vec3 n) { return max(1. + 2. * dot(d, n) + 1.875 * (q.x * (n.x * n.x - n.y * n.y) + q.y * (n.z * n.z - n.y * n.y) + 2. * (q.z * n.x * n.y + q.w * n.x * n.z + qyz * n.y * n.z)), .04); }
vec4 lSonda(vec3 p, vec4 s, vec4 posto, float banco) { vec2 q = posto.xy + .5 + clamp((p.xz - s.xy) / (s.zw - s.xy), 0., 1.) * (posto.zw - 1.); return texture(lSonde, vec3(q, banco * 4. + .5 + clamp((p.y - lSondeY.x) / lSondeY.y, 0., 3.)) / lSondeN); }
vec3 lLivello(vec2 o, vec2 dove, float k) { vec3 l = k < .5 ? vec3(1., 1., 128.) : k < 1.5 ? vec3(131., 1., 64.) : k < 2.5 ? vec3(131., 67., 32.) : k < 3.5 ? vec3(165., 67., 16.) : vec3(183., 67., 16.); return texture(lViste, (dove + l.xy + o * l.z) / lVisteN).rgb; }
// vista della stanza gia' sfocata per ruvidezza (cinque livelli in carte ottaedriche)
vec3 lVista(float n, vec3 d, float ruvido) {
  d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 o = (d.y >= 0. ? d.xz : (1. - abs(d.zx)) * vec2(d.x < 0. ? -1. : 1., d.z < 0. ? -1. : 1.)) * .5 + .5, dove = vec2(mod(n, 4.) * 202., floor(n / 4.) * 132.);
  float k = clamp(ruvido < .2 ? (ruvido - .07) / .13 : ruvido < .4 ? 1. + (ruvido - .2) / .2 : ruvido < .65 ? 2. + (ruvido - .4) / .25 : 3. + (ruvido - .65) / .35, 0., 4.), a = min(floor(k), 3.); return mix(lLivello(o, dove, a), lLivello(o, dove, a + 1.), k - a);
}
// il raggio riflesso arriva sulle pareti della stanza: direzione corretta vista dal centro da cui e' stata fatta la vista (centro.w = altezza della stanza)
vec3 lScatola(vec3 p, vec3 r, vec4 s, vec4 centro) { vec3 i = 1. / (vec3(r.x < 0. ? -1. : 1., r.y < 0. ? -1. : 1., r.z < 0. ? -1. : 1.) * max(abs(r), vec3(1e-4))), m = max((vec3(s.z, centro.w, s.w) - p) * i, (vec3(s.x, 0., s.y) - p) * i); return normalize(p + r * max(min(min(m.x, m.y), m.z), .05) - centro.xyz); }
float lPari(float x) { return x > 1. ? 1. + (x - 1.) / (1. + .4 * (x - 1.)) : x; }
// riflesso: la vista della stanza riportata alla luce che c'e' davvero qui, coi suoi angoli bui e i suoi sfarfallii
vec3 lRiflesso(float stanza, vec3 d, vec3 n, float ruvido, vec3 v0, vec3 v1, vec4 c0, vec4 c1) {
  float a = lPari(dot(v0, L_LUM) / max(c0.w * lForma(c0.xyz, n), 1e-5)), b = lPari(dot(v1, L_LUM) / max(c1.w * lForma(c1.xyz, n), 1e-5)); vec3 r = vec3(0.);
  if (a > .002) r += lVista(stanza * 2., d, ruvido) * a; if (b > .002) r += lVista(stanza * 2. + 1., d, ruvido) * b; return r;
}
vec3 lVerso(vec3 v) { return normalize((vec4(v, 0.) * viewMatrix).xyz); }
`;

// luce tenuta nei vertici: si apre qui, cosi' la sfumatura fra un vertice e l'altro e' fatta su valori lineari
// (x = quanta luce, y e z = quote di rosso e di blu: fogli_vertici() in cuoci.py). `centroid`: sui bordi dei triangoli sottili il valore non esce dal triangolo
const LUCE_V = 'centroid varying vec2 vLuce; centroid varying vec4 vLuce0, vLuce1;', VERTICE = /* glsl */`attribute vec2 uv1; attribute vec4 luce0, luce1; ${LUCE_V}
vec4 lVertice(vec4 v) { float y = v.x <= .04045 ? v.x / 12.92 : pow((v.x + .055) / 1.055, 2.4); return vec4(vec3(v.y, max(1. - v.y - v.z, 0.), v.z) * y * .6 / (1. - .8 * y), v.a); }`;

const PARI_FERMO = /* glsl */`
${LUCE_V} uniform sampler2D lT0, lT1, lTM; uniform vec4 lScala, lBox, lPosto, lStato, lC0, lC1, lCentro; uniform vec2 lStanza; uniform vec4 lCorpiA[${CORPI}], lCorpiB[${CORPI}]; uniform int lCorpiN;
vec3 lCarta(sampler2D t, vec2 uv) {
#ifdef L_BICUBICA
  if (lSemplice < .5) {
    vec2 n = lScala.zw, p = uv * n - .5, f = fract(p); p -= f; vec2 f2 = f * f, f3 = f2 * f, b = (4. - 6. * f2 + 3. * f3) / 6., d = f3 / 6., g = (1. - f) * (1. - f) * (1. - f) / 6. + b, h = 1. - g, u = (p - .5 + b / g) / n, v = (p + 1.5 + d / h) / n;
    return (textureLod(t, u, 0.).rgb * g.x + textureLod(t, vec2(v.x, u.y), 0.).rgb * h.x) * g.y + (textureLod(t, vec2(u.x, v.y), 0.).rgb * g.x + textureLod(t, v, 0.).rgb * h.x) * h.y;
  }
#endif
  return textureLod(t, uv, 0.).rgb;
}
vec3 lApri(vec3 y) { return y * .2 / (1. - .8 * y); }  // vedi stringi() in cuoci.py
// ombra morbida dei corpi (capsule da A a B) rispetto alla direzione da cui arriva piu' luce, e buio dove toccano terra
float lOmbra(vec3 p, vec3 n, vec3 l, float netta) {
  float o = 1.;
  for (int i = 0; i < ${CORPI}; i++) {
    if (i >= lCorpiN) break; vec4 A = lCorpiA[i]; vec3 u = lCorpiB[i].xyz - A.xyz, w = A.xyz - p, m = w + u * .5; if (dot(m, m) > 16.) continue;
    float uu = max(dot(u, u), 1e-4), ul = dot(u, l), uw = dot(u, w), lw = dot(l, w), s = clamp((ul * lw - uw) / max(uu - ul * ul, 1e-4), 0., 1.), t = max(s * ul + lw, 0.); s = clamp((t * ul - uw) / uu, 0., 1.); t = max(s * ul + lw, 0.);
    float d = length(w + u * s - l * t), largo = .03 + t * .32; o *= 1. - netta * (1. - smoothstep(A.w - largo * .6, A.w + largo, d)) * min(1., A.w * 2.4 / (A.w + largo)) * smoothstep(0., .15, t + .08);
    vec3 z = w + u * clamp(-uw / uu, 0., 1.); float z2 = max(dot(z, z), 1e-4), r2 = A.w * A.w; o *= 1. - .78 * clamp(dot(n, z) / sqrt(z2) * .6 + .4, 0., 1.) * r2 / (z2 + r2 * .35);
  }
  return max(o, .06);
}
`;

const FERMO = /* glsl */`{
  vec3 P = ((vec4(geometryPosition, 1.) - viewMatrix[3]) * viewMatrix).xyz, N = lVerso(geometryNormal), G = lVerso(nonPerturbedNormal), v0 = vLuce0.rgb, v1 = vLuce1.rgb, b0 = lC0.xyz, b1 = lC1.xyz; vec2 m = vec2(vLuce0.a, vLuce1.a);
  if (vLuce.x >= 0.) { v0 = lApri(lCarta(lT0, vLuce)); v1 = lApri(lCarta(lT1, vLuce)); m = textureLod(lTM, vLuce, 0.).rg; }  // le parti minute hanno la luce nei vertici
  v0 *= lScala.x * lStato.x; v1 *= lScala.y; m *= lStanza.y; v1 *= lStato.y + m.x * (lStato.z - lStato.y) + m.y * (lStato.w - lStato.y);
#ifdef L_BICUBICA
  if (lSemplice < .5) { b0 = lSonda(P + G * .3, lBox, lPosto, 1.).xyz; b1 = lSonda(P + G * .3, lBox, lPosto, 3.).xyz; }
#endif
  // rilievo delle normali: la carta sa quanta luce arriva sulla faccia, le sonde da che parte
  v0 *= clamp(lForma(b0, N) / max(lForma(b0, G), .08), .35, 2.4); v1 *= clamp(lForma(b1, N) / max(lForma(b1, G), .08), .35, 2.4);
  if (lCorpiN > 0 && lSemplice < .5) { float a = dot(v0, L_LUM) + 1e-6, b = dot(v1, L_LUM); vec3 l = (b0 * a + b1 * b) / (a + b); float k = length(l); l.y = max(l.y, .3 * k + .02); float o = lOmbra(P, G, normalize(l), clamp(k * 1.5, .25, .9)); v0 *= o; v1 *= o; }
  irradiance += PI * (v0 + v1);
  vec3 V = lVerso(geometryViewDir), R = reflect(-V, N);
#ifdef L_SPECCHIO
  if (lSpecchioSi > .5 && P.y < .06 && G.y > .9) radiance += lRiflessoPavimento(P, V, N, material.roughness); else
#endif
  radiance += lRiflesso(lStanza.x, lScatola(P, normalize(mix(R, N, material.roughness * material.roughness * .5)), lBox, lCentro), G, material.roughness, v0, v1, lC0, lC1);
}`;

const PARI_MOBILE = /* glsl */`
uniform vec4 lBoxS[${STANZE}], lPostoS[${STANZE}], lStatoS[${STANZE}], lC0S[${STANZE}], lC1S[${STANZE}], lCentroS[${STANZE}]; uniform int lQuante;
#ifdef L_ARMA
uniform mat4 lArma; uniform vec4 lEco;
#endif
`;

const MOBILE = /* glsl */`{
  vec3 P = ((vec4(geometryPosition, 1.) - viewMatrix[3]) * viewMatrix).xyz, N = lVerso(geometryNormal), G = lVerso(nonPerturbedNormal), V = lVerso(geometryViewDir);
#ifdef L_ARMA
  P = (lArma * vec4(P, 1.)).xyz; N = mat3(lArma) * N; G = mat3(lArma) * G; V = mat3(lArma) * V; irradiance += vec3(1., .9, .76) * lEco.w * (.5 + .5 * dot(N, lEco.xyz));  // la torcia che torna indietro dalla parete
#endif
  vec3 Q = P + G * .22; int s = lQuante - 1; for (int i = 0; i < ${STANZE}; i++) { if (i >= lQuante - 1) break; vec4 b = lBoxS[i]; if (Q.x >= b.x && Q.x <= b.z && Q.z >= b.y && Q.z <= b.w) { s = i; break; } }
  vec4 box = lBoxS[s], posto = lPostoS[s], st = lStatoS[s], a0 = lSonda(Q, box, posto, 0.), b0 = lSonda(Q, box, posto, 1.), a1 = lSonda(Q, box, posto, 2.), b1 = lSonda(Q, box, posto, 3.);
#ifdef L_FINE
  vec4 c0 = lSonda(Q, box, posto, 4.), c1 = lSonda(Q, box, posto, 5.); vec2 c2 = lSonda(Q, box, posto, 6.).xy; float f0 = lForma2(b0.xyz, c0, c2.x, N), f1 = lForma2(b1.xyz, c1, c2.y, N);
#else
  float f0 = lForma(b0.xyz, N), f1 = lForma(b1.xyz, N);
#endif
  vec3 v0 = a0.rgb * st.x * f0, v1 = a1.rgb * (st.y + b0.a * (st.z - st.y) + a1.a * (st.w - st.y)) * f1; irradiance += PI * (v0 + v1);
  radiance += lRiflesso(float(s), lScatola(P, normalize(mix(reflect(-V, N), N, material.roughness * material.roughness * .5)), box, lCentroS[s]), N, material.roughness, v0, v1, lC0S[s], lC1S[s]);
}`;

// le stanze viste nello specchio del pavimento: tinta media per luce, torcia e vampata senza ombre; l'alfa e' l'altezza da terra
const SAGOMA = {
  vertexShader: VERTICE + '\nattribute vec4 tinta; varying vec3 vTinta, vP, vN; void main() { vLuce = uv1; vLuce0 = lVertice(luce0); vLuce1 = lVertice(luce1); vTinta = tinta.rgb * tinta.rgb; vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`uniform sampler2D lT0, lT1, lTM; uniform vec4 lScala, lStato, lFaroP, lFaroD, lLampoP; uniform vec3 lFaroC, lLampoC; uniform vec2 lStanza; ${LUCE_V} varying vec3 vTinta, vP, vN;
    vec3 lApri(vec3 y) { return y * .2 / (1. - .8 * y); }
    float lDa(vec4 p, float lontano, float calo, out vec3 L) { L = p.xyz - vP; float d2 = max(dot(L, L), .05), f = d2 / (lontano * lontano), k = max(1. - f * f, 0.); L *= inversesqrt(d2); return p.w * k * k * max(dot(normalize(vN), L), 0.) / (3.14159 * pow(d2, calo * .5)); }
    void main() {
      vec3 v0 = vLuce0.rgb, v1 = vLuce1.rgb, L; vec2 m = vec2(vLuce0.a, vLuce1.a); if (vLuce.x >= 0.) { v0 = lApri(textureLod(lT0, vLuce, 0.).rgb); v1 = lApri(textureLod(lT1, vLuce, 0.).rgb); m = textureLod(lTM, vLuce, 0.).rg; }
      m *= lStanza.y; vec3 luce = v0 * lScala.x * lStato.x + v1 * lScala.y * (lStato.y + m.x * (lStato.z - lStato.y) + m.y * (lStato.w - lStato.y));
      if (lFaroP.w > 0.) { float k = lDa(lFaroP, ${REGOLE.torcia.portata.toFixed(1)}, ${REGOLE.torcia.calo.toFixed(2)}, L), c = -dot(L, lFaroD.xyz), r = sqrt(max(1. - c * c, 0.)) / max(c, 1e-3) / lFaroD.w; if (c > 0.) luce += lFaroC * k * (.86 * exp(-pow(r / .2, 2.6)) + .3 * exp(-r * r / .1764) + .13 * max(0., 1. - r * r * r)); }
      if (lLampoP.w > 0.) luce += lLampoC * lDa(lLampoP, ${REGOLE.vampata.portata.toFixed(1)}, 2., L); gl_FragColor = vec4(vTinta * luce, max(vP.y, 0.));
    }`,
};

// ------------------------------------------------------------------ neon: un gruppo di tubi col suo carattere
class Neon {
  constructor(sf) { this.sf = sf; this.v = 0; this.meta = 0; this.caldo = 1; this.coda = []; this.su = false; }
  // si accende dopo `attesa` secondi: qualche lampo a vuoto, poi parte e si scalda
  accendi(attesa, livello = 1) {
    this.su = true; this.livello = livello; const r = Math.random, c = [[attesa, this.meta]], n = 2 + Math.floor(r() * 3); this.caldo = this.v > .3 ? 1 : .72;
    if (this.v < .3) for (let i = 0; i < n; i++) c.push([.03 + r() * .06, .35 + r() * .6], [.08 + r() * (.5 - i * .1), .015 + r() * .04]);
    this.coda = c;
  }
  spegni(attesa) { this.su = false; this.coda = [[attesa, this.meta], [.05, .3], [.08, .06]]; }
  passo(dt) {
    let resto = dt;
    while (resto > 0) {
      if (!this.coda.length) { if (!this.su) { this.meta = 0; break; } this.scegli(); }
      const s = this.coda[0], k = Math.min(resto, s[0]); this.meta = s[1]; if (s[1] > .9) this.calmo = true; else if (this.calmo && this.su && s[1] < .5) { this.calmo = false; this.scatto = true; } /* inizia una crisi: chi fa i suoni lo legge e lo azzera */ s[0] -= k; resto -= k; if (s[0] <= 1e-5) this.coda.shift();
    }
    this.caldo += (1 - this.caldo) * (1 - Math.exp(-dt / 2.5)); this.v += (this.meta * (this.su ? this.livello * this.caldo : 1) - this.v) * (1 - Math.exp(-dt / .014)); return this.v;
  }
  // un tratto calmo e poi, se il tubo e' difettoso, una crisi; i peggiori ogni tanto restano spenti con gli elettrodi che ardono
  scegli() {
    const r = Math.random, f = this.sf; if (!f) { this.coda.push([5, 1]); return; }
    this.coda.push([-Math.log(1 - r() * .98) * (1.2 + 9 * (1 - f) ** 1.5) + .15, 1]); const n = 1 + Math.floor(r() * (2 + 7 * f));
    for (let i = 0; i < n; i++) this.coda.push([.02 + r() * .07, r() * .3], [.03 + r() * .13, .55 + r() * .45]);
    if (r() < f * .4) { this.coda.push([.35 + r() * 1.9 * f, .03 + r() * .03]); for (let i = 0; i < 2; i++) this.coda.push([.03 + r() * .05, .4 + r() * .5], [.06 + r() * .2, .03]); }
  }
}

// alone della torcia: punto caldo, corona, anelli leggeri del riflettore, sporco sulla lente
function disegnoTorcia(n = 256) {
  const a = new Uint8Array(n * n * 4), s = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, l = (a, b, t) => a + (b - a) * t;
  const rumore = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return l(l(s(i, j), s(i + 1, j), f), l(s(i, j + 1), s(i + 1, j + 1), f), g); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, an = Math.atan2(y, x), storto = 1 + .035 * Math.sin(an * 3 + 1.2) + .02 * Math.sin(an * 7), r = Math.hypot(x * 1.02 + .015, y * .985) * storto;
    let v = .86 * Math.exp(-((r / .2) ** 2.6)) + .3 * Math.exp(-((r / .42) ** 2)) + .13 * (1 - Math.min(1, r / .93) ** 3);
    v *= 1 + .055 * Math.cos(r * 46) * Math.exp(-r * 2.2) + .1 * Math.exp(-(((r - .8) / .05) ** 2)); v *= .9 + .2 * rumore(x * 5 + 9, y * 5 + 4) * (.4 + r) + .05 * rumore(x * 19, y * 19);
    v *= 1 - Math.min(1, Math.max(0, (r - .84) / .14)); const k = (j * n + i) * 4, c = Math.min(255, v * 255), f = Math.min(1, r * 1.2); a[k] = c; a[k + 1] = c * (1 - .02 * f); a[k + 2] = c * (1 - .1 * f); a[k + 3] = 255;
  }
  const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const mezzo = h => { const s = h & 32768 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return e ? s * 2 ** (e - 15) * (1 + f / 1024) : s * f * 2 ** -24; };
const V4 = (...a) => ({ value: new THREE.Vector4(...a) }), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _4 = new THREE.Vector4(), _vano = [0, 1, 2, 3].map(() => new THREE.Vector4());

// ------------------------------------------------------------------
export class Luci {
  static async carica(dir, motore) {
    let m = null, dati = null;
    try { const r = await prendi(dir + 'mondo.json'); if (r.ok) { m = await r.json(); dati = await leggiPacco(dir + m.luce); } } catch { m = null; }
    const l = new Luci(dir, motore, m, dati); await l.textures(); return l;
  }

  constructor(dir, motore, m, dati) {
    this.dir = dir; this.motore = motore; this.dati = m; this.materiali = new Set(); this.accesi = []; this.tempo = 0; this.attiva = false; this.alSfarfallio = null; this.mira = null; this.stanze = {};
    const ordine = m ? m.ordine : ['fuori'], u = this.u = { lBoxS: { value: [] }, lPostoS: { value: [] }, lStatoS: { value: [] }, lC0S: { value: [] }, lC1S: { value: [] }, lCentroS: { value: [] }, lQuante: { value: ordine.length }, lArma: { value: new THREE.Matrix4() }, lEco: V4(), lCorpiN: { value: 0 }, lCorpiA: { value: [] }, lCorpiB: { value: [] }, lFaroP: V4(), lFaroD: V4(), lLampoP: V4(), lFaroC: { value: new THREE.Vector3(...REGOLE.torcia.colore) }, lLampoC: { value: new THREE.Vector3(...REGOLE.vampata.colore) } };
    for (let i = 0; i < CORPI; i++) { u.lCorpiA.value.push(new THREE.Vector4()); u.lCorpiB.value.push(new THREE.Vector4()); }
    ordine.forEach((id, i) => {
      const d = m ? m.stanze[id] : { scatola: [-50, -50, 50, 50], h: 3, lato: [1, 1], centro: [0, 1.5, 0], c0: [0, .35, 0, .02], c1: [0, .55, 0, .1], posto: [0, 0, 2, 2], sf: [0, 0, 0], l0: 0, l1: 0, autonoma: true };
      const s = this.stanze[id] = { id, indice: i, dati: d, neon: d.sf.map(f => new Neon(f)), u: { lBox: V4(...d.scatola), lPosto: V4(...d.posto), lStato: V4(1, 0, 0, 0), lC0: V4(...d.c0), lC1: V4(...d.c1), lCentro: V4(...d.centro, d.h), lScala: V4(d.l0, d.l1, ...d.lato), lStanza: { value: new THREE.Vector2(i, d.m ? 1 : 0) }, lT0: { value: motore.vuoto }, lT1: { value: motore.vuoto }, lTM: { value: motore.vuoto } } };
      for (const n of ['lBox', 'lPosto', 'lStato', 'lC0', 'lC1', 'lCentro']) u[n + 'S'].value.push(s.u[n].value);
      if (d.autonoma) for (const n of s.neon) { n.accendi(0, REGOLE.prima); n.coda = []; n.meta = n.caldo = 1; n.v = REGOLE.prima; }
    });
    for (const n of ['lBoxS', 'lPostoS', 'lStatoS', 'lC0S', 'lC1S', 'lCentroS']) while (u[n].value.length < STANZE) u[n].value.push(new THREE.Vector4());
    this.leggiSonde(dati); this.riflesso = new Riflesso(motore); Object.assign(u, this.riflesso.u); this.qualita = motore.nomeQualita; this.lampade();
  }

  leggiSonde(d) {
    const u = this.u, k = d ? d.sonde : { n: [2, 2], y: [.25, .7] }; let v, viste, vn;
    if (d) { v = k.v; viste = d.viste.v; vn = d.viste.n; }
    else { const h = THREE.DataUtils.toHalfFloat, B = [[.02, .022, .028, 0], [0, .35, 0, 0], [.1, .105, .1, 0], [0, .55, 0, 0]]; v = new Uint16Array(2 * 2 * QUOTE * 4); for (let i = 0; i < v.length; i++) v[i] = h(B[i >> 6]?.[i & 3] ?? 0); viste = new Uint32Array(808 * 132).fill(15 << 27 | 51 << 18 | 51 << 9 | 51); vn = [808, 132]; }  // senza dati: luce uguale dappertutto
    const t = new THREE.Data3DTexture(v, k.n[0], k.n[1], QUOTE); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    const w = new THREE.DataTexture(viste, vn[0], vn[1], THREE.RGBFormat, THREE.UnsignedInt5999Type); w.minFilter = w.magFilter = THREE.LinearFilter; w.generateMipmaps = false; w.needsUpdate = true;
    u.lSonde = { value: t }; u.lSondeN = { value: new THREE.Vector3(k.n[0], k.n[1], QUOTE) }; u.lSondeY = { value: new THREE.Vector2(...k.y) }; u.lViste = { value: w }; u.lVisteN = { value: new THREE.Vector2(...vn) }; this.sonde = { v, n: k.n, y: k.y };
  }

  async textures() {
    if (!this.dati) return; const lato = this.motore.q.texture < 1024 ? 1024 : 4096;
    await Promise.all(Object.values(this.stanze).flatMap(s => [['l0', 'lT0', true], ['l1', 'lT1', true], ['m', 'lTM', false]].map(async ([k, n, colore]) => { if (s.dati[k]) s.u[n].value = await caricaTexture(`${this.dir}${s.id}_${k}.webp`, { colore, ripeti: false, mip: false, lato }); })));
  }

  // ---- materiali
  _prepara(m, tipo, uniforms) {
    if (this.materiali.has(m)) return m; this.materiali.add(m); m.userData.luce = tipo; this._scelte(m); const u = { ...this.u, lVero: { value: m.userData.vero || 1 }, ...uniforms };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', `#include <uv_pars_vertex>\n#ifdef L_FERMO\n${VERTICE}\n#endif`).replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef L_FERMO\nvLuce = uv1; vLuce0 = lVertice(luce0); vLuce1 = lVertice(luce1);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${COMUNE}\n#ifdef L_SPECCHIO\n${GLSL_RIFLESSO}\n#endif\n#ifdef L_FERMO\n${PARI_FERMO}\n#else\n${PARI_MOBILE}\n#endif`)
        .replace('#include <lights_fragment_maps>', `#ifdef L_FERMO\n${FERMO}\n#else\n${MOBILE}\n#endif`)
        // ruvidezza, metallo e ombra di contatto stanno nella stessa texture: si legge una volta sola
        .replace('#include <metalnessmap_fragment>', '#ifdef L_ORM\nfloat metalnessFactor = metalness * texelRoughness.b;\n#else\n#include <metalnessmap_fragment>\n#endif').replace('#include <aomap_fragment>', `#ifdef L_ORM\n${THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )', 'texelRoughness')}\n#else\n#include <aomap_fragment>\n#endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef L_TINTE\nroughnessFactor *= vColor.a * 2.;\n#endif')
        // nello specchio del pavimento le lampade hanno la forza vera della loro luce (il vetro visto da vicino e' piu' scuro: basta a farlo bianco) e l'alfa e' l'altezza da terra
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef OPAQUE\nif (lSemplice > .5) totalEmissiveRadiance *= lVero;\n#endif')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef OPAQUE\nif (lSemplice > .5) gl_FragColor.a = max(((vec4(-vViewPosition, 1.) - viewMatrix[3]) * viewMatrix).y, 0.);\n#endif');
    };
    m.needsUpdate = true; return m;
  }
  _scelte(m) {
    const q = this.motore.nomeQualita, t = m.userData.luce, d = m.defines ||= {}, metti = (n, si) => { if (si) d[n] = ''; else delete d[n]; };
    metti('L_ORM', m.roughnessMap && m.aoMap === m.roughnessMap && m.metalnessMap === m.roughnessMap); metti('L_FERMO', t === 'fermo'); metti('L_ARMA', t === 'arma'); metti('L_BICUBICA', t === 'fermo' && q !== 'bassa'); metti('L_FINE', t !== 'fermo' && q !== 'bassa'); metti('L_SPECCHIO', t === 'fermo' && this.motore.q.riflesso > 0 && m.userData.pavimento); m.needsUpdate = true;
  }
  fermo(m, stanza) { return this._prepara(m, this.dati ? 'fermo' : 'mobile', (this.stanze[stanza] || Object.values(this.stanze).at(-1)).u); }
  mobile(m, { arma = false } = {}) { return this._prepara(m, arma ? 'arma' : 'mobile', {}); }
  // lampade, tubi: la luce che fanno segue il loro gruppo
  luminoso(m, stanza, gruppo = 0) { this.accesi.push({ m, s: this.stanze[stanza], g: gruppo, forza: m.emissiveIntensity }); return m; }

  // ---- luci vere: sempre nella scena, spente a intensita' 0
  lampade() {
    const T = REGOLE.torcia, F = REGOLE.vampata, q = this.motore.q, s = this.motore.scena, t = this.faro = new THREE.SpotLight(new THREE.Color(...T.colore), 0, T.portata, T.apertura * Math.PI / 180, .25, T.calo);
    t.castShadow = true; t.map = disegnoTorcia(); t.shadow.mapSize.set(q.ombre, q.ombre); t.shadow.camera.near = .25; t.shadow.camera.far = T.portata; t.shadow.bias = -.0006; t.shadow.normalBias = .02; t.shadow.radius = 2.2;
    this.eco = new THREE.PointLight(new THREE.Color(1, .9, .76), 0, 7, 2); this.lampo = new THREE.PointLight(new THREE.Color(...F.colore), 0, F.portata, 2); s.add(t, t.target, this.eco, this.lampo);
    this.accesa = false; this.vTorcia = 0; this.tLampo = 9; this.fLampo = 0; this.verso = null;
  }
  torcia(si) { this.accesa = si; }
  vampata(p, forza = 1) { this.lampo.position.set(...(p.isVector3 ? p.toArray() : p)); this.tLampo = 0; this.fLampo = forza * (.85 + Math.random() * .3); }

  // ---- corrente: parte dal generatore e corre per i corridoi, stanza dopo stanza
  corrente(si, { subito = false } = {}) {
    if (si === this.attiva) return; this.attiva = si; const o = this.dati?.generatore || [0, 0];
    for (const s of Object.values(this.stanze)) {
      const b = s.dati.scatola, dist = Math.hypot((b[0] + b[2]) / 2 - o[0], (b[1] + b[3]) / 2 - o[1]);
      s.neon.forEach((n, g) => { const attesa = subito ? 0 : .5 + dist / 8 + Math.random() * .5 + (g ? Math.random() * .7 : 0); if (si) n.accendi(attesa, 1); else if (s.dati.autonoma) n.accendi(attesa * .2, REGOLE.prima); else n.spegni(subito ? 0 : dist / 40 + Math.random() * .08); if (subito) { n.coda = []; n.caldo = 1; n.meta = si || s.dati.autonoma ? 1 : 0; n.v = n.meta * (n.livello ?? 1); } });
    }
  }
  livello(stanza) { const v = this.stanze[stanza]?.u.lStato.value; return v ? (v.y + v.z + v.w) / 3 : 0; }

  corpi(lista) {
    const u = this.u, c = this.motore.camera.position, l = lista.length > CORPI ? [...lista].sort((a, b) => Math.hypot(a[0] - c.x, a[2] - c.z) - Math.hypot(b[0] - c.x, b[2] - c.z)) : lista, n = Math.min(l.length, { bassa: 5, media: 8 }[this.motore.nomeQualita] || CORPI);
    for (let i = 0; i < n; i++) { const b = l[i]; u.lCorpiA.value[i].set(b[0], b[1], b[2], b[6]); u.lCorpiB.value[i].set(b[3], b[4], b[5], 0); } u.lCorpiN.value = n;
  }

  stanzaIn(x, z) { for (const s of Object.values(this.stanze)) { const b = s.dati.scatola; if (s.id !== 'fuori' && x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return s; } return this.stanze.fuori; }
  irradianza(x, y, z) {
    const s = this.stanzaIn(x, z), { v, n, y: [y0, dy] } = this.sonde, d = s.dati, b = d.scatola, p = d.posto, k = (t, m) => { const c = Math.min(Math.max(t, 0), 1) * (m - 1), i = Math.min(Math.floor(c), m - 2); return [i, c - i]; };
    const [i, fx] = k((x - b[0]) / (b[2] - b[0]), p[2]), [j, fz] = k((z - b[1]) / (b[3] - b[1]), p[3]), [h, fy] = k((y - y0) / dy / 3, 4), S = s.u.lStato.value, r = [0, 0, 0];
    for (let q = 0; q < 8; q++) {
      const a = q & 1, c = q >> 1 & 1, e = q >> 2, w = (a ? fx : 1 - fx) * (c ? fz : 1 - fz) * (e ? fy : 1 - fy), o = banco => ((banco * 4 + h + e) * n[1] + p[1] + j + c) * n[0] + p[0] + i + a, A = o(0) * 4, B = o(1) * 4, C = o(2) * 4, f = S.y + mezzo(v[B + 3]) * (S.z - S.y) + mezzo(v[C + 3]) * (S.w - S.y);
      for (let t = 0; t < 3; t++) r[t] += w * (mezzo(v[A + t]) * S.x + mezzo(v[C + t]) * f);
    }
    return r;
  }

  aggiorna(dt, camera = this.motore.camera) {
    dt = Math.min(dt, .1); this.tempo += dt; if (this.qualita !== this.motore.nomeQualita) { this.qualita = this.motore.nomeQualita; const o = this.motore.q.ombre; this.faro.shadow.mapSize.set(o, o); this.faro.shadow.map?.dispose(); this.faro.shadow.map = null; for (const m of this.materiali) this._scelte(m); }
    for (const s of Object.values(this.stanze)) {
      const st = s.u.lStato.value; s.neon.forEach((n, g) => { const prima = n.v > .35, v = n.passo(dt); st.setComponent(g + 1, v * (1 + .012 * Math.sin(this.tempo * 9.1 + g * 2 + s.indice))); if (prima !== n.v > .35) this.alSfarfallio?.({ stanza: s.id, gruppo: g, acceso: !prima }); });
    }
    for (const a of this.accesi) a.m.emissiveIntensity = a.forza * a.s.u.lStato.value.getComponent(a.g + 1);
    camera.updateMatrixWorld(); this.u.lArma.value.copy(camera.matrixWorld); this._torcia(dt, camera); this._vampata(dt);
    const { faro: f, lampo: l } = this; this.u.lFaroP.value.set(...f.position, f.intensity); this.u.lFaroD.value.set(..._d, Math.tan(f.angle)); this.u.lLampoP.value.set(...l.position, l.intensity);
  }

  _torcia(dt, camera) {
    const T = REGOLE.torcia, f = this.faro; this.vTorcia += ((this.accesa ? 1 : 0) - this.vTorcia) * (1 - Math.exp(-dt / .02)); f.shadow.autoUpdate = this.vTorcia > .01; f.intensity = f.shadow.autoUpdate ? T.forza * this.vTorcia : 0;
    _q.setFromRotationMatrix(camera.matrixWorld); this.verso ||= _q.clone(); this.verso.slerp(_q, 1 - Math.exp(-dt / T.ritardo));  // la mano segue lo sguardo con un attimo di ritardo
    f.position.fromArray(T.spalla).applyMatrix4(camera.matrixWorld); _d.set(-T.spalla[0] / 7, -T.spalla[1] / 7 - .01, -1).normalize().applyQuaternion(this.verso); f.target.position.copy(f.position).add(_d); f.target.updateMatrixWorld();
    if (!f.intensity) { this.eco.intensity = this.u.lEco.value.w = 0; return; }
    let d = this.mira?.(f.position, _d); if (!(d > 0)) { const b = this.stanzaIn(f.position.x, f.position.z).dati, s = b.scatola, k = (p, v, lo, hi) => v > 1e-4 ? (hi - p) / v : v < -1e-4 ? (lo - p) / v : 99; d = Math.min(k(f.position.x, _d.x, s[0], s[2]), k(f.position.y, _d.y, 0, b.h), k(f.position.z, _d.z, s[1], s[3])); }
    d = Math.min(Math.max(d, .2), T.portata); this.eco.position.copy(f.position).addScaledVector(_d, Math.max(d - Math.min(.45 * d, 1.1), .1)); this.eco.intensity = T.rimbalzo * this.vTorcia * (1 - d / T.portata) ** 2;
    _p.copy(this.eco.position).sub(f.position); const e = this.eco.intensity / Math.max(_p.lengthSq(), .3); this.u.lEco.value.set(..._p.normalize(), e);
  }
  _vampata(dt) { const F = REGOLE.vampata; this.tLampo += dt; const k = Math.max(0, 1 - this.tLampo / F.durata); this.lampo.intensity = F.forza * this.fLampo * k * k; }  // sulle braccia la fa src/arma/vampata.js

  // ---- ospedale: legge la geometria esportata, la unisce per stanza e materiale e le da' la luce
  // `aParte`: { nome: [x, z, materiali?] } arredi che si possono far sparire (restano in `aParte[nome].visible`) senza rifare la stanza; `materiali`: nome dei materiali che ha solo lui, per i pezzi fusi con la stanza.
  async costruisci({ aParte = {} } = {}) {
    const m = this.dati, w = new Mondo(this); if (!m) return w;
    const [mats, modelli, vertici, ...geo] = await Promise.all([Promise.all(m.materiali.map(d => creaMateriale(d, this.dir))), leggiPacco(this.dir + m.modelli), Promise.all(m.ordine.map(id => m.stanze[id].v ? leggiVertici(`${this.dir}${id}_v.webp`, m.stanze[id].v) : null)), ...m.ordine.map(id => m.stanze[id].geo ? leggiPacco(this.dir + m.stanze[id].geo) : null)]);
    m.ordine.forEach((id, i) => {
      const g = w.stanze[id] = new THREE.Group(), d = m.stanze[id], per = new Map(), soli = new Map(), maglie = w.maglie[id] = [], aggiungi = (l, k, x) => l.has(k) ? l.get(k).push(x) : l.set(k, [x]); g.name = id; w.gruppo.add(g);
      const monta = (per, g, nome) => {
        const fini = new THREE.Group(), sagoma = []; g.add(fini); this.riflesso.nascondi.add(fini);
        for (const [k, l] of per) {
          const [im, gr, dec] = k.split('|'), base = mats[im], o = new THREE.Mesh(unisci(l, d.lato, vertici[i]), base.clone()), mt = o.material; maglie.push(o.geometry); mt.userData = { ...base.userData, pavimento: l.some(x => x.p.pav), vero: Math.max(...l.map(x => x.p.sp || 1)) }; tinti(mt, o.geometry); o.name = `${nome}_${base.name}`; o.matrixAutoUpdate = false; o.receiveShadow = true;
          if (gr === '') this.fermo(mt, id); else this.luminoso(this.mobile(mt), id, +gr);  // il vetro di una lampada non ha la sua carta della luce: usa le sonde
          if (base.transparent) o.renderOrder = dec ? 1 : 2; const acceso = base.emissive.getHex() > 0; (acceso ? g : fini).add(o); if (!base.transparent && !acceso) sagoma.push([o.geometry, base.userData.def.media]);
        }
        if (sagoma.length) g.add(this.sagoma(sagoma, id));
      };
      for (const p of geo[i]?.pezzi || []) { const solo = Object.keys(aParte).find(n => aParte[n][2]?.test(mats[p.m].name)); if (solo && !soli.has(solo)) soli.set(solo, new Map()); aggiungi(solo ? soli.get(solo) : per, `${p.m}|${p.g ?? ''}|${p.dec ?? ''}`, { p }); }
      for (const [k, M, x, y, giro, gr, base] of d.copie || []) {
        const solo = Object.keys(aParte).find(n => Math.hypot(aParte[n][0] - M[3], aParte[n][1] - M[11]) < .01); if (solo && !soli.has(solo)) soli.set(solo, new Map());
        for (const p of modelli.modelli[k]) aggiungi(solo ? soli.get(solo) : per, `${p.m}|${p.acc ? gr : ''}|`, { p, M, x, y, giro, base });
      }
      monta(per, g, id); for (const [n, l] of soli) { const x = w.aParte[n] = new THREE.Group(); x.name = n; g.add(x); monta(l, x, n); }
    });
    for (const o of m.mobili || []) {  // ante e assi: ogni gruppo ha l'origine sul suo perno
      const x = new THREE.Group(); x.name = o.n; x.position.fromArray(o.p); x.quaternion.fromArray(o.r); x.userData = { ...o.e, stanza: o.s }; (w.mobili[o.e.apertura || o.n] ||= []).push(x); w.gruppo.add(x);
      for (const [k, M] of o.parti) for (const p of modelli.modelli[k]) w.parte(p.m, mats[p.m], x, p, M);
    }
    for (const l of Object.values(w.mobili)) l.sort((a, b) => (a.userData.indice ?? 0) - (b.userData.indice ?? 0));
    for (const p of m.passaggi || []) { w.passaggi[p.id] = p; for (const id of p.tra) (w.porte[id] ||= []).push(p); }
    w.chiudi(); return w;
  }

  // Una maglia sola con tutto l'opaco di una stanza, con pochi triangoli e nelle tinte medie: fa ombra alla torcia e si specchia nel pavimento. Nella scena non si disegna.
  sagoma(parti, id) {
    const usati = parti.map(([g]) => { const x = g.userData.indici[2].array, n = new Int32Array(g.attributes.position.count).fill(-1); let c = 0; for (const k of x) if (n[k] < 0) n[k] = c++; return [x, n, c]; }), nv = usati.reduce((a, u) => a + u[2], 0), ni = usati.reduce((a, u) => a + u[0].length, 0);
    const D = { position: [Float32Array, 3], normal: [Int8Array, 4, true], uv1: [Float32Array, 2], tinta: [Uint8Array, 4, true], luce0: [Uint8Array, 4, true], luce1: [Uint8Array, 4, true] }, g = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const n in D) { const [T, c, norma] = D[n]; g.setAttribute(n, new THREE.BufferAttribute(new T(nv * c), c, !!norma)); }
    parti.forEach(([p, media], q) => {
      const [x, nuovo, c] = usati[q], col = p.attributes.color?.array, T = g.attributes.tinta.array;
      nuovo.forEach((k, i) => {
        if (k < 0) return; for (const n of ['position', 'normal', 'uv1', 'luce0', 'luce1']) { const da = p.attributes[n]; if (da) for (let j = 0, t = da.itemSize; j < t; j++) g.attributes[n].array[(a + k) * t + j] = da.array[i * t + j]; }
        for (let j = 0; j < 3; j++) T[(a + k) * 4 + j] = Math.min(255, 255 * Math.sqrt(media[j] * (col ? col[i * 4 + j] / 255 : 1)) + .5);
      });
      for (let i = 0; i < x.length; i++) I[b + i] = nuovo[x[i]] + a; a += c; b += x.length;
    });
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...SAGOMA, uniforms: { ...this.u, ...this.stanze[id].u } })), si = () => { g.drawRange.count = Infinity; }; o.name = 'sagoma_' + id; o.castShadow = true; o.matrixAutoUpdate = false;
    o.onBeforeRender = () => { if (!this.riflesso.attivo) g.drawRange.count = -1; }; o.onAfterRender = o.onBeforeShadow = si; return o;
  }
}

// L'ospedale nella scena. `gruppo` va aggiunto a motore.scena; `mobili[apertura]` = ante o assi (Object3D: si muovono con position, quaternion, visible);
// `mostra(camera)` a ogni fotogramma: disegna solo le stanze che si vedono, passando di porta in porta; `chiusa(apertura)` → true se l'anta copre tutto il vano.
class Mondo {
  constructor(luci) { this.luci = luci; this.gruppo = new THREE.Group(); this.gruppo.name = 'ospedale'; this.stanze = {}; this.mobili = {}; this.passaggi = {}; this.porte = {}; this.maglie = {}; this.aParte = {}; this.visibili = new Set(); this.chiusa = null; this.lotti = new Map(); }
  // le parti mobili dello stesso materiale si disegnano tutte insieme
  parte(im, base, x, p, M) { if (!this.lotti.has(im)) this.lotti.set(im, { base, l: [], g: new Map() }); const q = this.lotti.get(im); if (!q.g.has(p)) q.g.set(p, geometria(p)); q.l.push({ x, p, M: new THREE.Matrix4().set(...M, 0, 0, 0, 1), ora: new THREE.Matrix4().makeScale(0, 0, 0), vis: true }); }
  chiudi() {
    for (const q of this.lotti.values()) {
      const G = [...q.g.values()], mt = q.base.clone(); mt.userData = { ...q.base.userData }; if (G.some(g => g.attributes.color)) for (const g of G) if (!g.attributes.color) tinta(g); tinti(mt, G[0]); const b = q.b = new THREE.BatchedMesh(q.l.length, G.reduce((a, g) => a + g.attributes.position.count, 0), G.reduce((a, g) => a + g.index.count, 0), this.luci.mobile(mt)), id = new Map([...q.g].map(([p, g]) => [p, b.addGeometry(g)]));
      for (const e of q.l) e.id = b.addInstance(id.get(e.p)); b.frustumCulled = false; b.castShadow = b.receiveShadow = true; b.name = 'mobili_' + q.base.name; this.gruppo.add(b); for (const g of G) g.dispose();
    }
    this.luci.motore.primaDellaScena.unshift(() => this.sincronizza()); this.sincronizza();
  }
  sincronizza() {
    for (const q of this.lotti.values()) for (const e of q.l) {
      const x = e.x, p = this.passaggi[x.userData.apertura], v = x.visible && (!p || !this.visibili.size || p.tra.some(r => this.visibili.has(r))); if (v !== e.vis) q.b.setVisibleAt(e.id, e.vis = v); if (!v) continue;
      x.updateWorldMatrix(true, false); if (!x.matrixWorld.equals(e.ora)) { e.ora.copy(x.matrixWorld); q.b.setMatrixAt(e.id, _m.multiplyMatrices(e.ora, e.M)); }
    }
  }
  mostra(camera) {
    const V = this.visibili, qui = this.luci.stanzaIn(camera.position.x, camera.position.z)?.id; V.clear(); camera.updateMatrixWorld(); _m.multiplyMatrices(camera.projectionMatrix, _m2.copy(camera.matrixWorld).invert());
    const riquadro = (p, r, su) => {  // rettangolo dello schermo coperto dal vano, dentro r; su = -1: come si vede specchiato nel pavimento
      const lungo = p.asse === 'x', o = camera.position, da = lungo ? o.x - p.x : o.z - p.z, davanti = lungo ? o.z - p.z : o.x - p.x; if (Math.abs(davanti) < .3 && Math.abs(da) < p.l / 2 + .3) return r;  // si sta passando la porta
      for (let i = 0; i < 4; i++) { const t = (i === 1 || i === 2 ? .5 : -.5) * p.l; _vano[i].set(p.x + (lungo ? t : 0), (p.d + (i > 1 ? p.h : 0)) * su, p.z + (lungo ? 0 : t), 1).applyMatrix4(_m); }
      let a = 9, b = 9, c = -9, d = -9; const conta = v => { a = Math.min(a, v.x / v.w); c = Math.max(c, v.x / v.w); b = Math.min(b, v.y / v.w); d = Math.max(d, v.y / v.w); };
      for (let i = 0; i < 4; i++) { const A = _vano[i], B = _vano[i + 1 & 3]; if (A.w > .05) conta(A); if (A.w > .05 !== B.w > .05) conta(_4.copy(A).lerp(B, (.05 - A.w) / (B.w - A.w))); }  // la parte dietro l'occhio si taglia
      const q = [Math.max(a, r[0]), Math.max(b, r[1]), Math.min(c, r[2]), Math.min(d, r[3])]; return q[0] < q[2] && q[1] < q[3] ? q : null;
    };
    const giro = (id, r, su, fatti) => { V.add(id); if (id !== 'fuori' && fatti.length < 7) for (const p of this.porte[id] || []) { if (fatti.includes(p) || this.chiusa?.(p.id)) continue; const q = riquadro(p, r, su); if (q) giro(p.tra[0] === id ? p.tra[1] : p.tra[0], q, su, [...fatti, p]); } };
    if (!qui || qui === 'fuori') for (const id in this.stanze) V.add(id); else { giro(qui, [-1, -1, 1, 1], 1, []); if (this.luci.motore.q.riflesso) giro(qui, [-1, -1, 1, 1], -1, []); }
    // la stanza dove si e' (e quelle a un passo) con tutti i triangoli, le altre con la versione leggera: si scosta di 5 mm al massimo
    const p = camera.position, alta = this.luci.motore.nomeQualita === 'alta';
    for (const id in this.stanze) {
      this.stanze[id].visible = V.has(id); const s = this.luci.stanze[id].dati.scatola, vicina = alta && Math.hypot(Math.max(s[0] - p.x, 0, p.x - s[2]), Math.max(s[1] - p.z, 0, p.z - s[3])) < 1.2;
      for (const g of this.maglie[id]) g.index = g.userData.indici[vicina ? 0 : 1];
    }
  }
}

// colore dei vertici: tinta per sporco e, nell'alfa, mezza ruvidezza (materiali con le stesse texture uniti in uno, vedi famiglie() in cuoci.py)
const tinta = (g, col) => g.setAttribute('color', new THREE.BufferAttribute(col || bianchi(g.attributes.position.count), 4, true));
const bianchi = n => { const c = new Uint8Array(n * 4).fill(255); for (let i = 3; i < n * 4; i += 4) c[i] = 128; return c; };
const tinti = (m, g) => { if (g.attributes.color) { m.vertexColors = true; (m.defines ||= {}).L_TINTE = ''; } return m; };

// File con la descrizione in JSON e tutti i numeri in un blocco compresso (scrivi_pacco() in cuoci.py)
const TIPI = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, u4: Uint32Array };
async function leggiPacco(url) {
  const r = await prendi(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const j = await r.json(), b = new Uint8Array(await new Response(new Blob([daBase64(j.b)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); delete j.b;
  const tabella = ([da, n, tipo, c, modo]) => {
    const x = new TIPI[tipo](n * c), u = new Uint8Array(x.buffer), w = c * x.BYTES_PER_ELEMENT; for (let k = 0; k < w; k++) for (let i = 0, q = da + k * n; i < n; i++) u[i * w + k] = b[q + i];
    if (modo === 1) for (let i = c; i < x.length; i++) x[i] += x[i - c]; if (modo === 2) for (let i = 0; i < x.length; i++) x[i] = (i && x[i - 1]) + (x[i] >>> 1 ^ -(x[i] & 1)); return x;
  }, giro = v => { if (v && typeof v === 'object') for (const k in v) v[k] = v[k]?.$ ? tabella(v[k].$) : giro(v[k]); return v; };
  return giro(j);
}
const apri = (d, c) => { const a = new Float32Array(d.b.length); for (let i = 0; i < a.length; i++) a[i] = d.o[i % c] + d.s[i % c] * d.b[i]; return a; }, quattro = n => { const a = new Int8Array(n.length / 3 * 4); for (let i = 0; i < n.length; i++) a[Math.floor(i / 3) * 4 + i % 3] = n[i]; return a; };
function geometria(p) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(apri(p.pos, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(quattro(p.nor), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(apri(p.uv, 2), 2)); if (p.col) tinta(g, p.col);
  g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

// Luce dei vertici di una stanza: otto fogli grigi uno sull'altro (L0: quanta, rosso, blu; L1: uguale; quote dei gruppi 1 e 2), ogni 64 vertici un quadretto di 8x8 a serpentina (quadretti() in cuoci.py)
async function leggiVertici(url, n) {
  const b = await createImageBitmap(await (await prendi(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close();
  const d = x.getImageData(0, 0, c.width, c.height).data, luce0 = new Uint8Array(n * 4), luce1 = new Uint8Array(n * 4), foglio = Math.ceil(n / 4096) * 8 * c.width * 4; if (foglio * 3 === d.length) return vecchi(d, foglio, n, c.width);
  for (let i = 0; i < n; i++) { const k = posto(i, c.width); for (let j = 0; j < 3; j++) { luce0[i * 4 + j] = d[k + j * foglio]; luce1[i * 4 + j] = d[k + (3 + j) * foglio]; } luce0[i * 4 + 3] = d[k + 6 * foglio]; luce1[i * 4 + 3] = d[k + 7 * foglio]; }
  return { luce0, luce1 };
}
const posto = (i, w) => { const q = i >> 6, r = i >> 3 & 7; return (((q >> 6) * 8 + r) * w + (q & 63) * 8 + (r & 1 ? 7 - (i & 7) : i & 7)) * 4; };
function vecchi(d, foglio, n, w) {  // TEMPORANEO: esportazioni fatte prima delle 17:10 del 31/12 (tre fogli a colori)
  const luce0 = new Uint8Array(n * 4), luce1 = new Uint8Array(n * 4), giu = v => { v /= 255; v = v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return v * .2 / (1 - .8 * v); }, su = x => { x /= .2 + .8 * x; return 255 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055); };
  for (let i = 0; i < n; i++) { const k = posto(i, w); [luce0, luce1].forEach((l, q) => { const c = [0, 1, 2].map(j => giu(d[k + q * foglio + j])), s = c[0] + c[1] + c[2]; l[i * 4] = su(s / 3); l[i * 4 + 1] = s ? 255 * c[0] / s : 85; l[i * 4 + 2] = s ? 255 * c[2] / s : 85; l[i * 4 + 3] = d[k + 2 * foglio + q]; }); }
  return { luce0, luce1 };
}

// Unisce pezzi e copie dello stesso materiale in una maglia sola, in coordinate del mondo. `uv1` delle copie = posto sulla carta della stanza (-1: la luce sta nei vertici, luce0 e luce1);
// userData.indici = triangoli in tre versioni: pieni, leggeri, per ombre e specchio
function unisci(l, lato, luce) {
  const X = l.map(({ p }) => [p.idx, p.idb || p.idx, p.ids || p.idx]), nv = l.reduce((a, x) => a + x.p.v, 0), g = new THREE.BufferGeometry(), I = [0, 1, 2].map(k => { const n = X.reduce((a, x) => a + x[k].length, 0); return nv > 65535 ? new Uint32Array(n) : new Uint16Array(n); }), b = [0, 0, 0];
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), U1 = new Float32Array(nv * 2), C = l.some(x => x.p.col) && bianchi(nv), L = luce && l.some(x => x.p.vl) && [new Uint8Array(nv * 4), new Uint8Array(nv * 4)]; let a = 0;
  l.forEach((x, k) => {
    const p = apri(x.p.pos, 3), n = quattro(x.p.nor), w = x.p.uv1 && apri(x.p.uv1, 2), c = x.p.v, M = x.M, v = x.p.vl;
    if (M) for (let i = 0; i < c; i++) {
      const e = p[i * 3], f = p[i * 3 + 1], h = p[i * 3 + 2], r = n[i * 4], s = n[i * 4 + 1], t = n[i * 4 + 2]; let q = [0, 0, 0]; for (let j = 0; j < 3; j++) { P[(a + i) * 3 + j] = M[j * 4] * e + M[j * 4 + 1] * f + M[j * 4 + 2] * h + M[j * 4 + 3]; q[j] = M[j * 4] * r + M[j * 4 + 1] * s + M[j * 4 + 2] * t; }
      const z = 127 / (Math.hypot(...q) || 1); for (let j = 0; j < 3; j++) N[(a + i) * 4 + j] = Math.round(q[j] * z);
      if (w) { const o = w[i * 2], v = w[i * 2 + 1]; U1[(a + i) * 2] = (x.x + (x.giro ? v : o)) / lato[0]; U1[(a + i) * 2 + 1] = 1 - (x.y + (x.giro ? o : v)) / lato[1]; }
    } else { P.set(p, a * 3); N.set(n, a * 4); if (w) U1.set(w, a * 2); }
    if (L && v) {
      for (let i = 0; i < c; i++) if (v[i]) { const da = ((x.base || 0) + v[i] - 1) * 4, qui = (a + i) * 4; U1[(a + i) * 2] = U1[(a + i) * 2 + 1] = -1; for (let j = 0; j < 4; j++) { L[0][qui + j] = luce.luce0[da + j]; L[1][qui + j] = luce.luce1[da + j]; } }
    }
    U.set(apri(x.p.uv, 2), a * 2); if (x.p.col) C.set(x.p.col, a * 4); X[k].forEach((ix, q) => { for (let i = 0; i < ix.length; i++) I[q][b[q] + i] = ix[i] + a; b[q] += ix.length; }); a += c;
  });
  for (const [n, A, c, norma] of [['position', P, 3], ['normal', N, 4, true], ['uv', U, 2], ['uv1', U1, 2], ...C ? [['color', C, 4, true]] : [], ...L ? [['luce0', L[0], 4, true], ['luce1', L[1], 4, true]] : []]) g.setAttribute(n, new THREE.BufferAttribute(A, c, !!norma));
  g.userData.indici = I.map(x => new THREE.BufferAttribute(x, 1)); g.setIndex(g.userData.indici[0]); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
