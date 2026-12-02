// La lotta 3 contro 3: fisica sul piano z=0, mosse a fotogrammi, combo automatiche, scatto che insegue, lampo,
// aiuti e cambi, barra a livelli, super e ultra con primi piani, K.O. con volo contro lo sfondo, timer.
import { THREE } from './stile.js';
import { CFG, MOSSE, LODI } from './config.js';
import { Figura, applicaPosa, mescola, PER_ID } from './lottatori.js';
import { POSE } from './pose.js';
import { FiguraModello, PRONTI } from './modelli.js';

const AZIONABILI = new Set(['idle', 'cammina', 'aria', 'corsa']);
const ANIME = new Set(['attacco', 'aiuto', 'colpito', 'lanciato', 'scatto', 'insegui', 'lampo', 'ingresso', 'parata', 'indietro', 'volo-ko']);
const segno = (v) => (v >= 0 ? 1 : -1);
const ombraGeo = new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2);
const ombraMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });

class Lottatore {
  constructor(scena, scelta, lato, idx) {
    this.def = PER_ID[scelta.id]; this.id = scelta.id; this.scelta = scelta; this.lato = lato; this.idx = idx;
    const pal = this.def.colori[scelta.colore ?? 0] ?? this.def.colori[0];
    if (this.def.modello && PRONTI[this.def.modello]) { this.fig = new FiguraModello(PRONTI[this.def.modello], { altezza: 1.86 * (this.def.corpo.scala ?? 1), tinta: pal.tinta ?? null }); this.fig.pal = pal; this.modello = true; }
    else this.fig = new Figura(scelta.id, scelta.colore ?? 0);
    this.energia = new THREE.Color(this.fig.pal.energia);
    this.scala = this.def.corpo.scala ?? 1; this.altezza = 1.86 * this.scala; this.massa = this.def.corpo.massa ?? 1;
    this.molt = { brakk: 1.14, mira: 0.92, lio: 0.96, nadia: 1.0, vex: 1.02, arden: 1.0 }[this.id] ?? 1;
    this.vel = { brakk: 0.85, mira: 1.18, lio: 0.95, nadia: 1.08, vex: 1.05, arden: 1.0 }[this.id] ?? 1;
    this.vita = CFG.vitaMax; this.rec = 0; this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.verso = lato === 1 ? 1 : -1;
    this.stato = 'fuori'; this.t = 0; this.mossa = null; this.mt = 0; this.haColpito = false; this.stord = 0; this.extra = 1; this.invul = 0;
    this.buf = null; this.posa = { ...POSE.guardia }; this.inSx = 0; this.schianto = false; this.passo = 0;
    this.ombra = new THREE.Mesh(ombraGeo, ombraMat); this.ombra.scale.setScalar(this.scala * (0.8 + this.massa * 0.2));
    scena.add(this.fig.radice); scena.add(this.ombra); this.mostra(false);
  }
  mostra(si) { this.fig.radice.visible = si; this.ombra.visible = si; }
  cambiaStato(s) { if (this.stato !== s) { this.stato = s; this.t = 0; } }
  get inAria() { return this.y > 0.02 || this.vy > 0; }
  get vivo() { return this.vita > 0; }
}

export class Lotta {
  constructor({ scena, fx, regia, ui, audio, arena, squadre, modo, comandi, ia }) {
    Object.assign(this, { scena, fx, regia, ui, audio, arena, modo, comandi, ia });
    this.lati = [1, 2].map((lato) => ({ lato, membri: squadre['p' + lato].map((s, i) => new Lottatore(scena, s, lato, i)), attivo: 0, barra: modo === 'allenamento' && lato === 1 ? CFG.barraMax : 0, cd: [0, 0, 0], combo: { colpi: 0, danno: 0, visibile: false, t: 0 }, tieni: { A1: 0, A2: 0 }, lode: 0 }));
    this.timer = CFG.timer; this.tf = 0; this.arresto = 0; this.proiettili = []; this.copione = null; this.attesa = 0; this.congela = false;
    this.fase = 'intro'; this.fine = null; this.fotogramma = 0; this.statistiche = { combo: 0, danni: [0, 0] };
    this.copione = this.inizio();
  }
  attivo(lato) { const s = this.lati[lato - 1]; return s.membri[s.attivo]; }
  avversario(f) { return this.attivo(f.lato === 1 ? 2 : 1); }
  squadra(f) { return this.lati[f.lato - 1]; }

  // ---------------- copioni (sequenze a tempo) ----------------
  *inizio() {
    const a = this.attivo(1), b = this.attivo(2);
    for (const [f, x] of [[a, -3.2], [b, 3.2]]) { f.x = x; f.y = 0; f.verso = x < 0 ? 1 : -1; f.cambiaStato('intro'); f.mostra(true); }
    this.congela = true; this.ui.hud.mostra(true);
    for (const f of [a, b]) { this.regia.riprendi('primo', 62, { figura: f }); f.cambiaStato('intro'); this.audio?.suona('vento', 0.5); yield 62; }
    this.regia.libera(); a.cambiaStato('idle'); b.cambiaStato('idle');
    this.ui.banner('PRONTI', { stile: 'pronti', durata: 1100 }); yield CFG.inizio.pronti;
    this.ui.banner('VIA!', { stile: 'via', durata: 650 }); this.audio?.suona('colpo', 0.4, 0.6); yield CFG.inizio.via;
    this.congela = false; this.fase = 'lotta';
  }
  *koSequenza(perdente, vincitore) {
    const sq = this.squadra(perdente); this.congela = true; this.fase = 'ko'; this.spegniRaggi();
    const prossimo = sq.membri.findIndex((m) => m.vivo && m !== perdente);
    this.regia.riprendi('ko', CFG.ko.fermo, { figura: perdente, da: segno(perdente.x - vincitore.x) });
    this.fx.lampo('#fff', 8, 0.75); this.audio?.suona('tuono', 0.7); this.fx.linee(CFG.ko.fermo);
    if (prossimo < 0) this.ui.banner('K.O.', { stile: 'ko', durata: 1500 });
    yield CFG.ko.fermo;
    // il perdente vola contro lo sfondo, che si rompe
    perdente.cambiaStato('volo-ko'); const x0 = perdente.x, y0 = perdente.y, dir = segno(perdente.x - vincitore.x);
    for (let i = 1; i <= CFG.ko.volo; i++) {
      const k = i / CFG.ko.volo; perdente.x = x0 + dir * 2.2 * k; perdente.y = y0 + Math.sin(k * Math.PI * 0.8) * 2.2 + 0.6 * k; perdente.z = -7 * k * k;
      this.regia.riprendi('sfondo', 2, { figura: perdente }); if (i % 2) this.fx.scia(perdente.x, perdente.y + 1, perdente.energia);
      yield 1;
    }
    this.arena?.impatto?.(perdente.x, perdente.y + 0.8, 1); this.fx.esplosione(perdente.x, perdente.y + 0.8, 0xffffff, 1.2, perdente.z);
    this.regia.scuoti(0.6); this.audio?.suona('vetro', 0.9); this.audio?.suona('tonfo', 0.8);
    yield CFG.ko.tenuta; perdente.mostra(false); perdente.cambiaStato('fuori'); perdente.z = 0;
    yield CFG.ko.pausa;
    if (prossimo < 0) { yield* this.vittoriaSequenza(vincitore); return; }
    // entra il prossimo: (video) filmato d'ingresso ~1,2 s
    sq.attivo = prossimo; const n = sq.membri[prossimo]; this.ui.hud.cambio(sq.lato, n.id);
    n.x = Math.max(-CFG.limiteX + 1, Math.min(CFG.limiteX - 1, vincitore.x + (sq.lato === 1 ? -4 : 4))); n.y = 0; n.z = 0; n.verso = segno(vincitore.x - n.x); n.mostra(true); n.cambiaStato('intro'); n.vx = n.vy = 0;
    vincitore.cambiaStato('idle'); vincitore.vx = 0; if (vincitore.y > 0) { vincitore.y = 0; vincitore.vy = 0; }
    this.regia.riprendi('primo', CFG.ko.ingresso, { figura: n }); this.audio?.suona('vento', 0.5);
    yield CFG.ko.ingresso; this.regia.libera(); n.cambiaStato('idle');
    this.ui.banner('VIA!', { stile: 'via', durata: 650 }); yield CFG.inizio.via;
    this.congela = false; this.fase = 'lotta';
  }
  *vittoriaSequenza(vincitore) {
    vincitore.cambiaStato('vittoria'); vincitore.vx = vincitore.vy = 0; vincitore.y = 0;
    this.regia.riprendi('vittoria', 170, { figura: vincitore }); this.ui.banner('VITTORIA', { stile: 'vittoria', durata: 2200, lato: vincitore.lato });
    yield 170;
    this.fine = { vincitore: vincitore.lato, nomeVincitore: vincitore.def.nome };
  }
  *tempoSequenza() {
    this.congela = true; this.fase = 'ko'; this.ui.banner('TEMPO!', { stile: 'tempo', durata: 1400 }); yield 90;
    const tot = this.lati.map((s) => s.membri.reduce((a, m) => a + Math.max(0, m.vita), 0));
    if (tot[0] === tot[1]) { this.fine = { vincitore: 0, nomeVincitore: '' }; return; }
    yield* this.vittoriaSequenza(this.attivo(tot[0] > tot[1] ? 1 : 2));
  }
  *ultraSequenza(f, bersaglio) {
    const sq = this.squadra(f), sqB = this.squadra(bersaglio); this.congela = true; this.fase = 'super'; this.spegniRaggi();
    // (video) nero ~10 fotogrammi, poi 1,5–2 s di primi piani, poi l'impatto a tutto schermo
    this.fx.nero(CFG.superFilm.nero); f.cambiaStato('carica'); bersaglio.cambiaStato('colpito'); bersaglio.stord = 999; yield CFG.superFilm.nero;
    this.ui.nomeSuper(f.lato, f.def.supers.tre); this.audio?.suona('riser', 0.8);
    this.regia.riprendi('primo', 50, { figura: f });
    for (let i = 0; i < 50; i++) { if (i % 2 === 0) this.fx.aura(f.x, f.y, f.energia); yield 1; }
    this.regia.riprendi('figura', 50, { figura: f });
    for (let i = 0; i < 50; i++) { this.fx.aura(f.x, f.y, f.energia); if (i === 30) this.fx.anello(f.x, f.y + 1, f.energia.getHex(), 2.5); yield 1; }
    this.regia.libera();
    // raffica
    f.x = bersaglio.x - segno(bersaglio.x - f.x || f.verso) * 0.9; f.y = bersaglio.y; f.verso = segno(bersaglio.x - f.x); this.fx.scoppioBianco(f.x, f.y + 1);
    this.regia.riprendi('zoom', 60); const colpi = ['jab', 'diretto', 'calcio', 'jab', 'circolare', 'diretto'];
    const parte = Math.round(CFG.MOSSE_ULTRA_RAFFICA ?? 340);
    for (let i = 0; i < colpi.length; i++) {
      f.posaForzata = colpi[i]; bersaglio.posaForzata = i % 2 ? 'colpito' : 'colpitoBasso';
      this.danneggia(f, bersaglio, Math.round(parte * Math.max(0.5, this.scalaCombo(sq))), { colpo: true });
      this.fx.scintilla(bersaglio.x - f.verso * 0.2, bersaglio.y + 1.2, 1.3, f.energia.getHex()); this.regia.scuoti(0.25); this.audio?.suona('colpo', 0.8, 0.9 + i * 0.05);
      yield 7;
    }
    // colpo finale: esplosione a tutto schermo
    f.posaForzata = 'raggio'; yield 8;
    const resto = MOSSE.ULTRA.danno - parte * colpi.length;
    this.danneggia(f, bersaglio, Math.round(resto * Math.max(0.5, this.scalaCombo(sq))), { colpo: true });
    this.fx.esplosione(bersaglio.x, bersaglio.y + 1.1, f.energia.getHex(), 1.8); this.fx.lampo('#fff', 14, 1); this.regia.scuoti(0.9); this.audio?.suona('tuono', 1); this.fx.linee(30);
    f.posaForzata = null; bersaglio.posaForzata = null; bersaglio.cambiaStato('lanciato'); bersaglio.vx = f.verso * 11; bersaglio.vy = 9; bersaglio.stord = 60;
    this.regia.riprendi('larga', 40); yield 24;
    sqB.lode = 0;
    if (!bersaglio.vivo) { yield 20; yield* this.koSequenza(bersaglio, f); return; }
    f.cambiaStato(f.y > 0.02 ? 'aria' : 'idle'); this.congela = false; this.fase = 'lotta';
  }

  // ---------------- passo fisso ----------------
  passo(input1, input2) {
    this.fotogramma++;
    if (this.copione) {
      if (this.attesa > 0) this.attesa--;
      while (this.copione && this.attesa <= 0) { const r = this.copione.next(); if (r.done) this.copione = null; else this.attesa = r.value; }
    }
    // aiuti fuori campo: ricariche e recupero della vita
    for (const sq of this.lati) {
      sq.cd = sq.cd.map((c) => Math.max(0, c - 1));
      sq.membri.forEach((m, i) => { if (i !== sq.attivo && m.vivo && m.stato === 'fuori' && m.rec > 0) { const r = Math.min(m.rec, CFG.recuperoAlFotogramma); m.vita += r; m.rec -= r; } });
      if (sq.combo.visibile) { sq.combo.t--; if (sq.combo.t <= 0) sq.combo.visibile = false; }
    }
    if (this.congela) { this.aggiornaAnimazioni(); return; }
    if (this.arresto > 0) { this.arresto--; this.aggiornaAnimazioni(); return; }
    // timer
    if (this.fase === 'lotta' && this.modo !== 'allenamento') { this.tf++; if (this.tf >= 60) { this.tf = 0; this.timer = Math.max(0, this.timer - 1); if (this.timer === 0) { this.copione = this.tempoSequenza(); this.attesa = 0; return; } } }
    const ins = [input1, input2];
    for (const sq of this.lati) this.comanda(this.attivo(sq.lato), ins[sq.lato - 1], sq);
    for (const sq of this.lati) for (const m of sq.membri) this.fisica(m);
    this.spingi();
    this.aggiornaProiettili();
    this.controllaColpi();
    this.chiudiCombo();
    if (this.modo === 'allenamento') this.allenamento();
    this.aggiornaAnimazioni();
  }

  spegniRaggi() {
    for (const sq of this.lati) for (const f of sq.membri) if (f.raggioFx) { this.fx.fineRaggio(f.raggioFx); f.raggioFx = null; if (f.stato === 'attacco') { f.mossa = null; f.cambiaStato(f.inAria ? 'aria' : 'idle'); } }
    for (const p of this.proiettili) { if (p.sprite) this.fx.libera(p.sprite); if (p.r) this.fx.fineRaggio(p.r); } this.proiettili = [];
  }
  scalaCombo(sq) { return sq.combo.colpi === 0 ? 1 : Math.max(CFG.scalaMin, 1 - CFG.scalaPasso * sq.combo.colpi); }

  // ---------------- comandi ----------------
  comanda(f, inp, sq) {
    if (!inp) return; f.inSx = inp.sx;
    const avv = this.avversario(f);
    // carica dell'energia: giù + Energia tenuti, a terra
    if (f.stato === 'caricaKi') {
      if (inp.giu && inp.tenuti.has('S')) { sq.barra = Math.min(CFG.barraMax, sq.barra + CFG.caricaKi.alFotogramma); if (this.fotogramma % 2 === 0) this.fx.aura(f.x, f.y, f.energia.getHex()); return; }
      f.cambiaStato('idle');
    }
    // doppio tocco: corsa avanti / salto all'indietro (a terra), scatto in aria
    if (inp.sx !== 0 && (f.ultimoSx ?? 0) === 0) { if (f.tocco && f.tocco.dir === inp.sx && this.fotogramma - f.tocco.t < CFG.corsa.doppioTocco) f.bufCorsa = inp.sx; f.tocco = { dir: inp.sx, t: this.fotogramma }; }
    f.ultimoSx = inp.sx;
    // pulsanti tenuti: aiuto (tocco) o cambio (tenuto)
    for (const k of ['A1', 'A2']) {
      if (inp.tenuti.has(k)) { sq.tieni[k]++; if (sq.tieni[k] === CFG.cambio.tieni) this.cambio(sq, k === 'A1' ? 0 : 1); }
      else { if (sq.tieni[k] > 0 && sq.tieni[k] < CFG.cambio.tieni) this.chiamaAiuto(sq, k === 'A1' ? 0 : 1); sq.tieni[k] = 0; }
    }
    // tasto leggero tenuto = combo automatica (comodo sul telefono)
    const premuti = new Set(inp.premuti);
    if (inp.tenuti.has('L') && !premuti.has('L') && f.stato === 'attacco' && f.haColpito && f.mt % 8 === 0) premuti.add('L');
    for (const k of ['L', 'M', 'H', 'S', 'X', 'T', 'U', 'V']) if (premuti.has(k) && !(k === 'S' && inp.giu && !f.inAria)) f.buf = { k, t: 8 };
    if (premuti.has('SU')) f.bufSalto = 6;
    if (f.buf) { f.buf.t--; if (f.buf.t <= 0) f.buf = null; }
    if (f.bufSalto > 0) f.bufSalto--;
    // M+H insieme = lampo
    if ((inp.tenuti.has('M') && premuti.has('H')) || (inp.tenuti.has('H') && premuti.has('M'))) f.buf = { k: 'T', t: 8 };

    const libero = AZIONABILI.has(f.stato) || (f.stato === 'parata' && f.stord <= 0);
    const annullabile = f.stato === 'attacco' && f.haColpito && f.mt >= f.mossa.avvio;
    if (f.buf && (libero || annullabile || f.stato === 'insegui')) {
      const k = f.buf.k;
      if (this.esegui(f, k, sq, avv, libero, annullabile)) { f.buf = null; return; }
    }
    if (!libero) return;
    // girarsi verso l'avversario
    if (Math.abs(avv.x - f.x) > 0.05) f.verso = segno(avv.x - f.x);
    // movimento
    if (!f.inAria && inp.giu && inp.tenuti.has('S') && f.stato !== 'corsa') { f.cambiaStato('caricaKi'); f.vx = 0; this.audio?.suona('riser', 0.5, 0.8); return; }
    if (f.bufCorsa) {
      const d = f.bufCorsa; f.bufCorsa = 0;
      if (!f.inAria && d === f.verso) { f.cambiaStato('corsa'); f.vx = d * CFG.corsa.velocita * f.vel; this.fx.polvere(f.x, 0.1, 0.8); this.audio?.suona('vento', 0.35, 1.6); return; }
      if (!f.inAria) { f.cambiaStato('indietro'); f.vx = d * CFG.indietro.velocita; f.vy = 5; f.y = 0.03; f.invul = CFG.indietro.invul; this.audio?.suona('vento', 0.3, 1.8); return; }
      if (!f.scattoAria) { f.scattoAria = true; f.vx = d * CFG.scattoAria.velocita * f.vel; f.vy = Math.max(f.vy, 1.2); this.fx.scia(f.x, f.y + 1, 0xffffff); this.audio?.suona('vento', 0.35, 1.7); return; }
    }
    if (f.stato === 'corsa') { if (inp.sx === f.verso && !inp.su) { f.vx = f.verso * CFG.corsa.velocita * f.vel; return; } f.cambiaStato('idle'); f.vx *= 0.3; }
    if (!f.inAria) {
      if (f.bufSalto > 0) { f.bufSalto = 0; f.vy = CFG.salto; f.vx = inp.sx * 4.2 * f.vel; f.y = 0.03; f.cambiaStato('aria'); f.extra = 1; this.fx.polvere(f.x, 0.1, 0.6); return; }
      if (inp.sx !== 0) { const avanti = inp.sx === f.verso; f.vx = inp.sx * (avanti ? CFG.camminaAvanti : CFG.camminaIndietro) * f.vel; f.cambiaStato('cammina'); }
      else { f.vx = 0; f.cambiaStato('idle'); }
    } else if (f.bufSalto > 0 && f.extra > 0) { f.bufSalto = 0; f.extra--; f.vy = CFG.saltoDoppio; f.vx = inp.sx * 4 * f.vel; this.fx.anello(f.x, f.y + 0.3, 0xffffff, 0.6); }
  }
  esegui(f, k, sq, avv, libero, annullabile) {
    const aria = f.inAria;
    if (k === 'L') {
      if (annullabile && f.mossa.catena) {
        if (f.mossa.catena === 'INSEGUI') { if (avv.stato === 'lanciato') { this.insegui(f, avv); return true; } return false; }
        if (f.mt >= f.mossa.avvio + f.mossa.attivi - 1) { this.attacca(f, f.mossa.catena); return true; } return false;
      }
      if (libero) { this.attacca(f, aria ? 'aL1' : 'L1'); return true; }
    }
    if (k === 'M' && (libero || (annullabile && /^L|^aL/.test(f.mossa.id)))) { this.attacca(f, aria ? 'aM' : 'M'); return true; }
    if (k === 'H') {
      if (annullabile && f.mossa.catena === 'INSEGUI' && avv.stato === 'lanciato') { this.insegui(f, avv); return true; }
      if (libero || (annullabile && !/^H$|^aH$/.test(f.mossa.id))) { this.attacca(f, aria ? 'aH' : 'H'); return true; }
    }
    if (k === 'S' && (libero || annullabile)) { this.attacca(f, aria ? 'aS' : 'S'); return true; }
    if (k === 'X' && (libero || annullabile)) { this.scatto(f, avv); return true; }
    if (k === 'T' && sq.barra >= CFG.lampo.costo && (libero || annullabile)) { sq.barra -= CFG.lampo.costo; this.lampo(f, avv); return true; }
    if (k === 'U' && sq.barra >= MOSSE.SUPER.costo && (libero || (annullabile && !f.mossa.super && !f.mossa.raggio))) { sq.barra -= MOSSE.SUPER.costo; this.attacca(f, f.def.tipoSuper ?? 'SUPER'); this.fx.lampo(f.energia.getStyle(), 6, 0.55); this.ui.nomeSuper(f.lato, f.def.supers.uno); this.audio?.suona('riser', 0.6, 1.3); this.regia.riprendi('primo', 22, { figura: f }); return true; }
    if (k === 'V' && sq.barra >= MOSSE.ULTRA.costo && (libero || annullabile)) { sq.barra -= MOSSE.ULTRA.costo; this.scatto(f, avv, true); return true; }
    return false;
  }
  attacca(f, id) {
    if (f.raggioFx) { this.fx.fineRaggio(f.raggioFx); f.raggioFx = null; }
    const M = MOSSE[id]; f.mossa = { ...M, id }; f.mt = 0; f.haColpito = false; f.colpiFatti = 0; f.cambiaStato('attacco');
    if (!M.aria && !f.inAria) f.vx = (M.avanza ?? 0) * f.verso;
    if (M.aria) f.vy = Math.max(f.vy, 1.5);
    this.audio?.suona('stoffa', 0.35, 1.1 + Math.random() * 0.3);
  }
  scatto(f, avv, ultra = false) {
    f.cambiaStato('scatto'); f.ultra = ultra; f.vx = f.vy = 0; f.haColpito = false;
    this.fx.scoppioBianco(f.x, f.y + 1); this.audio?.suona('vento', 0.7, 1.2); this.fx.linee(18);
  }
  insegui(f, avv) { f.cambiaStato('insegui'); f.da = { x: f.x, y: f.y }; f.bersaglio = avv; this.fx.anello(f.x, f.y + 1, 0xffffff, 0.8); this.audio?.suona('vento', 0.5, 1.4); }
  lampo(f, avv) { f.cambiaStato('lampo'); f.bersaglio = avv; f.haColpito = false; this.fx.scia(f.x, f.y + 1, 0xffffff); this.audio?.suona('vento', 0.6, 1.8); }
  chiamaAiuto(sq, n) {
    const punto = this.attivo(sq.lato); const altri = sq.membri.filter((m, i) => i !== sq.attivo); const a = altri[n];
    if (!a || !a.vivo || a.stato !== 'fuori') return;
    const ci = sq.membri.indexOf(a); if (sq.cd[ci] > 0) return;
    sq.cd[ci] = CFG.aiuto.ricarica + 60;
    const M = MOSSE['aiuto_' + a.scelta.aiuto] ?? MOSSE.aiuto_sfera;
    a.mossa = { ...M, id: 'aiuto_' + a.scelta.aiuto }; a.mt = 0; a.haColpito = false; a.colpiFatti = 0;
    a.x = punto.x - punto.verso * 1.5; a.y = Math.max(0, punto.y + 0.4); a.verso = punto.verso; a.vx = punto.verso * 2; a.vy = 0;
    a.cambiaStato('aiuto'); a.mostra(true); this.fx.anello(a.x, a.y + 1, a.energia.getHex(), 0.9); this.audio?.suona('vento', 0.45, 1.5);
  }
  cambio(sq, n) {
    const punto = this.attivo(sq.lato); const altri = sq.membri.filter((m, i) => i !== sq.attivo); const a = altri[n];
    if (!a || !a.vivo || a.stato !== 'fuori') return;
    if (!AZIONABILI.has(punto.stato) && punto.stato !== 'attacco') return;
    const avv = this.avversario(punto);
    sq.attivo = sq.membri.indexOf(a); this.ui.hud.cambio(sq.lato, a.id);
    punto.cambiaStato('uscita'); punto.vx = -punto.verso * 7; punto.vy = 12;
    a.x = Math.max(-CFG.limiteX, Math.min(CFG.limiteX, punto.x - punto.verso * 2.5)); a.y = 3.6; a.verso = segno(avv.x - a.x); a.vx = a.verso * 9; a.vy = -6;
    a.mossa = { ...MOSSE.ingresso, id: 'ingresso', avvio: 0, attivi: 30, recupero: 0 }; a.mt = 0; a.haColpito = false; a.cambiaStato('ingresso'); a.mostra(true);
    this.audio?.suona('vento', 0.6); this.fx.scia(a.x, a.y + 1, a.energia.getHex());
  }

  // ---------------- fisica ----------------
  fisica(f) {
    f.t++; if (f.invul > 0) f.invul--;
    const avv = this.avversario(f); const g = CFG.gravita;
    switch (f.stato) {
      case 'fuori': case 'volo-ko': return;
      case 'idle': case 'cammina': case 'intro': case 'vittoria': case 'carica': f.y = 0; f.vy = 0; f.x += f.vx / 60; if (f.stato === 'cammina') f.passo += Math.abs(f.vx) / 60; break;
      case 'aria': f.vy += g / 60; f.x += f.vx / 60; f.y += f.vy / 60; this.atterra(f); break;
      case 'corsa': f.y = 0; f.vy = 0; f.x += f.vx / 60; f.passo += Math.abs(f.vx) / 60; if (f.t % 7 === 0) this.fx.polvere(f.x - f.verso * 0.3, 0.1, 0.5); break;
      case 'indietro': f.vy += g / 60; f.x += f.vx / 60; f.y += f.vy / 60; if (f.y <= 0 && f.vy < 0) { f.y = 0; f.vy = 0; f.vx = 0; f.cambiaStato('idle'); } else if (f.t > CFG.indietro.durata) f.cambiaStato('aria'); break;
      case 'caricaKi': f.y = 0; f.vy = 0; f.vx = 0; break;
      case 'attacco': {
        const M = f.mossa; f.mt++;
        if (M.aria || f.inAria) { f.vy += (g * (f.mt < M.avvio + M.attivi ? 0.35 : 0.8)) / 60; f.y += f.vy / 60; f.x += f.vx / 60; f.vx *= 0.96; }
        else { f.x += f.vx / 60; f.vx *= M.corsa && f.mt < M.avvio + M.attivi ? 1 : 0.82; }
        if (M.proiettile && f.mt === M.avvio) this.spara(f, M.proiettile, M);
        if (M.spari && M.spari.includes(f.mt)) this.spara(f, 'falce', { ...M, danno: M.danno / M.spari.length, spari: null, super: true });
        if (M.corsa && f.mt >= M.avvio && f.mt < M.avvio + M.attivi) { f.vx = f.verso * M.corsa; if (f.mt % 2) this.fx.scia(f.x, f.y + 1, f.energia.getHex()); }
        if (M.raggio) this.raggio(f, M);
        if (f.mt >= M.avvio + (M.attivi ?? 1) + M.recupero) { f.mossa = null; f.cambiaStato(f.inAria ? 'aria' : 'idle'); }
        if ((M.aria || f.inAria) && f.y <= 0 && f.vy < 0) { f.y = 0; f.vy = 0; f.mossa = null; f.cambiaStato('idle'); this.fx.polvere(f.x, 0.1, 0.5); if (f.raggioFx) { this.fx.fineRaggio(f.raggioFx); f.raggioFx = null; } }
        break;
      }
      case 'scatto': {
        const S = CFG.scatto;
        if (f.t < S.avvio) { f.vx = f.vy = 0; if (f.t % 3 === 0) this.fx.aura(f.x, f.y, 0xffffff); break; }
        const tx = avv.x - f.x, ty = (avv.y + avv.altezza * 0.5) - (f.y + f.altezza * 0.5), d = Math.hypot(tx, ty) || 1;
        const v = S.velocita + (f.t - S.avvio) * 0.25; f.vx = (tx / d) * v; f.vy = (ty / d) * v; f.verso = segno(tx);
        f.x += f.vx / 60; f.y = Math.max(0, f.y + f.vy / 60); if (f.t % 2 === 0) this.fx.scia(f.x, f.y + 1, f.ultra ? f.energia.getHex() : 0xffffff);
        if (d < 1.05 && avv.stato !== 'fuori') {
          if (f.ultra) { if (!this.puoParare(avv, f)) { this.copione = this.ultraSequenza(f, avv); this.attesa = 0; } else { this.blocca(avv, f, { parata: 14, spinta: [3, 0], arresto: 8 }); f.cambiaStato('aria'); f.vx = -f.verso * 3; f.vy = 4; } }
          else this.colpisci(f, avv, { danno: S.danno, stordimento: 30, parata: 12, spinta: [4.5, 5], arresto: S.arresto, pesante: false }, avv.x, avv.y + avv.altezza * 0.55), f.cambiaStato('aria'), f.vx = f.verso * 1, f.vy = 3;
        } else if (f.t > S.avvio + S.durata) { f.cambiaStato(f.y > 0.02 ? 'aria' : 'idle'); f.vx *= 0.3; f.vy = Math.min(f.vy, 2); }
        break;
      }
      case 'insegui': { // dopo un lancio: raggiunge l'avversario in aria e la combo continua
        const b = f.bersaglio, k = Math.min(1, f.t / 10), tx = b.x - f.verso * 0.8, ty = Math.max(0, b.y - 0.2);
        f.x = f.da.x + (tx - f.da.x) * k; f.y = f.da.y + (ty - f.da.y) * k; f.vx = 0; f.vy = 0; if (f.t % 2) this.fx.scia(f.x, f.y + 1, 0xffffff);
        if (f.t >= 10) { f.cambiaStato('aria'); f.vy = 2; this.attacca(f, 'aL1'); }
        break;
      }
      case 'lampo': {
        const b = f.bersaglio;
        if (f.t === 1) f.mostra(false);
        if (f.t === CFG.lampo.sparisce) { const lato = segno(f.x - b.x); f.x = Math.max(-CFG.limiteX, Math.min(CFG.limiteX, b.x - lato * 1.0)); f.y = b.y; f.verso = segno(b.x - f.x); f.mostra(true); this.fx.scoppioBianco(f.x, f.y + 1); this.audio?.suona('vento', 0.6, 0.8); f.posaForzata = 'calcio'; }
        if (f.t === CFG.lampo.sparisce + 4) { const d = Math.abs(b.x - f.x); if (d < 1.6 && Math.abs(b.y - f.y) < 1.6) this.colpisci(f, b, { danno: CFG.lampo.danno, stordimento: 40, parata: 14, spinta: [10, 4], arresto: 12, pesante: true, muro: true }, (f.x + b.x) / 2, b.y + 1); }
        if (f.t >= CFG.lampo.sparisce + 18) { f.posaForzata = null; f.cambiaStato(f.y > 0.02 ? 'aria' : 'idle'); }
        break;
      }
      case 'colpito': f.x += f.vx / 60; f.vx *= 0.85; f.stord--; if (f.y > 0.02) { f.cambiaStato('lanciato'); break; } if (f.stord <= 0) f.cambiaStato('idle'); break;
      case 'parata': f.x += f.vx / 60; f.vx *= 0.82; f.stord--; if (f.inAria) { f.vy += g / 60; f.y += f.vy / 60; this.atterra(f); } if (f.stord <= 0) f.cambiaStato(f.inAria ? 'aria' : 'idle'); break;
      case 'lanciato': {
        f.vy += CFG.gravitaGiocoAria / 60; f.x += f.vx / 60; f.y += f.vy / 60; f.vx *= 0.985; f.stord--;
        if (f.muro && Math.abs(f.x) >= CFG.limiteX - 0.05) { f.vx = -f.vx * 0.45; f.vy = Math.max(f.vy, 6); f.muro = false; this.fx.polvere(f.x, f.y + 0.6, 1.2); this.regia.scuoti(0.35); this.audio?.suona('tonfo', 0.6); }
        if (f.y <= 0 && f.vy < 0) {
          f.y = 0;
          if (f.schianto) { f.schianto = false; f.vy = 9; f.vx *= 0.5; this.fx.polvere(f.x, 0.1, 1.4); this.regia.scuoti(0.4); this.audio?.suona('tonfo', 0.7); }
          else { f.vy = 0; f.vx = 0; f.cambiaStato('aterra'); f.stord = 38; this.fx.polvere(f.x, 0.1, 1); this.audio?.suona('tonfo', 0.5); }
        }
        break;
      }
      case 'aterra': f.stord--; f.invul = 2; if (f.stord <= 0) { f.cambiaStato('idle'); f.invul = 14; } break;
      case 'uscita': f.vy += g / 60; f.x += f.vx / 60; f.y += f.vy / 60; if (f.t > 26) { f.cambiaStato('fuori'); f.mostra(false); f.y = 0; } break;
      case 'ingresso': {
        f.mt++; f.x += f.vx / 60; f.y = Math.max(0, f.y + f.vy / 60);
        const d = Math.abs(avv.x - f.x); if (!f.haColpito && d < 1.1 && Math.abs(avv.y - f.y) < 1.5) this.colpisci(f, avv, f.mossa, avv.x, avv.y + 1);
        if (f.y <= 0 || f.mt > 30) { f.y = 0; f.vy = 0; f.vx = 0; f.mossa = null; f.cambiaStato('idle'); this.fx.polvere(f.x, 0.1, 0.8); }
        break;
      }
      case 'aiuto': this.aiutoPasso(f, avv); break;
    }
    f.x = Math.max(-CFG.limiteX, Math.min(CFG.limiteX, f.x));
    if (f.y < 0) f.y = 0;
  }
  atterra(f) { if (f.y <= 0 && f.vy < 0) { f.y = 0; f.vy = 0; f.vx = 0; f.extra = 1; f.scattoAria = false; f.cambiaStato('idle'); this.fx.polvere(f.x, 0.1, 0.5); } }
  aiutoPasso(a, avv) {
    const M = a.mossa; a.mt++; const sq = this.squadra(a);
    if (a.mt < M.avvio) { a.x += a.vx / 60; a.vx *= 0.9; }
    if (a.mt === M.avvio) {
      if (M.proiettile) this.spara(a, M.proiettile, M);
      if (M.colonna) this.spara(a, 'colonna', M, avv.x);
      if (M.velocita) { a.vx = a.verso * M.velocita; }
    }
    if (M.velocita && a.mt > M.avvio && a.mt < M.avvio + M.attivi) {
      a.x += a.vx / 60; if (a.mt % 2) this.fx.scia(a.x, a.y + 1, a.energia.getHex());
      if (!a.haColpito && Math.abs(avv.x - a.x) < 1.1 && Math.abs(avv.y - a.y) < 1.6) this.colpisci(a, avv, M, avv.x, avv.y + 1);
    }
    const fine = M.avvio + (M.attivi ?? 12) + 16;
    if (a.mt > fine) { a.vy += 0.35; a.y += a.vy / 60 * 8; a.x -= a.verso * 0.12; }
    if (a.mt > fine + CFG.aiuto.esce) { a.cambiaStato('fuori'); a.mostra(false); a.y = 0; a.vy = 0; sq.cd[sq.membri.indexOf(a)] = CFG.aiuto.ricarica; }
  }
  spingi() {
    const a = this.attivo(1), b = this.attivo(2);
    if (a.stato === 'fuori' || b.stato === 'fuori' || a.stato === 'lampo' || b.stato === 'lampo') return;
    const dx = b.x - a.x, dy = Math.abs(b.y - a.y), min = 0.6;
    if (Math.abs(dx) < min && dy < 1.5) { const p = (min - Math.abs(dx)) / 2, s = dx === 0 ? a.verso : segno(dx); a.x -= s * p; b.x += s * p; }
    if (Math.abs(b.x - a.x) > CFG.distanzaMax) { const c = (a.x + b.x) / 2; a.x = c - segno(b.x - a.x) * CFG.distanzaMax / 2; b.x = c + segno(b.x - a.x) * CFG.distanzaMax / 2; }
  }

  // ---------------- colpi ----------------
  controllaColpi() {
    for (const sq of this.lati) {
      const f = this.attivo(sq.lato), avv = this.avversario(f), M = f.mossa;
      if (f.stato !== 'attacco' || !M || !M.box) continue;
      if (f.mt < M.avvio || f.mt >= M.avvio + M.attivi) continue;
      if (M.multi) { if ((f.colpiFatti ?? 0) >= M.multi.colpi || f.mt - (f.ultimo ?? -99) < M.multi.ogni) continue; }
      else if (f.haColpito) continue;
      const [fx, fy, w, h] = M.box, cx = f.x + f.verso * fx, cy = f.y + fy;
      if (!this.tocca(avv, cx, cy, w, h)) continue;
      if (M.multi) {
        f.colpiFatti = (f.colpiFatti ?? 0) + 1; f.ultimo = f.mt; const fine = f.colpiFatti >= M.multi.colpi;
        const ok = this.colpisci(f, avv, { ...M, danno: M.danno / M.multi.colpi, multi: null, spinta: fine ? M.spinta : [1.0, avv.inAria ? 3 : 0], lancia: fine && M.lancia, pesante: fine }, cx - f.verso * w * 0.25, cy);
        if (!ok) f.colpiFatti = M.multi.colpi;
      } else this.colpisci(f, avv, M, cx - f.verso * w * 0.25, cy);
    }
  }
  scatola(f) { const piatto = f.stato === 'aterra'; return { x0: f.x - 0.34, x1: f.x + 0.34, y0: f.y + (f.stato === 'lanciato' ? 0.25 : 0), y1: f.y + (piatto ? 0.4 : f.stato === 'lanciato' ? 1.35 : f.altezza) }; }
  tocca(f, cx, cy, w, h) {
    if (f.stato === 'fuori' || f.stato === 'lampo' || f.invul > 0 || f.stato === 'volo-ko') return false;
    const s = this.scatola(f); return cx + w / 2 > s.x0 && cx - w / 2 < s.x1 && cy + h / 2 > s.y0 && cy - h / 2 < s.y1;
  }
  puoParare(dif, att) {
    if (!['idle', 'cammina', 'parata', 'aria'].includes(dif.stato)) return false;
    const via = segno(dif.x - att.x); return dif.inSx === via;
  }
  blocca(dif, att, M) {
    const via = segno(dif.x - att.x); dif.cambiaStato('parata'); dif.stord = M.parata ?? 12; dif.vx = via * (M.spinta?.[0] ?? 2) * 0.8;
    this.fx.parata(dif.x, dif.y + 1.25, -via); this.arresto = Math.max(this.arresto, Math.round((M.arresto ?? 6) * 0.6)); this.audio?.suona('parata', 0.6, 1.2);
    this.squadra(dif).barra = Math.min(CFG.barraMax, this.squadra(dif).barra + 40);
  }
  danneggia(att, dif, d, { colpo } = {}) {
    const sqA = this.squadra(att), sqD = this.squadra(dif);
    d = Math.round(d * att.molt * (CFG.dannoMolt ?? 1));
    dif.vita = Math.max(0, dif.vita - d); dif.rec = Math.min(CFG.vitaMax - dif.vita, dif.rec + d * CFG.recuperabileQuota);
    sqA.barra = Math.min(CFG.barraMax, sqA.barra + d * CFG.barraAttacco); sqD.barra = Math.min(CFG.barraMax, sqD.barra + d * CFG.barraDifesa);
    if (colpo) { if (sqA.combo.colpi === 0) sqA.combo.danno = 0; sqA.combo.colpi++; sqA.combo.danno += d; sqA.combo.visibile = true; sqA.combo.t = 90; this.lodi(sqA); }
    this.statistiche.danni[att.lato - 1] += d; this.statistiche.combo = Math.max(this.statistiche.combo, sqA.combo.colpi);
    dif.fig.lampo = 0.07;
  }
  lodi(sq) { for (const [n, parola] of LODI) if (sq.combo.colpi >= n && sq.lode < n) { sq.lode = n; this.ui.hud.lode(sq.lato, parola); } }
  colpisci(att, dif, M, x, y) {
    att.haColpito = true;
    if (this.puoParare(dif, att) && !M.imparabile) { this.blocca(dif, att, M); return false; }
    const sq = this.squadra(att);
    let scala = this.scalaCombo(sq); if (M.raggio || M.super) scala = Math.max(0.5, scala);
    this.danneggia(att, dif, (M.danno / (M.colpi ?? 1)) * scala, { colpo: true });
    const dir = segno(dif.x - att.x) || att.verso;
    const decad = Math.max(0.45, 1 - sq.combo.colpi * 0.012);
    const [sx, sy] = M.spinta ?? [1, 0];
    if (M.lancia || dif.inAria || sy !== 0 || dif.stato === 'lanciato') {
      dif.cambiaStato('lanciato'); dif.vx = dir * sx; dif.vy = sy !== 0 ? sy : 4; dif.schianto = !!M.schianto; dif.muro = !!M.muro;
      if (dif.y < 0.05 && dif.vy <= 0) dif.y = 0.05;
    } else { dif.cambiaStato('colpito'); dif.vx = dir * sx; dif.posaColpo = Math.random() < 0.5 ? 'colpito' : 'colpitoBasso'; }
    dif.stord = Math.round((M.stordimento ?? 20) * decad);
    if (dif.mossa) { dif.mossa = null; if (dif.raggioFx) { this.fx.fineRaggio(dif.raggioFx); dif.raggioFx = null; } }
    this.arresto = Math.max(this.arresto, M.arresto ?? 6);
    this.fx.scintilla(x, y, M.pesante ? 2.3 : 1.3, att.energia.getHex());
    if (M.pesante) { this.fx.lampo('#fff', 3, 0.5); this.fx.anello(x, y, 0xffffff, 2.2); }
    this.audio?.suona('colpo', M.pesante ? 1 : 0.65, M.pesante ? 0.8 : 1 + Math.random() * 0.25);
    if (M.pesante) { this.regia.riprendi('zoom', CFG.colpoPesante.zoom); this.regia.scuoti(0.5); this.fx.linee(16); } else this.regia.scuoti(0.12);
    if (!dif.vivo) this.avviaKO(dif, att);
    return true;
  }
  avviaKO(dif, att) {
    if (this.fase === 'ko' || this.copione && this.fase !== 'super') return;
    if (this.modo === 'allenamento') { dif.vita = CFG.vitaMax; return; }
    dif.vita = 0; this.copione = this.koSequenza(dif, att); this.attesa = Math.max(1, this.arresto); this.fase = 'ko';
  }
  chiudiCombo() {
    for (const sq of this.lati) {
      const avv = this.attivo(sq.lato === 1 ? 2 : 1);
      if (sq.combo.colpi > 0 && !['colpito', 'lanciato', 'aterra'].includes(avv.stato)) { sq.ultimaCombo = sq.combo.colpi; sq.combo.colpi = 0; sq.lode = 0; sq.combo.t = Math.min(sq.combo.t, 50); }
    }
  }

  // ---------------- proiettili ----------------
  spara(f, tipo, M, xBersaglio) {
    const col = f.energia.getHex();
    if (tipo === 'colonna') { const r = this.fx.raggio(col); this.proiettili.push({ tipo, x: xBersaglio, y: 0, vx: 0, vy: 0, lato: f.lato, M, vita: M.attivi ?? 24, ogni: 8, prossimo: 6, colpi: M.colpi ?? 3, r, chi: f }); this.audio?.suona('scossa', 0.6); return; }
    if (tipo === 'onda') { const p = { tipo: 'onda', x: f.x + f.verso * 1.0, y: 0.5, vx: f.verso * 11, vy: 0, lato: f.lato, M, vita: 75, colpi: 4, ogni: 6, prossimo: 0, sprite: this.fx.sfera(col, 1.3), chi: f }; this.proiettili.push(p); this.regia.scuoti(0.5); this.audio?.suona('tuono', 0.6, 1.3); this.fx.polvere(f.x + f.verso, 0.1, 2); return; }
    if (tipo === 'falce') { const p = { tipo: 'sfera', x: f.x + f.verso * 0.7, y: f.y + 1.25, vx: f.verso * 19, vy: 0, lato: f.lato, M, vita: 90, sprite: this.fx.sfera(col, 1.0), chi: f }; this.proiettili.push(p); this.audio?.suona('stoffa', 0.7, 0.8); return; }
    const giu = tipo === 'sferaGiu';
    const p = { tipo: 'sfera', x: f.x + f.verso * 0.7, y: f.y + 1.3, vx: f.verso * (giu ? 12 : 15), vy: giu ? -9 : 0, lato: f.lato, M, vita: 100, sprite: this.fx.sfera(col, f.id === 'brakk' ? 0.95 : 0.7), chi: f };
    this.proiettili.push(p); this.audio?.suona('scossa', 0.5, 1.4);
  }
  raggio(f, M) {
    const inizio = M.avvio, fine = M.avvio + M.attivi;
    if (f.mt === inizio) { if (f.raggioFx) this.fx.fineRaggio(f.raggioFx); f.raggioFx = this.fx.raggio(f.energia.getHex()); this.audio?.suona('scossa', 0.9, 0.7); this.regia.scuoti(0.2); }
    if (f.mt >= inizio && f.mt < fine && f.raggioFx) {
      const avv = this.avversario(f); const k = Math.min(1, (f.mt - inizio) / 8); const L = 16 * k;
      this.fx.posaRaggio(f.raggioFx, f.x + f.verso * 0.75, f.y + 1.33, L, 0.52, f.verso); if (f.mt % 3 === 0) this.fx.emetti({ x: f.x + f.verso * 0.8, y: f.y + 1.33, tipo: 'stella', colore: 0xffffff, scala: 1.3, vita: 6, cresce: 1.4 });
      if (f.mt % 2 === 0) this.fx.aura(f.x, f.y, f.energia.getHex());
      const ogni = Math.floor(M.attivi / M.colpi);
      if ((f.mt - inizio) % ogni === 0 && f.colpiFatti < M.colpi) {
        const x0 = f.x + f.verso * 0.6, x1 = f.x + f.verso * (0.6 + L), cy = f.y + 1.33;
        if (this.tocca(avv, (x0 + x1) / 2, cy, Math.abs(x1 - x0), 1.0)) { f.colpiFatti++; const ok = this.colpisci(f, avv, { ...M, spinta: f.colpiFatti >= M.colpi ? M.spinta : [0.6, avv.inAria ? 2 : 0], lancia: f.colpiFatti >= M.colpi, pesante: f.colpiFatti >= M.colpi }, avv.x - f.verso * 0.3, cy); if (!ok) f.colpiFatti = M.colpi; }
      }
    }
    if (f.mt === fine && f.raggioFx) { this.fx.fineRaggio(f.raggioFx); f.raggioFx = null; }
  }
  aggiornaProiettili() {
    for (const p of this.proiettili) {
      p.vita--;
      const avv = this.attivo(p.lato === 1 ? 2 : 1);
      if (p.tipo === 'sfera') {
        p.x += p.vx / 60; p.y = Math.max(0.2, p.y + p.vy / 60);
        for (const s of p.sprite) s.s.position.set(p.x, p.y, 0.3);
        if (p.y <= 0.21 && p.vy < 0) { this.fx.esplosione(p.x, 0.3, p.chi.energia.getHex(), 0.5); p.vita = 0; }
        // scontro tra proiettili
        for (const q of this.proiettili) if (q !== p && q.tipo === 'sfera' && q.lato !== p.lato && q.vita > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 0.6) { p.vita = q.vita = 0; this.fx.esplosione((p.x + q.x) / 2, (p.y + q.y) / 2, 0xffffff, 0.6); }
        if (p.vita > 0 && this.tocca(avv, p.x, p.y, 0.6, 0.6)) { this.colpisci(p.chi, avv, { ...p.M, proiettile: null }, p.x, p.y); p.vita = 0; }
        if (Math.abs(p.x) > CFG.limiteX + 4) p.vita = 0;
        if (p.vita <= 0) this.fx.libera(p.sprite);
      } else if (p.tipo === 'onda') {
        p.x += p.vx / 60; for (const s of p.sprite) s.s.position.set(p.x, 0.6, 0.3); if (p.vita % 3 === 0) this.fx.polvere(p.x, 0.15, 1.3);
        p.prossimo--; if (p.prossimo <= 0 && p.colpi > 0 && this.tocca(avv, p.x, 0.8, 1.5, 1.8)) { p.prossimo = p.ogni; p.colpi--; const fine = p.colpi === 0; this.colpisci(p.chi, avv, { ...p.M, proiettile: null, danno: p.M.danno / 4, spinta: fine ? p.M.spinta : [1.5, 4], lancia: fine, pesante: fine }, p.x, avv.y + 0.8); }
        if (Math.abs(p.x) > CFG.limiteX + 4 || p.colpi <= 0) p.vita = 0;
        if (p.vita <= 0) this.fx.libera(p.sprite);
      } else if (p.tipo === 'colonna') {
        const k = Math.min(1, (p.M.attivi - p.vita) / 6); this.fx.posaRaggio(p.r, p.x, 0, 6 * k, 0.55, 1, true);
        p.prossimo--; if (p.prossimo <= 0 && p.colpi > 0) { p.prossimo = p.ogni; p.colpi--; if (this.tocca(avv, p.x, 3, 1.1, 6)) this.colpisci(p.chi, avv, { ...p.M, danno: p.M.danno }, p.x, avv.y + 1); }
        if (p.vita <= 0) this.fx.fineRaggio(p.r);
      }
    }
    this.proiettili = this.proiettili.filter((p) => p.vita > 0);
  }
  allenamento() {
    const dummy = this.attivo(2), sq1 = this.lati[0];
    sq1.barra = CFG.barraMax;
    if (['idle', 'cammina'].includes(dummy.stato)) { dummy.riposo = (dummy.riposo ?? 0) + 1; if (dummy.riposo > 60) { dummy.vita = CFG.vitaMax; dummy.rec = 0; } } else dummy.riposo = 0;
  }

  // ---------------- animazione ----------------
  posaDi(f) {
    if (f.posaForzata) return POSE[f.posaForzata];
    const t = f.t, M = f.mossa;
    switch (f.stato) {
      case 'idle': { const k = (Math.sin(this.fotogramma * 0.08 + f.lato) + 1) / 2; return mescola(POSE.guardia, POSE.guardia2, k); }
      case 'cammina': { const k = (Math.sin(f.passo * 5.5) + 1) / 2; return mescola(POSE.passoA, POSE.passoB, k); }
      case 'corsa': { const k = (Math.sin(f.passo * 4.2) + 1) / 2; return mescola(mescola(POSE.passoA, POSE.passoB, k), POSE.scatto, 0.35); }
      case 'indietro': return POSE.salto;
      case 'caricaKi': return POSE.potenza;
      case 'aria': return f.vy > 2 ? POSE.salto : mescola(POSE.salto, POSE.volo, 0.25);
      case 'scatto': return t < CFG.scatto.avvio ? POSE.potenza : POSE.scatto;
      case 'insegui': case 'ingresso': return f.stato === 'ingresso' ? POSE.calcioAria : POSE.scatto;
      case 'lampo': return POSE.calcio;
      case 'attacco': case 'aiuto': {
        if (!M || !M.pose) return POSE.guardia; const K = M.pose; const mt = f.mt;
        for (let i = 0; i < K.length - 1; i++) if (mt <= K[i + 1][0]) { const a = K[i], b = K[i + 1]; const u = (mt - a[0]) / Math.max(1, b[0] - a[0]); const e = 1 - Math.pow(1 - u, 4); return mescola(POSE[a[1]], POSE[b[1]], e); }
        return POSE[K[K.length - 1][1]];
      }
      case 'colpito': return POSE[f.posaColpo ?? 'colpito'];
      case 'lanciato': case 'volo-ko': case 'uscita': return f.stato === 'uscita' ? POSE.salto : POSE.lanciato;
      case 'aterra': return POSE.aTerra;
      case 'parata': return POSE.parata;
      case 'vittoria': return POSE.vittoria;
      case 'intro': return t < 30 ? POSE.saluto : mescola(POSE.saluto, POSE.guardia, Math.min(1, (t - 30) / 20));
      case 'carica': return POSE.potenza;
      default: return POSE.guardia;
    }
  }
  aggiornaAnimazioni() {
    for (const sq of this.lati) for (const f of sq.membri) {
      // un raggio resta acceso solo mentre la sua mossa è nei fotogrammi attivi
      if (f.raggioFx && (f.stato !== 'attacco' || !f.mossa || !f.mossa.raggio || f.mt < f.mossa.avvio || f.mt >= f.mossa.avvio + f.mossa.attivi)) { this.fx.fineRaggio(f.raggioFx); f.raggioFx = null; }
      if (!f.fig.radice.visible) continue;
      const target = f.modello ? null : this.posaDi(f); const anime = ANIME.has(f.stato) || f.posaForzata;
      if (f.modello) { if (!anime || (this.fotogramma + f.lato) % 2 === 0) { const c = this.clipDi(f); f.fig.posa(c.nome, c.t, c); } }
      else if (!anime || (this.fotogramma + f.lato) % 2 === 0) { f.posa = mescola(f.posa, target, anime ? 1 : 0.38); applicaPosa(f.fig, f.posa); }
      f.fig.radice.position.set(f.x, f.y, f.z);
      const giro = f.stato === 'aterra' ? 1.35 : 1.12; f.fig.radice.rotation.y = f.verso > 0 ? giro : -giro;
      f.ombra.position.set(f.x, 0.012, f.z); const h = Math.max(0, f.y); f.ombra.scale.setScalar(f.scala * (0.9 + f.massa * 0.15) * Math.max(0.35, 1 - h * 0.12)); f.ombra.material.opacity = 0.28;
      // nelle arene con un bordo (pavimento che finisce sul vuoto) l'ombra non resta sospesa oltre il bordo
      const bordo = this.arena?.gruppo?.userData?.bordo; f.ombra.visible = !(Number.isFinite(bordo) && f.z < bordo);
    }
  }
  // Lottatori modellati: quale animazione e in che punto. Gli attacchi sono allineati al colpo: l'avvio porta la clip al
  // suo momento d'impatto, che resta fermo nei fotogrammi attivi (come le pose tenute dei cartoni), poi il recupero la finisce.
  clipDi(f) {
    const sec = this.fotogramma / 60, M = f.mossa, CL = (n) => f.fig.clip(n);
    const colpo = (nome, mt, avvio, attivi, recupero, anticipo = 0) => {
      const c = CL(nome); if (!c) return { nome: 'Combat_Stance', t: sec, ciclo: true };
      const D = (c.n - 1) / c.fps, p = c.impatto ?? 0.45; let u;
      if (mt <= avvio) u = (mt / Math.max(1, avvio)) * p; else if (mt <= avvio + attivi) u = p + anticipo * ((mt - avvio) / Math.max(1, attivi)); else u = p + anticipo + (1 - p - anticipo) * ((mt - avvio - attivi) / Math.max(1, recupero));
      return { nome, t: Math.min(1, u) * D, bacino: f.inAria ? 'fermo' : 'y' };
    };
    const fermo = (nome, frazione, bacino = 'fermo') => { const c = CL(nome); return { nome, t: c ? frazione * (c.n - 1) / c.fps : 0, bacino }; };
    const FORZATE = { jab: 'Left_Jab_from_Guard', diretto: 'Right_Jab_from_Guard', calcio: 'Boxing_Guard_Right_Straight_Kick', circolare: 'Roundhouse_Kick', raggio: 'Punch_Forward_with_Both_Fists', montante: 'Right_Uppercut_from_Guard' };
    if (f.posaForzata) {
      if (FORZATE[f.posaForzata]) { const c = CL(FORZATE[f.posaForzata]); return fermo(FORZATE[f.posaForzata], c?.impatto ?? 0.5, 'y'); }
      if (f.posaForzata.startsWith('colpito')) return fermo('Face_Punch_Reaction', f.posaForzata === 'colpito' ? 0.25 : 0.4, 'y');
      return { nome: 'Squat_Stance', t: sec, ciclo: true };
    }
    const MAPPA = { L1: 'Left_Jab_from_Guard', L2: 'Right_Jab_from_Guard', L3: 'Boxing_Guard_Right_Straight_Kick', L4: 'Right_Uppercut_from_Guard', M: 'Roundhouse_Kick', H: 'Rising_Flying_Kick',
      aL1: 'Jumping_Punch', aL2: 'High_Kick', aM: 'High_Kick', aH: 'Punch_Forward_with_Both_Fists', S: 'Skill_01', aS: 'Skill_01', SUPER: 'Punch_Forward_with_Both_Fists', SUPER_ONDA: 'Sweeping_Kick',
      aiuto_sfera: 'Skill_01', aiuto_carica: 'Rising_Flying_Kick', aiuto_pilastro: 'Skill_01' };
    switch (f.stato) {
      case 'idle': return { nome: 'Combat_Stance', t: sec + f.lato * 0.3, ciclo: true };
      case 'cammina': return { nome: f.vx * f.verso >= 0 ? 'Walk_Fight_Forward' : 'Walk_Fight_Back', t: f.passo * 0.55, ciclo: true };
      case 'corsa': return { nome: 'RunFast', t: f.passo * 0.18, ciclo: true };
      case 'aria': case 'uscita': case 'indietro': return fermo('Regular_Jump', f.vy > 2 ? 0.38 : 0.55);
      case 'scatto': return f.t < CFG.scatto.avvio ? { nome: 'Squat_Stance', t: sec, ciclo: true } : fermo('Jumping_Punch', CL('Jumping_Punch')?.impatto ?? 0.5);
      case 'insegui': return fermo('Jumping_Punch', CL('Jumping_Punch')?.impatto ?? 0.5);
      case 'lampo': return fermo('Roundhouse_Kick', CL('Roundhouse_Kick')?.impatto ?? 0.5, 'y');
      case 'ingresso': return fermo('Rising_Flying_Kick', CL('Rising_Flying_Kick')?.impatto ?? 0.5);
      case 'caricaKi': case 'carica': return { nome: 'Squat_Stance', t: sec, ciclo: true };
      case 'colpito': return { nome: 'Face_Punch_Reaction', t: Math.min(0.9, f.t / 60 * 1.6), bacino: 'y' };
      case 'parata': return fermo('Block1', 0.28, 'y');
      case 'lanciato': case 'volo-ko': return fermo('BeHit_FlyUp', Math.min(0.55, 0.2 + f.t / 120));
      case 'aterra': { if (f.stord > 24) return fermo('Dead', 0.98, 'y'); const c = CL('Arise'); return { nome: 'Arise', t: c ? (1 - f.stord / 24) * (c.n - 1) / c.fps : 0, bacino: 'y' }; }
      case 'vittoria': return { nome: 'Squat_Stance', t: sec, ciclo: true };
      case 'intro': return f.t < 30 ? { nome: 'Squat_Stance', t: f.t / 60, ciclo: true } : { nome: 'Combat_Stance', t: sec, ciclo: true };
      case 'attacco': case 'aiuto': {
        if (!M) return { nome: 'Combat_Stance', t: sec, ciclo: true };
        const fine = M.avvio + (M.attivi ?? 1) + (M.recupero ?? 16);
        if (M.multi || M.id === 'SUPER_RAFFICA') {   // raffica: un colpo diverso ogni 7 fotogrammi
          if (f.mt < M.avvio) return { nome: 'Squat_Stance', t: sec, ciclo: true };
          const giro = ['Left_Hook_from_Guard', 'High_Kick', 'Roundhouse_Kick', 'Left_Jab_from_Guard', 'Right_Jab_from_Guard', 'Right_Uppercut_from_Guard'];
          const k = Math.floor((f.mt - M.avvio) / 7); if (f.mt >= M.avvio + M.attivi) return colpo('Right_Uppercut_from_Guard', f.mt - M.avvio - M.attivi + 10, 10, 0, M.recupero);
          return colpo(giro[k % giro.length], ((f.mt - M.avvio) % 7) + 3, 4, 3, 1);
        }
        if (M.spari) { const i = M.spari.findIndex((x) => f.mt <= x + 10); const base = i < 0 ? M.spari[M.spari.length - 1] : M.spari[i]; return colpo('Skill_01', f.mt - base + 8, 8, 4, 10); }
        return colpo(MAPPA[M.id] ?? 'Left_Jab_from_Guard', f.mt, M.avvio, M.attivi ?? 1, Math.max(1, fine - M.avvio - (M.attivi ?? 1)), M.raggio ? 0 : 0.08);
      }
      default: return { nome: 'Combat_Stance', t: sec, ciclo: true };
    }
  }
  aggiornaGrafica(dt) { for (const sq of this.lati) for (const f of sq.membri) f.fig.aggiornaLampo(dt); }
  statoHud() {
    return {
      timer: this.timer,
      lati: this.lati.map((sq) => {
        const a = sq.membri[sq.attivo];
        return {
          attivo: { id: a.id, vita: a.vita, vitaMax: CFG.vitaMax, recuperabile: a.rec },
          compagni: sq.membri.filter((m, i) => i !== sq.attivo).map((m) => ({ id: m.id, vita: m.vita, vitaMax: CFG.vitaMax, recuperabile: m.rec, ko: !m.vivo, aiutoPronto: 1 - sq.cd[sq.membri.indexOf(m)] / (CFG.aiuto.ricarica + 60) })),
          barra: sq.barra,
          combo: { colpi: sq.combo.colpi || sq.ultimaCombo || 0, danno: sq.combo.danno, visibile: sq.combo.visibile },
        };
      }),
    };
  }
  rimuovi() { for (const sq of this.lati) for (const f of sq.membri) { this.scena.remove(f.fig.radice); this.scena.remove(f.ombra); } for (const p of this.proiettili) { if (p.sprite) this.fx.libera(p.sprite); if (p.r) this.fx.fineRaggio(p.r); } }
}
