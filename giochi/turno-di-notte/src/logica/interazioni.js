// Tutto quello che si fa col tasto «usa»: porte, assi, armi alle pareti, distributore, flebo, generatore, tavolo operatorio.
import { pesca } from './caso.js';

export class Interazioni {
  constructor(partita, mappa) {
    const { config, spazio } = partita;
    this.partita = partita; this.config = config; this.nomi = Object.fromEntries(mappa.stanze.map(s => [s.id, s.nome]));
    this.puntiAssi = 0;                                                         // presi dalle assi in questa ondata
    this.distributore = { fase: 'fermo', t: 0, arma: null, potenziata: false }; // fermo | gira | pronta
    this.tavolo = { fase: 'fermo', t: 0, arma: null };
    this.scheda = { id: null, tipo: null, testo: '', costo: 0, puo: false, progresso: 0 };
    this.tieni = 0; this.vicino = null; this.tTesto = 0;
    this.luoghi = [
      ...mappa.aperture.filter(a => a.tipo === 'porta').map(a => ({ id: a.id, tipo: 'porta', x: a.x, z: a.z, costo: a.costo, stanze: a.tra, ux: a.asse === 'x' ? 1 : 0, uz: a.asse === 'x' ? 0 : 1, mezza: a.l / 2 })),
      ...Object.values(spazio.entrate).map(e => ({ id: e.id, tipo: 'entrata', x: e.x, z: e.z, costo: 0, stanze: [e.stanza], ux: e.ux, uz: e.uz, mezza: e.l / 2 })),
      ...mappa.interazioni.map(i => ({ ...i, stanze: [i.stanza], ux: 0, uz: 0, mezza: 0 })),
    ];
  }

  avanza(dt) {
    const { partita } = this, { premuti, comandi: c } = partita;
    this.macchine(dt);
    const p = this.cerca();
    if (p !== this.vicino) { this.vicino = p; this.tieni = 0; this.tTesto = 0; }
    if (!p) { partita.prossima = null; this.scheda.testo = ''; this.scheda.id = null; return; }
    const tenuto = p.tipo === 'generatore' ? this.config.generatore.tieni : p.tipo === 'entrata' ? this.config.assi.tempo : 0; // secondi da tenere premuto
    if (premuti.usa && !tenuto) { this[`usa_${p.tipo}`](p); this.tTesto = 0; }
    if (c.usa && tenuto) this.continua(p, dt, tenuto); else this.tieni = 0;
    if ((this.tTesto -= dt) <= 0) { this.descrivi(p); this.tTesto = 0.1; }
    this.scheda.progresso = tenuto ? this.tieni / tenuto : 0; partita.prossima = this.scheda;
  }

  // La cosa usabile più vicina, davanti agli occhi e nella stessa stanza.
  cerca() {
    const { partita, config } = this, { giocatore: g, comandi: c, spazio } = partita, stanza = spazio.stanza(g.x, g.z), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    let meglio = null, voto = Infinity;
    for (const p of this.luoghi) {
      if (!p.stanze.includes(stanza) || !this.serve(p)) continue;
      let dx = p.x - g.x, dz = p.z - g.z; const u = Math.max(-p.mezza, Math.min(p.mezza, -(dx * p.ux + dz * p.uz))); dx += p.ux * u; dz += p.uz * u; // per porte e finestre conta il punto più vicino
      const d = Math.hypot(dx, dz); if (d > config.usa.distanza[p.tipo]) continue;
      const a = d < 0.05 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d))); if (a > config.usa.cono) continue;
      if (d + a < voto) { voto = d + a; meglio = p; }
    }
    return meglio;
  }

  serve({ id, tipo, quale }) {
    const { partita } = this;
    if (tipo === 'porta') return !partita.porte[id].aperta;
    if (tipo === 'entrata') return partita.entrate[id].assi < partita.entrate[id].massimo;
    if (tipo === 'generatore') return !partita.corrente;
    if (tipo === 'flebo') return !partita.flebo.includes(quale);
    return true;
  }

  // Scheda per l'interfaccia: che cosa si può fare qui, quanto costa, se si può adesso.
  descrivi(p) {
    const { partita, config, distributore: d, tavolo: t } = this, { giocatore: g, armi, corrente } = partita, nome = (id, forte) => config.armi[id][forte ? 'nomePotenziata' : 'nome'];
    let testo = '', costo = p.costo, puo = true; const fisso = (s, si = false) => { testo = s; costo = 0; puo = si; };
    if (p.tipo === 'porta') testo = `Apri: ${this.nomi[p.stanze.find(q => q !== partita.spazio.stanza(g.x, g.z))]}`;
    else if (p.tipo === 'entrata') fisso('Rimetti le assi', !this.scavalcata(p.id));
    else if (p.tipo === 'generatore') fisso('Tieni premuto: avvia il generatore', true);
    else if (p.tipo === 'arma_muro') {
      const a = armi.portate.find(q => q.id === p.arma); testo = a ? `Munizioni: ${a.nome}` : `Prendi: ${nome(p.arma)}`;
      if (a) { costo = this.prezzoMunizioni(p, a); puo = a.riserva < a.riservaMax; }
    } else if (!corrente) fisso('Serve la corrente');
    else if (p.tipo === 'flebo') { const f = config.flebo[p.quale]; testo = `Flebo: ${f.nome} (${f.testo})`; puo = partita.flebo.length < config.flebo.massimo; }
    else if (p.tipo === 'distributore') {
      if (d.fase === 'gira') fisso('Sta scendendo…'); else if (d.fase === 'pronta') fisso(`Prendi: ${nome(d.arma, d.potenziata)}`, true); else testo = 'Distributore: arma a sorpresa';
    } else if (t.fase === 'gira') fisso('In sala operatoria…');
    else if (t.fase === 'pronta') fisso(`Prendi: ${nome(t.arma, true)}`, true);
    else if (armi.mano.potenziata) fisso(`${armi.mano.nome}: già potenziata`);
    else if (armi.portate.length < 2) fisso('Serve una seconda arma da tenere in mano');
    else testo = `Potenzia: ${armi.mano.nome}`;
    Object.assign(this.scheda, { id: p.id, tipo: p.tipo, testo, costo, puo: puo && g.punti >= costo });
  }

  nega(motivo) { this.partita.eventi.invia('negato', { motivo }); return false; }
  paga(costo, motivo) { if (this.partita.giocatore.punti < costo) return this.nega('punti'); this.partita.punti(-costo, motivo); return true; }

  // ---- con un tocco ----
  usa_porta(p) {
    if (!this.paga(p.costo, 'porta')) return;
    this.partita.porte[p.id].aperta = true; this.partita.eventi.invia('porta', { id: p.id }); this.partita.raggiungibili();
  }

  prezzoMunizioni(p, a) { return Math.round(p.costo * (a.potenziata ? this.config.potenziata.munizioni : this.config.munizioniMuro) / 10) * 10; }

  usa_arma_muro(p) {
    const { armi } = this.partita, a = armi.portate.find(q => q.id === p.arma);
    if (!a) { if (this.paga(p.costo, 'arma')) armi.prendi(p.arma); }
    else if (a.riserva >= a.riservaMax) this.nega('pieno');
    else if (this.paga(this.prezzoMunizioni(p, a), 'munizioni')) armi.rifornisci(a);
  }

  usa_flebo(p) {
    const { partita, config } = this;
    if (!partita.corrente) return this.nega('corrente');
    if (partita.flebo.length >= config.flebo.massimo) return this.nega('troppe');
    if (!this.paga(p.costo, 'flebo')) return false;
    partita.flebo.push(p.quale); if (p.quale === 'ossigeno') partita.giocatore.vitaMax = config.flebo.ossigeno.vita;
    partita.eventi.invia('flebo', { quale: p.quale }); return true;
  }

  // Il distributore dà un'arma a caso tra quelle che non hai; di rado esce già potenziata.
  usa_distributore(p) {
    const { partita, config, distributore: d } = this, { armi, caso } = partita;
    if (!partita.corrente) return this.nega('corrente');
    if (d.fase === 'gira') return this.nega('occupato');
    if (d.fase === 'pronta') { this.fase('distributore', 'fermo', 'presa'); armi.prendi(d.arma, d.potenziata); return true; }
    if (!this.paga(p.costo, 'distributore')) return false;
    const pesi = { ...config.distributore.pesi }; for (const a of armi.portate) delete pesi[a.id];
    d.arma = pesca(pesi, caso.premi()); d.potenziata = caso.premi() < config.distributore.potenziata; this.fase('distributore', 'gira'); return true;
  }

  // L'arma in mano resta sul tavolo mentre la potenzia: intanto si usa l'altra.
  usa_tavolo_operatorio(p) {
    const { partita, tavolo: t } = this, { armi } = partita;
    if (!partita.corrente) return this.nega('corrente');
    if (t.fase === 'gira') return this.nega('occupato');
    if (t.fase === 'pronta') { this.fase('tavolo', 'fermo', 'presa'); armi.prendi(t.arma, true); return true; }
    if (armi.mano.potenziata) return this.nega('gia_potenziata');
    if (armi.portate.length < 2) return this.nega('una_arma');
    if (!this.paga(p.costo, 'tavolo')) return false;
    t.arma = armi.lascia().id; this.fase('tavolo', 'gira'); return true;
  }

  fase(macchina, fase, annuncio = fase) { const m = this[macchina]; m.fase = fase; m.t = 0; this.partita.eventi.invia(macchina, { fase: annuncio, arma: m.arma }); }

  macchine(dt) {
    const { config, distributore: d, tavolo: t } = this; d.t += dt; t.t += dt;
    if (d.fase === 'gira' && d.t >= config.distributore.gira) this.fase('distributore', 'pronta');
    else if (d.fase === 'pronta' && d.t >= config.distributore.resta) this.fase('distributore', 'fermo', 'scaduta');
    if (t.fase === 'gira' && t.t >= config.tavolo.lavora) this.fase('tavolo', 'pronta');
  }

  // ---- tenendo premuto ----
  scavalcata(id) { return this.partita.zombie.some(z => z.stato === 'scavalca' && z.entrata === id); }

  continua(p, dt, tenuto) {
    const { partita, config } = this;
    if (p.tipo === 'entrata' && this.scavalcata(p.id)) { this.tieni = 0; return; }
    this.tieni += dt; if (this.tieni < tenuto - 1e-9) return;
    this.tieni = 0;
    if (p.tipo === 'generatore') { partita.accendi(); return; }
    const e = partita.entrate[p.id]; e.assi++; partita.eventi.invia('asse_messa', { entrata: p.id, resto: e.assi });
    if (this.puntiAssi + config.punti.asse <= config.assi.tetto(partita.ondata)) { this.puntiAssi += config.punti.asse; partita.punti(config.punti.asse, 'asse', [e.px, 1.2, e.pz]); }
  }
}
