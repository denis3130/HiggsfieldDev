// Chi ospita: la partita vera gira da lui. Gli amici prendono il posto dei colleghi del computer, anche a turno iniziato, e lo lasciano al computer quando se ne vanno.
//   const o = new Ospite(partita, { nome, orologio });  o.entra(chiave, nome) → posto;  o.riceve(posto, testo);  prima di partita.aggiorna: o.prima();  dopo: const testo = o.manda();
import { Collega } from '../logica/collega.js';
import { FERMO } from '../logica/persona.js';
import { nomePulito } from './codice.js';
import { Linea } from './linea.js';
import { spara } from './spari.js';
import { scatta, leggiAmico, fatto, borsa, Coda, intero, numero } from './foto.js';

export const CORPO_OSPITE = 'infermiera', RITMO = 1 / 15;         // come lo vedono gli altri; fotografie al secondo
const MUTO = 4, VIA = 40;                                         // secondi di silenzio: dopo i primi il suo posto lo tiene il computer, dopo gli altri è libero

// Il filo che muove la persona di un amico lontano.
class Filo {
  constructor(ospite, persona, { chiave, nome, regge, ingresso }) { Object.assign(this, { ospite, persona, chiave, nome, regge, ingresso, muto: true, visto: ospite.orologio(), sentito: 0, adesso: 0 }); this.sposta(0); }

  // Da qui in poi valgono solo i messaggi scritti dopo averlo saputo (così non torna dov'era).
  sposta(piu = 1) { this.ingresso = (this.ingresso + piu - 1) % 84 + 1; this.linea = new Linea(); this.ultimo = null; this.atti = 0; this.borsa = borsa(this.persona); this.dal = this.sentito = this.ospite.coda.ultimo; }

  // Un passo: dov'è adesso, indovinando il pezzetto di strada fatto da quando l'ha detto.
  muovi(dt) {
    const { persona: p, ultimo: u } = this, g = p.giocatore; p.armi.tStato += dt; g.respira(dt, p.eventi, p.stato === 'vivo'); if (!u) return;
    const t = Math.max(0, Math.min(0.2, this.adesso - u.t)), x = u.x + u.vx * t, z = u.z + u.vz * t, q = Math.hypot(x - g.x, z - g.z) > 2 ? 1 : 1 - Math.exp(-dt / 0.045);
    g.x += (x - g.x) * q; g.z += (z - g.z) * q; g.y += (u.y - g.y) * q; g.altezza += (u.altezza - g.altezza) * q; g.vx = u.vx; g.vz = u.vz; g.mira = u.mira; g.corre = u.corre; g.accucciato = u.accucciato; g.aTerra = u.aTerra;
  }

  comanda(d) {
    const { persona: p } = this, { armi: a, comandi: c } = p; this.ultimo = d; Object.assign(c, FERMO, { yaw: d.yaw, pitch: d.pitch });
    if (p.stato !== 'morto') Object.assign(c, { avanti: d.avanti, lato: d.lato, corri: d.corre, accuccia: d.accucciato, spara: d.spara, mira: d.prende, usa: d.usa });
    const i = a.portate.findIndex(q => q.id === d.arma); if (i >= 0) a.indice = i; for (const q of d.portate) { const m = a.portate.find(o => o.id === q.id); if (m) { m.colpi = q.colpi; m.riserva = q.riserva; } } // che armi ha lo decide chi ospita, quanti colpi gli restano lo sa lui
    if (a.stato !== d.mani || d.tMani < a.tStato - 0.25) a.tStato = d.tMani; a.stato = d.mani; a.fase = d.gesto; a.durata = d.durata;
  }
}

export class Ospite {
  constructor(partita, { nome = 'Amico', orologio = () => performance.now() / 1000, giro = 1, loro = null } = {}) { // loro: come si chiamano i colleghi del computer
    const ora = orologio(); Object.assign(this, { partita, nome: nomePulito(nome), orologio, giro: giro % 85, nato: ora, prossima: ora, conta: 0, fili: partita.squadra.map(() => null), loro: loro ?? partita.squadra.map(p => p.nome), posti: new Map(), ingressi: partita.squadra.map(() => 0), coda: new Coda() });
    partita.io.corpo ??= CORPO_OSPITE; this.via = partita.eventi.su('*', (d, nome) => this.registra(nome, d));
  }
  chiudi() { this.via(); this.fili.forEach((f, i) => { if (f) this.esce(i); }); }

  // ---- chi entra e chi esce ----
  get liberi() { return this.partita.squadra.filter((p, i) => i && !this.fili[i]).length; }
  get amici() { return this.fili.filter(f => f && !f.muto).length; }

  // `chiave`: un numero che resta lo stesso se ricarica la pagina, così ritrova il suo posto. Ritorna il posto, o -1 se la squadra è al completo.
  // Il computer continua a guidare la persona finché non arriva il suo primo messaggio. `regge`: quanti zombie vivi insieme sopporta il suo schermo.
  entra(chiave, nome, { regge = Infinity } = {}) {
    const { squadra } = this.partita; let i = this.fili.findIndex(f => f?.chiave === chiave); if (i < 0) { const suo = this.posti.get(chiave), libero = k => k > 0 && !this.fili[k]; i = libero(suo) ? suo : squadra.findIndex((p, k) => libero(k) && p.stato === 'vivo'); if (i < 0) i = squadra.findIndex((p, k) => libero(k)); } if (i < 0) return -1;
    if (this.fili[i] && !this.fili[i].muto) this.collega(i, false); const p = squadra[i], primo = !this.posti.has(chiave); this.posti.set(chiave, i); if (primo && p.stato !== 'vivo') { if (p.stato === 'morto') { const q = this.partita.mappa.partenze[i]; p.metti(q.x, q.z); } p.rialzati(1); } // chi arriva adesso arriva in piedi
    const f = this.fili[i] = new Filo(this, p, { chiave, nome: nomePulito(nome), regge: Math.max(8, +regge || 8), ingresso: this.ingressi[i] + 1 }); this.ingressi[i] = f.ingresso; return i;
  }

  // Il filo si attacca (la guida lui) o si stacca (la guida il computer).
  collega(i, si) {
    const { partita } = this, f = this.fili[i], p = partita.squadra[i], era = p.nome; f.muto = !si; p.lascia(); p.prossima = null; partita.interazioni.tieni.delete(p); Object.assign(p.comandi, FERMO, { yaw: p.comandi.yaw });
    if (si) { f.sposta(); this.ingressi[i] = f.ingresso; Object.assign(p, { tipo: 'remoto', nome: f.nome, filo: f, cervello: null, potenza: 1 }); } else { Object.assign(p, { tipo: 'collega', nome: this.loro[i], filo: null }); p.armi.cambiaStato('pronta'); p.cervello = new Collega(p); }
    partita.limite = Math.min(...this.fili.map(q => (q && !q.muto ? q.regge : Infinity))); partita.eventi.invia('squadra', { chi: i, nome: f.nome, altro: this.loro[i], era, entra: si });
  }
  esce(i) { const f = this.fili[i]; if (!f) return; if (!f.muto) this.collega(i, false); this.fili[i] = null; }

  // Chi c'è in squadra, per chi entra: nome, corpo, chi lo guida, e quello che ha in tasca il posto di un amico.
  elenco() { return this.partita.squadra.map((p, i) => { const f = this.fili[i], s = f && !f.muto; return { n: i ? p.nome : this.nome, c: p.corpo, t: s ? 'r' : i ? 'c' : 'o', ...(f ? { k: f.chiave, i: f.ingresso, b: f.borsa, d: f.dal } : null) }; }); }

  // ---- messaggi degli amici ----
  riceve(i, testo) {
    const f = this.fili[i]; if (!f || testo === f.testo) return false; f.testo = testo; let d; try { d = leggiAmico(testo); } catch { return false; } if (d.giro !== this.giro) return false; const ora = this.orologio(); f.visto = ora;
    if (f.muto) { this.collega(i, true); return true; } if (d.ingresso !== f.ingresso || !f.linea.arriva(d.t, null, ora)) return false;
    f.sentito = Math.max(f.sentito, intero(d.sentito, f.sentito)); f.adesso = f.linea.adesso(ora); f.comanda(d); const da = intero(d.da, f.atti + 1); d.fatti.forEach((a, k) => { if (da + k > f.atti) { f.atti = da + k; this.fa(f.persona, a); } }); return true;
  }

  // Quello che ha fatto un amico.
  fa(p, a) {
    const { partita } = this; if (partita.stato !== 'gioco' || p.stato === 'morto') return;
    if (a.t === 'S') spara(partita, p, a); else if (a.t === 'u') p.premuti.usa = true; else if (a.t === 'c') p.premuti.carta = a.i;
    else if (a.t === 'h') { const z = partita.zombie.find(q => numero(q) === a.n); if (z) p.colpisci(z, { zona: a.zona, osso: a.osso, p: partita.puntoDi?.(z.id, a.osso) ?? [z.x - a.d[0] * 0.12, a.h, z.z - a.d[2] * 0.12], d: a.d, danno: Math.min(a.danno, 5000), forza: a.forza, arma: a.arma, altri: [] }); }
  }

  // ---- a ogni fotogramma ----
  prima() {
    const ora = this.orologio(); this.fili.forEach((f, i) => { if (!f) return; f.adesso = f.linea.foto.length ? f.linea.adesso(ora) : 0; const s = ora - f.visto; if (s > VIA) this.esce(i); else if (s > MUTO && !f.muto) this.collega(i, false); });
  }

  // La fotografia da mandare, se è ora e se qualcuno guarda.
  manda() {
    const ora = this.orologio(); if (ora < this.prossima || !this.fili.some(Boolean)) return null; this.prossima = Math.max(ora - RITMO, this.prossima) + RITMO; this.conta++; let fino = this.coda.ultimo; for (const f of this.fili) if (f && !f.muto) fino = Math.min(fino, f.sentito); this.coda.sentiti(fino);
    return scatta(this.partita, { giro: this.giro, t: ora - this.nato, conta: this.conta, sentiti: this.fili.map(f => f?.atti ?? 0), fatti: this.coda.pronti });
  }

  // I fatti di un istante, che nella fotografia non si vedono.
  registra(nome, d) {
    if (!this.fili.some(f => f && !f.muto)) return; const suo = d?.chi != null && this.fili[d.chi], metti = (t, k = d) => this.coda.metti(fatto(t, k));
    switch (nome) {
      case 'sparo': metti('S'); break; case 'colpito': metti(d.morto ? 'K' : 'H'); break; case 'ferito': metti('F'); break; case 'urto': metti('U'); break; case 'paziente_colpito': metti('P'); break; case 'defibrillato': metti('D'); break; case 'speciale': metti('V'); break; case 'urlo': metti('L'); break;
      case 'carta': if (suo) metti('C'); break; case 'arma_presa': if (suo) metti('A'); break; case 'rifornito': if (suo && d.arma) metti('R'); break; 
    }
  }
}
