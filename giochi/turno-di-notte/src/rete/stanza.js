// La stanza: come le pagine aperte in questo momento si trovano e si parlano. Sotto c'è il canale «room» della pagina: qui stanno le squadre, i posti e i messaggi; le regole del gioco non ne sanno niente.
//   const s = new Stanza(await claude.use('room'), { nome, regge });  s.al = { cambio, via, perso }
//   s.squadre: chi ospita adesso · s.crea(posti) · s.entra(id) · s.esci() · a ogni fotogramma s.passo()
//   quando si comincia (chi ospita decide, chi entra lo sa da al.via): const P = s.nuova(base);  poi attorno a P.aggiorna: s.prima() e s.dopo()
// Niente resta scritto da nessuna parte: ogni pagina tiene aggiornato il suo stato e gli altri leggono l'ultimo. Quello che arriva è roba d'altri: si controlla e non diventa mai codice.
import { Partita } from '../logica/partita.js';
import { CONFIG } from '../logica/config.js';
import { nomePulito } from './codice.js';
import { giroDi } from './foto.js';
import { Ospite } from './ospite.js';
import { Specchio } from './specchio.js';

const VERSIONE = 1, USCITO = 12, MUTO = 45, SENZA_POSTO = 6;      // secondi: chi ospita è sparito; c'è ma tace (pagina in secondo piano); mi ha dato via il posto
export const ATTESA = 0, GIOCO = 1, FINE = 2;
const SEGNI = 'abcdefghijkmnpqrstuvwxyz23456789', SIGLA = /^[a-z0-9]{6,12}$/, intero = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : a);
export const sigla = (n, caso = Math.random) => Array.from({ length: n }, () => SEGNI[Math.floor(caso() * SEGNI.length)]).join('');
const nulla = () => {};

export class Stanza {
  constructor(room, { nome, regge = 24, chiave = null, orologio = () => performance.now() / 1000, caso = Math.random } = {}) {
    Object.assign(this, { room, nome: nomePulito(nome), regge, orologio, caso, chiave: SIGLA.test(chiave ?? '') ? chiave : sigla(10, caso), al: { cambio: nulla, via: nulla, perso: nulla }, ruolo: null, id: null, canale: null, posti: 3, fase: ATTESA, giro: 0, sala: [], elenco: [], posto: -1, capo: null, di: '', gioco: null, ospite: null, prossimo: 0, chiusa: false });
    this.lascia = [room.onPeers(() => this.al.cambio(), () => this.cade()), room.onConnection(() => this.al.cambio(), nulla)];
  }
  cade() { if (this.chiusa) return; this.chiusa = true; const era = this.ruolo, di = this.di; this.sgombra(); this.al.perso(era === 'amico' ? 'linea' : null, di); this.al.cambio(); }
  get collegata() { return !this.chiusa && this.room.connected(); }
  chiama(nome) { this.nome = nomePulito(nome); if (this.presente) this.annuncia(true); }

  // ---- chi c'è ----
  altri() { return this.chiusa ? [] : this.room.peers().filter(p => !p.sameTab && p.kind === 'viewer'); }
  // le squadre aperte adesso: prima quelle che aspettano di cominciare
  get squadre() {
    return this.altri().map(p => { const s = p.presence?.sq; return s && SIGLA.test(s.id ?? '') ? { id: s.id, capo: p.peer, di: nomePulito(p.presence.n), posti: intero(s.p, 2, 4), liberi: intero(s.l, 0, 3), fase: intero(s.f, 0, 2), chiamata: intero(s.c, 0, 999) } : null; }).filter(Boolean).sort((a, b) => (a.liberi ? a.fase : 9) - (b.liberi ? b.fase : 9) || (a.id < b.id ? -1 : 1));
  }
  get attorno() { return this.altri().filter(p => !p.presence?.sq && typeof p.presence?.n === 'string').map(p => nomePulito(p.presence.n)).slice(0, 8); } // chi ha aperto questa pagina e cerca compagnia
  saluta() { this.presente = true; this.annuncia(true); }

  annuncia(subito = false) {
    if (this.chiusa) return; const o = this.ospite, sq = this.ruolo === 'capo' ? { id: this.id, p: this.posti, l: o ? o.liberi : this.posti - 1 - this.sala.length, f: this.fase, c: this.gioco?.missione.numero ?? 0 } : null, s = JSON.stringify([this.nome, sq]); if (!subito && s === this.annunciato) return; this.annunciato = s; this.room.presence({ n: this.nome, sq }).catch(nulla);
  }

  // ---- la stanza di una squadra ----
  async apri(ascolta) {
    const { id } = this; for (let volta = 0; volta < 5; volta++) {
      try { const c = await this.room.join(`sq-${id}`); if (this.id !== id) { c.leave().catch(nulla); return; } this.canale = c; c.onPeers(({ peers }) => { if (this.canale === c) ascolta(peers); }, () => { if (this.canale === c && !this.chiusa) this.apri(ascolta); }); this.presentati(); return; } catch { if (this.chiusa) return; await new Promise(ok => setTimeout(ok, 700 * 2 ** volta)); if (this.id !== id) return; }
    }
    const di = this.di, amico = this.ruolo === 'amico'; if (this.gioco && !amico) return; this.sgombra(); this.annuncia(true); this.al.perso('linea', di); this.al.cambio(); // chi ospita, a turno iniziato, va avanti coi colleghi
  }
  presentati() { if (this.ruolo === 'capo') { this.detto = null; this.racconta(); } else this.canale.presence({ v: VERSIONE, k: this.chiave, n: this.nome, r: this.regge }).catch(nulla); }
  sgombra() { this.ospite?.chiudi(); const c = this.canale; Object.assign(this, { canale: null, ruolo: null, id: null, sala: [], elenco: [], posto: -1, capo: null, di: '', ospite: null, gioco: null, fase: ATTESA, foto: null, assente: null, sfrattato: null, detto: null, chiesto: false }); c?.leave().catch(nulla); }
  esci() { if (!this.ruolo) return; this.sgombra(); this.annuncia(true); this.al.cambio(); }

  // ---- chi ospita ----
  crea(posti = this.posti) { this.esci(); Object.assign(this, { ruolo: 'capo', id: sigla(8, this.caso), posti: intero(posti, 2, 4), fase: ATTESA, versione: 0 }); this.presente = true; this.annuncia(true); this.al.cambio(); return this.apri(l => this.riceve(l)); }
  quanti(n) { if (this.ruolo !== 'capo' || this.ospite) return; this.posti = intero(n, Math.max(2, this.sala.length + 1), 4); this.racconta(); this.annuncia(); this.al.cambio(); }

  // La squadra com'è adesso: in sala d'attesa i posti si riempiono in ordine, durante il turno lo sa la partita.
  chi() { const o = this.ospite; if (o) return o.elenco(); return CONFIG.rosso.squadra.slice(0, this.posti).map((q, i) => (!i ? { n: this.nome, t: 'o' } : this.sala[i - 1] ? { n: this.sala[i - 1].n, t: 'r', k: this.sala[i - 1].k } : { n: q.nome, t: 'c' })); }
  racconta(piu = {}) {
    const chi = this.elenco = this.chi(), s = JSON.stringify([chi, this.fase, this.giro, this.posti]); if (s !== this.detto) { this.detto = s; this.versione++; Object.assign(piu, { v: VERSIONE, o: 1, st: this.fase, g: this.giro, q: this.posti, c: this.versione, chi }); } if (Object.keys(piu).length) this.canale?.presence(piu).catch(() => { this.rifiuti = (this.rifiuti ?? 0) + 1; this.detto = null; });
  }

  // Chi si affaccia nella stanza prende un posto; chi gioca manda dov'è e cosa fa.
  riceve(peers) {
    if (this.ruolo !== 'capo') return; const ci = new Set(), { ospite: o } = this; let cambia = false;
    for (const p of peers) {
      const d = p.presence; if (p.sameTab || p.kind !== 'viewer' || d?.v !== VERSIONE || d.o || !SIGLA.test(d.k ?? '')) continue; let a = this.sala.find(q => q.k === d.k);
      if (a && a.peer !== p.peer) { if (peers.some(q => q.peer === a.peer) && !(a.by && a.by === p.by)) continue; a.peer = p.peer; a.by = p.by; } // la stessa chiave da un'altra pagina vale solo se la prima non c'è più, o se è la stessa persona
      if (!a) { if (o ? !o.liberi && !o.fili.some(f => f?.chiave === d.k) : this.sala.length >= this.posti - 1) continue; a = { k: d.k, n: nomePulito(d.n), r: intero(d.r, 8, 24), peer: p.peer, by: p.by, posto: -1, p: null }; this.sala.push(a); cambia = true; if (o) a.posto = o.entra(a.k, a.n, { regge: a.r }); }
      ci.add(a); if (!o || typeof d.p !== 'string' || d.p === a.p) continue; a.p = d.p; if (o.fili[a.posto]?.chiave !== a.k) a.posto = o.entra(a.k, a.n, { regge: a.r }); if (a.posto > 0) o.riceve(a.posto, d.p); // era rimasto zitto a lungo e il posto era tornato libero: lo riprende
    }
    for (const a of [...this.sala]) if (!ci.has(a)) { this.sala.splice(this.sala.indexOf(a), 1); if (o && o.fili[a.posto]?.chiave === a.k) o.esce(a.posto); cambia = true; }
    if (cambia) { if (!o) this.racconta(); this.annuncia(); this.al.cambio(); }
  }

  // ---- chi entra ----
  entra(id) {
    const s = this.squadre.find(q => q.id === id); if (!s) return; this.esci(); Object.assign(this, { ruolo: 'amico', id, capo: s.capo, di: s.di, posti: s.posti, fase: s.fase, detta: -1 }); this.presente = true; this.annuncia(true); this.al.cambio(); return this.apri(l => this.ascolta(l));
  }
  ascolta(peers) {
    const d = peers.find(p => p.peer === this.capo)?.presence; if (this.ruolo !== 'amico' || d?.v !== VERSIONE || d.o !== 1) return; let cambia = false; if (d !== this.ultima) { this.ultima = d; this.sentito = this.orologio(); }
    if (d.c !== this.detta) { const l = leggiElenco(d.chi); if (!l) return; cambia = true; Object.assign(this, { detta: d.c, elenco: l, posto: l.findIndex(q => q.k === this.chiave), posti: l.length, fase: intero(d.st, 0, 2), giro: intero(d.g, 0, 84) }); }
    const S = this.gioco, f = typeof d.f === 'string' && d.f ? d.f : null; if (f) this.foto = f;
    if (f && this.fase !== ATTESA && this.posto > 0) { let g = -1; try { g = giroDi(f); } catch { /* rovinata: si aspetta la prossima */ } if (S && S.giro === g && S.posto === this.posto && S.squadra.length === this.elenco.length) { if (cambia) S.aggiornaElenco(this.elenco); S.riceve(f); } else if (this.fase === GIOCO && g === this.giro && this.chiesto !== g) { this.chiesto = g; this.al.via(); } }
    if (cambia) this.al.cambio();
  }

  // ---- la partita ----
  // base: mappa, arredi, config, rotaie, seme. Chi ospita fa la partita vera, chi entra una copia che la segue.
  nuova(base) {
    if (this.ruolo === 'capo') {
      this.ospite?.chiudi(); this.giro = this.giro % 84 + 1; const { squadra } = base.config.rosso, P = new Partita({ ...base, modo: 'rosso', squadra: squadra.slice(0, this.posti).map((q, i) => { const a = i ? this.sala[i - 1] : null; return a ? { ...q, nome: a.n, armi: [] } : q; }) }), o = new Ospite(P, { nome: this.nome, orologio: this.orologio, giro: this.giro, loro: squadra.map(q => q.nome) });
      for (const a of this.sala) { a.p = null; a.posto = o.entra(a.k, a.n, { regge: a.r }); } this.ospite = o; this.fase = GIOCO; this.annuncia(); return this.gioco = P;
    }
    this.chiesto = false; return this.gioco = new Specchio({ ...base, elenco: this.elenco, posto: this.posto, testo: this.foto, giro: giroDi(this.foto), orologio: this.orologio });
  }
  prima() { this.ospite?.prima(); }
  dopo() {
    if (this.ruolo === 'amico') { const p = this.gioco?.manda(); if (p) this.canale?.presence({ p }).catch(nulla); return; }
    const f = this.ospite?.manda(); if (f) { this.muta = false; this.racconta({ f }); } else if (!this.muta && this.ospite && !this.ospite.fili.some(Boolean)) { this.muta = true; this.racconta({ f: null }); } // rimasto solo coi colleghi: non c'è nessuno a cui raccontare
  }
  finito() { if (this.ruolo === 'capo') { this.fase = FINE; this.racconta(); this.annuncia(); } }
  // chi ospita torna in sala d'attesa con la stessa gente
  inSala() { if (this.ruolo !== 'capo') { this.gioco = null; return; } this.ospite?.chiudi(); this.ospite = this.gioco = null; this.fase = ATTESA; this.racconta({ f: null }); this.annuncia(); this.al.cambio(); }
  get attesa() { return this.ruolo === 'amico' && this.gioco ? Math.min(this.gioco.silenzio, this.orologio() - (this.sveglio ?? 0)) : 0; } // da quanti secondi chi ospita non si fa sentire

  // ---- ogni tanto ----
  passo() {
    const ora = this.orologio(); if (ora - (this.ultimo ?? ora) > 1.5) { this.sveglio = ora; this.assente = this.sfrattato = null; } this.ultimo = ora; /* la pagina dormiva: il silenzio era il mio */ if (this.chiusa || ora < this.prossimo) return; this.prossimo = ora + 0.4; if (this.ruolo === 'capo') this.annuncia(); if (this.ruolo !== 'amico') return;
    const c = this.room.peers().find(p => p.peer === this.capo), giu = !this.room.connected(), S = this.gioco; if (c && !giu && c.presence?.sq?.id !== this.id) return this.perde('sciolta');
    if (!c || giu) { this.assente ??= ora; if (ora - this.assente > (giu ? MUTO : USCITO)) return this.perde(giu ? 'linea' : 'uscito'); } else this.assente = null; if (S?.stato === 'gioco' && this.attesa > MUTO) return this.perde('uscito');
    if (S?.stato === 'gioco' && this.posto < 0 && ora - this.sentito < 1.5) { this.sfrattato ??= ora; if (ora - this.sfrattato > SENZA_POSTO) this.perde('posto'); } else this.sfrattato = null;
  }
  perde(motivo) { const { di } = this; this.esci(); this.al.perso(motivo, di); }
}

// L'elenco che manda chi ospita: da due a quattro persone, e niente che non sia quello che ci aspettiamo.
export function leggiElenco(l) {
  if (!Array.isArray(l) || l.length < 2 || l.length > 4) return null; const testo = (v, n) => (typeof v === 'string' && v.length <= n ? v : undefined);
  return l.map(q => ({ n: nomePulito(q?.n), t: q?.t === 'o' || q?.t === 'r' ? q.t : 'c', c: testo(q?.c, 20), k: SIGLA.test(q?.k ?? '') ? q.k : undefined, i: intero(q?.i, 0, 84), b: testo(q?.b, 400), d: intero(q?.d, 0, 1e9) }));
}
