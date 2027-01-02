// Le armi in mano al giocatore: sparo, dispersione, rinculo, ricariche, cambio, coltello, numero con la pistola.

const VIVO = z => z.stato !== 'cade' && z.stato !== 'via';

export function creaArma(id, config, potenziata = false) {
  const dati = config.armi[id], caricatore = potenziata ? dati.caricatorePotenziata : dati.caricatore, riservaMax = potenziata ? dati.riservaPotenziata : dati.riserva;
  return { id, nome: potenziata ? dati.nomePotenziata : dati.nome, potenziata, caricatore, colpi: caricatore + dati.canna, riserva: riservaMax, riservaMax, dati };
}

export class Armeria {
  constructor(partita) {
    const { config } = partita;
    this.partita = partita; this.config = config;
    this.portate = config.giocatore.armi.map(id => creaArma(id, config)); this.indice = 0;
    this.stato = 'pronta';                    // pronta | cambia | ricarica | coltello | ispeziona
    this.tStato = 0; this.durata = 0;
    this.fase = null;                         // ricarica della pompa: apre | cartuccia | chiude
    this.dispersione = 0;                     // semiapertura del cono adesso: serve al mirino
    this.rinculo = { su: 0, lato: 0 };        // quanto la vista è spostata dagli ultimi colpi
    // interni
    this.attesa = 0; this.memoria = 0; this.fiorita = 0; this.verso = { su: 0, lato: 0 }; this.tVuoto = 0; this.tLama = 0;
    this.vuota = false; this.dentro = false; this.preda = null; this.dato = false;
    this.raccolta = [];                       // zombie presi dal colpo in corso
    this.tornaA = null;                       // l'arma lasciata per tenere la barella o perché si è a terra
  }

  // Le armi che uno ha già cominciando, oltre a quelle di tutti.
  dota(armi) { for (const id of armi) if (!this.portate.some(a => a.id === id)) this.portate.push(creaArma(id, this.config)); }

  get mano() { return this.portate[this.indice]; }
  // chi mira, spara o usa il coltello non corre
  get occupa() { const c = this.partita.comandi; return !!c.mira || !!c.spara || this.memoria > 0 || this.stato === 'coltello'; }

  cambiaStato(stato, durata = 0) { this.stato = stato; this.tStato = 0; this.durata = durata; this.fase = null; }

  avanza(dt) {
    const { partita, config } = this, { comandi: c, premuti, giocatore: g, eventi } = partita, k = config.coltello;
    this.tStato += dt; this.tLama = Math.max(0, this.tLama - dt); this.attesa = Math.max(-dt, this.attesa - dt);
    this.memoria = premuti.spara ? config.memoriaGrilletto + (g.tCorsa < config.giocatore.uscitaCorsa ? config.giocatore.uscitaCorsa : 0) : Math.max(0, this.memoria - dt);

    if (this.stato === 'ispeziona' && (c.spara || c.mira || g.corre || premuti.ricarica || premuti.coltello || premuti.arma != null || this.tStato >= this.durata)) {
      this.cambiaStato('pronta'); eventi.invia('ferma_ispeziona');
    }
    if (premuti.coltello && this.stato !== 'coltello' && this.tLama <= 0) this.fendente();
    else if (premuti.arma != null && this.portate[premuti.arma] && premuti.arma !== this.indice && this.stato !== 'coltello' && !partita.soloPistola) this.passaA(premuti.arma);

    if (this.stato === 'cambia' && this.tStato >= this.durata) this.cambiaStato('pronta');
    if (this.stato === 'coltello') {
      if (!this.dato && this.tStato >= k.colpo) this.taglia();
      if (this.tStato >= this.durata) { this.cambiaStato('pronta'); this.tLama = k.dopo; }
    }
    if (this.stato === 'ricarica') this.ricarica();
    if (this.stato === 'pronta') this.pronta(dt);
    this.mirino(dt);
  }

  // Arma in mano e libera: spara, ricarica o fa il numero.
  pronta(dt) {
    const { partita, config } = this, { comandi: c, premuti, giocatore: g, eventi } = partita, a = this.mano, vuole = a.dati.auto ? !!c.spara || this.memoria > 0 : this.memoria > 0;
    this.tVuoto = a.colpi ? 0 : this.tVuoto + dt;
    if (premuti.ricarica && this.puoRicaricare()) return this.iniziaRicarica();
    if (vuole && this.attesa <= 1e-9 && g.tCorsa >= config.giocatore.uscitaCorsa) {
      if (a.colpi) return this.spara();
      if (this.memoria > 0) { this.memoria = 0; eventi.invia('vuoto', { arma: a.id }); }
      if (a.riserva) return this.iniziaRicarica();
    }
    if (!a.colpi && a.riserva && this.tVuoto > config.ricaricaSola && this.attesa <= 0) return this.iniziaRicarica();
    if (premuti.ispeziona && !c.mira && !c.spara && !g.corre) { this.cambiaStato('ispeziona', config.ispeziona); eventi.invia('ispeziona'); }
  }

  // ---- sparo ----
  spara() {
    const { partita, config } = this, { giocatore: g, eventi, caso } = partita, a = this.mano, d = a.dati, r = caso.armi;
    a.colpi--; this.memoria = 0; this.attesa += 1 / d.cadenza;
    const yaw = partita.comandi.yaw + this.rinculo.lato, pitch = partita.comandi.pitch + this.rinculo.su;
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), o = partita.occhi();
    eventi.invia('sparo', { arma: a.id, o: [...o], d: [-sy * cp, sp, -cy * cp], canne: d.palle, potenziata: a.potenziata });
    this.raccolta.length = 0;
    const primo = r() * Math.PI * 2;
    for (let i = 0; i < d.palle; i++) { // nel cono, sparsi in modo uniforme (i pallini della pompa non si ammucchiano mai tutti da una parte)
      const apre = Math.tan(this.dispersione * Math.sqrt((i + r()) / d.palle)), gira = primo + i * 2.399963, u = apre * Math.cos(gira), v = apre * Math.sin(gira);
      const x = -sy * cp + cy * u + sy * sp * v, y = sp + cp * v, z = -cy * cp - sy * u + cy * sp * v, L = Math.hypot(x, y, z);
      this.proiettile(o, x / L, y / L, z / L, a);
    }
    for (const colpo of this.raccolta) partita.colpisci(colpo.zombie, colpo);
    // rinculo e cono che si allarga
    const mira = (1 - 0.3 * g.mira) * (partita.effetto('mani_ferme')?.cono ?? 1);
    this.verso.su += d.rinculo.su * mira * (0.85 + 0.3 * r()); this.verso.lato += d.rinculo.lato * mira * (r() * 2 - 1);
    this.fiorita = Math.min(d.dispersione.massima, this.fiorita + d.dispersione.colpo);
  }

  // Un proiettile: attraversa assi e corpi perdendo forza, si ferma sul primo muro.
  proiettile(o, dx, dy, dz, a) {
    const { partita, config } = this, { spazio, bersagli, eventi, zombie } = partita, d = a.dati, punto = t => [o[0] + dx * t, o[1] + dy * t, o[2] + dz * t];
    let da = 0, resto = 1, passati = 0, ultimo = null, muro = spazio.raggio(o[0], o[1], o[2], dx, dy, dz, config.gittata);
    for (let giri = 0; giri < 24; giri++) {
      const fine = muro ? muro.t : config.gittata, b = fine > da ? bersagli.raggio(o[0] + dx * da, o[1] + dy * da, o[2] + dz * da, dx, dy, dz, fine - da) : null;
      if (b) {
        const t = da + b.t, z = zombie.find(q => q.id === b.id);
        if (!z || !VIVO(z)) return eventi.invia('impatto', { p: punto(t), n: [-dx, -dy, -dz], materiale: 'carne' }); // un corpo a terra
        if (z.id !== ultimo) {
          ultimo = z.id; this.segna(z, b, punto(t), [dx, dy, dz], this.danno(a, b.zona, t) * resto, d.forza * resto, a.id);
          if (++passati >= d.passa + (partita.effetto('perforanti')?.passa ?? 0)) return;
          resto *= d.dopo;
        }
        da = t + 0.12; continue; // esce dal corpo e prosegue
      }
      if (!muro) return;
      eventi.invia('impatto', { p: punto(muro.t), n: muro.n, materiale: muro.materiale });
      if (!muro.passa) return;
      resto *= muro.passa; da = muro.t + 0.03;
      muro = spazio.raggio(o[0] + dx * da, o[1] + dy * da, o[2] + dz * da, dx, dy, dz, config.gittata - da); if (muro) muro.t += da;
    }
  }

  danno(a, zona, t) {
    const d = a.dati, [pieno, minimo, quota] = d.distanza, f = t <= pieno ? 1 : t >= minimo ? quota : 1 + (quota - 1) * (t - pieno) / (minimo - pieno);
    return d.danno * (d.zone[zona] ?? 1) * f * (a.potenziata ? this.config.potenziata.danno : 1) * (this.partita.effetto('adrenalina')?.danno ?? 1);
  }

  // I pallini sullo stesso zombie fanno un colpo solo; il punto buono è quello che fa più danno.
  segna(zombie, { zona, osso }, p, d, danno, forza, arma) {
    const c = this.raccolta.find(q => q.zombie === zombie);
    if (!c) { this.raccolta.push({ zombie, zona, osso, p, d, danno, forza, arma, migliore: danno, altri: [] }); return; }
    c.danno += danno; c.forza += forza;
    if (danno > c.migliore) { c.altri.push({ osso: c.osso, p: c.p }); Object.assign(c, { zona, osso, p, d, migliore: danno }); } else c.altri.push({ osso, p });
  }

  // ---- coltello ----
  fendente() {
    const { partita, config } = this, { giocatore: g, comandi: c, eventi } = partita, k = config.coltello;
    if (this.stato === 'ricarica') this.fineRicarica(false);
    this.cambiaStato('coltello', k.durata); this.dato = false; this.memoria = 0;
    this.preda = this.davanti(k.affondo, k.cono);
    if (this.preda && Math.hypot(this.preda.x - g.x, this.preda.z - g.z) > k.portata * 0.75) { g.vx = -Math.sin(c.yaw) * k.scatto; g.vz = -Math.cos(c.yaw) * k.scatto; }
    eventi.invia('coltello', { colpito: !!this.preda });
  }

  // Lo zombie vivo più al centro della vista entro una distanza.
  davanti(portata, cono) {
    const { giocatore: g, comandi: c, zombie, spazio } = this.partita; let meglio = null, voto = Infinity;
    for (const z of zombie) {
      if (!VIVO(z)) continue;
      const dx = z.x - g.x, dz = z.z - g.z, L = Math.hypot(dx, dz); if (L > portata) continue;
      const a = Math.acos(Math.min(1, Math.max(-1, (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz) / Math.max(L, 1e-6))));
      if (a > cono + (L < 0.9 ? 0.4 : 0) || a + L * 0.2 >= voto || !spazio.vede(g.x, 1.3, g.z, z.x, 1.3, z.z)) continue;
      meglio = z; voto = a + L * 0.2;
    }
    return meglio;
  }

  taglia() {
    const { partita, config, preda: z } = this, { giocatore: g, comandi: c } = partita, k = config.coltello; this.dato = true;
    if (!z || !VIVO(z) || Math.hypot(z.x - g.x, z.z - g.z) > k.portata + 0.3) return;
    const cp = Math.cos(c.pitch), d = [-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp], o = partita.occhi(), b = partita.bersagli.raggio(o[0], o[1], o[2], d[0], d[1], d[2], k.portata + 0.5);
    const mio = b?.id === z.id, p = mio ? [o[0] + d[0] * b.t, o[1] + d[1] * b.t, o[2] + d[2] * b.t] : [z.x, z.y + (z.striscia ? 0.3 : 1.25), z.z];
    partita.colpisci(z, { zona: mio ? b.zona : 'busto', osso: mio ? b.osso : 'Bip01 Spine2', p, d, danno: k.danno * (partita.effetto('adrenalina')?.danno ?? 1), forza: k.forza, arma: 'coltello', altri: [] });
  }

  // ---- ricarica ----
  puoRicaricare() { const a = this.mano; return a.riserva > 0 && a.colpi < a.caricatore + (a.colpi ? a.dati.canna : 0); }
  get svelto() { return this.partita.effetto('morfina')?.ricarica ?? 1; }

  iniziaRicarica() {
    const a = this.mano, r = a.dati.ricarica, f = this.svelto; this.vuota = a.colpi === 0; this.dentro = false; this.memoria = 0;
    if (r.cartuccia) {
      const n = Math.min(a.caricatore - a.colpi, a.riserva);
      this.cambiaStato('ricarica', f * (r.apre + n * r.cartuccia + (this.vuota ? r.chiudeVuota : r.chiude))); this.fase = 'apre'; this.tFase = 0;
    } else this.cambiaStato('ricarica', f * (this.vuota ? r.vuota : r.tattica));
    this.partita.eventi.invia('ricarica', { arma: a.id, vuota: this.vuota, durata: this.durata });
  }

  ricarica() {
    const { partita } = this, a = this.mano, r = a.dati.ricarica, f = this.svelto;
    if (!r.cartuccia) { // caricatore: i colpi ci sono da quando entra, non dalla fine del gesto
      if (!this.dentro && this.tStato >= this.durata * r.inserito) {
        const n = Math.min(a.caricatore + (this.vuota ? 0 : a.dati.canna) - a.colpi, a.riserva); a.colpi += n; a.riserva -= n; this.dentro = true;
      }
      if (this.tStato >= this.durata) this.fineRicarica(true);
      return;
    }
    // una cartuccia alla volta; il grilletto la interrompe
    if (this.memoria > 0 && a.colpi > 0 && this.fase !== 'chiude') { this.fase = 'chiude'; this.tFase = this.tStato; this.dentro = true; }
    const t = this.tStato - this.tFase;
    if (this.fase === 'apre' && t >= r.apre * f) { this.fase = 'cartuccia'; this.tFase += r.apre * f; }
    else if (this.fase === 'cartuccia') {
      if (!this.dentro && t >= r.cartuccia * r.inserito * f) { this.dentro = true; a.colpi++; a.riserva--; partita.eventi.invia('cartuccia', { colpi: a.colpi }); }
      if (t >= r.cartuccia * f) { this.tFase += r.cartuccia * f; this.dentro = false; if (a.colpi >= a.caricatore || !a.riserva) this.fase = 'chiude'; }
    } else if (this.fase === 'chiude') {
      if (this.memoria > 0) this.memoria = this.config.memoriaGrilletto; // il colpo chiesto parte appena chiusa
      if (t >= (this.vuota ? r.chiudeVuota : r.chiude) * f) this.fineRicarica(a.colpi >= a.caricatore || !a.riserva);
    }
  }

  fineRicarica(completa) { const { id } = this.mano; this.cambiaStato('pronta'); this.partita.eventi.invia('ricarica_fine', { arma: id, completa }); }

  // ---- cambio e arrivo di armi ----
  passaA(i, da = this.mano?.id ?? null) {
    if (this.stato === 'ricarica') this.fineRicarica(false);
    this.indice = i; this.cambiaStato('cambia', this.mano.dati.prende * (this.partita.effetto('morfina')?.prende ?? 1));
    this.memoria = 0; this.attesa = 0; this.fiorita = 0; this.tVuoto = 0;
    this.partita.eventi.invia('arma_cambia', { da, a: this.mano.id, durata: this.durata });
  }

  // Un'arma nuova: se c'è posto si aggiunge, se no prende il posto di quella in mano. (`dove`: il posto deciso da chi ospita, in rete.)
  prendi(id, potenziata = false, dove = null) {
    const da = this.mano?.id ?? null, nuova = creaArma(id, this.config, potenziata), gia = this.portate.findIndex(a => a.id === id);
    if (this.stato === 'ricarica') this.fineRicarica(false);
    const i = dove ?? (gia >= 0 ? gia : this.portate.length < this.config.armiMassime ? this.portate.length : this.config.pistolaFissa && this.mano.id === 'pistola' ? 1 : this.indice);
    this.portate[i] = nuova; this.misura(nuova); nuova.colpi = nuova.caricatore + nuova.dati.canna; nuova.riserva = nuova.riservaMax; this.partita.eventi.invia('arma_presa', { arma: id, potenziata, dove: i });
    if (this.partita.soloPistola) this.tornaA = id; else this.passaA(i, da); // con una mano sulla barella la impugna dopo
  }

  // La stessa arma, che da ora fa il doppio.
  potenzia(a) { a.potenziata = true; a.nome = a.dati.nomePotenziata; this.misura(a); a.colpi = a.caricatore + a.dati.canna; a.riserva = a.riservaMax; this.partita.eventi.invia('arma_potenziata', { arma: a.id }); }

  // Lascia l'arma in mano (sul tavolo operatorio) e impugna l'altra.
  lascia() {
    if (this.stato === 'ricarica') this.fineRicarica(false);
    const [a] = this.portate.splice(this.indice, 1);
    this.passaA(0, a.id); return a;
  }

  rifornisci(a) { a.riserva = a.riservaMax; a.colpi = Math.max(a.colpi, a.caricatore); }

  // Quanti colpi tiene un'arma, carte comprese.
  misura(a) { const { dati: d, potenziata: p } = a, k = this.partita.effetto('caricatori')?.colpi ?? 1; a.caricatore = Math.round((p ? d.caricatorePotenziata : d.caricatore) * k); a.riservaMax = Math.round((p ? d.riservaPotenziata : d.riserva) * k); }

  // Una mano sulla barella, o a terra: resta la pistola. Dopo torna in mano l'arma di prima.
  impugnaPistola() { const i = this.portate.findIndex(a => a.id === 'pistola'); if (i < 0) return; if (i !== this.indice) { this.tornaA = this.mano.id; this.passaA(i); } }
  riprendiArma() { const i = this.portate.findIndex(a => a.id === this.tornaA); this.tornaA = null; if (i >= 0 && i !== this.indice) this.passaA(i); }

  // ---- mira, cono e rinculo ----
  mirino(dt) {
    const { partita } = this, { giocatore: g, comandi: c } = partita, d = this.mano.dati, s = d.dispersione, vuole = c.mira && !g.corre && (this.stato === 'pronta') ? 1 : 0, passo = dt / d.mira.tempo;
    g.mira += Math.max(-passo, Math.min(passo, vuole - g.mira));
    this.fiorita *= Math.exp(-s.ritorno * dt);
    const fermo = s.fianco + (s.mira - s.fianco) * g.mira, moto = s.moto * Math.min(1.5, Math.hypot(g.vx, g.vz) / g.k.cammina) * (1 - 0.75 * g.mira);
    this.dispersione = (partita.effetto('mani_ferme')?.cono ?? 1) * Math.min(0.2, fermo * (g.accucciato ? 0.8 : 1) + moto + (g.aTerra ? 0 : s.aria) + this.fiorita * (1 - 0.6 * g.mira));
    // la vista insegue il punto in cui l'ha buttata il colpo, che intanto torna a zero
    const q = 1 - Math.exp(-45 * dt), via = Math.exp(-d.rinculo.ritorno * dt);
    this.rinculo.su += (this.verso.su - this.rinculo.su) * q; this.rinculo.lato += (this.verso.lato - this.rinculo.lato) * q;
    this.verso.su *= via; this.verso.lato *= via;
  }
}
