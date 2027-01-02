// Promo di esempio «Tondo» (pizzeria inventata), 20 s, verticale. Funzione pura del tempo; u = battiti.
import * as M from './lib/motion.js';
const { W, H, E, TAU, prog, lerp, clamp, bump, springU, springKeys, SPRING, wobble, kf, font, layout, glyph, text, fill, hash01, noise1, mix, rrect, fitSize, shake } = M;
const C = { red: '#D9331F', cream: '#FFF0DA', yellow: '#F7B733', green: '#1E6B45', ink: '#25130E' };
const D = 'Display', UI = 'UI';

// [battito, cosa, suono, opzioni] : i suoni (registrati veri) li mette suoni.py
const HITS = [
  [0, 'impasto cade', 'tonfo'], [2, 'schiaccia 1', 'colpo'], [3, 'schiaccia 2', 'colpo'],
  [4, 'gira', 'whoosh'], [8, 'salsa', 'whoosh'],
  [12, 'mozzarella 1', 'colpo'], [12.5, 'mozzarella 2', 'colpo'], [13, 'mozzarella 3', 'colpo'], [13.5, 'mozzarella 4', 'colpo'],
  [14, 'basilico 1', 'stoffa'], [14.5, 'basilico 2', 'stoffa'], [15, 'basilico 3', 'stoffa'],
  [15.6, 'verso il forno', 'whoosh'], [17, 'nel forno', 'fuoco'], [22, 'pizza pronta', 'ding'],
  [23, 'taglio 1', 'crosta'], [24, 'taglio 2', 'crosta'], [25, 'taglio 3', 'crosta'], [26, 'fetta', 'whoosh'],
  [27.5, 'morso 1', 'morso'], [28.25, 'morso 2', 'morso'], [29, 'marchio', 'tonfo'], [31, 'pulsante', 'ding'],
];

// ------------------------------------------------------------ pizza (raggio 500, centro 0,0)
const rim = (a, s = 1) => 1 + 0.012 * Math.sin(a * 2 + s) + 0.007 * Math.sin(a * 3 + 2 * s) + 0.004 * Math.sin(a * 7 + s);
function blob(c, r, s = 1, amt = 1) {
  c.beginPath();
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU, q = r * (1 + (rim(a, s) - 1) * amt); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath();
}
const inDisc = (i, seed, rmax, rmin = 0) => { const a = hash01(i, seed) * TAU, r = Math.sqrt(lerp(rmin * rmin, rmax * rmax, hash01(i, seed + 50))); return [Math.cos(a) * r, Math.sin(a) * r]; };
const MOZZ = [[-170, -190, 92], [150, -230, 84], [245, 20, 96], [-265, 60, 88], [10, -20, 100], [110, 235, 92], [-130, 255, 84], [-20, -330, 66], [330, -140, 62], [-345, -95, 58], [300, 210, 58], [-300, 220, 56]];
const LEAF = [[-60, -130, 0.5], [170, 120, 2.3], [-190, 130, 4.1], [90, -110, 5.4], [-10, 130, 1.2], [-230, -60, 3.3]];

function leaf(c, k = 1, dark = 0) {
  c.save(); c.scale(k, k);
  c.fillStyle = 'rgba(40,8,0,.28)'; c.beginPath(); c.ellipse(8, 12, 74, 36, 0, 0, TAU); c.fill();
  for (const s of [-1, 1]) {
    const g = c.createLinearGradient(0, -40, 0, 40);
    g.addColorStop(0, mix('#6DBB4B', '#4E7A2C', dark)); g.addColorStop(1, mix('#2C7A36', '#2A4F20', dark));
    c.fillStyle = s < 0 ? g : mix('#2F8A3C', '#35591F', dark);
    c.beginPath(); c.moveTo(-80, 0); c.bezierCurveTo(-40, s * 52, 36, s * 46, 84, 0); c.closePath(); c.fill();
  }
  c.strokeStyle = 'rgba(205,235,150,.75)'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-96, 2); c.quadraticCurveTo(0, -5, 70, 0); c.stroke(); c.lineWidth = 2.2;
  for (let i = -2; i < 3; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i * 24, -1); c.quadraticCurveTo(i * 24 + 12, s * 12, i * 24 + 24, s * 22); c.stroke(); }
  c.restore();
}
function mozz(c, r, s, bake) {
  const q = r * (1 + 0.26 * bake);
  c.fillStyle = 'rgba(90,10,0,.3)'; c.save(); c.translate(6, 10); blob(c, q * 1.03, s, 9); c.fill(); c.restore();
  const g = c.createRadialGradient(-q * 0.3, -q * 0.35, q * 0.1, 0, 0, q * 1.1);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.65, mix('#FFF8EA', '#FFF0C4', bake)); g.addColorStop(1, mix('#E9DCC6', '#F2C46C', bake));
  c.fillStyle = g; blob(c, q, s, 9); c.fill();
  if (bake > 0) { c.save(); c.globalAlpha *= bake; for (let i = 0; i < 4; i++) { const [x, y] = inDisc(i, s * 7 + 3, q * 0.6); c.fillStyle = i % 2 ? 'rgba(214,132,42,.6)' : 'rgba(176,88,24,.55)'; c.beginPath(); c.ellipse(x, y, q * 0.15, q * 0.1, i, 0, TAU); c.fill(); } c.restore(); }
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = q * 0.07; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, q * 0.66, 3.5, 4.5); c.stroke();
}
// st: sauce 0..1 (giri della spirale), m(i)/b(i): caduta di ogni pezzo 0..1+, bake 0..1, ball 1 = pallina
function pizza(c, st) {
  const { sauce = 0, m = () => 0, b = () => 0, bake = 0, ball = 0 } = st;
  const g = c.createRadialGradient(-170, -210, 40, 0, 0, 540);
  g.addColorStop(0, mix('#FFFAEC', '#F8D795', bake)); g.addColorStop(0.7, mix('#F6E4C2', '#E3A04C', bake)); g.addColorStop(1, mix('#DDBF90', '#A85A20', bake));
  c.fillStyle = g; blob(c, 500, 1); c.fill();
  if (ball < 1) {
    c.save(); c.globalAlpha *= 1 - ball;
    c.fillStyle = mix('#D9BD8F', '#9C4F1C', bake); blob(c, 424, 2); c.fill();             // gradino del cornicione
    c.translate(5, 7); c.fillStyle = mix('#F7E8CB', '#E8B469', bake); blob(c, 414, 2); c.fill(); c.restore();
    for (let i = 0; i < 26; i++) { const [x, y] = inDisc(i, 9, 380); c.fillStyle = `rgba(190,150,95,${0.12 * (1 - ball)})`; c.beginPath(); c.arc(x, y, 8 + 14 * hash01(i, 3), 0, TAU); c.fill(); }
  }
  if (bake > 0) { c.save(); c.globalAlpha *= bake; for (let i = 0; i < 46; i++) { const a = hash01(i, 21) * TAU, r = 448 + 38 * hash01(i, 22), k = 6 + 17 * hash01(i, 23) ** 2; c.save(); c.rotate(a); c.translate(r, 0); c.fillStyle = `rgba(66,26,8,${0.35 + 0.45 * hash01(i, 24)})`; c.beginPath(); c.ellipse(0, 0, k * 0.7, k * 1.25, 0, 0, TAU); c.fill(); c.restore(); } c.restore(); }
  if (sauce > 0) {
    c.save();
    const done = prog(sauce, 0.9, 1);
    const sg = c.createRadialGradient(-120, -150, 30, 0, 0, 420);
    sg.addColorStop(0, mix('#EE4A2A', '#DC4320', bake)); sg.addColorStop(1, mix('#C4240F', '#A8260C', bake));
    blob(c, 402, 3, 1.3); c.clip();
    c.strokeStyle = sg; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 150; c.beginPath();
    for (let i = 0; i <= 160 * Math.min(1, sauce / 0.9); i++) { const [x, y] = spiral(i / 160); c.lineTo(x, y); } c.stroke();
    if (done > 0) { c.fillStyle = sg; blob(c, 406 * lerp(0.8, 1.02, done), 3, 1.3); c.fill(); }
    c.globalAlpha = 1; c.lineWidth = 9; c.strokeStyle = 'rgba(255,150,110,.38)'; c.beginPath();
    for (let i = 0; i <= 160 * Math.min(1, sauce / 0.9); i++) { const [x, y] = spiral(i / 160); c.lineTo(x - 22, y - 22); } c.stroke();
    if (done > 0) for (let i = 0; i < 40; i++) { const [x, y] = inDisc(i, 31, 370); c.fillStyle = i % 2 ? `rgba(140,18,4,${0.35 * done})` : `rgba(255,120,80,${0.3 * done})`; c.beginPath(); c.ellipse(x, y, 7 + 14 * hash01(i, 5), 5 + 8 * hash01(i, 6), i, 0, TAU); c.fill(); }
    c.restore();
  }
  const drop = (k, x, y, f) => { if (k <= 0) return; const z = 1 + Math.max(0, 1 - k) * 2.4; c.save(); c.globalAlpha *= clamp(k * 4); c.translate(x * z, y * z); c.scale(z, z); f(); c.restore(); };
  MOZZ.forEach(([x, y, r], i) => drop(m(i), x, y, () => { const s = m(i) >= 1 ? 1 + 0.16 * Math.sin(Math.min(1, (m(i) - 1) * 2) * Math.PI) : 1; c.scale(s, s); mozz(c, r, i + 1, bake); }));
  LEAF.forEach(([x, y, a], i) => drop(b(i), x, y, () => { c.rotate(a + Math.max(0, 1 - b(i)) * 2); leaf(c, 0.98, bake); }));
}
const spiral = (p) => { const a = p * TAU * 2.9, r = 345 * p ** 0.75; return [Math.cos(a) * r, Math.sin(a) * r]; };
const full = { sauce: 1, m: () => 2, b: () => 2 };
function shadow(c, x, y, R, sy = 1, a = 0.4) {
  c.save(); c.translate(x + R * 0.05, y + R * 0.09); c.scale(1, sy);
  const g = c.createRadialGradient(0, 0, R * 0.86, 0, 0, R * 1.14); g.addColorStop(0, `rgba(30,8,0,${a})`); g.addColorStop(1, 'rgba(30,8,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.14, 0, TAU); c.fill(); c.restore();
}
function put(c, x, y, R, rot, st, sy = 1, sh = 0.4) {
  shadow(c, x, y, R, sy, sh);
  c.save(); c.translate(x, y); c.scale(R / 500, (R / 500) * sy); c.rotate(rot);
  if (st.img) c.drawImage(st.img, -540, -540, 1080, 1080); else pizza(c, st);
  c.restore();
}
let COTTA, FETTA;
function init() {
  COTTA = document.createElement('canvas'); COTTA.width = COTTA.height = 1400;
  const c = COTTA.getContext('2d'); c.scale(1400 / 1080, 1400 / 1080); c.translate(540, 540); pizza(c, { ...full, bake: 1 });
  FETTA = document.createElement('canvas'); FETTA.width = FETTA.height = 1400;
}

// ------------------------------------------------------------ testo: ogni lettera entra con una molla
function title(c, str, y, { u, u0, u1 = 99, color, max = 900, cap = 330, x = W / 2, jump = [], step = 0.05 }) {
  if (u < u0 - 0.2 || u > u1 + 0.7) return;
  const s = fitSize(c, str, 400, D, max, cap), f = font(s, 400, D), L = layout(c, str, f);
  L.glyphs.forEach((g, j) => {
    const k = springU(u, u0 - 0.12 + j * step, SPRING.bouncy), o = E.inBack(prog(u, u1 + j * 0.02, u1 + 0.4 + j * 0.02), 1.3);
    if (k <= 0) return;
    let dy = (1 - k) * 260 - o * (y + 120), r = (1 - k) * (j % 2 ? 0.5 : -0.5);
    for (const q of jump) { const t = u - q - j * 0.03; if (t > 0 && t < 1) { dy -= 90 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - t * 0.5) * (t < 0.72); r += 0.1 * (j % 2 ? 1 : -1) * Math.sin(Math.PI * Math.min(1, t * 1.4)); } }
    glyph(c, g.ch, x - L.width / 2 + g.cx, y + dy, f, color, Math.min(1, k * 1.4), Math.min(1, k * 1.4), r);
  });
}
function sub(c, str, y, { u, u0, u1 = 99, color, size = 62 }) {
  const k = E.outQuint(prog(u, u0, u0 + 0.7)), o = E.inCubic(prog(u, u1, u1 + 0.35)); if (k <= 0 || o >= 1) return;
  c.save(); c.beginPath(); c.rect(0, y - size * 1.1, W, size * 1.5); c.clip();
  text(c, str, W / 2, y + (1 - k) * size * 1.5 - o * size * 1.6, font(size, 750, UI), color, 'center'); c.restore();
}

// ------------------------------------------------------------ attrezzi
function mestolo(c, x, y, k) {
  c.save(); c.translate(x, y); c.scale(k, k);
  c.fillStyle = 'rgba(40,10,0,.25)'; c.beginPath(); c.arc(16, 26, 92, 0, TAU); c.fill();
  c.rotate(-0.75); let g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#F4F1EC'); g.addColorStop(0.5, '#B9B4AD'); g.addColorStop(1, '#7E7873');
  c.fillStyle = g; rrect(c, 70, -17, 900, 34, 17); c.fill(); c.rotate(0.75);
  g = c.createRadialGradient(-30, -35, 10, 0, 0, 95); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#8D8781'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 92, 0, TAU); c.fill();
  g = c.createRadialGradient(-20, -24, 8, 0, 0, 78); g.addColorStop(0, '#F2583A'); g.addColorStop(1, '#AE1E0B'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 74, 0, TAU); c.fill();
  c.restore();
}
function rotella(c, x, y, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(30,8,0,.28)'; rrect(c, -130, 22, 480, 46, 23); c.fill();
  let g = c.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#8B8680'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 130, 11, 0, 0, TAU); c.fill();
  c.fillStyle = '#6D6763'; rrect(c, -18, -24, 190, 48, 20); c.fill();
  g = c.createLinearGradient(0, -36, 0, 36); g.addColorStop(0, '#3B8F62'); g.addColorStop(1, '#0F4229'); c.fillStyle = g; rrect(c, 140, -34, 280, 68, 34); c.fill();
  c.restore();
}
function fiamme(c, x, y, w, h, u, seed, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x - w / 2, y);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (i / n) * w, b = a + w / n, e = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.1;
    const hh = h * e * (0.72 + 0.38 * noise1(u * 1.6 + i * 3.7, seed)), sw = (noise1(u * 1.1 + i * 2.1, seed + 9) - 0.5) * w * 0.14, m = (a + b) / 2 + sw;
    c.bezierCurveTo(a - 4, y - hh * 0.55, m - w * 0.02, y - hh * 0.6, m, y - hh); c.bezierCurveTo(m + w * 0.03, y - hh * 0.6, b + 6, y - hh * 0.5, b, y - hh * 0.16);
  }
  c.lineTo(x + w / 2, y); c.closePath(); c.fill();
}
function arco(c, cx, base, w, h) { c.beginPath(); c.moveTo(cx - w / 2, base); c.lineTo(cx - w / 2, base - h + w / 2); c.arc(cx, base - h + w / 2, w / 2, Math.PI, 0); c.lineTo(cx + w / 2, base); c.closePath(); }
function forno(c, u) {
  const cx = W / 2, base = 1310;
  c.fillStyle = '#2B1611'; c.fillRect(-200, -900, W + 400, H + 1400);
  for (let r = -12; r < 40; r++) for (let i = -2; i < 9; i++) {                                     // mattoni
    const x = i * 168 + (r & 1 ? 84 : 0), y = r * 62; c.fillStyle = mix('#3E1F17', '#542A1D', hash01(i + 20, r + 40)); rrect(c, x + 4, y + 4, 160, 54, 8); c.fill();
  }
  const glow = 0.85 + 0.15 * noise1(u * 2, 4);
  let g = c.createRadialGradient(cx, 1050, 250, cx, 1050, 950); g.addColorStop(0, `rgba(255,120,30,${0.55 * glow})`); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(-200, -200, W + 400, H + 400);
  arco(c, cx, base, 980, 660); c.fillStyle = '#1C0D09'; c.fill();
  for (let i = 0; i < 15; i++) { const a = Math.PI + ((i + 0.5) / 15) * Math.PI; c.save(); c.translate(cx, base - 660 + 490); c.rotate(a); c.fillStyle = mix('#A4472B', '#C96237', hash01(i, 61)); rrect(c, 402, -46, 82, 92, 10); c.fill(); c.restore(); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { c.fillStyle = mix('#A4472B', '#C96237', hash01(i, 62 + s)); rrect(c, cx + s * 443 - 41, base - 84 * (i + 1) - 2, 82, 80, 10); c.fill(); }
  c.save(); arco(c, cx, base, 790, 565); c.clip();
  g = c.createRadialGradient(cx, 1000, 40, cx, 1000, 560); g.addColorStop(0, mix('#FFA033', '#FF8A22', glow)); g.addColorStop(0.45, '#C6400F'); g.addColorStop(1, '#3A0F06'); c.fillStyle = g; c.fillRect(0, 600, W, 800);
  fiamme(c, cx, 1120, 760, 430, u, 11, '#E5400F'); fiamme(c, cx - 20, 1120, 620, 330, u + 7, 12, '#FF8A1C'); fiamme(c, cx + 10, 1120, 440, 220, u + 13, 13, '#FFD45A');
  g = c.createLinearGradient(0, 1100, 0, base); g.addColorStop(0, '#E98A3C'); g.addColorStop(1, '#6B2C17'); c.fillStyle = g; c.fillRect(0, 1105, W, 260); c.restore();
  g = c.createLinearGradient(0, base, 0, base + 90); g.addColorStop(0, '#D9A27E'); g.addColorStop(1, '#8A5138'); c.fillStyle = g; rrect(c, -60, base - 6, W + 120, 84, 10); c.fill();
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-60, base + 78, W + 120, 40);
}
function scintille(c, u) { for (let i = 0; i < 26; i++) { const p = (u * (0.22 + 0.2 * hash01(i, 71)) + hash01(i, 72)) % 1, x = W / 2 + (hash01(i, 73) - 0.5) * 640 + Math.sin(p * 9 + i) * 40, y = 1150 - p * 900; c.fillStyle = `rgba(255,${170 + 60 * hash01(i, 74) | 0},80,${Math.sin(p * Math.PI) * 0.9})`; c.beginPath(); c.arc(x, y, 3 + 4 * hash01(i, 75), 0, TAU); c.fill(); } }
function vapore(c, u, x, y, R, a) { for (let i = 0; i < 7; i++) { const p = (u * 0.16 + i / 7) % 1, px = x + (hash01(i, 81) - 0.5) * R * 1.3 + Math.sin(p * 5 + i) * 50, py = y - p * R * 1.1, r = R * (0.16 + 0.26 * p); const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${0.2 * a * Math.sin(p * Math.PI)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(px - r, py - r, 2 * r, 2 * r); } }
function farina(c, u, u0, x, y, R, n = 34) { const t = u - u0; if (t < 0 || t > 2) return; const p = E.outCubic(t / 2); for (let i = 0; i < n; i++) { const a = hash01(i, 91 + u0) * TAU, r = R * (0.9 + p * (0.35 + 0.9 * hash01(i, 92 + u0))); c.fillStyle = `rgba(255,250,238,${0.9 * (1 - p)})`; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, (5 + 15 * hash01(i, 93)) * (1 - p * 0.5), 0, TAU); c.fill(); } }

// ------------------------------------------------------------ 1-4: dal panetto al basilico, un solo piano sequenza
const SFONDI = [[4, C.green], [8, C.yellow], [12, C.red]];
function banco(c, u) {
  const [x, y, R] = springKeys(u, [[-9, [540, 1130, 235]], [2, [540, 1130, 300]], [3, [540, 1130, 375]], [4, [540, 1130, 470]], [7.9, [540, 1230, 600]], [11.9, [540, 1120, 480]]], SPRING.gentle);
  fill(c, C.red);
  for (const [b, col] of SFONDI) { const k = E.outCubic(prog(u, b - 0.05, b + 0.75)); if (k > 0) { c.fillStyle = col; c.beginPath(); c.arc(x, y, k * 1750, 0, TAU); c.fill(); } }
  title(c, 'FAME?', 620, { u, u0: -3, u1: 3.5, color: C.cream, max: 960, cap: 400, jump: [0, 2, 3] });
  title(c, '48 ORE', 500, { u, u0: 4.3, u1: 7.5, color: C.cream, max: 920 });
  sub(c, 'di lievitazione lenta', 592, { u, u0: 5, u1: 7.5, color: C.yellow, size: 76 });
  title(c, 'POMODORO', 480, { u, u0: 8.3, u1: 11.5, color: C.red, max: 940 });
  sub(c, 'schiacciato a mano', 572, { u, u0: 9, u1: 11.5, color: C.ink, size: 76 });
  title(c, 'MOZZARELLA', 500, { u, u0: 12, u1: 13.6, color: C.cream, max: 960 });
  title(c, 'BASILICO', 500, { u, u0: 14, u1: 15.3, color: C.cream, max: 940 });
  // caduta: la pallina arriva verso il banco (grande -> piccola), poi si schiaccia
  const f = u < 0 ? 1 + 1.5 * (1 - ((u + 1.3) / 1.3) ** 2) : 1;
  const q = 1 + 0.16 * wobble(u, 1.7, 4) * (u >= 0) + 0.1 * wobble(u - 2, 2, 4) + 0.1 * wobble(u - 3, 2, 4);
  const rot = 0.25 + kf(u, [[3.9, 0], [7.9, TAU * 1.5]], E.inOutSine) + Math.max(0, u - 7.9) * 0.05;
  const st = {
    ball: 1 - E.outCubic(prog(u, 2, 3.6)), sauce: prog(u, 8.2, 11.2),
    m: (i) => 1 + (u - (12 + 0.5 * (i % 4))) * 2.2, b: (i) => 1 + (u - (14 + 0.5 * (i % 3))) * 2,
  };
  const go = E.inOutCubic(prog(u, 15.5, 16.3));
  if (u < 15.5) put(c, x, y + (f - 1) * -130, R * f * q, rot, st, 1, u < 0 ? 0.15 : 0.4);
  farina(c, u, 0, x, y, 235); farina(c, u, 2, x, y, 300, 22); farina(c, u, 3, x, y, 370, 22);
  const mk = springU(u, 7.9, SPRING.snappy) * (1 - E.inBack(prog(u, 10.9, 11.5)));
  if (mk > 0.01) { const [a, b] = spiral(Math.min(1, prog(u, 8.2, 11.2) / 0.9)), s = R / 500, X = a * s, Y = b * s, cs = Math.cos(rot), sn = Math.sin(rot); mestolo(c, x + X * cs - Y * sn + (1 - mk) * 900, y + X * sn + Y * cs - (1 - mk) * 900, 1.25); }
  return { x, y, R, rot, st, go };
}

// ------------------------------------------------------------ 5: forno
function scenaForno(c, u) {
  const inn = E.inOutCubic(prog(u, 17, 18.3)), flat = E.inOutCubic(prog(u, 15.6, 16.5));
  const z = Math.exp(Math.log(2.5) * E.inCubic(prog(u, 19.6, 22)));
  const top = (1 - E.inOutCubic(prog(u, 15.5, 16.3))) * -2050;
  c.save(); M.zoomAbout(c, z, 540, 1190); c.save(); c.translate(0, top); forno(c, u); c.restore();
  const bake = E.inOutSine(prog(u, 18.3, 21.6));
  const x = 540, y = lerp(lerp(1120, 1560, flat), 1205, inn), R = lerp(lerp(480, 440, flat), 330, inn), sy = lerp(1, 0.3, flat);
  const py = y + E.inCubic(prog(u, 18.3, 19.1)) * 900, pk = prog(u, 15.9, 16.4);                // pala di legno
  if (pk > 0 && py < 2100) { const off = (1 - E.outCubic(pk)) * 700; c.save(); c.translate(x, py + off); const s = R / 440; c.scale(s, s);
    const g = c.createLinearGradient(-460, 0, 460, 0); g.addColorStop(0, '#B77A42'); g.addColorStop(0.4, '#E0AC6C'); g.addColorStop(1, '#9C6231'); c.fillStyle = '#6E411D'; c.beginPath(); c.ellipse(0, 22, 490, 156, 0, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.moveTo(-60, 120); c.lineTo(-74, 1100); c.lineTo(74, 1100); c.lineTo(60, 120); c.fill(); c.beginPath(); c.ellipse(0, 6, 490, 156, 0, 0, TAU); c.fill(); c.restore(); }
  c.save(); c.translate(x, y); c.scale(1, 1); // spessore della pizza vista di lato
  if (flat > 0) { c.fillStyle = mix('#C9A673', '#8A4318', bake); c.beginPath(); c.ellipse(0, 20 * flat, R * 1.0, R * sy, 0, 0, TAU); c.fill(); } c.restore();
  put(c, x, y, R, 0.25 + TAU * 1.5 + 8.1 * 0.05, { ...full, bake }, sy, 0.35 * (1 - inn));
  c.restore(); scintille(c, u);
  if (u > 16.4) {
    const n = Math.round(lerp(20, 450, E.outCubic(prog(u, 16.4, 18.4)))), k = springU(u, 16.4, SPRING.bouncy), o = E.inBack(prog(u, 20.8, 21.3));
    c.save(); c.translate(0, (1 - k) * -500 - o * 900); text(c, n + '°', 560, 500, font(330, 400, D), C.yellow, 'center'); c.restore();
    sub(c, '90 secondi, non uno di più', 592, { u, u0: 18.2, u1: 20.3, color: C.cream, size: 68 });
  }
}

// ------------------------------------------------------------ 6: taglia, tira, mangia
const TAGLI = [[23, 0], [24, Math.PI / 3], [25, -Math.PI / 3]];
function spicchio(c, R) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, Math.PI / 3, (2 * Math.PI) / 3); c.closePath(); }
function scenaTaglio(c, u) {
  fill(c, C.yellow);
  const k = springU(u, 21.85, SPRING.bouncy), x = 540, y = 1130, R = 470 * lerp(1.7, 1, k);
  c.save(); shake(c, u, 22, 16);
  const via = E.inCubic(prog(u, 26.5, 27.2)), yy = y + via * 1500;
  shadow(c, x, yy, 540, 1, 0.3); let g = c.createLinearGradient(0, yy - 540, 0, yy + 540); g.addColorStop(0, '#D99E5D'); g.addColorStop(1, '#A4682F'); c.fillStyle = g; c.beginPath(); c.arc(x, yy, 530, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(110,62,22,.3)'; c.lineWidth = 5; for (let i = -4; i <= 4; i++) { const hy = i * 110, hx = Math.sqrt(525 ** 2 - hy * hy); c.beginPath(); c.moveTo(x - hx, yy + hy); c.bezierCurveTo(x - 150, yy + hy + 18, x + 150, yy + hy - 18, x + hx, yy + hy); c.stroke(); }
  const pull = springU(u, 25.9, SPRING.gentle), dy = pull * 250, s = R / 500;
  c.save(); c.translate(x, yy);
  shadow(c, 0, 0, R, 1, 0.35);
  c.save(); if (pull > 0) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 1.2, (2 * Math.PI) / 3, Math.PI / 3); c.closePath(); c.clip(); } c.scale(s, s); c.drawImage(COTTA, -540, -540, 1080, 1080); c.restore();
  if (pull > 0) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 1.2, (2 * Math.PI) / 3, Math.PI / 3); c.closePath(); c.clip(); }
  for (const [b, a] of TAGLI) { const p = prog(u, b - 0.45, b + 0.3); if (p <= 0) continue; const l = R * 1.03, e = lerp(-l, l, p); c.save(); c.rotate(a); c.strokeStyle = 'rgba(70,20,4,.75)'; c.lineWidth = 9; c.beginPath(); c.moveTo(-l, 0); c.lineTo(e, 0); c.stroke(); c.strokeStyle = 'rgba(255,225,170,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-l, 6); c.lineTo(e, 6); c.stroke(); c.restore(); }
  c.restore();
  if (pull > 0.02) {                                                                                   // filo di mozzarella, poi la fetta sale in primo piano
    const su = E.inOutCubic(prog(u, 26.5, 27.3)), fx = x, fy = lerp(y + dy, 700, su), fs = s * lerp(1, 1.62, su), strap = 1 - prog(u, 26.5, 26.85);
    if (strap > 0) for (let i = 0; i < 7; i++) { const t = (i % 2 ? 1 : -1), d = 60 + i * 42, ax = x + t * d * 0.5, ay = y + d * 0.87, w = (26 - i * 1.5) * strap * Math.sin(Math.min(1, pull * 2.2) * Math.PI / 2) * (1 - 0.45 * pull); g = c.createLinearGradient(0, ay, 0, ay + dy); g.addColorStop(0, '#FFF3CF'); g.addColorStop(1, '#FFE29A'); c.strokeStyle = g; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(ax + t * 14, ay - 6); c.quadraticCurveTo(ax - t * 10, ay + dy * 0.55, ax - t * 6, ay + dy + 6); c.stroke(); }
    const F = FETTA.getContext('2d'); F.setTransform(1, 0, 0, 1, 0, 0); F.clearRect(0, 0, 1400, 1400); F.scale(1400 / 1080, 1400 / 1080); F.translate(540, 540);
    F.globalCompositeOperation = 'source-over'; F.save(); spicchio(F, 540); F.clip(); F.drawImage(COTTA, -540, -540, 1080, 1080); F.restore();
    F.globalCompositeOperation = 'destination-out';
    for (const [b, cy, r] of [[27.5, 40, 130], [28.25, 190, 150]]) if (u >= b) for (let i = -2; i <= 2; i++) { const a = Math.PI / 2 + i * 0.5; F.beginPath(); F.arc(Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.55, r * 0.42, 0, TAU); F.fill(); F.beginPath(); F.rect(-300, -60, 600, cy + 60 + r * 0.42); F.fill(); }
    F.globalCompositeOperation = 'source-over';
    const ch = 0.07 * (wobble(u - 27.5, 2.4, 4) * (u >= 27.5) + wobble(u - 28.25, 2.4, 4) * (u >= 28.25));
    for (const sh of [1, 0]) { c.save(); c.translate(fx + sh * 14, fy + sh * 26); c.rotate(su * -0.12 + ch * 0.6); c.scale(fs * (1 + ch), fs * (1 - ch)); if (sh) { c.globalAlpha = 0.28; c.filter = 'brightness(0)'; } else if (su >= 0) { c.save(); c.translate(0, 12); c.filter = 'brightness(.5)'; c.drawImage(FETTA, -540, -540, 1080, 1080); c.restore(); } c.drawImage(FETTA, -540, -540, 1080, 1080); c.restore(); }
    for (const b of [27.5, 28.25]) { const t = (u - b) * 0.545; if (t > 0 && t < 0.8) for (let i = 0; i < 16; i++) { const a = -Math.PI * hash01(i, b * 4), v = 300 + 520 * hash01(i, 101), px = 560 + (hash01(i, 102) - 0.5) * 200 + Math.cos(a) * v * t, py = 850 + Math.sin(a) * v * t + 1500 * t * t, q = 6 + 12 * hash01(i, 103); c.fillStyle = ['#C97A31', '#8E4717', '#F1C373', '#C4240F'][i % 4]; c.save(); c.translate(px, py); c.rotate(i + t * 8); c.fillRect(-q / 2, -q / 2, q, q * 0.7); c.restore(); } }
  }
  for (const [b, a] of TAGLI) { const p = prog(u, b - 0.7, b + 0.55); if (p <= 0 || p >= 1) continue; const q = lerp(-1250, 1250, p); rotella(c, x + Math.cos(a) * q, y + Math.sin(a) * q, a); }
  c.restore();
  vapore(c, u, x, y, 560, (1 - via) * k);
  title(c, 'TAGLIA', 500, { u, u0: 22.5, u1: 25.3, color: C.red, max: 940, jump: [23, 24, 25] });
  title(c, 'TIRA', 500, { u, u0: 26, u1: 26.9, color: C.red, max: 800 });
  title(c, 'MANGIA', 500, { u, u0: 27.5, u1: 40, color: C.red, max: 940, jump: [28.25] });
}

// ------------------------------------------------------------ 7: marchio. Le due O di TONDO sono pizze che arrivano rotolando
function finale(c, u) {
  fill(c, C.red);
  for (let i = 0; i < 7; i++) { const p = (u - 29.5 - i * 0.9) / 6.5; if (p <= 0 || p >= 1) continue; c.save(); c.translate([120, 930, 300, 800, 70, 1010, 560][i] + Math.sin(p * 7 + i) * 60, -100 + p * 2100); c.rotate(i * 2 + p * 5); c.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p * 9 + i))); leaf(c, 0.75); c.restore(); }
  const sz = 262, f = font(sz, 400, D), y = 860, r = 102, gap = 6;
  const pezzi = ['T', 'O', 'N', 'D', 'O'], w = pezzi.map((p) => (p === 'O' ? r * 2 : layout(c, p, f).width)), tot = w.reduce((a, b) => a + b) + gap * 4, sc = 930 / tot;
  c.save(); c.translate(540, y); c.scale(sc, sc);
  let x = -tot / 2;
  pezzi.forEach((p, i) => {
    const cx = x + w[i] / 2; x += w[i] + gap;
    if (p === 'O') { const d = i === 1 ? -1 : 1, k = springU(u, 28.2 + i * 0.08, SPRING.gentle), px = cx + d * (1 - k) * 900; put(c, px, -sz * 0.37, r, d * (1 - k) * -7 + 0.4 * i + u * 0.02, { img: COTTA }, 1, 0.45); }
    else { const k = springU(u, 28.35 + i * 0.07, SPRING.bouncy); glyph(c, p, cx, (1 - k) * 420, f, C.cream, clamp(k * 1.3), clamp(k * 1.3), (1 - k) * 0.5); }
  });
  c.restore();
  sub(c, 'pizzeria a legna', 975, { u, u0: 30, color: C.yellow, size: 84 });
  const big = springU(u, 29.6, SPRING.gentle); put(c, 540, lerp(2900, 2010, big), 640, u * 0.11, { img: COTTA }, 1, 0.5);      // la pizza grande che gira sotto
  const k = springU(u, 30.9, SPRING.bouncy), pulse = 1 + 0.035 * (bump(u % 2, 1, 0.5)) * (u > 32);
  if (k > 0) { c.save(); c.translate(540, 1170); c.scale(k * pulse, k * pulse); c.fillStyle = 'rgba(70,8,0,.35)'; rrect(c, -350, -66, 700, 156, 78); c.fill(); c.fillStyle = C.yellow; rrect(c, -350, -84, 700, 156, 78); c.fill(); text(c, 'Ordina stasera', 0, 16, font(80, 800, UI), C.ink, 'center'); c.restore(); }
  sub(c, 'marchio di fantasia, video dimostrativo', 1322, { u, u0: 32, color: '#FFD9C4', size: 38 });
}

M.film({
  fonts: [font(100, 400, D), font(40, 700, UI)], hits: HITS, samples: 8, init,
  draw(c, u) {
    if (u < 15.5) banco(c, u);
    else if (u < 16.3) { banco(c, u); scenaForno(c, u); }
    else if (u < 21.9) scenaForno(c, u);
    else if (u < 29) { scenaTaglio(c, u); const p = E.outCubic(prog(u, 28.6, 29)); if (p > 0) { c.save(); c.beginPath(); c.arc(540, 860, p * 1500, 0, TAU); c.clip(); finale(c, u); c.restore(); } }
    else finale(c, u);
  },
});
