// Fiammino e la sua evoluzione, la Volpe di fuoco
const onde = (p, n, a, f = 0) => a * Math.sin(Math.atan2(p[0], p[2]) * n + p[1] * 9 + f);
const fuoco = (cx, cz, b, alt) => (p, t) => { const h = (p[1] - b) / alt + onde([p[0] - cx, p[1], p[2] - cz], 4, 0.07); return h < 0.22 ? 'cuore' : h < 0.52 ? 'giallo' : h < 0.80 ? 'arancio' : 'rosso'; };
const fuocoT = (p, t) => { const h = t + 0.06 * Math.sin(p[0] * 40 + p[1] * 33 + p[2] * 27); return h < 0.18 ? 'rosso' : h < 0.45 ? 'arancio' : h < 0.75 ? 'giallo' : 'arancio'; };

const fiammino = {
  id: 'fiammino', tipo: 'quadrupede', alto: 0.98, raggio: 0.27, passo: 0.017, tri: 2700, cubo: 0.026,
  colori: { pelo: '#fbe3a6', muso: '#fff3cf', cuore: '#fff0a0', giallo: '#ffc93a', arancio: '#ff8a2a', rosso: '#e2452a', collo: '#ee5a2c', zampe: '#8e2f2a', naso: '#5a2226', guance: '#ffb07c' },
  accesi: ['cuore', 'giallo', 'arancio', 'rosso'], occhio: { K: '#3a0f16', D: '#7a1a20', M: '#b8322c', L: '#f0703c', P: '#2a0a12' },
  anima: { passo: 0.42, salto: 0.5, testa: 0.6 },
  forma(s) {
    s.osso('radice', null, [0, 0.24, -0.04]); s.osso('petto', 'radice', [0, 0.25, 0.04]); s.osso('testa', 'petto', [0, 0.32, 0.09]);
    s.ell('radice', [0, 0.235, -0.10], [0.105, 0.10, 0.125], { c: 'pelo', k: 0.05 }); s.ell('petto', [0, 0.25, 0.03], [0.105, 0.105, 0.10], { c: 'pelo', k: 0.05 });
    // testa grande, guance morbide, musetto
    s.ell('testa', [0, 0.475, 0.12], [0.205, 0.175, 0.17], { c: 'pelo', k: 0.05 }); s.ell('testa', [0, 0.425, 0.20], [0.12, 0.08, 0.09], { c: 'muso', k: 0.05 }); s.ell('testa', [0, 0.45, 0.283], [0.020, 0.014, 0.016], { c: 'naso', k: 0.008 });
    s.sim(() => { s.ell('testa', [0.135, 0.42, 0.13], [0.075, 0.065, 0.075], { c: 'pelo', k: 0.05 }); s.lama('testa', [0.165, 0.50, 0.08], [0.285, 0.60, 0.02], 0.055, 0.035, { profilo: 'fiamma', c: 'arancio', k: 0.035, onda: 0.4 }); s.macchia([0.155, 0.425, 0.20], [0.036, 0.024, 0.06], 'guance', { solo: ['pelo', 'muso'] }); });
    // la fiamma al posto dei capelli: una goccia sola, con le punte che si arricciano
    s.osso('fiamma1', 'testa', [0, 0.60, 0.08]); s.osso('fiamma2', 'fiamma1', [0, 0.74, 0.05]); const F = fuoco(0, 0.07, 0.54, 0.46);
    s.ell('fiamma1', [0, 0.60, 0.075], [0.165, 0.11, 0.135], { c: F, k: 0.045, onda: 0.15 });
    s.tubo(['fiamma1', 'fiamma2'], [[0, 0.62, 0.075], [0.015, 0.74, 0.055], [-0.015, 0.86, 0.03], [0.035, 0.98, 0.045]], [0.135, 0.105, 0.055, 0.008], { c: F, k: 0.05, onda: (t) => 0.1 + t });
    s.sim((l) => { s.tubo(['fiamma1', 'fiamma2'], [[0.09, 0.60, 0.07], [0.165, 0.69, 0.055], [0.155, 0.79, 0.04], [0.205, 0.855, 0.04]], [0.07, 0.055, 0.03, 0.006], { c: F, k: 0.04, onda: (t) => 0.1 + t }); s.tubo(['fiamma1', 'fiamma2'], [[0.05, 0.60, 0.15], [0.075, 0.70, 0.165], [0.05, 0.775, 0.15], [0.082, 0.835, 0.16]], [0.055, 0.045, 0.024, 0.006], { c: F, k: 0.035, onda: (t) => 0.1 + t }); s.tubo('fiamma1', [[0.06, 0.60, -0.02], [0.095, 0.68, -0.06], [0.085, 0.76, -0.075]], [0.06, 0.04, 0.006], { c: F, k: 0.04, onda: (t) => t }); });
    // collare di ciuffi rossi
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); s.lama('petto', [x * 0.055, 0.315, 0.055 + z * 0.05], [x * 0.165, 0.235, 0.05 + z * 0.145], 0.05, 0.035, { profilo: 'fiamma', verso: [z, 0, -x], c: i % 2 ? 'collo' : 'arancio', k: 0.022 }); }
    s.sim(() => { s.zampa('zA$', 'petto', [0.068, 0.20, 0.06], [0.074, 0.11, 0.055], [0.076, 0.035, 0.065], [0.048, 0.040, 0.040], { c: 'pelo', piede: { r: [0.045, 0.034, 0.056], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.072, 0.20, -0.14], [0.084, 0.115, -0.13], [0.080, 0.035, -0.145], [0.060, 0.042, 0.040], { c: 'pelo', piede: { r: [0.045, 0.034, 0.056], c: 'zampe' } }); });
    s.tinta({ f: (p) => p[1] - 0.075 }, 'zampe', 'pelo');
    // coda: fiamma a S
    s.coda('coda', 'radice', [[0, 0.27, -0.19], [0, 0.32, -0.30], [0.03, 0.44, -0.37], [0.0, 0.55, -0.34], [-0.02, 0.64, -0.40], [0.01, 0.72, -0.44]], [0.035, 0.055, 0.075, 0.06, 0.032, 0.006], 4, { c: fuocoT, k: 0.03, onda: (t) => t * 0.8 });
    s.tubo(['coda3', 'coda4'], [[0.01, 0.46, -0.38], [0.02, 0.54, -0.45], [0, 0.61, -0.49]], [0.045, 0.028, 0.006], { c: 'arancio', k: 0.03, onda: (t) => 0.5 + t * 0.5 });
    s.sim(() => s.toppa('occhio', 'testa', [0.093, 0.492, 0.27], [0.34, 0.05, 1], 0.050, 0.060, { disegno: 'tondo' })); s.toppa('bocca', 'testa', [0, 0.408, 0.28], [0, -0.1, 1], 0.036, 0.026, { disegno: 'gatto' });
  },
};
const volpe = {
  id: 'volpe', tipo: 'quadrupede', alto: 1.3, raggio: 0.36, passo: 0.021, tri: 3000, cubo: 0.028,
  colori: { pelo: '#f59a3c', muso: '#fff1cf', cuore: '#fff0a0', giallo: '#ffc93a', arancio: '#ff8a2a', rosso: '#e2452a', dentro: '#a02c30', zampe: '#7a2630', naso: '#3a1620', petto: '#ffe6a8' },
  accesi: ['cuore', 'giallo', 'arancio', 'rosso'], occhio: { K: '#3a0f16', D: '#8a1e1c', M: '#d0452c', L: '#ffb04c', P: '#2a0a12' }, anima: { passo: 0.6, salto: 0.6, testa: 0.7 },
  forma(s) {
    s.osso('radice', null, [0, 0.40, -0.10]); s.osso('petto', 'radice', [0, 0.42, 0.08]); s.osso('testa', 'petto', [0, 0.60, 0.20]);
    s.ell('radice', [0, 0.385, -0.17], [0.13, 0.125, 0.18], { c: 'pelo', k: 0.06 }); s.ell('petto', [0, 0.41, 0.07], [0.145, 0.145, 0.16], { c: 'pelo', k: 0.06 }); s.cap('petto', [0, 0.47, 0.12], [0, 0.63, 0.20], 0.105, 0.095, { c: 'pelo', k: 0.05 });
    s.ell('testa', [0, 0.745, 0.23], [0.195, 0.165, 0.165], { c: 'pelo', k: 0.05 }); s.cap('testa', [0, 0.70, 0.33], [0, 0.675, 0.475], 0.080, 0.036, { c: 'muso', k: 0.055 }); s.ell('testa', [0, 0.695, 0.508], [0.022, 0.017, 0.017], { c: 'naso', k: 0.006 });
    s.sim(() => { s.lama('testa', [0.12, 0.72, 0.22], [0.255, 0.66, 0.15], 0.075, 0.05, { profilo: 'fiamma', c: 'muso', k: 0.04 }); s.orecchio('or$', 'testa', [0.115, 0.85, 0.19], [0.235, 1.115, 0.13], 0.092, 0.04, 2, { c: 'pelo', k: 0.03, conca: 0.35 }); s.macchia([0.178, 0.975, 0.195], [0.040, 0.105, 0.036], 'dentro', { solo: 'pelo', rot: [0, 0, -23] }); });
    const F = fuoco(0, 0.18, 0.84, 0.42); s.osso('fiamma1', 'testa', [0, 0.89, 0.18]); s.osso('fiamma2', 'fiamma1', [0, 1.02, 0.14]);
    s.tubo(['fiamma1', 'fiamma2'], [[0, 0.87, 0.22], [0.02, 1.00, 0.18], [-0.01, 1.12, 0.12], [0.035, 1.27, 0.12]], [0.085, 0.082, 0.05, 0.007], { c: F, k: 0.04, onda: (t) => 0.15 + t }); s.sim(() => s.tubo('fiamma1', [[0.03, 0.87, 0.14], [0.075, 0.97, 0.09], [0.055, 1.07, 0.05]], [0.065, 0.045, 0.006], { c: F, k: 0.04, onda: (t) => 0.2 + t }));
    for (let i = 0; i < 4; i++) { const t = i / 3; s.tubo(i < 2 ? 'testa' : 'petto', [[0, 0.80 - t * 0.29, 0.09 - t * 0.09], [0, 0.85 - t * 0.29, -0.01 - t * 0.10], [0, 0.91 - t * 0.30, -0.07 - t * 0.11]], [0.075, 0.052, 0.006], { c: (p, u) => (u < 0.35 ? 'giallo' : u < 0.7 ? 'arancio' : 'rosso'), k: 0.035, onda: (u) => u }); }
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42, x = Math.sin(a), z = Math.cos(a); s.lama('petto', [x * 0.08, 0.58, 0.13 + z * 0.07], [x * 0.19, 0.37 + Math.abs(i - 3) * 0.02, 0.12 + z * 0.15], 0.068, 0.045, { profilo: 'fiamma', verso: [z, 0, -x], c: 'petto', k: 0.03 }); }
    s.sim(() => { s.zampa('zA$', 'petto', [0.088, 0.35, 0.11], [0.092, 0.20, 0.09], [0.090, 0.045, 0.115], [0.064, 0.046, 0.040], { c: 'pelo', piede: { r: [0.050, 0.038, 0.066], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.092, 0.34, -0.24], [0.104, 0.20, -0.20], [0.094, 0.045, -0.25], [0.086, 0.050, 0.040], { c: 'pelo', piede: { r: [0.050, 0.038, 0.066], c: 'zampe' } }); });
    s.tinta({ f: (p) => p[1] - 0.14 + 0.02 * Math.sin(p[0] * 90 + p[2] * 70) }, 'zampe', 'pelo');
    s.coda('coda', 'radice', [[0, 0.42, -0.32], [0, 0.44, -0.47], [0.03, 0.60, -0.62], [0.0, 0.82, -0.62], [-0.03, 0.98, -0.70], [0.01, 1.14, -0.76]], [0.045, 0.095, 0.145, 0.118, 0.062, 0.007], 5, { c: fuocoT, k: 0.03, onda: (t) => t * 0.8 }); s.tubo(['coda3', 'coda4'], [[0.01, 0.64, -0.66], [0.02, 0.76, -0.79], [0, 0.88, -0.86]], [0.09, 0.052, 0.006], { c: 'arancio', k: 0.035, onda: (t) => 0.5 + t * 0.5 });
    s.sim(() => s.toppa('occhio', 'testa', [0.098, 0.765, 0.36], [0.42, 0.06, 1], 0.047, 0.058, { disegno: 'tondo' })); s.toppa('bocca', 'testa', [0, 0.648, 0.47], [0, -0.35, 1], 0.034, 0.024, { disegno: 'gatto' });
  },
};
export default [fiammino, volpe];
