// Scatta una foto di una pagina del progetto nel browser vero (senza scheda video: lento ma fedele).
// Uso: node prove/foto.mjs <pagina> <uscita.png> [--w 1280] [--h 720] [--attesa 90] [--js "codice da eseguire quando e' pronta"] [--ref /cartella]
// La pagina dice di essere pronta con `window.PRONTO = true` (o mette in window.ERRORE il motivo). Esce con codice 1 se ci sono errori.
import { createRequire } from 'node:module';
import { avvia } from './server.mjs';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const [pagina, uscita, ...resto] = process.argv.slice(2), o = {}; for (let i = 0; i < resto.length; i += 2) o[resto[i].replace(/^--/, '')] = resto[i + 1];
const s = await avvia(0, o.ref ? { '/ref/': o.ref } : {}), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errori = []; let esito = 0;
try {
  const p = await b.newPage({ viewport: { width: +(o.w || 1280), height: +(o.h || 720) }, deviceScaleFactor: 1 });
  p.on('console', m => { if (m.type() === 'error' || (o.log && m.type() !== 'debug')) errori.push(`${m.type()}: ${m.text()}`); }); p.on('pageerror', e => errori.push('errore: ' + (e.stack || e.message)));
  await p.addInitScript(() => addEventListener('securitypolicyviolation', e => console.error('CSP', e.violatedDirective, e.blockedURI)));
  await p.goto(s.url + pagina, { waitUntil: 'load' }); await p.waitForFunction(() => window.PRONTO || window.ERRORE, null, { timeout: +(o.attesa || 90) * 1000 });
  const e = await p.evaluate(() => window.ERRORE); if (e) { errori.push('pagina: ' + e); esito = 1; }
  if (o.js) { const v = await p.evaluate(o.js); if (v !== undefined) console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
  await p.screenshot({ path: uscita, ...(uscita.endsWith('.jpg') ? { type: 'jpeg', quality: 90 } : {}) });
} catch (e) { errori.push(e.message); esito = 1; } finally { await b.close(); s.chiudi(); }
if (errori.length) { console.log([...new Set(errori)].slice(0, 12).join('\n')); esito = esito || (errori.some(x => !x.startsWith('log')) ? 1 : 0); } else console.log('ok', uscita);
process.exit(esito);
