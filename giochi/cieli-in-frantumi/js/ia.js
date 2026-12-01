// Avversario del computer: produce gli stessi comandi di un giocatore (sx, salto, pulsanti) ogni fotogramma.
export class Computer {
  constructor(livello = 0.6, seme = 7) { this.l = livello; this.s = seme; this.piano = null; this.attesa = 0; this.tieniL = 0; this.tieni = null; this.parata = 0; }
  r() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  leggi(lotta, lato) {
    const me = lotta.attivo(lato), avv = lotta.attivo(lato === 1 ? 2 : 1), sq = lotta.lati[lato - 1];
    const out = { sx: 0, su: false, giu: false, premuti: new Set(), tenuti: new Set() };
    if (lotta.congela || me.stato === 'fuori') return out;
    const dx = avv.x - me.x, d = Math.abs(dx), verso = Math.sign(dx) || 1;
    // tenere premuto un aiuto per fare il cambio
    if (this.tieni) { out.tenuti.add(this.tieni.k); if (this.tieni.giu) out.giu = true; if (--this.tieni.t <= 0) this.tieni = null; return out; }
    // parata: se l'avversario attacca vicino, a volte si para
    const minaccia = (avv.stato === 'attacco' && d < 2.6) || (avv.stato === 'scatto' && d < 4) || lotta.proiettili.some((p) => p.lato !== lato && Math.abs(p.x - me.x) < 3);
    if (this.parata > 0) { this.parata--; out.sx = -verso; return out; }
    if (minaccia && ['idle', 'cammina', 'aria'].includes(me.stato) && this.r() < 0.07 + this.l * 0.12) { this.parata = 14 + Math.floor(this.r() * 12); out.sx = -verso; return out; }
    if (this.attesa > 0) { this.attesa--; if (this.tieniL > 0) { this.tieniL--; out.tenuti.add('L'); } return out; }
    // in combo: continua la combo automatica, poi chiude con la super se ha barra
    if (me.stato === 'attacco' && me.haColpito) {
      if (sq.combo.colpi >= 7 && sq.barra >= 3000 && this.r() < 0.25) { out.premuti.add('V'); return out; }
      if (sq.combo.colpi >= 6 && sq.barra >= 1000 && this.r() < 0.3) { out.premuti.add('U'); return out; }
      if (sq.combo.colpi >= 4 && this.r() < 0.05) { out.premuti.add('A1'); }
      out.tenuti.add('L'); if (this.r() < 0.4) out.premuti.add('L'); return out;
    }
    if (!['idle', 'cammina', 'aria'].includes(me.stato)) return out;
    // cambio se il punto è messo male e un compagno sta bene
    if (me.vita < 2500 && !me.inAria && this.r() < 0.01) { const c = sq.membri.findIndex((m, i) => i !== sq.attivo && m.vita > 5000 && m.stato === 'fuori'); if (c >= 0) { this.tieni = { k: 'A1', t: 22 }; return out; } }
    const p = this.r();
    if (d > 5) {
      if (sq.barra < 3000 && p < 0.012) { this.tieni = { k: 'S', t: 50, giu: true }; return out; }
      if (p < 0.025 + this.l * 0.02) out.premuti.add('X');
      else if (p < 0.045) out.premuti.add('S');
      else if (p < 0.052) out.premuti.add(this.r() < 0.5 ? 'A1' : 'A2');
      else out.sx = verso;
    } else if (d > 1.25) {
      if (p < 0.02) out.premuti.add('X');
      else if (p < 0.03) { out.su = true; out.premuti.add('SU'); out.sx = verso; }
      else if (p < 0.036) out.premuti.add('A2');
      else out.sx = verso;
    } else {
      if (p < 0.1 + this.l * 0.15) { out.premuti.add(this.r() < 0.8 ? 'L' : (this.r() < 0.5 ? 'M' : 'H')); this.tieniL = 30; this.attesa = 2; }
      else if (p < 0.13 && sq.barra >= 1000 && avv.stato !== 'parata') out.premuti.add('T');
      else if (p < 0.16) out.sx = -verso;
    }
    if (me.inAria && d < 1.8 && this.r() < 0.12) out.premuti.add('L');
    return out;
  }
}
