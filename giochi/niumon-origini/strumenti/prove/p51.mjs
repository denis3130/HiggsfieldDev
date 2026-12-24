// Il finale da vicino: dalla vittoria sul Guardiano alla mano sul muso, una foto ogni 0,42 s. QUANTE=12 node prove/p51.mjs nome w h tocco
import { gioco, griglia } from './passi.mjs'; import { salvato, n } from './salvati.mjs';
const [,, nome = 'cz', W = 1280, H = 720, tocco = ''] = process.argv, w = +W, h = +H, f = [];
const q = await gioco({ w, h, tocco: !!tocco, salvato: salvato({ x: 0, z: -96, missione: 'guardiano', grado: 3, faseGuardiano: 2, squadra: [n('gocciolo', 21), n('volpe', 22)] }) }); await q.via();
await q.ev(() => { const G = window.gioco, B = G.boss; B.entra(); window.robot = (dt) => { window.t9 = (window.t9 || 0) + dt; const U = G.ui; if (U.nelDialogo && (window.tl = (window.tl || 0) + dt) > 1.2) { U.tocco = true; window.tl = 0; } if (!window.fatto && B.f && B.attivo && window.t9 > 4) { window.fatto = 1; window.t9 = 0; B.vita = 0; B.vinto(); } }; });
for (let i = 0; i < 90 && !(await q.ev(() => window.fatto && window.t9 > 11)); i++) await q.avanza(0.3);
for (let i = 0; i < (+process.env.QUANTE || 12); i++) { await q.avanza(0.42); const k = `_${nome}_${f.length}`; await q.foto(k, { ms: 200 }); f.push(k); }
await q.chiudi(); griglia(nome, f, w, h, h > w ? 6 : 4, 1960);
