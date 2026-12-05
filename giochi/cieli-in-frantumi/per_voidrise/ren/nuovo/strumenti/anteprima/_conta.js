// node _conta.js <page.html> : triangles and draw calls the page renders in one frame (renderer.info), via a hook on WebGLRenderer
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const ROOT = require('path').resolve(__dirname, '..'), fs = require('fs');
  await p.route('http://127.0.0.1:8767/**', r => {
    const f = require('path').join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT + '/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'not found' });
    return r.fulfill({ path: f });
  });
  for (const q of (process.env.ROTTE || '').split(';').filter(Boolean)) {
    const [da, a] = q.split('='); await p.route('**/anteprima/' + da, r => r.fulfill({ path: __dirname + '/' + a }));
  }
  // three.js with a hook: every renderer made is kept in window.__R
  const three = fs.readFileSync(process.env.THREE, 'utf8') + '\n;(function(){const W=THREE.WebGLRenderer;THREE.WebGLRenderer=function(o){const r=new W(o);(window.__R=window.__R||[]).push(r);return r;};})();';
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: three, contentType: 'text/javascript' }));
  await p.route('**/testa_ren.html', r => r.fulfill({ path: __dirname + '/' + process.argv[2], contentType: 'text/html; charset=utf-8' }));
  await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
  await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => (window.__R || []).map(r => ({ tri: r.info.render.triangles, calls: r.info.render.calls, geo: r.info.memory.geometries, tex: r.info.memory.textures })));
  console.log(process.argv[2], JSON.stringify(info));
  await b.close();
})();
