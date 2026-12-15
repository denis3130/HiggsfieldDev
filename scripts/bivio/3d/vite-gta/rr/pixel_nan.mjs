// pixel_nan.mjs <film> <t>: dopo il fotogramma al tempo t rifà la sola scena 3D (senza i passaggi di post-produzione) su un bersaglio
// a virgola mobile e cerca i pixel con valori non finiti o enormi (che il bagliore spalmerebbe su tutto il fotogramma).
import http from 'node:http'; import path from 'node:path'; import fs from 'node:fs';
import { loadChromium } from './pw.mjs';
const [FILM, T] = process.argv.slice(2);
const ROOT = process.cwd(), W = 1920, H = 1080, t = Number(T);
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
const out = await page.evaluate(async ([film, t]) => {
  const G = await import(`/${film}/lib/gl.js`), THREE = G.THREE;
  const r = G.R, orig = r.render; let main = null, cam = null;
  r.render = function (scene, camera) { if (scene.children.length > 3 && !main) { main = scene; cam = camera; } return orig.call(this, scene, camera); };
  window.seek(t);
  r.render = orig;
  const rt = new THREE.WebGLRenderTarget(1920, 1080, { type: THREE.FloatType, format: THREE.RGBAFormat });
  const tmp = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
  r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(); r.render(main, cam); r.setRenderTarget(null); r.toneMapping = tmp;
  const buf = new Float32Array(1920 * 1080 * 4); r.readRenderTargetPixels(rt, 0, 0, 1920, 1080, buf);
  let nf = 0, grandi = 0, mx = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1; const esempi = [];
  for (let i = 0; i < 1920 * 1080; i++) {
    let cattivo = false;
    for (let c = 0; c < 4; c++) { const v = buf[i * 4 + c]; if (!Number.isFinite(v)) { cattivo = true; nf++; break; } if (c < 3 && Math.abs(v) > mx) mx = Math.abs(v); if (c < 3 && Math.abs(v) > 3e4) { grandi++; cattivo = true; break; } }
    if (cattivo) { const x = i % 1920, y = 1079 - Math.floor(i / 1920); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); if (esempi.length < 8) esempi.push(`(${x},${y}) = ${[0, 1, 2, 3].map((c) => buf[i * 4 + c]).join(' ')}`); }
  }
  return `pixel non finiti ${nf}, pixel > 30000: ${grandi}, massimo finito ${mx.toFixed(1)}; riquadro x ${minx}..${maxx} y ${miny}..${maxy}\n` + esempi.join('\n');
}, [FILM, t]);
console.log(out);
await browser.close(); server.close();
