// Registra una clip di gioco vera, col suono vero: prima il numero con la pistola, poi un salto dentro la battaglia col robot che gioca.
//   node prove/clip.mjs <uscita.mp4> [seme 5] [secondi di numero 9.6] [secondi di lotta 9] [larghezza 1280] [non prima del secondo 75]
// Due passate della stessa partita (il caso è a seme, quindi sono identiche): una suona in un OfflineAudioContext, l'altra fotografa ogni fotogramma.
// Senza scheda video servono circa due secondi a fotogramma: 18 secondi di clip = venti minuti. Lanciarlo in sottofondo.
import { createRequire } from 'node:module'; import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { execFileSync } from 'node:child_process'; import { avvia, RADICE } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), [uscita, seme = 5, trucco = 9.6, lotta = 9, largo = 1280, prima = 75] = process.argv.slice(2); if (!uscita) throw new Error('manca il file di uscita');
const FPS = 30, A = Math.round(trucco * FPS), B = Math.round(lotta * FPS), dir = mkdtempSync(join(tmpdir(), 'clip-')), s = await avvia();
const robot = readFileSync(RADICE + 'prove/logica_robot.mjs', 'utf8').split('\n').filter(r => !/^import .* from 'node:|^const qui =|^export const (mappa|arredi) =/.test(r)).join('\n').split('export function gioca(')[0]; // solo il giocatore finto, senza la parte che legge i file
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function pagina(suono) {
  const p = await b.newPage({ viewport: { width: +largo, height: Math.round(largo * 9 / 16) } }); p.on('pageerror', e => console.error('ERRORE', e.message)); await p.route('**/prove/robot_pagina.js', r => r.fulfill({ contentType: 'text/javascript', body: robot }));
  await p.goto(`${s.url}index.html?prova=1&seme=${seme}&qualita=media`); await p.waitForFunction(() => window.PRONTO || window.ERRORE, null, { timeout: 180000 });
  await p.evaluate(async ({ suono, durata, prima }) => {
    await gioco.resto; const { Robot } = await import('/prove/robot_pagina.js'), t0 = performance.now(); window.vt = 0; performance.now = () => t0 + vt * 1000;
    const anima = Element.prototype.animate; let anim = []; Element.prototype.animate = function (...k) { const a = anima.apply(this, k); a.pause(); anim.push([a, vt]); return a; }; // le scritte animate seguono il tempo della clip
    const scritte = () => { anim = anim.filter(([a, t]) => { const e = (vt - t) * 1000; if (e >= a.effect.getComputedTiming().endTime) { a.finish(); return false; } a.currentTime = e; return true; }); };
    if (suono) { const S = gioco.suono; window.ctx = new OfflineAudioContext(2, Math.ceil(44100 * durata), 44100); S.riprendi = () => {}; S.contesto = null; S.avvia(ctx); }
    gioco.vai('gioca'); const P = gioco.partita, g = P.giocatore; window.passo = mostra => { vt += 1 / 30; gioco.avanza(1 / 30, mostra); if (mostra) scritte(); };
    const davanti = () => P.zombie.filter(z => { const dx = z.x - g.x, dz = z.z - g.z, D = Math.hypot(dx, dz); return z.stato !== 'cade' && D < 9 && (-Math.sin(g.yaw) * dx - Math.cos(g.yaw) * dz) / D > .8; }).length;
    window.salta = () => { const R = new Robot(P, 'bravo', 1); gioco.comandi.leggi = () => ({ ...R.comandi(1 / 30) }); let k = 0; while (k < 18000 && gioco.stato === 'gioco') { passo(false); if (++k > 30 * prima && davanti() >= 4 && P.armi.stato === 'pronta') break; } return { secondi: k / 30, ondata: P.ondata, arma: P.armi.mano.id, stato: gioco.stato }; };
  }, { suono, durata: (A + B) / FPS, prima: +prima }); return p;
}
try {
  const q = await pagina(true), r = await q.evaluate(async ({ N, A }) => {
    let guasto = null, salto = null; const S = gioco.suono; for (let i = 0; i < N; i++) ctx.suspend(Math.floor(i / 30 * 44100 / 128) * 128 / 44100).then(() => { try { if (i === A) { const v = S.suona; S.suona = () => null; salto = salta(); S.suona = v; } passo(false); } catch (e) { guasto ??= String(e.stack); } ctx.resume(); });
    const a = await ctx.startRendering(), L = a.getChannelData(0), D = a.getChannelData(1), o = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, D[i])) * 32767; }
    const u = new Uint8Array(o.buffer), pezzi = []; for (let i = 0; i < u.length; i += 32766) pezzi.push(btoa(String.fromCharCode(...u.subarray(i, i + 32766)))); return { guasto, salto, pezzi };
  }, { N: A + B, A }); if (r.guasto) throw new Error(r.guasto); console.log('suono fatto; salto nella lotta:', JSON.stringify(r.salto)); writeFileSync(join(dir, 'suono.raw'), Buffer.concat(r.pezzi.map(x => Buffer.from(x, 'base64')))); await q.close();
  const p = await pagina(false); for (let i = 0; i < A + B; i++) { if (i === A) console.log('video, salto:', JSON.stringify(await p.evaluate(() => salta()))); await p.evaluate(() => { passo(true); window.FINE?.(); }); await p.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 }); }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', join(dir, '%04d.jpg'), '-f', 's16le', '-ar', 44100, '-ac', 2, '-i', join(dir, 'suono.raw'), '-c:v', 'libx264', '-crf', 19, '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', uscita].map(String)); console.log('fatto', uscita, A + B, 'fotogrammi');
} finally { await b.close(); s.chiudi(); rmSync(dir, { recursive: true, force: true }); }
