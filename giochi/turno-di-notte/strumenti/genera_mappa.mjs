// Dalla pianta (dati/pianta.mjs) ricava muri, architravi, davanzali e punti d'ingresso: scrive dati/mappa.json.
// Uso: node strumenti/genera_mappa.mjs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as P from '../dati/pianta.mjs';

const INTERNO = 0.2, ESTERNO = 0.3, r3 = n => Math.round(n * 1000) / 1000;

export function generaMappa({ stanze, aperture, interazioni, luci, giocatore }) {
  const muri = [];
  for (const asse of ['x', 'z']) {
    const [lungo, fisso] = asse === 'x' ? ['x', 'z'] : ['z', 'x'];
    const quote = [...new Set(stanze.flatMap(s => [s[fisso + '0'], s[fisso + '1']]))].sort((a, b) => a - b);
    for (const q of quote) {
      const lati = stanze.flatMap(s => [s[fisso + '1'] === q && { s, lato: -1 }, s[fisso + '0'] === q && { s, lato: 1 }].filter(Boolean)); // lato -1: la stanza sta prima della quota
      const tagli = [...new Set(lati.flatMap(l => [l.s[lungo + '0'], l.s[lungo + '1']]))].sort((a, b) => a - b); let pezzi = [];
      for (let i = 0; i + 1 < tagli.length; i++) {
        const a = tagli[i], b = tagli[i + 1], m = (a + b) / 2, chi = v => lati.find(l => l.lato === v && l.s[lungo + '0'] < m && l.s[lungo + '1'] > m)?.s ?? null, prima = chi(-1), dopo = chi(1);
        if (!prima && !dopo) continue; const u = pezzi.at(-1);
        if (u && u.b === a && u.prima === prima && u.dopo === dopo) u.b = b; else pezzi.push({ a, b, prima, dopo });
      }
      for (const p of pezzi) {
        const s = p.prima && p.dopo ? INTERNO : ESTERNO, alto = Math.max(p.prima?.h ?? 0, p.dopo?.h ?? 0) + .3, base = { asse, q, s, prima: p.prima?.id ?? null, dopo: p.dopo?.id ?? null };
        const buchi = aperture.filter(o => o.asse === asse && Math.abs(o[fisso] - q) < 1e-6 && o[lungo] > p.a && o[lungo] < p.b).sort((A, B) => A[lungo] - B[lungo]); let da = p.a;
        const metti = (a, b, y0, y1, extra = {}) => { if (b - a > 1e-6 && y1 - y0 > 1e-6) muri.push({ ...base, a: r3(a), b: r3(b), y0: r3(y0), y1: r3(y1), ...extra }); };
        for (const o of buchi) {
          const a = o[lungo] - o.l / 2, b = o[lungo] + o.l / 2, d = o.d ?? 0; if (a < p.a + .1 || b > p.b - .1) throw new Error(`apertura ${o.id} troppo vicina a un angolo`);
          metti(da, a, 0, alto); metti(a, b, 0, d, { di: o.id }); metti(a, b, d + o.h, alto, { di: o.id }); da = b; o._tra = [base.prima, base.dopo];
        }
        metti(da, p.b, 0, alto);
      }
    }
  }
  const ap = aperture.map(({ _tra, ...o }) => {
    if (!_tra) throw new Error(`apertura ${o.id} non sta su nessun muro`);
    const r = { ...o, d: o.d ?? 0, tra: _tra };
    if (o.tipo === 'entrata' || o.tipo === 'finestra') { // da che parte sta il fuori: normale verso l'interno
      const dentroDopo = _tra[1] !== null, n = dentroDopo ? 1 : -1; if (_tra[0] && _tra[1]) throw new Error(`${o.id} non da' sull'esterno`);
      r.stanza = _tra[0] ?? _tra[1]; r.dentro = o.asse === 'x' ? [0, n] : [n, 0]; // direzione (x,z) che entra nella stanza
      if (o.tipo === 'entrata') r.nascita = [r3(o.x - r.dentro[0] * 5), r3(o.z - r.dentro[1] * 5)];
    }
    return r;
  });
  return { versione: 1, stanze, muri, aperture: ap, interazioni, luci: luci.map((l, i) => ({ id: `l${i}`, ...l })), giocatore };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('../dati/mappa.json', import.meta.url), m = generaMappa(P);
  if (existsSync(file)) { const v = JSON.parse(readFileSync(file, 'utf8')); if (v.arredi) m.arredi = v.arredi; } // gli arredi li mette chi arreda: non si perdono
  writeFileSync(file, JSON.stringify(m, null, 1)); console.log(`muri ${m.muri.length}, aperture ${m.aperture.length}, luci ${m.luci.length}`);
}
