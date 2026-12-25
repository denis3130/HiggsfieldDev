// I personaggi veri: un modello intero a pelle unica mosso da 64 ossa (scritte in un foglio di numeri), con mani che si chiudono dove toccano,
// palpebre e sguardo vivi, capelli e cappuccio che seguono con un attimo di ritardo. Ha la stessa porta d'ingresso di Figura (modello.js).
// Le rotazioni delle ossa sono assolute (nello spazio della figura, a partire dal riposo): sfumare due pose non rompe mai la catena.
import * as THREE from '../../vendor/three.module.min.js';
import { materiale, b64, leggiJson, leggiTex, U, FRAG_PROF, TRASPARENTE } from './comune.js';
import { PEZZI, QUALITA } from './modello.js';

// ---------- lettura del file: numeri compressi, sciolti dal browser ----------
export async function gonfia(b) { if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* browser vecchi: si fa a mano */ } return sgonfia(b); }
function sgonfia(s) {
  let p = 0, bb = 0, bn = 0, o = new Uint8Array(s.length * 6), n = 0; const bit = (k) => { while (bn < k) { bb |= s[p++] << bn; bn += 8; } const v = bb & ((1 << k) - 1); bb >>>= k; bn -= k; return v; };
  const alb = (l) => { const c = new Uint16Array(16), f = new Uint16Array(16), y = new Uint16Array(l.length); for (const x of l) c[x]++; c[0] = 0; for (let i = 1; i < 16; i++) f[i] = f[i - 1] + c[i - 1]; l.forEach((x, i) => { if (x) y[f[x]++] = i; }); return { c, y }; };
  const sim = (h) => { let k = 0, a = 0, j = 0; for (let l = 1; l < 16; l++) { k |= bit(1); const c = h.c[l]; if (k - c < a) return h.y[j + (k - a)]; j += c; a = (a + c) << 1; k <<= 1; } throw new Error('dati rovinati'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  const posto = (k) => { if (n + k > o.length) { const q = new Uint8Array(Math.max(o.length * 2, n + k)); q.set(o); o = q; } }; let ult = 0;
  while (!ult) {
    ult = bit(1); const t = bit(2); if (t === 0) { bb = 0; bn = 0; const l = s[p] | (s[p + 1] << 8); p += 4; posto(l); o.set(s.subarray(p, p + l), n); n += l; p += l; continue; }
    let H, D; if (t === 1) { H = alb(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); D = alb(new Array(30).fill(5)); } else { const a = bit(5) + 257, d = bit(5) + 1, c = bit(4) + 4, l = new Array(19).fill(0); for (let i = 0; i < c; i++) l[ORD[i]] = bit(3); const h = alb(l), v = []; while (v.length < a + d) { const x = sim(h); if (x < 16) v.push(x); else { const w = x === 16 ? v[v.length - 1] : 0; let r = x === 16 ? 3 + bit(2) : x === 17 ? 3 + bit(3) : 11 + bit(7); while (r--) v.push(w); } } H = alb(v.slice(0, a)); D = alb(v.slice(a)); }
    for (;;) { const x = sim(H); if (x === 256) break; if (x < 256) { posto(1); o[n++] = x; continue; } const l = LB[x - 257] + bit(LX[x - 257]), y = sim(D), d = DB[y] + bit(DX[y]); posto(l); for (let i = 0; i < l; i++, n++) o[n] = o[n - d]; }
  }
  return o.subarray(0, n);
}
// differenze dal vertice prima, un piano di byte alla volta
export function sciogli(b, n, c, byte) {
  const o = byte === 1 ? new Uint8Array(n * c) : byte === 2 ? new Uint16Array(n * c) : new Uint32Array(n * c);
  for (let k = 0; k < c; k++) { const p = k * byte * n; let v = 0; if (byte === 1) for (let i = 0; i < n; i++) { v = (v + b[p + i]) & 255; o[i * c + k] = v; } else for (let i = 0; i < n; i++) { let d = b[p + i] | (b[p + n + i] << 8); if (byte === 4) d |= (b[p + 2 * n + i] << 16) | (b[p + 3 * n + i] << 24); d = (d >>> 1) ^ -(d & 1); v = v + d; o[i * c + k] = v; } }
  return o;
}

const NT = 72, SEI = ['CapF', 'CapS', 'CapD', 'CapR', 'CapT', 'Cappuccio'], DITA = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], LATI = ['Left', 'Right'];
// nomi usati dal gioco -> ossa del modello
const ALTRI = { bacino: 'Hips', vita: 'Spine', busto: 'Spine1', petto: 'Spine2', collo: 'Neck', testa: 'Head', spallaS: 'LeftShoulder', spallaD: 'RightShoulder', braccioS: 'LeftArm', braccioD: 'RightArm', avanS: 'LeftForeArm', avanD: 'RightForeArm', manoS: 'LeftHand', manoD: 'RightHand', cosciaS: 'LeftUpLeg', cosciaD: 'RightUpLeg', stincoS: 'LeftLeg', stincoD: 'RightLeg', piedeS: 'LeftFoot', piedeD: 'RightFoot', puntaS: 'LeftToeBase', puntaD: 'RightToeBase' };
const cache = new Map(); let idLibero = 40;
export function caricaAttore(id) {
  if (!cache.has(id)) cache.set(id, (async () => {
    const leggero = QUALITA.tetto < 4096 || QUALITA.lato < 1, j = await leggiJson('modelli/' + id + (leggero ? '_m' : '') + '.json'), n = j.n, giu = async (k, c, by, m = n) => sciogli(await gonfia(b64(j[k])), m, c, by), o = { aniso: 8, srgb: true }, su = leggero ? '2' : '';
    const [pos, nor, uv, si, sw, k, tCol, tTes, tOcc, ...ind] = await Promise.all([giu('pos', 4, 2), giu('nor', 4, 2), giu('uv', 2, 2), giu('si', 4, 1), giu('sw', 4, 1), giu('k', 4, 1), leggiTex(`modelli/${id}_c${su}.webp`, o), leggiTex(`modelli/${id}_t${su}.webp`, o), leggiTex(`modelli/${id}_o.webp`, { ...o, aniso: 4 }), ...j.tri.map((t, i) => giu('i' + i, 1, 4, t * 3))]);
    for (const q of ['pos', 'nor', 'uv', 'si', 'sw', 'k', 'i0', 'i1', 'i2']) delete j[q];
    const A = { position: new THREE.BufferAttribute(pos, 4, true), normal: new THREE.BufferAttribute(new Int16Array(nor.buffer), 4, true), uv: new THREE.BufferAttribute(uv, 2, true), skinIndex: new THREE.BufferAttribute(si, 4, false), skinWeight: new THREE.BufferAttribute(sw, 4, true), k: new THREE.BufferAttribute(k, 4, true) };
    const geo = ind.map((i) => { const g = new THREE.BufferGeometry(); for (const q in A) g.setAttribute(q, A[q]); g.setIndex(new THREE.BufferAttribute(i, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.5); return g; }); if (geo.length < 3) geo.unshift(geo[0]);
    // ossa: riposo, padri, spostamenti; e tutto quello che serve per polsi, dita e molle
    const N = j.riposo.length, nomi = {}, rip = new Float32Array(NT * 3), off = new Float32Array(N * 3); j.ossa.forEach((q, i) => { nomi[q] = i; }); for (const q in ALTRI) nomi[q] = nomi[ALTRI[q]];
    for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) { rip[i * 3 + a] = j.riposo[i][a]; off[i * 3 + a] = j.riposo[i][a] - (j.padri[i] < 0 ? 0 : j.riposo[j.padri[i]][a]); }
    const figli = Array.from({ length: N }, () => []); for (let i = 0; i < N; i++) for (let p = i; p >= 0; p = j.padri[p]) figli[p].push(i);
    const asse = (a, b) => { const x = rip[b * 3] - rip[a * 3], y = rip[b * 3 + 1] - rip[a * 3 + 1], z = rip[b * 3 + 2] - rip[a * 3 + 2], l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
    const bracci = LATI.map((s) => { const [S, B, F, H, BT, FT] = ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'ArmTwist', 'ForeArmTwist'].map((q) => nomi[s + q]); return { S, B, F, H, BT, FT, a: asse(B, F), b: asse(F, H) }; });
    // giunture di mezzo (spalla, gomito, anca, ginocchio): girano a meta' strada tra l'osso prima e quello dopo, cosi' la stoffa tiene il volume quando l'arto si piega
    const mezze = LATI.flatMap((s) => [['ArmMezzo', s + 'Shoulder', 'Arm'], ['ForeArmMezzo', s + 'Arm', 'ForeArm'], ['UpLegMezzo', 'Hips', 'UpLeg'], ['LegMezzo', s + 'UpLeg', 'Leg']].map(([m, p, c]) => ({ i: nomi[s + m], p: nomi[p], c: nomi[s + c] }))).filter((m) => m.i !== undefined);
    const mani = LATI.map((s) => ({ H: nomi[s + 'Hand'], dita: DITA.map((d) => ({ i: [1, 2, 3].map((q) => nomi[`${s}Hand${d}${q}`]), ...Object.fromEntries(['aperta', 'tesa', 'pugno', 'presa'].map((q) => [q, j.dita[s][q][d]])) })), manico: j.dita[s].manico }));
    return { id, j, N, NT, nomi, rip, off, figli, bracci, mezze, mani, geo, tCol, tTes, tOcc, vicino: geo[0], medio: geo[1], lontano: geo[2], alto: j.alto, raggio: 0.34 };
  })()); return cache.get(id);
}

// ---------- la pelle ----------
const VERT = `
in vec4 position; in vec4 normal; in vec2 uv; in vec4 skinIndex; in vec4 skinWeight; in vec4 k; uniform vec3 uMin, uDim; uniform sampler2D tOssa; uniform vec4 uOcS, uOcD, uPalp; out vec3 vN, vP, vR; out vec2 vUv; out vec4 vK; flat out int vZ;
void main() {
  vec3 p = uMin + position.xyz * uDim, n = normal.xyz; vR = p; vUv = uv; vZ = int(k.x * 255.0 + 0.5); vK = vec4(vZ == 8 ? 1.0 : 0.0, k.y, k.z, position.w); if (vZ == 0 && k.y > 0.5) n = normalize(mix(n, normalize(p - vec3(0.0, 1.575, -0.015)), 0.42 * smoothstep(1.50, 1.54, p.y)));
  // palpebre: girano attorno al centro dell'occhio, come quelle vere
  float w = normal.w; if (abs(w) > 0.003) { vec4 o = p.x > 0.0 ? uOcS : uOcD; float a = w * (p.x > 0.0 ? uPalp.x : uPalp.y) * uPalp.z, c = cos(a), s = sin(a); vec2 q = p.yz - o.yz; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); p.yz = o.yz + q * (1.0 + uPalp.w * abs(w) * smoothstep(0.0, 0.2, abs(a))); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); }
  ivec4 b = ivec4(skinIndex + 0.5) * 3; vec4 A = vec4(0.0), B = A, C = A; for (int i = 0; i < 4; i++) { float s = skinWeight[i]; if (s < 0.002) continue; A += s * texelFetch(tOssa, ivec2(b[i], 0), 0); B += s * texelFetch(tOssa, ivec2(b[i] + 1, 0), 0); C += s * texelFetch(tOssa, ivec2(b[i] + 2, 0), 0); }
  vec4 q = vec4(p, 1.0); vP = vec3(dot(A, q), dot(B, q), dot(C, q)); vN = vec3(dot(A.xyz, n), dot(B.xyz, n), dot(C.xyz, n)); if (PASSATA_OMBRA) vP -= normalize(vN) * 0.006; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
// lucido e trasparenza della pelle per ogni materia: pelle, felpa, calzoni, maglietta, scarpe, benda, bracciale, capelli, occhi, ciglia
// all'ombra la pelle e la stoffa non diventano viola: la luce del cielo su di lui e' un po' meno azzurra
const FRAG = `float gPelle = 0.0; vec3 riempiVivo() { return mix(uRiempi, vec3(1.0, 0.965, 0.945) * dot(uRiempi, vec3(0.2126, 0.7152, 0.0722)), 0.72) * (1.0 + 0.60 * gPelle); }   // il pannello che rischiara e' quasi bianco: all'alba la pelle in ombra non diventa arancione
#define uRiempi riempiVivo()
vec3 ambVivo(vec3 n) { vec3 a = ambiente(n); return mix(a, mix(vec3(0.96, 0.99, 1.06), vec3(1.12, 0.99, 0.89), gPelle) * dot(a, vec3(0.2126, 0.7152, 0.0722)), mix(0.35, 0.60, gPelle)); }
#define ambiente ambVivo
${PEZZI}
uniform sampler2D tTes, tOcc; uniform vec3 uIrS, uIrD; uniform vec4 uGuarda, uPalp; uniform vec3 uOcLume; uniform float uChiaro; in vec3 vN, vP, vR; in vec2 vUv; in vec4 vK; flat in int vZ;
uniform vec4 uOmbra, uFilo, uBotta; uniform vec2 uFumo;
vec3 spettro(vec3 o, vec3 n, vec3 p) {
  if (uOmbra.a <= 0.0) return o; float fr = 1.0 - abs(dot(normalize(uOcchio - p), n)), y = vR.y; vec2 q = vec2(atan(vR.z, vR.x) * 0.55, y * 1.15 - uTempo * 0.34); float a = rum(q * vec2(1.7, 0.9)).r, b = rum(q * vec2(3.1, 1.7) + 0.37).a, vene = smoothstep(0.50, 0.95, a * 0.75 + b * 0.45) * smoothstep(0.0, 0.7, y), l = dot(o, vec3(0.2126, 0.7152, 0.0722));
  vec3 nero = vec3(0.0045, 0.0060, 0.0125) + uOmbra.rgb * 0.018 * b + l * vec3(0.030, 0.036, 0.055); return mix(o, nero + uOmbra.rgb * (pow(fr, 2.8) * 1.05 + pow(fr, 7.0) * 1.15 + vene * (0.07 + uFumo.x)), uOmbra.a);
}
// un filo di luce sul contorno: nella lotta stacca chi gioca dal fondo scuro
vec3 effVivo(vec3 c, vec3 n, vec3 p, float b) { if (uBotta.a > 0.0) { float f = 1.0 - max(0.0, dot(normalize(uOcchio - p), n)); vec3 q = effetti(spettro(c, n, p), n, p, b); return mix(q, uBotta.rgb, uBotta.a * (0.30 + 0.55 * f)) + uBotta.rgb * uBotta.a * pow(f, 2.2) * 1.5; } if (uFilo.a > 0.0) c += uFilo.rgb * uFilo.a * pow(1.0 - max(0.0, dot(normalize(uOcchio - p), n)), 3.2) * (0.45 + 0.55 * smoothstep(-0.4, 0.7, n.y)); return effetti(spettro(c, n, p), n, p, b); }
#define effetti effVivo
const float LUCIDO[10] = float[10](0.30, 0.07, 0.12, 0.08, 0.40, 0.08, 0.46, 0.42, 0.6, 0.2); const float VIVA[10] = float[10](0.80, 0.0, 0.0, 0.12, 0.0, 0.16, 0.0, 0.10, 0.2, 0.0); const vec3 ALZA[11] = vec3[11](vec3(1.52, 2.10, 2.12), vec3(1.40, 1.50, 1.30), vec3(1.36, 1.46, 1.68), vec3(1.05), vec3(1.0), vec3(1.05), vec3(1.35), vec3(1.28, 1.44, 1.74), vec3(1.0), vec3(1.0), vec3(1.24, 1.42, 1.52));
// i colori che ogni materia puo' avere: da lontano i ritagli vicini nel foglio si mescolano, e un puntino bianco sulla felpa si vedrebbe
const vec3 GIU[11] = vec3[11](vec3(0.0887, 0.0369, 0.0296), vec3(0.0012, 0.0012, 0.0024), vec3(0.0009, 0.0009, 0.0009), vec3(0.1620, 0.1620, 0.1779), vec3(0.1620, 0.1500, 0.1500), vec3(0.1274, 0.1119, 0.1144), vec3(0.0000, 0.0000, 0.0000), vec3(0.0000, 0.0000, 0.0000), vec3(0.0000, 0.0000, 0.0000), vec3(0.0000, 0.0000, 0.0000), vec3(0.0130, 0.0044, 0.0037)), SU[11] = vec3[11](vec3(0.5149, 0.2961, 0.2462), vec3(0.0762, 0.0762, 0.1119), vec3(0.0723, 0.0704, 0.0782), vec3(0.6584, 0.6445, 0.6654), vec3(0.7454, 0.7157, 0.7084), vec3(0.8308, 0.7913, 0.7913), vec3(0.0802, 0.0513, 0.0513), vec3(0.0513, 0.0452, 0.0513), vec3(1.0000, 1.0000, 1.0000), vec3(0.1274, 0.1070, 0.1022), vec3(0.7011, 0.4793, 0.4452));
void main() {
  if (PASSATA_OMBRA) { oCol = vec4(1.0); return; } float bu = bucato(vR * 1.4); if (bu < 0.0) discard; int z = clamp(vZ, 0, 9);
  vec2 gx = dFdx(vUv), gy = dFdy(vUv); float lm = min(1.0, 0.0017 / max(1e-6, max(length(gx), length(gy)))); gx *= lm; gy *= lm; vec3 c = vK.y > 0.5 ? textureGrad(tTes, vUv, gx, gy).rgb : textureGrad(tCol, vUv, gx, gy).rgb, ng = normalize(vN), n = ng, v = normalize(uOcchio - vP); float ao = vK.w, gl = LUCIDO[z], ss = VIVA[z], l = ombra(vP, ng); int zc = z == 0 && vK.y > 0.5 ? 10 : z; gPelle = z == 0 ? 1.0 : 0.0; c = clamp(c, GIU[zc], SU[zc]) * mix(vec3(1.0), ALZA[zc], uChiaro); if (z == 0) { float r = c.r; c.g = max(c.g, r * 0.58); c.b = max(min(c.b, r * 0.62), r * 0.40); }
  // trama della stoffa: si vede solo da vicino
  float px = length(fwidth(vR)); if (z >= 1 && z <= 5 && z != 4) { float f = smoothstep(0.0022, 0.0004, px); if (f > 0.0) { vec2 q = vR.xy + vR.zz * vec2(0.71, 0.37); float t = z == 5 ? sin(q.x * 3100.0) * sin(q.y * 3100.0) * 0.5 + (rum(q * 9.0).a - 0.5) * 0.4 : (rum(q * 5.5).a - 0.5) * 0.9 + (rum(q * 2.1).b - 0.4) * 0.5; c *= 1.0 + t * 0.13 * f; } }
  if (vK.x > 0.5) { // occhio: bianco pulito, iride che si sposta con lo sguardo, ombra della palpebra
    bool S = vR.x > 0.0; vec3 ir = S ? uIrS : uIrD; vec2 g = uGuarda.xy * vec2(0.0050, 0.0026), d = vR.xy - ir.xy - g; float q = length(d) / ir.z, lx = (abs(vR.x) - (S ? 0.0402 : 0.0389)) / 0.0178, chiusa = S ? uPalp.x : uPalp.y;
    c = vec3(0.60, 0.555, 0.560) * (1.0 - 0.34 * smoothstep(0.35, 1.0, abs(lx))); c = mix(c, vec3(0.50, 0.25, 0.22), smoothstep(-0.72, -1.02, lx) * 0.55); vec2 t = clamp(vec2(d.x, -d.y) / (ir.z * 1.06 * uGuarda.z) * 0.5 + 0.5, 0.008, 0.992); float e = smoothstep(1.02, 0.95, q); vec3 io = textureGrad(tOcc, vec2((t.x + (S ? 0.0 : 1.0)) * 0.5, t.y), dFdx(d) * 28.0, dFdy(d) * 28.0).rgb; io *= mix(1.75, 0.35, smoothstep(0.84, 1.0, q)); c = mix(c, io, e);
    c *= 1.0 - 0.52 * smoothstep(0.0040, 0.0, 1.5957 - max(chiusa, -0.1) * 0.0098 - vR.y); vec3 n2 = normalize(mix(ng, v, 0.35)); vec3 o = c * ((ambiente(n2) + uLuce * 0.05) * 1.05 + uLuce * l * smoothstep(-0.25, 0.75, dot(n2, uSole)) * 0.82 + lampade(vP, n2) + uRiempi * (1.0 - l * 0.6));
    vec2 h = (vR.xy - ir.xy - g * 0.55) / ir.z; float lu = smoothstep(0.200, 0.125, length((h - vec2(0.44, -0.02)) * vec2(1.0, 1.15))) + 0.55 * smoothstep(0.115, 0.055, length(h - vec2(-0.40, -0.50))); o += vec3(1.0, 0.99, 0.96) * lu * (0.42 + 0.55 * lumi(uLuce) * mix(0.55, 1.0, l)) * smoothstep(0.75, 0.2, chiusa);
    if (S && uOcLume.r + uOcLume.g + uOcLume.b > 0.0) o += uOcLume * (io * 3.0 * e + 0.55 * smoothstep(0.80, 0.97, q) * smoothstep(1.12, 0.99, q) + 0.10 * smoothstep(2.0, 0.9, q)); if (uOmbra.a > 0.0) { float br = exp(-q * q * 1.6) * 2.2 + smoothstep(1.05, 0.85, q) * 0.9 + 0.35; oCol = vec4(nebbia(mix(o, (uOmbra.rgb * 1.7 + 0.25) * br * (1.0 - 0.8 * smoothstep(0.6, 1.0, chiusa)), uOmbra.a), vP), 1.0); return; }
    oCol = vec4(nebbia(effetti(o, ng, vP, bu), vP), 1.0); return; }
  if (z == 7) { // capelli: ciocche che prendono la luce ad anello
    vec3 su = normalize(vec3(0.0, 1.0, 0.0) - ng * ng.y + 1e-4), h = normalize(v + uSole); float t = dot(su, h), s = sqrt(max(0.0, 1.0 - t * t)), r = rum(vR.xz * 7.0 + vR.y * 0.6).r; vec3 o = luceViva(c, n, ng, vP, l, ao, 0.18, ss); o += uLuce * l * (pow(s, 70.0 + 90.0 * r) * 0.16 + pow(s, 14.0) * 0.045) * (c * 2.0 + vec3(0.17, 0.23, 0.36)) * ao * smoothstep(-0.2, 0.5, dot(ng, uSole)); oCol = vec4(nebbia(effetti(o, ng, vP, bu), vP), 1.0); return; }
  vec3 o = luceViva(c, n, ng, vP, l, ao, gl, ss); oCol = vec4(nebbia(effetti(o, ng, vP, bu), vP), 1.0);
}`;

// ---------- conti con le rotazioni (x, y, z, w) dentro un vettore lungo ----------
export const qPer = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
export const qSfuma = (o, i, a, j, b, k, t) => { let c = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3], s = 1; if (c < 0) { c = -c; s = -1; } let p, q; if (c > 0.9995) { p = 1 - t; q = t; } else { const h = Math.acos(c), d = 1 / Math.sin(h); p = Math.sin((1 - t) * h) * d; q = Math.sin(t * h) * d; } q *= s; const x = a[j] * p + b[k] * q, y = a[j + 1] * p + b[k + 1] * q, z = a[j + 2] * p + b[k + 2] * q, w = a[j + 3] * p + b[k + 3] * q, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const qMat = (q, i, m, k) => { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3], x2 = x + x, y2 = y + y, z2 = z + z, a = x * x2, b = x * y2, c = x * z2, d = y * y2, e = y * z2, f = z * z2, g = w * x2, h = w * y2, l = w * z2; m[k] = 1 - d - f; m[k + 1] = b - l; m[k + 2] = c + h; m[k + 3] = b + l; m[k + 4] = 1 - a - f; m[k + 5] = e - g; m[k + 6] = c - h; m[k + 7] = e + g; m[k + 8] = 1 - a - d; };
const T1 = new Float64Array(4), T2 = new Float64Array(4), T3 = new Float64Array(4), T4 = new Float64Array(4), T5 = new Float64Array(4), MM = new Float64Array(9), giroAsse = (a, h, o) => { const s = Math.sin(h / 2); o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; o[3] = Math.cos(h / 2); return o; };
// quanto l'osso b e' torto rispetto ad a attorno all'asse x (misurato a riposo)
const torsione = (q, a, b, x) => { const i = a * 4, k = b * 4; T1[0] = -q[i]; T1[1] = -q[i + 1]; T1[2] = -q[i + 2]; T1[3] = q[i + 3]; qPer(T2, 0, T1, 0, q, k); const t = 2 * Math.atan2(T2[0] * x[0] + T2[1] * x[1] + T2[2] * x[2], T2[3]); return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; };

// molle: perno (rispetto al riposo), punta, durezza, freno, angolo massimo, quanto sente il vento
const MOLLE = [['Head', [0, 1.69, 0.07], [0, -0.10, 0.075], 190, 15, 0.20, 0.5], ['Head', [0.085, 1.67, 0], [0.035, -0.12, 0.02], 170, 13, 0.24, 0.6], ['Head', [-0.085, 1.67, 0], [-0.035, -0.12, 0.02], 170, 13, 0.24, 0.6], ['Head', [0, 1.64, -0.09], [0, -0.10, -0.07], 160, 12, 0.24, 0.6], ['Head', [0, 1.715, 0], [0, 0.10, -0.03], 260, 17, 0.16, 0.6], ['Spine2', [0, 1.40, -0.09], [0, 0.03, -0.12], 230, 19, 0.13, 0.12]];
// quanto si chiudono le palpebre: aperto, socchiuso, chiuso, felice, arrabbiato, dolore (stesso ordine delle figure vecchie: 0 1 2 3 4 5)
const PALPEBRE = [0, 0.42, 1, 0.62, 0.86, 0.24], v3 = (a) => new THREE.Vector3(...a), v4 = (a) => new THREE.Vector4(...a);

export class Attore {
  constructor(mod) {
    this.mod = mod; this.vero = true; const j = mod.j, N = mod.N, o1 = j.occhi['1'], o2 = j.occhi['-1']; this.n = N; this.q = new Float64Array(N * 4); for (let i = 0; i < N; i++) this.q[i * 4 + 3] = 1; this.x = new Float64Array(N * 3); this.bacino = new THREE.Vector3(mod.rip[0], mod.rip[1], mod.rip[2]); this.dita = new Float32Array(10); this.presa = new Float32Array(2); this.mondo = new Float64Array(NT * 12); this.R = new Float64Array(NT * 9); this.dati = new Float32Array(NT * 12);
    const t = this.tOssa = new THREE.DataTexture(this.dati, NT * 3, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; this.pos = new THREE.Vector3(); this.giro = 0; this.scala = 1; this.inclina = 0; this.rolla = 0; this.schiaccia = 1; this.id = idLibero; idLibero = idLibero >= 60 ? 40 : idLibero + 1;
    const u = this.u = { tOssa: { value: t }, uMin: { value: v3(j.min) }, uDim: { value: v3(j.dim) }, tCol: { value: mod.tCol }, tTes: { value: mod.tTes }, tOcc: { value: mod.tOcc }, tNor: { value: null }, uOcS: { value: v4(o1.c) }, uOcD: { value: v4(o2.c) }, uIrS: { value: v3(o1.iride) }, uIrD: { value: v3(o2.iride) }, uPalp: { value: v4([0, 0, 0.36, 0.022]) }, uGuarda: { value: v4([0, 0, 1, 0]) }, uOcLume: { value: v3([0, 0, 0]) }, uChiaro: { value: 1 }, uLampoM: { value: 0 }, uLampoC: { value: v3([1, 1, 1]) }, uDissolvi: { value: 0 }, uTinta: { value: v3([1, 1, 1]) }, uOrlo: { value: v4([0, 0, 0, 0]) }, uOmbra: { value: v4([0.10, 0.42, 1.0, 0]) }, uFumo: { value: new THREE.Vector2(0, 0) }, uFilo: { value: v4([0.34, 0.50, 0.78, 0]) }, uBotta: { value: v4([1, 1, 1, 0]) } };
    const m = this.materia = materiale({ nome: 'attore', vert: VERT, frag: FRAG, uniforms: u }), pezzo = (g) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; return q; }; this.mesh = pezzo(mod.vicino); this.mesh.name = mod.id; this.ombra = pezzo(mod.medio); this.ombra.layers.set(1); this.mesh.add(this.ombra);
    this.occhi = 0; this.bocca = 0; this.t = 0; this.batte = 1.5; this.sg = [0, 0, 0, 0, 1]; this.pal = [0, 0]; this.ultimo = U.uTempo.value; this.molle = MOLLE.map(() => ({ x: new Float64Array(3), v: new Float64Array(3), ok: false })); this.aggiorna();
  }
  variante() {}
  vicina(si) { this.livello(si === 2 ? 0 : si ? 0 : 1); }
  livello(l) { const g = [this.mod.vicino, this.mod.medio, this.mod.lontano][l]; if (this.mesh.geometry !== g) { this.mesh.geometry = g; this.ombra.geometry = l ? this.mod.lontano : this.mod.medio; } }
  osso(nome) { return this.mod.nomi[nome] ?? -1; }
  // gira un osso e tutto quello che ci sta attaccato: x, y, z sono radianti nello spazio della figura
  gira(nome, x = 0, y = 0, z = 0, peso = 1) { const i = this.mod.nomi[nome], l = Math.hypot(x, y, z); if (i === undefined || l < 1e-5) return; giroAsse([x / l, y / l, z / l], l * peso, T3); for (const k of this.mod.figli[i]) qPer(this.q, k * 4, T3, 0, this.q, k * 4); }
  giraQ(i, d) { for (const k of this.mod.figli[i]) qPer(this.q, k * 4, d, 0, this.q, k * 4); }
  sposta() {} scalaOsso() {} azzera() {}
  // dita: da -1 (tesa) a 0 (rilassata) a 1 (chiusa); presa: 0 pugno, 1 attorno a un manico
  _mani() {
    const q = this.q; for (let s = 0; s < 2; s++) { const M = this.mod.mani[s], pr = this.presa[s], h = M.H * 4; for (let d = 0; d < 5; d++) { const D = M.dita[d], c = this.dita[s * 5 + d]; let p = q, pi = h; for (let f = 0; f < 3; f++) { const a = D.aperta[f]; if (c < 0) qSfuma(T1, 0, a, 0, D.tesa[f], 0, Math.min(1, -c)); else { if (pr > 0.001 && pr < 0.999) qSfuma(T2, 0, D.pugno[f], 0, D.presa[f], 0, pr); else { const b = pr >= 0.5 ? D.presa[f] : D.pugno[f]; T2[0] = b[0]; T2[1] = b[1]; T2[2] = b[2]; T2[3] = b[3]; } qSfuma(T1, 0, a, 0, T2, 0, Math.min(1, c)); } const i = D.i[f] * 4; qPer(q, i, p, pi, T1, 0); p = q; pi = i; } } }
  }
  // dove finiscono le ossa (spazio della figura); da chiamare dopo aver messo le rotazioni
  catena(da = 0) { const { off, j: { padri }, N } = this.mod, x = this.x, q = this.q; if (!da) { x[0] = this.bacino.x; x[1] = this.bacino.y; x[2] = this.bacino.z; } for (let i = Math.max(1, da); i < N; i++) { const p = padri[i], a = q[p * 4], b = q[p * 4 + 1], c = q[p * 4 + 2], w = q[p * 4 + 3], X = off[i * 3], Y = off[i * 3 + 1], Z = off[i * 3 + 2], t0 = 2 * (b * Z - c * Y), t1 = 2 * (c * X - a * Z), t2 = 2 * (a * Y - b * X); x[i * 3] = x[p * 3] + X + w * t0 + b * t2 - c * t1; x[i * 3 + 1] = x[p * 3 + 1] + Y + w * t1 + c * t0 - a * t2; x[i * 3 + 2] = x[p * 3 + 2] + Z + w * t2 + a * t1 - b * t0; } }
  // faccia viva: battito, sguardo a scattini, palpebra che segue lo sguardo
  faccia(dt) {
    const u = this.u, s = this.sg, vista = this.sguardo; this.t += dt; if (this.t > this.batte) { this.t = 0; this.batte = Math.random() < 0.16 ? 0.30 : 1.8 + Math.random() * 3.8; } const b = this.t, giu = b < 0.07 ? b / 0.07 : b < 0.10 ? 1 : b < 0.24 ? 1 - (b - 0.10) / 0.14 : 0, batti = giu * giu * (3 - 2 * giu); s[4] -= dt; if (s[4] < 0) { s[4] = 0.8 + Math.random() * 2.4; s[2] = (Math.random() - 0.5) * 0.7; s[3] = (Math.random() - 0.5) * 0.4; }
    const gx = vista ? vista[0] : s[2], gy = vista ? vista[1] : s[3], k = 1 - Math.exp(-dt * 30), k2 = 1 - Math.exp(-dt * 16); s[0] += (gx - s[0]) * k; s[1] += (gy - s[1]) * k; u.uGuarda.value.set(s[0], s[1], u.uGuarda.value.z + ((this.pupilla ?? 1) - u.uGuarda.value.z) * k2, 0); const base = (this.palpebre ?? PALPEBRE[this.occhi] ?? 0) - s[1] * 0.16; this.pal[0] += (base - this.pal[0]) * k2; const v = Math.max(this.pal[0], batti); u.uPalp.value.x = u.uPalp.value.y = v;
  }
  // scrive le matrici per la scheda video; ferma = non fa passare il tempo (foto)
  aggiorna() {
    const mod = this.mod, { N, rip, bracci, nomi } = mod, ora = U.uTempo.value, dt = Math.min(0.1, Math.max(0, ora - this.ultimo)); this.ultimo = ora; if (dt > 0) this.faccia(dt); this._mani(); this.catena();
    const q = this.q, x = this.x, W = this.mondo, D = this.dati, R = this.R, P = this.pos, s = this.scala, sy = this.schiaccia, sx = 1 / Math.sqrt(sy), cg = Math.cos(this.giro), sg = Math.sin(this.giro), ci = Math.cos(this.inclina), si = Math.sin(this.inclina), cr = Math.cos(this.rolla), sr = Math.sin(this.rolla);
    const A = this.A = [cg * cr + sg * si * sr, -cg * sr + sg * si * cr, sg * ci, ci * sr, ci * cr, -si, -sg * cr + cg * si * sr, sg * sr + cg * si * cr, cg * ci], K = [s * sx, s * sy, s * sx], a0 = A[0] * K[0], a1 = A[1] * K[1], a2 = A[2] * K[2], a3 = A[3] * K[0], a4 = A[4] * K[1], a5 = A[5] * K[2], a6 = A[6] * K[0], a7 = A[7] * K[1], a8 = A[8] * K[2];
    const metti = (i, Q, k, ox, oy, oz, rx, ry, rz) => { // osso i: rotazione Q[k..], posizione o, perno di riposo r
      qMat(Q, k, MM, 0); const e = i * 12, m = MM, w0 = a0 * m[0] + a1 * m[3] + a2 * m[6], w1 = a0 * m[1] + a1 * m[4] + a2 * m[7], w2 = a0 * m[2] + a1 * m[5] + a2 * m[8], w4 = a3 * m[0] + a4 * m[3] + a5 * m[6], w5 = a3 * m[1] + a4 * m[4] + a5 * m[7], w6 = a3 * m[2] + a4 * m[5] + a5 * m[8], w8 = a6 * m[0] + a7 * m[3] + a8 * m[6], w9 = a6 * m[1] + a7 * m[4] + a8 * m[7], w10 = a6 * m[2] + a7 * m[5] + a8 * m[8], X = a0 * ox + a1 * oy + a2 * oz + P.x, Y = a3 * ox + a4 * oy + a5 * oz + P.y, Z = a6 * ox + a7 * oy + a8 * oz + P.z;
      W[e] = w0; W[e + 1] = w1; W[e + 2] = w2; W[e + 3] = X; W[e + 4] = w4; W[e + 5] = w5; W[e + 6] = w6; W[e + 7] = Y; W[e + 8] = w8; W[e + 9] = w9; W[e + 10] = w10; W[e + 11] = Z; D[e] = w0; D[e + 1] = w1; D[e + 2] = w2; D[e + 3] = X - w0 * rx - w1 * ry - w2 * rz; D[e + 4] = w4; D[e + 5] = w5; D[e + 6] = w6; D[e + 7] = Y - w4 * rx - w5 * ry - w6 * rz; D[e + 8] = w8; D[e + 9] = w9; D[e + 10] = w10; D[e + 11] = Z - w8 * rx - w9 * ry - w10 * rz; };
    for (let i = 0; i < N; i++) metti(i, q, i * 4, x[i * 3], x[i * 3 + 1], x[i * 3 + 2], rip[i * 3], rip[i * 3 + 1], rip[i * 3 + 2]);
    // braccia: la torsione del polso e della spalla si distribuisce lungo il braccio (niente caramella)
    const mezza = (c, Q, k) => { const m = mod.mezze.find((e) => e.c === c); if (!m) return; const a = m.p * 4, d = q[a] * Q[k] + q[a + 1] * Q[k + 1] + q[a + 2] * Q[k + 2] + q[a + 3] * Q[k + 3] < 0 ? -1 : 1, x0 = q[a] + d * Q[k], x1 = q[a + 1] + d * Q[k + 1], x2 = q[a + 2] + d * Q[k + 2], x3 = q[a + 3] + d * Q[k + 3], l = Math.hypot(x0, x1, x2, x3) || 1, e = c * 3; T5[0] = x0 / l; T5[1] = x1 / l; T5[2] = x2 / l; T5[3] = x3 / l; metti(m.i, T5, 0, x[e], x[e + 1], x[e + 2], rip[e], rip[e + 1], rip[e + 2]); };
    for (const s of LATI) for (const k of ['UpLeg', 'Leg']) { const c = nomi[s + k]; mezza(c, q, c * 4); }
    for (const b of bracci) {
      const tA = torsione(q, b.S, b.B, b.a), tF = torsione(q, b.B, b.F, b.b), tH = torsione(q, b.F, b.H, b.b), ia = b.B * 3, ib = b.F * 3; metti(b.BT, q, b.B * 4, x[ia], x[ia + 1], x[ia + 2], rip[ia], rip[ia + 1], rip[ia + 2]); qPer(T4, 0, q, b.B * 4, giroAsse(b.a, -0.6 * tA, T3), 0); metti(b.B, T4, 0, x[ia], x[ia + 1], x[ia + 2], rip[ia], rip[ia + 1], rip[ia + 2]); mezza(b.B, T4, 0);
      qPer(T4, 0, q, b.F * 4, giroAsse(b.b, 0.5 * tH, T3), 0); metti(b.FT, T4, 0, x[ib], x[ib + 1], x[ib + 2], rip[ib], rip[ib + 1], rip[ib + 2]); qPer(T4, 0, q, b.F * 4, giroAsse(b.b, -0.75 * tF, T3), 0); metti(b.F, T4, 0, x[ib], x[ib + 1], x[ib + 2], rip[ib], rip[ib + 1], rip[ib + 2]); mezza(b.F, T4, 0);
    }
    for (const s of ['CordS', 'CordD']) { const k = nomi['Spine2']; metti(nomi[s], q, k * 4, x[k * 3], x[k * 3 + 1], x[k * 3 + 2], rip[k * 3], rip[k * 3 + 1], rip[k * 3 + 2]); }
    // capelli e cappuccio: una punta attaccata a una molla; la rotazione e' quella che porta il perno-punta fermo su quello vero
    MOLLE.forEach(([padre, pe, pu, du, fr, mx, ve], m) => {
      const S = this.molle[m], p = nomi[padre], e = p * 12, i = nomi[SEI[m]], dx = pe[0] - rip[p * 3], dy = pe[1] - rip[p * 3 + 1], dz = pe[2] - rip[p * 3 + 2], X = W[e] * dx + W[e + 1] * dy + W[e + 2] * dz + W[e + 3], Y = W[e + 4] * dx + W[e + 5] * dy + W[e + 6] * dz + W[e + 7], Z = W[e + 8] * dx + W[e + 9] * dy + W[e + 10] * dz + W[e + 11], bx = W[e] * pu[0] + W[e + 1] * pu[1] + W[e + 2] * pu[2], by = W[e + 4] * pu[0] + W[e + 5] * pu[1] + W[e + 6] * pu[2], bz = W[e + 8] * pu[0] + W[e + 9] * pu[1] + W[e + 10] * pu[2], tx = X + bx, ty = Y + by, tz = Z + bz;
      if (!S.ok || Math.hypot(S.x[0] - tx, S.x[1] - ty, S.x[2] - tz) > 0.6) { S.x.set([tx, ty, tz]); S.v.fill(0); S.ok = true; } if (dt > 0) { const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n, vv = U.uVento.value, so = Math.sin(ora * 2.3 + m) * 0.6 + Math.sin(ora * 5.1 + m * 2.0) * 0.3 + 0.6, wx = 0.92 * vv.y * ve * so * 2.2, wz = 0.38 * vv.y * ve * so * 2.2, px = (tx - (S.tx ?? tx)) / n, py = (ty - (S.ty ?? ty)) / n, pz = (tz - (S.tz ?? tz)) / n; let gx = S.tx ?? tx, gy = S.ty ?? ty, gz = S.tz ?? tz; for (let k = 0; k < n; k++) { gx += px; gy += py; gz += pz; const f = Math.exp(-fr * h); S.v[0] = (S.v[0] + ((gx - S.x[0]) * du + wx) * h) * f; S.v[1] = (S.v[1] + (gy - S.x[1]) * du * h) * f; S.v[2] = (S.v[2] + ((gz - S.x[2]) * du + wz) * h) * f; S.x[0] += S.v[0] * h; S.x[1] += S.v[1] * h; S.x[2] += S.v[2] * h; } } S.tx = tx; S.ty = ty; S.tz = tz;
      let cx = S.x[0] - X, cy = S.x[1] - Y, cz = S.x[2] - Z; const lb = Math.hypot(bx, by, bz) || 1, lc = Math.hypot(cx, cy, cz) || 1; let ux = by * cz - bz * cy, uy = bz * cx - bx * cz, uz = bx * cy - by * cx; const sn = Math.hypot(ux, uy, uz) / (lb * lc), an = Math.atan2(sn, (bx * cx + by * cy + bz * cz) / (lb * lc)), am = mx * Math.tanh(an / mx), l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      // il giro e' nel mondo: si riporta nello spazio della figura
      const fx = A[0] * ux + A[3] * uy + A[6] * uz, fy = A[1] * ux + A[4] * uy + A[7] * uz, fz = A[2] * ux + A[5] * uy + A[8] * uz; giroAsse([fx, fy, fz], am, T3); qPer(T4, 0, T3, 0, q, p * 4); const ox = x[p * 3], oy = x[p * 3 + 1], oz = x[p * 3 + 2]; qMat(q, p * 4, MM, 0); const vx = ox + MM[0] * dx + MM[1] * dy + MM[2] * dz, vy = oy + MM[3] * dx + MM[4] * dy + MM[5] * dz, vz = oz + MM[6] * dx + MM[7] * dy + MM[8] * dz; metti(i, T4, 0, vx, vy, vz, pe[0], pe[1], pe[2]);
    });
    this.tOssa.needsUpdate = true; void R;
  }
  // punto del mondo attaccato a un osso (dx, dy, dz in coordinate di riposo relative all'osso)
  punto(nome, out = new THREE.Vector3(), dx = 0, dy = 0, dz = 0) { const i = this.mod.nomi[nome] ?? 0, k = i * 12, M = this.mondo; return out.set(M[k] * dx + M[k + 1] * dy + M[k + 2] * dz + M[k + 3], M[k + 4] * dx + M[k + 5] * dy + M[k + 6] * dz + M[k + 7], M[k + 8] * dx + M[k + 9] * dy + M[k + 10] * dz + M[k + 11]); }
  fraOcchi(out = new THREE.Vector3()) { const h = this.mod.nomi.Head * 3, r = this.mod.rip; return this.punto('Head', out, -r[h], 1.592 - r[h + 1], 0.094 - r[h + 2]); }
  // dove sta il manico nella mano (0 sinistra, 1 destra): centro e verso della lama, dal mignolo all'indice
  // il centro di un occhio (1 sinistro, -1 destro), sulla faccia
  occhio(l, out = new THREE.Vector3()) { const h = this.mod.nomi.Head * 3, r = this.mod.rip, i = l > 0 ? this.u.uIrS.value : this.u.uIrD.value; return this.punto('Head', out, i.x - r[h], i.y - r[h + 1], 0.103 - r[h + 2]); }
  impugna(s, centro, verso, filo) { const M = this.mod.mani[s], h = M.H * 12, m = M.manico, W = this.mondo, c = m.centro, d = (a, o) => o.set(W[h] * a[0] + W[h + 1] * a[1] + W[h + 2] * a[2], W[h + 4] * a[0] + W[h + 5] * a[1] + W[h + 6] * a[2], W[h + 8] * a[0] + W[h + 9] * a[1] + W[h + 10] * a[2]); d(c, centro); centro.x += W[h + 3]; centro.y += W[h + 7]; centro.z += W[h + 11]; d(m.asse, verso).normalize(); if (filo) { d(m.avanti, filo); filo.addScaledVector(verso, -filo.dot(verso)).normalize(); } }
  lampo(q, r = 1, g = 1, b = 1) { this.u.uLampoM.value = q; this.u.uLampoC.value.set(r, g, b); }
  butta() { this.mesh.removeFromParent(); this.materia.dispose(); this.tOssa.dispose(); }
}
// ---------- le ombre che restano dietro: la stessa figura, ferma dov'era, che svanisce ----------
const FRAG_OMBRA = FRAG_PROF + `uniform vec3 uC; uniform float uV; in vec3 vN, vP, vR; in vec2 vUv; in vec4 vK; flat in int vZ;
void main() { if (PASSATA_OMBRA || vZ == 9) discard; if (profSotto() - profMia() < -0.01) discard; float f = 1.0 - abs(dot(normalize(uOcchio - vP), normalize(vN))), r = rum(vec2(vR.x + vR.z, vR.y) * 0.9 + uV).r; float a = smoothstep(1.0 - uV * 1.5, 1.25 - uV, r + 0.25) * uV * smoothstep(0.05, 0.55, profSotto() - profMia()); oCol = vec4((uC * (0.16 + 1.5 * f * f) + vec3(0.7, 0.9, 1.0) * pow(f, 5.0) * 0.8) * a, a * 0.22); }`;
export class Ombre {
  constructor(scena, n = 7) { this.scena = scena; this.L = Array.from({ length: n }, () => null); this.i = 0; }
  // scatta: copia la posa di questo istante
  scatta(f, c = [0.10, 0.42, 1.0], dura = 0.42) {
    let o = this.L[this.i]; if (!o || o.mod !== f.mod) { o?.m.removeFromParent(); const d = new Float32Array(f.dati.length), t = new THREE.DataTexture(d, f.dati.length / 4, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; const u = { tOssa: { value: t }, uMin: f.u.uMin, uDim: f.u.uDim, uOcS: f.u.uOcS, uOcD: f.u.uOcD, uPalp: { value: new THREE.Vector4(0, 0, 0.36, 0.022) }, uC: { value: new THREE.Vector3() }, uV: { value: 1 } }, m = new THREE.Mesh(f.mod.medio, materiale({ nome: 'ombra che resta', vert: VERT, frag: FRAG_OMBRA, uniforms: u, ...TRASPARENTE })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 17; this.scena.add(m); o = this.L[this.i] = { mod: f.mod, m, u, d, t }; }
    this.i = (this.i + 1) % this.L.length; o.d.set(f.dati); o.t.needsUpdate = true; o.u.uC.value.set(...c); o.v = 1; o.dura = dura; o.m.visible = true;
  }
  aggiorna(dt) { for (const o of this.L) if (o?.m.visible) { o.v -= dt / o.dura; o.u.uV.value = Math.max(0, o.v); if (o.v <= 0) o.m.visible = false; } }
  svuota() { for (const o of this.L) if (o) o.m.visible = false; }
}
