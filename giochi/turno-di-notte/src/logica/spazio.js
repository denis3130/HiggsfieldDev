// Lo spazio della partita: muri, arredi, porte e aperture come scatole. Serve per camminare, per i proiettili e per trovare la strada.
import { CONFIG } from './config.js';
import { caso } from './caso.js';
import { Griglia, Campo } from './campo.js';
import { PEDANA } from '../mondo/quota.js';

const GRADI = Math.PI / 180, PELLE = 1e-4, GRADINO = 0.25, TESTA = 1.7, BORDO = 10;
const stringe = (v, m) => (v < -m ? -m : v > m ? m : v);

// Una scatola appoggiata nel mondo, girata attorno alla verticale (giro come rotation.y di three.js). hx, hz: mezze misure.
export class Solido {
  constructor(id, tipo, x, z, giro, hx, hz, y0, y1, materiale) {
    this.id = id; this.tipo = tipo; this.x = x; this.z = z; this.c = Math.cos(giro); this.s = Math.sin(giro);
    this.hx = hx; this.hz = hz; this.y0 = y0; this.y1 = y1; this.materiale = materiale;
    this.attivo = true;                                 // una porta aperta non c'è più
    this.cammino = y1 > GRADINO && y0 < TESTA;          // ferma chi cammina
    this.colpi = true;                                  // ferma i proiettili
    this.muro = null;                                   // per i muri: { asse, prima, dopo } (le stanze sulle due facce)
    this.visto = 0;
  }

  sposta(x, z, giro) { this.x = x; this.z = z; this.c = Math.cos(giro); this.s = Math.sin(giro); }

  // Distanza in pianta da un punto (0 = dentro).
  distanza(x, z) {
    const ax = x - this.x, az = z - this.z, lx = Math.abs(ax * this.c - az * this.s) - this.hx, lz = Math.abs(ax * this.s + az * this.c) - this.hz;
    return Math.hypot(Math.max(0, lx), Math.max(0, lz));
  }
}

// Le assi inchiodate su un'apertura, viste stando dentro: u = spostamento lungo il muro dal centro, y = altezza, giro = inclinazione,
// lunga e alta = mezze misure. L'asse numero i c'è finché ne restano più di i. Chi le disegna usa queste, così colpi e legno coincidono.
export function assiDi(apertura, { alta, sborda } = CONFIG.assi) {
  const r = caso(`assi ${apertura.id}`), n = apertura.assi, posti = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [posti[i], posti[j]] = [posti[j], posti[i]]; }
  return posti.map(k => ({ u: (r() - 0.5) * 0.14, y: apertura.d + apertura.h * (k + 0.5) / n, giro: (r() - 0.5) * 0.22, lunga: apertura.l / 2 + sborda, alta: alta / 2 }));
}

export class Spazio {
  constructor(mappa, arredi = {}, config = CONFIG) {
    Object.assign(this, { config, stanze: mappa.stanze, solidi: [], mobili: [], porte: {}, entrate: {} }); // mobili: solidi che si spostano (la barella); fermano chi cammina, non i proiettili
    for (const m of mappa.muri) this.muro(m);
    for (const s of mappa.stanze) if (!s.aperto) this.aggiungi(new Solido(`soffitto_${s.id}`, 'soffitto', (s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, 0, (s.x1 - s.x0) / 2, (s.z1 - s.z0) / 2, s.h, s.h + 0.3, config.superfici[s.id].soffitto));
    for (const a of mappa.aperture) this.apertura(a, mappa.muri.find(m => m.di === a.id)?.s ?? 0.2);
    for (const a of mappa.arredi ?? []) this.arredo(a, arredi[a.modello]);
    this.settori(); this.giro = 0;
    this.griglia = new Griglia(this);
    this.strada = new Campo(this.griglia, config.campo.guarda);
    this.meta = { x: 0, z: 0, largo: 0 };
  }

  // ---- costruzione ----
  aggiungi(s) { this.solidi.push(s); return s; }

  muro({ asse, q, s, a, b, y0, y1, prima, dopo, di, finto }) {
    const m = (a + b) / 2, l = (b - a) / 2;
    const o = this.aggiungi(asse === 'x' ? new Solido(di ?? 'muro', 'muro', m, q, 0, l, s / 2, y0, y1, 'intonaco') : new Solido(di ?? 'muro', 'muro', q, m, 0, s / 2, l, y0, y1, 'intonaco'));
    o.muro = { asse, prima, dopo }; if (finto) o.colpi = false; // ferma solo chi cammina: il confine del piazzale, i vetri dell'ingresso
  }

  apertura(a, spessore) {
    const x = a.asse === 'x', mezza = (p) => (x ? [a.l / 2, p] : [p, a.l / 2]);
    if (a.tipo === 'porta') {
      this.porte[a.id] = this.aggiungi(new Solido(a.id, 'porta', a.x, a.z, 0, ...mezza(this.config.porte.spessore / 2), 0, a.h, a.stile === 'metallo' ? 'metallo' : 'legno'));
    } else if (a.tipo === 'finestra') {
      this.aggiungi(new Solido(a.id, 'vetro', a.x, a.z, 0, ...mezza(0.01), a.d, a.d + a.h, 'vetro'));
    } else if (a.tipo === 'entrata') {
      const [fx, fz] = a.dentro;
      this.aggiungi(new Solido(a.id, 'entrata', a.x, a.z, 0, ...mezza(spessore / 2), 0, a.d + a.h, 'legno')).colpi = false; // ferma chi cammina, non i proiettili: quelli li fermano (in parte) le assi
      const piano = spessore / 2 + this.config.assi.spessa / 2;
      // fx, fz: verso dentro; ux, uz: lungo il muro, a destra di chi da dentro guarda fuori
      this.entrate[a.id] = { id: a.id, stanza: a.stanza, x: a.x, z: a.z, l: a.l, h: a.h, davanzale: a.d, spessore, fx, fz, ux: fz, uz: -fx, px: a.x + fx * piano, pz: a.z + fz * piano, assi: a.assi, vetri: a.stile !== 'grata', tavole: assiDi(a, this.config.assi) };
    }
  }

  // Un mobile. Quelli rovesciati portano i loro `solidi`, già alla quota giusta; vuoti = non si urta.
  arredo({ id, modello, x, y = 0, z, giro = 0, scala = 1, solidi }, dati) {
    const suoi = solidi ?? dati?.solidi; if (!suoi) return;
    if (solidi) { y = 0; scala = 1; }
    const g = giro * GRADI, c = Math.cos(g), s = Math.sin(g), [sx, sy, sz] = Array.isArray(scala) ? scala : [scala, scala, scala], suono = dati?.suono ?? 'metallo';
    for (const [x0, y0, z0, x1, y1, z1] of suoi) {
      const lx = (x0 + x1) / 2 * sx, lz = (z0 + z1) / 2 * sz;
      this.aggiungi(new Solido(id ?? modello, 'arredo', x + lx * c + lz * s, z - lx * s + lz * c, g, Math.abs(x1 - x0) / 2 * sx, Math.abs(z1 - z0) / 2 * sz, y + Math.min(y0, y1) * sy, y + Math.max(y0, y1) * sy, suono));
    }
  }

  // Quadrati di un metro con l'elenco dei solidi che li toccano: per non guardarli tutti ogni volta.
  settori() {
    this.x0 = Math.floor(Math.min(...this.stanze.map(s => s.x0))) - BORDO; this.z0 = Math.floor(Math.min(...this.stanze.map(s => s.z0))) - BORDO;
    this.nx = Math.ceil(Math.max(...this.stanze.map(s => s.x1))) + BORDO - this.x0; this.nz = Math.ceil(Math.max(...this.stanze.map(s => s.z1))) + BORDO - this.z0;
    this.quadri = Array.from({ length: this.nx * this.nz }, () => []);
    for (const s of this.solidi) {
      const ex = Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz, ez = Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz;
      const i0 = Math.max(0, Math.floor(s.x - ex - this.x0)), i1 = Math.min(this.nx - 1, Math.floor(s.x + ex - this.x0)), j0 = Math.max(0, Math.floor(s.z - ez - this.z0)), j1 = Math.min(this.nz - 1, Math.floor(s.z + ez - this.z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.quadri[j * this.nx + i].push(s);
    }
  }

  // ---- camminare ----
  // Sposta un cerchio di (dx, dz) scivolando lungo quello che incontra: il cerchio non entra mai nei solidi. Con `zombie` le aperture senza assi
  // sono libere. Scrive in `esito` (chi chiama spesso passa il suo) e lo ritorna.
  muovi(x, z, raggio, dx, dz, opzioni, esito = { x: 0, z: 0, toccato: false }) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (raggio * 0.5))), zombie = !!opzioni?.zombie;
    esito.x = x; esito.z = z; esito.toccato = false;
    for (let i = 0; i < n; i++) {
      const px = esito.x, pz = esito.z;
      esito.x += dx / n; esito.z += dz / n;
      if (!this.libera(raggio, zombie, esito, opzioni?.senza)) { esito.x = px; esito.z = pz; } // incastrato tra due spigoli: resta dov'era
    }
    return esito;
  }

  // Tira fuori dai solidi il cerchio in `p`: ogni volta dalla compenetrazione più profonda, così sugli spigoli scivola invece di impuntarsi.
  libera(raggio, zombie, p, senza = null) {
    for (let giro = 0; giro < 9; giro++) {
      let fondo = 1e-7, nx = 0, nz = 0; const visto = ++this.giro;
      const i0 = Math.max(0, Math.floor(p.x - raggio - this.x0)), i1 = Math.min(this.nx - 1, Math.floor(p.x + raggio - this.x0)), j0 = Math.max(0, Math.floor(p.z - raggio - this.z0)), j1 = Math.min(this.nz - 1, Math.floor(p.z + raggio - this.z0));
      for (let j = j0; j <= j1 + (this.mobili.length ? 1 : 0); j++) for (let i = i0; i <= (j > j1 ? i0 : i1); i++) {
        const q = j > j1 ? this.mobili : this.quadri[j * this.nx + i];
        for (let k = 0; k < q.length; k++) {
          const s = q[k]; if (s.visto === visto || s === senza) continue; s.visto = visto;
          if (!s.attivo || !s.cammino || (zombie && s.tipo === 'entrata' && this.entrate[s.id].assi === 0)) continue;
          const ax = p.x - s.x, az = p.z - s.z, lx = ax * s.c - az * s.s, lz = ax * s.s + az * s.c;
          let ex = lx - stringe(lx, s.hx), ez = lz - stringe(lz, s.hz), dentro; const d2 = ex * ex + ez * ez;
          if (d2 >= raggio * raggio) continue;
          if (d2 > 1e-12) { const d = Math.sqrt(d2); ex /= d; ez /= d; dentro = raggio - d; }
          else { // il centro è dentro la scatola: esce dalla faccia più vicina
            const fx = s.hx - Math.abs(lx), fz = s.hz - Math.abs(lz);
            if (fx < fz) { ex = lx < 0 ? -1 : 1; ez = 0; dentro = fx + raggio; } else { ex = 0; ez = lz < 0 ? -1 : 1; dentro = fz + raggio; }
          }
          if (dentro > fondo) { fondo = dentro; nx = ex * s.c + ez * s.s; nz = ez * s.c - ex * s.s; }
        }
      }
      if (nx === 0 && nz === 0) return true;
      p.x += nx * (fondo + PELLE); p.z += nz * (fondo + PELLE); p.toccato = true;
    }
    return false;
  }

  // Tira fuori una sfera da muri, arredi e pavimento (per i corpi che cadono, i bossoli…). null se non tocca niente.
  sfera(x, y, z, r) {
    let tocca = false;
    if (y < r) { y = r; tocca = true; }
    for (let giro = 0; giro < 4; giro++) {
      let fondo = 1e-6, nx = 0, ny = 0, nz = 0; const visto = ++this.giro;
      const i0 = Math.max(0, Math.floor(x - r - this.x0)), i1 = Math.min(this.nx - 1, Math.floor(x + r - this.x0)), j0 = Math.max(0, Math.floor(z - r - this.z0)), j1 = Math.min(this.nz - 1, Math.floor(z + r - this.z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const s of this.quadri[j * this.nx + i]) {
        if (s.visto === visto || !s.attivo || !s.colpi) continue; s.visto = visto;
        const ax = x - s.x, az = z - s.z, lx = ax * s.c - az * s.s, lz = ax * s.s + az * s.c, hy = (s.y1 - s.y0) / 2, ly = y - s.y0 - hy;
        let ex = lx - stringe(lx, s.hx), ey = ly - stringe(ly, hy), ez = lz - stringe(lz, s.hz), p; const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= r * r) continue;
        if (d2 > 1e-12) { const d = Math.sqrt(d2); ex /= d; ey /= d; ez /= d; p = r - d; }
        else {
          const fx = s.hx - Math.abs(lx), fy = hy - Math.abs(ly), fz = s.hz - Math.abs(lz), f = Math.min(fx, fy, fz);
          ex = ey = ez = 0; p = f + r; if (f === fx) ex = lx < 0 ? -1 : 1; else if (f === fz) ez = lz < 0 ? -1 : 1; else ey = ly < 0 ? -1 : 1;
        }
        if (p > fondo) { fondo = p; nx = ex * s.c + ez * s.s; ny = ey; nz = ez * s.c - ex * s.s; }
      }
      if (nx === 0 && ny === 0 && nz === 0) break;
      x += nx * fondo; y += ny * fondo; z += nz * fondo; tocca = true;
    }
    return tocca ? { x, y, z } : null;
  }

  // ---- proiettili e sguardi ----
  // Il primo ostacolo lungo una direzione (di lunghezza 1). `passa` > 0: è un'asse, il proiettile prosegue con quella quota di danno.
  raggio(ox, oy, oz, dx, dy, dz, max = 100, { assi = true } = {}) {
    let t = max, chi = null, asse = 0, segno = 0;
    if (dy < -1e-9) for (const y of [0, PEDANA.giu]) { const k = (y - oy) / dy; if (k >= 0 && k < t && (oz + dz * k > PEDANA.z) === y < 0) { t = k; chi = 'pavimento'; } } // nel piazzale il suolo è più giù
    const visto = ++this.giro, su = Math.sign(dx), giu = Math.sign(dz), px = dx ? 1 / Math.abs(dx) : Infinity, pz = dz ? 1 / Math.abs(dz) : Infinity;
    let i = Math.floor(ox - this.x0), j = Math.floor(oz - this.z0);
    let tx = dx ? (dx > 0 ? this.x0 + i + 1 - ox : ox - this.x0 - i) * px : Infinity, tz = dz ? (dz > 0 ? this.z0 + j + 1 - oz : oz - this.z0 - j) * pz : Infinity, da = 0;
    while (i >= 0 && j >= 0 && i < this.nx && j < this.nz && da <= t) { // un settore dopo l'altro
      const q = this.quadri[j * this.nx + i];
      for (let k = 0; k < q.length; k++) {
        const s = q[k]; if (s.visto === visto) continue; s.visto = visto;
        if (!s.attivo || !s.colpi) continue;
        const ax = ox - s.x, az = oz - s.z, lx = ax * s.c - az * s.s, lz = ax * s.s + az * s.c, vx = dx * s.c - dz * s.s, vz = dx * s.s + dz * s.c;
        let entra = -Infinity, esce = Infinity, a = 0, g = 0;
        // una coppia di facce per volta: x, y, z della scatola
        if (vx) { const u = (-Math.sign(vx) * s.hx - lx) / vx, w = (Math.sign(vx) * s.hx - lx) / vx; if (u > entra) { entra = u; a = 0; g = -Math.sign(vx); } if (w < esce) esce = w; } else if (Math.abs(lx) > s.hx) continue;
        if (dy) { const u = ((dy > 0 ? s.y0 : s.y1) - oy) / dy, w = ((dy > 0 ? s.y1 : s.y0) - oy) / dy; if (u > entra) { entra = u; a = 1; g = -Math.sign(dy); } if (w < esce) esce = w; } else if (oy < s.y0 || oy > s.y1) continue;
        if (vz) { const u = (-Math.sign(vz) * s.hz - lz) / vz, w = (Math.sign(vz) * s.hz - lz) / vz; if (u > entra) { entra = u; a = 2; g = -Math.sign(vz); } if (w < esce) esce = w; } else if (Math.abs(lz) > s.hz) continue;
        if (entra <= esce && entra >= 0 && entra < t) { t = entra; chi = s; asse = a; segno = g; }
      }
      if (tx < tz) { da = tx; tx += px; i += su; } else { da = tz; tz += pz; j += giu; }
      if (da === Infinity) break;
    }
    let legno = null;
    if (assi) for (const id in this.entrate) {
      const e = this.entrate[id], v = dx * e.fx + dz * e.fz; if (!e.assi || Math.abs(v) < 1e-6) continue;
      const k = ((e.px - ox) * e.fx + (e.pz - oz) * e.fz) / v; if (k < 0 || k >= t) continue;
      const u = (ox + dx * k - e.px) * e.ux + (oz + dz * k - e.pz) * e.uz, y = oy + dy * k;
      for (let n = 0; n < e.assi; n++) {
        const a = e.tavole[n], c = Math.cos(a.giro), s = Math.sin(a.giro), du = u - a.u, dv = y - a.y;
        if (Math.abs(du * c + dv * s) <= a.lunga && Math.abs(dv * c - du * s) <= a.alta) { t = k; legno = e; segno = v > 0 ? -1 : 1; break; }
      }
    }
    if (legno) return { t, n: [legno.fx * segno, 0, legno.fz * segno], materiale: 'legno', id: legno.id, passa: this.config.assi.passa };
    if (!chi) return null;
    if (chi === 'pavimento') return { t, n: [0, 1, 0], materiale: this.superficie(ox + dx * t, oz + dz * t).pavimento, id: 'pavimento', passa: 0 };
    const n = asse === 1 ? [0, segno, 0] : asse === 0 ? [chi.c * segno, 0, -chi.s * segno] : [chi.s * segno, 0, chi.c * segno];
    return { t, n, materiale: this.materialeDi(chi, asse, segno, oy + dy * t), id: chi.id, passa: 0 };
  }

  // Che cosa si colpisce su un muro dipende dalla stanza che dà su quella faccia.
  materialeDi(s, asse, segno, y) {
    if (!s.muro || asse === 1 || (s.muro.asse === 'x') !== (asse === 2)) return s.materiale;
    const m = this.config.superfici[(segno < 0 ? s.muro.prima : s.muro.dopo) ?? 'fuori'];
    return m.zoccolo && y < m.zoccolo ? 'piastrella' : m.muro;
  }

  // Si vedono due punti? (le assi non contano: tra una e l'altra si vede)
  vede(xa, ya, za, xb, yb, zb) {
    const dx = xb - xa, dy = yb - ya, dz = zb - za, L = Math.hypot(dx, dy, dz);
    return L < 1e-6 || !this.raggio(xa, ya, za, dx / L, dy / L, dz / L, L, { assi: false });
  }

  // ---- stanze, porte, assi ----
  stanza(x, z) {
    for (const s of this.stanze) if (x >= s.x0 && x < s.x1 && z >= s.z0 && z < s.z1) return s.id;
    return null;
  }

  superficie(x, z) { return this.config.superfici[this.stanza(x, z) ?? 'fuori']; }

  // Che rumore fa un passo: sotto le finestre rotte ci sono i vetri.
  passoSu(x, z) {
    for (const id in this.entrate) {
      const e = this.entrate[id], dx = x - e.x, dz = z - e.z, avanti = dx * e.fx + dz * e.fz;
      if (e.vetri && avanti > 0 && avanti < e.spessore / 2 + this.config.vetriRotti && Math.abs(dx * e.ux + dz * e.uz) < e.l / 2 + 0.3) return 'vetro';
    }
    return this.superficie(x, z).passo;
  }

  porta(id, aperta) {
    const p = this.porte[id]; if (!p || p.attivo === !aperta) return;
    p.attivo = !aperta; this.griglia.rifai(p.x - p.hx - 1.3, p.z - p.hz - 1.3, p.x + p.hx + 1.3, p.z + p.hz + 1.3);
  }

  // ---- strada verso il giocatore ----
  // Porta avanti il campo di flusso verso (x, z): un pezzo per volta, `perPasso` caselle. `tutto` lo finisce subito.
  campo(x, z, tutto = false) { return this.campoDa([[x, z, 0]], tutto); }
  campoDa(arrivi, tutto = false) {
    const s = this.strada;
    if (tutto) { s.iniziaDa(arrivi); s.avanza(); return true; }
    if (!s.aperto) s.iniziaDa(arrivi);
    return s.avanza(this.config.campo.perPasso);
  }

  // Da che parte andare da (x, z) per arrivare al giocatore: [dx, dz] di lunghezza 1, o [0, 0].
  direzione(x, z) {
    if (!this.strada.verso(x, z, this.meta)) return [0, 0];
    const dx = this.meta.x - x, dz = this.meta.z - z, L = Math.hypot(dx, dz);
    return L < 1e-6 ? [0, 0] : [dx / L, dz / L];
  }
}
