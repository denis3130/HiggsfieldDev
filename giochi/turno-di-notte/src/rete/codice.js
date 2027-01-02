// Numeri scritti in poche lettere: la partita in rete viaggia in un messaggio di testo che non può superare i quattro kilobyte.
// 85 lettere che in JSON non si allungano mai (niente virgolette, barre rovesciate, <, >, &).
const ALFA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_.:;,!?()[]{}*+=^~|@#%', B = ALFA.length, GIRO = Math.PI * 2;
const DOVE = new Int8Array(128).fill(-1); for (let i = 0; i < B; i++) DOVE[ALFA.charCodeAt(i)] = i;
const B2 = B * B - 1, tra = (v, a, b) => (v > a ? (v < b ? v : b) : a); // un numero che non c'è (NaN) diventa il minimo
const X = 16.5, Z = 33;                                                 // metà della pianta, in metri: passi da 5 e da 9 millimetri

export const MASSIMI = { uno: B - 1, due: B2, tre: B ** 3 - 1 };

export class Penna {
  constructor() { this.s = ''; }
  // interi: una, due, tre… lettere
  n(v, lettere = 1) { v = Math.round(tra(v, 0, B ** lettere - 1)); let s = ''; for (let i = 0; i < lettere; i++) { s = ALFA[v % B] + s; v = Math.floor(v / B); } this.s += s; return this; }
  // un numero con la virgola tra a e b
  q(v, a = 0, b = 1, lettere = 1) { return this.n((tra(v, a, b) - a) / (b - a) * (B ** lettere - 1), lettere); }
  x(v) { return this.q(v, -X, X, 2); }
  z(v) { return this.q(v, -Z, Z, 2); }
  giro(v) { const u = v / GIRO; return this.n((u - Math.floor(u)) * (B2 + 1) % (B2 + 1), 2); }
  sec(v) { return this.n(v * 100, 2); }                                 // secondi, fino a 72, al centesimo
  si(...v) { let n = 0; v.forEach((b, i) => { if (b) n += 1 << i; }); return this.n(n); } // fino a sei sì e no
}

// Legge nello stesso ordine. Se il messaggio è rovinato si ferma con un errore: chi legge lo butta e aspetta il prossimo.
export class Lettore {
  constructor(s) { this.s = s; this.i = 0; }
  get finito() { return this.i >= this.s.length; }
  n(lettere = 1) { let v = 0; for (let k = 0; k < lettere; k++) { const c = DOVE[this.s.charCodeAt(this.i++)] ?? -1; if (!(c >= 0)) throw new Error('messaggio rovinato'); v = v * B + c; } return v; }
  q(a = 0, b = 1, lettere = 1) { return a + this.n(lettere) / (B ** lettere - 1) * (b - a); }
  x() { return this.q(-X, X, 2); }
  z() { return this.q(-Z, Z, 2); }
  giro() { const v = this.n(2) / (B2 + 1) * GIRO; return v > Math.PI ? v - GIRO : v; }
  sec() { return this.n(2) / 100; }
  si() { const n = this.n(); return i => !!(n & (1 << i)); }
}

// Il nome di chi gioca: corto, senza a capo né segni strani. Si mostra sempre come testo.
export const nomePulito = (v, riserva = 'Amico') => (typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '') || riserva;
