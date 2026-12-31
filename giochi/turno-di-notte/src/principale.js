// Turno di notte: unisce regole (src/logica), ospedale e luce (src/render), zombie, arma in mano, effetti, suoni e schermate.
import * as THREE from '../lib/three/three.module.js';
import { Motore } from './render/motore.js';
import { Luci } from './render/luci.js';
import { opzioniTexture } from './render/modello.js';
import { apriPacchi, chiudiPacchi } from './render/pacchi.js';
import { Vista } from './arma/vista.js';
import { Effetti } from './effetti/effetti.js';
import { disegni } from './effetti/macchie.js';
import { Suono } from './audio/suono.js';
import { Partita } from './logica/partita.js';
import { CONFIG } from './logica/config.js';
import { Comandi } from './ui/comandi.js';
import { Schermo, leggiOpzioni, caricaCaratteri } from './ui/schermo.js';
import { Ospedale } from './mondo/ospedale.js';
import { Orda } from './zombie/orda.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = s => document.querySelector(s), limita = (v, a, b) => Math.min(b, Math.max(a, v)), smorza = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const q = new URLSearchParams(location.search), TELEFONO = matchMedia('(pointer: coarse)').matches || q.has('tocco'), PROVA = q.has('prova');
if (TELEFONO) document.documentElement.classList.add('tocco');

class Gioco {
  constructor() { this.opzioni = leggiOpzioni(); if (q.has('qualita')) this.opzioni.qualita = q.get('qualita'); this.stato = 'carica'; this.tempo = 0; this.scossa = 0; this.colpoVista = 0; this.sparati = this.aSegno = 0; this.schermo = new Schermo({ opzioni: this.opzioni, alCambio: k => this.cambiata(k), vai: n => this.vai(n) }); this.schermo.fps = () => this.fps ? `${Math.round(this.fps)} fotogrammi al secondo, grafica ${this.motore?.nomeQualita || ''}` : ''; }

  // ---- caricamento ----
  async carica() {
    const passi = 7; let fatti = 0; const s = this.schermo, avanti = testo => s.caricamento(.04 + (byte === null ? .96 * fatti / passi : .62 * byte + .34 * fatti / passi), testo), conta = (p, testo) => p.then(x => { fatti++; avanti(testo); return x; }); let byte = null; s.caricamento(.04); let prima = performance.now(); const penna = ora => { if (this.stato !== 'carica') return; s.penna(Math.min(.05, (ora - prima) / 1000)); prima = ora; requestAnimationFrame(penna); }; requestAnimationFrame(penna);
    const [mappa, arredi] = await Promise.all([json('dati/mappa.json'), json('dati/arredi.json').catch(() => ({})), conta(caricaCaratteri('assets/caratteri.json').catch(() => null))]); this.mappa = mappa; this.arredi = arredi;
    const M = this.motore = new Motore($('#tela'), { qualita: this.qualitaScelta() }); this.config = structuredCloneConFunzioni(CONFIG); if (TELEFONO) { const k = this.config; k.ondate.vivi = 12; opzioniTexture.qualita = 'telefono'; k.zombie.corpi = Object.fromEntries(Object.entries(k.zombie.corpi).map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(c => c[1])); /* meno memoria: 8 persone su 11, diverse ogni volta */ }
    const pieni = await apriPacchi({ leggeri: TELEFONO || M.nomeQualita === 'bassa', corpi: Object.keys(this.config.zombie.corpi), avanza: f => { byte = f; avanti(); } }); if (pieni) byte ??= 0;
    const suoni = conta(Suono.carica('assets/suoni/'), 'Porto le voci in corsia…'), luci = this.luci = await conta(Luci.carica(PROVA && q.get('mondo') || 'assets/mondo/', M), 'Appendo le lampade…');
    const [ospedale, orda, vista, suono] = await Promise.all([conta(Ospedale.carica({ motore: M, luci, mappa, arredi }), 'Sistemo i letti…'), conta(Orda.carica({ dir: 'assets/', corpi: Object.keys(this.config.zombie.corpi), qualita: M.nomeQualita, materiale: m => luci.mobile(m), luci }), 'Sveglio i pazienti…'), conta(Vista.carica({ motore: M, dir: 'assets/', dati: 'dati/', luci }), 'Carico le armi…'), suoni]);
    Object.assign(this, { ospedale, orda, vista, suono }); M.scena.add(ospedale.gruppo, orda.gruppo); this.effetti = new Effetti({ motore: M, luci, spazio: { raggio: (...a) => this.partita?.spazio.raggio(...a) }, telefono: TELEFONO }); M.post.finale.u.tSangue.value = disegni.schermo(); this.effetti.alRimbalzo = (p, k) => suono.suona(k > 1.3 ? 'bossolo_pompa' : 'bossolo', { p: p.toArray() });
    this.comandi = new Comandi({ tela: $('#tela'), strato: $('#dita'), opzioni: this.opzioni, avvisa: n => this.avviso(n) }); this.comandi.tocco ||= TELEFONO; this.invito(); await conta(Promise.resolve()); this.nuovaPartita(); M.ridimensiona(); addEventListener('resize', () => M.ridimensiona());
    ospedale.vesti(); this.riscalda(); this.resto = vista.resto().catch(e => console.warn('armi:', e.message)).finally(chiudiPacchi); this.stato = 'menu'; s.pronto(); s.mostra('menu'); document.addEventListener('visibilitychange', () => { if (document.hidden && this.stato === 'gioco') this.pausa(); }); this.prima = performance.now(); if (!PROVA) requestAnimationFrame(t => this.fotogramma(t));
  }
  qualitaScelta() { const o = this.opzioni.qualita; return o !== 'auto' ? o : TELEFONO ? 'media' : 'alta'; }
  // tutti i programmi della scheda video si preparano prima di cominciare, per non avere scatti al primo sparo
  riscalda() { const { motore: M, vista, effetti: e, luci } = this; vista.impugna('pistola', true); const p = this.partita.occhi(); M.camera.position.set(...p); M.camera.updateMatrixWorld(); vista.aggiorna(1 / 60, {}); luci.torcia(true); luci.aggiorna(1 / 60, M.camera); this.ospedale.aggiorna(1 / 60, M.camera, this.partita); e.sangue([p[0], 1, p[2] - 1], [0, 0, -1], { forza: 1 }); e.impatto([p[0], 1, p[2] - 1], [0, 0, 1], 'metallo'); e.aggiorna(1 / 60, M.camera); vista.vampata.accendi(vista.arma.def.vampata, 1); M.disegna(1 / 60, { sottoscatti: 2, sottoscatto: (i, n) => vista.sottoscatto(i, n) }); e.pulisci(); }

  // ---- partita ----
  nuovaPartita() {
    const P = this.partita = new Partita({ mappa: this.mappa, arredi: this.arredi, config: this.config, seme: q.get('seme') || (Date.now() % 1e9) }); if (this.orda.raggio) P.bersagli = this.orda; for (const a of [...this.orda.attori?.values() || []]) this.orda.esce(a); this.orda.svuota?.(); this.orda.collisione = (x, y, z, r) => P.spazio.sfera(x, y, z, r); this.orda.entrate = P.entrate; this.effetti?.pulisci(); this.ospedale.nuova(P); this.orda.evento = (id, n) => { const z = this.zombie(id); if (!z) return; const p = [z.x, .1, z.z]; if (n.startsWith('piede') || n.startsWith('mano_')) this.suono.suona('z_passo', { p, vol: .7 }); else if (n === 'tonfo') this.suono.suona('z_corpo_a_terra', { p, vol: .7 }); }; this.luci.corrente(false, { subito: true }); this.luci.mira = (p, d) => P.spazio.raggio(p.x, p.y, p.z, d.x, d.y, d.z, 24)?.t ?? 0;
    this.vista.impugna(P.armi.mano.id, true); this.vista.clip = null; this.vista.posata = false; this.tMorte = 0; this.sparati = this.aSegno = 0; this.attese = []; this.scossa = this.dannoVisto = 0; if (this.comandi) { this.comandi.azzera(); this.comandi.occhi.yaw = P.giocatore.yaw; this.comandi.occhi.pitch = 0; } this.passato = { yaw: P.giocatore.yaw, pitch: 0 }; this.eventi(P); this.suono.coperto = p => { const o = this.suono.posto, d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], l = Math.hypot(...d); return l > .6 && P.spazio.raggio(...o, d[0] / l, d[1] / l, d[2] / l, l - .3, { assi: false }) ? 1 : 0; };
  }
  dopo(t, fn) { this.attese.push({ t, fn }); }
  zombie(id) { return this.partita.zombie.find(z => z.id === id); }

  eventi(P) {
    const { suono: S, effetti: E, vista: W, schermo: H, luci: L, orda: O } = this, su = (n, f) => P.eventi.su(n, f), g = P.giocatore, voce = (z, n, k = {}) => z && S.suona(`z_${n}_${z.sesso}`, { p: [z.x, z.striscia ? .3 : 1.5, z.z], ...k });
    su('sparo', d => { this.sparati++; const a = P.armi.mano; W.spara({ vuota: a.colpi === 0 }); S.suona(`${d.arma}_sparo`, { tono: d.potenziata ? .86 : 1 }); W.boccaMondo(_a); L.vampata(_a, W.arma.def.vampata.forza || 1); E.fumoCanna(_a, _b.set(...d.d), d.canne > 1 ? 2.2 : 1); this.scossa = Math.min(1, this.scossa + (d.canne > 1 ? .5 : .17)); this.colpoVista = 1; if (W.arma.def.bossolo !== false) this.espelli(d.canne > 1); });
    su('vuoto', d => S.suona(`${d.arma}_vuota`)); su('impatto', d => { E.impatto(d.p, d.n, d.materiale); S.suona('impatto_' + d.materiale, { p: d.p, vol: d.materiale === 'carne' ? .7 : 1 }); });
    su('colpito', d => { this.aSegno += d.arma === 'coltello' ? 0 : 1; const testa = d.zona === 'testa'; E.sangue(d.p, d.d, { forza: d.forza, testa }); O.colpisci?.(d); H.segno({ testa, morto: d.morto }); S.suona(testa ? 'colpo_testa' : 'impatto_carne', { p: d.p }); if (d.arma === 'coltello') S.suona('coltello_colpo', { p: d.p }); if (!d.morto && Math.random() < .5) voce(this.zombie(d.id), 'colpito'); });
    su('zombie_morto', d => { const z = this.zombie(d.id); O.uccidi?.(d); voce(z, 'muore'); if (z) { const { x, z: zz } = z; this.dopo(.62, () => S.suona('z_corpo_a_terra', { p: [x, .1, zz] })); this.dopo(1.5, () => { const p = O.punto?.(d.id, 'Bip01 Spine1', _a.set(x, 0, zz)) || _a; E.pozza(p.x, p.z, .75); }); } });
    su('zombie_stato', d => { const z = this.zombie(d.id); if (!z) return; if (d.stato === 'insegue' && Math.random() < .6) voce(z, 'insegue'); if (d.stato === 'attacca') voce(z, 'attacca'); }); su('zombie_nato', d => { if (Math.random() < .4) voce(this.zombie(d.id), 'cammina'); });
    su('ferito', d => { H.ferito(d.da); S.suona('ferito'); S.salute(d.vita / g.vitaMax, d.danno / g.vitaMax); this.scossa = 1; this.dannoVisto = 1; navigator.vibrate?.(60); }); su('guarito', () => S.salute(1)); su('morto', d => this.muori(d));
    su('punti', d => H.guadagno(d.delta)); su('ondata_inizio', d => { H.annuncia(`Ondata ${d.n}`, d.n === 1 ? 'Tieni chiuse le finestre' : ''); S.suona('ondata_inizio'); }); su('ondata_fine', d => { S.suona('ondata_fine'); H.annuncia('Respira', `Ondata ${d.n} superata`); });
    su('porta', d => { this.ospedale.apri(d.id); S.suona('acquisto'); const a = this.mappa.aperture.find(x => x.id === d.id); S.suona(a.stile?.startsWith('doppia') ? 'porta_doppia' : a.stile?.includes('metal') || a.stile?.includes('tagliafuoco') ? 'porta_metallo' : 'porta_apre', { p: [a.x, 1.2, a.z] }); });
    su('asse_via', d => { this.ospedale.asse(d.entrata, d.resto, false); const a = P.entrate[d.entrata]; S.suona('asse_strappata', { p: [a.x, 1.3, a.z] }); this.dopo(.5, () => S.suona('asse_cade', { p: [a.x, .1, a.z] })); const v = this.ospedale.verso(d.entrata); E.schegge([a.x, 1.3, a.z], v, 'legno', 12); });
    su('asse_messa', d => { this.ospedale.asse(d.entrata, d.resto, true); const a = P.entrate[d.entrata]; S.suona('asse_inchiodata', { p: [a.x, 1.3, a.z] }); });
    su('arma_presa', () => S.suona('acquisto')); su('arma_cambia', d => { W.impugna(d.a); S.suona('arma_cambia'); }); su('ricarica', d => W.avvia('ricarica', { vuota: d.vuota, durata: d.durata })); su('ricarica_fine', d => { if (!d.completa || d.arma === 'pompa') W.ferma(d.completa ? .05 : .12); }); su('cartuccia', () => { W.avvia('cartuccia'); S.suona('pompa_cartuccia'); });
    su('coltello', d => { W.avvia('coltello', { colpito: d.colpito, durata: P.armi.durata }); S.suona('coltello_fendente'); }); su('ispeziona', () => W.avvia('ispeziona')); su('ferma_ispeziona', () => W.ferma(.16));
    su('corrente', () => { L.corrente(true); this.ospedale.corrente(); S.suona('corrente_su'); H.annuncia('Corrente ripristinata', 'Distributore, flebo e sala operatoria sono accesi'); this.cicliCorrente(); }); su('flebo', d => { S.suona('flebo'); this.lampoFlebo = 1; });
    su('distributore', d => { const i = this.mappa.interazioni.find(x => x.tipo === 'distributore'), p = [i.x, 1, i.z]; if (d.fase === 'gira') S.suona('distributore_gira', { p }); if (d.fase === 'pronta') S.suona('distributore_cade', { p }); this.ospedale.macchina('distributore', d); }); su('tavolo', d => { const i = this.mappa.interazioni.find(x => x.tipo === 'tavolo_operatorio'); if (d.fase === 'gira') S.suona('tavolo', { p: [i.x, 1, i.z] }); this.ospedale.macchina('tavolo', d); });
    su('negato', d => { S.suona('negato'); if (d.motivo === 'punti') H.avvisa('Punti insufficienti'); }); su('passo', d => S.suona('passo_' + (['linoleum', 'piastrella', 'vetro', 'cemento'].includes(d.superficie) ? d.superficie : 'linoleum'), { vol: d.corsa ? 1 : g.accucciato ? .3 : .6 })); su('atterra', d => { S.suona('atterra', { vol: limita(d.forza, .3, 1) }); this.caduta = d.forza; });
  }
  espelli(grande) { const c = this.motore.camera, p = this.vista.espulsioneMondo(_a); _b.set(1.5 + Math.random() * .8, .9 + Math.random() * .8, -.15 + Math.random() * .5).applyQuaternion(c.quaternion).add(_c.set(this.partita.giocatore.vx || 0, 0, this.partita.giocatore.vz || 0)); this.effetti.bossolo(p, _b, grande ? 1.9 : 1); }
  cicliCorrente() { const S = this.suono, i = this.mappa.interazioni.find(x => x.tipo === 'generatore'); if (i) this.cicli.push(S.ciclo('generatore_ciclo', { p: [i.x, .8, i.z], vol: .9 })); }
  ambiente() { const S = this.suono; for (const c of this.cicli || []) c.ferma(); this.cicli = [S.ciclo('notte', { vol: .7 }), S.ciclo('pioggia', { vol: .5 })]; for (const l of this.mappa.luci.filter(l => l.emergenza || l.sf > 0).slice(0, 14)) this.cicli.push(S.ciclo('neon_ronzio', { p: [l.x, 2.8, l.z], vol: .5 })); this.prossimoTuono = 18; }

  // ---- stati ----
  vai(n) {
    const S = this.suono; S.avvia(); S.suona('tocco'); if (n === 'gioca') { this.nuovaPartita(); this.entra(); this.ambiente(); this.vista.avvia('prende', { durata: .7 }); this.dopo(1.1, () => { this.apertura = true; }); } else if (n === 'riprendi') this.entra(); else if (n === 'menu') { this.stato = 'menu'; this.nuovaPartita(); for (const c of this.cicli || []) c.ferma(); this.cicli = []; this.schermo.mostra('menu'); }
  }
  entra() { this.stato = 'gioco'; document.documentElement.dataset.stato = 'gioco'; this.schermo.mostra(null); this.comandi.attivo = true; this.comandi.blocca(); this.suono.pausa(false); document.activeElement?.blur?.(); if (TELEFONO && !PROVA) { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* si gioca nella finestra */ } } }
  pausa() { if (this.stato !== 'gioco') return; this.stato = 'pausa'; this.comandi.attivo = false; this.comandi.azzera(); this.comandi.sblocca(); this.suono.pausa(true); $('#stato_pausa').textContent = `Ondata ${this.partita.ondata || 1}, ${Math.round(this.partita.giocatore.punti).toLocaleString('it-IT')} punti.`; this.schermo.mostra('pausa'); }
  muori(d) { this.stato = 'morte'; this.tMorte = 0; this.referto = d; this.comandi.attivo = false; this.comandi.azzera(); this.suono.suona('morte'); this.suono.suona('monitor_piatto', { vol: .5, ritardo: 1.2 }); this.vista.ferma(.1); this.vista.posata = true; document.documentElement.dataset.stato = 'morte'; }
  avviso(n) { if (n === 'pausa') this.pausa(); else if (n === 'torcia' && this.stato === 'gioco') { this.luci.torcia(!this.luci.accesa); this.suono.suona('tocco', { vol: .8 }); } }
  cambiata(k) { const o = this.opzioni; if (k === 'volume') this.suono.volumi({ generale: o.volume, effetti: 1, ambiente: 1 }); if (k === 'qualita') { this.motore.scala = 1; this.motore.impostaQualita(this.qualitaScelta()); this.orda.imposta?.(this.motore.nomeQualita); } }
  invito() { const b = $('#invito'), c = this.comandi, giu = e => { e.preventDefault(); c.giu.add('usa'); try { b.setPointerCapture(e.pointerId); } catch { /* dito gia' via */ } }, via = () => c.giu.delete('usa'); b.addEventListener('pointerdown', giu); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, via); }

  // ---- un fotogramma ----
  fotogramma(ora) { requestAnimationFrame(t => this.fotogramma(t)); const vero = (ora - this.prima) / 1000; this.prima = ora; if (vero <= 0) return; this.adatta(vero); this.avanza(Math.min(vero, .1)); }
  avanza(dt, mostra = true) {
    const { motore: M, partita: P, comandi: C, vista: W, luci: L, orda: O, effetti: E, schermo: H, suono: S } = this, g = P.giocatore, cam = M.camera; this.tempo += dt; const vive = this.stato === 'gioco' || this.stato === 'morte';
    if (vive) { const c = this.stato === 'gioco' ? C.leggi(dt, P) : null; if (c && this.apertura) { c.ispeziona = true; this.apertura = false; } P.aggiorna(dt, c); for (const a of this.attese) a.t -= dt; const ora = this.attese.filter(a => a.t <= 0); this.attese = this.attese.filter(a => a.t > 0); for (const a of ora) a.fn(); }
    if (this.stato === 'menu' || (this.stato === 'carica')) this.ospedale.giraMenu(this.tempo, cam, dt); else this.guarda(dt, g, cam);
    if (this.stato !== 'pausa') { O.aggiorna(dt, P.zombie, cam); if (O.ombre) L.corpi(O.ombre()); L.aggiorna(dt, cam); this.abitua(dt, cam); this.occhioTorcia(dt, cam); E.lampo = this.ospedale.bagliore; E.blu = this.ospedale.blu; E.aggiorna(dt, cam); } this.ospedale.aggiorna(dt, cam, P);
    const vel = Math.hypot(g.vx, g.vz), dy = angolo(g.yaw - this.passato.yaw), dp = g.pitch - this.passato.pitch; this.passato.yaw = g.yaw; this.passato.pitch = g.pitch; W.fase = fasePompa(P.armi); for (const a of P.armi.portate) W.potenzia(a.id, a.potenziata); if (vive) W.aggiorna(dt, { mira: g.mira, corre: g.corre, vel, aTerra: g.aTerra, caduta: this.caduta, dyaw: dy, dpitch: dp, spara: C.spara && P.armi.stato === 'pronta' }); for (const [n, d] of W.uscite.splice(0)) this.uscita(n, d);
    if (this.stato === 'gioco') H.aggiorna(dt, P, { apri: 3 + Math.tan(P.armi.dispersione) / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2, mirino: g.corre || P.armi.stato === 'ricarica' || P.armi.stato === 'ispeziona' ? .25 : limita(1 - g.mira * 1.6, 0, 1) });
    if (this.stato === 'morte') { this.tMorte += dt; if (this.tMorte > 3.4) { this.stato = 'fine'; C.sblocca(); H.fine(this.referto, this.sparati ? Math.min(1, this.aSegno / this.sparati) : 0); } }
    const f = M.post.finale.u, vita = g.vita / g.vitaMax; this.dannoVisto = smorza(this.dannoVisto || 0, 0, 2.2, dt); this.lampoFlebo = smorza(this.lampoFlebo || 0, 0, 3, dt); f.danno.value = vive ? limita(Math.max((1 - vita) ** 1.3 * (.92 + .08 * Math.sin(this.tempo * 6.6)), this.dannoVisto * .55), 0, 1) : 0; f.esposizione.value = (this.stato === 'morte' ? limita(1.15 - this.tMorte / 3, .12, 1) : 1) * (1 + .25 * this.lampoFlebo) * (this.occhio || 1) * (this.opzioni.luminosita || 1) * (vive ? 1 : 1.3);
    S.ascolta(cam.position.toArray(), vive ? g.yaw : cam.rotation.y, vive ? g.pitch : 0); const st = P.spazio.stanza(cam.position.x, cam.position.z); if (st && st !== this.dove) { this.dove = st; S.stanza(st); } if (this.stato === 'gioco' && this.tempo > (this.prossimoTuono ??= 20)) { this.prossimoTuono = this.tempo + 24 + Math.random() * 40; if (Math.random() < .8) { const l = Math.random(); if (l < .8) this.ospedale.lampo?.(); this.dopo(.35 + l * 3, () => S.suona('tuono', { vol: 1 - l * .55 })); } else S.suona('sirena_lontana', { vol: .5 + Math.random() * .4 }); }
    if (mostra) M.disegna(dt, { arma: this.stato === 'gioco' || this.stato === 'pausa' || (this.stato === 'morte' && this.tMorte < .5), sottoscatti: this.stato === 'gioco' ? 8 : 1, sottoscatto: (i, n) => W.sottoscatto(i, n) });
  }
  // l'occhio si abitua: quando la torcia batte su qualcosa di vicino la luce cala, se no i visi bruciano
  // l'occhio si abitua: nelle stanze buie l'immagine sale piano, quando torna la luce scende in fretta; la torcia cala di quanto serve per non bruciare
  abitua(dt, cam) {
    const L = this.luci; if (!L.irradianza || !L.dati) { this.occhio = 1; return; } const p = cam.position, e = L.irradianza(p.x, p.y, p.z), y = Math.max(.002, .25 * e[0] + .65 * e[1] + .1 * e[2]), meta = limita((.21 / (y + .012)) ** .60, 1.05, 4.4); this.occhio = smorza(this.occhio ?? meta, meta, meta < (this.occhio ?? meta) ? 2.4 : .9, dt);
  }
  occhioTorcia(dt, cam) {
    const L = this.luci, f = L.faro, lu = this.ospedale.lampeggio?.u; if (lu) { lu.alone.value = 1.1 * (L.vTorcia || 0); lu.cade.value = 1.15 * (L.vTorcia || 0) * (this.occhio || 1) ** -.8; } if (!(f.intensity > 0)) return; const o = f.position, d = _c.subVectors(f.target.position, o).normalize(), muro = this.partita.spazio.raggio(o.x, o.y, o.z, d.x, d.y, d.z, 9)?.t ?? 9, nel = v => { const x = v.x - o.x, y = (v.striscia ? .3 : 1.35) - o.y, w = v.z - o.z, D = Math.hypot(x, y, w); return D < 7 && x * d.x + y * d.y + w * d.z > .90 * D ? D - .25 : 9; }, z = this.partita.zombie.reduce((m, v) => Math.min(m, nel(v)), muro);  // lo zombie piu' vicino dentro il fascio
    this.quantoVicino = smorza(this.quantoVicino ?? 1, limita(.10 + .90 * (Math.min(muro, z) / 4.2) ** 1.35, .10, 1), z < muro ? 9 : 5, dt); f.intensity *= this.quantoVicino; L.u.lFaroP.value.w *= this.quantoVicino; L.eco.intensity *= .35 + .65 * this.quantoVicino;
    const occhio = this.occhio || 1, k = occhio ** -.7; f.intensity *= k; L.u.lFaroP.value.w *= k; L.eco.intensity *= 3.4;
    // braccia e arma: la luce che torna dal muro piu' quella che la torcia lascia cadere dall'alto, da dietro la spalla (se no al buio restano una sagoma nera)
    const e = L.u.lEco?.value; if (e) { const a = e.w * 2.4 * (.35 + .65 * this.quantoVicino), b = .16 * (L.vTorcia ?? 1) * occhio ** -.8; _c.set(.34, .72, .6).normalize().transformDirection(cam.matrixWorld); e.set((e.x * a + _c.x * b) / (a + b), (e.y * a + _c.y * b) / (a + b), (e.z * a + _c.z * b) / (a + b), a + b); }
  }

  // occhi: posto della partita, più passo, rinculo, colpi presi e caduta
  guarda(dt, g, cam) {
    const o = this.partita.occhi(), w = this.vista, p = w.passo || 0, k = (w.ampiezza || 0) * (1 - .7 * g.mira), m = this.tMorte ? limita(this.tMorte / 1.05, 0, 1) ** 2 : 0, t = this.tempo; this.scossa = smorza(this.scossa, 0, 7, dt); this.colpoVista = smorza(this.colpoVista, 0, 16, dt); this.caduta = smorza(this.caduta || 0, 0, 7, dt);
    const s = this.scossa ** 2 * .022, r = (a, b) => (Math.sin(t * a) + Math.sin(t * b + 1.7)) * .5; cam.position.set(o[0] + Math.cos(g.yaw) * Math.sin(p) * .009 * k, o[1] + Math.cos(2 * p) * .0085 * k * (g.corre ? 2.1 : 1) - this.caduta * .05 - m * (o[1] - .23), o[2] - Math.sin(g.yaw) * Math.sin(p) * .009 * k); cam.rotation.set(g.pitch + r(71, 53) * s + .004 * k * Math.sin(2 * p + .6) - m * .15, g.yaw + r(61, 47) * s, r(43, 67) * s * 1.5 + Math.sin(p) * .0035 * k + m * 1.25, 'YXZ'); cam.updateMatrixWorld();
    const z = this.partita.armi.mano.dati.mira.zoom, c = this.opzioni.campo * (1 + .055 * (this.corsaVista = smorza(this.corsaVista || 0, g.corre ? 1 : 0, 6, dt))) + this.colpoVista * .9, K = 1 + (z - 1) * g.mira, f = 2 * Math.atan(Math.tan(c * Math.PI / 360) / K) * 180 / Math.PI; if (Math.abs(f - (this.fovOra || 0)) > .01) { this.fovOra = f; this.motore.aggiornaCampo(f, 56 - 4 * g.mira); }
  }
  uscita(n, d) { // quello che le animazioni delle mani chiedono: suoni e caricatori che cadono
    const a = this.vista.id, S = this.suono; if (n === 'bossolo') this.espelli(true); if (n !== 'suono') return; const m = { sgancio: `${a}_caricatore_via`, innesto: `${a}_caricatore_dentro`, carrello_avanti: `${a}_carrello`, stoffa: 'arma_cambia', mano: 'presa_guanto', giro: 'rotazione', presa: 'presa_guanto', pompa: 'pompa_pompa' }[d]; if (m) S.suona(m, { vol: d === 'stoffa' || d === 'mano' ? .35 : 1 });
  }
  // tiene i 60 fotogrammi al secondo abbassando prima la nitidezza, poi la qualità
  adatta(dt) {
    if (document.hidden || this.stato === 'carica') return; const a = this.misura ||= { n: 0, s: 0, calmo: 0 }; if (dt > .25) return; a.n++; a.s += dt; if (a.s < 1.2) return; const fps = a.n / a.s, M = this.motore; a.n = a.s = 0; this.fps = fps; if (this.opzioni.qualita !== 'auto') return;
    if (fps < 52) { a.calmo = 0; if (M.scala > .62) { M.scala = Math.max(.6, M.scala - (fps < 38 ? .2 : .1)); M.ridimensiona(); } else if (M.nomeQualita !== 'bassa') { M.scala = .85; M.impostaQualita(M.nomeQualita === 'alta' ? 'media' : 'bassa'); this.orda.imposta?.(M.nomeQualita); } } else if (fps > 58.5 && M.scala < 1 && ++a.calmo > 6) { a.calmo = 0; M.scala = Math.min(1, M.scala + .1); M.ridimensiona(); }
  }
}
// a che punto e' la ricarica a una cartuccia alla volta: la animazione la segue
function fasePompa(A) { if (A.stato !== 'ricarica' || !A.fase) return null; const r = A.mano.dati.ricarica, d = { apre: r.apre, cartuccia: r.cartuccia, chiude: A.vuota ? r.chiudeVuota : r.chiude }[A.fase] * A.svelto; return { n: A.fase, q: limita((A.tStato - A.tFase) / d, 0, 1) }; }
const _a = V(), _b = V(), _c = V(), angolo = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
function structuredCloneConFunzioni(o) { if (Array.isArray(o)) return o.map(structuredCloneConFunzioni); if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, structuredCloneConFunzioni(v)])); return o; }

const gioco = new Gioco(); if (PROVA) { window.gioco = gioco; window.FINE = () => { const g = gioco.motore?.renderer.getContext(); g?.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }; }
gioco.carica().then(() => { window.PRONTO = true; }).catch(e => { window.ERRORE = e.stack || String(e); console.error(e); $('#carica p').textContent = 'Il turno non parte: ricarica la pagina. (' + e.message + ')'; });
