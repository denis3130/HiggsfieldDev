// La partita: mette insieme spazio, squadra, zombie e missione e li manda avanti a passi fissi.
// Uso:  const p = new Partita({ mappa, arredi, seme });  p.eventi.su('sparo', …);  a ogni fotogramma  p.aggiorna(dt, comandi);
// Due modi: 'ondate' (da soli, con porte da aprire e armi da comprare) e 'rosso' (da uno a quattro: pazienti da portare all'ambulanza, regole in rosso.js).
// `io` è la persona di chi gioca su questo schermo: partita.giocatore, partita.armi, partita.comandi… sono le sue.
// Le posizioni che si leggono da fuori (persone, zombie, barella: x, y, z, giro, altezza) sono già smussate tra un passo e l'altro: si disegnano così come sono.
import { CONFIG, configura } from './config.js';
import { Eventi } from './eventi.js';
import { caso } from './caso.js';
import { Spazio } from './spazio.js';
import { Persona, FERMO } from './persona.js';
import { Branco } from './zombie.js';
import { Ondate } from './ondate.js';
import { Interazioni } from './interazioni.js';
import { CodiceRosso, mappaRossa } from './rosso.js';
import { Azioni } from './azioni.js';
import { Collega } from './collega.js';
import { Sagome } from './sagome.js';

const GIRO = Math.PI * 2;

export class Partita {
  // squadra: quante persone, o la lista [{ tipo: 'umano' | 'collega' | 'remoto', nome, corpo }, …]; `posto`: quale di loro gioca qui; `cervelli`: falso se i colleghi li muove un altro (src/rete)
  constructor({ mappa, arredi = {}, config = CONFIG, seme = 1, modo = 'ondate', squadra = 1, posto = 0, rotaie = null, cervelli = true }) {
    const rosso = modo === 'rosso', gente = typeof squadra === 'number' ? config.rosso.squadra.slice(0, rosso ? squadra : 1) : squadra; if (rosso) { mappa = mappaRossa(mappa); config = configura({ armiMassime: config.rosso.armiMassime, pistolaFissa: true, giocatore: { rigeneraDopo: config.rosso.rigeneraDopo } }, config); }
    Object.assign(this, { mappa, config, seme, modo, sola: !rosso, eventi: new Eventi(), tempo: 0, stato: 'gioco', corrente: rosso, zombie: [], flebo: [], guadagnati: 0, squadra: [], bocche: [] });
    const { orda } = config.rosso; this.leggi = rosso ? { ...orda, vita: n => orda.vita(n) * orda.tempra[Math.min(4, gente.length) - 1] * (this.missione?.eccesso ?? 1) } : config.ondate; this.corpi = rosso ? config.rosso.corpi.filter(c => !gente.some(q => q.corpo === c)) : Object.keys(config.zombie.corpi); // leggi: quanta vita, quanto picchiano, da dove arrivano
    this.caso = Object.fromEntries(['armi', 'zombie', 'ondate', 'premi', 'nascite', ...(rosso ? ['missione', 'colleghi'] : [])].map(n => [n, caso(`${seme} ${n}`)])); // ognuno il suo: sparare non cambia chi nasce
    this.spazio = new Spazio(mappa, arredi, config);
    this.porte = Object.fromEntries(mappa.aperture.filter(a => a.tipo === 'porta').map(a => [a.id, { aperta: false, t: 0, costo: a.costo, tra: a.tra }]));
    this.entrate = this.spazio.entrate;
    gente.forEach((q, i) => this.squadra.push(new Persona(this, { ...q, id: i, inizio: rosso ? mappa.partenze[i] : mappa.giocatore }))); this.io = this.squadra[posto];
    this.limite = Infinity;                   // zombie vivi insieme, se in rete c'è chi ne regge meno di noi
    this.branco = new Branco(this, mappa.aperture);
    if (rosso) { this.missione = this.ondate = new CodiceRosso(this, rotaie); this.interazioni = new Azioni(this); if (cervelli) for (const p of this.squadra) if (p.tipo === 'collega') p.cervello = new Collega(p); }
    else { this.missione = this.ondate = new Ondate(this); this.interazioni = new Interazioni(this, mappa); }
    this.bersagli = new Sagome(this.zombie);  // il gioco ci mette le sagome attaccate alle ossa
    this.resto = 0; this.tCampo = 0; this.mostra(1);
    this.raggiungibili(); this.spazio.campoDa(this.arrivi(), true);
  }

  // ---- chi gioca qui ----
  get giocatore() { return this.io.giocatore; }
  get armi() { return this.io.armi; }
  get comandi() { return this.io.comandi; }
  get premuti() { return this.io.premuti; }
  get tenuti() { return this.io.tenuti; }
  get occhio() { return this.io.occhio; }
  get prima() { return this.io.prima; }
  get vero() { return this.io.vero; }
  get prossima() { return this.io.prossima; }
  set prossima(p) { this.io.prossima = p; }
  occhi() { return this.io.occhio; }

  get ondata() { return this.missione.numero; }
  get bersaglio() { return this.stato === 'gioco'; }                    // gli zombie possono colpire
  get sguardi() { return this.squadra.filter(p => p.tipo !== 'collega' && p.stato !== 'morto'); } // gli occhi veri: davanti a loro non compare nessuno
  effetto(nome) { return this.flebo.includes(nome) ? this.config.flebo[nome] : null; }

  // Manda avanti la partita di dt secondi (quanti passi ci stanno; il resto si tiene per la prossima volta).
  // comandi: quelli di chi gioca qui; quelli degli amici arrivano con persona.ascolta(), quelli dei colleghi li decide il loro cervello.
  aggiorna(dt, comandi) {
    const { passo, dtMassimo } = this.config;
    if (!this.io.cervello) this.io.ascolta(comandi ?? FERMO); this.riprendi();
    this.resto += Math.min(Math.max(dt, 0), dtMassimo);
    while (this.resto >= passo - 1e-9) { this.unPasso(passo); this.resto = Math.max(0, this.resto - passo); }
    this.mostra(this.resto / passo);
  }

  unPasso(dt) {
    const { squadra, spazio, zombie, missione } = this;
    for (const p of squadra) p.segna();
    for (const z of zombie) { const p = z.prima; p.x = z.x; p.y = z.y; p.z = z.z; p.giro = z.giro; }
    this.tempo += this.stato === 'gioco' ? dt : 0;
    for (const id in this.porte) { const p = this.porte[id]; if (p.aperta && (p.t += dt) >= this.config.porte.apertura) spazio.porta(id, true); }
    // la strada verso le prede: si rifà ogni tanto, un pezzo per passo
    this.tCampo -= dt;
    if (!spazio.strada.aperto && this.tCampo <= 0) { this.branco.segnaFolla(); this.tCampo = this.config.campo.ogni; spazio.campoDa(this.arrivi()); } else if (spazio.strada.aperto) spazio.strada.avanza(this.config.campo.perPasso);
    if (!this.sola) { if (this.stato === 'gioco') for (const p of squadra) p.cervello?.avanza(dt); missione.muovi(dt); } // la barella va prima di chi la tiene
    for (const p of squadra) if (p.stato !== 'morto' || this.sola) p.filo && !p.tiene ? p.filo.muovi(dt) : p.giocatore.avanza(dt, p); // un amico in rete si muove da sé: qui si copia dov'è
    if (this.stato === 'gioco') { for (const p of squadra) if (p.stato !== 'morto') { p.sanguina(dt); if (!p.filo) p.armi.avanza(dt); } this.interazioni.avanza(dt); missione.avanza(dt); }
    this.branco.avanza(dt);
    for (const p of squadra) p.dimentica();
  }

  // Dove vogliono arrivare gli zombie: [x, z, svantaggio in metri].
  arrivi() {
    if (this.sola) { const g = this.giocatore; return [[g.x, g.z, 0]]; }
    const b = this.missione.esposta, l = this.squadra.filter(p => p.stato !== 'morto').map(({ giocatore: g, stato }) => [g.x, g.z, stato === 'vivo' ? 0 : 1.5]); if (b) l.push([b.x, b.z, 1]); return l.length ? l : [[this.giocatore.x, this.giocatore.z, 0]];
  }

  // ---- disegno: tra il passo prima e quello dopo ----
  riprendi() {
    for (const p of this.squadra) p.riprendi(); if (!this.sola) this.missione.riprendi();
    for (const z of this.zombie) { const v = z.vero; z.x = v.x; z.y = v.y; z.z = v.z; z.giro = v.giro; }
  }

  mostra(u) {
    for (const p of this.squadra) p.mostra(u); if (!this.sola) this.missione.mostra(u);
    for (const z of this.zombie) {
      const v = z.vero, p = z.prima; v.x = z.x; v.y = z.y; v.z = z.z; v.giro = z.giro;
      let d = v.giro - p.giro; if (d > Math.PI) d -= GIRO; else if (d < -Math.PI) d += GIRO;
      z.x = p.x + (v.x - p.x) * u; z.y = p.y + (v.y - p.y) * u; z.z = p.z + (v.z - p.z) * u; z.giro = p.giro + d * u;
    }
  }

  // Mette chi gioca in un punto (prove e laboratorio).
  sposta(x, z, yaw = this.comandi.yaw) { this.comandi.yaw = yaw; this.io.metti(x, z); this.spazio.campoDa(this.arrivi(), true); }

  // ---- punti, colpi, morte ----
  punti(delta, motivo, p = null) { this.giocatore.punti += delta; if (delta > 0) this.guadagnati += delta; this.eventi.invia('punti', { delta, motivo, p }); }

  // Un colpo a segno su uno zombie. `chi`: la persona che l'ha dato (nessuno, se è la barella).
  colpisci(z, { zona, osso, p, d, danno, forza, arma, altri }, chi = this.io) {
    if (z.stato === 'cade' || z.stato === 'via') return;
    const { eventi, branco, config: { punti } } = this, difesa = z.tipo ? this.config.rosso.speciali[z.tipo]?.difesa : null; let parato = false;
    if (difesa && difesa[zona] != null) { danno *= difesa[zona]; forza *= difesa[zona]; parato = true; }
    z.vita -= danno; const morto = z.vita <= 0;
    eventi.invia('colpito', { id: z.id, zona, osso, p, d, danno, morto, arma, forza, altri, parato, ...(this.sola ? null : { chi: chi?.id }) });
    if (!morto) { if (this.sola) this.punti(punti.colpo, 'colpo', p); branco.reagisce(z, { zona, danno, forza, d }); return; }
    const motivo = arma === 'coltello' ? 'coltello' : zona === 'testa' ? 'testa' : 'uccisione', g = chi?.giocatore;
    if (g) { g.uccisioni++; if (zona === 'testa') g.teste++; }
    if (this.sola) this.punti(punti[motivo], motivo, p); else this.missione.ucciso(z, chi); branco.muore(z); eventi.invia('zombie_morto', { id: z.id, zona, osso, p, d, forza, arma, tipo: z.tipo, ...(this.sola ? null : { chi: chi?.id }) });
  }

  // Chi gioca prende un colpo da `da` = [x, z].
  ferisci(danno, da) { this.io.ferisci(danno, da); }

  // Una persona è arrivata a zero: da soli, nelle ondate, è finita; in «Codice rosso» va a terra e aspetta aiuto.
  cade(p) {
    if (!this.sola) { this.missione.cadute++; p.crolla(); return; }
    const g = p.giocatore; this.stato = 'morto'; p.prossima = null; g.corre = false;
    this.eventi.invia('morto', { ondata: this.ondata, uccisioni: g.uccisioni, teste: g.teste, punti: this.guadagnati, tempo: this.tempo });
  }

  accendi() { this.corrente = true; this.eventi.invia('corrente'); }
  apri(id) { const p = this.porte[id]; if (p.aperta) return; p.aperta = true; this.eventi.invia('porta', { id }); this.raggiungibili(); }

  // Le stanze a cui si arriva da dove siete: solo le loro aperture fanno entrare zombie.
  raggiungibili() {
    const { mappa } = this, viste = new Set(); for (const { stato, giocatore: g } of this.squadra) if (stato !== 'morto') viste.add(this.spazio.stanza(g.x, g.z));
    for (let prima = 0; prima !== viste.size;) {
      prima = viste.size;
      for (const a of mappa.aperture) if (a.tipo === 'varco' || this.porte[a.id]?.aperta) { const [q, w] = a.tra; if (viste.has(q)) viste.add(w); else if (viste.has(w)) viste.add(q); }
    }
    for (const id in this.entrate) this.entrate[id].attiva = viste.has(this.entrate[id].stanza) && !this.mappa.chiuse?.includes(id);
    this.stanzeAperte = viste;
  }
}
