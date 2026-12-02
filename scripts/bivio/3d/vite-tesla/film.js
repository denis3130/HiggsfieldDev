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
async function m3(nome, o = {}) { const g = await modello(nome, { spessore: o.spessore ?? 0.006, colore: o.colore ?? null, ombra: o.ombra ?? true }); return g; }
function tinta(g, col) { g.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshToonMaterial) { o.material = o.material.clone(); o.material.color.set(col); } }); return g; }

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
  const prato = piano(160, 160, toon('#34442F')); sc.add(prato);
  const casa = new THREE.Group(); casa.add(await m3('casa_muri', { spessore: 0.012 }), await m3('casa_tetto', { spessore: 0.012 })); sc.add(casa);
  const finestre = []; for (const x of [-0.7, 0.7]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.56), luce('#FFC46E', 1.8)); f.position.set(x, 1.0, 0.95); casa.add(f); finestre.push(f); }
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.08, 0.05), toon('#4A2E1E')); porta.position.set(0, 0.55, 0.97); casa.add(porta);
  const chiesa = new THREE.Group(); chiesa.add(await m3('chiesa_muri', { spessore: 0.014 }), await m3('chiesa_tetto', { spessore: 0.014 })); chiesa.position.set(-7.5, 0, -7); chiesa.rotation.y = 0.45; sc.add(chiesa);
  for (const [x, z, s] of [[4.2, -2.5, 1.2], [6.5, 1.8, 1.0], [-3.4, 3.2, 1.1], [9, -8, 1.4], [-11, -2, 1.3], [2.5, -9, 1.2]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(s); sc.add(a); }
  // la staccionata
  for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), toon('#5A4030')); p.position.set(-3.2 + i * 0.5, 0.27, 2.6); sc.add(p); }
  { const s = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.05, 0.04), toon('#5A4030')); s.position.set(0.05, 0.42, 2.6); sc.add(s); }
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
  const lampo = new THREE.DirectionalLight(0xDDE6FF, 0); lampo.position.set(1.2, 3, -6); sc.add(lampo);
  const LAMPI = [[5.3, 0.25], [e.tempesta - 0.05, 0.4], [9.2, 0.2]];
  function update(t) {
    let f = 0; for (const [a, d] of LAMPI) if (t >= a && t < a + d) { const x = (t - a) / d; f = Math.max(f, (x < 0.15 ? 1 : 1 - x)); }
    lampo.intensity = f * 3.5; fuori.material.color.set(0x1A2340).lerp(new THREE.Color(0xEEF3FF), f);
    const calda = sm(e.luce - 0.3, e.luce + 0.8, t);                  // «Della luce»: la lampada scalda la stanza
    lampL.intensity = 2.2 + 2.6 * calda + 0.15 * Math.sin(t * 13); fiamma.scale.set(1 + 0.4 * calda, 1.6 + 0.8 * calda, 1 + 0.4 * calda);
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
  const mare = piano(260, 260, toon('#4C6476')); mare.position.y = -0.35; sc.add(mare);
  const molo = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 7), toon('#FFFFFF', legno('#7A5A3C', 16))); molo.position.set(0, -0.15, 3.5); molo.receiveShadow = true; sc.add(molo);
  for (let i = 0; i < 20; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 10), toon('#4E3A28')); p.position.set(-19 + i * 2, -0.3, 0.05); sc.add(p); }
  const nave = new THREE.Group(); nave.add(await m3('nave_scafo', { spessore: 0.02 }), await m3('nave_ponte', { spessore: 0.015 }), await m3('nave_ciminiere', { spessore: 0.015 }));
  nave.rotation.y = PI / 2; nave.position.set(-1.5, -0.35, -1.7); sc.add(nave);
  const fumo = particelle(60, '#B9B2A8', 0.35); fumo.material = new THREE.MeshToonMaterial({ color: 0xA8A29A, transparent: true, opacity: 0.55 }); sc.add(fumo);
  // la passerella dalla nave al molo
  const pass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 2.6), toon('#8A6A48')); pass.position.set(1.6, 0.62, 0.55); pass.rotation.x = 0.46; pass.castShadow = true; sc.add(pass);
  for (const [x, z, s] of [[5, 4.2, 1], [5.6, 4.6, 0.8], [-6, 5, 1.1], [-5.2, 4.4, 0.9], [8, 3, 1]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.5 * s, 0.5 * s), toon('#8C6A44')); b.position.set(x, 0.25 * s, z); b.castShadow = true; sc.add(b); sc.add(orlo(b, 0.008)); }
  for (const [x, z] of [[-3.5, 5.6], [3.6, 5.8]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 16), toon('#6A4A30')); b.position.set(x, 0.27, z); sc.add(b); }
  for (const x of [-9, 11]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0, 6.6); l.rotation.y = PI; sc.add(l); }
  const valigia = await m3('valigia', { colore: '#6B4A2E', spessore: 0.005 }); valigia.scale.setScalar(0.75); sc.add(valigia);
  sc.add(new THREE.HemisphereLight(0xFFF0D8, 0x5A4A3A, 1.0));
  const sole = new THREE.DirectionalLight(0xFFE2B0, 2.0); sole.position.set(10, 14, 12); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sc.add(sole);
  function update(t) { fumo.aggiorna((i) => { const k = ((t * 0.18 + rg(i)) % 1); const x0 = i % 2 ? -3.3 : -1.3; return [V(x0 + k * 3.0, 3.6 + k * 5.5, -1.7 + (rg(i + 3) - 0.5) * 0.7), 0.4 + k * 1.5]; }); }
  return { scene: sc, update, valigia, nave };
}

async function setLab() {                                              // l'officina di Edison: dinamo, banchi, lampadine
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0A0807);
  const mat = tela(512, 512, (c, w2, h2) => D.mattoni(c, w2, h2, '#7A4232'));
  const st = stanza(sc, { w: 11, d: 7, h: 3.6, texMuri: mat, texPav: legno('#4E3828', 14) });
  st.g.children.forEach((m) => { if (m.material.map) { m.material.map = m.material.map.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(4, 1.5); } });
  for (const x of [-3.5, 0, 3.5]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), luce('#FFE9C0', 0.85)); f.position.set(x, 2.6, -3.43); sc.add(f); }
  const dinamo = [];
  for (const [x, z, r] of [[-1.0, -0.9, 0.2], [-3.4, -1.6, 0.5], [2.8, -2.0, -0.4]]) {
    const d = new THREE.Group(); d.add(await m3('dinamo', { spessore: 0.005 }), await m3('dinamo_rame', { spessore: 0.003 })); d.position.set(x, 0, z); d.rotation.y = r; d.scale.setScalar(1.6);
    const ruota = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), toon('#C8A060')); ruota.rotation.x = PI / 2; ruota.position.set(0, 0.13, 0.2); d.add(ruota);
    const raggio = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.035), toon('#3A2A1A')); raggio.position.copy(ruota.position).add(V(0, 0, 0.003)); d.add(raggio);
    d.userData.raggio = raggio; sc.add(d); dinamo.push(d);
  }
  for (const [x, z, w2] of [[1.6, -0.4, 2.2], [-4.2, 0.6, 1.6], [4.2, 0.8, 1.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, 0.08, 0.7), toon('#5E3E26')); b.position.set(x, 0.62, z); b.castShadow = true; sc.add(b); sc.add(orlo(b, 0.006));
    for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.6), toon('#4A3020')); g.position.set(x + s * (w2 / 2 - 0.1), 0.3, z); sc.add(g); }
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.12 + 0.1 * rg(i + x), 0.08 + 0.1 * rg(i + z), 0.12), toon(['#3A3B44', '#8A6A3A', '#5A5A62', '#B8743A'][i])); o.position.set(x - w2 / 2 + 0.3 + i * (w2 - 0.6) / 3, 0.7 + 0.05, z); sc.add(o); } }
  // le lampadine appese: filo, vetro, filamento acceso
  const bulbi = [];
  for (let i = 0; i < 9; i++) { const x = -4 + i, z = -1.2 + (i % 2) * 1.4, y = 2.25 + (i % 3) * 0.1;
    const filo = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 3.6 - y, 4), toon('#1A1A1A')); filo.position.set(x, y + (3.6 - y) / 2, z); sc.add(filo);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), luce('#FFD9A0', 1.2)); b.scale.set(1, 1.3, 1); b.position.set(x, y - 0.05, z); sc.add(b); bulbi.push(b); }
  const scintille = particelle(40, '#FFE6A0', 0.012); sc.add(scintille);
  sc.add(new THREE.HemisphereLight(0xFFE2C0, 0x2A1E16, 0.8));
  const sole = new THREE.DirectionalLight(0xFFE8C8, 1.4); sole.position.set(0, 6, -2); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); sc.add(sole);
  const caldo = new THREE.PointLight(0xFFC880, 1.5, 12, 1.4); caldo.position.set(0, 2.2, -0.2); sc.add(caldo);
  function update(t) {
    const acc = sm(e.riusci - 0.1, e.riusci + 0.5, t);
    for (const [i, b] of bulbi.entries()) b.material.color.set('#FFD9A0').multiplyScalar(1.0 + 2.8 * acc + 0.25 * Math.sin(t * 20 + i));
    caldo.intensity = 1.5 + 3.5 * acc;
    for (const d of dinamo) d.userData.raggio.rotation.z = t * (2 + 40 * acc);
    const lavora = t > e.edison && t < e.riusci + 0.2;
    scintille.visible = lavora;
    if (lavora) scintille.aggiorna((i) => { const k = ((t * 2.5 + rg(i)) % 1); const a = rg(i + 7) * 6.28; return [V(-1.0 + Math.cos(a) * k * 0.35, 0.4 + k * 0.4 - k * k * 0.5, -0.6 + Math.sin(a) * k * 0.35), (1 - k) * 1.2]; });
  }
  return { scene: sc, update };
}

async function setCorridoio() {                                        // il corridoio dell'albergo (1900 e 1943)
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x060506);
  const carta_parati = tela(256, 256, (c, w2, h2) => { c.fillStyle = '#6E7A5E'; c.fillRect(0, 0, w2, h2); c.strokeStyle = 'rgba(30,40,20,0.35)'; c.lineWidth = 4; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * 44, 0); c.lineTo(i * 44, h2); c.stroke(); } c.fillStyle = 'rgba(240,220,160,0.18)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc((i % 3) * 88 + 44, Math.floor(i / 3) * 64 + 32, 10, 0, 7); c.fill(); } });
  const L = 22, Wd = 2.4, Hh = 2.6;   // da z = 6 (dietro la camera) a z = -16 (il fondo)
  const pav = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.1, L), toon('#3A2A22')); pav.position.set(0, -0.05, -L / 2 + 6); pav.receiveShadow = true; sc.add(pav);
  const tappeto = new THREE.Mesh(new THREE.PlaneGeometry(1.3, L), toon('#FFFFFF', tela(128, 512, (c, w2, h2) => { c.fillStyle = '#7A1E22'; c.fillRect(0, 0, w2, h2); c.fillStyle = '#C9A24E'; c.fillRect(8, 0, 6, h2); c.fillRect(w2 - 14, 0, 6, h2); for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(w2 / 2, i * 32 + 16, 8, 0, 7); c.fill(); } })));
  tappeto.material.map.repeat.set(1, 6); tappeto.rotation.x = -PI / 2; tappeto.position.set(0, 0.006, -L / 2 + 6); sc.add(tappeto);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, Hh, L), toon('#FFFFFF', carta_parati)); m.material.map = carta_parati.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(8, 1); m.position.set(s * Wd / 2, Hh / 2, -L / 2 + 6); sc.add(m);
    const zoc = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, L), toon('#3A2418')); zoc.position.set(s * (Wd / 2 - 0.01), 0.09, -L / 2 + 6); sc.add(zoc); }
  const sof = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.1, L), toon('#D8D0C0')); sof.position.set(0, Hh + 0.05, -L / 2 + 6); sc.add(sof);
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(Wd, Hh, 0.1), toon('#FFFFFF', carta_parati)); fondo.position.set(0, Hh / 2, -L + 6); sc.add(fondo);
  // le porte: a destra (x > 0) e a sinistra, ogni 3 m; le targhe di due epoche
  const porte = [], targhe = { 1900: [], 1943: [] };
  const NUM = { 1900: [['205', '206'], ['208', '207'], ['211', '210'], ['214', '213'], ['217', '216']], 1943: [['3320', '3321'], ['3322', '3323'], ['3326', '3327'], ['3328', '3329'], ['3330', '3331']] };
  for (let i = 0; i < 5; i++) for (const [j, s] of [[0, -1], [1, 1]]) {
    const z = 0.5 - i * 3.2 - j * 0.6;
    const cern = new THREE.Group(); cern.position.set(s * (Wd / 2 - 0.07), 0, z + 0.4); cern.rotation.y = 0; sc.add(cern);
    const anta = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.75, 0.8), toon('#4A2C1C')); anta.position.set(0, 0.875, -0.4); anta.castShadow = true; cern.add(anta); cern.add(orlo(anta, 0.006));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), toon('#D8B060')); pom.position.set(-s * 0.04, 0.9, -0.72); cern.add(pom);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.86, 0.94), toon('#2E1C12')); cornice.position.set(s * (Wd / 2 - 0.035), 0.93, z); sc.add(cornice);
    for (const ep of [1900, 1943]) { const tx = carta((c, w2, h2) => D.targa(c, w2, h2, NUM[ep][i][j]), 256, 128);
      const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshToonMaterial({ map: tx })); tg.position.set(-s * 0.035, 1.55, -0.4); tg.rotation.y = -s * PI / 2; cern.add(tg); targhe[ep].push({ m: tg, n: NUM[ep][i][j], s }); }
    porte.push({ cern, z, s, n1900: NUM[1900][i][j], n1943: NUM[1943][i][j], pom });
  }
  const p3327 = porte.find((p) => p.n1943 === '3327');
  const cartello = new THREE.Group(); { const tx = carta((c, w2, h2) => D.nonDisturbare(c, w2, h2), 256, 384); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.33), new THREE.MeshToonMaterial({ map: tx, side: THREE.DoubleSide })); m.position.set(0, -0.165, 0); cartello.add(m); }
  cartello.position.set(-p3327.s * 0.07, 0.92, -0.72); cartello.rotation.y = -p3327.s * PI / 2 + 0.55; p3327.cern.add(cartello);   // girato un po' verso chi arriva dal corridoio
  // la croce e la spunta sulle targhe del 1900 (divisibile per tre o no): sopra le porte, disegnate nel film
  const appliques = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), luce('#FFD9A0', 1.6)); a.position.set(s * (Wd / 2 - 0.1), 2.05, 1.9 - i * 3.2); sc.add(a); appliques.push(a); }
  const luci = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xFFCF90, 1.3, 7, 1.5); l.position.set(0, 2.2, 1.0 - i * 4.4); sc.add(l); luci.push(l); }
  sc.add(new THREE.HemisphereLight(0xD8C8A8, 0x201814, 0.45));
  const scatoloni = []; for (let i = 0; i < 6; i++) { const b = await m3('scatolone', { spessore: 0.004 }); b.scale.setScalar(1.3); sc.add(b); scatoloni.push(b); }
  function update(t, ep, o = {}) {
    for (const x of targhe[1900]) x.m.visible = ep === 1900; for (const x of targhe[1943]) x.m.visible = ep === 1943;
    cartello.visible = ep === 1943; cartello.rotation.z = (o.dondola ?? 0) * Math.sin(t * 2.2); cartello.rotation.y = -p3327.s * PI / 2 + 0.55 + (o.dondola ?? 0) * 0.6 * Math.sin(t * 1.7);
    const fl = o.sfarfalla ? (Math.sin(t * 37) * Math.sin(t * 13) > 0.35 ? 0.25 : 1) : 1;
    const caldo = ep === 1900 ? 1.0 : 0.6;
    luci.forEach((l, i) => { l.intensity = (ep === 1900 ? 1.6 : 0.9) * (i === 1 ? fl : 1); l.color.set(ep === 1900 ? 0xFFCF90 : 0xE8E0C8); });
    appliques.forEach((a, i) => a.material.color.set(ep === 1900 ? '#FFD9A0' : '#EAE2C8').multiplyScalar(1.6 * caldo * (i % 6 === 1 ? fl : 1)));
    for (const p of porte) p.cern.rotation.y = 0;
    for (const b of scatoloni) b.visible = false;
  }
  return { scene: sc, update, porte, p3327, cartello, scatoloni, Wd };
}

async function setCitta() {                                            // la città di notte che si accende (la corrente alternata)
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x070A16, 25, 90);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#03040A'], [0.5, '#0A1028'], [0.7, '#1A1A34'], [1, '#05060A']], { stelle: 400, seme: 4 })), 120, 90));
  const terra = piano(200, 200, toon('#14161C')); sc.add(terra);
  const palazzi = [], TFIN = Array.from({ length: 8 }, (_, k) => tela(256, 512, (c, w2, hh) => D.finestre(c, w2, hh, 4, 10, k * 31)));
  for (let i = 0; i < 110; i++) {
    const gx = (i % 11) - 5, gz = Math.floor(i / 11); if (gx === 0 && gz < 2) continue;
    const h2 = 1.5 + 4.5 * rg(i + 3) * (0.5 + gz / 14), x = gx * 3.2 + (rg(i) - 0.5) * 0.6, z = -6 - gz * 3.4 + (rg(i + 1) - 0.5) * 0.6;
    const tx = TFIN[i % TFIN.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, h2, 2.2), new THREE.MeshToonMaterial({ color: 0x2A2830, emissive: 0xFFFFFF, emissiveMap: tx, emissiveIntensity: 0 }));
    m.position.set(x, h2 / 2, z); sc.add(m); palazzi.push({ m, d: Math.hypot(x, z + 2) });
  }
  const centrale = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), toon('#5A4038')); b.position.y = 1.2; centrale.add(b); centrale.add(orlo(b, 0.012));
    for (const x of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 3.6, 12), toon('#4A3430')); c.position.set(x, 3.6, -0.6); centrale.add(c); } }
  centrale.position.set(0, 0, -1.5); sc.add(centrale);
  const scintilla = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), luce('#A8D4FF', 3)); scintilla.position.set(0, 2.8, -1.5); sc.add(scintilla);
  const collina = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 16, 0, PI * 2, 0, PI / 2), toon('#1A1C22')); collina.scale.set(1, 0.35, 1); collina.position.set(-7, 0, 9); sc.add(collina);
  sc.add(new THREE.HemisphereLight(0x3A4A80, 0x08080C, 0.6));
  const luna = new THREE.DirectionalLight(0x8FA6E0, 0.6); luna.position.set(-10, 16, 10); sc.add(luna);
  function update(t) {
    const t0 = e.corrente - 0.3, v = 9;                                  // l'onda di luce parte dalla centrale
    for (const p of palazzi) p.m.material.emissiveIntensity = 1.3 * sm(t0 + p.d / v, t0 + p.d / v + 0.35, t);
    scintilla.visible = t > t0 - 0.2; scintilla.scale.setScalar(1 + 0.3 * Math.sin(t * 30));
  }
  return { scene: sc, update };
}

async function setUfficio() {                                          // l'ufficio di Westinghouse: il contratto strappato
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x070605);
  const st = stanza(sc, { w: 6.5, d: 5, h: 2.8, texMuri: legno('#5A3A26', 6), texPav: legno('#3E2A1E', 12) });
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), luce('#FFF2D8', 0.9)); fin.position.set(-1.6, 1.55, -2.43); sc.add(fin);
  for (const [w2, h2, x, y] of [[1.74, 0.08, -1.6, 2.32], [1.74, 0.08, -1.6, 0.78], [0.08, 1.6, -2.45, 1.55], [0.08, 1.6, -0.75, 1.55], [0.05, 1.5, -1.6, 1.55]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.08), toon('#2E1E14')); b.position.set(x, y, -2.4); sc.add(b); }
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.35), toon('#3A2418')); l.position.set(1.7, 0.4 + i * 0.5, -2.3); sc.add(l);
    for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3 + 0.1 * rg(i * 9 + k), 0.25), toon(['#7A2A24', '#2A4A6A', '#6A5A2A', '#3A5A3A'][(i + k) % 4])); b.position.set(1.05 + k * 0.16, 0.42 + i * 0.5 + b.geometry.parameters.height / 2, -2.25); sc.add(b); } }
  const scr = await m3('scrivania', { spessore: 0.006 }); scr.scale.set(1.5, 1.4, 1.4); scr.position.set(0, 0, -0.7); sc.add(scr);
  const sedia = await m3('sedia', { spessore: 0.004 }); sedia.position.set(0, 0, -1.35); sc.add(sedia);
  const lampada = await m3('lampada', { spessore: 0.003 }); lampada.position.set(0.55, 0.62, -0.75); sc.add(lampada);
  // il contratto: due metà (sinistra e destra della stessa tela) che si separano
  const tx = carta((c, w2, h2) => D.contratto(c, w2, h2), 512, 680), meta = [];
  for (const s of [0, 1]) { const t2 = tx.clone(); t2.needsUpdate = true; t2.repeat.set(0.5, 1); t2.offset.set(s * 0.5, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.4), new THREE.MeshToonMaterial({ map: t2, side: THREE.DoubleSide })); sc.add(m); meta.push(m); }
  sc.add(new THREE.HemisphereLight(0xFFE8C8, 0x2A1C12, 0.75));
  const sole = new THREE.DirectionalLight(0xFFF0D8, 1.6); sole.position.set(-3, 4, -4); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); sc.add(sole);
  const fill = new THREE.PointLight(0xFFD8A8, 1.2, 9, 1.5); fill.position.set(1.5, 2.2, 2.0); sc.add(fill);
  return { scene: sc, update() {}, meta };
}

async function setTorre() {                                            // Wardenclyffe, Long Island: la torre (1901) e la dinamite (1917)
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xB8C4CC, 40, 160);
  const c1901 = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#5D86B8'], [0.6, '#BFD3E2'], [0.68, '#E6E2D4'], [1, '#5A6A4A']], { nuvole: 50, colNuv: 'rgba(255,255,255,0.35)', seme: 6 })), 130, 100);
  const c1917 = fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#3E434C'], [0.6, '#8A8E92'], [0.68, '#A6A6A0'], [1, '#3A3E36']], { nuvole: 70, colNuv: 'rgba(60,62,70,0.35)', seme: 7 })), 130, 100);
  sc.add(c1901, c1917);
  const prato = piano(300, 300, toon('#5B7442')); sc.add(prato);
  const torre = new THREE.Group(); torre.add(await m3('torre', { spessore: 0.03 }), await m3('torre_cupola', { spessore: 0.03 })); sc.add(torre);
  const perno = new THREE.Group(); perno.position.set(-2.8, 0, 0); sc.add(perno); perno.add(torre); torre.position.set(2.8, 0, 0);
  const lab = new THREE.Group(); { const tx = tela(512, 512, (c, w2, h2) => D.mattoni(c, w2, h2, '#8A4A36')); tx.repeat.set(3, 1.5);
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 8), toon('#FFFFFF', tx)); b.position.y = 2.5; b.castShadow = true; lab.add(b); lab.add(orlo(b, 0.03));
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.4, 8.6), toon('#3A3A40')); t2.position.y = 5.2; lab.add(t2);
    const cam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 9, 16), toon('#7A4232')); cam2.position.set(3, 7, 1); lab.add(cam2);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), toon('#2A3240')); f.position.set(-4.4 + i * 2.2, 2.8, 4.01); lab.add(f); } }
  lab.position.set(16, 0, -14); lab.rotation.y = -0.35; sc.add(lab);
  for (const [x, z] of [[-18, -10], [-24, 6], [28, 10], [-30, -28], [34, -20]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(2.2); sc.add(a); }
  const archi = []; for (let i = 0; i < 6; i++) { const a = new THREE.Group(); sc.add(a); archi.push(a); }
  const esplosione = particelle(70, '#FFB050', 0.5), fumo = particelle(80, '#8A8580', 0.8); fumo.material = new THREE.MeshToonMaterial({ color: 0x77736E, transparent: true, opacity: 0.85 }); sc.add(esplosione, fumo);
  const detonatore = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.3), toon('#7A3A22')); b.position.y = 0.15; detonatore.add(b); detonatore.add(orlo(b, 0.006));
    const asta = new THREE.Group(); asta.position.y = 0.3; detonatore.add(asta); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), toon('#2A2A2E')); s.position.y = 0.15; asta.add(s);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), toon('#2A2A2E')); m.position.y = 0.3; asta.add(m); detonatore.userData.asta = asta; }
  detonatore.position.set(9.0, 0, 13.0); sc.add(detonatore);
  const filo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(9, 0.05, 13), V(5, 0.05, 8), V(1, 0.05, 2), V(0, 0.05, 0)]), 40, 0.015, 4), toon('#1A1A1A')); sc.add(filo);
  const hemi = new THREE.HemisphereLight(0xDCE8F4, 0x4A5A38, 1.0); sc.add(hemi);
  const sole = new THREE.DirectionalLight(0xFFF4E0, 2.0); sole.position.set(20, 30, 18); sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); Object.assign(sole.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 100 }); sc.add(sole);
  const botto = new THREE.PointLight(0xFFA040, 0, 60, 1.2); botto.position.set(0, 2, 0); sc.add(botto);
  function update(t, anno) {
    const v = anno === 1917; c1901.visible = !v; c1917.visible = v; prato.material.color.set(v ? '#56603E' : '#5B7442');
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
  const prato = piano(120, 120, toon('#58704A')); sc.add(prato);
  const viale = new THREE.Mesh(new THREE.PlaneGeometry(4, 60), toon('#B8AA90')); viale.rotation.x = -PI / 2; viale.position.set(0, 0.01, -10); sc.add(viale);
  const piazza = new THREE.Mesh(new THREE.CircleGeometry(5, 40), toon('#C2B49A')); piazza.rotation.x = -PI / 2; piazza.position.set(0, 0.012, 0); sc.add(piazza);
  for (const [x, z, r] of [[0, -1.6, 0], [-3.2, -0.4, 0.5], [3.2, -0.4, -0.5]]) { const p = await m3('panchina', { spessore: 0.005 }); p.position.set(x, 0, z); p.rotation.y = r; p.scale.setScalar(1.2); sc.add(p); }
  for (const [x, z, s] of [[-6, -5, 1.5], [6, -5, 1.6], [-7, 3, 1.4], [7.5, 2, 1.5], [-4, -12, 1.7], [5, -14, 1.8]]) { const a = new THREE.Group(); a.add(await m3('albero', { spessore: 0.02 }), await m3('albero_tronco', { spessore: 0.01 })); a.position.set(x, 0, z); a.scale.setScalar(s); sc.add(a); }
  for (const [x, z] of [[-2.2, -3], [2.2, -3]]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0, z); sc.add(l); }
  const geoP = await m3('piccione', { spessore: 0.003 }), geoV = await m3('piccione_volo', { spessore: 0.003 });
  const piccioni = [];
  for (let i = 0; i < 22; i++) { const p = geoP.clone(); const a = rg(i) * PI * 2, r = 0.7 + 2.4 * rg(i + 2); p.position.set(Math.cos(a) * r, 0, -0.6 + Math.sin(a) * r * 0.8); p.rotation.y = rg(i + 4) * PI * 2; p.scale.setScalar(1.15); tinta(p, ['#8C909A', '#7A7E88', '#9A9EA6', '#6E727C'][i % 4]); sc.add(p); piccioni.push(p); }
  const bianca = tinta(geoP.clone(), '#F4F4F0'), biancaVolo = tinta(geoV.clone(), '#F4F4F0'); bianca.scale.setScalar(1.25); biancaVolo.scale.setScalar(1.25); sc.add(bianca, biancaVolo);
  const semi = particelle(30, '#E8D8A8', 0.008); sc.add(semi);
  sc.add(new THREE.HemisphereLight(0xE8ECF0, 0x5A6A48, 1.15));
  const sole = new THREE.DirectionalLight(0xFFF6E8, 1.3); sole.position.set(-8, 14, 10); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); sc.add(sole);
  function update(t) {
    piccioni.forEach((p, i) => { const b = Math.max(0, Math.sin(t * (3 + rg(i) * 2) + i)); p.rotation.x = 0.5 * b * b; p.position.y = 0; });
  }
  return { scene: sc, update, bianca, biancaVolo, semi, piccioni };
}

async function setCamera() {                                           // la stanza d'albergo di Tesla (1922 e 1943)
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050506);
  const parati = tela(256, 256, (c, w2, h2) => { c.fillStyle = '#A8B49A'; c.fillRect(0, 0, w2, h2); c.fillStyle = 'rgba(70,90,60,0.25)'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse((i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32, 10, 18, 0.5, 0, 7); c.fill(); } });
  parati.repeat.set(3, 1.5);
  const st = stanza(sc, { w: 6, d: 4.8, h: 2.7, texMuri: parati, texPav: legno('#4A3424', 12) });
  st.fondo.visible = false;                                            // il muro di fondo rifatto a pezzi, col vano della porta
  for (const [w2, h2, x, y] of [[4.57, 2.7, -0.715, 1.35], [0.58, 2.7, 2.71, 1.35], [0.85, 0.85, 1.995, 2.275]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.12), toon('#FFFFFF', parati)); m.position.set(x, y, -2.4); m.receiveShadow = true; sc.add(m); }
  { const c2 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), toon('#2E2622')); c2.position.set(1.995, 1.0, -3.0); sc.add(c2);
    const l2 = new THREE.PointLight(0xFFD8A0, 0.6, 3, 1.5); l2.position.set(2.0, 1.8, -2.8); sc.add(l2);
    for (const [w2, h2, x, y] of [[0.06, 1.9, 1.54, 0.95], [0.06, 1.9, 2.45, 0.95], [0.97, 0.06, 1.995, 1.88]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.16), toon('#2E1C12')); b.position.set(x, y, -2.36); sc.add(b); } }
  const vetro = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.3), new THREE.MeshBasicMaterial({ color: 0xBFD6EA })); vetro.position.set(0.45, 1.45, -2.33); sc.add(vetro);
  for (const [w2, h2, x, y] of [[1.36, 0.08, 0.45, 2.14], [1.36, 0.1, 0.45, 0.78], [0.08, 1.4, -0.21, 1.45], [0.08, 1.4, 1.11, 1.45], [0.05, 1.3, 0.45, 1.45]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.1), toon('#E8E2D4')); b.position.set(x, y, -2.3); sc.add(b); }
  const davanzale = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.3), toon('#E8E2D4')); davanzale.position.set(0.45, 0.8, -2.2); sc.add(davanzale);
  for (const x of [-0.4, 1.3]) { const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.9, 0.08), toon('#7A2A2E')); t2.position.set(x, 1.4, -2.24); sc.add(t2); }
  const letto = tinta(await m3('letto', { spessore: 0.008 }), '#D8D4C8'); letto.position.set(-1.5, 0, -1.25); letto.rotation.y = PI; letto.scale.set(1.3, 1.1, 1.3); sc.add(letto);
  const lettoVuoto = new THREE.Group(); { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.6), toon('#D8D4C8')); m.position.y = 0.3; lettoVuoto.add(m); lettoVuoto.add(orlo(m, 0.008));
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.3), toon('#F0ECE2')); c2.position.set(0, 0.5, -0.6); lettoVuoto.add(c2);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.08), toon('#5A3A26')); t2.position.set(0, 0.6, -0.82); lettoVuoto.add(t2); }
  lettoVuoto.position.set(-1.5, 0, -1.25); sc.add(lettoVuoto);
  const tavolino = await m3('scrivania', { spessore: 0.006 }); tavolino.scale.set(0.55, 1.0, 0.75); tavolino.position.set(0.45, 0, -1.85); sc.add(tavolino);
  const sedia = await m3('sedia', { spessore: 0.004 }); sedia.position.set(-0.55, 0, -1.6); sedia.rotation.y = 1.85; sc.add(sedia);
  const lamp = await m3('lampada', { spessore: 0.003 }); lamp.position.set(0.7, 0.43, -1.95); sc.add(lamp);
  // la porta sul muro destro (si apre verso dentro)
  const cern = new THREE.Group(); cern.position.set(2.42, 0, -2.36); sc.add(cern);
  const anta = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.82, 0.05), toon('#4A2C1C')); anta.position.set(-0.425, 0.91, 0); cern.add(anta); cern.add(orlo(anta, 0.006));
  const geoP = await m3('piccione', { spessore: 0.003 }); const bianca = tinta(geoP, '#F4F4F0'); bianca.scale.setScalar(1.2); sc.add(bianca);
  const occhi = []; for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), luce('#FFFFFF', 6)); bianca.add(o); o.position.set(s * 0.02, 0.105, 0.065); occhi.push(o); }
  const lampoBianco = new THREE.PointLight(0xFFFFFF, 0, 12, 1.2); sc.add(lampoBianco);
  const hemi = new THREE.HemisphereLight(0xE8ECF0, 0x3A3024, 0.8); sc.add(hemi);
  const sole = new THREE.DirectionalLight(0xFFF4E0, 1.4); sole.position.set(0.9, 3, -6); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); sc.add(sole);
  const lampL = new THREE.PointLight(0xFFB868, 0, 6, 1.5); lampL.position.set(0.7, 0.9, -1.7); sc.add(lampL);
  function update(t, modo) {
    const notte = modo === 'notte', mattina = modo === '1943';
    vetro.material.color.set(notte ? 0x101830 : mattina ? 0x8E98A6 : 0xBFD6EA);
    hemi.intensity = notte ? 0.25 : mattina ? 0.55 : 0.85; sole.intensity = notte ? 0.15 : mattina ? 0.7 : 1.4; sole.color.set(mattina ? 0xC8D0DC : 0xFFF4E0);
    lampL.intensity = notte ? 1.8 : 0;
    letto.visible = false; lettoVuoto.visible = true; cern.rotation.y = 0; lampoBianco.intensity = 0; occhi.forEach((o) => { o.scale.setScalar(1); });
  }
  return { scene: sc, update, bianca, occhi, lampoBianco, cern, letto, lettoVuoto };
}

async function setCielo() {                                            // il raggio immaginato: gli aerei abbattuti
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0x7A8AA8, 40, 180);
  sc.add(fondale(tela(2048, 1024, (c, w2, h2) => cielo(c, w2, h2, [[0, '#2A3A66'], [0.55, '#7A92B8'], [0.7, '#B8C4D4'], [1, '#2A3040']], { nuvole: 60, colNuv: 'rgba(255,255,255,0.3)', seme: 12 })), 140, 110));
  const terra = piano(400, 400, toon('#3E4A3A')); sc.add(terra);
  const collina = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16, 0, PI * 2, 0, PI / 2), toon('#4A5640')); collina.scale.set(1, 0.3, 1); collina.position.set(0, 0, 0); sc.add(collina);
  const emett = await m3('bobina', { spessore: 0.01 }); emett.scale.setScalar(2.4); emett.position.set(0, 2.8, 0); sc.add(emett);
  const geo = (await m3('biplano', { spessore: 0.012 })).children[0].geometry;
  const N = 36, aerei = new THREE.InstancedMesh(geo, toon('#5E5640'), N); aerei.frustumCulled = false; sc.add(aerei);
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
  const strada = piano(80, 80, toon('#3E3C40')); sc.add(strada);
  const marc = new THREE.Mesh(new THREE.BoxGeometry(40, 0.15, 4), toon('#9A948A')); marc.position.set(0, 0.075, -2); marc.receiveShadow = true; sc.add(marc);
  for (let i = 0; i < 9; i++) { const h2 = 6 + 6 * rg(i + 30); const tx = tela(256, 512, (c, w2, hh) => { c.fillStyle = ['#7A5A48', '#8A7A68', '#6A6470', '#7A6A5A'][i % 4]; c.fillRect(0, 0, w2, hh); for (let r = 0; r < 10; r++) for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(30,34,44,0.85)'; c.fillRect(20 + k * 60, 20 + r * 50, 34, 34); } });
    tx.repeat.set(1, h2 / 10); const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, h2, 3), toon('#FFFFFF', tx)); b.position.set(-17 + i * 4.3, h2 / 2, -6); sc.add(b); }
  const chiosco = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 1.2), toon('#2E5A3E')); b.position.y = 0.85; chiosco.add(b); chiosco.add(orlo(b, 0.01));
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.6), toon('#1E3A28')); t2.position.y = 1.78; chiosco.add(t2);
    const tx = carta((c, w2, h2) => D.giornale(c, w2, h2), 1024, 1400); const g = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.7), new THREE.MeshBasicMaterial({ map: tx })); g.material.color.setScalar(0.92); g.position.set(0, 1.05, 0.61); chiosco.add(g);
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06 + 0.04 * i, 0.32), toon('#E8E2D2')); p.position.set(-0.6 + i * 0.6, 0.4, 0.78); chiosco.add(p); } }
  chiosco.position.set(0, 0.15, -2.2); sc.add(chiosco);
  for (const x of [-5, 5]) { const l = await m3('lampione', { spessore: 0.012 }); l.position.set(x, 0.15, -0.8); l.rotation.y = PI; sc.add(l); }
  sc.add(new THREE.HemisphereLight(0xE8E4DC, 0x3A3630, 1.1));
  const sole = new THREE.DirectionalLight(0xFFF2DC, 1.5); sole.position.set(6, 12, 10); sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); Object.assign(sole.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sc.add(sole);
  return { scene: sc, update() {} };
}

async function setCorte() {                                            // la Corte Suprema, 1943
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x07070A);
  const marmo = tela(256, 256, (c, w2, h2) => { c.fillStyle = '#D8D4CC'; c.fillRect(0, 0, w2, h2); c.fillStyle = '#B8B2A8'; c.fillRect(0, 0, w2 / 2, h2 / 2); c.fillRect(w2 / 2, h2 / 2, w2 / 2, h2 / 2); }); marmo.repeat.set(8, 8);
  const st = stanza(sc, { w: 12, d: 8, h: 5.5, muri: '#E2DCCE', texPav: marmo, soffitto: '#E8E2D6' });
  const tenda = new THREE.Mesh(new THREE.BoxGeometry(7, 4.4, 0.1), toon('#7A1E22')); tenda.position.set(0, 2.6, -3.85); sc.add(tenda);
  for (let i = 0; i < 6; i++) { const c = tornio([[0.32, 0], [0.3, 0.2], [0.26, 0.25], [0.24, 5.0], [0.3, 5.1], [0.34, 5.3]], '#EAE4D8', { spessore: 0.008, seg: 24 }); c.position.set(-5 + i * 2, 0, -3.5 + (i === 0 || i === 5 ? 0 : 0.0)); if (i === 2 || i === 3) continue; sc.add(c); }
  const pedana = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.5, 2.2), toon('#4A2E1E')); pedana.position.set(0, 0.25, -2.6); sc.add(pedana);
  const banco = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.0, 0.6), toon('#5A3622')); banco.position.set(0, 1.0, -1.9); banco.castShadow = true; sc.add(banco); sc.add(orlo(banco, 0.01));
  const sedie = []; for (const x of [-1.8, 0, 1.8]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.12), toon('#2A1A12')); s.position.set(x, 1.2, -3.2); sc.add(s); sedie.push(s); }
  const leggio = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), toon('#4A2E1E')); b.position.y = 0.5; leggio.add(b); } leggio.position.set(-1.25, 0, 0.9); sc.add(leggio);
  const tMarconi = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'MARCONI', numero: 'N. 763.772' }), 512, 700);
  const tMarconiNo = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'MARCONI', numero: 'N. 763.772', timbro: 'ANNULLATO' }), 512, 700);
  const tTesla = carta((c, w2, h2) => D.brevetto(c, w2, h2, { titolo: 'BREVETTO', nome: 'TESLA', numero: 'N. 645.576' }), 512, 700);
  const docM = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.16), new THREE.MeshToonMaterial({ map: tMarconi })); docM.position.set(-1.25, 1.45, 0.92); docM.rotation.set(-0.2, 0.25, 0); sc.add(docM);
  const docT = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.85), new THREE.MeshToonMaterial({ map: tTesla, side: THREE.DoubleSide })); sc.add(docT);
  const martello = new THREE.Group(); { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), toon('#3A2418')); m.rotation.z = PI / 2; martello.add(m); const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 8), toon('#3A2418')); h2.position.y = -0.12; martello.add(h2); } sc.add(martello);
  sc.add(new THREE.HemisphereLight(0xE8ECF4, 0x4A4038, 0.95));
  const luce1 = new THREE.DirectionalLight(0xF4F6FF, 1.6); luce1.position.set(-4, 8, 6); luce1.castShadow = true; luce1.shadow.mapSize.set(1024, 1024); Object.assign(luce1.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sc.add(luce1);
  function update(t) { docM.material.map = t > e.torto ? tMarconiNo : tMarconi; }
  return { scene: sc, update, docT, martello };
}

async function setFinale() {                                           // il laboratorio coi fulmini (la copertina e la fine)
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020205);
  const st = stanza(sc, { w: 12, d: 9, h: 6, muri: '#2A2830', pav: '#1E1C22', soffitto: '#1A1820' });
  const bob = await m3('bobina', { spessore: 0.012 }); bob.scale.setScalar(2.0); bob.position.set(-1.8, 0, -2.2); sc.add(bob);
  const sedia = await m3('sedia', { spessore: 0.004 }); sedia.position.set(1.6, 0, -0.6); sedia.rotation.y = -0.5; sc.add(sedia);
  const libro = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.1), toon('#6A2A24')); sc.add(libro);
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
  }, { monete: true });
  // 4 · l'officina: Edison promette i 50.000 dollari, Tesla lavora alla dinamo; «ci riuscì»: la dinamo gira, le lampadine si accendono
  sh(tE, tR, 'lab', C_([4.8, 2.6, 5.8], [-0.4, 0.9, -0.8], 50), C_([4.0, 2.3, 5.0], [-0.4, 0.9, -0.8], 48), io, (t) => {
    S.lab.update(t);
    const parla = t > e.edison && t < e.riusci - 1.0;
    sta('edison', S.lab.scene, 0.9, 0, 0.2, -0.9, { faccia: faccia('edison', t, { occhi: 'punto', bocca: parla ? bocca(t, 'aperta', 'sorriso') : 'sorriso', sopracciglia: 'grosse' }),
      braccia: { D: { gomito: [0.1, 0.0, 0.1], mano: [0.18, 0.12 + 0.03 * Math.sin(t * 6), 0.2], forma: 'indice', giro: -1.2 } } });
    const fatto = t > e.riusci;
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
  return { anno, alfa: nascosto ? sm(t0, t0 + 0.4, t) : 1 };
}

// ------------------------------------------------------------------ le cose disegnate sopra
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
  D.sottotitolo(ctx, t, WORDS, { y: H * 0.66 });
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

const ESPO = { smiljan: 1.15, stanza: 1.1, porto: 1.0, lab: 1.0, corridoio: 1.15, citta: 1.2, ufficio: 1.05, torre: 1.0, parco: 1.0, camera: 1.05, cielo: 1.0, edicola: 1.0, corte: 1.0, finale: 1.2 };
M.film({
  fonts: [font(118, 800, 'Sub'), font(60, 700, 'Sub'), font(60, 900, 'Sub')],
  samples: 1, shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaGradini([40, 70, 120, 190, 255]); eventi();
    cam = G.camera(45, 0.03, 400);
    S.smiljan = await setSmiljan(); S.stanza = await setStanza(); S.porto = await setPorto(); S.lab = await setLab(); S.corridoio = await setCorridoio();
    S.citta = await setCitta(); S.ufficio = await setUfficio(); S.torre = await setTorre(); S.parco = await setParco(); S.camera = await setCamera();
    S.cielo = await setCielo(); S.edicola = await setEdicola(); S.corte = await setCorte(); S.finale = await setFinale();
    // la coperta sopra Tesla morto (nel letto della stanza d'albergo): una forma morbida sul corpo, lascia fuori la testa
    { const cop = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.66), toon('#CFC9BA')); m.position.set(0, 0.0, 0.0); cop.add(m); cop.add(orlo(m, 0.008));
      cop.position.set(-1.5, 0.585, -0.8); cop.rotation.x = 0.16; S.camera.scene.add(cop); S.camera.coperta = cop; }
    for (const [n, base] of Object.entries(NOMI)) P[n] = await pupazzo(base);
    inquadrature();
    console.error('INQUADRATURE ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
  },
  draw(ctx, u, t) {
    const q = scena(t); if (window.__cam) Object.assign(q, { cam: window.__cam.p, look: window.__cam.l, fov: window.__cam.f }); camera(q, t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = ESPO[q.set] ?? 1.0;
    G.renderSet(ctx, { scene: S[q.set].scene, camera: cam, bloom: 0.55, bloomThreshold: 1.0, bloomRadius: 0.5, update() {} }, t, u, {});
    post(ctx, t, q);
  },
});
