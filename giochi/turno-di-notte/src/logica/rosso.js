// «Codice rosso»: un paziente vivo è bloccato in un reparto. Si corre a prenderlo, si sblocca la barella, lo si spinge fino all'ambulanza con l'orda addosso, e si riparte.
// Fasi: attesa → corri → spingi → carica → respiro → corri… ; se il cuore si ferma: perso → respiro. Due persi, o tutti a terra, ed è finita.
import { pesca } from './caso.js';
import { Barella } from './barella.js';
import { tracciaRotaia } from './rotaia.js';
import { offri, prendi } from './doti.js';
import { vivo } from './zombie.js';

const GRADI = Math.PI / 180;

// Dove può essere il paziente: centro della barella e da che parte guarda (gradi, come rotation.y; chi spinge sta dietro). `porte`: quelle da aprire per arrivare fuori.
export const POSTI = {
  ambulatorio_1: { stanza: 'ambulatorio', x: 7.5, z: -4.5, giro: 0, porte: ['p_ambulatorio'] },
  ambulatorio_2: { stanza: 'ambulatorio', x: 5.7, z: -3.9, giro: 0, porte: ['p_ambulatorio'] },
  caldaia_1: { stanza: 'caldaia', x: -7.6, z: -3.7, giro: 0, porte: ['p_caldaia'] },
  caldaia_2: { stanza: 'caldaia', x: -4.9, z: -4.0, giro: -45, porte: ['p_caldaia'] },
  farmacia_1: { stanza: 'farmacia', x: -7.0, z: -10.0, giro: 45, porte: ['p_caldaia', 'p_farmacia_s'] },
  farmacia_2: { stanza: 'farmacia', x: -8.8, z: -12.4, giro: 0, porte: ['p_caldaia', 'p_farmacia_s'] },
  farmacia_3: { stanza: 'farmacia', x: -8.8, z: -13.3, giro: 180, porte: ['p_farmacia_n', 'p_corridoio'], dal: 6 },
  radiologia_1: { stanza: 'radiologia', x: 9.0, z: -12.1, giro: 0, porte: ['p_ambulatorio', 'p_radiologia_s'] },
  radiologia_2: { stanza: 'radiologia', x: 6.6, z: -9.1, giro: -45, porte: ['p_ambulatorio', 'p_radiologia_s'] },
  degenza_1: { stanza: 'degenza', x: -5.2, z: -21.3, giro: -45, porte: ['p_degenza', 'p_corridoio'] },
  degenza_2: { stanza: 'degenza', x: -2.2, z: -22.8, giro: -90, porte: ['p_degenza', 'p_corridoio'] },
  degenza_3: { stanza: 'degenza', x: -1.6, z: -27.0, giro: 0, porte: ['p_scambio', 'p_operatoria', 'p_corridoio'] },
  operatoria_1: { stanza: 'operatoria', x: 2.8, z: -25.5, giro: 0, porte: ['p_operatoria', 'p_corridoio'] },
  operatoria_2: { stanza: 'operatoria', x: 7.9, z: -25.2, giro: -45, porte: ['p_operatoria', 'p_corridoio'] },
};
// Dietro l'ambulanza: da qui i soccorritori la girano e la caricano.
export const FINE = { x: -2.55, z: 14.0, giro: -35 * GRADI };
const AMBULANZA = { id: 'ambulanza_1', x: -2.6, z: 18.9, giro: 10 * GRADI, hx: 1.22, hz: 3.1 };
// Cose in mezzo alla strada, che in «Codice rosso» non ci sono: la scena non le disegna.
const TOLTI = ['asta_flebo_5'];
// Prime chiamate sempre nello stesso ordine, dal reparto più vicino al più lontano; poi a caso.
const GIRO_LARGO = ['ambulatorio', 'farmacia', 'radiologia', 'degenza', 'operatoria'];

// La pianta con il piazzale: l'ingresso è aperto e si esce fino all'ambulanza.
export function mappaRossa(mappa) {
  const vetro = (a, b) => ({ asse: 'x', q: 11, s: 0.14, a, b, y0: 0, y1: 2.16, prima: 'atrio', dopo: 'piazzale', finto: true }); // le due vetrate fisse: il passaggio libero è di un metro e sessanta
  return {
    ...mappa, stanze: [...mappa.stanze, { id: 'piazzale', nome: 'Piazzale', x0: -9.8, z0: 11, x1: 9.8, z1: 21.6, h: 40, aperto: true }],
    muri: [...mappa.muri, vetro(-1.6, -0.8), vetro(0.8, 1.6)],
    aperture: mappa.aperture.map(a => (a.id === 'e_ingresso' ? { ...a, tipo: 'varco', tra: ['piazzale', 'atrio'] } : a)),
    arredi: mappa.arredi.filter(a => !TOLTI.includes(a.id)), tolti: TOLTI,
    chiuse: ['e_atrio_so', 'e_atrio_se'],                     // le finestre che danno sul piazzale restano sbarrate
    recinto: { x0: -9.3, x1: 9.3, z1: 21.0, da: 11.3 },       // fin dove si può andare, fuori
    partenze: [[-0.7, 13.6, 0], [0.9, 14.1, 0.12], [-1.9, 12.9, -0.25], [2.2, 13.2, 0.3]].map(([x, z, sguardo]) => ({ x, z, sguardo })),
    // da dove arrivano quelli di fuori, dal buio attorno al piazzale
    bocche: [{ id: 'b_ovest', x: -13.5, z: 15.5, largo: 0.6, fondo: 2.5, giro: Math.PI / 2 }, { id: 'b_est', x: 13.5, z: 15.5, largo: 0.6, fondo: 2.5, giro: -Math.PI / 2 }, { id: 'b_strada', x: 2.5, z: 27, largo: 2.5, fondo: 0.6, giro: Math.PI, peso: 0.8 }],
  };
}

export class CodiceRosso {
  constructor(partita, rotaie) {
    const { config, mappa, squadra, spazio } = partita, k = config.rosso;
    Object.assign(this, { partita, k, rotaie: rotaie?.posti ? rotaie.posti : rotaie, r: partita.caso.missione, numero: 0, fase: 'attesa', t: k.tempi.attesa, tFase: 0, salvati: 0, persi: 0, doti: {}, posto: null, reparto: null, paziente: null, cuore: 1, tempoCuore: 1, strada: 0, daNascere: 0, tNascita: 0, regia: k.orda.regia.inizio, eccesso: 1, cadute: 0, visti: {}, attesi: [], perche: null });
    this.barella = new Barella(partita); this.ambulanza = { fase: 'qui', t: 0, d: 0 }; this.buio = { attivo: false, t: 0, fra: 0 }; this.scelte = new Map(); this.ultimi = []; this.conta = { guardia: 0, infermiera: 0, chirurgo: 0, primario: 0 };
    this.furgone = spazio.solidi.filter(s => s.id === AMBULANZA.id); this.mobile = null; partita.bocche = mappa.bocche; spazio.recinto = mappa.recinto;
    for (const p of squadra) { p.effetti = {}; p.siringhe = k.siringhe(squadra.length); }
    const [a, b] = k.orda.assi; for (const id in partita.entrate) if (!mappa.chiuse.includes(id)) partita.entrate[id].assi = a + Math.floor(this.r() * (b - a + 1));
  }

  // ---- quello che leggono gli altri ----
  get esposta() { return this.fase === 'spingi' ? this.barella : null; }               // la barella, quando gli zombie possono prendersela col paziente
  get persone() { return Math.min(4, this.partita.squadra.length); }
  get critico() { return (this.fase === 'corri' || this.fase === 'spingi') && this.cuore < this.k.cuore.critico; }
  get meta() { const b = this.barella; return this.fase === 'corri' ? { x: b.x, z: b.z } : this.fase === 'spingi' || this.fase === 'carica' ? { x: FINE.x, z: FINE.z } : null; } // dove bisogna andare
  get golosi() { return this.k.golosi; }
  // C'è ancora posto attorno al paziente per questo zombie?
  accoglie(z) { let n = 0; for (const o of this.partita.zombie) if (o !== z && o.preda && o.preda === o.suBarella && vivo(o) && Math.hypot(o.x - this.barella.x, o.z - this.barella.z) < 4) n++; return n < this.k.cuore.addosso(this.persone); }
  segna() {} riprendi() { this.barella.riprendi(); } mostra(u) { this.barella.mostra(u); }
  muovi(dt) { this.barella.muovi(dt); }

  cambia(fase, t = 0) { this.fase = fase; this.t = t; this.tFase = 0; this.partita.eventi.invia('fase', { fase, n: this.numero }); }

  // ---- un passo ----
  avanza(dt) {
    const { partita, k, barella: b } = this; this.t -= dt; this.tFase += dt;
    this.carte(dt); this.guidaAmbulanza(dt); this.luce(dt);
    switch (this.fase) {
      case 'attesa': case 'respiro': if (this.t <= 0) this.chiama(); break;
      case 'corri': case 'spingi':
        this.cuore -= dt / this.tempoCuore; if (this.cuore <= 0 && !this.riparte()) { this.perde(); break; }
        if (this.fase === 'spingi' && b.s >= b.lungo - 1e-6) this.arriva(); break;
      case 'carica': if (this.t <= 0) { b.togli(); this.cambia('respiro', k.tempi.respiro); } break;
      case 'perso':
        if (b.attiva && this.tFase >= k.tempi.rinasce) { const { x, z, giro } = b, c = this.paziente; b.togli(); partita.branco.rialza(c.corpo, c.sesso, x + Math.cos(giro) * 0.55, z - Math.sin(giro) * 0.55, giro + Math.PI / 2, this.numero); }
        if (this.t <= 0) { if (this.persi >= k.persiMassimi) this.finisce('persi'); else this.cambia('respiro', k.tempi.respiro * 0.5); } break;
    }
    if (partita.stato !== 'gioco') return; this.semina(dt);
    if (!partita.squadra.some(p => p.stato === 'vivo' || (p.stato === 'a_terra' && p.siringhe > 0))) this.finisce('squadra');
  }

  // ---- chiamata ----
  chiama(quale = null) {
    const { partita, k } = this, n = ++this.numero, id = quale ?? this.sceglie(n);
    const ci = partita.config.zombie.corpi, corpi = ['paziente1', 'paziente2', 'paziente3', 'paziente4'].filter(c => ci[c]), ultimo = this.paziente?.corpo, altri = corpi.length > 1 ? corpi.filter(c => c !== ultimo) : corpi, corpo = altri[Math.floor(this.r() * altri.length)]; // sul telefono ce ne sono meno
    this.ultimi.push(POSTI[id].stanza);
    this.attesi.length = 0; const boss = n % k.speciali.primario.ogni === 0; if (boss) this.attesi.push('primario'); for (const t of ['guardia', 'infermiera', 'chirurgo']) if (n === k.speciali[t].dal) this.attesi.push(t); // chi compare per la prima volta arriva di sicuro, allo sblocco
    if (n >= k.buio.dal && (n === k.buio.dal || this.r() < k.buio.quota)) this.buio.fra = k.buio.dopo[0] + this.r() * (k.buio.dopo[1] - k.buio.dopo[0]);
    this.prepara(n, id, { corpo, sesso: ci[corpo] });
  }

  // La chiamata numero n: porte aperte, paziente al suo posto, avviso per radio. (La usa anche chi vede la partita di un altro: src/rete/specchio.js.)
  prepara(n, id, paziente) {
    const { partita, k: { cuore: { corsa, spinta, fisso, largo } }, barella: b } = this, { stanza, porte } = POSTI[id]; for (const d of porte) partita.apri(d); const R = this.rotaia(id);
    Object.assign(this, { numero: n, posto: id, reparto: stanza, paziente, cuore: 1, strada: R.lungo, tempoCuore: fisso + (R.lungo / corsa + R.lungo / spinta) * largo(n) }); b.prepara(R, paziente);
    this.cambia('corri'); partita.eventi.invia('chiamata', { n, reparto: stanza, nome: partita.mappa.stanze.find(s => s.id === stanza).nome, tempo: this.tempoCuore, strada: R.lungo });
  }

  // Un posto in un reparto diverso dagli ultimi due.
  sceglie(n) {
    const r = this.r, reparto = GIRO_LARGO[n - 1] ?? pesca(Object.fromEntries([...new Set(Object.values(POSTI).map(p => p.stanza))].filter(s => !this.ultimi.slice(-2).includes(s)).map(s => [s, s === 'caldaia' ? 0.6 : 1])), r()), posti = Object.keys(POSTI).filter(id => POSTI[id].stanza === reparto && n >= (POSTI[id].dal ?? 0));
    return posti[Math.floor(r() * posti.length)];
  }

  // Le rotaie si preparano prima (strumenti/genera_rotaie.mjs); se una manca la si calcola adesso.
  rotaia(id) {
    const { spazio } = this.partita, p = POSTI[id], pronta = this.rotaie?.[id]; if (pronta) return tracciaRotaia.da(pronta.punti);
    const chiuse = p.porte.filter(d => spazio.porte[d]?.attivo); for (const d of chiuse) spazio.porta(d, true);
    const R = tracciaRotaia(spazio, { x: p.x, z: p.z, giro: p.giro * GRADI }, FINE); for (const d of chiuse) spazio.porta(d, false); return R;
  }

  // ---- spinta ----
  sblocca(persona) { if (this.fase !== 'corri') return; this.cambia('spingi'); this.partita.eventi.invia('sbloccata', { chi: persona?.id ?? null }); if (persona) this.barella.tiene(persona, 'dietro'); }

  // Uno zombie ha colpito il paziente.
  ferisci(z) {
    if (this.fase !== 'spingi') return; const quota = this.k.cuore.colpo(this.persone) * 0.75 ** (this.doti.coperta ?? 0) * (z.tipo === 'primario' ? 1.6 : 1); this.cuore -= quota; this.partita.eventi.invia('paziente_colpito', { p: [this.barella.x, 0.9, this.barella.z], cuore: this.cuore });
  }

  riparte() { if (!this.doti.defibrillatore) return false; this.doti.defibrillatore--; this.cuore = 0.35; this.partita.eventi.invia('defibrillato'); return true; }

  // ---- arrivo ----
  arriva() {
    const { partita, k } = this; this.dirigi(this.cuore < k.orda.regia.cuoreMale || this.cadute > this.persone / 2 ? 'male' : this.cuore > k.orda.regia.cuoreBene && !this.cadute ? 'bene' : null); this.salvati++; this.consegna(); this.ritornano();
    for (const p of partita.squadra) { this.scelte.set(p, { carte: offri(partita, p, this.r), t: k.tempi.carte, pensa: 0.8 + this.r() * 2.2 }); if (p.tipo !== 'collega') partita.eventi.invia('carte', { chi: p.id, carte: this.scelte.get(p).carte }); }
  }

  // Il paziente è all'ambulanza: lo caricano, e i soccorritori riempiono a tutti le tasche di colpi.
  consegna() {
    const { partita } = this; this.barella.lasciaTutti(); this.cambia('carica', this.k.tempi.carica); this.ambulanza.fase = 'carica'; this.ambulanza.t = 0; for (const p of partita.squadra) for (const a of p.armi.portate) p.armi.rifornisci(a);
    partita.eventi.invia('paziente_salvato', { n: this.numero, salvati: this.salvati, cuore: this.cuore }); partita.eventi.invia('rifornito', { chi: null });
  }

  // Chi è a terra si rialza, chi era morto torna con la squadra nuova dell'ambulanza.
  ritornano() {
    this.partita.squadra.forEach((p, i) => { if (p.stato === 'vivo') return; if (p.stato === 'morto') { const q = this.partita.mappa.partenze[i]; p.metti(q.x + 1.2, q.z + 0.6); } p.rialzati(0.6); });
  }

  // Quanto è dura la prossima chiamata, da com'è andata questa.
  dirigi(come) { const r = this.k.orda.regia; if (come) this.regia = Math.max(r.da, Math.min(r.a, this.regia * r[come])); this.cadute = 0; }

  perde() {
    this.dirigi('perso'); this.persi++; this.ultimi.pop(); this.piatto(); if (this.persi < this.k.persiMassimi) this.ritornano();
  }

  // Il cuore si è fermato.
  piatto() { const { k, barella: b } = this; this.cuore = 0; b.lasciaTutti(); b.v = 0; this.cambia('perso', k.tempi.perso); this.partita.eventi.invia('paziente_perso', { n: this.numero, persi: this.persi, restano: k.persiMassimi - this.persi }); }

  finisce(perche) {
    const { partita } = this; if (partita.stato !== 'gioco') return; partita.stato = 'morto'; this.perche = perche; for (const p of partita.squadra) { p.prossima = null; p.giocatore.corre = false; } this.barella.lasciaTutti();
    partita.eventi.invia('fine', this.conto(perche));
  }
  // com'è andata fin qui
  conto(perche) { const { partita } = this; return { perche, salvati: this.salvati, chiamata: this.numero, tempo: partita.tempo, squadra: partita.squadra.map(p => ({ id: p.id, nome: p.nome, uccisioni: p.giocatore.uccisioni, teste: p.giocatore.teste, rialzati: p.rialzi ?? 0 })) }; }

  // ---- carte ----
  carte(dt) {
    for (const [p, s] of this.scelte) {
      s.t -= dt; let i = p.premuti.carta != null && s.carte[p.premuti.carta] ? p.premuti.carta : null;
      if (i == null && p.tipo === 'collega' && (s.pensa -= dt) <= 0) i = Math.floor(this.r() * s.carte.length); if (i == null && s.t <= 0) i = 0;
      if (i != null) { this.scelte.delete(p); if (s.carte[i]) prendi(this.partita, p, s.carte[i]); }
    }
  }

  // ---- zombie ----
  ucciso(z, chi) { const t = chi?.effetto('trasfusione'); if (t && chi.stato === 'vivo') { const g = chi.giocatore; g.vita = Math.min(g.vitaMax, g.vita + t.vita); } }

  // Quanti devono essere vivi adesso.
  voluti() {
    const { k: { orda: o }, numero: n, fase } = this; let v = o.quanti(Math.max(1, n)) * o.gente[this.persone - 1] * o.ritmo[fase] * this.regia;
    if (fase === 'spingi') v *= this.tFase < o.assalto.dura ? o.assalto.per : 1 + o.onda.alta * Math.sin((this.tFase - o.assalto.dura) / o.onda.periodo * Math.PI * 2);
    const tetto = Math.min(this.partita.limite, this.partita.config.ondate.vivi); this.eccesso = Math.max(1, v / tetto) ** o.stretti; return Math.min(tetto, Math.round(v));
  }

  semina(dt) {
    const { partita, k, numero: n } = this; this.tNascita -= dt; if (this.tNascita > 0 || !n || this.fase === 'attesa') return; let vivi = 0; const c = this.conta; for (const t in c) c[t] = 0; for (const z of partita.zombie) if (vivo(z)) { vivi++; if (z.tipo) c[z.tipo]++; }
    const primo = this.fase === 'spingi' && this.tFase > 1.5 ? this.attesi[0] : null; if (!primo && vivi >= this.voluti()) return;
    const tipo = primo ?? this.tipo(c), z = partita.branco.nasci(n, { tipo }); if (!z) { this.tNascita = 0.3; return; }
    if (primo) this.attesi.shift(); if (tipo && !this.visti[tipo]) { this.visti[tipo] = true; partita.eventi.invia('speciale', { tipo, id: z.id, nome: k.speciali[tipo].nome, consiglio: k.speciali[tipo].consiglio }); }
    this.tNascita = k.orda.ogni(n) / k.orda.gente[this.persone - 1] / this.regia * (0.6 + 0.8 * partita.caso.ondate()) * (this.fase === 'spingi' && this.tFase < k.orda.assalto.dura ? 0.55 : 1);
  }

  tipo(c) {
    const { k: { speciali: s }, numero: n } = this, r = this.partita.caso.ondate() * 100; let q = 0;
    for (const t of ['guardia', 'infermiera', 'chirurgo']) { if (n < s[t].dal || (n === s[t].dal && !this.visti[t]) || c[t] >= s[t].insieme(n)) continue; q += s[t].peso(n); if (r < q) return t; }
    return null;
  }

  // ---- corrente ----
  luce(dt) {
    const { buio: q, partita, k } = this; if (q.attivo) { if ((q.t -= dt) <= 0) { q.attivo = false; partita.corrente = true; partita.eventi.invia('corrente'); } return; }
    if (q.fra > 0 && this.fase === 'spingi' && (q.fra -= dt) <= 0) { q.attivo = true; q.t = k.buio.dura[0] + this.r() * (k.buio.dura[1] - k.buio.dura[0]); partita.corrente = false; partita.eventi.invia('buio', { dura: q.t }); }
  }

  // ---- ambulanza ----
  // qui → carica → parte → via → torna → qui. `d`: quanti metri è lontana dal suo posto. Mentre si muove sposta chi ha davanti.
  guidaAmbulanza(dt) {
    const a = this.ambulanza, k = this.k.ambulanza; if (a.fase === 'qui') return; a.t += dt; const passa = (fase) => { a.fase = fase; a.t = 0; this.partita.eventi.invia('ambulanza', { fase }); };
    if (a.fase === 'carica') { if (a.t >= this.k.tempi.carica + k.ferma) { passa('parte'); this.stacca(true); } }
    else if (a.fase === 'parte') { const u = Math.min(1, a.t / k.parte); a.d = k.lontano * u * u; if (u >= 1) passa('via'); }
    else if (a.fase === 'via') { if (a.t >= k.via) passa('torna'); }
    else { const u = Math.min(1, a.t / k.torna); a.d = k.lontano * (1 - u) * (1 - u); if (u >= 1) { a.d = 0; this.stacca(false); passa('qui'); } }
    if (this.mobile) this.mobile.sposta(AMBULANZA.x + Math.sin(AMBULANZA.giro) * a.d, AMBULANZA.z + Math.cos(AMBULANZA.giro) * a.d, AMBULANZA.giro);
  }

  // Mentre viaggia il suo solido fermo si spegne e al suo posto ce n'è uno che si sposta.
  stacca(si) {
    const { mobili } = this.partita.spazio; for (const s of this.furgone) s.attivo = !si;
    if (si && this.furgone[0]) { const m = this.mobile = Object.assign(Object.create(Object.getPrototypeOf(this.furgone[0])), this.furgone[0], { id: 'ambulanza', attivo: true, hx: AMBULANZA.hx, hz: AMBULANZA.hz }); mobili.push(m); }
    else if (this.mobile) { mobili.splice(mobili.indexOf(this.mobile), 1); this.mobile = null; }
  }
}
