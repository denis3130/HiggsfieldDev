// taxi.js: il taxi dell'episodio (e quello del vecchio tassista di fiducia, con un altro colore). Muso verso +z, il guidatore a +x.
// Carrozzeria, portiere, sedili, cruscotto e volante sono modelli fatti con oggetti.py (una superficie sola ciascuno); ruote col tornio;
// vetri, fari, insegna, navigatore e tassametro qui. I posti (dove sta il bacino di chi siede) sono in POSTI.
import * as THREE from 'three';
import { toon } from '../../taxi-scheda/sets/pupazzo.js';
import { modello, tornio, scatola } from './modelli.js';

export const PAV = 0.215;                                            // il pavimento dentro (y)
// i posti: x, z del bacino (y = PAV: l'origine del pupazzo seduto sta sul pavimento, il cuscino è a 0,49)
export const POSTI = { guida: [0.36, 0.30], davanti: [-0.36, 0.30], dietroS: [0.4, -0.58], dietroC: [0.0, -0.58], dietroD: [-0.4, -0.58] };
const PORTE = { AS: [1, 0.375, 0.335], AD: [-1, 0.375, 0.335], PS: [1, -0.38, 0.35], PD: [-1, -0.38, 0.35] };

function vetroMat() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, 'rgba(170,200,255,0.10)'); g.addColorStop(0.45, 'rgba(170,200,255,0.05)');
  g.addColorStop(0.5, 'rgba(220,235,255,0.22)'); g.addColorStop(0.56, 'rgba(170,200,255,0.05)'); g.addColorStop(1, 'rgba(120,150,210,0.12)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
}
function testoTex(w, h, disegna) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); disegna(c, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function taxi({ colore = '#ECEBE4', insegna = 'TAXI', interni = '#2B2A30', vecchio = false } = {}) {
  const g = new THREE.Group(); g.name = 'taxi';
  const corpo = new THREE.Group(); g.add(corpo);                    // tutto quello che si inclina quando sale l'uomo enorme
  corpo.add(await modello('taxi_scocca', { colore, spessore: 0.009 }));
  corpo.add(await modello('taxi_paraurti', { spessore: 0.006 }));
  corpo.add(await modello('taxi_sedili', { colore: interni, spessore: 0.006 }));
  corpo.add(await modello('taxi_cruscotto', { spessore: 0.005 }));
  const volante = await modello('taxi_volante', { spessore: 0.003 }); corpo.add(volante);
  const vetro = vetroMat();
  // le portiere: girano intorno al bordo davanti, verso fuori
  const porte = {};
  for (const [n, [lato, zc, hz]] of Object.entries(PORTE)) {
    const cern = new THREE.Group(); cern.position.set(lato * 0.75, 0, zc + hz); corpo.add(cern);
    const p = await modello('taxi_porta' + n, { colore, spessore: 0.009 }); p.position.set(-lato * 0.75, 0, -(zc + hz)); cern.add(p);
    const v = new THREE.Mesh(new THREE.PlaneGeometry(2 * hz - 0.12, 0.5), vetro); v.rotation.y = Math.PI / 2; v.position.set(lato * 0.738 - lato * 0.75, 1.1, zc - (zc + hz)); cern.add(v);
    porte[n] = { cern, lato, apri: (k) => { cern.rotation.y = -lato * k * 1.05; } };
  }
  // i vetri fissi: parabrezza, lunotto, finestrini piccoli dietro
  { const v = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.6), vetro); v.position.set(0, 1.11, 0.8); v.rotation.x = -0.5515; corpo.add(v);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.5), vetro); l.position.set(0, 1.11, -1.43); corpo.add(l);
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.48), vetro); q.rotation.y = Math.PI / 2; q.position.set(s * 0.738, 1.1, -1.03); corpo.add(q); } }
  // le ruote (gomma e cerchio col tornio)
  const ruote = [];
  const gomma = [[0.17, -0.09], [0.24, -0.095], [0.268, -0.075], [0.275, 0], [0.268, 0.075], [0.24, 0.095], [0.17, 0.09]];
  const cerchio = [[0.0, 0.07], [0.12, 0.072], [0.16, 0.08], [0.175, 0.07], [0.175, -0.05], [0.0, -0.05]];
  for (const [x, z] of [[0.62, 1.0], [-0.62, 1.0], [0.62, -1.0], [-0.62, -1.0]]) {
    const r = new THREE.Group(); r.position.set(x, 0.275, z); g.add(r);
    const asse = new THREE.Group(); asse.rotation.z = Math.PI / 2 * (x > 0 ? -1 : 1); r.add(asse);
    asse.add(tornio(gomma, '#1A1A1E', { spessore: 0.005 }));
    const c = tornio(cerchio, vecchio ? '#D8D4C8' : '#B9BEC6', { spessore: 0.003, seg: 10 }); asse.add(c);
    ruote.push(r);
  }
  // fari e fanali (si accendono da soli di notte), l'insegna sul tetto
  const luceFari = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFF1C8).multiplyScalar(0.75) }), luceStop = new THREE.MeshBasicMaterial({ color: 0xFF2A2A });
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), luceFari); f.position.set(s * 0.5, 0.58, 1.502); corpo.add(f);
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), luceStop); st.position.set(s * 0.52, 0.62, -1.502); st.rotation.y = Math.PI; corpo.add(st);
  }
  let segno = null;
  if (insegna) {
    const tx = testoTex(512, 128, (c, w, h) => { c.fillStyle = vecchio ? '#F3D36B' : '#FFF6D8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1A1A1A'; c.font = '900 96px Sub, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(insegna, w / 2, h / 2 + 6); });
    const mat = new THREE.MeshBasicMaterial({ map: tx }), lato = toon('#E9E3CF');
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.16), [lato, lato, lato, lato, mat, mat]); box.position.set(0, 1.52, -0.15); box.rotation.y = 0; corpo.add(box);
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.432, 0.132, 0.172), new THREE.MeshBasicMaterial({ color: 0x0c0c0f, side: THREE.BackSide })); o.position.copy(box.position); corpo.add(o);
    segno = { box, mat, accesa: (k) => { mat.color.setScalar(0.25 + 0.75 * k); } };
  }
  // il navigatore (sul cruscotto in mezzo, guarda dietro) e il tassametro: lo schermo lo disegna il film (tela 640×400 e 256×96)
  const nav = { tela: document.createElement('canvas') }; nav.tela.width = 640; nav.tela.height = 400;
  nav.tex = new THREE.CanvasTexture(nav.tela); nav.tex.colorSpace = THREE.SRGBColorSpace; nav.tex.anisotropy = 8;
  { const sup = new THREE.Group(); sup.position.set(0.02, 0.96, 0.84); sup.rotation.x = -0.32; corpo.add(sup);
    const cornice = scatola(0.27, 0.175, 0.02, '#111114', { spessore: 0.003 }); sup.add(cornice);
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.156), new THREE.MeshBasicMaterial({ map: nav.tex, toneMapped: false })); sch.position.z = -0.0105; sch.rotation.y = Math.PI; sup.add(sch);
    const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08), toon('#111114')); asta.position.set(0, -0.1, 0.01); sup.add(asta);
    nav.gruppo = sup; nav.schermo = sch; }
  const met = { tela: document.createElement('canvas') }; met.tela.width = 256; met.tela.height = 96;
  met.tex = new THREE.CanvasTexture(met.tela); met.tex.colorSpace = THREE.SRGBColorSpace;
  { const sup = new THREE.Group(); sup.position.set(-0.2, 0.9, 0.82); sup.rotation.x = -0.25; corpo.add(sup);
    sup.add(scatola(0.16, 0.06, 0.07, '#18181B', { spessore: 0.003 }));
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.042), new THREE.MeshBasicMaterial({ map: met.tex, toneMapped: false })); sch.position.z = -0.0355; sch.rotation.y = Math.PI; sup.add(sch);
    const tx = testoTex(256, 64, (c, w, h) => { c.fillStyle = '#18181B'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8C44A'; c.font = '800 44px Sub'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', w / 2, h / 2 + 3); });
    const et = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.017), new THREE.MeshBasicMaterial({ map: tx })); et.position.set(0, 0.04, -0.0355); et.rotation.y = Math.PI; sup.add(et);
    met.gruppo = sup; }
  // lo specchietto dentro
  { const sp = scatola(0.2, 0.06, 0.025, '#151518', { spessore: 0.003 }); sp.position.set(0, 1.3, 0.62); sp.rotation.x = -0.1; corpo.add(sp);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1), toon('#151518')); a.position.set(0, 1.36, 0.64); corpo.add(a); }
  // la luce di cortesia (dentro) e la luce dello schermo del navigatore
  const plafo = new THREE.SpotLight(0xFFE2B0, 0, 2.6, 1.15, 0.9, 2); plafo.position.set(0, 1.36, -0.25); plafo.target.position.set(0, 0.5, -0.55); corpo.add(plafo, plafo.target);   // la luce di cortesia illumina in giù (non il tetto)
  const navLuce = new THREE.PointLight(0x8FB8FF, 0, 1.6, 1.8); navLuce.position.set(0.02, 0.98, 0.7); corpo.add(navLuce);
  return {
    g, corpo, porte, ruote, volante, segno, nav, met, plafo, navLuce,
    // la carrozzeria si abbassa e si inclina verso il lato (lato = +1 / -1) quando sale l'uomo enorme
    peso(k, lato = -1) { corpo.position.y = -0.035 * k; corpo.rotation.z = lato * 0.035 * k; },
    gira(dist) { for (const r of ruote) r.rotation.x = dist / 0.275; },
  };
}
