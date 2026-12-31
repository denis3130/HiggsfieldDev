// Vampata di bocca: nucleo bianco, lingue di fuoco irregolari, alone; dura due o tre fotogrammi. Le figure si disegnano una volta sola su tela.
import * as THREE from '../../lib/three/three.module.js';
const F = () => Math.random();
function tela(lato, disegna) { const c = document.createElement('canvas'); c.width = c.height = lato; disegna(c.getContext('2d'), lato); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; return t; }
function stella(x, n) { // fronte: raggi diseguali, vista da dietro
  const c = n / 2; x.globalCompositeOperation = 'lighter'; x.translate(c, c); const raggi = 5 + Math.floor(F() * 3), g0 = F() * 6.28;
  for (let k = 0; k < raggi * 3; k++) { const a = g0 + (k % raggi) / raggi * 6.283 + (F() - .5) * .5, L = c * (.35 + .62 * F()) * (k < raggi ? 1 : .6), w = c * (.05 + .09 * F()); x.save(); x.rotate(a); x.scale(1, w / L); const g = x.createRadialGradient(L * .42, 0, 0, L * .42, 0, L * .56); g.addColorStop(0, 'rgba(255,214,150,.62)'); g.addColorStop(.35, 'rgba(255,150,60,.34)'); g.addColorStop(1, 'rgba(190,50,8,0)'); x.fillStyle = g; x.beginPath(); x.arc(L * .42, 0, L * .56, 0, 7); x.fill(); x.restore(); }
  for (let k = 0; k < 46; k++) { const a = F() * 6.283, r = c * (.1 + .78 * F() * F()), s = .6 + 1.6 * F(); x.fillStyle = `rgba(255,${170 + 60 * F() | 0},110,${.35 + .5 * F()})`; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, 7); x.fill(); }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, c * .34); g.addColorStop(0, 'rgba(255,255,246,1)'); g.addColorStop(.35, 'rgba(255,236,190,.85)'); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, c * .34, 0, 7); x.fill();
}
function lingua(x, n) { // di lato: fiamma allungata lungo la canna (da sinistra a destra)
  x.globalCompositeOperation = 'lighter'; const c = n / 2;
  for (let k = 0; k < 26; k++) { const L = n * (.25 + .62 * F()), w = n * (.04 + .10 * F()) * (1 - .4 * L / n), dy = (F() - .5) * n * .10; x.save(); x.translate(0, c + dy); x.scale(1, w / L); const g = x.createRadialGradient(L * .40, 0, 0, L * .46, 0, L * .5); g.addColorStop(0, 'rgba(255,226,170,.40)'); g.addColorStop(.4, 'rgba(255,150,58,.20)'); g.addColorStop(1, 'rgba(180,44,6,0)'); x.fillStyle = g; x.beginPath(); x.arc(L * .46, 0, L * .5, 0, 7); x.fill(); x.restore(); }
  const g = x.createRadialGradient(n * .06, c, 0, n * .10, c, n * .22); g.addColorStop(0, 'rgba(255,255,246,1)'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
}
export class Vampata {
  constructor(scena) {
    this.f = Array.from({ length: 4 }, () => tela(256, stella)); this.l = Array.from({ length: 3 }, () => tela(256, lingua)); const mat = t => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    this.gruppo = new THREE.Group(); this.gruppo.matrixAutoUpdate = false; this.gruppo.visible = false; const q = new THREE.PlaneGeometry(1, 1), s = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0).rotateY(Math.PI / 2); // la lingua parte dalla bocca e va verso -z
    this.fronte = new THREE.Mesh(q, mat(this.f[0])); this.lati = [0, 1].map(() => new THREE.Mesh(s, mat(this.l[0]))); this.gruppo.add(this.fronte, ...this.lati); this.gruppo.traverse(o => { o.frustumCulled = false; o.renderOrder = 5; }); scena.add(this.gruppo);
    this.luce = new THREE.PointLight(0xffb066, 0, 3, 2); scena.add(this.luce); this.t = 9; this.k = 1; this.d = { misura: .16, lunga: .22, luce: 3 };
  }
  accendi(d, k = 1) { this.d = d || this.d; this.t = 0; this.k = k; const m = this.d.misura * (.8 + .45 * F()); this.fronte.material.map = this.f[F() * 4 | 0]; this.fronte.scale.set(m, m, 1); this.fronte.rotation.z = F() * 6.28; this.lati.forEach((l, i) => { const L = this.d.lunga * (.75 + .5 * F()); l.material.map = this.l[F() * 3 | 0]; l.scale.set(1, L * .55, L); l.rotation.set(0, 0, i * Math.PI / 2 + F() * .8); }); }
  avanza(dt) { this.t += dt; }
  posa(p, G) {
    const t = this.t, on = t < .055; this.gruppo.visible = on; const f = on ? Math.exp(-t * 34) : 0; this.luce.intensity = this.d.luce * f * this.k; this.luce.position.copy(p); if (!on) return;
    this.gruppo.matrix.copy(G).setPosition(p); this.fronte.material.opacity = f; this.fronte.position.z = -.012; for (const l of this.lati) l.material.opacity = f * .9; const v = 6 * f; this.fronte.material.color.setRGB(v, v, v); for (const l of this.lati) l.material.color.setRGB(v * .8, v * .8, v * .8);
  }
}
