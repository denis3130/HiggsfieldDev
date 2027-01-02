// La classifica di «Codice rosso»: il turno migliore di ognuno da solo e di ogni squadra, nell'archivio comune della pagina («db»).
// Nell'archivio scrive solo chi ne ha il permesso. Gli altri tengono il risultato in tasca e lo mostrano sul canale comune («room»): lo scrive la prima pagina che può.
import { nomePulito } from './codice.js';

export const IN_VISTA = 10;
const RESTANO = 40, TASCA = 4, RIPROVA = 20, fra = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : -1);

// Una sigla corta, uguale dappertutto per la stessa gente: nei nomi dei documenti non finisce niente di leggibile.
export function sigla(persone) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of [...persone].sort().join('|')) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const chiave = r => `${r.p === 1 ? 's' : 'q'}_${sigla(r.g.map(x => x.u))}`;
// più pazienti salvati; a pari merito, più zombie abbattuti
export const meglio = (a, b) => !b || a.v > b.v || (a.v === b.v && a.a > b.a);
const nomeDi = (r, u) => r.g.find(x => x.u === u)?.n, altroNome = (a, b, u) => !!b && a.v === b.v && a.a === b.a && !!nomeDi(a, u) && nomeDi(a, u) !== nomeDi(b, u); // ognuno cambia solo il suo

// Quello che arriva da fuori vale solo se ha la forma giusta: v salvati, a abbattuti, p posti, g gente [{ n nome, u chi }], q quando.
export function leggi(d) {
  const v = fra(d?.v, 999), a = fra(d?.a, 99999), p = fra(d?.p, 4), g = Array.isArray(d?.g) ? d.g.slice(0, 5).map(x => ({ n: nomePulito(x?.n), u: typeof x?.u === 'string' ? x.u.slice(0, 80) : '' })) : [];
  return v > 0 && a >= 0 && p > 0 && g.length > 0 && g.length <= p && g.every(x => x.u) ? { v, a, p, g, q: Number.isFinite(d.q) ? d.q : 0 } : null;
}

export class Classifica {
  // io: chi sono · puo: posso scrivere? (null = si prova e si vede) · tasca: i risultati rimasti dall'altra volta
  constructor({ db, room = null, io, puo = null, tasca = [], orologio = () => performance.now() / 1000, adesso = Date.now }) {
    Object.assign(this, { db, room, io, puo, orologio, adesso, righe: new Map(), tasca: new Map(), pronta: false, rotta: false, scrive: false, riprova: 0, prossimo: 0, detto: 'null', al: { cambio() {}, tasca() {} } });
    for (const x of Array.isArray(tasca) ? tasca : []) { const r = leggi(x); if (r) this.tasca.set(chiave(r), r); }
  }
  apri() {
    this.turni = this.db.collection('turni');
    this.smetti = this.turni.onSnapshot(s => {
      this.righe = new Map(); for (const d of s.docs) { const r = leggi(d.data()); if (r) this.righe.set(d.id, r); } const { fromCache, hasPendingWrites } = s.metadata ?? {};
      if (!fromCache && !hasPendingWrites) { this.pronta = true; for (const [k, r] of this.tasca) if (!this.serve(k, r)) this.tasca.delete(k); this.salva(); } this.al.cambio();
    }, () => { this.rotta = true; this.al.cambio(); }); return this;
  }
  // chi: chi porta questo risultato
  serve(k, r, chi = this.io) { const c = this.righe.get(k); return meglio(r, c) || altroNome(r, c, chi); }
  salva() { this.al.tasca([...this.tasca.values()]); }

  // ---- leggere ----
  lista(solo) { const m = new Map(this.righe); for (const [k, r] of this.tasca) if (this.serve(k, r)) m.set(k, r); return [...m].filter(([, r]) => (r.p === 1) === solo).map(([k, r]) => ({ k, ...r, mia: r.g.some(x => x.u === this.io) })).sort((x, y) => y.v - x.v || y.a - x.a || x.q - y.q); }
  posto(k, solo) { return this.lista(solo).findIndex(r => r.k === k) + 1; }

  // ---- scrivere ----
  // Un turno finito. Torna il posto che si è guadagnato, 0 se c'era già di meglio.
  registra(t) {
    const r = leggi({ ...t, q: this.adesso() }); if (!r) return 0; const k = chiave(r); if (!meglio(r, this.righe.get(k)) || !meglio(r, this.tasca.get(k))) return 0;
    this.tasca.set(k, r); while (this.tasca.size > TASCA) { const [peggio] = [...this.tasca].sort(([, x], [, y]) => x.v - y.v || x.a - y.a)[0]; this.tasca.delete(peggio); } this.salva(); this.prossimo = 0; this.al.cambio(); return this.posto(k, r.p === 1);
  }
  // ho cambiato nome: anche sui turni già in classifica
  rinomina(nome) { const n = nomePulito(nome, ''); if (!n) return; for (const [k, r] of this.righe) if (!this.tasca.has(k) && r.g.some(x => x.u === this.io && x.n !== n)) this.tasca.set(k, { ...r, g: r.g.map(x => (x.u === this.io ? { ...x, n } : x)) }); for (const r of this.tasca.values()) for (const x of r.g) if (x.u === this.io) x.n = n; while (this.tasca.size > TASCA) this.tasca.delete(this.tasca.keys().next().value); this.salva(); this.prossimo = 0; this.al.cambio(); }

  // da chiamare spesso: ogni mezzo secondo guarda se c'è qualcosa da scrivere o da mostrare agli altri
  passo() {
    const ora = this.orologio(); if (ora < this.prossimo) return; this.prossimo = ora + 0.5;
    const mie = this.puo === true ? null : [...this.tasca].filter(([k, r]) => this.serve(k, r)).map(([, r]) => r), s = JSON.stringify(mie?.length && this.puo === false ? mie : null); if (this.room && s !== this.detto) { this.detto = s; this.room.presence({ r: JSON.parse(s) }).catch(() => { this.detto = '?'; }); }
    if (this.puo === false || !this.pronta || this.rotta || this.scrive || ora < this.riprova) return;
    for (const [k, r] of this.tasca) if (this.serve(k, r)) return this.scrivi(k, r); for (const [k, r, chi] of this.altrui()) if (this.serve(k, r, chi)) return this.scrivi(k, r, chi); if (this.puo) this.pota();
  }
  // i risultati che gli altri mostrano: ognuno può portare solo turni in cui c'era anche lui
  altrui() { const l = []; for (const p of this.room?.peers() ?? []) { const m = p.presence?.r; if (p.sameTab || !Array.isArray(m)) continue; for (const x of m.slice(0, TASCA)) { const r = leggi(x), chi = r?.g.find(y => (p.by ? y.u === p.by : y.u.startsWith('x')))?.u; if (chi) l.push([chiave(r), r, chi]); } } return l; }
  async scrivi(k, r, chi = this.io) {
    const c = this.righe.get(k); if (altroNome(r, c, chi)) r = { ...c, g: c.g.map(x => (x.u === chi ? { ...x, n: nomeDi(r, chi) } : x)) };
    this.scrive = true; try { await this.turni.doc(k).set({ v: r.v, a: r.a, p: r.p, g: r.g.map(x => ({ n: x.n, u: x.u })), q: Math.min(r.q || this.adesso(), this.adesso()) }); this.puo = true; } catch (e) { if (e?.code === 'invalid_argument' && !this.puo) this.puo = false; else this.riprova = this.orologio() + RIPROVA; } this.scrive = false;
  }
  // l'archivio non cresce all'infinito: restano i quaranta turni migliori per parte
  pota() { for (const solo of [true, false]) { const x = this.lista(solo).slice(RESTANO).find(r => this.righe.has(r.k)); if (x) { this.scrive = true; this.turni.doc(x.k).delete().catch(() => { this.riprova = this.orologio() + RIPROVA; }).finally(() => { this.scrive = false; }); return; } } }
}
