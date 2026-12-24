// Le persone del campo e i tre Niumon che aspettano la prima amicizia
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { creaAnima } from '../motore/anima.js';
import { giraVerso } from './tempo.js';

class Persona {
  constructor(G, id, mod, x, z, giro, o = {}) { this.G = G; this.id = id; this.f = new Figura(mod); this.an = creaAnima(this.f); this.pos = new THREE.Vector3(x, G.mondo.base(x, z), z); this.giro = this.giro0 = this.giroCasa = giro; this.pos0 = this.pos.clone(); this.testa = this.pos.clone(); this.testa.y += 1.45; this.f.scala = { nives: 1.07, tarso: 1.14 }[id] || 1; const W = G.mondo; this.an.terra = (a, b) => W.base(a, b); Object.assign(this, o); G.scena.add(this.f.mesh); this.ost = o.ostacolo === false ? null : G.mondo.ost.metti(x, z, 0.36, this.pos.y - 1, this.pos.y + 1.6); this.lavoro = 2; }
  aggiorna(dt) { const E = this.mira || this.G.eroe.pos, d = Math.hypot(E.x - this.pos.x, E.z - this.pos.z), c = this.G.vista.cam.position, dc = Math.hypot(c.x - this.pos.x, c.z - this.pos.z); this.f.mesh.visible = dc < 80 && !this.nascosta; if (!this.f.mesh.visible) return; const guarda = (d < 6 || this.inScena) && !this.fissa; this.giro = giraVerso(this.giro, guarda ? Math.atan2(E.x - this.pos.x, E.z - this.pos.z) : this.giro0, 1 - Math.exp(-dt * 5)); if (this.mestiere && !guarda) { this.lavoro -= dt; if (this.lavoro < 0) { this.lavoro = 3 + Math.random() * 3; this.an.azione(this.mestiere, 1.8); if (d < 24) for (let i = 0; i < 4; i++) this.G.tempo.attendi(0.29 + i * 0.45).then(() => this.G.audio.suona('martello', { pos: this.pos })); } } this.f.pos.copy(this.pos); this.f.giro = this.giro; this.f.vicina(dc < 24); const a = this.an, x = E.x - this.pos.x, z = E.z - this.pos.z, g = Math.atan2(Math.sin(Math.atan2(x, z) - this.giro), Math.cos(Math.atan2(x, z) - this.giro)); a.vede = guarda && d < 8 && Math.abs(g) < 1.4; a.guardaX = a.vede ? Math.max(-1, Math.min(1, g)) : 0; a.guardaY = a.vede ? Math.max(-0.35, Math.min(0.35, -Math.atan2(E.y + 1.42 - this.testa.y, Math.max(0.6, d)))) : 0; a.aggiorna(dt); this.f.aggiorna(); this.f.punto('testa', this.testa, 0, 0.12, 0.05); }
  // entra in scena correndo da un punto a un altro
  async corre(x0, z0, x1, z1, giro, vel = 4.2) { const G = this.G, d = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); this.fissa = true; this.giro = this.giro0 = a; this.pos.set(x0, G.mondo.base(x0, z0), z0); await G.tempo.anima(d / vel, (k) => { this.pos.x = x0 + (x1 - x0) * k; this.pos.z = z0 + (z1 - z0) * k; this.pos.y = G.mondo.base(this.pos.x, this.pos.z); this.an.vel = k < 0.92 ? vel : 1.5; }); this.an.vel = 0; this.giro0 = giro; }
  casa() { this.pos.copy(this.pos0); this.giro = this.giro0 = this.giroCasa; this.fissa = false; this.an.vel = 0; }
  butta() { this.f.butta(); if (this.ost) this.ost.attivo = false; }
}
export class Gente {
  constructor(G) { this.G = G; this.l = {}; }
  async pronta() { const G = this.G, [n, t] = await Promise.all(['nives', 'tarso'].map(caricaModello)); this.l.nives = new Persona(G, 'nives', n, -2.9, 138.4, 2.6); this.l.tarso = new Persona(G, 'tarso', t, 8.9, 139.3, -1.9, { mestiere: 'martella' }); }
  persona(id, mod, x, z, giro) { return new Persona(this.G, id, mod, x, z, giro, { ostacolo: false, fissa: true }); }
  async iniziali(ids) { const G = this.G, P = [[-2.1, 136.2], [0, 135.4], [2.1, 136.2]]; await Promise.all(ids.map(async (id, i) => { const m = await caricaModello(id), p = new Persona(G, id, m, P[i][0], P[i][1], Math.PI, { iniziale: true }); this.l[id] = p; })); }
  togliIniziali(tranne) { for (const [k, p] of Object.entries(this.l)) if (p.iniziale) { if (k === tranne) { p.butta(); } else { const f = p.f; p.via = true; this.G.tempo.anima(0.6, (q) => { f.u.uDissolvi.value = q; }).then(() => p.butta()); } delete this.l[k]; } }
  vicinoA(p, r) { let b = null, m = r; for (const q of Object.values(this.l)) { const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z) + (!q.iniziale && this.G.s.missione === 'scegli' ? 1.2 : 0); if (d < m && !q.nascosta) { m = d; b = q; } } return b; }
  aggiorna(dt) { for (const p of Object.values(this.l)) p.aggiorna(dt); }
}
