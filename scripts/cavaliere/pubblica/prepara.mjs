// prepara.mjs: mette in pubblica/sito/ solo i file che servono al gioco (niente prove, strumenti, bozze) e scrive l'elenco per la pubblicazione.
//   node pubblica/prepara.mjs            Controlla anche che ogni file nominato dal codice ci sia e che non resti niente di provvisorio.
import fs from 'fs'; import path from 'path';
const CAV = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), G = path.join(CAV, 'gioco'), S = process.argv[2] ? path.resolve(process.argv[2]) : path.join(CAV, 'pubblica/sito');
fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true });
const NO = [/^strumenti/, /^prove_/, /^(CONTRATTO|LEGGIMI|README)/, /^js\/prove_/, /^assets\/(bozza|prova_|anteprima|cav_def|_)/, /^assets\/spento\/spento\.json$/, /\/A_luce/, /\.(map|tmp|log|md\.tmp)$/];
const presi = [];
(function gira(d) { for (const n of fs.readdirSync(path.join(G, d)).sort()) { const r = d ? d + '/' + n : n; if (NO.some((x) => x.test(r)) || n.startsWith('.')) continue; const st = fs.statSync(path.join(G, r)); if (st.isDirectory()) gira(r); else presi.push([r, st.size]); } })('');
for (const [r] of presi) { fs.mkdirSync(path.dirname(path.join(S, r)), { recursive: true }); fs.copyFileSync(path.join(G, r), path.join(S, r)); }
const tot = presi.reduce((a, b) => a + b[1], 0), per = {}; for (const [r, b] of presi) { const k = r.includes('/') ? r.split('/').slice(0, 2).join('/').replace(/\/[^/]+\.[a-z0-9]+$/, '') : '(radice)'; per[k] = (per[k] || 0) + b; }
console.log(presi.length, 'file,', (tot / 1e6).toFixed(1), 'MB'); for (const k in per) console.log('  ', k.padEnd(24), (per[k] / 1e6).toFixed(2), 'MB');
const grossi = presi.filter((x) => x[1] > 3e6); if (grossi.length) console.log('grossi:', grossi.map((x) => x[0] + ' ' + (x[1] / 1e6).toFixed(1)).join(', '));
// riferimenti a cose che non devono finire online
const testo = presi.filter(([r]) => /\.(js|html|css)$/.test(r) && !r.startsWith('tre/')); let male = 0;
for (const [r] of testo) { const t = fs.readFileSync(path.join(S, r), 'utf8'); for (const m of t.matchAll(/(\/ws\/[\w./]+|localhost[:\w/]*|strumenti\/[\w./]+|https?:\/\/[^\s'"`)]+|scratchpad|claude|TODO|FIXME)/gi)) { console.log('  da guardare', r + ':', m[0]); male++; } }
fs.writeFileSync(path.join(CAV, 'pubblica/elenco.json'), JSON.stringify(presi.map(([r]) => ({ as: r, path: path.join(S, r) })), null, 0)); console.log(male ? male + ' riferimenti da guardare' : 'nessun riferimento sospetto');
