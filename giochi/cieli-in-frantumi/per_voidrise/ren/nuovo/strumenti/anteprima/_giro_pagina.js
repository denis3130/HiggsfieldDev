// node _giro_pagina.js <out dir> "yaw:pitch;..." [zoom clicks]: opens testa_ren.html, turns the head by dragging
// (as a person would: yaw = -dx/2, pitch = dy*0.3), and saves the canvas at each angle as <yaw>_<pitch>.png
// Env: THREE (a local three.min.js), PAGINA (another page next to this script), MODELLO, MORF and ROTTE (test copies of
// the page's files), and for a phone VW, VH, DPR and MOBILE=1 (e.g. VW=390 VH=844 DPR=2 MOBILE=1).
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2], angoli = process.argv[3].split(';').map(s => s.split(':').map(Number)), zc = +(process.argv[4] || 0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.VW || 1280), height: +(process.env.VH || 860) }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: !!process.env.MOBILE, hasTouch: !!process.env.MOBILE });
  const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  // (the page's files are served from the folder above this one, as the preview server did; the routes below override it)
  const ROOT = require('path').resolve(__dirname, '..'), fs = require('fs');
  await p.route('http://127.0.0.1:8767/**', r => {
    const f = require('path').join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT + '/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'not found' });
    return r.fulfill({ path: f });
  });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
  await p.route('**/testa_ren.html', r => r.fulfill({ path: __dirname + '/' + (process.env.PAGINA || 'testa_ren.html'), contentType: 'text/html; charset=utf-8' }));
  if (process.env.MODELLO) await p.route('**/testa_calva.json', r => r.fulfill({ path: __dirname + '/' + process.env.MODELLO, contentType: 'application/json' }));
  if (process.env.MORF) await p.route('**/viso_morf.json', r => r.fulfill({ path: __dirname + '/' + process.env.MORF, contentType: 'application/json' }));
  // ROTTE="faccia.png=_prova.png;x.json=y.json": any other file of the page swapped for a test copy (paths next to this script)
  for (const r of (process.env.ROTTE || '').split(';').filter(Boolean)) {
    const [da, a] = r.split('=');
    await p.route('**/anteprima/' + da, q => q.fulfill({ path: __dirname + '/' + a }));
  }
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
