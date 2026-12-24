// Cucciolo d'erba e Fungolo
const foglia = {
  id: 'foglia', tipo: 'quadrupede', alto: 0.98, raggio: 0.27, passo: 0.017, tri: 2900, cubo: 0.025,
  colori: { pelo: '#fbeeb0', muso: '#fff8d8', verde: '#4fae3c', verdeC: '#8fd84a', verdeS: '#2c7a34', vena: '#2c7a34', zampe: '#d9bf62', naso: '#6a7a2c' },
  occhio: { K: '#142a18', D: '#1a3a20', M: '#2f7a34', L: '#7cc84c', P: '#0c1c12' }, anima: { passo: 0.42, salto: 0.5, testa: 0.6 },
  forma(s) {
    const lam = (cx) => (p, t) => 'verde';
    s.osso('radice', null, [0, 0.24, -0.05]); s.osso('petto', 'radice', [0, 0.25, 0.04]); s.osso('testa', 'petto', [0, 0.33, 0.09]);
    s.ell('radice', [0, 0.24, -0.11], [0.100, 0.095, 0.135], { c: 'pelo', k: 0.05 }); s.ell('petto', [0, 0.25, 0.03], [0.100, 0.105, 0.10], { c: 'pelo', k: 0.05 });
    s.ell('testa', [0, 0.485, 0.12], [0.205, 0.175, 0.175], { c: 'pelo', k: 0.05 }); s.ell('testa', [0, 0.435, 0.215], [0.115, 0.075, 0.085], { c: 'muso', k: 0.05 }); s.ell('testa', [0, 0.465, 0.294], [0.017, 0.012, 0.014], { c: 'naso', k: 0.008 });
    s.sim(() => {
      s.lama('testa', [0.13, 0.46, 0.13], [0.275, 0.415, 0.06], 0.06, 0.045, { profilo: 'fiamma', c: 'pelo', k: 0.04 }); s.lama('testa', [0.13, 0.42, 0.15], [0.235, 0.345, 0.10], 0.05, 0.04, { profilo: 'fiamma', c: 'pelo', k: 0.04 });
      s.orecchio('or$', 'testa', [0.115, 0.60, 0.10], [0.40, 0.95, 0.00], 0.125, 0.034, 3, { profilo: 'foglia', c: 'verde', k: 0.03, conca: 0.25, denti: 0.16, nDenti: 6, onda: (t) => t * 0.25 });
      // nervatura chiara e bordo scuro della foglia
      const a = [0.115, 0.60, 0.10], b = [0.40, 0.95, 0.0]; const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Y = b.map((v, i) => (v - a[i]) / L);
      s.tinta({ f: (p) => { const q = [Math.abs(p[0]) - a[0], p[1] - a[1], p[2] - a[2]], t = q[0] * Y[0] + q[1] * Y[1] + q[2] * Y[2], lat = q[0] * Y[1] - q[1] * Y[0]; return (t > 0.03 && t < L * 0.98 && lat > 0.012 + 0.01 * Math.sin(t * 60)) ? -1 : 1; } }, 'verdeC', 'verde');
    });
    s.osso('ciuffo', 'testa', [0, 0.63, 0.14]); s.lama('ciuffo', [0, 0.61, 0.20], [-0.03, 0.86, 0.10], 0.062, 0.035, { profilo: 'foglia', c: 'verdeS', k: 0.025, denti: 0.15, onda: (t) => t * 0.3 }); s.lama('ciuffo', [0.03, 0.62, 0.16], [0.085, 0.80, 0.06], 0.05, 0.03, { profilo: 'foglia', c: 'verde', k: 0.025, onda: (t) => t * 0.3 }); s.lama('ciuffo', [-0.04, 0.62, 0.15], [-0.10, 0.78, 0.04], 0.05, 0.03, { profilo: 'foglia', c: 'verde', k: 0.025, onda: (t) => t * 0.3 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); s.lama('petto', [x * 0.055, 0.325, 0.055 + z * 0.05], [x * 0.175, 0.235 + (i % 2) * 0.02, 0.05 + z * 0.155], 0.052, 0.028, { profilo: 'foglia', verso: [z, 0, -x], c: i % 2 ? 'verdeS' : 'verde', k: 0.018 }); }
    s.sim(() => { s.zampa('zA$', 'petto', [0.066, 0.20, 0.06], [0.072, 0.11, 0.055], [0.074, 0.032, 0.065], [0.046, 0.038, 0.036], { c: 'pelo', piede: { r: [0.041, 0.031, 0.052], c: 'pelo' } }); s.zampa('zP$', 'radice', [0.070, 0.20, -0.16], [0.082, 0.115, -0.15], [0.078, 0.032, -0.165], [0.058, 0.040, 0.036], { c: 'pelo', piede: { r: [0.041, 0.031, 0.052], c: 'pelo' } }); });
    s.tinta({ f: (p) => p[1] - 0.045 }, 'zampe', 'pelo');
    s.osso('coda1', 'radice', [0, 0.28, -0.22]); s.osso('coda2', 'coda1', [0, 0.40, -0.32]); s.tubo('coda1', [[0, 0.27, -0.20], [0, 0.31, -0.27], [0, 0.36, -0.30]], [0.03, 0.022, 0.02], { c: 'verdeS', k: 0.03 }); s.lama(['coda1', 'coda2'], [0, 0.32, -0.27], [0, 0.66, -0.42], 0.105, 0.036, { verso: [1, 0, 0], profilo: 'foglia', c: 'verde', denti: 0.18, nDenti: 5, k: 0.025, curva: [0, 0.12], onda: (t) => t * 0.3 }); s.tinta({ f: (p) => (p[2] < -0.25 && p[1] > 0.36 && p[0] > 0.012 ? -1 : 1) }, 'verdeC', 'verde');
    s.sim(() => s.toppa('occhio', 'testa', [0.097, 0.50, 0.275], [0.36, 0.05, 1], 0.050, 0.060, { disegno: 'tondo' })); s.toppa('bocca', 'testa', [0, 0.415, 0.30], [0, -0.1, 1], 0.036, 0.034, { disegno: 'gatto' });
  },
};
const fungolo = {
  id: 'fungolo', tipo: 'bipede', alto: 1.0, raggio: 0.32, passo: 0.019, tri: 2600, cubo: 0.027,
  colori: { crema: '#f3dcb8', cappello: '#a9607a', macchia: '#fff0d2', lamelle: '#e2b49c', muschio: '#8a9a4a', muschioS: '#5f7a3a', mani: '#7c4a62' },
  occhio: { K: '#3a1c30', D: '#3a1c30', M: '#8a5a6a', L: '#f0b04c', P: '#2a1020' }, anima: { passo: 0.24, testa: 0.7 },
  forma(s) {
    s.osso('radice', null, [0, 0.20, 0]); s.osso('petto', 'radice', [0, 0.28, 0]); s.osso('testa', 'petto', [0, 0.36, 0]); s.osso('cappello', 'testa', [0, 0.60, -0.03]);
    s.ell('radice', [0, 0.215, 0], [0.130, 0.115, 0.115], { c: 'crema', k: 0.05 }); s.ell('petto', [0, 0.29, 0], [0.115, 0.10, 0.10], { c: 'crema', k: 0.05 }); s.ell('testa', [0, 0.475, 0.015], [0.185, 0.150, 0.160], { c: 'crema', k: 0.05 });
    // cappello: un profilo girato, con il bordo che scende
    s.riv(['cappello'], [0, 0.62, -0.05], [[0, -0.02], [0.14, -0.01], [0.27, -0.04], [0.345, -0.06], [0.338, 0.01], [0.285, 0.12], [0.19, 0.235], [0.09, 0.31], [0, 0.335]], 0.022, { c: (p) => { const y = (p[1] - 0.62) - (p[2] + 0.05) * 0.29, r = Math.hypot(p[0], p[2] + 0.05); return y < 0.02 - Math.max(0, r - 0.1) * 0.20 && r < 0.335 ? 'lamelle' : 'cappello'; }, k: 0.03, rot: [-16, 0, -4] });
    const sulCappello = (a, h) => { const q = Math.PI * a / 180, R = 0.345 * Math.sqrt(Math.max(0.02, 1 - h)), x = Math.sin(q) * R, z = Math.cos(q) * R, y = -0.03 + h * 0.36; return [x, 0.62 + y * 0.96 + z * 0.276, -0.05 + z * 0.96 - y * 0.276]; };
    const M = (a, h, r) => s.macchia(sulCappello(a, h), [r, r * 0.95, r], 'macchia', { solo: 'cappello' });
    M(12, 0.28, 0.068); M(-38, 0.46, 0.056); M(62, 0.42, 0.074); M(-86, 0.24, 0.062); M(120, 0.30, 0.066); M(178, 0.40, 0.075); M(-140, 0.26, 0.06); M(30, 0.75, 0.05); M(-60, 0.80, 0.042); M(150, 0.78, 0.045); M(-10, 0.60, 0.03); M(95, 0.12, 0.035);
    // muschio
    for (const [a, h, r] of [[45, 0.92, 0.07], [38, 0.62, 0.055], [100, 0.62, 0.06], [80, 0.15, 0.055], [-70, 0.06, 0.05], [-120, 0.55, 0.055], [20, 0.04, 0.035], [150, 0.10, 0.05]]) { s.ell('cappello', sulCappello(a, h), [r, r * 0.62, r], { c: (p) => (Math.sin(p[0] * 120) + Math.sin(p[1] * 130 + 1) + Math.sin(p[2] * 110) > 0.5 ? 'muschioS' : 'muschio'), k: 0.012 }); }
    s.sim(() => {
      s.osso('br$1', 'petto', [0.105, 0.30, 0.03]); s.osso('br$2', 'br$1', [0.150, 0.235, 0.06]); s.cap('br$1', [0.095, 0.31, 0.02], [0.150, 0.235, 0.06], 0.040, 0.036, { c: 'crema', k: 0.03 }); s.ell('br$2', [0.152, 0.222, 0.085], [0.042, 0.040, 0.044], { c: 'mani', k: 0.02 });
      s.osso('ga$1', 'radice', [0.075, 0.14, 0.01]); s.osso('ga$2', 'ga$1', [0.085, 0.07, 0.02]); s.cap('ga$1', [0.070, 0.15, 0.0], [0.085, 0.07, 0.02], 0.062, 0.050, { c: 'crema', k: 0.035 }); s.ell('ga$2', [0.090, 0.040, 0.035], [0.062, 0.040, 0.075], { c: 'mani', k: 0.02 });
      s.toppa('occhio', 'testa', [0.082, 0.478, 0.165], [0.36, 0.0, 1], 0.050, 0.058, { disegno: 'triste', giro: -8 });
    });
    for (let i = 0; i < 4; i++) s.ell('petto', [0.09 + (i % 2) * 0.02, 0.33 - i * 0.035, -0.055 - (i % 3) * 0.015], [0.03, 0.026, 0.03], { c: 'muschio', k: 0.012 });
    s.toppa('bocca', 'testa', [0, 0.405, 0.17], [0, -0.1, 1], 0.020, 0.022, { disegno: 'piccola' });
  },
};
export default [foglia, fungolo];
