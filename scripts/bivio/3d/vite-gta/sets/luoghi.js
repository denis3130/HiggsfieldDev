// luoghi.js: i set del video «E se fossi nato come Guè Pequeno?» (stile Senti Qua!: stanze calde piene di oggetti, luci da film).
// Le persone sono alte circa 1 m (i bambini 0,75): tavoli a 0,42, sedie a 0,26, porte a 1,3, soffitti a 2.
// Ogni set: { scene, update(t, opzioni), ...le cose che il film muove }.
import * as THREE from 'three';
import * as M from '../lib/motion.js';
import { toon } from './pupazzo.js';
import { pbr, T, polvere, raggio, alone, dipinto, tappetoOrientale, vistaNY, passatoia } from './look.js';
import * as MT from './materiali.js';
import * as D from './disegni.js';
import { V, PI, rg, sm, tela, carta, telaViva, luce, fondale, piano, cielo, box, orlo, m3, tinta, quadro, particelle, fumo, folla, postiFolla, neon } from './aiuti.js';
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
// la stanza: pavimento, muro di fondo, muri ai lati, soffitto, battiscopa; aperta verso +z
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
// una finestra nel muro (piano z = zm, centro x, y): vetro, telaio, davanzale; dietro la veduta (fuori)
function finestra(sc, { x = 0, y = 1.1, z = -2.3, w = 1.0, h = 0.9, vista = null, telaio = '#ECE6DA', ry = 0, dist = 1.6 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; sc.add(g);
  let fuori = null;
  if (vista) { fuori = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, h * 3.2), new THREE.MeshBasicMaterial({ map: vista, fog: false })); fuori.position.set(0, 0, -dist); g.add(fuori); }
  const buio = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.12 })); buio.position.z = 0.02; g.add(buio);
  const mt = MT.legno(telaio, 1.6);
  for (const [bw, bh, bx, by] of [[w + 0.12, 0.07, 0, h / 2], [w + 0.12, 0.08, 0, -h / 2], [0.07, h, -w / 2, 0], [0.07, h, w / 2, 0], [0.04, h, 0, 0], [w, 0.04, 0, h * 0.12]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), mt); b.position.set(bx, by, 0.03); b.castShadow = true; g.add(b); }
  const dav = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.04, 0.2), MT.marmo('#E8E2D6', '#B0A898', 1.2, false)); dav.position.set(0, -h / 2 - 0.03, 0.1); dav.castShadow = true; dav.receiveShadow = true; g.add(dav);
  return { g, fuori };
}
// il buco della finestra nel muro di fondo: il muro fatto a pezzi intorno al buco [x0, x1, y0, y1]
function muroBucato(sc, mat, { w, h, z, buchi, spess = 0.1 }) {
  // divide il muro in strisce verticali tra i buchi
  const xs = [-w / 2, ...buchi.flatMap((b) => [b[0], b[1]]), w / 2];
  const pezzi = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1]; if (x1 - x0 < 0.001) continue;
    const b = buchi.find((q) => Math.abs(q[0] - x0) < 1e-6 && Math.abs(q[1] - x1) < 1e-6);
    if (!b) pezzi.push([x0, x1, 0, h]); else { pezzi.push([x0, x1, 0, b[2]]); pezzi.push([x0, x1, b[3], h]); }
  }
  for (const [x0, x1, y0, y1] of pezzi) { if (y1 - y0 < 0.001) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, spess), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; m.castShadow = true; sc.add(m); }
}
// la panca semplice (seduta a quota y), legno e gambe di ferro
function panca(w = 1.2, y = 0.24, { legno = '#8A5A36', schienale = true } = {}) {
  const g = new THREE.Group(), lg = MT.legno(legno, 2), fe = MT.ferro('#2A2C30', 0.05);
  for (let i = 0; i < 3; i++) { const a = box(w, 0.025, 0.07, lg); a.position.set(0, y, -0.08 + i * 0.08); g.add(a); }
  if (schienale) for (let i = 0; i < 2; i++) { const a = box(w, 0.06, 0.022, lg); a.position.set(0, y + 0.16 + i * 0.1, -0.17); a.rotation.x = -0.12; g.add(a); }
  for (const s of [-1, 1]) { const l = box(0.04, y, 0.26, fe); l.position.set(s * (w / 2 - 0.1), y / 2, -0.02); g.add(l); if (schienale) { const b = box(0.03, 0.32, 0.03, fe); b.position.set(s * (w / 2 - 0.1), y + 0.13, -0.18); g.add(b); } }
  return g;
}
// il disco (custodia del CD) come oggetto 3D: copertina col solo titolo
export function cd3(titolo, o = {}) {
  const tx = carta((c, w, h) => D.disco(c, w, h, titolo, o), 512, 512);
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.125, 0.012), [pbr('#202024'), pbr('#202024'), pbr('#202024'), pbr('#202024'), pbr('#FFFFFF', { map: tx, rough: 0.25, env: 0.8 }), pbr('#16161A')]);
  b.castShadow = true; g.add(b); return g;
}
// la lampada verde da scrivania: del modello è rimasto solo il paralume, base e asta di ottone le fa il codice
async function lampadaVerde(k = 1) {
  const g = new THREE.Group(), ot = MT.ottone('#B8913E');
  g.add(await m3('lampada_banchiere', { spessore: 0.003 }));
  const base = box(0.18, 0.024, 0.12, ot); base.position.set(0, 0.012, 0); g.add(base);
  const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 12), ot); asta.position.set(0, 0.13, -0.03); asta.castShadow = true; g.add(asta);
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), ot); br.rotation.x = PI / 2; br.position.set(0, 0.25, -0.005); g.add(br);
  g.scale.setScalar(k); return g;
}
// la lampada da comodino: del modello è rimasto il paralume, il piede tornito lo fa il codice
async function abatJour(k = 1, colore = '#E8D2A0') {
  const g = new THREE.Group(); g.add(await m3('abat_jour', { colore, spessore: 0.003 }));
  const pie = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.07, 0], [0.07, 0.015], [0.03, 0.03], [0.05, 0.09], [0.03, 0.15], [0.008, 0.17], [0.008, 0.28], [0, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 24), MT.porcellana('#E8DCC8'));
  pie.castShadow = true; g.add(pie); g.scale.setScalar(k); return g;
}
// una fila di libri in piedi (i dorsi colorati della texture), larga w: altezze un po' diverse
function libriFila(w, { alto = 0.15, fondo = 0.11, seme = 1 } = {}) {
  const g = new THREE.Group(), mat = pbr('#FFFFFF', { tex: T.dorsi(), scala: [2.2, 2.2, 2.2], bump: 0.3, rough: 0.7 });
  let x = -w / 2;
  for (let i = 0; x < w / 2 - 0.02; i++) { const lw = Math.min(0.03 + 0.05 * rg(i + seme), w / 2 - x), h = alto * (0.8 + 0.25 * rg(i * 3 + seme)); const b = box(lw - 0.002, h, fondo, mat); b.position.set(x + lw / 2, h / 2, 0); if (rg(i * 7 + seme) > 0.93) { b.rotation.z = -0.2; b.position.y -= 0.005; } g.add(b); x += lw; }
  return g;
}
// il pallone da basket (arancione con le cuciture nere)
const SPICCHI = () => carta((c, w, h) => { c.fillStyle = '#D8682A'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(80,30,10,${0.15 * rg(i)})`; c.fillRect(rg(i + 1) * w, rg(i + 2) * h, 2, 2); }
  c.strokeStyle = '#1A1410'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); for (const x of [0.25, 0.75]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); }
  for (const x of [0, 0.5]) { c.beginPath(); for (let y = 0; y <= h; y += 4) c.lineTo(x * w + w * 0.12 * Math.sin(PI * y / h) + w * 0.125, y); c.stroke(); } }, 512, 256);
export function pallaBasket(r = 0.07) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), pbr('#FFFFFF', { map: SPICCHI(), rough: 0.7 })); m.castShadow = true; return m; }
// la tela dei palazzi lontani (fondali): sagome con le finestre
function palazzi(c, w, h, col, { base = 0.7, alti = 0.25, seme = 1, finestre = null } = {}) {
  for (let i = 0; i < 70; i++) {
    const x = rg(i + seme) * w, hh = h * (0.05 + alti * rg(i * 3 + seme)), ww = 30 + 70 * rg(i * 5 + seme);
    c.fillStyle = col; c.fillRect(x, h * base - hh, ww, hh);
    if (finestre) for (let yy = h * base - hh + 8; yy < h * base - 6; yy += 12) for (let xx = x + 5; xx < x + ww - 5; xx += 9) if (rg(xx * 0.7 + yy * 1.3 + seme) > 0.55) { c.fillStyle = finestre; c.fillRect(xx, yy, 4, 6); }
  }
}

// ================================================================== 1. il cortile della scuola (giorno / tramonto)
export async function setCortile() {
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xCFD8E0, 30, 90);
  const giorno = fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#5E8FC8'], [0.55, '#BFD6EA'], [0.68, '#E8E4D8'], [1, '#8A8A7A']], { nuvole: 40, colNuv: 'rgba(255,255,255,0.35)', seme: 3 }); palazzi(c, w, h, 'rgba(150,152,160,0.75)', { base: 0.69, seme: 2 }); }), 90, 60);
  const tramonto = fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#24305A'], [0.38, '#7A5A82'], [0.56, '#F08A5A'], [0.67, '#FFD08A'], [1, '#3A3028']], { nuvole: 26, colNuv: 'rgba(255,200,170,0.2)', seme: 9 }); palazzi(c, w, h, 'rgba(60,40,50,0.85)', { base: 0.69, seme: 2, finestre: 'rgba(255,200,120,0.8)' }); }), 90, 60);
  sc.add(giorno, tramonto);
  const terra = piano(90, 90, pbr('#FFFFFF', { tex: T.pietra('#8E8A84'), scala: 0.35, mondo: true, bump: 0.45, rough: 0.85 })); sc.add(terra);
  // il campo da basket: le righe bianche
  const riga = pbr('#F2F0E8', { rough: 0.8 });
  for (const [w2, d2, x, z] of [[7, 0.04, 1.5, 1.6], [7, 0.04, 1.5, -3.6], [0.04, 5.2, -2.0, -1.0], [0.04, 5.2, 5.0, -1.0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, d2), riga); m.rotation.x = -PI / 2; m.position.set(x, 0.004, z); sc.add(m); }
  { const cer = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.94, 48, 1, 0, PI), riga); cer.rotation.x = -PI / 2; cer.position.set(3.6, 0.005, -3.6); sc.add(cer); }
  // la scuola: tre piani, intonaco ocra, finestre coi telai bianchi, il portone, la scritta
  const muro = MT.intonaco('#E2B27A', 0.45, true), cornici = pbr('#F2ECE0', { rough: 0.7 });
  const corpo = box(20, 4.8, 3, muro, { orlo: 0.02 }); corpo.position.set(0, 2.4, -8); sc.add(corpo);
  { const tetto = box(20.6, 0.3, 3.6, pbr('#7A4A36', { tex: T.tegole('#8A4A30'), scala: 1.5, bump: 0.6 })); tetto.position.set(0, 4.95, -8); sc.add(tetto);
    const zocc = box(20.1, 0.6, 3.1, MT.pietra('#9A948A', 0.6, true)); zocc.position.set(0, 0.3, -8); sc.add(zocc);
    for (const y of [1.65, 3.2]) { const f = box(20.1, 0.08, 3.08, cornici); f.position.set(0, y, -8); sc.add(f); } }
  const vetroF = pbr('#38506A', { rough: 0.08, metal: 0.4, env: 1.0 });
  for (const y of [0.95, 2.45, 3.95]) for (let i = 0; i < 11; i++) {
    const x = -8.5 + i * 1.7; if (Math.abs(x) < 1.2 && y < 1.5) continue;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.85), vetroF); v.position.set(x, y + 0.05, -6.49); sc.add(v);
    for (const [bw, bh, bx, by] of [[0.82, 0.06, 0, 0.47], [0.86, 0.08, 0, -0.38], [0.06, 0.9, -0.38, 0.05], [0.06, 0.9, 0.38, 0.05], [0.04, 0.86, 0, 0.05]]) { const b = box(bw, bh, 0.06, cornici); b.position.set(x + bx, y + by, -6.47); sc.add(b); }
  }
  { const porta = box(1.3, 1.35, 0.06, MT.legno('#5A3A26', 1.4)); porta.position.set(0, 0.68, -6.48); sc.add(porta);
    for (const s of [-1, 1]) { const st = box(0.12, 1.55, 0.12, cornici); st.position.set(s * 0.72, 0.78, -6.44); sc.add(st); }
    const arch = box(1.6, 0.14, 0.14, cornici); arch.position.set(0, 1.5, -6.44); sc.add(arch);
    for (let k = 0; k < 3; k++) { const g = box(1.9 - k * 0.15, 0.06, 0.5 - k * 0.12, MT.pietra('#B8B2A6', 0.8, true)); g.position.set(0, 0.03 + k * 0.06, -6.2 + k * 0.06); sc.add(g); }
    const tx = carta((c, w, h) => { c.fillStyle = '#F4EEE0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5A3A26'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#3A2A20'; c.font = M.font(h * 0.5, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SCUOLA', w / 2, h * 0.55); }, 512, 128);
    const ins = quadro(1.6, 0.4, tx); ins.position.set(0, 1.8, -6.42); sc.add(ins); }
  // la recinzione, gli alberi, le panchine, il canestro, gli zaini, il pallone
  const rete = pbr('#4A5A4A', { rough: 0.6, metal: 0.3 });
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const p = box(0.05, 1.3, 0.05, rete); p.position.set(s * 9.5, 0.65, -6 + i * 1.6); sc.add(p); }
    const tr = box(0.03, 0.03, 13, rete); tr.position.set(s * 9.5, 1.28, 0.4); sc.add(tr);
    const tx = tela(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(70,80,70,0.9)'; c.lineWidth = 3; for (let k = -w; k < w * 2; k += 24) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); } }); tx.repeat.set(12, 1.2);
    const rr = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.25), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 })); rr.rotation.y = PI / 2; rr.position.set(s * 9.5, 0.64, 0.4); sc.add(rr); }
  for (const [x, z, k] of [[-7.5, -4.8, 1.2], [7.6, -4.6, 1.25], [-8.2, 1.5, 1.1], [8.4, 2.2, 1.15], [-12, -2, 1.4], [12.5, -1, 1.3], [-11, 6, 1.3], [12, 7, 1.4]]) {
    const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(k); a.rotation.y = x * 0.7; sc.add(a); }
  const panche = [];
  for (const [x, z, ry] of [[-3.6, -1.6, 0.25], [-5.6, 0.8, 0.9], [6.8, -0.4, -0.8]]) { const p = panca(1.2, 0.24); p.position.set(x, 0, z); p.rotation.y = ry; sc.add(p); panche.push(p); }
  const can = await m3('canestro', { spessore: 0.01 }); can.position.set(3.6, 0, -4.2); sc.add(can);
  const pallone = pallaBasket(0.07); pallone.position.set(2.4, 0.07, -1.6); sc.add(pallone);
  for (const [x, z, col] of [[-3.1, -1.25, '#C8422E'], [-4.2, -1.35, '#2E5A8A'], [-2.6, -1.1, '#E0A23A']]) { const zz = await m3('zaino', { colore: col, spessore: 0.004 }); zz.scale.setScalar(0.6); zz.position.set(x, 0, z); zz.rotation.y = x; sc.add(zz); }
  { const ces = new THREE.Group(); const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.45, 16, 1, true), MT.ferro('#3A5A3A', 0.05)); c1.position.y = 0.23; ces.add(c1); ces.position.set(-6.8, 0, -3.2); sc.add(ces); }
  const { hemi, sole } = luci(sc, { hemi: [0xDCE8F4, 0x6A5A48, 1.0], sole: { da: [-8, 12, 9], a: [0, 0, -2], k: 2.6 }, box: 12 });
  const fill = new THREE.DirectionalLight(0xFFF0E0, 0.6); fill.position.set(6, 4, 12); sc.add(fill);
  const polv = polvere(220, [-6, 0.2, -4], [6, 2.4, 3], { colore: '#FFF0D0', dim: 0.02, opacita: 0.35 }); sc.add(polv);
  function update(t, { modo = 'giorno', palla = null } = {}) {
    const tr = modo === 'tramonto';
    giorno.visible = !tr; tramonto.visible = tr;
    hemi.color.set(tr ? 0xF2B89A : 0xDCE8F4); hemi.groundColor.set(tr ? 0x3A2A30 : 0x6A5A48); hemi.intensity = tr ? 0.75 : 1.0;
    sole.color.set(tr ? 0xFFA86A : 0xFFF0DC); sole.intensity = tr ? 2.2 : 2.6; sole.position.set(tr ? -14 : -8, tr ? 4 : 12, tr ? 2 : 9);
    sc.fog.color.set(tr ? 0x8A6A6A : 0xCFD8E0); fill.intensity = tr ? 0.3 : 0.6;
    polv.material.color.set(tr ? '#FFC890' : '#FFF0D0'); polv.aggiorna(t);
    if (palla) { pallone.position.set(...palla); }
  }
  return { scene: sc, update, pallone, panche };
}

// ================================================================== 2. Milano di notte: la via con le luminarie, l'albero di Natale, la neve, l'ospedale in fondo
// (senza Natale e senza neve è anche la via della Lamborghini, nel 2017)
export async function setMilano() {
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x141A2C, 14, 60);
  sc.add(fondale(tela(2048, 1024, (c, w, h) => {
    cielo(c, w, h, [[0, '#04060E'], [0.5, '#0E1428'], [0.68, '#2A2A40'], [1, '#08080E']], { stelle: 120, seme: 4 });
    // il Duomo dipinto, lontano: le guglie
    const x0 = w * 0.47, base = h * 0.68; c.fillStyle = 'rgba(70,72,92,0.95)';
    c.fillRect(x0 - 120, base - 110, 240, 110);
    for (let i = 0; i < 15; i++) { const x = x0 - 112 + i * 16, hh = 130 + (i % 2) * 30 + (Math.abs(i - 7) < 2 ? 40 : 0); c.beginPath(); c.moveTo(x - 4, base - 100); c.lineTo(x, base - hh); c.lineTo(x + 4, base - 100); c.fill(); }
    c.beginPath(); c.moveTo(x0 - 10, base - 150); c.lineTo(x0, base - 240); c.lineTo(x0 + 10, base - 150); c.fill(); c.fillStyle = 'rgba(255,210,110,0.95)'; c.beginPath(); c.arc(x0, base - 244, 4, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,210,140,0.35)'; for (let i = 0; i < 9; i++) c.fillRect(x0 - 100 + i * 24, base - 70, 8, 22);
    palazzi(c, w, h, 'rgba(26,28,42,0.95)', { base: 0.69, alti: 0.12, seme: 6, finestre: 'rgba(255,200,120,0.7)' });
  }), 100, 70));
  const strada = piano(14, 90, pbr('#FFFFFF', { tex: T.ciottoli('#4A4A50'), scala: 0.6, mondo: true, bump: 0.6, rough: 0.35 })); strada.position.z = -20; sc.add(strada);
  const marc = pbr('#FFFFFF', { tex: T.pietra('#7A7670'), scala: 0.5, mondo: true, bump: 0.4, rough: 0.7 });
  for (const s of [-1, 1]) { const m = box(2.2, 0.08, 90, marc); m.position.set(s * 4.1, 0.04, -20); sc.add(m); }
  // i binari del tram
  for (const x of [-0.7, -0.2, 0.2, 0.7]) { const b = box(0.05, 0.012, 90, MT.ferro('#8A8C90', 0.02)); b.position.set(x, 0.006, -20); sc.add(b); }
  // i palazzi ai lati: intonaco caldo, finestre accese, balconi; le vetrine al piano terra
  const colori = ['#C8A27A', '#B88A6A', '#D8C0A0', '#A87A5A', '#C89A7A', '#D0B08A'];
  const vetrine = [];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = 2 - i * 5.2, hh = 5.2 + 1.6 * rg(i * 7 + s), x = s * 7.6;
    const b = box(5, hh, 5, MT.intonaco(colori[(i + (s > 0 ? 3 : 0)) % 6], 0.5, false), { orlo: 0.02 }); b.position.set(x, hh / 2, z); sc.add(b);
    for (let f = 0; f < 3; f++) for (let k = 0; k < 3; k++) {
      const acc = rg(i * 13 + f * 5 + k * 3 + s) > 0.45, y = 1.9 + f * 1.25, zz = z - 1.6 + k * 1.6;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.8), acc ? luce(rg(i + f + k) > 0.5 ? '#FFC870' : '#FFE0A8', 1.3) : pbr('#1A2030', { rough: 0.1, metal: 0.4, env: 0.8 }));
      win.position.set(x - s * 2.51, y, zz); win.rotation.y = -s * PI / 2; sc.add(win);
      const bal = box(0.25, 0.04, 0.9, pbr('#3A3A3E', { rough: 0.5, metal: 0.4 })); bal.position.set(x - s * 2.62, y - 0.42, zz); sc.add(bal);
    }
    const vt = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.0), luce(['#FFD8A0', '#FFE6C8', '#FFC890'][i % 3], 0.75)); vt.position.set(x - s * 2.51, 0.62, z); vt.rotation.y = -s * PI / 2; vt.userData.c0 = vt.material.color.clone(); sc.add(vt); vetrine.push(vt);
    const tenda = box(0.35, 0.06, 3.8, pbr(['#7A1E22', '#1E3A2A', '#2A2A4A'][i % 3], { tex: T.stoffa('#D0D0D0'), scala: 6 })); tenda.position.set(x - s * 2.65, 1.22, z); tenda.rotation.z = s * 0.35; sc.add(tenda);
  }
  // le luminarie: fili di lampadine da un lato all'altro
  const lampadine = [];
  { const geoL = new THREE.SphereGeometry(0.035, 8, 6); const matL = luce('#FFE2A0', 3);
    for (let k = 0; k < 8; k++) { const z = 1 - k * 5.2;
      for (let i = 0; i <= 24; i++) { const x = -5.0 + i * (10 / 24), y = 4.2 - 0.7 * Math.sin(PI * i / 24); const l = new THREE.Mesh(geoL, matL); l.position.set(x, y, z); sc.add(l); lampadine.push(l); }
      const filo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => V(-5 + i * (10 / 12), 4.2 - 0.7 * Math.sin(PI * i / 12), z))), 40, 0.008, 4), new THREE.MeshBasicMaterial({ color: 0x0A0A0C })); sc.add(filo); } }
  // la piazzetta con l'albero di Natale (luci colorate che lampeggiano, la stella)
  const albero = new THREE.Group(); albero.add(await m3('albero_natale', { spessore: 0.012 })); albero.position.set(0, 0, -12); albero.scale.setScalar(1.25); sc.add(albero);
  const palline = particelle(90, '#FFFFFF', 0.045); sc.add(palline);
  const posPall = Array.from({ length: 90 }, (_, i) => { const k = rg(i * 3.3), y = 0.5 + k * 2.5, r = 0.95 - 0.86 * k, a = rg(i * 7.1) * PI * 2; return V(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(1.25).add(V(0, 0, -12)); });
  const colP = [new THREE.Color('#FF4A3A'), new THREE.Color('#FFD040'), new THREE.Color('#5AC8FF'), new THREE.Color('#FFFFFF')];
  for (let i = 0; i < 90; i++) palline.setColorAt(i, colP[i % 4]);
  const stella = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), luce('#FFE070', 4)); stella.position.set(0, 3.122 * 1.25 + 0.06, -12); sc.add(stella); const aloneS = alone('#FFE070', 1.2, 0.6); aloneS.position.copy(stella.position); sc.add(aloneS);
  // l'ospedale in fondo: la facciata chiara, la croce verde, una finestra accesa (quella della nascita)
  const osp = new THREE.Group(); osp.position.set(0, 0, -30); sc.add(osp);
  { const f = box(12, 7, 2, MT.intonaco('#D8D4C8', 0.5, false), { orlo: 0.02 }); f.position.y = 3.5; osp.add(f);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) { const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), pbr('#1A2030', { rough: 0.1, metal: 0.4, env: 0.8 })); w2.position.set(-4.5 + k * 1.5, 1.3 + r * 1.5, 1.01); osp.add(w2); }
    const croce = new THREE.Group(); for (const [w2, h2] of [[0.9, 0.3], [0.3, 0.9]]) { const c2 = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), luce('#3AE070', 2.2)); croce.add(c2); } croce.position.set(4.5, 6.2, 1.02); osp.add(croce);
    const ac = alone('#3AE070', 1.6, 0.5); ac.position.set(4.5, 6.2, 1.3); osp.add(ac); }
  const finNascita = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), luce('#FFD890', 2.0)); finNascita.position.set(0, 1.3 + 1.5 * 2, 1.02); osp.add(finNascita);
  const aloneN = alone('#FFD890', 1.4, 0.0); aloneN.position.set(0, 4.3, 1.3); osp.add(aloneN);
  // i lampioni con l'alone
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const l = await m3('lampione', { spessore: 0.01 }); const z = 1 - i * 6.5; l.position.set(s * 3.3, 0, z); l.rotation.y = s > 0 ? -PI / 2 : PI / 2; l.scale.setScalar(0.85); sc.add(l);
    const a = alone('#FFD8A0', 1.0, 0.55); a.position.set(s * 2.53, 2.66, z); sc.add(a); const p = new THREE.PointLight(0xFFC880, 1.6, 6, 1.6); p.position.set(s * 2.53, 2.55, z); sc.add(p); }
  // la neve: che cade, e un velo sui marciapiedi
  const neve = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: 0xF4F6FF }), 1400); neve.frustumCulled = false; sc.add(neve);
  const M4 = new THREE.Matrix4();
  const velo = []; for (const s of [-1, 1]) { const v = piano(2.0, 60, pbr('#E8ECF4', { rough: 0.9, trasp: 0.55 })); v.position.set(s * 4.1, 0.085, -12); sc.add(v); velo.push(v); }
  // la Lamborghini (2017): l'auto sportiva gialla con le gomme nere
  const auto = new THREE.Group(); auto.add(await m3('sportiva', { mat: pbr('#D9A820', { rough: 0.3, metal: 0.2, env: 0.6 }), spessore: 0.008 }), await m3('sportiva_vetri', { mat: pbr('#10161E', { rough: 0.05, metal: 0.6, env: 1.2 }), spessore: 0.004 }));
  for (const [x, z] of [[-0.52, 0.9], [0.52, 0.9], [-0.52, -0.9], [0.52, -0.9]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.14, 24), pbr('#121214', { rough: 0.7 })); r.rotation.z = PI / 2; r.position.set(x * 1.04, 0.21, z); auto.add(r);
    const cerchio = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.145, 20), MT.ferro('#B8BCC4', 0.0)); cerchio.rotation.z = PI / 2; cerchio.position.copy(r.position); auto.add(cerchio); }
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.05), luce('#F0F4FF', 3)); f.position.set(s * 0.36, 0.24, 1.412); auto.add(f); const r2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.05), luce('#FF2A2A', 2.5)); r2.position.set(s * 0.36, 0.36, -1.412); r2.rotation.y = PI; auto.add(r2); }
  const fari = new THREE.SpotLight(0xF0F4FF, 0, 14, 0.5, 0.5, 1.2); fari.position.set(0, 0.3, 1.5); fari.target.position.set(0, 0, 8); auto.add(fari, fari.target);
  auto.visible = false; sc.add(auto);
  const hemi = new THREE.HemisphereLight(0x5A6A9A, 0x1A1410, 0.55); sc.add(hemi);
  const luna = new THREE.DirectionalLight(0x8FA6E0, 0.7); luna.position.set(-8, 14, 6); luna.castShadow = true; luna.shadow.mapSize.set(2048, 2048); Object.assign(luna.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 60 }); sc.add(luna);
  const caldo = new THREE.PointLight(0xFFC070, 3.0, 12, 1.4); caldo.position.set(0, 2.5, -10); sc.add(caldo);
  function update(t, { natale = true, neve: nv = true, finestra: fin = 0, auto: au = null, vetrine: kv = 1 } = {}) {
    vetrine.forEach((v) => v.material.color.copy(v.userData.c0).multiplyScalar(kv));
    lampadine.forEach((l) => { l.visible = natale; });
    albero.visible = natale; palline.visible = natale; stella.visible = natale; aloneS.visible = natale; caldo.intensity = natale ? 3.0 : 0.8;
    if (natale) for (let i = 0; i < 90; i++) { const on = Math.sin(t * (2 + rg(i) * 3) + i) > -0.2 ? 1 : 0.15; M4.makeTranslation(posPall[i].x, posPall[i].y, posPall[i].z); M4.scale(V(on, on, on)); palline.setMatrixAt(i, M4); }
    palline.instanceMatrix.needsUpdate = true;
    neve.visible = nv; velo.forEach((v) => { v.visible = nv; });
    if (nv) { for (let i = 0; i < 1400; i++) { const x = (rg(i) - 0.5) * 12, z = 4 - rg(i + 999) * 26, y = ((rg(i + 555) * 7 - t * (0.6 + 0.3 * rg(i + 3))) % 7 + 7) % 7; M4.makeTranslation(x + 0.2 * Math.sin(t + i), y, z); neve.setMatrixAt(i, M4); } neve.instanceMatrix.needsUpdate = true; }
    finNascita.material.color.set('#FFD890').multiplyScalar(0.6 + 1.8 * fin); aloneN.material.opacity = 0.7 * fin;
    auto.visible = !!au; fari.intensity = au ? 30 : 0;
    if (au) { auto.position.set(...au.pos); auto.rotation.y = au.ry ?? 0; }
  }
  return { scene: sc, update, auto, ospedale: osp };
}

// ================================================================== 3. l'ospedale: la nursery con la culla, il cartellino, la finestra con la neve
export async function setOspedale() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x060708);
  const piastrelle = pbr('#FFFFFF', { tex: { map: tela(512, 512, (c, w, h) => { c.fillStyle = '#CFE0DA'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,140,136,0.6)'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); } }) }, scala: 0.7, mondo: true, rough: 0.3, env: 0.5, bump: 0.2 });
  const st = stanza(sc, { w: 5, d: 4, h: 1.9, muri: MT.intonaco('#E4EEE8', 0.7), pav: pbr('#FFFFFF', { tex: T.marmo('#D8D6CC', '#B8B4A8'), scala: 0.8, mondo: true, rough: 0.35, env: 0.6 }) });
  for (const [w2, d2, x, z, ry] of [[5, 0.02, 0, -1.94, 0], [4, 0.02, -2.44, 0, PI / 2], [4, 0.02, 2.44, 0, PI / 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w2, 0.75, d2), piastrelle); p.position.set(x, 0.375, z); p.rotation.y = ry; p.receiveShadow = true; sc.add(p); }
  st.fondo.visible = false;
  muroBucato(sc, MT.intonaco('#E4EEE8', 0.7), { w: 5, h: 1.9, z: -2.0, buchi: [[-0.2, 0.9, 0.8, 1.6]] });
  const vistaNeve = carta((c, w, h) => { cielo(c, w, h, [[0, '#080C1C'], [0.6, '#1A2440'], [1, '#2A3050']], { stelle: 60, seme: 3 }); palazzi(c, w, h, 'rgba(20,24,40,1)', { base: 1.0, alti: 0.5, seme: 5, finestre: 'rgba(255,200,120,0.85)' });
    for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(rg(i) * w, rg(i + 3) * h, 1 + 2 * rg(i + 5), 0, 7); c.fill(); } }, 512, 512);
  finestra(sc, { x: 0.35, y: 1.2, z: -2.0, w: 1.1, h: 0.8, vista: vistaNeve, dist: 1.2 });
  // la culla con la vaschetta e il cartellino
  const culla = new THREE.Group(); culla.add(await m3('culla_ospedale', { mat: MT.ferro('#C8CCD2', 0.0), spessore: 0.004 }), await m3('vaschetta', { mat: MT.vetro('#E8F4FA', 0.45), spessore: 0.003 })); culla.position.set(0, 0, -0.5); sc.add(culla);
  const coperta = box(0.3, 0.03, 0.16, MT.lana('#BFD8F0', 6)); coperta.position.set(0, 0.5, -0.5); sc.add(coperta);
  const cartel = quadro(0.16, 0.07, carta((c, w, h) => D.cartellino(c, w, h, ['COSIMO FINI', '25 · 12 · 1980']), 512, 224)); cartel.position.set(0, 0.56, -0.392); cartel.rotation.x = -0.25; sc.add(cartel);
  // l'armadietto, la lampada, il carrello, il cartello col disegno, l'alberello sul davanzale, l'orologio
  { const a = box(0.6, 0.9, 0.35, MT.ferro('#E8ECEC', 0.0), { orlo: 0.004 }); a.position.set(-1.8, 0.45, -1.75); sc.add(a);
    const sca = box(0.62, 0.03, 0.37, pbr('#B8C0C0', { rough: 0.4, metal: 0.3 })); sca.position.set(-1.8, 0.92, -1.75); sc.add(sca);
    for (const [x, col] of [[-1.95, '#E8E4DA'], [-1.75, '#8AC0E0'], [-1.6, '#F0C8D8']]) { const b = box(0.1, 0.14, 0.1, pbr(col, { rough: 0.5 })); b.position.set(x, 1.0, -1.75); sc.add(b); } }
  { const tr = box(0.4, 0.5, 0.3, MT.ferro('#D8DCDC', 0.0), { orlo: 0.004 }); tr.position.set(1.6, 0.25, -1.6); sc.add(tr);
    const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 16), MT.vetro('#F4F4EE', 0.8)); bib.position.set(1.52, 0.55, -1.6); sc.add(bib); const tet = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 12), pbr('#D8B080', { rough: 0.5 })); tet.position.set(1.52, 0.62, -1.6); sc.add(tet);
    const ors = new THREE.Group(); for (const [r, x, y] of [[0.05, 0, 0.05], [0.04, 0, 0.13], [0.016, -0.03, 0.165], [0.016, 0.03, 0.165]]) { const sf = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), MT.lana('#C89A6A', 10)); sf.position.set(x, y, 0); ors.add(sf); } ors.position.set(1.7, 0.5, -1.62); sc.add(ors); }
  { const al = await m3('albero_natale', { spessore: 0.004 }); al.scale.setScalar(0.08); al.position.set(0.0, 0.81, -1.9); sc.add(al); }
  { const ox = carta((c, w, h) => { c.fillStyle = '#F8F6F0'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.48, 0, 7); c.fill(); c.strokeStyle = '#2A2A2E'; c.lineWidth = 10; c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2, h * 0.2); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.7, h * 0.58); c.stroke(); }, 256, 256);
    const o = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), pbr('#FFFFFF', { map: ox, rough: 0.5 })); o.position.set(-1.0, 1.55, -1.93); sc.add(o); }
  { const tx = carta((c, w, h) => { c.fillStyle = '#FFF8E8'; c.fillRect(0, 0, w, h); c.fillStyle = '#3A6A9A'; c.font = M.font(h * 0.14, 900, 'Sub'); c.textAlign = 'center'; c.fillText('NURSERY', w / 2, h * 0.2); c.fillStyle = '#E8A0B0'; c.beginPath(); c.arc(w * 0.35, h * 0.6, h * 0.15, 0, 7); c.fill(); c.fillStyle = '#90C0E8'; c.beginPath(); c.arc(w * 0.65, h * 0.6, h * 0.15, 0, 7); c.fill(); }, 384, 384);
    const q = quadro(0.4, 0.4, tx); q.position.set(-2.43, 1.3, -0.8); q.rotation.y = PI / 2; sc.add(q); }
  luci(sc, { hemi: [0xE8F0F4, 0x3A3A40, 0.55] });
  const soffitto = punto(sc, 0xF4F8FF, 3.2, 7, [0, 1.8, 0.2], true);
  const caldo = punto(sc, 0xFFD8A8, 1.6, 4, [1.6, 0.8, -1.4]);
  const luna = new THREE.DirectionalLight(0x8FA6E0, 0.9); luna.position.set(0.4, 2.2, -5); luna.target.position.set(0, 0, 0); sc.add(luna, luna.target);
  const polv = polvere(160, [-1.5, 0.2, -1.8], [1.5, 1.8, 0.8], { colore: '#F0F4FF', dim: 0.01, opacita: 0.4 }); sc.add(polv);
  return { scene: sc, update(t) { polv.aggiorna(t); }, culla, cartellino: cartel };
}

// ================================================================== 4. lo studio del papà giornalista: la scrivania con la macchina da scrivere, i libri, i giornali
export async function setStudiolo() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050505);
  const parati = pbr('#FFFFFF', { tex: T.parati('#6A5A42', '#7E6C50', 'righe'), scala: 0.7, mondo: true, bump: 0.2 });
  const st = stanza(sc, { w: 5.4, d: 4.4, h: 1.9, muri: parati, pav: MT.assi('#5A3E28', 0.7) });
  st.lati[0].visible = false;
  muroBucato({ add: (m) => { m.rotation.y = PI / 2; const x = m.position.x; m.position.set(-2.7, m.position.y, x); sc.add(m); } }, parati, { w: 4.4, h: 1.9, z: 0, buchi: [[-1.2, -0.2, 0.75, 1.55]] });
  const notte = vistaNY('notte', false, 11), giorno = vistaNY('giorno', false, 11);
  const fin = finestra(sc, { x: -2.7, y: 1.15, z: -0.7, w: 1.0, h: 0.8, vista: notte, ry: PI / 2, dist: 1.4 });
  for (const z of [-1.35, -0.05]) { const tn = await m3('tenda', { mat: MT.velluto('#5A2A22') }); tn.position.set(-2.62, 0.15, z); tn.rotation.y = PI / 2; tn.scale.set(0.6, 1.0, 1); sc.add(tn); }
  // la libreria piena sul muro di fondo
  for (const x of [-1.2, 0.3]) { const lb = await m3('libreria'); lb.position.set(x, 0, -2.0); lb.scale.setScalar(0.82); sc.add(lb);
    for (const [j, y] of [0.06, 0.44, 0.82, 1.2, 1.58].entries()) { const f = libriFila(1.1, { alto: 0.24, fondo: 0.18, seme: j * 13 + x * 7 }); f.position.set(x, y * 0.82 + 0.03, -1.98); sc.add(f); } }
  { const q = await m3('cornice', { spessore: 0.003 }); q.position.set(1.65, 1.2, -2.08); q.scale.setScalar(1.3); sc.add(q); const tl = quadro(0.52, 0.36, dipinto('paesaggio', 14)); tl.position.set(1.65, 1.2, -2.05); sc.add(tl); }
  // le pile di giornali, la scrivania, la sedia, la macchina da scrivere, la lampada verde, la tazza, il posacenere
  const giornale = carta((c, w, h) => { c.fillStyle = '#EDE8DA'; c.fillRect(0, 0, w, h); c.fillStyle = '#18161A'; c.font = M.font(h * 0.08, 900, 'Sub'); c.textAlign = 'center'; c.fillText('IL GIORNALE', w / 2, h * 0.1); c.fillStyle = 'rgba(24,22,26,0.5)'; for (let col = 0; col < 3; col++) for (let i = 0; i < 18; i++) c.fillRect(w * (0.05 + col * 0.31), h * (0.2 + i * 0.042), w * (0.27 - 0.06 * rg(i + col * 20)), h * 0.012); }, 256, 320);
  for (const [x, z, n] of [[1.9, -1.6, 7], [2.1, -1.0, 5], [-2.2, 0.8, 6]]) for (let k = 0; k < n; k++) { const g = box(0.34, 0.02, 0.42, pbr('#FFFFFF', { map: giornale, rough: 0.9 })); g.position.set(x + (rg(k + x) - 0.5) * 0.04, 0.01 + k * 0.021, z); g.rotation.y = (rg(k * 3 + z) - 0.5) * 0.3; sc.add(g); }
  const scr = await m3('scrivania'); scr.position.set(0.2, 0, -0.6); scr.scale.set(1.1, 1.0, 1.0); sc.add(scr);
  const sedia = await m3('sedia'); sedia.position.set(0.2, 0, -1.08); sedia.rotation.y = 0; sc.add(sedia);
  const macchina = new THREE.Group(); macchina.add(await m3('macchina_scrivere', { colore: '#2C3A34', metal: 0.3, rough: 0.4 }), await m3('foglio_macchina', { colore: '#F2EEE4' })); macchina.position.set(0.12, 0.43, -0.62); macchina.rotation.y = PI; macchina.scale.setScalar(1.1); sc.add(macchina);
  const lamp = await lampadaVerde(1.0); lamp.position.set(0.58, 0.425, -0.72); sc.add(lamp);
  const lampLuce = punto(sc, 0xFFD28A, 2.6, 4, [0.55, 0.62, -0.55], true);
  const aloneL = alone('#FFD28A', 0.4, 0.5); aloneL.position.set(0.58, 0.665, -0.7); sc.add(aloneL);
  { const c = await m3('carte', { spessore: 0.002 }); c.position.set(-0.25, 0.43, -0.55); c.scale.setScalar(0.8); sc.add(c);
    const tazza = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.06, 16), MT.porcellana('#F0ECE4')); tazza.position.set(-0.05, 0.46, -0.45); sc.add(tazza); }
  { const tp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), pbr('#FFFFFF', { map: tappetoOrientale('#5A1E22', 9), rough: 0.95 })); tp.rotation.x = -PI / 2; tp.position.set(0.2, 0.005, -0.4); tp.receiveShadow = true; sc.add(tp); }
  { const p2 = await m3('poltrona'); p2.position.set(1.6, -0.13 * 0.75, 0.4); p2.rotation.y = -2.2; p2.scale.setScalar(0.75); sc.add(p2); }
  { const a = await m3('attaccapanni'); a.position.set(2.3, 0, -1.4); a.scale.setScalar(0.8); sc.add(a); }
  const { hemi } = luci(sc, { hemi: [0x8A9ACA, 0x2A1C12, 0.35] });
  const lunaL = new THREE.DirectionalLight(0x8FA6E0, 1.2); lunaL.position.set(-6, 3, -0.6); lunaL.target.position.set(0.5, 0, -0.5); sc.add(lunaL, lunaL.target);
  const fill = punto(sc, 0xFFC890, 1.0, 7, [1.6, 1.6, 1.8]);
  const polv = polvere(200, [-1.0, 0.2, -1.6], [1.4, 1.7, 0.6], { colore: '#FFE6C0', dim: 0.01, opacita: 0.45 }); sc.add(polv);
  function update(t, { lampada = 1, giorno: gg = false } = {}) {
    lampLuce.intensity = 2.6 * lampada * (1 + 0.03 * Math.sin(t * 9)); aloneL.material.opacity = 0.5 * lampada;
    fin.fuori.material.map = gg ? giorno : notte; hemi.intensity = gg ? 0.7 : 0.35; lunaL.color.set(gg ? 0xFFF0D8 : 0x8FA6E0); lunaL.intensity = gg ? 2.2 : 1.2;
    polv.aggiorna(t);
  }
  return { scene: sc, update, sedia, macchina };
}

// ================================================================== 5. l'aula: la lavagna, i banchi, la luce dalle finestre
export async function setAula() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x060606);
  const muri = MT.intonaco('#E8DCC0', 0.6);
  const st = stanza(sc, { w: 7, d: 6, h: 2.0, muri, pav: pbr('#FFFFFF', { tex: T.marmo('#C8B898', '#A89878'), scala: 0.5, mondo: true, rough: 0.5, env: 0.4 }) });
  for (const [w2, d2, x, z, ry] of [[7, 0.02, 0, -2.94, 0], [6, 0.02, -3.44, 0, PI / 2], [6, 0.02, 3.44, 0, PI / 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w2, 0.6, d2), MT.intonaco('#7A9A88', 0.6)); p.position.set(x, 0.3, z); p.rotation.y = ry; sc.add(p); }
  // le finestre sul muro di sinistra (la luce entra a fasci)
  st.lati[0].visible = false;
  muroBucato({ add: (m) => { m.rotation.y = PI / 2; const x = m.position.x; m.position.set(-3.5, m.position.y, x); sc.add(m); } }, muri, { w: 6, h: 2.0, z: 0, buchi: [[-2.2, -1.2, 0.8, 1.7], [-0.4, 0.6, 0.8, 1.7], [1.4, 2.4, 0.8, 1.7]] });
  const vista = vistaNY('giorno', false, 21);
  for (const z of [-1.7, 0.1, 1.9]) finestra(sc, { x: -3.5, y: 1.25, z, w: 1.0, h: 0.9, vista, ry: PI / 2, dist: 1.0 });
  const lav = quadro(2.4, 1.0, carta((c, w, h) => D.lavagna(c, w, h), 1024, 427), { rough: 0.9 }); lav.position.set(0, 1.15, -2.93); sc.add(lav);
  { const cornice = box(2.5, 1.1, 0.03, MT.legno('#4A3020', 1.4)); cornice.position.set(0, 1.15, -2.96); sc.add(cornice); const vass = box(2.4, 0.03, 0.07, MT.legno('#4A3020', 1.4)); vass.position.set(0, 0.63, -2.9); sc.add(vass); }
  { const cart = quadro(0.9, 0.6, dipinto('paesaggio', 33)); cart.position.set(2.2, 1.2, -2.93); sc.add(cart); const orol = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), pbr('#F8F6F0', { rough: 0.5 })); orol.position.set(-2.0, 1.6, -2.93); sc.add(orol); }
  // la cattedra e i banchi (3 file da 3), coi libri e gli zaini
  const catt = box(1.2, 0.45, 0.5, MT.legno('#6A4A30', 1.4), { orlo: 0.005 }); catt.position.set(1.6, 0.225, -2.2); sc.add(catt);
  const banchi = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const x = -1.6 + k * 1.5, z = -1.0 + r * 1.2;
    const b = await m3('banco_scuola'); b.position.set(x, 0, z); sc.add(b);
    const s = await m3('sedia_scuola'); s.position.set(x, 0, z + 0.38); s.rotation.y = PI; sc.add(s);
    banchi.push({ x, z });
    if (rg(r * 3 + k) > 0.4) { const lb = box(0.16, 0.02, 0.22, pbr(['#C8422E', '#2E5A8A', '#3A7A4A'][(r + k) % 3], { rough: 0.6 })); lb.position.set(x - 0.1, 0.44, z); lb.rotation.y = 0.2; sc.add(lb); }
  }
  // il foglio con le rime (Dargen) e la penna
  const foglio = quadro(0.16, 0.2, carta((c, w, h) => { c.fillStyle = '#F6F2E8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,110,160,0.5)'; c.lineWidth = 2; for (let i = 1; i < 14; i++) { c.beginPath(); c.moveTo(0, i * h / 14); c.lineTo(w, i * h / 14); c.stroke(); } c.strokeStyle = '#1E2A5A'; c.lineWidth = 3; for (let i = 1; i < 11; i++) { c.beginPath(); let x = 10; c.moveTo(x, i * h / 14 - 5); while (x < w * (0.5 + 0.4 * rg(i))) { x += 8; c.lineTo(x, i * h / 14 - 5 - 6 * rg(x + i)); } c.stroke(); } }, 256, 320));
  foglio.rotation.x = -PI / 2; foglio.position.set(-0.1, 0.432, -1.0); sc.add(foglio);
  const { hemi, sole } = luci(sc, { hemi: [0xFFF0E0, 0x4A3A2A, 0.55], sole: { da: [-9, 6, 1.5], a: [0.5, 0, 0], k: 3.2 }, box: 5 });
  for (const z of [-1.7, 0.1, 1.9]) sc.add(raggio(V(-3.5, 1.25, z), V(-1.2, 0, z + 0.4), 1.0, { colore: '#FFE6B8', opacita: 0.16, fine: 1.6 }));
  const fill = punto(sc, 0xFFE2C0, 1.6, 9, [1.5, 1.8, 2.5]);
  const polv = polvere(300, [-3.0, 0.2, -2.6], [1.0, 1.9, 2.6], { colore: '#FFE8C0', dim: 0.011, opacita: 0.55 }); sc.add(polv);
  return { scene: sc, update(t) { polv.aggiorna(t); }, banchi, foglio };
}

// ================================================================== 6. il parchetto col muro dei graffiti (giorno; di notte per Jake che scrive «FAME»)
export async function setParco() {
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xB8C0C8, 20, 70);
  const giorno = fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#7A9CC4'], [0.55, '#C8D8E4'], [0.68, '#E4E0D4'], [1, '#6A6A5A']], { nuvole: 30, colNuv: 'rgba(255,255,255,0.3)', seme: 12 }); palazzi(c, w, h, 'rgba(140,138,140,0.85)', { base: 0.69, alti: 0.3, seme: 8 }); }), 90, 60);
  const notte = fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#04060E'], [0.55, '#101830'], [0.68, '#24243A'], [1, '#08080C']], { stelle: 150, seme: 12 }); palazzi(c, w, h, 'rgba(18,20,32,1)', { base: 0.69, alti: 0.3, seme: 8, finestre: 'rgba(255,200,120,0.85)' }); }), 90, 60);
  sc.add(giorno, notte);
  const prato = piano(80, 80, pbr('#FFFFFF', { tex: T.erba('#5A7444'), scala: 0.3, mondo: true, bump: 0.7 })); sc.add(prato);
  const vialetto = piano(5, 30, pbr('#FFFFFF', { tex: T.pietra('#9A968E'), scala: 0.5, mondo: true, bump: 0.4 })); vialetto.position.set(0, 0.005, 1); vialetto.rotation.z = 0.0; sc.add(vialetto);
  // il muro di cemento coi graffiti (vecchi, colorati) e i due posti vuoti per «IL GUERCIO» e «FAME»
  const cem = MT.pietra('#9C9890', 0.6, true);
  const muro = box(9, 1.5, 0.2, cem, { orlo: 0.01 }); muro.position.set(0, 0.75, -2.2); sc.add(muro);
  const cap = box(9.1, 0.06, 0.26, MT.pietra('#B0ACA4', 0.8, true)); cap.position.set(0, 1.52, -2.2); sc.add(cap);
  const vecchi = carta((c, w, h) => { c.clearRect(0, 0, w, h);
    const tag = [['ZERO', '#3A8ADA', 0.12, 0.3], ['K2', '#E8D23A', 0.88, 0.32], ['MI', '#3AC07A', 0.53, 0.25], ['HZ', '#B84AD8', 0.95, 0.72], ['RAP', '#F07A2A', 0.06, 0.74]];
    for (const [s, col, x, y] of tag) { c.save(); c.translate(x * w, y * h); c.rotate(-0.1 + 0.2 * rg(x * 10)); c.font = M.font(h * 0.28, 900, 'Sub'); c.textAlign = 'center'; c.lineWidth = h * 0.04; c.strokeStyle = '#141218'; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); }
    for (let i = 0; i < 30; i++) { c.strokeStyle = `rgba(20,20,24,${0.3 + 0.4 * rg(i)})`; c.lineWidth = 3; c.beginPath(); const x = rg(i + 4) * w, y = rg(i + 9) * h; c.moveTo(x, y); c.bezierCurveTo(x + 30, y - 20, x + 60, y + 20, x + 90 * rg(i), y); c.stroke(); } }, 2048, 340);
  const graf = quadro(9, 1.5, vecchi, { trasp: true }); graf.position.set(0, 0.75, -2.09); sc.add(graf);
  const guercio = telaViva(1024, 300), fame = telaViva(768, 300);
  const pGuercio = quadro(3.2, 0.95, guercio, { trasp: true }); pGuercio.position.set(-1.6, 0.85, -2.085); sc.add(pGuercio);
  const pFame = quadro(2.2, 0.85, fame, { trasp: true }); pFame.position.set(2.6, 0.85, -2.085); sc.add(pFame);
  // la panchina con lo stereo, il cestino, i lampioni, gli alberi, le bombolette per terra
  const pan = panca(1.3, 0.27); pan.position.set(0.6, 0, -0.6); sc.add(pan);
  const stereo = await m3('stereo'); stereo.position.set(0.95, 0.27, -0.62); stereo.scale.setScalar(0.9); sc.add(stereo);
  const bombolette = []; for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12), pbr(['#E8463C', '#3A8ADA', '#E8D23A', '#F2F2F2'][i], { rough: 0.3, metal: 0.4 })); b.position.set(1.9 + i * 0.07, 0.05, -1.9); b.castShadow = true; sc.add(b); bombolette.push(b); }
  for (const [x, z, k] of [[-5.5, -4.5, 1.3], [-2.4, -5.2, 1.4], [1.8, -5.0, 1.25], [5.2, -4.4, 1.35], [-7.5, 0.8, 1.2], [7.5, 1.5, 1.3]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(k); a.rotation.y = x; sc.add(a); }
  const lampioni = [];
  for (const [x, z] of [[-4.6, -1.4], [4.8, -1.2]]) { const l = await m3('lampione', { spessore: 0.01 }); l.position.set(x, 0, z); l.scale.setScalar(0.75); sc.add(l); const a = alone('#FFD8A0', 0.9, 0.6); a.position.set(x, 2.45, z + 0.7); sc.add(a); const p = punto(sc, 0xFFC880, 0, 7, [x, 2.3, z + 0.6]); lampioni.push({ a, p }); }
  { const ces = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.42, 16), MT.ferro('#3A5A3A', 0.05)); ces.position.set(-0.9, 0.21, -0.9); ces.castShadow = true; sc.add(ces); }
  const { hemi, sole } = luci(sc, { hemi: [0xDCE8F4, 0x5A6A48, 0.95], sole: { da: [7, 11, 9], a: [0, 0, -1], k: 2.5 }, box: 9 });
  const luna = new THREE.DirectionalLight(0x8FA6E0, 0); luna.position.set(-5, 9, 8); sc.add(luna);
  const torcia = new THREE.SpotLight(0xFFE8C8, 0, 6, 0.45, 0.6, 1.4); torcia.position.set(2.6, 1.9, 1.6); torcia.target.position.set(2.6, 0.8, -2.2); sc.add(torcia, torcia.target);
  function update(t, { modo = 'giorno', kGuercio = 0, kFame = 0, basso = 0 } = {}) {
    const n = modo === 'notte'; giorno.visible = !n; notte.visible = n;
    hemi.intensity = n ? 0.32 : 0.95; hemi.color.set(n ? 0x4A5A8A : 0xDCE8F4); sole.intensity = n ? 0 : 2.5; luna.intensity = n ? 0.8 : 0; sc.fog.color.set(n ? 0x0A0E1A : 0xB8C0C8);
    lampioni.forEach(({ a, p }) => { a.visible = n; p.intensity = n ? 3.5 : 0; }); torcia.intensity = n ? 6 : 0;
    guercio.ridisegna('g' + Math.round(kGuercio * 40), (c, w, h) => D.spray(c, w, h, 'IL GUERCIO', { colore: '#F2C230', k: kGuercio, seme: 5 }));
    fame.ridisegna('f' + Math.round(kFame * 40), (c, w, h) => D.spray(c, w, h, 'FAME', { colore: '#E8463C', k: kFame, seme: 8 }));
    const s = 0.9 * (1 + 0.04 * basso * Math.max(0, Math.sin(t * PI * 3.0)) ** 4); stereo.scale.setScalar(s);
  }
  return { scene: sc, update, stereo, panca: pan, bombolette };
}

// ================================================================== 7. la cameretta (ragazzo e poi giovane): letto, poster, il PC col monitor grosso, la TV vecchia, lo specchio
export async function setCameretta() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050505);
  const parati = pbr('#FFFFFF', { tex: T.parati('#4A6A8A', '#5A7A9A', 'righe'), scala: 0.8, mondo: true, bump: 0.15 });
  const st = stanza(sc, { w: 5, d: 4.2, h: 1.9, muri: parati, pav: MT.assi('#7A5A3C', 0.6) });
  st.fondo.visible = false;
  muroBucato(sc, parati, { w: 5, h: 1.9, z: -2.1, buchi: [[-1.6, -0.7, 0.8, 1.55]] });
  const vg = vistaNY('giorno', false, 3), vn = vistaNY('notte', false, 3);
  const fin = finestra(sc, { x: -1.15, y: 1.18, z: -2.1, w: 0.9, h: 0.75, vista: vn, dist: 1.3 });
  // il letto con la coperta, il comodino, i poster, la scrivania col PC, la sedia, la mensola coi CD, la TV vecchia sul mobiletto
  const letto = new THREE.Group(); { const f = await m3('letto2'); f.scale.set(0.85, 0.6, 0.75); letto.add(f); const m = await m3('materasso'); m.scale.set(0.85, 0.6, 0.75); letto.add(m);
    const cop = box(0.88, 0.06, 1.0, MT.lana('#8A2A2A', 5)); cop.position.set(0, 0.34, 0.2); letto.add(cop); const cus = box(0.5, 0.08, 0.2, MT.stoffa('#F0ECE4', { scala: 6 })); cus.position.set(0, 0.36, -0.55); letto.add(cus); }
  letto.position.set(-1.95, 0, -0.6); sc.add(letto);
  const com = await m3('comodino'); com.position.set(-2.2, 0, -1.75); com.scale.setScalar(0.65); sc.add(com);
  const abat = await abatJour(0.8); abat.position.set(-2.2, 0.39, -1.75); sc.add(abat);
  const lampL = punto(sc, 0xFFB868, 0, 4, [-2.1, 0.75, -1.5]);
  const posters = [['HIP HOP', ['#C8342A', '#1E1C24']], ['MILANO', ['#2A6ACA', '#14141C']], ['RAP', ['#E8B02A', '#2A1E14']], ['MIC CHECK', ['#3A9A5A', '#101814']]];
  for (const [i, [s, col]] of posters.entries()) { const q = quadro(0.42, 0.58, carta((c, w, h) => D.poster(c, w, h, s, { colori: col, seme: i * 7 + 1 }), 256, 354)); q.position.set(i < 2 ? -2.435 : 0.35 + (i - 2) * 0.55, 1.25, i < 2 ? -1.0 + i * 0.65 : -2.035); if (i < 2) q.rotation.y = PI / 2; sc.add(q); }
  const scr = await m3('scrivania'); scr.position.set(0.6, 0, -1.75); scr.scale.set(1.0, 1.0, 0.9); sc.add(scr);
  const crt = await m3('monitor_crt'); crt.position.set(0.45, 0.425, -1.85); crt.scale.setScalar(1.05); sc.add(crt); crt.updateMatrixWorld(true);
  const schermoPC = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.2), luce('#6AA8E8', 1.0)); schermoPC.position.copy(crt.localToWorld(V(0, 0.21, 0.097))); sc.add(schermoPC);
  const tast = await m3('tastiera'); tast.position.set(0.45, 0.425, -1.6); sc.add(tast);
  const sedia = await m3('sedia'); sedia.position.set(0.5, 0, -1.25); sedia.rotation.y = PI; sc.add(sedia);
  { const mens = box(0.9, 0.025, 0.14, MT.legno('#5A3A22', 2)); mens.position.set(1.4, 1.05, -2.0); sc.add(mens);
    for (let i = 0; i < 14; i++) { const c2 = box(0.012, 0.09, 0.09, pbr(['#C8342A', '#2A2A30', '#E8E4DC', '#2A6ACA', '#E8B02A'][i % 5], { rough: 0.3, env: 0.6 })); c2.position.set(1.04 + i * 0.03, 1.11, -2.0); sc.add(c2); } }
  const mob = box(0.6, 0.3, 0.35, MT.legno('#4A3020', 1.6), { orlo: 0.004 }); mob.position.set(1.95, 0.15, -0.3); sc.add(mob);
  const tv = await m3('tv_vecchia'); tv.position.set(1.95, 0.3, -0.3); tv.rotation.y = -PI / 2 + 0.25; tv.scale.setScalar(0.9); sc.add(tv);
  const favela = carta((c, w, h) => D.favela(c, w, h), 512, 400);
  const schermoTV = new THREE.Mesh(new THREE.PlaneGeometry(0.31 * 0.9, 0.25 * 0.9), new THREE.MeshBasicMaterial({ map: favela })); sc.add(schermoTV);
  { tv.updateMatrixWorld(true); schermoTV.position.copy(tv.localToWorld(V(-0.04, 0.2, 0.168))); schermoTV.rotation.y = tv.rotation.y; }
  const luceTV = punto(sc, 0xFFA860, 0, 4, [1.4, 0.55, -0.15]);
  // lo specchio sull'anta dell'armadio
  const arm = await m3('armadio'); arm.position.set(2.2, 0, -1.4); arm.rotation.y = -PI / 2; arm.scale.setScalar(0.85); sc.add(arm);
  const specchio = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.1), pbr('#C8D0D8', { rough: 0.04, metal: 1.0, env: 1.4 })); specchio.position.set(2.2 - 0.25, 0.85, -1.4); specchio.rotation.y = -PI / 2; sc.add(specchio);
  { const tp = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), pbr('#FFFFFF', { tex: T.lana('#3A5A7A'), scala: 6, rough: 1 })); tp.rotation.x = -PI / 2; tp.position.set(0.1, 0.004, -0.4); tp.receiveShadow = true; sc.add(tp); }
  { const pal = pallaBasket(0.07); pal.position.set(-1.2, 0.07, 0.4); sc.add(pal); }
  const { hemi, sole } = luci(sc, { hemi: [0xE8ECF4, 0x3A2A20, 0.5], sole: { da: [-1.6, 3.2, -6], a: [0, 0, 0.3], k: 2.6 }, box: 4 });
  const fill = punto(sc, 0xFFD8B0, 1.4, 7, [0.6, 1.7, 1.8]);
  const fascio = raggio(V(-1.15, 1.2, -2.1), V(-0.3, 0, -0.4), 0.9, { colore: '#FFE6B8', opacita: 0.16, fine: 1.3 }); sc.add(fascio);
  const polv = polvere(240, [-2.0, 0.2, -2.0], [1.6, 1.8, 0.8], { colore: '#FFE8C0', dim: 0.01, opacita: 0.5 }); sc.add(polv);
  function update(t, { modo = 'giorno', tv: tvOn = 0, abatjour = 0 } = {}) {
    const n = modo === 'notte'; fin.fuori.material.map = n ? vn : vg;
    hemi.intensity = n ? 0.18 : 0.5; sole.intensity = n ? 0.5 : 2.6; sole.color.set(n ? 0x7A92D0 : 0xFFE8C8); fill.intensity = n ? 0.25 : 1.4;
    fascio.visible = !n; lampL.intensity = abatjour * 2.5;
    schermoTV.material.color.setScalar(0.15 + 1.25 * tvOn); luceTV.intensity = 3.5 * tvOn * (0.9 + 0.1 * Math.sin(t * 17));
    schermoPC.material.color.set('#6AA8E8').multiplyScalar(n ? 1.4 : 0.8);
    polv.aggiorna(t);
  }
  return { scene: sc, update, specchio, letto, tv };
}

// ================================================================== 8. lo studio di registrazione: il banco, il campionatore, i giradischi, la cabina col microfono, il divano, l'insegna CLUB DOGO
export async function setStudio() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x040405);
  const spugna = pbr('#FFFFFF', { tex: { map: tela(512, 512, (c, w, h) => { c.fillStyle = '#2A2A30'; c.fillRect(0, 0, w, h); const n = 8; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * w / n, y = j * h / n, s = w / n; const g = c.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, (i + j) % 2 ? '#3A3A42' : '#202026'); g.addColorStop(1, (i + j) % 2 ? '#1A1A20' : '#34343C'); c.fillStyle = g; c.fillRect(x + 2, y + 2, s - 4, s - 4); } }) }, scala: 1.2, mondo: true, bump: 0.9, rough: 1.0 });
  const st = stanza(sc, { w: 6, d: 4.6, h: 2.0, muri: spugna, pav: pbr('#FFFFFF', { tex: T.lana('#3A3036'), scala: 4, mondo: true, rough: 1.0, bump: 0.3 }), soffitto: pbr('#1A1A1E', { rough: 1 }), battiscopa: '#141418' });
  // la cabina: la parete di vetro, la porta, dentro il microfono con l'anti-pop, le cuffie appese
  const vetroC = MT.vetro('#B8C8D8', 0.28);
  { const tel = MT.legno('#2A1E18', 1.4);
    const v = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 0.03), vetroC); v.position.set(1.85, 1.05, -1.25); sc.add(v);
    const basso = box(2.0, 0.45, 0.12, spugna); basso.position.set(1.85, 0.225, -1.25); sc.add(basso);
    for (const [w2, h2, x, y] of [[2.06, 0.06, 1.85, 1.66], [2.06, 0.06, 1.85, 0.45], [0.06, 1.25, 0.85, 1.05], [0.06, 1.25, 2.85, 1.05]]) { const b = box(w2, h2, 0.08, tel); b.position.set(x, y, -1.25); sc.add(b); } }
  const micC = await m3('microfono_asta'); micC.position.set(1.85, 0, -1.85); micC.rotation.y = PI; sc.add(micC);
  { const pop = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), pbr('#141418', { trasp: 0.7, rough: 1 })); pop.position.set(1.85, 0.86, -1.95); pop.rotation.y = PI; sc.add(pop); }
  const lampCab = punto(sc, 0xFF8A3A, 2.2, 3, [1.85, 1.6, -1.9]);
  // il banco con il mixer, il campionatore, i giradischi, le casse sugli stativi, il PC
  const banco = box(1.9, 0.06, 0.7, MT.legno('#2A2028', 1.4), { orlo: 0.004 }); banco.position.set(-0.6, 0.42, -0.5); sc.add(banco);
  for (const s of [-1, 1]) { const g = box(0.06, 0.42, 0.66, MT.legno('#1E161C', 1.4)); g.position.set(-0.6 + s * 0.9, 0.21, -0.5); sc.add(g); }
  const mixer = box(0.7, 0.03, 0.4, pbr('#FFFFFF', { map: carta((c, w, h) => { c.fillStyle = '#1A1A20'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const x = 14 + i * (w - 28) / 16; for (let k = 0; k < 4; k++) { c.fillStyle = ['#E8463C', '#E8D23A', '#3AC07A', '#3A8ADA'][k]; c.beginPath(); c.arc(x + 6, 20 + k * 22, 5, 0, 7); c.fill(); } c.fillStyle = '#5A5A62'; c.fillRect(x + 3, 120, 6, 100); c.fillStyle = '#E8E8E8'; c.fillRect(x - 1, 150 + 50 * rg(i), 14, 8); } }, 512, 256), rough: 0.4 })); mixer.position.set(-0.6, 0.465, -0.5); sc.add(mixer);
  const camp = await m3('campionatore'); camp.position.set(-1.25, 0.45, -0.66); camp.scale.setScalar(1.0); sc.add(camp);
  const gira = await m3('giradischi'); gira.position.set(0.05, 0.45, -0.66); gira.scale.setScalar(0.85); sc.add(gira);
  const piatto = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 32), pbr('#101012', { rough: 0.3, env: 0.6 })); piatto.position.set(0.05, 0.545, -0.66); sc.add(piatto);
  for (const s of [-1, 1]) { const cs = await m3('cassa'); cs.position.set(-0.6 + s * 1.2, 0, -0.75); cs.rotation.y = -s * 0.3; cs.scale.setScalar(1.0); sc.add(cs); }
  const crt = await m3('monitor_crt'); crt.position.set(-0.6, 0.45, -0.78); crt.scale.setScalar(0.9); sc.add(crt); crt.updateMatrixWorld(true);
  const schermo = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.17), new THREE.MeshBasicMaterial({ map: carta((c, w, h) => { c.fillStyle = '#0E1420'; c.fillRect(0, 0, w, h); for (let k = 0; k < 6; k++) { c.fillStyle = ['#3AC07A', '#3A8ADA', '#E8D23A', '#E8463C', '#B84AD8', '#3AC0C0'][k]; for (let i = 0; i < 18; i++) if (rg(i + k * 20) > 0.4) c.fillRect(10 + i * 13, 14 + k * 20, 11, 14); } }, 256, 160) }));
  schermo.material.color.setScalar(1.3); schermo.position.copy(crt.localToWorld(V(0, 0.21, 0.097))); sc.add(schermo);
  // il divano col tavolino, la pianta, i dischi alle pareti (dal 2007), il mappamondo (2025)
  const div = await m3('divano', { colore: '#5A2E2A' }); div.position.set(-2.4, 0, 0.6); div.rotation.y = PI / 2; div.scale.setScalar(0.95); sc.add(div);
  { const tv2 = box(0.5, 0.2, 0.32, MT.legno('#2A1E18', 1.4), { orlo: 0.004 }); tv2.position.set(-1.7, 0.1, 0.6); sc.add(tv2); }
  { const pl = await m3('palma'); pl.position.set(-2.55, 0, -1.9); pl.scale.setScalar(0.85); sc.add(pl); const vp = await m3('vaso_palma'); vp.position.set(-2.55, 0, -1.9); vp.scale.setScalar(0.85); sc.add(vp); }
  const dischi = new THREE.Group(); sc.add(dischi);
  for (let i = 0; i < 6; i++) { const q = quadro(0.32, 0.42, carta((c, w, h) => D.discoOro(c, w, h, ['DISCO D\'ORO', 'PLATINO', 'DISCO D\'ORO', 'DISCO D\'ORO', 'PLATINO', 'DISCO D\'ORO'][i], 'MILANO'), 256, 336), { rough: 0.35 }); q.position.set(2.935, 1.0 + (i % 2) * 0.5, 1.2 - Math.floor(i / 2) * 0.5); q.rotation.y = -PI / 2; dischi.add(q); }
  const globo = new THREE.Group(); { const g = await m3('globo'); globo.add(g); const sf = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), pbr('#FFFFFF', { map: dipinto('mare', 3), rough: 0.5 })); sf.position.y = 0.55; sf.rotation.z = 0.4; globo.add(sf); globo.sfera = sf; }
  globo.position.set(1.0, 0, 0.3); globo.scale.setScalar(0.9); sc.add(globo);
  const nPin = 80, pins = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 8, 6), luce('#FFD23F', 3), nPin); pins.count = 0; pins.frustumCulled = false;
  { const M4 = new THREE.Matrix4(); for (let i = 0; i < nPin; i++) { const u = rg(i * 3.7 + 1) * 2 - 1, a = rg(i * 5.3 + 2) * PI * 2, r = Math.sqrt(1 - u * u); M4.makeTranslation(r * Math.cos(a) * 0.172, u * 0.172, r * Math.sin(a) * 0.172); pins.setMatrixAt(i, M4); } }
  globo.sfera.add(pins);
  // l'insegna al neon CLUB DOGO sul muro di fondo
  const insegna = neon('CLUB DOGO', { colore: '#FF3A8A', alto: 0.32, dim: 200 }); insegna.position.set(-0.6, 1.5, -2.22); sc.add(insegna);
  const luceNeon = punto(sc, 0xFF3A8A, 0, 4, [-0.6, 1.4, -1.8]);
  // le strisce di luce viola e blu (si spengono con strisce: 0, come nello studio vuoto della fine di un'epoca)
  const strisce = [];
  for (const [x, col] of [[-2.9, '#7A3AFF'], [2.9, '#3A8AFF']]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 4.4), luce(col, 3)); s.position.set(x, 1.95, 0); sc.add(s);
    strisce.push([s, punto(sc, new THREE.Color(col).getHex(), 1.4, 5, [x * 0.85, 1.8, 0])]); }
  // il cane (dogo argentino): due pose del passo
  const dogA = await m3('dogo_A', { mat: pbr('#F4F2EC', { tex: T.lana('#F4F2EC'), scala: 30, bump: 0.15, rough: 0.8 }) }), dogB = await m3('dogo_B', { mat: pbr('#F4F2EC', { tex: T.lana('#F4F2EC'), scala: 30, bump: 0.15, rough: 0.8 }) });
  dogA.visible = dogB.visible = false; sc.add(dogA, dogB);
  luci(sc, { hemi: [0x8A8AC8, 0x2A1E28, 0.4] });
  const key = new THREE.SpotLight(0xFFE0C0, 14, 9, 0.75, 0.6, 1.3); key.position.set(0.8, 1.9, 1.6); key.target.position.set(-0.6, 0.4, -0.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; sc.add(key, key.target);
  const lampada = punto(sc, 0xFFC890, 1.6, 6, [-1.8, 1.5, 1.2]);
  const fumoS = fumo(10, [-2.5, 0.3, -2.0], [2.5, 1.8, 1.0], { colore: '#8A7AA0', dim: 1.6, opacita: 0.08, vel: 0.03 }); sc.add(fumoS);
  function update(t, { neonK = 1, cane = null, dischi: ds = false, globo: gl = false, luceCabina = 1, pins: kp = 0, strisce: ks = 1 } = {}) {
    pins.count = Math.round(clamp(kp) * nPin);
    for (const [s, l] of strisce) { s.visible = ks > 0; l.intensity = 1.4 * ks; }
    insegna.accendi((i) => { const k = typeof neonK === 'function' ? neonK(i) : neonK; return k; });
    luceNeon.intensity = 2.5 * (typeof neonK === 'function' ? neonK(4) : neonK);
    dogA.visible = dogB.visible = false;
    if (cane) { const d = Math.floor(t * 6) % 2 ? dogA : dogB; d.visible = true; d.position.set(...cane.pos); d.rotation.y = cane.ry ?? PI / 2; }
    dischi.visible = ds; globo.visible = gl; if (gl) globo.sfera.rotation.y = t * 0.5;
    piatto.rotation.y = t * 3.5; lampCab.intensity = 2.2 * luceCabina;
    fumoS.aggiorna(t);
  }
  return { scene: sc, update, micCabina: micC, divano: div };
}

// ================================================================== 9. il lavoro: il call center (a sinistra) e il magazzino (a destra, x + 20)
export async function setLavoro() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0A0A0C);
  // il call center: luce fredda dai neon, le scrivanie a file coi monitor e le cuffie, i separé
  const pav = box(9, 0.1, 7, pbr('#FFFFFF', { tex: T.lana('#5A5E66'), scala: 3, mondo: true, rough: 1 })); pav.position.set(0, -0.05, -1); sc.add(pav);
  const muro = MT.intonaco('#C8CCD0', 0.6);
  for (const [w2, d2, x, z] of [[9, 0.1, 0, -4.5], [0.1, 7, -4.5, -1], [0.1, 7, 4.5, -1]]) { const m = box(w2, 2.0, d2, muro); m.position.set(x, 1.0, z); sc.add(m); }
  const sof = box(9, 0.08, 7, pbr('#D8DCE0', { rough: 0.9 })); sof.position.set(0, 2.04, -1); sc.add(sof);
  for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.18), luce('#F0F6FF', 2.0)); n.position.set(-2.5 + (i % 2) * 5, 1.99, -2.6 + Math.floor(i / 2) * 2.4); sc.add(n); }
  const posti = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
    const x = -2.6 + k * 1.3, z = -3.2 + r * 1.3;
    const sc2 = box(1.1, 0.04, 0.5, pbr('#E8E8E4', { rough: 0.5 }), { orlo: 0.004 }); sc2.position.set(x, 0.42, z); sc.add(sc2);
    const sep = box(1.1, 0.3, 0.03, pbr('#5A7A9A', { tex: T.stoffa('#5A7A9A'), scala: 5 })); sep.position.set(x, 0.58, z - 0.25); sc.add(sep);
    const gamba = box(0.04, 0.42, 0.44, MT.ferro('#8A8C90', 0)); gamba.position.set(x - 0.5, 0.21, z); sc.add(gamba);
    const mon = box(0.3, 0.2, 0.02, pbr('#1A1A1E', { rough: 0.3 })); mon.position.set(x, 0.6, z - 0.12); sc.add(mon);
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.17), luce('#8AB8E8', 1.0)); sch.position.set(x, 0.6, z - 0.108); sc.add(sch);
    const sd = await m3('sedia', { colore: '#2A2A30' }); sd.position.set(x, 0, z + 0.4); sd.rotation.y = PI; sc.add(sd);
    posti.push([x, z]);
  }
  const cuffia = await m3('cuffia', { colore: '#1A1A1E' });
  // il magazzino: gli scaffali di metallo coi cartoni, i bancali, la luce gialla
  const mag = new THREE.Group(); mag.position.set(20, 0, 0); sc.add(mag);
  { const p2 = box(12, 0.1, 10, pbr('#FFFFFF', { tex: T.pietra('#8A8880'), scala: 0.5, mondo: true, rough: 0.7 })); p2.position.set(0, -0.05, -2); mag.add(p2);
    const m2 = box(12, 3.2, 0.2, MT.mattoni('#7A6A5A', 0.6, true)); m2.position.set(0, 1.6, -6.5); mag.add(m2);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const s = await m3('scaffale_metallo'); s.position.set(-4.5 + k * 3.0, 0, -2.8 - r * 2.2); mag.add(s);
      for (const y of [0.08, 0.68, 1.28, 1.88]) for (let q = 0; q < 3; q++) if (rg(r * 40 + k * 10 + y * 7 + q) > 0.25) { const b = await m3('scatolone'); b.position.set(-4.5 + k * 3.0 - 0.45 + q * 0.45, y + 0.018, -2.8 - r * 2.2); b.scale.set(0.85, 1.7, 1.8); b.rotation.y = (rg(q + k) - 0.5) * 0.2; mag.add(b); } }
    for (const [x, z] of [[-3, 0.6], [2.4, 0.9]]) { const pal = box(0.9, 0.1, 0.9, MT.legno('#B8946A', 2)); pal.position.set(x, 0.05, z); mag.add(pal); for (let q = 0; q < 4; q++) { const b = await m3('scatolone'); b.position.set(x - 0.2 + (q % 2) * 0.4, 0.1 + Math.floor(q / 2) * 0.374, z); b.scale.set(0.82, 1.7, 3.4); mag.add(b); } }
    for (let i = 0; i < 3; i++) { const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.12, 16, 1, true), MT.ferro('#3A3C40', 0)); lp.position.set(-3 + i * 3, 2.9, -1.5); mag.add(lp); const a = alone('#FFD890', 1.0, 0.5); a.position.set(-3 + i * 3, 2.82, -1.5); mag.add(a); const p = new THREE.PointLight(0xFFD890, 4, 7, 1.4); p.position.set(-3 + i * 3, 2.7, -1.5); mag.add(p); } }
  const scatola = await m3('scatolone'); scatola.scale.set(0.85, 1.7, 1.8); scatola.visible = false; sc.add(scatola);
  luci(sc, { hemi: [0xE8F0FF, 0x3A3A44, 0.7] });
  const key = new THREE.DirectionalLight(0xF0F4FF, 1.4); key.position.set(2, 6, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 30 }); sc.add(key);
  const key2 = new THREE.DirectionalLight(0xFFE0B0, 1.2); key2.position.set(24, 6, 6); key2.target.position.set(20, 0, -1); sc.add(key2, key2.target);
  return { scene: sc, update() {}, posti, cuffia, scatola };
}

// ================================================================== 10. l'ufficio dell'etichetta (Tanta Roba; senza scritta è la casa discografica del 2007)
export async function setUfficio() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050505);
  const muri = MT.intonaco('#E8E4DC', 0.6);
  const st = stanza(sc, { w: 6.4, d: 4.8, h: 2.0, muri, pav: pbr('#FFFFFF', { tex: T.legno('#8A6A4A', { assi: 8 }), scala: 0.5, mondo: true, rough: 0.45, env: 0.5 }) });
  st.fondo.visible = false;
  // la vetrata sul fondo con la città di giorno
  muroBucato(sc, muri, { w: 6.4, h: 2.0, z: -2.4, buchi: [[-2.6, 0.4, 0.25, 1.8]] });
  const citta = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: vistaNY('giorno', false, 17), fog: false })); citta.position.set(-1.1, 1.4, -5.5); sc.add(citta);
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.55), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.12 })); vetro.position.set(-1.1, 1.02, -2.4); sc.add(vetro);
  for (let i = 0; i <= 4; i++) { const m = box(0.04, 1.6, 0.06, MT.ferro('#2A2C30', 0)); m.position.set(-2.6 + i * 0.75, 1.02, -2.38); sc.add(m); }
  // la scritta TANTA ROBA (lettere bianche luminose) sul muro a destra del fondo
  const tanta = neon('TANTA ROBA', { colore: '#FFD23F', alto: 0.26, dim: 200 }); tanta.position.set(1.7, 1.45, -2.33); sc.add(tanta);
  // i dischi d'oro alle pareti; i tre quadri coi nomi (Salmo, Gemitaiz, MadMan)
  const oro = new THREE.Group(); sc.add(oro);
  for (let i = 0; i < 4; i++) { const q = quadro(0.34, 0.44, carta((c, w, h) => D.discoOro(c, w, h, 'DISCO D\'ORO', 'TANTA ROBA'), 256, 332), { rough: 0.35 }); q.position.set(3.135, 1.05, 1.4 - i * 0.55); q.rotation.y = -PI / 2; oro.add(q); }
  const nomi = []; for (const [i, n] of ['SALMO', 'GEMITAIZ', 'MADMAN'].entries()) { const q = quadro(0.4, 0.52, carta((c, w, h) => D.discoOro(c, w, h, n, 'TANTA ROBA'), 256, 332), { rough: 0.35 }); q.position.set(1.0 + i * 0.5, 0.88, -2.33); sc.add(q); nomi.push(q); }
  // la scrivania col contratto e la penna, le sedie, il divano, la pianta, la lampada
  const arredo = new THREE.Group(); sc.add(arredo);
  const scr = box(1.4, 0.05, 0.7, pbr('#2A2420', { tex: T.mobile('#2A2420'), scala: 2, rough: 0.72, env: 0.3 }), { orlo: 0.004 }); scr.position.set(0, 0.42, -0.4); arredo.add(scr);
  for (const s of [-1, 1]) { const g = box(0.05, 0.42, 0.66, MT.ferro('#1A1A1E', 0)); g.position.set(s * 0.65, 0.21, -0.4); arredo.add(g); }
  const contr = quadro(0.16, 0.22, carta((c, w, h) => D.contratto(c, w, h), 256, 352)); contr.rotation.x = -PI / 2; contr.position.set(0.0, 0.447, -0.3); arredo.add(contr);
  const penna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 8), pbr('#141418', { rough: 0.3, metal: 0.4 })); penna.rotation.z = PI / 2; penna.position.set(0.14, 0.452, -0.3); arredo.add(penna);
  for (const [x, z, ry] of [[-0.3, 0.2, PI], [0.3, 0.2, PI], [0, -1.0, 0]]) { const s = await m3('poltrona', { colore: '#2A2A30' }); s.position.set(x, -0.13 * 0.62, z); s.rotation.y = ry; s.scale.setScalar(0.62); arredo.add(s); }
  const div = await m3('divano', { colore: '#B8A890' }); div.position.set(-2.6, 0, 0.8); div.rotation.y = PI / 2; div.scale.setScalar(0.9); sc.add(div);
  { const pl = await m3('palma'); pl.position.set(2.7, 0, -2.0); pl.scale.setScalar(0.9); sc.add(pl); const vp = await m3('vaso_palma'); vp.position.set(2.7, 0, -2.0); vp.scale.setScalar(0.9); sc.add(vp); }
  { const tp = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.0), pbr('#FFFFFF', { tex: T.lana('#46403C'), scala: 3, rough: 1 })); tp.rotation.x = -PI / 2; tp.position.set(0, 0.004, -0.2); tp.receiveShadow = true; sc.add(tp); }
  const { hemi, sole } = luci(sc, { hemi: [0xF0F4F8, 0x4A4038, 0.75], sole: { da: [-2, 5, -9], a: [0, 0, 0.5], k: 2.5 }, box: 5 });
  const fill = punto(sc, 0xFFE8D0, 1.8, 8, [1.2, 1.8, 2.0]);
  sc.add(raggio(V(-1.1, 1.6, -2.4), V(-0.4, 0, 0.4), 2.2, { colore: '#FFF0D8', opacita: 0.1, fine: 2.8 }));
  const polv = polvere(220, [-2.5, 0.2, -2.2], [1.0, 1.9, 1.0], { colore: '#FFF0D8', dim: 0.01, opacita: 0.4 }); sc.add(polv);
  function update(t, { tanta: tr = true, nomi: kn = 0, oro: ko = true, arredo: ar = true, contratto: cp = [0.0, -0.3] } = {}) {
    arredo.visible = ar; contr.position.set(cp[0], 0.447, cp[1]);
    tanta.visible = tr; if (tr) tanta.accendi(() => 1);
    nomi.forEach((q, i) => { const k = typeof kn === 'function' ? kn(i) : kn; q.visible = k > 0.01; q.scale.setScalar(Math.max(0.001, k)); });
    oro.visible = ko; polv.aggiorna(t);
  }
  return { scene: sc, update, contratto: contr, penna };
}

// ================================================================== 11. lo scontro sui social (2017): metà blu e metà rossa, le storie che volano
export async function setVs() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x08080C);
  for (const [s, col] of [[-1, '#1E3A8A'], [1, '#8A1E2A']]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: tela(512, 512, (c, w, h) => { const g = c.createRadialGradient(w * (s < 0 ? 0.7 : 0.3), h * 0.5, 10, w / 2, h / 2, w * 0.8); g.addColorStop(0, col); g.addColorStop(1, '#06060A'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.05 + 0.1 * rg(i + s)})`; c.beginPath(); c.arc(rg(i * 3 + s) * w, rg(i * 7 + s) * h, 4 + 20 * rg(i + 9), 0, 7); c.fill(); } }) })); f.position.set(s * 7, 2, -4); sc.add(f); }
  const pav = piano(16, 10, pbr('#101014', { rough: 0.15, env: 0.9, metal: 0.2 })); sc.add(pav);
  const fulmine = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 6), luce('#FFFFFF', 2)); fulmine.position.set(0, 2, -3.9); sc.add(fulmine);
  const storie = [];
  for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; const q = quadro(0.42, 0.75, carta((c, w, h) => D.storia(c, w, h, { colore: s < 0 ? '#3A6ACA' : '#CA3A4A', seme: i, faccia: ['#E9BE97', '#DDA57A', '#F2D3B8'][i % 3] }), 256, 456), { emK: 1.0 }); sc.add(q); storie.push({ q, s, i }); }
  // i telefoni in mano
  const telefoni = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); const b = box(0.05, 0.095, 0.008, pbr('#141418', { rough: 0.3 })); g.add(b); const sc2 = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.085), luce('#E8F0FF', 1.6)); sc2.position.z = 0.0045; g.add(sc2); sc.add(g); telefoni.push(g); }
  luci(sc, { hemi: [0xE8E8F0, 0x20202A, 0.6] });
  const bl = new THREE.DirectionalLight(0x6A9AFF, 2.4); bl.position.set(-6, 4, 3); sc.add(bl); const rs = new THREE.DirectionalLight(0xFF5A6A, 2.4); rs.position.set(6, 4, 3); sc.add(rs);
  const fr = new THREE.DirectionalLight(0xFFF0E0, 1.2); fr.position.set(0, 4, 8); fr.castShadow = true; fr.shadow.mapSize.set(1024, 1024); Object.assign(fr.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sc.add(fr);
  function update(t, { k = 1 } = {}) {
    storie.forEach(({ q, s, i }) => { const f = ((t * 0.25 + rg(i)) % 1); q.position.set(s * (1.0 + 2.4 * rg(i + 3)), 0.4 + 2.2 * f, -1.2 - 1.2 * rg(i + 5)); q.rotation.set(0, -s * 0.4, 0.15 * Math.sin(t + i)); q.scale.setScalar(Math.max(0.001, k * Math.sin(PI * f) * 1.2)); });
    fulmine.scale.x = 0.6 + 0.4 * Math.abs(Math.sin(t * 13));
  }
  return { scene: sc, update, telefoni };
}

// ================================================================== 12. lo studio TV: buio, due poltrone, la luce fredda, le telecamere
export async function setTv() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x030305); sc.fog = new THREE.FogExp2(0x05060A, 0.06);
  const pav = piano(20, 20, pbr('#0E0E12', { rough: 0.12, metal: 0.3, env: 0.9 })); sc.add(pav);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.65, 0.08, 64), pbr('#18181E', { rough: 0.25, env: 0.8 })); ped.position.y = 0.04; ped.receiveShadow = true; sc.add(ped);
  const anello = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.012, 8, 96), luce('#9AB8FF', 2)); anello.rotation.x = PI / 2; anello.position.y = 0.08; sc.add(anello);
  const sedie = [];
  for (const [x, ry] of [[-0.55, 0.75], [0.55, -0.75]]) { const p = await m3('poltrona_tv', { colore: '#1E1E24', rough: 0.4 }); p.position.set(x, 0.08, 0); p.rotation.y = ry; sc.add(p); sedie.push(p); }
  { const tav = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.26, 24), pbr('#202028', { rough: 0.3, env: 0.8 })); tav.position.set(0, 0.21, -0.25); sc.add(tav); const bic = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.06, 16), MT.vetro('#E8F0F4', 0.4)); bic.position.set(0.04, 0.37, -0.25); sc.add(bic); }
  // il muro di luce dietro (punti sfocati) e le barre verticali
  const ledTx = tela(1024, 512, (c, w, h) => { c.fillStyle = '#05060C'; c.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { const x = rg(i) * w, y = rg(i + 5) * h, r = 6 + 30 * rg(i + 9); const g = c.createRadialGradient(x, y, 0, x, y, r); const col = rg(i + 11) > 0.5 ? '120,150,255' : '200,120,255'; g.addColorStop(0, `rgba(${col},${0.35 + 0.4 * rg(i + 2)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshBasicMaterial({ map: ledTx, fog: false })); led.position.set(0, 1.6, -3.4); sc.add(led);
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.6, 0.04), luce('#B8C8FF', 1.6)); b.position.set(-3 + i, 1.3, -3.0); sc.add(b); }
  // le telecamere sui cavalletti
  for (const [x, z, ry] of [[-2.2, 2.0, -0.8], [2.4, 1.8, 0.85], [0, 2.8, 0]]) { const g = new THREE.Group(); const corpo = box(0.18, 0.14, 0.3, pbr('#202024', { rough: 0.4, metal: 0.3 }), { orlo: 0.004 }); corpo.position.y = 0.72; g.add(corpo); const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 16), pbr('#101012', { rough: 0.2, env: 0.9 })); ob.rotation.x = PI / 2; ob.position.set(0, 0.72, 0.2); g.add(ob);
    for (let k = 0; k < 3; k++) { const a = k * PI * 2 / 3; const gm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), MT.ferro('#2A2A2E', 0)); gm.position.set(Math.cos(a) * 0.14, 0.33, Math.sin(a) * 0.14); gm.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(gm); }
    const rec = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), luce('#FF2A2A', 3)); rec.position.set(0.06, 0.8, 0.12); g.add(rec);
    g.position.set(x, 0, z); g.rotation.y = ry + PI; sc.add(g); }
  luci(sc, { hemi: [0x4A5A8A, 0x050508, 0.25] });
  const key = new THREE.SpotLight(0xDCE6FF, 22, 10, 0.55, 0.5, 1.2); key.position.set(0, 3.2, 1.6); key.target.position.set(0, 0.5, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; sc.add(key, key.target);
  for (const s of [-1, 1]) { const r = new THREE.SpotLight(0x8A9AFF, 10, 8, 0.4, 0.6, 1.3); r.position.set(s * 2.4, 2.4, -2.0); r.target.position.set(s * 0.5, 0.6, 0); sc.add(r, r.target); }
  const fumoT = fumo(12, [-3, 0.2, -2.5], [3, 2.4, 1.5], { colore: '#6A7AB0', dim: 2.0, opacita: 0.07, vel: 0.02 }); sc.add(fumoT);
  return { scene: sc, update(t) { fumoT.aggiorna(t); }, sedie };
}

// ================================================================== 13. il palco (vuoto, club, Alcatraz, Forum, Ippodromo all'aperto): l'americana coi fari, le casse, lo schermo, la folla
export async function setPalco() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020204); sc.fog = new THREE.FogExp2(0x06060C, 0.035);
  const notte = fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#02030A'], [0.55, '#0A1024'], [0.7, '#1A1A30'], [1, '#04040A']], { stelle: 300, seme: 21 }); palazzi(c, w, h, 'rgba(12,14,24,1)', { base: 0.7, alti: 0.1, seme: 22, finestre: 'rgba(255,200,120,0.6)' }); }), 120, 80);
  sc.add(notte);
  const pavSala = piano(60, 60, pbr('#101014', { rough: 0.5 })); sc.add(pavSala);
  // il palco: la pedana nera col bordo, le scalette, lo schermo grande dietro, l'americana coi fari
  const ped = box(8, 0.5, 3.6, pbr('#16161A', { tex: T.legno('#26262A', { assi: 10 }), scala: 0.6, mondo: true, rough: 0.5 }), { orlo: 0.01 }); ped.position.set(0, 0.25, -1.8); sc.add(ped);
  const bordo = new THREE.Mesh(new THREE.BoxGeometry(8, 0.03, 0.03), luce('#FFFFFF', 1.2)); bordo.position.set(0, 0.5, 0.0); sc.add(bordo);
  const schermoTx = telaViva(1536, 640);
  const schermo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.0), new THREE.MeshBasicMaterial({ map: schermoTx, fog: false })); schermo.position.set(0, 2.2, -3.55); sc.add(schermo);
  const cornice = box(7.4, 3.2, 0.1, pbr('#0A0A0C', { rough: 0.6 })); cornice.position.set(0, 2.2, -3.62); sc.add(cornice);
  const truss = new THREE.Group(); sc.add(truss);
  for (const x of [-3, -1, 1, 3]) { const a = await m3('americana', { colore: '#9A9EA6', metal: 0.7, rough: 0.35 }); a.position.set(x, 4.0, -0.6); truss.add(a); const b = a.clone(); b.position.set(x, 4.0, -3.0); truss.add(b); }
  for (const s of [-1, 1]) for (const z of [-0.6, -3.0]) { const a = await m3('americana', { colore: '#9A9EA6', metal: 0.7, rough: 0.35 }); a.rotation.z = PI / 2; a.position.set(s * 4.0, 2.25, z); a.scale.set(1.75, 1, 1); truss.add(a); }
  // i fari: 8 coi fasci colorati (raggio) che si muovono
  const fari = [];
  for (let i = 0; i < 8; i++) { const x = -3.5 + i, f = await m3('faro', { colore: '#151518' }); f.position.set(x, 3.88, -0.6); truss.add(f);
    const r = raggio(V(x, 3.75, -0.6), V(x, 0, 1.5), 0.15, { colore: '#FFFFFF', opacita: 0.22, fine: 1.6 }); sc.add(r); const s = new THREE.SpotLight(0xFFFFFF, 0, 14, 0.22, 0.5, 1.1); s.position.set(x, 3.75, -0.6); s.target.position.set(x, 0, 1.5); sc.add(s, s.target); fari.push({ r, s, x }); }
  // il seguipersona dall'alto sul centro del palco
  const segui = new THREE.SpotLight(0xFFF4E0, 0, 14, 0.16, 0.35, 1.0); segui.position.set(0, 6.5, 2.5); segui.target.position.set(0, 0.5, -1.4); segui.castShadow = true; segui.shadow.mapSize.set(1024, 1024); sc.add(segui, segui.target);
  const fascioSegui = raggio(V(0, 6.5, 2.5), V(0, 0.5, -1.4), 0.2, { colore: '#FFF4E0', opacita: 0.0, fine: 1.0 }); sc.add(fascioSegui);
  // due seguipersona in più ai lati (2015: i tre del Club Dogo, ognuno per conto suo)
  const lati = [-2.6, 2.6].map((x) => { const s = new THREE.SpotLight(0xFFF4E0, 0, 14, 0.16, 0.35, 1.0); s.position.set(x, 6.5, 2.5); s.target.position.set(x, 0.5, -1.6); sc.add(s, s.target);
    const f = raggio(V(x, 6.5, 2.5), V(x, 0.5, -1.6), 0.2, { colore: '#FFF4E0', opacita: 0.0, fine: 1.0 }); sc.add(f); return { s, f }; });
  // la luce larga dalla regia per tutta la fila sul palco (spenta di solito): non prende la folla, che sta sotto e dietro
  const fronteL = new THREE.SpotLight(0xFFF0E0, 0, 16, 0.5, 0.5, 1.2); fronteL.position.set(0, 5, 4); fronteL.target.position.set(0, 1.2, -1.6); sc.add(fronteL, fronteL.target);
  // le casse a torre ai lati, le spie davanti, i microfoni (fino a tre)
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const c = await m3('cassa'); c.position.set(s * 4.55, k * 0.52, -1.0); c.scale.set(2.0, 1.0, 1.6); c.rotation.y = -s * 0.2; sc.add(c); }
  for (const x of [-2.0, -0.6, 0.6, 2.0]) { const sp = await m3('monitor_spia'); sp.position.set(x, 0.5, -0.4); sp.rotation.y = PI; sc.add(sp); }
  const mics = []; for (const x of [-1.2, 0, 1.2]) { const m = await m3('microfono_asta'); m.position.set(x, 0.5, -1.3); sc.add(m); mics.push(m); }
  // le transenne e la folla (si sceglie quante file e se salta)
  const transenne = new THREE.Group(); for (let i = 0; i < 16; i++) { const t2 = box(0.55, 0.45, 0.05, MT.ferro('#8A8C90', 0.0)); t2.position.set(-4.4 + i * 0.58, 0.225, 1.0); transenne.add(t2); } sc.add(transenne);
  const posti = postiFolla(-7, 7, 1.6, 12, 0.42, 0, -2, 3);
  const gente = await folla(posti, { scala: 1.0, telefoni: 0.3, buio: 0.6 }); sc.add(gente);
  // il fumo sul palco e i coriandoli
  const fumoP = fumo(16, [-4, 0.5, -3.2], [4, 2.5, 0.5], { colore: '#8A8AA8', dim: 2.4, opacita: 0.05, vel: 0.03 }); sc.add(fumoP);
  const coriandoli = particelle(220, '#FFFFFF', 0.025, pbr('#FFFFFF', { rough: 0.4, metal: 0.3, env: 0.6 })); coriandoli.visible = false; sc.add(coriandoli);
  for (let i = 0; i < 220; i++) coriandoli.setColorAt(i, new THREE.Color(['#FFD23F', '#FFFFFF', '#E8463C', '#3A8ADA'][i % 4]));
  const hemi = new THREE.HemisphereLight(0x5A5A8A, 0x050508, 0.25); sc.add(hemi);
  const frontale = new THREE.DirectionalLight(0xFFE8D0, 0.8); frontale.position.set(0, 4, 8); sc.add(frontale);
  const pubblico = new THREE.DirectionalLight(0x6A7AFF, 0.6); pubblico.position.set(0, 5, -4); sc.add(pubblico);
  const COL = ['#FF3A6A', '#3A8AFF', '#FFD23F', '#B84AFF', '#3AE0C0', '#FF7A2A'];
  function update(t, { schermoK = 1, scritta = 'GUÈ', sotto = '', colore = '#FFD23F', fari: fa = 1, spenti = null, segui: sg = 0, folla: fo = 1, salta = 0, mic = 3, aperto = false, coriandoli: co = 0, fondo = '#0A0A14', telefoni = 0.3, ritmo = 2.0, lati: kl = 0, fronte = 0, dimScritta = 0.5, yScritta = null } = {}) {   // dimScritta, yScritta: solo per la copertina
    fronteL.intensity = 25 * fronte;
    notte.visible = aperto; sc.fog.density = aperto ? 0.012 : 0.035; sc.background.set(aperto ? 0x020204 : 0x020204);
    schermoTx.ridisegna(scritta + sotto + colore + fondo + dimScritta + yScritta + Math.floor(t * 8) % 8, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, fondo); g.addColorStop(1, '#000000'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.35; for (let i = 0; i < 24; i++) { c.fillStyle = colore; c.fillRect(0, (i * 40 + Math.floor(t * 8) * 6) % h, w, 3); } c.globalAlpha = 1;
      c.textAlign = 'center'; c.textBaseline = 'middle'; let dim = h * dimScritta; c.font = M.font(dim, 900, 'Sub'); while (c.measureText(scritta).width > w * 0.9) { dim -= 8; c.font = M.font(dim, 900, 'Sub'); }
      c.shadowColor = colore; c.shadowBlur = 40; c.fillStyle = '#FFFFFF'; c.fillText(scritta, w / 2, yScritta != null ? h * yScritta : sotto ? h * 0.42 : h / 2);
      if (sotto) { c.font = M.font(h * 0.13, 800, 'Sub'); c.fillStyle = colore; c.fillText(sotto, w / 2, h * 0.78); }
    });
    schermo.material.color.setScalar(0.95 * schermoK);
    fari.forEach((f, i) => { const on = (spenti ? spenti(i) : 1) * fa; const a = Math.sin(t * 0.9 + i * 0.8) * 0.9; const tgt = V(f.x + Math.sin(a) * 3, 0, 1.5 + Math.cos(a * 0.7) * 2.5);
      f.s.target.position.copy(tgt); f.s.intensity = 30 * on; const col = new THREE.Color(COL[(i + Math.floor(t * ritmo / 4)) % COL.length]); f.s.color.copy(col);
      f.r.visible = on > 0.02; f.r.userData.mat.color.copy(col); f.r.userData.mat.opacity = 0.08 * on; f.r.quaternion.setFromUnitVectors(V(0, -1, 0), tgt.clone().sub(f.r.position).normalize()); });
    segui.intensity = 60 * sg; fascioSegui.userData.mat.opacity = 0.16 * Math.min(1, sg * 2.5);   // il fascio resta visibile anche col seguipersona morbido
    lati.forEach(({ s: sp, f }) => { sp.intensity = 60 * kl; f.userData.mat.opacity = 0.16 * Math.min(1, kl * 2.5); f.visible = kl > 0.01; });
    mics.forEach((m, i) => { m.visible = mic === 3 ? true : mic === 1 ? i === 1 : false; });
    gente.visible = fo > 0; transenne.visible = fo > 0; if (fo > 0) gente.aggiorna(t, { salta, braccia: salta ? 0.5 : 0.25, telefoni });
    coriandoli.visible = co > 0; if (co > 0) coriandoli.aggiorna((i) => { const k = ((t * 0.12 + rg(i)) % 1); return [V((rg(i + 2) - 0.5) * 10 + Math.sin(t + i) * 0.3, 5.5 - k * 5.5, -2 + rg(i + 5) * 8), 1 - 0.3 * k]; });
    fumoP.aggiorna(t); hemi.intensity = 0.25 + 0.15 * fa;
  }
  return { scene: sc, update, mics, gente };
}

// ================================================================== 14. il teatro (Sanremo): le poltrone rosse, il palco coi fiori, il sipario
export async function setTeatro() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x030203); sc.fog = new THREE.FogExp2(0x0A0608, 0.03);
  const pav = piano(40, 40, pbr('#FFFFFF', { tex: T.lana('#4A1418'), scala: 3, mondo: true, rough: 1 })); sc.add(pav);
  // il palco: la pedana lucida, la scalinata, i fiori in fila, lo sfondo con gli archi di luce, il sipario rosso ai lati
  const matPed = pbr('#1A1A22', { rough: 0.15, env: 0.9, metal: 0.2 });
  const ped = box(9, 0.6, 4, matPed, { orlo: 0.01 }); ped.position.set(0, 0.3, -2.5); sc.add(ped);
  for (let k = 0; k < 4; k++) { const g = box(3.0 - k * 0.3, 0.15, 0.35, pbr('#202030', { rough: 0.2, env: 0.8 })); g.position.set(0, 0.075 + k * 0.15, -0.35 - k * 0.0); g.position.z = -0.15 - k * 0.2; sc.add(g); }
  const fiori = new THREE.Group(); sc.add(fiori);
  const geoF = new THREE.SphereGeometry(0.09, 10, 8); const colF = ['#F0E8D8', '#F2C8D0', '#E8D070', '#F8F4EC'];
  for (let i = 0; i < 60; i++) { const f = new THREE.Mesh(geoF, pbr(colF[i % 4], { rough: 0.8 })); f.position.set(-4.3 + i * 0.145, 0.66 + 0.05 * rg(i), -0.62 + 0.06 * rg(i + 3)); f.scale.set(1, 0.8, 1); fiori.add(f); }
  { const foglie = box(8.8, 0.12, 0.25, pbr('#2A5A2A', { rough: 0.8 })); foglie.position.set(0, 0.62, -0.62); sc.add(foglie); }
  const fondoTx = tela(2048, 1024, (c, w, h) => { c.fillStyle = '#0A0A18'; c.fillRect(0, 0, w, h); for (let k = 0; k < 7; k++) { c.strokeStyle = `rgba(${140 + k * 15},${160 + k * 10},255,${0.5 - k * 0.05})`; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h * 1.1, 260 + k * 110, PI, 0); c.stroke(); } for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(255,240,200,${0.4 * rg(i)})`; c.beginPath(); c.arc(rg(i + 2) * w, rg(i + 4) * h * 0.8, 2 + 3 * rg(i + 6), 0, 7); c.fill(); } });
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({ map: fondoTx, fog: false })); fondo.position.set(0, 2.8, -4.4); sc.add(fondo);
  const velluto = MT.velluto('#8A1420');
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const tn = await m3('tenda', { mat: velluto }); tn.position.set(s * (4.0 + i * 0.4), 0.6, -2.2 - i * 0.6); tn.scale.set(1.4, 3.0, 1.2); sc.add(tn); } }
  { const mant = box(10, 0.8, 0.3, velluto); mant.position.set(0, 5.4, -2.2); sc.add(mant); }
  // la platea: le poltrone rosse in file (tante, in un colpo solo), la gente in piedi che fischia
  const gs = await m3('sedile_teatro'); const geoS = gs.userData.mesh.geometry, matS = MT.velluto('#9A1E24');
  const file = []; for (let r = 0; r < 14; r++) for (let k = 0; k < 26; k++) { const x = -6.2 + k * 0.48 + (r % 2) * 0.24; if (Math.abs(x) < 0.5) continue; file.push([x, 1.6 + r * 0.55]); }
  const poltrone = new THREE.InstancedMesh(geoS, matS, file.length); const M4 = new THREE.Matrix4();
  file.forEach(([x, z], i) => { M4.makeRotationY(PI); M4.setPosition(x, 0.0 + Math.max(0, z - 4) * 0.12, z); poltrone.setMatrixAt(i, M4); }); poltrone.castShadow = false; poltrone.receiveShadow = true; sc.add(poltrone);
  const gradinata = box(14, 1.4, 6, pbr('#3A1014', { rough: 1 })); gradinata.position.set(0, -0.6, 7.5); gradinata.rotation.x = -0.12; sc.add(gradinata);
  const posti = file.filter((_, i) => rg(i * 3.3) > 0.45).map(([x, z]) => [x, z, PI]);
  const gente = await folla(posti.map(([x, z, r]) => [x, z, r]), { scala: 0.9, telefoni: 0.05, buio: 0.55 });
  gente.position.y = 0.05; sc.add(gente);
  // le balconate dorate dietro
  for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.TorusGeometry(9 + k * 1.2, 0.12, 8, 64, PI * 0.8), MT.ottone('#B8913E')); b.rotation.x = PI / 2; b.rotation.z = PI * 0.1; b.position.set(0, 2.0 + k * 1.2, 4); sc.add(b); }
  luci(sc, { hemi: [0x5A4A6A, 0x0A0406, 0.3] });
  const palcoL = new THREE.SpotLight(0xFFF0DC, 40, 16, 0.5, 0.5, 1.1); palcoL.position.set(0, 7, 4); palcoL.target.position.set(0, 0.6, -2.0); palcoL.castShadow = true; palcoL.shadow.mapSize.set(1024, 1024); sc.add(palcoL, palcoL.target);
  for (const s of [-1, 1]) { const l = new THREE.SpotLight(0xB8A0FF, 20, 14, 0.4, 0.6, 1.2); l.position.set(s * 5, 5, -1); l.target.position.set(s * 1, 0.6, -2.2); sc.add(l, l.target); }
  const platea = new THREE.DirectionalLight(0xFFD8B0, 0.35); platea.position.set(0, 6, -4); sc.add(platea);
  const fumoT = fumo(12, [-4, 0.7, -4], [4, 3, -0.5], { colore: '#8A7AA8', dim: 2.4, opacita: 0.08, vel: 0.025 }); sc.add(fumoT);
  function update(t, { fischi = 0, luce: kl = 1, lucido = 1 } = {}) { palcoL.intensity = 40 * kl; matPed.roughness = 0.15 + 0.6 * (1 - lucido); matPed.envMapIntensity = 0.9 * lucido; gente.aggiorna(t, { salta: 0, braccia: fischi ? 0.55 : 0.05, telefoni: 0.05, ondeggia: fischi ? 2 : 0.5 }); fumoT.aggiorna(t); }
  return { scene: sc, update };
}

// ================================================================== 15. lo stadio di notte visto dall'alto (San Siro, 2024): gli anelli pieni, le torri, il palco, le luci dei telefoni
export async function setStadio() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x02030A); sc.fog = new THREE.Fog(0x05060E, 60, 220);
  sc.add(fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#02030A'], [0.5, '#0A1028'], [0.7, '#20203A'], [1, '#05050A']], { stelle: 300, seme: 31 }); palazzi(c, w, h, 'rgba(10,12,22,1)', { base: 0.7, alti: 0.08, seme: 33, finestre: 'rgba(255,200,120,0.7)' }); }), 200, 120));
  const terra = piano(600, 600, pbr('#0A0C10', { rough: 1 })); terra.position.y = -0.1; sc.add(terra);
  // gli spalti: tre anelli (un profilo girato), la folla dipinta sopra e le luci dei telefoni
  const folla2 = tela(2048, 256, (c, w, h) => { c.fillStyle = '#14121A'; c.fillRect(0, 0, w, h); for (let i = 0; i < 14000; i++) { c.fillStyle = `hsl(${rg(i) * 360},${20 + 30 * rg(i + 1)}%,${8 + 22 * rg(i + 2)}%)`; c.fillRect(rg(i + 3) * w, rg(i + 4) * h, 3, 3); } });
  folla2.repeat.set(8, 3);
  const profilo = [[30, 0], [30, 1.5], [36, 7], [36.2, 7.6], [38, 9], [44, 17], [44.4, 17.6], [46, 19], [52, 27], [52.5, 27.5], [53, 31]];
  const spalti = new THREE.Mesh(new THREE.LatheGeometry(profilo.map(([r, y]) => new THREE.Vector2(r, y)), 96), pbr('#FFFFFF', { map: folla2, rough: 0.9, lato: THREE.DoubleSide })); spalti.scale.set(1.0, 1, 0.78); sc.add(spalti);
  // i led lungo il bordo di ogni anello: al buio si vede la forma dello stadio
  for (const [r, y, col] of [[30.3, 1.1, '#FFFFFF'], [37.1, 8.4, '#4A86FF'], [45.2, 18.4, '#4A86FF']]) {
    const led = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 6, 180), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.5), fog: false }));
    led.rotation.x = PI / 2; led.scale.set(1, 0.78, 1); led.position.y = y; sc.add(led); }
  const esterno = new THREE.Mesh(new THREE.CylinderGeometry(53.5, 54, 31, 96, 1, true), pbr('#3A3A44', { rough: 0.7, lato: THREE.DoubleSide })); esterno.scale.set(1, 1, 0.78); esterno.position.y = 15.5; sc.add(esterno);
  // le torri cilindriche con le rampe e il tetto con le travi rosse
  for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2 + 0.2; const tor = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 36, 24), pbr('#5A5A62', { tex: T.pietra('#6A6A72'), scala: 0.3, rough: 0.8 })); tor.position.set(Math.cos(a) * 57, 18, Math.sin(a) * 57 * 0.78); sc.add(tor); }
  for (let k = 0; k < 4; k++) { const tr = box(k < 2 ? 120 : 4, 2.5, k < 2 ? 4 : 96, pbr('#B8282A', { rough: 0.5, metal: 0.3 })); tr.position.set(k < 2 ? 0 : (k === 2 ? -1 : 1) * 54, 38, k < 2 ? (k ? -1 : 1) * 42 : 0); sc.add(tr); }
  const tetto = new THREE.Mesh(new THREE.RingGeometry(40, 56, 96, 1), pbr('#2A2A32', { rough: 0.6, lato: THREE.DoubleSide })); tetto.rotation.x = -PI / 2; tetto.scale.set(1, 0.78, 1); tetto.position.y = 37; sc.add(tetto);
  // il prato a strisce e il palco in fondo con lo schermo e le luci
  const prato = new THREE.Mesh(new THREE.PlaneGeometry(64, 46), pbr('#FFFFFF', { map: tela(512, 512, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#2A5A2A' : '#336A33'; c.fillRect(i * w / 12, 0, w / 12, h); } }), rough: 0.9 })); prato.rotation.x = -PI / 2; prato.position.y = 0.02; sc.add(prato);
  const palco = box(24, 2, 8, pbr('#101014', { rough: 0.5 })); palco.position.set(-27, 1, 0); sc.add(palco);
  const sch = new THREE.Mesh(new THREE.PlaneGeometry(20, 9), new THREE.MeshBasicMaterial({ map: tela(1024, 512, (c, w, h) => { c.fillStyle = '#05050A'; c.fillRect(0, 0, w, h); let fs = h * 0.45; c.font = M.font(fs, 900, 'Sub'); const lw = c.measureText('CLUB DOGO').width; if (lw > w * 0.86) { fs *= w * 0.86 / lw; c.font = M.font(fs, 900, 'Sub'); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#FFD23F'; c.shadowBlur = 40; c.fillStyle = '#FFFFFF'; c.fillText('CLUB DOGO', w / 2, h / 2); }), fog: false }));
  sch.position.set(-30, 8, 0); sch.rotation.y = PI / 2; sc.add(sch);
  for (let i = 0; i < 10; i++) { const r = raggio(V(-27, 14, -10 + i * 2.2), V(-5 + 10 * rg(i), 0, -20 + 40 * rg(i + 3)), 0.6, { colore: ['#FF3A6A', '#3A8AFF', '#FFD23F', '#FFFFFF'][i % 4], opacita: 0.18, fine: 6 }); sc.add(r); }
  // la gente sul prato (puntini) e le luci dei telefoni (tantissime, che tremolano)
  const nT = 9000, pos = new Float32Array(nT * 3), colT = new Float32Array(nT * 3);
  for (let i = 0; i < nT; i++) {
    let x, y, z; if (i < 3500) { x = -20 + 48 * rg(i); z = (rg(i + 1) - 0.5) * 40; y = 1.2; }
    else { const a = rg(i) * PI * 2, k = rg(i + 1), seg = profilo.length - 1, j = Math.min(seg - 1, Math.floor(k * seg)), f = k * seg - j; const r = lerp(profilo[j][0], profilo[j + 1][0], f), yy = lerp(profilo[j][1], profilo[j + 1][1], f); x = Math.cos(a) * (r - 0.5); z = Math.sin(a) * (r - 0.5) * 0.78; y = yy + 0.8; }
    pos.set([x, y, z], i * 3); const c2 = new THREE.Color(rg(i + 7) > 0.15 ? '#E8F0FF' : '#FFE0A0'); colT.set([c2.r, c2.g, c2.b], i * 3); }
  const gT = new THREE.BufferGeometry(); gT.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gT.setAttribute('color', new THREE.BufferAttribute(colT, 3));
  const tel = new THREE.Points(gT, new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); sc.add(tel);
  const pratoGente = new THREE.Mesh(new THREE.PlaneGeometry(48, 40), pbr('#FFFFFF', { map: folla2, rough: 0.9 })); pratoGente.rotation.x = -PI / 2; pratoGente.position.set(4, 0.05, 0); sc.add(pratoGente);
  luci(sc, { hemi: [0x3A4A8A, 0x050508, 0.35] });
  const fari = new THREE.DirectionalLight(0xDCE6FF, 0.7); fari.position.set(20, 60, 30); sc.add(fari);
  const palcoL = new THREE.PointLight(0xFFC8A0, 60, 70, 1.4); palcoL.position.set(-22, 10, 0); sc.add(palcoL);
  function update(t, { telefoni = 1, dim = 1 } = {}) { tel.material.opacity = 0.9 * telefoni * (0.85 + 0.15 * Math.sin(t * 3)); tel.material.size = dim * (0.5 + 0.12 * Math.sin(t * 2.2)); }
  return { scene: sc, update };
}

// ================================================================== 16. l'albergo: il corridoio col fumo e l'allarme, la reception, la stanza buia
export async function setAlbergo() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x030303);
  const Wc = 1.8, L = 12, Hc = 1.8;
  const parati = pbr('#FFFFFF', { tex: T.parati('#6A4A3A', '#7E5E4A', 'damasco'), scala: 0.9, mondo: true, bump: 0.2 });
  const pav = box(Wc, 0.1, L, pbr('#FFFFFF', { tex: T.lana('#5A1E22'), scala: 3, mondo: true, rough: 1 })); pav.position.set(0, -0.05, -L / 2 + 1); sc.add(pav);
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(0.9, L), pbr('#FFFFFF', { map: passatoia('#6E1A20', '#C9A24E', '#3A0E12', true), rough: 0.95 })); pass.rotation.x = -PI / 2; pass.position.set(0, 0.003, -L / 2 + 1); pass.material.map.repeat.set(1, 6); sc.add(pass);
  for (const s of [-1, 1]) { const m = box(0.1, Hc, L, parati); m.position.set(s * Wc / 2, Hc / 2, -L / 2 + 1); sc.add(m); }
  const sof = box(Wc, 0.1, L, pbr('#D8CCB8', { rough: 0.9 })); sof.position.set(0, Hc + 0.05, -L / 2 + 1); sc.add(sof);
  const fondoC = box(Wc, Hc, 0.1, parati); fondoC.position.set(0, Hc / 2, -L + 1); sc.add(fondoC);
  // l'uscita di sicurezza verde in fondo
  const uscita = quadro(0.4, 0.16, carta((c, w, h) => { c.fillStyle = '#1AA850'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFFFFF'; c.font = M.font(h * 0.5, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('USCITA', w * 0.58, h * 0.55); c.fillRect(w * 0.08, h * 0.25, h * 0.2, h * 0.5); }, 256, 102), { emK: 1.6 }); uscita.position.set(0, 1.5, -L + 1.06); sc.add(uscita);
  const porte = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const z = -0.8 - i * 2.1 - (s > 0 ? 0.9 : 0);
    const p = box(0.06, 1.25, 0.62, MT.legno('#4A2C1C', 1.3), { orlo: 0.004 }); p.position.set(s * (Wc / 2 - 0.04), 0.625, z); sc.add(p);
    const num = quadro(0.12, 0.06, carta((c, w, h) => D.cartellino(c, w, h, [String(100 + i * 2 + (s > 0 ? 1 : 0))], { fondo: '#C9A24E', bordo: '#4A3410', testo: '#2A1C08' }), 128, 64)); num.position.set(s * (Wc / 2 - 0.075), 1.12, z); num.rotation.y = -s * PI / 2; sc.add(num);
    const ap = await m3('applique', { spessore: 0.002 }); ap.position.set(s * (Wc / 2 - 0.05), 1.3, z + 0.6); ap.rotation.y = -s * PI / 2; sc.add(ap);
    const a = alone('#FFD9A0', 0.35, 0.55); a.position.set(s * (Wc / 2 - 0.15), 1.38, z + 0.6); sc.add(a);
    porte.push({ z, s });
  }
  for (let i = 0; i < 4; i++) punto(sc, 0xFFC888, 1.6, 4, [0, 1.6, -1.0 - i * 2.6]);
  // l'allarme rosso e il fumo da sotto una porta
  const allarme = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), luce('#FF2A2A', 3)); allarme.position.set(0, 1.75, -4.0); sc.add(allarme);
  const luceAll = punto(sc, 0xFF2A2A, 0, 6, [0, 1.6, -4.0]);
  const fumoC = fumo(22, [-0.8, 0.1, -6.6], [0.8, 1.7, -3.0], { colore: '#A8A4A0', dim: 1.0, opacita: 0.35, vel: 0.14 }); sc.add(fumoC);
  // la reception (a lato, x = 8): il bancone, la parete di legno con le chiavi, la lampada
  const rec = new THREE.Group(); rec.position.set(8, 0, 0); sc.add(rec);
  { const pv = box(5, 0.1, 4, MT.marmo('#E8E2D6', '#B0A898', 0.8, true)); pv.position.set(0, -0.05, -1); rec.add(pv);
    const pr = box(5, 2.0, 0.1, pbr('#FFFFFF', { tex: T.legno('#5A3A26', { assi: 5 }), scala: 0.6, mondo: true })); pr.position.set(0, 1.0, -2.8); rec.add(pr);
    const banc = box(2.2, 0.55, 0.45, MT.legno('#3A2418', 1.4), { orlo: 0.005 }); banc.position.set(0, 0.275, -1.2); rec.add(banc);
    const top = box(2.3, 0.04, 0.55, MT.marmo('#2A2A2E', '#5A5A62', 1.2, false)); top.position.set(0, 0.57, -1.2); rec.add(top);
    for (let i = 0; i < 12; i++) { const k = box(0.05, 0.08, 0.01, MT.ottone()); k.position.set(-0.8 + (i % 6) * 0.3, 1.2 + Math.floor(i / 6) * 0.3, -2.74); rec.add(k); }
    const cart = quadro(0.8, 0.2, carta((c, w, h) => { c.fillStyle = '#1A1410'; c.fillRect(0, 0, w, h); c.fillStyle = '#C9A24E'; c.font = M.font(h * 0.55, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('RECEPTION', w / 2, h * 0.55); }, 512, 128)); cart.position.set(0, 1.75, -2.74); rec.add(cart);
    const lp = await lampadaVerde(1.1); lp.position.set(-0.75, 0.59, -1.2); rec.add(lp);   // a sinistra: non copre la receptionist
    const p = new THREE.PointLight(0xFFD28A, 3, 5, 1.4); p.position.set(0.5, 1.2, -0.6); rec.add(p); const p2 = new THREE.PointLight(0xFFE0C0, 2.5, 7, 1.4); p2.position.set(-1, 1.6, 1); rec.add(p2); }
  // la stanza buia (x = -8): il letto, la finestra con la città, una lampada da comodino spenta
  const cam = new THREE.Group(); cam.position.set(-8, 0, 0); sc.add(cam);
  { const pv = box(4.5, 0.1, 4, MT.assi('#3A2A20', 0.7)); pv.position.set(0, -0.05, -1); cam.add(pv);
    const pr = box(4.5, 1.9, 0.1, parati); pr.position.set(0, 0.95, -2.8); cam.add(pr);
    const fv = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map: vistaNY('notte', false, 41) })); fv.position.set(-1.0, 1.1, -2.74); cam.add(fv);
    const l2 = new THREE.Group(); const f = await m3('letto2'); f.scale.set(0.85, 0.6, 0.75); l2.add(f); const m = await m3('materasso'); m.scale.set(0.85, 0.6, 0.75); l2.add(m); const cop = box(0.88, 0.05, 1.0, MT.stoffa('#D8D0C0', { scala: 6 })); cop.position.set(0, 0.34, 0.2); l2.add(cop); l2.position.set(0.6, 0, -1.6); cam.add(l2);
    const p = new THREE.PointLight(0x6A80C0, 2.2, 6, 1.4); p.position.set(-1.0, 1.2, -2.0); cam.add(p); }
  const hemi = new THREE.HemisphereLight(0x6A6A8A, 0x1A1010, 0.3); sc.add(hemi);
  function update(t, { allarme: al = 0, fumo: fu = 0 } = {}) {
    const lamp = al > 0 && Math.sin(t * 9) > 0; allarme.material.color.set('#FF2A2A').multiplyScalar(lamp ? 4 : 0.6); luceAll.intensity = lamp ? 5 * al : 0;
    fumoC.visible = fu > 0; if (fu > 0) { fumoC.aggiorna(t); fumoC.children.forEach((s) => { s.material.opacity *= fu; }); }
  }
  return { scene: sc, update, porte };
}

// ================================================================== 17. il muro di mattoni con l'insegna al neon (GUÈ PEQUENO), il manifesto coperto; il bancone del bar (x = 10)
export async function setInsegna() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x030305); sc.fog = new THREE.FogExp2(0x05060A, 0.05);
  const terra = piano(30, 20, pbr('#FFFFFF', { tex: T.ciottoli('#3A3A40'), scala: 0.6, mondo: true, rough: 0.25, bump: 0.6 })); sc.add(terra);
  const muro = box(10, 4, 0.3, MT.mattoni('#6A3A2E', 0.5, true)); muro.position.set(0, 2, -1.5); sc.add(muro);
  const scritta = neon('GUÈ PEQUENO', { colore: '#FF2E6A', alto: 0.3, dim: 220 }); scritta.position.set(0, 1.5, -1.33); sc.add(scritta);
  const luceN = punto(sc, 0xFF2E6A, 0, 6, [0, 1.5, -0.6]);
  // il manifesto (il titolo del tour) coperto da un telo che cade
  const manif = quadro(1.6, 1.1, carta((c, w, h) => { c.fillStyle = '#141218'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFD23F'; c.fillRect(0, h * 0.06, w, h * 0.02); c.fillRect(0, h * 0.92, w, h * 0.02); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.font = M.font(h * 0.12, 800, 'Sub'); c.fillText('GUÈ', w / 2, h * 0.22); c.font = M.font(h * 0.2, 900, 'Sub'); c.fillStyle = '#FFD23F'; c.fillText('IL GUERCIO', w / 2, h * 0.46); c.fillStyle = '#FFFFFF'; c.font = M.font(h * 0.14, 900, 'Sub'); c.fillText('NEI PALASPORT', w / 2, h * 0.66); c.font = M.font(h * 0.06, 700, 'Sub'); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillText('TOUR NEI PALAZZETTI', w / 2, h * 0.82); }, 1024, 704), { rough: 0.6 });
  manif.position.set(3.2, 1.3, -1.33); sc.add(manif);
  const matTelo = MT.velluto('#8A1A24').clone(); matTelo.side = THREE.DoubleSide;
  const telo = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.25, 40, 12), matTelo); telo.position.set(3.2, 1.3, -1.3); sc.add(telo);
  const tPos = telo.geometry.attributes.position.array.slice();
  const piega = (x0, y0) => 0.035 * Math.sin(x0 * 17 + 0.6 * Math.sin(y0 * 3)) + 0.015 * Math.sin(x0 * 41);   // le pieghe verticali del velluto
  // il bancone del bar: legno scuro, gli scaffali con le bottiglie in controluce, la bottiglia «Tequiero», i bicchierini
  const bar = new THREE.Group(); bar.position.set(12, 0, 0); sc.add(bar);
  { const pv = box(6, 0.1, 5, MT.assi('#3A2418', 0.6)); pv.position.set(0, -0.05, -1); bar.add(pv);
    const pr = box(6, 2.2, 0.1, MT.mattoni('#5A3028', 0.5, true)); pr.position.set(0, 1.1, -2.6); bar.add(pr);
    const banc = box(3.2, 0.5, 0.5, MT.legno('#3A2418', 1.4), { orlo: 0.005 }); banc.position.set(0, 0.25, -0.8); bar.add(banc);
    const top = box(3.3, 0.05, 0.6, pbr('#2A1A12', { tex: T.mobile('#2A1A12'), scala: 2, rough: 0.25, env: 0.7 })); top.position.set(0, 0.52, -0.8); bar.add(top);
    for (let k = 0; k < 3; k++) { const m2 = box(2.8, 0.03, 0.22, MT.legno('#4A2C1C', 2)); m2.position.set(0, 0.8 + k * 0.38, -2.45); bar.add(m2);
      for (let i = 0; i < 16; i++) { const h = 0.18 + 0.1 * rg(i + k * 20), r = 0.03 + 0.01 * rg(i * 3 + k); const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.4, r, h, 12), pbr(['#5A8A4A', '#8A4A2A', '#C8A040', '#3A4A6A', '#E8E0D0'][(i + k) % 5], { rough: 0.08, env: 1.0, trasp: 0.75 })); b.position.set(-1.3 + i * 0.17, 0.815 + k * 0.38 + h / 2, -2.45); bar.add(b); } }
    const retro = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.2), luce('#FFB060', 0.9)); retro.position.set(0, 1.3, -2.54); bar.add(retro);
    const p = new THREE.PointLight(0xFFB868, 3.5, 6, 1.4); p.position.set(0, 1.4, -1.6); bar.add(p);
    for (const x of [-0.8, 0, 0.8]) { const lp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), luce('#FFD8A0', 1.6)); lp.position.set(x, 1.7, -0.8); bar.add(lp); const a = alone('#FFC880', 0.6, 0.5); a.position.copy(lp.position); bar.add(a); const pp = new THREE.PointLight(0xFFC880, 1.8, 3, 1.5); pp.position.set(x, 1.5, -0.8); bar.add(pp); } }
  const bottiglia = await m3('bottiglia_tequila', { mat: MT.vetro('#E8F0E8', 0.6) }); bottiglia.position.set(12.0, 0.545, -0.75); bottiglia.scale.setScalar(1.15); sc.add(bottiglia);
  const etichetta = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * 1.15, 0.052 * 1.15, 0.09, 24, 1, true, -PI / 2, PI), pbr('#FFFFFF', { map: carta((c, w, h) => { c.fillStyle = '#F2EAD8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1A1A1E'; c.font = M.font(h * 0.32, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TEQUIERO', w / 2, h * 0.5); c.fillStyle = '#C9A24E'; c.fillRect(0, 0, w, h * 0.12); c.fillRect(0, h * 0.88, w, h * 0.12); }, 512, 160), rough: 0.6 }));
  etichetta.position.set(12.0, 0.545 + 0.12 * 1.15, -0.75); sc.add(etichetta);
  for (const [x, z] of [[11.75, -0.7], [12.25, -0.68]]) { const b = await m3('bicchierino', { mat: MT.vetro('#E8F0F0', 0.5) }); b.position.set(x, 0.545, z); b.scale.setScalar(1.3); sc.add(b); }
  luci(sc, { hemi: [0x5A5A7A, 0x0A0606, 0.3] });
  const lamp = punto(sc, 0xFFC880, 2.2, 8, [-3.5, 3.2, 0.5]);
  const lampManif = new THREE.SpotLight(0xFFF0DC, 0, 6, 0.5, 0.5, 1.2); lampManif.position.set(3.2, 3.2, 1.0); lampManif.target.position.set(3.2, 1.2, -1.3); sc.add(lampManif, lampManif.target);
  // la luce che bagna il muro dall'alto, fredda: i mattoni si vedono anche quando il neon è spento
  const lampMuro = new THREE.SpotLight(0xDDE4FF, 0, 10, 0.8, 0.8, 1.2); lampMuro.position.set(0.5, 3.6, 2.0); lampMuro.target.position.set(0, 1.2, -1.5); sc.add(lampMuro, lampMuro.target);
  function update(t, { lettere = null, telo: kt = 0, manifesto = 0, muro: km = 1 } = {}) {
    lampMuro.intensity = 16 * km;
    let tot = 0; scritta.accendi((i) => { const k = lettere ? lettere(i, t) : 1; tot += k; return k; });
    luceN.intensity = 5 * tot / scritta.lettere.length;
    // il telo cade: scivola giù e si accartoccia
    const p = telo.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x0 = tPos[i * 3], y0 = tPos[i * 3 + 1]; const cade = kt * kt * 2.2; p.setXYZ(i, x0 * (1 - 0.15 * kt), y0 - cade * (0.6 + 0.4 * (y0 + 0.62) / 1.25), 0.06 + piega(x0, y0) + 0.05 * Math.sin(x0 * 9 + t * 3) * kt + 0.4 * kt * (0.5 - (y0 + 0.62) / 1.25)); }
    telo.geometry.computeVertexNormals();
    p.needsUpdate = true; telo.visible = kt < 0.98; lampManif.intensity = 12 * manifesto;
  }
  return { scene: sc, update, scritta, bottiglia };
}
