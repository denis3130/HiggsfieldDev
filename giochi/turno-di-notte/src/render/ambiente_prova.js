// Luci del laboratorio: servono a guardare i modelli prima che esista l'ospedale. «notte» imita il pronto soccorso, «studio» una luce da fotografo.
import * as THREE from '../../lib/three/three.module.js';

export function ambienteProva(renderer, tipo = 'notte') {
  const s = new THREE.Scene(), luce = (w, h, x, y, z, rx, ry, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); };
  const muro = (c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.BackSide })); m.position.y = 1.2; s.add(m); };
  if (tipo === 'studio') { muro([.12, .13, .15]); luce(4, 3, -3, 3.4, 3, -.9, -.6, [1, .97, .92], 7); luce(2, 4, 4.6, 1.5, 0, 0, -1.57, [.75, .87, 1], 3); luce(3, 1, 0, 3.6, -4, .8, 0, [1, 1, 1], 5); }
  else { muro([.012, .015, .017]); const p = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.03, .034, .034) })); p.rotation.x = -Math.PI / 2; p.position.y = -1.5; s.add(p);
    luce(1.2, .6, -1.5, 2.6, -1.6, Math.PI / 2, 0, [.86, .97, 1], 13); luce(1.2, .6, 2.6, 2.6, 2.2, Math.PI / 2, 0, [.86, .97, 1], 9); luce(.5, .22, 4.8, 1.6, -3, 0, -1.2, [.1, 1, .42], 4); luce(1.4, 1.2, -5.6, .9, 1, 0, 1.57, [.32, .46, .8], .55); }
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02, .05, 40).texture; g.dispose(); return t;
}

export function luciProva(scena, tipo = 'notte') {
  const g = new THREE.Group(), l = (c, k, x, y, z, ombra) => { const d = new THREE.DirectionalLight(c, k); d.position.set(x, y, z); if (ombra) { d.castShadow = true; d.shadow.mapSize.set(1024, 1024); const c = d.shadow.camera; c.left = c.bottom = -1.6; c.right = c.top = 1.6; c.near = .1; c.far = 12; d.shadow.bias = -.0004; d.shadow.normalBias = .01; } g.add(d, d.target); };
  if (tipo === 'studio') { l(0xfff4e6, 2.2, -2, 3, 2.4, true); l(0xbfd8ff, .9, 3, 1.2, -1); } else { l(0xdcf2ff, 1.5, -1, 3, -.9, true); l(0xdcf2ff, .5, 1.8, 2.6, 1.6); l(0x2cff84, .12, 3, 1, -2); }
  scena.add(g); return g;
}
