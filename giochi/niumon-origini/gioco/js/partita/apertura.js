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
    const posti = [[chi, X - 1.28, 44.16, verso(X, 44)], [INIZIALI[0], X - 0.62, 44.05, -1.00], [INIZIALI[1], X - 1.98, 43.98, 1.05], [INIZIALI[2], X + 0.42, 40.30, -0.75]];
    await Promise.all(posti.map(async ([id, x, z, g], i) => { const f = new Figura(await caricaModello(id)), an = creaAnima(f), nuota = i === 3; f.mesh.visible = false; G.scena.add(f.mesh); this.a[i] = { id, f, an, x, z, y: nuota ? -0.17 : G.mondo.base(x, z), giro: g, nuota, s: i * 1.7, alto: nuota ? { x: X - 2.92, z: 44.22, y: G.mondo.base(X - 2.92, 44.22), giro: 0.62 } : null }; }));   // sullo schermo alto anche il terzo sta sul molo: in acqua non ci starebbe
  }
  // se nel frattempo si gioca con l'altro protagonista, sul molo c'e' lui
  async cambia(chi) { const q = this.a[0]; if (!q || q.id === chi) return; const f = new Figura(await caricaModello(chi)); this.G.scena.remove(q.f.mesh); f.mesh.visible = false; this.G.scena.add(f.mesh); q.id = chi; q.f = f; q.an = creaAnima(f); }
  accendi() { this.on = true; this.t = 0; }
  spegni() { if (!this.on) return; this.on = false; for (const q of this.a) if (q) q.f.mesh.visible = false; }
  aggiorna(dt) {
    if (!this.on) return; this.t += dt; const t = this.t, alto = this.G.motore.h > this.G.motore.w;
    for (const [i, q] of this.a.entries()) {
      if (!q) continue; const { f, an } = q, P = alto && q.alto ? q.alto : q, nu = q.nuota && P === q; f.mesh.visible = true; f.pos.set(P.x + (nu ? Math.sin(t * 0.35) * 0.35 : 0), P.y + (nu ? Math.sin(t * 1.5) * 0.035 : 0), P.z + (nu ? Math.cos(t * 0.35) * 0.22 : 0)); f.giro = P.giro + (nu ? Math.sin(t * 0.35 + 1) * 0.35 : 0);
      // ogni tanto si guardano fra loro
      const k = Math.max(0, Math.sin(t * 0.42 + q.s * 2.1) - 0.45) * 1.6, lato = i === 0 ? (Math.sin(t * 0.21) > 0 ? 1 : -1) * 0.75 : i === 1 ? 0.8 : -0.8; an.guardaX = lato * k; an.guardaY = i ? 0.22 * k : -0.22 * k; an.vel = nu ? 0.5 : 0; f.vicina(true); an.aggiorna(dt); f.aggiorna();
    }
    const g = this.a[3]; this.tAnello -= dt; if (g && !alto && this.tAnello < 0) { this.tAnello = 1.15; this.G.mondo.acqua.anello(g.f.pos.x, g.f.pos.z); }
  }
  // la camera: vicina e bassa sull'acqua; sullo schermo alto si allontana e mette le figure al centro
  camera(v) {
    const X = this.G.mondo.pontile.x1, t = this.t, alto = this.G.motore.h > this.G.motore.w, a = Math.sin(t * 0.075), b = Math.sin(t * 0.11 + 1), z = Math.exp(-t * 0.35), o = this.o; void v;
    if (alto) { o.pos.set(X - 0.35 + a * 0.35, 1.78 + b * 0.08 + z * 0.7, 49.5 + z * 2.4); o.guarda.set(X - 4.75, 2.25, 36); o.fov = 56; } else { o.pos.set(X - 0.2 + a * 0.45, 1.74 + b * 0.10 + z * 0.7, 49.0 + z * 2.2); o.guarda.set(X - 5.6 + a * 0.15, 2.48, 35.1); o.fov = 42; }
    o.guarda.lerpVectors(o.pos, o.guarda, 0.42); return o;   // stesso sguardo, ma il punto guardato e' vicino alle figure: li' le ombre sono piu' fini
  }
}
