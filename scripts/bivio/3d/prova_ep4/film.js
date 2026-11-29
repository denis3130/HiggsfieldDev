// laboratorio della cantina (episodio 4): l'ambiente da più lati, tu ed Elena ammanettati al tubo, lui in piedi, la moglie col vassoio
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './sets/stile.js';
import { cantinaSet, CANT } from './sets/cantina.js';
import { ponteSet, PONTE } from './sets/ponte.js';
const { W, H } = M; let C = null;
const TU = { pos: [1.5, 0, -0.1], yaw: -Math.PI / 2, sit: 1, sedile: 0.03, gambe: { aL: 0.86, gL: 0.46, aR: 0.7, gR: 0.22 }, lean: -0.06, headPitch: 0.05, fear: 0.6, browUp: 0.4,
  armR: { mondo: [1.69, 0.45, 0.2], ditaM: [0, -1, 0.15], dorsoM: [1, 0, 0], gomitoM: [0.4, -0.4, 0.8], mano: 'rilassata' },
  armL: { proprio: 'ginocchioD', delta: [0, 0.075, 0], gomito: [-1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'piatta' } };
const EL = { pos: [1.5, 0, -1.2], yaw: -Math.PI / 2, sit: 1, sedile: 0.03, gambe: { aL: 1.05, gL: 1.35, aR: 1.0, gR: 1.3 }, lean: 0.55, headPitch: 0.45, blink: 1,
  armL: { mondo: [1.69, 0.45, -1.5], ditaM: [0, -1, -0.15], dorsoM: [1, 0, 0], gomitoM: [0.4, -0.4, -0.8], mano: 'rilassata' },
  armR: { proprio: 'ginocchioS', delta: [0, 0.06, 0], gomito: [1, -0.5, -0.2], dita: [0, -0.35, 1], dorso: [0, 1, 0.3], mano: 'rilassata' } };
const RV = { pos: [0.3, 0, -0.35], yaw: Math.PI / 2, open: 0.72 };
const ym = Math.PI / 2 + 0.35, fw = [Math.sin(ym), 0, Math.cos(ym)], sx = [Math.cos(ym), 0, -Math.sin(ym)], P0 = [-0.5, 0, 0.5];
const cV = [P0[0] + fw[0] * 0.3, 0.92, P0[2] + fw[2] * 0.3], man = (s) => [[cV[0] + s * 0.226 * sx[0] - 0.06 * fw[0], cV[1] + 0.06, cV[2] + s * 0.226 * sx[2] - 0.06 * fw[2]], [cV[0] + s * 0.226 * sx[0] + 0.06 * fw[0], cV[1] + 0.06, cV[2] + s * 0.226 * sx[2] + 0.06 * fw[2]]];
const MO = { pos: P0, yaw: ym, headPitch: 0.3, gazeY: -0.5, sad: 0.8, open: 0.6, armL: { sbarra: { a: man(-1)[0], b: man(-1)[1], r: 0.009 }, mano: 'presa' }, armR: { sbarra: { a: man(1)[0], b: man(1)[1], r: 0.009 }, mano: 'presa' } };
const BASE = { tu: TU, elena: EL };
const TU_BAULE = { pos: [-2.05, 0, 0.55], yaw: Math.PI / 2 + 0.25, lean: 0.32, headPitch: 0.35, fear: 0.4, browUp: 0.3,
  armL: { mondo: [-1.42, 0.99, 0.2], ditaM: [1, -0.1, -0.1], dorsoM: [0, 1, 0], gomitoM: [-0.3, -0.7, -0.6], mano: 'piatta' }, armR: { mondo: [-1.42, 0.99, 0.72], ditaM: [1, -0.1, 0.1], dorsoM: [0, 1, 0], gomitoM: [-0.3, -0.7, 0.6], mano: 'piatta' } };
const TASER = { a: [-0.02, 0.32, 0.44], gomito: [-0.7, -0.6, -0.2], dita: [0.1, 0.05, 1], dorso: [-1, 0, 0.1], mano: 'pugno' };
const VISTE = [
  { s: 'C', ...BASE, cam: [0.74, 1.97, -1.92], look: [0.74, 1.98, -6], fov: 42, riva: { pos: [0.3, CANT.FUORI, -2.75], yaw: Math.PI / 2 } },
  { s: 'C', ...BASE, cam: [1.1, 0.9, -0.4], look: [0.74, 2.0, -2.2], fov: 45 },
  { s: 'C', ...BASE, cam: [-0.12, 1.5, -1.2], look: [-0.22, 0.98, -1.9], fov: 34, cassetta: 1 },
  { s: 'C', ...BASE, cam: [1.25, 0.62, 0.62], look: [1.7, 0.42, 0.22], fov: 36 },
  { s: 'C', ...BASE, elena: { ...EL, lean: 0.05, headPitch: 0.02, blink: 0, open: 0.85, fear: 0.5, sad: 0.6 }, cam: [0.95, 0.72, -1.2], look: [1.5, 0.72, -1.2], fov: 26 },
  { s: 'C', ...BASE, cam: [-0.3, 1.7, 2.3], look: [0.6, 1.0, -2.0], fov: 55 },
  { s: 'N', cam: [-4.6, 1.6, 3.8], look: [-2.3, 1.0, 0.0], fov: 46, tu: TU_BAULE, riva: { pos: [-3.3, 0, -1.4], yaw: 0.75, armL: TASER, open: 0.72 }, taser: 1, ambiente: 0.36 },
  { s: 'N', cam: [-2.75, 1.55, 1.55], look: [-2.2, 1.45, 0.45], fov: 36, tu: TU_BAULE, riva: { pos: [-2.75, 0, -0.05], yaw: 0.9, armL: TASER, open: 0.72 }, taser: 1, scarica: 1, ambiente: 0.36 },
];
M.film({ fonts: [M.font(20, 700, 'Display'), M.font(20, 600, 'UI')], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping; C = { C: cantinaSet(), N: ponteSet({ ep4: true }) }; },
  draw(ctx, u, t) { const i = Math.min(VISTE.length - 1, Math.floor(t)), o = VISTE[i]; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.renderSet(ctx, C[o.s], t, u, o);
    ctx.fillStyle = '#ff0'; ctx.font = '700 30px Display'; ctx.fillText(`vista ${i}`, 20, 44); } });
