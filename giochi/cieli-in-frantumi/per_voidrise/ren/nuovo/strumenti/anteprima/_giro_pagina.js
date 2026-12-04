// node _giro_pagina.js <out dir> "yaw:pitch;..." [zoom clicks]: opens testa_ren.html, turns the head by dragging
// (as a person would: yaw = -dx/2, pitch = dy*0.3), and saves the canvas at each angle as <yaw>_<pitch>.png
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2], angoli = process.argv[3].split(';').map(s => s.split(':').map(Number)), zc = +(process.argv[4] || 0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
  await p.route('**/testa_ren.html', r => r.fulfill({ path: __dirname + '/testa_ren.html', contentType: 'text/html; charset=utf-8' }));
  await p.goto('http://127.0.0.1:8767/anteprima/testa_ren.html');
  await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 90000 });
  for (let i = 0; i < zc; i++) { await p.click('#z-piu'); await p.waitForTimeout(200); }
  const c = await p.$('#c'); const bb = await c.boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  let y0 = 0, p0 = 0;
  for (const [y, pt] of angoli) {
    // drag in pieces of at most 120 px so the pointer stays on the page
    let dx = -2 * (y - y0), dy = (pt - p0) / 0.3;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 120));
    for (let k = 0; k < n; k++) {
      await p.mouse.move(cx, cy); await p.mouse.down();
      await p.mouse.move(cx + dx / n, cy + dy / n, { steps: 4 }); await p.mouse.up();
      await p.waitForTimeout(400);   // (away from the last tap: no double tap)
    }
    y0 = y; p0 = pt;
    await p.waitForTimeout(700);
    await c.screenshot({ path: `${out}/${y}_${pt}.png` });
  }
  console.log('fps', await p.textContent('#fps'), 'errors', JSON.stringify(err));
  await b.close();
})();
