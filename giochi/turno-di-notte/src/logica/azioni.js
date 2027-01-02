// «Codice rosso»: tutto quello che si fa col tasto «usa». Ognuno in squadra ha la sua azione possibile, in persona.prossima.
// Un tocco: prendere e lasciare la barella, staccare un'arma dal muro. Tenendo premuto: sbloccare la barella, rialzare un compagno, la siringa quando si è a terra.

export class Azioni {
  constructor(partita) {
    this.partita = partita; this.k = partita.config.rosso.azioni; this.puntiAssi = 0;
    this.armi = partita.mappa.interazioni.filter(i => i.tipo === 'arma_muro');
    this.schede = new Map(partita.squadra.map(p => [p, { id: null, tipo: null, testo: '', costo: 0, puo: true, progresso: 0, chi: null }])); this.tieni = new Map(); this.rifornite = new Map(); // rifornite: persona e arma del muro → ultima chiamata in cui ha preso i colpi
  }

  avanza(dt) { for (const p of this.partita.squadra) if (p.stato !== 'morto') this.una(p, dt); }

  una(p, dt) {
    const a = this.cerca(p), s = this.schede.get(p), t = this.tieni.get(p); if (!a) { p.prossima = null; s.id = null; this.tieni.delete(p); return; }
    Object.assign(s, { id: a.id, tipo: a.tipo, testo: a.testo, puo: a.puo !== false, chi: a.chi ?? null, tenere: a.tieni ?? 0, progresso: 0 }); p.prossima = s;
    if (!a.tieni) { this.tieni.delete(p); if (p.premuti.usa) { if (a.puo === false) p.eventi.invia('negato', { motivo: a.motivo }); else a.fa(); } return; }
    if (!p.comandi.usa) { this.tieni.delete(p); return; }
    const q = t && t.id === a.id ? t : { id: a.id, t: 0 }; if (q !== t) { this.tieni.set(p, q); p.eventi.invia('azione_inizio', { tipo: a.tipo }); }
    q.t += dt; s.progresso = Math.min(1, q.t / a.tieni); if (q.t >= a.tieni) { this.tieni.delete(p); s.progresso = 0; a.fa(); }
  }

  // Quanto è avanti quello che sta facendo una persona (per chi guarda).
  progresso(p) { return this.schede.get(p).progresso; }

  // Davanti e abbastanza vicino? (da molto vicino si può anche guardare altrove: i nemici sono ovunque)
  aTiro(p, x, z, max) {
    const g = p.giocatore, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz); if (d > max) return Infinity; const a = d < 0.05 ? 0 : Math.acos(Math.max(-1, Math.min(1, (-dx * Math.sin(p.comandi.yaw) - dz * Math.cos(p.comandi.yaw)) / d)));
    return a > this.k.cono && d > 0.8 ? Infinity : d + a * 0.4;
  }

  cerca(p) {
    const { partita, k } = this, { missione } = partita, b = missione.barella, D = k.distanza;
    if (p.stato === 'a_terra') return p.siringhe > 0 ? { id: 'siringa', tipo: 'siringa', testo: 'Tieni premuto: siringa', tieni: k.siringa, fa: () => { p.siringhe--; p.rialzati(undefined, p.id); } } : null;
    if (p.tiene) return { id: 'lascia', tipo: 'lascia', testo: 'Lascia la barella', fa: () => b.lascia(p) };
    let meglio = null, voto = Infinity; const prova = (v, a) => { if (v < voto) { voto = v; meglio = a; } };
    for (const o of partita.squadra) if (o !== p && o.stato === 'a_terra') prova(this.aTiro(p, o.giocatore.x, o.giocatore.z, D.rialza) - 1, { id: `rialza_${o.id}`, tipo: 'rialza', chi: o.id, testo: `Tieni premuto: rialza ${o.nome}`, tieni: k.rialza * (p.doti.morfina ? 0.7 : 1), fa: () => o.rialzati(undefined, p.id) });
    if (b.attiva && missione.fase === 'corri') { const q = b.vicino(p.giocatore.x, p.giocatore.z, this.punto ??= {}); prova(this.aTiro(p, q.x, q.z, D.sblocca) - 0.5, { id: 'sblocca', tipo: 'sblocca', testo: 'Tieni premuto: sblocca la barella', tieni: k.sblocca, fa: () => missione.sblocca(p) }); }
    if (b.attiva && missione.fase === 'spingi') for (const [posto, testo] of [['dietro', 'Spingi la barella'], ['davanti', 'Tira la barella']]) {
      const chi = b[posto]; if (chi && (chi.tipo !== 'collega' || p.tipo === 'collega')) continue; // il posto di un collega del computer lo può prendere chi gioca
      const d = b.k[posto] * 0.86; if (chi) prova(this.aTiro(p, b.x + Math.sin(b.giro) * d, b.z + Math.cos(b.giro) * d, D.barella) + 0.6, { id: posto, tipo: 'cambio', testo: `Dai il cambio a ${chi.nome}`, fa: () => { if (b[posto] === chi) b.lascia(chi); b.tiene(p, posto); } });
      else prova(this.aTiro(p, b.x + Math.sin(b.giro) * d, b.z + Math.cos(b.giro) * d, D.barella) - 0.2, { id: posto, tipo: 'barella', testo, fa: () => b.tiene(p, posto) });
    }
    for (const a of this.armi) {
      const v = this.aTiro(p, a.x, a.z, D.arma); if (v === Infinity || v >= voto) continue; const manca = partita.config.rosso.muro[a.arma] - missione.salvati, mia = p.armi.portate.find(q => q.id === a.arma), nome = partita.config.armi[a.arma].nome, gia = this.rifornite.get(`${p.id} ${a.arma}`) === missione.numero;
      if (manca > 0) prova(v, { id: a.id, tipo: 'arma_muro', testo: `${nome}: si sblocca tra ${manca} ${manca === 1 ? 'paziente' : 'pazienti'}`, puo: false, motivo: 'chiusa' });
      else if (!mia) prova(v, { id: a.id, tipo: 'arma_muro', testo: `Prendi: ${nome}`, fa: () => { this.rifornite.set(`${p.id} ${a.arma}`, missione.numero); p.armi.prendi(a.arma); } });
      else if (mia.riserva < mia.riservaMax) prova(v, { id: a.id, tipo: 'arma_muro', testo: gia ? 'Colpi: uno per chiamata' : `Colpi: ${mia.nome}`, puo: !gia, motivo: 'pieno', fa: () => { this.rifornite.set(`${p.id} ${a.arma}`, missione.numero); p.armi.rifornisci(mia); p.eventi.invia('rifornito', { arma: a.arma }); } });
    }
    return voto === Infinity ? null : meglio;
  }
}
