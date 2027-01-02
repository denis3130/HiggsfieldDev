// Ogni stato che le regole danno agli zombie deve avere un corpo: nessuna posa rotta (NaN = zombie invisibile e intoccabile), e i colpi devono poterlo prendere.
//   node prove/corpi.mjs [semi 3,4] [secondi 150] [squadra 3]
import { createRequire } from 'node:module'; import { avvia } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), [semi = '3,4', secondi = 150, squadra = 3] = process.argv.slice(2), s = await avvia(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let male = 0;
await Promise.all(semi.split(',').map(async seme => {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => { male++; console.error('ERRORE', e.message); }); await p.goto(`${s.url}index.html?prova=1&seme=${seme}&qualita=media`); await p.waitForFunction(() => window.PRONTO || window.ERRORE, null, { timeout: 170000 });
  const r = await p.evaluate(async ({ secondi, squadra }) => {
    await gioco.resto; await gioco.preparaRosso(); const { Collega } = await import('/src/logica/collega.js'); gioco.opzioni.squadra = squadra; await gioco.comincia('rosso'); const P = gioco.partita, M = P.missione, rotti = new Map(), stati = {}, intero = a => a.every(Number.isFinite); P.io.cervello = new Collega(P.io, 'bravo');
    for (let k = 0; k < 30 * secondi && gioco.stato === 'gioco'; k++) {
      const q = M.scelte.get(P.io); P.io.cervello.c.carta = q && q.t < 9.6 ? 1 : null; for (const x of P.squadra) x.giocatore.vita = x.giocatore.vitaMax; gioco.avanza(1 / 30, false); // nessuno cade: si arriva a vedere tutti i tipi
      for (const z of P.zombie) { const a = gioco.orda.attori.get(z.id); if (!a) continue; stati[z.stato] = (stati[z.stato] ?? 0) + 1; if (!intero(a.P) || !intero(a.W)) { const n = `${z.tipo ?? 'comune'} ${z.stato}`; rotti.set(n, (rotti.get(n) ?? 0) + 1); } }
      for (const x of P.squadra) if (!Number.isFinite(x.giocatore.x + x.giocatore.yaw)) rotti.set(`persona ${x.nome}`, (rotti.get(`persona ${x.nome}`) ?? 0) + 1);
    }
    return { t: +P.tempo.toFixed(0), chiamata: M.numero, salvati: M.salvati, stati, rotti: [...rotti] };
  }, { secondi: +secondi, squadra: +squadra }); male += r.rotti.length; console.log(r.rotti.length ? 'MALE ' : 'bene ', 'seme', seme, JSON.stringify(r)); await p.close();
})); await b.close(); s.chiudi(); process.exit(male ? 1 : 0);
