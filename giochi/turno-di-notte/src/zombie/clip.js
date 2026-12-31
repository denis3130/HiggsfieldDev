// I movimenti degli zombie: legge assets/clip/zombie.json («clip1», CONTRATTO.md §7) e ne ricava le pose. Niente oggetti nuovi a ogni fotogramma.
import { daBase64, prendi } from '../render/pacchi.js';

const come = (T, s) => { const a = daBase64(s); return new T(a.buffer, a.byteOffset, a.byteLength / T.BYTES_PER_ELEMENT); };
const ALTRO_PIEDE = { piede_sx: 'piede_dx', piede_dx: 'piede_sx', mano_sx: 'mano_dx', mano_dx: 'mano_sx' };

export class Clip {
  constructor(d, ossa, fps) {
    this.nome = d.n; this.f = d.f; this.fps = fps; this.ossa = ossa; this.ciclo = !!d.ciclo; this.vel = d.vel || 0; this.durata = (this.ciclo ? d.f : d.f - 1) / fps;
    this.rot = come(Int16Array, d.rot); this.rad = come(Float32Array, d.rad); this.avanza = d.avanza ? come(Float32Array, d.avanza) : null; this.eventi = d.eventi || [];
    this.strada = this.avanza ? this.avanza[d.f - 1] : this.vel * this.durata;
  }

  quando(nome) { return this.eventi.find(e => e.n === nome)?.t ?? 0; }

  // Posa al secondo t: `q` rotazioni locali (x, y, z, w per osso), `r` posizione del bacino. `altro`: indice dell'osso dall'altra parte, per recitarla allo specchio.
  posa(t, q, r, altro = null) {
    const { f, rot, rad, ossa } = this; let u = t * this.fps, i, j;
    if (this.ciclo) { u %= f; if (u < 0) u += f; i = u | 0; if (i >= f) i = 0; j = i + 1 < f ? i + 1 : 0; } else { u = u < 0 ? 0 : u > f - 1 ? f - 1 : u; i = Math.min(u | 0, f - 2); j = i + 1; }
    const k = u - i, h = 1 - k, a = i * ossa * 4, b = j * ossa * 4;
    for (let o = 0, n = 0; o < ossa; o++, n += 4) {
      const s = (altro ? altro[o] : o) * 4, p = a + s, g = b + s, x0 = rot[p], y0 = rot[p + 1], z0 = rot[p + 2], w0 = rot[p + 3], x1 = rot[g], y1 = rot[g + 1], z1 = rot[g + 2], w1 = rot[g + 3], m = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -k : k;
      const x = x0 * h + x1 * m, y = y0 * h + y1 * m, z = z0 * h + z1 * m, w = w0 * h + w1 * m, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
      if (!altro) { q[n] = x * l; q[n + 1] = y * l; q[n + 2] = z * l; q[n + 3] = w * l; }
      else if (o) { q[n] = -x * l; q[n + 1] = -y * l; q[n + 2] = z * l; q[n + 3] = w * l; }
      else { q[n] = z * l; q[n + 1] = w * l; q[n + 2] = x * l; q[n + 3] = y * l; } // il bacino si specchia e gira di mezzo giro: il davanti resta davanti
    }
    r[0] = (rad[i * 3] * h + rad[j * 3] * k) * (altro ? -1 : 1); r[1] = rad[i * 3 + 1] * h + rad[j * 3 + 1] * k; r[2] = rad[i * 3 + 2] * h + rad[j * 3 + 2] * k;
  }

  // Strada fatta in avanti fino al secondo t, metri (movimenti che non si ripetono).
  avanti(t) {
    if (!this.avanza) return 0;
    const u = Math.min(Math.max(t * this.fps, 0), this.f - 1), i = Math.min(u | 0, this.f - 2); return this.avanza[i] + (this.avanza[i + 1] - this.avanza[i]) * (u - i);
  }

  // Passo: 0 quando il piede sinistro tocca terra, 1 quando ritocca. Serve a cambiare andatura senza incrociare le gambe.
  passi(specchio) { return this[specchio ? 'passiS' : 'passiN'] ??= this.eventi.filter(e => e.n === (specchio ? 'piede_dx' : 'piede_sx')).map(e => e.t); }
  fase(t, specchio) {
    const p = this.passi(specchio), T = this.durata; if (!p.length) return 0; t = ((t % T) + T) % T;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = i + 1 < p.length ? p[i + 1] : p[0] + T, u = t < a && i === 0 && t < p[0] ? t + T : t; if (u >= a && u < b) return (u - a) / (b - a); }
    const a = p.at(-1); return (t + T - a) / (p[0] + T - a);
  }
  daFase(f, specchio, quale = 0) { const p = this.passi(specchio), T = this.durata; if (!p.length) return 0; const i = quale % p.length, a = p[i], b = i + 1 < p.length ? p[i + 1] : p[0] + T; return a + (b - a) * f; }

  // Eventi passati andando da t0 a t1 (con il lato giusto se e' allo specchio).
  passati(t0, t1, specchio, fn) {
    const T = this.durata; if (t1 <= t0 || !this.eventi.length) return;
    for (const e of this.eventi) { let t = e.t; if (this.ciclo) t += Math.ceil((t0 - t) / T) * T; if (t > t0 - 1e-9 && t < t1) fn(specchio ? ALTRO_PIEDE[e.n] ?? e.n : e.n); }
  }
}

export async function leggiClip(url) {
  const r = await prendi(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const j = await r.json(); if (j.formato !== 'clip1') throw new Error(`${url}: formato ${j.formato}`);
  const clip = {}; for (const d of j.clip) clip[d.n] = new Clip(d, j.ossa.length, j.fps); return { ossa: j.ossa, clip };
}
