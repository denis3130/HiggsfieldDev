// Le persone: stesso scheletro, vestiti e capelli scolpiti diversi (capelli sempre a ciocche, mai una calotta liscia)
const anello = (s, osso, c, rx, rz, r, n, o) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; s.ell(osso, [c[0] + Math.sin(a) * rx, c[1] + Math.cos(a) * (o.dy || 0), c[2] + Math.cos(a) * rz], [r * 1.15, r, r * 1.15], o); } };
function ossa(s) {
  s.osso('radice', null, [0, 0.52, 0]); s.osso('busto', 'radice', [0, 0.60, 0]); s.osso('petto', 'busto', [0, 0.76, 0]); s.osso('testa', 'petto', [0, 1.00, 0.01]);
  s.sim(() => { s.osso('ga$1', 'radice', [0.075, 0.50, 0]); s.osso('ga$2', 'ga$1', [0.085, 0.28, 0.005]); s.osso('pi$', 'ga$2', [0.09, 0.075, -0.01]); s.osso('br$1', 'petto', [0.150, 0.895, 0]); s.osso('br$2', 'br$1', [0.225, 0.735, 0]); s.osso('ma$', 'br$2', [0.275, 0.590, 0.02]); });
}
function corpo(s, o = {}) {
  const g = o.grosso || 1, gi = o.giacca || 'giacca', ma = o.maniche || 'camicia', av = o.avambracci || 'bracciale', ca = o.calzoni || 'calzoni', sc = o.scarpe || 'scarpe';
  s.ell('radice', [0, 0.535, 0], [0.135 * g, 0.095, 0.108 * g], { c: ca, k: 0.05 }); s.cap('busto', [0, 0.61, 0], [0, 0.80, 0], 0.118 * g, 0.128 * g, { c: gi, k: 0.05 }); s.ell('petto', [0, 0.855, -0.005], [0.165 * g, 0.088, 0.108 * g], { c: gi, k: 0.05 }); s.cap('petto', [0, 0.93, 0], [0, 1.04, 0.01], 0.052, 0.050, { c: 'pelle', k: 0.025 });
  s.sim(() => {
    s.cap('ga$1', [0.070, 0.50, 0], [0.085, 0.28, 0.005], 0.078 * g, 0.060, { c: ca, k: 0.03 }); s.cap('ga$2', [0.085, 0.28, 0.005], [0.090, 0.10, -0.010], 0.060, 0.050, { c: ca, k: 0.025 }); s.cap('ga$2', [0.088, 0.175, -0.004], [0.090, 0.09, -0.008], 0.062, 0.056, { c: sc, k: 0.012 }); s.ell('pi$', [0.094, 0.048, 0.038], [0.058, 0.046, 0.100], { c: sc, k: 0.03 }); s.box('pi$', [0.094, 0.013, 0.036], [0.056, 0.013, 0.100], 0.012, { c: 'suola', k: 0.004 });
    s.cap('br$1', [0.135, 0.895, 0], [0.225, 0.735, 0], 0.060 * g, 0.046 * g, { c: ma, k: 0.03 }); s.cap('br$2', [0.225, 0.735, 0], [0.272, 0.605, 0.017], 0.046 * g, 0.038, { c: av, k: 0.02 });
    // mano vera in piccolo: palmo, dita raccolte, pollice staccato
    s.ell('ma$', [0.286, 0.566, 0.026], [0.030, 0.040, 0.038], { c: 'pelle', k: 0.012 }); s.cap('ma$', [0.292, 0.545, 0.030], [0.290, 0.505, 0.040], 0.026, 0.020, { c: 'pelle', k: 0.012 }); s.cap('ma$', [0.274, 0.575, 0.056], [0.262, 0.540, 0.078], 0.015, 0.012, { c: 'pelle', k: 0.010 });
  });
}
function testa(s, o = {}) {
  s.ell('testa', [0, 1.205, 0.02], [0.182, 0.178, 0.172], { c: 'pelle', k: 0.04 }); s.ell('testa', [0, 1.115, 0.055], [0.122, 0.072, 0.108], { c: 'pelle', k: 0.05 }); s.ell('testa', [0, 1.150, 0.198], [0.012, 0.014, 0.014], { c: 'pelle', k: 0.012 });
  s.sim(() => { s.ell('testa', [0.182, 1.165, 0.015], [0.020, 0.038, 0.028], { c: 'pelle', k: 0.012 }); s.toppa('occhio', 'testa', [0.074, 1.172, 0.185], [0.30, 0, 1], 0.036, 0.043, { disegno: 'umano' }); s.macchia([0.110, 1.115, 0.165], [0.030, 0.016, 0.04], 'guance', { solo: 'pelle' }); }); s.toppa('bocca', 'testa', [0, 1.083, 0.165], [0, -0.1, 1], 0.026, 0.022, { disegno: 'umana' });
}
const cioc = (p, t) => (Math.sin(Math.atan2(p[0], p[2] - 0.0) * 11 + p[1] * 16) > 0.62 ? 'capelliS' : 'capelli');
const COL = { pelle: '#f4c8a0', guance: '#f0a088', capelli: '#7a4a2c', capelliS: '#5a3424', giacca: '#3a3c50', camicia: '#f4ead2', bracciale: '#8a5a3a', calzoni: '#4e3a38', scarpe: '#c08850', suola: '#4a2f2a', sciarpa: '#f08030', zaino: '#9a6238', zainoC: '#c48a50', rotolo: '#6a9a8a', cinghia: '#5e3c2c', oro: '#f4c84a' };
const OC = { K: '#2a1a1c', D: '#4a2c22', M: '#8a5430', P: '#24141a' };

const eroe = {
  id: 'eroe', tipo: 'umano', alto: 1.55, raggio: 0.30, passo: 0.022, tri: 3400, tri1: 900, cubo: 0.026, colori: COL, occhio: OC,
  forma(s) {
    ossa(s); corpo(s); testa(s);
    // capelli mossi con il ricciolo in cima
    s.ell('testa', [0, 1.285, -0.030], [0.192, 0.150, 0.175], { c: cioc, k: 0.03 }); s.ell('testa', [0, 1.19, -0.085], [0.175, 0.150, 0.120], { c: cioc, k: 0.03 });
    const L = [[0.10, 1.36, 0.10, 0.035, 1.235, 0.215, 0.060], [-0.02, 1.37, 0.11, -0.055, 1.225, 0.220, 0.062], [-0.11, 1.34, 0.09, -0.150, 1.215, 0.170, 0.055], [0.14, 1.33, 0.06, 0.175, 1.195, 0.130, 0.052], [0.15, 1.28, 0.0, 0.225, 1.13, 0.02, 0.055], [-0.15, 1.28, 0.0, -0.225, 1.13, 0.02, 0.055], [0.14, 1.24, -0.09, 0.225, 1.07, -0.12, 0.060], [-0.14, 1.24, -0.09, -0.225, 1.07, -0.12, 0.060], [0.06, 1.20, -0.16, 0.105, 1.02, -0.215, 0.062], [-0.06, 1.20, -0.16, -0.105, 1.02, -0.215, 0.062], [0, 1.22, -0.17, 0.01, 1.01, -0.235, 0.060], [0.09, 1.38, -0.06, 0.215, 1.43, -0.10, 0.060], [-0.09, 1.38, -0.06, -0.225, 1.41, -0.09, 0.060], [0.04, 1.36, -0.14, 0.10, 1.40, -0.27, 0.060], [-0.06, 1.34, -0.14, -0.13, 1.36, -0.265, 0.060], [0.10, 1.38, 0.05, 0.19, 1.47, 0.07, 0.050], [-0.08, 1.39, 0.05, -0.17, 1.475, 0.08, 0.050]];
    for (const [a, b, c, d, e, f, w] of L) s.lama('testa', [a, b, c], [d, e, f], w, 0.042, { profilo: 'ciocca', verso: Math.abs(c) > 0.12 || f > 0.12 ? [1, 0, 0] : [0, 0.3, 1], c: cioc, k: 0.02 });
    s.osso('ricciolo', 'testa', [0, 1.42, 0.0]); s.tubo('ricciolo', [[0, 1.40, -0.02], [0.02, 1.52, -0.03], [0.09, 1.56, 0.02], [0.11, 1.50, 0.06], [0.07, 1.475, 0.055]], [0.055, 0.042, 0.030, 0.018, 0.008], { c: cioc, k: 0.03 });
    // sciarpa con le code al vento, zaino con il rotolo, cintura con i Gusci
    anello(s, 'petto', [0, 0.965, 0.005], 0.082, 0.078, 0.042, 9, { c: 'sciarpa', k: 0.02, dy: -0.012 }); s.osso('sci1', 'petto', [-0.05, 0.955, -0.08]); s.osso('sci2', 'sci1', [-0.09, 0.80, -0.20]); s.lama(['sci1', 'sci2'], [-0.04, 0.965, -0.075], [-0.13, 0.66, -0.29], 0.062, 0.022, { profilo: 'piuma', verso: [1, 0, 0.2], c: 'sciarpa', k: 0.012, onda: (t) => t * 0.7 });
    s.box('petto', [0, 0.785, -0.165], [0.110, 0.125, 0.058], 0.035, { c: (p) => (p[1] > 0.835 ? 'zainoC' : 'zaino'), k: 0.012 }); s.box('petto', [0, 0.735, -0.225], [0.066, 0.052, 0.022], 0.018, { c: 'zainoC', k: 0.008 }); s.cap('petto', [-0.125, 0.945, -0.165], [0.125, 0.945, -0.165], 0.044, 0.044, { c: (p) => (Math.abs(Math.abs(p[0]) - 0.07) < 0.014 ? 'cinghia' : 'rotolo'), k: 0.006 });
    s.sim(() => { s.tubo('petto', [[0.085, 0.93, -0.10], [0.095, 0.965, 0.0], [0.092, 0.88, 0.100], [0.105, 0.76, 0.100], [0.115, 0.68, 0.02]], [0.017, 0.017, 0.017, 0.017, 0.017], { c: 'cinghia', k: 0.006 }); s.macchia([0.03, 0.82, 0.12], [0.012, 0.16, 0.05], 'camicia', { solo: 'giacca' }); }); s.macchia([0, 0.80, 0.13], [0.030, 0.17, 0.06], 'camicia', { solo: 'giacca' });
    s.macchia([0, 0.605, 0], [0.16, 0.022, 0.14], 'cinghia', { solo: ['giacca', 'calzoni'] }); s.ell('busto', [0, 0.605, 0.118], [0.020, 0.018, 0.012], { c: 'oro', k: 0.004 }); s.ell('busto', [0.112, 0.585, 0.055], [0.032, 0.034, 0.032], { c: 'zainoC', k: 0.008 }); s.ell('busto', [-0.112, 0.585, 0.055], [0.032, 0.034, 0.032], { c: 'zainoC', k: 0.008 });
  },
};
const eroina = {
  id: 'eroina', tipo: 'umano', alto: 1.55, raggio: 0.30, passo: 0.022, tri: 3400, tri1: 900, cubo: 0.026, colori: { ...COL, capelli: '#d87a44', capelliS: '#b05a34', giacca: '#2f6e78', sciarpa: '#f4c84a', calzoni: '#e8dcc0', scarpe: '#8a4a3a', bracciale: '#f4ead2', pelle: '#f8d0ac', rotolo: '#c86a5a' }, occhio: { K: '#2a1a1c', D: '#1c4a4a', M: '#3a8a7a', P: '#14282a' },
  forma(s) {
    ossa(s); corpo(s); testa(s);
    s.ell('testa', [0, 1.285, -0.028], [0.194, 0.146, 0.178], { c: cioc, k: 0.03 }); s.ell('testa', [0, 1.19, -0.080], [0.180, 0.150, 0.125], { c: cioc, k: 0.03 });
    const L = [[0.05, 1.38, 0.10, 0.125, 1.225, 0.195, 0.070], [0.02, 1.38, 0.10, -0.045, 1.235, 0.215, 0.066], [-0.07, 1.36, 0.10, -0.140, 1.215, 0.175, 0.062], [0.16, 1.29, 0.04, 0.205, 1.03, 0.085, 0.052], [-0.16, 1.29, 0.04, -0.205, 1.03, 0.085, 0.052], [0.14, 1.22, -0.08, 0.210, 1.05, -0.08, 0.055], [-0.14, 1.22, -0.08, -0.210, 1.05, -0.08, 0.055], [0, 1.16, -0.17, 0, 1.04, -0.19, 0.075]];
    for (const [a, b, c, d, e, f, w] of L) s.lama('testa', [a, b, c], [d, e, f], w, 0.042, { profilo: 'ciocca', verso: Math.abs(c) > 0.12 || f > 0.12 ? [1, 0, 0] : [0, 0.3, 1], c: cioc, k: 0.02 });
    // coda di cavallo alta, con le sue ossa
    s.ell('testa', [0, 1.375, -0.185], [0.036, 0.040, 0.030], { c: 'sciarpa', k: 0.01 }); s.osso('ricciolo', 'testa', [0, 1.38, -0.20]); s.osso('ricciolo2', 'ricciolo', [0, 1.24, -0.31]); s.tubo(['ricciolo', 'ricciolo2'], [[0, 1.385, -0.20], [0, 1.40, -0.28], [0.01, 1.26, -0.33], [0.0, 1.10, -0.29], [0.02, 1.00, -0.32]], [0.040, 0.066, 0.075, 0.050, 0.008], { c: cioc, k: 0.02, onda: (t) => t * 0.4 });
    anello(s, 'petto', [0, 0.965, 0.005], 0.082, 0.078, 0.042, 9, { c: 'sciarpa', k: 0.02, dy: -0.012 }); s.osso('sci1', 'petto', [-0.05, 0.955, -0.08]); s.osso('sci2', 'sci1', [-0.09, 0.80, -0.20]); s.lama(['sci1', 'sci2'], [-0.04, 0.965, -0.075], [-0.13, 0.66, -0.29], 0.062, 0.022, { profilo: 'piuma', verso: [1, 0, 0.2], c: 'sciarpa', k: 0.012, onda: (t) => t * 0.7 });
    s.box('petto', [0, 0.785, -0.165], [0.110, 0.125, 0.058], 0.035, { c: (p) => (p[1] > 0.835 ? 'zainoC' : 'zaino'), k: 0.012 }); s.cap('petto', [-0.125, 0.945, -0.165], [0.125, 0.945, -0.165], 0.044, 0.044, { c: (p) => (Math.abs(Math.abs(p[0]) - 0.07) < 0.014 ? 'cinghia' : 'rotolo'), k: 0.006 });
    s.sim(() => { s.tubo('petto', [[0.085, 0.93, -0.10], [0.095, 0.965, 0.0], [0.092, 0.88, 0.100], [0.105, 0.76, 0.100], [0.115, 0.68, 0.02]], [0.017, 0.017, 0.017, 0.017, 0.017], { c: 'cinghia', k: 0.006 }); s.lama('radice', [0.075, 0.60, 0.05], [0.135, 0.42, 0.085], 0.075, 0.03, { profilo: 'piuma', c: 'giacca', k: 0.03 }); s.lama('radice', [0.075, 0.60, -0.05], [0.125, 0.40, -0.095], 0.080, 0.03, { profilo: 'piuma', c: 'giacca', k: 0.03 }); });
    s.macchia([0, 0.80, 0.13], [0.026, 0.17, 0.06], 'camicia', { solo: 'giacca' }); s.macchia([0, 0.605, 0], [0.17, 0.022, 0.15], 'cinghia', { solo: ['giacca', 'calzoni'] }); s.ell('busto', [0, 0.605, 0.118], [0.020, 0.018, 0.012], { c: 'oro', k: 0.004 }); s.sim(() => s.ell('busto', [0.112, 0.585, 0.055], [0.032, 0.034, 0.032], { c: 'zainoC', k: 0.008 }));
  },
};
const nives = {
  id: 'nives', tipo: 'umano', alto: 1.5, raggio: 0.3, passo: 0.022, tri: 3000, tri1: 800, cubo: 0.026,
  colori: { ...COL, pelle: '#f0c4a4', capelli: '#eef0f4', capelliS: '#c0c8d8', cappotto: '#3c8a80', cappottoS: '#2a665e', bordo: '#f4e0a8', camicia: '#fff4de', calzoni: '#5a4a5c', scarpe: '#6a4238', giacca: '#fff4de', bracciale: '#3c8a80', vetro: '#c8f0ff', montatura: '#7a4a2c', libro: '#b04a3c' }, occhio: { K: '#2a2430', D: '#3a4a6a', M: '#6a8ab0', P: '#1a2030' },
  forma(s) {
    ossa(s); corpo(s, { maniche: 'cappotto', avambracci: 'cappotto' }); testa(s);
    s.ell('testa', [0, 1.285, -0.035], [0.190, 0.140, 0.172], { c: cioc, k: 0.03 }); s.ell('testa', [0, 1.19, -0.085], [0.178, 0.140, 0.115], { c: cioc, k: 0.03 }); s.osso('ricciolo', 'testa', [0, 1.42, -0.06]); s.ell('ricciolo', [0, 1.475, -0.07], [0.092, 0.080, 0.088], { c: cioc, k: 0.02 }); s.cap('ricciolo', [-0.13, 1.51, -0.05], [0.13, 1.45, -0.09], 0.010, 0.010, { c: 'montatura', k: 0.004 });
    for (const [a, b, c, d, e, f, w] of [[0.02, 1.39, 0.09, 0.135, 1.235, 0.175, 0.072], [-0.01, 1.39, 0.09, -0.135, 1.235, 0.175, 0.072], [0.155, 1.27, 0.03, 0.200, 1.07, 0.070, 0.045], [-0.155, 1.27, 0.03, -0.200, 1.07, 0.070, 0.045]]) s.lama('testa', [a, b, c], [d, e, f], w, 0.04, { profilo: 'ciocca', verso: [1, 0, 0.2], c: cioc, k: 0.02 });
    s.toppa('occhiali', 'testa', [0, 1.168, 0.200], [0, 0, 1], 0.158, 0.064, { disegno: 'occhiali', alza: 0.022 });
    // cappotto lungo fino al ginocchio, aperto davanti
    s.osso('falda', 'radice', [0, 0.56, 0]); s.riv(['busto', 'falda'], [0, 0.60, 0], [[0.02, 0.30], [0.135, 0.28], [0.138, 0.10], [0.142, 0.0], [0.190, -0.28], [0.172, -0.285], [0.125, 0.0], [0.02, 0.05]], 0.012, { c: (p) => (p[2] > 0.09 && Math.abs(p[0]) < 0.035 ? 'giacca' : p[1] < 0.345 ? 'bordo' : Math.abs(Math.abs(p[0]) - 0.045) < 0.014 && p[2] > 0.06 ? 'bordo' : 'cappotto'), k: 0.03 });
    s.ell('petto', [0, 0.865, -0.005], [0.172, 0.090, 0.113], { c: (p) => (p[2] > 0.085 && Math.abs(p[0]) < 0.04 ? 'giacca' : 'cappotto'), k: 0.03 }); s.sim(() => s.lama('petto', [0.055, 0.96, 0.05], [0.050, 0.82, 0.135], 0.042, 0.022, { profilo: 'foglia', c: 'bordo', k: 0.012 }));
    s.tubo('petto', [[-0.12, 0.93, 0.04], [0.0, 0.80, 0.135], [0.135, 0.64, 0.05]], [0.014, 0.014, 0.014], { c: 'cinghia', k: 0.006 }); s.box('radice', [0.170, 0.56, 0.0], [0.030, 0.062, 0.080], 0.014, { c: 'libro', k: 0.006 });
  },
};
const tarso = {
  id: 'tarso', tipo: 'umano', alto: 1.6, raggio: 0.36, passo: 0.023, tri: 3000, tri1: 800, cubo: 0.027,
  colori: { ...COL, pelle: '#c88a60', guance: '#b8705a', capelli: '#3a2c30', capelliS: '#241a22', giacca: '#c8543c', camicia: '#c8543c', bracciale: '#c88a60', calzoni: '#4a5a6a', scarpe: '#5a3c34', grembiule: '#b08048', grembiuleS: '#8a5e38', benda: '#f0e0b0' }, occhio: { K: '#20141a', D: '#3a2420', M: '#6a4430', P: '#1a1014' },
  forma(s) {
    ossa(s); corpo(s, { grosso: 1.22 }); testa(s);
    s.ell('testa', [0, 1.270, -0.040], [0.192, 0.140, 0.168], { c: cioc, k: 0.03 }); for (const [a, b, c, d, e, f, w] of [[0.05, 1.37, 0.06, 0.12, 1.47, 0.04, 0.06], [-0.05, 1.37, 0.06, -0.10, 1.48, 0.03, 0.06], [0, 1.38, 0.0, 0.02, 1.50, -0.05, 0.06], [0.12, 1.33, -0.05, 0.22, 1.40, -0.10, 0.06], [-0.12, 1.33, -0.05, -0.22, 1.40, -0.10, 0.06], [0.05, 1.32, -0.14, 0.10, 1.33, -0.26, 0.06], [-0.05, 1.32, -0.14, -0.10, 1.33, -0.26, 0.06]]) s.lama('testa', [a, b, c], [d, e, f], w, 0.045, { profilo: 'ciocca', verso: [1, 0, 0.3], c: cioc, k: 0.02 });
    s.riv('testa', [0, 1.265, -0.005], [[0.150, -0.022], [0.196, -0.022], [0.200, 0.022], [0.150, 0.022]], 0.006, { c: 'benda', k: 0.006 });
    // barba a ciocche
    for (const [x, y, z, w] of [[0, 1.00, 0.17, 0.070], [0.065, 1.015, 0.145, 0.060], [-0.065, 1.015, 0.145, 0.060], [0.125, 1.05, 0.09, 0.055], [-0.125, 1.05, 0.09, 0.055]]) s.lama('testa', [x * 1.15, y + 0.095, z - 0.035], [x * 0.9, y - 0.045, z + 0.02], w, 0.05, { profilo: 'fiamma', verso: [1, 0, -x * 3], c: cioc, k: 0.03 }); s.sim(() => s.ell('testa', [0.040, 1.108, 0.178], [0.045, 0.016, 0.020], { c: 'capelli', k: 0.01 }));
    s.osso('falda', 'radice', [0, 0.60, 0.10]); s.box('busto', [0, 0.72, 0.140], [0.115, 0.150, 0.016], 0.016, { c: 'grembiule', k: 0.02 }); s.lama('falda', [0, 0.62, 0.125], [0, 0.30, 0.165], 0.150, 0.022, { profilo: 'piuma', c: (p) => (p[1] < 0.38 ? 'grembiuleS' : 'grembiule'), k: 0.02 }); s.macchia([0, 0.60, 0], [0.22, 0.022, 0.2], 'grembiuleS', { solo: ['giacca', 'grembiule', 'calzoni'] }); s.sim(() => { s.tubo('petto', [[0.085, 0.85, 0.135], [0.095, 0.955, 0.04], [0.075, 0.93, -0.10]], [0.016, 0.016, 0.016], { c: 'grembiuleS', k: 0.006 }); s.tinta({ f: (p) => (Math.abs(p[0]) > 0.205 && p[1] < 0.775 && p[1] > 0.755 ? -1 : 1) }, 'benda', ['camicia', 'bracciale']); });
  },
};
export default [eroe, eroina, nives, tarso];
