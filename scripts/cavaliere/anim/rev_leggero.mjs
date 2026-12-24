// rev_leggero.mjs (animatore revisore): toglie le clip vecchie dal modello leggero e ci rimette quelle del modello pieno.
//   Serve quando le mosse nuove entrano con rimetti_mosse.py senza rimontare: strumenti/clip_leggero.mjs da solo NON le aggiorna (se trova gia' delle clip esce senza far niente).
//   uso (da cav/): node anim/rev_leggero.mjs gioco/assets/<nome>/<nome>.json      rifiuta i collegamenti, per non scrivere nel modello di un altro
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const pieno = path.resolve(process.argv[2]), lieve = pieno.replace(/\.json$/, '_leggero.json'); if (fs.lstatSync(lieve).isSymbolicLink()) throw new Error('e\' un collegamento: prima copialo');
const L = JSON.parse(fs.readFileSync(lieve)), k = ['b64', 'uri'].find((q) => L.buffers[0][q]), capo = (L.buffers[0][k].match(/^data:[^,]*,/) || [''])[0], D = Buffer.from(L.buffers[0][k].slice(capo.length), 'base64');
delete L.animations; const na = new Map(), nv = new Map(), A = [], V = [], pezzi = []; let fine = 0;
const vista = (i) => { if (!nv.has(i)) { const v = L.bufferViews[i], d = D.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), vuoto = (4 - (fine % 4)) % 4; pezzi.push(Buffer.alloc(vuoto), d); fine += vuoto; V.push({ ...v, byteOffset: fine }); fine += d.length; nv.set(i, V.length - 1); } return nv.get(i); };
const acc = (i) => { if (!na.has(i)) { A.push({ ...L.accessors[i], bufferView: vista(L.accessors[i].bufferView) }); na.set(i, A.length - 1); } return na.get(i); };
for (const m of L.meshes) for (const p of m.primitives) { for (const q in p.attributes) p.attributes[q] = acc(p.attributes[q]); p.indices = acc(p.indices); } for (const s of L.skins || []) s.inverseBindMatrices = acc(s.inverseBindMatrices);
L.accessors = A; L.bufferViews = V; const B = Buffer.concat(pezzi); L.buffers[0] = { ...L.buffers[0], byteLength: B.length, [k]: capo + B.toString('base64') }; fs.writeFileSync(lieve, JSON.stringify(L)); console.log(path.basename(lieve), 'senza clip', (fs.statSync(lieve).size / 1e6).toFixed(2), 'MB');
console.log(execFileSync('node', [path.join(path.dirname(new URL(import.meta.url).pathname), '../gioco/strumenti/clip_leggero.mjs'), pieno]).toString().trim());
