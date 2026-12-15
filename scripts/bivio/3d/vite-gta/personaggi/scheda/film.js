// La scheda dei personaggi del film «Il lato oscuro di GTA» (15/12): tutti inventati, nessuno somiglia a una persona vera. È anche il banco di
// prova del cast: ogni vista (t = 0, 1, 2, …) è descritta in viste.json, così si cambia cosa guardare senza toccare il codice.
//   { "righe": [["hacker", ...], ...], "passo": 0.4, "cam": [x, y, z], "mira": [x, y, z], "fov": 26, "etichette": true, "giro": 0, "posa": {...} }
// I nomi sono quelli di personaggi/cast.js (NOMI): un nome o [base, { colori }]; con "etichette" la scritta sotto è l'ETICHETTE di cast.js.
import * as M from '../vite-gta/lib/motion.js';
import * as G from '../vite-gta/lib/gl.js';
import { THREE } from '../vite-gta/lib/gl.js';
import { pupazzo } from '../vite-gta/sets/pupazzo.js';
import { pbr, T, impostaAmbiente } from '../vite-gta/sets/look.js';
import { NOMI, ETICHETTE as DESCR } from '../vite-gta/personaggi/cast.js';

const { W, H, font } = M;
const VISTE = (await (await fetch('viste.json')).json()).viste;
let scene, cam; const P = {};
function studio() {
  scene = new THREE.Scene(); scene.background = new THREE.Color('#CDB896');
  const pav = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), pbr('#B89A74', { tex: T.legno('#B89A74'), scala: 0.6, mondo: true })); pav.rotation.x = -Math.PI / 2; pav.receiveShadow = true; scene.add(pav);
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), pbr('#E4D3B8', { tex: T.intonaco('#E4D3B8'), scala: 0.5, mondo: true })); fondo.position.set(0, 6, -2.4); fondo.receiveShadow = true; scene.add(fondo);
  const zoc = new THREE.Mesh(new THREE.BoxGeometry(40, 0.12, 0.04), pbr('#8A6A4A')); zoc.position.set(0, 0.06, -2.38); scene.add(zoc);
  scene.add(new THREE.HemisphereLight('#FFEAD2', '#8A6A4A', 1.0));
  const key = new THREE.DirectionalLight('#FFE6C8', 2.4); key.position.set(-3, 6, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -2, near: 0.5, far: 30 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  const rim = new THREE.DirectionalLight('#FFD8B0', 1.2); rim.position.set(4, 3, -5); scene.add(rim);
  const fill = new THREE.DirectionalLight('#DCE6FF', 0.6); fill.position.set(5, 2, 4); scene.add(fill);
  cam = G.camera(30, 0.05, 100);
}
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
let ETI = [], V = null, PANCA = null;
function panca() { PANCA = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.26, 0.5), pbr('#6A4A2E', { tex: T.legno('#6A4A2E'), scala: 0.6, mondo: true })); PANCA.position.set(0, 0.13, 0.05); PANCA.castShadow = true; PANCA.receiveShadow = true; }
function vista(t) {
  for (const p of Object.values(P)) { if (p.g.parent) p.g.parent.remove(p.g); }
  ETI = []; V = VISTE[Math.min(VISTE.length - 1, Math.floor(t))];
  if (PANCA.parent) PANCA.parent.remove(PANCA); if (V.seduti) scene.add(PANCA);
  const righe = V.righe, passo = V.passo || 0.45;
  righe.forEach((riga, r) => riga.forEach((nome, i) => {
    const p = P[nome]; if (!p) throw new Error('manca ' + nome);
    scene.add(p.g); p.g.position.set((i - (riga.length - 1) / 2) * passo, (V.alza || 0) * r, (V.fondo || -0.7) * r); p.g.rotation.y = V.giro || 0;
    if (V.seduti) p.g.position.y = 0.26 - p.S.seduto.fondo;                       // da seduti su una panca alta 0,26 (come H.siede)
    p.posa(V.seduti ? { ...(V.posa || {}), seduto: true } : (V.posa || {}));
    if (V.etichette) ETI.push([p, DESCR[nome] || nome]);
  }));
  cam.position.set(...V.cam); cam.lookAt(...V.mira); cam.fov = V.fov || 26; cam.aspect = W / H; cam.updateProjectionMatrix();
}
M.film({
  fonts: [font(40, 800, 'Sub'), font(30, 700, 'Sub')],
  samples: 1,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaAmbiente(G.ENV); studio(); panca();
    const tutti = new Set(VISTE.flatMap((v) => v.righe.flat()));
    for (const n of tutti) { const d = NOMI[n]; if (!d) throw new Error('non è in NOMI: ' + n); P[n] = Array.isArray(d) ? await pupazzo(d[0], d[1]) : await pupazzo(d); }
  },
  draw(ctx, u, t) {
    vista(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.R.toneMappingExposure = 0.85;
    G.renderSet(ctx, { scene, camera: cam, bloom: 0.2, bloomThreshold: 1.0, bloomRadius: 0.4, ao: 0.8, dof: null, tono: { ombre: '#3A2A20', luci: '#FFF0DC', forza: 0.06, grana: 0.015 }, update() {} }, t, u, {});
    ctx.textAlign = 'center';
    const dimensione = V.testo || 30;
    if (V.titolo) {                                                               // il titolo della pagina della scheda
      ctx.font = font(54, 800, 'Sub'); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(30,18,10,0.9)'; ctx.fillStyle = '#FFFFFF'; ctx.strokeText(V.titolo, W / 2, 120); ctx.fillText(V.titolo, W / 2, 120);
      if (V.sotto) { ctx.font = font(32, 700, 'Sub'); ctx.fillStyle = '#FFD24A'; ctx.lineWidth = 6; ctx.strokeText(V.sotto, W / 2, 172); ctx.fillText(V.sotto, W / 2, 172); }
    }
    for (const [p, a] of ETI) {
      p.g.updateMatrixWorld(true); const [x, y0] = schermo(p.g.localToWorld(new THREE.Vector3(0, -0.02, 0.15)));
      const righe = String(a).split('|');
      righe.forEach((s, k) => {
        ctx.font = font(k ? Math.round(dimensione * 0.78) : dimensione, k ? 700 : 800, 'Sub'); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(30,18,10,0.9)'; ctx.fillStyle = k ? '#FFD24A' : '#FFFFFF';
        const y = y0 + 40 + k * (dimensione * 0.95); ctx.strokeText(s, x, y); ctx.fillText(s, x, y);
      });
    }
  },
});
