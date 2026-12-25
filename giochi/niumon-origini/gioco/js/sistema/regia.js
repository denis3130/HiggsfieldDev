// La regia. Una scena e' una funzione con le pause: yield 1.2 aspetta, yield () => ... aspetta che sia vero.
// Le inquadrature si muovono piano, come una camera tenuta in mano.
import { V3, lisc, mix } from './combattente.js';

export class Regia {
  constructor(G) { this.G = G; this.fili = []; }
  gira(gen, nome = '') { const f = { gen, nome, t: 0, cond: null, via: false }; this.fili.push(f); this._avanti(f, 0); return f; }
  ferma(nome) { for (const f of this.fili) if (!nome || f.nome === nome) f.via = true; }
  _avanti(f, dt) {
    if (f.via) return; const corri = this.G.veloce; if (f.t > 0 && !corri) { f.t -= dt; if (f.t > 0) return; } f.t = 0; if (f.cond) { if (!f.cond(dt)) return; f.cond = null; }
    for (let i = 0; i < 60 && !f.via; i++) { const r = f.gen.next(); if (r.done) { f.via = true; return; } const v = r.value; if (typeof v === 'number') { if (v > 0) { f.t = v; return; } } else if (typeof v === 'function') { if (!v(0)) { f.cond = v; return; } } else return; }
  }
  aggiorna(dt) { for (const f of [...this.fili]) this._avanti(f, dt); this.fili = this.fili.filter((f) => !f.via); }

  // un albero o una colonna in mezzo rovinano l'inquadratura: si prova dall'altra parte, poi piu' vicino, e si tiene la prima libera
  libero(P, M) { const L = this.G.luogo; return (L.vede || L.vista)(M, P) >= 0.999; }
  _cerca(modi, dove, prendi) { let meglio = null, m = -1; for (const o of modi) { let n = 0; for (const k of [0, 0.5, 1]) for (const i of [0, 1]) { const [P, M] = dove(o, k, i); if (this.libero(P, M)) n += this._terra(P) > this._terra(M) + 0.3 ? 0.55 : 1; } if (n > m) { m = n; meglio = o; } if (n === 6) break; } prendi(meglio); }

  _terra(P) { const L = this.G.luogo; return (L.terreno || L.base)(P.x, P.z); }
  // un gradino alto sotto la camera riempirebbe mezza inquadratura: si sale piano sopra il bordo
  _alza(P, y, q, dt) { const h = this._terra(P), su = h > y + 0.12 ? Math.max(0, h + 0.62 - P.y) : 0; q.a = q.a === undefined ? su : mix(q.a, su, 1 - Math.exp(-dt * 4)); P.y += q.a; }

  // attorno a qualcuno. da/a: angolo rispetto a dove guarda (0 = davanti al viso, PI = alle spalle); d: distanza; h: altezza della camera; y: dove guarda; lato: lo sposta fuori dal centro
  intorno(c, o = {}, passa = 0) {
    const { da = 0, a = da, d0 = 3, d1 = d0, h0 = 1.4, h1 = h0, y0 = 1.25, y1 = y0, f0 = 38, f1 = f0, dura = 4, lato = 0, lato1 = lato, rolla = 0, fuoco = 0, fermo = false, mano = 1, sotto = false } = o, P = V3(), M = V3(), p0 = V3().copy(c.pos), g0 = c.giro, sc = c.f?.scala || 1, V = V3(), al = {}; let t = 0, w = 1, z0 = 1;
    this._cerca([[1, 1], [-1, 1], [1, 0.72], [-1, 0.72], [1, 0.5]], ([ww, zz], k) => { const g = c.giro + mix(da, a, k) * ww, d = mix(d0, d1, k) * sc * zz, s = mix(lato, lato1, k) * sc * ww; M.set(c.pos.x, c.pos.y + mix(y0, y1, k) * sc, c.pos.z); P.set(c.pos.x + Math.cos(g) * s + Math.sin(g) * d, c.pos.y + mix(h0, h1, k) * sc, c.pos.z - Math.sin(g) * s + Math.cos(g) * d); return [P, M]; }, ([ww, zz]) => { w = ww; z0 = zz; });
    this.G.camera.inquadra((dt) => {
      t += dt; const k = lisc(0, 1, t / dura), q = fermo ? p0 : c.pos, g = (fermo ? g0 : c.giro) + mix(da, a, k) * w, d = mix(d0, d1, k) * sc * z0, s = mix(lato, lato1, k) * sc * w, cg = Math.cos(g), sg = Math.sin(g), x = q.x + cg * s, z = q.z - sg * s;
      M.set(x, q.y + mix(y0, y1, k) * sc, z); P.set(x + sg * d, q.y + mix(h0, h1, k) * sc, z + cg * d); if (mano) { P.x += Math.sin(t * 0.83) * 0.006 * d * mano; P.y += Math.sin(t * 1.17 + 1) * 0.005 * d * mano; P.z += Math.cos(t * 0.71) * 0.006 * d * mano; } if (!sotto) this._alza(P, q.y, al, dt);
      return { pos: P, guarda: M, fov: mix(f0, f1, k), rolla, sotto, fuoco: fuoco ? [fuoco, 0.85, c.f?.fraOcchi ? c.f.fraOcchi(V) : M] : null };
    }, passa);
  }
  // due che si fronteggiano: la camera sta di lato, all'altezza che si vuole. verso: -1 o 1; k: chi dei due sta piu' vicino al centro
  tra(a, b, o = {}, passa = 0) {
    const { d0 = 4, d1 = d0, h0 = 1.2, h1 = h0, y0 = 1.1, y1 = y0, f0 = 38, f1 = f0, dura = 4, k0 = 0.5, k1 = k0, storto = 0.35, storto1 = storto, rolla = 0 } = o, P = V3(), M = V3(), T = V3(), al = {}; let t = 0, verso = o.verso ?? 1, z0 = 1;
    this._cerca([[verso, 1], [-verso, 1], [verso, 0.7], [-verso, 0.7]], ([ve, zz], k, i) => { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, d = mix(d0, d1, k) * zz, s = mix(storto, storto1, k), q = mix(k0, k1, k), y = mix(a.pos.y, b.pos.y, q), x = a.pos.x + dx * q, z = a.pos.z + dz * q, c = i ? b : a; P.set(x - uz * d * ve - ux * d * s, y + mix(h0, h1, k), z + ux * d * ve - uz * d * s); return [P, T.set(c.pos.x, c.pos.y + 1.2, c.pos.z)]; }, ([ve, zz]) => { verso = ve; z0 = zz; });
    this.G.camera.inquadra((dt) => { t += dt; const k = lisc(0, 1, t / dura), dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, d = mix(d0, d1, k) * z0, s = mix(storto, storto1, k), q = mix(k0, k1, k); M.set(a.pos.x + dx * q, mix(a.pos.y, b.pos.y, q) + mix(y0, y1, k), a.pos.z + dz * q); P.set(M.x - uz * d * verso - ux * d * s, mix(a.pos.y, b.pos.y, q) + mix(h0, h1, k), M.z + ux * d * verso - uz * d * s); P.y += Math.sin(t * 1.1) * 0.012; this._alza(P, mix(a.pos.y, b.pos.y, q), al, dt); return { pos: P, guarda: M, fov: mix(f0, f1, k), rolla }; }, passa);
  }
  // da dietro la spalla di a, guardando b: chi sta davanti riempie un lato, l'altro si vede in fondo
  spalla(a, b, { dietro = 1.3, dietro1 = dietro, lato = 0.6, lato1 = lato, h0 = 1.6, h1 = h0, y0 = 1.2, y1 = y0, f0 = 40, f1 = f0, dura = 4, rolla = 0, sposta = 0 } = {}, passa = 0) {
    let t = 0; const P = V3(), M = V3(), al = {}; this.G.camera.inquadra((dt) => { t += dt; const k = lisc(0, 1, t / dura), dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, d = mix(dietro, dietro1, k), s = mix(lato, lato1, k); P.set(a.pos.x - ux * d - uz * s, a.pos.y + mix(h0, h1, k) + Math.sin(t * 1.1) * 0.01, a.pos.z - uz * d + ux * s); M.set(b.pos.x - uz * sposta, b.pos.y + mix(y0, y1, k), b.pos.z + ux * sposta); this._alza(P, a.pos.y, al, dt); return { pos: P, guarda: M, fov: mix(f0, f1, k), rolla }; }, passa);
  }
  // da un punto a un altro, guardando da un punto a un altro
  viaggio(p0, p1, g0, g1, { f0 = 40, f1 = f0, dura = 4, rolla = 0, sotto = false } = {}, passa = 0) { let t = 0; const P = V3(), M = V3(); this.G.camera.inquadra((dt) => { t += dt; const k = lisc(0, 1, t / dura); P.lerpVectors(p0, p1, k); M.lerpVectors(g0, g1, k); return { pos: P, guarda: M, fov: mix(f0, f1, k), rolla, sotto }; }, passa); }
  libera(dur = 0.7) { this.G.camera.libera(dur); }
}
