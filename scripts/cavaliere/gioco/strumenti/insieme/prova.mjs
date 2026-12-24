// Laboratorio: apre il gioco vero ed esegue un copione passato come file. uso: node prova.mjs <copione.mjs> [l] [a] [tocco 0/1] [qualita]
import path from 'path'; import { apri, USCITA } from '../motore/apri.mjs';
const [, , copione, l = 1280, a = 720, tocco = '0', q = ''] = process.argv, M = process.env.MODELLI || '';
const g = await apri({ pagina: 'index.html', query: 'prova=1' + (M ? '&modelli=' + M : '') + (q ? '&qualita=' + q : ''), l: +l, a: +a, tocco: tocco === '1', dpr: +(process.env.DPR || 1) });
g.USCITA = USCITA; await (await import(path.resolve(copione))).default(g);
console.log(g.errori.join('\n') || 'console pulita'); await g.b.close();
