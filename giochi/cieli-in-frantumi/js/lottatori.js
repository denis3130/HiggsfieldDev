// I lottatori di «Cieli in frantumi»: personaggi ORIGINALI.
// Ogni corpo è UNA superficie sola: forme morbide (capsule, ellissoidi) fuse con un'unione levigata e trasformate
// in maglia col marching cubes; poi ogni vertice prende i pesi delle ossa vicine (SkinnedMesh), così si piega
// con lo scheletro senza pezzi incollati. Colori pieni per zona (pelle, vestiti, capelli), cel shading e contorno.
import { THREE, toon, aggiungiContorno } from './stile.js';
import { EDGE, TRI } from './mc_tabelle.js';

// ---------- scheletro (posizioni di riposo, metri; il personaggio guarda verso +z, la sua sinistra è +x) ----------
// A-pose: braccia aperte di ~35°, gambe leggermente divaricate, così le forme non si fondono tra loro.
const S35 = Math.sin(0.61), C35 = Math.cos(0.61), S5 = Math.sin(0.09), C5 = Math.cos(0.09);
export function giunti(p = {}) {
  const k = p.scala ?? 1, sp = p.spalle ?? 0.19, ba = p.braccio ?? 0.30, av = p.avambraccio ?? 0.27, co = p.coscia ?? 0.45, ga = p.gamba ?? 0.43;
  const J = {};
  J.radice = [0, 1.0, 0];
  J.spina = [0, 1.18, 0];
  J.petto = [0, 1.38, 0];
  J.collo = [0, 1.55, 0];
  J.testa = [0, 1.62, 0];
  for (const [l, s] of [['S', 1], ['D', -1]]) {
    J['braccio' + l] = [s * sp, 1.5, 0];
    J['avambraccio' + l] = [s * (sp + ba * S35), 1.5 - ba * C35, 0];
    J['mano' + l] = [s * (sp + (ba + av) * S35), 1.5 - (ba + av) * C35, 0];
    J['coscia' + l] = [s * 0.1, 0.96, 0];
    J['gamba' + l] = [s * (0.1 + co * S5), 0.96 - co * C5, 0];
    J['piede' + l] = [s * (0.1 + (co + ga) * S5), 0.96 - (co + ga) * C5, 0];
  }
  for (const n in J) J[n] = J[n].map((v) => v * k);
  return J;
}
const PADRE = {
  radice: null, spina: 'radice', petto: 'spina', collo: 'petto', testa: 'collo',
  braccioS: 'petto', avambraccioS: 'braccioS', manoS: 'avambraccioS', braccioD: 'petto', avambraccioD: 'braccioD', manoD: 'avambraccioD',
  cosciaS: 'radice', gambaS: 'cosciaS', piedeS: 'gambaS', cosciaD: 'radice', gambaD: 'cosciaD', piedeD: 'gambaD',
};
export const OSSA = Object.keys(PADRE);

// ---------- funzioni di distanza (SDF) ----------
const v3 = (a) => new THREE.Vector3(...a);
function capsula(a, b, ra, rb) { return { t: 'c', a: v3(a), b: v3(b), ra, rb: rb ?? ra }; }
function ellissoide(c, r) { return { t: 'e', c: v3(c), r: v3(r) }; }
const _p = new THREE.Vector3(), _ba = new THREE.Vector3(), _pa = new THREE.Vector3();
function distanza(f, x, y, z) {
  if (f.t === 'c') { // capsula a raggio variabile (cono arrotondato semplificato)
    _pa.set(x - f.a.x, y - f.a.y, z - f.a.z); _ba.subVectors(f.b, f.a);
    const h = Math.min(1, Math.max(0, _pa.dot(_ba) / _ba.lengthSq()));
    const dx = _pa.x - _ba.x * h, dy = _pa.y - _ba.y * h, dz = _pa.z - _ba.z * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (f.ra + (f.rb - f.ra) * h);
  }
  // ellissoide (approssimazione di Inigo Quilez)
  const px = (x - f.c.x) / f.r.x, py = (y - f.c.y) / f.r.y, pz = (z - f.c.z) / f.r.z;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / f.r.x, qy = py / f.r.y, qz = pz / f.r.z, k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-6;
  return k0 * (k0 - 1) / k1;
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

// ---------- il cast (originale) ----------
// zone: pelle, sopra (maglia/giacca), sotto (pantaloni), scarpe, guanti, fascia, capelli, extra
export const ROSTER = [
  {
    id: 'arden', tipoSuper: 'SUPER', nome: 'Arden', titolo: 'Il pugno del vento', descrizione: 'Equilibrato. Combo pulite e una sfera d\'aria compressa.',
    corpo: { scala: 1.0, spalle: 0.2, massa: 1.0, capelli: 'ciuffo' },
    colori: [
      { nome: 'Mare', pelle: '#e9b48f', sopra: '#16a58f', sotto: '#1d2547', scarpe: '#2a2a33', guanti: '#f3efe6', fascia: '#f3efe6', capelli: '#5a3624', occhi: '#2e1c14', energia: '#7ff5ff' },
      { nome: 'Brace', pelle: '#e9b48f', sopra: '#c8412f', sotto: '#2c2321', scarpe: '#1c1c22', guanti: '#f3d9a0', fascia: '#f3d9a0', capelli: '#2a1a12', occhi: '#2e1c14', energia: '#ffb36b' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Sfera di vento', descrizione: 'Lancia una sfera d\'aria dritta.' },
      { id: 'carica', nome: 'Pugno a raffica', descrizione: 'Scatta in avanti e solleva l\'avversario.' },
      { id: 'pilastro', nome: 'Vortice', descrizione: 'Colonna d\'aria che sale contro chi salta.' },
    ],
    supers: { uno: 'Tempesta a palmo aperto', tre: 'Mille venti' },
  },
  {
    id: 'mira', tipoSuper: 'SUPER_RAFFICA', nome: 'Mira', titolo: 'La scia viola', descrizione: 'Velocissima. Scatti lunghi e calci a raffica.',
    corpo: { scala: 0.94, spalle: 0.17, massa: 0.85, capelli: 'coda', petto: 'f' },
    colori: [
      { nome: 'Notte', pelle: '#f1c7a6', sopra: '#6c3fd4', sotto: '#2b1f52', scarpe: '#f2f2f2', guanti: '#2b1f52', fascia: '#ff8a2a', capelli: '#1d2140', occhi: '#3a1a12', energia: '#d38bff' },
      { nome: 'Lime', pelle: '#f1c7a6', sopra: '#3fbf6a', sotto: '#1b3a2a', scarpe: '#1b1b1b', guanti: '#1b3a2a', fascia: '#ffe14d', capelli: '#7a2f1e', occhi: '#3a1a12', energia: '#b9ff7a' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Stella cadente', descrizione: 'Un dardo viola rapido.' },
      { id: 'carica', nome: 'Scia', descrizione: 'Attraversa lo schermo con un calcio.' },
      { id: 'pilastro', nome: 'Ruota alta', descrizione: 'Calcio rotante verso l\'alto.' },
    ],
    supers: { uno: 'Pioggia di stelle', tre: 'Cometa viola' },
  },
  {
    id: 'brakk', tipoSuper: 'SUPER_ONDA', nome: 'Brakk', titolo: 'Il martello di pietra', descrizione: 'Lento ma devastante. Ogni colpo pesa il doppio.',
    corpo: { scala: 1.1, spalle: 0.25, massa: 1.35, capelli: 'barba' },
    colori: [
      { nome: 'Cava', pelle: '#b97c55', sopra: '#c8323c', sotto: '#5b4636', scarpe: '#3a2a20', guanti: '#3a2a20', fascia: '#e6c068', capelli: '#2b1d16', occhi: '#1c120c', energia: '#ffcf6b' },
      { nome: 'Ghiaccio', pelle: '#b97c55', sopra: '#2f6fb3', sotto: '#2b2f3a', scarpe: '#20242c', guanti: '#20242c', fascia: '#cfe8ff', capelli: '#3b3b3b', occhi: '#1c120c', energia: '#9fe0ff' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Masso', descrizione: 'Scaglia un masso pesante.' },
      { id: 'carica', nome: 'Spallata', descrizione: 'Carica a testa bassa.' },
      { id: 'pilastro', nome: 'Terremoto', descrizione: 'Colpisce il suolo: una colonna di roccia sale.' },
    ],
    supers: { uno: 'Frana', tre: 'Montagna che cade' },
  },
  {
    id: 'lio', tipoSuper: 'SUPER', nome: 'Lio', titolo: 'Il prodigio blu', descrizione: 'Colpisce da lontano. Raggi lunghi e trappole di luce.',
    corpo: { scala: 0.97, spalle: 0.18, massa: 0.9, capelli: 'spettinati', cappotto: true },
    colori: [
      { nome: 'Cobalto', pelle: '#f0c39e', sopra: '#f4f4f0', sotto: '#2f4fc0', scarpe: '#1e2a55', guanti: '#2f4fc0', fascia: '#2f4fc0', capelli: '#2a3f9e', occhi: '#18224a', energia: '#6fb6ff' },
      { nome: 'Corvo', pelle: '#f0c39e', sopra: '#2a2a30', sotto: '#8a1f2b', scarpe: '#111114', guanti: '#8a1f2b', fascia: '#8a1f2b', capelli: '#e8e2d6', occhi: '#18224a', energia: '#ff6f8a' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Lancia di luce', descrizione: 'Un raggio corto e veloce.' },
      { id: 'carica', nome: 'Specchio', descrizione: 'Appare dietro l\'avversario e lo spinge.' },
      { id: 'pilastro', nome: 'Faro', descrizione: 'Raggio verticale che cade dall\'alto.' },
    ],
    supers: { uno: 'Raggio del prodigio', tre: 'Cielo di luce' },
  },
  {
    id: 'vex', tipoSuper: 'SUPER_FALCE', nome: 'Vex', titolo: 'La lama verde', descrizione: 'Aggressivo. Pressione continua e teletrasporti.',
    corpo: { scala: 1.02, spalle: 0.21, massa: 1.05, capelli: 'cresta' },
    colori: [
      { nome: 'Bosco', pelle: '#e7c2a8', sopra: '#2f5a3a', sotto: '#1a1f1c', scarpe: '#101312', guanti: '#101312', fascia: '#b3202e', capelli: '#b3202e', occhi: '#3d0f12', energia: '#7dff9a' },
      { nome: 'Sabbia', pelle: '#e7c2a8', sopra: '#c8a05a', sotto: '#3a2f24', scarpe: '#211a14', guanti: '#211a14', fascia: '#2b2b2b', capelli: '#2b2b2b', occhi: '#3d0f12', energia: '#ffe08a' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Falce', descrizione: 'Un fendente d\'energia a mezzaluna.' },
      { id: 'carica', nome: 'Assalto', descrizione: 'Si lancia con una ginocchiata.' },
      { id: 'pilastro', nome: 'Spine', descrizione: 'Spine verdi che escono dal suolo.' },
    ],
    supers: { uno: 'Taglio del bosco', tre: 'Giardino di spine' },
  },
  {
    id: 'nadia', tipoSuper: 'SUPER_RAFFICA', nome: 'Nadia', titolo: 'Il loto di ferro', descrizione: 'Gambe micidiali. Calci lunghi e contrattacchi.',
    corpo: { scala: 0.96, spalle: 0.18, massa: 0.92, capelli: 'treccia', petto: 'f', veste: true },
    colori: [
      { nome: 'Ocra', pelle: '#d9a07a', sopra: '#d99a2f', sotto: '#7a1f2b', scarpe: '#3a1a14', guanti: '#7a1f2b', fascia: '#7a1f2b', capelli: '#2a1612', occhi: '#2a1410', energia: '#ffd36b' },
      { nome: 'Giada', pelle: '#d9a07a', sopra: '#2f9d84', sotto: '#1d3b3a', scarpe: '#12201f', guanti: '#1d3b3a', fascia: '#f2e6c8', capelli: '#4a2a1a', occhi: '#2a1410', energia: '#8affd8' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Petalo', descrizione: 'Un disco d\'energia che gira.' },
      { id: 'carica', nome: 'Calcio volante', descrizione: 'Attraversa lo schermo con un calcio in volo.' },
      { id: 'pilastro', nome: 'Loto', descrizione: 'Calcio a mezzaluna verso l\'alto.' },
    ],
    supers: { uno: 'Cento petali', tre: 'Loto che sboccia' },
  },
];
// Lottatori modellati di Voidrise (personaggi di Denis): stesso formato del roster, con `modello` al posto del corpo procedurale.
export const ROSTER_MODELLI = [
  {
    id: 'ren', modello: 'ren', tipoSuper: 'SUPER', nome: 'Ren', titolo: 'Il pugno della cascata', descrizione: 'Equilibrato. Combo pulite e un\'onda d\'energia azzurra.',
    corpo: { scala: 1.0, massa: 1.0 },
    colori: [
      { nome: 'Originale', sopra: '#1f6f63', energia: '#62f0ff' },
      { nome: 'Notte', sopra: '#3b3f78', energia: '#9aa8ff', tinta: '#b4bcff' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Sfera d\'acqua', descrizione: 'Lancia una sfera d\'energia dritta.' },
      { id: 'carica', nome: 'Calcio risalente', descrizione: 'Entra con un calcio volante che solleva.' },
      { id: 'pilastro', nome: 'Colonna di schiuma', descrizione: 'Una colonna d\'energia sale contro chi salta.' },
    ],
    supers: { uno: 'Onda della cascata', tre: 'Cascata infinita' },
  },
  {
    id: 'kael', modello: 'kael', tipoSuper: 'SUPER_FALCE', nome: 'Kael', titolo: 'Il vento viola', descrizione: 'Aggressivo. Fendenti d\'energia e pressione continua.',
    corpo: { scala: 1.0, massa: 1.0 },
    colori: [
      { nome: 'Originale', sopra: '#4a2a6a', energia: '#c98bff' },
      { nome: 'Brace', sopra: '#6a2a2a', energia: '#ff9a6b', tinta: '#ffc8b0' },
    ],
    aiuti: [
      { id: 'sfera', nome: 'Mezzaluna', descrizione: 'Un fendente d\'energia a mezzaluna.' },
      { id: 'carica', nome: 'Scatto viola', descrizione: 'Attraversa lo schermo con un calcio volante.' },
      { id: 'pilastro', nome: 'Pilastro viola', descrizione: 'Spine d\'energia escono dal suolo.' },
    ],
    supers: { uno: 'Lame del vuoto', tre: 'Il vuoto che divora' },
  },
];
export const PER_ID = Object.fromEntries([...ROSTER, ...ROSTER_MODELLI].map((r) => [r.id, r]));

// ---------- forme del corpo ----------
// Ogni forma: { f: sdf, osso, zona, k (levigatura con il resto) }
function forme(def) {
  const c = def.corpo, J = giunti(c), m = c.massa ?? 1, f = [];
  const add = (sdf, osso, zona, k = 0.05) => f.push({ sdf, osso, zona, k });
  const P = (n, dx = 0, dy = 0, dz = 0) => [J[n][0] + dx, J[n][1] + dy, J[n][2] + dz];
  const g = c.scala ?? 1;
  // busto
  add(ellissoide(P('radice', 0, 0.02, 0), [0.15 * m ** 0.6 * g, 0.12 * g, 0.11 * m ** 0.5 * g]), 'radice', 'sotto', 0.08);
  add(capsula(P('radice', 0, 0.08), P('spina', 0, 0.05), 0.12 * m ** 0.55 * g, 0.125 * m ** 0.55 * g), 'spina', 'sopra', 0.08);
  add(ellissoide(P('petto', 0, 0.04, 0.0), [0.175 * m ** 0.6 * g, 0.15 * g, 0.115 * m ** 0.5 * g]), 'petto', 'sopra', 0.09);
  if (c.petto === 'f') { for (const s of [1, -1]) add(ellissoide(P('petto', s * 0.065 * g, 0.03, 0.08 * g), [0.058 * g, 0.05 * g, 0.045 * g]), 'petto', 'sopra', 0.05); }
  // spalle e trapezi
  for (const s of [1, -1]) add(ellissoide(P(s > 0 ? 'braccioS' : 'braccioD', -s * 0.02, 0.0), [0.075 * m ** 0.6 * g, 0.06 * g, 0.07 * m ** 0.5 * g]), 'petto', 'sopra', 0.07);
  // collo e testa (testa anime un po' grande)
  add(capsula(P('collo', 0, -0.02), P('testa', 0, 0.02), 0.052 * g, 0.048 * g), 'collo', 'pelle', 0.05);
  const RT = 0.118 * g; // raggio testa
  const ct = P('testa', 0, 0.1 * g, 0.01);
  add(ellissoide(ct, [RT * 0.92, RT * 1.04, RT * 0.98]), 'testa', 'pelle', 0.04);
  add(ellissoide([ct[0], ct[1] - 0.065 * g, ct[2] + 0.035 * g], [RT * 0.62, RT * 0.5, RT * 0.62]), 'testa', 'pelle', 0.06); // mascella
  add(ellissoide([ct[0], ct[1] - 0.005 * g, ct[2] + RT * 0.95], [0.016 * g, 0.022 * g, 0.02 * g]), 'testa', 'pelle', 0.02); // naso
  for (const s of [1, -1]) add(ellissoide([ct[0] + s * RT * 0.9, ct[1] - 0.01, ct[2]], [0.018 * g, 0.03 * g, 0.022 * g]), 'testa', 'pelle', 0.02); // orecchie
  // capelli
  const cap = (centro, r, k = 0.03) => add(ellissoide(centro, r), 'testa', 'capelli', k);
  const capC = (a, b, ra, rb, k = 0.03) => add(capsula(a, b, ra, rb), 'testa', 'capelli', k);
  const top = [ct[0], ct[1] + RT * 0.35, ct[2] - RT * 0.12];
  if (c.capelli === 'ciuffo') {
    cap(top, [RT * 1.0, RT * 0.78, RT * 1.02]);
    capC([ct[0] + 0.02, ct[1] + RT * 0.7, ct[2] + RT * 0.5], [ct[0] + 0.07, ct[1] + RT * 1.2, ct[2] - RT * 0.5], 0.04 * g, 0.012 * g);
    capC([ct[0] - 0.05, ct[1] + RT * 0.6, ct[2] + RT * 0.55], [ct[0] - 0.09, ct[1] + RT * 1.05, ct[2] - RT * 0.6], 0.035 * g, 0.01 * g);
    capC([ct[0] + 0.07, ct[1] + RT * 0.55, ct[2] + RT * 0.5], [ct[0] + 0.12, ct[1] + RT * 0.7, ct[2] - RT * 0.7], 0.03 * g, 0.01 * g);
  } else if (c.capelli === 'coda') {
    cap(top, [RT * 1.0, RT * 0.8, RT * 1.02]);
    cap([ct[0], ct[1] + RT * 0.5, ct[2] + RT * 0.62], [RT * 0.9, RT * 0.3, RT * 0.35]); // frangia
    capC([ct[0], ct[1] + RT * 0.85, ct[2] - RT * 0.7], [ct[0], ct[1] + RT * 0.4, ct[2] - RT * 1.9], 0.05 * g, 0.04 * g, 0.03);
    capC([ct[0], ct[1] + RT * 0.4, ct[2] - RT * 1.9], [ct[0], ct[1] - RT * 1.6, ct[2] - RT * 2.3], 0.04 * g, 0.012 * g, 0.03);
  } else if (c.capelli === 'barba') {
    cap([ct[0], ct[1] - 0.075 * g, ct[2] + 0.05 * g], [RT * 0.72, RT * 0.55, RT * 0.55], 0.04);
    cap([ct[0], ct[1] - 0.12 * g, ct[2] + 0.07 * g], [RT * 0.4, RT * 0.42, RT * 0.35], 0.04);
  } else if (c.capelli === 'spettinati') {
    cap(top, [RT * 1.04, RT * 0.82, RT * 1.06]);
    for (let i = 0; i < 6; i++) {
      const a = -1.2 + i * 0.48;
      capC([ct[0] + Math.sin(a) * RT * 0.6, ct[1] + RT * 0.6, ct[2] + Math.cos(a) * RT * 0.3], [ct[0] + Math.sin(a) * RT * 1.25, ct[1] + RT * (0.25 + (i % 2) * 0.3), ct[2] + Math.cos(a) * RT * 0.55 - RT * 0.3], 0.035 * g, 0.008 * g);
    }
  } else if (c.capelli === 'cresta') {
    cap([ct[0], ct[1] + RT * 0.25, ct[2] - RT * 0.1], [RT * 0.93, RT * 0.7, RT * 0.98], 0.02);
    capC([ct[0], ct[1] + RT * 0.95, ct[2] + RT * 0.6], [ct[0], ct[1] + RT * 1.45, ct[2] - RT * 0.2], 0.04 * g, 0.03 * g);
    capC([ct[0], ct[1] + RT * 1.45, ct[2] - RT * 0.2], [ct[0], ct[1] + RT * 1.1, ct[2] - RT * 1.3], 0.03 * g, 0.012 * g);
  } else if (c.capelli === 'treccia') {
    cap(top, [RT * 1.0, RT * 0.8, RT * 1.03]);
    let a = [ct[0], ct[1] + RT * 0.1, ct[2] - RT * 0.9];
    for (let i = 0; i < 5; i++) { const b = [a[0], a[1] - 0.075 * g, a[2] - 0.012 * g]; capC(a, b, 0.036 * g * (1 - i * 0.12), 0.03 * g * (1 - i * 0.12), 0.015); a = b; }
  }
  // braccia
  for (const [l, s] of [['S', 1], ['D', -1]]) {
    const sp = J['braccio' + l], go = J['avambraccio' + l], po = J['mano' + l];
    add(capsula(sp, go, 0.062 * m ** 0.6 * g, 0.048 * m ** 0.55 * g), 'braccio' + l, c.cappotto ? 'sopra' : (def.id === 'brakk' ? 'pelle' : 'sopra'), 0.04);
    add(capsula(go, po, 0.047 * m ** 0.55 * g, 0.038 * m ** 0.5 * g), 'avambraccio' + l, c.cappotto ? 'sopra' : 'pelle', 0.035);
    // pugno (guanto): un blocco arrotondato oltre il polso
    const dir = new THREE.Vector3(...po).sub(v3(go)).normalize();
    const pc = v3(po).addScaledVector(dir, 0.055 * g);
    add(ellissoide([pc.x, pc.y, pc.z], [0.05 * g * m ** 0.3, 0.058 * g, 0.045 * g * m ** 0.3]), 'mano' + l, 'guanti', 0.025);
    // fascia al polso
    add(capsula(v3(po).addScaledVector(dir, -0.03).toArray(), v3(po).addScaledVector(dir, 0.005).toArray(), 0.043 * g * m ** 0.4), 'avambraccio' + l, 'guanti', 0.012);
  }
  // gambe
  for (const [l] of [['S'], ['D']]) {
    const an = J['coscia' + l], gi = J['gamba' + l], ca = J['piede' + l];
    add(capsula(an, gi, 0.088 * m ** 0.6 * g, 0.064 * m ** 0.55 * g), 'coscia' + l, 'sotto', 0.06);
    add(capsula(gi, ca, 0.062 * m ** 0.55 * g, 0.046 * m ** 0.5 * g), 'gamba' + l, 'sotto', 0.04);
    // stivale/scarpa
    add(capsula([ca[0], ca[1] + 0.07 * g, ca[2] - 0.01], [ca[0], ca[1] - 0.02, ca[2] + 0.005], 0.055 * g, 0.05 * g), 'piede' + l, 'scarpe', 0.03);
    add(capsula([ca[0], ca[1] - 0.045 * g, ca[2] - 0.04 * g], [ca[0], ca[1] - 0.055 * g, ca[2] + 0.15 * g], 0.042 * g, 0.036 * g), 'piede' + l, 'scarpe', 0.03);
  }
  // fascia in vita
  add(ellissoide([0, J.radice[1] + 0.1 * g, 0], [0.138 * g * m ** 0.6, 0.032 * g, 0.118 * g * m ** 0.5]), 'spina', 'fascia', 0.02);
  // cappotto lungo (Lio) e veste (Nadia): falde attaccate al bacino
  if (c.cappotto || c.veste) {
    const lun = c.cappotto ? 0.5 : 0.36, lar = c.cappotto ? 0.17 : 0.16;
    for (const s of [1, -1]) add(capsula([s * 0.08 * g, J.radice[1] + 0.02, -0.02], [s * lar * g, J.radice[1] - lun * g, -0.05 * g], 0.1 * g, 0.035 * g), 'coscia' + (s > 0 ? 'S' : 'D'), 'sopra', 0.05);
    add(capsula([0, J.radice[1], -0.08 * g], [0, J.radice[1] - lun * g, -0.12 * g], 0.1 * g, 0.03 * g), 'radice', 'sopra', 0.06);
  }
  return { forme: f, J, RT, ct };
}

// ---------- marching cubes ----------
const CORNER = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EDGE_C = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
// per ogni spigolo: [dx,dy,dz dell'angolo di partenza, asse]
const EDGE_G = EDGE_C.map(([a, b]) => { const A = CORNER[a], B = CORNER[b]; const ax = A[0] !== B[0] ? 0 : A[1] !== B[1] ? 1 : 2; const o = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.min(A[2], B[2])]; return [o[0], o[1], o[2], ax]; });

function costruisciMaglia(def, h = 0.026) {
  const { forme: F, J, RT, ct } = forme(def);
  const g = def.corpo.scala ?? 1;
  const min = [-0.75 * g, -0.12, -0.5 * g], max = [0.75 * g, 2.12 * g, 0.42 * g];
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const N = nx * ny * nz, campo = new Float32Array(N);
  // limiti di ogni forma per saltare i calcoli lontani
  const lim = F.map((f) => { const s = f.sdf; if (s.t === 'c') { const r = Math.max(s.ra, s.rb) + 0.08; return [Math.min(s.a.x, s.b.x) - r, Math.max(s.a.x, s.b.x) + r, Math.min(s.a.y, s.b.y) - r, Math.max(s.a.y, s.b.y) + r, Math.min(s.a.z, s.b.z) - r, Math.max(s.a.z, s.b.z) + r]; } const r = s.r; const e = 0.08; return [s.c.x - r.x - e, s.c.x + r.x + e, s.c.y - r.y - e, s.c.y + r.y + e, s.c.z - r.z - e, s.c.z + r.z + e]; });
  for (let k = 0; k < nz; k++) { const z = min[2] + k * h; for (let j = 0; j < ny; j++) { const y = min[1] + j * h; for (let i = 0; i < nx; i++) { const x = min[0] + i * h; let d = 1;
    for (let q = 0; q < F.length; q++) { const L = lim[q]; if (x < L[0] || x > L[1] || y < L[2] || y > L[3] || z < L[4] || z > L[5]) continue; const dq = distanza(F[q].sdf, x, y, z); d = d === 1 ? dq : smin(d, dq, F[q].k); }
    campo[i + nx * (j + ny * k)] = d; } } }
  const idx = (i, j, k) => i + nx * (j + ny * k);
  const spigolo = new Int32Array(N * 3).fill(-1);
  const pos = [], tri = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let ci = 0; const val = [];
    for (let c = 0; c < 8; c++) { const C = CORNER[c]; const v = campo[idx(i + C[0], j + C[1], k + C[2])]; val.push(v); if (v < 0) ci |= 1 << c; }
    const e = EDGE[ci]; if (e === 0) continue;
    const vid = new Array(12);
    for (let s = 0; s < 12; s++) { if (!(e & (1 << s))) continue; const G = EDGE_G[s]; const gi = idx(i + G[0], j + G[1], k + G[2]) * 3 + G[3];
      if (spigolo[gi] < 0) { const [a, b] = EDGE_C[s]; const va = val[a], vb = val[b], t = va / (va - vb); const A = CORNER[a], B = CORNER[b];
        pos.push(min[0] + (i + A[0] + (B[0] - A[0]) * t) * h, min[1] + (j + A[1] + (B[1] - A[1]) * t) * h, min[2] + (k + A[2] + (B[2] - A[2]) * t) * h); spigolo[gi] = pos.length / 3 - 1; }
      vid[s] = spigolo[gi]; }
    for (let t = ci * 16; TRI[t] !== -1; t += 3) tri.push(vid[TRI[t]], vid[TRI[t + 1]], vid[TRI[t + 2]]);
  }
  const nv = pos.length / 3;
  // normali dal gradiente del campo (morbide), zone, pesi delle ossa
  const nor = new Float32Array(nv * 3), zona = new Uint8Array(nv), ji = new Uint16Array(nv * 4), jw = new Float32Array(nv * 4);
  const ZONE = ['pelle', 'sopra', 'sotto', 'scarpe', 'guanti', 'fascia', 'capelli'];
  const osso = Object.fromEntries(OSSA.map((n, i) => [n, i]));
  const campoIn = (x, y, z) => { let d = 1; for (let q = 0; q < F.length; q++) { const L = lim[q]; if (x < L[0] || x > L[1] || y < L[2] || y > L[3] || z < L[4] || z > L[5]) continue; const dq = distanza(F[q].sdf, x, y, z); d = d === 1 ? dq : smin(d, dq, F[q].k); } return d; };
  const e = h * 0.5, dq = new Float32Array(F.length);
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let gx = campoIn(x + e, y, z) - campoIn(x - e, y, z), gy = campoIn(x, y + e, z) - campoIn(x, y - e, z), gz = campoIn(x, y, z + e) - campoIn(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l;
    let best = 0, bd = 1e9;
    for (let q = 0; q < F.length; q++) { dq[q] = distanza(F[q].sdf, x, y, z); if (dq[q] < bd) { bd = dq[q]; best = q; } }
    zona[v] = ZONE.indexOf(F[best].zona);
    // pesi: forme vicine (entro 6 cm dalla più vicina), accumulati per osso
    const acc = {};
    for (let q = 0; q < F.length; q++) { const w = Math.max(0, 1 - (dq[q] - bd) / 0.06); if (w <= 0) continue; const o = F[q].osso; acc[o] = (acc[o] || 0) + w * w; }
    const top = Object.entries(acc).sort((a, b) => b[1] - a[1]).slice(0, 4); const tot = top.reduce((s, t) => s + t[1], 0);
    top.forEach(([o, w], n) => { ji[v * 4 + n] = osso[o]; jw[v * 4 + n] = w / tot; });
  }
  // verso dei triangoli coerente con le normali
  if (tri.length) { const a = tri[0], b = tri[1], c = tri[2]; const A = new THREE.Vector3(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]), B = new THREE.Vector3(pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]), C = new THREE.Vector3(pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]); const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)); if (n.dot(new THREE.Vector3(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2])) < 0) for (let t = 0; t < tri.length; t += 3) { const s = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = s; } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4));
  geo.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  geo.computeBoundingSphere();
  return { geo, zona, ZONE, J, RT, ct };
}

const _cacheMaglie = new Map();
function maglia(def) { if (!_cacheMaglie.has(def.id)) _cacheMaglie.set(def.id, costruisciMaglia(def)); return _cacheMaglie.get(def.id); }

// ---------- un lottatore pronto da mettere in scena ----------
export class Figura {
  constructor(id, tavolozza = 0) {
    this.def = PER_ID[id]; const M = maglia(this.def); this.M = M;
    const pal = this.def.colori[tavolozza] ?? this.def.colori[0]; this.pal = pal;
    // geometria per questa tavolozza: condivide tutto tranne il colore
    const g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(n, M.geo.getAttribute(n));
    g.setIndex(M.geo.getIndex()); g.boundingSphere = M.geo.boundingSphere;
    const col = new Float32Array(M.zona.length * 3), cz = M.ZONE.map((z) => new THREE.Color(pal[z] ?? '#ff00ff'));
    for (let v = 0; v < M.zona.length; v++) { const c = cz[M.zona[v]]; col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
    // bordi tra le zone: una passata di media coi vicini toglie la seghettatura del marching cubes
    if (!M.vicini) { const idx = M.geo.getIndex().array, n = M.zona.length, cnt = new Uint16Array(n); const lst = Array.from({ length: n }, () => []);
      for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b2 = idx[t + 1], c = idx[t + 2]; lst[a].push(b2, c); lst[b2].push(a, c); lst[c].push(a, b2); }
      M.vicini = lst; }
    for (let it = 0; it < 1; it++) { const src = col.slice(); for (let v = 0; v < M.vicini.length; v++) { const L = M.vicini[v]; if (!L.length) continue; let r = 0, g2 = 0, b3 = 0; for (const u of L) { r += src[u * 3]; g2 += src[u * 3 + 1]; b3 += src[u * 3 + 2]; } const k = 1 / L.length; col[v * 3] = src[v * 3] * 0.55 + r * k * 0.45; col[v * 3 + 1] = src[v * 3 + 1] * 0.55 + g2 * k * 0.45; col[v * 3 + 2] = src[v * 3 + 2] * 0.55 + b3 * k * 0.45; } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // ossa
    this.ossa = {}; const J = M.J;
    for (const n of OSSA) { const b = new THREE.Bone(); b.name = n; this.ossa[n] = b; }
    for (const n of OSSA) { const p = PADRE[n], b = this.ossa[n]; const a = J[n], pa = p ? J[p] : [0, 0, 0]; b.position.set(a[0] - pa[0], a[1] - pa[1], a[2] - pa[2]); if (p) this.ossa[p].add(b); }
    this.scheletro = new THREE.Skeleton(OSSA.map((n) => this.ossa[n]));
    this.mat = toon(0xffffff, { vertexColors: true, nuovo: true });
    this.corpo = new THREE.SkinnedMesh(g, this.mat);
    this.corpo.add(this.ossa.radice); this.corpo.bind(this.scheletro); this.corpo.frustumCulled = false;
    aggiungiContorno(this.corpo, 0.012 * (this.def.corpo.scala ?? 1));
    // occhi disegnati (attaccati alla testa)
    this.faccia(M, pal);
    this.radice = new THREE.Group(); this.radice.add(this.corpo);
    this.radice.userData.figura = this;
    // posizioni di riposo per l'IK
    this.riposo = {}; for (const n of OSSA) this.riposo[n] = new THREE.Vector3(...J[n]);
    this.lun = {}; for (const l of ['S', 'D']) { this.lun['b' + l] = this.riposo['avambraccio' + l].distanceTo(this.riposo['braccio' + l]); this.lun['a' + l] = this.riposo['mano' + l].distanceTo(this.riposo['avambraccio' + l]); this.lun['c' + l] = this.riposo['gamba' + l].distanceTo(this.riposo['coscia' + l]); this.lun['g' + l] = this.riposo['piede' + l].distanceTo(this.riposo['gamba' + l]); }
    this.lampo = 0;
  }
  faccia(M, pal) {
    const testa = this.ossa.testa, RT = M.RT, ct = M.ct, base = M.J.testa;
    const gOcchio = new THREE.SphereGeometry(1, 12, 8), bianco = new THREE.MeshBasicMaterial({ color: 0xfafafa }), iride = new THREE.MeshBasicMaterial({ color: pal.occhi }), sopracc = new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.capelli).multiplyScalar(0.7) });
    for (const s of [1, -1]) {
      const o = new THREE.Group(); o.position.set(ct[0] + s * RT * 0.36 - base[0], ct[1] + RT * 0.05 - base[1], ct[2] + RT * 0.86 - base[2]); o.rotation.y = s * 0.32;
      const b = new THREE.Mesh(gOcchio, bianco); b.scale.set(RT * 0.2, RT * 0.24, RT * 0.08); o.add(b);
      const i = new THREE.Mesh(gOcchio, iride); i.scale.set(RT * 0.12, RT * 0.17, RT * 0.06); i.position.set(-s * RT * 0.02, -RT * 0.01, RT * 0.04); o.add(i);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(RT * 0.44, RT * 0.07, RT * 0.06), sopracc); sp.position.set(s * RT * 0.02, RT * 0.31, RT * 0.0); sp.rotation.z = -s * 0.22; o.add(sp);
      testa.add(o);
    }
    const bocca = new THREE.Mesh(new THREE.BoxGeometry(RT * 0.3, RT * 0.04, RT * 0.04), new THREE.MeshBasicMaterial({ color: 0x5a2a24 }));
    bocca.position.set(ct[0] - base[0], ct[1] - RT * 0.52 - base[1], ct[2] + RT * 0.8 - base[2]); testa.add(bocca);
  }
  // colpito: lampeggio bianco breve
  aggiornaLampo(dt) { this.lampo = Math.max(0, this.lampo - dt); const k = this.lampo > 0 ? 0.85 : 0; this.mat.emissive.setRGB(k, k, k); }
}

// ---------- posa con cinematica inversa ----------
// Una posa: { radice:[x,y,z] spostamento del bacino, rot:[x,y,z] del bacino, busto:[x,y,z] (diviso tra spina e petto), testa:[x,y,z],
//   mS/mD: posizione dei pugni, pS/pD: posizione delle caviglie (spazio del personaggio: +z avanti, +x sinistra, +y su),
//   gS/gD: dove puntano i gomiti, ginS/ginD: dove puntano le ginocchia (opzionali), piedi: inclinazione dei piedi }
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
const _e = new THREE.Euler();
function ruota(b, r) { if (!r) { b.quaternion.identity(); return; } _e.set(r[0], r[1], r[2], 'YXZ'); b.quaternion.setFromEuler(_e); }
// due ossa: S (spalla/anca) -> E (gomito/ginocchio) -> W (polso/caviglia). Tutto nello spazio del corpo (corpo.matrixWorld = identità locale)
function ik2(fig, osso1, osso2, S, T, a, b, polo) {
  const d = Math.min(_v.subVectors(T, S).length(), a + b - 1e-4);
  const dir = _v.clone().normalize();
  const cosA = (a * a + d * d - b * b) / (2 * a * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const pl = _w.subVectors(polo, S); pl.addScaledVector(dir, -pl.dot(dir)); if (pl.lengthSq() < 1e-8) pl.set(0, 0, 1); pl.normalize();
  const E = S.clone().addScaledVector(dir, cosA * a).addScaledVector(pl, sinA * a);
  const W = S.clone().addScaledVector(dir, d);
  return { E, W };
}
function allinea(osso, padreQ, riposoDir, dir) {
  // rotazione locale che porta la direzione di riposo nella direzione voluta (espressa nello spazio del padre)
  _q.copy(padreQ).invert(); const dl = dir.clone().applyQuaternion(_q).normalize();
  osso.quaternion.setFromUnitVectors(riposoDir, dl);
}
export function applicaPosa(fig, P) {
  const O = fig.ossa, R = fig.riposo;
  O.radice.position.set(R.radice.x + (P.radice?.[0] ?? 0), R.radice.y + (P.radice?.[1] ?? 0), R.radice.z + (P.radice?.[2] ?? 0));
  ruota(O.radice, P.rot); const b = P.busto ?? [0, 0, 0];
  ruota(O.spina, [b[0] * 0.45, b[1] * 0.45, b[2] * 0.45]); ruota(O.petto, [b[0] * 0.55, b[1] * 0.55, b[2] * 0.55]);
  ruota(O.collo, P.testa ? [P.testa[0] * 0.4, P.testa[1] * 0.4, P.testa[2] * 0.4] : null); ruota(O.testa, P.testa ? [P.testa[0] * 0.6, P.testa[1] * 0.6, P.testa[2] * 0.6] : null);
  for (const n of ['braccioS', 'avambraccioS', 'manoS', 'braccioD', 'avambraccioD', 'manoD', 'cosciaS', 'gambaS', 'piedeS', 'cosciaD', 'gambaD', 'piedeD']) O[n].quaternion.identity();
  fig.corpo.updateWorldMatrix(true, true);
  const inv = _m.copy(fig.corpo.matrixWorld).invert();
  const loc = (osso) => osso.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  const qLoc = (osso) => { const q = osso.getWorldQuaternion(new THREE.Quaternion()); const qc = fig.corpo.getWorldQuaternion(new THREE.Quaternion()).invert(); return qc.multiply(q); };
  for (const [l, s] of [['S', 1], ['D', -1]]) {
    // braccio
    if (P['m' + l]) {
      const S = loc(O['braccio' + l]); const T = new THREE.Vector3(...P['m' + l]);
      const polo = P['g' + l] ? new THREE.Vector3(...P['g' + l]) : S.clone().add(new THREE.Vector3(s * 0.5, -0.6, -0.5));
      const { E, W } = ik2(fig, null, null, S, T, fig.lun['b' + l], fig.lun['a' + l], polo);
      allinea(O['braccio' + l], qLoc(O.petto), new THREE.Vector3().subVectors(R['avambraccio' + l], R['braccio' + l]).normalize(), E.clone().sub(S));
      O['braccio' + l].updateMatrixWorld(true);
      allinea(O['avambraccio' + l], qLoc(O['braccio' + l]), new THREE.Vector3().subVectors(R['mano' + l], R['avambraccio' + l]).normalize(), W.clone().sub(E));
    }
    // gamba
    if (P['p' + l]) {
      const S = loc(O['coscia' + l]); const T = new THREE.Vector3(...P['p' + l]);
      const polo = P['gin' + l] ? new THREE.Vector3(...P['gin' + l]) : S.clone().add(new THREE.Vector3(s * 0.15, -0.4, 1.0));
      const { E, W } = ik2(fig, null, null, S, T, fig.lun['c' + l], fig.lun['g' + l], polo);
      allinea(O['coscia' + l], qLoc(O.radice), new THREE.Vector3().subVectors(R['gamba' + l], R['coscia' + l]).normalize(), E.clone().sub(S));
      O['coscia' + l].updateMatrixWorld(true);
      allinea(O['gamba' + l], qLoc(O['coscia' + l]), new THREE.Vector3().subVectors(R['piede' + l], R['gamba' + l]).normalize(), W.clone().sub(E));
      O['gamba' + l].updateMatrixWorld(true);
      // piede: piatto (o inclinato) nello spazio del corpo
      const qg = qLoc(O['gamba' + l]); _e.set(P['inc' + l] ?? 0, 0, 0, 'YXZ'); _q2.setFromEuler(_e);
      O['piede' + l].quaternion.copy(qg.invert().multiply(_q2));
    }
  }
}

// interpolazione tra due pose (t 0..1)
const lerpA = (a, b, t, d) => { if (!a && !b) return undefined; a = a ?? d; b = b ?? d; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export function mescola(A, B, t) {
  const o = {}; const Z = [0, 0, 0];
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[k], b = B[k];
    if (typeof a === 'number' || typeof b === 'number') o[k] = (a ?? 0) + ((b ?? 0) - (a ?? 0)) * t;
    else if (k.startsWith('m') || k.startsWith('p') || k.startsWith('g')) o[k] = (a && b) ? lerpA(a, b, t) : (t < 0.5 ? a : b) ?? undefined;
    else o[k] = lerpA(a, b, t, Z);
  }
  return o;
}

// ritratti e figure intere per i menu (render fuori schermo)
export function ritratti(renderer, id, tavolozza = 0, posa) {
  const fig = new Figura(id, tavolozza);
  const scena = new THREE.Scene();
  scena.add(new THREE.HemisphereLight(0xffffff, 0x6a5a7a, 1.4));
  const sole = new THREE.DirectionalLight(0xffffff, 2.2); sole.position.set(2, 4, 5); scena.add(sole);
  fig.radice.rotation.y = 0.45; scena.add(fig.radice);
  if (posa) applicaPosa(fig, posa);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const vecchio = renderer.getRenderTarget(), dim = new THREE.Vector2(); renderer.getSize(dim);
  const scatta = (w, h, pos, guarda) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...guarda);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scena, cam);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); const img = cx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    cx.putImageData(img, 0, 0); rt.dispose(); return c.toDataURL('image/png');
  };
  const s = fig.def.corpo.scala ?? 1;
  const ritratto = scatta(256, 256, [0.35 * s, 1.72 * s, 1.6 * s], [0, 1.62 * s, 0]);
  const figura = scatta(320, 560, [0.6 * s, 1.1 * s, 5.2 * s], [0, 0.98 * s, 0]);
  renderer.setRenderTarget(vecchio);
  return { ritratto, figura };
}
