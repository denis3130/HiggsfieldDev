// video.mjs: registra il gioco vero, fotogramma per fotogramma, mentre un robot lo gioca (regia in regia.js). Sempre uguale: caso con seme, passo fisso.
//   node pubblica/video.mjs <scena> <da> <a> [largo] [alto] [fps]     fotogrammi da..a in prove/video/<scena>/  (più processi insieme, ognuno il suo pezzo)
//   node pubblica/video.mjs <scena> suoni                             elenco dei suoni con tempo, volume e lato (li mescola audio.py)
//   node pubblica/video.mjs <scena> provini <ogni quanti> [colonne]   foglio piccolo per controllare la regia prima del render
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright'), QUI = path.dirname(new URL(import.meta.url).pathname);
const [scena, da = '0', a = '0', l = '1280', h = '720', f = '30'] = process.argv.slice(2), U = path.join(QUI, '../prove/video', scena); fs.mkdirSync(U, { recursive: true });
const soloSuoni = da === 'suoni', provini = da === 'provini', L = provini ? 640 : +l, A = provini ? 360 : +h, FPS = provini ? 30 : +f;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: L, height: A } })).newPage(), errori = [];
p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await p.addInitScript(() => { let s = 20261224; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
await p.goto(`http://localhost:8123/gioco/index.html?prova=1&qualita=${soloSuoni || provini ? 'bassa' : 'alta'}${process.env.MODELLI ? '&modelli=' + process.env.MODELLI : ''}`); await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 90000 }); await p.evaluate(() => PROVA.ferma());
const quanti = await p.evaluate(async ([nome, FPS]) => {
  const R = await import('/pubblica/regia.js?' + Date.now()), M = PROVA.mondo, S = R.SCENE[nome], REG = window.REG = { t: 0, eventi: [], S, FPS, cicli: {} };
  // registratore di suoni al posto dell'audio vero
  const est = (pos) => { if (!pos) return null; const e = M.camera.cam.matrixWorld.elements, x = pos.x - e[12], y = pos.y - e[13], z = pos.z - e[14], n = Math.hypot(e[0], e[2]) || 1; return { d: Math.hypot(x, y, z), lato: (x * e[0] + z * e[2]) / n }; };
  M.suoni.suona = (nome, { pos = null, vol = 1, tono = 1, ritardo = 0 } = {}) => { const e = { t: REG.t, nome, vol, tono, ritardo, dove: est(pos) }; REG.eventi.push(e); if (!['ambiente', 'lama_brucia', 'battito'].includes(nome)) return null; const c = { livello(x) { REG.eventi.push({ t: REG.t, nome, livello: x }); }, sposta() {}, ferma() { REG.eventi.push({ t: REG.t, nome, ferma: true }); } }; REG.cicli[nome] = c; return c; };
  M.suoni.battito = (si) => { if (si) { if (!REG.cicli.battito) M.suoni.suona('battito', { vol: 0.9 }); } else if (REG.cicli.battito) { REG.cicli.battito.ferma(); delete REG.cicli.battito; } }; M.suoni.ascolta = () => {}; M.suoni.ambiente = () => {}; M.suoni.ferma = (n) => REG.cicli[n]?.ferma();
  const post = M.post, vero = post.disegna.bind(post); REG.disegna = true; post.disegna = (...x) => { if (REG.disegna) vero(...x); }; M.stato && 0;
  REG.passo = (disegna) => { REG.disegna = disegna; S.passo(REG.t, PROVA, REG); PROVA.passo(1 / FPS, true); REG.t += 1 / FPS; }; await S.inizia(PROVA, REG); return Math.round(S.dura * FPS);
}, [scena, FPS]);
if (soloSuoni) { await p.evaluate((n) => { for (let i = 0; i < n; i++) REG.passo(false); }, quanti); fs.writeFileSync(path.join(U, 'suoni.json'), JSON.stringify({ dura: quanti / FPS, eventi: await p.evaluate(() => REG.eventi) })); console.log('suoni:', await p.evaluate(() => REG.eventi.length), 'in', quanti / FPS, 's'); }
else if (provini) {
  const ogni = +a || 10, col = +l > 20 ? 6 : +l, W = 320, H = 180, d = await p.evaluate(([n, ogni, col, W, H]) => { const T = document.getElementById('tela'), k = Math.ceil(n / ogni), c = document.createElement('canvas'); c.width = W * col; c.height = H * Math.ceil(k / col); const x = c.getContext('2d'); x.font = '13px monospace'; for (let i = 0; i < n; i++) { const q = i % ogni === 0; REG.passo(q); if (q) { const j = i / ogni, X = (j % col) * W, Y = Math.floor(j / col) * H; x.drawImage(T, X, Y, W, H); const s = PROVA.stato(); x.fillStyle = '#fff'; x.fillText(`${REG.t.toFixed(1)} ${s.giocatore.mossa || s.giocatore.stato} v${Math.round(s.giocatore.vita)} c${s.giocatore.ceri} | ${s.nemici.map((e) => (e.mossa || e.stato) + ' ' + Math.round(e.vita)).join(', ')}`, X + 5, Y + 14); } } return c.toDataURL('image/jpeg', 0.9); }, [quanti, ogni, col, W, H]);
  fs.writeFileSync(path.join(U, 'provini.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log('provini', path.join(U, 'provini.jpg'), quanti / FPS, 's');
} else {
  const i0 = +da, i1 = Math.min(+a || quanti, quanti); await p.evaluate((n) => { for (let i = 0; i < n; i++) REG.passo(false); }, i0); const t0 = Date.now();
  for (let i = i0; i < i1; i++) { await p.evaluate(() => REG.passo(true)); await p.screenshot({ path: path.join(U, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 94 }); if (i === i0 + 4 || (i - i0) % 60 === 59) console.log(scena, i, ((Date.now() - t0) / (i - i0 + 1) / 1000).toFixed(2), 's a fotogramma'); }
  console.log(scena, 'fatti', i0, i1, 'di', quanti);
}
if (errori.length) console.log('ERRORI', [...new Set(errori)].slice(0, 6)); await b.close();
