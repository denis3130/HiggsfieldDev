#!/usr/bin/env node
// Costruisce il pacchetto delle arene per Voidrise (three.js r128):
//   pacchetto/arene_cieli.js   un file solo, da caricare con <script> dopo three.min.js: crea il globale VoidriseArene
//   pacchetto/assets/…         le immagini che le arene caricano (elenco in asset_usati.json)
// Uso (da questa cartella):  npm install --no-save esbuild@0.24.2   e poi   node costruisci.mjs
// Le arene restano scritte una volta sola, in ../js: qui si cambia solo come vengono unite (vedi stile_r128.js).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const QUI = dirname(fileURLToPath(import.meta.url));
const GIOCO = resolve(QUI, '..');
const USCITA = join(QUI, 'pacchetto');
const RADICE = resolve(GIOCO, '..', '..');   // la radice del repository: i percorsi dei moduli (commenti e metafile) partono da qui

let commit = 'sconosciuto';
try { commit = execSync('git rev-parse --short HEAD', { cwd: QUI }).toString().trim(); } catch { /* fuori da git */ }
const versione = `${new Date().toISOString().slice(0, 10)} (${commit})`;

const conti = { meta: 0, img: 0 };
const adatta = {
  name: 'arene-r128',
  setup(b) {
    // js/stile.js (three r160) → stile_r128.js (THREE globale di Voidrise con le classi delle arene)
    b.onResolve({ filter: /(^|\/)stile\.js$/ }, () => ({ path: join(QUI, 'stile_r128.js') }));
    b.onResolve({ filter: /three\.module\.min\.js$/ }, (a) => ({ errors: [{ text: `three r160 importato da ${a.importer}` }] }));
    b.onLoad({ filter: /\/js\/[^/]+\.js$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8');
      s = s.replace(/import\.meta\.url/g, () => { conti.meta++; return '__VR_BASE__'; });
      s = s.replace(/img\.src = ([^;\n]+);/g, (_, e) => { conti.img++; return `img.src = __VR_RISOLVI__(${e});`; });
      return { contents: s, loader: 'js' };
    });
  },
};

const testa = `/* Arene di «Cieli in frantumi» per Voidrise (three.js r128). Fatto da per_voidrise/costruisci.mjs il ${versione}:
   non modificarlo a mano, si rifà dai moduli in giochi/cieli-in-frantumi/js. Istruzioni: LEGGIMI.md accanto a questo file.
   Prima di questo script: three.min.js (r128). Facoltativi, prima di questo script:
     window.VOIDRISE_ARENE_CARTELLA = 'cartella/del/pacchetto/'   (se lo script è dentro la pagina e non ha un src)
     window.VOIDRISE_ARENE_RISOLVI = (url) => url                  (per servire le immagini da un altro posto) */
var __VR_CARTELLA__ = (typeof window !== 'undefined' && window.VOIDRISE_ARENE_CARTELLA) ||
  (document.currentScript && document.currentScript.src ? new URL('./', document.currentScript.src).href : new URL('./', location.href).href);
var __VR_BASE__ = new URL('js/arene.js', __VR_CARTELLA__).href;
var __VR_RISOLVI__ = function (u) { return window.VOIDRISE_ARENE_RISOLVI ? window.VOIDRISE_ARENE_RISOLVI(u) : u; };`;

rmSync(USCITA, { recursive: true, force: true });
mkdirSync(USCITA, { recursive: true });
const ris = await build({
  entryPoints: [join(QUI, 'ingresso.js')],
  bundle: true, format: 'iife', globalName: 'VoidriseArene', target: 'es2020', charset: 'utf8',
  absWorkingDir: RADICE,   // così il file esce uguale da qualunque cartella lo si lanci
  outfile: join(USCITA, 'arene_cieli.js'), banner: { js: testa }, plugins: [adatta],
  define: { __VERSIONE__: JSON.stringify(versione) }, logLevel: 'warning', metafile: true,
});
// la versione: la stringa '__VERSIONE__' dentro ingresso.js
const file = join(USCITA, 'arene_cieli.js');
writeFileSync(file, readFileSync(file, 'utf8').replace("'__VERSIONE__'", JSON.stringify(versione)).replace('"__VERSIONE__"', JSON.stringify(versione)));
if (conti.meta !== 9 || conti.img !== 3) {
  console.error(`ATTENZIONE: attesi 9 import.meta.url e 3 img.src, trovati ${conti.meta} e ${conti.img}: controlla i caricatori delle immagini`);
  process.exitCode = 1;
}

// gli id delle arene, dai moduli entrati nel pacchetto (registraArena({ id: '…', … }))
const ARENE_ID = Object.keys(ris.metafile.inputs).flatMap((f) =>
  [...readFileSync(resolve(RADICE, f), 'utf8').matchAll(/registraArena\(\{\s*id:\s*['"]([a-z]+)['"]/g)].map((m) => m[1]));
if (ARENE_ID.length !== 14) { console.error(`ATTENZIONE: trovate ${ARENE_ID.length} arene invece di 14`); process.exitCode = 1; }

// immagini: quelle in asset_usati.json (scritto dalla prova che apre tutte le arene); senza elenco, tutte le .webp
const ELENCO = join(QUI, 'asset_usati.json');
let usati;
if (existsSync(ELENCO)) usati = JSON.parse(readFileSync(ELENCO, 'utf8'));
else {
  console.warn('asset_usati.json non c\'è: copio tutte le .webp delle cartelle delle arene');
  usati = execSync("ls assets/arene_*/*.webp", { cwd: GIOCO, shell: '/bin/bash' }).toString().trim().split('\n');
}
let byte = 0;
for (const p of usati) {
  const da = join(GIOCO, p), a = join(USCITA, p);
  mkdirSync(dirname(a), { recursive: true });
  copyFileSync(da, a);
  byte += statSync(da).size;
}
// miniature per le carte del menu (fatte con prova.html: camera di Voidrise a 8 m, 960x600 ridotte a 480x300)
const MINI = join(QUI, 'miniature');
let nMini = 0;
for (const a of ARENE_ID) {
  const da = join(MINI, a + '.webp');
  if (!existsSync(da)) { console.error(`ATTENZIONE: manca la miniatura ${a}.webp`); process.exitCode = 1; continue; }
  mkdirSync(join(USCITA, 'miniature'), { recursive: true });
  copyFileSync(da, join(USCITA, 'miniature', a + '.webp'));
  byte += statSync(da).size; nMini++;
}
const js = statSync(file).size;
console.log(`pacchetto: ${relative(GIOCO, file)} ${(js / 1024).toFixed(0)} KB, ${usati.length} immagini e ${nMini} miniature ${(byte / 1048576).toFixed(2)} MB, versione ${versione}`);
console.log(`moduli uniti: ${Object.keys(ris.metafile.inputs).length}`);
