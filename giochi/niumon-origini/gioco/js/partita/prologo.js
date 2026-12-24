// Il prologo di una partita nuova, tre riprese: rasoterra sul lago all'alba dietro uno stormo, le lepri che corrono nell'erba alta, la gru che scende sul campo.
// Un tocco o un tasto lo salta.
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { creaAnima } from '../motore/anima.js';
import { U } from '../motore/comune.js';
import { F } from '../motore/effetti.js';
import { altezza } from '../mondo/mappa.js';
import { lim, mix } from './tempo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dolce = (k) => k * k * k * (k * (6 * k - 15) + 10), LAGO = 4.1, PRATO = 6.2, FINE = 8.5, dir = V(-0.353, 0, -0.936);
export class Prologo {
  constructor(G) { this.G = G; this.a = null; }
  // le comparse: si caricano mentre si guarda il titolo
  pronto() { return this.carica ||= Promise.all(['gocciolo', 'gocciolo', 'orecchiotto', 'orecchiotto', 'piumotto'].map(async (id) => { const f = new Figura(await caricaModello(id)); f.mesh.visible = false; f.u.uDissolvi.value = 0; return { id, f, an: creaAnima(f), p: V() }; })).then((a) => { this.a = a; }).catch(() => { this.a = []; }); }
  butta() { for (const q of this.a || []) q.f.butta(); this.a = null; this.carica = null; this.G.mondo.uccelli.manda(null); }
  _metti(q, x, y, z, giro, dt, vel, inclina = 0) { const { f, an } = q; f.mesh.visible = true; f.pos.set(x, y, z); f.giro = giro; f.inclina = inclina; an.vel = vel; f.vicina(true); an.aggiorna(dt); f.aggiorna(); }
  // dove sta la camera al tempo t
  _lago(t, P, G_) { const k = lim(t / LAGO), alto = this.G.vista.asp < 1; P.set(mix(126, 106, k) + Math.sin(t * 0.8) * 0.2, 0.92 + 5.4 * k * k * (1.55 - 0.55 * k), mix(80, 27, k)); G_.set(P.x - 17.5, P.y + mix(2.1, 0.75, k) + (alto ? 1.2 : 0), P.z - 46.9); return alto ? 60 : 47; }
  _prato(t, P, G_) { const k = lim((t - LAGO) / (PRATO - LAGO)); P.set(mix(-16.6, -14.6, k), 0, mix(76.5, 86.5, k)); P.y = altezza(P.x, P.z) + mix(0.95, 1.45, k); G_.set(mix(-13.4, -10.2, k), 0, P.z + 13); G_.y = altezza(G_.x, G_.z) + 1.0; return 52; }
  _campo(t, P, G_, fermo) { const k = dolce(lim((t - PRATO) / (FINE - PRATO))); P.set(mix(8.5, fermo.pos.x, k), mix(fermo.pos.y + 6.4, fermo.pos.y, k), mix(115.5, fermo.pos.z, k)); G_.set(mix(-0.5, fermo.guarda.x, k), mix(fermo.guarda.y + 2.4, fermo.guarda.y, k), mix(141, fermo.guarda.z, k)); return mix(50, fermo.fov, k); }
  // il lago: due Goccioli saltano fuori dall'acqua come delfini, lo stormo ci supera
  _comparseLago(t, dt) {
    const G = this.G; [[0, 1.55, 3.1, 8.5, 1.55], [1, 1.95, 4.9, 10.0, 1.15]].forEach(([i, t0, lat, av, h]) => { const q = this.a[i]; if (!q) return; const k = (t - t0) / 0.95; if (k < 0 || k > 1) { q.f.mesh.visible = false; if (k > 1 && q.su) { q.su = false; this._tuffo(q.p.x, q.p.z); } return; }
      const c = mix(126, 106, 0.56), z = mix(80, 27, 0.56), g = Math.atan2(dir.x, dir.z) - 0.28, x = c + dir.x * av + dir.z * lat + Math.sin(g) * 4.4 * k, zz = z + dir.z * av - dir.x * lat + Math.cos(g) * 4.4 * k; if (!q.su) { q.su = true; this._tuffo(x, zz); } q.p.set(x, 0, zz); this._metti(q, x, -0.55 + (h + 0.55) * 4 * k * (1 - k), zz, g, dt, 3, mix(-0.85, 0.95, k)); if (Math.random() < dt * 60) G.fx.scoppio(x, 0.2 + h * 4 * k * (1 - k) * 0.8, zz, 1, { f: F.goccia, c1: '#8cd0f4', c2: '#f4feff', v: 0.6, su: 0.3, g: 9, da: 0.09, a: 0.04, vita: 0.6 }); });
  }
  _tuffo(x, z) { const G = this.G; G.mondo.acqua.anello(x, z); G.fx.scoppio(x, 0.06, z, 20, { f: F.goccia, c1: '#5cb4ec', c2: '#f4feff', v: 1.9, su: 3.2, g: 11, da: 0.17, a: 0.07, vita: 0.8, sp: 0.25 }); G.audio.passo('acqua', 1.3); }
  // il prato: lepri e un Piumotto corrono davanti alla camera e aprono l'erba
  _comparsePrato(t, dt, P) {
    const s = t - LAGO, g = 0.21; [[2, 3.3, -0.95, 1.15, 0], [3, 5.6, 0.95, 1.35, 1.7], [4, 4.7, -2.45, 1.25, 3.1]].forEach(([i, av, lat, v, f], n) => { const q = this.a[i]; if (!q) return; const d = av + v * s, ca = Math.cos(g), sa = Math.sin(g), l = lat + Math.sin(s * 2.1 + f) * 0.35, x = P.x + sa * d + ca * l, z = P.z + ca * d - sa * l; this._metti(q, x, altezza(x, z), z, g + Math.cos(s * 2.1 + f) * 0.10, dt, 5 + v); U.uSpinte.value[2 + n].set(x, q.f.pos.y, z, 0.85); if (Math.random() < dt * 9) this.G.fx.foglie({ x, y: q.f.pos.y + 0.2, z }, 1, { v: 1.2, su: 1.8, s: 0.09 }); });
  }
  // gira tutto; fermo: l'inquadratura con cui comincia il dialogo
  async gira(fermo) {
    const G = this.G, E = G.eroe, s = G.s, ora = s.ora, P = V(), D = V(); await this.pronto(); for (const q of this.a) G.scena.add(q.f.mesh); let t = 0, via = false, scena = -1; const salta = (e) => { if (t > 0.8 && !(e.type === 'keydown' && e.repeat)) via = true; }; addEventListener('pointerdown', salta); addEventListener('keydown', salta);
    const cambia = (n) => { scena = n; G.motore.taglio = true; for (const q of this.a) q.f.mesh.visible = false; s.ora = n === 0 ? 6.75 : n === 1 ? 7.5 : ora; if (n === 0) G.mondo.uccelli.manda({ x: 126 - dir.x * 1 - dir.z * 5.4, y: 2.6, z: 80 - dir.z * 1 + dir.x * 5.4, dx: dir.x, dz: dir.z, v: 20, su: 1.55, passo: 1.12 }); if (n === 2) G.mondo.uccelli.manda(null); };
    G.vista.inquadra((dt) => { t += dt; const n = t < LAGO ? 0 : t < PRATO ? 1 : 2; if (n !== scena) cambia(n); const fov = n === 0 ? this._lago(t, P, D) : n === 1 ? this._prato(t, P, D) : this._campo(t, P, D, fermo); if (n === 0) this._comparseLago(t, dt); else if (n === 1) this._comparsePrato(t, dt, P); return { pos: P, guarda: D, fov }; }, 0.01); G.vista.k = 0;
    G.ui.sipario(false, 0.9); await G.tempo.attendi(0.7); const c = G.ui.e.cartello; c.style.top = '64%'; G.ui.cartello('Valle di Niu', 'Prima delle città. Prima delle strade.'); await G.tempo.finche(() => via || t > 5.0); if (!via) { E.comando = { x: -1.9, z: 133.4, vel: 1.7 }; await G.tempo.finche(() => via || t > 7.1); } if (!via) { G.gente.l.nives.an.azione('saluta', 1.5); await G.tempo.finche(() => via || t > FINE); }
    removeEventListener('pointerdown', salta); removeEventListener('keydown', salta); if (via) { await G.ui.sipario(true, 0.22); t = FINE; E.metti(-1.9, 133.4, Math.atan2(-1.0, 5)); } s.ora = ora; c.style.top = ''; c.classList.remove('on'); await G.tempo.attendi(0.02); this.butta(); if (via) await G.ui.sipario(false, 0.35);
  }
}
