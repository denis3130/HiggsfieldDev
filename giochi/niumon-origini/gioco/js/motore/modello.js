// Le sculture (modelli/*.json + i loro fogli dipinti) e il modo di vederle: pelle, stoffa, pelo vero a strati, occhi vivi, bocche, fiamme, contorni.
// Ogni Figura e' una superficie sola mossa dalle sue ossa; gli occhi e la bocca sono disegnati dalla scheda video e cambiano espressione senza scatti.
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, b64, leggiJson, leggiTex, U } from './comune.js';

export const QUALITA = { lato: 1, tetto: 4096, strati: 10, contorno: true, peloVista: 15 };   // le decide il livello di qualita' (gioco.js)
const NOSSA = 48, NTOP = 3;
export const PEZZI = `
uniform sampler2D tCol, tNor; uniform float uDissolvi, uLampoM; uniform vec3 uTinta, uLampoC; uniform vec4 uOrlo;
// la direzione della superficie: il rilievo del foglio messo sopra la forma
vec3 rilievo(vec3 n, vec3 p, vec2 uv, vec2 q) { vec3 a = dFdx(p), b = dFdy(p); vec2 s = dFdx(uv), t = dFdy(uv); float d = s.x * t.y - t.x * s.y; vec3 T = (a * t.y - b * s.y) * sign(d); T -= n * dot(n, T); float l = length(T); if (l < 1e-9) return n; T /= l; vec3 B = (b * s.x - a * t.x) * sign(d); B -= n * dot(n, B) + T * dot(T, B); B = normalize(B + n * 1e-9); q = q * 2.0 - 1.0; return normalize(T * q.x + B * q.y + n * sqrt(max(0.02, 1.0 - dot(q, q)))); }
// luce morbida da disegno: un passaggio netto ma sfumato fra luce e ombra, colore che si scalda sul confine, riflessi solo dove serve
vec3 luceViva(vec3 c, vec3 n, vec3 ng, vec3 p, float l, float ao, float gl, float ss) {
  vec3 v = normalize(uOcchio - p); float L = mix(dot(n, uSole), dot(ng, uSole), 0.45), nv = max(dot(n, v), 0.0), r = smoothstep(-0.16, 0.42, L + (ao - 0.8) * 0.25) * l, conf = r * (1.0 - r) * 4.0 * step(-0.2, L);
  vec3 a = (ambiente(n) + uLuce * 0.035) * mix(0.58, 1.12, ao), o = c * (a + uLuce * r * mix(0.80, 1.05, smoothstep(0.2, 1.0, L)) * mix(ao, 1.0, 0.55) + lampade(p, n) * ao + uRiempi * ((0.30 + 0.70 * nv) * (1.0 - r) * ao));   // uRiempi: il pannello chiaro del cinema, davanti a chi e' in controluce
  o += c * vec3(1.0, 0.42, 0.24) * uLuce * conf * ss * 0.16 + c * c * vec3(1.15, 0.85, 0.6) * uLuce * l * ss * 0.30 * pow(max(dot(-v, uSole), 0.0), 2.0) * (1.0 - nv);
  vec3 h = normalize(v + uSole); float e = mix(6.0, 160.0, gl * gl), sp = pow(max(dot(n, h), 0.0), e) * gl * (0.25 + 1.5 * gl * gl); o += uLuce * l * sp * mix(c * 1.6 + 0.04, vec3(1.0), smoothstep(0.5, 0.9, gl)) * step(0.0, L); vec3 rf = reflect(-v, n); o += mix(uSuolo, uCielo, smoothstep(-0.3, 0.6, rf.y)) * (gl * gl * (0.025 + 0.42 * pow(1.0 - nv, 5.0)) * ao);
  float f = pow(1.0 - max(dot(ng, v), 0.0), 3.2); o += (c * 0.75 + 0.05) * (uLuce * l * f * smoothstep(-0.35, 0.65, dot(ng, uSole)) * 0.75 + uCielo * f * 0.42 * ao); return o; }
vec3 effetti(vec3 c, vec3 n, vec3 p, float buco) { c *= uTinta; if (uOrlo.a > 0.0) c = mix(c, uOrlo.rgb * 1.6, uOrlo.a * smoothstep(0.45, 0.85, 1.0 - max(0.0, dot(normalize(uOcchio - p), n)))); c = mix(c, uLampoC * 1.5, uLampoM); if (uDissolvi > 0.0) c += vec3(0.55, 1.1, 1.5) * 2.2 * smoothstep(0.09, 0.0, buco); return c; }
float bucato(vec3 v) { return uDissolvi <= 0.0 ? 1.0 : rum(v.xy * 0.62 + v.z * 0.37).g * 0.75 + rum(v.zy * 1.9 + 0.3).r * 0.25 - uDissolvi * 1.08 + 0.02; }
`;
const VERT = `
in vec4 position; in vec4 normal; in vec4 si; in vec4 sw; in vec4 k; in vec2 uv; uniform vec4 uOssa[NOSSA * 3]; uniform vec3 uMin, uDim; uniform float uOnda; uniform vec3 uScia;
#ifdef MANTO
in vec4 verso; uniform float uPelo, uStrati; out float vH;
#endif
out vec3 vV, vN, vP; out vec2 vUv; out vec4 vK;
void main() {
  vec3 b = uMin + position.xyz * uDim, p = vec3(0.0), n = vec3(0.0), c = vec3(0.0); vV = b; vK = k; vUv = uv; float o = k.z * uOnda;
  if (o > 0.004) b += o * vec3(sin(uTempo * 6.3 + b.y * 11.0 + b.x * 4.0) * 0.030, sin(uTempo * 8.1 + b.x * 13.0) * 0.016, cos(uTempo * 5.4 + b.y * 9.0) * 0.030);
  #ifdef MANTO
  vec3 ve = verso.xyz;
  #else
  vec3 ve = vec3(0.0);
  #endif
  for (int i = 0; i < 4; i++) { float w = sw[i]; if (w <= 0.0) continue; int q = int(si[i] + 0.5) * 3; vec4 a = uOssa[q], e = uOssa[q + 1], d = uOssa[q + 2]; p += w * vec3(dot(a.xyz, b) + a.w, dot(e.xyz, b) + e.w, dot(d.xyz, b) + d.w); n += w * vec3(dot(a.xyz, normal.xyz), dot(e.xyz, normal.xyz), dot(d.xyz, normal.xyz)); c += w * vec3(dot(a.xyz, ve), dot(e.xyz, ve), dot(d.xyz, ve)); }
  n = normalize(n); p += uScia * o * 0.6;
  #ifdef MANTO
  vH = (float(gl_InstanceID) + 1.0) / uStrati; float L = k.x * uPelo; vec3 g = normalize(n * (1.15 - 0.55 * vH) + c * (0.35 + 0.85 * vH) + (uScia * 0.9 + folata(p) * 0.20 + vec3(0.0, -0.12, 0.0)) * vH); p += g * L * vH;
  #endif
  #ifdef CONTORNO
  p += n * k.w * (1.0 - 0.85 * k.x) * clamp(length(p - uOcchio) * 0.00125, 0.0011, 0.0085);
  #endif
  vN = n; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const OCCHI = `
uniform vec4 uTop[${NTOP * 4}]; uniform vec4 uEspr, uSguardo, uBocca, uForma, uForma2; uniform vec3 uOc[8]; uniform float uOcLuce;
float lid(float x, float a, float h, float r) { float b = max(0.0, 1.0 - x * x), su = pow(b, 0.40) * (0.97 + 0.07 * x), ch = mix(-0.34 + 0.34 * x * x + 0.05 * x, 0.34 - 0.86 * x * x, h); return min(mix(ch, su, a), mix(9.0, 0.02 + 0.62 * x, r)); }
float lidG(float x, float a, float h, float r) { float b = max(0.0, 1.0 - x * x), gi = -pow(b, 0.52) * 0.95, ch = mix(-0.34 + 0.34 * x * x + 0.05 * x, 0.34 - 0.86 * x * x, h); return mix(ch, gi + r * 0.10, a); }
// un occhio: q va da -1 a 1; torna quanto copre la pelle. Sotto le palpebre l'iride ha profondita' e i riflessi restano sulla lacrima
float occhio(inout vec3 c, inout vec3 n, inout float gl, inout float lu, vec2 q, float lato, vec3 p) {
  float aa = max(length(vec2(dFdx(q.y), dFdy(q.y))), 0.004), x = q.x * lato, a = uEspr.x, h = uEspr.y, r = uEspr.z, dl = uEspr.w, cop = 0.0; vec3 K = uOc[0];
  if (uForma2.x > 0.0) { float bx = clamp(x, -1.1, 1.25), by = 1.42 + uForma2.y + 0.20 - 0.24 * (bx - 0.15) * (bx - 0.15) + r * (0.34 * bx - 0.24) + dl * (-0.32 * bx + 0.08) + h * 0.16 - (1.0 - a) * 0.10 * (1.0 - h), sp = uForma2.x * (1.0 - 0.55 * smoothstep(-0.2, 1.25, x)) * smoothstep(-1.12, -0.85, x) * smoothstep(1.28, 1.0, x); float m = smoothstep(aa, -aa, abs(q.y - by) - sp); c = mix(c, uOc[6], m); }
  if (abs(q.x) > 1.32 || abs(q.y) > 1.3) return 0.0;
  if (dl > 0.5) { float d = abs(abs(q.y + 0.05) - max(x + 0.62, 0.0) * 0.52) / 1.13, m = smoothstep(aa, -aa, d - 0.105) * step(-0.80, x) * smoothstep(0.98, 0.90, x); c = mix(c, K, m); return m; }
  float X = clamp(x, -1.0, 1.0), su = lid(X, a, h, r), gi = min(lidG(X, a, h, r), su), s1 = (lid(X + 0.02, a, h, r) - su) * 50.0, g1 = (lidG(X + 0.02, a, h, r) - gi) * 50.0, dS = (su - q.y) / sqrt(1.0 + min(s1 * s1, 30.0)), dG = (q.y - gi) / sqrt(1.0 + min(g1 * g1, 30.0)), den = min(dS, dG), m = smoothstep(-aa, aa, den) * step(abs(x), 1.0);
  vec3 px = dFdx(p), py = dFdy(p); vec2 qx = dFdx(q), qy = dFdy(q); float D = qx.x * qy.y - qy.x * qx.y; D = abs(D) < 1e-9 ? 1e-9 : D; vec3 tx = normalize((px * qy.y - py * qx.y) / D), ty = normalize((py * qx.x - px * qy.x) / D), v = normalize(uOcchio - p); vec3 vt = vec3(dot(v, tx), dot(v, ty), max(dot(v, n), 0.35)); vec2 par = vt.xy / vt.z;
  if (m > 0.0) {
    vec2 ic = uSguardo.xy * vec2(0.26, 0.20) + vec2(-0.06 * lato, -0.03), iq = q - par * 0.13 - ic, pq = iq - (-par) * -0.05; float ri = length(iq * vec2(uForma2.z, 1.0)) / uForma.x, t = iq.y / uForma.x, an = atan(iq.y, iq.x), fib = 0.5 + 0.5 * sin(an * 21.0 + sin(an * 9.0) * 2.0);
    vec3 S = uOc[5] * mix(vec3(0.52, 0.55, 0.68), vec3(1.0), smoothstep(0.0, 0.55, dS)) * mix(0.80, 1.0, smoothstep(0.0, 0.25, dG)), I = mix(uOc[2], uOc[1], smoothstep(-0.25, 0.75, t)); I = mix(I, uOc[3], smoothstep(0.15, -0.85, t) * (0.72 + 0.28 * fib)); I *= 0.90 + 0.20 * fib * smoothstep(0.3, 0.8, ri); I += uOc[3] * 0.55 * smoothstep(0.34, 0.0, length(iq - vec2(0.0, -0.52 * uForma.x)) / uForma.x); I = mix(I, uOc[1] * 0.35, smoothstep(0.80, 0.97, ri));
    float rp = length(pq * vec2(uForma2.z * mix(1.0, 2.7, uForma.y), mix(1.0, 0.82, uForma.y))) / (uForma.x * 0.46 * uSguardo.z); I = mix(I, uOc[4], smoothstep(1.0 + aa * 3.0, 1.0 - aa * 3.0, rp)); vec3 e = mix(S, I, smoothstep(1.0 + aa * 1.4, 1.0 - aa * 1.4, ri)); e *= mix(0.55, 1.0, smoothstep(-0.02, 0.30, dS));
    float b1 = length((q - vec2(0.27, 0.40) - par * 0.05) / vec2(0.27, 0.30) * mat2(0.95, 0.3, -0.3, 0.95)), b2 = length((q - vec2(-0.36, -0.42) - par * 0.03) / vec2(0.13, 0.12)), br = max(smoothstep(1.0 + aa * 4.0, 1.0 - aa * 4.0, b1), smoothstep(1.0 + aa * 6.0, 1.0 - aa * 6.0, b2) * 0.85) * uSguardo.w; e = mix(e, vec3(1.0), br);
    c = mix(c, e, m); lu = mix(lu, max(br * 0.95, 0.16 + uOcLuce * smoothstep(1.0, 0.9, ri)), m); gl = mix(gl, 1.0, m); n = normalize(mix(n, normalize(n + (tx * q.x + ty * q.y) * 0.42), m)); cop = m; }
  float tS = uForma.z * (0.82 + 0.38 * x) * smoothstep(1.16, 0.82, abs(x)), lS = smoothstep(aa, -aa, abs(dS + tS * 0.35) - tS) * step(abs(x), 1.16), tG = uForma.w * smoothstep(1.04, 0.70, abs(x)), lG = smoothstep(aa, -aa, abs(dG) - tG) * step(abs(x), 1.04) * smoothstep(0.02, 0.2, a);
  if (uForma2.w > 0.0) { vec2 w = q - vec2(lato * 0.98, 0.20); w.x *= lato; float cg = smoothstep(aa, -aa, abs(w.y - w.x * 0.75 - 0.02) - 0.085 * (1.0 - clamp(w.x / 0.27, 0.0, 1.0))) * step(-0.06, w.x) * step(w.x, 0.27) * a * uForma2.w; lS = max(lS, cg); }
  float ln = max(lS, lG); c = mix(c, K, ln); lu *= 1.0 - ln; gl = mix(gl, 0.25, ln); return max(cop, ln); }
float bocca(inout vec3 c, inout float gl, vec2 q, float tipo) {
  float aa = max(length(vec2(dFdx(q.y), dFdy(q.y))), 0.004), x = q.x, ax = abs(x), ap = uBocca.x, so = uBocca.y, de = uBocca.z; if (ax > 1.1 || abs(q.y) > 2.2) return 0.0; vec3 K = uOc[0];
  float yu = tipo > 0.5 ? so * (0.50 * x * x - 0.16) : 0.30 - 0.52 * sin(3.1416 * min(ax, 1.0)) * (0.55 + 0.45 * so) + (1.0 - so) * 0.0, la = mix(1.0, 0.74, smoothstep(0.0, 0.5, ap)) , bx = max(0.0, 1.0 - x * x / (la * la)), yo = yu * (1.0 - 0.45 * ap) + 0.10 * ap, yb = yo - ap * 1.45 * pow(bx, 0.62) * (tipo > 0.5 ? 0.82 : 1.0), cop = 0.0;
  if (de > 0.4) { float g = max(ax - 0.80, abs(q.y) - 0.34 + 0.10 * x * x), m = smoothstep(aa, -aa, g); vec3 w = vec3(0.86, 0.84, 0.80) * (0.82 + 0.18 * smoothstep(0.0, 0.12, abs(fract(x * 2.6 + 0.5) - 0.5))) ; w = mix(w, K, smoothstep(aa, -aa, abs(q.y - 0.02 * sin(x * 22.0)) - 0.035)); c = mix(c, w, m); float b = smoothstep(aa, -aa, abs(g) - 0.075); c = mix(c, K, b); return max(m, b); }
  if (ap > 0.03) { float m = smoothstep(-aa, aa, min(yo - q.y, q.y - yb)) * step(ax, la); vec3 i = mix(vec3(0.090, 0.012, 0.022), vec3(0.24, 0.030, 0.045), smoothstep(yo, yb, q.y)); vec2 l = (q - vec2(0.0, yb + 0.12 * ap)) / vec2(0.46, 0.50 * ap + 0.02); i = mix(i, vec3(0.78, 0.17, 0.19) * (0.86 + 0.34 * smoothstep(0.2, 0.9, l.y)), smoothstep(1.0 + aa * 3.0, 1.0 - aa * 3.0, length(l)));
    if (tipo > 0.5 && tipo < 1.5) i = mix(i, vec3(0.92, 0.90, 0.86), smoothstep(aa, -aa, max(yo - 0.20 * ap - q.y, ax - 0.56)) * step(0.2, ap)); else if (uForma2.w < -0.5) i = mix(i, vec3(0.95, 0.93, 0.88), smoothstep(aa, -aa, abs(ax - 0.36) - 0.13 * (1.0 - (yo - q.y) / (0.52 * ap + 0.01)))); c = mix(c, i, m); gl = mix(gl, 0.7, m); cop = m; float bl = smoothstep(aa, -aa, abs(q.y - yb) - 0.055) * step(ax, la) * smoothstep(0.0, 0.2, ap); c = mix(c, K, bl); cop = max(cop, bl); }
  float t = (0.085 + 0.02 * sin(ax * 3.0)) * smoothstep(1.06, 0.72, ax), li = smoothstep(aa, -aa, abs(q.y - yo) * 0.80 - t); if (tipo < 0.5) li = max(li, smoothstep(aa, -aa, abs(x) - 0.05) * step(0.18, q.y) * step(q.y, 0.75)); c = mix(c, K, li); return max(cop, li); }
`;
const FRAG = `${PEZZI}${OCCHI}
in vec3 vV, vN, vP; in vec2 vUv; in vec4 vK;
void main() {
  float bu = bucato(vV); if (bu < 0.0) discard; vec4 t = texture(tCol, vUv); float em = (1.0 - t.a) * 1.275, fu = step(0.5, em) * step(0.02, vK.z);
  if (fu > 0.0) { float fi = rum(vec2(vV.x * 2.6 + vV.z * 1.7, vV.y * 1.9 - uTempo * 0.85)).g + 0.25 * rum(vec2(vV.z * 4.0 - vV.x * 3.0, vV.y * 3.4 - uTempo * 1.6)).r; if (fi < (vK.z - 0.50) * 1.55) discard; }
  if (PASSATA_OMBRA) { oCol = vec4(1.0); return; }
  vec4 q = texture(tNor, vUv); vec3 ng = normalize(vN), n = rilievo(ng, vP, vUv, q.xy), c = t.rgb; float ao = q.z, gl = (1.0 - q.w) * 1.275, lu = 0.0;
  for (int i = 0; i < ${NTOP}; i++) { vec4 ce = uTop[i * 4]; if (ce.w < 0.5) continue; vec4 de = uTop[i * 4 + 1], su = uTop[i * 4 + 2], no = uTop[i * 4 + 3]; vec3 r = vV - ce.xyz; if (abs(dot(r, no.xyz)) > no.w) continue; vec2 e = vec2(dot(r, de.xyz), dot(r, su.xyz)); if (abs(e.x) > 1.5 || abs(e.y) > 2.4) continue; if (ce.w < 1.5) occhio(c, n, gl, lu, e, de.w, vP); else bocca(c, gl, e, de.w); }
  vec3 v = normalize(uOcchio - vP); vec3 o; if (em > 0.02 && fu > 0.0) { float f = max(dot(ng, v), 0.0), ca = rum(vec2(vV.x * 1.7 + vV.z, vV.y * 1.3 - uTempo * 0.7)).g; o = c * (0.62 + 0.95 * ca) * mix(vec3(1.0, 0.36, 0.14), vec3(1.0), smoothstep(0.05, 0.62, f)) * 1.35 + c * c * smoothstep(0.45, 1.0, f) * vec3(0.9, 0.62, 0.25) * 0.95; }
  else { o = luceViva(c, n, ng, vP, ombra(vP, ng), ao, gl, vK.y); float fc = clamp(dot(normalize(uOcchio - vP), ng), 0.0, 1.0); vec3 lume = (c * (1.05 + 0.30 * fc) + c * c * (0.45 + 0.95 * fc * fc)) * (0.95 + 0.08 * sin(uTempo * 2.1 + vV.y * 7.0)); o = mix(o, lume, clamp(max(em, lu), 0.0, 1.0)); }
  oCol = vec4(nebbia(effetti(o, ng, vP, bu), vP), 1.0); }`;
const FRAG_M = `${PEZZI}
in vec3 vV, vN, vP; in vec2 vUv; in vec4 vK; in float vH; uniform float uMu; uniform vec4 uTop[${NTOP * 4}];
void main() { if (vK.x < 0.045 || bucato(vV) < 0.0) discard;
  for (int i = 0; i < ${NTOP}; i++) { vec4 ce = uTop[i * 4]; if (ce.w < 0.5 || ce.w > 1.5) continue; vec3 r = vV - ce.xyz; vec4 no = uTop[i * 4 + 3]; if (dot(r, no.xyz) < -no.w * 1.5) continue; if (length(vec2(dot(r, uTop[i * 4 + 1].xyz), dot(r, uTop[i * 4 + 2].xyz) * 0.92)) < 1.26 + 0.70 * vH) discard; }   // niente peli davanti agli occhi
  vec2 g = vUv * uMu / 0.0034; vec2 i = floor(g), f = fract(g) - 0.5; vec4 z = texelFetch(uRumore, ivec2(i) & 255, 0); f += (z.ba - 0.5) * 0.5; float al = z.a * 0.75 + 0.25, r = 0.60 * (1.0 - vH * 0.82), d = length(f), a = clamp((r - d) / max(fwidth(d), 0.03) + 0.5, 0.0, 1.0) * step(vH, al); if (a < 0.12) discard;
  vec4 t = texture(tCol, vUv), q = texture(tNor, vUv); if (t.a < 0.82) discard; vec3 ng = normalize(vN), n = rilievo(ng, vP, vUv, q.xy); n = normalize(mix(n, ng, 0.35 + 0.35 * vH)); vec3 c = t.rgb * mix(0.62, 1.16, vH) * (0.90 + 0.20 * z.r); vec3 o = luceViva(c, n, ng, vP, ombra(vP, ng), min(1.0, q.z * mix(0.70, 1.05, vH)), 0.05, 0.6); oCol = vec4(nebbia(effetti(o, ng, vP, 1.0), vP), a); }`;
const FRAG_C = `${PEZZI}
in vec3 vV, vN, vP; in vec2 vUv; in vec4 vK;
void main() { if (vK.w * (1.0 - vK.x) < 0.25 || bucato(vV) < 0.06) discard; vec3 c = texture(tCol, vUv).rgb; float m = max(c.r, max(c.g, c.b)) + 0.001; c = pow(c / m, vec3(1.7)) * m * 0.20; oCol = vec4(nebbia(effetti(c * (ambiente(vec3(0.0, 0.4, 0.0)) + uLuce * 0.5), vec3(0.0), vP, 1.0), vP), 1.0); }`;

const cache = new Map(); let idLibero = 10;
function geometrie(j) {
  const T = (b, C) => new C(b64(b).buffer), A = (a, n, norm) => new THREE.BufferAttribute(a, n, norm), at = { position: A(T(j.pos, Uint16Array), 4, true), normal: A(T(j.nor, Int8Array), 4, true), si: A(b64(j.si), 4), sw: A(b64(j.sw), 4, true), k: A(b64(j.k), 4, true), uv: A(T(j.uv, Uint16Array), 2, true) }; if (j.verso) at.verso = A(T(j.verso, Int8Array), 4, true);
  return j.idx.map((d) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(A(T(d, j.n > 65535 ? Uint32Array : Uint16Array), 1)); return g; });
}
const misura = (l) => { const m = Math.min(l > 512 ? l * QUALITA.lato : l, QUALITA.tetto); return m < l ? m : 0; };   // quanto rimpicciolire un foglio (0 = intero)
export function caricaModello(id) {
  if (!cache.has(id)) cache.set(id, leggiJson('modelli/' + id + '.json').then(async (j) => {
    const o = { aniso: 4, mezza: misura(j.lato) }, tt = {}; const [nor] = await Promise.all([leggiTex('modelli/' + id + '_n.webp', o), ...j.tex.map(async (k) => { tt[k.slice(1) || 'base'] = await leggiTex('modelli/' + id + k + '.webp', { ...o, srgb: true }); })]);
    const nomi = {}; j.ossa.forEach((q, i) => { nomi[q[0]] = i; }); const g = geometrie(j); return { id, j, nomi, tt, nor, geometrie: g, vicino: g[0], lontano: g[1], minimo: g[2], alto: j.alto, raggio: j.raggio };
  })); return cache.get(id);
}
// come cambia la faccia: occhi (aperto, felice, arrabbiato, dolore) e bocca (apertura, sorriso, denti, -)
const OCCHI_S = [[1, 0, 0, 0], [0.52, 0, 0, 0], [0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1], [0.94, 0, 1, 0]], BOCCA_S = [[0, 1, 0, 0], [0, 1, 0, 0], [0, 0.4, 0, 0], [1, 1, 0, 0], [0.38, -0.7, 0, 0], [0, 0, 1, 0]], v4 = (a) => new THREE.Vector4(...a), v3 = (a) => new THREE.Vector3(...a);
const OC = { K: [0.012, 0.006, 0.010], D: [0.06, 0.02, 0.03], M: [0.25, 0.09, 0.08], L: [0.60, 0.30, 0.16], P: [0.006, 0.003, 0.008], S: [0.93, 0.93, 0.97] };
export class Figura {
  constructor(mod, variante = 'base') {
    this.mod = mod; const j = mod.j, n = this.n = j.ossa.length, oc = { ...OC, ...j.occhio }; this.rot = new Float32Array(n * 3); this.off = new Float32Array(n * 3); this.sca = new Float32Array(n * 3).fill(1); this.mondo = new Float32Array(n * 12); this.dati = new Float32Array(NOSSA * 12); for (let i = 0; i < NOSSA; i++) this.dati[i * 12] = this.dati[i * 12 + 5] = this.dati[i * 12 + 10] = 1;
    this.pos = new THREE.Vector3(); this.giro = 0; this.scala = 1; this.inclina = 0; this.rolla = 0; this.schiaccia = 1; this.id = idLibero; idLibero = idLibero >= 250 ? 10 : idLibero + 1;
    const top = Array.from({ length: NTOP * 4 }, () => new THREE.Vector4(0, 0, 0, 0)); j.toppe.slice(0, NTOP).forEach((t, i) => { const oo = t.t === 'occhio'; top[i * 4].set(...t.c, oo ? 1 : 2); top[i * 4 + 1].set(...t.de.map((v) => v / t.w), oo ? (t.l || 1) : t.d === 'umana' ? 1 : t.d === 'semplice' ? 2 : 0); top[i * 4 + 2].set(...t.su.map((v) => v / t.h), 0); top[i * 4 + 3].set(...t.n, Math.max(t.w, t.h) * 1.1); });
    const u = this.u = { uOssa: { value: this.dati }, uMin: { value: v3(j.min) }, uDim: { value: v3(j.dim) }, uOnda: { value: 1 }, uScia: { value: new THREE.Vector3() }, tCol: { value: null }, tNor: { value: mod.nor }, uLampoM: { value: 0 }, uLampoC: { value: v3([1, 1, 1]) }, uDissolvi: { value: 0 }, uContorno: { value: 1 }, uTinta: { value: v3([1, 1, 1]) }, uOrlo: { value: v4([0, 0, 0, 0]) },
      uTop: { value: top }, uEspr: { value: v4(OCCHI_S[0]) }, uSguardo: { value: v4([0, 0, 1, 1]) }, uBocca: { value: v4(BOCCA_S[0]) }, uForma: { value: v4([oc.iride ?? 0.74, oc.gatto ?? 0, oc.ciglio ?? 0.105, oc.sotto ?? 0.045]) }, uForma2: { value: v4([oc.sopracciglio ?? 0, oc.sopraAlto ?? 0, oc.stretta ?? 1.0, oc.zanne ? -1 : oc.ciglia ?? 0]) }, uOc: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uOcLuce: { value: 0 }, uPelo: { value: j.pelo || 0 }, uStrati: { value: QUALITA.strati }, uMu: { value: j.mu } };
    const mat = (nome, frag, o = {}) => materiale({ nome, vert: VERT, frag, uniforms: u, ...o, defines: { NOSSA, ...o.defines } }), pezzo = (g, m) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; return q; };
    this.mesh = pezzo(mod.vicino, mat('figura', FRAG)); this.mesh.name = mod.id; this.ombra = pezzo(mod.lontano, this.mesh.material); this.ombra.layers.set(1); this.mesh.add(this.ombra); if (QUALITA.contorno && !j.anima.liscio) { this.riga = pezzo(mod.vicino, mat('contorno', FRAG_C, { lato: THREE.BackSide, defines: { CONTORNO: 1 } })); this.mesh.add(this.riga); }
    if (j.verso && QUALITA.strati) { if (!mod.pelame) { mod.pelame = new THREE.InstancedBufferGeometry(); mod.pelame.setIndex(mod.lontano.index); for (const k in mod.lontano.attributes) mod.pelame.setAttribute(k, mod.lontano.attributes[k]); } const g = mod.pelame; g.instanceCount = QUALITA.strati; this.manto = pezzo(g, mat('manto', FRAG_M, { defines: { MANTO: 1 }, alphaToCoverage: true })); this.manto.renderOrder = 3; this.mesh.add(this.manto); }
    this.occhi = 0; this.bocca = 0; this.t = Math.random() * 9; this.batte = 2; this.sg = [0, 0, 0, 0, 1]; this.ultimo = U.uTempo.value; this.prima = new THREE.Vector3(); this.variante(variante); this.aggiorna();
  }
  variante(v) { this.u.tCol.value = this.mod.tt[v] || this.mod.tt.base; const j = this.mod.j, oc = { ...OC, ...j.occhio, ...(j.occhiVar[v] || {}) }; ['K', 'D', 'M', 'L', 'P', 'S', 'B', 'X'].forEach((k, i) => this.u.uOc.value[i].set(...(oc[k] || oc.K))); this.u.uOcLuce.value = oc.luce === true ? 0.85 : +oc.luce || 0; }
  vicina(si) { this.vic = si; const g = si ? this.mod.vicino : this.mod.lontano; if (this.mesh.geometry !== g) { this.mesh.geometry = g; if (this.riga) this.riga.geometry = g; this.ombra.geometry = si ? this.mod.lontano : this.mod.minimo; } }
  osso(nome) { return this.mod.nomi[nome] ?? -1; }
  // gira un osso di (x, y, z) radianti, sommando alla posa
  gira(nome, x = 0, y = 0, z = 0) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.rot; r[i * 3] += x; r[i * 3 + 1] += y; r[i * 3 + 2] += z; }
  sposta(nome, x = 0, y = 0, z = 0) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.off; r[i * 3] += x; r[i * 3 + 1] += y; r[i * 3 + 2] += z; }
  scalaOsso(nome, x = 1, y = x, z = x) { const i = this.mod.nomi[nome]; if (i === undefined) return; const r = this.sca; r[i * 3] *= x; r[i * 3 + 1] *= y; r[i * 3 + 2] *= z; }
  azzera() { this.rot.fill(0); this.off.fill(0); this.sca.fill(1); }
  // faccia viva: le espressioni scivolano l'una nell'altra, gli occhi si spostano a scattini e battono da soli
  faccia(dt) {
    const u = this.u, E = OCCHI_S[this.occhi] || OCCHI_S[0], B = BOCCA_S[this.bocca] || BOCCA_S[0], k = 1 - Math.exp(-dt * 24), e = u.uEspr.value, b = u.uBocca.value, s = this.sg; this.t += dt; if (this.t > this.batte) { this.t = 0; this.batte = Math.random() < 0.18 ? 0.28 : 1.6 + Math.random() * 3.6; } const chiusi = this.t < 0.13 && this.occhi !== 4 ? 0.04 : 1, vista = this.sguardo;
    e.x += (E[0] * chiusi - e.x) * (chiusi < 1 ? 1 - Math.exp(-dt * 55) : k); e.y += (E[1] - e.y) * k; e.z += (E[2] - e.z) * k; e.w += (E[3] - e.w) * (1 - Math.exp(-dt * 40)); b.x += (B[0] - b.x) * k; b.y += (B[1] - b.y) * k; b.z += (B[2] - b.z) * (1 - Math.exp(-dt * 40)); s[4] -= dt; if (s[4] < 0) { s[4] = 0.7 + Math.random() * 2.2; s[2] = (Math.random() - 0.5) * 0.9; s[3] = (Math.random() - 0.5) * 0.5; }
    const gx = vista ? vista[0] : s[2], gy = vista ? vista[1] : s[3], q = 1 - Math.exp(-dt * 26); s[0] += (gx - s[0]) * q; s[1] += (gy - s[1]) * q; const g = u.uSguardo.value; g.x = s[0]; g.y = s[1]; g.z += ((this.pupilla ?? 1) * (1 + 0.04 * Math.sin(this.t * 3)) - g.z) * k * 0.5;
  }
  aggiorna() {
    const ora = U.uTempo.value, dt = Math.min(0.1, Math.max(0, ora - this.ultimo)); if (dt > 0) { this.ultimo = ora; this.faccia(dt); const P = this.pos, a = this.u.uScia.value, k = 1 - Math.exp(-dt * 9), q = this.prima, vx = (P.x - q.x) / dt, vy = (P.y - q.y) / dt, vz = (P.z - q.z) / dt, l = Math.hypot(vx, vy, vz), m = l > 14 ? 0 : -0.075; a.x += (vx * m - a.x) * k; a.y += (vy * m * 0.6 - a.y) * k; a.z += (vz * m - a.z) * k; q.copy(P); }
    const J = this.mod.j.ossa, M = this.mondo, D = this.dati, s = this.scala, sy = this.schiaccia, sx = 1 / Math.sqrt(sy), cg = Math.cos(this.giro), sg = Math.sin(this.giro), ci = Math.cos(this.inclina), si = Math.sin(this.inclina), cr = Math.cos(this.rolla), sr = Math.sin(this.rolla);
    // radice: giro attorno a y, inclinazione attorno a x, rollio attorno a z, poi scala
    const A = [cg * cr + sg * si * sr, -cg * sr + sg * si * cr, sg * ci, ci * sr, ci * cr, -si, -sg * cr + cg * si * sr, sg * sr + cg * si * cr, cg * ci], K = [s * sx, s * sy, s * sx], P = this.pos;
    for (let i = 0; i < this.n; i++) {
      const o = J[i], p = o[1], x = this.rot[i * 3], y = this.rot[i * 3 + 1], z = this.rot[i * 3 + 2], cx = Math.cos(x), sx1 = Math.sin(x), cy = Math.cos(y), sy1 = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), S = this.sca, a = S[i * 3], b = S[i * 3 + 1], c = S[i * 3 + 2];
      // R = Ry * Rx * Rz
      const r0 = (cy * cz + sy1 * sx1 * sz) * a, r1 = (-cy * sz + sy1 * sx1 * cz) * b, r2 = sy1 * cx * c, r3 = cx * sz * a, r4 = cx * cz * b, r5 = -sx1 * c, r6 = (-sy1 * cz + cy * sx1 * sz) * a, r7 = (sy1 * sz + cy * sx1 * cz) * b, r8 = cy * cx * c;
      let m0, m1, m2, m3, m4, m5, m6, m7, m8, t0, t1, t2, dx = o[2] + this.off[i * 3], dy = o[3] + this.off[i * 3 + 1], dz = o[4] + this.off[i * 3 + 2];
      if (p < 0) { m0 = A[0] * K[0]; m1 = A[1] * K[1]; m2 = A[2] * K[2]; m3 = A[3] * K[0]; m4 = A[4] * K[1]; m5 = A[5] * K[2]; m6 = A[6] * K[0]; m7 = A[7] * K[1]; m8 = A[8] * K[2]; t0 = P.x; t1 = P.y; t2 = P.z; }
      else { const q = p * 12, e = J[p]; m0 = M[q]; m1 = M[q + 1]; m2 = M[q + 2]; t0 = M[q + 3]; m3 = M[q + 4]; m4 = M[q + 5]; m5 = M[q + 6]; t1 = M[q + 7]; m6 = M[q + 8]; m7 = M[q + 9]; m8 = M[q + 10]; t2 = M[q + 11]; dx -= e[2]; dy -= e[3]; dz -= e[4]; }
      const k = i * 12; t0 += m0 * dx + m1 * dy + m2 * dz; t1 += m3 * dx + m4 * dy + m5 * dz; t2 += m6 * dx + m7 * dy + m8 * dz;
      M[k] = m0 * r0 + m1 * r3 + m2 * r6; M[k + 1] = m0 * r1 + m1 * r4 + m2 * r7; M[k + 2] = m0 * r2 + m1 * r5 + m2 * r8; M[k + 3] = t0; M[k + 4] = m3 * r0 + m4 * r3 + m5 * r6; M[k + 5] = m3 * r1 + m4 * r4 + m5 * r7; M[k + 6] = m3 * r2 + m4 * r5 + m5 * r8; M[k + 7] = t1; M[k + 8] = m6 * r0 + m7 * r3 + m8 * r6; M[k + 9] = m6 * r1 + m7 * r4 + m8 * r7; M[k + 10] = m6 * r2 + m7 * r5 + m8 * r8; M[k + 11] = t2;
      for (let q = 0; q < 3; q++) { const w = k + q * 4; D[w] = M[w]; D[w + 1] = M[w + 1]; D[w + 2] = M[w + 2]; D[w + 3] = M[w + 3] - M[w] * o[2] - M[w + 1] * o[3] - M[w + 2] * o[4]; }
    }
    if (this.manto || this.riga) { const o = U.uOcchio.value, d = Math.hypot(o.x - P.x, o.y - P.y, o.z - P.z), v = QUALITA.peloVista; if (this.manto) { const z = Math.min(1, Math.max(0, (v - d) / (v * 0.35))); this.manto.visible = z > 0.02; this.u.uPelo.value = this.mod.j.pelo * z * s; this.u.uMu.value = this.mod.j.mu * s; } if (this.riga) this.riga.visible = d < 34; }
  }
  // punto del mondo attaccato a un osso (dx, dy, dz in coordinate di riposo relative all'osso)
  punto(nome, out = new THREE.Vector3(), dx = 0, dy = 0, dz = 0) { const i = this.mod.nomi[nome] ?? 0, k = i * 12, M = this.mondo; return out.set(M[k] * dx + M[k + 1] * dy + M[k + 2] * dz + M[k + 3], M[k + 4] * dx + M[k + 5] * dy + M[k + 6] * dz + M[k + 7], M[k + 8] * dx + M[k + 9] * dy + M[k + 10] * dz + M[k + 11]); }
  // in mezzo agli occhi: serve ai primi piani
  fraOcchi(out = new THREE.Vector3()) { const j = this.mod.j, t = j.toppe?.find((v) => v.t === 'occhio'); if (!t) return this.punto('testa', out); const o = j.ossa[t.o]; return this.punto(o[0], out, 0, t.c[1] - o[3], t.c[2] - o[4]); }
  lampo(q, r = 1, g = 1, b = 1) { this.u.uLampoM.value = q; this.u.uLampoC.value.set(r, g, b); }
  butta() { this.mesh.removeFromParent(); for (const m of [this.mesh, this.riga, this.manto]) if (m) m.material.dispose(); }
}
// ---------- oggetti ripetuti (rocce, casse, tronchi) ----------
const VERT_I = `in vec4 position; in vec4 normal; in vec4 k; in vec2 uv; in mat4 instanceMatrix; in float iDato; uniform vec3 uMin, uDim; uniform float uAlto; out vec3 vN, vP; out vec2 vUv; out vec4 vK; out float vT; flat out int vD;
void main() { vD = int(iDato + 0.5); vec3 b = uMin + position.xyz * uDim, o = instanceMatrix[3].xyz; vec3 p = (instanceMatrix * vec4(b, 1.0)).xyz; mat3 M = mat3(instanceMatrix); vec3 s = vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])); vN = normalize(M * (normal.xyz / s)); if (k.z > 0.004) { float h = clamp(b.y / uAlto, 0.0, 1.2); p += folata(o) * h * h * k.z * 0.42 + vec3(sin(uTempo * 2.6 + o.x + b.y * 5.0), 0.0, cos(uTempo * 2.2 + o.z + b.x * 6.0)) * 0.02 * k.z; }
  if (uPassata > 0.5) p -= vN * min(uAlto * 0.011, 0.05); vP = p; vUv = uv; vK = k; vT = fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const FRAG_I = `${PEZZI} in vec3 vN, vP; in vec2 vUv; in vec4 vK; in float vT; flat in int vD; uniform float uVaria, uMuschio; const vec3 TONI[6] = vec3[6](vec3(1.0), vec3(1.70, 0.86, 0.50), vec3(1.42, 1.08, 0.72), vec3(0.80, 0.96, 0.80), vec3(0.95, 0.88, 1.10), vec3(1.10, 1.05, 0.95));
void main() { if (PASSATA_OMBRA) { oCol = vec4(1.0); return; } if (davanti(vP, 0.95, uGiocT)) discard; vec4 t = texture(tCol, vUv), q = texture(tNor, vUv); vec3 ng = normalize(vN), n = rilievo(ng, vP, vUv, q.xy), c = t.rgb; float em = (1.0 - t.a) * 1.275, gl = (1.0 - q.w) * 1.275; c *= 1.0 + (vT - 0.5) * uVaria; if (vD > 0) c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), 0.50) * TONI[vD]; c = mix(c, c * mix(vec3(1.06, 1.0, 0.90), vec3(0.92, 1.0, 1.08), vT), uVaria * 1.5);
  if (uMuschio > 0.0) { float m = smoothstep(0.35, 0.80, n.y + (rum(vP.xz * 0.21 + vP.y * 0.1).g - 0.5) * 1.1) * uMuschio; c = mix(c, mix(vec3(0.055, 0.115, 0.022), vec3(0.21, 0.32, 0.055), rum(vP.xz * 0.9).r), m); gl *= 1.0 - m; } gl = mix(gl, max(gl, 0.75), uBagnato * smoothstep(0.1, 0.8, n.y));
  vec3 o = luceViva(c, n, ng, vP, ombra(vP, ng), q.z, gl, vK.y); o = mix(o, c * (1.35 + 0.35 * sin(uTempo * 2.3 + vT * 30.0)), clamp(em, 0.0, 1.0)); oCol = vec4(nebbia(effetti(o, ng, vP, 1.0), vP), 1.0); }`;
export function materialeCosa(mod, { variante2, varia = 0.16, muschio = 0 } = {}) { const j = mod.j; return materiale({ nome: 'cosa', vert: VERT_I, frag: FRAG_I, uniforms: { tCol: { value: mod.tt[variante2] || mod.tt.base }, tNor: { value: mod.nor }, uMin: { value: v3(j.min) }, uDim: { value: v3(j.dim) }, uAlto: { value: j.alto }, uVaria: { value: varia }, uMuschio: { value: muschio }, uDissolvi: { value: 0 }, uLampoM: { value: 0 }, uLampoC: { value: v3([1, 1, 1]) }, uTinta: { value: v3([1, 1, 1]) }, uOrlo: { value: v4([0, 0, 0, 0]) } } }); }
