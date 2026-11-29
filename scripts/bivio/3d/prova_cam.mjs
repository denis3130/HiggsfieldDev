// prova_cam.mjs <film> <jobs.json> <dir>: apre il film una volta sola e fa i fermi immagine dei job {t, nome, cam?: {p, l, f}}
// (cam prova un'altra camera senza toccare le inquadrature: il film la legge da window.__cam). Poi un foglio unico.
// Va nella cartella di render.mjs (accanto a pw.mjs, quella della skill motion-reel) e si lancia dalla cartella che contiene il film:
//   node rr/prova_cam.mjs taxi-fiera jobs.json out/taxi-fiera/prova1
// Nella copia del film, in camera() dopo segui/rif: if (window.__cam) { if (window.__cam.p) p = V(...window.__cam.p); if (window.__cam.l) l = V(...window.__cam.l); if (window.__cam.f) q = { ...q, fov: window.__cam.f }; }
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadChromium } from './pw.mjs';
const [FILM, JOBS, DIR] = process.argv.slice(2);
const ROOT = process.cwd(), W = 1080, H = 1920;
const jobs = JSON.parse(fs.readFileSync(JOBS, 'utf8'));
fs.mkdirSync(DIR, { recursive: true });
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
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|INQUADRATURE/.test(m.text())) console.error('[console]', m.text().slice(0, 300)); });
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${server.address().port}/${FILM}/index.html?render=1&blur=0&fps=30&format=9x16&w=${W}&h=${H}`);
await page.waitForFunction(() => window.filmReady === true, null, { timeout: 1200000 });
console.log(`pronto in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const files = [];
for (const j of jobs) {
  await page.evaluate((j) => { window.__cam = j.cam || null; window.seek(j.t); }, j);
  const f = path.join(DIR, `${j.nome}.png`); await page.screenshot({ path: f, type: 'png' }); files.push(f);
}
await browser.close(); server.close();
// il foglio: 270×480 per fermo immagine, 6 per riga, col nome sotto
const cols = Math.min(6, files.length), rows = Math.ceil(files.length / cols);
const inp = files.flatMap((f) => ['-i', f]);
const lab = files.map((f, i) => `[${i}:v]scale=360:640,drawtext=text='${path.basename(f, '.png')}':x=8:y=h-34:fontsize=26:fontcolor=yellow:box=1:boxcolor=black@0.6[v${i}]`).join(';');
const lay = files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|');
const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inp, '-filter_complex', `${lab};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${lay}:fill=black`, path.join(DIR, 'foglio.png')], { stdio: 'inherit' });
console.log(r.status === 0 ? `foglio: ${path.join(DIR, 'foglio.png')}` : 'foglio non riuscito');
