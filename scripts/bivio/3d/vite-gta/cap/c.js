// cap/c.js — gruppo C: Cap.5 Australia 2014, invito, Loop 2, Cap.6 «le mogli» San Diego 2010, Cap.7 «cento ore» New York 2018, Cap.8 Benzies 2016, Loop 3 (194,6 → 330,1 s).
// I set stanno in sets/gta_c.js (casa, ny, torre, ufficio_notte, sandiego; guida: sets/ANCORE_c.md). Qui: le inquadrature e le scritte sopra la scena.
// Contratto (REGIA.md): nessun marchio né copertina; nomi di negozi/persone vere solo come scritte quando la voce li dice; numeri e date solo quelli della voce.
import * as H from '../regia.js';
import { SETS as SC, TONO as TC, FILL as FC, ESPO as EC, tavoloFirme } from '../sets/gta_c.js';
import { pilaBanconote } from '../sets/gta_a.js';

const { sh, C_, io, S, OGG, PI, THREE, D, M, E, V, su, sta, siede, faccia, parla, pill, bolla, fmtN, cifra, luogo, cammina, GIALLO, W, lerp, clamp, sm } = H;
const HH = H.H, ob = (k) => E.outBack(clamp(k)), fnt = (px, peso = 900) => M.font(px, peso, 'Sub');

export const SETS = { ...SC };                                   // casa, ny, torre, ufficio_notte, sandiego
export const TONO = { ...TC }, FILL = { ...FC }, ESPO = { ...EC };
export const GUE = ['ufficio', 'tv'];                            // set del Guè riusati (sets/luoghi.js)
export const NOMI = { c_commesso2: ['commesso', { colori: { maglia: '#2F6FB3' } }] };    // il commesso del secondo negozio: maglietta blu

// ------------------------------------------------------------------ oggetti (restano fuori dalle scene finché un'inquadratura li prende: film.js li stacca a ogni fotogramma)
export async function oggetti() {
  OGG.c_tavolo = tavoloFirme();
  OGG.c_soldi = pilaBanconote(26, { colonne: 1 });
  const cart = (col) => { const g = new THREE.Group(), m = H.pbr(col, { rough: 0.8 }), lin = H.pbr('#F4F0E4', { rough: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.28), m); b.castShadow = true; g.add(b);
    for (const z of [-0.08, -0.03, 0.02]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.002, 0.01), lin); l.position.set(0, 0.007, z); g.add(l); } return g; };
  OGG.c_cartella1 = cart('#2E5C9A'); OGG.c_cartella2 = cart('#B8332A');
}
export function eventi() {}

// ------------------------------------------------------------------ scritte sopra la scena (pixel, 1920×1080): a destra/al centro, mai in alto a sinistra, mai sui sottotitoli (y > 880)
// un elemento che entra con un piccolo rimbalzo, resta e sfuma (t0 → t1); fn(ctx, secondi dall'ingresso) disegna attorno all'origine
function pop(ctx, t, t0, t1, x, y, rot, s, fn) {
  const a = clamp((t - t0) / 0.42), b = 1 - sm(t1 - 0.3, t1, t); if (a <= 0 || b <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a * 3) * b; ctx.translate(x, y + 5 * Math.sin(t * 2.1)); ctx.rotate(rot * (1.6 - 0.6 * a)); const k = ob(a) * s; ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.lineJoin = 'round';
  fn(ctx, t - t0); ctx.restore();
}
const carta = (c, x, y, w, h, fill = '#F7F3E9') => { c.fillStyle = fill; c.strokeStyle = '#0B0B0E'; c.lineWidth = 8; c.beginPath(); c.roundRect(x, y, w, h, 20); c.fill(); c.shadowColor = 'transparent'; c.stroke(); };
const righe = (c, x, y, w, n, gap, col = '#B5B0A2', t = 1) => { for (let i = 0; i < n; i++) { const k = clamp(t * n - i); if (k <= 0) break; c.fillStyle = col; c.beginPath(); c.roundRect(x, y + i * gap, w * k * (i === n - 1 ? 0.6 : 0.94 - 0.1 * (((i * 7) % 3) / 2)), 13, 6); c.fill(); } };
// la pagina di calendario che salta fuori: giorno grande, mese sulla fascia rossa
function pagCal(ctx, t, t0, t1, giorno, mese, { x = 1560, y = 420 } = {}) {
  pop(ctx, t, t0, t1, x, y, 0.07, 1, (c) => {
    carta(c, -190, -215, 380, 430);
    c.save(); c.beginPath(); c.roundRect(-190, -215, 380, 118, [20, 20, 0, 0]); c.fillStyle = '#D93A2E'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#0B0B0E'; c.stroke(); c.restore();
    c.fillStyle = '#FFFFFF'; c.font = fnt(60); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mese, 0, -154);
    c.fillStyle = '#16141C';
    if (Array.isArray(giorno)) { c.font = fnt(84); giorno.forEach((r, i) => c.fillText(r, 0, 48 + (i - (giorno.length - 1) / 2) * 92)); }      // parole al posto del numero (solo quel che dice la voce)
    else { c.font = fnt(270); c.fillText(giorno, 0, 48); }
    for (const sx of [-110, 110]) { c.fillStyle = '#C8CCD2'; c.strokeStyle = '#0B0B0E'; c.lineWidth = 5; c.beginPath(); c.arc(sx, -218, 16, 0, 7); c.fill(); c.stroke(); }
  });
}
// una pagina di calendario di un mese, solo il nome del mese e la griglia (senza numeri)
const griglia = (c, x0, y0, righe_ = 5, lato = 56, evid = null) => { c.strokeStyle = '#9AA0AA'; c.lineWidth = 3; for (let r = 0; r < righe_; r++) for (let q = 0; q < 7; q++) { if (evid && evid(r, q)) { c.fillStyle = 'rgba(255,210,63,0.75)'; c.fillRect(x0 + q * lato, y0 + r * lato, lato, lato); } c.strokeRect(x0 + q * lato, y0 + r * lato, lato, lato); } };
function pagMese(ctx, t, t0, t1, mese, { x = 1560, y = 440 } = {}) {
  pop(ctx, t, t0, t1, x, y, -0.05, 1, (c, tt) => {
    carta(c, -215, -205, 430, 410);
    c.save(); c.beginPath(); c.roundRect(-215, -205, 430, 104, [20, 20, 0, 0]); c.fillStyle = '#D93A2E'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#0B0B0E'; c.stroke(); c.restore();
    c.fillStyle = '#FFFFFF'; c.font = fnt(72); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mese, 0, -152);
    const n = Math.floor((tt - 0.55) / 0.055); griglia(c, -196, -80, 5, 56, (r, q) => r * 7 + q < n);
  });
}
// il confronto tra le due petizioni: due barre (le tre donne e i fan), ognuna col suo numero
function barreFirme(ctx, t, t0, t1) {
  const a = sm(t0, t0 + 0.4, t) * (1 - sm(t1 - 0.3, t1, t)); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round';
  const bx = [1280, 1600], base = 780, hh = [400, 160], col = [GIALLO, '#5AA0FF'], num = ['40.000+', '16.000+'], et = ['LE TRE DONNE', 'I FAN'];
  for (let i = 0; i < 2; i++) {
    const k = i === 0 ? E.outCubic(clamp((t - t0 - 0.1) / 0.8)) : E.outCubic(clamp((t - 216.0) / 0.9)), alt = hh[i] * k;
    ctx.fillStyle = col[i]; ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(bx[i] - 105, base - alt, 210, alt, [16, 16, 0, 0]); ctx.fill(); ctx.stroke();
    if (k > 0.05) { ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = fnt(64); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(8,8,12,0.9)'; ctx.strokeText(num[i], bx[i], base - alt - 22); ctx.fillText(num[i], bx[i], base - alt - 22); }
    ctx.font = fnt(32, 800); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(8,8,12,0.9)'; ctx.textAlign = 'center'; ctx.strokeText(et[i], bx[i], base + 44); ctx.fillStyle = GIALLO; ctx.fillText(et[i], bx[i], base + 44);
  }
  ctx.restore();
}
// la lettera: un foglio con le righe e la firma scritta a mano (compare a tFirma)
function lettera(ctx, t, t0, t1, tFirma, firma) {
  pop(ctx, t, t0, t1, 1470, 470, -0.05, 1, (c) => {
    carta(c, -230, -290, 460, 580, '#FBF8EE');
    c.fillStyle = '#16141C'; c.font = fnt(34); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('A chi ci ascolta,', -190, -235);
    righe(c, -190, -190, 380, 11, 30, '#B8B3A4', clamp((t - t0) / 1.2));
    const kf = clamp((t - tFirma) / 0.9); if (kf > 0 && firma) { c.save(); c.beginPath(); c.rect(-200, 130, 420 * kf, 150); c.clip(); c.fillStyle = '#1F3A8A'; c.font = `italic 800 ${firma.length > 12 ? 50 : 60}px Sub`; c.textAlign = 'left'; c.fillText(firma, -190, 205); c.restore(); }
  });
}
// la mail interna: finestra con intestazione e righe, due righe evidenziate di giallo
function mail(ctx, t, t0, t1) {
  pop(ctx, t, t0, t1, 1440, 470, 0.04, 1, (c) => {
    carta(c, -320, -230, 640, 460, '#F4F6FA');
    c.fillStyle = '#1F3A5F'; c.beginPath(); c.roundRect(-320, -230, 640, 62, [20, 20, 0, 0]); c.fill(); c.lineWidth = 8; c.strokeStyle = '#0B0B0E'; c.stroke();
    c.fillStyle = '#FFFFFF'; c.font = fnt(34); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('MAIL INTERNA', -290, -199);
    c.fillStyle = '#16141C'; c.font = fnt(28, 800); c.fillText('Da: Direzione', -290, -130); c.fillText('A: Tutti', -290, -90); c.fillStyle = '#5E6878'; c.font = fnt(28, 700); c.fillText('Oggetto: Comunicazione', -290, -50);
    const k = clamp((t - t0) / 1.4);
    righe(c, -290, 0, 560, 7, 34, '#9AA2B0', k);
    for (const i of [2, 3]) { c.fillStyle = 'rgba(255,214,64,0.65)'; c.fillRect(-296, i * 34 - 6, 570 * clamp(k * 7 - i + 0.5), 24); }
  });
}
// il modulo delle ore in più: due caselle; la seconda (OBBLIGATORIO) viene spuntata a tSpunta
function modulo(ctx, t, t0, t1, tSpunta, x = 1440) {
  pop(ctx, t, t0, t1, x, 470, -0.04, 1, (c) => {
    carta(c, -300, -250, 600, 500, '#FBF8EE');
    c.fillStyle = '#16141C'; c.font = fnt(40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ORE IN PIÙ', 0, -195); c.fillRect(-250, -160, 500, 6);
    for (const [i, txt] of ['FACOLTATIVO', 'OBBLIGATORIO'].entries()) {
      const y = -70 + i * 120; c.fillStyle = '#FFFFFF'; c.strokeStyle = '#0B0B0E'; c.lineWidth = 7; c.beginPath(); c.roundRect(-250, y - 36, 72, 72, 12); c.fill(); c.stroke();
      c.fillStyle = i ? '#16141C' : '#8A8A92'; c.font = fnt(48); c.textAlign = 'left'; c.fillText(txt, -150, y + 2);
      if (i === 1) { const k = clamp((t - tSpunta) / 0.35); if (k > 0) { c.strokeStyle = '#D93A2E'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); const a1 = Math.min(1, k * 2), a2 = k > 0.5 ? (k - 0.5) * 2 : 0;
        c.moveTo(-240, y - 26); c.lineTo(-240 + 52 * a1, y - 26 + 52 * a1); if (a2 > 0) { c.moveTo(-188, y - 26); c.lineTo(-188 - 52 * a2, y - 26 + 52 * a2); } c.stroke(); } }
    }
  });
}
// i commenti arrabbiati che salgono (parole forti, niente insulti)
function commentiSu(ctx, t, t0, t1) {
  ['ASSURDO!!!', 'VERGOGNA!', 'CENTO ORE?!', 'NON SI FA!', 'BASTA!'].forEach((txt, i) => {
    const ta = t0 + i * 0.3, a = clamp((t - ta) / 0.3), b = 1 - sm(t1 - 0.25, t1, t); if (a <= 0 || b <= 0) return;
    const y = 700 - i * 92 - 14 * Math.sin(t * 2.4 + i), x = 1340 + (i % 2) * 150 - i * 12;
    ctx.save(); ctx.globalAlpha = clamp(a * 2) * b; ctx.translate(x, y); ctx.scale(ob(a), ob(a)); ctx.font = fnt(46); const wd = ctx.measureText(txt).width + 120, hh = 84;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111014'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(-wd / 2, -hh / 2, wd, hh, 40); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E5584A'; ctx.beginPath(); ctx.arc(-wd / 2 + 44, 0, 24, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.font = fnt(34); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', -wd / 2 + 44, 2);
    ctx.fillStyle = '#C0281C'; ctx.font = fnt(46); ctx.fillText(txt, 26, 3); ctx.restore();
  });
}
// il timbro rosso/verde di traverso
function timbro(ctx, t, t0, t1, testo, colore, x, y, rot) {
  const a = clamp((t - t0) / 0.18), b = 1 - sm(t1 - 0.3, t1, t); if (a <= 0 || b <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a * 3) * b; ctx.translate(x, y); ctx.rotate(rot); const k = 1.6 - 0.6 * E.outCubic(a); ctx.scale(k, k);
  ctx.font = fnt(120); const wd = ctx.measureText(testo).width + 80; ctx.lineJoin = 'round';
  ctx.strokeStyle = colore; ctx.lineWidth = 16; ctx.strokeRect(-wd / 2, -80, wd, 160); ctx.lineWidth = 5; ctx.strokeRect(-wd / 2 + 16, -64, wd - 32, 128);
  ctx.fillStyle = colore; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(testo, 0, 6); ctx.restore();
}
// il globo con i meridiani (un'associazione internazionale)
function globo(ctx, t, t0, t1, x, y) {
  pop(ctx, t, t0, t1, x, y, 0, 1, (c, tt) => {
    c.fillStyle = '#2F6FB3'; c.strokeStyle = '#0B0B0E'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 150, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 5;
    for (const k of [-0.62, 0, 0.62]) { c.beginPath(); c.ellipse(0, 0, 150 * Math.abs(Math.cos(tt * 0.9 + k * 2)) * 0.95 + 8, 150, 0, 0, 7); c.stroke(); }
    for (const yy of [-75, 0, 75]) { const hx = Math.sqrt(150 * 150 - yy * yy); c.beginPath(); c.moveTo(-hx, yy); c.lineTo(hx, yy); c.stroke(); }
  });
}
// il foglio «LETTERA APERTA»
function aperta(ctx, t, t0, t1) {
  pop(ctx, t, t0, t1, 1470, 470, 0.05, 1, (c) => {
    carta(c, -230, -270, 460, 540, '#FBF8EE');
    c.fillStyle = '#16141C'; c.font = fnt(50); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LETTERA', 0, -205); c.fillText('APERTA', 0, -150); c.fillRect(-190, -108, 380, 6);
    righe(c, -190, -70, 380, 9, 32, '#B8B3A4', clamp((t - t0) / 1.0));
  });
}
// il cerchio giallo che si disegna attorno a un punto del mondo
function cerchioGruppo(ctx, t, t0, t1, centro, r) {
  const k = clamp((t - t0) / 0.9) * (1 - sm(t1 - 0.3, t1, t)); if (k <= 0) return; const [x, y] = H.schermo(V(...centro)); D.anello(ctx, x, y, r, k, t);
}
// le pagine del calendario che si voltano (il tempo che passa, senza numeri): l'ultima resta, con le ultime righe evidenziate a tEvid
function calFlip(ctx, t, t0, t1, tEvid, { x = 1540, y = 470 } = {}) {
  const a = sm(t0 - 0.2, t0 + 0.2, t) * (1 - sm(t1 - 0.3, t1, t)); if (a <= 0) return;
  const N = 6, dt = 0.45;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.lineJoin = 'round';
  for (let i = N - 1; i >= 0; i--) {
    const kf = i === N - 1 ? 0 : clamp((t - (t0 + i * dt)) / 0.34); if (kf >= 1) continue;
    ctx.save(); ctx.rotate(-0.04 + 0.01 * i); ctx.translate(0, -205); ctx.scale(1, Math.max(0.02, 1 - kf)); ctx.translate(0, 205); ctx.globalAlpha = a * (1 - 0.7 * kf);
    carta(ctx, -215, -205, 430, 410);
    ctx.save(); ctx.beginPath(); ctx.roundRect(-215, -205, 430, 90, [20, 20, 0, 0]); ctx.fillStyle = '#D93A2E'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#0B0B0E'; ctx.stroke(); ctx.restore();
    const ke = i === N - 1 ? clamp((t - tEvid) / 0.8) : 0;
    griglia(ctx, -196, -90, 5, 56, ke > 0 ? (r) => r >= 3 && (r - 3) / 2 < ke : null);
    ctx.restore();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ comodi per i personaggi
const pers = (n, set, anc, t, o = {}) => su(n, set, anc, { ...o, faccia: faccia(n, t, o.faccia || {}) });
const per2 = (n, set, x, y, z, ry, t, o = {}) => sta(n, S[set].scene, x, y, z, ry, { ...o, faccia: faccia(n, t, o.faccia || {}) });
const sed2 = (n, set, x, z, ry, t, o = {}, cu = 0.26) => siede(n, S[set].scene, x, z, ry, { ...o, faccia: faccia(n, t, o.faccia || {}) }, cu);
const guardaTV = V(3.0, 0.5, 0.28);
const mano = (x, y, z, forma = 'aperta') => ({ p: V(x, y, z), forma });

// ------------------------------------------------------------------ Cap.5: la strada con il tavolino delle firme (set condiviso `strada`, gruppo A)
const TX = 2.55, TZ = -5.5;
function strada(t) {
  S.strada.update(t, { modo: 'giorno', facciata: 'negozi', palme: true });
  const sc = S.strada.scene, tv = OGG.c_tavolo; sc.add(tv); tv.visible = true; tv.position.set(TX, 0.07, TZ); tv.rotation.y = PI;      // il cartello guarda la strada (−x)
  // mattino pieno di sole: il sole di questo set sta a destra e lascia il marciapiede del tavolino all'ombra; qui lo porto davanti e a sinistra (update lo rimette a ogni fotogramma)
  const sole = sc.children.find((o) => o.isDirectionalLight); if (sole) { sole.position.set(-3.0, 10.0, 7.0); sole.intensity = 3.6; sole.color.setHex(0xFFE8C0); }
  const f = (n, b = 'sorriso', x = {}) => faccia(n, t, { bocca: b, ...x });
  // dietro il tavolino, sul lato del palazzo: le tre donne (guardano la strada, −x)
  sta('donna_a', sc, 3.05, 0.07, TZ - 0.45, -PI / 2, { faccia: f('donna_a', parla(t, 199.0, 204.9, 'aperta', 'sorriso')), mira: { D: mano(TX + 0.18, 0.47, TZ - 0.55), S: mano(TX + 0.18, 0.47, TZ - 0.15) } });
  sta('donna_b', sc, 3.05, 0.07, TZ + 0.02, -PI / 2, { faccia: f('donna_b'), guarda: V(TX, 0.5, TZ - 0.2), chino: [0.12, 0], mira: { D: mano(TX + 0.15, 0.46, TZ - 0.1), S: mano(TX + 0.15, 0.46, TZ + 0.2) } });
  sta('donna_c', sc, 3.05, 0.07, TZ + 0.47, -PI / 2, { faccia: f('donna_c'), guarda: V(TX - 0.3, 0.8, TZ + 0.5), mira: { S: mano(TX + 0.1, 0.62, TZ + 0.3) } });
  // chi firma (di schiena alla strada, guarda il foglio) e la coda: aspetta DIETRO a lui, verso il fondo della strada, e guarda il tavolino (quindi la camera vede le facce)
  sta('passante', sc, 2.0, 0.07, TZ - 0.25, PI / 2, { chino: [0.16, 0], faccia: f('passante'), guarda: V(TX - 0.1, 0.45, TZ - 0.25), mira: { D: mano(TX - 0.12, 0.45, TZ - 0.15, 'pugno'), S: mano(TX - 0.2, 0.45, TZ - 0.4) } });
  [['gente_f', 2.06, -1.05], ['passante3', 2.12, -1.7], ['gente_d', 2.02, -2.35], ['gente_b', 2.1, -3.0], ['passante2', 2.04, -3.65], ['passante4', 2.1, -4.3]]
    .forEach(([n, x, dz]) => sta(n, sc, x, 0.07, TZ + dz, 0.3 + 0.03 * dz, { faccia: f(n, 'sorriso'), guarda: V(TX, 0.8, TZ) }));
  cammina('gente_e', sc, [-2.7, -14], [-2.7, 6], 194.6, 208.0, t, { y: 0.07, posa: { faccia: f('gente_e') } });
}

// ------------------------------------------------------------------ Cap.5: i negozi che ritirano il gioco (set `negozio` del gruppo B)
function negozio(t, o = {}) {
  if (!S.negozio) return strada(t);
  S.negozio.update(t, { sgombero: o.sgombero ?? 0, vuoto: o.vuoto ?? 0 });
  if (o.cmd1) per2('commesso', 'negozio', -0.5, 0, -2.45, PI, t, { guarda: V(-0.2, 0.7, -3.0), faccia: { bocca: 'piatta' }, mira: { D: mano(-0.1, 0.8, -2.98), S: mano(-0.85, 0.55, -2.2, 'pugno') } });
  if (o.cmd2) pers('c_commesso2', 'negozio', 'cassa', t, { faccia: { bocca: 'piatta' }, mira: { S: mano(2.05, 0.5, -0.85), D: mano(2.55, 0.5, -0.85) } });
}

// ------------------------------------------------------------------ la casa (set condiviso, gruppo C)
const kit = (t, o = {}) => S.casa.update(t, o);

// ------------------------------------------------------------------ l'ufficio notturno: i posti (fila a: guardano la camera; fila b: di schiena)
function ufficioN(t, o = {}) {
  S.ufficio_notte.update(t, o.up || {});
  const A = o.a ?? { posto_a1: ['dev1', 'piatta'], posto_a2: ['dev2', 'piatta'], posto_a3: ['dev3', 'piatta'] }, B = o.b ?? { posto_b1: ['collega1', 'piatta'], posto_b2: ['collega2', 'piatta'], posto_b3: ['collega3', 'piatta'] };
  for (const [anc, [n, b, sop]] of Object.entries({ ...A, ...B })) {
    if (!n) continue; const an = S.ufficio_notte.ancore[anc], av = anc.startsWith('posto_a'), dz = av ? 0.32 : -0.32;
    pers(n, 'ufficio_notte', anc, t, { seduto: true, chino: [0.1, 0], faccia: { bocca: b, sopracciglia: sop || 'giu' }, mira: { S: mano(an.p[0] + (av ? 0.07 : -0.07), 0.47, an.p[2] + dz), D: mano(an.p[0] + (av ? -0.07 : 0.07), 0.47, an.p[2] + dz) } });
  }
}

// ================================================================== le inquadrature
export function inquadrature() {
  const w = H.w, FINE = 330.1;
  const LISTA = [];
  // la luce di ogni set (REGIA: luminosità media 45–120, niente metà immagine nera, facce leggibili): espo = esposizione, fill = luce che segue la camera, buio = vignetta (negativo = meno scura)
  const LUCI = { strada: { espo: 1.5, fill: 2.2, buio: -0.22 }, negozio: { espo: 0.72 }, tv: { espo: 1.6, fill: 1.2, buio: -0.2 }, ny: { espo: 1.5, buio: -0.15 }, sandiego: { espo: 1.45, fill: 1.4, buio: -0.15 },
    ufficio_notte: { espo: 1.55, fill: 1.6, buio: -0.15 }, camera_hotel: { espo: 1.8, fill: 2.2, buio: -0.15 }, ufficio: { espo: 1.25, fill: 1.2, buio: -0.1 } };
  const add = (a, set, A, B, ez, prep, o = {}) => LISTA.push([a, set, A, B, ez || io, prep, { ...(LUCI[set] || {}), ...o }]);
  const NEG = S.negozio ? 'negozio' : 'strada';                      // se il negozio del gruppo B non c'è, resta la strada (nessun buco)
  const HOTEL = !!S.camera_hotel;                                      // la camera d'albergo del gruppo D (per il Loop 3); se manca, la casa di notte
  const tTarget = w('Target', 7), tKmart = w('Kmart', 7), tIsc = w('iscriviti', 8), tGiorn = w('giornalista', 9);

  // ---------------------------------------------------------------- CAP.5 · Australia, 2014 (194,8 → 218,0)
  luogo(194.62, 218.3, 'Australia', 2014);
  add(194.62, 'strada', C_([-0.3, 0.95, 3.4], [1.4, 0.8, -9], 44), C_([0.9, 0.95, -0.9], [1.9, 0.8, -9], 44), io, (t) => strada(t));                             // «Nel 2014 il bersaglio fu GTA 5»
  const LUCE = {};
  add(198.6, 'strada', C_([-0.6, 1.25, -1.6], [2.85, 0.6, -5.6], 38), C_([0.0, 1.15, -2.4], [2.85, 0.6, -5.6], 36), io, (t) => strada(t));                    // «In Australia tre donne…»: il tavolino con le tre donne, dal lato della strada
  add(201.9, 'strada', C_([0.6, 0.8, -2.2], [2.4, 0.6, -7.2], 44), C_([0.9, 0.8, -3.4], [2.4, 0.6, -7.4], 42), io, (t) => strada(t));                           // la coda che firma: tutti in fila, a faccia verso di noi
  add(205.2, 'strada', C_([-0.8, 1.8, -0.6], [2.4, 0.5, -6.8], 42), C_([0.0, 1.45, -2.2], [2.4, 0.5, -6.8], 40), io, (t) => strada(t),                                // «Raccolse oltre quarantamila firme»
    { post: (ctx, t) => D.dato(ctx, t, 205.3, 207.7, { etichetta: 'FIRME', numero: fmtN(cifra(t, 205.4, 207.3, 0, 40000)) + '+' }) });
  add(207.6, NEG, C_([0.6, 1.1, 2.4], [0, 0.7, -3.0], 50), C_([0.2, 1.05, 1.8], [0, 0.7, -3.0], 50), io, (t) => negozio(t, { sgombero: clamp((t - 208.0) / 2.9), cmd1: true }),     // 3 dicembre: Target
    { post: (ctx, t) => { pagCal(ctx, t, 208.05, 211.1, '3', 'DICEMBRE'); pill(ctx, 'commesso', 'Target', tTarget - 0.15, 211.0, t); } });
  add(211.2, NEG, C_([-2.0, 1.0, 1.7], [1.6, 0.7, -1.0], 46), C_([-1.3, 1.0, 1.3], [1.8, 0.7, -1.0], 46), io, (t) => negozio(t, { sgombero: 1, vuoto: clamp((t - 211.4) / 2.2) * 0.8, cmd2: true }),   // il giorno dopo: Kmart
    { post: (ctx, t) => { pagCal(ctx, t, 211.4, 213.5, ['IL', 'GIORNO', 'DOPO'], 'DICEMBRE'); pill(ctx, 'c_commesso2', 'Kmart', tKmart - 0.15, 213.4, t); } });
  add(213.5, 'casa', C_([-0.7, 1.0, 1.9], [-1.2, 0.5, -0.7], 44), C_([-1.0, 0.95, 1.6], [-1.3, 0.5, -0.7], 42), io, (t) => {                                    // i fan rispondono con un'altra petizione
    kit(t, { sera: 0.0, portatile: 'tavolo_b', schermo: 'sito', titolo: 'PETIZIONE', url: 'www.firma-adesso.net', scrivi: 1 });
    pers('fan2', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'sorrisone' } });
    pers('fan4', 'casa', 'tavolo_d', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: parla(t, 214.0, 217.0, 'aperta', 'sorrisone') } });
    pers('fan1', 'casa', 'tavolo_c', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'sorriso' } });
    pers('fan3', 'casa', 'tavolo_a', t, { seduto: true, faccia: { bocca: 'sorrisone' } });
  }, { post: (ctx, t) => barreFirme(ctx, t, 214.9, 218.3) });

  // ---------------------------------------------------------------- INVITO · «Se ti piacciono i retroscena dei videogiochi, iscriviti al canale: ne arrivano altri.»
  const invito = (t) => {
    kit(t, { sera: 0.7, tv: 'film', portatile: null });
    pers('pubblico1', 'casa', 'divano_s', t, { seduto: true, guarda: guardaTV, faccia: { bocca: 'sorrisone' } });
    pers('pubblico2', 'casa', 'divano_d', t, { seduto: true, guarda: guardaTV, faccia: { bocca: 'sorriso' } });
  }, panello = (xr, yr = 0.46) => (ctx, t) => D.iscriviti(ctx, t, tIsc - 0.75, tIsc + 0.3, 223.7, { x: W * xr, y: HH * yr });
  add(218.4, 'casa', C_([-0.4, 0.9, 0.9], [2.0, 0.45, -0.6], 40), C_([0.0, 0.9, 0.7], [2.0, 0.45, -0.6], 40), io, invito, { post: panello(0.52) });
  add(221.4, 'casa', C_([2.6, 0.7, 0.7], [1.1, 0.5, -1.2], 42), C_([2.3, 0.75, 0.9], [1.1, 0.5, -1.2], 42), io, invito, { post: panello(0.77, 0.72) });

  // ---------------------------------------------------------------- LOOP 2 · «la lettera più scomoda non l'ha scritta un giornalista, ma le mogli»
  const letteraAperta = (ctx, t) => lettera(ctx, t, 224.9, 228.4, 1e9, '');
  add(224.0, 'casa', C_([0.3, 1.5, 0.5], [-0.65, 0.5, -1.9], 42), C_([0.1, 1.35, 0.2], [-0.65, 0.55, -1.9], 42), io, (t) => {
    kit(t, { sera: 0.55, portatile: 'scrivania', schermo: 'lettera', titolo: 'ARTICOLO', scrivi: clamp((t - 224.2) / 3.4) });
    pers('giornalista', 'casa', 'scrivania', t, { seduto: true, faccia: { bocca: 'piatta' } });
  }, { post: (ctx, t) => { letteraAperta(ctx, t); pill(ctx, 'giornalista', 'Giornalista', tGiorn - 0.15, 229.0, t, { barrato: tGiorn + 0.55 }); } });
  add(226.9, 'casa', C_([0.25, 1.35, 0.1], [-0.65, 0.65, -1.9], 36), C_([0.0, 1.3, -0.1], [-0.65, 0.68, -1.9], 36), io, (t) => {
    kit(t, { sera: 0.55, portatile: 'scrivania', schermo: 'lettera', titolo: 'ARTICOLO', scrivi: 1 });
    pers('giornalista', 'casa', 'scrivania', t, { seduto: true, faccia: { bocca: 'piatta' } });
  }, { post: (ctx, t) => { letteraAperta(ctx, t); pill(ctx, 'giornalista', 'Giornalista', tGiorn - 0.15, 229.0, t, { barrato: tGiorn + 0.55 }); } });
  add(228.3, 'casa', C_([-0.5, 1.0, 1.7], [-1.9, 0.45, -0.6], 44), C_([-0.95, 0.95, 1.4], [-1.9, 0.45, -0.6], 44), io, (t) => {                                  // «L'hanno scritta le mogli…»
    kit(t, { sera: 0.78, portatile: 'tavolo_b', schermo: 'lettera', titolo: 'LETTERA', scrivi: clamp((t - 228.5) / 3.6) });
    pers('moglie', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'piatta' } });
  });
  add(230.6, 'casa', C_([0.4, 1.15, 1.9], [-1.75, 0.5, -0.55], 46), C_([-0.2, 1.1, 1.8], [-1.75, 0.5, -0.55], 46), io, (t) => {                                  // …«di alcuni suoi dipendenti»: tre donne al tavolo
    kit(t, { sera: 0.78, portatile: 'tavolo_b', schermo: 'lettera', titolo: 'LETTERA', scrivi: 1 });
    pers('moglie', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'piatta' } });
    pers('donna_a', 'casa', 'tavolo_c', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'piatta', sopracciglia: 'preoccupate' } });
    pers('donna_c', 'casa', 'tavolo_d', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'piatta', sopracciglia: 'preoccupate' } });
  });

  // ---------------------------------------------------------------- CAP.6 · San Diego, gennaio 2010 (233,1 → 264,0)
  luogo(232.9, 264.9, 'San Diego · gennaio', 2010);
  const sdPersone = (t) => {
    cammina('dev1', S.sandiego.scene, [-5.5, 4.6], [-0.3, 2.5], 232.9, 240.0, t, { posa: { faccia: faccia('dev1', t, { bocca: 'piatta' }) }, dopo: { ry: PI, faccia: faccia('dev1', t, { bocca: 'piatta' }) } });
    cammina('dev3', S.sandiego.scene, [5.8, 4.2], [0.35, 2.5], 233.4, 241.0, t, { posa: { faccia: faccia('dev3', t, { bocca: 'piatta' }) }, dopo: { ry: PI, faccia: faccia('dev3', t, { bocca: 'piatta' }) } });
  };
  add(232.9, 'sandiego', C_([2.0, 1.4, 12.5], [0, 2.2, -1], 55), C_([-2.0, 1.6, 11.0], [0, 2.4, -1], 55), io, (t) => { S.sandiego.update(t); sdPersone(t); });          // «Gennaio 2010»
  add(235.2, 'sandiego', C_([-9, 1.1, 8], [-1, 2, 0], 50), C_([-6, 1.1, 7], [-1, 2, 0], 50), io, (t) => { S.sandiego.update(t); sdPersone(t); });                  // «Red Dead Redemption sta per uscire»
  add(237.0, 'casa', C_([-0.2, 0.95, 1.2], [-1.7, 0.5, -0.5], 40), C_([-0.9, 0.85, 1.05], [-1.75, 0.5, -0.5], 36), io, (t) => {                                    // «Su un blog di settore…»
    kit(t, { sera: 0.62, portatile: 'tavolo_b', schermo: 'sito', titolo: 'BLOG DI SETTORE', url: 'www.blog-settore.net', scrivi: clamp((t - 237.3) / 1.6) });
    pers('moglie', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'piatta' } });
  });
  add(240.0, 'casa', C_([-0.6, 1.35, 1.9], [-1.75, 0.45, -0.55], 46), C_([-1.2, 1.25, 1.8], [-1.75, 0.45, -0.55], 44), io, (t) => {                                // «una lettera firmata Rockstar Spouse, a nome delle mogli»
    kit(t, { sera: 0.62, portatile: 'tavolo_b', schermo: 'lettera', titolo: 'LETTERA', firma: 'Rockstar Spouse', scrivi: 1, url: '' });
    pers('moglie', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'piatta' } });
    pers('donna_a', 'casa', 'tavolo_c', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'piatta', sopracciglia: 'preoccupate' } });
    pers('donna_c', 'casa', 'tavolo_d', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'piatta', sopracciglia: 'preoccupate' } });
  }, { post: (ctx, t) => lettera(ctx, t, 240.2, 244.4, w('Spouse', 10) - 0.5, 'Rockstar Spouse') });
  add(243.5, 'sandiego', C_([2.5, 1.0, 7.5], [0, 1.3, 0], 48), C_([1.0, 1.0, 5.4], [0, 1.3, 0], 44), io, (t) => { S.sandiego.update(t); sdPersone(t); });               // «…dipendenti di Rockstar San Diego»
  add(246.0, 'ufficio_notte', C_([0.0, 1.15, 5.3], [0, 0.75, -1.5], 50), C_([0.5, 1.1, 4.4], [0, 0.75, -1.5], 50), io, (t) => ufficioN(t, { up: { ora: 9 + clamp((t - 246.0) / 3) * 0.5, giorni: 0, lavagna: 0, lampade: 1 } }),    // «dal marzo precedente i loro mariti lavorano turni obbligatori»
    { post: (ctx, t) => pagMese(ctx, t, 245.5, 249.0, 'MARZO') });
  add(249.0, 'ufficio_notte', C_([2.0, 1.1, -0.2], [3.4, 1.3, -3.2], 42), C_([2.4, 1.15, -0.6], [3.4, 1.25, -3.2], 40), io, (t) => ufficioN(t, { up: { ora: lerp(9, 21, E.inOutCubic(clamp((t - 249.1) / 1.2))), giorni: clamp(Math.floor((t - 250.1) / 0.2) + 1, 0, 6), lavagna: clamp((t - 249.2) / 1.3), lampade: 1 }, a: { posto_a1: ['dev1', 'piatta'], posto_a2: ['dev2', 'piatta'], posto_a3: [null] } }),   // «di dodici ore, sei giorni su sette»
    { post: (ctx, t) => { D.dato(ctx, t, 249.1, 250.2, { etichetta: 'TURNI DI', numero: '12 ORE' }); D.dato(ctx, t, 250.2, 251.6, { etichetta: 'A SETTIMANA', numero: '6 GIORNI SU 7' }); } });
  add(251.4, 'ufficio', C_([0.4, 0.95, 1.95], [0, 0.62, -0.55], 46), C_([-0.1, 0.9, 1.65], [0, 0.62, -0.55], 46), io, (t) => {                                          // «E minacciano di rivolgersi a un avvocato»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false });
    sed2('avvocato', 'ufficio', 0, -1.0, 0, t, { faccia: { bocca: parla(t, 251.6, 253.7, 'aperta', 'piatta') } });
    sed2('moglie', 'ufficio', -0.66, 0.2, PI, t, { faccia: { bocca: 'piatta' } });
    sed2('donna_a', 'ufficio', 0.66, 0.2, PI, t, { faccia: { bocca: 'piatta' } });
  }, { post: (ctx, t) => pill(ctx, 'avvocato', 'Avvocato', w('avvocato', 10) - 0.2, 254.0, t) });
  add(254.0, 'ufficio', C_([-1.6, 0.9, 1.5], [0, 0.6, -0.9], 44), C_([-1.2, 0.9, 1.25], [0, 0.6, -0.9], 44), io, (t) => {                                           // «Rockstar, in una mail interna, contesta…»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false });
    sed2('dirigente2', 'ufficio', 0, -1.0, 0, t, { faccia: { bocca: parla(t, 254.3, 257.6, 'aperta', 'piatta') } });
  }, { post: (ctx, t) => mail(ctx, t, 254.5, 258.0) });
  add(258.1, 'casa', C_([0.3, 1.2, 2.2], [-1.75, 0.45, -0.55], 46), C_([-0.3, 1.1, 1.9], [-1.75, 0.45, -0.55], 46), io, (t) => {                                   // «L'associazione internazionale degli sviluppatori risponde…»
    kit(t, { sera: 0.1, portatile: 'tavolo_b', schermo: 'lettera', titolo: 'LETTERA APERTA', scrivi: clamp((t - 258.3) / 3.0) });
    pers('dev1', 'casa', 'tavolo_b', t, { seduto: true, faccia: { bocca: 'piatta' } });
    pers('dev2', 'casa', 'tavolo_c', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: parla(t, 259.0, 261.0, 'aperta', 'piatta') } });
    pers('dev3', 'casa', 'tavolo_d', t, { seduto: true, guarda: V(-1.75, 0.45, -0.1), faccia: { bocca: 'piatta' } });
  }, { post: (ctx, t) => { globo(ctx, t, w('internazionale', 10) - 0.3, 261.7, 1490, 400); aperta(ctx, t, 261.8, 265.2); } });
  add(261.5, 'ufficio', C_([1.7, 0.85, 2.1], [0, 0.6, 0.8], 42), C_([1.1, 0.85, 1.9], [0, 0.6, 0.8], 40), io, (t) => {                                          // «…e offre il suo aiuto»: una stretta di mano
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [0.0, -0.3] });
    per2('dev2', 'ufficio', -0.25, 0.0, 0.8, PI / 2, t, { faccia: { bocca: 'sorriso' }, mira: { D: mano(0, 0.52, 0.8) } });
    per2('moglie', 'ufficio', 0.25, 0.0, 0.8, -PI / 2, t, { faccia: { bocca: 'sorriso' }, mira: { D: mano(0, 0.52, 0.8) } });
  }, { post: (ctx, t) => aperta(ctx, t, 261.8, 265.2) });

  // ---------------------------------------------------------------- CAP.7 · New York, ottobre 2018 (265,8 → 295,6)
  luogo(265.4, 296.4, 'New York · ottobre', 2018);
  add(265.4, 'ny', C_([-1.5, 1.2, 5.2], [10, 10, -78], 52), C_([0.5, 1.3, 4.8], [16, 17, -78], 50), io, (t) => S.ny.update(t));                                  // «Ottobre 2018»: lo skyline
  let tvPronto = false;
  const tvScena = (t, par) => {
    S.tv.update(t);
    if (!tvPronto) {                                                                   // pedana e pavimento erano quasi neri: li schiarisco (questo set lo usa solo il cap. 7)
      tvPronto = true;
      S.tv.scene.children.forEach((o) => {
        const g = o.isMesh && o.geometry && o.geometry.parameters;
        if (g && o.geometry.type === 'CylinderGeometry' && g.radiusTop === 1.6) o.material.color.set('#4A5888');
        if (g && o.geometry.type === 'PlaneGeometry' && g.width === 20) o.material.color.set('#2A3254');
      });
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c2 = cv.getContext('2d');       // parete LED con un fondo blu notte invece del nero
      const g0 = c2.createLinearGradient(0, 0, 0, 512); g0.addColorStop(0, '#1A2858'); g0.addColorStop(1, '#0E1638'); c2.fillStyle = g0; c2.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 140; i++) { const x = H.rg(i) * 1024, y = H.rg(i + 5) * 512, r = 6 + 30 * H.rg(i + 9); const g = c2.createRadialGradient(x, y, 0, x, y, r); const col = H.rg(i + 11) > 0.5 ? '120,150,255' : '200,120,255'; g.addColorStop(0, `rgba(${col},${0.35 + 0.4 * H.rg(i + 2)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c2.fillStyle = g; c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.fill(); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      S.tv.scene.children.forEach((o) => { const g = o.isMesh && o.geometry && o.geometry.parameters; if (g && o.geometry.type === 'PlaneGeometry' && g.width === 9 && g.height === 3.4) { o.material.map = tx; o.material.needsUpdate = true; } });
      (S.tv.sedie || []).forEach((p) => p.traverse((m) => { if (m.isMesh && m.material && m.material.color) m.material.color.lerp(new THREE.Color('#3A4468'), 0.5); }));
    }
    siede('autore', S.tv.scene, 0.55, 0.0, -0.75, { faccia: faccia('autore', t, { bocca: parla(t, 269.7, 277.9, 'aperta', 'piatta') }) }, 0.35);
    siede('intervistatrice', S.tv.scene, -0.55, 0.0, 0.75, { faccia: faccia('intervistatrice', t, { bocca: 'piatta' }) }, 0.35);
  };
  add(269.4, 'tv', C_([0.0, 0.95, 2.6], [0, 0.5, 0], 44), C_([0.2, 0.9, 2.2], [0, 0.5, 0], 44), io, tvScena, { post: (ctx, t) => pill(ctx, 'autore', 'Dan Houser', w('Dan', 11) - 0.15, 272.4, t) });   // «Dan Houser, tra i fondatori di Rockstar, dice in un'intervista…»
  add(272.7, 'tv', C_([0.3, 0.8, 1.6], [0.45, 0.55, 0], 38), C_([0.55, 0.78, 1.45], [0.45, 0.55, 0], 38), io, tvScena,                                              // «…cento ore a settimana»
    { espo: 1.25, fill: 0.5, post: (ctx, t) => { bolla(ctx, 'autore', '«cento ore a settimana»', w('cento', 11) - 0.15, 277.3, t, { dim: 44, dx: -150 }); D.dato(ctx, t, w('cento', 11) - 0.1, 277.7, { etichetta: 'A SETTIMANA', numero: '100 ORE' }); } });
  add(275.9, 'tv', C_([0.0, 1.0, 2.3], [0, 0.55, 0], 46), C_([-0.3, 1.05, 2.5], [0, 0.55, 0], 46), io, tvScena,                                                      // «più volte, quell'anno»
    { post: (ctx, t) => { D.dato(ctx, t, w('cento', 11) - 0.1, 277.7, { etichetta: 'A SETTIMANA', numero: '100 ORE' }); [[560, 300, -0.12], [1330, 360, 0.1], [930, 250, 0.03]].forEach(([x, y, r], i) => D.scritta(ctx, '100 ORE', x, y, clamp((t - (276.5 + i * 0.35)) / 0.3), { dim: 78, colore: GIALLO, ruota: r })); } });
  add(277.9, 'casa', C_([0.35, 1.45, 0.45], [-0.65, 0.5, -2.0], 40), C_([0.1, 1.35, 0.2], [-0.65, 0.55, -2.0], 40), io, (t) => {                                    // «Il web si infuria»
    kit(t, { sera: 0.85, portatile: 'scrivania', schermo: 'commenti', scorri: (t - 277.9) * 260 });
    pers('fan3', 'casa', 'scrivania', t, { seduto: true, faccia: { bocca: 'urlo', sopracciglia: 'giu' } });
  }, { post: (ctx, t) => commentiSu(ctx, t, 278.1, 280.3) });
  const gruppo = (t) => {
    ufficioN(t, { up: { lavagna: 0 }, a: { posto_a1: [null], posto_a2: [null], posto_a3: [null] }, b: { posto_b1: [null], posto_b2: [null], posto_b3: [null] } });
    [['dev1', -0.62, 'piatta'], ['autore', -0.2, parla(t, 280.6, 284.0, 'aperta', 'piatta')], ['dev2', 0.22, 'piatta'], ['dev3', 0.62, 'piatta']].forEach(([n, x, b]) => per2(n, 'ufficio_notte', x, 0.0, 1.9, 0, t, { faccia: { bocca: b } }));
  };
  add(280.2, 'ufficio_notte', C_([0.0, 1.0, 5.1], [0, 0.6, 1.9], 46), C_([0.0, 0.95, 4.5], [0, 0.6, 1.9], 46), io, gruppo,                                              // «parlava di un gruppo ristretto, di cui faceva parte»
    { post: (ctx, t) => cerchioGruppo(ctx, t, w('ristretto', 11) - 0.4, 284.6, [0.0, 0.55, 1.9], 360) });
  add(284.5, 'ufficio_notte', C_([0.5, 0.95, 3.8], [-0.3, 0.6, 0.2], 44), C_([0.1, 0.95, 3.3], [-0.3, 0.6, 0.2], 44), io, (t) => {                                  // «Rockstar assicura che nessuno è obbligato a lavorare così»
    ufficioN(t, { up: { lavagna: 0 } });
    per2('dirigente', 'ufficio_notte', -0.5, 0.0, 1.0, 0, t, { faccia: { bocca: parla(t, 284.8, 287.9, 'aperta', 'sorriso') }, mira: { S: mano(-0.78, 0.52, 1.18), D: mano(-0.22, 0.52, 1.18) } });
  });
  add(288.3, 'ufficio_notte', C_([1.2, 1.0, 4.3], [1.9, 0.6, 1.5], 46), C_([2.1, 1.0, 4.1], [2.6, 0.6, 1.5], 46), io, (t) => {                                      // «Alcuni ex sviluppatori contestano…» e se ne vanno
    ufficioN(t, { up: { lavagna: 0 }, b: { posto_b1: ['collega1', 'piatta'], posto_b2: ['collega2', 'piatta'], posto_b3: [null] } });
    cammina('ex_dev1', S.ufficio_notte.scene, [0.7, 1.55], [4.2, 1.6], 289.0, 292.0, t, { posa: { faccia: faccia('ex_dev1', t, { bocca: 'piatta', sopracciglia: 'giu' }) } });
    cammina('ex_dev2', S.ufficio_notte.scene, [-0.1, 1.95], [4.2, 1.9], 289.3, 292.2, t, { posa: { faccia: faccia('ex_dev2', t, { bocca: 'piatta', sopracciglia: 'giu' }) } });
  }, { espo: 1.8, fill: 3.4 });
  add(291.9, 'ufficio_notte', C_([0.4, 1.05, 3.3], [-0.6, 0.62, -1.55], 46), C_([0.0, 1.0, 2.7], [-0.6, 0.62, -1.55], 46), io, (t) => {                                  // «gli straordinari non erano affatto facoltativi»
    ufficioN(t, { up: { lavagna: 0 }, a: { posto_a1: ['dev1', 'triste', 'preoccupate'], posto_a2: ['dev2', 'triste', 'preoccupate'], posto_a3: [null] }, b: { posto_b1: [null], posto_b2: [null], posto_b3: [null] } });
  }, { post: (ctx, t) => modulo(ctx, t, 292.1, 296.8, w('affatto', 11) - 0.2, 1540) });

  // ---------------------------------------------------------------- CAP.8 · New York, 2016 (297,2 → 322,4)
  luogo(296.9, 315.9, 'New York', 2016);
  add(296.9, 'torre', C_([0, 1.2, 10], [0, 3.2, -1.5], 62), C_([0, 36, 10], [0, 38, -1.5], 62), E.inOutCubic, (t) => S.torre.update(t, { piano: clamp((t - 297.2) / 3.4) }), { fill: 0 });   // «Ma già nel 2016 la rottura era arrivata ai piani alti»
  add(301.2, 'ufficio', C_([0.8, 0.9, 1.9], [-0.4, 0.65, -1.2], 44), C_([0.4, 0.9, 1.6], [-0.4, 0.65, -1.2], 44), io, (t) => {                                      // «Leslie Benzies, che aveva prodotto GTA 5…»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false });
    per2('produttore', 'ufficio', -0.6, 0.0, -1.4, 0.35, t, { faccia: { bocca: parla(t, 301.4, 304.2, 'aperta', 'piatta') } });
  }, { post: (ctx, t) => pill(ctx, 'produttore', 'Leslie Benzies', w('Leslie', 12) - 0.15, 304.0, t) });
  add(304.3, 'ufficio', C_([1.6, 0.85, 1.6], [0, 0.55, -0.5], 44), C_([1.0, 0.9, 1.5], [0, 0.55, -0.5], 44), io, (t) => {                                          // «…cita in giudizio Take-Two e Rockstar»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [lerp(0.5, 0.0, E.outCubic(clamp((t - 304.6) / 1.2))), -0.3] });
    sed2('avvocato', 'ufficio', 0, -1.0, 0, t, { faccia: { bocca: 'piatta' } });
    sed2('produttore', 'ufficio', 0.3, 0.2, PI, t, { faccia: { bocca: 'piatta', sopracciglia: 'giu' } });
  });
  const royalty = (ctx, t) => D.dato(ctx, t, 307.2, 313.4, { etichetta: 'ROYALTY', numero: fmtN(cifra(t, 307.8, 309.9, 0, 150000000)) + '+', unita: '$' });
  const pila = (t, k = 1) => { const p = OGG.c_soldi; S.ufficio.scene.add(p); p.visible = true; p.position.set(0.1, 0.447, -0.4); p.altezza(26 * k); };
  add(306.9, 'ufficio', C_([0.7, 0.95, 1.5], [0.05, 0.85, -0.4], 42), C_([0.2, 1.0, 1.35], [0.05, 0.88, -0.4], 42), io, (t) => {                                  // «Chiede più di centocinquanta milioni di dollari di royalty»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [-0.5, -0.3] }); pila(t, E.outCubic(clamp((t - 307.3) / 2.4)));
    per2('produttore', 'ufficio', 0.95, 0.0, -0.4, -PI / 2, t, { faccia: { bocca: parla(t, 307.0, 310.3, 'aperta', 'piatta'), sopracciglia: 'giu' } });
  }, { post: royalty });
  add(310.4, 'ufficio', C_([-0.9, 0.9, 1.35], [0.1, 0.85, -0.4], 42), C_([-1.2, 0.92, 1.1], [0.1, 0.85, -0.4], 42), io, (t) => {                                   // «che, dice, non sono mai state pagate»
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [-0.5, -0.3] }); pila(t);
    per2('produttore', 'ufficio', 0.95, 0.0, -0.4, -PI / 2, t, { faccia: { bocca: parla(t, 310.5, 313.0, 'aperta', 'piatta'), sopracciglia: 'giu' } });
  }, { post: royalty });
  add(313.4, 'ufficio', C_([0.0, 1.3, 2.3], [0.0, 0.8, -0.4], 40), C_([0.0, 1.1, 1.95], [0.0, 0.8, -0.4], 38), io, (t) => {                                      // «Take-Two risponde con una controcausa»: due cartelle si scontrano
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [0.0, 0.2] });
    const k = clamp((t - 313.6) / 0.75), sc = S.ufficio.scene;
    [[OGG.c_cartella1, -1], [OGG.c_cartella2, 1]].forEach(([c, s]) => { sc.add(c); c.visible = true; c.position.set(s * lerp(0.62, 0.11, E.inCubic(k)), 0.452, -0.4); c.rotation.y = s * (1 - k) * 0.15 + PI / 2; });
    per2('produttore', 'ufficio', -0.95, 0.0, -0.4, PI / 2, t, { faccia: { bocca: 'piatta', sopracciglia: 'giu' } });
    per2('dirigente', 'ufficio', 0.95, 0.0, -0.4, -PI / 2, t, { faccia: { bocca: 'ghigno', sopracciglia: 'giu' } });
  }, { scuoti: [314.3, 0.35, 0.012], post: (ctx, t) => pill(ctx, 'dirigente', 'Take-Two', w('Take-Two', 12, 1) - 0.15, 315.9, t) });
  luogo(316.0, 322.9, 'New York', 2018);
  const aula = (t, martello) => {
    S.tribunale.update(t, { stile: 'usa', martello });
    pers('giudice', 'tribunale', 'giudice', t, { seduto: true, faccia: { bocca: parla(t, 318.5, 322.2, 'aperta', 'piatta') } });
    pers('avvocato', 'tribunale', 'tavoloA2', t, { seduto: true, faccia: { bocca: 'piatta' } });
    pers('avvocata', 'tribunale', 'tavoloB', t, { seduto: true, faccia: { bocca: 'piatta' } });
    [['pubblico1', 2], ['pubblico2', 8], ['pubblico3', 15], ['pubblico4', 20]].forEach(([n, i]) => pers(n, 'tribunale', 'pubblico' + i, t, { seduto: true, faccia: { bocca: 'piatta' } }));
  };
  add(316.0, 'tribunale', C_([0, 1.3, 3.6], [0, 0.7, -3.0], 50), C_([0.2, 1.25, 3.0], [0, 0.75, -3.0], 50), io, (t) => aula(t, -1),                                        // «Nel 2018 un tribunale di New York respinge alcune delle sue richieste…»
    { post: (ctx, t) => timbro(ctx, t, w('respinge', 12), 319.4, 'RESPINTA', '#D93A2E', 480, 380, -0.14) });
  add(319.4, 'tribunale', C_([0.3, 1.15, -0.8], [0, 0.95, -3.9], 38), C_([0.0, 1.1, -1.2], [0, 0.95, -3.9], 38), io, (t) => aula(t, (t - 320.7) / 1.2),                       // «…e lascia andare avanti le altre»
    { post: (ctx, t) => timbro(ctx, t, w('lascia', 12), 322.8, 'AVANTI', '#2E9E4F', 1400, 380, 0.1) });

  // ---------------------------------------------------------------- LOOP 3 · «Torniamo all'hacker dell'inizio. Perché l'ultimo capitolo della sua storia è di poche settimane fa.»
  const hackerStanza = (t) => {
    if (HOTEL) { S.camera_hotel.update(t, { telefono: 'spento', laptop: 'codice', lampada: 1, chiave: false }); const d = S.camera_hotel.dim, y = 0.446, z = d.zf + 0.29, x = d.sx;
      su('hacker', 'camera_hotel', 'sedia', { seduto: true, chino: [0.3, 0], faccia: faccia('hacker', t, { bocca: 'mezzo' }), guarda: V(x, 0.58, z), mira: { S: mano(x - 0.07, y + 0.006 * Math.sin(t * 18), z), D: mano(x + 0.07, y + 0.006 * Math.sin(t * 21 + 1), z) } }); }
    else { kit(t, { sera: 0.95, portatile: 'scrivania', schermo: 'buio' }); pers('hacker', 'casa', 'scrivania', t, { seduto: true, faccia: { bocca: 'piatta' } }); }
  };
  const SET3 = HOTEL ? 'camera_hotel' : 'casa';
  add(322.9, SET3, HOTEL ? C_([0.5, 1.1, 0.6], [-1.0, 0.55, -1.0], 54) : C_([0.4, 1.4, 0.5], [-0.65, 0.5, -2.0], 42), HOTEL ? C_([-0.1, 1.0, 0.1], [-0.95, 0.5, -1.05], 48) : C_([0.1, 1.3, 0.2], [-0.65, 0.55, -2.0], 42), io, hackerStanza,
    {});
  add(324.9, SET3, HOTEL ? C_([-0.1, 1.0, 0.1], [-0.95, 0.5, -1.05], 48) : C_([0.1, 1.3, 0.2], [-0.65, 0.55, -2.0], 42), HOTEL ? C_([-0.3, 0.95, -0.15], [-0.95, 0.5, -1.05], 42) : C_([-0.2, 0.9, -0.3], [-0.65, 0.55, -2.0], 36), io, hackerStanza,
    { post: (ctx, t) => { calFlip(ctx, t, 325.0, 329.9, w('poche', 13) - 0.1); } });

  // ---------------------------------------------------------------- registra: ogni inquadratura vale fino all'inizio della seguente (nessun buco)
  LISTA.sort((x, y) => x[0] - y[0]).forEach(([a, set, A, B, ez, prep, o], i) => sh(a, i + 1 < LISTA.length ? LISTA[i + 1][0] : FINE, set, A, B, ez, (t, k) => prep(t, k), o));
}
