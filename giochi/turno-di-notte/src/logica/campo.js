// Dove si può camminare e per dove si passa: griglia di quadratini da 25 cm e campo di flusso (distanza di cammino da un punto).

const LONTANO = 1 << 29, SECCHI = 512, MASCHERA = SECCHI - 1, MARGINE = 1.2, PROVE = 5;
// Le otto caselle attorno: est, ovest, sud, nord, poi le diagonali; per ogni diagonale le due caselle dritte che devono essere aperte (non si tagliano gli spigoli).
const LATO_A = [0, 0, 0, 0, 0, 1, 0, 1], LATO_B = [0, 0, 0, 0, 2, 2, 3, 3];

export class Griglia {
  constructor({ solidi, stanze, config }) {
    const { cella, comodo } = config.campo; // ci deve passare anche il giocatore: dove non arriva lui non serve che arrivino loro
    Object.assign(this, { solidi, stanze, comodo, lato: cella, raggio: Math.max(config.zombie.raggio, config.giocatore.raggio), versione: 0 }); // versione: cambia quando si apre una porta
    this.x0 = Math.min(...stanze.map(s => s.x0)) - 2 * cella; this.z0 = Math.min(...stanze.map(s => s.z0)) - 2 * cella;
    this.nx = Math.ceil((Math.max(...stanze.map(s => s.x1)) - this.x0) / cella) + 2; this.nz = Math.ceil((Math.max(...stanze.map(s => s.z1)) - this.z0) / cella) + 2;
    this.n = this.nx * this.nz;
    this.attorno = [1, -1, this.nx, -this.nx, this.nx + 1, this.nx - 1, 1 - this.nx, -this.nx - 1];
    this.margine = new Float32Array(this.n);   // metri fino all'ostacolo più vicino, al massimo MARGINE
    this.costo = new Uint8Array(this.n);       // 0 = chiuso, 2 = comodo, di più vicino ai muri e nelle strettoie
    this.px = new Float32Array(this.n); this.pz = new Float32Array(this.n); // il punto della casella dove si sta più larghi
    this.rifai(-Infinity, -Infinity, Infinity, Infinity);
  }

  cx(c) { return this.px[c]; }
  cz(c) { return this.pz[c]; }
  cella(x, z) {
    const i = Math.floor((x - this.x0) / this.lato), j = Math.floor((z - this.z0) / this.lato);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i;
  }

  // Ricalcola i margini in un rettangolo (tutto all'inizio, poi solo attorno alle porte che si aprono).
  rifai(xa, za, xb, zb) {
    const { nx, nz, lato, x0, z0, margine, costo, px, pz, raggio } = this, limita = (v, n) => Math.min(n - 2, Math.max(1, Math.floor(v)));
    const i0 = limita((xa - x0) / lato, nx), i1 = limita((xb - x0) / lato, nx), j0 = limita((za - z0) / lato, nz), j1 = limita((zb - z0) / lato, nz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + 0.5) * lato, z = z0 + (j + 0.5) * lato;
      const c = j * nx + i; px[c] = x; pz[c] = z; margine[c] = this.stanze.some(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) ? MARGINE : 0;
    }
    const vicini = new Map(), dubbia = raggio + lato * 0.75; // le caselle dove il centro non basta a decidere, con gli ostacoli attorno
    for (const s of this.solidi) {
      if (!s.attivo || !s.cammino) continue;
      const ex = Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz + MARGINE, ez = Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz + MARGINE;
      const a0 = Math.max(i0, Math.floor((s.x - ex - x0) / lato)), a1 = Math.min(i1, Math.floor((s.x + ex - x0) / lato));
      const b0 = Math.max(j0, Math.floor((s.z - ez - z0) / lato)), b1 = Math.min(j1, Math.floor((s.z + ez - z0) / lato));
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
        const c = j * nx + i, d = s.distanza(x0 + (i + 0.5) * lato, z0 + (j + 0.5) * lato);
        if (d < margine[c]) margine[c] = d;
        if (d < dubbia) { const v = vicini.get(c); if (v) v.push(s); else vicini.set(c, [s]); }
      }
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * nx + i, m = margine[c];
      costo[c] = m >= raggio ? (m < this.comodo ? 3 : 2) : m > raggio - lato * 0.71 && this.spazioIn(c, vicini.get(c) ?? []) ? 14 : 0;
    }
    this.versione++;
  }

  // Una strettoia: cerca nella casella il punto dove un corpo ci sta davvero. false = non ci passa nessuno.
  spazioIn(c, ostacoli) {
    const { px, pz, lato } = this, x = px[c], z = pz[c]; let largo = 0;
    for (let k = 0; k < PROVE * PROVE; k++) {
      const qx = x + ((k % PROVE + 0.5) / PROVE - 0.5) * lato, qz = z + ((Math.floor(k / PROVE) + 0.5) / PROVE - 0.5) * lato; let d = MARGINE;
      for (const s of ostacoli) { const v = s.distanza(qx, qz); if (v < d && (d = v) <= largo) break; }
      if (d > largo) { largo = d; px[c] = qx; pz[c] = qz; }
    }
    return largo > this.raggio - 0.01;
  }

  // La casella aperta più vicina a un punto (entro mezzo metro), o -1.
  aperta(x, z) {
    const c = this.cella(x, z);
    if (c < 0 || this.costo[c]) return c;
    let meglio = -1, d = 1;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const v = c + j * this.nx + i;
      if (v < 0 || v >= this.n || !this.costo[v]) continue;
      const q = Math.hypot(this.cx(v) - x, this.cz(v) - z); if (q < d) { d = q; meglio = v; }
    }
    return meglio;
  }

  // Il punto più vicino a (x, z) con almeno `margine` attorno, entro `max` metri; null se non c'è.
  libera(x, z, margine, max) {
    const qui = this.cella(x, z); if (qui >= 0 && this.margine[qui] >= margine) return { x, z };
    const n = Math.ceil(max / this.lato), i0 = Math.floor((x - this.x0) / this.lato), j0 = Math.floor((z - this.z0) / this.lato); let meglio = null, d = max;
    for (let j = Math.max(0, j0 - n); j <= Math.min(this.nz - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(this.nx - 1, i0 + n); i++) {
      const c = j * this.nx + i; if (this.margine[c] < margine) continue;
      const q = Math.hypot(this.cx(c) - x, this.cz(c) - z); if (q < d) { d = q; meglio = { x: this.cx(c), z: this.cz(c) }; }
    }
    return meglio;
  }

  // Si può andare dritti da un punto all'altro con le spalle larghe `raggio`? Vicino ai due capi ci si accontenta di una strettoia.
  dritto(xa, za, xb, zb) {
    const L = Math.hypot(xb - xa, zb - za), n = Math.ceil(L / (this.lato * 0.5));
    for (let i = 1; i < n; i++) {
      const t = i / n, c = this.cella(xa + (xb - xa) * t, za + (zb - za) * t);
      if (c < 0 || this.margine[c] < (t * L < 0.3 || (1 - t) * L < 0.3 ? 0.12 : this.raggio)) return false;
    }
    return true;
  }
}

// Distanza di cammino di ogni casella da un punto d'arrivo (Dijkstra a secchi). Si calcola a pezzi: finché il nuovo campo non è finito si usa il vecchio.
export class Campo {
  constructor(griglia, guarda = 26) {
    const n = griglia.n, interi = () => new Int32Array(n);
    Object.assign(this, { griglia, guarda, dist: interi().fill(LONTANO), nuovo: interi().fill(LONTANO), succ: interi(), prec: interi(), secchi: new Int32Array(SECCHI).fill(-1) });
    this.folla = new Uint8Array(n);            // costo in più dove sta già qualcuno: chi arriva dopo gira attorno
    this.k = 0; this.restano = 0; this.aperto = false;
  }

  // Comincia un campo nuovo verso (x, z), o verso il più vicino di tanti arrivi: [[x, z, svantaggio in metri], …].
  inizia(x, z) { this.iniziaDa([[x, z, 0]]); }
  iniziaDa(arrivi) {
    const g = this.griglia, { nuovo } = this; nuovo.fill(LONTANO); this.secchi.fill(-1); this.k = 0; this.restano = 0; this.aperto = true;
    for (const [x, z, piu = 0] of arrivi) { const c = g.aperta(x, z), d = Math.min(SECCHI - 130, Math.round(piu * 10 / g.lato)); if (c >= 0 && d < nuovo[c]) this.metti(c, d); }
  }

  metti(v, d) {
    const { nuovo, succ, prec, secchi } = this, vecchia = nuovo[v];
    if (vecchia < LONTANO) { // era già in coda più lontana: si sposta
      const p = prec[v], s = succ[v];
      if (p >= 0) succ[p] = s; else secchi[vecchia & MASCHERA] = s;
      if (s >= 0) prec[s] = p;
    } else this.restano++;
    const b = d & MASCHERA, s = secchi[b];
    nuovo[v] = d; succ[v] = s; prec[v] = -1; secchi[b] = v; if (s >= 0) prec[s] = v;
  }

  // Lavora al massimo `quante` caselle. Ritorna true quando il campo nuovo è finito ed è in uso.
  avanza(quante = Infinity) {
    if (!this.aperto) return false;
    const { attorno, costo } = this.griglia, { nuovo, succ, prec, secchi, folla } = this;
    while (this.restano > 0 && quante-- > 0) {
      while (secchi[this.k] < 0) this.k = (this.k + 1) & MASCHERA;
      const u = secchi[this.k], s = succ[u], d = nuovo[u];
      secchi[this.k] = s; if (s >= 0) prec[s] = -1; this.restano--;
      for (let i = 0; i < 8; i++) {
        const v = u + attorno[i], k = costo[v];
        if (!k || (i > 3 && !(costo[u + attorno[LATO_A[i]]] && costo[u + attorno[LATO_B[i]]]))) continue;
        const q = d + (i < 4 ? 5 : 7) * (k + folla[v]);
        if (q < nuovo[v]) this.metti(v, q);
      }
    }
    if (this.restano > 0) return false;
    this.nuovo = this.dist; this.dist = nuovo; this.aperto = false;
    return true;
  }

  // Metri di cammino (circa) da un punto all'arrivo; Infinity se non ci si arriva.
  distanza(x, z) {
    const c = this.griglia.aperta(x, z);
    return c < 0 || this.dist[c] >= LONTANO ? Infinity : this.dist[c] * this.griglia.lato / 10;
  }

  // La casella vicina da cui si arriva prima, o -1.
  scende(c) {
    const { attorno, costo } = this.griglia, { dist } = this, qui = dist[c];
    let meglio = -1, d = Infinity;
    for (let i = 0; i < 8; i++) {
      const v = c + attorno[i];
      if (!costo[v] || dist[v] >= qui || (i > 3 && !(costo[c + attorno[LATO_A[i]]] && costo[c + attorno[LATO_B[i]]]))) continue;
      const q = dist[v] + (i < 4 ? 5 : 7) * costo[c];
      if (q < d) { d = q; meglio = v; }
    }
    return meglio;
  }

  // Il punto più avanti sulla strada che si raggiunge in linea retta da (x, z): lo scrive in `esito`. false = nessuna strada.
  verso(x, z, esito) {
    const g = this.griglia; let c = g.aperta(x, z);
    if (c < 0 || this.dist[c] >= LONTANO) return false;
    let meta = c;
    for (let i = 0; i < this.guarda; i++) {
      c = this.scende(c); if (c < 0) break;
      if (i > 1 && !g.dritto(x, z, g.cx(c), g.cz(c))) break;
      meta = c;
    }
    esito.x = g.cx(meta); esito.z = g.cz(meta); esito.largo = g.margine[meta];
    return true;
  }
}
