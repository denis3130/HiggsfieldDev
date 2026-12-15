// gta_c.js — i set del gruppo C («Il lato oscuro di GTA», capitoli 5–8): la CASA (soggiorno e cucina, condivisa), New York (terrazza e facciata),
// l'ufficio notturno dello studio. Scala «da pupazzetto» come il film del Guè: adulto ~1 m, seduta 0,26, tavolo 0,42, porta 1,3, soffitto 2,0.
// Ogni set: { scene, update(t, opzioni), ancore: { chiave: { p: [x, y, z], ry } } } — update è una funzione pura di (t, opzioni).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as M from '../lib/motion.js';
import { pbr, T, polvere, raggio, alone, dipinto, tappetoOrientale, vistaNY, cittaNotte, bandieraUSA, montagne } from './look.js';
import * as MT from './materiali.js';
import { V, PI, rg, sm, tela, carta, telaViva, luce, box, m3, quadro, neon, fondale, cielo, fumo, piano, particelle } from './aiuti.js';
const { clamp, lerp } = M;

// ------------------------------------------------------------------ pezzi comuni (copiati da luoghi.js: lì non sono esportati)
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
function finestra(sc, { x = 0, y = 1.1, z = -2.3, w = 1.0, h = 0.9, vista = null, telaio = '#ECE6DA', ry = 0, dist = 1.6 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; sc.add(g);
  let fuori = null;
  if (vista) { fuori = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, h * 3.2), new THREE.MeshBasicMaterial({ map: vista, fog: false })); fuori.position.set(0, 0, -dist); g.add(fuori); }
  const buio = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.12 })); buio.position.z = 0.02; g.add(buio);
  const mt = MT.legno(telaio, 1.6);
  for (const [bw, bh, bx, by] of [[w + 0.12, 0.07, 0, h / 2], [w + 0.12, 0.08, 0, -h / 2], [0.07, h, -w / 2, 0], [0.07, h, w / 2, 0], [0.04, h, 0, 0], [w, 0.04, 0, h * 0.12]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), mt); b.position.set(bx, by, 0.03); b.castShadow = true; g.add(b); }
  const dav = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.04, 0.2), MT.marmo('#E8E2D6', '#B0A898', 1.2, false)); dav.position.set(0, -h / 2 - 0.03, 0.1); dav.castShadow = true; dav.receiveShadow = true; g.add(dav);
  return { g, fuori, vetro: buio };
}
function muroBucato(sc, mat, { w, h, z, buchi, spess = 0.1 }) {
  const xs = [-w / 2, ...buchi.flatMap((b) => [b[0], b[1]]), w / 2];
  const pezzi = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1]; if (x1 - x0 < 0.001) continue;
    const b = buchi.find((q) => Math.abs(q[0] - x0) < 1e-6 && Math.abs(q[1] - x1) < 1e-6);
    if (!b) pezzi.push([x0, x1, 0, h]); else { pezzi.push([x0, x1, 0, b[2]]); pezzi.push([x0, x1, b[3], h]); }
  }
  for (const [x0, x1, y0, y1] of pezzi) { if (y1 - y0 < 0.001) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, spess), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; m.castShadow = true; sc.add(m); }
}

// ------------------------------------------------------------------ forme semplici (con ombre)
const grp = (padre, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (padre) padre.add(g); return g; };
function mesh(padre, geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, ombra = true, ricevi = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = ombra; m.receiveShadow = ricevi; if (padre) padre.add(m); return m;
}
const bx = (padre, w, h, d, mat, x, y, z, o = {}) => mesh(padre, new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
const rb = (padre, w, h, d, r, mat, x, y, z, o = {}) => mesh(padre, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat, x, y, z, o);
const cil = (padre, rt, rb2, h, mat, x, y, z, o = {}) => mesh(padre, new THREE.CylinderGeometry(rt, rb2, h, o.seg || 24), mat, x, y, z, o);
const sfe = (padre, r, mat, x, y, z, o = {}) => mesh(padre, new THREE.SphereGeometry(r, 20, 14), mat, x, y, z, o);
const tornio = (padre, profilo, mat, x, y, z, o = {}) => mesh(padre, new THREE.LatheGeometry(profilo.map(([r, yy]) => new THREE.Vector2(r, yy)), o.seg || 32), mat, x, y, z, o);
const lisc = (col, o = {}) => pbr(col, { rough: o.rough ?? 0.55, metal: o.metal ?? 0, env: o.env ?? 0.35 });

// ================================================================== schermi disegnati (portatile e televisore)
const FT = (px, peso = 700) => M.font(px, peso, 'Sub');
// righe di testo finto: barrette grigie di lunghezza diversa; k = quante ne sono già scritte (0–1), l'ultima a metà
function testoFinto(c, x, y, w, righe, { h = 8, gap = 15, col = '#8C93A0', seme = 1, k = 1, ultima = 0.55, evidenzia = null } = {}) {
  const tot = k * righe; let fine = null;
  for (let i = 0; i < righe; i++) {
    const q = clamp(tot - i); if (q <= 0) break;
    const lung = (i === righe - 1 ? ultima : 0.82 + 0.18 * rg(i * 3.7 + seme)) * w * (rg(i * 1.9 + seme * 5) < 0.12 ? 0.55 : 1), yy = y + i * gap;
    if (evidenzia && evidenzia.includes(i)) { c.fillStyle = 'rgba(255,214,64,0.75)'; c.fillRect(x - 4, yy - 3, lung * q + 8, h + 6); }
    c.fillStyle = col; c.beginPath(); c.roundRect(x, yy, lung * q, h, h / 2); c.fill(); fine = [x + lung * q, yy + h / 2];
  }
  return fine;
}
// il contenuto dello schermo del portatile: 'lettera' | 'sito' | 'commenti' | 'posta' | 'buio'
function disegnaPC(c, w, h, tipo, o = {}) {
  const { scrivi = 1, titolo = '', firma = '', url = 'www.blog.net', scorri = 0, oggetto = '', seme = 1, cursore = true, evidenzia = null } = o;
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineJoin = 'round';
  if (tipo === 'buio') {
    c.fillStyle = '#05070B'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.5); g.addColorStop(0, 'rgba(60,80,120,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  } else if (tipo === 'lettera') {
    c.fillStyle = '#26303C'; c.fillRect(0, 0, w, h);                                              // il programma di scrittura
    c.fillStyle = '#171C24'; c.fillRect(0, 0, w, 34); for (let i = 0; i < 3; i++) { c.fillStyle = ['#E5584A', '#E8B23A', '#4FB86A'][i]; c.beginPath(); c.arc(20 + i * 22, 17, 6, 0, 7); c.fill(); }
    c.fillStyle = '#2E3A48'; c.fillRect(0, 34, w, 30); for (let i = 0; i < 9; i++) { c.fillStyle = '#6E7A8A'; c.fillRect(18 + i * 44, 44, 28, 10); }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(104, 76, w - 200, h); c.fillStyle = '#F8F5EC'; c.fillRect(98, 70, w - 200, h);       // il foglio
    c.fillStyle = '#1B2029'; c.font = FT(30, 800); if (titolo) c.fillText(titolo, 126, 116);
    c.fillStyle = '#C8CCD4'; c.fillRect(126, 128, 110, 4);
    const fine = testoFinto(c, 126, 154, w - 256, 12, { h: 9, gap: 17, col: '#7E8694', seme, k: scrivi, evidenzia });
    if (firma && scrivi > 0.97) { c.fillStyle = '#1B2029'; c.font = `italic 800 ${28}px Sub`; c.fillText(firma, 126, 154 + 12 * 17 + 30); }
    if (cursore && fine && scrivi < 0.999) { c.fillStyle = '#2A6AE8'; c.fillRect(fine[0] + 5, fine[1] - 12, 3, 24); }
  } else if (tipo === 'sito') {
    c.fillStyle = '#E8EBF0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#C9CFD8'; c.fillRect(0, 0, w, 36); c.fillStyle = '#F4F6F9'; c.beginPath(); c.roundRect(14, 5, 190, 31, 8); c.fill();
    c.fillStyle = '#EEF0F4'; c.fillRect(0, 36, w, 34); c.fillStyle = '#FFFFFF'; c.beginPath(); c.roundRect(70, 42, w - 140, 22, 11); c.fill();
    c.fillStyle = '#4FA36A'; c.beginPath(); c.arc(88, 53, 5, 0, 7); c.fill(); c.fillStyle = '#4A5260'; c.font = FT(15, 500); c.fillText(url, 104, 58);
    const g = c.createLinearGradient(0, 70, w, 70); g.addColorStop(0, '#1E3A5F'); g.addColorStop(1, '#2F5E8E'); c.fillStyle = g; c.fillRect(0, 70, w, 62);
    c.fillStyle = '#FFFFFF'; c.font = FT(30, 800); c.fillText(titolo || 'IL BLOG', 26, 113);
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(w - 260 + i * 62, 96, 44, 8); }
    c.fillStyle = '#FFFFFF'; c.fillRect(24, 146, w * 0.64, h - 146);
    c.fillStyle = '#D8DDE5'; c.fillRect(w * 0.64 + 44, 146, w - w * 0.64 - 68, 96); c.fillStyle = '#C0C7D2'; c.fillRect(w * 0.64 + 44, 254, w - w * 0.64 - 68, 70);
    c.fillStyle = '#1B2029'; c.beginPath(); c.roundRect(42, 162, w * 0.46, 16, 8); c.fill();
    c.fillStyle = '#D2D7DF'; c.fillRect(42, 192, 120, 78); c.fillStyle = '#9FB4CC'; c.fillRect(42, 192, 120, 54);
    testoFinto(c, 178, 194, w * 0.64 - 190, 5, { h: 8, gap: 15, col: '#9AA2AE', seme, k: scrivi });
    testoFinto(c, 42, 288, w * 0.64 - 40, 5, { h: 8, gap: 15, col: '#9AA2AE', seme: seme + 4, k: clamp(scrivi * 1.6 - 0.6) });
  } else if (tipo === 'commenti') {
    c.fillStyle = '#10141B'; c.fillRect(0, 0, w, h);
    const tutti = [['#E5584A', 'ASSURDO!!!', true], ['#3EA6FF', '', false], ['#E8B23A', 'CENTO ORE?!', true], ['#4FB86A', '', false], ['#B06AE8', 'NON È POSSIBILE', true], ['#3EA6FF', '', false], ['#E5584A', 'VERGOGNA!', true], ['#E8B23A', '', false], ['#4FB86A', 'CHE SCANDALO', true], ['#B06AE8', '', false]];
    const passo = 78, off = scorri % (passo * tutti.length);
    for (let j = -1; j < 7; j++) {
      const idx = ((Math.floor(off / passo) + j) % tutti.length + tutti.length) % tutti.length, [col, txt, arrabbiato] = tutti[idx];
      const y = 18 + j * passo - (off % passo);
      c.fillStyle = '#1C222C'; c.beginPath(); c.roundRect(20, y, w - 40, passo - 12, 12); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(54, y + (passo - 12) / 2, 20, 0, 7); c.fill();
      c.fillStyle = '#9AA3B2'; c.beginPath(); c.roundRect(90, y + 14, 92, 9, 4.5); c.fill();
      if (txt) { c.fillStyle = arrabbiato ? '#FF8A7A' : '#E6EAF0'; c.font = FT(24, 800); c.fillText(txt, 90, y + 50); } else testoFinto(c, 90, y + 34, w - 190, 2, { h: 8, gap: 15, col: '#5E6878', seme: idx * 3 + seme, k: 1, ultima: 0.5 });
      if (arrabbiato) { c.fillStyle = '#E5584A'; c.beginPath(); c.arc(w - 50, y + (passo - 12) / 2, 15, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.font = FT(22, 800); c.textAlign = 'center'; c.fillText('!', w - 50, y + (passo - 12) / 2 + 8); c.textAlign = 'left'; }
    }
    c.fillStyle = '#10141B'; c.fillRect(0, 0, w, 14);
  } else if (tipo === 'posta') {
    c.fillStyle = '#F2F4F7'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1F3A5F'; c.fillRect(0, 0, w, 40); c.fillStyle = '#FFFFFF'; c.font = FT(20, 800); c.fillText('POSTA', 18, 27);
    c.fillStyle = '#E4E8EE'; c.fillRect(0, 40, 210, h);
    for (let i = 0; i < 7; i++) { const y = 52 + i * 46; if (i === 1) { c.fillStyle = '#C9DAF2'; c.fillRect(0, y - 6, 210, 44); } c.fillStyle = i === 1 ? '#2A6AE8' : '#8A93A2'; c.beginPath(); c.arc(24, y + 16, 8, 0, 7); c.fill(); c.fillStyle = '#6E7786'; c.fillRect(44, y + 6, 100 + 40 * rg(i), 8); c.fillStyle = '#A9B0BC'; c.fillRect(44, y + 22, 130 * (0.5 + 0.5 * rg(i + 9)), 7); }
    c.fillStyle = '#1B2029'; c.font = FT(24, 800); if (oggetto) c.fillText(oggetto, 232, 84);
    c.fillStyle = '#C8CCD4'; c.fillRect(232, 96, 90, 4); c.fillStyle = '#9AA2AE'; c.beginPath(); c.arc(246, 130, 14, 0, 7); c.fill(); c.fillStyle = '#6E7786'; c.fillRect(270, 122, 130, 8); c.fillRect(270, 138, 90, 6);
    testoFinto(c, 232, 170, w - 270, 9, { h: 9, gap: 18, col: '#8C93A0', seme, k: scrivi, evidenzia });
  }
  c.restore();
}
// il televisore: 'notiziario' | 'film' | 'nero'
function disegnaTV(c, w, h, tipo, t, o = {}) {
  const { titolo = '', ticker = '' } = o;
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  if (tipo === 'nero') {
    c.fillStyle = '#05070A'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(120,140,170,0.10)'); g.addColorStop(0.45, 'rgba(120,140,170,0)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  } else if (tipo === 'film') {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1A1030'); g.addColorStop(0.55, '#7A3A58'); g.addColorStop(0.7, '#F0904A'); g.addColorStop(1, '#2A1420'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#120A18'; for (let i = 0; i < 14; i++) { const bw = 20 + 30 * rg(i), bh = 30 + 90 * rg(i + 5); c.fillRect(i * 38 - 10, h * 0.78 - bh, bw, bh + h); }
    c.fillStyle = '#FFE8B8'; c.beginPath(); c.arc(w * 0.7, h * 0.58, 16, 0, 7); c.fill();
    c.fillStyle = '#000'; c.fillRect(0, 0, w, 28); c.fillRect(0, h - 28, w, 28);
  } else {                                                                                       // notiziario
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#16315A'); g.addColorStop(1, '#0B1A33'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(80,140,230,0.22)'; c.beginPath(); c.arc(w * 0.78, h * 0.34, 62, 0, 7); c.fill(); c.strokeStyle = 'rgba(120,180,255,0.45)'; c.lineWidth = 3; for (const r of [62, 42, 22]) { c.beginPath(); c.arc(w * 0.78, h * 0.34, r, 0, 7); c.stroke(); }
    c.fillStyle = '#B8875E'; c.fillRect(0, h * 0.62, w, h * 0.38);                                  // la scrivania dello studio
    c.fillStyle = '#25364F'; c.beginPath(); c.moveTo(w * 0.16, h * 0.64); c.quadraticCurveTo(w * 0.2, h * 0.42, w * 0.3, h * 0.42); c.quadraticCurveTo(w * 0.4, h * 0.42, w * 0.44, h * 0.64); c.fill();     // la giacca
    c.fillStyle = '#E2B896'; c.beginPath(); c.arc(w * 0.3, h * 0.31, 26, 0, 7); c.fill(); c.fillStyle = '#3A2A20'; c.beginPath(); c.arc(w * 0.3, h * 0.27, 26, PI, 0); c.fill();
    c.fillStyle = '#E62117'; c.beginPath(); c.roundRect(14, 14, 58, 22, 5); c.fill(); c.fillStyle = '#FFF'; c.font = FT(15, 800); c.fillText('LIVE', 24, 31);
    c.fillStyle = '#E62117'; c.fillRect(0, h * 0.74, w, h * 0.12); c.fillStyle = '#FFFFFF'; c.font = FT(26, 800); c.fillText(titolo || 'ULTIM\'ORA', 22, h * 0.74 + 29);
    c.fillStyle = '#D6DCE6'; c.fillRect(0, h * 0.86, w, h * 0.14); c.fillStyle = '#16315A'; c.font = FT(20, 700);
    const txt = ticker || 'DIPENDENTI · ORE DI LAVORO · VIDEOGIOCHI · LETTERA APERTA · ', lw = c.measureText(txt).width + 40, off = ((t * 70) % lw);
    c.save(); c.beginPath(); c.rect(0, h * 0.86, w, h * 0.14); c.clip(); for (let k = -1; k < 3; k++) c.fillText(txt, k * lw - off, h * 0.86 + 25); c.restore();
  }
  c.restore();
}
// la veduta fuori dalla finestra (giorno | tramonto | notte): casette, alberi, lampioni; sulla tela 1024×512
function disegnaVeduta(c, w, h, k) {
  const cieli = k === 'giorno' ? [[0, '#86AEDB'], [0.7, '#D6E6F0'], [1, '#EEE8DA']] : k === 'tramonto' ? [[0, '#2B3A72'], [0.45, '#B86A8A'], [0.75, '#F2A05E'], [1, '#FFD9A0']] : [[0, '#050818'], [0.6, '#10183A'], [1, '#26305A']];
  const g = c.createLinearGradient(0, 0, 0, h); for (const [p, col] of cieli) g.addColorStop(p, col); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (k === 'notte') { for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * rg(i)})`; c.fillRect(rg(i * 3) * w, rg(i * 5) * h * 0.5, 2, 2); } c.fillStyle = 'rgba(244,240,222,0.95)'; c.beginPath(); c.arc(w * 0.8, h * 0.17, 24, 0, 7); c.fill(); }
  if (k === 'tramonto') { const s = c.createRadialGradient(w * 0.35, h * 0.72, 4, w * 0.35, h * 0.72, 150); s.addColorStop(0, 'rgba(255,240,200,0.95)'); s.addColorStop(0.3, 'rgba(255,190,110,0.5)'); s.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h); }
  if (k === 'giorno') for (let i = 0; i < 6; i++) { const x = rg(i + 3) * w, y = h * (0.1 + 0.3 * rg(i * 3)); const gg = c.createRadialGradient(x, y, 0, x, y, 90); gg.addColorStop(0, 'rgba(255,255,255,0.7)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.beginPath(); c.ellipse(x, y, 130, 38, 0, 0, 7); c.fill(); }
  const sagoma = k === 'giorno' ? ['#8E9AA6', '#6C7886', '#4C5A52'] : k === 'tramonto' ? ['#4A3A5A', '#2E2842', '#1C1A2A'] : ['#0B1024', '#080C1C', '#05070F'];
  for (let L = 0; L < 3; L++) {                                                                     // tre file di case, dalla più lontana
    const base = h * (0.68 + 0.09 * L), alte = 40 + 24 * L;
    for (let i = 0; i < 12 - L * 2; i++) {
      const bw = 70 + 70 * rg(i * 7 + L * 31), bhh = alte * (0.8 + 0.7 * rg(i * 11 + L * 5)), x = rg(i * 13 + L * 19) * w * 1.1 - 40;
      c.fillStyle = sagoma[L]; c.fillRect(x, base - bhh, bw, bhh + h); c.beginPath(); c.moveTo(x - 4, base - bhh); c.lineTo(x + bw / 2, base - bhh - 26 - 14 * rg(i)); c.lineTo(x + bw + 4, base - bhh); c.fill();
      if (k !== 'giorno') for (let q = 0; q < 3; q++) if (rg(i * 3 + q + L * 9) > 0.45) { c.fillStyle = k === 'notte' ? 'rgba(255,205,120,0.92)' : 'rgba(255,214,150,0.75)'; c.fillRect(x + 10 + q * 22, base - bhh * 0.7, 10, 14); }
    }
  }
  c.fillStyle = sagoma[2]; for (let i = 0; i < 7; i++) { const x = rg(i * 5 + 1) * w, r = 22 + 22 * rg(i); c.beginPath(); c.ellipse(x, h * 0.86, r, r * 1.5, 0, 0, 7); c.fill(); c.fillRect(x - 3, h * 0.86, 6, 40); }     // alberi
  if (k !== 'giorno') for (let i = 0; i < 4; i++) { const x = w * (0.12 + 0.26 * i); c.fillStyle = sagoma[2]; c.fillRect(x - 2, h * 0.7, 4, h * 0.3); const gg = c.createRadialGradient(x, h * 0.7, 0, x, h * 0.7, 60); gg.addColorStop(0, k === 'notte' ? 'rgba(255,214,140,0.95)' : 'rgba(255,210,150,0.8)'); gg.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, h * 0.7, 60, 0, 7); c.fill(); }
}

// ================================================================== 1. LA CASA: soggiorno e cucina di una famiglia normale, sera (CONDIVISA con gli altri gruppi)
// Stanza 6,8 × 4,8 × 2,0 (x −3,4…3,4; z −2,4…2,4; aperta verso +z). A sinistra la cucina, sotto la finestra la scrivania col portatile,
// a destra il divano girato verso la TV (sul muro destro). Ancore: vedi `ancore` e sets/ANCORE_c.md.
export async function setCasa() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x07080C);
  const Wd = 6.8, Dd = 4.8, Hd = 2.0, zB = -Dd / 2;
  // ---- materiali
  const muroBeige = MT.intonaco('#D4C3A4', 0.6), parati = pbr('#FFFFFF', { tex: T.parati('#2E4A50', '#3A5C62', 'righe'), scala: 0.9, mondo: true, bump: 0.2 });
  const pavimento = MT.assi('#A97C4E', 0.55);
  const legnoSc = MT.legno('#4E3322', 1.6), legnoCh = MT.legno('#9A6E44', 1.8), crema = pbr('#E8DFC9', { rough: 0.5, env: 0.3 }), verdeCuc = pbr('#3F6B66', { rough: 0.45, env: 0.35 });
  const ottone = MT.ottone('#C9A24E'), ferro = MT.ferro('#26282C', 0.02), inox = pbr('#C8CCD2', { metal: 0.7, rough: 0.28, env: 0.9 }), porcel = MT.porcellana('#EFE9DC');
  // ---- la stanza: il muro di fondo ha il buco della finestra
  const st = stanza(sc, { w: Wd, d: Dd, h: Hd, muri: muroBeige, pav: pavimento, battiscopa: '#F0EADB' });
  st.fondo.visible = false; st.lati[1].material = parati;                                           // il muro destro (TV) è a righe verde-petrolio
  const FX = -0.65, FW = 1.12, FY0 = 0.8, FY1 = 1.58;
  muroBucato(sc, muroBeige, { w: Wd, h: Hd, z: zB, buchi: [[FX - FW / 2, FX + FW / 2, FY0, FY1]] });
  const fin = finestra(sc, { x: FX, y: (FY0 + FY1) / 2, z: zB + 0.0, w: FW, h: FY1 - FY0, vista: null, telaio: '#F0EADB' });
  // la veduta: tre tele sovrapposte (giorno, tramonto, notte) che si dissolvono con `sera`
  const vedute = ['notte', 'tramonto', 'giorno'].map((k, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: tela(1024, 512, (c, w, h) => disegnaVeduta(c, w, h, k)), transparent: i > 0, depthWrite: i === 0, fog: false }));
    m.position.set(FX, 1.2, zB - 2.1 + i * 0.03); m.renderOrder = -3 + i; sc.add(m); return m;
  });                                                                                                // [0] notte (sotto, opaca), [1] tramonto, [2] giorno (sopra)
  // il pavimento della cucina: piastrelle
  { const tx = tela(512, 512, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#E4D8BE' : '#B7B493'; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(70,60,40,0.55)'; c.lineWidth = 5; c.strokeRect(i * 128, j * 128, 128, 128); }
      for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(80,60,40,${0.07 * rg(i)})`; c.fillRect(rg(i + 1) * w, rg(i + 2) * h, 3, 3); } }); tx.repeat.set(3.3, 2.5);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.6), pbr('#FFFFFF', { map: tx, rough: 0.35, env: 0.5 })); p.rotation.x = -PI / 2; p.position.set(-1.75, 0.003, -1.1); p.receiveShadow = true; sc.add(p); }

  // ---- la cucina: frigo, base con piano, lavello, fornelli, pensili, cappa
  const cuc = grp(sc);
  { const fr = rb(cuc, 0.42, 1.04, 0.38, 0.02, pbr('#BDC2C6', { metal: 0.12, rough: 0.5, env: 0.3 }), -3.1, 0.52, zB + 0.2);
    bx(cuc, 0.4, 0.006, 0.01, ferro, -3.1, 0.7, zB + 0.395); bx(cuc, 0.008, 0.16, 0.02, inox, -3.0, 0.8, zB + 0.4); bx(cuc, 0.008, 0.12, 0.02, inox, -3.0, 0.58, zB + 0.4);
    const mag = [['#E5584A', -3.2, 0.9], ['#3EA6FF', -3.12, 0.84], ['#E8B23A', -3.05, 0.92]]; for (const [col, x, y] of mag) bx(cuc, 0.035, 0.03, 0.006, lisc(col), x, y, zB + 0.397);
    bx(cuc, 0.1, 0.13, 0.004, pbr('#F8F5EC', { rough: 0.8 }), -3.18, 0.72, zB + 0.397); }
  const CX0 = -2.86, CX1 = -1.42, CLX = (CX0 + CX1) / 2, CL = CX1 - CX0;
  bx(cuc, CL, 0.44, 0.34, verdeCuc, CLX, 0.22, zB + 0.18);                                          // i mobili bassi
  for (let i = 0; i < 4; i++) { const x = CX0 + 0.18 + i * (CL / 4); bx(cuc, CL / 4 - 0.02, 0.38, 0.012, pbr('#4A7C76', { rough: 0.45, env: 0.35 }), x, 0.22, zB + 0.352); bx(cuc, 0.1, 0.012, 0.014, ottone, x, 0.37, zB + 0.362); }
  bx(cuc, CL + 0.04, 0.03, 0.38, legnoCh, CLX, 0.455, zB + 0.2);                                    // il piano di legno
  bx(cuc, 0.32, 0.006, 0.2, inox, CX0 + 0.5, 0.472, zB + 0.2); bx(cuc, 0.26, 0.004, 0.14, pbr('#2A2C30', { metal: 0.5, rough: 0.4 }), CX0 + 0.5, 0.476, zB + 0.2);   // il lavello
  cil(cuc, 0.008, 0.008, 0.12, inox, CX0 + 0.5, 0.53, zB + 0.06); bx(cuc, 0.012, 0.012, 0.09, inox, CX0 + 0.5, 0.585, zB + 0.1);                                  // il rubinetto
  for (const [dx, dz] of [[-0.07, -0.05], [0.07, -0.05], [-0.07, 0.06], [0.07, 0.06]]) { cil(cuc, 0.04, 0.04, 0.006, pbr('#15161A', { metal: 0.4, rough: 0.3 }), CX1 - 0.34 + dx, 0.473, zB + 0.2 + dz); }   // i fornelli
  // i pensili e la cappa
  for (const [x0, x1] of [[CX0, CX0 + 0.62], [CX1 - 0.62, CX1]]) { bx(cuc, x1 - x0, 0.44, 0.22, crema, (x0 + x1) / 2, 1.06, zB + 0.13); bx(cuc, (x1 - x0) / 2 - 0.02, 0.4, 0.01, pbr('#F2EBD9', { rough: 0.5 }), (x0 + x1) / 2 - (x1 - x0) / 4, 1.06, zB + 0.245); bx(cuc, (x1 - x0) / 2 - 0.02, 0.4, 0.01, pbr('#F2EBD9', { rough: 0.5 }), (x0 + x1) / 2 + (x1 - x0) / 4, 1.06, zB + 0.245); bx(cuc, 0.012, 0.1, 0.012, ottone, (x0 + x1) / 2 - 0.02, 0.92, zB + 0.255); }
  bx(cuc, 0.26, 0.05, 0.22, inox, CX0 + 0.66 + 0.18, 1.2, zB + 0.13); bx(cuc, 0.2, 0.012, 0.2, ferro, CX0 + 0.66 + 0.18, 1.226, zB + 0.13);
  // sul piano: il bollitore, le tazze, il cesto della frutta, il tagliere, il vaso
  { const boll = grp(cuc, CX1 - 0.34, 0.476, zB + 0.2); tornio(boll, [[0, 0], [0.055, 0], [0.06, 0.03], [0.05, 0.09], [0.03, 0.115], [0, 0.12]], pbr('#B8341E', { rough: 0.3, metal: 0.2, env: 0.7 }), 0, 0, 0); bx(boll, 0.012, 0.07, 0.012, ferro, 0.07, 0.06, 0, { rz: -0.4 });
    cil(boll, 0.012, 0.012, 0.01, ferro, 0, 0.125, 0); }
  { for (const [x, col] of [[CX0 + 0.08, '#E8DCC0'], [CX0 + 0.16, '#C8402E']]) tornio(cuc, [[0, 0], [0.026, 0], [0.03, 0.02], [0.032, 0.056], [0.03, 0.056], [0.026, 0.002]], lisc(col, { rough: 0.25 }), x, 0.47, zB + 0.1, { ombra: true });
    const cesto = grp(cuc, CX0 + 0.98, 0.47, zB + 0.18); tornio(cesto, [[0, 0], [0.07, 0.006], [0.09, 0.05], [0.085, 0.05], [0.065, 0.014], [0, 0.008]], MT.legno('#8A5A36', 3), 0, 0, 0);
    for (const [dx, dz, col] of [[-0.03, 0, '#D8362A'], [0.03, 0.01, '#E8B23A'], [0, -0.03, '#6AA84F'], [0.01, 0.035, '#E8862A']]) sfe(cesto, 0.026, lisc(col, { rough: 0.35 }), dx, 0.04, dz);
    bx(cuc, 0.2, 0.016, 0.12, MT.legno('#C0925E', 2), CX0 + 1.18, 0.478, zB + 0.2, { ry: 0.12 }); }
  { const vaso = grp(cuc, CX0 + 0.3, 0.47, zB + 0.07); tornio(vaso, [[0, 0], [0.03, 0], [0.036, 0.06], [0.022, 0.1], [0.02, 0.14], [0.026, 0.15], [0.018, 0.15], [0, 0.14]], pbr('#3E6AA8', { rough: 0.2, env: 0.8 }), 0, 0, 0);
    for (let i = 0; i < 5; i++) { const a = i * 1.25; bx(vaso, 0.004, 0.14, 0.004, pbr('#4E7A38', { rough: 0.7 }), Math.cos(a) * 0.01, 0.22, Math.sin(a) * 0.01, { rz: Math.cos(a) * 0.25, rx: Math.sin(a) * 0.25 }); sfe(vaso, 0.016, lisc(['#E8C23A', '#E8E4DC', '#D8584A'][i % 3]), Math.cos(a) * 0.04, 0.3, Math.sin(a) * 0.04); } }

  // ---- il tavolo di cucina con quattro sedie, tovaglia, centrotavola, lampada a sospensione
  const TX = -1.75, TZ = -0.55;
  const tavolo = grp(sc, TX, 0, TZ);
  bx(tavolo, 1.12, 0.035, 0.72, MT.legno('#B88A58', 1.8), 0, 0.4, 0); bx(tavolo, 0.92, 0.012, 0.58, pbr('#CFC6B0', { tex: T.stoffa('#CFC6B0'), scala: 5, rough: 0.9 }), 0, 0.4235, 0);   // piano e runner di stoffa
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(tavolo, 0.045, 0.4, 0.045, MT.legno('#8A5E36', 1.8), sx * 0.5, 0.2, sz * 0.31);
  const sedie = [];
  for (const [x, z, ry] of [[0, -0.55, 0], [0, 0.55, PI], [-0.76, 0, PI / 2], [0.76, 0, -PI / 2]]) { const s = await m3('sedia', { mat: MT.legno('#9A6A40', 1.6) }); s.position.set(TX + x, 0, TZ + z); s.rotation.y = ry; sc.add(s); sedie.push(s); }
  { const ct = grp(tavolo, 0.0, 0.4235, 0.0);                                                       // centrotavola: frutta e due tazze
    tornio(ct, [[0, 0], [0.09, 0.004], [0.12, 0.04], [0.114, 0.04], [0.084, 0.012], [0, 0.008]], pbr('#E8E0CE', { rough: 0.3, env: 0.5 }), 0.0, 0, 0.0);
    for (const [dx, dz, col, r] of [[-0.04, 0, '#E8862A', 0.032], [0.03, 0.02, '#E8C23A', 0.03], [0, -0.04, '#D8362A', 0.03], [0.02, 0.05, '#6AA84F', 0.028]]) sfe(ct, r, lisc(col, { rough: 0.35 }), dx, 0.05, dz);
    for (const [dx, dz, col] of [[-0.3, 0.1, '#3E6AA8'], [0.34, -0.12, '#E8DCC0']]) tornio(ct, [[0, 0], [0.028, 0], [0.032, 0.02], [0.034, 0.06], [0.031, 0.06], [0.026, 0.004]], lisc(col, { rough: 0.25 }), dx, 0, dz); }
  const pend = grp(sc, TX, 0, TZ);                                                                  // la lampada a sospensione
  cil(pend, 0.003, 0.003, 0.58, ferro, 0, 1.71, 0, { ombra: false });
  const paralume = tornio(pend, [[0.04, 0], [0.2, -0.16], [0.2, -0.165], [0.045, -0.015]], pbr('#1F4A33', { rough: 0.45, env: 0.25 }), 0, 1.44, 0, { seg: 32 }); paralume.material.side = THREE.DoubleSide;
  const lampPend = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), luce('#FFE2A8', 2.2)); lampPend.position.set(0, 1.36, 0); pend.add(lampPend);
  const alonePend = alone('#FFD590', 0.5, 0.5); alonePend.position.set(0, 1.36, 0); pend.add(alonePend);

  // ---- l'angolo del PC: scrivania sotto la finestra, sedia, lampada, tazza, fogli, cornice, mensola
  const scr = await m3('scrivania', { mat: MT.legno('#9A6A40', 1.6) }); scr.position.set(FX, 0, zB + 0.31); sc.add(scr);
  const sediaPC = await m3('sedia', { mat: MT.legno('#9A6A40', 1.6) }); sediaPC.position.set(FX + 0.02, 0, zB + 0.98); sediaPC.rotation.y = PI; sc.add(sediaPC);
  { const g = grp(sc, FX, 0.425, zB + 0.31);
    const lamp = await m3('lampada', { mat: MT.ottone('#B8913E') }); lamp.position.set(0.4, 0, -0.08); lamp.scale.setScalar(1.15); g.add(lamp);
    tornio(g, [[0, 0], [0.03, 0], [0.034, 0.02], [0.036, 0.07], [0.033, 0.07], [0.029, 0.004]], lisc('#C8402E', { rough: 0.25 }), -0.33, 0, 0.0);
    bx(g, 0.18, 0.004, 0.24, pbr('#F2EEE2', { rough: 0.8 }), -0.34, 0.002, 0.1, { ry: -0.2 }); bx(g, 0.16, 0.004, 0.22, pbr('#E8EEF8', { rough: 0.8 }), -0.3, 0.006, 0.1, { ry: 0.15 });
    const pc = grp(g, 0.42, 0, 0.1); tornio(pc, [[0, 0], [0.025, 0], [0.027, 0.07], [0, 0.07]], pbr('#3A3C44', { rough: 0.5 }), 0, 0, 0); for (let i = 0; i < 3; i++) bx(pc, 0.006, 0.1, 0.006, lisc(['#E5584A', '#3EA6FF', '#E8B23A'][i]), -0.01 + i * 0.01, 0.1, 0.0, { rz: (i - 1) * 0.15 });
    const fo = await m3('cornice', { mat: MT.ottone('#B8913E'), spessore: 0.003 }); fo.scale.setScalar(0.34); fo.position.set(0.22, 0.08, -0.12); g.add(fo);
    const fi = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.09), pbr('#FFFFFF', { map: dipinto('ritratto', 7), rough: 0.5 })); fi.position.set(0.22, 0.08, -0.095); g.add(fi); }
  { const mens = bx(sc, 1.0, 0.025, 0.2, MT.legno('#5A3A22', 2), FX + 0.05, 1.78, zB + 0.14);
    for (let i = 0; i < 3; i++) { const lib = await m3('libri'); lib.position.set(FX - 0.3 + i * 0.05, 1.791, zB + 0.14); lib.scale.setScalar(0.8); sc.add(lib); } }

  // ---- il portatile (si sposta con `portatile`: sul tavolo, sulla scrivania o spento/nascosto)
  const pcTex = telaViva(640, 400);
  const portatile = grp(sc); portatile.visible = false;
  { const alu = pbr('#8A8F98', { metal: 0.3, rough: 0.5, env: 0.3 });
    rb(portatile, 0.31, 0.012, 0.21, 0.004, alu, 0, 0.006, 0);
    const tast = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.1), pbr('#FFFFFF', { map: tela(512, 200, (c, w, h) => { c.fillStyle = '#16181D'; c.fillRect(0, 0, w, h); for (let r = 0; r < 5; r++) for (let q = 0; q < 14; q++) { c.fillStyle = '#2A2D35'; c.beginPath(); c.roundRect(10 + q * 35.5, 10 + r * 36, 31, 31, 5); c.fill(); } }), rough: 0.6 }));
    tast.rotation.x = -PI / 2; tast.position.set(0, 0.0125, -0.015); portatile.add(tast);
    rb(portatile, 0.09, 0.0015, 0.06, 0.004, pbr('#9AA0AA', { metal: 0.5, rough: 0.4 }), 0, 0.0128, 0.08);
    const coperchio = grp(portatile, 0, 0.012, -0.105); coperchio.rotation.x = -0.32;
    rb(coperchio, 0.31, 0.205, 0.008, 0.005, alu, 0, 0.1025, 0);
    bx(coperchio, 0.29, 0.185, 0.001, pbr('#0B0C10', { rough: 0.3 }), 0, 0.1025, 0.0044, { ombra: false });
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.175), new THREE.MeshBasicMaterial({ map: pcTex, toneMapped: true })); sch.material.color.setScalar(0.58); sch.position.set(0, 0.1025, 0.0052); coperchio.add(sch);
    portatile.userData.schermo = sch; }
  const lucePC = punto(sc, 0xCFE4FF, 0, 2.2, [0, 0.6, 0]);

  // ---- il salotto: divano girato verso la TV, tavolino, tappeto, lampada a stelo, cuscini, plaid
  const SX = 1.3, SZ = -1.3, SRY = 0.8;
  const salotto = grp(sc, SX, 0, SZ, SRY);
  const divano = await m3('divano', { mat: MT.stoffa('#D9A040', { scala: 7 }) }); divano.scale.set(1.3, 1.05, 1.1); salotto.add(divano);
  for (const [dx, col, rz] of [[-0.55, '#2E5A5E', 0.18], [0.55, '#E8DCC0', -0.14], [-0.42, '#B8433A', -0.2]]) rb(salotto, 0.17, 0.17, 0.05, 0.03, MT.stoffa(col, { scala: 8 }), dx, 0.37, -0.1, { rz, rx: -0.25 });
  { const pl = rb(salotto, 0.5, 0.025, 0.22, 0.01, MT.lana('#6B2E3A', 4), 0.35, 0.30, 0.05, { rx: -0.05 }); const pl2 = rb(salotto, 0.5, 0.18, 0.025, 0.01, MT.lana('#6B2E3A', 4), 0.35, 0.40, -0.2, { rx: 0.1 }); pl2.visible = false; }
  const tappeto = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), pbr('#FFFFFF', { map: tappetoOrientale('#7A2A2E', 4), rough: 1 })); tappeto.rotation.x = -PI / 2; tappeto.position.set(0, 0.004, 1.0); tappeto.receiveShadow = true; salotto.add(tappeto);
  { const tav = grp(salotto, 0, 0, 0.95);
    bx(tav, 0.6, 0.03, 0.34, MT.legno('#7A4E2E', 1.8), 0, 0.24, 0); bx(tav, 0.5, 0.016, 0.26, MT.legno('#6A4226', 1.8), 0, 0.1, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(tav, 0.03, 0.24, 0.03, MT.legno('#5A3820', 1.8), sx * 0.27, 0.12, sz * 0.14);
    const ciotola = tornio(tav, [[0, 0], [0.05, 0.004], [0.075, 0.05], [0.07, 0.05], [0.046, 0.012], [0, 0.008]], pbr('#E8E0CE', { rough: 0.3, env: 0.5 }), -0.12, 0.255, 0.0);
    for (let i = 0; i < 7; i++) sfe(tav, 0.018, lisc('#F4E6B8', { rough: 0.8 }), -0.12 + (rg(i) - 0.5) * 0.07, 0.3 + 0.012 * (i % 2), (rg(i + 4) - 0.5) * 0.07);
    tornio(tav, [[0, 0], [0.028, 0], [0.032, 0.02], [0.034, 0.06], [0.031, 0.06], [0.026, 0.004]], lisc('#C8402E', { rough: 0.25 }), 0.16, 0.255, -0.05);
    bx(tav, 0.05, 0.012, 0.15, pbr('#16181D', { rough: 0.4 }), 0.1, 0.262, 0.08, { ry: 0.5 }); bx(tav, 0.15, 0.006, 0.11, pbr('#F2E8D0', { rough: 0.8 }), 0.0, 0.258, 0.06, { ry: -0.2 }); }
  { const lp = grp(salotto, -0.95, 0, -0.1);                                                        // la lampada a stelo
    cil(lp, 0.07, 0.08, 0.02, ferro, 0, 0.01, 0); cil(lp, 0.008, 0.008, 1.12, ferro, 0, 0.58, 0);
    const par = tornio(lp, [[0.07, 0], [0.13, 0.17], [0.125, 0.172], [0.065, 0.01]], pbr('#F2DDB0', { rough: 0.9, emissivo: '#FFC878', emK: 0.9 }), 0, 1.08, 0, { seg: 32 }); par.material.side = THREE.DoubleSide; lp.userData.par = par;
    const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), luce('#FFE4B0', 2.0)); bulbo.position.set(0, 1.12, 0); lp.add(bulbo); salotto.userData.lampada = lp; }
  // la TV (sul muro destro, girata verso il divano) con il suo mobile
  const TVX = 3.0, TVZ = 0.28, TVRY = -2.25;
  const tvG = grp(sc, TVX, 0, TVZ, TVRY);
  rb(tvG, 0.86, 0.26, 0.34, 0.01, MT.legno('#8A6038', 1.6), 0, 0.15, 0); bx(tvG, 0.8, 0.012, 0.3, MT.legno('#6A4426', 1.6), 0, 0.15, 0.002);
  for (const [dx, dz] of [[-0.38, -0.12], [0.38, -0.12], [-0.38, 0.12], [0.38, 0.12]]) bx(tvG, 0.03, 0.02, 0.03, ferro, dx, 0.01, dz);
  rb(tvG, 0.7, 0.4, 0.035, 0.008, pbr('#0C0D10', { rough: 0.3, metal: 0.4, env: 0.8 }), 0, 0.5, 0); bx(tvG, 0.06, 0.1, 0.04, ferro, 0, 0.3, -0.02);
  const tvTex = telaViva(512, 288);
  const tvSch = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.37), new THREE.MeshBasicMaterial({ map: tvTex })); tvSch.position.set(0, 0.5, 0.0185); tvG.add(tvSch);
  { for (const [dx, h, col] of [[-0.3, 0.2, '#E8DCC0'], [-0.25, 0.14, '#8A5A36']]) { /* soprammobili sul mobile */ void dx; void h; void col; } }
  // il mobile con cose sopra: vaso, cornici (a sinistra e a destra della TV)
  { const v = grp(tvG, -0.36, 0.156, 0.0); tornio(v, [[0, 0], [0.03, 0], [0.04, 0.06], [0.025, 0.12], [0.022, 0.16], [0.03, 0.17], [0.02, 0.17], [0, 0.16]], pbr('#6E8A6A', { rough: 0.25, env: 0.8 }), 0, 0, 0);
    const fo2 = await m3('cornice', { mat: MT.ottone('#B8913E'), spessore: 0.003 }); fo2.scale.setScalar(0.3); fo2.position.set(0.37, 0.09, 0.05); tvG.add(fo2); }
  const luceTV = punto(sc, 0x8AB0FF, 0, 5, [TVX - 0.55, 0.55, TVZ - 0.4]);

  // ---- le pareti: quadri, una libreria, la porta d'ingresso con attaccapanni, un orologio
  { const lib = await m3('libreria', { mat: MT.legno('#8A5A36', 1.2) }); lib.scale.set(0.85, 0.85, 0.85); lib.position.set(2.7, 0, zB + 0.21); sc.add(lib);
    for (const [ri, ny] of [[0, 0.36], [1, 0.7], [2, 1.05], [3, 1.4]]) { const fila = grp(sc, 2.7 - 0.55, ny + 0.012, zB + 0.2); let x = 0; for (let i = 0; x < 1.04; i++) { const bw = 0.025 + 0.04 * rg(i * 3 + ri * 17), bh = 0.15 + 0.12 * rg(i * 5 + ri * 7); if (rg(i + ri * 3) < 0.14) { x += 0.06; continue; } bx(fila, bw - 0.003, bh, 0.12, pbr(['#7A2A2E', '#2E4A5E', '#C9A24E', '#E8DCC0', '#3E5A3A', '#5A3E5E', '#B8622E'][Math.floor(rg(i * 9 + ri) * 7)], { rough: 0.7 }), x + bw / 2, bh / 2, 0); x += bw; } } }
  { const cq = [[0.88, 1.3, zB + 0.06, 0.5, 0.36, 'paesaggio', 14, 0], [1.42, 1.46, zB + 0.06, 0.32, 0.42, 'ritratto', 21, 0], [1.78, 1.28, zB + 0.06, 0.24, 0.18, 'mare', 3, 0]];
    for (const [x, y, z, w, h, tipo, sem] of cq) { bx(sc, w + 0.04, h + 0.04, 0.02, MT.legno('#3A2416', 2), x, y, z); const q = quadro(w, h, dipinto(tipo, sem)); q.position.set(x, y, z + 0.012); sc.add(q); } }
  { const ro = grp(sc, 3.335, 1.45, -1.35, -PI / 2);                                              // orologio sul muro destro
    cil(ro, 0.1, 0.1, 0.02, pbr('#F4F0E4', { rough: 0.4 }), 0, 0, 0, { rx: PI / 2 }); cil(ro, 0.108, 0.108, 0.016, MT.ottone('#B8913E'), 0, 0, -0.003, { rx: PI / 2 });
    bx(ro, 0.006, 0.075, 0.004, ferro, 0, 0.035, 0.012, { ombra: false }); bx(ro, 0.006, 0.05, 0.004, ferro, 0.022, 0.012, 0.012, { rz: -1.2, ombra: false }); }
  { const por = await m3('porta_pannelli'); por.scale.set(0.8, 0.74, 0.8); por.rotation.y = PI / 2; por.position.set(-3.355, 0, 1.3); sc.add(por);
    const att = await m3('attaccapanni'); att.scale.setScalar(0.7); att.position.set(-3.1, 0, 0.45); sc.add(att); }
  { const pa = await m3('palma'); pa.scale.setScalar(0.62); pa.position.set(0.42, 0, zB + 0.4); sc.add(pa); const vp = await m3('vaso_palma'); vp.scale.setScalar(0.62); vp.position.set(0.42, 0, zB + 0.4); sc.add(vp); }
  { const te = (x) => { const t = m3('tenda', { mat: MT.velluto('#9A4650') }); return t.then((o) => { o.scale.set(0.85, 0.62, 1.0); o.position.set(x, 0.67, zB + 0.1); sc.add(o); }); }; await te(FX - FW / 2 - 0.18); await te(FX + FW / 2 + 0.18);
    bx(sc, FW + 0.7, 0.014, 0.014, ottone, FX, 1.72, zB + 0.08); }

  // ---- luci (tutte controllate da `sera`)
  const { hemi, sole } = luci(sc, { hemi: [0xF2E8D8, 0x3A2A20, 0.5], sole: { da: [-2.5, 3.4, -7.5], a: [0.1, 0, 0.2], k: 2.4, colore: 0xFFE0B8 }, box: 5, ombra: 2048 });
  const lampadina = punto(sc, 0xFFB868, 0, 4.5, [SX - 0.62, 1.12, SZ + 0.2]);                      // lampada a stelo
  const sospesa = punto(sc, 0xFFD590, 0, 4.5, [TX, 1.15, TZ]);                                       // sopra il tavolo
  const polv = polvere(240, [-2.2, 0.2, -2.1], [1.6, 1.9, 1.0], { colore: '#FFE6B8', dim: 0.008, opacita: 0.38 }); sc.add(polv);
  const fascio = raggio(V(FX, 1.2, zB), V(FX + 1.1, 0, zB + 2.0), 1.0, { colore: '#FFD2A0', opacita: 0.2, fine: 1.8 }); sc.add(fascio);
  const col = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  const tmp = new THREE.Color();

  // ---- ancore: p = pavimento (in piedi) o altezza della seduta (seduto), ry = verso dove guarda il personaggio (0 = verso +z)
  const gira = (dx, dz, ry0, cx, cz) => [cx + dx * Math.cos(ry0) + dz * Math.sin(ry0), cz - dx * Math.sin(ry0) + dz * Math.cos(ry0)];
  const sof = (dx) => { const [x, z] = gira(dx, 0.02, SRY, SX, SZ); return { p: [x, 0.28, z], ry: SRY }; };
  const ancore = {
    divano_s: sof(-0.34), divano_c: sof(0), divano_d: sof(0.34), divano: sof(0),
    tavolo_a: { p: [TX, 0.26, TZ - 0.5], ry: 0 }, tavolo_b: { p: [TX, 0.26, TZ + 0.5], ry: PI }, tavolo_c: { p: [TX - 0.7, 0.26, TZ], ry: PI / 2 }, tavolo_d: { p: [TX + 0.7, 0.26, TZ], ry: -PI / 2 },
    scrivania: { p: [FX + 0.02, 0.26, zB + 0.93], ry: PI },
    cucina: { p: [CLX + 0.1, 0, zB + 0.62], ry: PI }, frigo: { p: [-3.1, 0, zB + 0.62], ry: PI }, finestra: { p: [FX, 0, zB + 1.15], ry: PI },
    tv: { p: [TVX - 0.75, 0, TVZ - 0.5], ry: PI / 2 + 0.5 }, porta: { p: [-2.8, 0, 1.3], ry: -PI / 2 }, centro: { p: [0.2, 0, 0.5], ry: 0 }, soglia: { p: [0.2, 0, 1.9], ry: 0 },
  };
  // dove sta il portatile e verso dove guarda lo schermo (ry = direzione dello schermo, cioè dove sta chi lo usa)
  const POSTI = { tavolo_b: { p: [TX + 0.1, 0.4235 + 0.0, TZ + 0.1], ry: 0 }, tavolo_a: { p: [TX + 0.1, 0.4235, TZ - 0.1], ry: PI }, scrivania: { p: [FX, 0.425, zB + 0.42], ry: 0 } };

  function update(t, o = {}) {
    const { schermo = 'lettera', scrivi = 1, titolo = '', firma = '', url = 'www.blog.net', scorri = 0, oggetto = '', evidenzia = null, seme = 1,
      tv = 'nero', tvTitolo = '', tvTicker = '', sera = 0.85, lampade = null, portatile: pos = 'tavolo_b', luceSole = 1 } = o;
    // ora del giorno
    const dk = clamp(1 - sera / 0.42), tr = clamp(1 - Math.abs(sera - 0.55) / 0.4);
    vedute[1].material.opacity = clamp(tr * 1.4); vedute[2].material.opacity = clamp(dk * 1.6);
    const giorno = clamp(1 - sera * 1.6), notte = sm(0.45, 0.95, sera);
    hemi.intensity = lerp(1.25, 0.36, sm(0.1, 1, sera)); hemi.color.copy(col('#F4EAD8', '#5A70A8', sm(0.3, 1, sera))); hemi.groundColor.copy(col('#3A2A20', '#10141E', sera));
    sole.intensity = luceSole * lerp(3.0, 0.9, sm(0.5, 1, sera)) * (0.85 + 0.15 * (1 - sera)); sole.color.copy(sera < 0.55 ? col('#FFE6C4', '#FFA060', sm(0.15, 0.55, sera)) : col('#FFA060', '#6C86D0', sm(0.55, 1, sera)));
    const acc = lampade === null ? sm(0.28, 0.6, sera) : lampade;
    lampadina.intensity = 4.6 * acc; sospesa.intensity = 2.6 * acc;
    salotto.userData.lampada.userData.par.material.emissiveIntensity = 0.15 + 0.9 * acc; lampPend.material.color.set('#FFE2A8').multiplyScalar(0.3 + 1.9 * acc); alonePend.material.opacity = 0.5 * acc; alonePend.visible = acc > 0.02;
    fascio.visible = luceSole > 0 && sera < 0.8; fascio.userData.mat.opacity = 0.2 * (1 - sera * 0.8) * luceSole;
    // la TV
    tvTex.ridisegna(`${tv}|${tvTitolo}|${tvTicker}|${tv === 'notiziario' ? Math.floor(t * 30) : 0}`, (c, w, h) => disegnaTV(c, w, h, tv, t, { titolo: tvTitolo, ticker: tvTicker }));
    const accesa = tv !== 'nero'; luceTV.intensity = accesa ? 3.6 * (0.9 + 0.1 * Math.sin(t * 17 + Math.sin(t * 3.1) * 2)) * (tv === 'film' ? 1.2 : 1) : 0;
    luceTV.color.set(tv === 'film' ? '#FFB07A' : '#8AB0FF'); tvSch.material.color.setScalar(accesa ? 1.0 : 0.7);
    // il portatile
    const P = POSTI[pos]; portatile.visible = !!P && schermo !== 'nessuno';
    if (P) { portatile.position.set(P.p[0], P.p[1], P.p[2]); portatile.rotation.y = P.ry; }
    const q = Math.round(clamp(scrivi) * 60) / 60, sc2 = Math.round(scorri / 3) * 3, cur = Math.floor(t * 2) % 2;
    pcTex.ridisegna(`${schermo}|${q}|${titolo}|${firma}|${url}|${sc2}|${oggetto}|${seme}|${cur}|${evidenzia}`, (c, w, h) => disegnaPC(c, w, h, schermo, { scrivi: q, titolo, firma, url, scorri: sc2, oggetto, seme, cursore: cur === 1, evidenzia }));
    lucePC.visible = portatile.visible && schermo !== 'buio'; lucePC.intensity = lucePC.visible ? 0.45 : 0; if (P) lucePC.position.set(P.p[0] + Math.sin(P.ry) * 0.25, P.p[1] + 0.16, P.p[2] + Math.cos(P.ry) * 0.25);
    polv.aggiorna(t);
  }
  update(0, {});
  return { scene: sc, update, ancore, portatile, tvG, tavolo, salotto };
}

// ================================================================== NEW YORK di notte: la terrazza sul tetto con lo skyline grande (un set per Cap. 7)
// facciata di grattacielo con le finestre in file (alcune accese): una tela 128×256 che si ripete
const TORRI = {};
function texTorre(seme, { accese = 0.34, base = '#0E1424' } = {}) {
  const chiave = `${seme}|${accese}|${base}`;
  return TORRI[chiave] || (TORRI[chiave] = tela(128, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(255,255,255,${0.025 + 0.03 * rg(i + seme)})`; c.fillRect(i * (w / 4), 0, 2, h); }
    for (let y = 8; y < h - 8; y += 18) for (let x = 8; x < w - 8; x += 14) {
      if (rg(x * 0.73 + y * 1.31 + seme * 7.1) < accese) { const k = rg(x + y * 2.3 + seme); c.fillStyle = k < 0.6 ? `rgba(255,${200 + 40 * rg(x + y)},${120 + 50 * rg(y)},0.95)` : k < 0.85 ? 'rgba(220,235,255,0.9)' : 'rgba(255,170,90,0.95)'; }
      else c.fillStyle = 'rgba(30,40,62,0.9)';
      c.fillRect(x, y, 8, 10);
    }
  }));
}
// un palazzo «a scatola» con le finestre sulle quattro facce (repeat in metri: 5,4 m × 11,4 m per tela)
function palazzo(padre, x, z, w, d, yBase, yTop, seme, { accese = 0.34, base = '#0E1424', tetto = '#0A0E1A', cs = 1 } = {}) {
  const h = yTop - yBase, laterale = (larg) => { const t = texTorre(seme, { accese, base }).clone(); t.repeat.set(Math.max(1, larg / (5.4 * cs)), Math.max(1, h / (11.4 * cs))); t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, fog: true }); };
  const mx = laterale(d), mz = laterale(w), mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(tetto), fog: true });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mx, mx, mt, mt, mz, mz]); m.position.set(x, yBase + h / 2, z); padre.add(m); return m;
}
// lo skyline: quattro file di palazzi a profondità diverse; la nebbia della scena dissolve quelli lontani. Restituisce le luci rosse da far lampeggiare.
function skylineNotte(padre, seme = 3) {
  const file = [[-15, -21, -4, 9, 2.6, 5.0, 11, -34, 34, 0.30, 1.5], [-26, -38, 2, 23, 3.4, 7.4, 15, -52, 52, 0.34, 1.3], [-46, -70, 9, 40, 4.5, 10, 16, -85, 85, 0.40, 1.1], [-80, -115, 20, 58, 6, 13, 14, -125, 125, 0.5, 0.9]];
  const rossi = [];
  file.forEach(([z0, z1, h0, h1, w0, w1, n, xa, xb, acc, cs], r) => {
    for (let i = 0; i < n; i++) {
      const a = seme * 17 + r * 101 + i, w = w0 + (w1 - w0) * rg(a * 1.3), d = w0 + (w1 - w0) * rg(a * 2.1), x = xa + (xb - xa) * ((i + rg(a * 3.7)) / n), z = z0 + (z1 - z0) * rg(a * 4.9), yt0 = h0 + (h1 - h0) * rg(a * 5.3);
      if (Math.abs(x) < 5 && r === 0) continue;                                                  // lascia libero il centro vicino
      const corr = 22 * (5 - z) / 83, lib = Math.abs(x - corr) < 7, yt = lib ? Math.min(yt0, 3 + 3 * rg(a * 9.1)) : yt0;   // il corridoio verso l'Empire State: palazzi bassi
      palazzo(padre, x, z, w, d, -45, yt, Math.floor(rg(a * 6.1) * 5), { accese: acc + 0.1 * rg(a), cs, base: ['#0E1424', '#101828', '#0C1220', '#131B2E'][Math.floor(rg(a * 7.7) * 4)] });
      if (yt > 22 && rg(a * 8.3) > 0.4) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xFF2A2A, fog: false })); l.position.set(x, yt + 0.4, z + d / 2 + 0.1); padre.add(l); rossi.push(l); }
    }
  });
  // l'Empire State Building: i gradoni illuminati e l'antenna (dal 1931, sullo sfondo)
  const emp = new THREE.Group(); emp.position.set(22, -45, -78); padre.add(emp);
  let y = 0; const tiers = [[8, 34], [6.4, 12], [5, 9], [3.6, 7], [2.2, 5]];
  tiers.forEach(([w, h], i) => {
    const cima = i >= 2; const mat = cima ? new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE6B8').multiplyScalar(0.9), fog: true }) : (() => { const t = texTorre(2, { accese: 0.55, base: '#10182A' }).clone(); t.repeat.set(w / 4.9, h / 10.3); t.needsUpdate = true; const m2 = new THREE.MeshBasicMaterial({ map: t, fog: true }); return m2; })();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), mat); m.position.set(0, y + h / 2, 0); emp.add(m); y += h; });
  { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.25, 9, 8), new THREE.MeshBasicMaterial({ color: 0xE8DCC0, fog: true })); sp.position.y = y + 4.5; emp.add(sp);
    const lr = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xFF3A2A, fog: false })); lr.position.y = y + 9.2; emp.add(lr); rossi.push(lr);
    const al = alone('#FFE1A8', 14, 0.35); al.position.set(0, y - 10, 2); emp.add(al); }
  return rossi;
}

export async function setNY() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x070B18); sc.fog = new THREE.Fog(0x16204A, 26, 135);
  // ---- il cielo notturno (cilindro intorno): stelle, bagliore arancione all'orizzonte e la luna grande
  sc.add(fondale(tela(2048, 1024, (c, w, h) => {
    cielo(c, w, h, [[0, '#03050E'], [0.45, '#0A1230'], [0.66, '#27305E'], [0.71, '#6A4A66'], [0.75, '#2A2444'], [1, '#05060C']], { stelle: 420, seme: 33 });
    const g = c.createRadialGradient(w * 0.62, h * 0.33, 4, w * 0.62, h * 0.33, 150); g.addColorStop(0, 'rgba(255,248,226,1)'); g.addColorStop(0.14, 'rgba(255,244,214,0.95)'); g.addColorStop(0.16, 'rgba(210,222,255,0.35)'); g.addColorStop(1, 'rgba(150,170,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(w * 0.62, h * 0.33, 150, 0, 7); c.fill();
  }), 118, 80));
  const rossi = skylineNotte(sc, 3);
  // ---- la terrazza: soletta di cemento, parapetto di mattoni su tre lati (il davanti è aperto), tutto a misura di pupazzetto (adulto ~1 m)
  const cemento = MT.pietra('#76746F', 0.5, true);
  const mattoniM = MT.mattoni('#7A4A3A', 0.7, true), pietraM = MT.pietra('#9A978E', 0.6, true);
  const Wt = 9.4, Dt = 6.6, zB = -3.3;
  const sol = bx(sc, Wt, 0.6, Dt, cemento, 0, -0.3, 0); sol.castShadow = false;
  for (const [w, d, x, z] of [[Wt, 0.22, 0, zB + 0.11], [0.22, Dt, -Wt / 2 + 0.11, 0], [0.22, Dt, Wt / 2 - 0.11, 0]]) { bx(sc, w, 0.5, d, mattoniM, x, 0.25, z); bx(sc, w + (d === 0.22 ? 0.06 : 0), 0.05, d + (w === 0.22 ? 0.06 : 0.06), pietraM, x, 0.525, z); }
  // il casotto dell'ascensore (a sinistra) con la porta accesa e il tettuccio
  const casotto = grp(sc, -3.5, 0, -1.9);
  bx(casotto, 1.5, 1.8, 1.4, pbr('#8A8780', { tex: T.pietra('#8A8780'), scala: 0.6, mondo: true, rough: 0.9 }), 0, 0.9, 0); bx(casotto, 1.7, 0.08, 1.6, pbr('#4A4C52', { rough: 0.8 }), 0, 1.84, 0);
  bx(casotto, 0.62, 1.32, 0.06, pbr('#2A2C30', { rough: 0.6 }), 0.15, 0.66, 0.71);
  const portaLuce = quadro(0.5, 1.22, carta((c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#FFE2A8'); g.addColorStop(1, '#F2A858'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,70,30,0.8)'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = 'rgba(255,250,230,0.9)'; c.fillRect(34, 34, w - 68, h * 0.3); c.strokeStyle = 'rgba(120,70,30,0.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 34); c.lineTo(w / 2, 34 + h * 0.3); c.moveTo(34, 34 + h * 0.15); c.lineTo(w - 34, 34 + h * 0.15); c.stroke(); c.strokeRect(34, h * 0.5, w - 68, h * 0.4); }, 128, 300), { emK: 1.1 }); portaLuce.position.set(0.15, 0.64, 0.745); casotto.add(portaLuce);
  bx(casotto, 0.3, 0.04, 0.12, ferro2(), 0.15, 1.46, 0.78); { const lamp = cil(casotto, 0.06, 0.08, 0.1, pbr('#2A2C30', { rough: 0.5 }), 0.15, 1.52, 0.8); void lamp; }
  const lucePorta = punto(sc, 0xFFB870, 3.6, 7, [-3.35, 1.1, -0.85]);
  // il serbatoio d'acqua su palafitte (in fondo a destra)
  const sbt = grp(sc, 3.3, 0, -2.25);
  const legnoT = MT.legno('#5A3E2A', 3), ferT = MT.ferro('#1E2024', 0.05);
  for (const [dx, dz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) bx(sbt, 0.06, 1.55, 0.06, ferT, dx, 0.775, dz);
  cil(sbt, 0.52, 0.5, 0.95, legnoT, 0, 2.03, 0, { seg: 28 });
  for (const yy of [1.7, 2.03, 2.36]) cil(sbt, 0.535, 0.535, 0.03, ferT, 0, yy, 0, { seg: 28 });
  mesh(sbt, new THREE.ConeGeometry(0.64, 0.36, 28), MT.legno('#3E2A1C', 3), 0, 2.68, 0);
  // l'antenna con la luce rossa, i condizionatori, il tubo di scarico col vapore
  const ant = grp(sc, 4.2, 0, -2.85); cil(ant, 0.02, 0.03, 3.4, ferT, 0, 1.7, 0); bx(ant, 0.5, 0.02, 0.02, ferT, 0, 2.6, 0); bx(ant, 0.34, 0.02, 0.02, ferT, 0, 3.0, 0);
  const lAnt = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xFF2A2A })); lAnt.position.set(0, 3.42, 0); ant.add(lAnt);
  for (const [x, z, k] of [[-2.5, -2.9, 1], [-1.8, -2.95, 0.8], [2.3, -2.9, 1.1]]) {
    const ac = grp(sc, x, 0, z); bx(ac, 0.8 * k, 0.5 * k, 0.5, pbr('#8A8E96', { rough: 0.7, metal: 0.1, env: 0.2 }), 0, 0.25 * k + 0.5 * 0, 0); const dz = 0.26;
    cil(ac, 0.19 * k, 0.19 * k, 0.02, pbr('#16181C', { rough: 0.5 }), 0, 0.27 * k, dz, { rx: PI / 2 }); for (let i = -2; i <= 2; i++) bx(ac, 0.34 * k, 0.012, 0.012, ferT, 0, 0.27 * k + i * 0.05 * k, dz + 0.012);
    bx(ac, 0.8 * k, 0.04, 0.55, pbr('#8A8E94', { rough: 0.7 }), 0, 0.52 * k, 0); }
  const sfiato = grp(sc, -3.0, 0, -2.6); cil(sfiato, 0.07, 0.07, 0.9, pbr('#7C7F86', { metal: 0.5, rough: 0.5, env: 0.5 }), 0, 0.45, 0); cil(sfiato, 0.11, 0.11, 0.05, pbr('#7C7F86', { metal: 0.5, rough: 0.5 }), 0, 0.92, 0);
  const vapore = fumo(7, [-3.05, 0.95, -2.65], [-2.9, 3.0, -2.5], { colore: '#AEB8D6', dim: 0.8, opacita: 0.1, vel: 0.08 }); sc.add(vapore);
  // il tavolino rotondo con due sedie, due bicchieri, una bottiglia e il lumino
  const tav = grp(sc, 1.0, 0, 0.9);
  cil(tav, 0.4, 0.4, 0.035, pbr('#2A2E36', { metal: 0.5, rough: 0.35, env: 0.6 }), 0, 0.42, 0, { seg: 32 }); cil(tav, 0.03, 0.05, 0.4, ferT, 0, 0.2, 0); cil(tav, 0.2, 0.22, 0.02, ferT, 0, 0.01, 0);
  for (const [dx, ry] of [[-0.62, -PI / 2], [0.62, PI / 2]]) { const s = await m3('sedia', { mat: MT.legno('#5A5F68', 1.2) }); s.position.set(dx, 0, 0); s.rotation.y = ry; tav.add(s); }
  for (const dx of [-0.12, 0.14]) tornio(tav, [[0, 0], [0.03, 0], [0.034, 0.05], [0.032, 0.1], [0.028, 0.1], [0.026, 0.004]], pbr('#F2C078', { rough: 0.15, env: 0.8, trasp: 0.7 }), dx, 0.4385, dx * 0.4);
  tornio(tav, [[0, 0], [0.04, 0], [0.04, 0.16], [0.018, 0.2], [0.018, 0.26], [0.014, 0.26], [0.014, 0.2], [0, 0.16]], pbr('#2E5A3A', { rough: 0.15, env: 0.8 }), 0.02, 0.4385, -0.06);
  const lumino = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), luce('#FFC86A', 3)); lumino.position.set(0, 0.47, 0.02); tav.add(lumino);
  // le fioriere lungo il parapetto
  for (let i = 0; i < 5; i++) { const x = -3.2 + i * 1.55 + (i > 2 ? 0.2 : 0), f = grp(sc, x, 0, zB + 0.45); bx(f, 0.55, 0.3, 0.34, MT.legno('#6A4A30', 2), 0, 0.15, 0);
    for (let k = 0; k < 4; k++) sfe(f, 0.12 + 0.05 * rg(i * 4 + k), lisc(['#2E5A3A', '#3A6A44', '#264A30'][k % 3], { rough: 0.8 }), -0.18 + k * 0.12, 0.38 + 0.06 * rg(k + i), (rg(k + i * 3) - 0.5) * 0.1); }
  // le lucine: due catenarie di lampadine tra due pali, e le luci puntiformi che illuminano i personaggi
  const bulbi = [];
  const palo = (x, z) => { cil(sc, 0.025, 0.03, 2.1, ferT, x, 1.05, z); return V(x, 2.08, z); };
  const p1 = palo(-2.6, 1.9), p2 = palo(2.6, 1.9), p3 = V(-3.2, 1.78, -0.5);
  for (const [a, b, n, sag] of [[p1, p2, 14, 0.3], [p1, p3, 8, 0.18]]) for (let i = 0; i <= n; i++) { const k = i / n, p = V().lerpVectors(a, b, k); p.y -= sag * 4 * k * (1 - k);
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), luce('#FFE2A8', 2.6)); bb.position.copy(p); sc.add(bb); const al = alone('#FFD590', 0.22, 0.4); al.position.copy(p); sc.add(al); bulbi.push([bb, al, i]); }
  const l1 = punto(sc, 0xFFC888, 2.6, 6, [-1.0, 1.8, 0.7]), l2 = punto(sc, 0xFFC888, 2.6, 6, [1.8, 1.8, 0.9]);
  const { hemi, sole: luna } = luci(sc, { hemi: [0x6A86C8, 0x1A1A28, 0.62], sole: { da: [6, 13, -11], a: [0, 0, 0], k: 1.5, colore: 0xA9BEFF }, box: 6 });
  const polv = polvere(120, [-4, 0.2, -2.6], [4, 2.6, 3.0], { colore: '#CFE0FF', dim: 0.008, opacita: 0.25, vel: 0.02 }); sc.add(polv);
  const ancore = {
    parapetto: { p: [0, 0, zB + 0.65], ry: PI }, parapetto_s: { p: [-1.1, 0, zB + 0.65], ry: PI }, parapetto_d: { p: [1.1, 0, zB + 0.65], ry: PI },
    tavolo_a: { p: [0.38, 0.26, 0.9], ry: PI / 2 }, tavolo_b: { p: [1.62, 0.26, 0.9], ry: -PI / 2 },
    porta: { p: [-3.35, 0, -0.9], ry: 0 }, centro: { p: [0, 0, 0.4], ry: PI }, bordo: { p: [0, 0, 2.7], ry: 0 },
  };
  function update(t, { lucine = 1, luceCasotto = 1 } = {}) {
    rossi.forEach((r, i) => { r.visible = Math.sin(t * 2.2 + i * 1.7) > -0.2; }); lAnt.visible = Math.sin(t * 2.6) > -0.1;
    bulbi.forEach(([b, a, i]) => { const k = lucine * (0.88 + 0.12 * Math.sin(t * 3 + i * 1.9)); b.visible = k > 0.02; a.visible = k > 0.02; a.material.opacity = 0.4 * k; });
    l1.intensity = 2.6 * lucine; l2.intensity = 2.6 * lucine; lucePorta.intensity = 3.6 * luceCasotto; portaLuce.visible = luceCasotto > 0.02;
    vapore.aggiorna(t); polv.aggiorna(t);
  }
  update(0, {});
  return { scene: sc, update, ancore };
}
function ferro2() { return MT.ferro('#26282C', 0.02); }

// ================================================================== LA TORRE: la facciata di un grattacielo di New York, di giorno, vista dalla strada (Cap. 8: «ai piani alti»)
const GIORNO = {};
// una tela di facciata diurna (4 colonne × 8 piani di finestre su muro chiaro): si ripete sui palazzi vicini
function texGiorno(seme, muro = '#C9BFAE', vetro = ['#7FA2C4', '#3F6286']) {
  const k = `${seme}|${muro}|${vetro[0]}`;
  return GIORNO[k] || (GIORNO[k] = tela(256, 512, (c, w, h) => {
    c.fillStyle = muro; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(0,0,0,${0.035 * rg(i + seme)})`; c.fillRect(rg(i * 1.7 + seme) * w, rg(i * 2.9 + seme) * h, 7, 3); }
    for (let r = 0; r < 8; r++) for (let q = 0; q < 4; q++) {
      const x = q * 64 + 10, y = r * 64 + 9, ww = 44, hh = 46, g = c.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, vetro[0]); g.addColorStop(1, vetro[1]); c.fillStyle = g; c.fillRect(x, y, ww, hh);
      const k2 = rg(q * 7 + r * 13 + seme * 3); if (k2 < 0.18) { c.fillStyle = 'rgba(245,235,210,0.85)'; c.fillRect(x, y, ww, hh * (0.4 + 0.5 * rg(r + q))); } else if (k2 < 0.26) { c.fillStyle = 'rgba(255,214,150,0.75)'; c.fillRect(x, y, ww, hh); }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + ww / 2 - 1, y, 2, hh); c.fillRect(x, y + hh * 0.5, ww, 2); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x, y, ww, 4);
    }
    for (let r = 2; r < 8; r += 2) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, r * 64 - 2, w, 4); }
  }));
}
function palazzoGiorno(padre, x, z, w, d, yTop, seme, { muro = '#C9BFAE', vetro, tetto = '#8A8A86', cs = 1 } = {}) {
  const lat = (larg) => { const t = texGiorno(seme, muro, vetro).clone(); t.repeat.set(Math.max(1, larg / (7.2 * cs)), Math.max(1, yTop / (14.4 * cs))); t.needsUpdate = true; return pbr('#FFFFFF', { map: t, rough: 0.55, metal: 0.05, env: 0.6 }); };
  const mx = lat(d), mz = lat(w), mt = pbr(tetto, { rough: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, yTop, d), [mx, mx, mt, mt, mz, mz]); m.position.set(x, yTop / 2, z); m.castShadow = true; m.receiveShadow = true; padre.add(m);
  const cas = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 1.0, d * 0.3), mt); cas.position.set(x + w * 0.2, yTop + 0.5, z - d * 0.1); padre.add(cas);   // il casotto sul tetto
  return m;
}
// la facciata principale: 7 colonne × 22 piani, 640×2560 px (cella 91×116): pilastri di pietra, vetri riflettenti, cornicioni
function facciataTorre(NF, NC) {
  return tela(640, 2560, (c, w, h) => {
    const cw = w / NC, ch = h / NF;
    c.fillStyle = '#CFC7B6'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(60,50,40,${0.05 * rg(i)})`; c.fillRect(rg(i * 1.3) * w, rg(i * 2.7) * h, 8, 3); }
    for (let r = 0; r < NF; r++) for (let q = 0; q < NC; q++) {
      const x = q * cw + 12, y = (NF - 1 - r) * ch + 14, ww = cw - 24, hh = ch - 30, g = c.createLinearGradient(0, y, 0, y + hh);
      g.addColorStop(0, ['#8FB2D2', '#9AB8D0', '#86A8C8'][(q + r) % 3]); g.addColorStop(0.55, '#4F7396'); g.addColorStop(1, '#2F4A68'); c.fillStyle = g; c.fillRect(x, y, ww, hh);
      c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.moveTo(x, y + hh * 0.5); c.lineTo(x + ww * 0.55, y); c.lineTo(x + ww * 0.8, y); c.lineTo(x, y + hh * 0.78); c.fill();        // il riflesso del cielo
      c.fillStyle = 'rgba(15,25,40,0.55)'; c.fillRect(x + ww / 2 - 1.5, y, 3, hh); c.fillRect(x, y + hh * 0.34 - 1.5, ww, 3);
      const k2 = rg(q * 5.1 + r * 9.7); if (k2 < 0.16) { c.fillStyle = 'rgba(240,232,214,0.82)'; c.fillRect(x, y, ww, hh * (0.35 + 0.5 * rg(r * 3 + q))); }
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - 3, y + hh, ww + 6, 4);                    // il davanzale
    }
    for (let q = 0; q <= NC; q++) { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(q * cw - 3, 0, 2, h); c.fillStyle = 'rgba(70,60,48,0.35)'; c.fillRect(q * cw + 1, 0, 4, h); }                // i pilastri
    for (let r = 0; r < NF; r += 3) { c.fillStyle = 'rgba(60,52,44,0.45)'; c.fillRect(0, (NF - r) * ch - 6, w, 7); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, (NF - r) * ch - 9, w, 2); }       // i cornicioni
  });
}
// un'automobile a scatola (muso verso +x): carrozzeria, cabina, vetri, ruote, fari; taxi = lucina sul tetto
function auto(padre, col, { taxi = false, scala = 1 } = {}) {
  const g = grp(padre); g.scale.setScalar(scala);
  const car = lisc(col, { rough: 0.32, env: 0.8 }), vetri = pbr('#1D2A38', { rough: 0.08, env: 1.0, metal: 0.3 }), gomma = pbr('#141416', { rough: 0.8 });
  rb(g, 0.82, 0.18, 0.36, 0.05, car, 0, 0.17, 0); rb(g, 0.44, 0.15, 0.32, 0.05, car, -0.04, 0.33, 0);
  for (const s of [-1, 1]) bx(g, 0.38, 0.09, 0.004, vetri, -0.04, 0.34, s * 0.162, { ombra: false });
  bx(g, 0.004, 0.09, 0.28, vetri, 0.19, 0.34, 0, { rz: -0.35, ombra: false }); bx(g, 0.004, 0.09, 0.28, vetri, -0.27, 0.34, 0, { rz: 0.35, ombra: false });
  for (const [x, z] of [[0.26, 0.17], [0.26, -0.17], [-0.26, 0.17], [-0.26, -0.17]]) cil(g, 0.075, 0.075, 0.05, gomma, x, 0.075, z, { rx: PI / 2 });
  for (const s of [-1, 1]) { bx(g, 0.01, 0.04, 0.07, luce('#FFF4D0', 1.6), 0.415, 0.2, s * 0.12, { ombra: false }); bx(g, 0.01, 0.035, 0.07, luce('#FF3A2A', 1.4), -0.415, 0.2, s * 0.12, { ombra: false }); }
  if (taxi) bx(g, 0.1, 0.04, 0.05, luce('#FFF0B0', 1.3), -0.04, 0.435, 0, { ombra: false });
  return g;
}

export async function setTorre() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0xB7CBE0); sc.fog = new THREE.Fog(0xC4D4E4, 55, 230);
  sc.add(fondale(tela(2048, 1024, (c, w, h) => { cielo(c, w, h, [[0, '#4C84C4'], [0.42, '#86B2DE'], [0.66, '#D2E4F2'], [0.74, '#E8EAE4'], [1, '#B8C2CA']], { nuvole: 30, colNuv: 'rgba(255,255,255,0.5)', seme: 5 }); }), 160, 95));
  const { hemi, sole } = luci(sc, { hemi: [0xC2D6F0, 0x8A8378, 1.0], sole: { da: [-18, 36, 28], a: [0, 12, -2], k: 3.1, colore: 0xFFEBD0 }, box: 34, ombra: 4096 });
  // ---- il suolo: marciapiede (z 0…3,6), cordolo, strada a due corsie con le strisce, marciapiede opposto
  const pietraM = MT.pietra('#B6B2A8', 0.8, true), asfalto = MT.pietra('#4A4B50', 1.3, true);
  const sw = piano(260, 3.6, pietraM); sw.position.set(0, 0, 1.8); sc.add(sw);
  bx(sc, 260, 0.09, 0.16, MT.pietra('#9A978E', 0.8), 0, 0.045, 3.68);
  const strada = piano(260, 90, asfalto); strada.position.set(0, -0.005, 3.76 + 45); sc.add(strada);
  const biancoS = pbr('#E8E6DC', { rough: 0.8 }), gialloS = pbr('#E8B628', { rough: 0.8 });
  for (let x = -120; x < 120; x += 1.5) { bx(sc, 0.8, 0.004, 0.07, gialloS, x, 0.004, 8.4, { ombra: false }); bx(sc, 0.8, 0.004, 0.07, gialloS, x, 0.004, 8.55, { ombra: false }); }
  for (let i = 0; i < 9; i++) bx(sc, 0.14, 0.004, 3.8, biancoS, 3.2 + i * 0.3, 0.004, 5.7, { ombra: false });   // le strisce pedonali
  for (const [x, z, col] of [[-9, 3.2, '#3E6A38'], [-3.5, 3.2, '#4A7A3E'], [7.5, 3.2, '#3E6A38'], [13, 3.2, '#4A7A3E']]) {                       // gli alberi in vaso
    cil(sc, 0.06, 0.08, 0.8, MT.legno('#5A3E2A', 2), x, 0.4, z); for (const [dx, dy, dz, r] of [[0, 1.2, 0, 0.55], [0.3, 1.0, 0.1, 0.4], [-0.3, 1.05, -0.1, 0.42], [0.1, 1.5, 0.1, 0.38]]) sfe(sc, r, lisc(col, { rough: 0.85 }), x + dx, dy, z + dz);
    bx(sc, 0.5, 0.14, 0.5, pbr('#3A3A3E', { rough: 0.7 }), x, 0.07, z); }
  for (const x of [-6.5, 2.2, 10]) { cil(sc, 0.025, 0.03, 1.9, pbr('#2A2C30', { metal: 0.6, rough: 0.5 }), x, 0.95, 3.3); bx(sc, 0.4, 0.03, 0.03, pbr('#2A2C30', { metal: 0.6, rough: 0.5 }), x + 0.17, 1.88, 3.3); bx(sc, 0.14, 0.05, 0.09, pbr('#E8E4D0', { rough: 0.5 }), x + 0.36, 1.84, 3.3); }
  cil(sc, 0.05, 0.06, 0.34, pbr('#B8321E', { rough: 0.4 }), 0.1, 0.17, 3.15);                                                    // l'idrante
  const stufa = grp(sc, 7.0, 0, 4.4); mesh(stufa, new THREE.CylinderGeometry(0.1, 0.17, 1.0, 20), pbr('#E86A1E', { rough: 0.5 }), 0, 0.5, 0); cil(stufa, 0.12, 0.12, 0.08, biancoS, 0, 0.7, 0);
  const vapore = fumo(7, [6.95, 1.0, 4.4], [7.15, 4.2, 4.5], { colore: '#F0F2F4', dim: 1.0, opacita: 0.22, vel: 0.1 }); sc.add(vapore);
  // ---- la torre: pilastri e vetri sul davanti, la base in pietra con l'ingresso, la corona a gradoni con la guglia dorata
  const NF = 22, NC = 7, FH = 1.8, Wt = 7.4, Dt = 5.6, Ht = NF * FH, zF = -1.5;
  const matF = pbr('#FFFFFF', { map: facciataTorre(NF, NC), rough: 0.35, metal: 0.1, env: 0.95 });
  const latoT = (larg) => { const t = texGiorno(3, '#CFC7B6').clone(); t.repeat.set(larg / 7.2, Ht / 14.4); t.needsUpdate = true; return pbr('#FFFFFF', { map: t, rough: 0.55, env: 0.6 }); };
  const mxT = latoT(Dt), tetT = pbr('#8A8A86', { rough: 0.9 });
  const fusto = new THREE.Mesh(new THREE.BoxGeometry(Wt, Ht, Dt), [mxT, mxT, tetT, tetT, matF, mxT]); fusto.position.set(0, Ht / 2, zF - Dt / 2); fusto.castShadow = true; fusto.receiveShadow = true; sc.add(fusto);
  const pietraT = pbr('#C8BFAE', { rough: 0.7 }), oro = MT.ottone('#D4AE52');
  { let y = Ht; for (const [w, h, d, m] of [[5.9, 3.6, 4.6, pietraT], [4.4, 3.4, 3.4, pietraT], [2.9, 3.2, 2.4, oro]]) { const b = bx(sc, w, h, d, m, 0, y + h / 2, zF - Dt / 2); y += h; void b; } cil(sc, 0.05, 0.14, 6.5, oro, 0, y + 3.25, zF - Dt / 2); }
  const base = grp(sc, 0, 0, 0);
  bx(base, Wt + 0.7, 3.2, 1.6, pbr('#BDB4A2', { rough: 0.7 }), 0, 1.6, zF + 0.8 - 0.0);                                    // lo zoccolo in pietra (z −1,5…0,1)
  for (let i = 0; i < 6; i++) { const x = -2.7 + i * 1.08; if (Math.abs(x) < 0.9) continue; bx(base, 0.9, 2.1, 0.05, pbr('#5D8196', { rough: 0.06, env: 1.0, metal: 0.2 }), x, 1.2, zF + 1.62); bx(base, 0.06, 2.15, 0.07, pbr('#2A2C30', { metal: 0.6, rough: 0.4 }), x + 0.47, 1.2, zF + 1.62); }
  bx(base, 0.9, 0.06, 0.6, pbr('#2A2C30', { metal: 0.6, rough: 0.4 }), 0, 2.28, zF + 1.8);
  const porta = grp(base, 0, 0, zF + 1.75); cil(porta, 0.5, 0.5, 2.2, pbr('#8EB2C4', { rough: 0.06, env: 1.0, trasp: 0.35 }), 0, 1.1, 0, { seg: 24 }); for (let i = 0; i < 4; i++) bx(porta, 0.02, 2.1, 0.96, pbr('#2A2C30', { metal: 0.6, rough: 0.4 }), 0, 1.1, 0, { ry: i * PI / 4 });
  bx(base, Wt + 1.0, 0.14, 1.8, pbr('#8A8E94', { metal: 0.5, rough: 0.4, env: 0.6 }), 0, 3.0, zF + 1.3);                         // la pensilina
  for (const x of [-2.6, 2.6]) cil(base, 0.04, 0.04, 2.95, pbr('#6A6E74', { metal: 0.6, rough: 0.4 }), x, 1.5, zF + 2.1);
  { const pa = cil(sc, 0.015, 0.02, 2.6, pbr('#C8C8CC', { metal: 0.7, rough: 0.3 }), 3.9, 3.1 + 1.0, zF + 1.9); void pa;                // l'asta con la bandiera USA
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.37, 12, 4), new THREE.MeshBasicMaterial({ map: bandieraUSA(), side: THREE.DoubleSide, toneMapped: true })); fl.material.color.setScalar(0.85); fl.position.set(3.9 + 0.36, 4.1 + 0.9, zF + 1.9); sc.add(fl); sc._flag = fl; }
  // l'ascensore: una fila di finestre sul pilastro centrale che si accendono man mano che sale la luce; l'attico in cima
  const asc = [], caldo = new THREE.Color('#FFD79A').multiplyScalar(1.5);
  for (let i = 0; i < NF; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.3), new THREE.MeshBasicMaterial({ color: caldo.clone(), transparent: true, opacity: 0.95 })); m.position.set(0, i * FH + 0.9, zF + 0.025); sc.add(m); asc.push(m); }
  const attico = []; for (const x of [-2.11, -1.06, 0, 1.06, 2.11]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD38A').multiplyScalar(0.8) })); m.position.set(x, (NF - 1) * FH + 0.9, zF + 0.03); sc.add(m); attico.push(m); }
  const alAsc = alone('#FFD79A', 3.2, 0.55); sc.add(alAsc);
  // ---- i palazzi attorno: a sinistra e a destra della torre (più bassi), poi la fila lontana
  for (const [x, w, h, seme, muro, vetro] of [[-8.4, 9.2, 28, 1, '#B9724F', ['#8CA6BC', '#3E5A78']], [-17.5, 9, 40, 2, '#C9BFAE', undefined], [-27, 10, 24, 4, '#9C8E7E', ['#7C98B4', '#34506E']], [8.2, 8.8, 33, 5, '#C9BFAE', ['#8CB0C8', '#3E6486']], [17.6, 9.6, 46, 6, '#B2A998', ['#86A6C0', '#3A5A7A']], [28, 10.5, 30, 7, '#CDB9A0', undefined]]) palazzoGiorno(sc, x, zF - 3.2, w, 6.4, h, seme, { muro, vetro });
  for (let i = 0; i < 14; i++) { const x = -75 + i * 11.5 + rg(i * 3) * 4, h = 30 + 70 * rg(i * 5.7), w = 6 + 6 * rg(i * 2.3); palazzoGiorno(sc, x, -34 - 30 * rg(i * 9.1), w, 8, h, 1 + (i % 6), { muro: ['#C9BFAE', '#B2A998', '#A8B0B8', '#CDB9A0'][i % 4], cs: 1.4 }); }
  const ancore = {
    ingresso: { p: [0, 0, 1.9], ry: PI }, marciapiede: { p: [-3.4, 0, 2.2], ry: PI / 2 }, marciapiede_d: { p: [3.2, 0, 2.4], ry: -PI / 2 }, strada: { p: [0, 0, 6.5], ry: 0 },
  };
  const auti = [[auto(sc, '#E8B424', { taxi: true }), 5.0, 1.9, 0, 2.6], [auto(sc, '#2A2C34'), 5.0, 1.5, 30, 4.0], [auto(sc, '#D8D8DC'), 7.4, -1.7, 12, 3.2], [auto(sc, '#E8B424', { taxi: true }), 7.4, -2.1, 44, 2.7]].map(([g, z, v, o]) => ({ g, z, v, o }));
  function update(t, { piano: pi = 0, attico: at = null, vento = 1 } = {}) {
    const f = Math.round(clamp(pi) * (NF - 1)), cur = 0.75 + 0.25 * Math.sin(t * 9);
    asc.forEach((m, i) => { m.visible = i <= f; m.material.opacity = i === f ? cur : 0.55; }); alAsc.position.set(0, f * FH + 0.9, zF + 0.2); alAsc.material.opacity = 0.5 * cur; alAsc.visible = pi > 0.001 || at !== null;
    const a = at ?? (pi >= 0.999 ? 1 : 0); attico.forEach((m) => { m.visible = a > 0.02; m.material.color.set('#FFD38A').multiplyScalar(0.55 + 0.4 * a); });
    auti.forEach(({ g, z, v, o }, i) => { const x = ((t * Math.abs(v) + o + 60) % 120) - 60; g.position.set(v > 0 ? x : -x, 0, z); g.rotation.y = v > 0 ? 0 : PI; });
    if (sc._flag) { sc._flag.rotation.y = 0.15 * Math.sin(t * 2.1) * vento; sc._flag.scale.x = 0.94 + 0.06 * Math.sin(t * 3.3); }
    vapore.aggiorna(t);
  }
  update(0, {});
  return { scene: sc, update, ancore, alto: Ht, piani: NF, passo: FH };
}

// ================================================================== L'UFFICIO NOTTURNO dello studio di sviluppo (San Diego, 2010): luci spente, solo lampade e monitor
// lo schermo di un monitor: righe di «codice» colorate su fondo scuro (nessuna schermata di gioco)
function schermoCodice(seme) {
  return tela(256, 160, (c, w, h) => {
    c.fillStyle = '#0C1018'; c.fillRect(0, 0, w, h); c.fillStyle = '#18202C'; c.fillRect(0, 0, w, 16);
    const pal = ['#6AB8FF', '#7AE0A0', '#FFB86A', '#C89AFF', '#E8E8F0'];
    for (let r = 0; r < 11; r++) { let x = 12 + 14 * Math.floor(rg(r + seme) * 3); for (let k = 0; k < 4; k++) { const ww = 14 + 40 * rg(r * 7 + k * 3 + seme); c.fillStyle = pal[Math.floor(rg(r * 3 + k + seme * 9) * 5)]; c.globalAlpha = 0.85; c.fillRect(x, 26 + r * 11.5, ww, 6); x += ww + 8; if (x > w - 40) break; } }
    c.globalAlpha = 1;
  });
}
const FTU = (px, peso = 800) => M.font(px, peso, 'Sub');
// la lavagna bianca a pennarello: compare «12 ORE» e poi «6 GIORNI SU 7» (k 0 → 1)
function disegnaLavagna(c, w, h, k) {
  c.fillStyle = '#F4F3EE'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.04)'; for (let i = 0; i < 40; i++) c.fillRect(rg(i) * w, rg(i + 9) * h, 40, 3);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineCap = 'round';
  const k1 = clamp(k / 0.5), k2 = clamp((k - 0.5) / 0.5);
  c.save(); c.beginPath(); c.rect(0, 0, w * k1, h); c.clip(); c.fillStyle = '#C8321E'; c.font = FTU(112, 900); c.fillText('12 ORE', 44, 138);
  c.strokeStyle = '#C8321E'; c.lineWidth = 8; c.beginPath(); c.moveTo(44, 160); c.quadraticCurveTo(w * 0.28, 176, w * 0.5, 156); c.stroke(); c.restore();
  c.save(); c.beginPath(); c.rect(0, 0, w * k2, h); c.clip(); c.fillStyle = '#1E4FA8'; c.font = FTU(66, 900); c.fillText('6 GIORNI SU 7', 44, 258); c.strokeStyle = '#1E4FA8'; c.lineWidth = 6; c.beginPath(); c.moveTo(44, 276); c.lineTo(w * 0.86, 276); c.stroke(); c.restore();
  c.strokeStyle = '#C8CCD2'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
}
// il calendario da muro: una settimana (L M M G V S D), le crocette a pennarello sui giorni già lavorati
function disegnaCalendario(c, w, h, giorni) {
  c.fillStyle = '#F6F2E6'; c.fillRect(0, 0, w, h); c.fillStyle = '#B8321E'; c.fillRect(0, 0, w, 58); c.fillStyle = '#FFF'; c.font = FTU(30, 900); c.textAlign = 'center'; c.fillText('SETTIMANA', w / 2, 40);
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3;
  const L = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
  for (let i = 0; i < 7; i++) {
    const col = i % 4, riga = Math.floor(i / 4), x = 16 + col * 58, y = 78 + riga * 100, s = 50;
    c.fillStyle = i >= 5 ? '#E8E0CE' : '#FFFFFF'; c.fillRect(x, y, s, s + 28); c.strokeRect(x, y, s, s + 28);
    c.fillStyle = '#4A4E58'; c.font = FTU(20, 800); c.textAlign = 'center'; c.fillText(L[i], x + s / 2, y + 22);
    if (i < giorni) { c.strokeStyle = '#D8281C'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 8, y + 32); c.lineTo(x + s - 8, y + s + 20); c.moveTo(x + s - 8, y + 32); c.lineTo(x + 8, y + s + 20); c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3; }
  }
}

export async function setUfficioNotte() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x05070C);
  const Wd = 9.0, Dd = 6.4, Hd = 2.1, zB = -Dd / 2;
  const muro = MT.intonaco('#B8BCB2', 0.6), moquette = pbr('#FFFFFF', { tex: T.lana('#383C48'), scala: 2.5, mondo: true, rough: 1 });
  const st = stanza(sc, { w: Wd, d: Dd, h: Hd, muri: muro, pav: moquette, soffitto: pbr('#B9BBB6', { rough: 0.95 }), battiscopa: '#2A2C30' });
  st.fondo.visible = false;
  const WX0 = -2.4, WX1 = 2.3, WY0 = 0.62, WY1 = 1.72;
  muroBucato(sc, muro, { w: Wd, h: Hd, z: zB, buchi: [[WX0, WX1, WY0, WY1]] });
  // la vetrata sul fondo: la città di notte (una tela) dietro il vetro con i montanti
  const citta = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: cittaNotte(7, ['#070B1A', '#18223E']), fog: false })); citta.position.set((WX0 + WX1) / 2, 1.5, zB - 3.4); sc.add(citta);
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(WX1 - WX0, WY1 - WY0), pbr('#BFD2E8', { rough: 0.05, env: 1.0, trasp: 0.1 })); vetro.position.set((WX0 + WX1) / 2, (WY0 + WY1) / 2, zB + 0.02); sc.add(vetro);
  for (let i = 0; i <= 4; i++) bx(sc, 0.05, WY1 - WY0 + 0.1, 0.07, MT.ferro('#2A2C30', 0), WX0 + i * (WX1 - WX0) / 4, (WY0 + WY1) / 2, zB + 0.03, { ombra: false });
  bx(sc, WX1 - WX0 + 0.12, 0.05, 0.22, MT.ferro('#2A2C30', 0), (WX0 + WX1) / 2, WY0 - 0.03, zB + 0.1);
  // plafoniere spente (pannelli luminosi grigi) e una macchia di luce del lampione che entra dalla finestra
  for (const [x, z] of [[-2.8, -1.3], [0, -1.3], [2.8, -1.3], [-2.8, 1.2], [0, 1.2], [2.8, 1.2]]) bx(sc, 1.1, 0.02, 0.4, pbr('#8A8E90', { rough: 0.6 }), x, Hd - 0.005, z, { ombra: false });
  // ---- la lavagna bianca (a sinistra), l'orologio e il calendario (a destra) sul muro di fondo
  const lavTex = telaViva(512, 300), calTex = telaViva(256, 320);
  bx(sc, 1.78, 1.04, 0.03, pbr('#A8ACB2', { metal: 0.5, rough: 0.4 }), -3.45, 1.2, zB + 0.05); const lav = quadro(1.7, 0.96, lavTex, { rough: 0.35 }); lav.position.set(-3.45, 1.2, zB + 0.072); sc.add(lav);
  bx(sc, 1.6, 0.03, 0.08, pbr('#A8ACB2', { metal: 0.5, rough: 0.4 }), -3.45, 0.66, zB + 0.1);
  for (const [dx, col] of [[-0.5, '#C8321E'], [-0.3, '#1E4FA8'], [0, '#222']]) cil(sc, 0.012, 0.012, 0.1, lisc(col), -3.45 + dx, 0.7, zB + 0.1, { rz: PI / 2 });
  const orol = grp(sc, 3.4, 1.62, zB + 0.05);
  cil(orol, 0.27, 0.27, 0.04, pbr('#F4F0E4', { rough: 0.4 }), 0, 0, 0.02, { rx: PI / 2 }); cil(orol, 0.29, 0.29, 0.03, MT.ferro('#1E2024', 0), 0, 0, 0.01, { rx: PI / 2 });
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; bx(orol, i % 3 === 0 ? 0.025 : 0.014, i % 3 === 0 ? 0.06 : 0.035, 0.006, pbr('#1E2024', { rough: 0.5 }), Math.sin(a) * 0.22, Math.cos(a) * 0.22, 0.042, { rz: -a, ombra: false }); }
  const lancOre = grp(orol, 0, 0, 0.05), lancMin = grp(orol, 0, 0, 0.056), lancSec = grp(orol, 0, 0, 0.062);
  bx(lancOre, 0.022, 0.13, 0.006, pbr('#15171B', { rough: 0.5 }), 0, 0.055, 0, { ombra: false }); bx(lancMin, 0.016, 0.2, 0.006, pbr('#15171B', { rough: 0.5 }), 0, 0.085, 0, { ombra: false }); bx(lancSec, 0.006, 0.22, 0.004, pbr('#C8321E', { rough: 0.5 }), 0, 0.09, 0, { ombra: false });
  bx(sc, 0.56, 0.7, 0.025, pbr('#6A4A30', { rough: 0.6 }), 3.4, 0.95, zB + 0.05); const cal = quadro(0.5, 0.62, calTex, { rough: 0.7 }); cal.position.set(3.4, 0.95, zB + 0.07); sc.add(cal);
  // ---- le sei scrivanie (due file da tre): la fila di fondo guarda la camera (si vedono le facce sopra i monitor), la fila davanti dà le spalle (si vedono gli schermi)
  const bianco = pbr('#D2D0C8', { rough: 0.5, env: 0.3 }), scuro = pbr('#14161C', { rough: 0.4, metal: 0.3, env: 0.4 });
  const lampadeUff = [], luciMon = [], scrM = [];
  const posti = {};
  const FILE = [{ z: -1.55, ry: 0, nome: 'a' }, { z: 0.45, ry: PI, nome: 'b' }];
  for (const F of FILE) for (const [k, x] of [-2.4, 0, 2.4].entries()) {
    const d = grp(sc, x, 0, F.z, F.ry);                                                       // locale: il personaggio sta a z −0,55 (dietro la scrivania), guarda +z
    bx(d, 1.14, 0.04, 0.6, bianco, 0, 0.42, 0); for (const sx of [-1, 1]) bx(d, 0.04, 0.4, 0.56, MT.ferro('#8A8C90', 0), sx * 0.54, 0.2, 0);
    bx(d, 0.3, 0.34, 0.5, pbr('#C8C6BE', { rough: 0.6 }), 0.32, 0.2, 0); for (const yy of [0.1, 0.24, 0.36]) bx(d, 0.26, 0.004, 0.01, ferro2(), 0.32, yy - 0.04, 0.255);
    // il monitor (rivolto verso il personaggio: lato −z del gruppo) con lo schermo che brilla
    const mon = grp(d, 0, 0.44, 0.0); rb(mon, 0.42, 0.26, 0.025, 0.012, scuro, 0, 0.27, 0.0); bx(mon, 0.04, 0.12, 0.03, scuro, 0, 0.1, 0); bx(mon, 0.16, 0.012, 0.1, scuro, 0, 0.005, 0);
    const schM = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.23), new THREE.MeshBasicMaterial({ map: schermoCodice(k * 3 + (F.nome === 'a' ? 1 : 7)), toneMapped: true })); schM.material.color.setScalar(0.62); schM.rotation.y = PI; schM.position.set(0, 0.27, -0.0145); mon.add(schM); scrM.push(schM);
    bx(d, 0.34, 0.012, 0.12, scuro, -0.05, 0.442, -0.18); bx(d, 0.07, 0.008, 0.1, scuro, 0.2, 0.44, -0.16);                                           // tastiera e mouse (lato personaggio)
    // roba sparsa: tazza, lattina, pizza, fogli, post-it, cuffie
    tornio(d, [[0, 0], [0.03, 0], [0.034, 0.02], [0.036, 0.07], [0.033, 0.07], [0.028, 0.004]], lisc(['#E8DCC0', '#C8402E', '#3E6AA8'][k % 3], { rough: 0.25 }), -0.42, 0.44, -0.1);
    if ((k + (F.nome === 'a' ? 0 : 1)) % 2 === 0) cil(d, 0.03, 0.03, 0.12, pbr(['#2E7AA8', '#C8D0D8'][k % 2], { metal: 0.6, rough: 0.35, env: 0.6 }), 0.45, 0.5, -0.12);
    if (k === 1 && F.nome === 'a') bx(d, 0.26, 0.035, 0.26, pbr('#B8946A', { rough: 0.8 }), -0.25, 0.462, 0.05, { ry: 0.3 });
    bx(d, 0.2, 0.004, 0.28, pbr('#F2EEE2', { rough: 0.8 }), 0.38, 0.443, -0.12, { ry: 0.2 + k * 0.3 }); for (let i = 0; i < 3; i++) bx(d, 0.045, 0.002, 0.045, lisc(['#F2D63A', '#F28AB8', '#6AD8F2'][i]), -0.18 + i * 0.05, 0.9, -0.0145, { ry: PI });
    if (F.nome === 'a' || k === 1) { const lp = await m3('lampada', { mat: MT.ottone('#B8913E') }); lp.position.set(-0.46, 0.44, 0.12); lp.scale.setScalar(1.05); d.add(lp); const pt = new THREE.PointLight(0xFFC27A, 0, 3.4, 1.5); d.add(pt); pt.position.set(-0.46, 0.62, -0.06); lampadeUff.push(pt); }
    const lm = new THREE.PointLight(0x8AB8FF, 0, 2.2, 1.6); d.add(lm); lm.position.set(0, 0.56, -0.28); luciMon.push(lm);
    const sed = await m3('sedia', { mat: MT.legno('#2A2E36', 1.2) }); sed.position.set(0, 0, -0.8); sed.rotation.y = PI; d.add(sed);
    posti[`posto_${F.nome}${k + 1}`] = { p: [x + (F.ry ? 0 : 0) * 0, 0.26, F.z - (F.ry === 0 ? 0.8 : -0.8) * 0 + (F.ry === 0 ? -0.8 : 0.8)], ry: F.ry };
  }
  // ---- porta d'ingresso a destra, distributore dell'acqua, una pianta
  { const por = await m3('porta_pannelli'); por.scale.set(0.8, 0.74, 0.8); por.rotation.y = -PI / 2; por.position.set(Wd / 2 - 0.045, 0, 1.6); sc.add(por);
    const pa = await m3('palma'); pa.scale.setScalar(0.6); pa.position.set(-4.0, 0, 1.9); sc.add(pa); const vp = await m3('vaso_palma'); vp.scale.setScalar(0.6); vp.position.set(-4.0, 0, 1.9); sc.add(vp); }
  { const dis = grp(sc, 4.15, 0, -0.9); rb(dis, 0.3, 0.9, 0.3, 0.02, pbr('#C8CCD0', { rough: 0.4, env: 0.4 }), 0, 0.45, 0); rb(dis, 0.2, 0.32, 0.2, 0.08, pbr('#7AB8E8', { rough: 0.15, env: 0.9, trasp: 0.6 }), 0, 1.06, 0); bx(dis, 0.1, 0.04, 0.02, luce('#8AE8FF', 1.4), 0, 0.7, 0.155, { ombra: false }); }
  // ---- luci: il chiarore freddo dalla finestra, le lampade, un po' di luce di riempimento
  const { hemi, sole: luna } = luci(sc, { hemi: [0x5A70A8, 0x14161C, 0.7], sole: { da: [0.5, 5, -9], a: [0, 0, 0], k: 0.9, colore: 0x9DB6FF }, box: 6 });
  const polv = polvere(160, [-3.6, 0.2, -2.8], [3.6, 2.0, 2.4], { colore: '#CFE0FF', dim: 0.008, opacita: 0.3, vel: 0.02 }); sc.add(polv);
  const fascio = raggio(V(0, 1.7, zB), V(1.5, 0, zB + 3.2), 2.8, { colore: '#9DB6FF', opacita: 0.07, fine: 3.6 }); sc.add(fascio);
  const ancore = { ...posti, lavagna: { p: [-2.5, 0, zB + 0.55], ry: PI + 0.5 }, finestra: { p: [0.0, 0, zB + 0.6], ry: PI }, porta: { p: [Wd / 2 - 0.6, 0, 1.6], ry: PI / 2 }, centro: { p: [0, 0, 2.0], ry: PI }, soglia: { p: [0.2, 0, 2.7], ry: 0 }, calendario: { p: [3.4, 0, zB + 0.6], ry: PI } };
  function update(t, { ora = null, giorni = 0, lavagna: lv = 1, lampade = 1, schermi = 1, luna: lu = 1 } = {}) {
    const h = ora === null ? 23 + t * 0.33 : ora, min = (h % 1) * 60, sec = (t * 6) % 60;
    lancOre.rotation.z = -((h % 12) / 12) * PI * 2; lancMin.rotation.z = -(min / 60) * PI * 2; lancSec.rotation.z = -(sec / 60) * PI * 2;
    lavTex.ridisegna(`lav|${Math.round(clamp(lv) * 40)}`, (c, w2, h2) => disegnaLavagna(c, w2, h2, Math.round(clamp(lv) * 40) / 40));
    calTex.ridisegna(`cal|${Math.floor(giorni)}`, (c, w2, h2) => disegnaCalendario(c, w2, h2, Math.floor(giorni)));
    lampadeUff.forEach((p, i) => { p.intensity = 2.0 * lampade * (0.94 + 0.06 * Math.sin(t * 7 + i * 2.1)); });
    luciMon.forEach((p, i) => { p.intensity = 1.6 * schermi * (0.9 + 0.1 * Math.sin(t * 5.3 + i * 1.3)); }); scrM.forEach((s) => s.material.color.setScalar(0.62 * schermi));
    luna.intensity = 0.9 * lu; hemi.intensity = 0.7 * (0.4 + 0.6 * lu); fascio.visible = lu > 0.05; fascio.userData.mat.opacity = 0.07 * lu;
    polv.aggiorna(t);
  }
  update(0, {});
  return { scene: sc, update, ancore };
}

// ================================================================== SAN DIEGO AL TRAMONTO: la sede dello studio (facciata moderna, palme, parcheggio), cielo arancione
// una fronda di palma: una striscia curva che pende (len = lunghezza, wid = larghezza massima)
function fronda(len, wid, cade = 0.5) {
  const N = 8, pos = [], idx = [];
  for (let s = 0; s <= N; s++) { const u = s / N, x = u * len, y = -cade * u * u * len * 0.8, w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08 + 0.05)), 0.8) * (1 - 0.3 * u); pos.push(x, y, -w / 2, x, y, w / 2); if (s) { const a = (s - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function palmaAlta(padre, x, z, h, seme, fronde) {
  const g = grp(padre, x, 0, z); const tronco = MT.legno('#7A5A3A', 4);
  for (let i = 0; i < 6; i++) { const y0 = h * i / 6, r0 = 0.09 - 0.03 * (i / 6); const seg = cil(g, r0 * 0.92, r0, h / 6 * 1.04, tronco, Math.sin(i * 0.5 + seme) * 0.03 * i, y0 + h / 12, 0, { seg: 12 }); void seg; }
  const chioma = grp(g, Math.sin(5 * 0.5 + seme) * 0.15, h, 0);
  sfe(chioma, 0.1, lisc('#5A4A2A', { rough: 0.9 }), 0, -0.04, 0);
  for (let i = 0; i < 11; i++) { const f = new THREE.Mesh(fronde, lisc(['#3E6A38', '#4A7A3E', '#356030'][i % 3], { rough: 0.7 })); f.material.side = THREE.DoubleSide; f.castShadow = true; const a = i * (PI * 2 / 11) + seme; f.rotation.set(0, a, 0.12 * Math.sin(i * 2.3) - 0.1); f.scale.setScalar(0.8 + 0.3 * rg(i + seme)); chioma.add(f); }
  return chioma;
}
export async function setSanDiego() {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2A2040); sc.fog = new THREE.Fog(0xE8A070, 60, 220);
  // il cielo del tramonto: viola in alto, rosa, arancione e oro all'orizzonte, nuvole lunghe; il sole è un disco a sinistra
  sc.add(fondale(tela(2048, 1024, (c, w, h) => {
    cielo(c, w, h, [[0, '#1C1840'], [0.32, '#3C2A6A'], [0.5, '#9A4A7E'], [0.62, '#E86A5A'], [0.7, '#FFA24E'], [0.745, '#FFD580'], [0.76, '#7A3A4A'], [1, '#2A1A2E']], { nuvole: 22, colNuv: 'rgba(255,150,120,0.35)', seme: 12 });
    for (let i = 0; i < 12; i++) { const y = h * (0.36 + 0.26 * rg(i)), x = rg(i * 3) * w, L = 160 + 300 * rg(i * 7); const g = c.createLinearGradient(x, y, x + L, y); g.addColorStop(0, 'rgba(255,170,130,0)'); g.addColorStop(0.5, 'rgba(255,190,140,0.55)'); g.addColorStop(1, 'rgba(255,170,130,0)'); c.fillStyle = g; c.fillRect(x, y, L, 6 + 12 * rg(i + 3)); }
  }), 170, 95));
  const sole = new THREE.Mesh(new THREE.CircleGeometry(5.5, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE2A0').multiplyScalar(1.4), fog: false })); sole.position.set(-44, 9, -125); sole.lookAt(0, 3, 0); sc.add(sole);
  const aloS = alone('#FFB060', 60, 0.8); aloS.position.set(-44, 9, -124); sc.add(aloS);
  const texColl = montagne('#4A2E4A', 6, 0.6).clone(); texColl.repeat.set(2, 1); texColl.needsUpdate = true;
  const colline = new THREE.Mesh(new THREE.CylinderGeometry(140, 140, 34, 48, 1, true), new THREE.MeshBasicMaterial({ map: texColl, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false })); colline.position.set(0, 12, 0); colline.renderOrder = -9; sc.add(colline);
  luci(sc, { hemi: [0xFFB090, 0x4A3A4A, 0.85], sole: { da: [-24, 7.5, 20], a: [0, 1.5, 0], k: 3.4, colore: 0xFFA860 }, box: 22, ombra: 4096 });
  // il suolo: striscia di prato con aiuole, asfalto del parcheggio con le righe bianche
  const asfalto = MT.pietra('#74707C', 1.2, true), cemento = MT.pietra('#B8B0A0', 0.8, true);
  const aiuola = piano(260, 3.0, pbr('#FFFFFF', { tex: T.erba ? T.erba('#5A7A3A') : undefined, scala: 1, mondo: true, rough: 1 })); aiuola.position.set(0, 0.005, 1.5); sc.add(aiuola);
  const marc = piano(260, 1.6, cemento); marc.position.set(0, 0.0, 3.8); sc.add(marc);
  const park = piano(260, 90, asfalto); park.position.set(0, -0.005, 4.6 + 45); sc.add(park);
  for (let i = -12; i <= 12; i++) bx(sc, 0.06, 0.004, 1.1, pbr('#E8E6DC', { rough: 0.8 }), i * 0.95, 0.004, 5.7, { ombra: false });
  // la sede: due piani, intonaco sabbia, due fasce di vetrate che riflettono il tramonto, ingresso con pensilina
  const Wb = 14, Hb = 4.3, zF = 0;
  const sabbia = MT.intonaco('#D8C8A8', 0.5, true), texCielo = (() => tela(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3C2A6A'); g.addColorStop(0.5, '#E86A5A'); g.addColorStop(1, '#FFC070'); c.fillStyle = g; c.fillRect(0, 0, w, h); }))();
  bx(sc, Wb, Hb, 5.2, sabbia, 0, Hb / 2, zF - 2.6);
  bx(sc, Wb + 0.4, 0.22, 5.6, pbr('#8A7E6C', { rough: 0.8 }), 0, Hb + 0.11, zF - 2.6);                     // il cornicione
  const vetroFacc = pbr('#FFFFFF', { map: texCielo, rough: 0.06, metal: 0.15, env: 1.0 });
  const lucePiano = [];
  for (const [y, hh] of [[0.55, 1.25], [2.5, 1.25]]) {
    for (let i = 0; i < 6; i++) { const x = -5.6 + i * 2.24; const v = new THREE.Mesh(new THREE.PlaneGeometry(1.9, hh), vetroFacc); v.position.set(x, y + hh / 2, zF + 0.012); sc.add(v);
      bx(sc, 2.0, 0.06, 0.07, pbr('#3A3C44', { metal: 0.6, rough: 0.4 }), x, y, zF + 0.03); bx(sc, 2.0, 0.06, 0.07, pbr('#3A3C44', { metal: 0.6, rough: 0.4 }), x, y + hh, zF + 0.03); bx(sc, 0.05, hh, 0.07, pbr('#3A3C44', { metal: 0.6, rough: 0.4 }), x - 0.97, y + hh / 2, zF + 0.03); bx(sc, 0.05, hh, 0.07, pbr('#3A3C44', { metal: 0.6, rough: 0.4 }), x + 0.97, y + hh / 2, zF + 0.03);
      if (y > 2 && (i === 1 || i === 3 || i === 4)) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.8, hh - 0.1), luce('#FFD08A', 0.95)); l.position.set(x, y + hh / 2, zF + 0.02); sc.add(l); lucePiano.push(l); } } }
  bx(sc, 3.2, 0.12, 1.6, pbr('#6A6A70', { rough: 0.6 }), 0, 2.45, zF + 0.8); for (const x of [-1.5, 1.5]) cil(sc, 0.05, 0.05, 2.4, pbr('#3A3C44', { metal: 0.6, rough: 0.4 }), x, 1.2, zF + 1.45);   // pensilina d'ingresso
  bx(sc, 2.4, 1.1, 0.05, pbr('#8A98A8', { rough: 0.2, env: 0.9, trasp: 0.6 }), 0, 0.85, zF + 0.04); bx(sc, 2.2, 0.5, 0.04, pbr('#8A8C92', { metal: 0.05, rough: 0.8 }), 0, 3.7 - 0.55, zF + 0.05);   // porta a vetri e la targa senza scritte
  // palme, siepi, pali della luce, auto nel parcheggio
  const fr = fronda(1.1, 0.34);
  const palme = [[-6.8, 2.2, 3.4, 1], [-3.5, 2.4, 2.9, 2], [3.9, 2.3, 3.6, 3], [7.2, 2.2, 3.1, 4], [-10.5, 2.6, 3.8, 5], [11, 2.5, 3.3, 6]].map(([x, z, h, s]) => palmaAlta(sc, x, z, h, s, fr));
  for (let i = 0; i < 8; i++) { const x = -6 + i * 1.7; if (Math.abs(x - 0) < 1.6) continue; sfe(sc, 0.28, lisc('#3A6A34', { rough: 0.9 }), x, 0.2, 0.7); }
  for (const x of [-9.0, -4.4, 4.9, 9.8]) { cil(sc, 0.03, 0.04, 2.7, pbr('#2A2C30', { metal: 0.6, rough: 0.5 }), x, 1.35, 7.4); bx(sc, 0.5, 0.04, 0.04, pbr('#2A2C30', { metal: 0.6, rough: 0.5 }), x + 0.22, 2.68, 7.4); bx(sc, 0.2, 0.06, 0.12, luce('#FFE2A8', 0.8), x + 0.45, 2.64, 7.4, { ombra: false }); const al = alone('#FFD8A0', 0.45, 0.22); al.position.set(x + 0.45, 2.6, 7.4); sc.add(al); }
  const parcheggiate = [[-5.2, '#C83C32'], [-3.4, '#2C3A6A'], [-0.2, '#E8E6E0'], [2.0, '#2A2C30'], [4.4, '#4A7A5A'], [-8.0, '#D8A82A'], [7.8, '#8A8E96']];
  parcheggiate.forEach(([x, col], i) => { const a = auto(sc, col, { scala: 1.15 }); a.position.set(x, 0, 6.2 + (i % 2) * 0.1); a.rotation.y = PI / 2 + (rg(i) - 0.5) * 0.06; });
  const ancore = { ingresso: { p: [0, 0, 2.6], ry: PI }, parcheggio: { p: [-2.0, 0, 5.2], ry: PI }, marciapiede: { p: [-5.4, 0, 3.8], ry: PI / 2 }, marciapiede_d: { p: [5.4, 0, 3.8], ry: -PI / 2 } };
  function update(t) {
    lucePiano.forEach((l, i) => { l.material.color.set('#FFD08A').multiplyScalar(0.85 + 0.12 * Math.sin(t * 1.3 + i * 2)); });
    palme.forEach((ch, i) => { ch.rotation.y = 0.06 * Math.sin(t * 0.8 + i * 1.7); ch.children.forEach((f, j) => { if (f.isMesh) f.rotation.z = (0.12 * Math.sin(j * 2.3) - 0.1) + 0.05 * Math.sin(t * 1.6 + j + i); }); });
  }
  update(0);
  return { scene: sc, update, ancore };
}

// ================================================================== IL TAVOLINO DELLE FIRME (oggetto, non un set): tavolino pieghevole con tovaglia, pile di fogli, cartelline, penne e il cartello a cavalletto «PETIZIONE»
// larghezza lungo z (0,9), profondità lungo x (0,45): il lato lungo guarda +x (la strada) quando il gruppo non è ruotato. Base a y = 0.
export function tavoloFirme() {
  const g = new THREE.Group(), ferr = MT.ferro('#6A6E76', 0.02), tov = pbr('#E8E2D4', { rough: 0.95 }), carta2 = pbr('#F6F3EA', { rough: 0.9 });
  bx(g, 0.46, 0.022, 0.92, tov, 0, 0.42, 0);                                                      // il piano con la tovaglia
  bx(g, 0.47, 0.1, 0.012, pbr('#C8342A', { rough: 0.9 }), 0, 0.39, 0.465);                       // il bordo rosso della tovaglia (davanti e dietro)
  bx(g, 0.47, 0.1, 0.012, pbr('#C8342A', { rough: 0.9 }), 0, 0.39, -0.465);
  for (const [x, z] of [[-0.19, -0.4], [0.19, -0.4], [-0.19, 0.4], [0.19, 0.4]]) cil(g, 0.012, 0.012, 0.41, ferr, x, 0.205, z, { seg: 8 });   // le gambe
  for (let i = 0; i < 4; i++) { const n = 14 + i * 5; bx(g, 0.2, n * 0.0007, 0.14, carta2, 0.05 - (i % 2) * 0.1, 0.431 + n * 0.00035, -0.3 + i * 0.2, { ry: (rg(i * 3.1) - 0.5) * 0.25 }); }   // le pile di fogli
  const cartellina = pbr('#2E5C9A', { rough: 0.6 }); bx(g, 0.2, 0.008, 0.28, cartellina, -0.08, 0.436, 0.12, { ry: 0.12 });                      // la cartellina con la tavoletta
  bx(g, 0.17, 0.002, 0.24, carta2, -0.08, 0.441, 0.12, { ry: 0.12 });
  for (let i = 0; i < 3; i++) cil(g, 0.004, 0.004, 0.07, pbr(['#C8342A', '#2E5C9A', '#222'][i], { rough: 0.5 }), 0.12, 0.437, 0.28 - i * 0.07, { rz: PI / 2, ry: 0.3 * i });   // tre penne
  // il cartello a cavalletto davanti al tavolo, di lato
  const cav = grp(g, 0.3, 0, 0.62, -0.25);
  const tex = tela(256, 384, (c, w, h) => { c.fillStyle = '#F4EFE2'; c.fillRect(0, 0, w, h); c.fillStyle = '#C8342A'; c.fillRect(0, 0, w, 74); c.fillRect(0, h - 22, w, 22);
    c.fillStyle = '#FFFFFF'; c.font = M.font(36, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PETIZIONE', w / 2, 40);
    c.fillStyle = '#16141C'; c.font = M.font(58, 900, 'Sub'); c.fillText('FIRMA', w / 2, 150); c.font = M.font(44, 800, 'Sub'); c.fillText('QUI', w / 2, 210);
    c.strokeStyle = '#16141C'; c.lineWidth = 6; c.beginPath(); c.moveTo(60, 300); c.lineTo(196, 300); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(60, 340); c.lineTo(196, 340); c.stroke(); });
  for (const s2 of [-1, 1]) { const a = grp(cav, 0, 0, s2 * 0.12); a.rotation.x = -s2 * 0.2; const q = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.014), [pbr('#8A6A44'), pbr('#8A6A44'), pbr('#8A6A44'), pbr('#8A6A44'), s2 > 0 ? pbr('#FFFFFF', { map: tex, rough: 0.85 }) : pbr('#E8E2D4', { rough: 0.9 }), s2 > 0 ? pbr('#E8E2D4', { rough: 0.9 }) : pbr('#FFFFFF', { map: tex, rough: 0.85 })]); q.position.set(0, 0.3, 0); q.castShadow = true; a.add(q); }
  cav.rotation.y = PI / 2;                                                                       // il cartello guarda +x
  return g;
}

export const SETS = { casa: setCasa, ny: setNY, torre: setTorre, ufficio_notte: setUfficioNotte, sandiego: setSanDiego };
export const TONO = { casa: { ombre: '#121A2A', luci: '#FFE0B8', forza: 0.14 }, ny: { ombre: '#0B1430', luci: '#FFC890', forza: 0.16 }, torre: { ombre: '#2A3A52', luci: '#FFE8C8', forza: 0.1 }, ufficio_notte: { ombre: '#0B1226', luci: '#FFC890', forza: 0.14 }, sandiego: { ombre: '#2A1840', luci: '#FFC080', forza: 0.16 } };
export const FILL = { casa: 2.3, ny: 1.3, torre: 0.6, ufficio_notte: 1.6, sandiego: 0.8 };
export const ESPO = { casa: 1.6, ny: 1.5, torre: 1.0, ufficio_notte: 1.7, sandiego: 1.1 };
