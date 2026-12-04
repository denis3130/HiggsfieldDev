// node _prova_pagina.js <out prefix>: opens testa_ren.html like a phone and like a laptop, presses the view buttons,
// zooms, and saves screenshots; prints console errors and the FPS shown by the page (software rendering here)
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || '_pagina';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [nome, vp] of [['laptop', { width: 1280, height: 860 }], ['telefono', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    const errori = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errori.push(m.type() + ': ' + m.text()); });
    p.on('pageerror', e => errori.push('pageerror: ' + e.message));
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
    // published, the page is wrapped in a skeleton with its charset; the local server sends none
    await p.route('**/testa_ren.html', r => r.fulfill({ path: __dirname + '/testa_ren.html', contentType: 'text/html; charset=utf-8' }));
    await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
    await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}_${nome}_davanti.png`, fullPage: nome === 'telefono' });
    for (const id of ['v-35', 'v-90', 'v-180']) {
      await p.click('#' + id); await p.waitForTimeout(1800);
      await p.screenshot({ path: `${out}_${nome}_${id}.png` });
    }
    await p.click('#v-0'); await p.waitForTimeout(1500);
    await p.click('#z-piu'); await p.click('#z-piu'); await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}_${nome}_zoom.png` });
    const fps = await p.textContent('#fps');
    console.log(nome, fps, 'errors:', JSON.stringify(errori));
    await p.close();
  }
  await b.close();
})();
