// la scheda della moglie di Riva (episodio 4): figura intera, il viso com'è, gli occhi bassi, col vassoio
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './sets/stile.js';
import { cantinaSet } from './sets/cantina.js';
const { W, H } = M; let C = null; const PI = Math.PI;
const P = [0.2, 0, 0.7], yw = 0.25, fw = [Math.sin(yw), 0, Math.cos(yw)], sx = [Math.cos(yw), 0, -Math.sin(yw)];
const cV = [P[0] + fw[0] * 0.3, 0.92, P[2] + fw[2] * 0.3], man = (s) => ({ sbarra: { a: [cV[0] + s * 0.226 * sx[0] - 0.06 * fw[0], cV[1] + 0.06, cV[2] + s * 0.226 * sx[2] - 0.06 * fw[2]], b: [cV[0] + s * 0.226 * sx[0] + 0.06 * fw[0], cV[1] + 0.06, cV[2] + s * 0.226 * sx[2] + 0.06 * fw[2]], r: 0.009 }, mano: 'presa' });
const BASE = { pos: P, yaw: yw, open: 0.7, sad: 0.6, browUp: 0.25, breathe: 0 };
const LUCE = { ambiente: 0.55, fronte: 0.4, alba: 0.6, porta: 0 };
const VISTE = [
  { ...LUCE, cam: [0.55, 1.0, 2.45], look: [0.25, 0.85, 0.7], fov: 52, moglie: { ...BASE } },
  { ...LUCE, cam: [0.45, 1.5, 1.42], look: [0.21, 1.47, 0.72], fov: 22, moglie: { ...BASE } },
  { ...LUCE, cam: [0.45, 1.5, 1.42], look: [0.21, 1.47, 0.72], fov: 22, moglie: { ...BASE, sad: 0.9, browUp: 0.45, gazeY: -0.65, headPitch: 0.3, open: 0.55, smile: -0.1 } },
  { ...LUCE, cam: [0.75, 1.35, 2.0], look: [0.3, 1.1, 0.8], fov: 36, moglie: { ...BASE, sad: 0.85, gazeY: -0.6, headPitch: 0.3, armL: man(-1), armR: man(1) }, vassoio: { pos: cV, yaw: yw } },
];
M.film({ fonts: [M.font(20, 700, 'Display'), M.font(20, 600, 'UI')], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping; C = cantinaSet(); },
  draw(ctx, u, t) { const i = Math.min(VISTE.length - 1, Math.floor(t)), o = VISTE[i]; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.renderSet(ctx, C, t, u, o); } });
