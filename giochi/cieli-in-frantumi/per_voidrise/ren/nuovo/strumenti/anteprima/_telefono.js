// node _telefono.js out.png : the page as a phone shows it (390x844), first screen and full page
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  // the page's files served from the folder above this one, as in _fps.js (no preview server needed)
  const ROOT = require('path').resolve(__dirname, '..'), fs = require('fs');
  await p.route('http://127.0.0.1:8767/**', r => {
    const f = require('path').join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT + '/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'not found' });
    return r.fulfill({ path: f });
  });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
  // the page wrapped as the artifact service wraps it when published (doctype, viewport meta, base styles)
  const SCHELETRO = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n';
  await p.route('**/testa_ren.html', r => r.fulfill({ body: SCHELETRO + fs.readFileSync(__dirname + '/' + (process.env.PAGINA || 'testa_ren.html'), 'utf8') + '\n</body></html>', contentType: 'text/html; charset=utf-8' }));
  await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
  await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: process.argv[2] });
  await p.screenshot({ path: process.argv[2].replace('.png', '_tutta.png'), fullPage: true });
  await b.close();
})();
