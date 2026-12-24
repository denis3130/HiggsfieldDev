// Attese e movimenti legati al tempo del gioco (se il gioco e' in pausa, si fermano anche loro)
export class Tempo {
  constructor() { this.t = 0; this.lista = []; }
  attendi(s) { return new Promise((r) => this.lista.push({ fine: this.t + s, r })); }
  // chiama fn(k) con k da 0 a 1 per tutta la durata
  anima(dur, fn) { return new Promise((r) => { fn(0); this.lista.push({ inizio: this.t, dur, fn, r }); }); }
  finche(cond, massimo = 1e9) { return new Promise((r) => this.lista.push({ cond, fine: this.t + massimo, r })); }
  aggiorna(dt) { this.t += dt; const L = this.lista; this.lista = []; for (const q of L) { if (q.cond) { if (q.cond()) q.r(true); else if (this.t >= q.fine) q.r(false); else this.lista.push(q); } else if (q.fn) { const k = Math.min(1, (this.t - q.inizio) / q.dur); q.fn(k); if (k >= 1) q.r(); else this.lista.push(q); } else if (this.t >= q.fine) q.r(); else this.lista.push(q); } }
}
export const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const lisc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const caso = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const scegli = (l) => l[Math.floor(Math.random() * l.length)];
export const angolo = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const giraVerso = (g, m, k) => g + angolo(m - g) * k;
