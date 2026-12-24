// I disegnini a pixel che si posano sulla superficie: occhi e bocche. Ogni disegno ha 6 espressioni:
// 0 normale, 1 socchiuso, 2 chiuso, 3 felice, 4 dolore, 5 arrabbiato.
// Lettere: . = trasparente, K = contorno, D/M/L = iride scura/media/chiara, P = pupilla, W = riflesso, R = bocca, T = lingua, B = denti, G = luce propria
const righe = (s) => s.trim().split('\n').map((r) => r.trim());

export const OCCHI = {
  tondo: righe(`
    ....KKKK....
    ..KKDDDDKK..
    .KDDDDDDDDK.
    .KDWWWDDDDK.
    KDDWWWWPPDDK
    KDDWWWPPPDDK
    KDDPPPPPPDDK
    KDMPPPPPPMDK
    KDMPPPPPMMDK
    KDMMPPPMWMDK
    .KMMMMMWWMK.
    .KMLLLLLMMK.
    ..KKLLLLKK..
    ....KKKK....`),
  dolce: righe(`
    ...KKKKKK...
    ..KDDDDDDK..
    .KDWWDDDDDK.
    KDWWWWDDDDDK
    KDWWWWPPPDDK
    KDDWWPPPPDDK
    KDDPPPPPPDDK
    KMDPPPPPPDMK
    KMDDPPPPDDMK
    KMMDDDDDWWMK
    .KMMMMMMWWK.
    .KLMMMMMMLK.
    ..KLLLLLLK..
    ...KKKKKK...`),
  fessura: righe(`
    ....KKKK....
    ..KKKKKKKK..
    .KKKKKKKKKK.
    .KKWWKLLKKK.
    KKKWWKLLKKKK
    KKKKKKLLKKKK
    KKKKKKLLKKKK
    KKKKKKLLKKKK
    KKKKKKLLKKKK
    KKKKKKMMKKKK
    .KKKKKMMKKK.
    .KKKKKKKKKK.
    ..KKKKKKKK..
    ....KKKK....`),
  fiero: righe(`
    KKKK........
    .KKKKKK.....
    ..KDDDKKKK..
    ..KMWWDPKKKK
    ..KMWWPPPMMK
    ..KLMPPPPMMK
    ..KLLPPPPMK.
    ..KLLMPPMMK.
    ...KLLLMMK..
    ....KKKKK...`),
  brace: righe(`
    .KKKKKKKK.
    KKKKKKKKKK
    KKKLLLLKKK
    KKLLLLLLKK
    KKLLPPLLKK
    KKLLPPLLKK
    KKLLPPLLKK
    KKLLPPLLKK
    KKLMPPMLKK
    KKMMMMMMKK
    KKKMMMMKKK
    .KKKKKKKK.`),
  luce: righe(`
    .GG.
    GGGG
    GGGG
    GGGG
    GGGG
    GGGG
    GGGG
    .GG.`),
  spettro: righe(`
    ....KKKK....
    ..KKKKKKKK..
    .KKKKKKKKKK.
    KKKKKMMKKKKK
    KKKKMMMMKKKK
    KKKKMLLMKKKK
    KKKKMLLMKKKK
    KKKKMLLMKKKK
    KKKKMMMMKKKK
    KKKKKMMKKKKK
    .KKKKKKKKKK.
    ..KKKKKKKK..
    ....KKKK....`),
  triste: righe(`
    ....KKKKK...
    ..KKDDDDDK..
    .KDDDDDDDDK.
    KKDWWDDDDDK.
    KDWWWPPDDDK.
    KDDWPPPPMDK.
    KMDPPPPPMDK.
    KMMPPPPMMK..
    .KMMPPMMLK..
    ..KLLLLLK...
    ...KKKKK....`),
  umano: righe(`
    .KKKKKK.
    KKDDDDKK
    KDWWDDDK
    .DWWPPD.
    .DDPPPD.
    .DDPPPD.
    .MDDPDM.
    .MMMMMM.
    ..MLLM..`),
};
export const BOCCHE = {
  gatto: righe(`
    ....KK....
    K...KK...K
    .K.K..K.K.
    ..K....K..`),
  sorriso: righe(`
    K........K
    .K......K.
    ..KKKKKK..
    ..........`),
  zigzag: righe(`
    K...K...K...K...K...K
    .K.K.K.K.K.K.K.K.K.K.
    ..K...K...K...K...K..`),
  piccola: righe(`
    ......
    .KKKK.
    ......
    ......`),
  linea: righe(`
    ..........
    KKKKKKKKKK
    ..........
    ..........`),
  umana: righe(`
    ......
    .KKKK.
    ......`),
  occhiali: righe(`
    ...KKKKKKK........KKKKKKK...
    ..KK.....KK......KK.....KK..
    .KK.......KK....KK.......KK.
    .K.........K....K.........K.
    KK.........KKKKKK.........KK
    .K.........K....K.........K.
    .K.........K....K.........K.
    .K.........K....K.........K.
    .KK.......KK....KK.......KK.
    ..KK.....KK......KK.....KK..
    ...KKKKKKK........KKKKKKK...`),
  nessuna: righe(`
    ....
    ....`),
};
const vuoto = (w, h) => Array.from({ length: h }, () => Array(w).fill('.'));
const testo = (g) => g.map((r) => r.join(''));
// le altre espressioni nascono dall'occhio aperto
export function statiOcchio(a, tipo, lato) {
  const h = a.length, w = a[0].length, mezzo = Math.floor(h * 0.62), G = a.map((r) => [...r]), luce = tipo === 'luce', K = luce ? 'G' : 'K';
  const meta = vuoto(w, h), ch = vuoto(w, h), fe = vuoto(w, h), dol = vuoto(w, h), ra = G.map((r) => [...r]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y >= Math.floor(h * 0.42)) meta[y][x] = G[y][x];
  if (!luce) for (let x = 0; x < w; x++) { const y = Math.floor(h * 0.42); if (G[y][x] !== '.') { meta[y][x] = 'K'; if (y > 0) meta[y - 1][x] = x > 0 && x < w - 1 ? 'K' : '.'; } }
  for (let x = 0; x < w; x++) { const u = (x + 0.5) / w * 2 - 1, y = Math.round(mezzo + 1.2 - u * u * 2); if (y >= 0 && y < h) { ch[y][x] = K; if (Math.abs(u) < 0.75 && !luce) ch[y + 1 < h ? y + 1 : y][x] = K; } const yf = Math.round(mezzo - 2.6 + u * u * 4.2); if (yf >= 0 && yf < h) { fe[yf][x] = K; if (yf + 1 < h) fe[yf + 1][x] = K; } }
  for (let y = 0; y < h; y++) { const u = Math.abs((y + 0.5) / h * 2 - 1); if (u > 0.62) continue; const v = lato > 0 ? u / 0.62 : 1 - u / 0.62, x = Math.round(v * (w - 3)) + 0; dol[y][x] = K; dol[y][x + 1] = K; if (!luce) dol[y][x + 2] = K; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = lato > 0 ? 1 - x / (w - 1) : x / (w - 1), t = h * (0.12 + 0.36 * v); if (y < t - 1.4) ra[y][x] = '.'; else if (y < t + 0.4 && !luce) ra[y][x] = 'K'; }
  return [G, meta, ch, fe, dol, ra].map((g) => testo(g));
}
export function statiBocca(a, tipo) {
  const h = Math.max(a.length, 6), w = a[0].length, G = vuoto(w, h); a.forEach((r, y) => [...r].forEach((c, x) => { G[y][x] = c; }));
  const ap = vuoto(w, h), ur = vuoto(w, h), on = vuoto(w, h), c = (w - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - c) / (w * 0.36), v = y / (h - 1); if (y === 0 && Math.abs(u) <= 1) ap[y][x] = 'K'; else if (u * u + v * v < 1) ap[y][x] = u * u + v * v > 0.72 ? 'K' : v > 0.5 ? 'T' : 'R';
    const u2 = (x - c) / (w * 0.42); if (Math.abs(u2) < 1 && v < 0.9) ur[y][x] = (y === 0 || Math.abs(u2) > 0.82 || v > 0.75) ? 'K' : (y === 1 && (x % 3 === 1)) ? 'B' : 'R';
    if (y === 1 + ((x >> 1) & 1) && Math.abs(u) < 1.2) on[y][x] = 'K';
  }
  if (tipo === 'nessuna' || tipo === 'occhiali') return [G, G, G, G, G, G].map((g) => testo(g));
  if (tipo === 'zigzag') return [G, G, G, G, G, G].map((g) => testo(g));
  return [G, G, G, ap, on, ur].map((g) => testo(g));
}
