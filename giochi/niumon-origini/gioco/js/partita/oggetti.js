// Le cose da raccogliere: ghiande, bacche, erbe, cristalli, piume, e i Gusci caduti a terra.
import { F } from '../motore/effetti.js';
import { COSE } from './dati.js';
import { caso } from './tempo.js';

const DA = { ghianda: 'ghianda', cespuglio: 'bacca', erbetta: 'erbetta', minerale: 'minerale', piuma: 'piuma' };
export class Oggetti {
  constructor(G) { this.G = G; this.l = G.mondo.raccolta; this.caduti = []; this.t = 0; for (const m of this.l) m.cosa = DA[m.tipo]; }
  vicinoA(x, z, r, tutti = false) { let b = null, bd = r; for (const m of this.l) { if (!m.pronto || (!tutti && m.tipo === 'minerale')) continue; const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; b = m; } } return b; }
  lascia(tipo, x, z) { const G = this.G, f = G.lanci.guscio(COSE[tipo].var), y = G.mondo.base(x, z); f.pos.set(x, y, z); f.rolla = 0.4; f.aggiorna(); this.caduti.push({ tipo, x, y, z, f, t: 0 }); if (this.caduti.length > 10) this._via(this.caduti.shift()); }
  _via(c) { this.G.lanci.rendi(c.f); }
  prendi(m, compagno = false) {
    const G = this.G; if (!m.pronto) return; m.pronto = false; m.torna = G.s.tempo + (m.tipo === 'minerale' ? 420 : 300) * caso(0.8, 1.3); const quanti = (m.tipo === 'ghianda' ? 2 : m.tipo === 'minerale' ? 2 : 1) + (compagno && m.tipo !== 'minerale' ? 1 : 0) + (Math.random() < 0.3 ? 1 : 0); if (m.tipo === 'cespuglio' || m.tipo === 'minerale') m.inst.dato = 1; else m.inst.visibile = false; const y = m.y + 0.4;
    if (m.tipo === 'minerale') { G.fx.scoppio(m.x, y, m.z, 10, { f: F.sasso, c1: '#5ca8c0', c2: '#c8fbff', v: 3, su: 2.4, g: 12, gira: 1, da: 0.22, a: 0.12 }); G.audio.suona('cristallo', { pos: m }); G.vista.scossa(0.12); } else { G.fx.scoppio(m.x, y, m.z, 6, { f: F.foglia, c1: '#3c9444', c2: '#b0e468', v: 1.6, su: 1.6, g: 5, gira: 1, da: 0.2, a: 0.1 }); G.audio.suona('coglie', { pos: m }); } G.daiCosa(m.cosa, quanti, m);
  }
  aggiorna(dt) {
    const G = this.G, E = G.eroe; this.t -= dt; for (let i = this.caduti.length - 1; i >= 0; i--) { const c = this.caduti[i]; c.t += dt; if (c.t > 0.6 && Math.hypot(c.x - E.pos.x, c.z - E.pos.z) < 1.3 && Math.abs(c.y - E.pos.y) < 3 && G.puoMuovere()) { this._via(c); this.caduti.splice(i, 1); G.daiCosa(c.tipo, 1, c); G.audio.suona('coglie'); } else if (c.t % 1.4 < dt) G.fx.metti({ x: c.x, y: c.y + 0.35, z: c.z, f: F.luce, c1: '#ffd860', c2: '#ffffff', da: 0.1, a: 0.34, vita: 0.4, luce: 1 }); }
    if (G.puoMuovere() && !E.cavallo) { const vola = E.stato === 'volo', m = this.vicinoA(E.pos.x, E.pos.z, vola ? 1.5 : 0.85); if (m && m.tipo !== 'cespuglio' && E.pos.y - m.y < 3 && (!vola || m.tipo !== 'minerale')) this.prendi(m); }   // chi vola rasente all'erba raccoglie al passaggio
    if (this.t <= 0) { this.t = 1; for (const m of this.l) { if (!m.pronto && G.s.tempo > m.torna && Math.hypot(m.x - E.pos.x, m.z - E.pos.z) > 25) { m.pronto = true; m.inst.visibile = true; m.inst.dato = 0; } else if (m.pronto && Math.hypot(m.x - E.pos.x, m.z - E.pos.z) < 22 && Math.random() < 0.55) G.fx.metti({ x: m.x + caso(-0.3, 0.3), y: m.y + caso(0.4, 0.9), z: m.z + caso(-0.3, 0.3), f: F.luce, c1: '#ffe080', c2: '#ffffff', da: 0.08, a: 0.3, vita: 0.5, luce: 1 }); } }
  }
}
