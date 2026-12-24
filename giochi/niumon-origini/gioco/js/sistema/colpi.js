// Chi colpisce chi, e quanto pesa: la lama spazza l'aria, i colpi si fermano un attimo quando toccano, volano scintille.
import { F } from '../motore/effetti.js';
import { REGOLE as R } from './regole.js';
import { V3, lim, avv, caso, mix } from './combattente.js';

const H = Math.hypot, A0 = V3(), B0 = V3(), Q0 = V3(), PP = V3(), C0 = V3();
export class Colpi {
  constructor(G) { this.G = G; this.volanti = []; this.attese = []; }
  svuota() { for (const v of this.volanti) v.butta?.(); this.volanti.length = this.attese.length = 0; }
  // fa succedere una cosa tra t secondi (tempo del mondo)
  tra(t, f) { this.attese.push({ t, f }); }

  // --- la lama: quattro istanti fra il fotogramma di prima e questo, quattro punti sul filo ---
  _tocco(chi, n) {
    let m = 99; const y0 = n.pos.y - 0.2, y1 = n.pos.y + n.alto + 0.3; for (let i = 0; i <= 3; i++) { A0.lerpVectors(chi.a0, chi.a1, i / 3); B0.lerpVectors(chi.b0, chi.b1, i / 3); for (let j = 0; j <= 4; j++) { Q0.lerpVectors(A0, B0, j / 4); if (Q0.y < y0 || Q0.y > y1) continue; const d = H(Q0.x - n.pos.x, Q0.z - n.pos.z); if (d < m) { m = d; PP.copy(Q0); } } } return m;
  }
  lama(chi) {
    const A = chi.att; if (!A) return; for (const n of this.G.contro(chi)) { if (A.presi.has(n) || n.fuori) continue; const d = this._tocco(chi, n); if (d < n.raggio + 0.17 * chi.f.scala) this.manda(chi, n, A, PP); else if (n.sfiora && d < n.raggio + 0.95) n.sfiora(chi, A); }
  }
  // al momento del contatto vale anche chi sta davanti, vicino: un colpo che sembra a segno e' a segno
  arco(chi, A) {
    A.i++; const p = chi.pos; if (A.R.area && A.finale !== false && A.i >= A.colpi.length) this.area(chi, A);
    for (const n of this.G.contro(chi)) { if (A.presi.has(n) || n.fuori) continue; const d = chi.distanza(n), a = Math.abs(avv(chi.angoloA(n) - chi.giro)); if (d > A.portata + n.raggio || a > A.arco || Math.abs(n.pos.y - p.y) > 1.8) continue; n.centro(PP); const k = (n.raggio * 0.8) / (d || 1); PP.x += (p.x - n.pos.x) * k; PP.z += (p.z - n.pos.z) * k; this.manda(chi, n, A, PP); }
    if (A.colpi.length > 1 && A.i < A.colpi.length) A.presi.clear();   // ogni passata della lama puo' toccare di nuovo
  }
  area(chi, A) { const c = A.dove || chi.spada.punto(0.8, V3()); c.y = this.G.luogo.base(c.x, c.z); this.urto(c, A.R.area * 0.55, chi.tinta); for (const n of this.G.contro(chi)) { if (A.presi.has(n) || n.fuori) continue; if (H(n.pos.x - c.x, n.pos.z - c.z) < A.R.area + n.raggio && Math.abs(n.pos.y - c.y) < 1.4) this.manda(chi, n, A, n.centro(PP)); } }

  // --- un colpo arriva ---
  manda(chi, n, A, p) {
    A.presi.add(n); const G = this.G, r = A.R, dx = n.pos.x - (A.da?.x ?? chi.pos.x), dz = n.pos.z - (A.da?.z ?? chi.pos.z), l = H(dx, dz) || 1, q = chi.danno(A, n), o = { danno: q.danno, critico: q.critico, tenuta: r.tenuta * (chi.pesoTenuta || 1), spinta: r.spinta, x: dx / l, z: dz / l, da: chi, p: V3().copy(p), parabile: A.parabile, atterra: r.atterra, solleva: r.solleva, A }, es = n.prendi(o); if (es === 'niente' || es === 'schivato') return es;
    const forte = r.spinta >= 2 || r.fermo >= 0.09, tempo = es === 'preso' ? r.fermo : es === 'perfetta' ? 0.13 : 0.05; if (!A.lontano) chi.ferma = tempo; n.ferma = Math.max(n.ferma, tempo * (es === 'preso' ? 1.25 : 1));
    if (es === 'preso') {
      n.f.u.uLampoC.value.set(...(n.eroe ? [1, 0.25, 0.2] : [0.75, 0.9, 1])); n.f.u.uLampoM.value = o.critico ? 0.95 : 0.7; chi.spada.u.uLampo.value = 0.8; this.taglio(p, chi, o.critico ? 1.5 : forte ? 1.25 : 1, o.x, o.z); if (n.spettro) this.inchiostro(p, o.x, o.z, forte ? 12 : 7);
      G.scossa((r.scossa || 0) * (o.critico ? 1.5 : 1)); G.suona(o.critico ? 'critico' : forte ? 'forte' : 'colpo', { pos: p, vol: 0.95, tono: caso(0.92, 1.08) }); if (forte) G.suona('botto', { pos: p, vol: 0.5 }); G.numero(p, o.fatto ?? o.danno, n.eroe ? 'preso' : A.id === 'esecuzione' ? 'esecuzione' : o.critico ? 'critico' : 'danno');
      if (r.fermo >= 0.09 && !n.eroe) G.camera.calcio(-2.2 - r.fermo * 14); chi.colpito?.(n, o, A);
    } else if (es === 'parato') { this.scintille(p, '#ffb45a', 12, 4.2); G.suona('martello', { pos: p, vol: 0.75, tono: caso(1.35, 1.6) }); G.scossa(0.06); chi.spinge(-o.x, -o.z, 0.5); }
    else if (es === 'perfetta') this.perfetta(p, chi, n);
    return es;
  }
  // --- come si vede e si sente ---
  scintille(p, c = '#58a8ff', n = 10, v = 4) { this.G.fx.scoppio(p.x, p.y, p.z, n, { f: F.scintilla, c1: c, c2: '#ffffff', v, su: 0.7, vita: 0.28, da: 0.13, a: 0.015, g: 9, luce: 1 }); }
  taglio(p, chi, k, x, z) {
    const fx = this.G.fx, c = chi.tinta; this.scintille(p, c, Math.round(8 * k), 4.4 * k); const r = Math.atan2(chi.b1.y - chi.b0.y, H(chi.b1.x - chi.b0.x, chi.b1.z - chi.b0.z) * (chi.an.colpo ? 1 : -1) || 1);
    fx.metti({ x: p.x, y: p.y, z: p.z, f: F.lama, c1: c, c2: '#ffffff', da: 1.15 * k, a: 1.9 * k, sy: 0.20, r, vita: 0.13, luce: 1, avanti: 0.35 }); fx.metti({ x: p.x, y: p.y, z: p.z, f: F.raggio, c1: '#ffffff', c2: c, da: 0.55 * k, a: 0.95 * k, r: caso(6.28), vita: 0.09, luce: 1, avanti: 0.4 }); fx.lampo(p, c, 4.2 * k, 0.22, 0.9 * k); void x; void z;
  }
  inchiostro(p, x, z, n) { const fx = this.G.fx; for (let i = 0; i < n * fx.dens; i++) { const a = Math.atan2(x, z) + caso(-0.9, 0.9), v = caso(1.2, 5); fx.metti({ x: p.x, y: p.y + caso(-0.15, 0.15), z: p.z, vx: Math.sin(a) * v, vy: caso(0.4, 3.2), vz: Math.cos(a) * v, g: 11, f: F.goccia, c1: '#05070f', c2: '#16305e', da: caso(0.07, 0.17), a: 0.02, vita: caso(0.3, 0.6) }); } }
  urto(p, k = 1, c = '#4aa0ff') { const fx = this.G.fx, y = p.y; fx.onda(p.x, p.z, { r0: 0.3, r1: 4.4 * k, dur: 0.5, w: 0.5 * k, c1: c, c2: '#e8f6ff' }); fx.crepa(p.x, p.z, 1.9 * k, c, '#a8dcff', 1, 1.7); fx.sassi(p, Math.round(9 * k), { v: 4.2, su: 3.6, s: 0.055, col: this.G.luogo.sasso || '#8a7a64' }); fx.scoppio(p.x, y + 0.1, p.z, Math.round(9 * k), { f: F.fumo, n: 4, c1: this.G.luogo.polvere || '#c9b490', c2: '#f4ead2', v: 3.4, su: 0.35, vita: 0.7, da: 0.22, a: 0.62, opaco: 0.5 }); fx.lampo({ x: p.x, y: y + 0.4, z: p.z }, c, 7 * k, 0.45, 1.2); fx.urto(p.x, p.z, { forza: 2.2 * k, vel: 24, fino: 34 }); this.G.scossa(0.2 * k); this.G.suona('schianto', { pos: p, vol: 0.55 * Math.min(1.2, k) }); }
  perfetta(p, chi, n) { const G = this.G, fx = G.fx; this.scintille(p, '#ffd27a', 26, 7); this.scintille(p, '#ffffff', 10, 4); for (let i = 0; i < 3; i++) fx.metti({ x: p.x, y: p.y, z: p.z, f: F.raggio, c1: '#fff2c8', c2: '#ffffff', da: 0.8, a: 2.1, r: caso(6.28), vita: 0.16, luce: 1, avanti: 0.4 }); fx.metti({ x: p.x, y: p.y, z: p.z, f: F.anello, c1: '#ffe9b0', c2: '#ffffff', da: 0.3, a: 2.6, vita: 0.26, luce: 1, avanti: 0.3 }); fx.lampo(p, '#ffd890', 7, 0.4, 1.6); G.scossa(0.2); G.suona('martello', { pos: p, vol: 1, tono: 1.9 }); G.suona('cristallo', { pos: p, vol: 0.9, tono: 1.25 }); G.camera.calcio(-5); G.rallenta(0.18, 0.32, 'tutti'); void chi; void n; }
  // un lampo sulla lama prima del colpo: bianco si puo' parare, rosso si schiva soltanto
  avviso(chi, parabile) { const G = this.G, p = chi.spada.punto(0.62 * chi.portata, V3()), c = parabile ? '#dff2ff' : '#ff3a28'; for (const [f, da, a, v] of [[F.raggio, 0.2, 1.25, 0.26], [F.croce, 0.9, 0.1, 0.24]]) G.fx.metti({ x: p.x, y: p.y, z: p.z, f, c1: c, c2: '#ffffff', da, a, vita: v, luce: 1, avanti: 0.5, r: caso(-0.2, 0.2) }); G.fx.lampo(p, c, 3, 0.25, parabile ? 0.6 : 1); G.suona(parabile ? 'cristallo' : 'prepara', { pos: p, vol: parabile ? 0.5 : 0.8, tono: parabile ? 1.7 : 0.7 }); }

  // --- cose che volano: o = { chi, p, v, r, vita, A, cosa: oggetto con passo(q, dt) e butta() } ---
  lancia(o) { o.t = 0; o.p = V3().copy(o.p); this.volanti.push(o); return o; }
  aggiorna(dt) {
    for (let i = this.attese.length - 1; i >= 0; i--) { const q = this.attese[i]; q.t -= dt; if (q.t <= 0) { this.attese.splice(i, 1); q.f(); } }
    for (let i = this.volanti.length - 1; i >= 0; i--) {
      const q = this.volanti[i], G = this.G; q.t += dt; q.p.x += q.v.x * dt; q.p.y += (q.v.y || 0) * dt; q.p.z += q.v.z * dt; q.cosa?.passo(q, dt); let via = q.t > q.vita; if (!via && q.t > 0.05) { C0.copy(q.p); const h = G.luogo.base(C0.x, C0.z); if (h > q.p.y + 0.25) via = true; else if (!G.luogo.W && G.luogo.libera({ x: C0.x, z: C0.z }, 0.1)) via = true; }
      if (!via) for (const n of G.contro(q.chi)) { if (q.A.presi.has(n) || n.fuori) continue; const dx = n.pos.x - q.p.x, dz = n.pos.z - q.p.z, l = H(q.v.x, q.v.z) || 1, av = (dx * q.v.x + dz * q.v.z) / l, la = Math.abs(dx * q.v.z - dz * q.v.x) / l; if (Math.abs(av) < n.raggio + 0.4 && la < n.raggio + q.r && q.p.y > n.pos.y - 0.4 && q.p.y < n.pos.y + n.alto + 0.5) { n.centro(PP); const es = this.manda(q.chi, n, q.A, PP); if (es === 'perfetta' && n.eroe && q.rimanda !== false) { q.chi = n; q.v.x *= -1.4; q.v.z *= -1.4; q.t = 0; q.A = { ...q.A, presi: new Set(), R: { ...q.A.R, danno: 1.6 } }; } else if (!q.attraversa && es !== 'niente' && es !== 'schivato') { via = true; break; } } }
      if (via) { q.muore?.(q); q.cosa?.butta(); this.volanti.splice(i, 1); }
    }
  }
}
void R; void lim; void mix;
