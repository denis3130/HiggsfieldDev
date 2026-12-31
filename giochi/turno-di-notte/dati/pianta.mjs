// Pianta dell'ospedale. Metri. x = est, z = sud, y = alto (come three.js visto dall'alto). In Blender: (x, -z, y).
// Le stanze sono rettangoli sulla mezzeria dei muri. `strumenti/genera_mappa.mjs` ne ricava muri e solidi (dati/mappa.json).
// giro: gradi attorno a y come `rotation.y` di three.js; il davanti di un oggetto guarda verso +z quando giro = 0 (90 = est, 180 = nord, -90 = ovest).

export const stanze = [
  { id: 'atrio', nome: 'Pronto soccorso', x0: -10, z0: 0, x1: 10, z1: 11, h: 3.6 },
  { id: 'corridoio', nome: 'Corridoio', x0: -1.8, z0: -16, x1: 1.8, z1: 0, h: 2.8 },
  { id: 'ambulatorio', nome: 'Ambulatorio', x0: 1.8, z0: -7.5, x1: 10, z1: 0, h: 2.8 },
  { id: 'radiologia', nome: 'Radiologia', x0: 1.8, z0: -16, x1: 10, z1: -7.5, h: 2.8 },
  { id: 'caldaia', nome: 'Locale tecnico', x0: -10, z0: -7, x1: -1.8, z1: 0, h: 3.2 },
  { id: 'farmacia', nome: 'Farmacia', x0: -10, z0: -16, x1: -1.8, z1: -7, h: 2.8 },
  { id: 'trasversale', nome: 'Corridoio nord', x0: -10, z0: -19.6, x1: 10, z1: -16, h: 2.8 },
  { id: 'degenza', nome: 'Degenza', x0: -13, z0: -30, x1: 1, z1: -19.6, h: 3.2 },
  { id: 'operatoria', nome: 'Sala operatoria', x0: 1, z0: -30, x1: 10, z1: -19.6, h: 3.2 },
];

// asse: direzione in cui corre il muro ('x' = muro est-ovest a quota z; 'z' = muro nord-sud a quota x). x,z = centro dell'apertura.
export const aperture = [
  // porte (si aprono coi punti; costo 0 = varco sempre libero)
  { id: 'p_corridoio', tipo: 'porta', stile: 'doppia_oblo', asse: 'x', x: 0, z: 0, l: 2.0, h: 2.2, costo: 750 },
  { id: 'p_ambulatorio', tipo: 'porta', stile: 'singola', asse: 'x', x: 6.4, z: 0, l: 1.3, h: 2.2, costo: 750 },
  { id: 'p_caldaia', tipo: 'porta', stile: 'metallo', asse: 'x', x: -6.4, z: 0, l: 1.3, h: 2.2, costo: 1000 },
  { id: 'v_nord', tipo: 'varco', stile: 'arco', asse: 'x', x: 0, z: -16, l: 2.6, h: 2.4, costo: 0 },
  { id: 'p_radiologia_s', tipo: 'porta', stile: 'singola', asse: 'x', x: 6.0, z: -7.5, l: 1.3, h: 2.2, costo: 1000 },
  { id: 'p_radiologia_n', tipo: 'porta', stile: 'singola', asse: 'x', x: 6.0, z: -16, l: 1.3, h: 2.2, costo: 1000 },
  { id: 'p_farmacia_s', tipo: 'porta', stile: 'metallo', asse: 'x', x: -6.0, z: -7, l: 1.3, h: 2.2, costo: 750 },
  { id: 'p_farmacia_n', tipo: 'porta', stile: 'singola', asse: 'x', x: -6.0, z: -16, l: 1.3, h: 2.2, costo: 1000 },
  { id: 'p_degenza', tipo: 'porta', stile: 'doppia_oblo', asse: 'x', x: -5.0, z: -19.6, l: 2.0, h: 2.2, costo: 1250 },
  { id: 'p_operatoria', tipo: 'porta', stile: 'doppia_oblo', asse: 'x', x: 6.0, z: -19.6, l: 2.0, h: 2.2, costo: 1500 },
  { id: 'p_scambio', tipo: 'porta', stile: 'doppia_oblo', asse: 'z', x: 1, z: -25, l: 1.8, h: 2.2, costo: 1000 },
  // entrate degli zombie: finestre sbarrate con assi (davanzale d, luce alta h)
  { id: 'e_ingresso', tipo: 'entrata', stile: 'ingresso_vetrato', asse: 'x', x: 0, z: 11, l: 3.2, h: 2.5, d: 0, assi: 6 },
  { id: 'e_atrio_so', tipo: 'entrata', stile: 'finestra', asse: 'x', x: -6.5, z: 11, l: 2.2, h: 1.5, d: 0.85, assi: 6 },
  { id: 'e_atrio_se', tipo: 'entrata', stile: 'finestra', asse: 'x', x: 6.5, z: 11, l: 2.2, h: 1.5, d: 0.85, assi: 6 },
  { id: 'e_atrio_o', tipo: 'entrata', stile: 'finestra', asse: 'z', x: -10, z: 6.5, l: 1.8, h: 1.5, d: 0.85, assi: 6 },
  { id: 'e_atrio_e', tipo: 'entrata', stile: 'finestra', asse: 'z', x: 10, z: 6.5, l: 1.8, h: 1.5, d: 0.85, assi: 6 },
  { id: 'e_ambulatorio', tipo: 'entrata', stile: 'finestra', asse: 'z', x: 10, z: -3.8, l: 1.6, h: 1.4, d: 0.85, assi: 6 },
  { id: 'e_radiologia', tipo: 'entrata', stile: 'finestra', asse: 'z', x: 10, z: -12, l: 1.6, h: 1.4, d: 0.85, assi: 6 },
  { id: 'e_caldaia', tipo: 'entrata', stile: 'grata', asse: 'z', x: -10, z: -2.6, l: 1.6, h: 1.5, d: 0.6, assi: 6 },
  { id: 'e_farmacia', tipo: 'entrata', stile: 'finestra', asse: 'z', x: -10, z: -12.6, l: 1.6, h: 1.4, d: 0.85, assi: 6 },
  { id: 'e_nord_o', tipo: 'entrata', stile: 'finestra', asse: 'z', x: -10, z: -17.8, l: 1.8, h: 1.6, d: 0.7, assi: 6 },
  { id: 'e_nord_e', tipo: 'entrata', stile: 'finestra', asse: 'z', x: 10, z: -17.8, l: 1.8, h: 1.6, d: 0.7, assi: 6 },
  { id: 'e_degenza_1', tipo: 'entrata', stile: 'finestra', asse: 'x', x: -10.5, z: -30, l: 1.8, h: 1.7, d: 0.8, assi: 6 },
  { id: 'e_degenza_2', tipo: 'entrata', stile: 'finestra', asse: 'x', x: -1.6, z: -30, l: 1.8, h: 1.7, d: 0.8, assi: 6 },
  { id: 'e_degenza_o', tipo: 'entrata', stile: 'finestra', asse: 'z', x: -13, z: -25, l: 1.8, h: 1.7, d: 0.8, assi: 6 },
  { id: 'e_operatoria', tipo: 'entrata', stile: 'finestra', asse: 'z', x: 10, z: -26, l: 1.6, h: 1.4, d: 0.95, assi: 6 },
  // finestre chiuse: danno solo luce (luna, lampi)
  { id: 'f_degenza_3', tipo: 'finestra', stile: 'finestra', asse: 'x', x: -7.5, z: -30, l: 1.8, h: 1.7, d: 0.8 },
  { id: 'f_degenza_4', tipo: 'finestra', stile: 'finestra', asse: 'x', x: -4.5, z: -30, l: 1.8, h: 1.7, d: 0.8 },
  { id: 'f_ambulatorio', tipo: 'finestra', stile: 'finestra', asse: 'z', x: 10, z: -1.6, l: 1.2, h: 1.4, d: 0.85 },
];

export const interazioni = [
  { id: 'distributore', tipo: 'distributore', stanza: 'atrio', x: -9.45, z: 2.6, giro: 90, costo: 950 },
  { id: 'm_pompa', tipo: 'arma_muro', arma: 'pompa', stanza: 'atrio', x: 9.8, z: 3.0, giro: -90, costo: 1000 },
  { id: 'm_mitra', tipo: 'arma_muro', arma: 'mitra', stanza: 'corridoio', x: -1.7, z: -9, giro: 90, costo: 1300 },
  { id: 'm_fucile', tipo: 'arma_muro', arma: 'fucile', stanza: 'degenza', x: 0.9, z: -21.6, giro: -90, costo: 1800 },
  { id: 'generatore', tipo: 'generatore', stanza: 'caldaia', x: -8.6, z: -5.4, giro: 90, costo: 0 },
  { id: 'fl_morfina', tipo: 'flebo', quale: 'morfina', stanza: 'trasversale', x: 0.4, z: -19.3, giro: 0, costo: 2500 },
  { id: 'fl_adrenalina', tipo: 'flebo', quale: 'adrenalina', stanza: 'radiologia', x: 2.6, z: -8.0, giro: 180, costo: 3000 },
  { id: 'fl_ossigeno', tipo: 'flebo', quale: 'ossigeno', stanza: 'farmacia', x: -2.4, z: -7.6, giro: 180, costo: 2000 },
  { id: 'fl_caffeina', tipo: 'flebo', quale: 'caffeina', stanza: 'degenza', x: -12.5, z: -20.4, giro: 90, costo: 2000 },
  { id: 'tavolo', tipo: 'tavolo_operatorio', stanza: 'operatoria', x: 5.5, z: -25.6, giro: 0, costo: 5000 },
];

// luci della corrente (strato «neon»): sf = quanto sfarfalla (0 mai, 1 quasi rotta); emergenza = accesa anche prima del generatore
const griglia = (stanza, tipo, xs, zs, sf = {}, extra = {}) => xs.flatMap((x, i) => zs.map((z, j) => ({ stanza, tipo, x, z, sf: sf[`${i},${j}`] ?? 0, ...extra })));
export const luci = [
  ...griglia('atrio', 'pannello', [-6.6, 0, 6.6], [3, 8], { '1,0': 0.9, '2,1': 1, '0,1': 0.35 }, { emergenza: true }),
  ...griglia('corridoio', 'plafoniera', [0], [-2, -5.5, -9, -12.5], { '0,1': 1, '0,3': 0.5 }),
  ...griglia('ambulatorio', 'pannello', [4, 7.8], [-3.7], { '1,0': 0.6 }),
  ...griglia('radiologia', 'pannello', [4, 7.8], [-11.7], { '0,0': 0.8 }),
  ...griglia('caldaia', 'tubo', [-7.6, -4], [-3.5], { '0,0': 0.4 }),
  ...griglia('farmacia', 'plafoniera', [-7.8, -4], [-11.5], { '1,0': 0.7 }),
  ...griglia('trasversale', 'plafoniera', [-7.5, -3.5, 0.2, 3.8, 7.6], [-17.8], { '0,0': 0.6, '3,0': 1 }),
  ...griglia('degenza', 'pannello', [-10, -6, -2], [-27.4, -22.4], { '0,1': 0.9, '2,0': 0.5 }),
  ...griglia('operatoria', 'pannello', [3.4, 7.8], [-22], { '0,0': 0.3 }),
  { stanza: 'operatoria', tipo: 'scialitica', x: 5.5, z: -25.6, sf: 0 },
];

export const giocatore = { x: 0, z: 6.2, sguardo: 0 }; // sguardo 0 = guarda verso nord (-z)
