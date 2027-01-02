// Chi entra nella squadra di un altro: è la stessa partita, ma invece di decidere copia quello che racconta chi ospita.
// Di suo fa tre cose: si muove, spara (i colpi a segno glieli dice lui) e tiene il tempo di quello che va da solo (porte, ambulanza, corpi a terra).
//   const s = new Specchio({ mappa, arredi, config, rotaie, elenco, posto, testo });  s.riceve(testo);  s.aggiorna(dt, comandi);  const testo = s.manda();
import { Partita } from '../logica/partita.js';
import { CONFIG } from '../logica/config.js';
import { Zombie, scavalcando, vivo } from '../logica/zombie.js';
import { Azioni } from '../logica/azioni.js';
import { FERMO } from '../logica/persona.js';
import { creaArma } from '../logica/armi.js';
import { DOTI, indossa } from '../logica/doti.js';
import { nomePulito } from './codice.js';
import { Linea } from './linea.js';
import { spara } from './spari.js';
import { sviluppa, scriviAmico, fatto, apriBorsa, Coda, intero } from './foto.js';

const RITMO = 1 / 18, GIRO = Math.PI * 2, angolo = a => (a > Math.PI ? a - GIRO : a < -Math.PI ? a + GIRO : a), via = (a, b, u) => a + (b - a) * u, gira = (a, b, u) => a + angolo(b - a) * u;

// Il tasto «usa» in casa propria: la barella si prende e si lascia subito, il resto lo fa chi ospita appena lo sa.
class Mani extends Azioni {
  una(p, dt) {
    const q = this.finito; if (q) { const a = this.cerca(p); if (a?.id === q.id && p.comandi.usa && (q.t -= dt) > 0) { p.prossima = Object.assign(this.schede.get(p), { id: a.id, tipo: a.tipo, testo: a.testo, puo: a.puo !== false, chi: a.chi ?? null, tenere: a.tieni ?? 0, progresso: 1 }); return; } this.finito = null; } super.una(p, dt);
  }
  cerca(p) {
    const a = super.cerca(p); if (!a) return a; const vero = a.fa, { partita } = this;
    a.fa = ['lascia', 'barella', 'cambio'].includes(a.tipo) ? () => { vero(); partita.presa = 1.2; } : a.tieni ? () => { this.finito = { id: a.id, t: 1.5 }; } : () => {}; return a;
  }
}

export class Specchio extends Partita {
  // elenco: la squadra come la racconta chi ospita; posto: il mio; testo: la prima fotografia
  constructor({ elenco, posto, testo, giro = 1, orologio = () => performance.now() / 1000, ...resto }) {
    super({ ...resto, modo: 'rosso', posto, cervelli: false, squadra: elenco.map((q, i) => ({ nome: nomePulito(q.n), corpo: q.c, tipo: i === posto ? 'umano' : q.t === 'c' ? 'collega' : 'remoto' })) });
    const ora = orologio(), io = elenco[posto]; Object.assign(this, { posto, giro, orologio, nato: ora, prossimo: ora, ora, linea: new Linea(), posta: [], atti: new Coda(500), attesi: [], colpi: [], perNumero: new Map(), schede: new Map(), ingresso: io.i, sentito: io.d ?? 0, borsa: io.b, presa: 0, vita: this.giocatore.vita, T: null, nuovo: true });
    this.interazioni = new Mani(this); this.riceve(testo); this.riprendi(); this.leggePosta(); const f = this.linea.fresca; if (!f) throw new Error('la prima fotografia non si legge'); this.indossaBorsa(io.b, true); this.entro(f); this.mostra(1);
  }

  // Com'è la partita quando si entra: senza rumori, quello che è già successo è successo.
  entro(f) {
    const { missione: M } = this, m = f.missione, b = M.barella; this.tempo = f.t; for (const id of m.porte) this.porte[id].aperta = true, this.porte[id].t = 9, this.spazio.porta(id, true); for (const id in m.assi) this.entrate[id].assi = m.assi[id]; this.corrente = m.corrente; M.buio.attivo = !m.corrente;
    Object.assign(M, { salvati: m.salvati, persi: m.persi, t: m.t }); if (m.fase !== 'corri' && m.fase !== 'spingi') { M.numero = m.n; M.fase = m.fase; if (m.attiva && m.posto) { M.posto = m.posto; M.paziente = this.corpo(m); b.prepara(M.rotaia(m.posto), M.paziente); b.s = m.s; b.posa(); } }
    Object.assign(M.ambulanza, { fase: m.furgone, t: m.tFurgone }); if (['parte', 'via', 'torna'].includes(m.furgone)) { M.stacca(true); M.ambulanza.d = M.k.ambulanza.lontano; }
    f.persone.forEach((r, i) => { const p = this.squadra[i]; p.stato = r.stato; p.tTerra = r.tTerra; p.comandi.yaw = r.yaw; p.metti(r.x, r.z); }); this.raggiungibili();
  }
  corpo(m) { const c = m.corpo ?? 'paziente1'; return { corpo: c, sesso: CONFIG.zombie.corpi[c] }; }

  // Le armi e le carte del mio posto, com'erano in mano a chi lo teneva prima.
  indossaBorsa(testo, tutto = false) {
    let b; try { b = apriBorsa(testo); } catch { return; } const { io } = this, { armi } = io; for (const id in b.doti) if (DOTI[id] && !DOTI[id].squadra) { io.doti[id] = b.doti[id]; if (DOTI[id].effetto) io.effetti[id] = DOTI[id].effetto(b.doti[id]); }
    for (const q of b.armi) { let a = armi.portate.find(o => o.id === q.arma); if (a && !tutto) continue; if (!a) armi.portate.push(a = creaArma(q.arma, this.config)); if (q.potenziata && !a.potenziata) { a.potenziata = true; a.nome = a.dati.nomePotenziata; } armi.misura(a); a.colpi = q.colpi; a.riserva = q.riserva; } if (tutto && armi.portate[b.indice]) armi.indice = b.indice;
  }

  // Cambia qualcuno in squadra: entra un amico al posto di un collega, o se ne va.
  aggiornaElenco(elenco) {
    elenco.forEach((q, i) => { const p = this.squadra[i]; if (!p) return; const nome = nomePulito(q.n); if (i === this.posto) { if (q.t === 'r') p.nome = nome; if (q.b && q.b !== this.borsa) { this.borsa = q.b; this.indossaBorsa(q.b); } return; } const tipo = q.t === 'c' ? 'collega' : 'remoto'; if (p.nome === nome && p.tipo === tipo) return; const altro = p.nome; p.nome = nome; p.tipo = tipo; this.eventi.invia('squadra', { chi: i, nome: tipo === 'remoto' ? nome : altro, altro: tipo === 'remoto' ? altro : nome, entra: tipo === 'remoto' }); });
  }

  // ---- la posta ----
  riceve(testo) { if (typeof testo !== 'string' || testo === this.ultimoTesto) return; this.ultimoTesto = testo; if (this.posta.length > 8) this.posta.shift(); this.posta.push({ testo, ora: this.orologio() }); }
  get silenzio() { return this.linea.eta(this.orologio()); }        // secondi da quando non si sente più chi ospita

  leggePosta() {
    for (const { testo, ora } of this.posta.splice(0)) {
      let f; try { f = sviluppa(testo, this); } catch { continue; } if (f.giro !== this.giro || !this.linea.arriva(f.t, f, ora)) continue;
      for (const [n, z] of f.zombie) if (z.fisso) this.schede.set(n, z.fisso); this.atti.sentiti(intero(f.sentiti[this.posto], this.atti.primo)); this.colpi = this.colpi.filter(c => c.atto >= this.atti.primo);
      const m = f.persone[this.posto]; this.vita = m.vita; const da = intero(f.da, this.sentito + 1); f.fatti.forEach((e, k) => { if (da + k <= this.sentito) return; this.sentito = da + k; if (e.chi === this.posto && 'FCAR'.includes(e.t)) this.succede(e); else this.attesi.push({ t: f.t, e }); }); this.mio(m);
    }
  }

  // Quello che chi ospita sa di me: vita, a terra o in piedi, dove mi rimette.
  mio(m) {
    const { io } = this, g = io.giocatore, prima = g.vita; if (this.nuovo) { this.nuovo = false; this.ingresso = m.ingresso; } else if (m.ingresso !== this.ingresso) { this.ingresso = m.ingresso; if (Math.hypot(m.x - g.x, m.z - g.z) > 1) io.metti(m.x, m.z); }
    g.vitaMax = m.vitaMax; g.vita = m.vita; io.tTerra = m.tTerra; io.siringhe = m.siringhe; g.uccisioni = m.uccisioni; g.teste = m.teste; io.rialzi = m.rialzi; this.passa(io, m); if (prima < g.vitaMax && g.vita >= g.vitaMax && io.stato === 'vivo') io.eventi.invia('guarito', {});
  }
  passa(p, r) {
    if (p.stato === r.stato) return; const g = p.giocatore; if (r.stato === 'a_terra') p.crolla(); else if (r.stato === 'morto') p.muori(); else { const { aiutato } = r; p.rialzati(r.vita / r.vitaMax, aiutato != null && this.squadra[aiutato] ? aiutato : null); } g.vita = r.vita; p.tTerra = r.tTerra;
  }

  // ---- avanti ----
  aggiorna(dt, comandi) {
    const { passo, dtMassimo } = this.config, { io } = this; this.ora = this.orologio(); if (!io.cervello) io.ascolta(comandi ?? FERMO); this.riprendi(); this.leggePosta();
    this.resto += Math.min(Math.max(dt, 0), dtMassimo); while (this.resto >= passo - 1e-9) { this.unPasso(passo); this.resto = Math.max(0, this.resto - passo); } this.mostra(this.resto / passo);
  }

  unPasso(dt) {
    const { squadra, zombie, spazio, io, missione: M, linea } = this, gioco = this.stato === 'gioco'; for (const p of squadra) p.segna(); for (const z of zombie) { const p = z.prima; p.x = z.x; p.y = z.y; p.z = z.z; p.giro = z.giro; } M.barella.segna(); if (gioco) this.tempo += dt;
    for (const id in this.porte) { const p = this.porte[id]; if (p.aperta && (p.t += dt) >= this.config.porte.apertura && p.t < this.config.porte.apertura + 1) spazio.porta(id, true); }
    if (gioco) io.cervello?.avanza(dt); if (gioco && io.stato !== 'morto') { if (io.premuti.usa) this.atti.metti(fatto('u')); if (io.premuti.carta != null && M.scelte.get(io)?.carte[io.premuti.carta]) this.atti.metti(fatto('c', { i: io.premuti.carta })); }
    M.t -= dt; M.tFase += dt; for (const s of M.scelte.values()) s.t -= dt; this.presa = Math.max(0, this.presa - dt);
    const T = this.T = linea.scorre(this.ora - Math.max(0, this.resto - dt), dt), c = linea.coppia(T); if (c) this.segue(c, T, dt); M.guidaAmbulanza(dt);
    if (io.tiene && M.barella.molla(io, dt)) this.presa = 1.2; if (io.stato !== 'morto') { const g = io.giocatore; g.vita = g.vitaMax; g.avanza(dt, io); g.vita = this.vita; if (gioco && this.stato === 'gioco') { /* `segue` può aver appena chiuso il turno */ io.armi.avanza(dt); this.interazioni.una(io, dt); } }
    this.cadaveri(dt); for (const p of squadra) p.dimentica();
  }

  // I corpi a terra restano un poco, poi spariscono.
  cadaveri(dt) {
    const { zombie, config: { zombie: k } } = this; let n = 0; for (const z of zombie) if (z.stato === 'cade') n++;
    for (let i = 0; i < zombie.length; i++) { const z = zombie[i]; if (vivo(z)) continue; z.tStato += dt; if (z.stato === 'cade' && (z.tStato >= k.resta || n > k.corpi_a_terra)) { n--; z.stato = 'via'; z.tStato = 0; } else if (z.stato === 'via' && z.tStato >= k.sparisce) { zombie.splice(i--, 1); this.perNumero.delete(z.id); } }
  }

  // ---- copiare ----
  segue({ a, b, u }, T, dt) {
    const fa = a.dati, fb = b.dati, ora = T < b.t ? a : b, r = ora.dati; this.mondo(r.missione); this.incarico(fa.missione, fb.missione, r.missione, u, T - ora.t, dt);
    this.squadra.forEach((p, i) => { if (p !== this.io) this.compagno(p, fa.persone[i], fb.persone[i], r.persone[i], u, T - ora.t, dt); }); while (this.attesi.length && this.attesi[0].t <= T) this.succede(this.attesi.shift().e); this.orda(a, b, u, T, dt); if (r.missione.finita && this.stato === 'gioco') this.missione.finisce(r.missione.perche);
  }

  mondo(m) {
    for (const id of m.porte) this.apri(id); for (const id in m.assi) { const e = this.entrate[id]; while (e.assi > m.assi[id]) { e.assi--; this.eventi.invia('asse_via', { entrata: id, resto: e.assi }); } }
    if (m.corrente !== this.corrente) { this.corrente = m.corrente; this.missione.buio.attivo = !m.corrente; this.eventi.invia(m.corrente ? 'corrente' : 'buio', { dura: 0 }); }
  }

  // La missione: stessa sequenza di chi ospita, anche se una fotografia si è persa per strada.
  incarico(ma, mb, m, u, oltre, dt) {
    const { missione: M } = this, b = M.barella; M.salvati = m.salvati; M.persi = m.persi; if (m.posto && (m.fase === 'corri' || m.fase === 'spingi' || m.fase === 'carica' || m.fase === 'perso') && (m.n !== M.numero || (M.fase === 'attesa' && m.fase !== 'attesa'))) M.prepara(m.n, m.posto, this.corpo(m));
    if (m.n === M.numero && m.fase !== M.fase) {
      if (m.fase === 'spingi' || (m.fase === 'carica' && M.fase === 'corri')) { M.cambia('spingi'); this.eventi.invia('sbloccata', { chi: m.dietro }); } if (m.fase === 'carica') M.consegna(); else if (m.fase === 'perso') M.piatto(); else if (m.fase === 'respiro') { b.togli(); M.cambia('respiro'); }
    }
    M.t = m.t - oltre; const stesso = ma.n === mb.n && ma.posto === mb.posto, l = Math.min(u, 2.5); if (M.fase === 'corri' || M.fase === 'spingi') M.cuore = stesso && ma.fase !== 'perso' && mb.fase !== 'perso' ? via(ma.cuore, mb.cuore, l) : m.cuore; M.tempoCuore = m.tempoCuore || M.tempoCuore;
    const s = M.scelte.get(this.io), q = m.scelte[this.posto]; if (q && this.scelta !== m.n) { if (s) s.t = q.t - oltre; else { M.scelte.set(this.io, { carte: q.carte, t: q.t }); this.eventi.invia('carte', { chi: this.posto, carte: q.carte }); } } else if (!q && s && !m.scelte[this.posto]) M.scelte.delete(this.io);
    if (b.attiva && !m.attiva && M.fase !== 'corri' && M.fase !== 'spingi') b.togli(); if (!b.attiva) return; const { x, z } = b; b.s = Math.max(0, Math.min(b.lungo, stesso ? via(ma.s, mb.s, l) : m.s)); b.v = stesso ? via(ma.v, mb.v, Math.min(1, u)) : m.v; b.posa(); b.vx = (b.x - x) / dt; b.vz = (b.z - z) / dt; this.sbarre(m, b); for (const k of ['dietro', 'davanti']) if (b[k] && b[k] !== this.io) b[k].tiene.k = Math.min(1, b[k].tiene.k + dt / 0.22);
  }

  // Chi tiene la barella. Di me decide l'ultima notizia, e per un attimo mi credo sulla parola.
  sbarre(m, b) {
    const { io, squadra, posto } = this, f = this.linea.fresca.missione;
    for (const k of ['dietro', 'davanti']) {
      const mia = b[k] === io || m[k] === posto || f[k] === posto, chi = squadra[mia ? f[k] : m[k]] ?? null; if (b[k] === chi) continue; if ((mia || chi === io) && this.presa > 0) continue;
      if (b[k]) b.lascia(b[k]); if (chi && chi.stato === 'vivo' && this.missione.fase === 'spingi') { if (chi.tiene) b.lascia(chi); b.tiene(chi, k); }
    }
  }

  // Un altro della squadra: dov'è, dove guarda, che cosa ha in mano.
  compagno(p, ra, rb, r, u, oltre, dt) {
    const g = p.giocatore, c = p.comandi, salta = Math.hypot(rb.x - ra.x, rb.z - ra.z) > 2.5, l = salta ? (u >= 1 ? 1 : 0) : Math.min(u, 2.5), h = Math.min(1, u), { x, z } = g; this.passa(p, r);
    g.x = via(ra.x, rb.x, l); g.z = via(ra.z, rb.z, l); g.y = via(ra.y, rb.y, h); g.altezza = via(ra.altezza, rb.altezza, h); if (Math.hypot(g.x - x, g.z - z) > 1.5) { p.prima.x = g.x; p.prima.z = g.z; } g.vx = (g.x - p.prima.x) / dt; g.vz = (g.z - p.prima.z) / dt; g.tDanno += dt;
    Object.assign(c, { yaw: gira(ra.yaw, rb.yaw, Math.min(l, 1.6)), pitch: via(ra.pitch, rb.pitch, h), spara: r.spara, mira: r.prende, usa: r.usa }); Object.assign(g, { mira: via(ra.mira, rb.mira, h), corre: r.corre, accucciato: r.accucciato, aTerra: r.aTerra, vita: r.vita, vitaMax: r.vitaMax, uccisioni: r.uccisioni, teste: r.teste }); p.tTerra = r.tTerra; p.rialzi = r.rialzi;
    p.prossima = r.azione ? Object.assign(p.scheda ??= {}, { id: r.azione, tipo: r.azione, progresso: Math.max(0.01, r.progresso), chi: r.verso }) : null; this.maniDi(p, r, oltre, dt);
  }
  maniDi(p, r, oltre, dt) {
    const a = p.armi; let i = a.portate.findIndex(q => q.id === r.arma); if (i < 0) i = a.portate.push(creaArma(r.arma, this.config)) - 1; a.indice = i; a.portate[i].potenziata = r.potenziata; a.tStato += dt; const prima = a.stato; if (a.stato !== r.mani || Math.abs(r.tMani + oltre - a.tStato) > 0.35) { a.stato = r.mani; a.tStato = r.tMani + oltre; } a.durata = r.durata; a.fase = r.gesto;
    if (a.stato !== prima && a.stato === 'ricarica') p.eventi.invia('ricarica', { arma: r.arma, vuota: false, durata: r.durata }); if (a.stato !== prima && a.stato === 'coltello') p.eventi.invia('coltello', { colpito: false }); if (a.fase !== 'cartuccia') a.conta = 0; else { const d = a.portate[i].dati.ricarica, n = Math.floor((a.tStato - (d.apre ?? 0)) / (d.cartuccia ?? 1)); if (n > a.conta) { a.conta = n; p.eventi.invia('cartuccia', { colpi: 0 }); } }
  }

  // Gli zombie: due fotografie e la via di mezzo. Lo stato cambia nell'istante esatto in cui è cambiato da chi ospita.
  orda(a, b, u, T, dt) {
    const fa = a.dati.zombie, fb = b.dati.zombie, { zombie, io: { giocatore: g } } = this, { scavalca } = this.config.zombie, fresca = this.linea.fresca;
    for (const [n, rb] of fb) if (!this.perNumero.has(n) && (T >= b.t || fa.has(n))) this.nasce(n, fa.get(n) ?? rb);
    for (let i = zombie.length - 1; i >= 0; i--) {
      const z = zombie[i]; if (!vivo(z)) { if (z.creduto && fresca.zombie.has(z.id) && this.atti.primo > z.creduto) { zombie.splice(i, 1); this.perNumero.delete(z.id); } continue; } // l'avevo creduto morto e invece no
      const rb = fb.get(z.id), ra = fa.get(z.id) ?? rb; if (!ra || (!rb && T >= b.t)) { zombie.splice(i, 1); this.perNumero.delete(z.id); continue; }
      const fine = rb ?? ra, tb = rb ? b.t : a.t, cambia = tb - fine.tStato, r = ra !== fine && (ra.stato !== fine.stato || fine.tStato < ra.tStato) && T < cambia ? ra : fine, tr = r === fine ? tb : a.t, l = rb ? Math.min(u, 2.5) : 0;
      if (z.stato !== r.stato) { z.stato = r.stato; this.eventi.invia('zombie_stato', { id: z.id, stato: z.stato }); } z.tStato = Math.max(0, r.tStato + T - tr); z.striscia = r.striscia; z.torna = r.torna; z.guardato = r.guardato; z.durata = r.durata ?? 0; z.vita = fine.quota * z.vitaMax; if (r.tAsse != null) z.tAsse = r.tAsse + T - tr;
      z.giro = angolo(gira(ra.giro, fine.giro, Math.min(1.5, l)) % GIRO); if (z.stato === 'scavalca' && r.xa != null && z.entrata) { z.xa = r.xa; z.za = r.za; z.xb = r.xb; z.zb = r.zb; scavalcando(z, this.entrate[z.entrata], scavalca); } else { z.x = via(ra.x, fine.x, l); z.z = via(ra.z, fine.z, l); z.y = 0; }
      z.velocita = Math.hypot(z.x - z.prima.x, z.z - z.prima.z) / dt; z.dist = Math.hypot(z.x - g.x, z.z - g.z);
    }
  }
  nasce(n, r) {
    const s = this.schede.get(n); if (!s) return; const z = new Zombie(n, s.corpo, CONFIG.zombie.corpi[s.corpo], s.seme, Math.random), e = Object.keys(this.entrate)[r.nEntrata] ?? null; Object.assign(z, { passo: s.passo, passoSuo: s.passoSuo, vitaMax: s.vitaMax, vita: s.vitaMax * r.quota, tipo: r.tipo, entrata: e, stato: r.stato, tStato: r.tStato, x: r.x, z: r.z, giro: r.giro, striscia: r.striscia });
    for (const p of [z.prima, z.vero]) Object.assign(p, { x: r.x, y: 0, z: r.z, giro: r.giro }); this.zombie.push(z); this.perNumero.set(n, z); this.eventi.invia('zombie_nato', { id: n, tipo: r.tipo });
  }

  // ---- i fatti ----
  succede(e) {
    const { eventi, io, missione: M } = this, p = e.chi != null ? this.squadra[e.chi] : null, z = e.n != null ? this.perNumero.get(e.n) : null;
    switch (e.t) {
      case 'S': if (p && p !== io) spara(this, p, e); break;
      case 'H': case 'K': {
        if (!z || !vivo(z) || (p === io && !e.morto && e.arma !== 'barella')) break; const q = this.puntoDi?.(z.id, e.osso) ?? [z.x - e.d[0] * 0.12, e.h, z.z - e.d[2] * 0.12], k = { id: z.id, zona: e.zona, osso: e.osso, p: q, d: e.d, forza: e.forza, arma: e.arma, chi: e.chi ?? undefined };
        eventi.invia('colpito', { ...k, danno: 0, morto: !!e.morto, altri: [], parato: e.parato }); if (e.morto) this.muore(z, k); break;
      }
      case 'F': if (p) { p.giocatore.tDanno = 0; p.eventi.invia('ferito', { danno: e.danno, da: e.da, vita: p === io ? this.vita : p.giocatore.vita }); } break;
      case 'U': eventi.invia('urto', { p: [e.x, 0.9, e.z], v: e.v }); break;
      case 'P': if (M.paziente) eventi.invia('paziente_colpito', { p: [M.barella.x, 0.9, M.barella.z], cuore: M.cuore }); break;
      case 'D': eventi.invia('defibrillato'); break;
      case 'V': { const s = this.config.rosso.speciali[e.tipo]; if (s) eventi.invia('speciale', { tipo: e.tipo, id: e.n, nome: s.nome, consiglio: s.consiglio }); break; }
      case 'L': if (z) eventi.invia('urlo', { id: z.id, p: [z.x, 1.6, z.z] }); break;
      case 'C': if (p === io) { M.scelte.delete(io); this.scelta = M.numero; indossa(this, io, e.id); } break;
      case 'A': if (p === io) io.armi.prendi(e.arma, e.potenziata, Math.min(e.dove, io.armi.portate.length)); break;
      case 'R': if (p === io) { const a = io.armi.portate.find(q => q.id === e.arma); if (a) io.armi.rifornisci(a); this.interazioni.rifornite.set(`${io.id} ${e.arma}`, M.numero); io.eventi.invia('rifornito', { arma: e.arma }); } break;
    }
  }
  muore(z, k) { z.stato = 'cade'; z.tStato = 0; z.vita = 0; z.v = z.velocita = 0; this.eventi.invia('zombie_stato', { id: z.id, stato: 'cade' }); this.eventi.invia('zombie_morto', { ...k, tipo: z.tipo }); }

  // Un mio colpo a segno: qui si vede subito, e chi ospita lo viene a sapere. La vita è quella dell'ultima notizia meno i colpi che non gli sono ancora arrivati.
  colpisci(z, { zona, osso, p, d, danno, forza, arma, altri }) {
    if (!vivo(z)) return; const difesa = z.tipo ? this.config.rosso.speciali[z.tipo]?.difesa?.[zona] : null, parato = difesa != null; danno = Math.max(1, Math.round(danno)); this.atti.metti(fatto('h', { chi: this.posto, id: z.id, zona, osso, arma, d, forza, p, danno })); const tolto = danno * (difesa ?? 1), atto = this.atti.ultimo;
    const r = this.linea.fresca?.zombie.get(z.id), vita = (r ? r.quota * z.vitaMax : z.vita) - this.colpi.reduce((s, c) => s + (c.n === z.id ? c.tolto : 0), 0) - tolto; this.colpi.push({ n: z.id, tolto, atto }); const morto = vita <= 0, k = { id: z.id, zona, osso, p, d, forza: forza * (difesa ?? 1), arma, chi: this.posto };
    z.vita = Math.max(0, vita); this.eventi.invia('colpito', { ...k, danno: tolto, morto, altri, parato }); if (morto) { z.creduto = atto; this.muore(z, k); }
  }

  // ---- mandare ----
  manda() {
    const ora = this.orologio(); if (ora < this.prossimo) return null; this.prossimo = Math.max(ora - RITMO, this.prossimo) + RITMO; return scriviAmico(this, { giro: this.giro, ingresso: this.ingresso, t: ora - this.nato, sentito: this.sentito, fatti: this.atti.pronti });
  }
}
