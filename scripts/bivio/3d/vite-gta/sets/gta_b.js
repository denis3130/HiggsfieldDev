// gta_b.js: i set del gruppo B di «Il lato oscuro di GTA»: tribunale (condiviso), podio (condiviso), negozio, corte.
// Scala «da pupazzetto» come il film del Guè: un adulto è alto ~1,0 m (spalle a 0,66–0,70), sedute a 0,26, tavoli a 0,42, porte 1,3.
// Ogni set: async function setX() → { scene, update(t, opzioni), ancore: { nome: { p: [x, y, z], ry } }, ... }; update è una funzione pura di t e delle opzioni.
// Le ancore con p[1] = quota della seduta si usano con su(nome, 'set', 'ancora', { seduto: true }); quelle in piedi hanno p[1] = quota del pavimento.
import * as THREE from 'three';
import * as M from '../lib/motion.js';
import { pbr, T, polvere, raggio, alone, dipinto, tappetoOrientale } from './look.js';
import * as MT from './materiali.js';
import * as D from './disegni.js';
import { V, PI, rg, sm, tela, carta, telaViva, luce, fondale, piano, cielo, box, m3, quadro, particelle, fumo, folla, postiFolla, neon } from './aiuti.js';
const { clamp, lerp } = M;

// ------------------------------------------------------------------ pezzi comuni
function luci(sc, { hemi = [0xFFF0E0, 0x3A2A20, 0.6], sole = null, ombra = 2048, box: b = 5 } = {}) {
  const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]); sc.add(h);
  let s = null;
  if (sole) {
    s = new THREE.DirectionalLight(sole.colore ?? 0xFFE8D0, sole.k ?? 2.4); s.position.set(...sole.da); s.target.position.set(...(sole.a || [0, 0, 0])); sc.add(s.target);
    s.castShadow = true; s.shadow.mapSize.set(ombra, ombra); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02;
    Object.assign(s.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.5, far: 60 }); sc.add(s);
  }
  return { hemi: h, sole: s };
}
function punto(sc, col, k, dist, pos, ombra = false) { const p = new THREE.PointLight(col, k, dist, 1.6); p.position.set(...pos); if (ombra) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; } sc.add(p); return p; }
function faro(sc, col, k, dist, ang, pos, mira, { ombra = true, pen = 0.6 } = {}) {
  const l = new THREE.SpotLight(col, k, dist, ang, pen, 1.2); l.position.set(...pos); l.target.position.set(...mira);
  if (ombra) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.02; }
  sc.add(l, l.target); return l;
}
// i materiali che cambiano tinta con lo stile del tribunale (usa = legno chiaro caldo, uk = legno scuro)
function registro() {
  const a = [];
  return { add(m, usa, uk) { a.push([m, new THREE.Color(usa), new THREE.Color(uk)]); return m; },
    applica(stile) { for (const [m, u, k] of a) m.color.copy(stile === 'uk' ? k : u); } };
}
const ombre = (g, c = true, r = true) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = c; o.receiveShadow = r; } }); return g; };
const pos = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// la scatola a posto: box(w, h, d, mat) dal centro (x, y, z)
const bx = (g, w, h, d, mat, x, y, z, { ry = 0, rx = 0, rz = 0, ombra: om = true } = {}) => { const m = box(w, h, d, mat, { ombra: om }); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
const cil = (g, r0, r1, h, mat, x, y, z, { seg = 16, rx = 0, rz = 0, ry = 0 } = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };

// una bandiera che sventola (funzione pura del tempo): stoffa a righe + riquadro blu con puntini, generica (nessuno stemma vero)
function texBandiera(tipo = 'a') {
  return carta((c, w, h) => {
    if (tipo === 'a') {
      for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#F4F0E6' : '#B0242F'; c.fillRect(0, i * h / 13, w, h / 13 + 1); }
      c.fillStyle = '#2E3A74'; c.fillRect(0, 0, w * 0.42, h * 7 / 13); c.fillStyle = '#F4F0E6';
      for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(w * 0.42 * (0.09 + 0.165 * k + (r % 2) * 0.08), h * 7 / 13 * (0.12 + 0.19 * r), 4.5, 0, 7); c.fill(); }
    } else if (tipo === 'b') {                                      // la bandiera dello stato: blu con un disco chiaro e una fascia dorata
      c.fillStyle = '#1F3F7A'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8D9A0'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.27, 0, 7); c.fill();
      c.fillStyle = '#1F3F7A'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.2, 0, 7); c.fill(); c.fillStyle = '#E8D9A0'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.1, 0, 7); c.fill();
      c.strokeStyle = '#E8D9A0'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
    } else if (tipo === 'c') {                                       // generica: azzurro-petrolio con una banda diagonale dorata
      c.fillStyle = '#17606E'; c.fillRect(0, 0, w, h); c.fillStyle = '#E2B84A'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.3, h); c.lineTo(w, h * 0.22); c.lineTo(w, 0); c.lineTo(w * 0.7, 0); c.lineTo(0, h * 0.78); c.closePath(); c.fill();
    } else if (tipo === 'd') {                                       // generica: bordeaux con un rombo chiaro
      c.fillStyle = '#6E1830'; c.fillRect(0, 0, w, h); c.fillStyle = '#EFE8D6'; c.beginPath(); c.moveTo(w / 2, h * 0.16); c.lineTo(w * 0.7, h / 2); c.lineTo(w / 2, h * 0.84); c.lineTo(w * 0.3, h / 2); c.closePath(); c.fill();
      c.strokeStyle = '#EFE8D6'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    }
  }, 380, 200);
}
export function bandiera(tipo = 'a', { w = 0.62, h = 0.36, alt = 1.9, pennone = '#C9A24E', lato = 1 } = {}) {
  const g = new THREE.Group(), ot = MT.ottone(pennone);
  cil(g, 0.011, 0.013, alt, ot, 0, alt / 2, 0, { seg: 10 });
  const pal = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), ot); pal.position.y = alt + 0.012; pal.castShadow = true; g.add(pal);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 20), MT.ferro('#2A2A2E', 0)); base.position.y = 0.025; base.castShadow = true; g.add(base);
  const geo = new THREE.PlaneGeometry(w, h, 18, 8), P0 = geo.attributes.position.array.slice();
  const tela2 = new THREE.Mesh(geo, pbr('#FFFFFF', { map: texBandiera(tipo), rough: 0.9, lato: THREE.DoubleSide })); tela2.castShadow = true; tela2.receiveShadow = true;
  tela2.position.set(lato * w / 2 + lato * 0.012, alt - h / 2 - 0.03, 0); g.add(tela2);
  g.sventola = (t, k = 1) => {
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const u = (P0[i] + w / 2) / w; const uu = lato > 0 ? u : 1 - u;
      p[i + 2] = k * 0.035 * uu * Math.sin(uu * 7.5 - t * 3.1 + P0[i + 1] * 5) + k * 0.012 * uu * Math.sin(uu * 13 - t * 4.3);
      p[i + 1] = P0[i + 1] - k * 0.018 * uu * uu * (1 + 0.4 * Math.sin(uu * 5 - t * 2.4)); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  g.sventola(0); return g;
}
// il microfono da tavolo a collo d'oca
function microfono(h = 0.18, nero = '#17171B') {
  const g = new THREE.Group(), m = MT.ferro(nero, 0), c = MT.ottone('#8A8A90');
  cil(g, 0.03, 0.034, 0.012, m, 0, 0.006, 0, { seg: 18 });
  cil(g, 0.005, 0.005, h * 0.8, m, 0, h * 0.4, 0, { seg: 8 });
  const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.04, 6, 12), m); t.position.set(0, h * 0.82, 0.04); t.rotation.x = PI / 2 - 0.3; t.castShadow = true; g.add(t);
  cil(g, 0.012, 0.012, 0.006, c, 0, h * 0.8, 0.0, { seg: 12 }); return g;
}
// la poltroncina girevole imbottita (seduta a 0,26, guarda +z)
function poltroncina(pelle, metallo, { w = 0.31 } = {}) {
  const g = new THREE.Group();
  bx(g, w, 0.055, 0.30, pelle, 0, 0.2325, 0); bx(g, w - 0.02, 0.30, 0.05, pelle, 0, 0.44, -0.145, { rx: -0.07 });
  bx(g, 0.03, 0.2, 0.26, pelle, -w / 2 - 0.005, 0.33, 0, { rz: 0 }); bx(g, 0.03, 0.2, 0.26, pelle, w / 2 + 0.005, 0.33, 0, { rz: 0 });
  cil(g, 0.018, 0.024, 0.13, metallo, 0, 0.12, 0, { seg: 10 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; const f = box(0.14, 0.016, 0.022, metallo); f.position.set(Math.cos(a) * 0.07, 0.025, Math.sin(a) * 0.07); f.rotation.y = -a; g.add(f); }
  return g;
}
// la panca a file (tribunale): seduta a 0,26, schienale dietro (a -z), spalle di legno ai lati
function panca3(w, legno, { alta = 0.62, ruota = 0 } = {}) {
  const g = new THREE.Group();
  bx(g, w, 0.04, 0.30, legno, 0, 0.24, 0); bx(g, w, 0.06, 0.035, legno, 0, alta - 0.03, -0.165); bx(g, w, 0.26, 0.03, legno, 0, 0.42, -0.17);
  for (const s of [-1, 1]) { bx(g, 0.045, alta, 0.34, legno, s * (w / 2 + 0.0225), alta / 2, -0.01); bx(g, 0.06, 0.04, 0.38, legno, s * (w / 2 + 0.0225), alta + 0.015, -0.01); }
  bx(g, w, 0.18, 0.03, legno, 0, 0.09, 0.12);
  g.rotation.y = ruota; return g;
}
// il pannello di legno a rilievo per i muri (lunghezza lung, altezza alt), guarda +z; mat per la base, matR per i riquadri
function rivestimento(lung, alt, mat, matR, { n = null, bordo = 0.05 } = {}) {
  const g = new THREE.Group(); n = n || Math.max(1, Math.round(lung / 0.72));
  bx(g, lung, alt, 0.05, mat, 0, alt / 2, 0.0);
  const pw = lung / n;
  for (let i = 0; i < n; i++) { const x = -lung / 2 + pw * (i + 0.5); bx(g, pw - 2 * bordo, alt - 0.3, 0.018, matR, x, alt * 0.5 - 0.02, 0.033); bx(g, pw - 2 * bordo - 0.07, alt - 0.37, 0.012, mat, x, alt * 0.5 - 0.02, 0.043); }
  bx(g, lung, 0.07, 0.08, matR, 0, alt + 0.035, 0.02); bx(g, lung, 0.09, 0.06, matR, 0, 0.045, 0.02);
  return g;
}
// la lampada a sospensione: catena, calotta di ottone, globo caldo e alone
function pendente(x, y, z, ot, colore = '#FFE2B0') {
  const g = new THREE.Group(); g.position.set(x, y, z);
  cil(g, 0.004, 0.004, 0.5, ot, 0, 0.35, 0, { seg: 6 });
  const cal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 24, 1, true), ot); cal.material = ot; cal.position.y = 0.07; cal.castShadow = false; g.add(cal);
  const gl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), luce(colore, 3.0)); gl.position.y = 0.0; g.add(gl);
  const al = alone(colore, 0.7, 0.28); al.position.y = 0.0; g.add(al);
  return g;
}
// la lampada verde da scrivania (paralume dal modello, base e asta di ottone col codice)
async function lampadaVerde(k = 1) {
  const g = new THREE.Group(), ot = MT.ottone('#B8913E');
  g.add(await m3('lampada_banchiere', { spessore: 0.003 }));
  const base = box(0.18, 0.024, 0.12, ot); base.position.set(0, 0.012, 0); g.add(base);
  const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 12), ot); asta.position.set(0, 0.13, -0.03); asta.castShadow = true; g.add(asta);
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), ot); br.rotation.x = PI / 2; br.position.set(0, 0.25, -0.005); g.add(br);
  g.scale.setScalar(k); return g;
}
const cielo2 = (colori, nuvole = 14, seme = 3) => tela(1024, 512, (c, w, h) => cielo(c, w, h, colori, { nuvole, colNuv: 'rgba(255,255,255,0.35)', seme }));

// ================================================================== 1. IL TRIBUNALE (condiviso)
// americano in legno caldo chiaro (stile 'usa') o inglese in legno scuro (stile 'uk'); sul fondo il banco del giudice sulla pedana,
// la giuria a sinistra, il banco dei testimoni a destra, i tavoli delle parti, il leggio, la balaustra, le panche del pubblico.
// Interno: x −4,1…4,1 · z −4,9…4,5 · altezza 2,8 (la parete di fronte con le porte si può togliere con update(t, { fronte: false })).
// update(t, { stile: 'usa' | 'uk', martello: 0–1, luce: 1, corte9: false, fronte: true, flash: 0–1 })
//   martello: il giudice batte il martelletto (due colpi, il primo a k = 0,5 e il secondo a k = 0,66; fuori da 0..1 il martello è fermo sul banco)
//   corte9: la Corte Suprema: nove poltrone di pelle in fila su una pedana, il sipario rosso e le colonne (ancore corte0…corte8)
export async function setTribunale() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0A0807);
  const reg = registro();
  // --- i materiali
  const legnoC = (scala, usa = '#FFFFFF', uk = '#5C4636', base = '#B98650') => reg.add(pbr('#FFFFFF', { tex: T.mobile(base), scala, bump: 0.38, rough: 0.5, env: 0.3 }), usa, uk);
  const legnoR = (scala, usa = '#F6E2C4', uk = '#7A5A44', base = '#C99A62') => reg.add(pbr('#FFFFFF', { tex: T.mobile(base), scala, bump: 0.3, rough: 0.46, env: 0.35 }), usa, uk);
  const mLegno = legnoC(1.8), mRil = legnoR(1.8), mLegnoS = legnoC(2.2, '#9A7A5A', '#3E2E24');
  const pavimento = reg.add(pbr('#FFFFFF', { tex: T.legno('#9A6E44', { assi: 9 }), scala: 0.5, mondo: true, rough: 0.38, env: 0.55, bump: 0.55 }), '#FFFFFF', '#5A4636');
  const intonaco = reg.add(MT.intonaco('#F0E6D0', 0.6, true), '#FFFFFF', '#B8B8A0');
  const pelle = reg.add(MT.pelle('#7A2A22', 4), '#FFFFFF', '#6A8A6A');
  const pelleS = MT.pelle('#241A18', 4), ottone = MT.ottone('#C9A24E'), ottoneM = pbr('#B8913E', { rough: 0.5, metal: 0.35, env: 0.35 }), ferro = MT.ferro('#26282C', 0), vernice = pbr('#2A2420', { rough: 0.45 });
  const soffitto = reg.add(pbr('#FFFFFF', { tex: T.intonaco('#EDE4D2'), scala: 0.6, mondo: true, bump: 0.2 }), '#FFFFFF', '#B0A890');
  const tappetoTx = carta((c, w, h) => { c.fillStyle = '#5E1A22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#C9A24E'; c.lineWidth = 10; c.strokeRect(22, 22, w - 44, h - 44); c.lineWidth = 4; c.strokeRect(46, 46, w - 92, h - 92);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 1400; i++) c.fillRect(rg(i) * w, rg(i + 9) * h, 2, 2); c.fillStyle = 'rgba(255,200,170,0.05)'; for (let i = 0; i < 1400; i++) c.fillRect(rg(i + 3) * w, rg(i + 5) * h, 2, 2); }, 512, 384);
  const tappeto = pbr('#FFFFFF', { map: tappetoTx, rough: 0.95 });
  const tappetoUKTx = carta((c, w, h) => { c.fillStyle = '#16402C'; c.fillRect(0, 0, w, h); c.strokeStyle = '#C9A24E'; c.lineWidth = 10; c.strokeRect(22, 22, w - 44, h - 44); c.lineWidth = 4; c.strokeRect(46, 46, w - 92, h - 92);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 1400; i++) c.fillRect(rg(i) * w, rg(i + 9) * h, 2, 2); }, 512, 384);
  const tappetoUK = pbr('#FFFFFF', { map: tappetoUKTx, rough: 0.95 });
  const ancore = {};

  // --- il guscio: pavimento, soffitto con travi, muri con rivestimento di legno
  const fl = piano(8.5, 9.7, pavimento); fl.position.set(0, 0, -0.2); sc.add(fl);
  const tapp = [];
  for (const m of [tappeto, tappetoUK]) { const tp = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 3.0), m); tp.rotation.x = -PI / 2; tp.position.set(0, 0.004, -1.2); tp.receiveShadow = true; sc.add(tp); tapp.push(tp); }
  { const so = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.1, 9.7), soffitto); so.position.set(0, 2.85, -0.2); sc.add(so);
    for (let i = 0; i < 7; i++) bx(sc, 8.4, 0.16, 0.2, mLegnoS, 0, 2.74, -4.4 + i * 1.5, { ombra: false });
    for (const x of [-4.1, -1.4, 1.4, 4.1]) bx(sc, 0.2, 0.14, 9.6, mLegnoS, x, 2.75, -0.2, { ombra: false }); }
  const muroFondo = box(8.5, 2.8, 0.1, intonaco); muroFondo.position.set(0, 1.4, -5.05); sc.add(muroFondo);
  { const r = rivestimento(8.4, 1.15, mLegno, mRil); r.position.set(0, 0, -4.97); sc.add(r); }
  // sinistra: muro pieno con rivestimento, quadri; destra: muro con tre finestre alte
  const muroS = box(0.1, 2.8, 9.7, intonaco); muroS.position.set(-4.25, 1.4, -0.2); sc.add(muroS);
  { const r = rivestimento(9.4, 1.15, mLegno, mRil); r.rotation.y = PI / 2; r.position.set(-4.17, 0, -0.2); sc.add(r); }
  const finest = [-3.0, -0.4, 2.2], FW = 1.1, FY0 = 1.12, FY1 = 2.38;
  { const spess = 0.1, xm = 4.25, pezzi = [];
    pezzi.push([-5.05, 4.65, 0, FY0], [-5.05, 4.65, FY1, 2.8]);
    let z0 = -5.05; for (const fz of finest) { pezzi.push([z0, fz - FW / 2, FY0, FY1]); z0 = fz + FW / 2; } pezzi.push([z0, 4.65, FY0, FY1]);
    for (const [a, b, y0, y1] of pezzi) { const m = new THREE.Mesh(new THREE.BoxGeometry(spess, y1 - y0, b - a), intonaco); m.position.set(xm, (y0 + y1) / 2, (a + b) / 2); m.castShadow = true; m.receiveShadow = true; sc.add(m); }
    const r = rivestimento(9.4, 1.0, mLegno, mRil); r.rotation.y = -PI / 2; r.position.set(4.17, 0, -0.2); sc.add(r);
    const cieloTx = cielo2([[0, '#6E9AD0'], [0.5, '#BCD6EE'], [1, '#F4F0E4']], 12, 4);
    const sk = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.2), new THREE.MeshBasicMaterial({ map: cieloTx, fog: false })); sk.rotation.y = -PI / 2; sk.position.set(6.4, 1.8, -0.2); sc.add(sk);
    for (const fz of finest) {                                                                   // telaio, traversa, davanzale, tendine
      const tel = reg.add(pbr('#FFFFFF', { rough: 0.6 }), '#EDE4D2', '#5A4636');
      for (const [bw, bh, bz, by] of [[0.07, FY1 - FY0 + 0.1, fz - FW / 2, (FY0 + FY1) / 2], [0.07, FY1 - FY0 + 0.1, fz + FW / 2, (FY0 + FY1) / 2], [0.05, FY1 - FY0, fz, (FY0 + FY1) / 2]]) bx(sc, 0.12, bh, bw, tel, 4.15, by, bz, { ombra: false });
      for (const by of [FY1, FY0, (FY0 + FY1) / 2 + 0.2]) bx(sc, 0.12, 0.06, FW + 0.12, tel, 4.15, by, fz, { ombra: false });
      bx(sc, 0.2, 0.04, FW + 0.25, MT.marmo('#E8E2D6', '#B0A898', 1.2, false), 4.12, FY0 - 0.03, fz);
      const vetro = new THREE.Mesh(new THREE.PlaneGeometry(FW, FY1 - FY0), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.1 })); vetro.rotation.y = -PI / 2; vetro.position.set(4.2, (FY0 + FY1) / 2, fz); sc.add(vetro);
      const al = alone('#FFF4DC', 1.6, 0.16); al.position.set(3.7, (FY0 + FY1) / 2, fz); sc.add(al);
    } }
  // la parete di fronte con le porte (si toglie)
  const fronte = new THREE.Group(); sc.add(fronte);
  { const m = box(8.5, 2.8, 0.1, intonaco); m.position.set(0, 1.4, 4.65); fronte.add(m);
    const r = rivestimento(8.4, 1.15, mLegno, mRil); r.rotation.y = PI; r.position.set(0, 0, 4.57); fronte.add(r);
    for (const s of [-1, 1]) { bx(fronte, 0.6, 1.35, 0.05, mLegno, s * 0.31, 0.675, 4.58); bx(fronte, 0.46, 0.5, 0.012, mRil, s * 0.31, 0.95, 4.55); bx(fronte, 0.46, 0.5, 0.012, mRil, s * 0.31, 0.38, 4.55); const mn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), ottone); mn.position.set(s * 0.06, 0.68, 4.54); fronte.add(mn); }
    bx(fronte, 1.4, 0.06, 0.1, mRil, 0, 1.38, 4.56); }

  // --- il banco del giudice sulla pedana (sul fondo), la sedia alta, lo stemma, le bandiere, il martelletto
  const giudiceGrp = new THREE.Group(); sc.add(giudiceGrp);
  bx(giudiceGrp, 3.7, 0.35, 1.75, mLegnoS, 0, 0.175, -4.0); bx(giudiceGrp, 3.9, 0.1, 0.22, mLegnoS, 0, 0.05, -3.02);
  { const g = giudiceGrp, YB = 0.75;
    bx(g, 3.1, 0.38, 0.14, mLegno, 0, 0.35 + 0.19, -3.37); bx(g, 3.28, 0.04, 0.55, mRil, 0, YB - 0.02, -3.5);
    for (const s of [-1, 1]) { bx(g, 0.12, 0.38, 0.95, mLegno, s * 1.55, 0.54, -3.85); bx(g, 0.2, 0.04, 1.0, mRil, s * 1.55, YB - 0.02, -3.85); }
    for (let i = 0; i < 6; i++) { bx(g, 0.4, 0.26, 0.02, mRil, -1.25 + i * 0.5, 0.35 + 0.19, -3.29); }
    bx(g, 3.3, 0.05, 0.1, mRil, 0, 0.35 + 0.025, -3.31);
    bx(g, 2.7, 0.04, 0.05, ottone, 0, YB + 0.004, -3.7, { ombra: false });
    const sedia = await m3('sedia_alta', { mat: pelleS, spessore: 0.004 }); sedia.scale.setScalar(0.9); sedia.position.set(0, 0.35, -4.0); g.add(sedia);
    const mic = microfono(0.2); mic.position.set(0.5, YB, -3.62); mic.rotation.y = PI; g.add(mic);
    const carteB = box(0.22, 0.03, 0.3, pbr('#EFE8D6', { rough: 0.9 })); carteB.position.set(0.82, YB + 0.015, -3.62); carteB.rotation.y = 0.2; g.add(carteB);
    const carteC = box(0.2, 0.02, 0.28, pbr('#E8E0CC', { rough: 0.9 })); carteC.position.set(0.8, YB + 0.04, -3.6); carteC.rotation.y = -0.1; g.add(carteC);
    const lamp = await lampadaVerde(0.9); lamp.position.set(-1.1, YB, -3.62); g.add(lamp);
    for (let i = 0; i < 4; i++) { const lib = box(0.15 - i * 0.008, 0.028, 0.2 - i * 0.006, pbr(['#6A1E22', '#22406A', '#2A5A3A', '#6A4A22'][i], { rough: 0.7 })); lib.position.set(-1.35, YB + 0.014 + i * 0.028, -3.62); lib.rotation.y = 0.1 * (i - 1.5); g.add(lib); } }
  // lo stemma generico (la bilancia della giustizia) sul muro di fondo
  const stemma = new THREE.Group(); sc.add(stemma);
  { const tx = carta((c, w, h) => {
      const gr = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2); gr.addColorStop(0, '#F0D27A'); gr.addColorStop(1, '#B58A32'); c.fillStyle = gr; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 6, 0, 7); c.fill();
      c.strokeStyle = '#6E4E14'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 28, 0, 7); c.stroke();
      c.strokeStyle = '#6E4E14'; c.fillStyle = '#6E4E14'; c.lineWidth = 14; c.lineCap = 'round';
      c.beginPath(); c.moveTo(w / 2, h * 0.24); c.lineTo(w / 2, h * 0.74); c.stroke();
      c.beginPath(); c.moveTo(w * 0.28, h * 0.32); c.lineTo(w * 0.72, h * 0.32); c.stroke();
      c.beginPath(); c.ellipse(w / 2, h * 0.76, w * 0.12, h * 0.04, 0, 0, 7); c.fill(); c.beginPath(); c.arc(w / 2, h * 0.24, 13, 0, 7); c.fill();
      c.lineWidth = 5; for (const x of [0.28, 0.72]) { c.beginPath(); c.moveTo(w * x, h * 0.32); c.lineTo(w * (x - 0.09), h * 0.5); c.moveTo(w * x, h * 0.32); c.lineTo(w * (x + 0.09), h * 0.5); c.stroke();
        c.beginPath(); c.moveTo(w * (x - 0.1), h * 0.5); c.quadraticCurveTo(w * x, h * 0.6, w * (x + 0.1), h * 0.5); c.closePath(); c.fill(); }
    }, 512, 512);
    const disco = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), pbr('#C8B8A0', { map: tx, rough: 0.7, metal: 0.05, env: 0.15 })); disco.position.set(0, 1.9, -4.92); stemma.add(disco);
    const anello = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 10, 48), ottoneM); anello.position.set(0, 1.9, -4.92); stemma.add(anello);
    bx(stemma, 1.7, 1.15, 0.03, mRil, 0, 1.9, -4.95); }
  // le bandiere ai lati del banco (solo stile usa)
  const bandiereUSA = new THREE.Group(); sc.add(bandiereUSA);
  const bA = bandiera('a', { alt: 1.85, lato: 1 }); bA.position.set(-2.0, 0.35, -4.5); bandiereUSA.add(bA);
  const bB = bandiera('b', { alt: 1.85, lato: -1 }); bB.position.set(2.0, 0.35, -4.5); bandiereUSA.add(bB);
  // il martelletto e il suo blocco (la testa è un cilindro orizzontale lungo x, il manico sale; oscilla nel piano y–z, verso la sala)
  const MB = { x: -0.2, y: 0.75, z: -3.8 };
  const mart = new THREE.Group(); sc.add(mart);
  { const blocco = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.022, 24), mLegnoS); blocco.position.set(MB.x, MB.y + 0.011, MB.z); blocco.castShadow = true; blocco.receiveShadow = true; giudiceGrp.add(blocco);
    const bn = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.006, 24), ottone); bn.position.set(MB.x, MB.y + 0.003, MB.z); giudiceGrp.add(bn);
    const lg = reg.add(pbr('#FFFFFF', { tex: T.mobile('#8A5A32'), scala: 6, bump: 0.3, rough: 0.4 }), '#FFFFFF', '#5C4030');
    cil(mart, 0.016, 0.016, 0.065, lg, 0, 0, 0, { seg: 18, rz: PI / 2 });                            // la testa (asse x)
    cil(mart, 0.0185, 0.0185, 0.007, ottoneM, 0.034, 0, 0, { seg: 18, rz: PI / 2 }); cil(mart, 0.0185, 0.0185, 0.007, ottoneM, -0.034, 0, 0, { seg: 18, rz: PI / 2 });
    cil(mart, 0.005, 0.0065, 0.15, lg, 0, 0.075, 0, { seg: 12 });                                      // il manico (verso +y)
    cil(mart, 0.0085, 0.0085, 0.03, lg, 0, 0.14, 0, { seg: 12 }); }
  // posa del martello in funzione di k: [k, dx, dy sopra il blocco, dz, inclinazione verso la sala (rad)]; a k = 0,5 e 0,66 la testa batte sul blocco
  const KM = [[0, 0.14, -0.022, 0.05, 1.5], [0.1, 0.09, 0.05, 0.03, 0.6], [0.34, 0.0, 0.14, -0.04, -0.5], [0.5, 0, 0, 0, 0.0], [0.56, 0, 0.05, -0.01, -0.3], [0.62, 0, 0.1, -0.03, -0.45], [0.66, 0, 0, 0, 0.0], [0.78, 0.04, 0.05, 0.02, 0.5], [0.92, 0.14, -0.022, 0.05, 1.5], [1, 0.14, -0.022, 0.05, 1.5]];
  function pesoM(k) { k = clamp(k); for (let i = 0; i < KM.length - 1; i++) { const a = KM[i], b = KM[i + 1]; if (k <= b[0]) { const u = sm(a[0], b[0], k); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u), lerp(a[4], b[4], u)]; } } return KM[KM.length - 1].slice(1); }
  function posaMartello(k) { const [dx, dy, dz, a] = pesoM(k); mart.position.set(MB.x + dx, MB.y + 0.022 + 0.016 + dy, MB.z + dz); mart.rotation.set(a, 0, 0); }
  const martelloMano = (k) => { posaMartello(k); mart.updateMatrixWorld(true); return mart.localToWorld(V(0, 0.13, 0)); };      // il punto dove la mano stringe il manico

  // --- il banco dei testimoni (a destra, di fronte alla sala)
  const testi = new THREE.Group(); sc.add(testi);
  { const g = testi, X0 = 2.05;
    bx(g, 1.0, 0.15, 0.95, mLegnoS, X0 + 0.5, 0.075, -3.3); bx(g, 0.07, 0.5, 0.95, mLegno, X0, 0.4, -3.3); bx(g, 0.22, 0.04, 1.0, mRil, X0 + 0.02, 0.65, -3.3);
    for (let i = 0; i < 3; i++) bx(g, 0.012, 0.3, 0.26, mRil, X0 - 0.04, 0.4, -3.62 + i * 0.32);
    bx(g, 0.9, 0.5, 0.06, mLegno, X0 + 0.45, 0.4, -3.8); bx(g, 0.9, 0.5, 0.06, mLegno, X0 + 0.45, 0.4, -2.8);
    bx(g, 0.1, 0.2, 0.9, mLegno, X0 + 1.0, 0.25, -3.3);
    const ch = poltroncina(pelle, ferro); ch.position.set(2.65, 0.15, -3.3); ch.rotation.y = -PI / 2 + 0.3; g.add(ch);
    const mic = microfono(0.2); mic.position.set(X0 + 0.04, 0.67, -3.3); mic.rotation.y = -PI / 2; g.add(mic);
    const br = box(0.1, 0.04, 0.07, pbr('#EFE8D6', { rough: 0.9 })); br.position.set(X0 + 0.06, 0.67, -3.55); g.add(br); }
  ancore.testimone = { p: [2.7, 0.15 + 0.26, -3.3], ry: -PI / 2 + 0.3 };

  // --- i tavoli delle parti (A a sinistra, B a destra), il leggio, la balaustra
  const tavoli = new THREE.Group(); sc.add(tavoli);
  function tavolo(cx) {
    const g = new THREE.Group(); g.position.set(cx, 0, -1.0);
    bx(g, 1.5, 0.04, 0.58, mRil, 0, 0.4, 0); bx(g, 1.44, 0.36, 0.03, mLegno, 0, 0.2, -0.27); bx(g, 0.03, 0.36, 0.5, mLegno, -0.72, 0.2, 0); bx(g, 0.03, 0.36, 0.5, mLegno, 0.72, 0.2, 0);
    const c1 = box(0.22, 0.04, 0.3, pbr('#C9A66A', { rough: 0.8 })), c2 = box(0.2, 0.04, 0.28, pbr('#8A6A44', { rough: 0.8 })), c3 = box(0.23, 0.05, 0.3, pbr('#5A6A7A', { rough: 0.8 }));
    c1.position.set(-0.45, 0.44, 0.0); c1.rotation.y = 0.15; c2.position.set(-0.43, 0.482, 0.01); c2.rotation.y = -0.1; c3.position.set(0.42, 0.445, 0.02); c3.rotation.y = 0.2; g.add(c1, c2, c3);
    const bic = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.06, 14), MT.vetro('#D8E8F0', 0.5)); bic.position.set(0.1, 0.45, 0.1); g.add(bic);
    const mic = microfono(0.18); mic.position.set(-0.05, 0.42, -0.1); mic.rotation.y = PI; g.add(mic);
    const pn = box(0.012, 0.012, 0.14, MT.ottone('#2A2A30')); pn.position.set(-0.18, 0.425, 0.08); pn.rotation.y = 0.5; g.add(pn);
    return g;
  }
  const tA = tavolo(-1.45), tB = tavolo(1.45); tavoli.add(tA, tB);
  for (const [cx, nome] of [[-1.45, 'tavoloA'], [1.45, 'tavoloB']]) for (const [dx, suf] of [[-0.37, ''], [0.37, '2']]) {
    const ch = poltroncina(pelle, ferro); ch.position.set(cx + dx, 0, -0.45); ch.rotation.y = PI; tavoli.add(ch);
    ancore[nome + suf] = { p: [cx + dx, 0.26, -0.45], ry: PI };
  }
  // il leggio (l'avvocato parla al giudice dal leggio, al centro)
  { const g = new THREE.Group(); g.position.set(0, 0, -1.95); tavoli.add(g);
    bx(g, 0.40, 0.52, 0.30, mLegno, 0, 0.26, 0); bx(g, 0.44, 0.03, 0.34, mRil, 0, 0.525, 0.0, { rx: -0.22 });
    bx(g, 0.34, 0.02, 0.08, mRil, 0, 0.56, 0.1, { ombra: false });
    const mic = microfono(0.16); mic.position.set(0, 0.55, -0.08); mic.rotation.y = PI; g.add(mic); }
  ancore.leggio = { p: [0, 0, -1.58], ry: PI };
  // la balaustra tra aula e pubblico, col cancelletto aperto
  const balaus = new THREE.Group(); sc.add(balaus);
  for (const s of [-1, 1]) { const x0 = s * 0.45, x1 = s * 4.1, xm = (x0 + x1) / 2, L = Math.abs(x1 - x0);
    bx(balaus, L, 0.04, 0.07, mRil, xm, 0.36, 0.85); bx(balaus, L, 0.05, 0.05, mLegno, xm, 0.06, 0.85);
    for (let i = 0; i <= Math.round(L / 0.16); i++) { const x = x0 + s * i * 0.16; cil(balaus, 0.011, 0.011, 0.3, mLegno, x, 0.21, 0.85, { seg: 8 }); }
    for (const px of [x0, x1]) bx(balaus, 0.08, 0.4, 0.08, mLegno, px, 0.2, 0.85); }
  { const gate = new THREE.Group(); gate.position.set(0.45, 0, 0.85); gate.rotation.y = 1.2; balaus.add(gate); bx(gate, -0.4, 0.04, 0.05, mRil, -0.2, 0.34, 0); bx(gate, -0.4, 0.04, 0.05, mLegno, -0.2, 0.08, 0); for (let i = 0; i < 3; i++) cil(gate, 0.01, 0.01, 0.28, mLegno, -0.08 - i * 0.12, 0.2, 0, { seg: 8 }); }

  // --- le panche del pubblico: quattro file, due blocchi da sei posti, corridoio al centro (pubblico0…7 = prima fila da sinistra, poi la seconda…)
  const pubblicoGrp = new THREE.Group(); sc.add(pubblicoGrp);
  const RZ = [1.3, 1.94, 2.58, 3.22];
  for (const [r, z] of RZ.entries()) for (const [b, x0] of [[0, -3.1], [1, 0.7]]) {
    const p = panca3(2.4, mLegno, { ruota: PI }); p.position.set(x0 + 1.2, 0, z); pubblicoGrp.add(p);
    for (let i = 0; i < 6; i++) ancore['pubblico' + (r * 12 + b * 6 + i)] = { p: [x0 + 0.2 + i * 0.4, 0.26, z], ry: PI };
  }
  // la giuria a sinistra: due file da sei poltroncine rivolte a +x, la fila dietro sul gradino
  const giuriaGrp = new THREE.Group(); sc.add(giuriaGrp);
  { bx(giuriaGrp, 1.5, 0.15, 2.85, mLegnoS, -3.35, 0.075, -2.55); bx(giuriaGrp, 0.08, 0.36, 2.85, mLegno, -2.66, 0.18, -2.55); bx(giuriaGrp, 0.16, 0.04, 2.85, mRil, -2.66, 0.38, -2.55);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const x = -3.0 - r * 0.58, z = -3.65 + i * 0.44, y = r ? 0.15 : 0.0;
      const ch = poltroncina(pelle, ferro, { w: 0.34 }); ch.position.set(x, y, z); ch.rotation.y = PI / 2; if (r === 0) ch.position.y = 0.0; giuriaGrp.add(ch);
      ancore['giuria' + (r * 6 + i)] = { p: [x, y + 0.26, z], ry: PI / 2 }; } }
  // il banco degli imputati a destra (recinto basso di legno, tre poltroncine)
  const dock = new THREE.Group(); sc.add(dock);
  { bx(dock, 1.4, 0.1, 1.3, mLegnoS, 3.2, 0.05, -0.85); bx(dock, 0.06, 0.5, 1.3, mLegno, 2.52, 0.35, -0.85); bx(dock, 0.06, 0.5, 1.3, mLegno, 3.88, 0.35, -0.85); bx(dock, 1.4, 0.5, 0.06, mLegno, 3.2, 0.35, -1.5); bx(dock, 1.4, 0.04, 0.12, mRil, 3.2, 0.62, -1.5); bx(dock, 0.1, 0.04, 1.3, mRil, 2.52, 0.62, -0.85); bx(dock, 0.1, 0.04, 1.3, mRil, 3.88, 0.62, -0.85);
    for (let i = 0; i < 3; i++) { const x = 2.85 + i * 0.4; const ch = poltroncina(pelle, ferro); ch.position.set(x, 0.1, -0.85); ch.rotation.y = PI; dock.add(ch); ancore['imputati' + i] = { p: [x, 0.1 + 0.26, -0.85], ry: PI }; } }

  // --- quadri sulla parete sinistra, la lampada a sospensione, la porta d'ingresso
  const quadri = new THREE.Group(); sc.add(quadri);
  for (const [i, z] of [-3.5, -1.0, 1.5, 3.4].entries()) { const tx = dipinto(['paesaggio', 'mare', 'paesaggio', 'fiori'][i], 7 + i * 3); const q = quadro(0.5, 0.64, tx, { rough: 0.5 }); q.position.set(-4.155, 1.85, z); q.rotation.y = PI / 2; quadri.add(q);
    bx(quadri, 0.03, 0.72, 0.58, ottone, -4.185, 1.85, z, { ombra: false }); }
  const pend = [], ot2 = MT.ottone('#B8913E');
  for (const [x, z] of [[-1.5, -2.8], [1.5, -2.8], [-1.5, 0.2], [1.5, 0.2], [-1.5, 3.0], [1.5, 3.0]]) { const p = pendente(x, 2.2, z, ot2); sc.add(p); pend.push(p); }
  ancore.giudice = { p: [0, 0.35 + 0.26, -4.0], ry: 0 };
  ancore.ingresso = { p: [0, 0, 4.1], ry: PI };
  ancore.martello = { p: [MB.x, MB.y, MB.z], ry: 0 };
  ancore.banco = { p: [0, 0.35, -3.0], ry: PI };         // in piedi davanti al banco del giudice (sulla pedana, di fronte al giudice)

  // --- la Corte Suprema (corte9): pedana, banco ad arco, nove poltrone di pelle, sipario rosso, colonne di marmo
  const corteGrp = new THREE.Group(); sc.add(corteGrp);
  { const g = corteGrp, DY = 0.45, Zc = (x) => -4.18 + 0.05 * x * x;
    bx(g, 6.8, DY, 1.9, mLegnoS, 0, DY / 2, -4.0); bx(g, 7.0, 0.1, 0.25, mLegnoS, 0, 0.05, -3.0);
    const sipTx = tela(512, 512, (c, w, h) => { c.fillStyle = '#5E0E14'; c.fillRect(0, 0, w, h); for (let i = 0; i < 28; i++) { const x = i * w / 28, gr = c.createLinearGradient(x, 0, x + w / 28, 0); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.45, 'rgba(255,120,110,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = gr; c.fillRect(x, 0, w / 28 + 1, h); } });
    sipTx.repeat.set(3, 1);
    const sip = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.7, 1, 1), pbr('#FFFFFF', { map: sipTx, rough: 0.95, env: 0.05 })); sip.position.set(0, 1.4, -4.9); g.add(sip);
    bx(g, 8.4, 0.34, 0.2, pbr('#4E0A10', { rough: 0.9 }), 0, 2.62, -4.8); bx(g, 8.4, 0.06, 0.22, ottoneM, 0, 2.43, -4.8, { ombra: false });
    for (const x of [-3.7, -2.95, 2.95, 3.7]) { const col = new THREE.Group(); col.position.set(x, 0, -4.55); g.add(col);
      const mc = MT.marmo('#EAE4D8', '#A8A296', 0.7, false);
      cil(col, 0.13, 0.14, 2.45, mc, 0, 1.3, 0, { seg: 28 }); cil(col, 0.18, 0.18, 0.1, mc, 0, 0.05, 0, { seg: 28 }); cil(col, 0.19, 0.17, 0.1, mc, 0, 2.5, 0, { seg: 28 }); bx(col, 0.4, 0.08, 0.4, mc, 0, 2.58, 0); }
    // il banco: segmenti lungo l'arco davanti alle poltrone
    const matB = legnoC(1.4), matT = legnoR(1.4);
    const xs = []; for (let i = 0; i <= 9; i++) xs.push((i - 4.5) * 0.66);
    for (let i = 0; i < 9; i++) { const xa = xs[i], xb = xs[i + 1], za = Zc(xa) + 0.78, zb = Zc(xb) + 0.78, L = Math.hypot(xb - xa, zb - za) + 0.03, ang = Math.atan2(xb - xa, zb - za);
      const m = box(0.12, 0.38, L, matB); m.position.set((xa + xb) / 2, DY + 0.19, (za + zb) / 2); m.rotation.y = ang; g.add(m);
      const m2 = box(0.5, 0.04, L, matT); m2.position.set((xa + xb) / 2 + 0.2 * Math.cos(ang), DY + 0.4, (za + zb) / 2 - 0.2 * Math.sin(ang)); m2.rotation.y = ang; g.add(m2); }
    const sedia0 = await m3('sedia_alta', { mat: pelleS, spessore: 0.004 });
    for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.62, z = Zc(x), ry = -Math.atan(2 * 0.05 * x) * 0.9;
      const ch = sedia0.clone(); ch.scale.setScalar(0.9); ch.position.set(x, DY, z); ch.rotation.y = ry; g.add(ch);
      ancore['corte' + i] = { p: [x, DY + 0.26, z], ry }; } }
  corteGrp.visible = false;

  // --- le luci: emisfero, sole dalle finestre (con le ombre), faro sul banco, lampade e riempimenti
  const { hemi, sole } = luci(sc, { hemi: [0xFFF2DC, 0x6A4A30, 0.9], sole: { da: [9.5, 5.4, 3.0], a: [-0.6, 0, -0.8], k: 2.3, colore: 0xFFE6BC }, box: 7.5, ombra: 2048 });
  const faroB = faro(sc, 0xFFE8C4, 16, 12, 0.42, [0, 2.6, -0.4], [0, 0.55, -3.6], { pen: 0.8 });
  const pl1 = punto(sc, 0xFFE2B8, 1.5, 9, [-1.5, 2.2, -2.8]), pl2 = punto(sc, 0xFFE2B8, 1.5, 9, [1.5, 2.2, -2.8]), pl3 = punto(sc, 0xFFE2B8, 1.3, 9, [0, 2.2, 1.0]), pl4 = punto(sc, 0xFFE2B8, 1.0, 9, [0, 2.2, 3.4]);
  const raggi = new THREE.Group(); sc.add(raggi);
  for (const fz of finest) { const r = raggio(V(4.1, 2.3, fz), V(1.2, 0.0, fz - 1.2), 0.7, { colore: '#FFF0D0', opacita: 0.045, fine: 1.3 }); raggi.add(r); }
  const polv = polvere(260, [-3.5, 0.3, -4.0], [3.5, 2.4, 3.5], { colore: '#FFF0D0', dim: 0.012, opacita: 0.4, vel: 0.03 }); sc.add(polv);

  const KS = hemi.intensity;
  function update(t, { stile = 'usa', martello: km = 0, luce: kl = 1, corte9 = false, fronte: fr = true, flash = 0 } = {}) {
    reg.applica(stile); const uk = stile === 'uk'; tapp[0].visible = !uk; tapp[1].visible = uk;
    bandiereUSA.visible = !uk && !corte9; bA.sventola(t); bB.sventola(t + 1.7);
    giudiceGrp.visible = !corte9; stemma.visible = !corte9; corteGrp.visible = corte9; mart.visible = !corte9;
    posaMartello(km);
    fronte.visible = fr; hemi.intensity = KS * kl * (uk ? 1.5 : 1); sole.intensity = 2.3 * kl * (uk ? 1.3 : 1); faroB.intensity = 16 * kl;
    for (const p of [pl1, pl2]) p.intensity = 1.5 * kl; pl3.intensity = 1.5 * kl; pl4.intensity = 1.0 * kl;
    raggi.visible = kl > 0.3; polv.aggiorna(t);
  }
  update(0);
  return { scene: sc, update, ancore, martelloMano, ombra: faroB };
}

// ================================================================== 2. IL PODIO DELLA CONFERENZA STAMPA (condiviso)
// leggio con tanti microfoni, due bandiere generiche (a tinte piatte, nessuno stemma vero), pannello scuro sul fondo, il pozzo dei fotografi davanti
// (silhouette scure con le macchine alzate): i flash si accendono con update(t, { flash: numero | fn(t) → 0..1, vuoto: true | false, luce: 1 }).
//   flash: 0 = niente · 1 = raffica continua (si può dare una funzione del tempo per l'inviluppo)
//   vuoto: leggio vuoto (niente fogli né bicchiere, microfoni spenti: «nessun commento»)
//   chiave: moltiplicatore del faro che cade su chi parla (1 = normale; 0,3 per un puparello dalla pelle molto chiara, che altrimenti si brucia)
//   alo: 0…1 quanto si vedono gli aloni dei flash (1 = controcampo sulla folla; 0,1 = campo largo dalle spalle dei fotografi: lì i flash si vedono solo come luce sul leggio)
// Misure: pedana x −4…4 · z −2,6…4 · fondale a z = −2,6 alto 2,8 · leggio a z = −1,3 (altezza 0,52) · la folla dei fotografi sta a z 1,6…3,4 (guarda il leggio: dalle sue spalle si fa il campo largo con le silhouette, la macchina sta a z ≥ 4).
// Il pupazzetto sta DIETRO il leggio (ancora «leggio», z = −1,58, guarda +z): fuori dal leggio si vedono testa e spalle.
export async function setPodio() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x06070B); sc.fog = new THREE.FogExp2(0x06070C, 0.035);
  const ottone = MT.ottone('#C9A24E'), ferro = MT.ferro('#1A1B1F', 0);
  const nero = pbr('#17171B', { rough: 0.5, metal: 0.2, env: 0.4 }), schiuma = pbr('#2A2A30', { rough: 1 }), schiumaG = pbr('#6A6A72', { rough: 1 });
  const ancore = { leggio: { p: [0, 0, -1.58], ry: 0 }, fotografi: { p: [0, 0, 2.6], ry: PI } };
  // pavimento scuro lucido e pedana
  const fl = piano(14, 12, pbr('#14161C', { rough: 0.22, metal: 0.15, env: 0.9, bump: 0 })); fl.position.set(0, 0, 0.8); sc.add(fl);
  bx(sc, 5.2, 0.06, 2.6, pbr('#2A2C34', { rough: 0.5, env: 0.5 }), 0, 0.03, -1.4);
  // il fondale: pannelli scuri blu-notte con un disegno geometrico sottile (niente loghi né scritte)
  const fondTx = carta((c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0C1426'); g.addColorStop(1, '#16223C'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,150,220,0.16)'; c.lineWidth = 2;
    for (let y = -40; y < h + 40; y += 64) for (let x = (Math.floor(y / 64) % 2) * 32; x < w + 64; x += 64) { c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 24, y); c.lineTo(x, y + 24); c.lineTo(x - 24, y); c.closePath(); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 6; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); }
  }, 1024, 512);
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.0), pbr('#FFFFFF', { map: fondTx, rough: 0.8, env: 0.2 })); fondo.position.set(0, 1.5, -2.6); fondo.receiveShadow = true; sc.add(fondo);
  bx(sc, 7.6, 0.08, 0.14, ottone, 0, 0.1, -2.55, { ombra: false });
  // il leggio: corpo scuro che si allarga verso l'alto, piano inclinato, microfoni
  const leggio = new THREE.Group(); leggio.position.set(0, 0, -1.3); sc.add(leggio);
  const legnoL = pbr('#FFFFFF', { tex: T.mobile('#3A2A1E'), scala: 2, bump: 0.3, rough: 0.55, env: 0.12 });
  bx(leggio, 0.46, 0.5, 0.3, legnoL, 0, 0.25, 0); bx(leggio, 0.58, 0.04, 0.38, legnoL, 0, 0.51, 0.0, { rx: -0.22 });
  bx(leggio, 0.5, 0.06, 0.34, legnoL, 0, 0.03, 0); bx(leggio, 0.04, 0.26, 0.31, legnoL, -0.26, 0.38, 0, { rz: 0.12 }); bx(leggio, 0.04, 0.26, 0.31, legnoL, 0.26, 0.38, 0, { rz: -0.12 });
  { const d = new THREE.Mesh(new THREE.CircleGeometry(0.1, 36), pbr('#B8913E', { rough: 0.5, metal: 0.35, env: 0.4 })); d.position.set(0, 0.28, 0.155); leggio.add(d);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 8, 36), ottone); r.position.set(0, 0.28, 0.155); leggio.add(r); }
  // i microfoni: nove, forme e altezze diverse (schiuma scura e grigia, due a canna, uno con la fascia colorata), tutti puntati su chi parla
  const mics = new THREE.Group(); leggio.add(mics);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xFF2A2A }), leds = [];
  for (let i = 0; i < 9; i++) {
    const x = -0.24 + i * 0.06, base = new THREE.Group(); base.position.set(x + 0.005 * rg(i), 0.535 - 0.22 * 0.0 + 0.0, -0.05 + 0.03 * rg(i + 3)); base.rotation.y = (i - 4) * 0.06; mics.add(base);
    const h = 0.07 + 0.07 * rg(i * 3.3);
    cil(base, 0.0035, 0.0035, h, nero, 0, h / 2 + 0.01, 0, { seg: 6 });
    cil(base, 0.01, 0.012, 0.008, nero, 0, 0.012, 0, { seg: 10 });
    const tipo = i % 3;
    if (tipo === 0) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), i % 2 ? schiuma : schiumaG); sp.scale.set(1, 1.15, 1); sp.position.set(0, h + 0.015, 0.012); sp.castShadow = true; base.add(sp); }
    else if (tipo === 1) { const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 12), schiuma); c2.position.set(0, h + 0.012, 0.03); c2.rotation.x = PI / 2 - 0.28; c2.castShadow = true; base.add(c2);
      const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.0118, 0.0118, 0.006, 12), new THREE.MeshStandardMaterial({ color: i === 1 ? 0xD8372A : i === 4 ? 0x2A6AD8 : 0xE8C230, roughness: 0.6 })); fa.position.set(0, h + 0.004, 0.0); fa.rotation.x = PI / 2 - 0.28; base.add(fa); }
    else { const c3 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 10), nero); c3.position.set(0, h + 0.01, 0.04); c3.rotation.x = PI / 2 - 0.1; c3.castShadow = true; base.add(c3);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), ledMat); led.position.set(0.0, h + 0.022, 0.0); base.add(led); leds.push(led); }
  }
  const carte = new THREE.Group(); leggio.add(carte);
  { const f1 = box(0.2, 0.004, 0.14, pbr('#EFE8D6', { rough: 0.9 })); f1.position.set(-0.1, 0.536, 0.06); f1.rotation.set(-0.22, 0.12, 0); carte.add(f1);
    const f2 = box(0.18, 0.004, 0.13, pbr('#E6DEC8', { rough: 0.9 })); f2.position.set(-0.09, 0.541, 0.062); f2.rotation.set(-0.22, -0.08, 0); carte.add(f2);
    const bic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.06, 14), MT.vetro('#D8E8F0', 0.5)); bic.position.set(0.2, 0.56, 0.04); carte.add(bic); }
  // le bandiere generiche ai lati del fondale
  const bandiere = new THREE.Group(); sc.add(bandiere);
  const bC = bandiera('c', { alt: 1.9, lato: 1 }); bC.position.set(-2.25, 0.0, -2.35); bandiere.add(bC);
  const bD = bandiera('d', { alt: 1.9, lato: -1 }); bD.position.set(2.25, 0.0, -2.35); bandiere.add(bD);
  // i fotografi: la folla scura davanti, rivolta al leggio, con le macchine alzate; i flash sono aloni che si accendono a caso
  const posti = postiFolla(-3.4, 3.4, 1.6, 3.4, 0.6, 0, -1.3, 4);
  const gente = await folla(posti, { scala: 0.95, telefoni: 0.0, buio: 0.32 }); sc.add(gente);
  const NF = 20, flashes = [];
  for (let i = 0; i < NF; i++) {                                     // ogni flash parte dalla macchina di un fotografo (alzata, poco davanti alla testa)
    const a = alone('#FFFFFF', 0.5, 1), p = posti[Math.floor(rg(i * 5.3 + 1) * posti.length)];
    a.position.set(p[0] + (rg(i + 8) - 0.5) * 0.2, 0.92 + 0.14 * rg(i + 4), p[1] - 0.22);
    a.visible = false; sc.add(a); flashes.push(a);
  }
  // in fondo alla sala: le luci delle telecamere (aloni fermi, fuori fuoco) e le spie rosse «in onda»
  const bokeh = [];
  for (let i = 0; i < 16; i++) {
    const rosso = i % 4 === 0, col = rosso ? '#FF4A3A' : ['#FFE2B0', '#FFFFFF', '#FFD8A0', '#FFC890'][i % 4];
    const a = alone(col, rosso ? 0.06 : 0.1 + 0.14 * rg(i * 2.1), rosso ? 0.85 : 0.07 + 0.11 * rg(i * 4.4));
    a.position.set(-3.4 + 6.8 * rg(i * 1.9 + 0.5), 0.55 + 1.5 * rg(i * 3.3 + 1.2), 4.1 + 0.6 * rg(i * 5.5)); sc.add(a); bokeh.push(a);
  }
  // le luci: ambiente blu, faro bianco sul leggio, luce di taglio sul fondale, il lampo dei flash
  const { hemi } = luci(sc, { hemi: [0x5A6A9A, 0x06060C, 0.5] });
  const chiave = faro(sc, 0xFFF2DC, 15, 11, 0.42, [0.7, 3.4, 1.6], [0, 0.62, -1.4], { pen: 0.8 });
  const spandi = faro(sc, 0xA8C0FF, 22, 14, 0.75, [0, 2.4, -1.8], [0, 0.8, 2.6], { ombra: false, pen: 0.9 });   // la luce di scena che arriva sulla folla (facce visibili nei controcampi)
  const fondoL = faro(sc, 0x7A9AFF, 40, 12, 0.7, [0, 3.2, 0.8], [0, 1.4, -2.6], { ombra: false, pen: 0.8 });
  const laterali = [-1, 1].map((sg) => faro(sc, 0x9AB0FF, 14, 10, 0.5, [sg * 3.6, 2.6, -0.4], [sg * 0.3, 0.7, -1.3], { ombra: false, pen: 0.8 }));
  const lampo = punto(sc, 0xFFFFFF, 0, 8, [0, 1.3, 1.0]);
  const polv = polvere(160, [-2.5, 0.1, -2.2], [2.5, 2.8, 2.2], { colore: '#CFE0FF', dim: 0.012, opacita: 0.3, vel: 0.02 }); sc.add(polv);
  const KC = chiave.intensity;
  function update(t, { flash = 0, vuoto = false, luce: kl = 1, alo = 1, chiave: kc = 1 } = {}) {
    const k0 = clamp(typeof flash === 'function' ? flash(t) : flash);
    const raff = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.1 + 1.0), 2);                  // i fotografi scattano a raffiche: onde di flash, poi quasi niente
    const k = clamp(k0 * (0.35 + 0.65 * raff) * 1.25);
    carte.visible = !vuoto; leds.forEach((l) => { l.visible = !vuoto; });
    bC.sventola(t); bD.sventola(t + 1.3);
    let somma = 0;
    flashes.forEach((a, i) => {
      const fr = 2.4 + 1.2 * rg(i * 2.7), f = (t * fr + rg(i * 3.1) * 11) % 1, n = Math.floor(t * fr + rg(i * 3.1) * 11);
      const on = f < 0.07 && rg(n * 1.7 + i * 9.3) < k, v = on ? 1 - f / 0.07 : 0;
      a.visible = on && alo > 0.01; if (on) { a.material.opacity = 0.85 * v * alo; a.scale.setScalar(0.2 + 0.32 * v); somma += v; }
    });
    lampo.intensity = Math.min(1.6, somma * 0.5) * kl;
    chiave.intensity = KC * kl * kc; fondoL.intensity = 40 * kl; hemi.intensity = 0.5 * kl; spandi.intensity = 22 * kl;
    gente.aggiorna(t, { salta: 0, braccia: 0.7 * k0 + 0.25, telefoni: 0.0, ondeggia: 0.3 + k0 });
    polv.aggiorna(t);
  }
  update(0);
  return { scene: sc, update, ancore };
}

// ================================================================== 3. IL NEGOZIO DI VIDEOGIOCHI (anonimo)
// scaffali a muro di scatole generiche colorate (nessun marchio, nessuna copertina vera), due cestoni al centro, il bancone con la cassa a destra,
// il carrello dove finiscono le scatole ritirate. Interno: x −3,2…3,2 · z −3,2…2,8 · altezza 2,1 (macchina dentro x ±3,0, z −3,0…2,6, y 0,25…2,0).
// Scaffali: tre moduli da 2 m sul fondo (z −3,2: il centrale ha le scatole «GTA»), uno a sinistra (x −3,2). Bancone x 1,3…3,0, z −0,75…−0,25.
// update(t, { sgombero: 0–1, vuoto: 0–1, luce: 1, gta: 1 })
//   sgombero: le 21 scatole «GTA» del modulo centrale spariscono una dopo l'altra (in ordine sparso) e riempiono il carrello a sinistra (x −1,3, z −2,1)
//   vuoto: toglie anche una parte delle altre scatole di tutti gli scaffali (0 = pieni, 1 = scaffali nudi)
//   gta: 0 = le scatole centrali non hanno la scritta (sono come le altre)
// Ancore (in piedi): scaffale (davanti al modulo centrale, guarda il fondo) · scaffale_s / scaffale_d · cassa (dietro il bancone, guarda la sala) · bancone (cliente, guarda il bancone) · carrello · ingresso
export async function setNegozio() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x14161B);
  const W = 3.2, ZB = -3.2, ZF = 2.8, HC = 2.1;
  const mMuro = pbr('#D9D6CE', { rough: 0.9, env: 0.1 }), mZoc = pbr('#3A3E48', { rough: 0.6 }), mFondoSc = pbr('#233E7A', { rough: 0.8, env: 0.1 }), mBordo = pbr('#F2F0EA', { rough: 0.7 });
  const mMet = MT.ferro('#2B2F38', 0), mAsse = pbr('#B9BDC4', { rough: 0.5, metal: 0.1, env: 0.3 }), mBianco = pbr('#EDEBE6', { rough: 0.7 });
  const pavTx = tela(512, 512, (c, w, h) => {
    c.fillStyle = '#B8BCC2'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 198 + Math.floor(12 * rg(i * 4 + j + 3)); c.fillStyle = `rgb(${v},${v + 3},${v + 8})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
  }, 512, 512); pavTx.repeat.set(4, 3.75);
  const pav = piano(2 * W, ZF - ZB, pbr('#FFFFFF', { map: pavTx, rough: 0.32, env: 0.35 })); pav.position.set(0, 0, (ZF + ZB) / 2); sc.add(pav);
  // pareti, zoccolo, soffitto coi pannelli luminosi
  bx(sc, 2 * W, HC, 0.08, mMuro, 0, HC / 2, ZB - 0.04); bx(sc, 0.08, HC, ZF - ZB, mMuro, -W - 0.04, HC / 2, (ZF + ZB) / 2); bx(sc, 0.08, HC, ZF - ZB, mMuro, W + 0.04, HC / 2, (ZF + ZB) / 2);
  bx(sc, 2 * W, 0.09, 0.02, mZoc, 0, 0.045, ZB + 0.01, { ombra: false }); bx(sc, 0.02, 0.09, ZF - ZB, mZoc, -W + 0.01, 0.045, (ZF + ZB) / 2, { ombra: false }); bx(sc, 0.02, 0.09, ZF - ZB, mZoc, W - 0.01, 0.045, (ZF + ZB) / 2, { ombra: false });
  bx(sc, 2 * W + 0.2, 0.06, ZF - ZB + 0.1, pbr('#EDEDED', { rough: 0.9 }), 0, HC + 0.03, (ZF + ZB) / 2, { ombra: false });
  const pannelli = [];
  for (const x of [-2, 0, 2]) for (const z of [-2.2, 0, 1.9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.34), luce('#F4F8FF', 1.5)); l.position.set(x, HC - 0.015, z); sc.add(l); pannelli.push(l); }
  // la parete d'ingresso con la vetrata a sinistra e la porta a destra (fuori: giorno chiaro)
  { const f = new THREE.Group(); sc.add(f);
    bx(f, 2.2, HC, 0.08, mMuro, -2.1, HC / 2, ZF + 0.04, { ombra: false }); bx(f, 0.7, HC, 0.08, mMuro, 2.85, HC / 2, ZF + 0.04, { ombra: false });
    bx(f, 2.0, 0.5, 0.08, mMuro, 0.0 + 0.0, 1.85, ZF + 0.04, { ombra: false }); bx(f, 2.0, 0.55, 0.08, mMuro, 0, 0.275, ZF + 0.04, { ombra: false });
    const vetro = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#EAF4FF').multiplyScalar(1.6) })); vetro.position.set(0, 1.15, ZF + 0.02); vetro.rotation.y = PI; f.add(vetro);
    for (const x of [-1.0, 1.0, 0]) bx(f, 0.05, 1.25, 0.06, mMet, x, 1.15, ZF + 0.02, { ombra: false }); }
  // --- il generatore di scaffali a muro: telaio, ripiani, pannello di fondo, bordino coi prezzi; restituisce i posti delle scatole
  const SL = [];                                                                        // posti: { m: Matrix4, spec: bool, h: numero }
  const RIGHE = 6, PASSO = 0.105, ALT = 1.42;
  const scaff = new THREE.Group(); sc.add(scaff);
  function scaffale(x, z, ry, lungh, { speciale = null } = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scaff.add(g); const prof = 0.3;
    bx(g, lungh + 0.06, ALT, 0.03, mFondoSc, 0, ALT / 2, -prof / 2 + 0.015);
    for (const s of [-1, 1]) bx(g, 0.04, ALT, prof, mMet, s * (lungh / 2 + 0.02), ALT / 2, 0);
    bx(g, lungh + 0.08, 0.03, prof + 0.02, mMet, 0, ALT + 0.015, 0);
    for (let r = 0; r < RIGHE; r++) {
      const y = 0.1 + r * 0.22; bx(g, lungh, 0.02, prof, mAsse, 0, y, 0);
      bx(g, lungh, 0.032, 0.008, mBordo, 0, y + 0.012, prof / 2 + 0.002, { ombra: false });
      for (let q = 0; q < Math.floor(lungh / 0.4); q++) bx(g, 0.07, 0.016, 0.004, pbr(['#E8C238', '#D83A32', '#2F6FD8'][(r + q) % 3], { rough: 0.6 }), -lungh / 2 + 0.25 + q * 0.4, y + 0.012, prof / 2 + 0.007, { ombra: false });
    }
    g.updateMatrixWorld(true);
    const N = Math.floor((lungh - 0.04) / PASSO);
    for (let r = 0; r < RIGHE; r++) for (let i = 0; i < N; i++) {
      const sp = !!(speciale && speciale(r, i, N));
      const lx = -lungh / 2 + 0.03 + (i + 0.5) * PASSO, ly = 0.1 + r * 0.22 + 0.01 + 0.075, lz = prof / 2 - 0.045 + 0.012 * (rg(i * 3.1 + r * 7.7 + x) - 0.5);
      const incl = (rg(i * 5.3 + r * 2.9 + x * 3) - 0.5) * 0.05, h = rg(i * 1.7 + r * 9.1 + x * 5.3 + z);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(lx, ly, lz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, incl)), new THREE.Vector3(0.098, 0.15, 0.02)).premultiply(g.matrixWorld);
      SL.push({ m, spec: sp, h, r, i });
    }
    return g;
  }
  scaffale(-2.0, ZB + 0.17, 0, 2.0); scaffale(0.0, ZB + 0.17, 0, 2.0, { speciale: (r, i, N) => r >= 2 && r <= 4 && i >= 6 && i <= 12 }); scaffale(2.0, ZB + 0.17, 0, 2.0);
  scaffale(-W + 0.17, -1.5, PI / 2, 2.4);
  // --- le scatole: due InstancedMesh (generiche tinteggiate · «GTA»), la trama in grigi così il colore dell'istanza le tinge
  const texGen = tela(128, 192, (c, w, h) => {
    c.fillStyle = '#E4E4E4'; c.fillRect(0, 0, w, h); c.fillStyle = '#585858'; c.fillRect(0, 0, w, 30); c.fillStyle = '#F6F6F6'; c.fillRect(0, h - 22, w, 22); c.fillStyle = '#202020'; c.fillRect(8, h - 17, 34, 12);
    c.fillStyle = '#A8A8A8'; c.beginPath(); c.moveTo(0, h - 22); c.lineTo(w, 52); c.lineTo(w, 96); c.lineTo(0, h - 70); c.closePath(); c.fill(); c.fillStyle = '#C8C8C8'; c.beginPath(); c.arc(w * 0.62, 78, 26, 0, 7); c.fill();
    c.fillStyle = '#F2F2F2'; c.fillRect(10, 8, w - 20, 8);
  });
  const texGta = tela(128, 192, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1C3A2C'); g.addColorStop(1, '#0A140F'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#F2B636'; c.fillRect(0, 0, w, 22); c.fillRect(0, h - 22, w, 22);
    c.font = '900 64px Sub, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 8; c.strokeStyle = '#0A140F'; c.strokeText('GTA', w / 2, h / 2 + 4); c.fillStyle = '#FFFFFF'; c.fillText('GTA', w / 2, h / 2 + 4);
    c.fillStyle = '#F2B636'; c.fillRect(14, h / 2 + 40, w - 28, 6);
  });
  const geoS = new THREE.BoxGeometry(1, 1, 1);
  const matG = new THREE.MeshStandardMaterial({ map: texGen, roughness: 0.55, metalness: 0 }), matS = new THREE.MeshStandardMaterial({ map: texGta, roughness: 0.5, metalness: 0 });
  const reg = SL.filter((q) => !q.spec), spe = SL.filter((q) => q.spec);
  const istG = new THREE.InstancedMesh(geoS, matG, reg.length), istS = new THREE.InstancedMesh(geoS, matS, spe.length);
  istG.castShadow = istS.castShadow = true; istG.receiveShadow = istS.receiveShadow = true; sc.add(istG, istS);
  const PAL = ['#D8453B', '#2F6FD8', '#E8B731', '#3E9B5A', '#8E4FC0', '#E8803A', '#2B9CB8', '#C8C8D0', '#D8588E', '#5A6A7A'];
  reg.forEach((q, i) => istG.setColorAt(i, new THREE.Color(PAL[Math.floor(rg(i * 2.3 + 1) * PAL.length)]).multiplyScalar(0.85 + 0.3 * rg(i * 4.1))));
  spe.forEach((q, i) => istS.setColorAt(i, new THREE.Color('#FFFFFF')));
  // l'ordine in cui spariscono le «GTA»: sparso, ma stabile
  const ordine = spe.map((q, i) => [rg(i * 6.7 + 2.2), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); const rango = new Array(spe.length); ordine.forEach((idx, k) => { rango[idx] = k; });
  const M4 = new THREE.Matrix4(), P4 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), S4 = new THREE.Vector3();
  function scriviIst(ist, lista, fattore) {                                             // fattore(q, i) → 0..1 (1 = pieno): scala la scatola dal suo centro
    for (let i = 0; i < lista.length; i++) { const k = fattore(lista[i], i); lista[i].m.decompose(P4, Q4, S4); S4.multiplyScalar(Math.max(0.0001, k)); M4.compose(P4, Q4, S4); ist.setMatrixAt(i, M4); }
    ist.instanceMatrix.needsUpdate = true;
  }
  // --- i cestoni al centro con le scatole in piedi, il bancone, la cassa, il carrello
  const cest = new THREE.Group(); sc.add(cest);
  const bin = new THREE.Group(); sc.add(bin);
  const binSl = [];
  for (const cx of [-1.15, 0.45]) {
    bx(cest, 1.5, 0.26, 0.5, pbr('#2F6FD8', { rough: 0.6 }), cx, 0.13, 0.5); bx(cest, 1.54, 0.025, 0.54, mBordo, cx, 0.27, 0.5);
    for (let rw = 0; rw < 3; rw++) for (let i = 0; i < 14; i++) { const q = { m: new THREE.Matrix4().compose(new THREE.Vector3(cx - 0.7 + i * 0.1 + 0.05, 0.2 + 0.07 + 0.02, 0.5 - 0.15 + rw * 0.15 + 0.012 * (rg(i + rw * 9 + cx) - 0.5)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25 + (rw === 0 ? -0.1 : 0), 0, (rg(i * 3 + rw) - 0.5) * 0.08)), new THREE.Vector3(0.095, 0.145, 0.02)), spec: false, h: rg(i * 1.9 + rw * 5.1 + cx * 7) }; binSl.push(q); }
  }
  const istC = new THREE.InstancedMesh(geoS, matG, binSl.length); istC.castShadow = istC.receiveShadow = true; sc.add(istC);
  binSl.forEach((q, i) => istC.setColorAt(i, new THREE.Color(PAL[Math.floor(rg(i * 3.3 + 9) * PAL.length)]).multiplyScalar(0.85 + 0.3 * rg(i * 4.7))));
  // il bancone
  const banco = new THREE.Group(); sc.add(banco);
  { const mB = pbr('#2A4F9A', { rough: 0.5, env: 0.2 }), mT = pbr('#E8E6E0', { rough: 0.4, env: 0.3 });
    bx(banco, 1.7, 0.5, 0.5, mB, 2.15, 0.25, -0.5); bx(banco, 1.78, 0.035, 0.58, mT, 2.15, 0.517, -0.5); bx(banco, 1.7, 0.06, 0.012, pbr('#F2B636', { rough: 0.5 }), 2.15, 0.36, -0.244, { ombra: false });
    // la cassa: corpo, schermo che guarda il cliente (cifre verdi), tastiera, cassetto; il lettore di carte; due sacchetti
    const cassa = new THREE.Group(); cassa.position.set(2.3, 0.535, -0.52); banco.add(cassa);
    bx(cassa, 0.26, 0.07, 0.22, pbr('#2A2D34', { rough: 0.5 }), 0, 0.035, 0); bx(cassa, 0.2, 0.012, 0.1, pbr('#585C66', { rough: 0.6 }), 0, 0.075, 0.04, { rx: 0.15 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.09), new THREE.MeshBasicMaterial({ map: carta((c, w, h) => { c.fillStyle = '#0B2A18'; c.fillRect(0, 0, w, h); c.fillStyle = '#6AFF9A'; c.font = '700 44px monospace'; c.textAlign = 'right'; c.fillText('0.00', w - 16, h / 2 + 14); c.fillRect(10, 12, 60, 6); }, 256, 160) }));
    scr.position.set(0, 0.13, -0.05); scr.rotation.x = -0.25; cassa.add(scr); bx(cassa, 0.02, 0.07, 0.02, pbr('#2A2D34'), 0, 0.1, -0.07);
    bx(banco, 0.1, 0.02, 0.07, pbr('#1E2026', { rough: 0.4 }), 2.0, 0.55, -0.35, { rx: -0.2 }); bx(banco, 0.03, 0.012, 0.025, new THREE.MeshBasicMaterial({ color: new THREE.Color('#58FF9A').multiplyScalar(1.5) }), 2.0, 0.565, -0.352, { rx: -0.2, ombra: false });
    for (let i = 0; i < 3; i++) bx(banco, 0.1, 0.13, 0.045, pbr('#F4F0E6', { rough: 0.9 }), 2.75 + 0.005 * i, 0.6, -0.55 + 0.01 * i, { ry: 0.2 * i }); }
  // il carrello a gabbia (le scatole «GTA» ritirate si impilano dentro, 12 al massimo)
  const carr = new THREE.Group(); carr.position.set(-1.3, 0, -2.1); sc.add(carr);
  { const filo = MT.ferro('#9AA0A8', 0);
    bx(carr, 0.46, 0.03, 0.36, mMet, 0, 0.09, 0);
    for (const [px, pz] of [[-0.21, -0.16], [0.21, -0.16], [-0.21, 0.16], [0.21, 0.16]]) { cil(carr, 0.012, 0.012, 0.3, filo, px, 0.255, pz, { seg: 8 }); const r = cil(carr, 0.03, 0.03, 0.02, mMet, px, 0.03, pz, { seg: 14 }); r.rotation.z = PI / 2; r.position.y = 0.03; }
    for (const y of [0.22, 0.4]) { bx(carr, 0.46, 0.012, 0.012, filo, 0, y, 0.16); bx(carr, 0.46, 0.012, 0.012, filo, 0, y, -0.16); bx(carr, 0.012, 0.012, 0.32, filo, 0.21, y, 0); bx(carr, 0.012, 0.012, 0.32, filo, -0.21, y, 0); }
    bx(carr, 0.46, 0.012, 0.012, filo, 0, 0.18, 0.16); bx(carr, 0.012, 0.3, 0.012, filo, 0, 0.255, 0.16); bx(carr, 0.012, 0.3, 0.012, filo, 0, 0.255, -0.16);
    bx(carr, 0.012, 0.012, 0.32, filo, 0.21, 0.18, 0); }
  const nCarr = 12, carrB = [];
  for (let i = 0; i < nCarr; i++) { const b = new THREE.Mesh(geoS, matS); b.castShadow = true; b.receiveShadow = true; b.scale.set(0.098, 0.15, 0.02); b.position.set(-0.17 + (i % 4) * 0.115, 0.1 + 0.075 + 0.015, -0.1 + Math.floor(i / 4) * 0.1); b.rotation.set(0, 0.0, (rg(i * 2.2) - 0.5) * 0.18); b.rotation.y = PI / 2 + (rg(i * 4.4) - 0.5) * 0.2; carr.add(b); carrB.push(b); }
  // i cartelli appesi: GIOCHI sopra il modulo centrale, NUOVI sopra i cestoni
  function cartello(testo, w, h, col, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const tx = carta((c, W2, H2) => { c.fillStyle = col; c.fillRect(0, 0, W2, H2); c.fillStyle = '#FFFFFF'; c.font = `900 ${Math.floor(H2 * 0.62)}px Sub, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, W2 / 2, H2 / 2 + 4); c.strokeStyle = '#FFFFFF'; c.lineWidth = 8; c.strokeRect(6, 6, W2 - 12, H2 - 12); }, 512, Math.round(512 * h / w));
    for (const [rz, ry] of [[0.0125, 0], [-0.0125, PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pbr('#FFFFFF', { map: tx, rough: 0.6 })); m.position.z = rz; m.rotation.y = ry; g.add(m); }
    bx(g, w, h, 0.02, pbr('#16181C'), 0, 0, 0, { ombra: false });
    for (const s of [-1, 1]) cil(g, 0.005, 0.005, HC - y - h / 2, MT.ferro('#9AA0A8', 0), s * w * 0.4, (HC - y + h / 2) / 2, 0, { seg: 6 });
    sc.add(g); return g;
  }
  cartello('GIOCHI', 1.3, 0.3, '#2F6FD8', 0.0, 1.72, -2.45); cartello('NUOVI', 0.9, 0.24, '#D83A32', -0.35, 1.62, 0.5); cartello('USATI', 0.8, 0.22, '#3E9B5A', -W + 0.5, 1.7, -1.5).rotation.y = PI / 2;
  // i manifesti generici sulla parete destra (solo colori e una parola, nessun marchio)
  for (const [i, [tit, col, z]] of [['SCONTI', ['#D83A32', '#2A1410'], 0.7], ['GIOCO', ['#2F6FD8', '#10182A'], 1.45], ['NUOVO', ['#3E9B5A', '#10241A'], 2.2]].entries()) {
    const q = quadro(0.5, 0.7, carta((c, w, h) => D.poster(c, w, h, tit, { colori: col, seme: i * 5 + 2 }), 256, 358)); q.position.set(W - 0.005, 1.15, z); q.rotation.y = -PI / 2; sc.add(q); }
  // le luci: emisfero freddo, luce di giorno dalla vetrata (con le ombre), puntini sotto i pannelli
  const { hemi, sole } = luci(sc, { hemi: [0xF2F6FF, 0x6A6458, 0.8], sole: { da: [-1.5, 2.0, 2.6], a: [0, 0.3, -1.5], k: 1.7, colore: 0xFFF2DC }, box: 4.5, ombra: 2048 });
  const pl = [[-2, -1.6], [0, -1.6], [2, -1.6], [-1.3, 0.8], [1.2, 0.8], [0, 2.0]].map(([x, z]) => punto(sc, 0xF4F8FF, 1.4, 6, [x, 1.95, z]));
  const polv = polvere(120, [-2.5, 0.3, -2.5], [2.5, 1.8, 2.0], { colore: '#FFFFFF', dim: 0.01, opacita: 0.25, vel: 0.02 }); sc.add(polv);
  const ancore = { scaffale: { p: [0, 0, -2.5], ry: PI }, scaffale_s: { p: [-1.9, 0, -2.5], ry: PI }, scaffale_d: { p: [1.9, 0, -2.5], ry: PI },
    cassa: { p: [2.3, 0, -1.05], ry: 0 }, bancone: { p: [2.1, 0, 0.1], ry: PI }, carrello: { p: [-1.3, 0, -1.7], ry: PI }, ingresso: { p: [1.4, 0, 2.5], ry: PI } };
  let ultimo = '';
  const K0 = hemi.intensity, S0 = sole.intensity;
  function update(t, { sgombero: ks = 0, vuoto: kv = 0, luce: kl = 1, gta = 1 } = {}) {
    hemi.intensity = K0 * kl; sole.intensity = S0 * kl; pl.forEach((p) => { p.intensity = 1.4 * kl; }); pannelli.forEach((l) => { l.visible = kl > 0.2; });
    const chiave = `${ks.toFixed(4)}|${kv.toFixed(4)}|${gta}`; if (chiave !== ultimo) { ultimo = chiave;
      scriviIst(istG, reg, (q) => (q.h > kv ? 1 : clamp(1 - (kv - q.h) / 0.06)));
      scriviIst(istC, binSl, (q) => (q.h > kv * 0.6 ? 1 : clamp(1 - (kv * 0.6 - q.h) / 0.06)));
      scriviIst(istS, spe, (q, i) => { const th = 0.04 + 0.86 * rango[i] / Math.max(1, spe.length - 1); return clamp(1 - (ks - th) / 0.07); });
      matS.map = gta ? texGta : texGen; matS.needsUpdate = true;
      const quanti = Math.floor(ks * 0.98 * spe.length * 12 / spe.length + 0.001);                                           // scatole nel carrello: 12 a sgombero 1
      carrB.forEach((b, i) => { const th = (i + 0.4) / nCarr * 0.92; const p = clamp((ks - th) / 0.07); b.visible = p > 0.001; b.scale.set(0.098 * p, 0.15 * p, 0.02 * p); }); void quanti; }
    polv.aggiorna(t);
  }
  update(0);
  return { scene: sc, update, ancore, carrello: carr };
}

// ================================================================== 4. LA CORTE SUPREMA (esterno)
// facciata neoclassica tutta di marmo bianco: scalinata larga di 14 gradini, otto colonne scanalate, trabeazione e frontone LISCI (nessuna scritta, nessuna statua),
// porta di bronzo, ali laterali, bandiera generica (a righe e riquadro blu), lampioni, alberi, la piazza; cielo di giorno (o di sera). Scala da pupazzetto: gradini 0,07 × 0,2, colonne alte 3,3.
// Misure: piazza z da 3,2 (piede della scalinata) a 12 · gradini z 3,2 → 0,4 (altezza 0,98 in cima) · colonne a z −0,4 (x −2,8…2,8 passo 0,8) · frontone alto fino a y 6 · porta a z −1,45.
// update(t, { ora: 'giorno' | 'sera', luce: 1, folla: 1 })
//   folla: la piccola folla sulla piazza (omini a 1,0 m) che guarda la corte; 0 la toglie
// Ancore: scalinata (a metà gradinata, guarda la piazza) · cima (sul pianerottolo tra le colonne e i gradini) · piazza (in piedi, guarda la corte; ry π)
// Macchina tipica: dalla piazza C_([0.4,0.5,8],[0,3.6,-0.5],42) → C_([0,1.9,6.6],[0,3.9,-0.5],42) (gru verso il frontone).
export async function setCorte() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0xBFD8F2);
  const marmo = MT.marmo('#FAF9F6', '#BDBBB6', 0.55, true), marmoC = MT.marmo('#F8F7F3', '#BDBBB6', 0.7, false), liscio = pbr('#F1F0EC', { rough: 0.55, env: 0.25 }), ombra = pbr('#E2E0DA', { rough: 0.7, env: 0.2 });
  const bronzo = pbr('#2E2418', { rough: 0.45, metal: 0.6, env: 0.5 }), vetri = pbr('#23303E', { rough: 0.12, metal: 0.4, env: 0.9 });
  const cieliG = fondale(cielo2([[0, '#4C8ED8'], [0.5, '#8FC0EE'], [0.85, '#D6E8F8'], [1, '#EEF4FA']], 26, 5), 60, 40), cieliS = fondale(cielo2([[0, '#2E4A86'], [0.4, '#8A6AA0'], [0.75, '#F0A070'], [1, '#FFD49A']], 10, 9), 60, 40);
  sc.add(cieliG, cieliS); sc.fog = new THREE.FogExp2(0xD6E4F2, 0.006);
  // la piazza e i prati ai lati
  const lastra = tela(512, 512, (c, w, h) => { c.fillStyle = '#B5B0A6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 172 + Math.floor(14 * rg(i * 4 + j + 11)); c.fillStyle = `rgb(${v},${v - 4},${v - 12})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } });
  lastra.repeat.set(14, 8);
  const piaz = piano(22, 12, pbr('#FFFFFF', { map: lastra, rough: 0.75, env: 0.15 })); piaz.position.set(0, 0, 6.2); sc.add(piaz);
  for (const sg of [-1, 1]) { const pr = piano(9, 24, pbr('#4E7A38', { rough: 1, env: 0.05, tex: T.lana('#4E7A38'), scala: 3, mondo: true })); pr.position.set(sg * 9.5, 0.002, 0); sc.add(pr); }
  const retro = piano(40, 30, pbr('#587F42', { rough: 1, env: 0.05 })); retro.position.set(0, -0.004, -22); sc.add(retro);
  // la scalinata: 14 gradini bianchi (con una leggera sporgenza) e le spalle laterali
  const NS = 14, GA = 0.07, GP = 0.2, Z0 = 3.2;
  for (let i = 0; i < NS; i++) { const w = 5.9 - 0.0 * i, d = GP + 0.02; bx(sc, w, GA, d, marmo, 0, GA * (i + 0.5), Z0 - GP * i - GP / 2 + 0.01); }
  bx(sc, 6.6, (NS) * GA, 2.2 + 0.6, marmo, 0, NS * GA / 2 - 0.0, -0.3 - 0.4 + 0.3 + 0.1 - 0.0, { ombra: true });   // pianerottolo pieno sotto le colonne
  for (const sg of [-1, 1]) { bx(sc, 0.5, 0.55, NS * GP + 0.3, marmo, sg * 3.2, 0.275, Z0 - NS * GP / 2 - 0.05); bx(sc, 0.56, 0.06, NS * GP + 0.36, liscio, sg * 3.2, 0.58, Z0 - NS * GP / 2 - 0.05); }
  const YP = NS * GA;                                                                         // quota del pianerottolo: 0,98
  // il corpo dell'edificio dietro il portico: muro di fondo con la porta di bronzo e due finestre alte, due ali laterali, tetto
  bx(sc, 6.6, 4.4, 0.14, liscio, 0, YP + 2.2, -1.5); bx(sc, 6.6, 0.16, 2.0, liscio, 0, YP + 0.08, -0.55, { ombra: false });
  { const d = new THREE.Group(); d.position.set(0, YP, -1.42); sc.add(d);
    bx(d, 1.0, 1.75, 0.05, bronzo, 0, 0.875, 0); bx(d, 1.2, 0.1, 0.08, liscio, 0, 1.82, 0.0); for (const sg of [-1, 1]) bx(d, 0.1, 1.8, 0.08, liscio, sg * 0.6, 0.9, 0);
    for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) bx(d, 0.4, 0.38, 0.02, pbr('#5A4628', { rough: 0.35, metal: 0.7, env: 0.8 }), sg * 0.23, 0.25 + i * 0.4, 0.04, { ombra: false });
    for (const x of [-2.1, 2.1, -1.2, 1.2]) { bx(d, 0.55, 1.5, 0.03, vetri, x * 1.0 + (Math.abs(x) < 1.5 ? (x > 0 ? 0.0 : 0.0) : 0), 1.35, 0.0); bx(d, 0.65, 0.07, 0.06, liscio, x, 2.15, 0.0); bx(d, 0.65, 0.06, 0.07, liscio, x, 0.58, 0.0); } }
  for (const sg of [-1, 1]) { bx(sc, 3.8, 3.9, 5.0, liscio, sg * 5.0, YP + 1.95, -3.6); bx(sc, 3.95, 0.14, 5.15, marmo, sg * 5.0, YP + 3.97, -3.6); bx(sc, 3.9, 0.1, 0.1, marmo, sg * 5.0, YP + 3.8, -1.06);
    for (let k = 0; k < 5; k++) bx(sc, 0.2, 3.7, 0.1, marmo, sg * 5.0 + (k - 2) * 0.85, YP + 1.85, -1.07);
    for (let k = 0; k < 4; k++) { const wx = sg * 5.0 + (k - 1.5) * 0.85; bx(sc, 0.5, 1.5, 0.03, vetri, wx, YP + 1.9, -1.08, { ombra: false }); bx(sc, 0.58, 0.06, 0.07, marmo, wx, YP + 2.68, -1.07); bx(sc, 0.58, 0.05, 0.08, marmo, wx, YP + 1.13, -1.06); } }
  bx(sc, 7.0, 0.3, 5.2, ombra, 0, YP + 4.8, -3.7);
  bx(sc, 8.6, 5.5, 7.0, liscio, 0, YP + 2.75, -5.9);
  // le colonne: otto, scanalate (16 scanalature), con base e capitello; trabeazione liscia e frontone liscio
  const geoCol = (() => { const sh = new THREE.Shape(), F = 16, N = F * 5, R = 0.2; for (let i = 0; i <= N; i++) { const a = i / N * 2 * PI, r = R * (1 - 0.05 * (0.5 + 0.5 * Math.cos(a * F))); if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false, steps: 1 }); g.rotateX(-PI / 2); return g; })();
  for (let k = 0; k < 8; k++) {
    const x = -2.8 + k * 0.8, col = new THREE.Group(); col.position.set(x, YP, -0.4); sc.add(col);
    const fusto = new THREE.Mesh(geoCol, marmoC); fusto.position.y = 0.16; fusto.castShadow = true; fusto.receiveShadow = true; col.add(fusto);
    bx(col, 0.56, 0.06, 0.56, marmo, 0, 0.03, 0); cil(col, 0.27, 0.25, 0.1, marmo, 0, 0.11, 0, { seg: 28 }); cil(col, 0.21, 0.27, 0.1, marmo, 0, 3.16 + 0.05, 0, { seg: 28 });
    bx(col, 0.6, 0.07, 0.6, marmo, 0, 3.3, 0); for (let q = 0; q < 8; q++) { const a = q / 8 * 2 * PI; bx(col, 0.07, 0.12, 0.07, marmo, Math.cos(a) * 0.2, 3.2, Math.sin(a) * 0.2, { ombra: false }); } }
  const YT = YP + 3.37;
  bx(sc, 6.5, 0.26, 0.64, marmo, 0, YT + 0.13, -0.4); bx(sc, 6.5, 0.34, 0.6, liscio, 0, YT + 0.26 + 0.17, -0.4); bx(sc, 6.74, 0.12, 0.82, marmo, 0, YT + 0.26 + 0.34 + 0.06, -0.4); bx(sc, 6.86, 0.05, 0.88, marmo, 0, YT + 0.26 + 0.34 + 0.145, -0.4);
  const YF = YT + 0.26 + 0.34 + 0.17, ZF2 = -0.4 + 0.44;
  { const sh = new THREE.Shape(); sh.moveTo(-3.43, 0); sh.lineTo(3.43, 0); sh.lineTo(0, 1.0); sh.closePath();
    const frontone = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }), marmo); frontone.position.set(0, YF, ZF2 - 0.8); frontone.castShadow = true; frontone.receiveShadow = true; sc.add(frontone);
    const sh2 = new THREE.Shape(); sh2.moveTo(-2.9, 0.1); sh2.lineTo(2.9, 0.1); sh2.lineTo(0, 0.86); sh2.closePath();
    const timpano = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.02, bevelEnabled: false }), ombra); timpano.position.set(0, YF, ZF2 + 0.002); timpano.receiveShadow = true; sc.add(timpano); }
  // la bandiera (generica), i lampioni, gli alberi
  const band = bandiera('a', { w: 1.1, h: 0.62, alt: 3.6, lato: 1 }); band.position.set(3.8, 0, 2.6); sc.add(band);
  for (const sg of [-1, 1]) { const l = new THREE.Group(); l.position.set(sg * 3.7, 0, 3.6); sc.add(l); cil(l, 0.03, 0.04, 1.6, bronzo, 0, 0.8, 0, { seg: 10 }); cil(l, 0.07, 0.05, 0.1, bronzo, 0, 0.05, 0, { seg: 12 });
    bx(l, 0.16, 0.22, 0.16, new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF2C8').multiplyScalar(1.1) }), 0, 1.72, 0, { ombra: false }); bx(l, 0.22, 0.04, 0.22, bronzo, 0, 1.85, 0); }
  const verde = (c) => pbr(c, { rough: 1, env: 0.05 });
  for (const [x, z, k] of [[-6.2, 2.0, 1.2], [6.4, 1.0, 1.0], [-7.6, 5.0, 1.1], [7.8, 4.5, 1.3], [-5.6, -1.0, 1.0]]) { const a = new THREE.Group(); a.position.set(x, 0, z); a.scale.setScalar(k); sc.add(a);
    cil(a, 0.07, 0.1, 1.0, pbr('#5A4028', { rough: 1 }), 0, 0.5, 0, { seg: 8 }); for (const [dx, dy, dz, r, c] of [[0, 1.35, 0, 0.62, '#3E7A2E'], [0.32, 1.1, 0.1, 0.44, '#4A8A34'], [-0.3, 1.15, -0.1, 0.46, '#356E28'], [0.05, 1.78, 0.05, 0.4, '#4E8E38']]) { const f = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), verde(c)); f.position.set(dx, dy, dz); f.castShadow = true; f.receiveShadow = true; a.add(f); } }
  for (const sg of [-1, 1]) for (const z of [2.2, 0.9]) { const sie = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), verde('#3E7A2E')); sie.scale.set(1.1, 0.75, 1.1); sie.position.set(sg * 3.75, 0.2, z); sie.castShadow = true; sc.add(sie); }
  // la piccola folla sulla piazza (omini che guardano la corte)
  const gente = await folla(postiFolla(-2.6, 2.6, 5.0, 7.6, 0.55, 0, 0, 6), { scala: 1.0, telefoni: 0, buio: 1.0 }); sc.add(gente);
  // le luci: cielo, sole da sinistra (ombre lunghe delle colonne sui gradini)
  const { hemi, sole } = luci(sc, { hemi: [0xCFE2FF, 0x8A8478, 0.9], sole: { da: [-7.5, 9.0, 8.5], a: [0, 1.5, -0.5], k: 2.6, colore: 0xFFF7EA }, box: 10, ombra: 4096 });
  const KH = hemi.intensity, KS = sole.intensity;
  const ancore = { scalinata: { p: [0, GA * 7, Z0 - GP * 7], ry: PI }, cima: { p: [0, YP, 0.2], ry: PI }, piazza: { p: [0, 0, 4.4], ry: PI } };
  function update(t, { ora = 'giorno', luce: kl = 1, folla: kf = 1 } = {}) {
    const sera = ora === 'sera'; cieliG.visible = !sera; cieliS.visible = sera;
    hemi.color.set(sera ? 0xC8B8E0 : 0xCFE2FF); hemi.intensity = KH * kl * (sera ? 0.95 : 1); sole.color.set(sera ? 0xFFB880 : 0xFFF7EA); sole.intensity = KS * kl * (sera ? 0.75 : 1);
    sole.position.set(sera ? -11 : -7.5, sera ? 3.2 : 9.0, sera ? 6.5 : 8.5); sc.fog.color.set(sera ? 0xE6B890 : 0xD6E4F2); sc.background.set(sera ? 0xE8B890 : 0xBFD8F2);
    gente.visible = kf > 0.01; band.sventola(t); if (kf > 0.01) gente.aggiorna(t, { salta: 0, braccia: 0.0, telefoni: 0, ondeggia: 0.25 });
  }
  update(0);
  return { scene: sc, update, ancore };
}

// ================================================================== 5. OGGETTI DA TAVOLO del gruppo B (base a y = 0, scala da pupazzetto: un oggetto sul tavolo è grande 0,05–0,2)
// Si usano da cap/b.js: li si crea una volta (oggetti()), li si mette in una scena con g.position e li si anima con i loro metodi.
const FN = (px, peso = 900) => M.font(px, peso, 'Sub');
function rettTondo(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const solido = (shape, depth, mat, { bevel = 0.003 } = {}) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 }), mat); m.position.z = -depth / 2; m.castShadow = true; m.receiveShadow = true; return m; };

// il lucchetto d'ottone: g.apri(k) 0 = chiuso … 1 = aperto (l'arco si alza e gira)
export function lucchetto({ colore = '#D2A93E' } = {}) {
  const g = new THREE.Group(), ot = MT.ottone(colore), nero = pbr('#101014', { rough: 0.6 });
  const corpo = solido(rettTondo(0.1, 0.082, 0.018), 0.032, ot); corpo.position.y = 0.041; g.add(corpo);
  const piastra = solido(rettTondo(0.076, 0.056, 0.012), 0.004, MT.ottone('#B88E2E'), { bevel: 0.001 }); piastra.position.set(0, 0.041, 0.0215); g.add(piastra);
  const buco = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.003, 20), nero); buco.rotation.x = PI / 2; buco.position.set(0, 0.049, 0.0245); g.add(buco);
  const fessura = bx(g, 0.0045, 0.02, 0.003, nero, 0, 0.034, 0.0245, { ombra: false });
  const arco = new THREE.Group(); arco.position.set(0.03, 0.082, 0); g.add(arco);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0085, 12, 28, PI), ot); tor.position.set(-0.03, 0, 0); tor.castShadow = true; arco.add(tor);
  for (const sx of [-0.06, 0]) cil(arco, 0.0085, 0.0085, 0.024, ot, sx, -0.01, 0, { seg: 12 });
  g.apri = (k) => { const a = M.E.outCubic(clamp(k / 0.5)), b = M.E.inOutCubic(clamp((k - 0.35) / 0.65)); arco.position.y = 0.082 + 0.024 * a; arco.rotation.y = -PI * 0.78 * b; };
  void fessura; g.apri(0); g.larg = 0.1; g.alto = 0.082; return g;
}

// un pannello «censurato»: mosaico di quadrati colorati sfumati (nessuna immagine vera) in una cornice nera; g.mostra(k) accende i quadri a caso (0…1)
export function mosaico({ larg = 0.46, alto = 0.28, colonne = 24, righe = 14, seme = 5, px = 960 } = {}) {
  const g = new THREE.Group(), tx = telaViva(px, Math.round(px * alto / larg));
  const PAL = ['#2A0C48', '#6A1E78', '#B02A78', '#E8503E', '#F29A3A', '#FFD08A'];
  g.mostra = (k) => tx.ridisegna('m' + Math.round(clamp(k) * 40), (c, w, h) => {
    c.fillStyle = '#0B0A10'; c.fillRect(0, 0, w, h); const cw = w / colonne, ch = h / righe;
    for (let j = 0; j < righe; j++) for (let i = 0; i < colonne; i++) {
      const ordine = rg(i * 7.1 + j * 13.7 + seme); if (ordine > k * 1.05) continue;
      const v = clamp(0.5 + 0.34 * Math.sin(i * 0.37 + seme) * Math.cos(j * 0.5 - seme * 0.3) + 0.34 * Math.sin((i + j) * 0.21) + (rg(i * 3.3 + j * 9.1) - 0.5) * 0.3);
      const f = v * (PAL.length - 1), a = Math.floor(f), t = f - a; const c0 = new THREE.Color(PAL[a]), c1 = new THREE.Color(PAL[Math.min(PAL.length - 1, a + 1)]); c0.lerp(c1, t);
      c.fillStyle = '#' + c0.getHexString(); c.fillRect(i * cw + 1, j * ch + 1, cw - 2, ch - 2);
    }
  });
  g.mostra(1);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(larg, alto), new THREE.MeshBasicMaterial({ map: tx, toneMapped: true })); sc.position.z = 0.011; g.add(sc);
  const cor = pbr('#101014', { rough: 0.45, metal: 0.3 }), ot = MT.ottone('#C9A24E');
  for (const [bw, bh, x, y] of [[larg + 0.036, 0.018, 0, alto / 2 + 0.009], [larg + 0.036, 0.018, 0, -alto / 2 - 0.009], [0.018, alto, -larg / 2 - 0.009, 0], [0.018, alto, larg / 2 + 0.009, 0]]) bx(g, bw, bh, 0.026, cor, x, y, 0.008);
  bx(g, larg + 0.036, alto + 0.036, 0.01, cor, 0, 0, -0.003);
  for (const sx of [-1, 1]) bx(g, 0.012, 0.006, 0.03, ot, sx * (larg / 2 + 0.012), alto / 2 + 0.014, 0.008, { ombra: false });
  g.larg = larg; g.alto = alto; return g;
}

// il berretto della polizia (kepì): corona blu scuro, fascia nera, visiera lucida e stemma d'oro davanti (guarda +z)
export function berretto({ colore = '#1B2A4E' } = {}) {
  const g = new THREE.Group(), blu = pbr(colore, { tex: T.stoffa ? T.stoffa(colore) : null, scala: 6, rough: 0.9, env: 0.1 }), nero = pbr('#0C0C10', { rough: 0.28, metal: 0.2, env: 0.7 }), ot = MT.ottone('#D4AC48');
  const prof = [[0.0, 0.0], [0.052, 0.0], [0.053, 0.024], [0.058, 0.044], [0.06, 0.056], [0.05, 0.062], [0.0, 0.062]];
  const corona = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 36), blu); corona.castShadow = true; corona.receiveShadow = true; g.add(corona);
  cil(g, 0.0545, 0.0545, 0.012, nero, 0, 0.012, 0, { seg: 36 });
  const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.0035, 28, 1, false, -PI / 2, PI), nero); vis.scale.set(1, 1, 0.82); vis.position.set(0, 0.0095, 0.03); vis.rotation.x = 0.1; vis.castShadow = true; g.add(vis);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.003, 6), ot); stem.rotation.x = PI / 2; stem.position.set(0, 0.034, 0.0575); stem.castShadow = true; g.add(stem);
  const cen = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0035, 12), MT.ottone('#8C6A20')); cen.rotation.x = PI / 2; cen.position.set(0, 0.034, 0.0595); g.add(cen);
  g.larg = 0.12; g.alto = 0.062; return g;
}

// la candela accesa (con la sua piccola luce che vibra): g.fiamma(t, k = 1) la fa sfarfallare; k = 0 la spegne
export function candela({ seme = 1, alta = 0.07 } = {}) {
  const g = new THREE.Group(), cera = pbr('#EFE4C8', { rough: 0.6, env: 0.15 }), ot = MT.ottone('#B8902E');
  cil(g, 0.026, 0.03, 0.006, ot, 0, 0.003, 0, { seg: 24 }); cil(g, 0.0125, 0.0135, alta, cera, 0, 0.006 + alta / 2, 0, { seg: 20 });
  const tazza = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0035, 8, 22), ot); tazza.rotation.x = PI / 2; tazza.position.y = 0.007; g.add(tazza);
  cil(g, 0.0012, 0.0012, 0.008, pbr('#1A1410'), 0, 0.006 + alta + 0.004, 0, { seg: 5 });
  const fi = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 10), luce('#FFC868', 3.2)); fi.scale.set(0.8, 1.9, 0.8); fi.position.y = 0.006 + alta + 0.016; g.add(fi);
  const al = alone('#FFB05A', 0.15, 0.55); al.position.y = fi.position.y + 0.002; g.add(al);
  const pl = new THREE.PointLight(0xFFAE5A, 0.5, 1.3, 1.5); pl.position.y = fi.position.y + 0.012; g.add(pl);
  g.fiamma = (t, k = 1) => { const f = 0.82 + 0.12 * Math.sin(t * 17 + seme * 3.1) + 0.08 * Math.sin(t * 29 + seme * 1.7); fi.visible = k > 0.01; al.visible = k > 0.01; fi.scale.set(0.8 * k, 1.9 * k * (0.9 + 0.2 * f), 0.8 * k); al.material.opacity = 0.55 * f * k; pl.intensity = 0.5 * f * k; };
  g.fiamma(0); g.alto = alta + 0.03; return g;
}

// le cuffie del centralino: archetto, due padiglioni e il microfono sul lato (in piedi sui padiglioni)
export function cuffie({ colore = '#1C1C22' } = {}) {
  const g = new THREE.Group(), pl = pbr(colore, { rough: 0.45, env: 0.4 }), gom = pbr('#0E0E12', { rough: 0.8 }), ot = MT.ottone('#B8B8C0');
  const arco = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0055, 10, 36, PI), pl); arco.position.y = 0.024; arco.castShadow = true; g.add(arco);
  const cus = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0016, 6, 36, PI), ot); cus.position.set(0, 0.024, 0); cus.scale.set(0.98, 1.0, 1); cus.position.z = 0.0042; g.add(cus);
  for (const sx of [-1, 1]) { const c = new THREE.Group(); c.position.set(sx * 0.056, 0.024, 0); g.add(c);
    cil(c, 0.0235, 0.0235, 0.018, pl, 0, 0, 0, { rz: PI / 2, seg: 24 }); const imb = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0062, 10, 24), gom); imb.rotation.y = PI / 2; imb.position.x = -sx * 0.011; imb.castShadow = true; c.add(imb); }
  const cur = new THREE.CatmullRomCurve3([V(-0.0585, 0.012, 0.004), V(-0.064, -0.004, 0.026), V(-0.05, -0.012, 0.05), V(-0.024, -0.012, 0.064)]);
  const asta = new THREE.Mesh(new THREE.TubeGeometry(cur, 18, 0.0026, 8), pl); asta.castShadow = true; asta.position.y = 0.024 - 0.0; g.add(asta);
  const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.01, 4, 10), gom); mic.rotation.z = PI / 2; mic.position.set(-0.016, 0.012, 0.064); g.add(mic);
  g.larg = 0.13; g.alto = 0.084; return g;
}

// la fondina vuota: sagoma a «Γ» (il fodero lungo e stretto che scende, l'alloggiamento dell'impugnatura che sporge in alto), cuoio marrone con le cuciture,
// la bocca scura in cima (vuota), la linguetta col bottone d'ottone e un pezzo di cinturone nero dietro; sta in piedi (guarda +z)
export function fondina({ colore = '#8A5A2E' } = {}) {
  const g = new THREE.Group(), cuoio = MT.pelle(colore, 4), scuro = pbr('#0B0807', { rough: 0.9 }), cucito = pbr('#D8BC84', { rough: 0.8 }), ot = MT.ottone('#C9A24A'), nero = pbr('#17151A', { rough: 0.55, env: 0.25 });
  const L = new THREE.Shape();
  L.moveTo(-0.04, 0.012); L.quadraticCurveTo(-0.04, 0, -0.028, 0); L.lineTo(-0.012, 0); L.quadraticCurveTo(0.0, 0, 0.0, 0.012); L.lineTo(0.0, 0.07); L.lineTo(0.044, 0.07);
  L.quadraticCurveTo(0.056, 0.07, 0.056, 0.082); L.lineTo(0.056, 0.114); L.quadraticCurveTo(0.056, 0.128, 0.042, 0.128); L.lineTo(-0.028, 0.128); L.quadraticCurveTo(-0.04, 0.128, -0.04, 0.116); L.lineTo(-0.04, 0.012);
  const corpo = solido(L, 0.03, cuoio, { bevel: 0.003 }); corpo.position.y = 0; g.add(corpo);
  // cinturone nero dietro l'alloggiamento (con due ribattini)
  const cint = bx(g, 0.2, 0.034, 0.008, nero, 0.008, 0.1, -0.022, { ombra: true }); void cint; for (const sx of [-0.07, 0.09]) cil(g, 0.0045, 0.0045, 0.003, ot, sx, 0.1, -0.0175, { rx: PI / 2, seg: 10 });
  // la bocca scura in cima: la fessura vuota
  bx(g, 0.07, 0.003, 0.02, scuro, 0.011, 0.1285, 0.0, { ombra: false });
  // cuciture lungo il fodero e sull'alloggiamento (davanti)
  for (const sx of [-0.0325, -0.0075]) bx(g, 0.003, 0.05, 0.003, cucito, sx, 0.034, 0.0165, { ombra: false });
  bx(g, 0.084, 0.003, 0.003, cucito, 0.008, 0.078, 0.0165, { ombra: false });
  // la linguetta di sicurezza sul davanti, col bottone a pressione
  bx(g, 0.1, 0.016, 0.005, cuoio, 0.008, 0.108, 0.0175, { ombra: true }); const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 14), ot); bot.rotation.x = PI / 2; bot.position.set(0.034, 0.108, 0.021); bot.castShadow = true; g.add(bot);
  g.larg = 0.1; g.alto = 0.13; return g;
}

// il registratore a cassette: g.gira(t, on) fa girare le due bobine; la lucina rossa lampeggia quando on
export function registratore() {
  const g = new THREE.Group(), arg = pbr('#5E626C', { rough: 0.45, metal: 0.5, env: 0.35 }), nero = pbr('#0D0D10', { rough: 0.5 }), grigio = pbr('#33353C', { rough: 0.55, metal: 0.3 });
  bx(g, 0.17, 0.042, 0.1, arg, 0, 0.021, 0); bx(g, 0.1, 0.002, 0.056, nero, -0.018, 0.0425, -0.012, { ombra: false });
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.05), pbr('#1D2A30', { rough: 0.1, metal: 0.2, env: 1.0, trasp: 0.4 })); fin.rotation.x = -PI / 2; fin.position.set(-0.018, 0.0446, -0.012); g.add(fin);
  const bob = []; for (const sx of [-1, 1]) { const b = new THREE.Group(); b.position.set(-0.018 + sx * 0.024, 0.0452, -0.012); g.add(b);
    cil(b, 0.0125, 0.0125, 0.003, pbr('#E8E6E0', { rough: 0.6 }), 0, 0, 0, { seg: 20 }); cil(b, 0.0055, 0.0055, 0.0042, nero, 0, 0, 0, { seg: 10 }); for (let i = 0; i < 6; i++) bx(b, 0.0025, 0.0042, 0.0095, nero, Math.cos(i * PI / 3) * 0.0075, 0, Math.sin(i * PI / 3) * 0.0075, { ry: -i * PI / 3, ombra: false }); bob.push(b); }
  const nastro = bx(g, 0.05, 0.0012, 0.0035, pbr('#3A2A20', { rough: 0.5 }), -0.018, 0.0452, -0.0, { ombra: false }); void nastro;
  for (let i = 0; i < 5; i++) bx(g, 0.016, 0.01, 0.014, grigio, -0.062 + i * 0.0185, 0.045, 0.036, { ombra: false });
  for (let i = 0; i < 7; i++) bx(g, 0.0018, 0.0016, 0.05, nero, 0.063 + i * 0.0045, 0.0432, 0.0, { ombra: false });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), luce('#FF2A1E', 2.5)); led.position.set(0.07, 0.045, 0.036); g.add(led);
  g.gira = (t, on = 1) => { bob.forEach((b, i) => { b.rotation.y = -t * (i ? 3.2 : 2.4) * on; }); led.visible = on > 0 && (Math.floor(t * 2.4) % 2 === 0); };
  g.gira(0, 0); g.larg = 0.17; g.alto = 0.045; return g;
}

// l'insegna da tetto del taxi: scatola giallo chiaro con «TAXI» (scritta nostra, nessun marchio), accesa
export function insegnaTaxi({ testo = 'TAXI' } = {}) {
  const g = new THREE.Group(), tx = carta((c, w, h) => { c.fillStyle = '#F4D24A'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(120,80,0,0.25)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#17140E'; c.font = FN(h * 0.62); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, w / 2, h * 0.54); c.fillRect(0, 0, w, h * 0.06); c.fillRect(0, h * 0.94, w, h * 0.06); }, 512, 150);
  const lato = pbr('#F2CD42', { rough: 0.4, emissivo: '#F2CD42', emK: 0.6 }), fr = new THREE.MeshBasicMaterial({ map: tx, toneMapped: true }); fr.color.setScalar(1.25);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.046, 0.054), [lato, lato, pbr('#F7E08A', { rough: 0.4 }), pbr('#8A6A18', { rough: 0.6 }), fr, fr]); m.position.y = 0.036; m.castShadow = true; g.add(m);
  bx(g, 0.16, 0.012, 0.058, pbr('#1A1A1E', { rough: 0.5, metal: 0.4 }), 0, 0.007, 0); for (const sx of [-0.06, 0.06]) bx(g, 0.014, 0.014, 0.05, pbr('#222226', { rough: 0.7 }), sx, 0.0, 0, { ombra: false });
  g.larg = 0.16; g.alto = 0.06; return g;
}

// un segnale di STOP su un piedino (generico: ottagono rosso col bordo bianco)
export function segnaleStop({ alto = 0.2, r = 0.09, testo = 'STOP' } = {}) {
  const g = new THREE.Group(), tx = carta((c, w, h) => { c.fillStyle = '#C8201C'; c.fillRect(0, 0, w, h); c.strokeStyle = '#F4F0E6'; c.lineWidth = w * 0.035; c.beginPath(); c.arc(w / 2, h / 2, w * 0.41, 0, 7); c.stroke();
    c.fillStyle = '#F4F0E6'; c.font = FN(w * 0.27); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, w / 2, h / 2 + 3); }, 256, 256);
  const fr = pbr('#FFFFFF', { map: tx, rough: 0.4, env: 0.5 }), re = pbr('#8A1612', { rough: 0.5 });
  const sh8 = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4, x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh8.lineTo(x, y); else sh8.moveTo(x, y); } sh8.closePath();
  const corpo = new THREE.Mesh(new THREE.ExtrudeGeometry(sh8, { depth: 0.008, bevelEnabled: false }), re); corpo.position.set(0, alto, -0.004); corpo.castShadow = true; g.add(corpo);
  const fronte = new THREE.Mesh(new THREE.ShapeGeometry(sh8), fr); { const uv = fronte.geometry.attributes.uv, p = fronte.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * r), 0.5 + p.getY(i) / (2 * r)); }
  fronte.position.set(0, alto, 0.0045); g.add(fronte);
  cil(g, 0.006, 0.006, alto, pbr('#5A5C62', { rough: 0.4, metal: 0.6 }), 0, alto / 2, -0.006, { seg: 8 }); cil(g, 0.045, 0.05, 0.008, pbr('#2A2A2E', { rough: 0.6, metal: 0.4 }), 0, 0.004, -0.006, { seg: 18 });
  g.alto = alto + r; g.larg = r * 2; return g;
}

// il bollino della classificazione: una piastra in piedi che gira attorno al proprio asse: g.volta(k) 0 = «17+» … 1 = «ADULTI» (generico: niente marchi)
export function adesivo({ davanti = '17+', dietro = 'ADULTI' } = {}) {
  const g = new THREE.Group(), faccia = (testo, fondo, testoCol, dim) => carta((c, w, h) => { c.fillStyle = '#0E0E12'; c.fillRect(0, 0, w, h); c.fillStyle = fondo; c.beginPath(); c.roundRect(w * 0.07, h * 0.06, w * 0.86, h * 0.88, w * 0.1); c.fill();
    c.strokeStyle = testoCol; c.lineWidth = w * 0.025; c.beginPath(); c.roundRect(w * 0.12, h * 0.1, w * 0.76, h * 0.8, w * 0.07); c.stroke();
    c.fillStyle = testoCol; c.font = FN(dim * h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, w / 2, h * 0.52 + 3); }, 300, 400);
  const A = pbr('#FFFFFF', { map: faccia(davanti, '#F2C23A', '#15120C', 0.34), rough: 0.35, env: 0.5 }), B = pbr('#FFFFFF', { map: faccia(dietro, '#B0201C', '#F4F0E6', dietro.length > 5 ? 0.125 : 0.3), rough: 0.35, env: 0.5 }), lato = pbr('#101014', { rough: 0.6 });
  const piastra = new THREE.Group(); piastra.position.y = 0.125; g.add(piastra);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.01), [lato, lato, lato, lato, A, B]); m.castShadow = true; m.receiveShadow = true; piastra.add(m);
  const ot = MT.ottone('#B8B8C0'); cil(g, 0.004, 0.004, 0.05, ot, 0, 0.025, 0, { seg: 8 }); cil(g, 0.04, 0.045, 0.008, pbr('#222226', { rough: 0.5, metal: 0.4 }), 0, 0.004, 0, { seg: 20 }); cil(piastra, 0.005, 0.005, 0.018, ot, 0, -0.1, 0, { seg: 8 });
  g.volta = (k) => { const e = M.E.inOutCubic(clamp(k)); piastra.rotation.y = e * PI; piastra.position.y = 0.125 + 0.03 * Math.sin(clamp(k) * PI); };
  g.volta(0); g.alto = 0.23; g.larg = 0.15; return g;
}

// una cartella di cartone color nocciola, in piano sul tavolo, con la linguetta e un cartellino (etichetta = testo sul cartellino e sulla copertina)
export function cartella(etichetta = '', { colore = '#D6B574', larg = 0.15, prof = 0.21, spessore = 0.014, grossa = false } = {}) {
  const g = new THREE.Group(), cart = pbr(colore, { tex: T.carta ? T.carta(colore) : null, scala: 3, rough: 0.8, env: 0.1 });
  bx(g, larg, spessore, prof, cart, 0, spessore / 2, 0); bx(g, larg * 1.002, 0.0018, prof * 1.002, pbr('#F0EEE6', { rough: 0.9 }), 0, spessore * 0.55, 0, { ombra: false });
  const lin = bx(g, larg * 0.42, 0.0025, 0.03, cart, -larg * 0.25, spessore / 2, -prof / 2 - 0.0125); lin.position.y = spessore * 0.5;
  const tx = carta((c, w, h) => { c.fillStyle = colore; c.fillRect(0, 0, w, h); c.fillStyle = '#F4F0E4'; c.beginPath(); c.roundRect(w * 0.1, h * 0.12, w * 0.8, h * 0.28, 8); c.fill(); c.fillStyle = '#15120C'; c.font = FN(Math.min(h * 0.2, w * 0.74 / (Math.max(1, etichetta.length) * 0.66))); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(etichetta, w / 2, h * 0.27 + 3);
    c.fillStyle = 'rgba(40,30,16,0.35)'; for (let i = 0; i < 6; i++) c.fillRect(w * 0.14, h * (0.52 + i * 0.07), w * (0.72 - 0.1 * rg(i + 3)), 3); }, 300, 420);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.96, prof * 0.96), pbr('#FFFFFF', { map: tx, rough: 0.8, env: 0.1 })); top.rotation.x = -PI / 2; top.position.y = spessore + 0.0006; top.receiveShadow = true; g.add(top);
  if (grossa) bx(g, larg * 0.99, spessore * 0.0 + 0.0008, prof * 0.99, pbr('#EFEBE0', { rough: 0.9 }), 0, spessore - 0.0005, 0, { ombra: false });
  g.alto = spessore + 0.001; g.larg = larg; g.prof = prof; return g;
}

// un foglio (in piano): intestazione, righe di testo (barre grigie) che si «scrivono» con g.scrivi(k) 0…1, un sigillo e/o una sottolineatura rossa
export function foglio({ titolo = '', sotto = '', larg = 0.15, prof = 0.21, sigillo = false, righe = 12, seme = 2, px = 420 } = {}) {
  const g = new THREE.Group(), tx = telaViva(px, Math.round(px * prof / larg));
  g.scrivi = (k, rosso = 0) => tx.ridisegna(`f${Math.round(clamp(k) * 60)}|${Math.round(clamp(rosso) * 20)}`, (c, w, h) => {
    c.fillStyle = '#F3EFE4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(120,100,60,${0.04 * rg(i + seme)})`; c.fillRect(rg(i * 1.3 + seme) * w, rg(i * 2.7) * h, 2, 2); }
    c.fillStyle = '#15120C'; c.font = FN(h * 0.075); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(titolo, w / 2, h * 0.09);
    if (sotto) { c.font = FN(h * 0.04, 700); c.fillStyle = '#3A3226'; c.fillText(sotto, w / 2, h * 0.16); }
    c.fillStyle = '#1A1610'; c.fillRect(w * 0.08, h * 0.2, w * 0.84, 3);
    const tot = righe; for (let i = 0; i < tot; i++) { const q = clamp(k * tot - i), lw = w * 0.84 * (0.6 + 0.4 * rg(i * 5.1 + seme)) * q; c.fillStyle = 'rgba(30,26,18,0.7)'; c.fillRect(w * 0.08, h * (0.25 + i * 0.045), lw, h * 0.014); }
    if (rosso > 0) { c.strokeStyle = '#C8201C'; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.08, h * (0.25 + 4 * 0.045) + h * 0.03); c.lineTo(w * (0.08 + 0.84 * clamp(rosso)), h * (0.25 + 4 * 0.045) + h * 0.03); c.stroke(); }
    if (sigillo) { c.strokeStyle = 'rgba(30,50,110,0.8)'; c.lineWidth = 4; c.beginPath(); c.arc(w * 0.76, h * 0.86, w * 0.11, 0, 7); c.stroke(); c.beginPath(); c.arc(w * 0.76, h * 0.86, w * 0.075, 0, 7); c.stroke(); }
  });
  g.scrivi(1);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(larg, prof), pbr('#FFFFFF', { map: tx, rough: 0.9, env: 0.08 })); f.rotation.x = -PI / 2; f.position.y = 0.0012; f.receiveShadow = true; g.add(f);
  bx(g, larg * 0.995, 0.001, prof * 0.995, pbr('#E2DDD0', { rough: 0.9 }), 0, 0.0004, 0, { ombra: false });
  g.alto = 0.002; g.larg = larg; g.prof = prof; return g;
}

// le manette (manette d'acciaio, a terra sul tavolo): due anelli aperti con la serratura e tre maglie di catena in mezzo
export function manette() {
  const g = new THREE.Group(), cr = pbr('#6E737C', { rough: 0.42, metal: 0.68, env: 0.28 }), scuro = pbr('#1E2026', { rough: 0.5, metal: 0.6 });
  for (const [sx, ry] of [[-1, 0.6], [1, -0.5]]) { const c = new THREE.Group(); c.position.set(sx * 0.047, 0.0045, 0); c.rotation.y = ry; g.add(c);
    const an = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0048, 10, 28, PI * 1.75), cr); an.rotation.x = -PI / 2; an.position.y = 0; an.castShadow = true; c.add(an);
    bx(c, 0.017, 0.011, 0.013, cr, 0.0235 * 0 + 0.0, 0.0, -0.024 - 0.001, { ombra: true }); const d = bx(c, 0.006, 0.012, 0.004, scuro, 0.0, 0.0, -0.0328, { ombra: false }); void d; }
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0017, 8, 16), cr); l.rotation.set(i % 2 ? 0 : PI / 2, 0, 0); l.rotation.y = i % 2 ? PI / 2 : 0; l.position.set(-0.016 + i * 0.016, 0.0045, 0); l.scale.set(1.35, 1, 1); l.castShadow = true; g.add(l); }
  g.larg = 0.14; g.alto = 0.012; return g;
}

// le chiavi di un'auto: testa di plastica nera con un tasto, lama d'argento, anello (stanno in piano sul tavolo)
export function chiavi() {
  const g = new THREE.Group(), pl = pbr('#B8362A', { rough: 0.4, env: 0.4 }), arg = pbr('#C8CCD4', { rough: 0.35, metal: 0.7, env: 0.7 });
  const f = rettTondo(0.034, 0.056, 0.012); const hole = new THREE.Path(); hole.absarc(0, 0.019, 0.0058, 0, PI * 2, true); f.holes.push(hole);
  const testa = solido(f, 0.011, pl, { bevel: 0.0025 }); testa.rotation.x = -PI / 2; testa.position.set(0, 0.0065, 0.0); g.add(testa);
  const tasto = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0035, 16), pbr('#6A6C74', { rough: 0.4, metal: 0.3 })); tasto.position.set(0, 0.0135, -0.008); g.add(tasto);
  const lama = bx(g, 0.0095, 0.0028, 0.05, arg, 0, 0.0045, 0.0535, { ombra: true }); for (let i = 0; i < 6; i++) bx(g, 0.0028, 0.0029, 0.0032, arg, 0.0058, 0.0045, 0.035 + i * 0.0075, { ombra: false }); void lama;
  const anello = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0017, 8, 24), arg); anello.rotation.x = -PI / 2; anello.position.set(0, 0.0045, -0.0265 - 0.0); g.add(anello);
  g.larg = 0.034; g.alto = 0.012; return g;
}

// un calendario da tavolo che mostra un mese (solo il nome, la griglia vuota e un giorno cerchiato in rosso: nessun numero)
export function meseCal(mese = 'SETTEMBRE', { larg = 0.15, alto = 0.17, cerchiato = [3, 2] } = {}) {
  const g = new THREE.Group(), tx = carta((c, w, h) => { c.fillStyle = '#F4F0E6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E4A8A'; c.fillRect(0, 0, w, h * 0.27); c.fillStyle = '#F4F0E6'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(w * (0.12 + i * 0.108), h * 0.045, 7, 0, 7); c.fill(); }
    c.font = FN(h * 0.115); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mese, w / 2, h * 0.16);
    c.fillStyle = '#3A3A44'; c.font = FN(h * 0.05, 800); ['L', 'M', 'M', 'G', 'V', 'S', 'D'].forEach((d, i) => c.fillText(d, w * (0.1 + i * 0.133), h * 0.33));
    for (let r = 0; r < 5; r++) for (let q = 0; q < 7; q++) { c.strokeStyle = 'rgba(30,30,40,0.28)'; c.lineWidth = 2; c.strokeRect(w * (0.045 + q * 0.133), h * (0.37 + r * 0.115), w * 0.121, h * 0.105); }
    c.strokeStyle = '#C8201C'; c.lineWidth = 8; c.beginPath(); c.ellipse(w * (0.1 + cerchiato[1] * 0.133), h * (0.425 + cerchiato[0] * 0.115), w * 0.06, h * 0.052, 0, 0, 7); c.stroke(); }, 360, 420);
  const dorso = bx(g, larg, alto, 0.012, pbr('#26262E', { rough: 0.6 }), 0, alto / 2 + 0.008, -0.014, { rx: -0.2 }); dorso.castShadow = true;
  const fo = new THREE.Mesh(new THREE.PlaneGeometry(larg * 0.94, alto * 0.94), pbr('#FFFFFF', { map: tx, rough: 0.85, env: 0.1 })); fo.position.set(0, alto / 2 + 0.008, -0.0045 + 0.0); fo.rotation.x = -0.2; fo.position.z = -0.0075 + 0.0; fo.position.y += 0.0; fo.castShadow = true; g.add(fo);
  bx(g, larg * 1.05, 0.012, 0.08, pbr('#26262E', { rough: 0.5 }), 0, 0.006, -0.01);
  g.larg = larg; g.alto = alto; return g;
}

export const SETS = { tribunale: setTribunale, podio: setPodio, negozio: setNegozio, corte: setCorte };
export const TONO = { tribunale: { ombre: '#1C1410', luci: '#FFE6BE', forza: 0.1 }, podio: { ombre: '#080C18', luci: '#E8F0FF', forza: 0.12 }, negozio: { ombre: '#141A2A', luci: '#FFF2DC', forza: 0.1 }, corte: { ombre: '#2A3550', luci: '#FFF0D8', forza: 0.1 } };
export const FILL = { tribunale: 1.5, podio: 0.9, negozio: 0.8, corte: 0.3 };
export const ESPO = { tribunale: 1.1, podio: 1.15, negozio: 1.1, corte: 1.0 };
