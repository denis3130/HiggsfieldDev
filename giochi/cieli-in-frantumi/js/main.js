// Avvio e giro principale: titolo → menu → scelta squadre → arena → VS → lotta → risultati.
import { THREE } from './stile.js';
import { ROSTER, ROSTER_MODELLI, ritratti } from './lottatori.js';
import { caricaPacchetto, ritrattiModello, PRONTI } from './modelli.js';
import { POSE } from './pose.js';
import { Lotta } from './lotta.js';
import { Effetti } from './fx.js';
import { Regia } from './camera.js';
import { Comandi } from './input.js';
import { Computer } from './ia.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { ARENE, creaArena, miniatura, aspettaArena } from './arene.js';
// Le arene: l'ordine di questi import è l'ordine del menu.
import './arene_tetti_saline.js';      // Tetti di Porto Vela, Saline di Cristallo
import './arene_cascata_rovine.js';    // Cascata e Rovine (dai dipinti di Voidrise)
import './arene_deserto_foresta.js';   // Dune dell'Arco Rosso, Radura dei Giganti (da Voidrise)
import './arene_montagne_lanterne.js'; // Cengia delle Nebbie (da Voidrise), Gola delle Lanterne
import './arene_caldera_faro.js';   // Caldera di Brace, Faro della Tempesta
import './arene_neon_abisso.js';    // Viale dei Neon, Abisso di Corallo
import './arene_cielo_giardino.js'; // Il Cielo Spezzato, Giardino dei Petali

const q = new URLSearchParams(location.search);
const BOT = q.has('bot'), VELOCE = Math.max(1, +(q.get('veloce') || 1));
const G = (window.__gioco = { fase: 'avvio', fotogrammi: 0, errori: [], eventi: [], fps: 0, ms: 0 });
addEventListener('error', (e) => G.errori.push(String(e.message)));
addEventListener('unhandledrejection', (e) => G.errori.push(String(e.reason?.message ?? e.reason)));

// ---------- grafica ----------
const box = document.getElementById('gioco');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace;
box.appendChild(renderer.domElement);
const scena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 600);
function adatta() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1.5 ? 46 : 40; camera.updateProjectionMatrix(); }
addEventListener('resize', adatta); adatta();
const fx = new Effetti(scena), regia = new Regia(camera), comandi = new Comandi(), audio = new Audio();

let arena = null, lotta = null;
function montaArena(id) {
  if (arena) { scena.remove(arena.gruppo); arena.dispose?.(); }
  arena = creaArena(id); scena.add(arena.gruppo); scena.fog = arena.nebbia ?? null; scena.background = arena.sfondo ?? null;
}

// ---------- giro di disegno (sempre attivo: dietro ai menu gira l'arena) ----------
let ultimo = performance.now(), acc = 0, tempo = 0, inPausa = false, finita = null;
const ins = { vuoto: { sx: 0, su: false, giu: false, premuti: new Set(), tenuti: new Set() } };
let ia1 = null, ia2 = null, modoLotta = null;
const medie = [];
function fotogramma(ora) {
  requestAnimationFrame(fotogramma);
  let dt = Math.min(0.1, (ora - ultimo) / 1000); ultimo = ora; tempo += dt;
  medie.push(dt); if (medie.length > 60) medie.shift(); G.fps = Math.round(60 / Math.max(1e-3, medie.reduce((a, b) => a + b, 0) / medie.length) / 60 * 1) ; G.fps = Math.round(1 / (medie.reduce((a, b) => a + b, 0) / medie.length));
  const t0 = performance.now();
  if (lotta && !inPausa) {
    acc += dt * VELOCE; let passi = 0;
    while (acc >= 1 / 60 && passi < 4 * VELOCE) {
      acc -= 1 / 60; passi++;
      const i1 = ia1 ? ia1.leggi(lotta, 1) : comandi.leggi(1);
      const i2 = modoLotta === 'due' ? comandi.leggi(2) : ia2 ? ia2.leggi(lotta, 2) : ins.vuoto;
      if (i1.premuti.has('P') || i2.premuti.has('P')) { pausa(); break; }
      lotta.passo(i1, i2); G.fotogrammi++;
      if (lotta.fine && !finita) { finita = lotta.fine; }
    }
    if (acc > 0.2) acc = 0;
    const a = lotta.attivo(1), b = lotta.attivo(2);
    regia.aggiorna(dt, a, b);
    lotta.aggiornaGrafica(dt);
    UI.hud.aggiorna(lotta.statoHud());
    comandi.aggiornaTocco(lotta.lati[0].barra);
    G.fase = lotta.fase; G.vite = lotta.lati.map((s) => s.membri.map((m) => Math.round(m.vita))); G.timer = lotta.timer; G.combo = lotta.statistiche.combo;
  } else if (!lotta) {
    // menu: la camera gira lenta sull'arena
    const r = 15; camera.position.set(Math.sin(tempo * 0.08) * 5, 3.2, r); camera.lookAt(0, 2.2, 0);
  }
  fx.aggiorna(dt); arena?.aggiorna?.(dt, tempo);
  renderer.render(scena, camera);
  G.ms = Math.round((performance.now() - t0) * 10) / 10;
}
requestAnimationFrame(fotogramma);

async function pausa() {
  if (inPausa || !lotta) return; inPausa = true; comandi.mostraTocco(false);
  const scelta = await UI.pausa();
  inPausa = false; ultimo = performance.now();
  if (scelta === 'menu') finita = { vincitore: 0, abbandono: true }; else comandi.mostraTocco(true);
}

// ---------- una lotta ----------
function aspetta(cond) { return new Promise((ok) => { const giro = () => (cond() ? ok() : setTimeout(giro, 50)); giro(); }); }
async function combatti({ modo, squadre, arenaId, roster }) {
  modoLotta = modo; comandi.dueGiocatori = modo === 'due';
  ia1 = BOT ? new Computer(0.6, 11) : null; ia2 = modo === 'cpu' || BOT ? new Computer(0.55, 29) : null;
  if (modo === 'allenamento') ia2 = null;
  fx.aggiorna(1);
  const info = (lato) => squadre['p' + lato].map((s) => { const r = roster.find((x) => x.id === s.id); return { id: s.id, nome: r.nome, colore: r.colori[s.colore ?? 0].hex, ritratto: r.ritratto }; });
  UI.hud.squadre({ p1: info(1), p2: info(2) });
  lotta = new Lotta({ scena, fx, regia, ui: UI, audio, arena, squadre, modo, comandi });
  comandi.inLotta = true; comandi.mostraTocco(true); finita = null; G.eventi.push('lotta');
  await aspetta(() => !!finita);
  const fine = finita; comandi.inLotta = false; comandi.mostraTocco(false);
  const stat = { combo: lotta.statistiche.combo, danni: lotta.statistiche.danni[0], tempo: 300 - lotta.timer };
  lotta.rimuovi(); lotta = null; regia.libera(); UI.hud.mostra(false); G.eventi.push('fine:' + fine.vincitore);
  if (fine.abbandono) return 'menu';
  return UI.risultati({ vincitore: fine.vincitore, nomeVincitore: fine.nomeVincitore ?? '', statistiche: stat });
}

// ---------- avvio ----------
const MUSICHE = [{ id: 'nessuna', nome: 'Solo effetti (musica nel prossimo giro)' }];
async function avvio() {
  UI.init();
  UI.caricamento(true, 'Preparo i lottatori…');
  montaArena((ARENE.find((x) => x.id === 'cascata') ?? ARENE[0]).id);
  // lottatori: quelli modellati di Voidrise; se i loro file mancano, si torna a quelli fatti col codice
  const caricati = await Promise.all(ROSTER_MODELLI.map((d) => caricaPacchetto(d.modello).then(() => true, (e) => { G.errori.push('modello ' + d.id + ': ' + e.message); return false; })));
  const CAST = caricati.every(Boolean) ? ROSTER_MODELLI : ROSTER;
  const roster = [];
  for (const d of CAST) {
    await new Promise((r) => setTimeout(r, 0));
    let img = { ritratto: null, figura: null }; try { img = d.modello ? ritrattiModello(renderer, PRONTI[d.modello], d.colori[0]) : ritratti(renderer, d.id, 0, POSE.guardia); } catch (e) { G.errori.push('ritratto ' + d.id + ': ' + e.message); }
    roster.push({ id: d.id, nome: d.nome, titolo: d.titolo, descrizione: d.descrizione, colori: d.colori.map((c) => ({ nome: c.nome, hex: c.sopra })), aiuti: d.aiuti, ritratto: img.ritratto, figura: img.figura });
  }
  // miniature delle arene: si fanno una alla volta mentre giri nei menu (le arene dipinte aspettano i loro dipinti);
  // se arrivi alla scelta dell'arena prima che siano pronte, al loro posto c'è il colore del tema
  const arene = ARENE.map((a) => ({ ...a, miniatura: null }));
  G.miniature = (async () => {
    for (const a of arene) { try { a.miniatura = await miniatura(renderer, a.id, 320, 180); } catch (e) { G.errori.push('miniatura ' + a.id + ': ' + e.message); } }
    return arene.filter((a) => a.miniatura).length;
  })();
  await aspettaArena(arena, 8000);            // l'arena dietro al titolo, con i suoi dipinti
  UI.caricamento(false); G.fase = 'menu';
  if (BOT) { // prova automatica: computer contro computer
    const [a, b] = [CAST[0].id, CAST[1 % CAST.length].id];
    const squadre = { p1: [{ id: a, aiuto: 'sfera', colore: 0 }, { id: b, aiuto: 'carica', colore: 0 }, { id: a, aiuto: 'pilastro', colore: 1 }], p2: [{ id: b, aiuto: 'sfera', colore: 1 }, { id: a, aiuto: 'carica', colore: 1 }, { id: b, aiuto: 'pilastro', colore: 0 }] };
    montaArena(q.get('arena') || ARENE[0].id); await aspettaArena(arena); UI.hud.mostra(true);
    await combatti({ modo: 'cpu', squadre, arenaId: arena, roster }); G.fase = 'finito'; return;
  }
  await UI.titolo({ nome: 'Cieli in frantumi' });
  for (;;) {
    const modo = await UI.menu();
    const squadre = await UI.sceltaSquadre({ roster, modo });
    const scelta = await UI.sceltaArena({ arene, musiche: MUSICHE });
    let arenaId = scelta.arena; if (!ARENE.some((a) => a.id === arenaId)) arenaId = ARENE[Math.floor(Math.random() * ARENE.length)].id;
    UI.caricamento(true, 'Carico l\'arena…'); await new Promise((r) => setTimeout(r, 30)); montaArena(arenaId); await aspettaArena(arena); UI.caricamento(false);
    await UI.vs({ p1: squadre.p1, p2: squadre.p2, roster, arena: arenaId });
    let esito = 'rivincita';
    while (esito === 'rivincita') esito = await combatti({ modo, squadre, arenaId, roster });
  }
}
avvio().catch((e) => { G.errori.push('avvio: ' + e.message); console.error(e); });
