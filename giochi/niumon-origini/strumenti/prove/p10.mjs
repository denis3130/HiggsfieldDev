// foto da punti precisi: node prove/p10.mjs nome '[{"x":0,"z":0,"yaw":0,"pitch":0.2,"ora":10,"basso":1,"cav":1}]' w h tocco
import { gioco, griglia } from './passi.mjs'; import { salvato, n } from './salvati.mjs';
const [,, nome = 's1', punti = '[]', w = 960, h = 540, tocco = ''] = process.argv; const W = +w, H = +h, foto = [], L = JSON.parse(punti); let k = 0;
const q = await gioco({ w: W, h: H, tocco: !!tocco, salvato: salvato({ x: L[0].x, z: L[0].z, grado: 3, punti: 200, missione: 'torna3', storia: { quiete: true }, squadra: [n('volpe', 12), n('gocciolo', 11)] }) }); await q.via();
for (const p of L) { await q.ev(async (p) => { const G = window.gioco; if (p.vuoto) { G.selv.svuota(); G.selv.massimo = 0; } G.eroe.metti(p.x, p.z, (p.yaw || 0) + Math.PI); G.vista.yaw = p.yaw || 0; G.vista.pitch = p.pitch ?? 0.24; if (p.ora != null) G.s.ora = p.ora; G.eroe.basso = !!p.basso; if (p.cav && !G.eroe.cavallo) await G.eroe.sali(); if (!p.cav && G.eroe.cavallo) G.eroe.scendi(); }, p); await q.avanza(p.t || 1.2); const f = `_${nome}_${k++}`; await q.foto(f); foto.push(f); }
console.log(nome, await q.st()); await q.chiudi(); griglia(nome, foto, W, H, H > W ? 6 : 3);
