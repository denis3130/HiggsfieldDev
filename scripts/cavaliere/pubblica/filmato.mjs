// filmato.mjs: strisce di fotogrammi di una mossa DENTRO il gioco (molle, mantello, dissolvenze vere), dal punto di vista scelto.
//   MODELLI=<bozza in gioco/assets> (e NEMICO=<bozza>) prova un modello diverso senza toccare il sito
//   node pubblica/filmato.mjs <cartella sito> <prefisso> '<json: [[mossa, az, passo in s, quanti, dist, alto],...]>' [lato riquadro]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
const [, , sito, pre, elenco, L = 300] = process.argv, S = path.resolve('/tmp/claude-0/s/099722553806/scratchpad', sito), A = Math.round(+L * 1.15);
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', mp3: 'audio/mpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(S, u === '/' ? 'index.html' : u); for (const [n, v] of [['cavaliere', process.env.MODELLI], ['spento', process.env.NEMICO]]) if (v && u.startsWith(`/assets/${n}/`)) f = path.resolve('../cav/gioco/assets', v, u.split('/').pop().replace(n, v)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPI[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok));
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +L, height: A } })).newPage(), err = [];
p.on('pageerror', (e) => err.push('eccezione: ' + e.message)); const t0 = Date.now();
await p.goto(`http://localhost:${srv.address().port}/?prova=1&qualita=media`); await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 200000 });
await p.evaluate(() => { PROVA.ferma(); PROVA.imposta({ seme: 5 }); PROVA.scena('guarda'); document.querySelectorAll('#guarda, .ui').forEach((e) => { e.style.visibility = 'hidden'; }); });
for (const [m, az = -0.7, dt = 0.1, n = 12, dist = 4.2, alto = 1.0] of JSON.parse(elenco)) {
  const url = await p.evaluate(async ([m, az, dt, n, dist, alto, L, A]) => {
    const G = PROVA.mondo.guarda, col = Math.min(8, n), rig = Math.ceil(n / col), c = document.createElement('canvas'); c.width = L * col; c.height = A * rig; const x = c.getContext('2d');
    G.gira = false; G.metti({ luce: 'studio', giro: false, visiera: true }); G._ferma(); PROVA.passo(0.8, false); const v = { az, el: 0.06, dist, alto }; const fissa = () => { Object.assign(G, v); Object.assign(G.vuole, v); }; fissa(); G.suona(m);
    for (let i = 0; i < n; i++) { fissa(); PROVA.passo(i ? dt : 1 / 60); x.drawImage(PROVA.mondo.tela, (i % col) * L, Math.floor(i / col) * A, L, A); x.fillStyle = '#fc8'; x.font = '15px sans-serif'; x.fillText(`${m} ${(i * dt).toFixed(2)}`, (i % col) * L + 6, Math.floor(i / col) * A + 18); }
    return c.toDataURL('image/jpeg', 0.9);
  }, [m, az, dt, n, dist, alto, +L, A]);
  fs.writeFileSync(`prove/${pre}_${m}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(m, ((Date.now() - t0) / 1000).toFixed(1), 's');
}
console.log('errori', err.length, err.slice(0, 4)); await b.close(); srv.close();
