// I colleghi guidati dal computer. Usano gli stessi comandi di chi gioca: guardano, mirano con mano incerta, sparano, spingono la barella, rialzano chi è a terra.
// Ogni decimo di secondo guardano chi c'è; ogni quarto di secondo scelgono che cosa fare; a ogni passo muovono i comandi.
// Lo stesso cervello, con un profilo più bravo, fa la parte di chi gioca nelle prove (prove/rosso_ritmo.mjs).
import { Campo } from './campo.js';
import { dentro, vivo } from './zombie.js';
import { centro } from './sagome.js';

const angolo = a => Math.atan2(Math.sin(a), Math.cos(a));

// reazione: secondi per accorgersi di uno zombie; mano: errore di mira (radianti); testa: quante volte la cerca; gira: quanto si volta in fretta (rad/s);
// clic: colpi al secondo con le armi a colpo singolo; sente: metri entro cui si accorge di chi ha alle spalle; potenza: quanto del danno dell'arma conta (così il protagonista resta chi gioca)
export const PROFILI = {
  svelta: { reazione: 0.30, mano: 0.034, testa: 0.30, gira: 8.0, clic: 4.2, sente: 4.5, potenza: 0.7 },
  forte: { reazione: 0.40, mano: 0.045, testa: 0.20, gira: 6.5, clic: 3.4, sente: 4.0, potenza: 0.75 },
  calmo: { reazione: 0.36, mano: 0.024, testa: 0.50, gira: 6.5, clic: 3.2, sente: 5.0, potenza: 0.7 },
  // per le prove: chi gioca
  principiante: { reazione: 0.48, mano: 0.050, testa: 0.15, gira: 5.0, clic: 3.0, sente: 3.0, potenza: 1, gioca: true },
  normale: { reazione: 0.32, mano: 0.033, testa: 0.35, gira: 7.0, clic: 4.0, sente: 4.0, potenza: 1, gioca: true },
  bravo: { reazione: 0.20, mano: 0.016, testa: 0.75, gira: 11, clic: 6.0, sente: 7.0, potenza: 1, gioca: true },
};

// Quando un collega spinge lo stesso, con gli zombie addosso. prende: sotto quanti zombie vicini prende la barella; lascia: oltre quanti la molla per sparare; scorta: quanti in più ne sopporta per ogni compagno libero che lo copre;
// cuore: sotto questa vita del paziente (0-1) si spinge e basta; quasi: negli ultimi metri anche
export const CORAGGIO = { prende: 2, lascia: 3, scorta: 1, cuore: 0.35, quasi: 5 };

export class Collega {
  constructor(persona, profilo = persona.profilo ?? 'svelta') {
    const { partita } = persona; this.p = persona; this.partita = partita; this.k = typeof profilo === 'string' ? PROFILI[profilo] : profilo; this.r = partita.caso.colleghi; persona.potenza = this.k.potenza;
    this.t = this.r() * 0.1; this.tVede = this.r() * 0.1; this.tPensa = this.r() * 0.25; this.visti = new Map(); this.preda = null; this.tPreda = 0; this.testa = false; this.ex = this.ey = 0; this.tClic = 0;
    this.yaw = persona.giocatore.yaw; this.pitch = 0; this.scopo = { tipo: 'aspetta', x: persona.giocatore.x, z: persona.giocatore.z, vicino: 2 }; this.strada = new Campo(partita.spazio.griglia, 24); this.per = { x: NaN, z: NaN }; this.meta = { x: 0, z: 0, largo: 0 };
    this.tStrada = 0; this.tFermo = 0; this.fx = 0; this.fz = 0; this.scarto = 0; this.tSolo = 0; this.posto = persona.id; this.addosso = 0; this.sosta = 0; this.diretto = false;
    this.c = { avanti: 0, lato: 0, yaw: this.yaw, pitch: 0, corri: false, salta: false, accuccia: false, spara: false, mira: false, ricarica: false, usa: false, coltello: false, ispeziona: false, arma: null, carta: null };
  }

  avanza(dt) {
    const { p, c } = this; if (p.stato === 'morto') { this.visti.clear(); this.preda = null; return; } this.t += dt; this.tClic -= dt;
    c.avanti = c.lato = 0; c.corri = c.spara = c.mira = c.ricarica = c.usa = c.coltello = false; c.arma = null;
    if ((this.tVede -= dt) <= 0) { this.tVede += 0.1; this.guardati(); } this.scegliPreda(dt);
    if ((this.tPensa -= dt) <= 0) { this.tPensa = 0.2 + this.r() * 0.1; this.decidi(); }
    const occupato = this.agisci(dt); if (!occupato) this.cammina(dt); this.combatti(dt, occupato); this.armeggia();
    c.yaw = this.yaw; c.pitch = this.pitch; p.ascolta(c);
  }

  // ---- chi c'è attorno ----
  guardati() {
    const { p, k, partita, visti } = this, g = p.giocatore, [ox, oy, oz] = [g.x, g.y + g.altezza, g.z]; this.addosso = this.pressione = 0;
    for (const [id, v] of visti) if (!vivo(v.z) || this.t - v.ultimo > 2.2) visti.delete(id);
    for (const z of partita.zombie) {
      if (!vivo(z)) continue; const dx = z.x - ox, dz = z.z - oz, d = Math.hypot(dx, dz), v = visti.get(z.id), davanti = Math.abs(angolo(Math.atan2(-dx, -dz) - this.yaw)) < 0.95, vede = d < 24 && (davanti || d < k.sente) && partita.spazio.vede(ox, oy, oz, z.x, z.y + (z.striscia ? 0.4 : 1.4), z.z);
      if (vede) visti.set(z.id, { z, da: v?.da ?? this.t, ultimo: this.t, vede: true }); else if (v) v.vede = false;
      if (d < 2.3 && dentro(z)) this.addosso++; if (visti.get(z.id)?.vede && dentro(z) && this.urgenza(z) < 1.7) this.pressione += z.tipo === 'primario' ? 3 : 1;
    }
  }

  // Quanto è urgente uno zombie: tra quanti secondi arriva a me, al paziente, a chi è a terra.
  urgenza(z) {
    const { p, partita } = this, g = p.giocatore, b = partita.missione.esposta, v = z.passoSuo + 0.6, d = Math.hypot(z.x - g.x, z.z - g.z); let t = (d - 1) / v;
    if (b) t = Math.min(t, (Math.hypot(z.x - b.x, z.z - b.z) - 1) / v * 1.15 + 0.3); for (const o of partita.squadra) if (o !== p && o.stato === 'a_terra') t = Math.min(t, (Math.hypot(z.x - o.giocatore.x, z.z - o.giocatore.z) - 1) / v + 0.2);
    if (z.stato === 'urla' && !z.sferrato) t -= 4; else if (z.tipo === 'infermiera') t -= 0.8; else if (z.tipo === 'chirurgo') t += d > 5 ? 0.5 : -0.5; if (!dentro(z)) t += 3; return t + d * 0.05;
  }

  scegliPreda(dt) {
    const { p, visti } = this; if (this.preda && (!vivo(this.preda) || !visti.has(this.preda.id))) this.preda = null; if ((this.tPreda -= dt) > 0 && this.preda) return; let voto = Infinity, chi = null; const g = p.giocatore;
    for (const v of visti.values()) { if (!v.vede || this.t - v.da < this.k.reazione) continue; const { z } = v, q = this.urgenza(z) + Math.abs(angolo(Math.atan2(g.x - z.x, g.z - z.z) - this.yaw)) * 0.45 - (z === this.preda ? 0.5 : 0); if (q < voto) { voto = q; chi = z; } }
    if (chi !== this.preda) { this.preda = chi; if (chi) { this.testa = chi.tipo === 'guardia' || this.r() < this.k.testa; this.ex += (this.r() - 0.5) * this.k.mano * 4; this.ey += (this.r() - 0.5) * this.k.mano * 3; } } this.tPreda = 0.3 + this.r() * 0.3;
  }

  // ---- che cosa fare ----
  decidi() {
    const { p, partita, scopo: s } = this, { missione: m, squadra } = partita, b = m.barella, g = p.giocatore, lontano = o => Math.hypot(o.giocatore.x - g.x, o.giocatore.z - g.z), va = (tipo, x, z, vicino, piu = {}) => { Object.assign(s, { tipo, x, z, vicino, chi: null, svelto: true }, piu); };
    const umano = squadra.find(o => o !== p && o.tipo !== 'collega' && o.stato === 'vivo'), altri = squadra.filter(o => o !== p && o.stato === 'vivo' && o.cervello), primo = (x, z) => !altri.some(o => !o.tiene && Math.hypot(o.giocatore.x - x, o.giocatore.z - z) < Math.hypot(g.x - x, g.z - z) - 0.3); // nessun collega è più vicino di me
    this.tSolo = m.fase === 'spingi' && !b.dietro ? this.tSolo + 0.25 : 0;
    if (p.stato === 'a_terra') { const o = squadra.filter(q => q !== p && q.stato === 'vivo').sort((x, y) => lontano(x) - lontano(y))[0]; return o ? va('striscia', o.giocatore.x, o.giocatore.z, 1.0) : va('striscia', g.x, g.z, 1); }
    // un compagno a terra: ci va il più vicino, se non ha tre zombie addosso e se fa in tempo
    const giu = squadra.filter(o => o !== p && o.stato === 'a_terra').sort((x, y) => lontano(x) - lontano(y)).find(o => primo(o.giocatore.x, o.giocatore.z) && lontano(o) / 3.5 + 3 < o.tTerra);
    if (giu && !(p.tiene && lontano(giu) > 9)) return va('rialza', giu.giocatore.x, giu.giocatore.z, 1.0, { chi: giu });
    if (m.fase === 'corri') { const v = b.posto('dietro', this.q ??= {}); return primo(b.x, b.z) ? va('sblocca', v.x, v.z, 0.35) : this.scorta(b, 2.6, va); }
    if (m.fase === 'spingi') {
      if (p.tiene) return va('tiene', g.x, g.z, 1);
      const v = b.posto('dietro', this.q ??= {}), d = b.posto('davanti', this.q2 ??= {}); if (!b.dietro && (this.cheSpinga() || this.pressione < CORAGGIO.prende + this.coperto()) && this.tSolo > (umano && Math.hypot(umano.giocatore.x - v.x, umano.giocatore.z - v.z) < 2.5 ? 1.6 : 0.3) && primo(v.x, v.z)) return va('spingi', v.x, v.z, 0.4);
      if (squadra.length > 3 && !b.davanti && b.dietro && !altri.some(o => o.tiene && o !== b.dietro) && this.addosso < 1 && primo(d.x, d.z)) return va('tira', d.x, d.z, 0.4);
      return this.scorta(b, 3.2, va);
    }
    // tra una chiamata e l'altra: un'arma dal muro, se c'è e manca; poi verso l'ingresso, aperti a ventaglio
    const muro = p.armi.portate.length < partita.config.armiMassime && partita.interazioni.armi.find(w => partita.config.rosso.muro[w.arma] <= m.salvati && !p.armi.portate.some(q => q.id === w.arma) && Math.hypot(w.x - g.x, w.z - g.z) < 15); if (muro) return va('arma', muro.x, muro.z, 1.0);
    const a = (this.posto - 1.5) * 1.5; va('aspetta', a * 1.3, 9.2 + Math.abs(a) * 0.4, 1.2, { svelto: m.fase !== 'attesa' });
  }

  // Si spinge e basta: mancano pochi metri (dentro l'ambulanza il paziente è salvo) o il cuore sta per fermarsi.
  cheSpinga() { const { missione: m } = this.partita, b = m.barella; return b.lungo - b.s < CORAGGIO.quasi || m.cuore < CORAGGIO.cuore; }
  // Quanto coraggio dà chi copre: i compagni in piedi con le mani libere.
  coperto() { let n = 0; for (const o of this.partita.squadra) if (o !== this.p && o.stato === 'vivo' && !o.tiene) n++; return n * CORAGGIO.scorta; }

  // Attorno alla barella: uno avanti, uno dietro, uno di fianco; ognuno resta dalla sua parte.
  scorta(b, raggio, va) {
    const { p, partita } = this, vivi = partita.squadra.filter(o => o.stato === 'vivo' && !o.tiene), i = Math.max(0, vivi.indexOf(p)), a = [0.35, Math.PI - 0.5, -0.9, Math.PI + 0.7][i % 4] + b.giro, { griglia } = partita.spazio;
    let x = b.x + Math.sin(a) * raggio, z = b.z + Math.cos(a) * raggio; if (b.rotaia && i % 4 === 0) { const q = b.rotaia.punto(Math.min(b.lungo + 1, b.s + raggio), this.q3 ??= {}); x = q.x; z = q.z; } else if (b.rotaia && i % 4 === 1) { const q = b.rotaia.punto(b.s - raggio, this.q3 ??= {}); x = q.x; z = q.z; }
    const l = griglia.libera(x, z, 0.4, 2.5); va('scorta', l?.x ?? b.x, l?.z ?? b.z, 0.9);
  }

  // Le cose che si fanno stando fermi. true = occupato con le mani.
  agisci(dt) {
    const { p, c, scopo: s, partita } = this, q = p.prossima; this.tUsa = Math.max(0, (this.tUsa ?? 0) - dt);
    if (p.tiene) { // spinge, e aspetta chi gioca se è rimasto troppo indietro
      const b = p.tiene.barella, um = partita.squadra.find(o => o !== p && o.tipo !== 'collega' && o.stato === 'vivo'), lungi = um ? Math.hypot(um.giocatore.x - b.x, um.giocatore.z - b.z) : 0; const deve = this.cheSpinga(); this.sosta = !deve && (lungi > 12 || (this.sosta && lungi > 7)) ? this.sosta + dt : 0;
      if (s.tipo === 'rialza' || !deve && this.pressione > (partita.squadra.some(o => o !== p && o.stato === 'vivo') ? CORAGGIO.lascia : CORAGGIO.lascia - 1) + this.coperto()) { // troppi: la lascia e prende l'arma grossa
        if (!this.tUsa) { c.usa = true; this.tUsa = 0.5; } } else if (!(this.sosta && partita.missione.cuore > 0.25 && this.sosta < 8)) c.avanti = 1; return true;
    }
    if (p.stato === 'a_terra') { if (q?.tipo === 'siringa' && this.addosso < 3) { c.usa = true; return true; } return false; }
    if (s.tipo === 'rialza' && q?.tipo === 'rialza' && q.chi === s.chi.id && (this.addosso < 2 || q.progresso > 0.5)) { c.usa = true; return true; }
    if (s.tipo === 'arma' && q?.tipo === 'arma_muro' && q.puo && !this.tUsa) { c.usa = true; this.tUsa = 0.4; return true; }
    if (s.tipo === 'sblocca' && q?.tipo === 'sblocca' && (this.addosso < 2 || q.progresso > 0.5)) { c.usa = true; return true; }
    if ((s.tipo === 'spingi' || s.tipo === 'tira') && q?.tipo === 'barella' && q.id === (s.tipo === 'spingi' ? 'dietro' : 'davanti') && !this.tUsa) { c.usa = true; this.tUsa = 0.4; return false; }
    return false;
  }

  // ---- camminare ----
  cammina(dt) {
    const { p, partita, scopo: s, k } = this, g = p.giocatore, { griglia } = partita.spazio; let dx = s.x - g.x, dz = s.z - g.z; const d = Math.hypot(dx, dz);
    // la strada verso lo scopo: dritta se si può, se no un campo suo, rifatto ogni mezzo secondo
    if ((this.tStrada -= dt) <= 0) { this.tStrada = 0.45; this.diretto = d < 9 && griglia.dritto(g.x, g.z, s.x, s.z); if (!this.diretto && (Math.hypot(this.per.x - s.x, this.per.z - s.z) > 0.8 || !this.pronta) && !this.strada.aperto) { this.per.x = s.x; this.per.z = s.z; this.strada.inizia(s.x, s.z); } }
    if (this.strada.aperto && this.strada.avanza(1500)) this.pronta = true;
    if (!this.diretto) { if (this.strada.verso(g.x, g.z, this.meta)) { dx = this.meta.x - g.x; dz = this.meta.z - g.z; } else if (!this.pronta) dx = dz = 0; }
    let L = Math.hypot(dx, dz), ux = L > 1e-3 ? dx / L : 0, uz = L > 1e-3 ? dz / L : 0, forza = d < s.vicino ? 0 : Math.min(1, (d - s.vicino) / 0.8 + 0.25);
    // chi è troppo vicino lo fa indietreggiare, di lato se dietro c'è un muro
    let rx = 0, rz = 0; for (const { z } of this.visti.values()) { if (!dentro(z)) continue; const ax = g.x - z.x, az = g.z - z.z, q = Math.hypot(ax, az) || 1, via = z.tipo === 'primario' ? 4.5 : z.striscia ? 1.5 : 2.6; if (q < via) { const w = (via - q) / via * (z.stato === 'attacca' ? 1.5 : 1); rx += ax / q * w; rz += az / q * w; } }
    const R = Math.hypot(rx, rz), deve = s.tipo === 'rialza' || s.tipo === 'sblocca' ? 0.6 : 1; if (R > 0.12 && p.stato === 'vivo') {
      let a = Math.atan2(rx, rz), m = -1, buono = a; for (const u of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const c = griglia.cella(g.x + Math.sin(a + u) * 0.9, g.z + Math.cos(a + u) * 0.9), q = (c < 0 ? 0 : Math.min(0.9, griglia.margine[c])) - Math.abs(u) * 0.12 + 0.25 * (Math.sin(a + u) * ux + Math.cos(a + u) * uz) * forza; if (q > m) { m = q; buono = a + u; } }
      const w = Math.min(1, R * 1.4) * deve; ux = ux * forza * (1 - w) + Math.sin(buono) * w; uz = uz * forza * (1 - w) + Math.cos(buono) * w; L = Math.hypot(ux, uz); forza = Math.min(1, L); if (L > 1e-3) { ux /= L; uz /= L; }
    }
    // se non si muove da un po', gira di lato
    if (forza > 0.3 && Math.hypot(g.x - this.fx, g.z - this.fz) < 0.25) { if ((this.tFermo += dt) > 0.9) { this.scarto = (this.r() < 0.5 ? -1 : 1) * 1.3; this.tScarto = 0.6; this.tFermo = 0; this.pronta = false; } } else { this.fx = g.x; this.fz = g.z; this.tFermo = 0; }
    if ((this.tScarto = (this.tScarto ?? 0) - dt) > 0) { const c = Math.cos(this.scarto), n = Math.sin(this.scarto); [ux, uz] = [ux * c + uz * n, uz * c - ux * n]; }
    this.vx = ux; this.vz = uz; this.forza = forza; if (!forza) return; const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), { c } = this; c.avanti = (-sy * ux - cy * uz) * forza; c.lato = (cy * ux - sy * uz) * forza;
    c.corri = s.svelto && p.stato === 'vivo' && forza > 0.8 && d > 3 && c.avanti > 0.6 && !(this.preda && this.urgenza(this.preda) < 2.2);
  }

  // ---- sparare ----
  guarda(yaw, pitch, dt) { const q = 1 - Math.exp(-dt * 13), m = this.k.gira * dt; this.yaw = angolo(this.yaw + Math.max(-m, Math.min(m, angolo(yaw - this.yaw) * q))); this.pitch += Math.max(-m, Math.min(m, (pitch - this.pitch) * q)); }

  combatti(dt, occupato) {
    const { p, k, c, preda: z } = this, g = p.giocatore, a = p.armi.mano, n = () => (this.r() + this.r() + this.r() - 1.5) * 2, q = Math.exp(-dt / 0.28), s = k.mano * (1 + 0.5 * Math.hypot(g.vx, g.vz) / 3.2) * Math.sqrt(1 - q * q); this.ex = this.ex * q + n() * s; this.ey = this.ey * q + n() * s * 0.8;
    const corre = c.corri; if (!z || corre) { // guarda dove va; da fermo si guarda attorno
      const b = this.partita.missione.barella; if (p.tiene) this.guarda(b.giro + Math.PI + Math.sin(this.t * 0.7 + p.id) * 0.5, 0, dt); else if (this.forza > 0.2 && !occupato) this.guarda(Math.atan2(-this.vx, -this.vz), 0, dt); else if (occupato && this.scopo.tipo !== 'aspetta') this.guarda(Math.atan2(g.x - (this.scopo.chi?.giocatore.x ?? b.x), g.z - (this.scopo.chi?.giocatore.z ?? b.z)), -0.5, dt); else this.guarda(this.yaw + Math.sin(this.t * 0.5 + p.id * 2) * 1.6 * dt * 8, 0, dt); return;
    }
    const zona = this.testa ? 'testa' : 'busto', m = this.partita.bersagli.centro(z, zona) ?? centro(z, zona), dx = m[0] - g.x, dy = m[1] - p.occhi()[1], dz = m[2] - g.z, // mira al corpo com'è adesso
      d = Math.hypot(dx, dz), Y = Math.atan2(-dx, -dz), P = Math.atan2(dy, d); this.guarda(Y + this.ex, P + this.ey, dt);
    if (occupato && !p.tiene && p.stato === 'vivo') return; const errore = Math.hypot(angolo(Y - this.yaw) * Math.cos(P), P - this.pitch), largo = Math.atan((this.testa ? 0.13 : 0.26) / Math.max(0.6, d)) + (a.id === 'pompa' ? 0.05 : 0.012 + k.mano * 0.35), vede = this.visti.get(z.id)?.vede;
    if (!p.tiene && p.stato === 'vivo' && d < 1.5 && this.addosso < 3 && Math.abs(angolo(Y - this.yaw)) < 0.5 && (!a.colpi || z.vita <= this.partita.config.coltello.danno * k.potenza) && !z.tipo) { c.coltello = this.t % 0.2 < 0.1; return; }
    c.mira = !p.tiene && d > 6 && !this.addosso; if (!vede || errore > largo || d > a.dati.distanza[0] * 1.25 + 1) return; if (a.dati.auto) c.spara = true; else if (this.tClic <= 0) { c.spara = true; this.tClic = (0.8 + 0.4 * this.r()) / Math.min(k.clic, a.dati.cadenza); }
  }

  // Cambia arma e ricarica quando può permetterselo.
  armeggia() {
    const { p, c, preda: z } = this, { armi, giocatore: g } = p, a = armi.mano, d = z ? Math.hypot(z.x - g.x, z.z - g.z) : 99, tempo = z ? this.urgenza(z) : 99; if (armi.stato !== 'pronta') return; const vale = q => (q.colpi + q.riserva ? 1 : 0.01) * q.dati.danno * Math.min(q.dati.palle, 5) * Math.min(q.dati.cadenza, 9) * (q.potenziata ? 2 : 1) * (q.id === 'pompa' && d > 8 ? 0.15 : 1) * (q.colpi ? 1 : tempo < 2 ? 0.3 : 0.95);
    if (!p.soloPistola) { let i = armi.indice; armi.portate.forEach((q, n) => { if (vale(q) > vale(armi.portate[i]) * 1.25) i = n; }); if (i !== armi.indice) { c.arma = i; return; } }
    if (!armi.puoRicaricare()) return; const quota = a.colpi / a.caricatore; c.ricarica = !a.colpi || (quota < 0.4 && tempo > 2) || (quota < 0.75 && tempo > 5 && !p.tiene);
  }
}
