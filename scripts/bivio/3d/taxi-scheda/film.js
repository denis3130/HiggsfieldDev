// Scheda dei personaggi della serie del taxi nello stile del video B: i sei in fila, di notte davanti alla fiera.
// t=0: di fronte; t=1: di tre quarti. Le scritte (nomi) le aggiunge scheda.py.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import { pupazzo, toon } from './sets/pupazzo.js';
const FILA = [['vecchio', -1.42], ['tu', -0.83], ['liscio', -0.33], ['biondo', 0.17], ['tassista', 0.7], ['enorme', 1.38]];
let S = null;
function sfondo() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#0B1024'); g.addColorStop(0.55, '#23183A'); g.addColorStop(1, '#3A1C34'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const rg = (s) => { s = Math.sin(s * 12.9898) * 43758.5453; return s - Math.floor(s); };
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) {                                    // le luci della fiera, sfocate
    const x = rg(i) * 1024, y = 250 + rg(i + 7) * 230, r = 8 + rg(i + 3) * 26, col = ['255,190,90', '255,90,150', '120,200,255', '255,240,170'][i % 4];
    const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},0.55)`); gr.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(255,200,120,0.35)'; c.lineWidth = 3;                    // la ruota panoramica, lontana
  for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; c.beginPath(); c.moveTo(780, 260); c.lineTo(780 + Math.cos(a) * 150, 260 + Math.sin(a) * 150); c.stroke(); }
  c.beginPath(); c.arc(780, 260, 150, 0, 7); c.stroke();
  for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; const gr = c.createRadialGradient(780 + Math.cos(a) * 150, 260 + Math.sin(a) * 150, 0, 780 + Math.cos(a) * 150, 260 + Math.sin(a) * 150, 14); gr.addColorStop(0, 'rgba(255,230,160,0.9)'); gr.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = gr; c.beginPath(); c.arc(780 + Math.cos(a) * 150, 260 + Math.sin(a) * 150, 14, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
async function set() {
  const scene = new THREE.Scene(), cam = G.camera(32, 0.05, 60);
  scene.background = sfondo();
  const suolo = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), toon('#2A2730')); suolo.rotation.x = -Math.PI / 2; suolo.receiveShadow = true; scene.add(suolo);
  const key = new THREE.DirectionalLight(0xFFC8A8, 2.4); key.position.set(-2.2, 3.0, 3.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.0, bottom: -0.6, near: 0.5, far: 12 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.025; scene.add(key);
  const rim = new THREE.DirectionalLight(0x7FA8FF, 1.5); rim.position.set(2.5, 2.0, -3.0); scene.add(rim);
  const rosa = new THREE.DirectionalLight(0xFF8FB8, 0.45); rosa.position.set(3.2, 1.0, 1.5); scene.add(rosa);
  scene.add(new THREE.HemisphereLight(0x8C9BD8, 0x2A1A26, 0.65));
  const P = {};
  for (const [n, x] of FILA) { P[n] = await pupazzo(n); P[n].g.position.x = x; scene.add(P[n].g); }
  P.biondo.posa({ braccia: { D: { gomito: [0.09, 0.06, 0.03], mano: [0.13, 0.2, 0.05], giro: 0.2 } } });
  P.tu.posa({ braccia: { S: { gomito: [0.05, -0.08, 0.03], mano: [0.11, -0.04, 0.09] } } });
  P.enorme.posa({ braccia: { S: { gomito: [0.0, 0.0, 0.0], mano: [0.0, 0.0, 0.0] }, D: { gomito: [0.0, 0.0, 0.0], mano: [0.0, 0.0, 0.0] } } });
  return { scene, camera: cam, bloom: 0, update(t) {
    G.R.toneMappingExposure = 1.05;
    if (t < 2) {
      const tre = t >= 1; for (const [n, x] of FILA) { P[n].g.visible = true; P[n].g.position.x = x; P[n].g.rotation.y = tre ? 0.55 : 0.0; }
      cam.position.set(0, 0.78, 3.5); cam.lookAt(0, 0.62, 0); cam.fov = 32; cam.updateProjectionMatrix(); return;
    }
    // anteprime del protagonista: 2 di fronte, 3 di tre quarti, 4 primo piano contento, 5 primo piano spaventato
    for (const [n] of FILA) P[n].g.visible = n === 'tu';
    const T = P.tu; T.g.position.x = 0; const k = Math.floor(t);
    T.g.rotation.y = k === 3 ? 0.6 : k === 5 ? -0.25 : 0.12;
    if (k === 5) T.posa({ faccia: { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'ondulata', goccia: true },
                          braccia: { S: { gomito: [0.05, -0.06, 0.06], mano: [0.07, 0.02, 0.1] }, D: { gomito: [0.05, -0.06, 0.06], mano: [0.07, 0.02, 0.1] } } });
    else T.posa({ braccia: { S: { gomito: [0.05, -0.08, 0.03], mano: [0.11, -0.04, 0.09] } } });
    if (k <= 3) { cam.position.set(0, 0.62, 1.75); cam.lookAt(0, 0.5, 0); cam.fov = 30; }
    else { cam.position.set(0.05, 0.78, 0.82); cam.lookAt(0, 0.73, 0); cam.fov = 28; }
    cam.updateProjectionMatrix();
  } };
}
M.film({ fonts: [M.font(60, 800, 'Sub')], samples: 1,
  async init() { await G.initGL({ exposure: 1.0 }); S = await set(); },
  draw(ctx, u, t) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, M.W, M.H); G.renderSet(ctx, S, t, u, {}); },
});
