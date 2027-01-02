// Registra una clip di «Codice rosso» col suono vero: piu' pezzi della stessa partita, giocata dal computer, attaccati uno dopo l'altro.
//   node prove/clip_rosso.mjs <uscita.mp4> [seme 4] [squadra 3] [larghezza 1280] [qualita media] [pezzi: fase:chiamata:dopo quanti secondi:durata, separati da virgole]
// Se l'uscita e' un .jpg fa solo i provini: un fotogramma ogni mezzo secondo, tutti su un foglio, senza suono. Da guardare prima di una clip lunga.
// Due passate della stessa partita (il caso e' a seme, quindi sono identiche): una suona in un OfflineAudioContext, l'altra fotografa ogni fotogramma. Senza scheda video: circa due secondi a fotogramma.
import { createRequire } from 'node:module'; import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { execFileSync } from 'node:child_process'; import { avvia } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), [uscita, seme = 4, squadra = 3, largo = 1280, qualita = 'media', taglio = 'corri:2:3.2:3,spingi:2:1:7,spingi:3:9:5,carica:3:0:4.5'] = process.argv.slice(2), PEZZI = taglio.split(',').map(x => { const [fase, n, dopo, dura] = x.split(':'); return { fase, n: +n, dopo: +dopo, dura: Math.round(+dura * 30) }; }); if (!uscita) throw new Error('manca il file di uscita');
const FPS = 30, N = PEZZI.reduce((a, q) => a + q.dura, 0), dir = mkdtempSync(join(tmpdir(), 'clip-')), s = await avvia();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function pagina(suono) {
  const p = await b.newPage({ viewport: { width: +largo, height: Math.round(largo * 9 / 16) } }); p.on('pageerror', e => console.error('ERRORE', e.message));
  await p.goto(`${s.url}index.html?prova=1&seme=${seme}&qualita=${qualita}`); await p.waitForFunction(() => window.PRONTO || window.ERRORE, null, { timeout: 180000 });
  await p.evaluate(async ({ suono, durata, squadra }) => {
    await gioco.resto; await gioco.preparaRosso(); const { Collega } = await import('/src/logica/collega.js'), t0 = performance.now(); window.vt = 0; performance.now = () => t0 + vt * 1000;
    const anima = Element.prototype.animate; let anim = []; Element.prototype.animate = function (...k) { const a = anima.apply(this, k); a.pause(); anim.push([a, vt]); return a; }; // le scritte animate seguono il tempo della clip
    const scritte = () => { anim = anim.filter(([a, t]) => { const e = (vt - t) * 1000; if (e >= a.effect.getComputedTiming().endTime) { a.finish(); return false; } a.currentTime = e; return true; }); };
    if (suono) { const S = gioco.suono; window.ctx = new OfflineAudioContext(2, Math.ceil(44100 * durata), 44100); S.riprendi = () => {}; S.contesto = null; S.avvia(ctx); }
    gioco.opzioni.squadra = squadra; await gioco.comincia('rosso'); const P = gioco.partita; P.io.cervello = new Collega(P.io, 'bravo');
    window.passo = mostra => { const q = P.missione.scelte.get(P.io); P.io.cervello.c.carta = q && q.t < 9.6 ? 1 : null; vt += 1 / 30; gioco.avanza(1 / 30, mostra); if (mostra) scritte(); };
    window.salta = ({ fase, n, dopo }) => { const S = gioco.suono, v = S.suona; if (suono) S.suona = () => null; let k = 0; while (k++ < 30 * 400 && gioco.stato === 'gioco' && !(P.missione.fase === fase && P.missione.numero >= n && P.missione.tFase >= dopo)) passo(false); if (suono) S.suona = v; return { t: P.tempo.toFixed(1), fase: P.missione.fase, n: P.missione.numero, stato: gioco.stato, zombie: P.zombie.length }; };
  }, { suono, durata: N / FPS, squadra: +squadra }); return p;
}
const inizi = []; { let a = 0; for (const q of PEZZI) { inizi.push(a); a += q.dura; } }
try {
  if (uscita.endsWith('.jpg')) { const p = await pagina(false); let n = 0; for (let i = 0; i < N; i++) { const k = inizi.indexOf(i); if (k >= 0) console.log('pezzo', k, 'dal provino', n, JSON.stringify(await p.evaluate(q => salta(q), PEZZI[k]))); const si = (i - inizi.findLast(a => a <= i)) % 15 === 0; await p.evaluate(si => { passo(si); if (si) window.FINE?.(); }, si); if (si) await p.screenshot({ path: join(dir, String(n++).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 }); }
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', 1, '-i', join(dir, '%04d.jpg'), '-vf', `scale=400:-2,tile=5x${Math.ceil(n / 5)}:padding=4`, '-frames:v', 1, uscita].map(String)); console.log('provini', n); await b.close(); s.chiudi(); rmSync(dir, { recursive: true, force: true }); process.exit(0); }
  const q = await pagina(true), r = await q.evaluate(async ({ N, PEZZI, inizi }) => {
    let guasto = null; const salto = []; for (let i = 0; i < N; i++) ctx.suspend(Math.floor(i / 30 * 44100 / 128) * 128 / 44100).then(() => { try { const k = inizi.indexOf(i); if (k >= 0) salto.push(salta(PEZZI[k])); passo(false); } catch (e) { guasto ??= String(e.stack); } ctx.resume(); });
    const a = await ctx.startRendering(), L = a.getChannelData(0), D = a.getChannelData(1), o = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, D[i])) * 32767; }
    const u = new Uint8Array(o.buffer), pezzi = []; for (let i = 0; i < u.length; i += 32766) pezzi.push(btoa(String.fromCharCode(...u.subarray(i, i + 32766)))); return { guasto, salto, pezzi };
  }, { N, PEZZI, inizi }); if (r.guasto) throw new Error(r.guasto); console.log('suono fatto; salto nella lotta:', JSON.stringify(r.salto)); writeFileSync(join(dir, 'suono.raw'), Buffer.concat(r.pezzi.map(x => Buffer.from(x, 'base64')))); await q.close();
  const p = await pagina(false); for (let i = 0; i < N; i++) { const k = inizi.indexOf(i); if (k >= 0) console.log('pezzo', k, JSON.stringify(await p.evaluate(q => salta(q), PEZZI[k]))); await p.evaluate(() => { passo(true); window.FINE?.(); }); await p.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 }); }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', join(dir, '%04d.jpg'), '-f', 's16le', '-ar', 44100, '-ac', 2, '-i', join(dir, 'suono.raw'), '-c:v', 'libx264', '-crf', 19, '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', uscita].map(String)); console.log('fatto', uscita, N, 'fotogrammi');
} finally { await b.close(); s.chiudi(); rmSync(dir, { recursive: true, force: true }); }
