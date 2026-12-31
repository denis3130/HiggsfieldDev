// La luce dell'ospedale da un punto fisso, uguale a strumenti/luce/vista.py:
// lab/luce.html?x=0&z=5&yaw=0&pitch=0&y=1.65&fov=74&corrente=1&torcia=0&t=0&qualita=alta&dir=../assets/mondo/&mobili=1&solo=luce&zombie=1&gira=1
// t: secondi di sfarfallio passati (0 = tubi tutti accesi). solo=luce: superfici bianche. zombie=1: una figura che cammina, per ombre e sonde.
// foglio=x,z,yaw,pitch[,y];… piu' viste in un foglio solo (col colonne, larghe lato).
// gira=1: ci si muove (WASD, trascina per guardare, C corrente, T torcia, clic = sparo).
import * as THREE from '../lib/three/three.module.js';
import { Motore } from '../src/render/motore.js';
import { Luci } from '../src/render/luci.js';

const q = new URLSearchParams(location.search), n = (k, v) => +(q.get(k) ?? v), rad = Math.PI / 180;

function figura(luci) {  // corpo di prova fatto di capsule, con le sue ombre morbide
  const g = new THREE.Group(), corpo = [[-.09, .08, 0, -.1, .85, 0, .075], [.13, .08, .1, .09, .85, 0, .075], [0, .95, 0, 0, 1.4, 0, .17], [0, 1.62, 0, 0, 1.68, 0, .11], [-.24, 1.38, 0, -.3, .85, -.12, .05], [.24, 1.38, 0, .28, 1.05, -.34, .05]], m = luci.mobile(new THREE.MeshStandardMaterial({ color: 0x9a8f86, roughness: .75 }));
  for (const [a, b, c, d, e, f, r] of corpo) { const A = new THREE.Vector3(a, b, c), B = new THREE.Vector3(d, e, f), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 8, 20), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); o.castShadow = o.receiveShadow = true; g.add(o); }
  return { g, corpi: () => corpo.map(([a, b, c, d, e, f, r]) => { const A = g.localToWorld(new THREE.Vector3(a, b, c)), B = g.localToWorld(new THREE.Vector3(d, e, f)); return [...A.toArray(), ...B.toArray(), r]; }) };
}

try {
  const M = new Motore(document.getElementById('c'), { qualita: q.get('qualita') || 'alta' }), cam = M.camera, occhio = { yaw: n('yaw', 0) * rad, pitch: n('pitch', 0) * rad }; if (!n('gira', 0)) M.q.dpr = 1; M.ridimensiona();
  const luci = await Luci.carica(q.get('dir') || '../assets/mondo/', M), mondo = await luci.costruisci(); M.scena.add(mondo.gruppo);
  if (q.get('mobili') === '0') for (const o of Object.values(mondo.mobili).flat()) o.visible = false;
  if (q.get('solo') === 'luce') mondo.gruppo.traverse(({ material: m }) => { if (!m?.color) return; m.map = m.aoMap = null; m.color.setRGB(.5, .5, .5); m.vertexColors = false; if (m.defines) delete m.defines.L_TINTE; m.needsUpdate = true; });
  M.aggiornaCampo(n('fov', 74)); cam.position.set(n('x', 0), n('y', 1.65), n('z', 5)); cam.rotation.set(occhio.pitch, occhio.yaw, 0, 'YXZ'); luci.corrente(n('corrente', 1) > 0, { subito: true }); luci.torcia(n('torcia', 0) > 0);
  if (n('zombie', 0)) { const f = figura(luci); M.scena.add(f.g); f.g.position.set(n('zx', cam.position.x - Math.sin(occhio.yaw) * 2.6), 0, n('zz', cam.position.z - Math.cos(occhio.yaw) * 2.6)); f.g.rotation.y = occhio.yaw + Math.PI; f.g.updateMatrixWorld(true); luci.corpi(f.corpi()); }
  const passo = dt => { luci.aggiorna(dt, cam); mondo.mostra(cam); };
  if (n('t', 0) > 0) for (let i = 0; i < n('t', 0) * 60; i++) luci.aggiorna(1 / 60, cam);
  passo(1 / 60); passo(1 / 60); M.disegna(1 / 60); M.disegna(1 / 60); window.INFO = { ...M.renderer.info.render, geometrie: M.renderer.info.memory.geometries, texture: M.renderer.info.memory.textures, stanze: [...mondo.visibili], programmi: M.renderer.info.programs.length };
  if (q.get('foglio')) {
    const L = q.get('foglio').split(';'), col = n('col', 2), w = n('lato', 640), h = Math.round(w * 9 / 16), f = document.createElement('canvas'), g = f.getContext('2d'); f.width = w * col; f.height = h * Math.ceil(L.length / col); f.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; document.body.append(f); M.ridimensiona(w, h, 1); INFO.viste = [];
    L.forEach((v, i) => {
      const [x, z, yaw, pitch, y = 1.65] = v.split(',').map(Number); cam.position.set(x, y, z); cam.rotation.set(pitch * rad, yaw * rad, 0, 'YXZ'); luci.verso = null; passo(1 / 60); M.disegna(1 / 60); g.drawImage(M.canvas, i % col * w, Math.floor(i / col) * h, w, h);
      INFO.viste.push([M.renderer.info.render.calls, M.renderer.info.render.triangles, [...mondo.visibili].join(' ')]);
    });
  }
  // colori lineari dell'ultima immagine, prima della resa: Float16 RGBA in base64, righe dal basso
  window.LINEARE = () => { const a = new Uint16Array(M.W * M.H * 4); M.renderer.readRenderTargetPixels(M.rtScena, 0, 0, M.W, M.H, a); const b = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < b.length; i += 32766) s += btoa(String.fromCharCode(...b.subarray(i, i + 32766))); return JSON.stringify({ w: M.W, h: M.H, b: s }); };
  Object.assign(window, { M, luci, mondo }); window.PRONTO = true;
  if (n('gira', 0)) {
    const tasti = new Set(); addEventListener('resize', () => M.ridimensiona()); addEventListener('keyup', e => tasti.delete(e.code));
    addEventListener('keydown', e => { tasti.add(e.code); if (e.code === 'KeyC') luci.corrente(!luci.attiva); if (e.code === 'KeyT') luci.torcia(!luci.accesa); });
    M.canvas.addEventListener('pointermove', e => { if (e.buttons) { occhio.yaw += e.movementX * .004; occhio.pitch = Math.max(-1.5, Math.min(1.5, occhio.pitch + e.movementY * .004)); } }); M.canvas.addEventListener('click', () => luci.vampata(cam.localToWorld(new THREE.Vector3(.1, -.12, -.6)), 1));
    let prima = performance.now(); const giro = ora => { const dt = Math.min(.05, (ora - prima) / 1000), v = 2.6 * dt, a = (tasti.has('KeyW') || tasti.has('ArrowUp')) - (tasti.has('KeyS') || tasti.has('ArrowDown')), l = (tasti.has('KeyD') || tasti.has('ArrowRight')) - (tasti.has('KeyA') || tasti.has('ArrowLeft')); prima = ora;
      cam.position.x += (-Math.sin(occhio.yaw) * a + Math.cos(occhio.yaw) * l) * v; cam.position.z += (-Math.cos(occhio.yaw) * a - Math.sin(occhio.yaw) * l) * v; cam.rotation.set(occhio.pitch, occhio.yaw, 0, 'YXZ'); passo(dt); M.disegna(dt); requestAnimationFrame(giro); };
    requestAnimationFrame(giro);
  }
} catch (e) { window.ERRORE = e.stack || String(e); }
