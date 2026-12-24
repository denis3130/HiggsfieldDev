// dettagli.mjs: i due modelli piu' leggeri per chi sta lontano. Usato da genera.mjs; da solo rifa' quelli dei modelli gia' cotti: node dettagli.mjs [id ...]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const QUI = import.meta.dirname, FUORI = path.join(QUI, '../gioco/modelli'), S = '/tmp/claude-0/s/894799763055/scratchpad';
export async function semplificatore() { const req = createRequire((process.env.ATTREZZI || S + '/attrezzi') + '/x.js'), { MeshoptSimplifier: MS } = await import(pathToFileURL(req.resolve('meshoptimizer')).href); await MS.ready; return MS; }
// I = triangoli pieni, pos/nor/uv in numeri veri; tipo decide quanto si taglia. Restituisce [medio, lontano]
export function dettagli(MS, I, pos, nor, UV, tipo) {
  const n = pos.length / 3, AT = new Float32Array(n * 5); for (let i = 0; i < n; i++) AT.set([UV[i * 2], UV[i * 2 + 1], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], i * 5); const T = I.length / 3, cosa = tipo === 'cosa', m1 = Math.round(cosa ? Math.min(2600, Math.max(260, T * 0.26)) : Math.min(5200, T * 0.30)), m2 = Math.round(cosa ? Math.min(620, Math.max(90, T * 0.065)) : Math.min(1500, Math.max(500, T * 0.09)));
  const fai = (da, k, e, pesi, f) => MS.simplifyWithAttributes(da, pos, 3, AT, 5, pesi, null, Math.min(da.length, k * 3), e, f)[0]; let a = fai(I, m1, 0.10, [0.6, 0.6, 0.2, 0.2, 0.2], []); if (a.length > m1 * 3 * 1.15) a = fai(I, m1, 0.12, [0.45, 0.45, 0.2, 0.2, 0.2], ['Permissive']); let b = fai(a, m2, 0.35, [0.12, 0.12, 0.1, 0.1, 0.1], ['Permissive', 'Prune']); if (b.length > m2 * 3 * 1.3) b = fai(a, m2, 1, [0.02, 0.02, 0.02, 0.02, 0.02], ['Permissive', 'Prune']); return [a, b];
}
// Un triangolo lontano che tocca due "isole" del disegno pescherebbe colori a caso in mezzo al foglio (righe e macchie). Ogni triangolo va quindi su un'isola sola:
// quella che gli passa piu' vicino; gli angoli che non ce l'hanno diventano vertici nuovi, stesso posto ma col disegno del punto piu' vicino di quell'isola.
function cuci(I0, L, pos, nor, n) {
  const p = new Int32Array(n).map((_, i) => i), r = (i) => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; }; for (let t = 0; t < I0.length; t += 3) { p[r(I0[t])] = r(I0[t + 1]); p[r(I0[t + 2])] = r(I0[t + 1]); }
  const isola = new Int32Array(n).map((_, i) => r(i)), gente = new Map(); for (let i = 0; i < n; i++) { let g = gente.get(isola[i]); if (!g) gente.set(isola[i], g = []); g.push(i); }
  const d2 = (a, b) => { const x = pos[a * 3] - pos[b * 3], y = pos[a * 3 + 1] - pos[b * 3 + 1], z = pos[a * 3 + 2] - pos[b * 3 + 2]; return x * x + y * y + z * z; }, nn = (a, b) => nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2];
  const nuovi = [], gia = new Map(); let rotti = 0;
  const out = L.map((I) => { const o = Uint32Array.from(I); for (let t = 0; t < o.length; t += 3) { const v = [o[t], o[t + 1], o[t + 2]]; if (isola[v[0]] === isola[v[1]] && isola[v[1]] === isola[v[2]]) continue; rotti++;
      const lato = Math.max(d2(v[0], v[1]), d2(v[1], v[2]), d2(v[2], v[0])), cx = (pos[v[0] * 3] + pos[v[1] * 3] + pos[v[2] * 3]) / 3, cy = (pos[v[0] * 3 + 1] + pos[v[1] * 3 + 1] + pos[v[2] * 3 + 1]) / 3, cz = (pos[v[0] * 3 + 2] + pos[v[1] * 3 + 2] + pos[v[2] * 3 + 2]) / 3;
      const cand = new Set(v.map((q) => isola[q])), vic = []; for (let i = 0; i < n; i++) { const x = pos[i * 3] - cx, y = pos[i * 3 + 1] - cy, z = pos[i * 3 + 2] - cz, d = x * x + y * y + z * z; if (d < lato * 0.5) vic.push([d, i]); } vic.sort((a, b) => a[0] - b[0]); for (const [, i] of vic) { cand.add(isola[i]); if (cand.size > 16) break; }
      let bene = null, costo = 1e9; for (const c of cand) { const g = gente.get(c), w = v.map((q) => { if (isola[q] === c) return [q, 0]; let m = g[0], e = 1e9; for (const i of g) { const k = d2(q, i) + lato * 0.35 * (1 - nn(q, i)); if (k < e) { e = k; m = i; } } return [m, e]; }); let k = w[0][1] + w[1][1] + w[2][1]; if (w[0][0] === w[1][0] || w[1][0] === w[2][0] || w[2][0] === w[0][0]) k += lato * 0.25; if (k < costo) { costo = k; bene = w; } }
      for (let q = 0; q < 3; q++) { const [m] = bene[q]; if (m === v[q]) continue; const k = v[q] * 1e6 + m; let j = gia.get(k); if (j === undefined) { j = n + nuovi.length; nuovi.push([v[q], m]); gia.set(k, j); } o[t + q] = j; } }
    return o; });
  return { L: out, nuovi, rotti };
}
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), da = (s, C) => { const b = Buffer.from(s, 'base64'); return new C(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
// rifa' i due modelli leggeri di un file gia' cotto (si puo' ripetere: i vertici aggiunti l'altra volta si buttano)
export function rifai(MS, file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j.v !== 2) return null; const prima = j.idx.map((d) => Buffer.from(d, 'base64').length / (j.n > 65535 ? 12 : 6)), n = j.n0 || j.n, C0 = j.n > 65535 ? Uint32Array : Uint16Array, I = new Uint32Array(da(j.idx[0], C0)), CAMPI = ['pos', 'nor', 'si', 'sw', 'k', 'uv', 'verso'].filter((k) => j[k]);
  const B = Object.fromEntries(CAMPI.map((k) => { const b = Buffer.from(j[k], 'base64'), passo = b.length / j.n; return [k, { b: b.subarray(0, n * passo), passo }]; })), P = da(j.pos, Uint16Array), N = da(j.nor, Int8Array), U = da(j.uv, Uint16Array), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = j.min[k] + P[i * 4 + k] / 65535 * j.dim[k]; nor[i * 3 + k] = N[i * 4 + k] / 127; } uv[i * 2] = U[i * 2] / 65535; uv[i * 2 + 1] = U[i * 2 + 1] / 65535; }
  const { L, nuovi, rotti } = cuci(I, dettagli(MS, I, pos, nor, uv, j.tipo), pos, nor, n), m = n + nuovi.length, C = m > 65535 ? Uint32Array : Uint16Array;
  for (const k of CAMPI) { const { b, passo } = B[k], o = Buffer.alloc(m * passo); b.copy(o); nuovi.forEach(([v, dis], i) => { const q = k === 'uv' ? dis : v; b.copy(o, (n + i) * passo, q * passo, (q + 1) * passo); }); j[k] = o.toString('base64'); }
  j.n = m; j.n0 = n; j.idx = [I, ...L].map((a) => b64(new C(a))); fs.writeFileSync(file, JSON.stringify(j)); return { prima, dopo: [I, ...L].map((a) => a.length / 3), rotti, nuovi: nuovi.length };
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(QUI, 'dettagli.mjs')) {
  const MS = await semplificatore(), voglio = process.argv.slice(2);
  for (const f of fs.readdirSync(FUORI).filter((q) => q.endsWith('.json')).sort()) { const id = f.slice(0, -5); if (voglio.length && !voglio.includes(id)) continue; const r = rifai(MS, path.join(FUORI, f)); console.log(id.padEnd(13), r ? r.prima.join('/') + ' -> ' + r.dopo.join('/') + '  ricuciti ' + r.rotti + ', vertici in piu\' ' + r.nuovi : 'formato vecchio'); }
}
