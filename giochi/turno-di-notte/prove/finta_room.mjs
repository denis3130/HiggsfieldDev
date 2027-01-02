// Un canale «room» finto, con le stesse chiamate e gli stessi limiti di quello vero: il tempo, i ritardi e le perdite li decide chi prova.
//   const c = new Canale({ ritardo, trema, perde, caso });  const room = c.pagina({ by });  c.t = …;  room.fotogramma() a ogni fotogramma di quella pagina;  room.muori() se la pagina si chiude di colpo
const rifiuta = (code, message = code) => Promise.reject(Object.assign(new Error(message), { code })), ghiaccio = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(ghiaccio); } return o; };
const MASSIMO = 4096, OGNI = 1 / 30, RIPETE = 3, peso = o => new TextEncoder().encode(JSON.stringify(o)).length;

export class Canale {
  constructor({ ritardo = 0.05, trema = 0.05, perde = 0, caso = Math.random } = {}) { Object.assign(this, { t: 0, ritardo, trema, perde, caso, pagine: [], rifiuti: [], massimo: 0 }); }
  pagina({ by = null, guest = false } = {}) { const p = new Pagina(this, by, guest); for (const q of this.pagine) q.mandata = -9; this.pagine.push(p); return p; } // a chi arriva gli altri si ripresentano
  tarda() { return this.ritardo + this.caso() ** 3 * this.trema; }
}

// Una stanza vista da una pagina: che cosa dico io, che cosa so degli altri.
class Vista {
  constructor(pagina, nome) { Object.assign(this, { pagina, nome, mia: {}, altri: new Map(), ascolta: new Set(), linea: new Set(), viva: true, mandata: -9, sporca: true, posta: [], foto: ghiaccio([]), cambiati: null, pronta: new Map() }); }
  presence(patch) {
    if (!this.viva) return rifiuta('invalid_argument', 'stanza lasciata'); const o = { ...this.mia, ...structuredClone(patch) }; for (const k in o) if (o[k] === null) delete o[k]; const n = peso(o); this.pagina.canale.massimo = Math.max(this.pagina.canale.massimo, n); if (n > MASSIMO) { this.pagina.canale.rifiuti.push([this.nome, n]); return rifiuta('invalid_argument', `presence ${n} byte`); } this.mia = ghiaccio(o); this.sporca = true; return Promise.resolve();
  }
  emit() { return rifiuta('not_permitted'); }
  on() { return () => {}; }
  peers() { return this.foto; }
  connected() { return this.pagina.su; }
  onPeers(fn, errore) { const a = { fn, errore, visti: new Map() }; this.ascolta.add(a); return () => this.ascolta.delete(a); }
  onConnection(fn) { const a = { fn, era: null }; this.linea.add(a); return () => this.linea.delete(a); }
  leave() { if (this.viva) { this.viva = false; this.ascolta.clear(); this.pagina.stanze.delete(this.nome); this.pagina.via(this.nome); } return Promise.resolve(); }
  get name() { return this.nome; }
  // la piattaforma chiude questa stanza: chi ascolta lo viene a sapere una volta
  rompi(code = 'upstream_error') { this.viva = false; this.pagina.stanze.delete(this.nome); this.pagina.via(this.nome); for (const a of this.ascolta) a.errore?.({ code, message: code }); this.ascolta.clear(); }

  manda(t) { // lo stato intero, al massimo trenta volte al secondo, e ogni tanto di nuovo
    if (!(this.sporca && t - this.mandata >= OGNI - 1e-9) && t - this.mandata < RIPETE) return; const { canale } = this.pagina, nuova = this.sporca; this.sporca = false; this.mandata = t; for (const q of canale.pagine) { const s = q !== this.pagina && q.viva && q.su ? q.stanze.get(this.nome) : null; if (!s || (nuova && canale.caso() < canale.perde)) continue; const u = s.pronta.get(this.pagina.peer) ?? 0, a = Math.max(u, t + canale.tarda()); s.pronta.set(this.pagina.peer, a); s.posta.push({ a, da: this.pagina, mia: this.mia }); }
  }
  arriva(t) {
    this.posta = this.posta.filter(m => { if (m.a > t) return true; const p = this.altri.get(m.da.peer); if (m.via) this.altri.delete(m.da.peer); else if (!p || p.presence !== m.mia) this.altri.set(m.da.peer, Object.freeze({ ...m.da.chi(this.pagina), presence: m.mia, updatedAt: t })); return false; });
    const io = this.io?.presence === this.mia ? this.io : (this.io = Object.freeze({ ...this.pagina.chi(this.pagina), presence: this.mia, updatedAt: t })), l = [io, ...this.altri.values()]; if (l.length !== this.foto.length || l.some((p, i) => p !== this.foto[i])) this.foto = Object.freeze(l);
    for (const a of [...this.ascolta]) { const joined = [], updated = [], left = []; for (const p of this.foto) { const q = a.visti.get(p.peer); if (!q) joined.push(p); else if (q !== p) updated.push(p); } for (const [k, q] of a.visti) if (!this.foto.some(p => p.peer === k)) left.push(q); if (!joined.length && !updated.length && !left.length) continue; a.visti = new Map(this.foto.map(p => [p.peer, p])); a.fn({ peers: this.foto, joined, updated, left }); }
    for (const a of this.linea) if (a.era !== this.pagina.su) { a.era = this.pagina.su; a.fn(a.era); }
  }
}

let conta = 0;
class Pagina extends Vista {
  constructor(canale, by, guest) { super(null, ''); this.pagina = this; Object.assign(this, { canale, by, guest, peer: `p${(++conta).toString(36).padStart(4, '0')}`, su: true, viva: true, stanze: new Map([['', this]]), join: this.join.bind(this) }); }
  chi(di) { return { peer: this.peer, by: this.by, isMe: this === di || (!!this.by && this.by === di.by), sameTab: this === di, kind: 'viewer', guest: this.guest }; }
  join(nome) { if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(nome)) return rifiuta('invalid_argument', nome); if (!this.su || this.guasta) return rifiuta('upstream_error'); let s = this.stanze.get(nome); if (!s) { s = new Vista(this, nome); this.stanze.set(nome, s); for (const q of this.canale.pagine) q.stanze.get(nome)?.mandaA(this); } return Promise.resolve(s); }
  via(nome) { for (const q of this.canale.pagine) q.stanze.get(nome)?.posta.push({ a: this.canale.t + this.canale.tarda(), da: this, via: true }); }
  fotogramma() { const t = this.canale.t; for (const s of [...this.stanze.values()]) { if (this.su) s.manda(t); s.arriva(t); } }
  muori() { this.viva = false; for (const n of this.stanze.keys()) for (const q of this.canale.pagine) q.stanze.get(n)?.posta.push({ a: this.canale.t + 3, da: this, via: true }); this.canale.pagine.splice(this.canale.pagine.indexOf(this), 1); this.stanze.clear(); }
}
Vista.prototype.mandaA = function (q) { if (q === this.pagina) return; this.mandata = -9; };
