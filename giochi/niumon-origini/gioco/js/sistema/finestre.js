// Le finestre parlanti del Sistema, le barre in battaglia, il menu del Portatore e i tasti a schermo.
// Tutto e' fatto con due forme: la spirale a occhio (da li' nasce ogni finestra: il suo ultimo giro diventa il bordo alto)
// e la fessura di luce, larga in mezzo e appuntita ai capi (icone, bottoni, barre: una palpebra che si apre).
// La pagina vieta stile e codice scritti nell'HTML: i valori che cambiano si danno con el.style. Si anima solo transform e opacity.
import { REGOLE as R, espPer } from './regole.js';
import { luce } from './luce.js';
import { STAT, ABILITA, ARMI, POTENZIA, MATERIALI, MOSTRI, MISSIONI, GIORNALIERA, SEGRETE, TITOLI, VOCE, CREDITI } from './dati.js';

const TAU = Math.PI * 2, lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, q) => a + (b - a) * q, n1 = (x) => Math.round(x * 10) / 10;
const crea = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const testo = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cifre = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'), virgola = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d).replace(/[.,]?0+$/, (z) => (d ? '' : z)).replace('.', ',');
const perc = (q, d = 0) => virgola(q * 100, d) + '%', dado = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// ---------- le forme ----------
// la fessura: una curva che si allarga fino a w e si richiude
const taglio = (x0, y0, cx, cy, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = (-(y1 - y0) / l) * w, b = ((x1 - x0) / l) * w; return `M${n1(x0)} ${n1(y0)}Q${n1(cx + a)} ${n1(cy + b)} ${n1(x1)} ${n1(y1)}Q${n1(cx - a)} ${n1(cy - b)} ${n1(x0)} ${n1(y0)}Z`; };
// la chiocciola: esce dalla pupilla e finisce in alto, gia' diretta verso destra
const chiocciola = (cx, cy, r0, r1, giri, n = 96) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = -Math.PI / 2 - (1 - t) * giri * TAU, g = (t < 0.72 ? t : 0.72 + (t - 0.72) - (t - 0.72) ** 2 / 0.56) / 0.86, r = r0 * (r1 / r0) ** g; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// un nastro di luce lungo una fila di punti: w(t) dice quanto e' largo
const nastro = (p, w) => { const a = [], b = [], u = p.length - 1; for (let i = 0; i <= u; i++) { const q = p[Math.max(0, i - 1)], s = p[Math.min(u, i + 1)], dx = s[0] - q[0], dy = s[1] - q[1], l = Math.hypot(dx, dy) || 1, h = w(i / u) / 2; a.push([p[i][0] - (dy / l) * h, p[i][1] + (dx / l) * h]); b.push([p[i][0] + (dy / l) * h, p[i][1] - (dx / l) * h]); } return 'M' + [...a, ...b.reverse()].map((q) => n1(q[0]) + ' ' + n1(q[1])).join('L') + 'Z'; };
const tondo = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const arco = (x, y, r0, r1, a0, a1) => { const p = (r, a) => `${n1(x + Math.cos(a) * r)} ${n1(y + Math.sin(a) * r)}`, g = a1 - a0 > Math.PI ? 1 : 0; return `M${p(r1, a0)}A${r1} ${r1} 0 ${g} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${g} 0 ${p(r0, a0)}Z`; };
// quella del menu e' grande mezzo schermo: piu' punti, la punta interna sottile
const SPIRA_GRANDE = nastro(chiocciola(500, 500, 190, 500, 1.6, 320), (t) => 33 * Math.min(1, t * 1.3) ** 1.2);
const SPIRA = nastro([...chiocciola(50, 50, 17.5, 50, 1.6), [53, 0], [57, 0], [61, 0], [72, 0]], (t) => (t > 0.99 ? 0.2 : Math.min(5.2, 1.2 + 4.12 * t))), SPIRA_ICO = nastro(chiocciola(24, 24, 5, 21, 1.75, 60), (t) => 2.4 + 2.6 * Math.sin(t * Math.PI * 0.82));
const LENTE = 'M0 50Q50 -50 100 50Q50 150 0 50Z';
// una lente di luce per terra: chi cammina con te
const LUCE = '<svg class="s-luce" viewBox="0 0 74 18" aria-hidden="true"><path class="alone" d="M0 9Q37 -8 74 9Q37 26 0 9Z"/><path d="M11 9Q37 1.6 63 9Q37 16.4 11 9Z"/></svg>';

// ---------- le icone: tagli di luce su una griglia di 48 ----------
const T = taglio, via = (...d) => `<path d="${d.join('')}"/>`, buco = (...d) => `<path fill-rule="evenodd" d="${d.join('')}"/>`;
const mezza = (su, dx) => { const w = (y) => 10.5 * (1 - ((y - 24) / 23) ** 2), p = [], y = (i) => (su ? mix(1, 22, i / 8) : mix(26, 47, i / 8)), k = su ? 0.42 : -0.42; for (let i = 0; i <= 8; i++) p.push([24 + dx + w(y(i)), y(i) + (su && i === 8 ? -w(y(i)) * k : 0) + (!su && i === 0 ? w(y(i)) * k : 0)]); for (let i = 8; i >= 0; i--) p.push([24 + dx - w(y(i)), y(i) + (su && i === 8 ? w(y(i)) * k : 0) - (!su && i === 0 ? w(y(i)) * k : 0)]); return 'M' + p.map((q) => n1(q[0]) + ' ' + n1(q[1])).join('L') + 'Z'; };
const FIAMMA = 'M25 2C27 11 41 17 41 31C41 40 33 46 24 46C15 46 7 40 7 31C7 23 13 20 14 12C18 14 20 18 20 22C24 17 26 10 25 2Z';
const DISEGNI = {
  // le abilita'
  affondo: via(T(5, 43, 24, 24, 45, 3, 7.5), T(4, 30, 13, 21, 22, 12, 2.6), T(18, 44, 27, 35, 36, 26, 2.6)),
  onda: via(T(16, 2, 50, 24, 16, 46, 9), T(9, 10, 28, 24, 9, 38, 4.6), T(3, 17, 13, 24, 3, 31, 2.8)),
  passo: via(mezza(true, 6), mezza(false, -6), T(2, 12, 9, 12, 17, 12, 2.6), T(5, 19, 9, 19, 14, 19, 2), T(31, 36, 39, 36, 46, 36, 2.6), T(34, 29, 38, 29, 43, 29, 2)),
  riflesso: via(T(33, 2, 47, 24, 33, 46, 5.4), T(3, 7, 16, 16, 32, 23, 3.6), T(32, 25, 16, 32, 3, 41, 3.6), T(33, 13, 31, 24, 33, 35, 2.6)),
  giudizio: via(T(24, 1, 24, 19, 24, 38, 8.4), T(3, 38, 24, 50, 45, 38, 5), T(12, 8, 12, 19, 12, 31, 2.8), T(36, 8, 36, 19, 36, 31, 2.8)),
  furia: via(T(24, 46, -2, 28, 16, 3, 11), T(24, 46, 50, 28, 32, 3, 11), T(24, 36, 17, 27, 25, 14, 5.6)),
  // i comandi
  attacca: via(T(4, 33, 34, 44, 44, 5, 10), T(8, 22, 26, 25, 34, 4, 3.2)),
  pesante: via(T(10, 2, 52, 8, 29, 46, 15), T(6, 26, 11, 34, 20, 42, 3.8), T(3, 38, 7, 42, 12, 46, 2.6)),
  schiva: via(T(36, 2, 44, 24, 31, 46, 9.5), T(22, 7, 29, 24, 18, 42, 4.6), T(10, 13, 15, 24, 7, 37, 2.8)),
  para: via(T(4, 33, 24, -17, 44, 33, 8.4), T(24, 15, 24, 27, 24, 41, 5), T(9, 40, 24, 47, 39, 40, 2.8)),
  aggancia: buco(arco(24, 24, 9.4, 13.6, 0.25, TAU - 0.25), tondo(24, 24, 3.4)) + via(T(24, 1, 24, 4, 24, 8, 3.4), T(24, 40, 24, 44, 24, 47, 3.4), T(1, 24, 4, 24, 8, 24, 3.4), T(40, 24, 44, 24, 47, 24, 3.4)),
  azione: buco(T(2, 24, 24, 24, 46, 24, 26), tondo(24, 24, 7.4)),
  niumon: buco(FIAMMA, T(12, 29, 17, 28, 22, 34, 5), T(36, 29, 31, 28, 26, 34, 5)),
  menu: via(SPIRA_ICO),
  cura: '<path d="M18.5 2h11v5h-2.3v8.4C33.6 18 38 24 38 31c0 9-6.300 15-14 15s-14-6-14-15c0-7 4.400-13 10.800-15.600V7h-2.300z" opacity=".3"/><path class="s-liquido" d="M11.200 28c4-2.600 8.200 1.800 12.800 0s8.800-2 12.800 0c.8 9.800-5 15.400-12.800 15.400S10.400 37.800 11.200 28z"/>' + via(T(16, 25, 13, 32, 17, 40, 2.4)),
  // le schede
  stato: via(tondo(24, 13, 9.5), T(3, 46, 24, 10, 45, 46, 17)),
  abilita: buco(T(2, 24, 24, 24, 46, 24, 27), arco(24, 24, 5, 9.6, 0, TAU - 0.001), tondo(24, 24, 2.4)),
  armi: via(T(9, 39, 28, 21, 45, 3, 6), T(5, 31, 14, 32, 17, 43, 4), T(3, 45, 7, 41, 11, 37, 3.4)),
  missioni: via(T(14, 10, 30, 10, 46, 10, 4.6), T(14, 24, 27, 24, 40, 24, 4.6), T(14, 38, 30, 38, 46, 38, 4.6), tondo(5, 10, 2.8), tondo(5, 24, 2.8), tondo(5, 38, 2.8)),
  opzioni: buco(arco(24, 24, 13.4, 17.6, -1.2, Math.PI * 1.38), tondo(24, 24, 4)) + via(T(24, 24, 31, 17, 44, 4, 4.6)),
  // le cose che si raccolgono
  cristallo: '<path d="M24 2 12 16l12 5z" opacity=".95"/><path d="M24 2l12 14-12 5z" opacity=".55"/><path d="M12 16l12 5v25l-7-6z" opacity=".7"/><path d="M36 16 24 21v25l7-6z" opacity=".36"/>',
  vetro: '<path d="M7 41 18 5l7 17z" opacity=".95"/><path d="M18 5l7 17 5 24z" opacity=".5"/><path d="M25 22 42 9 30 46z" opacity=".75"/>',
  maschera: buco('M22 3C11 4 6 13 8 25C10 36 16 43 25 46L21 35L27 29L23 19L29 12Z', T(11, 22, 15, 18, 21, 24, 5)) + '<path d="M33 7C40 11 42 18 40 27C39 33 36 38 31 42L29 35L33 28L29 20Z" opacity=".55"/>',
  basalto: '<path d="M24 45 6 26l4-16 11-3 3 8z" opacity=".95"/><path d="M27 17l4-11 10 5 2 15-16 18 3-15z" opacity=".55"/>',
  anello: buco('M17 7h10a9 9 0 0 1 9 9v3a9 9 0 0 1-9 9h-2v-5h1a5 5 0 0 0 5-5v-1a5 5 0 0 0-5-5h-8a5 5 0 0 0-5 5v1a5 5 0 0 0 3 4.600v5.200a9 9 0 0 1-8-8.800v-3a9 9 0 0 1 9-9z') + '<path d="M31 41H21a9 9 0 0 1-9-9v-3a9 9 0 0 1 9-9h2v5h-1a5 5 0 0 0-5 5v1a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5v-1a5 5 0 0 0-3-4.600v-5.200a9 9 0 0 1 8 8.800v3a9 9 0 0 1-9 9z" opacity=".6"/>',
  porcellana: '<path d="M9 8C24 1 38 6 43 20L30 24 24 17 16 21z" opacity=".95"/><path d="M8 12l7 13 8-3 5 7 12-4c-2 11-11 19-22 19C9 38 5 24 8 12z" opacity=".5"/>',
  oro: via(nastro(Array.from({ length: 60 }, (_, i) => { const q = i / 59; return [5 + q * 38, 24 + Math.sin(q * TAU * 1.5) * 15 * (1 - q * 0.35)]; }), (q) => 1 + 5 * Math.sin(q * Math.PI))),
  cenere: via(T(4, 42, 24, 24, 44, 42, 6), T(17, 32, 8, 20, 18, 8, 4), T(27, 30, 37, 18, 27, 2, 4.600), T(36, 32, 43, 25, 38, 16, 2.600)),
  pozione: '<path d="M18.500 2h11v5h-2.300v8.400C33.600 18 38 24 38 31c0 9-6.300 15-14 15s-14-6-14-15c0-7 4.400-13 10.800-15.600V7h-2.300z" opacity=".34"/><path d="M11.200 28c4-2.600 8.200 1.800 12.800 0s8.800-2 12.800 0c.8 9.800-5 15.400-12.800 15.400S10.400 37.800 11.200 28z"/>',
  esp: via(SPIRA_ICO), punti: via(T(24, 2, 24, 24, 24, 46, 11), T(2, 24, 24, 24, 46, 24, 4)), goccia: '<path d="M24 3C28 15 39 20 39 31A15 15 0 0 1 9 31C9 20 20 15 24 3Z"/>', scatola: '<path d="M24 3 43 13 24 23 5 13z"/><path d="M5 17l17 9v20L5 36z" opacity=".7"/><path d="M43 17l-17 9v20l17-10z" opacity=".42"/>',
  piu: via(T(24, 3, 24, 24, 24, 45, 8.4), T(3, 24, 24, 24, 45, 24, 8.4)), freccia: via(T(4, 24, 22, 24, 40, 24, 3.400), T(29, 13, 38, 20, 45, 24, 3.400), T(29, 35, 38, 28, 45, 24, 3.400)), fatto: via(T(6, 26, 14, 30, 19, 40, 5), T(19, 40, 28, 20, 43, 7, 6)), via: via(T(8, 8, 24, 24, 40, 40, 5), T(40, 8, 24, 24, 8, 40, 5)), clic: buco('M24 3C34 3 39 10 39 20V30C39 40 33 46 24 46S9 40 9 30V20C9 10 14 3 24 3ZM27 7V21H35.500V19C35.500 12 32 7.500 27 7Z'),
};
// i volti dei mostri che possono rispondere: maschere piene con le fessure degli occhi. I Caduti portano tutti la stessa porcellana, ognuno con la sua faccia
const PORCELLANA = 'M24 2C35 2 42.5 10 42 21C41.5 33 34 46 24 46C14 46 6.5 33 6 21C5.5 10 13 2 24 2Z';
const VOLTI = {
  vuoto: buco(PORCELLANA, 'M10 24Q15.500 18.500 21.500 24Q15.500 28 10 24Z', 'M26.500 24Q32.500 18.500 38 24Q32.500 28 26.500 24Z', T(19.5, 37.5, 24, 36.3, 28.5, 37.5, 2.6), T(30, 3.5, 26.5, 9, 31, 15, 2)),
  guizzo: buco(PORCELLANA, T(9.5, 24, 15.5, 16.5, 21.5, 24, 4.4), T(26.5, 24, 32.5, 16.5, 38.5, 24, 4.4), 'M11.500 30Q24 35 36.500 30Q33 42 24 42Q15 42 11.500 30Z'),
  boia: buco(PORCELLANA, tondo(15.5, 22, 4.8), tondo(32.5, 22, 4.8), 'M24 29.500C27.500 29.500 29 33 29 36C29 39.500 27 42 24 42C21 42 19 39.500 19 36C19 33 20.500 29.500 24 29.500Z', T(8.5, 15.5, 14, 12.5, 20, 14.5, 2.2), T(39.5, 15.5, 34, 12.5, 28, 14.5, 2.2)),
  primo: buco(PORCELLANA, tondo(24, 15, 2.7), T(24, 3.6, 24, 7, 24, 10.6, 2.6), T(15.5, 5.6, 17.6, 8.4, 20.2, 11.4, 2.4), T(32.5, 5.6, 30.4, 8.4, 27.8, 11.4, 2.4), T(9.4, 11.6, 13.4, 12.8, 18.2, 14.8, 2.4), T(38.6, 11.6, 34.6, 12.8, 29.8, 14.8, 2.4), T(9.5, 24, 15.5, 29, 21.5, 24, 3.6), T(26.5, 24, 32.5, 29, 38.5, 24, 3.6), T(20, 37.6, 24, 38.8, 28, 37.6, 2.6)),
  eco: buco('M23 3C12 4 8 12 9 23C10 34 16 42 22 45L24 36L21 28L25 20L21 12Z', T(12, 22, 16, 19, 21, 24, 5)) + '<g opacity=".6">' + buco('M27 3C37 5 40 13 39 23C38 34 32 42 26 45L28 36L25 28L29 20L25 12Z', T(36, 22, 32, 19, 28, 24, 5)) + '</g>',
  scheggia: buco('M24 2L42 14L37 33L26 46L18 37L6 29L10 11Z', T(12, 21, 17, 19, 23, 28, 5.400), T(38, 19, 33, 19, 27, 28, 5.400)) + '',
  mietitrice: via(T(23, 46, -6, 30, 10, 2, 11), T(25, 46, 54, 30, 38, 2, 11), T(24, 41, 24, 26, 24, 11, 6)),
  frana: buco('M5 15L16 5L33 4L44 16L42 37L31 45L15 44L4 33Z', 'M11 22L21 25V30L11 28Z', 'M37 22L27 25V30L37 28Z', T(14, 38, 24, 35, 34, 38, 3)),
  lanternaio: buco('M24 2C33 2 37 8 35 13L31 13C32 9 29 6 24 6S16 9 17 13L13 13C11 8 15 2 24 2Z', 'M12 16H36L40 40L24 46L8 40Z', 'M24 20C26 26 32 28 32 34C32 39 28 41 24 41S16 39 16 34C16 29 21 27 24 20Z'),
  custode: buco('M24 2C37 4 42 14 41 28L36 43L27 46V30H21V46L12 43L7 28C6 14 11 4 24 2Z', T(10, 23, 24, 17, 38, 23, 5)),
  corvi: buco('M4 9L13 19L17 3L24 16L31 3L35 19L44 9L40 30C36 40 29 42 24 47C19 42 12 40 8 30Z', T(12, 25, 17, 24, 22, 31, 5), T(36, 25, 31, 24, 26, 31, 5)),
  tigre: buco('M7 4L18 9H30L41 4L42 20C43 32 36 42 24 46C12 42 5 32 6 20Z', T(11, 25, 16, 22, 21, 28, 5), T(37, 25, 32, 22, 27, 28, 5), T(24, 9, 24, 14, 24, 21, 3.400), T(17, 11, 18, 15, 20, 19, 2.400), T(31, 11, 30, 15, 28, 19, 2.400), T(18, 37, 24, 34, 30, 37, 3)),
  drago: buco(T(1, 25, 24, 25, 47, 25, 29), T(24, 13, 24, 25, 24, 37, 7)) + via(T(10, 11, 13, 6, 14, 1, 3.400), T(20, 7, 22, 4, 22, 0, 3), T(31, 7, 32, 4, 34, 1, 3), T(39, 12, 42, 8, 46, 6, 3)),
};
const ico = (n, cl = '') => `<svg class="s-ico ${cl}" viewBox="0 0 48 48" aria-hidden="true">${DISEGNI[n] || VOLTI[n] || DISEGNI.goccia}</svg>`;
const icoDi = (nome) => { const k = Object.keys(MATERIALI).find((q) => MATERIALI[q].nome === nome); if (k) return k; const s = String(nome || '').toLowerCase(); return /esp/.test(s) ? 'esp' : /punt/.test(s) ? 'punti' : /scatola/.test(s) ? 'scatola' : /cura|ripristino|vita/.test(s) ? 'cura' : 'goccia'; };

// ---------- le quattro spade, distese su 640 x 130 ----------
const SFUMATURE = `<svg class="s-nascosto" aria-hidden="true"><defs>
<linearGradient id="s-filo" x1="0" x2="1"><stop offset="0" stop-color="#1b4ea8"/><stop offset=".25" stop-color="#4fa4ff"/><stop offset=".7" stop-color="#bfe4ff"/><stop offset="1" stop-color="#fff"/></linearGradient>
<linearGradient id="s-filo2" x1="0" x2="1"><stop offset="0" stop-color="#0b2350"/><stop offset=".6" stop-color="#2d74dc"/><stop offset="1" stop-color="#9fd4ff"/></linearGradient>
<linearGradient id="s-manico" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4a68"/><stop offset=".5" stop-color="#1a2338"/><stop offset="1" stop-color="#0a0f1c"/></linearGradient>
<linearGradient id="s-vetro1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b4a63"/><stop offset=".5" stop-color="#241b2d"/><stop offset="1" stop-color="#0d0a13"/></linearGradient>
<linearGradient id="s-vetro2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#120d18"/><stop offset="1" stop-color="#3a2c42"/></linearGradient>
<linearGradient id="s-brace" x1="0" x2="1"><stop offset="0" stop-color="#ff4a34" stop-opacity=".2"/><stop offset=".6" stop-color="#ff8a3c"/><stop offset="1" stop-color="#ffd9a0"/></linearGradient>
<linearGradient id="s-ferro1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b7f7c"/><stop offset=".28" stop-color="#4b4142"/><stop offset="1" stop-color="#231d20"/></linearGradient>
<linearGradient id="s-ferro2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2326"/><stop offset="1" stop-color="#6b5f5e"/></linearGradient>
<linearGradient id="s-porc1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#eaf0f8"/><stop offset="1" stop-color="#a9bad2"/></linearGradient>
<linearGradient id="s-oro" x1="0" x2="1"><stop offset="0" stop-color="#b9802c"/><stop offset=".4" stop-color="#ffd27a"/><stop offset=".6" stop-color="#fff2cf"/><stop offset="1" stop-color="#d99a3a"/></linearGradient>
</defs></svg>`;
const fasce = (da, n, passo, y, h, col) => Array.from({ length: n }, (_, i) => `<path fill="${col}" d="${T(da + i * passo, y + h, da + i * passo + 5, y + h / 2, da + i * passo + 11, y, 3.4)}"/>`).join('');
const SPADE = {
  filo: `<path fill="url(#s-manico)" d="M24 59C60 55 110 56 150 58V74C110 76 60 77 24 73Z"/>${fasce(36, 9, 12, 57, 18, '#58b8ff')}<path fill="url(#s-filo)" d="M4 66L26 56V76Z"/>
<path fill="url(#s-filo2)" d="M158 56C300 47 470 45 634 70C480 75 300 79 158 77Z"/><path fill="url(#s-filo)" d="M158 66C300 63 470 62 634 70C480 75 300 79 158 77Z"/><path fill="#eaf6ff" d="${T(176, 63, 380, 55, 596, 66, 2.6)}"/>
<path fill="#070b16" d="${tondo(158, 66, 25)}"/><path fill="#dff1ff" d="${nastro(chiocciola(158, 66, 6, 27, 2.1), (t) => 1.6 + 3.6 * t)}"/><path fill="#dff1ff" d="${T(158, 39, 190, 37, 226, 28, 3.6)}"/><path fill="#58b8ff" d="${tondo(158, 66, 3.4)}"/>`,
  vetro: `<path fill="url(#s-manico)" d="M30 60L146 56V76L30 73Z"/>${fasce(40, 8, 12, 57, 18, '#ff8a3c')}<path fill="url(#s-vetro1)" d="M8 66L22 52L36 66L22 81Z"/>
<path fill="url(#s-vetro1)" d="M150 48L238 35L262 52L372 27L398 45L508 38L630 62L500 71L402 66L300 70L150 66Z"/><path fill="url(#s-vetro2)" d="M150 66L300 70L402 66L500 71L630 62L540 81L470 78L428 97L330 84L262 99L228 83L150 84Z"/>
<path fill="#8a7391" opacity=".75" d="M238 35L262 52L212 60ZM372 27L398 45L322 58ZM508 38L560 57L458 60Z"/><path fill="#050308" opacity=".8" d="M262 99L300 70L330 84ZM428 97L402 66L470 78Z"/>
<path fill="url(#s-brace)" d="M150 84L228 83L262 99L330 84L428 97L470 78L540 81L630 62L542 85.500L472 82.500L430 102L331 89L263 104L227 87.500L150 88Z"/><path fill="#ffb27a" d="${T(168, 60, 330, 60, 600, 61, 1.8)}"/><path fill="url(#s-vetro1)" d="M138 36L156 44L154 90L136 100L144 68Z"/><path fill="#ff8a3c" d="${T(140, 40, 150, 68, 139, 96, 2.4)}"/>`,
  catena: `<path fill="url(#s-manico)" d="M22 57L140 54V80L22 77Z"/>${fasce(30, 9, 12, 55, 24, '#7d6a62')}<path fill="none" stroke="#8b7f7c" stroke-width="5" d="M20 67a10 10 0 1 0-10-10"/><path fill="none" stroke="#a08a76" stroke-width="4.500" d="M6 64c-6 8 0 18 9 15s8-14 0-17"/>
<path fill="url(#s-ferro1)" d="M146 24L470 14L492 26L520 13L598 18L632 58L146 62Z"/><path fill="url(#s-ferro2)" d="M146 62L632 58L604 104L420 112L404 100L382 113L146 108Z"/><path fill="#070b16" d="${tondo(566, 58, 15)}M196 52h34a8 8 0 0 1 8 8v4a8 8 0 0 1-8 8h-34a8 8 0 0 1-8-8v-4a8 8 0 0 1 8-8zM266 52h34a8 8 0 0 1 8 8v4a8 8 0 0 1-8 8h-34a8 8 0 0 1-8-8v-4a8 8 0 0 1 8-8z"/>
<path fill="none" stroke="#8b7f7c" stroke-width="4" d="${tondo(566, 58, 17)}"/><path fill="none" stroke="#a08a76" stroke-width="5" d="M566 74c12 6 12 22 0 25s-19-9-12-18M560 97c4 11-6 20-15 15"/>
<path fill="#ff4a34" d="${T(330, 98, 372, 74, 356, 30, 3.4)}${T(356, 62, 410, 58, 470, 78, 3)}${T(430, 66, 452, 48, 486, 40, 2.6)}"/><path fill="#ffb27a" d="${T(338, 88, 366, 72, 358, 44, 1.4)}"/><path fill="url(#s-brace)" d="M632 58L604 104L420 112L404 100L382 113L146 108L146 112L383 117L405 105L421 116L607 108L637 58Z"/><path fill="url(#s-ferro1)" d="M132 12L154 18V116L132 122Z"/>`,
  alba: `<path fill="url(#s-porc1)" d="M26 60C64 56 110 57 148 59V75C110 77 64 78 26 74Z"/>${fasce(38, 9, 12, 58, 18, '#d9a24a')}<path fill="url(#s-oro)" d="M4 67C10 56 20 54 30 60V74C20 80 10 78 4 67Z"/>
<path fill="url(#s-porc1)" d="M156 48C320 20 510 28 636 74C510 78 330 92 156 86Z"/><path fill="#fff" d="${T(170, 54, 380, 24, 610, 67, 5)}"/><path fill="#8ea2bf" opacity=".55" d="M156 86C330 92 510 78 636 74C510 73 330 82 156 78Z"/>
<path fill="url(#s-oro)" d="${T(214, 45, 246, 62, 238, 88, 3.4)}${T(240, 66, 276, 58, 312, 70, 2.8)}${T(300, 67, 318, 48, 348, 35, 2.8)}${T(312, 70, 330, 78, 338, 87, 2.4)}${T(330, 48, 372, 56, 420, 52, 2.6)}${T(420, 52, 446, 60, 452, 80, 2.8)}${T(436, 60, 486, 52, 528, 44, 2.6)}${T(500, 50, 526, 62, 560, 66, 2.4)}"/>
<path fill="url(#s-oro)" d="${[-64, -38, -12, 12, 38, 64].map((g) => { const a = (g * Math.PI) / 180; return T(150 + Math.cos(a) * 16, 67 + Math.sin(a) * 16, 150 + Math.cos(a) * 34, 67 + Math.sin(a) * 34, 150 + Math.cos(a) * 56, 67 + Math.sin(a) * 56, 6); }).join('')}${tondo(150, 67, 18)}"/><path fill="#fff7e4" d="${tondo(147, 63, 8)}"/>`,
};
const spada = (id, cl = '') => `<svg class="s-spada ${cl}" viewBox="0 0 640 130" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${SPADE[id] || SPADE.filo}</svg>`;

// ---------- l'iride, dipinta una volta sola e poi soltanto mossa ----------
const TINTE = {
  ghiaccio: [[0.26, '#fff3d6'], [0.36, '#ffe9b8'], [0.46, '#d9f1ff'], [0.68, '#58b8ff'], [0.9, '#2a6fdc'], [1, '#12306e']],
  oro: [[0.26, '#ffffff'], [0.4, '#fff0c8'], [0.66, '#ffc766'], [0.9, '#d9822e'], [1, '#6a3210']],
  brace: [[0.26, '#ffe9d8'], [0.38, '#ffb27a'], [0.62, '#ff5a3c'], [0.88, '#c42a18'], [1, '#4c0c0a']],
  fredda: [[0.26, '#ffffff'], [0.4, '#d9f1ff'], [0.7, '#7cc6ff'], [0.92, '#6a7dff'], [1, '#2a2370']],
};
// la fiamma blu dei Niumon: tre lingue, ognuna col suo respiro
const LINGUA = 'M50 118C22 118 8 99 10 75C12 57 25 49 26 29C35 37 39 45 38 54C47 42 51 22 44 2C65 14 73 35 70 52C75 47 78 41 77 33C89 46 92 61 90 77C89 101 77 118 50 118Z';
const fuoco = (id, cl = '') => `<span class="fuoco ${cl}">${[['a', 1, 0], ['b', -0.8, 100], ['c', 0.52, 24]].map(([k, s, x]) => `<svg class="lingua ${k}" viewBox="0 0 100 120" aria-hidden="true"><g><path d="${LINGUA}" transform="translate(${s < 0 ? 90 : x} ${118 - 118 * Math.abs(s)}) scale(${s} ${Math.abs(s)})"/></g></svg>`).join('')}${id ? ico(id) : ''}</span>`;
const tela = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const SPICCHI = ['forza', 'agilita', 'vitalita', 'percezione', 'spirito'], COLORI_SPICCHI = ['#eaf6ff', '#7fe9e4', '#58b8ff', '#9ad0ff', '#a295ff'];
// quanto si allunga lo spicchio di una statistica: cresce sempre, ma sempre meno
const lungo = (v) => 0.16 + 0.84 * (1 - Math.exp(-v / 21));
// spicchi: cinque lunghezze 0..1 (l'iride del Portatore, una fetta per statistica); prova: le lunghezze dopo il punto che stai per dare, in oro
function dipingiIride(c, { tinta = 'ghiaccio', spicchi = null, prova = null, acceso = -1, pupilla = 0.3, seme = 11 } = {}) {
  const L = c.width, r = L / 2, x = c.getContext('2d'), caso = dado(seme), N = Math.round(Math.min(1500, 260 + L * 1.35)), f = TAU / 5; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, L, L); x.translate(r, r); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  const quanto = (v, a) => { const q = (((a + Math.PI / 2 + f / 2) % TAU) + TAU) % TAU / f, i = Math.floor(q) % 5, d = Math.abs(q - Math.floor(q) - 0.5) * 2; return [v[i] * (1 - 0.34 * d ** 3), i]; };
  for (let i = 0; i < N; i++) {
    const a = ((i + caso() * 1.4) / N) * TAU, g = caso(), onda = (caso() - 0.5) * 0.13, k = caso(), [q, s] = spicchi ? quanto(spicchi, a) : [1, 0], corta = g < 0.32 ? 0.45 + g : 0.8 + caso() * 0.2;
    const r0 = r * (pupilla + caso() * 0.05), r1 = r * (pupilla + (0.97 - pupilla) * q * corta), rm = (r0 + r1) / 2, a1 = a + onda * 0.35, am = a + onda;
    const riga = (da, a_, col, al, w) => { x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = w; x.beginPath(); x.moveTo(Math.cos(a) * da, Math.sin(a) * da); x.quadraticCurveTo(Math.cos(am) * (da + a_) / 2, Math.sin(am) * (da + a_) / 2, Math.cos(a1) * a_, Math.sin(a1) * a_); x.stroke(); };
    riga(r0, r1, spicchi ? COLORI_SPICCHI[s] : '#fff', (0.1 + 0.5 * k * k) * (acceso >= 0 && spicchi ? (s === acceso ? 1.25 : 0.42) : 1), Math.max(0.7, (L / 520) * (0.7 + 1.9 * k * k)));
    if (k > 0.8) { const b = r * pupilla * 1.02, e = mix(b, rm, 0.72); riga(b, e, '#fff', 0.34, Math.max(0.8, L / 300)); }
    if (prova) { const [p] = quanto(prova, a); if (p > q + 0.002) { const r2 = r * (pupilla + (0.97 - pupilla) * p * corta); const c1 = Math.cos(a1), s1 = Math.sin(a1); x.strokeStyle = '#ffc766'; x.globalAlpha = 0.8; x.lineWidth = Math.max(1, L / 330); x.beginPath(); x.moveTo(c1 * r1, s1 * r1); x.lineTo(c1 * Math.max(r2, r1 + r * 0.03), s1 * Math.max(r2, r1 + r * 0.03)); x.stroke(); } }
  }
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) { const a = caso() * TAU, d = r * (0.46 + caso() * 0.3), l = r * (0.03 + caso() * 0.09), w = l * 0.24; x.save(); x.rotate(a); x.translate(d, 0); x.globalAlpha = 0.5 + caso() * 0.4; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, w * 2, l, 0); x.quadraticCurveTo(0, -w * 2, -l, 0); x.fill(); x.restore(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-atop'; const d = x.createRadialGradient(0, 0, 0, 0, 0, r);
  if (spicchi) { d.addColorStop(0, 'rgba(255,240,205,.75)'); d.addColorStop(0.36, 'rgba(255,236,190,.55)'); d.addColorStop(0.5, 'rgba(217,241,255,0)'); d.addColorStop(1, 'rgba(255,255,255,0)'); } else for (const [q, col] of TINTE[tinta]) d.addColorStop(q, col); x.fillStyle = d; x.fillRect(-r, -r, L, L);
}
const IRIDI = new Map();
const iride = (tinta, lato) => { const k = tinta + lato; if (!IRIDI.has(k)) { const c = tela(lato); dipingiIride(c, { tinta }); IRIDI.set(k, c); } return IRIDI.get(k); };
// le fibre che dall'occhio attraversano il vetro di una finestra: si vedono appena
function dipingiFibre(c, cx, cy, col, crepe) {
  const x = c.getContext('2d'), caso = dado(29), { width: w, height: h } = c, D = Math.hypot(w, h); x.clearRect(0, 0, w, h); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 230; i++) { const a = -0.12 + (i / 230) * 1.84 + caso() * 0.02, r0 = D * (0.1 + caso() * 0.34), r1 = r0 + D * (0.12 + caso() * 0.5), k = caso(), s = (caso() - 0.5) * 0.05, g = x.createLinearGradient(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.addColorStop(0, col + '00'); g.addColorStop(0.35, col); g.addColorStop(1, col + '00'); x.strokeStyle = g; x.globalAlpha = 0.05 + 0.2 * k * k; x.lineWidth = 0.7 + 1.8 * k; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.quadraticCurveTo(cx + Math.cos(a + s) * (r0 + r1) / 2, cy + Math.sin(a + s) * (r0 + r1) / 2, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); }
  if (crepe) { const o = crepe === '#ffc766', v = tela(1); v.width = w; v.height = h; const y = v.getContext('2d'); rompi(y, w * (o ? 0.94 : 0.95), h * (o ? 0.7 : 0.3), w * 0.62, crepe, dado(o ? 23 : 9), 6, h / 300); const g = y.createLinearGradient(w * 0.6, 0, w * 0.86, 0); g.addColorStop(0, 'rgba(0,0,0,.93)'); g.addColorStop(1, 'rgba(0,0,0,0)'); y.globalCompositeOperation = 'destination-out'; y.fillStyle = g; y.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(v, 0, 0); }
}
// un vetro rotto e riparato: dal punto d'impatto partono pochi raggi storti che si biforcano; le schegge riflettono in modo diverso.
// Con l'oro e' una ricompensa (la ceramica aggiustata), con la brace un pericolo
function rompi(x, px, py, raggio, col, caso, n = 6, z = 1) {
  const linee = [], raggi = [], giro = caso() * TAU, ramo = (x0, y0, a, l, w, g) => { const p = [[x0, y0]], m = 3 + Math.floor(caso() * 2); let ax = a; for (let k = 1; k <= m; k++) { const u = p[k - 1], d = (l / m) * (0.6 + caso() * 0.8); ax = a + (caso() - 0.5) * 0.7; p.push([u[0] + Math.cos(ax) * d, u[1] + Math.sin(ax) * d]); if (g < 2 && k < m && caso() > 0.42) ramo(...p[k], ax + (caso() > 0.5 ? 1 : -1) * (0.55 + caso() * 0.6), l * (0.34 + caso() * 0.3), w * 0.62, g + 1); } linee.push([p, w]); return p; };
  for (let i = 0; i < n; i++) raggi.push(ramo(px, py, giro + ((i + caso() * 0.8) / n) * TAU, raggio * (0.55 + caso() * 0.75), 3.6, 0));
  x.globalCompositeOperation = 'source-over'; x.fillStyle = col; for (let i = 0; i < n; i++) { x.globalAlpha = 0.03 + caso() * 0.13; x.beginPath(); raggi[i].forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); [...raggi[(i + 1) % n]].reverse().forEach(([a, b]) => x.lineTo(a, b)); x.fill(); }
  cuci(x, linee, col, z);
}
// una giuntura di metallo: bordo scuro, corpo di colore, filo di luce da un lato
function cuci(x, linee, col, z = 1) {
  x.lineCap = 'round'; x.lineJoin = 'round'; for (const [c, al, m, s] of [['#050309', 0.7, 2.2, 0.8], [col, 1, 1, 0], ['#fffaf0', 0.85, 0.32, -0.5]]) for (const [p, w] of linee) for (let k = 1; k < p.length; k++) { const q = 1 - 0.8 * ((k - 1) / (p.length - 1)); x.strokeStyle = c; x.globalAlpha = al * Math.min(1, 0.35 + q); x.lineWidth = Math.max(0.6, w * z * q * m); x.beginPath(); x.moveTo(p[k - 1][0] + s * z, p[k - 1][1] + s * z); x.lineTo(p[k][0] + s * z, p[k][1] + s * z); x.stroke(); } x.globalAlpha = 1;
}

// ---------- l'occhio vivo: guarda, si stringe, si allarga, batte le palpebre ----------
const OCCHIO = (dentro = '', grande = false) => `<div class="s-occhio" aria-hidden="true"><div class="s-bulbo"><canvas class="s-iride"></canvas><i class="s-pupilla"></i>${dentro}<i class="s-palp su"></i><i class="s-palp giu"></i></div><svg class="s-spira" viewBox="${grande ? '0 0 1000 1000' : '0 0 100 100'}"><path d="${grande ? SPIRA_GRANDE : SPIRA}"/></svg></div>`;
class Occhio {
  constructor(el, tinta = 'ghiaccio', lato = 256) { this.el = el; this.grande = lato > 600; this.passo = this.grande ? [22, 4.4] : [25, 5.4]; this.c = el.querySelector('.s-iride'); this.p = el.querySelector('.s-pupilla'); this.lato = lato; this.c.width = this.c.height = lato; this.t = null; this.k = [1, 1, 0, 0]; this.tinta(tinta); this.prossimo = 1.5 + Math.random() * 4; }
  tinta(t) { if (t === this.t) return; this.t = t; this.el.dataset.tinta = t; const x = this.c.getContext('2d'); x.clearRect(0, 0, this.lato, this.lato); x.drawImage(iride(t, this.lato), 0, 0); }
  // x, y fra -1 e 1: dove guarda. Iride e pupilla girano insieme, la pupilla appena di piu'
  guarda(x, y) { const k = this.k, a = n1(lim(x, -1, 1) * 10) / 10, b = n1(lim(y, -1, 1) * 10) / 10; if (a === k[2] && b === k[3]) return; k[2] = a; k[3] = b; this._muovi(); }
  pupilla(sx, sy = sx) { this.k[0] = sx; this.k[1] = sy; this._muovi(); }
  _muovi() { const [a, b, x, y] = this.k; this.p.style.transform = `translate(${x * this.passo[0]}%, ${y * this.passo[0]}%) scale(${a}, ${b})`; this.c.style.transform = `translate(${x * this.passo[1]}%, ${y * this.passo[1]}%)`; }
  batti() { this.el.classList.add('batte'); setTimeout(() => this.el.classList.remove('batte'), this.grande ? 260 : 110); }
  vivi(dt) { if ((this.prossimo -= dt) < 0) { this.batti(); this.prossimo = (this.grande ? 5 : 2.2) + Math.random() * 5; } }
}

// ---------- pezzi che tornano ovunque ----------
// il bordo di luce: esce dalla spirale largo quanto lei, si assottiglia e scappa oltre l'angolo
const FILO = `<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="${(() => { const p = [], b = []; for (let i = -1; i <= 40; i++) { const t = i < 0 ? 0 : Math.max(0.006, i / 40), y = 14 - (t > 0.93 ? ((t - 0.93) / 0.07) ** 2 * 7 : 0), w = i < 0 ? 0.6 : 2.1 * (1 - t) ** 0.75 + (t < 0.93 ? 0.5 : 0.5 * (1 - (t - 0.93) / 0.07)); p.push(`${n1(t * 100)} ${(y - w).toFixed(2)}`); b.push(`${n1(t * 100)} ${(y + w).toFixed(2)}`); } return 'M' + [...p, ...b.reverse()].join('L') + 'Z'; })()}"/></svg>`;
const ANGOLO = `<svg class="s-angolo" viewBox="0 0 50 50" aria-hidden="true"><path d="${nastro(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * (Math.PI / 2); return [Math.cos(a) * 50, Math.sin(a) * 50]; }).concat([[-4, 50], [-8, 50], [-20, 50]]), (t) => (t > 0.99 ? 0.2 : 5.2 * Math.min(1, t * 1.13) ** 1.3))}"/></svg>`;
const BORDO = `<svg class="s-bordo" viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="${tondo(50, 50, 49.5)}${tondo(51.6, 52, 45.8)}"/></svg>`;
const bottone = (b, cl = '') => `<button type="button" class="s-btn ${b.primo ? 'primo' : ''} ${cl}" data-id="${testo(b.id)}"${b.spento ? ' aria-disabled="true"' : ''}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${LENTE}"/></svg><span>${testo(b.testo)}</span></button>`;
// un obiettivo: un occhio chiuso finche' manca qualcosa, aperto quando e' fatto
const obiettivo = (v) => { const q = lim((v.ora || 0) / (v.quante || 1)), f = q >= 1, pochi = v.quante > 1 && v.quante <= 6; return `<li class="s-voce ${f ? 'fatta' : ''}" data-q="${n1(q * 100) / 100}"><svg class="s-anello" viewBox="0 0 20 20" aria-hidden="true"><path class="a" d="M.5 7Q10 19.5 19.5 7Q10 14.5 .5 7Z"/><path class="b" fill-rule="evenodd" d="M0 10Q10 -2.6 20 10Q10 22.6 0 10Z${tondo(10, 10, 3.4)}"/></svg><span class="t">${testo(v.testo)}</span><span class="n"><b>${cifre(Math.min(v.ora || 0, v.quante || 1))}</b> di ${cifre(v.quante || 1)}${v.unita ? ' ' + testo(v.unita) : ''}</span>${v.quante > 1 ? (pochi ? `<span class="s-tacche">${Array.from({ length: v.quante }, (_, i) => `<i class="${i < v.ora ? 'on' : ''}"></i>`).join('')}</span>` : '<span class="s-fessura"><i></i></span>') : ''}</li>`; };
const riempi = (el) => { for (const v of el.querySelectorAll('.s-voce')) { const i = v.querySelector('.s-fessura i'); if (i) i.style.transform = `translateX(${(+v.dataset.q - 1) * 100}%)`; } };
const dono = (d) => { const [nome, n, colore] = Array.isArray(d) ? [MATERIALI[d[0]]?.nome || d[0], d[1], MATERIALI[d[0]]?.colore] : [d.nome, d.n, d.colore]; return `<li class="s-dono" data-c="${testo(colore || '#ffc766')}">${ico(icoDi(nome))}${n > 0 ? `<b>${cifre(n)}</b>` : ''}<span>${testo(nome)}</span></li>`; };
const colora = (el) => { for (const d of el.querySelectorAll('[data-c]')) d.style.color = d.dataset.c; };
// il segnale della missione: un occhio a rombo, e la palpebra di luce che dice da che parte girarsi
const SEGNALE = `<div class="s-meta" aria-hidden="true"><div><svg class="palpebra" viewBox="-24 -24 48 48"><path class="buio" d="M-14 -15Q0 -35 14 -15Q0 -23 -14 -15Z"/><path d="M-11.5 -17Q0 -31.5 11.5 -17Q0 -24.5 -11.5 -17Z"/></svg><svg class="rombo" viewBox="-24 -24 48 48"><path class="buio" d="M-19 0Q-9 -10 0 -15Q9 -10 19 0Q9 10 0 15Q-9 10 -19 0Z"/><path fill-rule="evenodd" d="M-16 0Q-7.5 -8.4 0 -12.6Q7.5 -8.4 16 0Q7.5 8.4 0 12.6Q-7.5 8.4 -16 0ZM-11.6 0Q-5 6.2 0 9.2Q5 6.2 11.6 0Q5 -6.2 0 -9.2Q-5 -6.2 -11.6 0Z"/></svg><svg class="pup" viewBox="-24 -24 48 48"><circle r="4.1"/></svg><p></p><p></p></div></div>`;
const TASTO_DI = { pozione: 'cura' };   // i nomi dell'invito che a schermo si chiamano in un altro modo
const TINTA = { ricompensa: 'oro', urgente: 'brace', pericolo: 'brace', penalita: 'brace', richiamo: 'fredda' };
const SUONO = { messaggio: 'stato', missione: 'missione', urgente: 'allerta', ricompensa: 'buona', livello: 'livello', abilita: 'luce', pericolo: 'schiena', richiamo: 'richiamo', penalita: 'ko' };
const COMANDI = { attacca: 'Attacca', pesante: 'Colpo pesante', schiva: 'Schiva', para: 'Para', aggancia: 'Aggancia', ab1: 'Abilità 1', ab2: 'Abilità 2', ab3: 'Abilità 3', ab4: 'Abilità 4', niumon: 'Niumon', cura: 'Fiala rossa', menu: 'Finestra del Portatore' };
const TASTI = { ab1: '1', ab2: '2', ab3: '3', ab4: '4', niumon: 'F' };
const SCHEDE = { stato: 'Stato', abilita: 'Abilità', armi: 'Armi', missioni: 'Missioni', niumon: 'Niumon', opzioni: 'Opzioni' };
const GIRI_ESP = 46;

// articoli e parole di una o due lettere restano attaccati alla parola dopo: mai soli a fine riga
const lega = (s) => String(s ?? '').replace(/(^|[\s\u00a0])([a-zàèéìòù]{1,2})\s(?=\S)/gi, '$1$2\u00a0').replace(/(^|[\s\u00a0])([a-zàèéìòù]{1,2})\s(?=\S)/gi, '$1$2\u00a0');

export class Interfaccia {
  constructor(stato, { suona = () => {}, proietta = () => ({ x: 0, y: 0, ok: false }), comando = null } = {}) {
    this.s = stato; this.suona = suona; this.proietta = proietta; this.comando = comando || (() => {}); this.c = {}; this.codaC = []; this.codaD = []; this.vive = []; this.num = []; this.occhi = new Set(); this.aperto = null; this.scena = null; this.mezzo = null; this.inTocco = false; this.dolore = 0; this.calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; this.istanti = 0;
    const r = this.r = crea(`<div id="sistema" lang="it">${SFUMATURE}<canvas class="s-velatura s-istante"></canvas><canvas class="s-velatura s-ferita"></canvas>
      <div class="s-tocco"><div class="s-zona sx"></div><div class="s-zona dx"></div><div class="s-levetta"><i></i></div></div>
      <div class="s-mondo"><div class="s-mirino"><i class="punto"></i><svg class="giro" viewBox="0 0 100 100"><path d="${[0, 1, 2].map((i) => arco(50, 50, 43, 48, i * TAU / 3 + 0.35, (i + 1) * TAU / 3 - 0.35)).join('')}"/></svg><svg class="stringe" viewBox="0 0 100 100"><path fill-rule="evenodd" d="${tondo(50, 50, 49)}${tondo(50, 50, 46.4)}"/></svg><span></span></div>${SEGNALE}</div>
      <div class="s-hud"><div class="s-missione"></div><div class="s-nemico"><p class="testa"><b></b><span class="liv"></span><span class="rango"></span></p><div class="s-slit vita"><i class="perso"></i><i class="pieno"></i></div><div class="s-slit tenuta"><i class="pieno"></i></div><p class="varco"></p></div>
        <div class="s-vitali"><div class="s-medaglia">${OCCHIO()}<svg class="s-esp" viewBox="0 0 100 100" aria-hidden="true">${this._tratti()}</svg><b class="s-liv"></b><span class="s-rango"></span><span class="s-piu"></span></div><div class="s-barre"><div class="s-barra vita"><i class="perso"></i><i class="pieno"></i></div><div class="s-barra energia"><i class="pieno"></i></div><div class="s-barra fiato"><i class="pieno"></i></div><b class="s-cifra"></b><div class="s-arma"></div></div><div class="s-fiala">${ico('cura')}<b></b><kbd>C</kbd></div></div>
        <div class="s-avvisi"></div><div class="s-combo"><b></b><span>colpi</span><i></i></div></div>
      <div class="s-comandi">${Object.entries(COMANDI).map(([k, n]) => `<button type="button" tabindex="-1" class="s-tasto s-${k === 'menu' ? 'menu-t' : k} ${/^ab/.test(k) ? 's-ab' : ''}" data-n="${k}" aria-label="${n}"><span class="fondo"></span>${/^ab/.test(k) ? '<span class="tondo"><span class="icona"></span><i class="palp"></i></span><b class="resta"></b><i class="lampo"></i>' : ico(k)}${k === 'cura' ? '<b class="quante"></b>' : ''}${BORDO}${TASTI[k] ? `<kbd>${TASTI[k]}</kbd>` : ''}</button>`).join('')}</div>
      <button type="button" tabindex="-1" class="s-invito" data-n="azione"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${LENTE}"/></svg><kbd></kbd><span></span></button>
      <div class="s-cartello" aria-hidden="true"><div class="n"><b></b></div><i></i><div class="t"><span></span></div></div>
      <div class="s-pila" aria-live="polite"></div><div class="s-strati"></div><div class="s-velo"><i class="su"></i><i class="giu"></i><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SPIRA}"/></svg></div></div>`);
    document.body.append(r); const q = (s) => r.querySelector(s);
    this.e = { radice: r, zonaSx: q('.s-zona.sx'), zonaDx: q('.s-zona.dx'), levetta: q('.s-levetta'), pomello: q('.s-levetta i'), tasti: {}, hud: q('.s-hud'), istante: q('.s-istante'), ferita: q('.s-ferita'), mondo: q('.s-mondo'), mirino: q('.s-mirino'), meta: q('.s-meta'), missione: q('.s-missione'), nemico: q('.s-nemico'), vitali: q('.s-vitali'), medaglia: q('.s-medaglia'), avvisi: q('.s-avvisi'), combo: q('.s-combo'), invito: q('.s-invito'), cartello: q('.s-cartello'), pila: q('.s-pila'), strati: q('.s-strati'), velo: q('.s-velo'), fiala: q('.s-fiala'), arma: q('.s-arma') };
    for (const b of r.querySelectorAll('.s-tasto, .s-invito')) { this.e.tasti[b.dataset.n] = b; if (comando) this._lega(b, b.dataset.n); }
    this.ab = [1, 2, 3, 4].map((i) => { const el = this.e.tasti['ab' + i]; return { el, icona: el.querySelector('.icona'), palp: el.querySelector('.palp'), resta: el.querySelector('.resta'), id: undefined }; });
    this.mio = new Occhio(this.e.medaglia.querySelector('.s-occhio'), 'ghiaccio', 192); this.occhi.add(this.mio); this.tratti = [...r.querySelectorAll('.s-esp path')]; this.espV = null;
    for (let i = 0; i < 26; i++) { const el = document.createElement('b'); el.className = 's-num'; this.e.mondo.append(el); this.num.push({ el, t: 9, dura: 0 }); }
    for (const n of ['missione', 'passo', 'missioneFatta', 'giornaliera', 'livello', 'rango']) stato.su(n, (x) => this._segna(n, x)); stato.su('esp', (n) => this._piuEsp(n)); stato.su('livello', (x) => { this.ultimoLiv = x; });
    addEventListener('resize', () => { this._misura(); clearTimeout(this.tMis); this.tMis = setTimeout(() => { this._velature(); if (this.aperto) this._pagina(false); }, 160); }); addEventListener('keydown', (ev) => this._premi(ev), true); matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (ev) => { this.calmo = ev.matches; r.classList.toggle('calmo', this.calmo); }); r.classList.toggle('calmo', this.calmo);
    r.addEventListener('contextmenu', (ev) => ev.preventDefault()); this._misura(); this._segna(); this._velature();
  }
  get occupata() { return !!(this.mezzo?.ferma || this.aperto || this.scena); }

  // ---------- misure: tre forme (largo, dritto, sdraiato); sui monitor grandi cresce tutto insieme ----------
  _misura() { const w = innerWidth, h = innerHeight, forma = h > w * 1.02 ? 'dritto' : h < 540 || w < 960 ? 'sdraiato' : 'largo', s = Math.min(w / 1280, h / 720), altra = h !== this.h; this.w = w; this.h = h; this.zm = forma === 'largo' && s < 1 ? 1 - 0.8 * (1 - s) : 1; this.z = Math.max(1, forma === 'dritto' ? Math.min(w / 430, h / 900) : s); this.r.style.setProperty('--z', this.z.toFixed(3)); this.r.style.setProperty('--zm', this.zm.toFixed(3)); const corto = forma === 'dritto' && h < 636; if (corto !== this.corto) { this.corto = corto; this.r.classList.toggle('corto', corto); if (this.forma) this._scosta(); } if (forma !== this.forma) { this.forma = forma; this.r.dataset.forma = forma; this._scosta(); if (this.mezzo) this._posto(this.mezzo, true); } else if (altra && this.mezzo) this._posto(this.mezzo, true);   // la barra del browser che va e viene cambia l'altezza
    // l'ovale su cui gira il segnale della missione quando il bersaglio e' fuori vista: su = sotto la barra del nemico, giu = sopra i tasti (giu2 se c'e' un invito in basso).
    // fd e fs lo stringono a destra e a sinistra dove ci sono tasti o scritte: [x fino a, y, x da, y]; lato: quanto puo' scendere lontano dal centro. stretto (telefono dritto e corto): passa a sinistra dei tasti, e con un invito in vista il segnale si spegne
    const z = this.z, t = this.inTocco, X = forma === 'sdraiato' ? w * 0.46 : w / 2, m = forma === 'dritto' ? 40 : 64 * z; this.met = null;
    this.ovale = { X, sx: X - m, dx: w - m - X, ...(forma === 'dritto' ? (h < 712 && t ? { su: (corto ? 172 : 229) * z, giu: h - (corto ? 258 : 272), giu2: h, stretto: true, fd: corto ? [w - 40, h - 362, w - 180, h - 340] : [w - 40, h - 376, w - 180, h - 354] } : { su: 229 * z, giu: h - (t ? 362 : 190), giu2: h - 426 * z }) : forma === 'sdraiato' ? { su: 97 * z, giu: h - (t ? 64 : 78), giu2: h - 112 * z, fs: [184, 150, 44, 190], fd: t ? [w - 177, h - 295, w - 282, h - 190] : [w - 64, h - 240, w - 352, h - 150] } : { su: (t ? 218 : 117) * z, giu: h * 0.77 + 22 * z, giu2: h * 0.77 - 92 * z, ...(t ? { fd: [w - 62, h - 470, w - 276, h - 230] } : { lato: h - 166 * z }) }) };
    const o = this.ovale; o.giu = Math.max(o.giu, o.su + 90); o.giu2 = Math.min(o.giu, Math.max(o.giu2, o.su + 70)); o.Y = mix(o.su, o.giu2, 0.55);
  }
  _se(k, v, f) { if (this.c[k] !== v) { const p = this.c[k]; this.c[k] = v; f(v, p); } }
  _tratti() { const p = chiocciola(50, 50, 24.5, 50, 1.72, GIRI_ESP * 4); let s = ''; for (let i = 0; i < GIRI_ESP; i++) { const a = GIRI_ESP * 4 - i * 4, f = p.slice(a - 4, a + 1).reverse(), q = i / GIRI_ESP; f[4] = [mix(f[4][0], f[3][0], 0.5), mix(f[4][1], f[3][1], 0.5)]; s += `<path d="${nastro(f, () => mix(6.4, 2.6, q))}"/>`; } return s; }
  // i due veli sui bordi: le fibre dell'iride quando il tempo rallenta, il vetro rotto quando fa male. Il centro resta sempre libero
  _velature() {
    const k = 760 / Math.max(this.w, this.h), W = Math.round(this.w * k), H = Math.round(this.h * k), { istante: c, ferita: d } = this.e; if (c.width === W && c.height === H) return; c.width = d.width = W; c.height = d.height = H; const cx = W / 2, cy = H / 2, x = c.getContext('2d'), y = d.getContext('2d'), caso = dado(8), alone = (g, passi) => { g.save(); g.translate(cx, cy); g.scale(cx, cy); const s = g.createRadialGradient(0, 0, 0, 0, 0, 1.42); for (const [q, col] of passi) s.addColorStop(q, col); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); };
    alone(x, [[0, 'rgba(10,50,150,0)'], [0.52, 'rgba(10,50,150,0)'], [0.74, 'rgba(10,54,160,.42)'], [1, 'rgba(4,16,70,.9)']]); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 620; i++) { const a = ((i + caso()) / 620) * TAU, t0 = 0.8 + caso() ** 2 * 0.5, t1 = t0 + 0.16 + caso() * 0.7, k = caso(), p = (t) => [cx + Math.cos(a) * cx * t, cy + Math.sin(a) * cy * t], [ax, ay] = p(t0), [bx, by] = p(t1), g = x.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, 'rgba(210,238,255,0)'); g.addColorStop(0.2, k > 0.8 ? '#eaf6ff' : '#7cc6ff'); g.addColorStop(1, 'rgba(60,140,255,.25)'); x.strokeStyle = g; x.globalAlpha = 0.16 + 0.6 * k * k; x.lineWidth = 0.6 + 1.5 * k; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); }
    alone(y, [[0, 'rgba(60,4,4,0)'], [0.44, 'rgba(60,4,4,0)'], [0.7, 'rgba(66,6,4,.55)'], [1, 'rgba(26,1,3,.96)']]); const u = Math.min(W, H) / 430, q = dado(77); for (const [fx, fy, r] of [[1, 0.3, 170], [0.62, 1.01, 130], [0, 0.46, 140], [0.3, -0.01, 110]]) rompi(y, fx * W, fy * H, r * u, '#ff4a2c', q, 7, 0.7 * u);
  }

  // ---------- battaglia ----------
  hud({ vita = 0, vitaMax = 1, energia = 0, energiaMax = 1, fiato = 0, fiatoMax = 1, visibile = true }) {
    const e = this.e, s = this.s, p = s.p; this._se('vis', !!visibile, (v, prima) => { this.r.classList.toggle('gioca', v); const m = this.mezzo; if (m && m.t < 0.3) this._posto(m); if (v && prima === false) this._viaCartello(2200); }); if (!visibile) return;
    const barra = (n, q, max, w) => { this._se(n, Math.round(lim(q) * 500), (v) => { for (const i of (this['b' + n] ||= [...e.vitali.querySelectorAll(`.s-barra.${n} i`)])) i.style.transform = `translateX(${(v / 500 - 1) * 100}%)`; }); this._se(n + 'M', max, () => { e.vitali.querySelector('.s-barra.' + n).style.width = Math.round(w) + 'px'; }); };
    // sul telefono la fila si ferma prima del tasto del menu (dritto) o della barra del nemico (sdraiato)
    const k = this.forma === 'largo' ? 1 : Math.min(1, (this.forma === 'dritto' ? this.w - 122 : this.w * 0.32 - 47) / 318); this._se('formaBarre', this.forma + this.w, () => { this.c.vitaM = this.c.energiaM = this.c.fiatoM = null; });
    barra('vita', vita / vitaMax, vitaMax, Math.min(430, 214 + (vitaMax - 164) * 0.36) * k); barra('energia', energia / energiaMax, energiaMax, Math.min(330, 156 + (energiaMax - 72) * 0.7) * k); barra('fiato', fiato / fiatoMax, fiatoMax, Math.min(280, 132 + (fiatoMax - 100) * 0.9) * k);
    this._se('nVita', Math.max(vita > 0 ? 1 : 0, Math.round(vita)), (v, prima) => { (this.nCifra ||= e.vitali.querySelector('.s-cifra')).textContent = v; if (prima !== undefined && v < prima - 1) { this.mio.batti(); if (!this.calmo) e.medaglia.animate([{ transform: 'translate(-5px, 3px)' }, { transform: 'translate(4px, -2px)' }, { transform: 'none' }], { duration: 190 }); } });
    this._se('basso', vita / vitaMax < R.vita.bassa && vita > 0, (v) => { e.vitali.classList.toggle('basso', v); e.tasti.cura.classList.toggle('serve', v); this.mio.tinta(v ? 'brace' : 'ghiaccio'); });
    this._se('stanco', fiato <= 1, (v) => e.vitali.classList.toggle('stanco', v)); this._se('rango', p.rango, (v) => { const r = e.medaglia.querySelector('.s-rango'); r.textContent = v; r.style.color = R.coloriRango[v]; });
    this._se('arma', p.arma + s.potenza, () => { e.arma.innerHTML = spada(p.arma) + `<span>${testo(s.arma.nome)}${s.potenza ? ' +' + s.potenza : ''}</span>`; }); const f = s.quante('pozione'); this._se('fiale', f, (v) => { e.fiala.classList.toggle('on', v > 0); e.tasti.cura.classList.toggle('on', v > 0); e.fiala.querySelector('b').textContent = e.tasti.cura.querySelector('.quante').textContent = v; });
    this._se('compagno', !!s.compagno, (v) => e.tasti.niumon.classList.toggle('on', v)); if (this.espV === null) { this.espV = this._espOra(); this._mostraEsp(); }
  }
  _espOra() { const p = this.s.p; return p.livello + (p.livello >= R.livello.massimo ? 0 : Math.min(0.999, p.esp / espPer(p.livello))); }
  _mostraEsp() { const l = Math.floor(this.espV + 1e-6), n = Math.round((this.espV - l) * GIRI_ESP); this._se('esp', n, (v, prima = 0) => { for (let i = Math.min(v, prima); i < Math.max(v, prima); i++) this.tratti[i].classList.toggle('on', i < v); this.tratti.forEach((t, i) => t.classList.toggle('capo', i === v - 1)); }); this._se('quasi', this.espV - l > 0.85, (v) => this.e.medaglia.classList.toggle('quasi', v)); this._se('liv', l, (v, prima) => { const b = this.e.medaglia.querySelector('.s-liv'); b.textContent = v; b.classList.toggle('tre', v > 99); if (prima !== undefined) { this._classe(this.e.medaglia, 'sale', 900); this.mio.batti(); } }); }
  _piuEsp(n) { this.piu = (this.piu || 0) + Math.round(n); const el = this.e.medaglia.querySelector('.s-piu'); el.textContent = '+' + cifre(this.piu) + ' esp'; el.classList.add('on'); clearTimeout(this.tPiu); this.tPiu = setTimeout(() => { el.classList.remove('on'); this.piu = 0; }, 1700); }
  _classe(el, c, ms) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); }

  nemico(n) {
    const e = this.e.nemico; this._se('nem', !!n, (v) => { e.classList.toggle('on', v); this._scosta(); }); this._se('boss', !!n?.boss, (v) => { if (v) this._viaCartello(); }); this._se('sotto', n ? (n.boss ? 'boss' : 'nemico') + (n.aperto ? ' varco' : '') : !this.c.vis && this.c.inv ? 'salta' : '', (v) => { this.e.pila.dataset.sotto = v; if (!v) this._avanti(); }); if (!n) return; this.eN ||= { nome: e.querySelector('.testa b'), liv: e.querySelector('.liv'), rango: e.querySelector('.rango'), vita: [...e.querySelectorAll('.vita i')], tenuta: e.querySelector('.tenuta i'), varco: e.querySelector('.varco') }; const q = this.eN;
    this._se('nemC', n.nome + n.livello + n.rango + !!n.boss, () => { const fuori = n.rango === '???'; q.nome.textContent = n.nome; q.liv.textContent = 'livello ' + (fuori || n.livello == null ? '???' : n.livello); q.rango.textContent = fuori ? '?' : n.rango; q.rango.style.color = R.coloriRango[n.rango] || '#ff5a3c'; e.classList.toggle('boss', !!n.boss); e.classList.toggle('fuori', fuori); for (const i of q.vita) i.classList.add('fermo'); this.c.nemV = null; this._classe(e, 'nuovo', 500); requestAnimationFrame(() => requestAnimationFrame(() => { for (const i of q.vita) i.classList.remove('fermo'); })); });
    this._se('nemV', Math.round(lim(n.vita / n.vitaMax) * 1000), (v, p) => { for (const i of q.vita) i.style.transform = `scaleX(${v / 1000})`; if (p > v && n.boss && !this.calmo) e.animate([{ transform: 'translate(-50%, 2px)' }, { transform: 'translate(-50%, 0)' }], { duration: 120 }); });
    this._se('nemT', Math.round(lim((n.tenuta ?? 1) / (n.tenutaMax || 1)) * 200), (v) => { q.tenuta.style.transform = `scaleX(${v / 200})`; });
    this._se('nemA', !!n.aperto, (v) => { e.classList.toggle('aperto', v); this.e.tasti.pesante.classList.toggle('ora', v); if (v) q.varco.textContent = 'Senza difesa. Colpo pesante, adesso.'; });
  }
  abilita(l) {
    for (let i = 0; i < 4; i++) {
      const a = l?.[i], q = this.ab[i], id = a?.id || null, A = ABILITA[id]; if (id !== q.id) { q.id = id; q.tot = A?.attesa || 1; q.icona.innerHTML = id ? ico(A?.icona || id) : ''; q.el.classList.toggle('vuota', !id); q.el.setAttribute('aria-label', A ? A.nome : 'Posto vuoto'); this.c['p' + i] = undefined; }
      if (!id) continue; const r = Math.max(0, a.resta || 0); if (r > q.tot) q.tot = r; const v = Math.round(lim(r / q.tot) * 120); this._se('r' + i + id, v, (x) => { q.palp.style.transform = `translateY(${(x / 120 - 1) * 104}%)`; }); this._se('s' + i, r > 0 ? (r < 1 ? r.toFixed(1).replace('.', ',') : Math.ceil(r)) : '', (x) => { q.resta.textContent = x; });
      this._se('p' + i, a.pronta ? 2 : r > 0 ? 1 : 0, (x, p) => { q.el.classList.toggle('pronta', x === 2); q.el.classList.toggle('fiacca', x === 0); q.el.classList.toggle('attesa', x === 1); if (x === 2 && p === 1) this._classe(q.el, 'torna', 520); });
    }
  }
  mirino({ x = 0, y = 0, visibile = false, aperto = false } = {}) {
    const m = this.e.mirino; this._se('mir', !!visibile, (v) => { m.classList.toggle('on', v); }); if (!visibile) return; this._se('mirP', n1(x) + ' ' + n1(y), () => { m.style.transform = `translate(${n1(x)}px, ${n1(y)}px)`; });
    this._se('mirA', !!aperto, (v) => { m.classList.toggle('aperto', v); const s = m.querySelector('.stringe'); this.aStringe?.cancel(); if (v) this.aStringe = s.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.36)', opacity: 0.9 }], { duration: R.tenuta.aperto * 1000, fill: 'forwards' }); });
  }
  // id (facoltativo): attacca schiva para pesante azione menu pozione. Sul telefono quel tasto chiama il dito.
  // Nei filmati («Salta») sta piccolo nell'angolo in alto a destra, lontano dalle facce e dalle finestre in basso
  invito(o) { const e = this.e.invito; this._se('inv', o ? (o.tasto || '') + '|' + o.testo : null, (v) => { if (v !== null) { const k = e.querySelector('kbd'); k.textContent = o.tasto || ''; k.hidden = !o.tasto; e.querySelector('span').textContent = o.testo; e.classList.toggle('film', !this.c.vis); } e.classList.toggle('on', v !== null); }); this._se('chiama', o?.id ? TASTO_DI[o.id] || o.id : null, (v, p) => { this.e.tasti[p]?.classList.remove('chiama'); this.e.tasti[v]?.classList.add('chiama'); }); }

  // 4. dove andare. o: { x, y, visibile, dist, testo, giro } a ogni fotogramma, oppure null. x, y in px sullo schermo; se non e' visibile conta giro (radianti, 0 in alto, in senso orario)
  meta(o) {
    const e = this.e.meta, on = !!o && !!this.c.vis && !this.c.combo && !this.occupata && !(this.ovale.stretto && this.c.inv) && o.dist > (this.c.metOn ? 6 : 7); this._se('metOn', on, (v) => { e.classList.toggle('on', v); if (v) this.met = null; }); if (!on) return;
    const O = this.ovale, giu = this.c.inv ? O.giu2 : O.giu, raggi = (s, c) => Math.hypot(s / (s < 0 ? O.sx : O.dx), c / (c < 0 ? O.Y - O.su : giu - O.Y)); let x = o.x, y = o.y, g = o.giro || 0, fuori = !o.visibile; if (!fuori && raggi(x - O.X, y - O.Y) > 1) { fuori = true; g = Math.atan2(x - O.X, O.Y - y); }
    if (fuori) { const s = Math.sin(g), c = -Math.cos(g), l = 1 / raggi(s, c); x = O.X + s * l; y = O.Y + c * l; if (O.lato) y = Math.min(y, mix(giu, O.lato, lim((Math.abs(x - O.X) / this.z - 58) / 52))); if (O.fd) x = Math.min(x, mix(O.fd[0], O.fd[2], lim((y - O.fd[1]) / (O.fd[3] - O.fd[1])))); if (O.fs) x = Math.max(x, mix(O.fs[0], O.fs[2], lim((y - O.fs[1]) / (O.fs[3] - O.fs[1])))); }
    // dal bordo al bersaglio, e ritorno, scivola invece di saltare
    const m = this.met ||= { x, y, fuori, giu, t: 0 }; if (m.fuori !== fuori || m.giu !== giu) { m.fuori = fuori; m.giu = giu; m.t = 0.4; } if (m.t > 0) { const d = this.dt || 0.016, k = 1 - Math.exp(-d * 13); m.t -= d; m.x += (x - m.x) * k; m.y += (y - m.y) * k; } else { m.x = x; m.y = y; }
    this._se('metP', n1(m.x) + 'px, ' + n1(m.y) + 'px', (v) => { e.style.transform = `translate(${v})`; }); this.eM ||= { p: e.querySelector('.palpebra'), u: e.querySelector('.pup'), n: [...e.querySelectorAll('p')].map((q) => q.appendChild(document.createTextNode(''))) }; const q = this.eM;
    this._se('metF', fuori, (v) => e.classList.toggle('fuori', v)); this._se('metG', fuori ? Math.round((g * 90) / Math.PI) * 2 : null, (v) => { const a = ((v || 0) * Math.PI) / 180; if (v !== null) q.p.style.transform = `rotate(${v}deg)`; q.u.style.transform = v === null ? '' : `translate(${n1(Math.sin(a) * 4.4)}px, ${n1(-Math.cos(a) * 2.6)}px)`; });
    this._se('metD', o.dist >= 100 ? Math.round(o.dist / 5) * 5 : Math.round(o.dist), (v) => { q.n[0].data = cifre(v) + ' m'; }); this._se('metT', o.testo || '', (v) => { q.n[1].data = v; });
  }

  // i numeri dei colpi: nascono nel punto del mondo e lo seguono mentre la camera gira
  numero({ x, y, z, testo: t, tipo = 'danno' }) {
    let n = this.num.find((q) => q.t >= q.dura) || this.num.reduce((a, b) => (a.t / a.dura > b.t / b.dura ? a : b)); const D = { danno: 0.72, critico: 1.05, preso: 0.8, cura: 1.15, parata: 0.7, perfetta: 1.1, esecuzione: 1.5 }; Object.assign(n, { x, y, z, tipo, t: 0, dura: D[tipo] || 0.8, dx: (Math.random() - 0.5) * (tipo === 'critico' ? 90 : 76), su: tipo === 'preso' ? -26 : tipo === 'cura' ? 62 : 44 + Math.random() * 26, g: tipo === 'esecuzione' ? -5 : tipo === 'critico' ? -8 + Math.random() * 4 : 0 });
    n.el.className = 's-num ' + tipo; n.el.textContent = typeof t === 'number' ? cifre(t) : t; n.mezzo = typeof t === 'number' ? 0 : n.el.offsetWidth / 2; /* le parole non escono mai dai bordi */
  }
  _numeri(dt) {
    for (const n of this.num) {
      if (n.t >= n.dura) continue; n.t += dt; if (n.t >= n.dura) { n.el.style.opacity = 0; continue; } const p = this.proietta(n.x, n.y, n.z); if (!p.ok) { n.el.style.opacity = 0; continue; } const q = n.t / n.dura, o = 1 - (1 - q) ** 3, z = this.z, b = Math.min(1, n.t / 0.13), forte = n.tipo === 'critico' || n.tipo === 'esecuzione' || n.tipo === 'perfetta';
      const s0 = this.calmo ? 1 : (forte ? mix(2.5, 1, 1 - (1 - b) ** 3) : mix(1.55, 1, b)) * (forte ? 1 + 0.05 * q : 1), s = n.mezzo && b >= 1 ? Math.min(s0, (this.w - 24) / (2 * n.mezzo)) : s0, fermo = n.tipo === 'perfetta' || n.tipo === 'parata' || n.tipo === 'esecuzione', alto = p.y - n.su * (fermo ? 0.6 : 1) * o * z, y = forte || fermo ? Math.max(alto, this.ovale.su + 12 * z) : alto; /* le scritte grandi restano sotto il nome del nemico */ n.el.style.opacity = Math.min(1, n.t / 0.04, (1 - q) * 3.4).toFixed(2); const x0 = p.x + (fermo ? 0 : n.dx * o * z), mx = n.mezzo ? Math.min(this.w / 2, n.mezzo * s + 14) : 0; n.el.style.transform = `translate(${n1(mx ? Math.max(mx, Math.min(this.w - mx, x0)) : x0)}px, ${n1(y)}px) translate(-50%, -50%) rotate(${n1(n.g)}deg) scale(${s.toFixed(2)})`;
    }
  }
  combo(n) {
    const e = this.e.combo; if (!(n > 1)) { this._se('combo', 0, () => e.classList.remove('on')); return; } if (this.c.combo === n) return; this.c.combo = n; e.querySelector('b').textContent = n; e.classList.add('on'); e.dataset.grado = n >= 50 ? 3 : n >= 25 ? 2 : n >= 10 ? 1 : 0;
    if (!this.calmo) e.querySelector('b').animate([{ transform: 'scale(1.5) rotate(-4deg)' }, { transform: 'none' }], { duration: 210, easing: 'cubic-bezier(.2,.9,.2,1)' }); this.aCombo?.cancel(); this.aCombo = e.querySelector('i').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: R.combo.dura * 1000, fill: 'forwards' }); this.tCombo = R.combo.dura;
  }
  avviso({ testo: t, tipo = 'oggetto', colore, n } = {}) {
    const a = this.avvisi ||= new Map(), k = tipo + t; let v = a.get(k); if (v) { v.n += n || 0; v.el.querySelector('b').textContent = v.n ? '+' + cifre(v.n) : ''; this._classe(v.el, 'cresce', 260); } else { const el = crea(`<div class="s-avviso" data-tipo="${testo(tipo)}">${ico(tipo === 'oggetto' || tipo === 'esp' ? icoDi(t) : DISEGNI[tipo] ? tipo : 'menu')}<b>${n ? '+' + cifre(n) : ''}</b><span>${testo(t)}</span></div>`); if (colore) el.querySelector('svg').style.color = colore; v = { el, n: n || 0 }; a.set(k, v); this.e.avvisi.append(el); if (a.size > 5) { const [p, w] = a.entries().next().value; w.el.remove(); clearTimeout(w.t); a.delete(p); } }
    clearTimeout(v.t); v.t = setTimeout(() => { v.el.classList.add('via'); a.delete(k); setTimeout(() => v.el.remove(), 320); }, 2900);
  }
  // il nome di un luogo o di un custode. Se ne va appena c'e' la barra del boss; quando finisce un filmato se ne va anche lui, ma resta il tempo di leggerlo
  cartello(nome, sotto = '') { const c = this.e.cartello; this.aCart?.cancel(); this.aCart = null; clearTimeout(this.tCart); c.querySelector('b').textContent = nome; c.querySelector('.t span').textContent = sotto; c.classList.toggle('lungo', nome.length > 17); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); this.daCart = performance.now(); this.tCart = setTimeout(() => { c.classList.remove('on'); this._avanti(); }, 3600); this.suona('luogo'); }
  _viaCartello(almeno = 0) {
    const c = this.e.cartello, resta = almeno - (performance.now() - this.daCart); if (!c.classList.contains('on') || this.aCart) return; clearTimeout(this.tCart); if (resta > 0) { this.tCart = setTimeout(() => this._viaCartello(), resta); return; }
    const a = this.aCart = c.animate([{ opacity: getComputedStyle(c).opacity }, { opacity: 0 }], { duration: 250, fill: 'forwards' }); a.onfinish = () => { c.classList.remove('on'); a.cancel(); if (this.aCart === a) this.aCart = null; this._avanti(); };
  }
  istante(q) { this._se('ist', Math.round(lim(q) * 40), (v) => { const e = this.e.istante; e.style.opacity = v / 40; if (!this.calmo) e.style.transform = `scale(${(1.3 - 0.3 * (v / 40)).toFixed(3)})`; this.mio.pupilla(v > 4 ? 0.8 : 1); }); }
  // il colpo preso: si accende e si spegne da se'. Chi la chiama a ogni fotogramma la tiene al suo livello
  ferita(q) { this.dolore = Math.max(this.dolore, lim(q)); if (!q) this.dolore = 0; this._dolore(); }
  _dolore() { this._se('fer', Math.round(this.dolore ** 0.7 * 40), (v) => { this.e.ferita.style.opacity = v / 40; }); }
  // il velo sono due palpebre: si chiudono e si riaprono
  velo(si, dur = 0.5) { const v = this.e.velo; clearTimeout(this.tVelo); v.classList.remove('mezzo'); v.style.setProperty('--d', dur + 's'); void v.offsetWidth; v.classList.toggle('on', !!si); clearTimeout(this.tAttende); v.classList.remove('attende'); if (si) this.tAttende = setTimeout(() => v.classList.add('attende'), dur * 1000 + 700); return new Promise((ok) => setTimeout(ok, dur * 1000 + 30)); }

  // ---------- la missione in corso, in alto e in punta di piedi ----------
  _segna(ev, x) {
    const p = this.s.p, e = this.e.missione, m = MISSIONI[p.missione]; let t, sotto;
    if (m) { t = m.titolo; const f = m.fai.find((q) => (p.passi[q.id] || 0) < q.quante) || m.fai[0]; sotto = f.testo + (f.quante > 1 ? ` <b>${cifre(p.passi[f.id] || 0)}</b> di ${cifre(f.quante)}` : ''); } else if (p.fatte.includes('risposta')) { const l = R.esame[p.rango], su = R.ranghi[R.ranghi.indexOf(p.rango) + 1]; if (l && p.livello < l) { t = `Esame di rango ${su}`; sotto = `Al livello ${l}. ${l - p.livello === 1 ? 'Ne manca uno' : 'Ne mancano ' + (l - p.livello)}.`; } else { t = 'Varchi aperti'; sotto = 'Chiudine uno e sali ancora.'; } }
    const h = t ? `${ico('menu')}<p class="t">${testo(t)}</p><p class="d">${sotto}</p>` : ''; if (this.c.mis !== h) { const prima = this.c.mis; this.c.mis = h; let c = e.querySelector('.ora'); if (!c) { e.innerHTML = '<div class="ora"></div><div class="giorno"></div>'; c = e.firstElementChild; } c.classList.toggle('vuota', !h); if (h) c.innerHTML = h; c.dataset.tipo = m?.tipo || 'libero'; if (prima && h) this._classe(c, 'cambia', 900); }
    // la giornaliera si affaccia solo quando passa un quarto di strada, poi si fa da parte
    if (ev === 'giornaliera' && x?.cosa) { const f = GIORNALIERA.fai.find((q) => q.id === x.cosa), g = Math.floor((x.ora / x.quante) * 4); if (f && this.c['g' + x.cosa] !== g) { const nuovo = this.c['g' + x.cosa] !== undefined || g > 0; this.c['g' + x.cosa] = g; if (nuovo) { const d = e.querySelector('.giorno'); d.innerHTML = `${testo(f.testo)} <b>${cifre(x.ora)}</b> di ${cifre(x.quante)}${f.unita ? ' ' + f.unita : ''}`; d.classList.toggle('fatta', x.ora >= x.quante); d.classList.add('on'); clearTimeout(this.tGio); this.tGio = setTimeout(() => d.classList.remove('on'), 3200); } } } else if (ev === 'giornaliera' && x?.nuova) for (const f of GIORNALIERA.fai) delete this.c['g' + f.id];
  }

  // ---------- a ogni fotogramma del gioco ----------
  aggiorna(dt) {
    this.dt = dt;    this._numeri(dt); for (const o of this.occhi) o.vivi(dt); if (this.dolore > 0) { this.dolore = Math.max(0, this.dolore - dt * Math.max(0.35, this.dolore * 1.7)); this._dolore(); } if (this.tCombo > 0 && (this.tCombo -= dt) <= 0) this.combo(0);
    if (this.espV !== null && this.c.vis) { const m = this._espOra(); if (m < this.espV - 1e-6) { this.espV = m; this._mostraEsp(); } else if (m > this.espV + 1e-6) { const l = Math.floor(this.espV + 1e-6); this.espV = Math.min(m, this.espV + dt * Math.max(0.55, (m - this.espV) * 2.2)); if (Math.floor(this.espV + 1e-6) > l && m >= l + 1) this.espV = Math.max(this.espV, l + 1); this._mostraEsp(); } }
  }

  // ---------- tasti a schermo ----------
  tocco(si) { this.inTocco = !!si; this.r.classList.toggle('tocco', this.inTocco); this._misura(); }
  _lega(el, nome) {
    const dita = new Set(), su = (ev) => { if (dita.delete(ev.pointerId) && !dita.size) { el.classList.remove('giu'); this.comando(nome, false); } }; el._lascia = () => { if (dita.size) { dita.clear(); el.classList.remove('giu'); this.comando(nome, false); } };
    el.addEventListener('pointerdown', (ev) => { if (!this.inTocco || (this.occupata && nome !== 'menu')) return; ev.preventDefault(); dita.add(ev.pointerId); if (dita.size === 1) { el.classList.add('giu'); this.comando(nome, true); } try { el.setPointerCapture(ev.pointerId); } catch { /* niente */ } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, su);
  }
  _lasciaTutto() { for (const b of Object.values(this.e.tasti)) b._lascia?.(); }

  // ---------- le finestre ----------
  // tipo, sopra, titolo, righe, elenco, premio, bottoni, attesa (secondi: la linea di luce si accorcia e poi si chiude da sola), lato. Torna l'id del bottone, o null
  finestra(o) { return new Promise((ok) => { const f = { tipo: 'messaggio', ...o, righe: [].concat(o.righe || []).map(lega), ok }; (f.lato === 'destra' ? this.codaD : this.codaC).push(f); this._avanti(); }); }
  _avanti() { if (!this.mezzo && this.codaC.length && !this.scena) this._apri(this.codaC.shift(), false); const posti = this.forma === 'largo' && !(this.c.nem && this.h < 640) ? 2 : 1; if (this.forma === 'dritto' && this.e.cartello.classList.contains('on')) return; /* sul telefono dritto stanno nello stesso posto: prima il nome del luogo, poi la finestra */ while (this.codaD.length && this.vive.filter((v) => v.destra).length < posti) this._apri(this.codaD.shift(), true); }
  _corpo(f) {
    return f.html || `<div class="s-corpo">${f.sopra ? `<p class="s-sopra">${testo(f.sopra)}</p>` : ''}${f.titolo ? `<h2 class="s-tit">${testo(f.titolo)}</h2>` : ''}<div class="s-righe ${f.titolo ? '' : 'sole'}">${f.righe.map((r) => `<p><span></span><span class="poi">${testo(r)}</span></p>`).join('')}</div>${f.elenco?.length ? `<ul class="s-elenco">${f.elenco.map(obiettivo).join('')}</ul>` : ''}${f.premio?.length ? `<ul class="s-premio">${f.premio.map(dono).join('')}</ul>` : ''}${f.bottoni?.length ? `<div class="s-bottoni">${f.bottoni.map((b, i) => bottone({ ...b, primo: b.primo ?? (i === 0 && !f.bottoni.some((q) => q.primo)) })).join('')}</div>` : ''}</div>`;
  }
  _apri(f, destra) {
    if (f.tipo === 'livello') { if (!destra) return this._livello(f); this._gradino(f); } const A = f.tipo === 'abilita' && Object.entries(ABILITA).find(([k, a]) => k === f.id || a.nome === f.titolo), ferma = !destra && !!f.bottoni?.length;
    const el = crea(`<section class="s-fin ${destra ? 's-destra' : 's-mezzo'}" data-tipo="${testo(f.tipo)}" ${ferma ? 'role="dialog" aria-modal="true"' : 'role="status"'} aria-label="${testo(f.detto || [f.sopra, f.titolo, ...f.righe].filter(Boolean).join('. '))}"><div class="s-vetro">${destra ? '' : '<canvas></canvas>'}</div><div class="s-filo su"><div>${FILO}</div></div><div class="s-piede"><div class="s-filo giu"><div>${FILO}</div></div>${ANGOLO}</div>${OCCHIO(A ? `<span class="s-nata">${ico(A[1].icona, 'fuori')}${ico(A[1].icona, 'dentro')}</span>` : f.tipo === 'richiamo' ? fuoco(f.mostro) : f.dentro || '')}${this._corpo(f)}</section>`);
    if (!ferma && !destra) el.classList.add('sola'); if (f.bottoni?.length > 2) el.classList.add('tre');
    const tinta = f.tinta || TINTA[f.tipo] || 'ghiaccio', o = new Occhio(el.querySelector('.s-occhio'), tinta, destra ? 128 : 256); if (A || f.dentro || f.tipo === 'richiamo') o.prossimo = Infinity; /* un occhio che porta un segno non batte: lo coprirebbe */ if (destra) this.e.pila.append(el); else this.e.strati.append(el); riempi(el); colora(el); if (f.tipo === 'livello') dipingiIride(o.c, { spicchi: this._spicchi(), pupilla: 0.5 });
    const tot = f.righe.join('').length, v = { f, el, o, destra, ferma, righe: [...el.querySelectorAll('.s-righe p')].map((p, i) => ({ a: p.firstChild, b: p.lastChild, t: f.righe[i] })), n: 0, tot, t: 0, parte: this.calmo ? 0 : destra ? 0.42 : 0.62, filo: el.querySelector('.s-filo.su > div'), attesa: f.attesa || (ferma ? 0 : (destra ? 2.6 : 2.2) + 0.052 * (tot + (f.titolo || '').length) + (f.elenco?.length || 0) * 0.5 + (f.premio?.length || 0) * 0.45) };
    if (f.tipo === 'pericolo') o.pupilla(0.3, 1.35); else if (f.tipo === 'urgente' || f.tipo === 'penalita') o.pupilla(0.6); else if (f.tipo === 'ricompensa' || f.tipo === 'richiamo') o.pupilla(1.2); if (A) o.pupilla(2.1); if (this.calmo || !tot) this._scritto(v);
    if (!destra) { this.mezzo = v; v.tinta = tinta; this._posto(v); this._fibre(v); }
    if (ferma) { this.r.classList.add('ferma'); this._lasciaTutto(); this.tornaA = document.activeElement; el.addEventListener('click', (ev) => { const b = ev.target.closest('.s-btn'); if (v.t < 0.4) return; if (b) this._scegli(v, b); else this._scritto(v); }); el.addEventListener('pointermove', (ev) => { if (v.scritto) this._versoOcchio(v.o, ev.clientX, ev.clientY); }); setTimeout(() => (el.querySelector('.s-btn.primo') || el.querySelector('.s-btn'))?.focus({ preventScroll: true }), 60); } else if (!destra) el.addEventListener('click', () => (v.scritto ? this._chiudi(v, null) : this._scritto(v)));
    this.vive.push(v); this._scosta(); this.suona(destra && f.tipo !== 'livello' ? 'avviso' : SUONO[f.tipo.split(' ')[0]] || 'stato'); this._vivi(); return v;
  }
  _fibre(v) { const { el, f, tinta } = v, c = el.querySelector('canvas'), r = parseFloat(getComputedStyle(el).getPropertyValue('--r')) * 1.3 || 60; c.width = Math.min(1100, el.offsetWidth * 1.3); c.height = Math.min(900, el.offsetHeight * 1.3); dipingiFibre(c, r, r, { oro: '#ffc766', brace: '#ff5a3c', fredda: '#8fb4ff' }[tinta] || '#58b8ff', f.tipo === 'ricompensa' ? '#ffc766' : f.tipo === 'pericolo' ? '#ff5a3c' : null); }
  // dove sta una finestra al centro. Mentre si gioca le frasi senza bottoni vanno in alto. Nei filmati tutto va in basso, largo e sottile, cosi' le facce restano scoperte;
  // se nemmeno cosi' sta sotto il 45% dell'altezza, resta in mezzo. Sul telefono sdraiato, con la barra del browser, una missione lunga esce dallo schermo: allora si apre su due colonne
  _posto(v, daccapo) {
    const { el } = v, gioca = this.r.classList.contains('gioca'); if (v.speciale) return; if (!v.ferma) { el.classList.toggle('alta', gioca); return; } const film = !gioca && !this.scena && !this.aperto, era = el.classList.contains('bassa'), doppia = el.classList.contains('due'); if (film === era && !daccapo && v.posta) return; v.posta = true;
    const c = el.querySelector('.s-corpo'), torna = () => { const d = c.querySelector('.s-lato'); if (d) d.replaceWith(...d.childNodes); el.classList.remove('bassa', 'due'); }, due = () => { const d = document.createElement('div'); d.className = 's-lato'; d.append(...[...c.children].filter((q) => q.matches(this.w <= 760 && c.querySelector('.s-elenco') ? '.s-elenco, .s-bottoni' : '.s-elenco, .s-premio, .s-bottoni'))); c.append(d); el.classList.add('due'); };
    if (era || doppia) torna(); if (film) { el.classList.add('bassa'); if (this.forma !== 'dritto') due(); if (el.offsetHeight * this.z > this.h * 0.455) torna(); }
    if (this.forma === 'sdraiato' && !el.classList.contains('due') && el.offsetHeight * this.z > this.h - 32) due();
    if ((daccapo || el.classList.contains('bassa') !== era || el.classList.contains('due') !== doppia) && v.t) this._fibre(v);
  }
  // sul telefono sdraiato le finestre piccole prendono il posto della missione in corso; su quello dritto e corto lo prende la barra del nemico
  _scosta() { this._se('scosta', (this.forma === 'sdraiato' && this.vive.some((v) => v.destra && !v.via)) || (!!this.corto && !!this.c.nem), (v) => this.e.missione.classList.toggle('sotto', v)); }
  // chiude subito le finestre a destra, anche quelle in fila: si chiama quando comincia un filmato
  sgombra() { for (const f of this.codaD.splice(0)) f.ok(null); for (const v of this.vive) if (v.destra && !v.via) { v.svelta = true; v.dura = 200; this._chiudi(v, null); } }
  _scegli(v, b) { if (v.via || b.getAttribute('aria-disabled')) return; this.suona(b.classList.contains('primo') ? 'conferma' : 'annulla'); b.classList.add('scelto'); this._chiudi(v, b.dataset.id); }
  _scritto(v) { if (v.scritto) return; v.scritto = true; for (const r of v.righe) { r.a.textContent = r.t; r.b.textContent = ''; } v.el.classList.add('scritto'); v.o.guarda(0, 0); }
  _chiudi(v, id) {
    if (v.via) return; v.via = true; v.vola?.(); v.el.classList.add(v.svelta ? 'svanisce' : 'chiude'); if (v.ferma) this.r.classList.remove('ferma'); this._scosta(); setTimeout(() => { v.el.remove(); this.vive = this.vive.filter((q) => q !== v); this.occhi.delete(v.o); if (this.mezzo === v) { this.mezzo = null; if (v.ferma) this.tornaA?.focus?.({ preventScroll: true }); } v.f.ok(id); this._avanti(); }, this.calmo ? 120 : v.dura || 260);
  }
  _versoOcchio(o, x, y) { const r = o.el.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 160); o.guarda((dx / l) * k, (dy / l) * k); }
  // il giro delle finestre va per conto suo: scrive anche quando il gioco e' fermo
  _vivi() { if (this.raf) return; let p = performance.now(); const g = (t) => { const dt = Math.min(0.1, (t - p) / 1000); p = t; this._passo(dt); this.raf = this.vive.length || this.aperto || this.scena ? requestAnimationFrame(g) : 0; }; this.raf = requestAnimationFrame(g); }
  _passo(dt) {
    for (const v of this.vive) {
      if (v.via) continue; v.t += dt; v.o?.vivi(dt); if (!v.scritto && v.t > v.parte && !v.speciale) { const prima = v.n; v.n += dt * (v.destra ? 130 : 105); let k = Math.floor(v.n), i = 0; while (i < v.righe.length && k >= v.righe[i].t.length) { const r = v.righe[i]; if (r.b.textContent) { r.a.textContent = r.t; r.b.textContent = ''; } k -= r.t.length; i++; } const r = v.righe[i]; if (!r) this._scritto(v); else { r.a.textContent = r.t.slice(0, k); r.b.textContent = r.t.slice(k); if (!v.destra) { const b = r.b.getClientRects()[0]; if (b) this._versoOcchio(v.o, b.left, b.top + 8); if (Math.floor(prima / 5) !== Math.floor(v.n / 5)) this.suona('voce'); } } }
      if (v.attesa && !(v.destra && this.occupata)) { v.passa = (v.passa || 0) + dt * (v.destra && this.codaD.length ? 2.2 : 1); /* se altre aspettano, fa in fretta */ const q = 1 - v.passa / v.attesa; if (v.filo && v.t > 0.8) v.filo.style.transform = `scaleX(${Math.max(0, q).toFixed(3)})`; if (q <= 0) this._chiudi(v, null); }
    }
    for (const o of this.occhiMenu || []) o.vivi(dt); if (this.aperto) this._passoMenu?.(dt);
  }

  // ---------- salire di livello: il quadrante dei quaranta livelli fa uno scatto ----------
  _spicchi() { return SPICCHI.map((k) => 0.5 + 0.5 * lungo(this.s.p.stat[k])); }
  _salita(f) { const n = +(String(f.titolo || '').match(/\d+/) || [this.s.p.livello])[0], su = this.ultimoLiv?.livello === n ? this.ultimoLiv.su : 1; return { n, su, punti: f.premio?.find((d) => /punt/i.test(d.nome || ''))?.n ?? su * R.livello.punti }; }
  // in mezzo a una lotta: la finestra piccola a destra, col numero nella pupilla della tua iride
  _gradino(f) { const { n, punti } = this._salita(f); f.detto = `Livello ${n}. ${punti} punti da dare`; f.titolo = 'Livello'; f.dentro = `<b class="s-grado">${n}</b>`; f.premio = [{ nome: 'punti da dare', n: punti, colore: '#ffc766' }]; }
  _livello(f) {
    const p = this.s.p, { n, su, punti } = this._salita(f), da = Math.max(1, n - su), ferma = !!f.bottoni?.length, max = R.livello.massimo, ang = (i) => ((130 + ((i - 1) / (max - 1)) * 280) * Math.PI) / 180, soglie = Object.entries(R.esame).map(([r, l]) => [l, R.ranghi[R.ranghi.indexOf(r) + 1]]);
    const tacche = Array.from({ length: max }, (_, k) => { const i = k + 1, a = ang(i), s = soglie.find((q) => q[0] === i), r1 = s ? 178 : 169, c = Math.cos(a), d = Math.sin(a), rm = (152 + r1) / 2; return `<path class="${i <= da ? 'on' : ''} ${i > da && i <= n ? 'nuova' : ''}" d="${T(c * 152, d * 152, c * rm, d * rm, c * r1, d * r1, s ? 6.4 : 4.6)}"/>` + (s ? `<text class="${i <= n ? 'on' : ''}" x="${n1(c * 193)}" y="${n1(d * 193 + 5)}" fill="${R.coloriRango[s[1]]}">${s[1]}</text>` : ''); }).join(''), pross = p.fatte.includes('risposta') && soglie.find((q) => q[0] > n), righe = f.righe.length ? f.righe : [VOCE.livello[n % VOCE.livello.length]];
    const el = crea(`<section class="s-livello ${ferma ? 'pieno' : 'lampo'}" ${ferma ? 'role="dialog" aria-modal="true"' : 'role="status"'} aria-label="Livello ${n}. ${testo(righe.join(' '))}"><i class="s-taglio"></i><div class="ruota"><i class="alone"></i><canvas width="560" height="560"></canvas><svg class="quadrante" viewBox="-210 -210 420 420">${tacche}</svg><i class="onda"></i><i class="onda due"></i><div class="faville">${'<i><b></b></i>'.repeat(26)}</div><div class="cifra"><span class="v">${da}</span><span class="n">${n}</span></div><p class="nome">Livello</p></div><div class="sotto"><p class="voce">${righe.map(testo).join('<br>')}</p><p class="punti">${Array.from({ length: Math.min(6, punti) }, () => ico('punti')).join('')}<span>${punti} punti da dare</span></p>${pross ? `<p class="pross">Esame di rango ${pross[1]}: ${pross[0] - n === 1 ? 'manca un livello' : `mancano ${pross[0] - n} livelli`}</p>` : ''}${ferma ? `<div class="s-bottoni">${f.bottoni.map((b, i) => bottone({ ...b, primo: b.primo ?? i === 0 })).join('')}</div>` : ''}</div></section>`);
    dipingiIride(el.querySelector('canvas'), { spicchi: this._spicchi(), pupilla: 0.45 }); el.querySelectorAll('.faville i').forEach((i, k) => { i.style.transform = `rotate(${k * 13.85}deg)`; }); const v = { f, el, o: null, ferma, righe: [], scritto: true, t: 0, speciale: true, attesa: f.attesa || (ferma ? 0 : 3.4), dura: 560 }; this.mezzo = v; this.e.strati.append(el);
    if (ferma) { this.r.classList.add('ferma'); this._lasciaTutto(); this.tornaA = document.activeElement; el.addEventListener('click', (ev) => { const b = ev.target.closest('.s-btn'); if (b && v.t > 0.9) this._scegli(v, b); }); setTimeout(() => el.querySelector('.s-btn.primo')?.focus({ preventScroll: true }), 900); }
    // alla fine il quadrante vola nella medaglia in basso: e' li' che il livello resta
    v.vola = () => { if (this.calmo) return; const a = el.querySelector('.ruota').getBoundingClientRect(), b = this.e.medaglia.getBoundingClientRect(); if (!b.width) return; const k = b.width / a.width, z = this.z; el.querySelector('.ruota').animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(b.left + b.width / 2 - a.left - a.width / 2) / z}px, ${(b.top + b.height / 2 - a.top - a.height / 2) / z}px) scale(${k})`, opacity: 0.2 }], { duration: 540, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }); setTimeout(() => this._classe(this.e.medaglia, 'sale', 900), 500); };
    this.vive.push(v); this.suona('livello'); this._vivi(); return v;
  }

  // ---------- il menu del Portatore: un occhio enorme che guarda la scheda che hai scelto ----------
  menu(k = 'stato') {
    if (!SCHEDE[k]) k = 'stato'; if (this.aperto === k) return; const nuovo = !this.aperto; this.aperto = k; if (!nuovo) return this._pagina(true);
    this._lasciaTutto(); this.menuDa = document.activeElement; const m = this.m = crea(`<div class="s-menu" role="dialog" aria-modal="true" aria-label="Finestra del Portatore"><canvas class="s-raggi"></canvas><div class="s-occhione">${OCCHIO('', true)}</div><i class="s-raggio"></i><nav class="s-schede" role="tablist">${Object.entries(SCHEDE).map(([q, n]) => `<button type="button" role="tab" data-scheda="${q}">${ico(q)}<span>${n}</span></button>`).join('')}</nav><div class="s-pagina" role="tabpanel"></div><button type="button" class="s-esci" aria-label="Chiudi">${ico('via')}</button><p class="s-guida"><kbd>Q</kbd><kbd>E</kbd> cambia scheda <kbd>Esc</kbd> torna a giocare</p></div>`);
    this.e.strati.prepend(m); this.r.classList.add('inmenu'); this.occhione = new Occhio(m.querySelector('.s-occhio'), 'ghiaccio', 720); this.occhiMenu = [this.occhione]; this.scelta = { dote: this.s.p.abilita[0], lama: this.s.p.arma };
    // il dito che ha aperto il menu puo' lasciare un clic sulla X comparsa li' sotto: i primi istanti non contano
    const nato = performance.now(); m.addEventListener('click', (ev) => { const b = ev.target.closest('button, [role=switch]'); if (!b || (ev.detail && performance.now() - nato < 350)) return; if (b.dataset.scheda) { this.suona('passa'); this.menu(b.dataset.scheda); } else if (b.classList.contains('s-esci')) { this.suona('annulla'); this.chiudi(); } else if (b.dataset.a) this._azione(b); });
    m.addEventListener('pointerdown', (ev) => { const c = ev.target.closest('.s-curs'); if (!c) return; ev.preventDefault(); c.focus({ preventScroll: true }); let mio = ev.pointerType !== 'touch';   // col dito il cursore si muove solo di lato: in su e in giu' scorre la pagina, e il valore resta com'era
      const metti = (e) => { const r = c.querySelector('.riga').getBoundingClientRect(); this._cursore(c, lim((e.clientX - r.left) / r.width)); }, muovi = (e) => { if (e.pointerId !== ev.pointerId || (!mio && Math.abs(e.clientX - ev.clientX) < 5)) return; mio = true; metti(e); }, fine = (e) => { if (e.pointerId !== ev.pointerId) return; removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('pointercancel', fine); if (e.type === 'pointercancel') return; if (!mio) metti(e); this.suona('tasto'); }; if (mio) metti(ev); addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('pointercancel', fine); });
    this.suona('apriMenu'); this._pagina(true); this._vivi();
  }
  chiudi() { if (!this.aperto) return; const m = this.m; this.aperto = null; this.occhiMenu = null; m.classList.add('chiude'); this.r.classList.remove('inmenu'); this.menuDa?.focus?.({ preventScroll: true }); setTimeout(() => m.remove(), this.calmo ? 100 : 260); this.s.di('menuChiuso'); }
  _ridisegna() { this._pagina(false); }
  _pagina(entra) {
    const m = this.m, k = this.aperto, p = m.querySelector('.s-pagina'), a = !entra && document.activeElement?.dataset?.a, scorre = p.scrollTop; m.dataset.scheda = k; const W = this.w / this.z / this.zm, H = this.h / this.z / this.zm, nomi = Object.keys(SCHEDE), i = nomi.indexOf(k), n = nomi.length;
    // le sei schede stanno sul bordo dell'iride: a sinistra, oppure in basso sul telefono dritto
    const posto = (j) => { const q = j - (n - 1) / 2; if (this.forma === 'dritto') { const L = Math.min(W, 420), x = (q * (L - 60)) / (n - 1), r = 600; return [W / 2 + x, H - 62 + r - Math.sqrt(r * r - x * x)]; } if (this.forma === 'sdraiato') { const y = q * Math.min(62, (H - 60) / (n - 1)), r = 420; return [58 - r + Math.sqrt(r * r - y * y), H / 2 + y]; } const y = q * 88, r = 372; return [Math.sqrt(r * r - y * y) - 70, H / 2 + y]; };
    m.querySelectorAll('[role=tab]').forEach((b, j) => { const [x, y] = posto(j); b.style.transform = `translate(${n1(x)}px, ${n1(y)}px)`; b.setAttribute('aria-selected', j === i); b.classList.toggle('on', j === i); b.tabIndex = -1; });
    const [x, y] = posto(i), o = this.forma === 'dritto' ? [W / 2, H + 210] : this.forma === 'sdraiato' ? [-130, H / 2] : [-70, H / 2], g = Math.atan2(y - o[1], x - o[0]); this.occhione.guarda(Math.cos(g), Math.sin(g)); m.querySelector('.s-raggio').style.transform = `translate(${o[0]}px, ${o[1]}px) rotate(${g}rad)`;
    if (entra) { const c = m.querySelector('.s-raggi'); if (c.dataset.f !== this.forma + W) { c.dataset.f = this.forma + W; c.width = Math.min(1100, W * 0.8); c.height = Math.min(900, H * 0.8); const x = c.getContext('2d'), col = '#58b8ff', caso = dado(5), cx = o[0] * 0.8, cy = o[1] * 0.8; x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; const D = Math.hypot(c.width, c.height); for (let q = 0; q < 320; q++) { const a = caso() * TAU, r0 = D * (0.2 + caso() * 0.4), r1 = r0 + D * (0.1 + caso() * 0.4), s = x.createLinearGradient(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); s.addColorStop(0, col + '00'); s.addColorStop(0.4, col); s.addColorStop(1, col + '00'); x.strokeStyle = s; x.globalAlpha = 0.03 + 0.13 * caso() ** 2; x.lineWidth = 0.6 + caso() * 1.8; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); } } }
    p.dataset.p = k; p.setAttribute('aria-label', SCHEDE[k]); p.innerHTML = this['_p_' + k](entra); this['_dopo_' + k]?.(p, entra); riempi(p); colora(p); if (entra) { p.classList.remove('entra'); void p.offsetWidth; p.classList.add('entra'); p.scrollTop = 0; const f = p.querySelector('[data-primo]') || p.querySelector('button:not([tabindex="-1"]), [tabindex="0"]'); (f || m.querySelector('.s-esci')).focus({ preventScroll: true }); } else { p.scrollTop = scorre; if (a) (p.querySelector(`[data-a="${a}"]:not([aria-disabled])`) || p.querySelector('[data-a]'))?.focus({ preventScroll: true }); }
  }

  // --- Stato: la tua iride ha cinque spicchi, uno per statistica; crescono con i punti che dai ---
  _prova(k) { const s = this.s, st = s.p.stat, leggi = () => ({ danno: s.danno, vita: s.vitaMax, energia: s.energiaMax, fiato: s.fiatoMax, crit: s.critico, forte: s.forzaCritico, vel: s.velAttacco, ab: s.spirito }); const a = leggi(); st[k]++; const b = leggi(); st[k]--; return { forza: [['Danno', virgola(a.danno), virgola(b.danno)]], agilita: [['Fiato', a.fiato, b.fiato], ['Velocità', perc(a.vel, 1), perc(b.vel, 1)]], vitalita: [['Vita', a.vita, b.vita]], percezione: [['Critici', perc(a.crit, 1), perc(b.crit, 1)], ['Forza critica', '×' + virgola(a.forte, 2), '×' + virgola(b.forte, 2)]], spirito: [['Energia', a.energia, b.energia], ['Abilità', '×' + virgola(a.ab, 2), '×' + virgola(b.ab, 2)]] }[k]; }
  _p_stato() {
    const s = this.s, p = s.p, molti = p.titoli.length > 1, t = s.titolo, serve = s.espServe, cima = p.livello >= R.livello.massimo;
    return `<div class="figura"><canvas width="840" height="840"></canvas></div>
    <div class="chi"><p class="liv"><span>Livello</span><b>${p.livello}</b></p><div class="nome"><p class="rango">Rango <b data-c="${R.coloriRango[p.rango]}">${p.rango}</b></p><p class="tit"><span>${testo(t.nome)}</span>${t.dice ? `<small>${testo(t.dice)}</small>` : ''}</p>${molti ? `<p class="cambia"><button type="button" data-a="titolo:-1" aria-label="Titolo precedente">${ico('freccia')}</button><button type="button" data-a="titolo:1" aria-label="Titolo successivo">${ico('freccia')}</button></p>` : ''}</div>
      <div class="cresce s-voce" data-q="${cima ? 1 : lim(p.esp / serve)}"><span class="t">Esperienza</span><span class="n">${cima ? 'livello massimo' : `<b>${cifre(p.esp)}</b> di ${cifre(serve)}`}</span><span class="s-fessura"><i></i></span></div></div>
    <div class="doti"><p class="punti ${p.punti ? 'on' : ''}">${p.punti ? `${ico('punti')}<b>${p.punti}</b> ${p.punti === 1 ? 'punto' : 'punti'} da dare` : 'Nessun punto da dare. Ne arrivano 3 a ogni livello.'}</p><ul${p.punti ? '' : ' class="fermi"'}>${SPICCHI.map((k, i) => `<li data-s="${i}"><span class="n" data-c="${COLORI_SPICCHI[i]}">${STAT[k].nome}</span><b>${p.stat[k]}</b><span class="d">${p.punti ? this._prova(k).map(([n, a, b]) => `<span>${n} <i>${a}</i>${ico('freccia')}<i class="dopo">${b}</i></span>`).join('') : testo(STAT[k].dice)}</span>${p.punti ? `<button type="button" data-a="piu:${k}" aria-label="Un punto a ${STAT[k].nome}" ${i === 0 ? 'data-primo' : ''}>${BORDO}${ico('piu')}</button>` : ''}</li>`).join('')}</ul></div>`;
  }
  _dopo_stato(p, entra) {
    const c = p.querySelector('canvas'), f = p.querySelector('.figura'), v = SPICCHI.map((k) => lungo(this.s.p.stat[k])), disegna = (i) => { const q = i >= 0 && this.s.p.punti ? v.map((x, j) => (j === i ? lungo(this.s.p.stat[SPICCHI[j]] + 1) + 0.02 : x)) : null; dipingiIride(c, { spicchi: v, prova: q, acceso: i, pupilla: 0.27 }); };
    disegna(-1); let ora = -1; const su = (ev) => { const li = ev.target.closest?.('li[data-s]'), i = li ? +li.dataset.s : -1; if (i !== ora) { ora = i; disegna(i); } }; for (const e of ['pointerover', 'focusin']) p.querySelector('.doti').addEventListener(e, su);
    // la figura arriva a parte: se non c'e' resta l'iride, da sola
    if (!this.figura) { const i = this.figura = new Image(); i.alt = ''; i.decoding = 'async'; i.className = 's-posa'; i.onload = () => { i.dataset.ok = 1; i.closest('.figura')?.classList.add('piena'); }; i.src = new URL('../../immagini/sistema/portatore.webp', import.meta.url).href; } f.append(this.figura); if (this.figura.dataset.ok) f.classList.add('piena'); if (this.appena && !this.calmo) c.animate([{ transform: 'scale(1.09)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' }); this.appena = false;
  }

  // --- Abilita': occhi chiusi che si aprono a forza di lottare; quello che non e' nato resta fuori fuoco ---
  _p_abilita() {
    const s = this.s, p = s.p, id = this.scelta.dote, A = ABILITA[id], nata = p.abilita.includes(id), manca = (k) => Math.max(1, ABILITA[k].nasce.quante - (p.conti[ABILITA[k].nasce.cosa] || 0));
    const occhio = (k) => { const a = ABILITA[k], si = p.abilita.includes(k); return `<button type="button" class="dote ${si ? 'nata' : ''} ${k === id ? 'on' : ''}" data-a="dote:${k}" data-n="${s.nascita(k)}" ${k === id ? 'data-primo' : ''} aria-label="${si ? a.nome : 'Abilità non ancora nata'}"><span class="tondo">${ico(a.icona)}<i class="palp"></i></span>${BORDO}<span class="n">${si ? testo(a.nome) : '???'}</span></button>`; };
    return `<div class="occhi">${Object.keys(ABILITA).map(occhio).join('')}</div>
    <div class="detta"><h2>${nata ? testo(A.nome) : '???'}</h2><p class="dice">${testo(nata ? A.dice : A.indizio)}</p>${nata ? `<p class="numeri"><span><b>${A.energia}</b> energia</span><span><b>${A.attesa}</b> secondi per tornare</span>${A.danno ? `<span><b>×${virgola(A.danno * s.spirito, 2)}</b> danno</span>` : ''}</p>` : `<div class="s-voce manca" data-q="${s.nascita(id)}"><span class="t">${manca(id) === 1 ? 'Ne manca una' : `Ne mancano ${manca(id)}`}</span><span class="s-fessura"><i></i></span></div>`}</div>
    <div class="posti"><p>${nata ? 'Scegli il posto' : 'I tuoi quattro posti'}</p><div>${[0, 1, 2, 3].map((i) => { const k = p.barra[i]; return `<button type="button" class="posto ${k ? '' : 'vuoto'} ${k === id ? 'suo' : ''}" data-a="posto:${i}" ${nata ? '' : 'aria-disabled="true"'} aria-label="Posto ${i + 1}: ${k ? ABILITA[k].nome : 'vuoto'}"><span class="tondo">${k ? ico(ABILITA[k].icona) : ''}</span>${BORDO}<kbd>${i + 1}</kbd></button>`; }).join('')}</div></div>`;
  }
  _dopo_abilita(p) { for (const b of p.querySelectorAll('.dote')) { const n = +b.dataset.n; b.querySelector('.palp').style.transform = `translateY(${n >= 1 ? -104 : -8 - n * 62}%)`; } }

  // --- Armi ---
  _p_armi() {
    const s = this.s, p = s.p, id = this.scelta.lama, a = ARMI[id], ho = p.armi[id] !== undefined, l = p.armi[id] || 0, mano = p.arma === id, costo = s.costo(id), puo = s.puoForgiare(id), o = s.arma, dOra = o.danno * (1 + POTENZIA.danno * s.potenza), d = a.danno * (1 + POTENZIA.danno * l), dopo = a.danno * (1 + POTENZIA.danno * (l + 1));
    const riga = (n, v, x, conf, piu) => `<li><span class="t">${n}</span><b>${v}</b>${piu ? `${ico('freccia')}<b class="dopo">${piu}</b>` : !mano && Math.abs(conf) > 0.004 ? `<i class="${conf > 0 ? 'su' : 'giu'}">${conf > 0 ? '+' : '−'}${virgola(Math.abs(x), 2)}${n === 'Danno' ? '' : '%'}</i>` : ''}</li>`;
    return `<div class="teca" data-lama="${id}"><div class="lama ${ho ? '' : 'ombra'}">${spada(id)}</div><h2>${testo(a.nome)}${ho && l ? ` <span>+${l}</span>` : ''}</h2><p class="dice">${testo(a.dice)}</p><ul class="misure">${riga('Danno', virgola(d), d - dOra, d - dOra, ho && costo ? virgola(dopo) : '')}${riga('Critici', (a.critico ? '+' : '') + perc(a.critico), (a.critico - o.critico) * 100, a.critico - o.critico)}${riga('Peso sul nemico', '×' + virgola(a.tenuta, 2), (a.tenuta - o.tenuta) * 100, a.tenuta - o.tenuta)}${riga('Velocità', '×' + virgola(a.velocita, 2), (a.velocita - o.velocita) * 100, a.velocita - o.velocita)}</ul>
      <div class="fucina">${costo ? `<ul class="costo">${Object.entries(costo).map(([k, n]) => `<li class="${s.quante(k) >= n ? 'ok' : ''}" data-c="${MATERIALI[k].colore}">${ico(k)}<span>${testo(MATERIALI[k].nome)}</span><b>${s.quante(k)}</b> di ${n}</li>`).join('')}</ul>` : ho ? '<p class="cima">Potenza massima.</p>' : ''}<div class="s-bottoni">${costo ? bottone({ id: 'forgia', testo: ho ? `Potenzia a +${l + 1}` : 'Forgia', primo: puo, spento: !puo }).replace('<button ', `<button data-a="forgia:${id}" `) : ''}${ho && !mano ? bottone({ id: 'impugna', testo: 'Impugna', primo: !puo }).replace('<button ', `<button data-a="impugna:${id}" `) : ''}${mano ? '<p class="mano">È nella tua mano.</p>' : ''}</div></div></div>
    <div class="rastrelliera">${Object.keys(ARMI).map((k) => { const h = p.armi[k] !== undefined; return `<button type="button" class="ferro ${k === id ? 'on' : ''} ${h ? '' : 'ombra'}" data-a="lama:${k}" ${k === id ? 'data-primo' : ''}>${spada(k)}<span class="n">${testo(ARMI[k].nome)}</span><span class="tacche">${h ? Array.from({ length: POTENZIA.massimo }, (_, i) => `<i class="${i < p.armi[k] ? 'on' : ''}"></i>`).join('') : 'da forgiare'}${p.arma === k ? '<em>in mano</em>' : ''}</span></button>`; }).join('')}</div>`;
  }

  // --- Missioni ---
  _p_missioni() {
    const s = this.s, p = s.p, m = MISSIONI[p.missione], g = p.giornaliera, sa = p.fatte.includes('risposta'), l = sa && R.esame[p.rango], verso = l && m?.ripete, su = R.ranghi[R.ranghi.indexOf(p.rango) + 1], premi = (d) => Object.entries(d || {}).map(([k, n]) => (k === 'esp' ? { nome: 'Esperienza', n, colore: '#58b8ff' } : k === 'punti' ? { nome: 'Punti', n, colore: '#ffc766' } : k === 'rango' ? { nome: 'Rango ' + n, colore: R.coloriRango[n] } : { nome: MATERIALI[k].nome, n, colore: MATERIALI[k].colore }));
    return `<section class="ora" data-tipo="${m?.tipo || 'libera'}"><h2>${testo(m ? m.titolo : l ? `Verso l’esame di rango ${su}` : 'Nessuna missione')}</h2><p class="dice">${testo(verso ? `Al livello ${l} il Sistema ti propone l’esame di rango ${su}.` : m ? m.testo : l ? `Il Sistema te lo propone al livello ${l}. Chiudi varchi e sali.` : sa ? 'Il Sistema non ha altro da chiederti. Per ora.' : 'Il Sistema non ti ha ancora chiesto niente.')}</p><ul class="s-elenco">${[...(m ? m.fai.map((f) => ({ ...f, ora: p.passi[f.id] || 0 })) : []), ...(verso || (!m && l) ? [{ testo: 'Livello', ora: p.livello, quante: l }] : [])].map(obiettivo).join('')}</ul>${m ? `<ul class="s-premio">${premi(m.premio).map(dono).join('')}</ul>` : ''}${m?.sbaglio ? `<p class="sbaglio">Se fallisci: ${testo(m.sbaglio)}</p>` : ''}</section>
    <section class="giorno"><h2>${testo(GIORNALIERA.titolo)}</h2><p class="dice">${testo(GIORNALIERA.testo)}</p><ul class="s-elenco">${GIORNALIERA.fai.map((f) => obiettivo({ ...f, ora: g.passi[f.id] || 0 })).join('')}</ul>${g.premio ? `<p class="scegli">Finita. Scegli un premio.</p><div class="s-bottoni">${GIORNALIERA.premi.map((q) => bottone({ id: q.id, testo: q.nome, primo: true }).replace('<button ', `<button data-a="premio:${q.id}" `)).join('')}</div>` : g.finita ? '<p class="fine">Finita per oggi.</p>' : `<p class="sbaglio">Se la salti: ${testo(GIORNALIERA.sbaglio)}</p>`}</section>
    ${Object.keys(SEGRETE).length ? `<section class="segrete"><h2>Missioni segrete</h2><ul>${Object.entries(SEGRETE).map(([k, q]) => { const f = p.segrete[k]; return `<li class="${f ? 'vista' : ''}">${ico(q.mostro)}<div><b>${testo(f ? q.vero : q.titolo)}</b><p>${testo(q.indizio)}</p></div></li>`; }).join('')}</ul></section>` : ''}`;
  }

  // --- Niumon ---
  _conTe() { const l = this.s.schiera, n = l.map((q) => testo(q.nome)); return !l.length ? '' : l.length === 1 ? `. Con te c’è ${n[0]}` : `. Con te ci sono ${n[0]} e ${l.length === 2 ? n[1] : 'altri ' + ['due', 'tre', 'quattro'][l.length - 3]}`; }
  _p_niumon(entra) {
    const p = this.s.p; if (!p.niumon.length) return `<div class="nessuno">${fuoco('eco')}<h2>Nessuno ti ha ancora risposto</h2><p>Quando un mostro forte cade resta una fiamma blu. Avvicinati e chiamalo: hai tre tentativi.</p></div>`;
    // chi cammina con te sta in piedi su una lente di luce; la riga in cima usa lo stesso segno e dice quanti ne puoi portare.
    // Aprendo la pagina stanno davanti a tutti; poi, scegliendo, nessuno cambia posto sotto il dito
    const c = this.s.compagno, M = c && MOSTRI[c.id], con = this.s.schiera, era = this.eraCon || con, quanti = this.s.quanti, poi = R.ranghi.slice(R.ranghi.indexOf(p.rango) + 1).find((r) => R.niumon.insieme[r] > quanti); this.eraCon = con; if (entra || this.fila?.length !== p.niumon.length) this.fila = [...con, ...p.niumon.filter((n) => !con.includes(n))];
    return `<div class="gruppo"><p class="conte">${LUCE}<span>Con te: <b>${con.length}</b> di <b>${quanti}</b>.${poi ? ` Al rango ${poi} diventano ${R.niumon.insieme[poi]}.` : ''}</span></p><div class="branco">${this.fila.map((n) => `<button type="button" class="nato ${n === c ? 'on' : ''} ${con.includes(n) ? 'con' : ''} ${con.includes(n) && !era.includes(n) ? 'arriva' : ''}" data-a="compagno:${p.niumon.indexOf(n)}" ${n === c ? 'data-primo' : ''} aria-pressed="${n === c}" aria-label="${testo(n.nome)}, livello ${n.livello}${con.includes(n) ? ', cammina con te' : ''}">${BORDO}${fuoco(n.id)}${LUCE}<span class="n">${testo(n.nome)}</span><small>livello ${n.livello}</small></button>`).join('')}</div></div>${c ? `<div class="detta">${fuoco(c.id, 'grande')}<h2>${testo(c.nome)}</h2><p class="dice">${testo(M.dice)}</p><p class="numeri"><span>livello <b>${c.livello}</b></span><span>rango <b data-c="${R.coloriRango[M.rango] || '#c78bff'}">${testo(M.rango)}</b></span></p><p class="mano">Combatte con te. ${this.inTocco ? 'Il tasto con la fiamma' : '<kbd>F</kbd>'} ${con.length > 1 ? 'li chiama e li congeda' : 'lo chiama e lo congeda'}.</p></div>` : ''}`;
  }

  // --- Opzioni ---
  _p_opzioni() {
    const o = this.s.p.opz, curs = (k, n, a, b, fmt) => `<div class="riga-o"><span class="t">${n}</span><div class="s-curs" role="slider" tabindex="0" data-o="${k}" data-a="o:${k}" data-min="${a}" data-max="${b}" aria-label="${n}" aria-valuemin="${a}" aria-valuemax="${b}" aria-valuenow="${o[k]}"><span class="riga"><i class="p"></i></span><i class="m"></i></div><b class="v">${fmt(o[k])}</b></div>`, sw = (k, n, d) => `<div class="riga-o"><span class="t">${n}<small>${d}</small></span><button type="button" class="s-palpa" role="switch" aria-checked="${!!o[k]}" aria-label="${n}" data-a="sw:${k}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${LENTE}"/></svg><i></i></button><b class="v">${o[k] ? 'sì' : 'no'}</b></div>`;
    const tasti = this.inTocco ? [['Muoviti', 'pollice sinistro'], ['Corri', 'spingi oltre il bordo'], ['Guarda', 'trascina a destra'], ['Parata perfetta', 'un attimo prima del colpo'], ['Esecuzione', 'colpo pesante su chi è senza difesa']] : [['Muoviti', 'W', 'A', 'S', 'D'], ['Corri', 'Maiusc'], ['Colpo leggero', 'clic sinistro'], ['Colpo pesante', 'clic destro'], ['Schiva', 'Spazio'], ['Para', 'Q'], ['Aggancia', 'R'], ['Abilità', '1', '2', '3', '4'], ['Usa, entra, richiama', 'E'], ['Fiala rossa', 'C'], ['Niumon', 'F'], ['Questa finestra', 'Tab']];
    return `<section class="regola">${curs('musica', 'Musica', 0, 1, (v) => perc(v))}${curs('effetti', 'Effetti', 0, 1, (v) => perc(v))}${curs('sens', 'Sensibilità', 0.3, 2.5, (v) => virgola(v, 2))}${sw('invertiY', 'Inverti su e giù', 'per la camera')}${sw('scossa', 'Scossa', 'nei colpi forti')}<div class="riga-o qual"><span class="t">Qualità</span><div>${[['auto', 'Auto'], ['bassa', 'Bassa'], ['media', 'Media'], ['alta', 'Alta'], ['ultra', 'Ultra']].map(([k, n]) => `<button type="button" data-a="q:${k}" aria-pressed="${o.qualita === k}">${n}</button>`).join('')}</div></div><p class="s-scheda">${testo(luce.riga())}</p><p class="s-bottoni">${bottone({ id: 'r', testo: 'Ricomincia da capo' }, 'male').replace('<button ', '<button data-a="ricomincia" ')}</p></section><section class="comandi"><h2>Comandi</h2><dl>${tasti.map(([n, ...k]) => `<div><dt>${n}</dt><dd>${k.map((q) => (this.inTocco ? q : `<kbd>${q}</kbd>`)).join('')}</dd></div>`).join('')}</dl></section><section class="crediti"><h2>Crediti</h2>${CREDITI.map((t) => `<p>${testo(t).replace(/CC BY (?=\d)/g, 'CC\u00a0BY\u00a0')}</p>`).join('')}</section>`;
  }
  _dopo_opzioni(p) { for (const c of p.querySelectorAll('.s-curs')) this._posaCursore(c); }
  _posaCursore(c) { const a = +c.dataset.min, b = +c.dataset.max, q = lim((this.s.p.opz[c.dataset.o] - a) / (b - a)); c.querySelector('.p').style.transform = `translateX(${(q - 1) * 100}%)`; c.querySelector('.m').style.left = q * 100 + '%'; }
  _cursore(c, q) { const k = c.dataset.o, a = +c.dataset.min, b = +c.dataset.max, v = Math.round((a + (b - a) * lim(q)) * 20) / 20; if (this.s.p.opz[k] === v) return; this.s.p.opz[k] = v; c.setAttribute('aria-valuenow', v); this._posaCursore(c); c.parentNode.querySelector('.v').textContent = k === 'sens' ? virgola(v, 2) : perc(v); this.s.presto(); this.s.di('opz', { nome: k, valore: v }); }

  _azione(b) {
    if (b.getAttribute('aria-disabled')) return this.suona('no'); const [a, x] = b.dataset.a.split(':'), s = this.s, p = s.p;
    if (a === 'piu') { if (s.spendi(x)) { this.suona('sale'); this.appena = true; } } else if (a === 'titolo') { const i = p.titoli.indexOf(p.titolo); p.titolo = p.titoli[(i + +x + p.titoli.length) % p.titoli.length]; s.presto(); s.di('titoloScelto', p.titolo); this.suona('passa'); } else if (a === 'dote') { this.scelta.dote = x; this.suona('passa'); } else if (a === 'posto') { if (!p.abilita.includes(this.scelta.dote)) return this.suona('no'); s.mettiInBarra(this.scelta.dote, +x); this.suona('conferma'); } else if (a === 'lama') { this.scelta.lama = x; this.suona('passa'); }
    else if (a === 'forgia') { if (s.forgia(x)) { this.suona('grado'); this.forgiata = true; } else this.suona('no'); } else if (a === 'impugna') { if (s.impugna(x)) this.suona('conferma'); } else if (a === 'premio') { const r = s.premioGiornaliero(x); if (r) { this.suona('buona'); s.di('premioScelto', r); this.avviso({ testo: MATERIALI[r]?.nome || GIORNALIERA.premi.find((q) => q.id === r)?.nome || r, colore: MATERIALI[r]?.colore || '#ffc766' }); } } else if (a === 'compagno') { p.compagno = +x; s.presto(); s.di('compagno', s.compagno); this.suona('richiamo'); }
    else if (a === 'q') { p.opz.qualita = x; s.presto(); s.di('opz', { nome: 'qualita', valore: x }); this.suona('tasto'); } else if (a === 'sw') { p.opz[x] = !p.opz[x]; s.presto(); s.di('opz', { nome: x, valore: p.opz[x] }); this.suona('tasto'); } else if (a === 'ricomincia') return this._conferma().then((si) => { if (si) { this.chiudi(); s.daCapo(); this.espV = null; this.c.esp = this.c.liv = undefined; for (const t of this.tratti) t.classList.remove('on'); s.di('daCapo'); this._segna(); } }); else return;
    this._ridisegna(); if (a === 'forgia' && this.forgiata) { this.forgiata = false; if (!this.calmo) this.m.querySelector('.teca .lama')?.animate([{ transform: 'scale(1.12)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.9,.2,1)' }); }
  }
  _conferma() { return new Promise((ok) => this._apri({ tipo: 'pericolo', titolo: 'Ricominciare da capo?', righe: ['La partita salvata si perde: livello, armi, abilità e Niumon.'], bottoni: [{ id: 'no', testo: 'Tieni la partita', primo: true }, { id: 'si', testo: 'Cancella e ricomincia' }], esc: 'no', ok: (id) => ok(id === 'si') }, false)); }

  // ---------- scene: titolo, sconfitta, esito di un varco ----------
  titolo({ continua = this.s.salvata } = {}) {
    return new Promise((ok) => {
      const p = this.s.p, el = crea(`<section class="s-titolo" role="dialog" aria-label="Niumon Origini"><i class="ombra"></i><div class="dentro"><h1 aria-label="Niumon Origini"><span class="grande" aria-hidden="true">Nium<span class="o">${OCCHIO()}<span class="s-filo su"><span>${FILO}</span></span></span>n</span><span class="piccolo" aria-hidden="true">Origini</span></h1><div class="s-bottoni">${continua ? bottone({ id: 'continua', testo: 'Continua', primo: true }) : ''}${bottone({ id: 'nuova', testo: continua ? 'Nuova partita' : 'Apri gli occhi', primo: !continua })}</div>${continua ? `<p class="dove">Livello ${p.livello}, rango ${p.rango}${this._conTe()}.</p>` : ''}</div></section>`), o = new Occhio(el.querySelector('.s-occhio'), 'ghiaccio', 320);
      this.scena = el; this.r.classList.add('scena'); this.e.strati.append(el); this.occhiMenu = [o]; const guarda = (ev) => this._versoOcchio(o, ev.clientX, ev.clientY); addEventListener('pointermove', guarda); let fatto = false;
      const scegli = async (id) => { if (fatto) return; if (id === 'nuova' && continua && !(await this._conferma())) return el.querySelector('.s-btn').focus(); fatto = true; this.suona('conferma'); el.classList.add('chiude'); removeEventListener('pointermove', guarda); setTimeout(() => { el.remove(); this.scena = null; this.occhiMenu = null; this.r.classList.remove('scena'); this._viaCartello(2200); ok(id); this._avanti(); }, this.calmo ? 100 : 420); };
      const nato = performance.now(); el.addEventListener('click', (ev) => { const b = ev.target.closest('.s-btn'); if (b && !(ev.detail && performance.now() - nato < 350)) scegli(b.dataset.id); }); setTimeout(() => el.querySelector('.s-btn.primo').focus({ preventScroll: true }), 80); this._vivi();
    });
  }
  // l'occhio si sta chiudendo: fra le due palpebre si vede ancora il mondo
  sconfitta({ frase = VOCE.morte[1] } = {}) {
    return new Promise((ok) => {
      this._lasciaTutto(); const el = crea(`<section class="s-sconfitta" role="dialog" aria-modal="true" aria-label="Sei caduto. ${testo(frase)}"><i class="palp su"></i><i class="palp giu"></i><div class="dentro"><h1>Sei caduto</h1><p>${testo(frase.replace('{r}', this.s.p.rango))}</p><div class="s-bottoni">${bottone({ id: 'su', testo: 'Rialzati', primo: true })}</div></div></section>`); this.scena = el; this.r.classList.add('scena'); this.e.strati.append(el); this.suona('ko'); let fatto = false, t0 = performance.now();
      el.addEventListener('click', (ev) => { if (fatto || !ev.target.closest('.s-btn') || performance.now() - t0 < 900) return; fatto = true; this.suona('conferma'); el.classList.add('chiude'); setTimeout(() => { this.scena = null; this.r.classList.remove('scena'); this._viaCartello(2200); ok(); this._avanti(); setTimeout(() => { el.classList.add('apre'); setTimeout(() => el.remove(), 620); }, 420); }, 420); }); setTimeout(() => el.querySelector('.s-btn').focus({ preventScroll: true }), 950); this._vivi();
    });
  }
  esito({ nome, voto = 'B', tempo = 0, livello, esp = 0, premi = [] }) {
    const m = Math.floor(tempo / 60), s = Math.round(tempo % 60), tinta = voto === 'S' ? 'oro' : 'ghiaccio', html = `<div class="s-corpo"><p class="s-sopra">Varco chiuso</p><h2 class="s-tit">${testo(nome)}</h2><dl class="s-conto"><div><dt>Tempo</dt><dd>${m ? `${m} min ` : ''}${s} s</dd></div>${livello ? `<div><dt>Livello del varco</dt><dd>${livello}</dd></div>` : ''}<div><dt>Esperienza</dt><dd>+${cifre(esp)}</dd></div></dl>${premi.length ? `<ul class="s-premio">${premi.map(dono).join('')}</ul>` : ''}<div class="s-bottoni">${bottone({ id: 'esci', testo: 'Torna nella valle', primo: true })}</div></div>`;
    return new Promise((ok) => { this.codaC.push({ tipo: voto === 'S' ? 'esito oro' : 'esito', tinta, html, titolo: nome, dentro: `<b class="s-voto">${testo(voto)}</b>`, righe: [], bottoni: [{ id: 'esci' }], ok: () => ok() }); this.suonoEsito = voto === 'S' ? 'fanfara' : 'vittoria'; SUONO.esito = this.suonoEsito; this._avanti(); });
  }

  // ---------- tastiera ----------
  _premi(ev) {
    if (!this.occupata || ev.metaKey || ev.ctrlKey || ev.altKey || /^F\d+$/.test(ev.code)) return; ev.stopPropagation(); const c = ev.code, v = this.mezzo?.ferma ? this.mezzo : null, dove = v ? v.el : this.scena || this.m, inMenu = !v && !this.scena, D = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[c], f = document.activeElement;
    if (D) { ev.preventDefault(); if (f?.classList.contains('s-curs') && D[0]) { const a = +f.dataset.min, b = +f.dataset.max; return this._cursore(f, (this.s.p.opz[f.dataset.o] - a) / (b - a) + D[0] * 0.05); } return this._sposta(dove, ...D); }
    if (['Enter', 'NumpadEnter', 'Space'].includes(c) || (c === 'KeyE' && !inMenu)) { ev.preventDefault(); if (ev.repeat) return; if (v && !v.scritto && v.t > 0.4) return this._scritto(v); if (f && dove.contains(f)) f.click(); return; }
    if (c === 'Escape') { ev.preventDefault(); if (v) { const l = [...v.el.querySelectorAll('.s-btn')], b = l.find((q) => q.dataset.id === v.f.esc) || l.filter((q) => !q.classList.contains('primo')).pop() || l[0]; if (b && v.t > 0.4) this._scegli(v, b); } else if (inMenu) { this.suona('annulla'); this.chiudi(); } return; }
    if (c === 'Tab') { ev.preventDefault(); if (inMenu) { this.suona('annulla'); this.chiudi(); } else { const l = this._raggiungibili(dove), i = l.indexOf(f); l[(i + (ev.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); } return; }
    if (inMenu && !ev.repeat) { const n = Object.keys(SCHEDE), i = n.indexOf(this.aperto); if (c === 'KeyQ' || c === 'KeyE') { this.suona('passa'); this.menu(n[(i + (c === 'KeyE' ? 1 : -1) + n.length) % n.length]); } else if (this.aperto === 'abilita' && /^Digit[1-4]$/.test(c)) { const b = this.m.querySelector(`[data-a="posto:${+c.slice(5) - 1}"]`); if (b) this._azione(b); } }
  }
  _raggiungibili(dove) { return [...dove.querySelectorAll('button:not([tabindex="-1"]), [tabindex="0"]')].filter((b) => b.offsetParent !== null && !b.closest('[hidden]')); }
  // le frecce vanno al piu' vicino in quella direzione
  _sposta(dove, dx, dy) {
    const f = document.activeElement, l = this._raggiungibili(dove); if (!l.length) return; if (!l.includes(f)) return l[0].focus(); const a = f.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2; let m = null, k = 1e9;
    for (const b of l) { if (b === f) continue; const r = b.getBoundingClientRect(), lato = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : (dy > 0 ? r.top - a.bottom : a.top - r.bottom), av = dx ? (r.left + r.width / 2 - cx) * dx : (r.top + r.height / 2 - cy) * dy; if (av < 4 || lato < -Math.min(a.width, a.height) * 0.6) continue; const tr = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) + Math.abs(r.top + r.height / 2 - cy) * 0.3 : Math.max(0, r.left - a.right, a.left - r.right) + Math.abs(r.left + r.width / 2 - cx) * 0.3, d = av + tr * 2.4; if (d < k) { k = d; m = b; } }
    if (m) { m.focus({ preventScroll: true }); m.scrollIntoView({ block: 'nearest' }); this.suona('passa'); if (this.aperto && !this.mezzo?.ferma && m.dataset.a && /^(dote|lama)/.test(m.dataset.a)) this._azione(m); } else if (dy) dove.querySelector('.s-pagina')?.scrollBy({ top: dy * 110, behavior: this.calmo ? 'auto' : 'smooth' });   // niente da scegliere piu' giu' (i crediti): scorre la pagina
  }
}
