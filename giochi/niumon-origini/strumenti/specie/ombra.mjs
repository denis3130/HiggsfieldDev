// Fumino, Spettrino e Gattombra: i Niumon dell'ombra
const fumo = (p, t) => { const h = t + 0.10 * Math.sin(p[0] * 38 + p[1] * 26 + p[2] * 31); return h < 0.28 ? 'grigioS' : h < 0.45 ? 'violaS' : h < 0.75 ? 'viola' : 'violaC'; };
const fumino = {
  id: 'fumino', tipo: 'quadrupede', alto: 1.0, raggio: 0.30, passo: 0.018, tri: 3000, cubo: 0.026,
  colori: { grigio: '#a99a9c', grigioC: '#cdbdb8', grigioS: '#6e6070', violaS: '#6a429c', viola: '#9a62d0', violaC: '#d79ae6', zampe: '#4a3c50', dentro: '#8a6a8c' }, accesi: ['violaC', 'viola'],
  occhio: { K: '#241630', D: '#3a1e58', M: '#9a62e0', L: '#e6c8ff', P: '#5a2a9c', W: '#ffffff' }, anima: { passo: 0.5, salto: 0.5, testa: 0.7, basso: 0.08 },
  forma(s) {
    s.osso('radice', null, [0, 0.27, -0.10]); s.osso('petto', 'radice', [0, 0.26, 0.04]); s.osso('testa', 'petto', [0, 0.34, 0.13]);
    s.ell('radice', [0, 0.275, -0.16], [0.105, 0.10, 0.14], { c: 'grigioS', k: 0.05 }); s.ell('petto', [0, 0.26, 0.02], [0.115, 0.11, 0.13], { c: 'grigio', k: 0.05 });
    s.ell('testa', [0, 0.425, 0.17], [0.195, 0.155, 0.170], { c: 'grigio', k: 0.05 }); s.ell('testa', [0, 0.385, 0.29], [0.115, 0.070, 0.080], { c: 'grigioC', k: 0.05 }); s.macchia([0, 0.50, 0.33], [0.09, 0.10, 0.09], 'grigioC', { solo: 'grigio' });
    s.sim((l) => {
      s.orecchio('or$', 'testa', [0.12, 0.53, 0.14], [0.215, 0.70, 0.08], 0.060, 0.035, 2, { profilo: 'fiamma', c: 'grigio', k: 0.03 }); s.lama('testa', [0.15, 0.42, 0.14], [0.285, 0.44, 0.01], 0.06, 0.045, { profilo: 'fiamma', c: 'grigio', k: 0.035, onda: (t) => t * 0.4 }); s.lama('testa', [0.14, 0.36, 0.14], [0.245, 0.30, 0.02], 0.05, 0.04, { profilo: 'fiamma', c: 'grigioS', k: 0.035, onda: (t) => t * 0.4 });
      s.lama('petto', [0.05, 0.30, 0.13], [0.09, 0.17, 0.19], 0.05, 0.035, { profilo: 'fiamma', c: 'grigioC', k: 0.03 });
      s.tubo('testa', [[0.08, 0.53, 0.06], [0.12, 0.60, -0.02], [0.11, 0.66, -0.10], [0.15, 0.71, -0.14]], [0.07, 0.055, 0.032, 0.006], { c: fumo, k: 0.04, onda: (t) => t });
    });
    s.osso('fumo1', 'testa', [0, 0.56, 0.08]); s.osso('fumo2', 'fumo1', [0.0, 0.72, 0.0]);
    s.tubo(['fumo1', 'fumo2'], [[0, 0.54, 0.10], [0.015, 0.65, 0.03], [-0.03, 0.76, -0.02], [0.03, 0.85, -0.05], [0.0, 0.91, -0.10], [-0.045, 0.88, -0.09]], [0.10, 0.075, 0.052, 0.036, 0.022, 0.012], { c: fumo, k: 0.045, onda: (t) => 0.15 + t });
    s.tubo('petto', [[0, 0.42, 0.02], [0, 0.44, -0.08], [0.02, 0.50, -0.14]], [0.08, 0.055, 0.008], { c: 'grigioS', k: 0.04, onda: (t) => t * 0.6 });
    s.coda('coda', 'radice', [[0, 0.30, -0.27], [0, 0.32, -0.38], [0.05, 0.44, -0.47], [-0.02, 0.58, -0.42], [-0.06, 0.70, -0.48], [0.02, 0.84, -0.55], [0.07, 0.94, -0.49], [0.03, 0.96, -0.43]], [0.035, 0.055, 0.088, 0.080, 0.068, 0.056, 0.036, 0.012], 6, { c: fumo, k: 0.03, tratti: 24, onda: (t) => t });
    s.sim(() => { s.zampa('zA$', 'petto', [0.080, 0.22, 0.08], [0.098, 0.12, 0.075], [0.098, 0.035, 0.115], [0.052, 0.042, 0.040], { c: 'grigio', piede: { r: [0.048, 0.034, 0.062], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.080, 0.24, -0.20], [0.100, 0.13, -0.17], [0.094, 0.035, -0.205], [0.066, 0.044, 0.038], { c: 'grigioS', piede: { r: [0.046, 0.034, 0.060], c: 'zampe' } }); });
    s.tinta({ f: (p) => p[1] - 0.075 }, 'zampe', ['grigio', 'grigioS']);
    s.sim(() => s.toppa('occhio', 'testa', [0.098, 0.435, 0.31], [0.42, 0.10, 1], 0.054, 0.046, { disegno: 'fiero' })); s.toppa('bocca', 'testa', [0, 0.345, 0.37], [0, -0.25, 1], 0.040, 0.022, { disegno: 'linea' });
  },
};
const spettrino = {
  id: 'spettrino', tipo: 'fluttua', alto: 1.05, raggio: 0.26, passo: 0.017, tri: 2500, cubo: 0.025,
  colori: { crema: '#fbe0cc', cremaS: '#e6bcd0', violaS: '#7a44b8', viola: '#a868e0', violaC: '#e2b0f4', luce: '#fff0d0' }, accesi: ['violaC', 'viola', 'luce'],
  occhio: { K: '#2a1a34', D: '#2a1a34', M: '#8a4ad8', L: '#c890ff', P: '#2a1a34' }, anima: { quota: 0.16, testa: 0.6 },
  forma(s) {
    s.osso('radice', null, [0, 0.34, 0]); s.osso('testa', 'radice', [0, 0.38, 0]); s.osso('corpo', 'radice', [0, 0.28, 0]); s.osso('corpo2', 'corpo', [0, 0.16, -0.03]);
    s.ell('testa', [0, 0.51, 0.02], [0.215, 0.185, 0.200], { c: 'crema', k: 0.05 }); s.ell('testa', [0, 0.45, 0.10], [0.17, 0.11, 0.13], { c: 'crema', k: 0.05 }); s.lama('testa', [0.0, 0.62, 0.12], [-0.02, 0.80, 0.16], 0.065, 0.05, { profilo: 'fiamma', c: 'crema', k: 0.04 });
    s.tubo(['corpo', 'corpo2'], [[0, 0.33, 0], [0, 0.22, 0.01], [0, 0.12, -0.02], [0.02, 0.04, -0.10], [0.0, 0.035, -0.18]], [0.115, 0.125, 0.105, 0.06, 0.010], { c: (p, t) => (t < 0.5 ? 'crema' : t < 0.8 ? 'cremaS' : 'violaC'), k: 0.05, onda: (t) => t * 0.7 });
    s.sim(() => { s.osso('br$', 'corpo', [0.10, 0.26, 0.02]); s.lama('br$', [0.09, 0.26, 0.03], [0.215, 0.16, 0.09], 0.05, 0.04, { profilo: 'fiamma', c: 'cremaS', k: 0.035, onda: (t) => t * 0.6 }); s.lama('testa', [0.15, 0.48, -0.03], [0.30, 0.42, -0.12], 0.06, 0.045, { profilo: 'fiamma', c: 'cremaS', k: 0.04, onda: (t) => t * 0.5 }); });
    s.osso('fumo1', 'testa', [0, 0.66, -0.04]); s.osso('fumo2', 'fumo1', [0.02, 0.84, -0.08]);
    s.tubo(['fumo1', 'fumo2'], [[0, 0.62, -0.02], [0.02, 0.73, -0.06], [-0.05, 0.84, -0.06], [0.04, 0.95, -0.09], [0.0, 1.04, -0.07], [0.04, 1.11, -0.09]], [0.13, 0.092, 0.066, 0.048, 0.028, 0.006], { tratti: 20, c: (p, t) => { const h = t + 0.09 * Math.sin(p[0] * 34 + p[1] * 25); return h < 0.18 ? 'cremaS' : h < 0.42 ? 'violaC' : h < 0.78 ? 'viola' : 'violaS'; }, k: 0.05, onda: (t) => 0.1 + t });
    // le due fiammelle che lo seguono
    s.osso('fia1', 'radice', [0.30, 0.42, -0.20]); s.osso('fia2', 'radice', [-0.26, 0.24, -0.24]);
    for (const [n, x, y, z, k] of [['fia1', 0.30, 0.42, -0.20, 1], ['fia2', -0.26, 0.24, -0.24, 0.85]]) s.tubo(n, [[x, y - 0.045 * k, z], [x + 0.005, y + 0.015 * k, z], [x - 0.012, y + 0.07 * k, z], [x + 0.014, y + 0.13 * k, z]], [0.040 * k, 0.047 * k, 0.026 * k, 0.005], { c: (p, t) => (t < 0.30 ? 'luce' : t < 0.6 ? 'violaC' : 'viola'), k: 0.01, onda: (t) => t });
    s.sim(() => s.toppa('occhio', 'testa', [0.110, 0.525, 0.20], [0.55, 0.04, 1], 0.066, 0.080, { disegno: 'spettro' })); s.toppa('bocca', 'testa', [0, 0.425, 0.23], [0, -0.1, 1], 0.085, 0.024, { disegno: 'zigzag' });
  },
};
const gattombra = {
  id: 'gattombra', tipo: 'quadrupede', alto: 0.98, raggio: 0.28, passo: 0.018, tri: 2700, cubo: 0.026,
  colori: { pelo: '#e8c9a0', peloC: '#f7e2bd', buio: '#2e2030', orecchio: '#4a3040', coda: '#7a5a66', codaS: '#5a3e50', zampe: '#7a5a66' },
  occhio: { G: '#ffae3a' }, anima: { passo: 0.46, salto: 0.5, testa: 0.7 },
  forma(s) {
    s.osso('radice', null, [0, 0.25, -0.06]); s.osso('petto', 'radice', [0, 0.255, 0.04]); s.osso('testa', 'petto', [0, 0.33, 0.09]);
    s.ell('radice', [0, 0.25, -0.12], [0.098, 0.090, 0.140], { c: 'pelo', k: 0.05 }); s.ell('petto', [0, 0.255, 0.03], [0.100, 0.100, 0.10], { c: 'pelo', k: 0.05 });
    // cappuccio: testa grande, bordo in rilievo attorno al muso nero
    s.ell('testa', [0, 0.49, 0.10], [0.215, 0.185, 0.175], { c: 'pelo', k: 0.04 }); s.ell('testa', [0, 0.465, 0.185], [0.158, 0.132, 0.105], { c: 'buio', k: 0.012 });
    s.sim(() => {
      s.orecchio('or$', 'testa', [0.125, 0.60, 0.08], [0.205, 0.885, 0.05], 0.092, 0.042, 2, { c: 'pelo', k: 0.035, conca: 0.3 }); s.macchia([0.170, 0.735, 0.105], [0.044, 0.105, 0.035], 'orecchio', { solo: 'pelo', rot: [0, 0, -15] });
      s.lama('testa', [0.15, 0.45, 0.08], [0.285, 0.40, 0.03], 0.065, 0.05, { profilo: 'fiamma', c: 'pelo', k: 0.04 }); s.lama('testa', [0.13, 0.39, 0.10], [0.225, 0.315, 0.07], 0.05, 0.045, { profilo: 'fiamma', c: 'peloC', k: 0.04 });
      s.toppa('occhio', 'testa', [0.066, 0.475, 0.285], [0.22, 0, 1], 0.017, 0.042, { disegno: 'luce' });
    });
    s.macchia([0, 0.66, 0.12], [0.09, 0.06, 0.12], 'peloC', { solo: 'pelo' }); s.macchia([0, 0.22, 0.12], [0.06, 0.09, 0.07], 'peloC', { solo: 'pelo' });
    s.sim(() => { s.zampa('zA$', 'petto', [0.064, 0.20, 0.06], [0.070, 0.11, 0.055], [0.070, 0.032, 0.065], [0.044, 0.036, 0.034], { c: 'pelo', piede: { r: [0.040, 0.031, 0.050], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.068, 0.20, -0.17], [0.080, 0.115, -0.155], [0.076, 0.032, -0.17], [0.058, 0.038, 0.034], { c: 'pelo', piede: { r: [0.040, 0.031, 0.050], c: 'zampe' } }); }); s.tinta({ f: (p) => p[1] - 0.05 }, 'zampe', 'pelo');
    s.coda('coda', 'radice', [[0, 0.29, -0.23], [0, 0.31, -0.35], [0, 0.42, -0.45], [0, 0.58, -0.44], [0, 0.72, -0.40], [0, 0.84, -0.44], [0, 0.88, -0.54], [0, 0.81, -0.59], [0, 0.77, -0.535]], [0.032, 0.036, 0.038, 0.038, 0.038, 0.040, 0.042, 0.040, 0.030], 7, { tratti: 28, c: (p, t) => (t < 0.12 ? 'pelo' : (t * 9) % 1 < 0.25 ? 'codaS' : 'coda'), k: 0.03 });
    s.toppa('bocca', 'testa', [0, 0.40, 0.28], [0, -0.1, 1], 0.012, 0.012, { disegno: 'nessuna' });
  },
};
export default [fumino, spettrino, gattombra];
