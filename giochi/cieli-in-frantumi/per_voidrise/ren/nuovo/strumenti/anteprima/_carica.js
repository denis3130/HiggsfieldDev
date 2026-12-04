// node _carica.js: opens testa_ren.html and prints every console message, page error and the status text for 25 s
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  p.on('console', m => console.log('console.' + m.type() + ':', m.text().slice(0, 600)));
  p.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 800)));
  p.on('requestfailed', r => console.log('requestfailed:', r.url(), r.failure() && r.failure().errorText));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
  await p.route('**/testa_ren.html', r => r.fulfill({ path: process.env.PAGINA, contentType: 'text/html; charset=utf-8' }));
  await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
  for (let i = 0; i < 25; i++) {
    await p.waitForTimeout(1000);
    const s = await p.evaluate(() => { const e = document.getElementById('stato'); return e ? e.textContent : '(no #stato)'; });
    if (i % 5 === 4 || s === '') console.log(i + 1, 's stato:', JSON.stringify(s));
    if (s === '') break;
  }
  await p.screenshot({ path: process.env.OUT || '/tmp/_carica.png' });
  await b.close();
})();
