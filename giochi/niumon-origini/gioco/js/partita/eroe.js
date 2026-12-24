// Chi gioca: camminare, correre, stare bassi, schivare, mirare, cavalcare, prendere colpi.
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { creaAnima } from '../motore/anima.js';
import { U } from '../motore/comune.js';
import { altezza, erbaAlta, suolo } from '../mondo/mappa.js';
import { REGOLE as R } from './dati.js';
import { cammina } from './corpo.js';
import { lim, mix, giraVerso, lisc } from './tempo.js';

const E0 = R.esploratore, C0 = R.cavalcata;
export class Eroe {
  constructor(G) { this.G = G; this.pos = new THREE.Vector3(0, 4, 134); this.vy = 0; this.aria = false; this.giro = Math.PI; this.vel = 0; this.vita = E0.vita; this.fiato = E0.fiato; this.stanco = 0; this.stato = 'libero'; this.t = 0; this.basso = false; this.pBasso = 0; this.mira = 0; this.cavallo = null; this.invul = 0; this.daColpo = 99; this.rumore = 'fermo'; this.nascosto = false; this.passoF = 0; this.dir = new THREE.Vector3(0, 0, -1); this.spinta = new THREE.Vector3(); this.visibile = true; this.comando = null; this.ultimoAsciutto = new THREE.Vector3(0, 4, 134); }
  async veste(id) { const m = await caricaModello(id); this.f?.butta(); this.f = new Figura(m); this.an = creaAnima(this.f); this.G.scena.add(this.f.mesh); this.f.pos.copy(this.pos); }
  get libero() { return this.stato === 'libero'; }
  metti(x, z, giro = this.giro) { this.pos.set(x, this.G.mondo.base(x, z), z); this.giro = giro; this.dir.set(Math.sin(giro), 0, Math.cos(giro)); this.vy = 0; this.aria = false; this.vel = 0; if (this.pos.y > 0.2) this.ultimoAsciutto.copy(this.pos); }
  async sali() {
    const G = this.G; if (this.cavallo || !G.puoCavalcare() || this.aria) return; const m = await caricaModello('cervento'), f = new Figura(m), a = creaAnima(f); f.scala = 1.12; f.u.uDissolvi.value = 1; G.scena.add(f.mesh); this.cavallo = { f, a, salto: 0 }; this.basso = false; G.audio.suona('richiamo'); G.audio.verso('cervento', this.pos); G.comp.rientra(true);
    G.fx.scoppio(this.pos.x, this.pos.y + 0.6, this.pos.z, 14, { f: 22, c1: '#6cc8dc', c2: '#f0ffff', v: 3, gira: 1, fr: 2, da: 0.4, luce: 1 }); G.tempo.anima(0.35, (k) => { f.u.uDissolvi.value = 1 - k; });
  }
  scendi() { const c = this.cavallo; if (!c) return; this.cavallo = null; this.G.fx.scoppio(this.pos.x, this.pos.y + 0.8, this.pos.z, 12, { f: 22, c1: '#6cc8dc', c2: '#f0ffff', v: 3, gira: 1, fr: 2, da: 0.4, luce: 1 }); this.G.tempo.anima(0.25, (k) => { c.f.u.uDissolvi.value = k; }).then(() => c.f.butta()); }
  schiva() {
    const I = this.G.in; if (this.stato !== 'libero' || this.aria) return; if (this.cavallo) { if (!this.aria) { this.vy = C0.salto; this.aria = true; this.G.audio.suona('salto'); } return; } if (this.fiato < 8) { this.G.ui.scuotiFiato(); return; }
    this.fiato = Math.max(0, this.fiato - E0.fiatoSchivata); this.stanco = 0.6; this.stato = 'schiva'; this.t = 0; this.invul = E0.invulnerabile; const d = this._dir(); if (d) { this.dir.copy(d); this.giro = Math.atan2(d.x, d.z); } else this.dir.set(Math.sin(this.giro), 0, Math.cos(this.giro)); this.an.azione('rotola', E0.schivata); this.G.audio.suona('capriola'); this.G.fx.polvere(this.pos.x, this.pos.y, this.pos.z, 4); void I;
  }
  colpisci(danno, da, spinta = 5) {
    if (this.stato === 'ko' || this.stato === 'filmato') return false; if (this.invul > 0) { if (this.stato === 'schiva' && !this._scampata) { this._scampata = true; this.G.scampata(this.pos); } return false; }
    const G = this.G; this.vita -= danno; this.daColpo = 0; this.invul = 0.9; const dx = this.pos.x - da.x, dz = this.pos.z - da.z, l = Math.hypot(dx, dz) || 1; this.spinta.set((dx / l) * spinta, 0, (dz / l) * spinta); this.giro = Math.atan2(-dx, -dz); if (this.cavallo) this.scendi(); this.stato = 'colpito'; this.t = 0; this.an.azione('colpito', 0.5); G.fermaImmagine(0.07); G.lampo(0.35, 1, 0.25, 0.2, 0.18); G.vista.scossa(0.35); G.audio.suona('ahi'); G.fx.colpo('Neutro', { x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z }, 0.8); G.ui.vita(true); if (this.vita <= 0) { this.vita = 0; G.svieni(); } return true;
  }
  _dir() { const I = this.G.in, l = Math.hypot(I.mx, I.my); if (l < 0.12) return null; const y = this.G.vista.yaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y); this._d ||= new THREE.Vector3(); return this._d.set(rx * I.mx - fx * I.my, 0, rz * I.mx - fz * I.my).normalize(); }
  aggiorna(dt) {
    const G = this.G, W = G.mondo, I = G.in, p = this.pos, gioca = G.puoMuovere(); this.t += dt; this.invul = Math.max(0, this.invul - dt); this.daColpo += dt; if (this.stato !== 'schiva') this._scampata = false;
    let vuole = 0, d = null, forza = 0; if (gioca && (this.stato === 'libero')) { d = this._dir(); if (d) forza = I.dito ? I.forzaTocco : Math.min(1, Math.hypot(I.mx, I.my)); }
    if (this.comando) { const c = this.comando, dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz); if (l < 0.15) { this.comando = null; c.fine?.(); } else { this._d ||= new THREE.Vector3(); d = this._d.set(dx / l, 0, dz / l); forza = 0.5; vuole = c.vel || E0.passo; } }
    // fiato
    const scatta = gioca && I.tiene('scatto') && d && !this.basso && this.mira < 0.5 && this.stanco <= 0 && this.fiato > 0; if (scatta) { this.fiato -= E0.fiatoScatto * dt * (this.cavallo ? 0.6 : 1); if (this.fiato <= 0) { this.fiato = 0; this.stanco = 1.4; } } else { this.stanco = Math.max(0, this.stanco - dt); if (this.stanco <= 0.6 && this.stato === 'libero') this.fiato = Math.min(E0.fiato, this.fiato + E0.fiatoRipresa * dt); }
    if (this.daColpo > E0.ripresaDopo && this.vita < E0.vita && this.vita > 0) this.vita = Math.min(E0.vita, this.vita + E0.ripresa * dt);
    if (gioca && I.premuto('accovaccia') && !this.cavallo && this.libero) { this.basso = !this.basso; G.audio.suona('fruscio'); } if (scatta) this.basso = false; this.pBasso = mix(this.pBasso, this.basso ? 1 : 0, 1 - Math.exp(-dt * 12)); const mirando = this.mira > 0.5;
    if (d && !vuole) vuole = this.cavallo ? (scatta ? C0.galoppo : forza < 0.55 ? 3.4 : C0.trotto) : this.basso ? E0.giu * Math.max(0.6, forza) : mirando ? E0.passo * 0.8 : scatta ? E0.scatto : forza < 0.55 ? E0.passo : E0.corsa;
    if (this.stato === 'schiva') { const k = this.t / E0.schivata; vuole = E0.velSchivata * (k < 0.75 ? 1 : 1 - (k - 0.75) * 3); d = this.dir; this.vel = vuole; if (k >= 1) this.stato = 'libero'; } else if (this.stato === 'colpito') { vuole = 0; d = null; this.vel = 0; cammina(W, p, this.spinta.x * dt, this.spinta.z * dt, 0.3); this.spinta.multiplyScalar(Math.exp(-dt * 7)); if (this.t > 0.5) this.stato = 'libero'; }
    const acc = this.cavallo ? (vuole > this.vel ? 2.6 : 4) : 13; this.vel = mix(this.vel, vuole, 1 - Math.exp(-dt * acc)); if (this.vel < 0.03) this.vel = 0;
    if (d) { const m = Math.atan2(d.x, d.z), g0 = this.giro; if (!mirando) this.giro = giraVerso(this.giro, m, 1 - Math.exp(-dt * (this.cavallo ? 5 : 13))); this.sterzo = lim(((this.giro - g0) / Math.max(dt, 0.001)) * 0.25, -1, 1); const r0 = Math.atan2(this.dir.x, this.dir.z), r1 = giraVerso(r0, m, this.vel < 0.6 ? 1 : 1 - Math.exp(-dt * (this.cavallo ? 5 : 18))); this.dir.set(Math.sin(r1), 0, Math.cos(r1)); } else this.sterzo = 0;
    if (mirando) this.giro = giraVerso(this.giro, G.vista.yaw + Math.PI, 1 - Math.exp(-dt * 20)); else if (!d && G.lotta.attiva && G.lotta.b && this.vel < 0.5) this.giro = giraVerso(this.giro, Math.atan2(G.lotta.b.pos.x - p.x, G.lotta.b.pos.z - p.z), 1 - Math.exp(-dt * 7));
    const x0 = p.x, z0 = p.z; if (this.vel > 0) { const o = { ripido: this.cavallo ? 1.7 : 1.25, fondo: this.cavallo ? 1.1 : 0.62 }; if (this.aria) o.ripido = 3; const fatto = cammina(W, p, this.dir.x * this.vel * dt, this.dir.z * this.vel * dt, this.cavallo ? 0.55 : 0.30, o); if (o.bloccato && fatto < this.vel * dt * 0.3) this.vel *= 0.8; } else cammina(W, p, 0, 0, 0.3); if (!isFinite(p.x) || !isFinite(p.z)) { p.x = x0; p.z = z0; }
    // cadere e atterrare
    const h = W.base(p.x, p.z); if (this.aria) { this.vy -= 21 * dt; p.y += this.vy * dt; if (p.y <= h) { p.y = h; this.aria = false; const v = -this.vy; this.vy = 0; if (v > 5) { G.fx.polvere(p.x, p.y, p.z, 5); G.audio.suona('atterra'); if (v > 15) this.colpisci((v - 15) * 7, { x: p.x + 0.1, z: p.z }, 0); } } } else if (h < p.y - 0.42) { this.aria = true; this.vy = 0; } else p.y = h > p.y ? mix(p.y, h, 1 - Math.exp(-dt * 26)) : h; if (h > p.y + 0.6) p.y = h;
    const acqua = altezza(p.x, p.z), inAcqua = acqua < -0.05 && p.y < 0.2; if (acqua > 0.2) this.ultimoAsciutto.copy(p); else if (p.y < -0.9) { this.sotto = (this.sotto || 0) + dt; if (this.sotto > 0.7) { this.sotto = 0; const q = this.ultimoAsciutto; G.lampo(0.7, 0.7, 0.9, 1, 0.35); this.metti(q.x, q.z); G.vista.p.copy(this.pos); } } else this.sotto = 0;
    // quanto mi si sente e quanto mi si vede
    this.rumore = this.vel < 0.25 ? 'fermo' : this.cavallo ? 'cavalca' : this.stato === 'schiva' ? 'corsa' : this.basso ? 'giu' : this.vel > 5.6 ? 'scatto' : this.vel > 3.2 ? 'corsa' : 'passo'; this.nascosto = this.basso && erbaAlta(p.x, p.z) > 0.28; const so = suolo(p.x, p.z), er = erbaAlta(p.x, p.z);
    // passi
    if (this.vel > 0.4 && !this.aria && this.stato === 'libero') { this.passoF += (this.vel * dt) / (this.cavallo ? 1.7 : mix(0.66, 1.25, lisc(2, 6, this.vel))); if (this.passoF >= 1) { this.passoF = 0; const tipo = inAcqua ? 'acqua' : p.y > acqua + 0.2 ? 'legno' : so.cerchio > 0.5 ? 'pietra' : so.sabbia > 0.5 || so.sentiero > 0.5 ? 'terra' : er > 0.28 ? 'fruscio' : 'erba'; G.audio.passo(tipo, this.basso ? 0.35 : this.vel > 3.2 ? 1 : 0.65, this.cavallo); if (inAcqua) { W.acqua.anello(p.x, p.z); G.fx.scoppio(p.x, 0.05, p.z, 3, { f: 3, c1: '#4c9cd8', c2: '#e0fcff', v: 1, su: 1.4, g: 9, da: 0.16, a: 0.1 }); } else if (this.vel > 4 && er < 0.2) G.fx.polvere(p.x, p.y, p.z, this.cavallo ? 3 : 1, so.sentiero > 0.5 || so.sabbia > 0.5 ? '#c8a878' : '#9cb878'); else if (er > 0.28 && this.vel > 3) G.fx.scoppio(p.x, p.y + 0.3, p.z, 2, { f: 12, c1: '#4ca048', c2: '#a8dc60', v: 1.2, su: 1.6, g: 3, da: 0.16, a: 0.1, gira: 1 }); } }
    U.uSpinte.value[0].set(p.x, p.y, p.z, this.cavallo ? 1.5 : 0.95); this._figura(dt);
  }
  // quanto farsi da parte: troppo vicino alla camera, o proprio davanti a chi lotta
  _copre() { const G = this.G, L = G.lotta, c = G.vista.cam.position, y = this.pos.y + 0.9, d = Math.hypot(c.x - this.pos.x, c.y - y, c.z - this.pos.z); if (G.vista.regia || G.stato !== 'gioca') return 0; let q = 1 - lisc(0.8, 1.3, d); if (L.attiva && L.a && L.b) { q = 1 - lisc(2.3, 3.3, d); for (const l of [L.a, L.b]) { const e = l.centro, ex = e.x - c.x, ez = e.z - c.z, t = ((this.pos.x - c.x) * ex + (this.pos.z - c.z) * ez) / (ex * ex + ez * ez || 1); if (t > 0 && t < 0.92) q = Math.max(q, 1 - lisc(0.55, 0.95, Math.hypot(this.pos.x - c.x - ex * t, this.pos.z - c.z - ez * t))); } } this.copre = mix(this.copre || 0, q, 0.18); return this.copre < 0.02 ? 0 : this.copre; }
  _figura(dt) {
    const f = this.f; if (!f) return; const p = this.pos, a = this.an, c = this.cavallo; a.vel = c ? 0 : this.vel; a.sterzo = this.sterzo || 0; a.stato('giu', this.basso && this.stato === 'libero'); a.stato('mira', this.mira > 0.5); a.stato('cavalca', !!c); a.stato('ko', this.stato === 'ko'); a.gy = lim(this.G.vista.pitch - 0.1, -0.5, 0.6); f.mesh.visible = this.visibile;
    if (c) { const g = c.f; g.pos.copy(p); g.giro = this.giro; const h1 = this.G.mondo.base(p.x + Math.sin(this.giro) * 0.7, p.z + Math.cos(this.giro) * 0.7), h2 = this.G.mondo.base(p.x - Math.sin(this.giro) * 0.7, p.z - Math.cos(this.giro) * 0.7); g.inclina = mix(g.inclina, this.aria ? lim(-this.vy * 0.03, -0.3, 0.35) : Math.atan2(h2 - h1, 1.4), 1 - Math.exp(-dt * 10)); g.rolla = mix(g.rolla, -(this.sterzo || 0) * 0.10, 1 - Math.exp(-dt * 6)); c.a.vel = this.vel; c.a.sterzo = this.sterzo || 0; c.a.aggiorna(dt); g.aggiorna(); g.punto('radice', f.pos, 0, 0.22, 0.30); f.pos.y -= 0.50 * f.scala; f.giro = this.giro + g.rolla; f.inclina = g.inclina * 0.6; }
    else { f.pos.copy(p); f.giro = this.giro; f.inclina = 0; }
    f.u.uDissolvi.value = Math.max(this.sparito || 0, this._copre());
    f.u.uTinta.value.setScalar(this.invul > 0 && this.stato !== 'schiva' && this.stato !== 'ko' && Math.floor(this.invul * 14) % 2 ? 1.5 : 1); a.aggiorna(dt); f.aggiorna();
  }
}
