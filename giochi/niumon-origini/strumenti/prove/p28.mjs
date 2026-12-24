// la ripresa d'inizio partita, un fotogramma ogni tanto. node prove/p28.mjs nome chi w h tocco quanti passo
import { gioco, griglia } from './passi.mjs'; const [,, nome = 'inizio', chi = 'eroina', w = 800, h = 450, tocco = '', quanti = 9, passo = 0.95] = process.argv, foto = [];
const q = await gioco({ w: +w, h: +h, tocco: !!tocco, salvato: 'niente' }); await q.p.click('[data-a=nuova]'); await q.avanza(0.2); await q.p.click(`[data-e=${chi}]`); await q.avanza(0.75);
for (let i = 0; i < +quanti; i++) { const f = `_${nome}_${i}`; await q.foto(f); foto.push(f); await q.avanza(+passo); } await q.chiudi(); griglia(nome, foto, +w, +h, 3);
