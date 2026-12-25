// Il cuore del gioco: tiene insieme il luogo, chi lotta, il tempo che rallenta, la camera, i suoni e le finestre.
import * as THREE from '../../vendor/three.module.min.js';
import { Motore } from '../motore/motore.js';
import { QUALITA } from '../motore/modello.js';
import { DETTAGLIO } from '../mondo/cose.js';
import { U } from '../motore/comune.js';
import { Effetti } from '../motore/effetti.js';
import { Ingressi } from '../motore/ingressi.js';
import { caricaAttore, Ombre } from '../motore/attore.js';
import { caricaMosse } from '../motore/mosse.js';
import { REGOLE as R } from './regole.js';
import { MOSTRI } from './dati.js';
import { Stato } from './stato.js';
import { V3, lim, mix, caso } from './combattente.js';
import { Camera } from './camera.js';
import { Colpi } from './colpi.js';
import { Portatore } from './portatore.js';
import { Avversario } from './avversario.js';
import { separa } from './corpo.js';
import { creaValle } from './valle.js';

export const TASTI = { KeyW: 'su', KeyS: 'giuM', KeyA: 'sin', KeyD: 'des', ArrowUp: 'camSu', ArrowDown: 'camGiu', ArrowLeft: 'camSin', ArrowRight: 'camDes', ShiftLeft: 'scatto', ShiftRight: 'scatto', Space: 'schiva', KeyQ: 'para', KeyE: 'azione', Enter: 'azione', KeyR: 'aggancia', KeyF: 'niumon', KeyC: 'cura', Digit1: 'ab1', Digit2: 'ab2', Digit3: 'ab3', Digit4: 'ab4', KeyJ: 'attacca', KeyK: 'pesante', Tab: 'menu', Escape: 'pausa' };

export class Gioco {
  constructor(tela, o = {}) {
    this.tela = tela; this.motore = new Motore(tela); this.in = new Ingressi(tela, { tasti: TASTI, mouse: ['attacca', 'pesante', 'aggancia'] }); this.s = new Stato(o.stato); this.ui = null; this.audio = null; this.suoni = [];
    this.nemici = []; this.amici = []; this.luci = []; this.turni = new Set(); this.tTurno = 0; this.filmato = null; this.inLotta = false; this.pericolo = false; this.tempi = []; this.kLoro = 1; this.kTutti = 1; this.t = 0; this.fps = 60; this.lento = 0; this.dettaglio = o.qualita ?? (matchMedia('(pointer: coarse)').matches ? 1 : 2); this.livelli(this.dettaglio); this.lampoT = 0; this.pausa = false; this.autosalva = 20; this.cen = V3(); this.av = V3();
  }
  async prepara(passo = () => {}) {
    let a = 0, b = 0; const di = () => passo(0.72 * a + 0.24 * b), [mod, mosse, valle] = await Promise.all([caricaAttore('eroe_vero').then((m) => { b = 0.6; di(); return m; }), caricaMosse(), creaValle(this.motore, (k) => { a = k; di(); })]); this.mod = mod; this.mosse = mosse; this.valle = valle; this.modelli = { eroe_vero: mod };
    this.luogo = valle; this.fx = new Effetti(this.motore, valle.scena); this.fx.cambia(valle.scena, valle.base); this.colpi = new Colpi(this); this.camera = new Camera(this); this.ombre = new Ombre(this.motore.scenaT); this.eroe = new Portatore(this, mod, mosse); this.eroe.entra(valle.scena); this.misura(); passo(1);
  }
  misura() { this.motore.misura(); this.camera?.forma(this.motore.w, this.motore.h); }
  livelli(q) { QUALITA.lato = q ? 1 : 0.5; QUALITA.tetto = q < 2 ? 1024 : 4096; QUALITA.strati = [0, 7, 10, 14][q]; QUALITA.contorno = q > 0; QUALITA.peloVista = [0, 9, 15, 24][q]; DETTAGLIO.k = [0.55, 0.8, 1, 1.3][q]; this.motore.livello(q); }
  imposta(q) { this.dettaglio = q; this.livelli(q); this.valle.W.prato.livello(q); this.valle.W.lumi.livello(q); this.fx.dens = [0.5, 0.75, 1, 1.2][q]; this.misura(); }

  // --- passare da un luogo all'altro ---
  vai(L, x, z, giro) {
    const da = this.luogo; if (da !== L) { da?.esci(); this.luogo = L; L.entra(); this.fx.cambia(L.scena, L.base); this.eroe.entra(L.scena); for (const n of this.amici) n.entra(L.scena); } this.svuotaNemici(); this.colpi.svuota(); this.ombre.svuota(); for (const l of this.luci) l.butta?.(); this.luci.length = 0; this.eroe.metti(x, z, giro); this.camera.dietro(giro); this.camera.nuovo = true; this.motore.primaOmbra = true;
  }
  // --- chi c'e' ---
  nemico(id, livello, x, z, giro, o = {}) { const M = MOSTRI[id], mod = this.modelli[M.modello || 'eroe_vero'], n = new Avversario(this, id, livello, mod, this.mosse, o); n.metti(x, z, giro); n.entra(this.luogo.scena); this.nemici.push(n); return n; }
  svuotaNemici() { for (const n of this.nemici) n.butta(); this.nemici.length = 0; this.turni.clear(); if (this.eroe) this.eroe.aggancio = null; }
  contro(chi) { return chi.squadra === 'noi' ? this.nemici.filter((n) => !n.morto) : [this.eroe, ...this.amici].filter((n) => !n.morto); }
  // attaccano pochi alla volta, e mai chi e' appena caduto a terra
  turno(chi) { if (chi.squadra === 'noi') return true; const E = this.eroe; if (E.morto || this.turni.has(chi)) return this.turni.has(chi); if (E.an.att && ['atterrato', 'rialzo'].includes(E.an.att.nome)) return false; const m = chi.boss ? 1 : this.s.p.livello < 6 ? 1 : 2; return this.turni.size < m + (chi.boss ? 1 : 0) && (chi.boss || this.tTurno <= 0); }
  prendeTurno(chi) { if (chi.squadra === 'noi') return; this.turni.add(chi); this.tTurno = caso(0.35, 0.9); }
  lasciaTurno(chi) { this.turni.delete(chi); }

  // --- il tempo che rallenta ---
  rallenta(k, dur, chi = 'tutti') { this.tempi.push({ k, dur, t: 0, chi }); }
  _tempo(dt) { let a = 1, b = 1; for (let i = this.tempi.length - 1; i >= 0; i--) { const q = this.tempi[i]; q.t += dt; if (q.t > q.dur) { this.tempi.splice(i, 1); continue; } const e = q.t > q.dur - 0.14 ? (q.t - q.dur + 0.14) / 0.14 : 0, k = mix(q.k, 1, e * e * (3 - 2 * e)); if (q.chi === 'loro') b = Math.min(b, k); else a = Math.min(a, k); } this.kTutti = a; this.kLoro = b; }

  // --- quello che chiede chi lotta ---
  suona(nome, o = {}) { if (this.audio) this.audio.suona(nome, o); else this.suoni.push([+this.t.toFixed(3), nome, o.vol ?? 1, o.tono ?? 1]); }
  scossa(q) { this.camera.scossa(q); }
  numero(p, v, tipo) { const testo = typeof v === 'number' ? String(Math.max(1, Math.round(v))) : v; this.ui?.numero({ x: p.x, y: p.y + (tipo === 'preso' ? 0.55 : 0.25), z: p.z, testo, tipo }); }
  eco(chi) { this.ombre.scatta(chi.f, chi.colore, 0.42); }
  passoTerra(x, z, v) { this.audio?.passo?.(this.luogo.passo?.(x, z) || 'erba', lim(v / 6, 0.25, 1)); }
  lampo(q, dur = 0.25) { this.lampoQ = q; this.lampoT = this.lampoDur = dur; }
  caduto(da) { this.rallenta(0.25, 0.9); this.storia?.caduto(da); }
  vinto(n, c) { this.rallenta(n.boss ? 0.12 : 0.35, n.boss ? 1.5 : 0.28); this.suona(n.boss ? 'schianto' : 'botto', { pos: n.pos, vol: 0.8 }); this.camera.calcio(n.boss ? -10 : -4); if (this.eroe.vita < this.eroe.vitaMax * 0.12) this.s.conta('vittoriaAlLimite'); this.s.conta('vinto:' + n.id); if (n.M.maschera) this.s.conta('maschere'); this.storia?.vinto(n, c); }
  faseBoss(n, f) { this.storia?.fase?.(n, f); }

  // --- il battito: un passo di mondo lungo "vero" secondi ---
  passo(vero) {
    let dt = Math.min(0.066, Math.max(0.001, vero)); const I = this.in; I.leggi(dt); this.comandi?.(dt); const ferma = this.pausa || (this.ui?.aperto && !this.viva); if (ferma) { this.ui?.aggiorna(dt); this.audio?.aggiorna(dt); I.pulisci(); return; } this._tempo(dt); this.t += dt;
    // la lotta va a passi corti anche se lo schermo e' lento: i colpi toccano allo stesso modo
    const N = Math.ceil(dt / 0.0215), h = dt / N, E = this.eroe; for (let i = 0; i < N; i++) { const a = h * this.kTutti, b = a * this.kLoro; U.uTempo.value += b; E.passo(a, h); for (const n of this.nemici) n.passo(b); for (const n of this.amici) n.passo(a); separa(this.luogo, [E, ...this.amici, ...this.nemici].filter((q) => !q.fuori && !q.morto)); E.figura(a); for (const n of this.nemici) if (!n.fuori) n.figura(b); for (const n of this.amici) if (!n.fuori) n.figura(a); this.colpi.aggiorna(b); this.tTurno -= b; I.premuti.clear(); }
    const g = dt * this.kTutti * this.kLoro; for (let i = this.nemici.length - 1; i >= 0; i--) if (this.nemici[i].fuori && this.nemici[i].tMorte > 2.6) { this.nemici[i].butta(); this.nemici.splice(i, 1); } for (let i = this.luci.length - 1; i >= 0; i--) if (this.luci[i].aggiorna(g) === false) this.luci.splice(i, 1);
    this.pericolo = !this.filmato && this.nemici.some((n) => n.desto && !n.morto && n.distanza(E) < 14); this.tLotta = this.pericolo ? 1.6 : (this.tLotta || 0) - dt; this.inLotta = this.tLotta > 0; this.storia?.aggiorna(dt, g); this.fx.aggiorna(g); this.ombre.aggiorna(dt); this.camera.aggiorna(dt, I.gx, I.gy); const c = this.camera.cam, cen = this.cen.copy(this.camera.regia ? this.camera.guarda : E.pos); this.luogo.aggiorna(g, c, cen); this._schermo(dt, c, cen); this.audio?.aggiorna(dt); if (this.ui) { this._interfaccia(dt); this.ui.aggiorna(dt); } I.pulisci(); this.autosalva -= dt; if (this.autosalva <= 0) { this.autosalva = 20; this.salva?.(); }
  }
  // luci del mondo legate a chi lotta, colori dello schermo
  _schermo(dt, c, cen) {
    const E = this.eroe, q = U.uGioc.value, r = U.uRadura.value, k = (v) => 1 - Math.exp(-dt * v), film = this.camera.regia && this.luogo.aperta; U.uGiocB.value.w = 0; U.uGiocT.value = 0.93; q.set(E.pos.x, E.pos.y + 0.9, E.pos.z, this.camera.regia ? 0 : 1); const l = this.inLotta && !this.filmato ? 5.5 : 0; if (l) { const m = E.aggancio?.pos || E.pos; r.x = mix(r.x, (E.pos.x + m.x) / 2, k(5)); r.y = mix(r.y, (E.pos.z + m.z) / 2, k(5)); r.z = mix(r.z, l, k(5)); } if (film) { const a = this.camera.cam.position, b = this.camera.guarda, d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 16) { r.x = (a.x + b.x) / 2; r.y = (a.z + b.z) / 2; r.z = d / 2 + 1.6; r.w = 1; } else r.w = 0; } else r.w = mix(r.w, l ? 1 : 0, k(l ? 5 : 2)); const P = this.motore.post.uniforms; if (this.lampoT > 0) { this.lampoT -= dt; P.uLampo.value = this.lampoQ * Math.max(0, this.lampoT / this.lampoDur); } else P.uLampo.value = 0;
    const ferito = lim(1 - E.vita / (E.vitaMax * 0.3)), ist = lim(E.istante * 3); this.sat = mix(this.sat ?? 1, (1 - ferito * 0.5) * (1 - ist * 0.55), k(10)); P.uSaturo.value = this.sat; P.uFoschiaV.value = this.luogo.foschiaV ?? 0; void c; void cen;
  }
  _interfaccia() {
    const u = this.ui, E = this.eroe, s = this.s, q = E.aggancio || E.mira; u.hud({ vita: E.vita, vitaMax: s.vitaMax, energia: E.energia, energiaMax: s.energiaMax, fiato: E.fiato, fiatoMax: s.fiatoMax, visibile: !this.filmato }); u.abilita(E.barra()); const n = q && !q.morto && !this.filmato ? q : null; u.nemico(n ? { nome: n.nome, livello: n.livello, rango: n.rango, vita: n.vita, vitaMax: n.vitaMax, tenuta: n.tenuta, tenutaMax: n.tenutaMax, boss: n.boss, aperto: n.aperto > 0 } : null); if (E.aggancio && !this.filmato) { const p = E.aggancio.centro(this.av), w = this.camera.proietta(p.x, p.y, p.z); u.mirino({ x: w.x, y: w.y, visibile: w.ok, aperto: E.aggancio.aperto > 0 }); } else u.mirino({ x: 0, y: 0, visibile: false }); u.meta?.(this._meta()); u.invito?.(this.filmato ? (this.storia?.saltabile ? { tasto: this.in.tocco ? '' : 'Esc', testo: 'Salta' } : null) : this.invito || null); if (E.istante > 0 !== this.istPrima) { this.istPrima = E.istante > 0; u.istante?.(E.istante); }
  }
  // l'indicatore di dove andare: il punto sullo schermo, oppure da che parte girarsi
  _meta() {
    const o = this.storia?.dove?.(); if (!o) return null; const c = this.camera.cam, E = this.eroe, w = this.camera.proietta(o.p.x, o.p.y + o.su, o.p.z), f = c.getWorldDirection(this._fd ||= V3()), dx = o.p.x - c.position.x, dz = o.p.z - c.position.z, a = Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz), r = this.tela.getBoundingClientRect?.() || { width: 1, height: 1 }, m = this._me ||= {};
    m.x = w.x; m.y = w.y; m.visibile = w.ok && w.x > 0 && w.y > 0 && w.x < r.width && w.y < r.height; m.dist = Math.hypot(o.p.x - E.pos.x, o.p.z - E.pos.z); m.testo = o.testo; m.giro = a; return m;
  }
  disegna() { const av = this.av.copy(this.cen).addScaledVector(this.camera.avanti(this._av2 ||= V3()), this.camera.regia ? 4 : 9); this.motore.disegna(this.luogo.scena, this.camera.cam, { centro: av }); }
  // --- il giro vero, un fotogramma dopo l'altro ---
  parti() { this.ultimo = performance.now(); const giro = (t) => { requestAnimationFrame(giro); const v = Math.min(0.25, (t - this.ultimo) / 1000); this.ultimo = t; if (document.hidden) return; this.passo(v); if (!(this.pausa || this.ui?.aperto)) this.disegna(); this.qualita(v); }; requestAnimationFrame(giro); }
  qualita(dt) { if (this.ui?.aperto) return; this.fps = mix(this.fps, 1 / Math.max(dt, 0.001), 0.04); if (this.s.p.opz.qualita !== 'auto') return; this.lento = this.fps < 44 ? this.lento + dt * (this.fps < 22 ? 2 : 1) : Math.max(0, this.lento - dt * 2); if (this.lento > 2.5) { this.lento = 0; this.fps = 60; const M = this.motore; if (M.scala > 0.74) { M.scala = Math.max(0.72, M.scala - 0.14); this.misura(); } else if (this.dettaglio > 0 && !this.filmato) { M.scala = 0.9; this.imposta(this.dettaglio - 1); } } }
}
void THREE; void R;
