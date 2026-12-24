// Il protagonista: movimento con peso, mosse con impegno, resistenza, fiale, lama accesa, cura, parata, morte.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { limita, misto, smorza, giro, verso } from './util.js';
import { Attore } from './combattimento.js';

const C = CONFIG.giocatore, V = () => new THREE.Vector3(), _v = V(), _w = V(), _u = V();
const CATENA = ['L1', 'L2', 'L3'], APRE = new Set([...CATENA, 'RollAtk']);      // dopo il colpo d'uscita dalla capriola si prosegue col secondo fendente

export class Giocatore extends Attore {
  constructor(mondo, pers) {
    super(mondo, pers, C.raggio);
    this.vita = this.vitaMax = C.vita; this.resistenza = C.resistenza; this.recupero = 0; this.recuperoT = 0;
    this.stato = 'libero'; this.coda = null; this.tempo = 0; this.sforzo = -9; this.capriolaT = -9; this.esausto = false; this.corre = false;
    this.fiale = CONFIG.fiale.quante; this.inMano = null; this.lama = 0; this.catena = 0; this.catenaT = -9; this.fialaT = -1; this.rese = 0; this.sicuro = 0; this.versa = 0; this.bersaglio = null; this.quieteT = 0;
    this.leva = V(); this.levaForza = 0; this.vloc = [0, 0]; this.allerta = false;
    const fx = mondo.effetti, p = pers; this.lume = fx.accompagna(() => p.radice.position, { forza: CONFIG.lume.gioco }); this._fondina();
    this.fxLama = fx.lama(p.spada, { da: new THREE.Vector3(0, CONFIG.lama.da, 0), a: new THREE.Vector3(0, CONFIG.lama.a, 0), larga: CONFIG.lama.larga });
    const a = V(), b = V(); this.fxScia = fx.scia(() => p.suLama(CONFIG.lama.da + 0.35, a), () => p.suLama(CONFIG.lama.a, b), {});
  }

  // ---------- comandi ----------
  evento(a, giu) {
    if (a === 'capriola') { if (giu) this.capriolaT = this.tempo; else if (this.tempo - this.capriolaT < C.tieniCorsa) this.coda = { a, t: this.tempo }; return; }
    // fiala: tocco breve si beve, tenuto accende la lama
    if (a === 'cura') { if (giu) this.fialaT = this.tempo; else if (this.fialaT >= 0) { this.fialaT = -1; this.coda = { a, t: this.tempo }; } return; }
    if (!giu) return;
    if (a === 'aggancio') this.m.aggancio.premi(); else if (a === 'usa') this.usa(); else if (a !== 'pausa' && a !== 'passo') this.coda = { a, t: this.tempo };
  }
  _leggiLeva() {
    // agganciato: «avanti» è verso il nemico, anche se la camera sta di fianco
    const [x, y] = this.m.comandi.leva, n = this.bersaglio, a = n ? Math.atan2(this.pos.x - n.pos.x, this.pos.z - n.pos.z) : this.m.camera.giro, s = Math.sin(a), c = Math.cos(a);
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
    const segue = (this.stato === 'attacco' && m && APRE.has(m.nome)) || this.tempo - this.catenaT < C.graziaCatena;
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
    if (this.fiale < 1) { this.m.ui.avviso('Fiale finite'); return false; } if (this.vita >= C.vita) { this.m.ui.avviso('Non sei ferito'); return false; }
    this.avvia('Cura', { dissolvi: 0.14 }); this.stato = 'cura'; return true;
  }
  _accendi() {
    if (this.lama > 0) { this.m.ui.avviso('La lama arde già'); return false; } if (this.fiale < 1) { this.m.ui.avviso('Fiale finite'); return false; }
    this.avvia('Accendi', { dissolvi: 0.14, colpo: { ...C.colpi.Accendi } }); this.stato = 'accendi'; return true;
  }
  _rispondi(n) {
    const m = this.avvia('Riposte', { dissolvi: 0.1, colpo: { ...C.colpi.Riposte, danno: C.colpi.Riposte.danno * C.colpi.Riposte.critico * (this.lama > 0 ? C.lama.danno : 1) } }); if (!m) return false;
    const R = this.dati('Riposte'); this.stato = 'risposta'; m.preda = n; m.dato = m.entrata = false; m.affondo = R.affondo || [m.strike[0], m.strike[0]]; m.posto = C.risposta.posto; n.preso(m); this.m.camera.vicino(m.strike[1]); this.coda = null; return true;
  }
  usa() {
    const L = this.m.arena.lanterna; if (this.stato !== 'libero' || Math.hypot(L.pos.x - this.pos.x, L.pos.z - this.pos.z) > 2.4) return;
    if (this.m.nemici.some((n) => n.vivo && n.inCaccia)) { this.m.ui.avviso('Non con loro addosso'); return; }
    this.stato = 'riposo'; this.riposoT = 0; this.bersaglio = null; const giu = this.ha('RestIn'); this.strato = this.p.anim.suona(giu ? 'RestIn' : 'Rest', { dissolvi: giu ? 0.2 : 0.45, giro: !giu }); this.m.riposa();
  }

  alzati(dissolvi = 0.6) { if (this.ha('RestOut')) { this.avvia('RestOut', { dissolvi: 0.15 }); this.stato = 'rialza'; } else { this.stato = 'libero'; this.p.anim.base(dissolvi); } }

  // ---------- fiale ----------
  // ogni fiala sta nella fondina, nel pugno o non c'è. inMano: null, 'piena' (se lo colpiscono torna al cinturone), 'vuota' (cade e si rompe)
  _fondina() { const p = this.p, n = this.fiale - (this.inMano === 'piena' ? 1 : 0); p.fiale.forEach((o, i) => p.mostra(o, i < n)); p.mostra(p.fialaMano, !!this.inMano); }
  mettiFiale(n) { this.fiale = limita(n, 0, CONFIG.fiale.quante); this._fondina(); }
  rendiFiala() { if (!this.vivo || this.fiale >= CONFIG.fiale.quante) return false; this.mettiFiale(this.fiale + 1); this.m.suoni.suona('fiala_prendi', { pos: this.pos }); return true; }
  _consuma(resta) { if (this.fiale < 1) return false; this.fiale--; this.inMano = resta; this._fondina(); return true; }
  // la vuota vola via dalla sua sinistra e si rompe sul pavimento
  _getta() {
    if (!this.inMano) return; const vuota = this.inMano === 'vuota', s = Math.sin(this.ry), c = Math.cos(this.ry); this.p.punto('FialaMano', _u); this.inMano = null; this._fondina(); if (!vuota || !this.p.fialaMano) return;
    this.m.effetti.getta(_u, _v.set(c * 2.3 - s * 0.5, 0.5, -s * 2.3 - c * 0.5), (q) => this.m.suoni.suona('fiala_terra', { pos: q }));
  }
  avvia(nome, o) { this._getta(); return super.avvia(nome, o); }
  finisci(d) { this._getta(); super.finisci(d); }
  spegniLama() { this.lama = 0; this.fxLama.livello = 0; this.fxLama.fronte = 0; this.fxScia.fuoco(false); if (this.ciclo && this.ciclo.ferma) this.ciclo.ferma(); this.ciclo = null; }
  accendiLama() { this.lama = C.lama.dura; this.rese = 0; this.fxLama.livello = 1; if (!(this.mossa && this.mossa.fuoco)) { this.fxLama.fronte = 0; this.m.suoni.suona('lama_accendi', { pos: this.pos }); } this.fxScia.fuoco(true); this.ciclo = this.m.suoni.suona('lama_brucia', { pos: this.pos, vol: 0.6 }); }

  // un nemico è caduto: con la lama accesa la sua ultima brace riempie una fiala (due al massimo per accensione), e chi è a mani vuote ne ritrova una
  haUcciso(n) {
    if (this.lama > 0 ? this.rese >= CONFIG.fiale.rese : this.fiale > 0) return; if (this.fiale >= CONFIG.fiale.quante) return; if (this.lama > 0) this.rese++;
    const da = n.p.punto('Spine', V()); this.m.effetti.viaggia(() => da, () => this.p.punto(this.p.fiale.length ? 'Fiala2' : 'Hips', _w), CONFIG.fiale.viaggio, () => this.rendiFiala());
  }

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
    this.spinta.copy(dir).multiplyScalar(spinta); this.m.suoni.suona('colpito', { pos: this.pos }); this.m.ui.ferita(danno); this.coda = null; this.fialaT = -1; if (this.lama <= 0) this.fxLama.livello = 0; this.catena = 0; this.vel.set(0, 0, 0);
    if (this.vita <= 0) { this._muori(); return 'morto'; }
    const giu = danno >= C.danno.cadutaDa; if (giu) this.ry = this.versoDi(chi); this.reagisci(giu ? 'Knockdown' : danno >= C.danno.forteDa && this.ha('HitForte') ? 'HitForte' : 'Hit', dir, spinta); this.stato = giu ? 'terra' : 'colpito'; if (giu) { this.sicuro = 9; this.m.suoni.suona('caduta', { pos: this.pos, ritardo: 0.35 }); } return 'colpito';
  }
  _muori() { this.vivo = false; this.recupero = 0; this.stato = 'morto'; this.morteT = 0; this.avvia('Dead', { dissolvi: 0.08 }); this.bersaglio = null; this.spegniLama(); this.m.suoni.suona('morte', { pos: this.pos }); this.m.morto(); }
  rinasci(p) {
    this.vivo = true; this.vita = C.vita; this.resistenza = C.resistenza; this.recupero = 0; this.versa = 0; this.stato = 'libero'; this.mossa = null; this.coda = null; this.fermo = 0; this.sicuro = 1; this.vel.set(0, 0, 0); this.spinta.set(0, 0, 0); this.velGiro = 0; this.spegniLama(); this.inMano = null; this.mettiFiale(CONFIG.fiale.quante);
    this.ry = p.ry; this.p.metti(p.x, this.m.arena.suolo(p.x, p.z), p.z, p.ry); this.p.anim.base(0); this.p.anim.dissolvi(0);
  }

  // ---------- un passo di logica ----------
  passo(dt) {
    this.p.inizioPasso(); this.tempo += dt; this._leggiLeva();
    if (this.fermo > 0) { this.fermo -= dt; return; }
    const m = this.mossa, S = this.stato;
    if (this.sicuro > 0) this.sicuro -= dt;
    this._cali(dt); if (this.fialaT >= 0 && this.tempo - this.fialaT > C.tieniFiala) { this.fialaT = -1; this.coda = { a: 'lama', t: this.tempo }; }
    if (S === 'libero') { if (!this._prova()) this._muovi(dt); }
    else if (S === 'morto') this._passoMorte(dt);
    else if (S === 'riposo') { this.strato.t += dt; if (this.strato.nome === 'RestIn' && this.strato.t >= this.strato.dur) this.strato = this.p.anim.suona('Rest', { dissolvi: 0.12, giro: true }); this.riposoT += dt; this.vel.set(0, 0, 0); if (this.riposoT > 1.7 && (this.levaForza > 0.3 || this.coda)) { this.coda = null; this.alzati(); } }
    else this._passoMossa(dt, m);
    this.p.occhiChiusi = S === 'morto' ? (this.morteT > C.morte.occhi * this.mossa.durata ? 1 : 0) : S === 'riposo' ? 0.35 : 0; this._passi(); this._testa(dt); this.p.anim.dissolvi(dt); this.posa(dt);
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
    const t1 = this.t, ora = (q) => q !== undefined && t < q && t1 >= q; if (m.fuoco) this._strofina(m.fuoco, t1);
    if (ora(m.prende)) { this.inMano = 'piena'; this._fondina(); this.m.suoni.suona('fiala_prendi', { pos: this.pos }); if (S === 'cura') this.m.suoni.suona('fiala_stappa', { pos: this.pos, ritardo: 0.22 }); }
    if (ora(m.rompe)) this._rompe();
    if (S === 'cura' && ora(m.effetto - 0.12)) this.m.suoni.suona('fiala_bevi', { pos: this.pos });
    if (ora(m.effetto)) this._effetto(S);
    if (ora(m.lascia)) this._getta();
    if (S === 'terra') { if (t1 >= m.cancel) { this.avvia('GetUp', { dissolvi: 0.15 }); this.stato = 'rialza'; this.sicuro = this.dati('GetUp').cancel + 0.15; } return; }
    // annullare si può solo dopo cancel: prima ci si impegna
    if (m.catena !== undefined && t1 >= m.catena && t1 < m.cancel && this.coda && this.coda.a === 'leggero' && this._prova()) return;
    if (t1 >= m.cancel) {
      if (S === 'attacco' && APRE.has(m.nome)) this.catenaT = this.tempo; if (S === 'schiva') this.capriolaFine = this.tempo;
      if (this._prova()) return; if (this.levaForza > 0.15 || t1 >= m.durata) this._libera(t1 >= m.durata ? 0.2 : 0.15);
    }
  }
  _libera(d) { const v = this.stato === 'schiva' ? 0.75 : 0.3; this.stato = 'libero'; this.vel.multiplyScalar(this.levaForza > 0.15 ? v : 0.2); this.finisci(d); }
  // il palmo corre sulla lama bagnata e il fuoco lo segue dalla guardia alla punta: tempi dal json [[t, quanto]]
  _strofina(F, t) { let v = 0; for (let i = 0; i < F.length; i++) if (t >= F[i][0]) { const n = F[i + 1]; v = n ? misto(F[i][1], n[1], limita((t - F[i][0]) / (n[0] - F[i][0]), 0, 1)) : F[i][1]; } this.fxLama.fronte = v; if (v > 0) this.fxLama.livello = 1; }
  // pesante tenuto: la clip rallenta quasi ferma nel punto di carica, finché si lascia o è pieno
  _carica(dt, m, t) {
    if (!this.m.comandi.giu.pesante) m.tenuto = false; else if (t >= m.carica) { m.caricaT += dt; m.ritmo = C.carica.lento; if (m.caricaT >= C.carica.tempo) { m.tenuto = false; this.p.trema = 0.08; this.m.suoni.suona('armatura', { pos: this.pos, vol: 1, tono: 0.8 }); } }
    if (!m.tenuto) { const k = limita(m.caricaT / C.carica.tempo, 0, 1); m.ritmo = 1; m.colpo.danno *= 1 + k * C.carica.danno; m.colpo.equilibrio *= 1 + k * C.carica.equilibrio; this.ultimaCarica = k; }
  }
  _passoRisposta(dt, m) {
    const n = m.preda, a = this.versoDi(n), d = this.distanza(n), t = this.t, dentro = m.affondo[0] + 0.05; this.ruota(a, 18, dt, 300);
    // ci si mette alla distanza giusta mentre si carica; da quando il piede è piantato non si scivola più
    if (t < m.affondo[0]) { const k = 1 - Math.exp(-14 * dt), s = (d - m.posto) * k; this.pos.x += Math.sin(a) * s; this.pos.z += Math.cos(a) * s; }
    m.dist = 0; m.avanza = null; this.avanza(dt);
    if (!m.entrata && this.t >= dentro) {
      m.entrata = true; const T = this.m, q = this.doveTocca(n), dir = _w.set(Math.sin(a), 0, Math.cos(a)); T.effetti.impatto(q, dir, this.lama > 0 ? 'fuoco' : 'corpo'); T.suoni.suona('lama_carne', { pos: q, tono: 0.85 });
      this.fermo = n.fermo = C.risposta.fermo; n.p.trema = C.risposta.fermo; n.p.uniformi.colpo.value = 0.7; T.camera.scossa(0.2); T.comandi.vibra(30);
    }
    if (!m.dato && this.t >= m.strike[0]) { m.dato = true; this.scia(false); this.m.combat.colpo(this, n, this.doveTocca(n), m); }
    if (this.t >= m.cancel && (this._prova() || this.levaForza > 0.15 || this.t >= m.durata)) { if (this.mossa === m) this._libera(0.18); }
  }
  // la fiala schiacciata sulla lama, un palmo sopra la guardia
  _rompe() {
    if (!this._consuma(null)) return; const T = this.m, q = this.p.suLama(CONFIG.lama.da + 0.06, _u); T.effetti.vetro(q, _v.set(Math.sin(this.ry), 0.5, Math.cos(this.ry))); T.effetti.brace(q, 6);
    T.suoni.suona('fiala_rompi', { pos: this.pos }); T.suoni.suona('lama_accendi', { pos: this.pos }); this.fermo = Math.max(this.fermo, 0.035);
  }
  _effetto(S) {
    const T = this.m;
    if (S === 'cura') { if (!this._consuma('vuota')) return; this.versa = C.vita * C.cura.quota; this.lume.scalda(1); T.suoni.suona('cura', { pos: this.pos, vol: 0.8 }); T.effetti.brace(this.p.punto('Spine', _w), 9); }
    else if (this.mossa.rompe !== undefined || this._consuma(null)) this.accendiLama();
  }
  _passoMorte(dt) { this.morteT += dt; if (this.morteT > C.morte.visiera * this.mossa.durata) this.visiera(0); const S = this.mossa.strato, t0 = S.t; S.t = Math.min(this.mossa.durata, t0 + dt); this.vel.set(0, 0, 0); const q = this.mossa.effetto; if (q && t0 < q && S.t >= q) { this.m.suoni.suona('caduta', { pos: this.pos }); this.m.camera.scossa(0.14); this.m.effetti.polvere(this.p.punto('Hips', _u), 1); } }
  passoMossa() { this._orma(0.45); }
  _passi() { if (this.stato === 'libero' && this.p.anim.piedeGiu()) this._orma(limita(this.vel.length() / 6, 0.25, 1)); }
  _orma(forte) {
    const T = this.m, su = T.arena.superficie(this.pos.x, this.pos.z);
    T.suoni.suona('passo_' + su, { pos: this.pos, vol: forte }); T.suoni.suona('armatura', { pos: this.pos, vol: forte * 0.4 }); T.effetti.passi(this.pos, su);
  }
  _testa(dt) {
    const p = this.p; let n = this.bersaglio; if (!n) { let md = 8; for (const e of this.m.nemici) if (e.vivo && e.inCaccia && this.distanza(e) < md) { md = this.distanza(e); n = e; } }
    this.allerta = !!this.bersaglio || this.m.nemici.some((e) => e.vivo && e.inCaccia && this.distanza(e) < 14); p.guarda = !!n && this.stato !== 'schiva' && this.stato !== 'morto' && this.stato !== 'terra' && this.stato !== 'riposo' && this.stato !== 'cura'; if (n) n.p.punto('Head', p.sguardo);
    if (!this.vivo) return; const mv = this.mossa && this.mossa.visiera; if (mv && this.t >= mv[0] && this.t < mv[1]) { this.quieteT = 0; this.visiera(0); return; }      // si alza per bere
    // visiera: giù se c'è pericolo, su dopo un po' di quiete e da fermo
    if (this.allerta) { this.quieteT = 0; this.visiera(1); } else { this.quieteT += dt; if (this.stato === 'riposo' || (this.quieteT > CONFIG.visiera.attesa && this.vel.length() < 0.2 && this.stato === 'libero')) this.visiera(0); }
  }
  visiera(giu) { if (this.p.visieraVuole === giu) return; this.p.visieraVuole = giu; this.m.suoni.suona(giu ? 'visiera_giu' : 'visiera_su', { pos: this.pos, vol: 0.7 }); }
}
