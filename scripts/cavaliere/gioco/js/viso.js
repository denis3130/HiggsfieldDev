// viso.js: sotto la visiera c'è un uomo vivo. Batte le palpebre, sposta lo sguardo a piccoli scatti (i due occhi girano sempre insieme:
// mai strabico) e quando muore chiude gli occhi. Le palpebre seguono lo sguardo che scende.
import * as THREE from '../tre/three.module.min.js';
import { caso, smorza, limita, liscia } from './util.js';

const RAD = Math.PI / 180, CHIUDE = { S: 28.07 * RAD, D: 28.75 * RAD };      // quanto gira ogni palpebra per chiudersi (lo dice modello/parti/viso.py)
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Viso {
  constructor(o) {
    this.occhi = [o.OcchioS, o.OcchioD].filter(Boolean).map((b) => ({ b, q: b.quaternion.clone() }));
    this.palpebre = [['S', o.PalpebraS], ['D', o.PalpebraD]].filter((x) => x[1]).map(([lato, b]) => ({ b, q: b.quaternion.clone(), chiude: CHIUDE[lato] }));
    this.x = this.y = this.vuoleX = this.vuoleY = 0; this.sguardo = 0.8; this.attesa = caso(1, 3); this.battito = -1; this.chiusi = 0;
  }
  // vuole: 0 occhi aperti, 0.35 assorto accanto alla lanterna, 1 chiusi
  aggiorna(dt, vuole = 0) {
    if (!this.occhi.length || dt <= 0) return;
    if ((this.sguardo -= dt) <= 0) {
      const lontano = caso() < 0.25; this.sguardo = caso(0.7, 3.2); this.vuoleY = caso(-1, 1) * (lontano ? 9 : 3) * RAD; this.vuoleX = (caso(-1, 1) * (lontano ? 3 : 1.3) + vuole * 9) * RAD;
      if (lontano && caso() < 0.5) this.attesa = 0;      // guardando altrove spesso si battono le palpebre
    }
    this.x = smorza(this.x, this.vuoleX, 42, dt); this.y = smorza(this.y, this.vuoleY, 42, dt); this.chiusi = smorza(this.chiusi, vuole, vuole === 1 ? 2.6 : 3.5, dt);
    if (this.battito < 0 && (this.attesa -= dt) <= 0) { this.battito = 0; this.attesa = caso() < 0.16 ? 0.12 : caso(2.2, 6.5); }
    let k = 0; if (this.battito >= 0) { const t = this.battito += dt; k = t < 0.07 ? liscia(t / 0.07) : t < 0.1 ? 1 : 1 - liscia((t - 0.1) / 0.17); if (t > 0.27) this.battito = -1; }
    k = Math.max(k, this.chiusi);
    for (const { b, q } of this.occhi) b.quaternion.copy(q).multiply(_q.setFromEuler(_e.set(this.x, this.y, 0)));
    for (const { b, q, chiude } of this.palpebre) b.quaternion.copy(q).multiply(_q.setFromEuler(_e.set(limita(k * chiude + this.x * 0.7 * (1 - k), -4 * RAD, chiude), 0, 0)));
  }
}
