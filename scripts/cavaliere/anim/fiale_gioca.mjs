// fiale_gioca.mjs (gesti): Cura e Accendi premute davvero in partita (fiale che spariscono dalla fondina, vetro, fuoco, visiera). [SITO=sito_nuovo] [MODELLI=bozza_gesti] node anim/fiale_gioca.mjs <prefisso> '[{"tasto":"cura","occhio":null|[az,el,dist,alto],"dt":0.12,"n":16}]' [larghezza 320] [altezza 280] [colonne 8]
//   -> prove/<prefisso>_<tasto>.jpg (una riga o piu' per occhio; occhio null = camera del gioco). "poi":[[1.05,"leggero"]] preme un altro tasto quando la mossa arriva a quel tempo
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
const [, , pre, elenco, L = 320, A = 280, COL = 8] = process.argv, SCR = '/tmp/claude-0/s/099722553806/scratchpad', S = path.resolve(SCR, process.env.SITO || 'sito_nuovo'), AS = SCR + '/cav/gioco/assets';
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', mp3: 'audio/mpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(S, u === '/' ? 'index.html' : u); const v = process.env.MODELLI; if (v && u.startsWith('/assets/cavaliere/')) f = path.resolve(AS, v, u.split('/').pop().replace('cavaliere', v)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPI[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok)); const err = [], t0 = Date.now();
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +L, height: +A } })).newPage(); p.on('pageerror', (e) => err.push('eccezione: ' + e.message));
await p.goto(`http://localhost:${srv.address().port}/?prova=1&qualita=${process.env.QUALITA || 'media'}`); await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 200000 });
await p.evaluate(() => { PROVA.ferma(); const s = document.createElement('style'); s.textContent = '.ui, #ui, #barre, #toc { visibility: hidden !important; }'; document.head.append(s); });
for (const o of JSON.parse(elenco)) {
  const r = await p.evaluate(async ([o, L, A, COL]) => {
    const { tasto, occhi = [null], dt = 0.12, n = 16, da = 0, giro = 0, alto = 0.2, poi = [] } = o, M = PROVA.mondo, col = Math.min(COL, n), rig = Math.ceil(n / col), c = document.createElement('canvas'); c.width = L * col; c.height = A * rig * occhi.length; const x = c.getContext('2d'), log = [];
    for (let k = 0; k < occhi.length; k++) {
      M.giocatore.spegniLama(); PROVA.imposta({ seme: 7, lascia: true, giocatore: { x: 0, z: 2, ry: Math.PI, vita: 45, resistenza: 100, fiale: 3 }, nemici: [{ x: 0, z: -3.2, ry: 0, fermo: true, vita: 500 }], camera: { giro, alto }, occhio: null }); PROVA.passo(0.4, false); PROVA.premi('aggancio'); PROVA.passo(1.4, false); PROVA.imposta({ occhio: occhi[k] }); PROVA.passo(0.05, true);
      PROVA.premi(tasto); PROVA.passo(1 / 60, false); let g = 0; while (!(PROVA.stato().giocatore.mossa) && g++ < 20) PROVA.passo(1 / 60, false); if (da) PROVA.passo(da, false); const resta = poi.map((q) => [...q]);
      for (let i = 0; i < n; i++) { { const t = PROVA.stato().giocatore.t; for (const q of resta) if (q[0] >= 0 && t >= q[0] - 1e-6) { q[0] = -1; PROVA.premi(q[1]); } } if (i) PROVA.passo(dt, true); else PROVA.passo(1 / 60, true); const s = PROVA.stato().giocatore, X = (i % col) * L, Y = (k * rig + Math.floor(i / col)) * A; x.drawImage(M.tela, X, Y, L, A); x.fillStyle = '#fc8'; x.font = '14px sans-serif'; x.fillText(`${s.mossa || '-'} ${s.t.toFixed(2)}`, X + 5, Y + 15); if (!k) log.push([s.mossa, s.t, s.fiale, s.inMano, s.lama, s.visiera]); }
    }
    return [c.toDataURL('image/jpeg', 0.92), log];
  }, [o, +L, +A, +COL]);
  fs.writeFileSync(`prove/${pre}_${o.nome || o.tasto}.jpg`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(o.tasto, ((Date.now() - t0) / 1000).toFixed(1), 's'); console.log(r[1].map((a) => a.join(' ')).join(' | '));
}
console.log('errori', err.length, err.slice(0, 4)); await b.close(); srv.close();
