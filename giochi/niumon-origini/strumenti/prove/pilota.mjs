// Pilota per le prove: apre il gioco vero con la CSP severa, ferma il battito e lo fa avanzare a passi scelti.
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/x.js')('playwright');
export const FOTO = '/tmp/claude-0/s/894799763055/scratchpad/foto/';
export async function apri({ w = 1280, h = 720, tocco = false, dpr = 1, salvato = null, pagina = 'gioco/index.html', vivo = false, gesto = false } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(gesto ? [] : ['--autoplay-policy=no-user-gesture-required'])] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: tocco, isMobile: tocco }), p = await c.newPage(), guai = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software WebGL/i.test(m.text())) { guai.push(m.type() + ' ' + m.text().slice(0, 700)); } }); p.on('pageerror', (e) => guai.push('ERRORE ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 5).join(' | ').replace(/http:\/\/127\.0\.0\.1:8123\/gioco\/js\//g, ''))); p.on('requestfailed', (r) => guai.push('rete ' + r.url())); p.on('response', (r) => { if (r.status() >= 400) guai.push(r.status() + ' ' + r.url()); });
  await p.addInitScript((s) => { addEventListener('securitypolicyviolation', (e) => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI)); try { if (s === 'niente') localStorage.clear(); else if (s) localStorage.setItem('niumon-origini', s); } catch { /* */ } }, salvato);
  const t0 = Date.now(); await p.goto('http://127.0.0.1:8123/' + pagina); for (let i = 0; i < 600 && !(await p.evaluate(() => window.pronto)); i++) await p.waitForTimeout(100); const ok = await p.evaluate(() => !!window.pronto); if (!ok) guai.push('non pronto dopo ' + (Date.now() - t0) + ' ms');
  const Q = { b, p, guai, caricato: Date.now() - t0 }; if (ok && !vivo) await p.evaluate(() => {
    const G = window.gioco; G.giro = () => { }; const dis = G.motore.disegna.bind(G.motore); let vedi = true; G.motore.disegna = (...a) => { if (vedi) dis(...a); }; const riposa = () => new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
    // avanza di n secondi di gioco senza disegnare; "fine" ferma prima
    window.avanza = async (sec, { dt = 1 / 30, fine = null, ogni = null, vero = false } = {}) => { const n = Math.ceil(sec / dt); vedi = false; let i = 0; for (; i < n; i++) { window.robot?.(dt); G.passo(dt); ogni?.(i * dt); await Promise.resolve(); if (vero || i % 4 === 0) await riposa(); if (fine?.()) break; } vedi = true; return i * dt; };
    window.quadro = async (dt = 1 / 60) => { vedi = true; G.motore.ombreOgni = 1; G.passo(dt); await riposa(); }; window.attendiVero = (ms) => new Promise((r) => setTimeout(r, ms));
  });
  Q.ev = (f, a) => p.evaluate(f, a); Q.avanza = (s, o) => p.evaluate(([s, o]) => window.avanza(s, o), [s, o]); Q.foto = async (n, o = {}) => { await p.evaluate(async () => { await window.quadro(); }); await p.waitForTimeout(o.ms ?? 60); await p.screenshot({ path: FOTO + n + '.png' }); }; Q.chiudi = async () => { if (guai.length) console.log([...new Set(guai)].slice(0, 25).join('\n')); else console.log('nessun guaio'); await b.close(); };
  return Q;
}
