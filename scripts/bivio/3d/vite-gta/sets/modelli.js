// modelli.js: carica i modelli dei set (modelli/oggetti.py: ogni pezzo una superficie sola) col materiale a gradini e il contorno nero.
//   const m = await modello('taxi_sedili', { colore: '#2B2A30', spessore: 0.006 });  scene.add(m);
import * as THREE from 'three';
import { toon, contorno } from './pupazzo.js';

// i modelli del video su GTA (../modelli/dati, vengono per ultimi e vincono) più quelli del video su Guè, di Tesla e del taxi (letto, alberi, lampione, valigia, sedie...): se un nome c'è in più cartelle vale l'ultima
const BASI = [new URL('../../vite-gue/modelli/dati/', import.meta.url).href, new URL('../../taxi-ep1/modelli/dati/', import.meta.url).href, new URL('../../taxi-ep2/modelli/dati/', import.meta.url).href, new URL('../../vite-tesla/modelli/dati/', import.meta.url).href, new URL('../modelli/dati/', import.meta.url).href];
let D = null;
const CACHE = {}, DOVE = {};
async function dati() {
  if (!D) {
    D = { pezzi: {} };
    for (const b of BASI) {
      const r = await fetch(b + 'pezzi.json'); if (!r.ok) continue;
      for (const [k, v] of Object.entries((await r.json()).pezzi)) { D.pezzi[k] = v; DOVE[k] = b; }
    }
  }
  return D;
}
export async function geo(nome) {
  if (CACHE[nome]) return CACHE[nome];
  const d = await dati(), p = d.pezzi[nome];
  if (!p) throw new Error('modello mancante: ' + nome);
  const buf = await (await fetch(DOVE[nome] + nome + '.bin')).arrayBuffer();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, 0, p.v * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.v * 12, p.v * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, p.v * 20, p.t * 3), 1));
  g.computeVertexNormals();
  return (CACHE[nome] = g);
}
export async function modello(nome, { colore = null, spessore = 0.006, ombra = true, materiale = null } = {}) {
  const d = await dati(), g = await geo(nome);
  const mat = materiale || toon(colore || d.pezzi[nome].colore);
  const grp = new THREE.Group(); grp.name = nome;
  const m = new THREE.Mesh(g, mat); m.castShadow = ombra; m.receiveShadow = true; grp.add(m);
  if (spessore) grp.add(contorno(g, spessore));
  grp.userData.mesh = m;
  return grp;
}
// un pezzo fatto col tornio (bottiglie, vasi, ruote): profilo [[r, y], ...] intorno all'asse y, col contorno
export function tornio(profilo, colore, { spessore = 0.004, seg = 48, materiale = null } = {}) {
  const g = new THREE.LatheGeometry(profilo.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const grp = new THREE.Group(); const m = new THREE.Mesh(g, materiale || toon(colore)); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  if (spessore) grp.add(contorno(g, spessore));
  grp.userData.mesh = m;
  return grp;
}
// una scatola (cartelli, muri, banconi) col materiale a gradini e il contorno
export function scatola(w, h, d, colore, { spessore = 0.006, materiale = null, ombra = true } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const grp = new THREE.Group(); const m = new THREE.Mesh(g, materiale || toon(colore)); m.castShadow = ombra; m.receiveShadow = true; grp.add(m);
  if (spessore) {                                              // la scatola ha le facce piatte: il contorno è una scatola appena più grande, rovesciata
    const o = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * spessore, h + 2 * spessore, d + 2 * spessore), new THREE.MeshBasicMaterial({ color: 0x0c0c0f, side: THREE.BackSide }));
    o.renderOrder = -1; grp.add(o);
  }
  grp.userData.mesh = m;
  return grp;
}
