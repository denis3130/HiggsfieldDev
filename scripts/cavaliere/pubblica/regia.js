// regia.js: cosa fa il robot nei video. Ogni scena: dura (secondi), inizia(PROVA, REG), passo(t, PROVA, REG) prima di ogni fotogramma.
// `quando(t, REG, istante, chiave, f)` fa succedere una cosa una volta sola.
const quando = (t, R, a, k, f) => { R.fatti ||= {}; if (t >= a - 1e-6 && !R.fatti[k]) { R.fatti[k] = t + 1e-6; f(); } }, limita = (x, a, b) => Math.min(b, Math.max(a, x)), liscia = (x) => { x = limita(x, 0, 1); return x * x * (3 - 2 * x); };
// punti chiave [t, az, el, dist, alto] interpolati morbidi: per i giri attorno al personaggio
function giro(P, t) { let i = 0; while (i < P.length - 2 && t >= P[i + 1][0]) i++; const a = P[i], b = P[i + 1], k = liscia((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((x, j) => x + (b[j + 1] - x) * k); }

// ---------- ritratto: il cavaliere sul plinto, da vicino e tutto attorno ----------
const RITRATTO = [[0, 0.62, 0.02, 1.15, 1.66], [3.4, 0.25, 0.0, 1.25, 1.64], [6.4, 1.1, 0.05, 1.75, 1.55], [8.2, 1.95, 0.08, 2.8, 1.36], [9.9, 2.75, 0.1, 3.6, 1.08], [13, 3.75, 0.08, 4.3, 0.98], [16.5, 6.75, 0.05, 4.5, 0.98]];
const ritratto = {
  dura: 16.5,
  inizia(P, R) { P.imposta({ seme: 5 }); P.scena('guarda'); const G = P.mondo.guarda; G.metti({ luce: 'studio', giro: false, visiera: false }); G.gira = false; document.querySelectorAll('#guarda, .ui').forEach((e) => { e.style.visibility = 'hidden'; }); this.G = G; const [az, el, dist, alto] = giro(RITRATTO, 0); Object.assign(G, { az, el, dist, alto }); Object.assign(G.vuole, { az, el, dist, alto }); for (let i = 0; i < 24; i++) P.passo(1 / 30, false); R.eventi.length = 0; },
  passo(t, P, R) {
    const G = this.G, [az, el, dist, alto] = giro(RITRATTO, t); Object.assign(G, { az, el, dist, alto }); Object.assign(G.vuole, { az, el, dist, alto });
    quando(t, R, 3.0, 'vis', () => G.metti({ visiera: true })); quando(t, R, 13.2, 'lama', () => { G.suona('Accendi'); }); quando(t, R, 14.2, 'fuoco', () => G.metti({ lama: true }));
  },
};

// ---------- duello: il gioco vero, coi tasti ----------
// leva verso un punto del mondo, tenendo conto di dove guarda la camera
function verso(P, x, z, forza = 1) { const M = P.mondo, g = M.giocatore, dx = x - g.pos.x, dz = z - g.pos.z, n = Math.hypot(dx, dz) || 1, c = M.camera.giro, ux = dx / n, uz = dz / n; return [(ux * Math.cos(c) - uz * Math.sin(c)) * forza, (-ux * Math.sin(c) - uz * Math.cos(c)) * forza]; }
const duello = {
  dura: 30,
  inizia(P) { P.imposta({ seme: 11, lascia: true, nemici: [] }); P.scena('combattimento'); const M = P.mondo, L = M.arena.lanterna; if (!L.accesa) L.accendi(); this.t0 = 0; M.attesaOndata = -1; const a = M.arena.partenza; P.imposta({ giocatore: { x: a.x, z: a.z, ry: a.ry }, nemici: [{ x: 0.3, z: -3.6, ry: 0 }] }); M.camera.dietro(a.ry, true); },
  passo(t, P, R) {
    const M = P.mondo, g = M.giocatore, n = M.nemici.find((e) => e.vivo), S = P.stato().giocatore, dal = (k) => (R.fatti && R.fatti[k] ? t - R.fatti[k] : -1); let leva = [0, 0];
    const b = n && n.pos, d = n ? g.distanza(n) : 99;
    if (t < 1.0) leva = [0, 0]; else if (t < 3.2 && d > 4.2) leva = verso(P, b.x, b.z, 0.5); else if (d > 4.2 && t < 5) leva = verso(P, b.x, b.z, 1);
    if (d < 5.2 || t > 4.6) quando(t, R, 2.6, 'agg', () => P.premi('aggancio'));
    this.atto(t, P, R, { M, g, n, S, d, dal, leva: (v) => { leva = v; } }); P.imposta({ leva });
  },
  // botta e risposta a turni: girano attorno, il nemico attacca, si schiva o si para, si risponde
  atto(t, P, R, { M, g, n, S, d, dal, leva }) {
    if (!n || !R.fatti || !R.fatti.agg) return; const q = (a, k, f) => { const da = dal('agg'); if (da >= a) quando(t, R, 0, k, f); }, fuori = !S.mossa;
    if (dal('agg') < 1.4 && d < 3.6) leva([0.75, 0]);
    q(1.4, 'att1', () => P.nemico(0, 'E_Atk1')); if (R.fatti.att1 && !R.fatti.sch) { leva([0.9, 0.15]); if (n.t > n.mossa?.strike?.[0] - 0.2) quando(t, R, 0, 'sch', () => { P.premi('capriola', 0.03); }); }
    if (R.fatti.sch && dal('sch') < 0.75) leva([0.9, 0.35]); if (dal('sch') > 0.8 && dal('sch') < 1.6 && d > 1.9) leva([0, 1]);
    for (const [k, a] of [['l1', 1.0], ['l2', 1.42], ['l3', 1.86]]) if (dal('sch') > a) quando(t, R, 0, k, () => P.premi('leggero'));
    if (dal('l3') > 1.2 && dal('l3') < 1.9) leva([0, -0.8]);
    if (dal('l3') > 1.9) quando(t, R, 0, 'att2', () => P.nemico(0, 'E_Atk1')); if (R.fatti.att2 && !R.fatti.para && n.mossa?.strike && n.t > n.mossa.strike[0] - 0.12) quando(t, R, 0, 'para', () => P.premi('parata'));
    if (dal('para') > 0.55) quando(t, R, 0, 'risp', () => P.premi('leggero'));
  },
};
export const SCENE = { ritratto, duello };
