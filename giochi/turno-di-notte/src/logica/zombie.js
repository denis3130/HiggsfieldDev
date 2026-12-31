// Gli zombie: nascono fuori, strappano le assi, scavalcano, inseguono, colpiscono, cadono. Qui c'è anche la folla: chi si scansa, chi spinge, chi aspetta.
import { pesca } from './caso.js';

const GIRO = Math.PI * 2;
const angolo = a => (a > Math.PI ? a - GIRO : a < -Math.PI ? a + GIRO : a);      // tra -π e π (per differenze di angoli già normali)
const tra = (v, a, b) => (v < a ? a : v > b ? b : v);
const morbido = v => { const u = tra(v, 0, 1); return u * u * (3 - 2 * u); };
const mescola = ([a, b], u) => a + (b - a) * u;
export const vivo = z => z.stato !== 'cade' && z.stato !== 'via';
// chi sta dentro ed è libero di muoversi
const dentro = z => z.stato === 'insegue' || z.stato === 'attacca' || (z.stato === 'barcolla' && z.torna === 'insegue');

export class Zombie {
  constructor(id, corpo, sesso, seme, r) {
    this.id = id; this.corpo = corpo; this.sesso = sesso; this.seme = seme;
    this.x = 0; this.y = 0; this.z = 0; this.giro = 0;     // giro come rotation.y: il davanti è (sin giro, cos giro)
    this.velocita = 0;                                     // quella vera, dopo urti e spinte: serve alla camminata
    this.stato = 'arriva'; this.tStato = 0;
    this.vita = 1; this.vitaMax = 1; this.passo = 'lento'; this.entrata = null; this.striscia = false;
    // carattere: fa sì che non si muovano tutti uguali
    this.passoSuo = 1;                                     // velocità di punta
    this.scarto = r() * 2 - 1; this.lato = r() < 0.5 ? -1 : 1; this.occhio = r(); this.fase = r() * GIRO; this.ritmo = 1.6 + r() * 1.6;
    // interni
    this.v = 0; this.px = 0; this.pz = 0; this.scx = 0; this.scz = 0; this.dx = 0; this.dz = 0;
    this.mx = 0; this.mz = 0; this.diretto = false; this.attorno = 0; this.dist = 0; this.tPensa = 0;
    this.posto = -1; this.tPosto = 0; this.xa = 0; this.za = 0; this.xb = 0; this.zb = 0; this.tAsse = 0;
    this.torna = 'insegue'; this.sferrato = false; this.tPausa = 0; this.durata = 0; this.tFrena = 0; this.tBarcolla = 99;
    this.gambe = 0; this.provato = false; this.bx = 0; this.bz = 0;
    this.rx = 0; this.rz = 0; this.tFermo = 0; this.tLontano = 0; this.sblocchi = 0;
    this.prima = { x: 0, y: 0, z: 0, giro: 0 }; this.vero = { x: 0, y: 0, z: 0, giro: 0 };
  }
}

export class Branco {
  constructor(partita, aperture) {
    const { config, spazio } = partita, k = config.zombie;
    Object.assign(this, { partita, k, folla: config.folla, zombie: partita.zombie, r: partita.caso.zombie, attivi: [], conta: 0, sblocchi: 0, ricollocati: 0 });
    this.esito = { x: 0, z: 0, toccato: false }; this.meta = { x: 0, z: 0, largo: 0 };
    for (const a of aperture) if (a.tipo === 'entrata') { // posti di chi strappa, e dove atterra chi entra
      const e = spazio.entrate[a.id], n = a.l >= 3 ? 3 : 2, fuori = e.spessore / 2 + k.fuori;
      e.massimo = a.assi; e.nascita = a.nascita; e.attiva = false; e.tEntra = 0;
      e.posti = Array.from({ length: n }, (_, i) => {
        const u = ((i + 0.5) / n - 0.5) * a.l * 0.92, p = this.atterra(e, u * 0.75);
        return { x: a.x - e.fx * fuori + e.ux * u, z: a.z - e.fz * fuori + e.uz * u, dx: p.x, dz: p.z, chi: null };
      });
    }
  }

  // Punto libero appena dentro un'apertura (gli arredi possono occupare quello naturale).
  atterra(e, u) {
    const { griglia } = this.partita.spazio, d = e.spessore / 2 + this.k.dentro, x = e.x + e.fx * d + e.ux * u, z = e.z + e.fz * d + e.uz * u;
    return griglia.libera(x, z, this.k.raggio + 0.04, 1.8) ?? { x, z };
  }

  // ---- nascita ----
  nasci(ondata) {
    const { config, eventi, spazio, giocatore: g } = this.partita, { ondate } = config, k = this.k, r = this.r;
    // solo aperture di stanze raggiungibili, meglio se vicine al giocatore e se non c'è già coda
    const pesi = {}; let vicine = 0;
    for (const id in spazio.entrate) {
      const e = spazio.entrate[id]; if (!e.attiva) continue;
      const d = spazio.strada.distanza(e.posti[0].dx, e.posti[0].dz); if (d === Infinity) continue;
      const coda = this.zombie.reduce((n, z) => n + (z.entrata === id && (z.stato === 'arriva' || z.stato === 'strappa' || z.stato === 'scavalca')), 0);
      pesi[id] = 0.5 ** (d / ondate.vicino) / (1 + coda * 1.2 / e.posti.length) * (d > ondate.oltre ? 1e-6 : 1); vicine++;
    }
    if (!vicine) return null;
    const e = spazio.entrate[pesca(pesi, r())];
    // il corpo meno visto tra i vivi
    const usati = {}; for (const z of this.zombie) usati[z.corpo] = (usati[z.corpo] ?? 0) + (vivo(z) ? 1 : 0.5);
    const corpi = Object.keys(k.corpi), minimo = Math.min(...corpi.map(c => usati[c] ?? 0)), liberi = corpi.filter(c => (usati[c] ?? 0) === minimo), corpo = liberi[Math.floor(r() * liberi.length)];
    const z = new Zombie(++this.conta, corpo, k.corpi[corpo], Math.floor(r() * 2 ** 31), r);
    const q = r(), corsa = ondate.corsa(ondata), medio = ondate.medio(ondata);
    z.passo = q < corsa ? 'corsa' : q < corsa + (1 - corsa) * medio ? 'medio' : 'lento'; z.passoSuo = mescola(k.passi[z.passo].vel, r());
    z.vita = z.vitaMax = ondate.vita(ondata); z.entrata = e.id;
    const p0 = this.nascosto(e); z.x = p0.x; z.z = p0.z; z.giro = Math.atan2(e.x - e.fx * 2 - z.x, e.z - e.fz * 2 - z.z); z.tAsse = r() * 0.5;
    for (const p of [z.prima, z.vero]) { p.x = z.x; p.z = z.z; p.giro = z.giro; }
    this.zombie.push(z); eventi.invia('zombie_nato', { id: z.id });
    return z;
  }

  // Dove compare: fuori, nel buio di lato all'apertura, senza che tu lo veda apparire. Da lì deve poter andare dritto fin davanti al vano.
  nascosto(e) {
    const { spazio, giocatore: g } = this.partita, r = this.partita.caso.nascite, k = this.k, q = k.compare, [ox, oy, oz] = this.partita.occhi(), ax = e.x - e.fx * 2, az = e.z - e.fz * 2; let meglio = null, voto = Infinity;
    for (let i = 0; i < q.prove; i++) {
      const u = (r() < 0.5 ? -1 : 1) * mescola(q.lato, r()) * (i < q.prove * 0.7 ? 1 : r()), v = mescola(q.fondo, r()), x = e.nascita[0] - e.fx * v + e.ux * u, z = e.nascita[1] - e.fz * v + e.uz * u;
      if (spazio.stanza(x, z) || spazio.solidi.some(s => s.y0 < 1.6 && s.y1 > 0.2 && s.distanza(x, z) < k.raggio + 0.15)) continue;
      const L = Math.hypot(ax - x, az - z), dx = (ax - x) / L, dz = (az - z) / L; if ([0.35, 1.1].some(h => [-0.3, 0.3].some(l => spazio.raggio(x - dz * l, h, z + dx * l, dx, 0, dz, L, { assi: false })))) continue;
      const D = Math.hypot(x - ox, z - oz), verso = (-Math.sin(g.yaw) * (x - ox) - Math.cos(g.yaw) * (z - oz)) / D, visto = verso > q.sguardo && [0.4, 1.1, 1.7].some(h => spazio.vede(ox, oy, oz, x, h, z)); if (!visto) return { x, z };
      const n = verso - D * 0.03; if (n < voto) { voto = n; meglio = { x, z }; }
    }
    return meglio ?? { x: e.nascita[0], z: e.nascita[1] };
  }

  cambia(z, stato) { z.stato = stato; z.tStato = 0; this.partita.eventi.invia('zombie_stato', { id: z.id, stato }); }
  liberaPosto(z) { if (z.posto >= 0) { this.partita.spazio.entrate[z.entrata].posti[z.posto].chi = null; z.posto = -1; } }

  // ---- un passo per tutti ----
  avanza(dt) {
    const { zombie, attivi } = this; let corpi = 0; attivi.length = 0;
    for (const id in this.partita.spazio.entrate) this.partita.spazio.entrate[id].tEntra -= dt;
    for (const z of zombie) if (vivo(z)) attivi.push(z); else if (z.stato === 'cade') corpi++;
    this.scansa();
    for (let i = 0; i < zombie.length; i++) {
      const z = zombie[i]; z.tStato += dt; z.tBarcolla += dt; z.tPausa -= dt; z.tFrena -= dt; z.dx = z.dz = 0;
      switch (z.stato) {
        case 'arriva': this.arriva(z, dt); break;
        case 'strappa': this.strappa(z, dt); break;
        case 'scavalca': this.scavalca(z, dt); break;
        case 'insegue': this.insegue(z, dt); break;
        case 'attacca': this.attacca(z, dt); break;
        case 'barcolla': this.barcolla(z, dt); break;
        case 'cade': if (z.tStato >= this.k.resta || corpi > this.k.corpi_a_terra) { corpi--; this.cambia(z, 'via'); } break; // i più vecchi stanno in testa alla lista
        case 'via': if (z.tStato >= this.k.sparisce) zombie.splice(i, 1); break;
      }
      if (zombie[i] !== z) i--; // tolto dalla lista: al suo posto c'è già il prossimo
      else if (vivo(z)) this.sposta(z, dt);
    }
  }

  // Applica passo e spinte: contro i muri si scivola.
  sposta(z, dt) {
    const fuori = z.stato === 'arriva' || (z.stato === 'barcolla' && z.torna !== 'insegue');
    if (z.stato === 'strappa' || z.stato === 'scavalca' || (z.stato === 'attacca' && z.torna !== 'insegue')) { z.px = z.pz = 0; z.velocita *= 0.8; return; }
    const e = this.esito, x = z.x, y = z.z;
    this.partita.spazio.muovi(x, y, this.k.raggio, z.dx + z.px, z.dz + z.pz, fuori ? { zombie: true } : null, e);
    z.x = e.x; z.z = e.z; z.px = z.pz = 0;
    // la velocità che si vede: quanto è andato davvero avanti
    const s = ((z.x - x) * Math.sin(z.giro) + (z.z - y) * Math.cos(z.giro)) / dt;
    z.velocita += (Math.max(0, s) - z.velocita) * 0.2;
  }

  // Cammina verso un punto: gira piano, accelera piano, sbanda un po', si scansa.
  cammina(z, tx, tz, vel, dt) {
    const k = z.striscia ? this.k.striscia : this.k.passi[z.passo], dx = tx - z.x, dz = tz - z.z, L = Math.hypot(dx, dz) || 1e-6;
    const s = Math.sin(this.partita.tempo * z.ritmo + z.fase) * k.sbanda * Math.min(1, L / 2.5), c = Math.cos(s), n = Math.sin(s);
    const ax = (dx * c + dz * n) / L + z.scx, az = (dz * c - dx * n) / L + z.scz;
    const manca = angolo(Math.atan2(ax, az) - z.giro), gira = k.gira * dt * (Math.abs(manca) > 1.2 ? 1.5 : 1);
    z.giro = angolo(z.giro + tra(manca, -gira, gira));
    const v = vel * (0.2 + 0.8 * Math.max(0, Math.cos(manca)) ** 2);
    z.v += tra(v - z.v, -3 * k.spinta * dt, k.spinta * dt);
    z.dx = Math.sin(z.giro) * z.v * dt; z.dz = Math.cos(z.giro) * z.v * dt;
  }

  voltati(z, dx, dz, svelto, dt) { const q = svelto * dt; z.giro = angolo(z.giro + tra(angolo(Math.atan2(dx, dz) - z.giro), -q, q)); }

  // ---- folla ----
  // Coppie vicine: chi ha qualcuno davanti gli gira attorno; chi si tocca si spinge, e cede chi è più indietro sulla strada (così nelle porte non si fa tappo).
  scansa() {
    const { attivi, folla } = this, largo = this.k.raggio * 2, lontano = folla.scansa * folla.scansa;
    for (const z of attivi) z.scx = z.scz = 0;
    for (let i = 0; i < attivi.length; i++) for (let j = i + 1; j < attivi.length; j++) {
      const a = attivi[i], b = attivi[j], dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz;
      if (q >= lontano || a.stato === 'scavalca' || b.stato === 'scavalca' || dentro(a) !== dentro(b)) continue;
      const d = Math.sqrt(q), ux = d > 1e-4 ? dx / d : a.lato, uz = d > 1e-4 ? dz / d : 0;
      this.gira(a, b, ux, uz, d); this.gira(b, a, -ux, -uz, d);
      const dentroDi = largo - d; if (dentroDi <= 0) continue;
      const fa = this.fermezza(a), fb = this.fermezza(b), davanti = a.dist < b.dist ? 0.25 : 0.75, wa = davanti * fb / (davanti * fb + (1 - davanti) * fa), p = dentroDi * folla.spinta;
      a.px -= ux * p * wa; a.pz -= uz * p * wa; b.px += ux * p * (1 - wa); b.pz += uz * p * (1 - wa);
    }
  }

  fermezza(z) { return z.stato === 'attacca' ? 6 : z.stato === 'strappa' ? 20 : z.striscia ? 0.6 : 1; } // chi sta colpendo non si lascia spostare

  gira(z, altro, ux, uz, d) {
    const hx = Math.sin(z.giro), hz = Math.cos(z.giro), avanti = hx * ux + hz * uz; if (avanti < 0.25) return;
    const w = (1 - d / this.folla.scansa) * avanti * (altro.v < z.v * 0.6 ? 1.5 : 0.8), destra = -hz * ux + hx * uz; // quanto l'altro sta a destra
    const lato = Math.abs(destra) < 0.18 ? z.lato : destra > 0 ? -1 : 1;
    z.scx += -hz * lato * w; z.scz += hx * lato * w;
  }

  // Segna sulla griglia dove c'è già gente: la strada degli altri ci gira attorno.
  segnaFolla() {
    const { strada, griglia } = this.partita.spazio, { folla } = strada, { attorno } = griglia;
    folla.fill(0);
    for (const z of this.attivi) if (dentro(z)) {
      const c = griglia.cella(z.x, z.z), q = z.v < 0.3 || z.stato === 'attacca' ? 12 : 4; if (c < 0) continue;
      folla[c] = Math.min(40, folla[c] + q); for (let i = 0; i < 8; i++) { const v = c + attorno[i]; folla[v] = Math.min(40, folla[v] + (i < 4 ? q * 0.6 : q * 0.3)); }
    }
  }

  // ---- fuori ----
  // Se il giocatore se n'è andato in un altro reparto, chi è ancora fuori va a cercare un'apertura più vicina a lui.
  aspetta(z, e, dt) {
    if ((z.tPensa -= dt) > 0) return false;
    z.tPensa = 0.5; z.dist = this.partita.spazio.strada.distanza(e.posti[0].dx, e.posti[0].dz) + Math.hypot(z.x - e.x, z.z - e.z);
    z.tLontano = z.dist > this.k.ricolloca.oltre || (z.stato === 'arriva' && z.tStato > this.k.ricolloca.coda) ? z.tLontano + 0.5 : 0;
    return z.tLontano > this.k.ricolloca.per && this.ricolloca(z);
  }

  // Due che arrivano alla stessa apertura e vogliono ognuno il posto dalla parte dell'altro se li scambiano: se no si spingono a vicenda per sempre.
  scambia(z, e) {
    const a = e.posti[z.posto];
    for (const o of this.attivi) {
      if (o === z || o.entrata !== z.entrata || o.stato !== 'arriva' || o.posto < 0) continue;
      const b = e.posti[o.posto], ora = Math.hypot(a.x - z.x, a.z - z.z) + Math.hypot(b.x - o.x, b.z - o.z), poi = Math.hypot(b.x - z.x, b.z - z.z) + Math.hypot(a.x - o.x, a.z - o.z);
      if (poi < ora - 0.1) { [z.posto, o.posto] = [o.posto, z.posto]; a.chi = o.id; b.chi = z.id; return; }
    }
  }

  arriva(z, dt) {
    const e = this.partita.spazio.entrate[z.entrata]; if (this.aspetta(z, e, dt)) return;
    if (z.posto < 0 && Math.hypot(z.x - e.x, z.z - e.z) < 3.2) { // prende il posto libero più vicino
      let d = Infinity; e.posti.forEach((p, i) => { const q = Math.hypot(p.x - z.x, p.z - z.z); if (!p.chi && q < d) { d = q; z.posto = i; } });
      if (z.posto >= 0) e.posti[z.posto].chi = z.id;
    } else if (z.posto >= 0) this.scambia(z, e);
    const p = e.posti[z.posto]; // senza posto aspetta un paio di metri indietro
    let tx = p ? p.x : e.x - e.fx * 2 + e.ux * z.scarto * 1.1, tz = p ? p.z : e.z - e.fz * 2 + e.uz * z.scarto * 1.1; const d = Math.hypot(tx - z.x, tz - z.z);
    if (p && d < 0.4) { // si accosta e si gira verso la stanza
      const q = 1 - Math.exp(-7 * dt); z.dx = (tx - z.x) * q; z.dz = (tz - z.z) * q; z.v *= 0.85; z.tPosto += dt; this.voltati(z, e.fx, e.fz, 5, dt);
      if (d < 0.08 || (d < 0.3 && z.tPosto > 1)) { if (d < 0.08) { z.x = tx; z.z = tz; } z.dx = z.dz = 0; z.v = 0; if (e.assi) this.cambia(z, 'strappa'); else this.entra(z, e); }
      return;
    }
    if (p) { const l = Math.min(0.9, Math.abs((z.x - tx) * e.ux + (z.z - tz) * e.uz) * 1.3); tx -= e.fx * l; tz -= e.fz * l; z.tPosto = 0; } // ci arriva di fronte, girando dietro a chi sta già strappando
    if (!p && d < 0.5) { z.v *= 0.9; this.voltati(z, e.fx, e.fz, 2.5, dt); }
    else this.cammina(z, tx, tz, Math.min(z.passoSuo, 0.5 + d * 2.2), dt);
  }

  strappa(z, dt) {
    const { partita } = this, e = partita.spazio.entrate[z.entrata]; this.voltati(z, e.fx, e.fz, 5, dt);
    if (this.sporgi(z) || this.aspetta(z, e, dt)) return;
    if (!e.assi) return this.entra(z, e);
    z.tAsse += dt;
    if (z.tAsse >= this.k.strappa[z.passo]) { z.tAsse = this.r() * -0.3; e.assi--; partita.eventi.invia('asse_via', { entrata: e.id, resto: e.assi }); if (!e.assi) e.tEntra = Math.max(e.tEntra, 0.25); }
  }

  // Se sei a ridosso della finestra ti colpisce attraverso le assi.
  sporgi(z) {
    const { giocatore: g } = this.partita;
    if (z.tPausa > 0 || !this.partita.bersaglio || Math.hypot(g.x - z.x, g.z - z.z) > this.k.attacco.arriva - 0.05) return false;
    z.torna = 'strappa'; this.comincia(z); return true;
  }

  entra(z, e) {
    if (e.tEntra > 0) return;
    const p = e.posti[z.posto]; z.xa = z.x; z.za = z.z; z.xb = p.dx; z.zb = p.dz;
    e.tEntra = this.k.scavalca * 0.45 / (e.posti.length - 1); this.cambia(z, 'scavalca'); // uno alla volta, a distanza di mezzo scavalco
  }

  scavalca(z, dt) {
    const e = this.partita.spazio.entrate[z.entrata], u = z.tStato / this.k.scavalca, s = morbido((u - 0.06) / 0.86);
    z.x = z.xa + (z.xb - z.xa) * s; z.z = z.za + (z.zb - z.za) * s; z.y = e.davanzale * morbido(u / 0.42) * (1 - morbido((u - 0.6) / 0.32)); this.voltati(z, e.fx, e.fz, 6, dt);
    if (u >= 0.8) this.liberaPosto(z);
    if (u >= 1) { z.y = 0; z.v = 0; z.torna = 'insegue'; z.tPensa = 0; this.cambia(z, 'insegue'); }
  }

  // ---- dentro ----
  insegue(z, dt) {
    const { partita, k } = this, { giocatore: g } = partita, dx = g.x - z.x, dz = g.z - z.z, d = Math.hypot(dx, dz);
    z.tPensa -= dt; if (z.tPensa <= 0) { const t = k.pensa * (0.8 + 0.4 * this.r()); z.tPensa += t; if (!this.pensa(z, d, t)) return; }
    let tx = z.mx, tz = z.mz;
    if (z.attorno) { // il posto davanti a lui è preso: gira attorno al giocatore finché trova un varco
      const a = Math.atan2(-dx, -dz) + z.attorno * 0.75, r = Math.max(k.ferma + 0.55, d * 0.88); tx = g.x + Math.sin(a) * r; tz = g.z + Math.cos(a) * r;
    } else if (z.diretto) { // punta un po' avanti a dove vai e un po' di lato: ognuno a modo suo, così non fanno la fila
      const t = Math.min(k.anticipo * z.occhio, d / (z.passoSuo + 1)), l = z.scarto * tra((d - 1.4) * 0.3, 0, 1.2) / (d || 1);
      tx = g.x + g.vx * t - dz * l; tz = g.z + g.vz * t + dx * l;
    }
    let v = z.passoSuo * (z.tFrena > 0 ? k.frenata.fattore : 1);
    if (d < 1.7 && !z.attorno) v *= tra((d - k.ferma) / (1.7 - k.ferma) + 0.15, d <= k.ferma ? 0 : 0.15, 1);
    this.cammina(z, tx, tz, v, dt);
    if (partita.bersaglio && z.tPausa <= 0 && d < (z.striscia ? k.striscia.portata : k.attacco.inizia) && this.davanti(z, dx, dz, 1) && this.arrivaA(z, g)) { z.torna = 'insegue'; this.comincia(z); }
  }

  davanti(z, dx, dz, cono) { return Math.abs(angolo(Math.atan2(dx, dz) - z.giro)) < cono; }
  arrivaA(z, g) { const y = z.striscia ? 0.5 : 1.25; return this.partita.spazio.vede(z.x, y, z.z, g.x, y, g.z); }

  // Ogni tanto rivede la strada; si accorge se è fermo o se il giocatore se n'è andato lontano. false = è stato spostato altrove.
  pensa(z, d, t) {
    const { spazio, giocatore: g } = this.partita, { strada, griglia } = spazio, k = this.k;
    z.dist = strada.distanza(z.x, z.z); z.diretto = d < 13 && griglia.dritto(z.x, z.z, g.x, g.z);
    z.attorno = z.diretto && d < k.accerchia ? this.varco(z, g, d) : 0;
    if (z.diretto) z.dist = Math.min(z.dist, d);
    else if (strada.verso(z.x, z.z, this.meta)) { // il punto più avanti che vede, spostato di lato quanto c'è spazio
      const { x, z: y, largo } = this.meta, ex = x - z.x, ez = y - z.z, L = Math.hypot(ex, ez), l = L > 1 ? z.scarto * Math.max(0, Math.min(0.9, largo - k.raggio - 0.08)) / L : 0;
      z.mx = x - ez * l; z.mz = y + ex * l;
    } else { z.mx = g.x; z.mz = g.z; }
    // fermo = in tutto questo tempo non si è spostato di mezzo metro, e non perché sta in coda dietro ad altri
    if (Math.hypot(z.x - z.rx, z.z - z.rz) > 0.5 || d < 1.6 || z.attorno || z.scx || z.scz) { z.rx = z.x; z.rz = z.z; z.tFermo = 0; } else z.tFermo += t;
    if (z.tFermo > k.ricolloca.fermo) { z.tFermo = 0; z.lato = -z.lato; z.scarto = -z.scarto; z.sblocchi++; this.sblocchi++; } // prova dall'altra parte; se non basta rinasce altrove appena non lo vedi
    z.tLontano = z.dist > k.ricolloca.oltre || z.sblocchi > 2 ? z.tLontano + t : 0;
    return !(z.tLontano > k.ricolloca.per && this.ricolloca(z));
  }

  // Tra lui e il giocatore c'è già qualcuno? 0 = via libera, se no da che parte girare: dove c'è meno gente e non c'è un muro.
  varco(z, g, d) {
    const qui = Math.atan2(z.x - g.x, z.z - g.z); let chiuso = false, piu = 0, meno = 0;
    for (const o of this.attivi) {
      if (o === z || !dentro(o)) continue;
      const x = o.x - g.x, y = o.z - g.z, q = Math.hypot(x, y); if (q > Math.min(d, 2.2)) continue;
      const a = angolo(Math.atan2(x, y) - qui); if (Math.abs(a) < 0.5 && q < d - 0.12) chiuso = true;
      if (a > 0 && a < 2.4) piu++; else if (a < 0 && a > -2.4) meno++;
    }
    if (!chiuso) return 0;
    const { griglia } = this.partita.spazio, r = this.k.ferma + 0.55, libero = s => griglia.margine[griglia.cella(g.x + Math.sin(qui + s) * r, g.z + Math.cos(qui + s) * r)] >= this.k.raggio;
    if (piu !== meno && Math.abs(piu - meno) > 1) z.lato = piu < meno ? 1 : -1;
    if (!libero(z.lato * 0.75)) z.lato = -z.lato;
    return libero(z.lato * 0.75) ? z.lato : 0;
  }

  // Toglie di mezzo uno zombie che non si vede e lo fa rinascere vicino al giocatore.
  ricolloca(z) {
    const { spazio, giocatore: g, ondate } = this.partita;
    if (spazio.vede(g.x, g.occhi, g.z, z.x, 1.4, z.z)) return false;
    this.liberaPosto(z); this.cambia(z, 'via'); this.zombie.splice(this.zombie.indexOf(z), 1); ondate.daNascere++; this.ricollocati++;
    return true;
  }

  // ---- attacco ----
  comincia(z) { z.sferrato = false; this.cambia(z, 'attacca'); }

  attacca(z, dt) {
    const { partita, k } = this, { giocatore: g } = partita, a = k.attacco, dx = g.x - z.x, dz = g.z - z.z, d = Math.hypot(dx, dz), libero = z.torna === 'insegue';
    if (z.tStato < a.colpo + 0.1) this.voltati(z, dx, dz, k.passi[z.passo].gira, dt);
    if (libero) { // mentre alza il braccio continua a venirti addosso
      const v = z.tStato < a.colpo + 0.1 && d > k.ferma ? Math.max(0.6, z.passoSuo * a.avanza) : 0;
      z.v += tra(v - z.v, -12 * dt, 6 * dt); z.dx = Math.sin(z.giro) * z.v * dt; z.dz = Math.cos(z.giro) * z.v * dt;
    }
    if (!z.sferrato && z.tStato >= a.colpo) {
      z.sferrato = true; partita.eventi.invia('zombie_colpo', { id: z.id });
      if (d < a.arriva && this.davanti(z, dx, dz, a.cono) && this.arrivaA(z, g)) partita.ferisci(a.danno * partita.config.ondate.forza(partita.ondata) * (z.striscia ? k.striscia.danno : 1), [z.x, z.z]);
    }
    if (z.tStato >= a.durata) { z.tPausa = mescola(a.pausa, this.r()) + (libero ? 0 : 0.6); this.cambia(z, z.torna); z.tPensa = 0; }
  }

  barcolla(z, dt) {
    const q = Math.exp(-6 * dt); z.dx = z.bx * dt; z.dz = z.bz * dt; z.bx *= q; z.bz *= q; z.v = 0;
    if (z.tStato >= z.durata) { z.tPensa = 0; this.cambia(z, z.torna); }
  }

  // ---- colpi presi ----
  reagisce(z, { zona, danno, forza, d }) {
    const k = this.k, b = k.barcolla; z.tFrena = k.frenata.per;
    if (zona === 'gamba') z.gambe += danno;
    const cede = !z.provato && z.gambe > k.striscia.soglia * z.vitaMax && dentro(z); if (cede) z.provato = true;
    const cade = cede && this.r() < k.striscia.quota;
    if (cade) { z.striscia = true; z.passoSuo = mescola(k.striscia.vel, this.r()); }
    const forte = (danno >= b.quota * z.vitaMax || forza >= b.forza) && z.tBarcolla >= b.ogni && z.stato !== 'scavalca';
    if (!cade && !forte) return;
    if (z.stato !== 'barcolla' && z.stato !== 'attacca') z.torna = z.stato; // dopo riprende da dov'era
    z.tBarcolla = 0; z.durata = cade ? 1.1 : mescola(b.durata, this.r()); const L = Math.hypot(d[0], d[2]) || 1, s = z.torna === 'insegue' ? b.spinta * Math.min(3, 0.6 + forza * 0.35) : 0;
    z.bx = d[0] / L * s; z.bz = d[2] / L * s; this.cambia(z, 'barcolla');
  }

  muore(z) { this.liberaPosto(z); z.v = 0; z.velocita = 0; z.vita = 0; this.cambia(z, 'cade'); }

  // ---- contro il giocatore ----
  // Il giocatore non attraversa i corpi: si spinge un po' lui e un po' lo zombie. `e`: posizione del giocatore dopo i muri.
  respinge(g, e) {
    const { raggio } = g.k; let px = 0, pz = 0;
    for (const z of this.zombie) {
      if (!dentro(z) && !(z.stato === 'scavalca' && z.tStato > this.k.scavalca * 0.6)) continue;
      const r = raggio + (z.striscia ? 0.12 : this.k.raggio), dx = e.x - z.x, dz = e.z - z.z, q = dx * dx + dz * dz; if (q >= r * r) continue;
      const d = Math.sqrt(q), ux = d > 1e-4 ? dx / d : z.lato, uz = d > 1e-4 ? dz / d : 0, p = r - d, peso = g.vx * ux + g.vz * uz < -0.3 ? g.k.peso : 0.12; // chi sta fermo non si fa spostare
      px += ux * p * peso; pz += uz * p * peso; z.px -= ux * p * (1 - peso); z.pz -= uz * p * (1 - peso);
    }
    if (px || pz) { this.partita.spazio.muovi(e.x, e.z, raggio, px, pz, null, e); e.toccato = true; }
  }
}
