// disegni.js: le cose disegnate in 2D del video «E se fossi nato come Guè Pequeno?» (16:9, stile Senti Qua!).
// Sottotitoli una parola alla volta in basso al centro, l'età e l'anno in alto a sinistra, i numeri grandi in basso a sinistra quando si
// dice un dato, i nomi sopra le teste, il titolo, il cerchio sull'occhio, i fumetti, like e iscriviti, il fumetto dei commenti alla fine;
// e le tele delle cose nella scena (i dischi col solo titolo, il biglietto, i muri scritti, i cartelli).
import * as M from '../lib/motion.js';
const { W, H, E, lerp, clamp, font } = M;
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const GIALLO = '#FFD23F';

// ------------------------------------------------------------------ sottotitoli: una parola alla volta, in basso al centro
export function sottotitolo(ctx, t, WORDS, { y = H * 0.875 } = {}) {
  let i = -1; for (let k = 0; k < WORDS.length; k++) if (t >= WORDS[k][0] - 0.03) i = k;
  if (i < 0) return;
  const p = WORDS[i], next = WORDS[i + 1];
  const fineVis = next ? Math.min(next[0] - 0.03, p[1] + 0.5) : p[1] + 0.6;
  if (t > fineVis) return;
  const parola = p[2].replace(/[«»"“”]/g, '').toUpperCase();
  const a = clamp((t - (p[0] - 0.03)) / 0.09), s = 1.18 - 0.18 * E.outCubic(a);
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s);
  ctx.font = font(84, 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (ctx.measureText(parola).width > W * 0.8) { const k = (W * 0.8) / ctx.measureText(parola).width; ctx.scale(k, k); }
  ctx.lineJoin = 'round'; ctx.lineWidth = 17; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText(parola, 0, 0);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(parola, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------ l'età e l'anno in alto a sinistra (la riga gialla, l'anno piccolo, l'età grande)
// voci = [[t0, eta, anno], ...]; eta null = nascosto. Al cambio i numeri scorrono (il vecchio sale e sparisce, il nuovo arriva dal basso).
function disegnaEta(ctx, eta, anno, a, dy) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, dy);
  const x = 92, y = 70;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.font = font(34, 800, 'Sub'); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(8,8,12,0.75)';
  ctx.strokeText(String(anno), x + 26, y + 34); ctx.fillStyle = GIALLO; ctx.fillText(String(anno), x + 26, y + 34);
  const grande = String(eta), conAnni = /^\d+$/.test(grande);
  ctx.font = font(conAnni ? 104 : 62, 900, 'Sub'); ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(8,8,12,0.8)';
  const yb = y + (conAnni ? 124 : 104);
  ctx.strokeText(grande, x + 22, yb); ctx.fillStyle = '#FFFFFF'; ctx.fillText(grande, x + 22, yb);
  if (conAnni) { const wg = ctx.measureText(grande).width; ctx.font = font(36, 800, 'Sub'); ctx.lineWidth = 8; ctx.strokeText('ANNI', x + 34 + wg, yb - 8); ctx.fillText('ANNI', x + 34 + wg, yb - 8); }
  ctx.restore();
}
export function eta(ctx, t, voci) {
  let i = -1; for (let k = 0; k < voci.length; k++) if (t >= voci[k][0]) i = k;
  if (i < 0) return;
  const [t0, e1, a1] = voci[i], prima = i > 0 ? voci[i - 1] : null, d = 0.45, k = clamp((t - t0) / d);
  const visPrima = prima && prima[1] !== null, visOra = e1 !== null;
  // la riga gialla: c'è se si vede qualcosa
  const aLinea = visOra ? (visPrima ? 1 : sm(t0, t0 + d, t)) : (visPrima ? 1 - sm(t0, t0 + d, t) : 0);
  if (aLinea > 0) { ctx.save(); ctx.globalAlpha = aLinea; ctx.fillStyle = GIALLO; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.fillRect(92, 72, 8, 126 * E.outCubic(aLinea)); ctx.restore(); }
  if (k < 1 && visPrima) disegnaEta(ctx, prima[1], prima[2], 1 - E.inCubic(k), -40 * E.inCubic(k));
  if (visOra) disegnaEta(ctx, e1, a1, visPrima ? E.outCubic(k) : sm(t0, t0 + d, t), visPrima ? 40 * (1 - E.outCubic(k)) : 0);
}

// ------------------------------------------------------------------ il dato in basso a sinistra: etichetta gialla spaziata, numero grande bianco, unità piccola
export function dato(ctx, t, t0, t1, { etichetta = '', numero = '', unita = '', y = H * 0.72 } = {}) {
  const a = sm(t0, t0 + 0.35, t) * (1 - sm(t1 - 0.3, t1, t)); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(lerp(-60, 0, E.outCubic(sm(t0, t0 + 0.45, t))), 0);
  const x = 96;
  ctx.fillStyle = GIALLO; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.fillRect(x, y - 150, 7, 162); ctx.shadowBlur = 0;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.font = font(30, 800, 'Sub'); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '5px';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(8,8,12,0.75)'; ctx.strokeText(etichetta, x + 26, y - 110); ctx.fillStyle = GIALLO; ctx.fillText(etichetta, x + 26, y - 110);
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
  let dim = 112; ctx.font = font(dim, 900, 'Sub'); while (ctx.measureText(numero).width > W * 0.42 && dim > 50) { dim -= 6; ctx.font = font(dim, 900, 'Sub'); }
  // il numero sale da sotto (un attimo dopo l'etichetta)
  const kn = E.outBack ? E.outBack(clamp((t - t0 - 0.08) / 0.4)) : clamp((t - t0 - 0.08) / 0.4);
  ctx.save(); ctx.translate(x + 22, y); ctx.scale(1, clamp(kn, 0, 1.2));
  ctx.lineWidth = 15; ctx.strokeStyle = 'rgba(8,8,12,0.85)'; ctx.strokeText(numero, 0, 0); ctx.fillStyle = '#FFFFFF'; ctx.fillText(numero, 0, 0);
  ctx.restore();
  if (unita) { const wn = ctx.measureText(numero).width; ctx.font = font(38, 800, 'Sub'); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(8,8,12,0.8)'; ctx.strokeText(unita, x + 40 + wn, y - 6); ctx.fillStyle = '#FFFFFF'; ctx.fillText(unita, x + 40 + wn, y - 6); }
  ctx.restore();
}

// ------------------------------------------------------------------ il nome sopra la testa (x, y = il punto sopra la testa, in pixel)
export function nome(ctx, x, y, testo, k, { colore = '#FFFFFF', testoCol = '#141318', dim = 34 } = {}) {
  if (k <= 0) return;
  const s = E.outBack ? E.outBack(clamp(k)) : clamp(k);
  ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.translate(x, y - 14); ctx.scale(s, s);
  ctx.font = font(dim, 900, 'Sub'); const w = ctx.measureText(testo).width + dim * 1.0, h = dim * 1.55;
  ctx.fillStyle = colore; ctx.strokeStyle = '#111014'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, h * 0.5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(0, 16); ctx.lineTo(11, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(-12, -6, 24, 6);
  ctx.fillStyle = testoCol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(testo, 0, -h / 2 + 2);
  ctx.restore();
}

// ------------------------------------------------------------------ il titolo: «E se fossi nato come» / «GUÈ PEQUENO?»
export function titolo(ctx, t, t0, t1) {
  const k = sm(t0, t0 + 0.5, t) * (1 - sm(t1 - 0.45, t1, t)); if (k <= 0) return;
  const s = 1.1 - 0.1 * E.outCubic(sm(t0, t0 + 0.8, t));
  ctx.save(); ctx.globalAlpha = k;
  const g = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.2, W, H * 0.42);
  ctx.translate(W / 2, H * 0.4); ctx.scale(s, s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = font(64, 900, 'Sub'); ctx.lineWidth = 14; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText('E SE FOSSI NATO COME', 0, -88); ctx.fillStyle = GIALLO; ctx.fillText('E SE FOSSI NATO COME', 0, -88);
  ctx.font = font(170, 900, 'Sub'); ctx.lineWidth = 28; ctx.strokeText('GUÈ PEQUENO?', 0, 40);
  ctx.shadowColor = 'rgba(255,210,63,0.55)'; ctx.shadowBlur = 36; ctx.fillStyle = '#FFFFFF'; ctx.fillText('GUÈ PEQUENO?', 0, 40);
  ctx.restore();
}

// ------------------------------------------------------------------ il cerchio sull'occhio (si disegna girando, poi pulsa piano)
export function anello(ctx, x, y, r, k, t) {
  if (k <= 0) return;
  const a = clamp(k * 1.6), rr = r * (1 + 0.05 * Math.sin(t * 6));
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8,8,12,0.7)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a); ctx.stroke();
  ctx.strokeStyle = GIALLO; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a); ctx.stroke();
  ctx.restore();
}
// la freccia gialla che indica qualcosa (da (x0,y0) verso (x1,y1))
export function freccia(ctx, x0, y0, x1, y1, k) {
  if (k <= 0) return;
  const xe = lerp(x0, x1, E.outCubic(clamp(k))), ye = lerp(y0, y1, E.outCubic(clamp(k))), ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [col, lw] of [['rgba(8,8,12,0.75)', 16], [GIALLO, 9]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xe, ye); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(xe - 30 * Math.cos(ang - 0.5), ye - 30 * Math.sin(ang - 0.5)); ctx.lineTo(xe, ye); ctx.lineTo(xe - 30 * Math.cos(ang + 0.5), ye - 30 * Math.sin(ang + 0.5)); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ fumetti e scritte sopra la scena
export function fumetto(ctx, x, y, testo, k, { colore = '#FFFFFF', testoCol = '#141318', dim = 50, coda = -1, pensiero = false } = {}) {
  if (k <= 0) return;
  const s = E.outBack ? E.outBack(clamp(k)) : clamp(k);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.font = font(dim, 900, 'Sub');
  const w = ctx.measureText(testo).width + dim * 0.9, h = dim * 1.45;
  ctx.fillStyle = colore; ctx.strokeStyle = '#111014'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.45); ctx.fill(); ctx.stroke();
  if (pensiero) { for (const [dx, dy, r] of [[coda * w * 0.2, h / 2 + 16, 11], [coda * w * 0.28, h / 2 + 38, 7]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill(); ctx.stroke(); } }
  else {
    ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 14, h / 2 - 3); ctx.lineTo(coda * w * 0.28, h / 2 + 26); ctx.lineTo(coda * w * 0.15 + 14, h / 2 - 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 14, h / 2); ctx.lineTo(coda * w * 0.28, h / 2 + 26); ctx.lineTo(coda * w * 0.15 + 14, h / 2); ctx.stroke();
  }
  ctx.fillStyle = testoCol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(testo, 0, 3);
  ctx.restore();
}
export function scritta(ctx, testo, x, y, k, { dim = 90, colore = '#FFFFFF', bordo = '#0B0B0E', glow = null, ruota = 0 } = {}) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate(x, y); ctx.rotate(ruota); const s = 0.8 + 0.2 * E.outCubic(clamp(k)); ctx.scale(s, s);
  ctx.font = font(dim, 900, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = dim * 0.2; ctx.strokeStyle = bordo; ctx.strokeText(testo, 0, 0);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 30; }
  ctx.fillStyle = colore; ctx.fillText(testo, 0, 0); ctx.restore();
}
// la parola che si trasforma: «GUERCIO» -> «GUÈ» (le lettere in più cadono via)
export function guercio(ctx, t, t0, x, y) {
  const k = clamp((t - t0) / 1.2); if (t < t0 - 0.4) return;
  const a = sm(t0 - 0.4, t0, t);
  ctx.save(); ctx.globalAlpha = a; ctx.font = font(150, 900, 'Sub'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const lett = ['G', 'U', 'E', 'R', 'C', 'I', 'O'], tiene = [true, true, true, false, false, false, false];
  const larg = lett.map((l) => ctx.measureText(l).width); const tot = larg.reduce((s, v) => s + v, 0), tot3 = larg[0] + larg[1] + larg[2];
  let xx = x - lerp(tot, tot3, E.inOutCubic(clamp((k - 0.45) / 0.4))) / 2;
  lett.forEach((l, i) => {
    let dy = 0, al = 1, testo = l;
    if (!tiene[i]) { const kk = clamp((k - i * 0.04) / 0.5); dy = 260 * kk * kk; al = 1 - kk; }
    if (i === 2 && k > 0.75) testo = 'È';
    ctx.save(); ctx.globalAlpha = a * al; ctx.lineWidth = 26; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText(testo, xx, y + dy); ctx.fillStyle = tiene[i] ? '#FFFFFF' : '#FF8A6A'; ctx.fillText(testo, xx, y + dy); ctx.restore();
    xx += tiene[i] ? larg[i] : larg[i] * (1 - E.inOutCubic(clamp((k - 0.45) / 0.4)));
  });
  ctx.restore();
}

// ------------------------------------------------------------------ like e iscriviti (a metà video): il pollice, il bottone rosso, la manina che clicca
function pollice(ctx, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = '#111014'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(-62, -8, 30, 78, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(4, -46); ctx.quadraticCurveTo(10, -76, 28, -70); ctx.quadraticCurveTo(42, -62, 30, -22); ctx.lineTo(56, -22);
  ctx.quadraticCurveTo(76, -20, 72, 0); ctx.quadraticCurveTo(80, 12, 70, 22); ctx.quadraticCurveTo(78, 36, 64, 46); ctx.quadraticCurveTo(70, 62, 52, 70); ctx.lineTo(-26, 70); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
export function iscriviti(ctx, t, tLike, tIscr, t1, { x = W / 2, y = H * 0.56 } = {}) {
  const a = sm(tLike - 0.6, tLike - 0.2, t) * (1 - sm(t1 - 0.4, t1, t)); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const cx = x, cy = y;
  ctx.fillStyle = 'rgba(10,10,14,0.55)'; ctx.beginPath(); ctx.roundRect(cx - 420, cy - 120, 840, 240, 60); ctx.fill();
  // il pollice: si accende e salta su «like»
  const kl = clamp((t - tLike) / 0.35), salto = Math.sin(Math.PI * kl) * 26;
  pollice(ctx, cx - 250, cy - 10 - salto, 1.0 + 0.15 * Math.sin(Math.PI * kl), t > tLike ? '#3EA6FF' : '#FFFFFF');
  // il bottone: rosso «ISCRIVITI», poi grigio «ISCRITTO» con la campanella
  const fatto = t > tIscr + 0.12, premi = Math.sin(Math.PI * clamp((t - tIscr) / 0.24));
  ctx.save(); ctx.translate(cx + 110, cy); ctx.scale(1 - 0.06 * premi, 1 - 0.06 * premi);
  ctx.fillStyle = fatto ? '#5A5A62' : '#E62117'; ctx.strokeStyle = '#111014'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-210, -62, 420, 124, 26); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.font = font(58, 900, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(fatto ? 'ISCRITTO' : 'ISCRIVITI', fatto ? -24 : 0, 3);
  if (fatto) { ctx.save(); ctx.translate(150, 0); ctx.rotate(0.3 * Math.sin((t - tIscr) * 14) * Math.exp(-(t - tIscr) * 2)); ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(-20, 16); ctx.quadraticCurveTo(-20, -26, 0, -28); ctx.quadraticCurveTo(20, -26, 20, 16); ctx.lineTo(26, 22); ctx.lineTo(-26, 22); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 28, 7, 0, 7); ctx.fill(); ctx.restore(); }
  ctx.restore();
  // la manina che arriva e clicca
  const km = sm(tIscr - 0.7, tIscr - 0.05, t), xm = lerp(cx + 520, cx + 150, km), ym = lerp(cy + 260, cy + 34, km) + 8 * premi;
  ctx.save(); ctx.translate(xm, ym); ctx.rotate(-0.35); ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111014'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(-11, -40, 22, 62, 11); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-34, 0, 74, 70, 22); ctx.fill(); ctx.stroke(); ctx.fillRect(-8, -2, 16, 12);
  ctx.restore();
  ctx.restore();
}
// la fine: il fumetto dei commenti che scrive
export function commenti(ctx, t, t0) {
  const k = sm(t0, t0 + 0.5, t); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.translate(W / 2, H * 0.42); const s = E.outBack ? E.outBack(clamp((t - t0) / 0.5)) : k; ctx.scale(s * 0.85, s * 0.85);
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111014'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.roundRect(-190, -120, 380, 220, 60); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-60, 98); ctx.lineTo(-110, 170); ctx.lineTo(10, 98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-58, 90, 64, 14);
  ctx.fillStyle = '#16141C'; for (let i = 0; i < 3; i++) { const b = 0.5 + 0.5 * Math.sin(t * 7 - i * 0.9); ctx.globalAlpha = k * (0.35 + 0.65 * b); ctx.beginPath(); ctx.arc((i - 1) * 90, -10, 26, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ le tele delle cose nella scena
// il disco: copertina inventata, col solo titolo (niente copertine vere)
export function disco(c, w, h, titolo, { sopra = '', colori = ['#1E2A3A', '#3A5A7A'], testo = '#FFFFFF', seme = 1 } = {}) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, colori[0]); g.addColorStop(1, colori[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.18; for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#FFFFFF' : '#000000'; c.beginPath(); c.arc(rg(i + seme) * w, rg(i * 3 + seme) * h, 20 + rg(i * 7 + seme) * w * 0.35, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h * 0.68, w, h * 0.32);
  c.fillStyle = testo; c.textAlign = 'center'; c.textBaseline = 'middle';
  // il titolo può andare su due righe ('\n'); «?» = il disco che non c'è ancora: un punto di domanda grande in mezzo
  const righe = String(titolo).split('\n'), due = righe.length > 1;
  if (titolo === '?') { c.save(); c.font = font(h * 0.5, 900, 'Sub'); c.shadowColor = 'rgba(255,210,63,0.6)'; c.shadowBlur = h * 0.06; c.fillStyle = GIALLO; c.fillText('?', w / 2, h * 0.36); c.restore(); }
  if (sopra) { let ds = h * 0.07; c.font = font(ds, 800, 'Sub'); while (c.measureText(sopra).width > w * 0.9 && ds > 8) { ds -= 1; c.font = font(ds, 800, 'Sub'); } c.fillText(sopra, w / 2, titolo === '?' ? h * 0.84 : due ? h * 0.735 : h * 0.76); }
  if (titolo !== '?') {
    let dim = due ? h * 0.09 : h * 0.13; c.font = font(dim, 900, 'Sub'); while (Math.max(...righe.map((r) => c.measureText(r).width)) > w * 0.88 && dim > 10) { dim -= 2; c.font = font(dim, 900, 'Sub'); }
    if (due) righe.forEach((r, i) => c.fillText(r, w / 2, h * 0.835 + i * dim * 1.05)); else c.fillText(titolo, w / 2, sopra ? h * 0.87 : h * 0.84);
  }
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = w * 0.02; c.strokeRect(0, 0, w, h);
}
export function biglietto(c, w, h) {
  c.fillStyle = '#F4EEDC'; c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, w * 0.75, 0); g.addColorStop(0, '#1C1A22'); g.addColorStop(1, '#3A2A1A'); c.fillStyle = g; c.fillRect(0, 0, w * 0.75, h);
  c.fillStyle = GIALLO; c.fillRect(0, h * 0.08, w * 0.75, h * 0.03); c.fillRect(0, h * 0.89, w * 0.75, h * 0.03);
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF';
  c.font = font(h * 0.11, 800, 'Sub'); c.fillText('GUÈ', w * 0.05, h * 0.25);
  c.font = font(h * 0.17, 900, 'Sub'); c.fillStyle = GIALLO; c.fillText('IL GUERCIO', w * 0.05, h * 0.47);
  c.font = font(h * 0.12, 900, 'Sub'); c.fillStyle = '#FFFFFF'; c.fillText('NEI PALASPORT', w * 0.05, h * 0.64);
  c.font = font(h * 0.07, 700, 'Sub'); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText('TOUR · INGRESSO 1', w * 0.05, h * 0.8);
  c.strokeStyle = 'rgba(40,30,20,0.6)'; c.setLineDash([10, 10]); c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.75, 0); c.lineTo(w * 0.75, h); c.stroke(); c.setLineDash([]);
  c.save(); c.translate(w * 0.875, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#2A2420'; c.textAlign = 'center'; c.font = font(h * 0.09, 900, 'Sub'); c.fillText('POSTO 13', 0, -h * 0.02);
  c.font = font(h * 0.06, 700, 'Sub'); c.fillText('SETTORE A', 0, h * 0.07); c.restore();
}
// una scritta fatta con la bomboletta su un muro (trasparente intorno: si appoggia sul muro)
export function spray(c, w, h, testo, { colore = '#E8463C', bordo = '#141218', k = 1, seme = 2 } = {}) {
  c.clearRect(0, 0, w, h); if (k <= 0) return;
  c.save(); c.beginPath(); c.rect(0, 0, w * k, h); c.clip();
  c.translate(w / 2, h / 2); c.rotate(-0.06); c.textAlign = 'center'; c.textBaseline = 'middle';
  let dim = h * 0.62; c.font = font(dim, 900, 'Sub'); while (c.measureText(testo).width > w * 0.9) { dim -= 4; c.font = font(dim, 900, 'Sub'); }
  c.lineJoin = 'round'; c.lineWidth = dim * 0.16; c.strokeStyle = bordo; c.strokeText(testo, 0, 0);
  c.fillStyle = colore; c.fillText(testo, 0, 0);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.font = font(dim, 900, 'Sub'); c.save(); c.beginPath(); c.rect(-w / 2, -dim * 0.5, w, dim * 0.22); c.clip(); c.fillText(testo, 0, 0); c.restore();
  for (let i = 0; i < 14; i++) { const x = (rg(i + seme) - 0.5) * w * 0.8, y = dim * 0.3; c.fillStyle = colore; c.fillRect(x, y, 4, 20 + 40 * rg(i * 3 + seme)); }   // le colature
  c.restore();
}
// i cartelli: il cartellino della culla, la busta dell'affitto, il contratto, la lavagna, i poster
export function cartellino(c, w, h, righe, { fondo = '#F6F0E2', bordo = '#7AA8D8', testo = '#1E2A3A' } = {}) {
  c.fillStyle = fondo; c.fillRect(0, 0, w, h); c.strokeStyle = bordo; c.lineWidth = h * 0.07; c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  c.fillStyle = testo; c.textAlign = 'center'; c.textBaseline = 'middle';
  righe.forEach((r, i) => { c.font = font(h * (i ? 0.16 : 0.26), i ? 700 : 900, 'Sub'); c.fillText(r, w / 2, h * (righe.length === 1 ? 0.5 : 0.36 + i * 0.3)); });
}
export function contratto(c, w, h, titolo = 'CONTRATTO') {
  c.fillStyle = '#F4F1EA'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#20222A'; c.font = font(h * 0.07, 900, 'Sub'); c.textAlign = 'center'; c.fillText(titolo, w / 2, h * 0.12);
  c.fillStyle = 'rgba(32,34,42,0.5)'; for (let i = 0; i < 12; i++) c.fillRect(w * 0.1, h * (0.2 + i * 0.05), w * (0.8 - 0.25 * rg(i)), h * 0.012);
  c.strokeStyle = '#20222A'; c.lineWidth = 2; c.beginPath(); c.moveTo(w * 0.1, h * 0.9); c.lineTo(w * 0.42, h * 0.9); c.moveTo(w * 0.58, h * 0.9); c.lineTo(w * 0.9, h * 0.9); c.stroke();
}
export function lavagna(c, w, h) {
  c.fillStyle = '#23372C'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.12; for (let i = 0; i < 40; i++) { c.fillStyle = '#FFFFFF'; c.fillRect(rg(i) * w, rg(i + 3) * h, 60 * rg(i + 5), 2); } c.globalAlpha = 1;
  c.fillStyle = 'rgba(240,240,230,0.85)'; c.font = font(h * 0.09, 700, 'Sub'); c.textAlign = 'left';
  c.fillText('ITALIANO', w * 0.06, h * 0.16); c.fillRect(w * 0.06, h * 0.19, w * 0.22, 3);
  c.font = font(h * 0.065, 500, 'Sub');
  ['la poesia è ritmo', 'rima baciata: AABB', 'rima alternata: ABAB', 'metrica e strofe'].forEach((r, i) => c.fillText(r, w * 0.08, h * (0.32 + i * 0.13)));
  c.fillText('compiti: pag. 112', w * 0.6, h * 0.86);
}
export function poster(c, w, h, testo, { colori = ['#C8342A', '#1E1C24'], seme = 1 } = {}) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, colori[0]); g.addColorStop(1, colori[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.25; for (let i = 0; i < 8; i++) { c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(rg(i + seme) * w, rg(i * 2 + seme) * h * 0.7, 10 + rg(i * 5 + seme) * w * 0.3, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; let dim = h * 0.14; c.font = font(dim, 900, 'Sub'); while (c.measureText(testo).width > w * 0.9) { dim -= 2; c.font = font(dim, 900, 'Sub'); }
  c.fillText(testo, w / 2, h * 0.82); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = w * 0.02; c.strokeRect(w * 0.04, w * 0.04, w - w * 0.08, h - w * 0.08);
}
export function busta(c, w, h, testo = 'AFFITTO') {
  c.fillStyle = '#EDE2C8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,60,30,0.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.55); c.lineTo(w, 0); c.stroke();
  c.fillStyle = '#B8241C'; c.font = font(h * 0.2, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(w / 2, h * 0.72); c.rotate(-0.08); c.fillText(testo, 0, 0); c.restore();
}
// il dipinto della favela al tramonto (lo schermo della TV vecchia)
export function favela(c, w, h, k = 0) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#E8853A'); g.addColorStop(0.45, '#F2B861'); g.addColorStop(1, '#8A4A2A'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {                                       // le casette colorate una sull'altra, sulla collina
    const x = rg(i) * w, base = h * (0.95 - 0.5 * Math.sin(Math.PI * x / w) * (0.6 + 0.4 * rg(i + 4))), bw = 18 + 26 * rg(i + 2), bh = 14 + 20 * rg(i + 3);
    c.fillStyle = ['#C8563A', '#E8C86A', '#6A9AB8', '#B87A5A', '#D8D0C0', '#8AA86A'][i % 6]; c.fillRect(x, base - bh, bw, bh);
    c.fillStyle = 'rgba(30,20,20,0.6)'; c.fillRect(x + bw * 0.3, base - bh * 0.7, bw * 0.22, bh * 0.3);
  }
  c.fillStyle = 'rgba(40,20,10,0.35)'; c.fillRect(0, h * 0.9, w, h * 0.1);
  c.fillStyle = 'rgba(255,240,200,0.12)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);   // le righe dello schermo
}
// le storie (riquadri verticali col cerchio della foto e le righe di testo: niente loghi)
export function storia(c, w, h, { colore = '#C8342A', seme = 1, faccia = '#E9BE97' } = {}) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, colore); g.addColorStop(1, '#16141C'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, w * 0.08); c.fill();
  for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(255,255,255,${i < 2 ? 0.9 : 0.35})`; c.fillRect(w * (0.04 + i * 0.155), h * 0.03, w * 0.14, h * 0.01); }
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(w * 0.16, h * 0.1, w * 0.09, 0, 7); c.fill(); c.fillStyle = faccia; c.beginPath(); c.arc(w * 0.16, h * 0.1, w * 0.075, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i < 4; i++) c.fillRect(w * 0.12, h * (0.45 + i * 0.07), w * (0.76 - 0.3 * rg(i + seme)), h * 0.035);
  c.font = font(w * 0.22, 900, 'Sub'); c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; c.fillText('!!', w / 2, h * 0.34);
}
export function discoOro(c, w, h, titolo, sotto = 'DISCO D\'ORO') {
  c.fillStyle = '#141216'; c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h * 0.42, 4, w / 2, h * 0.42, w * 0.36); g.addColorStop(0, '#FFF2B0'); g.addColorStop(0.4, '#E8B840'); g.addColorStop(1, '#8A6418');
  c.fillStyle = g; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.34, 0, 7); c.fill(); c.strokeStyle = 'rgba(90,60,10,0.5)'; c.lineWidth = 1.5;
  for (let r = w * 0.12; r < w * 0.33; r += 5) { c.beginPath(); c.arc(w / 2, h * 0.42, r, 0, 7); c.stroke(); }
  c.fillStyle = '#F4F0E4'; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.08, 0, 7); c.fill();
  c.fillStyle = '#E8D8A8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(h * 0.06, 900, 'Sub'); c.fillText(titolo, w / 2, h * 0.84); c.font = font(h * 0.045, 700, 'Sub'); c.fillText(sotto, w / 2, h * 0.92);
}
// la copertina del video (16:9): a sinistra «ANNO 1» col bambino, a destra Guè da famoso (il film disegna le due metà)
export function copertina(ctx) {
  ctx.save(); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(W / 2 - 5, 0, 10, H);
  ctx.textAlign = 'center';
  ctx.font = font(120, 900, 'Sub'); ctx.lineWidth = 24; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText('ANNO 1', W * 0.25, H * 0.15); ctx.fillStyle = '#FFFFFF'; ctx.fillText('ANNO 1', W * 0.25, H * 0.15);
  ctx.strokeText('OGGI', W * 0.75, H * 0.15); ctx.fillStyle = GIALLO; ctx.fillText('OGGI', W * 0.75, H * 0.15);
  ctx.restore();
}

// ------------------------------------------------------------------ il disco che salta fuori sopra la scena (copertina inventata col solo titolo, nella custodia)
const COPERTINE = new Map();
function copertinaTela(titolo, o) {
  const k = titolo + JSON.stringify(o); if (COPERTINE.has(k)) return COPERTINE.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; disco(cv.getContext('2d'), 512, 512, titolo, o); COPERTINE.set(k, cv); return cv;
}
// x, y = centro; s = lato in pixel; t0..t1 = quando c'è (salta dentro con un rimbalzo, poi ondeggia piano, poi esce)
export function cdPop(ctx, t, t0, t1, titolo, { sopra = '', colori = ['#1E2A3A', '#3A5A7A'], testo = '#FFFFFF', seme = 1, x = W * 0.7, y = H * 0.44, s = 400, ruota = -0.07 } = {}) {
  const a = clamp((t - t0) / 0.5), b = 1 - sm(t1 - 0.35, t1, t); if (a <= 0 || b <= 0) return;
  const k = E.outBack(a) * (0.7 + 0.3 * b), cv = copertinaTela(titolo, { sopra, colori, testo, seme });
  ctx.save(); ctx.globalAlpha = clamp(a * 2.5) * b; ctx.translate(x, y + 7 * Math.sin(t * 1.7)); ctx.rotate(ruota + 0.025 * Math.sin(t * 1.2)); ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 46; ctx.shadowOffsetY = 20; ctx.fillStyle = '#0E0E12'; ctx.fillRect(-s / 2 - 14, -s / 2 - 8, s + 22, s + 16);
  ctx.shadowColor = 'transparent'; ctx.drawImage(cv, -s / 2, -s / 2, s, s);
  // la custodia di plastica: la cerniera a sinistra e il riflesso in diagonale
  ctx.fillStyle = 'rgba(20,20,26,0.92)'; ctx.fillRect(-s / 2 - 14, -s / 2 - 8, 14, s + 16);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 6; i++) ctx.fillRect(-s / 2 - 11, -s / 2 + i * s / 6, 8, s / 12);
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.35, 'rgba(255,255,255,0.04)'); g.addColorStop(0.36, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = g; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 8; ctx.strokeRect(-s / 2 - 14, -s / 2 - 8, s + 22, s + 16);
  ctx.restore();
}
// il biglietto del tour che arriva sopra la scena (come i dischi: salta dentro, ondeggia, esce)
let BIGL = null;
export function bigliettoPop(ctx, t, t0, t1, { x = W / 2, y = H * 0.45, s = 1, ruota = -0.06 } = {}) {
  const a = clamp((t - t0) / 0.5), b = 1 - sm(t1 - 0.35, t1, t); if (a <= 0 || b <= 0) return;
  if (!BIGL) { BIGL = document.createElement('canvas'); BIGL.width = 1024; BIGL.height = 420; biglietto(BIGL.getContext('2d'), 1024, 420); }
  const k = E.outBack(a) * (0.75 + 0.25 * b), w = 860, h = 353;
  ctx.save(); ctx.globalAlpha = clamp(a * 2.5) * b; ctx.translate(x, y + 6 * Math.sin(t * 1.6)); ctx.rotate(ruota + 0.02 * Math.sin(t * 1.1)); ctx.scale(k * s, k * s);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.drawImage(BIGL, -w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 7; ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}
// il bollino sul disco (la posizione in classifica: «5°», «1°»): un cerchio giallo che arriva ruotando
export function bollino(ctx, t, t0, t1, testo, x, y, { r = 96, colore = GIALLO, sotto = '' } = {}) {
  const a = clamp((t - t0) / 0.45), b = 1 - sm(t1 - 0.3, t1, t); if (a <= 0 || b <= 0) return;
  const k = E.outBack(a);
  ctx.save(); ctx.globalAlpha = clamp(a * 3) * b; ctx.translate(x, y); ctx.rotate(-0.35 * (1 - a) + 0.12); ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = colore; ctx.beginPath();
  for (let i = 0; i < 32; i++) { const ang = (i / 32) * Math.PI * 2, rr = i % 2 ? r * 0.9 : r; ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); } ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = '#141318'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(r * (sotto ? 0.78 : 0.95), 900, 'Sub'); ctx.fillText(testo, 0, sotto ? -r * 0.12 : r * 0.04);
  if (sotto) { let fs = r * 0.24; ctx.font = font(fs, 800, 'Sub'); const lw = ctx.measureText(sotto).width; if (lw > r * 1.3) { fs *= (r * 1.3) / lw; ctx.font = font(fs, 800, 'Sub'); } ctx.fillText(sotto, 0, r * 0.5); }   // la scritta piccola resta dentro il bollino
  ctx.restore();
}
// la busta dell'affitto (o un foglio) che arriva sopra la scena
export function bustaPop(ctx, t, t0, t1, testo, { x = W * 0.68, y = H * 0.42, s = 1 } = {}) {
  const a = clamp((t - t0) / 0.45), b = 1 - sm(t1 - 0.3, t1, t); if (a <= 0 || b <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a * 3) * b; ctx.translate(x, y + 6 * Math.sin(t * 2)); ctx.rotate(0.08); ctx.scale(E.outBack(a) * s, E.outBack(a) * s);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14; ctx.fillStyle = '#F2EBDA'; ctx.fillRect(-220, -140, 440, 280); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 7; ctx.strokeRect(-220, -140, 440, 280);
  ctx.strokeStyle = 'rgba(60,50,40,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-220, -140); ctx.lineTo(0, 20); ctx.lineTo(220, -140); ctx.stroke();
  ctx.fillStyle = '#C8342A'; ctx.fillRect(130, -110, 60, 70); ctx.fillStyle = '#141318'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(62, 900, 'Sub'); ctx.fillText(testo, 0, 80);
  ctx.restore();
}
