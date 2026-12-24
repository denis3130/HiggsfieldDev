// Il compagno che ti cammina accanto: segue, raccoglie, scende in campo.
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { creaAnima } from '../motore/anima.js';
import { U } from '../motore/comune.js';
import { F } from '../motore/effetti.js';
import { altezza } from '../mondo/mappa.js';
import { SPECIE, COSE } from './dati.js';
import { cammina } from './corpo.js';
import { lim, mix, giraVerso, lisc, angolo } from './tempo.js';

export class Compagno {
  constructor(G) { this.G = G; this.n = null; this.f = null; this.pos = new THREE.Vector3(); this.centro = new THREE.Vector3(); this.giro = 0; this.vel = 0; this.stato = 'dentro'; this.t = 0; this.meta = null; this.occupato = false; }
  get fuori() { return !!this.f && this.stato !== 'dentro'; }
  async esci(n, x, z, { effetto = true } = {}) {
    if (this.f) this.via(); const m = await caricaModello(n.id); this.n = n; this.mod = m; this.f = new Figura(m); this.an = creaAnima(this.f); this.scala = n.taglia; this.f.scala = this.scala; this.alto = m.alto * this.scala; this.raggio = m.raggio * this.scala; this.vola = m.j.tipo === 'fluttua'; this.pos.set(x, Math.max(altezza(x, z), this.G.mondo.base(x, z), 0), z); this.giro = this.G.eroe.giro; this.stato = 'segue'; this.vel = 0; this.G.scena.add(this.f.mesh); this.aggiornaCentro(); this.figura(0.016);
    if (effetto) { const G = this.G, [c1, c2] = G.fx.colori(SPECIE[n.id].tipo); G.audio.suona('apre', { pos: this.pos }); G.audio.verso(n.id, this.pos); G.fx.scoppio(x, this.pos.y + 0.4, z, 14, { f: F.stella, c1, c2, v: 2.8, luce: 1, gira: 1, su: 1.6, g: 3 }); G.fx.onda(x, z, { r1: 1.6, dur: 0.35, c1, c2 }); const f = this.f; await G.tempo.anima(0.24, (k) => { f.scala = this.scala * mix(0.15, 1, lisc(0, 0.8, k)) * (1 + 0.12 * Math.sin(k * Math.PI)); f.lampo(1 - k, 1, 0.97, 0.85); }); f.scala = this.scala; f.lampo(0); } return this;
  }
  via() { this.f?.butta(); this.f = null; this.stato = 'dentro'; this.meta = null; }
  rientra(subito = false) { if (!this.f || this.occupato) return; const G = this.G, f = this.f, p = this.centro.clone(); this.stato = 'dentro'; this.f = null; G.audio.suona('rientra', { pos: p }); G.tempo.anima(subito ? 0.16 : 0.26, (k) => { f.lampo(k, 1, 0.97, 0.85); f.scala = this.scala * (1 - k * 0.95); f.pos.lerp(G.eroe.pos, k * 0.25); f.aggiorna(); }).then(() => f.butta()); }
  aggiornaCentro() { return this.centro.set(this.pos.x, this.pos.y + this.alto * 0.45 + (this.vola ? 0.25 : 0), this.pos.z); }
  // il Guscio del compagno ha toccato terra o qualcuno
  async atterra(n, p, w) {
    const G = this.G; let x = p.x, z = p.z; if (altezza(x, z) < -0.3 && !(x > G.mondo.pontile.x0 && x < G.mondo.pontile.x1 && Math.abs(z - 44) < 0.9)) { const E = G.eroe; for (let k = 0.1; k <= 1; k += 0.1) { x = mix(p.x, E.pos.x, k); z = mix(p.z, E.pos.z, k); if (G.mondo.base(x, z) > -0.2) break; } }
    if (n.ps <= 0) return; const v = w || G.selv.lista.filter((q) => !q.occupato && !q.via && q.stato !== 'scappa').map((q) => [q, Math.hypot(q.pos.x - p.x, q.pos.z - p.z)]).filter((q) => q[1] < 3.4).sort((a, b) => a[1] - b[1])[0]?.[0]; const sorpresa = v ? !v.accorto : false; if (v) { v.cambia('lotta'); this.occupato = true; } await this.esci(n, x, z); if (v) return G.lotta.inizia(v, { sorpresa }); const m = G.mondoOggetti.vicinoA(p.x, p.z, 2.6, true); if (m) this.raccogli(m);
  }
  raccogli(m) { if (!this.fuori || this.occupato || !m?.pronto) return false; if (this.stato === 'raccoglie' && this.meta === m) return true; this.stato = 'raccoglie'; this.meta = m; this.t = 0; this.colpo = false; return true; }
  _vai(dt, x, z, v, arr) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < arr) { this.vel = mix(this.vel, 0, 1 - Math.exp(-dt * 9)); return true; } const g0 = this.giro; this.giro = giraVerso(this.giro, Math.atan2(dx, dz) + (this.devia || 0), 1 - Math.exp(-dt * 8)); this.an.sterzo = lim((angolo(this.giro - g0) / Math.max(dt, 1e-3)) * 0.2, -1, 1); this.vel = mix(this.vel, v, 1 - Math.exp(-dt * 7)); const q = cammina(this.G.mondo, this.pos, Math.sin(this.giro) * this.vel * dt, Math.cos(this.giro) * this.vel * dt, 0.22, { ripido: 1.7, fondo: 0.3, acqua: this.vola }); if (q < this.vel * dt * 0.4) this.devia = (this.devia || 0) + dt * 3; else this.devia = (this.devia || 0) * Math.exp(-dt * 2); return false; }
  aggiorna(dt) {
    if (!this.f) return; const G = this.G, E = G.eroe; this.t += dt; if (this.stato !== 'lotta') {
      const d = Math.hypot(E.pos.x - this.pos.x, E.pos.z - this.pos.z); this.an.occhiBase = undefined;
      if (this.stato === 'segue') { const l = this.raggio + 0.95, x = E.pos.x - Math.sin(E.giro) * l + Math.cos(E.giro) * 0.9, z = E.pos.z - Math.cos(E.giro) * l - Math.sin(E.giro) * 0.9; if (d > 24 || (d > 9 && !G.nellaVista(this.centro, 1))) { const g = G.mondo.base(x, z); if (g > -0.3) { this.pos.set(x, g, z); } } if (this.fermoLi) { this.vel = 0; } else if (this.fermo_ && d < 3.2) { this.vel = mix(this.vel, 0, 1 - Math.exp(-dt * 9)); this.guarda = (this.guarda || 0) + dt; if (E.vel > 1 || d > 3) this.fermo_ = false; if (this.guarda > 5) { this.guarda = -3 - Math.random() * 5; this.an.azione(['annusa', 'esulta', 'scossa'][Math.floor(Math.random() * 3)], 0.9); } } else { this.fermo_ = false; const v = Math.max(E.vel * 1.06, d > 4 ? 6 : 2.2) * (E.basso ? 0.8 : 1); if (this._vai(dt, x, z, Math.min(v, 8), 0.45) && E.vel < 0.4) { this.fermo_ = true; this.guarda = 0; } } }
      else if (this.stato === 'raccoglie') { const m = this.meta; if (!m || !m.pronto || this.t > 9) { this.stato = 'segue'; this.meta = null; } else if (this._vai(dt, m.x, m.z, 5.2, 0.95)) { this.giro = giraVerso(this.giro, Math.atan2(m.x - this.pos.x, m.z - this.pos.z), 1 - Math.exp(-dt * 12)); if (!this.colpo) { this.colpo = true; this.an.azione('balzo', 0.55); G.tempo.attendi(0.26).then(() => { G.mondoOggetti.prendi(m, true); this.stato = 'segue'; this.meta = null; }); } } }
      const h = G.mondo.base(this.pos.x, this.pos.z); this.pos.y = mix(this.pos.y, this.vola ? Math.max(h, 0) : h, 1 - Math.exp(-dt * 18)); this.an.stato('giu', E.basso && this.stato === 'segue'); this.an.stato('seduto', !!this.fermo_ && this.guarda > 2.2);
    } if (this.vel > 3 && Math.random() < dt * 7 && !this.vola) G.fx.polvere(this.pos.x, this.pos.y, this.pos.z, 1); U.uSpinte.value[1].set(this.pos.x, this.pos.y, this.pos.z, this.raggio + 0.4); this.figura(dt);
  }
  figura(dt) { const f = this.f; if (!f) return; const p = this.pos; f.pos.copy(p); f.giro = this.giro; if (!this.vola) { const l = this.raggio + 0.05, W = this.G.mondo, sx = Math.sin(this.giro) * l, sz = Math.cos(this.giro) * l; f.inclina = mix(f.inclina, lim(Math.atan2(W.base(p.x - sx, p.z - sz) - W.base(p.x + sx, p.z + sz), 2 * l), -0.5, 0.5), 1 - Math.exp(-dt * 9)); } this.an.vel = this.vel / this.scala; this.aggiornaCentro(); this.an.aggiorna(dt); f.aggiorna(); }
}
void COSE;
