// lab/modello.html?m=../assets/armi/pistola.json,altro.json&viste=4&luce=notte|studio&centro=x,y,z&raggio=.2&dir=1,.4,1;0,1,0&aspetto=tutto|normali|grezzo
import * as THREE from '../lib/three/three.module.js';
import { Motore } from '../src/render/motore.js';
import { caricaModello } from '../src/render/modello.js';
import { ambienteProva, luciProva } from '../src/render/ambiente_prova.js';
const q = new URLSearchParams(location.search), n3 = s => s.split(',').map(Number);
try {
  const M = new Motore(document.getElementById('c'), { qualita: q.get('qualita') || 'alta' }), luce = q.get('luce') || 'notte'; M.q.dpr = 1;
  M.scena.environment = ambienteProva(M.renderer, luce); M.scena.environmentIntensity = +(q.get('amb') || 1); M.scena.background = new THREE.Color(...(luce === 'studio' ? [.05, .055, .065] : [.006, .008, .01])); luciProva(M.scena, luce);
  const g = new THREE.Group(); M.scena.add(g); const mod = [];
  for (const u of q.get('m').split(',')) { const m = await caricaModello(u); mod.push(m); g.add(m.gruppo); m.gruppo.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (q.get('aspetto') === 'normali') o.material = new THREE.MeshNormalMaterial(); if (q.get('aspetto') === 'grezzo') o.material = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: .6 }); } }); }
  g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g), c = new THREE.Vector3(), s = new THREE.Vector3(); box.getCenter(c); box.getSize(s); if (q.get('centro')) c.fromArray(n3(q.get('centro'))); const R = +(q.get('raggio') || s.length() / 2);
  const D = (q.get('dir') || '1,.45,1;-1,.3,.6;0,.2,1;.3,1,.2').split(';').map(n3).slice(0, +(q.get('viste') || 4)), n = D.length, col = n > 1 ? Math.ceil(Math.sqrt(n)) : 1, rig = Math.ceil(n / col), W = innerWidth, H = innerHeight, w = Math.floor(W / col), h = Math.floor(H / rig);
  document.getElementById('c').style.cssText = `position:absolute;width:${w}px;height:${h}px`; M.ridimensiona(w, h, 1); M.camera.fov = +(q.get('fov') || 32); M.camera.near = .005; M.camera.updateProjectionMatrix(); M.post.finale.u.esposizione.value = +(q.get('esp') || 1.6); M.post.finale.u.vignetta.value = 0;
  const foglio = document.createElement('canvas'); foglio.width = W; foglio.height = H; foglio.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%'; const x = foglio.getContext('2d');
  const dist = R / Math.sin(Math.min(M.camera.fov, 2 * Math.atan(Math.tan(M.camera.fov * Math.PI / 360) * M.camera.aspect) * 180 / Math.PI) * Math.PI / 360) * 1.02;
  D.forEach((d, i) => { const v = new THREE.Vector3(...d).normalize(); M.camera.position.copy(c).addScaledVector(v, dist); M.camera.up.set(0, Math.abs(v.y) > .98 ? 0 : 1, Math.abs(v.y) > .98 ? -1 : 0); M.camera.lookAt(c); M.camera.updateMatrixWorld(); M.disegna(1 / 60, { arma: false }); x.drawImage(M.canvas, (i % col) * w, Math.floor(i / col) * h); });
  document.body.appendChild(foglio); window.MODELLI = mod; window.INFO = { misura: s.toArray(), centro: c.toArray(), tri: mod.flatMap(m => m.dati.pezzi).reduce((a, p) => a + p.t, 0) }; console.debug(JSON.stringify(window.INFO)); window.PRONTO = true;
} catch (e) { window.ERRORE = e.stack || String(e); }
