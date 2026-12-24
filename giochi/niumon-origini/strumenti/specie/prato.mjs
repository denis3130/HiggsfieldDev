// Piumotto, Orecchiotto e Carbonchio
const piumotto = {
  id: 'piumotto', tipo: 'quadrupede', alto: 0.98, raggio: 0.29, passo: 0.018, tri: 2900, cubo: 0.026,
  colori: { pelo: '#cf9a66', peloC: '#f0cfa0', ciuffo: '#fff0d4', buio: '#4e3038', piuma: '#e0a468', piumaC: '#f4cb90', zampe: '#4e3038', naso: '#3a2028' },
  occhio: { K: '#2a1620', D: '#7a3a14', M: '#e08a1c', L: '#ffcf4c', P: '#2a1218' }, anima: { passo: 0.42, salto: 0.5, testa: 0.6 },
  forma(s) {
    s.osso('radice', null, [0, 0.24, -0.05]); s.osso('petto', 'radice', [0, 0.25, 0.04]); s.osso('testa', 'petto', [0, 0.32, 0.09]);
    s.ell('radice', [0, 0.245, -0.11], [0.102, 0.095, 0.135], { c: 'pelo', k: 0.05 }); s.ell('petto', [0, 0.25, 0.03], [0.105, 0.105, 0.10], { c: 'pelo', k: 0.05 }); s.macchia([0, 0.22, 0.12], [0.075, 0.10, 0.08], 'peloC', { solo: 'pelo' });
    s.ell('testa', [0, 0.465, 0.12], [0.205, 0.165, 0.170], { c: 'pelo', k: 0.05 }); s.ell('testa', [0, 0.415, 0.22], [0.13, 0.075, 0.085], { c: 'peloC', k: 0.05 }); s.ell('testa', [0, 0.435, 0.300], [0.017, 0.012, 0.014], { c: 'naso', k: 0.008 });
    for (const [x, z, y] of [[0, 0.24, 0.60], [0.055, 0.22, 0.60], [-0.055, 0.22, 0.60]]) s.lama('testa', [x * 0.4, 0.58, 0.05], [x * 1.4, y - 0.045, z + 0.02], 0.05, 0.04, { profilo: 'fiamma', c: 'ciuffo', k: 0.025 });
    s.sim(() => {
      // orecchie: tre piume sovrapposte, base scura
      const cp = (p, t) => (t < 0.30 + 0.05 * Math.sin(p[0] * 60) ? 'buio' : (Math.sin(p[0] * 45 - p[1] * 62) > 0.55 ? 'piumaC' : 'piuma'));
      s.orecchio('or$', 'testa', [0.105, 0.57, 0.07], [0.36, 0.93, -0.02], 0.098, 0.034, 3, { profilo: 'piuma', c: cp, k: 0.03, conca: 0.25, denti: 0.14, nDenti: 6, onda: (t) => t * 0.25 }); s.lama(['or$1', 'or$2'], [0.115, 0.55, 0.05], [0.42, 0.76, -0.06], 0.070, 0.030, { profilo: 'piuma', c: cp, k: 0.03, denti: 0.14, onda: (t) => t * 0.25 }); s.lama('or$1', [0.12, 0.52, 0.05], [0.36, 0.59, -0.05], 0.050, 0.028, { profilo: 'piuma', c: cp, k: 0.03, onda: (t) => t * 0.25 });
      s.lama('testa', [0.14, 0.43, 0.12], [0.265, 0.375, 0.06], 0.06, 0.045, { profilo: 'fiamma', c: 'peloC', k: 0.04 });
    });
    s.osso('ciuffo', 'testa', [0, 0.60, 0.04]); s.lama('ciuffo', [0, 0.58, 0.04], [0.02, 0.86, -0.08], 0.075, 0.034, { profilo: 'piuma', c: (p, t) => (t < 0.35 ? 'buio' : 'piuma'), k: 0.03, denti: 0.12, onda: (t) => t * 0.3 });
    s.osso('coda1', 'radice', [0, 0.28, -0.22]); s.osso('coda2', 'coda1', [0, 0.38, -0.34]); s.tubo(['coda1', 'coda2'], [[0, 0.28, -0.20], [0, 0.30, -0.31], [0, 0.42, -0.39], [0.01, 0.56, -0.42]], [0.04, 0.085, 0.080, 0.008], { c: (p, t) => (t < 0.22 ? 'buio' : t < 0.7 ? 'piuma' : 'piumaC'), k: 0.03, onda: (t) => t * 0.3 }); s.sim(() => { s.lama('coda2', [0.02, 0.34, -0.34], [0.12, 0.52, -0.40], 0.06, 0.04, { profilo: 'fiamma', c: 'piuma', k: 0.03, onda: (t) => t * 0.3 }); s.lama('coda1', [0.02, 0.28, -0.30], [0.08, 0.20, -0.41], 0.045, 0.035, { profilo: 'fiamma', c: 'buio', k: 0.03 }); });
    s.sim(() => { s.zampa('zA$', 'petto', [0.070, 0.20, 0.06], [0.078, 0.11, 0.055], [0.078, 0.034, 0.068], [0.048, 0.040, 0.038], { c: 'pelo', piede: { r: [0.044, 0.033, 0.055], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.072, 0.20, -0.16], [0.084, 0.115, -0.15], [0.080, 0.034, -0.165], [0.060, 0.042, 0.038], { c: 'pelo', piede: { r: [0.044, 0.033, 0.055], c: 'zampe' } }); }); s.tinta({ f: (p) => p[1] - 0.068 }, 'zampe', 'pelo');
    s.sim(() => { s.macchia([0.118, 0.47, 0.27], [0.062, 0.05, 0.06], 'buio', { solo: ['pelo', 'peloC'] }); s.toppa('occhio', 'testa', [0.100, 0.468, 0.265], [0.40, 0.08, 1], 0.052, 0.046, { disegno: 'fiero' }); }); s.toppa('bocca', 'testa', [0, 0.385, 0.30], [0, -0.15, 1], 0.034, 0.020, { disegno: 'linea' });
  },
};
const orecchiotto = {
  id: 'orecchiotto', tipo: 'quadrupede', alto: 1.08, raggio: 0.27, passo: 0.017, tri: 2500, cubo: 0.026,
  colori: { pelo: '#e9cda6', peloC: '#fbeacb', orecchio: '#c79a72', dentro: '#e8b094', coda: '#fff4e0', naso: '#8a5a54' },
  occhio: { K: '#2c2430', D: '#2c2430', M: '#e09a3c', L: '#ffd884', P: '#2c2430' }, anima: { passo: 0.5, salto: 1, testa: 0.6, balzi: 1 },
  forma(s) {
    s.osso('radice', null, [0, 0.20, -0.08]); s.osso('petto', 'radice', [0, 0.21, 0.03]); s.osso('testa', 'petto', [0, 0.29, 0.09]);
    s.ell('radice', [0, 0.215, -0.11], [0.120, 0.120, 0.150], { c: 'pelo', k: 0.05 }); s.ell('petto', [0, 0.215, 0.03], [0.098, 0.100, 0.10], { c: 'pelo', k: 0.05 }); s.macchia([0, 0.18, 0.12], [0.06, 0.10, 0.08], 'peloC', { solo: 'pelo' });
    s.ell('testa', [0, 0.435, 0.12], [0.185, 0.165, 0.175], { c: 'pelo', k: 0.05 }); s.ell('testa', [0, 0.385, 0.215], [0.115, 0.070, 0.080], { c: 'peloC', k: 0.05 }); s.ell('testa', [0, 0.412, 0.290], [0.016, 0.012, 0.012], { c: 'naso', k: 0.008 });
    s.sim(() => { s.orecchio('or$', 'testa', [0.070, 0.57, 0.08], [0.205, 1.05, -0.02], 0.080, 0.036, 3, { profilo: 'coniglio', c: (p, t) => (t < 0.2 ? 'pelo' : 'orecchio'), k: 0.03, conca: 0.35 }); s.macchia([0.143, 0.83, 0.070], [0.036, 0.17, 0.045], 'dentro', { solo: 'orecchio', rot: [-12, 0, -16] }); });
    s.osso('coda1', 'radice', [0, 0.27, -0.24]); s.ell('coda1', [0, 0.285, -0.285], [0.075, 0.075, 0.070], { c: 'coda', k: 0.015 }); for (const [x, y, z] of [[0.05, 0.32, -0.30], [-0.05, 0.31, -0.30], [0, 0.345, -0.27], [0.03, 0.25, -0.33], [-0.03, 0.26, -0.33]]) s.ell('coda1', [x, y, z], 0.036, { c: 'coda', k: 0.015 });
    s.sim(() => { s.zampa('zA$', 'petto', [0.062, 0.17, 0.07], [0.068, 0.09, 0.075], [0.066, 0.028, 0.095], [0.040, 0.034, 0.032], { c: 'pelo', piede: { r: [0.036, 0.028, 0.050], c: 'peloC' } }); s.zampa('zP$', 'radice', [0.090, 0.18, -0.14], [0.105, 0.095, -0.08], [0.098, 0.028, -0.13], [0.080, 0.048, 0.034], { c: 'pelo', piede: { r: [0.040, 0.028, 0.085], c: 'peloC', d: [0, 0, 0.035] } }); });
    s.sim(() => s.toppa('occhio', 'testa', [0.092, 0.450, 0.275], [0.40, 0.05, 1], 0.050, 0.058, { disegno: 'fessura' })); s.toppa('bocca', 'testa', [0, 0.368, 0.29], [0, -0.1, 1], 0.026, 0.020, { disegno: 'gatto' });
  },
};
const carbonchio = {
  id: 'carbonchio', tipo: 'quadrupede', alto: 1.0, raggio: 0.33, passo: 0.019, tri: 2900, cubo: 0.027,
  colori: { carbone: '#4a4254', carboneC: '#625870', carboneS: '#342c40', rosso: '#d8403c', rossoS: '#a02c38', brace: '#ff7a3a', unghie: '#e8584a' }, accesi: ['brace'],
  occhio: { K: '#1c1424', D: '#1c1424', M: '#e8803c', L: '#ffc46a', P: '#7a2c1c' }, anima: { passo: 0.40, salto: 0.3, testa: 0.5 },
  forma(s) {
    s.osso('radice', null, [0, 0.27, -0.06]); s.osso('petto', 'radice', [0, 0.27, 0.05]); s.osso('testa', 'petto', [0, 0.36, 0.12]);
    s.ell('radice', [0, 0.265, -0.12], [0.135, 0.130, 0.165], { c: 'carbone', k: 0.06 }); s.ell('petto', [0, 0.27, 0.04], [0.130, 0.130, 0.12], { c: 'carbone', k: 0.05 }); s.cap('petto', [0, 0.32, 0.08], [0, 0.42, 0.13], 0.10, 0.10, { c: 'carbone', k: 0.05 });
    s.ell('testa', [0, 0.505, 0.15], [0.185, 0.165, 0.180], { c: 'carbone', k: 0.05 }); s.ell('testa', [0, 0.445, 0.28], [0.145, 0.095, 0.125], { c: 'carbone', k: 0.06 }); s.macchia([0, 0.60, 0.20], [0.09, 0.06, 0.13], 'carboneC', { solo: 'carbone' }); s.macchia([0, 0.40, 0.36], [0.10, 0.05, 0.12], 'carboneC', { solo: 'carbone' });
    // creste rosse dalla fronte alla schiena
    const cr = (p, t) => (t < 0.3 ? 'rossoS' : 'rosso'); const S = [['testa', [0, 0.63, 0.17], [0, 0.90, 0.07], 0.085], ['testa', [0, 0.62, 0.08], [0, 0.80, -0.07], 0.080], ['petto', [0, 0.40, 0.00], [0, 0.65, -0.14], 0.075], ['radice', [0, 0.36, -0.09], [0, 0.55, -0.21], 0.065], ['radice', [0, 0.33, -0.18], [0, 0.46, -0.30], 0.050]];
    for (const [o, a, b, w] of S) s.lama(o, a, b, w, 0.042, { profilo: 'foglia', verso: [0, 0, 1], c: cr, k: 0.018 }); s.sim(() => { s.lama('testa', [0.075, 0.62, 0.13], [0.165, 0.79, 0.03], 0.058, 0.036, { profilo: 'foglia', verso: [0, 0, 1], c: cr, k: 0.018 }); s.lama('petto', [0.09, 0.36, -0.02], [0.17, 0.48, -0.12], 0.045, 0.03, { profilo: 'foglia', verso: [0, 0, 1], c: cr, k: 0.018 }); });
    s.coda('coda', 'radice', [[0, 0.27, -0.24], [0, 0.23, -0.38], [0, 0.25, -0.52], [0, 0.37, -0.61], [0, 0.53, -0.62], [0, 0.64, -0.57]], [0.10, 0.080, 0.062, 0.048, 0.034, 0.008], 5, { tratti: 22, c: (p, t) => (t > 0.45 && (t * 10) % 1 < 0.5 ? 'rosso' : 'carbone'), k: 0.05 }); s.lama('coda3', [0, 0.30, -0.53], [0, 0.42, -0.70], 0.04, 0.028, { profilo: 'foglia', verso: [0, 1, 0], c: cr, k: 0.015 });
    s.sim(() => { s.zampa('zA$', 'petto', [0.098, 0.21, 0.07], [0.112, 0.12, 0.075], [0.112, 0.036, 0.085], [0.060, 0.050, 0.048], { c: 'carbone', piede: { r: [0.054, 0.036, 0.064], c: 'carboneS' } }); s.zampa('zP$', 'radice', [0.102, 0.21, -0.18], [0.120, 0.12, -0.155], [0.114, 0.036, -0.175], [0.080, 0.054, 0.048], { c: 'carbone', piede: { r: [0.054, 0.036, 0.064], c: 'carboneS' } }); for (const [o, z] of [['zA$2', 0.155], ['zP$2', -0.105]]) for (const d of [-0.032, 0, 0.032]) s.ell(o, [0.112 + d, 0.022, z - Math.abs(d) * 0.35], [0.016, 0.018, 0.022], { c: 'unghie', k: 0.006 }); });
    s.sim(() => s.toppa('occhio', 'testa', [0.118, 0.515, 0.275], [0.62, 0.08, 1], 0.050, 0.060, { disegno: 'brace' })); s.toppa('bocca', 'testa', [0, 0.405, 0.41], [0, -0.1, 1], 0.055, 0.022, { disegno: 'linea' });
    s.sim(() => { s.macchia([0.13, 0.30, -0.10], [0.03, 0.022, 0.05], 'brace', { solo: 'carbone' }); s.macchia([0.125, 0.22, -0.20], [0.03, 0.018, 0.035], 'brace', { solo: 'carbone' }); });
  },
};
export default [piumotto, orecchiotto, carbonchio];
