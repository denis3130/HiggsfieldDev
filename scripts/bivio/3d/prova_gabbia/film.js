// prova dei personaggi di «La gabbia»: davanti e dietro, in luce piena (e la macchia di sangue: due segni di prova sulla camicia)
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE, luci } from './sets/stile.js';
import { tuGabbia, ferito, medico } from './sets/adulti.js';
const PI = Math.PI;
let SET = null;
M.film({ fonts: [], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); G.R.toneMapping = THREE.NoToneMapping;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#2A2D33'); const cam = G.camera(30, 0.05, 50); scene.add(cam);
    const L = luci(scene, { amb: 0.62, fronte: 0.45, alto: 0.2, ombre: false });
    const prova = null;
    const A = tuGabbia(), B = ferito(prova ? { macchie: JSON.parse(prova) } : {}), C = medico();
    [A, B, C].forEach((P, i) => { scene.add(P.group); P.pose({ pos: [(i - 1) * 0.75, 0, 0], yaw: 0, breathe: 0, blink: 0 }); });
    SET = { scene, camera: cam, update(t) { const dietro = t > 2 && t < 3.5, testa = t >= 3.5, hx = t < 3.7 ? -0.75 : t < 3.85 ? 0 : 0.75, solo = t >= 0.9 && t < 1.5, cx = t < 1.1 ? -0.75 : t < 1.3 ? 0 : 0.75; G.lookFrom(cam, testa ? [hx, 1.68, 1.5] : solo ? [cx, 1.0, 4.6] : [0, 1.15, dietro ? -5.2 : 5.2], testa ? [hx, 1.64, 0] : solo ? [cx, 0.92, 0] : [0, 1.0, 0]); cam.fov = testa ? 22 : 30; cam.updateProjectionMatrix(); L.segui(cam, [0, 1, 0]);
      [A, B, C].forEach((P, i) => P.pose({ pos: [(i - 1) * 0.75, 0, 0], yaw: 0, breathe: 0, blink: 0, armL: { a: [-0.24, -0.38, 0.02], gomito: [-1, -0.3, -0.2], mano: 'rilassata' }, armR: { a: [0.24, -0.38, 0.02], gomito: [1, -0.3, -0.2], mano: 'rilassata' } })); } }; },
  draw(ctx, u, t) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, M.W, M.H); G.renderSet(ctx, SET, t, u, {}); } });
