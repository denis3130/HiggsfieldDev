// Avvio, ciclo a passo fisso con disegno interpolato, ondate, lanterna, morte e ritorno, menu, appiglio per le prove.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { giro, limita, misto, semina } from './util.js';
import { Comandi } from './input.js';
import { Camera } from './camera.js';
import { caricaStampi, Personaggio } from './personaggio.js';
import { Combattimento } from './combattimento.js';
import { Giocatore } from './giocatore.js';
import { Nemico } from './nemico.js';
import { mettiCrediti } from './crediti.js';
import { Interfaccia } from './ui.js';
import { Guarda } from './guarda.js';
import { Post } from './post.js';
import { creaArena } from './arena.js';
import { creaEffetti } from './effetti.js';
import { creaSuoni } from './suoni.js';

const P = new URLSearchParams(location.search), PROVA = P.has('prova'), CHIAVE = 'ultimo-cero-1';
const $ = (s) => document.querySelector(s);

// ---------- preferenze ----------
const scelte = { volume: 80, sensibile: 100, qualita: '' };
try { Object.assign(scelte, JSON.parse(localStorage.getItem(CHIAVE) || '{}')); } catch { /* memoria non disponibile */ }
const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(scelte)); } catch { /* memoria non disponibile */ } };

const M = { stato: 'carica', tempo: 0, nemici: [], ondata: 0, attesaOndata: -1, ultimoAttacco: -9 };
const ui = M.ui = new Interfaccia(); ui.mostra('carica'); ui.carica(0);
let post, pixel = 1, qualita = 'alta', guarda, ferma = false, resto = 0, attese = [];

// ---------- aggancio del bersaglio ----------
M.aggancio = {
  premi() {
    const g = M.giocatore; if (g.bersaglio) { g.bersaglio = null; return; } if (!g.vivo) return;
    const n = this.cerca(0); if (n) g.bersaglio = n; else M.camera.dietro(g.ry);
  },
  // il più centrato nell'inquadratura; con verso, il primo da quella parte
  cerca(verso) {
    const g = M.giocatore, ora = g.bersaglio, a0 = ora ? giro(g.versoDi(ora)) : giro(M.camera.giro + Math.PI); let m = null, mp = 1e9;
    for (const n of M.nemici) { if (!n.vivo || n === ora || n.stato === 'nasce') continue; const d = g.distanza(n); if (d > CONFIG.aggancio.distanza) continue; const a = giro(g.versoDi(n) - a0); if (verso ? a * -verso <= 0 : Math.abs(a) > 1.5 && d > 4) continue; const p = Math.abs(a) * 6 + d * 0.5; if (p < mp) { mp = p; m = n; } } return m;
  },
  passo() { const g = M.giocatore, b = g.bersaglio, s = M.comandi.prendiScatto(); if (!b) return; if (!b.vivo) { g.bersaglio = this.cerca(0); return; } if (g.distanza(b) > CONFIG.aggancio.perso) { g.bersaglio = null; return; } if (s) { const n = this.cerca(s); if (n) g.bersaglio = n; } },
};

// ---------- ondate ----------
function posti(quanti, da) {
  const L = M.arena.nemici, g = M.giocatore; return Array.from({ length: quanti }, (_, i) => { const p = L[(da + i) % L.length]; if (Math.hypot(p.x - g.pos.x, p.z - g.pos.z) > 4.5) return p; return [...L].sort((a, b) => Math.hypot(b.x - g.pos.x, b.z - g.pos.z) - Math.hypot(a.x - g.pos.x, a.z - g.pos.z))[i % L.length]; });
}
function ondata(n) { M.ondata = n; const O = CONFIG.nemici.ondate[n]; if (!O) return; const da = CONFIG.nemici.ondate.slice(0, n).flat().length; posti(O.length, da).forEach((p, i) => M.nemici.push(new Nemico(M, M.stampi.spento, O[i], p))); }
function togliNemici() { for (const n of M.nemici) n.libera(); M.nemici = []; M.attesaOndata = -1; }
M.caduto = (n) => { const g = M.giocatore; g.haUcciso(n); if (!M.nemici.some((e) => e.vivo)) M.attesaOndata = CONFIG.nemici.attesaOndata; };
function passoOndate(dt) {
  if (M.attesaOndata < 0 || (M.attesaOndata -= dt) > 0) return; M.attesaOndata = -1;
  if (CONFIG.nemici.ondate[M.ondata + 1]) { ondata(M.ondata + 1); for (const n of M.nemici) if (n.stato === 'nasce') M.suoni.suona('nemico_avviso', { pos: n.pos, vol: 0.6 }); } else { M.ondata = -1; ui.luogo('Il chiostro tace', 3.4); poi(4, () => ui.avviso('Riposa alla lanterna e torneranno', 3.5)); }
}
const poi = (sec, f) => attese.push([M.tempo + sec, f]);      // appuntamenti nel tempo del gioco

// ---------- lanterna, morte, ritorno ----------
M.riposa = () => {
  const L = M.arena.lanterna; if (!L.accesa) L.accendi(); M.suoni.suona('lanterna', { pos: L.pos }); ui.luogo('La luce ritorna');
  poi(0.8, () => { togliNemici(); ondata(0); M.giocatore.vita = CONFIG.giocatore.vita; M.giocatore.recupero = 0; }); for (let i = 1; i <= 3; i++) poi(0.7 + i * 0.32, () => M.giocatore.rendiFiala());
};
M.morto = () => { const D = CONFIG.giocatore.morte, fine = M.giocatore.dati('Dead').durata; poi(fine + D.buio, () => ui.buio(1, 1.6)); poi(fine + D.scritta, () => ui.fine(true)); poi(fine + D.ritorno, ritorna); };
function ritorna() { ui.fine(false); togliNemici(); M.giocatore.rinasci(M.arena.partenza); M.camera.dietro(M.giocatore.ry, true); ondata(0); ui.buio(0, 1.1); M.suoni.battito(false); }

// ---------- stati ----------
function vai(s) {
  const prima = M.stato; if (prima === 'guarda' && s !== 'guarda') guarda.esci(); M.stato = s; ui.mostra(s); M.comandi.attivo = s === 'gioco'; M.comandi.lascia(); M.comandi.prendiEventi();
  if (s !== 'gioco') M.comandi.libera(); if (s === 'titolo' || s === 'guarda') ui.guarisci(); if (s === 'guarda') guarda.entra();
  M.camera.regia = s === 'titolo' ? regiaTitolo : s === 'guarda' ? (c, dt) => guarda.camera(c, dt) : null;
  if (s === 'gioco' && prima === 'titolo') { M.camera.dietro(M.giocatore.ry, true); M.giocatore.alzati(0.9); ui.luogo('Chiostro degli Spenti'); } if (s === 'titolo') preparaTitolo();
  M.pausaDa = performance.now(); misura(); const f = document.querySelector(`#${s} nav button`); if (f && M.comandi.mezzo !== 'tocco') f.focus({ preventScroll: true });
}
function preparaTitolo() { const g = M.giocatore; attese = []; ui.fine(false); ui.buio(0); togliNemici(); g.rinasci(M.arena.partenza); g.stato = 'riposo'; g.riposoT = 0; g.strato = g.p.anim.suona('Rest', { dissolvi: 0, giro: true }); g.p.visiera = g.p.visieraVuole = 0; if (!M.arena.lanterna.accesa) M.arena.lanterna.accendi(); ondata(0); titoloT = 0; }
let titoloT = 0;
function regiaTitolo(cam, dt) {
  titoloT += dt; const p = M.arena.partenza, vert = innerHeight > innerWidth, a = p.ry + 0.62 + Math.sin(titoloT * 0.11) * 0.16, d = (vert ? 3.7 : 3.3) + Math.sin(titoloT * 0.07) * 0.15, y = M.arena.suolo(p.x, p.z);
  cam.aspect = innerWidth / innerHeight; cam.fov = vert ? 46 : 38; cam.setViewOffset(innerWidth, innerHeight, vert ? 0 : -innerWidth * 0.19, vert ? innerHeight * 0.16 : 0, innerWidth, innerHeight); cam.updateProjectionMatrix();
  const t = new THREE.Vector3(p.x, y + 0.84, p.z), c = new THREE.Vector3(p.x + Math.sin(a) * d, y + 1.12, p.z + Math.cos(a) * d); cam.position.lerpVectors(t, c, Math.min(1, M.arena.vista(t, c, 0.2) / d)); cam.lookAt(t);
}
const voci = {
  gioca() { M.suoni.sblocca(); M.suoni.ambiente(true); M.suoni.suona('menu'); vai('gioco'); M.comandi.prendi(); }, guarda() { M.suoni.sblocca(); M.suoni.suona('menu'); vai('guarda'); }, opzioni() { M.suoni.sblocca(); M.daTitolo = true; ui.mostra('pausa'); $('#pausa h2').textContent = 'Comandi e opzioni'; $('[data-voce=riprendi]').hidden = true; },
  riprendi() { M.suoni.suona('menu'); vai('gioco'); M.comandi.prendi(); }, titolo() { M.suoni.suona('menu'); if (M.daTitolo) { M.daTitolo = false; $('#pausa h2').textContent = 'Pausa'; $('[data-voce=riprendi]').hidden = false; ui.mostra('titolo'); } else vai('titolo'); }, indietro() { M.suoni.suona('menu'); vai('titolo'); },
};
function pausa() { if (M.stato === 'gioco' && M.giocatore.vivo) vai('pausa'); else if (M.stato === 'pausa' && performance.now() - M.pausaDa > 250) voci.riprendi(); }

// ---------- qualità e misura ----------
function metti(q, salvala) { qualita = q; const R = CONFIG.resa[q]; if (salvala) { scelte.qualita = q; salva(); } post.qualita(R); pixel = 1; document.body.classList.toggle('senza-post', !post.attiva); const l = M.arena && M.arena.luna; if (l && l.shadow && l.shadow.mapSize.x > R.ombre) { l.shadow.mapSize.set(R.ombre, R.ombre); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } document.querySelectorAll('#qualita button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q === q)); misura(); }
function misura() { const l = innerWidth, a = innerHeight; M.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, CONFIG.resa[qualita].pixel) * pixel); M.renderer.setSize(l, a, false); M.camera.quadro(l, a, M.comandi.mezzo === 'tocco'); }
// risoluzione automatica: scende in fretta se i fotogrammi si allungano, risale piano
let somma = 0, conto = 0, buone = 0;
function sorveglia(ms) {
  if (ms > 250) return; somma += ms; if (++conto < 50) return; const media = somma / conto; somma = conto = 0;
  if (media > 20.5) { buone = -4; if (pixel > 0.62) { pixel = Math.max(0.6, pixel * (media > 30 ? 0.78 : 0.88)); misura(); } else if (media > 26 && !scelte.qualita && qualita !== 'bassa') metti(qualita === 'alta' ? 'media' : 'bassa'); } else if (media < 17.4 && pixel < 1 && ++buone > 5) { buone = 0; pixel = Math.min(1, pixel * 1.08); misura(); }
}

// ---------- ciclo ----------
function eventi() {
  for (const [a, giu] of M.comandi.prendiEventi()) {
    if (M.stato === 'gioco') { if (a === 'pausa') { if (giu) return pausa(); } else M.giocatore.evento(a, giu); continue; } if (!giu) continue;
    if (a === 'pausa') { if (M.daTitolo) voci.titolo(); else if (M.stato === 'guarda') voci.indietro(); else pausa(); return; }
    const L = [...document.querySelectorAll('section:not([hidden]) button')].filter((b) => b.offsetParent), i = L.indexOf(document.activeElement); if (a === 'usa' && i >= 0) L[i].click(); else if (a === 'su' || a === 'giu') { const b = L[limita(i + (a === 'su' ? -1 : 1), 0, L.length - 1)]; if (b) b.focus(); }
  }
}
function passo(dt) {
  if (M.stato === 'guarda') { guarda.passo(dt); return; } if (M.stato === 'pausa') return;
  M.tempo += dt; if (attese.length) { const ora = attese.filter((a) => a[0] <= M.tempo); attese = attese.filter((a) => a[0] > M.tempo); for (const [, f] of ora) f(); }
  M.giocatore.passo(dt); if (M.stato === 'titolo') return;
  for (const n of M.nemici) n.passo(dt); M.combat.separa([M.giocatore, ...M.nemici]); for (const n of M.nemici) if (n.via) { n.libera(); } if (M.nemici.some((n) => n.via)) M.nemici = M.nemici.filter((n) => !n.via);
  M.aggancio.passo(); passoOndate(dt);
}
function aggiorna(dt, disegna = true) {
  M.comandi.aggiorna(dt, CONFIG.aggancio); eventi(); const C = CONFIG.passo; resto = Math.min(resto + dt, C * CONFIG.massimoPassi); while (resto >= C - 1e-6) { passo(C); resto -= C; }
  if (M.stato === 'gioco') ui.passa(dt); if (!disegna) return; const alfa = limita(resto / C, 0, 1), viva = M.stato !== 'pausa', dv = viva ? dt : 0, g = M.giocatore, a = ferma ? 1 : alfa;
  // dopo il fermo immagine la logica è ferma ma la camera e gli effetti continuano
  g.p.disegna(a, dv); if (M.stato === 'gioco' || M.stato === 'pausa') for (const n of M.nemici) n.p.disegna(a, dv);
  M.camera.aggiorna(dt, viva ? M.comandi.prendiSguardo() : [0, 0], g, M.arena, g.bersaglio); if (viva) { M.arena.aggiorna(dt, M.tempo, g.p.radice.position); M.effetti.aggiorna(dt, M.camera.cam); }
  M.suoni.ascolta(M.camera.cam);
  if (M.stato === 'gioco') { ui.aggiorna(dt, g, M.camera.cam); const L = M.arena.lanterna.pos; ui.invito(g.stato === 'libero' && Math.hypot(L.x - g.pos.x, L.z - g.pos.z) < 2.4 ? 'Riposa alla lanterna' : ''); const b = g.vivo && g.vita < CONFIG.giocatore.vita * CONFIG.giocatore.pocaVita; if (b !== M.batte) { M.batte = b; M.suoni.battito(b); } }
  post.freddo = M.stato === 'guarda' && guarda.luce === 'studio' ? 0 : 1; post.disegna(M.stato === 'guarda' ? guarda.scena : M.scena, M.camera.cam, dt);
}
let prima = 0;
function giraCiclo(ora) { requestAnimationFrame(giraCiclo); const ms = ora - prima; prima = ora; if (ferma) return; if (!document.hidden) { sorveglia(ms); aggiorna(Math.min(0.1, ms / 1000)); } }

// ---------- avvio ----------
async function avvia() {
  const tela = M.tela = $('#tela'), r = M.renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: PROVA });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.info.autoReset = true;
  M.scena = new THREE.Scene(); M.comandi = new Comandi(tela); M.camera = new Camera(new THREE.PerspectiveCamera(52, 1, 0.08, 160)); post = M.post = new Post(r); M.comandi.sensibile = scelte.sensibile / 100;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) M.camera.riduciScossa = 0.8;
  const q = P.get('qualita') || scelte.qualita || (M.comandi.mezzo === 'tocco' ? 'media' : 'alta'), base = ''; metti(CONFIG.resa[q] ? q : 'alta');
  let pronti = 0; const unoFatto = () => ui.carica(++pronti / 3);      // una fiala per ogni parte caricata
  const stampi = caricaStampi({ base, quali: P.get('modelli') || '', qualita, anisotropia: Math.min(8, r.capabilities.getMaxAnisotropy()), avanza: unoFatto });
  M.suoni = creaSuoni({ base }); M.suoni.volume(scelte.volume / 100); M.arena = await creaArena({ THREE, scena: M.scena, renderer: r, qualita, base }); unoFatto(); M.stampi = await stampi;
  if (!M.scena.environment && M.arena.ambiente) M.scena.environment = M.arena.ambiente;
  const giaIn = new Set(M.scena.children); M.effetti = creaEffetti({ THREE, scena: M.scena, camera: M.camera.cam, renderer: r, qualita, base }); M.effetti.imposta({ suolo: M.arena.suolo }); M.combat = new Combattimento(M);
  const pers = new Personaggio(M.stampi.cavaliere); M.scena.add(pers.radice); M.giocatore = new Giocatore(M, pers);
  M.fxOggetti = M.scena.children.filter((o) => !giaIn.has(o) && o !== pers.radice);      // fuoco, scie e lume seguono il personaggio anche in «Guarda»
  guarda = M.guarda = new Guarda(M, () => voci.indietro()); metti(qualita);
  M.comandi.collegaTocco($('#tocco')); M.comandi.suMezzo = (m) => { ui.mezzo(m, M.comandi); misura(); }; ui.mezzo(M.comandi.mezzo, M.comandi);
  mettiCrediti($('#crediti'));
  document.querySelectorAll('[data-voce]').forEach((b) => { if (voci[b.dataset.voce] && b.dataset.voce !== 'indietro') b.addEventListener('click', voci[b.dataset.voce]); });
  $('#volume').value = scelte.volume; $('#volume').addEventListener('input', (e) => { scelte.volume = +e.target.value; M.suoni.volume(scelte.volume / 100); salva(); }); $('#sensibile').value = scelte.sensibile; $('#sensibile').addEventListener('input', (e) => { scelte.sensibile = +e.target.value; M.comandi.sensibile = scelte.sensibile / 100; salva(); });
  document.querySelectorAll('#qualita button').forEach((b) => b.addEventListener('click', () => metti(b.dataset.q, true)));
  addEventListener('resize', misura); document.addEventListener('visibilitychange', () => { if (document.hidden && M.stato === 'gioco' && M.giocatore.vivo && !PROVA) vai('pausa'); });
  vai('titolo'); aggiorna(0.016, false); M.giocatore.p.disegna(1, 0.016); for (const n of M.nemici) n.p.disegna(1, 0.016);
  try { await r.compileAsync(M.scena, M.camera.cam); } catch { /* si compila al primo fotogramma */ }
  if (PROVA) vai('gioco'); document.body.classList.remove('carica'); ui.pronto(); window.PROVA.pronto = true; prima = performance.now(); requestAnimationFrame(giraCiclo);
}

// ---------- appiglio per le prove ----------
const rilasci = [];
window.PROVA = {
  pronto: false, mondo: M, THREE,
  ferma() { ferma = true; resto = 0; }, riparti() { ferma = false; prima = performance.now(); },
  passo(dt = CONFIG.passo, disegna = true) { const n = Math.max(1, Math.round(dt / CONFIG.passo)); for (let i = 0; i < n; i++) { for (let k = rilasci.length - 1; k >= 0; k--) if ((rilasci[k][1] -= CONFIG.passo) <= 0) { M.comandi.premi(rilasci[k][0], false); rilasci.splice(k, 1); } aggiorna(CONFIG.passo, disegna && i === n - 1); if (!(disegna && i === n - 1)) { M.giocatore.p.disegna(1, CONFIG.passo); if (M.stato === 'gioco') for (const e of M.nemici) e.p.disegna(1, CONFIG.passo); M.camera.aggiorna(CONFIG.passo, M.comandi.prendiSguardo(), M.giocatore, M.arena, M.giocatore.bersaglio); if (M.stato !== 'pausa') M.effetti.aggiorna(CONFIG.passo, M.camera.cam); } } },
  premi(a, sec = 0.05) { M.comandi.premi(a, true); rilasci.push([a, sec]); },
  scena(n) { if (n === 'combattimento') { vai('gioco'); } else vai(n); },
  imposta(o) {
    const g = M.giocatore; if (o.seme) semina(o.seme); if (o.lascia) { rilasci.length = 0; M.comandi.lascia(); M.comandi.prendiEventi(); } if (o.leva !== undefined) M.comandi.prova = o.leva; if (o.qualita) metti(o.qualita); if (o.sguardo) M.comandi.sguardo = o.sguardo; if (o.camera) { if (o.camera.giro !== undefined) M.camera.giro = o.camera.giro; if (o.camera.alto !== undefined) M.camera.alto = o.camera.alto; M.camera.nuova = true; }
    if (o.nemici) { togliNemici(); for (const e of o.nemici) { const n = new Nemico(M, M.stampi.spento, e.tipo || 'spento', { x: e.x, z: e.z, ry: e.ry || 0 }); n.p.uniformi.cenere.value = 0; n.vai('vaga'); if (e.vita) n.vita = e.vita; n.attesa = e.fermo ? 1e9 : 1; n.addestra = !!e.fermo; if (e.caccia) n.avvista(); M.nemici.push(n); } }
    // occhio esterno: [azimut e quota in gradi, distanza] attorno al giocatore, o null per la camera del gioco
    if (o.occhio !== undefined) M.camera.regia = o.occhio && ((c) => { const [az, el, d, h = 1] = o.occhio, A = (az * Math.PI) / 180, E = (el * Math.PI) / 180, q = g.p.radice.position; c.clearViewOffset(); c.fov = 32; c.updateProjectionMatrix(); c.position.set(q.x + Math.sin(A) * Math.cos(E) * d, q.y + h + Math.sin(E) * d, q.z + Math.cos(A) * Math.cos(E) * d); c.lookAt(q.x, q.y + h, q.z); });
    const p = o.giocatore; if (p) { if (p.x !== undefined) { if (p.ry !== undefined) g.ry = p.ry; g.p.metti(p.x, M.arena.suolo(p.x, p.z), p.z, g.ry); M.camera.nuova = true; } for (const k of ['vita', 'resistenza', 'recupero']) if (p[k] !== undefined) g[k] = p[k]; if (p.fiale !== undefined) g.mettiFiale(p.fiale); if (p.lama) g.accendiLama(); }
  },
  nemico(i, ordine) { const n = M.nemici[i]; n.scelto = ordine; n.inCaccia = true; n.addestra = false; n._parti(); },
  stato() {
    const g = M.giocatore, f = (x) => Math.round(x * 1000) / 1000, D = post.attiva ? { chiamate: post.chiamate, triangoli: post.tri } : { chiamate: M.renderer.info.render.calls, triangoli: M.renderer.info.render.triangles };
    return { scena: M.stato, tempo: f(M.tempo), ondata: M.ondata, giocatore: { x: f(g.pos.x), z: f(g.pos.z), y: f(g.pos.y), ry: f(g.ry), v: f(g.vel.length()), vita: f(g.vita), recupero: f(g.recupero), resistenza: f(g.resistenza), fiale: g.fiale, inMano: g.inMano, lama: f(g.lama), stato: g.stato, mossa: g.mossa && g.mossa.nome, t: f(g.t), corre: g.corre, visiera: f(g.p.visiera), agganciato: g.bersaglio ? M.nemici.indexOf(g.bersaglio) : -1, carica: f(g.ultimaCarica || 0) }, nemici: M.nemici.map((n) => ({ x: f(n.pos.x), z: f(n.pos.z), vita: f(n.vita), stato: n.stato, mossa: n.mossa && n.mossa.nome, t: f(n.t), equilibrio: f(n.equilibrio), distanza: f(g.distanza(n)) })), colpi: M.combat.registro.slice(-12), disegno: { ...D, pixel: M.renderer.getPixelRatio(), qualita }, camera: { giro: f(M.camera.giro), dist: f(M.camera.dist) } };
  },
};
avvia().catch((e) => { console.error(e); ui.errore('Il chiostro non si apre. Ricarica la pagina.'); });
