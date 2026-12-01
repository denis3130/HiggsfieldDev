// Stile condiviso di «Cieli in frantumi» (nome provvisorio): cel shading a 3 toni con contorno scuro.
// Tutti i moduli 3D (lottatori, arene, effetti) prendono THREE e i materiali da qui, così il look resta uno solo.
import * as THREE from './three.module.min.js';
export { THREE };

// Rampa del cel shading: ombra, mezzatinta, luce. NearestFilter = passaggi netti come nei cartoni.
function rampa(toni) {
  const dati = new Uint8Array(toni.length * 4);
  toni.forEach((v, i) => { dati.set([v, v, v, 255], i * 4); });
  const t = new THREE.DataTexture(dati, toni.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
export const GRADIENTE = rampa([110, 190, 255]);
export const GRADIENTE_MORBIDO = rampa([150, 205, 235, 255]);

const _cacheToon = new Map();
// Materiale toon. colore: numero o stringa CSS. opz: { morbido, vertexColors, emissivo, trasparente, opacita, lato }
export function toon(colore = 0xffffff, opz = {}) {
  const chiave = JSON.stringify([colore, opz]);
  if (!opz.nuovo && _cacheToon.has(chiave)) return _cacheToon.get(chiave);
  const m = new THREE.MeshToonMaterial({
    color: new THREE.Color(colore),
    gradientMap: opz.morbido ? GRADIENTE_MORBIDO : GRADIENTE,
    vertexColors: !!opz.vertexColors,
    transparent: !!opz.trasparente,
    opacity: opz.opacita ?? 1,
    side: opz.lato ?? THREE.FrontSide,
  });
  if (opz.emissivo) { m.emissive = new THREE.Color(opz.emissivo); m.emissiveIntensity = opz.intensitaEmissiva ?? 1; }
  if (!opz.nuovo) _cacheToon.set(chiave, m);
  return m;
}

// Contorno «a guscio rovesciato»: una copia della maglia gonfiata lungo le normali e vista dal retro.
// Funziona anche con le maglie con ossa (SkinnedMesh): il gonfiaggio avviene prima della pelle.
const _cacheContorno = new Map();
export function materialeContorno(spessore = 0.02, colore = 0x15101c) {
  const chiave = spessore + ':' + colore;
  if (_cacheContorno.has(chiave)) return _cacheContorno.get(chiave);
  const m = new THREE.MeshBasicMaterial({ color: colore, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3( position ) + normal * ${spessore.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'contorno' + spessore;
  _cacheContorno.set(chiave, m);
  return m;
}
export function aggiungiContorno(maglia, spessore = 0.02, colore = 0x15101c) {
  const mat = materialeContorno(spessore, colore);
  let c;
  if (maglia.isSkinnedMesh) { c = new THREE.SkinnedMesh(maglia.geometry, mat); c.bind(maglia.skeleton, maglia.bindMatrix); }
  else c = new THREE.Mesh(maglia.geometry, mat);
  c.frustumCulled = false; c.renderOrder = -1; c.name = 'contorno';
  maglia.add(c);
  if (maglia.isSkinnedMesh) { c.position.set(0, 0, 0); c.bindMode = maglia.bindMode; }
  return c;
}

// Generatore casuale con seme (stesse arene e stessi effetti a ogni avvio).
export function casuale(seme = 1) {
  let s = seme % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const COLORI = {
  contorno: 0x15101c,
  cieloAlto: 0x3d7fd9, cieloBasso: 0xbfe3ff,
  scintilla: 0xfff4c2, energia: 0x7fe8ff,
};
