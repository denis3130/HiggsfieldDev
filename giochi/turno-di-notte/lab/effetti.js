// Prova di sangue, fori, bossoli e polvere contro un muro e un pavimento: lab/effetti.html
import * as THREE from '../lib/three/three.module.js';
import { Motore } from '../src/render/motore.js';
import { Effetti } from '../src/effetti/effetti.js';
try {
  const M = new Motore(document.getElementById('c'), { qualita: 'alta' }); M.q.dpr = 1; M.ridimensiona(); const s = M.scena, muro = new THREE.MeshStandardMaterial({ color: 0x8f9a94, roughness: .8 }), pav = new THREE.MeshStandardMaterial({ color: 0x5d625c, roughness: .35 });
  const a = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), muro); a.position.set(0, 1.5, -2); const b = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), pav); b.rotation.x = -Math.PI / 2; a.receiveShadow = b.receiveShadow = true; s.add(a, b, new THREE.HemisphereLight(0x8fa6b8, 0x30302c, .5)); const faro = new THREE.SpotLight(0xfff0dc, 22, 12, .5, .5, 2); faro.position.set(.2, 1.5, 1); faro.target.position.set(0, .9, -2); s.add(faro, faro.target);
  const luci = { faro, irradianza: () => [.16, .19, .21] }, spazio = { raggio(ox, oy, oz, dx, dy, dz, max) { const t = dz < 0 ? (-2 - oz) / dz : Infinity, u = dy < 0 ? -oy / dy : Infinity, m = Math.min(t, u); return m < max ? { t: m, n: t < u ? [0, 0, 1] : [0, 1, 0], materiale: 'intonaco' } : null; } }, e = new Effetti({ motore: M, luci, spazio });
  M.camera.position.set(0, 1.35, .55); M.camera.rotation.set(-.32, 0, 0); window.e = e; window.M = M; window.THREE = THREE;
  window.vicino = (x, y, z, p = 0) => { M.camera.position.set(x, y, z); M.camera.rotation.set(p, 0, 0); faro.angle = .9; faro.intensity = 40; faro.position.set(x + .5, y + .5, z + .7); faro.target.position.set(x, y + p, z - 1); faro.target.updateMatrixWorld(); }; window.gira = (t, dt = 1 / 60) => { for (let i = 0; i < t / dt; i++) e.aggiorna(dt, M.camera); M.camera.updateMatrixWorld(); M.disegna(dt); M.disegna(dt); return 1; }; gira(.1); window.PRONTO = true;
} catch (x) { window.ERRORE = x.stack || String(x); }
