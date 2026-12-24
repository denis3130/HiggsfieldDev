// foto di gioco vere: posti, ore e pioggia. node prove/p26.mjs nome '[{"x":0,"z":0,"yaw":0,"ora":10,"piove":1,"corre":1}]' w h tocco
import { gioco, griglia } from './passi.mjs'; import { salvato, n } from './salvati.mjs';
const [,, nome = 'v1', punti = '[]', w = 1280, h = 720, tocco = ''] = process.argv, L = JSON.parse(punti), W = +w, H = +h, foto = [];
const q = await gioco({ w: W, h: H, tocco: !!tocco, salvato: salvato({ x: L[0].x, z: L[0].z, grado: 3, punti: 200, missione: 'torna3', storia: { quiete: true }, squadra: [n(L[0].con || 'fiammino', 12), n('gocciolo', 11)] }) }); await q.via();
for (const [k, p] of L.entries()) { await q.ev((p) => { const G = window.gioco; G.eroe.metti(p.x, p.z, (p.yaw || 0) + Math.PI); G.vista.yaw = p.yaw || 0; G.vista.pitch = p.pitch ?? 0.2; G.s.ora = p.ora ?? 10; G.eroe.basso = !!p.basso; G.pioveFino = p.piove ? G.s.tempo + 90 : 0; G.pioggia = p.piove ? 1 : 0; if (!p.piove) G.asciuttoFino = G.s.tempo + 999; }, p); if (p.corre) await q.tieni('su'); await q.avanza(p.t || 1.6); const f = `_${nome}_${k}`; await q.foto(f); if (p.corre) await q.lascia('su'); foto.push(f); }
await q.chiudi(); griglia(nome, foto, W, H, H > W ? 6 : 2);
