// Una discesa in un varco: si entra, le sale si chiudono finche' qualcuno respira, il custode aspetta in fondo. Chi cade ricomincia dalla sala.
import { F } from '../motore/effetti.js';
import { REGOLE as R } from './regole.js';
import { MOSTRI, ONDATE, VOCE } from './dati.js';
import { V3, lim, mix, lisc, avv, caso, hex3 } from './combattente.js';
import { LuceVarco, Colonna } from './luci.js';

const PI = Math.PI;
export class Varco {
  constructor(G, storia, dati, cripta) { Object.assign(this, { G, storia, dati, L: cripta, r: storia.r }); this.sala = -1; this.stato = 'fuori'; this.ondata = 0; this.t = 0; this.cadute = 0; this.presi = false; this.esp = 0; this.premi = {}; this.fatte = new Set(); this.boss = null; }
  get stanze() { return this.L.stanze; }
  get dopo() { return this.stanze[this.sala + 1]; }
  stanza(id) { return this.stanze.find((q) => q.id === id); }

  // --- dentro ---
  *entra() {
    const G = this.G, E = G.eroe, ui = G.ui, L = this.L, a = this.stanze[0].ingresso; G.filmato = 'entra'; G.invito = null; E.aggancio = null; const v = this.dati.luce, g = Math.atan2(v.p.x - E.pos.x, v.p.z - E.pos.z);
    // un passo, un altro, poi il varco ti prende
    E.copione = { dir: g, mf: 0.5 }; this.r.intorno(E, { da: PI - 0.55, a: PI - 0.28, d0: 3.3, d1: 2.5, h0: 1.5, h1: 1.2, y0: 1.2, y1: 1.35, f0: 44, f1: 38, dura: 1.9 }, 0.45); G.suona('tiroOmbra', { vol: 0.8, tono: 0.6 }); v.luce.u.uInst.value = 1;
    let t = 0; yield (dt) => { t += dt * 1; return E.distanza({ pos: v.p }) < 0.75 || t > 2.6; }; G.suona('apre', { vol: 0.9, tono: 0.7 }); G.lampo(0.9, 0.5); ui?.velo(true, 0.28); yield 0.45; E.copione = null; v.luce.u.uInst.value = 0;
    G.vai(L, a.x, a.z, a.giro); E.armato = false; for (const s of this.stanze) L.porta(s.id, false); L.porta(this.stanze[0].id, true); this.sala = 0; this.stato = 'cerca'; for (const n of G.amici) { n.metti(a.x - Math.sin(a.giro) * 0.4 + Math.cos(a.giro), a.z - Math.cos(a.giro) * 0.4 - Math.sin(a.giro), a.giro); }
    // alle spalle il varco si chiude
    const col = hex3(R.coloriRango[this.dati.rango]), P = V3(a.x - Math.sin(a.giro) * 1.6, L.base(a.x, a.z), a.z - Math.cos(a.giro) * 1.6), lv = this.uscita = new LuceVarco(G.motore.scenaT, col); lv.metti(P, a.giro); lv.u.uApre.value = 1; G.brano = 'cripta'; this.t = 0;
    E.copione = { dir: a.giro, mf: 0.45 }; this.r.intorno(E, { da: 0.42, a: 0.16, d0: 2.0, d1: 3.4, h0: 1.05, h1: 1.35, y0: 1.35, y1: 1.2, f0: 36, f1: 42, dura: 3.6 }, 0); ui?.velo(false, 0.9); yield 0.9; let k = 1; G.suona('rientra', { vol: 0.7, tono: 0.7 }); yield (dt) => { k -= dt * 1.43; lv.u.uApre.value = Math.max(0, k * k); lv.u.uInst.value = 1 - k; return k <= 0; }; lv.butta(); this.uscita = null; G.scossa(0.12); E.copione = null; G.fx.onda(P.x, P.z, { r0: 0.3, r1: 3.5, dur: 0.6, w: 0.3, c1: '#58b8ff', c2: '#ffffff' });
    ui?.cartello('Cripta delle Maschere', `Varco di rango ${this.dati.rango}, livello ${this.dati.livello}${this.dati.instabile ? ', instabile' : ''}`); yield 1.1; G.filmato = null; this.r.libera(1.0); G.camera.dietro(E.giro); this.storia.dice({ tipo: 'messaggio', lato: 'destra', righe: this.storia.s.p.chiusi ? [caso(1) < 0.5 ? VOCE.varcoE[1] : VOCE.varcoE[0]] : VOCE.varcoE }); this._salva();
  }
  _salva() { this.ripresa = { sala: this.sala, fatte: new Set(this.fatte) }; }

  // --- a ogni passo ---
  aggiorna(dt) {
    const G = this.G, E = G.eroe; if (!G.filmato) this.t += dt; if (this.stato === 'cerca' && !G.filmato && !E.morto) { const i = this.stanze.findIndex((s, i) => i > this.sala - 1 && !this.fatte.has(s.id) && Math.hypot(E.pos.x - s.x, E.pos.z - s.z) < s.r - 1.6); if (i >= 0) this._dentro(i); }
    else if (this.stato === 'lotta' && !G.filmato) { if (!G.nemici.some((n) => !n.morto) && !this.inArrivo) { this.pausa -= dt; if (this.pausa <= 0) this._ondata(); } }
  }
  _ondate(id) { const o = ONDATE[id]; if (!o || id === 'arena') return []; const x = ONDATE.extra, ex = this.dati.rango === 'E' ? null : (x[this.dati.rango] || x.C)[id]; return o.map((w, i) => [...w, ...(ex?.[i] || [])]); }
  _dentro(i) {
    const s = this.stanze[i], G = this.G; this.sala = i; this._salva(); if (s.id === 'arena') { this.stato = 'boss'; this.r.gira(this.custode(s), 'boss'); return; } const o = this._ondate(s.id); if (!o.length) { this.fatte.add(s.id); this.L.porta(this.dopo?.id, true); return; }
    this.stato = 'lotta'; this.ondate = o; this.ondata = 0; this.pausa = 0.2; this.L.porta(s.id, false); G.suona('chiude', { vol: 0.9, tono: 0.6 }); G.scossa(0.12); if (this.fatte.size < 2) this.storia.dice({ tipo: 'pericolo', lato: 'destra', righe: [VOCE.sala[this.fatte.size]] });
  }
  _ondata() { const s = this.stanze[this.sala]; if (this.ondata >= this.ondate.length) { this._libera(s); return; } const chi = this.ondate[this.ondata++]; this.inArrivo = chi.length; this.pausa = 0.9; const E = this.G.eroe, P = [...s.punti].sort((a, b) => Math.hypot(b.x - E.pos.x, b.z - E.pos.z) - Math.hypot(a.x - E.pos.x, a.z - E.pos.z)); chi.forEach((id, i) => this.G.colpi.tra(0.35 + i * 0.45, () => { this.inArrivo--; const p = P[i % P.length]; this.appare(id, p.x, p.z); })); }
  // un Caduto esce dal pavimento: prima il buio, poi il corpo, per ultima la maschera
  appare(id, x, z, o = {}) {
    const G = this.G, E = G.eroe, n = G.nemico(id, this.dati.livello, x, z, Math.atan2(E.pos.x - x, E.pos.z - z), o); n.traspare = false; n.nasce = 0; n.salva = 0.75; n.blocca(0.95); n.f.u.uDissolvi.value = 1; n.vede = 60; const y = G.luogo.base(x, z); G.fx.pozza(x, z, 1.3 * n.f.scala, n.fumo, n.tinta, 1.3); G.suona('tiroOmbra', { pos: n.pos, vol: 0.8, tono: 0.8 }); G.fx.lampo({ x, y: y + 0.5, z }, n.tinta, 5, 0.7, 1.1);
    const f = (dt) => { n.nasce += dt; n.salva -= dt; const k = lim(n.nasce / 0.9); n.f.u.uDissolvi.value = 1 - lisc(0, 1, k); if (Math.random() < dt * 70 && k < 1) G.fx.metti({ x: x + caso(-0.5, 0.5), y: y + caso(0, 0.4), z: z + caso(-0.5, 0.5), vy: caso(1, 3.2), f: Math.random() < 0.4 ? F.scintilla : F.fumo, n: 4, c1: n.fumo, c2: n.tinta, da: 0.2, a: 0.03, vita: caso(0.4, 0.8), luce: 1 }); if (k >= 1) { n.sveglia(); n.salva = 0; return false; } return !n.fuori; }; G.luci.push({ aggiorna: f, butta() {} }); return n;
  }
  _libera(s) {
    const G = this.G; this.fatte.add(s.id); this.stato = 'cerca'; this.ondate = null; G.suona('buona', { vol: 0.9 }); const n = this.dopo; if (n) { this.L.porta(n.id, true); G.colpi.tra(0.5, () => { G.suona('apre', { vol: 1, tono: 0.55 }); G.suona('terremoto', { vol: 0.5, tono: 0.9 }); G.scossa(0.16); }); } if (G.s.quante('pozione') < 3) G.s.dai('pozione', 1); this.storia.dice({ tipo: 'messaggio', lato: 'destra', righe: [VOCE.sala[n?.id === 'arena' ? 2 : 1]] }); this._salva(); if (n?.id === 'arena') this.r.gira(this.maschera(n), 'porta');
  }
  // la porta del custode e' una maschera: si apre lungo le crepe d'oro
  *maschera(n) {
    const G = this.G, a = n.ingresso, p = V3(a.x, G.luogo.base(a.x, a.z), a.z), ux = Math.sin(a.giro), uz = Math.cos(a.giro); yield () => !G.inLotta && !G.ui?.occupata; yield 0.4; if (G.eroe.morto) return; G.filmato = 'porta'; const p0 = V3(p.x - ux * 9.5, p.y + 1.1, p.z - uz * 9.5), p1 = V3(p.x - ux * 6.6, p.y + 1.5, p.z - uz * 6.6), g0 = V3(p.x, p.y + 2.6, p.z), g1 = V3(p.x, p.y + 2.2, p.z); this.r.viaggio(p0, p1, g0, g1, { f0: 48, f1: 42, dura: 3 }, 0); yield 2.6; G.filmato = null; this.r.libera(0);
  }

  // --- il custode ---
  *custode(s) {
    const G = this.G, E = G.eroe, T = this.L.trono, id = ONDATE.arena[0], M = MOSTRI[id]; G.filmato = 'custode'; G.brano = 'silenzio'; this.L.porta(s.id, false); G.suona('chiude', { vol: 1, tono: 0.5 }); G.scossa(0.2); E.armato = false; const g = Math.atan2(T.x - E.pos.x, T.z - E.pos.z); E.copione = { dir: g, mf: 0.5 };
    const n = this.boss = G.nemico(id, this.dati.livello + 1, T.x, T.z - 0.9, g, { vita: 1 }); n.armato = false; n.forma = 0; n.vede = 0; n.an.guardaY = 0.45; const alto = V3(T.x, G.luogo.base(T.x, T.z), T.z);
    // 1. le sue spalle, enormi, sotto la luna; tu piccolo in fondo
    E.metti(E.pos.x, Math.max(E.pos.z, T.z - 15.5), g); this.r.spalla(n, E, { dietro: 1.95, dietro1: 1.75, lato: 0.95, lato1: 0.82, h0: 1.2, h1: 1.5, y0: 1.5, y1: 1.2, f0: 36, f1: 31, dura: 3.4, sposta: 0.7 }, 0); yield 1.9; E.copione = null; yield 0.8;
    // 2. sente i passi: prima gira la testa
    E.metti(T.x - Math.sin(g) * 8.6, T.z - Math.cos(g) * 8.6, g); n.f.palpebre = 0; G.suona('fruscia', { pos: n.pos, vol: 0.6, tono: 0.6 }); this.r.intorno(n, { da: 0.9, a: 0.55, d0: 1.5, d1: 1.15, h0: 1.62, h1: 1.66, y0: 1.58, y1: 1.6, f0: 34, f1: 30, dura: 2.6, fuoco: 0.5 }, 0); n.testa = [1.05, 0]; yield 1.6; G.suona('lumino', { pos: n.pos, vol: 0.9, tono: 0.5 });
    // 3. si volta, chiama la spada
    n.testa = null; this.r.spalla(E, n, { dietro: 1.5, dietro1: 1.35, lato: -0.62, lato1: -0.55, h0: 1.35, h1: 1.42, y0: 1.35, y1: 1.45, f0: 33, f1: 28, dura: 3.4, sposta: 0.5 }, 0); n.copione = { dir: g + PI, v: 0 }; yield 0.7; n.an.azione('estrae', 0, { k: 0.85, entra: 0.2 }); yield 0.42; n.armato = true; G.suona('cristallo', { pos: n.pos, vol: 1, tono: 0.55 }); G.fx.lampo(n.centro(V3()), M.colore, 9, 0.8, 1.6); yield 0.85; E.copione = { dir: g, mf: 0 }; E.an.azione('estrae', 0, { k: 1.25, entra: 0.15 }); yield 0.3; E._arma(); yield 0.7;
    // 4. il nome
    G.brano = 'guardiano'; G.fx.urto(alto.x, alto.z, { forza: 3.2, vel: 20, fino: 40 }); G.fx.onda(alto.x, alto.z, { r0: 0.6, r1: 9, dur: 0.9, w: 0.6, c1: M.colore, c2: '#ffffff' }); G.suona('ruggito', { pos: n.pos, vol: 0.8, tono: 0.5 }); G.scossa(0.35); this.r.intorno(n, { da: 0.35, a: 0.1, d0: 2.5, d1: 1.9, h0: 0.32, h1: 0.5, y0: 1.18, y1: 1.34, f0: 44, f1: 38, dura: 2.6 }, 0); G.ui?.cartello(M.nome, `Custode, livello ${n.livello}`); yield 2.3; n.copione = null; E.copione = null; G.filmato = null; n.sveglia(); n.dopo = 0.8; E.aggancio = n; G.camera.dietro(E.angoloA(n)); this.r.libera(0.6); this.storia.dice({ tipo: 'pericolo', lato: 'destra', righe: VOCE.boss[id] || [M.dice] }); this.presi = false; E.presoDanno = false; this.stato = 'boss';
  }
  // a due terzi e a un terzo della vita la maschera si crepa: un attimo di respiro, poi peggio di prima
  *fase(n, f) {
    const G = this.G, E = G.eroe; n.salva = 2.6; n.schema = null; G.lasciaTurno(n); n.interrompi(); n.blocca(2.1); n.an.azione('evoca', 0, { k: 1.15, entra: 0.12 }); G.rallenta(0.25, 0.5); G.suona('rotto', { pos: n.pos, vol: 1, tono: 0.7 }); G.suona('ruggito', { pos: n.pos, vol: 0.7, tono: 0.55 }); if (f === 3) G.brano = 'titano'; const d = E.distanza(n); if (d < 3.2) { const a = n.angoloA(E); E.spinge(Math.sin(a), Math.cos(a), 1.6); }
    this.storia.dice({ tipo: 'pericolo', lato: 'destra', righe: [VOCE.fase[f - 2]] }); let t = 0; const L = { aggiorna: (dt) => { t += dt; n.salva = Math.max(0, n.salva - dt); if (Math.random() < dt * 90) { const a = caso(6.28), q = caso(1.4, 3.2), p = n.centro(V3()); G.fx.metti({ x: p.x + Math.cos(a) * q, y: p.y + caso(-0.9, 1.4), z: p.z + Math.sin(a) * q, verso: p, f: F.scintilla, c1: n.tinta, c2: '#ffffff', da: 0.14, a: 0.03, vita: 0.42, luce: 1 }); } return t < 1.1; }, butta() {} }; G.luci.push(L); yield 1.0; if (n.morto) return;
    n.viso?.crepa(f === 3 ? 0.5 : 0.24, n.tinta); const p = n.pos; G.fx.onda(p.x, p.z, { r0: 0.5, r1: 11, dur: 0.8, w: 0.8, c1: n.tinta, c2: '#ffffff' }); G.fx.urto(p.x, p.z, { forza: 3.6, vel: 24, fino: 40 }); G.scossa(0.4); G.suona('schianto', { pos: p, vol: 0.9 }); n.f.pupilla = 0.4; n.ira = f; n.salva = 0;
  }

  // --- dopo il custode: la fiamma, il conto, l'uscita ---
  *finito(n) {
    const G = this.G, E = G.eroe, s = G.s, ui = G.ui; this.stato = 'finito'; G.brano = 'silenzio'; const M = MOSTRI[n.id]; G.svuota?.(); yield 2.9; const p = V3().copy(n.pos); if (!E.presoDanno) s.conta('bossSenzaDanni'); const fi = this.storia.accende(n, p, Infinity); G.brano = 'quiete';
    if (!s.p.fatte.includes('risposta') && s.p.missione !== 'risposta' && !s.p.niumon.length) { yield 0.6; if (!fi.attiva && !fi.fine) this.storia.dice({ tipo: 'messaggio', lato: 'destra', righe: ['Il custode è caduto. Il varco non si chiude.', 'Qualcosa brucia ancora. Vai a vedere.'] }); }
    yield () => fi.fine && G.filmato !== 'richiamo'; yield 1.2; yield () => !ui?.occupata; const tempo = this.t, punti = (this.cadute ? 0 : 2) + (tempo < R.esito.tempoS ? 2 : tempo < R.esito.tempoA ? 1 : 0) + (E.presoDanno ? 0 : 1), voto = punti >= 5 ? 'S' : punti >= 4 ? 'S' : punti === 3 ? 'A' : punti === 2 ? 'B' : 'C'; G.filmato = 'esito'; this.r.intorno(E, { da: 0.6, a: 0.25, d0: 3.4, d1: 2.7, h0: 1.0, y0: 1.2, f0: 38, dura: 8, lato: 0.7 }, 0.9); E.armato = false; const w = { fatto: !ui }; ui?.esito({ nome: this.dati.nome || 'Cripta delle Maschere', voto, tempo, livello: this.dati.livello, esp: Math.round(this.esp), premi: Object.entries(this.premi) }).then(() => { w.fatto = true; }); yield () => w.fatto; void M;
    // il varco ti riporta su
    const L = this.L, g = E.giro, P = V3(E.pos.x + Math.sin(g) * 3.4, 0, E.pos.z + Math.cos(g) * 3.4); L.libera(P, 1.2); P.y = L.base(P.x, P.z); const lv = new LuceVarco(G.motore.scenaT, hex3(R.coloriRango[this.dati.rango])); lv.metti(P, g + PI); this.r.intorno(E, { da: PI - 0.5, a: PI - 0.3, d0: 3.6, d1: 3.0, h0: 1.5, y0: 1.3, f0: 44, dura: 3 }, 0.5); G.suona('apre', { vol: 1, tono: 0.6 }); let k = 0; yield (dt) => { k = Math.min(1, k + dt * 1.67); lv.u.uApre.value = 1 - (1 - k) * (1 - k); return k >= 1; }; E.copione = { dir: Math.atan2(P.x - E.pos.x, P.z - E.pos.z), mf: 0.5 }; let t = 0; yield (dt) => { t += dt * 1; return E.distanza({ pos: P }) < 0.8 || t > 3; }; G.lampo(0.8, 0.5); ui?.velo(true, 0.3); yield 0.5; E.copione = null; lv.butta(); this.storia.chiuso(this, voto);
  }
  // si riparte dall'ingresso della sala, tutto pieno
  riprova() {
    const G = this.G, E = G.eroe, q = this.ripresa; this.cadute++; this.r.ferma('boss'); this.r.ferma('porta'); this.boss = null; this.inArrivo = 0; G.colpi.svuota(); this.fatte = new Set(q.fatte); this.sala = Math.max(0, q.sala); const s = this.stanze[this.sala], a = s.ingresso; this.stato = 'cerca'; this.ondate = null; G.vai(this.L, a.x - Math.sin(a.giro) * 1.2, a.z - Math.cos(a.giro) * 1.2, a.giro); this.L.porta(s.id, true); G.brano = 'cripta'; for (const n of G.amici) n.metti(E.pos.x + 0.9, E.pos.z, a.giro);
  }
}
void mix; void avv; void Colonna;
