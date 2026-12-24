// Gli Spenti: vagano, si accorgono, si avvicinano piano, girano attorno, colpiscono uno per volta e poi restano scoperti.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { caso, giro, limita } from './util.js';
import { Attore } from './combattimento.js';
import { Personaggio } from './personaggio.js';

const N = CONFIG.nemici, _v = new THREE.Vector3();
const LIBERI = new Set(['vaga', 'avvista', 'segue', 'gira', 'entra', 'pausa']);

export class Nemico extends Attore {
  constructor(mondo, stampo, tipo, posto) {
    const D = N[tipo]; super(mondo, new Personaggio(stampo, { nemico: true, scala: D.scala }), D.raggio);
    this.d = D; this.tipo = tipo; this.vita = this.vitaMax = D.vita; this.equilibrio = D.equilibrio; this.equilibrioT = 0; this.casa = posto; this.meta = null;
    this.stato = 'nasce'; this.st = 0; this.attesa = 0; this.lato = caso() < 0.5 ? -1 : 1; this.pazienza = 1; this.inCaccia = false; this.vloc = [0, 0]; this.sicuroT = 0; this.ultimo = '';
    this.prima = new THREE.Vector3(); this.blocco = this.scansa = 0; this.latoScansa = 1;
    this.ry = posto.ry; this.p.metti(posto.x, mondo.arena.suolo(posto.x, posto.z), posto.z, posto.ry); this.p.visiera = this.p.visieraVuole = 1; this.p.uniformi.cenere.value = 1; mondo.scena.add(this.p.radice);
    const a = new THREE.Vector3(), b = new THREE.Vector3(); this.fxScia = mondo.effetti.scia(() => this.p.suLama(CONFIG.lama.da + 0.4, a), () => this.p.suLama(CONFIG.lama.a, b), {});
  }
  vai(s) { this.stato = s; this.st = 0; }
  get occupato() { return this.stato === 'attacca' || this.stato === 'entra'; }

  passo(dt) {
    this.p.inizioPasso(); if (this.fermo > 0) { this.fermo -= dt; return; }
    this.st += dt; const G = this.m.giocatore, S = this.stato, p = this.p; this.vuole = [0, 0];
    if (this.equilibrio < this.d.equilibrio && (this.equilibrioT += dt) > N.ritornoEquilibrio) this.equilibrio = this.d.equilibrio;
    if (S === 'nasce') { p.uniformi.cenere.value = Math.max(0, 1 - this.st / N.nascita); if (this.st > N.nascita) this.vai('vaga'); }
    else if (this.addestra && LIBERI.has(S)) this.stato = 'vaga';          // manichino delle prove: incassa e basta
    else if (S === 'vaga') this._vaga(dt, G);
    else if (S === 'avvista') { this.ruota(this.versoDi(G), 3, dt); if (this.st > 0.75) this.vai('segue'); }
    else if (S === 'segue') this._segue(dt, G);
    else if (S === 'gira') this._gira(dt, G);
    else if (S === 'entra') this._entra(dt, G);
    else if (S === 'attacca') this._attacca(dt, G);
    else if (S === 'pausa') { if (this.st > 0.35) this.ruota(this.versoDi(G), 2, dt); if (this.st > this.attesa) this.vai('gira'); }
    else if (S === 'colpito') { this.avanza(dt); if (this.t >= this.mossa.cancel) { this.finisci(0.2); this.attesa = 0.3; this.vai('pausa'); } }
    // resta scoperto in ginocchio finché dura l'occasione, poi si tira su col resto della sua mossa
    else if (S === 'sbilanciato') { const A = this.dati(this.mossa.nome).aperto, tiene = A && this.t > A[1] - 0.25; this.avanza(dt * (tiene ? 0.1 : 1)); if (this.st > N.sbilanciato) this.vai('rialza'); }
    else if (S === 'rialza') { this.avanza(dt); if (this.t >= this.mossa.cancel) { this.finisci(0.25); this.attesa = 0.2; this.vai('pausa'); } }
    else if (S === 'preso') { this._trafitto(dt); this.ruota(this.versoDi(G), 8, dt); if (this.t >= this.mossa.durata - 0.01) { if (this.ha('E_Rialza')) { this.avvia('E_Rialza', { dissolvi: 0.12 }); this.vai('rialza'); } else { this.finisci(0.2); this.attesa = 0.4; this.vai('pausa'); } } }
    else if (S === 'morto') return this._sfuma(dt);
    if (LIBERI.has(S) || S === 'nasce') { this._aggira(dt); this._cammina(dt); }
    p.guarda = this.inCaccia && this.stato !== 'sbilanciato' && this.stato !== 'preso'; if (p.guarda) G.p.punto('Head', p.sguardo);
    if (this.inCaccia && !G.vivo) { this.inCaccia = false; this.meta = null; if (LIBERI.has(this.stato)) this.vai('vaga'); }
    p.anim.dissolvi(dt); this.posa(dt);
  }
  // piantato contro una colonna: scivola di lato per un po'; se anche lì non passa, prova dall'altra parte
  _aggira(dt) {
    const v = Math.hypot(...this.vuole), fatto = Math.hypot(this.pos.x - this.prima.x, this.pos.z - this.prima.z); this.prima.copy(this.pos); if (!this.inCaccia) return;
    this.blocco = v > 0.3 && fatto < v * dt * 0.35 ? this.blocco + dt : Math.max(0, this.blocco - dt * 2);
    if (this.blocco > 0.45) { this.blocco = 0; if (this.scansa > 0) this.latoScansa *= -1; else this.latoScansa = this.lato; this.scansa = caso(1.3, 2.4); }
    if (this.scansa > 0) { this.scansa -= dt; this.vuole = [v * 0.12, this.latoScansa * Math.max(v, 0.7)]; }
  }
  // vuole = velocità nel riferimento del corpo [avanti, sinistra]; l'andatura cambia piano, come chi è pesante
  _cammina(dt) {
    const k = 1 - Math.exp(-5 * dt); this.vloc[0] += (this.vuole[0] - this.vloc[0]) * k; this.vloc[1] += (this.vuole[1] - this.vloc[1]) * k; const s = Math.sin(this.ry), c = Math.cos(this.ry), [f, l] = this.vloc;
    this.pos.x += (s * f + c * l) * dt; this.pos.z += (c * f - s * l) * dt; this.p.anim.cammina(dt, f / this.p.scala, l / this.p.scala, this.inCaccia ? 1 : 0, true);
    if (this.p.anim.piedeGiu()) this.m.suoni.suona('nemico_passo', { pos: this.pos, vol: 0.6 });
  }
  _vede(G) {
    if (!G.vivo || G.stato === 'riposo') return false; const d = this.distanza(G); if (d < N.udito) return true; if (d > N.vista || Math.abs(giro(this.versoDi(G) - this.ry)) > N.arcoVista) return false;
    const a = this.p.punto('Head', new THREE.Vector3()), b = G.p.punto('Head', _v); return this.m.arena.vista(a, b, 0.05) >= a.distanceTo(b) - 0.3;
  }
  avvista() { if (this.inCaccia || !this.vivo) return; this.inCaccia = true; this.pazienza = caso(...this.d.pazienza); this.m.suoni.suona('nemico_avviso', { pos: this.pos }); if (LIBERI.has(this.stato)) this.vai('avvista'); }
  _vaga(dt, G) {
    if (this._vede(G)) { this.avvista(); for (const n of this.m.nemici) if (n !== this && n.vivo && this.distanza(n) < 8) n.avvista(); return; }
    if (!this.meta) { if (this.st < this.attesa) return; const a = caso(0, Math.PI * 2), r = caso(0.8, 2.6); this.meta = { x: this.casa.x + Math.sin(a) * r, z: this.casa.z + Math.cos(a) * r }; this.st = 0; }
    const d = Math.hypot(this.meta.x - this.pos.x, this.meta.z - this.pos.z); this.ruota(Math.atan2(this.meta.x - this.pos.x, this.meta.z - this.pos.z), 1.4, dt); this.vuole = [this.d.vaga, 0];
    if (d < 0.4 || this.st > 6) { this.meta = null; this.st = 0; this.attesa = caso(2, 4.5); }
  }
  // attacca uno per volta: chi ha il turno entra, gli altri girano al largo
  _turno() { return !this.m.nemici.some((n) => n !== this && n.vivo && n.occupato) && this.m.tempo - (this.m.ultimoAttacco || -9) > 0.7; }
  _segue(dt, G) {
    const d = this.distanza(G); this.ruota(this.versoDi(G), N.girare, dt); const lib = this.m.nemici.some((n) => n !== this && n.vivo && n.distanza(this) < 1.3) ? this.lato * 0.4 : 0; this.vuole = [this.d.cammina, lib];
    if (d > N.perso) { this.inCaccia = false; this.vai('vaga'); } else if (d < N.anello + 0.3) { this.vai('gira'); this.pazienza = caso(...this.d.pazienza); }
  }
  _gira(dt, G) {
    const d = this.distanza(G); this.ruota(this.versoDi(G), N.girare, dt); const r = limita((d - N.anello) * 1.2, -0.7, 0.8); this.vuole = [r, this.lato * 0.62]; if (this.st > 2.4) { this.st = 0; if (caso() < 0.45) this.lato *= -1; }
    this.pazienza -= dt; if (d > N.anello + 1.6) return this.vai('segue');
    if (this.pazienza <= 0 && G.vivo && this._turno()) this._scegli(d);
  }
  _scegli(d) {
    let tot = 0; const L = []; for (const n in N.colpi) { const c = N.colpi[n]; if (d < c.da - 0.2) continue; const w = c.peso * (n === this.ultimo ? 0.35 : 1); tot += w; L.push([n, w]); }
    let r = caso(0, tot); this.scelto = L[0][0]; for (const [n, w] of L) if ((r -= w) <= 0) { this.scelto = n; break; } this.ultimo = this.scelto; this.vai('entra');
  }
  _entra(dt, G) {
    const d = this.distanza(G), c = N.colpi[this.scelto]; this.ruota(this.versoDi(G), N.girare * 1.2, dt); this.vuole = [this.d.cammina * 1.25, 0];
    if (d <= c.a) this._parti(); else if (this.st > 1.8) { this.pazienza = 0.4; this.vai('segue'); }
  }
  _parti() { const c = N.colpi[this.scelto]; this.avvia(this.scelto, { dissolvi: 0.16, colpo: { ...c, danno: c.danno * this.d.danno, suono: 'fendente_pesante', tono: 0.9 } }); this.vai('attacca'); this.vloc = [0, 0]; }
  _attacca(dt, G) {
    const m = this.mossa, t = this.t; if (t < m.strike[0] - N.lasciaSeguire) this.ruota(this.versoDi(G), N.seguire, dt); this.avanza(dt, this.distanza(G) < 1.05 ? 0 : 1, [G]); if (this.mossa !== m) return;
    if (this.t >= m.cancel) {
      this.m.ultimoAttacco = this.m.tempo;
      if (caso() < this.d.doppio && this.distanza(G) < 2.6 && !this.fattoDoppio) { this.fattoDoppio = true; this.scelto = m.nome === 'E_Atk2' ? 'E_Atk1' : 'E_Atk2'; return this._parti(); }
      this.fattoDoppio = false; this.finisci(0.25); this.attesa = caso(...this.d.pausa); this.pazienza = caso(...this.d.pazienza); this.vai('pausa');
    }
  }
  // ---------- colpi presi ----------
  passoMossa() { this.m.suoni.suona('nemico_passo', { pos: this.pos, vol: 0.5 }); }
  parato() { this.scia(false); this.avvia(this.ha('E_Stagger') ? 'E_Stagger' : 'E_Hit', { dissolvi: 0.07 }); this.vai('sbilanciato'); this.m.suoni.suona('nemico_colpito', { pos: this.pos }); }
  // infilzato: la sua clip va al passo di quella del giocatore. La lama entra (`effetto`) mentre lui affonda ed esce (`sfila`) mentre lui strappa
  preso(sua) {
    const e = this.ha('E_Riposte') ? this.dati('E_Riposte') : null; this.scia(false); this.vai('preso'); if (!e) { this.avvia('E_Hit', { dissolvi: 0.1 }); this.trafitto = null; return; }
    this.avvia('E_Riposte', { dissolvi: 0.14 }); this.trafitto = { sua, punti: [[0, 0], [sua.affondo[0] + 0.06, e.effetto], [sua.strike[0] - 0.03, e.sfila ?? e.effetto + 0.5]] };
  }
  _trafitto(dt) {
    const T = this.trafitto; let r = 1; if (T) { const t = T.sua.strato.t, P = T.punti; let i = 0; while (i < P.length && t >= P[i][0]) i++; if (i < P.length) { const [a, b] = [P[i - 1], P[i]]; r = limita((a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]) - this.t) / dt, 0, 3); } }
    this.mossa.ritmo = r; this.avanza(dt);
  }
  subisci({ danno, equilibrio, spinta, dir, critico }) {
    if (this.stato === 'nasce' && this.st < N.nascita * 0.6) return 'schivato'; if (!this.inCaccia) { danno *= this.stato === 'vaga' ? 1.3 : 1; this.avvista(); }
    this.vita -= danno; this.equilibrioT = 0; const prepara = this.stato === 'attacca' && this.t < this.mossa.strike[1]; this.equilibrio -= equilibrio * (prepara ? this.d.equilibrio / (this.d.equilibrio + N.corazza) : 1);
    if (this.vita <= 0) { this.vita = 0; this._muori(dir, spinta); return 'morto'; }
    if (critico || this.stato === 'sbilanciato' || this.equilibrio <= 0) { this.equilibrio = this.d.equilibrio; this.vloc = [0, 0]; if (this.stato !== 'preso' || this.mossa.nome !== 'E_Riposte') { this.reagisci('E_Hit', dir, spinta); this.vai('colpito'); } this.m.suoni.suona('nemico_colpito', { pos: this.pos }); return 'interrotto'; }
    this.spinta.copy(dir).multiplyScalar(spinta * 0.35); return 'colpito';
  }
  // trafitto a morte: finisce in ginocchio con la sua mossa, e da lì cade in avanti
  _muori(dir, spinta) {
    this.vivo = false; this.inCaccia = false; this.morteDa = 0; this.crolla = this.stato === 'preso' && this.mossa.nome === 'E_Riposte'; if (!this.crolla) this.reagisci('E_Dead', dir, spinta, 0.1); this.vai('morto'); this.p.guarda = false; this.m.suoni.suona('nemico_morte', { pos: this.pos }); this.m.caduto(this);
  }
  _sfuma(dt) {
    if (this.crolla) { this._trafitto(dt); if (this.t >= this.mossa.durata - 0.01) { this.crolla = false; const m = this.avvia('E_Dead', { dissolvi: 0.14 }), t = N.crolloDa; m.strato.t = m.strato.tP = t; this.morteDa = this.st - t; } this.p.anim.dissolvi(dt); this.posa(dt); return; }
    const da = this.mossa.durata * 0.8 + N.cenereDopo, t0 = this.t, k = (this.st - this.morteDa - da) / N.cenereDura; this.avanza(dt); for (const [q, v] of N.tonfi) if (t0 < q && this.t >= q) this.m.suoni.suona(v > 0.5 ? 'caduta' : 'nemico_passo', { pos: this.pos, vol: v > 0.5 ? v : 1 }); this.p.anim.dissolvi(dt); this.posa(dt);
    if (k > 0) { if (!this.cenere) { this.cenere = true; this.m.effetti.cenere(this.p.punto('Hips', new THREE.Vector3()), 0.5); for (const x of this.p.maglie) x.castShadow = false; } this.p.uniformi.cenere.value = Math.min(1, k); if (k >= 1) this.via = true; }
  }
  libera() { this.scia(false); if (this.fxScia.libera) this.fxScia.libera(); this.p.libera(); }
}
