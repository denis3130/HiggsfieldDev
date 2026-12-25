// La partita: livello, punti, zaino, abilita', missioni e quello che il Sistema conta di nascosto. Qui niente grafica: chi vuole sapere cosa succede si iscrive con su().
import { REGOLE as R, espPer } from './regole.js';
import { ABILITA, ARMI, POTENZIA, MISSIONI, GIORNALIERA, TITOLI, MATERIALI, MOSTRI } from './dati.js';

const CHIAVE = 'niumon-sistema-1';
const nuova = () => ({
  v: R.versione, livello: 1, esp: 0, punti: 0, rango: 'E', stat: { ...R.iniziali }, titolo: 'nessuno', titoli: ['nessuno'],
  armi: { filo: 0 }, arma: 'filo', zaino: { pozione: 2 }, abilita: ['affondo'], barra: ['affondo', null, null, null],
  conti: {}, missione: 'occhi', fatte: [], passi: {}, giornaliera: { giorno: 0, passi: {}, finita: false }, segrete: {},
  varchi: null, chiusi: 0, sveglio: false, niumon: [], compagno: null, visti: {}, tempo: 0, ora: 16.4, x: -3.2, z: 79, giro: 0.32,
  opz: { musica: 0.7, effetti: 0.9, sens: 1, invertiY: false, qualita: 'auto', scossa: true },
});

export class Stato {
  constructor() { this._a = {}; this.p = nuova(); this.salvata = false; this.leggi(); }

  // --- chi ascolta: su('livello', f). Eventi: livello, esp, punti, abilita, oggetto, missione, passo, missioneFatta, giornaliera, titolo, rango, arma, niumon, barra
  su(nome, f) { (this._a[nome] ||= []).push(f); return this; }
  di(nome, x) { for (const f of this._a[nome] || []) f(x); }

  // --- numeri che contano in battaglia ---
  get arma() { return ARMI[this.p.arma]; }
  get potenza() { return this.p.armi[this.p.arma] || 0; }
  get titolo() { return TITOLI[this.p.titolo] || TITOLI.nessuno; }
  get vitaMax() { return Math.round(R.vita.base + R.vita.perPunto * (this.p.stat.vitalita - 5) + R.vita.perLivello * (this.p.livello - 1) + 60); }
  get energiaMax() { return Math.round(R.energia.base + R.energia.perPunto * this.p.stat.spirito); }
  get fiatoMax() { return Math.round((R.fiato.base + R.fiato.perPunto * this.p.stat.agilita) * (1 + (this.titolo.fiato || 0))); }
  get velAttacco() { return Math.min(R.velAttacco.massimo, 1 + R.velAttacco.perPunto * (this.p.stat.agilita - 5)) * this.arma.velocita; }
  get critico() { return R.critico.base + R.critico.perPunto * (this.p.stat.percezione - 5) + this.arma.critico + (this.titolo.critico || 0); }
  get forzaCritico() { return R.critico.forza + R.critico.perForza * (this.p.stat.percezione - 5) + (this.p.arma === 'vetro' ? 0.35 : 0); }
  get danno() { return this.arma.danno * (1 + POTENZIA.danno * this.potenza) * (1 + R.danno.perForza * (this.p.stat.forza - 5)) * (1 + R.danno.perLivello * (this.p.livello - 1)) * (1 + (this.titolo.danno || 0)); }
  get spirito() { return 1 + R.spirito.perPunto * (this.p.stat.spirito - 5); }
  get espServe() { return espPer(this.p.livello); }
  contro(id) { return 1 + (this.titolo.contro?.[id] || 0); }

  // --- crescere ---
  daiEsp(n) {
    const p = this.p; if (n <= 0 || p.livello >= R.livello.massimo) return 0; p.esp += Math.round(n); let su = 0;
    while (p.esp >= espPer(p.livello) && p.livello < R.livello.massimo) { p.esp -= espPer(p.livello); p.livello++; p.punti += R.livello.punti; su++; }
    this.di('esp', n); if (su) { this.di('livello', { livello: p.livello, su, punti: su * R.livello.punti }); this._esame(); } this.presto(); return su;
  }
  daiPunti(n) { this.p.punti += n; this.di('punti', n); this.presto(); }
  spendi(stat, n = 1) { const p = this.p; n = Math.min(n, p.punti); if (n < 1 || !(stat in p.stat)) return false; p.stat[stat] += n; p.punti -= n; this.di('punti', -n); this.presto(); return true; }
  // tra un esame e l'altro: una missione alla volta, e se e' gia' fatta senza saperlo si passa oltre
  _altre() {
    const p = this.p; if (p.missione || !p.fatte.includes('risposta')) return; for (const id of p.fatte.includes('esameD') ? ['lama', 'indue'] : []) { if (p.fatte.includes(id)) continue; if (id === 'lama' ? Object.keys(p.armi).length > 1 : p.niumon.length > 1) { p.fatte.push(id); continue; } this.apri(id); return; }
    this.apri('ancora');
  }
  _esame() { const p = this.p, m = { E: 'esameD', D: 'esameC' }[p.rango]; if (m && p.fatte.includes('risposta') && p.livello >= R.esame[p.rango] && !p.fatte.includes(m) && p.missione !== m && (!p.missione || MISSIONI[p.missione]?.ripete)) this.apri(m); }

  // --- zaino, armi ---
  quante(id) { return this.p.zaino[id] || 0; }
  dai(id, n = 1) { if (n <= 0 || !MATERIALI[id]) return; this.p.zaino[id] = this.quante(id) + n; this.di('oggetto', { id, n, nome: MATERIALI[id].nome, colore: MATERIALI[id].colore }); this.presto(); }
  togli(id, n = 1) { if (this.quante(id) < n) return false; this.p.zaino[id] -= n; return true; }
  // il bottino di un mostro: i numeri sotto l'uno sono probabilita'
  bottino(id, tanto = 1) { const o = []; for (const [k, q] of Object.entries(MOSTRI[id]?.premio || {})) { const v = q * tanto, n = Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); if (n) { this.dai(k, n); o.push([k, n]); } } return o; }
  costo(id) { const l = this.p.armi[id]; return l === undefined ? ARMI[id].costo : l >= POTENZIA.massimo ? null : { cristallo: POTENZIA.cristalli[l] }; }
  puoForgiare(id) { const c = this.costo(id); return !!c && Object.entries(c).every(([k, n]) => this.quante(k) >= n); }
  forgia(id) { if (!this.puoForgiare(id)) return false; for (const [k, n] of Object.entries(this.costo(id))) this.togli(k, n); this.p.armi[id] = (this.p.armi[id] ?? -1) + 1; if (this.p.armi[id] === 0) { this.p.arma = id; this.passo('forgia'); } this.di('arma', id); this.presto(); return true; }
  impugna(id) { if (this.p.armi[id] === undefined || this.p.arma === id) return false; this.p.arma = id; this.di('arma', id); this.presto(); return true; }

  // --- quello che il Sistema conta: da qui nascono abilita', titoli e passi delle missioni ---
  conta(cosa, n = 1) {
    const p = this.p; p.conti[cosa] = (p.conti[cosa] || 0) + n; const c = p.conti[cosa];
    for (const id in ABILITA) { const a = ABILITA[id]; if (a.nasce?.cosa === cosa && !p.abilita.includes(id) && c >= a.nasce.quante) this.impara(id); }
    for (const id in TITOLI) { const t = TITOLI[id]; if (t.conta?.cosa === cosa && !p.titoli.includes(id) && c >= t.conta.quante) { p.titoli.push(id); if (p.titolo === 'nessuno') p.titolo = id; this.di('titolo', id); } }
  }
  nascita(id) { const a = ABILITA[id]; return a.nasce ? Math.min(1, (this.p.conti[a.nasce.cosa] || 0) / a.nasce.quante) : 1; }
  impara(id) { const p = this.p; if (p.abilita.includes(id)) return; p.abilita.push(id); const i = p.barra.indexOf(null); if (i >= 0) p.barra[i] = id; this.di('abilita', id); this.presto(); }
  mettiInBarra(id, i) { const b = this.p.barra, j = b.indexOf(id); if (j >= 0) b[j] = b[i]; b[i] = id; this.di('barra', b); this.presto(); }

  // --- missioni ---
  apri(id) { const p = this.p; if (!MISSIONI[id] || p.fatte.includes(id)) return; p.missione = id; p.passi = {}; this.di('missione', { id, ...MISSIONI[id] }); this.presto(); }
  passo(cosa, n = 1) {
    const p = this.p, m = MISSIONI[p.missione]; if (m) { const f = m.fai.find((q) => q.id === cosa); if (f && (p.passi[cosa] || 0) < f.quante) { p.passi[cosa] = Math.min(f.quante, (p.passi[cosa] || 0) + n); this.di('passo', { missione: p.missione, cosa, ora: p.passi[cosa], quante: f.quante }); if (m.fai.every((q) => (p.passi[q.id] || 0) >= q.quante)) this._fatta(p.missione, m); } }
    const g = p.giornaliera, q = !g.finita && GIORNALIERA.fai.find((f) => f.id === cosa); if (q) { const a = g.passi[cosa] || 0; if (a < q.quante) { g.passi[cosa] = Math.min(q.quante, a + n); this.di('giornaliera', { cosa, ora: g.passi[cosa], quante: q.quante }); if (GIORNALIERA.fai.every((f) => (g.passi[f.id] || 0) >= f.quante)) { g.finita = true; g.premio = true; this.conta('giornaliere'); this.di('giornaliera', { finita: true }); this.presto(); } } }
  }
  _fatta(id, m) { const p = this.p; if (!m.ripete) p.fatte.push(id); p.missione = null; const d = m.premio || {}; if (d.rango) { p.rango = d.rango; this.di('rango', d.rango); } if (d.punti) this.daiPunti(d.punti); for (const k in d) if (MATERIALI[k]) this.dai(k, d[k]); this.di('missioneFatta', { id, ...m }); if (d.esp) this.daiEsp(d.esp); this._esame(); this._altre(); this.presto(); }
  premioGiornaliero(id) { const g = this.p.giornaliera; if (!g.premio) return null; g.premio = false; if (id === 'punti') this.daiPunti(3); else if (id === 'scatola') { const k = ['cristallo', 'vetro', 'basalto', 'porcellana', 'oro', 'pozione'], q = k[Math.floor(Math.random() * k.length)]; this.dai(q, q === 'cristallo' ? 4 : 2); return q; } this.presto(); return id; }
  // comincia un giorno nuovo: torna true se quello prima non era finito (allora tocca alla Zona di Penalita')
  nuovoGiorno() { const g = this.p.giornaliera, male = g.giorno > 0 && !g.finita; this.p.giornaliera = { giorno: g.giorno + 1, passi: {}, finita: false }; this.di('giornaliera', { nuova: true }); this.presto(); return male; }

  // --- i Niumon: mostri che hanno risposto ---
  rispostaProbabile(id, livello) { return Math.max(0.12, Math.min(0.95, R.richiamo.base + R.richiamo.perSpirito * (this.p.stat.spirito - 5) + R.richiamo.perLivello * (this.p.livello - livello) - (MOSTRI[id]?.boss ? 0.12 : 0))); }
  aggiungiNiumon(id, livello) {
    const p = this.p, c = this.compagno, era = p.niumon.findIndex((q) => q.id === id); let n; if (era >= 0) { n = p.niumon[era]; n.livello = Math.max(n.livello, livello) + 1; } else { n = { id, livello, nome: MOSTRI[id].nome, k: Date.now() % 1e9 }; p.niumon.push(n); }
    if (!c || MOSTRI[id].vita > MOSTRI[c.id].vita) p.compagno = p.niumon.indexOf(n); this.conta('richiami'); this.passo('richiamo'); if (this.schiera.length > 1) this.passo('schiera'); this.di('niumon', n); this.presto(); return n;
  }
  // chi cammina con te: quello scelto, poi i piu' forti, finche' il rango lo permette
  get quanti() { return R.niumon.insieme[this.p.rango] || 1; }
  get schiera() { const c = this.compagno, forza = (n) => MOSTRI[n.id].vita * (1 + 0.1 * n.livello); return c ? [c, ...this.p.niumon.filter((n) => n !== c).sort((a, b) => forza(b) - forza(a))].slice(0, this.quanti) : []; }
  get compagno() { return this.p.niumon[this.p.compagno] || null; }

  // --- salvataggio ---
  presto() { this.daSalvare = true; }
  leggi() { try { const j = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); if (j && j.v === R.versione) { const n = nuova(); this.p = { ...n, ...j, stat: { ...n.stat, ...j.stat }, opz: { ...n.opz, ...j.opz }, giornaliera: { ...n.giornaliera, ...j.giornaliera } }; this.salvata = true; } } catch { /* senza memoria si gioca lo stesso */ } }
  salva() { this.daSalvare = false; try { localStorage.setItem(CHIAVE, JSON.stringify(this.p)); this.salvata = true; return true; } catch { return false; } }
  daCapo() { const o = this.p.opz; this.p = nuova(); this.p.opz = o; try { localStorage.removeItem(CHIAVE); } catch { /* niente */ } this.salvata = false; }
}
