// biseca_nero.mjs <film> <t> [percorso]: trova quale oggetto della scena 3D fa venire nero il fotogramma al tempo t.
// Apre il film una volta sola; per ogni figlio della scena (o del figlio indicato dal percorso, es. 3 oppure 3,5) rifà il
// fotogramma nascondendo SOLO quel figlio, e misura quanto è luminosa l'immagine 3D. Se nascondendolo l'immagine torna viva,
// quel figlio è il colpevole (scendere poi dentro di lui con il percorso).
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { loadChromium } from './pw.mjs';
const [FILM, T, PERC] = process.argv.slice(2);
const ROOT = process.cwd(), W = 1920, H = 1080, t = Number(T);
const base = PERC ? PERC.split(',').map(Number) : [];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.bin': 'application/octet-stream' };
const server = await new Promise((res) => { const s = http.createServer((req, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
}); s.listen(0, '127.0.0.1', () => res(s)); });
const chromium = await loadChromium();
const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('[page]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/${FILM}/index.html?render=1&blur=0&fps=30&format=16x9&w=${W}&h=${H}`);
await page.waitForFunction(() => window.filmReady === true, null, { timeout: 1200000 });
await page.evaluate(async (film) => {
  const G = await import(`/${film}/lib/gl.js`);
  const r = G.R, orig = r.render;
  window.__hide = null; window.__main = null;
  const dove = (root, p) => p.reduce((o, i) => o && o.children[i], root);
  r.render = function (scene, camera) {
    const cambiati = [];
    if (scene.children.length > 3) {
      window.__main = scene;
      if (window.__hide) for (const p of window.__hide) { const o = dove(scene, p); if (o && o.visible) { o.visible = false; cambiati.push(o); } }
    }
    const ret = orig.call(this, scene, camera);
    for (const o of cambiati) o.visible = true;
    return ret;
  };
  window.__media = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(G.R.domElement, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { s += d[i] + d[i + 1] + d[i + 2]; n += 3; } return s / n; };
  window.__figli = (p) => { const o = dove(window.__main, p); return o ? o.children.map((c, i) => `${i}:${c.name || c.type}(${c.children.length})${c.visible ? '' : ' nascosto'}`) : []; };
}, FILM);
const misura = (hide) => page.evaluate(([t, hide]) => { window.__hide = hide; window.seek(t); const m = window.__media(); window.__hide = null; return m; }, [t, hide]);
console.log('luminosità 3D senza nascondere niente:', (await misura(null)).toFixed(2));
const figli = await page.evaluate((p) => window.__figli(p), base);
console.log(`figli di [${base.join(',')}]: ${figli.length}`); console.log(figli.join('\n'));
const trovati = [];
for (let i = 0; i < figli.length; i++) {
  const m = await misura([[...base, i]]);
  if (m > 3) trovati.push([i, m]);
  process.stdout.write(`  nascosto ${i} (${figli[i]}): luminosità ${m.toFixed(2)}${m > 3 ? '   <<< TORNA VIVA' : ''}\n`);
}
console.log('COLPEVOLI:', trovati.map(([i, m]) => `${i}=${figli[i]}`).join(' | ') || 'nessuno da solo');
await browser.close(); server.close();
