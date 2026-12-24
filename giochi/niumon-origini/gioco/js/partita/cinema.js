// Il direttore della fotografia delle lotte: bassa e vicina, di tre quarti, con i due che riempiono la scena.
// Ogni inquadratura e' un angolo attorno alla linea fra i due; quanto stare lontani e come centrare lo decide il conto
// qui sotto, tenendo libero il pannello dei comandi. Chi gioca vede sempre il suo a sinistra (o in basso sul telefono dritto).
import * as THREE from '../../vendor/three.module.min.js';
import { altezza } from '../mondo/mappa.js';
import { lim, mix, giraVerso } from './tempo.js';

const V = () => new THREE.Vector3(), RAD = Math.PI / 180;
// phi: angolo dalla schiena del compagno (0 = dietro di lui, PI = dietro al nemico); al: quanto la camera guarda dall'alto;
// peso: su chi si stringe (0 = compagno, 1 = nemico, 0.5 = tutti e due); piena: quanto riempire; su: spazio in piu' sopra la testa
const SCENE = {
  scelta: { phi: 0.74, al: 0.13, fov: 23, chi: 'due', piena: 1, k: 2.6 }, larga: { phi: 0.86, al: 0.08, fov: 26, chi: 'due', piena: 0.96, k: 5 },
  stretta: { phi: 0.50, al: 0.18, fov: 33, chi: 'due', piena: 1, k: 2.6 }, // la scelta quando i comandi coprono mezzo schermo: il compagno in primo piano, il nemico sopra i comandi
  mia: { phi: 0.52, al: 0.05, fov: 22, chi: 'due', piena: 1.05, k: 6 }, sua: { phi: 0.50, al: 0.03, fov: 27, chi: 'due', piena: 1.05, k: 7 },
  area: { phi: 0.78, al: 0.01, fov: 38, chi: 'due', piena: 1.04, su: 1.05, k: 6 }, colpoB: { phi: 1.02, al: 0.05, fov: 26, chi: 'b', piena: 0.82, k: 13 }, colpoA: { phi: 2.05, al: 0.05, fov: 26, chi: 'a', piena: 0.82, k: 13 },
  colpoDue: { phi: 0.60, al: 0.04, fov: 23, chi: 'due', piena: 1.0, k: 10 }, mischia: { phi: 1.42, al: 0.03, fov: 27, chi: 'due', vivi: true, piena: 0.80, su: 0.25, k: 12 }, ingresso: { phi: 0.98, al: 0.00, fov: 26, chi: 'b', piena: 0.95, k: 4 }, graziaB: { phi: 1.25, al: 0.10, fov: 24, chi: 'b', piena: 0.85, k: 9 }, graziaA: { phi: 1.95, al: 0.10, fov: 24, chi: 'a', piena: 0.80, k: 9 },
  effettoA: { phi: 1.62, al: 0.05, fov: 26, chi: 'a', piena: 0.95, su: 0.25, k: 9 }, effettoB: { phi: 0.98, al: 0.05, fov: 26, chi: 'b', piena: 0.95, su: 0.25, k: 9 }, presa: { phi: 1.05, al: 0.06, fov: 27, chi: 'b', piena: 0.72, su: 0.7, k: 6 }, guscio: { phi: 0.95, al: 0.14, fov: 24, chi: 'p', piena: 0.34, k: 7 },
};
export class Cinema {
  constructor(G, vista) { this.G = G; this.v = vista; this.pos = V(); this.guarda = V(); this.c = V(); this.m = V(); this.s = { phi: 0.66, al: 0.15, fov: 33, d: 6, sx: 0, sy: 0, su: 0, piena: 1 }; this.ora = SCENE.scelta; this.nome = 'scelta'; this.t = 0; this.libY = 0; this.libP = 0; this.primo = true; this.q = []; this.P = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0, r: 0.4, h: 0.9 })); this.punto = this.P[2]; this.spinta = 0; this.colpoFov = 0; this.fuoco = { d: 5, m: 1 }; this.b = { x0: 0, x1: 0, y0: 0, y1: 0 }; this.muro = 0; this.giraPiano = 0; }
  // cambia inquadratura; stacco = taglio netto, altrimenti ci si scivola
  scena(nome, o = {}) { const { stacco = false, gira = 0, k = 0, punto = null, piena = 0 } = o, S = SCENE[nome]; if (!S) return; if (nome === 'scelta' && this.tieni > 0) { this.dopo = o; return; } this.dopo = null; if (nome === 'scelta' && this.ora.chi !== 'due' && this.nome !== 'ingresso') this.primo = true; this.ora = S; this.nome = nome; this.t = 0; this.kk = k || S.k; this.giraPiano = gira; this.pienaV = piena || S.piena; if (punto) Object.assign(this.punto, punto); if (stacco) this.primo = true; }
  // la prossima scelta aspetta: prima si finisce di guardare quel che e' successo (i comandi intanto si aprono lo stesso)
  resta(s) { this.tieni = s; }
  // un colpetto in avanti (perfetta, critico): la lente stringe e torna
  punch(q = 0.12) { this.colpoFov = Math.max(this.colpoFov, q); }
  inizio() { this.primo = true; this.tieni = 0; this.dopo = null; this.libY = this.libP = 0; this.muro = 0; this.scena('ingresso', { gira: -0.10 }); }
  // dove si apre un varco fra la camera e chi conta: mai un tronco davanti
  apertura(q, b) { const c = this.v.regia ? this.v.guarda : this.guarda, B = this.P[1]; if (this.G.lotta.attiva && !this.v.regia) b.set(B.x, B.y + B.h * 0.5, B.z, B.r * 0.8 + 0.8); q.set(c.x, c.y, c.z, this.v.regia ? 1.1 : 1.35 + this.s.d * 0.10 + Math.hypot(this.P[0].x - this.P[1].x, this.P[0].z - this.P[1].z) * 0.18); return q; }
  _chi(L) {
    const a = L.a, b = L.b, A = this.P[0], B = this.P[1], fA = L.casaA || a.pos, fB = L.casaB || b.pos, ca = this.ora.chi === 'a', cb = this.ora.chi === 'b', vv = this.ora.vivi, pa = ca || vv ? a.pos : fA, pb = cb || vv ? b.pos : fB; A.x = pa.x; A.y = pa.y; A.z = pa.z; A.r = Math.max(0.30, a.raggio * 0.95); A.h = a.alto; B.x = pb.x; B.y = pb.y; B.z = pb.z; B.r = Math.max(0.30, b.raggio * 0.95); B.h = b.alto; return this.ora.chi === 'due' ? 2 : 1;
  }
  passo(dt, gx, gy) {
    if (this.tieni > 0 && (this.tieni -= dt) <= 0 && this.dopo) this.scena('scelta', { ...this.dopo, stacco: true });
    const G = this.G, L = G.lotta, asp = this.v.asp, st = asp < 1, pan = this.pannello(), S = this.nome === 'scelta' && pan.apre && !st && pan.k > -0.30 ? SCENE.stretta : this.ora, s = this.s, n = this._chi(L), A = this.P[0], B = this.P[1], fA = L.casaA || L.a.pos, fB = L.casaB || L.b.pos; this.t += dt; if (Math.abs(gx) + Math.abs(gy) > 0.0005) { this.fermo = 0; this.libY = lim(this.libY - gx, -2.4, 2.4); this.libP = lim(this.libP + gy, -0.12, 0.7); } else { this.fermo = (this.fermo || 0) + dt; if (this.fermo > 2.2 || this.nome !== 'scelta') { const q = Math.exp(-dt * (this.nome === 'scelta' ? 1.6 : 4)); this.libY *= q; this.libP *= q; } }
    const cut = this.primo, k = cut ? 1 : 1 - Math.exp(-dt * this.kk); if (cut) this.muro = 0; this.primo = false;
    // il respiro della camera: non sta mai del tutto ferma
    const re = this.nome === 'scelta' ? Math.sin(this.t * 0.30) * 0.13 : 0, phi = (st && S.chi === 'due' ? S.phi * 0.62 : S.phi) + re + this.giraPiano * Math.min(1.6, this.t), al = (st && S.chi === 'due' ? S.al * 0.6 + 0.30 : S.al) + (this.nome === 'scelta' ? Math.sin(this.t * 0.23 + 1) * 0.015 : 0); s.phi = mix(s.phi, phi, k); s.al = mix(s.al, al, k); s.fov = mix(s.fov, S.fov * (st ? 1.35 : 1), k); s.su = mix(s.su, S.su || 0, k); s.piena = mix(s.piena, this.pienaV || S.piena, k); this.colpoFov *= Math.exp(-dt * 7);
    const dir = Math.atan2(fA.x - fB.x, fA.z - fB.z), yaw = dir + s.phi + this.libY, pit = lim(s.al + this.libP + this.muro, -0.10, 1.1), cy = Math.cos(pit), sy = Math.sin(pit), vx = Math.sin(yaw) * cy, vz = Math.cos(yaw) * cy, rx = Math.cos(yaw), rz = -Math.sin(yaw), ux = -Math.sin(yaw) * sy, uz = -Math.cos(yaw) * sy;
    // il centro: fra i due, o addosso a uno
    const one = S.chi === 'a' ? A : S.chi === 'b' ? B : S.chi === 'p' ? this.punto : null, m = this.m; if (one) m.set(one.x, one.y + (one.h + s.su) * 0.5, one.z); else m.set((A.x + B.x) / 2, (A.y + B.y) / 2 + (Math.max(A.h, B.h) + s.su) * 0.42, (A.z + B.z) / 2); if (cut) this.c.copy(m); else this.c.lerp(m, k);
    const c = this.c, tg = Math.tan(s.fov * RAD / 2), b = this.b; let D = s.d, sx = 0, syy = 0; const giri = cut ? 14 : 3, fi = S === SCENE.stretta && pan.k > 0.05; // telefono coricato: i comandi arrivano in cima, la lotta sta tutta a sinistra
    for (let g = 0; g < giri; g++) {
      b.x0 = b.y0 = 9; b.x1 = b.y1 = -9; let bx1 = -9, by0 = 9; for (let i = 0; i < (one ? 1 : n); i++) { const p = one || this.P[i], ex = p.x - c.x, ez = p.z - c.z; for (let q = 0; q < 2; q++) { const ey = p.y + (q ? p.h + s.su : 0) - c.y, z = D - (ex * vx + ey * sy + ez * vz), l = Math.max(0.4, z) * tg, X = (ex * rx + ez * rz) / (l * asp), R = p.r / (l * asp), Y = (ex * ux + ey * cy + ez * uz) / l; b.x0 = Math.min(b.x0, X - R); b.x1 = Math.max(b.x1, X + R); b.y0 = Math.min(b.y0, Y); b.y1 = Math.max(b.y1, !one && !st && !fi && i === 0 ? Y + (S === SCENE.stretta ? 0.28 : 0.16) : Y); if (i === 1) { bx1 = Math.max(bx1, X + R); by0 = Math.min(by0, Y); } } }
      // i limiti: sotto ai pannelli in alto (il compagno sta a sinistra, sotto quello del nemico), sopra a quelli in basso; il nemico sta sopra le mosse
      const pie = s.piena, alt = st ? 0.56 : fi ? 0.50 : S === SCENE.stretta ? 0.86 : 0.74, bas = fi ? -0.62 : S === SCENE.stretta ? -1.25 : pan.basso, lx = st ? 0.90 : S === SCENE.stretta ? 0.98 : 0.92; if (one) { const w = b.x1 - b.x0, h = b.y1 - b.y0, sp = alt - bas; D *= mix(1, lim(Math.max(h / (sp * pie), w / (lx * 1.7 * Math.min(1, pie * 1.5))), 0.7, 1.5), 0.7); const cxs = st ? 0 : mix(S.chi === 'a' ? -0.12 : -0.04, (pan.s - 1) / 2, pan.apre); sx = (b.x0 + b.x1) / 2 - cxs; syy = (alt + bas) / 2 - 0.04 - (b.y0 + b.y1) / 2; continue; }
      const lo0 = bas - b.y0, hi0 = alt - b.y1; let lo = lo0, hi = hi0; const xl = -lx - b.x0, xh = (fi ? pan.s - 0.10 : lx) - b.x1; sx = -(xl + xh) / 2; if (!st && !fi) { sx += pan.apre ? 0.10 * pan.apre : 0; if (pan.apre > 0.01 && bx1 - sx > pan.s) lo = Math.max(lo, mix(lo, pan.k + 0.03 - by0, pan.apre)); }
      const gioY = (hi - lo) / 2, gioX = (xh - xl) / 2, gio = Math.min(gioY, gioX) - (1 - pie) * 0.8; D *= 1 - lim(gio * 0.45, -0.25, 0.22); syy = (lo + hi) / 2;
    }
    s.d = lim(D, S.chi === 'p' ? 1.7 : 2.2, 22); if (cut) { s.sx = sx; s.sy = syy; } else { const q = 1 - Math.exp(-dt * Math.max(8, this.kk * 1.4)); s.sx = mix(s.sx, sx, q); s.sy = mix(s.sy, syy, q); } if (!Number.isFinite(s.d)) { s.d = 6; s.sx = s.sy = 0; }
    // il terreno in mezzo: la camera si alza quel che basta
    let su = 0; const px = c.x + vx * s.d, py = c.y + sy * s.d, pz = c.z + vz * s.d; for (let i = 1; i <= 7; i++) { const f = i / 7, h = Math.max(altezza(c.x + (px - c.x) * f, c.z + (pz - c.z) * f), 0) + 0.16 + 0.10 * f, y = c.y + (py - c.y) * f; su = Math.max(su, (h - y) / (s.d * f)); } const v = lim(this.muro + su * 0.9 - (su > 0.004 ? 0 : 0.02), 0, 0.8); this.muro = cut ? lim(su, 0, 0.8) : mix(this.muro, v, 1 - Math.exp(-dt * (v > this.muro ? 10 : 2)));
    this.pos.set(px, Math.max(py, Math.max(altezza(px, pz), 0) + 0.22), pz); this.guarda.copy(c); if (cut && su > 0.02) { this.pos.y += su * s.d; }
    let vic = 99, lon = 0; for (let i = 0; i < 2; i++) { const p = one && S.chi === 'p' ? one : one || this.P[i], z = Math.hypot(p.x - px, p.y + p.h * 0.5 - py, p.z - pz); vic = Math.min(vic, z - p.r); lon = Math.max(lon, z + p.r); } const fk = cut ? 1 : 1 - Math.exp(-dt * 9); this.fuoco.d = mix(this.fuoco.d, (vic + lon) / 2, fk); this.fuoco.m = mix(this.fuoco.m, (lon - vic) / 2 + (S.chi === 'p' ? 0.15 : 0.35), fk); return s.fov * (1 - this.colpoFov);
  }
  // chi passa per caso fra la camera e la lotta si fa trasparente, e torna subito dopo
  comparse(dt, attiva) {
    const G = this.G, b = G.lotta.b?.c, P = this.pos, Q = this.guarda, dx = Q.x - P.x, dz = Q.z - P.z, l = Math.hypot(dx, dz) || 1; for (const w of G.selv.lista) { if (w === b || w.via || w.occupato || w.comparsa > 0) continue; let v = 0; if (attiva) { const x = w.pos.x - P.x, z = w.pos.z - P.z, a = (x * dx + z * dz) / l, la = Math.abs(x * dz - z * dx) / l; if (a > -1.5 && a < l + 1.0 && la < w.raggio + 1.5 + a * 0.12) v = 1; } const o = w.velo || 0; if (!v && !o) continue; w.velo = v ? Math.min(1, o + dt * 5) : Math.max(0, o - dt * 3); w.f.u.uDissolvi.value = w.velo; }
  }
  // pannelli: quanto e' aperta la scelta (0..1), dove comincia (s) e quanto e' alta (k) in coordinate dello schermo; basso = fin dove si puo' scendere
  pannello() {
    const v = this.v, w = innerWidth, h = innerHeight, o = this._pan ||= { apre: 0, s: 0, k: 0, basso: -0.6 }; let q = v.pannello; if (!q || q.w !== w || q.h !== h) q = v.asp < 1 && w <= 1100 ? { s: 0, k: 281 / h } : v.bassa ? { s: 0.53 - 8 / w, k: 250 / h } : { s: 1 - (14 + Math.max(Math.min(440, w - 372), Math.min(560, w / 2))) / w, k: 290 / h }; o.apre = this.G.ui.risolvi ? 1 : 0; o.s = q.s * 2 - 1; o.k = (q.k + (v.asp < 1 ? 0 : 20 / h)) * 2 - 1; const st = v.asp < 1; o.basso = st ? mix(-0.44, o.k + 0.06, o.apre) : mix(v.bassa ? -0.62 : -0.66, -0.80, o.apre); return o;
  }
}
