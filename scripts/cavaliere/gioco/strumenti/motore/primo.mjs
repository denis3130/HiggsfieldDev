import { apri } from './apri.mjs';
const g = await apri({ l: 960, a: 540 }); await g.ev(() => PROVA.passo(1.5)); await g.foto('t_primo'); console.log(JSON.stringify(await g.ev(() => PROVA.stato())));
console.log(JSON.stringify(await g.ev(() => Object.fromEntries(Object.entries(PROVA.mondo.stampi.cavaliere.analisi).map(([k, v]) => [k, [+v.fase.toFixed(2), v.contatti, +v.velPiede.toFixed(2)]]))))); console.log(g.errori.join('\n') || 'nessun errore'); await g.b.close();
