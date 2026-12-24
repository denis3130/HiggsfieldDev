// Chi ti sta davanti: guarda, gira, aspetta il suo turno, carica il colpo (e si vede), attacca, resta scoperto. Se perde l'equilibrio cade in ginocchio.
import { F } from '../motore/effetti.js';
import { REGOLE as R } from './regole.js';
import { MOSTRI } from './dati.js';
import { SCHEMI } from './schemi.js';
import { Combattente, V3, lim, mix, lisc, avv, verso, caso } from './combattente.js';
import { Mezzaluna, Colonna } from './luci.js';
import { sposta } from './corpo.js';

const PI = Math.PI, hex3 = (c) => [1, 3, 5].map((i) => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2));
export class Avversario extends Combattente {
  constructor(G, id, livello, mod, mosse, o = {}) {
    const M = MOSTRI[id], C = R.cresce, l = livello - 1, tinta = o.tinta || M.colore || '#4aa0ff'; super(G, { id, nome: M.nome, squadra: o.squadra || 'loro', mod, mosse, livello, rango: M.rango, boss: M.boss, scala: M.scala || 1, raggio: 0.33, peso: M.peso || 1, vita: Math.round(M.vita * (1 + C.vita * l) * (o.vita || 1)), tenuta: M.tenuta * (1 + C.tenuta * l), colore: hex3(tinta), tinta, portata: M.lama || 1 });
    this.M = M; this.dannoBase = M.danno * (1 + C.danno * l) * (o.danno || 1); this.S = SCHEMI[id] || SCHEMI.vuoto; this.spettro = !!M.spettro; if (this.spettro) this.ombra(1); this.desto = false; this.schema = null; this.dopo = caso(0.6, 1.4); this.lato = Math.random() < 0.5 ? 1 : -1; this.tLato = caso(1, 3); this.dGiro = caso(...this.S.giro); this.v = 0; this.tPara = 0; this.invulT = 0; this.presi = 0; this.tPresi = 9; this.fase = 1; this.bloccato = 0; this.attesa = {}; this.visti = {}; this.ultima = ''; this.armato = true; this.forma = 1; this.tMorte = 0; this.f.occhi = 0; this.f.pupilla = 0.7; this.batteAura = 0;
  }
  danno(A) { return { danno: this.dannoBase * A.R.danno * caso(0.94, 1.06), critico: false }; }
  sveglia() { if (this.desto || this.morto) return; this.desto = true; this.dopo = Math.max(this.dopo, 0.5); }
  blocca(t) { this.bloccato = Math.max(this.bloccato, t); this.v = 0; }

  passo(dt) {
    const an = this.an; this.dopo -= dt; this.tPara -= dt; this.invulT -= dt; this.tPresi += dt; if (this.tPresi > 1.7) this.presi = 0; for (const k in this.attesa) this.attesa[k] -= dt; let v = 0; this.vaDir = null;
    if (this.morto) { this._svanisce(dt); an.vel = 0; const d = this.corpo(dt); return d; } if (this.bloccato > 0) this.bloccato -= dt; else if (this.aperto > 0) { this.aperto -= dt; if (this.aperto <= 0) this._siRiprende(); } else if (this.desto) v = this._pensa(dt); else if (this.G.eroe && this.distanza(this.G.eroe) < (this.vede ?? 11) && !this.G.filmato) this.sveglia();
    this.v += lim(v - this.v, -20 * dt, 13 * dt); if (an.att && !an.libera) this.v = Math.min(this.v, 0.01); const g = this.vaDir ?? this.giro; if (this.v > 0.02 && !(an.att && !an.libera)) { const o = {}; const f = sposta(this.G.luogo, this.pos, Math.sin(g) * this.v * dt, Math.cos(g) * this.v * dt, this.raggio, o); if (o.bloccato && f < this.v * dt * 0.4) { this.lato *= -1; this.tLato = 1.5; } } const r = avv(g - this.giro); an.avanti = Math.cos(r); an.lato = Math.sin(r); an.vel = this.v / this.f.scala; an.stato('guardia', this.desto && this.v < 2.6 * this.f.scala); this._occhi(dt); return this.corpo(dt);
  }
  _occhi(dt) { const an = this.an, E = this.bersaglio(); if (!E) return; const dx = E.pos.x - this.pos.x, dz = E.pos.z - this.pos.z, g = avv(Math.atan2(dx, dz) - this.giro); an.vede = this.desto; an.guardaX = this.desto && Math.abs(g) < 2 ? lim(g, -1.1, 1.1) : 0; an.guardaY = lim(Math.atan2(E.pos.y + E.alto * 0.86 - this.pos.y - this.alto * 0.9, Math.max(0.7, Math.hypot(dx, dz))), -0.5, 0.5); if (!this.spettro) return; this.batteAura -= dt; if (this.batteAura < 0) { this.batteAura = 0.075; const p = this.pos, s = this.f.scala, G = this.G; if (G.camera.cam.position.distanceTo(p) < 16) G.fx.metti({ x: p.x + caso(-0.25, 0.25) * s, y: p.y + caso(0.1, 1.5) * s, z: p.z + caso(-0.25, 0.25) * s, vx: caso(-0.2, 0.2), vy: caso(0.35, 0.9), vz: caso(-0.2, 0.2), f: F.fumo, n: 4, c1: '#04060e', c2: this.tinta, da: 0.16 * s, a: 0.42 * s, vita: caso(0.5, 0.9), opaco: 0.30 }); } }
  bersaglio() { return this.G.eroe; }

  // --- decidere ---
  _pensa(dt) {
    const G = this.G, an = this.an, E = this.bersaglio(), S = this.S; if (!E) return 0; if (this.schema) return this._segue(dt); if (an.att && !an.libera) return 0; const d = this.distanza(E) - E.raggio - this.raggio, a = this.angoloA(E), sc = this.f.scala; let dg = avv(a - this.giro); this.f.giro += lim(dg * verso(dt, 7), -dt * 5.5, dt * 5.5); if (E.morto || G.filmato) return 0;
    // quando gli arriva addosso un colpo puo' scansarsi o parare
    if (E.att && E.att !== this.letto && d < 2.4 && Math.abs(avv(E.angoloA(this) - E.giro)) < 0.9) { this.letto = E.att; const id = E.att.id, imp = S.impara && (this.visti[id] || 0) >= 3 ? 0.62 : 0; if (S.impara) { if (this.ultima === id) this.visti[id] = (this.visti[id] || 0) + 1; else { this.ultima = id; for (const k in this.visti) this.visti[k] = Math.max(0, this.visti[k] - 1); } } const x = Math.random(); if (x < (S.para || 0) + imp && E.att.parabile) { this.tPara = 0.55; an.azione('parata', 0, { entra: 0.05, k: 1.05 }); this.v = 0; return 0; } if (x < (S.para || 0) + imp + (S.schiva || 0)) { this._scansa(Math.random() < 0.5 ? 'schiva_indietro' : this.lato > 0 ? 'schiva_sinistra' : 'schiva_destra'); return 0; } }
    if (this.dopo <= 0 && G.turno(this)) { const L = S.armi.filter((q) => (q.fase || 1) <= this.fase && d >= q.da * sc && d <= q.a * sc && (this.attesa[q.id] || 0) <= 0); if (L.length) { let t = 0; for (const q of L) t += q.peso * (q.id === this.ultimoSchema ? 0.45 : 1); t *= Math.random(); for (const q of L) { t -= q.peso * (q.id === this.ultimoSchema ? 0.45 : 1); if (t <= 0) { this._comincia(q); return 0; } } } this.vaDir = a; return (d > 5 ? 4.7 : 2.6) * (S.corre || 1) * Math.min(1.25, sc); }
    // aspetta girando attorno
    this.tLato -= dt; if (this.tLato < 0) { this.tLato = caso(1.2, 3.4); if (Math.random() < 0.55) this.lato *= -1; this.dGiro = caso(...S.giro); } const D = this.dGiro * sc; if (d > D + 2.2) { this.vaDir = a; return 3.9 * (S.corre || 1); } const fuori = lim((D - d) / 1.2, -1, 1); this.vaDir = avv(a + PI * 0.5 * this.lato * (1 + 0.55 * fuori)); if (d < D - 1.1) this.vaDir = avv(a + PI - 0.4 * this.lato); return (1.35 + 0.25 * Math.abs(fuori)) * sc;
  }
  _scansa(m) { const E = this.bersaglio(); this.f.giro = this.angoloA(E); this.interrompi(); this.schema = null; this.rotta = null; this.an.azione(m, 0, { entra: 0.05, esce: 0.2, k: 1.1 }); this.dopo = Math.max(this.dopo, caso(0.15, 0.5)); this.G.suona('schivata', { pos: this.pos, vol: 0.6 }); }
  _comincia(q) { this.schema = { q, i: 0 }; this.ultimoSchema = q.id; if (q.attesa) this.attesa[q.id] = q.attesa; this.G.prendeTurno(this); this._colpo(); }
  _colpo() {
    const z = this.schema, C = z.q.colpi[z.i], E = this.bersaglio(), sc = this.f.scala, A = this.attacca(C.m, C.regola || C.m, { parabile: C.parabile, cerca: (C.cerca ?? 2.2) * sc, entra: z.i ? 0.09 : 0.16, r: C.r, bersaglio: E, gira: 9, quando: C.onda ? () => this._onda(C) : C.colonne ? () => this._colonne() : null }); if (!A) { this._smette(); return; } A.carica = C.carica * (this.fase >= 3 ? 0.92 : 1); A.contatto = (A.colpi[0]?.[2] ?? 9) / 30; A.kw = lim(A.contatto / A.carica, 0.12, 1.3); A.a.k = A.kw; A.gira = 7; A.arco = 1.0; A.t = 0; A.avviso = Math.max(0, A.carica - 0.34); if (C.r?.area && C.parabile === false) A.segna = true;
  }
  _segue(dt) {
    const z = this.schema, A = this.att, an = this.an, E = this.bersaglio(); if (!A) { this._smette(); return 0; } A.t += dt; const fr = A.a.t; if (fr < A.contatto - 0.05) { A.a.k = A.kw; if (!A.avvisato && A.t >= A.avviso) { A.avvisato = true; this.G.colpi.avviso(this, A.parabile); } if (A.segna && !A.zona && A.t > A.carica * 0.3) { A.zona = true; } } else if (A.a.k < 1) A.a.k = 1.12;
    if (an.libera && fr > A.contatto + 0.05) { z.i++; const d = this.distanza(E) - E.raggio - this.raggio; if (z.i < z.q.colpi.length && !E.morto && d < 5.5 * this.f.scala + (z.q.colpi[z.i].cerca || 0)) { this._colpo(); return 0; } this._smette(z.q.dopo, z.q.poi); } return 0;
  }
  _smette(dopo = 0.6, poi) { this.schema = null; this.dopo = dopo * caso(0.9, 1.15) + (this.G.nemici.length > 1 ? caso(...this.S.ritmo) * 0.6 : caso(0, this.S.ritmo[0])) * (this.fase >= 2 ? 0.7 : 1); this.G.lasciaTurno(this); if (poi === 'indietro' && !this.morto) { this._scansa('schiva_indietro'); } }
  _onda() { const G = this.G, E = this.bersaglio(), g = this.angoloA(E), p = this.centro(V3()), s = this.f.scala; p.x += Math.sin(g) * 0.9 * s; p.z += Math.cos(g) * 0.9 * s; p.y = this.pos.y + 1.05; G.colpi.lancia({ chi: this, p, v: { x: Math.sin(g) * 12.5, y: 0, z: Math.cos(g) * 12.5 }, r: 1.0, vita: 1.5, piega: caso(-0.4, 0.4), A: { id: 'onda', R: { danno: 0.95, tenuta: 10, spinta: 1.6, fermo: 0.06, scossa: 0.12 }, presi: new Set(), parabile: true, lontano: true }, cosa: new Mezzaluna(G.motore.scenaT, this.colore, 2.6) }); G.suona('frusta', { pos: p, vol: 0.9, tono: 0.65 }); }
  // il Giudizio del boss: colonne che inseguono dove eri
  _colonne() { const G = this.G, E = this.bersaglio(); for (let i = 0; i < 7; i++) G.colpi.tra(0.35 + i * 0.30, () => { if (this.morto || E.morto) return; const p = V3(E.pos.x + E.v * Math.sin(E.giro) * 0.35, 0, E.pos.z + E.v * Math.cos(E.giro) * 0.35); p.y = G.luogo.base(p.x, p.z); G.fx.zona(p.x, p.z, 1.35, 0.72, () => { if (this.morto) return; G.luci.push(new Colonna(G.motore.scenaT, this.colore, 1.5, 9, 0.6).metti(p)); G.colpi.urto(p, 0.6, this.tinta); if (Math.hypot(E.pos.x - p.x, E.pos.z - p.z) < 1.35 + E.raggio) G.colpi.manda(this, E, { id: 'colonna', R: { danno: 0.9, tenuta: 0, spinta: 1.8, fermo: 0.06, scossa: 0.15 }, presi: new Set(), parabile: false, lontano: true, da: p }, E.centro(V3())); }); }); }

  // --- prendere i colpi ---
  prendi(c) {
    if (this.morto || this.fuori) return 'niente'; if (this.an.invul || this.invulT > 0) return 'schivato'; const G = this.G, an = this.an, front = Math.abs(avv(Math.atan2(-c.x, -c.z) - this.giro)) < 1.2; this.sveglia();
    if (this.tPara > 0 && front && c.parabile !== false && this.aperto <= 0) { this.tPara = 0.35; this.tenuta -= c.tenuta * 0.35; this.tTen = 0; this.spinge(c.x, c.z, 0.35); this.dopo = Math.min(this.dopo, 0.12); if (this.tenuta <= 0) this._apre(c); return 'parato'; }
    const era = this.aperto > 0, d = c.danno * (era ? R.tenuta.danni : 1); c.fatto = d; this.vita -= d; this.tDanno = 0; if (!era) { this.tenuta -= c.tenuta; this.tTen = 0; } if (this.vita <= 0) { this.vita = 0; this._muore(c); return 'preso'; } if (this.boss) this._fasi();
    if (era) { if (c.A?.id === 'esecuzione') { this.aperto = 0; this.tenuta = this.tenutaMax; this._volo(c); } return 'preso'; } if (this.tenuta <= 0) { this._apre(c); return 'preso'; }
    const A = this.att, duro = (this.S.duro && (this.schema || c.tenuta < 17)) || (this.schema && A && A.a.t > A.contatto * 0.62); if (duro) { this.spinge(c.x, c.z, c.spinta * 0.25); return 'preso'; }
    if (this.schema) { this.schema = null; G.lasciaTurno(this); } this.interrompi(); this.presi++; this.tPresi = 0; this.spinge(c.x, c.z, c.spinta); if ((c.atterra || c.solleva) && this.peso < 2) { this._volo(c); return 'preso'; } if (this.presi >= (this.boss ? 3 : 5) && this.tenuta > 0) { this.presi = 0; this.invulT = 0.3; this._scansa('schiva_indietro'); return 'preso'; } an.azione('colpito', 0, { k: 1.15, entra: 0.03, da: this.presi % 2 ? 0 : 1 }); this.dopo = Math.max(this.dopo, 0.35); return 'preso';
  }
  _volo(c) { this.f.giro = Math.atan2(-c.x, -c.z); this.schema = null; this.G.lasciaTurno(this); if (c.solleva) { this.vy = 4.6; this.aria = true; } this.an.azione('atterrato', 0, { k: 1.1, entra: 0.05, fine: () => { if (this.morto) return; this.an.azione('rialzo', 0, { k: 1.15, entra: 0.12 }); this.invulT = 0.8; this.dopo = 0.4; } }); this.G.colpi.tra(0.55, () => { if (!this.fuori) { this.G.fx.polvere(this.pos.x, this.pos.y, this.pos.z, 6, this.G.luogo.polvere); this.G.suona('tonfo', { pos: this.pos, vol: 0.7 }); } }); }
  // una parata perfetta gli toglie il terreno da sotto
  sbilancia(q, chi) { if (this.morto) return; this.tenuta -= q; this.tTen = 0; if (this.schema) { this.schema = null; this.G.lasciaTurno(this); } this.interrompi(); if (this.tenuta <= 0) { this._apre({ x: 0, z: 0 }); return; } this.an.azione('colpito', this.boss ? 0.75 : 1.0, { entra: 0.04 }); this.dopo = 0.9; const g = chi.angoloA(this); this.spinge(Math.sin(g), Math.cos(g), 0.5); }
  _apre() { const G = this.G; this.tenuta = 0; this.aperto = R.tenuta.aperto; this.schema = null; G.lasciaTurno(this); this.interrompi(); this.tPara = 0; this.v = 0; this.an.azione('ginocchio', R.tenuta.aperto + 0.4, { m: 'combo4', da: 21, a: 29, entra: 0.22, esce: 0.35, resta: true }); G.suona('stordito', { pos: this.pos, vol: 0.9 }); G.suona('rotto', { pos: this.pos, vol: 0.8 }); const p = this.centro(V3()); G.fx.metti({ x: p.x, y: p.y, z: p.z, f: F.anello, c1: '#ffd27a', c2: '#ffffff', da: 0.4, a: 3.4, vita: 0.4, luce: 1 }); G.colpi.scintille(p, '#ffd27a', 22, 6); G.rallenta(0.3, 0.3, 'tutti'); G.scossa(0.15); }
  _siRiprende() { this.aperto = 0; this.tenuta = this.tenutaMax; this.tTen = 9; this.an.basta(0.35); this.invulT = 0.35; this.dopo = 0.5; }
  _fasi() { const k = this.vita / this.vitaMax, f = k < 0.34 ? 3 : k < 0.68 ? 2 : 1; if (f > this.fase) { this.fase = f; this.G.faseBoss?.(this, f); } }
  _muore(c) {
    const G = this.G, forte = c.atterra || c.A?.id === 'esecuzione' || c.critico; this.morto = true; this.aperto = 0; this.schema = null; G.lasciaTurno(this); this.interrompi(); this.traspare = true; this.tMorte = 0; this.f.giro = Math.atan2(-c.x, -c.z); if (forte) { this.spinge(c.x, c.z, 2.2); this.an.azione('atterrato', 0, { k: 1.05, entra: 0.04, resta: true }); } else this.an.azione('sconfitta', 0, { k: 1.15, entra: 0.08, resta: true }); G.vinto(this, c);
  }
  // chi e' fatto d'ombra si disfa: prima gli occhi, poi il resto
  _svanisce(dt) {
    this.tMorte += dt; const t = this.tMorte, G = this.G, k = lisc(1.25, 2.5, t); this.f.u.uDissolvi.value = k; if (t > 0.7) this.armato = false; this.f.u.uPalp.value.x = 1; if (k > 0 && k < 1 && Math.random() < dt * 70) { const p = this.f.punto(['petto', 'bacino', 'testa', 'manoS', 'avanD', 'cosciaS'][Math.floor(caso(6))] || 'petto', V3()); G.fx.metti({ x: p.x + caso(-0.2, 0.2), y: p.y + caso(-0.1, 0.1), z: p.z + caso(-0.2, 0.2), vy: caso(0.4, 1.6), vx: caso(-0.3, 0.3), vz: caso(-0.3, 0.3), f: Math.random() < 0.5 ? F.scintilla : F.fumo, n: 1, c1: this.tinta, c2: '#ffffff', da: 0.09, a: 0.02, vita: caso(0.5, 1.1), luce: 1 }); } if (t > 2.6 && !this.fuori) { this.fuori = true; this.esce(); }
  }
}
void mix;
