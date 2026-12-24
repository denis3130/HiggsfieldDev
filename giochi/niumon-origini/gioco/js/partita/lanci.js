// Mirare, lanciare e catturare. I Gusci volano davvero: contano distanza, arco e da che parte colpisci.
import * as THREE from '../../vendor/three.module.min.js';
import { Figura, caricaModello } from '../motore/modello.js';
import { F } from '../motore/effetti.js';
import { altezza } from '../mondo/mappa.js';
import { COSE, SPECIE, REGOLE as R, MOSSE } from './dati.js';
import { psMax } from './niumon.js';
import { lim, mix, caso, lisc } from './tempo.js';

const V = () => new THREE.Vector3(), CENTRO = new THREE.Vector2(0, 0.0);
export class Lanci {
  constructor(G) { this.G = G; this.volo = []; this.bacche = []; this.arco = []; this.bersaglio = null; this.qualita = 0; this.fine = V(); this.dir = V(); this.da = V(); this.tieni = null; this.libere = []; this.carica = 0; }
  async pronto() { this.mod = await caricaModello('guscio'); this.mano = new Figura(this.mod); this.mano.mesh.visible = false; this.G.scena.add(this.mano.mesh); }
  guscio(v) { const f = this.libere.pop() || new Figura(this.mod); f.variante(v); f.scala = 1; f.inclina = f.rolla = 0; f.azzera(); f.u.uLampoM.value = 0; f.u.uDissolvi.value = 0; if (!f.mesh.parent) this.G.scena.add(f.mesh); f.mesh.visible = true; return f; }
  rendi(f) { f.mesh.visible = false; this.libere.push(f); }
  // probabilita' di cattura adesso, da 0 a 1 (null = impossibile)
  probabilita(w, tipo, dietro) {
    const c = COSE[tipo]; if (!c?.forza) return null; if (w.n.grande && w.accorto && w.stato !== 'lotta' && w.stato !== 'stordito') return null; let p = w.s.facile * c.forza * (1 + 1.05 * (1 - w.n.ps / psMax(w.n))); const inganno = w.stato !== 'lotta' && (!w.accorto || w.stato === 'dorme' || w.stato === 'mangia'); if (inganno) p *= 1.35; if (dietro && inganno) p *= c.schiena || 1.5; if (w.stato === 'dorme' || w.stato === 'stordito' || w.st === 'sonno') p *= 1.4; if (w.ostile && w.s.indole === 'feroce') p *= 0.6; p *= lim(1.25 - w.n.liv * 0.022 + this.G.s.grado * 0.07, 0.35, 1.5); if (w.n.grande) p *= 0.6; if (this.G.s.grado >= 4) p *= 1.2; return lim(p, 0.03, 0.97);
  }
  mira(tipo) {
    const G = this.G, E = G.eroe, cam = G.vista.cam, c = COSE[tipo] || { vel: 16, g: 14 }, o = cam.position, dir = this.dir.set(CENTRO.x, CENTRO.y, 0.5).unproject(cam).sub(o).normalize(); const da = this.da; if (E.f) E.f.punto('petto', da, 0, 0.35, 0.1); else da.copy(E.pos).setY(E.pos.y + 1.2);
    let w = tipo === 'lumino' ? (G.boss.mirabile(o, dir) || null) : G.selv.mirato(o, dir, G.in.tocco ? 0.10 : 0.045, tipo === 'guscioVento' ? 36 : 28); const r = G.mondo.ost.raggio(o, V().copy(o).addScaledVector(dir, 40), 0); if (w && r.chi && r.t * 40 < o.distanceTo(w.centro) - 1) w = null; this.bersaglio = w; const T = this.fine;
    if (w) { T.copy(w.centro); const t = da.distanceTo(T) / c.vel; if (w.vel > 0.3) { T.x += Math.sin(w.giro) * w.vel * t * 0.8; T.z += Math.cos(w.giro) * w.vel * t * 0.8; } } else { let t = 3; for (; t < 46; t += 0.5) { const y = o.y + dir.y * t, h = Math.max(altezza(o.x + dir.x * t, o.z + dir.z * t), -0.1); if (y < h) break; } t = Math.min(t, r.chi ? r.t * 40 : 99); T.copy(o).addScaledVector(dir, t); }
    this.vel0 = this.balistica(da, T, c.vel, c.g); const p = V().copy(da), v = V().copy(this.vel0); this.arco.length = 0; for (let i = 0; i < 60; i++) { this.arco.push(p.clone()); v.y -= c.g * 0.04; p.addScaledVector(v, 0.04); if (p.y < altezza(p.x, p.z) || (w && p.distanceTo(w.centro) < w.raggio + 0.2)) { this.arco.push(p.clone()); break; } } this.dietro = w ? w.daDietro?.(da.x, da.z) > 0.45 : false; this.prob = w && c.forza ? this.probabilita(w, tipo, this.dietro) : undefined; return w;
  }
  balistica(da, a, v, g) { const dx = a.x - da.x, dz = a.z - da.z, dy = a.y - da.y, d = Math.max(0.01, Math.hypot(dx, dz)), v2 = v * v, D = v2 * v2 - g * (g * d * d + 2 * dy * v2), t = D >= 0 ? (v2 - Math.sqrt(D)) / (g * d) : 1, c = 1 / Math.sqrt(1 + t * t); return V().set((dx / d) * c * v, t * c * v, (dz / d) * c * v); }
  // nella mano mentre si mira
  mostra(tipo, si) { const m = this.mano; if (!m) return; m.mesh.visible = !!si; if (!si) return; m.variante(COSE[tipo]?.var || 'base'); this.G.eroe.f.punto('maD', m.pos, 0, -0.05, 0.02); m.scala = 0.85; m.giro = this.G.eroe.giro; m.aggiorna(); }
  lancia(tipo, extra = {}) {
    const G = this.G, E = G.eroe, c = COSE[tipo] || { vel: 16, g: 14 }, da = V(); E.f.punto('maD', da); const v = this.vel0 ? this.balistica(da, this.fine, c.vel, c.g) : V().set(Math.sin(E.giro) * c.vel, 3, Math.cos(E.giro) * c.vel); G.audio.suona('lancio'); E.an.azione('lancio', 0.42);
    const o = { tipo, p: da, v, g: c.g, t: 0, f: this.guscio(tipo === 'bacca' ? 'base' : c.var || 'base'), ...extra, mirato: this.bersaglio }; if (tipo === 'bacca' || tipo === 'lumino') o.f.mesh.visible = false; o.da = V().copy(E.pos); this.volo.push(o); return o;
  }
  aggiorna(dt) {
    const G = this.G;
    for (let i = this.volo.length - 1; i >= 0; i--) {
      const o = this.volo[i]; o.t += dt; const n = Math.max(1, Math.ceil((o.v.length() * dt) / 0.25)), h = dt / n; let fine = false; if (o.mirato && !o.mirato.via && o.t < 1.2 && o.mirato.centro) { const T = o.mirato.centro, d = V().copy(T).sub(o.p), t = Math.max(0.05, d.length() / o.v.length()); if (d.dot(o.v) > 0) { o.v.x = mix(o.v.x, d.x / t, Math.min(1, dt * 3)); o.v.z = mix(o.v.z, d.z / t, Math.min(1, dt * 3)); } }
      for (let k = 0; k < n && !fine; k++) { o.v.y -= o.g * h; const pr = V().copy(o.p); o.p.addScaledVector(o.v, h); const w = this.tocca(o); if (w) { fine = true; this.colpito(o, w); break; } const ob = G.mondo.ost.raggio(pr, o.p, 0.05); if (ob.chi && o.t > 0.05) { fine = true; o.p.lerpVectors(pr, o.p, ob.t); this.aTerra(o, true); break; } const y = altezza(o.p.x, o.p.z); if (o.p.y < Math.max(y, -0.05) + 0.06) { o.p.y = Math.max(y, -0.05) + 0.06; fine = true; this.aTerra(o, false, y < -0.1); } }
      if (o.f.mesh.visible) { o.f.pos.copy(o.p); o.f.pos.y -= 0.1; o.f.giro += dt * 14; o.f.inclina += dt * 9; o.f.aggiorna(); if (o.tipo === 'guscioVento' && Math.random() < 0.6) G.fx.scia('Vento', o.p, 0.6); } if (o.tipo === 'bacca') G.fx.metti({ x: o.p.x, y: o.p.y, z: o.p.z, f: F.tondo, c1: '#b02c50', c2: '#ff7c98', da: 0.24, a: 0.2, vita: 0.05, luce: 1 }); if (o.tipo === 'lumino') { G.fx.metti({ x: o.p.x, y: o.p.y, z: o.p.z, f: F.luce, c1: '#ffc83c', c2: '#fffbe0', da: 0.7, a: 0.5, vita: 0.06, luce: 1, r: o.t * 9 }); G.fx.scia('Luce', o.p, 0.8); } if (fine || o.t > 5) { this.rendi(o.f); this.volo.splice(i, 1); }
    }
    for (let i = this.bacche.length - 1; i >= 0; i--) { const b = this.bacche[i]; b.t += dt; G.fx.metti({ x: b.x, y: b.y + 0.10, z: b.z, f: F.tondo, c1: '#b02c50', c2: '#ff7c98', da: 0.26, a: 0.26, vita: 0.03, luce: 0 }); if (b.finita || b.t > 30) { b.finita = true; this.bacche.splice(i, 1); } }
  }
  tocca(o) { const G = this.G; if (o.tipo === 'lumino') return G.boss.tocca(o.p) ? G.boss : null; if (o.compagno && G.boss.attivo && G.boss.tocca(o.p, 1.2)) return G.boss; for (const w of G.selv.lista) { if (w.stato === 'preso' || w.stato === 'ko' || w.via || (w.stato === 'lotta' && !COSE[o.tipo]?.forza)) continue; if (o.p.distanceTo(w.centro) < w.raggio + 0.20 + (o.compagno ? 0.35 : 0)) return w; } return null; }
  colpito(o, w) {
    const G = this.G; if (w === G.boss) return o.compagno ? G.boss.scendeInCampo(o.compagno, o.p) : G.boss.illumina(o.p); if (o.compagno) return G.comp.atterra(o.compagno, o.p, w); if (o.tipo === 'bacca') { this.posaBacca(o.p.x, o.p.z); return; } const dietro = w.daDietro(o.da.x, o.da.z) > 0.45 && !w.accorto; this.cattura(o, w, dietro);
  }
  aTerra(o, urto, acqua) {
    const G = this.G; if (o.compagno) return G.comp.atterra(o.compagno, o.p, null); if (acqua) { G.mondo.acqua.anello(o.p.x, o.p.z); G.audio.suona('tonfo', { pos: o.p }); G.fx.scoppio(o.p.x, 0.05, o.p.z, 7, { f: F.goccia, c1: '#4c9cd8', c2: '#e0fcff', v: 1.5, su: 2.6, g: 10, da: 0.2, a: 0.1 }); return; } if (o.tipo === 'bacca') return this.posaBacca(o.p.x, o.p.z); if (o.tipo === 'lumino') { G.fx.scoppio(o.p.x, o.p.y, o.p.z, 8, { f: F.stella, c1: '#ffc83c', c2: '#fffbe0', v: 2, luce: 1, gira: 1 }); return; }
    G.fx.polvere(o.p.x, o.p.y, o.p.z, 3); G.audio.suona('legnetto', { pos: o.p }); // chi e' vicino sente il rumore
    for (const w of G.selv.lista) if (w.pos.distanceTo(o.p) < 5 && !w.occupato) w.allerta = Math.max(w.allerta, 0.5); if (Math.random() < 0.6 && COSE[o.tipo]?.forza) G.mondoOggetti.lascia(o.tipo, o.p.x, o.p.z); else G.fx.scoppio(o.p.x, o.p.y, o.p.z, 5, { f: F.quadro, c1: '#7c4c28', c2: '#c89058', v: 1.6, g: 9, da: 0.12, a: 0.05, gira: 1 });
  }
  posaBacca(x, z) { const G = this.G, b = { x, y: G.mondo.base(x, z), z, t: 0 }; this.bacche.push(b); G.audio.suona('legnetto', { pos: b }); for (const w of G.selv.lista) { const d = Math.hypot(w.pos.x - x, w.pos.z - z); if (d < 13 && !w.occupato && !w.ostile && !w.acqua && !['scappa', 'allarme', 'mangia'].includes(w.stato) && (!w.n.grande || Math.random() < 0.6)) { w.cambia('mangia', { bacca: b, mastica: 0 }); G.fx.segno(F.nota, { x: w.pos.x, y: w.pos.y + w.alto + 0.4, z: w.pos.z }, '#2c7c4c', '#a8f0a0', 0.5, 0.9); break; } } }

  // tre scossoni, poi si chiude o si rompe. Nel frattempo chi gioca puo' continuare a muoversi.
  async cattura(o, w, dietro, daLotta = null) {
    const G = this.G, T = G.tempo, tipo = o.tipo, prob = this.probabilita(w, tipo, dietro), in_ = !w.accorto && !daLotta; if (dietro) { G.ricerca(w.id, 'schiena'); G.audio.suona('schiena'); G.ui.scritta('Alle spalle!', w.centro, 'oro'); }
    if (prob === null) { G.audio.suona('rimbalza', { pos: w.pos }); G.ui.scritta('È infuriato!', w.centro, 'rosso'); G.fx.colpo('Neutro', w.centro, 0.5); w.offendi(); return false; }
    const prima = w.stato, f = this.guscio(COSE[tipo].var), c = w.centro.clone(), p = c.clone(), giu = w.acqua ? -0.02 : Math.max(altezza(w.pos.x, w.pos.z), -0.02); w.cambia('preso'); w.f.occhi = 4; G.fermaImmagine(0.05); G.audio.suona('presa', { pos: w.pos }); G.fx.colpo('Luce', c, 0.8); f.pos.copy(p); f.giro = Math.atan2(G.eroe.pos.x - p.x, G.eroe.pos.z - p.z); const s0 = w.scala, col = G.fx.colori(w.s.tipo);
    await T.anima(0.42, (k) => { const e = k * k; p.y = c.y + 0.55 * lisc(0, 0.5, k); f.pos.copy(p); f.azzera(); f.gira('sopra', -1.9 * lisc(0, 0.25, k) * (1 - lisc(0.82, 1, k))); f.aggiorna(); w.f.lampo(lisc(0, 0.35, k), ...[1, 0.97, 0.85]); w.f.scala = s0 * (1 - e * 0.98); w.f.pos.set(mix(w.pos.x, p.x, e), mix(w.pos.y, p.y, e), mix(w.pos.z, p.z, e)); w.f.aggiorna(); if (k > 0.1 && k < 0.95) G.fx.metti({ x: w.pos.x + caso(-0.5, 0.5), y: w.pos.y + caso(0, w.alto), z: w.pos.z + caso(-0.5, 0.5), f: F.scintilla, c1: col[0], c2: col[1], da: 0.22, a: 0.08, vita: 0.25, luce: 1, verso: p }); });
    w.nascosta = true; w.f.mesh.visible = false; G.audio.suona('chiude', { pos: p }); const y0 = p.y; await T.anima(0.34, (k) => { const q = k < 0.62 ? 1 - (k / 0.62) ** 2 : 0.16 * Math.sin(((k - 0.62) / 0.38) * Math.PI); p.y = giu + (y0 - giu) * (k < 0.62 ? q : 0) + (k >= 0.62 ? q : 0); f.pos.copy(p); f.azzera(); f.aggiorna(); }); if (!w.acqua) G.fx.polvere(p.x, giu, p.z, 3); else G.mondo.acqua.anello(p.x, p.z);
    const ok = Math.random() < prob, giri = ok ? (prob > 0.85 ? 1 : 2) : Math.random() < prob ? 2 : Math.random() < 0.6 ? 1 : 0; for (let i = 0; i <= giri; i++) { await T.attendi(0.12); G.audio.suona('scossone', { pos: p, tono: 1 + i * 0.12 }); await T.anima(0.30, (k) => { f.pos.copy(p); f.pos.y = p.y + Math.abs(Math.sin(k * Math.PI)) * 0.07; f.rolla = Math.sin(k * Math.PI * 2) * 0.42; f.aggiorna(); }); G.fx.metti({ x: p.x, y: p.y + 0.3, z: p.z, f: F.stella, c1: '#e8b030', c2: '#fff4b0', da: 0.2, a: 0.35, vita: 0.2, luce: 1 }); }
    if (ok) {
      f.lampo(0.8); G.audio.suona('preso', { pos: p }); G.fx.scoppio(p.x, p.y + 0.2, p.z, 14, { f: F.stella, c1: '#f0b428', c2: '#fffad0', v: 2.6, su: 2, g: 4, luce: 1, gira: 1, da: 0.34, a: 0.05, vita: 0.7 }); for (let i = 0; i < 5; i++) G.fx.metti({ x: p.x, y: p.y + 0.2, z: p.z, vy: 5 + i * 0.7, fr: 1.6, f: F.fumo, n: 4, c1: '#e8e0d0', c2: '#ffffff', da: 0.3, a: 0.5, vita: 0.7 + i * 0.05 }); G.fx.onda(p.x, p.z, { r1: 2.2, dur: 0.45, c1: '#ffd860', c2: '#fffbe0' }); T.anima(0.25, (k) => f.lampo(0.8 * (1 - k))); w.finito = true; G.preso(w, { zitto: in_ || dietro, daLotta }); await T.attendi(0.35); const a = p.clone(); await T.anima(0.4, (k) => { const E = G.eroe.pos; f.pos.set(mix(a.x, E.x, k), mix(a.y, E.y + 0.9, k) + Math.sin(k * Math.PI) * 1.2, mix(a.z, E.z, k)); f.scala = 1 - k * 0.6; f.giro += 0.3; f.aggiorna(); }); this.rendi(f); return true;
    }
    G.audio.suona('rotto', { pos: p }); G.fx.colpo('Neutro', p, 1); G.fx.scoppio(p.x, p.y + 0.1, p.z, 9, { f: F.quadro, c1: '#7c4c28', c2: '#c89058', v: 2.6, su: 2, g: 10, da: 0.16, a: 0.06, gira: 1 }); this.rendi(f); w.nascosta = false; G.ui.scritta('È scappato!', p, 'bianco'); G.audio.verso(w.id, w.pos);
    T.anima(0.25, (k) => { w.f.scala = s0 * mix(0.2, 1, lisc(0, 1, k)); w.f.lampo(0.9 * (1 - k), 1, 0.97, 0.85); if (k >= 1) w.f.scala = s0; }); if (daLotta) { w.cambia('lotta'); return false; } w.cambia(prima === 'preso' ? 'gira' : 'gira'); w.umore = -1; w.allarma(); return false;
  }
}

// colpi lanciati dai Niumon: verso chi gioca o durante le lotte
export class Tiri {
  constructor(G) { this.G = G; this.l = []; }
  bocca(w, o = V()) { return o.set(w.pos.x + Math.sin(w.giro) * w.raggio * 1.2, w.pos.y + w.alto * 0.52, w.pos.z + Math.cos(w.giro) * w.raggio * 1.2); }
  nemico(w, tipo) { const G = this.G, da = this.bocca(w), E = G.eroe, a = V().copy(E.pos); a.y += 0.75; if (E.vel > 1) a.addScaledVector(E.dir, E.vel * (da.distanceTo(a) / 11) * 0.55); const v = a.sub(da).normalize().multiplyScalar(11); G.audio.suona('tiro' + tipo, { pos: w.pos, vol: 0.7 }); this.l.push({ tipo, p: da, v, t: 0, danno: 6 + w.n.liv * 0.8, da: w }); }
  aggiorna(dt) {
    const G = this.G, E = G.eroe; for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i]; if (!o) continue; o.t += dt; o.p.addScaledVector(o.v, dt); if (o.g) o.v.y -= o.g * dt; const [c1, c2] = G.fx.colori(o.tipo); G.fx.metti({ x: o.p.x, y: o.p.y, z: o.p.z, f: F.tondo, c1, c2, da: (o.r || 0.24) * 2, a: (o.r || 0.24) * 1.4, vita: 0.05, luce: 1 }); G.fx.scia(o.tipo, o.p, o.r ? 1.3 : 0.9); let via = o.t > 3; const d = Math.hypot(E.pos.x - o.p.x, E.pos.z - o.p.z); if (d < 0.42 + (o.r || 0.1) && o.p.y > E.pos.y - 0.2 && o.p.y < E.pos.y + 1.6 - E.pBasso * 0.5) { if (E.colpisci(o.danno, { x: o.p.x - o.v.x, z: o.p.z - o.v.z }, 5)) { G.fx.colpo(o.tipo, o.p, 0.7); via = true; } } if (o.p.y < altezza(o.p.x, o.p.z) + 0.05) { G.fx.colpo(o.tipo, o.p, 0.5); via = true; } if (!via && o.t > 0.1 && G.mondo.ost.raggio(V().copy(o.p).addScaledVector(o.v, -dt), o.p, 0).chi) { G.fx.colpo(o.tipo, o.p, 0.5); via = true; } if (via) this.l.splice(i, 1); }
  }
  // in lotta: vola fino al bersaglio in un tempo fisso
  async vola(tipo, da, a, dur, { n = 1, r = 1, arco = 0 } = {}) { const G = this.G, p = V(); await G.tempo.anima(dur, (k) => { for (let i = 0; i < n; i++) { const q = lim(k * (1 + 0.12 * (n - 1)) - i * 0.12), o = Math.sin(q * Math.PI); p.lerpVectors(da, a, q); p.y += o * arco; if (n > 1) { p.x += Math.sin(i * 2.4) * o * 0.35; p.y += Math.cos(i * 2.4) * o * 0.3; } if (q > 0 && q < 1) { const [c1, c2] = G.fx.colori(tipo); if (['Luce', 'Ombra', 'Fuoco', 'Acqua'].includes(tipo)) G.fx.metti({ x: p.x, y: p.y, z: p.z, f: F.tondo, c1, c2, da: 0.42 * r, a: 0.3 * r, vita: 0.05, luce: 1 }); G.fx.scia(tipo, p, r); } } }); }
}
export { R, SPECIE, MOSSE };
