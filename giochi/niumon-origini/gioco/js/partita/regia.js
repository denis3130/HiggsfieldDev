// La regia dei dialoghi: chi parla si vede in faccia, e quando si nomina un posto o qualcuno la camera va a guardarlo.
import * as THREE from '../../vendor/three.module.min.js';
import { caricaModello } from '../motore/modello.js';
import { altezza } from '../mondo/mappa.js';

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
