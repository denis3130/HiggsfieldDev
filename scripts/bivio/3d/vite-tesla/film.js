// Nikola Tesla, dalla nascita alla morte (2/12). Copione approvato in data/horror/vite/tesla_copione.json, letto da Luc (voce.py ->
// assets/parole.json). Stile dei pupazzetti del taxi (video B), tono oscuro. Richieste dell'utente: «animato bene e non troppo
// ravvicinata la cam, deve essere lontana così che inquadri tutto»; Tesla invecchia scena dopo scena; il luogo e l'anno sopra le scene;
// la linea del tempo 1856 → 1943 in basso; il raggio della morte prima immaginato (gli aerei abbattuti) e poi sul giornale; la cameriera
// che entra nonostante il cartello «Non disturbare»; finale «Chi vuoi nel prossimo video?». Funzione pura del tempo.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import { pupazzo, toon, impostaGradini, contorno } from './sets/pupazzo.js';
import { scatola, modello, tornio } from './sets/modelli.js';
import * as D from './sets/disegni.js';
import { pbr, T, polvere, raggio, alone, coloreDaFilm, impostaAmbiente, dipinto, passatoia, cittaNotte, vistaNY, tappetoOrientale, vistaFabbriche, scacchiera, bandieraUSA, montagne, PAGLIA } from './sets/look.js';
import * as MT from './sets/materiali.js';
import { mod, MAT } from './sets/materiali.js';

const { W, H, E, lerp, clamp, font } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const io = E.inOutSine, lin = (k) => k;
const PI = Math.PI;
const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const WORDS = await fetch('assets/parole.json').then((r) => r.json());
const norm = (s) => s.toLowerCase().replace(/[.,:;!?…«»]/g, '');
const R = (n) => WORDS.find((x) => x[3] === n)[0];
const w = (p, r) => { const x = WORDS.find((q) => norm(q[2]) === norm(p) && (r === undefined || q[3] === r)); if (!x) throw new Error('parola ' + p + ' riga ' + r); return x[0]; };
const batte = (t, s) => ((t + s * 1.37) % 3.1) < 0.11;

// ------------------------------------------------------------------ i tempi
const e = {};
function eventi() {
  Object.assign(e, {
    fulmini: w('fulmini', 0), levatrice: R(1), tempesta: w('tempesta', 1), madre: w('madre', 1), luce: w('luce', 1),
    smiljan: R(2), nikola: w('nikola', 2), ny: R(3), centesimi: w('quattro', 3), edison: R(4), cinquanta: w('cinquantamila', 4), riusci: w('riuscì', 4),
    rise: R(5), tu: w('tu', 5), mistero: R(6), corrente: R(7), case: w('case', 7), contratto: R(8), strappo: w('strappò', 8), westing: w('westinghouse', 8),
    alberghi: R(9), camere: w('camere', 9), tre: w('tre', 9), torre: R(10), fili: w('fili', 10), mondo: w('mondo', 10), a1917: w('1917', 10), dinamite: w('dinamite', 10),
    strana: R(11), piccione: w('piccione', 11), vecchio: R(12), bianca: w('bianca', 12), amavo: R(13), mori: R(14), luce2: w('luce', 14),
    a78: R(15), abbattere: w('abbattere', 15), giornali: w('giornali', 15), morte: w('morte', 15), gennaio: R(16), cartello: w('cartello', 16),
    cameriera: R(17), entro: w('entrò', 17), morto: w('morto', 17), numero: R(18), n3327: w('3327', 18), divisibile: w('divisibile', 18),
    governo: R(19), documenti: w('documenti', 19), raggio2: w('il', 19) , trovato: w('trovato', 19), corte: R(20), torto: w('torto', 20), citando: w('citando', 20),
    cta: R(21), scrivilo: w('scrivilo', 21), fine: M.CFG.duration || 133,
  });
  e.raggio2 = WORDS.filter((x) => x[3] === 19 && norm(x[2]) === 'il')[1][0];   // il secondo «Il» della riga 19: «Il raggio della morte non fu mai trovato»
}

// ------------------------------------------------------------------ strumenti comuni
function tela(w2, h2, fn) {
  const cv = document.createElement('canvas'); cv.width = w2; cv.height = h2; const c = cv.getContext('2d'); fn(c, w2, h2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const luce = (colore, k = 2.4) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colore) }); m.color.multiplyScalar(k); return m; };
function fondale(tex, r = 90, h = 70, y0 = null) {
  h *= 2.2; if (y0 === null) y0 = -0.3 * h;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.position.y = y0 + h / 2; m.renderOrder = -10; return m;
}
function piano(w2, d2, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, d2), mat); m.rotation.x = -PI / 2; m.receiveShadow = true; return m; }
function cielo(c, w2, h2, stop, { stelle = 0, nuvole = 0, colNuv = 'rgba(255,255,255,0.10)', seme = 1 } = {}) {
  const g = c.createLinearGradient(0, 0, 0, h2); for (const [k, col] of stop) g.addColorStop(k, col); c.fillStyle = g; c.fillRect(0, 0, w2, h2);
  for (let i = 0; i < stelle; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * rg(i + seme)})`; c.fillRect(rg(i * 3 + seme) * w2, rg(i * 7 + seme) * h2 * 0.6, 1.6, 1.6); }
  for (let i = 0; i < nuvole; i++) {
    const x = rg(i * 5 + seme) * w2, y = h2 * (0.12 + 0.45 * rg(i * 11 + seme)), r = 40 + 120 * rg(i * 13 + seme);
    const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, colNuv); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, r * 2.2, r, 0, 0, 7); c.fill();
  }
}
function legno(col = '#6B4A30', righe = 10) { return tela(512, 512, (c, w2, h2) => { c.fillStyle = col; c.fillRect(0, 0, w2, h2); c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 3; for (let i = 0; i <= righe; i++) { c.beginPath(); c.moveTo(0, i * h2 / righe); c.lineTo(w2, i * h2 / righe); c.stroke(); } for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(0,0,0,${0.05 * rg(i)})`; c.fillRect(rg(i + 1) * w2, rg(i + 2) * h2, 30 * rg(i + 3), 2); } }); }
function carta(fn, w2, h2) { const tx = tela(w2, h2, fn); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return tx; }
function scatolaTex(w2, h2, d2, tex, rep = [1, 1], o = {}) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(...rep);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), toon('#FFFFFF', t)); m.castShadow = o.ombra ?? false; m.receiveShadow = true; return m;
}
// una stanza vista dal lato aperto (+z): pavimento, muro di fondo, muri ai lati, soffitto
function stanza(sc, { w: lw = 6, d: ld = 5, h: lh = 2.6, muri = '#D9CFBF', pav = '#6B4A30', texMuri = null, texPav = null, soffitto = '#CFC6B6' } = {}) {
  const g = new THREE.Group(); sc.add(g);
  const pv = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.1, ld), texPav ? toon('#FFFFFF', texPav) : toon(pav)); pv.position.set(0, -0.05, 0); pv.receiveShadow = true; g.add(pv);
  const mm = () => (texMuri ? toon('#FFFFFF', texMuri) : toon(muri));
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.12), mm()); fondo.position.set(0, lh / 2, -ld / 2); fondo.receiveShadow = true; g.add(fondo);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, lh, ld), mm()); m.position.set(s * lw / 2, lh / 2, 0); m.receiveShadow = true; g.add(m); }
  const so = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.1, ld), toon(soffitto)); so.position.set(0, lh + 0.05, 0); g.add(so);
  return { g, fondo };
}
// un fulmine: una linea spezzata dall'alto al basso (tubo luminoso); seme diverso = forma diversa
function fulmine(a, b, seme = 1, ramo = true, spess = 0.05) {
  const pts = [], n = 14;
  for (let i = 0; i <= n; i++) { const k = i / n, p = a.clone().lerp(b, k); if (i > 0 && i < n) p.add(V((rg(i * 7 + seme) - 0.5) * 1.6, (rg(i * 3 + seme) - 0.5) * 0.4, (rg(i * 5 + seme) - 0.5) * 1.6).multiplyScalar(a.distanceTo(b) / 12)); pts.push(p); }
  const g = new THREE.Group(), mat = luce('#E4EEFF', 3.2);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 60, spess, 5, false), mat));
  if (ramo) { const i0 = 5 + Math.floor(rg(seme) * 4); g.add(fulmine(pts[i0], pts[i0].clone().add(V((rg(seme + 2) - 0.5) * 6, -4, (rg(seme + 3) - 0.5) * 3)), seme + 17, false, spess * 0.6)); }
  return g;
}
// la pioggia: tante righe sottili che cadono (rifatte a ogni fotogramma in funzione del tempo)
function pioggia(n, area) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.45, 0.008), new THREE.MeshBasicMaterial({ color: 0x9FB0C8, transparent: true, opacity: 0.45, depthWrite: false }), n);
  const M4 = new THREE.Matrix4();
  m.aggiorna = (t) => { for (let i = 0; i < n; i++) { const x = (rg(i) - 0.5) * area[0], z = (rg(i + 999) - 0.5) * area[2], y = ((rg(i + 555) * area[1] - t * 13) % area[1] + area[1]) % area[1]; M4.makeTranslation(x, y, z); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
  m.frustumCulled = false; return m;
}
// particelle (scintille, fuoco, fumo): sferette che nascono da un punto e volano via; f(i, k) -> [pos, scala, colore k]
function particelle(n, colore, r = 0.03) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), luce(colore, 2.5), n); m.frustumCulled = false;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();
  m.aggiorna = (fn) => { for (let i = 0; i < n; i++) { const [p, s] = fn(i); S.setScalar(Math.max(0.0001, s)); M4.compose(p, Q, S); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
  return m;
}
function orlo(m, sp) { const o = contorno(m.geometry, sp); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale); return o; }
async function m3(nome, o = {}) { if (MT.MAT[nome] && !o.colore) return mod(nome, { spessore: o.spessore ?? 0.006, ombra: o.ombra ?? true }); const g = await modello(nome, { spessore: o.spessore ?? 0.006, colore: o.colore ?? null, ombra: o.ombra ?? true }); return g; }
function tinta(g, col) { g.traverse((o) => { if (o.isMesh && o.material && !o.material.isMeshBasicMaterial) { o.material = o.material.clone(); o.material.color.set(col); } }); return g; }

// ------------------------------------------------------------------ i personaggi
const P = {};
const NOMI = { tesla_giovane: 'tesla_giovane', tesla_adulto: 'tesla_adulto', tesla_vecchio: 'tesla_vecchio', madre: 'madre', levatrice: 'levatrice', edison: 'edison',
  westinghouse: 'westinghouse', cameriera: 'cameriera', agente: 'agente', agente2: 'agente', operaio: 'agente', giudice: 'giudice', giudice2: 'giudice', giudice3: 'giudice' };
function sta(n, padre, x, y, z, ry, o = {}) {
  const p = P[n]; padre.add(p.g); p.g.visible = true; p.g.traverse((ob) => { if (!ob.userData.nascosto) ob.visible = true; });
  p.g.position.set(x, y, z); p.g.rotation.set(0, ry, 0); p.g.scale.set(1, 1, 1); p.posa(o);
  const f = x * 3.1 + z * 1.7; p.busto.rotation.z += 0.014 * Math.sin(TT * 1.25 + f); p.busto.rotation.x += 0.012 * Math.sin(TT * 1.9 + f * 0.7);
  p.testa.rotation.y += 0.05 * Math.sin(TT * 0.7 + f); return p;
}
let TT = 0;
function verso(p, lato, punto, giu = 0.08) {
  const sopra = p.busto.children[0]; p.g.updateMatrixWorld(true);
  const q = sopra.worldToLocal(punto.clone()), s2 = lato === 'S' ? -1 : 1, Sk = p.S;
  const mano = [(q.x - s2 * Sk.braccio[0]) * s2, q.y - Sk.braccio[1], q.z - Sk.braccio[2]];
  const l = Math.hypot(...mano), max = 0.27; if (l > max) for (let i = 0; i < 3; i++) mano[i] *= max / l;
  return { gomito: [mano[0] * 0.45 + 0.03, mano[1] * 0.45 - giu, mano[2] * 0.45], mano };
}
const siede = (n, padre, x, z, ry, o = {}, cuscino = 0.26) => sta(n, padre, x, cuscino - P[n].S.seduto.fondo, z, ry, { ...o, seduto: true });
const faccia = (n, t, f = {}) => { const o = { ...f }; if (!o.occhi && batte(t, n.length * 0.7)) o.occhi = 'chiusi'; return o; };
const bocca = (t, aperta = 'aperta', chiusa = 'sorriso') => (Math.floor(t * 11) % 2 ? aperta : chiusa);
// camminare: le gambe a stecchino non ci sono (pantaloni a tubo): il corpo dondola e avanza; passo = metri al secondo
const dondola = (t, v = 1) => Math.abs(Math.sin(t * 7 * v)) * 0.018;
const braccia = (t, v = 1) => { const a = Math.sin(t * 7 * v) * 0.06; return { S: { gomito: [0.02, -0.1, a], mano: [0.015, -0.2, 0.03 + a * 1.8] }, D: { gomito: [0.02, -0.1, -a], mano: [0.015, -0.2, 0.03 - a * 1.8] } }; };

// ------------------------------------------------------------------ i set
const S = {};
let cam = null;

async function setSmiljan() {                                          // il villaggio nel temporale (e all'alba, dopo)
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x0B0F1C, 18, 70);
  const temp = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#06080F'], [0.45, '#141B2E'], [0.7, '#232A3C'], [1, '#0A0C12']], { nuvole: 60, colNuv: 'rgba(120,135,170,0.16)', seme: 3 })));
  const alba = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#1F2A55'], [0.38, '#6A5A8C'], [0.56, '#E69A7A'], [0.66, '#F7C98E'], [1, '#3A3024']], { nuvole: 30, colNuv: 'rgba(255,220,200,0.16)', seme: 9 })));
  sc.add(temp, alba);
  const prato = piano(160, 160, pbr('#FFFFFF', { tex: T.erba('#3A4A30'), scala: 0.35, mondo: true, bump: 0.7 })); sc.add(prato);
  { const geo = new THREE.CylinderGeometry(62, 62, 26, 96, 1, true); const mo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: montagne('#2E3648', 4, 0.6), transparent: true, side: THREE.BackSide, fog: true, depthWrite: false })); mo.position.y = 11; mo.renderOrder = -5; sc.add(mo); }
  for (const [x, z, r, k, acc] of [[-4.2, -5.5, 0.6, 0.9, true], [5.5, -8, -0.4, 1.0, false], [-12, -12, 0.2, 1.1, true], [10, -15, 0.8, 0.9, false], [-16, -4, -0.7, 0.8, false], [14, -6, 1.2, 0.85, true]]) {
    const ca = new THREE.Group(); ca.add(await m3('casa_muri', { spessore: 0.012 }), await m3('casa_tetto', { spessore: 0.012 })); ca.position.set(x, 0, z); ca.rotation.y = r; ca.scale.setScalar(k); sc.add(ca);
    if (acc) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), luce('#FFB860', 1.4)); f.position.set(0.6, 1.0, 0.96); ca.add(f); } }
  for (const [x, z, k] of [[3.2, -4.0, 1], [4.0, -4.6, 0.8], [-6.5, -1.5, 1.1], [7.5, -2.5, 0.9]]) { const pg = tornio([[0.0, 1.5], [0.25, 1.42], [0.55, 1.15], [0.75, 0.6], [0.78, 0.15], [0.7, 0]], '#B8984E', { spessore: 0.008, seg: 32, materiale: pbr('#FFFFFF', { tex: PAGLIA(), scala: 8, bump: 0.6 }) }); pg.position.set(x, 0, z); pg.scale.setScalar(k); sc.add(pg); }
  const casa = new THREE.Group(); casa.add(await m3('casa_muri', { spessore: 0.012 }), await m3('casa_tetto', { spessore: 0.012 })); sc.add(casa);
  const finestre = []; for (const x of [-0.7, 0.7]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.56), luce('#FFC46E', 1.8)); f.position.set(x, 1.0, 0.95); casa.add(f); finestre.push(f); }
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.08, 0.05), MT.legno('#4A2E1E', 3)); porta.position.set(0, 0.55, 0.97); casa.add(porta);
  const chiesa = new THREE.Group(); chiesa.add(await m3('chiesa_muri', { spessore: 0.014 }), await m3('chiesa_tetto', { spessore: 0.014 })); chiesa.position.set(-7.5, 0, -7); chiesa.rotation.y = 0.45; sc.add(chiesa);
  for (const [x, z, s] of [[4.2, -2.5, 1.2], [6.5, 1.8, 1.0], [-3.4, 3.2, 1.1], [9, -8, 1.4], [-11, -2, 1.3], [2.5, -9, 1.2]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(s); sc.add(a); }
  // la staccionata
  for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), MT.legno('#5A4030', 6)); p.position.set(-3.2 + i * 0.5, 0.27, 2.6); p.rotation.z = (rg(i) - 0.5) * 0.12; p.castShadow = true; sc.add(p); }
  for (const y of [0.42, 0.2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.05, 0.04), MT.legno('#5A4030', 4)); s.position.set(0.05, y, 2.6); sc.add(s); }
  const hemi = new THREE.HemisphereLight(0x5A6A90, 0x141018, 0.7); sc.add(hemi);
  const lun = new THREE.DirectionalLight(0x8FA6E0, 0.8); lun.position.set(-8, 14, 10); lun.castShadow = true; lun.shadow.mapSize.set(1024, 1024); Object.assign(lun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); sc.add(lun);
  const lampo = new THREE.DirectionalLight(0xDDE6FF, 0); lampo.position.set(-6, 20, -8); sc.add(lampo);
  const caldo = new THREE.PointLight(0xFFB868, 1.2, 6, 1.6); caldo.position.set(0, 1.0, 1.4); sc.add(caldo);
  const fulmini = [fulmine(V(-9, 22, -12), V(-7.6, 6.6, -7.2), 3), fulmine(V(6, 24, -18), V(4, 0, -12), 11), fulmine(V(-2, 24, -22), V(1, 0, -16), 29)];
  for (const f of fulmini) { f.visible = false; sc.add(f); }
  const piove = pioggia(1600, [26, 12, 26]); piove.position.set(0, 0, 0); sc.add(piove);
  // i lampi: [inizio, durata, fulmine]
  const LAMPI = [[0.25, 0.22, 1], [1.9, 0.16, 2], [e.fulmini - 0.05, 0.35, 0], [e.tempesta - 0.05, 0.25, 1], [9.2, 0.18, 2]];
  function update(t, modo) {
    const storm = modo === 'temporale';
    temp.visible = storm; alba.visible = !storm; piove.visible = storm; if (storm) piove.aggiorna(t);
    sc.fog.color.set(storm ? 0x0B0F1C : 0x6A5A6E); sc.fog.near = storm ? 18 : 30; sc.fog.far = storm ? 70 : 110;
    hemi.color.set(storm ? 0x5A6A90 : 0xF2C9A8); hemi.groundColor.set(storm ? 0x141018 : 0x3A3024); hemi.intensity = storm ? 0.7 : 1.1;
    lun.color.set(storm ? 0x8FA6E0 : 0xFFD2A0); lun.intensity = storm ? 0.8 : 1.8; lun.position.set(storm ? -8 : 14, storm ? 14 : 6, storm ? 10 : 6);
    let f = 0, quale = -1;
    if (storm) for (const [a, d, k] of LAMPI) { if (t >= a && t < a + d) { const x = (t - a) / d; f = Math.max(f, (x < 0.15 ? 1 : 1 - x) * (0.6 + 0.4 * Math.sin(x * 30) ** 2)); quale = k; } }
    lampo.intensity = f * 7; fulmini.forEach((b, i) => { b.visible = i === quale && f > 0.2; });
    temp.material.color.setScalar(1 + f * 2.5);
    for (const x of finestre) x.material.color.set('#FFC46E').multiplyScalar(storm ? 1.8 : 0.7); caldo.intensity = storm ? 1.2 : 0.3;
  }
  return { scene: sc, update, casa };
}

async function setStanza() {                                           // la camera della madre, quella notte
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050508);
  const muro = tela(512, 512, (c, w2, h2) => { c.fillStyle = '#CDBFA8'; c.fillRect(0, 0, w2, h2); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(80,60,40,${0.06 * rg(i)})`; c.beginPath(); c.arc(rg(i + 1) * w2, rg(i + 2) * h2, 6 * rg(i + 3) + 1, 0, 7); c.fill(); } });
  const st = stanza(sc, { w: 6, d: 4.6, h: 2.7, texMuri: muro, texPav: legno('#5E412B', 12) });
  st.g.children.forEach((m, i) => { if (i === 0) m.material = MT.assi('#5E412B', 0.6); else if (i < 4) m.material = MT.intonaco('#CDBFA8', 0.7); else m.material = MT.legno('#3A2618', 0.8); });
  for (let x = -2.6; x <= 2.6; x += 0.9) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 4.6), MT.legno('#3A2618', 1.1)); tr.position.set(x, 2.6, 0); tr.castShadow = true; sc.add(tr); }
  { const ic = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), pbr('#FFFFFF', { map: dipinto('ritratto', 11), rough: 0.4, metal: 0.3 })); ic.position.set(-2.93, 1.75, -1.6); ic.rotation.y = PI / 2; sc.add(ic);
    const cf = await mod('cornice', { spessore: 0.002 }); cf.position.set(-2.95, 1.75, -1.6); cf.rotation.y = PI / 2; cf.scale.set(0.85, 1.25, 1); sc.add(cf);
    const lum = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), luce('#FF5A3A', 2.5)); lum.position.set(-2.85, 1.38, -1.6); sc.add(lum); const al = alone('#FF6A3A', 0.35, 0.6); al.position.copy(lum.position); sc.add(al);
    const lr = new THREE.PointLight(0xFF6A3A, 0.6, 2.5, 1.6); lr.position.copy(lum.position).add(V(0.1, 0, 0)); sc.add(lr); }
  { const cp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.45), MT.legno('#5A3A22', 1.4)); cp.position.set(2.2, 0.21, -1.9); cp.castShadow = true; sc.add(cp); }
  // la finestra sul muro di fondo: il buco è un quadro scuro che si accende coi lampi, con la croce del telaio
  const fuori = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshBasicMaterial({ color: 0x1A2340 })); fuori.position.set(1.2, 1.5, -2.23); sc.add(fuori);
  for (const [w2, h2, x, y] of [[1.04, 0.08, 1.2, 2.08], [1.04, 0.08, 1.2, 0.92], [0.08, 1.2, 0.66, 1.5], [0.08, 1.2, 1.74, 1.5], [0.05, 1.1, 1.2, 1.5], [0.9, 0.05, 1.2, 1.5]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.08), toon('#4A3222')); b.position.set(x, y, -2.2); sc.add(b); }
  const letto = tinta(await m3('letto', { spessore: 0.008 }), '#8C3A34'); letto.position.set(-1.0, 0.0, -1.35); letto.rotation.y = PI; letto.scale.set(1.35, 1.1, 1.25); sc.add(letto);
  const culla = await m3('culla', { spessore: 0.006 }); culla.position.set(0.35, 0, -0.75); culla.rotation.y = 0.3; sc.add(culla);
  const tavolo = await m3('scrivania', { spessore: 0.006 }); tavolo.position.set(-2.3, 0, -1.7); tavolo.scale.set(0.6, 1.0, 0.8); sc.add(tavolo);
  const lamp = await m3('lampada', { spessore: 0.003 }); lamp.position.set(-2.3, 0.43, -1.7); sc.add(lamp);
  const fiamma = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), luce('#FFC46E', 4)); fiamma.scale.set(1, 1.6, 1); fiamma.position.set(-2.3, 0.59, -1.7); sc.add(fiamma);
  const neonato = new THREE.Group(); neonato.add(await m3('fagotto', { spessore: 0.004 }));
  { const tx = carta((c, w2, h2) => { c.fillStyle = '#F4EEE2'; c.fillRect(0, 0, w2, h2); c.strokeStyle = '#121114'; c.lineWidth = 8; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(w2 / 2 + s * 46, h2 * 0.5, 18, 0.2, PI - 0.2); c.stroke(); } c.beginPath(); c.arc(w2 / 2, h2 * 0.64, 10, 0, PI); c.stroke(); c.fillStyle = 'rgba(232,110,120,0.35)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w2 / 2 + s * 70, h2 * 0.6, 22, 12, 0, 0, 7); c.fill(); } }, 256, 256);
    const testa = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 18), new THREE.MeshToonMaterial({ map: tx })); testa.rotation.y = -PI / 2; testa.position.set(0, 0.03, 0.12); neonato.add(testa); neonato.add(orlo(testa, 0.003)); }
  sc.add(neonato);
  sc.add(new THREE.HemisphereLight(0x6A6070, 0x1A1410, 0.55));
  const lampL = new THREE.PointLight(0xFFB060, 2.2, 7, 1.4); lampL.position.set(-2.3, 0.8, -1.4); sc.add(lampL);
  const riemp = new THREE.PointLight(0xFFC890, 2.5, 9, 1.4); riemp.position.set(0.8, 2.2, 1.6); sc.add(riemp);
  { const al = alone('#FFB860', 0.5, 0.55); al.position.set(-2.3, 0.6, -1.7); sc.add(al); }
  const lampo = new THREE.DirectionalLight(0xDDE6FF, 0); lampo.position.set(1.2, 3, -6); sc.add(lampo);
  const LAMPI = [[5.3, 0.25], [e.tempesta - 0.05, 0.4], [9.2, 0.2]];
  function update(t) {
    let f = 0; for (const [a, d] of LAMPI) if (t >= a && t < a + d) { const x = (t - a) / d; f = Math.max(f, (x < 0.15 ? 1 : 1 - x)); }
    lampo.intensity = f * 3.5; fuori.material.color.set(0x1A2340).lerp(new THREE.Color(0xEEF3FF), f);
    const calda = sm(e.luce - 0.3, e.luce + 0.8, t);                  // «Della luce»: la lampada scalda la stanza
    lampL.intensity = 4.5 + 4 * calda + 0.3 * Math.sin(t * 13); fiamma.scale.set(1 + 0.4 * calda, 1.6 + 0.8 * calda, 1 + 0.4 * calda);
  }
  return { scene: sc, update, neonato, letto };
}

async function setPorto() {                                            // New York, 1884: la nave, il molo, la città dietro col ponte di Brooklyn
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xC9B08E, 30, 120);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => {
    cielo(c, w2, h2, [[0, '#9FB4C6'], [0.55, '#E8D3AE'], [0.68, '#D8B88A'], [1, '#6A5A48']], { nuvole: 40, colNuv: 'rgba(255,250,235,0.22)', seme: 5 });
    c.fillStyle = 'rgba(92,80,72,0.85)';                                // lo skyline del 1884: case basse, campanili, il ponte di Brooklyn
    for (let i = 0; i < 90; i++) { const x = rg(i) * w2, hh = 20 + 70 * rg(i + 5), ww = 20 + 40 * rg(i + 7); c.fillRect(x, h2 * 0.67 - hh, ww, hh); if (rg(i + 9) > 0.85) { c.beginPath(); c.moveTo(x, h2 * 0.67 - hh); c.lineTo(x + ww / 2, h2 * 0.67 - hh - 60); c.lineTo(x + ww, h2 * 0.67 - hh); c.fill(); } }
    const bx = w2 * 0.62; c.fillStyle = 'rgba(80,70,64,0.9)'; for (const dx of [0, 340]) { c.fillRect(bx + dx, h2 * 0.67 - 170, 34, 170); c.fillRect(bx + dx - 6, h2 * 0.67 - 180, 46, 16); }
    c.strokeStyle = 'rgba(80,70,64,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx - 200, h2 * 0.67 - 60); c.quadraticCurveTo(bx + 17, h2 * 0.67 - 40, bx + 17, h2 * 0.67 - 175); c.quadraticCurveTo(bx + 187, h2 * 0.67 - 40, bx + 357, h2 * 0.67 - 175); c.quadraticCurveTo(bx + 560, h2 * 0.67 - 40, bx + 600, h2 * 0.67 - 60); c.stroke();
    c.fillRect(bx - 200, h2 * 0.67 - 64, 800, 7);
  }), 110, 80));
  const mare = piano(260, 260, pbr('#FFFFFF', { tex: T.acqua('#40596A'), scala: 0.12, mondo: true, bump: 0.9, rough: 0.18 })); mare.position.y = -0.35; sc.add(mare);
  const molo = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 7), MT.assi('#7A5A3C', 0.6)); molo.position.set(0, -0.15, 3.5); molo.receiveShadow = true; sc.add(molo);
  for (let i = 0; i < 20; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 10), toon('#4E3A28')); p.position.set(-19 + i * 2, -0.3, 0.05); sc.add(p); }
  const nave = new THREE.Group(); for (const n of ['nave2_scafo', 'nave2_tuga', 'nave2_ciminiere', 'nave2_alberi']) nave.add(await mod(n, { spessore: n === 'nave2_alberi' ? 0.006 : 0.012 }));
  nave.rotation.y = PI / 2; nave.position.set(-1.5, -0.35, -1.7); nave.scale.setScalar(1.25); sc.add(nave);
  { const pb = await mod('ponte_brooklyn', { spessore: 0 }); pb.position.set(30, -0.35, -95); pb.rotation.y = -0.25; pb.scale.setScalar(2.0); sc.add(pb); }
  const gabbiani = []; for (let i = 0; i < 6; i++) { const g = await mod('piccione_volo', { mat: pbr('#F2F0EA', { rough: 0.8 }), spessore: 0.003 }); g.scale.setScalar(1.6); sc.add(g); gabbiani.push(g); }
  const fumo = particelle(60, '#B9B2A8', 0.35); fumo.material = new THREE.MeshToonMaterial({ color: 0xA8A29A, transparent: true, opacity: 0.55 }); sc.add(fumo);
  // la passerella dalla nave al molo
  const pass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 2.6), toon('#8A6A48')); pass.position.set(1.6, 0.62, 0.55); pass.rotation.x = 0.46; pass.castShadow = true; sc.add(pass);
  for (const [x, z, s] of [[5, 4.2, 1], [5.6, 4.6, 0.8], [-6, 5, 1.1], [-5.2, 4.4, 0.9], [8, 3, 1], [6.4, 4.0, 0.9]]) { const b = await mod('scatolone'); b.position.set(x, 0, z); b.scale.setScalar(2.2 * s); b.rotation.y = x; sc.add(b); }
  for (const [x, z] of [[-3.5, 5.6], [3.6, 5.8], [-4.0, 5.9], [7.2, 4.4], [-7.0, 4.6]]) { const b = await mod('barile'); b.position.set(x, 0, z); b.scale.setScalar(1.1); sc.add(b); }
  for (const x of [-9, 11]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0, 6.6); l.rotation.y = PI; sc.add(l); }
  const valigia = await m3('valigia', { colore: '#6B4A2E', spessore: 0.005 }); valigia.scale.setScalar(0.75); sc.add(valigia);
  sc.add(new THREE.HemisphereLight(0xFFF0D8, 0x6A5A4A, 1.2));
  const sole = new THREE.DirectionalLight(0xFFE2B0, 3.2); sole.position.set(10, 14, 12); sole.shadow.bias = -0.0005; sole.shadow.normalBias = 0.04; sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sc.add(sole);
  function update(t) {
    fumo.aggiorna((i) => { const k = ((t * 0.18 + rg(i)) % 1); const z0 = i % 2 ? -0.35 : 1.5; return [V(-1.5 + k * 3.0, 2.9 + k * 5.5, -1.7 + z0 * 0 + (rg(i + 3) - 0.5) * 0.7).add(V(i % 2 ? -1.6 : 0.25, 0, 0)), 0.4 + k * 1.5]; });
    gabbiani.forEach((g, i) => { const a = t * (0.35 + 0.1 * i) + i * 1.7, r = 6 + i * 1.5; g.position.set(Math.cos(a) * r + 2, 5 + i * 0.7 + Math.sin(t * 2 + i) * 0.3, -6 + Math.sin(a) * r * 0.5); g.rotation.set(0, -a, 0.3 * Math.sin(t * 3 + i)); g.scale.set(1.6, 1.6 * (0.7 + 0.4 * Math.abs(Math.sin(t * 9 + i))), 1.6); });
  }
  return { scene: sc, update, valigia, nave };
}

async function setLab() {                                              // l'officina di Edison (1884): mattoni, finestroni, l'albero di trasmissione con le cinghie, le dinamo
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0A0807); sc.fog = new THREE.FogExp2(0x2A2016, 0.03);
  const LW = 11, LD = 7, LH = 3.6;
  const pav = new THREE.Mesh(new THREE.BoxGeometry(LW, 0.1, LD), MT.assi('#4E3828', 0.55)); pav.position.y = -0.05; pav.receiveShadow = true; sc.add(pav);
  const mur = MT.mattoni('#7A4232', 0.6);
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(LW, LH, 0.2), mur); fondo.position.set(0, LH / 2, -LD / 2); fondo.receiveShadow = true; sc.add(fondo);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, LH, LD), mur); m.position.set(s * LW / 2, LH / 2, 0); m.receiveShadow = true; sc.add(m); }
  const sof = new THREE.Mesh(new THREE.BoxGeometry(LW, 0.12, LD), MT.assi('#3A2A1E', 0.5)); sof.position.y = LH + 0.06; sc.add(sof);
  for (let x = -4.5; x <= 4.5; x += 1.5) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, LD), MT.legno('#3A2416', 0.8)); tr.position.set(x, LH - 0.13, 0); tr.castShadow = true; sc.add(tr); }
  // i finestroni ad arco sul muro di fondo: vetri chiari (giorno), telaio di ferro, il raggio di luce con la polvere
  const finestre = [];
  for (const x of [-3.5, 0, 3.5]) {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color('#F4EAD4').multiplyScalar(1.3), fog: false })); v.position.set(x, 2.3, -LD / 2 + 0.11); sc.add(v); finestre.push(v);
    const arco = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24, 0, PI), v.material); arco.position.set(x, 3.15, -LD / 2 + 0.11); sc.add(arco);
    for (const dx of [-0.75, -0.25, 0.25, 0.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.7, 0.05), MT.ferro('#2A2A2E')); b.position.set(x + dx, 2.3, -LD / 2 + 0.13); sc.add(b); }
    for (const dy of [-0.85, -0.28, 0.28, 0.85]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.05), MT.ferro('#2A2A2E')); b.position.set(x, 2.3 + dy, -LD / 2 + 0.13); sc.add(b); }
    const da = V(x, 2.6, -LD / 2 + 0.2); sc.add(raggio(da, V(x + 1.2, 0, -0.6), 1.5, { colore: '#FFE8C0', opacita: 0.16, fine: 2.4 }));
  }
  // l'albero di trasmissione sotto il soffitto e le cinghie che scendono alle dinamo
  { const a = await mod('albero_trasmissione'); a.position.set(-0.25, 3.0, -1.0); sc.add(a); }
  const dinamo = [];
  for (const [x, z, r] of [[-1.0, -0.9, 0.2], [-3.4, -1.6, 0.5], [2.8, -2.0, -0.4]]) {
    const d = new THREE.Group(); d.add(await mod('dinamo2'), await mod('dinamo2_rame')); d.position.set(x, 0, z); d.rotation.y = r; d.scale.setScalar(1.3); sc.add(d);
    const ruota = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), MT.ottone('#B8913E')); ruota.rotation.x = PI / 2; ruota.position.set(0, 0.2, 0.33); d.add(ruota);
    const raggio2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.012), MT.ferro('#1A1A1A')); raggio2.position.set(0, 0.2, 0.35); d.add(raggio2);
    d.userData.raggio = raggio2; dinamo.push(d);
    d.updateMatrixWorld(true); const pul = d.localToWorld(V(0, 0.2, 0.3));
    const c = await mod('cinghia', { spessore: 0.002 }); c.position.set(pul.x, 3.0, pul.z); c.scale.set(1, (3.0 - pul.y) / 1.9, 1); c.rotation.y = r; sc.add(c);
  }
  // i banchi con gli attrezzi, gli scaffali coi barattoli, la lavagna, barili, casse, rocchetti di filo
  for (const [x, z, r] of [[1.6, -0.6, 0], [-4.3, 0.6, PI / 2], [4.3, 0.9, -PI / 2]]) { const b = await mod('banco'); b.position.set(x, 0, z); b.rotation.y = r; b.scale.setScalar(0.72); sc.add(b); const a = await mod('attrezzi', { spessore: 0.002 }); a.position.set(x, 0.475, z); a.rotation.y = r; a.scale.setScalar(0.72); sc.add(a); }
  for (const [x, z] of [[-4.0, -3.2], [4.0, -3.2]]) { const sh = await mod('scaffale'); sh.position.set(x, 0, z); sh.scale.setScalar(0.8); sc.add(sh);
    for (const y of [0.4, 0.785, 1.17]) { const bb = await mod('barattoli', { spessore: 0.002 }); bb.position.set(x, y + 0.02, z + 0.02); bb.scale.setScalar(0.8); sc.add(bb); } }
  { const l = await mod('lavagna'); l.position.set(-2.2, 0, -2.9); l.rotation.y = 0.25; l.scale.setScalar(0.75); sc.add(l);
    const tx = carta((c, w2, h2) => { c.fillStyle = '#1E2420'; c.fillRect(0, 0, w2, h2); c.strokeStyle = 'rgba(235,235,225,0.85)'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(w2 * 0.3, h2 * 0.5, 70, 0, 7); c.stroke(); for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(w2 * 0.3 + Math.cos(k) * 70, h2 * 0.5 + Math.sin(k) * 70); c.lineTo(w2 * 0.3 + Math.cos(k) * 110, h2 * 0.5 + Math.sin(k) * 110); c.stroke(); }
      c.beginPath(); for (let x = 0; x < 260; x += 4) c.lineTo(w2 * 0.52 + x, h2 * 0.35 + Math.sin(x * 0.06) * 40); c.stroke();
      c.font = '34px serif'; c.fillStyle = 'rgba(235,235,225,0.85)'; c.fillText('E = I · R', w2 * 0.55, h2 * 0.72); c.fillText('~ 110 V', w2 * 0.6, h2 * 0.86); }, 512, 360);
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.52), pbr('#FFFFFF', { map: tx, rough: 0.9 })); tl.position.set(-2.2 + 0.005, 0.79, -2.9 + 0.03); tl.rotation.y = 0.25; tl.position.add(V(Math.sin(0.25) * 0.02, 0, Math.cos(0.25) * 0.02)); sc.add(tl); }
  for (const [x, z] of [[4.6, -2.4], [4.2, -2.6], [-4.7, -1.6]]) { const b = await mod('barile'); b.position.set(x, 0, z); b.scale.setScalar(0.85); sc.add(b); }
  for (const [x, z, s2] of [[3.2, 2.2, 1], [3.6, 2.5, 0.8], [-3.9, 2.3, 1.1]]) { const b = await mod('scatolone'); b.position.set(x, 0, z); b.scale.setScalar(1.4 * s2); b.rotation.y = x; sc.add(b); }
  for (const [x, z] of [[0.6, -2.6], [0.9, -2.4], [-2.8, 1.9]]) { const b = await mod('bobina_filo'); b.position.set(x, 0, z); b.rotation.y = x * 2; sc.add(b); }
  // le lampadine appese (filo, vetro, filamento) col loro alone
  const bulbi = [], aloni = [];
  for (let i = 0; i < 9; i++) { const x = -4 + i, z = -1.2 + (i % 2) * 1.4, y = 2.25 + (i % 3) * 0.1;
    const filo = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, LH - y, 4), MT.ferro('#1A1A1A')); filo.position.set(x, y + (LH - y) / 2, z); sc.add(filo);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), luce('#FFD9A0', 1.2)); b.scale.set(1, 1.3, 1); b.position.set(x, y - 0.05, z); sc.add(b); bulbi.push(b);
    const al = alone('#FFC878', 0.6, 0.0); al.position.copy(b.position); sc.add(al); aloni.push(al); }
  const scintille = particelle(40, '#FFE6A0', 0.012); sc.add(scintille);
  const hemi = new THREE.HemisphereLight(0xFFE8D0, 0x2A1E16, 0.65); sc.add(hemi);
  const sole = new THREE.DirectionalLight(0xFFEBD0, 3.0); sole.position.set(-3, 7, -9); sole.target.position.set(0.5, 0, 0.5); sc.add(sole.target);
  sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); sole.shadow.bias = -0.0004; sole.shadow.normalBias = 0.02; Object.assign(sole.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sc.add(sole);
  fondo.castShadow = false;
  const davanti = new THREE.DirectionalLight(0xFFF0E0, 0.9); davanti.position.set(5, 5, 8); sc.add(davanti);
  const caldo = new THREE.PointLight(0xFFC880, 1.5, 12, 1.4); caldo.position.set(0, 2.2, -0.2); sc.add(caldo);
  const polv = polvere(600, [-5, 0.1, -3.3], [5, 3.4, 2.5], { colore: '#FFE6C0', dim: 0.014, opacita: 0.5 }); sc.add(polv);
  function update(t) {
    const acc = sm(e.riusci - 0.1, e.riusci + 0.5, t);
    for (const [i, b] of bulbi.entries()) b.material.color.set('#FFD9A0').multiplyScalar(1.0 + 2.8 * acc + 0.25 * Math.sin(t * 20 + i));
    aloni.forEach((a, i) => { a.material.opacity = 0.55 * acc * (0.9 + 0.1 * Math.sin(t * 20 + i)); });
    caldo.intensity = 1.5 + 6 * acc;
    for (const d of dinamo) d.userData.raggio.rotation.z = t * (2 + 40 * acc);
    const lavora = t > e.edison && t < e.riusci + 0.2;
    scintille.visible = lavora;
    if (lavora) scintille.aggiorna((i) => { const k = ((t * 2.5 + rg(i)) % 1); const a = rg(i + 7) * 6.28; return [V(-1.0 + Math.cos(a) * k * 0.35, 0.4 + k * 0.4 - k * k * 0.5, -0.6 + Math.sin(a) * k * 0.35), (1 - k) * 1.2]; });
    polv.aggiorna(t);
  }
  return { scene: sc, update };
}

async function setCorridoio() {                                        // il corridoio dell'albergo: 1900 damasco verde e gas, 1943 righe ocra art déco
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x060506); sc.fog = new THREE.FogExp2(0x160F0A, 0.03);
  const L = 22, Wd = 2.4, Hh = 2.6, ZC = -5;                         // da z = 6 (dietro la camera) a z = -16 (il fondo)
  const pav = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.1, L), MT.assi('#3A2418', 0.6)); pav.position.set(0, -0.05, ZC); pav.receiveShadow = true; sc.add(pav);
  const pass1900 = passatoia('#6E1A20', '#C9A24E', '#3A0E12'), pass1943 = passatoia('#1E2A44', '#C8B070', '#0E1424', true);
  for (const tx of [pass1900, pass1943]) tx.repeat.set(1, L / 2.6);
  const tappeto = new THREE.Mesh(new THREE.PlaneGeometry(1.3, L), pbr('#FFFFFF', { map: pass1900, rough: 0.95 })); tappeto.rotation.x = -PI / 2; tappeto.position.set(0, 0.006, ZC); tappeto.receiveShadow = true; sc.add(tappeto);
  const parati1900 = pbr('#FFFFFF', { tex: T.parati('#43523E', '#5E7052'), scala: 0.55, mondo: true, bump: 0.25 });
  const parati1943 = pbr('#FFFFFF', { tex: T.parati('#A08658', '#B89C68', 'righe'), scala: 0.55, mondo: true, bump: 0.2 });
  const muri = [];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, Hh, L), parati1900); m.position.set(s * (Wd / 2 + 0.06), Hh / 2, ZC); m.receiveShadow = true; sc.add(m); muri.push(m);
    const bois = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, L), MT.legno('#3E2416', 0.9)); bois.position.set(s * (Wd / 2 - 0.02), 0.475, ZC); bois.receiveShadow = true; sc.add(bois);
    for (const [y, h, d] of [[0.97, 0.05, 0.07], [0.06, 0.12, 0.06], [Hh - 0.06, 0.12, 0.1]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(d, h, L), MT.legno('#2E1A10', 1.2)); c.position.set(s * (Wd / 2 - d / 2), y, ZC); c.receiveShadow = true; sc.add(c); }
  }
  const sof = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.1, L), MT.intonaco('#D8D0C0', 0.8)); sof.position.set(0, Hh + 0.05, ZC); sc.add(sof);
  for (let z = 5.2; z > -16; z -= 1.6) { const tr = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.12, 0.14), MT.intonaco('#E2DACA', 0.8)); tr.position.set(0, Hh - 0.06, z); sc.add(tr); }
  // il fondo: la finestra con le tende, la città di notte dietro, la palma
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(Wd, Hh, 0.1), parati1900); fondo.position.set(0, Hh / 2, -16); sc.add(fondo); muri.push(fondo);
  const vista = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), new THREE.MeshBasicMaterial({ map: cittaNotte(3), fog: false })); vista.position.set(0, 1.45, -15.94); sc.add(vista);
  for (const [w2, h2, x, y] of [[1.04, 0.07, 0, 2.12], [1.04, 0.09, 0, 0.78], [0.07, 1.4, -0.48, 1.45], [0.07, 1.4, 0.48, 1.45], [0.04, 1.3, 0, 1.45], [0.9, 0.04, 0, 1.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.08), MT.legno('#2E1A10', 1.2)); b.position.set(x, y, -15.92); sc.add(b); }
  for (const x of [-0.66, 0.66]) { const tn = await mod('tenda'); tn.position.set(x, 0.45, -15.85); tn.scale.set(0.8, 1.05, 1); sc.add(tn); }
  { const v = await mod('vaso_palma'); v.position.set(0.82, 0, -15.3); sc.add(v); const pl = await mod('palma'); pl.position.set(0.82, 0.25, -15.3); pl.scale.setScalar(0.9); sc.add(pl); }
  // le porte: anta a pannelli, cornice, il vano buio dietro (si vede quando si apre), pomo e targa delle due epoche
  const porte = [], targhe = { 1900: [], 1943: [] };
  const NUM = { 1900: [['205', '206'], ['208', '207'], ['211', '210'], ['214', '213'], ['217', '216']], 1943: [['3320', '3321'], ['3322', '3323'], ['3326', '3327'], ['3328', '3329'], ['3330', '3331']] };
  const legnoPorta = MT.legno('#5A341E', 1.3), cornicePorta = MT.legno('#2A170E', 1.2), buio = new THREE.MeshBasicMaterial({ color: 0x060403 }), ott = MT.ottone();
  for (let i = 0; i < 5; i++) for (const [j, s] of [[0, -1], [1, 1]]) {
    const z = 0.5 - i * 3.2 - j * 0.6, xw = s * (Wd / 2 - 0.06);
    const vano = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.75), buio); vano.position.set(s * (Wd / 2 - 0.043), 0.875, z); vano.rotation.y = -s * PI / 2; sc.add(vano);
    for (const [hy, hz, y, dz] of [[1.86, 0.08, 0.93, -0.44], [1.86, 0.08, 0.93, 0.44], [0.1, 0.96, 1.84, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, hy, hz), cornicePorta); b.position.set(xw - s * 0.01, y, z + dz); b.castShadow = true; b.receiveShadow = true; sc.add(b); }
    const cern = new THREE.Group(); cern.position.set(s * (Wd / 2 - 0.07), 0, z + 0.4); cern.rotation.y = 0; sc.add(cern);
    const anta = await mod('porta_pannelli', { mat: legnoPorta, spessore: 0.003 }); anta.rotation.y = -s * PI / 2; anta.position.set(0, 0, -0.4); cern.add(anta);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), ott); pom.position.set(-s * 0.05, 0.9, -0.72); cern.add(pom);
    for (const ep of [1900, 1943]) { const tx = carta((c, w2, h2) => D.targa(c, w2, h2, NUM[ep][i][j]), 256, 128);
      const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), pbr('#FFFFFF', { map: tx, rough: 0.35, metal: 0.4 })); tg.position.set(-s * 0.04, 1.55, -0.4); tg.rotation.y = -s * PI / 2; cern.add(tg); targhe[ep].push({ m: tg, n: NUM[ep][i][j], s }); }
    porte.push({ cern, z, s, n1900: NUM[1900][i][j], n1943: NUM[1943][i][j], pom });
  }
  const p3327 = porte.find((p) => p.n1943 === '3327');
  const cartello = new THREE.Group(); { const tx = carta((c, w2, h2) => D.nonDisturbare(c, w2, h2), 256, 384); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.33), pbr('#FFFFFF', { map: tx, rough: 0.8, lato: THREE.DoubleSide })); m.position.set(0, -0.165, 0); cartello.add(m); }
  cartello.position.set(-p3327.s * 0.08, 0.92, -0.72); cartello.rotation.y = -p3327.s * PI / 2 + 0.55; p3327.cern.add(cartello);
  // i giornali di due giorni per terra davanti alla 3327 (1943)
  const giornali = new THREE.Group(); { const tx = carta((c, w2, h2) => { c.fillStyle = '#E6DFCC'; c.fillRect(0, 0, w2, h2); c.fillStyle = '#1A1A1A'; c.font = 'bold 34px serif'; c.fillText('THE NEW YORK', 14, 46); c.fillRect(14, 60, w2 - 28, 4); for (let y = 80; y < h2 - 10; y += 14) c.fillRect(14 + ((y / 14) % 3) * 4, y, w2 - 40 - ((y * 7) % 60), 5); }, 256, 360);
    for (const [x, z, a] of [[0.72, -6.05, 0.4], [0.62, -6.3, -0.25]]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.3), pbr('#FFFFFF', { map: tx, rough: 0.9 })); g.position.set(x, 0.012 + (a > 0 ? 0.012 : 0), z); g.rotation.y = a; g.castShadow = true; g.receiveShadow = true; giornali.add(g); } }
  sc.add(giornali);
  // tra le porte: un quadro al centro, due lampade a muro ai lati (col globo acceso, l'alone e la luce sulla carta da parati)
  const globi = [], macchie = [], aloni = [], luci = [];
  const tipi = ['paesaggio', 'mare', 'ritratto', 'fiori'];
  let nq = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const zc = (s < 0 ? 2.1 : 1.5) - i * 3.2, xw = s * (Wd / 2 - 0.0);
    const q = await mod('cornice', { spessore: 0.003 }); q.position.set(xw, 1.45, zc); q.rotation.y = -s * PI / 2; sc.add(q);
    const tela2 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.28), pbr('#FFFFFF', { map: dipinto(tipi[nq % 4], nq + 2), rough: 0.7 })); tela2.position.set(xw - s * 0.012, 1.45, zc); tela2.rotation.y = -s * PI / 2; sc.add(tela2); nq++;
    for (const dz of [-0.62, 0.62]) {
      const a = await mod('applique', { spessore: 0.002 }); a.position.set(xw, 1.62, zc + dz); a.rotation.y = -s * PI / 2; sc.add(a);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), luce('#FFD9A0', 2.2)); gl.position.set(xw - s * 0.15, 1.7, zc + dz); sc.add(gl); globi.push(gl);
      const al = alone('#FFC880', 0.55, 0.5); al.position.copy(gl.position); sc.add(al); aloni.push(al);
      const mc = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB868'), map: alone().material.map, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      mc.position.set(xw - s * 0.005, 1.7, zc + dz); mc.rotation.y = -s * PI / 2; sc.add(mc); macchie.push(mc);
    }
  }
  for (let i = 0; i < 7; i++) { const l = new THREE.PointLight(0xFFC880, 3, 7, 1.6); l.position.set(0, 2.25, 2.0 - i * 3.0); sc.add(l); luci.push(l); }   // al centro del soffitto: niente quadri bruciati
  { const c = await mod('consolle'); c.position.set(Wd / 2 - 0.16, 0, -1.7); c.rotation.y = -PI / 2; sc.add(c);
    const v = await mod('vaso'); v.position.set(Wd / 2 - 0.16, 0.64, -1.7); sc.add(v); const f = await mod('fiori'); f.position.copy(v.position); sc.add(f); }
  sc.add(new THREE.HemisphereLight(0xE0D0B0, 0x1A120C, 0.6));
  const freddo = new THREE.PointLight(0x7A90C0, 1.2, 6, 1.8); freddo.position.set(0, 1.5, -15.2); sc.add(freddo);
  const polv = polvere(500, [-1.1, 0.1, -15], [1.1, 2.5, 5], { colore: '#FFD9A8', dim: 0.012, opacita: 0.45 }); sc.add(polv);
  const scatoloni = []; for (let i = 0; i < 6; i++) { const b = await mod('scatolone', { spessore: 0.004 }); b.scale.setScalar(1.3); sc.add(b); scatoloni.push(b); }
  function update(t, ep, o = {}) {
    const e43 = ep === 1943;
    for (const m of muri) m.material = e43 ? parati1943 : parati1900;
    tappeto.material.map = e43 ? pass1943 : pass1900;
    for (const x of targhe[1900]) x.m.visible = !e43; for (const x of targhe[1943]) x.m.visible = e43;
    cartello.visible = e43; giornali.visible = e43;
    cartello.rotation.z = (o.dondola ?? 0) * Math.sin(t * 2.2); cartello.rotation.y = -p3327.s * PI / 2 + 0.55 + (o.dondola ?? 0) * 0.6 * Math.sin(t * 1.7);
    const fl = o.sfarfalla ? (Math.sin(t * 37) * Math.sin(t * 13) > 0.35 ? 0.25 : 1) : 1;
    const col = e43 ? '#FFE6C0' : '#FFC878', k = e43 ? 0.75 : 1.0;
    luci.forEach((l, i) => { l.intensity = 5.5 * k * (i === 1 ? fl : 1); l.color.set(col); });
    globi.forEach((g, i) => g.material.color.set(col).multiplyScalar(2.4 * k * (i === 3 || i === 2 ? fl : 1)));
    aloni.forEach((a, i) => { a.material.color.set(col); a.material.opacity = 0.5 * k * (i === 3 || i === 2 ? fl : 1); });
    macchie.forEach((m, i) => { m.material.color.set(col); m.material.opacity = 0.16 * k * (i === 3 || i === 2 ? fl : 1); });
    for (const p of porte) p.cern.rotation.y = 0;
    for (const b of scatoloni) b.visible = false;
    polv.aggiorna(t);
  }
  return { scene: sc, update, porte, p3327, cartello, scatoloni, Wd };
}

async function setCitta() {                                            // la città di notte che si accende (la corrente alternata)
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x070A16, 25, 90);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#03040A'], [0.5, '#0A1028'], [0.7, '#1A1A34'], [1, '#05060A']], { stelle: 400, seme: 4 })), 120, 90));
  const terra = piano(200, 200, pbr('#FFFFFF', { tex: T.ciottoli('#3A3C42'), scala: 0.5, mondo: true, bump: 0.8, rough: 0.35 })); sc.add(terra);
  const palazzi = [], TFIN = Array.from({ length: 8 }, (_, k) => tela(256, 512, (c, w2, hh) => D.finestre(c, w2, hh, 4, 10, k * 31)));
  for (let i = 0; i < 110; i++) {
    const gx = (i % 11) - 5, gz = Math.floor(i / 11); if (gx === 0 && gz < 2) continue;
    const h2 = 1.5 + 4.5 * rg(i + 3) * (0.5 + gz / 14), x = gx * 3.2 + (rg(i) - 0.5) * 0.6, z = -6 - gz * 3.4 + (rg(i + 1) - 0.5) * 0.6;
    const tx = TFIN[i % TFIN.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, h2, 2.2), new THREE.MeshStandardMaterial({ color: [0x3A2E2A, 0x2E2C30, 0x3A3430][i % 3], roughness: 0.85, emissive: 0xFFFFFF, emissiveMap: tx, emissiveIntensity: 0 })); m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, h2 / 2, z); sc.add(m); palazzi.push({ m, d: Math.hypot(x, z + 2) });
  }
  const centrale = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), MT.mattoni('#6A3A2E', 0.9, false)); b.position.y = 1.2; centrale.add(b); centrale.add(orlo(b, 0.012));
    for (const x of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 3.6, 16), MT.mattoni('#5A3028', 1.6, false)); c.position.set(x, 3.6, -0.6); centrale.add(c); }
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), luce('#FFC870', 1.2)); f.position.set(-1.5 + k, 1.2, 1.51); centrale.add(f); } }
  centrale.position.set(0, 0, -1.5); sc.add(centrale);
  const scintilla = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), luce('#A8D4FF', 3)); scintilla.position.set(0, 2.8, -1.5); sc.add(scintilla);
  const collina = new THREE.Mesh(new THREE.SphereGeometry(6, 48, 24, 0, PI * 2, 0, PI / 2), pbr('#FFFFFF', { tex: T.erba('#2A3428'), scala: 0.6, mondo: true, bump: 0.6 })); collina.scale.set(1, 0.35, 1); collina.position.set(-7, 0, 9); sc.add(collina);
  // i lampioni ad arco lungo le strade (si accendono con l'onda) e i pali del telegrafo coi fili
  const archetti = [];
  for (let i = 0; i < 16; i++) { const x = ((i % 4) - 1.5) * 6.4 + 1.6, z = -4.5 - Math.floor(i / 4) * 6.8; const l = await m3('lampione', { spessore: 0.01 }); l.position.set(x, 0, z); l.scale.setScalar(1.4); sc.add(l);
    const gl = alone('#CFE4FF', 1.6, 0); gl.position.set(x, 1.55 * 1.4, z); sc.add(gl); archetti.push({ gl, d: Math.hypot(x, z + 2) }); }
  { const pts = []; for (let i = 0; i < 9; i++) { const x = -12 + i * 3.2, z = -3.2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 8), MT.legno('#3A2A1E', 2)); p.position.set(x, 2.1, z); sc.add(p);
      const tr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.06), MT.legno('#3A2A1E', 2)); tr.position.set(x, 3.9, z); sc.add(tr); pts.push(x); }
    for (const dx of [-0.5, -0.17, 0.17, 0.5]) { const curva = []; for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < 8; j++) { const x = pts[k] + (pts[k + 1] - pts[k]) * j / 8; curva.push(V(x + dx * 0, 3.92 - 0.25 * Math.sin(PI * j / 8), -3.2 + dx)); }
      const f = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva), 200, 0.008, 4), new THREE.MeshBasicMaterial({ color: 0x0A0A0C })); sc.add(f); } }
  const fumoC = particelle(40, '#6A6460', 0.45); fumoC.material = pbr('#4A4644', { trasp: 0.6, rough: 1 }); sc.add(fumoC);
  sc.add(new THREE.HemisphereLight(0x3A4A80, 0x08080C, 0.6));
  const luna = new THREE.DirectionalLight(0x8FA6E0, 0.6); luna.position.set(-10, 16, 10); sc.add(luna);
  function update(t) {
    const t0 = e.corrente - 0.3, v = 9;                                  // l'onda di luce parte dalla centrale
    for (const p of palazzi) p.m.material.emissiveIntensity = 1.3 * sm(t0 + p.d / v, t0 + p.d / v + 0.35, t);
    scintilla.visible = t > t0 - 0.2; scintilla.scale.setScalar(1 + 0.3 * Math.sin(t * 30));
    for (const a of archetti) a.gl.material.opacity = 0.75 * sm(t0 + a.d / v, t0 + a.d / v + 0.35, t);
    fumoC.aggiorna((i) => { const k = ((t * 0.15 + rg(i)) % 1); return [V((i % 2 ? -1 : 1) + k * 1.5, 5.4 + k * 5, -2.1 + (rg(i + 3) - 0.5) * 0.6), 0.5 + k * 1.6]; });
  }
  return { scene: sc, update };
}

async function setUfficio() {                                          // l'ufficio di Westinghouse (Pittsburgh): boiserie, libreria, la finestra sulle acciaierie
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x070605); sc.fog = new THREE.FogExp2(0x201810, 0.025);
  const UW = 6.5, UD = 5, UH = 2.8, ZB = -2.5;
  const pav = new THREE.Mesh(new THREE.BoxGeometry(UW, 0.1, UD), MT.assi('#3E2A1E', 0.6)); pav.position.y = -0.05; pav.receiveShadow = true; sc.add(pav);
  const pannelli = pbr('#5A3A26', { tex: T.legno('#5A3A26', { assi: 4 }), scala: [0.6, 0.6, 0.6], mondo: true, bump: 0.5 });
  for (const [w2, d2, x, z] of [[UW, 0.12, 0, ZB], [0.12, UD, -UW / 2, 0], [0.12, UD, UW / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, UH, d2), pannelli); m.position.set(x, UH / 2, z); m.receiveShadow = true; sc.add(m); }
  const sof = new THREE.Mesh(new THREE.BoxGeometry(UW, 0.1, UD), MT.intonaco('#D8CCB4', 0.7)); sof.position.y = UH + 0.05; sc.add(sof);
  for (let x = -2.4; x <= 2.4; x += 1.2) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, UD), MT.legno('#3A2416', 1)); tr.position.set(x, UH - 0.06, 0); sc.add(tr); }
  { const tr = new THREE.Mesh(new THREE.BoxGeometry(UW + 0.4, 0.5, 0.2), new THREE.MeshBasicMaterial({ color: 0x050403 })); tr.position.set(0, UH + 0.15, UD / 2 + 0.1); sc.add(tr); }
  // la finestra sulle acciaierie col fumo, le tende, il raggio
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), new THREE.MeshBasicMaterial({ map: vistaFabbriche(2), fog: false })); fin.position.set(-1.6, 1.55, ZB + 0.07); sc.add(fin);
  for (const [w2, h2, x, y] of [[1.74, 0.08, -1.6, 2.32], [1.74, 0.1, -1.6, 0.78], [0.08, 1.6, -2.45, 1.55], [0.08, 1.6, -0.75, 1.55], [0.05, 1.5, -1.6, 1.55], [1.6, 0.04, -1.6, 1.75]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.08), MT.legno('#2E1E14', 1.2)); b.position.set(x, y, ZB + 0.1); sc.add(b); }
  for (const x of [-2.6, -0.6]) { const tn = await mod('tenda', { mat: MT.velluto('#4A2A1E') }); tn.position.set(x, 0.55, ZB + 0.16); tn.scale.set(0.8, 1.25, 1); sc.add(tn); }
  sc.add(raggio(V(-1.6, 1.7, ZB + 0.1), V(-0.4, 0, 0.6), 1.3, { colore: '#FFE2B8', opacita: 0.18, fine: 2.0 }));
  // la libreria coi libri, il ritratto, il mappamondo, la poltrona, il tappeto, l'attaccapanni
  { const lb = await mod('libreria'); lb.position.set(1.65, 0, ZB + 0.25); lb.scale.setScalar(0.95); sc.add(lb);
    for (const y of [0.06, 0.44, 0.82, 1.2, 1.58]) for (const x0 of [-0.66, 0.04]) { const l = await mod('libri', { spessore: 0.002 }); l.position.set(1.65 + x0 * 0.95, y * 0.95 + 0.04, ZB + 0.27); l.scale.setScalar(1.5); sc.add(l); } }
  { const q = await mod('cornice', { spessore: 0.003 }); q.position.set(-2.95, 1.6, -0.6); q.rotation.y = PI / 2; q.scale.setScalar(1.6); sc.add(q);
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.45), pbr('#FFFFFF', { map: dipinto('ritratto', 4), rough: 0.7 })); tl.position.set(-2.93, 1.6, -0.6); tl.rotation.y = PI / 2; sc.add(tl); }
  { const g = await mod('globo'); g.position.set(-2.2, 0, 0.6); sc.add(g); const sf = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), pbr('#FFFFFF', { map: dipinto('paesaggio', 21), rough: 0.5 })); sf.position.set(-2.2, 0.55, 0.6); sf.rotation.z = 0.4; sc.add(sf); }
  { const p2 = await mod('poltrona'); p2.position.set(2.2, 0, 0.9); p2.rotation.y = -2.3; p2.scale.setScalar(0.8); sc.add(p2); }
  { const a = await mod('attaccapanni'); a.position.set(2.75, 0, -0.6); sc.add(a); }
  { const tp = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), pbr('#FFFFFF', { map: tappetoOrientale('#5A1E22', 7), rough: 0.95 })); tp.rotation.x = -PI / 2; tp.position.set(0, 0.005, -0.4); tp.receiveShadow = true; sc.add(tp); }
  // la scrivania con la lampada verde accesa e le carte; la sedia
  const scr = await mod('scrivania'); scr.scale.set(1.5, 1.4, 1.4); scr.position.set(0, 0, -0.7); sc.add(scr);
  const sedia = await mod('sedia'); sedia.position.set(0, 0, -1.35); sc.add(sedia);
  const lampada = await mod('lampada_banchiere'); lampada.position.set(0.5, 0.62, -0.85); lampada.scale.setScalar(1.2); sc.add(lampada);
  { const c = await mod('carte', { spessore: 0.002 }); c.position.set(-0.35, 0.62, -0.8); sc.add(c); }
  const lampLuce = new THREE.PointLight(0xFFD28A, 2.2, 4, 1.6); lampLuce.position.set(0.5, 0.78, -0.75); sc.add(lampLuce);
  { const al = alone('#FFD28A', 0.35, 0.45); al.position.set(0.5, 0.86, -0.83); sc.add(al); }
  // il contratto: due metà (sinistra e destra della stessa tela) che si separano
  const tx = carta((c, w2, h2) => D.contratto(c, w2, h2), 512, 680), meta = [];
  for (const k of [0, 1]) { const t2 = tx.clone(); t2.needsUpdate = true; t2.repeat.set(0.5, 1); t2.offset.set(k * 0.5, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.4), pbr('#FFFFFF', { map: t2, rough: 0.9, lato: THREE.DoubleSide })); sc.add(m); meta.push(m); }
  sc.add(new THREE.HemisphereLight(0xFFE8C8, 0x2A1C12, 0.55));
  const sole = new THREE.DirectionalLight(0xFFE4C0, 2.6); sole.position.set(-3.4, 4, -6); sole.target.position.set(0, 0, 0.5); sc.add(sole.target);
  sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); sole.shadow.bias = -0.0004; sole.shadow.normalBias = 0.02; Object.assign(sole.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); sc.add(sole);
  const fill = new THREE.PointLight(0xFFD8A8, 1.6, 9, 1.5); fill.position.set(1.5, 2.2, 2.0); sc.add(fill);
  const polv = polvere(300, [-2.6, 0.2, -2.3], [1.0, 2.4, 1.0], { colore: '#FFE6C0', dim: 0.012, opacita: 0.5 }); sc.add(polv);
  return { scene: sc, update(t) { polv.aggiorna(t); }, meta };
}
async function setTorre() {                                            // Wardenclyffe, Long Island: la torre (1901) e la dinamite (1917)
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xB8C4CC, 40, 160);
  const c1901 = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#5D86B8'], [0.6, '#BFD3E2'], [0.68, '#E6E2D4'], [1, '#5A6A4A']], { nuvole: 50, colNuv: 'rgba(255,255,255,0.35)', seme: 6 })), 130, 100);
  const c1917 = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#3E434C'], [0.6, '#8A8E92'], [0.68, '#A6A6A0'], [1, '#3A3E36']], { nuvole: 70, colNuv: 'rgba(60,62,70,0.35)', seme: 7 })), 130, 100);
  sc.add(c1901, c1917);
  const prato = piano(300, 300, pbr('#FFFFFF', { tex: T.erba('#5B7442'), scala: 0.18, mondo: true, bump: 0.7 })); sc.add(prato);
  { const sen = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 40), pbr('#FFFFFF', { tex: T.terra('#8A7458'), scala: 0.5, mondo: true, bump: 0.7 })); sen.rotation.x = -PI / 2; sen.rotation.z = 0.55; sen.position.set(9, 0.02, -6); sen.receiveShadow = true; sc.add(sen); }
  for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), MT.legno('#6A5038', 4)); p.position.set(-20 + i * 2.4, 0.35, 22); sc.add(p); }
  { const s2 = new THREE.Mesh(new THREE.BoxGeometry(62, 0.06, 0.05), MT.legno('#6A5038', 1)); s2.position.set(10, 0.55, 22); sc.add(s2); }
  const torre = new THREE.Group(); torre.add(await m3('torre', { spessore: 0.03 }), await m3('torre_cupola', { spessore: 0.03 })); sc.add(torre);
  const perno = new THREE.Group(); perno.position.set(-2.8, 0, 0); sc.add(perno); perno.add(torre); torre.position.set(2.8, 0, 0);
  const lab = new THREE.Group(); { const tx = tela(512, 512, (c, w2, h2) => D.mattoni(c, w2, h2, '#8A4A36')); tx.repeat.set(3, 1.5);
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 8), MT.mattoni('#8A4A36', 0.5, false)); b.position.y = 2.5; b.castShadow = true; b.receiveShadow = true; lab.add(b); lab.add(orlo(b, 0.03));
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.4, 8.6), pbr('#FFFFFF', { tex: T.tegole('#4A4A52'), scala: 1, bump: 0.6 })); t2.position.y = 5.2; lab.add(t2);
    const cam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 9, 24), MT.mattoni('#7A4232', 0.9, false)); cam2.position.set(3, 7, 1); cam2.castShadow = true; lab.add(cam2);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), pbr('#2A3240', { rough: 0.08, metal: 0.3 })); f.position.set(-4.4 + i * 2.2, 2.8, 4.01); lab.add(f);
      const ar = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20, 0, PI), f.material); ar.position.set(-4.4 + i * 2.2, 3.6, 4.01); lab.add(ar);
      for (const [w2, h2, dx, dy] of [[1.34, 0.08, 0, 2.0], [0.08, 1.7, -0.63, 2.8], [0.08, 1.7, 0.63, 2.8], [0.04, 2.2, 0, 3.0]]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.1), pbr('#E8E2D4', { rough: 0.6 })); fr.position.set(-4.4 + i * 2.2 + dx, dy, 4.04); lab.add(fr); } }
    const porta2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.1), MT.legno('#3A2418', 1)); porta2.position.set(4.6, 1.2, 4.03); lab.add(porta2); }
  lab.position.set(16, 0, -14); lab.rotation.y = -0.35; sc.add(lab);
  for (const [x, z, k] of [[-18, -10, 2.2], [-24, 6, 2.4], [28, 10, 2.2], [-30, -28, 2.6], [34, -20, 2.3], [-12, -24, 2.0], [22, -32, 2.5], [-36, -6, 2.8], [40, 4, 2.6], [-8, 16, 2.0], [18, 18, 2.2]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(k); a.rotation.y = x; sc.add(a); }
  const archi = []; for (let i = 0; i < 6; i++) { const a = new THREE.Group(); sc.add(a); archi.push(a); }
  const esplosione = particelle(70, '#FFB050', 0.5), fumo = particelle(80, '#8A8580', 0.8); fumo.material = new THREE.MeshToonMaterial({ color: 0x77736E, transparent: true, opacity: 0.85 }); sc.add(esplosione, fumo);
  const detonatore = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.3), toon('#7A3A22')); b.position.y = 0.15; detonatore.add(b); detonatore.add(orlo(b, 0.006));
    const asta = new THREE.Group(); asta.position.y = 0.3; detonatore.add(asta); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), toon('#2A2A2E')); s.position.y = 0.15; asta.add(s);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), toon('#2A2A2E')); m.position.y = 0.3; asta.add(m); detonatore.userData.asta = asta; }
  detonatore.position.set(9.0, 0, 13.0); sc.add(detonatore);
  const filo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(9, 0.05, 13), V(5, 0.05, 8), V(1, 0.05, 2), V(0, 0.05, 0)]), 40, 0.015, 4), toon('#1A1A1A')); sc.add(filo);
  const hemi = new THREE.HemisphereLight(0xDCE8F4, 0x4A5A38, 1.0); sc.add(hemi);
  const sole = new THREE.DirectionalLight(0xFFF4E0, 2.6); sole.position.set(20, 30, 18); sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); sole.shadow.bias = -0.0008; sole.shadow.normalBias = 0.08; Object.assign(sole.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 100 }); sc.add(sole);
  const fronte = new THREE.DirectionalLight(0xFFF0E0, 0.9); fronte.position.set(10, 8, 40); sc.add(fronte);
  const botto = new THREE.PointLight(0xFFA040, 0, 60, 1.2); botto.position.set(0, 2, 0); sc.add(botto);
  function update(t, anno) {
    const v = anno === 1917; c1901.visible = !v; c1917.visible = v; prato.material.color.set(v ? '#B8B496' : '#FFFFFF');
    hemi.intensity = v ? 0.75 : 1.0; sole.intensity = v ? 0.9 : 2.0; sc.fog.color.set(v ? 0x8A8E92 : 0xB8C4CC);
    // 1901: le scariche dalla cupola verso il cielo («senza fili in tutto il mondo»)
    const sogno = !v && t > e.fili - 0.4 && t < e.a1917 - 0.3;
    archi.forEach((a, i) => { a.clear(); if (!sogno) return; const fase = Math.floor(t * 12 + i * 3); if (rg(fase + i) < 0.35) return;
      const ang = rg(fase * 3 + i) * PI * 2; a.add(fulmine(V(0, 18.2, 0), V(Math.cos(ang) * 14, 22 + rg(fase + 9) * 8, Math.sin(ang) * 14), fase * 7 + i, false, 0.08)); });
    // 1917: la dinamite
    const td = e.dinamite + 0.1, k = clamp((t - td) / 2.5);
    detonatore.visible = v; filo.visible = v; detonatore.userData.asta.position.y = 0.3 - 0.18 * sm(td - 0.35, td - 0.05, t);
    botto.intensity = v && t > td ? 40 * Math.exp(-(t - td) * 3) : 0;
    esplosione.visible = v && t > td && t < td + 1.6;
    if (esplosione.visible) esplosione.aggiorna((i) => { const a = rg(i) * PI * 2, b = rg(i + 3) * PI / 2, r = (t - td) * (6 + 6 * rg(i + 5)); return [V(Math.cos(a) * Math.cos(b) * r, 0.5 + Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r), (1 - (t - td) / 1.6) * (1 + rg(i + 8))]; });
    fumo.visible = v && t > td;
    if (fumo.visible) fumo.aggiorna((i) => { const a = rg(i) * PI * 2, r = 1 + k * (4 + 5 * rg(i + 2)); return [V(Math.cos(a) * r, 0.5 + k * (2 + 10 * rg(i + 4)), Math.sin(a) * r), (0.6 + 2.2 * k) * (0.6 + rg(i + 6))]; });
    perno.rotation.z = v ? (PI / 2 - 0.05) * E.inQuad(clamp((t - td - 0.15) / 0.9)) : 0;   // cade tutta prima dello stacco
  }
  return { scene: sc, update };
}

async function setParco() {                                            // Bryant Park: i piccioni
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xB8BCC0, 20, 70);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => { cielo(c, w2, h2, [[0, '#8A929C'], [0.6, '#C8CCCE'], [0.7, '#B8B8B0'], [1, '#4A4E44']], { nuvole: 40, colNuv: 'rgba(255,255,255,0.18)', seme: 8 });
    c.fillStyle = 'rgba(90,92,98,0.75)'; for (let i = 0; i < 40; i++) { const x = rg(i + 50) * w2, hh = 120 + 260 * rg(i + 51), ww = 40 + 70 * rg(i + 52); c.fillRect(x, h2 * 0.69 - hh, ww, hh); } }), 90, 70));
  const prato = piano(120, 120, pbr('#FFFFFF', { tex: T.erba('#58704A'), scala: 0.3, mondo: true, bump: 0.7 })); sc.add(prato);
  const ghiaia = pbr('#FFFFFF', { tex: T.terra('#B8AA90'), scala: 0.5, mondo: true, bump: 0.6 });
  const viale = new THREE.Mesh(new THREE.PlaneGeometry(4, 60), ghiaia); viale.rotation.x = -PI / 2; viale.position.set(0, 0.01, -10); sc.add(viale);
  const piazza = new THREE.Mesh(new THREE.CircleGeometry(5, 64), ghiaia); piazza.receiveShadow = true; viale.receiveShadow = true; piazza.rotation.x = -PI / 2; piazza.position.set(0, 0.012, 0); sc.add(piazza);
  for (const [x, z, r] of [[0, -1.6, 0], [-3.2, -0.4, 0.5], [3.2, -0.4, -0.5]]) { const p = await m3('panchina', { spessore: 0.005 }); p.position.set(x, 0, z); p.rotation.y = r; p.scale.setScalar(1.2); sc.add(p); }
  for (const [x, z, s] of [[-6, -5, 1.5], [6, -5, 1.6], [-7, 3, 1.4], [7.5, 2, 1.5], [-4, -12, 1.7], [5, -14, 1.8]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(s); sc.add(a); }
  for (const [x, z] of [[-2.2, -3], [2.2, -3], [-4.6, -8], [4.6, -8], [-5.2, 1.6], [5.2, 1.6]]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0, z); sc.add(l); }
  for (const [x, z, s2] of [[-9, -9, 1.6], [9, -10, 1.7], [-10, 6, 1.5], [10.5, 5, 1.6], [-13, -2, 1.9], [13, -3, 1.8]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(s2); a.rotation.y = z; sc.add(a); }
  const siepe = pbr('#FFFFFF', { tex: T.erba('#3E5A32'), scala: 1.2, mondo: true, bump: 1.0 });
  for (const [x, z, w2, d2] of [[-3.6, -2.6, 2.2, 0.5], [3.6, -2.6, 2.2, 0.5], [-6, 0.6, 0.5, 4], [6, 0.6, 0.5, 4]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(w2, 0.55, d2), siepe); h.position.set(x, 0.27, z); h.castShadow = true; h.receiveShadow = true; sc.add(h); }
  { const pietraC = MT.pietra('#9A968E', 0.4, false);                                  // i palazzi di pietra al di là degli alberi (la biblioteca e la 42esima strada)
    for (let i = 0; i < 7; i++) { const hh = 8 + 10 * rg(i + 70), x = -21 + i * 7; const b = new THREE.Mesh(new THREE.BoxGeometry(6.5, hh, 5), pietraC); b.position.set(x, hh / 2, -26); b.receiveShadow = true; sc.add(b);
      const tx = tela(256, 512, (c, w2, h2) => D.finestre(c, w2, h2, 4, 10, i * 17)); const f = new THREE.Mesh(new THREE.PlaneGeometry(5.8, hh - 1), new THREE.MeshStandardMaterial({ color: 0x8A8C90, map: tx, roughness: 0.4 })); f.position.set(x, hh / 2, -23.48); sc.add(f); } }
  const geoP = await m3('piccione', { spessore: 0.003 }), geoV = await m3('piccione_volo', { spessore: 0.003 });
  const piccioni = [];
  for (let i = 0; i < 22; i++) { const p = geoP.clone(); const a = rg(i) * PI * 2, r = 0.7 + 2.4 * rg(i + 2); p.position.set(Math.cos(a) * r, 0, -0.6 + Math.sin(a) * r * 0.8); p.rotation.y = rg(i + 4) * PI * 2; p.scale.setScalar(1.15); tinta(p, ['#8C909A', '#7A7E88', '#9A9EA6', '#6E727C'][i % 4]); sc.add(p); piccioni.push(p); }
  const bianca = tinta(geoP.clone(), '#F4F4F0'), biancaVolo = tinta(geoV.clone(), '#F4F4F0'); bianca.scale.setScalar(1.25); biancaVolo.scale.setScalar(1.25); sc.add(bianca, biancaVolo);
  const semi = particelle(30, '#E8D8A8', 0.008); sc.add(semi);
  sc.add(new THREE.HemisphereLight(0xE8ECF0, 0x5A6A48, 0.9));
  sc.add(raggio(V(-9, 12, -14), V(-2, 0, -2), 4, { colore: '#FFF4E0', opacita: 0.08, fine: 6 }));
  const sole = new THREE.DirectionalLight(0xFFF2DC, 2.4); sole.position.set(-8, 14, 10); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); sc.add(sole);
  function update(t) {
    piccioni.forEach((p, i) => { const b = Math.max(0, Math.sin(t * (3 + rg(i) * 2) + i)); p.rotation.x = 0.5 * b * b; p.position.y = 0; });
  }
  return { scene: sc, update, bianca, biancaVolo, semi, piccioni };
}

async function setCamera() {                                           // la stanza d'albergo di Tesla (1922 di giorno e di notte, 1943 la mattina)
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050506);
  const W2 = 6, D2 = 4.8, H2 = 2.7, ZB = -2.4;
  const parati = pbr('#FFFFFF', { tex: T.parati('#8A9478', '#A3AC8C', 'fiori'), scala: 0.6, mondo: true, bump: 0.2 });
  const pav = new THREE.Mesh(new THREE.BoxGeometry(W2, 0.1, D2), MT.assi('#5A3E28', 0.7)); pav.position.set(0, -0.05, 0); pav.receiveShadow = true; sc.add(pav);
  const so = new THREE.Mesh(new THREE.BoxGeometry(W2, 0.1, D2), MT.intonaco('#E6DED0', 0.7)); so.position.set(0, H2 + 0.05, 0); sc.add(so);
  { const tr = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.4, 0.5, 0.2), new THREE.MeshBasicMaterial({ color: 0x050506 })); tr.position.set(0, H2 + 0.15, D2 / 2 + 0.1); sc.add(tr); }   // la trave scura davanti (la camera alta non vede il bordo del soffitto)
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, H2, D2), parati); m.position.set(s * W2 / 2, H2 / 2, 0); m.receiveShadow = true; sc.add(m); }
  // il muro di fondo a pezzi: il buco della finestra (x -0,15…1,05; y 0,8…2,12) e quello della porta (x 1,57…2,42; y 0…1,88)
  for (const [x0, x1, y0, y1] of [[-3, -0.15, 0, H2], [1.05, 1.57, 0, H2], [-0.15, 1.05, 0, 0.8], [-0.15, 1.05, 2.12, H2], [1.57, 2.42, 1.88, H2], [2.42, 3, 0, H2]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.12), parati); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZB); m.receiveShadow = true; m.castShadow = true; sc.add(m); }
  // la boiserie bassa, la cornice in alto, i battiscopa
  for (const [w2, d2, x, z, ry] of [[W2, 0.04, 0, ZB + 0.08, 0], [D2, 0.04, -W2 / 2 + 0.08, 0, PI / 2], [D2, 0.04, W2 / 2 - 0.08, 0, PI / 2]]) {
    for (const [y, h, dd, mt] of [[0.42, 0.84, d2, MT.legno('#E4DCCB', 1.4)], [0.86, 0.05, 0.06, MT.legno('#CFC6B2', 1.4)], [H2 - 0.07, 0.14, 0.1, MT.intonaco('#F0E8DA', 0.8)], [0.05, 0.1, 0.05, MT.legno('#3A2416', 1.2)]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h, dd), mt); b.position.set(x, y, z); b.rotation.y = ry; b.receiveShadow = true; sc.add(b); } }
  // fuori: la veduta di New York (giorno, notte, la mattina grigia del 1943 con l'Empire State)
  const viste = { giorno: vistaNY('giorno', false, 5), notte: vistaNY('notte', false, 5), '1943': vistaNY('grigio', true, 8) };
  const fuori = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: viste.giorno, fog: false })); fuori.position.set(0.45, 1.6, -4.6); sc.add(fuori);
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.32), pbr('#DCE8F0', { rough: 0.05, env: 1.0, trasp: 0.12 })); vetro.position.set(0.45, 1.46, ZB - 0.02); sc.add(vetro);
  for (const [w2, h2, x, y] of [[1.36, 0.08, 0.45, 2.12], [1.36, 0.1, 0.45, 0.8], [0.08, 1.4, -0.15, 1.46], [0.08, 1.4, 1.05, 1.46], [0.04, 1.32, 0.45, 1.46], [1.2, 0.04, 0.45, 1.62]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.1), MT.legno('#ECE6DA', 1.6)); b.position.set(x, y, ZB); b.castShadow = true; sc.add(b); }
  const davanzale = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.3), MT.marmo('#E8E2D6', '#B0A898', 1.2, false)); davanzale.position.set(0.45, 0.8, ZB + 0.18); davanzale.castShadow = true; davanzale.receiveShadow = true; sc.add(davanzale);
  for (const x of [-0.55, 1.45]) { const tn = await mod('tenda'); tn.position.set(x, 0.42, ZB + 0.14); tn.scale.set(0.95, 1.2, 1); sc.add(tn); }
  { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.4, 10), MT.ottone()); bar.rotation.z = PI / 2; bar.position.set(0.45, 2.5, ZB + 0.14); sc.add(bar); }
  { const r = await mod('termosifone'); r.position.set(0.45, 0, ZB + 0.18); r.scale.setScalar(0.85); sc.add(r); }
  { const c = await mod('cesto'); c.position.set(1.0, 0.825, ZB + 0.18); sc.add(c); }
  // il letto (testiera di legno, materasso e coperta), il comodino con la lampada, l'armadio, l'attaccapanni, il quadro, il tappeto
  const letto = new THREE.Group(); { const f = await mod('letto2'); f.scale.set(1.0, 0.85, 0.85); letto.add(f); const m = await mod('materasso'); m.scale.set(1.0, 0.85, 0.85); letto.add(m); }
  letto.position.set(-1.5, 0, -1.25); sc.add(letto);
  const lettoVuoto = letto;                                            // (il v1 ne aveva due: ora è lo stesso letto)
  { const c = await mod('comodino'); c.position.set(-2.4, 0, -1.85); c.scale.setScalar(0.72); sc.add(c); }
  const abat = await mod('abat_jour'); abat.position.set(-2.4, 0.44, -1.85); sc.add(abat);
  const lampadina = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), luce('#FFD9A0', 1.0)); lampadina.position.set(-2.4, 0.73, -1.85); sc.add(lampadina);
  { const a = await mod('armadio'); a.position.set(-2.68, 0, 0.6); a.rotation.y = PI / 2; a.scale.setScalar(0.85); sc.add(a); }
  { const a = await mod('attaccapanni'); a.position.set(2.55, 0, -1.6); sc.add(a); }
  { const q = await mod('cornice', { spessore: 0.003 }); q.position.set(-1.5, 1.55, ZB + 0.06); q.scale.setScalar(1.3); sc.add(q);
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.36), pbr('#FFFFFF', { map: dipinto('mare', 7), rough: 0.7 })); tl.position.set(-1.5, 1.55, ZB + 0.08); sc.add(tl); }
  { const tp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), pbr('#FFFFFF', { map: tappetoOrientale('#6E2028', 3), rough: 0.95 })); tp.rotation.x = -PI / 2; tp.position.set(-0.3, 0.005, -0.9); tp.receiveShadow = true; sc.add(tp); }
  // la scrivania sotto la finestra coi fogli, i libri e la lampada a olio; la sedia
  const tavolino = await mod('scrittoio'); tavolino.scale.setScalar(0.69); tavolino.position.set(0.45, 0, -1.85); sc.add(tavolino);
  { const c = await mod('carte', { spessore: 0.002 }); c.position.set(0.25, 0.438, -1.8); c.scale.setScalar(0.8); sc.add(c);
    const l = await mod('libri', { spessore: 0.002 }); l.position.set(0.68, 0.438, -1.95); l.scale.setScalar(0.6); l.rotation.y = 0.2; sc.add(l); }
  const sedia = await mod('sedia', { spessore: 0.004 }); sedia.position.set(-0.55, 0, -1.6); sedia.rotation.y = 1.85; sc.add(sedia);
  const lamp = await mod('lampada', { spessore: 0.003 }); lamp.position.set(0.95, 0.438, -1.95); lamp.scale.setScalar(0.8); sc.add(lamp);
  // la porta del muro di fondo (si apre verso dentro): il corridoio illuminato dietro
  { const c2 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), MT.legno('#3A2416')); c2.position.set(1.995, 1.0, -3.2); sc.add(c2);
    for (const [w2, h2, x, y] of [[0.07, 1.94, 1.535, 0.97], [0.07, 1.94, 2.455, 0.97], [0.99, 0.08, 1.995, 1.9]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.18), MT.legno('#2E1C12', 1.2)); b.position.set(x, y, ZB + 0.03); sc.add(b); } }
  const corrLuce = new THREE.PointLight(0xFFD8A0, 0, 4, 1.5); corrLuce.position.set(2.0, 1.7, -3.0); sc.add(corrLuce);
  const cern = new THREE.Group(); cern.position.set(2.42, 0, -2.36); sc.add(cern);
  { const anta = await mod('porta_pannelli', { mat: MT.legno('#4A2C1C', 1.3), spessore: 0.003 }); anta.scale.set(1.06, 1.04, 1); anta.position.set(-0.425, 0, 0); cern.add(anta); }
  // la colomba bianca e i suoi occhi che si accendono
  const bianca = await mod('piccione', { mat: pbr('#F4F4F0', { tex: T.lana('#F4F4F0'), scala: 30, bump: 0.15 }), spessore: 0.003 }); bianca.scale.setScalar(1.2); sc.add(bianca);
  const occhi = []; for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), luce('#FFFFFF', 6)); bianca.add(o); o.position.set(s * 0.02, 0.105, 0.065); occhi.push(o); }
  const lampoBianco = new THREE.PointLight(0xFFFFFF, 0, 12, 1.2); sc.add(lampoBianco);
  // le luci: il cielo (riempimento), il sole o la luna dalla finestra con le ombre del telaio, il raggio con la polvere, la lampada da comodino
  const hemi = new THREE.HemisphereLight(0xE8ECF0, 0x3A3024, 0.5); sc.add(hemi);
  const sole = new THREE.DirectionalLight(0xFFF0D8, 3.2); sole.position.set(-0.9, 4.2, -7.5); sole.target.position.set(-0.2, 0, 0.4); sc.add(sole.target);
  sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); sole.shadow.bias = -0.0004; sole.shadow.normalBias = 0.02; Object.assign(sole.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sc.add(sole);
  const fascio = raggio(V(0.45, 1.5, ZB), V(-0.35, 0.0, 0.3), 1.2, { colore: '#FFE6B8', opacita: 0.2, fine: 1.8 }); sc.add(fascio);
  const polv = polvere(350, [-0.9, 0.1, -2.3], [1.4, 2.1, 0.6], { colore: '#FFE8C0', dim: 0.011, opacita: 0.55 }); sc.add(polv);
  const lampL = new THREE.PointLight(0xFFB868, 0, 5, 1.6); lampL.position.set(-2.3, 0.85, -1.6); sc.add(lampL);
  const aloneL = alone('#FFC070', 0.5, 0.5); aloneL.position.set(-2.4, 0.72, -1.85); sc.add(aloneL);
  function update(t, modo) {
    const notte = modo === 'notte', mattina = modo === '1943';
    fuori.material.map = viste[notte ? 'notte' : mattina ? '1943' : 'giorno'];
    hemi.intensity = notte ? 0.3 : mattina ? 1.5 : 0.7; hemi.color.set(notte ? 0x5A70A0 : mattina ? 0xB8C0CC : 0xE8ECF0);
    sole.intensity = notte ? 1.8 : mattina ? 3.2 : 3.6; sole.color.set(notte ? 0x7A92D0 : mattina ? 0xC0CAD8 : 0xFFE8C8);
    fascio.userData.mat.color.set(notte ? '#7A92D0' : mattina ? '#C8D0DC' : '#FFE6B8'); fascio.userData.mat.opacity = notte ? 0.12 : mattina ? 0.1 : 0.2;
    polv.material.color.set(notte ? '#A8B8E0' : '#FFE8C0'); polv.aggiorna(t);
    lampL.intensity = notte ? 4.5 : 0; lampadina.material.color.set('#FFD9A0').multiplyScalar(notte ? 2.4 : 0.6); aloneL.visible = notte;
    corrLuce.intensity = mattina ? 4 : 0;
    cern.rotation.y = 0; lampoBianco.intensity = 0; occhi.forEach((o) => { o.scale.setScalar(1); });
  }
  return { scene: sc, update, bianca, occhi, lampoBianco, cern, letto, lettoVuoto };
}

async function setCielo() {                                            // il raggio immaginato: gli aerei abbattuti
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x7A8AA8, 40, 180);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#2A3A66'], [0.55, '#7A92B8'], [0.7, '#B8C4D4'], [1, '#2A3040']], { nuvole: 60, colNuv: 'rgba(255,255,255,0.3)', seme: 12 })), 140, 110));
  const terra = piano(400, 400, pbr('#FFFFFF', { tex: T.erba('#3E4A3A'), scala: 0.1, mondo: true, bump: 0.5 })); sc.add(terra);
  const collina = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24, 0, PI * 2, 0, PI / 2), pbr('#FFFFFF', { tex: T.erba('#4A5640'), scala: 0.3, mondo: true, bump: 0.6 })); collina.scale.set(1, 0.3, 1); collina.position.set(0, 0, 0); sc.add(collina);
  const emett = await m3('bobina', { spessore: 0.01 }); emett.scale.setScalar(2.4); emett.position.set(0, 2.8, 0); sc.add(emett);
  const geo = (await mod('biplano2', { spessore: 0 })).children[0].geometry;
  const N = 36, aerei = new THREE.InstancedMesh(geo, pbr('#B8A880', { tex: T.stoffa('#B8A880'), scala: 3, rough: 0.8 }), N); aerei.castShadow = true;
  { const fr = new THREE.DirectionalLight(0xFFF4E8, 1.6); fr.position.set(-4, -2, 30); sc.add(fr); }
  for (let i = 0; i < 14; i++) { const cl = new THREE.Group(); for (let k = 0; k < 6; k++) { const pf = alone('#FFFFFF', 5 + rg(i * 7 + k) * 5, 0.5); pf.material.blending = THREE.NormalBlending; pf.position.set((rg(i * 3 + k) - 0.5) * 7, (rg(i * 5 + k) - 0.5) * 1.6, (rg(i + k * 9) - 0.5) * 4); cl.add(pf); }
    cl.position.set(-40 + rg(i) * 80, 20 + rg(i + 3) * 12, -30 - rg(i + 5) * 40); sc.add(cl); } aerei.frustumCulled = false; sc.add(aerei);
  const raggio = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1, 12, 1, true), luce('#9FE8FF', 3.5)); sc.add(raggio);
  const fumi = particelle(120, '#2A2A2E', 0.6); fumi.material = new THREE.MeshToonMaterial({ color: 0x2A2A30, transparent: true, opacity: 0.8 }); sc.add(fumi);
  const fuochi = particelle(36, '#FF9A40', 0.5); sc.add(fuochi);
  sc.add(new THREE.HemisphereLight(0xC8D8F0, 0x3A4A38, 1.1));
  const sole = new THREE.DirectionalLight(0xFFFFFF, 1.4); sole.position.set(-20, 40, 20); sc.add(sole);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), SC = V(1, 1, 1);
  const pos = (i, t) => { const fila = Math.floor(i / 6), col = i % 6; return V(-38 + (t - e.a78 + 1) * 7 + col * 4.0 - fila * 2, 16 + fila * 2.6 + Math.sin(i) * 0.8, -14 + col * 3.0 - fila * 2.2); };
  const colpito = (i) => e.a78 + 1.0 + (i * 0.37) % 4.2;                   // quando il raggio prende l'aereo i
  function update(t) {
    let bersaglio = null;
    for (let i = 0; i < N; i++) {
      const tc = colpito(i), p = pos(i, Math.min(t, tc)); let rx = 0, rz = 0;
      if (t > tc) { const d = t - tc; p.add(V(d * 6, -d * d * 6, 0)); rz = -d * 2.4; rx = d * 1.2; }
      E3.set(rx, PI / 2, rz); Q.setFromEuler(E3); M4.compose(p, Q, SC.setScalar(2.4)); aerei.setMatrixAt(i, M4);
      if (t > tc - 0.25 && t < tc + 0.05) bersaglio = p;
    }
    aerei.instanceMatrix.needsUpdate = true;
    const top = V(0, 2.8 + 2.0 * 2.4, 0);
    raggio.visible = !!bersaglio && t > e.a78 + 0.9;
    if (raggio.visible) { const d = bersaglio.clone().sub(top); raggio.scale.set(1, d.length(), 1); raggio.position.copy(top).add(d.multiplyScalar(0.5)); raggio.quaternion.setFromUnitVectors(V(0, 1, 0), bersaglio.clone().sub(top).normalize()); }
    fumi.aggiorna((j) => { const i = j % N, tc = colpito(i), d = t - tc - (j / N | 0) * 0.15; if (d < 0) return [V(0, -50, 0), 0]; const p = pos(i, tc); p.add(V(d * 6, -d * d * 6, 0)); return [p.add(V(0, 0.5, 0)), 1.0 + d * 0.6]; });
    fuochi.aggiorna((i) => { const tc = colpito(i), d = t - tc; if (d < 0 || d > 2.5) return [V(0, -50, 0), 0]; const p = pos(i, tc); p.add(V(d * 6, -d * d * 6, 0)); return [p, 1.2 * (1 - d / 2.5) + 0.3]; });
  }
  return { scene: sc, update };
}

async function setEdicola() {                                          // 1934: l'edicola col giornale grande
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xA8A49C, 25, 90);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#7A8494'], [0.62, '#CFCAC0'], [1, '#5A5650']], { nuvole: 30, colNuv: 'rgba(255,255,255,0.2)', seme: 14 })), 90, 70));
  const strada = piano(80, 80, pbr('#FFFFFF', { tex: T.ciottoli('#4A484C'), scala: 0.45, mondo: true, bump: 0.6, rough: 0.6 })); sc.add(strada);
  const marc = new THREE.Mesh(new THREE.BoxGeometry(40, 0.15, 4), MT.pietra('#A8A296', 0.6)); marc.position.set(0, 0.075, -2); marc.receiveShadow = true; sc.add(marc);
  for (let i = 0; i < 9; i++) { const h2 = 6 + 6 * rg(i + 30); const tx = tela(256, 512, (c, w2, hh) => { c.fillStyle = ['#7A5A48', '#8A7A68', '#6A6470', '#7A6A5A'][i % 4]; c.fillRect(0, 0, w2, hh); for (let r = 0; r < 10; r++) for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(30,34,44,0.85)'; c.fillRect(20 + k * 60, 20 + r * 50, 34, 34); } });
    tx.repeat.set(1, h2 / 10); const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, h2, 3), toon('#FFFFFF', tx)); b.position.set(-17 + i * 4.3, h2 / 2, -6); sc.add(b); }
  { const au = await mod('auto30'); au.position.set(-3.6, 0, 0.6); au.rotation.y = -PI / 2; au.scale.setScalar(1.25); sc.add(au); }
  for (let i = 0; i < 6; i++) { const tx = carta((c, w2, h2) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#F0E8D8' : ['#9A2A2A', '#2A5A3A', '#2A3A6A'][i % 3]; c.fillRect(k * w2 / 8, 0, w2 / 8, h2); } }, 256, 64);
    const g2 = new THREE.PlaneGeometry(3.2, 1.0, 1, 4); const tn = new THREE.Mesh(g2, pbr('#FFFFFF', { map: tx, rough: 0.9, lato: THREE.DoubleSide })); tn.position.set(-13 + i * 4.3, 2.2, -4.0); tn.rotation.x = -0.9; tn.castShadow = true; sc.add(tn); }
  const chiosco = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 1.2), pbr('#2E5A3E', { tex: T.mobile('#2E5A3E'), scala: 1.5, bump: 0.3 })); b.position.y = 0.85; chiosco.add(b); chiosco.add(orlo(b, 0.01));
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.6), toon('#1E3A28')); t2.position.y = 1.78; chiosco.add(t2);
    const tx = carta((c, w2, h2) => D.giornale(c, w2, h2), 1024, 1400); const g = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.7), new THREE.MeshBasicMaterial({ map: tx })); g.material.color.setScalar(0.92); g.position.set(0, 1.05, 0.61); chiosco.add(g);
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06 + 0.04 * i, 0.32), MT.carta('#E8E2D2')); p.position.set(-0.6 + i * 0.6, 0.4, 0.78); chiosco.add(p); }
    for (const s2 of [-1, 1]) { const tx = carta((c, w2, h2) => { for (let k = 0; k < 12; k++) { const x = (k % 3) * w2 / 3, y = Math.floor(k / 3) * h2 / 4; c.fillStyle = ['#C83A3A', '#3A6AA8', '#E8C04A', '#4A8A5A', '#E8E2D2', '#8A3A8A'][(k * 5 + (s2 > 0 ? 1 : 0)) % 6]; c.fillRect(x + 3, y + 3, w2 / 3 - 6, h2 / 4 - 6); c.fillStyle = 'rgba(20,20,20,0.7)'; c.fillRect(x + 8, y + 10, w2 / 3 - 16, 8); } }, 256, 400);
      const rv = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.9), pbr('#FFFFFF', { map: tx, rough: 0.6 })); rv.position.set(s2 * 0.98, 1.0, 0.62); rv.rotation.y = s2 * 0.0; chiosco.add(rv); } }
  chiosco.position.set(0, 0.15, -2.2); sc.add(chiosco);
  for (const x of [-5, 5]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0.15, -0.8); l.rotation.y = PI; sc.add(l); }
  sc.add(new THREE.HemisphereLight(0xE8E4DC, 0x3A3630, 0.8));
  const sole = new THREE.DirectionalLight(0xFFEAD0, 2.6); sole.position.set(6, 12, 10); sole.shadow.bias = -0.0004; sole.shadow.normalBias = 0.02; sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sc.add(sole);
  return { scene: sc, update() {} };
}

async function setCorte() {                                            // la Corte Suprema, 1943: marmi, colonne, tendaggi rossi, il banco dei giudici
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x07070A); sc.fog = new THREE.FogExp2(0x2A2620, 0.018);
  const CW = 12, CD = 8, CH = 5.5;
  const sk = scacchiera(); sk.repeat.set(6, 4);
  const pav = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.1, CD), pbr('#FFFFFF', { map: sk, rough: 0.25, env: 0.6 })); pav.position.y = -0.05; pav.receiveShadow = true; sc.add(pav);
  const marmoMuri = MT.marmo('#E2DCCE', '#B8B0A2', 0.45);
  for (const [w2, d2, x, z] of [[CW, 0.2, 0, -CD / 2], [0.2, CD, -CW / 2, 0], [0.2, CD, CW / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, CH, d2), marmoMuri); m.position.set(x, CH / 2, z); m.receiveShadow = true; sc.add(m); }
  const sof = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.2, CD), MT.intonaco('#E8E2D6', 0.5)); sof.position.y = CH + 0.1; sc.add(sof);
  { const tr = new THREE.Mesh(new THREE.BoxGeometry(CW + 0.4, 0.8, 0.3), marmoMuri); tr.position.set(0, CH - 0.2, CD / 2); sc.add(tr); }
  // i tendaggi rossi dietro il banco, l'aquila, l'orologio
  for (let i = 0; i < 9; i++) { const tn = await mod('tenda', { mat: MT.velluto('#7A1A1E') }); tn.position.set(-3.6 + i * 0.9, 0.2, -3.82); tn.scale.set(1.75, 2.6, 1.4); sc.add(tn); }
  { const tx = carta((c, w2, h2) => { const cx = w2 / 2, cy = h2 / 2;                       // l'orologio sopra il banco (c'è anche nella Corte vera)
      c.fillStyle = '#C9A24E'; c.beginPath(); c.arc(cx, cy, w2 * 0.48, 0, 7); c.fill(); c.fillStyle = '#F4EEDF'; c.beginPath(); c.arc(cx, cy, w2 * 0.4, 0, 7); c.fill();
      c.fillStyle = '#1A1A1A'; c.font = 'bold 40px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((r, k) => { const a = k * PI / 6 - PI / 2; c.fillText(r, cx + Math.cos(a) * w2 * 0.32, cy + Math.sin(a) * w2 * 0.32); });
      c.strokeStyle = '#1A1A1A'; c.lineCap = 'round'; c.lineWidth = 12; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(-PI / 2 + 0.52) * 90, cy + Math.sin(-PI / 2 + 0.52) * 90); c.stroke();
      c.lineWidth = 7; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(-PI / 2) * 150, cy + Math.sin(-PI / 2) * 150); c.stroke(); }, 512, 512);
    const em = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), pbr('#FFFFFF', { map: tx, rough: 0.35 })); em.position.set(0, 4.55, -3.7); sc.add(em); }
  // le colonne, la pedana col banco di legno a pannelli, le sedie alte, le bandiere
  for (const x of [-5, -3, 3, 5]) { const c = await mod('colonna'); c.position.set(x, 0, -3.4); c.scale.setScalar(1.66); sc.add(c); }
  const legnoBanco = pbr('#5A3622', { tex: T.legno('#5A3622', { assi: 5 }), scala: 0.8, mondo: true, bump: 0.5 });
  const pedana = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.5, 2.2), legnoBanco); pedana.position.set(0, 0.25, -2.6); pedana.receiveShadow = true; sc.add(pedana);
  const banco = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.0, 0.6), legnoBanco); banco.position.set(0, 1.0, -1.9); banco.castShadow = true; banco.receiveShadow = true; sc.add(banco);
  for (let k = 0; k < 8; k++) { const pn = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.03), MT.legno('#4A2A18', 1.2)); pn.position.set(-2.8 + k * 0.8, 0.98, -1.585); sc.add(pn); }
  { const cim = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 0.72), MT.legno('#3A2416', 1)); cim.position.set(0, 1.52, -1.9); sc.add(cim); }
  const sedie = []; for (const x of [-1.8, 0, 1.8]) { const s2 = await mod('sedia_alta'); s2.position.set(x, 0.5, -3.1); s2.scale.setScalar(1.45); sc.add(s2); sedie.push(s2); }
  for (const x of [-3.4, 3.4]) { const b = await mod('bandiera'); b.position.set(x, 0.5, -3.0); b.scale.setScalar(1.3); b.rotation.y = x > 0 ? PI : 0; sc.add(b);
    const geo = new THREE.PlaneGeometry(0.86, 0.6, 24, 1); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const xx = pa.getX(i) + 0.43; pa.setZ(i, 0.05 * Math.sin(xx * 9) * Math.min(1, xx / 0.4)); } geo.computeVertexNormals();
    const tel = new THREE.Mesh(geo, pbr('#FFFFFF', { map: bandieraUSA(), rough: 0.9, lato: THREE.DoubleSide })); tel.position.set(x + (x > 0 ? -0.43 : 0.43), 0.5 + 1.7 * 1.3 - 0.05, -3.0); tel.rotation.y = x > 0 ? PI : 0; sc.add(tel); }
  // il leggio coi brevetti, il martelletto
  const leggio = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), legnoBanco); b.position.y = 0.5; leggio.add(b); const pi = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.36), legnoBanco); pi.position.y = 0.02; leggio.add(pi); } leggio.position.set(-1.25, 0, 0.9); sc.add(leggio);
  const tMarconi = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'MARCONI', numero: 'N. 763.772' }), 512, 700);
  const tMarconiNo = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'MARCONI', numero: 'N. 763.772', timbro: 'ANNULLATO' }), 512, 700);
  const tTesla = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'TESLA', numero: 'N. 645.576' }), 512, 700);
  const docM = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.16), pbr('#FFFFFF', { map: tMarconi, rough: 0.85 })); docM.position.set(-1.25, 1.45, 0.92); docM.rotation.set(-0.2, 0.25, 0); sc.add(docM);
  const docT = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.85), pbr('#FFFFFF', { map: tTesla, rough: 0.85, lato: THREE.DoubleSide })); sc.add(docT);
  const martello = new THREE.Group(); { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), MT.legno('#3A2418', 3)); m.rotation.z = PI / 2; martello.add(m); const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 8), MT.legno('#3A2418', 3)); h2.position.y = -0.12; martello.add(h2); } sc.add(martello);
  // le luci: le finestre alte a sinistra (raggi), i lampadari, il riempimento
  for (const z of [-2.0, 0.6]) sc.add(raggio(V(-5.8, 4.8, z), V(-1.0, 0, z + 0.8), 1.4, { colore: '#EAF0FF', opacita: 0.13, fine: 2.4 }));
  for (const z of [-2.0, 0.6]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#E8EEF8').multiplyScalar(1.3), fog: false })); v.position.set(-5.88, 4.3, z); v.rotation.y = PI / 2; sc.add(v); }
  for (const x of [-3, 0, 3]) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), luce('#FFE2B0', 1.8)); g.position.set(x, 4.4, 0.5); sc.add(g); const al = alone('#FFD8A0', 1.0, 0.45); al.position.copy(g.position); sc.add(al);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 4), MT.ferro('#1A1A1A')); f.position.set(x, 5.0, 0.5); sc.add(f); }
  sc.add(new THREE.HemisphereLight(0xE8ECF4, 0x4A4038, 0.75));
  const luce1 = new THREE.DirectionalLight(0xF0F4FF, 2.4); luce1.position.set(-7, 9, 3); luce1.target.position.set(0, 0, -1); sc.add(luce1.target);
  luce1.castShadow = true; luce1.shadow.mapSize.set(2048, 2048); luce1.shadow.bias = -0.0004; luce1.shadow.normalBias = 0.02; Object.assign(luce1.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); sc.add(luce1);
  const caldo = new THREE.PointLight(0xFFD8A0, 3, 12, 1.5); caldo.position.set(0, 4.2, 1.5); sc.add(caldo);
  const polv = polvere(500, [-5.5, 0.2, -3.5], [3, 5, 3.5], { colore: '#F0F0E8', dim: 0.016, opacita: 0.4 }); sc.add(polv);
  function update(t) { docM.material.map = t > e.torto ? tMarconiNo : tMarconi; polv.aggiorna(t); }
  return { scene: sc, update, docT, martello };
}
async function setFinale() {                                           // il laboratorio coi fulmini (la copertina e la fine)
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020205);
  const st = stanza(sc, { w: 12, d: 9, h: 6, muri: '#2A2830', pav: '#1E1C22', soffitto: '#1A1820' });
  st.g.children.forEach((m, i) => { m.material = i === 0 ? MT.assi('#3A2E26', 0.5) : pbr('#FFFFFF', { tex: T.legno('#4A3A2E', { assi: 8 }), scala: [0.5, 0.5, 0.5], mondo: true, bump: 0.6 }); });
  for (const [x, z] of [[2.6, -3.4], [3.3, -3.4], [4.0, -3.4]]) { const v = await mod('barattoli', { mat: MT.vetro('#B8D0C8', 0.7) }); v.position.set(x, 0, z); v.scale.setScalar(2.2); sc.add(v); }
  { const tv = await mod('scrittoio'); tv.position.set(3.4, 0, -1.8); tv.rotation.y = -PI / 2; tv.scale.setScalar(0.7); sc.add(tv); const l2 = await mod('libri', { spessore: 0.002 }); l2.position.set(3.45, 0.44, -1.6); l2.rotation.y = -PI / 2; l2.scale.setScalar(0.6); sc.add(l2);
    const bf = await mod('bobina_filo'); bf.position.set(-3.6, 0, 0.8); bf.scale.setScalar(1.6); sc.add(bf); }
  { const curva = [V(-1.8, 0.05, -2.2), V(-0.5, 0.05, -1.0), V(1.2, 0.05, -1.6), V(2.6, 0.05, -2.8)]; const cv = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva), 60, 0.025, 6), MT.pelle('#1A1A1A', 10)); sc.add(cv); }
  const bob = await m3('bobina', { spessore: 0.012 }); bob.scale.setScalar(2.0); bob.position.set(-1.8, 0, -2.2); sc.add(bob);
  const sedia = await m3('sedia', { spessore: 0.004 }); sedia.position.set(1.6, 0, -0.6); sedia.rotation.y = -0.5; sc.add(sedia);
  const libro = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.1), MT.pelle('#6A2A24', 20)); sc.add(libro);
  const archi = []; for (let i = 0; i < 7; i++) { const a = new THREE.Group(); sc.add(a); archi.push(a); }
  const flash = new THREE.PointLight(0xB8D4FF, 0, 20, 1.2); flash.position.set(-1.8, 4.0, -2.2); sc.add(flash);
  sc.add(new THREE.HemisphereLight(0x4A5A8A, 0x0A0A10, 0.45));
  const lun = new THREE.DirectionalLight(0x8FA6E0, 0.5); lun.position.set(4, 6, 6); sc.add(lun);
  const top = V(-1.8, 4.0, -2.2);
  function update(t) {
    let f = 0;
    archi.forEach((a, i) => { a.clear(); const fase = Math.floor(t * 10 + i * 2.3); if (rg(fase * 1.7 + i) < 0.3) return;
      const ang = rg(fase + i * 9) * PI * 2, alto = rg(fase * 3 + i); const fin = V(-1.8 + Math.cos(ang) * (2.5 + 3 * rg(fase + 2)), 0.2 + alto * 5.5, -2.2 + Math.sin(ang) * (2 + 2 * rg(fase + 4)));
      a.add(fulmine(top.clone().add(V(Math.cos(ang) * 0.5, 0, Math.sin(ang) * 0.5)), fin, fase * 5 + i, false, 0.035)); f += 0.5; });
    flash.intensity = 4 + 10 * Math.min(1.5, f) * (0.7 + 0.3 * Math.sin(t * 50));
  }
  return { scene: sc, update, libro };
}

// ------------------------------------------------------------------ le inquadrature
const SH = [];
const sh = (a, b, set, A, B, ez, prep, o = {}) => SH.push({ a, b, set, A, B: B || A, e: ez || io, prep, o });
const C_ = (p, l, f = 40) => ({ p, l, f });
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// il luogo e l'anno: [da, a, luogo, anno]; la linea del tempo: [da, anno] (si muove verso l'anno nuovo in 0,8 s), null = nascosta
const DIDA = [], ANNI = [];
function inquadrature() {
  const tS = e.levatrice - 0.2, tA = e.smiljan - 0.2, tNY = e.ny - 0.2, tE = e.edison - 0.2, tR = e.rise - 0.2, tM = e.mistero - 0.2, tC = e.corrente - 0.2 - 1.1;
  // 0 · hook: il villaggio nel temporale (larga, dall'alto del prato verso la casa e la chiesa)
  sh(0, tS, 'smiljan', C_([9.5, 4.2, 15], [-1.5, 1.6, -2], 46), C_([8.0, 3.6, 12.5], [-1.8, 1.5, -2], 44), io, (t) => S.smiljan.update(t, 'temporale'));
  // 1 · la stanza: la madre col neonato nel letto, la levatrice che indica la finestra; la lampada che scalda («Della luce»)
  sh(tS, tA, 'stanza', C_([1.3, 2.2, 4.4], [-0.35, 0.85, -1.3], 54), C_([1.0, 2.05, 3.8], [-0.35, 0.85, -1.3], 52), io, (t) => {
    S.stanza.update(t);
    const indica = sm(e.tempesta - 0.6, e.tempesta - 0.1, t) * (1 - sm(e.madre - 0.2, e.madre + 0.3, t));
    const lev = sta('levatrice', S.stanza.scene, 0.55, 0, -1.0, -0.75, { faccia: faccia('levatrice', t, { bocca: t > e.levatrice && t < e.tempesta + 0.6 ? bocca(t, 'aperta', 'piatta') : 'piatta', sopracciglia: 'giu' }), testa: [0, lerp(-0.35, 1.1, indica), 0] });
    if (indica > 0.05) { const b = verso(lev, 'D', V(1.2, 1.6, -2.2)); lev.posa({ faccia: faccia('levatrice', t, { bocca: bocca(t, 'aperta', 'piatta'), sopracciglia: 'giu' }), testa: [0, lerp(-0.35, 1.1, indica), 0],
      braccia: { D: { gomito: b.gomito.map((x) => x * indica), mano: b.mano.map((x, i) => lerp([0.015, -0.2, 0.03][i], x, indica)), forma: 'indice', giro: -1.0 } } }); }
    const m = siede('madre', S.stanza.scene, -1.0, -1.85, 0, { faccia: faccia('madre', t, t > e.madre - 0.1 ? { occhi: t > e.luce ? 'felici' : 'punto', bocca: t > e.madre && t < e.luce + 0.5 ? bocca(t, 'aperta', 'sorriso') : 'sorriso', guance: true } : { sopracciglia: 'preoccupate', bocca: 'piatta' }),
      testa: [0.15, 0.2, 0], braccia: { S: { gomito: [0.06, -0.12, 0.12], mano: [-0.06, -0.08, 0.2], forma: 'aperta', giro: 1.6 }, D: { gomito: [0.06, -0.12, 0.12], mano: [-0.06, -0.06, 0.2], forma: 'aperta', giro: -1.6 } } }, 0.52);
    for (const k of ['sotto', 'seduto', 'scarpaS', 'scarpaD']) if (m.pezzi[k]) m.pezzi[k].visible = false;
    S.stanza.neonato.position.set(-1.0, 0.72, -1.6); S.stanza.neonato.rotation.set(0.25, PI / 2 + 0.2, 0);
  });
  // 2 · Smiljan all'alba: la casa, la chiesa; il nome
  sh(tA, tNY, 'smiljan', C_([-6.5, 2.4, 13], [0.5, 2.0, -1], 44), C_([-4.8, 2.6, 11.5], [0.3, 2.2, -1], 42), io, (t) => S.smiljan.update(t, 'alba'));
  // 3 · New York, 1884: dalla nave al molo con la valigia; i quattro centesimi (larga sul molo, la nave dietro)
  sh(tNY, tE, 'porto', C_([7.5, 2.6, 11.5], [0.5, 1.0, 0.5], 48), C_([6.2, 2.3, 10.2], [1.2, 0.9, 2.0], 46), io, (t) => {
    S.porto.update(t);
    const k1 = clamp((t - tNY - 0.3) / 2.6), k2 = clamp((t - tNY - 2.9) / 3.0), fermo = t > e.centesimi - 0.4 && t < e.centesimi + 1.1;
    let x, y, z;
    if (k1 < 1) { x = 1.6; z = lerp(-0.6, 1.7, k1); y = lerp(1.15, 0.0, k1); } else { x = lerp(1.6, 3.2, k2); z = lerp(1.7, 4.0, k2); y = 0.0; }
    const cammina = !fermo && k2 < 1;
    const tg = sta('tesla_giovane', S.porto.scene, x, y + (cammina ? dondola(t) : 0), z, k1 < 1 ? 0 : 0.6, { faccia: faccia('tesla_giovane', t, fermo ? { occhi: 'punto', guarda: [0, 1], bocca: 'piatta' } : {}), testa: fermo ? [0.5, 0, 0] : [0, 0, 0],
      braccia: fermo ? { S: { gomito: [0.02, -0.12, 0.08], mano: [-0.04, -0.1, 0.24], forma: 'aperta', giro: 0.2 } } : cammina ? braccia(t) : {}, passo: cammina ? Math.sin(t * 7) : undefined });
    tg.g.updateMatrixWorld(true); S.porto.valigia.position.copy(tg.g.localToWorld(V(0.17, 0.0, 0.0))); S.porto.valigia.rotation.y = tg.g.rotation.y + PI / 2; S.porto.valigia.visible = true;
    // le comparse: una famiglia di immigrati che aspetta, due scaricatori coi barili, un uomo che cammina sul molo
    sta('madre', S.porto.scene, -2.2, 0, 3.4, 0.5, { faccia: faccia('madre', t, { guarda: [0.4, 0] }), testa: [0, 0.3 * Math.sin(t * 0.7), 0] });
    sta('levatrice', S.porto.scene, -2.7, 0, 3.1, 0.8, { faccia: faccia('levatrice', t, {}), braccia: { D: { gomito: [0.04, -0.06, 0.1], mano: [0.0, -0.02, 0.2], forma: 'presa' } } });
    sta('operaio', S.porto.scene, 5.2, 0, 3.6, -0.6, { chino: [0.25, 0], faccia: faccia('agente', t, {}), braccia: { S: { gomito: [0.05, -0.1, 0.12], mano: [0.05, -0.16, 0.24], forma: 'presa' }, D: { gomito: [0.05, -0.1, 0.12], mano: [0.05, -0.16, 0.24], forma: 'presa' } } });
    sta('agente2', S.porto.scene, lerp(8.5, 4.0, clamp((t - tNY) / 6.6)), dondola(t), 5.6, -PI / 2, { faccia: faccia('agente', t + 3, {}), braccia: braccia(t), passo: Math.sin(t * 7) });
  }, { monete: true });
  // 4 · l'officina: Edison promette i 50.000 dollari, Tesla lavora alla dinamo; «ci riuscì»: la dinamo gira, le lampadine si accendono
  sh(tE, tR, 'lab', C_([4.8, 2.6, 5.8], [-0.4, 0.9, -0.8], 50), C_([4.0, 2.3, 5.0], [-0.4, 0.9, -0.8], 48), io, (t) => {
    S.lab.update(t);
    const parla = t > e.edison && t < e.riusci - 1.0;
    sta('edison', S.lab.scene, 0.9, 0, 0.2, -0.9, { faccia: faccia('edison', t, { occhi: 'punto', bocca: parla ? bocca(t, 'aperta', 'sorriso') : 'sorriso', sopracciglia: 'grosse' }),
      braccia: { D: { gomito: [0.1, 0.0, 0.1], mano: [0.18, 0.12 + 0.03 * Math.sin(t * 6), 0.2], forma: 'indice', giro: -1.2 } } });
    const fatto = t > e.riusci;
    sta('operaio', S.lab.scene, 4.0, 0, 0.9, -PI / 2, { chino: [0.3, 0], faccia: faccia('agente', t, {}), braccia: { S: { gomito: [0.05, -0.08, 0.12], mano: [0.03, -0.06 + 0.03 * Math.sin(t * 8), 0.24], forma: 'presa' }, D: { gomito: [0.05, -0.08, 0.12], mano: [0.03, -0.1, 0.24], forma: 'presa' } } });
    sta('tesla_giovane', S.lab.scene, -0.55, 0, -0.55, fatto ? 0.5 : -1.2, { chino: fatto ? [0, 0] : [0.35, 0], faccia: faccia('tesla_giovane', t, fatto ? { occhi: 'felici', bocca: 'sorriso' } : { occhi: 'punto', guarda: [0, 1], bocca: 'piatta' }),
      braccia: fatto ? { S: { gomito: [0.06, 0.08, 0.04], mano: [0.1, 0.25, 0.08], forma: 'pugno' } } : { S: { gomito: [0.04, -0.08, 0.12], mano: [0.02, -0.05 + 0.03 * Math.sin(t * 9), 0.26], forma: 'presa' }, D: { gomito: [0.04, -0.08, 0.12], mano: [0.02, -0.1, 0.24], forma: 'presa' } } });
  }, { bolla: true });
  // 5 · Edison ride: «Tu non capisci l'umorismo americano» (larga dall'altra parte)
  sh(tR, tM, 'lab', C_([-4.6, 2.3, 4.8], [0.4, 0.95, -0.2], 50), C_([-4.0, 2.1, 4.2], [0.4, 0.95, -0.2], 48), io, (t) => {
    S.lab.update(t);
    const ride = Math.abs(Math.sin(t * 9));
    const ed = sta('edison', S.lab.scene, 0.9, 0.02 * ride, 0.2, -1.4, { chino: [-0.08 * ride, 0], faccia: { occhi: 'felici', bocca: 'aperta', boccaW: 80, sopracciglia: 'su' }, testa: [-0.25, 0, 0.05 * Math.sin(t * 9)],
      braccia: { S: { gomito: [0.1, -0.02, 0.1], mano: [0.02, -0.08, 0.2], forma: 'aperta', giro: 1.4 }, D: { gomito: [0.1, -0.02, 0.1], mano: [0.02, -0.06, 0.2], forma: 'aperta', giro: -1.4 } } });
    sta('tesla_giovane', S.lab.scene, -0.3, 0, -0.35, 1.0, { faccia: faccia('tesla_giovane', t, { occhi: 'spalancati', sopracciglia: 'giu', bocca: 'triste', guarda: [1, 0] }), braccia: { S: { forma: 'pugno' }, D: { forma: 'pugno' } } });
  }, { risata: true });
  // 6 · loop aperto: «Ma il vero mistero arrivò dopo la sua morte.» La porta 3327 nel buio, il cartello che dondola, la luce che sfarfalla
  sh(tM, tC + 1.1, 'corridoio', C_([0.0, 1.6, 2.4], [0.4, 1.1, -6.2], 50), C_([-0.35, 1.5, -2.6], [1.1, 1.1, -6.5], 44), lin, (t) => S.corridoio.update(t, 1943, { dondola: 0.22, sfarfalla: true }), { buio: 0.5, nascondiTempo: true });
  // 7 · la corrente: la città di notte che si accende dalla centrale; Tesla giovane sulla collina
  sh(tC + 1.1, e.contratto - 0.2, 'citta', C_([-10.8, 5.2, 15.5], [-2, 1.6, -12], 48), C_([-9.6, 4.9, 14.0], [-2, 1.6, -12], 46), io, (t) => {
    S.citta.update(t); sta('tesla_giovane', S.citta.scene, -7.2, 2.05, 8.2, PI + 0.35, { faccia: faccia('tesla_giovane', t, { occhi: 'punto', bocca: t > e.corrente + 1.2 ? 'sorriso' : 'piatta' }) }).g.scale.setScalar(1.6);
  });
  // 8 · l'ufficio: Westinghouse preoccupato, Tesla col contratto; «lo strappò»
  sh(e.contratto - 0.2, e.alberghi - 0.2, 'ufficio', C_([2.6, 1.9, 4.2], [-0.1, 0.9, -0.8], 48), C_([2.2, 1.75, 3.6], [-0.1, 0.9, -0.8], 46), io, (t) => {
    S.ufficio.update(t);
    const st = e.strappo - 0.1, k = clamp((t - st) / 1.4), sollievo = t > e.westing - 0.3;
    siede('westinghouse', S.ufficio.scene, 0, -1.3, 0, { faccia: faccia('westinghouse', t, sollievo ? { occhi: 'felici', bocca: 'sorriso' } : { sopracciglia: 'preoccupate', bocca: 'triste' }),
      braccia: sollievo ? { S: { gomito: [0.06, 0.0, 0.14], mano: [0.0, 0.05, 0.28], forma: 'aperta', giro: 1.2 }, D: { gomito: [0.06, 0.0, 0.14], mano: [0.0, 0.05, 0.28], forma: 'aperta', giro: -1.2 } } : { S: { gomito: [0.06, 0.1, 0.05], mano: [0.02, 0.28, 0.06], forma: 'aperta' }, D: { gomito: [0.06, 0.1, 0.05], mano: [0.02, 0.28, 0.06], forma: 'aperta' } } }, 0.27);
    const tg = sta('tesla_adulto', S.ufficio.scene, 0.95, 0, -0.5, -1.9, { faccia: faccia('tesla_adulto', t, t > st ? { occhi: 'punto', bocca: 'sorriso' } : { occhi: 'punto', bocca: 'piatta', guarda: [0, 0.6] }),
      braccia: { S: { gomito: [0.06, -0.06, 0.14], mano: [0.07 + 0.12 * k, 0.02, 0.28], forma: 'presa', giro: 1.4 }, D: { gomito: [0.06, -0.06, 0.14], mano: [0.07 + 0.12 * k, 0.02, 0.28], forma: 'presa', giro: -1.4 } } });
    tg.g.updateMatrixWorld(true);
    S.ufficio.meta.forEach((m, i) => { const s = i ? 1 : -1, p = tg.g.localToWorld(V(s * (0.04 + 0.2 * k), 0.72 - 0.75 * Math.max(0, k - 0.45) ** 1.5, 0.26 + 0.1 * k));
      m.position.copy(p); m.rotation.set(0.2 + 2 * Math.max(0, k - 0.5), tg.g.rotation.y + s * 0.4 * k, s * 0.5 * k); });
  });
  // 9 · gli alberghi: il corridoio del 1900, Tesla passa davanti alle porte e sceglie la 207 (divisibile per tre)
  const zAlb = (t) => { const t0 = e.alberghi - 0.2, k = clamp((t - t0) / (e.tre - 0.4 - t0)); return [lerp(0.6, -3.3, E.inOutSine(k)), k]; };
  sh(e.alberghi - 0.2, e.torre - 0.2, 'corridoio', C_([0.0, 2.1, 3.2], [0.0, 0.9, -6.0], 52), C_([0.0, 2.0, 1.5], [0.0, 0.9, -7.0], 50), lin, (t) => {
    S.corridoio.update(t, 1900, {});
    const [z, k] = zAlb(t), arrivato = k >= 1;
    sta('tesla_adulto', S.corridoio.scene, arrivato ? 0.5 : 0.1, arrivato ? 0 : dondola(t), z, arrivato ? PI / 2 : PI, { faccia: faccia('tesla_adulto', t, { occhi: 'punto', bocca: arrivato ? 'sorriso' : 'piatta', guarda: [arrivato ? 0 : 0.7, 0] }),
      testa: [0, arrivato ? 0 : 0.5 * Math.sin(t * 1.6), 0], braccia: arrivato ? {} : braccia(t, 0.8), passo: arrivato ? undefined : Math.sin(t * 5.6) });
    const porta = S.corridoio.porte.find((p) => p.n1900 === '207'); porta.cern.rotation.y = arrivato ? -porta.s * 1.2 * sm(e.tre - 0.4, e.tre + 0.6, t) : 0;
  }, { divisibile: true, camF: (t) => { const [z] = zAlb(t); return { p: [-0.25, 2.3, z + 4.6], l: [0.15, 0.25, z - 1.0], f: 50 }; } });   // la camera lo segue da lontano: Tesla intero sopra i sottotitoli
  // 10 · la torre (1901): larga dal prato, Tesla adulto piccolo davanti che guarda in su; le scariche dalla cupola
  sh(e.torre - 0.2, e.a1917 - 0.25, 'torre', C_([18, 5.5, 34], [0, 9.5, 0], 46), C_([15, 4.5, 29], [0, 9.5, 0], 46), io, (t) => {
    S.torre.update(t, 1901);
    sta('tesla_adulto', S.torre.scene, 6.5, 0, 11.5, PI + 0.45, { faccia: faccia('tesla_adulto', t, { occhi: 'punto', guarda: [0, -1], bocca: t > e.fili ? 'sorriso' : 'piatta' }), testa: [-0.5, 0, 0] }).g.scale.setScalar(1.7);
  });
  // 11 · 1917: la torre sola sotto il cielo grigio, gli operai, la dinamite
  sh(e.a1917 - 0.25, e.strana - 0.2, 'torre', C_([26, 6.5, 40], [0, 8, 0], 44), C_([23, 5.5, 36], [0, 7, 0], 46), io, (t) => {
    S.torre.update(t, 1917);
    const td = e.dinamite + 0.1;
    sta('agente', S.torre.scene, 9.4, 0, 13.6, -2.4, { chino: [t > td - 0.5 && t < td + 0.3 ? 0.4 : 0.1, 0], faccia: faccia('agente', t, {}), braccia: { S: { gomito: [0.05, -0.1, 0.12], mano: [0.05, -0.16, 0.24], forma: 'presa' }, D: { gomito: [0.05, -0.1, 0.12], mano: [0.05, -0.16, 0.24], forma: 'presa' } } }).g.scale.setScalar(1.7);
    sta('operaio', S.torre.scene, 11.2, 0, 14.6, -2.0, { faccia: faccia('agente', t, t > td ? { occhi: 'spalancati', bocca: 'urlo' } : {}), braccia: t > td ? { S: { gomito: [0.06, 0.1, 0.06], mano: [0.04, 0.26, 0.1] }, D: { gomito: [0.06, 0.1, 0.06], mano: [0.04, 0.26, 0.1] } } : {} }).g.scale.setScalar(1.7);
  }, { scuoti: [e.dinamite + 0.1, 0.9, 0.35] });
  // 12 · loop aperto: «Ma la cosa più strana della sua vita… era un piccione.» La colomba bianca che scende sul viale
  sh(e.strana - 0.2, e.vecchio - 0.2, 'parco', C_([2.4, 1.6, 4.6], [0, 0.9, -1.8], 46), C_([0.7, 0.95, 0.4], [0, 0.62, -1.76], 40), io, (t) => {
    S.parco.update(t);
    const t0 = e.strana - 0.2, k = clamp((t - t0) / (e.piccione - t0)), atterra = k >= 1;
    S.parco.biancaVolo.visible = !atterra; S.parco.bianca.visible = atterra;
    const p = V(lerp(-4, 0.0, k), lerp(5, 0.6, E.outCubic(k)), lerp(-5, -1.76, k));
    S.parco.biancaVolo.position.copy(p); S.parco.biancaVolo.rotation.set(-0.2, 0.75, 0.3 * Math.sin(t * 16)); S.parco.biancaVolo.scale.set(1.25, 1.25 * (0.75 + 0.35 * Math.abs(Math.sin(t * 16))), 1.25);
    S.parco.bianca.position.set(0.0, 0.6, -1.76); S.parco.bianca.rotation.set(0.15 * Math.max(0, Math.sin(t * 3)), 0.5, 0);
    for (const x of S.parco.piccioni) x.visible = false;
  }, { buio: 0.25 });
  // 13 · da vecchio, coi piccioni sulla panchina; la bianca gli si posa sulla mano
  sh(e.vecchio - 0.2, e.amavo - 0.2, 'parco', C_([5.5, 2.6, 7.0], [0, 0.6, -0.8], 46), C_([4.6, 2.2, 6.0], [0, 0.6, -0.9], 44), io, (t) => {
    S.parco.update(t); for (const x of S.parco.piccioni) x.visible = true;
    const lancia = Math.max(0, Math.sin(t * 2.4)), posata = sm(e.bianca - 0.9, e.bianca - 0.1, t);
    const tv = siede('tesla_vecchio', S.parco.scene, 0, -1.68, 0, { chino: [0.12, 0], faccia: faccia('tesla_vecchio', t, { occhi: posata > 0.5 ? 'felici' : 'punto', bocca: 'sorriso', guarda: [0, 0.6] }), testa: [0.2, 0, 0],
      braccia: { D: { gomito: [0.06, -0.02, 0.14], mano: [0.08, 0.02 + 0.05 * posata, 0.3], forma: 'aperta', giro: -0.2 }, S: { gomito: [0.05, -0.05, 0.12 + 0.05 * lancia], mano: [0.05, -0.02 + 0.1 * lancia, 0.26 + 0.08 * lancia], forma: 'presa' } } }, 0.31);
    sta('agente', S.parco.scene, lerp(-5, 5, clamp((t - e.vecchio + 0.2) / 6)), dondola(t), -7.5, PI / 2, { faccia: faccia('agente', t, {}), braccia: braccia(t, 0.8), passo: Math.sin(t * 6) });
    tv.g.updateMatrixWorld(true); const mano = tv.g.localToWorld(V(0.17, 0.55, 0.32));
    S.parco.biancaVolo.visible = posata < 1; S.parco.bianca.visible = posata >= 1;
    const da = V(2.5, 2.8, 2.0); S.parco.biancaVolo.position.copy(da.clone().lerp(mano, posata)); S.parco.biancaVolo.rotation.set(-0.1, -2.2, 0.2 * Math.sin(t * 16)); S.parco.biancaVolo.scale.set(1.25, 1.25 * (0.75 + 0.35 * Math.abs(Math.sin(t * 16))), 1.25);
    S.parco.bianca.position.copy(mano); S.parco.bianca.rotation.set(0, -1.2, 0);
    S.parco.semi.aggiorna((i) => { const k = ((t * 0.8 + rg(i)) % 1); return [V(-0.25 + (rg(i + 2) - 0.5) * 1.6 * k, 0.6 - 0.6 * k * k, -1.3 + 0.9 * k * rg(i + 5)), 1]; });
  });
  // 14 · «La amavo come un uomo ama una donna»: nella stanza d'albergo, di giorno, la colomba sul davanzale
  sh(e.amavo - 0.2, e.mori - 0.2, 'camera', C_([2.2, 1.8, 3.4], [0.3, 1.0, -1.8], 48), C_([1.8, 1.65, 2.8], [0.35, 1.0, -1.9], 46), io, (t) => {
    S.camera.update(t, 'giorno');
    siede('tesla_vecchio', S.camera.scene, -0.55, -1.6, 1.85, { faccia: faccia('tesla_vecchio', t, { occhi: 'felici', bocca: 'sorriso', guance: true }), testa: [-0.25, -0.2, 0],
      braccia: { D: { gomito: [0.06, 0.0, 0.14], mano: [0.04, 0.12, 0.3], forma: 'aperta', giro: -0.6 } } }, 0.27);
    S.camera.bianca.position.set(0.5, 0.825, -2.15); S.camera.bianca.rotation.set(0, 0.4 + 0.2 * Math.sin(t * 1.3), 0); S.camera.bianca.visible = true;
  }, { cuori: true });
  // 15 · «Quando lei morì»: di notte, la colomba sul tavolino; la luce accecante dagli occhi
  sh(e.mori - 0.2, e.a78 - 0.2, 'camera', C_([2.4, 1.9, 3.6], [0.1, 0.8, -1.6], 50), C_([2.0, 1.75, 3.0], [0.2, 0.75, -1.7], 48), io, (t) => {
    S.camera.update(t, 'notte');
    const k = sm(e.luce2 - 0.6, e.luce2 + 0.1, t);
    siede('tesla_vecchio', S.camera.scene, -0.55, -1.6, 1.85, { faccia: faccia('tesla_vecchio', t, k > 0.3 ? { occhi: 'chiusi', sopracciglia: 'preoccupate', bocca: 'urlo', boccaW: 40 } : { occhi: 'punto', sopracciglia: 'preoccupate', bocca: 'triste' }), testa: [0.1, -0.2, 0],
      braccia: k > 0.2 ? { S: { gomito: [0.08, 0.12, 0.1], mano: [0.0, 0.32, 0.2], forma: 'aperta', giro: 2.4 } } : {} }, 0.27);
    S.camera.bianca.position.set(0.3, 0.43, -1.85); S.camera.bianca.rotation.set(0, -1.3, 0); S.camera.bianca.visible = true;
    S.camera.lampoBianco.position.set(0.25, 0.65, -1.7); S.camera.lampoBianco.intensity = 9 * k * (1 - sm(e.luce2 + 0.5, e.luce2 + 1.3, t)) * (0.85 + 0.15 * Math.sin(t * 40));   // forte ma Tesla si vede
    S.camera.occhi.forEach((o) => o.scale.setScalar(1 + 6 * k));
  }, { bianco: (t) => 0.5 * sm(e.luce2 - 0.12, e.luce2 + 0.04, t) * (1 - sm(e.luce2 + 0.1, e.luce2 + 0.6, t)) });   // un lampo breve, non un secondo di bianco
  // 16 · il raggio immaginato: gli aerei abbattuti (il cielo color sogno)
  sh(e.a78 - 0.2, e.giornali - 0.15, 'cielo', C_([-6, 6, 34], [-14, 15, -12], 56), C_([-4, 5.5, 30], [-8, 16, -12], 56), io, (t) => S.cielo.update(t), { sogno: true });
  // 17 · i giornali: l'edicola col titolo; Tesla vecchio si ferma a guardare
  sh(e.giornali - 0.15, e.gennaio - 0.2, 'edicola', C_([2.6, 2.0, 7.8], [0.0, 1.2, -2.0], 46), C_([2.0, 1.9, 6.4], [0.0, 1.2, -2.0], 44), io, (t) => {
    const t0 = e.giornali - 0.15, k = clamp((t - t0) / 1.6);
    sta('agente', S.edicola.scene, lerp(6, 1.5, clamp((t - t0) / 4.7)), 0.15 + dondola(t), -3.2, -PI / 2, { faccia: faccia('agente', t, {}), braccia: braccia(t), passo: Math.sin(t * 7) });
    sta('cameriera', S.edicola.scene, 4.2, 0.15, -3.6, -0.4, { faccia: faccia('cameriera', t, { guarda: [-0.5, 0] }) });
    sta('tesla_vecchio', S.edicola.scene, lerp(-3.6, -1.55, k), 0.15 + (k < 1 ? dondola(t, 0.7) : 0), -1.0, k < 1 ? PI / 2 : PI * 0.85, { faccia: faccia('tesla_vecchio', t, { occhi: k >= 1 ? 'spalancati' : 'punto', bocca: k >= 1 ? 'piatta' : 'piatta', guarda: [0.4, -0.2] }), braccia: k < 1 ? braccia(t, 0.7) : {}, passo: k < 1 ? Math.sin(t * 4.9) : undefined });
  });
  // 18 · gennaio 1943: il corridoio dell'Hotel New Yorker, la porta col cartello «Non disturbare»
  sh(e.gennaio - 0.2, e.cameriera - 0.2, 'corridoio', C_([-0.75, 1.7, -2.6], [1.1, 1.1, -6.55], 48), C_([-0.8, 1.55, -3.9], [1.1, 1.0, -6.55], 46), lin, (t) => S.corridoio.update(t, 1943, { dondola: 0.05 }), { buio: 0.3 });
  // 19 · la cameriera entra; Tesla è nel letto, morto, da solo
  sh(e.cameriera - 0.2, e.numero - 0.2, 'camera', C_([0.3, 2.5, 5.8], [0.1, 0.85, -1.3], 58), C_([0.25, 2.35, 5.0], [0.0, 0.8, -1.3], 56), io, (t) => {
    S.camera.update(t, '1943');
    const apre = sm(e.entro - 0.5, e.entro + 0.3, t), entra = clamp((t - e.entro - 0.1) / 1.5), vede = t > e.morto - 0.4;
    S.camera.cern.rotation.y = 1.4 * apre;
    sta('cameriera', S.camera.scene, lerp(2.0, 1.55, entra), entra < 1 && entra > 0 ? dondola(t) : 0, lerp(-3.0, -1.5, entra), entra < 1 ? 0 : -PI / 2 + 0.35, { faccia: faccia('cameriera', t, vede ? { occhi: 'spalancati', sopracciglia: 'preoccupate', bocca: 'urlo', boccaW: 36 } : {}),
      braccia: vede ? { S: { gomito: [0.04, 0.08, 0.12], mano: [-0.02, 0.36, 0.14], forma: 'aperta', giro: 1.8 }, D: { gomito: [0.04, 0.08, 0.12], mano: [-0.02, 0.36, 0.14], forma: 'aperta', giro: -1.8 } } : entra < 1 ? braccia(t) : {} });
    const tv = sta('tesla_vecchio', S.camera.scene, -1.5, 0.5, -1.25, 0, { faccia: { occhi: 'chiusi', bocca: 'piatta', sopracciglia: 'preoccupate', colSopr: '#E8E6E0', baffi: '#EFEDE7', baffiS: 0.66, boccaH: 0.31, rughe: true },
      braccia: { S: { gomito: [0.04, -0.05, 0.1], mano: [-0.08, 0.02, 0.18], forma: 'aperta', giro: 1.6 }, D: { gomito: [0.04, -0.05, 0.1], mano: [-0.08, 0.0, 0.18], forma: 'aperta', giro: -1.6 } } });
    tv.g.rotation.set(-PI / 2 + 0.22, 0, 0); tv.g.position.set(-1.5, 0.5, -0.5);
    const cop = S.camera.coperta; cop.visible = true;
  });
  // 20 · «Il numero della stanza era 3327. Divisibile per tre.» Di nuovo la porta, più vicina; il conto che compare
  sh(e.numero - 0.2, e.governo - 0.2, 'corridoio', C_([-0.6, 1.6, -2.4], [1.2, 1.35, -6.5], 46), C_([-0.5, 1.55, -3.4], [1.2, 1.4, -6.5], 40), io, (t) => S.corridoio.update(t, 1943, {}), { conto: true, buio: 0.2 });
  // 21 · il governo porta via i documenti: due agenti con gli scatoloni nel corridoio; uno aperto e vuoto
  sh(e.governo - 0.2, e.corte - 0.2, 'corridoio', C_([0.0, 2.3, 2.6], [0.0, 0.5, -5.0], 50), C_([0.0, 2.3, 3.6], [0.0, 0.5, -4.0], 50), io, (t) => {   // la camera arretra mentre arrivano: restano interi
    S.corridoio.update(t, 1943, {});
    const p = S.corridoio.p3327; p.cern.rotation.y = -p.s * 1.3;
    const t0 = e.governo - 0.2;
    for (const [n, dz, x] of [['agente', 0, -0.35], ['agente2', 1.4, 0.35]]) {
      const k = clamp((t - t0 - dz * 0.4) / 6.0), z = lerp(-5.6, -1.6, k);
      const a = sta(n, S.corridoio.scene, x, k < 1 ? dondola(t + dz) : 0, z, 0, { faccia: faccia('agente', t + dz, {}), braccia: { S: { gomito: [0.04, -0.05, 0.14], mano: [0.0, 0.02, 0.3], forma: 'presa', giro: 1.5 }, D: { gomito: [0.04, -0.05, 0.14], mano: [0.0, 0.02, 0.3], forma: 'presa', giro: -1.5 } }, passo: k < 1 ? Math.sin((t + dz) * 7) : undefined });
      a.g.updateMatrixWorld(true); const b = S.corridoio.scatoloni[n === 'agente' ? 0 : 1]; b.visible = true; b.position.copy(a.g.localToWorld(V(0, 0.5, 0.33))); b.rotation.y = 0;
    }
    for (let i = 2; i < 6; i++) { const b = S.corridoio.scatoloni[i]; b.visible = true; b.position.set(0.75 - (i % 2) * 0.05, (i > 3 ? 0.33 : 0), -5.4 - (i % 2) * 0.45); b.rotation.y = 0.3 * i; }
  }, { vuoto: true });
  // 22 · la Corte Suprema: il martelletto su «torto», il timbro sul brevetto di Marconi, il brevetto di Tesla alzato
  sh(e.corte - 0.2, e.cta - 0.2, 'corte', C_([0.6, 3.1, 8.6], [-0.2, 1.75, -1.8], 50), C_([0.5, 2.9, 7.6], [-0.2, 1.75, -1.8], 48), io, (t) => {
    S.corte.update(t);
    const colpo = Math.max(0, Math.sin(clamp((t - e.torto + 0.35) / 0.35) * PI)), alza = sm(e.citando - 0.3, e.citando + 0.3, t);
    for (const [n, x] of [['giudice2', -1.8], ['giudice', 0], ['giudice3', 1.8]]) {
      const g = siede(n, S.corte.scene, x, -2.95, 0, { faccia: faccia('giudice', t + x, n === 'giudice' && t > e.torto - 0.2 && t < e.torto + 1.2 ? { occhi: 'piccoli', sopracciglia: 'giu', bocca: 'piatta' } : {}),
        braccia: n === 'giudice' ? { D: { gomito: [0.08, 0.02 + 0.1 * colpo, 0.14], mano: [0.04, 0.1 + 0.18 * colpo, 0.3], forma: 'presa', giro: -1.0 } } : n === 'giudice3' ? { S: { gomito: [0.06, 0.06 * alza, 0.14], mano: [0.02, 0.1 + 0.3 * alza, 0.3], forma: 'presa', giro: 1.2 } } : {} }, 1.62);
      g.g.updateMatrixWorld(true);
      if (n === 'giudice') { S.corte.martello.position.copy(g.g.localToWorld(V(0.18, 0.62 + 0.18 * colpo, 0.36))); S.corte.martello.rotation.set(0.9 * colpo, 0, 0); }
      if (n === 'giudice3') { S.corte.docT.visible = alza > 0.01; S.corte.docT.position.copy(g.g.localToWorld(V(-0.1, 0.75 + 0.35 * alza, 0.38))); S.corte.docT.rotation.set(-0.1, -0.3, 0); }
    }
  }, { scuoti: [e.torto, 0.25, 0.06] });
  // 23 · la fine: Tesla vecchio legge tranquillo accanto alla bobina che lancia fulmini; «Chi vuoi nel prossimo video?»
  sh(e.cta - 0.2, e.fine + 1, 'finale', C_([4.6, 2.6, 7.2], [-0.4, 1.8, -1.6], 52), C_([4.0, 2.4, 6.3], [-0.4, 1.8, -1.6], 50), io, (t) => {
    S.finale.update(t);
    if (window.__copertina) {                                          // la copertina: Tesla coi baffi neri davanti alla bobina, con la lampadina accesa in mano
      const tc = sta('tesla_adulto', S.finale.scene, 0.35, 0, 0.7, 0.45, { faccia: { occhi: 'punto', guarda: [0.5, -0.9], bocca: 'piatta' }, testa: [-0.3, 0.25, 0],
        braccia: { D: { gomito: [0.1, 0.06, 0.16], mano: [0.12, 0.22, 0.32], forma: 'presa', giro: -0.8 } } });
      if (!S.finale.bulbo) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), luce('#FFF0C8', 1.7)); b.scale.set(1, 1.25, 1); b.add(new THREE.PointLight(0xFFD9A0, 0.35, 1.6, 1.5)); S.finale.scene.add(b); S.finale.bulbo = b; }
      tc.g.updateMatrixWorld(true); S.finale.bulbo.position.copy(tc.mani.D.getWorldPosition(V()).add(V(0, 0.11, 0)));
      S.finale.libro.position.set(0, -10, 0); return;
    }
    const chi = 'tesla_vecchio';
    const tv = siede(chi, S.finale.scene, 1.6, -0.6, -0.5, { faccia: faccia(chi, t, { occhi: 'punto', guarda: [0, 1], bocca: 'piatta' }), testa: [0.35, 0, 0],
      braccia: { S: { gomito: [0.06, -0.04, 0.14], mano: [0.02, 0.02, 0.28], forma: 'presa', giro: 1.4 }, D: { gomito: [0.06, -0.04, 0.14], mano: [0.02, 0.02, 0.28], forma: 'presa', giro: -1.4 } } }, 0.27);
    tv.g.updateMatrixWorld(true); S.finale.libro.position.copy(tv.g.localToWorld(V(0, 0.56, 0.3))); S.finale.libro.rotation.set(0.6, tv.g.rotation.y, 0);
  }, { cta: true });

  // le scritte col luogo e l'anno, e la linea del tempo
  DIDA.push([0.3, tNY - 0.05, 'Smiljan', '1856'], [tNY + 0.1, tM - 0.05, 'New York', '1884'], [tC + 1.2, e.contratto - 0.25, 'Stati Uniti', '1888'], [e.contratto - 0.1, e.alberghi - 0.25, 'Pittsburgh', "fine '800"],
    [e.alberghi - 0.1, e.torre - 0.25, 'New York', '1900'], [e.torre - 0.1, e.a1917 - 0.3, 'Long Island', '1901'], [e.a1917 - 0.15, e.strana - 0.25, 'Long Island', '1917'],
    [e.strana - 0.1, e.amavo - 0.25, 'New York', '1920'], [e.amavo - 0.1, e.a78 - 0.25, 'New York', '1922'], [e.a78 - 0.1, e.gennaio - 0.25, 'New York', '1934'],
    [e.gennaio - 0.1, e.corte - 0.25, 'Hotel New Yorker', '1943'], [e.corte - 0.1, e.cta - 0.25, 'Washington', '1943']);
  ANNI.push([0, 1856], [tNY, 1884], [tM, null], [tC + 1.1, 1888], [e.contratto - 0.2, 1891], [e.alberghi - 0.2, 1900], [e.torre - 0.2, 1901], [e.a1917 - 0.25, 1917],
    [e.strana - 0.2, 1920], [e.amavo - 0.2, 1922], [e.a78 - 0.2, 1934], [e.gennaio - 0.2, 1943]);
}

// ------------------------------------------------------------------ il catalogo dei modelli (solo per controllarli coi fermi immagine)
// window.__caricaCatalogo(['nome', ...]): ognuno grande 1 m, tre per riga, sul pavimento grigio; window.__catalogoOn = true per vederlo
let CATALOGO = null;
window.__caricaCatalogo = async (voci) => {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x30333A);
  sc.add(new THREE.HemisphereLight(0xEEF2FF, 0x3A3530, 1.0));
  const k = new THREE.DirectionalLight(0xFFF2DC, 2.6); k.position.set(4, 7, 6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 40 }); sc.add(k);
  const pv = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), pbr('#6A6660', { rough: 0.9 })); pv.rotation.x = -PI / 2; pv.receiveShadow = true; sc.add(pv);
  const box = new THREE.Box3(); const cols = 3;
  for (const [i, v] of voci.entries()) {
    const m = await mod(v); const g = new THREE.Group(); g.add(m); sc.add(g); box.setFromObject(m);
    const dim = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z); const sk = 1 / dim; g.scale.setScalar(sk);
    const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
    g.position.set((i % cols - 1) * 1.35 - cx * sk, -box.min.y * sk, -Math.floor(i / cols) * 1.5 - cz * sk); g.rotation.y = 0.0;
  }
  const righe = Math.ceil(voci.length / cols);
  CATALOGO = { scene: sc, righe };
};

// ------------------------------------------------------------------ una inquadratura al tempo t
function inquadratura(t) {
  let s = SH[0]; for (const x of SH) if (t >= x.a) s = x;
  const k = s.e(clamp((t - s.a) / Math.max(0.001, s.b - s.a)));
  if (s.o.camF) { const c = s.o.camF(t); return { ...s, k, cam: c.p, look: c.l, fov: c.f }; }
  return { ...s, k, cam: v3(s.A.p, s.B.p, k), look: v3(s.A.l, s.B.l, k), fov: lerp(s.A.f, s.B.f, k) };
}
function scena(t) {
  TT = t;
  for (const p of Object.values(P)) { p.g.visible = false; if (p.g.parent) p.g.parent.remove(p.g); }
  for (const x of S.corridoio.scatoloni) x.visible = false; S.porto.valigia.visible = false;
  S.camera.bianca.visible = false; if (S.camera.coperta) S.camera.coperta.visible = false; S.corte.docT.visible = false;
  S.parco.bianca.visible = false; S.parco.biancaVolo.visible = false;
  const q = inquadratura(t); q.prep(t, q.k); return q;
}
function camera(q, t) {
  const p = V(...q.cam), l = V(...q.look);
  if (q.o.scuoti) { const [t0, d, a] = q.o.scuoti; if (t > t0 && t < t0 + d) { const k = 1 - (t - t0) / d; p.add(V((M.hash01(Math.floor(t * 60), 1) - 0.5) * a * k * 2, (M.hash01(Math.floor(t * 60), 2) - 0.5) * a * k * 2, 0)); } }
  cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l); cam.fov = q.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
}
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
function annoA(t) {
  let i = 0; for (let k = 0; k < ANNI.length; k++) if (t >= ANNI[k][0]) i = k;
  const [t0, a] = ANNI[i]; if (a === null) return { anno: ANNI[i - 1][1], alfa: 1 - sm(t0, t0 + 0.3, t) };
  let prima = null; for (let k = i - 1; k >= 0; k--) if (ANNI[k][1] !== null) { prima = ANNI[k][1]; break; }
  const nascosto = i > 0 && ANNI[i - 1][1] === null;
  const anno = prima === null ? a : lerp(prima, a, E.inOutCubic(clamp((t - t0) / 0.9)));
  return { anno, alfa: nascosto && !window.__tempoPieno ? sm(t0, t0 + 0.4, t) : 1 };   // __tempoPieno: la linea del tempo già accesa
}

// ------------------------------------------------------------------ le cose disegnate sopra
// il colore da film per set (ombre fredde e luci calde, quanto forte) e la grana della pellicola
const TONO = { smiljan: { ombre: '#0E1626', luci: '#D8E0F0', forza: 0.16 }, stanza: { ombre: '#1A1008', luci: '#FFD8A0', forza: 0.14 }, corridoio: { ombre: '#141A26', luci: '#FFD8A8', forza: 0.14 },
  citta: { ombre: '#0A1020', luci: '#C8D8FF', forza: 0.14 }, cielo: { ombre: '#1A2440', luci: '#E8F0FF', forza: 0.1 }, finale: { ombre: '#0A1020', luci: '#D8E4FF', forza: 0.16 } };
function post(ctx, t, q) {
  const vign = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.52, H * 0.8); vign.addColorStop(0, 'rgba(0,0,0,0)'); vign.addColorStop(1, `rgba(0,0,0,${0.42 + (q.o.buio || 0)})`); ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);
  if (q.o.sogno) { ctx.save(); ctx.globalCompositeOperation = 'color'; ctx.fillStyle = 'rgba(70,120,200,0.45)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(200,225,255,0.10)'; for (let i = 0; i < 900; i++) { const k = Math.floor(t * 24); ctx.fillRect(rg(i + k * 7) * W, rg(i * 3 + k) * H, 2, 2); } ctx.restore();
    D.scritta(ctx, 'IMMAGINA…', W / 2, H * 0.2, sm(e.a78, e.a78 + 0.4, t) * (1 - sm(e.giornali - 0.6, e.giornali - 0.2, t)), { dim: 70, colore: '#DDEBFF', glow: 'rgba(140,190,255,0.9)' }); }
  if (q.o.bianco) { const k = q.o.bianco(t); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,255,255,${k})`; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
  if (window.__pulito) { if (window.__copertina) D.copertina(ctx); return; }   // la scena senza scritte (e, per la copertina, il titolo)
  // le cose che compaiono sopra la scena
  if (q.o.monete && P.tesla_giovane.g.parent) { P.tesla_giovane.g.updateMatrixWorld(true); const [x, y] = schermo(P.tesla_giovane.g.localToWorld(V(0, 1.35, 0))); D.monete(ctx, x, y, sm(e.centesimi - 0.15, e.centesimi + 0.35, t) * (1 - sm(e.centesimi + 1.4, e.centesimi + 1.8, t))); }
  if (q.o.bolla) { P.edison.g.updateMatrixWorld(true); const [x, y] = schermo(P.edison.g.localToWorld(V(0, 1.25, 0))); D.fumetto(ctx, x, y, '$ 50.000', clamp((t - e.cinquanta + 0.1) / 0.35) * (1 - sm(e.riusci - 0.8, e.riusci - 0.4, t)), { colore: '#FFF3C4', dim: 80 });
    if (t > e.riusci) { const [x2, y2] = schermo(V(-1.0, 1.4, -0.9)); D.scritta(ctx, '✓', x2, y2, sm(e.riusci, e.riusci + 0.3, t), { dim: 120, colore: '#8CF08C' }); } }
  if (q.o.risata) { P.edison.g.updateMatrixWorld(true); const [x, y] = schermo(P.edison.g.localToWorld(V(0, 1.3, 0))); D.fumetto(ctx, x, y + 6 * Math.sin(t * 18), 'AH AH AH!', clamp((t - e.rise + 0.1) / 0.3) * (1 - sm(e.tu - 0.2, e.tu + 0.1, t)), { dim: 70 }); }
  if (q.o.divisibile) {
    for (const p of S.corridoio.porte) { if (p.z > 0.6 || p.z < -6.6) continue; const pos = V(p.s * (S.corridoio.Wd / 2 - 0.1), 2.0, p.z); const [x, y] = schermo(pos); const n = +p.n1900; const ok = n % 3 === 0;
      const vis = sm(e.camere - 0.3, e.camere + 0.2, t); D.scritta(ctx, ok ? '✓' : '✗', x, y, vis, { dim: 64, colore: ok ? '#8CF08C' : '#FF6A6A' }); }
    D.scritta(ctx, '÷ 3', W / 2, H * 0.24, sm(e.tre - 0.5, e.tre - 0.1, t), { dim: 130, colore: '#FFD678' }); }
  if (q.o.cuori && P.tesla_vecchio.g.parent) { for (let i = 0; i < 3; i++) { const k = ((t - e.amavo) * 0.7 + i / 3) % 1; if (t < e.amavo) continue; const [x, y] = schermo(V(0.5, 1.0 + k * 0.6, -2.1)); D.scritta(ctx, '♥', x + Math.sin(k * 7 + i) * 30, y, Math.sin(k * PI), { dim: 60, colore: '#FF7A8A' }); } }
  if (q.o.conto) { const k = sm(e.divisibile - 0.2, e.divisibile + 0.3, t); D.scritta(ctx, '3327 ÷ 3 = 1109', W / 2, H * 0.27, k, { dim: 92, colore: '#FFD678' }); D.scritta(ctx, '✓', W / 2, H * 0.36, sm(e.divisibile + 0.5, e.divisibile + 0.8, t), { dim: 120, colore: '#8CF08C' }); }
  if (q.o.vuoto) { const k = sm(e.raggio2 - 0.2, e.raggio2 + 0.3, t); D.scritta(ctx, '?', W * 0.5, H * 0.26, k, { dim: 200, colore: '#FFFFFF', glow: 'rgba(140,190,255,0.8)' }); }
  if (q.o.cta) D.commenti(ctx, t, e.scrivilo - 0.3);
  // il luogo e l'anno, il titolo, la linea del tempo
  for (const [a, b, l, an] of DIDA) if (t > a - 0.05 && t < b + 0.05) D.didascalia(ctx, t, l, an, a, b);
  D.titolo(ctx, t, e.nikola - 0.15, e.ny - 0.25);
  if (!q.o.nascondiTempo) { const { anno, alfa } = annoA(t); D.lineaTempo(ctx, anno, alfa * (1 - sm(e.fine - 1.2, e.fine - 0.6, t))); }
  if (!window.__nosub) D.sottotitolo(ctx, t, WORDS, { y: H * 0.66 });   // __nosub: il fotogramma senza sottotitolo (per rimontare i tagli)
  if (t > e.fine - 0.6) { ctx.fillStyle = `rgba(0,0,0,${sm(e.fine - 0.6, e.fine, t)})`; ctx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ prova a vuoto (render.mjs --secco): la logica senza disegnare il 3D
let PROVA = null;
window.__prova = (t) => {
  try {
    if (!PROVA) { PROVA = document.createElement('canvas'); PROVA.width = W; PROVA.height = H; }
    const q = scena(t); camera(q, t); if ([...cam.position.toArray(), cam.fov].some((x) => !Number.isFinite(x))) throw new Error('camera non valida');
    post(PROVA.getContext('2d'), t, q);
    for (const [n, p] of Object.entries(P)) { if (!p.g.parent || !p.g.visible) continue; p.testa.updateMatrixWorld(true); const h = V().setFromMatrixPosition(p.testa.matrixWorld), sc = V(); p.testa.matrixWorld.decompose(V(), new THREE.Quaternion(), sc);
      const d = cam.position.distanceTo(h), lim = p.S.R * Math.max(sc.x, sc.y) * 1.12 + 0.05; if (d < lim) return `camera dentro la testa di ${n}: ${d.toFixed(3)} < ${lim.toFixed(3)}`; }
    return null;
  } catch (err) { return String((err && err.stack) || err).slice(0, 400); }
};

const ESPOK = 0.72;                                               // v2: coi materiali morbidi la scena è più chiara di quella a gradini
const AO = {};                                                    // la forza dell'occlusione ambientale per set (1 se non c'è)
const ESPO = { smiljan: 1.15, stanza: 1.1, porto: 1.0, lab: 1.0, corridoio: 1.15, citta: 1.2, ufficio: 1.05, torre: 1.0, parco: 1.0, camera: 1.05, cielo: 1.0, edicola: 1.0, corte: 1.0, finale: 1.2 };
M.film({
  fonts: [font(118, 800, 'Sub'), font(60, 700, 'Sub'), font(60, 900, 'Sub')],
  samples: 1, shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaGradini([40, 70, 120, 190, 255]); impostaAmbiente(G.ENV); eventi();
    cam = G.camera(45, 0.03, 400);
    S.smiljan = await setSmiljan(); S.stanza = await setStanza(); S.porto = await setPorto(); S.lab = await setLab(); S.corridoio = await setCorridoio();
    S.citta = await setCitta(); S.ufficio = await setUfficio(); S.torre = await setTorre(); S.parco = await setParco(); S.camera = await setCamera();
    S.cielo = await setCielo(); S.edicola = await setEdicola(); S.corte = await setCorte(); S.finale = await setFinale();
    // la coperta sopra Tesla morto (nel letto della stanza d'albergo): una forma morbida sul corpo, lascia fuori la testa
    { const cop = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.66), MT.stoffa('#D8D2C2', { scala: 6 })); m.position.set(0, 0.0, 0.0); cop.add(m); cop.add(orlo(m, 0.008));
      cop.position.set(-1.5, 0.585, -0.8); cop.rotation.x = 0.16; S.camera.scene.add(cop); S.camera.coperta = cop; }
    for (const [n, base] of Object.entries(NOMI)) P[n] = await pupazzo(base);
    inquadrature();
    console.error('INQUADRATURE ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
  },
  draw(ctx, u, t) {
    if (window.__catalogoOn && CATALOGO) {
      const r = CATALOGO.righe; cam.position.set(0.2, 1.2 + r * 0.9, 2.6 + r * 0.6); cam.lookAt(0, 0.4, -(r - 1) * 0.75); cam.fov = 50; cam.aspect = W / H; cam.updateProjectionMatrix();
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.R.toneMappingExposure = 0.9;
      G.renderSet(ctx, { scene: CATALOGO.scene, camera: cam, bloom: 0.3, bloomThreshold: 1.0, bloomRadius: 0.4, ao: 1.0, update() {} }, t, u, {});
      return;
    }
    const q = scena(t); if (window.__cam) Object.assign(q, { cam: window.__cam.p, look: window.__cam.l, fov: window.__cam.f }); camera(q, t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = (ESPO[q.set] ?? 1.0) * (window.__espoK ?? ESPOK);
    G.renderSet(ctx, { scene: S[q.set].scene, camera: cam, bloom: 0.55, bloomThreshold: 1.0, bloomRadius: 0.5, ao: window.__noao ? 0 : (AO[q.set] ?? 1.0), tono: window.__nograde ? null : { ombre: '#182230', luci: '#FFE4C0', forza: 0.12, grana: 0.04, ...(TONO[q.set] || {}) }, update() {} }, t, u, {});
    post(ctx, t, q);
  },
});
