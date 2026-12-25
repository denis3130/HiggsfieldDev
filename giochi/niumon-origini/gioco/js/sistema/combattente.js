// Chi lotta: corpo, spada, vita, equilibrio. Il protagonista, i mostri e i compagni partono tutti da qui.
import * as THREE from '../../vendor/three.module.min.js';
import { Attore } from '../motore/attore.js';
import { Movenze } from '../motore/mosse.js';
import { Spada, Scia, LAMA } from '../motore/armi.js';
import { REGOLE as R } from './regole.js';
import { sposta } from './corpo.js';

const PI = Math.PI, H = Math.hypot;
export const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k, lisc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, avv = (a) => { a %= PI * 2; return a > PI ? a - PI * 2 : a < -PI ? a + PI * 2 : a; }, verso = (dt, k) => 1 - Math.exp(-dt * k), caso = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const hex3 = (c) => [1, 3, 5].map((i) => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2));
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Combattente {
  constructor(G, o) {
    this.G = G; this.id = o.id; this.nome = o.nome || ''; this.squadra = o.squadra || 'loro'; this.livello = o.livello || 1; this.rango = o.rango; this.boss = !!o.boss;
    this.f = new Attore(o.mod); this.an = new Movenze(this.f, o.mosse); this.f.scala = o.scala || 1; this.raggio = (o.raggio || 0.34) * this.f.scala; this.alto = (o.alto || 1.74) * this.f.scala; this.peso = o.peso || 1; this.portata = o.portata || 1;
    this.an.terra = (x, z) => G.luogo.base(x, z); this.an.muovi = (dx, dz, dy) => this._radice(dx, dz, dy); this.an.vizi = false;
    this.colore = o.colore || [0.10, 0.42, 1.0]; this.tinta = o.tinta || '#4aa0ff'; this.spada = new Spada(this.colore); this.scia = new Scia(G.motore.scenaT, this.colore); this.forma = 0; this.armato = false; this.spada.mesh.visible = false;
    this.pos = this.f.pos; this.vy = 0; this.aria = false; this.sx = this.sz = 0; this.ferma = 0; this.att = null; this.mira = null; this.rotta = null;
    this.vitaMax = this.vita = o.vita || 100; this.tenutaMax = this.tenuta = o.tenuta || 40; this.tTen = 9; this.aperto = 0; this.tDanno = 9; this.morto = false; this.fuori = false; this.traspare = false; this.a0 = V3(); this.b0 = V3(); this.a1 = V3(); this.b1 = V3(); this.lamaPronta = false; this.petto = V3(); this.oM = {};
  }
  get giro() { return this.f.giro; } set giro(v) { this.f.giro = v; }
  get spiritoScala() { return this.f.scala; }
  metti(x, z, giro = 0) { this.pos.set(x, this.G.luogo.base(x, z), z); this.f.giro = giro; this.an.gir0 = giro; this.vy = 0; this.aria = false; this.sx = this.sz = 0; for (const g of this.an.gambe) g.fermo = false; this.lamaPronta = false; }
  entra(scena) { scena.add(this.f.mesh, this.spada.mesh); this.viso?.entra(scena); }
  esce() { this.f.mesh.removeFromParent(); this.spada.mesh.removeFromParent(); this.scia.mesh.visible = false; this.viso?.esce(); }
  butta() { this.esce(); this.scia.butta(); this.spada.butta(); this.f.butta?.(); this.viso?.butta(); this.viso = null; }
  distanza(q) { return H(q.pos.x - this.pos.x, q.pos.z - this.pos.z); }
  angoloA(q) { return Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z); }
  // il cuore: dove mirano i colpi e la camera
  centro(o = this.petto) { return o.copy(this.pos).setY(this.pos.y + this.alto * 0.62); }

  // --- la strada fatta dal movimento registrato: gira con la figura e non passa attraverso i muri ---
  _radice(dx, dz, dy) {
    const g = this.rotta ?? this.giro, c = Math.cos(g), s = Math.sin(g), k = this.f.scala; let x = (dx * c + dz * s) * k, z = (-dx * s + dz * c) * k; const q = this.att?.bersaglio;
    if (q && !q.fuori && !this.att.passa) { const ex = q.pos.x - this.pos.x, ez = q.pos.z - this.pos.z, d = H(ex, ez) || 1, stop = q.raggio + this.raggio + 0.42 * this.f.scala, av = (x * ex + z * ez) / d; if (av > 0 && d - av < stop) { const t = Math.min(av, Math.max(0, av - (d - stop))); x -= (ex / d) * t; z -= (ez / d) * t; } }
    sposta(this.G.luogo, this.pos, x, z, this.raggio, this.oM); this.f.giro += dy;
  }
  // --- attaccare ---
  attacca(mossa, regola, o = {}) {
    const A = { mossa, id: regola, R: { ...(R.colpi[regola] || R.colpi.combo1), ...o.r }, presi: new Set(), bersaglio: o.bersaglio === undefined ? this.mira : o.bersaglio, passa: !!o.passa, arco: o.arco ?? 1.25, portata: (o.portata ?? 1.95) * this.portata * this.f.scala, parabile: o.parabile !== false, k: o.k || 1, critico: o.critico || 0, scatto: 0, quando: o.quando, i: 0, liscio: o.liscio };
    const a = this.an.azione(o.nome || mossa, 0, { m: mossa, entra: o.entra ?? 0.08, esce: o.esce ?? 0.24, k: A.k, da: o.da, a: o.a, resta: o.resta, colpisce: (i) => { this.G.colpi.arco(this, A); A.quando?.(i); }, fine: () => { if (this.att === A) this.att = null; o.fine?.(); } }); if (!a) return null;
    A.a = a; A.colpi = a.m.ev.colpi || []; A.primo = (A.colpi[0]?.[0] ?? 8) / 30; const q = A.bersaglio; if (q) { const d = this.distanza(q) - q.raggio - this.raggio - 0.55 * this.f.scala; A.manca = lim(d - (o.passo ?? 0.35), 0, o.cerca ?? R.avanza.massimo); } this.att = A; this.lamaPronta = false; return A;
  }
  // nel tempo che manca al colpo ci si gira verso il bersaglio e si copre la distanza
  _cerca(dt) {
    const A = this.att; if (!A) return; const q = A.bersaglio, t = A.a.t; if (!q || q.fuori || t > A.primo + 0.05) return; const d = avv(this.angoloA(q) - this.giro), g = (A.gira ?? R.passo.giraAttacco) * dt; this.f.giro += lim(d, -g, g);
    if (A.manca > 0 && t > A.primo * 0.15) { const resta = Math.max(dt, (A.primo - t) / Math.max(0.2, A.a.k)), m = Math.min(A.manca, (A.manca / resta) * dt * 1.25), l = this.angoloA(q); A.manca -= m; sposta(this.G.luogo, this.pos, Math.sin(l) * m, Math.cos(l) * m, this.raggio, this.oM); }
  }
  interrompi() { this.att = null; this.rotta = null; }
  spinge(x, z, k) { const l = H(x, z) || 1; this.sx += (x / l) * k * 7.5 / this.peso; this.sz += (z / l) * k * 7.5 / this.peso; }

  // --- a ogni passo del mondo ---
  // dt e' gia' il tempo di chi lotta (rallentato o no); qui si toglie quello del fermo immagine
  corpo(dt) {
    if (this.ferma > 0) { this.ferma -= dt; dt *= 0.03; } const L = this.G.luogo, p = this.pos; this.tDanno += dt; this.tTen += dt;
    if (this.tTen > R.tenuta.dopo && this.aperto <= 0 && !this.morto) this.tenuta = Math.min(this.tenutaMax, this.tenuta + this.tenutaMax * 0.01 * R.tenuta.ripresa * dt * 1.6);
    this._cerca(dt); if (Math.abs(this.sx) + Math.abs(this.sz) > 0.02) { sposta(L, p, this.sx * dt, this.sz * dt, this.raggio, this.oM); const k = Math.exp(-dt * (this.aria ? 1.5 : 7.5)); this.sx *= k; this.sz *= k; }
    const y = L.base(p.x, p.z); if (this.aria) { this.vy -= R.salto.gravita * dt; p.y += this.vy * dt; if (p.y <= y && this.vy < 0) { p.y = y; this.aria = false; this.atterra?.(this.vy); this.vy = 0; } } else if (p.y - y > 0.75) { this.aria = true; this.vy = 0; } else p.y += (y - p.y) * verso(dt, 22);
    this.an.stato('aria', this.aria && !this.att && !this.volo); this.an.aggiorna(dt); if (this.att && this.an.att !== this.att.a) this.att = null; if (!this.an.att) this.rotta = null; return dt;
  }
  // figura, spada e scia, dopo che le ossa sono al loro posto
  figura(dt) {
    const f = this.f, S = this.spada, m = S.mesh; { const b = f.u.uBotta.value; b.w *= Math.exp(-dt * 13); if (b.w < 0.01) b.w = 0; } f.aggiorna(); this.viso?.segue(dt); this.forma = lim(this.forma + (this.armato ? dt / 0.24 : -dt / 0.4)); this.an.lama = this.forma > 0.05; m.visible = this.forma > 0.01 && f.mesh.visible; if (!m.visible) { this.scia.mesh.visible = false; this.lamaPronta = false; return; }
    S.impugna(f, 1); S.u.uForma.value = this.forma >= 1 ? 1 : this.forma; S.u.uLampo.value *= Math.exp(-dt * 9); this.a0.copy(this.a1); this.b0.copy(this.b1); S.punto(LAMA.base, this.a1); S.punto(LAMA.punta * this.portata, this.b1); const at = this.an.colpo !== null && !!this.att; this.scia.punto(this.a1, this.b1, at || this.sciaOn > 0, dt); if (this.sciaOn > 0) this.sciaOn -= dt; if (at && this.lamaPronta) this.G.colpi.lama(this); this.lamaPronta = true;
  }
  // l'aspetto d'ombra: 0 = persona, 1 = tutto notte e luce
  ombra(q, c = this.colore) { this.f.u.uOmbra.value.set(c[0], c[1], c[2], q); }
}
