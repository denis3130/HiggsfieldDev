// schermate del gioco vero nei formati che contano: node vedi.mjs <nome> <l> <a> [tocco] [scena]
import { apri } from './apri.mjs';
const [, , nome, l, a, tocco, scena = 'gioco'] = process.argv, finto = !!process.env.FINTO;
const g = await apri({ pagina: finto ? 'prove_motore.html' : 'index.html', query: (scena === 'titolo' || scena === 'guarda' ? '' : 'prova=1&') + 'modelli=' + (process.env.MODELLI || 'provvisori') + (process.env.Q ? '&qualita=' + process.env.Q : ''), l: +l, a: +a, tocco: tocco === '1', dpr: +(process.env.DPR || 1) }), { ev } = g;
const S = {
  async titolo() { await ev(() => PROVA.passo(1.2)); }, async pausa() { await ev(() => { PROVA.passo(0.5); PROVA.scena('pausa'); }); },
  async guarda() { await ev(() => { PROVA.scena('guarda'); PROVA.passo(1.5); }); },
  async primo() { await ev(() => { PROVA.scena('guarda'); PROVA.passo(0.4, false); PROVA.mondo.guarda._avvicina(0.25); PROVA.passo(1.5); }); },
  async studio() { await ev(() => { PROVA.scena('guarda'); PROVA.mondo.guarda.metti({ luce: 'studio', visiera: true, lama: true }); PROVA.passo(1.5); }); },
  async gioco() { await ev(() => { PROVA.passo(1, false); const p = PROVA.mondo.arena.partenza; PROVA.imposta({ leva: [0, 1] }); PROVA.passo(1.2); }); },
  async lotta() { await ev(() => { PROVA.passo(1, false); PROVA.imposta({ giocatore: { x: 0, z: -1, ry: 0, vita: 62, recupero: 18, resistenza: 48, ceri: 2 }, nemici: [{ x: 0.4, z: 1.3, ry: 3.1, fermo: true, vita: 60 }, { x: -2.6, z: 3, ry: 2.5, fermo: true }] }); PROVA.mondo.camera.dietro(0, true); PROVA.premi('aggancio'); PROVA.passo(1.2, false); PROVA.premi('leggero'); PROVA.passo(0.3); }); },
  async lama() { await ev(() => { PROVA.passo(1, false); PROVA.imposta({ giocatore: { x: 0, z: -1, ry: 0, lama: 1, ceri: 2 }, nemici: [{ x: 0.4, z: 1.6, ry: 3.1, fermo: true }] }); PROVA.mondo.camera.dietro(0.5, true); PROVA.passo(0.8); }); },
  async muore() { await ev(() => { PROVA.passo(1, false); PROVA.imposta({ giocatore: { x: 0, z: 0, ry: 0, vita: 5, ceri: 3 }, nemici: [{ x: 0, z: 1.7, ry: 3.14, fermo: true }] }); PROVA.mondo.camera.dietro(0, true); PROVA.mondo.camera.giro += 1.1; PROVA.passo(0.3); PROVA.mondo.giocatore.subisci({ chi: PROVA.mondo.nemici[0], danno: 50, equilibrio: 9, spinta: 2, dir: new PROVA.THREE.Vector3(0, 0, -1) }); }); await g.foglio('f_muore', 8, 0.32, 4, 420); },
  async muro() { await ev(() => { PROVA.passo(0.3, false); const q = new PROVA.THREE.Vector3(3, 0, -40); PROVA.mondo.arena.muovi(q, 0.36); PROVA.imposta({ leva: [0, 0], nemici: [], giocatore: { x: q.x, z: q.z, ry: 0 } }); PROVA.mondo.camera.dietro(0, true); PROVA.passo(1.5); console.log(PROVA.mondo.camera.dist); }); },
  async lanterna() { await ev(() => { PROVA.passo(0.3, false); const L = PROVA.mondo.arena.lanterna.pos; PROVA.imposta({ leva: [0, 0], giocatore: { x: L.x + 1.1, z: L.z + 0.8, ry: -2.2 } }); PROVA.passo(1); }); },
};
await S[scena](); await g.p.waitForTimeout(700); console.log(await g.foto('v_' + nome), JSON.stringify((await ev(() => PROVA.stato())).disegno)); const e = g.errori.filter((x) => !/KHR_parallel/.test(x)); console.log(e.join('\n') || 'console pulita'); await g.b.close();
