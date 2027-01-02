// Una persona della squadra: chi gioca, un collega guidato dal computer, un amico. Ha corpo, armi, comandi e miglioramenti suoi.
// `Giocatore` e `Armeria` la usano come se fosse la partita: chiedono a lei comandi, eventi, spazio, effetti.
import { Giocatore } from './giocatore.js';
import { Armeria } from './armi.js';
import { quota } from '../mondo/quota.js';

export const FERMO = { avanti: 0, lato: 0, yaw: 0, pitch: 0, corri: false, salta: false, accuccia: false, spara: false, mira: false, ricarica: false, usa: false, coltello: false, ispeziona: false, arma: null, carta: null };
export const TOCCHI = ['salta', 'spara', 'ricarica', 'usa', 'coltello', 'ispeziona'];   // di questi conta il momento in cui si preme

// In squadra gli eventi di una persona dicono di chi sono (`chi`).
class Voce {
  constructor(eventi, chi) { this.eventi = eventi; this.chi = chi; }
  su(nome, fn) { return this.eventi.su(nome, fn); }
  invia(nome, dati = {}) { dati.chi = this.chi; this.eventi.invia(nome, dati); }
}

export class Persona {
  constructor(partita, { id = 0, tipo = 'umano', nome = '', corpo = null, profilo = null, armi = [], inizio }) {
    const { config, spazio, caso, zombie } = partita;
    Object.assign(this, { partita, id, tipo, nome, corpo, profilo, potenza: 1, config, spazio, caso, zombie, prossima: null, cervello: null, filo: null }); // cervello: la guida il computer; filo: la guida un amico in rete
    this.stato = 'vivo';                                    // vivo | a_terra | morto
    this.tTerra = 0;                                        // secondi che restano a chi è a terra
    this.siringhe = 0; this.doti = {}; this.effetti = null; // effetti: in «Codice rosso» quello che danno le carte; se no valgono le flebo della partita
    this.tiene = null;                                      // la barella, mentre la tiene: { barella, posto: 'dietro' | 'davanti' }
    this.eventi = partita.sola ? partita.eventi : new Voce(partita.eventi, id);
    this.comandi = { ...FERMO }; this.premuti = { arma: null, carta: null }; this.tenuti = { arma: null, carta: null };
    for (const n of TOCCHI) this.premuti[n] = this.tenuti[n] = false;
    this.giocatore = new Giocatore(config, inizio); Object.defineProperty(this.giocatore, 'persona', { value: this }); this.comandi.yaw = this.giocatore.yaw;
    this.armi = new Armeria(this); this.armi.dota(armi);
    const { x, y, z, altezza } = this.giocatore; this.prima = { x, y, z, altezza }; this.vero = { x, y, z, altezza }; this.occhio = [0, 0, 0]; this.mostra(1);
  }

  get branco() { return this.partita.branco; }
  get bersagli() { return this.partita.bersagli; }
  get vivo() { return this.stato === 'vivo'; }
  get soloPistola() { return !!this.tiene || this.stato === 'a_terra'; }
  effetto(nome) { return this.effetti ? this.effetti[nome] ?? null : this.partita.effetto(nome); }
  occhi() { return this.occhio; }                           // da dove vede e spara: l'ultimo punto disegnato
  colpisci(z, colpo) { if (this.potenza !== 1) colpo.danno *= this.potenza; this.partita.colpisci(z, colpo, this); }

  // I tasti premuti si ricordano fino al prossimo passo, anche se il fotogramma dura meno di un passo.
  ascolta(c) {
    const k = this.comandi, puo = this.partita.stato === 'gioco' && this.stato !== 'morto';
    if (puo) for (const n in FERMO) k[n] = c[n] ?? (n === 'yaw' || n === 'pitch' ? k[n] : FERMO[n]);
    else for (const n in FERMO) if (n !== 'yaw' && n !== 'pitch') k[n] = FERMO[n];
    k.pitch = Math.max(-1.5, Math.min(1.5, k.pitch));
    for (const n of TOCCHI) { if (k[n] && !this.tenuti[n]) this.premuti[n] = true; this.tenuti[n] = k[n]; }
    for (const n of ['arma', 'carta']) { if (k[n] != null && k[n] !== this.tenuti[n]) this.premuti[n] = k[n]; this.tenuti[n] = k[n]; }
  }
  dimentica() { for (const n of TOCCHI) this.premuti[n] = false; this.premuti.arma = this.premuti.carta = null; }

  // ---- disegno: tra il passo prima e quello dopo ----
  segna() { const { prima: p, giocatore: g } = this; p.x = g.x; p.y = g.y; p.z = g.z; p.altezza = g.altezza; }
  riprendi() { Object.assign(this.giocatore, this.vero); }
  mostra(u) {
    const { giocatore: g, vero: v, prima: p, comandi: c, armi, occhio } = this;
    v.x = g.x; v.y = g.y; v.z = g.z; v.altezza = g.altezza;
    g.x = p.x + (v.x - p.x) * u; g.y = p.y + (v.y - p.y) * u; g.z = p.z + (v.z - p.z) * u; g.altezza = p.altezza + (v.altezza - p.altezza) * u;
    g.yaw = c.yaw + armi.rinculo.lato; g.pitch = c.pitch + armi.rinculo.su; occhio[0] = g.x; occhio[1] = g.y + g.altezza + quota(g.z); occhio[2] = g.z;
  }
  metti(x, z) { const g = this.giocatore; this.riprendi(); g.vx = g.vz = 0; g.x = this.prima.x = x; g.z = this.prima.z = z; this.mostra(1); this.filo?.sposta(); }

  // ---- colpi presi, a terra, in piedi ----
  ferisci(danno, da) {
    const g = this.giocatore; if (this.partita.stato !== 'gioco' || this.stato === 'morto' || g.tDanno < g.k.protezione) return;
    if (this.stato === 'a_terra') { g.tDanno = 0; this.tTerra -= this.config.rosso.terra.colpo; this.eventi.invia('ferito', { danno, da, vita: 0 }); return; }
    g.vita = Math.max(0, g.vita - danno); g.tDanno = 0; this.eventi.invia('ferito', { danno, da, vita: g.vita });
    if (g.vita <= 0) this.partita.cade(this);
  }

  // Giù: striscia e spara con la pistola finché qualcuno la rialza o finisce il tempo.
  crolla() { const g = this.giocatore; this.lascia(); this.stato = 'a_terra'; this.tTerra = this.config.rosso.terra.dura; g.corre = false; g.vy = 0; this.armi.impugnaPistola(); this.eventi.invia('a_terra', {}); }
  rialzati(quota = this.config.rosso.terra.vita, da = null) { const g = this.giocatore; this.aiutato = da; if (da != null && da !== this.id) { const c = this.partita.squadra[da]; c.rialzi = (c.rialzi ?? 0) + 1; } this.stato = 'vivo'; g.vita = Math.max(1, Math.round(g.vitaMax * quota)); g.tDanno = 0; this.armi.riprendiArma(); this.eventi.invia('rialzato', { da }); }
  muori() { this.lascia(); this.stato = 'morto'; this.prossima = null; this.eventi.invia('caduto', {}); }
  lascia() { this.tiene?.barella.lascia(this); }

  // Un passo di chi è a terra.
  sanguina(dt) { if (this.stato === 'a_terra' && (this.tTerra -= dt) <= 0) this.muori(); }

  // Due persone non si attraversano: i colleghi guidati dal computer cedono sempre il passo a chi gioca.
  scansa(e) {
    const mio = this.tipo === 'collega', R = 0.56;
    for (const o of this.partita.squadra) {
      if (o === this || o.stato === 'morto') continue; const g = o.giocatore, dx = e.x - g.x, dz = e.z - g.z, r = o.stato === 'vivo' && this.stato === 'vivo' ? R : 0.4, q = dx * dx + dz * dz; if (q >= r * r) continue;
      const d = Math.sqrt(q), ux = d > 1e-4 ? dx / d : this.id > o.id ? 1 : -1, uz = d > 1e-4 ? dz / d : 0, suo = o.tipo === 'collega', fermo = !!o.tiene || o.stato !== 'vivo', io = this.tiene ? 0 : fermo ? 1 : mio === suo ? 0.5 : mio ? 1 : 0, p = r - d;
      if (io) this.spazio.muovi(e.x, e.z, this.giocatore.k.raggio, ux * p * io, uz * p * io, null, e);
      if (io < 1 && !fermo) { const s = this.spazio.muovi(g.x, g.z, g.k.raggio, -ux * p * (1 - io), -uz * p * (1 - io)); g.x = s.x; g.z = s.z; }
    }
  }
}
