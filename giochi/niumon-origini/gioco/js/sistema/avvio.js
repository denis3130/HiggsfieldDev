// Accende il gioco: l'occhio si carica, poi la copertina, poi la storia.
import { luce } from './luce.js';
const car = document.getElementById('carica'), frase = car.querySelector('p'), tela = document.getElementById('tela'), aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));

// l'iride dell'attesa: ogni fibra e' un pezzetto di caricamento
const occhio = (() => {
  const c = car.querySelector('canvas'), x = c.getContext('2d'), L = c.width = c.height = 600, N = 300, m = L / 2, fibre = []; let s = 11; const caso = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const a = -Math.PI / 2 + ((i + caso() * 0.9) / N) * Math.PI * 2; fibre.push({ a, r0: 104 + caso() * 16, r1: 196 + caso() * caso() * 92, w: 1.6 + caso() * 2.8, t: caso() }); }
  const fibra = (f, acceso) => { const ca = Math.cos(f.a), sa = Math.sin(f.a), g = x.createLinearGradient(m + ca * f.r0, m + sa * f.r0, m + ca * f.r1, m + sa * f.r1); if (acceso) { g.addColorStop(0, f.t > 0.7 ? '#ffe9bf' : '#e6f4ff'); g.addColorStop(0.4, f.t > 0.5 ? '#58b8ff' : '#2f86ea'); g.addColorStop(1, 'rgba(30,90,200,0)'); } else { g.addColorStop(0, 'rgba(88,140,210,.26)'); g.addColorStop(1, 'rgba(40,80,160,0)'); } x.strokeStyle = g; x.lineWidth = f.w; x.lineCap = 'round'; x.beginPath(); x.moveTo(m + ca * f.r0, m + sa * f.r0); x.lineTo(m + ca * f.r1, m + sa * f.r1); x.stroke(); };
  for (const f of fibre) fibra(f, false); x.fillStyle = '#03050c'; x.beginPath(); x.arc(m, m, 96, 0, 7); x.fill(); let fin = 0; const segno = () => { x.fillStyle = '#fff'; x.beginPath(); x.arc(m - 34, m - 38, 13, 0, 7); x.fill(); };
  return { k: 0, fino(k) { this.k = Math.max(this.k, k); const n = Math.round(this.k * N); for (; fin < n; fin++) fibra(fibre[fin], true); if (fin >= N) segno(); } };
})();
const pezzo = (da, a) => (k) => occhio.fino(da + (a - da) * k);

try {
  if (!window.WebGL2RenderingContext) throw new Error('webgl'); occhio.fino(0.02);
  const [{ Gioco }, { Storia }, { Interfaccia }, { Suono }, { creaCripta }, { collega }] = await Promise.all([import('./gioco.js'), import('./storia.js'), import('./finestre.js'), import('./suono.js'), import('./cripta.js'), import('./comandi.js')]);
  let G = null; for (let i = 0; !G; i++) try { G = window.gioco = new Gioco(tela); } catch (e) { console.warn(e); if (!luce.recente() || i > 60) throw new Error('webgl'); frase.textContent = 'La scheda video si sta riprendendo. Riprovo da solo tra poco.'; await aspetta(3000); } luce.guarda(G); await G.prepara(pezzo(0.04, 0.94)); const S = new Storia(G), I = G.in;
  const ui = G.ui = new Interfaccia(G.s, { suona: (n) => G.suona(n), proietta: (x, y, z) => G.camera.proietta(x, y, z), comando: (n, giu) => (giu ? I.giu(n) : I.su(n)) });
  G.audio = new Suono(G); G.audio.prepara(); collega(G, S);
  I.collega(ui.e.zonaSx, ui.e.zonaDx, ui.e.levetta, ui.e.pomello); I.cambiaModo = (si) => ui.tocco(si); ui.tocco(I.tocco);
  I.uscito = () => { if (!ui.occupata && !G.filmato && !G.eroe.morto) ui.menu('opzioni'); };
  G.s.su('daCapo', async () => { await ui.velo(true, 0.4); S.nuova(); });
  addEventListener('resize', () => G.misura()); addEventListener('pagehide', () => G.salva());
  document.addEventListener('visibilitychange', () => { const via = document.hidden; G.audio.zitto(via); if (via) { G.salva(); if (G.scena !== 'titolo' && !ui.occupata && !G.filmato && !G.eroe.morto) ui.menu('opzioni'); } });
  S.arriva = () => (S.viaggio ||= creaCripta(G.motore).then(async (c) => { await G.motore.scalda(c.scena, G.camera.cam); S.cripta = c; }).catch((e) => { console.error(e); S.viaggio = null; }));   // la cripta arriva mentre guardi la copertina
  S.titolo(!G.s.salvata); await G.motore.scalda(G.valle.scena, G.camera.cam); occhio.fino(1);
  G.parti(); await aspetta(260); car.classList.add('via'); setTimeout(() => car.remove(), 800); window.pronto = true; setTimeout(S.arriva, 700);
  S.salpa(await ui.titolo({ continua: G.s.salvata }));
} catch (e) { console.error(e); car.classList.add('errore'); frase.textContent = e.message === 'webgl' ? 'Questo browser non riesce a mostrare il 3D. Prova con Chrome, Safari o Firefox aggiornati.' : 'Qualcosa non si è caricato. Ricarica la pagina per riprovare.'; }
