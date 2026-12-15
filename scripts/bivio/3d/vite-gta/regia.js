// regia.js — gli strumenti per scrivere le inquadrature di «Il lato oscuro di GTA» (estratti dal film del Guè, vite-gue/film.js).
// Lo stato (set S, personaggi P, oggetti OGG, tempi e, inquadrature SH) vive qui: i capitoli cap/a.js … cap/d.js lo importano con
//   import * as H from '../regia.js';
// e registrano i loro tempi (eventi) e le loro inquadrature (inquadrature) senza toccare film.js. Tutto è una funzione pura del tempo.
//
// COSA C'È (elenco corto, il codice sotto è commentato):
//  tempi:      R(n) inizio riga · F(n) fine riga · T0(n) = R(n) − 0,2 · w('parola', riga, k) inizio della parola · wf(...) fine della parola
//              fr(riga) le frasi della riga [{ a, b, testo, parole }] (a = inizio, b = fine) · e = oggetto dei tempi nominati (prefissa col gruppo)
//  personaggi: sta(nome, padre, x, y, z, ry, o) · siede(...) · su(nome, 'set', 'ancora', o) (sull'ancora di un set) · cammina(...) · faccia · bocca · parla
//              inMano(oggetto, padre, personaggio, 'S'|'D', o) · testaVerso · verso · braccia · dondola · bocca3
//  camera:     sh(a, b, 'set', C_(pos, mira, fov), C_(...), ease, (t, k) => {prep}, { dof, post, espo, fill, buio, scuoti, bianco, nero, camF, ... })
//  scritte:    luogo(da, a, 'LUOGO', 'ANNO') luogo e anno in alto a sinistra e linea del tempo · anno(t, anno|null) · pill(...) · bolla(...)
//              sopraTesta(nome) → [x, y] in pixel · schermo(V3) → [x, y] · fmtN(n) numero all'italiana · cifra(t, t0, t1, da, a) contatore
//  utilità:    PRIMA.push(() => …) azzerare oggetti dei set a ogni fotogramma · OGG oggetti che passano di mano · batte(t, seme) battito di ciglia
// Le unità sono metri; i pupazzetti guardano +z con ry = 0 (ry gira attorno a y: ry > 0 li gira verso +x).
import * as M from './lib/motion.js';
import { THREE } from './lib/gl.js';
import * as D from './sets/disegni.js';
import { pupazzo } from './sets/pupazzo.js';
import { pbr } from './sets/look.js';
import * as MT from './sets/materiali.js';
import { V, PI, rg, sm, box } from './sets/aiuti.js';

export { M, THREE, D, pupazzo, pbr, MT, V, PI, rg, sm, box };
export const { W, H, E, lerp, clamp } = M;
export const io = E.inOutSine, svelto = E.inOutCubic, lin = (k) => k, out = E.outCubic;
export const GIALLO = '#FFD23F';

// ------------------------------------------------------------------ lo stato condiviso
export const S = {};            // i set: nome → { scene, update(t, opts), ancore, fill }
export const P = {};            // i personaggi: nome → pupazzo (creati da film.js da personaggi/cast.js)
export const OGG = {};          // gli oggetti che passano di mano (microfono, cartellina…): i capitoli li aggiungono qui nella costruzione
export const e = {};            // i tempi nominati (i capitoli li riempiono in eventi(): prefissa i nomi col gruppo: a_x, b_x …)
export const SH = [];           // le inquadrature
export const LUOGHI = [];       // [da, a, luogo, anno]
export const ANNI = [];         // [da, anno | null]: la linea del tempo 1997 → 2026 (null = nascosta)
export const PRIMA = [];        // funzioni chiamate a ogni fotogramma prima di preparare l'inquadratura (per rimettere a posto oggetti dei set)
export const st = { TT: 0, cam: null };     // il tempo corrente e la camera (li imposta film.js)
export const tempo = () => st.TT;

// ------------------------------------------------------------------ i tempi dalle parole della voce
export const WORDS = await fetch('assets/parole.json').then((r) => r.json());          // [inizio, fine, parola, riga]
export const norm = (s) => s.toLowerCase().replace(/[.,:;!?…«»"“”()]/g, '').replace(/’/g, "'");
export const R = (n) => WORDS.find((x) => x[3] === n)[0];                              // l'inizio della riga n
export const F = (n) => { let f = 0; for (const x of WORDS) if (x[3] === n) f = x[1]; return f; };   // la fine della riga n
export const T0 = (n) => R(n) - 0.2;                                                    // l'inquadratura comincia un attimo prima della voce
function trova(p, r, k) {
  const xs = WORDS.filter((q) => norm(q[2]) === norm(p) && (r === undefined || q[3] === r));
  if (!xs[k]) throw new Error(`parola «${p}» (n. ${k}) riga ${r}: non c'è. Le parole della riga: ${WORDS.filter((q) => r === undefined || q[3] === r).slice(0, 60).map((q) => q[2]).join(' ')}`);
  return xs[k];
}
export const w = (p, r, k = 0) => trova(p, r, k)[0];                                    // inizio della k-esima parola «p» nella riga r
export const wf = (p, r, k = 0) => trova(p, r, k)[1];                                   // fine della parola
// le frasi di una riga: si spezza dove una parola finisce con . ? ! …  →  [{ a, b, testo, parole: [[inizio, fine, parola], …] }]
const FRASI = {};
export function fr(r) {
  if (FRASI[r]) return FRASI[r];
  const out = []; let cur = null;
  for (const x of WORDS) { if (x[3] !== r) continue; if (!cur) cur = { a: x[0], b: x[1], parole: [] }; cur.parole.push([x[0], x[1], x[2]]); cur.b = x[1];
    if (/[.?!…]["»”)]*$/.test(x[2])) { cur.testo = cur.parole.map((p) => p[2]).join(' '); out.push(cur); cur = null; } }
  if (cur) { cur.testo = cur.parole.map((p) => p[2]).join(' '); out.push(cur); }
  return (FRASI[r] = out);
}
export const batte = (t, s) => ((t + s * 1.37) % 3.1) < 0.11;                           // il battito delle ciglia

// ------------------------------------------------------------------ i personaggi
export async function creaPersonaggi(nomi) {
  for (const [n, v] of Object.entries(nomi)) { if (P[n]) continue; try { P[n] = Array.isArray(v) ? await pupazzo(v[0], v[1]) : await pupazzo(v); } catch (err) { console.error(`personaggio ${n}: ${err && err.message}`); } }
}
// la testa che guarda un punto del mondo (per un personaggio in x, y, z girato di ry)
export function testaVerso(p, x, y, z, ry, punto) {
  const dx = punto.x - x, dz = punto.z - z, dy = punto.y - (y + p.S.testa[1]);
  const lx = dx * Math.cos(ry) - dz * Math.sin(ry), lz = dx * Math.sin(ry) + dz * Math.cos(ry);
  return [clamp(-Math.atan2(dy, Math.hypot(lx, lz)), -0.45, 0.55), clamp(Math.atan2(lx, lz), -1.1, 1.1), 0];
}
// la mano verso un punto del mondo (dopo che il personaggio è al suo posto)
export function verso(p, lato, punto, giu = 0.06) {
  const sopra = p.busto.children[0]; p.g.updateMatrixWorld(true);
  const q = sopra.worldToLocal(punto.clone()), s2 = lato === 'S' ? -1 : 1, Sk = p.S;
  const mano = [(q.x - s2 * Sk.braccio[0]) * s2, q.y - Sk.braccio[1], q.z - Sk.braccio[2]];
  const l = Math.hypot(...mano), max = 0.27 * (Sk.braccio[1] / 0.67); if (l > max) for (let i = 0; i < 3; i++) mano[i] *= max / l;
  return { gomito: [mano[0] * 0.45 + 0.03, mano[1] * 0.45 - giu, mano[2] * 0.45], mano };
}
// mette il personaggio nel set: o = posa (faccia, testa, braccia, seduto, chino, passo) + guarda (un punto V) + mira { S|D: { p, forma, giro } }
export function sta(n, padre, x, y, z, ry, o = {}) {
  const p = P[n]; if (!p) throw new Error(`personaggio «${n}» non esiste (personaggi/cast.js)`);
  padre.add(p.g); p.g.visible = true; p.g.traverse((ob) => { if (!ob.userData.nascosto) ob.visible = true; });
  p.g.position.set(x, y, z); p.g.rotation.set(0, ry, 0); p.g.scale.setScalar(o.scala || 1);
  if (o.guarda) o = { ...o, testa: testaVerso(p, x, y, z, ry, o.guarda) };
  p.posa(o);
  if (o.mira) { const b = { ...(o.braccia || {}) }; for (const [lato, m] of Object.entries(o.mira)) if (m) b[lato] = { ...verso(p, lato, m.p, m.giu ?? 0.06), forma: m.forma || 'aperta', ...(m.giro !== undefined ? { giro: m.giro } : {}) }; p.posa({ ...o, braccia: b }); }
  if (p.busto) { const f = x * 3.1 + z * 1.7, TT = st.TT; p.busto.rotation.z += 0.014 * Math.sin(TT * 1.25 + f); p.busto.rotation.x += 0.012 * Math.sin(TT * 1.9 + f * 0.7); }
  p.testa.rotation.y += 0.05 * Math.sin(st.TT * 0.7 + x * 3.1 + z * 1.7); return p;
}
// seduto: y dal cuscino (cuscino = altezza della seduta dal pavimento del set)
export const siede = (n, padre, x, z, ry, o = {}, cuscino = 0.26) => sta(n, padre, x, cuscino - P[n].S.seduto.fondo, z, ry, { ...o, seduto: true });
// sull'ancora `chiave` del set `setNome` (S[setNome].ancore[chiave] = { p: [x, y, z], ry }): in piedi, o seduto con o.seduto (y = altezza della seduta)
export function su(n, setNome, chiave, o = {}) {
  const s = S[setNome]; if (!s) throw new Error(`set «${setNome}» non esiste`); const a = s.ancore && s.ancore[chiave]; if (!a) throw new Error(`ancora «${chiave}» non esiste nel set «${setNome}»`);
  const [x, y, z] = a.p, ry = o.ry ?? a.ry ?? 0, dx = o.dx || 0, dz = o.dz || 0, c = Math.cos(ry), sn = Math.sin(ry);
  const px = x + dx * c + dz * sn, pz = z - dx * sn + dz * c;
  return o.seduto ? sta(n, s.scene, px, y - P[n].S.seduto.fondo, pz, ry, o) : sta(n, s.scene, px, y, pz, ry, o);
}
export const faccia = (n, t, f = {}) => { const o = { ...f }; if (!o.occhi && batte(t, n.length * 0.7)) o.occhi = 'chiusi'; return o; };
export const bocca = (t, aperta = 'aperta', chiusa = 'piatta') => (Math.floor(t * 11) % 2 ? aperta : chiusa);
export const parla = (t, t0, t1, aperta = 'aperta', chiusa = 'piatta') => (t > t0 && t < t1 ? bocca(t, aperta, chiusa) : chiusa);
export const dondola = (t, v = 1) => Math.abs(Math.sin(t * 7 * v)) * 0.016;
export const braccia = (t, v = 1) => { const a = Math.sin(t * 7 * v) * 0.06; return { S: { gomito: [0.02, -0.1, -a], mano: [0.015, -0.2, 0.03 - a * 1.8] }, D: { gomito: [0.02, -0.1, a], mano: [0.015, -0.2, 0.03 + a * 1.8] } }; };
// camminare da (x, z) a (x, z) tra t0 e t1: le gambe col passo, il corpo che dondola, le braccia che vanno; prima e dopo sta fermo (o.prima / o.dopo = la posa da fermo)
export function cammina(n, padre, da, a, t0, t1, t, o = {}) {
  const k = clamp((t - t0) / Math.max(0.01, t1 - t0)), x = lerp(da[0], a[0], k), z = lerp(da[1], a[1], k);
  const dist = Math.hypot(a[0] - da[0], a[1] - da[1]), v = clamp(dist / Math.max(0.01, t1 - t0) / 0.32, 0.7, 1.8);
  const va = k > 0 && k < 1, y0 = o.y || 0, ry = o.ry ?? (dist > 0.01 ? Math.atan2(a[0] - da[0], a[1] - da[1]) : 0);
  if (va) return sta(n, padre, x, y0 + dondola(t, v), z, ry, { ...(o.posa || {}), passo: Math.sin(t * 7 * v), braccia: o.posa?.braccia || braccia(t, v) });
  const fermo = k >= 1 ? (o.dopo || o.posa || {}) : (o.prima || o.posa || {});
  return sta(n, padre, x, y0, z, fermo.ry ?? ry, fermo);
}
// luce che si accende sfarfallando: k 0→1
export const tremola = (k, t, i = 0) => (k <= 0 ? 0 : k >= 1 ? 1 : k * (M.hash01(Math.floor(t * 24) + i * 13, 7) > 0.35 ? 1 : 0.15));
// un oggetto nella mano (le dita verso il basso del braccio; dir = dove punta la cima dell'oggetto)
export function inMano(o, padre, p, lato, { dir = null, off = 0.0, quat = null } = {}) {
  padre.add(o); o.visible = true; p.g.updateMatrixWorld(true);
  const m = V().setFromMatrixPosition(p.mani[lato].matrixWorld), q = p.mani[lato].getWorldQuaternion(new THREE.Quaternion());
  const giu = V(0, -1, 0).applyQuaternion(q); o.position.copy(m).addScaledVector(giu, 0.032 + off);
  if (quat) o.quaternion.copy(quat); else if (dir) o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); else o.quaternion.identity();
  return o.position;
}
export const bocca3 = (p) => { p.g.updateMatrixWorld(true); return p.testa.localToWorld(V(0, -0.45 * p.S.R, 0.95 * p.S.R)); };   // la bocca (per il microfono)

// ------------------------------------------------------------------ le inquadrature
// sh(a, b, set, A, B, ease, prep, opzioni): dal secondo a al b la camera va da A a B (C_(posizione, dove guarda, fov)); l'inquadratura vale
// finché non ne comincia un'altra (film.js le ordina per a). prep(t, k) mette i personaggi e gli oggetti (k = avanzamento 0→1 con l'ease).
// opzioni: dof (fuoco: 0,8–1,5), post(ctx, t, q) (scritte sopra), espo (esposizione), fill (luce di riempimento), buio (vignetta più scura),
//          scuoti [t0, durata, ampiezza], bianco(t) (lampo), nero(t) (dissolvenza al nero), camF(t) → { p, l, f } (camera calcolata), nascondiTempo.
export const sh = (a, b, set, A, B, ez, prep, o = {}) => SH.push({ a, b, set, A, B: B || A, e: ez || io, prep, o });
export const C_ = (p, l, f = 40) => ({ p, l, f });
export const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ------------------------------------------------------------------ luogo, anno e linea del tempo (le disegna film.js)
export const luogo = (da, a, l, anno) => LUOGHI.push([da, a, l, String(anno)]);
export const anno = (t, a) => ANNI.push([t, a]);

// ------------------------------------------------------------------ le cose disegnate sopra le persone (in pixel, 1920×1080)
export const schermo = (v) => { const p = v.clone().project(st.cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
export function sopraTesta(n, dy = 0) { const p = P[n]; if (!p || !p.g.parent) return null; const v = p.cima ? p.cima() : p.dove(p.testa).add(V(0, 0.16, 0)); v.y += dy; return schermo(v); }
// la pillola col nome sopra la testa (t0 → t1); o.barrato = secondo in cui il nome viene cancellato con una riga rossa
export function pill(ctx, n, testo, t0, t1, t, o = {}) {
  const k = sm(t0, t0 + 0.4, t) * (1 - sm(t1 - 0.25, t1, t)); if (k <= 0) return; const s = sopraTesta(n, o.dy || 0); if (!s) return;
  D.nome(ctx, s[0], s[1], testo, k, { colore: o.colore || '#FFFFFF', dim: o.dim || 36 });
  if (o.barrato && t > o.barrato) { const kb = clamp((t - o.barrato) / 0.35); ctx.save(); ctx.font = M.font(o.dim || 36, 900, 'Sub'); const wt = ctx.measureText(testo).width / 2 + 10;
    ctx.strokeStyle = '#E62117'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s[0] - wt, s[1] - 40); ctx.lineTo(s[0] - wt + 2 * wt * kb, s[1] - 40 - 14 * kb); ctx.stroke(); ctx.restore(); }
}
// il fumetto di una battuta sopra la testa (t0 → t1); o = { colore, dim, dx, pensiero, coda }
export function bolla(ctx, n, testo, t0, t1, t, o = {}) {
  const k = clamp((t - t0) / 0.3) * (1 - sm(t1 - 0.2, t1, t)); if (k <= 0) return; const s = sopraTesta(n); if (!s) return;
  D.fumetto(ctx, s[0] + (o.dx || 30), s[1] - 70, testo, k, { colore: o.colore || '#FFFFFF', dim: o.dim || 50, pensiero: !!o.pensiero, coda: o.coda ?? -1 });
}
// i numeri all'italiana: 150000000 → «150.000.000»; decimali con la virgola
export const fmtN = (n, dec = 0) => { const s = Math.abs(n).toFixed(dec), [i, d] = s.split('.'); return (n < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : ''); };
// un contatore che sale da `da` a `a` tra t0 e t1 (ease): restituisce il numero al tempo t
export const cifra = (t, t0, t1, da, a) => lerp(da, a, E.outCubic(clamp((t - t0) / Math.max(0.01, t1 - t0))));
