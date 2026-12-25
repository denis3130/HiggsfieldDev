// Il Niumon: un mostro battuto che ti ha risposto. Ti segue, attacca chi attacchi tu, e se cade torna dopo un po'.
import { F } from '../motore/effetti.js';
import { REGOLE as R } from './regole.js';
import { MOSTRI } from './dati.js';
import { Avversario } from './avversario.js';
import { V3, lim, avv, verso, caso } from './combattente.js';

const PI = Math.PI, POSTI = [[-1.15, 1.8], [1.15, 1.8], [-1.72, 2.9], [1.72, 2.9]];
export class Compagno extends Avversario {
  constructor(G, dati) {
    const M = MOSTRI[dati.id], t = G.s.titolo.niumon || 0; super(G, dati.id, dati.livello, G.modelli[M.modello || 'eroe_vero'], G.mosse, { squadra: 'noi', tinta: '#3a8dff', vita: R.niumon.vita, danno: R.niumon.danno * (1 + t) });
    this.dati = dati; this.boss = false; this.f.scala = Math.min(1.22, M.scala || 1); this.raggio = 0.33 * this.f.scala; this.alto = 1.74 * this.f.scala; this.peso = 1.2; this.desto = true; this.niumon = true; this.lontano = 0; this.fase = 2; this.manca = 0; this.posto = 0; this.dB = this.dannoBase;
  }
  // il suo posto accanto a te, e quanto pesa chi viene dopo il primo
  schiera(i) { this.posto = i; this.dannoBase = this.dB * (R.niumon.cala[i] || 0.5); }
  vicino(o = (this._vi ||= V3())) { const E = this.G.eroe, [a, d] = POSTI[this.posto] || POSTI[0], g = E.giro + PI + a; o.set(E.pos.x + Math.sin(g) * d, E.pos.y, E.pos.z + Math.cos(g) * d); return o; }
  affianca() { const o = this.vicino(); this.G.luogo.libera?.(o, this.raggio); this.metti(o.x, o.z, this.G.eroe.giro); }
  bersaglio() { const G = this.G, E = G.eroe; if (this.schema && this.preda && !this.preda.morto) return this.preda;
    // il primo va su chi attacchi tu; gli altri si prendono chi e' rimasto libero
    if (this.posto > 0) { let m = 11, o = null; for (const n of G.nemici) if (!n.morto && !n.fuori && n.desto && !G.amici.some((q) => q !== this && !q.morto && q.preda === n)) { const d = this.distanza(n); if (d < m && n.distanza(E) < 13) { m = d; o = n; } } if (o) return (this.preda = o); }
    const a = [E.aggancio, E.mira].find((n) => n && !n.morto && !n.fuori && n.desto); if (a) return (this.preda = a); let m = 11, o = null; for (const n of G.nemici) if (!n.morto && !n.fuori && n.desto) { const d = this.distanza(n); if (d < m && n.distanza(E) < 13) { m = d; o = n; } } if (!o && this.schema && this.preda) return this.preda; return (this.preda = o); }   // a mossa iniziata finisce il colpo anche se non c'e' piu' nessuno
  _pensa(dt) { const q = this.bersaglio(); this.tQuieto = q ? 1.8 : Math.max(0, (this.tQuieto || 0) - dt); this.quieto = !this.tQuieto; if (!this.copione) this.armato = !this.quieto; if (q) return super._pensa(dt); if (this.an.att && !this.an.libera) return 0; return this._insegue(dt); }
  // cammina di fianco, un passo indietro
  _insegue(dt) {
    const E = this.G.eroe, { x, z } = this.vicino(), dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (this.distanza(E) > 24) { this._ricompare(x, z); return 0; }
    if (d < 0.55 && E.v < 0.4) { const a = avv(E.giro - this.giro); if (Math.abs(a) > 0.5) this.f.giro += a * verso(dt, 3); return 0; } this.vaDir = Math.atan2(dx, dz); this.f.giro += avv(this.vaDir - this.giro) * verso(dt, 9); return lim(d * 2.2 + E.v * 0.6, 0.8, 7.2);
  }
  _ricompare(x, z) { this._fumo(); this.metti(x, z, this.G.eroe.giro); this._fumo(); this.f.u.uDissolvi.value = 1; this.riappare = 0.6; }
  _fumo() { const p = this.pos; for (let i = 0; i < 16; i++) this.G.fx.metti({ x: p.x + caso(-0.3, 0.3), y: p.y + caso(0.1, 1.6), z: p.z + caso(-0.3, 0.3), vy: caso(0.3, 1.4), vx: caso(-0.6, 0.6), vz: caso(-0.6, 0.6), f: i % 3 ? F.fumo : F.scintilla, n: i % 3 ? 4 : 1, c1: i % 3 ? '#050a18' : this.tinta, c2: this.fumo, da: i % 3 ? 0.3 : 0.12, a: i % 3 ? 0.7 : 0.02, vita: caso(0.4, 0.9), luce: i % 3 ? 0 : 1, opaco: 0.7 }); }
  _occhi(dt) { if (this.riappare > 0) { this.riappare -= dt; this.f.u.uDissolvi.value = lim(this.riappare / 0.6); } if (this.bersaglio()) return super._occhi(dt); const E = this.G.eroe, a = this._fintoB ||= {}; void a; const g = avv(this.angoloA(E) - this.giro); this.an.vede = true; this.an.guardaX = Math.abs(g) < 1.4 ? lim(g, -0.9, 0.9) : 0; this.an.guardaY = 0; }
  // cade, ma non muore: torna dalla notte dopo un po'
  _muore() { this.morto = true; this.aperto = 0; this.schema = null; this.interrompi(); this.tMorte = 0; this.an.stato('ko', true); this.an.azione('sconfitta', 0, { k: 1.15, entra: 0.08, resta: true }); this.manca = R.niumon.torna; this.G.ui?.avviso({ testo: this.nome + ' si è disfatto', tipo: 'niumon', colore: this.tinta }); }
  torna() { this.morto = false; this.fuori = false; this.vita = this.vitaMax; this.tenuta = this.tenutaMax; this.traspare = false; this.armato = true; this.entra(this.G.luogo.scena); this.an.stato('ko', false); this.an.basta(0.01); const o = this.vicino(); this._ricompare(o.x, o.z); this.G.suona('richiamo', { vol: 0.6 }); }
  aggiornaRitorno(dt) { if (this.fuori && (this.manca -= dt) <= 0 && !this.G.filmato) this.torna(); }
}
void V3;
