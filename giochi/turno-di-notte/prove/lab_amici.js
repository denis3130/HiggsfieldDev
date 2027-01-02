// Amici finti dentro la pagina di prova: la pagina vera con il suo schermo, gli altri senza schermo nella stessa memoria, e in mezzo il canale finto.
//   const L = window.L = new (await import('/prove/lab_amici.js')).Lab(gioco); await L.apri(); const a = L.amico('Anna'); await L.avanti(2, true)
import { Canale } from './finta_room.mjs';
import { Archivio } from './finto_db.mjs';
import { Stanza } from '../src/rete/stanza.js';
import { Collega } from '../src/logica/collega.js';

export class Lab {
  constructor(gioco, { scrive = true } = {}) { this.g = gioco; this.A = new Archivio(); this.scrive = scrive; this.c = new Canale({ ritardo: 0.05, trema: 0.04 }); this.room = this.c.pagina({ by: 'u_io' }); this.amici = []; window.ORA = 1000; window.claude = { use: async n => (n === 'room' ? this.room : n === 'db' ? this.A.pagina({ scrive: this.scrive }) : n === 'user' ? { id: async () => 'u_io', can: async () => this.scrive || null } : null) }; }
  async apri() { this.g.stanza = null; await this.g.cercaAmici(); await this.g.cercaClassifica(); await this.avanti(0.3); }
  amico(nome, { profilo = 'normale', chiave = null, regge = 24 } = {}) {
    const { g, c } = this, room = c.pagina({ by: `u_${nome}` }), a = { nome, room, P: null, persi: [], S: new Stanza(room, { nome, chiave, regge, orologio: () => 300 + c.t }) }; a.comincia = () => { a.P = a.S.nuova({ mappa: g.mappa, arredi: g.arredi, config: g.config, rotaie: g.soccorso.rotaie, seme: 7 }); if (profilo) a.P.io.cervello = new Collega(a.P.io, profilo); }; a.S.al = { cambio() {}, via: () => a.comincia(), perso: (...x) => { a.persi.push(x); a.P = null; } }; this.amici.push(a); return a;
  }
  solo(si = true) { const io = this.g.partita.io; io.cervello = si ? new Collega(io, 'normale') : null; } // anche la pagina gioca da sola
  async avanti(s, mostra = false, fps = 30) { const n = Math.round(s * fps); for (let i = 0; i < n; i++) { this.c.t += 1 / fps; window.ORA = 1000 + this.c.t; for (const a of this.amici) { a.room.fotogramma(); if (a.ferma) continue; a.S.passo(); if (a.P) { a.S.prima(); a.P.aggiorna(1 / fps, null); a.S.dopo(); } } this.room.fotogramma(); this.g.avanza(1 / fps, mostra && i === n - 1); await null; await null; } }
  // finché non succede, al massimo per tanti secondi
  async finche(f, s = 30) { for (let t = 0; t < s && !f(); t += 0.2) await this.avanti(0.2); return !!f(); }
}
