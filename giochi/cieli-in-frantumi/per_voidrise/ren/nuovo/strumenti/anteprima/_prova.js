const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h, nome] of [[1200, 900, 'largo'], [400, 860, 'telefono']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const err = []; p.on('console', m => { if (m.type() === 'error') err.push(m.text()); }); p.on('pageerror', e => err.push(String(e)));
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
    await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
    await p.goto('http://127.0.0.1:8767/anteprima/_prova.html');
    await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 120000 });
    await p.waitForTimeout(3500);
    const fps = await p.textContent('#fps');
    await p.screenshot({ path: `_shot_${nome}.png`, fullPage: true });
    if (nome === 'largo') { await p.click('#v-35'); await p.waitForTimeout(2500); await p.screenshot({ path: `_shot_${nome}_tq.png` });
                            await p.click('#v-90'); await p.waitForTimeout(2500); await p.screenshot({ path: `_shot_${nome}_fianco.png` });
                            await p.click('#v-180'); await p.waitForTimeout(2500); await p.screenshot({ path: `_shot_${nome}_dietro.png` });
                            await p.click('#v-35'); await p.waitForTimeout(2500);
                            const r = await p.$eval('#c', c => { const b = c.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
                            await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0] + 40, r[1] + 90, { steps: 8 }); await p.mouse.up();
                            await p.waitForTimeout(800); await p.screenshot({ path: `_shot_${nome}_sopra.png` });
                            await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0], r[1] - 200, { steps: 8 }); await p.mouse.up();
                            await p.waitForTimeout(800); await p.screenshot({ path: `_shot_${nome}_sotto.png` }); }
    console.log(nome, fps, 'errors:', JSON.stringify(err), 'scrollW', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.close();
  }
  await b.close();
})();
