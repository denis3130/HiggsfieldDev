// Un Niumon della squadra o selvatico: livello, salute, mosse, crescita.
import { REGOLE as R, SPECIE, MOSSE } from './dati.js';
let uid = Date.now() % 1e9;
export const psMax = (n) => Math.round(R.salute(SPECIE[n.id].b[0], n.liv) * (n.grande ? 1.7 : 1));
export const stat = (n, i) => R.statistica(SPECIE[n.id].b[i], n.liv) * (n.grande ? 1.12 : 1);   // 1 attacco, 2 difesa, 3 velocita'
export const mosse = (n) => SPECIE[n.id].mosse.filter((m) => m[0] <= n.liv).map((m) => m[1]).slice(-4);
export function crea(id, liv, o = {}) { const n = { uid: ++uid, id, liv, exp: 0, ps: 0, grande: !!o.grande, taglia: o.taglia ?? 0.94 + Math.random() * 0.12, ...o }; n.ps = psMax(n); return n; }
export const valore = (n) => { const b = SPECIE[n.id].b; return ((b[0] + b[1] + b[2] + b[3]) / 4) * (n.grande ? 1.8 : 1); };
export const premioExp = (n) => Math.round((valore(n) * n.liv) / 6.2 + 6);
// aggiunge esperienza; torna cosa e' successo
export function cresci(n, exp) {
  const r = { livelli: 0, nuove: [], evolve: null }; if (n.liv >= R.livelloMax) return r; n.exp += exp; while (n.exp >= R.esperienza(n.liv) && n.liv < R.livelloMax) { n.exp -= R.esperienza(n.liv); const a = psMax(n); n.liv++; r.livelli++; n.ps = Math.min(psMax(n), n.ps > 0 ? n.ps + psMax(n) - a : 0); for (const [l, m] of SPECIE[n.id].mosse) if (l === n.liv) r.nuove.push(m); }
  const e = SPECIE[n.id].evolve; if (e && n.liv >= e[1]) r.evolve = e[0]; return r;
}
export const nomeMossa = (m) => MOSSE[m].nome;
