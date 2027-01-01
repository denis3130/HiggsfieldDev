// Quanto è varia una partita: durata, tempi morti, novità e stanze viste dal giocatore automatico. Da rifare prima e dopo ogni cambio alle regole.
//   node prove/ritmo.mjs [profilo: principiante|normale|bravo] [primo seme 1] [ultimo seme 4]     (più processi insieme = più in fretta)
import { gioca, mappa, media } from './logica_robot.mjs';
const [profilo = 'normale', da = 1, a = 4] = process.argv.slice(2), stanze = Array.isArray(mappa.stanze) ? mappa.stanze : Object.entries(mappa.stanze).map(([id, s]) => ({ id, ...s })), R = [], mai = new Set(stanze.map(s => s.id));
for (let seme = +da; seme <= +a; seme++) {
  let n = 0, vuoto = 0, fila = 0, lungo = 0; const viste = new Set(), novita = [];
  const r = gioca({ profilo, seme, minuti: 45, controlla(p) {
    if (!n++) for (const [e, nome] of [['porta', () => 'porta'], ['corrente', () => 'corrente'], ['flebo', d => d.quale], ['arma_presa', d => d.arma + (d.potenziata ? '+' : '')]]) p.eventi.su(e, d => { const q = nome(d); if (q === 'porta' || !novita.some(x => x[1] === q)) novita.push([p.tempo, q]); });
    if (n % 6) return; const g = p.giocatore; let vicino = 1e9; // dieci volte al secondo
    for (const z of p.zombie) if (z.vita > 0) vicino = Math.min(vicino, Math.hypot(z.x - g.x, z.z - g.z));
    if (vicino > 10) { vuoto += .1; lungo = Math.max(lungo, fila += .1); } else fila = 0;
    const s = stanze.find(s => g.x >= s.x0 && g.x < s.x1 && g.z >= s.z0 && g.z < s.z1); if (s) { viste.add(s.id); mai.delete(s.id); } } });
  const m = t => (t / 60).toFixed(1); R.push({ min: r.tempo / 60, ondata: r.ondata, punti: r.punti, vuoto: vuoto / r.tempo, stanze: viste.size });
  console.log(`seme ${seme}: ondata ${r.ondata}, ${m(r.tempo)} min, ${r.punti} punti, nessuno entro 10 m per il ${Math.round(100 * vuoto / r.tempo)}% del tempo (al massimo ${Math.round(lungo)} s di fila), stanze ${viste.size}/${stanze.length}, novità: ${novita.map(([t, q]) => `${q} ${m(t)}`).join(', ')}`);
}
const q = k => media(R.map(r => r[k])); console.log(`${profilo}, ${R.length} partite: ${q('min').toFixed(1)} min, ondata ${q('ondata').toFixed(1)}, ${Math.round(q('punti'))} punti, vuoto ${Math.round(100 * q('vuoto'))}%, stanze ${q('stanze').toFixed(1)}; mai viste: ${[...mai].join(', ') || 'nessuna'}`);
