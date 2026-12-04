// rendi.js: renders views of the new Ren from web/vista.html (headless Chromium, WebGL through SwiftShader).
// node rendi.js out_prefix 'yaw,pitch,x0,x1,y0,y1,w,h' ['...'] -- one PNG per view: out_prefix_N.png
const { chromium } = require('playwright');
(async () => {
  const [out, ...viste] = process.argv.slice(2);
  const file = process.env.FILE || 'modello.json';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  for (let n = 0; n < viste.length; n++) {
    const [yaw, pitch, x0, x1, y0, y1, w, h] = viste[n].split(',').map(Number);
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
    await page.goto(`http://127.0.0.1:8767/web/vista.html?yaw=${yaw}&pitch=${pitch}&box=${x0},${x1},${y0},${y1}&w=${w}&h=${h}&file=${file}&bg=${process.env.BG || 'ffffff'}&sole=${process.env.SOLE || 0.5}&amb=${process.env.AMB || 0.5}${process.env.NUDO ? '&nudo=1' : ''}${process.env.SENZA ? '&senza=' + process.env.SENZA : ''}`);
    await page.waitForFunction('window.pronto === true', null, { timeout: 120000 });
    await page.screenshot({ path: `${out}_${n}.png` });
    await page.close();
  }
  await browser.close();
})();
