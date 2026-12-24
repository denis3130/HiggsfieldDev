// La scena d'apertura: il protagonista in punta al molo con i tre Niumon delle prime amicizie, il Grande Guscio che si specchia nel lago e la camera che respira piano
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { creaAnima } from '../motore/anima.js';
import { INIZIALI } from './dati.js';

const V = () => new THREE.Vector3(), GUSCIO = [-174, -622];
export class Apertura {
  constructor(G) { this.G = G; this.a = []; this.t = 0; this.tAnello = 0; this.o = { pos: V(), guarda: V(), fov: 42 }; }
  // chi: 'eroe' o 'eroina', quello della partita salvata
  async pronta(chi) {
    const G = this.G, P = G.mondo.pontile, X = P.x1, verso = (x, z) => Math.atan2(GUSCIO[0] - x, GUSCIO[1] - z);
    const posti = [[chi, X - 1.28, 44.16, verso(X, 44)], [INIZIALI[0], X - 0.62, 44.05, -1.00], [INIZIALI[1], X - 1.98, 43.98, 1.05], [INIZIALI[2], X + 1.25, 40.30, -0.95]];
    await Promise.all(posti.map(async ([id, x, z, g], i) => { const f = new Figura(await caricaModello(id)), an = creaAnima(f), nuota = i === 3; f.mesh.visible = false; G.scena.add(f.mesh); this.a[i] = { id, f, an, x, z, y: nuota ? -0.17 : G.mondo.base(x, z), giro: g, nuota, s: i * 1.7 }; }));
  }
  accendi() { this.on = true; this.t = 0; }
  spegni() { if (!this.on) return; this.on = false; for (const q of this.a) if (q) q.f.mesh.visible = false; }
  aggiorna(dt) {
    if (!this.on) return; this.t += dt; const t = this.t;
    for (const [i, q] of this.a.entries()) {
      if (!q) continue; const { f, an } = q; f.mesh.visible = true; f.pos.set(q.x + (q.nuota ? Math.sin(t * 0.35) * 0.35 : 0), q.y + (q.nuota ? Math.sin(t * 1.5) * 0.035 : 0), q.z + (q.nuota ? Math.cos(t * 0.35) * 0.22 : 0)); f.giro = q.giro + (q.nuota ? Math.sin(t * 0.35 + 1) * 0.35 : 0);
      // ogni tanto si guardano fra loro
      const k = Math.max(0, Math.sin(t * 0.42 + q.s * 2.1) - 0.45) * 1.6, lato = i === 0 ? (Math.sin(t * 0.21) > 0 ? 1 : -1) * 0.75 : i === 1 ? 0.8 : -0.8; an.guardaX = lato * k; an.guardaY = i ? 0.22 * k : -0.22 * k; if (q.nuota) an.vel = 0.5; f.vicina(true); an.aggiorna(dt); f.aggiorna();
    }
    const g = this.a[3]; this.tAnello -= dt; if (g && this.tAnello < 0) { this.tAnello = 1.15; this.G.mondo.acqua.anello(g.f.pos.x, g.f.pos.z); }
  }
  // la camera: vicina e bassa sull'acqua; sullo schermo alto si allontana e mette le figure al centro
  camera(v) {
    const X = this.G.mondo.pontile.x1, t = this.t, alto = this.G.motore.h > this.G.motore.w, a = Math.sin(t * 0.075), b = Math.sin(t * 0.11 + 1), z = Math.exp(-t * 0.35), o = this.o; void v;
    if (alto) { o.pos.set(X + 2.3 + a * 0.5, 2.25 + b * 0.12 + z * 0.8, 52.4 + z * 2.6); o.guarda.set(X - 1.5, 3.05, 36); o.fov = 52; } else { o.pos.set(X - 1.05 + a * 0.55, 1.74 + b * 0.10 + z * 0.7, 49.0 + z * 2.2); o.guarda.set(X - 4.0 + a * 0.15, 2.48, 35.1); o.fov = 42; }
    o.guarda.lerpVectors(o.pos, o.guarda, 0.42); return o;   // stesso sguardo, ma il punto guardato e' vicino alle figure: li' le ombre sono piu' fini
  }
}
