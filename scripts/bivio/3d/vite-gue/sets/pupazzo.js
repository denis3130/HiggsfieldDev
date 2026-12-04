// pupazzo.js: i pupazzetti del video «E se fossi nato come Guè Pequeno?» (da vite-tesla/sets/pupazzo.js), nello stile del video di
// riferimento di Senti Qua!: testa OVALE color pelle col contorno nero e la faccia disegnata su tela come un fumetto (occhi col bianco,
// l'iride e il riflesso, sopracciglia spesse, il naso a una linea, la bocca), il collo, capelli/vestiti/scarpe/mani da
// personaggi/pupazzi_gue.py (ognuno una superficie sola), le maniche e i pantaloni a tubo rifatti a ogni posa, le braccia nude
// color pelle sotto le maniche corte. Guè ha l'occhio sinistro socchiuso (la palpebra calata): faccia.palpebra.
//
//   const P = await pupazzo('gue_oggi');  scene.add(P.g);  P.posa({ braccia: {...}, faccia: {...} });
import * as THREE from 'three';
import { pbr, T } from './look.js';

const BASE = new URL('../personaggi/dati/', import.meta.url).href;
let DATI = null;
const CACHE = {};
async function dati() { if (!DATI) DATI = await (await fetch(BASE + 'pezzi.json')).json(); return DATI; }
async function geometria(nome) {
  if (CACHE[nome]) return CACHE[nome];
  const D = await dati(), p = D.pezzi[nome]; if (!p) throw new Error('pezzo mancante: ' + nome);
  const buf = await (await fetch(BASE + nome + '.bin')).arrayBuffer();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, 0, p.v * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.v * 12, p.v * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, p.v * 20, p.t * 3), 1));
  if (p.gruppi) for (const [da, n, r] of p.gruppi) g.addGroup(da, n, r);   // le regioni (suola, lacci, cerniera, bande...): un materiale ciascuna
  else g.addGroup(0, p.t * 3, 0);                                        // un gruppo solo: va bene sia con un materiale sia con una lista
  g.computeVertexNormals();
  return (CACHE[nome] = g);
}

// ---------------------------------------------------------------- materiali
export function toon(colore, map = null) {
  return map ? pbr('#FFFFFF', { map, rough: 0.85 }) : pbr(colore, { rough: 0.78 });
}
const NERO = 0x0c0c0f;
export function contorno(geo, spessore) {
  const m = new THREE.MeshBasicMaterial({ color: NERO, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${spessore.toFixed(5)};`); };
  const o = new THREE.Mesh(geo, m); o.renderOrder = -1; return o;
}
function conContorno(geo, mat, spessore) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  g.add(m, contorno(geo, spessore)); return g;
}
// la pelle: morbida, appena lucida (come i pupazzetti del riferimento)
const pelleMat = (col) => pbr(col, { rough: 0.62, env: 0.35 });
const RASATI = new Set(['gue_giovane_capelli', 'gue_adulto_capelli', 'gue_oggi_capelli', 'luche_capelli']);
// le stoffe dei vestiti (4/12, «migliora i vestiti»): ogni pezzo e ogni sua regione dice in pezzi.json di che stoffa è
const STOFFE = {
  cotone: (c) => pbr(c, { tex: T.maglia(), scala: 9, bump: 0.22, rough: 0.92 }),
  felpa: (c) => pbr(c, { tex: T.maglia(), scala: 6.5, bump: 0.34, rough: 0.97 }),
  jeans: (c) => pbr(c, { tex: T.jeans(), scala: 5, bump: 0.32, rough: 0.9 }),
  nylon: (c) => pbr(c, { tex: T.nylon(), scala: 7, bump: 0.16, rough: 0.42, env: 0.6 }),
  pelle: (c) => pbr(c, { tex: T.pelle('#D0D0D0'), scala: 9, bump: 0.22, rough: 0.34, env: 0.65 }),
  lana: (c) => pbr(c, { tex: T.stoffa('#D8D8D8'), scala: 8, bump: 0.18, rough: 0.86 }),
  tela: (c) => pbr(c, { tex: T.stoffa('#D8D8D8'), scala: 6, bump: 0.28, rough: 0.9 }),
  scarpa: (c) => pbr(c, { tex: T.pelle('#D0D0D0'), scala: 12, bump: 0.22, rough: 0.45, env: 0.5 }),
  camoscio: (c) => pbr(c, { tex: T.camoscio(), scala: 9, bump: 0.3, rough: 1 }),
  gomma: (c) => pbr(c, { tex: T.lana('#F2F2F2'), scala: 40, bump: 0.06, rough: 0.7 }),
  lacci: (c) => pbr(c, { tex: T.stoffa('#E6E6E6'), scala: 26, bump: 0.35, rough: 1 }),
  calza: (c) => pbr(c, { tex: T.maglia(), scala: 14, bump: 0.2, rough: 1 }),
  pelle_viva: (c) => pelleMat(c),
  metallo: (c) => pbr(c, { metal: 0.85, rough: 0.32, env: 0.45 }),
  oro: (c) => pbr(c, { metal: 0.95, rough: 0.3, env: 0.6 }),             // anelli, orologio (4/12 sera)
  quadrante: (c) => pbr(c, { rough: 0.25, env: 0.7 }),
};
const matStoffa = (stoffa, col) => (STOFFE[stoffa] || STOFFE.tela)(col);
function materialePezzo(pz, col, info = {}) {
  if (RASATI.has(pz)) return pbr(col, { tex: T.lana('#E8E8E8'), scala: 16, bump: 0.22, rough: 0.9 });   // la testa rasata: puntini corti, niente ciocche
  if (pz.endsWith('_capelli')) return pbr(col, { tex: T.capelli(), scala: 9, bump: 0.7, rough: 0.6 });
  if (pz.endsWith('_cappello') && !info.gruppi) return pbr(col, { tex: T.stoffa('#E0E0E0'), scala: 7, bump: 0.35, rough: 0.9 });   // (5/12) quello col sotto della visiera ha le regioni
  if (pz.endsWith('_catena')) return pbr(scurisci(col, 0.9), { metal: 0.92, rough: 0.34, env: 0.5 });   // oro: si deve vedere bene (4/12 sera), ma non è una luce
  if (pz.endsWith('_cuffie')) return pbr(col, { rough: 0.35, env: 0.6 });
  if (pz.endsWith('_pettorina')) return pbr(col, { tex: T.stoffa('#F0F0F0'), scala: 8, bump: 0.2 });
  if (pz.endsWith('_fagotto')) return pbr(col, { tex: T.lana('#E8E8E8'), scala: 10, bump: 0.35, rough: 1 });
  const base = info.stoffa ? matStoffa(info.stoffa, col)
    : pz.includes('scarpa') ? pbr(col, { tex: T.pelle('#D0D0D0'), scala: 12, bump: 0.25, rough: 0.4, env: 0.5 })
    : pbr(col, { tex: T.stoffa('#D8D8D8'), scala: 6, bump: 0.28, rough: 0.9 });
  if (!info.gruppi) return base;
  const n = Math.max(...info.gruppi.map((g) => g[2])) + 1, mats = [];
  for (let r = 0; r < n; r++) { const R = info.regioni && info.regioni[String(r)]; mats.push(r === 0 || !R ? base : matStoffa(R.stoffa, R.colore)); }
  return mats;
}

// ---------------------------------------------------------------- la faccia (tela sulla calotta davanti della testa)
// La calotta copre ±1,2 rad in orizzontale e ±1,15 rad in verticale attorno al davanti: un punto (a, b) in radianti
// (a verso sinistra di chi guarda negativo, b in giù positivo) sta sulla tela in px = ((a + 1.2) / 2.4, (b + 1.15) / 2.3) × 1024.
// La testa è ovale (più alta che larga): sulla tela le cose disegnate si allungano un po' in verticale.
const TELA = 1024, PH = 1.2, TH = 1.15;
const px = (a, b) => [((a + PH) / (2 * PH)) * TELA, ((b + TH) / (2 * TH)) * TELA];
const scurisci = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
export function disegnaFaccia(c, f) {
  c.clearRect(0, 0, TELA, TELA); c.lineCap = 'round'; c.lineJoin = 'round';
  const nero = '#141216', pelle = f.pelle || '#E9BE97';
  if (f.guance) { c.fillStyle = 'rgba(226,104,104,0.28)'; for (const s of [-1, 1]) { const [x, y] = px(s * 0.5, 0.3); c.beginPath(); c.ellipse(x, y, 58, 30, 0, 0, 7); c.fill(); } }
  // la barba (prima della bocca): piena, corta (ombra) o pizzetto
  if (f.barba) {
    const tipo = f.barbaTipo || 'piena', col = f.barba;
    c.save();
    c.beginPath();
    if (tipo === 'pizzetto') {                                               // baffi sottili sopra la bocca e il pizzetto sul mento, la pelle in mezzo
      const bh = f.boccaH ?? 0.45;
      const [ax, ay] = px(-0.21, bh - 0.05), [bx2, by2] = px(0.21, bh - 0.05), [cx0, cy0] = px(0, bh - 0.1);
      c.moveTo(ax, ay + 10); c.quadraticCurveTo(cx0, cy0 - 22, bx2, by2 + 10); c.quadraticCurveTo(cx0, cy0 + 26, ax, ay + 10); c.closePath();
      [[-0.19, bh + 0.05], [-0.2, bh + 0.17], [-0.12, bh + 0.33], [0, bh + 0.38], [0.12, bh + 0.33], [0.2, bh + 0.17], [0.19, bh + 0.05], [0.09, bh + 0.11], [-0.09, bh + 0.11]]
        .forEach(([a, b], i) => { const [x, y] = px(a, b); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
    } else {
      const P = [[-0.78, 0.06], [-0.74, 0.42], [-0.55, 0.78], [-0.25, 1.0], [0, 1.06], [0.25, 1.0], [0.55, 0.78], [0.74, 0.42], [0.78, 0.06],
                 [0.6, 0.2], [0.42, 0.3], [0.2, 0.33], [0, 0.32], [-0.2, 0.33], [-0.42, 0.3], [-0.6, 0.2]];
      P.forEach(([a, b], i) => { const [x, y] = px(a, b); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
    }
    c.fillStyle = col; c.globalAlpha = tipo === 'corta' ? 0.5 : 0.93; c.fill(); c.clip();
    c.globalAlpha = 1; const rg = (s) => { s = Math.sin(s) * 43758.5453; return s - Math.floor(s); };
    c.fillStyle = scurisci(col, 0.55);                                          // i peli: puntini e trattini più scuri
    for (let i = 0; i < 900; i++) { const [x, y] = px((rg(i) - 0.5) * 1.7, rg(i * 7.3) * 1.1); c.fillRect(x, y, 3, 6 + rg(i * 3.1) * 6); }
    c.restore();
    c.strokeStyle = scurisci(col, 0.6); c.lineWidth = 5; c.globalAlpha = tipo === 'corta' ? 0.25 : 0.6; c.stroke(); c.globalAlpha = 1;
    const [mx, my] = px(0, f.boccaH ?? 0.45); c.fillStyle = scurisci(pelle, 0.9); c.beginPath(); c.ellipse(mx, my + 6, 64, 26, 0, 0, 7); c.fill();   // le labbra libere
  }
  // gli occhi
  const occhio = (s) => {
    const [x, y] = px(s * (f.distanza ?? 0.3), f.altezza ?? -0.02); const r = f.occhiR ?? 42;
    const g = f.guarda || [0, 0];
    switch (f.occhi || 'mii') {
      case 'chiusi': c.strokeStyle = nero; c.lineWidth = 12; c.beginPath(); c.arc(x, y - r * 0.5, r * 1.0, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); break;
      case 'felici': c.strokeStyle = nero; c.lineWidth = 12; c.beginPath(); c.arc(x, y + r * 0.5, r * 0.95, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); break;
      case 'neonato': {
        c.fillStyle = nero; c.beginPath(); c.ellipse(x, y, r * 0.62, r * 0.72, 0, 0, 7); c.fill();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x - r * 0.22, y - r * 0.26, r * 0.2, 0, 7); c.fill(); break;
      }
      default: {                                                                // l'occhio da cartone: bianco a mandorla, iride, pupilla, riflesso
        const rx = r * 1.05, ry = r * (f.apertura ?? 0.8);
        c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = '#FBFAF6'; c.fill(); c.clip();
        const ix = x + g[0] * r * 0.45, iy = y + g[1] * r * 0.3 + r * 0.04;
        c.fillStyle = f.iride || '#4A2E1E'; c.beginPath(); c.arc(ix, iy, r * 0.62, 0, 7); c.fill();
        c.fillStyle = nero; c.beginPath(); c.arc(ix, iy, r * 0.32, 0, 7); c.fill();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(ix - r * 0.2, iy - r * 0.24, r * 0.15, 0, 7); c.fill();
        const cala = (f.palpebra && f.palpebra[s > 0 ? 'D' : 'S']) || 0;   // la palpebra calata (Guè: l'occhio sinistro, a destra di chi guarda)
        const yl = y - ry + 2 * ry * cala;
        if (cala > 0) { c.fillStyle = scurisci(pelle, 0.93); c.beginPath(); c.moveTo(x - rx - 4, y - ry - 4); c.lineTo(x + rx + 4, y - ry - 4); c.lineTo(x + rx + 4, yl + 4); c.quadraticCurveTo(x, yl + ry * 0.22, x - rx - 4, yl + 4); c.closePath(); c.fill(); }
        c.restore();
        c.strokeStyle = nero; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0.12 * Math.PI, 0.88 * Math.PI); c.stroke();   // sotto: sottile
        if (cala > 0) { c.lineWidth = 12; c.beginPath(); c.moveTo(x - rx * 0.98, yl + 2); c.quadraticCurveTo(x, yl + ry * 0.24, x + rx * 0.98, yl + 2); c.stroke();
          c.strokeStyle = 'rgba(20,18,22,0.35)'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 1.08 * Math.PI, 1.92 * Math.PI); c.stroke(); }
        else { c.lineWidth = 12; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 1.03 * Math.PI, 1.97 * Math.PI); c.stroke(); }
        if (f.ciglia) { c.lineWidth = 6; for (const k of [0, 1]) { const a = Math.PI * (1.78 + k * 0.09) * (s > 0 ? 1 : 1); const xx = x + s * Math.abs(Math.cos(a)) * rx, yy = y - Math.abs(Math.sin(a)) * ry; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + s * 16, yy - 12 - k * 4); c.stroke(); } }
      }
    }
    if (f.sopracciglia !== false) {
      const [bx, by] = px(s * (f.distanza ?? 0.3), (f.altezza ?? -0.02) - (f.soprH ?? 0.2)); const w = r * 1.15;
      const inc = { su: -0.08, giu: 0.42, preoccupate: -0.42, grosse: 0.1, alzate: -0.25 }[f.sopracciglia || 'su'] ?? 0;
      c.strokeStyle = f.colSopr ?? nero; c.lineWidth = f.sopracciglia === 'grosse' ? 22 : 15;
      c.beginPath(); c.moveTo(bx - s * w, by - w * inc * 0.5 + 4); c.quadraticCurveTo(bx, by - 8 - (f.sopracciglia === 'alzate' ? 14 : 0), bx + s * w, by + w * inc * 0.5); c.stroke();
    }
  };
  occhio(-1); occhio(1);
  // il naso: una linea morbida a forma di J
  if (f.naso !== false) { const [nx, ny] = px(0.02, f.nasoH ?? 0.2); c.strokeStyle = 'rgba(70,36,22,0.5)'; c.lineWidth = 8;
    c.beginPath(); c.moveTo(nx + 6, ny - 44); c.quadraticCurveTo(nx + 30, ny + 4, nx + 10, ny + 16); c.quadraticCurveTo(nx - 4, ny + 22, nx - 16, ny + 12); c.stroke(); }
  // la bocca
  const [mx, my] = px(0, f.boccaH ?? 0.45); const mw = (f.boccaW ?? 52) * 1.2;
  c.strokeStyle = nero; c.lineWidth = 10;
  switch (f.bocca || 'piatta') {
    case 'sorriso': c.beginPath(); c.arc(mx, my - mw * 0.6, mw * 0.85, Math.PI * 0.25, Math.PI * 0.75); c.stroke(); break;
    case 'mezzo': c.beginPath(); c.moveTo(mx - mw * 0.55, my + 2); c.quadraticCurveTo(mx + mw * 0.1, my + 10, mx + mw * 0.6, my - 10); c.stroke(); break;   // il mezzo sorriso
    case 'aperta': case 'sorrisone': case 'urlo': case 'o': {
      const largo = f.bocca === 'sorrisone' ? mw * 1.15 : f.bocca === 'o' ? mw * 0.35 : mw * 0.7, alto = f.bocca === 'urlo' ? mw * 1.1 : f.bocca === 'o' ? mw * 0.42 : mw * (f.bocca === 'sorrisone' ? 0.75 : 0.62);
      c.beginPath();
      if (f.bocca === 'urlo' || f.bocca === 'o') c.ellipse(mx, my, largo * 0.6, alto * 0.6, 0, 0, 7);
      else { c.moveTo(mx - largo, my - alto * 0.25); c.quadraticCurveTo(mx, my - alto * 0.05, mx + largo, my - alto * 0.25); c.quadraticCurveTo(mx + largo * 0.6, my + alto * 0.95, mx, my + alto * 0.95); c.quadraticCurveTo(mx - largo * 0.6, my + alto * 0.95, mx - largo, my - alto * 0.25); }
      c.closePath(); c.fillStyle = '#7E2630'; c.fill();
      if (f.bocca === 'sorrisone') { c.save(); c.clip(); c.fillStyle = '#FBFBF6'; c.fillRect(mx - largo, my - alto * 0.4, largo * 2, alto * 0.42); c.restore(); }
      else if (f.bocca !== 'o') { c.fillStyle = '#E07A84'; c.beginPath(); c.ellipse(mx, my + alto * 0.55, largo * 0.42, alto * 0.22, 0, 0, 7); c.fill(); }
      c.lineWidth = 8; c.stroke(); break;
    }
    case 'triste': c.beginPath(); c.arc(mx, my + mw * 0.62, mw * 0.72, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); break;
    case 'ghigno': c.beginPath(); c.moveTo(mx - mw * 0.65, my - 2); c.quadraticCurveTo(mx + mw * 0.1, my + mw * 0.45, mx + mw * 0.75, my - mw * 0.3); c.stroke(); break;
    default: c.beginPath(); c.moveTo(mx - mw * 0.5, my); c.quadraticCurveTo(mx, my + 5, mx + mw * 0.5, my); c.stroke();
  }
  if (f.baffi) { c.fillStyle = f.baffi; c.globalAlpha = 0.95; c.beginPath(); const [bx, by] = px(0, (f.boccaH ?? 0.45) - 0.08);
    c.moveTo(bx - 70, by + 14); c.quadraticCurveTo(bx - 40, by - 16, bx, by - 6); c.quadraticCurveTo(bx + 40, by - 16, bx + 70, by + 14); c.quadraticCurveTo(bx, by + 2, bx - 70, by + 14); c.fill(); c.globalAlpha = 1; }
  if (f.rughe) { c.strokeStyle = 'rgba(60,34,26,0.35)'; c.lineWidth = 6;
    for (const k of [0, 1]) { const [x, y] = px(0, -0.5 - k * 0.09); c.beginPath(); c.moveTo(x - 110 + k * 20, y); c.quadraticCurveTo(x, y - 12, x + 110 - k * 20, y); c.stroke(); }
    for (const s of [-1, 1]) { const [x, y] = px(s * 0.36, 0.32); c.beginPath(); c.arc(x + s * 40, y - 30, 46, s > 0 ? Math.PI * 0.55 : Math.PI * 0.15, s > 0 ? Math.PI * 0.85 : Math.PI * 0.45); c.stroke(); } }
  if (f.occhiali) { c.strokeStyle = '#2B2A2E'; c.lineWidth = 9; for (const s of [-1, 1]) { const [x, y] = px(s * (f.distanza ?? 0.3), f.altezza ?? -0.02); c.beginPath(); c.roundRect(x - 66, y - 50, 132, 100, 26); c.stroke(); }
    const [x1, y1] = px(-0.1, f.altezza ?? -0.02), [x2] = px(0.1, 0); c.beginPath(); c.moveTo(x1 + 4, y1 - 10); c.quadraticCurveTo((x1 + x2) / 2, y1 - 26, x2 - 4, y1 - 10); c.stroke(); }
  if (f.occhialiSole) {                                                          // gli occhiali da sole (Dargen)
    for (const s of [-1, 1]) { const [x, y] = px(s * (f.distanza ?? 0.3), (f.altezza ?? -0.02) + 0.01);
      const gr = c.createLinearGradient(x, y - 60, x, y + 60); gr.addColorStop(0, '#2A2A34'); gr.addColorStop(1, '#0C0C10');
      c.fillStyle = gr; c.strokeStyle = nero; c.lineWidth = 9; c.beginPath(); c.roundRect(x - 84, y - 58, 168, 112, 40); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 8; c.beginPath(); c.moveTo(x - 50, y - 30); c.lineTo(x - 18, y - 42); c.stroke(); }
    const [x1, y1] = px(-0.12, f.altezza ?? -0.02), [x2] = px(0.12, 0); c.strokeStyle = nero; c.lineWidth = 10; c.beginPath(); c.moveTo(x1, y1 - 20); c.quadraticCurveTo((x1 + x2) / 2, y1 - 34, x2, y1 - 20); c.stroke(); }
  if (f.lacrima) { const [x, y] = px(0.36, 0.14); c.fillStyle = '#7FC8F0'; c.strokeStyle = nero; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y - 30); c.quadraticCurveTo(x + 22, y + 6, x, y + 16); c.quadraticCurveTo(x - 22, y + 6, x, y - 30); c.fill(); c.stroke(); }
}

// ---------------------------------------------------------------- le facce di partenza
const GUE = { palpebra: { D: 0.46 }, iride: '#3A2418', sopracciglia: 'su', colSopr: '#1C1612' };
export const FACCE = {
  gue_neonato: { ...GUE, occhi: 'neonato', occhiR: 40, palpebra: null, sopracciglia: false, bocca: 'o', boccaW: 40, boccaH: 0.42, guance: true, naso: false },
  gue_bimbo: { ...GUE, occhiR: 46, bocca: 'piatta', boccaW: 44 },
  gue_ragazzo: { ...GUE, occhiR: 43, bocca: 'piatta', boccaW: 48 },
  gue_giovane: { ...GUE, occhiR: 42, bocca: 'mezzo', boccaW: 52, barba: '#2A201A', barbaTipo: 'pizzetto' },
  gue_adulto: { ...GUE, occhiR: 41, bocca: 'mezzo', boccaW: 54, barba: '#241B16', barbaTipo: 'piena', sopracciglia: 'grosse' },
  gue_oggi: { ...GUE, occhiR: 41, bocca: 'mezzo', boccaW: 54, barba: '#221A15', barbaTipo: 'piena', sopracciglia: 'grosse' },
  papa: { occhiR: 36, sopracciglia: 'su', colSopr: '#6A6560', bocca: 'sorriso', boccaW: 50, occhiali: true, baffi: '#6A6560', rughe: true },
  bullo1: { occhiR: 44, sopracciglia: 'giu', colSopr: '#B8913E', bocca: 'ghigno', boccaW: 50, iride: '#3A6A9A' },
  bullo2: { occhiR: 44, sopracciglia: 'giu', colSopr: '#4A2A1A', bocca: 'sorrisone', boccaW: 48 },
  bullo3: { occhiR: 44, sopracciglia: 'giu', colSopr: '#8A3A20', bocca: 'aperta', boccaW: 46, iride: '#4A6A3A' },
  bimba1: { occhiR: 46, sopracciglia: 'su', colSopr: '#4A2E22', bocca: 'sorriso', boccaW: 40, ciglia: true, guance: true },
  bimba2: { occhiR: 46, sopracciglia: 'su', bocca: 'sorriso', boccaW: 40, ciglia: true },
  dargen_ragazzo: { occhialiSole: true, sopracciglia: 'su', colSopr: '#3A2A20', bocca: 'mezzo', boccaW: 48 },
  dargen: { occhialiSole: true, sopracciglia: 'su', colSopr: '#3A2A20', bocca: 'mezzo', boccaW: 50, barba: '#3A2A20', barbaTipo: 'corta' },
  jake_ragazzo: { occhiR: 40, sopracciglia: 'grosse', colSopr: '#5A3A22', bocca: 'mezzo', boccaW: 54, iride: '#5A7A4A' },
  jake: { occhiR: 38, sopracciglia: 'grosse', colSopr: '#4A3020', bocca: 'mezzo', boccaW: 56, barba: '#4A3020', barbaTipo: 'piena', iride: '#5A7A4A' },
  donjoe: { occhiR: 38, sopracciglia: 'su', bocca: 'piatta', boccaW: 50, barba: '#2A221C', barbaTipo: 'corta' },
  harsh: { occhiR: 38, sopracciglia: 'su', bocca: 'sorriso', boccaW: 50, barba: '#2A221C', barbaTipo: 'pizzetto' },
  marracash: { occhiR: 39, sopracciglia: 'grosse', bocca: 'piatta', boccaW: 52, barba: '#18130F', barbaTipo: 'piena' },
  fedez: { occhiR: 40, sopracciglia: 'su', colSopr: '#8A7040', bocca: 'mezzo', boccaW: 50, iride: '#4A6A8A' },
  jax: { occhiR: 38, sopracciglia: 'su', colSopr: '#8A8580', bocca: 'ghigno', boccaW: 52, barba: '#8A8580', barbaTipo: 'pizzetto' },
  sfera: { occhiR: 40, sopracciglia: 'su', colSopr: '#2A221C', bocca: 'piatta', boccaW: 48 },
  elettra: { occhiR: 44, sopracciglia: 'alzate', colSopr: '#9A6A50', bocca: 'sorrisone', boccaW: 46, ciglia: true, guance: true },
  geolier: { occhiR: 40, sopracciglia: 'su', bocca: 'sorriso', boccaW: 50, barba: '#141210', barbaTipo: 'corta' },
  luche: { occhiR: 38, sopracciglia: 'grosse', bocca: 'piatta', boccaW: 50, barba: '#141210', barbaTipo: 'piena' },
  gigi: { occhiR: 38, sopracciglia: 'su', colSopr: '#4A4440', bocca: 'sorriso', boccaW: 54, rughe: true },
  elodie: { occhiR: 44, sopracciglia: 'su', colSopr: '#1C1612', bocca: 'sorriso', boccaW: 44, ciglia: true },
  lazza: { occhiR: 40, sopracciglia: 'su', bocca: 'mezzo', boccaW: 50, barba: '#141210', barbaTipo: 'pizzetto' },
  intervistatrice: { occhiR: 40, sopracciglia: 'su', colSopr: '#141210', bocca: 'piatta', boccaW: 44, ciglia: true },
  gente_a: { occhiR: 40, sopracciglia: 'su', bocca: 'sorriso', boccaW: 50 },
  gente_b: { occhiR: 42, sopracciglia: 'su', bocca: 'sorriso', boccaW: 44, ciglia: true },
  gente_c: { occhiR: 40, sopracciglia: 'su', bocca: 'aperta', boccaW: 46 },
};

// ---------------------------------------------------------------- tubi (maniche, braccia, gambe)
function tubo(punti, r) {
  const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(curva, 20, r, 10, false);
}
// la manica vera (4/12): più larga sulla spalla e stretta al polso, le pieghe dentro il gomito (più fitte quanto più il braccio è
// piegato), la stoffa che si accumula sul polso, il polsino a coste, gli spicchi del piumino, la banda della tuta sul lato di fuori.
// punti = [inizio, spalla, gomito, polso]; o.fino < 1: la manica corta (si ferma lì, con l'orlo); o.fuori = verso dove sta il fuori
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function manica(punti, r, o = {}) {
  const V = punti.map((p) => new THREE.Vector3(...p));
  let curva = new THREE.CatmullRomCurve3(V, false, 'centripetal');
  const fino = o.fino ?? 1, corta = fino < 1, fine = corta ? fino : (o.accorcia ?? 1);   // accorcia: la manica lunga finisce prima (l'orologio)
  const L1 = V[0].distanceTo(V[1]) + V[1].distanceTo(V[2]), L = L1 + V[2].distanceTo(V[3]);
  const ue = L1 / L;                                                       // dove sta il gomito lungo la manica (0..1)
  if (fine < 1) { const n = corta ? 10 : 30, pts = []; for (let i = 0; i <= n; i++) pts.push(curva.getPointAt((i / n) * fine)); curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); }
  const xxl = corta && (o.larga ?? 1) >= 1.1;                             // la manica della maglietta XXL: larga, con le pieghe, che pende
  const NS = corta ? (xxl ? 20 : 16) : 96, NR = xxl ? 24 : 16;           // fitto: le pieghe sono larghe un centimetro
  const geo = new THREE.TubeGeometry(curva, NS, r, NR, false);
  const pos = geo.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  // il dentro del gomito e quanto è piegato
  const a = V[1].clone().sub(V[2]).normalize(), b = V[3].clone().sub(V[2]).normalize();
  const dentro = a.clone().add(b); const piega = Math.min(1, Math.max(0.15, 1 - (-a.dot(b))) * 1.4); if (dentro.lengthSq() > 1e-6) dentro.normalize();
  const seme = o.seme ?? 0, rnd = (k) => { const s = Math.sin(k * 12.9898 + seme * 78.233) * 43758.5453; return s - Math.floor(s); };
  const giu = new THREE.Vector3(0, -1, 0), tg = new THREE.Vector3(), pend = new THREE.Vector3();
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, uu = u * fine; curva.getPointAt(u, c);
    let k = (o.larga ?? 1) * (1.05 - 0.11 * uu);
    if (xxl) k = (o.larga ?? 1) * (1.04 + 0.16 * u * u);                  // si allarga verso l'apertura
    if (o.trapunta) k += 0.075 * Math.sqrt(Math.abs(Math.sin(Math.PI * uu * o.trapunta)));
    if (corta) k += 0.05 * Math.exp(-(((u - 0.94) / 0.05) ** 2));        // l'orlo della manica corta
    if (xxl) {                                                             // la stoffa in più pende verso il basso (se il braccio non è giù dritto)
      curva.getTangentAt(u, tg); pend.copy(giu).addScaledVector(tg, -giu.dot(tg));
      pend.multiplyScalar(r * (k - 0.62) * 0.55 * u);
    } else pend.set(0, 0, 0);
    for (let j = 0; j <= NR; j++) {
      const idx = i * (NR + 1) + j; v.fromBufferAttribute(pos, idx).sub(c);
      let kk = k;
      if (xxl) { const an = (j / NR) * Math.PI * 2; kk += (0.25 + 0.75 * u) * (0.075 * Math.cos(3 * an + seme * 1.7) + 0.035 * Math.cos(5 * an + 0.6 + seme)); }
      if (!corta && o.pieghe !== false) {
        const d = v.clone().normalize(), inn = Math.max(0, d.dot(dentro));
        const tilt = (d.x * (rnd(1) - 0.5) + d.z * (rnd(2) - 0.5)) * 0.04;   // le pieghe un po' storte
        kk += piega * inn * (0.09 * Math.exp(-(((uu + tilt - ue + 0.035) / 0.022) ** 2)) + 0.07 * Math.exp(-(((uu + tilt - ue - 0.03) / 0.02) ** 2)));
        kk += (0.4 + 0.6 * inn) * 0.05 * Math.exp(-(((uu - tilt - ue + 0.11) / 0.03) ** 2));
        kk += 0.055 * Math.exp(-(((uu + tilt - 0.86) / 0.022) ** 2)) + 0.045 * Math.exp(-(((uu - tilt - 0.91) / 0.018) ** 2));   // sul polso
        if (o.polsino) kk *= 1 - 0.14 * sm(0.935, 0.955, uu);
      }
      v.multiplyScalar(kk).add(c).add(pend); pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal;                                       // la cucitura del tubo: le due copie dello stesso punto con la stessa normale
  for (let i = 0; i <= NS; i++) {
    const a = i * (NR + 1), b = a + NR;
    v.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, v.x, v.y, v.z); nor.setXYZ(b, v.x, v.y, v.z);
  }
  if (o.striscia && o.fuori) {                                             // la banda della tuta: i triangoli del lato di fuori in un gruppo a parte
    const fuori = new THREE.Vector3(...o.fuori).normalize(), sel = new Set();
    curva.getPointAt(0.3, c); const t0 = curva.getTangentAt(0.3);
    let best = -2, jb = 0;
    for (let j = 0; j < NR; j++) { v.fromBufferAttribute(pos, Math.round(NS * 0.3) * (NR + 1) + j).sub(c); v.addScaledVector(t0, -v.dot(t0)).normalize(); const d = v.dot(fuori); if (d > best) { best = d; jb = j; } }
    for (const dj of [-1, 0]) sel.add((jb + dj + NR) % NR);             // due colonne: una banda larga un ottavo del giro
    const idx = geo.index.array, A = [], B = [];
    for (let t = 0; t < idx.length; t += 3) { const j = Math.min(idx[t] % (NR + 1), idx[t + 1] % (NR + 1), idx[t + 2] % (NR + 1)); (sel.has(j) ? B : A).push(idx[t], idx[t + 1], idx[t + 2]); }
    geo.setIndex([...A, ...B]); geo.clearGroups(); geo.addGroup(0, A.length, 0); geo.addGroup(A.length, B.length, 1);
  }
  return geo;
}

// l'orologio (4/12 sera, «orologio e anelli»): il cinturino attorno al polso e la cassa tonda dal lato di fuori, una superficie
// sola (la cassa è il cinturino che si gonfia); il quadrante (chiaro dal 5/12) è un gruppo a parte. Niente marche.
function orologio(pg, pm, raggio, fuori, avanti) {
  const a = new THREE.Vector3(...pg), b = new THREE.Vector3(...pm), dir = b.clone().sub(a).normalize();
  const c = b.clone().addScaledVector(dir, avanti);
  const f = new THREE.Vector3(...fuori); f.addScaledVector(dir, -f.dot(dir)).normalize();
  const g2 = new THREE.Vector3().crossVectors(dir, f).normalize();
  // (5/12) la cassa più grande (10,5 mm di raggio) e il quadrante chiaro un po' incassato dentro la lunetta d'oro: prima era un
  // tondo scuro che sembrava un buco sul polso
  const RC = 0.0105, NS = 22, NR = 64, W = 0.013, pos = [], dcs = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS - 0.5, x = t * RC * 2.3;                             // la cassa è più alta del cinturino
    for (let j = 0; j <= NR; j++) {
      const an = (j / NR) * Math.PI * 2, arc = an > Math.PI ? an - 2 * Math.PI : an;
      const dc = Math.hypot((arc * raggio) / RC, x / RC);
      const cassa = 0.0052 * Math.min(1, Math.max(0, (1 - dc) / 0.2)) ** 0.6 - (dc < 0.7 ? 0.0008 : 0);
      const band = Math.abs(x) < W / 2 ? 1 - Math.min(1, (Math.abs(x) / (W / 2)) ** 8) : 0;
      const rr = raggio - 0.0012 + 0.0032 * Math.max(band, dc < 1 ? 1 : 0) + cassa;
      const p = c.clone().addScaledVector(dir, x).addScaledVector(f, Math.cos(an) * rr).addScaledVector(g2, Math.sin(an) * rr);
      pos.push(p.x, p.y, p.z); dcs.push(dc);
    }
  }
  const A0 = [], A1 = [];
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) {
    const A = i * (NR + 1) + j, B = A + NR + 1, q = [A, A + 1, B, B, A + 1, B + 1];   // (5/12) girati verso fuori: prima le facce guardavano dentro e il contorno copriva tutto
    (Math.max(dcs[A], dcs[B], dcs[A + 1], dcs[B + 1]) < 0.72 ? A1 : A0).push(...q);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex([...A0, ...A1]); geo.addGroup(0, A0.length, 0); geo.addGroup(A0.length, A1.length, 1); geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- il pupazzo
// posa(o):
//   o.faccia = {...}            la faccia (si aggiunge a quella di partenza)
//   o.testa = [x, y, z]         rotazione della testa (radianti)
//   o.braccia = { S|D: { gomito: [dx,dy,dz], mano: [dx,dy,dz], giro, forma } }   in metri dalla spalla (lato S = x negativo, dx verso fuori)
//               forma = aperta | pugno | indice | artiglio | presa
//   o.seduto = true             da seduto: cosce in avanti, stinchi giù
//   o.chino = [x, z]            il busto si piega in avanti / di lato (radianti, perno sulle anche)
//   o.passo = -1..1             le gambe mentre cammina (pantaloni del passo e scarpe avanti/indietro)
const FORME = ['aperta', 'pugno', 'indice', 'artiglio', 'presa'];
export async function pupazzo(nome, { faccia: facciaBase = null, colori = null } = {}) {
  const D = await dati(), S = D.scheletri[nome]; if (!S) throw new Error('personaggio mancante: ' + nome);
  const g = new THREE.Group(); g.name = nome;
  const F0 = { ...(FACCE[nome] || {}), ...(facciaBase || {}), pelle: S.pelle };
  const ov = S.ovale || [0.94, 1.14, 0.97], R = S.R, sp = 0.0036;
  // la testa
  const testa = new THREE.Group();
  const geoT = new THREE.SphereGeometry(R, 64, 48); geoT.scale(...ov);
  const corpoT = conContorno(geoT, pelleMat(S.pelle), R * 0.035); corpoT.children[0].receiveShadow = false; testa.add(corpoT);
  const tela = document.createElement('canvas'); tela.width = tela.height = TELA; const ctx = tela.getContext('2d');
  const tex = new THREE.CanvasTexture(tela); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const geoF = new THREE.SphereGeometry(R * 1.004, 64, 48, Math.PI / 2 - PH, 2 * PH, Math.PI / 2 - TH, 2 * TH); geoF.scale(...ov);
  const viso = new THREE.Mesh(geoF, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  viso.renderOrder = 2; testa.add(viso);
  let facciaOra = '';
  const faccia = (f) => { const k = JSON.stringify(f); if (k === facciaOra) return; facciaOra = k; disegnaFaccia(ctx, f); tex.needsUpdate = true; };
  faccia(F0);
  const pezzi = {};
  if (S.neonato) {                                                     // il neonato: la testa sopra il fagotto, niente braccia e gambe
    testa.position.set(...S.testa); g.add(testa);
    for (const pz of S.pezzi) { const info = D.pezzi[pz], m = conContorno(await geometria(pz), materialePezzo(pz, info.colore, info), sp); g.add(m); pezzi[pz.slice(nome.length + 1)] = m; }
    const posa = (o = {}) => { faccia({ ...F0, ...(o.faccia || {}) }); testa.rotation.set(...(o.testa || [0, 0, 0])); };
    const dove = (ob) => { g.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(ob.matrixWorld); };
    return { g, testa, posa, faccia, S, pezzi, dove, occhi: () => dove(testa), mani: {} };
  }
  const busto = new THREE.Group(); busto.position.y = S.seduto.fondo + 0.04; g.add(busto);      // perno del busto: le anche
  const sopra = new THREE.Group(); sopra.position.y = -busto.position.y; busto.add(sopra);
  testa.position.set(...S.testa); sopra.add(testa);
  // il collo
  if (S.collo) {
    const geoC = new THREE.CylinderGeometry(R * 0.3, R * 0.33, S.collo[1] - S.collo[0], 20, 1, true);
    const collo = conContorno(geoC, pelleMat(S.pelle), sp * 0.8); collo.position.set(0, (S.collo[0] + S.collo[1]) / 2, -R * 0.08); sopra.add(collo);
  }
  // capelli, vestiti, scarpe (già al loro posto nello spazio del personaggio; capelli e cappelli li porto nello spazio della testa)
  let coloreMaglia = '#888';
  for (const pz of S.pezzi) {
    const info = D.pezzi[pz], geo = await geometria(pz);
    const col = (colori && colori[pz.slice(nome.length + 1)]) || info.colore;
    const mat = materialePezzo(pz, col, info);
    if (pz.endsWith('_maglia')) coloreMaglia = col;
    const fine = pz.endsWith('_catena') || pz.endsWith('_pettorina');
    const m = conContorno(geo, mat, pz.endsWith('_capelli') || pz.endsWith('_cappello') ? sp * 0.85 : fine ? sp * 0.45 : sp);
    pezzi[pz.slice(nome.length + 1)] = m;
    if (pz.endsWith('_capelli') || pz.endsWith('_cappello')) { m.position.set(-S.testa[0], -S.testa[1], -S.testa[2]); testa.add(m); }
    else if (pz.endsWith('_maglia') || pz.endsWith('_pettorina') || pz.endsWith('_catena') || pz.endsWith('_cuffie')) sopra.add(m);
    else g.add(m);
  }
  const colSotto = (colori && colori.sotto) || D.pezzi[nome + '_seduto'].colore;
  const sedutoGeo = await geometria(nome + '_seduto');
  const passi = S.cammina ? { 0: null, 1: await geometria(nome + '_passoA'), [-1]: await geometria(nome + '_passoB') } : null;
  pezzi.seduto = conContorno(sedutoGeo, materialePezzo(nome + '_seduto', colSotto, D.pezzi[nome + '_seduto']), sp); pezzi.seduto.visible = false; g.add(pezzi.seduto);
  // le mani (una geometria per forma), della grandezza del personaggio
  const nomeMano = S.anelli ? 'mano_anelli' : 'mano';                   // con gli anelli d'oro (4/12 sera): un gruppo a parte della mano
  const geoM = {}; for (const f of FORME) geoM[f] = await geometria(nomeMano + (f === 'aperta' ? '' : '_' + f));
  const scalaMano = (S.mano || 0.024) / 0.024;
  const mani = {}, matPelle = pelleMat(S.pelle), matOro = matStoffa('oro', (S.orologio && S.orologio.colore) || '#E3B43F');
  const matMano = S.anelli ? [matPelle, matOro] : matPelle;
  for (const lato of ['S', 'D']) { const m = conContorno(geoM.aperta, matMano, sp * 0.7); m.children[0].castShadow = false; sopra.add(m); mani[lato] = m; }
  const matOrologio = [matOro, matStoffa('quadrante', '#EFE8D4')];                 // (5/12) il quadrante color crema: si legge come orologio
  const forma = (lato, f) => { const m = mani[lato]; const gg = geoM[f] || geoM.aperta; m.children[0].geometry = gg; m.children[1].geometry = gg; };
  const tubi = new THREE.Group(); sopra.add(tubi);
  // le maniche: la stoffa della maglia (o quella detta in S.manica), la banda della tuta in un materiale a parte
  const M = S.manica || null, infoMaglia = D.pezzi[nome + '_maglia'] || {};
  const matManica0 = M ? matStoffa(M.stoffa || infoMaglia.stoffa || 'tela', coloreMaglia) : materialePezzo(nome + '_maglia', coloreMaglia);
  const matManica = M && M.strisce ? [matManica0, matStoffa(M.strisce.stoffa || 'nylon', M.strisce.colore)] : matManica0;
  const lun = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const scarpaRiposo = {};
  for (const lato of ['S', 'D']) if (pezzi['scarpa' + lato]) scarpaRiposo[lato] = pezzi['scarpa' + lato].position.clone();
  function posa(o = {}) {
    faccia({ ...F0, ...(o.faccia || {}) });
    testa.rotation.set(...(o.testa || [0, 0, 0]));
    busto.rotation.set((o.chino && o.chino[0]) || 0, 0, (o.chino && o.chino[1]) || 0);
    for (const c of tubi.children) c.geometry.dispose();
    tubi.clear();
    for (const [lato, s] of [['S', -1], ['D', 1]]) {
      const sp0 = [s * S.braccio[0], S.braccio[1], S.braccio[2]];
      const b = (o.braccia && o.braccia[lato]) || {};
      const rip = S.riposo;
      const gom = b.gomito || rip.gomito, man = b.mano || rip.mano;
      const pg = [sp0[0] + s * gom[0], sp0[1] + gom[1], sp0[2] + gom[2]], pm = [sp0[0] + s * man[0], sp0[1] + man[1], sp0[2] + man[2]];
      const pts = [[sp0[0] - s * S.rm * 0.4, sp0[1] + S.rm * 0.2, sp0[2]], sp0, pg, pm];
      if (S.maniche === 'corte') {                                       // il braccio nudo color pelle sotto la manica corta
        const geo = tubo([sp0, pg, pm], S.rm * 0.5);
        const t = conContorno(geo, matPelle, sp * 0.8); tubi.add(t.children[0], t.children[1]);
        if (M && M.corta) {                                              // la manica corta che segue il braccio (fin dove arriva: M.corta del braccio)
          const L0 = lun(pts[0], pts[1]), L1 = lun(sp0, pg), L2 = lun(pg, pm);
          const geoC = manica(pts, S.rm * 0.86, { larga: M.larga, fino: (L0 + L1 * M.corta) / (L0 + L1 + L2), seme: s });
          const c = conContorno(geoC, matManica0, sp); tubi.add(c.children[0], c.children[1]);
        }
      } else if (M) {                                                    // la manica vera: pieghe al gomito, polsino, spicchi, banda
        const conOrologio = S.orologio && S.orologio.lato === lato;      // dal lato dell'orologio la manica finisce un dito prima e si vede il polso
        const geo = manica(pts, S.rm * 0.86, { larga: M.larga, polsino: M.polsino, trapunta: M.trapunta, striscia: !!M.strisce, fuori: [s, 0, 0], seme: s + 2, accorcia: conOrologio ? 0.962 : 1 });
        const t = conContorno(geo, matManica, sp); tubi.add(t.children[0], t.children[1]);
        if (conOrologio) {
          const d = new THREE.Vector3(...pm).sub(new THREE.Vector3(...pg)).normalize(), p0 = new THREE.Vector3(...pm).addScaledVector(d, -0.024);
          const w = conContorno(tubo([p0.toArray(), pm], S.rm * 0.36), matPelle, sp * 0.8); tubi.add(w.children[0], w.children[1]);
        }
      } else {                                                           // (i dati di prima) la manica: un tubo che segue il braccio
        const geo = tubo(pts, S.rm * 0.86);
        const t = conContorno(geo, matManica, sp); tubi.add(t.children[0], t.children[1]);
      }
      if (S.orologio && S.orologio.lato === lato) {                     // l'orologio sul polso (sulla pelle, appena dopo la manica)
        const corte = S.maniche === 'corte';
        const geoO = orologio(pg, pm, corte ? S.rm * 0.5 : S.rm * 0.36, [s, 0, 0.45], corte ? -0.011 : -0.007);
        const w = conContorno(geoO, matOrologio, sp * 0.45); tubi.add(w.children[0], w.children[1]);
      }
      const m = mani[lato]; m.position.set(...pm);
      forma(lato, b.forma || 'aperta');
      const giu = new THREE.Vector3(...pm).sub(new THREE.Vector3(...pg)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), giu);
      m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (b.giro ?? -s * 1.35)));
      m.scale.set((s < 0 ? -1 : 1) * scalaMano, scalaMano, scalaMano);
    }
    // gambe e scarpe
    const seduto = !!o.seduto, Sd = S.seduto;
    if (pezzi.sotto) pezzi.sotto.visible = !seduto; pezzi.seduto.visible = seduto;
    const fase = passi && o.passo !== undefined && !seduto ? (o.passo > 0.35 ? 1 : o.passo < -0.35 ? -1 : 0) : 0;
    if (passi && pezzi.sotto) { if (!passi[0]) passi[0] = pezzi.sotto.children[0].geometry; const gg = passi[fase]; pezzi.sotto.children[0].geometry = gg; pezzi.sotto.children[1].geometry = gg; }
    for (const [lato, s] of [['S', -1], ['D', 1]]) {
      const sc = pezzi['scarpa' + lato]; if (!sc) continue;
      sc.position.copy(scarpaRiposo[lato]); if (fase) sc.position.z += -s * fase * 0.075;
      if (seduto) sc.position.z += Sd.coscia;
    }
  }
  posa({});
  // dove sono, nello spazio del mondo, la mano e la testa (dopo la posa): per attaccarci gli oggetti, per le etichette e le inquadrature
  const dove = (ob) => { g.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(ob.matrixWorld); };
  const cima = () => { g.updateMatrixWorld(true); return testa.localToWorld(new THREE.Vector3(0, R * ov[1] * 1.25, 0)); };
  return { g, testa, posa, faccia, S, mani, pezzi, busto, dove, cima, occhi: () => dove(testa) };
}
