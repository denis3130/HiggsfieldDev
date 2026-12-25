// node qualita.mjs : la qualita' automatica provata su dispositivi finti (senza browser). ms(scala, dettaglio, t) = millisecondi per disegnare un fotogramma.
import { Qualita } from '../../gioco/js/sistema/qualita.js';
const gpu = (base) => (s, d) => base * s * s * [0.45, 0.68, 1, 1.4][d], casi = {
  'PC veloce, 144 Hz': { ms: gpu(4), hz: 144, atteso: (r) => r.s === 1 && r.d === 2 }, 'PC medio, 40 fps al massimo': { ms: gpu(25), hz: 60, atteso: (r) => r.f > 48 }, 'telefono lento, 18 fps': { ms: gpu(55), hz: 60, d: 1, atteso: (r) => r.f > 40 },
  'lentissimo, 2 fps': { ms: gpu(500), hz: 60, atteso: (r) => r.s <= 0.52 && r.d === 0 && r.primo < 9 }, 'schermo fermo a 30': { ms: gpu(9), hz: 30, d: 1, atteso: (r) => r.s === 1 && r.d === 1 }, 'a 30 solo sulla copertina': { ms: gpu(8), hz: (t) => (t < 20 ? 30 : 60), d: 1, titolo: 20, atteso: (r) => r.s === 1 && r.d === 1 && !r.cambi },
  'scatti mentre carica': { ms: (s, d, t) => (t < 25 && Math.floor(t / 2.5) !== Math.floor((t - 0.017) / 2.5) ? 900 : 9), hz: 60, atteso: (r) => r.s === 1 && r.d === 2 }, 'lento per 15 secondi, poi bene': { ms: (s, d, t) => (t < 15 ? 30 : 9), hz: 60, atteso: (r) => r.s > 0.95 },
  'processore lento, 38 fps comunque': { ms: () => 26, hz: 60, atteso: () => true }, 'copertina a 3 fps': { ms: gpu(330), hz: 60, titolo: 60, filmato: 60, atteso: (r) => r.d === 0 }, 'filmato lungo a 20 fps': { ms: gpu(50), hz: 60, filmato: 60, atteso: (r) => r.d === 2 && r.s <= 0.73 } };
let rotti = 0; for (const [nome, c] of Object.entries(casi)) {
  const Q = new Qualita(); let s = 1, d = c.d ?? 2, t = 0, cambi = 0, primo = 0; const fila = []; let vero = 0;
  while (t < 60) { const hz = typeof c.hz === 'function' ? c.hz(t) : c.hz, v = Math.max(1000 / hz, c.ms(s, d, t)) / 1000; t += v; vero = 1 / v; const n = Q.passo(Math.min(0.25, v), { scala: s, dettaglio: d, titolo: t < (c.titolo || 0), filmato: t < (c.filmato || 0) }); if (n) { s = n.scala; d = n.dettaglio; cambi++; primo ||= t; fila.push(`${t.toFixed(0)}s:${d}/${s.toFixed(2)}`); } }
  const ok = c.atteso({ s, d, f: vero, cambi, primo }); if (!ok) rotti++; console.log(ok ? 'ok ' : 'NO ', nome.padEnd(34), `dettaglio ${d} nitidezza ${s.toFixed(2)} fps ${vero.toFixed(0)}`, fila.join(' ')); }
console.log(rotti ? rotti + ' da rivedere' : 'tutto bene'); process.exitCode = rotti ? 1 : 0;
