// Numeri a caso ripetibili: stesso seme, stessa partita.

// Riduce un numero o una scritta a un intero di 32 bit (FNV-1a).
export function impronta(seme) {
  let h = 0x811c9dc5;
  for (const c of String(seme)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193);
  return h >>> 0;
}

// Ritorna una funzione che a ogni chiamata dà un numero in [0,1) (mulberry32).
export function caso(seme) {
  let a = impronta(seme);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sceglie una chiave da un elenco { chiave: peso }.
export function pesca(pesi, numero) {
  let tot = 0, ultima = null;
  for (const k in pesi) if (pesi[k] > 0) tot += pesi[k];
  let q = numero * tot;
  for (const k in pesi) if (pesi[k] > 0) { ultima = k; q -= pesi[k]; if (q < 0) return k; }
  return ultima;
}
