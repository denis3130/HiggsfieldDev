// pezzi comuni alle prove: stato, dialoghi, camminare, partita pronta
import { apri } from './pilota.mjs';
export async function gioco(o = {}) {
  const q = await apri(o); q.st = () => q.ev(() => { const G = window.gioco, E = G.eroe; return JSON.stringify({ stato: G.stato, e: E.stato, pos: [E.pos.x, E.pos.y, E.pos.z].map((v) => +v.toFixed(1)), vita: Math.round(E.vita), parla: G.ui.parla, ap: G.ui.aperto, dial: document.querySelector('#dialogo p')?.textContent.slice(0, 70), mis: G.s.missione, gr: G.s.grado, sq: G.s.squadra.map((n) => n.id + n.liv + ':' + n.ps), dep: G.s.deposito.length, punti: G.s.punti, sacca: G.s.sacca, cl: document.body.className, vic: G.vicino?.t, lotta: G.lotta.attiva, boss: G.boss.attivo }); });
  q.salta = async (max = 60) => { for (let i = 0; i < max && await q.ev(() => window.gioco.ui.nelDialogo); i++) { await q.ev(() => { window.gioco.ui.tocco = true; }); await q.avanza(0.12); } };
  q.premi = (c) => q.ev((c) => { window.gioco.in.premuti.add(c); }, c); q.tieni = (c) => q.ev((c) => window.gioco.in.giu(c), c); q.lascia = (c) => q.ev((c) => window.gioco.in.su(c), c);
  q.nuova = async (chi = 'eroe') => { await q.p.click('[data-a=nuova]'); await q.avanza(0.2); await q.p.click(`[data-e=${chi}]`); await q.avanza(9.5); await q.salta(); await q.avanza(1.2); };
  // partita gia' avviata con un salvataggio costruito a mano
  q.via = async () => { await q.p.click('[data-a=continua]'); await q.avanza(2.2); };
  return q;
}
export const salvataggio = (o = {}) => { const n = (id, liv, x = {}) => ({ uid: Math.floor(Math.random() * 1e9), id, liv, exp: 0, ps: 999, ...x }); return n; };
// mette le foto in un foglio solo (colonne in base alla forma dello schermo)
import { execFileSync } from 'node:child_process'; import { FOTO } from './pilota.mjs';
export function griglia(nome, foto, w, h, col = h > w ? 8 : 4, largo = 1920) {
  const r = Math.ceil(foto.length / col); while (foto.length < r * col) foto.push(foto[foto.length - 1]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...foto.flatMap((f) => ['-i', FOTO + f + '.png']), '-filter_complex', foto.map((_, i) => `[${i}]`).join('') + `xstack=inputs=${foto.length}:layout=` + foto.map((_, i) => `${(i % col) * w}_${Math.floor(i / col) * h}`).join('|') + `,scale=${largo}:-1:flags=area`, FOTO + nome + '.png']);
}
