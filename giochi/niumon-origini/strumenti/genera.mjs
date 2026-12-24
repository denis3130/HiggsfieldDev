// genera.mjs: node genera.mjs [id ...] — trasforma le specie in gioco/modelli/<id>.json
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { Scultore, superficie, norma, somma, per, croce, dot } from './scultura.mjs';
import { OCCHI, BOCCHE, statiOcchio, statiBocca } from './disegni.mjs';
const QUI = import.meta.dirname, FUORI = path.join(QUI, '../gioco/modelli');
const req = createRequire((process.env.ATTREZZI || '/tmp/claude-0/s/894799763055/scratchpad/attrezzi') + '/x.js');
const { MeshoptSimplifier } = await import(pathToFileURL(req.resolve('meshoptimizer')).href); await MeshoptSimplifier.ready;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// dai colori base si ricavano i tre toni da pixel art: l'ombra scivola verso il blu-viola, la luce verso il giallo
function toni(c) {
  if (Array.isArray(c)) return c.map(hex);
  const [r, g, b] = hex(c), scuro = [r * 0.60 + 10, g * 0.55 + 6, b * 0.68 + 20], chiaro = [r + (255 - r) * 0.34 + 6, g + (255 - g) * 0.32 + 4, b + (255 - b) * 0.20];
  return [scuro, [r, g, b], chiaro].map((t) => t.map((v) => Math.round(clamp(v, 0, 255))));
}
function rle(a) { const o = []; for (let i = 0; i < a.length;) { let n = 1; while (i + n < a.length && a[i + n] === a[i] && n < 255) n++; o.push(n, a[i]); i += n; } return new Uint8Array(o); }

export function generaModello(sp) {
  const t0 = Date.now(), s = new Scultore(); sp.forma(s);
  const { V, T } = superficie(s, sp.passo || 0.02), nomiCol = Object.keys(sp.colori), iCol = Object.fromEntries(nomiCol.map((n, i) => [n, i]));
  const P32 = new Float32Array(V.length * 3); V.forEach((p, i) => P32.set(p, i * 3)); const I32 = new Uint32Array(T);
  const lod = (n) => MeshoptSimplifier.simplify(I32, P32, 3, Math.min(I32.length, n * 3), 0.05, ['LockBorder'].slice(1))[0];
  const L0 = lod(sp.tri || 2600), L1 = lod(sp.tri1 || 700);
  // vertici usati (dal modello pieno; quello lontano riusa un suo insieme)
  const pacca = (idx) => { const map = new Map(), out = []; const I = new Uint16Array(idx.length); idx.forEach((v, i) => { if (!map.has(v)) { map.set(v, out.length); out.push(v); } I[i] = map.get(v); }); return { I, out }; };
  const cubo = sp.cubo || 0.027, [mn, mx] = s.riquadro(0.06), N = mx.map((v, k) => Math.ceil((v - mn[k]) / cubo)), dim = N.map((n) => n * cubo);
  const vert = (lista, posOf) => {
    const n = lista.length, pos = new Uint16Array(n * 3), nor = new Int8Array(n * 3), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), on = new Uint8Array(n);
    lista.forEach((v, i) => {
      const p = posOf(v), g = norma(s.gradiente(p)); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round((p[k] - mn[k]) / dim[k] * 65535); nor[i * 3 + k] = Math.round(g[k] * 127); }
      const w = s.pesi(p); let tot = 0; w.ossa.forEach(([o, q], k) => { si[i * 4 + k] = o; sw[i * 4 + k] = Math.round(q * 255); tot += sw[i * 4 + k]; }); sw[i * 4] += 255 - tot; on[i] = Math.round(clamp(w.onda, 0, 1) * 255);
    }); return { n, pos: b64(pos), nor: b64(nor), si: b64(si), sw: b64(sw), on: b64(on) };
  };
  const A = pacca(L0), B = pacca(L1), mesh = { ...vert(A.out, (v) => V[v]), idx: b64(A.I), ni: A.I.length }, lontano = { ...vert(B.out, (v) => V[v]), idx: b64(B.I), ni: B.I.length };
  // il blocco di colore
  const vol = new Uint8Array(N[0] * N[1] * N[2]);
  for (let z = 0, i = 0; z < N[2]; z++) for (let y = 0; y < N[1]; y++) for (let x = 0; x < N[0]; x++, i++) {
    const p = [mn[0] + (x + 0.5) * cubo, mn[1] + (y + 0.5) * cubo, mn[2] + (z + 0.5) * cubo], d = s.distanza(p); if (d > cubo * 2.2 || d < -cubo * 2.6) { vol[i] = 255; continue; }
    const c = s.coloreIn(p); if (!(c in iCol)) throw new Error(sp.id + ': colore sconosciuto ' + c); vol[i] = iCol[c];
  }
  for (let i = 0, u = 0; i < vol.length; i++) { if (vol[i] === 255) vol[i] = u; else u = vol[i]; }   // i cubetti lontani dalla superficie copiano il vicino: si comprime meglio
  // le toppe: occhi e bocca posati sulla superficie
  const disegni = [], righeTx = []; let cellaW = 1, altezza = 0; const tv = [], tn = [], tu = [], ti = [], ts = [], tb = [];
  for (const t of s.toppe) {
    const eOcchio = t.disegno in OCCHI, base = eOcchio ? OCCHI[t.disegno] : BOCCHE[t.disegno]; if (!base) throw new Error(sp.id + ': disegno ' + t.disegno);
    const st = eOcchio ? statiOcchio(base, t.disegno, t.lato || 1) : statiBocca(base, t.disegno), chiave = t.disegno + (eOcchio ? t.lato : ''); let d = disegni.find((q) => q.chiave === chiave);
    if (!d) { d = { chiave, st, w: st[0][0].length, h: st[0].length, y: altezza }; disegni.push(d); altezza += d.h + 1; cellaW = Math.max(cellaW, d.w + 1); } righeTx.push(d);
    t.d = d;
  }
  const AW = cellaW * 6, AH = Math.max(altezza, 1), px = new Uint8Array(AW * AH * 4), CO = { K: '#1c1420', W: '#ffffff', P: '#120c18', D: '#3a2030', M: '#7a4a48', L: '#c98a60', R: '#7c2438', T: '#e8707c', B: '#ffffff', G: '#ffd23c', ...(sp.occhio || {}) };
  const dipingi = (px, CO, acceso) => { for (const d of disegni) d.st.forEach((g, e) => g.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') return; const i = ((d.y + y) * AW + e * cellaW + x) * 4, q = hex(CO[c]); px.set([q[0], q[1], q[2], c === 'G' || (acceso && 'LMD'.includes(c)) ? 190 : 255], i); }))); }; dipingi(px, CO, sp.occhioLuce); const pxVar = {}; for (const [v, oc] of Object.entries(sp.occhiVar || {})) { const q = new Uint8Array(px.length); dipingi(q, { ...CO, ...oc.c }, oc.luce); pxVar[v] = b64(rle32(q)); }
  for (const t of s.toppe) {
    const n = t.n; let up = norma(croce(croce(n, [0, 1, 0]), n)); let ri = croce(up, n); if (t.giro) { const a = t.giro * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), u2 = somma(per(up, c), per(ri, q)); ri = somma(per(ri, c), per(up, -q)); up = u2; }
    const NG = t.disegno in OCCHI ? 7 : 5, base = tv.length / 3;
    for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
      const u = i / NG * 2 - 1, v = j / NG * 2 - 1; let p = somma(somma(t.c, per(ri, u * t.w)), per(up, v * t.h)); p = somma(p, per(n, 0.16));
      let preso = false; for (let k = 0; k < 60; k++) { const d = s.distanza(p); if (d < 0.0008) { preso = true; break; } p = somma(p, per(n, -Math.max(d * 0.8, 0.0012))); if (dot([p[0] - t.c[0], p[1] - t.c[1], p[2] - t.c[2]], n) < -0.14) break; }
      const g = norma(s.gradiente(p)); p = somma(p, per(g, t.alza)); tv.push(...p); tn.push(...g); const d = t.d; tu.push((0.02 + (i / NG) * (d.w - 0.04)) / AW, (d.y + 0.02 + (1 - j / NG) * (d.h - 0.04)) / AH); ts.push(s.nomi[t.osso]); tb.push(t.disegno in OCCHI ? 0 : 1);
    }
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = base + j * (NG + 1) + i, b = a + 1, c = a + NG + 1, d = c + 1; ti.push(a, b, d, a, d, c); }
  }
  const nT = tv.length / 3, tp = new Uint16Array(nT * 3); for (let i = 0; i < nT; i++) for (let k = 0; k < 3; k++) tp[i * 3 + k] = Math.round(clamp((tv[i * 3 + k] - mn[k]) / dim[k], 0, 1) * 65535);
  const j = { id: sp.id, min: mn.map((v) => +v.toFixed(5)), dim: dim.map((v) => +v.toFixed(5)), alto: sp.alto || 1, raggio: sp.raggio || 0.35, tipo: sp.tipo, anima: sp.anima || {},
    ossa: s.ossa.map((o) => [o.nome, o.padre == null ? -1 : s.nomi[o.padre], ...o.pos.map((v) => +v.toFixed(4))]), mesh, lontano, vol: { n: N, cubo, d: b64(rle(vol)) },
    colori: Object.fromEntries(Object.entries({ base: sp.colori, ...(sp.varianti || {}) }).map(([k, c]) => [k, nomiCol.map((n) => { const v = (c[n] ?? sp.colori[n]); return toni(v.c || v).flat(); })])), luci: nomiCol.map((n) => (sp.accesi || []).includes(n) ? 1 : 0),
    toppe: { n: nT, pos: b64(tp), nor: b64(new Int8Array(tn.map((v) => Math.round(v * 127)))), uv: b64(new Float32Array(tu)), osso: b64(new Uint8Array(ts)), idx: b64(new Uint16Array(ti)), bocche: tb, w: AW, h: AH, px: b64(rle32(px)), pxVar } };
  for (const o of s.ossa) if (o.padre != null && !(o.padre in s.nomi)) throw new Error(sp.id + ': osso padre mancante ' + o.padre);
  fs.mkdirSync(FUORI, { recursive: true }); const f = path.join(FUORI, sp.id + '.json'); fs.writeFileSync(f, JSON.stringify(j));
  console.log(`${sp.id.padEnd(14)} ${String(V.length).padStart(6)} punti -> ${mesh.n} (${mesh.ni / 3} tri) / ${lontano.ni / 3} tri, ${s.ossa.length} ossa, cubi ${N.join('x')}, ${(fs.statSync(f).size / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
function rle32(px) { const o = []; for (let i = 0; i < px.length;) { let n = 1; while (n < 255 && i + n * 4 < px.length && px[i + n * 4] === px[i] && px[i + n * 4 + 1] === px[i + 1] && px[i + n * 4 + 2] === px[i + 2] && px[i + n * 4 + 3] === px[i + 3]) n++; o.push(n, px[i], px[i + 1], px[i + 2], px[i + 3]); i += n * 4; } return new Uint8Array(o); }

const vuole = process.argv.slice(2), file = fs.readdirSync(path.join(QUI, 'specie')).filter((f) => f.endsWith('.mjs'));
for (const f of file) { const m = await import(pathToFileURL(path.join(QUI, 'specie', f)).href); for (const sp of [].concat(m.default)) if (!vuole.length || vuole.includes(sp.id)) generaModello(sp); }
