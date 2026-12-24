// Il protagonista: movimento con peso, mosse con impegno, resistenza, ceri, lama accesa, cura, parata, morte.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { limita, misto, smorza, giro, verso } from './util.js';
import { Attore } from './combattimento.js';

const C = CONFIG.giocatore, V = () => new THREE.Vector3(), _v = V(), _w = V();
const CATENA = ['L1', 'L2', 'L3'];

export class Giocatore extends Attore {
  constructor(mondo, pers) {
    super(mondo, pers, C.raggio);
    this.vita = this.vitaMax = C.vita; this.resistenza = C.resistenza; this.recupero = 0; this.recuperoT = 0;
    this.stato = 'libero'; this.coda = null; this.tempo = 0; this.sforzo = -9; this.capriolaT = -9; this.esausto = false; this.corre = false;
    this.ceri = 3; this.lama = 0; this.catena = 0; this.catenaT = -9; this.candelaT = -1; this.riaccesi = 0; this.sicuro = 0; this.versa = 0; this.bersaglio = null; this.quieteT = 0;
    this.leva = V(); this.levaForza = 0; this.vloc = [0, 0]; this.allerta = false;
    const fx = mondo.effetti, p = pers, spalla = p.o.LeftSpallaccio || p.o.LeftShoulder;
    this.fiamme = p.ceri.map((c) => fx.fiammella(c, { alta: 0.065, larga: 0.024 })); this.fiamme.forEach((f) => f.accendi());
    this.luce = fx.luceCeri(p.ceri[1] || spalla); this.luce.imposta(3);
    this.fxLama = fx.lama(p.spada, { da: new THREE.Vector3(0, CONFIG.lama.da, 0), a: new THREE.Vector3(0, CONFIG.lama.a, 0), larga: CONFIG.lama.larga });
    const a = V(), b = V(); this.fxScia = fx.scia(() => p.suLama(CONFIG.lama.da + 0.35, a), () => p.suLama(CONFIG.lama.a, b), {});
  }

  // ---------- comandi ----------
  evento(a, giu) {
    if (a === 'capriola') { if (giu) this.capriolaT = this.tempo; else if (this.tempo - this.capriolaT < C.tieniCorsa) this.coda = { a, t: this.tempo }; return; }
    // Candela: tocco breve cura, tenuto accende la lama
    if (a === 'cura') { if (giu) this.candelaT = this.tempo; else if (this.candelaT >= 0) { this.candelaT = -1; this.coda = { a, t: this.tempo }; } return; }
    if (!giu) return;
    if (a === 'aggancio') this.m.aggancio.premi(); else if (a === 'usa') this.usa(); else if (a !== 'pausa' && a !== 'passo') this.coda = { a, t: this.tempo };
  }
  _leggiLeva() {
    const [x, y] = this.m.comandi.leva, a = this.m.camera.giro, s = Math.sin(a), c = Math.cos(a);
    this.leva.set(-s * y + c * x, 0, -c * y - s * x); this.levaForza = Math.min(1, this.leva.length()); if (this.levaForza > 0.01) this.leva.normalize();
  }
  get angoloLeva() { return Math.atan2(this.leva.x, this.leva.z); }
  spendi(n) { this.resistenza = Math.max(0, this.resistenza - n); this.sforzo = this.tempo; }
  puo(n) { if (this.resistenza > 0 || !n) return true; this.m.ui.nega(); return false; }

  _prova() {
    const c = this.coda, m = this.mossa; if (!c || (c.a === 'leggero' && m && m.catena > this.t)) return false; if (this.tempo - c.t > C.coda) { this.coda = null; return false; }
    const fatto = this[{ leggero: '_leggero', pesante: '_pesante', capriola: '_schiva', parata: '_para', cura: '_cura', lama: '_accendi' }[c.a]](); this.coda = null; return fatto;
  }
  // chi colpire: l'agganciato o il più vicino davanti
  _davanti(raggio, arco) {
    const b = this.bersaglio; if (b && b.vivo && this.distanza(b) < raggio) return b;
    let m = null, md = raggio; const a = this.levaForza > 0.2 ? this.angoloLeva : this.ry;
    for (const n of this.m.nemici) if (n.vivo) { const d = this.distanza(n); if (d < md && Math.abs(giro(this.versoDi(n) - a)) < arco) { md = d; m = n; } } return m;
  }
  _attacca(nome, { dissolvi = 0.08 } = {}) {
    const costo = C.costi[nome]; if (!this.puo(costo)) return false; this.spendi(costo);
    const base = C.colpi[nome], fuoco = this.lama > 0 ? CONFIG.giocatore.lama.danno : 1, m = this.avvia(nome, { dissolvi, colpo: { ...base, danno: base.danno * fuoco } }); if (!m) return false;
    this.stato = 'attacco'; m.preda = this._davanti(3.4, 0.9); m.gittata = m.preda ? limita((this.distanza(m.preda) - CONFIG.giocatore.aggancioMagnete.gittata) / (m.dist || 1), 0, 1.4) : 1; return true;
  }
  _leggero() {
    const m = this.mossa, v = this.vel.length();
    const preda = this.m.nemici.find((n) => n.vivo && n.stato === 'sbilanciato' && this.distanza(n) < C.risposta.distanza && Math.abs(giro(this.versoDi(n) - this.ry)) < 1.3); if (preda) return this._rispondi(preda);
    if (this.stato === 'schiva' || this.tempo - this.capriolaFine < C.dopoCapriola) { this.capriolaFine = -9; this.catena = 0; return this._attacca('RollAtk'); }
    if (this.corre && v > this.dati('Run').vel * 0.95) { this.catena = 0; return this._attacca('RunAtk'); }
    const segue = (this.stato === 'attacco' && m && CATENA.includes(m.nome)) || this.tempo - this.catenaT < C.graziaCatena;
    this.catena = segue ? (this.catena + 1) % 3 : 0; return this._attacca(CATENA[this.catena], { dissolvi: segue ? 0.12 : 0.09 });
  }
  _pesante() { this.catena = 0; const ok = this._attacca('H', { dissolvi: 0.1 }); if (ok) { this.mossa.caricaT = 0; this.mossa.tenuto = true; this.ultimaCarica = 0; } return ok; }
  _schiva() {
    const via = this.levaForza > 0.2, nome = via ? 'Roll' : 'Backstep'; if (!this.puo(C.costi[nome])) return false; this.spendi(C.costi[nome]);
    // `avanza` del passo indietro è già negativo: si va lungo il proprio avanti
    this.avvia(nome, { dissolvi: 0.07, dir: via ? this.angoloLeva : this.dati(nome).avanza ? null : giro(this.ry + Math.PI) }); this.stato = 'schiva';
    this.m.suoni.suona('capriola', { pos: this.pos, vol: via ? 1 : 0.5 }); this.m.effetti.polvere(this.pos, via ? 0.8 : 0.4); return true;
  }
  _para() { if (!this.puo(C.costi.Parry)) return false; this.spendi(C.costi.Parry); this.avvia('Parry', { dissolvi: 0.06 }); this.stato = 'parata'; return true; }
  _cura() {
    if (this.ceri < 1) { this.m.ui.avviso('Nessun cero acceso'); return false; } if (this.vita >= C.vita) { this.m.ui.avviso('Non sei ferito'); return false; }
    this.avvia('Cura', { dissolvi: 0.14 }); this.stato = 'cura'; return true;
  }
  _accendi() {
    if (this.lama > 0) { this.m.ui.avviso('La lama arde già'); return false; } if (this.ceri < 1) { this.m.ui.avviso('Nessun cero acceso'); return false; }
    this.avvia('Accendi', { dissolvi: 0.14, colpo: { ...C.colpi.Accendi } }); this.stato = 'accendi'; return true;
  }
  _rispondi(n) {
    const m = this.avvia('Riposte', { dissolvi: 0.1, colpo: { ...C.colpi.Riposte, danno: C.colpi.Riposte.danno * C.colpi.Riposte.critico * (this.lama > 0 ? C.lama.danno : 1) } }); if (!m) return false;
    this.stato = 'risposta'; m.preda = n; m.dato = false; n.preso(m.strike[1] + 0.2); this.m.camera.vicino(m.strike[1]); this.coda = null; return true;
  }
  usa() {
    const L = this.m.arena.lanterna; if (this.stato !== 'libero' || Math.hypot(L.pos.x - this.pos.x, L.pos.z - this.pos.z) > 2.4) return;
    if (this.m.nemici.some((n) => n.vivo && n.inCaccia)) { this.m.ui.avviso('Non con loro addosso'); return; }
    this.stato = 'riposo'; this.riposoT = 0; this.bersaglio = null; const giu = this.ha('RestIn'); this.strato = this.p.anim.suona(giu ? 'RestIn' : 'Rest', { dissolvi: giu ? 0.2 : 0.45, giro: !giu }); this.m.riposa();
  }

  alzati(dissolvi = 0.6) { if (this.ha('RestOut')) { this.avvia('RestOut', { dissolvi: 0.15 }); this.stato = 'rialza'; } else { this.stato = 'libero'; this.p.anim.base(dissolvi); } }

  // ---------- ceri ----------
  spegniCero(da = 'spento') { if (this.ceri < 1) return null; const f = this.fiamme[--this.ceri], n = this.p.ceri[this.ceri]; f.spegni(); this.luce.imposta(this.ceri); if (da === 'spento') this.m.suoni.suona('cero_spegni', { pos: this.pos }); return n; }
  accendiCero() { if (this.ceri >= 3) return false; this.fiamme[this.ceri++].accendi(); this.luce.imposta(this.ceri); this.m.suoni.suona('lanterna', { pos: this.pos, vol: 0.5, tono: 1.2 }); return true; }
  mettiCeri(n) { while (this.ceri > n) this.spegniCero('zitto'); while (this.ceri < n) { this.fiamme[this.ceri++].accendi(); } this.luce.imposta(this.ceri); }
  // luce cotta nelle texture: ogni cero illumina la sua parte, con lo stesso respiro della fiamma
  cotta(dt) { const u = this.p.uniformi.ceri.value, t = this.tremito = (this.tremito || 0) + dt; this.fiamme.forEach((f, i) => { const k = 'zyx'[i]; u[k] = smorza(u[k], f.forza * (0.93 + 0.07 * Math.sin(t * (8.3 + i * 1.7)) * Math.sin(t * (3.1 + i))), 9, dt); }); }
  spegniLama() { this.lama = 0; this.fxLama.livello = 0; this.fxLama.fronte = 0; this.fxScia.fuoco(false); if (this.ciclo && this.ciclo.ferma) this.ciclo.ferma(); this.ciclo = null; }
  accendiLama() { this.lama = C.lama.dura; this.riaccesi = 0; this.fxLama.livello = 1; if (!(this.mossa && this.mossa.fuoco)) this.fxLama.fronte = 0; this.fxScia.fuoco(true); this.m.suoni.suona('lama_accendi', { pos: this.pos }); this.ciclo = this.m.suoni.suona('lama_brucia', { pos: this.pos, vol: 0.6 }); }

  // un nemico è caduto: la lama accesa riaccende un cero (due al massimo per accensione), e chi è al buio ne ritrova uno
  haUcciso() { if (this.lama > 0 && this.riaccesi < CONFIG.ceri.riaccesi) { if (this.accendiCero()) this.riaccesi++; } else if (this.ceri === 0) this.accendiCero(); }

  // ---------- colpi dati e presi ----------
  haColpito(danno) { const r = Math.min(this.recupero, danno * C.recupero.quota); this.vita = Math.min(C.vita, this.vita + r); this.recupero -= r; }
  subisci({ chi, danno, equilibrio, spinta, dir }) {
    const m = this.mossa, t = this.t;
    if (!this.vivo || this.sicuro > 0 || this.stato === 'risposta' || this.stato === 'riposo') return 'schivato';
    if (m && m.inv && t >= m.inv[0] && t <= m.inv[1]) return 'schivato';
    if (this.stato === 'parata' && t >= m.finestra[0] && t <= m.finestra[1] && Math.abs(giro(this.versoDi(chi) - this.ry)) < C.parata.arco / 2) {
      chi.parato(); this.fermo = C.parata.fermo; chi.fermo = C.parata.fermo; m.cancel = Math.min(m.cancel, t + 0.14); this.resistenza = Math.min(C.resistenza, this.resistenza + C.parata.resa); this.m.camera.scossa(C.parata.scossa); this.m.ui.avviso('Ora, colpisci', 0.9); return 'parato';
    }
    const prima = this.vita; this.vita = Math.max(0, this.vita - danno); this.recupero = Math.min(C.vita - this.vita, prima - this.vita + this.recupero * 0.4); this.recuperoT = 0; this.sicuro = C.danno.invulnerabile; this.versa = 0;
    this.spinta.copy(dir).multiplyScalar(spinta); this.m.suoni.suona('colpito', { pos: this.pos }); this.m.ui.ferita(danno); this.coda = null; this.candelaT = -1; if (this.lama <= 0) this.fxLama.livello = 0; this.catena = 0; this.vel.set(0, 0, 0);
    if (this.vita <= 0) { this._muori(); return 'morto'; }
    const giu = danno >= C.danno.cadutaDa; if (giu) this.ry = this.versoDi(chi); this.reagisci(giu ? 'Knockdown' : danno >= C.danno.forteDa && this.ha('HitForte') ? 'HitForte' : 'Hit', dir, spinta); this.stato = giu ? 'terra' : 'colpito'; if (giu) { this.sicuro = 9; this.m.suoni.suona('caduta', { pos: this.pos, ritardo: 0.35 }); } return 'colpito';
  }
  _muori() { this.vivo = false; this.recupero = 0; this.stato = 'morto'; this.morteT = 0; this.avvia('Dead', { dissolvi: 0.08 }); this.bersaglio = null; this.spegniLama(); this.m.suoni.suona('morte', { pos: this.pos }); this.m.morto(); }
  rinasci(p) {
    this.vivo = true; this.vita = C.vita; this.resistenza = C.resistenza; this.recupero = 0; this.versa = 0; this.stato = 'libero'; this.mossa = null; this.coda = null; this.fermo = 0; this.sicuro = 1; this.vel.set(0, 0, 0); this.spinta.set(0, 0, 0); this.velGiro = 0; this.spegniLama(); this.mettiCeri(3);
    this.ry = p.ry; this.p.metti(p.x, this.m.arena.suolo(p.x, p.z), p.z, p.ry); this.p.anim.base(0); this.p.anim.dissolvi(0);
  }

  // ---------- un passo di logica ----------
  passo(dt) {
    this.p.inizioPasso(); this.tempo += dt; this._leggiLeva();
    if (this.fermo > 0) { this.fermo -= dt; return; }
    const m = this.mossa, S = this.stato;
    if (this.sicuro > 0) this.sicuro -= dt;
    this._cali(dt); if (this.candelaT >= 0 && this.tempo - this.candelaT > C.tieniCandela) { this.candelaT = -1; this.coda = { a: 'lama', t: this.tempo }; }
    if (S === 'libero') { if (!this._prova()) this._muovi(dt); }
    else if (S === 'morto') this._passoMorte(dt);
    else if (S === 'riposo') { this.strato.t += dt; if (this.strato.nome === 'RestIn' && this.strato.t >= this.strato.dur) this.strato = this.p.anim.suona('Rest', { dissolvi: 0.12, giro: true }); this.riposoT += dt; this.vel.set(0, 0, 0); if (this.riposoT > 1.7 && (this.levaForza > 0.3 || this.coda)) { this.coda = null; this.alzati(); } }
    else this._passoMossa(dt, m);
    this._passi(); this._testa(dt); this.p.anim.dissolvi(dt); this.posa(dt);
  }
  _cali(dt) {
    const lib = this.tempo - this.sforzo > C.attesaRigenera; if (lib && !this.corre) this.resistenza = Math.min(C.resistenza, this.resistenza + C.rigenera * dt);
    if (this.recupero > 0) { this.recuperoT += dt; if (this.recuperoT > C.recupero.tieni) this.recupero = Math.max(0, this.recupero - (C.vita * 0.5 / (C.recupero.fine - C.recupero.tieni)) * dt); }
    if (this.versa > 0) { const q = Math.min(this.versa, (C.vita * C.cura.quota / C.cura.versa) * dt); this.versa -= q; this.vita = Math.min(C.vita, this.vita + q); }
    if (this.lama > 0) { this.lama -= dt; const L = this.fxLama; if (!(this.mossa && this.mossa.fuoco)) L.fronte = Math.min(1, L.fronte + dt * 2.2); L.livello = limita(this.lama / C.lama.sfuma, 0, 1); if (this.lama <= 0) this.spegniLama(); }
    this.p.affanno = smorza(this.p.affanno, 1 - this.resistenza / C.resistenza, 1.5, dt);
  }
  _muovi(dt, freno = 1) {
    const M = this.p.stampo.mosse, giu = this.m.comandi.giu.capriola, l = this.levaForza, b = this.bersaglio;
    if (!giu) this.esausto = false;
    this.corre = giu && this.tempo - this.capriolaT >= C.tieniCorsa && l > 0.3 && !this.esausto && this.resistenza > 0;
    if (this.corre) { this.spendi(C.costi.corsa * dt); if (this.resistenza <= 0) { this.esausto = true; this.corre = false; } }
    let vx = 0, vz = 0; const wa = M.Walk.vel, ru = M.Run.vel; let velo = l < 0.05 ? 0 : l < 0.55 ? misto(wa * 0.6, wa, l / 0.55) : misto(wa, ru, (l - 0.55) / 0.45); if (this.corre) velo = M.Sprint.vel;
    velo *= freno;
    if (b && !this.corre) {
      this.ruota(this.versoDi(b), C.gira, dt, C.spintaGiro);
      if (velo > 0) { const s = Math.sin(this.ry), c = Math.cos(this.ry), f = this.leva.x * s + this.leva.z * c, a = this.leva.x * c - this.leva.z * s, F = f >= 0 ? C.avantiAgganciato : Math.min(C.indietroAgganciato, Math.abs(M.WalkBack.vel) * C.ritmoMassimo), L = Math.min(C.latoAgganciato, M.StrafeL.vel * C.ritmoMassimo); velo = Math.min(velo, 1 / Math.hypot(f / F, a / L)); vx = this.leva.x * velo; vz = this.leva.z * velo; }
    } else if (velo > 0) {
      const d = giro(this.angoloLeva - this.ry); this.ruota(this.angoloLeva, this.corre ? C.giraScatto : C.gira, dt, C.spintaGiro);
      velo *= limita(Math.cos(d) * 1.15, 0.12, 1); vx = Math.sin(this.ry) * velo; vz = Math.cos(this.ry) * velo;       // si va dove si guarda: per invertire si rallenta e si gira
    } else this.ruota(this.ry, C.gira, dt);
    const ex = vx - this.vel.x, ez = vz - this.vel.z, e = Math.hypot(ex, ez), v0 = this.vel.length(), acc = velo >= v0 ? C.accelera : v0 > ru * 1.1 ? C.frenaScatto : C.frena, q = e > 1e-6 ? Math.min(1, (acc * dt) / e) : 0;
    this.vel.x += ex * q; this.vel.z += ez * q; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const s = Math.sin(this.ry), c = Math.cos(this.ry), f = this.vel.x * s + this.vel.z * c, a = this.vel.x * c - this.vel.z * s;
    this.p.peso(dt, (f - this.vloc[0]) / dt, (a - this.vloc[1]) / dt + f * this.velGiro * 0.8); this.vloc = [f, a]; this.p.anim.cammina(dt, f, a, this.allerta ? 1 : 0, false);
  }
  _passoMossa(dt, m) {
    const S = this.stato, t = this.t; let gittata = m.gittata ?? 1; this.corre = false; this.p.peso(dt, 0, 0); this.vloc = [0, 0];
    if (S === 'attacco') {
      const s0 = m.strike[0];
      if (m.tenuto) this._carica(dt, m, t);
      if (m.preda && m.preda.vivo) { if (t < s0 - 0.04) this.ruota(this.versoDi(m.preda), C.aggancioMagnete.giro, dt); if (this.distanza(m.preda) < 1.05) gittata = 0; } else if (t < Math.min(0.16, s0) && this.levaForza > 0.2) this.ruota(this.angoloLeva, C.gira, dt);
    } else if (S === 'schiva' && m.nome === 'Roll') this.ruota(m.dir, 24, dt, 400);
    else if (S === 'risposta') return this._passoRisposta(dt, m);
    else if ((S === 'parata' || S === 'cura' || S === 'accendi') && this.bersaglio) this.ruota(this.versoDi(this.bersaglio), 6, dt);
    if (!m.dist && !m.avanza) { this.vel.multiplyScalar(Math.exp(-12 * dt)); this.pos.addScaledVector(this.vel, dt); }
    this.avanza(dt, gittata, this.m.nemici); if (this.mossa !== m) return;
    const t1 = this.t; if (m.fuoco) this._strofina(m.fuoco, t1);
    if (m.effetto !== undefined && t < m.effetto && t1 >= m.effetto) this._effetto(S);
    if (S === 'terra') { if (t1 >= m.cancel) { this.avvia('GetUp', { dissolvi: 0.15 }); this.stato = 'rialza'; this.sicuro = this.dati('GetUp').cancel + 0.15; } return; }
    // annullare si può solo dopo cancel: prima ci si impegna
    if (m.catena !== undefined && t1 >= m.catena && t1 < m.cancel && this.coda && this.coda.a === 'leggero' && this._prova()) return;
    if (t1 >= m.cancel) {
      if (S === 'attacco' && CATENA.includes(m.nome)) this.catenaT = this.tempo; if (S === 'schiva') this.capriolaFine = this.tempo;
      if (this._prova()) return; if (this.levaForza > 0.15 || t1 >= m.durata) this._libera(t1 >= m.durata ? 0.2 : 0.15);
    }
  }
  _libera(d) { const v = this.stato === 'schiva' ? 0.75 : 0.3; this.stato = 'libero'; this.vel.multiplyScalar(this.levaForza > 0.15 ? v : 0.2); this.finisci(d); }
  // la lama strofinata sul cero prende fuoco dalla guardia alla punta: tempi dal json [[t, quanto]]
  _strofina(F, t) { let v = 0; for (let i = 0; i < F.length; i++) if (t >= F[i][0]) { const n = F[i + 1]; v = n ? misto(F[i][1], n[1], limita((t - F[i][0]) / (n[0] - F[i][0]), 0, 1)) : F[i][1]; } this.fxLama.fronte = v; if (v > 0) this.fxLama.livello = 1; }
  // pesante tenuto: la clip rallenta quasi ferma nel punto di carica, finché si lascia o è pieno
  _carica(dt, m, t) {
    if (!this.m.comandi.giu.pesante) m.tenuto = false; else if (t >= m.carica) { m.caricaT += dt; m.ritmo = C.carica.lento; if (m.caricaT >= C.carica.tempo) { m.tenuto = false; this.p.trema = 0.08; this.m.suoni.suona('armatura', { pos: this.pos, vol: 1, tono: 0.8 }); } }
    if (!m.tenuto) { const k = limita(m.caricaT / C.carica.tempo, 0, 1); m.ritmo = 1; m.colpo.danno *= 1 + k * C.carica.danno; m.colpo.equilibrio *= 1 + k * C.carica.equilibrio; this.ultimaCarica = k; }
  }
  _passoRisposta(dt, m) {
    const n = m.preda, a = this.versoDi(n), d = this.distanza(n), t = this.t; this.ruota(a, 18, dt, 300);
    if (t < m.strike[0]) { const k = 1 - Math.exp(-14 * dt), s = (d - C.risposta.posto) * k; this.pos.x += Math.sin(a) * s; this.pos.z += Math.cos(a) * s; }
    m.dist = 0; m.avanza = null; this.avanza(dt); if (!m.dato && this.t >= m.strike[0]) { m.dato = true; this.scia(false); this.m.combat.colpo(this, n, n.p.punto('Spine', V()), m); }
    if (this.t >= m.cancel && (this._prova() || this.levaForza > 0.15 || this.t >= m.durata)) { if (this.mossa === m) this._libera(0.18); }
  }
  _effetto(S) {
    const da = this.spegniCero('usato'); if (!da) return; const T = this.m;
    if (S === 'cura') { T.suoni.suona('cura', { pos: this.pos }); T.effetti.viaggia(() => _v.setFromMatrixPosition(da.matrixWorld), () => this.p.punto('Spine', _w), C.cura.viaggio, () => { if (this.vivo) this.versa = C.vita * C.cura.quota; }); } else this.accendiLama();
  }
  _passoMorte(dt) { this.morteT += dt; this.mossa.strato.t = Math.min(this.mossa.durata, this.mossa.strato.t + dt); this.vel.set(0, 0, 0); const T = this.mossa.spegni, n = 3 - this.ceri; if (this.ceri > 0 && this.morteT > (T ? T[n] ?? T.at(-1) : C.morte.cero * (n + 1))) this.spegniCero(); }
  passoMossa() { this._orma(0.45); }
  _passi() { if (this.stato === 'libero' && this.p.anim.piedeGiu()) this._orma(limita(this.vel.length() / 6, 0.25, 1)); }
  _orma(forte) {
    const T = this.m, su = T.arena.superficie(this.pos.x, this.pos.z);
    T.suoni.suona('passo_' + su, { pos: this.pos, vol: forte }); T.suoni.suona('armatura', { pos: this.pos, vol: forte * 0.4 }); T.effetti.passi(this.pos, su);
  }
  _testa(dt) {
    const p = this.p; let n = this.bersaglio; if (!n) { let md = 8; for (const e of this.m.nemici) if (e.vivo && e.inCaccia && this.distanza(e) < md) { md = this.distanza(e); n = e; } }
    this.allerta = !!this.bersaglio || this.m.nemici.some((e) => e.vivo && e.inCaccia && this.distanza(e) < 14); p.guarda = !!n && this.stato !== 'schiva' && this.stato !== 'morto' && this.stato !== 'terra' && this.stato !== 'riposo'; if (n) n.p.punto('Head', p.sguardo);
    // visiera: giù se c'è pericolo, su dopo un po' di quiete e da fermo
    if (this.allerta) { this.quieteT = 0; this.visiera(1); } else { this.quieteT += dt; if (this.stato === 'riposo' || (this.quieteT > CONFIG.visiera.attesa && this.vel.length() < 0.2 && this.stato === 'libero')) this.visiera(0); }
  }
  visiera(giu) { if (this.p.visieraVuole === giu) return; this.p.visieraVuole = giu; this.m.suoni.suona(giu ? 'visiera_giu' : 'visiera_su', { pos: this.pos, vol: 0.7 }); }
}
