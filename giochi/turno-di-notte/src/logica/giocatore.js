// Il giocatore: camminata, corsa col fiato, salto, accucciata, vita che risale.

const limita = v => (v > 1 ? 1 : v < -1 ? -1 : v || 0);

export class Giocatore {
  constructor(config, inizio) {
    const k = config.giocatore;
    this.x = inizio.x; this.y = 0; this.z = inizio.z;   // y: altezza dei piedi (sale solo saltando)
    this.vx = 0; this.vz = 0;
    this.yaw = (inizio.sguardo ?? 0) * Math.PI / 180; this.pitch = 0; // dove guarda davvero, rinculo compreso
    this.altezza = k.occhi;                              // occhi sopra i piedi
    this.vita = k.vita; this.vitaMax = k.vita;
    this.punti = k.punti; this.uccisioni = 0; this.teste = 0;
    this.mira = 0; this.corre = false; this.accucciato = false; this.aTerra = true;
    this.passo = 0;                                      // passi fatti, con la virgola: a ogni numero intero un piede tocca terra
    this.fiato = 1;
    // interni
    this.k = k; this.vy = 0; this.affannato = false;
    this.tDanno = 99; this.tFiato = 99; this.tCorsa = 99; // tempo dall'ultimo colpo preso, dall'ultimo scatto, dalla fine della corsa
    this.esito = { x: 0, z: 0, toccato: false };
  }

  get occhi() { return this.y + this.altezza; }

  avanza(dt, partita) {
    const { k } = this, { comandi: c, premuti, armi, eventi, spazio, branco } = partita, caffeina = partita.effetto('caffeina');
    this.accucciato = !!c.accuccia;
    this.altezza += ((this.accucciato ? k.occhiAccucciato : k.occhi) - this.altezza) * (1 - Math.exp(-dt / k.tempoAccuccia));

    let avanti = limita(c.avanti), lato = limita(c.lato); const m = Math.hypot(avanti, lato);
    if (m > 1) { avanti /= m; lato /= m; }

    // corsa e fiato
    if (this.affannato && this.fiato >= k.ripartenza) this.affannato = false;
    this.corre = !!c.corri && avanti > 0.5 && !this.accucciato && !armi.occupa && !this.affannato;
    if (this.corre) {
      this.fiato = Math.max(0, this.fiato - dt / (k.fiato * (caffeina?.fiato ?? 1))); this.tFiato = this.tCorsa = 0;
      if (this.fiato === 0) this.affannato = true;
    } else {
      this.tFiato += dt; this.tCorsa += dt;
      if (this.tFiato > k.attesaFiato) this.fiato = Math.min(1, this.fiato + dt / k.recuperoFiato);
    }

    // velocità: va in fretta verso quella voluta, mai di colpo
    const base = this.corre ? k.corre * (caffeina?.corsa ?? 1) : this.accucciato ? k.accucciato : k.cammina * (caffeina?.cammina ?? 1);
    const v = base * (1 - (1 - k.inMira) * this.mira) * (this.tDanno < k.colpito.per ? k.colpito.fattore : 1);
    const a = avanti * (avanti < 0 ? k.indietro : 1) * v, l = lato * k.diLato * v, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
    const q = 1 - Math.exp(-dt * (!this.aTerra ? k.inAria : m > 0.01 ? k.spinta : k.freno));
    this.vx += (-sn * a + cs * l - this.vx) * q; this.vz += (-cs * a - sn * l - this.vz) * q;
    if (m <= 0.01 && this.aTerra && Math.hypot(this.vx, this.vz) < 0.02) this.vx = this.vz = 0;

    // salto
    if (premuti.salta && this.aTerra && !this.accucciato) { this.vy = Math.sqrt(2 * k.gravita * k.salto); this.aTerra = false; eventi.invia('salto'); }
    if (!this.aTerra) {
      this.vy -= k.gravita * dt; this.y += this.vy * dt;
      if (this.y <= 0) { const forza = -this.vy; this.y = 0; this.vy = 0; this.aTerra = true; eventi.invia('atterra', { forza }); }
    }

    // spostamento: prima i muri, poi i corpi degli zombie
    const e = this.esito, x = this.x, z = this.z;
    spazio.muovi(x, z, k.raggio, this.vx * dt, this.vz * dt, null, e);
    const muro = e.toccato; branco.respinge(this, e);
    this.x = e.x; this.z = e.z;
    if (muro || e.toccato) { this.vx = (e.x - x) / dt; this.vz = (e.z - z) / dt; const t = Math.hypot(this.vx, this.vz); if (t > v && t > 0) { this.vx *= v / t; this.vz *= v / t; } }

    // passi
    const veloce = Math.hypot(this.vx, this.vz);
    if (this.aTerra && veloce > 0.4) {
      const prima = Math.floor(this.passo); this.passo += veloce * dt / (this.corre ? k.passo.corre : this.accucciato ? k.passo.accucciato : k.passo.cammina);
      if (Math.floor(this.passo) > prima) eventi.invia('passo', { superficie: spazio.passoSu(this.x, this.z), corsa: this.corre });
    }

    // la vita risale se per un po' non prende colpi
    this.tDanno += dt;
    if (this.vita < this.vitaMax && this.tDanno > k.rigeneraDopo) {
      this.vita = Math.min(this.vitaMax, this.vita + k.rigenera * dt);
      if (this.vita === this.vitaMax) eventi.invia('guarito');
    }
  }
}
