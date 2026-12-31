// Prepara la cartella da pubblicare: solo i file che il gioco usa davvero, controllati uno per uno.   node strumenti/impacchetta.mjs <cartella di uscita>
// Parte da index.html e segue gli import dei moduli; per i dati e i modelli segue i nomi di file scritti nei JSON e nel codice. Segnala tipi non ammessi, file troppo grandi e quello che resta fuori.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { latoPer } from '../src/render/lati.js';
const G = resolve(new URL('../', import.meta.url).pathname), U = resolve(process.argv[2] || '/opt/lab/pubblica'), AMMESSI = /\.(html|js|json|webp|mp3|mp4)$/, presi = new Set(), mancanti = [];
const c = f => join(G, f), prendi = f => { f = posix.normalize(f); if (presi.has(f)) return false; if (!existsSync(c(f)) || !statSync(c(f)).isFile()) { mancanti.push(f); return false; } presi.add(f); return true; };
const tutti = d => existsSync(c(d)) ? readdirSync(c(d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? tutti(`${d}/${e.name}`) : [`${d}/${e.name}`]) : [];
// codice
const codice = f => { if (!prendi(f)) return; const t = readFileSync(c(f), 'utf8'); for (const m of t.matchAll(/(?:import|export)[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*\(?\s*['"]([^'"]+)['"]/g)) { const x = m[1] || m[2]; if (x.startsWith('.')) codice(posix.join(posix.dirname(f), x)); } };
prendi('index.html'); const pagina = readFileSync(c('index.html'), 'utf8'); for (const m of pagina.matchAll(/(?:src|href)="([^"#:]+\.(?:js|json|webp))"/g)) m[1].endsWith('.js') ? codice(m[1]) : prendi(m[1]);
// dati fissi, poi cartelle intere e file nominati nei JSON
for (const f of ['dati/mappa.json', 'dati/arredi.json', 'dati/pose.json', 'dati/crediti.json', 'assets/caratteri.json']) prendi(f);
const nomina = f => { const d = JSON.stringify(JSON.parse(readFileSync(c(f), 'utf8')), (k, v) => typeof v === 'string' && v.length > 200 ? undefined : v), qui = posix.dirname(f); for (const m of d.matchAll(/"([\w./-]+\.(?:webp|json|mp3))"/g)) { const v = [posix.join(qui, m[1]), posix.join('assets', m[1]), posix.join('assets/materiali', m[1])].find(x => existsSync(c(x))); if (v) { if (prendi(v) && v.endsWith('.json')) nomina(v); } else mancanti.push(`${m[1]} (nominato in ${f})`); } };
for (const d of ['assets/mondo', 'assets/zombie', 'assets/clip', 'assets/armi', 'assets/braccia', 'assets/suoni', 'assets/effetti']) for (const f of tutti(d)) if (AMMESSI.test(f)) { prendi(f); if (f.endsWith('.json')) nomina(f); }
for (const f of [...presi]) if (f.endsWith('.js')) for (const m of readFileSync(c(f), 'utf8').matchAll(/['"`](?:\.\.\/)*(assets\/[\w./-]+\.(?:webp|json|mp3))['"`]/g)) if (!m[1].startsWith('assets/tel/') && prendi(m[1]) && m[1].endsWith('.json')) nomina(m[1]);
const lista = [...presi].sort(), pesi = lista.map(f => statSync(c(f)).size), male = lista.filter((f, i) => !AMMESSI.test(f) || pesi[i] > 32 * 2 ** 20);
rmSync(U, { recursive: true, force: true }); for (const f of lista) { mkdirSync(dirname(join(U, f)), { recursive: true }); copyFileSync(c(f), join(U, f)); }
// copie leggere per il telefono: assets/tel/<stesso percorso>, con l'elenco che il gioco legge sul telefono e con la grafica «bassa»
const fuori = lista.filter(f => /^assets\/(arredi|materiali|armi|braccia|zombie)\/.*\.webp$/.test(f)).map(f => { const colore = /_(c|e)\.webp$/.test(f); return [join(U, f), join(U, f.replace('assets/', 'assets/tel/')), latoPer(f, colore, 'media', 4096), colore]; });
const fatte = JSON.parse(execFileSync('python3', ['-I', join(G, 'strumenti/leggeri.py')], { input: JSON.stringify(fuori), maxBuffer: 2 ** 26 })), leggere = fatte.map(([a]) => posix.relative('assets/tel', posix.relative(U, a))).sort();
mkdirSync(join(U, 'assets/tel'), { recursive: true }); writeFileSync(join(U, 'assets/tel/indice.json'), JSON.stringify(leggere)); console.log(`telefono: ${leggere.length} copie leggere, da ${(fatte.reduce((n, x) => n + x[1], 0) / 2 ** 20).toFixed(1)} a ${(fatte.reduce((n, x) => n + x[2], 0) / 2 ** 20).toFixed(1)} MB`);
const per = {}; lista.forEach((f, i) => { const k = f.split('/').slice(0, 2).join('/'); (per[k] ||= [0, 0])[0]++; per[k][1] += pesi[i]; }); for (const [k, [n, b]] of Object.entries(per).filter(([k]) => !/^(index|src|lib|dati)/.test(k) || k === 'src')) console.log(`${(b / 2 ** 20).toFixed(1).padStart(6)} MB  ${String(n).padStart(4)} file  ${k}`);
console.log(`totale ${(pesi.reduce((a, b) => a + b, 0) / 2 ** 20).toFixed(1)} MB in ${lista.length} file → ${U}`); if (male.length) console.log('NON AMMESSI:', male); if (mancanti.length) console.log('MANCANO:', [...new Set(mancanti)].slice(0, 20));
// gruppi per la pubblicazione: al massimo 250 file e 60 MB per volta, index.html nel primo
const gruppi = [[]]; let n = 0, b = 0; for (const f of ['index.html', ...lista.filter(f => f !== 'index.html'), 'assets/tel/indice.json', ...leggere.map(f => `assets/tel/${f}`)]) { const s = statSync(join(U, f)).size; if (n >= 250 || b + s > 60 * 2 ** 20) { gruppi.push([]); n = b = 0; } gruppi.at(-1).push({ as: f, path: join(U, f) }); n++; b += s; } writeFileSync(join(U, '..', 'pubblica_gruppi.json'), JSON.stringify(gruppi)); console.log(`${gruppi.length} gruppi`);
