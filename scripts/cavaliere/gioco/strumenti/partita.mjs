// Una partita intera giocata con tastiera e mouse veri, sotto la CSP severa degli artifact: titolo, tre ondate, cura, lama accesa, vittoria, morte, ritorno, «Guarda».
// Il tempo avanza a passi (qui la grafica è software). uso: node strumenti/partita.mjs [largo] [alto] [qualita]   MODELLI=<cartella> per un altro modello
import { createRequire } from 'module'; const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
const [l = 1280, a = 720] = process.argv.slice(2, 4).map(Number), q = process.argv[4] || 'media', PORTA = process.env.PORTA || 8124, U = '../cav/prove/gioco/partita_';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: l, height: a } })).newPage(), errori = [], esiti = [];
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|KHR_parallel/i.test(m.text())) errori.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => errori.push('eccezione ' + e.message + (e.stack || '').split('\n').slice(1, 4).join(' '))); p.on('requestfailed', (r) => errori.push('richiesta ' + r.url()));
await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`)); });
const ok = (n, c, d = '') => { esiti.push(!!c); console.log((c ? ' ok  ' : 'ERR  ') + n + '  ' + JSON.stringify(d)); }, K = p.keyboard;
await p.goto(`http://localhost:${PORTA}/severo/gioco/index.html?qualita=${q}${process.env.MODELLI ? '&modelli=' + process.env.MODELLI : ''}`);
for (let i = 0; !(await p.evaluate(() => !!(window.PROVA && PROVA.pronto))); i++) { if (i > 240) { console.log('NON PRONTO', errori, await p.evaluate(() => window.__csp)); process.exit(1); } await p.waitForTimeout(250); }
await p.evaluate(() => { PROVA.ferma(); window.__suoni = {}; const S = PROVA.mondo.suoni, o = S.suona; S.suona = (n, ...x) => { window.__suoni[n] = (window.__suoni[n] || 0) + 1; return o(n, ...x); }; window.__fx = {}; const E = PROVA.mondo.effetti, i = E.impatto; E.impatto = (c, d, t) => { window.__fx[t] = (window.__fx[t] || 0) + 1; return i(c, d, t); }; });
const st = () => p.evaluate(() => PROVA.stato()), T = async (s) => { await p.evaluate((s) => PROVA.passo(s, false), s); return st(); };
let nf = 0; const foto = async (n) => { await p.evaluate(() => PROVA.passo(1 / 60)); await p.waitForTimeout(350); await p.screenshot({ path: `${U}${String(nf++).padStart(2, '0')}_${n}.png` }); };
await T(0.5); await foto('titolo'); await p.click('[data-voce=gioca]'); let s = await T(1); ok('si entra col clic', s.scena === 'gioco'); await p.mouse.move(l / 2, a / 2);

// un giocatore prudente: agganciato, si avvicina, schiva o para i colpi che arrivano, colpisce nelle pause
const giu = new Set(), tieni = async (k, si) => { if (si && !giu.has(k)) { giu.add(k); await K.down(k); } else if (!si && giu.has(k)) { giu.delete(k); await K.up(k); } };
const conto = { parate: 0, schivate: 0, colpi: 0, cure: 0, lame: 0, danni: 0, risposte: 0 }, foto1 = new Set(), scatta = async (n) => { if (!foto1.has(n)) { foto1.add(n); await foto(n); } };
const strike = await p.evaluate(() => Object.fromEntries(['E_Atk1', 'E_Atk2', 'E_Atk3'].map((n) => [n, PROVA.mondo.stampi.spento.mosse[n].strike[0]])));
async function duella(finoA, max = 150) {
  let vita = s.giocatore.vita, reagito = null, camera = [];
  for (let t = 0; t < max; t += 0.05) {
    s = await T(0.05); const g = s.giocatore, N = s.nemici.filter((n) => !['morto', 'nasce'].includes(n.stato)); if (finoA(s)) return true; if (g.vita < vita) conto.danni++; vita = g.vita;
    if (g.mossa === 'Riposte' && g.t > 1.1 && g.t < 1.3) await scatta('risposta'); if (g.stato === 'morto') return false;
    if (!N.length) { await tieni('w', false); continue; } if (g.agganciato < 0) { await K.press('Tab'); continue; }
    const n = s.nemici[g.agganciato], m = N.find((x) => x.stato === 'attacca' && x.distanza < 3.4);
    if (m && strike[m.mossa] - m.t < 0.2 && strike[m.mossa] - m.t > 0.02 && reagito !== m.mossa + s.nemici.indexOf(m)) {
      reagito = m.mossa + s.nemici.indexOf(m); if (g.stato === 'libero') { if (conto.parate <= conto.schivate && m.mossa !== 'E_Atk2') { await K.press('q'); conto.parate++; } else { await tieni('a', true); await K.press('Shift'); s = await T(0.05); conto.schivate++; await tieni('a', false); } continue; }
    } else if (!m) reagito = null;
    if (g.stato !== 'libero') { await tieni('w', false); continue; }
    if (g.vita < 55 && g.fiale > 0 && n.distanza > 1.5 && !m) { await tieni('w', false); await K.down('r'); await T(0.05); await K.up('r'); conto.cure++; s = await T(0.9); await scatta('cura'); continue; }
    if (g.fiale === 3 && g.lama <= 0 && n.distanza > 2.2 && conto.lame < 2 && !m) { await tieni('w', false); await K.press('f'); conto.lame++; s = await T(1.3); await scatta('accende'); continue; }
    await tieni('w', n.distanza > (n.stato === 'sbilanciato' ? 2.1 : 1.75)); const apre = ['sbilanciato', 'pausa', 'colpito', 'vaga', 'avvista'].includes(n.stato);
    if (n.distanza < 2.2 && g.resistenza > 25 && (apre || (!m && n.stato === 'gira'))) { if (n.stato === 'sbilanciato') conto.risposte++; await p.mouse.down(); await p.mouse.up(); conto.colpi++; s = await T(0.34); await scatta(g.lama > 0 ? 'colpo_fuoco' : 'colpo'); }
  } return false;
}
ok('prima ondata vinta', await duella((s) => s.ondata >= 1), { ...conto }); await scatta('due_spenti'); ok('seconda ondata vinta', await duella((s) => s.ondata >= 2), { ...conto }); await T(2); await scatta('veglia');
if (conto.cure === 0) { await p.evaluate(() => { PROVA.mondo.giocatore.vita = 40; }); } ok('terza ondata vinta: il chiostro tace', await duella((s) => s.ondata === -1), { ...conto }); await tieni('w', false); await scatta('silenzio'); ok('ci si è curati e si è accesa la lama', conto.cure > 0 && conto.lame > 0, conto);
// lanterna: riposa, i nemici tornano, ci si alza e si muore senza difendersi
await p.evaluate(() => { const L = PROVA.mondo.arena.lanterna.pos; PROVA.imposta({ giocatore: { x: L.x + 1.1, z: L.z + 0.5, ry: -2 } }); }); await T(0.3); await scatta('invito'); await K.press('e'); s = await T(2.6); await scatta('lanterna'); ok('la lanterna riempie tutto', s.giocatore.vita === 100 && s.giocatore.fiale === 3 && s.nemici.length === 1, s.giocatore); await K.down('w'); await T(1.6); await K.up('w');
let morto = false; await p.evaluate(() => { PROVA.mondo.giocatore.vita = 30; }); for (let t = 0; t < 60 && !morto; t += 0.1) { s = await T(0.1); morto = s.giocatore.stato === 'morto'; if (!morto && s.nemici[0] && s.nemici[0].distanza > 3) { await tieni('w', true); if (s.giocatore.agganciato < 0) await K.press('Tab'); } else await tieni('w', false); } await tieni('w', false); ok('si muore', morto, s.giocatore.vita);
const fine = await p.evaluate(() => PROVA.mondo.giocatore.dati('Dead').durata); await T(fine * 0.75); await foto('morte'); await T(fine * 0.25 + 0.2); for (let i = 0; i < 6; i++) { await p.evaluate(() => PROVA.passo(1 / 60)); await p.waitForTimeout(500); } await foto('scritta'); s = await T(4.2); await foto('ritorno'); ok('ritorno alla lanterna', s.giocatore.stato === 'libero' && s.giocatore.vita === 100 && s.nemici.length === 1, s.giocatore);
await K.press('p'); await T(0.2); await foto('pausa'); await p.click('#pausa [data-voce=titolo]'); await T(0.4); await p.click('#titolo [data-voce=guarda]'); await T(1); await foto('guarda');
for (const n of await p.$$eval('[data-mossa]', (L) => L.map((x) => x.dataset.mossa))) { await p.click(`[data-mossa=${n}]`); await T(0.4); } for (const k of ['visiera', 'lama', 'scheletro', 'scheletro', 'giro']) await p.click(`[data-leva=${k}]`); await p.click('[data-v=studio]'); await p.click('[data-mossa=Guardia]'); await T(1); await p.mouse.move(l * 0.35, a / 2); await p.mouse.wheel(0, -900); await T(1); await foto('guarda_vicino'); await p.click('[data-voce=indietro]'); s = await T(0.5); ok('da «Guarda» al titolo', s.scena === 'titolo');
const R = await p.evaluate(() => ({ csp: window.__csp, suoni: window.__suoni, fx: window.__fx })); console.log('suoni', JSON.stringify(R.suoni)); console.log('impatti', JSON.stringify(R.fx)); ok('CSP severa: nessuna violazione', !R.csp.length, [...new Set(R.csp)].slice(0, 5)); ok('console pulita', !errori.length, [...new Set(errori)].slice(0, 6));
console.log(`${esiti.filter(Boolean).length} su ${esiti.length}`); await b.close(); process.exit(esiti.every(Boolean) ? 0 : 1);
