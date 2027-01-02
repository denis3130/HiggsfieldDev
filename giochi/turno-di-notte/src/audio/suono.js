// I suoni del gioco, con la sola Web Audio: voci in numero limitato, posizione nello spazio, muri in mezzo, riverbero di stanze vere.
//   const suono = await Suono.carica('assets/suoni/');          subito, senza clic: scarica e decodifica (armi e giocatore prima; il resto continua da solo: suono.tutto)
//   pulsante.onclick = () => suono.avvia();                     il browser fa partire l'audio solo dentro un clic o un tocco
//   suono.coperto = p => muroInMezzo(p);                        facoltativa: vero (o 0..1) se tra chi ascolta e il punto c'è un muro
//   suono.suona('pistola_sparo');  suono.suona('impatto_vetro', { p: [x, y, z], vol: 1, tono: 1, ritardo: 0 }) → { ferma(), vol(v), sposta(p), finita }
//       p può essere una funzione che dà il punto: il suono segue chi si muove.   chi: chiave di chi parla: ha una bocca sola, un verso nuovo ferma quello di prima.
//   const n = suono.ciclo('neon_ronzio', { p, vol: 1 });  n.vol(.3);  n.sposta(p);  n.ferma();
//   a ogni fotogramma: suono.ascolta([x, y, z], yaw, pitch);  suono.stanza(id);     quando cambia la vita: suono.salute(vita / vitaMax, danno / vitaMax)
//   suono.pausa(true): il mondo tace e resta fermo dov'è, i menu si sentono.   suono.taci(): via i rumori ancora in aria (partita nuova dal menu di pausa).
// Distanze in metri; yaw 0 guarda a nord (-z), positivo = antiorario visto dall'alto.

const TELEFONO = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const MARGINE = .15;                       // ogni ciclo ha 0,15 s in più prima e dopo il giro (lo scrive strumenti/suoni/taglio.py)
const BUS = ['armi', 'effetti', 'ambiente', 'testa', 'interfaccia'];
const META = .72;                          // volume delle due copie, a sinistra e a destra, di un fondo
const PRIMA = ['sparo', 'meccanica', 'giocatore', 'testa', 'interfaccia', 'eco'];
const FERMO = 1e-4;                        // velocità di una voce in pausa (certi browser prendono lo zero per uno)
const STORTO = 1e-3;                       // chi ascolta è girato di un millesimo: così una luce non gli sta mai esattamente di fianco (vedi montaFondo)

// Quanto ogni famiglia di suoni va nel riverbero, quante voci dello stesso nome insieme, quanto cambiano da sole tono e volume (così non suonano mai uguali).
const FAMIGLIE = {
  sparo: { bus: 'armi', eco: .55, insieme: 5, varia: .025 }, meccanica: { bus: 'armi', eco: .07, insieme: 3, varia: .02 },
  giocatore: { bus: 'testa', eco: .12, insieme: 3, varia: .03 }, testa: { bus: 'testa', eco: 0, insieme: 2, varia: 0 }, passo: { bus: 'effetti', eco: .12, insieme: 4, varia: .05 },
  impatto: { bus: 'effetti', eco: .3, insieme: 4, varia: .06 }, zombie: { bus: 'effetti', eco: .3, insieme: 5, varia: .04 },
  mondo: { bus: 'effetti', eco: .35, insieme: 4, varia: .02 }, ambiente: { bus: 'ambiente', eco: 0, insieme: 2, varia: 0 },
  interfaccia: { bus: 'interfaccia', eco: 0, insieme: 3, varia: 0 },
};
// Quale stanza vera risponde in ogni stanza del gioco; le altre usano 'eco_stanza'.
const ECHI = { corridoio: 'eco_corridoio', trasversale: 'eco_corridoio', atrio: 'eco_sala', degenza: 'eco_sala', operatoria: 'eco_sala' };

const stringi = (v, a, b) => Math.min(b, Math.max(a, v));
const CURVA = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, m = Math.abs(x); return m < .75 ? x : Math.sign(x) * (.75 + .25 * Math.tanh((m - .75) / .25)); });      // dritta fino a tre quarti, poi si piega
const CAMPIONI = new Float32Array(32);
const MUTO = { ferma() {}, vol() {}, sposta() {}, finita: true };

export class Suono {
  static async carica(dir = 'assets/suoni/', { telefono = TELEFONO } = {}) {
    const indice = await fetch(dir + 'indice.json').then(r => r.json()).catch(() => { console.error(`suoni: ${dir}indice.json non si legge, si gioca senza audio`); return {}; });
    const s = new Suono(dir, indice, telefono), nomi = Object.keys(indice), subito = nomi.filter(n => PRIMA.includes(indice[n].tipo));
    await s.prepara(subito);
    s.tutto = s.prepara(nomi.filter(n => !subito.includes(n))).then(() => { s.scaricati = {}; if (s.mancanti.length) console.warn('suoni: non caricati', s.mancanti); });      // promessa: finita quando c'è anche l'ultimo
    return s;
  }

  constructor(dir, indice, telefono) {
    Object.assign(this, { dir, indice, telefono, contesto: null, coperto: null, voci: [], cicli: [], scaricati: {}, fatti: 0, mancanti: [], ultima: {}, regole: { generale: 1, effetti: 1, ambiente: 1 }, posto: [0, 1.65, 0], yaw: 0, inPausa: false, prossimoGiro: 0, vita: 1, sveglia: -1e4, avvisati: new Set() });
    this.quanti = Object.values(indice).reduce((n, v) => n + v.file.length, 0); this.tracce = {};
  }

  get pronti() { return this.quanti ? this.fatti / this.quanti : 1; }      // 0..1, per la barra di caricamento

  // ---- caricamento ----------------------------------------------------------------------------------------------------------------
  async prepara(nomi) {
    const coda = nomi.flatMap(n => this.indice[n].file.map((f, k) => [n, f, k])), lavora = async () => { for (let c; (c = coda.shift());) await this.leggi(...c); };
    for (const [, f] of coda) this.intero(f.split('#')[0]).catch(() => {});       // i file partono tutti insieme
    await Promise.all(Array.from({ length: this.telefono ? 4 : 8 }, lavora));
  }

  // I suoni stanno uno dietro l'altro in pochi file grandi, e l'indice dice da che byte a che byte: «armi.mp3#0-14021». Un nome senza tratto è un file intero.
  async tratto(nome) { const [file, pezzo = '0'] = nome.split('#'); return (await this.intero(file)).slice(...pezzo.split('-')); }

  intero(file) { return this.scaricati[file] ??= this.scarica(file); }

  // Se la rete cade si riprova; se la lunghezza non torna, il browser ha tenuto da parte il file di una versione vecchia, e lo si richiede da capo.
  async scarica(file) {
    const lungo = Math.max(...Object.values(this.indice).flatMap(v => v.file).filter(f => f.startsWith(file + '#')).map(f => +f.split('-')[1]));
    for (let k = 0; ; k++) try {
      const r = await fetch(this.dir + file, k ? { cache: 'reload' } : {}), d = await r.arrayBuffer(); if (!r.ok || (lungo > 0 && d.byteLength !== lungo)) throw new Error(file); return d;
    } catch (e) { if (k === 3) throw e; await new Promise(f => setTimeout(f, 300 * 3 ** k)); }
  }

  async leggi(nome, file, k) {
    const voce = this.indice[nome], fondo = voce.tipo === 'ambiente', hz = this.telefono ? (fondo ? 24000 : PRIMA.includes(voce.tipo) ? 44100 : 32000) : fondo ? 32000 : 44100;
    try {
      const audio = await decodifica(await this.tratto(file), hz);
      (this.tracce[nome] ??= [])[k] = { audio, inizio: voce.ciclo || voce.tipo === 'eco' ? 0 : attacco(audio), giro: voce.ciclo ? voce.giro[k] : 0 };
    } catch { this.mancanti.push(file); }
    this.fatti++;
    if (this.contesto && voce.tipo === 'eco') this.montaEco(nome);
  }

  // ---- accensione -----------------------------------------------------------------------------------------------------------------
  // Va chiamata dentro un clic o un tocco. «contesto» serve solo alle prove (un OfflineAudioContext).
  avvia(contesto = null) {
    if (this.contesto) { this.riprendi(); return; }
    if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone: si sente anche con la levetta su silenzioso
    const c = this.contesto = contesto ?? new AudioContext({ latencyHint: 'interactive' }), nodo = v => { const g = c.createGain(); g.gain.value = v; return g; };
    // i rumori di fuori passano dall'ovatta (si chiude quando si sta male), quelli del proprio corpo no; insieme fanno il mondo, che in pausa tace;
    // in fondo un limitatore, perché due spari insieme non gracchino, e un argine che arrotonda quel poco che gli scappa
    this.fuori = nodo(1); this.spia = c.createAnalyser(); this.spia.fftSize = CAMPIONI.length; this.mondo = nodo(this.inPausa ? 0 : 1); this.uscita = nodo(1); this.compensa = nodo(.88); this.argine = c.createWaveShaper(); this.argine.curve = CURVA;
    this.acuti = Math.min(20000, c.sampleRate / 2); this.montaFondo(); this.spia.connect(this.mondo).connect(this.uscita); this.compensa.connect(this.argine).connect(c.destination);
    if (!this.telefono) c.createPanner().panningModel = 'HRTF';             // fa caricare subito al browser le misure delle orecchie, se no il primo verso si perde
    this.bus = {}; this.giu = {};
    for (const b of BUS) { this.bus[b] = nodo(1); this.giu[b] = nodo(1); this.bus[b].connect(this.giu[b]).connect(b === 'interfaccia' ? this.uscita : b === 'testa' ? this.mondo : this.fuori); }
    this.manda = nodo(1); this.echi = {}; for (const n in this.indice) if (this.indice[n].tipo === 'eco' && this.tracce[n]) this.montaEco(n);
    this.volumi(this.regole);
    if (contesto) return;
    document.addEventListener('visibilitychange', () => document.hidden ? c.suspend() : this.riprendi());
    for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, () => this.riprendi(), { capture: true, passive: true });
    this.riprendi();
  }

  // Ovatta e limitatore hanno memoria: basta che gli arrivi una volta qualcosa che non è un numero (a certi motori scappa quando un suono sta esattamente
  // di fianco a chi ascolta) e tacciono per sempre. «ascolta» se ne accorge e qui si rifanno nuovi.
  montaFondo() {
    const c = this.contesto; for (const n of [this.fuori, this.uscita, this.ovatta, this.limite]) n?.disconnect();
    this.ovatta = c.createBiquadFilter(); this.ovatta.type = 'lowpass'; this.ovatta.Q.value = .4; this.ovatta.frequency.value = this.sordo;
    this.limite = c.createDynamicsCompressor(); for (const [k, v] of Object.entries({ threshold: -6, knee: 0, ratio: 20, attack: .002, release: .16 })) this.limite[k].value = v;
    this.fuori.connect(this.ovatta).connect(this.spia); this.uscita.connect(this.limite).connect(this.compensa);
  }

  riprendi() {
    if (!this.contesto || document.hidden || this.contesto.state === 'running') return;
    this.sveglia = performance.now(); this.contesto.resume().catch(() => {});
  }

  // Le voci si fermano dove sono e poi riprendono da lì; dopo la morte si ricomincia da sani.
  pausa(si) {
    if (!si && this.vita <= 0) this.salute(1); if (si === this.inPausa) return; this.inPausa = si; if (!this.contesto) return;
    this.riprendi(); const t = this.contesto.currentTime; this.mondo.gain.setTargetAtTime(si ? 0 : 1, t, .03);
    for (const v of [...this.voci, ...this.cicli.flatMap(c => c.voci)]) if (v.fam.bus !== 'interfaccia') { const r = v.s.playbackRate; r.cancelScheduledValues(t); r.setValueAtTime(si ? FERMO : v.tono, si ? t + .15 : t); }
  }

  taci() { for (const v of this.voci) if (v.fam.bus !== 'interfaccia') this.spegni(v, .05); }

  volumi(regole) {
    Object.assign(this.regole, regole); if (!this.contesto) return;
    const r = this.regole, t = this.contesto.currentTime, metti = (g, v) => g.gain.setTargetAtTime(v, t, .03);
    metti(this.uscita, r.generale); metti(this.bus.armi, r.effetti); metti(this.bus.effetti, r.effetti); metti(this.bus.testa, r.effetti); metti(this.bus.interfaccia, r.effetti); metti(this.bus.ambiente, r.ambiente);
  }

  // ---- riverbero ------------------------------------------------------------------------------------------------------------------
  montaEco(nome) {
    const c = this.contesto, conv = c.createConvolver(), entra = c.createGain(), { audio } = this.tracce[nome][0];
    conv.buffer = risposta(c, audio, this.telefono ? 1.1 : 2.4); entra.gain.value = 0;
    this.manda.connect(entra).connect(conv).connect(this.fuori); this.echi[nome] = entra; this.apriEco();
  }

  // Cambia la stanza che risponde: si chiude solo l'ingresso, così la coda di uno sparo fatto prima della porta finisce nella stanza sua.
  stanza(id) { if (id === this.dove) return; this.dove = id; if (this.contesto) this.apriEco(); }

  apriEco() { const t = this.contesto.currentTime, vera = ECHI[this.dove] ?? 'eco_stanza'; for (const n in this.echi) this.echi[n].gain.setTargetAtTime(n === vera ? 1 : 0, t, .12); }

  // ---- voci -----------------------------------------------------------------------------------------------------------------------
  // Quanto arriva da un punto: volume che cala con la distanza (un po' meno che all'aperto: siamo tra muri), acuti che si perdono, muri che coprono.
  arrivo(p, raggio) {
    const d = Math.hypot(p[0] - this.posto[0], p[1] - this.posto[1], p[2] - this.posto[2]), muro = this.coperto && d < raggio ? stringi(Number(this.coperto(p)), 0, 1) : 0;
    return { vol: Math.max(1, d) ** -.85 * (1 - Math.min(1, d / raggio) ** 4) ** 2 * (1 - .55 * muro), eco: Math.max(1, d) ** -.4 * (1 - Math.min(1, d / raggio) ** 4) * (1 - .4 * muro), taglio: Math.min(this.acuti, Math.max(6000, 20000 - 500 * d) * .05 ** muro) };
  }

  // Monta una voce: sorgente → filtro → volume → posizione → bus, con una parte che va nel riverbero.
  monta(nome, traccia, { p, vol, tono, ciclo, quando, da }) {
    const c = this.contesto, voce = this.indice[nome], fam = FAMIGLIE[voce.tipo], a = p ? this.arrivo(p, voce.raggio) : { vol: 1, eco: 1, taglio: this.acuti };
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), e = c.createGain(), v = { nome, voce, fam, p, s, f, g, e, base: vol, tono, quando, finita: false };
    s.buffer = traccia.audio; s.playbackRate.value = tono; f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = a.taglio;
    v.livello = vol * voce.vol * a.vol; g.gain.value = v.livello; e.gain.value = vol * voce.vol * a.eco * fam.eco;
    s.connect(f).connect(g); if (fam.eco) f.connect(e).connect(this.manda);
    if (p) {
      const n = v.n = c.createPanner(); n.panningModel = this.telefono ? 'equalpower' : 'HRTF'; n.rolloffFactor = 0; metti(n, p); g.connect(n).connect(this.bus[fam.bus]);
    } else g.connect(this.bus[fam.bus]);
    if (ciclo) { s.loop = true; s.loopStart = MARGINE; s.loopEnd = MARGINE + traccia.giro; }
    s.onended = () => { v.finita = true; for (const n of [s, f, g, e, v.n]) n?.disconnect(); this.voci = this.voci.filter(z => z !== v); };
    s.start(quando, da); v.durata = (traccia.audio.duration - da) / tono; return v;
  }

  suona(nome, { p: dove = null, vol = 1, tono = 1, ritardo = 0, variante = null, chi = null } = {}) {
    const c = this.contesto, voce = this.indice[nome], tracce = this.tracce[nome]?.filter(Boolean); if (!voce) this.sbagliato(nome, 'non esiste');
    if (!tracce?.length || !this.sveglio() || (this.inPausa && voce.tipo !== 'interfaccia')) return MUTO;
    const segue = typeof dove === 'function' ? dove : null, p = segue ? segue() : dove;
    if (p && Math.hypot(p[0] - this.posto[0], p[1] - this.posto[1], p[2] - this.posto[2]) > voce.raggio) return MUTO;
    const fam = FAMIGLIE[voce.tipo], n = tracce.length; let k = variante ?? Math.floor(Math.random() * n); if (variante === null && n > 1 && k === this.ultima[nome]) k = (k + 1 + Math.floor(Math.random() * (n - 1))) % n;
    this.ultima[nome] = k;
    if (chi !== null) for (const v of this.voci) if (v.chi === chi) this.spegni(v, .06);
    // le voci sono poche: tante con lo stesso nome quante ne dice la famiglia, e in tutto 32 (18 sul telefono)
    const livello = vol * voce.vol * (p ? this.arrivo(p, voce.raggio).vol : 1), uguali = this.voci.filter(v => v.nome === nome); if (!Number.isFinite(livello * tono + ritardo)) { this.sbagliato(nome, 'chiesto con un posto o un volume che non è un numero'); return MUTO; }
    if (uguali.length >= fam.insieme && !this.sgombra(uguali, voce, livello) || this.voci.length >= (this.telefono ? 18 : 32) && !this.sgombra(this.voci, voce, livello)) return MUTO;
    const caso = () => Math.random() * 2 - 1, quando = c.currentTime + ritardo, v = this.monta(nome, tracce[k], { p, vol: vol * 10 ** (caso() * fam.varia), tono: tono * (1 + caso() * fam.varia), quando, da: tracce[k].inizio });
    v.segue = segue; v.chi = chi; this.voci.push(v); if (voce.tipo === 'sparo' && (!p || v.livello > .3)) this.abbassa(quando);
    return { ferma: (sfuma = .04) => this.spegni(v, sfuma), vol: x => this.livella(v, x), sposta: q => { if (v.p && !v.finita) { v.p = q; v.segue = null; metti(v.n, q); this.aggiorna(v); } }, get finita() { return v.finita; } };
  }

  // Con l'audio fermo (scheda nascosta, pausa) i suoni si perdono; quelli chiesti nello stesso clic che lo accende, no.
  sveglio() { const c = this.contesto; return !!c && (c.state === 'running' || !!c.startRendering || performance.now() - this.sveglia < 600); }

  sbagliato(nome, perche) { if (!this.avvisati.has(nome)) { this.avvisati.add(nome); console.warn(`suoni: «${nome}» ${perche}`); } }

  // Toglie la voce che conta meno: per importanza, per volume, per quanto le resta da dire. Se conta meno di tutte quella nuova, resta fuori lei (falso).
  sgombra(voci, voce, livello) {
    const t = this.contesto.currentTime, conta = v => v.voce.peso + Math.min(1, v.livello) - stringi((t - v.quando) / (v.durata + .01), 0, 1) * .7, meno = voci.reduce((a, b) => conta(a) < conta(b) ? a : b);
    if (conta(meno) > voce.peso + Math.min(1, livello)) return false;
    this.spegni(meno, .04); return true;
  }

  spegni(v, sfuma) {
    if (v.finita || v.chiude) return; const t = this.contesto.currentTime; v.chiude = true; this.voci = this.voci.filter(z => z !== v);
    if (t < v.quando) { v.s.stop(v.quando); return; }                       // era in attesa: non comincia nemmeno
    v.g.gain.setTargetAtTime(0, t, sfuma / 3); v.e.gain.setTargetAtTime(0, t, sfuma / 3); v.s.stop(t + sfuma * 1.6);
  }

  livella(v, x) { if (v.finita || v.chiude) return; v.base = x; this.aggiorna(v); }

  aggiorna(v) {
    if (v.finita || v.chiude) return;
    const a = v.p ? this.arrivo(v.p, v.voce.raggio) : { vol: v.mezzo ? META : 1, eco: 1, taglio: this.acuti }, t = this.contesto.currentTime; v.livello = v.base * v.voce.vol * a.vol;
    v.g.gain.setTargetAtTime(v.livello, t, .06); v.e.gain.setTargetAtTime(v.base * v.voce.vol * a.eco * v.fam.eco, t, .06); v.f.frequency.setTargetAtTime(a.taglio, t, .06);
  }

  // Dopo uno sparo l'ambiente si fa da parte e gli altri rumori calano un attimo: così lo sparo sembra forte anche a volume basso.
  abbassa(t) { for (const [b, quanto, tiene, torna] of [['ambiente', .3, .3, .55], ['effetti', .6, .07, .12]]) { const g = this.giu[b].gain; g.cancelScheduledValues(t); g.setTargetAtTime(quanto, t, .008); g.setTargetAtTime(1, t + tiene, torna); } }

  // ---- cicli ----------------------------------------------------------------------------------------------------------------------
  // Un ciclo esiste anche quando non suona: ogni quarto di secondo suonano davvero solo i più forti (i neon sono decine). Senza «p» è un fondo: due copie
  // sfasate, a sinistra e a destra, così sta tutto intorno.
  ciclo(nome, { p = null, vol = 1, tono = 1 } = {}) {
    if (!this.indice[nome]) { this.sbagliato(nome, 'non esiste'); return MUTO; }
    const c = { nome, p, base: vol, tono, voci: [], ferma: () => { this.cicli = this.cicli.filter(z => z !== c); this.zitto(c); }, vol: x => { c.base = x; for (const v of c.voci) this.livella(v, x); }, sposta: q => { c.p = q; for (const v of c.voci) { v.p = q; metti(v.n, q); } } };
    this.cicli.push(c); this.prossimoGiro = 0; return { ferma: c.ferma, vol: c.vol, sposta: c.sposta };
  }

  zitto(c) { for (const v of c.voci) this.spegni(v, .35); c.voci = []; }

  attacca(c) {
    const tracce = this.tracce[c.nome]?.filter(Boolean); if (!tracce?.length) return;
    const x = tracce[Math.floor(Math.random() * tracce.length)], caso = Math.random() * x.giro, ora = this.contesto.currentTime;
    c.voci = (c.p ? [0] : [-1, 1]).map((lato, i) => {
      const v = this.monta(c.nome, x, { p: c.p, vol: c.base, tono: c.tono, ciclo: true, quando: ora, da: MARGINE + (caso + i * x.giro * .47) % x.giro }), pieno = v.g.gain.value * (lato ? META : 1);
      v.g.gain.setValueAtTime(0, ora); v.g.gain.setTargetAtTime(pieno, ora, .15);
      if (lato) { const s = this.contesto.createStereoPanner(); s.pan.value = lato * .85; v.g.disconnect(); v.g.connect(s).connect(this.bus[v.fam.bus]); v.mezzo = true; }
      return v;
    });
  }

  regolaCicli() {
    const posti = this.telefono ? 5 : 10, forza = c => c.p ? this.arrivo(c.p, this.indice[c.nome].raggio).vol * c.base : c.base ? 9 : 0;
    this.cicli.map(c => ({ c, f: forza(c) })).sort((a, b) => b.f - a.f).forEach(({ c, f }, i) => {
      const deve = f > .004 && i < posti; if (deve && !c.voci.length) this.attacca(c); else if (!deve && c.voci.length) this.zitto(c); else for (const v of c.voci) if (v.p) this.aggiorna(v);
    });
  }

  // ---- ogni fotogramma ------------------------------------------------------------------------------------------------------------
  ascolta(p, yaw = 0, pitch = 0) {
    this.posto = [p[0], p[1], p[2]]; this.yaw = yaw; const c = this.contesto; if (!c) return;
    const l = c.listener, cp = Math.cos(pitch), sp = Math.sin(pitch), s = Math.sin(yaw + STORTO), k = Math.cos(yaw + STORTO), avanti = [-s * cp, sp, -k * cp], alto = [s * sp, cp, k * sp];
    if (l.positionX) { [l.positionX, l.positionY, l.positionZ].forEach((q, i) => { q.value = p[i]; }); [l.forwardX, l.forwardY, l.forwardZ].forEach((q, i) => { q.value = avanti[i]; }); [l.upX, l.upY, l.upZ].forEach((q, i) => { q.value = alto[i]; }); }
    else { l.setPosition(...p); l.setOrientation(...avanti, ...alto); }
    if (this.inPausa) return; for (const v of this.voci) if (v.segue) metti(v.n, v.p = v.segue());
    const t = c.currentTime; if (t < this.prossimoGiro) return; this.prossimoGiro = t + .2;
    this.spia.getFloatTimeDomainData(CAMPIONI); if (!Number.isFinite(CAMPIONI[0])) this.montaFondo();
    this.regolaCicli(); for (const v of this.voci) if (v.p && v.durata > .5) this.aggiorna(v);     // i suoni lunghi seguono chi si sposta e i muri che si mettono in mezzo
    this.batti(t);
  }

  // ---- stare male -----------------------------------------------------------------------------------------------------------------
  // vita 0..1: sotto metà il mondo si ovatta e si sente il cuore, sempre più in fretta; a ogni colpo preso (danno 0..1) fischiano piano le orecchie.
  salute(vita, danno = 0) {
    if (!Number.isFinite(vita) || !danno && Math.abs(vita - this.vita) < .01) return; this.vita = vita; if (!this.contesto) return;
    this.ovatta.frequency.setTargetAtTime(this.sordo, this.contesto.currentTime, danno ? .02 : .5);
    if (danno > 0) this.suona('fischio', { vol: stringi(.35 + danno, 0, 1) * (.4 + .6 * this.male) });
  }

  get male() { return stringi((.5 - this.vita) / .5, 0, 1); }                       // 0 = sta bene, 1 = sta morendo
  get sordo() { return this.acuti * (1500 / this.acuti) ** this.male; }             // fin dove si sentono gli acuti, in hertz

  batti(t) {
    if (this.vita >= .5 || this.vita <= 0 || t < (this.battito ?? 0)) return;
    this.suona('cuore', { vol: .45 + .55 * this.male }); this.battito = t + 60 / (82 + 58 * this.male);
  }
}

// Decodifica fuori dal contesto che suona: si può fare prima del clic, e a frequenza ridotta dove gli acuti non servono (meno memoria).
const LETTORI = {};
function decodifica(dati, hz) {
  try { LETTORI[hz] ??= new OfflineAudioContext(1, 1, hz); } catch { LETTORI[hz] = new OfflineAudioContext(1, 1, 44100); }
  return LETTORI[hz].decodeAudioData(dati);
}

// Gli mp3 cominciano con un attimo di silenzio, diverso per ogni browser: qui si trova dove comincia davvero il suono.
function attacco(audio) {
  const x = audio.getChannelData(0), n = Math.min(x.length, Math.round(audio.sampleRate * .12)); let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  for (let i = 0; i < n; i++) if (Math.abs(x[i]) > m * .02) return Math.max(0, i / audio.sampleRate - .0015);
  return 0;
}

// La risposta all'impulso senza il silenzio davanti, lunga quanto serve, con la fine sfumata e alla frequenza dell'uscita (il convolutore non ne accetta altre).
function risposta(c, audio, lunga) {
  const q = audio.sampleRate / c.sampleRate, da = attacco(audio) * audio.sampleRate, n = Math.floor(Math.min((audio.length - da - 1) / q, lunga * c.sampleRate)), r = c.createBuffer(audio.numberOfChannels, n, c.sampleRate);
  for (let k = 0; k < audio.numberOfChannels; k++) {
    const a = audio.getChannelData(k), b = r.getChannelData(k);
    for (let i = 0; i < n; i++) { const x = da + i * q, j = Math.floor(x); b[i] = (a[j] + (a[j + 1] - a[j]) * (x - j)) * Math.min(1, (n - i) / (n * .25)); }
  }
  return r;
}

function metti(panner, p) { if (panner.positionX) { panner.positionX.value = p[0]; panner.positionY.value = p[1]; panner.positionZ.value = p[2]; } else panner.setPosition(...p); }
