// La qualita' automatica. Ragiona in secondi veri, non in fotogrammi. Se il gioco va piano scende: prima la nitidezza, poi i dettagli.
// Se avanza potenza risale. Gli schermi fermi a 30 (risparmio energetico del telefono) li riconosce: scendere non serve, e rimette tutto com'era.
export class Qualita {
  constructor() { this.fps = 60; this.da = null; this.lento = this.svelto = 0; this.trenta = 0; this.salite = 0; this.fermo = false; }
  // dt: secondi dall'ultimo disegno. S: { scala, dettaglio, titolo, filmato }. Torna null, oppure { scala, dettaglio } da applicare.
  passo(dt, S) {
    if (!(dt > 0)) return null;
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * (1 - Math.exp(-1.6 * dt)); const f = this.fps;
    // sulla copertina alcuni browser vanno a 30 finche' non si tocca la pagina: li' si scende solo se va davvero piano
    this.lento = f < (S.titolo ? 24 : 44) ? this.lento + dt * (f < 22 ? 2 : 1) : Math.max(0, this.lento - dt * 2); this.svelto = f > 56 && !S.titolo ? this.svelto + dt : 0;
    if (this.fermo && (f < 27 || f > 33)) { this.fermo = false; this.trenta = 0; }
    if (this.svelto > 10 && this.da && S.scala < 0.99 && this.salite < 3) { this.svelto = 0; this.salite++; return { scala: Math.min(1, S.scala + 0.14), dettaglio: S.dettaglio }; }
    if (this.lento <= 2.5 || this.fermo) return null;
    const a30 = f > 28.3 && f < 31.7, grave = f < 15; this.lento = this.svelto = 0; this.da ||= { scala: S.scala, dettaglio: S.dettaglio }; this.trenta = a30 ? this.trenta + 1 : 0;
    if (this.trenta > 2) { this.fermo = true; const d = this.da; this.da = null; return d; }   // due gradini piu' giu' ed e' ancora a 30 esatti: e' lo schermo
    if (S.scala > 0.77) { this.fps = 60; return { scala: grave ? 0.72 : Math.max(0.72, S.scala - 0.14), dettaglio: S.dettaglio }; }
    if (S.dettaglio > 0) { if (S.filmato && !S.titolo && !grave) return null; this.fps = 60; return { scala: grave ? 0.72 : 0.9, dettaglio: S.dettaglio - 1 }; }   // durante una scena i dettagli non cambiano (si vedrebbe), a meno che vada a scatti
    if (S.scala > 0.52 && f < 27) { this.fps = 60; return { scala: Math.max(0.5, S.scala - 0.11), dettaglio: 0 }; }
    return null;
  }
}
