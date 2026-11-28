// laboratorio dei set dell'episodio 3: il ponte, il parcheggio (gazzella, rettangolo asciutto, la strada con l'incrocio), il pianerottolo, la signora Ada
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './sets/stile.js';
import { ponteSet, PONTE } from './sets/ponte.js';
import { fuoriSet, AUTO } from './sets/esterno_set.js';
import { pianerottoloSet } from './sets/testimone_set.js';
import { adaSet } from './sets/ada_set.js';
const { W, H } = M; let S = {};
const ORECCHIO = { a: [0.12, 0.452, 0.082], gomito: [0.8, -1, -0.1], dita: [-0.1, 0.87, -0.48], dorso: [1, 0, -0.15], mano: 'orecchio' };
const RIVA_TEL = { pos: PONTE.RIVA, yaw: -0.5, breathe: 0, open: 0.72, smile: 0.15, armR: ORECCHIO };
const ACC = { a: [-0.04, 0.26, 0.3], gomito: [-0.7, -0.6, -0.2], dita: [0.3, 0, 1], dorso: [-1, 0, 0.2], mano: 'pugno' };
const ADA_MORTA = { pos: [0, 0, -0.38], yaw: 0, sit: 1, sedile: 0.47, lean: 0.0, headPitch: 0.3, headRoll: 0.3, headYaw: 0.1, blink: 1, mouth: 0.1, smile: 0, breathe: 0,
  armR: { mondo: [0.4, 0.71, -0.1], ditaM: [0, -0.6, 0.8], dorsoM: [0, 0.8, 0.6], gomitoM: [1, -0.4, -0.5], mano: 'rilassata' },
  armL: { a: [-0.16, -0.08, 0.3], gomito: [-0.8, -0.6, -0.2], dita: [0.2, -0.4, 1], dorso: [0, 1, 0.2], mano: 'rilassata' } };
const MAR_ADA = { pos: [0.75, 0, 0.55], yaw: -2.46, headPitch: 0.25, breathe: 0 };
const VISTE = [
  { s: 'N', cam: [-5.5, 1.3, 6.5], look: [-0.8, 1.8, 0], fov: 55, riva: RIVA_TEL },
  { s: 'N', cam: [-11, 1.8, 3.5], look: [-1.5, 1.3, 0.3], fov: 38, riva: RIVA_TEL },
  { s: 'N', cam: [-2.9, 1.66, 1.75], look: [-2.35, 1.6, 0.75], fov: 32, riva: RIVA_TEL },
  { s: 'N', cam: [-2.62, 1.6, 1.3], look: [-2.35, 1.55, 0.75], fov: 32, riva: { ...RIVA_TEL, armR: undefined, armL: ACC }, telefono: 0, fiamma: 1, accendino: 1, ambiente: 0.12, fronte: 0.05 },
  { s: 'F', cam: [8, 8, 4], look: [26, 0, 22], fov: 50, gazzella: { pos: [27.5, 0, 6], yaw: 0, fari: 1 }, grigia: { pos: [28.8, 0, 31.8], yaw: 1.0, fanali: 1 }, asciutto: 1, ambiente: 0.4, fronte: 0.2, riva: { pos: [60, 0, 60] }, elena: { nascosta: true } },
  { s: 'F', cam: [4.3, 0.45, 12.6], look: [7.6, 0.05, 15.3], fov: 55, gazzella: { pos: [12.6, 0, 15.6], yaw: -Math.PI / 2, fari: 1 }, grigia: { via: true }, asciutto: 1, mar: { pos: [6.6, 0, 16.9], yaw: 2.6 }, ambiente: 0.4, fronte: 0.2, riva: { pos: [60, 0, 60] }, elena: { nascosta: true } },
  { s: 'F', cam: [7.3, 7, 11.2], look: [7.4, 0, 15.2], fov: 45, gazzella: { pos: [12.6, 0, 15.6], yaw: -Math.PI / 2, fari: 1 }, grigia: { via: true }, asciutto: 1, mar: { pos: [6.6, 0, 16.6], yaw: 2.6 }, tu: { pos: [8.2, 0, 16.9], yaw: 3.3 }, ambiente: 0.4, fronte: 0.2, riva: { pos: [60, 0, 60] }, elena: { nascosta: true } },
  { s: 'L', cam: [-1.3, 1.62, 0.9], look: [-0.35, 1.2, 3.4], fov: 52, porta11: 2.2, isp: false, mar: { pos: [-0.55, 0, 2.75], yaw: 0.05, armL: { mondo: [-0.62, 1.2, 3.42], ditaM: [0, 1, 0.1], dorsoM: [0, 0, -1], gomitoM: [-0.5, -0.8, -0.3], mano: 'piatta' } }, tu: { pos: [0.25, 0, 1.9], yaw: -0.2, fear: 0.7, browUp: 0.5 } },
  { s: 'A', cam: [1.3, 1.5, 1.9], look: [-0.1, 1.0, -0.5], fov: 45, ada: ADA_MORTA, riva: false, telAda: 0, mar: MAR_ADA, ambiente: 0.16, fronte: 0.08 },
  { s: 'A', cam: [0.28, 1.12, 0.35], look: [0.02, 1.1, -0.38], fov: 30, ada: ADA_MORTA, riva: false, telAda: 0, ambiente: 0.16, fronte: 0.08 },
  { s: 'A', cam: [-0.45, 0.95, 0.15], look: [-0.72, 0.68, -0.28], fov: 36, ada: ADA_MORTA, riva: false, telAda: 0, ambiente: 0.16, fronte: 0.08 },
  { s: 'A', cam: [0.55, 1.45, -1.2], look: [0.62, 1.4, -2.14], fov: 32, ada: ADA_MORTA, riva: false, telAda: 0, ambiente: 0.1, fronte: 0.05 },
];
M.film({ fonts: [M.font(20, 700, 'Display'), M.font(20, 600, 'UI')], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    S = { N: ponteSet(), F: fuoriSet({ ep3: true }), L: pianerottoloSet({ vano11: true, ep3: true }), A: adaSet({ ep3: true }) }; },
  draw(ctx, u, t) { const i = Math.min(VISTE.length - 1, Math.floor(t)), o = VISTE[i]; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.renderSet(ctx, S[o.s], t, u, o);
    ctx.fillStyle = '#ff0'; ctx.font = '700 30px Display'; ctx.fillText(`vista ${i}`, 20, 44); } });
