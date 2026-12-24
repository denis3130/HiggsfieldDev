// Accende il gioco e mostra a che punto e' il caricamento
import { Gioco } from './gioco.js';
import { FOGLIO } from './ui/foglio.js';
const c = document.getElementById('carica'), b = c.querySelector('.barra i'), p = c.querySelector('p');
for (const e of document.querySelectorAll('[data-f]')) { const f = FOGLIO[e.dataset.f]; e.style.cssText += `--x:${f[0]};--y:${f[1]};--n:${f[2]}`; }
try {
  const t = document.getElementById('tela'), prova = document.createElement('canvas').getContext('webgl2'); if (!prova) throw new Error('webgl'); prova.getExtension('WEBGL_lose_context')?.loseContext();
  const G = window.gioco = new Gioco(t); await G.avvia((k) => { b.style.transform = `scaleX(${k})`; }); G.ui.titolo(true); c.classList.add('via'); setTimeout(() => c.remove(), 700); window.pronto = true;
} catch (e) { console.error(e); p.textContent = e.message === 'webgl' ? 'Questo browser non riesce a mostrare il 3D. Prova con Chrome, Safari o Firefox aggiornati.' : 'Qualcosa non si è caricato. Ricarica la pagina per riprovare.'; }
