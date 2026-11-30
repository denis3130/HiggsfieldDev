// luoghi.js: i set dell'episodio 1 del taxi, di notte nello stile del video B (ambienti 3D veri e pieni, luci calde, lampadine).
//   fiera()   la fiera (autoscontri, ruota panoramica, punching ball, tiro a segno, cerchietti, l'arco con l'orologio) e fuori il
//             posteggio dei taxi sulla strada. Dentro z < 0, l'arco a z = 0, il marciapiede e la strada a z > 0.
//   citta()   la via della casa vacanze: la strada lungo z (si va verso +z sulla corsia di destra, x < 0), la casa a sinistra (x > 5).
//   camera()  la camera da letto del vecchio tassista.
// Ogni set: { scene, update(t, st) }; la camera è del film. Tutto quello che si muove ha una maniglia nell'oggetto restituito.
import * as THREE from 'three';
import { toon, contorno } from '../../taxi-scheda/sets/pupazzo.js';
import { modello, tornio, scatola } from './modelli.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
export function tela(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); fn(c, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const luce = (colore, k = 2.4) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colore) }); m.color.multiplyScalar(k); return m; };
// il fondale: un cilindro grande con il cielo dipinto (si gira con la camera senza deformarsi)
function fondale(tex, r = 90, h = 70, y0 = null) {
  if (y0 === null) y0 = -0.3 * h;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.position.y = y0 + h / 2; m.renderOrder = -10; return m;
}
function cieloNotte(c, w, h, { luci = true, ruota = false, sera = false } = {}) {
  const g = c.createLinearGradient(0, 0, 0, h);
  if (sera) { g.addColorStop(0, '#1B1640'); g.addColorStop(0.45, '#57306A'); g.addColorStop(0.62, '#C0566A'); g.addColorStop(0.7, '#F08A5D'); g.addColorStop(1, '#2A1A2E'); }
  else { g.addColorStop(0, '#05060E'); g.addColorStop(0.5, '#0C1028'); g.addColorStop(0.68, '#1E1838'); g.addColorStop(1, '#0A0910'); }
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < (sera ? 60 : 260); i++) { const x = rg(i) * w, y = rg(i + 3) * h * 0.55; c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * rg(i + 9)})`; c.fillRect(x, y, 1.5 + rg(i + 4), 1.5 + rg(i + 4)); }
  if (luci) {                                                          // le luci della città lontana, sfocate, sull'orizzonte
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 220; i++) {
      const x = rg(i + 30) * w, y = h * (0.64 + rg(i + 31) * 0.08), r = 3 + rg(i + 32) * 9, col = ['255,190,110', '255,140,90', '170,200,255', '255,230,170'][i % 4];
      const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},0.7)`); gr.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }
  if (ruota) {                                                          // la ruota della fiera, lontana (per la via della casa)
    const cx = ruota * w, cy = h * 0.6, R = h * 0.09; c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; const gr = c.createRadialGradient(x, y, 0, x, y, 6); gr.addColorStop(0, 'rgba(255,220,150,0.95)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(255,200,140,0.35)'; c.lineWidth = 1.5; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
  }
  const ng = c.createLinearGradient(0, h * 0.7, 0, h); ng.addColorStop(0, 'rgba(0,0,0,0)'); ng.addColorStop(1, 'rgba(0,0,0,0.85)'); c.fillStyle = ng; c.fillRect(0, h * 0.7, w, h * 0.3);
}
// le lampadine: tante sferette accese (fanno alone col bagliore); k(i) = quanto è accesa la lampadina i
function lampadine(pos, colori, r = 0.045) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), luce('#FFFFFF', 2.6), pos.length);
  const M4 = new THREE.Matrix4(), C = new THREE.Color();
  pos.forEach((p, i) => { M4.makeTranslation(p.x, p.y, p.z); m.setMatrixAt(i, M4); m.setColorAt(i, C.set(colori[i % colori.length])); });
  const base = colori.map((c) => new THREE.Color(c));
  m.accendi = (fn) => { pos.forEach((_, i) => { const k = fn(i); m.setColorAt(i, C.copy(base[i % base.length]).multiplyScalar(Math.max(0.04, k))); }); m.instanceColor.needsUpdate = true; };
  return m;
}
const lungo = (a, b, n) => Array.from({ length: n }, (_, i) => a.clone().lerp(b, n > 1 ? i / (n - 1) : 0));
const festone = (a, b, n, cala = 0.5) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return a.clone().lerp(b, k).add(V(0, -cala * 4 * k * (1 - k), 0)); });
function asfalto() { return tela(512, 512, (c, w, h) => { c.fillStyle = '#26252B'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rg(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + 0.05 * rg(i + 1)})`; c.fillRect(rg(i + 2) * w, rg(i + 3) * h, 2, 2); } }); }
function piastrelle(col = '#5D5A60') { return tela(256, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, k * 64); c.lineTo(w, k * 64); c.stroke(); } }); }
function piano(w, d, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }
function righe(c1, c2, n = 8) { return tela(512, 128, (c, w, h) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? c2 : c1; c.fillRect((i * w) / n, 0, w / n + 1, h); } }); }
// una tenda a righe con la mantovana a smerli (sopra i banchi)
function tendone(w, d, c1, c2) {
  const g = new THREE.Group();
  const tx = righe(c1, c2, 10);
  const tetto = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), [toon('#FFFFFF', tx), toon('#FFFFFF', tx), toon('#FFFFFF', tx), toon('#FFFFFF', tx), toon('#FFFFFF', tx), toon('#FFFFFF', tx)]);
  tetto.rotation.x = 0.18; tetto.castShadow = true; g.add(tetto);
  const sm = tela(512, 96, (c, w2, h2) => { c.clearRect(0, 0, w2, h2); const n = 10; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? c2 : c1; c.beginPath(); c.moveTo((i * w2) / n, 0); c.lineTo(((i + 1) * w2) / n, 0); c.lineTo(((i + 1) * w2) / n, h2 * 0.55); c.arc(((i + 0.5) * w2) / n, h2 * 0.55, w2 / n / 2, 0, Math.PI); c.closePath(); c.fill(); } });
  const mant = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.22), new THREE.MeshToonMaterial({ map: sm, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  mant.position.set(0, -0.16, d / 2 + 0.01); g.add(mant);
  const o = contorno(tetto.geometry, 0.006); o.rotation.copy(tetto.rotation); g.add(o);
  return g;
}
function cartello(testo, w, h, { fondo = '#1C1A22', colore = '#FFD15C', font = 'Sub', peso = 900, bordo = '#FFD15C' } = {}) {
  const tx = tela(1024, Math.round(1024 * h / w), (c, W2, H2) => { c.fillStyle = fondo; c.fillRect(0, 0, W2, H2); c.strokeStyle = bordo; c.lineWidth = H2 * 0.06; c.strokeRect(H2 * 0.05, H2 * 0.05, W2 - H2 * 0.1, H2 - H2 * 0.1); c.fillStyle = colore; c.font = `${peso} ${Math.round(H2 * 0.58)}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, W2 / 2, H2 * 0.54); });
  tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx }));
}

// ================================================================================================ la fiera e il posteggio
export async function fiera() {
  const scene = new THREE.Scene();
  scene.add(fondale(tela(2048, 1024, (c, w, h) => cieloNotte(c, w, h)), 110));
  scene.fog = new THREE.Fog(0x0A0912, 30, 110);
  // terra: dentro la fiera asfalto, fuori marciapiede e strada
  const asf = asfalto(); asf.repeat.set(14, 14);
  const terra = piano(120, 120, toon('#FFFFFF', asf)); terra.position.set(0, 0, -20); scene.add(terra);
  const marc = new THREE.Mesh(new THREE.BoxGeometry(60, 0.12, 2.8), toon('#FFFFFF', (() => { const t = piastrelle(); t.repeat.set(40, 2); return t; })())); marc.position.set(0, 0.06, 2.0); marc.receiveShadow = true; scene.add(marc);
  const strada = piano(60, 6.2, toon('#FFFFFF', (() => { const t = tela(1024, 128, (c, w, h) => { c.fillStyle = '#232227'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8E4D6'; for (let i = 0; i < 8; i++) c.fillRect(i * 128 + 20, h / 2 - 4, 70, 8); }); t.repeat.set(6, 1); return t; })()));
  strada.position.set(0, 0.005, 6.5); scene.add(strada);
  // ---------------------------------------------------------------- l'arco d'ingresso con l'insegna e l'orologio
  const arco = new THREE.Group(); scene.add(arco);
  for (const x of [-4.2, 4.2]) { const p = scatola(0.5, 4.3, 0.5, '#7A2E3A', { spessore: 0.012 }); p.position.set(x, 2.15, 0); arco.add(p); }
  const trave = scatola(9.4, 1.0, 0.45, '#7A2E3A', { spessore: 0.012 }); trave.position.set(0, 4.65, 0); arco.add(trave);
  for (const s of [1, -1]) { const ins = cartello('LUNA PARK', 7.2, 0.72, { fondo: '#2A1020', colore: '#FFE27A', bordo: '#FF5FA2' }); ins.position.set(0, 4.65, s * 0.235); if (s < 0) ins.rotation.y = Math.PI; arco.add(ins); }
  // l'orologio sopra l'arco: il quadrante lo disegna il film (ore e minuti che corrono)
  const orologio = { tela: document.createElement('canvas') }; orologio.tela.width = orologio.tela.height = 512;
  orologio.tex = new THREE.CanvasTexture(orologio.tela); orologio.tex.colorSpace = THREE.SRGBColorSpace;
  { const cassa = tornio([[0, -0.12], [0.86, -0.12], [0.9, -0.06], [0.9, 0.06], [0.86, 0.12], [0, 0.12]], '#C9A44A', { spessore: 0.01, seg: 64 });
    cassa.rotation.x = Math.PI / 2; cassa.position.set(0, 6.0, 0); arco.add(cassa);
    for (const s of [1, -1]) { const q = new THREE.Mesh(new THREE.CircleGeometry(0.78, 64), new THREE.MeshBasicMaterial({ map: orologio.tex })); q.position.set(0, 6.0, s * 0.125); if (s < 0) q.rotation.y = Math.PI; arco.add(q); }
    const sost = scatola(0.3, 0.5, 0.2, '#7A2E3A', { spessore: 0.008 }); sost.position.set(0, 5.3, 0); arco.add(sost); }
  const bArco = lampadine([...lungo(V(-4.65, 5.18, 0.25), V(4.65, 5.18, 0.25), 30), ...lungo(V(-4.65, 4.12, 0.25), V(4.65, 4.12, 0.25), 30),
    ...lungo(V(-4.2, 0.4, 0.27), V(-4.2, 4.0, 0.27), 12), ...lungo(V(4.2, 0.4, 0.27), V(4.2, 4.0, 0.27), 12),
    ...lungo(V(-4.65, 5.18, -0.25), V(4.65, 5.18, -0.25), 30), ...lungo(V(-4.65, 4.12, -0.25), V(4.65, 4.12, -0.25), 30)], ['#FFD27A', '#FF6FA8', '#FFE9B0', '#7FD4FF'], 0.05);
  scene.add(bArco);
  // ---------------------------------------------------------------- i festoni di lampadine sopra i viali
  const fest = [];
  for (const [a, b] of [[V(-6, 3.6, -2.5), V(6, 3.6, -2.5)], [V(-7, 3.4, -8), V(7, 3.4, -8)], [V(-4.2, 3.9, -0.3), V(-6, 3.6, -9)], [V(4.2, 3.9, -0.3), V(6, 3.6, -9)]]) fest.push(...festone(a, b, 26, 0.6));
  const bFest = lampadine(fest, ['#FFE2A0', '#FF8FB8', '#9FE0FF', '#FFF3C8'], 0.04); scene.add(bFest);
  for (const p of [V(-6, 0, -2.5), V(6, 0, -2.5), V(-7, 0, -8), V(7, 0, -8)]) { const pl = scatola(0.12, 3.7, 0.12, '#3A3440', { spessore: 0.006 }); pl.position.set(p.x, 1.85, p.z); scene.add(pl); }
  // ---------------------------------------------------------------- autoscontri (pista, rete col soffitto di lampadine, tre macchinine)
  const AU = new THREE.Group(); AU.position.set(-9.5, 0, -10.5); scene.add(AU);
  { const pista = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 6), toon('#FFFFFF', (() => { const t = tela(256, 256, (c, w, h) => { c.fillStyle = '#4A4E58'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (let k = 0; k <= 8; k++) { c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32, h); c.stroke(); } }); t.repeat.set(4, 3); return t; })()));
    pista.position.y = 0.06; pista.receiveShadow = true; AU.add(pista);
    for (const [x, z, w, d] of [[0, 3.05, 8.1, 0.12], [0, -3.05, 8.1, 0.12], [4.05, 0, 0.12, 6.1], [-4.05, 0, 0.12, 6.1]]) { const b = scatola(w, 0.4, d, '#F2C230', { spessore: 0.008 }); b.position.set(x, 0.32, z); AU.add(b); }
    const rete = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ map: (() => { const t = tela(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,40,46,0.9)'; c.lineWidth = 3; for (let k = 0; k <= 16; k++) { c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32, h); c.stroke(); c.beginPath(); c.moveTo(0, k * 32); c.lineTo(w, k * 32); c.stroke(); } }); t.repeat.set(2, 2); return t; })(), transparent: true, side: THREE.DoubleSide }));
    rete.rotation.x = Math.PI / 2; rete.position.y = 3.2; AU.add(rete);
    for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { const p = scatola(0.15, 3.3, 0.15, '#3A3440', { spessore: 0.006 }); p.position.set(x, 1.65, z); AU.add(p); }
    AU.add(lampadine([...lungo(V(-4, 3.2, 3), V(4, 3.2, 3), 22), ...lungo(V(-4, 3.2, -3), V(4, 3.2, -3), 22), ...lungo(V(-4, 3.2, -3), V(-4, 3.2, 3), 16), ...lungo(V(4, 3.2, -3), V(4, 3.2, 3), 16)], ['#FF5A5A', '#FFE27A', '#7FD4FF', '#FF8FE0'], 0.05));
    const cart = cartello('AUTOSCONTRI', 4.2, 0.6, { fondo: '#141420', colore: '#7FE3FF', bordo: '#FF5A5A' }); cart.position.set(0, 3.7, 3.05); AU.add(cart); }
  const macchinine = [];
  for (const [col, x, z, r] of [['#E23B3B', -1.2, 0.8, 0.3], ['#F2C230', 1.4, -0.6, -2.4], ['#3B7BE2', -2.6, -1.6, 1.2]]) {
    const g = new THREE.Group(); g.position.set(x, 0.12, z); g.rotation.y = r; AU.add(g);
    g.add(await modello('autoscontro', { colore: col, spessore: 0.008 })); g.add(await modello('autoscontro_gomma', { spessore: 0.006 })); g.add(await modello('autoscontro_volante', { spessore: 0.003 }));
    const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5), toon('#2A2A2E')); asta.position.set(0, 2.35, -0.56); g.add(asta);
    const scint = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), luce('#BFE8FF', 5)); scint.position.set(0, 3.08, -0.56); g.add(scint);
    macchinine.push({ g, scint, base: [x, z, r] });
  }
  // ---------------------------------------------------------------- la ruota panoramica
  const RU = new THREE.Group(); RU.position.set(9, 0, -21); scene.add(RU);
  const HUB = 7.2, RR = 6.0, NG = 8;
  for (const z of [-0.9, 0.9]) for (const s of [-1, 1]) {            // le gambe ad A
    const a = V(s * 3.2, 0, z), b = V(0, HUB, z); const d = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, d.length(), 10), toon('#D9D2C3')); m.position.copy(a.clone().add(b).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; RU.add(m);
  }
  const ruota = new THREE.Group(); ruota.position.y = HUB; RU.add(ruota);
  for (const z of [-0.55, 0.55]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(RR, 0.07, 8, 96), toon('#E8E1D0')); t.position.z = z; ruota.add(t);
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(RR * 0.55, 0.05, 8, 64), toon('#E8E1D0')); t2.position.z = z; ruota.add(t2);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, RR, 6), toon('#E8E1D0')); sp.position.set(Math.cos(a) * RR / 2, Math.sin(a) * RR / 2, z); sp.rotation.z = a - Math.PI / 2; ruota.add(sp); }
  }
  { const mozzo = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.9, 24), toon('#C9A44A')); mozzo.rotation.x = Math.PI / 2; ruota.add(mozzo); }
  const bRuota = []; for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2; for (const z of [-0.62, 0.62]) bRuota.push(V(Math.cos(a) * RR, Math.sin(a) * RR, z)); }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (let j = 1; j <= 5; j++) bRuota.push(V(Math.cos(a) * RR * j / 6, Math.sin(a) * RR * j / 6, 0.62)); }
  const bR = lampadine(bRuota, ['#FFE9A8', '#FF7FB0', '#8FE0FF', '#FFFFFF'], 0.06); ruota.add(bR);
  const navicelle = [];
  for (let k = 0; k < NG; k++) {
    const n = await modello('navicella', { colore: ['#2F86C9', '#E2574C', '#F2C230', '#3E8F5A'][k % 4], spessore: 0.01 }); RU.add(n);
    const asse = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), toon('#B8B0A0')); asse.rotation.x = Math.PI / 2; ruota.add(asse);
    navicelle.push({ n, asse, a0: (k / NG) * Math.PI * 2 });
  }
  const angRuota = (t) => -0.07 * t;
  const posaRuota = (t) => {
    const a = angRuota(t); ruota.rotation.z = a;
    for (const v of navicelle) { const b = v.a0 + a, p = V(Math.cos(b) * RR, HUB + Math.sin(b) * RR, 0); v.n.position.set(p.x, p.y - 1.95, 0); v.asse.position.set(Math.cos(v.a0) * RR, Math.sin(v.a0) * RR, 0); }
  };
  // ---------------------------------------------------------------- punching ball
  const PB = new THREE.Group(); PB.position.set(-3.0, 0, -4.6); PB.scale.setScalar(0.56); scene.add(PB);
  PB.add(await modello('cabinato', { colore: '#2C2C3A', spessore: 0.01 }));
  const braccioPB = new THREE.Group(); braccioPB.position.set(0, 0.95, 0.5); PB.add(braccioPB);
  const pallone = await modello('pallone', { spessore: 0.006 }); pallone.position.set(0, 0.1, 0.18); braccioPB.add(pallone);
  const display = { tela: document.createElement('canvas') }; display.tela.width = 512; display.tela.height = 256;
  display.tex = new THREE.CanvasTexture(display.tela); display.tex.colorSpace = THREE.SRGBColorSpace;
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshBasicMaterial({ map: display.tex, toneMapped: false })); s.position.set(0, 1.45, 0.235); PB.add(s);
    const c = cartello('PUGNO!', 0.85, 0.2, { fondo: '#C8322E', colore: '#FFF3C8', bordo: '#FFF3C8' }); c.position.set(0, 2.0, 0.53); PB.add(c);
    PB.add(Object.assign(lampadine([...lungo(V(-0.44, 1.88, 0.53), V(0.44, 1.88, 0.53), 10), ...lungo(V(-0.44, 2.1, 0.53), V(0.44, 2.1, 0.53), 10)], ['#FFE27A', '#FF5A5A'], 0.025), {})); }
  // ---------------------------------------------------------------- tiro a segno (bancone, tenda, mensole con le bottiglie)
  const TS = new THREE.Group(); TS.position.set(3.2, 0, -6.5); TS.scale.setScalar(0.5); scene.add(TS);
  { const banco = scatola(3.0, 1.0, 0.5, '#B23A3A', { spessore: 0.01 }); banco.position.set(0, 0.5, 0.6); TS.add(banco);
    const piano_ = scatola(3.1, 0.06, 0.6, '#E8D8B8', { spessore: 0.006 }); piano_.position.set(0, 1.03, 0.6); TS.add(piano_);
    const fondo = scatola(3.0, 2.6, 0.1, '#2A2040', { spessore: 0.01 }); fondo.position.set(0, 1.3, -1.4); TS.add(fondo);
    for (const x of [-1.5, 1.5]) { const p = scatola(0.12, 2.8, 2.2, '#B23A3A', { spessore: 0.008 }); p.position.set(x, 1.4, -0.35); TS.add(p); }
    const t = tendone(3.3, 2.4, '#E23B3B', '#F6F1E4'); t.position.set(0, 2.9, -0.35); TS.add(t);
    for (const y of [1.1, 1.55, 2.0]) { const m = scatola(2.7, 0.05, 0.3, '#E8D8B8', { spessore: 0.005 }); m.position.set(0, y, -1.2); TS.add(m); }
    const c = cartello('TIRO A SEGNO', 2.2, 0.32, { fondo: '#1C1A22', colore: '#FFE27A', bordo: '#E23B3B' }); c.position.set(0, 3.35, 0.82); TS.add(c);
    TS.add(lampadine(lungo(V(-1.6, 2.72, 0.85), V(1.6, 2.72, 0.85), 18), ['#FFE9A8', '#FF7F7F'], 0.035)); }
  const profBott = [[0, 0], [0.05, 0], [0.055, 0.01], [0.055, 0.13], [0.045, 0.17], [0.02, 0.2], [0.018, 0.26], [0.022, 0.27], [0.0, 0.275]];
  const bottiglie = [];
  for (const [y, n] of [[1.13, 7], [1.58, 7], [2.03, 7]]) for (let i = 0; i < n; i++) {
    const b = tornio(profBott, ['#2E8B57', '#3A6B2E', '#8B4A22', '#2E6E8B'][(i + Math.round(y * 3)) % 4], { spessore: 0.003, seg: 18 }); b.position.set(-1.05 + i * 0.35, y, -1.2); TS.add(b); bottiglie.push(b);
  }
  const fucile = await modello('fucile', { spessore: 0.004 }); scene.add(fucile);
  const cocci = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.02 + 0.015 * rg(i)), toon('#3EA36B')); m.visible = false; TS.add(m); cocci.push({ m, v: V(rg(i) - 0.5, rg(i + 5) * 1.2 + 0.3, rg(i + 7) * 0.8 + 0.2).multiplyScalar(2.2), w: V(rg(i + 1), rg(i + 2), rg(i + 3)).multiplyScalar(14) }); }
  const lampo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), luce('#FFE7A0', 6)); lampo.visible = false; scene.add(lampo);
  // ---------------------------------------------------------------- i cerchietti (tavolo con i vasi)
  const CE = new THREE.Group(); CE.position.set(8.0, 0, -4.4); CE.scale.setScalar(0.5); scene.add(CE);
  { const tavolo = scatola(2.4, 0.9, 1.3, '#3E5FA8', { spessore: 0.01 }); tavolo.position.set(0, 0.45, -0.5); CE.add(tavolo);
    const t = tendone(2.8, 2.2, '#2F86C9', '#F6F1E4'); t.position.set(0, 2.7, -0.4); CE.add(t);
    for (const x of [-1.3, 1.3]) { const p = scatola(0.1, 2.6, 0.1, '#3A3440', { spessore: 0.006 }); p.position.set(x, 1.3, 0.55); CE.add(p); }
    const c = cartello('CERCHIETTI', 1.9, 0.3, { fondo: '#1C1A22', colore: '#9FE7FF', bordo: '#2F86C9' }); c.position.set(0, 3.12, 0.72); CE.add(c);
    CE.add(lampadine(lungo(V(-1.4, 2.55, 0.72), V(1.4, 2.55, 0.72), 16), ['#FFE9A8', '#9FE0FF'], 0.035)); }
  const profVaso = [[0, 0], [0.07, 0], [0.09, 0.05], [0.1, 0.12], [0.08, 0.2], [0.035, 0.26], [0.03, 0.33], [0.042, 0.35], [0.0, 0.352]];
  const vasi = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const v = tornio(profVaso, ['#E2574C', '#F2C230', '#9B59B6', '#2EAD8B', '#F28A3A'][(i + r) % 5], { spessore: 0.004, seg: 24 }); v.position.set(-0.8 + i * 0.4, 0.9, -0.95 + r * 0.32); CE.add(v); vasi.push(v); }
  const anello = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0075, 8, 32), toon('#FF5FA2')); anello.castShadow = true; scene.add(anello);
  const anelloO = contorno(anello.geometry, 0.002); anello.add(anelloO);
  // ---------------------------------------------------------------- fuori: lampioni, cartello dei taxi, i taxi li mette il film
  const lampioni = [];
  for (const x of [-6.5, 1.6, 9.5]) { const l = await modello('lampione', { spessore: 0.008 }); l.position.set(x, 0.12, 3.2); l.rotation.y = 0; scene.add(l); lampioni.push(l); }
  const testeLamp = lampioni.map((l) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), luce('#FFC27A', 3)); m.rotation.x = Math.PI / 2; m.position.set(l.position.x, 3.2, l.position.z + 0.74); scene.add(m); return m; });
  { const palo = scatola(0.06, 2.2, 0.06, '#3A3D45', { spessore: 0.005 }); palo.position.set(-0.6, 1.2, 3.3); scene.add(palo);
    const c = cartello('TAXI', 0.6, 0.3, { fondo: '#F2C230', colore: '#141414', bordo: '#141414' }); c.position.set(-0.6, 2.3, 3.34); scene.add(c); }
  for (const [x, z] of [[-14, 12], [-9, 12.4], [12, 12.2], [17, 12], [-20, -14], [-16, -26], [20, -12], [24, -30]]) {
    const a = await modello('albero', { spessore: 0.012 }); const tr = await modello('albero_tronco', { spessore: 0.008 }); const s = 1.2 + rg(x) * 0.5;
    a.position.set(x, 0, z); a.scale.setScalar(s); tr.position.set(x, 0, z); tr.scale.setScalar(s); scene.add(a, tr);
  }
  // ---------------------------------------------------------------- le luci
  const key = new THREE.DirectionalLight(0xFFD9B8, 1.8); key.position.set(6, 12, 9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 40 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; scene.add(key, key.target); key.target.position.set(0, 0, -6);
  const emi = new THREE.HemisphereLight(0x8C94D0, 0x2A1E2E, 0.85); scene.add(emi);
  const colorate = [[0xFF5FA2, -9.5, 2.6, -8.5, 7], [0x5FD0FF, -9.5, 2.6, -12.5, 6], [0xFFB45F, 3.2, 2.4, -5.2, 6], [0x7FE3FF, 8.0, 2.3, -3.2, 5], [0xFF7FD0, 9, 3, -17, 9], [0xFFD27A, 0, 3.4, -1.2, 6], [0xFF9F5F, -3.0, 2.2, -3.6, 4]]
    .map(([c, x, y, z, i]) => { const l = new THREE.PointLight(c, i, 9, 1.6); l.position.set(x, y, z); scene.add(l); l.userData.i = i; return l; });
  // il lampione del posteggio (sodio) con le ombre, e la luna
  const sodio = new THREE.SpotLight(0xFFB868, 0, 18, 0.95, 0.55, 1.3); sodio.position.set(1.6, 3.2, 3.95); sodio.target.position.set(1.8, 0, 4.6); sodio.castShadow = true; sodio.shadow.mapSize.set(2048, 2048); sodio.shadow.bias = -0.0006; sodio.shadow.normalBias = 0.02; scene.add(sodio, sodio.target);
  const sodio2 = new THREE.PointLight(0xFFAA60, 0, 10, 1.6); sodio2.position.set(-6.5, 3.0, 3.9); scene.add(sodio2);
  const luna = new THREE.DirectionalLight(0x9DB4FF, 0); luna.position.set(-8, 10, 12); scene.add(luna);
  const marcia = new THREE.PointLight(0xFFB878, 0, 6, 1.6); marcia.position.set(2.6, 2.3, 1.3); scene.add(marcia);
  return {
    scene, macchinine, ruota: { RU, posa: posaRuota, navicelle, HUB, RR, ang: angRuota }, PB: { g: PB, braccio: braccioPB, display }, TS: { g: TS, bottiglie, cocci, fucile, lampo },
    CE: { g: CE, vasi, anello }, arco, orologio, bArco, bFest, bRuota: bR, testeLamp,
    // fuori = 0 dentro la fiera di sera (tutto acceso), 1 al posteggio alle 4 (le giostre quasi spente, il lampione di sodio, la luna)
    luci(t, fuori) {
      key.intensity = 1.8 * (1 - fuori); emi.intensity = 0.85 - 0.5 * fuori; for (const l of colorate) l.intensity = 1.8 * l.userData.i * (1 - 0.85 * fuori);
      sodio.intensity = 10 * fuori; sodio2.intensity = 5 * fuori; luna.intensity = 0.55 * fuori; marcia.intensity = 2.2 * fuori;
      const tre = (i, s) => (fuori > 0 ? (rg(i * 7 + s) < 0.35 ? 0.9 : 0.12) : 1) * (0.85 + 0.15 * Math.sin(t * 6 + i));
      bArco.accendi((i) => tre(i, 1)); bFest.accendi((i) => (fuori > 0 ? 0.05 : tre(i, 2))); bR.accendi((i) => (fuori > 0 ? (i % 5 === 0 ? 0.5 : 0.06) : 0.75 + 0.25 * Math.sin(t * 4 + i * 0.7)));
    },
  };
}

// ================================================================================================ la via della casa vacanze
// la strada corre lungo z (verso la fiera c'è -z). Corsie: x = -1.6 (si va verso +z), x = +1.6 (verso -z). Casa vacanze a sinistra
// di chi va verso +z: facciata a x = 5.2 che guarda -x, porta a z = 0.
export async function citta() {
  const scene = new THREE.Scene();
  const sera = tela(2048, 1024, (c, w, h) => cieloNotte(c, w, h, { sera: true, ruota: 0.5 }));
  const notte = tela(2048, 1024, (c, w, h) => cieloNotte(c, w, h, { ruota: 0.5 }));
  const fond = fondale(sera, 150, 90); scene.add(fond);
  scene.fog = new THREE.Fog(0x120E1C, 25, 140);
  const asf = asfalto(); asf.repeat.set(4, 60);
  const strada = piano(6.4, 300, toon('#FFFFFF', asf)); strada.position.set(0, 0, 60); scene.add(strada);
  { const lin = tela(64, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#E8E4D6'; c.fillRect(w / 2 - 4, 0, 8, h * 0.5); }); lin.repeat.set(1, 75);
    const l = piano(0.2, 300, new THREE.MeshToonMaterial({ map: lin, transparent: true })); l.position.set(0, 0.006, 60); scene.add(l); }
  for (const s of [-1, 1]) { const t = piastrelle('#6A6670'); t.repeat.set(2, 120); const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 300), toon('#FFFFFF', t)); m.position.set(s * 4.3, 0.07, 60); m.receiveShadow = true; scene.add(m); }
  const prato = piano(40, 300, toon('#1E2A22')); prato.position.set(-25.4, -0.01, 60); scene.add(prato);
  // la casa vacanze: bianca, porta blu, persiane blu, balcone, lampada accanto alla porta, il limone in vaso, la targa
  const CASA = new THREE.Group(); CASA.position.set(5.4, 0.14, 0); CASA.rotation.y = -Math.PI / 2; scene.add(CASA);   // il davanti della casa guarda -x
  const muro = (w, h, d, col, x, y, z) => { const m = scatola(w, h, d, col, { spessore: 0.012 }); m.position.set(x, y, z); CASA.add(m); return m; };
  muro(5.0, 3.5, 3.2, '#EFE8DA', 0, 1.75, -1.6);
  { const tetto = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.0, 0.9, 4, 1), toon('#B5562E')); tetto.scale.set(1.8, 1, 1.15); tetto.rotation.y = Math.PI / 4; tetto.position.set(0, 3.95, -1.6); CASA.add(tetto); }
  muro(5.2, 0.12, 0.25, '#D8CFBD', 0, 3.5, 0.0);
  muro(0.66, 1.2, 0.08, '#2F5FA8', 0, 0.72, 0.02);                                     // la porta blu (sopra i due gradini)
  muro(0.78, 0.08, 0.1, '#D8CFBD', 0, 1.36, 0.03);
  { const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), toon('#D4A94A')); pomo.position.set(0.22, 0.72, 0.08); CASA.add(pomo); }
  for (const x of [-1.6, 1.6]) for (const y of [0.85, 2.45]) {
    muro(0.62, 0.72, 0.06, '#1A2240', x, y, 0.01);
    for (const s of [-1, 1]) muro(0.3, 0.74, 0.05, '#2F5FA8', x + s * 0.47, y, 0.05);
  }
  muro(0.62, 0.72, 0.06, '#1A2240', 0, 2.45, 0.01);
  { const bal = muro(1.4, 0.06, 0.45, '#D8CFBD', 0, 2.05, 0.22); for (let i = 0; i < 8; i++) muro(0.02, 0.35, 0.02, '#2A2A30', -0.65 + i * 0.185, 2.25, 0.42); muro(1.4, 0.03, 0.03, '#2A2A30', 0, 2.43, 0.42); }
  muro(1.2, 0.06, 0.62, '#D8CFBD', 0, 0.031, 0.33); muro(1.0, 0.06, 0.38, '#D8CFBD', 0, 0.091, 0.21);   // i gradini, tutti sopra il marciapiede (niente facce sovrapposte)
  const targa = cartello('CASA VACANZE', 0.62, 0.16, { fondo: '#F4EEDC', colore: '#2F5FA8', bordo: '#2F5FA8' }); targa.position.set(0.85, 1.3, 0.035); CASA.add(targa);
  const lampadaC = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), luce('#FFD9A0', 1.6)); lampadaC.position.set(-0.55, 1.35, 0.12); CASA.add(lampadaC);
  muro(0.1, 0.16, 0.08, '#2A2A30', -0.55, 1.43, 0.08);
  const luceC = new THREE.PointLight(0xFFC88A, 1.8, 5, 1.7); luceC.position.set(-0.55, 1.3, 0.4); CASA.add(luceC);
  { const vaso = await modello('limone_vaso', { spessore: 0.006 }); vaso.position.set(1.05, 0, 0.55); CASA.add(vaso);
    const ch = await modello('limone_chioma', { spessore: 0.008 }); ch.position.copy(vaso.position); CASA.add(ch);
    for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), toon('#F5D33C')); const a = i * 0.9; l.position.set(1.05 + Math.cos(a) * 0.22, 0.85 + rg(i) * 0.25, 0.55 + Math.sin(a) * 0.22); CASA.add(l); } }
  const finestreCasa = [];
  // le altre case lungo la via (colori pastello, finestre accese o spente)
  const altre = [];
  for (let i = -8; i <= 14; i++) {
    if (i === 0) continue;
    const z = i * 6.2 + (rg(i) - 0.5) * 0.8, h = 2.8 + rg(i + 3) * 1.8, w = 4.2 + rg(i + 4) * 1.2, col = ['#E8D6B8', '#D9B8A8', '#C8D4C0', '#E2C7A0', '#B8C4D8', '#E6DED0'][(i + 20) % 6];
    const g = new THREE.Group(); g.position.set(5.4 + 1.6, 0.14, z); scene.add(g);
    const m = scatola(3.2, h, w, col, { spessore: 0.012 }); m.position.y = h / 2; g.add(m);
    const tet = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.18, w + 0.1), toon('#8E4A30')); tet.position.y = h + 0.09; g.add(tet);
    for (let f = 0; f < 2; f++) for (let r = 0; r < Math.floor(h / 1.4); r++) {
      const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.65), new THREE.MeshBasicMaterial({ color: 0x1A2240 })); fin.position.set(-1.605, 0.9 + r * 1.4, (f - 0.5) * w * 0.5); fin.rotation.y = -Math.PI / 2; g.add(fin);
      fin.userData.accesa = rg(i * 13 + f * 3 + r) < 0.25; finestreCasa.push(fin);
    }
    altre.push(g);
  }
  // dall'altra parte: muretto e alberi
  for (let i = -10; i <= 26; i++) {
    const z = i * 5.0 + rg(i + 50) * 1.5;
    const a = await modello('albero', { spessore: 0.012 }); const tr = await modello('albero_tronco', { spessore: 0.008 }); const s = 1.1 + rg(i + 60) * 0.5;
    a.position.set(-6.5 - rg(i + 70) * 2, 0, z); a.scale.setScalar(s); tr.position.copy(a.position); tr.scale.setScalar(s); scene.add(a, tr);
  }
  { const mur = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 300), toon('#8C8478')); mur.position.set(-5.5, 0.3, 60); mur.receiveShadow = true; scene.add(mur); }
  // i lampioni: ogni 12 m, alternati; le luci vere sono poche e si spostano col taxi (le più vicine)
  const posLamp = [];
  for (let i = -6; i <= 14; i++) { const s = i % 2 ? 1 : -1; const l = await modello('lampione', { spessore: 0.008 }); l.position.set(s * 3.5, 0.14, i * 12 + 4); l.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(l); posLamp.push(V(s * 3.5 - s * 0.74, 3.25, i * 12 + 4)); }
  const testine = lampadine(posLamp, ['#FFC27A'], 0.1); scene.add(testine);
  const luciLamp = [0, 1, 2].map(() => { const l = new THREE.SpotLight(0xFFB466, 0, 16, 0.85, 0.6, 1.3); scene.add(l, l.target); return l; });
  luciLamp[0].castShadow = true; luciLamp[0].shadow.mapSize.set(1024, 1024); luciLamp[0].shadow.bias = -0.0006;
  // sera: il sole basso arancione e il cielo viola; notte: la luna
  const sole = new THREE.DirectionalLight(0xFFA070, 0); sole.position.set(-6, 5, -30); sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048);
  Object.assign(sole.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6, near: 1, far: 60 }); sole.shadow.bias = -0.0008; sole.target.position.set(3, 0, 0); scene.add(sole, sole.target);
  const luna = new THREE.DirectionalLight(0x9DB4FF, 0); luna.position.set(-10, 12, 8); scene.add(luna);
  const emi = new THREE.HemisphereLight(0x8A90D0, 0x241A20, 0.5); scene.add(emi);
  return {
    scene, CASA, finestreCasa,
    // sera = 1 all'inizio (tramonto), 0 alle 4 di notte; vicino = la z dove si guarda (le tre luci dei lampioni più vicini lì)
    luci(t, sera_, vicino) {
      fond.material.map = sera_ > 0.5 ? sera : notte;
      sole.intensity = 1.7 * sera_; luna.intensity = 0.5 * (1 - sera_); emi.intensity = 0.45 + 0.2 * sera_;
      emi.color.set(sera_ > 0.5 ? 0xC89AD8 : 0x7080C0);
      const vic = posLamp.map((p, i) => [Math.abs(p.z - vicino), i]).sort((a, b) => a[0] - b[0]).slice(0, 3);
      vic.forEach(([, i], k) => { const p = posLamp[i], l = luciLamp[k]; l.position.copy(p); l.target.position.set(p.x * 0.55, 0, p.z); l.intensity = 22 * (1 - 0.6 * sera_); });
      for (const f of finestreCasa) f.material.color.set(f.userData.accesa && sera_ > 0.5 ? 0xFFC880 : 0x1A2240);
      lampadaC.material.color.set('#FFD9A0').multiplyScalar(1.6);
    },
  };
}

// ================================================================================================ la camera del vecchio tassista
export async function cameraLetto() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#06070D');
  const pav = piano(5, 5, toon('#3A2A24')); scene.add(pav);
  const tapp = tela(256, 256, (c, w, h) => { c.fillStyle = '#3B4A6B'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc(i * 32 + 16, j * 32 + 16 + (i % 2) * 16, 5, 0, 7); c.fill(); } }); tapp.repeat.set(3, 2);
  const muro = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6), toon('#FFFFFF', tapp)); muro.position.set(0, 1.3, -0.9); muro.receiveShadow = true; scene.add(muro);
  const letto = await modello('letto', { spessore: 0.008 }); letto.position.set(0, 0, -0.2); letto.rotation.y = Math.PI; scene.add(letto);
  const testiera = scatola(1.0, 0.75, 0.06, '#5A3B26', { spessore: 0.008 }); testiera.position.set(0, 0.4, -0.86); scene.add(testiera);
  const comod = scatola(0.4, 0.45, 0.35, '#6B4A30', { spessore: 0.008 }); comod.position.set(0.75, 0.225, -0.65); scene.add(comod);
  const lamp = tornio([[0, 0], [0.07, 0], [0.07, 0.02], [0.015, 0.03], [0.015, 0.25], [0.13, 0.25], [0.08, 0.42], [0.0, 0.42]], '#D9C9A0', { spessore: 0.004 }); lamp.position.set(0.75, 0.45, -0.65); scene.add(lamp);
  // la foto incorniciata del suo taxi e la sveglia sul comodino
  const foto = cartello('TAXI', 0.2, 0.15, { fondo: '#E9D9A0', colore: '#5A4520', bordo: '#5A3B26' }); foto.position.set(0.62, 0.56, -0.7); foto.rotation.x = -0.15; scene.add(foto);
  const finestra = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5A78C8').multiplyScalar(1.3) })); finestra.position.set(-1.25, 1.5, -0.89); scene.add(finestra);
  const cornice = scatola(0.9, 1.0, 0.03, '#E8E0D0', { spessore: 0.006 }); cornice.position.set(-1.25, 1.5, -0.9); scene.add(cornice); finestra.position.z = -0.87;
  const lunaL = new THREE.SpotLight(0x8FA8FF, 6, 6, 0.6, 0.6, 1.2); lunaL.position.set(-1.25, 1.6, -0.6); lunaL.target.position.set(0.1, 0.4, 0.2); lunaL.castShadow = true; scene.add(lunaL, lunaL.target);
  scene.add(new THREE.HemisphereLight(0x5060A0, 0x100810, 0.45));
  const notturna = new THREE.PointLight(0xFFB070, 1.2, 3, 1.8); notturna.position.set(0.75, 0.75, -0.45); scene.add(notturna);
  return { scene, update() {} };
}

// per i set dell'episodio 2 (strade2.js)
export { rg, luce, fondale, cieloNotte, lampadine, lungo, asfalto, piastrelle, piano, righe, cartello };
