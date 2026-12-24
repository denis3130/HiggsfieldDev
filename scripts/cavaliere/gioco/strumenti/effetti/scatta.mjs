// uso: node scatta.mjs copione.js uscita.png ['?q=media']   il copione e' il corpo di una funzione async che usa EFF
import { createRequire } from 'module'; import fs from 'fs'; const pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , cop, out, q = ''] = process.argv, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 640, height: 480 } });
p.on('console', (m) => { const t = m.text(); if (!/GPU stall|swiftshader|GL Driver/i.test(t)) console.log('[c]', t.slice(0, 900)); }); p.on('pageerror', (e) => console.log('[err]', e.message));
await p.goto('http://localhost:8123/gioco/prove_effetti.html?ferma&' + q.replace('?', '')); await p.waitForFunction(() => window.pronto, null, { timeout: 30000 });
const r = await p.evaluate(async (c) => (await new Function('EFF', 'return (async()=>{' + c + '})()')(window.EFF)) ?? null, fs.readFileSync(cop, 'utf8')); if (r) console.log(JSON.stringify(r));
if (out !== '-') { const d = await p.evaluate(() => EFF.png()); fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log(out); } await b.close();
