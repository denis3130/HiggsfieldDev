// laboratorio dei capelli a ciocche: secondo 0 = Elena com'era, 1 = nuova, sei viste; 2 = nuova con la testa girata e china; 3 = sagoma nera; 4/5 = primo piano prima/adesso
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE, luci } from './sets/stile.js';
import { elena } from './sets/adulti.js';
const { W, H } = M; let S = null;
function lab() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#7b8591'); const cam = G.camera(30, 0.01, 30); scene.add(cam);
  const L = luci(scene, { ombre: false, amb: 0.5, fronte: 0.3, alto: 0 }), key = new THREE.DirectionalLight(0xfff0dd, 0.55 * Math.PI); scene.add(key, key.target);
  const P = [elena(), elena({ ciocche: true })], nero = new THREE.MeshBasicMaterial({ color: 0x000000 }); for (const p of P) scene.add(p.group);
  return { scene, camera: cam, bloom: 0, update(t, u, o) { G.lookFrom(cam, o.cam, o.look); cam.fov = o.fov; cam.updateProjectionMatrix(); L.segui(cam, o.look); key.position.set(-1, 2.6, 1.8); key.target.position.set(0, 1.4, 0);
    scene.overrideMaterial = o.nero ? nero : null; P.forEach((p, i) => { p.group.visible = i === o.chi; if (i === o.chi) p.pose({ pos: [0, 0, 0], open: 0.85, breathe: 0, ...o.posa }); }); } };
}
const C = [0, 1.46, 0], VI = [[0, 0.06, 1], [0.7, 0.06, 0.72], [1, 0.06, 0], [-0.7, 0.06, 0.72], [-0.6, 0.15, -0.8], [0, 0.1, -1]];
function scatto(c, o, x, y, w, h) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); S.camera.aspect = w / h; c.scale(w / W, h / H); G.renderSet(c, S, 0, 0, o); c.restore(); }
M.film({ fonts: [M.font(20, 700, 'Display')], samples: 1, async init() { await G.initGL({ exposure: 1 }); G.R.toneMapping = THREE.NoToneMapping; S = lab(); },
  draw(ctx, u, t) { const k = Math.floor(t); ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H);
    if (k >= 4) { const a = 0.42; scatto(ctx, { chi: k - 4, cam: [Math.sin(a) * 1.5, 1.52, Math.cos(a) * 1.5], look: [0, 1.45, 0], fov: 24, posa: { headYaw: 0.1 } }, 0, 0, W, H); return; }
    VI.forEach(([x, y, z], i) => scatto(ctx, { chi: k ? 1 : 0, nero: k === 3, cam: [x * 1.75, C[1] + y * 1.75, z * 1.75], look: C, fov: 24, posa: k === 2 ? { headYaw: 0.6, headPitch: 0.25, fear: 0.6 } : {} }, (i % 2) * 540, Math.floor(i / 2) * 640, 540, 640)); } });
