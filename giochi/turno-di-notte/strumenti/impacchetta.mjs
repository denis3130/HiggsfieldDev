// Prepara la cartella da pubblicare: solo i file che il gioco usa davvero, controllati uno per uno.   node strumenti/impacchetta.mjs <cartella di uscita>
// Parte da index.html e segue gli import dei moduli; per i dati e i modelli segue i nomi di file scritti nei JSON e nel codice. Segnala tipi non ammessi, file troppo grandi e quello che resta fuori.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, statSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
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
for (const f of ['dati/mappa.json', 'dati/arredi.json', 'dati/pose.json', 'dati/crediti.json', 'dati/prese.json', 'dati/rotaie.json', 'assets/caratteri.json']) prendi(f);
const nomina = f => { const d = JSON.stringify(JSON.parse(readFileSync(c(f), 'utf8')), (k, v) => typeof v === 'string' && v.length > 200 ? undefined : v), qui = posix.dirname(f); for (const m of d.matchAll(/"([\w./-]+\.(?:webp|json|mp3))"/g)) { const v = [posix.join(qui, m[1]), posix.join('assets', m[1]), posix.join('assets/materiali', m[1])].find(x => existsSync(c(x))); if (v) { if (prendi(v) && v.endsWith('.json')) nomina(v); } else mancanti.push(`${m[1]} (nominato in ${f})`); } };
for (const d of ['assets/mondo', 'assets/zombie', 'assets/clip', 'assets/armi', 'assets/braccia', 'assets/suoni', 'assets/effetti', 'assets/vivi']) for (const f of tutti(d)) if (AMMESSI.test(f)) { prendi(f); if (f.endsWith('.json')) nomina(f); }
for (const f of [...presi]) if (f.endsWith('.js')) for (const m of readFileSync(c(f), 'utf8').matchAll(/['"`](?:\.\.\/)*(assets\/[\w./-]+\.(?:webp|json|mp3))['"`]/g)) if (!m[1].startsWith('assets/tel/') && prendi(m[1]) && m[1].endsWith('.json')) nomina(m[1]);
for (const n of ['barella', 'barella_soccorso', 'defibrillatore', 'ambulanza', 'ambulanza_vano']) { const f = `assets/arredi/${n}.json`; if (prendi(f)) nomina(f); } // Codice rosso li chiama per nome
const lista = [...presi].sort(), pesi = lista.map(f => statSync(c(f)).size), male = lista.filter((f, i) => !AMMESSI.test(f) || pesi[i] > 32 * 2 ** 20);
// pacchi: immagini, modelli e dati in pochi JSON (src/render/pacchi.js); con «@» due versioni, tel_ (copie leggere, alle misure «telefono» di lati.js) e pc_ (piene)
const pacco = f => {
  const [, a, n] = f.split('/'), w = f.endsWith('.webp'); if (f.startsWith('assets/vivi/')) return `@v_${n.split(/[_.]/)[0]}`; // i pacchi di Codice rosso si aprono dopo: si entra nel menu senza aspettarli
  if (/^(dati\/(prese|rotaie)|assets\/(armi\/mondo|clip\/vivi|arredi\/(barella_soccorso|defibrillatore|ambulanza_vano))(_[a-z]+)?)\.(json|webp)$/.test(f)) return w ? '@rosso' : 'rosso'; if (!f.startsWith('assets/') || !n || a === 'suoni') return null;
  if (a === 'mondo') return w ? 'luce' : 'mondo'; if (a === 'zombie') return `@z_${n.split(/[_.]/)[0]}`; if (a === 'arredi' || a === 'materiali') return w ? `@${a}` : 'arredi'; return w ? '@armi' : 'armi';
};
const L = mkdtempSync(join(tmpdir(), 'leggeri-')), copie = lista.filter(f => pacco(f)?.startsWith('@') && f.endsWith('.webp')).map(f => { const colore = /_(c|e)\.webp$/.test(f); return [c(f), join(L, f), latoPer(f, colore, 'telefono', 4096), colore]; });
const fatte = JSON.parse(execFileSync('python3', ['-I', join(G, 'strumenti/leggeri.py')], { input: JSON.stringify(copie), maxBuffer: 2 ** 26 })); console.log(`telefono: ${fatte.length} copie leggere, da ${(fatte.reduce((n, x) => n + x[1], 0) / 2 ** 20).toFixed(1)} a ${(fatte.reduce((n, x) => n + x[2], 0) / 2 ** 20).toFixed(1)} MB`);
rmSync(U, { recursive: true, force: true }); mkdirSync(join(U, 'pacchi'), { recursive: true }); const dentro = {}, indice = { file: {}, pesi: {} }, usciti = [];
for (const f of lista) { const n = pacco(f); if (n) { indice.file[f] = n; (dentro[n] ||= []).push(f); continue; } mkdirSync(dirname(join(U, f)), { recursive: true }); copyFileSync(c(f), join(U, f)); usciti.push(f); }
writeFileSync(join(U, 'index.html'), pagina.replace('<html lang="it">', '<html lang="it" data-pacchi="si">'));
for (const [n, l] of Object.entries(dentro)) for (const v of n[0] === '@' ? ['tel_', 'pc_'] : ['']) {
  const nome = v + n.replace('@', ''), o = {}; for (const f of l) { const x = v === 'tel_' && existsSync(join(L, f)) ? join(L, f) : c(f); o[f] = f.endsWith('.json') ? JSON.stringify(JSON.parse(readFileSync(x, 'utf8'))) : readFileSync(x).toString('base64'); }
  const t = JSON.stringify(o); indice.pesi[nome] = Buffer.byteLength(t); writeFileSync(join(U, `pacchi/${nome}.json`), t); usciti.push(`pacchi/${nome}.json`); if (indice.pesi[nome] > 31 * 2 ** 20) male.push(nome);
}
rmSync(L, { recursive: true, force: true }); writeFileSync(join(U, 'pacchi/indice.json'), JSON.stringify(indice)); usciti.push('pacchi/indice.json');
// ogni modulo importato dev'esserci davvero nella cartella di uscita: se ne manca uno la pagina resta ferma sul caricamento senza dire niente
for (const f of usciti.filter(f => f.endsWith('.js'))) for (const m of readFileSync(join(U, f), 'utf8').matchAll(/(?:import|export)[^'"`;]*?from\s*['"](\.[^'"]+)['"]|import\s*\(?\s*['"](\.[^'"]+)['"]/g)) { const x = posix.join(posix.dirname(f), m[1] || m[2]); if (!existsSync(join(U, x))) mancanti.push(`${f} → ${x}`); }
const mega = b => (b / 2 ** 20).toFixed(1), quanto = v => Object.entries(indice.pesi).filter(([n]) => !n.startsWith(v)).reduce((s, [, b]) => s + b, 0); for (const [n, b] of Object.entries(indice.pesi)) if (!/[zv]_/.test(n)) console.log(`${mega(b).padStart(6)} MB  ${n}`);
console.log(`${usciti.length} file → ${U}; pacchi: telefono ${mega(quanto('pc_'))} MB (con tutti gli zombie), computer ${mega(quanto('tel_'))} MB`); if (male.length) console.log('NON AMMESSI:', male); if (mancanti.length) console.log('MANCANO:', [...new Set(mancanti)].slice(0, 20));
// gruppi per la pubblicazione: al massimo 250 file e 60 MB per volta, index.html nel primo
const gruppi = [[]]; let n = 0, b = 0; for (const f of ['index.html', ...usciti.filter(f => f !== 'index.html')]) { const s = statSync(join(U, f)).size; if (n >= 250 || b + s > 60 * 2 ** 20) { gruppi.push([]); n = b = 0; } gruppi.at(-1).push({ as: f, path: join(U, f) }); n++; b += s; } writeFileSync(join(U, '..', 'pubblica_gruppi.json'), JSON.stringify(gruppi)); console.log(`${gruppi.length} gruppi`);
