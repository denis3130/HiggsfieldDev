// node _fps.js <page.html>...: for each page, like a laptop and like a phone, lets the head turn by itself for a while and
// reads the FPS the page shows (software rendering here: compare pages with each other, not with a real phone)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const pag of process.argv.slice(2)) for (const [nome, vp] of [['laptop', { width: 1280, height: 860 }], ['telefono', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    const err = []; p.on('pageerror', e => err.push(e.message));
    // (the page's files are served from the folder above this one, as the preview server did; ROTTE="a=b;..." swaps
    // any other file of the page for a copy next to this script, as in _giro_v.js)
    const ROOT = require('path').resolve(__dirname, '..'), fs = require('fs');
    await p.route('http://127.0.0.1:8767/**', r => {
      const f = require('path').join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
      if (!f.startsWith(ROOT + '/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'not found' });
      return r.fulfill({ path: f });
    });
    for (const q of (process.env.ROTTE || '').split(';').filter(Boolean)) {
      const [da, a] = q.split('=');
      await p.route('**/anteprima/' + da, r => r.fulfill({ path: __dirname + '/' + a }));
    }
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
    await p.route('**/testa_ren.html', r => r.fulfill({ path: __dirname + '/' + pag, contentType: 'text/html; charset=utf-8' }));
    await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
    await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 90000 });
    await p.click('#v-gira'); await p.waitForTimeout(3000);
    const v = [];
    for (let i = 0; i < 6; i++) { await p.waitForTimeout(1100); v.push(+(await p.textContent('#fps')).replace(/\D/g, '')); }
    console.log(pag, nome, 'FPS', v.join(' '), 'media', (v.reduce((a, x) => a + x, 0) / v.length).toFixed(1), err.length ? 'ERR ' + err.join(' | ') : '');
    await p.close();
  }
  await b.close();
})();
