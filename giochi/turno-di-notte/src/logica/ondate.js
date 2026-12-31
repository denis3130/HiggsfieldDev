// Le ondate: quanti zombie, ogni quanto nascono, quando si tira il fiato.
import { vivo } from './zombie.js';

export class Ondate {
  constructor(partita) {
    this.partita = partita; this.k = partita.config.ondate;
    this.numero = 0; this.fase = 'pausa';               // pausa | corso
    this.t = this.k.prima;                              // secondi che mancano alla prossima
    this.totale = 0; this.daNascere = 0; this.tNascita = 0;
  }

  get vivi() { let n = 0; for (const z of this.partita.zombie) if (vivo(z)) n++; return n; }

  comincia(n) {
    this.numero = n; this.fase = 'corso'; this.totale = this.daNascere = this.k.quanti(n); this.tNascita = 0;
    this.partita.interazioni.puntiAssi = 0; this.partita.eventi.invia('ondata_inizio', { n });
  }

  avanza(dt) {
    const { k, partita } = this;
    if (this.fase === 'pausa') { this.t -= dt; if (this.t <= 0) this.comincia(this.numero + 1); return; }
    this.tNascita -= dt; const vivi = this.vivi;
    if (this.daNascere > 0 && this.tNascita <= 0 && vivi < k.vivi && partita.branco.nasci(this.numero)) {
      this.daNascere--; this.tNascita = k.ogni(this.numero) * (0.6 + 0.8 * partita.caso.ondate());
    } else if (!this.daNascere && !vivi) { this.fase = 'pausa'; this.t = k.pausa; partita.eventi.invia('ondata_fine', { n: this.numero }); }
  }
}
