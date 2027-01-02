// «Codice rosso» in scena: la squadra, la barella col paziente, l'ambulanza, la linea a terra; i suoni, le luci e le scritte di quello che succede.
//   const s = await Soccorso.carica(gioco)     scarica e prepara tutto (una volta sola, mentre si guarda il menu)
//   s.nuova(P)                                 partita nuova: si accende se è un «Codice rosso», se no sparisce
//   s.aggiorna(dt, P, camera)                  a ogni fotogramma, dopo le regole · s.ombre() per luci.corpi
//   s.segui(dt, P, camera, occhi)              la telecamera di chi è morto: segue un compagno; false se non c'è nessuno da seguire
import * as THREE from '../../lib/three/three.module.js';
import { quota } from '../mondo/quota.js';
import { prendi } from '../render/pacchi.js';
import { Ambulanza } from './ambulanza.js';
import { BarellaViva } from './barella.js';
import { Guida } from './guida.js';
import { ManoBarella } from './mano_barella.js';
import { Vivi } from './vivi.js';

const V = () => new THREE.Vector3(), _p = V(), _d = V(), _q = V(), _o = V();
const COLLEGHI = ['dottoressa', 'barelliere', 'medico1'], CORPI_IN_RETE = [...COLLEGHI, 'infermiera'];
const limita = (v, a, b) => Math.min(b, Math.max(a, v)), json = async u => (await prendi(u)).json();

export class Soccorso {
  static async carica(gioco) {
    const materiale = m => gioco.luci.mobile(m), corpi = [...COLLEGHI, ...Object.keys(gioco.config.zombie.corpi).filter(c => c.startsWith('paziente'))], [prese, rotaie] = await Promise.all([json('dati/prese.json'), json('dati/rotaie.json')]);
    const [vivi, barella, ambulanza] = await Promise.all([Vivi.carica({ dir: 'assets/', prese, corpi, qualita: gioco.motore.nomeQualita, materiale }), BarellaViva.carica({ materiale }), Ambulanza.carica({ materiale })]);
    return new Soccorso(gioco, { vivi, barella, ambulanza, rotaie });
  }

  constructor(gioco, parti) {
    Object.assign(this, { gioco, ...parti, P: null, gente: [], capsule: [], spia: null, ruote: null, motore: null, tBip: 0 }); const { vivi, barella, ambulanza } = this; this.guida = new Guida(); this.mano = new ManoBarella(gioco.vista, gioco.luci);
    const g = this.gruppo = new THREE.Group(); g.name = 'codice rosso'; g.visible = false; g.add(vivi.gruppo, vivi.armi.gruppo, barella.gruppo, ambulanza.gruppo, this.guida.gruppo, this.mano.gruppo); gioco.motore.scena.add(g);
    vivi.armi.figure = gioco.vista.vampata; vivi.chi = id => this.P?.squadra[id]; vivi.evento = (id, n) => this.passo(id, n);
    ambulanza.sposta = (x, y, z, giro) => gioco.ospedale.spostaAmbulanza(x, y, z, giro); ambulanza.evento = n => this.suona(n === 'apre' ? 'ambulanza_apre' : 'ambulanza_chiude', this.porte(), 1);
    barella.alBattito = cuore => { if (this.P?.missione.fase !== 'corri' || this.vicina() < 14) this.suona('monitor_bip', this.cuore(), .55, { tono: 1 + .12 * (1 - cuore / 100) }); };
  }

  // i corpi che servono per questa squadra e non ci sono ancora
  mancano(corpi) { return [...new Set(corpi)].filter(c => CORPI_IN_RETE.includes(c) && !this.vivi.corpi[c]); }
  async servono(corpi) { const materiale = m => this.gioco.luci.mobile(m); await Promise.all(this.mancano(corpi).map(c => this.vivi.aggiungi(c, { materiale }).catch(e => console.warn(`persona ${c}: ${e.message}`)))); }

  // ---- partita ----
  nuova(P) {
    const { vivi, gioco } = this, si = P.modo === 'rosso'; vivi.svuota(); this.mano.azzera(); this.taci(); this.spia = null; this.P = si ? P : null; this.gruppo.visible = si; gioco.ospedale.lampeggio?.vano?.(null); if (!si) return;
    vivi.collisione = (x, y, z, r) => P.spazio.sfera(x, y, z, r); this.guida.spegni(); this.eventi(P); this.aggiorna(1 / 60, P, gioco.motore.camera);
  }
  taci() { this.ruote?.ferma(); this.motore?.ferma(); this.ruote = this.motore = null; }
  ambiente() { const S = this.gioco.suono; this.taci(); if (!this.P) return; this.ruote = S.ciclo('barella_ruote', { p: this.cuore(), vol: 0 }); this.motore = S.ciclo('ambulanza_motore', { p: this.porte(), vol: .5 }); }

  // ---- dove sono le cose ----
  cuore() { const b = this.P.missione.barella; return [b.x, .95, b.z]; }
  porte() { const { p } = this.ambulanza.luce; return [p.x, p.y, p.z]; }
  vicina() { const b = this.P.missione.barella, g = this.P.giocatore; return Math.hypot(b.x - g.x, b.z - g.z); }
  testa(p, alto = 1.6) { const g = p.giocatore; return [g.x, alto + quota(g.z), g.z]; }
  suona(nome, p, vol = 1, k = {}) { return this.gioco.suono.suona(nome, { p, vol, ...k }); }

  // ---- un fotogramma ----
  aggiorna(dt, P, cam) {
    if (!this.P) return; const { vivi, barella, ambulanza, gente, gioco } = this, m = P.missione; ambulanza.aggiorna(dt, m); gioco.ospedale.lampeggio?.vano?.(ambulanza.luce);
    const c = barella.aggiorna(dt, m, ambulanza.carico); gente.length = 0; for (const p of P.squadra) if (p !== P.io) gente.push(p); if (c) gente.push(barella.paziente); vivi.aggiorna(dt, gente, cam); if (c) barella.respira(vivi.petto); if (P.io.tiene && gioco.comandi.occhi.pitch < -1.1) gioco.comandi.occhi.pitch = -1.1; this.mano.aggiorna(dt, P, cam);
    this.guida.aggiorna(dt, m, P.giocatore); const q = ambulanza.carico ?? m.barella; this.qui = c ? q : null;
    this.ruote?.vol(c ? limita(Math.abs(q.v) / 1.6, 0, 1.2) : 0); if (c) this.ruote?.sposta([q.x, .1, q.z]); if (this.motore) { const a = m.ambulanza; this.motore.vol(a.fase === 'via' ? 0 : a.fase === 'parte' || a.fase === 'torna' ? 1.3 : .5); this.motore.sposta(this.porte()); }
    if (m.critico && m.fase === 'spingi' && (this.tBip -= dt) <= 0) { this.tBip = 1.1; this.suona('monitor_allarme', this.cuore(), .7); }
  }

  // ombre morbide sotto i corpi e sotto la barella: [ax, ay, az, bx, by, bz, raggio]
  ombre() {
    const l = this.capsule; l.length = 0; if (!this.P) return l; l.push(...this.vivi.ombre()); const q = this.qui; if (q) { const s = Math.sin(q.giro), c = Math.cos(q.giro), y = (q.y ?? quota(q.z)) + .46, k = .68 * Math.sin(q.su || 0); for (const x of [-.17, .17]) l.push([q.x + x * c - s * .68, y - k, q.z - x * s - c * .68, q.x + x * c + s * .68, y + k, q.z - x * s + c * .68, .2]); } return l;
  }

  // Chi è morto guarda da dietro le spalle di un compagno, e gira lo sguardo attorno a lui.
  segui(dt, P, cam, occhi) {
    const vivi = P.squadra.filter(p => p !== P.io && p.stato !== 'morto'); if (!vivi.length) return false; const io = P.giocatore; let s = this.spia;
    if (!s || !vivi.includes(s)) { s = this.spia = vivi.sort((a, b) => Math.hypot(a.giocatore.x - io.x, a.giocatore.z - io.z) - Math.hypot(b.giocatore.x - io.x, b.giocatore.z - io.z))[0]; occhi.yaw = s.giocatore.yaw; occhi.pitch = -.12; this.da = null; }
    const g = s.giocatore, yaw = occhi.yaw, su = limita(occhi.pitch, -.8, .3), c = Math.cos(su), alto = (s.stato === 'vivo' ? 1.72 : 1.05) + quota(g.z); _o.set(g.x + Math.cos(yaw) * .38, alto, g.z - Math.sin(yaw) * .38); if (this.da) this.da.lerp(_o, 1 - Math.exp(-12 * dt)); else this.da = _o.clone();
    _d.set(Math.sin(yaw) * c, -Math.sin(su), Math.cos(yaw) * c); const t = P.spazio.raggio(this.da.x, this.da.y, this.da.z, _d.x, _d.y, _d.z, 2.5)?.t ?? 2.5; cam.position.copy(this.da).addScaledVector(_d, Math.max(.25, t - .22)); cam.rotation.set(su, yaw, 0, 'YXZ'); cam.updateMatrixWorld(); return true;
  }

  // ---- quello che succede ----
  passo(id, n) {
    const p = this.P?.squadra[id]; if (!p) return; const g = p.giocatore, v = Math.hypot(g.vx, g.vz), q = [g.x, .05, g.z]; if (n === 'tonfo') return this.suona('z_corpo_a_terra', q, .7);
    if (n.startsWith('piede') || n.startsWith('mano_')) this.suona(`passo_${g.z > 11 ? 'cemento' : p.superficie ?? 'linoleum'}`, q, v > 4 ? .95 : .6);
  }

  spara(d, p) {
    const { suono: S, effetti: E, luci: L, vista: W } = this.gioco, g = p.giocatore, arma = W.armi[d.arma]?.def, forza = arma?.vampata?.forza || 1; _d.set(...d.d); if (!this.vivi.spara(p.id, d.arma, 1, _p)) _p.set(g.x, 1.35 + quota(g.z), g.z).addScaledVector(_d, .75);
    S.suona(`${d.arma}_sparo`, { p: _p.toArray(), vol: .85, tono: d.potenziata ? .86 : 1 }); L.vampata(_p, forza * .8); E.fumoCanna(_p, _d, d.canne > 1 ? 1.6 : .7);
    if (_p.distanceToSquared(this.gioco.motore.camera.position) < 120) { _q.set(-_d.z, 0, _d.x).normalize(); E.bossolo(_o.copy(_p).addScaledVector(_d, -.42), _q.multiplyScalar(1.3 + Math.random()).add(_d.set(0, 1 + Math.random(), 0)), d.canne > 1 ? 1.9 : 1); }
  }

  eventi(P) {
    const { gioco: G, barella: B, vivi } = this, { suono: S, effetti: E, luci: L, schermo } = G, H = schermo.rosso, io = P.io.id, m = P.missione, su = (n, f) => P.eventi.su(n, f), altri = f => d => { if (d.chi != null && d.chi !== io) f(d, P.squadra[d.chi]); }, chi = f => d => f(d, P.squadra[d.chi], d.chi === io), dopo = (t, f) => G.dopo(t, () => { if (G.partita === P) f(); });
    // i compagni
    su('sparo', altri((d, p) => this.spara(d, p))); su('vuoto', altri((d, p) => this.suona(`${d.arma}_vuota`, this.testa(p, 1.3), .6)));
    su('ferito', altri((d, p) => { vivi.ferito(d.chi, d.da); const t = this.testa(p, 1.35); this.suona(`compagno_ferito_${p.corpo === 'dottoressa' || p.corpo === 'infermiera' ? 'f' : 'm'}`, t, .9); E.sangue(t, this.verso(d.da, p), { forza: .35 }); }));
    su('ricarica', altri((d, p) => { const a = p.armi.mano.id; if (a === 'pompa') return; this.suona(`${a}_caricatore_via`, this.testa(p, 1.3), .7); dopo((d.durata ?? 2) * .62, () => this.suona(`${a}_caricatore_dentro`, this.testa(p, 1.3), .7)); })); su('cartuccia', altri((d, p) => this.suona('pompa_cartuccia', this.testa(p, 1.3), .6))); su('coltello', altri((d, p) => this.suona('coltello_fendente', this.testa(p, 1.3), .7)));
    su('a_terra', chi((d, p, mio) => { this.suona('z_corpo_a_terra', this.testa(p, .2), .9); if (mio) { S.suona('fischio', { vol: .8 }); G.scossa = 1; } H.aTerra(p, mio); })); su('rialzato', chi((d, p, mio) => { this.suona('flebo', this.testa(p, 1), mio ? 1 : .6); if (mio) S.salute(p.giocatore.vita / p.giocatore.vitaMax); H.rialzato(p, mio, P.squadra[d.da]); })); su('caduto', chi((d, p, mio) => { if (mio) S.suona('morte'); H.caduto(p, mio); }));
    su('squadra', d => H.cambiata(d));
    // la missione
    su('chiamata', d => { S.suona('radio_apre'); this.guida.accendi(m.barella.rotaia); H.chiamata(d); }); su('sbloccata', () => { this.suona('barella_sblocca', this.cuore()); H.sbloccata(); }); su('barella_presa', chi((d, p) => this.suona('barella_presa', this.testa(p, 1), .8))); su('fase', d => H.fase(d));
    su('urto', d => { B.urto(0, .55); this.suona('barella_urto', d.p); const z = P.zombie.find(o => Math.hypot(o.x - d.p[0], o.z - d.p[2]) < .05); if (z) E.sangue(d.p, [Math.sin(m.barella.giro), .1, Math.cos(m.barella.giro)], { forza: .5 }); });
    su('paziente_colpito', d => { B.urto(0, .8); E.sangue([d.p[0], d.p[1] + quota(d.p[2]) + .1, d.p[2]], [Math.random() - .5, .5, Math.random() - .5], { forza: .55 }); this.suona('impatto_carne', d.p, .9); this.suona(`paziente_${m.paziente.sesso}`, d.p, 1, { chi: 'paziente' }); H.pazienteColpito(d); });
    su('defibrillato', () => { B.scarica(); this.suona('defibrillatore', this.cuore()); H.defibrillato(); }); su('paziente_salvato', d => { this.guida.spegni(); S.suona('ondata_fine'); H.salvato(d); }); su('paziente_perso', d => { this.guida.spegni(); this.suona('monitor_piatto', this.cuore(), 1); H.perso(d); });
    su('carte', d => { if (d.chi === io) { S.suona('carte'); H.carte(d.carte); } }); su('carta', chi((d, p, mio) => { if (mio) S.suona('acquisto'); H.carta(d, p, mio); })); su('rifornito', d => { if (d.chi === io) S.suona('acquisto'); }); su('arma_potenziata', d => { if (d.chi === io) G.vista.potenzia(d.arma, true); });
    su('speciale', d => { const z = G.zombie(d.id); H.speciale(d, z); if (z) S.suona(`z_insegue_${z.sesso}`, { p: [z.x, 1.6, z.z], vol: 1.3, tono: d.tipo === 'primario' ? .78 : 1 }); }); su('urlo', d => { this.suona('urlo', d.p, 1); G.scossa = Math.max(G.scossa, .35 * limita(1 - Math.hypot(d.p[0] - P.giocatore.x, d.p[2] - P.giocatore.z) / 16, 0, 1)); });
    su('buio', () => { L.corrente(false); S.suona('corrente_giu'); H.buio(); }); su('ambulanza', d => { if (d.fase === 'parte') this.suona('ambulanza_parte', this.porte(), 1); if (d.fase === 'torna') this.suona('ambulanza_sirena', this.porte(), .8); });
  }
  verso(da, p) { const g = p.giocatore; _d.set(g.x - (da?.[0] ?? g.x), .15, g.z - (da?.[1] ?? g.z - 1)).normalize(); return _d.toArray(); }
}
