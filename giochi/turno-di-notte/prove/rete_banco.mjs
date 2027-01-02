// Il banco per le prove della rete: una partita vera e una o più copie, ognuna con la sua ora e i suoi fotogrammi, collegate da un filo che ritarda, trema e perde messaggi.
// A muovere chi gioca sono i colleghi del computer col profilo di una persona.
import { readFileSync } from 'node:fs';
import { Partita } from '../src/logica/partita.js';
import { CONFIG, configura } from '../src/logica/config.js';
import { Collega } from '../src/logica/collega.js';
import { Ospite } from '../src/rete/ospite.js';
import { Specchio } from '../src/rete/specchio.js';
import { mappa, arredi } from './logica_robot.mjs';

export const ROTAIE = JSON.parse(readFileSync(new URL('../dati/rotaie.json', import.meta.url)));
const dado = seme => () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Un verso del filo. Come nella stanza vera: conta l'ultimo messaggio, l'ordine resta, qualcuno si perde.
class Filo {
  constructor(r, { ritardo, trema, perde }) { Object.assign(this, { r, ritardo, trema, perde, fila: [], ultimo: 0, massimo: 0, quanti: 0 }); }
  manda(t, m) { this.massimo = Math.max(this.massimo, m.length); this.quanti++; if (this.r() < this.perde) return; const a = Math.max(this.ultimo, t + this.ritardo + this.r() ** 3 * this.trema); this.ultimo = a; this.fila.push({ a, m }); }
  arriva(t, fn) { while (this.fila.length && this.fila[0].a <= t) fn(this.fila.shift().m); }
}

export class Banco {
  constructor({ squadra = 2, amici = 1, seme = 1, ritardo = 0.07, trema = 0.08, perde = 0.03, fps = 60, fpsAmico = 30, config = CONFIG, profilo = 'normale', guida = true, regge = 24, subito = true } = {}) {
    Object.assign(this, { t: 0, r: dado(seme * 7919 + 13), k: { ritardo, trema, perde }, fps, fpsAmico, profilo, guida, regge, config, amici: [], storia: [], detti: [], dice: null });
    const gente = CONFIG.rosso.squadra.slice(0, squadra).map((q, i) => (i && i > amici ? q : i ? { ...q, armi: [] } : { tipo: 'umano', nome: 'P0', corpo: null }));
    this.P = new Partita({ mappa, arredi, rotaie: ROTAIE, config, modo: 'rosso', seme, squadra: gente }); if (guida) this.P.io.cervello = new Collega(this.P.io, profilo); this.P.eventi.su('*', (d, n) => this.detti.push([this.t, n, d]));
    this.O = new Ospite(this.P, { nome: 'Denis', orologio: () => 100 + this.t }); this.tP = 0; if (subito) for (let i = 0; i < amici; i++) this.invita(`k${i}`, `Amico ${i + 1}`);
  }

  // Un amico chiede di entrare: la sua copia nasce quando gli arriva la prima fotografia.
  invita(chiave, nome, { attesa = 0.4 } = {}) {
    const posto = this.O.entra(chiave, nome, { regge: this.regge }); if (posto < 0) return null; const scarto = this.r() * 500, a = { chiave, nome, posto, da: this.t + attesa, prossimo: this.t + attesa, S: null, su: new Filo(this.r, this.k), giu: new Filo(this.r, this.k), ora: () => 1000 + scarto + this.t, eventi: [], vivo: true, elenco: null }; this.amici.push(a); return a;
  }
  va(a) { a.vivo = false; }                                        // se ne va senza dire niente

  avanti(s) { for (const fine = this.t + s; this.t < fine - 1e-9;) this.passo(); return this; }
  passo() {
    this.t += 1 / 240; const { P, O, t } = this;
    if (t >= this.tP) {
      this.tP += 1 / this.fps; for (const a of this.amici) a.su.arriva(t, m => O.riceve(a.posto, m)); O.prima(); P.aggiorna(1 / this.fps, this.comandi?.(P)); const f = O.manda(), e = JSON.stringify(O.elenco()); if (f) for (const a of this.amici) if (a.vivo) a.giu.manda(t, JSON.stringify({ f, chi: e }));
      const M = P.missione; this.storia.push({ t: t - 0, z: new Map(P.zombie.filter(z => z.stato !== 'cade' && z.stato !== 'via').map(z => [z.id, { x: z.x, z: z.z, y: z.y, stato: z.stato, giro: z.giro }])), s: M.barella.s, attiva: M.barella.attiva, cuore: M.cuore, fase: M.fase, n: M.numero, g: P.squadra.map(p => ({ x: p.giocatore.x, z: p.giocatore.z, stato: p.stato })) }); if (this.storia.length > 600) this.storia.shift();
    }
    for (const a of this.amici) if (a.vivo && t >= a.prossimo) {
      const dt = 1 / this.fpsAmico; a.prossimo += dt; a.giu.arriva(t, m => { const { f, chi } = JSON.parse(m), elenco = JSON.parse(chi); if (!a.S) { try { this.nasce(a, elenco, f); } catch (e) { a.errore = e; } return; } if (chi !== a.chi) { a.chi = chi; a.S.aggiornaElenco(elenco); } a.S.riceve(f); }); if (!a.S) continue;
      a.S.aggiorna(dt, a.comandi?.(a.S)); const m = a.S.manda(); if (m) a.su.manda(t, m); this.dice?.(a, t);
    }
  }
  nasce(a, elenco, f) {
    const posto = elenco.findIndex(q => q.k === a.chiave); if (posto < 0) return; a.S = new Specchio({ mappa, arredi, rotaie: ROTAIE, config: this.config, seme: 5, elenco, posto, testo: f, orologio: a.ora }); a.S.eventi.su('*', (d, n) => a.eventi.push([this.t, n, d])); if (this.guida) a.S.io.cervello = new Collega(a.S.io, this.profilo);
  }

  // Com'era la partita vera nell'istante che l'amico sta guardando adesso.
  allora(a) { const q = a.S.T + this.O.nato - 100; let i = this.storia.length - 1; while (i > 0 && this.storia[i].t > q) i--; return this.storia[i]; }
}
export { configura, CONFIG, Partita, Collega, Specchio, Ospite };
