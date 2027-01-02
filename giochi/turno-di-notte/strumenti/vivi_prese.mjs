// Le prese delle armi studiate per le mani in prima persona (dati/pose.json), tradotte per le mani delle persone che si vedono in giro (src/vivi/).
//   node strumenti/vivi_prese.mjs   →   dati/prese.json
// Ogni presa, nello spazio dell'arma: p = polso; f = verso delle dita (dal polso alla nocca del medio); n = dorso; l = quanto sono distanti polso e nocca;
// dita = per pollice, indice, medio, anulare e mignolo il verso delle due parti del dito, scritto come [lungo f, lungo n, verso il pollice].
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from '../lib/three/three.module.js';

const qui = f => new URL(`../${f}`, import.meta.url), leggi = f => JSON.parse(readFileSync(qui(f))), V = (...a) => new THREE.Vector3(...a), UNO = V(1, 1, 1);
const { ossa } = leggi('assets/braccia/braccio.json'), pose = leggi('dati/pose.json'), NOMI = ['palmo', ...['pollice', 'indice', 'medio', 'anulare', 'mignolo'].flatMap(d => [1, 2, 3].map(k => d + k))], di = Object.fromEntries(ossa.map((o, i) => [o.n, i]));
const fuori = {}, tondo = v => [...v].map(x => +x.toFixed(4));

for (const [nome, d] of Object.entries(pose)) {
  if (!d.p || nome.endsWith('_x0')) continue;
  const M = { polso: new THREE.Matrix4().compose(V(...d.p), new THREE.Quaternion(...d.q), UNO) }; NOMI.forEach((n, k) => { const o = ossa[di[n]]; M[n] = M[ossa[o.p].n].clone().multiply(new THREE.Matrix4().compose(V(...o.t), new THREE.Quaternion(...d.dita.slice(k * 4, k * 4 + 4)), UNO)); });
  const P = n => V().setFromMatrixPosition(M[n]), polso = P('polso'), f = P('medio1').sub(polso), l = f.length(); f.divideScalar(l); const s = P('indice1').sub(P('mignolo1')); s.addScaledVector(f, -s.dot(f)).normalize(); const n = V().crossVectors(f, s); // mano destra: dita × pollice = dorso
  const asse = k => V().setFromMatrixColumn(M[k], 1).normalize(), dita = ['pollice', 'indice', 'medio', 'anulare', 'mignolo'].map(k => { const a = P(`${k}2`).sub(P(`${k}1`)).normalize(), b = P(`${k}3`).sub(P(`${k}2`)).normalize().multiplyScalar(.62).addScaledVector(asse(`${k}3`), .38).normalize(); return [a, b].map(v => tondo([v.dot(f), v.dot(n), v.dot(s)])); });
  const x = nome.includes('_s') ? -1 : 1; fuori[nome] = { p: tondo([x * polso.x, polso.y, polso.z]), f: tondo([x * f.x, f.y, f.z]), n: tondo([x * n.x, n.y, n.z]), l: +l.toFixed(4), dita }; // le prese della sinistra sono scritte allo specchio
}
writeFileSync(qui('dati/prese.json'), JSON.stringify(fuori)); console.log(Object.entries(fuori).map(([n, d]) => `${n.padEnd(16)} polso ${d.p} dita ${d.f} dorso ${d.n} l ${d.l}`).join('\n'));
