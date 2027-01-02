// La mano sinistra di chi gioca sulla sbarra della barella. Sta nel mondo vero, non nella scena dell'arma: la sbarra la copre dove deve e la luce è quella della stanza. Si vede abbassando lo sguardo.
// `k` (0-1): quanto è sulla sbarra; la Vista toglie la sinistra dalla pistola della stessa misura.
import * as THREE from '../../lib/three/three.module.js';
import { Braccio, PosaDita } from '../arma/braccia.js';
import { liscio, limita, mescolaMatrici, smorza } from '../arma/curve.js';
import { matrice } from '../arma/vista.js';
import { quota } from '../mondo/quota.js';
import { MANIGLIA } from './vivi.js';

const V = () => new THREE.Vector3(), M = () => new THREE.Matrix4(), _m = M(), _g = M(), _v = V(), _a = V(), angolo = a => Math.atan2(Math.sin(a), Math.cos(a));

export class ManoBarella {
  constructor(vista, luci) {
    this.vista = vista; this.braccio = new Braccio(vista.B.dati, vista.B.mondo.map(m => luci.mobile(m)), true); this.gruppo = this.braccio.gruppo; this.gruppo.name = 'mano sulla barella'; this.gruppo.visible = false; this.dita = new PosaDita(); this.S = M(); this.R = M(); this.k = 0; this.psi = 0;
    for (const o of this.braccio.pezzi) o.castShadow = false; this.manica = new THREE.Mesh(manica(), luci.mobile(new THREE.MeshStandardMaterial({ color: 0x25303f, roughness: .92, metalness: 0, side: THREE.DoubleSide, vertexColors: true }))); this.manica.matrixAutoUpdate = false; this.manica.frustumCulled = false; this.gruppo.add(this.manica);
  }
  azzera() { this.k = 0; this.gruppo.visible = false; this.vista.sbarra = 0; }

  aggiorna(dt, P, cam) {
    const io = P.io, t = io.tiene, g = io.giocatore, su = io.stato === 'vivo' && t && t.k > .55 && io.armi.stato !== 'ricarica' && io.armi.stato !== 'coltello'; this.k = smorza(this.k, su ? 1 : 0, su ? 9 : 14, dt); if (this.k < .004) this.k = 0; if (this.k > .996) this.k = 1; this.vista.sbarra = this.k;
    if (t) { const b = t.barella; this.b = b; this.psi = b.giro + (t.posto === 'dietro' ? Math.PI : 0); this.z = t.posto === 'dietro' ? MANIGLIA.dietro : MANIGLIA.davanti; } const b = this.b; if (!b || !this.k) { this.gruppo.visible = false; return; }
    // chi tira ha la sbarra dietro la schiena: la mano si vede solo se si gira verso la barella
    const gira = angolo(g.yaw - this.psi), psi = this.psi; if (Math.abs(gira) > 2.1) { this.gruppo.visible = false; return; } this.gruppo.visible = true; const k = liscio(this.k), W = this.vista, q = b.quota ?? quota(b.z);
    // la sbarra: origine al centro dell'impugnatura di sinistra, -z = verso la barella
    const s = Math.sin(b.giro), c = Math.cos(b.giro), x = this.z < 0 ? MANIGLIA.x : -MANIGLIA.x; _g.makeRotationY(psi).setPosition(b.x + x * c + this.z * s, q + MANIGLIA.y, b.z - x * s + this.z * c); this.S.multiplyMatrices(_g, W.mani.barella_s);
    // prima di prenderla la mano arriva da sotto, aperta
    const corpo = psi + limita(gira, -1.2, 1.2) * .35, B = this.braccio; _m.makeRotationY(corpo).setPosition(cam.position.x, g.y + g.altezza + quota(g.z), cam.position.z); matrice([-.25, -.86, -.06], [.5, -.1, .1], this.R).premultiply(_m);
    mescolaMatrici(this.R, this.S, k, this.S, _v.set(0, .05, 0)); this.dita.mescola(W.dita.riposo_s || W.dita.barella_s, W.dita.barella_s, limita((k - .55) / .45, 0, 1)); B.spalla.set(-.205, -.27, .09).applyMatrix4(_m); B.verso.set(-.62, -1, .45).transformDirection(_m); B.posa(this.S, this.dita); this.manica.matrix.copy(B.ossa[B.indice.spalla].matrixWorld);
  }
}

// La manica corta della divisa, attorno all'osso della spalla (Y verso il gomito): larga, con le pieghe e l'orlo rivoltato. Copre il punto dove finisce il modello del braccio.
function manica() {
  const G = 44, Y = [-.18, -.14, -.10, -.065, -.03, .000, .025, .048, .068, .084, .096, .104, .109, .1115, .1105, .102, .088], n = Y.length, P = [], C = [], I = [], onda = (a, y) => .0042 * Math.sin(3 * a + 21 * y + 1.3) + .0030 * Math.sin(5 * a - 34 * y) + .0017 * Math.sin(9 * a + 62 * y + .7);
  for (let k = 0; k < n; k++) for (let i = 0; i <= G; i++) {
    const a = i / G * Math.PI * 2, y = Y[k], dentro = k > 13, orlo = k > 9 && k <= 13, su = limita((-.04 - y) / .14, 0, 1), rx = .061 + .016 * su + (orlo ? .0016 : 0) - (dentro ? .0045 : 0), rz = .068 + .016 * su + (orlo ? .0016 : 0) - (dentro ? .0045 : 0), w = onda(i === G ? 0 : a, y) * (1 - .55 * (orlo || dentro));
    P.push(-.004 + Math.cos(a) * (rx + w), y + .004 * Math.sin(a * 2 + 1) * (k > 8), -.002 + Math.sin(a) * (rz + w)); const l = (dentro ? .35 : 1) * (.82 + 26 * w + (orlo ? .10 : 0)) * (k === 10 ? .62 : 1); C.push(l, l, l); if (k && i) { const q = k * (G + 1) + i; I.push(q - G - 2, q - G - 1, q - 1, q - 1, q - G - 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
