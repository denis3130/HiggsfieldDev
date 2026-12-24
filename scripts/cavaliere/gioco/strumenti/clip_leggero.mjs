// Mette le clip del modello pieno dentro quello leggero: sul telefono si scarica un file solo. Da rilanciare dopo ogni nuova esportazione.
// uso: node strumenti/clip_leggero.mjs [assets/cavaliere/cavaliere.json]
import fs from 'fs'; import path from 'path';
const QUI = path.dirname(new URL(import.meta.url).pathname), pieno = path.resolve(process.argv[2] || path.join(QUI, '../assets/cavaliere/cavaliere.json')), lieve = pieno.replace(/\.json$/, '_leggero.json');
const P = JSON.parse(fs.readFileSync(pieno)), L = JSON.parse(fs.readFileSync(lieve)), CAPO = 'data:application/octet-stream;base64,';
if (L.animations && L.animations.length) { console.log('le clip ci sono già'); process.exit(); }
const chiave = ['b64', 'uri'].find((k) => P.buffers[0][k]), dati = (d) => Buffer.from(d.buffers[0][chiave].replace(/^data:[^,]*,/, ''), 'base64'), conCapo = P.buffers[0][chiave].startsWith('data:'), BP = dati(P), pezzi = [dati(L)]; let fine = pezzi[0].length;
const nodo = new Map(L.nodes.map((n, i) => [n.name, i])), viste = new Map(), acc = new Map();
const vista = (i) => { if (!viste.has(i)) { const v = P.bufferViews[i], d = BP.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), vuoto = (4 - (fine % 4)) % 4; pezzi.push(Buffer.alloc(vuoto), d); fine += vuoto; L.bufferViews.push({ ...v, byteOffset: fine }); fine += d.length; viste.set(i, L.bufferViews.length - 1); } return viste.get(i); };
const accesso = (i) => { if (!acc.has(i)) { L.accessors.push({ ...P.accessors[i], bufferView: vista(P.accessors[i].bufferView) }); acc.set(i, L.accessors.length - 1); } return acc.get(i); };
L.animations = P.animations.map((a) => ({ ...a, samplers: a.samplers.map((s) => ({ ...s, input: accesso(s.input), output: accesso(s.output) })), channels: a.channels.map((c) => { const n = nodo.get(P.nodes[c.target.node].name); if (n === undefined) throw new Error('osso mancante: ' + P.nodes[c.target.node].name); return { ...c, target: { ...c.target, node: n } }; }) }));
const tutto = Buffer.concat(pezzi); L.buffers[0] = { ...L.buffers[0], byteLength: tutto.length, [chiave]: (conCapo ? CAPO : '') + tutto.toString('base64') };
fs.writeFileSync(lieve, JSON.stringify(L)); console.log(path.basename(lieve), (fs.statSync(lieve).size / 1e6).toFixed(2), 'MB,', L.animations.length, 'clip');
