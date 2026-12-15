// aiuti.js: gli strumenti comuni dei set del video su Guè (dal film di Tesla): tele disegnate, fondali, pavimenti, luci finte,
// particelle, la folla dei concerti (tante persone in una volta sola), i cartelli e le insegne al neon.
import * as THREE from 'three';
import * as M from '../lib/motion.js';
import { toon, contorno } from './pupazzo.js';
import { modello, geo } from './modelli.js';
import { pbr, alone } from './look.js';
import * as MT from './materiali.js';
import { mod } from './materiali.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PI = Math.PI;
export const rg = (s) => { s = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
export const sm = (a, b, x) => { const k = M.clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function tela(w2, h2, fn) {
  const cv = document.createElement('canvas'); cv.width = w2; cv.height = h2; const c = cv.getContext('2d'); fn(c, w2, h2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.cv = cv; return t;
}
export function carta(fn, w2, h2) { const tx = tela(w2, h2, fn); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return tx; }
// una tela da ridisegnare durante il film (scritte che compaiono): ridisegna(fn) la rifà solo se la chiave cambia
export function telaViva(w2, h2) {
  const tx = carta(() => {}, w2, h2); let chiave = null;
  tx.ridisegna = (k, fn) => { if (k === chiave) return; chiave = k; const c = tx.userData.cv.getContext('2d'); c.clearRect(0, 0, w2, h2); fn(c, w2, h2); tx.needsUpdate = true; };
  return tx;
}
export const luce = (colore, k = 2.4) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colore) }); m.color.multiplyScalar(k); return m; };
export function fondale(tex, r = 90, h = 70, y0 = null) {
  h *= 2.2; if (y0 === null) y0 = -0.3 * h;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.position.y = y0 + h / 2; m.renderOrder = -10; return m;
}
export function piano(w2, d2, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, d2), mat); m.rotation.x = -PI / 2; m.receiveShadow = true; return m; }
export function cielo(c, w2, h2, stop, { stelle = 0, nuvole = 0, colNuv = 'rgba(255,255,255,0.10)', seme = 1 } = {}) {
  const g = c.createLinearGradient(0, 0, 0, h2); for (const [k, col] of stop) g.addColorStop(k, col); c.fillStyle = g; c.fillRect(0, 0, w2, h2);
  for (let i = 0; i < stelle; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * rg(i + seme)})`; c.fillRect(rg(i * 3 + seme) * w2, rg(i * 7 + seme) * h2 * 0.6, 1.6, 1.6); }
  for (let i = 0; i < nuvole; i++) {
    const x = rg(i * 5 + seme) * w2, y = h2 * (0.12 + 0.45 * rg(i * 11 + seme)), r = 40 + 120 * rg(i * 13 + seme);
    const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, colNuv); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, r * 2.2, r, 0, 0, 7); c.fill();
  }
}
// una scatola col materiale dato; o.orlo = spessore del contorno nero
export function box(w2, h2, d2, mat, { ombra = true, orlo: sp = 0, x = 0, y = 0, z = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), mat); m.castShadow = ombra; m.receiveShadow = true; m.position.set(x, y, z);
  if (!sp) return m;
  const g = new THREE.Group(); g.position.copy(m.position); m.position.set(0, 0, 0); g.add(m);
  const o = new THREE.Mesh(new THREE.BoxGeometry(w2 + 2 * sp, h2 + 2 * sp, d2 + 2 * sp), new THREE.MeshBasicMaterial({ color: 0x0c0c0f, side: THREE.BackSide })); o.renderOrder = -1; g.add(o);
  g.userData.mesh = m; return g;
}
export function orlo(m, sp) { const o = contorno(m.geometry, sp); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale); return o; }
export async function m3(nome, o = {}) {
  if (MT.MAT[nome] && !o.colore && !o.mat) return mod(nome, { spessore: o.spessore ?? 0.006, ombra: o.ombra ?? true });
  if (o.mat) return mod(nome, { mat: o.mat, spessore: o.spessore ?? 0.006, ombra: o.ombra ?? true });
  return modello(nome, { spessore: o.spessore ?? 0.006, colore: o.colore ?? null, ombra: o.ombra ?? true, materiale: o.colore ? pbr(o.colore, { rough: o.rough ?? 0.6, metal: o.metal ?? 0, env: o.env ?? 0.3 }) : null });
}
export function tinta(g, col) { g.traverse((o) => { if (o.isMesh && o.material && !o.material.isMeshBasicMaterial) { o.material = o.material.clone(); o.material.color.set(col); } }); return g; }
// un quadro piatto con una tela (cartelli, poster, schermi); emK > 0: si illumina da solo
export function quadro(w2, h2, tex, { emK = 0, rough = 0.7, lato = THREE.FrontSide, trasp = false } = {}) {
  const mat = emK ? new THREE.MeshBasicMaterial({ map: tex, transparent: trasp, side: lato, toneMapped: true }) : pbr('#FFFFFF', { map: tex, rough, lato });
  if (emK) mat.color.setScalar(emK); if (trasp && !emK) { mat.transparent = true; mat.alphaTest = 0.02; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), mat); m.receiveShadow = !emK; return m;
}
// particelle (scintille, fumo, coriandoli): sferette che si muovono in funzione del tempo; aggiorna(fn(i) -> [pos, scala])
export function particelle(n, colore, r = 0.03, mat = null) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), mat || luce(colore, 2.5), n); m.frustumCulled = false;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();
  m.aggiorna = (fn) => { for (let i = 0; i < n; i++) { const [p, s] = fn(i); S.setScalar(Math.max(0.0001, s)); M4.compose(p, Q, S); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
  return m;
}
// il fumo morbido (sprite grandi e trasparenti): aggiorna(t) li fa salire e allargare
export function fumo(n, a, b, { colore = '#C8C4BE', dim = 1.2, opacita = 0.25, vel = 0.12 } = {}) {
  const g = new THREE.Group(); const spr = [];
  for (let i = 0; i < n; i++) { const s = alone(colore, dim, opacita); s.material = s.material.clone(); s.material.blending = THREE.NormalBlending; g.add(s); spr.push(s); }
  g.aggiorna = (t) => spr.forEach((s, i) => { const k = ((t * vel + rg(i)) % 1); s.position.set(a[0] + (b[0] - a[0]) * rg(i + 3) + 0.3 * Math.sin(t * 0.3 + i), a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * rg(i + 7)); s.scale.setScalar(dim * (0.6 + 0.9 * k)); s.material.opacity = opacita * Math.sin(Math.PI * k); });
  return g;
}

// ------------------------------------------------------------------ la folla dei concerti: tante persone (omino_giu / omino_su) in due InstancedMesh
// (il corpo coi colori dei vestiti e la testa coi colori della pelle), i telefoni accesi sopra la testa di qualcuno.
// posti = [[x, z, ry], ...]; aggiorna(t, { salta, braccia, telefoni }) muove tutti.
async function dividi(nome, ytesta) {
  const g = await geo(nome), pos = g.attributes.position, idx = g.index.array, corpo = [], testa = [];
  for (let i = 0; i < idx.length; i += 3) { const y = (pos.getY(idx[i]) + pos.getY(idx[i + 1]) + pos.getY(idx[i + 2])) / 3; (y > ytesta ? testa : corpo).push(idx[i], idx[i + 1], idx[i + 2]); }
  const fa = (lista) => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', pos); g2.setAttribute('normal', g.attributes.normal); g2.setIndex(lista); return g2; };
  return { corpo: fa(corpo), testa: fa(testa) };
}
const VESTITI = ['#2A2A30', '#3A4A6A', '#6A2A2A', '#E8E4DC', '#2A4A3A', '#4A3A5A', '#1A1A1E', '#8A6A3A', '#3A3A44', '#5A1E1E', '#2E3A4E', '#C8C0B4'];
const PELLI = ['#F2D3B8', '#E9BE97', '#DDA57A', '#C98D63', '#8A5A3A'];
export async function folla(posti, { scala = 1, telefoni = 0.25, luceTel = '#E8F0FF', buio = 1 } = {}) {
  const n = posti.length, grp = new THREE.Group();
  const giu = await dividi('omino_giu', 0.76), su = await dividi('omino_su', 0.76);
  const matC = pbr('#FFFFFF', { rough: 0.85 }), matT = pbr('#FFFFFF', { rough: 0.6, env: 0.3 });
  const mesh = { giuC: new THREE.InstancedMesh(giu.corpo, matC, n), giuT: new THREE.InstancedMesh(giu.testa, matT, n), suC: new THREE.InstancedMesh(su.corpo, matC, n), suT: new THREE.InstancedMesh(su.testa, matT, n) };
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    col.set(VESTITI[Math.floor(rg(i * 3.1) * VESTITI.length)]).multiplyScalar(buio); mesh.giuC.setColorAt(i, col); mesh.suC.setColorAt(i, col);
    col.set(PELLI[Math.floor(rg(i * 5.7) * PELLI.length)]).multiplyScalar(buio); mesh.giuT.setColorAt(i, col); mesh.suT.setColorAt(i, col);
  }
  for (const m of Object.values(mesh)) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; grp.add(m); }
  const tel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.08, 0.008), luce(luceTel, 3.2), n); tel.frustumCulled = false; grp.add(tel);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), Z = new THREE.Matrix4().makeScale(0, 0, 0), P = V(), E3 = new THREE.Euler();
  grp.aggiorna = (t, { salta = 0, braccia = 0.3, telefoni: tf = telefoni, ondeggia = 1 } = {}) => {
    for (let i = 0; i < n; i++) {
      const [x, z, ry] = posti[i], f = rg(i * 1.7) * 6.28, v = 4.2 + 1.6 * rg(i * 2.3);
      const su1 = rg(i * 9.1) < braccia || (salta > 0 && Math.sin(t * v + f) > 0.2);
      const y = salta > 0 ? salta * 0.06 * Math.max(0, Math.sin(t * v + f)) : 0;
      E3.set(0, ry + 0.12 * ondeggia * Math.sin(t * 0.9 + f), 0.05 * ondeggia * Math.sin(t * 1.3 + f)); Q.setFromEuler(E3);
      S.setScalar(scala * (0.92 + 0.16 * rg(i * 4.4))); P.set(x, y, z); M4.compose(P, Q, S);
      mesh.giuC.setMatrixAt(i, su1 ? Z : M4); mesh.giuT.setMatrixAt(i, su1 ? Z : M4); mesh.suC.setMatrixAt(i, su1 ? M4 : Z); mesh.suT.setMatrixAt(i, su1 ? M4 : Z);
      if (rg(i * 6.3) < tf) { P.set(x + 0.06 * scala * Math.cos(ry), y + 1.12 * scala, z - 0.06 * scala * Math.sin(ry)); S.setScalar(scala); M4.compose(P, Q, S); tel.setMatrixAt(i, M4); } else tel.setMatrixAt(i, Z);
    }
    for (const m of [...Object.values(mesh), tel]) m.instanceMatrix.needsUpdate = true;
  };
  grp.aggiorna(0); return grp;
}
// i posti della folla: una griglia un po' disordinata in un rettangolo (x0..x1, z0..z1), passo d, girati verso (fx, fz)
export function postiFolla(x0, x1, z0, z1, d, fx = 0, fz = -10, seme = 1, salta = null) {
  const out = [];
  for (let z = z0; z <= z1; z += d) for (let x = x0; x <= x1; x += d) {
    const xx = x + (rg(x * 3.1 + z * 7.3 + seme) - 0.5) * d * 0.7, zz = z + (rg(x * 5.7 + z * 1.9 + seme) - 0.5) * d * 0.7;
    if (salta && salta(xx, zz)) continue;
    out.push([xx, zz, Math.atan2(fx - xx, fz - zz) + (rg(x + z + seme) - 0.5) * 0.4]);
  }
  return out;
}

// ------------------------------------------------------------------ le insegne al neon: le lettere sono tubi luminosi (una tela con il bagliore) che si accendono
export function neon(testo, { colore = '#FF3A6A', alto = 0.5, dim = 220 } = {}) {
  const lettere = [...testo], cv = document.createElement('canvas'), c0 = cv.getContext('2d');
  c0.font = M.font(dim, 900, 'Sub'); const larg = lettere.map((l) => (l === ' ' ? dim * 0.35 : c0.measureText(l).width));
  const tot = larg.reduce((s, v) => s + v, 0) + dim * 0.4;
  const grp = new THREE.Group(), pezzi = [];
  let x = -tot / 2 + dim * 0.2;
  lettere.forEach((l, i) => {
    if (l === ' ') { x += larg[i]; return; }
    const w = larg[i] + dim * 0.5, h = dim * 1.5;
    const tx = carta((c) => { c.font = M.font(dim, 900, 'Sub'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.shadowColor = colore; c.shadowBlur = dim * 0.18; c.strokeStyle = colore; c.lineWidth = dim * 0.07; for (let k = 0; k < 3; k++) c.strokeText(l, w / 2, h / 2);
      c.shadowBlur = 0; c.strokeStyle = '#FFFFFF'; c.lineWidth = dim * 0.025; c.strokeText(l, w / 2, h / 2); }, Math.ceil(w), Math.ceil(h));
    const sc = alto / dim;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * sc, h * sc), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.x = (x + larg[i] / 2) * sc; grp.add(m);
    const spento = new THREE.Mesh(new THREE.PlaneGeometry(w * sc, h * sc), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0.22, color: 0x555555, fog: false }));
    spento.position.copy(m.position); spento.position.z = -0.002; grp.add(spento);
    pezzi.push({ m, spento, l });
    x += larg[i];
  });
  grp.lettere = pezzi;
  // accesa(i) in 0..1; tremolio per le lettere che si accendono o si spengono
  grp.accendi = (fn) => pezzi.forEach((p, i) => { const k = fn(i); p.m.visible = k > 0.02; p.m.material.opacity = k; p.spento.visible = true; });
  return grp;
}
