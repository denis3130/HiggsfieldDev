// La strada della barella: una rotaia liscia dal reparto all'ambulanza, calcolata sulla griglia dei passi e tenuta lontana da muri e mobili.
// La barella ci scorre sopra con due assi (`mezzo` metri davanti e dietro il centro), così nelle curve gira come una vera.

const PASSO = 0.1, CODA = 2.4; // passo dei punti; quanto la rotaia prosegue dritta oltre i due capi (ci stanno gli assi e chi spinge)

export class Rotaia {
  // punti: [x, z] ogni PASSO metri, code comprese; mezzo: dal centro agli assi
  constructor(punti, mezzo) { this.punti = punti; this.mezzo = mezzo; this.lungo = (punti.length - 1) * PASSO - CODA * 2; this.a = { x: 0, z: 0 }; this.b = { x: 0, z: 0 }; }

  // Il punto a `s` metri dall'inizio (anche sotto zero e oltre la fine, sulle code).
  punto(s, out) {
    const { punti } = this, u = Math.max(0, Math.min(punti.length - 1.001, (s + CODA) / PASSO)), i = Math.floor(u), f = u - i, p = punti[i], q = punti[i + 1];
    out.x = p[0] + (q[0] - p[0]) * f; out.z = p[1] + (q[1] - p[1]) * f; return out;
  }

  // Dove sta la barella quando il suo centro è a `s`. giro come rotation.y: il davanti è (sin giro, cos giro).
  posa(s, out) {
    const { a, b, mezzo } = this; this.punto(s - mezzo, a); this.punto(s + mezzo, b);
    out.x = (a.x + b.x) / 2; out.z = (a.z + b.z) / 2; out.giro = Math.atan2(b.x - a.x, b.z - a.z); return out;
  }
}

// da, a: { x, z, giro } del centro della barella in partenza e in arrivo. `stretto`: sotto questo spazio libero non passa; `comodo`: oltre, la strada non costa di più.
// Ritorna null se non si passa (porte chiuse, strettoie).
export function tracciaRotaia(spazio, da, a, { stretto = 0.5, comodo = 1.0, mezzo = 0.7 } = {}) {
  const { griglia: g } = spazio, avanti = (p, d) => [p.x + Math.sin(p.giro) * d, p.z + Math.cos(p.giro) * d];
  const inizio = avanti(da, mezzo + 0.25), fine = avanti(a, -mezzo - 0.9), strada = cerca(g, inizio, fine, stretto, comodo); if (!strada) return null;
  let P = ripassa([avanti(da, -CODA), avanti(da, 0), inizio, ...strada, fine, avanti(a, 0), avanti(a, CODA)], 0.15);
  const fermi = p => lungo(p, da, -CODA, mezzo + 0.1) || lungo(p, a, -mezzo - 0.1, CODA); // i due capi dritti non si toccano
  P = liscia(spazio, P, P.map(fermi), stretto); return new Rotaia(regola(ripassa(P, PASSO), da, a), mezzo);
}

// Una rotaia già pronta, letta da dati/rotaie.json.
tracciaRotaia.da = (punti, mezzo = 0.7) => new Rotaia(punti, mezzo);

// Il punto p sta sul tratto dritto attorno a un capo, tra `da` e `a` metri dal centro?
function lungo(p, c, da, a) { const dx = p[0] - c.x, dz = p[1] - c.z, s = Math.sin(c.giro), k = Math.cos(c.giro), u = dx * s + dz * k; return Math.abs(dx * k - dz * s) < 0.02 && u >= da && u <= a; }

// Dijkstra sulla griglia: ogni metro costa di più dove si sta stretti.
function cerca(g, da, a, stretto, comodo) {
  const i0 = vicina(g, da, stretto), i1 = vicina(g, a, stretto); if (i0 < 0 || i1 < 0) return null;
  const d = new Float64Array(g.n).fill(Infinity), su = new Int32Array(g.n).fill(-1), coda = [[0, i1]]; d[i1] = 0;
  const entra = (v, c) => { coda.push([v, c]); let i = coda.length - 1; while (i) { const q = (i - 1) >> 1; if (coda[q][0] <= coda[i][0]) break; [coda[q], coda[i]] = [coda[i], coda[q]]; i = q; } };
  const esce = () => { const r = coda[0], u = coda.pop(); if (coda.length) { coda[0] = u; for (let i = 0; ;) { let q = i, l = 2 * i + 1; if (l < coda.length && coda[l][0] < coda[q][0]) q = l; if (l + 1 < coda.length && coda[l + 1][0] < coda[q][0]) q = l + 1; if (q === i) break; [coda[q], coda[i]] = [coda[i], coda[q]]; i = q; } } return r; };
  while (coda.length) {
    const [v, c] = esce(); if (v > d[c]) continue; if (c === i0) break;
    for (let k = 0; k < 8; k++) {
      const n = c + g.attorno[k], m = g.margine[n]; if (!(m >= stretto)) continue; if (k > 3 && !(g.margine[c + g.attorno[k & 1]] >= stretto * 0.9) && !(g.margine[n - g.attorno[k & 1]] >= stretto * 0.9)) continue;
      const w = Math.max(0, (comodo - m) / (comodo - stretto)), q = v + g.lato * (k < 4 ? 1 : Math.SQRT2) * (1 + 5 * w * w); if (q < d[n]) { d[n] = q; su[n] = c; entra(q, n); }
    }
  }
  if (d[i0] === Infinity) return null; const r = []; for (let c = i0; c >= 0; c = su[c]) r.push([g.x0 + (c % g.nx + 0.5) * g.lato, g.z0 + (Math.floor(c / g.nx) + 0.5) * g.lato]); return r;
}

function vicina(g, [x, z], stretto) { const p = g.libera(x, z, stretto, 0.8); return p ? g.cella(p.x, p.z) : -1; }

// Spazio libero vero attorno a un punto.
export function largo(spazio, x, z, max = 1.3) {
  let d = max; const i0 = Math.floor(x - max - spazio.x0), i1 = Math.floor(x + max - spazio.x0), j0 = Math.floor(z - max - spazio.z0), j1 = Math.floor(z + max - spazio.z0);
  for (let j = Math.max(0, j0); j <= Math.min(spazio.nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(spazio.nx - 1, i1); i++) for (const s of spazio.quadri[j * spazio.nx + i]) if (s.attivo && s.cammino) d = Math.min(d, s.distanza(x, z));
  return d;
}

// Tira la strada come un filo: ogni punto va verso la metà dei vicini, finché non si avvicina troppo a qualcosa.
function liscia(spazio, P, fermi, stretto) {
  const M = P.map(p => largo(spazio, p[0], p[1])), vuole = stretto + 0.16;
  for (let giro = 0; giro < 260; giro++) for (let n = 1; n < P.length - 1; n++) {
    const i = giro & 1 ? P.length - 1 - n : n; if (fermi[i]) continue; const p = P[i], q = [(P[i - 1][0] + P[i + 1][0]) / 2, (P[i - 1][1] + P[i + 1][1]) / 2], m = largo(spazio, q[0], q[1]);
    if (m >= Math.min(M[i], vuole) - 1e-3) { P[i] = [p[0] + (q[0] - p[0]) * 0.9, p[1] + (q[1] - p[1]) * 0.9]; M[i] = largo(spazio, P[i][0], P[i][1]); }
  }
  return P;
}

// Punti a distanza costante lungo una spezzata.
function ripassa(P, passo) {
  const r = [P[0].slice()]; let resto = passo;
  for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); let t = resto; for (; t <= L; t += passo) r.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]); resto = t - L; }
  return r;
}

// Le code devono essere lunghe CODA precise: si ricostruiscono dritte ai due capi.
function regola(P, da, a) {
  const proietta = (p, c) => (p[0] - c.x) * Math.sin(c.giro) + (p[1] - c.z) * Math.cos(c.giro), i = P.findIndex(p => proietta(p, da) > 0.05 && Math.hypot(p[0] - da.x, p[1] - da.z) < CODA + 1); let j = P.length - 1; while (j > i && !(proietta(P[j], a) < -0.05 && Math.hypot(P[j][0] - a.x, P[j][1] - a.z) < CODA + 1)) j--;
  const dritto = (c, x, y) => { const r = []; for (let k = x; k <= y; k++) r.push([c.x + Math.sin(c.giro) * k * PASSO, c.z + Math.cos(c.giro) * k * PASSO]); return r; }, n = Math.round(CODA / PASSO);
  const mezzo = ripassa([[da.x, da.z], ...P.slice(i, j + 1), [a.x, a.z]], PASSO); return [...dritto(da, -n, -1), ...mezzo, ...dritto(a, 1, n)];
}
