// La storia e il Sistema: il risveglio, il duello che insegna, i varchi nella valle, le missioni, il Richiamo, le cadute.
import { F } from '../motore/effetti.js';
import { REGOLE as R } from './regole.js';
import { MOSTRI, MISSIONI, GIORNALIERA, ABILITA, TITOLI, MATERIALI, VARCHI, BRANCHI, VOCE } from './dati.js';
import { V3, lim, mix, lisc, avv, caso, hex3 } from './combattente.js';
import { LuceVarco, Colonna, Fiamma, Faro } from './luci.js';
import { Regia } from './regia.js';
import { Varco } from './varco.js';
import { Compagno } from './niumon.js';

const PI = Math.PI, TASTO = { attacca: 'Clic', pesante: 'Clic destro', schiva: 'Spazio', para: 'Q', azione: 'E', aggancia: 'R', niumon: 'F', cura: 'C', menu: 'Tab' }, INIZIO = { x: -3.2, z: 79, giro: 0.32 };
// dove e come si vede la copertina: largo per gli schermi larghi, alto per il telefono dritto
const COPERTINA = { x: -3.2, z: 79, giro: 0.32, ora: 20.4, dietro: 5.5, lato: 0.5, chiave: [-0.95, 1.5, 0.75, '#59acff', 3.2, 4.2], nuca: [0.62, 1.75, -0.42, '#ffa466', 2.2, 7.5], sguardo: [0.3, 0.02],
  largo: { da: 0.55, a: 0.35, d0: 1.42, d1: 1.28, h0: 1.42, h1: 1.46, y0: 1.44, y1: 1.46, f0: 36, lato: -0.36 }, alto: { da: 0.45, a: 0.28, d0: 1.2, d1: 1.08, h0: 1.4, y0: 1.2, f0: 42, lato: -0.12 } };
const uno = (l) => l[Math.floor(Math.random() * l.length)];

export class Storia {
  constructor(G) {
    this.G = G; this.s = G.s; this.r = new Regia(G); this.varco = null; this.posti = []; this.fiamme = []; this.tut = null; this.coda = []; this.fare = null; this.buio = 0; this.tGr = 0; this.gruppi = BRANCHI.map((b) => ({ b, vivi: null, torna: 0 })); this.tVarchi = 3; this.saltabile = false; G.storia = this; this._ascolta();
  }
  tasto(n) { return this.G.in.tocco ? '' : TASTO[n]; }

  // --- la voce: finestre di lato mentre si gioca, finestre al centro quando c'e' da scegliere ---
  dice(o) { this.G.ui?.finestra(o); }
  chiedi(o) { const w = { fatto: !this.G.ui, id: o.bottoni?.[0]?.id }; this.G.ui?.finestra(o).then((id) => { w.fatto = true; w.id = id; }); return w; }
  // quello che non e' urgente aspetta che la lotta finisca
  annuncia(o) { if (o.tipo === 'livello') { const i = this.coda.findIndex((q) => q.tipo === 'livello'); if (i >= 0) { o.premio[0].n += this.coda[i].premio[0].n; this.coda.splice(i, 1); } } this.coda.push(o); } // due livelli insieme: una finestra sola
  _coda() { const G = this.G, u = G.ui; if (!this.coda.length) return; if (!u) { this.coda.length = 0; return; } if (G.filmato || G.inLotta || G.eroe.morto || u.occupata || u.mezzo || this.tut || this.fiamme.some((f) => f.boss && !f.fine) || this.varco?.stato === 'finito') return; const o = this.coda.shift(), w = this.chiedi(o); w.fatto || (this.attesa = w); void 0; if (o.dopo) this.r.gira((function* () { yield () => w.fatto; o.dopo(w.id); })()); }
  _ascolta() {
    const s = this.s, G = this.G; const premi = (d = {}) => Object.entries(d).filter(([k]) => k !== 'rango').map(([k, n]) => (MATERIALI[k] ? [k, n] : { nome: k === 'esp' ? 'Esperienza' : k === 'punti' ? (n === 1 ? 'Punto' : 'Punti') : k, n, colore: k === 'esp' ? '#7fd0ff' : '#ffd27a' })); this.premi = premi;
    s.su('livello', (x) => { const E = G.eroe; if (!E) return; E.vitaMax = s.vitaMax; E.vita = E.vitaMax; E.energia = s.energiaMax; E.fiato = s.fiatoMax; const p = V3().copy(E.pos); G.luci.push(new Colonna(G.motore.scenaT, [0.12, 0.5, 1.15], 1.5, 11, 1.1).metti(p)); G.fx.onda(p.x, p.z, { r0: 0.3, r1: 5.5, dur: 0.8, w: 0.5, c1: '#3aa0ff', c2: '#ffffff' }); G.fx.lampo(E.centro(V3()), '#5ab4ff', 9, 0.9, 1.5); for (let i = 0; i < 30; i++) { const a = caso(6.28), q = caso(0.2, 1.1); G.fx.metti({ x: p.x + Math.cos(a) * q, y: p.y + caso(0, 0.6), z: p.z + Math.sin(a) * q, vy: caso(1.2, 4), f: F.scintilla, c1: '#6ac0ff', c2: '#ffffff', da: 0.11, a: 0.02, vita: caso(0.6, 1.3), luce: 1 }); } E.lume = 1.6;
      if (G.inLotta && !G.filmato && this.varco?.stato !== 'boss' && this.varco?.stato !== 'finito') this.dice({ tipo: 'livello', lato: 'destra', titolo: 'Livello ' + x.livello, righe: [] }); else this.annuncia({ tipo: 'livello', titolo: 'Livello ' + x.livello, righe: [], premio: [{ nome: 'Punti', n: x.punti }], bottoni: [{ id: 'dai', testo: 'Dai i punti', primo: true }, { id: 'poi', testo: 'Dopo' }], dopo: (id) => { if (id === 'dai') G.ui?.menu('stato'); } }); });
    s.su('abilita', (id) => { const a = ABILITA[id]; this.annuncia({ tipo: 'abilita', id, sopra: 'Nuova abilità', titolo: a.nome, righe: [a.dice, a.indizio || ''].filter(Boolean), bottoni: [{ id: 'ok', testo: 'È mia', primo: true }] }); });
    s.su('titolo', (id) => this.annuncia({ tipo: 'ricompensa', sopra: 'Titolo ottenuto', titolo: TITOLI[id].nome, righe: [TITOLI[id].dice], attesa: 3.4 }));
    s.su('missione', (m) => { const d = this.primaMissione; this.primaMissione = null; if (m.id === 'occhi' || m.ripete) return; this.annuncia({ tipo: 'missione', sopra: m.tipo === 'esame' ? 'Esame' : 'Nuova missione', titolo: m.titolo, righe: [m.testo], elenco: m.fai.map((f) => ({ ...f, ora: 0 })), premio: premi(m.premio), bottoni: [{ id: 'si', testo: 'Accetta', primo: true }], dopo: () => { d?.(); this.missioneNuova(m.id); } }); });
    s.su('missioneFatta', (m) => m.ripete ? G.ui?.avviso({ testo: m.titolo + ': fatto', tipo: 'missione', colore: '#ffd27a' }) : this.annuncia({ tipo: 'ricompensa', sopra: 'Missione completata', titolo: m.titolo, righe: [], premio: premi(m.premio), bottoni: [{ id: 'ok', testo: 'Ritira', primo: true }], dopo: () => this.missioneChiusa(m.id) }));
    s.su('rango', (r) => this.annuncia({ tipo: 'ricompensa', sopra: 'Esame superato', titolo: 'Rango ' + r, righe: ['Il Sistema ha cambiato idea su di te.', ...(R.niumon.insieme[r] > 1 ? [`Adesso possono camminare con te ${['', 'un', 'due', 'tre', 'quattro'][R.niumon.insieme[r]]} Niumon insieme.`] : [])], bottoni: [{ id: 'ok', testo: 'Avanti', primo: true }] }));
    s.su('oggetto', (o) => { this.varco?.premi && (this.varco.premi[o.id] = (this.varco.premi[o.id] || 0) + o.n); G.ui?.avviso({ testo: o.nome, tipo: 'oggetto', colore: o.colore, n: o.n }); });
    s.su('esp', (n) => { if (this.varco) this.varco.esp += n; });
    s.su('arma', () => G.eroe?.cambiaArma()); s.su('compagno', () => this.chiama(true));
    s.su('giornaliera', (x) => { if (x.nuova && s.p.giornaliera.giorno > 0) this.annuncia({ tipo: 'missione', sopra: 'Missione del giorno', titolo: GIORNALIERA.titolo, righe: [GIORNALIERA.testo], elenco: GIORNALIERA.fai.map((f) => ({ ...f, ora: 0 })), bottoni: [{ id: 'ok', testo: 'Va bene', primo: true }] }); else if (x.finita) this.annuncia({ tipo: 'ricompensa', sopra: 'Missione del giorno completata', titolo: GIORNALIERA.titolo, righe: ['Scegli il premio.'], bottoni: GIORNALIERA.premi.map((p, i) => ({ id: p.id, testo: p.nome, primo: !i })), dopo: (id) => { const r = s.premioGiornaliero(id); if (id === 'cura') { G.eroe.vita = G.eroe.vitaMax; G.eroe.energia = s.energiaMax; } else if (MATERIALI[r]) G.ui?.avviso({ testo: MATERIALI[r].nome, tipo: 'oggetto', colore: MATERIALI[r].colore }); } }); });
  }
  missioneNuova(id) { if (id === 'varco1') { this._apri('sentiero', 'E', R.varco.livello.E, false); this.r.gira(this.mostraVarco('sentiero'), 'film'); } }
  // chi ha gia' richiamato il custode del primo varco ha gia' risposto alla domanda: si passa all'esame
  missioneChiusa(id) { const s = this.s, f = s.p.fatte; if (id === 'varco1' && !f.includes('risposta')) { if (s.p.niumon.length) { f.push('risposta'); s._esame(); s._altre(); } else s.apri('risposta'); } if (id === 'occhi') this.r.gira(this.primiPunti(), 'film'); }

  // --- cominciare ---
  // la copertina: lui davanti a un varco acceso, all'imbrunire. Chi comincia ha ancora gli occhi chiusi, e li apre quando si preme il tasto
  titolo(nuovo, prova = null) {
    const G = this.G, E = G.eroe, L = G.valle, T = { ...COPERTINA, ...prova }; this._pulisci(); G.scena = G.filmato = 'titolo'; L.ora = T.ora; G.vai(L, T.x, T.z, T.giro); E.ristora(); E.armato = !nuovo; E.f.palpebre = nuovo ? 1 : null; const g = E.giro, P = V3(E.pos.x - Math.sin(g + T.lato) * T.dietro, 0, E.pos.z - Math.cos(g + T.lato) * T.dietro); P.y = L.base(P.x, P.z);
    const lv = this.varcoTitolo = new LuceVarco(G.motore.scenaT, [0.10, 0.42, 1.0]); lv.metti(P, g); lv.u.uApre.value = 1; const alto = innerHeight > innerWidth * 1.05, o = alto ? T.alto : T.largo; this.r.intorno(E, { ...o, dura: 26, mano: 0.6 }, 0);
// luci da cinema: il blu del varco sul viso, l'ultimo sole sulla nuca
    const a = g + (o.da + o.a) / 2, s = Math.sin(a), c = Math.cos(a), lampada = (dx, dy, dz, col, r, f) => { const q = G.fx.lampo({ x: E.pos.x + c * dx + s * dz, y: E.pos.y + dy, z: E.pos.z - s * dx + c * dz }, col, r, Infinity, f); return q; }; const L1 = lampada(...T.chiave), L2 = lampada(...T.nuca); if (!nuovo) E.guardaFisso = T.sguardo;
    const luce = { t: 0, aggiorna: (dt) => { luce.t += dt; E.lume = Math.max(E.lume, (nuovo ? 0.2 : 0.8) + 0.25 * Math.sin(luce.t * 1.3)); if (G.scena === 'titolo') return true; L1.dur = L2.dur = 0.001; E.guardaFisso = null; return false; }, butta() { L1.dur = L2.dur = 0.001; } }; G.luci.push(luce);
  }
  salpa(scelta) { this.r.gira(this._salpa(scelta), 'copertina'); }
  *_salpa(scelta) {
    const G = this.G, E = G.eroe; G.suona('luce', { vol: 0.9, tono: 0.9 }); E.f.palpebre = null; E.lume = 2.8; G.fx.lampo(E.f.fraOcchi(V3()), '#4aa8ff', 1.8, 0.9, 0.9); yield 1.15; const w = { fatto: !G.ui }; G.ui?.velo(true, 0.45).then(() => { w.fatto = true; }); yield () => w.fatto; if (scelta === 'nuova') { G.s.daCapo(); this.nuova(); } else this.continua();
  }
  nuova() { this.s.p.sveglio = false; this.s.p.missione = 'occhi'; this._pulisci(); this.r.gira(this.risveglio(), 'film'); }
  continua() {
    const G = this.G, p = this.s.p; this._pulisci(); if (!p.sveglio) return this.nuova(); G.filmato = null; G.valle.ora = p.ora ?? 17.6; G.vai(G.valle, p.x, p.z, p.giro); G.eroe.ristora(); G.brano = null; G.ui?.velo(false, 0.9); if (p.missione === 'occhi') { this.sfida(); return; } this._mostraPosti(); this.chiama(true);
  }
  _pulisci() { const G = this.G; this.r.ferma(); this.varcoTitolo?.butta(); this.varcoTitolo = null; G.scena = null; G.filmato = null; G.invito = null; G.veloce = false; this.varco = null; this.tut = null; this.coda.length = 0; this.buio = 0; this._togliPosti(); for (const f of this.fiamme) f.luce.butta(); this.fiamme.length = 0; for (const n of G.amici) n.butta(); G.amici.length = 0; for (const g of this.gruppi) { g.vivi = null; g.torna = 0; } }
  salta() { if (!this.saltabile) return; this.G.veloce = true; const u = this.G.ui; if (u?.mezzo && !u.mezzo.ferma) u._chiudi(u.mezzo, null); }

  // ---------- il risveglio ----------
  *risveglio() {
    const G = this.G, E = G.eroe, ui = G.ui, r = this.r, L = G.valle; G.filmato = 'risveglio'; this.saltabile = true; G.brano = 'silenzio'; this.buio = 1; L.ora = 17.6; G.vai(L, INIZIO.x, INIZIO.z, INIZIO.giro); E.ristora(); E.armato = false; E.forma = 0; E.f.palpebre = 1; const a = E.an.azione('rialzo', 0, { entra: 0.01 }); a.k = 0.0001; ui?.velo(false, 0.01);
    const testa = V3(), g = E.giro; yield 0.7; this.dice({ tipo: 'messaggio', righe: VOCE.inizio.slice(0, 2), attesa: 3.6 });
    // steso nell'erba, gli occhi chiusi; sotto la palpebra sinistra qualcosa si accende
    let t = 0; const P = V3(), M = V3(); G.camera.inquadra((dt) => { t += dt; E.f.fraOcchi(testa); const k = lisc(0, 6, t); M.copy(testa); P.set(testa.x + Math.sin(g + 1.25) * mix(0.95, 0.7, k), testa.y + mix(0.30, 0.24, k), testa.z + Math.cos(g + 1.25) * mix(0.95, 0.7, k)); return { pos: P, guarda: M, fov: 34, fuoco: [0.22, 0.9, testa] }; }, 0);
    yield 1.2; let k = 0; yield (dt) => { k += dt * 0.545; this.buio = 1 - lisc(0, 1, k); return k >= 1 || G.veloce; }; this.buio = 0; const pulsa = { aggiorna: (dt) => { pulsa.t += dt; E.lume = Math.max(E.lume, 0.55 + 0.55 * Math.sin(pulsa.t * 5.2)); return !pulsa.via; }, t: 0, butta() {} }; G.luci.push(pulsa); G.suona('lumino', { vol: 0.5, tono: 0.7 }); yield 1.5;
    pulsa.via = true; E.f.palpebre = null; E.lume = 2.2; G.suona('luce', { vol: 0.9, tono: 0.9 }); G.fx.lampo(E.f.fraOcchi(V3()), '#4aa8ff', 1.6, 0.8, 0.8); G.brano = 'campo'; yield 0.9; this.dice({ tipo: 'messaggio', righe: [VOCE.inizio[2]], attesa: 2.4 }); yield 0.9;
    // si alza: la valle dietro, il sole basso
    a.k = 0.72; r.intorno(E, { da: 0.95, a: 0.5, d0: 2.9, d1: 2.7, h0: 0.32, h1: 0.7, y0: 0.55, y1: 1.12, f0: 42, f1: 38, dura: 2.6, lato: 0.15 }, 0); yield () => E.an.att !== a || G.veloce; if (E.an.att === a) E.an.basta(0.1);
    // la mano: fin li' arrivava la vita di prima
    const m = E.an.azione('finestra', 0, { entra: 0.3, a: 58, k: 0.9 }); r.intorno(E, { da: 0.62, a: 0.34, d0: 1.75, d1: 1.5, h0: 1.38, h1: 1.42, y0: 1.32, y1: 1.36, f0: 36, f1: 33, dura: 3, fuoco: 0.5 }, 0); yield 0.7; this.dice({ tipo: 'messaggio', righe: [VOCE.inizio[3]], attesa: 2.2 }); yield 2.0; if (E.an.att === m) E.an.basta(0.3);
    // dietro di lui l'aria si strappa
    const vp = V3(E.pos.x - Math.sin(g) * 7.2, 0, E.pos.z - Math.cos(g) * 7.2); L.libera(vp, 1.4); vp.y = L.base(vp.x, vp.z); const lv = this.lvEco = new LuceVarco(G.motore.scenaT, [0.10, 0.42, 1.0]); lv.metti(vp, g); G.suona('terremoto', { vol: 0.8, tono: 0.8 }); G.suona('apre', { pos: vp, vol: 1, tono: 0.5 }); G.scossa(0.2); G.brano = 'silenzio'; r.intorno(E, { da: 0.34, a: 0.22, d0: 1.9, d1: 1.65, h0: 1.45, h1: 1.5, y0: 1.38, y1: 1.4, lato: -0.55, f0: 42, f1: 38, dura: 2.6 }, 0); let q = 0; const apre = { aggiorna: (dt) => { q = Math.min(1, q + dt / 1.1); lv.u.uApre.value = 1 - (1 - q) ** 3; lv.u.uInst.value = 0.6 * (1 - q); lv.m.rotation.y = Math.atan2(G.camera.cam.position.x - vp.x, G.camera.cam.position.z - vp.z); lv.m.updateMatrixWorld(); if ((apre.l = (apre.l ?? 0) - dt) < 0) { apre.l = 0.16; G.fx.lampo(V3(vp.x + Math.sin(g) * 1.2, vp.y + 1.8, vp.z + Math.cos(g) * 1.2), '#3f9dff', 9, 0.36, caso(0.75, 1.0) * q); } if (Math.random() < dt * 40) G.fx.metti({ x: vp.x + caso(-1.4, 1.4), y: vp.y + caso(0.2, 3.6), z: vp.z + caso(-0.4, 0.4), vy: caso(0.2, 1), f: F.scintilla, c1: '#4aa8ff', c2: '#ffffff', da: 0.08, a: 0.02, vita: 0.8, luce: 1 }); return !apre.via; }, butta() { lv.butta(); } }; G.luci.push(apre); this.apreEco = apre;
    yield 0.75; E.guardaFisso = [1.15, 0]; yield 1.2; E.guardaFisso = null;
    // si gira. E dal varco esce lui
    const n = this.eco = G.nemico('eco', 1, vp.x, vp.z, g); n.vede = 0; n.f.u.uDissolvi.value = 1; n.armato = false; n.forma = 0; n.copione = { dir: g, v: 0 }; const gira = E.giro + PI; let e = 0; const da = E.giro, spalla = (d, l, h) => V3(E.pos.x + Math.sin(g) * d + Math.cos(g) * l, E.pos.y + h, E.pos.z + Math.cos(g) * d - Math.sin(g) * l); r.viaggio(spalla(2.0, 0.72, 1.42), spalla(1.45, 0.62, 1.5), V3(vp.x, vp.y + 1.75, vp.z), V3(vp.x + Math.sin(g) * 1.6, vp.y + 1.35, vp.z + Math.cos(g) * 1.6), { f0: 46, f1: 40, dura: 4.0 }, 0); G.suona('tiroOmbra', { pos: vp, vol: 0.9, tono: 0.6 });
    yield (dt) => { e = Math.min(1, e + dt * 1.76); E.f.giro = da + avv(gira - da + 0.001) * lisc(0, 1, e); n.f.u.uDissolvi.value = 1 - lisc(0.2, 1, e); return e >= 1; }; n.copione.v = 1.25; yield 1.9; n.copione.v = 0; yield 0.5;
    // la sua faccia
    r.intorno(n, { da: 0.42, a: 0.26, d0: 1.25, d1: 1.0, h0: 1.5, h1: 1.52, y0: 1.52, f0: 32, f1: 29, dura: 2.4, fuoco: 0.35 }, 0); G.suona('lumino', { pos: n.pos, vol: 0.8, tono: 0.5 }); yield 1.5; n.an.azione('estrae', 0, { k: 1, entra: 0.15 }); yield 0.35; n.armato = true; G.suona('cristallo', { pos: n.pos, vol: 0.9, tono: 0.7 }); yield 0.7;
    r.tra(E, n, { verso: 1, d0: 6.3, d1: 5.7, h0: 0.55, h1: 0.7, y0: 1.2, y1: 1.22, f0: 42, f1: 40, dura: 3, k0: 0.5, storto: 0.05 }, 0); E.an.azione('estrae', 0, { k: 1.15, entra: 0.15 }); yield 0.33; E._arma(); yield 0.8; G.veloce = false; this.saltabile = false;
    let w = this.missioneUrgente(); yield () => w.fatto; if (w.id === 'no') { w = this.chiedi({ tipo: 'urgente', righe: VOCE.rifiuto, bottoni: [{ id: 'ok', testo: 'Va bene', primo: true }] }); yield () => w.fatto; }
    apre.via = true; this.chiudeEco(lv, vp); this.s.p.sveglio = true; this.s.presto(); this.lotta(n);
  }
  missioneUrgente() { const m = MISSIONI.occhi; return this.chiedi({ tipo: 'urgente', sopra: 'Missione urgente', titolo: m.titolo, righe: [m.testo], elenco: m.fai.map((f) => ({ ...f, ora: 0 })), premio: this.premi(m.premio), bottoni: [{ id: 'si', testo: 'Combatti', primo: true }, { id: 'no', testo: 'Rifiuta' }] }); }
  chiudeEco(lv, vp) { const G = this.G; let q = 1; G.suona('rientra', { pos: vp, vol: 0.8 }); G.luci.push({ aggiorna: (dt) => { q -= dt / 0.6; lv.u.uApre.value = Math.max(0, q * q); lv.u.uInst.value = 1; if (q <= 0) { lv.butta(); G.fx.onda(vp.x, vp.z, { r0: 0.3, r1: 4, dur: 0.6, w: 0.3, c1: '#4aa8ff', c2: '#ffffff' }); return false; } return true; }, butta() { lv.butta(); } }); }
  // il duello senza la scena (dopo una caduta, o riprendendo la partita)
  sfida() { const G = this.G, E = G.eroe; G.vai(G.valle, INIZIO.x, INIZIO.z, INIZIO.giro + PI); E.ristora(); const g = E.giro, n = this.eco = G.nemico('eco', 1, E.pos.x + Math.sin(g) * 5.2, E.pos.z + Math.cos(g) * 5.2, g + PI); this.lotta(n); }
  lotta(n) { const G = this.G, E = G.eroe; n.copione = null; n.vede = 40; n.sveglia(); n.dopo = 1.6; G.filmato = null; G.brano = null; G.camera.dietro(E.angoloA(n)); this.r.libera(0.7); E.aggancio = n; E._arma(); const era = this.fatteLez || 0; this.tut = era < 5 ? { q: n, passo: era, t: 0, colpi: E.nColpi || 0 } : null; n.minimo = era < 5 ? n.vitaMax * 0.3 : 0; }

  // ---------- il duello che insegna: una cosa alla volta, e il tempo ti aspetta ----------
  _lezione(dt) {
    const T = this.tut; if (!T) return null; const G = this.G, E = G.eroe, q = T.q; if (E.morto || q.morto || G.filmato) return null; T.t += dt; const A = q.att, manca = A && q.schema && A.a.t < A.contatto ? (A.contatto - A.a.t) / Math.max(0.05, A.a.k) : 9, vicino = E.distanza(q) < 3.6, avanti = () => { T.passo++; T.t = 0; this.fatteLez = T.passo; T.colpi = E.nColpi || 0; };
    const ferma = (nome, sec) => { // il mondo rallenta fin quasi a fermarsi finche' non premi
      if (!T.fermo) { if (!(manca < sec && vicino)) return null; if (!E.libero) { E.an.basta(0.08); E.interrompi(); E.carica = -1; E.guardia = false; } T.fermo = { k: 0.012, dur: 1e9, t: 0, chi: 'tutti' }; T.tf = 0; G.tempi.push(T.fermo); G.suona('avviso', { vol: 0.6 }); E.fiato = Math.max(E.fiato, 60); E.stanco = 0; E.mem = {}; }
      T.tf += dt; if (T.tf > 0.12 && (E.mem[nome] > 0 || (nome === 'schiva' ? E.tSch < 0.05 : E.tPar < 0.05))) { T.fermo.dur = T.fermo.t; T.fermo = null; if (nome === 'schiva') E.tSch = Math.min(E.tSch, 0); return 'fatto'; } return 'fermo'; };
    if (T.passo === 0) { if ((E.nColpi || 0) - T.colpi >= 3) avanti(); return { tasto: this.tasto('attacca'), testo: 'Colpisci', id: 'attacca' }; }
    if (T.passo === 1) { const f = ferma('schiva', 0.17); if (f === 'fatto') { avanti(); return null; } return f ? { tasto: this.tasto('schiva'), testo: 'Schiva', id: 'schiva' } : T.t > 1.2 ? { tasto: '', testo: 'Guarda la sua lama' } : null; }
    if (T.passo === 2) { if (E.risposta <= 0 || E.att?.id === 'risposta') avanti(); return { tasto: this.tasto('attacca'), testo: 'Rispondi, adesso', id: 'attacca' }; }
    if (T.passo === 3) { const f = A?.parabile && T.t > 2 ? ferma('para', 0.13) : null; if (f === 'fatto') { E.tPar = 0; avanti(); return null; } return f ? { tasto: this.tasto('para'), testo: 'Para', id: 'para' } : null; }
    if (T.passo === 4) { if (q.aperto > 0) { T.visto = true; return { tasto: this.tasto('pesante'), testo: 'Colpo pesante: finiscilo', id: 'pesante' }; } if (T.visto || T.t > 26) { avanti(); this.tut = null; q.minimo = 0; return null; } return T.t < 5 ? { tasto: '', testo: 'Togligli l’equilibrio' } : null; }
    this.tut = null; q.minimo = 0; return null;
  }

  // ---------- dopo l'Eco ----------
  *dopoEco(n) {
    const G = this.G, E = G.eroe, r = this.r; this.tut = null; this.fatteLez = 5; yield 1.0; G.filmato = 'dopo'; G.brano = 'quiete'; E.aggancio = null; E.armato = false; r.tra(E, n, { verso: E.distanza(n) > 0.5 ? 1 : -1, d0: 3.6, d1: 3.0, h0: 0.8, h1: 1.0, y0: 0.9, y1: 1.1, f0: 40, f1: 36, dura: 3.4, k0: 0.6, k1: 0.35, storto: 0.5 }, 0.6);
    let t = 0; const o = V3(); G.luci.push({ aggiorna: (dt) => { t += dt; if (t > 0.5 && t < 2.6) for (let i = 0; i < dt * 120; i++) { const p = n.pos; G.fx.metti({ x: p.x + caso(-0.7, 0.7), y: p.y + caso(0.05, 0.7), z: p.z + caso(-0.7, 0.7), vy: caso(0.4, 1.4), verso: E.f.occhio(1, o), f: F.scintilla, c1: '#4aa8ff', c2: '#ffffff', da: 0.10, a: 0.025, vita: caso(0.7, 1.2), luce: 1 }); } if (t > 0.9) E.lume = Math.max(E.lume, 1.1); return t < 3.1; }, butta() {} }); yield 1.7;
    r.intorno(E, { da: 0.5, a: 0.3, d0: 1.15, d1: 0.95, h0: 1.55, y0: 1.55, f0: 32, f1: 29, dura: 3.2, fuoco: 0.35 }, 0); G.suona('luce', { vol: 0.8, tono: 0.8 }); yield 1.0; const w = this.chiedi({ tipo: 'messaggio', righe: VOCE.dopoEco, attesa: 3.4 }); yield () => w.fatto; r.intorno(E, { da: 0.7, a: 0.55, d0: 3.2, d1: 3.0, h0: 1.1, y0: 1.15, f0: 38, dura: 9, lato: 0.7 }, 0.9); this.s.passo('eco'); G.filmato = null; G.pausaCam = true; yield () => !this.coda.length && !G.ui?.mezzo && !G.ui?.aperto; G.pausaCam = false; r.libera(0.9); G.camera.dietro(E.giro); G.brano = null;
  }
  *primiPunti() { const G = this.G, s = this.s; yield 0.6; yield () => !this.coda.length && !G.ui?.mezzo && !G.ui?.aperto; yield 1.2; s.apri('varco1'); }
  // il primo varco: il Sistema ti gira la testa verso la luce
  *mostraVarco(id) {
    const G = this.G, E = G.eroe, v = this.posti.find((q) => q.id === id); if (!v || G.luogo !== G.valle) return; G.filmato = 'varco'; yield 0.2; const g = Math.atan2(v.p.x - E.pos.x, v.p.z - E.pos.z), da = E.giro; let e = 0; this.r.intorno(E, { da: g - E.giro + PI - 0.5, a: g - E.giro + PI - 0.32, d0: 2.6, d1: 3.2, h0: 1.75, h1: 1.95, y0: 1.6, y1: 2.1, f0: 40, f1: 44, dura: 3.6, fermo: true, lato: 0.3 }, 0.9); yield (dt) => { e = Math.min(1, e + dt * 1.5); E.f.giro = da + avv(g - da) * lisc(0, 1, e); return e >= 1; }; G.suona('apre', { vol: 0.7, tono: 0.5 }); G.suona('terremoto', { vol: 0.4 }); yield 1.4;
    // e poi da vicino
    const p = v.p, c = Math.cos(g), n = Math.sin(g), a0 = V3(p.x - n * 9 + c * 3, 0, p.z - c * 9 - n * 3), a1 = V3(p.x - n * 7 + c * 1.6, 0, p.z - c * 7 - n * 1.6); a0.y = G.valle.base(a0.x, a0.z) + 1.1; a1.y = G.valle.base(a1.x, a1.z) + 1.5; const m = V3(p.x, p.y + 1.9, p.z); this.r.viaggio(a0, a1, m, m, { f0: 46, f1: 42, dura: 3 }, 0); yield 2.5; G.filmato = null; G.camera.dietro(g); this.r.libera(0); this.dice({ tipo: 'messaggio', lato: 'destra', righe: ['Segui la luce.', `Livello consigliato: ${v.livello - 1}.`] });
  }

  // ---------- i varchi nella valle ----------
  _apri(id, rango, livello, instabile) { const p = this.s.p; p.varchi ||= []; if (!p.varchi.some((v) => v.id === id)) p.varchi.push({ id, rango, livello, instabile }); this.s.presto(); if (this.G.luogo === this.G.valle) this._posto(p.varchi.find((v) => v.id === id), true); }
  _posto(d, nuovo) {
    const G = this.G, V = VARCHI[d.id]; if (!V || this.posti.some((q) => q.id === d.id)) return; const p = V3(V.x, 0, V.z); G.valle.libera(p, 1.6); p.y = G.valle.base(p.x, p.z); const col = d.instabile ? [1.0, 0.10, 0.07] : hex3(R.coloriRango[d.rango]), luce = new LuceVarco(G.motore.scenaT, d.rango === 'E' && !d.instabile ? [0.10, 0.42, 1.0] : col), faro = new Faro(G.motore.scenaT, col).metti(p); luce.metti(p, V.giro); luce.u.uApre.value = nuovo ? 0 : 1; luce.u.uInst.value = d.instabile ? 0.8 : 0; this.posti.push({ ...d, d, nome: V.nome, p, luce, faro, apre: nuovo ? 0 : 1, vuole: 1 });
  }
  _mostraPosti() { for (const d of this.s.p.varchi || []) this._posto(d, false); }
  _togliPosti() { for (const v of this.posti) { v.luce.butta(); v.faro.butta(); } this.posti.length = 0; }
  _posti(dt) {
    const G = this.G, E = G.eroe, c = G.camera.cam; for (let i = this.posti.length - 1; i >= 0; i--) { const v = this.posti[i], p = v.p, d = E.distanza({ pos: p }); v.apre = lim(v.apre + (v.vuole ? dt / 1.6 : -dt / 0.7)); v.luce.u.uApre.value = v.vuole ? 1 - (1 - v.apre) ** 3 : v.apre * v.apre; v.luce.m.rotation.y = Math.atan2(c.position.x - p.x, c.position.z - p.z); v.luce.m.updateMatrixWorld(); v.luce.m.visible = d < 95; v.luce.u.uVicino.value = G.camera.regia ? 0 : 1; v.faro.aggiorna(dt, c, v.vuole * v.apre); if (d < 40 && Math.random() < dt * 14) { const a = caso(6.28), r = caso(1.2, 3.2); G.fx.metti({ x: p.x + Math.cos(a) * r, y: p.y + caso(0, 3), z: p.z + Math.sin(a) * r, verso: V3(p.x, p.y + 1.9, p.z), f: F.scintilla, c1: v.instabile ? '#ff5a3a' : R.coloriRango[v.rango], c2: '#ffffff', da: 0.07, a: 0.02, vita: caso(0.8, 1.6), luce: 1 }); } if (!v.vuole && v.apre <= 0) { v.luce.butta(); v.faro.butta(); this.posti.splice(i, 1); } }
    // se ce ne sono pochi, dopo un po' se ne aprono altri
    const s = this.s; if (!s.p.fatte.includes('risposta')) return; this.tVarchi -= dt; if (this.tVarchi > 0 || G.inLotta || G.filmato) return; this.tVarchi = 20; const aperti = s.p.varchi || []; if (aperti.length >= 3) return; const l = Object.keys(VARCHI).filter((id) => !aperti.some((v) => v.id === id) && id !== s.p.ultimoVarco && E.distanza({ pos: VARCHI[id] }) > 26); if (!l.length) return; const io = R.ranghi.indexOf(s.p.rango), k = Math.max(0, Math.random() < 0.3 ? io - 1 : io), rango = R.ranghi[k], b = R.varco.livello[rango], tetto = R.varco.livello[R.ranghi[k + 1]] ?? 40, vuoleInst = s.p.missione === 'esameC' && !aperti.some((v) => v.instabile), inst = vuoleInst || (s.p.livello >= 6 && Math.random() < R.varco.instabile); this._apri(uno(l), rango, Math.round(lim(s.p.livello + caso(-1, 1.5) + (inst ? 1 : 0), b, tetto - 1)), inst); G.suona('avviso', { vol: 0.5 }); G.ui?.avviso({ testo: inst ? 'Si è aperto un varco instabile' : 'Si è aperto un varco', tipo: 'menu' });
  }
  // la cripta e' ancora in viaggio (rete lenta): il varco si apre appena arriva
  *_aspetta(v) { const G = this.G; let t = 0, detto = false; const via = this.arriva?.(); if (!via) return; let finito = false; via.then(() => (finito = true)); yield (dt) => { t += dt; if (t > 0.5 && !detto) { detto = true; this.dice({ tipo: 'messaggio', righe: ['Il varco si sta aprendo.'], attesa: 2.4 }); } return this.cripta || finito || G.eroe.morto; }; if (!this.cripta) { this.dice({ tipo: 'messaggio', righe: ['Il varco non risponde.', 'Controlla la rete e riprova.'], attesa: 2.6 }); return; } if (!G.inLotta && !G.eroe.morto && G.eroe.distanza({ pos: v.p }) < 6) this.entra(v); }
  entra(v) { if (this.varco || this.G.filmato) return; if (!this.cripta) { this.r.gira(this._aspetta(v), 'attesa'); return; } for (const f of this.fiamme) f.luce.butta(); this.fiamme.length = 0; this.varco = new Varco(this.G, this, { id: v.id, rango: v.rango, livello: v.livello, instabile: v.instabile, nome: v.nome, luce: v }, this.cripta); this.r.gira(this._entra(v), 'film'); }
  *_entra(v) { yield* this.varco.entra(); void v; this._togliPosti(); }
  // il varco e' chiuso: si torna su
  chiuso(V, voto) {
    const G = this.G, s = this.s, p = s.p, d = V.dati, v = VARCHI[d.id]; this.varco = null; p.varchi = (p.varchi || []).filter((q) => q.id !== d.id); p.ultimoVarco = d.id; p.chiusi++; const g = v.giro; G.vai(G.valle, v.x + Math.sin(g) * 3.4, v.z + Math.cos(g) * 3.4, g); G.eroe.ristora(); G.filmato = 'fuori'; G.brano = null; this._mostraPosti(); const q = { ...d, vuole: 0 }; void q; const P = V3(v.x, 0, v.z); G.valle.libera(P, 1.6); P.y = G.valle.base(P.x, P.z); const lv = new LuceVarco(G.motore.scenaT, [0.10, 0.42, 1.0]); lv.metti(P, g); lv.u.uApre.value = 1; for (const n of G.amici) n.affianca();
    this.r.gira(this._fuori(lv, P, V, voto), 'film');
  }
  *_fuori(lv, P, V, voto) {
    const G = this.G, s = this.s, E = G.eroe; this.r.intorno(E, { da: 0.45, a: 0.25, d0: 3.2, d1: 4.2, h0: 1.0, h1: 1.3, y0: 1.3, f0: 42, dura: 3 }, 0); G.ui?.velo(false, 0.8); yield 0.8; this.chiudeEco(lv, P); yield 0.7; G.scossa(0.15); yield 0.9; G.filmato = null; this.r.libera(0.9); G.camera.dietro(E.giro);
    const mis = s.p.missione; for (const [c, si] of [['varco', 1], ['varcoVivo', !V.cadute], ['instabile', V.dati.instabile]]) if (si && s.p.missione === mis) s.passo(c); if (s.p.chiusi === 1) { s.p.inizioGiorno = s.p.tempo; s.nuovoGiorno(); } void voto; this.tVarchi = 8; G.salva?.();
  }

  // ---------- il Richiamo ----------
  accende(n, p, dura = R.bruciaCadavere) { const G = this.G, f = { id: n.id, nome: n.nome, livello: n.livello, boss: !!n.boss, colore: n.colore, tinta: n.tinta, p: V3(p.x, G.luogo.base(p.x, p.z), p.z), resta: dura, prove: n.boss ? R.richiamo.tentativi : 1, fatte: 0, fine: false, t: 0, vita: 1, luce: new Fiamma(G.motore.scenaT, n.colore, n.boss ? 1.2 : 0.85) }; f.luce.metti(f.p); this.fiamme.push(f); G.suona('tiroFuoco', { pos: f.p, vol: 0.7, tono: 0.6 }); return f; }
  _fiamme(dt) { for (let i = this.fiamme.length - 1; i >= 0; i--) { const f = this.fiamme[i]; f.t += dt; if (!f.attiva) f.resta -= dt; const v = f.fine || f.resta <= 0 ? 0 : f.vita; f.mostra = mix(f.mostra ?? 0, v, 1 - Math.exp(-dt * (v ? 3 : 6))); f.luce.u.uVita.value = f.mostra * (0.92 + 0.08 * Math.sin(f.t * 9)); if (Math.random() < dt * 10 * f.mostra) this.G.fx.metti({ x: f.p.x + caso(-0.3, 0.3), y: f.p.y + caso(0.1, 0.9), z: f.p.z + caso(-0.3, 0.3), vy: caso(0.5, 1.4), f: F.scintilla, c1: f.tinta, c2: '#ffffff', da: 0.06, a: 0.015, vita: caso(0.6, 1.2), luce: 1 }); if (f.resta <= 0) f.fine = true; if (f.fine && f.mostra < 0.02) { f.luce.butta(); this.fiamme.splice(i, 1); } } }
  *richiama(f) {
    const G = this.G, E = G.eroe, s = this.s, ui = G.ui, r = this.r, V = VOCE; G.filmato = 'richiamo'; f.attiva = true; f.resta = Infinity; ui?.sgombra?.(); E.armato = false; E.aggancio = null; E.girA = Math.atan2(f.p.x - E.pos.x, f.p.z - E.pos.z); const q = { pos: f.p, giro: 0, f: { scala: 1 } }; yield 0.25;
    const primo = !s.p.niumon.length, prob = s.rispostaProbabile(f.id, f.livello); let si = false; while (!si && f.prove > 0) {
      f.prove--; const i = f.fatte++, pa = i ? 0 : 0.35; if (i === 0) r.spalla(q, E, { dietro: 0.95, dietro1: 0.7, lato: 1.55, lato1: 1.4, h0: 0.85, h1: 1.05, y0: 1.1, y1: 1.22, f0: 44, f1: 38, dura: 3, sposta: 0.25 }, pa); else if (i === 1) r.intorno(E, { da: 1.05, a: 0.88, d0: 2.45, d1: 2.05, h0: 0.95, h1: 1.15, y0: 1.15, y1: 1.25, f0: 41, f1: 36, dura: 2.6, lato: -0.45 }, pa); else r.intorno(E, { da: 0.42, a: 0.26, d0: 1.35, d1: 1.0, h0: 1.42, h1: 1.52, y0: 1.5, y1: 1.56, f0: 34, f1: 30, dura: 2.6, fuoco: 0.3 }, pa); const m = E.an.azione('sorgi', 0, { k: 0.86, entra: 0.2 }); G.brano = 'silenzio'; this.dice({ tipo: 'richiamo', righe: [V.richiamo[Math.min(i, 2)]], attesa: 1.6 }); yield 0.45; G.suona('richiamo', { pos: f.p, vol: 0.9, tono: 0.75 + i * 0.1 });
      let k = 0; yield (dt) => { k = Math.min(1, k + dt * 1.2); f.luce.u.uCarica.value = k * k; E.lume = Math.max(E.lume, k * 1.2); if (Math.random() < 0.8) { const a = caso(6.28), d = caso(1.2, 3); G.fx.metti({ x: f.p.x + Math.cos(a) * d, y: f.p.y + caso(0, 0.4), z: f.p.z + Math.sin(a) * d, verso: V3(f.p.x, f.p.y + 0.8, f.p.z), f: F.scintilla, c1: '#4aa8ff', c2: '#ffffff', da: 0.09, a: 0.02, vita: 0.55, luce: 1 }); } return k >= 1; }; yield () => E.an.att !== m || m.t * 30 > 33;
      si = Math.random() < prob || (primo && i >= 1 && Math.random() < 0.5) || (primo && !f.prove); if (si) break; f.vita *= 0.72; f.luce.u.uCarica.value = 0; G.suona('annulla', { vol: 0.8, tono: 0.7 }); G.scossa(0.08); this.dice({ tipo: 'messaggio', righe: [f.prove ? V.richiamoNo[Math.min(i, 1)] : V.richiamoNo[2]], attesa: 1.5 }); yield 1.7; yield () => !ui?.mezzo; }
    if (!si) { f.fine = true; G.filmato = null; r.libera(0.7); G.brano = this.varco ? 'cripta' : null; return; }
    // risponde: la luce sale, e in ginocchio c'e' qualcuno
    f.fine = true; const p = f.p, B = '#3a8dff'; G.suona('fanfara', { vol: 0.8 }); G.lampo(0.35, 0.4); G.scossa(0.3); G.luci.push(new Colonna(G.motore.scenaT, [0.12, 0.5, 1.2], 1.9, 13, 1.5).metti(p)); G.fx.urto(p.x, p.z, { forza: 3.2, vel: 18, fino: 30 }); G.fx.onda(p.x, p.z, { r0: 0.4, r1: 8, dur: 1, w: 0.7, c1: B, c2: '#ffffff' }); for (const n of G.amici) n.butta(); G.amici.length = 0;
    { const g = Math.atan2(E.pos.x - p.x, E.pos.z - p.z), P = V3(p.x + Math.sin(g) * 2.5, 0, p.z + Math.cos(g) * 2.5); G.luogo.libera?.(P, E.raggio); E.metti(P.x, P.z, Math.atan2(p.x - P.x, p.z - P.z)); E.girA = undefined; } // sotto il lampo fai un passo indietro: c'e' posto per lui
    const d = s.aggiungiNiumon(f.id, f.livello), n = this._compagno(d, p.x, p.z, Math.atan2(E.pos.x - p.x, E.pos.z - p.z)); n.copione = { dir: n.giro, v: 0 }; n.armato = true; n.f.u.uDissolvi.value = 1; const gi = n.an.azione('ginocchio', 9, { m: 'combo4', da: 21, a: 29, entra: 0.01, esce: 0.5, resta: true }); let k = 0; const nasce = { aggiorna: (dt) => { k = Math.min(1, k + dt / 1.5); n.f.u.uDissolvi.value = 1 - lisc(0, 1, k); return k < 1; }, butta() {} }; G.luci.push(nasce);
    r.spalla(E, n, { dietro: 1.15, dietro1: 0.95, lato: 0.85, lato1: 0.78, h0: 1.25, h1: 1.1, y0: 0.85, y1: 0.72, f0: 42, f1: 36, dura: 3.6, sposta: 0.12 }, 0); yield 2.5; if (n.an.att === gi) n.an.basta(0.7); r.intorno(n, { da: 0.42, a: 0.22, d0: 2.0, d1: 1.75, h0: 1.0, h1: 1.15, y0: 1.12, y1: 1.22, f0: 40, f1: 36, dura: 5 }, 0); G.suona('lumino', { pos: p, vol: 0.9, tono: 0.7 }); yield 1.4;
    const w = this.chiedi({ tipo: 'richiamo', sopra: 'Niumon', titolo: n.nome, righe: V.richiamoSi, bottoni: [{ id: 'ok', testo: 'Andiamo', primo: true }] }); yield () => w.fatto; n.copione = null; G.filmato = null; this.chiama(true); r.libera(0.8); G.camera.dietro(E.giro); G.brano = this.varco ? 'cripta' : null; if (primo) this.annuncia({ tipo: 'messaggio', lato: 'destra', righe: ['Attacca chi attacchi tu.', this.tasto('niumon') ? 'Con F lo mandi via o lo richiami.' : 'Toccando la fiamma lo mandi via o lo richiami.'] });
  }
  // in mezzo alla lotta: un gesto solo, senza camera
  *alVolo(f) { const G = this.G, E = G.eroe, s = this.s; f.attiva = true; f.prove = 0; E.interrompi(); E.girA = Math.atan2(f.p.x - E.pos.x, f.p.z - E.pos.z); E.an.azione('sorgi', 0, { k: 1.5, entra: 0.12 }); G.suona('richiamo', { pos: f.p, vol: 0.7, tono: 1 }); f.luce.u.uCarica.value = 1; yield 0.75; f.fine = true; if (Math.random() < s.rispostaProbabile(f.id, f.livello)) { const era = s.p.niumon.length, n = s.aggiungiNiumon(f.id, f.livello); G.suona('buona', { vol: 0.8 }); G.luci.push(new Colonna(G.motore.scenaT, [0.12, 0.5, 1.2], 1.2, 9, 0.9).metti(f.p)); G.ui?.avviso({ testo: s.p.niumon.length > era ? n.nome + ' ti ha risposto' : n.nome + ' è più forte', tipo: 'niumon', colore: '#4aa8ff' }); for (const q of G.amici) if (q.dati === n) q.vecchio = true; this.chiama(true, f.p, n); } else { G.suona('annulla', { vol: 0.6 }); G.ui?.avviso({ testo: VOCE.richiamoNo[0], tipo: 'niumon', colore: '#8aa0b8' }); } }
  _compagno(d, x, z, giro) { const G = this.G, n = new Compagno(G, d); n.metti(x, z, giro); n.entra(G.luogo.scena); G.amici.push(n); return n; }
  // chiama chi cammina con te (o manda via tutti): chi c'e' gia' resta dov'e', chi arriva esce dal fumo. chi, p: quello appena richiamato, e da dove si alza
  chiama(si, p, chi) {
    const G = this.G, L = si ? this.s.schiera : []; this.fuoriNiumon = !!si; for (let i = G.amici.length - 1; i >= 0; i--) { const n = G.amici[i]; if (!L.includes(n.dati) || n.vecchio) { if (!n.fuori) n._fumo?.(); n.butta(); G.amici.splice(i, 1); } }
    L.forEach((d, i) => { let n = G.amici.find((q) => q.dati === d); if (n) { n.schiera(i); return; } n = this._compagno(d, 0, 0, G.eroe.giro); n.schiera(i); const o = d === chi && p ? p : n.vicino(); n._ricompare(o.x, o.z); });
  }
  niumon() { const G = this.G, c = G.amici.length; if (G.filmato || !this.s.compagno) return; if (c && G.amici.every((n) => n.morto)) { G.suona('no', { vol: 0.6 }); return; } G.suona(c ? 'rientra' : 'richiamo', { vol: 0.6 }); this.chiama(!c); }

  // ---------- quello che succede a chi lotta ----------
  vinto(n, c) {
    const s = this.s, G = this.G, M = MOSTRI[n.id]; void c; s.p.visti[n.id] = (s.p.visti[n.id] || 0) + 1; const e = Math.round(M.esp * (1 + R.cresce.esp * (n.livello - 1))); if (n.id === 'eco' && s.p.missione === 'occhi') { s.daiEsp(e); s.bottino('eco'); this.r.gira(this.dopoEco(n), 'film'); return; }
    s.daiEsp(e); s.bottino(n.id); if (this.varco && n === this.varco.boss) { for (const q of G.nemici) if (q !== n && !q.morto) q._muore?.({ x: 0, z: 1 }); G.colpi.svuota(); this.r.gira(this.varco.finito(n), 'film'); return; } const p = V3().copy(n.pos); if (s.p.niumon.length && !this.penale) G.colpi.tra(1.7, () => { if (this.G.luogo.scena) this.accende(n, p); });
  }
  fase(n, f) { if (this.varco && n === this.varco.boss) this.r.gira(this.varco.fase(n, f), 'fase'); }
  caduto(da) { this.r.gira(this.sconfitta(da), 'sconfitta'); }
  *sconfitta(da) {
    const G = this.G, E = G.eroe; if (this.tut?.fermo) { this.tut.fermo.dur = 0; this.tut.fermo = null; } G.brano = 'silenzio'; this.r.ferma('fase');
    // chi cade si vede dall'alto, di fianco, da dove non c'e' un nemico davanti; sta nel terzo alto, dentro la fessura dell'occhio che si chiude
    let t = 0, a0 = E.giro + PI / 2, m = -9; const Q = G.nemici.filter((n) => !n.morto && !n.fuori), P = V3(), M = V3(), c = V3(); for (let i = 0; i < 16; i++) { const a = E.giro + (i / 16) * PI * 2, x = E.pos.x + Math.sin(a) * 2.3, z = E.pos.z + Math.cos(a) * 2.3; let d = G.luogo.libera(P.set(x, E.pos.y, z), 0.3) ? -4 : 0; d += Math.abs(Math.sin(a - E.giro)) * 0.9 + Math.min(2.4, ...Q.map((n) => Math.min(Math.hypot(n.pos.x - x, n.pos.z - z), Math.hypot(n.pos.x - (x + E.pos.x) / 2, n.pos.z - (z + E.pos.z) / 2) * 1.2))); if (d > m) { m = d; a0 = a; } }
    G.camera.inquadra((dt) => { t += dt; const k = lisc(0, 3.4, t), a = a0 + k * 0.35; E.f.punto('petto', c); P.set(c.x + Math.sin(a) * mix(2.5, 1.7, k), E.pos.y + mix(1.7, 2.9, k), c.z + Math.cos(a) * mix(2.5, 1.7, k)); M.set(c.x + Math.sin(a) * 0.36 * k, E.pos.y + mix(0.5, 0.1, k), c.z + Math.cos(a) * 0.36 * k); return { pos: P, guarda: M, fov: 42, rolla: k * 0.06 }; }, 0.8); yield 2.0;
    if (this.penale) { this.penale.persa = true; return; } const w = { fatto: !G.ui }; G.ui?.sconfitta({ frase: this.s.p.missione === 'occhi' ? MISSIONI.occhi.sbaglio : uno(VOCE.morte) }).then(() => { w.fatto = true; }); yield () => w.fatto; void da; E.ristora(); this.r.libera(0);
    if (this.varco) { if (this.varco.dati.instabile) { const V = this.varco, v = VARCHI[V.dati.id], p = this.s.p; this.varco = null; p.varchi = p.varchi.filter((q) => q.id !== V.dati.id); G.vai(G.valle, v.x + Math.sin(v.giro) * 4, v.z + Math.cos(v.giro) * 4, v.giro); E.ristora(); G.brano = null; this._mostraPosti(); this.dice({ tipo: 'pericolo', lato: 'destra', righe: ['Il varco instabile ti ha sputato fuori.', 'Non si riaprirà.'] }); } else { this.varco.riprova(); E.ristora(); } } else if (this.s.p.missione === 'occhi') { this.sfida(); } else { for (const q of this.gruppi) { q.vivi = null; } G.vai(G.valle, this.salvo?.x ?? INIZIO.x, this.salvo?.z ?? INIZIO.z, this.salvo?.giro ?? INIZIO.giro); E.ristora(); G.brano = null; for (const n of G.amici) n.affianca(); }
  }

  // ---------- la valle viva: Caduti usciti dalle crepe ----------
  _gruppi(dt) {
    if ((this.tGr -= dt) > 0) return; this.tGr = 0.5; const G = this.G, E = G.eroe, s = this.s; if (!s.p.fatte.includes('varco1') && s.p.missione !== 'varco1') return; if (!G.inLotta && !G.filmato) this.salvo = { x: E.pos.x, z: E.pos.z, giro: E.giro };
    for (const q of this.gruppi) { const d = Math.hypot(q.b.x - E.pos.x, q.b.z - E.pos.z); q.torna -= 0.5; if (q.vivi) { q.vivi = q.vivi.filter((n) => !n.morto); if (!q.vivi.length) { q.vivi = null; q.torna = 220; } else if (d > 74 && !G.inLotta) { for (const n of q.vivi) { n.butta(); G.nemici.splice(G.nemici.indexOf(n), 1); } q.vivi = null; } } else if (d < 46 && d > 16 && q.torna <= 0 && s.p.livello >= q.b.dal && G.nemici.length < 6) { const l = Math.max(1, Math.min(s.p.livello, q.b.dal + 4)); q.vivi = q.b.chi.map((id, i) => { const p = V3(q.b.x + (i - (q.b.chi.length - 1) / 2) * 2.1, 0, q.b.z + (i % 2) * 1.3); G.valle.libera(p, 0.5); const n = G.nemico(id, l, p.x, p.z, caso(6.28)); n.vede = 9.5; return n; }); } }
  }
  // chi e' lontano dal suo gruppo torna indietro da solo: si smette di lottare allontanandosi
  _lascia() { const G = this.G, E = G.eroe; if (G.luogo !== G.valle || this.tut || this.penale) return; for (const n of G.nemici) if (n.desto && !n.morto && n.id !== 'eco' && n.distanza(E) > 26) { n.desto = false; n.vita = n.vitaMax; n.tenuta = n.tenutaMax; n.vede = 9.5; } }

  // ---------- il giorno, la missione del giorno, la Zona di Penalita' ----------
  _giorno(dt) {
    const s = this.s, p = s.p, G = this.G, L = G.valle; p.tempo += dt; if (p.chiusi > 0 && G.luogo === L && !G.filmato) { const n = L.ora > 20.6 || L.ora < 4.8 ? 2 : 1; L.ora = (L.ora + (dt * 24 * n) / R.giorno) % 24; } p.ora = L.ora; if (p.chiusi < 1 || !p.giornaliera.giorno || G.filmato || G.inLotta || this.varco || G.luogo !== L || G.ui?.occupata) return; if (p.tempo - (p.inizioGiorno || 0) > R.giorno) { p.inizioGiorno = p.tempo; if (s.nuovoGiorno()) this.r.gira(this.penalita(), 'film'); }
  }
  *penalita() {
    const G = this.G, E = G.eroe, L = this.cripta; if (!L) return; let w = this.chiedi({ tipo: 'penalita', sopra: 'Attenzione', titolo: 'Zona di Penalità', righe: VOCE.penalita, bottoni: [{ id: 'ok', testo: 'Sono pronto', primo: true }] }); yield () => w.fatto; const qui = { x: E.pos.x, z: E.pos.z, giro: E.giro }; G.filmato = 'penale'; G.ui?.velo(true, 0.3); yield 0.45; const A = L.stanze.find((q) => q.id === 'arena'); this._togliPosti(); G.vai(L, A.x, A.z, 0); for (const q of L.stanze) L.porta(q.id, false); E.ristora(); this.penale = { t: R.penalita.dura, persa: false }; G.brano = 'grande'; G.ui?.velo(false, 0.5); yield 0.6; G.filmato = null; const V = new Varco(G, this, { rango: this.s.p.rango, livello: Math.max(1, this.s.p.livello - 1) }, L); let att = 0.4;
    yield (dt) => { if (!G.ui?.occupata) { this.penale.t -= dt; att -= dt; } if (att <= 0 && G.nemici.filter((n) => !n.morto).length < 4 && this.penale.t > 6) { att = caso(2.6, 4.2); const q = uno(A.punti); V.appare(uno(['vuoto', 'vuoto', 'guizzo']), q.x, q.z); } return this.penale.t <= 0 || this.penale.persa; };
    const vinta = !this.penale.persa; G.svuotaNemici(); G.filmato = 'penale'; G.ui?.velo(true, 0.3); yield 0.5; this.penale = null; E.ristora(); G.vai(G.valle, qui.x, qui.z, qui.giro); this._mostraPosti(); this.r.libera(0); G.brano = null; for (const n of G.amici) n.affianca(); G.ui?.velo(false, 0.6); yield 0.5; G.filmato = null; w = this.chiedi({ tipo: vinta ? 'ricompensa' : 'messaggio', sopra: vinta ? 'Sei ancora vivo' : 'Penalità scontata', titolo: vinta ? 'Penalità superata' : 'Domani, allora', righe: [vinta ? 'Il Sistema non lo dirà, ma è colpito.' : 'La missione del giorno ti aspetta. Lei non si stanca.'], bottoni: [{ id: 'ok', testo: 'Ho capito', primo: true }] }); if (vinta) this.s.daiPunti(1);
  }

  // dove andare adesso: il varco aperto piu' adatto, la sala dopo, la fiamma del custode. null quando si combatte o si guarda un filmato
  dove() {
    const G = this.G, E = G.eroe, V = this.varco; if (G.filmato || E.morto || this.penale || this.tut || G.inLotta) return null; const f = this.fiamme.find((q) => q.boss && !q.fine && !q.attiva); if (f) return { p: f.p, su: 1.1, testo: 'La fiamma' };
    if (V) { if (V.stato !== 'cerca') return null; const d = V.dopo; if (!d) return null; const o = this._ing ||= V3(); o.set(d.ingresso.x, 0, d.ingresso.z); o.y = G.luogo.base(o.x, o.z); return { p: o, su: 1.5, testo: d.id === 'arena' ? 'Il custode' : 'Avanti' }; }
    if (G.luogo !== G.valle || !this.s.p.fatte.includes('occhi')) return null; const l = this.s.p.livello, peso = (v) => Math.abs(v.livello - l) * 26 + (v.livello > l + 3 ? 400 : 0) + E.distanza({ pos: v.p }) * 0.5 - (v === this._meta ? 24 : 0); let m = null, k = 1e9; for (const v of this.posti) if (v.vuole) { const q = peso(v); if (q < k) { k = q; m = v; } } this._meta = m; return m ? { p: m.p, su: 1.9, testo: `Varco ${m.rango}, livello ${m.livello}` } : null;
  }

  // ---------- a ogni passo ----------
  _invito() {
    const G = this.G, E = G.eroe; this.fare = null; if (G.filmato || E.morto) return null; if (this.penale) return { tasto: '', testo: `Resisti ancora ${Math.ceil(this.penale.t)} secondi` }; const T = this._lez; if (T) return T; if (G.ui?.occupata) return null;
    let o = null, m = 2.7; for (const f of this.fiamme) if (!f.fine && !f.attiva && f.prove > 0) { const d = E.distanza({ pos: f.p }); if (d < m) { m = d; o = f; } } if (o && (o.boss ? !G.inLotta : true) && E.libero) { this.fare = () => this.r.gira(o.boss ? this.richiama(o) : this.alVolo(o), o.boss ? 'film' : 'volo'); return { tasto: this.tasto('azione'), testo: 'Richiama', id: 'azione' }; }
    if (G.luogo === G.valle && !G.inLotta) for (const v of this.posti) if (v.vuole && v.apre > 0.8 && E.distanza({ pos: v.p }) < 3.4) { this.fare = () => this.entra(v); return { tasto: this.tasto('azione'), testo: `Entra. Varco di rango ${v.rango}, livello ${v.livello}`, id: 'azione' }; }
    if (this.s.p.punti > 0 && this.s.p.livello < 4 && !G.inLotta && !G.ui?.mezzo && this.tPunti > 0) return { tasto: this.tasto('menu'), testo: 'Dai i tuoi punti', id: 'menu' }; return null;
  }
  azione() { const f = this.fare; if (f && !this.G.filmato && !this.G.ui?.occupata) { this.fare = null; f(); } }
  aggiorna(dt, g) {
    const G = this.G, P = G.motore.post.uniforms; this.r.aggiorna(dt); P.uBuio.value = this.buio; this._lez = this._lezione(dt); if (G.luogo === G.valle) { this._posti(dt); this._gruppi(dt); this._lascia(); } this.varco?.aggiorna(dt); this._fiamme(g); for (const n of G.amici) n.aggiornaRitorno?.(dt); this._giorno(dt); this._coda(); this.tPunti = this.s.p.punti > 0 && !G.inLotta ? (this.tPunti ?? 14) - dt : 14; G.invito = this._invito();
  }
}
