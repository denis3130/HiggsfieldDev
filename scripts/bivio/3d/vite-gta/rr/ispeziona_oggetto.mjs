// ispeziona_oggetto.mjs <film> <t> <percorso>: dopo il fotogramma al tempo t descrive l'oggetto della scena 3D indicato dal percorso
// (es. 16,0): tipo, matrice, geometria (attributi, valori non finiti, intervalli), materiale (tipo e numeri), luci della scena.
import http from 'node:http'; import path from 'node:path'; import fs from 'node:fs';
import { loadChromium } from './pw.mjs';
const [FILM, T, PERC] = process.argv.slice(2);
const ROOT = process.cwd(), W = 1920, H = 1080, t = Number(T), perc = PERC.split(',').map(Number);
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
const out = await page.evaluate(async ([film, t, perc]) => {
  const G = await import(`/${film}/lib/gl.js`);
  const r = G.R, orig = r.render; window.__main = null;
  r.render = function (scene, camera) { if (scene.children.length > 3) { window.__main = scene; window.__cam = camera; } return orig.call(this, scene, camera); };
  window.seek(t);
  const o = perc.reduce((x, i) => x && x.children[i], window.__main);
  const L = [];
  const f = (a) => a.map((v) => (typeof v === 'number' ? +v.toFixed(4) : v)).join(', ');
  if (!o) return ['oggetto non trovato'];
  L.push(`oggetto: ${o.type} nome «${o.name}» visibile ${o.visible} figli ${o.children.length}`);
  L.push(`posizione mondo: ${f(new G.THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray())}   scala: ${f(new G.THREE.Vector3().setFromMatrixScale(o.matrixWorld).toArray())}`);
  L.push(`camera: ${f(window.__cam.position.toArray())} fov ${window.__cam.fov}`);
  const g = o.geometry;
  if (g) {
    L.push(`geometria: ${g.type} ${JSON.stringify(g.parameters || {})} indicizzata ${!!g.index} (${g.index ? g.index.count : '-'} indici)`);
    for (const [k, a] of Object.entries(g.attributes)) {
      let mn = Infinity, mx = -Infinity, nf = 0, first = -1; const arr = a.array;
      for (let i = 0; i < arr.length; i++) { const v = arr[i]; if (!Number.isFinite(v)) { nf++; if (first < 0) first = i; } else { if (v < mn) mn = v; if (v > mx) mx = v; } }
      let zero = 0; if (k === 'normal') for (let i = 0; i < arr.length; i += 3) if (arr[i] === 0 && arr[i + 1] === 0 && arr[i + 2] === 0) zero++;
      L.push(`  attributo ${k}: ${a.count} elem, itemSize ${a.itemSize}, min ${mn.toFixed(4)} max ${mx.toFixed(4)}, NON FINITI ${nf}${first >= 0 ? ' (primo indice ' + first + ')' : ''}${k === 'normal' ? ', normali a zero ' + zero : ''}`);
    }
    if (g.boundingSphere) L.push(`  sfera: raggio ${g.boundingSphere.radius}`);
  }
  const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
  for (const m of mats) {
    const prop = {}; for (const k of ['color', 'emissive', 'roughness', 'metalness', 'emissiveIntensity', 'opacity', 'transparent', 'side', 'transmission', 'clearcoat', 'sheen', 'envMapIntensity', 'flatShading', 'vertexColors', 'depthWrite', 'depthTest', 'blending']) if (k in m) prop[k] = m[k] && m[k].getHexString ? '#' + m[k].getHexString() : m[k];
    L.push(`materiale: ${m.type} ${JSON.stringify(prop)} mappa ${!!m.map} normalMap ${!!m.normalMap} roughnessMap ${!!m.roughnessMap} emissiveMap ${!!m.emissiveMap} aoMap ${!!m.aoMap}`);
  }
  for (const c of window.__main.children) if (c.isLight) L.push(`luce ${c.type} «${c.name}» intensità ${c.intensity} colore #${c.color.getHexString()}${c.groundColor ? ' suolo #' + c.groundColor.getHexString() : ''} pos ${f(c.position.toArray())} visibile ${c.visible}`);
  return L;
}, [FILM, t, perc]);
console.log(out.join('\n'));
await browser.close(); server.close();
