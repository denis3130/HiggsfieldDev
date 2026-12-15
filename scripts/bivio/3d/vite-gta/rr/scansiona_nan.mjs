// scansiona_nan.mjs <film> <t1,t2,...>: apre il film una volta sola e, per ogni tempo, fa il fotogramma e poi cerca nella scena
// 3D che è stata disegnata i valori non finiti (NaN o infinito): matrici di oggetti e ossa, luci, materiali, camera, sfondo.
// Un solo valore non finito basta a far diventare nero tutto il fotogramma (l'alone del bagliore lo spalma).
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { loadChromium } from './pw.mjs';
const [FILM, TIMES] = process.argv.slice(2);
const ROOT = process.cwd(), W = 1920, H = 1080;
const times = TIMES.split(',').map(Number);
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
await page.goto(`http://127.0.0.1:${server.address().port}/${FILM}/index.html?render=1&blur=0&fps=30&format=16x9&w=${W}&h=${H}`);
await page.waitForFunction(() => window.filmReady === true, null, { timeout: 1200000 });
await page.evaluate(async (film) => {
  const G = await import(`/${film}/lib/gl.js`);            // lo stesso modulo del film: G.R è il disegnatore vero (render è una proprietà dell'istanza, non del prototipo)
  const r = G.R, orig = r.render;
  window.__scene3 = [];
  r.render = function (scene, camera) { window.__scene3.push([scene, camera]); return orig.call(this, scene, camera); };
}, FILM);
for (const t of times) {
  const res = await page.evaluate((t) => {
    window.__scene3 = []; window.seek(t);
    const out = [], visti = new Set();
    const bad = (arr) => { for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) return true; return false; };
    const nome = (o) => { const a = []; for (let x = o, n = 0; x && n < 4; x = x.parent, n++) a.push((x.name || x.type) + (x.visible === false ? '(nascosto)' : '')); return a.join(' < '); };
    out.push(`render() chiamato ${window.__scene3.length} volte`);
    for (const [scene, cam] of window.__scene3) {
      if (visti.has(scene)) continue; visti.add(scene);
      cam.updateMatrixWorld(true);
      if (bad(cam.matrixWorld.elements) || bad(cam.projectionMatrix.elements) || bad(cam.matrixWorldInverse.elements)) out.push('CAMERA non finita: ' + cam.position.toArray().join(',') + ' fov ' + cam.fov);
      if (scene.fog && !Number.isFinite(scene.fog.density ?? scene.fog.near)) out.push('nebbia non finita');
      scene.updateMatrixWorld(true);
      let n = 0;
      scene.traverse((o) => {
        n++;
        if (bad(o.matrixWorld.elements)) out.push('matrice non finita: ' + nome(o));
        if (o.isMesh || o.isPoints || o.isLine) {                  // matrice singolare (una scala a zero): la normale diventa (0,0,0) e normalize() dà NaN
          let vis = true; for (let x = o; x; x = x.parent) if (x.visible === false) { vis = false; break; }
          const e = o.matrixWorld.elements, det = e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]);
          const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
          if (vis && (Math.abs(det) < 1e-9 || Math.min(sx, sy, sz) < 1e-4)) out.push(`matrice SINGOLARE (det ${det.toExponential(2)}, scale ${sx.toFixed(5)} ${sy.toFixed(5)} ${sz.toFixed(5)}): ` + nome(o));
        }
        if (o.isLight) {
          for (const k of ['intensity', 'distance', 'decay', 'angle', 'penumbra']) if (k in o && !Number.isFinite(o[k]) && !(k === 'distance' && o[k] === Infinity)) out.push(`luce ${k} non finito: ` + nome(o));
          if (o.color && bad(o.color.toArray())) out.push('luce colore non finito: ' + nome(o));
        }
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) {
          for (const k of ['opacity', 'roughness', 'metalness', 'emissiveIntensity', 'envMapIntensity', 'aoMapIntensity', 'transmission', 'thickness', 'clearcoat', 'sheen', 'ior', 'reflectivity']) if (k in m && typeof m[k] === 'number' && !Number.isFinite(m[k])) out.push(`materiale ${k} non finito: ` + nome(o));
          for (const k of ['color', 'emissive']) if (m[k] && bad(m[k].toArray())) out.push(`materiale ${k} non finito: ` + nome(o));
          if (m.uniforms) for (const [k, u] of Object.entries(m.uniforms)) { const v = u.value; if (typeof v === 'number' && !Number.isFinite(v)) out.push(`uniform ${k} non finito: ` + nome(o)); else if (v && v.toArray && bad(v.toArray())) out.push(`uniform ${k} non finito: ` + nome(o)); }
        }
        if (o.isSkinnedMesh && o.skeleton) { o.skeleton.update(); if (o.skeleton.boneMatrices && bad(o.skeleton.boneMatrices)) out.push('ossa non finite: ' + nome(o)); }
        if (o.isInstancedMesh && o.instanceMatrix && bad(o.instanceMatrix.array)) out.push('istanze non finite: ' + nome(o));
        if (o.isPoints || o.isLine || o.isMesh) { const g = o.geometry, p = g && g.attributes && g.attributes.position; if (p && p.array && p.array.length < 400000) { for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i])) { out.push(`vertice non finito (${i}) in geometria di: ` + nome(o)); break; } } }
      });
      out.push(`scena con ${n} oggetti`);
    }
    return out.slice(0, 60);
  }, t);
  console.log('=== t', t); for (const r of res) console.log('  ', r);
}
await browser.close(); server.close();
