// Un giocatore finto che usa solo i comandi veri: guarda, mira con mano incerta, spara, scappa, compra. Serve a bilanciare e a scovare blocchi.
//   node prove/logica_robot.mjs normale 10 [ondate] [vivi]      partite complete di un profilo, con la tabella dei risultati
// Le prove automatiche che lo usano stanno in prove/logica_partite.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { Campo } from '../src/logica/campo.js';
import { caso } from '../src/logica/caso.js';

const qui = p => new URL(p, import.meta.url), leggi = p => JSON.parse(readFileSync(qui(p), 'utf8'));
export const mappa = leggi('../dati/mappa.json');
export const arredi = existsSync(qui('../dati/arredi.json')) ? leggi('../dati/arredi.json') : {};

// Quanto è bravo. reazione (s); mano = errore di mira (radianti); testa = quante volte la cerca; gira (rad/s); clic al secondo; mira = quanto usa il mirino;
// orizzonte (s) e ripensa (s) = quanto guarda avanti quando si sposta e ogni quanto; sente (m) = da quanto lontano si accorge di chi ha alle spalle;
// corre = quante volte pensa a correre; anticipo (s) = quanto prima si allontana da chi arriva; preme = quanto tiene a uccidere, dolore = quanto a non farsi colpire; liberta = quanto bada
// a non chiudersi in un vicolo cieco; giri = quanti giri larghi immagina ogni volta, per portarsi dietro l'orda e poi voltarsi a sparare; casa = nei momenti calmi torna nella sala grande, e nido = quanto gli costa allontanarsene;
// scorte = va a prendere munizioni quando gli restano colpi per meno di tanti zombie.
export const PROFILI = {
  principiante: { reazione: 0.45, mano: 0.050, testa: 0.15, gira: 5, clic: 3.0, mira: 0.35, orizzonte: 0.6, ripensa: 0.50, sente: 3.0, corre: 0.35, anticipo: 0.35, preme: 2.5, dolore: 800, liberta: 0, giri: 0, casa: false, piano: 'semplice', assi: 0.5, scorte: 3 },
  normale: { reazione: 0.32, mano: 0.032, testa: 0.35, gira: 7, clic: 4.0, mira: 0.55, orizzonte: 0.9, ripensa: 0.32, sente: 4.0, corre: 0.65, anticipo: 0.45, preme: 2.5, dolore: 1000, liberta: 3, giri: 6, casa: false, piano: 'semplice', assi: 0.7, scorte: 4 },
  bravo: { reazione: 0.18, mano: 0.013, testa: 0.80, gira: 11, clic: 6.0, mira: 0.80, orizzonte: 3.2, ripensa: 0.2, sente: 8.0, corre: 1.0, anticipo: 0.65, preme: 3, dolore: 1600, liberta: 14, giri: 60, casa: true, nido: 0.4, piano: 'furbo', assi: 0.4, scorte: 8 },
};

// In che ordine spende. Le porte che servono per arrivarci le apre da solo.
const PIANI = {
  semplice: ['pompa', 'mitra', 'generatore', 'ossigeno', 'distributore', 'morfina', 'tavolo', 'caffeina', 'adrenalina', 'tavolo2'],
  furbo: ['pompa', 'mitra', 'generatore', 'ossigeno', 'p_farmacia_n', 'fucile', 'tavolo', 'p_scambio', 'caffeina', 'tavolo2', 'adrenalina', 'p_radiologia_s', 'p_ambulatorio', 'morfina'],
};
const PERCORSI = { atrio: [], corridoio: ['p_corridoio'], trasversale: ['p_corridoio'], ambulatorio: ['p_ambulatorio'], caldaia: ['p_caldaia'], farmacia: ['p_caldaia', 'p_farmacia_s'], degenza: ['p_corridoio', 'p_degenza'], operatoria: ['p_corridoio', 'p_operatoria'], radiologia: ['p_corridoio', 'p_radiologia_n'] };

const angolo = a => Math.atan2(Math.sin(a), Math.cos(a)), dentro = z => z.stato === 'insegue' || z.stato === 'attacca' || z.stato === 'barcolla' || z.stato === 'scavalca';

export class Robot {
  constructor(partita, profilo = 'normale', seme = 1) {
    Object.assign(this, { p: partita, k: PROFILI[profilo] ?? profilo, r: caso(`robot ${seme}`), t: 0, conta: 0, visti: new Map(), minacce: [], finestre: [], tocco: 99, fatti: new Set(), apertura: new Map(), mete: null, saltati: 0 });
    this.yaw = partita.giocatore.yaw; this.pitch = 0; this.ex = 0; this.ey = 0; this.preda = null; this.tPreda = 0; this.testa = false; this.tClic = 0;
    this.via = { x: 0, z: 0, corri: false, campo: null }; this.tPiano = 0; this.scopo = null; this.tScopo = 0; this.tSpesa = -9; this.pace = true; this.strada = new Campo(partita.spazio.griglia, 30); this.meta = { x: 0, z: 0, largo: 0 }; this.e = { x: 0, z: 0, toccato: false };
    this.c = { avanti: 0, lato: 0, yaw: this.yaw, pitch: 0, corri: false, salta: false, accuccia: false, spara: false, mira: false, ricarica: false, usa: false, coltello: false, ispeziona: false, arma: null };
    this.cose = Object.fromEntries(partita.mappa.interazioni.map(i => [i.quale ?? i.arma ?? i.tipo, i]));
  }

  // I comandi per il prossimo passo.
  comandi(dt) {
    const { p, k, c, via } = this, g = p.giocatore; this.t += dt; this.tClic -= dt;
    c.avanti = c.lato = 0; c.corri = c.spara = c.ricarica = c.coltello = c.mira = false; c.arma = null; this.direzione = 0;
    if (this.conta++ % 6 === 0) this.percepisci(); // dieci volte al secondo
    this.scegliPreda(dt);
    if ((this.tScopo -= dt) <= 0) { this.tScopo = 0.4; this.scegliScopo(); }
    if ((this.tPiano -= dt) <= 0) { this.tPiano = k.ripensa * (0.8 + 0.4 * this.r()); this.decidi(); }
    if (!this.usa(dt)) { // non è davanti alla cosa che vuole: si sposta e combatte
      if (!via.campo) this.muovi(via.x, via.z, via.corri); else if (via.campo.verso(g.x, g.z, this.meta)) this.muovi(this.meta.x - g.x, this.meta.z - g.z, via.corri);
      if (this.direzione && (via.corri || !this.preda)) this.guarda(this.direzione, 0, dt); else this.combatti(dt);
      this.armeggia();
    }
    c.yaw = this.yaw; c.pitch = this.pitch;
    return c;
  }

  // ---- che cosa sa ----
  percepisci() {
    const { p, k, visti } = this, g = p.giocatore, { strada } = p.spazio;
    for (const [id, v] of visti) if (!p.zombie.includes(v.z) || v.z.stato === 'cade' || v.z.stato === 'via') visti.delete(id);
    for (const z of p.zombie) {
      if (z.stato === 'cade' || z.stato === 'via') continue;
      const dx = z.x - g.x, dz = z.z - g.z, d = Math.hypot(dx, dz), v = visti.get(z.id), fronte = Math.abs(angolo(Math.atan2(-dx, -dz) - this.yaw)) < 0.85;
      const vede = d < 26 && fronte && p.spazio.vede(g.x, 1.65, g.z, z.x, z.y + 1.4, z.z);
      if (vede || (d < k.sente && dentro(z))) visti.set(z.id, { z, da: v?.da ?? this.t, ultimo: this.t, vede }); else if (v) { v.vede = false; if (this.t - v.ultimo > 2.5) visti.delete(z.id); }
    }
    this.finestre = Object.values(p.entrate).filter(e => e.posti.some(q => q.chi)); // da qui ti colpiscono attraverso le assi
    // chi può arrivarmi addosso, e tra quanto
    this.minacce.length = 0; this.tocco = 99;
    for (const { z, da } of visti.values()) {
      if (!dentro(z) || this.t - da < k.reazione * 0.7) continue;
      const d = Math.hypot(z.x - g.x, z.z - g.z), giro = Math.max(d, z.diretto ? d : strada.distanza(z.x, z.z)), t = (giro - 1) / Math.max(z.passoSuo, 0.8);
      if (d < 13 && t < 6) this.minacce.push({ id: z.id, x: z.x, z: z.z, v: z.passoSuo * 1.02, vita: z.vita, tutta: z.vitaMax, tocca: 0, dietro: Math.max(0, giro - d) }); this.tocco = Math.min(this.tocco, t);
    }
  }

  scegliPreda(dt) {
    const { p, k } = this, g = p.giocatore; this.tPreda -= dt;
    if (this.preda && !this.visti.has(this.preda.id)) this.preda = null;
    if (this.preda && this.tPreda > 0) return;
    let voto = Infinity, chi = null;
    for (const v of this.visti.values()) {
      const z = v.z, dx = z.x - g.x, dz = z.z - g.z, d = Math.hypot(dx, dz); if (this.t - v.da < k.reazione || (!v.vede && d > k.sente)) continue;
      const q = (d - 1) / (z.passoSuo + 0.6) + (dentro(z) ? 0 : 4) + (v.vede ? 0 : 4) + Math.abs(angolo(Math.atan2(-dx, -dz) - this.yaw)) * 0.5 - (z === this.preda ? 0.6 : 0);
      if (q < voto) { voto = q; chi = z; }
    }
    if (chi !== this.preda) { this.preda = chi; this.testa = this.r() < k.testa; this.ex += (this.r() - 0.5) * k.mano * 4; this.ey += (this.r() - 0.5) * k.mano * 3; }
    this.tPreda = 0.35 + this.r() * 0.3;
  }

  // Quanti zombie di quest'ondata potrebbe ancora uccidere con i colpi che ha.
  get scorta() { const { p, k } = this; return p.armi.portate.reduce((s, a) => s + (a.colpi + a.riserva) * this.colpo(a) * (1 + 0.8 * k.testa * (a.dati.zone.testa - 1)), 0) * 0.6 / p.config.ondate.vita(Math.max(1, p.ondata)); }
  colpo(a) { return a.dati.danno * Math.min(a.dati.palle, 5) * (a.potenziata ? 2 : 1); }

  // ---- mira e fuoco ----
  guarda(yaw, pitch, dt) {
    const q = 1 - Math.exp(-dt * 14), m = this.k.gira * dt, a = angolo(yaw - this.yaw) * q, b = (pitch - this.pitch) * q;
    this.yaw = angolo(this.yaw + Math.max(-m, Math.min(m, a))); this.pitch += Math.max(-m, Math.min(m, b));
  }

  combatti(dt) {
    const { p, k, c, preda: z } = this, g = p.giocatore, a = p.armi.mano, n = () => (this.r() + this.r() + this.r() - 1.5) * 2;
    // la mano trema: un errore che va e viene, più grande se ci si muove
    const q = Math.exp(-dt / 0.28), s = k.mano * (1 + 0.5 * Math.hypot(g.vx, g.vz) / 3.2) * (1 - 0.35 * g.mira) * Math.sqrt(1 - q * q);
    this.ex = this.ex * q + n() * s; this.ey = this.ey * q + n() * s * 0.8;
    if (!z) { this.guarda(this.yaw + 5 * dt * Math.sin(this.t * 0.4), 0, dt); return; } // si guarda intorno
    const alto = z.striscia ? (this.testa ? 0.42 : 0.24) : (this.testa ? 1.65 : 1.22), av = z.striscia ? (this.testa ? 0.6 : 0.2) : 0.05;
    const dx = z.x + Math.sin(z.giro) * av - g.x, dy = z.y + alto - g.y - g.altezza, dz = z.z + Math.cos(z.giro) * av - g.z, d = Math.hypot(dx, dz), Y = Math.atan2(-dx, -dz), P = Math.atan2(dy, d);
    this.guarda(Y + this.ex, P + this.ey, dt); if (this.via.corri) return;
    if (k.casa && this.t - this.tSpesa < 1.5 && p.ondate.fase === 'corso' && !p.ondate.daNascere && p.ondate.vivi === 1 && this.tocco > 0.8) return; // l'ultimo lo lascia vivo finché ha da fare la spesa
    const senza = this.scorta < 0.5, vuoto = p.armi.portate.every(q => !q.colpi && !q.riserva), vicini = this.minacce.filter(m => Math.hypot(m.x - g.x, m.z - g.z) < 2.6).length;
    if ((senza || z.vita <= p.config.coltello.danno) && (vuoto || vicini <= 2) && d < (senza || k.giri > 10 ? 2.0 : 1.4) && Math.abs(angolo(Y - this.yaw)) < 0.4) { c.coltello = this.t % 0.2 < 0.1; return; }
    c.mira = d > (this.tocco < 2.5 ? 5 : 3.5) && k.mira > (z.id * 0.618) % 1; // sotto attacco non rallenta per mirare
    const errore = Math.hypot(angolo(Y - this.yaw) * Math.cos(P), P - this.pitch), largo = Math.atan((this.testa ? 0.13 : 0.26) / Math.max(0.6, d)) + (a.id === 'pompa' ? 0.05 : 0.012 + k.mano * 0.35);
    if (!this.visti.get(z.id)?.vede || errore > largo || d > a.dati.distanza[0] * 1.2 + 1) return; // da più lontano è sprecato
    if (a.dati.auto) c.spara = true; else if (this.tClic <= 0) { c.spara = true; this.tClic = (0.8 + 0.4 * this.r()) / Math.min(k.clic, a.dati.cadenza); }
  }

  vale(a, d = 5) { return (a.colpi + a.riserva ? 1 : 0.01) * this.colpo(a) * Math.min(a.dati.cadenza, 9) * (a.id === 'pompa' && d > 8 ? 0.1 : 1); }

  armeggia() {
    const { p, c, scopo: s } = this, { armi, giocatore: g } = p, a = armi.mano, altra = armi.portate[1 - armi.indice], d = this.preda ? Math.hypot(this.preda.x - g.x, this.preda.z - g.z) : 99; if (armi.stato !== 'pronta') return;
    if (s?.mano && this.tocco > 2.5 && Math.hypot(s.x - g.x, s.z - g.z) < 2) { if (a.id !== s.mano) c.arma = 1 - armi.indice; return; } // l'arma da cambiare o da potenziare va in mano
    const vale = q => this.vale(q, d) * (q.colpi ? 1 : this.tocco < 2 ? 0.3 : 0.95);
    if (altra && !this.via.corri && vale(altra) > vale(a) * 1.25) { c.arma = 1 - armi.indice; return; }
    if (armi.puoRicaricare() && ((a.colpi < a.caricatore * 0.35 && (this.tocco > 1.8 || this.via.corri)) || (a.colpi < a.caricatore * 0.7 && this.tocco > 4 && d > 12))) c.ricarica = true;
  }

  // ---- spostarsi ----
  muovi(x, z, corri) {
    const L = Math.hypot(x, z); if (L < 1e-3) return; const s = Math.sin(this.yaw), q = Math.cos(this.yaw), { c } = this;
    this.direzione = Math.atan2(-x, -z) || 1e-9; c.avanti = (-s * x - q * z) / L; c.lato = (q * x - s * z) / L; c.corri = corri && c.avanti > 0.6;
  }

  // Quanto è aperto un posto: distanza media dai muri in 12 direzioni (gli angoli sono trappole).
  aperto(x, z) {
    const { griglia } = this.p.spazio, c = griglia.cella(x, z), chiave = c + griglia.versione * 1e6; let v = this.apertura.get(chiave); if (v !== undefined) return v;
    v = 0; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; let d = 0.4; while (d < 6 && griglia.margine[griglia.cella(x + Math.sin(a) * d, z + Math.cos(a) * d)] > 0.12) d += 0.3; v += d; }
    this.apertura.set(chiave, v /= 12); return v;
  }

  // Punti sparsi nelle stanze aperte, uno ogni quattro metri circa, ognuno con la sua mappa delle distanze: servono a sapere dove può ancora andare.
  rifugi() {
    const { p } = this, { griglia, stanze } = p.spazio; if (this.mete?.versione === griglia.versione) return this.mete;
    this.mete = [];
    for (const s of stanze) if (p.stanzeAperte.has(s.id)) {
      const nx = Math.max(1, Math.round((s.x1 - s.x0) / 4)), nz = Math.max(1, Math.round((s.z1 - s.z0) / 4));
      for (let i = 0; i < nx * nz; i++) {
        const q = griglia.libera(s.x0 + (s.x1 - s.x0) * (i % nx + 0.5) / nx, s.z0 + (s.z1 - s.z0) * (Math.floor(i / nx) + 0.5) / nz, 0.4, 1.5); if (!q) continue;
        const campo = new Campo(griglia, 40); campo.inizia(q.x, q.z); campo.avanza(); this.mete.push({ x: q.x, z: q.z, campo });
      }
    }
    this.mete.versione = griglia.versione; this.casa = this.mete.filter(m => p.spazio.stanza(m.x, m.z) === 'atrio').sort((a, b) => Math.hypot(a.x, a.z - 5) - Math.hypot(b.x, b.z - 5))[0];
    return this.mete;
  }

  // Quanta parte della mappa può ancora raggiungere prima di loro, da 0 (in trappola) a 1. I posti a pochi passi contano poco: una stanza cieca non è una via di fuga.
  liberta(x, z, Q) {
    let libera = 0, tutta = 0;
    for (const { campo } of this.rifugi()) {
      const d = campo.distanza(x, z), io = d / 4.8; if (io > 7) continue;
      const peso = Math.min(1, d / 9) ** 2; let loro = 99; tutta += peso;
      for (const m of Q) if (m.vita > 0) { const q = campo.distanza(m.x, m.z) / m.v; if (q < loro) loro = q; }
      libera += peso * Math.min(1, Math.max(0, loro - io - 0.2));
    }
    return tutta ? libera / tutta : 1;
  }

  // Dove andare adesso: immagina tante strade (fermo, le direzioni attorno, lo scopo e, per chi è bravo, i rifugi e giri a tratti) con gli zombie che lo
  // inseguono, il fiato che cala, la ricarica che va avanti e i colpi che spara quando non corre. Tiene quella che costa meno.
  decidi() {
    const { p, k, e, via, minacce: M, scopo } = this, g = p.giocatore, { griglia } = p.spazio, { armi } = p; this.rifugi();
    if (scopo && this.versione !== griglia.versione) this.punta(scopo);
    if (!M.length) {
      const meta = scopo ?? this.casa, d = Math.hypot(meta.x - g.x, meta.z - g.z), va = scopo || (k.casa && d > 5);
      Object.assign(via, { x: 0, z: 0, corri: va && g.fiato > 0.3 && d > (scopo ? 4 : 12), campo: va ? (scopo ? this.strada : meta.campo) : null }); this.giro = null; return;
    }
    const h = 0.2, passi = Math.round(k.orizzonte / h), svelto = !g.affannato && g.fiato > 0.12, a = armi.mano, { zone, ricarica, cadenza, auto } = a.dati;
    const uno = this.colpo(a) * 0.55 * (1 + k.testa * (zone.testa - 1)), raffica = (auto ? cadenza * 0.8 : Math.min(k.clic, cadenza)) * h; // danno medio di un colpo sparato, e quanti ne partono in un passo
    const lama = this.scorta < 0.5 && this.preda, dolore = k.dolore / g.vita, Q = M.map(m => ({ ...m })), scelta = { costo: Infinity, strada: null };
    const prova = (strada, premio = 0) => { // strada: { campo, corri } oppure { tratti: [[direzione o null, corre, quanti passi, curva]…] }
      const { campo, tratti } = strada; let x = g.x, z = g.z, c = campo ? griglia.aperta(x, z) : -1, avanzo = 0, costo = -premio, fiato = g.fiato, verso = this.yaw, n = 0, restano = tratti?.[0][2] ?? passi, vicinoR = 5;
      let colpi = a.colpi, tR = armi.stato === 'ricarica' ? Math.max(h, armi.durata - armi.tStato) : 0; for (let i = 0; i < M.length; i++) Object.assign(Q[i], M[i]);
      for (let s = 0; s < passi && costo < scelta.costo + 20; s++) {
        if (tratti && restano-- <= 0 && n < tratti.length - 1) { n++; restano = tratti[n][2] - 1; }
        const curva = campo ? 0 : tratti[n][3] ?? 0, dir = campo ? 0 : tratti[n][0] === null ? null : tratti[n][0] + curva * h * (tratti[n][2] - restano), corre = (campo ? strada.corri : tratti[n][1]) && fiato > 0, px = x, pz = z; let v = corre ? 5.3 : vicinoR > 5.5 && colpi > 0 && tR <= 0 ? 1.8 : 2.8; fiato = Math.min(1, fiato + (corre ? -h / 7 : h / 5));
        if (campo) for (avanzo += v * h; c >= 0;) { const giu = campo.scende(c); if (giu < 0) break; const L = Math.hypot(griglia.cx(giu) - x, griglia.cz(giu) - z); if (L > avanzo) break; avanzo -= L; c = giu; x = griglia.cx(c); z = griglia.cz(c); }
        else if (dir !== null) {
          if (corre) { const manca = angolo(dir - verso); if (Math.abs(manca) > 0.8) v = 2.8; verso = Math.abs(manca) > k.gira * h ? verso + Math.sign(manca) * k.gira * h : dir; } // prima di correre bisogna voltarsi
          p.spazio.muovi(x, z, 0.3, -Math.sin(dir) * v * h, -Math.cos(dir) * v * h, null, e); x = e.x; z = e.z;
        }
        for (const m of Q) if (m.vita > 0 && !m.dietro) { // i corpi non si attraversano
          const q = Math.hypot(x - m.x, z - m.z); if (q < 0.62 && q < Math.hypot(px - m.x, pz - m.z)) { x = px; z = pz; costo += 1.5; if (campo) c = griglia.aperta(x, z); break; }
        }
        for (const f of this.finestre) if (Math.hypot(x - f.x, z - f.z) < 1.9) costo += 1.5;
        let vicino = null; vicinoR = 14;
        for (const m of Q) {
          if (m.vita <= 0) continue;
          const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz) || 1e-6, q = Math.min(m.v * h, Math.max(0, d - 0.8)), fa = Math.min(q, m.dietro); // prima deve girare l'angolo
          m.dietro -= fa; m.x += dx / d * (q - fa); m.z += dz / d * (q - fa);
          const r = d - q + fa + m.dietro, D = 1.3 + m.v * k.anticipo;
          if (r < 1.35) { costo += 1; if ((m.tocca += h) > 0.4) { m.tocca -= 1.2; costo += dolore; } } // chi ti sta addosso mezzo secondo ti colpisce
          else { if (m.tocca > 0) m.tocca = 0; if (r < D && !(lama && m.id === this.preda.id)) costo += (D - r) / D; }
          if (s === passi - 1) costo += Math.max(0, 2.5 - Math.max(0.3, (r - 1.2) / m.v)) * 1.5;
          if (r < vicinoR && !m.dietro) { vicinoR = r; vicino = m; }
        }
        if (tR > 0) { if ((tR -= h) <= 0) colpi = Math.min(a.caricatore, a.riserva); }
        else if (colpi <= 0) tR = a.riserva ? ricarica.tattica ?? 2.4 : 99;
        else if (!corre && vicino) {
          verso = Math.atan2(x - vicino.x, z - vicino.z); const spara = Math.min(colpi, raffica), q = Math.min(spara * uno, vicino.vita); colpi -= spara; vicino.vita -= q; costo -= k.preme * q / vicino.tutta;
        }
      }
      costo += Math.max(0, 4 - this.aperto(x, z)) * (0.3 + Math.min(1.5, M.length * 0.12)) + (1 - fiato) * 1.5 + (lama ? Math.hypot(this.preda.x - x, this.preda.z - z) * 1.5 : 0);
      if (k.nido && costo < scelta.costo && this.casa) costo += Math.max(0, Math.min(40, this.casa.campo.distanza(x, z)) - 8) * k.nido;
      if (costo < scelta.costo && k.liberta) costo += (1 - this.liberta(x, z, Q)) * k.liberta * Math.min(1, M.length / 5);
      if (costo < scelta.costo) { scelta.costo = costo; scelta.strada = strada; }
    };
    if (this.giro) { const t = this.giro.tratti, u = t[0]; u[0] += (u[3] ?? 0) * h; if (--u[2] <= 0) { if (t.length > 1) t.shift(); else u[2] = 1; } prova(this.giro, 1); } // continua quello che aveva in mente, se va ancora bene
    prova({ tratti: [[null, false, passi]] }, 0.2);
    if (scopo) prova({ campo: this.strada, corri: svelto && g.fiato > 0.3 }, scopo.urgente || this.pace ? 12 : 4);
    for (let i = 0; i < 16; i++) { const v = i * Math.PI / 8; prova({ tratti: [[v, false, passi]] }); if (svelto && this.r() < k.corre) prova({ tratti: [[v, true, passi]] }); }
    if (this.tocco < 4) {
      if (k.liberta) for (const m of this.mete) if (m.campo === via.campo || this.r() < 0.4) prova({ campo: m.campo, corri: svelto }, m.campo === via.campo ? 1 : 0);
      for (let i = 0; i < k.giri; i++) { // giri a caso: due archi uno dopo l'altro, larghi o stretti, quasi sempre di corsa
        const v = this.r() * 6.283, w = (this.r() * 2 - 1) * 1.6, n = Math.round(passi * (0.25 + 0.5 * this.r())), c1 = svelto && this.r() < 0.75, c2 = svelto && this.r() < 0.75;
        prova({ tratti: [[v, c1, n, w], [v + w * h * n, c2, passi - n, (this.r() * 2 - 1) * 1.6]] });
      }
    }
    const { strada: S } = scelta, [dir, corre] = S.tratti?.[0] ?? [0, S.corri]; this.giro = S.tratti?.length > 1 || (S.tratti && corre) ? { tratti: S.tratti.map(q => [...q]) } : null;
    via.campo = S.campo ?? null; via.corri = corre; via.x = S.tratti && dir !== null ? -Math.sin(dir) : 0; via.z = S.tratti && dir !== null ? -Math.cos(dir) : 0;
  }

  // ---- spese e lavori ----
  punta(s) { this.scopo = s; this.strada.inizia(s.x, s.z); this.strada.avanza(); this.versione = this.p.spazio.griglia.versione; }

  scegliScopo() {
    const { p, k } = this, calma = p.ondate.fase === 'pausa' || (p.ondate.daNascere === 0 && p.ondate.vivi <= 2) || this.tocco > (this.scopo ? 3.5 : k.casa ? 8 : 6); let s = null; // fa la spesa quando nessuno può arrivargli addosso, e finisce quella cominciata
    this.pace = p.ondate.fase === 'pausa' || (!p.ondate.daNascere && p.ondate.vivi <= 1); // con uno solo in giro ha tempo di fare tutto
    if (this.scopo && this.t - this.scopo.da > (this.pace ? 45 : 16)) { this.saltati++; this.scopo = null; this.tScopo = 5; return; } // non ci riesce: lascia perdere per ora
    const { distributore: d, tavolo: t } = p.interazioni;
    if (t.fase === 'pronta') s = this.luogo('tavolo_operatorio', false, this.peggiore()); else if (d.fase === 'pronta') s = this.luogo('distributore', false, this.peggiore());
    else if (this.scorta < k.scorte && p.ondata) s = this.munizioni(true);
    if (!s && (calma || this.tocco > 3)) s = this.munizioni(false);
    if (!s && calma) s = (p.ondata ? this.spesa() : null) ?? (this.scopo?.assi || (this.tocco > 6 && this.r() < k.assi) ? this.assi() : null);
    if (s && !s.assi) this.tSpesa = this.t;
    if (!s) this.scopo = null; else if (!this.scopo || this.scopo.nome !== s.nome) this.punta({ ...s, da: this.t }); else this.scopo.urgente = s.urgente;
  }

  luogo(nome, urgente = false, mano = null) {
    const i = this.cose[nome], a = i.giro * Math.PI / 180, q = this.p.spazio.griglia.libera(i.x + Math.sin(a) * 0.85, i.z + Math.cos(a) * 0.85, 0.3, 1.5) ?? i;
    return { nome, id: i.id, x: q.x, z: q.z, gx: i.x, gz: i.z, urgente, mano };
  }

  // Quando le mani sono piene, l'arma da dare via è quella che vale meno.
  peggiore() { const { portate } = this.p.armi; return portate.length < this.p.config.armiMassime ? null : portate.reduce((a, b) => (this.vale(b) < this.vale(a) ? b : a)).id; }

  // Munizioni alla parete; se sta finendo tutto, anche un'arma nuova qualsiasi: la più a buon mercato che può permettersi.
  munizioni(urgente) {
    const { p } = this, g = p.giocatore, { armi } = p; let s = null, costo = g.punti + 1;
    for (const nome of ['pompa', 'mitra', 'fucile']) {
      const i = this.cose[nome], a = armi.portate.find(q => q.id === nome); if (!p.stanzeAperte.has(i.stanza) || (a ? a.riserva > a.riservaMax * (urgente ? 0.9 : g.punti > 3000 ? 0.75 : 0.35) : !urgente)) continue; // chi è ricco fa il pieno
      const q = a ? p.interazioni.prezzoMunizioni(i, a) : i.costo; if (q < costo) { costo = q; s = this.luogo(nome, urgente, a ? null : this.peggiore()); }
    }
    return s;
  }

  // La prossima cosa da comprare, se bastano i punti (prima le porte per arrivarci).
  spesa() {
    const { p } = this, g = p.giocatore, { armi, porte } = p, ha = id => armi.portate.some(a => a.id === id);
    for (const cosa of PIANI[this.k.piano] ?? this.k.piano) {
      const nome = cosa.replace(/2$/, '').replace('tavolo', 'tavolo_operatorio'), i = this.cose[nome], tavolo = nome === 'tavolo_operatorio'; if (this.fatti.has(cosa)) continue;
      if (porte[cosa]) { if (porte[cosa].aperta) { this.fatti.add(cosa); continue; } return g.punti < porte[cosa].costo ? null : this.porta(cosa); } // una porta per avere un giro ad anello
      if ((tavolo && armi.portate.filter(a => a.potenziata).length >= (cosa === 'tavolo' ? 1 : 2)) || (nome === 'generatore' && p.corrente) || p.flebo.includes(nome) || ha(nome)) { this.fatti.add(cosa); continue; }
      if (i.tipo === 'arma_muro' && armi.portate.length > 1 && !ha('pistola') && nome !== 'fucile') { this.fatti.add(cosa); continue; }
      const daFare = armi.portate.filter(a => !a.potenziata).sort((a, b) => this.vale(b) - this.vale(a))[0]; if (tavolo && (armi.portate.length < 2 || !daFare)) continue;
      if (tavolo && !this.pace) return null; // l'arma resta sul tavolo per qualche secondo: solo quando non c'è più nessuno in giro
      const altra = armi.portate.find(a => a !== daFare); if (tavolo && altra.riserva < altra.riservaMax * 0.6) { const m = this.cose[altra.id], prezzo = m ? p.interazioni.prezzoMunizioni(m, altra) : 0; if (g.punti < i.costo + prezzo) return null; if (m && p.stanzeAperte.has(m.stanza)) return this.luogo(altra.id); } // non resta con l'altra arma scarica in mano
      const chiusa = PERCORSI[i.stanza].find(id => !porte[id].aperta); if (g.punti < (chiusa ? porte[chiusa].costo : i.costo)) return null; // mette da parte
      if (chiusa) return this.porta(chiusa);
      if (nome === 'distributore') this.fatti.add(cosa);
      return this.luogo(nome, false, tavolo ? daFare.id : i.tipo === 'arma_muro' ? this.peggiore() : null);
    }
    return null;
  }

  porta(id) {
    const { p } = this, a = p.mappa.aperture.find(q => q.id === id), [ux, uz] = a.asse === 'x' ? [0, 1] : [1, 0], qua = p.stanzeAperte.has(p.spazio.stanza(a.x + ux * 0.5, a.z + uz * 0.5)) ? 1 : -1;
    return { nome: id, id, x: a.x + ux * qua * 0.8, z: a.z + uz * qua * 0.8, gx: a.x, gz: a.z };
  }

  // La finestra rotta più vicina, se in quest'ondata le assi danno ancora punti.
  assi() {
    const { p } = this, g = p.giocatore; let s = null, d = 9; if (p.interazioni.puntiAssi >= p.config.assi.tetto(p.ondata)) return null;
    for (const e of Object.values(p.entrate)) { const q = Math.hypot(e.x - g.x, e.z - g.z); if (e.assi < e.massimo && q < d && p.spazio.stanza(g.x, g.z) === e.stanza) { d = q; s = { nome: e.id, id: e.id, x: e.x + e.fx * 1.1, z: e.z + e.fz * 1.1, gx: e.x, gz: e.z, assi: true }; } }
    const q = s && p.spazio.griglia.libera(s.x, s.z, 0.3, 1.2); return q ? Object.assign(s, q) : null;
  }

  // Se è arrivato davanti allo scopo lo guarda e preme «usa». true = si sta occupando di quello.
  usa(dt) {
    const { p, c, scopo: s } = this, g = p.giocatore, tasto = c.usa; c.usa = false; if (!s || this.tocco < (s.urgente ? 0.5 : 1.2)) return false;
    const d = Math.hypot(s.x - g.x, s.z - g.z), pronto = p.prossima?.id === s.id; if (d > 0.35 && !pronto) return false;
    this.guarda(Math.atan2(-(s.gx - g.x), -(s.gz - g.z)), -0.1, dt); if (d > 0.35) this.muovi(s.x - g.x, s.z - g.z, false);
    if (s.mano && p.armi.mano.id !== s.mano) { this.armeggia(); return true; }
    if (pronto && !p.prossima.puo && p.prossima.tipo !== 'entrata') { this.scopo = null; this.tScopo = 1; return true; }
    c.usa = pronto && (p.prossima.tipo === 'generatore' || p.prossima.tipo === 'entrata' || !tasto); return true;
  }
}

// Una partita intera. `controlla(p, robot)` viene chiamata a ogni passo.
export function gioca({ profilo = 'normale', seme = 1, ondate = 60, vivi = CONFIG.ondate.vivi, config = CONFIG, minuti = 60, controlla = null, immortale = false, arredi: mobili = arredi, mappa: pianta = mappa }) {
  const p = new Partita({ mappa: pianta, arredi: mobili, seme, config: configura({ ondate: { vivi }, ...(immortale ? { zombie: { attacco: { danno: 0 } } } : {}) }, config) }), robot = new Robot(p, profilo, seme), { eventi } = p;
  const s = { seme, durate: [], inizio: 0, spari: 0, colpi: 0, porte: 0, ferite: 0, cose: [], spesi: 0, perOndata: [] };
  eventi.su('ondata_inizio', () => { s.inizio = p.tempo; }); eventi.su('ondata_fine', () => { s.durate.push(p.tempo - s.inizio); s.perOndata.push(p.guadagnati); });
  eventi.su('sparo', () => s.spari++); eventi.su('colpito', e => { if (e.arma !== 'coltello') s.colpi++; }); eventi.su('porta', () => s.porte++); eventi.su('ferito', () => s.ferite++);
  eventi.su('arma_presa', e => s.cose.push(`${e.arma}${e.potenziata ? '+' : ''}@${p.ondata}`)); eventi.su('flebo', e => s.cose.push(`${e.quale}@${p.ondata}`)); eventi.su('corrente', () => s.cose.push(`corrente@${p.ondata}`)); eventi.su('punti', e => { if (e.delta < 0) s.spesi -= e.delta; });
  const passo = p.config.passo, fine = minuti * 60 / passo; let n = 0;
  while (p.stato === 'gioco' && p.ondata <= ondate && n++ < fine) { p.aggiorna(passo, robot.comandi(passo)); controlla?.(p, robot); }
  const g = p.giocatore; return Object.assign(s, { ondata: Math.min(p.ondata, ondate), morto: p.stato === 'morto', tempo: p.tempo, punti: p.guadagnati, uccisioni: g.uccisioni, teste: g.teste, flebo: p.flebo.length, sblocchi: p.branco.sblocchi, ricollocati: p.branco.ricollocati, partita: p, robot });
}

export const media = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

if (process.argv[1] === fileURLToPath(import.meta.url) && !process.env.NODE_TEST_CONTEXT) {
  const [profilo = 'normale', quanti = 10, ondate = 60, vivi = CONFIG.ondate.vivi] = process.argv.slice(2), R = [];
  for (let i = 1; i <= +quanti; i++) {
    const t = performance.now(), r = gioca({ profilo, seme: i, ondate: +ondate, vivi: +vivi }); R.push(r); r.partita = r.robot = null;
    console.log(`seme ${String(i).padStart(2)}  ondata ${String(r.ondata).padStart(2)}${r.morto ? ' †' : '  '}  ${(r.tempo / 60).toFixed(1)} min  punti ${String(r.punti).padStart(6)}  uccisi ${String(r.uccisioni).padStart(4)}  teste ${(100 * r.teste / Math.max(1, r.uccisioni)).toFixed(0)}%  a segno ${(100 * r.colpi / Math.max(1, r.spari)).toFixed(0)}%  ferite ${r.ferite}  sblocchi ${r.sblocchi}/${r.ricollocati}  [${r.cose.join(' ')}]  ${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
  const O = R.map(r => r.ondata).sort((a, b) => a - b); console.log(`\n${profilo}: ondata media ${media(O).toFixed(1)}, da ${O[0]} a ${O.at(-1)}, mediana ${O[O.length >> 1]}`);
  for (let i = 0; i < 40; i++) { const d = R.map(r => r.durate[i]).filter(Boolean); if (d.length) process.stdout.write(`o${i + 1}: ${media(d).toFixed(0)}s  `); } console.log();
}
