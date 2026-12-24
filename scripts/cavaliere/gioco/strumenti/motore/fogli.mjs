// fogli di fotogrammi veloci: node fogli.mjs <nome>
import { apri } from './apri.mjs';
const quale = process.argv[2], g = await apri({ l: 480, a: 400 }), { ev, foglio } = g;
await ev(() => { PROVA.passo(1, false); PROVA.imposta({ seme: 7, nemici: [], giocatore: { x: 0, z: -2, ry: 0 } }); });
const F = {
  async cammina() { await ev(() => { PROVA.imposta({ occhio: [80, 6, 6.5], leva: [0, 0.4] }); PROVA.passo(0.8, false); }); await foglio('f_cammina', 12, 0.1); },
  async corre() { await ev(() => { PROVA.imposta({ occhio: [80, 6, 6.5], leva: [0, 1] }); }); await foglio('f_corre', 12, 0.1); },
  async capriola() { await ev(() => { PROVA.imposta({ occhio: [70, 8, 7], leva: [0, 1] }); PROVA.passo(0.5, false); PROVA.premi('capriola', 0.05); }); await foglio('f_capriola', 12, 0.08); },
  async catena() { await ev(() => { PROVA.imposta({ occhio: [60, 8, 6.5], nemici: [{ x: 0, z: 0.4, ry: Math.PI, fermo: true, vita: 900 }] }); PROVA.passo(0.1, false); PROVA.premi('leggero'); }); for (let i = 0; i < 1; i++) { await ev(() => { window.__c = setInterval(() => {}, 1e9); }); } await ev(() => { const o = PROVA.passo.bind(PROVA); let t = 0; PROVA.passo = (d, r) => { t += d; if (t > 0.4 && t < 0.4 + d) PROVA.premi('leggero'); if (t > 1.05 && t < 1.05 + d) PROVA.premi('leggero'); o(d, r); }; }); await foglio('f_catena', 30, 0.075, 6, 280); console.log(JSON.stringify((await ev(() => PROVA.stato())).colpi)); },
  async mantello() { await ev(() => { PROVA.imposta({ occhio: [150, 6, 6], leva: [0, 1] }); PROVA.passo(0.6, false); }); await foglio('f_mantello', 12, 0.12); },
};
await F[quale](); console.log(g.errori.join('\n') || 'nessun errore'); await g.b.close();
