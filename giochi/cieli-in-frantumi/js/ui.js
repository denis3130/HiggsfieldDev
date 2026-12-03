// «Cieli in frantumi» (nome provvisorio) — interfaccia HTML/CSS sopra il canvas di three.js.
// Menu, scelta delle squadre e dell'arena, caricamento, VS, HUD del combattimento, banner, pausa, risultati.
// Modulo ES senza dipendenze: lo stile sta in ../css/ui.css (se la pagina non lo collega, lo aggiunge init()).
//
// Comandi nei menu
//   tastiera: frecce o WASD per muoversi, Invio/Spazio/J conferma, Esc/Backspace/K indietro.
//             In «Due giocatori» la tastiera si divide: G1 = WASD + J (K indietro), G2 = frecce + Invio (Backspace indietro).
//   mouse e tocco: clic o tocco diretto sugli elementi.
//   gamepad: croce o levetta, A conferma, B indietro, Start. Letto con requestAnimationFrame solo mentre un menu è aperto.
//
// I «lato» passati a cambio(), lode(), banner() e nomeSuper() valgono 1 (squadra 1) o 2 (squadra 2), come «vincitore».

const CSS_URL = new URL('../css/ui.css', import.meta.url).href;
const BLOCCO_INGRESSO = 140;        // ms in cui una schermata appena aperta ignora i comandi (niente doppi tocchi)
const DIREZIONI = ['su', 'giu', 'sinistra', 'destra'];
const ORDINALI = ['primo', 'secondo', 'terzo'];

/* ------------------------------------------------------------------ utilità */
const attesa = (ms) => new Promise((r) => setTimeout(r, ms));
const limita = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const casoDi = (lista) => lista[Math.floor(Math.random() * lista.length)];
const motoRidotto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const toccoPrincipale = () => matchMedia('(pointer: coarse)').matches;
const formatoNumero = (n) => Math.round(Number(n) || 0).toLocaleString('it-IT');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function el(tag, classi, testo) {
  const e = document.createElement(tag);
  if (classi) e.className = classi;
  if (testo != null) e.textContent = testo;
  return e;
}
function daMarkup(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}
// Animazione «una tantum» con le Web Animations: niente reflow, e niente del tutto se l'utente chiede meno movimento.
function anima(nodo, fotogrammi, opzioni) {
  if (!nodo || !nodo.animate || motoRidotto()) return null;
  return nodo.animate(fotogrammi, opzioni);
}
function formatoTempo(v) {
  if (typeof v !== 'number' || !isFinite(v)) return String(v ?? '');
  const s = Math.max(0, Math.round(v));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ colori */
// Accetta '#rgb', '#rrggbb', 'rrggbb' o un numero alla three.js (0x2bb7ff).
function cssColore(c) {
  if (typeof c === 'number' && isFinite(c)) return '#' + (c >>> 0 & 0xffffff).toString(16).padStart(6, '0');
  if (typeof c !== 'string' || !c.trim()) return null;
  const h = c.trim();
  return /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h) ? '#' + h : h;
}
function rgb(colore) {
  let h = (cssColore(colore) || '').replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [138, 127, 176];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mescola(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// Colore della tavolozza scelta di un lottatore (indice 0|1).
function tinta(l, indice = 0) {
  const c = l?.colori?.[indice] ?? l?.colori?.[0];
  return cssColore(c?.hex ?? c) || '#8a7fb0';
}
const iniziale = (nome) => (String(nome ?? '?').trim()[0] || '?').toUpperCase();

/* ------------------------------------------------------------------ segnaposto disegnati */
// Quando ritratto o figura mancano: sagoma sfaccettata nel colore della tavolozza, con l'iniziale.
let contaSvg = 0;
const FONT_SVG = "Teko, Oswald, 'Arial Narrow', sans-serif";
const SAGOMA_FIGURA = 'M50 8 L60 12 L64 24 L60 36 L55 41 L55 46 L72 51 L81 58 L87 92 L91 126 L82 128 L76 96 L71 74 L68 104 L71 128 L75 170 L79 222 L86 230 L62 230 L61 222 L57 172 L50 136 L43 172 L39 222 L38 230 L14 230 L21 222 L25 170 L29 128 L32 104 L29 74 L24 96 L18 128 L9 126 L13 92 L19 58 L28 51 L45 46 L45 41 L40 36 L36 24 L40 12 Z';

function svgRitratto(colore, lettera) {
  const id = 'cf-g' + (++contaSvg);
  const chiaro = mescola(colore, '#ffffff', 0.28), scuro = mescola(colore, '#120e1a', 0.55), fondo = mescola(colore, '#120e1a', 0.8);
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${chiaro}"/><stop offset="1" stop-color="${scuro}"/></linearGradient></defs>
    <rect width="100" height="100" fill="${fondo}"/>
    <path d="M0 80 L100 24 L100 48 L0 100Z" fill="${colore}" opacity=".18"/>
    <text x="7" y="44" font-family="${FONT_SVG}" font-weight="700" font-size="46" fill="${chiaro}" opacity=".55">${esc(lettera)}</text>
    <g class="cf-sagoma">
      <path d="M50 12 L63 18 L68 34 L63 49 L57 56 L57 62 L80 70 L93 84 L97 100 L3 100 L7 84 L20 70 L43 62 L43 56 L37 49 L32 34 L37 18Z" fill="url(#${id})"/>
      <path d="M50 12 L37 18 L32 34 L37 49 L50 42Z" fill="#fff" opacity=".22"/>
      <path d="M57 62 L80 70 L93 84 L97 100 L64 100Z" fill="#000" opacity=".18"/>
    </g>
  </svg>`;
}
function svgFigura(colore, lettera) {
  const id = 'cf-g' + (++contaSvg);
  const chiaro = mescola(colore, '#ffffff', 0.32), scuro = mescola(colore, '#120e1a', 0.5);
  return `<svg viewBox="0 0 100 240" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="${chiaro}"/><stop offset=".55" stop-color="${colore}"/><stop offset="1" stop-color="${scuro}"/></linearGradient></defs>
    <path d="M12 238 L94 238 L88 231 L18 231Z" fill="#000" opacity=".35"/>
    <g class="cf-sagoma">
      <path d="${SAGOMA_FIGURA}" fill="url(#${id})" stroke="#120e1a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M50 8 L40 12 L36 24 L40 36 L48 30Z M28 51 L45 46 L50 60 L44 100 L32 104 L29 74Z" fill="#fff" opacity=".2"/>
    </g>
    <text x="50" y="99" text-anchor="middle" font-family="${FONT_SVG}" font-weight="700" font-size="34" fill="#120e1a" opacity=".72">${esc(lettera)}</text>
  </svg>`;
}
const SVG_VUOTA = `<svg viewBox="0 0 100 240" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="${SAGOMA_FIGURA}" fill="rgba(244,240,251,.06)" stroke="rgba(244,240,251,.55)" stroke-width="1.4" stroke-dasharray="5 4"/></svg>`;

// Un dataURL SVG scritto a mano può contenere «#» (per esempio fill="#f00"), che in un URL apre un frammento e lo tronca.
function urlImmagine(u) {
  const s = String(u);
  return /^data:image\/svg\+xml(?![^,]*;base64)/i.test(s) ? s.replace(/#/g, '%23') : s;
}
const urlCss = (u) => `url("${urlImmagine(u).replace(/["\\\n]/g, encodeURIComponent)}")`;

function creaRitratto(l, indiceColore = 0, coloreForzato = null) {
  const box = el('span', 'cf-ritratto');
  if (l && l.ritratto) {
    const img = el('img');
    img.alt = ''; img.decoding = 'async'; img.draggable = false; img.src = urlImmagine(l.ritratto);
    box.append(img);
  } else box.innerHTML = svgRitratto(coloreForzato || tinta(l, indiceColore), iniziale(l?.nome ?? l?.id));
  return box;
}
function creaFigura(l, indiceColore = 0, specchio = false) {
  const box = el('span', 'cf-figura__img' + (specchio ? ' cf-specchio' : ''));
  if (l && l.figura) {
    const img = el('img');
    img.alt = ''; img.decoding = 'async'; img.draggable = false; img.src = urlImmagine(l.figura);
    box.append(img);
  } else box.innerHTML = svgFigura(tinta(l, indiceColore), iniziale(l?.nome ?? l?.id));
  return box;
}

/* ------------------------------------------------------------------ memoria condivisa tra le schermate */
const memoria = { lottatori: new Map(), arene: [], nomeGioco: 'Cieli in frantumi', voceMenu: 0 };
function ricordaRoster(roster) { (roster || []).forEach((l) => { if (l && l.id != null) memoria.lottatori.set(l.id, l); }); }
const perId = (id) => memoria.lottatori.get(id);
const nomeAiuto = (l, id) => (l?.aiuti || []).find((a) => a.id === id)?.nome ?? '';

/* ------------------------------------------------------------------ comandi: tastiera e gamepad */
const TASTI_G1 = { KeyW: 'su', KeyS: 'giu', KeyA: 'sinistra', KeyD: 'destra', KeyJ: 'conferma', Space: 'conferma', KeyK: 'indietro' };
const TASTI_G2 = { ArrowUp: 'su', ArrowDown: 'giu', ArrowLeft: 'sinistra', ArrowRight: 'destra', Enter: 'conferma', NumpadEnter: 'conferma', Backspace: 'indietro' };
const NON_CONTANO = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Tab', 'ContextMenu', 'OS', 'Fn', 'Unidentified', 'Dead']);

const Comandi = {
  gestore: null,         // funzione({ azione, giocatore }) della schermata aperta
  diviso: false,         // tastiera divisa tra G1 e G2
  qualsiasi: false,      // ogni tasto vale (titolo, VS)
  apertoAlle: 0,
  raf: 0,
  prima: new Map(),      // stato dei gamepad al fotogramma prima (per i fronti)
  ripeti: new Map(),     // ripetizione delle direzioni tenute premute
  avviato: false,

  avvia() {
    if (this.avviato) return;
    this.avviato = true;
    addEventListener('keydown', (e) => this.tasto(e), true);
    // Spazio e Invio non devono «cliccare» un pulsante rimasto col fuoco.
    addEventListener('keyup', (e) => { if (this.gestore && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault(); }, true);
  },
  apri(gestore, { diviso = false, qualsiasi = false } = {}) {
    this.avvia();
    this.gestore = gestore;
    this.diviso = diviso;
    this.qualsiasi = qualsiasi;
    this.apertoAlle = performance.now();
    this.prima = this.leggiPad();   // un tasto già premuto non conta come nuova pressione
    this.ripeti.clear();
    if (!this.raf) this.raf = requestAnimationFrame(this.ciclo);
  },
  chiudi(gestore) {
    if (gestore && gestore !== this.gestore) return;
    this.gestore = null;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  },
  bloccato() { return !this.gestore || performance.now() - this.apertoAlle < BLOCCO_INGRESSO; },
  emetti(azione, giocatore) {
    if (this.bloccato()) return;
    this.gestore({ azione, giocatore });
  },
  tasto(e) {
    if (!this.gestore || e.timeStamp <= this.apertoAlle) return;   // il tasto che ha aperto questa schermata
    if (NON_CONTANO.has(e.key) || /^F\d+$/.test(e.key)) return;
    // I tasti usati da un menu non arrivano al gioco (per esempio l'Esc che chiude la pausa non la riapre).
    if (this.qualsiasi) {
      e.stopPropagation();
      if (e.code === 'Space' || e.code === 'Enter' || (e.code || '').startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.emetti('qualsiasi', null);
      return;
    }
    let azione = TASTI_G1[e.code], g = 1;
    if (!azione) { azione = TASTI_G2[e.code]; g = 2; }
    if (!azione && e.code === 'Escape') { azione = 'indietro'; g = null; }
    if (!azione) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat && !DIREZIONI.includes(azione)) return;
    this.emetti(azione, this.diviso ? g : null);
  },
  leggiPad() {
    const stati = new Map();
    let pads = [];
    try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((p) => p && p.connected) : []; }
    catch { pads = []; }        // in un iframe senza permesso «gamepad» la chiamata può lanciare un errore
    pads.forEach((p, ordine) => {
      const b = (i) => { const x = p.buttons[i]; return !!x && (x.pressed || x.value > 0.5); };
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      stati.set(p.index, {
        ordine, quanti: pads.length,
        su: b(12) || ay < -0.55, giu: b(13) || ay > 0.55, sinistra: b(14) || ax < -0.55, destra: b(15) || ax > 0.55,
        conferma: b(0), indietro: b(1), start: b(9),
        qualsiasi: p.buttons.some((x, i) => i !== 16 && x && x.pressed),
      });
    });
    return stati;
  },
};
Comandi.ciclo = () => {
  const C = Comandi;
  C.raf = requestAnimationFrame(C.ciclo);
  if (!C.gestore) return;
  const ora = performance.now();
  const stati = C.leggiPad();
  for (const [indice, s] of stati) {
    const p = C.prima.get(indice) || {};
    // con due gamepad e tastiera divisa: il primo collegato è G1, il secondo G2; con uno solo vale per chi ha il turno
    const g = C.diviso && s.quanti > 1 ? s.ordine + 1 : null;
    if (C.qualsiasi) { if (s.qualsiasi && !p.qualsiasi) C.emetti('qualsiasi', g); continue; }
    for (const az of ['conferma', 'indietro', 'start']) if (s[az] && !p[az]) C.emetti(az, g);
    for (const d of DIREZIONI) {
      const chiave = indice + d;
      if (s[d] && !p[d]) { C.emetti(d, g); C.ripeti.set(chiave, ora + 380); }
      else if (s[d] && ora >= (C.ripeti.get(chiave) ?? Infinity)) { C.emetti(d, g); C.ripeti.set(chiave, ora + 115); }
      else if (!s[d]) C.ripeti.delete(chiave);
    }
  }
  C.prima = stati;
};

/* ------------------------------------------------------------------ navigazione e selezione */
const disponibile = (n) => n && n.isConnected && !n.disabled && n.getClientRects().length > 0;
function centro(n) { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
// Navigazione «spaziale»: sceglie l'elemento più vicino nella direzione premuta, qualunque sia la forma della griglia.
function vicino(lista, da, dir, giro = false) {
  const c0 = centro(da);
  const assi = (c) => {
    const dx = c.x - c0.x, dy = c.y - c0.y;
    return dir === 'destra' ? [dx, dy] : dir === 'sinistra' ? [-dx, dy] : dir === 'giu' ? [dy, dx] : [-dy, dx];
  };
  let migliore = null, punti = Infinity;
  const candidati = lista.filter((n) => n !== da && disponibile(n)).map((n) => [n, assi(centro(n))]);
  for (const [n, [p, s]] of candidati) {
    if (p <= 4) continue;
    const v = p + Math.abs(s) * 2.5;
    if (v < punti) { punti = v; migliore = n; }
  }
  if (!migliore && giro) {           // ricomincia dal lato opposto
    let lontano = -Infinity;
    for (const [n, [p, s]] of candidati) {
      const v = -p - Math.abs(s) * 2.5;
      if (v > lontano) { lontano = v; migliore = n; }
    }
  }
  return migliore;
}
class Selettore {
  constructor(elementi = [], { giro = false, alCambio = null } = {}) {
    this.elementi = elementi;
    this.giro = giro;
    this.alCambio = alCambio;
    this.corrente = null;
  }
  imposta(n) {
    if (!n || n === this.corrente) return;
    this.corrente?.classList.remove('cf-sel');
    this.corrente = n;
    n.classList.add('cf-sel');
    this.alCambio?.(n);
  }
  muovi(dir) {
    if (!this.corrente || !disponibile(this.corrente)) { this.imposta(this.elementi.find(disponibile)); return; }
    const n = vicino(this.elementi, this.corrente, dir, this.giro);
    if (n) this.imposta(n);
  }
  spegni() { this.corrente?.classList.remove('cf-sel'); this.corrente = null; }
}

/* ------------------------------------------------------------------ mattoni dell'interfaccia */
// Pulsante con cornice animata e corpo inclinato. Non prende il fuoco: Spazio e Invio restano ai menu.
function premibile(classi, tag = 'button') {
  const b = el(tag, 'cf-premibile ' + classi);
  if (tag === 'button') { b.type = 'button'; b.tabIndex = -1; }
  b.append(el('span', 'cf-cornice'));
  const corpo = el('span', 'cf-corpo');
  b.append(corpo);
  b.addEventListener('mousedown', (e) => e.preventDefault());
  return { b, corpo };
}
function tasto(testo, classi = '') {
  const { b, corpo } = premibile('cf-tasto ' + classi);
  corpo.append(el('span', null, testo));
  return b;
}
function voce(titolo, sotto, valore) {
  const { b, corpo } = premibile('cf-voce');
  if (valore != null) b.dataset.valore = valore;
  corpo.append(el('span', 'cf-voce__titolo', titolo));
  if (sotto) corpo.append(el('span', 'cf-voce__sotto', sotto));
  return b;
}
function premi(n) {
  if (!n) return;
  n.classList.add('cf-premuto');
  setTimeout(() => n.classList.remove('cf-premuto'), 130);
}
function scuoti(n) {
  anima(n, [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 260 });
}
function alClic(n, fn) {
  n.addEventListener('click', (e) => {
    e.stopPropagation();
    if (Comandi.bloccato()) return;
    fn(e);
  });
}
function alPassaggio(n, fn) { n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') fn(e); }); }
function guida(voci, tastiera = true, chi = 0) {
  const g = el('div', 'cf-guida' + (tastiera ? ' cf-guida--tastiera' : '') + (chi ? ` cf-s${chi}` : ''));
  if (chi) g.append(el('b', 'cf-guida__chi', `G${chi}`));
  for (const [tasti, testo] of voci) {
    const s = el('span');
    for (const t of tasti) s.append(el('kbd', null, t));
    s.append(document.createTextNode(testo));
    g.append(s);
  }
  return g;
}
function fondo(forte = false) {
  const f = el('div', 'cf-fondo' + (forte ? ' cf-fondo--forte' : ''));
  const a = forte ? 1 : 0.5;
  f.innerHTML = `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <polygon points="0,0 74,0 54,38 0,62" fill="#2bb7ff" opacity="${0.2 * a}"/>
    <polygon points="0,62 54,38 38,90 0,90" fill="#2bb7ff" opacity="${0.07 * a}"/>
    <polygon points="160,90 88,90 108,50 160,26" fill="#ff4d5e" opacity="${0.2 * a}"/>
    <polygon points="160,0 160,26 108,50 122,0" fill="#ff4d5e" opacity="${0.07 * a}"/>
    <polygon points="69,40 79,33 76,47" fill="#ffd23f" opacity="${0.4 * a}"/>
    <polygon points="97,41 104,29 107,45" fill="#ffd23f" opacity="${0.3 * a}"/>
    <polyline class="cf-crepa" points="0,66 26,54 44,59 66,39 84,45 102,27 124,32 160,8"/>
  </svg>`;
  return f;
}

/* ------------------------------------------------------------------ strati e schermate */
let radice = null, stratoHud, stratoSchermi, stratoBanner, stratoModale, velo, veloTesto;

function init() {
  if (radice && radice.isConnected) return UI;
  if (!document.querySelector('link[data-cf-ui], link[href*="ui.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = CSS_URL; l.dataset.cfUi = '';
    document.head.append(l);
  }
  radice = document.getElementById('ui');
  if (!radice) { radice = el('div'); radice.id = 'ui'; document.body.append(radice); }
  stratoHud = el('div', 'cf-strato cf-strato-hud');
  stratoSchermi = el('div', 'cf-strato cf-strato-schermi');
  stratoBanner = el('div', 'cf-strato cf-strato-banner');
  stratoModale = el('div', 'cf-strato cf-strato-modale');
  velo = el('div', 'cf-velo');
  velo.setAttribute('role', 'status');
  velo.setAttribute('aria-live', 'polite');
  veloTesto = el('div', 'cf-velo__testo', 'Caricamento…');
  const schegge = el('div', 'cf-velo__schegge');
  schegge.append(el('span'), el('span'), el('span'));
  velo.append(veloTesto, schegge);
  radice.append(stratoHud, stratoSchermi, stratoBanner, stratoModale, velo);
  costruisciHud();
  Comandi.avvia();
  return UI;
}

// Nuova schermata a tutto schermo: entra con un taglio diagonale mentre la precedente sfuma.
function apriSchermo(classi) {
  init();
  for (const v of stratoSchermi.querySelectorAll('.cf-schermo:not(.cf-esce)')) congeda(v);
  const s = el('section', 'cf-schermo ' + classi);
  stratoSchermi.append(s);
  return s;
}
function congeda(s) {
  if (!s || s.classList.contains('cf-esce')) return;
  s.classList.add('cf-esce');
  setTimeout(() => s.remove(), motoRidotto() ? 0 : 210);
}

/* ------------------------------------------------------------------ titolo */
async function titolo({ nome } = {}) {
  if (nome) memoria.nomeGioco = nome;
  const testo = memoria.nomeGioco;
  const s = apriSchermo('cf-titolo');
  s.append(fondo(true));
  const logo = el('h1', 'cf-logo cf-sopra-fondo');
  logo.setAttribute('aria-label', testo);
  const sopra = el('span', 'cf-logo__pezzo cf-logo__sopra', testo);
  const sotto = el('span', 'cf-logo__pezzo cf-logo__sotto', testo);
  sopra.setAttribute('aria-hidden', 'true');
  sotto.setAttribute('aria-hidden', 'true');
  // la crepa segue esattamente il taglio dei due pezzi (stesse percentuali del clip-path nel CSS)
  const crepa = daMarkup('<svg class="cf-logo__crepa" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,55 22,59 47,47 71,53 100,44" pathLength="160"/></svg>');
  logo.append(sopra, sotto, crepa);
  const invito = el('p', 'cf-titolo__invito cf-sopra-fondo', toccoPrincipale() ? 'Tocca per iniziare' : 'Premi un tasto');
  s.append(logo, invito);
  await new Promise((fine) => {
    const gestore = () => { Comandi.chiudi(gestore); fine(); };
    Comandi.apri(gestore, { qualsiasi: true });
    alClic(s, gestore);
  });
  anima(invito, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', opacity: 1 }, { transform: 'scale(1)' }], { duration: 180 });
  await attesa(90);
  congeda(s);
}

/* ------------------------------------------------------------------ menu principale */
const VOCI_MENU = [
  ['cpu', 'Contro il computer', 'La tua squadra contro tre lottatori scelti dal computer'],
  ['due', 'Due giocatori', 'Sfida un amico sullo stesso dispositivo'],
  ['allenamento', 'Allenamento', 'Prova mosse e combo senza limiti di tempo'],
];
async function menu() {
  const s = apriSchermo('cf-menu');
  s.append(fondo());
  const testa = el('div', 'cf-menu__testa cf-sopra-fondo', memoria.nomeGioco);
  const lista = el('div', 'cf-menu__lista cf-sopra-fondo');
  lista.setAttribute('role', 'menu');
  const voci = VOCI_MENU.map(([valore, titolo, sotto]) => {
    const b = voce(titolo, sotto, valore);
    b.setAttribute('role', 'menuitem');
    lista.append(b);
    return b;
  });
  const piede = guida([[['↑', '↓'], 'Scegli'], [['Invio'], 'Conferma']]);
  piede.classList.add('cf-sopra-fondo');
  s.append(testa, lista, piede);
  const sel = new Selettore(voci, { giro: true });
  sel.imposta(voci[memoria.voceMenu] || voci[0]);
  const scelta = await new Promise((fine) => {
    const conferma = (b) => { premi(b); Comandi.chiudi(gestore); fine(b); };
    const gestore = ({ azione }) => {
      if (azione === 'su' || azione === 'sinistra') sel.muovi('su');
      else if (azione === 'giu' || azione === 'destra') sel.muovi('giu');
      else if (azione === 'conferma' || azione === 'start') conferma(sel.corrente);
    };
    voci.forEach((b) => {
      alPassaggio(b, () => sel.imposta(b));
      alClic(b, () => { sel.imposta(b); conferma(b); });
    });
    Comandi.apri(gestore);
  });
  memoria.voceMenu = voci.indexOf(scelta);
  await attesa(130);
  congeda(s);
  return scelta.dataset.valore;
}

/* ------------------------------------------------------------------ caricamento */
function caricamento(attivo, testo) {
  init();
  if (attivo) {
    veloTesto.textContent = testo || 'Caricamento…';
    velo.classList.add('cf-attivo');
  } else velo.classList.remove('cf-attivo');
}

/* ------------------------------------------------------------------ scelta delle squadre */
function costruisciDettaglio() {
  const radice = el('div', 'cf-dettaglio cf-nascosto');
  const pannello = el('div', 'cf-dettaglio__pannello');
  pannello.setAttribute('role', 'dialog');
  const testa = el('div', 'cf-dettaglio__testa');
  const nome = el('div', 'cf-dettaglio__nome');
  const titolo = el('div', 'cf-dettaglio__titolo');
  testa.append(nome, titolo);
  const passo = (num, testo, classeLista) => {
    const p = el('div', 'cf-passo');
    const t = el('div', 'cf-passo__titolo');
    t.append(el('span', 'cf-passo__num', num), el('span', null, testo));
    const lista = el('div', classeLista);
    p.append(t, lista);
    return { p, lista };
  };
  const aiuto = passo('1', 'Tipo di aiuto', 'cf-opzioni');
  const colore = passo('2', 'Colore', 'cf-campioni');
  const piede = el('div', 'cf-dettaglio__piede');
  const guidaBox = el('div');
  const indietro = tasto('Indietro');
  piede.append(guidaBox, indietro);
  pannello.append(testa, aiuto.p, colore.p, piede);
  radice.append(pannello);
  return { radice, pannello, nome, titolo, aiuto, colore, guidaBox, indietro };
}

async function sceltaSquadre({ roster = [], modo = 'cpu' } = {}) {
  ricordaRoster(roster);
  const due = modo === 'due';
  const s = apriSchermo('cf-squadre cf-s1');
  s.dataset.turno = '1';
  s.append(fondo());

  // --- testa: chi sceglie e che cosa
  const testa = el('header', 'cf-squadre__testa cf-sopra-fondo');
  const etichette = [1, 2].map((n) => {
    const e = el('div', `cf-etichetta cf-s${n}`);
    e.dataset.lato = n;
    const conto = el('span', 'cf-etichetta__conto');
    e.append(el('span', null, n === 1 ? 'Giocatore 1' : due ? 'Giocatore 2' : 'Computer'), conto);
    return { e, conto };
  });
  const istruzione = el('div', 'cf-squadre__istruzione');
  istruzione.setAttribute('aria-live', 'polite');
  testa.append(etichette[0].e, istruzione, etichette[1].e);

  // --- corpo: figure intere ai lati, griglia dei ritratti su tre file al centro
  const corpo = el('div', 'cf-squadre__corpo cf-sopra-fondo');
  const lati = [1, 2].map((n) => {
    const lato = el('div', `cf-lato cf-s${n}`);
    lato.dataset.lato = n;
    const figure = el('div', 'cf-figure');
    const slot = [0, 1, 2].map(() => { const f = el('div', 'cf-figura'); figure.append(f); return f; });
    const elenco = el('div', 'cf-elenco');
    const righe = [0, 1, 2].map(() => { const r = el('div', 'cf-elenco__riga'); elenco.append(r); return r; });
    lato.append(figure, elenco);
    return { lato, slot, righe };
  });
  const centroEl = el('div', 'cf-centro');
  const griglia = el('div', 'cf-griglia');
  const colonne = Math.max(1, Math.ceil(roster.length / 3));
  griglia.style.setProperty('--colonne', colonne);
  const tessere = roster.map((l, i) => {
    const { b, corpo: c } = premibile('cf-tessera');
    b.dataset.i = i;
    b.setAttribute('aria-label', l.nome);
    c.append(creaRitratto(l, 0), el('span', 'cf-tessera__nome', l.nome));
    return b;
  });
  for (let r = 0; r < 3; r++) {
    const gruppo = tessere.slice(r * colonne, (r + 1) * colonne);
    if (!gruppo.length) continue;
    const fila = el('div', 'cf-fila');
    fila.append(...gruppo);
    griglia.append(fila);
  }
  const info = el('div', 'cf-info');
  const infoNome = el('div', 'cf-info__nome'), infoTitolo = el('div', 'cf-info__titolo'), infoDescr = el('div', 'cf-info__descr');
  info.append(infoNome, infoTitolo, infoDescr);
  centroEl.append(griglia, info);
  corpo.append(lati[0].lato, centroEl, lati[1].lato);

  // --- piede: Indietro e Casuale (ci si arriva anche scendendo dalla griglia con le frecce)
  const piede = el('footer', 'cf-squadre__piede cf-sopra-fondo');
  const bottoni = el('div', 'cf-squadre__tasti');
  const tIndietro = tasto('Indietro'), tCasuale = tasto('Casuale');
  bottoni.append(tIndietro, tCasuale);
  const guidaG1 = due
    ? guida([[['W', 'A', 'S', 'D'], 'Muovi'], [['J'], 'Conferma'], [['K'], 'Indietro']], true, 1)
    : guida([[['↑', '↓', '←', '→'], 'Muovi'], [['Invio'], 'Conferma'], [['Esc'], 'Indietro']]);
  const guidaG2 = due ? guida([[['↑', '↓', '←', '→'], 'Muovi'], [['Invio'], 'Conferma'], [['Esc'], 'Indietro']], true, 2) : el('div');
  piede.append(guidaG1, bottoni, guidaG2);

  const dett = costruisciDettaglio();
  s.append(testa, corpo, piede, dett.radice);

  if (!roster.length) { congeda(s); return { p1: [], p2: [] }; }

  // --- stato
  const squadre = { 1: [], 2: [] };
  let turno = 1;
  let fase = 'griglia';        // griglia | aiuto | colore | caso | computer | fine
  let prov = null;             // scelta in corso: { l, aiuto, colore }
  let ant = null;              // figura di anteprima: { n, k, f, chiave }
  let risolvi;
  const promessa = new Promise((r) => { risolvi = r; });

  const altroDi = (n) => (n === 1 ? 2 : 1);
  const lottatoreDi = (n) => (n && n.dataset.i != null ? roster[+n.dataset.i] : null);
  const tesseraDi = (id) => tessere[roster.findIndex((l) => l.id === id)];
  const presoDa = (id, n) => squadre[n].some((x) => x.id === id);
  const bloccatoDa = (id, n) => roster.length >= 3 && presoDa(id, n);
  const coloreSuggerito = (l, n) => {        // se l'altra squadra ha lo stesso lottatore, propone l'altra tavolozza
    const altra = squadre[altroDi(n)].find((x) => x.id === l.id);
    return altra ? (altra.colore + 1) % Math.max(1, (l.colori || []).length) : 0;
  };
  const sceltaACaso = (n) => {
    const liberi = roster.filter((l) => !presoDa(l.id, n));
    const l = casoDi(liberi.length ? liberi : roster);
    const quanti = Math.max(1, (l.colori || []).length);
    const altra = squadre[altroDi(n)].find((x) => x.id === l.id);
    return {
      id: l.id,
      aiuto: casoDi(l.aiuti || [])?.id ?? null,
      colore: altra ? (altra.colore + 1) % quanti : Math.floor(Math.random() * quanti),
    };
  };

  const mostraInfo = (l) => {
    infoNome.textContent = l ? l.nome : '';
    infoTitolo.textContent = l?.titolo || '';
    infoDescr.textContent = l?.descrizione || '';
  };
  const svuota = (f, k) => {
    f.className = 'cf-figura cf-figura--vuota';
    const img = el('span', 'cf-figura__img');
    img.innerHTML = SVG_VUOTA;
    f.replaceChildren(img, el('span', 'cf-figura__num', k + 1));
  };
  const scriviRiga = (r, k, l, sc) => {
    r.replaceChildren(el('span', 'cf-elenco__num', k + 1), el('span', 'cf-elenco__nome', l ? l.nome : 'Da scegliere'));
    r.classList.toggle('cf-elenco__riga--vuota', !l);
    const a = l ? nomeAiuto(l, sc.aiuto) : '';
    if (a) r.append(el('span', 'cf-elenco__aiuto', a));
  };
  const disegnaLato = (n, nuova = -1) => {
    const { slot, righe } = lati[n - 1];
    if (ant && ant.n === n) ant = null;
    for (let k = 0; k < 3; k++) {
      const sc = squadre[n][k];
      const l = sc ? perId(sc.id) : null;
      if (l) {
        slot[k].className = 'cf-figura' + (k === nuova ? ' cf-figura--nuova' : '');
        slot[k].replaceChildren(creaFigura(l, sc.colore, n === 2));
      } else svuota(slot[k], k);
      scriviRiga(righe[k], k, l, sc);
    }
  };
  // La figura del lottatore sotto il cursore compare, velata, nel prossimo posto libero della squadra.
  const aggiornaAnteprima = () => {
    const n = turno, k = squadre[n].length;
    let l = null, colore = 0;
    if (k < 3 && fase !== 'fine') {
      if (prov) { l = prov.l; colore = prov.colore; }
      else {
        l = lottatoreDi(sel.corrente);
        if (l && bloccatoDa(l.id, n)) l = null;
        if (l) colore = coloreSuggerito(l, n);
      }
    }
    const chiave = l ? `${n}:${k}:${l.id}:${colore}` : '';
    if ((ant?.chiave ?? '') === chiave) return;
    if (ant) svuota(ant.f, ant.k);
    ant = null;
    if (!l) return;
    const f = lati[n - 1].slot[k];
    f.className = 'cf-figura cf-figura--anteprima';
    f.replaceChildren(creaFigura(l, colore, n === 2));
    ant = { n, k, f, chiave };
  };
  const aggiornaTesta = () => {
    for (const n of [1, 2]) {
      etichette[n - 1].conto.textContent = `${squadre[n].length} di 3`;
      etichette[n - 1].e.classList.toggle('cf-etichetta--attiva', n === turno);
    }
    const k = squadre[turno].length;
    istruzione.textContent = {
      aiuto: 'Scegli il tipo di aiuto',
      colore: 'Scegli il colore',
      caso: 'Scelta a caso',
      computer: 'Il computer sceglie',
      fine: 'Squadre pronte',
    }[fase] || `Scegli il ${ORDINALI[Math.min(k, 2)]} lottatore`;
    tIndietro.disabled = fase !== 'griglia' || !(squadre[turno].length || (due && turno === 2));
    tCasuale.disabled = fase !== 'griglia';
    if (sel.corrente?.disabled) sel.imposta(tessere[0]);
  };
  const aggiornaTessere = () => {
    const altra = altroDi(turno);
    tessere.forEach((t, i) => {
      const id = roster[i].id, c = t.querySelector('.cf-corpo');
      const k = squadre[turno].findIndex((x) => x.id === id);
      t.classList.toggle('cf-tessera--presa', k >= 0);
      let segno = c.querySelector('.cf-tessera__segno');
      if (k >= 0) { if (!segno) c.append(segno = el('span', 'cf-tessera__segno')); segno.textContent = k + 1; }
      else segno?.remove();
      let marca = c.querySelector('.cf-tessera__altra');
      if (presoDa(id, altra)) {
        if (!marca) c.append(marca = el('span', 'cf-tessera__altra'));
        marca.style.setProperty('--altro', `var(--s${altra})`);
      } else marca?.remove();
    });
  };
  const impostaTurno = (n) => {
    turno = n;
    s.dataset.turno = n;
    s.classList.toggle('cf-s1', n === 1);
    s.classList.toggle('cf-s2', n === 2);
    aggiornaTessere();
    aggiornaTesta();
    aggiornaAnteprima();
  };

  const sel = new Selettore([...tessere, tIndietro, tCasuale], {
    alCambio: (n) => { const l = lottatoreDi(n); if (l) mostraInfo(l); aggiornaAnteprima(); },
  });
  const selDett = new Selettore([], {
    alCambio: (n) => {          // scorrendo i colori, l'anteprima si ricolora subito
      if (fase === 'colore' && n.cfColore != null && prov) { prov.colore = n.cfColore; segnaScelte(); aggiornaAnteprima(); }
    },
  });

  // --- pannello dei dettagli: tipo di aiuto (3) e colore (2)
  const opzioniAiuto = () => [...dett.aiuto.lista.children];
  const campioni = () => [...dett.colore.lista.children];
  const segnaScelte = () => {
    opzioniAiuto().forEach((b) => b.classList.toggle('cf-scelta', prov?.aiuto != null && b.cfAiuto === prov.aiuto));
    campioni().forEach((b) => b.classList.toggle('cf-scelta', b.cfColore === prov?.colore));
  };
  const passoAiuto = () => {
    const opz = opzioniAiuto();
    if (!opz.length) { prov.aiuto = null; passoColore(); return; }
    fase = 'aiuto';
    dett.aiuto.p.classList.add('cf-passo--attivo');
    dett.colore.p.classList.remove('cf-passo--attivo');
    selDett.spegni();
    selDett.elementi = opz;
    selDett.imposta(opz.find((b) => b.cfAiuto === prov.aiuto) || opz[0]);
    segnaScelte(); aggiornaTesta(); aggiornaAnteprima();
  };
  const passoColore = () => {
    const cc = campioni();
    if (cc.length <= 1) { prov.colore = 0; confermaScelta(); return; }
    fase = 'colore';
    dett.colore.p.classList.add('cf-passo--attivo');
    dett.aiuto.p.classList.remove('cf-passo--attivo');
    selDett.spegni();
    selDett.elementi = cc;
    selDett.imposta(cc.find((b) => b.cfColore === prov.colore) || cc[0]);
    segnaScelte(); aggiornaTesta(); aggiornaAnteprima();
  };
  const scegliAiuto = (b) => { prov.aiuto = b.cfAiuto; premi(b); segnaScelte(); passoColore(); };
  const scegliColore = (b) => {
    prov.colore = b.cfColore;
    premi(b);
    segnaScelte();
    if (prov.aiuto == null && opzioniAiuto().length) { passoAiuto(); return; }   // manca ancora l'aiuto
    confermaScelta();
  };
  const apriDettaglio = (l) => {
    prov = { l, aiuto: null, colore: coloreSuggerito(l, turno) };
    dett.nome.textContent = l.nome;
    dett.titolo.textContent = l.titolo || '';
    dett.aiuto.lista.replaceChildren(...(l.aiuti || []).map((a) => {
      const { b, corpo: c } = premibile('cf-opzione');
      b.cfAiuto = a.id;
      c.append(el('span', 'cf-opzione__nome', a.nome), el('span', 'cf-opzione__descr', a.descrizione || ''));
      alPassaggio(b, () => { if (fase === 'aiuto') selDett.imposta(b); });
      alClic(b, () => { if (fase === 'aiuto' || fase === 'colore') scegliAiuto(b); });
      return b;
    }));
    const tavolozze = l.colori?.length ? l.colori : [{ nome: 'Base', hex: tinta(l, 0) }];
    dett.colore.lista.replaceChildren(...tavolozze.map((col, i) => {
      const { b, corpo: c } = premibile('cf-campione');
      b.cfColore = i;
      const camp = el('span', 'cf-campione__colore');
      camp.style.setProperty('--colore', cssColore(col.hex ?? col) || '#888');
      c.append(camp, el('span', 'cf-campione__nome', col.nome || `Colore ${i + 1}`));
      alPassaggio(b, () => { if (fase === 'colore') selDett.imposta(b); });
      alClic(b, () => { if (fase === 'aiuto' || fase === 'colore') scegliColore(b); });
      return b;
    }));
    dett.guidaBox.replaceChildren(due && turno === 1
      ? guida([[['J'], 'Conferma'], [['K'], 'Indietro']])
      : guida([[['Invio'], 'Conferma'], [['Esc'], 'Indietro']]));
    dett.radice.classList.remove('cf-nascosto');
    dett.pannello.style.animation = 'none';
    void dett.pannello.offsetWidth;            // riparte l'animazione d'entrata
    dett.pannello.style.animation = '';
    passoAiuto();
  };
  const chiudiDettaglio = () => {
    dett.radice.classList.add('cf-nascosto');
    selDett.spegni();
    prov = null;
    fase = 'griglia';
  };
  const confermaScelta = async () => {
    const n = turno, k = squadre[n].length;
    squadre[n].push({ id: prov.l.id, aiuto: prov.aiuto, colore: prov.colore });
    chiudiDettaglio();
    disegnaLato(n, k);
    aggiornaTessere(); aggiornaTesta(); aggiornaAnteprima();
    if (squadre[n].length >= 3) await avanza();
  };

  // --- passaggi di turno, computer, casuale
  const sceltaComputer = async () => {
    fase = 'computer';
    impostaTurno(2);
    for (let k = squadre[2].length; k < 3; k++) {
      const scelta = sceltaACaso(2);
      if (!motoRidotto()) for (let h = 0; h < 5; h++) { sel.imposta(casoDi(tessere)); await attesa(70); }
      const t = tesseraDi(scelta.id);
      sel.imposta(t);
      await attesa(170);
      premi(t);
      squadre[2].push(scelta);
      disegnaLato(2, k);
      aggiornaTessere(); aggiornaTesta(); aggiornaAnteprima();
      await attesa(320);
    }
  };
  const avanza = async () => {
    if (turno === 1 && due) { fase = 'griglia'; impostaTurno(2); return; }
    if (turno === 1) await sceltaComputer();
    fase = 'fine';
    sel.spegni();
    aggiornaTesta();
    aggiornaAnteprima();
    await attesa(motoRidotto() ? 300 : 800);
    Comandi.chiudi(gestore);
    congeda(s);
    risolvi({ p1: squadre[1].map((x) => ({ ...x })), p2: squadre[2].map((x) => ({ ...x })) });
  };
  const casuale = async () => {
    if (fase !== 'griglia') return;
    premi(tCasuale);
    fase = 'caso';
    aggiornaTesta();
    const n = turno;
    for (let k = squadre[n].length; k < 3; k++) {
      const scelta = sceltaACaso(n);
      sel.imposta(tesseraDi(scelta.id));
      await attesa(110);
      squadre[n].push(scelta);
      disegnaLato(n, k);
      aggiornaTessere(); aggiornaTesta();
      await attesa(170);
    }
    fase = 'griglia';
    await avanza();
  };
  const indietro = () => {
    if (fase === 'colore') {
      if (opzioniAiuto().length) passoAiuto();
      else { chiudiDettaglio(); aggiornaTesta(); aggiornaAnteprima(); }
      return;
    }
    if (fase === 'aiuto') { chiudiDettaglio(); aggiornaTesta(); aggiornaAnteprima(); return; }
    if (fase !== 'griglia') return;
    if (!squadre[turno].length && due && turno === 2) impostaTurno(1);
    if (!squadre[turno].length) return;
    const tolta = squadre[turno].pop();
    disegnaLato(turno);
    aggiornaTessere();
    aggiornaTesta();
    sel.imposta(tesseraDi(tolta.id));
    aggiornaAnteprima();
  };
  const attiva = (n) => {
    if (!n) return;
    if (n === tIndietro) { premi(n); indietro(); return; }
    if (n === tCasuale) { casuale(); return; }
    const l = lottatoreDi(n);
    if (!l) return;
    if (bloccatoDa(l.id, turno)) { scuoti(n); return; }
    premi(n);
    apriDettaglio(l);
  };

  // --- comandi
  const gestore = ({ azione, giocatore }) => {
    if (fase !== 'griglia' && fase !== 'aiuto' && fase !== 'colore') return;
    if (giocatore && giocatore !== turno) return;          // in «Due giocatori» ognuno usa i suoi tasti
    if (azione === 'start') azione = 'conferma';
    if (azione === 'indietro') { indietro(); return; }
    if (fase === 'griglia') {
      if (DIREZIONI.includes(azione)) sel.muovi(azione);
      else if (azione === 'conferma') attiva(sel.corrente);
      return;
    }
    if (DIREZIONI.includes(azione)) selDett.muovi(azione);
    else if (azione === 'conferma' && selDett.corrente) (fase === 'aiuto' ? scegliAiuto : scegliColore)(selDett.corrente);
  };
  tessere.forEach((t) => {
    alPassaggio(t, () => { if (fase === 'griglia') sel.imposta(t); });
    alClic(t, () => { if (fase === 'griglia') { sel.imposta(t); attiva(t); } });
  });
  for (const b of [tIndietro, tCasuale]) {
    alPassaggio(b, () => { if (fase === 'griglia') sel.imposta(b); });
    alClic(b, () => { if (fase === 'griglia') attiva(b); });
  }
  alClic(dett.indietro, () => { premi(dett.indietro); indietro(); });

  disegnaLato(1);
  disegnaLato(2);
  sel.imposta(tessere[0]);
  impostaTurno(1);
  Comandi.apri(gestore, { diviso: due });
  return promessa;
}

/* ------------------------------------------------------------------ scelta dell'arena */
function sfondoTema(colore) {
  const c = cssColore(colore) || '#3d7fd9';
  // cielo nel colore del tema e una fascia di terreno più scura: si legge come un luogo anche senza miniatura
  return `linear-gradient(172deg, transparent 0 63%, ${mescola(c, '#120e1a', 0.62)} 63.5% 100%),
    linear-gradient(160deg, ${mescola(c, '#ffffff', 0.35)} 0%, ${c} 48%, ${mescola(c, '#120e1a', 0.4)} 100%)`;
}
const FRECCIA = (verso) => daMarkup(`<svg viewBox="0 0 14 18" aria-hidden="true"><polyline points="${verso < 0 ? '10,2 3,9 10,16' : '4,2 11,9 4,16'}"/></svg>`);

async function sceltaArena({ arene = [], musiche = [] } = {}) {
  memoria.arene = arene;
  const s = apriSchermo('cf-arena');
  s.append(fondo());
  const titolo = el('h2', 'cf-arena__titolo cf-sopra-fondo', "Scegli l'arena");

  // miniature su due file (tre se sono più di 10), più «A caso»; la misura delle tessere la decide il CSS
  // sullo spazio che resta (--col e --righe), così stanno tutte dentro lo schermo
  const griglia = el('div', 'cf-arene cf-sopra-fondo');
  const voci = [...arene.map((a) => ({ a })), { caso: true }];
  const tessere = voci.map((v) => {
    const { b, corpo } = premibile('cf-miniatura' + (v.caso ? ' cf-miniatura--caso' : ''));
    b.cfVoce = v;
    const img = el('span', 'cf-miniatura__img');
    if (v.caso) {
      const colori = arene.length ? arene.map((a) => cssColore(a.coloreTema) || '#3d7fd9') : ['#2bb7ff', '#ff4d5e'];
      const passo = 100 / colori.length;
      img.style.background = `linear-gradient(115deg, ${colori.map((c, i) => `${mescola(c, '#120e1a', 0.25)} ${i * passo}% ${(i + 1) * passo}%`).join(', ')})`;
      img.append(el('span', 'cf-miniatura__punto', '?'));
    } else if (v.a.miniatura) img.style.backgroundImage = urlCss(v.a.miniatura);
    else img.style.background = sfondoTema(v.a.coloreTema);
    b.setAttribute('aria-label', v.caso ? 'Arena a caso' : (v.a.nome || String(v.a.id)));
    corpo.append(img, el('span', 'cf-miniatura__nome', v.caso ? 'A caso' : (v.a.nome || String(v.a.id))), el('span', 'cf-miniatura__spunta', 'Scelta'));
    return b;
  });
  const righe = tessere.length > 10 ? 3 : 2;
  const perFila = Math.ceil(tessere.length / righe);
  griglia.style.setProperty('--col', perFila);
  griglia.style.setProperty('--righe', righe);
  for (let i = 0; i < tessere.length; i += perFila) {
    const fila = el('div', 'cf-fila');
    fila.append(...tessere.slice(i, i + perFila));
    griglia.append(fila);
  }
  const nomeArena = el('div', 'cf-arena__nome cf-sopra-fondo');

  // musica (frecce per cambiarla) e via al combattimento
  const riga = el('div', 'cf-arena__riga cf-sopra-fondo');
  const musica = el('div', 'cf-musica');
  const mCorpo = el('span', 'cf-corpo');
  musica.append(el('span', 'cf-cornice'), mCorpo);
  const frSx = el('button', 'cf-musica__freccia'), frDx = el('button', 'cf-musica__freccia');
  for (const [f, verso, nome] of [[frSx, -1, 'Musica precedente'], [frDx, 1, 'Musica successiva']]) {
    f.type = 'button'; f.tabIndex = -1; f.setAttribute('aria-label', nome); f.append(FRECCIA(verso));
    f.addEventListener('mousedown', (e) => e.preventDefault());
  }
  const mTesto = el('span', 'cf-musica__testo');
  const mNome = el('span', 'cf-musica__nome');
  mTesto.append(el('span', 'cf-musica__etichetta', 'Musica'), mNome);
  mCorpo.append(frSx, mTesto, frDx);
  const via = tasto('Combatti', 'cf-tasto--primario');
  riga.append(musica, via);
  const aiutoTasti = guida([[['↑', '↓', '←', '→'], 'Scegli'], [['Invio'], 'Conferma'], [['Esc'], 'Indietro']]);
  aiutoTasti.classList.add('cf-sopra-fondo');
  s.append(titolo, griglia, nomeArena, riga, aiutoTasti);

  let mi = 0, scelta = null, occupato = false;
  const mostraMusica = () => { mNome.textContent = musiche[mi]?.nome ?? 'Nessuna'; };
  const cambiaMusica = (d) => {
    if (!musiche.length) return;
    mi = (mi + d + musiche.length) % musiche.length;
    mostraMusica();
    anima(mNome, [{ transform: `translateX(${d * 14}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
  };
  const nomeDi = (t) => (t.cfVoce.caso ? 'Arena a caso' : (t.cfVoce.a.nome || String(t.cfVoce.a.id)));
  const sel = new Selettore([...tessere, musica], {
    alCambio: (n) => { if (n !== musica) nomeArena.textContent = nomeDi(n); },
  });
  const segna = (t) => {
    scelta = t;
    tessere.forEach((x) => x.classList.toggle('cf-scelta', x === t));
    nomeArena.textContent = nomeDi(t);
  };
  mostraMusica();
  sel.imposta(tessere[0]);

  const risultato = await new Promise((fine) => {
    const parti = async () => {
      if (occupato) return;
      occupato = true;
      let t = scelta || (sel.corrente !== musica ? sel.corrente : null) || tessere[0];
      if (t.cfVoce.caso && arene.length) {        // «A caso»: un giro veloce sulle miniature e si ferma su una
        const vere = tessere.filter((x) => !x.cfVoce.caso);
        for (let h = 0; h < (motoRidotto() ? 1 : 9); h++) { t = casoDi(vere); sel.imposta(t); await attesa(55 + h * 14); }
        segna(t);
        await attesa(300);
      }
      premi(via);
      await attesa(140);
      Comandi.chiudi(gestore);
      fine({ arena: t.cfVoce.a ? t.cfVoce.a.id : null, musica: musiche[mi]?.id ?? null });
    };
    const gestore = ({ azione }) => {
      if (occupato) return;
      if (azione === 'start') azione = 'conferma';
      const suMusica = sel.corrente === musica;
      if (suMusica && (azione === 'sinistra' || azione === 'destra')) cambiaMusica(azione === 'sinistra' ? -1 : 1);
      else if (DIREZIONI.includes(azione)) sel.muovi(azione);
      else if (azione === 'conferma') {
        if (suMusica) parti();
        else { premi(sel.corrente); segna(sel.corrente); sel.imposta(musica); }
      } else if (azione === 'indietro' && suMusica && scelta) sel.imposta(scelta);
    };
    tessere.forEach((t) => {
      alPassaggio(t, () => { if (!occupato) sel.imposta(t); });
      alClic(t, () => { if (occupato) return; sel.imposta(t); premi(t); segna(t); });
    });
    alPassaggio(musica, () => { if (!occupato) sel.imposta(musica); });
    alClic(frSx, () => { if (!occupato) { sel.imposta(musica); cambiaMusica(-1); } });
    alClic(frDx, () => { if (!occupato) { sel.imposta(musica); cambiaMusica(1); } });
    alClic(via, parti);
    Comandi.apri(gestore);
  });
  congeda(s);
  return risultato;
}

/* ------------------------------------------------------------------ VS */
function nomeDiArena(arena) {
  if (arena == null) return '';
  if (typeof arena === 'object') return arena.nome || String(arena.id ?? '');
  const a = memoria.arene.find((x) => x.id === arena);
  return a ? (a.nome || String(a.id)) : String(arena);
}
async function vs({ p1 = [], p2 = [], roster, arena, durata = 6000 } = {}) {
  if (roster) ricordaRoster(roster);
  const s = apriSchermo('cf-vs');
  s.style.setProperty('--durata', durata + 'ms');
  [p1, p2].forEach((squadra, i) => {
    const n = i + 1;
    const meta = el('div', `cf-vs__meta cf-s${n}`);
    meta.dataset.lato = n;
    const fila = el('div', 'cf-vs__squadra');
    for (const sc of squadra) {
      const l = perId(sc.id) || { id: sc.id, nome: String(sc.id) };
      const box = el('div', 'cf-vs__lottatore');
      const fig = el('div', 'cf-vs__figura');
      fig.append(creaFigura(l, sc.colore ?? 0, n === 2));
      const targa = el('div', 'cf-vs__targa');
      const aiuto = el('div', 'cf-vs__aiuto');
      aiuto.append('Aiuto: ', el('b', null, nomeAiuto(l, sc.aiuto) || 'nessuno'));
      targa.append(el('div', 'cf-vs__nome', l.nome), aiuto);
      box.append(fig, targa);
      fila.append(box);
    }
    meta.append(fila);
    s.append(meta);
  });
  s.append(daMarkup('<svg class="cf-vs__crepa" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="57,0 54,17 56.5,29 51,46 53.5,59 47,77 48.5,86 43,100"/></svg>'));
  s.append(el('div', 'cf-vs__segno', 'VS'));
  const nomeA = nomeDiArena(arena);
  if (nomeA) s.append(el('div', 'cf-vs__arena', nomeA));
  s.append(el('div', 'cf-vs__salta', toccoPrincipale() ? 'Tocca per saltare' : 'Premi un tasto per saltare'));
  s.append(el('div', 'cf-vs__tempo'));
  await new Promise((fine) => {
    const inizio = performance.now();
    let timer = 0;
    const chiudi = () => { clearTimeout(timer); Comandi.chiudi(gestore); fine(); };
    const gestore = () => { if (performance.now() - inizio > 450) chiudi(); };   // non si salta per sbaglio appena entrati
    timer = setTimeout(chiudi, durata);
    Comandi.apri(gestore, { qualsiasi: true });
    alClic(s, gestore);
  });
  congeda(s);
}

/* ------------------------------------------------------------------ HUD */
// Ogni pezzo ricorda l'ultimo valore disegnato e tocca il DOM solo quando cambia:
// hud.aggiorna() si può chiamare a ogni fotogramma.
class Vita {
  constructor(classe) {
    this.radice = el('div', 'cf-vita ' + classe);
    this.rec = el('span', 'cf-vita__rec');     // vita persa ma recuperabile in panchina (più chiara, dietro)
    this.scia = el('span', 'cf-vita__scia');   // danno appena subito: resta un attimo e poi si accorcia
    this.piena = el('span', 'cf-vita__piena');
    this.radice.append(this.rec, this.scia, this.piena);
    this.qv = -1; this.qr = -1; this.critica = false; this.salto = false;
  }
  imposta(vita = 0, max = 1, rec = 0) {
    const m = max > 0 ? max : 1;
    const qv = Math.round(limita(vita / m) * 1000);
    const qr = Math.round(limita((vita + (rec || 0)) / m) * 1000);
    if (qv !== this.qv) {
      if (this.salto) {                         // nuovo lottatore nel riquadro: la scia non deve partire dal vecchio
        this.salto = false;
        this.scia.style.transition = 'none';
        requestAnimationFrame(() => requestAnimationFrame(() => { this.scia.style.transition = ''; }));
      }
      const t = `scaleX(${qv / 1000})`;
      this.piena.style.transform = t;
      this.scia.style.transform = t;
      this.qv = qv;
      const critica = qv > 0 && qv <= 250;
      if (critica !== this.critica) { this.critica = critica; this.radice.classList.toggle('cf-vita--critica', critica); }
    }
    if (qr !== this.qr) { this.rec.style.transform = `scaleX(${qr / 1000})`; this.qr = qr; }
  }
  nuova() { this.qv = -1; this.qr = -1; this.salto = true; }
}

function membroHud(m) {
  const l = perId(m?.id) || {};
  let colore = m?.colore;
  colore = (colore === 0 || colore === 1) && l.colori ? tinta(l, colore) : (cssColore(colore) || tinta(l, 0));
  return { id: m?.id, nome: m?.nome || l.nome || String(m?.id ?? ''), ritratto: m?.ritratto ?? l.ritratto ?? null, colore };
}
const ritrattoHud = (m) => creaRitratto({ nome: m.nome, ritratto: m.ritratto }, 0, m.colore);

class Compagno {
  constructor() {
    this.radice = el('div', 'cf-compagno');
    this.ritratto = el('div', 'cf-compagno__ritratto');
    this.ko = el('span', 'cf-compagno__ko', 'K.O.');
    const barre = el('div', 'cf-compagno__barre');
    this.vita = new Vita('cf-vita--piccola');
    const riga = el('div', 'cf-compagno__aiuto');
    const carica = el('div', 'cf-aiuto');
    this.carica = el('span');
    carica.append(this.carica);
    riga.append(carica, el('span', 'cf-aiuto__testo', 'Aiuto'));
    barre.append(this.vita.radice, riga);
    this.radice.append(this.ritratto, barre);
    this.id = undefined; this.qa = -1; this.pronto = false; this.isKo = false;
  }
  lega(m) {
    this.id = m.id;
    this.ritratto.replaceChildren(ritrattoHud(m), this.ko);
    this.vita.nuova();
    this.qa = -1;
  }
  aggiorna(c) {
    this.vita.imposta(c.vita, c.vitaMax, c.recuperabile);
    const ko = !!c.ko || c.vita <= 0;
    if (ko !== this.isKo) { this.isKo = ko; this.radice.classList.toggle('cf-compagno--ko', ko); }
    const a = limita(c.aiutoPronto ?? 0);
    const qa = Math.round(a * 200);
    if (qa !== this.qa) { this.qa = qa; this.carica.style.transform = `scaleX(${qa / 200})`; }
    const pronto = a >= 1 && !ko;
    if (pronto !== this.pronto) {
      this.pronto = pronto;
      this.radice.classList.toggle('cf-compagno--pronto', pronto);
      if (pronto) anima(this.ritratto, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', filter: 'brightness(1.5)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
    }
  }
}

class LatoHud {
  constructor(n) {
    this.n = n;
    const s = `cf-s${n}`;
    this.testa = el('div', `cf-hud__lato ${s}`);
    this.testa.dataset.lato = n;
    const riga = el('div', 'cf-hud__riga');
    this.ritratto = el('div', 'cf-hud__ritratto');
    const barre = el('div', 'cf-hud__barre');
    this.vita = new Vita('cf-vita--grande');
    this.nome = el('div', 'cf-hud__nome');
    barre.append(this.vita.radice, this.nome);
    riga.append(this.ritratto, barre);
    const comp = el('div', 'cf-hud__compagni');
    this.compagni = [new Compagno(), new Compagno()];
    comp.append(this.compagni[0].radice, this.compagni[1].radice);
    this.testa.append(riga, comp);

    this.combo = el('div', `cf-combo ${s}`);
    this.combo.dataset.lato = n;
    const cc = el('div', 'cf-combo__corpo');
    const cr = el('div', 'cf-combo__riga');
    this.comboNum = el('span', 'cf-combo__numero', '0');
    this.comboEt = el('span', 'cf-combo__etichetta', 'colpi');
    cr.append(this.comboNum, this.comboEt);
    this.comboDanno = el('div', 'cf-combo__danno');
    cc.append(cr, this.comboDanno);
    this.lodeEl = el('div', 'cf-combo__lode');
    this.combo.append(cc, this.lodeEl);

    this.super = el('div', `cf-super cf-super--zero ${s}`);
    this.super.dataset.lato = n;
    this.livello = el('span', 'cf-super__livello', '0');
    const sb = el('span', 'cf-super__barra');
    this.superRiempi = el('span', 'cf-super__riempi');
    this.superRiempi.style.transform = 'scaleX(0)';
    sb.append(this.superRiempi);
    this.super.append(this.livello, sb);

    this.membri = new Map();
    this.idAttivo = undefined;
    this.u = { livello: 0, qp: 0, colpi: 0, danno: -1, comboVisibile: false };
    this.timerLode = 0;
  }
  membro(id) { return this.membri.get(id) || membroHud({ id, nome: String(id) }); }
  squadra(lista = []) {
    this.membri.clear();
    for (const m of lista) this.membri.set(m.id, membroHud(m));
    this.idAttivo = undefined;
    if (lista[0]) this.impostaAttivo(lista[0].id, false);
    this.compagni.forEach((c, k) => { const m = lista[k + 1]; if (m) c.lega(this.membro(m.id)); });
    this.aggiornaSuper(0);
    this.aggiornaCombo(null);
  }
  impostaAttivo(id, animato) {
    if (id == null || id === this.idAttivo) return;
    const vecchio = this.idAttivo;
    const m = this.membro(id);
    this.idAttivo = id;
    this.ritratto.replaceChildren(ritrattoHud(m));
    this.nome.textContent = m.nome;
    this.vita.nuova();
    if (!animato) return;
    // chi esce va nel posto in panchina di chi entra (aggiorna() poi conferma l'ordine vero)
    const posto = this.compagni.find((c) => c.id === id);
    const dx = this.n === 1 ? -1 : 1;
    if (posto && vecchio !== undefined) {
      posto.lega(this.membro(vecchio));
      anima(posto.radice, [{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.25,1)' });
    }
    anima(this.ritratto, [{ transform: 'translateY(70%) scale(.45)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.25,1.15)' });
    anima(this.nome, [{ transform: `translateX(${dx * 24}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'ease-out' });
    anima(this.vita.radice, [{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 260 });
  }
  aggiorna(l) {
    if (!l) return;
    const a = l.attivo;
    if (a) {
      if (a.id !== this.idAttivo) this.impostaAttivo(a.id, false);
      this.vita.imposta(a.vita, a.vitaMax, a.recuperabile);
    }
    const cs = l.compagni || [];
    for (let k = 0; k < 2; k++) {
      const c = cs[k];
      if (!c) continue;
      if (c.id !== this.compagni[k].id) this.compagni[k].lega(this.membro(c.id));
      this.compagni[k].aggiorna(c);
    }
    this.aggiornaSuper(l.barra || 0);
    this.aggiornaCombo(l.combo);
  }
  aggiornaSuper(barra) {
    const b = limita(barra, 0, 7000);
    const liv = Math.min(7, Math.floor(b / 1000));
    const parziale = liv >= 7 ? 1 : (b - liv * 1000) / 1000;
    if (liv !== this.u.livello) {
      const sale = liv > this.u.livello;
      this.u.livello = liv;
      this.livello.textContent = liv;
      this.super.classList.toggle('cf-super--zero', liv === 0);
      this.super.classList.toggle('cf-super--max', liv >= 7);
      if (sale) anima(this.livello, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', filter: 'brightness(1.5)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
    }
    const qp = Math.round(parziale * 400);
    if (qp !== this.u.qp) { this.u.qp = qp; this.superRiempi.style.transform = `scaleX(${qp / 400})`; }
  }
  aggiornaCombo(c) {
    const visibile = !!(c && c.visibile && c.colpi > 0);
    if (visibile !== this.u.comboVisibile) {
      this.u.comboVisibile = visibile;
      this.combo.classList.toggle('cf-visibile', visibile);
      if (!visibile) this.u.colpi = 0;           // la prossima combo rimbalza dal primo colpo
    }
    if (!visibile) return;                       // mentre sfuma restano i numeri dell'ultima combo
    if (c.colpi !== this.u.colpi) {
      const sale = c.colpi > this.u.colpi;
      this.u.colpi = c.colpi;
      this.comboNum.textContent = c.colpi;
      this.comboEt.textContent = c.colpi === 1 ? 'colpo' : 'colpi';
      if (sale) anima(this.comboNum, [{ transform: 'scale(1.4) rotate(-5deg)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 210, easing: 'ease-out' });
    }
    const d = Math.round(c.danno || 0);
    if (d !== this.u.danno) { this.u.danno = d; this.comboDanno.textContent = `${formatoNumero(d)} danni`; }
  }
  lode(parola) {
    const e = this.lodeEl;
    e.textContent = parola;
    e.classList.remove('cf-attiva');
    void e.offsetWidth;                          // riparte l'animazione anche se la lode precedente non era finita
    e.classList.add('cf-attiva');
    clearTimeout(this.timerLode);
    this.timerLode = setTimeout(() => e.classList.remove('cf-attiva'), 1500);
  }
}

let hudEl = null, timerEl, timerNum, latiHud = null, ultimoTimer;
function costruisciHud() {
  hudEl = el('div', 'cf-hud');
  hudEl.setAttribute('aria-hidden', 'true');
  timerEl = el('div', 'cf-timer');
  timerNum = el('span', 'cf-timer__numero', '300');
  timerEl.append(timerNum);
  latiHud = [new LatoHud(1), new LatoHud(2)];
  hudEl.append(latiHud[0].testa, latiHud[1].testa, timerEl, latiHud[0].combo, latiHud[1].combo, latiHud[0].super, latiHud[1].super);
  stratoHud.append(hudEl);
  ultimoTimer = undefined;
}
const latoHud = (lato) => { init(); return latiHud[lato === 2 ? 1 : 0]; };

const hud = {
  mostra(visibile = true) { init(); hudEl.classList.toggle('cf-visibile', !!visibile); },
  squadre({ p1 = [], p2 = [] } = {}) {
    init();
    latiHud[0].squadra(p1);
    latiHud[1].squadra(p2);
  },
  aggiorna(stato) {
    if (!stato || !latiHud) return;
    // si confronta il numero mostrato: anche con un timer decimale il DOM cambia una volta al secondo
    const t = stato.timer;
    const secondi = t == null || !isFinite(t) ? Infinity : Math.max(0, Math.ceil(t));
    if (secondi !== ultimoTimer) {
      const urgente = secondi <= 10;
      timerNum.textContent = secondi === Infinity ? '∞' : secondi;
      timerEl.classList.toggle('cf-timer--urgente', urgente);
      if (urgente && ultimoTimer !== undefined) anima(timerNum, [{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      ultimoTimer = secondi;
    }
    const l = stato.lati;
    if (l) { latiHud[0].aggiorna(l[0]); latiHud[1].aggiorna(l[1]); }
  },
  cambio(lato, idNuovoAttivo) { latoHud(lato).impostaAttivo(idNuovoAttivo, true); },
  lode(lato, parola) { latoHud(lato).lode(parola); },
};

/* ------------------------------------------------------------------ banner e nome della super */
const TESTI_BANNER = { pronti: 'Pronti', via: 'Via!', ko: 'K.O.', tempo: 'Tempo!', vittoria: 'Vittoria', super: 'Super!' };
const DURATE_BANNER = { pronti: 1300, via: 900, ko: 1900, tempo: 1700, vittoria: 2600, super: 1100 };
const bannerAttivi = new Set();

function banner(testo, { stile = 'pronti', durata, lato } = {}) {
  init();
  for (const b of [...bannerAttivi]) b.finisci();     // un banner alla volta: il nuovo prende il posto del vecchio
  const d = Math.max(400, durata ?? DURATE_BANNER[stile] ?? 1400);
  const scritta = testo || TESTI_BANNER[stile] || '';
  const b = el('div', `cf-banner cf-banner--${stile}` + (lato ? ` cf-s${lato === 2 ? 2 : 1}` : ''));
  if (lato) b.dataset.lato = lato === 2 ? 2 : 1;
  b.style.setProperty('--durata', d + 'ms');
  b.setAttribute('role', 'status');
  const t = el('div', 'cf-banner__testo');
  t.setAttribute('aria-label', scritta);
  for (const pezzo of ['cf-banner__sopra', 'cf-banner__sotto']) {
    const m = el('span', 'cf-banner__meta ' + pezzo, scritta);
    m.setAttribute('aria-hidden', 'true');
    t.append(m);
  }
  b.append(el('div', 'cf-banner__lampo'), el('div', 'cf-banner__fascia'), t);
  stratoBanner.append(b);
  return new Promise((fine) => {
    const voce = {
      finisci() { clearTimeout(timer); b.remove(); bannerAttivi.delete(voce); fine(); },
    };
    const timer = setTimeout(() => voce.finisci(), d);
    bannerAttivi.add(voce);
  });
}

function nomeSuper(lato, nomeMossa, durata = 1500) {
  init();
  const n = lato === 2 ? 2 : 1;
  stratoBanner.querySelectorAll(`.cf-nome-super[data-lato="${n}"]`).forEach((x) => x.remove());
  const e = el('div', `cf-nome-super cf-s${n}`);
  e.dataset.lato = n;
  e.style.setProperty('--durata', durata + 'ms');
  e.append(el('div', 'cf-nome-super__fascia'), el('div', 'cf-nome-super__testo', nomeMossa));
  stratoBanner.append(e);
  return new Promise((fine) => setTimeout(() => { e.remove(); fine(); }, durata));
}

/* ------------------------------------------------------------------ pausa */
async function pausa() {
  init();
  const p = el('div', 'cf-pausa');
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', 'Pausa');
  const pannello = el('div', 'cf-pausa__pannello');
  const voci = el('div', 'cf-pausa__voci');
  const vRiprendi = voce('Riprendi', 'Torna al combattimento');
  const vMenu = voce('Torna al menu', 'Il combattimento in corso si chiude');
  voci.append(vRiprendi, vMenu);
  pannello.append(el('h2', 'cf-pausa__titolo', 'Pausa'), voci, guida([[['↑', '↓'], 'Scegli'], [['Invio'], 'Conferma'], [['Esc'], 'Riprendi']]));
  p.append(pannello);
  stratoModale.append(p);
  const sel = new Selettore([vRiprendi, vMenu], { giro: true });
  sel.imposta(vRiprendi);
  const sottoMenu = vMenu.querySelector('.cf-voce__sotto');
  let sicuro = false;          // uscire chiede una seconda conferma
  const annullaUscita = () => { if (sicuro) { sicuro = false; sottoMenu.textContent = 'Il combattimento in corso si chiude'; } };
  const esito = await new Promise((fine) => {
    const scegli = (v) => {
      premi(v);
      if (v === vMenu && !sicuro) { sicuro = true; sottoMenu.textContent = 'Conferma di nuovo per uscire'; return; }
      Comandi.chiudi(gestore);
      fine(v === vMenu ? 'menu' : 'riprendi');
    };
    const gestore = ({ azione }) => {
      if (azione === 'indietro' || azione === 'start') scegli(vRiprendi);
      else if (azione === 'conferma') scegli(sel.corrente);
      else if (DIREZIONI.includes(azione)) {
        sel.muovi(azione === 'su' || azione === 'sinistra' ? 'su' : 'giu');
        if (sel.corrente !== vMenu) annullaUscita();
      }
    };
    for (const v of [vRiprendi, vMenu]) {
      alPassaggio(v, () => { sel.imposta(v); if (v !== vMenu) annullaUscita(); });
      alClic(v, () => { sel.imposta(v); scegli(v); });
    }
    Comandi.apri(gestore);
  });
  p.classList.add('cf-esce');
  setTimeout(() => p.remove(), motoRidotto() ? 0 : 170);
  return esito;
}

/* ------------------------------------------------------------------ risultati */
async function risultati({ vincitore = 0, nomeVincitore = '', statistiche = {} } = {}) {
  const v = vincitore === 1 || vincitore === 2 ? vincitore : 0;
  const s = apriSchermo('cf-risultati' + (v ? ` cf-s${v}` : ''));
  s.dataset.vincitore = v;
  s.append(fondo());
  const testa = el('div', 'cf-risultati__testa cf-sopra-fondo');
  testa.append(el('div', 'cf-risultati__esito', v ? 'Vittoria' : 'Pareggio'));
  if (nomeVincitore || v) testa.append(el('div', 'cf-risultati__nome', nomeVincitore || `Squadra ${v}`));
  const st = el('div', 'cf-statistiche');
  const righe = [
    ['combo', 'Combo più lunga', (x) => `${formatoNumero(x)} colpi`],
    ['danni', 'Danni inflitti', formatoNumero],
    ['tempo', 'Tempo', formatoTempo],
  ];
  for (const [chiave, nome, formato] of righe) {
    const valore = statistiche?.[chiave];
    if (valore == null) continue;
    const r = el('div', 'cf-stat');
    r.append(el('span', 'cf-stat__nome', nome));
    // un valore solo, oppure [squadra 1, squadra 2]
    if (Array.isArray(valore)) valore.slice(0, 2).forEach((x, i) => r.append(el('span', `cf-stat__valore cf-stat__valore--s${i + 1}`, formato(x))));
    else r.append(el('span', 'cf-stat__valore', formato(valore)));
    st.append(r);
  }
  if (st.childElementCount) testa.append(st);
  const azioni = el('div', 'cf-risultati__azioni cf-sopra-fondo');
  const vR = voce('Rivincita', 'Si ricomincia con le stesse squadre', 'rivincita');
  const vM = voce('Torna al menu', 'Cambia modalità o lottatori', 'menu');
  azioni.append(vR, vM);
  s.append(testa, azioni);
  const sel = new Selettore([vR, vM], { giro: true });
  sel.imposta(vR);
  const scelta = await new Promise((fine) => {
    const conferma = (b) => { premi(b); Comandi.chiudi(gestore); fine(b.dataset.valore); };
    const gestore = ({ azione }) => {
      if (azione === 'conferma' || azione === 'start') conferma(sel.corrente);
      else if (DIREZIONI.includes(azione)) sel.muovi(azione === 'su' || azione === 'sinistra' ? 'su' : 'giu');
    };
    for (const b of [vR, vM]) {
      alPassaggio(b, () => sel.imposta(b));
      alClic(b, () => { sel.imposta(b); conferma(b); });
    }
    Comandi.apri(gestore);
  });
  await attesa(130);
  congeda(s);
  return scelta;
}

/* ------------------------------------------------------------------ API */
export const UI = {
  init,
  titolo,
  menu,
  sceltaSquadre,
  sceltaArena,
  caricamento,
  vs,
  hud,
  banner,
  nomeSuper,
  pausa,
  risultati,
};
export default UI;
