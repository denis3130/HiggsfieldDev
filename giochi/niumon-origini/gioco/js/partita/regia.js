// La regia dei dialoghi: chi parla si vede in faccia, e quando si nomina un posto o qualcuno la camera va a guardarlo.
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { F, M } from '../motore/effetti.js';
import { altezza } from '../mondo/mappa.js';
import { SPECIE } from './dati.js';
import { psMax } from './niumon.js';
import { mix, lisc, caso } from './tempo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Regia {
  constructor(G) { this.G = G; this.chi = null; this.mosso = false; this.ospiti = []; }
  // da chiamare prima di ogni battuta: [chi, testo, piano]
  battuta(chi, piano) {
    const G = this.G, g = G.gente?.l[chi]; if (G.stato !== 'gioca' || G.boss.attivo || G.boss.finendo || G.lotta.attiva) return; for (const p of Object.values(G.gente.l)) p.inScena = p === g;
    if (piano) { this.chi = null; if (piano !== 'largo') this[piano](); return; } if (!g || g.nascosta || this.chi === chi) return; this.chi = chi; this.medio(g);
  }
  // stacco netto tra un'inquadratura e l'altra; dal gioco alla prima, se e' vicina, si scivola
  taglia(fn, vicino) { const v = this.G.vista, dolce = !this.mosso && !v.regia && vicino; v.inquadra(fn, dolce ? 0.5 : 0.01); if (!dolce) { v.sx = v.sy = 0; } v.kr = 0; this.mosso = true; }
  // mezza figura di chi parla, vista dalla parte dell'eroe e dal lato senza ostacoli
  medio(g) {
    const G = this.G, v = G.vista, E = G.eroe.pos, p = g.pos, largo = v.asp > 1, a0 = Math.atan2(E.x - p.x, E.z - p.z), d = largo ? 2.75 : 3.0, alto = 1.42, testa = V(p.x, p.y + 1.25, p.z); let a = a0 + 0.5, best = 1e9;
    for (const q of [0.5, -0.5, 0.85, -0.85, 1.2, -1.2]) { const c = V(p.x + Math.sin(a0 + q) * d, p.y + alto, p.z + Math.cos(a0 + q) * d), l = Math.hypot(c.x - E.x, c.z - E.z), voto = (G.mondo.ost.raggio(c, testa, 0.25).chi ? 10 : 0) + (altezza(c.x, c.z) > c.y - 0.4 ? 10 : 0) + (l < 0.9 ? 6 : 0) + Math.abs(q) * 0.3 + (q < 0 ? 0.05 : 0); if (voto < best) { best = voto; a = a0 + q; } }
    this.taglia(() => ({ pos: V(p.x + Math.sin(a) * d, p.y + alto, p.z + Math.cos(a) * d), guarda: V(p.x, p.y + (largo ? 0.86 : 0.92), p.z), fov: 40 }), Math.hypot(E.x - p.x, E.z - p.z) < 4);
  }
  // al corno: loro due di spalle, il Grande Guscio in mezzo
  monte() { const f = this.G.corno.monte(); this.taglia((dt) => f(dt), false); }
  facce() { this.taglia(this.G.corno.facce(), false); }
  // i tre che aspettano davanti al fuoco
  tre() { const largo = this.G.vista.asp > 1, y = altezza(0, 136); this.taglia((dt, v) => { v.kr += dt; const k = Math.min(1, v.kr / 6) * 0.35; return largo ? { pos: V(0.9 - k, y + 1.3, 130.7 + k), guarda: V(-0.15, y + 0.28, 136), fov: 40 } : { pos: V(2.5 - k, y + 1.9, 129.4 + k), guarda: V(0, y + 0.1, 136), fov: 40 }; }); }
  // due che si guardano, ripresi di fianco dal lato piu' libero
  due(a, b, { d, su, occhi, dolce = false }) {
    const G = this.G, m = V().lerpVectors(a, b, 0.5), l = V().subVectors(b, a).setY(0); if (l.lengthSq() < 0.04) l.set(0, 0, 1); l.normalize(); let s = 1, best = 1e9;
    for (const q of [1, -1]) { const c = V(m.x - l.z * d * q, m.y + su, m.z + l.x * d * q), voto = (G.mondo.ost.raggio(c, V(m.x, m.y + occhi, m.z), 0.35).chi ? 5 : 0) + (altezza(c.x, c.z) > c.y - 0.3 ? 5 : 0) + Math.hypot(c.x - G.vista.cam.position.x, c.z - G.vista.cam.position.z) * 0.05; if (voto < best) { best = voto; s = q; } }
    this.taglia(() => ({ pos: V(m.x - l.z * d * s, m.y + su, m.z + l.x * d * s), guarda: V(m.x, m.y + occhi, m.z), fov: 40 }), dolce);
  }
  // l'eroe e il compagno appena scelto
  noi() { const G = this.G, E = G.eroe.pos, c = G.comp?.pos || E, giro = Math.atan2(c.x - E.x, c.z - E.z), largo = G.vista.asp > 1; G.eroe.giro = giro; if (G.comp) { G.comp.giro = giro + Math.PI; G.comp.fermoLi = true; } this.due(E, c, { d: largo ? 3.3 : 4.5, su: 0.85, occhi: largo ? 0.62 : 0.7, dolce: true }); }
  // l'evoluzione: si fa buio, il Niumon si alza in una spirale di luce, le due sagome si alternano sempre piu' in fretta, poi l'esplosione
  async evolvi(n) {
    const G = this.G, T = G.tempo, fx = G.fx; if (!(await G.quando(0)) || !n.pronto) return; G.evolvendo = true; const E = G.eroe, da = n.id, a = n.pronto, c = G.comp; delete n.pronto; E.scendi(); E.stato = 'filmato'; E.vel = 0; E.mira = 0; if (c.fuori) c.via(); const gi = E.giro, x = E.pos.x + Math.sin(gi) * 2.1, z = E.pos.z + Math.cos(gi) * 2.1; await c.esci(n, x, z, { effetto: false }); const nuovo = await caricaModello(a); c.occupato = true; c.stato = 'lotta'; c.giro = gi + Math.PI; G.ui.hud(false); G.audio.musica('silenzio'); fx.nuv = G.mondo.cielo.u;
    const p = c.pos.clone(), v = G.vista, sc = V(), [c1, c2] = fx.colori(SPECIE[da].tipo), [d1, d2] = fx.colori(SPECIE[a].tipo), h = Math.max(c.alto, nuovo.alto * n.taglia), R = { t: 0, alza: 0, l: 1, giro: 0 }, ca = V(), gu = V(), nit = [1.1, 0.9]; v.regia = null;
    v.inquadra((dt) => { R.t += dt; const st = v.asp < 1, an = gi + 1.08 + R.t * 0.03 + R.giro, l = (st ? 5.0 : 4.1) * R.l, y = p.y + h * 0.5 + R.alza * 0.75; gu.set(p.x, y, p.z); ca.set(p.x + Math.sin(an + Math.PI) * l, p.y + 0.42 + h * 0.22, p.z + Math.cos(an + Math.PI) * l); return { pos: ca, guarda: gu, fov: 38, fuoco: nit }; }, 0.7);
    await G.ui.parole([['voce', 'Eh? ' + G.nome(n) + ' sta cambiando…']]); G.audio.suona('evolve'); fx.penombra(0.80, 3.1, [0.6, 0.7, 1.4]);
    // le due sagome: quella di adesso e quella che sta per nascere, tutte di luce
    const S = new Figura(nuovo), lu = fx.lin(d2), LC = lu.map((v) => 0.95 + v * 1.1), scala = n.taglia, nas = [0, 1, 2, 3].map((i) => fx.nastro({ c1: i % 2 ? '#ffffff' : d2, c2: i % 2 ? d2 : d1, w: 0.13, dur: 0.34 })), LV = 1.9; S.mesh.visible = false; S.giro = c.giro; S.lampo(1, LC[0], LC[1], LC[2]); G.scena.add(S.mesh); let fase = 0;
    fx.vol.metti({ modo: M.luce, a: V(p.x, p.y, p.z), b: V(p.x, p.y + 7, p.z), r0: 0.75, r1: 1.0, mosso: 0.1, fitto: 4, corsa: 1.6, dur: LV + 0.1, nasce: 0.35, muore: 0.1, opaco: 0.30, testa: false, c1: d1, c2: d2 }); fx.vol.metti({ modo: M.vento, a: V(p.x, p.y, p.z), b: V(p.x, p.y + 2.6, p.z), r0: 1.35, r1: 0.7, mosso: 0.2, fitto: 3, giro: 2.4, corsa: 1.6, dur: LV + 0.1, nasce: 0.3, muore: 0.15, testa: false, opaco: 0.32, c1: d1, c2: '#ffffff' });
    await T.anima(LV, (k) => {
      R.alza = lisc(0.05, 0.7, k) * 0.62 + Math.sin(k * 9) * 0.03; R.l = 1 - 0.20 * lisc(0, 1, k); R.giro = -0.22 * k * k; fase += (G.dtOra || 0.016) * mix(3, 17, k * k); const alt = k > 0.34 && Math.floor(fase) % 2 === 1, pu = 1 + 0.05 * Math.sin(fase * 6.28); c.pos.y = p.y + R.alza; if (c.f) { c.f.lampo(lisc(0, 0.30, k), LC[0], LC[1], LC[2]); c.f.mesh.visible = !alt; c.f.scala = c.scala * pu; } S.mesh.visible = alt; S.pos.set(p.x, p.y + R.alza, p.z); S.scala = scala * mix(0.72, 0.96, k) * pu; S.giro = c.giro; S.aggiorna();
      for (let i = 0; i < 4; i++) { const an = k * (9 + k * 16) + i * 1.5708, r = mix(1.7, 0.75, k), y = p.y + (0.5 - 0.5 * Math.cos((k * 1.7 + i * 0.25) * 6.283)) * (h + 0.9 + R.alza); sc.set(p.x + Math.cos(an) * r, y, p.z + Math.sin(an) * r); nas[i]?.punto(sc); }
      const an = caso(6.28), r = mix(2.4, 1.2, k); fx.metti({ x: p.x + Math.cos(an) * r, y: p.y + caso(0, 0.6), z: p.z + Math.sin(an) * r, vy: caso(1, 2.4), f: Math.random() < 0.3 ? F.stella : F.scintilla, c1: k < 0.5 ? c1 : d1, c2: d2, da: 0.17, a: 0.03, vita: 0.6, luce: 1, verso: { x: p.x, y: p.y + R.alza + h * 0.5, z: p.z } }); fx.metti({ x: p.x, y: p.y + R.alza + h * 0.5, z: p.z, f: F.bagliore, c1: d1, c2: d2, da: 1.8 + k * 2.6, a: 1, vita: 0.05, luce: 1, avanti: -0.9 }); v.trema = Math.max(v.trema, k * k * 0.07);
    });
    S.butta(); n.id = a; n.ps = psMax(n); await c.esci(n, p.x, p.z, { effetto: false }); c.occupato = true; c.stato = 'lotta'; c.giro = gi + Math.PI; c.pos.copy(p); c.pos.y += R.alza; G.lampo(0.85, 1, 0.95, 0.85, 0.22); v.scossa(0.32); G.audio.verso(a, p); const ce = V(p.x, p.y + R.alza + c.alto * 0.5, p.z); fx.uscita(c.pos, c.alto, c.raggio, SPECIE[a].tipo, 1.6); fx.colpo(SPECIE[a].tipo, ce, 1.1); fx.lampo(ce, d2, 11, 1.1, 1.3);
    for (let i = 0; i < 14; i++) fx.metti({ x: ce.x, y: ce.y, z: ce.z, f: F.raggio, r: (i / 14) * 6.283 + caso(0.25), vr: caso(-0.4, 0.4), sy: 8, da: 0.16, a: caso(0.5, 0.8), vita: caso(0.4, 0.7), c1: d1, c2: '#fffbe0', luce: 1 }); fx.onda(p.x, p.z, { r1: 7, dur: 0.9, w: 0.5, c1: d1, c2: d2 }); T.attendi(0.12).then(() => fx.onda(p.x, p.z, { r1: 5, dur: 0.8, w: 0.2, c1: d2, c2: '#ffffff' })); fx.scoppio(ce.x, ce.y, ce.z, 34, { f: F.scintilla, c1: d1, c2: d2, v: 5.5, su: 2.6, g: 3.5, luce: 1, da: 0.17, a: 0.03, vita: 1.2 });
    const y0 = R.alza; T.anima(0.42, (k) => { const q = k < 0.6 ? 1 - (k / 0.6) ** 2 : 0; R.alza = y0 * q; c.pos.y = p.y + R.alza; if (k >= 1) fx.polvere(p.x, p.y, p.z, 6); }); T.anima(0.8, (k) => { if (c.f) c.f.lampo((1 - k) ** 2, 1, 0.95, 0.8); R.l = mix(0.80, 0.98, lisc(0, 1, k)); }).then(() => c.f?.lampo(0)); c.an.azione('esulta', 1.1, { giro: true }); await T.attendi(1.1); G.ricerca(da, 'evolve'); G.scheda(a).visto = true; if (!G.scheda(a).presi) G.ricerca(a, 'presi');
    await G.ui.parole([['voce', SPECIE[da].nome + ' è diventato ' + SPECIE[a].nome + '!']]); c.occupato = false; c.stato = 'segue'; E.stato = 'libero'; v.libera(0.7); G.ui.hud(true); G.audio.musica(null); G.evolvendo = false; G.ui.squadra(); G.ui.mano(); G.salvaPresto();
  }
  // l'eroe davanti a chi ha salutato
  incontro(g) { const largo = this.G.vista.asp > 1, E = this.G.eroe.pos, su = (p) => V(p.x, p.y + 1, p.z); this.chi = g.id; g.inScena = true; if (Math.hypot(E.x - g.pos.x, E.z - g.pos.z) > (largo ? 2.4 : 1.95) || this.G.mondo.ost.raggio(su(E), su(g.pos), 0.1).chi) return this.medio(g); this.due(this.G.eroe.pos, g.pos, { d: largo ? 3.7 : 5.2, su: 1.25, occhi: largo ? 0.86 : 0.8, dolce: true }); }
  // il prato, con un Orecchiotto a orecchie dritte
  prato() { const G = this.G, x = 3.5, z = 97, y = altezza(x, z); this.ospite('orecchiotto', x, z, 0.5).then((o) => { if (o) o.an.stato?.('attento', true); }); this.taglia((dt, v) => { v.kr += dt; const k = Math.min(1, v.kr / 9); return { pos: V(x + 2.6 - k * 0.5, y + 1.25, z + 4.6 - k * 0.6), guarda: V(x - 0.4, y + 0.55, z), fov: 44 }; }); void G; }
  // bosco a ovest e lago a est, dall'alto
  valle() { this.taglia((dt, v) => { v.kr += dt; const k = Math.min(1, v.kr / 9); return { pos: V(-10 + k * 6, 46, 118), guarda: V(-6 + k * 12, 6, 30), fov: 58 }; }); }
  // il Cerchio Antico sepolto nella Foschia
  cerchio() { const x = 3.4, z = -93.5, y = altezza(x, z), ya = altezza(0, -106); this.taglia((dt, v) => { v.kr += dt; const k = Math.min(1, v.kr / 12); return { pos: V(x - k * 0.8, y + 1.7, z - k * 2), guarda: V(0, ya + 2.7, -107), fov: 48 }; }); }
  // il Cervento venuto a cercarti
  async visita() { const G = this.G, x = -6.2, z = 139.4, y = altezza(x, z), largo = G.vista.asp > 1; this.ospite('cervento', x, z, 2.5).then((o) => o?.an.azione('annusa', 1.4)); this.taglia(() => ({ pos: V(x + (largo ? 3.4 : 4.4), y + 1.5, z - (largo ? 3.6 : 4.8)), guarda: V(x, y + (largo ? 1.05 : 1.0), z), fov: 42 }), false); }
  async ospite(id, x, z, giro) { if (this.ospiti.some((o) => o.id === id)) return null; const G = this.G, mod = await caricaModello(id), o = G.gente.persona(id, mod, x, z, giro); if (!this.mosso) { o.butta(); return null; } this.ospiti.push(o); return o; }
  aggiorna(dt) { for (const o of this.ospiti) o.aggiorna(dt); }
  // fine del dialogo: si torna dietro all'eroe
  fine() {
    const G = this.G; for (const p of Object.values(G.gente?.l || {})) p.inScena = false; for (const o of this.ospiti) this.via(o); this.ospiti = []; this.chi = null; if (G.comp) G.comp.fermoLi = false; if (!this.mosso) return; this.mosso = false; const v = G.vista; v.libera(Math.hypot(v.cam.position.x - G.eroe.pos.x, v.cam.position.z - G.eroe.pos.z) < 13 ? 0.55 : 0.01);
  }
  via(o) { const G = this.G, lontano = Math.hypot(o.pos.x - G.eroe.pos.x, o.pos.z - G.eroe.pos.z) > 25; if (lontano) return o.butta(); G.tempo.anima(0.6, (q) => { o.aggiorna(G.dtOra || 0.016); o.f.u.uDissolvi.value = q; }).then(() => o.butta()); }
}
