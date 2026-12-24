// fiale_foto.mjs: come pubblica/foto_def.mjs, ma con QUALITA=media si vede quello che si vede sul telefono (modello leggero al 45% e texture a meta' lato). Le bozze sono a 1024: le texture piccole di un montaggio a 2048 sono proprio quelle, quindi '_m' viene servito con quelle piene.
//   MODELLI=<bozza in gioco/assets> (e NEMICO=<bozza>) prova un modello diverso senza toccare il sito
//   node pubblica/foto_def.mjs <cartella del sito rispetto a scratchpad> <prefisso> '<json: [[nome,{az,el,dist,alto,luce,visiera,mossa,t,fiale}],...]>' [larg] [alt] [scala]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
const [, , sito, pre, elenco, l = 720, a = 960, sc = 1] = process.argv, S = path.resolve('/tmp/claude-0/s/099722553806/scratchpad', sito);
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', mp3: 'audio/mpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(S, u === '/' ? 'index.html' : u); for (const [n, v] of [['cavaliere', process.env.MODELLI], ['spento', process.env.NEMICO]]) if (v && u.startsWith(`/assets/${n}/`)) f = path.resolve('../cav/gioco/assets', v, u.split('/').pop().replace(n, v)); if (process.env.MODELLI && f.includes(process.env.MODELLI)) f = f.replace('_m.webp', '.webp'); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPI[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok));
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +l, height: +a }, deviceScaleFactor: +sc })).newPage(), err = [];
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver|parallel_shader/i.test(m.text())) err.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => err.push('eccezione: ' + e.message));
const t0 = Date.now(); await p.goto(`http://localhost:${srv.address().port}/?prova=1&qualita=${process.env.QUALITA || 'alta'}`); await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 200000 }).catch(() => err.push('NON PRONTO'));
console.log('pronto', ((Date.now() - t0) / 1000).toFixed(1), 's'); await p.evaluate(() => { PROVA.ferma(); PROVA.imposta({ seme: 5 }); PROVA.scena('guarda'); document.querySelectorAll('#guarda, .ui').forEach((e) => { e.style.visibility = 'hidden'; }); });
for (const [n, o] of JSON.parse(elenco)) {
  await p.evaluate((o) => { const G = PROVA.mondo.guarda; G.gira = false; G.metti({ luce: o.luce || 'studio', giro: false, visiera: !!o.visiera, ...(o.fiale !== undefined ? { fiale: o.fiale } : {}) }); const v = { az: o.az ?? 0.5, el: o.el ?? 0.05, dist: o.dist ?? 4.6, alto: o.alto ?? 0.98 }; Object.assign(G, v); Object.assign(G.vuole, v); if (o.mossa) { G._ferma(); PROVA.passo(0.4, false); G.suona(o.mossa); PROVA.passo(o.t || 0.5, false); PROVA.passo(1 / 60); } else PROVA.passo(o.t || 0.7); Object.assign(G, v); PROVA.passo(1 / 60); }, o);
  await p.screenshot({ path: `prove/${pre}_${n}.png` }); console.log(n, ((Date.now() - t0) / 1000).toFixed(1), 's');
}
console.log('errori', err.length, [...new Set(err)].slice(0, 5)); await b.close(); srv.close();
