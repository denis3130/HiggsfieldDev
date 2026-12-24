// Il rivale: chi non hai scelto all'inizio. Ha passato il ponte una notte dopo di te, ha preso il compagno che teme meno il tuo
// e ti aspetta in tre punti della valle. Lotta come te: squadra sua, cambi, e quando si mette male anche la mossa suprema.
import * as THREE from '../../vendor/three.module.min.js';
import { caricaModello } from '../motore/modello.js';
import { RIVALE, SPECIE, STORIA, efficacia } from './dati.js';
import { crea, psMax, premioExp } from './niumon.js';
import { Selvatico } from './selvatici.js';
import { lim, mix, lisc, scegli } from './tempo.js';
import { declina } from '../ui/figure.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Rivale {
  constructor(G) { this.G = G; this.k = -1; this.p = null; this.l = []; this.inDuello = false; this.scena = false; this.visto = false; this.giro = 0; }
  get modello() { return this.G.s.eroe === 'eroina' ? 'eroe' : 'eroina'; }
  get nome() { return declina('{Alba|Elio}'); }
  get indice() { const m = this.G.s.missione; return RIVALE.duelli.findIndex((d) => d.missione === m); }
  get d() { return RIVALE.duelli[this.k]; }
  // la squadra tiene il passo con la tua, e se perdi due volte ti viene un po' incontro
  squadra() {
    const G = this.G, s = G.s, D = this.d, top = Math.max(1, ...s.squadra.map((n) => n.liv)), giu = Math.min(3, (s.storia.sconfitte || 0)); return D.squadra.map(([id, dl]) => { const liv = Math.round(lim(top + dl - giu, D.min, D.max)); let q = id === '@' ? RIVALE.contro[s.iniziale] || 'gocciolo' : id; const e = SPECIE[q].evolve; if (e && liv >= e[1]) q = e[0]; return crea(q, liv, { taglia: 1.02 }); });
  }
  togli() { const p = this.p; this.p = null; delete this.G.gente.l.rivale; if (p) { const f = p.f; p.via = true; this.G.tempo.anima(0.5, (k) => { f.u.uDissolvi.value = k; }).then(() => p.butta()); } }
  async arriva(k) {
    const G = this.G, g = ++this.giro, D = RIVALE.duelli[k], m = await caricaModello(this.modello); if (g !== this.giro || this.k !== k) return; const p = this.p = G.gente.persona('rivale', m, D.x, D.z, D.giro); p.fissa = false; p.giroCasa = D.giro; G.gente.l.rivale = p; this.visto = false; this.cura = 0; for (const n of this.squadra()) caricaModello(n.id).catch(() => {}); new Image().src = 'immagini/ui/sfida.webp';
  }
  // dopo il duello all'altopiano resta li' a guardarti col corno, anche se nel frattempo hai chiuso il gioco
  async resta() { const G = this.G; if (this.p) return; const D = RIVALE.duelli[1], g = ++this.giro, m = await caricaModello(this.modello); if (g !== this.giro || this.p) return; const p = this.p = G.gente.persona('rivale', m, D.x, D.z, D.giro); p.fissa = false; p.giroCasa = D.giro; G.gente.l.rivale = p; this.visto = true; }
  vicino(x, z, r) { const D = this.p && this.d; return !!D && Math.hypot(D.x - x, D.z - z) < r; }
  aggiorna(dt) {
    const G = this.G, E = G.eroe, k = G.stato === 'gioca' ? this.indice : -1; if (G.stato === 'gioca' && G.s.missione === 'corno' && !this.p && !this.chiamo) { this.chiamo = true; this.k = -1; this.resta().finally(() => { this.chiamo = false; }); } if (this.p && k < 0 && !this.inDuello && !this.scena && (G.corno.on || G.s.missione === 'corno')) this.k = -1; else if (this.p && k < 0 && this.k < 0 && !G.corno.on && !this.scena && Math.hypot(E.pos.x - this.p.pos.x, E.pos.z - this.p.pos.z) > 48) this.togli(); if (k !== this.k && !this.inDuello && !this.scena) { this.togli(); this.giro++; this.k = k; if (k >= 0) this.arriva(k); }
    const p = this.p; if (!p || this.inDuello || this.scena) return; const d = Math.hypot(E.pos.x - p.pos.x, E.pos.z - p.pos.z); this.cura -= dt; if (d < 18 && d > 7 && this.cura < 0 && !this.visto) { this.cura = 3.2; p.an.azione('saluta', 1.3); }
    if (!this.visto && d < 7.5 && G.puoMuovere() && !G.lotta.attiva && !G.boss.attivo && E.stato === 'libero' && !E.aria) this.incontra();
  }
  // ti viene incontro di corsa, parla, e si comincia
  async incontra() {
    const G = this.G, E = G.eroe, p = this.p, s = G.s, k = this.k, prima = !s.storia['visto' + k]; if (this.scena) return; this.scena = this.visto = true; E.scendi(); E.comando = null; E.vel = 0; const st = E.stato; E.stato = 'filmato';
    const dx = E.pos.x - p.pos.x, dz = E.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz); E.giro = a + Math.PI; if (d > 3) { const q = (d - 2.1) / d; await p.corre(p.pos.x, p.pos.z, p.pos.x + dx * q, p.pos.z + dz * q, a, 5.2); } p.fissa = false; E.stato = st;
    s.storia['visto' + k] = true; await G.dialogo(prima ? STORIA['rivale' + (k + 1)] : [['rivale', scegli(RIVALE.ancora)]]); if (G.s !== s) { this.scena = false; return; }
    const si = await G.ui.scelta('{Alba|Elio} ti sfida a duello', [['Ci sto', 1], ['Dammi un minuto', 0]]); if (G.s !== s) { this.scena = false; return; } if (!si) { await G.dialogo([['rivale', scegli(RIVALE.aspetto)]]); this.scena = false; return; } await this.duello(); this.scena = false;
  }
  // --- il duello ---
  async duello() {
    const G = this.G, T = G.tempo, E = G.eroe, D = this.d, p = this.p, s = G.s, W = G.mondo; this.inDuello = true; this.l = this.squadra(); this.usata = !D.suprema; this.cambi = 0; if (!s.squadra.some((n) => n.ps > 0)) G.curaTutti(); const n = G.compagnoScelto(), n0 = this.primo(n); E.stato = 'filmato'; E.vel = 0; G.audio.musica('silenzio');
    const pronti = Promise.all([...this.l.map((q) => caricaModello(q.id)), caricaModello(n.id)]); G.audio.suona('schianto', { vol: 0.6 }); await G.ui.vs({ io: s.eroe, lui: this.modello, a: s.squadra.map((q) => q.ps > 0), b: this.l.map(() => true) }, async () => {
      // dietro la schermata i due si mettono uno di fronte all'altro
      await pronti; if (G.comp.fuori) { G.comp.occupato = false; G.comp.via(); } for (const w of G.selv.lista) if (Math.hypot(w.pos.x - D.x, w.pos.z - D.z) < 26 && !w.occupato) w.via = true; const u = V(Math.sin(D.giro), 0, Math.cos(D.giro)), m = 4.7; this.u = u; E.metti(D.x + u.x * m, D.z + u.z * m, D.giro + Math.PI); E.stato = 'filmato'; p.fissa = true; p.pos.set(D.x - u.x * m, W.base(D.x - u.x * m, D.z - u.z * m), D.z - u.z * m); p.giro = p.giro0 = D.giro; const st = G.vista.asp < 1, y = W.base(D.x, D.z), s_ = V(u.z, 0, -u.x), t0 = T.t;
      // da dove si vedono tutti e due: di lato, piu' vicino, o dall'altra parte se in mezzo c'e' un tronco o un palo
      const copre = ([v, l]) => { const c = st ? V(D.x + s_.x * 1.3 * v + u.x * (m + l), y + 1.8, D.z + s_.z * 1.3 * v + u.z * (m + l)) : V(D.x + s_.x * l * v, y + 1.3, D.z + s_.z * l * v); let q = 0; for (const z of [-m, -1.9, 0, 1.9, m]) if (W.ost.raggio(c, V(D.x + u.x * z, y + 1, D.z + u.z * z), 0.35).chi) q++; return q; }, L0 = st ? 2.9 : 8.4, scelte = [[1, L0], [1, L0 * 0.76], [-1, L0], [-1, L0 * 0.76]].map((q) => [...q, copre(q)]).sort((a, b) => a[2] - b[2]), [verso, l] = scelte[0]; s_.multiplyScalar(verso);
      // in verticale la fila si guarda da dietro la tua spalla: tu, le due creature, e in fondo chi ti sfida
      G.vista.inquadra(() => { const e = lim((T.t - t0) / 2.2), k = lisc(0, 1, e); if (st) return { pos: V(D.x + s_.x * (1.15 + 0.25 * k) + u.x * (m + l - 0.5 * k), y + 1.35 + 0.95 * k, D.z + s_.z * (1.15 + 0.25 * k) + u.z * (m + l - 0.5 * k)), guarda: V(D.x - u.x * 1.4, y + 0.95, D.z - u.z * 1.4), fov: 54 }; return { pos: V(D.x + s_.x * l * (1 - 0.08 * k) + u.x * (1.5 - 2.2 * k), y + 1.05 + 0.5 * k, D.z + s_.z * l * (1 - 0.08 * k) + u.z * (1.5 - 2.2 * k)), guarda: V(D.x, y + 0.95, D.z), fov: 46 }; }, 0.01); G.ui.hud(false);
    });
    // i due Gusci volano insieme
    const u = this.u, A = V(D.x + u.x * 1.9, 0, D.z + u.z * 1.9), B = V(D.x - u.x * 1.9, 0, D.z - u.z * 1.9), g = Math.atan2(u.x, u.z); G.audio.musica('lotta'); const [w] = await Promise.all([this.manda(n0, B, g), this.lanciaMio(n, A)]); G.comp.occupato = true; G.comp.giro = g + Math.PI; await T.attendi(0.25); E.stato = 'libero'; G.ui.hud(true); G.vista.libera(0.6); w.cambia('lotta');
    const esito = await G.lotta.inizia(w, { duello: this }); this.inDuello = false; if (G.s !== s || !this.p) return; await this.dopo(esito);
  }
  async lanciaMio(n, q) {
    const G = this.G, T = G.tempo, E = G.eroe, a = V(), b = V(q.x, G.mondo.base(q.x, q.z) + 0.35, q.z); E.an.azione('lancio', 0.42); await T.attendi(0.12); E.f.punto('maD', a); const f = G.lanci.guscio('base'); await T.anima(0.36, (k) => { f.pos.lerpVectors(a, b, k); f.pos.y += Math.sin(k * Math.PI) * 1.3; f.giro += 0.35; f.inclina += 0.25; f.aggiorna(); }); G.lanci.rendi(f); await G.comp.esci(n, q.x, q.z); }
  // il suo Guscio vola dalla mano, si apre, e qualcuno esce
  async manda(n, q, giro) {
    const G = this.G, T = G.tempo, p = this.p, fx = G.fx, a = V(), b = V(q.x, G.mondo.base(q.x, q.z) + 0.35, q.z), mod = await caricaModello(n.id); p.fissa = true; p.giro0 = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); p.an.azione('lancio', 0.42); G.audio.suona('lancio', { pos: p.pos }); await T.attendi(0.12); p.f.punto('maD', a); const f = G.lanci.guscio('vento'), sc = fx.nastro({ c1: '#c8a0ff', c2: '#ffffff', w: 0.12, dur: 0.22 });
    await T.anima(0.36, (k) => { f.pos.lerpVectors(a, b, k); f.pos.y += Math.sin(k * Math.PI) * 1.3; f.giro += 0.35; f.inclina += 0.25; f.aggiorna(); sc?.punto(f.pos); }); G.lanci.rendi(f); const w = new Selvatico(G, mod, n, q.x, q.z); w.comparsa = 0; w.f.u.uDissolvi.value = 0; w.cambia('lotta'); w.giro = giro; w.delRivale = true; w.scala0 = w.scala; G.selv.lista.push(w); w.aggiornaCentro(); G.audio.suona('apre', { pos: w.pos }); G.audio.verso(n.id, w.pos); fx.uscita(w.pos, w.alto, w.raggio, SPECIE[n.id].tipo);
    await T.anima(0.24, (k) => { if (!w.f) return; w.f.scala = w.scala0 * mix(0.15, 1, lisc(0, 0.8, k)) * (1 + 0.12 * Math.sin(k * Math.PI)); w.f.lampo(1 - k, 1, 0.97, 0.85); }); w.f.scala = w.scala0; w.f.lampo(0); return w;
  }
  // torna da lui in una striscia di luce
  async ritira(w) {
    const G = this.G, T = G.tempo, p = this.p, a = w.centro.clone(), b = V(), sc = G.fx.nastro({ c1: '#c8a0ff', c2: '#ffffff', w: 0.22, dur: 0.25 }), q = V(); G.audio.suona('rientra', { pos: a }); p?.an.azione('raccogli', 0.4); await T.anima(0.24, (k) => { w.f.lampo(k, 1, 0.97, 0.9); w.f.scala = (w.scala0 || w.scala) * (1 - k * 0.92); }); w.f.mesh.visible = false; w.via = w.finito = true; if (!p) return; p.f.punto('maD', b); await T.anima(0.18, (k) => { q.lerpVectors(a, b, k); sc?.punto(q); });
  }
  vivi() { return this.l.filter((n) => n.ps > 0); }
  // voto di uno contro chi hai in campo: quanto gli fa male e quanto ne prende
  voto(n, mio) { const a = SPECIE[n.id].tipo, b = SPECIE[mio.id].tipo; return efficacia(a, b) * 1.2 - efficacia(b, a) + n.ps / psMax(n) * 0.3 - (n === this.l[this.l.length - 1] ? 0.5 : 0); }
  // il suo compagno di sempre lo tiene per ultimo
  primo(mio) { return this.vivi().filter((n) => n !== this.l[this.l.length - 1]).sort((a, b) => this.voto(b, mio) - this.voto(a, mio))[0] || this.vivi()[0]; }
  // cosa fa al suo turno, prima di scegliere una mossa
  decide(l) {
    const b = l.b, q = b.n.ps / psMax(b.n), V_ = this.vivi(); if (!this.usata && b.n === this.l[this.l.length - 1] && q < 0.55) { this.usata = true; return { suprema: true }; } if (this.cambi < 2 && q > 0.35 && V_.length > 1 && efficacia(l.a.tipo, b.tipo) > 1 && Math.random() < 0.6) { const m = V_.filter((n) => n !== b.n).sort((x, y) => this.voto(y, l.a.n) - this.voto(x, l.a.n))[0]; if (m && this.voto(m, l.a.n) > this.voto(b.n, l.a.n) + 0.4) { this.cambi++; return { cambia: m }; } } return null;
  }
  dice(t) { const p = this.p; if (p) this.G.ui.scritta(t, { x: p.testa.x, y: p.testa.y + 0.35, z: p.testa.z }, 'viola'); }
  async cambia(l, n) { const G = this.G; G.ui.attesa(`<b>${this.nome} richiama ${G.nome(l.b.n)}</b>`); this.dice('Torna qui!'); await this.ritira(l.b.c); await this.entra(l, n); }
  async entra(l, n) { const G = this.G, g = Math.atan2(l.casaA.x - l.casaB.x, l.casaA.z - l.casaB.z); G.ui.attesa(`<b>${this.nome} manda in campo ${G.nome(n)}</b>`); G.vista.cinema.scena('ingresso', { gira: -0.2 }); const w = await this.manda(n, l.casaB, g); l.nuovoB(w, n); }
  // uno in meno: tocca al prossimo, se c'e'
  async caduto(l) {
    const G = this.G, n = l.b.n, V_ = this.vivi(); if (!V_.length) { this.p?.an.azione('scossa', 0.8); return false; } await this.ritira(l.b.c); G.daiEsperienza(premioExp(n) * 1.4, [...l.usati]); l.usati = new Set([l.a.n]); this.dice(V_.length === 1 ? 'Tocca a te, vecchio mio.' : scegli(RIVALE.cade)); await G.tempo.attendi(0.35); await this.entra(l, this.primo(l.a.n)); return true;
  }
  // dove sta mentre i due lottano: dietro al suo, dalla parte che la camera vede
  posto(l) {
    const G = this.G, W = G.mondo, p = this.p, a = l.casaA, b = l.casaB, g0 = Math.atan2(b.x - a.x, b.z - a.z); let q = null; for (let i = 0; i < 10 && !q; i++) { const g = g0 + (0.55 + Math.floor(i / 2) * 0.3) * (i % 2 ? -1 : 1), r = 1.9 + l.b.raggio, c = { x: b.x + Math.sin(g) * r, z: b.z + Math.cos(g) * r }, h = W.base(c.x, c.z); if (h > -0.2 && Math.abs(h - b.y) < 1.2 && !W.ost.risolvi(c, 0.35, h)) q = c; } if (q) p.corre(p.pos.x, p.pos.z, q.x, q.z, Math.atan2(b.x - q.x, b.z - q.z), 4.4);
  }
  // com'e' andata
  async dopo(esito) {
    const G = this.G, T = G.tempo, s = G.s, k = this.k, D = this.d, p = this.p, E = G.eroe, vinto = esito === 'vinta'; await T.finche(() => !G.lotta.attiva && E.stato === 'libero', 4); await T.attendi(0.5); if (G.s !== s) return; const a = Math.atan2(E.pos.x - p.pos.x, E.pos.z - p.pos.z), d = Math.hypot(E.pos.x - p.pos.x, E.pos.z - p.pos.z); if (esito === 'fuga' && d > 26) { s.storia.sconfitte = (s.storia.sconfitte || 0) + 1; G.ui.avviso('{Alba|Elio} ti aspetta dove l’hai lasciat{a|o}.'); G.curaTutti(); this.visto = false; this.k = -1; this.giro++; this.togli(); G.salvaPresto(); return; } if (d > 2.6) { const q = (d - 1.9) / d; await p.corre(p.pos.x, p.pos.z, p.pos.x + (E.pos.x - p.pos.x) * q, p.pos.z + (E.pos.z - p.pos.z) * q, a, 4.6); } p.fissa = false; E.giro = Math.atan2(p.pos.x - E.pos.x, p.pos.z - E.pos.z);
    if (!vinto) { s.storia.sconfitte = (s.storia.sconfitte || 0) + 1; await G.dialogo(esito === 'fuga' ? [['rivale', 'Ehi! Dove vai? Va bene. Ti aspetto qui.']] : STORIA['rivale' + (k + 1) + 'perso'] || STORIA.rivalePerso); if (G.s !== s) return; G.curaTutti(); G.ui.avviso('La squadra è di nuovo in forma.'); this.visto = true; G.salvaOra(); return; }
    s.storia.sconfitte = 0; s.storia['duello' + (k + 1)] = true; s.duelli = (s.duelli || 0) + 1; await G.dialogo(STORIA['rivale' + (k + 1) + 'vinto']); if (G.s !== s) return; for (const [c, n] of Object.entries(D.premio)) G.daiCosa(c, n); s.punti += 12; G.curaTutti(); s.missione = D.poi; G.ui.missione(true); G.salvaOra(); if (D.resta) { this.k = -1; this.giro++; return; }
    // se ne va di corsa, com'e' arrivato
    const u = V(Math.sin(D.via ?? D.giro + Math.PI), 0, Math.cos(D.via ?? D.giro + Math.PI)), q = p.pos.clone(); this.k = -1; this.giro++; p.corre(q.x, q.z, q.x + u.x * 16, q.z + u.z * 16, 0, 6.2); T.attendi(2.0).then(() => { if (this.p === p) this.togli(); });
  }
}
