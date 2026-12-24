// apre il gioco in Chromium headless per le prove: errori di console, schermate, fogli di fotogrammi
import { createRequire } from 'module'; import fs from 'fs';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
export const USCITA = '../cav/prove/gioco/';
export async function apri({ pagina = 'index.html', query = 'prova=1', l = 640, a = 400, tocco = false, dpr = 1, suRichiesta } = {}) {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: l, height: a }, hasTouch: tocco, isMobile: tocco, deviceScaleFactor: dpr }), p = await ctx.newPage(), errori = [];
  p.on('console', (m) => { const t = m.text(); if (/GPU stall|swiftshader|GL Driver|KHR_parallel/i.test(t)) return; if (['error', 'warning'].includes(m.type())) errori.push(m.type() + ': ' + t); }); p.on('pageerror', (e) => errori.push('eccezione: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  if (suRichiesta) p.on('response', async (r) => { try { suRichiesta(r.url().split('?')[0], (await r.body()).length); } catch { /* pagina chiusa */ } });
  await p.goto(`http://localhost:8123/gioco/${pagina}?${query}`);
  try { await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 50000 }); } catch (e) { console.log('NON PRONTO', errori.join('\n')); await b.close(); process.exit(1); }
  await p.evaluate(() => PROVA.ferma());
  const foto = async (n) => { await p.screenshot({ path: USCITA + n + '.png' }); return USCITA + n + '.png'; };
  // un foglio: ogni riquadro è la tela ridotta dopo `ogni` secondi
  const foglio = async (nome, n, ogni, col = 6, larg = 320) => {
    const d = await p.evaluate(([n, ogni, col, larg]) => { const t = document.getElementById('tela'), h = Math.round(larg * t.height / t.width), c = document.createElement('canvas'); c.width = larg * col; c.height = h * Math.ceil(n / col); const x = c.getContext('2d'); x.font = '14px monospace'; for (let i = 0; i < n; i++) { PROVA.passo(ogni); const a = (i % col) * larg, b = Math.floor(i / col) * h; x.drawImage(t, a, b, larg, h); const g = PROVA.stato().giocatore; x.fillStyle = '#fff'; x.fillText(`${(g.mossa || g.stato)} ${g.t.toFixed(2)}`, a + 6, b + 16); } return c.toDataURL('image/png'); }, [n, ogni, col, larg]);
    fs.writeFileSync(USCITA + nome + '.png', Buffer.from(d.split(',')[1], 'base64')); return USCITA + nome + '.png';
  };
  return { b, p, errori, foto, foglio, ev: (f, x) => p.evaluate(f, x) };
}
