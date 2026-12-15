// gta_a.js: i set del gruppo A del film «Il lato oscuro di GTA» (scala dei pupazzetti: un adulto è alto circa 1 m, tavoli 0,42, sedie 0,26, porte 1,3, soffitti 2).
//   CONDIVISI (costruiti una volta sola, li usano tutti i gruppi: leggi sets/ANCORE_a.md):
//     banco  → lo «studio degli oggetti»: fondo scuro lucido, tavolo al centro, luce forte di lato, polvere. setBanco()
//     strada → una via di 30 m con marciapiedi, palazzi, lampioni, folla, polizia, taxi, palme. setStrada()
//   del gruppo A: hotel (la camera della chiavetta), studio97 (lo studio di Dundee), lord (la Camera dei Lord).
// Ogni set: async function setX() → { scene, update(t, opzioni), ancore: { chiave: { p: [x, y, z], ry } }, … }.
// update è una funzione pura del tempo (lo si chiama in ogni inquadratura: S.banco.update(t, { fondo: 'bordo' })).
// Gli oggetti del banco (giornale, scatolaGioco, pilaBanconote, timbro, calendario, martelletto, disco, pannello) sono funzioni esportate:
// fanno un Group da aggiungere a una scena; le animazioni sono metodi del Group (g.premi(k), g.batti(k), …).
import * as THREE from 'three';
import * as M from '../lib/motion.js';
import { toon } from './pupazzo.js';
import { modello, tornio, scatola } from './modelli.js';
import { pbr, T, polvere, raggio, alone, passatoia, vistaNY } from './look.js';
import * as MT from './materiali.js';
import { V, PI, rg, sm, tela, carta, telaViva, luce, fondale, piano, cielo, box, m3, particelle, quadro, folla, postiFolla, neon } from './aiuti.js';
const { clamp, lerp } = M;
const E = M.E;
const SERIF = '"Times New Roman","Liberation Serif","DejaVu Serif",serif';
const font = (dim, peso = 900, fam = 'Sub') => M.font(dim, peso, fam);

// ------------------------------------------------------------------ pezzi comuni
// luci di un set: emisferica + una luce direzionale con le ombre
export function luci(sc, { hemi = [0xFFF0E0, 0x3A2A20, 0.6], sole = null, ombra = 2048, box: b = 5 } = {}) {
  const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]); sc.add(h);
  let s = null;
  if (sole) {
    s = new THREE.DirectionalLight(sole.colore ?? 0xFFE8D0, sole.k ?? 2.4); s.position.set(...sole.da); s.target.position.set(...(sole.a || [0, 0, 0])); sc.add(s.target);
    s.castShadow = true; s.shadow.mapSize.set(ombra, ombra); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02;
    Object.assign(s.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.5, far: 80 }); sc.add(s);
  }
  return { hemi: h, sole: s };
}
export function punto(sc, col, k, dist, pos, ombra = false) { const p = new THREE.PointLight(col, k, dist, 1.6); p.position.set(...pos); if (ombra) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; } sc.add(p); return p; }
// spezza un testo in righe che stanno in maxW (ctx con il font già impostato)
export function righe(c, testo, maxW) {
  const out = [];
  for (const blocco of String(testo).split('\n')) {
    let riga = '';
    for (const parola of blocco.split(' ')) { const prova = riga ? riga + ' ' + parola : parola; if (riga && c.measureText(prova).width > maxW) { out.push(riga); riga = parola; } else riga = prova; }
    out.push(riga);
  }
  return out;
}
// scrive un testo (anche su più righe) centrato in (x, y) rimpicciolendo il carattere finché sta in w × h
export function scrittaIn(c, testo, x, y, w, h, { peso = 900, fam = 'Sub', colore = '#111', maxDim = 200, interlinea = 1.05, align = 'center', contorno = null } = {}) {
  let dim = maxDim, rr;
  for (; dim > 8; dim -= 2) { c.font = font(dim, peso, fam); rr = righe(c, testo, w); if (rr.length * dim * interlinea <= h && rr.every((q) => c.measureText(q).width <= w)) break; }
  c.font = font(dim, peso, fam); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const y0 = y - (rr.length - 1) * dim * interlinea / 2, xx = align === 'left' ? x - w / 2 : align === 'right' ? x + w / 2 : x;
  rr.forEach((q, i) => { if (contorno) { c.strokeStyle = contorno[0]; c.lineWidth = contorno[1]; c.strokeText(q, xx, y0 + i * dim * interlinea); } c.fillStyle = colore; c.fillText(q, xx, y0 + i * dim * interlinea); });
  return dim;
}
const colHSL = (col) => { const k = new THREE.Color(col), h = {}; k.getHSL(h); return h; };
const hsl = (h, s, l, a = 1) => `hsla(${Math.round(h * 360)},${Math.round(s * 100)}%,${Math.round(l * 100)}%,${a})`;
const ottone = () => MT.ottone('#C9A24E');
const grana = (c, w, h, n = 1400, a = 0.04, seme = 1) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${rg(i + seme) > 0.5 ? '255,255,255' : '0,0,0'},${a * rg(i * 1.7 + seme)})`; c.fillRect(rg(i * 2.3 + seme) * w, rg(i * 4.1 + seme) * h, 1 + 2 * rg(i + 5), 1 + 2 * rg(i + 8)); } };

// ================================================================== OGGETTI DEL BANCO (funzioni esportate: servono a tutti i gruppi)
// ------------------------------------------------------------------ il giornale: due fogli piegati con la prima pagina; g.titolo('TITOLO\nsu due righe', 'sottotitolo') la ridisegna
function paginaGiornale(c, w, h, { titolo = 'TITOLO', sotto = '', testata = 'LA VOCE', data = '', foto = 'folla', carta: cc = '#E4DCC6', seme = 3 } = {}) {
  c.fillStyle = cc; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(110,84,40,${0.05 * rg(i + seme)})`; c.fillRect(rg(i * 1.3 + seme) * w, rg(i * 2.7 + seme) * h, 1 + 3 * rg(i + 9), 1 + 3 * rg(i + 11)); }
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.0)'); g.addColorStop(1, 'rgba(70,50,20,0.16)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#17140E'; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = `900 ${Math.round(h * 0.078)}px ${SERIF}`; c.fillText(testata, w / 2, h * 0.093);
  c.fillRect(w * 0.04, h * 0.108, w * 0.92, 5); c.fillRect(w * 0.04, h * 0.118, w * 0.92, 1.6);
  c.font = `600 ${Math.round(h * 0.021)}px ${SERIF}`; c.textAlign = 'left'; c.fillText(data, w * 0.045, h * 0.146); c.textAlign = 'right'; c.fillText('EDIZIONE STRAORDINARIA', w * 0.955, h * 0.146);
  c.fillRect(w * 0.04, h * 0.155, w * 0.92, 1.6);
  // il titolo: nero, grosso, su una o più righe
  const hT = h * 0.2;
  scrittaIn(c, titolo, w / 2, h * 0.165 + hT / 2, w * 0.9, hT, { peso: 900, fam: 'Sub', colore: '#120F0A', maxDim: h * 0.1, interlinea: 1.0 });
  if (sotto) scrittaIn(c, sotto, w / 2, h * 0.395, w * 0.88, h * 0.05, { peso: 700, fam: SERIF, colore: '#2A241A', maxDim: h * 0.033 });
  // la foto (retinata): sagome
  if (foto) {
    const fx = w * 0.05, fy = h * 0.43, fw = w * 0.9, fh = h * 0.29;
    const gg = c.createLinearGradient(0, fy, 0, fy + fh); gg.addColorStop(0, '#6E6A60'); gg.addColorStop(1, '#2E2C28'); c.fillStyle = gg; c.fillRect(fx, fy, fw, fh);
    c.fillStyle = 'rgba(8,8,8,0.82)';
    if (foto === 'folla') { for (let i = 0; i < 26; i++) { const x = fx + fw * (0.04 + 0.92 * rg(i * 3 + seme)), s = 0.7 + 0.8 * rg(i + 4), y = fy + fh * (0.55 + 0.4 * rg(i * 5 + seme)); c.beginPath(); c.arc(x, y - 34 * s, 17 * s, 0, 7); c.fill(); c.fillRect(x - 24 * s, y - 16 * s, 48 * s, 70 * s); } }
    else if (foto === 'tribunale') { for (let i = 0; i < 6; i++) c.fillRect(fx + fw * (0.1 + i * 0.15), fy + fh * 0.3, fw * 0.05, fh * 0.65); c.beginPath(); c.moveTo(fx + fw * 0.05, fy + fh * 0.3); c.lineTo(fx + fw * 0.5, fy + fh * 0.04); c.lineTo(fx + fw * 0.95, fy + fh * 0.3); c.fill(); c.fillRect(fx + fw * 0.04, fy + fh * 0.93, fw * 0.92, fh * 0.07); }
    else if (foto === 'scatola') { c.fillRect(fx + fw * 0.34, fy + fh * 0.12, fw * 0.32, fh * 0.76); c.fillStyle = 'rgba(210,205,195,0.6)'; c.fillRect(fx + fw * 0.37, fy + fh * 0.17, fw * 0.26, fh * 0.45); }
    else if (foto === 'uomo') { c.beginPath(); c.arc(fx + fw * 0.5, fy + fh * 0.36, fh * 0.2, 0, 7); c.fill(); c.fillRect(fx + fw * 0.3, fy + fh * 0.58, fw * 0.4, fh * 0.42); }
    else if (foto === 'schermo') { c.fillStyle = 'rgba(190,205,215,0.55)'; c.fillRect(fx + fw * 0.2, fy + fh * 0.1, fw * 0.6, fh * 0.6); c.fillStyle = 'rgba(8,8,8,0.82)'; c.fillRect(fx + fw * 0.4, fy + fh * 0.7, fw * 0.2, fh * 0.2); }
    c.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = fy; y < fy + fh; y += 3) c.fillRect(fx, y, fw, 1);
    c.strokeStyle = '#17140E'; c.lineWidth = 3; c.strokeRect(fx, fy, fw, fh);
  }
  // le colonne di testo (righe grigie)
  c.fillStyle = 'rgba(30,26,18,0.55)';
  for (let col = 0; col < 3; col++) for (let r = 0; r < 18; r++) { const y = h * 0.745 + r * h * 0.0135; if (y > h * 0.97) break; const x = w * 0.05 + col * w * 0.31; c.fillRect(x, y, w * 0.28 * (0.82 + 0.18 * rg(r * 7 + col + seme)), 3.2); }
}
export function giornale(titolo = 'TITOLO', { sotto = '', testata = 'LA VOCE', data = 'GIOVEDÌ', foto = 'folla', seme = 3, carta: cc = '#E4DCC6', larg = 0.2, alto = 0.28 } = {}) {
  const g = new THREE.Group(), W = 560, H = Math.round(W * alto / larg);
  const tx = telaViva(W, H); g.userData.tx = tx;
  const opz = { titolo, sotto, testata, data, foto, seme, carta: cc };
  const ridisegna = () => tx.ridisegna(JSON.stringify(opz), (c, w, h) => paginaGiornale(c, w, h, opz));
  ridisegna();
  g.titolo = (t, s) => { opz.titolo = t; if (s !== undefined) opz.sotto = s; ridisegna(); return g; };
  // due fogli leggermente curvi (uno sopra l'altro) e uno spessore
  const geo = new THREE.PlaneGeometry(larg, alto, 10, 10); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.006 * Math.cos(x / larg * PI) * 0.8 + 0.004 * (y / alto)); }
  geo.computeVertexNormals();
  const sopra = new THREE.Mesh(geo, pbr('#FFFFFF', { map: tx, rough: 0.9, env: 0.1 })); sopra.rotation.x = -PI / 2; sopra.position.y = 0.0042; sopra.castShadow = true; sopra.receiveShadow = true; g.add(sopra);
  for (let i = 0; i < 3; i++) { const sott = new THREE.Mesh(new THREE.PlaneGeometry(larg * (0.99 - i * 0.004), alto * (0.995 - i * 0.003), 4, 4), pbr(i % 2 ? '#D4CCB6' : '#DCD4BE', { rough: 0.95 })); sott.rotation.x = -PI / 2; sott.position.y = 0.0036 - i * 0.0012; sott.receiveShadow = true; g.add(sott); }
  g.larg = larg; g.alto = alto; return g;
}

// ------------------------------------------------------------------ la scatola di un gioco generico (senza marchi): arte a tinta unica (tramonto, sole, palme, grattacieli) e una barra col titolo vuota
function arteScatola(c, w, h, col, titolo = '') {
  const { h: hh } = colHSL(col);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hsl(hh, 0.7, 0.10)); g.addColorStop(0.42, hsl(hh, 0.8, 0.34)); g.addColorStop(0.68, hsl((hh + 0.06) % 1, 0.9, 0.58)); g.addColorStop(1, hsl(hh, 0.6, 0.12));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = hsl((hh + 0.08) % 1, 1, 0.82); c.beginPath(); c.arc(w * 0.5, h * 0.56, w * 0.21, 0, 7); c.fill();
  c.fillStyle = hsl(hh, 0.8, 0.30); for (let i = 0; i < 7; i++) c.fillRect(w * 0.28, h * (0.48 + i * 0.026), w * 0.44, 3 + i * 1.4);
  c.fillStyle = hsl(hh, 0.7, 0.07);
  for (let i = 0; i < 14; i++) { const x = w * (0.04 + 0.068 * i), hb = h * (0.14 + 0.22 * rg(i * 3.7 + 2)), wb = w * 0.05; c.fillRect(x, h * 0.74 - hb, wb, hb + h * 0.1); }
  for (const x of [0.12, 0.88]) { c.beginPath(); c.moveTo(w * x - 6, h * 0.84); c.lineTo(w * x + 6, h * 0.84); c.lineTo(w * x + 2, h * 0.5); c.lineTo(w * x - 2, h * 0.5); c.fill(); for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(w * x, h * 0.5); c.quadraticCurveTo(w * x + (k - 2.5) * 22, h * 0.4, w * x + (k - 2.5) * 34, h * 0.52); c.lineWidth = 5; c.strokeStyle = c.fillStyle; c.stroke(); } }
  c.fillStyle = '#0A0A0C'; c.fillRect(0, h * 0.84, w, h * 0.16);
  if (titolo) scrittaIn(c, titolo, w / 2, h * 0.92, w * 0.84, h * 0.1, { colore: '#F2F2F2', maxDim: h * 0.1 });
  else { c.fillStyle = '#F2F2F2'; c.fillRect(w * 0.12, h * 0.89, w * 0.55, h * 0.035); c.fillRect(w * 0.12, h * 0.94, w * 0.3, h * 0.016); c.fillStyle = hh > 0.5 ? '#FF5A8A' : '#FFD23F'; c.fillRect(w * 0.8, h * 0.89, w * 0.08, h * 0.07); }
  c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, 0, w, h * 0.03); grana(c, w, h, 900, 0.05);
}
const ARTE = {};
export function texScatola(colore = '#E0407A', titolo = '') {
  const k = colore + titolo; if (!ARTE[k]) ARTE[k] = carta((c, w, h) => arteScatola(c, w, h, colore, titolo), 360, 512); return ARTE[k];
}
export function scatolaGioco(colore = '#E0407A', { titolo = '', dim = 1 } = {}) {
  const g = new THREE.Group(), w = 0.14 * dim, h = 0.195 * dim, d = 0.016 * dim;
  const lato = pbr('#101014', { rough: 0.5, env: 0.3 }), fr = pbr('#FFFFFF', { map: texScatola(colore, titolo), rough: 0.35, env: 0.7 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [lato, lato, lato, lato, fr, pbr('#0C0C10', { rough: 0.5 })]); m.castShadow = true; m.receiveShadow = true; m.position.y = h / 2; g.add(m);
  const dorso = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.7, h * 0.9), pbr(colore, { rough: 0.4 })); dorso.rotation.y = -PI / 2; dorso.position.set(-w / 2 - 0.0006, h / 2, 0); g.add(dorso);
  g.larg = w; g.alto = h; return g;
}

// ------------------------------------------------------------------ banconote: una mazzetta (fascetta di carta al centro) e le pile: pilaBanconote(n) = n mazzette a mattoni; g.altezza(k) mostra solo il k-esimo (0..n, anche frazionario)
function texBanconota() {
  return carta((c, w, h) => {
    c.fillStyle = '#86B284'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(30,70,40,0.55)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) c.strokeRect(10 + i * 6, 10 + i * 6, w - 20 - i * 12, h - 20 - i * 12);
    c.strokeStyle = 'rgba(40,90,50,0.45)'; c.lineWidth = 1.6; for (let k = 0; k < 7; k++) { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, h / 2 + Math.sin(x * 0.045 + k) * (14 + k * 4)); c.stroke(); }
    c.fillStyle = 'rgba(180,215,170,0.8)'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.19, h * 0.34, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,70,40,0.7)'; c.lineWidth = 4; c.stroke();
    c.fillStyle = 'rgba(25,70,40,0.9)'; c.font = font(h * 0.3, 900); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('100', w / 2, h / 2 + 4); c.font = font(h * 0.22, 900); c.fillText('100', w * 0.12, h * 0.2); c.fillText('100', w * 0.88, h * 0.8);
    grana(c, w, h, 900, 0.06);
  }, 512, 220);
}
function texBordoCarta() { return carta((c, w, h) => { c.fillStyle = '#E8E4D4'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(70,110,70,0.55)'; c.lineWidth = 2; for (let y = 0; y < h; y += 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = 'rgba(90,130,80,0.5)'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8); }, 128, 64); }
export function pilaBanconote(n = 10, { colonne = 1 } = {}) {
  const g = new THREE.Group(), tx = texBanconota(), bordo = pbr('#FFFFFF', { map: texBordoCarta(), rough: 0.9 }), top = pbr('#FFFFFF', { map: tx, rough: 0.8 }), fascia = pbr('#D9C9A0', { rough: 0.9 });
  const w = 0.15, h = 0.032, d = 0.066, mz = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group(), blocco = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bordo, bordo, top, bordo, bordo, bordo]); blocco.castShadow = true; blocco.receiveShadow = true; m.add(blocco);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, h + 0.002, d + 0.002), fascia); f.castShadow = true; m.add(f);
    const col = i % colonne, liv = Math.floor(i / colonne), alt = liv % 2;
    m.position.set(0.0 + (col - (colonne - 1) / 2) * (w + 0.01) * 0.0, h / 2 + liv * h, 0); m.rotation.y = (alt ? PI / 2 : 0) + (rg(i * 3.3) - 0.5) * 0.1; m.userData.base = m.position.y; g.add(m); mz.push(m);
  }
  g.altezza = (k) => mz.forEach((m, i) => { const s = clamp(k - i); m.visible = s > 0.001; m.scale.set(1, Math.max(0.001, s), 1); m.position.y = m.userData.base - (1 - s) * 0.016; });
  g.mazzette = mz; g.alto = n * h; return g;
}
// una banconota sola che vola (carta sottile con la stessa texture); la anima il chiamante
export function banconota() { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.064), pbr('#FFFFFF', { map: texBanconota(), rough: 0.8, lato: THREE.DoubleSide })); m.castShadow = true; return m; }
// una moneta d'oro (cilindro basso con bordo zigrinato); monete(n) = una pila
export function monete(n = 6, { r = 0.03, colore = '#D9AE3C' } = {}) {
  const g = new THREE.Group(), mt = MT.ottone(colore);
  for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.006, 40), mt); c.position.y = 0.003 + i * 0.0064; c.rotation.y = rg(i) * 3; c.castShadow = true; g.add(c); }
  g.alto = n * 0.0064; return g;
}

// ------------------------------------------------------------------ il timbro: g.premi(k) 0 = alzato, 1 = premuto (a k = 1 compare l'impronta sul piano); testo = parole dell'impronta
export function timbro(testo = 'APPROVATO', { colore = '#B01818', larg = 0.1 } = {}) {
  const g = new THREE.Group(), legno = MT.legno('#3A2316', 2), nero = pbr('#17171A', { rough: 0.9 }), ot = ottone();
  const corpo = new THREE.Group(); g.add(corpo);
  const base = new THREE.Mesh(new THREE.BoxGeometry(larg, 0.014, larg * 0.42), nero); base.position.y = 0.007; base.castShadow = true; corpo.add(base);
  const piastra = new THREE.Mesh(new THREE.BoxGeometry(larg * 0.94, 0.012, larg * 0.37), legno); piastra.position.y = 0.02; piastra.castShadow = true; corpo.add(piastra);
  const manico = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.012, 0], [0.012, 0.03], [0.008, 0.045], [0.009, 0.075], [0.022, 0.09], [0.026, 0.105], [0.02, 0.118], [0.0, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 28), legno); manico.position.y = 0.026; manico.castShadow = true; corpo.add(manico);
  const anello = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 24), ot); anello.position.y = 0.03; corpo.add(anello);
  const tx = carta((c, w, h) => { c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(-0.06); c.strokeStyle = colore; c.fillStyle = colore; c.globalAlpha = 0.9; c.lineWidth = 12; c.strokeRect(-w * 0.45, -h * 0.4, w * 0.9, h * 0.8); c.lineWidth = 4; c.strokeRect(-w * 0.41, -h * 0.34, w * 0.82, h * 0.68);
    scrittaIn(c, testo, 0, 0, w * 0.76, h * 0.5, { colore, maxDim: 120 }); for (let i = 0; i < 700; i++) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${0.5 * rg(i)})`; c.fillRect(-w / 2 + rg(i * 2.1) * w, -h / 2 + rg(i * 3.7) * h, 2 + 3 * rg(i + 4), 2 + 2 * rg(i + 6)); } c.restore(); }, 512, 256);
  const imp = new THREE.Mesh(new THREE.PlaneGeometry(larg * 1.1, larg * 0.55), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color: 0xB0B0B0 })); imp.rotation.x = -PI / 2; imp.position.y = 0.0015; imp.visible = false; g.add(imp);
  g.impronta = imp; g.premi = (k) => { corpo.position.y = lerp(0.14, 0, E.inCubic(clamp(k))); imp.visible = k >= 0.999; };
  g.premi(0); return g;
}

// ------------------------------------------------------------------ il calendario da tavolo: blocco con la pagina del giorno (mese 0 = pagina dell'anno: «ANNO 1997» grande); g.imposta(giorno, mese, anno); g.volta(k) 0..1: la pagina in cima si stacca e vola via
const MESI = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO', 'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];
function paginaCalendario(c, w, h, giorno, mese, anno) {
  c.fillStyle = '#F4F0E6'; c.fillRect(0, 0, w, h); grana(c, w, h, 500, 0.04);
  c.fillStyle = '#B4161C'; c.fillRect(0, 0, w, h * 0.22); c.fillStyle = '#F4F0E6'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(w * (0.1 + i * 0.1), h * 0.05, 7, 0, 7); c.fill(); }
  c.font = font(h * 0.085, 900); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#F4F0E6'; c.fillText(mese === 0 ? 'ANNO' : `${MESI[(mese - 1 + 12) % 12]} ${anno}`, w / 2, h * 0.14);
  c.fillStyle = '#1A1612'; c.font = font(h * (mese === 0 ? 0.34 : 0.5), 900); c.fillText(String(giorno), w / 2, h * 0.6);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(w * 0.1, h * 0.88, w * 0.8, 2);
}
export function calendario(giorno = 1, mese = 1, anno = 1997) {
  const g = new THREE.Group(), W = 360, H = 400, tx = telaViva(W, H), tx2 = telaViva(W, H);
  const dati = { giorno, mese, anno };
  const ridis = () => { tx.ridisegna(JSON.stringify(dati), (c, w, h) => paginaCalendario(c, w, h, dati.giorno, dati.mese, dati.anno)); };
  ridis();
  const larg = 0.16, alto = 0.18;
  const base = new THREE.Mesh(new THREE.BoxGeometry(larg * 1.1, 0.012, 0.07), pbr('#23232A', { rough: 0.5 })); base.position.set(0, 0.006, 0.0); base.castShadow = true; g.add(base);
  const dorso = new THREE.Mesh(new THREE.BoxGeometry(larg, alto, 0.016), pbr('#2A2A32', { rough: 0.6 })); dorso.position.set(0, 0.012 + alto / 2, -0.012); dorso.rotation.x = -0.18; dorso.castShadow = true; g.add(dorso);
  const perno = new THREE.Group(); perno.position.set(0, 0.012 + alto * 0.97, 0.0); perno.rotation.x = -0.18; g.add(perno);
  const pag = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.94, alto * 0.94), pbr('#FFFFFF', { map: tx, rough: 0.9 })); pag.position.set(0, -alto * 0.47, 0.0095); pag.castShadow = true; perno.add(pag);
  const pag2 = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.94, alto * 0.94), pbr('#FFFFFF', { map: tx2, rough: 0.9 })); pag2.position.set(0, -alto * 0.47, 0.0093); perno.add(pag2); pag2.visible = false;
  const vola = new THREE.Group(); vola.position.copy(perno.position); vola.rotation.copy(perno.rotation); g.add(vola); const pv = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.94, alto * 0.94), pbr('#FFFFFF', { map: tx2, rough: 0.9, lato: THREE.DoubleSide })); pv.position.set(0, -alto * 0.47, 0.011); vola.add(pv); vola.visible = false;
  g.imposta = (gi, me, an) => { dati.giorno = gi; dati.mese = me; dati.anno = an; ridis(); return g; };
  // la pagina del giorno prima (g.imposta lo giorno nuovo): volta(k, giornoVecchio, meseVecchio, annoVecchio)
  g.volta = (k, g0, m0, a0) => { if (k <= 0) { vola.visible = false; pag2.visible = false; return; } tx2.ridisegna(`${g0}-${m0}-${a0}`, (c, w, h) => paginaCalendario(c, w, h, g0, m0, a0)); vola.visible = k < 1; pv.material.map = tx2;
    pv.position.set(0, -alto * 0.47 + k * 0.12, 0.011 + 0.3 * k * k); vola.rotation.x = -0.18 - k * 1.7; vola.rotation.z = k * 0.5; };
  g.larg = larg; g.alto = alto; return g;
}

// ------------------------------------------------------------------ il martelletto del giudice col suo blocco: g.batti(k) 0 = alzato, 1 = colpo
export function martelletto() {
  const g = new THREE.Group(), legno = MT.legno('#4A2A18', 2.4), ot = ottone();
  const blocco = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.07, 0.012], [0.058, 0.02], [0.058, 0.03], [0.045, 0.036], [0, 0.036]].map(([r, y]) => new THREE.Vector2(r, y)), 32), legno); blocco.castShadow = true; blocco.receiveShadow = true; g.add(blocco);
  const asta = new THREE.Group(); asta.position.set(-0.11, 0.036, 0); g.add(asta);
  const manico = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.19, 16), legno); manico.rotation.z = PI / 2; manico.position.x = 0.09; manico.castShadow = true; asta.add(manico);
  const testa = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.085, 28), legno); testa.position.set(0.19, 0, 0); testa.rotation.x = PI / 2; testa.castShadow = true; asta.add(testa);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.006, 28), ot); f.position.set(0.19, 0, s * 0.036); f.rotation.x = PI / 2; asta.add(f); }
  // alzato: l'asta gira intorno all'impugnatura; colpo: la testa tocca il blocco (centro a x = 0)
  g.batti = (k) => { const a = lerp(0.95, 0.0, E.inCubic(clamp(k))); asta.rotation.z = a; asta.position.set(-0.19 * Math.cos(a) * 0 - 0.19 + 0.19 * (1 - Math.cos(a)), 0.036 + 0.022 + 0.19 * Math.sin(a) - 0.0, 0); };
  g.batti(0); return g;
}

// ------------------------------------------------------------------ un disco ottico (CD/DVD): argento con l'arcobaleno; il chiamante lo gira (rotation.y)
export function disco(r = 0.06) {
  const tx = carta((c, w, h) => { c.fillStyle = '#C8CCD4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 360; i += 2) { c.fillStyle = `hsla(${i},90%,70%,0.16)`; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w / 2, (i - 1) * PI / 180, (i + 2) * PI / 180); c.fill(); }
    for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(255,255,255,${0.04 + 0.05 * rg(k)})`; c.lineWidth = 1; c.beginPath(); c.arc(w / 2, h / 2, w * (0.18 + 0.3 * k / 40), 0, 7); c.stroke(); } }, 512, 512);
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.RingGeometry(r * 0.17, r, 64), pbr('#FFFFFF', { map: tx, rough: 0.5, metal: 0.15, env: 0.3, lato: THREE.DoubleSide })); s.rotation.x = -PI / 2; s.castShadow = true;
  // mappa le uv del disco in modo che l'arcobaleno giri col disco
  const uv = s.geometry.attributes.uv, pos = s.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * r), 0.5 + pos.getY(i) / (2 * r));
  g.add(s); const anello = new THREE.Mesh(new THREE.RingGeometry(r * 0.17, r * 0.27, 40), pbr('#E6E8EE', { rough: 0.55, metal: 0.15, env: 0.3, lato: THREE.DoubleSide })); anello.rotation.x = -PI / 2; anello.position.y = 0.0004; g.add(anello);
  g.disco = s; return g;
}

// ------------------------------------------------------------------ un pannello con una tela da ridisegnare (grafici, contatori, scritte): p.disegna(chiave, (ctx, w, h) => …); chiave diversa = ridisegna
export function pannello(larg = 0.9, alto = 0.5, { sfondo = '#0C0E14', cornice = '#C9A24E', px = 1024 } = {}) {
  const g = new THREE.Group(), tx = telaViva(px, Math.round(px * alto / larg));
  tx.ridisegna('v', (c, w, h) => { c.fillStyle = sfondo; c.fillRect(0, 0, w, h); });
  const fr = new THREE.Mesh(new THREE.PlaneGeometry(larg, alto), new THREE.MeshBasicMaterial({ map: tx, toneMapped: true })); fr.position.z = 0.012; g.add(fr);
  const cor = MT.ottone(cornice).clone(); cor.roughness = 0.5; cor.metalness = 0.6;   // cornice meno a specchio: niente lampo di luce sul bordo
  for (const [bw, bh, x, y] of [[larg + 0.04, 0.02, 0, alto / 2 + 0.01], [larg + 0.04, 0.02, 0, -alto / 2 - 0.01], [0.02, alto, -larg / 2 - 0.01, 0], [0.02, alto, larg / 2 + 0.01, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.03), cor); b.position.set(x, y, 0.01); b.castShadow = true; g.add(b); }
  const dietro = new THREE.Mesh(new THREE.BoxGeometry(larg + 0.04, alto + 0.04, 0.012), pbr('#14141A', { rough: 0.6 })); dietro.position.z = 0.0; g.add(dietro);
  g.disegna = (k, fn) => tx.ridisegna(k, fn); g.tela = tx; g.larg = larg; g.alto = alto; return g;
}

// ================================================================== 1. BANCO: lo studio degli oggetti
const FONDI = {
  bordo: ['#14040A', '#721228', '#050204'], notte: ['#050916', '#233B78', '#03050C'], nero: ['#020203', '#1B1B24', '#000000'], rosso: ['#160303', '#A81E22', '#060101'],
  verde: ['#02130A', '#1A6A3E', '#010704'], oro: ['#130D02', '#94701A', '#080500'], grigio: ['#08090C', '#4A5262', '#030304'], ghiaccio: ['#050A12', '#3E6488', '#020306'], viola: ['#0C0414', '#4A1E78', '#030108'],
};
function disegnaFondo(c, w, h, [c0, c1, c2]) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(0.62, c0); g.addColorStop(0.8, c2); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(0, 0, w, h);
  // la luce che nasce dietro il tavolo (nel mezzo della tela: è il lato -z del cilindro)
  const r = c.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, h * 0.62); r.addColorStop(0, c1); r.addColorStop(0.5, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = 0.95; c.fillStyle = r; c.beginPath(); c.ellipse(w * 0.5, h * 0.5, w * 0.19, h * 0.62, 0, 0, 7); c.fill(); c.restore();
  // una banda scura in basso per il pavimento e il ripiegamento verso il nero in alto e ai lati
  const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0.92)'); e.addColorStop(0.22, 'rgba(0,0,0,0.5)'); e.addColorStop(0.5, 'rgba(0,0,0,0)'); e.addColorStop(0.78, 'rgba(0,0,0,0.5)'); e.addColorStop(1, 'rgba(0,0,0,0.92)'); c.fillStyle = e; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(255,255,255,${0.03 * rg(i)})`; c.fillRect(rg(i * 1.9) * w, rg(i * 3.3) * h, 2, 2); }
}
export async function setBanco() {
  const sc = new THREE.Scene(); sc.fog = null;
  const RC = 7.5, HC = 9, TAV = 0.42;
  // il fondo: un cilindro intorno, con una tela che cambia colore
  const fondoTx = telaViva(1024, 512);
  const fondoM = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, HC, 64, 1, true), new THREE.MeshBasicMaterial({ map: fondoTx, side: THREE.BackSide, fog: false, depthWrite: false }));
  fondoM.position.y = HC / 2 - 0.2; fondoM.renderOrder = -10; sc.add(fondoM);
  // il pavimento lucido, scuro
  const pav = new THREE.Mesh(new THREE.CircleGeometry(RC - 0.05, 72), pbr('#0C0A0D', { rough: 0.28, metal: 0.05, env: 0.3, bump: 0 })); pav.rotation.x = -PI / 2; pav.receiveShadow = true; sc.add(pav);
  // il tavolo: piano nero lucido col bordo d'ottone, base di legno scuro
  const tavoloG = new THREE.Group(); sc.add(tavoloG);
  const ot = ottone();
  tavoloG.add(box(1.5, 0.05, 0.8, pbr('#0A0A0E', { rough: 0.2, metal: 0.05, env: 0.3, bump: 0 }), { y: TAV - 0.025 }));
  for (const [bw, bd, x, z] of [[1.5, 0.016, 0, 0.392], [1.5, 0.016, 0, -0.392], [0.016, 0.8, 0.742, 0], [0.016, 0.8, -0.742, 0]]) tavoloG.add(box(bw, 0.054, bd, ot, { x, y: TAV - 0.027, z }));
  tavoloG.add(box(1.36, TAV - 0.05, 0.66, MT.legno('#2A170E', 1.4), { y: (TAV - 0.05) / 2 }));
  tavoloG.add(box(1.46, 0.035, 0.74, ot, { y: 0.0175 })); tavoloG.add(box(1.4, 0.018, 0.69, ot, { y: TAV - 0.059 }));
  // le luci: una forte di lato (con le ombre), una di controluce colorata, un velo
  const hemi = new THREE.HemisphereLight(0x8A94C0, 0x120810, 0.34); sc.add(hemi);
  const chiave = new THREE.SpotLight(0xFFE6C8, 26, 12, 0.48, 0.78, 1.5); chiave.position.set(-1.8, 2.7, 1.6); chiave.target.position.set(0, TAV, 0); chiave.castShadow = true;
  chiave.shadow.mapSize.set(2048, 2048); chiave.shadow.bias = -0.0005; chiave.shadow.normalBias = 0.02; chiave.shadow.camera.near = 0.5; chiave.shadow.camera.far = 12; sc.add(chiave, chiave.target);
  const rim = new THREE.SpotLight(0xFF3A5A, 14, 12, 0.7, 0.9, 1.4); rim.position.set(2.0, 1.9, -2.2); rim.target.position.set(0, TAV + 0.1, 0); sc.add(rim, rim.target);
  const bassa = new THREE.PointLight(0xFFD8B0, 1.4, 5, 1.6); bassa.position.set(1.2, 0.9, 1.6); sc.add(bassa);
  const luceMuro = new THREE.SpotLight(0xFFEBD8, 0, 16, 0.42, 0.8, 1.2); luceMuro.position.set(-0.8, 4.2, 4.0); luceMuro.target.position.set(0, 1.5, -2.4); sc.add(luceMuro, luceMuro.target);
  const pol = polvere(260, [-1.9, 0.05, -1.8], [1.9, 2.6, 1.8], { dim: 0.022, opacita: 0.55, vel: 0.03 }); sc.add(pol);
  const sh = raggio(V(-1.8, 2.7, 1.6), V(0, TAV, 0), 0.55, { opacita: 0.07, fine: 1.5, colore: '#FFE8C8' }); sc.add(sh);
  // il muro di scatole identiche (le copie vendute): righe che si riempiono dal basso; muro = 0..1
  const COL = 34, RIG = 15, NB = COL * RIG, dim = 0.15, dimY = 0.205;
  const muroG = new THREE.BoxGeometry(0.14, 0.195, 0.02);
  const lato = pbr('#101014', { rough: 0.5, env: 0.3 }), fr = pbr('#FFFFFF', { map: texScatola('#E0407A'), rough: 0.55, env: 0.5 });
  const muro = new THREE.InstancedMesh(muroG, [lato, lato, lato, lato, fr, pbr('#0C0C10', { rough: 0.5 })], NB); muro.frustumCulled = false; muro.castShadow = true; muro.receiveShadow = true; sc.add(muro);
  const pos = [], ord = [];
  for (let r = 0; r < RIG; r++) for (let c = 0; c < COL; c++) { const i = r * COL + c; pos.push([(c - (COL - 1) / 2) * dim, 0.1 + r * dimY, -2.4 + 0.02 * rg(i), (rg(i * 7) - 0.5) * 0.03]); ord.push((r + 0.9 * rg(i * 3.1)) / RIG); }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = V(), P3 = V(), E3 = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  let muroK = -1;
  const aggiornaMuro = (k) => {
    if (k === muroK) return; muroK = k; muro.visible = k > 0;
    if (k <= 0) return;
    for (let i = 0; i < NB; i++) { const s = clamp((k * 1.15 - ord[i] * 0.95) / 0.12); if (s <= 0) { muro.setMatrixAt(i, ZERO); continue; }
      const sc2 = E.outBack(s, 2.2); E3.set(0, 0, pos[i][3]); Q.setFromEuler(E3); P3.set(pos[i][0], pos[i][1], pos[i][2]); S3.setScalar(Math.max(0.001, sc2)); M4.compose(P3, Q, S3); muro.setMatrixAt(i, M4); }
    muro.instanceMatrix.needsUpdate = true;
  };
  aggiornaMuro(0);
  let ultimoFondo = null;
  function update(t, { fondo = 'bordo', luce: lk = 1, polvere: pk = 1, muro: mk = 0, tavolo: tv = 1, rim: rimCol = null, raggio: rg0 = 1 } = {}) {
    const cols = Array.isArray(fondo) ? fondo : (FONDI[fondo] || FONDI.bordo), chiaveF = cols.join();
    if (chiaveF !== ultimoFondo) { ultimoFondo = chiaveF; fondoTx.ridisegna(chiaveF, (c, w, h) => disegnaFondo(c, w, h, cols)); }
    rim.color.set(rimCol || new THREE.Color(cols[1]).lerp(new THREE.Color('#FFFFFF'), 0.25)); chiave.intensity = 26 * lk; sh.visible = rg0 > 0; sh.userData.mat.opacity = 0.07 * rg0;
    pol.visible = pk > 0; if (pk > 0) pol.aggiorna(t); tavoloG.visible = !!tv; aggiornaMuro(mk); luceMuro.intensity = mk > 0 ? 60 : 0;
  }
  const ancore = {
    // sul tavolo (per gli oggetti): y = altezza del piano
    centro: { p: [0, TAV, 0], ry: 0 }, sinistra: { p: [-0.5, TAV, 0], ry: 0 }, destra: { p: [0.5, TAV, 0], ry: 0 }, tavolo: { p: [0, TAV, 0], ry: 0 },
    // per i personaggi: dietro il tavolo (guardano la camera), davanti (guardano il tavolo), ai lati
    dietro: { p: [0, 0, -0.62], ry: 0 }, dietro_s: { p: [-0.55, 0, -0.62], ry: 0 }, dietro_d: { p: [0.55, 0, -0.62], ry: 0 },
    davanti: { p: [0, 0, 0.7], ry: PI }, davanti_s: { p: [-0.5, 0, 0.7], ry: PI }, davanti_d: { p: [0.5, 0, 0.7], ry: PI },
    lato_s: { p: [-1.1, 0, 0], ry: PI / 2 }, lato_d: { p: [1.1, 0, 0], ry: -PI / 2 },
  };
  return { scene: sc, update, ancore, tavolo: tavoloG, ripiano: TAV, muro, fondi: Object.keys(FONDI), luci: { chiave, rim, hemi } };
}

// ================================================================== 2. STRADA: una via di 30 m (z da +6 a -28), carreggiata larga 3,8 (x ±1,9), marciapiedi larghi 1,6, palazzi con la fronte a x = ±3,5
const MODI = {
  giorno: { cielo: ['#5A8ACE', '#9CC0EA', '#E4EEF4', '#C4CCD4'], nebbia: 0xB4C8E0, hemi: [0xCFE4FF, 0x7A6A58, 0.9], sole: [0xFFF0D6, 2.6, [7, 11, 4]], lampade: 0, accese: 0, vetrina: 0.3, skyline: '#8FA4BC' },
  notte: { cielo: ['#03050D', '#0C1226', '#262C48', '#06060A'], nebbia: 0x0C1020, hemi: [0x4A5E9A, 0x14101A, 0.5], sole: [0x8FA6E0, 0.95, [-6, 12, 2]], lampade: 1, accese: 0.55, vetrina: 1.0, skyline: '#0A0E18' },
  alba: { cielo: ['#2A3A6C', '#C27C8C', '#FFC892', '#4A3A44'], nebbia: 0xD8A494, hemi: [0xFFC8B0, 0x4A3A50, 0.65], sole: [0xFFB070, 2.0, [-8, 3.2, 6]], lampade: 0.5, accese: 0.25, vetrina: 0.6, skyline: '#6A5466' },
  tramonto: { cielo: ['#352E60', '#C86A50', '#FFA860', '#3A2A30'], nebbia: 0xC88A6A, hemi: [0xFFB890, 0x3A2A3A, 0.6], sole: [0xFF9040, 2.3, [8, 3.2, 6]], lampade: 0.6, accese: 0.4, vetrina: 0.7, skyline: '#4A3040' },
};
function disegnaCielo(modo) {
  const M_ = MODI[modo];
  return tela(2048, 1024, (c, w, h) => {
    cielo(c, w, h, [[0, M_.cielo[0]], [0.5, M_.cielo[1]], [0.68, M_.cielo[2]], [1, M_.cielo[3]]], { stelle: modo === 'notte' ? 320 : 0, nuvole: modo === 'giorno' ? 16 : modo === 'notte' ? 0 : 9, colNuv: modo === 'giorno' ? 'rgba(255,255,255,0.16)' : 'rgba(255,200,170,0.12)', seme: 5 });
    if (modo === 'tramonto' || modo === 'alba') { const gr = c.createRadialGradient(w * 0.5, h * 0.66, 0, w * 0.5, h * 0.66, h * 0.5); gr.addColorStop(0, 'rgba(255,230,170,0.95)'); gr.addColorStop(0.2, 'rgba(255,170,90,0.5)'); gr.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
    if (modo === 'notte') { c.fillStyle = 'rgba(244,240,222,0.96)'; c.beginPath(); c.arc(w * 0.57, h * 0.27, 28, 0, 7); c.fill(); const gr = c.createRadialGradient(w * 0.57, h * 0.27, 20, w * 0.57, h * 0.27, 160); gr.addColorStop(0, 'rgba(200,215,255,0.35)'); gr.addColorStop(1, 'rgba(200,215,255,0)'); c.fillStyle = gr; c.fillRect(w * 0.57 - 170, h * 0.27 - 170, 340, 340); }
    // lo skyline lontano (sagome con le finestre)
    for (let i = 0; i < 150; i++) { const x = rg(i + 7) * w, hh = h * (0.03 + 0.15 * Math.pow(rg(i * 3 + 7), 1.6)), ww = 14 + 40 * rg(i * 5 + 7); c.fillStyle = M_.skyline; c.fillRect(x, h * 0.69 - hh, ww, hh + 8);
      c.fillStyle = modo === 'giorno' ? 'rgba(255,255,255,0.10)' : modo === 'notte' ? 'rgba(0,0,0,0)' : 'rgba(255,200,150,0.08)'; for (let yy = h * 0.69 - hh + 5; yy < h * 0.69 - 3; yy += 10) c.fillRect(x + 2, yy, ww - 4, 3);
      if (modo === 'notte') for (let yy = h * 0.69 - hh + 6; yy < h * 0.69 - 4; yy += 11) for (let xx = x + 4; xx < x + ww - 4; xx += 8) if (rg(xx * 0.7 + yy * 1.3) > 0.6) { c.fillStyle = 'rgba(255,205,130,0.75)'; c.fillRect(xx, yy, 3, 5); } }
    c.fillStyle = M_.cielo[3]; c.fillRect(0, h * 0.69, w, h * 0.31);
  });
}
// la cella di una facciata (1,15 × 1,1 m) con la sua finestra, da ripetere
function texCella(tipo, col, seme) {
  return tela(128, 128, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h); grana(c, w, h, 600, 0.08, seme);
    if (tipo === 'grattacieli') {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#46607E'); g.addColorStop(0.5, '#1C2A3E'); g.addColorStop(1, '#34506E'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(0, h * 0.7); c.lineTo(w * 0.6, 0); c.lineTo(w * 0.8, 0); c.lineTo(0, h * 0.95); c.fill();
      c.fillStyle = '#9AA4B0'; c.fillRect(0, 0, w, 7); c.fillRect(0, 0, 6, h); c.fillStyle = '#2A323C'; c.fillRect(0, h - 5, w, 5);
      return;
    }
    const x0 = w * 0.27, y0 = h * 0.2, ww = w * 0.46, hh = h * 0.58;
    if (tipo === 'villette') {
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 - 6, y0 - 4, ww + 12, hh + 8); c.fillStyle = '#F4F0E6'; c.fillRect(x0 - 3, y0 - 3, ww + 6, hh + 6);
      const g = c.createLinearGradient(x0, y0, x0 + ww, y0 + hh); g.addColorStop(0, '#5A7288'); g.addColorStop(1, '#22303E'); c.fillStyle = g; c.fillRect(x0, y0, ww, hh);
      c.fillStyle = ['#2E8A8A', '#C0504A', '#3A6EA8', '#E0A030'][Math.floor(rg(seme) * 4)]; c.fillRect(x0 - 16, y0 - 2, 12, hh + 4); c.fillRect(x0 + ww + 4, y0 - 2, 12, hh + 4);
      c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 7; k++) { c.fillRect(x0 - 16, y0 + 4 + k * 8, 12, 2); c.fillRect(x0 + ww + 4, y0 + 4 + k * 8, 12, 2); }
      return;
    }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x0 - 6, y0 - 5, ww + 12, hh + 10); c.fillStyle = '#EDE8DC'; c.fillRect(x0 - 4, y0 - 4, ww + 8, hh + 8);
    const g = c.createLinearGradient(x0, y0, x0 + ww, y0 + hh); g.addColorStop(0, '#445670'); g.addColorStop(0.5, '#1E2838'); g.addColorStop(1, '#30445E'); c.fillStyle = g; c.fillRect(x0, y0, ww, hh);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.moveTo(x0, y0 + hh * 0.5); c.lineTo(x0 + ww * 0.55, y0); c.lineTo(x0 + ww * 0.75, y0); c.lineTo(x0, y0 + hh * 0.8); c.fill();
    c.fillStyle = '#EDE8DC'; c.fillRect(x0 + ww / 2 - 2, y0, 4, hh); c.fillRect(x0, y0 + hh * 0.46, ww, 4);
    c.fillStyle = '#C8C0B0'; c.fillRect(x0 - 8, y0 + hh + 4, ww + 16, 5);
  });
}
function texSegno(testo, bg = '#1A1A22', fg = '#FFD23F', px = 512) {
  return carta((c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); scrittaIn(c, testo, w / 2, h / 2 + 2, w * 0.84, h * 0.6, { colore: fg, maxDim: h * 0.62 }); grana(c, w, h, 500, 0.06); }, px, Math.round(px / 4));
}
function texTenda(a, b) { return tela(128, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / 8, 0, w / 8, h); } grana(c, w, h, 300, 0.06); }); }
function texCartello(testo, bg, fg) { return carta((c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); scrittaIn(c, testo, w / 2, h / 2 + 4, w * 0.8, h * 0.6, { colore: fg, maxDim: h * 0.7 }); grana(c, w, h, 400, 0.06); }, 256, 180); }


// la chioma di una palma: fronde curve (piani piegati) con le fogliole disegnate e il fondo trasparente
let TXFRONDA = null;
function texFronda() {
  if (TXFRONDA) return TXFRONDA;
  const tx = tela(128, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let k = 0; k < 26; k++) { const v = (k + 1) / 27, y = h * (1 - v), hw = w * 0.46 * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * v)), 0.7), tone = 0.8 + 0.2 * rg(k);
      for (const sg of [-1, 1]) { c.fillStyle = `rgb(${Math.round(58 * tone)},${Math.round(138 * tone)},${Math.round(52 * tone)})`; c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + sg * hw, y - 15); c.lineTo(w / 2 + sg * hw * 0.92, y - 8); c.lineTo(w / 2, y + 3); c.fill(); } }
    c.strokeStyle = '#7A6A32'; c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 2); c.stroke();
  });
  tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return (TXFRONDA = tx);
}
function geoFronda(L = 1.3, W = 0.44, nu = 4, nv = 12) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) { const v = j / nv, y = 0.34 * v - 0.95 * v * v, z = v * L, w = W * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * v)), 0.7);
    for (let i = 0; i <= nu; i++) { pos.push((i / nu - 0.5) * w, y, z); uv.push(i / nu, v); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c2 = a + nu + 1, d = c2 + 1; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
let MATFR = null, GEOFR = null;
export function chiomaPalma(seme = 1, k = 1) {
  if (!MATFR) { MATFR = new THREE.MeshStandardMaterial({ map: texFronda(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, color: 0xFFFFFF }); GEOFR = geoFronda(); }
  const g = new THREE.Group(), n = 11;
  for (let i = 0; i < n; i++) { const f = new THREE.Mesh(GEOFR, MATFR); f.rotation.order = 'YXZ'; f.rotation.y = i * 2 * PI / n + rg(i + seme) * 0.5; f.rotation.x = -0.1 - 0.5 * rg(i * 3 + seme) * (i % 3 === 0 ? 1.6 : 0.5); f.scale.setScalar((0.85 + 0.3 * rg(i * 5 + seme)) * k); g.add(f); }
  for (let i = 0; i < 3; i++) { const cc = new THREE.Mesh(new THREE.SphereGeometry(0.05 * k, 8, 6), pbr('#5A3A22', { rough: 0.8 })); cc.position.set(Math.cos(i * 2.1) * 0.07 * k, -0.05 * k, Math.sin(i * 2.1) * 0.07 * k); g.add(cc); }
  return g;
}
// il vetro delle vetrine (luci calde, sagome di scaffali e di gente) e la finestra accesa dei palazzi (cornice e montante)
function texVetrina(k) {
  return carta((c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#B8A890'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,30,20,0.55)'; for (let i = 0; i < 6; i++) { const x = w * (0.05 + 0.16 * i), hh = h * (0.25 + 0.4 * rg(i * 3 + k)); c.fillRect(x, h - hh, w * 0.09, hh); c.beginPath(); c.arc(x + w * 0.045, h - hh - 8, w * 0.04, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(60,40,20,0.5)'; c.fillRect(0, h * 0.45, w, 5);
    c.fillStyle = '#16161A'; for (const x of [0, 0.5, 1]) c.fillRect(x * w - 3, 0, 6, h); c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5);
  }, 256, 128);
}
let TXLIT = null;
function texFinestraLit() {
  if (TXLIT) return TXLIT;
  return (TXLIT = carta((c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C8C0B0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(120,70,40,0.35)'; c.fillRect(w * 0.06, 0, w * 0.2, h * 0.62); c.fillStyle = 'rgba(30,24,16,0.85)'; c.fillRect(w / 2 - 3, 0, 6, h); c.fillRect(0, h * 0.47, w, 6); c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4); c.fillRect(0, 0, 4, h); c.fillRect(w - 4, 0, 4, h); }, 64, 64));
}

// un'auto: la scocca, le portiere, i sedili e il cruscotto del taxi di Guè e del taxi (muso verso +z); tipo = 'taxi' | 'polizia' | 'civile'
async function creaAuto(tipo, colore) {
  const g = new THREE.Group(), corpo = new THREE.Group(); g.add(corpo);
  const vern = pbr(colore, { rough: 0.4, metal: 0.05, env: 0.3 });
  corpo.add(await modello('taxi_scocca', { materiale: vern, spessore: 0.009 }));
  for (const n of ['AS', 'AD', 'PS', 'PD']) corpo.add(await modello('taxi_porta' + n, { materiale: vern, spessore: 0.009 }));
  corpo.add(await modello('taxi_paraurti', { materiale: pbr('#2E3034', { rough: 0.5, metal: 0.3 }), spessore: 0.006 }));
  corpo.add(await modello('taxi_sedili', { colore: '#2B2A30', spessore: 0.006 })); corpo.add(await modello('taxi_cruscotto', { spessore: 0.005 }));
  const vetro = new THREE.MeshStandardMaterial({ color: 0x8FA8C0, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  { const v = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.6), vetro); v.position.set(0, 1.11, 0.8); v.rotation.x = -0.5515; corpo.add(v);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.5), vetro); l.position.set(0, 1.11, -1.43); corpo.add(l);
    for (const s of [-1, 1]) for (const [zc, ww] of [[0.375, 0.55], [-0.38, 0.58], [-1.03, 0.34]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(ww, 0.5), vetro); q.rotation.y = PI / 2; q.position.set(s * 0.738, 1.1, zc); corpo.add(q); } }
  const gomma = [[0.17, -0.09], [0.24, -0.095], [0.268, -0.075], [0.275, 0], [0.268, 0.075], [0.24, 0.095], [0.17, 0.09]], cerchio = [[0.0, 0.07], [0.12, 0.072], [0.16, 0.08], [0.175, 0.07], [0.175, -0.05], [0.0, -0.05]];
  for (const [x, z] of [[0.62, 1.0], [-0.62, 1.0], [0.62, -1.0], [-0.62, -1.0]]) { const r = new THREE.Group(); r.position.set(x, 0.275, z); g.add(r); const asse = new THREE.Group(); asse.rotation.z = PI / 2 * (x > 0 ? -1 : 1); r.add(asse);
    asse.add(tornio(gomma, '#1A1A1E', { spessore: 0.005, materiale: pbr('#17171A', { rough: 0.85 }) })); asse.add(tornio(cerchio, '#B9BEC6', { spessore: 0.003, seg: 10, materiale: MT.ferro('#B9BEC6', 0.0) })); }
  const fari = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFF1C8).multiplyScalar(1.05) }), stop = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFF2A2A).multiplyScalar(0.9) });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), fari); f.position.set(s * 0.5, 0.58, 1.504); corpo.add(f); const st = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), stop); st.position.set(s * 0.52, 0.62, -1.504); st.rotation.y = PI; corpo.add(st); }
  let lampeggio = null;
  if (tipo === 'taxi') {
    const tx = carta((c, w, h) => { c.fillStyle = '#FFF6D8'; c.fillRect(0, 0, w, h); scrittaIn(c, 'TAXI', w / 2, h / 2 + 4, w * 0.8, h * 0.75, { colore: '#1A1A1A', maxDim: 100 }); }, 256, 96), mt = new THREE.MeshBasicMaterial({ map: tx }), lt = pbr('#E9E3CF');
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.16), [lt, lt, lt, lt, mt, mt]); b.position.set(0, 1.52, -0.15); corpo.add(b);
  }
  if (tipo === 'polizia') {
    const blu = pbr('#14264A', { rough: 0.5 });
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 2.5), blu); f.position.set(s * 0.775, 0.7, 0); corpo.add(f); const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.045, 2.5), pbr('#E8D030', { rough: 0.5 })); f2.position.set(s * 0.775, 0.55, 0); corpo.add(f2); }
    const barra = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.2), pbr('#101014', { rough: 0.5 })); barra.position.set(0, 1.48, -0.1); corpo.add(barra);
    const rosso = new THREE.MeshBasicMaterial({ color: 0xFF1A1A }), azzurro = new THREE.MeshBasicMaterial({ color: 0x1A4AFF });
    const lr = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.18), rosso); lr.position.set(-0.2, 1.54, -0.1); corpo.add(lr); const la = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.18), azzurro); la.position.set(0.2, 1.54, -0.1); corpo.add(la);
    const pr = new THREE.PointLight(0xFF2A1A, 0, 7, 1.6), pa = new THREE.PointLight(0x2A5AFF, 0, 7, 1.6); pr.position.set(-0.3, 1.7, -0.1); pa.position.set(0.3, 1.7, -0.1); corpo.add(pr, pa);
    const alr = alone('#FF2A1A', 0.9, 0.0), ala = alone('#2A5AFF', 0.9, 0.0); alr.position.copy(lr.position).add(V(0, 0.1, 0)); ala.position.copy(la.position).add(V(0, 0.1, 0)); corpo.add(alr, ala);
    lampeggio = (t, on) => { const ph = Math.sin(t * 13), r = on && ph > 0 ? 1 : 0, a = on && ph <= 0 ? 1 : 0; pr.intensity = 3.2 * r; pa.intensity = 3.2 * a; alr.material.opacity = 0.9 * r; ala.material.opacity = 0.9 * a; lr.material.color.setScalar(0.25 + 1.1 * r).multiply(new THREE.Color(0xFF3030)); la.material.color.setScalar(0.25 + 1.1 * a).multiply(new THREE.Color(0x3040FF)); };
    lampeggio(0, false);
  }
  g.lampeggio = lampeggio; return g;
}

export async function setStrada() {
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xB4C8E0, 16, 80);
  const ZN = 6, ZF = -28, XR = 1.9, XM = 3.5, ZC = -21.5, LUNG = 70;
  const lampM = await m3('lampione', { spessore: 0.01 });
  // cielo (la tela cambia col modo)
  const SKY = {}; const cieloM = fondale(disegnaCielo('giorno'), 90, 70); SKY.giorno = cieloM.material.map; sc.add(cieloM);
  // terra: asfalto, marciapiedi con il cordolo, strisce
  const asfalto = pbr('#FFFFFF', { tex: T.pietra('#2C2D32'), scala: 1.5, mondo: true, bump: 0.35, rough: 0.5 });
  const str = piano(2 * XR, LUNG, asfalto); str.position.set(0, 0, ZC); sc.add(str);
  const marc = pbr('#FFFFFF', { tex: T.pietra('#8E887C'), scala: 0.55, mondo: true, bump: 0.5, rough: 0.7 });
  for (const s of [-1, 1]) { const m = box(1.6, 0.07, LUNG, marc, { x: s * (XR + 0.8), y: 0.035, z: ZC }); sc.add(m); const k = box(0.12, 0.078, LUNG, pbr('#B8B2A6', { rough: 0.7 }), { x: s * (XR + 0.06), y: 0.039, z: ZC }); sc.add(k);
    const base = box(1.6, 0.5, LUNG, pbr('#4A4640', { rough: 0.9 }), { x: s * (XR + 2.4), y: -0.3, z: ZC }); sc.add(base); }
  const bianco = pbr('#E8E6DE', { rough: 0.6 });
  { const trat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.004, 0.55), bianco, 54), M4 = new THREE.Matrix4(); for (let i = 0; i < 54; i++) { M4.makeTranslation(0, 0.003, ZN + 4 - i * 1.3); trat.setMatrixAt(i, M4); } trat.receiveShadow = true; sc.add(trat);
    const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.004, 1.1), bianco, 7); for (let i = 0; i < 7; i++) { M4.makeTranslation(-1.5 + i * 0.5, 0.003, -3.6); zebra.setMatrixAt(i, M4); } zebra.receiveShadow = true; sc.add(zebra);
    for (const s of [-1, 1]) { const b = box(0.07, 0.004, LUNG, bianco, { x: s * (XR - 0.12), y: 0.003, z: ZC, ombra: false }); sc.add(b); } }
  for (const [x, z] of [[-0.7, -9], [0.8, -17]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.006, 24), MT.ferro('#2C2D30', 0.1)); t.position.set(x, 0.004, z); sc.add(t); }
  // le luci: emisferica, sole/luna con le ombre, lampade
  const L = luci(sc, { hemi: [0xCFE4FF, 0x7A6A58, 0.9], sole: { colore: 0xFFF0D6, k: 2.6, da: [7, 11, -4], a: [0, 0, -9] }, ombra: 2048, box: 17 });
  const lampLuci = []; const lampTesta = [];
  const lampX = 2.45; let li = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = 2 - i * 6.2 - (s > 0 ? 3 : 0), l = lampM.clone(); l.position.set(s * lampX, 0.07, z); l.rotation.y = s > 0 ? -PI / 2 : PI / 2; l.scale.setScalar(0.85); sc.add(l);
    const a = alone('#FFD8A0', 0.75, 0.0); a.position.set(s * (lampX - 0.72), 2.74, z); sc.add(a); lampTesta.push(a);
    if (li++ % 2 === 0) { const p = new THREE.PointLight(0xFFC880, 0, 8, 1.5); p.position.set(s * (lampX - 0.72), 2.6, z); sc.add(p); lampLuci.push(p); } else lampLuci.push(null);
  }
  // palme alte lungo il cordolo (option palme)
  const palmeG = new THREE.Group(); sc.add(palmeG);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = -1 - i * 5.1 + (s > 0 ? -2.4 : 0), p = new THREE.Group(), h = 1.55 + 0.25 * rg(i + s * 3);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, h, 10, 4), pbr('#7A6046', { tex: T.legno('#7A6046', { assi: 14 }), scala: [4, 1.5, 4], bump: 0.8 })); tr.position.y = h / 2; tr.rotation.z = 0.05 * (rg(i + 5) - 0.5); tr.castShadow = true; p.add(tr);
    const ch = chiomaPalma(i * 3 + s * 7, 1.0); ch.position.y = h - 0.02; p.add(ch); p.position.set(s * 2.55, 0.07, z); palmeG.add(p); }
  // arredi: cestini, idrante, panchina
  const arredi = new THREE.Group(); sc.add(arredi);
  for (const [s, z] of [[1, -1.5], [-1, -9.5], [1, -14.5], [-1, -22]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.3, 14, 1, true), pbr('#2B3A32', { rough: 0.55, metal: 0.3, lato: THREE.DoubleSide })); c.position.set(s * 2.3, 0.22, z); c.castShadow = true; arredi.add(c); }
  { const idr = new THREE.Group(), rosso = pbr('#C8281E', { rough: 0.45, metal: 0.2 }); const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 14), rosso); c1.position.y = 0.11; idr.add(c1); const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10, 0, 7, 0, 1.6), rosso); c2.position.y = 0.22; idr.add(c2); const c3 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), rosso); c3.rotation.z = PI / 2; c3.position.y = 0.15; idr.add(c3); idr.position.set(2.2, 0.07, -6.5); idr.traverse((o) => { o.castShadow = true; }); arredi.add(idr); }

  // ---- le facciate (costruite alla prima richiesta): una per stile e lato
  const FACC = {}, PALETTE = { negozi: ['#C9A27A', '#B58A6A', '#D8C0A0', '#A87A5A', '#C89A7A', '#D0B08A', '#9A8A7A', '#BFA58C'], hotel: ['#D8CDB8', '#CFC2AA'], villette: ['#E9B4A8', '#A8D4C8', '#F2DC9A', '#B8C8E8', '#E8C4D8', '#F4E4C0'], grattacieli: ['#2A3A5A', '#3A4A62', '#2E4458', '#46546A'] };
  const vetrine = [pbr('#FFFFFF', { rough: 0.05 }), null]; // segnaposto
  const vetMat = [0, 1, 2].map((k) => new THREE.MeshBasicMaterial({ map: texVetrina(k), color: new THREE.Color(['#FFD8A0', '#FFE8C8', '#FFC890'][k]) })), vetBase = vetMat.map((m) => m.color.clone());
  const vetGiorno = new THREE.Color('#5A6A7A');
  const INSEGNE = ['BAR', 'PUB', 'CAFÉ', 'PIZZA', 'BOOKS', 'SHOP', 'FIORI', 'DELI', 'FARMACIA', 'MODA'];
  const hotel = { portone: null, finestra: null };
  function costruisci(stile, s) {
    const g = new THREE.Group(), celle = [], sills = [], lit = [];
    let z = ZN + 1.5, i = 0;
    while (z > ZF - 6) {
      const hot = stile === 'hotel' && s > 0 && i === 2;
      const tipo = hot ? 'hotel' : stile === 'hotel' ? 'negozi' : stile;
      const w = hot ? 6.4 : (tipo === 'grattacieli' ? 5.2 : tipo === 'villette' ? 4.6 : 3.2) + 2.0 * rg(i * 7 + s * 3 + 1.3);
      palazzo(g, celle, sills, tipo, s, z - w / 2, w, i + (s > 0 ? 40 : 0), lit); z -= w; i++;
    }
    // davanzali e finestre accese a istanze
    const sMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pbr('#CFC8B8', { rough: 0.8 }), Math.max(1, sills.length)); sMesh.castShadow = true; sMesh.receiveShadow = true;
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), S3 = V();
    sills.forEach((q, k) => { E3.set(0, q.ry, 0); Q.setFromEuler(E3); M4.compose(q.p, Q, S3.set(...q.s)); sMesh.setMatrixAt(k, M4); }); sMesh.count = sills.length; g.add(sMesh);
    const lMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texFinestraLit(), color: 0xFFFFFF }), Math.max(1, celle.length)); lMesh.frustumCulled = false; g.add(lMesh);
    celle.forEach((q, k) => lMesh.setColorAt(k, new THREE.Color('#FFC870')));
    return { g, celle, lMesh, modo: null, spec: null };
  }
  const CALDE = ['#FFC870', '#FFE0A8', '#FFB060', '#FFD890', '#FFE8C0'].map((c) => new THREE.Color(c)), TV = new THREE.Color('#8FB8FF');
  function palazzo(g, celle, sills, tipo, s, zc, w, i, lit) {
    const seme = i * 7.7 + s * 3.1, RY = -s * PI / 2, P = (lx, y, lz) => V(s * (XM - lz), y, zc + s * lx);
    const add = (m, lx, y, lz, ry = 0) => { m.position.copy(P(lx, y, lz)); m.rotation.y = RY + ry; g.add(m); return m; };
    const nF = tipo === 'grattacieli' ? 7 + Math.floor(rg(seme) * 6) : tipo === 'hotel' ? 6 : tipo === 'villette' ? 2 : 3 + (rg(seme + 1) > 0.55 ? 1 : 0);
    const hg = tipo === 'villette' ? 0 : tipo === 'grattacieli' ? 1.5 : tipo === 'hotel' ? 1.7 : 1.3, hf = tipo === 'grattacieli' ? 1.0 : 1.1, Hup = nF * hf, off = tipo === 'villette' ? -1.5 : 0;
    const pal = PALETTE[tipo], col = pal[Math.floor(rg(seme + 2) * pal.length)];
    // facciata: piano con la cella ripetuta, corpo dietro
    const ncols = Math.max(2, Math.round(w / 1.15)), cw = w / ncols;
    const tx = texCella(tipo, col, seme).clone(); tx.repeat.set(ncols, nF); tx.needsUpdate = true;
    const fac = new THREE.Mesh(new THREE.PlaneGeometry(w, Hup), pbr('#FFFFFF', { map: tx, rough: 0.85, env: 0.15 })); fac.receiveShadow = true; add(fac, 0, hg + Hup / 2 + (tipo === 'villette' ? 0.07 : 0), off);
    const corpo = box(w, hg + Hup + 0.07, 3.2, tipo === 'grattacieli' ? pbr('#26303E', { rough: 0.5, metal: 0.3 }) : MT.intonaco(col, 0.6, false)); add(corpo, 0, (hg + Hup + 0.07) / 2, off - 1.62);
    if (tipo !== 'grattacieli') { add(box(w + 0.16, 0.09, 0.22, pbr('#D8D0C0', { rough: 0.8 })), 0, hg + Hup + 0.08, off + 0.08); add(box(w + 0.06, 0.06, 0.14, pbr('#D8D0C0', { rough: 0.8 })), 0, hg + (tipo === 'villette' ? 0.07 : 0), off + 0.05); }
    else { add(box(w * 0.7, 1.4, 2.4, pbr('#26303E', { rough: 0.5, metal: 0.3 })), 0, hg + Hup + 0.7, off - 1.2); }
    for (let f = 0; f < nF; f++) for (let c = 0; c < ncols; c++) {
      const lx = (c - (ncols - 1) / 2) * cw, y = hg + (f + 0.49) * hf + (tipo === 'villette' ? 0.07 : 0), qs = seme + f * 5 + c * 3;
      if (tipo !== 'grattacieli') sills.push({ p: P(lx, y - hf * 0.32, off + 0.06), ry: RY, s: [cw * 0.5, 0.045, 0.14] });
      celle.push({ p: P(lx, y, off + 0.012), ry: RY, s: [cw * (tipo === 'grattacieli' ? 0.9 : 0.4), hf * (tipo === 'grattacieli' ? 0.88 : 0.46)], seme: qs, hot: false, f, c });
    }
    // piano terra
    if (tipo === 'negozi' || tipo === 'hotel') {
      const tera = box(w, hg, 0.1, tipo === 'hotel' ? pbr('#3A2A22', { rough: 0.7 }) : pbr(['#2A3A44', '#4A2A2A', '#2A4034', '#3A3040', '#4A3A28'][Math.floor(rg(seme + 3) * 5)], { rough: 0.7 })); add(tera, 0, hg / 2 + 0.03, 0.03);
      if (tipo === 'negozi') {
        const k = Math.floor(rg(seme + 4) * 3), vetro = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.66, hg * 0.5), vetMat[k]); vetro.userData.vet = k; add(vetro, -w * 0.08, 0.07 + hg * 0.36, 0.09);
        const cornice = box(w * 0.66 + 0.1, 0.05, 0.04, pbr('#1A1A1E', { rough: 0.5 })); add(cornice, -w * 0.08, 0.07 + hg * 0.62, 0.1); add(box(w * 0.66 + 0.1, 0.05, 0.04, pbr('#1A1A1E', { rough: 0.5 })), -w * 0.08, 0.07 + hg * 0.11, 0.1);
        const porta = box(w * 0.18, hg * 0.78, 0.05, pbr('#1A1A1E', { rough: 0.5 })); add(porta, w * 0.38, 0.07 + hg * 0.39, 0.1); const pv = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.13, hg * 0.6), vetMat[(k + 1) % 3]); pv.userData.vet = (k + 1) % 3; add(pv, w * 0.38, 0.07 + hg * 0.42, 0.13);
        const tenda = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.035, 0.55), [pbr('#222'), pbr('#222'), pbr('#FFFFFF', { map: texTenda(['#B83A3A', '#2A5A8A', '#2A7A4A', '#C8902A', '#6A3A7A'][Math.floor(rg(seme + 5) * 5)], '#F2EDE0'), rough: 0.9 }), pbr('#222'), pbr('#222'), pbr('#222')]); tenda.castShadow = true; add(tenda, 0, hg * 0.74, 0.3); tenda.rotation.x = 0; tenda.rotateX(0.0); tenda.rotation.order = 'YXZ'; tenda.rotation.x = 0.42;
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, w * 0.55 / 4), new THREE.MeshBasicMaterial({ map: texSegno(INSEGNE[Math.floor(rg(seme + 6) * INSEGNE.length)], '#16161C', ['#FFD23F', '#FF7A5A', '#7AD8FF', '#9AF0A8'][Math.floor(rg(seme + 7) * 4)]), toneMapped: true })); add(seg, 0, hg + 0.13, 0.1);
      } else {
        const lob = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, hg * 0.62), vetMat[0]); lob.userData.vet = 0; add(lob, 0, 0.07 + hg * 0.42, 0.09);
        for (const sx of [-1, 1]) { add(box(0.05, hg * 0.62, 0.05, ottone()), sx * w * 0.41, 0.07 + hg * 0.42, 0.1); add(box(0.05, hg * 0.62, 0.05, ottone()), sx * 0.02, 0.07 + hg * 0.42, 0.12); }
        add(box(0.04, 0.5, 0.03, ottone()), 0.17, 0.07 + hg * 0.42, 0.14); add(box(0.04, 0.5, 0.03, ottone()), -0.17, 0.07 + hg * 0.42, 0.14);
        add(box(2.8, 0.075, 1.3, pbr('#6A1E24', { rough: 0.6 })), 0, hg * 0.9 + 0.05, 0.7); for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, hg * 0.9, 12), ottone()), sx * 1.25, hg * 0.45 + 0.04, 1.25);
        add(box(1.9, 0.14, 0.04, pbr('#14141A', { rough: 0.5 })), 0, hg * 0.9 + 0.28, 0.02 + 0.15);
        const ins = neon('HOTEL', { colore: '#FF4A5E', alto: 0.34 }); g.add(ins); ins.position.copy(P(0, hg * 0.9 + 0.28, 0.25)); ins.rotation.y = RY; ins.userData.neon = true; hotel.neon = ins;
        for (const sx of [-1, 1]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.2, 14), pbr('#7A3A26', { rough: 0.8 })); add(v, sx * 1.55, 0.17, 0.5); const cc = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), pbr('#3A6A34', { rough: 0.9 })); add(cc, sx * 1.55, 0.38, 0.5); }
        add(box(2.6, 0.07, 0.45, pbr('#B8B0A0', { rough: 0.8 })), 0, 0.035, 0.32);
        hotel.portone = { p: P(0, 0.07, 0.95), ry: RY + PI }; hotel.zc = zc; hotel.s = s; hotel.cell = celle.filter((q) => q.f === 3 && q.c === Math.floor(ncols / 2) && q.p.z > zc - w / 2 && q.p.z < zc + w / 2).slice(-1)[0] || null; hotel.celle = celle; hotel.w = w; hotel.nF = nF;
      }
    }
    if (tipo === 'villette') {
      add(box(w, 0.04, 1.5, MT.intonaco('#C8D8A8', 0.5, false), { ombra: false }), 0, 0.07, -0.74); const prato = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, 1.4), pbr('#FFFFFF', { tex: T.erba('#5C8A3E'), scala: 0.5, mondo: true, bump: 0.6, rough: 0.95 })); prato.rotation.x = -PI / 2; prato.receiveShadow = true; add(prato, 0, 0.095, -0.74); prato.rotation.x = -PI / 2; prato.rotation.y = 0; prato.position.copy(P(0, 0.095, -0.74)); prato.rotation.set(-PI / 2, 0, RY === 0 ? 0 : 0); prato.rotation.order = 'YXZ'; prato.rotation.y = RY; prato.rotation.x = -PI / 2;
      add(box(w, 0.28, 0.1, pbr('#F2EDE0', { rough: 0.8 })), 0, 0.2, 0.1); add(box(1.0, 0.6, 0.06, pbr(['#2E8A8A', '#C0504A', '#3A6EA8'][Math.floor(rg(seme) * 3)], { rough: 0.6 })), w * 0.32, 0.07 + 0.3, off + 0.04);
      add(box(w + 0.5, 0.1, 0.8, pbr('#F2EDE0', { rough: 0.8 })), 0, 2 * hf + 0.07 + 0.05, off + 0.35); add(box(w + 0.1, 0.12, 0.1, pbr('#F2EDE0', { rough: 0.8 })), 0, 2 * hf + 0.07 + 0.2, off + 0.0);
      for (let k = 0; k < 5; k++) { const cs = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), pbr('#3E7A3A', { rough: 0.95 })); add(cs, -w * 0.42 + k * 0.42, 0.37, -0.1 + 0.02 * k); cs.scale.set(1, 0.9, 1); }
    }
    if (tipo === 'grattacieli') {
      const lob = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, hg * 0.78), vetMat[1]); lob.userData.vet = 1; add(lob, 0, 0.07 + hg * 0.45, 0.06); add(box(w * 0.86, 0.06, 1.0, pbr('#2A2E36', { rough: 0.5, metal: 0.4 })), 0, hg * 0.9, 0.5);
    }
  }
  // ---- la folla (3 gruppi di densità), i cartelli, le auto
  const rankPosti = postiFolla(-1.7, 1.7, -15.5, -2.2, 0.36, 0, 6, 3).map((p, i) => ({ p, r: rg(i * 13.7 + 2) }));
  const gruppiFolla = [];
  for (const [a, b] of [[0, 0.34], [0.34, 0.67], [0.67, 1.01]]) { const f = await folla(rankPosti.filter((q) => q.r >= a && q.r < b).map((q) => q.p), { scala: 1.0, telefoni: 0.12, buio: 0.85 }); f.visible = false; sc.add(f); gruppiFolla.push(f); }
  const TESTI = [['STOP', '#F4F0E6', '#B01818'], ['NO!', '#F2D030', '#1A1A1A'], ['BASTA', '#F4F0E6', '#1A1A1A'], ['NO!', '#B01818', '#F4F0E6'], ['STOP', '#1A1A1A', '#F2D030'], ['!!', '#F4F0E6', '#1A6AB0']];
  const cartelli = new THREE.Group(); cartelli.visible = false; sc.add(cartelli);
  const posCart = rankPosti.filter((q) => q.r < 0.075 && q.p[1] < -3).slice(0, 18).map((q) => q.p);
  posCart.forEach((p, i) => { const [tt, bg, fg] = TESTI[i % TESTI.length], g = new THREE.Group(); const asta = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.62, 0.014), pbr('#B88A50', { rough: 0.8 })); asta.position.y = 0.0; g.add(asta);
    const br = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.28), new THREE.MeshBasicMaterial({ map: texCartello(tt, bg, fg), side: THREE.DoubleSide })); br.position.set(0, 0.22, 0.01); g.add(br); g.userData.p = p; g.userData.br = br; cartelli.add(g); });
  const polizia = await creaAuto('polizia', '#ECEFF3'); polizia.visible = false; sc.add(polizia);
  const taxi = await creaAuto('taxi', '#F2C230'); taxi.visible = false; sc.add(taxi);
  const civile = await creaAuto('civile', '#8A2A30'); civile.visible = false; sc.add(civile);

  let modoCorr = null, litChiave = null;
  const coloreTmp = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), S3 = V(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function aggiornaFinestre(f, ac, modo, special) {
    const chiave = modo + ac + (special ? special.join() : '');
    if (f.spec === chiave) return; f.spec = chiave;
    f.celle.forEach((q, k) => {
      const on = rg(q.seme * 1.7 + 3) < ac, cx = q.p;
      if (!on) { f.lMesh.setMatrixAt(k, ZERO); return; }
      E3.set(0, q.ry, 0); Q.setFromEuler(E3); M4.compose(q.p, Q, S3.set(q.s[0], q.s[1], 1)); f.lMesh.setMatrixAt(k, M4);
      coloreTmp.copy(rg(q.seme * 2.9) > 0.9 ? TV : CALDE[Math.floor(rg(q.seme * 4.1) * CALDE.length)]).multiplyScalar(0.8 + 0.5 * rg(q.seme * 5.3)); f.lMesh.setColorAt(k, coloreTmp);
    });
    if (special) { const q = f.celle.findIndex((q2) => q2.f === special[0] && q2.c === special[1] && Math.abs(q2.p.z - special[2]) < special[3] / 2 + 0.01); if (q >= 0) { const qq = f.celle[q]; E3.set(0, qq.ry, 0); Q.setFromEuler(E3); M4.compose(qq.p, Q, S3.set(qq.s[0] * 1.1, qq.s[1] * 1.1, 1)); f.lMesh.setMatrixAt(q, M4); f.lMesh.setColorAt(q, coloreTmp.set('#9CD0FF').multiplyScalar(1.6)); } }
    f.lMesh.instanceMatrix.needsUpdate = true; if (f.lMesh.instanceColor) f.lMesh.instanceColor.needsUpdate = true;
  }
  function update(t, { modo = 'giorno', facciata = 'negozi', facciataS = null, facciataD = null, folla: fk = 0, follaSalta = 0, cartelli: cart = false, polizia: pol = 0, taxi: tax = 0, civile: civ = 0, palme = false, finestra = null, luciPolizia = 1, vetrine: vk = 1 } = {}) {
    const M_ = MODI[modo] || MODI.giorno;
    if (!SKY[modo]) SKY[modo] = disegnaCielo(modo); cieloM.material.map = SKY[modo];
    sc.fog.color.setHex(M_.nebbia); L.hemi.color.setHex(M_.hemi[0]); L.hemi.groundColor.setHex(M_.hemi[1]); L.hemi.intensity = M_.hemi[2];
    L.sole.color.setHex(M_.sole[0]); L.sole.intensity = M_.sole[1]; L.sole.position.set(M_.sole[2][0], M_.sole[2][1], M_.sole[2][2] - 9);
    lampLuci.forEach((p, k) => { if (p) p.intensity = 4.2 * M_.lampade; lampTesta[k].material.opacity = 0.6 * M_.lampade; });
    vetMat.forEach((m, k) => { if (M_.vetrina >= 0.9) m.color.copy(vetBase[k]).multiplyScalar(1.0 * vk); else m.color.copy(vetGiorno).lerp(vetBase[k], (M_.vetrina - 0.3) / 0.7).multiplyScalar(vk); });
    // facciate
    for (const k of Object.keys(FACC)) FACC[k].g.visible = false;
    for (const s of [-1, 1]) { const st = (s < 0 ? facciataS : facciataD) || facciata, key = st + s; if (!FACC[key]) { FACC[key] = costruisci(st, s); sc.add(FACC[key].g); }
      const f = FACC[key]; f.g.visible = true; aggiornaFinestre(f, M_.accese, modo, st === 'hotel' && s > 0 && finestra ? [finestra[0], finestra[1], hotel.zc, hotel.w] : null); }
    if (hotel.neon) hotel.neon.visible = modo !== 'giorno' || true;
    if (hotel.neon && hotel.neon.accendi) hotel.neon.accendi(() => (modo === 'giorno' ? 0.5 : 1));
    palmeG.visible = !!palme;
    // folla
    const soglie = [0.001, 0.35, 0.7];
    gruppiFolla.forEach((f, k) => { f.visible = fk > soglie[k]; if (f.visible) f.aggiorna(t, { salta: follaSalta, braccia: cart ? 0.1 : 0.3, ondeggia: 1.2, telefoni: modo === 'notte' ? 0.2 : 0 }); });
    cartelli.visible = !!cart && fk > 0;
    if (cartelli.visible) cartelli.children.forEach((g, i) => { const [x, z, ry] = g.userData.p, ph = t * 2.1 + i * 1.7; g.position.set(x, 1.12 + 0.03 * Math.sin(ph * 1.3), z); g.rotation.set(0, ry, 0.1 * Math.sin(ph)); });
    // auto
    const pos = (o, def) => (typeof o === 'object' && o ? o : def);
    polizia.visible = !!pol; if (pol) { const o = pos(pol, { p: [1.05, -4.6], ry: PI }); polizia.position.set(o.p[0], 0, o.p[1]); polizia.rotation.y = o.ry ?? PI; polizia.lampeggio(t, !!luciPolizia); }
    taxi.visible = !!tax; if (tax) { const o = pos(tax, { p: [-1.0, -10.5], ry: 0 }); taxi.position.set(o.p[0], 0, o.p[1]); taxi.rotation.y = o.ry ?? 0; }
    civile.visible = !!civ; if (civ) { const o = pos(civ, { p: [-1.0, -16], ry: PI }); civile.position.set(o.p[0], 0, o.p[1]); civile.rotation.y = o.ry ?? PI; }
  }
  const ancore = {
    marciapiede_s: { p: [-2.7, 0.07, -4], ry: PI / 2 }, marciapiede_d: { p: [2.7, 0.07, -4], ry: -PI / 2 },
    marciapiede_s2: { p: [-2.7, 0.07, -10], ry: PI / 2 }, marciapiede_d2: { p: [2.7, 0.07, -12], ry: -PI / 2 },
    strada_centro: { p: [0, 0, -6], ry: 0 }, strada_fondo: { p: [0, 0, -20], ry: 0 }, strada_davanti: { p: [0, 0, -1.5], ry: PI },
    portone: { p: [3.05, 0.07, -4.03], ry: PI / 2 }, portone_fuori: { p: [2.75, 0.07, -4.03], ry: -PI / 2 },
  };
  return { scene: sc, update, ancore, polizia, taxi, civile, hotel, XR, XM, ZN, ZF };
}

// ================================================================== 3. HOTEL: la camera della chiavetta (3,6 × 2,6 m, aperta verso +z)
// Fondo (z = −1,4): finestra a sinistra (x −1,4…−0,5, y 0,75…1,55) con le tende, mobile con la TV a destra (x 0,55) e la chiavetta infilata sul fianco della TV.
// Letto a sinistra (testata sul muro, lungo l'asse x, bordo di dietro a z −0,35, seduta a 0,26): il ragazzo siede sul bordo e guarda la TV.
// La polizia: due luci rosso/blu FUORI dalla finestra (con le ombre: passano solo dal buco) che lampeggiano quando update(t, { polizia: 1 }).
function schermoTv(c, w, h, t, tipo) {
  c.fillStyle = '#04080C'; c.fillRect(0, 0, w, h);
  if (tipo === 'buio') return;
  if (tipo === 'bianco') { c.fillStyle = '#EAF2FF'; c.fillRect(0, 0, w, h); return; }
  // codice che scorre (verde/azzurro), elenco dei file a destra con la barra di avanzamento
  c.fillStyle = '#0A1822'; c.fillRect(0, 0, w, h * 0.09); c.fillStyle = '#5AD8FF'; c.font = font(h * 0.055, 700, 'Sub'); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('ARCHIVIO › TRASFERIMENTO', w * 0.03, h * 0.045);
  const sc = (t * 90) % 4000, cw = w * 0.56;
  c.font = `${Math.round(h * 0.046)}px "DejaVu Sans Mono","Liberation Mono",monospace`; c.textBaseline = 'top';
  for (let i = 0; i < 26; i++) {
    const y = h * 0.11 + i * h * 0.036 - (sc % (h * 0.036)), k = Math.floor(sc / (h * 0.036)) + i;
    const L = 8 + Math.floor(rg(k * 3.7) * 20), kind = rg(k * 7.1);
    let s = ''; for (let j = 0; j < L; j++) s += '0123456789abcdef{}();=<>_'[Math.floor(rg(k * 13.3 + j * 5.1) * 25)];
    c.fillStyle = kind > 0.85 ? '#FFE27A' : kind > 0.55 ? '#5AD8FF' : '#3EE08A'; c.globalAlpha = 0.5 + 0.5 * rg(k * 2.2); c.fillText(s, w * 0.03, y); c.globalAlpha = 1;
  }
  c.fillStyle = 'rgba(4,8,12,0.9)'; c.fillRect(cw + w * 0.04, h * 0.1, w * 0.4, h * 0.9);
  const avanza = ((t * 0.13) % 1);
  for (let i = 0; i < 9; i++) { const y = h * 0.13 + i * h * 0.075, fatto = (i + avanza * 9) / 9 < 1 - 0.0; c.fillStyle = '#9FB4C8'; c.font = `${Math.round(h * 0.05)}px "DejaVu Sans Mono","Liberation Mono",monospace`; c.fillText(`clip_${String(Math.floor(t * 0.6 + i * 3) % 90 + 1).padStart(3, '0')}.mov`, cw + w * 0.06, y); c.fillStyle = i < Math.floor(avanza * 9 + 3) ? '#3EE08A' : '#2A3A4A'; c.fillRect(cw + w * 0.06 + w * 0.28, y + h * 0.012, w * 0.07, h * 0.03); }
  c.fillStyle = '#16303E'; c.fillRect(w * 0.03, h * 0.93, w * 0.94, h * 0.03); c.fillStyle = '#3EE08A'; c.fillRect(w * 0.03, h * 0.93, w * 0.94 * (0.12 + 0.8 * ((t * 0.07) % 1)), h * 0.03);
}
function tendaPiegata(w, h, col, seme = 1) {
  const geo = new THREE.PlaneGeometry(w, h, 30, 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.03 * Math.sin(x / w * 9 * PI + seme) + 0.012 * Math.sin(x / w * 23 * PI)); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, pbr('#FFFFFF', { tex: T.stoffa(col), scala: 1.2, mondo: false, rough: 0.9, lato: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return m;
}
export async function setHotel() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020306);
  const X0 = 1.8, ZB = -1.4, ZF = 1.2, HC = 1.9;
  const parati = pbr('#FFFFFF', { tex: T.parati('#4A4258', '#5A526E', 'righe'), scala: 0.9, mondo: true, bump: 0.2, rough: 0.9 });
  const moquette = pbr('#FFFFFF', { tex: T.lana('#3A2430'), scala: 3, mondo: true, rough: 1 });
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, moquette, { y: -0.05, z: (ZB + ZF) / 2 + 0.05, ombra: false }));
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, pbr('#D8D0C4', { rough: 0.95 }), { y: HC + 0.05, z: (ZB + ZF) / 2 + 0.05 }));
  const muro = (x0, x1, y0, y1) => sc.add(box(x1 - x0, y1 - y0, 0.1, parati, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: ZB }));
  muro(-X0 - 0.1, -1.4, 0, HC); muro(-0.5, X0 + 0.1, 0, HC); muro(-1.4, -0.5, 0, 0.75); muro(-1.4, -0.5, 1.55, HC);
  sc.add(box(0.1, HC, ZF - ZB + 0.2, parati, { x: -X0 - 0.05, y: HC / 2, z: (ZB + ZF) / 2 + 0.05 }));
  sc.add(box(0.1, HC, ZF - ZB + 0.2, parati, { x: X0 + 0.05, y: HC / 2, z: (ZB + ZF) / 2 + 0.05 }));
  for (const [bw, bd, x, z, ry] of [[2 * X0, 0.03, 0, ZB + 0.07, 0], [ZF - ZB, 0.03, -X0 + 0.07, (ZB + ZF) / 2, PI / 2], [ZF - ZB, 0.03, X0 - 0.07, (ZB + ZF) / 2, PI / 2]]) { const b = box(bw, 0.07, bd, pbr('#E8E0D4', { rough: 0.6 }), { x, y: 0.035, z }); b.rotation.y = ry; sc.add(b); }
  // la finestra: telaio bianco, vetro, veduta di notte, tende
  const bianco = pbr('#EDE8DC', { rough: 0.55 });
  for (const [bw, bh, x, y] of [[0.96, 0.05, -0.95, 1.575], [0.96, 0.06, -0.95, 0.73], [0.05, 0.8, -1.42, 1.15], [0.05, 0.8, -0.48, 1.15], [0.04, 0.8, -0.95, 1.15], [0.9, 0.035, -0.95, 1.25]]) sc.add(box(bw, bh, 0.07, bianco, { x, y, z: ZB + 0.02 }));
  sc.add(box(1.1, 0.035, 0.16, bianco, { x: -0.95, y: 0.74, z: ZB + 0.12 }));
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), pbr('#CFE0F0', { rough: 0.05, env: 0.6, trasp: 0.12 })); vetro.position.set(-0.95, 1.15, ZB + 0.01); sc.add(vetro);
  const veduta = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: vistaNY('notte', false, 41), fog: false })); veduta.material.color.setScalar(0.75); veduta.position.set(-0.95, 2.0, ZB - 2.3); sc.add(veduta);
  const tendeG = new THREE.Group(); sc.add(tendeG); const tendeMat = [];
  { const a = tendaPiegata(0.55, 1.5, '#6A1E2A', 1); a.position.set(-1.52, 1.1, ZB + 0.2); const b = tendaPiegata(0.55, 1.5, '#6A1E2A', 2.4); b.position.set(-0.38, 1.1, ZB + 0.2); tendeG.add(a, b); tendeMat.push(a.material, b.material);
    sc.add(box(1.7, 0.02, 0.02, MT.ottone('#B89A52'), { x: -0.95, y: 1.88, z: ZB + 0.24, ombra: false })); }
  // il mobile con la TV e la chiavetta
  const legnoM = MT.legno('#4A2E1C', 1.4);
  const mob = new THREE.Group(); mob.position.set(0.55, 0, ZB + 0.25); sc.add(mob);
  mob.add(box(1.2, 0.34, 0.4, legnoM, { y: 0.17, orlo: 0 }));
  for (const sx of [-0.28, 0.28]) { mob.add(box(0.5, 0.26, 0.012, MT.legno('#3A2416', 1.2), { x: sx, y: 0.17, z: 0.205 })); mob.add(box(0.06, 0.012, 0.014, ottone(), { x: sx, y: 0.24, z: 0.215, ombra: false })); }
  const tv = new THREE.Group(); tv.position.set(0, 0.34, 0.02); mob.add(tv);
  tv.add(box(0.12, 0.012, 0.1, pbr('#101014', { rough: 0.4 }), { y: 0.006 }));
  tv.add(box(0.82, 0.48, 0.035, pbr('#08080A', { rough: 0.35 }), { y: 0.3 }));
  const tvTx = telaViva(768, 420); tvTx.ridisegna('i', (c, w, h) => schermoTv(c, w, h, 0, 'buio'));
  const schermo = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.43), new THREE.MeshBasicMaterial({ map: tvTx, toneMapped: true })); schermo.position.set(0, 0.3, 0.0185); tv.add(schermo);
  // la chiavetta infilata sul fianco destro della TV (porta HDMI) con il cavo che scende dietro il mobile
  const chiavetta = new THREE.Group(); chiavetta.position.set(0.41, 0.26, -0.002); tv.add(chiavetta);
  { const nero = pbr('#0C0C10', { rough: 0.35, metal: 0.05, env: 0.3 });
    chiavetta.add(box(0.016, 0.01, 0.014, pbr('#8A8E96', { rough: 0.3, metal: 0.05, env: 0.4 }), { x: 0.008 }));
    chiavetta.add(box(0.1, 0.03, 0.018, nero, { x: 0.065 }));
    chiavetta.add(box(0.02, 0.012, 0.0185, nero, { x: 0.115, y: -0.015 }));
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), luce('#FFFFFF', 2.5)); led.position.set(0.1, 0.0, 0.0095); chiavetta.add(led); chiavetta.userData.led = led;
    const cavo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.12, -0.02, 0), V(0.16, -0.06, -0.01), V(0.17, -0.2, -0.03), V(0.17, -0.5, -0.06)]), 24, 0.0045, 6), pbr('#0A0A0C', { rough: 0.5 })); cavo.castShadow = true; chiavetta.add(cavo); }
  const lampT = new THREE.Group(); lampT.position.set(-0.43, 0.34, 0.0); mob.add(lampT);
  { lampT.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.02, 20), MT.ottone('#B89A52'))); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), MT.ottone('#B89A52')); st.position.y = 0.09; lampT.add(st);
    const pa = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.1, 24, 1, true), pbr('#E8D6B0', { rough: 0.9, lato: THREE.DoubleSide, emissivo: '#FFD9A0', emK: 0.2 })); pa.position.y = 0.2; lampT.add(pa); }
  // il letto: lungo x, testata a sinistra; il bordo di dietro è a z −0,35, la seduta a y 0,26
  const letto = new THREE.Group(); sc.add(letto);
  letto.add(box(1.25, 0.14, 1.0, MT.legno('#2A1A12', 1.4), { x: -1.175, y: 0.07, z: 0.15 }));
  letto.add(box(1.2, 0.12, 0.96, MT.stoffa('#E6E0D6', { scala: 6 }), { x: -1.18, y: 0.2, z: 0.15 }));
  letto.add(box(0.08, 0.55, 1.08, MT.legno('#2A1A12', 1.4), { x: -1.77, y: 0.275, z: 0.15 }));
  for (const z of [-0.02, 0.32]) { const cu = box(0.3, 0.08, 0.3, MT.stoffa('#F2EEE6', { scala: 6 }), { x: -1.55, y: 0.3, z }); cu.rotation.y = 0.1 * (z > 0 ? 1 : -1); letto.add(cu); }
  const copri = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.98, 14, 1, 10), MT.stoffa('#7A2A34', { scala: 5 })); { const p = copri.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.012 * Math.sin(p.getX(i) * 14 + p.getZ(i) * 9)); copri.geometry.computeVertexNormals(); }
  copri.position.set(-0.85, 0.2 + 0.06 + 0.02, 0.15); copri.castShadow = true; copri.receiveShadow = true; letto.add(copri);
  // il telefono sul letto, la scatola della pizza, una lattina
  const tel = new THREE.Group(); tel.position.set(-0.92, 0.262, -0.15); tel.rotation.y = 0.5; sc.add(tel);
  { tel.add(box(0.07, 0.008, 0.14, pbr('#0C0C12', { rough: 0.3 }), { y: 0.004 })); const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.128), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9AD8FF').multiplyScalar(0.9) })); sch.rotation.x = -PI / 2; sch.position.y = 0.0085; tel.add(sch); }
  const pizza = new THREE.Group(); pizza.position.set(-1.5, 0.26, 0.55); pizza.rotation.y = 0.35; sc.add(pizza);
  { const cart = MT.legno('#C9A66A', 0.4); pizza.add(box(0.26, 0.025, 0.26, cart, { y: 0.0125 })); const co = box(0.26, 0.012, 0.26, cart, { y: 0.07, z: -0.09 }); co.rotation.x = -0.55; pizza.add(co); }
  const lattina = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 18), pbr('#C8CCD2', { rough: 0.3, metal: 0.05, env: 0.5 })); lattina.position.set(0.12, 0.34 + 0.0375, ZB + 0.3); sc.add(lattina);
  // la porta (parete destra) con la maniglia e lo spioncino
  { const porta = box(0.05, 1.3, 0.64, MT.legno('#3E2416', 1.3), { x: X0 - 0.045, y: 0.65, z: 0.55 }); sc.add(porta); sc.add(box(0.03, 0.03, 0.12, MT.ottone('#B89A52'), { x: X0 - 0.085, y: 0.64, z: 0.34, ombra: false })); }
  // le luci: veli, TV (con le ombre), lampada, polizia (rosso/blu da fuori, con le ombre: passano dal buco)
  const hemi = new THREE.HemisphereLight(0x5A6AA0, 0x1A1010, 0.34); sc.add(hemi);
  const tvSpot = new THREE.SpotLight(0x9CC8FF, 14, 7, 0.95, 1, 1.4); tvSpot.position.set(0.55, 0.62, ZB + 0.45); tvSpot.target.position.set(-0.7, 0.4, 0.2); tvSpot.castShadow = true;
  tvSpot.shadow.mapSize.set(1024, 1024); tvSpot.shadow.bias = -0.001; tvSpot.shadow.normalBias = 0.02; sc.add(tvSpot, tvSpot.target);
  const tvPunto = new THREE.PointLight(0x7AB4F0, 2.2, 3.5, 1.6); tvPunto.position.set(0.55, 0.62, ZB + 0.6); sc.add(tvPunto);
  const lampLuce = new THREE.PointLight(0xFFB070, 0.7, 2.4, 1.6); lampLuce.position.set(0.12, 0.62, ZB + 0.35); sc.add(lampLuce);
  const rossa = new THREE.SpotLight(0xFF2236, 0, 10, 0.8, 0.7, 1.1), blu = new THREE.SpotLight(0x2A5CFF, 0, 10, 0.8, 0.7, 1.1);
  const bagR = new THREE.PointLight(0xFF2236, 0, 2.6, 1.5), bagB = new THREE.PointLight(0x2A5CFF, 0, 2.6, 1.5); bagR.position.set(-1.1, 1.15, ZB + 0.45); bagB.position.set(-0.8, 1.15, ZB + 0.45); sc.add(bagR, bagB);
  for (const [l, x] of [[rossa, -1.15], [blu, -0.75]]) { l.position.set(x, 1.0, ZB - 3.0); l.target.position.set(-0.7, 0.7, 0.4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.001; l.shadow.normalBias = 0.02; sc.add(l, l.target); }
  const pol = polvere(140, [-1.5, 0.2, -1.0], [1.5, 1.7, 1.0], { dim: 0.012, opacita: 0.4, vel: 0.02 }); sc.add(pol);
  let tvChiave = null;
  function update(t, { polizia: pk = 0, tv: tvm = 'codice', tvK = 1, lampada: lk = 1, buio = 1 } = {}) {
    const ph = t * 11.3, fr = (x) => Math.pow(Math.max(0, Math.sin(x)), 2);
    const er = pk * fr(ph), eb = pk * fr(ph + PI); rossa.intensity = 150 * er; blu.intensity = 150 * eb; bagR.intensity = 3.2 * er; bagB.intensity = 3.2 * eb;
    for (const m of tendeMat) m.emissive.setRGB(0.5 * er + 0.04 * eb, 0.03 * er + 0.1 * eb, 0.05 * er + 0.62 * eb);
    const k = tvm === 'buio' ? 0 : tvK; tvSpot.intensity = 14 * k * buio; tvPunto.intensity = 2.2 * k * buio; lampLuce.intensity = 0.7 * lk; hemi.intensity = 0.34 * buio;
    schermo.visible = tvm !== 'nessuno'; const sk = tvm + Math.floor(t * 12); tvTx.ridisegna(sk, (c, w, h) => schermoTv(c, w, h, t, tvm)); schermo.material.color.setScalar(1.1 * tvK);
    chiavetta.userData.led.material.color.setScalar(Math.sin(t * 7) > 0 ? 2.5 : 0.4);
    pol.aggiorna(t);
  }
  const ancore = {
    letto_bordo: { p: [-1.0, 0.26, -0.22], ry: PI }, letto_bordo_s: { p: [-1.35, 0.26, -0.22], ry: PI }, letto_cuscini: { p: [-1.5, 0.3, 0.15], ry: PI / 2 },
    tv_davanti: { p: [0.4, 0, -0.5], ry: PI }, finestra: { p: [-0.95, 0, -1.0], ry: PI }, porta: { p: [1.45, 0, 0.55], ry: -PI / 2 }, centro: { p: [0, 0, 0.2], ry: 0 },
  };
  return { scene: sc, update, ancore, tv, chiavetta, schermo, rossa, blu, X0, ZB, ZF };
}

// ================================================================== 4. STUDIO97: il piccolo studio di Dundee, 1997 (4 × 3 m, aperto verso +z)
// Fondo (z = −1,6): tre scrivanie in fila (x −1,35 · −0,35 · 0,65) con monitor a tubo beige, tastiere e sedie; sopra la finestra grigia (x −0,5…0,9), a sinistra la mappa della città con le puntine.
// Parete sinistra: lavagna con gli schemi; parete destra: scaffale con le scatole e il tavolo delle pizze. Lo schermo di mezzo (scrivania 2) mostra il gioco visto dall'alto (inseguimento tra auto).
function vistaDundee() {
  return tela(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7E8A96'); g.addColorStop(0.55, '#BFC7CE'); g.addColorStop(1, '#D4D8DB'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { const x = rg(i * 3 + 1) * w, y = h * (0.08 + 0.3 * rg(i * 7 + 2)); const gr = c.createRadialGradient(x, y, 0, x, y, 170); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, 260, 90, 0, 0, 7); c.fill(); }
    c.fillStyle = '#6C7A84'; c.beginPath(); c.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 32) c.lineTo(x, h * (0.5 + 0.08 * Math.sin(x * 0.011) + 0.05 * rg(x))); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#A3B4C0'; c.fillRect(0, h * 0.64, w, h * 0.1);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = rg(i * 5) * w, y = h * (0.65 + 0.08 * rg(i * 7)); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + 30 * rg(i), y); c.stroke(); }
    // i tetti (case di pietra) con i comignoli e le tegole scure
    for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { const bw = 70 + rg(i * 11 + k * 40) * 90, bh = h * (0.16 + 0.12 * rg(i * 5 + k * 17)) * (1 + k * 0.5), x = (i * 70 + k * 35 + rg(i * 3 + k) * 20) - 20, y = h - bh;
      c.fillStyle = k ? '#2C3038' : '#3E434B'; c.fillRect(x, y, bw, bh + 4);
      c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + bw / 2, y - 26 - 10 * rg(i + k * 7)); c.lineTo(x + bw + 4, y); c.fill();
      if (rg(i * 13 + k) > 0.4) { c.fillRect(x + bw * 0.62, y - 40, 11, 26); c.fillStyle = '#5A4A42'; c.fillRect(x + bw * 0.62 - 2, y - 44, 15, 6); } }
    c.strokeStyle = 'rgba(220,230,240,0.35)'; c.lineWidth = 1.2; for (let i = 0; i < 260; i++) { const x = rg(i * 1.7) * w, y = rg(i * 2.9) * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 16); c.stroke(); }
  });
}
function disegnoMappa(c, w, h) {
  c.fillStyle = '#C9D6DC'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8FB6D2'; c.beginPath(); c.moveTo(0, h * 0.55); c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.7, w, h * 0.5); c.lineTo(w, h * 0.66); c.bezierCurveTo(w * 0.6, h * 0.82, w * 0.3, h * 0.55, 0, h * 0.7); c.fill();
  for (let r = 0; r < 9; r++) for (let q = 0; q < 12; q++) { const x = 14 + q * (w - 28) / 12, y = 14 + r * (h - 28) / 9, bw = (w - 28) / 12 - 8, bh = (h - 28) / 9 - 8; if (y + bh > h * 0.5 && y < h * 0.7 && rg(q + r) > 0.2) continue; c.fillStyle = ['#E6DCC0', '#D8CFB4', '#DCC8B0', '#C8D0B0'][Math.floor(rg(q * 7 + r * 3) * 4)]; c.fillRect(x, y, bw, bh); }
  c.fillStyle = '#2A3A4A'; c.font = font(h * 0.07, 900, 'Sub'); c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('LA CITTÀ', 12, 8);
  c.strokeStyle = '#B01818'; c.lineWidth = 2.4; c.beginPath(); const pins = [[0.18, 0.3], [0.4, 0.6], [0.62, 0.25], [0.82, 0.7], [0.55, 0.85]]; pins.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.stroke();
  for (const [x, y] of pins) { c.fillStyle = '#D82020'; c.beginPath(); c.arc(x * w, y * h, 7, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(x * w - 2, y * h - 2, 2.4, 0, 7); c.fill(); }
  for (const [x, y, col] of [[0.1, 0.78, '#F2D84A'], [0.7, 0.45, '#F2A0C0'], [0.3, 0.15, '#8AD8A0']]) { c.fillStyle = col; c.fillRect(x * w, y * h, 34, 30); c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x * w + 5, y * h + 8, 22, 2.5); c.fillRect(x * w + 5, y * h + 15, 16, 2.5); }
}
function disegnoLavagna(c, w, h) {
  c.fillStyle = '#F4F6F4'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0.08)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.lineCap = 'round'; c.lineJoin = 'round'; const marker = (col, lw) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; };
  const scatola = (x, y, bw, bh, t, col) => { marker(col, 5); c.strokeRect(x, y, bw, bh); c.font = font(bh * 0.4, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + bw / 2, y + bh / 2 + 2); };
  const freccia = (x0, y0, x1, y1, col) => { marker(col, 4); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 16 * Math.cos(a - 0.4), y1 - 16 * Math.sin(a - 0.4)); c.moveTo(x1, y1); c.lineTo(x1 - 16 * Math.cos(a + 0.4), y1 - 16 * Math.sin(a + 0.4)); c.stroke(); };
  scatola(w * 0.06, h * 0.08, w * 0.26, h * 0.16, 'CITTÀ', '#1E5AC8'); scatola(w * 0.4, h * 0.08, w * 0.26, h * 0.16, 'AUTO', '#C82A2A'); scatola(w * 0.72, h * 0.08, w * 0.24, h * 0.16, 'POLIZIA', '#1E8A4A');
  freccia(w * 0.32, h * 0.16, w * 0.4, h * 0.16, '#222'); freccia(w * 0.66, h * 0.16, w * 0.72, h * 0.16, '#222'); freccia(w * 0.19, h * 0.24, w * 0.19, h * 0.42, '#222'); freccia(w * 0.53, h * 0.24, w * 0.53, h * 0.42, '#222');
  scatola(w * 0.06, h * 0.42, w * 0.26, h * 0.16, 'MISSIONI', '#C85A1E'); scatola(w * 0.4, h * 0.42, w * 0.26, h * 0.16, 'RAPINE', '#7A2AC8'); marker('#1E5AC8', 4);
  // la città vista dall'alto: quadretti, strada, auto con le frecce
  c.strokeRect(w * 0.06, h * 0.66, w * 0.5, h * 0.28); c.beginPath(); c.moveTo(w * 0.06, h * 0.8); c.lineTo(w * 0.56, h * 0.8); c.moveTo(w * 0.31, h * 0.66); c.lineTo(w * 0.31, h * 0.94); c.stroke(); marker('#C82A2A', 5); c.strokeRect(w * 0.17, h * 0.72, 30, 15); c.strokeRect(w * 0.4, h * 0.84, 30, 15); freccia(w * 0.2, h * 0.76, w * 0.28, h * 0.76, '#C82A2A');
  marker('#222', 3.5); c.beginPath(); c.arc(w * 0.82, h * 0.72, 22, 0, 7); c.stroke(); c.beginPath(); c.moveTo(w * 0.82, h * 0.72 + 22); c.lineTo(w * 0.82, h * 0.72 + 78); c.moveTo(w * 0.82 - 28, h * 0.72 + 48); c.lineTo(w * 0.82 + 28, h * 0.72 + 48); c.moveTo(w * 0.82, h * 0.72 + 78); c.lineTo(w * 0.82 - 20, h * 0.72 + 112); c.moveTo(w * 0.82, h * 0.72 + 78); c.lineTo(w * 0.82 + 20, h * 0.72 + 112); c.stroke();
  c.fillStyle = '#F2D84A'; c.fillRect(w * 0.7, h * 0.4, 40, 34); c.fillStyle = '#F29AB0'; c.fillRect(w * 0.78, h * 0.5, 40, 34); c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(w * 0.705, h * 0.4 + 9, 28, 3); c.fillRect(w * 0.785, h * 0.5 + 9, 28, 3);
}
function posterGenerico(c, w, h, seme = 1) {
  const hh = Math.floor(rg(seme) * 360), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `hsl(${hh},70%,18%)`); g.addColorStop(0.55, `hsl(${(hh + 30) % 360},80%,48%)`); g.addColorStop(1, `hsl(${(hh + 60) % 360},70%,60%)`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = `hsl(${(hh + 50) % 360},90%,82%)`; c.beginPath(); c.arc(w * 0.5, h * 0.52, w * 0.22, 0, 7); c.fill();
  c.fillStyle = `hsl(${hh},60%,10%)`; for (let i = 0; i < 9; i++) { const x = i * w / 9, hb = h * (0.12 + 0.28 * rg(i * 3 + seme)); c.fillRect(x, h * 0.78 - hb, w / 9 + 1, hb + h * 0.22); }
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(w * 0.1, h * 0.06, w * 0.8, h * 0.05); c.fillRect(w * 0.1, h * 0.13, w * 0.45, h * 0.025);
}
function schermoGioco(c, w, h, t) {
  // il gioco visto dall'alto (bassa risoluzione): isolati, strade, auto in fuga e la polizia dietro
  c.fillStyle = '#3E7A3A'; c.fillRect(0, 0, w, h);
  const B = 40, S = 12;
  for (let by = -1; by < 5; by++) for (let bx = -1; bx < 6; bx++) { const x = bx * B - ((t * 10) % B) + 0, y = by * B; if (false) continue; }
  const off = (t * 14) % (B + S);
  for (let by = -1; by < 4; by++) for (let bx = -1; bx < 5; bx++) { const x = bx * (B + S) + S - off, y = by * (B + S) + S - 6; c.fillStyle = ['#C8B48A', '#B8A07A', '#9AA2AC', '#C8A090'][((bx + 7) * 3 + (by + 7) * 5) % 4]; c.fillRect(x, y, B, B); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 3, y + 3, B - 6, 3); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(x + 4, y + 8, 10, 8); }
  c.fillStyle = '#4A4E54'; for (let r = 0; r < 4; r++) c.fillRect(0, r * (B + S) - 6 - 0, w, S); for (let q = 0; q < 6; q++) c.fillRect(q * (B + S) - off - 1, 0, S, h);
  c.fillStyle = '#E8E4D0'; for (let q = 0; q < 14; q++) { c.fillRect(q * 14 - (off * 1.3 % 14), (B + S) * 1 - 6 + S / 2 - 1, 7, 2); c.fillRect(q * 14 - (off * 1.3 % 14), (B + S) * 2 - 6 + S / 2 - 1, 7, 2); }
  const auto = (x, y, col, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-7, -4, 16, 10); c.fillStyle = col; c.fillRect(-8, -5, 16, 10); c.fillStyle = 'rgba(30,40,60,0.85)'; c.fillRect(-2, -4, 6, 8); c.restore(); };
  const yy = (B + S) * 1 - 6 + S / 2, xx = 40 + 70 * (0.5 + 0.5 * Math.sin(t * 0.9));
  auto(xx, yy - 3, '#F2D030', 0); auto(xx - 24, yy + 3, '#F4F4F4', 0);
  c.fillStyle = Math.floor(t * 8) % 2 ? '#2A5CFF' : '#FF2A2A'; c.fillRect(xx - 27, yy - 1, 3, 3);
  auto(120 - 30 * Math.sin(t * 0.7), (B + S) * 2 - 6 + S / 2 + 2, '#C03030', PI); auto(30 + 20 * Math.sin(t * 0.5), 90, '#3A6AC8', PI / 2);
  c.fillStyle = '#000'; c.fillRect(0, 0, w, 11); c.fillStyle = '#F2D030'; c.font = 'bold 9px monospace'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('$ 000' + (300 + Math.floor(t * 17) % 600), 3, 1); c.fillStyle = '#E04040'; c.fillText('♥♥♥', w - 26, 1);
}
export async function setStudio97() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x07090C);
  const X0 = 2.0, ZB = -1.6, ZF = 1.4, HC = 2.0;
  const muri = pbr('#FFFFFF', { tex: T.intonaco('#CFC8B6'), scala: 1.5, mondo: true, rough: 0.95 });
  const moquette = pbr('#FFFFFF', { tex: T.lana('#7E7C78'), scala: 2.5, mondo: true, rough: 1 });
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, moquette, { y: -0.05, z: (ZB + ZF) / 2 + 0.05, ombra: false }));
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, pbr('#E6E4DE', { rough: 0.95 }), { y: HC + 0.05, z: (ZB + ZF) / 2 + 0.05 }));
  const muro = (x0, x1, y0, y1) => sc.add(box(x1 - x0, y1 - y0, 0.1, muri, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: ZB }));
  muro(-X0 - 0.1, -0.5, 0, HC); muro(0.9, X0 + 0.1, 0, HC); muro(-0.5, 0.9, 0, 0.95); muro(-0.5, 0.9, 1.75, HC);
  for (const s of [-1, 1]) sc.add(box(0.1, HC, ZF - ZB + 0.2, muri, { x: s * (X0 + 0.05), y: HC / 2, z: (ZB + ZF) / 2 + 0.05 }));
  for (const [bw, bd, x, z, ry] of [[2 * X0, 0.03, 0, ZB + 0.07, 0], [ZF - ZB, 0.03, -X0 + 0.07, (ZB + ZF) / 2, PI / 2], [ZF - ZB, 0.03, X0 - 0.07, (ZB + ZF) / 2, PI / 2]]) { const b = box(bw, 0.08, bd, pbr('#6A6E74', { rough: 0.6 }), { x, y: 0.04, z }); b.rotation.y = ry; sc.add(b); }
  // la finestra con il cielo grigio di Dundee
  const infisso = pbr('#9CA2A8', { rough: 0.6 });
  for (const [bw, bh, x, y] of [[1.46, 0.05, 0.2, 1.775], [1.46, 0.06, 0.2, 0.93], [0.05, 0.84, -0.52, 1.35], [0.05, 0.84, 0.92, 1.35], [0.04, 0.84, 0.2, 1.35], [1.4, 0.035, 0.2, 1.45]]) sc.add(box(bw, bh, 0.07, infisso, { x, y, z: ZB + 0.02 }));
  sc.add(box(1.56, 0.035, 0.14, infisso, { x: 0.2, y: 0.94, z: ZB + 0.11 }));
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), pbr('#DDE6EE', { rough: 0.4, env: 0.3, trasp: 0.06 })); vetro.position.set(0.2, 1.35, ZB + 0.01); sc.add(vetro);
  const veduta = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: vistaDundee(), fog: false })); veduta.material.color.setScalar(0.85); veduta.position.set(0.2, 1.7, ZB - 2.6); sc.add(veduta);
  // la mappa con le puntine, la lavagna, i poster, l'orologio
  { const q = quadro(0.8, 0.55, carta(disegnoMappa, 512, 352), { rough: 0.7 }); q.position.set(-1.35, 1.35, ZB + 0.055); sc.add(q); sc.add(box(0.84, 0.59, 0.015, pbr('#5A4A38', { rough: 0.7 }), { x: -1.35, y: 1.35, z: ZB + 0.047 })); }
  const lavagna = new THREE.Group(); lavagna.position.set(-X0 + 0.06, 1.1, -0.1); lavagna.rotation.y = PI / 2; sc.add(lavagna);
  { const qq = quadro(1.3, 0.85, carta(disegnoLavagna, 1024, 670), { rough: 0.4 }); qq.position.z = 0.016; lavagna.add(qq); lavagna.add(box(1.36, 0.91, 0.03, pbr('#8A8E94', { rough: 0.35, metal: 0.05, env: 0.4 }))); lavagna.add(box(0.5, 0.03, 0.05, pbr('#8A8E94', { rough: 0.4 }), { y: -0.47, z: 0.03 })); }
  for (const [i, [x, y]] of [[-0.8, 1.42], [0.75, 1.5]].entries()) { const q = quadro(0.34, 0.46, carta((c, w, h) => posterGenerico(c, w, h, 3 + i * 5), 256, 346), { rough: 0.55 }); q.position.set(x === -0.8 ? -1.9 : 1.94, y, x === -0.8 ? 0.95 : -0.55); q.rotation.y = x === -0.8 ? PI / 2 : -PI / 2; sc.add(q); }
  { const ore = new THREE.Group(); ore.position.set(1.4, 1.62, ZB + 0.06); sc.add(ore); ore.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 28), pbr('#F2F0EA', { rough: 0.4 }))); ore.children[0].rotation.x = PI / 2; const lanc = box(0.006, 0.07, 0.004, pbr('#111', { rough: 0.5 }), { y: 0.025, z: 0.014, ombra: false }); ore.add(lanc); const lanc2 = box(0.005, 0.05, 0.004, pbr('#111', { rough: 0.5 }), { x: 0.02, y: 0.0, z: 0.014, ombra: false }); lanc2.rotation.z = -1.1; ore.add(lanc2); }
  // le tre postazioni
  const beige = '#D6D0C0', schermi = [];
  const postazione = async (x, z, ry, { gioco = false, seme = 1 } = {}) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
    const scr = await m3('scrivania', { mat: MT.legno('#D2B88E', 1.3) }); g.add(scr);
    const crt = await m3('monitor_crt', { colore: beige }); crt.position.set(0, 0.43, -0.12); g.add(crt);
    const tx = telaViva(gioco ? 160 : 256, gioco ? 120 : 192); if (gioco) { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false; }
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.245, 0.19), new THREE.MeshBasicMaterial({ map: tx, toneMapped: true })); sch.position.set(0, 0.21, 0.0985); sch.material.color.setScalar(1.15); crt.add(sch); schermi.push({ tx, gioco, seme, sch });
    const tast = await m3('tastiera', { colore: beige }); tast.position.set(0, 0.43, 0.12); g.add(tast);
    const sed = await m3('sedia', { mat: MT.stoffa('#7C98C2', { scala: 6 }) }); sed.position.set(0, 0, 0.55); sed.rotation.y = PI; g.add(sed);
    // una tazza, una lattina, dischetti
    const tz = tornio([[0, 0], [0.026, 0], [0.028, 0.03], [0.027, 0.06], [0.0, 0.06]], ['#E8E2D4', '#2A5CA8', '#C8342A', '#3AA06A'][seme % 4], { spessore: 0.002 }); tz.position.set(0.32, 0.43, 0.05); g.add(tz);
    const dischi = box(0.09, 0.012, 0.09, pbr('#17171A', { rough: 0.5 }), { x: -0.33, y: 0.436, z: 0.12 }); dischi.rotation.y = 0.5; g.add(dischi);
    return g;
  };
  await postazione(-1.35, ZB + 0.3, 0, { seme: 0 }); await postazione(-0.35, ZB + 0.3, 0, { gioco: true, seme: 1 }); await postazione(0.65, ZB + 0.3, 0, { seme: 2 });
  // lo scaffale con le scatole sul muro destro, il tavolo delle pizze, la pianta
  { const acc = pbr('#8C98A8', { rough: 0.45, metal: 0.05, env: 0.35 }), SX = X0 - 0.3, SZ = 0.5, LZ = 1.3, PR = 0.36, ALT = 1.5, ripiani = [0.05, 0.45, 0.85, 1.25];
    for (const dz of [-LZ / 2, LZ / 2]) for (const dx of [-PR / 2, PR / 2]) sc.add(box(0.035, ALT, 0.035, acc, { x: SX + dx, y: ALT / 2, z: SZ + dz }));
    for (const y of [...ripiani, ALT]) sc.add(box(PR + 0.03, 0.025, LZ + 0.03, acc, { x: SX, y, z: SZ }));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { if (rg(r * 9 + i * 7) < 0.22) continue; const sg = scatolaGioco(['#E0407A', '#2A8AD8', '#E8B02A', '#3AA06A', '#8A3AC8', '#D84A2A'][(r * 2 + i) % 6], { dim: 0.8 }); sg.position.set(SX - 0.02, ripiani[r] + 0.0125, SZ - LZ / 2 + 0.1 + i * 0.15); sg.rotation.y = -PI / 2 + 0.06 * (rg(i + r * 5) - 0.5); sc.add(sg); } }
  { const tav = box(0.7, 0.04, 0.5, MT.legno('#8A6A44', 1.6), { x: 1.35, y: 0.4, z: 0.1 }); sc.add(tav); for (const [dx, dz] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) sc.add(box(0.035, 0.4, 0.035, pbr('#2A2A2E', { rough: 0.5 }), { x: 1.35 + dx, y: 0.2, z: 0.1 + dz }));
    const cart = MT.legno('#C9A66A', 0.4); for (const [i, [dx, dz, ry2, open]] of [[0, [-0.12, -0.05, 0.3, true]], [1, [0.18, 0.1, -0.2, false]]].entries()) { const pz = new THREE.Group(); pz.position.set(1.35 + dx, 0.42, 0.1 + dz); pz.rotation.y = ry2; sc.add(pz); pz.add(box(0.26, 0.03, 0.26, cart, { y: 0.015 })); const co = box(0.26, 0.012, 0.26, cart, { y: open ? 0.1 : 0.036, z: open ? -0.09 : 0 }); if (open) co.rotation.x = -0.9; pz.add(co); if (open) { const fet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24, 1, false, 0, 5.2), pbr('#E0A040', { rough: 0.6 })); fet.position.y = 0.036; pz.add(fet); } }
    for (const [dx, dz, col] of [[0.1, -0.15, '#C8342A'], [0.28, -0.08, '#2A5CA8'], [-0.28, 0.14, '#C8342A']]) { const la = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 16), pbr(col, { rough: 0.35, metal: 0.05, env: 0.5 })); la.position.set(1.35 + dx, 0.4 + 0.0375, 0.1 + dz); sc.add(la); } }
  { const v = await m3('vaso'); v.position.set(1.8, 0, -1.4); v.scale.setScalar(1.3); sc.add(v); }
  // luci: tubi al neon sul soffitto, finestra grigia, monitor che illuminano le facce, scrivania di mezzo
  const hemi = new THREE.HemisphereLight(0xCFE0F0, 0x3A3A44, 0.42); sc.add(hemi);
  const neonM = luce('#E8F4FF', 1.0); for (const [x, z] of [[-0.9, -0.3], [0.9, 0.5], [-0.9, 0.6]]) { const tb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.12), neonM); tb.position.set(x, HC - 0.03, z); sc.add(tb); const pl = new THREE.PointLight(0xDCEBFF, 1.0, 4.5, 1.5); pl.position.set(x, HC - 0.55, z); sc.add(pl); }
  const finLuce = new THREE.SpotLight(0xCFDCEA, 11, 10, 0.75, 0.8, 1.2); finLuce.position.set(0.2, 1.4, ZB - 3.0); finLuce.target.position.set(0, 0.4, 0.2); finLuce.castShadow = true; finLuce.shadow.mapSize.set(1024, 1024); finLuce.shadow.bias = -0.001; finLuce.shadow.normalBias = 0.02; sc.add(finLuce, finLuce.target);
  const glow = new THREE.PointLight(0x8AC8FF, 1.1, 2.4, 1.6); glow.position.set(-0.35, 0.65, ZB + 0.7); sc.add(glow);
  const pol = polvere(120, [-1.8, 0.2, -1.4], [1.8, 1.8, 1.2], { dim: 0.012, opacita: 0.35, vel: 0.02 }); sc.add(pol);
  function update(t, { luce: lk = 1, monitor: mk = 1 } = {}) {
    hemi.intensity = 0.42 * lk; finLuce.intensity = 11 * lk; glow.intensity = 0.9 * mk;
    for (const s of schermi) { s.sch.visible = mk > 0; if (s.gioco) s.tx.ridisegna('g' + Math.floor(t * 12), (c, w, h) => schermoGioco(c, w, h, t)); else s.tx.ridisegna('s' + s.seme + Math.floor(t * 2), (c, w, h) => { c.fillStyle = '#10202A'; c.fillRect(0, 0, w, h); c.fillStyle = '#7AD8FF'; c.font = '12px monospace'; c.textBaseline = 'top'; for (let i = 0; i < 12; i++) { const k = Math.floor(t * 2) + i + s.seme * 5, L = 6 + Math.floor(rg(k * 3.1) * 22); c.fillStyle = rg(k * 1.3) > 0.7 ? '#FFD23F' : '#7AD8FF'; c.fillText('·'.repeat(Math.floor(rg(k) * 3)) + 'abcdefghij(){};=<>_'.slice(0, 1) + '#'.repeat(Math.floor(L / 3)) + ' '.repeat(2) + '='.repeat(Math.floor(L / 4)), 8, 8 + i * 14); } }); }
    pol.aggiorna(t);
  }
  const ancore = {
    sedia1: { p: [-1.35, 0.26, ZB + 0.85], ry: PI }, sedia2: { p: [-0.35, 0.26, ZB + 0.85], ry: PI }, sedia3: { p: [0.65, 0.26, ZB + 0.85], ry: PI },
    sedia1_fronte: { p: [-1.35, 0.26, ZB + 0.85], ry: 0 }, sedia2_fronte: { p: [-0.35, 0.26, ZB + 0.85], ry: 0 }, sedia3_fronte: { p: [0.65, 0.26, ZB + 0.85], ry: 0 },
    lavagna: { p: [-1.45, 0, -0.1], ry: PI / 2 }, tavolo: { p: [0.8, 0, 0.1], ry: PI / 2 }, centro: { p: [0, 0, 0.6], ry: 0 }, scaffale: { p: [1.55, 0, 0.5], ry: PI / 2 },
  };
  return { scene: sc, update, ancore, schermi, X0, ZB, ZF };
}

// ================================================================== 5. LORD: la Camera dei Lord (panche di pelle rossa a file, soffitto a cassettoni scuro, moquette, trono dorato e woolsack)
// Pianta (x laterale, z profondità, il fondo è a z −3,4): al centro il corridoio con la passatoia rossa e oro; a destra e a sinistra tre file di panche (a gradini di 0,14),
// i posti sono le ancore sx{fila}_{i} / dx{fila}_{i} (fila 0 = la più vicina al corridoio, i = 0…9 da z −2,1 a +1,86) con i pupazzi che guardano il corridoio;
// la ancora «…_su» è lo stesso posto per chi parla in piedi. In fondo il trono dorato sotto il baldacchino con la tenda rossa; davanti, il woolsack (il cuscino rosso del presidente,
// ancora `woolsack`, seduta a 0,26, guarda verso +z) e il tavolo con la mazza d'oro, le carte e le due cassette rosse.
function vetrata(seme = 1) {
  return carta((c, w, h) => {
    c.fillStyle = '#10121A'; c.fillRect(0, 0, w, h);
    const pal = ['#2A55B0', '#B22E2E', '#DCA62E', '#2E7E5E', '#6E36A2', '#2E80B0'];
    const cw = w / 6, ch = h / 15;
    for (let j = 0; j < 15; j++) for (let i = 0; i < 6; i++) {
      const k = rg(i * 7 + j * 13 + seme * 31), base = pal[Math.floor(k * pal.length)];
      c.fillStyle = base; c.fillRect(i * cw + 3, j * ch + 3, cw - 6, ch - 6);
      const g = c.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch); g.addColorStop(0, 'rgba(255,255,255,0.34)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); c.fillStyle = g; c.fillRect(i * cw + 3, j * ch + 3, cw - 6, ch - 6);
    }
    // una corona e uno scettro stilizzati, in oro, al centro (nessuno stemma vero)
    c.save(); c.translate(w / 2, h * 0.46); c.fillStyle = '#F0C850'; c.strokeStyle = '#10121A'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(-46, 40); c.lineTo(-52, -20); c.lineTo(-26, 4); c.lineTo(0, -40); c.lineTo(26, 4); c.lineTo(52, -20); c.lineTo(46, 40); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#B22E2E'; c.fillRect(-46, 40, 92, 22); c.strokeRect(-46, 40, 92, 22); c.restore();
    const lg = c.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, 'rgba(255,255,255,0.18)'); lg.addColorStop(1, 'rgba(0,0,0,0.25)'); c.fillStyle = lg; c.fillRect(0, 0, w, h);
  }, 256, 640);
}
function arcoShape(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); return s; }
function geoArco(w, h) { const g = new THREE.ShapeGeometry(arcoShape(w, h), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, p.getY(i) / h); return g; }
function lampadario(r = 0.26) {
  const g = new THREE.Group(), oro = MT.ottone('#D6AE4C');
  const anello = new THREE.Mesh(new THREE.TorusGeometry(r, 0.013, 10, 40), oro); anello.rotation.x = PI / 2; g.add(anello);
  const anello2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, 0.01, 10, 32), oro); anello2.rotation.x = PI / 2; anello2.position.y = 0.05; g.add(anello2);
  const catena = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 6), oro); catena.position.y = 0.3; g.add(catena);
  const fiamme = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cand = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 8), pbr('#F2EAD8', { rough: 0.6 })); cand.position.set(x, 0.045, z); g.add(cand);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), luce('#FFD9A0', 3.4)); f.scale.set(0.8, 1.5, 0.8); f.position.set(x, 0.1, z); g.add(f); fiamme.push(f);
    const coppa = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.01, 0.014, 8), oro); coppa.position.set(x, 0.008, z); g.add(coppa);
    const braccio = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, r, 5), oro); braccio.position.set(x / 2, 0.025, z / 2); braccio.rotation.z = PI / 2; braccio.rotation.y = -a; g.add(braccio); }
  const goccia = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), oro); goccia.position.y = -0.03; goccia.scale.y = 1.4; g.add(goccia);
  g.userData.fiamme = fiamme; return g;
}
export async function setLord() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050304);
  const X0 = 2.8, ZB = -3.4, ZF = 2.8, HC = 2.6, LB = 4.6, ZBC = -0.15;
  const quercia = pbr('#FFFFFF', { tex: T.mobile('#3C2616'), scala: 1.1, mondo: true, bump: 0.4, rough: 0.6 });
  const querciaC = pbr('#FFFFFF', { tex: T.mobile('#2A180C'), scala: 1.4, mondo: true, bump: 0.4, rough: 0.6 });
  const intonaco = pbr('#FFFFFF', { tex: T.intonaco('#BDAE8E'), scala: 1.2, mondo: true, rough: 0.95 });
  const pelle = MT.pelle('#8E1E26', 5), velluto = MT.velluto('#7C1620'), oro = pbr('#C9A24E', { rough: 0.42, metal: 0.35, env: 0.45 });
  const moquette = pbr('#FFFFFF', { tex: T.lana('#5C1218'), scala: 2.4, mondo: true, rough: 1 });
  // pavimento e passatoia
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, moquette, { y: -0.05, z: (ZB + ZF) / 2 + 0.05, ombra: false }));
  { const tp = passatoia('#7A1822', '#D6AE4C', '#3A0A10').clone(); tp.repeat.set(1, 3); tp.needsUpdate = true; const pas = new THREE.Mesh(new THREE.PlaneGeometry(1.5, ZF - ZB - 0.4), pbr('#FFFFFF', { map: tp, rough: 0.95 })); pas.rotation.x = -PI / 2; pas.position.set(0, 0.006, (ZB + ZF) / 2 + 0.1); pas.receiveShadow = true; sc.add(pas); }
  // soffitto a cassettoni: travi scure con le borchie d'oro
  sc.add(box(2 * X0 + 0.2, 0.1, ZF - ZB + 0.3, pbr('#1C120C', { rough: 0.8 }), { y: HC + 0.05, z: (ZB + ZF) / 2 + 0.05 }));
  const trave = pbr('#2E1C10', { rough: 0.6 });
  for (let k = 0; k < 7; k++) { const z = ZB + 0.3 + k * 0.95; sc.add(box(2 * X0, 0.12, 0.1, trave, { y: HC - 0.06, z })); for (const x of [-X0 + 0.5, -1.5, 0, 1.5, X0 - 0.5]) { const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), oro); bo.position.set(x, HC - 0.125, z); sc.add(bo); } }
  for (const x of [-X0 + 0.45, -1.4, 1.4, X0 - 0.45, 0]) sc.add(box(0.1, 0.1, ZF - ZB, trave, { x, y: HC - 0.05, z: (ZB + ZF) / 2 }));
  // pareti: pannelli di quercia in basso (fino a 1,15), intonaco chiaro sopra, cornice d'oro
  const muro = (x, w, d, ry = 0) => { const gm = new THREE.Group(); gm.position.set(x[0], 0, x[1]); gm.rotation.y = ry; sc.add(gm);
    gm.add(box(w, 1.15, 0.1, quercia, { y: 0.575, z: -0.05 })); gm.add(box(w, HC - 1.15, 0.1, intonaco, { y: 1.15 + (HC - 1.15) / 2, z: -0.05 }));
    gm.add(box(w, 0.045, 0.05, oro, { y: 1.15, z: 0.0, ombra: false })); gm.add(box(w, 0.05, 0.06, oro, { y: HC - 0.03, z: -0.01, ombra: false }));
    const nn = Math.floor(w / 0.8); for (let k = 0; k <= nn; k++) gm.add(box(0.02, 1.1, 0.012, querciaC, { x: -(nn * 0.8) / 2 + k * 0.8, y: 0.575, z: 0.004, ombra: false })); return gm; };
  muro([0, ZB], 2 * X0 + 0.2, 0.1, 0);
  muro([-X0, (ZB + ZF) / 2], ZF - ZB, 0.1, PI / 2); muro([X0, (ZB + ZF) / 2], ZF - ZB, 0.1, -PI / 2);
  // le vetrate a piombo nelle pareti laterali (4 per lato), cornice di pietra ad arco
  const vetri = [];
  for (const s of [-1, 1]) for (const [i, z] of [-2.3, -0.9, 0.5, 1.9].entries()) {
    const gv = new THREE.Group(); gv.position.set(s * (X0 - 0.002), 1.2, z); gv.rotation.y = -s * PI / 2; sc.add(gv);
    const cornice = new THREE.Mesh(new THREE.ExtrudeGeometry(arcoShape(0.56, 1.1), { depth: 0.05, bevelEnabled: false, curveSegments: 20 }), pbr('#CFC2A4', { rough: 0.85 })); cornice.position.set(0, -0.04, 0); cornice.castShadow = true; cornice.receiveShadow = true; gv.add(cornice);
    const mat = new THREE.MeshBasicMaterial({ map: vetrata(i + (s > 0 ? 7 : 0)), toneMapped: true }); mat.color.setScalar(0.85);
    const lastra = new THREE.Mesh(geoArco(0.44, 0.98), mat); lastra.position.set(0, 0.0, 0.052); gv.add(lastra); vetri.push(mat);
    gv.add(box(0.64, 0.035, 0.1, pbr('#CFC2A4', { rough: 0.85 }), { y: -0.05, z: 0.03 }));
  }
  // il fondo: la tenda di velluto, il baldacchino d'oro, il trono dorato sul gradino rosso
  const oroT = pbr('#9C7C34', { rough: 0.55, metal: 0.2, env: 0.25 });
  const trono = new THREE.Group(); trono.position.set(0, 0, ZB + 0.12); sc.add(trono);
  { const tenda = tendaPiegata(1.5, 2.0, '#7C1620', 2.2); tenda.position.set(0, 1.1, 0.02); trono.add(tenda);
    trono.add(box(1.5, 0.05, 0.9, moquette, { y: 0.025, z: 0.45 })); trono.add(box(1.0, 0.1, 0.62, moquette, { y: 0.1, z: 0.45 }));
    // il trono: seduta, schienale con l'intarsio rosso, braccioli, piedi
    trono.add(box(0.5, 0.2, 0.42, oroT, { y: 0.28, z: 0.4 })); trono.add(box(0.44, 0.06, 0.36, velluto, { y: 0.41, z: 0.42 }));
    trono.add(box(0.56, 1.1, 0.07, oroT, { y: 0.9, z: 0.2 })); trono.add(box(0.44, 0.9, 0.02, velluto, { y: 0.88, z: 0.24 }));
    for (const sx of [-0.26, 0.26]) { trono.add(box(0.05, 0.28, 0.4, oroT, { x: sx, y: 0.5, z: 0.4 })); trono.add(box(0.05, 0.05, 0.1, oroT, { x: sx, y: 0.65, z: 0.55 })); }
    { const cima = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), oroT); cima.position.set(0, 1.55, 0.2); cima.rotation.y = PI / 4; trono.add(cima); }
    // il baldacchino: cornice dorata con le frange e le nappe rosse
    trono.add(box(1.5, 0.14, 0.92, oroT, { y: 1.95, z: 0.46 })); trono.add(box(1.38, 0.05, 0.84, velluto, { y: 1.86, z: 0.46 }));
    for (let k = 0; k < 11; k++) { const fr = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), oroT); fr.rotation.x = PI; fr.rotation.y = PI / 4; fr.position.set(-0.7 + k * 0.14, 1.8, 0.9); trono.add(fr); }
    for (const sx of [-0.68, 0.68]) { trono.add(box(0.07, 1.9, 0.07, oroT, { x: sx, y: 0.95, z: 0.86 })); const ca = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14), velluto); ca.position.set(sx, 1.82, 0.86); trono.add(ca); } }
  // woolsack: il grande cuscino rosso del presidente, davanti al trono
  const wool = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.52, 10, 20), pelle); wool.rotation.z = PI / 2; wool.scale.set(1, 1, 1.7); wool.position.set(0, 0.15, ZB + 1.45); wool.castShadow = true; wool.receiveShadow = true; sc.add(wool);
  sc.add(box(0.5, 0.02, 0.6, moquette, { y: 0.01, z: ZB + 1.45, ombra: false }));
  // il tavolo con la mazza d'oro, le carte e le cassette rosse
  const tav = new THREE.Group(); tav.position.set(0, 0, ZB + 2.55); sc.add(tav);
  { tav.add(box(0.7, 0.04, 1.15, MT.legno('#3C2616', 1.4), { y: 0.4 })); tav.add(box(0.62, 0.012, 1.07, pelle, { y: 0.426 })); tav.add(box(0.7, 0.01, 0.02, oro, { y: 0.427, z: 0.575, ombra: false })); tav.add(box(0.7, 0.01, 0.02, oro, { y: 0.427, z: -0.575, ombra: false }));
    for (const [dx, dz] of [[-0.3, -0.52], [0.3, -0.52], [-0.3, 0.52], [0.3, 0.52]]) tav.add(box(0.045, 0.4, 0.045, MT.legno('#2A180C', 1.2), { x: dx, y: 0.2, z: dz }));
    const mazza = tornio([[0, 0], [0.008, 0], [0.008, 0.46], [0.016, 0.47], [0.016, 0.5], [0.032, 0.53], [0.042, 0.58], [0.036, 0.64], [0.02, 0.67], [0, 0.68]], '#D6AE4C', { spessore: 0, materiale: oro }); mazza.rotation.z = PI / 2; mazza.rotation.y = PI / 2 + 0.06; mazza.position.set(-0.17, 0.442, 0.34); tav.add(mazza);
    for (const [dx, dz, ry] of [[-0.22, -0.35, 0.3], [0.18, -0.1, -0.25]]) { const cs = new THREE.Group(); cs.position.set(dx, 0.432, dz); cs.rotation.y = ry; tav.add(cs); cs.add(box(0.16, 0.085, 0.11, pbr('#A8202A', { rough: 0.45, env: 0.3 }), { y: 0.0425 })); cs.add(box(0.168, 0.006, 0.118, oro, { y: 0.086, ombra: false })); cs.add(box(0.03, 0.02, 0.006, oro, { y: 0.06, z: 0.058, ombra: false })); }
    for (const [dx, dz, ry] of [[0.2, 0.35, 0.2], [0.1, 0.38, -0.12], [-0.05, 0.1, 0.5]]) { const fg = box(0.15, 0.004, 0.21, pbr('#CFC6B0', { tex: T.carta('#CFC6B0'), scala: 4 }), { x: dx, y: 0.436 + dx * 0.01, z: dz, ombra: false }); fg.rotation.y = ry; tav.add(fg); } }
  // le panche: tre file per lato, a gradini
  const panche = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const xin = 1.0 + 0.58 * k, fl = 0.14 * k, gp = new THREE.Group(); sc.add(gp);
    if (k > 0) gp.add(box(X0 - xin, fl, LB + 0.4, moquette, { x: s * (xin + X0) / 2, y: fl / 2, z: ZBC }));
    gp.add(box(0.42, 0.185, LB, querciaC, { x: s * (xin + 0.21), y: fl + 0.0925, z: ZBC }));
    gp.add(box(0.46, 0.075, LB, pelle, { x: s * (xin + 0.2), y: fl + 0.2225, z: ZBC }));
    gp.add(box(0.07, 0.34, LB, pelle, { x: s * (xin + 0.455), y: fl + 0.43, z: ZBC })); gp.add(box(0.075, 0.014, LB, oro, { x: s * (xin + 0.455), y: fl + 0.6, z: ZBC, ombra: false }));
    for (const ez of [ZBC - LB / 2, ZBC + LB / 2]) { gp.add(box(0.5, 0.5, 0.06, querciaC, { x: s * (xin + 0.24), y: fl + 0.25, z: ez })); gp.add(box(0.46, 0.012, 0.07, oro, { x: s * (xin + 0.24), y: fl + 0.5, z: ez, ombra: false })); }
    panche.push(gp);
  }
  // luci: emisferica calda, tre lampadari, le vetrate (fredde), il faro sul trono e la luce principale dall'alto sul corridoio
  const hemi = new THREE.HemisphereLight(0xFFE2C0, 0x2A1410, 0.42); sc.add(hemi);
  const lamp = [], punti = [];
  for (const z of [-0.9, 0.9, 2.5]) { const l = lampadario(0.3); l.position.set(0, HC - 0.72, z); sc.add(l); lamp.push(l); const pl = new THREE.PointLight(0xFFC890, 1.9, 8, 1.4); pl.position.set(0, HC - 0.75, z); sc.add(pl); punti.push(pl); }
  const lv = [-1, 1].map((s) => { const p = new THREE.PointLight(0x7A9AE0, 0.9, 4.2, 1.5); p.position.set(s * (X0 - 0.5), 1.7, -0.4); sc.add(p); return p; });
  const chiave = new THREE.SpotLight(0xFFE8CC, 15, 12, 0.85, 0.9, 1.3); chiave.position.set(0.3, HC - 0.25, 2.4); chiave.target.position.set(0, 0.3, -1.4); chiave.castShadow = true; chiave.shadow.mapSize.set(1024, 1024); chiave.shadow.bias = -0.001; chiave.shadow.normalBias = 0.02; sc.add(chiave, chiave.target);
  const fTrono = new THREE.SpotLight(0xFFD8A0, 2.6, 8, 0.5, 0.9, 1.3); fTrono.position.set(0, HC - 0.3, ZB + 2.6); fTrono.target.position.set(0, 0.9, ZB + 0.5); sc.add(fTrono, fTrono.target);
  const pol = polvere(160, [-X0 + 0.3, 0.2, ZB + 0.5], [X0 - 0.3, HC - 0.2, ZF - 0.5], { dim: 0.012, opacita: 0.38, vel: 0.02 }); sc.add(pol);
  const sh1 = raggio(V(-X0 + 0.08, 2.15, -0.9), V(-1.2, 0.1, 0.3), 0.5, { colore: '#8AA8E8', opacita: 0.075 }), sh2 = raggio(V(X0 - 0.08, 2.15, 0.5), V(1.2, 0.1, -0.7), 0.5, { colore: '#E8B878', opacita: 0.07 }); sc.add(sh1, sh2);
  function update(t, { luce: lk = 1, polvere: pk = 1, raggi = 1 } = {}) {
    hemi.intensity = 0.42 * lk; chiave.intensity = 15 * lk; fTrono.intensity = 2.6 * lk;
    punti.forEach((p, i) => { p.intensity = 1.9 * lk * (1 + 0.025 * Math.sin(t * 7.3 + i * 2.1) + 0.015 * Math.sin(t * 13.1 + i)); });
    for (const l of lamp) l.userData.fiamme.forEach((f, i) => f.material.color.setScalar((3.4 * lk) * (1 + 0.08 * Math.sin(t * 9 + i * 1.7))));
    lv.forEach((p) => { p.intensity = 0.9 * lk; }); pol.visible = pk > 0; sh1.userData.mat.opacity = 0.075 * raggi; sh2.userData.mat.opacity = 0.07 * raggi;
    pol.aggiorna(t);
  }
  // le ancore: posti a sedere e in piedi
  const ancore = { centro: { p: [0, 0, 0.6], ry: 0 }, woolsack: { p: [0, 0.26, ZB + 1.45], ry: 0 }, trono: { p: [0, 0.34, ZB + 0.55], ry: 0 }, tavolo: { p: [0, 0, ZB + 2.55], ry: 0 }, tavolo_davanti: { p: [0, 0, ZB + 3.4], ry: PI }, corridoio_in_fondo: { p: [0, 0, ZB + 3.8], ry: PI }, corridoio_vicino: { p: [0, 0, 1.6], ry: PI } };
  for (const [nome, s] of [['sx', -1], ['dx', 1]]) for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) {
    const x = s * (1.0 + 0.58 * k + 0.2), fl = 0.14 * k, z = -2.1 + i * 0.44, ry = -s * PI / 2;
    ancore[`${nome}${k}_${i}`] = { p: [x, fl + 0.26, z], ry }; ancore[`${nome}${k}_${i}_su`] = { p: [x, fl, z], ry };
  }
  return { scene: sc, update, ancore, vetri, X0, ZB, ZF, HC };
}

// ================================================================== altri oggetti del banco (gruppo A): cartella, scatolone di chi è stato licenziato, piedistallo, bottone rosso, leggio
// cartella di cartone con l'etichetta (g.larg, g.lung); sta sul tavolo (base a y = 0); un timbro premuto sopra lascia l'impronta a y ≈ 0,0105
export function cartella(testo = 'CAUSA', { colore = '#C8A464', larg = 0.22, lung = 0.3 } = {}) {
  const g = new THREE.Group(), cart = pbr(colore, { tex: T.carta(colore), scala: 4, bump: 0.15, rough: 0.8 });
  g.add(box(larg, 0.004, lung, cart, { y: 0.002 }));
  for (let i = 0; i < 3; i++) { const f = box(larg * 0.92, 0.0015, lung * 0.94, pbr('#E8E2D2', { tex: T.carta('#E8E2D2'), scala: 4 }), { y: 0.0045 + i * 0.0016, ombra: false }); f.rotation.y = (rg(i * 4.7) - 0.5) * 0.06; g.add(f); }
  g.add(box(larg, 0.004, lung, cart, { y: 0.0085 }));
  g.add(box(larg * 0.34, 0.004, 0.028, cart, { x: larg * 0.22, y: 0.0085, z: -lung / 2 - 0.012 }));
  const et = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.7, 0.07), pbr('#FFFFFF', { map: carta((c, w, h) => { c.fillStyle = '#F2EEE2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#B01818'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); scrittaIn(c, testo, w / 2, h / 2 + 2, w * 0.84, h * 0.7, { colore: '#B01818', maxDim: h * 0.8 }); }, 400, 128), rough: 0.9 }));
  et.rotation.x = -PI / 2; et.position.set(0, 0.0112, 0.03); et.receiveShadow = true; g.add(et);
  g.larg = larg; g.lung = lung; return g;
}
// lo scatolone di chi se ne va: cartone aperto con una tazza, una pianta e una cornice che sporgono
export function scatoloneLicenziato() {
  const g = new THREE.Group(), cart = pbr('#B48B5A', { tex: T.carta('#B48B5A'), scala: 4, bump: 0.2, rough: 0.9 });
  const w = 0.3, d = 0.22, h = 0.17, s = 0.006;
  g.add(box(w, s, d, cart, { y: s / 2 })); g.add(box(w, h, s, cart, { y: h / 2, z: d / 2 })); g.add(box(w, h, s, cart, { y: h / 2, z: -d / 2 }));
  g.add(box(s, h, d, cart, { x: w / 2, y: h / 2 })); g.add(box(s, h, d, cart, { x: -w / 2, y: h / 2 }));
  const lembo = (x, z, rx, rz, fw, fd) => { const pv = new THREE.Group(); pv.position.set(x, h, z); pv.rotation.set(rx, 0, rz); g.add(pv); pv.add(box(fw, s, fd, cart, { x: rx === 0 ? Math.sign(x) * fw / 2 : 0, z: rx === 0 ? 0 : Math.sign(z) * fd / 2 })); };
  lembo(0, d / 2, -0.75, 0, w, 0.11); lembo(0, -d / 2, 0.75, 0, w, 0.11); lembo(w / 2, 0, 0, 0.75, 0.1, d); lembo(-w / 2, 0, 0, -0.75, 0.1, d);
  const tz = tornio([[0, 0], [0.03, 0], [0.032, 0.04], [0.031, 0.08], [0.0, 0.08]], '#E8E2D4', { spessore: 0.002 }); tz.position.set(-0.07, 0.1, 0.02); g.add(tz);
  { const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.05, 16), pbr('#B0603C', { rough: 0.8 })); vaso.position.set(0.07, 0.115, 0.03); vaso.castShadow = true; g.add(vaso);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), pbr(i % 2 ? '#3E8A44' : '#2E7A3A', { rough: 0.7 })); f.scale.set(0.5, 1.2, 0.18); f.position.set(0.07 + Math.cos(a) * 0.028, 0.185 + (i % 3) * 0.012, 0.03 + Math.sin(a) * 0.028); f.rotation.set(0.3 * Math.sin(a), a, 0.5 * Math.cos(a)); f.castShadow = true; g.add(f); } }
  { const fo = new THREE.Group(); fo.position.set(0.0, 0.11, -0.07); fo.rotation.x = -0.18; g.add(fo); fo.add(box(0.1, 0.12, 0.008, pbr('#5A3A20', { rough: 0.5 }))); fo.add(box(0.08, 0.1, 0.002, pbr('#9AB4C8', { rough: 0.6 }), { z: 0.005, ombra: false }));
    const sag = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), pbr('#2A2A30', { rough: 0.8 })); sag.position.set(0, 0.012, 0.0065); fo.add(sag); const cor = box(0.036, 0.034, 0.002, pbr('#2A2A30', { rough: 0.8 }), { y: -0.022, z: 0.0065, ombra: false }); fo.add(cor); }
  g.larg = w; g.alto = h; return g;
}
// un piedistallo nero lucido con anello d'oro, per un solo oggetto in luce forte (sta a y = 0; la cima è a 0,5)
export function piedistallo() {
  const g = new THREE.Group(), nero = pbr('#0B0B0F', { rough: 0.22, metal: 0.05, env: 0.5 }), oro = MT.ottone('#D6AE4C');
  const lat = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.27, 0], [0.27, 0.03], [0.22, 0.055], [0.22, 0.43], [0.255, 0.45], [0.255, 0.49], [0.001, 0.49]].map(([r, y]) => new THREE.Vector2(r, y)), 56), nero); lat.castShadow = true; lat.receiveShadow = true; g.add(lat);
  for (const [r, y] of [[0.272, 0.015], [0.2225, 0.44], [0.2575, 0.47]]) { const an = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 56), oro); an.rotation.x = PI / 2; an.position.y = y; g.add(an); }
  g.cima = 0.49; return g;
}
// il bottone rosso (con la cupola lucida): g.premi(k) 0 = su, 1 = giù; g.luce(k) lo fa brillare
export function bottoneRosso() {
  const g = new THREE.Group(), nero = pbr('#0E0E12', { rough: 0.35, metal: 0.05, env: 0.4 }), cromo = pbr('#B8BCC4', { rough: 0.25, metal: 0.05, env: 0.7 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.035, 36), nero)); g.children[0].position.y = 0.0175; g.children[0].castShadow = true; g.children[0].receiveShadow = true;
  const an = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 10, 40), cromo); an.rotation.x = PI / 2; an.position.y = 0.038; g.add(an);
  const mat = pbr('#C81820', { rough: 0.18, metal: 0.05, env: 0.9 }); const cup = new THREE.Mesh(new THREE.SphereGeometry(0.062, 32, 16, 0, PI * 2, 0, PI / 2), mat); cup.scale.y = 0.6; cup.position.y = 0.04; cup.castShadow = true; g.add(cup);
  g.premi = (k) => { cup.position.y = 0.04 - 0.016 * clamp(k); }; g.luce = (k) => { mat.emissive.setRGB(0.9 * k, 0.04 * k, 0.05 * k); }; g.premi(0); g.luce(0); return g;
}
// un leggio di legno col piano inclinato (per chi parla in pubblico); sta sul tavolo (base a y = 0)
export function leggio() {
  const g = new THREE.Group(), leg = MT.legno('#4A2A18', 1.6), ot = MT.ottone('#C9A24E');
  g.add(box(0.14, 0.2, 0.09, leg, { y: 0.1 })); const piano2 = box(0.17, 0.012, 0.12, leg, { y: 0.215 }); piano2.rotation.x = 0.35; g.add(piano2);
  g.add(box(0.15, 0.012, 0.012, ot, { y: 0.222, z: 0.05, ombra: false }));
  const mic = new THREE.Group(); mic.position.set(0.045, 0.22, 0.0); g.add(mic); mic.add(box(0.004, 0.12, 0.004, pbr('#101014', { rough: 0.4 }), { y: 0.06 })); const te = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), pbr('#18181C', { rough: 0.5 })); te.position.y = 0.13; mic.add(te);
  return g;
}
