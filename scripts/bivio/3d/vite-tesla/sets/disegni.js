// disegni.js: le cose disegnate in 2D del video su Tesla. Sottotitoli una parola alla volta al centro (come il taxi), la scritta col
// luogo e l'anno sopra le scene, la linea del tempo 1856 → 1943 in basso, il titolo col nome, i fumetti e i numeri che compaiono, e le
// tele delle cose nella scena (il contratto, le targhe delle porte, il cartello «Non disturbare», il giornale, i brevetti).
import * as M from '../lib/motion.js';
const { W, H, E, lerp, clamp, font } = M;
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ sottotitoli: una parola alla volta, al centro (come il taxi)
export function sottotitolo(ctx, t, WORDS, { y = H * 0.64 } = {}) {
  let i = -1; for (let k = 0; k < WORDS.length; k++) if (t >= WORDS[k][0] - 0.03) i = k;
  if (i < 0) return;
  const p = WORDS[i], next = WORDS[i + 1];
  const fineVis = next ? Math.min(next[0] - 0.03, p[1] + 0.55) : p[1] + 0.6;
  if (t > fineVis) return;
  const parola = p[2].replace(/[«»"]/g, '');
  const a = clamp((t - (p[0] - 0.03)) / 0.1), s = 1.22 - 0.22 * E.outCubic(a);
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s);
  ctx.font = font(118, 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (ctx.measureText(parola).width > W * 0.9) { const k = (W * 0.9) / ctx.measureText(parola).width; ctx.scale(k, k); }
  ctx.lineJoin = 'round'; ctx.lineWidth = 22; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText(parola, 0, 0);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(parola, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------ il luogo e l'anno sopra la scena (in alto a sinistra)
export function didascalia(ctx, t, luogo, anno, t0, t1) {
  const k = sm(t0, t0 + 0.45, t) * (1 - sm(t1 - 0.35, t1, t)); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.translate(lerp(-30, 0, E.outCubic(sm(t0, t0 + 0.45, t))), 0);
  ctx.font = font(50, 800, 'Sub'); const wl = ctx.measureText(luogo).width; ctx.font = font(50, 900, 'Sub'); const wa = ctx.measureText(anno).width;
  const x = 56, y = 170, h = 84, w = 96 + wl + 26 + wa + 34;
  ctx.fillStyle = 'rgba(10,10,16,0.72)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  // lo spillo del luogo
  ctx.fillStyle = '#FFD678'; ctx.beginPath(); ctx.arc(x + 46, y + 36, 15, Math.PI, 0); ctx.lineTo(x + 46, y + 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16141C'; ctx.beginPath(); ctx.arc(x + 46, y + 36, 6, 0, 7); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = font(50, 800, 'Sub'); ctx.fillStyle = '#FFFFFF'; ctx.fillText(luogo, x + 80, y + h / 2 + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x + 80 + wl + 12, y + 22, 3, h - 44);
  ctx.font = font(50, 900, 'Sub'); ctx.fillStyle = '#FFD678'; ctx.fillText(anno, x + 80 + wl + 26, y + h / 2 + 2);
  ctx.restore();
}

// ------------------------------------------------------------------ la linea del tempo in basso: dal 1856 al 1943, il segno avanza con la storia
const A0 = 1856, A1 = 1943;
export function lineaTempo(ctx, anno, alfa = 1) {
  if (alfa <= 0) return;
  const x0 = 110, x1 = W - 110, y = 1555, xa = (a) => lerp(x0, x1, (a - A0) / (A1 - A0));
  ctx.save(); ctx.globalAlpha = alfa;
  const fondo = ctx.createLinearGradient(0, y - 90, 0, y + 90); fondo.addColorStop(0, 'rgba(0,0,0,0)'); fondo.addColorStop(0.5, 'rgba(0,0,0,0.45)'); fondo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fondo; ctx.fillRect(0, y - 90, W, 180);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  const xn = xa(clamp(anno, A0, A1));
  const g = ctx.createLinearGradient(x0, 0, xn, 0); g.addColorStop(0, '#FFE7A8'); g.addColorStop(1, '#FFC34D');
  ctx.strokeStyle = g; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xn, y); ctx.stroke();
  ctx.font = font(30, 700, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const a of [1856, 1884, 1900, 1917, 1943]) {
    const x = xa(a), passato = anno >= a - 0.01;
    ctx.fillStyle = passato ? '#FFD678' : 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(x, y, passato ? 9 : 7, 0, 7); ctx.fill();
    ctx.fillStyle = passato ? 'rgba(255,240,210,0.95)' : 'rgba(255,255,255,0.55)'; ctx.fillText(String(a), x, y + 22);
  }
  // il segno di adesso: un pallino acceso con l'anno sopra
  ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 24; ctx.fillStyle = '#FFF4D6'; ctx.beginPath(); ctx.arc(xn, y, 15, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.font = font(40, 900, 'Sub'); ctx.textBaseline = 'bottom'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(10,10,14,0.85)'; ctx.lineJoin = 'round';
  const s = String(Math.floor(clamp(anno, A0, A1))); ctx.strokeText(s, clamp(xn, x0 + 40, x1 - 40), y - 24); ctx.fillStyle = '#FFFFFF'; ctx.fillText(s, clamp(xn, x0 + 40, x1 - 40), y - 24);
  ctx.restore();
}

// ------------------------------------------------------------------ il titolo col nome (sulla casa all'alba)
export function titolo(ctx, t, t0, t1) {
  const k = sm(t0, t0 + 0.6, t) * (1 - sm(t1 - 0.5, t1, t)); if (k <= 0) return;
  const s = 1.08 - 0.08 * E.outCubic(sm(t0, t0 + 0.9, t));
  ctx.save(); ctx.globalAlpha = k; ctx.translate(W / 2, H * 0.36); ctx.scale(s, s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = font(150, 900, 'Sub'); ctx.lineWidth = 26; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText('NIKOLA', 0, -90); ctx.strokeText('TESLA', 0, 70);
  ctx.shadowColor = 'rgba(140,190,255,0.9)'; ctx.shadowBlur = 40; ctx.fillStyle = '#FFFFFF'; ctx.fillText('NIKOLA', 0, -90); ctx.fillText('TESLA', 0, 70); ctx.shadowBlur = 0;
  ctx.font = font(64, 800, 'Sub'); ctx.lineWidth = 14; ctx.strokeText('1856 – 1943', 0, 200); ctx.fillStyle = '#FFD678'; ctx.fillText('1856 – 1943', 0, 200);
  ctx.restore();
}

// ------------------------------------------------------------------ fumetti e cose che compaiono sopra la scena (x, y in pixel)
export function fumetto(ctx, x, y, testo, k, { colore = '#FFFFFF', testoCol = '#141318', dim = 70, coda = -1 } = {}) {
  if (k <= 0) return;
  const s = E.outBack ? E.outBack(clamp(k)) : clamp(k);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.font = font(dim, 900, 'Sub');
  const w = ctx.measureText(testo).width + dim * 0.9, h = dim * 1.45;
  ctx.fillStyle = colore; ctx.strokeStyle = '#111014'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.45); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 18, h / 2 - 4); ctx.lineTo(coda * w * 0.28, h / 2 + 34); ctx.lineTo(coda * w * 0.15 + 18, h / 2 - 4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 18, h / 2); ctx.lineTo(coda * w * 0.28, h / 2 + 34); ctx.lineTo(coda * w * 0.15 + 18, h / 2); ctx.stroke();
  ctx.fillStyle = testoCol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(testo, 0, 4);
  ctx.restore();
}
export function monete(ctx, x, y, k) {                                   // i quattro centesimi
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y);
  for (let i = 0; i < 4; i++) {
    const kk = clamp(k * 4 - i * 0.6); if (kk <= 0) continue; const s = E.outBack ? E.outBack(kk) : kk;
    ctx.save(); ctx.translate((i - 1.5) * 92, -Math.sin(kk * Math.PI) * 30); ctx.scale(s, s);
    const g = ctx.createRadialGradient(-12, -14, 4, 0, 0, 40); g.addColorStop(0, '#F6D08A'); g.addColorStop(1, '#A8662E');
    ctx.fillStyle = g; ctx.strokeStyle = '#2A1A0E'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = font(34, 900, 'Sub'); ctx.fillStyle = '#5A3412'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1¢', 0, 2); ctx.restore();
  }
  ctx.restore();
}
export function scritta(ctx, testo, x, y, k, { dim = 96, colore = '#FFFFFF', bordo = '#0B0B0E', glow = null } = {}) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate(x, y); const s = 0.8 + 0.2 * E.outCubic(clamp(k)); ctx.scale(s, s);
  ctx.font = font(dim, 900, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = dim * 0.2; ctx.strokeStyle = bordo; ctx.strokeText(testo, 0, 0);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 30; }
  ctx.fillStyle = colore; ctx.fillText(testo, 0, 0); ctx.restore();
}
// la fine: l'icona dei commenti che scrive
export function commenti(ctx, t, t0) {
  const k = sm(t0, t0 + 0.5, t); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.translate(W / 2, H * 0.44); const s = E.outBack ? E.outBack(clamp((t - t0) / 0.5)) : k; ctx.scale(s, s);
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111014'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.roundRect(-190, -120, 380, 220, 60); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-60, 98); ctx.lineTo(-110, 170); ctx.lineTo(10, 98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-58, 90, 64, 14);
  ctx.fillStyle = '#16141C'; for (let i = 0; i < 3; i++) { const b = 0.5 + 0.5 * Math.sin(t * 7 - i * 0.9); ctx.globalAlpha = k * (0.35 + 0.65 * b); ctx.beginPath(); ctx.arc((i - 1) * 90, -10, 26, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ le tele delle cose nella scena
export function contratto(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#F3E7C8'); g.addColorStop(1, '#E2CFA2'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#3A2A18'; c.font = font(h * 0.09, 900, 'Sub'); c.textAlign = 'center'; c.fillText('CONTRATTO', w / 2, h * 0.14);
  c.fillStyle = 'rgba(58,42,24,0.55)'; for (let i = 0; i < 9; i++) c.fillRect(w * 0.1, h * (0.25 + i * 0.06), w * (0.8 - 0.25 * rg(i)), h * 0.014);
  c.font = font(h * 0.07, 900, 'Sub'); c.fillStyle = '#7A1E1E'; c.fillText('$ $ $', w / 2, h * 0.86);
  c.strokeStyle = '#3A2A18'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.12, h * 0.94); c.bezierCurveTo(w * 0.2, h * 0.9, w * 0.25, h * 0.98, w * 0.38, h * 0.93); c.stroke();
}
export function targa(c, w, h, numero, { colore = '#C9A24E' } = {}) {
  c.fillStyle = colore; c.fillRect(0, 0, w, h); c.strokeStyle = '#4A3410'; c.lineWidth = h * 0.08; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  c.fillStyle = '#2A1C08'; c.font = font(h * 0.62, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(numero, w / 2, h * 0.54);
}
export function nonDisturbare(c, w, h) {
  c.fillStyle = '#F2EDE0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7A1E1E'; c.lineWidth = w * 0.05; c.strokeRect(w * 0.05, w * 0.05, w - w * 0.1, h - w * 0.1);
  c.fillStyle = '#E8E2D2'; c.beginPath(); c.arc(w / 2, h * 0.13, w * 0.12, 0, 7); c.fill();            // il buco per la maniglia
  c.fillStyle = '#7A1E1E'; c.font = font(w * 0.17, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('NON', w / 2, h * 0.42); c.fillText('DISTURBARE', w / 2, h * 0.58);
  c.fillStyle = '#3A3036'; c.font = font(w * 0.07, 700, 'Sub'); c.fillText('HOTEL NEW YORKER', w / 2, h * 0.82);
}
export function giornale(c, w, h) {
  c.fillStyle = '#EEE8D8'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#18161A'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = font(w * 0.085, 900, 'Sub'); c.fillText('LA GAZZETTA DI NEW YORK', w / 2, h * 0.09);
  c.fillRect(w * 0.05, h * 0.11, w * 0.9, h * 0.006); c.font = font(w * 0.03, 700, 'Sub'); c.fillText('11 LUGLIO 1934', w / 2, h * 0.14); c.fillRect(w * 0.05, h * 0.155, w * 0.9, h * 0.004);
  c.font = font(w * 0.105, 900, 'Sub'); c.fillStyle = '#9E1A1A'; c.fillText('IL RAGGIO', w / 2, h * 0.27); c.fillText('DELLA MORTE', w / 2, h * 0.37);
  c.fillStyle = '#18161A'; c.font = font(w * 0.045, 800, 'Sub'); c.fillText('Tesla, a 78 anni: «Abbatte diecimila aerei»', w / 2, h * 0.44);
  c.fillStyle = 'rgba(24,22,26,0.5)';
  for (let col = 0; col < 3; col++) for (let i = 0; i < 16; i++) c.fillRect(w * (0.06 + col * 0.305), h * (0.5 + i * 0.03), w * (0.27 - 0.06 * rg(i + col * 20)), h * 0.009);
  c.strokeStyle = '#18161A'; c.lineWidth = 3; c.strokeRect(w * 0.37, h * 0.5, w * 0.27, h * 0.2);
  c.beginPath(); c.moveTo(w * 0.4, h * 0.68); c.lineTo(w * 0.5, h * 0.53); c.lineTo(w * 0.6, h * 0.68); c.stroke();   // il disegno del raggio
}
export function brevetto(c, w, h, { titolo = 'BREVETTO', numero = '', nome = '', timbro = null } = {}) {
  c.fillStyle = '#F4EFE2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2B2A30'; c.lineWidth = w * 0.012; c.strokeRect(w * 0.04, w * 0.04, w - w * 0.08, h - w * 0.08);
  c.fillStyle = '#1E1C22'; c.textAlign = 'center'; c.font = font(w * 0.08, 900, 'Sub'); c.fillText(titolo, w / 2, h * 0.13);
  c.font = font(w * 0.1, 900, 'Sub'); c.fillText(nome, w / 2, h * 0.27); c.font = font(w * 0.055, 700, 'Sub'); c.fillText(numero, w / 2, h * 0.35);
  c.fillStyle = 'rgba(30,28,34,0.5)'; for (let i = 0; i < 10; i++) c.fillRect(w * 0.1, h * (0.44 + i * 0.045), w * (0.8 - 0.3 * rg(i + 40)), h * 0.012);
  if (timbro) {
    c.save(); c.translate(w / 2, h * 0.66); c.rotate(-0.28); c.strokeStyle = '#C41E1E'; c.fillStyle = '#C41E1E'; c.lineWidth = w * 0.02;
    c.font = font(w * 0.13, 900, 'Sub'); const tw = c.measureText(timbro).width; c.strokeRect(-tw / 2 - w * 0.04, -w * 0.1, tw + w * 0.08, w * 0.19); c.textBaseline = 'middle'; c.fillText(timbro, 0, 0); c.restore();
  }
}
export function finestre(c, w, h, n = 6, m = 8, seme = 0) {               // la facciata di un palazzo: la luce la mette il film (emissiva)
  c.fillStyle = '#000000'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if (rg(i * 13 + j * 7 + seme) < 0.18) continue;
    const x = (i + 0.25) * w / n, y = (j + 0.25) * h / m; const col = rg(i + j * 3 + seme) > 0.3 ? '#FFD38A' : '#FFE9B8';
    c.fillStyle = col; c.fillRect(x, y, w / n * 0.5, h / m * 0.5);
  }
}
export function mattoni(c, w, h, col = '#7A3E2E') {
  c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(30,14,10,0.45)'; c.lineWidth = 3;
  for (let j = 0; j < 16; j++) { c.beginPath(); c.moveTo(0, j * h / 16); c.lineTo(w, j * h / 16); c.stroke(); for (let i = 0; i < 9; i++) { const x = (i + (j % 2) * 0.5) * w / 8; c.beginPath(); c.moveTo(x, j * h / 16); c.lineTo(x, (j + 1) * h / 16); c.stroke(); } }
}

// ------------------------------------------------------------------ la copertina: il titolo sopra la scena pulita (film.js con window.__copertina)
export function copertina(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.4); g.addColorStop(0, 'rgba(2,3,8,0.78)'); g.addColorStop(0.6, 'rgba(2,3,8,0.42)'); g.addColorStop(1, 'rgba(2,3,8,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.4);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B0B0E';
  ctx.font = font(78, 900, 'Sub'); ctx.lineWidth = 16; ctx.strokeText('IL LATO OSCURO DI', W / 2, H * 0.085); ctx.fillStyle = '#FFD678'; ctx.fillText('IL LATO OSCURO DI', W / 2, H * 0.085);
  ctx.font = font(176, 900, 'Sub'); ctx.lineWidth = 30; ctx.strokeText('NIKOLA', W / 2, H * 0.165); ctx.strokeText('TESLA', W / 2, H * 0.255);
  ctx.shadowColor = 'rgba(140,190,255,0.95)'; ctx.shadowBlur = 44; ctx.fillStyle = '#FFFFFF'; ctx.fillText('NIKOLA', W / 2, H * 0.165); ctx.fillText('TESLA', W / 2, H * 0.255);
  ctx.restore();
}
