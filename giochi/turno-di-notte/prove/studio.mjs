// Browser di prova che resta acceso: le foto escono in un attimo. Avvio: node prove/studio.mjs [porta 8199] [cartella servita come /ref/]
// nuovo: true riapre il browser da capo (dopo un blocco).
// Uso: curl -s localhost:8199 -d '{"pagina":"lab/braccia.html","js":"posa(3.2)","foto":"/tmp/a.png","w":960,"h":540}'   (pagina: solo la prima volta o per ricaricare; js: anche async)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { avvia } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), porta = +(process.argv[2] || 8199), s = await avvia(0, { '/ref/': process.argv[3] || '/opt/lab/' });
const lancia = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let b, p, log = [], coda = Promise.resolve();
const apri = async () => {
  await b?.close().catch(() => {}); b = await lancia(); p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('console', m => m.type() !== 'debug' && log.push(`${m.type()}: ${m.text()}`)); p.on('pageerror', e => { log.push('errore: ' + (e.stack || e.message)); p.evaluate(m => { window.ERRORE ??= m; }, e.message).catch(() => {}); }); // un errore durante il caricamento si sa subito, non dopo l'attesa
  await p.addInitScript(() => addEventListener('securitypolicyviolation', e => console.error('CSP', e.violatedDirective, e.blockedURI)));
};
await apri();
const fai = async o => {
  log = []; let v; const t = Date.now();
  if (o.nuovo) await apri();
  if (o.w) { const v = p.viewportSize(); if (v.width !== o.w || v.height !== o.h) { await p.setViewportSize({ width: o.w, height: o.h }); await p.waitForTimeout(120); } } // il ridimensionamento svuota la tela: deve arrivare prima del disegno
  if (o.pagina) { await p.goto(s.url + o.pagina, { waitUntil: 'commit' }); await p.waitForFunction(() => window.PRONTO || window.ERRORE, null, { timeout: (o.attesa || 90) * 1000 }); const e = await p.evaluate(() => window.ERRORE); if (e) log.push('pagina: ' + e); }
  if (o.js) v = await p.evaluate(`(async()=>{${/\breturn\b|;|\n/.test(o.js) ? o.js : 'return ' + o.js}})()`);
  if (o.foto) await p.evaluate(() => window.FINE?.());  // la scheda video finta deve avere finito prima della foto
  if (o.foto) await p.screenshot({ path: o.foto, timeout: 60000, ...(o.foto.endsWith('.jpg') ? { type: 'jpeg', quality: 92 } : {}) });
  return { ms: Date.now() - t, v, ...(log.length ? { log: [...new Set(log)].slice(0, 12) } : {}) };
};
createServer((q, r) => { let c = ''; q.on('data', d => c += d); q.on('end', () => { coda = coda.then(() => fai(JSON.parse(c || '{}'))).then(x => r.end(JSON.stringify(x) + '\n'), e => r.end(JSON.stringify({ errore: e.message.slice(0, 1500), log }) + '\n')); }); }).listen(porta, '127.0.0.1', () => console.log('pronto', porta));
