// I Niumon nuovi di Origini: Gocciolo (acqua), Zollacorno (terra), Pinnotto (lago), Lanternino (luce), Cervento (vento, cavalcatura)
const gocciolo = {
  id: 'gocciolo', tipo: 'quadrupede', alto: 0.95, raggio: 0.27, passo: 0.017, tri: 2700, cubo: 0.025,
  colori: { blu: '#4aa6e0', bluS: '#2a6cb4', muso: '#eaf7ff', schiuma: '#ffffff', onda: '#5cc4ee', ondaC: '#a4e8fa', zampe: '#2a5a9c', naso: '#1c3a6a', guance: '#ffb4c0' },
  occhio: { K: '#0e1c3a', D: '#12386a', M: '#1c7ab8', L: '#6ce0f0', P: '#0a1430' }, anima: { passo: 0.42, salto: 0.5, testa: 0.6 },
  forma(s) {
    s.osso('radice', null, [0, 0.235, -0.05]); s.osso('petto', 'radice', [0, 0.245, 0.04]); s.osso('testa', 'petto', [0, 0.32, 0.09]);
    s.ell('radice', [0, 0.235, -0.11], [0.108, 0.102, 0.135], { c: 'blu', k: 0.05 }); s.ell('petto', [0, 0.245, 0.03], [0.108, 0.105, 0.10], { c: 'blu', k: 0.05 }); s.macchia([0, 0.17, 0.0], [0.075, 0.09, 0.22], 'muso', { solo: 'blu' });
    s.ell('testa', [0, 0.475, 0.12], [0.210, 0.175, 0.175], { c: 'blu', k: 0.05 }); s.ell('testa', [0, 0.425, 0.20], [0.150, 0.095, 0.105], { c: 'muso', k: 0.05 }); s.ell('testa', [0, 0.462, 0.300], [0.018, 0.013, 0.014], { c: 'naso', k: 0.008 }); s.macchia([0, 0.47, 0.30], [0.16, 0.085, 0.10], 'muso', { solo: 'blu' });
    // la cresta: un'onda che si arriccia in avanti, con la schiuma sul bordo
    const on = (p, t) => { const w = Math.sin(p[1] * 60 + p[2] * 40); return t > 0.80 ? 'schiuma' : t > 0.55 ? (w > 0.2 ? 'schiuma' : 'ondaC') : t > 0.3 ? (w > 0.5 ? 'ondaC' : 'onda') : 'onda'; };
    s.osso('onda1', 'testa', [0, 0.60, 0.05]); s.osso('onda2', 'onda1', [0, 0.78, -0.02]);
    s.tubo(['onda1', 'onda2'], [[0, 0.55, 0.00], [0, 0.70, -0.08], [0, 0.84, -0.05], [0, 0.915, 0.06], [0, 0.87, 0.165], [0, 0.785, 0.165], [0, 0.765, 0.105]], [0.120, 0.105, 0.088, 0.070, 0.052, 0.036, 0.018], { tratti: 24, c: on, k: 0.045, onda: (t) => t * 0.5 });
    s.sim(() => { s.tubo('onda1', [[0.075, 0.57, 0.04], [0.13, 0.67, 0.00], [0.145, 0.745, 0.06], [0.115, 0.735, 0.115]], [0.075, 0.058, 0.040, 0.014], { c: on, k: 0.04, onda: (t) => t * 0.5 }); s.orecchio('or$', 'testa', [0.165, 0.49, 0.08], [0.375, 0.57, -0.01], 0.085, 0.028, 2, { profilo: 'pinna', verso: [0, 1, 0], c: (p, t) => (Math.sin(t * 22) > 0.2 && t > 0.2 ? 'ondaC' : 'bluS'), k: 0.03, onda: (t) => t * 0.4 }); s.macchia([0.140, 0.425, 0.225], [0.034, 0.022, 0.05], 'guance', { solo: ['muso', 'blu'] }); });
    s.sim(() => { s.zampa('zA$', 'petto', [0.070, 0.20, 0.06], [0.078, 0.11, 0.055], [0.080, 0.034, 0.065], [0.050, 0.042, 0.040], { c: 'blu', piede: { r: [0.050, 0.030, 0.062], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.074, 0.20, -0.15], [0.086, 0.115, -0.14], [0.084, 0.034, -0.155], [0.062, 0.044, 0.040], { c: 'blu', piede: { r: [0.050, 0.030, 0.062], c: 'zampe' } }); }); s.tinta({ f: (p) => p[1] - 0.06 }, 'zampe', ['blu', 'muso']);
    s.coda('coda', 'radice', [[0, 0.26, -0.21], [0, 0.27, -0.32], [0, 0.36, -0.42], [0, 0.49, -0.42], [0, 0.55, -0.34], [0, 0.50, -0.285]], [0.055, 0.060, 0.070, 0.062, 0.044, 0.018], 4, { tratti: 20, c: on, k: 0.04, onda: (t) => t * 0.6 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); s.ell('petto', [x * 0.100, 0.315, 0.055 + z * 0.090], [0.040, 0.030, 0.040], { c: 'schiuma', k: 0.015 }); }
    s.sim(() => s.toppa('occhio', 'testa', [0.097, 0.490, 0.272], [0.36, 0.05, 1], 0.050, 0.060, { disegno: 'tondo' })); s.toppa('bocca', 'testa', [0, 0.408, 0.298], [0, -0.1, 1], 0.036, 0.028, { disegno: 'gatto' });
  },
};
const zollacorno = {
  id: 'zollacorno', tipo: 'quadrupede', alto: 1.45, raggio: 0.62, passo: 0.030, tri: 3000, cubo: 0.040,
  colori: { terra: '#8a5c3c', terraC: '#ad7c50', terraS: '#5e3c30', roccia: '#9a948e', rocciaC: '#c4beb2', erba: '#6cae3c', erbaC: '#a0d050', muso: '#c49a72', corno: '#efe2c0', cornoS: '#c0a27a', zampe: '#4a3430' },
  occhio: { K: '#24141a', D: '#5a1c14', M: '#d84a1c', L: '#ffb23c', P: '#24101a' }, anima: { passo: 0.72, salto: 0.25, testa: 0.6, pesante: 1 },
  forma(s) {
    s.osso('radice', null, [0, 0.58, -0.20]); s.osso('petto', 'radice', [0, 0.62, 0.12]); s.osso('testa', 'petto', [0, 0.66, 0.42]);
    s.ell('radice', [0, 0.60, -0.28], [0.330, 0.310, 0.380], { c: 'terra', k: 0.12 }); s.ell('petto', [0, 0.70, 0.12], [0.390, 0.380, 0.360], { c: 'terra', k: 0.12 }); s.macchia([0, 0.36, -0.05], [0.28, 0.16, 0.55], 'terraC', { solo: 'terra' });
    // testa bassa da cinghiale, grugno, corno di roccia
    s.ell('testa', [0, 0.64, 0.56], [0.255, 0.235, 0.250], { c: 'terra', k: 0.10 }); s.cap('testa', [0, 0.575, 0.68], [0, 0.535, 0.88], 0.150, 0.115, { c: 'muso', k: 0.07 }); s.ell('testa', [0, 0.555, 0.985], [0.095, 0.070, 0.030], { c: 'terraS', k: 0.02 });
    s.tubo('testa', [[0, 0.74, 0.78], [0, 0.90, 0.92], [0, 1.08, 0.96], [0, 1.24, 0.90]], [0.105, 0.080, 0.050, 0.012], { c: (p, t) => (t < 0.18 ? 'roccia' : (t * 7) % 1 < 0.3 ? 'cornoS' : 'corno'), k: 0.03 });
    s.sim(() => {
      s.tubo('testa', [[0.110, 0.50, 0.80], [0.200, 0.50, 0.88], [0.225, 0.60, 0.93], [0.205, 0.69, 0.90]], [0.046, 0.042, 0.030, 0.008], { c: 'corno', k: 0.02 }); s.orecchio('or$', 'testa', [0.185, 0.80, 0.46], [0.40, 0.90, 0.36], 0.085, 0.045, 1, { c: 'terraS', k: 0.03, conca: 0.3 });
      s.zampa('zA$', 'petto', [0.215, 0.50, 0.22], [0.235, 0.28, 0.24], [0.230, 0.075, 0.24], [0.155, 0.110, 0.098], { c: 'terra', piede: { r: [0.110, 0.075, 0.122], c: 'zampe' } }); s.zampa('zP$', 'radice', [0.200, 0.48, -0.40], [0.225, 0.28, -0.36], [0.215, 0.075, -0.42], [0.175, 0.110, 0.092], { c: 'terra', piede: { r: [0.105, 0.075, 0.115], c: 'zampe' } });
      s.toppa('occhio', 'testa', [0.165, 0.695, 0.72], [0.75, 0.10, 1], 0.068, 0.060, { disegno: 'fiero' });
    }); s.tinta({ f: (p) => p[1] - 0.11 }, 'zampe', 'terra');
    // zolla sulla schiena: lastre di roccia e ciuffi d'erba
    for (const [o, x, y, z, r, a] of [['petto', 0, 1.02, 0.12, 0.20, 0], ['petto', 0.22, 0.94, 0.06, 0.15, -30], ['petto', -0.22, 0.94, 0.08, 0.15, 30], ['radice', 0, 0.88, -0.24, 0.19, 0], ['radice', 0.19, 0.80, -0.30, 0.14, -32], ['radice', -0.19, 0.80, -0.28, 0.14, 32], ['radice', 0, 0.76, -0.52, 0.14, 0]]) s.box(o, [x, y, z], [r, r * 0.42, r * 0.95], 0.035, { c: (p) => (p[1] > y + r * 0.18 ? 'rocciaC' : 'roccia'), k: 0.03, rot: [a ? 0 : -6, x * 60, a] });
    let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const z = 0.26 - rnd() * 0.85, x = (rnd() - 0.5) * 0.46, o = z > -0.08 ? 'petto' : 'radice', y = (z > -0.08 ? 1.03 : 0.90) - Math.abs(x) * 0.42 - Math.max(0, -z - 0.3) * 0.5; s.lama(o, [x, y - 0.06, z], [x * 1.25 + (rnd() - 0.5) * 0.08, y + 0.10 + rnd() * 0.10, z + (rnd() - 0.6) * 0.10], 0.040, 0.026, { profilo: 'ciocca', c: rnd() > 0.45 ? 'erba' : 'erbaC', k: 0.012, onda: (t) => t * 0.5 }); }
    s.coda('coda', 'radice', [[0, 0.64, -0.62], [0, 0.60, -0.76], [0, 0.48, -0.84], [0, 0.40, -0.86]], [0.050, 0.040, 0.045, 0.012], 2, { c: (p, t) => (t > 0.55 ? 'erba' : 'terraS'), k: 0.03 }); s.toppa('bocca', 'testa', [0, 0.475, 0.94], [0, -0.35, 1], 0.080, 0.036, { disegno: 'linea' });
  },
};
const pinnotto = {
  id: 'pinnotto', tipo: 'fluttua', alto: 1.0, raggio: 0.36, passo: 0.021, tri: 2600, cubo: 0.029,
  colori: { verde: '#3cb4a4', verdeS: '#23786e', pancia: '#f4f0cc', pinna: '#f08a5c', pinnaS: '#c85a4c', macchia: '#9ce4c8', guance: '#ffb09a' },
  occhio: { K: '#10282c', D: '#174a4c', M: '#1e8a80', L: '#9cf0c0', P: '#0a1c20' }, anima: { quota: 0, testa: 0.7, nuota: 1 },
  forma(s) {   // un piccolo drago di lago: collo a S, pinne a ventaglio, coda a mezzaluna
    s.osso('radice', null, [0, 0.20, -0.08]); s.osso('collo', 'radice', [0, 0.27, 0.12]); s.osso('testa', 'collo', [0, 0.56, 0.17]);
    s.ell('radice', [0, 0.20, -0.08], [0.205, 0.170, 0.290], { c: 'verde', k: 0.07 }); s.macchia([0, 0.07, 0.02], [0.17, 0.12, 0.32], 'pancia', { solo: 'verde' });
    s.tubo(['radice', 'collo'], [[0, 0.24, 0.08], [0, 0.36, 0.20], [0, 0.48, 0.19], [0, 0.60, 0.17]], [0.130, 0.100, 0.085, 0.090], { c: (p) => (p[2] > 0.235 ? 'pancia' : 'verde'), k: 0.06 });
    s.ell('testa', [0, 0.70, 0.21], [0.175, 0.145, 0.165], { c: 'verde', k: 0.05 }); s.ell('testa', [0, 0.655, 0.32], [0.125, 0.075, 0.090], { c: 'pancia', k: 0.05 });
    s.sim(() => { s.orecchio('or$', 'testa', [0.130, 0.72, 0.16], [0.335, 0.86, 0.04], 0.105, 0.026, 2, { profilo: 'pinna', verso: [0, 1, 0], c: (p, t) => (Math.sin(t * 24) > 0.4 ? 'pinnaS' : 'pinna'), k: 0.03, onda: (t) => t * 0.4 }); s.osso('pi$', 'radice', [0.16, 0.18, 0.06]); s.lama('pi$', [0.14, 0.18, 0.05], [0.42, 0.06, -0.04], 0.110, 0.034, { profilo: 'pinna', verso: [0, 0, 1], c: (p, t) => (Math.sin(t * 20) > 0.5 && t > 0.3 ? 'pinnaS' : t > 0.3 ? 'pinna' : 'verde'), k: 0.04 }); s.osso('pd$', 'radice', [0.13, 0.15, -0.24]); s.lama('pd$', [0.11, 0.15, -0.24], [0.30, 0.06, -0.36], 0.075, 0.030, { profilo: 'pinna', verso: [0, 0, 1], c: (p, t) => (t > 0.3 ? 'pinna' : 'verde'), k: 0.04 }); s.macchia([0.140, 0.655, 0.315], [0.030, 0.020, 0.05], 'guance', { solo: ['verde', 'pancia'] }); });
    s.lama('testa', [0, 0.80, 0.22], [0, 0.99, 0.06], 0.075, 0.026, { profilo: 'pinna', verso: [0, 0, 1], c: (p, t) => (Math.sin(t * 20) > 0.4 ? 'pinnaS' : 'pinna'), k: 0.025, onda: (t) => t * 0.3 }); s.lama('radice', [0, 0.32, -0.02], [0, 0.54, -0.20], 0.110, 0.028, { profilo: 'pinna', verso: [0, 0, 1], c: (p, t) => (Math.sin(t * 20) > 0.4 ? 'pinnaS' : 'pinna'), k: 0.03, onda: (t) => t * 0.3 });
    s.coda('coda', 'radice', [[0, 0.20, -0.32], [0, 0.18, -0.48], [0, 0.21, -0.62], [0, 0.26, -0.72]], [0.105, 0.070, 0.045, 0.030], 3, { c: 'verde', k: 0.06 }); s.sim(() => s.lama('coda3', [0, 0.24, -0.68], [0.20, 0.36, -0.86], 0.075, 0.026, { profilo: 'pinna', verso: [0, 1, 0], c: 'pinna', k: 0.03, onda: (t) => t * 0.4 }));
    for (const [x, y, z, r] of [[0.12, 0.33, -0.08, 0.035], [-0.13, 0.32, -0.16, 0.04], [0.09, 0.34, -0.22, 0.03], [-0.06, 0.36, -0.03, 0.025], [0.07, 0.83, 0.20, 0.028], [-0.08, 0.82, 0.24, 0.026]]) s.macchia([x, y, z], r, 'macchia', { solo: 'verde' });
    s.sim(() => s.toppa('occhio', 'testa', [0.090, 0.718, 0.345], [0.42, 0.05, 1], 0.047, 0.056, { disegno: 'dolce' })); s.toppa('bocca', 'testa', [0, 0.632, 0.40], [0, -0.1, 1], 0.036, 0.024, { disegno: 'sorriso' });
  },
};
const lanternino = {
  id: 'lanternino', tipo: 'fluttua', alto: 0.95, raggio: 0.28, passo: 0.017, tri: 2500, cubo: 0.025,
  colori: { crema: '#fff2c4', cremaS: '#e8cc86', luce: '#ffe25c', luceC: '#fff8b0', guscio: '#7a5a8c', guscioS: '#54407a', ala: '#ffd6e4', alaS: '#f0a0c8', antenna: '#54407a' }, accesi: ['luce', 'luceC'],
  occhio: { K: '#2a1c3c', D: '#3c2a54', M: '#7a5a9c', L: '#e0b8f0', P: '#1a1028' }, anima: { quota: 0.42, testa: 0.5, ali: 1 },
  forma(s) {   // una falena-lanterna: la pancia e' il lume
    s.osso('radice', null, [0, 0.34, 0]); s.osso('testa', 'radice', [0, 0.44, 0.02]); s.osso('lume', 'radice', [0, 0.30, -0.03]);
    s.ell('radice', [0, 0.36, -0.01], [0.105, 0.080, 0.095], { c: 'crema', k: 0.03 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.ell('radice', [Math.sin(a) * 0.085, 0.395, Math.cos(a) * 0.08], [0.042, 0.034, 0.042], { c: 'crema', k: 0.015 }); }
    s.ell('testa', [0, 0.535, 0.04], [0.175, 0.148, 0.150], { c: 'crema', k: 0.04 }); s.macchia([0, 0.63, -0.02], [0.13, 0.08, 0.14], 'cremaS', { solo: 'crema' });
    s.ell('lume', [0, 0.195, -0.03], [0.125, 0.150, 0.120], { c: (p) => { const k = Math.sin(Math.atan2(p[0], p[2] + 0.03) * 4); return k > 0.86 ? 'guscio' : p[1] > 0.16 && p[1] < 0.24 ? 'luceC' : 'luce'; }, k: 0.02 }); s.riv('lume', [0, 0.30, -0.03], [[0, 0.0], [0.105, 0.0], [0.115, 0.03], [0.07, 0.06], [0, 0.07]], 0.012, { c: 'guscio', k: 0.012 }); s.riv('lume', [0, 0.045, -0.03], [[0, -0.02], [0.045, -0.01], [0.075, 0.03], [0, 0.035]], 0.012, { c: 'guscioS', k: 0.012 });
    s.sim(() => {
      s.osso('an$1', 'testa', [0.055, 0.66, 0.06]); s.osso('an$2', 'an$1', [0.10, 0.78, 0.06]); s.tubo(['an$1', 'an$2'], [[0.050, 0.65, 0.06], [0.085, 0.76, 0.05], [0.140, 0.83, 0.07], [0.175, 0.80, 0.11]], [0.014, 0.012, 0.012, 0.014], { c: 'antenna', k: 0.01 }); s.ell('an$2', [0.178, 0.79, 0.118], 0.034, { c: 'luce', k: 0.008 });
      s.osso('al$1', 'radice', [0.07, 0.40, -0.08]); s.osso('al$2', 'al$1', [0.22, 0.50, -0.13]); s.lama(['al$1', 'al$2'], [0.05, 0.40, -0.08], [0.43, 0.66, -0.17], 0.140, 0.020, { profilo: 'piuma', verso: [0.5, -0.7, 0], c: (p, t) => (t > 0.86 || Math.abs(t - 0.55) < 0.05 ? 'alaS' : 'ala'), k: 0.012, onda: (t) => t * 0.3 }); s.lama('al$1', [0.05, 0.37, -0.08], [0.30, 0.20, -0.14], 0.090, 0.018, { profilo: 'piuma', verso: [0.7, 0.7, 0], c: (p, t) => (t > 0.82 ? 'alaS' : 'ala'), k: 0.012, onda: (t) => t * 0.3 }); s.osso('br$', 'radice', [0.07, 0.35, 0.05]); s.cap('br$', [0.070, 0.35, 0.05], [0.110, 0.29, 0.085], 0.026, 0.020, { c: 'antenna', k: 0.015 });
      s.toppa('occhio', 'testa', [0.077, 0.545, 0.18], [0.36, 0.05, 1], 0.046, 0.054, { disegno: 'tondo' });
    }); s.toppa('bocca', 'testa', [0, 0.475, 0.185], [0, -0.1, 1], 0.026, 0.020, { disegno: 'gatto' });
  },
};
const cervento = {
  id: 'cervento', tipo: 'quadrupede', alto: 2.3, raggio: 0.62, passo: 0.034, tri: 3200, cubo: 0.042,
  colori: { manto: '#8fc4e4', mantoC: '#d8f0fa', mantoS: '#5c90c0', nube: '#ffffff', nubeS: '#dcecf8', corno: '#f4e6b8', cornoS: '#d0b078', zampe: '#3e6a9c', naso: '#24406a', verde: '#8ce0c4' }, accesi: ['verde'],
  occhio: { K: '#14284a', D: '#1c3c68', M: '#2c8a9c', L: '#a4f4e0', P: '#0c1a34' }, anima: { passo: 1.15, salto: 0.9, testa: 0.8 },
  forma(s) {
    s.osso('radice', null, [0, 1.02, -0.30]); s.osso('petto', 'radice', [0, 1.05, 0.15]); s.osso('collo', 'petto', [0, 1.18, 0.36]); s.osso('testa', 'collo', [0, 1.62, 0.58]);
    s.ell('radice', [0, 1.02, -0.36], [0.215, 0.225, 0.330], { c: 'manto', k: 0.12 }); s.ell('petto', [0, 1.04, 0.14], [0.225, 0.265, 0.330], { c: 'manto', k: 0.12 }); s.macchia([0, 0.82, -0.05], [0.20, 0.14, 0.65], 'mantoC', { solo: 'manto' });
    s.tubo(['petto', 'collo', 'testa'], [[0, 1.12, 0.30], [0, 1.30, 0.46], [0, 1.48, 0.54], [0, 1.62, 0.60]], [0.190, 0.145, 0.115, 0.115], { c: 'manto', k: 0.09 });
    s.ell('testa', [0, 1.70, 0.64], [0.150, 0.145, 0.165], { c: 'manto', k: 0.06 }); s.cap('testa', [0, 1.655, 0.76], [0, 1.60, 0.93], 0.088, 0.058, { c: 'mantoC', k: 0.05 }); s.ell('testa', [0, 1.615, 0.985], [0.040, 0.030, 0.024], { c: 'naso', k: 0.012 });
    s.sim(() => {
      s.orecchio('or$', 'testa', [0.120, 1.76, 0.56], [0.335, 1.84, 0.46], 0.070, 0.038, 1, { c: 'manto', k: 0.03, conca: 0.35 });
      // corna a voluta, come folate
      s.tubo('testa', [[0.060, 1.80, 0.60], [0.150, 1.98, 0.50], [0.290, 2.10, 0.44], [0.365, 2.26, 0.50], [0.300, 2.38, 0.57], [0.215, 2.33, 0.56], [0.235, 2.255, 0.535]], [0.042, 0.040, 0.036, 0.034, 0.030, 0.024, 0.014], { tratti: 26, c: (p, t) => (t > 0.78 ? 'verde' : (t * 9) % 1 < 0.22 ? 'cornoS' : 'corno'), k: 0.02 }); s.tubo('testa', [[0.180, 2.01, 0.48], [0.215, 2.10, 0.60], [0.200, 2.21, 0.67], [0.155, 2.20, 0.66]], [0.032, 0.028, 0.024, 0.012], { c: 'corno', k: 0.02 });
      s.zampa('zA$', 'petto', [0.125, 0.88, 0.24], [0.130, 0.48, 0.25], [0.130, 0.075, 0.23], [0.098, 0.060, 0.044], { c: 'manto', piede: { r: [0.060, 0.070, 0.078], c: 'zampe', d: [0, -0.01, 0.015] } }); s.zampa('zP$', 'radice', [0.130, 0.90, -0.48], [0.145, 0.50, -0.42], [0.140, 0.075, -0.52], [0.140, 0.064, 0.044], { c: 'manto', piede: { r: [0.060, 0.070, 0.078], c: 'zampe', d: [0, -0.01, 0.015] } });
      for (const [o, z] of [['zA$2', 0.235], ['zP$2', -0.50]]) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; s.ell(o, [0.133 + Math.sin(a) * 0.045, 0.185, z + Math.cos(a) * 0.045], [0.042, 0.050, 0.042], { c: 'nube', k: 0.02 }); }
      s.toppa('occhio', 'testa', [0.108, 1.715, 0.755], [0.78, 0.05, 1], 0.050, 0.060, { disegno: 'dolce' });
    }); s.tinta({ f: (p) => p[1] - 0.16 }, 'zampe', 'manto');
    // collare e coda di nuvola
    for (let i = 0; i < 16; i++) { const a = (i / 8) * Math.PI * 2, r = i < 8 ? 0.150 : 0.185, y = i < 8 ? 1.34 : 1.18, z = i < 8 ? 0.47 : 0.37; s.ell(i < 8 ? 'collo' : 'petto', [Math.sin(a) * r, y - Math.cos(a) * 0.10, z + Math.cos(a) * r * 0.8], [0.082, 0.078, 0.082], { c: (p) => (p[1] < y - 0.08 ? 'nubeS' : 'nube'), k: 0.03, onda: 0.15 }); }
    s.osso('coda1', 'radice', [0, 1.10, -0.66]); s.osso('coda2', 'coda1', [0, 1.10, -0.86]); for (const [o, x, y, z, r] of [['coda1', 0, 1.10, -0.70, 0.085], ['coda1', 0, 1.13, -0.82, 0.115], ['coda2', 0.05, 1.18, -0.95, 0.125], ['coda2', -0.06, 1.10, -0.96, 0.110], ['coda2', 0, 1.23, -1.06, 0.095], ['coda2', 0.03, 1.33, -1.10, 0.060]]) s.ell(o, [x, y, z], r, { c: (p) => (p[1] < y - r * 0.4 ? 'nubeS' : 'nube'), k: 0.04, onda: 0.3 });
    for (let i = 0; i < 6; i++) { const t = i / 5; s.ell(t < 0.5 ? 'collo' : 'petto', [0, 1.62 - t * 0.30, 0.50 - t * 0.24], [0.062, 0.070, 0.070], { c: 'nube', k: 0.03, onda: 0.2 }); }
    s.toppa('bocca', 'testa', [0, 1.565, 0.96], [0, -0.35, 1], 0.045, 0.026, { disegno: 'linea' });
  },
};
export default [gocciolo, zollacorno, pinnotto, lanternino, cervento];
