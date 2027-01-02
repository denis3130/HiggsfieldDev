// La barella col paziente. Scorre su una rotaia (rotaia.js) dal reparto all'ambulanza e si muove solo se qualcuno la spinge: uno dietro, e se c'è un altro davanti va più veloce.
// Chi la tiene sta fermo sulla sbarra ma guarda e spara dove vuole. Se corre travolge chi trova; chi non si sposta la rallenta.
import { Solido } from './spazio.js';
import { dentro } from './zombie.js';

const GIRO = Math.PI * 2;

export class Barella {
  constructor(partita) {
    const k = partita.config.rosso.barella;
    Object.assign(this, { partita, k, rotaia: null, paziente: null, attiva: false, s: 0, v: 0, lungo: 0, x: 0, z: 0, giro: 0, vx: 0, vz: 0, dietro: null, davanti: null, spinta: 0, frenata: 0 });
    this.solido = new Solido('barella', 'barella', 0, 0, 0, k.largo / 2, k.lungo / 2, 0, 1.05, 'metallo'); this.solido.attivo = false; partita.spazio.mobili.push(this.solido);
    this.prima = { x: 0, z: 0, giro: 0 }; this.vero = { x: 0, z: 0, giro: 0 }; this.qui = { x: 0, z: 0, giro: 0 }; this.senza = { senza: this.solido };
  }

  // Un paziente nuovo, nel suo reparto.
  prepara(rotaia, paziente) {
    this.lasciaTutti(); Object.assign(this, { rotaia, paziente, attiva: true, s: 0, v: 0, lungo: rotaia.lungo, spinta: 0, frenata: 0 }); this.solido.attivo = true; this.posa(); Object.assign(this.prima, { x: this.x, z: this.z, giro: this.giro }); this.mostra(1);
  }
  togli() { this.lasciaTutti(); this.attiva = false; this.solido.attivo = false; this.v = this.vx = this.vz = 0; }

  posa() { const { qui } = this; this.rotaia.posa(this.s, qui); this.x = qui.x; this.z = qui.z; this.giro = qui.giro; this.solido.sposta(qui.x, qui.z, qui.giro); }
  get quota() { return this.lungo ? this.s / this.lungo : 0; }   // quanta strada ha fatto

  // ---- disegno ----
  segna() { const { prima: p } = this; p.x = this.x; p.z = this.z; p.giro = this.giro; }
  riprendi() { const { vero: v } = this; this.x = v.x; this.z = v.z; this.giro = v.giro; }
  mostra(u) {
    const { vero: v, prima: p } = this; v.x = this.x; v.z = this.z; v.giro = this.giro; let d = v.giro - p.giro; if (d > Math.PI) d -= GIRO; else if (d < -Math.PI) d += GIRO;
    this.x = p.x + (v.x - p.x) * u; this.z = p.z + (v.z - p.z) * u; this.giro = p.giro + d * u;
  }

  // ---- chi la tiene ----
  // Dove sta chi la tiene da un capo; se lì c'è un muro ci sta accanto.
  posto(quale, out) { const d = this.k[quale]; return this.partita.spazio.muovi(this.x + Math.sin(this.giro) * d, this.z + Math.cos(this.giro) * d, 0.3, 0, 0, this.senza, out); }

  tiene(persona, quale) {
    if (this[quale] || persona.tiene || persona.stato !== 'vivo') return false; const g = persona.giocatore;
    this[quale] = persona; persona.tiene = { barella: this, posto: quale, k: 0, x: g.x, z: g.z }; persona.armi.impugnaPistola(); persona.eventi.invia('barella_presa', { posto: quale }); return true;
  }
  lascia(persona) {
    const t = persona.tiene; if (!t) return; this[t.posto] = null; persona.tiene = null; persona.armi.riprendiArma(); persona.eventi.invia('barella_lasciata', { posto: t.posto });
  }
  // Chi si sposta di lato per un attimo molla la sbarra da solo.
  molla(p, dt) {
    const { comandi: c, tiene: t } = p; t.via = t.k > 0.9 && Math.abs(c.lato) > this.k.lascia && Math.abs(c.avanti) < 0.45 ? (t.via ?? 0) + dt : 0; if (t.via <= 0.28) return false; this.lascia(p); return true;
  }
  lasciaTutti() { for (const q of ['dietro', 'davanti']) if (this[q]) this.lascia(this[q]); }

  // Il punto del paziente più vicino a (x, z), con la sua velocità.
  vicino(x, z, out) {
    const n = Math.sin(this.giro), c = Math.cos(this.giro), u = Math.max(-0.7, Math.min(0.7, (x - this.x) * n + (z - this.z) * c)); out.x = this.x + n * u; out.z = this.z + c * u; out.vx = this.vx; out.vz = this.vz; return out;
  }

  // Quanto curva la strada qui: radianti al metro.
  curva() { const a = this.rotaia.posa(this.s - 0.25, this.c1 ??= {}), b = this.rotaia.posa(this.s + 0.25, this.c2 ??= {}); return Math.abs(Math.atan2(Math.sin(b.giro - a.giro), Math.cos(b.giro - a.giro))) / 0.5; }

  // ---- un passo ----
  muovi(dt) {
    this.segna(); if (!this.attiva) return; const { k, partita } = this, fermi = this.partita.missione.fase !== 'spingi'; let avanti = 0, indietro = 0; this.frenata = Math.max(0, this.frenata - dt);
    for (const quale of ['dietro', 'davanti']) {
      const p = this[quale]; if (!p || this.molla(p, dt)) continue; const c = p.comandi;
      if (fermi || p.tiene.k < 0.6 || p.armi.stato === 'ricarica' || p.armi.stato === 'coltello' || p.giocatore.tDanno < k.colpito) continue; // per ricaricare serve anche la mano sulla sbarra
      if (c.avanti > 0.3) avanti++; else if (c.avanti < -0.3) indietro++;
    }
    const verso = Math.sign(avanti - indietro), doti = partita.missione.doti, ariete = !!doti.ariete; let max = k.vel * (1 + 0.2 * (doti.ruote ?? 0)) * (Math.abs(avanti - indietro) > 1 ? k.indue : 1); if (verso < 0) max *= k.indietro;
    max = Math.min(max, k.curva / (this.curva() + 1e-3)); // nelle curve strette si rallenta, come con una barella vera
    this.spinta = verso; max *= this.urti(dt, this.v ? Math.sign(this.v) : verso, ariete);
    const vuole = verso * max, a = (verso ? (Math.abs(vuole) < Math.abs(this.v) ? k.freno * 2.5 : k.spinta) : k.freno) * dt; this.v += Math.max(-a, Math.min(a, vuole - this.v));
    this.s += this.v * dt; if (this.s <= 0 || this.s >= this.lungo) { this.s = Math.max(0, Math.min(this.lungo, this.s)); this.v = 0; }
    const { x, z } = this; this.posa(); this.vx = (this.x - x) / dt; this.vz = (this.z - z) / dt;
  }

  // Zombie addosso al davanti (o al dietro, se arretra). Ritorna la quota di velocità che resta.
  urti(dt, verso, ariete) {
    if (!verso) return 1; const { k: { urto: u, largo, lungo }, partita } = this, { branco, tempo } = partita, n = Math.sin(this.giro), c = Math.cos(this.giro), svelta = Math.abs(this.v) > u.da; let fermi = 0, muro = false;
    for (const z of branco.zombie) {
      if (!dentro(z)) continue; const dx = z.x - this.x, dz = z.z - this.z, lz = (dx * n + dz * c) * verso, lx = dx * c - dz * n; if (lz < 0.7 || lz > lungo / 2 + 0.42 || Math.abs(lx) > largo / 2 + 0.24) continue;
      if (z.tipo === 'primario') { if (z.stato !== 'barcolla') muro = true; continue; }
      if (svelta && tempo - z.urtato > u.ogni) { const lato = Math.abs(lx) < 0.05 ? z.lato : Math.sign(lx); z.urtato = tempo; branco.urta(z, c * lato + n * 0.7 * verso, -n * lato + c * 0.7 * verso, u.forza, ariete ? 90 + 40 * partita.ondata : u.danno); this.v *= ariete ? 0.94 : u.resta; partita.eventi.invia('urto', { p: [z.x, 0.9, z.z], v: Math.abs(this.v) }); }
      else if (z.stato !== 'barcolla') fermi++;
    }
    return muro ? 0 : fermi ? u.piano / Math.sqrt(fermi) : 1;
  }
}
