// I messaggi arrivano a singhiozzo. Qui si mettono in fila con l'ora di chi li ha mandati e si decide che istante mostrare:
// un poco nel passato, quanto basta perché ci sia quasi sempre il messaggio dopo con cui fare la via di mezzo.
export class Linea {
  constructor({ minimo = 0.06, massimo = 0.42, dura = 1.2 } = {}) { Object.assign(this, { minimo, massimo, dura, foto: [], misure: [], base: Infinity, ritardo: 0.14, tr: null, ultima: -Infinity }); }

  // t: ora di chi manda; ora: la nostra. Falso se è vecchio o doppio.
  arriva(t, dati, ora) {
    const l = this.foto, u = l[l.length - 1]; if (u && t <= u.t) { if (t > u.t - 30) return false; l.length = 0; this.misure.length = 0; this.tr = null; } // orologio tornato molto indietro: è un'altra partita
    const scarto = ora - t; this.misure.push({ ora, scarto, buco: u ? Math.min(t - u.t, 1) : 0 }); while (this.misure[0].ora < ora - 5) this.misure.shift();
    this.base = Infinity; for (const m of this.misure) this.base = Math.min(this.base, m.scarto);
    const serve = this.misure.map(m => m.scarto - this.base + m.buco).sort((a, b) => a - b), q = serve[Math.floor((serve.length - 1) * 0.93)] + 0.012; // il messaggio più in ritardo, tolti i casi strani
    this.ritardo += (Math.max(this.minimo, Math.min(this.massimo, q)) - this.ritardo) * (q > this.ritardo ? 0.25 : 0.04);
    l.push({ t, dati }); this.ultima = ora; while (l.length > 2 && l[1].t < t - this.dura) l.shift(); return true;
  }

  get fresca() { return this.foto[this.foto.length - 1]?.dati ?? null; }
  eta(ora) { return ora - this.ultima; }                  // da quanto non arriva niente
  adesso(ora) { return ora - this.base; }                 // che ora è, più o meno, da chi manda

  // Che istante si mostra in questo fotogramma: scorre regolare e si corregge piano.
  scorre(ora, dt) {
    if (!this.foto.length) return null; const vuole = ora - this.base - this.ritardo;
    if (this.tr === null || Math.abs(vuole - this.tr) > 0.7) this.tr = vuole; else { this.tr += dt; this.tr += (vuole - this.tr) * (1 - Math.exp(-dt * 3)); } return this.tr;
  }

  // I due messaggi attorno a un istante e a che punto si è tra l'uno e l'altro. Oltre l'ultimo si va avanti ancora un poco (u > 1).
  coppia(t, oltre = 0.22) {
    const l = this.foto, n = l.length; if (!n) return null; if (n === 1 || t <= l[0].t) return { a: l[0], b: l[0], u: 0 };
    let i = n - 2; while (i > 0 && l[i].t > t) i--; const a = l[i], b = l[i + 1]; return { a, b, u: Math.min((t - a.t) / (b.t - a.t), 1 + oltre / (b.t - a.t)) };
  }
}
