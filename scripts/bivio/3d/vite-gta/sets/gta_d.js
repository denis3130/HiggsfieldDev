// gta_d.js — i set del gruppo D di «Il lato oscuro di GTA» (Cap. 9 l'hotel 2022, Cap. 10 i licenziamenti, Cap. 11 il debutto, chiamata all'azione).
// Scala «da pupazzetto» (adulto ~1 m, tavolo 0,42, sedia 0,26, porta 1,3, soffitto 2,0). Ogni set: { scene, update(t, opzioni), ancore }.
// update() è una funzione pura di t e delle opzioni. Il documento di uso è sets/ANCORE_d.md.
//   camera_hotel  la camera d'albergo del 2022 (TV, scrivania col portatile, telefono, chiavetta, letto, finestra sulla città)
//   reparto       il reparto chiuso dell'ospedale sicuro (stanza col letto spoglio, porta pesante con serratura, corridoio dai neon freddi)
//   esterno_d     la strada (albergo di notte con la volante, sede dello studio, il tribunale di giorno)
//   coda          la via di notte davanti al negozio del lancio, con la fila di ragazzi (e la via per l'auto finale)
//   soldi         la torre di banconote e le due barre del confronto (3,79 e 2,4 miliardi)
import * as THREE from 'three';
import * as M from '../lib/motion.js';
import * as L from './luoghi.js';
import { pbr, T, alone, polvere, raggio, cittaNotte, vistaNY } from './look.js';
import * as MT from './materiali.js';
import * as D from './disegni.js';
import { V, PI, rg, sm, tela, carta, telaViva, luce, fondale, piano, cielo, box, m3, quadro, particelle, fumo, folla, postiFolla, neon } from './aiuti.js';
const { clamp, lerp } = M;

// ------------------------------------------------------------------ pezzi comuni (copiati da luoghi.js, che non li esporta)
function luci(sc, { hemi = [0xFFF0E0, 0x3A2A20, 0.6] } = {}) { const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]); sc.add(h); return h; }
function punto(sc, col, k, dist, pos, ombra = false) { const p = new THREE.PointLight(col, k, dist, 1.6); p.position.set(...pos); if (ombra) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; } sc.add(p); return p; }
function stanza(sc, { w = 6, d = 4.6, h = 2.0, muri, pav, soffitto = null, battiscopa = '#3A2A20', trave = true } = {}) {
  const g = new THREE.Group(); sc.add(g);
  const pv = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), pav); pv.position.y = -0.05; pv.receiveShadow = true; g.add(pv);
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), muri); fondo.position.set(0, h / 2, -d / 2); fondo.receiveShadow = true; g.add(fondo);
  const lati = [];
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, d), muri); m.position.set(s * w / 2, h / 2, 0); m.receiveShadow = true; g.add(m); lati.push(m); }
  const so = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), soffitto || pbr('#E8E2D6', { rough: 0.9 })); so.position.set(0, h + 0.05, 0); g.add(so);
  if (trave) { const tr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, 0.2), new THREE.MeshBasicMaterial({ color: 0x050505 })); tr.position.set(0, h + 0.15, d / 2 + 0.1); g.add(tr); }
  if (battiscopa) for (const [bw, bd, x, z, ry] of [[w, 0.03, 0, -d / 2 + 0.06, 0], [d, 0.03, -w / 2 + 0.06, 0, PI / 2], [d, 0.03, w / 2 - 0.06, 0, PI / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.07, bd), pbr(battiscopa, { rough: 0.6 })); b.position.set(x, 0.035, z); b.rotation.y = ry; g.add(b); }
  return { g, fondo, lati, pav: pv };
}
function muroBucato(sc, mat, { w, h, z, buchi, spess = 0.1 }) {
  const xs = [-w / 2, ...buchi.flatMap((b) => [b[0], b[1]]), w / 2], pezzi = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1]; if (x1 - x0 < 0.001) continue;
    const b = buchi.find((q) => Math.abs(q[0] - x0) < 1e-6 && Math.abs(q[1] - x1) < 1e-6);
    if (!b) pezzi.push([x0, x1, 0, h]); else { pezzi.push([x0, x1, 0, b[2]]); pezzi.push([x0, x1, b[3], h]); }
  }
  for (const [x0, x1, y0, y1] of pezzi) { if (y1 - y0 < 0.001) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, spess), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; m.castShadow = true; sc.add(m); }
}
// un segmento luminoso (cilindro sottile) tra due punti
function segmento(a, b, r, mat) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6, 1), mat);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
}
// le righe di codice che scorrono (barre colorate, non testo: si capisce al volo)
function righeCodice(c, w, h, t, { col = '#5CFF9A', col2 = '#FFD23F', fondo = '#041008', righe = 14, vel = 3, a0 = 0.05 } = {}) {
  c.fillStyle = fondo; c.fillRect(0, 0, w, h);
  const rh = h / righe, base = Math.floor(t * vel), off = (t * vel) % 1;
  for (let i = -1; i <= righe; i++) {
    const idx = i + base, y = (i - off) * rh, ind = Math.floor(rg(idx * 3.1) * 4) * w * 0.05; let x = w * a0 + ind; const n = 2 + Math.floor(rg(idx * 7.7) * 4);
    for (let k = 0; k < n; k++) { const lw = w * (0.04 + 0.16 * rg(idx * 13 + k)); c.globalAlpha = 0.5 + 0.45 * rg(idx + k * 7); c.fillStyle = rg(idx * 5 + k * 3) > 0.82 ? col2 : col; c.fillRect(x, y + rh * 0.22, lw, rh * 0.5); x += lw + w * 0.02; if (x > w * 0.92) break; }
  }
  c.globalAlpha = 1;
}
// le miniature dei «filmati»: finti fotogrammi di lavorazione (scatole grigie, città, tramonto, strada, omino di fili, stanza), mai schermate vere
function miniatura(tipo) {
  return carta((c) => {
    const w = 192, h = 108; c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, h);
    if (tipo === 0) { g.addColorStop(0, '#6A7A8A'); g.addColorStop(1, '#3A4048'); c.fillStyle = g; c.fillRect(0, 0, w, h);                     // il livello ancora a scatole grigie
      c.fillStyle = '#8A8E94'; for (const [x, y, ww, hh] of [[0.1, 0.45, 0.22, 0.4], [0.4, 0.3, 0.18, 0.55], [0.66, 0.5, 0.25, 0.35]]) c.fillRect(x * w, y * h, ww * w, hh * h);
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1; for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, h * (0.75 + i * 0.03)); c.lineTo(w, h * (0.75 + i * 0.03)); c.stroke(); c.beginPath(); c.moveTo(w * i / 10, h * 0.75); c.lineTo(w * (i / 10 - 0.5) * 2 + w * 0.5, h); c.stroke(); } }
    else if (tipo === 1) { g.addColorStop(0, '#0A1030'); g.addColorStop(1, '#3A2A50'); c.fillStyle = g; c.fillRect(0, 0, w, h);                       // la città di notte
      for (let i = 0; i < 9; i++) { const x = i / 9 * w, hh = h * (0.3 + 0.4 * rg(i + 4)); c.fillStyle = '#10141E'; c.fillRect(x, h - hh, w / 9 + 1, hh); c.fillStyle = '#FFD890'; for (let k = 0; k < 9; k++) if (rg(i * 9 + k) > 0.5) c.fillRect(x + 4 + (k % 3) * 9, h - hh + 6 + Math.floor(k / 3) * 12, 4, 6); } }
    else if (tipo === 2) { g.addColorStop(0, '#FF8A4A'); g.addColorStop(0.55, '#FFD088'); g.addColorStop(1, '#3A6A8A'); c.fillStyle = g; c.fillRect(0, 0, w, h);                // il tramonto con le palme
      c.fillStyle = '#FFF2C0'; c.beginPath(); c.arc(w * 0.7, h * 0.5, h * 0.12, 0, 7); c.fill(); c.fillStyle = '#1A1A20'; for (const x of [0.15, 0.3]) { c.fillRect(x * w, h * 0.45, 3, h * 0.5); for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x * w + (k - 2) * 8, h * 0.45 + Math.abs(k - 2) * 3, 12, 3, (k - 2) * 0.45, 0, 7); c.fill(); } } }
    else if (tipo === 3) { c.fillStyle = '#20242C'; c.fillRect(0, 0, w, h);                                                                      // la strada con l'auto
      c.fillStyle = '#4A505A'; c.beginPath(); c.moveTo(w * 0.42, h * 0.35); c.lineTo(w * 0.58, h * 0.35); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.strokeStyle = '#FFD23F'; c.lineWidth = 3; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(w / 2, h * 0.35); c.lineTo(w / 2, h); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#C8342A'; c.fillRect(w * 0.4, h * 0.62, w * 0.2, h * 0.14); c.fillStyle = '#10121A'; c.fillRect(w * 0.44, h * 0.55, w * 0.12, h * 0.09); }
    else if (tipo === 4) { c.fillStyle = '#0A1A24'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5AD8FF'; c.lineWidth = 2; c.beginPath();            // l'omino di fili (modello in lavorazione)
      c.arc(w / 2, h * 0.28, h * 0.1, 0, 7); c.moveTo(w / 2, h * 0.38); c.lineTo(w / 2, h * 0.65); c.moveTo(w * 0.3, h * 0.45); c.lineTo(w * 0.7, h * 0.45); c.moveTo(w / 2, h * 0.65); c.lineTo(w * 0.4, h * 0.92); c.moveTo(w / 2, h * 0.65); c.lineTo(w * 0.6, h * 0.92); c.stroke();
      c.strokeStyle = 'rgba(90,216,255,0.25)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, h * i / 8); c.lineTo(w, h * i / 8); c.stroke(); } }
    else { g.addColorStop(0, '#C8B898'); g.addColorStop(1, '#6A5A48'); c.fillStyle = g; c.fillRect(0, 0, w, h);                                       // la stanza
      c.fillStyle = '#3A5A7A'; c.fillRect(w * 0.55, h * 0.18, w * 0.3, h * 0.35); c.fillStyle = '#4A3A2A'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#7A3A2A'; c.fillRect(w * 0.1, h * 0.5, w * 0.3, h * 0.28); }
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, h * 0.86, w, h * 0.14); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(w * 0.04, h * 0.89); c.lineTo(w * 0.04, h * 0.97); c.lineTo(w * 0.1, h * 0.93); c.fill();   // il «play»
    c.fillStyle = '#E62117'; c.fillRect(w * 0.14, h * 0.925, w * (0.2 + 0.5 * rg(tipo * 3.3)), h * 0.014);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, 384, 216);
}

// ================================================================== 1. la camera d'albergo del 2022 (si guarda verso -z; la stanza è aperta verso +z)
async function setCameraHotel() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x030406);
  const Wc = 3.4, Dp = 3.0, Hh = 2.0, zf = -Dp / 2 + 0.05;                                   // zf = la faccia interna del muro di fondo
  const muri = MT.intonaco('#7C9094', 0.7, true);
  const st = stanza(sc, { w: Wc, d: Dp, h: Hh, muri, pav: pbr('#FFFFFF', { tex: T.lana('#33404C'), scala: 3, mondo: true, rough: 1 }), soffitto: pbr('#CFCBC2', { rough: 0.9 }), battiscopa: '#D8D4CC' });
  st.fondo.visible = false;
  muroBucato(sc, muri, { w: Wc, h: Hh, z: -Dp / 2, buchi: [[0.12, 0.62, 0.7, 1.5]] });
  // la finestra sul fondo: la città di notte dietro il vetro, il telaio, le tende
  const citta = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), new THREE.MeshBasicMaterial({ map: cittaNotte(41), fog: false })); citta.position.set(0.37, 1.3, -4.6); sc.add(citta);
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.1 })); vetro.position.set(0.37, 1.1, -Dp / 2 + 0.03); sc.add(vetro);
  for (const [bw, bh, bx, by] of [[0.6, 0.04, 0, 0.4], [0.6, 0.04, 0, -0.4], [0.04, 0.8, -0.27, 0], [0.04, 0.8, 0.27, 0], [0.025, 0.8, 0, 0], [0.5, 0.025, 0, 0.05]]) { const b = box(bw, bh, 0.05, MT.legno('#E6E2D8', 1.6)); b.position.set(0.37 + bx, 1.1 + by, -Dp / 2 + 0.04); sc.add(b); }
  for (const s of [-1, 1]) { const tnd = box(0.22, 1.05, 0.06, MT.velluto('#5A2634')); tnd.position.set(0.37 + s * 0.4, 1.12, zf + 0.06); sc.add(tnd); }
  const asta = box(0.1 + 1.0, 0.018, 0.018, MT.ottone('#A8803A')); asta.position.set(0.37, 1.66, zf + 0.07); sc.add(asta);
  // il letto (a destra, la testata contro il muro di fondo)
  const bx = 1.22, letto = new THREE.Group(); sc.add(letto);
  { const tst = box(0.82, 0.5, 0.05, MT.legno('#4A3426', 1.4)); tst.position.set(bx, 0.45, zf + 0.03); letto.add(tst);
    const base = box(0.82, 0.14, 1.16, MT.legno('#3A2C24', 1.4)); base.position.set(bx, 0.1, zf + 0.62); letto.add(base);
    const mat = box(0.8, 0.1, 1.12, MT.stoffa('#ECE8DE', { scala: 6 })); mat.position.set(bx, 0.22, zf + 0.62); letto.add(mat);
    const piumone = box(0.82, 0.05, 0.78, MT.stoffa('#3E5A7A', { scala: 6 }), { orlo: 0.003 }); piumone.position.set(bx, 0.285, zf + 0.78); letto.add(piumone);
    const lenz = box(0.83, 0.053, 0.14, MT.stoffa('#F2EEE4', { scala: 6 })); lenz.position.set(bx, 0.286, zf + 0.35); letto.add(lenz);
    for (const s of [-1, 1]) { const cu = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), MT.stoffa('#F4F0E6', { scala: 6 })); cu.scale.set(0.17, 0.05, 0.11); cu.position.set(bx + s * 0.19, 0.31, zf + 0.15); cu.castShadow = true; letto.add(cu); } }
  // il comodino con la lampada accesa
  { const com = box(0.28, 0.3, 0.28, MT.legno('#4A3426', 1.4), { orlo: 0.004 }); com.position.set(0.58, 0.15, zf + 0.16); sc.add(com);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 14), MT.porcellana('#E8DCC8')); base.position.set(0.58, 0.36, zf + 0.16); sc.add(base);
    const par = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.11, 18, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD8A0').multiplyScalar(1.8), side: THREE.DoubleSide })); par.position.set(0.58, 0.47, zf + 0.16); sc.add(par);
    const al = alone('#FFC888', 0.5, 0.55); al.position.set(0.58, 0.47, zf + 0.2); sc.add(al); }
  // il quadro sopra il letto (paesaggio finto)
  { const q = quadro(0.5, 0.3, carta((c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9AB8CC'); g.addColorStop(1, '#D8D0B0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#6A8A6A'; c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(w * 0.3, h * 0.35, w * 0.6, h * 0.7); c.quadraticCurveTo(w * 0.8, h * 0.5, w, h * 0.65); c.lineTo(w, h); c.fill(); }, 256, 154), { rough: 0.4 }); q.position.set(bx, 1.05, zf + 0.01); sc.add(q);
    const cor = box(0.54, 0.34, 0.02, MT.legno('#2A2018', 1.6)); cor.position.set(bx, 1.05, zf - 0.005); sc.add(cor); }
  // la scrivania (a sinistra, contro il muro di fondo): piano, gambe, cassettiera; la sedia
  const sx = -1.0, scr = new THREE.Group(); sc.add(scr);
  { const top = box(1.1, 0.035, 0.45, MT.legno('#5A4636', 1.4), { orlo: 0.004 }); top.position.set(sx, 0.4025, zf + 0.225); scr.add(top);
    for (const [dx, dz] of [[-0.52, 0.06], [0.52, 0.06], [-0.52, 0.4], [0.52, 0.4]]) { const g = box(0.035, 0.385, 0.035, MT.ferro('#2A2C30', 0)); g.position.set(sx + dx, 0.19, zf + dz); scr.add(g); }
    const cass = box(0.3, 0.3, 0.4, MT.legno('#4A3A2E', 1.4)); cass.position.set(sx + 0.38, 0.19, zf + 0.22); scr.add(cass); }
  const sedia = await m3('sedia', { colore: '#2A2A30' }); sedia.position.set(sx, 0, zf + 0.7); sedia.rotation.y = PI; sc.add(sedia);
  // la TV al muro, sopra la scrivania (lo schermo è una tela viva), la chiavetta infilata sul lato
  const tvTx = telaViva(512, 288), tvMat = new THREE.MeshBasicMaterial({ map: tvTx }); tvMat.color.setScalar(1.25);
  const tv = new THREE.Group(); tv.position.set(sx, 0.95, zf + 0.025); sc.add(tv);
  { const f = box(0.76, 0.45, 0.04, pbr('#0C0C10', { rough: 0.3, metal: 0.3 }), { orlo: 0.003 }); tv.add(f);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.71, 0.4), tvMat); s.position.z = 0.0215; tv.add(s); }
  const chiavetta = new THREE.Group(); chiavetta.position.set(sx + 0.405, 0.97, zf + 0.03); sc.add(chiavetta);
  { const co = box(0.07, 0.016, 0.026, pbr('#101014', { rough: 0.35, metal: 0.2 })); co.position.x = 0.035; chiavetta.add(co);
    const sp = box(0.03, 0.012, 0.018, MT.ferro('#8A8C90', 0)); sp.position.x = -0.012; chiavetta.add(sp);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), luce('#FFFFFF', 3)); led.position.set(0.065, 0.006, 0.014); chiavetta.add(led); }
  // il portatile (lo schermo guarda +z, verso chi siede e verso la camera dietro di lui), il telefono, la tessera
  const lapTx = telaViva(512, 320), lapMat = new THREE.MeshBasicMaterial({ map: lapTx }); lapMat.color.setScalar(1.3);
  const laptop = new THREE.Group(); laptop.position.set(sx, 0.42, zf + 0.26); sc.add(laptop);
  { const b = box(0.22, 0.012, 0.15, pbr('#2A2C32', { rough: 0.35, metal: 0.4 })); b.position.y = 0.006; laptop.add(b);
    const tast = box(0.19, 0.003, 0.08, pbr('#0E0E12', { rough: 0.6 })); tast.position.set(0, 0.0135, 0.02); laptop.add(tast);
    const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.072); lid.rotation.x = -0.22; laptop.add(lid);
    const cs = box(0.22, 0.145, 0.008, pbr('#2A2C32', { rough: 0.35, metal: 0.4 })); cs.position.y = 0.0725; lid.add(cs);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), lapMat); s.position.set(0, 0.0725, 0.0045); lid.add(s); laptop.userData.lid = lid; }
  const telTx = telaViva(128, 256), telMat = new THREE.MeshBasicMaterial({ map: telTx }); telMat.color.setScalar(1.3);
  const telefono = new THREE.Group(); telefono.position.set(sx + 0.3, 0.4205, zf + 0.34); telefono.rotation.y = 0.35; sc.add(telefono);
  { const b = box(0.042, 0.007, 0.088, pbr('#0A0A0E', { rough: 0.3, metal: 0.4 })); b.position.y = 0.0035; telefono.add(b);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.037, 0.078), telMat); s.rotation.x = -PI / 2; s.position.y = 0.0075; telefono.add(s); }
  { const tess = box(0.056, 0.002, 0.036, pbr('#F2F2EE', { rough: 0.4 })); tess.position.set(sx - 0.38, 0.4215, zf + 0.3); tess.rotation.y = 0.5; scr.add(tess);
    const ban = box(0.056, 0.0022, 0.008, pbr('#202024', { rough: 0.5 })); ban.position.set(sx - 0.38, 0.4217, zf + 0.3); ban.rotation.y = 0.5; scr.add(ban); }
  // le manette sulla scrivania (si accendono con la bandierina 'manette'): due anelli e la catenella
  const manette = new THREE.Group(); manette.visible = false; sc.add(manette);
  { const fe = MT.ferro('#B8BCC4', 0.0);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 8, 24), fe); a.rotation.x = PI / 2; a.position.set(s * 0.05, 0.0055, 0); a.castShadow = true; manette.add(a);
      const sp = box(0.03, 0.012, 0.016, fe); sp.position.set(s * 0.016, 0.006, 0); manette.add(sp); }
    for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0025, 6, 12), fe); a.position.set((i - 1) * 0.012, 0.006, 0); a.rotation.set(i % 2 ? 0 : PI / 2, 0, 0); manette.add(a); } }
  manette.position.set(sx - 0.05, 0.42, zf + 0.35); manette.scale.setScalar(1.15);
  // la rete: linee luminose tra i dispositivi e puntini che corrono; poi verso la finestra e fuori
  const P0 = { laptop: [sx, 0.52, zf + 0.24], tv: [sx, 0.95, zf + 0.06], chiave: [sx + 0.44, 0.97, zf + 0.05], tel: [sx + 0.3, 0.44, zf + 0.34], fin: [0.37, 1.1, zf - 0.04] };
  const rete = new THREE.Group(); sc.add(rete);
  const coppie = [[P0.tel, P0.laptop], [P0.laptop, P0.tv], [P0.tv, P0.chiave], [P0.chiave, P0.fin]];
  const linee = coppie.map(([a, b]) => { const m = segmento(a, b, 0.0026, new THREE.MeshBasicMaterial({ color: new THREE.Color('#6AD8FF').multiplyScalar(2.0), transparent: true, depthWrite: false })); rete.add(m); return m; });
  const puntini = particelle(16, '#FFFFFF', 0.011, luce('#FFFFFF', 3.2)); rete.add(puntini);
  const nodi = coppie.map(([a]) => { const n = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), luce('#6AD8FF', 2.6)); n.position.set(...a); rete.add(n); return n; });
  // le miniature dei 90 filmati che escono dal portatile
  const NF = 90, tipi = 6, perTipo = NF / tipi;
  const miniMat = Array.from({ length: tipi }, (_, i) => { const m = new THREE.MeshBasicMaterial({ map: miniatura(i), side: THREE.DoubleSide }); m.color.setScalar(1.25); return m; });
  const mini = miniMat.map((m) => { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.084), m, perTipo); im.frustumCulled = false; sc.add(im); return im; });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), PS = V(), SS = V();
  const bersagli = Array.from({ length: NF }, (_, i) => [lerp(-1.45, 1.2, rg(i * 3.3 + 1)), lerp(0.55, 1.75, rg(i * 5.1 + 2)), lerp(-0.7, 1.2, rg(i * 7.7 + 3))]);
  // la luce: lampada, bagliore della TV e del portatile, luna dalla finestra, riempimento freddo
  luci(sc, { hemi: [0x5A6A88, 0x1C140E, 0.32] });
  const lampada = punto(sc, 0xFFB870, 2.4, 3.6, [0.58, 0.62, zf + 0.35]);
  const luceTv = punto(sc, 0x7AA8FF, 0, 3.2, [sx, 0.95, zf + 0.5]);
  const luceLap = punto(sc, 0x6AFFB0, 0, 2.0, [sx, 0.6, zf + 0.55]);
  const luna = punto(sc, 0x7F9CD8, 1.5, 4.2, [0.37, 1.15, zf + 0.35]);
  sc.add(raggio(V(0.37, 1.45, zf + 0.05), V(0.1, 0, 0.7), 0.55, { colore: '#9FB8F0', opacita: 0.1, fine: 1.3 }));
  const polv = polvere(160, [-1.5, 0.1, -1.4], [1.5, 1.9, 1.4], { colore: '#CFE0FF', dim: 0.008, opacita: 0.35 }); sc.add(polv);
  function update(t, o = {}) {
    const { tv = 'spento', laptop: lp = 'spento', telefono: tf = 'spento', rete: kr = 0, filmati = null, manette: mn = false, lampada: kl = 1, accesso = 0, chiave: kc = true } = o;
    chiavetta.visible = !!kc;
    // la TV
    const tvOn = tv !== 'spento'; tvMat.color.setScalar(tvOn ? 1.25 : 0.04); luceTv.intensity = tvOn ? 1.6 : 0;
    if (tv === 'codice') tvTx.ridisegna('c' + Math.floor(t * 14), (c, w, h) => righeCodice(c, w, h, t, { vel: 5, righe: 16 }));
    else if (tv === 'acceso') tvTx.ridisegna('a', (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2A4A8A'); g.addColorStop(1, '#6AA0E0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(w * 0.08, h * 0.12, w * 0.24, h * 0.16); c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 6; i++) c.fillRect(w * 0.08 + (i % 3) * w * 0.29, h * 0.45 + Math.floor(i / 3) * h * 0.27, w * 0.26, h * 0.22); });
    else if (tv === 'spento') tvTx.ridisegna('s', (c, w, h) => { c.fillStyle = '#05060A'; c.fillRect(0, 0, w, h); });
    // il portatile
    const lpOn = lp !== 'spento'; lapMat.color.setScalar(lpOn ? 1.3 : 0.05); luceLap.intensity = lpOn ? 1.2 : 0;
    if (lp === 'codice') lapTx.ridisegna('c' + Math.floor(t * 14), (c, w, h) => righeCodice(c, w, h, t, { vel: 4, righe: 12, col: '#5CFF9A' }));
    else if (lp === 'accesso') lapTx.ridisegna('x' + Math.floor(t * 14) + ':' + Math.floor(accesso * 40), (c, w, h) => {
      c.fillStyle = '#04100A'; c.fillRect(0, 0, w, h); righeCodice(c, w, h * 0.55, t, { vel: 3, righe: 7 });
      c.fillStyle = '#E8FFF0'; c.font = M.font(h * 0.11, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ROCKSTAR', w / 2, h * 0.66);
      c.fillStyle = '#103020'; c.fillRect(w * 0.14, h * 0.78, w * 0.72, h * 0.07); c.fillStyle = accesso >= 1 ? '#5CFF9A' : '#FFD23F'; c.fillRect(w * 0.14, h * 0.78, w * 0.72 * clamp(accesso), h * 0.07); });
    else if (lp === 'filmati') lapTx.ridisegna('f' + Math.floor(t * 8), (c, w, h) => { c.fillStyle = '#10141E'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const mt = miniMat[i % tipi].map.userData.cv; c.drawImage(mt, (i % 4) * w * 0.25 + 4, Math.floor(i / 4) * h * 0.33 + 4, w * 0.25 - 8, h * 0.33 - 8); } });
    else if (lp === 'spento') lapTx.ridisegna('s', (c, w, h) => { c.fillStyle = '#05060A'; c.fillRect(0, 0, w, h); });
    // il telefono
    const tfOn = tf !== 'spento'; telMat.color.setScalar(tfOn ? 1.3 : 0.05);
    if (tf === 'chat') telTx.ridisegna('chat' + Math.floor(t * 2), (c, w, h) => { c.fillStyle = '#0E1A2A'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const dx = i % 2 ? w * 0.18 : 0, bw = w * (0.5 + 0.2 * rg(i + 2 + Math.floor(t * 2))); c.fillStyle = i % 2 ? '#2A7AE8' : '#E8EEF8'; c.beginPath(); c.roundRect(w * 0.08 + dx, h * (0.08 + i * 0.17), bw, h * 0.12, 10); c.fill(); } });
    else if (tf === 'spento') telTx.ridisegna('s', (c, w, h) => { c.fillStyle = '#05060A'; c.fillRect(0, 0, w, h); });
    manette.visible = !!mn;
    lampada.intensity = 2.4 * kl;
    // la rete
    rete.visible = kr > 0.01;
    if (rete.visible) {
      linee.forEach((m, i) => { m.material.opacity = clamp(kr * 4 - i) * 0.9; }); nodi.forEach((n, i) => { n.visible = kr * 4 - i > 0; n.scale.setScalar(1 + 0.3 * Math.sin(t * 6 + i)); });
      puntini.aggiorna((i) => { const l = i % 4, j = Math.floor(i / 4), kk = ((t * 0.9 + j / 4 + l * 0.17) % 1), [a, b] = coppie[l], on = clamp(kr * 4 - l) > 0.1; return [V(lerp(a[0], b[0], kk), lerp(a[1], b[1], kk), lerp(a[2], b[2], kk)), on ? 1 : 0]; });
    }
    // i filmati che escono dal portatile (filmati = secondi dall'inizio, o null)
    mini.forEach((im, ti) => {
      im.visible = filmati !== null;
      if (filmati === null) return;
      for (let j = 0; j < perTipo; j++) {
        const i = j * tipi + ti, tt = filmati - i * 0.034, k = clamp(tt / 1.8), e = M.E.outCubic(k), b = bersagli[i];
        const fl = sm(0.0, 0.12, k);                                                          // compare piccola dal portatile, poi vola
        PS.set(lerp(sx, b[0], e) , lerp(0.55, b[1], e) + 0.18 * Math.sin(PI * k) + 0.012 * Math.sin(t * 2 + i) * (k >= 1 ? 1 : 0), lerp(zf + 0.28, b[2], e));
        E3.set(0.12 * Math.sin(i), 0.6 * (rg(i * 2.2) - 0.5) + 0.2 * (1 - e), 0.5 * (rg(i * 4.1) - 0.5) * e); Q.setFromEuler(E3);
        SS.setScalar(tt < 0 ? 0.0001 : Math.max(0.0001, fl * (0.7 + 0.5 * rg(i * 1.3)))); M4.compose(PS, Q, SS); im.setMatrixAt(j, M4);
      }
      im.instanceMatrix.needsUpdate = true;
    });
    polv.aggiorna(t);
  }
  return { scene: sc, update, ancore: { sedia: { p: [sx, 0.26, zf + 0.7], ry: PI }, centro: { p: [0, 0, 0.4], ry: 0 }, letto: { p: [0.75, 0, -0.5], ry: PI / 2 }, scrivania: { p: [sx, 0.42, zf + 0.26], ry: 0 } }, dim: { w: Wc, d: Dp, h: Hh, zf, sx, bx } };
}

// ================================================================== 2. il reparto chiuso (ospedale sicuro): la stanza, la porta pesante, il corridoio freddo
async function setReparto() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x05080A);
  const Wc = 3.2, Dp = 2.8, Hh = 2.0, zf = -Dp / 2;                                         // zf = il muro di fondo (la porta sta lì)
  const muri = MT.intonaco('#B4C2BE', 0.7, true), muriC = MT.intonaco('#A8B4B2', 0.7, true);
  const pavM = pbr('#7E8C86', { rough: 0.3, env: 0.5, bump: 0.1 });
  const st = stanza(sc, { w: Wc, d: Dp, h: Hh, muri, pav: pavM, soffitto: pbr('#D8DEDC', { rough: 0.9 }), battiscopa: '#8A9690' });
  st.fondo.visible = false;
  muroBucato(sc, muri, { w: Wc, h: Hh, z: zf, buchi: [[-0.34, 0.34, 0, 1.28]] });
  // la porta pesante (cerniera a sinistra, si apre verso la stanza): lastra grigio-verde, oblò, due chiavistelli, maniglione
  const porta = new THREE.Group(); porta.position.set(-0.34, 0, zf + 0.01); sc.add(porta);
  { const lastra = box(0.68, 1.28, 0.07, pbr('#9AA6A0', { tex: T.metallo('#9AA6A0'), scala: 3, metal: 0.4, rough: 0.42, bump: 0.2 }), { orlo: 0.004 }); lastra.position.set(0.34, 0.64, 0); porta.add(lastra);
    const ob = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#BFE0FF').multiplyScalar(0.9) })); ob.position.set(0.34, 0.92, 0.036); porta.add(ob); const obr = box(0.13, 0.17, 0.01, MT.ferro('#2A2C30', 0)); obr.position.set(0.34, 0.92, 0.03); porta.add(obr);
    for (const y of [0.35, 0.62]) { const ch = box(0.16, 0.025, 0.03, MT.ferro('#5A5E64', 0)); ch.position.set(0.55, y, 0.05); porta.add(ch); }
    const man = box(0.03, 0.03, 0.2, MT.ferro('#A8ACB4', 0)); man.position.set(0.6, 0.78, 0.07); porta.add(man);
    const strisce = box(0.68, 0.06, 0.004, pbr('#E8C230', { rough: 0.6 })); strisce.position.set(0.34, 0.12, 0.037); porta.add(strisce); }
  // il pannello della serratura accanto alla porta (dentro la stanza): tastierino e spia rossa/verde
  const spia = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), luce('#FF2A2A', 3)); spia.position.set(0.5, 0.98, zf + 0.075);
  { const pan = box(0.09, 0.15, 0.022, pbr('#202428', { rough: 0.4, metal: 0.3 })); pan.position.set(0.5, 0.85, zf + 0.06); sc.add(pan);
    for (let i = 0; i < 6; i++) { const k = box(0.016, 0.016, 0.006, pbr('#8A8E94', { rough: 0.4 })); k.position.set(0.47 + (i % 3) * 0.03, 0.82 - Math.floor(i / 3) * 0.028, zf + 0.073); sc.add(k); } sc.add(spia); }
  const aloneS = alone('#FF4A3A', 0.22, 0.55); aloneS.position.copy(spia.position); sc.add(aloneS); const luceSp = punto(sc, 0xFF3A2A, 0.5, 1.6, [0.5, 0.98, zf + 0.2]);
  // il corridoio dietro la porta (da z = zf − 0.05 fino a −9): neon freddi, porte chiuse, in fondo una porta chiara con la luce del giorno
  const Lc = 7.6, zc = zf - Lc / 2 - 0.05, Wcr = 1.5, Hcr = 1.7; let fondoC = null;
  { const pv = box(Wcr, 0.1, Lc, pavM); pv.position.set(0, -0.05, zc); sc.add(pv); const so = box(Wcr, 0.1, Lc, pbr('#D8DEDC', { rough: 0.9 })); so.position.set(0, Hcr + 0.05, zc); sc.add(so);
    for (const s of [-1, 1]) { const m = box(0.1, Hcr, Lc, muriC); m.position.set(s * (Wcr / 2 + 0.05), Hcr / 2, zc); sc.add(m); }
    const riga = box(Wcr, 0.012, Lc, pbr('#3A9A6A', { rough: 0.5 })); riga.position.set(0, 0.004, zc); riga.scale.x = 0.06; sc.add(riga);
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(Wcr, Hcr), luce('#E4F2FF', 3.2)); fondo.position.set(0, Hcr / 2, zf - Lc - 0.04); sc.add(fondo); fondoC = fondo; }
  const neonC = [];
  for (let i = 0; i < 5; i++) { const z = zf - 0.7 - i * 1.5;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.12), luce('#E4F0FF', 2.4)); n.position.set(0, Hcr - 0.02, z); sc.add(n); neonC.push(n);
    punto(sc, 0xC8DCFF, 1.3, 3.4, [0, Hcr - 0.2, z]); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const z = zf - 1.2 - i * 2.2;
    const p = box(0.05, 1.22, 0.6, pbr('#9AA6A0', { tex: T.metallo('#9AA6A0'), scala: 3, metal: 0.3, rough: 0.5 }), { orlo: 0.003 }); p.position.set(s * (Wcr / 2 - 0.005), 0.61, z); sc.add(p);
    const ob = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9AB0C4').multiplyScalar(0.7) })); ob.position.set(s * (Wcr / 2 - 0.032), 0.88, z); ob.rotation.y = -s * PI / 2; sc.add(ob); }
  { const sg = quadro(0.34, 0.1, carta((c, w, h) => { c.fillStyle = '#1AA850'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFFFFF'; c.font = M.font(h * 0.5, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('USCITA', w * 0.56, h * 0.55); c.fillRect(w * 0.07, h * 0.25, h * 0.2, h * 0.5); }, 256, 76), { emK: 1.5 }); sg.position.set(0, Hcr - 0.14, zf - Lc + 0.05); sc.add(sg); }
  // il letto spoglio: struttura di ferro, materasso azzurrino senza lenzuola, guanciale piatto; accanto un armadietto con un bicchiere
  const letto = new THREE.Group(); sc.add(letto);
  { const fe = MT.ferro('#8A9096', 0.0), bx = 1.12, z0 = zf + 0.12, z1 = z0 + 1.2;
    for (const [x, z] of [[bx - 0.27, z0], [bx + 0.27, z0], [bx - 0.27, z1], [bx + 0.27, z1]]) { const g = box(0.025, 0.2, 0.025, fe); g.position.set(x, 0.1, z); letto.add(g); }
    for (const s of [-1, 1]) { const r = box(0.02, 0.04, 1.2, fe); r.position.set(bx + s * 0.27, 0.19, (z0 + z1) / 2); letto.add(r); }
    const tst = box(0.56, 0.38, 0.02, fe); tst.position.set(bx, 0.3, z0); letto.add(tst); const pie = box(0.56, 0.22, 0.02, fe); pie.position.set(bx, 0.24, z1); letto.add(pie);
    const mat = box(0.52, 0.07, 1.12, pbr('#7E92A8', { tex: T.stoffa('#7E92A8'), scala: 8, rough: 0.55 }), { orlo: 0.003 }); mat.position.set(bx, 0.235, (z0 + z1) / 2); letto.add(mat);
    const gu = box(0.34, 0.035, 0.22, pbr('#C8D0D4', { rough: 0.7 })); gu.position.set(bx, 0.29, z0 + 0.2); letto.add(gu);
    const arm = box(0.3, 0.32, 0.28, pbr('#AEB8B4', { tex: T.metallo('#AEB8B4'), scala: 4, metal: 0.3, rough: 0.5 }), { orlo: 0.003 }); arm.position.set(1.4, 0.16, zf + 1.65); letto.add(arm);
    const bic = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.04, 14, 1, true), pbr('#DCE8F0', { rough: 0.05, env: 1, trasp: 0.35 })); bic.position.set(1.4, 0.34, zf + 1.65); letto.add(bic); }
  // la finestrella alta con le sbarre sul muro di sinistra, e il calendario senza date (solo un punto interrogativo)
  { const fx = -Wcr; const g = new THREE.Group(); g.position.set(-Wc / 2 + 0.06, 1.2, zf + 1.0); g.rotation.y = PI / 2; sc.add(g);
    const vista = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), luce('#CFE6FF', 2.4)); vista.position.z = -0.1; g.add(vista);
    for (const [bw, bh, x, y] of [[0.56, 0.04, 0, 0.27], [0.56, 0.04, 0, -0.27], [0.04, 0.56, -0.27, 0], [0.04, 0.56, 0.27, 0]]) { const b = box(bw, bh, 0.08, MT.ferro('#6A7076', 0)); b.position.set(x, y, 0); g.add(b); }
    for (let i = -2; i <= 2; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8), MT.ferro('#4A4E54', 0)); s.position.set(i * 0.1, 0, 0.01); g.add(s); }
    sc.add(raggio(V(-Wc / 2 + 0.1, 1.2, zf + 1.0), V(0.1, 0, zf + 1.6), 0.45, { colore: '#DCEBFF', opacita: 0.16, fine: 1.3 }));
    sc.add(punto(sc, 0xCFE6FF, 1.6, 4, [-Wc / 2 + 0.4, 1.3, zf + 1.0])); }
  const calViva = telaViva(256, 320);
  const disegnaCal = (c, w, h, nb) => { c.fillStyle = '#F2EEE4'; c.fillRect(0, 0, w, h); c.fillStyle = '#3A6AA8'; c.fillRect(0, 0, w, h * 0.2); c.strokeStyle = '#B8B2A4'; c.lineWidth = 2;
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) c.strokeRect(w * 0.06 + k * w * 0.125, h * 0.26 + r * h * 0.14, w * 0.125, h * 0.14);
    if (nb < 0) { c.fillStyle = '#E62117'; c.font = M.font(h * 0.62, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h * 0.58); return; }
    c.strokeStyle = '#C8201C'; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 0; i < Math.min(35, Math.floor(nb)); i++) { const r = Math.floor(i / 7), k = i % 7, x0 = w * 0.06 + k * w * 0.125, y0 = h * 0.26 + r * h * 0.14; c.beginPath(); c.moveTo(x0 + 6, y0 + 6); c.lineTo(x0 + w * 0.125 - 6, y0 + h * 0.14 - 6); c.moveTo(x0 + w * 0.125 - 6, y0 + 6); c.lineTo(x0 + 6, y0 + h * 0.14 - 6); c.stroke(); } };
  const calTx = calViva;
  const calendario = quadro(0.26, 0.33, calTx, { rough: 0.6 }); calendario.position.set(-Wc / 2 + 0.07, 1.0, zf + 0.35); calendario.rotation.y = PI / 2; sc.add(calendario);
  // le telecamere (cupola nera con la spia rossa che lampeggia) nell'angolo
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10, 0, PI * 2, 0, PI / 2), pbr('#14161A', { rough: 0.2, metal: 0.5, env: 0.8 })); cup.position.set(Wc / 2 - 0.2, Hh - 0.02, zf + 0.2); cup.rotation.x = PI; sc.add(cup);
  const ledC = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), luce('#FF2A2A', 3)); ledC.position.set(Wc / 2 - 0.2, Hh - 0.07, zf + 0.26); sc.add(ledC);
  // la luce: pannello al neon al soffitto, luce fredda; la lampadina di riempimento della camera la mette film.js
  luci(sc, { hemi: [0xCFE0F0, 0x1A2024, 0.42] });
  const neonS = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.2), luce('#E8F2FF', 2.4)); neonS.position.set(0, Hh - 0.01, -0.1); sc.add(neonS);
  const lampS = punto(sc, 0xD0E2FF, 2.2, 4.5, [0, Hh - 0.2, -0.1]);
  const polv = polvere(160, [-1.5, 0.1, zf], [1.5, 1.9, 1.3], { colore: '#E0ECFF', dim: 0.008, opacita: 0.4 }); sc.add(polv);
  function update(t, { porta: kp = 0, luce: kl = 1, lock = 'rosso', neon: nn = 1, cal = -1, fondo: kf = 1 } = {}) {
    calViva.ridisegna('cal' + Math.floor(cal), (c, w, h) => disegnaCal(c, w, h, cal));
    if (fondoC) fondoC.material.color.set('#E4F2FF').multiplyScalar(3.2 * kf);                // kf < 1: la luce in fondo al corridoio più smorzata (il silhouette si vede)
    porta.rotation.y = -clamp(kp) * 1.75;
    const sp = lock === 'verde' ? '#2AFF6A' : '#FF2A2A'; spia.material.color.set(sp).multiplyScalar(3); aloneS.material.color.set(sp); luceSp.color.set(sp);
    lampS.intensity = 2.2 * kl; neonS.material.color.set('#E8F2FF').multiplyScalar(2.4 * kl);
    const f = nn < 1 ? (M.hash01(Math.floor(t * 18), 3) > 0.45 ? 1 : 0.2) : 1; lampS.intensity *= f; neonS.material.color.multiplyScalar(f);
    ledC.visible = Math.sin(t * 3.2) > -0.2; polv.aggiorna(t);
  }
  return { scene: sc, update, ancore: { letto: { p: [0.85, 0.27, zf + 0.7], ry: -PI / 2 }, porta: { p: [0, 0, zf + 0.75], ry: PI }, corridoio: { p: [0, 0, zf - 3.2], ry: 0 }, centro: { p: [0, 0, 0], ry: 0 } }, dim: { w: Wc, d: Dp, h: Hh, zf, corridoio: Lc } };
}

// ================================================================== 3. il covo degli hacker (stanza buia, tavolo con tre portatili, schermo grande sul fondo)
// i portatili hanno lo schermo verso -z (verso chi siede dietro il tavolo): la camera, davanti, ne vede il dorso e la luce sulle facce
async function setCovo() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020306);
  const Wc = 5.4, Dp = 3.8, Hh = 2.3, zf = -Dp / 2;
  const muri = MT.mattoni('#4A3434', 0.5, true);
  const st = stanza(sc, { w: Wc, d: Dp, h: Hh, muri, pav: pbr('#FFFFFF', { tex: T.pietra('#2A2A30'), scala: 1.4, mondo: true, rough: 0.55, env: 0.3, bump: 0.5 }), soffitto: pbr('#15151B', { rough: 0.95 }), battiscopa: '#0E0E12' });
  // lo schermo grande sul fondo: codice a sinistra, una mappa di nodi a destra, e il nome del gruppo quando serve
  const grTx = telaViva(768, 288), grMat = new THREE.MeshBasicMaterial({ map: grTx }); grMat.color.setScalar(1.25);
  { const gr = new THREE.Group(); gr.position.set(0, 1.3, zf + 0.06); sc.add(gr);
    gr.add(box(2.56, 1.06, 0.05, pbr('#0A0A0E', { rough: 0.3, metal: 0.4 })));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), grMat); s.position.z = 0.0275; gr.add(s); }
  // il tavolo lungo (dietro il tavolo siedono tre ragazzi, rivolti verso +z) con i portatili, lattine, la scatola della pizza, cavi
  const tz = zf + 1.05, tavolo = new THREE.Group(); sc.add(tavolo);
  { const top = box(3.1, 0.04, 0.64, MT.legno('#3A2E28', 1.4), { orlo: 0.004 }); top.position.set(0, 0.4, tz); tavolo.add(top);
    for (const [dx, dz] of [[-1.45, -0.26], [1.45, -0.26], [-1.45, 0.26], [1.45, 0.26]]) { const g = box(0.04, 0.38, 0.04, MT.ferro('#26282C', 0)); g.position.set(dx, 0.19, tz + dz); tavolo.add(g); } }
  const portatili = [];
  for (const [x, ry] of [[-0.95, 0.12], [0.0, 0], [0.95, -0.12]]) {
    const lp = new THREE.Group(); lp.position.set(x, 0.42, tz + 0.02); lp.rotation.y = PI + ry; tavolo.add(lp);
    const b = box(0.28, 0.012, 0.19, pbr('#2A2C32', { rough: 0.35, metal: 0.4 })); b.position.y = 0.006; lp.add(b);
    const tast = box(0.24, 0.003, 0.1, pbr('#0E0E12', { rough: 0.6 })); tast.position.set(0, 0.0135, 0.02); lp.add(tast);
    const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.09); lid.rotation.x = -0.28; lp.add(lid);
    lid.add(box(0.28, 0.185, 0.008, pbr('#2A2C32', { rough: 0.35, metal: 0.4 }), { y: 0.0925 }));
    const tx = telaViva(256, 160), mt = new THREE.MeshBasicMaterial({ map: tx }); mt.color.setScalar(1.35);
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.165), mt); sch.position.set(0, 0.0925, 0.0045); lid.add(sch);
    portatili.push({ x, tx, mt }); }
  const lattine = ['#2A8A4A', '#C23A30', '#2F6FB3', '#D9A441'];
  lattine.forEach((c, i) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.052, 14), pbr(c, { rough: 0.25, metal: 0.7, env: 0.6 })); l.position.set(-1.3 + i * 0.55 + (i % 2) * 0.12, 0.446, tz + 0.2 - (i % 3) * 0.05); l.castShadow = true; tavolo.add(l);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 14), MT.ferro('#B8BCC4', 0)); tp.position.copy(l.position); tp.position.y += 0.0275; tavolo.add(tp); });
  { const sc1 = box(0.22, 0.028, 0.22, pbr('#C8A878', { rough: 0.9 })); sc1.position.set(1.28, 0.434, tz + 0.15); sc1.rotation.y = 0.4; tavolo.add(sc1);
    const co = box(0.22, 0.01, 0.2, pbr('#BC9C6C', { rough: 0.9 })); co.position.set(1.28 + 0.0, 0.475, tz + 0.08); co.rotation.set(-1.1, 0.4, 0); tavolo.add(co); }
  const cuffie = new THREE.Group(); cuffie.position.set(-0.48, 0.42, tz + 0.12); tavolo.add(cuffie);
  { const arco = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 20, PI), pbr('#14141A', { rough: 0.4, metal: 0.3 })); arco.position.y = 0.01; arco.rotation.set(0, 0, 0); cuffie.add(arco);
    for (const sx2 of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.016, 16), pbr('#1C1C22', { rough: 0.5 })); o.rotation.z = PI / 2; o.position.set(sx2 * 0.045, 0.01, 0); cuffie.add(o); } }
  for (const [x, z0] of [[-0.7, 0.5], [0.45, 0.55], [1.2, 0.35]]) { const m = segmento([x, 0.4, tz + 0.3], [x + 0.2 * Math.sign(x), 0.02, tz + z0 + 0.3], 0.0035, pbr('#101014', { rough: 0.8 })); tavolo.add(m); }
  // le sedie (verso +z) e il pavimento coi cavi e una cassa di lattine
  for (const x of [-0.95, 0, 0.95]) { const sd = await m3('sedia', { colore: '#1E2026' }); sd.position.set(x, 0, zf + 0.78); sd.rotation.y = 0; sc.add(sd); }
  { const cassa = box(0.4, 0.22, 0.28, pbr('#8A6A44', { rough: 0.9 })); cassa.position.set(-2.1, 0.11, zf + 0.7); cassa.rotation.y = 0.3; sc.add(cassa);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 12), pbr(lattine[i], { rough: 0.25, metal: 0.7, env: 0.6 })); l.position.set(-2.1 + (i % 2 - 0.5) * 0.12 - 0.02, 0.25, zf + 0.7 + (Math.floor(i / 2) - 0.5) * 0.1); sc.add(l); }
    const z2 = box(0.5, 0.08, 0.32, pbr('#26262C', { rough: 0.8 })); z2.position.set(2.0, 0.04, zf + 0.9); z2.rotation.y = -0.4; sc.add(z2); }
  // la parete di sinistra: una bacheca con foglietti e fili; la parete di destra: la finestra con le veneziane e la luce al neon di fuori
  { const bac = box(1.0, 0.7, 0.03, MT.legno('#7A5A3A', 1.2)); bac.position.set(-Wc / 2 + 0.07, 1.25, -0.2); bac.rotation.y = PI / 2; sc.add(bac);
    const fogli = new THREE.Group(); fogli.position.copy(bac.position); fogli.rotation.y = PI / 2; sc.add(fogli);
    const col = ['#F2E27A', '#F29AB8', '#8AD8F0', '#B8F08A']; const pos = [];
    for (let i = 0; i < 14; i++) { const f = box(0.1, 0.1, 0.004, pbr(col[i % 4], { rough: 0.9 })); const x = (rg(i * 3.1) - 0.5) * 0.86, y = (rg(i * 5.3) - 0.5) * 0.56; f.position.set(x, y, 0.02); f.rotation.z = (rg(i) - 0.5) * 0.5; fogli.add(f); pos.push([x, y]); }
    for (let i = 0; i < pos.length - 1; i += 2) { const a = pos[i], b = pos[(i * 3 + 5) % pos.length]; const l = segmento([a[0], a[1], 0.024], [b[0], b[1], 0.024], 0.0016, pbr('#C8281E', { rough: 0.8 })); fogli.add(l); } }
  { const fin = new THREE.Group(); fin.position.set(Wc / 2 - 0.06, 1.3, -0.1); fin.rotation.y = -PI / 2; sc.add(fin);
    const luceFuori = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ map: tela(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1A0A3A'); g.addColorStop(0.6, '#FF3A8A'); g.addColorStop(1, '#3A9AFF'); c.fillStyle = g; c.fillRect(0, 0, w, h); }), toneMapped: true })); luceFuori.position.z = -0.02; fin.add(luceFuori);
    for (let i = 0; i < 13; i++) { const v = box(0.94, 0.024, 0.012, pbr('#141418', { rough: 0.5 })); v.position.set(0, -0.32 + i * 0.054, 0.0); v.rotation.x = 0.35; fin.add(v); }
    fin.add(box(1.0, 0.04, 0.04, pbr('#101014', { rough: 0.5 }), { y: 0.37 })); fin.add(box(1.0, 0.04, 0.04, pbr('#101014', { rough: 0.5 }), { y: -0.37 }));
    for (const sx2 of [-0.5, 0.5]) fin.add(box(0.04, 0.78, 0.04, pbr('#101014', { rough: 0.5 }), { x: sx2 })); }
  // le luci: buio con il verde dei portatili sulle facce, il blu dello schermo grande, un controluce magenta e ciano dai lati
  luci(sc, { hemi: [0x242C44, 0x0A0A10, 0.3] });
  const lp = portatili.map((q) => punto(sc, 0x5CFF9A, 1.5, 2.6, [q.x, 0.78, tz - 0.12]));
  const lg = punto(sc, 0x7AA8FF, 1.4, 4.2, [0, 1.3, zf + 0.5]);
  const ml = punto(sc, 0xFF3A8A, 1.1, 5, [Wc / 2 - 0.5, 1.3, 0.1]), cl = punto(sc, 0x3AB8FF, 0.9, 5, [-Wc / 2 + 0.5, 1.5, 0.6]);
  const polv = polvere(160, [-2.4, 0.1, -1.7], [2.4, 2.1, 1.7], { colore: '#9FC8FF', dim: 0.008, opacita: 0.35 }); sc.add(polv);
  const NODI = Array.from({ length: 16 }, (_, i) => [0.1 + 0.8 * rg(i * 3.7 + 1), 0.12 + 0.76 * rg(i * 5.9 + 2)]);
  function update(t, { codice = 1, titolo = null, kt = 1, portatili: kp = 1 } = {}) {
    const f = Math.floor(t * 12);
    grTx.ridisegna('g' + f + (titolo || '') + (kt > 0.5 ? 1 : 0), (c, w, h) => {
      righeCodice(c, w * 0.52, h, t, { vel: 4, righe: 16, col: '#5CFF9A' });
      c.fillStyle = '#050A14'; c.fillRect(w * 0.52, 0, w * 0.48, h);
      c.strokeStyle = 'rgba(90,216,255,0.55)'; c.lineWidth = 1.5; for (let i = 0; i < NODI.length; i++) { const a = NODI[i], b = NODI[(i * 5 + 3) % NODI.length]; c.beginPath(); c.moveTo(w * (0.52 + 0.48 * a[0]), h * a[1]); c.lineTo(w * (0.52 + 0.48 * b[0]), h * b[1]); c.stroke(); }
      for (let i = 0; i < NODI.length; i++) { const a = NODI[i], on = (f + i) % 7 < 3; c.fillStyle = on ? '#FFD23F' : '#5AD8FF'; c.beginPath(); c.arc(w * (0.52 + 0.48 * a[0]), h * a[1], on ? 6 : 4, 0, 7); c.fill(); }
      if (titolo) { c.fillStyle = 'rgba(2,6,12,0.78)'; c.fillRect(w * 0.1, h * 0.3, w * 0.8, h * 0.4); c.font = M.font(h * 0.3, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle';
        const j = (f % 5 === 0) ? 5 : 0; c.fillStyle = '#FF2A6A'; c.fillText(titolo, w / 2 + j + 3, h * 0.5 + 3); c.fillStyle = '#5AD8FF'; c.fillText(titolo, w / 2 - j - 3, h * 0.5 - 2); c.fillStyle = '#FFFFFF'; c.fillText(titolo, w / 2, h * 0.5); } });
    portatili.forEach((q, i) => { q.tx.ridisegna('p' + i + ':' + Math.floor(t * 9), (c, w, h) => righeCodice(c, w, h, t + i * 3.1, { vel: 3 + i, righe: 10, col: i === 1 ? '#5AD8FF' : '#5CFF9A' })); q.mt.color.setScalar(1.35 * kp); lp[i].intensity = 1.5 * kp; });
    polv.aggiorna(t);
  }
  return { scene: sc, update, ancore: { s1: { p: [-0.95, 0.26, zf + 0.78], ry: 0 }, s2: { p: [0, 0.26, zf + 0.78], ry: 0 }, s3: { p: [0.95, 0.26, zf + 0.78], ry: 0 }, davanti: { p: [0, 0, 0.9], ry: PI } }, dim: { w: Wc, d: Dp, h: Hh, zf, tz } };
}

// ================================================================== oggetti piccoli (cap/d.js li mette in OGG e li appoggia dove servono)
const cartone = () => pbr('#B8905C', { tex: T.legno('#B8905C', { assi: 1 }), scala: 2, rough: 0.9, bump: 0.2 });
// le manette: due anelli, i fermi e la catenella (appoggiate: stanno sul piano y = 0)
export function creaManette() {
  const g = new THREE.Group(), fe = pbr('#6E747E', { rough: 0.28, metal: 0.9, env: 1.0 });
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0058, 10, 28), fe); a.rotation.x = PI / 2; a.position.set(s * 0.052, 0.0058, 0); a.castShadow = true; g.add(a);
    const bl = box(0.026, 0.014, 0.018, fe); bl.position.set(s * 0.016, 0.007, 0); g.add(bl);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.012, 8), fe); ch.rotation.z = PI / 2; ch.position.set(s * 0.0155, 0.007, 0.0); g.add(ch); }
  for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0026, 6, 14), fe); a.position.set(0, 0.006 + 0.001 * (i % 2), (i - 1.5) * 0.0105 * 0); a.position.x = (i - 1.5) * 0.0125 * 0.0; a.rotation.set(i % 2 ? 0 : PI / 2, 0, 0); g.add(a); }
  g.scale.setScalar(1.25); return g;
}
// la tessera magnetica dell'albergo (bianca con la banda scura e una chiave stilizzata)
export function creaTessera() {
  const g = new THREE.Group();
  const tx = carta((c, w, h) => { c.fillStyle = '#F4F2EC'; c.fillRect(0, 0, w, h); c.fillStyle = '#1A1A20'; c.fillRect(0, h * 0.12, w, h * 0.16);
    c.strokeStyle = '#B4822A'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(w * 0.3, h * 0.66, h * 0.13, 0, 7); c.moveTo(w * 0.3 + h * 0.13, h * 0.66); c.lineTo(w * 0.72, h * 0.66); c.moveTo(w * 0.6, h * 0.66); c.lineTo(w * 0.6, h * 0.78); c.moveTo(w * 0.68, h * 0.66); c.lineTo(w * 0.68, h * 0.76); c.stroke(); }, 256, 160);
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.002, 0.054), [pbr('#E8E4DA'), pbr('#E8E4DA'), pbr('#FFFFFF', { map: tx, rough: 0.4 }), pbr('#E8E4DA'), pbr('#E8E4DA'), pbr('#E8E4DA')]); f.castShadow = true; g.add(f); g.position.y = 0.001; return g;
}
// uno scatolone aperto con le cose di una scrivania che spuntano (v = 0…3 cambia il contenuto)
export function creaScatolone(v = 0) {
  const g = new THREE.Group(), ct = cartone(), w = 0.3, h = 0.2, d = 0.22, sp = 0.008;
  g.add(box(w, sp, d, ct, { y: sp / 2 }));
  for (const [bw, bd, x, z] of [[w, sp, 0, -d / 2], [w, sp, 0, d / 2], [sp, d, -w / 2, 0], [sp, d, w / 2, 0]]) { const m = box(bw, h, bd, ct, { x, y: h / 2, z }); g.add(m); }
  for (const s of [-1, 1]) { const a = box(w, sp, 0.1, ct); a.position.set(0, h + 0.012, s * (d / 2 + 0.025)); a.rotation.x = -s * 0.55; g.add(a); }
  const nastro = box(0.05, 0.001, d, pbr('#D8C8A0', { rough: 0.4 })); nastro.position.set(0.02, sp + 0.0006, 0); g.add(nastro);
  const cose = [
    () => { const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.05, 14), pbr('#B4623A', { rough: 0.8 })); vaso.position.set(-0.06, 0.2, 0); g.add(vaso);
      const pi = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), pbr('#3E8A44', { rough: 0.9 })); pi.position.set(-0.06, 0.26, 0); pi.scale.set(1, 0.9, 1); g.add(pi); },
    () => { const tz = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.055, 14), pbr('#EDE8DC', { rough: 0.2 })); tz.position.set(0.05, 0.215, -0.02); g.add(tz);
      const cr = box(0.085, 0.1, 0.008, pbr('#2A2A30', { rough: 0.5 })); cr.position.set(-0.05, 0.25, 0.04); cr.rotation.set(-0.1, 0.3, 0.1); g.add(cr); },
    () => { for (let i = 0; i < 3; i++) { const f = box(0.14, 0.012, 0.1, pbr(['#D9B96A', '#9AB8D8', '#E8D8A8'][i], { rough: 0.8 })); f.position.set(0.0 + 0.01 * i, 0.19 + 0.014 * i, 0.0); f.rotation.y = 0.2 * i; g.add(f); } },
    () => { const cu = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18, PI), pbr('#2A2A30', { rough: 0.4 })); cu.position.set(0, 0.23, 0); g.add(cu);
      const mo = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), pbr('#1A1A20', { rough: 0.4 })); mo.position.set(-0.05, 0.2, 0.0); g.add(mo); },
  ];
  cose[v % 4](); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
// la cartellina gialla con la scritta; stampa(k) 0…1: il timbro «RISERVATO» compare
export function creaCartellina(testo = 'RISERVATO') {
  const g = new THREE.Group(), tx = telaViva(256, 180), mt = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const car = pbr('#E0BE6C', { rough: 0.8 }); g.add(box(0.2, 0.008, 0.14, car, { y: 0.004 }));
  const lin = box(0.08, 0.009, 0.016, car); lin.position.set(-0.05, 0.0045, -0.078); g.add(lin);
  const et = box(0.07, 0.0012, 0.03, pbr('#F4F0E4', { rough: 0.8 })); et.position.set(-0.04, 0.0086, 0.03); g.add(et);
  const imp = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.133), mt); imp.rotation.x = -PI / 2; imp.position.y = 0.0105; g.add(imp);
  g.stampa = (k) => { imp.visible = k > 0; if (k <= 0) return; tx.ridisegna('s' + Math.round(k * 8), (c, w, h) => { c.clearRect(0, 0, w, h); c.save(); c.translate(w * 0.54, h * 0.5); c.rotate(-0.1); c.globalAlpha = clamp(k * 1.4);
    c.strokeStyle = '#C8201C'; c.fillStyle = '#C8201C'; c.lineWidth = 9; c.strokeRect(-w * 0.4, -h * 0.18, w * 0.8, h * 0.36); c.font = M.font(h * 0.2, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, 0, 3); c.restore(); }); };
  g.stampa(0); g.traverse((o) => { if (o.isMesh && o !== imp) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
// il megafono (cono bianco con la striscia rossa e il manico)
export function creaMegafono() {
  const g = new THREE.Group(), pts = [[0.018, 0], [0.026, 0.05], [0.036, 0.1], [0.07, 0.19], [0.075, 0.2], [0.0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const cono = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), pbr('#EDEAE2', { rough: 0.4, env: 0.4 })); cono.castShadow = true; g.add(cono);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0555, 0.0455, 0.03, 28, 1, true), pbr('#D2282A', { rough: 0.5, lato: THREE.DoubleSide })); str.position.y = 0.12; g.add(str);
  const man = box(0.016, 0.07, 0.028, pbr('#16161A', { rough: 0.6 })); man.position.set(0.05, 0.05, 0); g.add(man);
  const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), pbr('#D2282A', { rough: 0.5 })); bo.position.set(0.05, 0.088, 0); g.add(bo);
  return g;                                                                  // la cima larga è verso +y: dirigi con inMano({ dir })
}
// un cartello da corteo: asta di legno e cartone con una parola
export function creaCartello(testo, { sfondo = '#F4F0E6', colore = '#B01818', alto = 0.5 } = {}) {
  const g = new THREE.Group(), tx = carta((c, w, h) => { c.fillStyle = sfondo; c.fillRect(0, 0, w, h); c.strokeStyle = colore; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20);
    let dim = h * 0.5; c.font = M.font(dim, 900, 'Sub'); while (c.measureText(testo).width > w * 0.86 && dim > 20) { dim -= 4; c.font = M.font(dim, 900, 'Sub'); } c.fillStyle = colore; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, w / 2, h / 2 + 4); }, 512, 320);
  const asta = box(0.012, alto, 0.012, pbr('#B88A50', { rough: 0.8 })); asta.position.y = alto / 2; g.add(asta);
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.21, 0.008), [pbr('#C8B8A0'), pbr('#C8B8A0'), pbr('#C8B8A0'), pbr('#C8B8A0'), pbr('#FFFFFF', { map: tx, rough: 0.8 }), pbr('#C8B8A0')]); br.position.set(0, alto + 0.04, 0.01); br.castShadow = true; g.add(br);
  return g;
}
// la busta chiusa col sigillo rosso
export function creaBusta() {
  const g = new THREE.Group(), tx = carta((c, w, h) => { c.fillStyle = '#EDE4CC'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,100,70,0.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.55); c.lineTo(w, 0); c.stroke();
    c.fillStyle = '#B4161C'; c.beginPath(); c.arc(w / 2, h * 0.55, h * 0.13, 0, 7); c.fill(); c.strokeStyle = '#7A0E12'; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(w / 2 - 6, h * 0.55 - 6, h * 0.05, 0, 7); c.fill(); }, 384, 240);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.15), [pbr('#E0D6BC'), pbr('#E0D6BC'), pbr('#FFFFFF', { map: tx, rough: 0.85 }), pbr('#E0D6BC'), pbr('#E0D6BC'), pbr('#E0D6BC')]); b.position.y = 0.003; b.castShadow = true; b.receiveShadow = true; g.add(b); return g;
}
// una valigetta aperta piena di mazzette (A: pilaBanconote); ha il coperchio alzato dietro
export function creaValigetta(bundle) {
  const g = new THREE.Group(), pelle = MT.pelle('#241A18', 5), w = 0.4, d = 0.28, hh = 0.08;
  g.add(box(w, 0.012, d, pelle, { y: 0.006 }));
  for (const [bw, bd, x, z] of [[w, 0.012, 0, -d / 2], [w, 0.012, 0, d / 2], [0.012, d, -w / 2, 0], [0.012, d, w / 2, 0]]) g.add(box(bw, hh, bd, pelle, { x, y: hh / 2, z }));
  const lid = new THREE.Group(); lid.position.set(0, hh, -d / 2); lid.rotation.x = -1.75; g.add(lid);
  lid.add(box(w, 0.012, d, pelle, { z: d / 2 })); lid.add(box(w - 0.04, 0.004, d - 0.04, pbr('#5A1E24', { rough: 0.8 }), { y: 0.008, z: d / 2 }));
  const ot = MT.ottone('#C9A24E'); for (const x of [-0.12, 0.12]) g.add(box(0.03, 0.02, 0.012, ot, { x, y: hh - 0.005, z: d / 2 + 0.006 }));
  const mazzette = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) for (let l = 0; l < 2; l++) { const p = bundle(1); p.scale.setScalar(0.62); p.position.set((c - 1) * 0.118, 0.012 + l * 0.02 * 0, (r - 0.5) * 0.085); p.rotation.y = (rg(r * 7 + c * 3 + l) - 0.5) * 0.1; p.position.y = 0.012 + l * 0.0195; g.add(p); mazzette.push(p); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
// la coppa d'oro sul piedistallo
export function creaTrofeo() {
  const g = new THREE.Group(), ot = MT.ottone('#D9AE3C');
  const profilo = [[0.0, 0], [0.07, 0], [0.075, 0.012], [0.05, 0.03], [0.02, 0.05], [0.016, 0.1], [0.03, 0.115], [0.05, 0.13], [0.09, 0.2], [0.115, 0.27], [0.11, 0.285], [0.1, 0.283], [0.085, 0.22], [0.0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const coppa = new THREE.Mesh(new THREE.LatheGeometry(profilo, 36), ot); coppa.castShadow = true; g.add(coppa);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 20, PI * 1.15), ot); m.position.set(s * 0.1, 0.21, 0); m.rotation.set(0, 0, s > 0 ? -PI * 0.55 : PI * 0.55 + PI * 0.0); g.add(m); }
  g.add(box(0.2, 0.05, 0.2, pbr('#2A2018', { rough: 0.4, env: 0.5 }), { y: -0.025 })); g.scale.setScalar(1.3); g.position.y = 0.05 * 1.3; return g;
}
// i coriandoli: caduta lenta con ondeggio; anima(t0, t) (t0 = quando cominciano)
export function creaCoriandoli(n = 160) {
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.02, 0.012), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); im.frustumCulled = false;
  const cols = ['#FFD23F', '#FF3A6A', '#3AB8FF', '#5CFF9A', '#FFFFFF', '#FF8A2A']; for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(cols[i % cols.length]).multiplyScalar(1.3));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), P3 = V(), S3 = V(1, 1, 1);
  im.anima = (t0, t, { x = 0, z = 0, w = 1.6, h = 2.4 } = {}) => { const k = t - t0; im.visible = k > 0;
    for (let i = 0; i < n; i++) { const dt = k - 0.5 * rg(i * 1.7), cad = 0.32 + 0.2 * rg(i * 3.3), y = h - Math.max(0, dt) * cad * 1.6 - (dt < 0 ? 1e3 : 0);
      P3.set(x + (rg(i * 5.1) - 0.5) * w + 0.05 * Math.sin(k * 2 + i), Math.max(0.0, y), z + (rg(i * 7.3) - 0.5) * w * 0.7); E3.set(k * (2 + rg(i)) + i, k * 1.7 + i * 2, 0); Q.setFromEuler(E3); S3.setScalar(y <= 0 ? 0.0001 : 1); M4.compose(P3, Q, S3); im.setMatrixAt(i, M4); }
    im.instanceMatrix.needsUpdate = true; }; im.visible = false; return im;
}
// l'auto sportiva gialla di Guè (muso verso +z, ruote nere); per la scena finale
export async function creaSportiva() {
  const g = new THREE.Group();
  g.add(await m3('sportiva', { mat: pbr('#D9A820', { rough: 0.3, metal: 0.2, env: 0.6 }), spessore: 0.008 }), await m3('sportiva_vetri', { mat: pbr('#10161E', { rough: 0.05, metal: 0.6, env: 1.2 }), spessore: 0.004 }));
  return g;
}
// la torre di banconote (n strati, col × col mazzette per strato): alza(k) mostra k strati (k decimale = l'ultimo cresce). `bundle` = pilaBanconote di A
export function creaTorreSoldi(bundle, n = 40, col = 2) {
  const g = new THREE.Group(), pile = [], sc = 0.85;
  for (let i = 0; i < col * col; i++) { const p = bundle(n); p.scale.setScalar(sc); p.position.set(((i % col) - (col - 1) / 2) * 0.1, 0, (Math.floor(i / col) - (col - 1) / 2) * 0.1); p.rotation.y = (rg(i * 3.7) - 0.5) * 0.06; g.add(p); pile.push(p); }
  g.alza = (k) => pile.forEach((p) => p.altezza(k)); g.alto = n * 0.032 * sc; g.alza(n); return g;
}

// un portatile aperto con lo schermo vivo (verso +z): .schermo(t, { modo: 'codice' | 'allarme' | 'spento' })
export function creaPortatile() {
  const g = new THREE.Group(), tx = telaViva(256, 160), mt = new THREE.MeshBasicMaterial({ map: tx }); mt.color.setScalar(1.3);
  const cas = pbr('#2A2C32', { rough: 0.35, metal: 0.4 });
  g.add(box(0.28, 0.012, 0.19, cas, { y: 0.006 }));
  g.add(box(0.24, 0.003, 0.1, pbr('#0E0E12', { rough: 0.6 }), { y: 0.0135, z: 0.02 }));
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.09); lid.rotation.x = -0.32; g.add(lid);
  lid.add(box(0.28, 0.185, 0.008, cas, { y: 0.0925 }));
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.165), mt); sc.position.set(0, 0.0925, 0.0045); lid.add(sc);
  g.schermo = (t, { modo = 'codice', k = 1 } = {}) => {
    mt.color.setScalar(modo === 'spento' ? 0.05 : 1.3);
    if (modo === 'grafico') tx.ridisegna('g' + Math.round(clamp(k) * 24), (c, w, h) => {          // un grafico a barre che cresce (k 0…1); l'ultima barra è gialla
      c.fillStyle = '#0C1624'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,190,230,0.3)'; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(14, h * (0.16 + 0.17 * i)); c.lineTo(w - 14, h * (0.16 + 0.17 * i)); c.stroke(); }
      const vals = [0.3, 0.46, 0.38, 0.62, 0.84], bw = (w - 52) / 5;
      vals.forEach((v, i) => { const bh = h * 0.7 * v * clamp(k * 1.15 - i * 0.07); c.fillStyle = i === 4 ? '#FFD23F' : '#3AB8FF'; c.fillRect(26 + i * bw, h * 0.88 - bh, bw - 12, bh); }); });
    else if (modo === 'codice') tx.ridisegna('c' + Math.floor(t * 12), (c, w, h) => righeCodice(c, w, h, t, { vel: 4, righe: 10, col: '#5CFF9A' }));
    else if (modo === 'allarme') tx.ridisegna('a' + Math.floor(t * 6) % 2, (c, w, h) => { const on = Math.floor(t * 6) % 2; c.fillStyle = on ? '#4A0A0E' : '#1A0508'; c.fillRect(0, 0, w, h); righeCodice(c, w, h, t, { vel: 6, righe: 10, col: '#FF5A5A', fondo: 'rgba(0,0,0,0)', a0: 0.25 });
      c.fillStyle = '#FF2A2A'; c.font = M.font(h * 0.16, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ALLARME', w / 2, h * 0.5); });
    else tx.ridisegna('s', (c, w, h) => { c.fillStyle = '#05060A'; c.fillRect(0, 0, w, h); });
  };
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.schermo(0, { modo: 'codice' }); return g;
}

// ------------------------------------------------------------------ il negozio del lancio (Cap.11)
// Costruito con la facciata verso +z (il muro di dietro sta a z = 0): sul marciapiede sinistro si gira di PI/2 (ry) e guarda la strada. Larghezza 3,3 (x ±1,65), altezza 1,55, profondità 0,42.
// .apri(k) alza la saracinesca (0 chiusa … 1 aperta) · .luce(k) accende l'interno e il bagliore sul marciapiede · .accendi(fn) accende le lettere del neon «GTA 6» sopra la vetrina
export function creaNegozio() {
  const g = new THREE.Group(), L = 3.3, A = 1.55, Pz = 0.42, scuro = pbr('#15161B', { rough: 0.7, metal: 0.2, env: 0.3 }), cornice = pbr('#2B2D35', { rough: 0.45, metal: 0.5, env: 0.7 });
  const txFondo = carta((c, w, h) => {                                   // scaffali con scatole colorate (nessuna scritta, nessun marchio)
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6A4528'); gr.addColorStop(1, '#33200F'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const cols = ['#E0407A', '#3AA8E0', '#F2C230', '#5CC46A', '#9A5CE0', '#E8E4D4', '#E0703A'], rh = (h - 36) / 4;
    for (let r = 0; r < 4; r++) { const y = 18 + r * rh; c.fillStyle = '#1A1008'; c.fillRect(0, y + rh - 10, w, 10);
      for (let x = 14, i = 0; x < w - 50; i++) { const bw = 38 + 14 * rg(r * 17 + i), bh = rh - 22 - 8 * rg(r * 5 + i * 3); c.fillStyle = cols[Math.floor(rg(r * 31 + i * 7) * cols.length)]; c.fillRect(x, y + rh - 10 - bh, bw, bh); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + rh - 10 - bh, bw, 6); x += bw + 8; } }
  }, 1024, 400);
  const mFondo = new THREE.MeshBasicMaterial({ map: txFondo }), mPav = new THREE.MeshBasicMaterial({ color: '#7A4A26' }), mSof = new THREE.MeshBasicMaterial({ color: '#FFD8A0' });
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, 1.0), mFondo); fondo.position.set(0, 0.6, 0.03); g.add(fondo);
  const pav = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, Pz - 0.04), mPav); pav.rotation.x = -PI / 2; pav.position.set(0, 0.1, Pz / 2); g.add(pav);
  const sof = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, Pz - 0.04), mSof); sof.rotation.x = PI / 2; sof.position.set(0, 1.12, Pz / 2); g.add(sof);
  for (const s of [-1, 1]) g.add(box(0.2, A, Pz, scuro, { x: s * (L / 2 - 0.1), y: A / 2, z: Pz / 2 }));
  g.add(box(L, A - 1.12, Pz, scuro, { y: (1.12 + A) / 2, z: Pz / 2 })); g.add(box(L, 0.1, Pz, cornice, { y: 0.05, z: Pz / 2 }));
  const txSar = carta((c, w, h) => { c.fillStyle = '#8A9098'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) { c.fillStyle = y % 20 ? '#6A7078' : '#A8AEB6'; c.fillRect(0, y, w, 6); } }, 256, 256);
  const sar = new THREE.Group(); sar.position.set(0, 1.12, Pz + 0.012); g.add(sar);
  const lam = new THREE.Mesh(new THREE.BoxGeometry(L - 0.4, 1.02, 0.02), pbr('#FFFFFF', { map: txSar, rough: 0.5, metal: 0.6, env: 0.8 })); lam.position.y = -0.51; lam.castShadow = true; sar.add(lam);
  const ins = neon('GTA 6', { colore: '#FF3A8A', alto: 0.3 }); ins.position.set(0, 1.335, Pz + 0.03); g.add(ins); g.insegna = ins;
  const txGl = carta((c, w, h) => { const gr = c.createRadialGradient(w / 2, 0, 4, w / 2, 0, w * 0.5); gr.addColorStop(0, 'rgba(255,205,140,0.95)'); gr.addColorStop(1, 'rgba(255,160,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }, 256, 128);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.1, 1.5), new THREE.MeshBasicMaterial({ map: txGl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
  glow.rotation.x = -PI / 2; glow.position.set(0, 0.012, Pz + 0.75); g.add(glow);
  g.apri = (k) => { sar.visible = k < 0.995; sar.scale.y = Math.max(0.001, 1 - clamp(k)); };
  g.luce = (k) => { k = clamp(k); mFondo.color.setScalar(0.1 + 1.25 * k); mPav.color.set('#7A4A26').multiplyScalar(0.2 + 1.2 * k); mSof.color.set('#FFD8A0').multiplyScalar(0.1 + 1.3 * k); glow.material.opacity = 0.85 * k; glow.visible = k > 0.01; };
  g.accendi = (fn) => ins.accendi(fn);
  g.apri(0); g.luce(0); g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); return g;
}

// ------------------------------------------------------------------ cartelloni luminosi da strada con un disegno (gli «scandali» che si riaccendono; la fila di icone della chiusura)
const DIS_ICONA = {
  tazza: (c) => { c.beginPath(); c.moveTo(-62, -28); c.lineTo(62, -28); c.lineTo(50, 52); c.quadraticCurveTo(0, 82, -50, 52); c.closePath(); c.fill(); c.beginPath(); c.arc(70, 8, 26, -1.25, 1.3); c.stroke();
    for (const x of [-26, 4, 34]) { c.beginPath(); c.moveTo(x, -42); c.bezierCurveTo(x - 18, -62, x + 16, -72, x - 2, -96); c.stroke(); } },
  martello: (c) => { c.save(); c.rotate(-0.6); c.fillRect(-62, -78, 124, 54); c.fillRect(-9, -26, 18, 108); c.restore(); c.fillRect(-88, 70, 176, 20); },
  portatile: (c) => { c.strokeRect(-72, -66, 144, 100); c.fillRect(-100, 46, 200, 18); c.lineWidth = 9; for (const [y, ww] of [[-44, 70], [-22, 100], [0, 50], [20, 84]]) { c.beginPath(); c.moveTo(-58, y); c.lineTo(-58 + ww, y); c.stroke(); } },
  scatolone: (c) => { c.fillRect(-72, -14, 144, 86); c.beginPath(); c.moveTo(-72, -14); c.lineTo(-92, -58); c.lineTo(-6, -40); c.lineTo(-6, -14); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(72, -14); c.lineTo(92, -58); c.lineTo(6, -40); c.lineTo(6, -14); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(-14, -14, 28, 86); },
  megafono: (c) => { c.beginPath(); c.moveTo(-66, -22); c.lineTo(46, -70); c.lineTo(46, 70); c.lineTo(-66, 22); c.closePath(); c.fill(); c.fillRect(-98, -24, 36, 48); c.fillRect(-64, 24, 26, 56);
    c.lineWidth = 11; c.beginPath(); c.arc(56, 0, 44, -0.95, 0.95); c.stroke(); c.beginPath(); c.arc(56, 0, 76, -0.85, 0.85); c.stroke(); },
  giornale: (c) => { c.fillRect(-76, -86, 152, 172); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(-62, -72, 124, 30); c.fillRect(-62, -28, 54, 44); for (const y of [-28, -12, 4]) c.fillRect(2, y, 60, 7); for (const y of [30, 46, 62]) c.fillRect(-62, y, 124, 7); },
  punto: (c) => { c.font = M.font(210, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, 10); },
};
// tipo: 'tazza' | 'martello' | 'portatile' | 'scatolone' | 'megafono' | 'giornale' | 'punto'; il disegno sta a 1,0 m dal piede del palo (largo 0,56): .accendi(k) 0 spento … 1 acceso
export function creaIcona(tipo = 'tazza') {
  const g = new THREE.Group(), SF = { tazza: '#B8683A', martello: '#2A5AA8', portatile: '#1F9A5A', scatolone: '#D98A2A', megafono: '#C8282C', giornale: '#6A6458', punto: '#6A3AB8' }, bg = SF[tipo] || '#555555', dim = 0.56;
  const tx = carta((c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); const gr = c.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w * 0.72); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2); c.fillStyle = '#FFFFFF'; c.strokeStyle = '#FFFFFF'; c.lineWidth = 14; c.lineJoin = 'round'; c.lineCap = 'round'; (DIS_ICONA[tipo] || DIS_ICONA.punto)(c); c.restore(); }, 256, 256);
  const mat = new THREE.MeshBasicMaterial({ map: tx });
  g.add(box(dim + 0.06, dim + 0.06, 0.035, pbr('#101014', { rough: 0.5, metal: 0.4, env: 0.5 }), { y: 1.0 }));
  const fc = new THREE.Mesh(new THREE.PlaneGeometry(dim, dim), mat); fc.position.set(0, 1.0, 0.0195); g.add(fc);
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10), pbr('#2A2C32', { rough: 0.5, metal: 0.5 })); palo.position.y = 0.36; g.add(palo);
  const txAl = carta((c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }, 128, 128);
  const alo = new THREE.Mesh(new THREE.PlaneGeometry(dim * 1.9, dim * 1.9), new THREE.MeshBasicMaterial({ map: txAl, color: bg, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); alo.position.set(0, 1.0, 0.04); g.add(alo);
  // alone leggero: da vicino un alone forte «brucia» il pannello (il cartellone arancione diventava un quadrato bianco)
  g.accendi = (k) => { k = clamp(k); mat.color.setScalar(0.1 + 0.8 * k); alo.material.opacity = 0.34 * k; alo.visible = k > 0.01; };
  g.accendi(0); return g;
}

// ------------------------------------------------------------------ i set e le tabelle di luce (le raccoglie cap/d.js)
export const SETS = { camera_hotel: setCameraHotel, reparto: setReparto, covo: setCovo };
export const TONO = { camera_hotel: { ombre: '#0A1428', luci: '#FFD8B0', forza: 0.14 }, reparto: { ombre: '#0C1A22', luci: '#E8F4FF', forza: 0.12 }, covo: { ombre: '#0A0818', luci: '#B8FFD8', forza: 0.14 } };
export const FILL = { camera_hotel: 1.0, reparto: 1.1, covo: 0.9 };
export const ESPO = { camera_hotel: 1.15, reparto: 1.15, covo: 1.3 };
