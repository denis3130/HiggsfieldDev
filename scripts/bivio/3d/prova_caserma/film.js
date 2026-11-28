// laboratorio della caserma e del maresciallo (episodio 3)
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './sets/stile.js';
import { caserma, CASERMA } from './sets/caserma.js';
const { W, H } = M; let S = null;
const SEDUTO = { pos: [0.05, 0, 0.47], yaw: Math.PI, sit: 1, sedile: 0.47, lean: 0.12, headPitch: 0.15, berretto: false,
  armL: { mondo: [0.25, 0.83, -0.08], ditaM: [0, -0.15, -1], dorsoM: [0, 1, 0], gomitoM: [0.6, -0.6, 0.4], mano: 'rilassata' }, armR: { mondo: [-0.18, 0.83, -0.06], ditaM: [0, -0.15, -1], dorsoM: [0, 1, 0], gomitoM: [-0.6, -0.6, 0.4], mano: 'rilassata' } };
const TU = { pos: [0.75, 0, -0.05], yaw: Math.PI + 0.5, lean: 0.12, headPitch: 0.2, fear: 0.6, browUp: 0.5, sad: 0.5, smile: -0.3 };
const VISTE = [
  { cam: [2.2, 1.75, 2.2], look: [-0.2, 1.0, -0.6], fov: 50, schermo: 'video', mar: SEDUTO, tu: TU },
  { cam: [0.55, 1.45, 0.95], look: [0.05, 1.05, -0.42], fov: 38, schermo: 'video', zoom: 0.8, mar: SEDUTO, tu: TU },
  { cam: [0.3, 1.25, -1.6], look: [0.05, 1.2, 0.45], fov: 34, schermo: 'riva', mar: SEDUTO, tu: TU },
  { cam: [0.15, 1.62, 0.2], look: [0.05, 1.6, 1.4], fov: 32, schermo: 'riva', mar: { pos: [0.1, 0, 0.9], yaw: Math.PI, berretto: true, smile: -0.2 }, tu: null },
  { cam: [-1.4, 1.65, 1.8], look: [0.4, 1.2, -0.5], fov: 50, schermo: 'riva', mar: { pos: [0.3, 0, 0.65], yaw: -2.4, berretto: true }, tu: { ...TU, pos: [0.9, 0, 0.2] } },
  { cam: [0.6, 1.4, 1.9], look: [0.0, 1.2, 0.0], fov: 30, schermo: 'riva', mar: { pos: [0.1, 0, 0.55], yaw: 0.3, berretto: true }, tu: null },
];
M.film({ fonts: [M.font(20, 700, 'Display'), M.font(20, 600, 'UI')], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping; S = caserma(); },
  draw(ctx, u, t) { const i = Math.min(VISTE.length - 1, Math.floor(t)), o = VISTE[i]; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.renderSet(ctx, S, t, u, o);
    ctx.fillStyle = '#ff0'; ctx.font = '700 30px Display'; ctx.fillText(`vista ${i}`, 20, 44); } });
