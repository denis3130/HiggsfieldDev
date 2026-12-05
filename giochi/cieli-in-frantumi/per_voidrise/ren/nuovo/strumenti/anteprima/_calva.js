// node _calva.js <model.json> <out prefix> [views as yaw:pitch:zoom:cy;...]
const { chromium } = require('playwright');
(async () => {
  const [model, out, vs] = process.argv.slice(2);
  const viste = (vs || '0:0;35:0;90:0;145:0;180:0;-90:0;-35:0;35:45').split(';').map(s => s.split(':').map(Number));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const DIM = (process.env.DIM || '700,700').split(',').map(Number);
  const p = await b.newPage({ viewport: { width: DIM[0], height: DIM[1] + 40 }, deviceScaleFactor: 1 });
  const err = []; p.on('console', m => { if (m.type() === 'error') err.push(m.text()); }); p.on('pageerror', e => err.push(String(e)));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: process.env.THREE, contentType: 'text/javascript' }));
  await p.goto('http://127.0.0.1:8767/anteprima/_calva.html?m=' + encodeURIComponent(model) + (process.env.PIATTO ? '&piatto=1' : '') + (process.env.NOCONT ? '&nocont=1' : '') + (process.env.CENTRO ? '&c=' + process.env.CENTRO : '') + (process.env.ORTO ? '&orto=' + process.env.ORTO : '') + '&dim=' + DIM.join(',') + (process.env.EXTRA || ''));
  await p.waitForFunction(() => document.getElementById('stato').textContent === '', null, { timeout: 120000 });
  // (SEGUI=k: the camera slides sideways by -k sin(yaw), to keep the face in the frame while the head turns)
  const segui = +(process.env.SEGUI || 0);
  for (const [yaw, pitch, zoom, cy] of viste) {
    const cx = (+(process.env.CX || 0)) - segui * Math.sin(yaw * Math.PI / 180);
    await p.evaluate(([a, b, c, d, e]) => window.vista(a, b, c, isNaN(d) ? undefined : d, e), [yaw, pitch, zoom || 1, cy, cx]);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}_${yaw}_${pitch}_${zoom || 1}.png`, clip: { x: 0, y: 0, width: DIM[0], height: DIM[1] } });
  }
  console.log('errors:', JSON.stringify(err));
  await b.close();
})();
