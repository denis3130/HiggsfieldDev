// Calcola una volta per tutte le strade della barella e le scrive in dati/rotaie.json.  Uso: node strumenti/genera_rotaie.mjs [--prova]
// Con --prova non scrive: controlla che il file corrisponda alla mappa di adesso. Da rifare se cambiano muri, mobili o i posti in src/logica/rosso.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { mappa, arredi } from '../prove/logica_robot.mjs';
import { Partita } from '../src/logica/partita.js';
import { POSTI } from '../src/logica/rosso.js';
import { largo } from '../src/logica/rotaia.js';

const FILE = new URL('../dati/rotaie.json', import.meta.url), prova = process.argv.includes('--prova'), p = new Partita({ mappa, arredi, modo: 'rosso' }), s = p.spazio, r = { posti: {} }; let male = 0;
for (const id in POSTI) {
  const R = p.missione.rotaia(id); if (!R) { console.log(id, 'NON SI PASSA'); male++; continue; }
  for (const d of POSTI[id].porte) s.porta(d, true);
  // margine: spazio tra la sagoma della barella e quello che ha attorno; sterzata: gradi al metro
  let min = 9, dove = 0, sterza = 0, prima = null; const q = {}; for (let u = 0; u <= R.lungo; u += 0.05) {
    R.posa(u, q); const c = Math.cos(q.giro), n = Math.sin(q.giro); for (let a = -0.99; a <= 0.99; a += 0.11) for (const b of [-0.36, 0, 0.36]) { const d = largo(s, q.x + n * a + c * b, q.z + c * a - n * b); if (d < min) { min = d; dove = u; } }
    if (prima != null) sterza = Math.max(sterza, Math.abs(Math.atan2(Math.sin(q.giro - prima), Math.cos(q.giro - prima))) / 0.05 * 57.3); prima = q.giro;
  }
  R.posa(dove, q); console.log(id.padEnd(14), `lunga ${R.lungo.toFixed(1)} m, margine ${(min * 100).toFixed(0)} cm a ${dove.toFixed(1)} m (${q.x.toFixed(1)}, ${q.z.toFixed(1)}), sterzata ${sterza.toFixed(0)}°/m`); if (min < 0.005) male++;
  r.posti[id] = { punti: R.punti.map(([x, z]) => [+x.toFixed(3), +z.toFixed(3)]) }; for (const d of POSTI[id].porte) s.porta(d, false);
}
if (prova) { const ora = JSON.stringify(r), suo = readFileSync(FILE, 'utf8'); if (ora !== suo) { console.log('dati/rotaie.json non corrisponde alla mappa: rifarlo'); male++; } else console.log('dati/rotaie.json è giusto'); }
else writeFileSync(FILE, JSON.stringify(r)); if (male) process.exit(1);
