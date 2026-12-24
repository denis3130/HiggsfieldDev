// Piccola matematica comune: smorzature indipendenti dai fotogrammi, angoli, curve, caso ripetibile.
export const limita = (v, a, b) => (v < a ? a : v > b ? b : v);
export const misto = (a, b, k) => a + (b - a) * k;
export const smorza = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const verso = (a, b, passo) => (a < b ? Math.min(b, a + passo) : Math.max(b, a - passo));
export const liscia = (x) => { x = limita(x, 0, 1); return x * x * (3 - 2 * x); };
export const piuLiscia = (x) => { x = limita(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
export const giro = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const versoAngolo = (a, b, passo) => a + limita(giro(b - a), -passo, passo);
export const smorzaAngolo = (a, b, k, dt) => a + giro(b - a) * (1 - Math.exp(-k * dt));

// caso con seme: le prove danno sempre lo stesso risultato
let seme = 20261224;
export const semina = (n) => { seme = n >>> 0; };
export function caso(a = 0, b = 1) {
  seme = (seme + 0x6D2B79F5) >>> 0;
  let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
}
