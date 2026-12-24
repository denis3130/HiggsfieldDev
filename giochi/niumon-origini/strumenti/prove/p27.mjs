// una corsa fotografata a scatti ravvicinati: si vede se qualcosa spunta o trema. node prove/p27.mjs nome x z yaw ora quanti passo w h
import { gioco, griglia } from './passi.mjs'; import { salvato, n } from './salvati.mjs';
const [,, nome = 'corsa', x = 2, z = 104, yaw = 0.1, ora = 9.2, quanti = 9, passo = 0.35, w = 800, h = 450, q0 = ''] = process.argv, foto = [];
const q = await gioco({ w: +w, h: +h, salvato: salvato({ x: +x, z: +z, grado: 3, punti: 200, missione: 'torna3', storia: { quiete: true }, squadra: [n('fiammino', 12), n('gocciolo', 11)] }) }); await q.via();
await q.ev(([x, z, yaw, ora, q0]) => { const G = window.gioco; if (q0) { G.s.opz.qualita = q0; G.applicaOpzioni(); } G.eroe.metti(x, z, yaw + Math.PI); G.vista.yaw = yaw; G.vista.pitch = 0.2; G.s.ora = ora; G.asciuttoFino = G.s.tempo + 999; }, [+x, +z, +yaw, +ora, q0]); await q.tieni('su'); await q.premi('scatto'); await q.avanza(1.2);
for (let i = 0; i < +quanti; i++) { const f = `_${nome}_${i}`; await q.foto(f); foto.push(f); await q.avanza(+passo); } await q.lascia('su'); await q.chiudi(); griglia(nome, foto, +w, +h, 3);
