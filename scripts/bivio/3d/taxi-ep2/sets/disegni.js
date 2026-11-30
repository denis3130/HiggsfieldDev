// disegni.js: le cose disegnate in 2D dell'episodio del taxi. Sottotitoli una parola alla volta al centro (come il video B), il
// pulsante «Like e iscriviti», la telecamera notturna del taxi, gli schermi (telefono, navigatore, tassametro, orologio, punteggio),
// le scritte nella scena (Zzz, ×3, stelline) e le carte A/B/C della scelta.
import * as M from '../lib/motion.js';
const { W, H, E, lerp, clamp, font } = M;
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const pulsa = (t, t0, d = 0.32) => { if (t < t0) return 0; const k = (t - t0) / d; return k >= 1 ? 1 : 1 + 0.25 * Math.sin(k * Math.PI) * (1 - k) + (E.outBack ? 0 : 0); };

// ------------------------------------------------------------------ sottotitoli: una parola alla volta, al centro
export function sottotitolo(ctx, t, WORDS, { y = H * 0.64, nascosto = false } = {}) {
  if (nascosto) return;
  let i = -1; for (let k = 0; k < WORDS.length; k++) if (t >= WORDS[k][0] - 0.03) i = k;
  if (i < 0) return;
  const p = WORDS[i], next = WORDS[i + 1];
  const fineVis = next ? Math.min(next[0] - 0.03, p[1] + 0.55) : p[1] + 0.6;
  if (t > fineVis) return;
  const chi = p[4], parola = p[2].replace(/[«»"]/g, '');
  const a = clamp((t - (p[0] - 0.03)) / 0.1), s = 1.22 - 0.22 * E.outCubic(a);
  const size = chi === 'bisbiglio' ? 88 : 118;
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s);
  ctx.font = font(size, 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (ctx.measureText(parola).width > W * 0.9) { const k = (W * 0.9) / ctx.measureText(parola).width; ctx.scale(k, k); }
  ctx.lineJoin = 'round'; ctx.lineWidth = 22; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText(parola, 0, 0);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = chi === 'luc' ? '#FFFFFF' : chi === 'bisbiglio' ? '#C9C9D2' : '#FFE14D';     // le battute dei personaggi in giallo
  ctx.fillText(parola, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------ «Like e iscriviti»: i due pulsanti che saltano fuori e la manina che li clicca
export function likeIscriviti(ctx, t, tLike, tIscr, tVia) {
  if (t < tLike - 0.1 || t > tVia + 0.3) return;
  const via = sm(tVia - 0.05, tVia + 0.3, t);
  const pill = (x, y, w, h, fondo, testo, colTesto, icona, k, premuto) => {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(k * (premuto ? 0.93 : 1), k * (premuto ? 0.93 : 1)); ctx.globalAlpha = 1 - via;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = fondo; M.rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 8; ctx.strokeStyle = '#0B0B0E'; M.rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.stroke();
    icona(-w / 2 + h * 0.62, 0, h * 0.5);
    ctx.fillStyle = colTesto; ctx.font = font(h * 0.46, 900, 'Sub'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(testo, -w / 2 + h * 1.05, 3);
    ctx.restore();
  };
  const pollice = (x, y, r) => {                                       // il pollice alzato, disegnato
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#1C1C22'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 0.05, r * 0.42, r * 0.95, r * 0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 0.38, r * 0.9); ctx.lineTo(-r * 0.38, -r * 0.02); ctx.lineTo(-r * 0.05, -r * 0.62); ctx.quadraticCurveTo(r * 0.12, -r * 0.98, r * 0.18, -r * 0.6); ctx.lineTo(r * 0.06, -r * 0.12);
    ctx.lineTo(r * 0.78, -r * 0.12); ctx.quadraticCurveTo(r * 1.02, -r * 0.1, r * 0.92, r * 0.18); ctx.lineTo(r * 0.78, r * 0.78); ctx.quadraticCurveTo(r * 0.72, r * 0.92, r * 0.5, r * 0.92); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  const campanella = (x, y, r) => {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.45); ctx.quadraticCurveTo(-r * 0.55, r * 0.3, -r * 0.55, -r * 0.1); ctx.quadraticCurveTo(-r * 0.5, -r * 0.75, 0, -r * 0.78); ctx.quadraticCurveTo(r * 0.5, -r * 0.75, r * 0.55, -r * 0.1);
    ctx.quadraticCurveTo(r * 0.55, r * 0.3, r * 0.7, r * 0.45); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, r * 0.58, r * 0.16, 0, 7); ctx.fill(); ctx.restore();
  };
  const k1 = t < tLike ? 0 : M.spring(t - tLike, { stiffness: 260, damping: 14 }), k2 = t < tIscr ? 0 : M.spring(t - tIscr, { stiffness: 260, damping: 14 });
  const c1 = tLike + 0.45, c2 = tIscr + 0.45;                          // quando la manina clicca
  const premuto1 = t > c1 && t < c1 + 0.12, premuto2 = t > c2 && t < c2 + 0.12, fatto1 = t > c1, fatto2 = t > c2;
  pill(W * 0.5, H * 0.79, 430, 128, fatto1 ? '#2D7BEA' : '#FFFFFF', 'LIKE', fatto1 ? '#FFFFFF' : '#141418', (x, y, r) => { ctx.save(); if (fatto1) ctx.filter = 'invert(1)'; pollice(x, y, r); ctx.restore(); }, k1, premuto1);
  pill(W * 0.5, H * 0.875, 560, 128, fatto2 ? '#6B6B72' : '#E8322E', fatto2 ? 'ISCRITTO' : 'ISCRIVITI', '#FFFFFF', campanella, k2, premuto2);
  // la manina (cursore) che va sui pulsanti
  const target = t < tIscr ? [W * 0.5 + 60, H * 0.79 + 30] : [W * 0.5 + 90, H * 0.875 + 30];
  const da = t < tIscr ? [W * 0.86, H * 0.98] : [W * 0.5 + 60, H * 0.79 + 30];
  const t0 = t < tIscr ? tLike + 0.05 : tIscr + 0.05, kk = E.inOutCubic(clamp((t - t0) / 0.38));
  if (k1 > 0.2) {
    const x = lerp(da[0], target[0], kk), y = lerp(da[1], target[1], kk), pr = premuto1 || premuto2 ? 0.88 : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(pr, pr); ctx.globalAlpha = 1 - via; ctx.rotate(-0.3);
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 70); ctx.lineTo(16, 56); ctx.lineTo(28, 84); ctx.lineTo(40, 78); ctx.lineTo(28, 51); ctx.lineTo(48, 50); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}

// ------------------------------------------------------------------ la telecamera notturna del taxi (in bianco e nero verdino, grana, data e ora)
export function telecameraNotte(ctx, t, ora, zoom = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'hsl(0,0%,50%)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'color'; ctx.fillStyle = 'hsl(135,22%,50%)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(30,48,34,1)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const f = Math.floor(t * 30);
  ctx.globalAlpha = 0.09; for (let i = 0; i < 2600; i++) { ctx.fillStyle = M.hash01(i + f * 37, 11) > 0.5 ? '#E8FFE8' : '#000'; ctx.fillRect(M.hash01(i + f * 13, 12) * W, M.hash01(i + f * 29, 13) * H, 3, 3); }
  ctx.globalAlpha = 0.13; ctx.fillStyle = '#000'; for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // scritte della telecamera
  ctx.font = font(44, 700, 'Sub'); ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(225,255,225,0.92)'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 6;
  ctx.textAlign = 'left'; ctx.fillText('CAM 2 · INTERNO', 56, 120);
  if (Math.floor(t * 1.6) % 2 === 0) { ctx.fillStyle = '#FF3B30'; ctx.beginPath(); ctx.arc(W - 250, 144, 15, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(225,255,225,0.92)'; ctx.textAlign = 'right'; ctx.fillText('REC', W - 56, 120);
  ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.fillText('29/11', 56, H - 150); ctx.textAlign = 'right'; ctx.fillText(ora, W - 56, H - 150);
  if (zoom > 0) { ctx.textAlign = 'center'; ctx.fillText('ZOOM ×' + (1 + zoom).toFixed(1), W / 2, H - 150); }
  ctx.strokeStyle = 'rgba(225,255,225,0.55)'; ctx.lineWidth = 4; const m = 40, L = 70;
  for (const [x, y, sx, sy] of [[m, m + 60, 1, 1], [W - m, m + 60, -1, 1], [m, H - m - 60, 1, -1], [W - m, H - m - 60, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke(); }
  ctx.restore();
}
export const oraDi = (t, t0, h0 = '04:07:12') => { const [h, m, s] = h0.split(':').map(Number); const tot = h * 3600 + m * 60 + s + Math.floor(t - t0); const p = (x) => String(x).padStart(2, '0'); return `${p(Math.floor(tot / 3600))}:${p(Math.floor(tot / 60) % 60)}:${p(tot % 60)}`; };

// ------------------------------------------------------------------ gli schermi nella scena
export function schermoTelefono(c, w, h, { chiama = 0, pollice = null } = {}) {
  c.fillStyle = '#0F1420'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#FFFFFF'; c.font = font(w * 0.07, 700, 'Sub'); c.textAlign = 'center'; c.fillText('Contatti', w / 2, h * 0.08);
  // la scheda del contatto: la foto del vecchio (testa bianca, occhiali, baffi) e il nome
  const cx = w / 2, cy = h * 0.3, r = w * 0.2;
  c.fillStyle = '#E9D9A6'; c.beginPath(); c.arc(cx, cy, r * 1.12, 0, 7); c.fill();
  c.fillStyle = '#F4EEE2'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.lineWidth = w * 0.012; c.strokeStyle = '#121114'; c.stroke();
  c.lineWidth = w * 0.01; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * r * 0.36, cy - r * 0.08, r * 0.24, 0, 7); c.stroke(); c.fillStyle = '#121114'; c.beginPath(); c.arc(cx + s * r * 0.36, cy - r * 0.08, r * 0.07, 0, 7); c.fill(); }
  c.fillStyle = '#F2F0EA'; c.beginPath(); c.ellipse(cx, cy + r * 0.32, r * 0.42, r * 0.12, 0, 0, 7); c.fill(); c.strokeStyle = '#121114'; c.lineWidth = w * 0.006; c.stroke();
  c.fillStyle = '#FFFFFF'; c.font = font(w * 0.085, 800, 'Sub'); c.fillText('Tassista Gino', cx, h * 0.52);
  c.fillStyle = '#9AA3B8'; c.font = font(w * 0.055, 600, 'Sub'); c.fillText('di fiducia ♥', cx, h * 0.585);
  // il tasto verde per chiamare (pulsa mentre chiama)
  const k = 1 + 0.12 * chiama * Math.sin(Date.now ? 0 : 0);
  c.fillStyle = chiama > 0 ? '#2ECC71' : '#27AE60'; c.beginPath(); c.arc(cx, h * 0.78, w * 0.13 * k, 0, 7); c.fill();
  c.fillStyle = '#FFFFFF'; c.font = font(w * 0.1, 900, 'Sub'); c.fillText('✆', cx, h * 0.815);
  if (chiama > 0) { c.fillStyle = '#2ECC71'; c.font = font(w * 0.06, 700, 'Sub'); c.fillText('Chiamata in corso…', cx, h * 0.66); }
  if (pollice) { c.fillStyle = 'rgba(244,238,226,0.97)'; c.strokeStyle = '#121114'; c.lineWidth = w * 0.012; c.beginPath(); c.ellipse(pollice[0] * w, pollice[1] * h, w * 0.13, w * 0.2, -0.4, 0, 7); c.fill(); c.stroke(); }
}
export function schermoNavigatore(c, w, h, t, e) {
  const fondo = c.createLinearGradient(0, 0, 0, h); fondo.addColorStop(0, '#0E1B33'); fondo.addColorStop(1, '#081226'); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
  const strade = (sc, ox, oy) => { c.strokeStyle = 'rgba(120,150,200,0.35)'; c.lineWidth = 6 * sc; for (let i = -6; i < 14; i++) { c.beginPath(); c.moveTo(ox + i * 70 * sc, 0); c.lineTo(ox + i * 70 * sc + 120 * sc, h); c.stroke(); c.beginPath(); c.moveTo(0, oy + i * 60 * sc); c.lineTo(w, oy + i * 60 * sc - 40 * sc); c.stroke(); } };
  if (t < e.navRotta) {
    strade(1, -40 - t * 4, 10);
    c.fillStyle = '#FFFFFF'; c.font = font(30, 700, 'Sub'); c.textAlign = 'left';
    c.fillStyle = 'rgba(20,32,60,0.95)'; M.rrect(c, 24, 20, w - 48, 64, 14); c.fill(); c.strokeStyle = '#4FA3FF'; c.lineWidth = 3; c.stroke();
    const testo = 'Capannone 13, Zona Industriale', n = Math.floor(clamp((t - e.navScrivi) / (e.navRotta - e.navScrivi - 0.3)) * testo.length);
    c.fillStyle = '#FFFFFF'; c.font = font(30, 700, 'Sub'); c.fillText(n > 0 ? testo.slice(0, n) + (Math.floor(t * 3) % 2 ? '|' : '') : 'Dove vuoi andare?', 44, 62);
    // la tastiera
    c.fillStyle = 'rgba(30,40,64,0.96)'; c.fillRect(0, h * 0.5, w, h * 0.5);
    const tasti = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
    tasti.forEach((r, j) => { [...r].forEach((ch, i) => { const kw = w / 10.6, x = (w - r.length * kw) / 2 + i * kw + 3, y = h * 0.53 + j * (h * 0.145);
      const premuto = n > 0 && testo[n - 1] && testo[n - 1].toUpperCase() === ch && t - e.navScrivi < 99;
      c.fillStyle = premuto ? '#4FA3FF' : '#3A4766'; M.rrect(c, x, y, kw - 6, h * 0.125, 8); c.fill(); c.fillStyle = '#FFFFFF'; c.font = font(24, 700, 'Sub'); c.textAlign = 'center'; c.fillText(ch, x + (kw - 6) / 2, y + h * 0.085); }); });
    return;
  }
  // il percorso: lungo, fuori città, e il tempo grande
  const k = clamp((t - e.navRotta) / 1.2), sc = 0.55;
  strade(sc, 0, 0);
  const pts = [[0.12, 0.86], [0.2, 0.7], [0.18, 0.55], [0.35, 0.45], [0.5, 0.48], [0.62, 0.3], [0.8, 0.26], [0.88, 0.12]];
  c.strokeStyle = '#FFC233'; c.lineWidth = 10; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
  const n = 1 + Math.floor(k * (pts.length - 1)), f = k * (pts.length - 1) - (n - 1);
  pts.slice(0, n).forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)));
  if (n < pts.length) { const a = pts[n - 1], b = pts[n]; c.lineTo(lerp(a[0], b[0], f) * w, lerp(a[1], b[1], f) * h); }
  c.stroke();
  c.fillStyle = '#4FA3FF'; c.beginPath(); c.arc(pts[0][0] * w, pts[0][1] * h, 14, 0, 7); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.stroke();
  if (k >= 1) { const [x, y] = pts[pts.length - 1]; c.fillStyle = '#E8322E'; c.beginPath(); c.moveTo(x * w, y * h); c.lineTo(x * w, y * h - 46); c.lineTo(x * w + 30, y * h - 36); c.lineTo(x * w, y * h - 26); c.fill(); c.fillRect(x * w - 2, y * h - 46, 4, 46); }
  const b = M.spring(Math.max(0, t - e.navTempo), { stiffness: 220, damping: 16 });
  if (t > e.navTempo) {
    c.save(); c.translate(w * 0.5, h * 0.82); c.scale(b, b);
    c.fillStyle = 'rgba(8,14,30,0.92)'; M.rrect(c, -w * 0.4, -52, w * 0.8, 104, 18); c.fill(); c.strokeStyle = '#FFC233'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#FFC233'; c.font = font(64, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1 h 40 min', 0, -4); c.restore();
    c.fillStyle = '#C9D6F0'; c.font = font(26, 700, 'Sub'); c.textAlign = 'center'; c.fillText('Arrivo 05:52 · 118 km', w * 0.5, h * 0.66);
  }
}
// il navigatore durante il viaggio: lo stesso percorso dell'episodio 1 (verso il capannone 13), il pallino del taxi a metà strada e l'ora d'arrivo
export function navigatoreInViaggio(c, w, h, k = 0.6) {
  const fondo = c.createLinearGradient(0, 0, 0, h); fondo.addColorStop(0, '#0E1B33'); fondo.addColorStop(1, '#081226'); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
  const sc = 0.55; c.strokeStyle = 'rgba(120,150,200,0.35)'; c.lineWidth = 6 * sc;
  for (let i = -6; i < 14; i++) { c.beginPath(); c.moveTo(i * 70 * sc, 0); c.lineTo(i * 70 * sc + 120 * sc, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 60 * sc); c.lineTo(w, i * 60 * sc - 40 * sc); c.stroke(); }
  const pts = [[0.12, 0.86], [0.2, 0.7], [0.18, 0.55], [0.35, 0.45], [0.5, 0.48], [0.62, 0.3], [0.8, 0.26], [0.88, 0.12]];
  c.strokeStyle = '#FFC233'; c.lineWidth = 10; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.stroke();
  const [fx, fy] = pts[pts.length - 1]; c.fillStyle = '#E8322E'; c.beginPath(); c.moveTo(fx * w, fy * h); c.lineTo(fx * w, fy * h - 46); c.lineTo(fx * w + 30, fy * h - 36); c.lineTo(fx * w, fy * h - 26); c.fill(); c.fillRect(fx * w - 2, fy * h - 46, 4, 46);
  const n = k * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(n)), f = n - j, px = lerp(pts[j][0], pts[j + 1][0], f) * w, py = lerp(pts[j][1], pts[j + 1][1], f) * h;
  c.fillStyle = '#4FA3FF'; c.beginPath(); c.arc(px, py, 14, 0, 7); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.stroke();
  c.fillStyle = 'rgba(8,14,30,0.92)'; M.rrect(c, w * 0.1, h * 0.7, w * 0.8, 92, 18); c.fill(); c.strokeStyle = '#FFC233'; c.lineWidth = 4; c.stroke();
  c.fillStyle = '#FFC233'; c.font = font(54, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Arrivo 05:52', w * 0.5, h * 0.7 + 48);
}
export function schermoTassametro(c, w, h) {                         // spento: si vedono appena i segmenti
  c.fillStyle = '#050505'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,50,40,0.42)'; c.font = font(64, 800, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('88.88', w / 2, h / 2 + 4);
}
export function quadrante(c, w, ore) {                                  // ore = ore decimali (21.0 … 28.0 = le 4)
  c.clearRect(0, 0, w, w); const r = w / 2;
  c.fillStyle = '#F6F0DC'; c.beginPath(); c.arc(r, r, r * 0.98, 0, 7); c.fill(); c.lineWidth = w * 0.03; c.strokeStyle = '#2A1C10'; c.stroke();
  c.fillStyle = '#2A1C10'; c.font = font(w * 0.14, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillText(String(i), r + Math.sin(a) * r * 0.74, r - Math.cos(a) * r * 0.74 + 4); }
  const h = ore % 12, m = (ore % 1) * 60, lancetta = (a, l, s) => { c.save(); c.translate(r, r); c.rotate(a); c.lineWidth = s; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, r * 0.12); c.lineTo(0, -l); c.stroke(); c.restore(); };
  c.strokeStyle = '#2A1C10'; lancetta((h / 12) * Math.PI * 2, r * 0.5, w * 0.045); lancetta((m / 60) * Math.PI * 2, r * 0.75, w * 0.03);
  c.fillStyle = '#C8322E'; c.beginPath(); c.arc(r, r, w * 0.04, 0, 7); c.fill();
}
export function punteggio(c, w, h, n) {
  c.fillStyle = '#120606'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,60,40,0.1)'; c.font = font(h * 0.7, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('888', w / 2, h * 0.55);
  c.fillStyle = '#FF4A3A'; c.fillText(String(Math.round(n)).padStart(3, '0'), w / 2, h * 0.55);
}

// ------------------------------------------------------------------ scritte nella scena (in 2D sopra il 3D, nel punto giusto)
export function zzz(ctx, t, x, y) {
  ctx.save(); ctx.font = font(90, 900, 'Sub'); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) { const k = ((t * 0.55 + i / 3) % 1); const s = 0.5 + k * 0.9; ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.save(); ctx.translate(x + k * 160 + Math.sin(k * 6 + i) * 18, y - k * 330); ctx.scale(s, s); ctx.lineWidth = 12; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText('Z', 0, 0); ctx.fillStyle = '#FFFFFF'; ctx.fillText('Z', 0, 0); ctx.restore(); }
  ctx.restore();
}
export function etichetta(ctx, testo, x, y, dx, dy, k = 1) {           // un cartellino giallo con la freccia (come i paragoni del video B)
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.5);
  ctx.strokeStyle = '#FFE14D'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + dx * 0.25, y + dy * 0.25); ctx.lineTo(x + dx * (1 - 0.0), y + dy); ctx.stroke();
  const a = Math.atan2(dy, dx); ctx.fillStyle = '#FFE14D'; ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx - 50 * Math.cos(a - 0.45), y + dy - 50 * Math.sin(a - 0.45)); ctx.lineTo(x + dx - 50 * Math.cos(a + 0.45), y + dy - 50 * Math.sin(a + 0.45)); ctx.fill();
  ctx.translate(x, y); ctx.scale(k, k); ctx.font = font(130, 900, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(testo).width + 70; ctx.fillStyle = '#FFE14D'; M.rrect(ctx, -w / 2, -85, w, 170, 30); ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#0B0B0E'; ctx.stroke();
  ctx.fillStyle = '#0B0B0E'; ctx.fillText(testo, 0, 6); ctx.restore();
}
export function stelline(ctx, t, pts, k = 1) {
  if (k <= 0) return;
  ctx.save();
  pts.forEach(([x, y], j) => { for (let i = 0; i < 4; i++) { const a = i * 1.7 + j, rr = 120 + 40 * Math.sin(t * 3 + i), s = (0.6 + 0.4 * Math.sin(t * 9 + i * 2 + j)) * k;
    const px = x + Math.cos(a + t * 1.3) * rr, py = y + Math.sin(a + t * 1.3) * rr * 0.7; ctx.save(); ctx.translate(px, py); ctx.scale(s, s); ctx.rotate(t * 2 + i);
    ctx.fillStyle = '#FFE14D'; ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 5; ctx.beginPath(); for (let q = 0; q < 8; q++) { const r2 = q % 2 ? 12 : 34, an = (q / 8) * Math.PI * 2; q ? ctx.lineTo(Math.cos(an) * r2, Math.sin(an) * r2) : ctx.moveTo(Math.cos(an) * r2, Math.sin(an) * r2); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } });
  ctx.restore();
}

// ------------------------------------------------------------------ le carte A/B/C (come nel gioco dei sette: A azzurra, B rossa, C dorata)
export function carte(ctx, t, e, IMG) {
  const cw = W * 0.88, ch = H * 0.118, x0 = (W - cw) / 2, ys = [H * 0.3, H * 0.433, H * 0.566];
  const dati = [{ l: 'A', c: [90, 180, 255], r1: 'Scendi e fai finta', r2: 'di collaborare', img: IMG.cartaA, entra: e.cartaA - 0.25, accesa: [e.cartaA, e.cartaB - 0.1] },
    { l: 'B', c: [255, 70, 70], r1: 'Apri la portiera', r2: 'e scappate', img: IMG.cartaB, entra: e.cartaA - 0.0, accesa: [e.cartaB, e.cartaC - 0.1] },
    { l: 'C', c: [255, 196, 60], r1: 'Scegli tu', r2: '', img: IMG.cartaC, entra: e.cartaA + 0.25, accesa: [e.cartaC, e.fine + 5] }];
  ctx.save(); ctx.globalAlpha = 0.55 * sm(e.cartaA - 0.5, e.cartaA, t); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore();
  dati.forEach((d, i) => {
    const k = E.outCubic(sm(d.entra, d.entra + 0.3, t)), dx = (1 - k) * (i === 1 ? 1 : -1) * W * 1.05, y = ys[i], acc = t >= d.accesa[0] && t < d.accesa[1] ? sm(d.accesa[0], d.accesa[0] + 0.25, t) : 0;
    if (k <= 0) return; ctx.save(); ctx.translate(dx, 0);
    if (acc > 0) { ctx.shadowColor = `rgba(${d.c},${0.9 * acc})`; ctx.shadowBlur = 50 * acc; }
    ctx.fillStyle = 'rgba(12,12,16,0.82)'; M.rrect(ctx, x0, y, cw, ch, 28); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5 + 3 * acc; ctx.strokeStyle = `rgba(${d.c},${0.75 + 0.25 * acc})`; M.rrect(ctx, x0, y, cw, ch, 28); ctx.stroke();
    const iw = ch * 1.25, pad = ch * 0.12; ctx.save(); M.rrect(ctx, x0 + pad, y + pad, iw, ch - 2 * pad, 16); ctx.clip();
    if (d.img) { const s = Math.max(iw / d.img.width, (ch - 2 * pad) / d.img.height); ctx.drawImage(d.img, x0 + pad + (iw - d.img.width * s) / 2, y + pad + (ch - 2 * pad - d.img.height * s) / 2, d.img.width * s, d.img.height * s); }
    ctx.restore();
    const cx = x0 + pad * 2 + iw + ch * 0.26, cy = y + ch / 2; ctx.beginPath(); ctx.arc(cx, cy, ch * 0.2, 0, Math.PI * 2); ctx.fillStyle = `rgba(${d.c},0.95)`; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = font(Math.round(ch * 0.24), 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.l, cx, cy + 2);
    ctx.textAlign = 'left'; ctx.font = font(Math.round(ch * 0.17), 800, 'Sub'); const tx = cx + ch * 0.3;
    if (d.r2) { ctx.fillText(d.r1, tx, cy - ch * 0.14); ctx.fillText(d.r2, tx, cy + ch * 0.16); } else { ctx.font = font(Math.round(ch * (d.l === 'C' ? 0.24 : 0.19)), 800, 'Sub'); ctx.fillText(d.r1, tx, cy + 2); }
    ctx.restore();
  });
}
export function cartaC() {                                            // la carta C: il fumetto dei commenti col cuore (come nel gioco dei sette)
  const cv = document.createElement('canvas'); cv.width = 500; cv.height = 400; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#2A2418'); g.addColorStop(1, '#120F0A'); c.fillStyle = g; c.fillRect(0, 0, 500, 400);
  c.fillStyle = '#F4EBD8'; c.beginPath(); c.roundRect(90, 80, 320, 190, 40); c.fill(); c.beginPath(); c.moveTo(160, 262); c.lineTo(140, 330); c.lineTo(220, 262); c.fill();
  c.fillStyle = '#E8423F'; c.save(); c.translate(250, 178); c.scale(2.6, 2.6); c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-30, -2, -18, -26, 0, -12); c.bezierCurveTo(18, -26, 30, -2, 0, 18); c.fill(); c.restore();
  return cv;
}

// ------------------------------------------------------------------ episodio 2
// la scelta dell'episodio prima («Avete scelto la A»): la carta A grande in mezzo, che arriva e poi se ne va
export function sceltaFatta(ctx, t, t0, t1, img) {
  const k = E.outCubic(sm(t0, t0 + 0.35, t)), via = sm(t1 - 0.35, t1, t); if (k <= 0 || via >= 1) return;
  const cw = W * 0.86, ch = H * 0.15, x0 = (W - cw) / 2, y = H * 0.36 - via * H * 0.2;
  ctx.save(); ctx.globalAlpha = 1 - via; ctx.translate(W / 2, y + ch / 2); ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k); ctx.translate(-W / 2, -(y + ch / 2));
  ctx.shadowColor = 'rgba(90,180,255,0.9)'; ctx.shadowBlur = 60; ctx.fillStyle = 'rgba(12,12,16,0.86)'; M.rrect(ctx, x0, y, cw, ch, 32); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(90,180,255,1)'; M.rrect(ctx, x0, y, cw, ch, 32); ctx.stroke();
  const iw = ch * 1.25, pad = ch * 0.12; ctx.save(); M.rrect(ctx, x0 + pad, y + pad, iw, ch - 2 * pad, 18); ctx.clip();
  if (img) { const sc = Math.max(iw / img.width, (ch - 2 * pad) / img.height); ctx.drawImage(img, x0 + pad + (iw - img.width * sc) / 2, y + pad + (ch - 2 * pad - img.height * sc) / 2, img.width * sc, img.height * sc); }
  ctx.restore();
  const cx = x0 + pad * 2 + iw + ch * 0.26, cy = y + ch / 2; ctx.beginPath(); ctx.arc(cx, cy, ch * 0.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(90,180,255,0.95)'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(Math.round(ch * 0.24), 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A', cx, cy + 2);
  ctx.textAlign = 'left'; ctx.font = font(Math.round(ch * 0.16), 800, 'Sub'); const tx = cx + ch * 0.3;
  ctx.fillText('Aspetti che porti', tx, cy - ch * 0.13); ctx.fillText('prima lui', tx, cy + ch * 0.15);
  // la spunta verde nell'angolo: la scelta del pubblico
  const sp = sm(t0 + 0.35, t0 + 0.7, t); if (sp > 0) { const bx = x0 + cw - 8, by = y + 8, r = ch * 0.2 * E.outBack(sp);
    ctx.fillStyle = '#2FBF5B'; ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#0B0B0E'; ctx.stroke();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(bx - r * 0.45, by + r * 0.02); ctx.lineTo(bx - r * 0.1, by + r * 0.38); ctx.lineTo(bx + r * 0.5, by - r * 0.32); ctx.stroke(); }
  ctx.restore();
}
// il telefono che chiama il 112 di nascosto: le cifre che si scrivono, il tasto verde
export function schermoTelefono112(c, w, h, cifre = '') {
  c.fillStyle = '#0F1420'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#FFFFFF'; c.font = font(w * 0.2, 800, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(cifre || ' ', w / 2, h * 0.2);
  const tasti = ['123', '456', '789', '*0#'];
  tasti.forEach((r, j) => [...r].forEach((ch, i) => { const x = w * (0.22 + i * 0.28), y = h * (0.38 + j * 0.12), on = cifre.length && cifre[cifre.length - 1] === ch;
    c.fillStyle = on ? '#4A5878' : '#252D40'; c.beginPath(); c.arc(x, y, w * 0.1, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.font = font(w * 0.085, 700, 'Sub'); c.fillText(ch, x, y + 2); }));
  c.fillStyle = '#2ECC71'; c.beginPath(); c.arc(w / 2, h * 0.88, w * 0.11, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.font = font(w * 0.09, 900, 'Sub'); c.fillText('✆', w / 2, h * 0.885);
}
// il tesserino del tassista sul cruscotto: la foto è di un altro uomo (calvo, coi baffi grigi, la faccia seria)
export function tesserino(c, w, h) {
  c.fillStyle = '#F2EEDF'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2B4C7E'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
  c.fillStyle = '#2B4C7E'; c.fillRect(0, 0, w, h * 0.2); c.fillStyle = '#FFFFFF'; c.font = font(h * 0.13, 800, 'Sub'); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('TAXI · LICENZA N. 0417', w * 0.05, h * 0.1);
  const fx = w * 0.06, fy = h * 0.27, fw = w * 0.3, fh = h * 0.64; c.fillStyle = '#C9D3DE'; c.fillRect(fx, fy, fw, fh);
  const cx = fx + fw / 2, cy = fy + fh * 0.5, r = fw * 0.38, nero = '#121114';
  c.fillStyle = '#4A5260'; c.fillRect(fx, fy + fh * 0.78, fw, fh * 0.22);                                   // la giacca
  // un altro uomo, che non somiglia per niente al tassista (lui ha il berretto, i baffi neri e niente occhiali): capelli grigi folti, occhiali tondi, barba grigia
  c.lineWidth = w * 0.006; c.strokeStyle = nero;
  c.fillStyle = '#F4EEE2'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.stroke();                                                   // la testa
  c.fillStyle = '#A7A39B'; c.beginPath(); c.moveTo(cx - r * 1.06, cy - r * 0.05); c.arc(cx, cy, r * 1.06, Math.PI, 2 * Math.PI);        // i capelli grigi
  c.quadraticCurveTo(cx + r * 0.6, cy - r * 0.62, cx, cy - r * 0.5); c.quadraticCurveTo(cx - r * 0.6, cy - r * 0.62, cx - r * 1.06, cy - r * 0.05); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = nero; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * r * 0.35, cy - r * 0.06, r * 0.07, 0, 7); c.fill(); }   // gli occhi
  c.lineWidth = w * 0.007; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * r * 0.35, cy - r * 0.06, r * 0.24, 0, 7); c.stroke(); }   // gli occhiali tondi
  c.beginPath(); c.moveTo(cx - r * 0.11, cy - r * 0.1); c.lineTo(cx + r * 0.11, cy - r * 0.1); c.stroke();
  c.lineWidth = w * 0.006; c.fillStyle = '#6A665F'; c.beginPath(); c.moveTo(cx - r * 0.92, cy + r * 0.12);                            // la barba grigia
  c.quadraticCurveTo(cx - r * 0.8, cy + r * 1.05, cx, cy + r * 1.12); c.quadraticCurveTo(cx + r * 0.8, cy + r * 1.05, cx + r * 0.92, cy + r * 0.12);
  c.quadraticCurveTo(cx + r * 0.5, cy + r * 0.34, cx, cy + r * 0.32); c.quadraticCurveTo(cx - r * 0.5, cy + r * 0.34, cx - r * 0.92, cy + r * 0.12); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = '#2A2724'; c.beginPath(); c.moveTo(cx - r * 0.2, cy + r * 0.64); c.lineTo(cx + r * 0.2, cy + r * 0.64); c.stroke();   // la bocca seria, nella barba
  c.fillStyle = '#1C2A44'; c.font = font(h * 0.11, 800, 'Sub'); c.textAlign = 'left';
  c.fillText('ROSSETTI', w * 0.42, h * 0.38); c.fillText('ARMANDO', w * 0.42, h * 0.52);
  c.font = font(h * 0.08, 600, 'Sub'); c.fillStyle = '#4A5878'; c.fillText('nato il 03/02/1961', w * 0.42, h * 0.68); c.fillText('scade 12/2027', w * 0.42, h * 0.8);
}
// gli occhi del tassista nello specchietto retrovisore (la sua faccia vista allo specchio)
export function occhiSpecchietto(c, w, h, { felici = true, guarda = 0 } = {}) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3A3F4A'); g.addColorStop(1, '#1C1F26'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#E9E2D2'; c.fillRect(w * 0.08, h * 0.0, w * 0.84, h);                                                             // la pelle bianca della testa
  const nero = '#121114'; c.strokeStyle = nero; c.fillStyle = nero; c.lineCap = 'round'; const r = h * 0.16;
  for (const s of [-1, 1]) {
    const x = w / 2 + s * w * 0.19 + guarda * w * 0.03, y = h * 0.55;
    c.lineWidth = h * 0.07;
    if (felici) { c.beginPath(); c.arc(x, y + r * 0.6, r * 1.15, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else { c.beginPath(); c.arc(x, y, r * 0.6, 0, 7); c.fill(); }
    c.beginPath(); c.moveTo(x - s * r * 1.4, y - h * 0.3); c.lineTo(x + s * r * 1.4, y - h * 0.22); c.stroke();                     // le sopracciglia in giù, cattive
  }
  const lu = c.createLinearGradient(0, 0, w, h); lu.addColorStop(0.35, 'rgba(255,255,255,0)'); lu.addColorStop(0.5, 'rgba(255,255,255,0.14)'); lu.addColorStop(0.62, 'rgba(255,255,255,0)'); c.fillStyle = lu; c.fillRect(0, 0, w, h);
}
