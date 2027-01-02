// Le armi in mano agli altri: assets/armi/mondo.json (strumenti/armi_mondo.py), stesse texture della prima persona e pochi triangoli. Più le vampate dei loro spari.
import * as THREE from '../../lib/three/three.module.js';
import { creaGeometria, creaMateriale, leggiModello } from '../render/modello.js';

const LUCE = { mitra: [2, .6, .7], pompa: [2.3, .45, .7], fucile: [1.9, .6, .75] };   // plastica nera: al buio deve restare leggibile, come in prima persona (src/arma/armi.js)
const FUOCO = { pistola: [.17, .24], mitra: [.15, .20], fucile: [.19, .26], pompa: [.26, .40] };

export class ArmiMondo {
  static async carica(dir, materiale) { const j = await leggiModello(`${dir}mondo.json`), m = await Promise.all(j.materiali.map(d => creaMateriale(d, dir))); return new ArmiMondo(j, m, materiale); }

  constructor(j, mats, materiale) {
    mats = mats.map((m, i) => { const l = LUCE[j.materiali[i].nome]; if (l) { m.color.multiplyScalar(l[0]); m.metalness *= l[1]; m.aoMapIntensity = l[2]; } return materiale?.(m) ?? m; });
    this.pezzi = {}; for (const p of j.pezzi) (this.pezzi[p.n] ??= []).push({ g: creaGeometria(p), m: mats[p.m] }); this.punti = j.punti; this.materiali = mats; this.gruppo = new THREE.Group(); this.gruppo.name = 'vampate'; this.fuochi = []; this.figure = null;
  }

  // Un'arma da mettere in mano a qualcuno: { gruppo, maglie, caricatore, bocca }.
  nuova(id) {
    const gruppo = new THREE.Group(), maglie = []; gruppo.matrixAutoUpdate = false; gruppo.name = `arma_${id}`; const metti = (n, dove) => { for (const { g, m } of this.pezzi[n] ?? []) { const o = new THREE.Mesh(g, m); o.receiveShadow = true; maglie.push(o); dove.add(o); } };
    metti(id, gruppo); let caricatore = null; if (this.pezzi[`${id}_caricatore`]) { caricatore = new THREE.Group(); caricatore.matrixAutoUpdate = false; metti(`${id}_caricatore`, caricatore); gruppo.add(caricatore); }
    return { id, gruppo, maglie, caricatore, bocca: new THREE.Vector3(...(this.punti[id]?.bocca ?? [0, .06, -.2])) };
  }

  // ---- vampate ----  `figure`: i disegni gia' fatti per la prima persona (vista.vampata)
  vampata(p, M, id, forza = 1) {
    if (!this.figure) return; let f = this.fuochi.find(x => x.t > .06); if (!f) { if (this.fuochi.length > 5) return; f = this.fuoco(); this.fuochi.push(f); } const [largo, lungo] = FUOCO[id] ?? FUOCO.pistola, { f: F, l: L } = this.figure, caso = Math.random, k = .85 + .15 * forza; f.t = 0; f.g.visible = true; f.g.matrix.copy(M).setPosition(p);
    const s = largo * k * (.8 + .45 * caso()); f.fronte.material.map = F[caso() * F.length | 0]; f.fronte.scale.set(s, s, 1); f.fronte.rotation.z = caso() * 6.28; f.lati.forEach((l, i) => { const x = lungo * k * (.75 + .5 * caso()); l.material.map = L[caso() * L.length | 0]; l.scale.set(1, x * .55, x); l.rotation.set(0, 0, i * Math.PI / 2 + caso() * .8); });
  }
  fuoco() {
    const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, map: this.figure.f[0] }), q = this.piatto ??= new THREE.PlaneGeometry(1, 1), s = this.lungo ??= new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0).rotateY(Math.PI / 2), g = new THREE.Group(), fronte = new THREE.Mesh(q, mat()), lati = [0, 1].map(() => new THREE.Mesh(s, mat())); g.matrixAutoUpdate = false; g.add(fronte, ...lati); g.traverse(o => { o.frustumCulled = false; o.renderOrder = 5; }); this.gruppo.add(g); return { t: 9, g, fronte, lati };
  }
  avanza(dt) { for (const f of this.fuochi) { if (!f.g.visible) continue; f.t += dt; const v = f.t < .055 ? Math.exp(-f.t * 34) : 0; if (!v) { f.g.visible = false; continue; } for (const m of [f.fronte, ...f.lati]) { const k = m === f.fronte ? 1 : .85; m.material.opacity = v * k; m.material.color.setScalar(5 * v * k); } } }
}
