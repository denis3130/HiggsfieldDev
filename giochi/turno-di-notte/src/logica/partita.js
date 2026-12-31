// La partita: mette insieme spazio, giocatore, armi, zombie, ondate e interazioni e li manda avanti a passi fissi.
// Uso:  const p = new Partita({ mappa, arredi, seme });  p.eventi.su('sparo', …);  a ogni fotogramma  p.aggiorna(dt, comandi);
// Le posizioni che si leggono da fuori (giocatore e zombie: x, y, z, giro, altezza) sono già smussate tra un passo e l'altro: si disegnano così come sono.
import { CONFIG } from './config.js';
import { Eventi } from './eventi.js';
import { caso } from './caso.js';
import { Spazio } from './spazio.js';
import { Giocatore } from './giocatore.js';
import { Armeria } from './armi.js';
import { Branco } from './zombie.js';
import { Ondate } from './ondate.js';
import { Interazioni } from './interazioni.js';
import { Sagome } from './sagome.js';

const FERMO = { avanti: 0, lato: 0, yaw: 0, pitch: 0, corri: false, salta: false, accuccia: false, spara: false, mira: false, ricarica: false, usa: false, coltello: false, ispeziona: false, arma: null };
const TOCCHI = ['salta', 'spara', 'ricarica', 'usa', 'coltello', 'ispeziona'];   // di questi conta il momento in cui si preme
const GIRO = Math.PI * 2;

export class Partita {
  constructor({ mappa, arredi = {}, config = CONFIG, seme = 1 }) {
    Object.assign(this, { mappa, config, seme, eventi: new Eventi(), tempo: 0, stato: 'gioco', corrente: false, zombie: [], flebo: [], prossima: null, guadagnati: 0 });
    this.caso = Object.fromEntries(['armi', 'zombie', 'ondate', 'premi', 'nascite'].map(n => [n, caso(`${seme} ${n}`)])); // ognuno il suo: sparare non cambia chi nasce
    this.spazio = new Spazio(mappa, arredi, config);
    this.porte = Object.fromEntries(mappa.aperture.filter(a => a.tipo === 'porta').map(a => [a.id, { aperta: false, t: 0, costo: a.costo, tra: a.tra }]));
    this.entrate = this.spazio.entrate;
    this.comandi = { ...FERMO }; this.premuti = { arma: null }; this.tenuti = { arma: null };
    for (const n of TOCCHI) this.premuti[n] = this.tenuti[n] = false;
    this.giocatore = new Giocatore(config, mappa.giocatore); this.comandi.yaw = this.giocatore.yaw;
    this.armi = new Armeria(this); this.branco = new Branco(this, mappa.aperture); this.ondate = new Ondate(this); this.interazioni = new Interazioni(this, mappa);
    this.bersagli = new Sagome(this.zombie);  // il gioco ci mette le sagome attaccate alle ossa
    this.resto = 0; this.tCampo = 0; this.occhio = [0, 0, 0];
    const { x, y, z, altezza } = this.giocatore; this.prima = { x, y, z, altezza }; this.vero = { x, y, z, altezza }; this.mostra(1);
    this.raggiungibili(); this.spazio.campo(x, z, true);
  }

  get ondata() { return this.ondate.numero; }
  get bersaglio() { return this.stato === 'gioco'; }                    // gli zombie possono colpire
  effetto(nome) { return this.flebo.includes(nome) ? this.config.flebo[nome] : null; }
  occhi() { return this.occhio; }                                       // da dove si vede e si spara: l'ultimo punto disegnato

  // Manda avanti la partita di dt secondi (quanti passi ci stanno; il resto si tiene per la prossima volta).
  aggiorna(dt, comandi) {
    const { passo, dtMassimo } = this.config;
    this.ascolta(comandi ?? FERMO); this.riprendi();
    this.resto += Math.min(Math.max(dt, 0), dtMassimo);
    while (this.resto >= passo - 1e-9) { this.unPasso(passo); this.resto = Math.max(0, this.resto - passo); }
    this.mostra(this.resto / passo);
  }

  // I tasti premuti si ricordano fino al prossimo passo, anche se il fotogramma dura meno di un passo.
  ascolta(c) {
    const k = this.comandi, vivo = this.stato === 'gioco';
    if (vivo) for (const n in FERMO) k[n] = c[n] ?? (n === 'yaw' || n === 'pitch' ? k[n] : FERMO[n]);
    else for (const n in FERMO) if (n !== 'yaw' && n !== 'pitch') k[n] = FERMO[n];
    k.pitch = Math.max(-1.5, Math.min(1.5, k.pitch));
    for (const n of TOCCHI) { if (k[n] && !this.tenuti[n]) this.premuti[n] = true; this.tenuti[n] = k[n]; }
    if (k.arma != null && k.arma !== this.tenuti.arma) this.premuti.arma = k.arma;
    this.tenuti.arma = k.arma;
  }

  unPasso(dt) {
    const { giocatore: g, spazio, zombie, prima } = this;
    prima.x = g.x; prima.y = g.y; prima.z = g.z; prima.altezza = g.altezza;
    for (const z of zombie) { const p = z.prima; p.x = z.x; p.y = z.y; p.z = z.z; p.giro = z.giro; }
    this.tempo += this.stato === 'gioco' ? dt : 0;
    for (const id in this.porte) { const p = this.porte[id]; if (p.aperta && (p.t += dt) >= this.config.porte.apertura) spazio.porta(id, true); }
    // la strada verso il giocatore: si rifà ogni tanto, un pezzo per passo
    this.tCampo -= dt;
    if (!spazio.strada.aperto && this.tCampo <= 0) { this.branco.segnaFolla(); this.tCampo = this.config.campo.ogni; spazio.campo(g.x, g.z); } else if (spazio.strada.aperto) spazio.campo(g.x, g.z);
    g.avanza(dt, this);
    if (this.stato === 'gioco') { this.armi.avanza(dt); this.interazioni.avanza(dt); this.ondate.avanza(dt); }
    this.branco.avanza(dt);
    for (const n of TOCCHI) this.premuti[n] = false;
    this.premuti.arma = null;
  }

  // ---- disegno: tra il passo prima e quello dopo ----
  riprendi() {
    Object.assign(this.giocatore, this.vero);
    for (const z of this.zombie) { const v = z.vero; z.x = v.x; z.y = v.y; z.z = v.z; z.giro = v.giro; }
  }

  mostra(u) {
    const { giocatore: g, vero, prima, comandi: c, armi, occhio } = this;
    vero.x = g.x; vero.y = g.y; vero.z = g.z; vero.altezza = g.altezza;
    g.x = prima.x + (vero.x - prima.x) * u; g.y = prima.y + (vero.y - prima.y) * u; g.z = prima.z + (vero.z - prima.z) * u; g.altezza = prima.altezza + (vero.altezza - prima.altezza) * u;
    g.yaw = c.yaw + armi.rinculo.lato; g.pitch = c.pitch + armi.rinculo.su; occhio[0] = g.x; occhio[1] = g.y + g.altezza; occhio[2] = g.z;
    for (const z of this.zombie) {
      const v = z.vero, p = z.prima; v.x = z.x; v.y = z.y; v.z = z.z; v.giro = z.giro;
      let d = v.giro - p.giro; if (d > Math.PI) d -= GIRO; else if (d < -Math.PI) d += GIRO;
      z.x = p.x + (v.x - p.x) * u; z.y = p.y + (v.y - p.y) * u; z.z = p.z + (v.z - p.z) * u; z.giro = p.giro + d * u;
    }
  }

  // Mette il giocatore in un punto (prove e laboratorio).
  sposta(x, z, yaw = this.comandi.yaw) {
    const g = this.giocatore; this.riprendi(); g.vx = g.vz = 0; g.x = x; g.z = z; this.prima.x = x; this.prima.z = z; this.comandi.yaw = yaw; this.mostra(1); this.spazio.campo(x, z, true);
  }

  // ---- punti, colpi, morte ----
  punti(delta, motivo, p = null) { this.giocatore.punti += delta; if (delta > 0) this.guadagnati += delta; this.eventi.invia('punti', { delta, motivo, p }); }

  // Un colpo a segno su uno zombie.
  colpisci(z, { zona, osso, p, d, danno, forza, arma, altri }) {
    if (z.stato === 'cade' || z.stato === 'via') return;
    const { giocatore: g, eventi, branco, config: { punti } } = this; z.vita -= danno; const morto = z.vita <= 0;
    eventi.invia('colpito', { id: z.id, zona, osso, p, d, danno, morto, arma, forza, altri });
    if (!morto) { this.punti(punti.colpo, 'colpo', p); branco.reagisce(z, { zona, danno, forza, d }); return; }
    const motivo = arma === 'coltello' ? 'coltello' : zona === 'testa' ? 'testa' : 'uccisione';
    g.uccisioni++; if (zona === 'testa') g.teste++;
    this.punti(punti[motivo], motivo, p); branco.muore(z); eventi.invia('zombie_morto', { id: z.id, zona, osso, p, d, forza, arma });
  }

  // Il giocatore prende un colpo da `da` = [x, z].
  ferisci(danno, da) {
    const g = this.giocatore; if (this.stato !== 'gioco' || g.tDanno < g.k.protezione) return;
    g.vita = Math.max(0, g.vita - danno); g.tDanno = 0; this.eventi.invia('ferito', { danno, da, vita: g.vita });
    if (g.vita > 0) return;
    this.stato = 'morto'; this.prossima = null; g.corre = false;
    this.eventi.invia('morto', { ondata: this.ondata, uccisioni: g.uccisioni, teste: g.teste, punti: this.guadagnati, tempo: this.tempo });
  }

  accendi() { this.corrente = true; this.eventi.invia('corrente'); }

  // Le stanze a cui si arriva da dove sei: solo le loro aperture fanno entrare zombie.
  raggiungibili() {
    const { mappa, giocatore: g } = this, viste = new Set([this.spazio.stanza(g.x, g.z)]);
    for (let prima = 0; prima !== viste.size;) {
      prima = viste.size;
      for (const a of mappa.aperture) if (a.tipo === 'varco' || this.porte[a.id]?.aperta) { const [q, w] = a.tra; if (viste.has(q)) viste.add(w); else if (viste.has(w)) viste.add(q); }
    }
    for (const id in this.entrate) this.entrate[id].attiva = viste.has(this.entrate[id].stanza);
    this.stanzeAperte = viste;
  }
}
