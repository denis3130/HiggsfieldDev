// anteprima.mjs: fotografia del gioco com'è adesso, pronta da provare online. Non tocca i file degli altri: copia e corregge la copia.
//   node pubblica/anteprima.mjs [cartella dei modelli in gioco/assets = anteprima]
import fs from 'fs'; import path from 'path';
const CAV = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), G = path.join(CAV, 'gioco'), S = path.join(CAV, 'pubblica/sito'), M = process.argv[2] || 'anteprima';
fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true });
const NO = [/^strumenti/, /^prove_/, /^CONTRATTO/, /^js\/prove_/, /^assets\/(bozza|prova_|_|anteprima|cavaliere|spento)/, /\.(map|tmp|log|md\.tmp)$/, /^README/], presi = [];
const metti = (da, a) => { fs.mkdirSync(path.dirname(path.join(S, a)), { recursive: true }); fs.copyFileSync(da, path.join(S, a)); presi.push(a); };
(function gira(d) { for (const n of fs.readdirSync(path.join(G, d)).sort()) { const r = d ? d + '/' + n : n; if (NO.some((x) => x.test(r)) || n.startsWith('.')) continue; if (fs.statSync(path.join(G, r)).isDirectory()) gira(r); else metti(path.join(G, r), r); } })('');
for (const n of fs.readdirSync(path.join(G, 'assets', M))) metti(path.join(G, 'assets', M, n), 'assets/cavaliere/' + n.replace(M, 'cavaliere'));
const cambia = (f, coppie) => { const p = path.join(S, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of coppie) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(`${f}: "${a.slice(0, 60)}" trovato ${n} volte`); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
// modelli: solo i definitivi; finché lo Spento non è pronto, il nemico è un altro cavaliere coi ceri spenti e il ferro morto
cambia('js/config.js', [[/provvisori: \{[\s\S]*?\n    \},\n/.exec(fs.readFileSync(path.join(S, 'js/config.js'), 'utf8'))[0], '']]);
cambia('js/personaggio.js', [
  [/  if \(bozza\) \{.*\n/.exec(fs.readFileSync(path.join(S, 'js/personaggio.js'), 'utf8'))[0], ''],
  ["  else if (quali !== 'provvisori') try { cavaliere =", '  try { cavaliere ='], ["catch (e) { if (quali === 'definitivi') throw e; }\n  if (!cavaliere) { cavaliere = await creaStampo(via(M.provvisori.cavaliere), anisotropia); provvisorio = true; }", 'catch (e) { throw e; }'],
  [/  if \(!spento && quali !== 'provvisori'\).*\n/.exec(fs.readFileSync(path.join(S, 'js/personaggio.js'), 'utf8'))[0], ''],
  [/  \/\/ pezzi di ripiego.*\n.*\n.*\n/.exec(fs.readFileSync(path.join(S, 'js/personaggio.js'), 'utf8'))[0], ''],
  // vita del viso
  ["import { limita", "import { Viso } from './viso.js';\nimport { limita"],
  ['this.molle = new Molle(this.corpo, this.o, this.radice);', 'this.molle = new Molle(this.corpo, this.o, this.radice); this.viso = new Viso(this.o); this.occhiChiusi = 0;'],
  ['disegna(alfa, dt) { this._posa(alfa, dt);', 'disegna(alfa, dt) { this._posa(alfa, dt); if (this.visiera < 0.9) this.viso.aggiorna(dt, this.occhiChiusi);'],
]);
cambia('js/main.js', [["import { Interfaccia }", "import { mettiCrediti } from './crediti.js';\nimport { Interfaccia }"], ["  document.querySelectorAll('[data-voce]')", "  mettiCrediti($('#crediti'));\n  document.querySelectorAll('[data-voce]')"]]);
cambia('index.html', [["<title>L'Ultimo Cero</title>", `<title>L'Ultimo Cero</title>\n<meta name="claude:search" content="Gioco d'azione 3D in stile souls like, giocabile nel browser con mouse e tastiera o col tocco. Un cavaliere con tre ceri accesi sulla spalla combatte di notte in un chiostro gotico in rovina: attacchi leggeri e pesanti, capriola, parata, cura e lama infuocata, che costano un cero ciascuna. C'è anche una vetrina per girare attorno al personaggio e vedere le sue mosse.">`],
  ['<dl id="comandi"></dl>', '<dl id="comandi"></dl>\n    <h3>Crediti</h3>\n    <div id="crediti"></div>']]);
// agganciato: il nemico sta di fianco al cavaliere e non dietro la sua schiena; «avanti» è verso di lui
cambia('js/config.js', [['spalla: 0.34,', 'spalla: 0.34, spallaAgganciato: 0.5, fianco: 0.25,']]);
cambia('js/camera.js', [
  ['Math.atan2(P.x - n.x, P.z - n.z), C.gira', 'Math.atan2(P.x - n.x, P.z - n.z) + C.fianco * (this.verticale ? 0.6 : 1), C.gira'],
  ['const sp = C.spalla *', 'const sp = misto(C.spalla, C.spallaAgganciato, this.k) *'],
]);
cambia('js/giocatore.js', [['a = this.m.camera.giro, s = Math.sin(a)', 'n = this.bersaglio, a = n ? Math.atan2(this.pos.x - n.pos.x, this.pos.z - n.pos.z) : this.m.camera.giro, s = Math.sin(a)']]);
fs.appendFileSync(path.join(S, 'css/stile.css'), '\n/* ---------- crediti ---------- */\n#crediti { font-size: 14px; line-height: 1.5; color: var(--osso-spento); }\n#crediti p { margin: 8px 0; }\n#crediti ul { margin: 0; padding-left: 18px; }\n#crediti a { color: var(--cera); }\n');
const tot = presi.reduce((a, r) => a + fs.statSync(path.join(S, r)).size, 0); console.log(presi.length, 'file,', (tot / 1e6).toFixed(1), 'MB');
fs.writeFileSync(path.join(CAV, 'pubblica/elenco.json'), JSON.stringify(presi.map((r) => ({ as: r, path: path.join(S, r) }))));
