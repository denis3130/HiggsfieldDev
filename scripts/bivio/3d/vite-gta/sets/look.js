// look.js: l'aspetto del video su Tesla rifatto (2/12, «graficamente voglio di più»). Materiali veri al posto dei colori piatti:
// legno, mattoni, intonaco, carta da parati, marmo, stoffa, lana, pelle, metallo, rame, pietra, erba, terra, tegole, carta.
// Ogni texture è disegnata sulla tela (colore + rilievo) e si stende da sola su qualunque forma (proiezione sui tre assi, «triplanare»),
// così anche i modelli fatti come superficie sola, che non hanno coordinate di texture, prendono la venatura o la trama giusta.
// In più: la polvere che galleggia nella luce, i raggi di luce dalle finestre, gli aloni delle lampade.
//
//   pbr('#7A5A3C', { tex: T.legno('#7A5A3C'), scala: 1.2, rough: 0.7, bump: 0.6 })   materiale con la texture
//   pbr('#C8C2B6')                                                                     materiale liscio (ombreggiatura morbida)
import * as THREE from 'three';

const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------------ tele e rumore ripetibile (le texture si ripetono senza cuciture)
function tela(w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); fn(c, w, h); return cv; }
function texDa(cv, srgb) {
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// rumore a valori su griglia periodica (n celle per lato), sommato su più ottave: 0..1
function rumore(w, h, n, ottave = 4, seme = 1, sx = 1, sy = 1) {
  const out = new Float32Array(w * h); let amp = 1, tot = 0;
  for (let o = 0; o < ottave; o++) {
    const nx = Math.max(1, Math.round(n * sx * 2 ** o)), ny = Math.max(1, Math.round(n * sy * 2 ** o)), G = new Float32Array(nx * ny);
    for (let i = 0; i < G.length; i++) G[i] = rg(i * 1.7 + seme * 31.3 + o * 101.9);
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * ny, y0 = Math.floor(fy), ty = fy - y0, sy2 = ty * ty * (3 - 2 * ty), r0 = (y0 % ny) * nx, r1 = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * nx, x0 = Math.floor(fx), tx = fx - x0, sx2 = tx * tx * (3 - 2 * tx), c0 = x0 % nx, c1 = (x0 + 1) % nx;
        const a = G[r0 + c0] + (G[r0 + c1] - G[r0 + c0]) * sx2, b = G[r1 + c0] + (G[r1 + c1] - G[r1 + c0]) * sx2;
        out[y * w + x] += (a + (b - a) * sy2) * amp;
      }
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
// mette un campo 0..1 sulla tela come chiaroscuro (sopra il colore già disegnato): forza in ±
function chiaroscuro(c, w, h, campo, forza, scuro = [0, 0, 0], chiaro = [255, 255, 255]) {
  const im = c.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < w * h; i++) {
    const k = (campo[i] - 0.5) * 2 * forza, col = k < 0 ? scuro : chiaro, a = Math.abs(k);
    d[i * 4] += (col[0] - d[i * 4]) * a; d[i * 4 + 1] += (col[1] - d[i * 4 + 1]) * a; d[i * 4 + 2] += (col[2] - d[i * 4 + 2]) * a;
  }
  c.putImageData(im, 0, 0);
}
function grigio(c, w, h, campo, lo = 0, hi = 255) {
  const im = c.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < w * h; i++) { const v = lo + (hi - lo) * campo[i]; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
}
// disegna una forma anche dall'altra parte dei bordi (texture senza cuciture)
function avvolto(w, h, fn) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(dx, dy); }
const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const varia = (c, k) => c.map((v) => clamp(v * (1 + k), 0, 255));

// ------------------------------------------------------------------ le texture: { map, bump } (+ rough: quanto è opaca, 0..1)
const CACHE = new Map();
function ricetta(chiave, fn) { if (!CACHE.has(chiave)) CACHE.set(chiave, fn()); return CACHE.get(chiave); }

export const T = {
  // assi di legno (pavimenti, moli, pareti di legno): le assi corrono lungo x della texture
  legno: (col = '#6B4A30', { assi = 6, giunti = true } = {}) => ricetta('legno' + col + assi + giunti, () => {
    const S = 1024, base = hex(col), ah = S / assi, grana = rumore(S, S, 3, 4, 7, 0.25, 6);
    const giu = []; for (let i = 0; i < assi; i++) giu.push(giunti ? [rg(i + 3) * S, rg(i + 11) * S] : []);
    const map = tela(S, S, (c) => {
      for (let i = 0; i < assi; i++) { c.fillStyle = rgba(varia(base, (rg(i * 5) - 0.5) * 0.28)); c.fillRect(0, i * ah, S, ah); }
      chiaroscuro(c, S, S, grana, 0.32, [30, 18, 10], [255, 230, 190]);
      for (let i = 0; i < 1400; i++) { const y = rg(i) * S, x = rg(i + 7) * S, l = 60 + rg(i + 9) * 400; c.strokeStyle = rgba(varia(base, -0.45), 0.10 + 0.12 * rg(i + 2)); c.lineWidth = 0.8 + rg(i + 4) * 1.6;
        avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(x + dx, y + dy); c.bezierCurveTo(x + dx + l * 0.3, y + dy + (rg(i + 5) - 0.5) * 6, x + dx + l * 0.7, y + dy + (rg(i + 6) - 0.5) * 6, x + dx + l, y + dy); c.stroke(); }); }
      for (let k = 0; k < 7; k++) { const x = rg(k * 13) * S, y = (Math.floor(rg(k * 17) * assi) + 0.5) * ah; for (let r = 4; r < 30; r += 4) { c.strokeStyle = rgba(varia(base, -0.5), 0.35); c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, r * 2.4, r * 0.7, 0, 0, 7); c.stroke(); } c.fillStyle = rgba(varia(base, -0.6), 0.8); c.beginPath(); c.ellipse(x, y, 7, 3, 0, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(10,6,3,0.75)'; for (let i = 0; i <= assi; i++) c.fillRect(0, i * ah - 2, S, 4);
      for (let i = 0; i < assi; i++) for (const x of giu[i]) c.fillRect(x - 2, i * ah, 4, ah);
    });
    const bump = tela(S, S, (c) => {
      grigio(c, S, S, grana, 150, 215);
      c.fillStyle = '#000'; for (let i = 0; i <= assi; i++) c.fillRect(0, i * ah - 3, S, 6);
      for (let i = 0; i < assi; i++) for (const x of giu[i]) c.fillRect(x - 3, i * ah, 6, ah);
    });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.72 };
  }),
  // legno dei mobili (senza giunti, venatura fine)
  mobile: (col = '#5A3A22') => T.legno(col, { assi: 3, giunti: false }),
  mattoni: (col = '#7A4232', { file = 10, malta = '#9A8E80' } = {}) => ricetta('mattoni' + col + file, () => {
    const S = 1024, base = hex(col), fh = S / file, bw = fh * 2.1, n = rumore(S, S, 24, 3, 3);
    const map = tela(S, S, (c) => {
      c.fillStyle = malta; c.fillRect(0, 0, S, S);
      for (let r = 0; r < file; r++) for (let k = -1; k < S / bw + 1; k++) {
        const x = k * bw + (r % 2) * bw / 2, y = r * fh, v = (rg(r * 31 + k * 7) - 0.5) * 0.35;
        c.fillStyle = rgba(varia(base, v)); avvolto(S, S, (dx, dy) => c.fillRect(x + 3 + dx, y + 3 + dy, bw - 6, fh - 6));
        if (rg(r * 3 + k) > 0.75) { c.fillStyle = 'rgba(20,10,8,0.18)'; avvolto(S, S, (dx, dy) => c.fillRect(x + 3 + dx, y + fh * 0.5 + dy, bw - 6, fh * 0.5 - 3)); }
      }
      chiaroscuro(c, S, S, n, 0.22, [25, 12, 8], [235, 200, 170]);
    });
    const bump = tela(S, S, (c) => {
      c.fillStyle = '#1A1A1A'; c.fillRect(0, 0, S, S);
      for (let r = 0; r < file; r++) for (let k = -1; k < S / bw + 1; k++) { const x = k * bw + (r % 2) * bw / 2, y = r * fh; c.fillStyle = `rgb(${200 + rg(r + k) * 40},${200 + rg(r + k) * 40},${200 + rg(r + k) * 40})`; avvolto(S, S, (dx, dy) => c.fillRect(x + 4 + dx, y + 4 + dy, bw - 8, fh - 8)); }
      c.globalAlpha = 0.25; c.globalCompositeOperation = 'multiply'; const t2 = tela(S, S, (c2) => grigio(c2, S, S, n)); c.drawImage(t2, 0, 0);
    });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.9 };
  }),
  intonaco: (col = '#CDBFA8') => ricetta('into' + col, () => {
    const S = 1024, base = hex(col), n = rumore(S, S, 6, 5, 9), n2 = rumore(S, S, 40, 2, 4);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.16, varia(base, -0.4), varia(base, 0.2));
      c.strokeStyle = rgba(varia(base, -0.45), 0.35); c.lineWidth = 1.2; for (let k = 0; k < 5; k++) { let x = rg(k * 7) * S, y = rg(k * 9) * S; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 18; i++) { x += (rg(k * 50 + i) - 0.5) * 40; y += 14 + rg(k * 70 + i) * 10; c.lineTo(x, y); } c.stroke(); } });
    const bump = tela(S, S, (c) => grigio(c, S, S, n2.map((v, i) => v * 0.6 + n[i] * 0.4), 90, 200));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.95 };
  }),
  // carta da parati: damasco (il motivo dell'albergo), righe o fiori
  parati: (base = '#5E6B52', disegno = '#7D8A6A', motivo = 'damasco') => ricetta('par' + base + disegno + motivo, () => {
    const S = 1024, b = hex(base), n = rumore(S, S, 8, 3, 21);
    const disegna = (c, col) => {
      c.fillStyle = col; c.strokeStyle = col;
      if (motivo === 'righe') { for (let i = 0; i < 8; i++) { c.fillRect(i * S / 8, 0, S / 26, S); c.fillRect(i * S / 8 + S / 18, 0, S / 90, S); } return; }
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
        const x = k * S / 4 + (r % 2) * S / 8, y = r * S / 4 + S / 8;
        avvolto(S, S, (dx, dy) => { c.save(); c.translate(x + dx, y + dy);
          if (motivo === 'fiori') { for (let p = 0; p < 6; p++) { c.rotate(Math.PI / 3); c.beginPath(); c.ellipse(18, 0, 18, 8, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); }
          else { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, -95); c.bezierCurveTo(40, -70, 55, -30, 22, -5); c.bezierCurveTo(55, 10, 60, 60, 0, 95); c.bezierCurveTo(20, 50, 18, 20, 4, 8); c.bezierCurveTo(16, -20, 14, -60, 0, -95); c.fill();
            c.beginPath(); c.ellipse(34, -48, 10, 22, -0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(36, 44, 9, 18, 0.5, 0, 7); c.fill(); c.restore(); }
            c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); }
          c.restore(); });
      }
    };
    const map = tela(S, S, (c) => { c.fillStyle = base; c.fillRect(0, 0, S, S); disegna(c, disegno); chiaroscuro(c, S, S, n, 0.12, varia(b, -0.5), varia(b, 0.3)); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, S, S); disegna(c, '#A8A8A8'); });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.85 };
  }),
  marmo: (col = '#E8E4DA', vena = '#9A948A') => ricetta('marmo' + col + vena, () => {
    const S = 1024, n = rumore(S, S, 4, 5, 13), b = hex(col);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.08, varia(b, -0.2), [255, 255, 255]);
      for (let k = 0; k < 16; k++) { let x = rg(k) * S, y = rg(k + 40) * S; const a0 = rg(k + 9) * 6.28; c.strokeStyle = rgba(hex(vena), 0.10 + 0.25 * rg(k + 3)); c.lineWidth = 0.8 + 2.5 * rg(k + 5);
        c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 60; i++) { const a = a0 + (rg(k * 100 + i) - 0.5) * 1.2; x += Math.cos(a) * 14; y += Math.sin(a) * 14; c.lineTo(((x % S) + S) % S === x ? x : x, y); } c.stroke(); } });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 120, 140));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.25 };
  }),
  // stoffa: trama fitta, righe sottili (gessato) o quadretti
  stoffa: (col = '#2A2C34', { righe = null, quadri = null } = {}) => ricetta('stoffa' + col + righe + quadri, () => {
    const S = 512, b = hex(col), n = rumore(S, S, 16, 3, 5);
    const trama = (c, a) => { for (let i = 0; i < S; i += 4) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, i, S, 1.4); c.fillRect(i + 2, 0, 1.4, S); } };
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.1, varia(b, -0.4), varia(b, 0.35)); trama(c, 0.10);
      if (righe) { c.fillStyle = righe; for (let i = 0; i < S; i += 32) c.fillRect(i, 0, 2, S); }
      if (quadri) { c.fillStyle = quadri; c.globalAlpha = 0.35; for (let i = 0; i < S; i += 64) { c.fillRect(i, 0, 18, S); c.fillRect(0, i, S, 18); } c.globalAlpha = 1; } });
    const bump = tela(S, S, (c) => { c.fillStyle = '#9A9A9A'; c.fillRect(0, 0, S, S); for (let i = 0; i < S; i += 4) { c.fillStyle = '#5A5A5A'; c.fillRect(0, i, S, 1.5); c.fillStyle = '#C8C8C8'; c.fillRect(i + 2, 0, 1.5, S); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.95 };
  }),
  lana: (col = '#3A3A40') => ricetta('lana' + col, () => {
    const S = 512, b = hex(col), n = rumore(S, S, 64, 2, 8), n2 = rumore(S, S, 8, 3, 2);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n.map((v, i) => v * 0.6 + n2[i] * 0.4), 0.18, varia(b, -0.5), varia(b, 0.4)); });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 60, 200));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 1.0 };
  }),
  pelle: (col = '#3A2218') => ricetta('pelle' + col, () => {
    const S = 512, b = hex(col), n = rumore(S, S, 48, 3, 6);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.25, varia(b, -0.5), varia(b, 0.5)); });
    const bump = tela(S, S, (c) => grigio(c, S, S, n.map((v) => Math.abs(v - 0.5) * 2), 80, 220));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.55 };
  }),
  // --- le stoffe dei vestiti nuovi del video su Guè (4/12, «migliora i vestiti»): grigio chiaro neutro, il colore lo dà il materiale
  // il jeans: la diagonale della saia, i fili più chiari e le zone scolorite
  jeans: () => ricetta('jeans', () => {
    const S = 512, n = rumore(S, S, 5, 4, 41), fili = rumore(S, S, 64, 2, 43, 0.25, 4);
    const map = tela(S, S, (c) => {
      c.fillStyle = '#C8C8C8'; c.fillRect(0, 0, S, S);
      for (let k = -S; k < S * 2; k += 4) { c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1.6; avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(k + dx, dy); c.lineTo(k + S + dx, S + dy); c.stroke(); }); }
      chiaroscuro(c, S, S, fili, 0.16, [70, 70, 76], [255, 255, 255]);
      chiaroscuro(c, S, S, n, 0.22, [96, 96, 104], [255, 255, 255]);
    });
    const bump = tela(S, S, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, S, S);
      for (let k = -S; k < S * 2; k += 4) { c.strokeStyle = '#C0C0C0'; c.lineWidth = 1.8; avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(k + dx, dy); c.lineTo(k + S + dx, S + dy); c.stroke(); }); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.9 };
  }),
  // la maglia di cotone e la felpa: i punti della maglia a colonne (piccole V)
  maglia: () => ricetta('maglia', () => {
    const S = 512, n = rumore(S, S, 8, 3, 47);
    const map = tela(S, S, (c) => { c.fillStyle = '#D6D6D6'; c.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 6) for (let y = 0; y < S; y += 6) { c.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * rg(x * 7 + y)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y + 5); c.lineTo(x + 6, y); c.lineTo(x + 3, y + 2.5); c.fill(); }
      chiaroscuro(c, S, S, n, 0.08, [90, 90, 90], [255, 255, 255]); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#909090'; c.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 6) for (let y = 0; y < S; y += 6) { c.fillStyle = '#D0D0D0'; c.beginPath(); c.ellipse(x + 1.6, y + 3, 1.3, 2.6, 0.35, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 4.4, y + 3, 1.3, 2.6, -0.35, 0, 7); c.fill(); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.95 };
  }),
  // il nylon dei bomber, dei piumini e delle tute: liscio, appena lucido, la griglia sottile del ripstop
  nylon: () => ricetta('nylon', () => {
    const S = 512, n = rumore(S, S, 6, 3, 53);
    const map = tela(S, S, (c) => { c.fillStyle = '#D2D2D2'; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.07, [100, 100, 100], [255, 255, 255]);
      c.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < S; i += 16) { c.fillRect(0, i, S, 1); c.fillRect(i, 0, 1, S); } });
    const bump = tela(S, S, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, S, S); c.fillStyle = '#9A9A9A'; for (let i = 0; i < S; i += 16) { c.fillRect(0, i, S, 1.5); c.fillRect(i, 0, 1.5, S); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.45 };
  }),
  // il camoscio (scarponcini): vellutato, macchie morbide
  camoscio: () => ricetta('camoscio', () => {
    const S = 512, n = rumore(S, S, 24, 4, 59), n2 = rumore(S, S, 4, 3, 61);
    const map = tela(S, S, (c) => { c.fillStyle = '#D0D0D0'; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n.map((v, i) => v * 0.5 + n2[i] * 0.5), 0.18, [110, 110, 110], [255, 255, 255]); });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 100, 170));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 1.0 };
  }),
  metallo: (col = '#5A5C62', { ruggine = 0 } = {}) => ricetta('met' + col + ruggine, () => {
    const S = 512, b = hex(col), n = rumore(S, S, 6, 4, 17), r = rumore(S, S, 10, 4, 23);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.12, varia(b, -0.4), varia(b, 0.4));
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${0.03 + 0.05 * rg(i)})`; c.fillRect(rg(i + 1) * S, rg(i + 2) * S, 20 + rg(i + 3) * 120, 0.8); }
      if (ruggine) { const im = c.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < S * S; i++) { const k = clamp((r[i] - (1 - ruggine)) * 3); d[i * 4] += (140 - d[i * 4]) * k; d[i * 4 + 1] += (70 - d[i * 4 + 1]) * k; d[i * 4 + 2] += (30 - d[i * 4 + 2]) * k; } c.putImageData(im, 0, 0); } });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 110, 150));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.4 };
  }),
  // il rame avvolto (dinamo, bobine): spire orizzontali
  rame: (col = '#B8743A') => ricetta('rame' + col, () => {
    const S = 512, b = hex(col);
    const map = tela(S, S, (c) => { for (let y = 0; y < S; y += 8) { const g = c.createLinearGradient(0, y, 0, y + 8); g.addColorStop(0, rgba(varia(b, -0.45))); g.addColorStop(0.5, rgba(varia(b, 0.35))); g.addColorStop(1, rgba(varia(b, -0.45))); c.fillStyle = g; c.fillRect(0, y, S, 8); } });
    const bump = tela(S, S, (c) => { for (let y = 0; y < S; y += 8) { const g = c.createLinearGradient(0, y, 0, y + 8); g.addColorStop(0, '#222'); g.addColorStop(0.5, '#EEE'); g.addColorStop(1, '#222'); c.fillStyle = g; c.fillRect(0, y, S, 8); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.3 };
  }),
  pietra: (col = '#8A8478') => ricetta('pietra' + col, () => {
    const S = 1024, b = hex(col), n = rumore(S, S, 12, 4, 31);
    const blocchi = []; for (let r = 0; r < 6; r++) { let x = 0; while (x < S) { const w = 120 + rg(r * 50 + x) * 160; blocchi.push([x + (r % 2) * 60, r * S / 6, Math.min(w, S - x), S / 6]); x += w; } }
    const map = tela(S, S, (c) => { c.fillStyle = rgba(varia(b, -0.5)); c.fillRect(0, 0, S, S); blocchi.forEach(([x, y, w, h], i) => { c.fillStyle = rgba(varia(b, (rg(i) - 0.5) * 0.3)); avvolto(S, S, (dx, dy) => { c.beginPath(); c.roundRect(x + 5 + dx, y + 5 + dy, w - 10, h - 10, 14); c.fill(); }); }); chiaroscuro(c, S, S, n, 0.2, [20, 20, 20], [240, 235, 225]); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#101010'; c.fillRect(0, 0, S, S); c.fillStyle = '#D0D0D0'; blocchi.forEach(([x, y, w, h]) => avvolto(S, S, (dx, dy) => { c.beginPath(); c.roundRect(x + 7 + dx, y + 7 + dy, w - 14, h - 14, 16); c.fill(); })); });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.9 };
  }),
  ciottoli: (col = '#6E6A62') => ricetta('ciot' + col, () => {
    const S = 1024, b = hex(col), n = rumore(S, S, 20, 3, 37);
    const sassi = []; for (let r = 0; r < 16; r++) for (let k = 0; k < 12; k++) sassi.push([k * S / 12 + (r % 2) * S / 24 + (rg(r * 12 + k) - 0.5) * 12, r * S / 16 + S / 32, S / 26 + rg(k + r) * 6, S / 36]);
    const map = tela(S, S, (c) => { c.fillStyle = rgba(varia(b, -0.55)); c.fillRect(0, 0, S, S); sassi.forEach(([x, y, rx, ry], i) => { c.fillStyle = rgba(varia(b, (rg(i * 3) - 0.5) * 0.4)); avvolto(S, S, (dx, dy) => { c.beginPath(); c.ellipse(x + dx, y + dy, rx, ry, 0, 0, 7); c.fill(); }); }); chiaroscuro(c, S, S, n, 0.18, [10, 10, 10], [230, 225, 215]); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); sassi.forEach(([x, y, rx, ry]) => avvolto(S, S, (dx, dy) => { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rx); g.addColorStop(0, '#FFF'); g.addColorStop(1, '#333'); c.fillStyle = g; c.beginPath(); c.ellipse(x + dx, y + dy, rx, ry, 0, 0, 7); c.fill(); })); });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.8 };
  }),
  erba: (col = '#4E6A38') => ricetta('erba' + col, () => {
    const S = 1024, b = hex(col), n = rumore(S, S, 6, 4, 41);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.25, varia(b, -0.6), varia(b, 0.5));
      for (let i = 0; i < 12000; i++) { const x = rg(i) * S, y = rg(i + 3) * S; c.strokeStyle = rgba(varia(b, (rg(i + 5) - 0.4) * 0.9), 0.55); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rg(i + 7) - 0.5) * 6, y - 5 - rg(i + 9) * 9); c.stroke(); } });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 60, 200));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.95 };
  }),
  terra: (col = '#6A5440') => ricetta('terra' + col, () => {
    const S = 1024, b = hex(col), n = rumore(S, S, 10, 5, 43);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.25, varia(b, -0.5), varia(b, 0.35));
      for (let i = 0; i < 2500; i++) { c.fillStyle = rgba(varia(b, (rg(i) - 0.5) * 0.8), 0.7); c.beginPath(); c.arc(rg(i + 1) * S, rg(i + 2) * S, 1 + rg(i + 3) * 3.5, 0, 7); c.fill(); } });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 70, 190));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 1.0 };
  }),
  tegole: (col = '#8A4A30') => ricetta('teg' + col, () => {
    const S = 512, b = hex(col), fh = S / 8, tw = S / 8;
    const disegna = (c, colfn) => { for (let r = 0; r < 9; r++) for (let k = -1; k < 9; k++) { const x = k * tw + (r % 2) * tw / 2, y = r * fh - fh * 0.3; c.fillStyle = colfn(r, k); avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + tw + dx, y + dy); c.lineTo(x + tw + dx, y + fh * 0.7 + dy); c.arc(x + tw / 2 + dx, y + fh * 0.7 + dy, tw / 2, 0, Math.PI); c.closePath(); c.fill(); }); } };
    const map = tela(S, S, (c) => { c.fillStyle = rgba(varia(b, -0.6)); c.fillRect(0, 0, S, S); disegna(c, (r, k) => rgba(varia(b, (rg(r * 13 + k) - 0.5) * 0.35))); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); disegna(c, () => '#C0C0C0'); });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.85 };
  }),
  carta: (col = '#EDE6D6') => ricetta('carta' + col, () => {
    const S = 512, b = hex(col), n = rumore(S, S, 32, 3, 47);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.06, varia(b, -0.3), [255, 255, 255]); });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 120, 150));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.95 };
  }),
  // i capelli: ciocche sottili e lunghe (grigio neutro: il colore lo dà il materiale)
  capelli: () => ricetta('capelli', () => {
    const S = 512; const n = rumore(S, S, 4, 3, 71, 1, 8);
    const map = tela(S, S, (c) => { c.fillStyle = '#A8A8A8'; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.25, [60, 60, 60], [235, 235, 235]);
      for (let i = 0; i < 2600; i++) { const y = rg(i) * S, x = rg(i + 5) * S, l = 40 + rg(i + 9) * 160, v = 90 + rg(i + 3) * 160; c.strokeStyle = `rgba(${v},${v},${v},0.5)`; c.lineWidth = 0.7 + rg(i + 4) * 1.3;
        avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + dx + l / 2, y + dy + (rg(i + 6) - 0.5) * 10, x + dx + l, y + dy + (rg(i + 8) - 0.5) * 6); c.stroke(); }); } });
    const bump = tela(S, S, (c) => { c.fillStyle = '#606060'; c.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { const y = rg(i) * S, x = rg(i + 5) * S, l = 40 + rg(i + 9) * 160; c.strokeStyle = 'rgba(230,230,230,0.6)'; c.lineWidth = 1.2;
      avvolto(S, S, (dx, dy) => { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx + l, y + dy + (rg(i + 8) - 0.5) * 6); c.stroke(); }); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.55 };
  }),
  // i dorsi dei libri (strisce verticali di colori diversi con le righe dorate): proiettata di fronte su una fila di libri
  dorsi: (tavolozza = ['#7A2A24', '#2A4A3A', '#2A3450', '#6A4A22', '#4A2A40', '#8A6A3A', '#3A3A3A', '#5A1E1E']) => ricetta('dorsi' + tavolozza.join(), () => {
    const S = 512; const larg = []; let x = 0; while (x < S) { const w = 10 + rg(x * 0.37) * 14; larg.push([x, w]); x += w; }
    const map = tela(S, S, (c) => { larg.forEach(([x, w], i) => { const col = hex(tavolozza[(i * 5) % tavolozza.length]); const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, rgba(varia(col, -0.35))); g.addColorStop(0.45, rgba(varia(col, 0.15))); g.addColorStop(1, rgba(varia(col, -0.45))); c.fillStyle = g; c.fillRect(x, 0, w, S);
      c.fillStyle = 'rgba(214,176,90,0.85)'; for (const y of [60, 74, 400, 414]) c.fillRect(x + 2, y + (i % 3) * 9, w - 4, 3); }); });
    const bump = tela(S, S, (c) => { larg.forEach(([x, w]) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#202020'); g.addColorStop(0.5, '#E0E0E0'); g.addColorStop(1, '#202020'); c.fillStyle = g; c.fillRect(x, 0, w, S); }); });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.7 };
  }),
  vetri: () => T.dorsi(['#4A7A5A', '#7A5A2A', '#C8D8D0', '#3A5A7A', '#8A3A2A', '#A8B890']),
  // lo scafo del piroscafo: rosso sotto la linea di galleggiamento, la riga bianca, nero con la fila degli oblò (una piastrella = altezza dello scafo)
  scafo: () => ricetta('scafo', () => {
    const S = 1024;
    const map = tela(S, S, (c) => { c.fillStyle = '#7A2420'; c.fillRect(0, 0, S, S); c.fillStyle = '#1C1C20'; c.fillRect(0, 0, S, S * 0.66); c.fillStyle = '#E8E2D2'; c.fillRect(0, S * 0.66, S, S * 0.022);
      for (let i = 0; i < 9; i++) { const x = (i + 0.5) * S / 9; c.fillStyle = '#C9A24E'; c.beginPath(); c.arc(x, S * 0.28, 26, 0, 7); c.fill(); c.fillStyle = '#E8D8A8'; c.beginPath(); c.arc(x, S * 0.28, 19, 0, 7); c.fill(); }
      const n = rumore(S, S, 8, 4, 61); chiaroscuro(c, S, S, n, 0.12, [0, 0, 0], [200, 190, 180]); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#909090'; c.fillRect(0, 0, S, S); for (let i = 0; i < 9; i++) { const x = (i + 0.5) * S / 9; c.fillStyle = '#E0E0E0'; c.beginPath(); c.arc(x, S * 0.28, 26, 0, 7); c.fill(); c.fillStyle = '#303030'; c.beginPath(); c.arc(x, S * 0.28, 19, 0, 7); c.fill(); }
      for (let i = 0; i < 24; i++) { c.fillStyle = '#707070'; c.fillRect(i * S / 24, 0, 2, S * 0.66); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.55 };
  }),
  // le ciminiere: color camoscio con la fascia nera in cima (una piastrella = altezza della ciminiera)
  ciminiera: () => ricetta('cimin', () => {
    const S = 512; const map = tela(S, S, (c) => { c.fillStyle = '#C8A66A'; c.fillRect(0, 0, S, S); c.fillStyle = '#18181C'; c.fillRect(0, 0, S, S * 0.2); c.fillStyle = '#9A2A22'; c.fillRect(0, S * 0.2, S, S * 0.06); });
    const bump = tela(S, S, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 64) { c.fillStyle = '#A0A0A0'; c.fillRect(0, y, S, 6); } });
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.6 };
  }),
  acqua: (col = '#3C5A6E') => ricetta('acqua' + col, () => {
    const S = 1024, b = hex(col), n = rumore(S, S, 8, 5, 51, 1, 3);
    const map = tela(S, S, (c) => { c.fillStyle = col; c.fillRect(0, 0, S, S); chiaroscuro(c, S, S, n, 0.25, varia(b, -0.4), varia(b, 0.6)); });
    const bump = tela(S, S, (c) => grigio(c, S, S, n, 40, 220));
    return { map: texDa(map, true), bump: texDa(bump, false), rough: 0.12 };
  }),
};

// ------------------------------------------------------------------ il materiale: ombreggiatura morbida + texture proiettata sui tre assi
const TRI_TESTA = `
varying vec3 vTriP; varying vec3 vTriN;
uniform sampler2D uTriBump; uniform float uTriBumpK; uniform float uTriRough;
vec4 triTex(sampler2D s, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(5.0)); w /= (w.x + w.y + w.z + 1e-5);
  return texture2D(s, p.zy) * w.x + texture2D(s, p.xz) * w.y + texture2D(s, p.xy) * w.z; }
vec3 triPerturba(vec3 sp, vec3 sn, vec2 dH, float fd) { vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp)); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd; vec3 gr = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - gr); }
`;
// i metalli hanno bisogno di qualcosa da riflettere: la luce d'ambiente di gl.js solo per loro (gli altri materiali restano com'erano)
let AMB = null;
export function impostaAmbiente(env) { AMB = env; }
export function pbr(colore = '#FFFFFF', { tex = null, map = null, scala = 1, off = [0, 0, 0], rough = null, metal = 0, bump = 0.5, env = 0.25, mondo = false, emissivo = null, emK = 1, lato = THREE.FrontSide, trasp = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(colore), roughness: rough ?? (tex ? tex.rough : 0.8), metalness: metal, side: lato });
  m.envMapIntensity = env;
  if (metal >= 0.2 && AMB) { m.envMap = AMB; m.envMapIntensity = Math.max(env, 0.6); }
  if (emissivo) { m.emissive = new THREE.Color(emissivo); m.emissiveIntensity = emK; }
  if (trasp !== null) { m.transparent = true; m.opacity = trasp; }
  if (map) { m.map = map; return m; }                                      // texture con le sue coordinate (cartelli, tele disegnate)
  if (!tex) return m;
  m.map = tex.map; const hasBump = bump > 0 && !!tex.bump;
  const S3 = Array.isArray(scala) ? scala : [scala, scala, scala], f = (x) => Number(x).toFixed(4);
  const sc3 = `vec3(${S3.map(f).join(',')})`, v3 = `vec3(${off.map(f).join(',')})`;
  m.userData.tri = { scala, off, mondo, bump: hasBump ? bump : 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTriBump = { value: tex.bump || tex.map }; sh.uniforms.uTriBumpK = { value: bump }; sh.uniforms.uTriRough = { value: 0 };
    sh.vertexShader = 'varying vec3 vTriP; varying vec3 vTriN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${mondo ? `vTriP = ((modelMatrix * vec4(position, 1.0)).xyz + ${v3}) * ${sc3}; vTriN = normalize(mat3(modelMatrix) * normal);`
               : `vTriP = (position + ${v3}) * ${sc3}; vTriN = normal;`}`);
    sh.fragmentShader = TRI_TESTA + sh.fragmentShader
      .replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = triTex(map, vTriP, vTriN); diffuseColor *= sampledDiffuseColor;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${hasBump ? 'float hT = triTex(uTriBump, vTriP, vTriN).r; normal = triPerturba(-vViewPosition, normal, vec2(dFdx(hT), dFdy(hT)) * uTriBumpK, faceDirection);' : ''}`);
  };
  m.customProgramCacheKey = () => `tri${mondo ? 'w' : 'o'}${hasBump ? 'b' : ''}${sc3}${v3}`;
  return m;
}

// ------------------------------------------------------------------ l'atmosfera
let PALLINO = null;
function pallino() {                                                        // la goccia di luce morbida (polvere, aloni)
  if (PALLINO) return PALLINO;
  const cv = tela(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  PALLINO = new THREE.CanvasTexture(cv); return PALLINO;
}
// la polvere che galleggia: n granelli in una scatola [x0,y0,z0]-[x1,y1,z1], che scendono piano e ondeggiano (funzione del tempo)
export function polvere(n, a, b, { colore = '#FFE8C0', dim = 0.012, opacita = 0.55, vel = 0.05 } = {}) {
  const pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: new THREE.Color(colore), size: dim, map: pallino(), transparent: true, opacity: opacita, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const p = new THREE.Points(g, mat); p.frustumCulled = false;
  p.aggiorna = (t) => {
    for (let i = 0; i < n; i++) {
      const ox = rg(i), oy = rg(i + 1000), oz = rg(i + 2000);
      const y = (((oy - t * vel * (0.4 + rg(i + 7))) % 1) + 1) % 1;
      pos[i * 3] = a[0] + (b[0] - a[0]) * ox + 0.06 * Math.sin(t * 0.5 + i);
      pos[i * 3 + 1] = a[1] + (b[1] - a[1]) * y;
      pos[i * 3 + 2] = a[2] + (b[2] - a[2]) * oz + 0.06 * Math.cos(t * 0.4 + i * 1.3);
    }
    g.attributes.position.needsUpdate = true;
  };
  p.aggiorna(0); return p;
}
// un raggio di luce (da una finestra, da una lampada): tre lame incrociate lungo l'asse, chiare al centro e sfumate ai bordi e in fondo
let LAMA = null;
function lama() {
  if (LAMA) return LAMA;
  const cv = tela(128, 256, (c, w, h) => { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / (w - 1)) * 2 - 1, v = y / (h - 1), a = Math.exp(-u * u * 3.2) * Math.pow(1 - v, 1.4) * Math.min(1, v * 8); const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } c.putImageData(im, 0, 0); });
  LAMA = new THREE.CanvasTexture(cv); return LAMA;
}
export function raggio(da, a, larghezza = 1, { colore = '#FFE6B8', opacita = 0.18, fine = null } = {}) {
  const dir = a.clone().sub(da), L = dir.length(), g = new THREE.Group();
  const w1 = fine ?? larghezza * 1.25;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-larghezza / 2, 0, 0, larghezza / 2, 0, 0, -w1 / 2, -L, 0, w1 / 2, -L, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); geo.setIndex([0, 2, 1, 1, 2, 3]);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colore), map: lama(), transparent: true, opacity: opacita, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(geo, mat); m.rotation.y = (k * Math.PI) / 3; g.add(m); }
  g.position.copy(da); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
  g.userData.mat = mat; return g;
}
// l'alone di una lampada (una macchia di luce che guarda sempre la camera)
export function alone(colore = '#FFD9A0', dim = 0.5, opacita = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(colore), map: pallino(), transparent: true, opacity: opacita, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(dim); return s;
}

// ------------------------------------------------------------------ la grana della pellicola e il colore da film (sulla tela 2-D, dopo la scena)
let GRANA = null;
function grane(W, H) {
  if (GRANA) return GRANA;
  GRANA = []; const w = Math.round(W / 2), h = Math.round(H / 2);
  for (let k = 0; k < 6; k++) GRANA.push(tela(w, h, (c) => { const im = c.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = 128 + (rg(i * 0.37 + k * 977) - 0.5) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } c.putImageData(im, 0, 0); }));
  return GRANA;
}
// tono: { ombre: colore delle ombre, luci: colore delle luci, forza } — ombre fredde e luci calde come nei film
export function coloreDaFilm(ctx, W, H, t, { ombre = '#1C2A3A', luci = '#FFE2B8', forza = 0.22, grana = 0.07 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = forza;
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, luci); g.addColorStop(1, ombre); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = forza * 0.6; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ombre; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = forza * 0.25; ctx.fillStyle = luci; ctx.fillRect(0, 0, W, H);
  if (grana > 0) { const gr = grane(W, H); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = grana; ctx.drawImage(gr[Math.floor(t * 24) % gr.length], 0, 0, W, H); }
  ctx.restore();
}

// ------------------------------------------------------------------ texture disegnate con le loro coordinate (quadri, tappeti, vedute)
function texUV(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// un quadro dipinto (pennellate): paesaggio, mare, ritratto, fiori
export function dipinto(tipo = 'paesaggio', seme = 1) {
  return ricetta('dip' + tipo + seme, () => texUV(tela(512, 384, (c, w, h) => {
    const r = (k) => rg(k * 7.31 + seme * 13.7);
    const pennellate = (n, col, x0, y0, x1, y1, l = 18) => { for (let i = 0; i < n; i++) { const x = x0 + r(i) * (x1 - x0), y = y0 + r(i + 500) * (y1 - y0); c.strokeStyle = col(i); c.lineWidth = 3 + r(i + 900) * 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r(i + 300) - 0.5) * l * 2, y + (r(i + 700) - 0.5) * l * 0.6); c.stroke(); } };
    c.lineCap = 'round';
    if (tipo === 'ritratto') {
      const g = c.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.5, w * 0.6); g.addColorStop(0, '#5A4630'); g.addColorStop(1, '#1A120C'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1E1A18'; c.beginPath(); c.ellipse(w / 2, h * 1.02, w * 0.3, h * 0.35, 0, 0, 7); c.fill();
      c.fillStyle = '#C8A888'; c.beginPath(); c.ellipse(w / 2, h * 0.42, w * 0.1, h * 0.17, 0, 0, 7); c.fill();
      c.fillStyle = '#2A1E16'; c.beginPath(); c.ellipse(w / 2, h * 0.32, w * 0.11, h * 0.09, 0, Math.PI, 0); c.fill();
      pennellate(160, (i) => `rgba(${40 + r(i) * 40},${30 + r(i + 1) * 30},${20},0.25)`, 0, 0, w, h);
    } else if (tipo === 'mare') {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9AA8B8'); g.addColorStop(0.55, '#D8C8A8'); g.addColorStop(0.56, '#3A5068'); g.addColorStop(1, '#1E2E40'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      pennellate(260, (i) => `rgba(${200 + r(i) * 55},${200 + r(i) * 40},${190},0.35)`, 0, h * 0.58, w, h, 24);
      c.fillStyle = '#2A2420'; c.beginPath(); c.moveTo(w * 0.3, h * 0.55); c.lineTo(w * 0.62, h * 0.55); c.lineTo(w * 0.58, h * 0.6); c.lineTo(w * 0.33, h * 0.6); c.fill(); c.fillRect(w * 0.44, h * 0.3, 4, h * 0.25);
      c.fillStyle = 'rgba(240,232,214,0.9)'; c.beginPath(); c.moveTo(w * 0.445, h * 0.31); c.lineTo(w * 0.56, h * 0.5); c.lineTo(w * 0.445, h * 0.5); c.fill();
    } else if (tipo === 'fiori') {
      c.fillStyle = '#2A2218'; c.fillRect(0, 0, w, h); c.fillStyle = '#5A4A38'; c.fillRect(w * 0.42, h * 0.55, w * 0.16, h * 0.35);
      for (let i = 0; i < 26; i++) { c.fillStyle = ['#B83A3A', '#E8D8B0', '#D88A3A', '#8A2A4A'][i % 4]; c.beginPath(); c.arc(w * 0.5 + (r(i) - 0.5) * w * 0.4, h * 0.38 + (r(i + 9) - 0.5) * h * 0.4, 10 + r(i + 4) * 12, 0, 7); c.fill(); }
      pennellate(120, (i) => `rgba(60,${80 + r(i) * 40},50,0.5)`, w * 0.3, h * 0.2, w * 0.7, h * 0.6, 14);
    } else {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8FA6BE'); g.addColorStop(0.5, '#E6D6B4'); g.addColorStop(1, '#6A7A4A'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#6A7890'; c.beginPath(); c.moveTo(0, h * 0.55); for (let x = 0; x <= w; x += 32) c.lineTo(x, h * (0.38 + 0.12 * Math.sin(x * 0.02 + seme) + 0.05 * r(x))); c.lineTo(w, h * 0.6); c.lineTo(0, h * 0.6); c.fill();
      c.fillStyle = '#4A6038'; c.fillRect(0, h * 0.6, w, h * 0.4);
      pennellate(300, (i) => `rgba(${50 + r(i) * 50},${80 + r(i + 2) * 60},${40},0.45)`, 0, h * 0.58, w, h, 16);
      for (let i = 0; i < 5; i++) { const x = r(i + 40) * w; c.fillStyle = '#2E3E24'; c.beginPath(); c.ellipse(x, h * 0.55, 22, 46, 0, 0, 7); c.fill(); }
      pennellate(90, () => 'rgba(255,248,230,0.25)', 0, 0, w, h * 0.4, 30);
    }
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 10; c.strokeRect(0, 0, w, h);
  })));
}
// la passatoia del corridoio (rosso con bordo e medaglioni, o l'art déco blu del 1943): una piastrella = 1,3 m × 2,6 m
export function passatoia(fondo = '#6E1A20', bordo = '#C9A24E', disegno = '#3A0E12', deco = false) {
  return ricetta('pass' + fondo + bordo + deco, () => texUV(tela(512, 1024, (c, w, h) => {
    c.fillStyle = fondo; c.fillRect(0, 0, w, h);
    c.fillStyle = bordo; c.fillRect(18, 0, 14, h); c.fillRect(w - 32, 0, 14, h); c.fillStyle = disegno; c.fillRect(40, 0, 8, h); c.fillRect(w - 48, 0, 8, h);
    for (let k = 0; k < 2; k++) { const y = (k + 0.5) * h / 2; c.save(); c.translate(w / 2, y);
      if (deco) { c.strokeStyle = bordo; c.lineWidth = 8; for (const r of [60, 100, 140]) { c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.8, 0); c.lineTo(0, r); c.lineTo(-r * 0.8, 0); c.closePath(); c.stroke(); } }
      else { c.fillStyle = disegno; c.beginPath(); c.ellipse(0, 0, 150, 210, 0, 0, 7); c.fill(); c.fillStyle = bordo; c.beginPath(); c.ellipse(0, 0, 120, 175, 0, 0, 7); c.fill(); c.fillStyle = fondo; c.beginPath(); c.ellipse(0, 0, 105, 160, 0, 0, 7); c.fill();
        c.fillStyle = bordo; for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.ellipse(0, 60, 16, 42, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); }
      c.restore(); }
    const n = rumore(w, h, 8, 3, 77); chiaroscuro(c, w, h, n, 0.12, [0, 0, 0], [255, 230, 210]);
  })));
}
// una veduta di città di notte (finestre accese su palazzi scuri), da mettere dietro una finestra
export function cittaNotte(seme = 1, cielo = ['#0A1020', '#1A2440']) {
  return ricetta('cn' + seme + cielo, () => texUV(tela(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cielo[0]); g.addColorStop(1, cielo[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * rg(i + seme)})`; c.fillRect(rg(i * 3 + seme) * w, rg(i * 5 + seme) * h * 0.4, 2, 2); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) {
      const bw = 50 + rg(i * 7 + k * 99) * 110, bh = h * (0.25 + 0.45 * rg(i * 11 + k * 51)) * (1 - k * 0.15), x = rg(i * 13 + k * 31 + seme) * w, y = h - bh;
      c.fillStyle = ['#0E1220', '#141A2A', '#1A2234'][k]; c.fillRect(x, y, bw, bh);
      for (let yy = y + 10; yy < h - 6; yy += 16) for (let xx = x + 6; xx < x + bw - 6; xx += 12) if (rg(xx * 0.7 + yy * 1.3 + k) > 0.62) { c.fillStyle = `rgba(255,${190 + rg(xx + yy) * 50},${110 + rg(yy) * 60},${0.5 + 0.5 * rg(xx * yy)})`; c.fillRect(xx, yy, 6, 8); }
    }
  })));
}
// la veduta di New York dalla finestra: modo 'giorno' | 'notte' | 'grigio'; empire = l'Empire State Building (dal 1931) sullo sfondo
export function vistaNY(modo = 'giorno', empire = false, seme = 5) {
  return ricetta('ny' + modo + empire + seme, () => texUV(tela(1024, 1024, (c, w, h) => {
    const cieli = { giorno: ['#7FA6CC', '#D8E4EC'], notte: ['#070C1A', '#1A2238'], grigio: ['#8A929C', '#C4C8CC'] }[modo];
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cieli[0]); g.addColorStop(1, cieli[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (modo === 'giorno') for (let i = 0; i < 9; i++) { const x = rg(i + seme) * w, y = h * (0.1 + 0.25 * rg(i * 3 + seme)); const gg = c.createRadialGradient(x, y, 0, x, y, 140); gg.addColorStop(0, 'rgba(255,255,255,0.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.beginPath(); c.ellipse(x, y, 200, 60, 0, 0, 7); c.fill(); }
    if (modo === 'notte') { for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * rg(i)})`; c.fillRect(rg(i * 3) * w, rg(i * 5) * h * 0.45, 2, 2); } c.fillStyle = 'rgba(240,236,220,0.95)'; c.beginPath(); c.arc(w * 0.78, h * 0.16, 30, 0, 7); c.fill(); }
    const lontano = { giorno: '#9AA6B2', notte: '#141A2A', grigio: '#9298A0' }[modo], vicino = { giorno: '#6A5E54', notte: '#0C1018', grigio: '#6E6E72' }[modo];
    if (empire) { const x = w * 0.62, base = h * 0.75; c.fillStyle = lontano;
      for (const [hw, top] of [[70, 0.5], [55, 0.42], [42, 0.33], [30, 0.27], [18, 0.22]]) c.fillRect(x - hw, h * top, hw * 2, base - h * top);
      c.fillRect(x - 5, h * 0.14, 10, h * 0.09); c.fillRect(x - 1.5, h * 0.08, 3, h * 0.07); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) {
      const bw = 70 + rg(i * 7 + k * 99 + seme) * 120, bh = h * (0.22 + 0.35 * rg(i * 11 + k * 51 + seme)) * (0.8 + k * 0.25), x = rg(i * 13 + k * 31 + seme) * w - 40, y = h - bh;
      const t = k / 2, col = (a, b) => a.map((v, j) => v + (b[j] - v) * t);
      c.fillStyle = rgba(col(hex(lontano), hex(vicino))); c.fillRect(x, y, bw, bh);
      if (k === 2 && rg(i + 77) > 0.5) { c.fillStyle = rgba(varia(hex(vicino), -0.3)); c.fillRect(x + bw * 0.6, y - 34, 24, 26); c.beginPath(); c.moveTo(x + bw * 0.6 - 3, y - 34); c.lineTo(x + bw * 0.6 + 12, y - 48); c.lineTo(x + bw * 0.6 + 27, y - 34); c.fill(); c.fillRect(x + bw * 0.6 + 2, y - 8, 3, 8); c.fillRect(x + bw * 0.6 + 19, y - 8, 3, 8); }
      for (let yy = y + 12; yy < h - 6; yy += 18) for (let xx = x + 8; xx < x + bw - 8; xx += 14) {
        const acc = modo === 'notte' ? rg(xx * 0.7 + yy * 1.3 + k) > 0.6 : rg(xx + yy * 3) > 0.8;
        c.fillStyle = acc ? (modo === 'notte' ? `rgba(255,${190 + rg(xx + yy) * 50},${110 + rg(yy) * 60},0.9)` : 'rgba(220,230,240,0.55)') : 'rgba(0,0,0,0.35)'; c.fillRect(xx, yy, 7, 10);
      }
    }
    if (modo !== 'notte') { const gg = c.createLinearGradient(0, h * 0.5, 0, h); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, modo === 'grigio' ? 'rgba(200,204,210,0.35)' : 'rgba(230,220,200,0.25)'); c.fillStyle = gg; c.fillRect(0, 0, w, h); }
  })));
}
// il tappeto orientale (rosso, blu e oro, con bordo e medaglione)
export function tappetoOrientale(fondo = '#7A2228', seme = 3) {
  return ricetta('tapp' + fondo + seme, () => texUV(tela(1024, 768, (c, w, h) => {
    c.fillStyle = '#2A2440'; c.fillRect(0, 0, w, h); c.fillStyle = fondo; c.fillRect(60, 60, w - 120, h - 120);
    c.strokeStyle = '#C9A24E'; c.lineWidth = 10; c.strokeRect(40, 40, w - 80, h - 80); c.strokeRect(80, 80, w - 160, h - 160);
    for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? '#C9A24E' : '#E8DCC0'; c.beginPath(); c.arc(60 + (i % 20) * (w - 120) / 19, i < 20 ? 60 : h - 60, 9, 0, 7); c.fill(); }
    c.save(); c.translate(w / 2, h / 2); c.fillStyle = '#2A2440'; c.beginPath(); c.moveTo(0, -200); c.lineTo(260, 0); c.lineTo(0, 200); c.lineTo(-260, 0); c.closePath(); c.fill();
    c.fillStyle = '#C9A24E'; for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.beginPath(); c.ellipse(0, 90, 18, 50, 0, 0, 7); c.fill(); } c.fillStyle = '#E8DCC0'; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.fill(); c.restore();
    for (let i = 0; i < 60; i++) { c.fillStyle = ['#C9A24E', '#E8DCC0', '#2A2440'][i % 3]; const x = 120 + rg(i + seme) * (w - 240), y = 120 + rg(i * 3 + seme) * (h - 240); if (Math.abs(x - w / 2) < 280 && Math.abs(y - h / 2) < 210) continue; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
    const n = rumore(w, h, 12, 3, 91); chiaroscuro(c, w, h, n, 0.15, [0, 0, 0], [255, 235, 215]);
  })));
}
// Pittsburgh a fine Ottocento dalla finestra: cielo velato arancione, ciminiere delle acciaierie col fumo
export function vistaFabbriche(seme = 2) {
  return ricetta('fab' + seme, () => texUV(tela(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8A8C90'); g.addColorStop(0.55, '#D8B890'); g.addColorStop(1, '#B89070'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) {
      const x = rg(i * 7 + k * 50 + seme) * w, bw = 80 + rg(i * 3 + k) * 140, bh = h * (0.12 + 0.12 * rg(i * 5 + k)), y = h * (0.78 + k * 0.08) - bh;
      c.fillStyle = k ? '#3A2E28' : '#6A5A50'; c.fillRect(x, y, bw, h - y);
      for (let j = 0; j < 3; j++) { const cx = x + 16 + j * bw / 3, ch = h * (0.18 + 0.15 * rg(i + j * 9 + k)); c.fillRect(cx, y - ch, 14, ch);
        for (let p = 0; p < 7; p++) { const r = 18 + p * 12, px = cx + 7 + p * 16 + Math.sin(p) * 10, py = y - ch - p * 28; const gg = c.createRadialGradient(px, py, 0, px, py, r); gg.addColorStop(0, `rgba(70,64,60,${0.55 - p * 0.06})`); gg.addColorStop(1, 'rgba(70,64,60,0)'); c.fillStyle = gg; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); } c.fillStyle = k ? '#3A2E28' : '#6A5A50'; }
    }
    c.fillStyle = 'rgba(255,170,90,0.6)'; for (let i = 0; i < 20; i++) c.fillRect(rg(i + 9) * w, h * (0.8 + 0.12 * rg(i)), 6, 8);
  })));
}
// il pavimento a scacchi di due marmi
export function scacchiera(a = '#E2DCD0', b = '#8A8478', vena = '#7A746A') {
  return ricetta('scac' + a + b, () => { const A = T.marmo(a, vena).map.image, B = T.marmo(b, '#4A4640').map.image;
    const t = texUV(tela(1024, 1024, (c, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) c.drawImage((i + j) % 2 ? B : A, i * 512, j * 512, 512, 512, i * w / 2, j * h / 2, w / 2, h / 2); c.strokeStyle = 'rgba(40,36,30,0.6)'; c.lineWidth = 3; c.strokeRect(0, 0, w / 2, h / 2); c.strokeRect(w / 2, h / 2, w / 2, h / 2); })); return t; });
}
// la bandiera degli Stati Uniti del 1943 (48 stelle)
export function bandieraUSA() {
  return ricetta('usa', () => texUV(tela(760, 400, (c, w, h) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#F2EEE4' : '#B22234'; c.fillRect(0, i * h / 13, w, h / 13 + 1); }
    c.fillStyle = '#3C3B6E'; c.fillRect(0, 0, w * 0.4, h * 7 / 13); c.fillStyle = '#F2EEE4'; for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(18 + k * 36, 16 + r * 34, 6, 0, 7); c.fill(); } })));
}

// le montagne lontane (il Velebit dietro Smiljan): una fascia cilindrica con le creste, trasparente sopra
export function montagne(col = '#2A3040', seme = 4, alte = 0.55) {
  return ricetta('mont' + col + seme + alte, () => { const t = texUV(tela(2048, 512, (c, w, h) => {
    for (const [k, a] of [[0, 0.75], [1, 1]]) { c.fillStyle = rgba(varia(hex(col), k ? -0.15 : 0.25), a); c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) { const y = h * (1 - alte * (0.45 + 0.35 * Math.sin(x * 0.004 + seme + k * 2) + 0.15 * Math.sin(x * 0.013 + k * 5) + 0.08 * rg(x + k * 99)) * (k ? 0.8 : 1)); c.lineTo(x, y); }
      c.lineTo(w, h); c.closePath(); c.fill(); }
  })); t.wrapT = THREE.ClampToEdgeWrapping; return t; });
}
// il pagliaio (covone di fieno conico arrotondato)
export const PAGLIA = () => T.lana('#B8984E');
