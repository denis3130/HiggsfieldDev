// La scena d'apertura: due foto (larga e alta). node prove/p24.mjs nome w h tocco [secondi] [senzaScritte]
import { apri } from './pilota.mjs'; const [nome = 'apertura', w = '1280', h = '720', tocco = '0', sec = '7', nudo = '0'] = process.argv.slice(2);
const q = await apri({ salvato: 'niente', w: +w, h: +h, tocco: tocco === '1' }); console.log('caricato in', q.caricato, 'ms'); if (nudo === '1') await q.ev(() => { document.getElementById('titolo').style.opacity = 0; }); await q.avanza(+sec); await q.foto(nome, { ms: 900 }); await q.chiudi();
