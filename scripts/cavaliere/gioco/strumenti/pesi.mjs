// Quanto costa un fotogramma: chiamate, triangoli, millisecondi di JavaScript (logica e preparazione del disegno), e quanto pesa quello che si scarica.
// uso: node strumenti/pesi.mjs [alta|media|bassa]
import { apri } from './motore/apri.mjs';
const q = process.argv[2] || 'media', scarica = new Map(), g = await apri({ query: 'prova=1&qualita=' + q, l: 844, a: 390, tocco: q !== 'alta', dpr: 1, suRichiesta: (u, n) => scarica.set(u.replace(/.*\/gioco\//, ''), n) });
const v = await g.ev(() => {
  const M = PROVA.mondo, gl = M.renderer.getContext(); PROVA.passo(3, false); PROVA.imposta({ giocatore: { x: 0, z: 3, ry: Math.PI, fiale: 3, lama: true }, nemici: [{ x: -1.2, z: -0.6, ry: 0 }, { x: 1.4, z: -1, ry: 0 }] }); PROVA.passo(0.5, false);
  // solo JavaScript: i comandi al processore grafico si scartano, se no qui si misurerebbe la grafica software
  const veri = {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear']) { veri[k] = gl[k]; }
  PROVA.passo(1 / 60); const d = PROVA.stato().disegno; for (const k in veri) gl[k] = () => {}; const T = []; for (let i = 0; i < 240; i++) { const t = performance.now(); PROVA.passo(1 / 60); T.push(performance.now() - t); } for (const k in veri) gl[k] = veri[k];
  T.sort((a, b) => a - b); return { ...d, js_mediano: +T[120].toFixed(2), js_95: +T[228].toFixed(2), programmi: M.renderer.info.programs.length, geometrie: M.renderer.info.memory.geometries, texture: M.renderer.info.memory.textures };
});
console.log(q, JSON.stringify(v)); const L = [...scarica].sort((a, b) => b[1] - a[1]); console.log('scaricati', (L.reduce((s, x) => s + x[1], 0) / 1e6).toFixed(2), 'MB in', L.length, 'file'); for (const [u, n] of L.slice(0, 14)) console.log('  ' + (n / 1e6).toFixed(2), u); console.log(g.errori.join('\n') || 'console pulita'); await g.b.close();
