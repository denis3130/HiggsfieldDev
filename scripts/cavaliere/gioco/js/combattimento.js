// Combattimento: quello che giocatore e Spenti hanno in comune (Attore) e le regole dei colpi.
// La lama è un segmento: a ogni passo fisso si controlla tutta la superficie che ha spazzato dal passo prima.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { limita, misto, piuLiscia, verso, giro } from './util.js';

const V = () => new THREE.Vector3();
const _a = V(), _b = V(), _p = V(), _q = V(), _u = V(), _w = V(), _d = V(), _pt = V();

// distanza tra due segmenti; in `su` resta il punto sul primo
function traSegmenti(p1, q1, p2, q2, su) {
  _u.copy(q1).sub(p1); _w.copy(q2).sub(p2); _d.copy(p1).sub(p2);
  const a = _u.dot(_u), e = _w.dot(_w), f = _w.dot(_d), c = _u.dot(_d), b = _u.dot(_w), den = a * e - b * b;
  let s = den > 1e-9 ? limita((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / (e || 1e-9);
  if (t < 0) { t = 0; s = limita(-c / a, 0, 1); } else if (t > 1) { t = 1; s = limita((b - c) / a, 0, 1); }
  su.copy(p1).addScaledVector(_u, s); return su.distanceTo(_d.copy(p2).addScaledVector(_w, t));
}
// metri già percorsi al tempo t. `avanza` (dal json) è la curva vera della clip, a 30 al secondo: i piedi non pattinano.
// Se manca: quasi tutto attorno al colpo, o subito nelle schivate.
function campione(c, t) { const x = Math.min(t * 30, c.length - 1), i = Math.min(c.length - 2, Math.floor(x)); return c.length < 2 ? c[0] || 0 : misto(c[i], c[i + 1], x - i); }
function percorso(m, t) { return m.avanza ? campione(m.avanza, t) : m.dist ? m.dist * quota(m, t) : 0; }
function quota(m, t) {
  if (m.strike) { const da = Math.max(0.02, m.strike[0] - 0.24), a = m.strike[1] + 0.05; return piuLiscia((t - da) / (a - da)); }
  const x = limita(t / Math.min(m.durata, (m.cancel || m.durata) + 0.1), 0, 1); return x * 1.3 - 0.3 * x * x * x;
}

export class Attore {
  constructor(mondo, pers, raggio) {
    this.m = mondo; this.p = pers; this.pos = pers.pos; this.raggio = raggio; this.ry = 0; this.vel = V(); this.velGiro = 0;
    this.mossa = null; this.fermo = 0; this.vivo = true; this.vita = this.vitaMax = 100; this.spinta = V();
    this.lamaA = V(); this.lamaB = V(); this.lamaPronta = false; this.capsule = [[V(), V(), 0.23], [V(), V(), 0.1], [V(), V(), 0.1]];
  }
  dati(n) { return this.p.anim.mossa(n); }
  avanti(out) { return out.set(Math.sin(this.ry), 0, Math.cos(this.ry)); }
  distanza(o) { return Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
  versoDi(o) { return Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }

  // ---------- mosse: tempi e gittata vengono dal json ----------
  avvia(nome, { dissolvi = 0.1, ritmo = 1, dir = null, colpo = null } = {}) {
    const d = this.dati(nome), strato = this.p.anim.suona(nome, { dissolvi }); if (!strato) return null;
    const dur = strato.dur; this.scia(false);
    this.mossa = { nome, strato, ritmo, durata: dur, strike: d.strike || null, strike2: d.strike2, cancel: Math.min(d.cancel ?? dur, dur), dist: d.dist || (d.avanza ? d.avanza.at(-1) : 0), avanza: d.avanza || null, lato: d.lato || null, passi: d.passi || [], catena: d.catena, fuoco: d.fuoco, prende: d.prende, rompe: d.rompe, lascia: d.lascia, visiera: d.visiera, inv: d.inv, finestra: d.finestra, effetto: d.effetto !== undefined ? Math.min(d.effetto, dur) : undefined, carica: d.carica, dir, colpo, colpiti: new Set(), sibilo: false };
    this.lamaPronta = false; return this.mossa;
  }
  finisci(dissolvi = 0.16) { this.scia(false); this.mossa = null; this.p.anim.base(dissolvi); }
  get t() { return this.mossa ? this.mossa.strato.t : 0; }
  // avanza la mossa di dt: spostamento concentrato, scia, colpo. gittata: moltiplica lo spostamento (0 = resta fermo)
  avanza(dt, gittata = 1, bersagli = null) {
    const m = this.mossa, t0 = m.strato.t, t1 = Math.min(m.durata, t0 + dt * m.ritmo); m.strato.t = t1;
    if (m.dist || m.avanza) {
      const s = (percorso(m, t1) - percorso(m, t0)) * gittata, l = m.lato ? (campione(m.lato, t1) - campione(m.lato, t0)) * gittata : 0, a = m.dir ?? this.ry, x = Math.sin(a) * s + Math.cos(a) * l, z = Math.cos(a) * s - Math.sin(a) * l;
      this.pos.x += x; this.pos.z += z; this.vel.set(x / dt, 0, z / dt);
    }
    for (const [q] of m.passi) if (t0 < q && t1 >= q) this.passoMossa();
    if (m.strike && m.colpo && bersagli) {
      // secondo fendente nella stessa mossa: riparte da capo e può toccare di nuovo
      if (m.strike2 && t1 > m.strike[1] + 0.1) { m.strike = m.strike2; m.strike2 = null; m.colpiti.clear(); m.sibilo = false; this.lamaPronta = false; }
      const [s0, s1] = m.strike;
      if (!m.sibilo && t1 >= s0 - 0.07) { m.sibilo = true; this.m.suoni.suona(m.colpo.suono || 'fendente_leggero', { pos: this.pos, tono: m.colpo.tono || 1 }); }
      this.scia(t1 >= s0 - 0.07 && t1 <= s1 + 0.07);
      if (t1 >= s0 - dt * 1.5 && t1 <= s1 + dt) this._spazza(bersagli, t1 >= s0 && t1 <= s1 + dt * 0.5);
    }
    return m;
  }
  passoMossa() {}
  // colpito: se la clip ha il suo arretramento si segue quello, nella direzione del colpo, e la spinta resta solo un accenno
  reagisci(nome, dir, spinta, dissolvi = 0.05) { const m = this.avvia(nome, { dissolvi }), suo = m && m.avanza && Math.abs(m.dist) > 0.05; if (suo) m.dir = Math.atan2(-dir.x, -dir.z); this.spinta.copy(dir).multiplyScalar(suo ? spinta * 0.2 : spinta); return m; }
  ha(nome) { return this.p.stampo.clip.has(nome); }
  scia(si) { if (this.fxScia && this.sciaOra !== si) { this.sciaOra = si; this.fxScia.attiva(si); } }

  // superficie spazzata tra la lama del passo prima e quella di adesso, a fette di 12 cm al massimo
  _spazza(bersagli, colpisce) {
    this.p.ry = this.ry; this.p.lamaOra(_a, _b);
    if (this.lamaPronta && colpisce) {
      const fette = Math.max(1, Math.ceil(Math.max(_a.distanceTo(this.lamaA), _b.distanceTo(this.lamaB)) / 0.12));
      for (const n of bersagli) {
        if (!n.vivo || this.mossa.colpiti.has(n) || this.distanza(n) > 3.4) continue; n.aggiornaCapsule();
        fuori: for (let i = 1; i <= fette; i++) {
          const k = i / fette; _p.lerpVectors(this.lamaA, _a, k); _q.lerpVectors(this.lamaB, _b, k);
          for (const [ca, cb, r] of n.capsule) if (traSegmenti(ca, cb, _p, _q, _pt) < r * n.p.scala + CONFIG.lama.generosa) { this.mossa.colpiti.add(n); this.m.combat.colpo(this, n, _pt.clone(), this.mossa); break fuori; }
        }
        if (!this.mossa) return;
      }
    }
    this.lamaA.copy(_a); this.lamaB.copy(_b); this.lamaPronta = true;
  }
  // il punto della propria lama più vicino al tronco di n: lì cadono scintille e lampo quando la lama è dentro
  doveTocca(n) { this.p.ry = this.ry; this.p.lamaOra(_a, _b); n.aggiornaCapsule(); traSegmenti(_a, _b, n.capsule[0][0], n.capsule[0][1], _pt); return _pt.clone(); }
  aggiornaCapsule() {
    const P = this.p, c = this.capsule; P.ry = this.ry; P._posa(1, 0);      // la posa di questo passo, non quella dell'ultimo disegno
    P.punto('Hips', c[0][0]); P.punto('Head', c[0][1]); P.punto('LeftLeg', c[1][0]); P.punto('LeftFoot', c[1][1]); P.punto('RightLeg', c[2][0]); P.punto('RightFoot', c[2][1]);
  }
  // rotazione con inerzia: accelera fino alla velocità massima e frena prima di arrivare
  ruota(verso_, massima, dt, acc = 95) {
    const d = giro(verso_ - this.ry), vuole = limita(d * 16, -massima, massima); this.velGiro = verso(this.velGiro, vuole, acc * dt);
    let s = this.velGiro * dt; if (Math.abs(s) > Math.abs(d) && s * d > 0) { s = d; this.velGiro = 0; } this.ry = giro(this.ry + s);
  }
  // spinta indietro (si spegne da sé), muri, suolo
  posa(dt) {
    if (this.spinta.lengthSq() > 1e-4) { this.pos.addScaledVector(this.spinta, dt); this.spinta.multiplyScalar(Math.exp(-7.5 * dt)); }
    this.m.arena.muovi(this.pos, this.raggio); this.p.ry = this.ry;
  }
}

export class Combattimento {
  constructor(mondo) { this.m = mondo; this.registro = []; }
  // la lama di chi tocca il corpo di bersaglio
  colpo(chi, bersaglio, punto, mossa) {
    const m = this.m, c = mossa.colpo, dir = _d.set(bersaglio.pos.x - chi.pos.x, 0, bersaglio.pos.z - chi.pos.z).normalize().clone();
    const e = bersaglio.subisci({ chi, danno: c.danno, equilibrio: c.equilibrio, spinta: c.spinta, critico: !!c.critico, dir, punto });
    this.registro.push({ mossa: mossa.nome, esito: e, danno: c.danno, vita: bersaglio.vita }); if (this.registro.length > 60) this.registro.shift();
    if (e === 'schivato') { return e; }
    if (e === 'parato') { m.effetti.impatto(punto, dir, 'parata'); m.suoni.suona('parata', { pos: punto }); return e; }
    const f = c.fermo || CONFIG.giocatore.danno.fermo; chi.fermo = Math.max(chi.fermo, f); bersaglio.fermo = Math.max(bersaglio.fermo, f * 1.15); bersaglio.p.trema = f;
    bersaglio.p.uniformi.colpo.value = 1; bersaglio.p.scossone(dir, c.critico ? 3.4 : 1.6 + c.danno * 0.025);
    m.effetti.impatto(punto, dir, bersaglio === m.giocatore ? 'armatura' : chi.lama > 0 ? 'fuoco' : 'corpo'); m.suoni.suona(bersaglio === m.giocatore ? 'lama_armatura' : 'lama_carne', { pos: punto });
    if (c.critico) { m.suoni.suona('critico', { pos: punto }); m.camera.vicino(0.55); }
    m.camera.scossa(c.scossa || CONFIG.giocatore.danno.scossa); if (chi === m.giocatore) m.comandi.vibra(c.critico ? 60 : 25);
    if (chi === m.giocatore) chi.haColpito(c.danno);
    return e;
  }
  // i corpi non si attraversano
  separa(attori) {
    for (let i = 0; i < attori.length; i++) for (let j = i + 1; j < attori.length; j++) {
      const a = attori[i], b = attori[j]; if (!a.vivo || !b.vivo) continue; let x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, d = Math.hypot(x, z); const r = a.raggio + b.raggio;
      if (d >= r) continue; if (d < 1e-4) { x = 1; z = 0; d = 1; } const s = (r - Math.min(d, r)) / d, pa = a === this.m.giocatore ? 0.6 : 0.5; a.pos.x -= x * s * pa; a.pos.z -= z * s * pa; b.pos.x += x * s * (1 - pa); b.pos.z += z * s * (1 - pa);
    }
  }
}
