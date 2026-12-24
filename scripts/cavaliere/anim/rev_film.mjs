// rev_film.mjs (animatore revisore): strisce grandi dentro il gioco vero, piu' viste per mossa, cavaliere e nemico.
//   [MODELLI=bozza_animatore] [NEMICO=bozza_animatore_n] node anim/rev_film.mjs <prefisso> '<json: [{m,viste:[az..],da,dt,n,dist,alto,el,ceri}]>' [lato riquadro 260] [alto riquadro 320] [colonne 8]
//   -> prove/<prefisso>_<mossa>.jpg, una riga (o piu') per vista. Le mosse E_* usano il modello del nemico.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node22/lib/node_modules/'), pw = require('playwright');
const [, , pre, elenco, L = 260, A = 320, COL = 8] = process.argv, SCR = '/tmp/claude-0/s/099722553806/scratchpad', S = path.resolve(SCR, process.env.SITO || 'sito_def');
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', mp3: 'audio/mpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(S, u === '/' ? 'index.html' : u); for (const [n, v] of [['cavaliere', process.env.MODELLI], ['spento', process.env.NEMICO]]) if (v && u.startsWith(`/assets/${n}/`)) f = path.resolve(SCR, 'cav/gioco/assets', v, u.split('/').pop().replace(n, v)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPI[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok));
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: +L, height: +A } })).newPage(), err = [];
p.on('pageerror', (e) => err.push('eccezione: ' + e.message)); const t0 = Date.now();
await p.goto(`http://localhost:${srv.address().port}/?prova=1&qualita=${process.env.QUALITA || 'media'}`); await p.waitForFunction(() => window.PROVA && window.PROVA.pronto, null, { timeout: 200000 });
await p.evaluate(() => { PROVA.ferma(); PROVA.imposta({ seme: 5 }); PROVA.scena('guarda'); document.querySelectorAll('#guarda, .ui').forEach((e) => { e.style.visibility = 'hidden'; }); });
for (const o of JSON.parse(elenco)) {
  const url = await p.evaluate(async ([o, L, A, COL]) => {
    const { m, viste = [3.14, 1.57], da = 0, dt = 0.06, n = 16, dist = 3.6, alto = 0.95, el = 0.06, passaggi = null, luce = 'studio', ceri = 3, sfondo = false } = o;
    const M = PROVA.mondo, G = M.guarda, nem = m.startsWith('E_'), col = Math.min(COL, n), rig = Math.ceil(n / col), c = document.createElement('canvas'); c.width = L * col; c.height = A * rig * viste.length; const x = c.getContext('2d');
    if (nem && !window.NEM) { const K = M.giocatore.p.constructor; window.NEM = new K(M.stampi.spento, { nemico: true }); NEM.uniformi.cenere.value = 0; NEM.visiera = NEM.visieraVuole = 1; }
    const P = nem ? NEM : M.giocatore.p, fine = (nem ? M.stampi.spento : M.stampi.cavaliere).mosse[m];
    for (let k = 0; k < viste.length; k++) {
      const az = viste[k], cam = (cc) => { cc.clearViewOffset(); cc.aspect = L / A; cc.fov = 30; cc.updateProjectionMatrix(); const s = Math.cos(el); cc.position.set(Math.sin(az) * s * dist, Math.max(0.1, alto + Math.sin(el) * dist), Math.cos(az) * s * dist); cc.lookAt(0, alto, 0); };
      G.gira = false; G.metti({ luce, giro: false, visiera: true, ceri }); G._ferma(); M.camera.regia = cam; M.giocatore.p.radice.visible = !nem; for (const f of M.fxOggetti) f.visible = !nem;
      if (nem) { G.scena.add(NEM.radice); NEM.radice.visible = true; NEM.metti(0, 0, 0, 0); NEM.anim.pila.length = 0; NEM.anim.base(0); } else if (window.NEM) NEM.radice.visible = false;
      const passo = (dt, dis) => { if (nem) { const q = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < q; i++) { NEM.inizioPasso(); NEM.anim.cammina(1 / 60, 0, 0, 0, true); if (window.SN) { SN.t += 1 / 60; if (!SN.ciclo) SN.t = Math.min(SN.t, SN.dur); } NEM.anim.dissolvi(1 / 60); NEM.disegna(1, 1 / 60); PROVA.passo(1 / 60, dis && i === q - 1); } } else PROVA.passo(dt, dis); };
      window.SN = null; passo(0.8, false); const loop = !!(fine && fine.loop);
      if (nem) window.SN = NEM.anim.suona(m, { dissolvi: 0.14, giro: loop }); else G.suona(m);
      if (da > 0) passo(da, false);
      for (let i = 0; i < n; i++) { passo(i ? dt : 1 / 60, true); const X = (i % col) * L, Y = (k * rig + Math.floor(i / col)) * A; x.drawImage(M.tela, X, Y, L, A); x.fillStyle = '#fc8'; x.font = '14px sans-serif'; x.fillText(`${i ? '' : m + ' '}${(da + i * dt).toFixed(2)}`, X + 5, Y + 15); }
    }
    return c.toDataURL('image/jpeg', 0.92);
  }, [o, +L, +A, +COL]);
  fs.writeFileSync(`prove/${pre}_${o.nome || o.m}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(o.m, ((Date.now() - t0) / 1000).toFixed(1), 's');
}
console.log('errori', err.length, err.slice(0, 4)); await b.close(); srv.close();
