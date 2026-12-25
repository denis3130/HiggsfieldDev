// Gli shader della cripta: pietra con la luce cotta, porcellana, cera, fiamme, acqua ferma, raggio di luna, cocci delle porte.
import { FRAG_PROF } from '../motore/comune.js';

// i buchi del soffitto: x, z, raggio, forza, altezza del buco, schiacciamento lungo z. Sotto ognuno c'e' un fascio di luce fredda e la sua pozza
export const POZZE = [[-0.7, -1.1, 1.55, 0.62, 6.7, 1], [0.15, 14.6, 0.52, 0.42, 5.2, 2.4], [0, 32.6, 1.75, 0.46, 11.2, 1], [6.1, 58.5, 0.86, 0.80, 6.3, 1], [-6.1, 66.6, 0.86, 0.80, 6.3, 1], [6.1, 70.6, 0.86, 0.80, 6.3, 1]];
const V = (n) => n.toFixed(3);
// ---- cose comuni: la luce cotta e' due numeri (fuoco, freddo) piu' il verso da cui arriva il fuoco; i colori e il tremolio li mette il gioco ----
export const COMUNE = `
uniform vec3 uCaldo, uGelo, uNotteC, uLunaV, uLunaCol, uGiocoP; uniform vec4 uBuco, uOmbraK;
const vec3 RIF = vec3(0.17088, 0.93482, 0.31160);
vec2 decod(vec2 e) { vec2 t = min(e * e, 0.985); return t / (1.0 - t) / vec2(5.0, 6.0); }
float trema(vec3 p) { float a = rum(vec2(uTempo * 0.33, 0.13) + p.xz * 0.021 + p.y * 0.013).r, b = rum(vec2(uTempo * 0.9, 0.57) + p.xz * 0.05).r; return 0.80 + 0.26 * a + 0.14 * b; }
float piano(float z) { return -3.0 * clamp((z - 43.0) / 7.7, 0.0, 1.0); }
vec3 lampi(vec3 p, vec3 n) { vec3 t = vec3(0.0); for (int i = 3; i < 6; i++) { float r = uLampade[i].w; if (r <= 0.0) continue; vec3 d = uLampade[i].xyz - p; float l = length(d); if (l >= r) continue; float a = 1.0 - l / r; a *= a; t += uLampadeCol[i] * a * smoothstep(-0.35, 0.75, dot(n, d / max(l, 0.01))); } return t * 1.2; }
const vec4 POZZE[6] = vec4[6](${POZZE.map((q) => `vec4(${q.slice(0, 4).map(V)})`)}); const float SCHIACCIA[6] = float[6](${POZZE.map((q) => V(1 / q[5]))});
float pozza(vec3 p) { float s = 0.0; for (int i = 0; i < 6; i++) { vec4 q = POZZE[i]; vec2 d = p.xz - q.xy; if (abs(d.y) > 4.5) continue; d.y *= SCHIACCIA[i]; s += q.w * smoothstep(q.z * 1.30, q.z * 0.62, length(d) + (rum(p.xz * 0.11 + 0.4).g - 0.5) * 0.45 * q.z); } return s; }
// il fuoco vicino e' oro chiaro, lontano diventa ambra e poi brace; il freddo: blu fondo dove e' poco, ghiaccio dove batte
vec3 fuoco(float q) { return uCaldo * q * mix(mix(vec3(0.98, 0.80, 0.74), vec3(1.0, 0.94, 0.90), smoothstep(0.0, 0.30, q)), vec3(1.0, 1.16, 1.55), smoothstep(0.35, 1.9, q)); }
// ogni stanza ha la sua forza di fuoco e di freddo; il corridoio (stessa maglia dell'arrivo) ne ha una sua; in alto il fuoco cala, cosi' le volte restano nel blu
vec2 stanza(vec2 fr, vec4 k, vec3 p) { float y = p.y - piano(p.z); return fr * vec2(mix(k.x, k.z, smoothstep(5.8, 8.6, p.z)) * mix(1.0, k.w, smoothstep(1.7, 4.8, y)), k.y); }
vec3 freddo(float q) { return uGelo * q * mix(vec3(0.62, 0.80, 1.0), vec3(1.55, 1.25, 0.98), smoothstep(0.02, 0.50, q)); }
vec2 stacco(vec2 l) { return l * l / (l + vec2(0.045, 0.030)); }   // gli scuri affondano: piu' stacco fra dove c'e' fuoco e dove no
// la luna entra solo dal buco della cupola: si risale il raggio e si guarda se passa dall'orlo (stessa forma di stanze.py)
float luna(vec3 p) { float t = (uBuco.y - p.y) / uLunaV.y; if (t < 0.0) return 1.0; vec2 q = p.xz + uLunaV.xz * t - uBuco.xz; float a = atan(q.x, q.y), r = uBuco.w * (1.0 + 0.13 * sin(a * 2.0 + 0.6) + 0.10 * sin(a * 5.0 + 2.0) + 0.045 * sin(a * 23.0 + 1.0)), l = length(q), s = 0.05 + t * 0.012; return smoothstep(r + s, r - s, l); }
`;
export const VERT_PIETRA = `in vec3 position; in vec3 normal; in vec2 d; out vec3 vP; centroid out vec3 vN; out vec2 vD;
#ifdef PUNTI
in vec4 c; in vec3 v; centroid out vec4 vC; centroid out vec3 vV;
#else
in vec2 l; centroid out vec2 vL;
#endif
void main() { vP = position; vN = normal; vD = d;
#ifdef PUNTI
  vC = c; vV = v * 2.0 - 1.004;
#else
  vL = l;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
// la luna attraverso il velo d'acqua disegna una rete di luce che si muove
const RETE = `float rete(vec2 p) { vec2 a = p * 0.052 + (rum(p * 0.021 + uTempo * 0.005).rg - 0.5) * 0.075; float x = rum(a + uTempo * vec2(0.0042, 0.0031)).b, y = rum(a * 1.31 + 0.37 - uTempo * vec2(0.0036, 0.0047)).b; float m = min(x, y); return smoothstep(0.30, 0.62, m) * (0.5 + m); }`;
// tipo: 0 muro a conci, 1 lastre del pavimento, 2 pietra scolpita, 5 statue, 6 radici, 7 ferro
export const FRAG_PIETRA = `${COMUNE}${RETE}
uniform sampler2D tPietra, tLuce, tVerso; uniform vec4 uPezza, uOro; uniform vec4 uStanza; in vec3 vP; centroid in vec3 vN; in vec2 vD;
#ifdef PUNTI
centroid in vec4 vC; centroid in vec3 vV;
#else
centroid in vec2 vL;
#endif
mat3 giro(vec3 N, vec3 p, vec2 uv) { vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(uv), d = dFdy(uv); vec3 B2 = cross(b, N), A2 = cross(N, a), T = B2 * c.x + A2 * d.x, B = B2 * c.y + A2 * d.y; float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return mat3(T * m, B * m, N); }
void main() {
  if (PASSATA_OMBRA) { oCol = vec4(1.0); return; }
  vec3 N = normalize(vN), e = uOcchio - vP; float dist = length(e); vec3 V = e / dist;
#ifdef PUNTI
  vec2 fr = stanza(stacco(decod(vC.xy)), uStanza, vP); float ao = vC.z; vec3 D = vV; float f = min(length(D), 1.0); D = f > 0.02 ? D / f : N;
#else
  vec3 lu = texture(tLuce, vL).rgb, ve = texture(tVerso, vL).rgb; vec2 fr = stanza(stacco(decod(lu.xy)), uStanza, vP); float ao = lu.z, f = ve.z; vec2 xy = ve.xy * 2.0 - 1.004; vec3 T = normalize(cross(RIF, N)), B = cross(N, T); vec3 D = T * xy.x + B * xy.y + N * sqrt(max(f * f - dot(xy, xy), 0.0009)); D = normalize(D);
#endif
  vec2 uv = vD * uPezza.x; vec3 g = texture(tPietra, uv).rgb; vec2 nr = (g.xy * 2.0 - 1.004) * uPezza.y; float cav = g.z;
  mat3 M = giro(N, vP, uv);
#if TIPO == 5
  vec3 n = normalize(M * vec3(nr, sqrt(max(1.0 - dot(nr, nr), 0.04))));
#else
  vec3 n = normalize(M * vec3(nr.x, -nr.y, sqrt(max(1.0 - dot(nr, nr), 0.04))));
#endif
  float liv = piano(vP.z), alto = vP.y - liv, gr = rum(vP.xz * 0.045 + vP.y * vec2(0.031, 0.052)).g, fi = rum(vP.xz * 0.21 + vP.y * vec2(0.13, 0.19)).g, bagna, luc = 0.10; vec3 c; float met = 0.0;
#if TIPO == 0
  c = mix(vec3(0.58, 0.53, 0.465), vec3(0.40, 0.405, 0.42), smoothstep(0.35, 0.72, gr)); c = mix(c, vec3(0.47, 0.375, 0.285), smoothstep(0.60, 0.85, fi) * 0.40);
  float cola = rum(vec2(vD.x * 0.115, vD.y * 0.0065 + 0.3)).r * 0.55 + rum(vec2(vD.x * 0.041 + 0.5, vD.y * 0.0040)).g * 0.45; cola *= 0.72 + 0.28 * rum(vec2(vD.x * 0.43, vD.y * 0.013)).r * 1.6; c *= 1.0 - 0.50 * smoothstep(0.46, 0.66, cola);   // colature scure
  bagna = smoothstep(0.75, 0.0, alto - gr * 0.5) * 0.8 + smoothstep(0.46, 0.66, cola) * 0.5;
#elif TIPO == 1
  c = mix(vec3(0.46, 0.43, 0.385), vec3(0.33, 0.34, 0.36), smoothstep(0.3, 0.75, gr)); bagna = 0.55 + 0.45 * smoothstep(0.62, 0.35, fi); luc = 0.35;
#elif TIPO == 2
  c = mix(vec3(0.64, 0.595, 0.53), vec3(0.47, 0.465, 0.465), smoothstep(0.35, 0.75, gr)); c *= 0.86 + 0.28 * fi; bagna = smoothstep(0.45, 0.0, alto - fi * 0.35) * 0.8; luc = 0.16;
#elif TIPO == 5
  c = mix(vec3(0.70, 0.665, 0.60), vec3(0.50, 0.50, 0.50), smoothstep(0.40, 0.80, fi)); c = mix(c, vec3(0.30, 0.31, 0.27), smoothstep(0.45, 0.80, gr * 0.6 + n.y * 0.35) * 0.55); bagna = smoothstep(0.4, 0.0, alto - fi * 0.3) * 0.7; luc = 0.18;
#elif TIPO == 6
  c = mix(vec3(0.155, 0.105, 0.070), vec3(0.26, 0.20, 0.145), g.z * g.z); bagna = 0.25; luc = 0.12;
#else
  c = vec3(0.105, 0.085, 0.070) * (0.7 + 0.6 * fi); bagna = 0.0; luc = 0.55; met = 0.6;
#endif
  bagna = clamp(bagna, 0.0, 1.0); c *= mix(0.30 + 0.95 * cav, 0.62 + 0.45 * cav, met); c *= mix(vec3(1.0), vec3(0.60, 0.64, 0.68), bagna); luc = mix(luc, 0.85, bagna * (0.4 + 0.6 * cav));
  // i giunti riempiti d'oro, a chiazze: la cripta e' stata rotta e ricucita
  // la fuga e' larga pochi punti della texture: quando un punto dello schermo ne copre di piu' (di taglio, da lontano) la soglia netta la spezza a puntini; allora si usa quanta ne copre
  float oro = 0.0, fitto = 0.0, copre = 0.0;
#if TIPO < 2
  vec2 dm = vec2(textureSize(tPietra, 0)), ux = dFdx(uv) * dm, uy = dFdy(uv) * dm; fitto = clamp(0.28 * log2(max(max(dot(ux, ux), dot(uy, uy)), 1.0)) - 0.50, 0.0, 1.0); copre = clamp((0.47 - cav) * 2.4, 0.0, 1.0);
#endif
#if TIPO == 1
  if (uOro.w > 0.0) { float r = length(vP.xz - uOro.xy) / uOro.z; oro = mix(smoothstep(0.38, 0.25, cav), copre, fitto) * smoothstep(0.50, 0.62, rum(vP.xz * 0.028 + 0.37).g + 0.30 * smoothstep(1.0, 0.2, r)) * uOro.w * mix(1.0, 0.5, smoothstep(9.0, 22.0, length(uOcchio - vP))); }
#elif TIPO == 0
  float lo = smoothstep(4.0, 12.0, length(uOcchio - vP)); oro = mix(smoothstep(0.34 + 0.10 * lo, 0.20 - 0.12 * lo, cav), copre, fitto) * smoothstep(0.66, 0.78, rum(vP.xz * 0.033 + vP.y * vec2(0.041, 0.027) + 0.11).g) * uOro.w * mix(0.8, 0.34, lo);   // da lontano il filo si ammorbidisce, se no scintilla a puntini
#endif
  
  // luce: fuoco (col suo verso, cosi' il rilievo prende), freddo che scende, notte nelle ombre
  float o = 1.0; if (uOmbraK.x + uOmbraK.y + uOmbraK.z > 0.01 && dist < 24.0) o = mix(ombra(vP, N), 1.0, smoothstep(19.0, 24.0, dist));
  float k0 = max(dot(N, D), 0.22), k1 = max(dot(n, D), 0.0), q = fr.x * (1.0 - f + f * min(k1 / k0, 2.6)) * trema(vP) * mix(1.0, o, uOmbraK.x);
  vec3 G = normalize(vec3(0.0, 1.0, 0.0) + N * 0.7); float fq = fr.y * (0.45 + 0.55 * min(max(dot(n, G), 0.0) / max(dot(N, G), 0.25), 2.2));
  fq += pozza(vP) * max(n.y, 0.0) * mix(1.0, o, uOmbraK.z); fq *= mix(1.0, o, uOmbraK.z * 0.6); float ac = mix(1.0, cav, 0.6) * (0.35 + 0.65 * ao); vec3 li = fuoco(q) + freddo(fq) + uNotteC * ac * (0.75 + 0.25 * n.y);
  li += lampi(vP, n) * (0.4 + 0.6 * ao); vec3 col = c * li;
  // riflessi della pietra umida: del fuoco e della luna
  vec3 H = normalize(V + D); float nh = max(dot(n, H), 0.0), es = mix(14.0, 90.0, luc), sp = pow(nh, es) * (es + 8.0) * 0.04 * luc; col += uCaldo * fr.x * f * sp * mix(vec3(0.10), c * 3.0, max(met, oro)) * mix(1.0, o, uOmbraK.x) * 1.6;
  float rad = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0) * smoothstep(0.02, 0.20, dot(N, V)); col += (uGelo * fq * 0.9 + uCaldo * fr.x * 0.35) * rad * luc * 0.45 * ao;
  if (uLunaCol.b > 0.0) { float lm = luna(vP); if (lm > 0.0) { lm *= mix(1.0, o, uOmbraK.y);
#if TIPO == 1
    lm *= 0.42 + 0.95 * rete(vP.xz);
#else
    lm *= mix(1.0, 0.55 + 0.75 * rete(vP.xz + vP.y * 0.4), smoothstep(1.1, 0.1, alto));
#endif
    col += uLunaCol * lm * (c * max(dot(n, uLunaV), 0.0) + pow(max(dot(n, normalize(V + uLunaV)), 0.0), es) * es * 0.02 * luc * 0.35); } }
  if (oro > 0.002) { vec3 no = normalize(n + (rum(uv * 9.0).rgb - 0.5) * 0.35), R = reflect(-V, no); float grana = rum(uv * 23.0).a, lucido = 0.10 + 3.6 * pow(max(dot(R, D), 0.0), 6.0) + 0.5 * grana * grana, alto2 = 0.25 + 1.6 * pow(max(R.y, 0.0), 3.0), onda = smoothstep(0.60, 0.92, rum(vP.xz * 0.045 + uTempo * vec2(0.010, 0.006)).g * 1.15); vec3 G0 = vec3(1.0, 0.62, 0.23);
    vec3 me = G0 * (uCaldo * fr.x * lucido * 1.15 + uGelo * fr.y * alto2 * 0.42 + uNotteC * 0.9 + li * 0.10); float da = length(vP.xz - uGiocoP.xz), vivo = smoothstep(3.4, 0.4, da) * step(abs(vP.y - uGiocoP.y + 1.5), 1.2); me *= 0.55 + 0.9 * grana; me += vec3(1.0, 0.50, 0.13) * (0.012 + 0.50 * onda + 0.42 * vivo * (0.7 + 0.3 * sin(uTempo * 1.7 - da * 3.0))) * (0.35 + 1.3 * grana * mix(smoothstep(0.36, 0.16, cav), copre, fitto)); col = mix(col, me, oro); }
  scrivi(nebbia(col, vP));
}`;

// il contorno di una maschera: 0 al centro, 0.985 sul bordo. La maglia e' un poligono un po' piu' largo e qui si ritaglia: niente spigoli da vicino
const OVALE = `float ovale(vec2 p) { float y = (p.y * 0.18 - 0.003) / (p.y > 0.0167 ? 0.118 : 0.121), a = clamp((0.05 - y) / 1.05, 0.0, 1.0), b = clamp(y, 0.0, 1.0), w = 0.0755 * (1.0 - 0.30 * a * a * (3.0 - 2.0 * a) - 0.02 * b * b * (3.0 - 2.0 * b)), x = p.x * 0.18 / w; return x * x + y * y; }`;
// ---- maschere: una maglia sola per tutte e sei (cambia la profondita'), il rilievo sta nella carta ----
export const VERT_MASCHERA = `in vec2 position; in vec2 u; in vec3 z0, z1; in vec3 iP; in vec4 iQ, iK, iF, iG; out vec3 vP, vF0; out vec2 vU, vO; out vec4 vF, vG; out vec4 vQ; out vec3 vK;
vec3 gira(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 per(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
void main() { int t = int(iK.x * 255.0 + 0.5); float z = t < 3 ? z0[t] : z1[t - 3]; float s = iK.w; vec4 q = normalize(iQ);
  // qualcuna, quando passi, gira piano la testa verso di te
  float vivo = step(0.60, iK.z); if (vivo > 0.5 && uPassata < 0.5) { vec3 a = uGiocoP - iP, f = gira(q, vec3(0.0, 0.0, 1.0)); float l = length(a); a /= max(l, 0.1); float k = smoothstep(8.5, 2.5, l) * smoothstep(0.15, 0.6, dot(a, f)) * (0.6 + 0.4 * sin(uTempo * 0.21 + iK.z * 40.0)); vec3 m = normalize(f + a * k * 0.42), x = cross(f, m); q = normalize(per(vec4(x, 1.0 + dot(f, m)), q)); }
  vO = position; vP = iP + gira(q, vec3(position, z) * s); vU = u + vec2(float(t % 3) * 0.33349609, t >= 3 ? 0.5 : 0.0); vQ = q; vF = iF; vG = iG; vK = vec3(iK.yz, s); vF0 = gira(q, vec3(0.0, 0.0, 1.0)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`.replace('in vec2 position;', 'uniform vec3 uGiocoP; in vec2 position;');
export const FRAG_MASCHERA = `${COMUNE}
uniform sampler2D tRil, tOro; uniform vec4 uStanza; in vec3 vP, vF0; in vec2 vU, vO; in vec4 vF, vG, vQ; in vec3 vK; ${OVALE}
vec3 gira(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float sh(vec4 s, vec3 n) { float v = max(s.x + dot(s.yzw, n) * 1.25, s.x * 0.08); return v * v / (v + 0.05); }
void main() { if (ovale(vO) > 0.985) discard; if (PASSATA_OMBRA) { oCol = vec4(1.0); return; }
  vec3 o = texture(tOro, vU).rgb; float co = textureLod(tOro, vU, 0.0).b; if (co < vK.x && vK.x > 0.0) discard;   // i cocci caduti
  vec3 r = texture(tRil, vU).rgb; vec2 xy = r.xy * 2.0 - 1.004; vec4 Q = normalize(vQ); vec3 n = normalize(gira(Q, vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.03))))), e = uOcchio - vP, V = normalize(e); if (!gl_FrontFacing) n = -n;
  float buio = o.g, oro = o.r * (1.0 - buio), ca = r.z, tr = trema(vP); vec2 gu = stanza(vec2(1.0), uStanza, vP); float fu = sh(vF, n) * tr * gu.x, fr = sh(vG, n) * gu.y; vec3 c = mix(vec3(0.80, 0.775, 0.73), vec3(0.70, 0.72, 0.76), rum(vec2(vK.y * 7.0, vK.y * 3.0) + vU * 0.7).g) * (0.16 + 0.84 * ca * ca * 1.12);
  float sp = smoothstep(0.35, 0.8, rum(vU * 1.7 + vK.y * 5.0).g); c *= mix(1.0, 0.80, sp * (1.0 - ca * 0.6)); c = mix(c, vec3(1.0, 0.66, 0.24), oro);
  fu = fu / (1.0 + fu * 0.55); vec3 li = fuoco(fu) + freddo(fr) + uNotteC * ca + lampi(vP, n) * ca; vec3 col = c * li;
  // smalto: riflesso largo del fuoco e un velo del freddo di taglio
  vec3 R = reflect(-V, n), D = normalize(vF.yzw + 1e-4), H = normalize(V + D); float fz = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0), dr = clamp(length(vF.yzw) / max(vF.x, 1e-3), 0.0, 1.0); vec3 sm = uCaldo * sh(vF, R) * tr + uGelo * sh(vG, R); col += sm * fz * 0.55 * ca * (1.0 - buio); float p = pow(max(dot(n, H), 0.0), 70.0); col += uCaldo * vF.x * dr * p * 2.2 * (1.0 - buio) * mix(vec3(0.5), vec3(1.0, 0.66, 0.24) * 1.6, oro); col += sm * oro * vec3(1.0, 0.66, 0.24) * 0.55;
  float on = smoothstep(0.80, 1.0, rum(vP.xz * 0.045 + vec2(uTempo * 0.016, vP.y * 0.05)).g * 1.35); col += vec3(1.0, 0.56, 0.16) * oro * (0.10 + 1.5 * on);   // ogni tanto l'oro si accende, a onde
  col *= 1.0 - buio * 0.985; if (uLunaCol.b > 0.0) col += uLunaCol * luna(vP) * c * max(dot(n, uLunaV), 0.0) * (1.0 - buio);
  scrivi(nebbia(col, vP)); }`;

// ---- la maschera che un nemico porta sul viso: stessa porcellana, ma con le luci comuni del motore, quindi va in ogni luogo. uViso: oro acceso, brace negli occhi, cocci caduti, spenta ----
export const VERT_VISO = `in vec3 position; in vec2 uv; out vec3 vP; out vec2 vU; out float vY;
void main() { vU = uv; vY = position.y * 27.0; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export const FRAG_VISO = `uniform sampler2D tRil, tOro; uniform mat4 modelMatrix; uniform vec4 uViso; in vec3 vP; in vec2 vU; in float vY;
void main() { if (uViso.z > 0.0 && textureLod(tOro, vU, 0.0).b < uViso.z) discard; if (PASSATA_OMBRA) { oCol = vec4(1.0); return; }
  vec3 o = texture(tOro, vU).rgb, r = texture(tRil, vU).rgb, V = normalize(uOcchio - vP), ng = normalize(modelMatrix[2].xyz); vec2 xy = r.xy * 2.0 - 1.004; vec3 n = normalize(mat3(modelMatrix) * vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.03)))); bool dentro = !gl_FrontFacing; if (dentro) { n = -n; ng = -ng; }
  float buio = dentro ? 0.0 : o.g, oro = dentro ? 0.0 : smoothstep(0.30, 0.62, o.r) * (1.0 - buio), ca = dentro ? 0.35 : r.z, l = ombra(vP, ng), k = smoothstep(-0.22, 0.95, dot(n, uSole)) * l, nv = clamp(dot(n, V), 0.0, 1.0), sp = smoothstep(0.35, 0.8, rum(vU * 1.7 + 0.31).g);
  vec3 c = mix(vec3(0.76, 0.735, 0.695), vec3(0.64, 0.66, 0.70), rum(vU * 0.9).g) * (0.20 + 0.80 * ca * ca * 1.12) * mix(1.0, 0.82, sp * (1.0 - ca * 0.6));
  vec3 li = ambiente(n) * mix(0.50, 1.12, ca) + uLuce * k * mix(ca, 1.0, 0.5) + lampade(vP, n) * mix(ca, 1.0, 0.3) + uRiempi * vec3(0.62, 0.55, 0.48) * (0.18 + 0.82 * nv * nv) * (1.0 - k) * ca * ca, col = c * li;
  vec3 R = reflect(-V, n), H = normalize(V + uSole); float fz = 0.04 + 0.96 * pow(1.0 - nv, 5.0); col += ((ambiente(R) + cieloBase(R) * 0.35) * fz * 0.75 + lampade(vP, R) * (0.05 + fz) + uLuce * l * pow(max(dot(n, H), 0.0), 90.0) * 1.5) * ca * (dentro ? 0.2 : 1.0);
  // l'oro: metallo, e un respiro di luce; uViso.x lo accende (colpo in arrivo, ira, rottura)
  float re = 0.5 + 0.5 * sin(uTempo * 1.4 + vY), lume = 0.10 + 0.20 * re * re + uViso.x * 4.0; vec3 me = vec3(1.0, 0.62, 0.23) * (ambiente(R) * 0.9 + uLuce * l * (0.12 + 2.2 * pow(max(dot(R, uSole), 0.0), 6.0)) + lampade(vP, R) * 1.1) + vec3(1.0, 0.50, 0.13) * lume;
  col = mix(col, me, oro) + c * vec3(1.0, 0.50, 0.15) * textureLod(tOro, vU, 3.6).r * (1.0 - oro) * (dentro ? 0.0 : 0.04 + uViso.x * 1.3);
  // gli occhi: vuoti, oppure con una brace in fondo
  col *= 1.0 - buio * 0.985; if (uViso.y > 0.0 && !dentro) { float b = textureLod(tOro, vU, 4.3).g + (rum(vU * 5.0 + vec2(0.0, -uTempo * 0.05)).g - 0.5) * 0.30; col += (vec3(0.30, 0.016, 0.003) * smoothstep(0.35, 0.85, b) + vec3(1.35, 0.23, 0.030) * smoothstep(0.78, 1.02, b)) * buio * uViso.y * (0.85 + 0.15 * sin(uTempo * 7.3)); }
  scrivi(nebbia(col, vP)); }`;

// ---- candele: la cera si illumina da dentro vicino alla fiamma ----
export const VERT_CERA = `in vec3 position; in vec4 iP; in vec2 iD; out vec3 vP, vN; out vec2 vH; void main() { float a = position.x, t = position.y, h = iP.w, r = iD.x * position.z * (1.0 + 0.10 * sin(a * 3.0 + iD.y * 20.0) * (1.0 - t * 0.5)), y = t * h + (t > 0.9 ? 0.010 * sin(a * 2.0 + iD.y * 31.0) + 0.006 * sin(a * 5.0 + iD.y * 9.0) : 0.0) * min(1.0, h * 8.0); if (position.z < 0.75 && t > 0.9) y -= iD.x * 0.35; vN = normalize(vec3(sin(a), position.z < 0.75 ? 1.2 : 0.1, cos(a))); vP = iP.xyz + vec3(sin(a) * r, y, cos(a) * r); if (iD.y >= 2.0) vP.y += sin(uTempo * 0.9 + iD.y * 30.0) * 0.008; vH = vec2(h - y, iD.x); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export const FRAG_CERA = `${COMUNE}
in vec3 vP, vN; in vec2 vH; void main() { if (PASSATA_OMBRA) discard; vec3 n = normalize(vN), V = normalize(uOcchio - vP); float g = exp(-max(vH.x, 0.0) * 15.0), t = trema(vP); vec3 c = vec3(0.86, 0.74, 0.56) * (uNotteC * 1.8 + uCaldo * (0.052 + 0.07 * max(n.y, 0.0)) + lampi(vP, n)); c += vec3(1.0, 0.54, 0.20) * exp(-max(vH.x, 0.0) * 4.5) * t * 0.40 + vec3(1.0, 0.42, 0.10) * g * t * 1.7 + vec3(1.0, 0.62, 0.26) * exp(-max(vH.x, 0.0) * 60.0) * t * 1.6; c += vec3(1.0, 0.5, 0.2) * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.10; scrivi(nebbia(c, vP)); }`;
// ---- fiamme: una lingua che trema, il blu alla base, l'alone attorno ----
export const VERT_FIAMMA = `in vec2 position; in vec4 iP; in vec2 iD; uniform float uAlto; out vec2 vU; out vec3 vK; out float vLungi; void main() { bool br = iD.y > 8.0; float s = br ? iD.x : 0.052 + iD.x * 0.30, sm = fract(iD.y * 7.13); vec3 b = iP.xyz + vec3(0.0, iP.w, 0.0); if (iD.y >= 2.0 && !br) b.y += sin(uTempo * 0.9 + iD.y * 30.0) * 0.008; vec3 v = uOcchio - b; vec3 dx = normalize(vec3(v.z, 0.0, -v.x)), dy = normalize(mix(vec3(0.0, 1.0, 0.0), normalize(cross(normalize(v), dx)), 0.25)); float vento = (rum(vec2(uTempo * 0.35 + sm, sm * 3.0)).r - 0.5); vU = position;
#ifdef ALONE
  float R = br ? 2.6 : 0.42 + iD.x * 2.0; vec3 p = b + vec3(0.0, s * 0.9, 0.0) + normalize(v) * min(0.22, length(v) * 0.4) + (dx * position.x + normalize(cross(normalize(v), dx)) * position.y) * R;
#else
  vec3 p = b + dx * (position.x * s * (br ? 1.25 : 0.62) + vento * s * 0.5 * max(position.y + 1.0, 0.0)) + dy * (position.y * 0.5 + 0.44) * s * 2.1;
#endif
  vLungi = br ? smoothstep(0.9, 2.6, length(v)) : smoothstep(0.15, 0.55, length(v)); vK = vec3(sm, br ? 1.0 : 0.0, s); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;   // vicino all'obiettivo la fiamma svanisce
export const FRAG_FIAMMA = `in vec2 vU; in vec3 vK; in float vLungi; void main() { if (PASSATA_OMBRA) discard; bool br = vK.y > 0.5; float t = uTempo * (br ? 1.0 : 0.75) + vK.x * 13.0;
#ifdef ALONE
  float l = length(vU); if (l > 1.0) discard; float a = pow(1.0 - l, 3.0) * (0.86 + 0.28 * rum(vec2(t * 0.5, vK.x)).r); oCol = vec4(vec3(1.0, 0.44, 0.13) * a * (br ? 0.26 : 0.105) * (0.35 + 0.65 * vLungi), 0.0);
#else
  float y = vU.y * 0.5 + 0.5; vec2 q = vU; float a; vec3 c;
  if (br) { // fuoco grande: lingue che salgono e si strappano, il cuore resta nella coppa
    float n1 = rum(vec2(q.x * 0.12 + vK.x, y * 0.15 - t * 0.46)).g, n2 = rum(vec2(q.x * 0.30 - vK.x, y * 0.30 - t * 0.98)).g, n3 = rum(vec2(q.x * 0.62 + 0.3, y * 0.5 - t * 1.7)).g; q.x += (n1 - 0.5) * 1.5 * y; float w = 0.74 * sqrt(smoothstep(-0.02, 0.16, y)) * (1.0 - 0.45 * y); float d = (1.0 - abs(q.x) / max(w, 0.02)) * 1.15 - y * 0.95 - (n2 * 0.62 + n3 * 0.38 - 0.42) * (0.35 + 3.1 * y);
    a = smoothstep(0.0, 0.34, d) * smoothstep(1.0, 0.80, abs(vU.x)) * smoothstep(1.0, 0.72, y); if (a < 0.004) discard; c = mix(vec3(1.0, 0.20, 0.025), vec3(1.0, 0.50, 0.12), smoothstep(0.05, 0.45, d)); c = mix(c, vec3(1.0, 0.80, 0.44), smoothstep(0.42, 0.95, d)); c *= 2.0 + 3.4 * smoothstep(0.2, 0.9, d); }
  else { float n = rum(vec2(q.x * 0.10 + vK.x, y * 0.13 - t * 0.55)).r - 0.5, m = rum(vec2(q.x * 0.22 - vK.x, y * 0.30 - t * 1.05)).g - 0.5; q.x += (n * 0.9 + m * 0.5) * y * 0.35; float w = 0.46 * pow(y + 0.02, 0.45) * pow(max(1.0 - y, 0.0), 0.62) * 1.7, d = abs(q.x) / max(w, 0.01); a = smoothstep(1.0, 0.45, d) * smoothstep(0.0, 0.08, y); if (a < 0.004) discard; c = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.78, 0.40), smoothstep(1.0, 0.15, d + y * 0.35)) * 7.0; c = mix(c, vec3(0.10, 0.22, 1.0) * 1.3, smoothstep(0.20, 0.02, y) * 0.8); }
  oCol = vec4(c * a, a * (br ? 0.55 : 0.25)) * vLungi;
#endif
}`;
// ---- faville che salgono dai bracieri ----
export const VERT_FAVILLE = `in vec2 position; in vec4 iP; in vec2 iS; out vec2 vU; out float vA; void main() { float d = 1.6 + iS.x * 2.2, t = fract(uTempo / d + iS.y), s = floor(uTempo / d + iS.y); vec2 h = fract(sin(vec2(iS.x * 91.7 + s * 12.9, iS.y * 47.3 + s * 78.2)) * 4375.85); float a = h.x * 6.283; vec3 p = iP.xyz + vec3(cos(a), 0.0, sin(a)) * (0.08 + 0.22 * h.y) * iP.w; p.y += 0.25 + t * (1.4 + 1.8 * h.x); p.xz += (vec2(sin(uTempo * 1.9 + iS.x * 40.0), cos(uTempo * 1.6 + iS.y * 37.0)) * 0.16 + (h - 0.5) * 0.9) * t; vA = smoothstep(0.0, 0.08, t) * (1.0 - t) * (0.55 + 0.45 * sin(uTempo * 17.0 + iS.x * 60.0)); vec3 v = normalize(uOcchio - p), x = normalize(vec3(v.z, 0.0, -v.x)), y = cross(v, x); vU = position; p += (x * position.x + y * position.y * 1.7) * (0.007 + 0.008 * h.y) * (1.0 - t * 0.5); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
export const FRAG_FAVILLE = `in vec2 vU; in float vA; void main() { if (PASSATA_OMBRA) discard; float l = dot(vU, vU); if (l > 1.0) discard; oCol = vec4(vec3(1.0, 0.42, 0.10) * 9.0 * (1.0 - l) * vA, 0.0); }`;
// ---- i fasci sotto i buchi: un velo che si vede solo dove lo sguardo ne attraversa tanto ----
export const VERT_FASCIO = `in vec3 position; in vec4 iP; in vec2 iF; out vec3 vP; out vec4 vD; void main() { float y = position.y, r = iP.w * mix(1.55, 0.92, y); vec3 d = vec3(position.x, 0.0, position.z * iF.y); vP = vec3(iP.x, mix(-0.05, iP.y, y) + (iP.z > 50.0 ? (1.0 - y) * -3.0 : 0.0), iP.z) + d * r; vD = vec4(normalize(vec3(position.x, 0.10, position.z / iF.y)), y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export const FRAG_FASCIO = `${COMUNE}
in vec3 vP; in vec4 vD; void main() { if (PASSATA_OMBRA) discard; vec3 V = uOcchio - vP; float l = length(V); V /= l; float f = pow(abs(dot(normalize(vD.xyz), V)), 2.6), y = vD.w; vec2 a = normalize(vD.xz); float st = rum(a * 0.19 + vec2(y * 0.045, uTempo * 0.004)).g * 0.65 + rum(a * 0.47 + vec2(uTempo * 0.006, y * 0.09)).r * 0.35, ne = rum(vP.xz * 0.05 + vec2(vP.y * 0.05 - uTempo * 0.010, 0.0)).g; f *= smoothstep(0.32, 0.72, st) * 0.8 + 0.2; f *= (0.5 + 0.9 * ne) * smoothstep(0.0, 0.16, y) * mix(0.35, 1.0, y) * smoothstep(0.3, 2.2, l); oCol = vec4(uGelo * f * 0.052, 0.0); }`;
// ---- le porte: un viso di porcellana a cocci. uK: 0 chiusa; fino a 0.3 l'oro si accende dal cuore verso i bordi; poi i cocci si staccano e restano sospesi attorno all'arco ----
const GIRA = `vec3 gira(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
export const VERT_PORTA = `uniform sampler2D tCocci; uniform float uK; uniform vec4 uTela; uniform vec3 uForma; in vec3 position; in vec3 normal; in vec2 k; in vec4 c; in vec3 v; out vec3 vP, vN, vV; out vec2 vU; out vec3 vC; flat out vec4 vQ; flat out vec2 vI; ${GIRA}
void main() { int i = int(k.y + 0.5); vec4 A = texelFetch(tCocci, ivec2(0, i), 0), B = texelFetch(tCocci, ivec2(1, i), 0), C = texelFetch(tCocci, ivec2(2, i), 0); float id = float(i), s = clamp((uK - 0.24 - A.w * 0.28) / 0.48, 0.0, 1.0), t = s * s * (3.0 - 2.0 * s), tr = smoothstep(0.10, 0.24 + A.w * 0.28, uK) * (1.0 - smoothstep(0.0, 0.25, s)) * step(0.001, uK), vivo = smoothstep(0.55, 1.0, s);
  float h = (C.w * t + vivo * 0.22 * sin(uTempo * 0.37 + id * 2.1)) * 0.5; vec4 q = vec4(C.xyz * sin(h), cos(h)); vec3 p = gira(q, position - A.xyz) * mix(1.0, B.w, t), o = mix(A.xyz, B.xyz, t); o.z -= sin(t * 3.14159) * 0.55 * uForma.x * 0.5; o += sin(uTempo * vec3(61.0, 73.0, 67.0) + id * vec3(3.0, 5.0, 1.0)) * 0.0045 * tr; o.y += vivo * 0.075 * sin(uTempo * 0.62 + id * 1.7); o.x += vivo * 0.03 * sin(uTempo * 0.41 + id * 2.9);
  vP = o + p; vN = normal; vU = uTela.xy + vec2((uForma.x - position.x) / (2.0 * uForma.x), (position.y - uForma.z) / uForma.y) * uTela.zw; vQ = q; vC = c.xyz; vV = v * 2.0 - 1.004; vI = vec2(k.x, s); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
export const FRAG_PORTA = `${COMUNE}${GIRA}
uniform sampler2D tRil, tOro; uniform float uK; in vec3 vP, vN, vV, vC; in vec2 vU; flat in vec4 vQ; flat in vec2 vI;
void main() { if (PASSATA_OMBRA) { oCol = vec4(1.0); return; } bool taglio = vI.x > 1.5, dietro = vI.x > 0.5 && !taglio; vec3 r = texture(tRil, vU).rgb, o = texture(tOro, vU).rgb; vec2 xy = r.xy * 2.0 - 1.004; vec3 n = taglio ? normalize(vN) : vec3(-xy.x, xy.y, -sqrt(max(1.0 - dot(xy, xy), 0.03))); if (dietro) n = -n; n = normalize(gira(normalize(vQ), n));
  vec3 V = normalize(uOcchio - vP); vec2 fr = stacco(decod(vC.xy)); float ao = vC.z, f = min(length(vV), 1.0), ca = taglio ? 1.0 : dietro ? mix(1.0, 1.0 - r.z, 0.5) : r.z, tr = trema(vP), oro = taglio ? 1.0 : smoothstep(0.30, 0.62, o.r); vec3 D = f > 0.02 ? normalize(vV) : n;
  float k1 = max(dot(n, D), 0.0), q = fr.x * (1.0 - f + f * k1 * 1.9) * tr; q = q / (1.0 + q * 0.4); vec3 c = mix(vec3(0.80, 0.775, 0.73), vec3(0.62, 0.65, 0.70), smoothstep(0.45, 0.85, o.b)) * (0.10 + 0.95 * ca * ca); c = mix(c, vec3(0.30, 0.27, 0.23), smoothstep(0.62, 0.95, o.b) * (1.0 - ca) * 0.8);
  vec3 li = q * uCaldo * 1.9 + (fr.y + 0.045 * smoothstep(-0.2, 0.9, n.y + 0.35 * n.x)) * uGelo * (0.55 + 0.45 * n.y) + uNotteC * (0.6 + 0.4 * n.y) * (0.4 + 0.6 * ao) + lampi(vP, n) * 0.5; vec3 col = c * li, R = reflect(-V, n), H = normalize(V + D); float fz = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  col += (uCaldo * fr.x * tr * (0.3 + 1.2 * pow(max(dot(R, D), 0.0), 3.0)) + uGelo * fr.y * (0.5 + 0.5 * R.y)) * fz * 0.6 * ca + uCaldo * fr.x * f * pow(max(dot(n, H), 0.0), 60.0) * 1.8 * ca;
  // l'oro nelle crepe
  float fase = taglio ? 0.4 : o.g, acceso = smoothstep(0.0, 0.10, uK / 0.30 - fase * 0.90), fronte = acceso * exp(-max(uK / 0.30 - fase * 0.90, 0.0) * 1.1), sta = smoothstep(0.35, 1.0, vI.y); vec3 G0 = vec3(1.0, 0.62, 0.23); float respiro = 0.5 + 0.5 * sin(uTempo * 0.9 - fase * 7.0); float luce = 0.10 + 0.22 * respiro * respiro + acceso * mix(2.6, taglio ? 0.55 : 0.60, sta) + fronte * 5.5;
  vec3 me = G0 * (uCaldo * fr.x * (0.25 + 2.6 * pow(max(dot(R, D), 0.0), 4.0)) + uGelo * fr.y * 0.4 + uNotteC) + vec3(1.0, 0.50, 0.13) * luce; col = mix(col, me, oro); if (!taglio) { float al = textureLod(tOro, vU, 3.6).r * 0.7 + textureLod(tOro, vU, 5.2).r * 0.6; col += c * vec3(1.0, 0.50, 0.15) * al * luce * mix(0.42, 0.30, sta) * (1.0 - oro); }
  if (uLunaCol.b > 0.0) col += uLunaCol * luna(vP) * c * max(dot(n, uLunaV), 0.0) * 0.6; scrivi(nebbia(col, vP)); }`;

// ---- acqua ferma: specchio vero, fondo che si piega, cerchi dove cade una goccia o si cammina ----
export const VERT_ACQUA = 'in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
export const FRAG_ACQUA = `${COMUNE}${FRAG_PROF}
uniform sampler2D tSpecchio; uniform samplerCube tCubo; uniform vec4 uSpec, uCubo; uniform mat4 uMatS; uniform vec4 uAnelli[8]; in vec3 vP;
vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
vec2 pende(vec2 p, float s, vec2 v, float a) { vec2 q = p * s + v * uTempo; const float e = 3.0 / 256.0; float o = rum(q).r; return vec2(rum(q + vec2(e, 0.0)).r - o, rum(q + vec2(0.0, e)).r - o) / e * s * a; }
vec2 cerchi(vec2 p, float cel, float ogni) { vec2 g = vec2(0.0); vec2 c = floor(p / cel); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = c + vec2(i, j); float t = uTempo / ogni + h2(k + 3.0).x, n = floor(t); vec2 r = h2(k + n * 17.0); t = (t - n) * ogni; if (t > 2.6) continue; vec2 q = p - (k + 0.15 + 0.7 * r) * cel; float l = length(q), x = l - t * 0.55; g += q / max(l, 0.02) * sin(x * 42.0) * exp(-x * x * 90.0) * exp(-t * 1.4) * 0.16; } return g; }
// l'acqua dell'altro piano, vista da lontano: lo specchio e' uno solo, qui il riflesso della sala delle colonne si calcola (candele ai piedi delle colonne, bracieri e arco in fondo)
vec3 lontano(vec3 p, vec3 r) { vec3 c = vec3(0.007, 0.015, 0.042); if (p.y > -1.0) return c; float tx = (3.9 * (r.x < 0.0 ? -1.0 : 1.0) - p.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), tz = (76.6 - p.z) / max(r.z, 1e-4);
  if (tx < tz) { vec3 h = p + r * tx; float a = h.y + 3.0, k = 0.5 + 0.5 * cos((h.z - 52.4) * 1.5449); return c + vec3(0.62, 0.27, 0.075) * (0.12 + k * k * k) * exp(-a * 1.15); }
  vec3 h = p + r * tz; float a = h.y + 3.0, x = abs(h.x), arco = smoothstep(2.15, 1.95, x) * smoothstep(5.0, 4.2, a + x * x * 0.35); vec2 b = vec2(x - 2.75, a - 1.45); return c + vec3(0.030, 0.070, 0.165) * arco * (0.4 + 0.25 * a) + vec3(2.3, 1.05, 0.32) * exp(-dot(b, b) * 7.0) + vec3(0.30, 0.13, 0.035) * (1.0 - arco) * exp(-a * 0.55); }
void main() { if (PASSATA_OMBRA) discard; float mia = profMia(), sotto = profSotto(); if (sotto < mia - 0.002) discard; vec3 e = uOcchio - vP; float d = length(e); vec3 v = e / d; if (v.y < 0.0) discard; vec2 p = vP.xz;
  vec2 g = pende(p, 0.10, vec2(0.0035, 0.0022), 0.010) + pende(p, 0.31, vec2(-0.008, 0.006), 0.0035); g += cerchi(p, 2.7, 9.0);
  for (int i = 0; i < 8; i++) { float w = uAnelli[i].w; if (w <= 0.0) continue; vec2 q = p - uAnelli[i].xy; float l = max(length(q), 0.02), x = l - uAnelli[i].z; g += q / l * sin(x * 24.0) * exp(-x * x * 26.0) * w * 0.22; }
  vec2 dim = vec2(textureSize(uSotto, 0)), uv = gl_FragCoord.xy / dim; float k = 1.0 / max(mia, 0.5), sp = max(sotto - mia, 0.0), raggio = d / max(mia, 0.01), giu = sp * raggio * v.y; vec2 sv = -g * k * min(sp, 1.0) * vec2(0.6 * dim.y / dim.x, 0.6); float z2 = dist(textureLod(uProf, uv + sv, 0.0).r); if (z2 < mia) { sv = vec2(0.0); z2 = sotto; } vec3 fondo = textureLod(uSotto, uv + sv, 0.0).rgb; float t = max(z2 - mia, 0.0) * raggio;
  fondo *= exp(-t * vec3(1.55, 0.95, 0.70)) * 0.82; fondo = mix(vec3(0.004, 0.011, 0.026) * (1.0 + uGelo.b), fondo, exp(-t * 0.8));
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); float nv = max(dot(n, v), 0.0), fr = 0.03 + 0.97 * pow(1.0 - nv, 4.2); fr = clamp(fr * 1.10 + 0.045, 0.0, 1.0);
  vec3 r = reflect(-v, n), rif; r.y = abs(r.y);
  if (uSpec.x > 0.5 && abs(vP.y - uSpec.y) > 1.0) rif = lontano(vP, r);
  else if (uSpec.x > 0.5) { vec4 q = uMatS * vec4(vP, 1.0); vec2 s = q.xy / q.w - g * vec2(0.16, 0.42) * mix(0.35, 1.0, clamp(k * 3.0, 0.0, 1.0)); float sf = 0.0016 + 0.004 * k; rif = (textureLod(tSpecchio, clamp(s, 0.002, 0.998), 0.0).rgb * 2.0 + textureLod(tSpecchio, clamp(s + vec2(0.0, sf), 0.002, 0.998), 0.0).rgb + textureLod(tSpecchio, clamp(s - vec2(0.0, sf), 0.002, 0.998), 0.0).rgb) * 0.25; }
  else { vec3 a = vP - uCubo.xyz, ir = 1.0 / (r + 1e-5), t1 = (vec3(uCubo.w, 9.0, uCubo.w) - a) * ir, t2 = (-vec3(uCubo.w, 1.0, uCubo.w) - a) * ir, tm = max(t1, t2); float tt = min(min(tm.x, tm.y), tm.z); rif = textureLod(tCubo, a + r * clamp(tt, 0.0, 40.0), 0.0).rgb; }
  vec3 c = mix(fondo, rif, fr); if (uLunaCol.b > 0.0) { float lm = luna(vP); if (lm > 0.0) { vec3 H = normalize(v + uLunaV); float o = uOmbraK.y > 0.01 ? ombra(vP, vec3(0.0, 1.0, 0.0)) : 1.0; c += uLunaCol * lm * mix(1.0, o, uOmbraK.y) * (pow(max(dot(normalize(vec3(-g.x * 1.5, 1.0, -g.y * 1.5)), H), 0.0), 500.0) * 6.0 + 0.020); } }
  c += lampi(vP, vec3(0.0, 1.0, 0.0)) * 0.05; float a = smoothstep(0.0, 0.016, giu); a *= 0.985; oCol = vec4(nebbia(c, vP) * a, a); }`;

// ---- il raggio: polvere e umidita' illuminate dalla luna, col buio di chi ci passa dentro ----
export const VERT_RAGGIO = 'in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
export const FRAG_RAGGIO = `${COMUNE}${FRAG_PROF}
in vec3 vP; uniform float uForza; void main() { if (PASSATA_OMBRA) discard; vec3 o = uOcchio, w = vP - o; float lung = length(w); vec3 v = w / lung; float fine = min(lung, profSotto() * lung / max(profMia(), 0.01)); vec3 A = uLunaV, q = o - uBuco.xyz, a = v - A * dot(v, A), b = q - A * dot(q, A); float R = uBuco.w * 1.24, aa = dot(a, a), bb = dot(a, b), cc = dot(b, b) - R * R, de = bb * bb - aa * cc; if (de < 0.0) discard; de = sqrt(de); float t0 = max((-bb - de) / aa, 0.0), t1 = min((-bb + de) / aa, fine); if (v.y > 0.0) t1 = min(t1, (uBuco.y - o.y) / v.y); if (t1 <= t0) discard;
  const int N = 14; float dt = (t1 - t0) / float(N), s = 0.0, di = ign(gl_FragCoord.xy); for (int i = 0; i < N; i++) { vec3 p = o + v * (t0 + (float(i) + di) * dt); float l = luna(p); if (l < 0.01) continue; vec2 r = p.xz + A.xz * (uBuco.y - p.y) / A.y - uBuco.xz; float st = rum(r * 0.055 + uTempo * vec2(0.0016, -0.0011)).g, ne = rum(p.xz * 0.05 + vec2(p.y * 0.06 - uTempo * 0.010, uTempo * 0.006)).g; l *= (0.25 + 1.1 * smoothstep(0.30, 0.75, st)) * (0.45 + 1.0 * ne) * mix(0.55, 1.25, smoothstep(-3.0, 15.0, p.y)); if (uOmbraK.y > 0.01) l *= mix(1.0, ombraVeloce(p), uOmbraK.y); s += l * dt; }
  float fa = 0.45 + 0.9 * pow(max(dot(v, A), 0.0), 3.0); oCol = vec4(uLunaCol * s * fa * 0.016 * uForza, 0.0); }`;
export const VERT_POLVERE = `${''}in vec2 position; in vec4 iS; uniform vec4 uScatola; uniform vec3 uCentro; out vec2 vU; out float vA; out vec3 vP; void main() { vec3 q = iS.xyz + vec3(sin(uTempo * 0.05 + iS.w * 50.0) * 0.03, -uTempo * (0.004 + 0.006 * iS.w), cos(uTempo * 0.043 + iS.w * 31.0) * 0.03); vec3 b = uScatola.xyz; q = fract(q - uCentro / b) - 0.5; vec3 p = uCentro + q * b; vA = smoothstep(0.5, 0.36, abs(q.x)) * smoothstep(0.5, 0.36, abs(q.z)) * smoothstep(0.5, 0.40, abs(q.y)) * (0.5 + 0.5 * sin(uTempo * (0.6 + iS.w) + iS.w * 60.0)); vec3 v = normalize(uOcchio - p), x = normalize(vec3(v.z, 0.0, -v.x)), y = cross(v, x); float s = uScatola.w * (0.5 + iS.w); vP = p; vU = position; p += (x * position.x + y * position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
export const FRAG_POLVERE = `${COMUNE}${FRAG_PROF}
uniform vec3 uPolC; in vec2 vU; in float vA; in vec3 vP; void main() { if (PASSATA_OMBRA) discard; float l = dot(vU, vU); if (l > 1.0) discard; float z = profMia(), k = smoothstep(0.0, 0.25, profSotto() - z) * smoothstep(0.8, 2.6, z); vec3 c = uPolC * 0.35 + uLunaCol * (uLunaCol.b > 0.0 ? luna(vP) : 0.0) * 0.75; oCol = vec4(c * (1.0 - l) * (1.0 - l) * 1.25 * vA * k, 0.0); }`;
// ---- la notte vista dal buco ----
export const FRAG_NOTTE = `${COMUNE}
in vec3 vP; vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
void main() { if (PASSATA_OMBRA) discard; vec3 v = normalize(vP - uOcchio); float m = dot(v, uLunaV); vec3 c = mix(vec3(0.020, 0.045, 0.120), vec3(0.006, 0.013, 0.042), clamp(v.y, 0.0, 1.0)); vec2 q = v.xz / (v.y + 0.25); float nu = rum(q * 0.10 + uTempo * vec2(0.0008, 0.0003)).g * 0.65 + rum(q * 0.31 - uTempo * vec2(0.0012, 0.0)).g * 0.35, k = smoothstep(0.46, 0.80, nu); vec3 s = v * 70.0, i = floor(s), h = h3(i); float st = step(0.965, h.x) * smoothstep(0.30, 0.0, length(fract(s) - 0.3 - 0.4 * h)) * (0.5 + h.z); c += vec3(0.75, 0.86, 1.0) * st * 1.6 * (1.0 - k); vec3 X = normalize(cross(uLunaV, vec3(0.0, 0.0, 1.0))), Y = cross(X, uLunaV); vec2 dm = vec2(dot(v, X), dot(v, Y)) / 0.046; float r = length(dm), di = smoothstep(1.0, 0.95, r) * step(0.0, m); float cr = rum(dm * 0.16 + 0.3).g * 0.6 + rum(dm * 0.45 + 0.1).b * 0.25; vec3 lu = vec3(0.86, 0.92, 1.0) * (2.2 + 1.8 * cr); c += vec3(0.30, 0.48, 0.95) * (pow(max(m, 0.0), 60.0) * 0.45 + pow(max(m, 0.0), 700.0) * 1.0) * (1.0 - k * 0.5); c = mix(c, lu, di * (1.0 - k * 0.55)); c = mix(c, mix(vec3(0.016, 0.034, 0.085), vec3(0.32, 0.46, 0.80), pow(max(m, 0.0), 22.0)), k * 0.85); scrivi(c); }`;
