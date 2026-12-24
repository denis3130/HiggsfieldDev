// Accende il gioco e mostra a che punto e' il caricamento
import { Gioco } from './gioco.js';
import { fig } from './ui/figure.js';
const c = document.getElementById('carica'), b = c.querySelector('.barra i'), p = c.querySelector('p');
for (const e of document.querySelectorAll('[data-f]')) e.outerHTML = fig(e.dataset.f);
try {
  const t = document.getElementById('tela'), prova = document.createElement('canvas').getContext('webgl2'); if (!prova) throw new Error('webgl'); prova.getExtension('WEBGL_lose_context')?.loseContext();
  const G = window.gioco = new Gioco(t); await G.avvia((k) => { b.style.transform = `scaleX(${k})`; c.style.setProperty('--k', k); }); G.ui.titolo(true); c.classList.add('via'); setTimeout(() => c.remove(), 700); window.pronto = true;
} catch (e) { console.error(e); p.textContent = e.message === 'webgl' ? 'Questo browser non riesce a mostrare il 3D. Prova con Chrome, Safari o Firefox aggiornati.' : 'Qualcosa non si è caricato. Ricarica la pagina per riprovare.'; }
