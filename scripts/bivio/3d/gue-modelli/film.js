// Il catalogo dei modelli del video su Guè (vite-gue/modelli/oggetti_gue.py): ognuno grande 1 m, sei per riga, per controllarli.
import * as M from '../vite-gue/lib/motion.js';
import * as G from '../vite-gue/lib/gl.js';
import { THREE } from '../vite-gue/lib/gl.js';
import { modello } from '../vite-gue/sets/modelli.js';
import { pbr, impostaAmbiente } from '../vite-gue/sets/look.js';
const { W, H, font } = M;
const NOMI = ['microfono_asta', 'microfono', 'cassa', 'campionatore', 'giradischi', 'stereo', 'monitor_spia', 'faro', 'americana', 'tv_vecchia', 'macchina_scrivere', 'monitor_crt',
  'tastiera', 'divano', 'poltrona_tv', 'banco_scuola', 'sedia_scuola', 'canestro', 'scaffale_metallo', 'culla_ospedale', 'vaschetta', 'albero_natale', 'sportiva', 'bottiglia_tequila',
  'bicchierino', 'sedile_teatro', 'omino_giu', 'omino_su', 'dogo_A', 'dogo_B'];
let sc, cam, SP; const G3 = [];
M.film({
  fonts: [font(26, 800, 'Sub')], samples: 1,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaAmbiente(G.ENV);
    sc = new THREE.Scene(); sc.background = new THREE.Color(0x30333A);
    sc.add(new THREE.HemisphereLight(0xEEF2FF, 0x3A3530, 1.0));
    const k = new THREE.DirectionalLight(0xFFF2DC, 2.6); k.position.set(4, 7, 6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 40 }); sc.add(k);
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), pbr('#6A6660', { rough: 0.9 })); pv.rotation.x = -Math.PI / 2; pv.receiveShadow = true; sc.add(pv);
    const box = new THREE.Box3();
    for (const [i, n] of NOMI.entries()) {
      const m = await modello(n, { spessore: 0.006 }); const g = new THREE.Group(); g.add(m); sc.add(g); box.setFromObject(m);
      const dim = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z), sk = 0.9 / dim; g.scale.setScalar(sk);
      const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2, pagina = Math.floor(i / 12), j = i % 12;
      g.position.set((j % 6 - 2.5) * 1.15 - cx * sk + pagina * 40, -box.min.y * sk, -Math.floor(j / 6) * 1.4 - cz * sk); g.rotation.y = 0.5;
      G3.push([g, n, pagina]);
    }
    { const m = await modello('sportiva', { spessore: 0.008 }); m.position.set(120, 0, 0); sc.add(m); SP = m.position; const v = await modello('sportiva_vetri', { spessore: 0 }); v.position.copy(m.position); sc.add(v); }
    for (const [i, n] of ['omino_giu', 'omino_su'].entries()) { const m = await modello(n, { spessore: 0.006 }); m.position.set(121.6 + i * 0.4, 0, 0.3); sc.add(m); }
    cam = G.camera(40, 0.05, 200);
  },
  draw(ctx, u, t) {
    const p = Math.min(3, Math.floor(t)); if (p === 3) { cam.position.set(SP.x + 3.2, 1.3, SP.z + 2.6); cam.lookAt(SP.x, 0.4, SP.z); } else { cam.position.set(p * 40, 2.4, 4.6); cam.lookAt(p * 40, 0.35, -0.8); } cam.aspect = W / H; cam.updateProjectionMatrix();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.R.toneMappingExposure = 0.9;
    G.renderSet(ctx, { scene: sc, camera: cam, bloom: 0.2, bloomThreshold: 1.0, bloomRadius: 0.4, ao: 0.8, update() {} }, t, u, {});
    ctx.textAlign = 'center'; ctx.font = font(26, 800, 'Sub'); ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.fillStyle = '#FFF';
    for (const [g, n, pg] of G3) { if (pg !== p) continue; const v = g.position.clone(); v.y = -0.05; v.project(cam); const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H + 30; ctx.strokeText(n, x, y); ctx.fillText(n, x, y); }
  },
});
