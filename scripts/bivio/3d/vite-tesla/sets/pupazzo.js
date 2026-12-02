// pupazzo.js: i pupazzetti del video su Tesla (copia di taxi-scheda/sets/pupazzo.js: stessi pupazzetti del taxi, stile del video B).
// In più: la camicia col papillon, il grembiule e il cappotto; i baffi in scala (baffiS) e le basette (favoriti); le facce dei personaggi nuovi.
// Testa tonda bianca col contorno nero e la faccia disegnata su tela (espressioni da fumetto), capelli/vestiti/scarpe/mani da
// personaggi/pupazzi.py (ognuno una superficie sola), braccia e gambe a stecchino rifatte a ogni posa. Ombreggiatura a gradini
// morbidi (toon) e contorno nero a guscio rovesciato.
//
//   const P = await pupazzo('tu');  scene.add(P.g);  P.posa({ braccia: {...}, faccia: {...} });
import * as THREE from 'three';
import { pbr, T } from './look.js';

const BASE = new URL('../personaggi/dati/', import.meta.url).href;
let DATI = null;
const CACHE = {};
async function dati() { if (!DATI) DATI = await (await fetch(BASE + 'pezzi.json')).json(); return DATI; }
async function geometria(nome) {
  if (CACHE[nome]) return CACHE[nome];
  const D = await dati(), p = D.pezzi[nome], buf = await (await fetch(BASE + nome + '.bin')).arrayBuffer();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, 0, p.v * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.v * 12, p.v * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, p.v * 20, p.t * 3), 1));
  g.computeVertexNormals();
  return (CACHE[nome] = g);
}

// ---------------------------------------------------------------- materiali
let GRAD = null, GRADV = [70, 120, 170, 215, 255];
function gradini() {
  if (GRAD) return GRAD;
  const d = new Uint8Array(GRADV.flatMap((v) => [v, v, v, 255]));
  GRAD = new THREE.DataTexture(d, 5, 1, THREE.RGBAFormat); GRAD.minFilter = GRAD.magFilter = THREE.LinearFilter; GRAD.needsUpdate = true;
  return GRAD;
}
// i gradini dell'ombreggiatura (5 valori 0-255; i primi due sono il lato in ombra): la scheda usa quelli chiari, l'episodio di notte
// quelli scuri. Va chiamata prima di creare i materiali, o cambia anche quelli già fatti.
export function impostaGradini(v) {
  GRADV = v; if (!GRAD) return;
  const d = GRAD.image.data; v.forEach((x, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = x; }); GRAD.needsUpdate = true;
}
// dal 2/12 (v2, «graficamente voglio di più») i materiali non sono più a gradini: ombreggiatura morbida (look.js), le texture si
// aggiungono dove servono con pbr(); toon() resta col suo nome perché la usano tutti i set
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

// ---------------------------------------------------------------- i materiali dei pezzi (v2): stoffa con la trama, capelli a ciocche, cuoio lucido
function materialePezzo(pz, col) {
  if (pz.includes('capelli')) return pbr(col, { tex: T.capelli(), scala: 9, bump: 0.8, rough: 0.55 });
  if (pz.includes('cappello')) return pbr(col, { tex: T.lana('#E0E0E0'), scala: 8, bump: 0.4, rough: 0.95 });
  if (pz.includes('scarpa')) return pbr(col, { tex: T.pelle('#D0D0D0'), scala: 12, bump: 0.3, rough: 0.28, env: 0.6 });
  if (pz.endsWith('_pettorina')) return pbr(col, { tex: T.stoffa('#F0F0F0'), scala: 8, bump: 0.2 });
  if (pz.endsWith('_papillon')) return pbr(col, { tex: T.lana('#D0D0D0'), scala: 20, bump: 0.3, rough: 0.6 });
  if (pz.endsWith('_grembiule')) return pbr(col, { tex: T.stoffa('#F0F0F0'), scala: 6, bump: 0.25 });
  if (pz.endsWith('_cappotto')) return pbr(col, { tex: T.lana('#D8D8D8'), scala: 6, bump: 0.35, rough: 1 });
  return pbr(col, { tex: T.stoffa('#D8D8D8'), scala: 6, bump: 0.3, rough: 0.92 });
}

// ---------------------------------------------------------------- la faccia (tela sulla calotta davanti della testa)
// La calotta copre ±1,2 rad in orizzontale e ±1,15 rad in verticale attorno al davanti: un punto (a, b) in radianti
// (a verso sinistra di chi guarda negativo, b in giù positivo) sta sulla tela in px = ((a + 1.2) / 2.4, (b + 1.15) / 2.3) × 1024.
const TELA = 1024, PH = 1.2, TH = 1.15;
const px = (a, b) => [((a + PH) / (2 * PH)) * TELA, ((b + TH) / (2 * TH)) * TELA];
export function disegnaFaccia(c, f) {
  c.clearRect(0, 0, TELA, TELA); c.lineCap = 'round'; c.lineJoin = 'round';
  const nero = '#121114', L = 22;
  const occhio = (s) => {
    const [x, y] = px(s * (f.distanza ?? 0.34), f.altezza ?? -0.08); const r = (f.occhiR ?? 36);
    c.strokeStyle = nero; c.fillStyle = nero; c.lineWidth = L;
    switch (f.occhi) {
      case 'felici': c.beginPath(); c.arc(x, y + r * 0.6, r * 1.15, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); break;
      case 'chiusi': c.beginPath(); c.moveTo(x - r * 1.1, y); c.lineTo(x + r * 1.1, y); c.stroke(); break;
      case 'piccoli': c.beginPath(); c.arc(x + (f.guarda ? f.guarda[0] : 0) * r * 0.6, y + (f.guarda ? f.guarda[1] : 0) * r * 0.5, r * 0.55, 0, 7); c.fill(); break;
      case 'spalancati':
        c.fillStyle = '#FBFBF8'; c.beginPath(); c.arc(x, y, r * 1.55, 0, 7); c.fill(); c.lineWidth = L * 0.8; c.stroke();
        c.fillStyle = nero; c.beginPath(); c.arc(x + s * r * 0.1 + (f.guarda ? f.guarda[0] : 0) * r * 0.8, y + r * 0.1 + (f.guarda ? f.guarda[1] : 0) * r * 0.6, r * 0.5, 0, 7); c.fill(); break;
      case 'x': for (const k of [1, -1]) { c.beginPath(); c.moveTo(x - r, y - k * r); c.lineTo(x + r, y + k * r); c.stroke(); } break;
      default: {
        const gx = (f.guarda ? f.guarda[0] : 0) * r * 0.9, gy = (f.guarda ? f.guarda[1] : 0) * r * 0.7;
        c.beginPath(); c.arc(x + gx, y + gy, r, 0, 7); c.fill();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x + gx - r * 0.35, y + gy - r * 0.38, r * 0.3, 0, 7); c.fill();
      }
    }
    if (f.sopracciglia) {
      const [bx, by] = px(s * (f.distanza ?? 0.34), (f.altezza ?? -0.08) - (f.soprH ?? 0.22)); const w = r * 1.35;
      const inc = { su: 0.0, giu: 0.45, preoccupate: -0.4, grosse: 0.55 }[f.sopracciglia] ?? 0;
      c.strokeStyle = f.colSopr ?? nero; c.lineWidth = f.sopracciglia === 'grosse' ? L * 2.4 : L;
      c.beginPath(); c.moveTo(bx - s * w, by - w * inc * 0.5); c.lineTo(bx + s * w, by + w * inc * 0.5 * (f.sopracciglia === 'grosse' ? 1.1 : 1)); c.stroke();
    }
  };
  occhio(-1); occhio(1);
  const [mx, my] = px(0, f.boccaH ?? 0.27); const mw = (f.boccaW ?? 70) * 1.35;
  c.strokeStyle = nero; c.lineWidth = L;
  switch (f.bocca) {
    case 'sorriso': c.beginPath(); c.arc(mx, my - mw * 0.55, mw * 0.85, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); break;
    case 'aperta': case 'sorrisone': case 'urlo': {
      const largo = f.bocca === 'sorrisone' ? mw * 2.0 : mw * 0.95, alto = f.bocca === 'urlo' ? mw * 1.3 : mw * (f.bocca === 'sorrisone' ? 0.95 : 0.85);
      c.beginPath();
      if (f.bocca === 'urlo') c.ellipse(mx, my, largo * 0.6, alto * 0.6, 0, 0, 7);
      else { c.moveTo(mx - largo, my - alto * 0.25); c.quadraticCurveTo(mx, my - alto * 0.05, mx + largo, my - alto * 0.25); c.quadraticCurveTo(mx + largo * 0.6, my + alto * 0.95, mx, my + alto * 0.95); c.quadraticCurveTo(mx - largo * 0.6, my + alto * 0.95, mx - largo, my - alto * 0.25); }
      c.closePath(); c.fillStyle = '#8E1F2A'; c.fill();
      if (f.bocca === 'sorrisone') {                                          // troppi denti
        c.save(); c.clip(); c.fillStyle = '#FBFBF6'; c.fillRect(mx - largo, my - alto * 0.4, largo * 2, alto * 0.42);
        c.strokeStyle = nero; c.lineWidth = 5; for (let k = -5; k <= 5; k++) { c.beginPath(); c.moveTo(mx + k * largo * 0.18, my - alto * 0.4); c.lineTo(mx + k * largo * 0.18, my + alto * 0.02); c.stroke(); }
        c.restore();
      } else { c.fillStyle = '#E86C7A'; c.beginPath(); c.ellipse(mx, my + alto * 0.55, largo * 0.45, alto * 0.25, 0, 0, 7); c.fill(); }
      c.lineWidth = L; c.stroke(); break;
    }
    case 'piatta': c.beginPath(); c.moveTo(mx - mw * 0.6, my); c.lineTo(mx + mw * 0.6, my); c.stroke(); break;
    case 'triste': c.beginPath(); c.arc(mx, my + mw * 0.6, mw * 0.75, Math.PI * 1.22, Math.PI * 1.78); c.stroke(); break;
    case 'ondulata': c.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24; const x = mx - mw * 0.75 + t * mw * 1.5, y = my + Math.sin(t * Math.PI * 4) * 10; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); break;
    case 'ghigno': c.beginPath(); c.moveTo(mx - mw * 0.7, my - 4); c.quadraticCurveTo(mx + mw * 0.1, my + mw * 0.55, mx + mw * 0.8, my - mw * 0.35); c.stroke(); break;
  }
  if (f.baffi) {
    const [bx, by] = px(0, (f.boccaH ?? 0.27) - 0.12); c.fillStyle = f.baffi; c.strokeStyle = nero; c.lineWidth = 8;
    c.save(); c.translate(bx, by); c.scale(f.baffiS ?? 1, (f.baffiS ?? 1) * 0.9 + 0.1); c.translate(-bx, -by);
    c.beginPath(); c.moveTo(bx, by - 6);
    c.bezierCurveTo(bx + 40, by - 34, bx + 120, by - 20, bx + 135, by + 22); c.bezierCurveTo(bx + 90, by + 8, bx + 40, by + 18, bx, by + 12);
    c.bezierCurveTo(bx - 40, by + 18, bx - 90, by + 8, bx - 135, by + 22); c.bezierCurveTo(bx - 120, by - 20, bx - 40, by - 34, bx, by - 6);
    c.fill(); c.stroke(); c.restore();
  }
  if (f.favoriti) { c.fillStyle = f.favoriti; c.strokeStyle = nero; c.lineWidth = 7;          // le basette folte (Westinghouse)
    for (const s of [-1, 1]) { const [x, y] = px(s * 0.86, 0.12); c.beginPath(); c.ellipse(x, y, 62, 150, s * 0.12, 0, 7); c.fill(); c.stroke(); } }
  if (f.rughe) { c.strokeStyle = 'rgba(30,28,32,0.55)'; c.lineWidth = 7;                           // le rughe della fronte e sotto gli occhi
    for (const k of [0, 1]) { const [x, y] = px(0, -0.5 - k * 0.1); c.beginPath(); c.moveTo(x - 120 + k * 20, y); c.quadraticCurveTo(x, y - 14, x + 120 - k * 20, y); c.stroke(); }
    for (const s of [-1, 1]) { const [x, y] = px(s * (f.distanza ?? 0.34), (f.altezza ?? -0.08) + 0.13); c.beginPath(); c.arc(x, y - 20, 40, Math.PI * 0.25, Math.PI * 0.75); c.stroke(); } }
  if (f.barba) { c.fillStyle = 'rgba(40,38,44,0.55)'; const rg = (s) => { s = Math.sin(s) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < 420; i++) { const a = (rg(i) - 0.5) * 1.5, b = 0.12 + rg(i * 7.3) * 0.55; if (Math.abs(a) < 0.25 && b < 0.42 && b > 0.26) continue; const [x, y] = px(a, b); c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); } }
  if (f.cicatrice) { const [x, y] = px(f.cicatrice, -0.32); c.strokeStyle = '#B4646A'; c.lineWidth = 9; c.beginPath(); c.moveTo(x - 10, y - 50); c.lineTo(x + 18, y + 85); c.stroke();
    c.lineWidth = 6; for (const t of [0.25, 0.5, 0.75]) { const yy = y - 50 + t * 135, xx = x - 10 + t * 28; c.beginPath(); c.moveTo(xx - 16, yy - 4); c.lineTo(xx + 16, yy + 4); c.stroke(); } }
  if (f.occhiali) { c.strokeStyle = '#2B2A2E'; c.lineWidth = 9; for (const s of [-1, 1]) { const [x, y] = px(s * (f.distanza ?? 0.34), f.altezza ?? -0.08); c.beginPath(); c.arc(x, y, 70, 0, 7); c.stroke(); }
    const [x1, y1] = px(-0.12, f.altezza ?? -0.08), [x2] = px(0.12, 0); c.beginPath(); c.moveTo(x1 + 6, y1 - 6); c.quadraticCurveTo((x1 + x2) / 2, y1 - 22, x2 - 6, y1 - 6); c.stroke(); }
  if (f.goccia) { const [x, y] = px(0.55, -0.4); c.fillStyle = '#6EC3F0'; c.strokeStyle = nero; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y - 74); c.quadraticCurveTo(x + 54, y + 10, x, y + 36); c.quadraticCurveTo(x - 54, y + 10, x, y - 74); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(x - 14, y - 4, 8, 14, -0.3, 0, 7); c.fill(); }
  if (f.mascherina) {                                                   // la mascherina chirurgica (il chirurgo dell'episodio 2 del taxi)
    const [x, y] = px(0, 0.25); c.fillStyle = '#9FCFE0'; c.strokeStyle = nero; c.lineWidth = 9;
    c.beginPath(); c.roundRect(x - 235, y - 118, 470, 250, 80); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(40,90,110,0.45)'; c.lineWidth = 7; for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(x - 200, y + 5 + k * 58); c.lineTo(x + 200, y + 5 + k * 58); c.stroke(); }
    c.strokeStyle = '#EAF4F7'; c.lineWidth = 11; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 232, y - 92); c.lineTo(x + s * 430, y - 170); c.stroke(); c.beginPath(); c.moveTo(x + s * 232, y + 96); c.lineTo(x + s * 430, y + 30); c.stroke(); }
  }
  if (f.guance) { c.fillStyle = 'rgba(232,110,120,0.35)'; for (const s of [-1, 1]) { const [x, y] = px(s * 0.55, 0.16); c.beginPath(); c.ellipse(x, y, 52, 26, 0, 0, 7); c.fill(); } }
}

// ---------------------------------------------------------------- le facce di partenza
export const FACCE = {
  tu: { occhi: 'punto', sopracciglia: 'su', bocca: 'aperta', boccaW: 58 },
  liscio: { occhi: 'punto', sopracciglia: 'su', bocca: 'sorriso', boccaW: 62 },
  biondo: { occhi: 'punto', sopracciglia: 'su', bocca: 'ghigno', boccaW: 70 },
  tassista: { occhi: 'felici', sopracciglia: 'su', bocca: 'sorrisone', boccaW: 74, baffi: '#1A1A1D', boccaH: 0.36 },
  enorme: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', boccaW: 70, barba: true, cicatrice: 0.42, occhiR: 30, soprH: 0.16 },
  vecchio: { occhi: 'punto', occhiR: 20, sopracciglia: 'preoccupate', colSopr: '#E8E6E0', bocca: 'sorriso', boccaW: 50, baffi: '#F2F0EA', occhiali: true },
  tesla_giovane: { occhi: 'punto', occhiR: 30, sopracciglia: 'su', bocca: 'piatta', boccaW: 52, baffi: '#17161A', baffiS: 0.62, boccaH: 0.31 },
  tesla_adulto: { occhi: 'punto', occhiR: 29, sopracciglia: 'su', bocca: 'piatta', boccaW: 52, baffi: '#2A292E', baffiS: 0.62, boccaH: 0.31 },
  tesla_vecchio: { occhi: 'punto', occhiR: 24, sopracciglia: 'preoccupate', colSopr: '#E8E6E0', bocca: 'piatta', boccaW: 48, baffi: '#EFEDE7', baffiS: 0.66, boccaH: 0.31, rughe: true },
  madre: { occhi: 'punto', occhiR: 30, sopracciglia: 'su', bocca: 'sorriso', boccaW: 50, guance: true },
  levatrice: { occhi: 'piccoli', sopracciglia: 'giu', bocca: 'piatta', boccaW: 48, rughe: true },
  edison: { occhi: 'punto', occhiR: 30, sopracciglia: 'grosse', bocca: 'sorriso', boccaW: 64, soprH: 0.2 },
  westinghouse: { occhi: 'punto', occhiR: 26, sopracciglia: 'grosse', colSopr: '#D9D5CC', bocca: 'piatta', boccaW: 50, baffi: '#E6E2DA', baffiS: 1.25, favoriti: '#D9D5CC', boccaH: 0.33 },
  cameriera: { occhi: 'punto', occhiR: 30, sopracciglia: 'su', bocca: 'piatta', boccaW: 44, guance: true },
  agente: { occhi: 'piccoli', sopracciglia: 'grosse', bocca: 'piatta', boccaW: 56, soprH: 0.17 },
  giudice: { occhi: 'piccoli', sopracciglia: 'preoccupate', colSopr: '#D0CCC4', bocca: 'piatta', boccaW: 50, occhiali: true, rughe: true },
};

// ---------------------------------------------------------------- stecchini (braccia e gambe)
function stecco(punti, r) {
  const curva = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(curva, 24, r, 10, false);
}

// ---------------------------------------------------------------- il pupazzo
// posa(o):
//   o.faccia = {...}            la faccia (si aggiunge a quella di partenza)
//   o.testa = [x, y, z]         rotazione della testa (radianti)
//   o.braccia = { S|D: { gomito: [dx,dy,dz], mano: [dx,dy,dz], giro, forma } }   in metri dalla spalla (lato S = x negativo, dx verso fuori)
//               forma = aperta | pugno | indice | artiglio | presa
//   o.gambe = { S|D: { ginocchio: [x,y,z], piede: [x,y,z] } }  (solo gambe a stecchino) in metri nel pupazzo; la scarpa segue il piede
//   o.seduto = true             da seduto: cosce in avanti, stinchi giù (la seduta è all'altezza S.seduto.fondo)
//   o.chino = [x, z]            il busto si piega in avanti / di lato (radianti, perno sulle anche)
const FORME = ['aperta', 'pugno', 'indice', 'artiglio', 'presa'];
export async function pupazzo(nome) {
  const D = await dati(), S = D.scheletri[nome];
  const g = new THREE.Group(); g.name = nome;
  const busto = new THREE.Group(); busto.position.y = S.seduto.fondo + 0.04; g.add(busto);      // perno del busto: le anche
  const sopra = new THREE.Group(); sopra.position.y = -busto.position.y; busto.add(sopra);
  const R = S.R, big = nome === 'enorme', sp = big ? 0.0075 : 0.0042;
  // testa
  const testa = new THREE.Group(); testa.position.set(...S.testa); sopra.add(testa);
  const geoT = new THREE.SphereGeometry(R, 72, 54); geoT.scale(1, 1.03, 1);
  const corpoT = conContorno(geoT, toon(S.pelle), R * 0.04); corpoT.children[0].receiveShadow = false; testa.add(corpoT);
  const tela = document.createElement('canvas'); tela.width = tela.height = TELA; const ctx = tela.getContext('2d');
  const tex = new THREE.CanvasTexture(tela); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const geoF = new THREE.SphereGeometry(R * 1.004, 72, 54, Math.PI / 2 - PH, 2 * PH, Math.PI / 2 - TH, 2 * TH); geoF.scale(1, 1.03, 1);
  const viso = new THREE.Mesh(geoF, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  viso.renderOrder = 2; testa.add(viso);
  let facciaOra = '';
  const faccia = (f) => { const k = JSON.stringify(f); if (k === facciaOra) return; facciaOra = k; disegnaFaccia(ctx, f); tex.needsUpdate = true; };
  faccia(FACCE[nome]);
  // capelli, vestiti, scarpe (già al loro posto nello spazio del personaggio; i capelli li porto nello spazio della testa)
  const pezzi = {}; let coloreMaglia = '#888';
  for (const pz of S.pezzi) {
    const info = D.pezzi[pz], geo = await geometria(pz);
    let mat = materialePezzo(pz, info.colore);
    if (info.fantasia === 'hawaii') mat = toon('#FFFFFF', fantasiaHawaii());
    if (pz.endsWith('_maglia')) coloreMaglia = info.colore;
    const m = conContorno(geo, mat, pz.includes('capelli') || pz.includes('cappello') ? sp * 0.9 : pz.endsWith('_papillon') || pz.endsWith('_pettorina') ? sp * 0.5 : sp);
    pezzi[pz.slice(nome.length + 1)] = m;
    if (pz.includes('capelli') || pz.includes('cappello')) { m.position.set(-S.testa[0], -S.testa[1], -S.testa[2]); testa.add(m); }
    else if (pz.endsWith('_maglia') || pz.endsWith('_pettorina') || pz.endsWith('_papillon') || pz.endsWith('_grembiule')) sopra.add(m);
    else g.add(m);
  }
  const sedutoGeo = await geometria(nome + '_seduto');
  const passi = S.cammina ? { 0: null, 1: await geometria(nome + '_passoA'), [-1]: await geometria(nome + '_passoB') } : null;   // i pantaloni mentre cammina
  pezzi.seduto = conContorno(sedutoGeo, materialePezzo(nome + '_seduto', D.pezzi[nome + '_seduto'].colore), sp); pezzi.seduto.visible = false; g.add(pezzi.seduto);
  // mani: una geometria per forma
  const geoM = {}; for (const f of FORME) geoM[f] = await geometria((big ? 'manona' : 'mano') + (f === 'aperta' ? '' : '_' + f));
  const mani = {};
  for (const lato of ['S', 'D']) { const m = conContorno(geoM.aperta, toon(S.pelle), sp * (big ? 1.0 : 0.7)); m.children[0].castShadow = big; sopra.add(m); mani[lato] = m; }
  const forma = (lato, f) => { const m = mani[lato]; const gg = geoM[f] || geoM.aperta; m.children[0].geometry = gg; m.children[1].geometry = gg; };
  const nero = new THREE.MeshBasicMaterial({ color: NERO });
  const stecchi = new THREE.Group(); sopra.add(stecchi);
  const gambe = new THREE.Group(); g.add(gambe);
  const matManica = materialePezzo(nome + '_maglia', coloreMaglia);
  const rS = big ? 0.012 : 0.0095;
  const scarpaRiposo = {};
  for (const lato of ['S', 'D']) if (pezzi['scarpa' + lato]) scarpaRiposo[lato] = pezzi['scarpa' + lato].position.clone();
  function posa(o = {}) {
    if (o.faccia) faccia({ ...FACCE[nome], ...o.faccia }); else faccia(FACCE[nome]);
    testa.rotation.set(...(o.testa || [0, 0, 0]));
    busto.rotation.set((o.chino && o.chino[0]) || 0, 0, (o.chino && o.chino[1]) || 0);
    for (const c of [...stecchi.children, ...gambe.children]) c.geometry.dispose();
    stecchi.clear(); gambe.clear();
    for (const [lato, s] of [['S', -1], ['D', 1]]) {
      const sp0 = [s * S.braccio[0], S.braccio[1], S.braccio[2]];
      const b = (o.braccia && o.braccia[lato]) || {};
      const rip = S.riposo || { gomito: [0.02, -0.1, 0.01], mano: [0.015, -0.2, 0.03] };
      const gom = b.gomito || rip.gomito, man = b.mano || rip.mano;
      const pg = [sp0[0] + s * gom[0], sp0[1] + gom[1], sp0[2] + gom[2]], pm = [sp0[0] + s * man[0], sp0[1] + man[1], sp0[2] + man[2]];
      if (S.maniche === 'corte') stecchi.add(new THREE.Mesh(stecco([sp0, pg, pm], rS), nero));
      else if (S.maniche === 'tubo') {                                   // la manica della giacca / del cardigan: un tubo che segue il braccio
        const geo = stecco([[sp0[0] - s * S.rm * 0.4, sp0[1] + S.rm * 0.2, sp0[2]], sp0, pg, pm], S.rm * 0.86);
        const tubo = conContorno(geo, matManica, sp); stecchi.add(tubo.children[0], tubo.children[1]);
      }
      const polso = S.maniche === 'corte' || S.maniche === 'tubo' ? pm : sp0;
      const prima = S.maniche === 'corte' || S.maniche === 'tubo' ? pg : [sp0[0], sp0[1] + 0.1, sp0[2] - 0.02];
      const m = mani[lato]; m.position.set(...polso);
      forma(lato, b.forma || 'aperta');
      const giu = new THREE.Vector3(...polso).sub(new THREE.Vector3(...prima)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), giu);
      m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (b.giro ?? -s * 1.35)));
      m.scale.set(s < 0 ? -1 : 1, 1, 1);
    }
    // gambe e scarpe
    const seduto = !!o.seduto, Sd = S.seduto;
    if (pezzi.sotto) pezzi.sotto.visible = !seduto; pezzi.seduto.visible = seduto;
    const fase = passi && o.passo !== undefined && !seduto ? (o.passo > 0.35 ? 1 : o.passo < -0.35 ? -1 : 0) : 0;
    if (passi && pezzi.sotto) { if (!passi[0]) passi[0] = pezzi.sotto.children[0].geometry; const gg = passi[fase]; pezzi.sotto.children[0].geometry = gg; pezzi.sotto.children[1].geometry = gg; }
    for (const [lato, s] of [['S', -1], ['D', 1]]) {
      const sc = pezzi['scarpa' + lato]; if (sc) { sc.position.copy(scarpaRiposo[lato]); if (fase) sc.position.z += -s * fase * 0.075; }
      const x = s * S.anca[0];
      if (seduto) {
        if (sc) sc.position.z += Sd.coscia;
        if (S.gambe === 'stecco') gambe.add(new THREE.Mesh(stecco([[x, Sd.ginocchio, Sd.coscia * 0.6], [x, Sd.ginocchio - 0.004, Sd.coscia], [x * 1.02, (Sd.ginocchio + S.caviglia) / 2, Sd.coscia + 0.006], [x * 1.02, S.caviglia, Sd.coscia + 0.01]], rS), nero));
        continue;
      }
      if (S.gambe !== 'stecco') continue;
      const y0 = S.anca[1] + 0.01, y1 = S.caviglia, gb = o.gambe && o.gambe[lato];
      if (gb) {
        const anca = [x, y0, 0.004], gin = gb.ginocchio, pie = gb.piede;
        gambe.add(new THREE.Mesh(stecco([anca, gin, pie], rS), nero));
        if (sc) sc.position.add(new THREE.Vector3(pie[0] - x, pie[1] - y1, pie[2] - 0.008));
      } else gambe.add(new THREE.Mesh(stecco([[x, y0, 0.004], [x, (y0 + y1) / 2, 0.006], [x, y1, 0.008]], rS), nero));
    }
  }
  posa({});
  // dove sono, nello spazio del pupazzo, la mano e la testa (dopo la posa): per attaccarci gli oggetti e per le inquadrature
  const dove = (ob) => { g.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(ob.matrixWorld); };
  return { g, testa, posa, faccia, S, mani, pezzi, busto, dove, occhi: () => dove(testa) };
}

let HAW = null;
function fantasiaHawaii() {
  if (HAW) return HAW;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#2F6FB3'; c.fillRect(0, 0, 1024, 512);
  const rg = (s) => { s = Math.sin(s * 12.9898) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 70; i++) {
    const x = rg(i) * 1024, y = rg(i + 50) * 512, r = 18 + rg(i + 9) * 22, a = rg(i + 3) * 6.28;
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = '#3E8F5A'; c.beginPath(); c.ellipse(r * 1.3, 0, r * 1.1, r * 0.4, 0.3, 0, 7); c.fill();
    c.fillStyle = i % 3 ? '#F6F1E4' : '#F3C64F';
    for (let k = 0; k < 5; k++) { c.rotate(1.2566); c.beginPath(); c.ellipse(r * 0.55, 0, r * 0.55, r * 0.33, 0, 0, 7); c.fill(); }
    c.fillStyle = '#E2574C'; c.beginPath(); c.arc(0, 0, r * 0.22, 0, 7); c.fill(); c.restore();
  }
  HAW = new THREE.CanvasTexture(cv); HAW.colorSpace = THREE.SRGBColorSpace; HAW.wrapS = THREE.RepeatWrapping; HAW.repeat.set(2, 1);
  return HAW;
}
