// cap/b.js — gruppo B: Cap.3 «Hot Coffee» (voce riga 5, 87,6 → 136,9 s) e Cap.4 (riga 6: Alabama 2003, Bangkok 2008, Corte Suprema 2011; 138,6 → 193,1 s).
// Le inquadrature coprono 87,38 → 194,75 s senza buchi (da lì comincia il gruppo C). Set: tribunale, podio, negozio, corte (sets/gta_b.js),
// banco_b e strada_b (istanze mie dei set del gruppo A), cameretta, ufficio, lavoro (del Guè). Oggetti da tavolo: sets/gta_b.js (sezione 5) e sets/gta_a.js.
import * as H from '../regia.js';
import * as SB from '../sets/gta_b.js';
import * as SA from '../sets/gta_a.js';
import { telaViva } from '../sets/aiuti.js';
const { sh, C_, S, P, OGG, io, sta, siede, su, faccia, PI, V, D, M, e, THREE, sm, lerp, clamp, pill, sopraTesta, schermo } = H;
const EA = H.E;

export const SETS = { ...SB.SETS, banco_b: SA.setBanco, strada_b: SA.setStrada };
export const TONO = { ...SB.TONO, banco_b: { ombre: '#0A0610', luci: '#FFE0C0', forza: 0.14 }, strada_b: { ombre: '#10182A', luci: '#FFE4C0', forza: 0.14 } };
export const FILL = { ...SB.FILL, banco_b: 0.5, strada_b: 0.7 };
export const ESPO = { ...SB.ESPO, banco_b: 1.15, strada_b: 1.15 };
export const GUE = ['cameretta', 'ufficio', 'lavoro'];
// le famiglie delle vittime (cap. 4): abiti scuri, ricolorati dai generici
export const NOMI = {
  b_fam1: ['gente_b', { colori: { maglia: '#2A2A34', sotto: '#1C1C24', capelli: '#3A2A22' } }],
  b_fam2: ['papa', { colori: { maglia: '#2A303C', pettorina: '#D8D8E0', sotto: '#1E2028' } }],
  b_fam3: ['donna_c', { colori: { maglia: '#2E2838', pettorina: '#DCD8E4', sotto: '#1E1C26' } }],
  b_fam4: ['moglie', { colori: { maglia: '#243038', sotto: '#1C2028', capelli: '#2A1E18' } }],
};

// ------------------------------------------------------------------ aiuti
const FNT = (px, peso = 900) => M.font(px, peso, 'Sub');
const K = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));                   // 0 → 1 tra a e b
const ERR = new Set();
const sicuro = (id, f) => (...a) => { try { return f(...a); } catch (err) { if (!ERR.has(id)) { ERR.add(id); console.error(`b[${id}]: ${(err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err)}`); } } };
const SH = (a, b, set, A, B, ez, prep, o = {}) => { const id = `${a.toFixed(1)}-${b.toFixed(1)} ${set}`; sh(a, b, set, A, B, ez, sicuro(id, prep), o.post ? { ...o, post: sicuro(id + ' post', o.post) } : o); };
const T = (p, r, k = 0, fb = 0) => { try { return H.w(p, r, k); } catch (err) { console.error(`b: parola «${p}» riga ${r}: ${String(err.message).slice(0, 60)}`); return fb; } };
const TF = (p, r, k = 0, fb = 0) => { try { return H.wf(p, r, k); } catch (err) { return fb; } };
const pop = (g, t, t0, d = 0.3, s = 1) => { const k = K(t, t0, t0 + d); g.visible = k > 0; g.scale.setScalar(Math.max(0.001, s * EA.outBack(k))); return k; };
// una camera «in orbita» attorno a un punto (x, y, z): distanza d, elevazione el (rad), azimut az (rad); `su` = quanto sopra il centro dello schermo cade il punto (frazione dell'altezza: 0,06 ≈ 65 px).
// Serve per i tavoli: gli oggetti restano nella fascia utile (y 200–780 su 1080) e non finiscono sotto la linea del tempo né sotto i sottotitoli.
const BC = (x, y, z, d, el = 0.3, fov = 38, az = 0, su = 0.05) => { const span = 2 * d * Math.tan(fov * PI / 360); return C_([x + d * Math.sin(az) * Math.cos(el), y + d * Math.sin(el), z + d * Math.cos(az) * Math.cos(el)], [x, y - su * span, z], fov); };
// un oggetto in un set (a ogni fotogramma film.js li toglie tutti: si rimettono nel prep)
const mett = (nome, set, x, y, z, ry = 0, o = {}) => { const g = OGG[nome]; if (!g) throw new Error(`oggetto ${nome} non esiste`); S[set].scene.add(g); g.visible = true; g.position.set(x, y, z); g.rotation.set(o.rx || 0, ry, o.rz || 0); g.scale.setScalar(o.s || 1); return g; };
const hash = (a, b = 1) => M.hash01(Math.floor(a), b);
const PARLA = (n, t, a, b, ap = 'aperta', extra = {}) => faccia(n, t, { bocca: H.parla(t, a, b, ap, 'piatta'), ...extra });

// ------------------------------------------------------------------ le icone dei fumetti (disegnate col codice, nessun marchio)
function icoGamepad(c, s = 1, col = '#1E1C24') {
  c.save(); c.scale(s, s); c.fillStyle = col; c.beginPath(); c.moveTo(-58, -18); c.quadraticCurveTo(-58, -36, -40, -36); c.lineTo(40, -36); c.quadraticCurveTo(58, -36, 58, -18);
  c.quadraticCurveTo(66, 12, 70, 34); c.quadraticCurveTo(72, 48, 56, 46); c.quadraticCurveTo(42, 44, 34, 28); c.lineTo(24, 18); c.lineTo(-24, 18); c.lineTo(-34, 28);
  c.quadraticCurveTo(-42, 44, -56, 46); c.quadraticCurveTo(-72, 48, -70, 34); c.quadraticCurveTo(-66, 12, -58, -18); c.closePath(); c.fill();
  c.fillStyle = '#FFFFFF'; c.fillRect(-46, -14, 26, 8); c.fillRect(-37, -23, 8, 26); c.beginPath(); c.arc(26, -12, 6.5, 0, 7); c.fill(); c.beginPath(); c.arc(42, -2, 6.5, 0, 7); c.fill(); c.restore();
}
function icoHacker(c, s = 1) {
  c.save(); c.scale(s, s); c.fillStyle = '#1E1C24'; c.beginPath(); c.moveTo(-52, 52); c.quadraticCurveTo(-58, -10, -34, -34); c.quadraticCurveTo(0, -64, 34, -34); c.quadraticCurveTo(58, -10, 52, 52); c.closePath(); c.fill();
  c.fillStyle = '#000000'; c.beginPath(); c.ellipse(0, -2, 26, 30, 0, 0, 7); c.fill(); c.fillStyle = '#7CFF9A'; c.beginPath(); c.ellipse(-10, -6, 5, 4, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(10, -6, 5, 4, 0, 0, 7); c.fill(); c.restore();
}
function icoCodice(c, s = 1) { c.save(); c.scale(s, s); c.fillStyle = '#1E1C24'; c.font = FNT(66); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('</>', 0, 4); c.restore(); }
function icoLente(c, s = 1) { c.save(); c.scale(s, s); c.strokeStyle = '#1E1C24'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(-8, -8, 30, 0, 7); c.stroke(); c.lineWidth = 16; c.beginPath(); c.moveTo(14, 14); c.lineTo(46, 46); c.stroke(); c.restore(); }
function icoSpunta(c, s = 1, col = '#1BA34A') { c.save(); c.scale(s, s); c.strokeStyle = col; c.lineWidth = 22; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-42, 2); c.lineTo(-12, 34); c.lineTo(44, -34); c.stroke(); c.restore(); }
function icoVieta(c, s = 1, col = '#E62117') { c.save(); c.scale(s, s); c.strokeStyle = col; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 56, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-40, 40); c.lineTo(40, -40); c.stroke(); c.restore(); }
function icoBanconota(c, s = 1) { c.save(); c.scale(s, s); c.fillStyle = '#7FB27C'; c.strokeStyle = '#1E4A2A'; c.lineWidth = 5; c.beginPath(); c.roundRect(-58, -32, 116, 64, 8); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 18, 0, 7); c.stroke(); c.fillStyle = '#1E4A2A'; c.font = FNT(26); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 2); c.restore(); }
// un fumetto con un'icona dentro: x, y = il centro; disegna(ctx, scala) disegna l'icona centrata in (0, 0)
function fumettoIco(ctx, x, y, k, disegna, { w = 190, h = 150, coda = -1, pensiero = false, colore = '#FFFFFF' } = {}) {
  if (k <= 0) return; const s = EA.outBack(clamp(k)); ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = colore; ctx.strokeStyle = '#111014'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.4); ctx.fill(); ctx.stroke();
  if (pensiero) { for (const [dx, dy, r] of [[coda * w * 0.2, h / 2 + 16, 11], [coda * w * 0.28, h / 2 + 38, 7]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill(); ctx.stroke(); } }
  else { ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 14, h / 2 - 3); ctx.lineTo(coda * w * 0.28, h / 2 + 26); ctx.lineTo(coda * w * 0.15 + 14, h / 2 - 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(coda * w * 0.15 - 14, h / 2); ctx.lineTo(coda * w * 0.28, h / 2 + 26); ctx.lineTo(coda * w * 0.15 + 14, h / 2); ctx.stroke(); }
  disegna(ctx, h / 150); ctx.restore();
}
const fumettoTra = (ctx, t, t0, t1, x, y, dis, o) => { const k = sm(t0, t0 + 0.12, t) * (1 - sm(t1 - 0.2, t1, t)); if (k > 0) fumettoIco(ctx, x, y, clamp((t - t0) / 0.28) * (1 - sm(t1 - 0.2, t1, t)), dis, o); };
// una scritta grande (compare a t0, sparisce a t1)
const GR = (ctx, testo, x, y, t, t0, t1, o = {}) => { const k = sm(t0, t0 + 0.25, t) * (1 - sm(t1 - 0.3, t1, t)); if (k > 0) D.scritta(ctx, testo, x, y, k, o); };
// una pillola con il nome in un punto del mondo (per i negozi, le aziende…)
const PILLOLA = (ctx, testo, p3, t0, t1, t, o = {}) => { const k = sm(t0, t0 + 0.4, t) * (1 - sm(t1 - 0.25, t1, t)); if (k <= 0) return; const [x, y] = schermo(V(...p3)); D.nome(ctx, x, y, testo, k, { colore: o.colore || '#FFFFFF', dim: o.dim || 36 }); };

// ------------------------------------------------------------------ gli oggetti
function mosaicoSuCavalletto() {
  const g = new THREE.Group(), m = SB.mosaico(), nero = H.pbr('#14141A', { rough: 0.45, metal: 0.3 });
  m.position.set(0, 0.055 + m.alto / 2, 0); m.rotation.x = -0.1; g.add(m);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.16), nero); base.position.y = 0.007; base.castShadow = true; base.receiveShadow = true; g.add(base);
  for (const sx of [-0.17, 0.17]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.02), nero); p.position.set(sx, 0.06, -0.02); p.castShadow = true; g.add(p); const q = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.2, 0.014), nero); q.position.set(sx, 0.1, -0.075); q.rotation.x = 0.55; q.castShadow = true; g.add(q); }
  g.mostra = m.mostra; g.alto = 0.055 + m.alto; g.larg = m.larg; g.pannello = m; return g;
}
function schermoPC() {
  const tx = telaViva(512, 410), g = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: true }));
  g.disegna = (k, hot) => tx.ridisegna(`s${Math.round(clamp(k) * 40)}|${hot > 0 ? 1 : 0}`, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#12449E'); gr.addColorStop(1, '#0A2462'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2A62C8'; c.fillRect(0, 0, w, h * 0.12); c.fillStyle = '#F4F0E6'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w * (0.05 + i * 0.045), h * 0.06, 6, 0, 7); c.fill(); }
    // la nuvola con la freccia in su (caricamento)
    c.fillStyle = '#E8F0FF'; c.beginPath(); c.arc(w * 0.46, h * 0.3, h * 0.07, PI * 0.5, PI * 1.5); c.arc(w * 0.53, h * 0.25, h * 0.085, PI * 1.1, PI * 1.95); c.arc(w * 0.6, h * 0.31, h * 0.065, PI * 1.5, PI * 0.5); c.closePath(); c.fill();
    c.fillStyle = '#12449E'; c.beginPath(); c.moveTo(w * 0.53, h * 0.17); c.lineTo(w * 0.585, h * 0.265); c.lineTo(w * 0.555, h * 0.265); c.lineTo(w * 0.555, h * 0.345); c.lineTo(w * 0.505, h * 0.345); c.lineTo(w * 0.505, h * 0.265); c.lineTo(w * 0.475, h * 0.265); c.closePath(); c.fill();
    if (hot > 0) { c.fillStyle = '#FFE08A'; c.font = FNT(h * 0.13); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HOT COFFEE', w / 2, h * 0.55); }
    c.fillStyle = '#071638'; c.beginPath(); c.roundRect(w * 0.12, h * 0.7, w * 0.76, h * 0.1, 8); c.fill(); c.fillStyle = '#4CE08A'; c.beginPath(); c.roundRect(w * 0.12, h * 0.7, Math.max(0.001, w * 0.76 * clamp(k)), h * 0.1, 8); c.fill();
    c.strokeStyle = '#BFD4FF'; c.lineWidth = 3; c.beginPath(); c.roundRect(w * 0.12, h * 0.7, w * 0.76, h * 0.1, 8); c.stroke();
  });
  g.disegna(0, 0); return g;
}
// l'impronta di un timbro che resta sul foglio dopo che il timbro si alza (condivide geometria e materiale dell'impronta del timbro)
function impronta(timbro) { const g = new THREE.Group(), m = new THREE.Mesh(timbro.impronta.geometry, timbro.impronta.material); m.rotation.x = -PI / 2; m.visible = true; g.add(m); return g; }
export async function oggetti() {
  const O = OGG;
  O.b_sch = schermoPC();
  O.b_luc = SB.lucchetto(); O.b_mos = mosaicoSuCavalletto();
  O.b_gioco = SA.scatolaGioco('#E8B33A', { titolo: 'GTA' });
  O.b_scat1 = SA.scatolaGioco('#2F7FD0', { titolo: 'GIOCO', dim: 1 }); O.b_scat2 = SA.scatolaGioco('#D8483C', { titolo: 'GIOCO', dim: 1 }); O.b_scat3 = SA.scatolaGioco('#3AA66A', { titolo: 'GIOCO', dim: 1 });
  O.b_fog = SB.foglio({ titolo: 'RAPPORTO', sotto: 'CLASSIFICAZIONE', righe: 11, seme: 4 });
  O.b_dis1 = SA.disco(0.075); O.b_dis2 = SA.disco(0.075); O.b_dis3 = SA.disco(0.075);
  O.b_nera = (() => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.012), H.pbr('#07070A', { rough: 0.3, metal: 0.4, env: 0.6 })); m.castShadow = true; g.add(m); return g; })();
  O.b_cal = SA.calendario(19, 7, 2005); O.b_ade = SB.adesivo({ davanti: '17+', dietro: 'ADULTI' });
  O.b_stop = SB.segnaleStop(); O.b_mese = SB.meseCal('SETTEMBRE');
  O.b_cart = SB.cartella('INDAGINE'); O.b_timbA = SA.timbro('ARCHIVIATA', { larg: 0.1 }); O.b_ban = SA.banconota();
  O.b_impA = impronta(O.b_timbA);
  // cap. 4
  O.b_man = SB.manette(); O.b_chi = SB.chiavi(); O.b_fon = SB.fondina(); O.b_ber1 = SB.berretto(); O.b_ber2 = SB.berretto(); O.b_cuf = SB.cuffie();
  O.b_can1 = SB.candela({ seme: 1 }); O.b_can2 = SB.candela({ seme: 2, alta: 0.06 }); O.b_can3 = SB.candela({ seme: 3, alta: 0.08 });
  O.b_mart = SA.martelletto(); O.b_reg = SB.registratore(); O.b_tax = SB.insegnaTaxi();
  O.b_fog2 = SB.foglio({ titolo: 'LEGGE', sotto: '', righe: 10, seme: 7 }); O.b_timbB = SA.timbro('ANNULLATA', { larg: 0.11 });
  O.b_pan = SA.pannello(0.7, 0.4, { sfondo: '#101420', cornice: '#C9A24E', px: 1024 });
}

// ------------------------------------------------------------------ i tempi dalle parole (riga 5 = Cap.3, riga 6 = Cap.4)
const EV = {};
export function eventi() {
  const r5 = (p, k, fb) => T(p, 5, k, fb), r6 = (p, k, fb) => T(p, 6, k, fb);
  Object.assign(EV, {
    ini: H.T0(5), c4: H.T0(6), fine: H.T0(7),
    // riga 5
    a2005: r5('2005', 0, 88.22), appass: r5('appassionato', 0, 89.30), online: r5('online', 0, 90.38), modifica: r5('modifica', 0, 91.18), hot: r5('Hot', 0, 92.14),
    sblocca: r5('Sblocca', 0, 93.28), sesso: r5('sesso', 0, 94.52), san: r5('San', 0, 95.16),
    rock1: r5('Rockstar', 0, 96.28), hacker: r5('hacker', 0, 97.44), manomesso: r5('manomesso', 0, 98.22), codice1: r5('codice', 0, 98.90),
    ma: r5('Ma', 0, 99.54), ente: r5("l'ente", 0, 99.94), classif: r5('classificazioni', 0, 100.88), videogiochi: r5('videogiochi', 0, 101.82),
    scrive: r5('scrive', 0, 102.46), cosa: r5('cosa', 0, 103.32), scene: r5('scene', 0, 104.32), disco: r5('disco', 0, 105.20), complete: r5('complete', 0, 106.10),
    senza1: r5('senza', 0, 106.92), modifiche: r5('modifiche', 0, 107.20), tutte: r5('tutte', 0, 108.20), tre: r5('tre', 0, 108.70), versioni: r5('versioni', 0, 108.94),
    rock2: r5('Rockstar', 1, 109.78), nascoste: r5('nascoste', 0, 110.84), non1: r5('non', 0, 111.66), cancellate: r5('cancellate', 0, 111.90),
    il20: r5('20', 0, 113.32), luglio: r5('luglio', 0, 113.56), bollino: r5('bollino', 0, 114.18), cambia: r5('cambia', 0, 114.56), maggiori: r5('maggiori', 0, 115.52),
    dicias: r5('diciassette', 0, 116.36), anniF: TF('anni', 5, 0, 117.2), solo: r5('solo', 0, 117.66), adulti: r5('adulti', 0, 118.40),
    catene: r5('catene', 0, 119.70), walmart: r5('Walmart', 0, 120.90), best: r5('Best', 0, 121.66), smettono: r5('smettono', 0, 122.18), venderlo: r5('venderlo', 0, 123.02),
    hillary: r5('Hillary', 0, 123.90), senato: r5('Senato', 0, 125.40), chiede: r5('chiede', 0, 125.98), indag1: r5("un'indagine", 0, 126.38), federale: r5('federale', 0, 126.96),
    take2: r5('Take-Two', 0, 127.70), sospende: r5('sospende', 0, 128.34), produzione: r5('produzione', 0, 129.12), settembre: r5('settembre', 0, 130.32),
    rimette: r5('rimette', 0, 130.78), vendita: r5('vendita', 0, 131.42), versione: r5('versione', 0, 131.94), senza2: r5('senza', 1, 132.38), codice2: r5('codice', 1, 132.98),
    indag2: r5("L'indagine", 0, 133.60), finisce: r5('finisce', 0, 134.48), y2006: r5('2006', 0, 135.20), senza3: r5('senza', 2, 136.28), multa: r5('multa', 0, 136.48), fine5: H.F(5),
    // riga 6
    poi: r6('Poi', 0, 138.56), gravi: r6('gravi', 0, 140.18),
    y2003: r6('2003', 0, 141.24), alabama: r6('Alabama', 0, 142.18), arrestata: r6('arrestata', 0, 143.44), furto: r6('furto', 0, 144.30), dauto: r6("d'auto", 0, 144.58),
    impossesso: r6('impossessò', 0, 145.24), pistola: r6('pistola', 0, 146.06), agente: r6('agente', 0, 146.72), uccise: r6('uccise', 0, 147.38), due: r6('due', 0, 147.80),
    poliziotti: r6('poliziotti', 0, 148.10), persona2: r6('persona', 1, 149.12), centralino: r6('centralino', 0, 149.68),
    condanna: r6('condanna', 0, 150.82), morte: r6('morte', 0, 152.10),
    avvocati: r6('avvocati', 0, 153.24), gioco1: r6('gioco', 0, 155.08), ruolo: r6('ruolo', 0, 156.10), giudice1: r6('giudice', 0, 157.04), non2: r6('non', 0, 157.46), permise: r6('permise', 0, 157.90),
    famiglie: r6('famiglie', 0, 158.88), vittime: r6('vittime', 0, 159.46), causa1: r6('causa', 0, 160.42), produceva: r6('produceva', 0, 161.02), vendeva: r6('vendeva', 0, 161.78), gioco2: r6('gioco', 1, 162.28),
    y2008: r6('2008', 0, 163.28), bangkok: r6('Bangkok', 0, 164.30), confesso: r6('confessò', 0, 165.48), rapinato: r6('rapinato', 0, 166.28), ucciso: r6('ucciso', 0, 167.00), tassista: r6('tassista', 0, 167.52),
    disse: r6('Disse', 0, 168.36), polizia: r6('polizia', 0, 168.92), facile: r6('facile', 0, 170.70), gioco3: r6('gioco', 2, 171.60),
    distributore: r6('distributore', 0, 172.48), ritiro: r6('ritirò', 0, 173.16), gta4: r6('GTA', 0, 173.76), negozi: r6('negozi', 0, 174.84), thai: r6('thailandesi', 0, 175.26),
    rock3: r6('Rockstar', 0, 176.36), commento: r6('commentò', 0, 177.16),
    y2011: r6('2011', 0, 178.38), corte: r6('Corte', 0, 179.44), suprema: r6('Suprema', 0, 179.72), annullo: r6('annullò', 0, 181.04), legge: r6('legge', 0, 181.90), california: r6('California', 0, 182.38),
    vietava: r6('vietava', 0, 183.22), minori: r6('minori', 0, 184.30), violenti: r6('violenti', 0, 185.42),
    sette: r6('Sette', 0, 186.30), giudici: r6('giudici', 0, 186.76), su: r6('su', 0, 187.22), nove: r6('nove', 0, 187.40), studi: r6('studi', 0, 188.90), correl: r6('correlazione', 0, 190.60),
    non3: r6('non', 2, 191.76), rapporto: r6('rapporto', 0, 192.22), causa2: r6('causa', 1, 192.76), fine6: H.F(6),
  });
  for (const [k, v] of Object.entries(EV)) e['b_' + k] = v;
}

// ------------------------------------------------------------------ il personaggio al PC (cameretta)
function modder(t, o = {}) {
  const a = Math.sin(t * 15) * 0.012, b = Math.sin(t * 15 + 1.7) * 0.012;
  siede('modder', S.cameretta.scene, 0.5, -1.22, PI, {
    faccia: faccia('modder', t, { bocca: o.bocca || 'mezzo' }), chino: [0.22, 0], testa: [0.2, 0, 0],
    braccia: { S: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17 + a, 0.09], forma: 'aperta' }, D: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17 + b, 0.09], forma: 'aperta' } } }, 0.258);
}
const banco = (t, o = {}) => S.banco_b.update(t, { polvere: 1, ...o });
const FC = (n, t, o = {}) => faccia(n, t, o);

// ================================================================== CAP. 3 — «Hot Coffee» (87,4 → 138,4 s)
function cap3() {
  const t0 = EV.ini;
  H.luogo(t0 + 0.2, EV.sblocca - 0.4, 'USA', 2005);
  // 1 — A metà del 2005: la cameretta di notte, il modder al PC
  SH(t0, EV.appass - 0.1, 'cameretta', C_([1.7, 0.7, -0.2], [0.5, 0.62, -1.5], 50), C_([1.25, 0.8, -0.5], [0.45, 0.64, -1.55], 44), io, (t) => { S.cameretta.update(t, { modo: 'notte', abatjour: 1 }); modder(t); }, { espo: 1.3 });
  // 2 — un appassionato diffonde online: dal lato, il suo profilo davanti al monitor
  SH(EV.appass - 0.1, EV.modifica - 0.05, 'cameretta', C_([1.55, 0.9, -1.55], [0.45, 0.72, -1.55], 46), C_([1.3, 0.88, -1.5], [0.45, 0.72, -1.55], 42), io, (t) => { S.cameretta.update(t, { modo: 'notte', abatjour: 1 }); modder(t, { bocca: 'sorriso' }); }, { espo: 1.3 });
  // 3 — una modifica chiamata «Hot Coffee»: il monitor, la barra che si riempie
  SH(EV.modifica - 0.05, EV.sblocca - 0.08, 'cameretta', C_([1.05, 0.8, -0.95], [0.46, 0.65, -1.75], 36), C_([0.95, 0.74, -1.2], [0.46, 0.65, -1.75], 32), io, (t) => {
    S.cameretta.update(t, { modo: 'notte', abatjour: 1 }); modder(t, { bocca: 'sorriso' });
    const s = mett('b_sch', 'cameretta', 0.45, 0.6455, -1.745, 0); s.disegna(K(t, EV.modifica, EV.hot + 1.6), t > EV.hot ? 1 : 0);
  }, { dof: 0.8 });
  // 4 — sblocca una scena di sesso dentro «San Andreas»: il lucchetto si apre, il riquadro «censurato», la scatola
  SH(EV.sblocca - 0.08, EV.rock1 - 0.08, 'banco_b', BC(0.02, 0.56, -0.02, 1.32, 0.28, 38, 0, 0.05), BC(0.04, 0.55, -0.02, 1.12, 0.3, 38, 0.12, 0.05), io, (t) => {
    banco(t, { fondo: 'viola', luce: 0.9 });
    mett('b_luc', 'banco_b', -0.22, 0.42, 0.1, 0.18).apri(K(t, EV.sblocca + 0.05, EV.sblocca + 0.9));
    const m = mett('b_mos', 'banco_b', 0.0, 0.42, -0.12, 0, { s: 0.9 }); m.mostra(K(t, EV.sesso - 0.1, EV.sesso + 0.75));
    const g = mett('b_gioco', 'banco_b', 0.27, 0.42, 0.06, -0.3); pop(g, t, EV.san);
  }, { dof: 0.9 });
  // 5 — Rockstar parla di hacker che hanno manomesso il codice: la conferenza stampa
  SH(EV.rock1 - 0.08, EV.ma - 0.1, 'podio', C_([0.45, 1.6, 4.4], [0, 0.85, -1.5], 21), C_([0.15, 1.55, 4.0], [0, 0.85, -1.5], 18), io, (t) => {
    S.podio.update(t, { flash: (tt) => (hash(tt * 5, 3) > 0.62 ? 0.45 : 0.05), alo: 0.1 });
    su('dirigente2', 'podio', 'leggio', { faccia: PARLA('dirigente2', t, EV.rock1, EV.ma - 0.2) });
  }, { post: (ctx, t) => {
    pill(ctx, 'dirigente2', 'Rockstar', EV.rock1, EV.ma - 0.1, t);
    const s = sopraTesta('dirigente2'); if (!s) return;
    fumettoTra(ctx, t, EV.hacker - 0.1, EV.manomesso + 0.3, s[0] + 230, s[1] - 120, (c, k) => icoHacker(c, k), { coda: -1 });
    fumettoTra(ctx, t, EV.codice1 - 0.15, EV.ma - 0.05, s[0] + 230, s[1] - 120, (c, k) => icoCodice(c, k), { coda: -1, w: 230 });
  } });
  // 6 — l'ente che assegna le classificazioni ai videogiochi: l'ufficio
  SH(EV.ma - 0.1, EV.scrive - 0.05, 'ufficio', C_([0.9, 0.95, 1.6], [0, 0.6, -0.8], 44), C_([0.5, 0.92, 1.3], [0, 0.6, -0.8], 42), io, (t) => {
    S.ufficio.update(t, { tanta: false, oro: false, nomi: 0, arredo: true });
    siede('dirigente4', S.ufficio.scene, 0, -1.0, 0, { faccia: PARLA('dirigente4', t, EV.ente, EV.scrive - 0.3, 'aperta') }, 0.26);
    siede('collega1', S.ufficio.scene, -0.3, 0.2, PI, { faccia: faccia('collega1', t, { bocca: 'piatta' }) }, 0.26);
    mett('b_scat1', 'ufficio', -0.12, 0.42, -0.5, 0.2); mett('b_scat2', 'ufficio', 0.04, 0.42, -0.52, -0.05); mett('b_scat3', 'ufficio', 0.2, 0.42, -0.5, -0.25);
  }, { post: (ctx, t) => pill(ctx, 'dirigente4', 'ESRB', EV.ente, EV.scrive - 0.1, t) });
  // 7 — scrive un'altra cosa: il foglio che si riempie, la riga rossa
  SH(EV.scrive - 0.05, EV.scene - 0.4, 'banco_b', BC(0, 0.43, 0.12, 0.98, 0.95, 36, 0.05, 0), BC(0, 0.43, 0.12, 0.88, 1.0, 34, -0.05, 0), io, (t) => {
    banco(t, { fondo: 'bordo', luce: 0.7 });
    const f = mett('b_fog', 'banco_b', 0, 0.42, 0.12, 0.06, { s: 1.2 }); f.scrivi(K(t, EV.scrive + 0.05, EV.cosa + 0.45), K(t, EV.cosa + 0.25, EV.cosa + 0.85));
  }, { dof: 0.9 });
  // 8 — quelle scene sono già sul disco, complete e senza modifiche: il disco gira, il riquadro, la spunta
  SH(EV.scene - 0.4, EV.tutte - 0.1, 'banco_b', BC(0, 0.52, 0, 1.3, 0.28, 38, -0.1, 0.03), BC(0.02, 0.52, 0, 1.18, 0.3, 38, 0.1, 0.03), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.9 });
    const m = mett('b_mos', 'banco_b', 0.08, 0.42, -0.14, 0, { s: 0.85 }); m.mostra(1);
    const d = mett('b_dis1', 'banco_b', -0.14, 0.432, 0.1, 0); d.rotation.y = t * 2.6; d.position.y = 0.432 + 0.012 * Math.sin(t * 2);
  }, { dof: 0.9, post: (ctx, t) => { const [x, y] = schermo(V(0.3, 0.62, -0.1)); const k = clamp((t - EV.modifiche) / 0.3) * (1 - sm(EV.tutte - 0.25, EV.tutte - 0.05, t)); if (k > 0) fumettoIco(ctx, x, y - 20, k, (c, s) => icoSpunta(c, s * 1.1), { w: 150, h: 130, coda: -1 }); } });
  // 9 — in tutte e tre le versioni: tre dischi, il «3»
  SH(EV.tutte - 0.1, EV.rock2 - 0.1, 'banco_b', BC(0, 0.45, 0, 1.0, 0.32, 38, 0, -0.04), BC(0, 0.45, 0, 0.9, 0.36, 38, 0, -0.04), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.55 });
    [-0.17, 0.0, 0.17].forEach((x, i) => { const d = mett('b_dis' + (i + 1), 'banco_b', x, 0.432 + (i === 1 ? 0.006 : 0), 0.0, 0); pop(d, t, EV.tutte + 0.12 * i, 0.25); d.rotation.y = t * (2 + i * 0.5); });
  }, { dof: 0.9, post: (ctx, t) => GR(ctx, '3', 960, 330, t, EV.tre - 0.05, EV.rock2 - 0.1, { dim: 220, colore: '#FFD23F', glow: 'rgba(255,210,63,0.7)' }) });
  // 10 — Rockstar le aveva nascoste, non cancellate: un pannello nero copre il riquadro, poi scivola via
  SH(EV.rock2 - 0.1, EV.il20 - 0.6, 'banco_b', BC(0.12, 0.6, -0.1, 1.35, 0.2, 38, 0, -0.03), BC(0.1, 0.6, -0.1, 1.2, 0.22, 38, 0, -0.03), io, (t) => {
    banco(t, { fondo: 'nero', luce: 0.55 });
    mett('b_mos', 'banco_b', 0.0, 0.42, -0.14, 0, { s: 0.85 }).mostra(1);
    const sl = EA.inOutCubic(K(t, EV.non1 - 0.05, EV.non1 + 0.55));
    const n = mett('b_nera', 'banco_b', sl * 0.62, 0.42 + 0.19, -0.1, 0); n.visible = sl < 0.99;
  }, { dof: 0.8, post: (ctx, t) => { GR(ctx, 'NASCOSTE', 960, 270, t, EV.nascoste - 0.1, EV.non1 - 0.05, { dim: 130, colore: '#FFFFFF' }); GR(ctx, 'NON CANCELLATE', 960, 270, t, EV.non1, EV.il20 - 0.7, { dim: 120, colore: '#FFD23F' }); } });
  // 11 — il 20 luglio: il calendario, la pagina che si stacca
  SH(EV.il20 - 0.6, EV.bollino - 0.2, 'banco_b', BC(0, 0.6, 0, 1.05, 0.22, 36, 0, 0.02), BC(0, 0.6, 0, 0.92, 0.24, 34, 0, 0.02), io, (t) => {
    banco(t, { fondo: 'rosso', luce: 0.7 });
    const c = mett('b_cal', 'banco_b', 0, 0.42, 0, 0), ini = EV.il20 - 0.25; c.imposta(t < ini ? 19 : 20, 7, 2005); c.volta(K(t, ini, ini + 0.7), 19, 7, 2005);
  }, { dof: 0.9, espo: 0.85 });
  // 12 — il bollino cambia: da «maggiori di diciassette anni» a «solo per adulti»
  SH(EV.bollino - 0.2, EV.catene - 0.3, 'banco_b', BC(0, 0.55, 0, 1.25, 0.2, 38, -0.12, 0), BC(0, 0.55, 0, 1.1, 0.2, 38, 0.12, 0), io, (t) => {
    banco(t, { fondo: 'rosso', luce: 0.85 });
    mett('b_ade', 'banco_b', 0, 0.42, 0, 0).volta(K(t, EV.anniF + 0.05, EV.solo + 0.4));
  }, { dof: 0.9 });
  // 13 — le grandi catene americane, come Walmart e Best Buy: il negozio pieno
  SH(EV.catene - 0.3, EV.smettono - 0.2, 'negozio', C_([-1.4, 1.1, 1.8], [0.3, 0.72, -2.4], 54), C_([-0.9, 1.05, 1.2], [0.45, 0.72, -2.4], 50), io, (t) => {
    S.negozio.update(t, { sgombero: 0, gta: 1 });
    su('commesso', 'negozio', 'cassa', { faccia: faccia('commesso', t, { bocca: 'piatta' }) });
    su('cliente1', 'negozio', 'scaffale_s', { faccia: FC('cliente1', t) }); su('cliente2', 'negozio', 'scaffale_d', { faccia: FC('cliente2', t) });
  }, { post: (ctx, t) => { PILLOLA(ctx, 'Walmart', [-1.9, 1.62, -2.3], EV.walmart, EV.smettono, t); PILLOLA(ctx, 'Best Buy', [1.9, 1.62, -2.3], EV.best, EV.smettono, t); } });
  // 14 — smettono di venderlo: gli scaffali si svuotano
  SH(EV.smettono - 0.2, EV.hillary - 0.1, 'negozio', C_([-0.4, 0.95, 1.4], [0.2, 0.75, -2.5], 52), C_([0.2, 0.9, 0.9], [0.1, 0.75, -2.5], 50), io, (t) => {
    S.negozio.update(t, { sgombero: EA.inOutCubic(K(t, EV.smettono, EV.venderlo + 0.2)), gta: 1 });
    su('commesso', 'negozio', 'cassa', { faccia: faccia('commesso', t, { bocca: 'triste' }) });
    su('cliente1', 'negozio', 'scaffale_s', { faccia: FC('cliente1', t) }); su('cliente2', 'negozio', 'scaffale_d', { faccia: FC('cliente2', t) });
  });
  // 15 — Hillary Clinton, allora in Senato, chiede un'indagine federale
  SH(EV.hillary - 0.1, EV.take2 - 0.1, 'podio', C_([-0.4, 1.6, 4.4], [0, 0.85, -1.5], 21), C_([-0.12, 1.55, 4.0], [0, 0.85, -1.5], 18), io, (t) => {
    S.podio.update(t, { flash: (tt) => (hash(tt * 4, 5) > 0.7 ? 0.4 : 0.05), alo: 0.1 });
    su('senatrice', 'podio', 'leggio', { faccia: PARLA('senatrice', t, EV.hillary, EV.federale + 0.3) });
  }, { post: (ctx, t) => {
    pill(ctx, 'senatrice', 'Hillary Clinton', EV.hillary, EV.chiede, t);
    const s = sopraTesta('senatrice'); if (!s) return; fumettoTra(ctx, t, EV.indag1 - 0.1, EV.take2 - 0.2, s[0] + 230, s[1] - 120, (c, k) => icoLente(c, k * 1.1), { coda: -1, w: 170 });
  } });
  // 16 — Take-Two sospende la produzione: il magazzino, il segnale di STOP
  SH(EV.take2 - 0.1, EV.settembre - 0.55, 'lavoro', C_([20.7, 0.95, 1.5], [19.7, 0.6, -1.5], 46), C_([20.3, 0.92, 1.2], [19.9, 0.6, -1.5], 44), io, (t) => {
    S.lavoro.update && S.lavoro.update(t, {});
    sta('dirigente', S.lavoro.scene, 19.7, 0, -0.55, 0.45, { faccia: PARLA('dirigente', t, EV.take2, EV.produzione + 0.4) });
    const s = mett('b_stop', 'lavoro', 20.45, 0, -0.55, 0.3); pop(s, t, EV.sospende - 0.05, 0.35, 2.2);
  }, { post: (ctx, t) => pill(ctx, 'dirigente', 'Take-Two', EV.take2, EV.settembre - 0.5, t) });
  // 17 — a settembre: il calendario del mese
  SH(EV.settembre - 0.55, EV.rimette - 0.1, 'banco_b', BC(0, 0.5, 0, 1.15, 0.2, 36, 0, 0), BC(0, 0.5, 0, 1.0, 0.22, 34, 0, 0), io, (t) => { banco(t, { fondo: 'verde', luce: 1 }); mett('b_mese', 'banco_b', 0, 0.42, 0, 0); }, { dof: 0.9 });
  // 18 — rimette in vendita una versione senza quel codice: gli scaffali si riempiono, il «codice» barrato
  SH(EV.rimette - 0.1, EV.indag2 - 0.1, 'negozio', C_([-2.0, 1.0, 1.0], [0.3, 0.75, -2.5], 50), C_([-0.8, 0.95, 1.4], [0.4, 0.75, -2.5], 48), io, (t) => {
    S.negozio.update(t, { sgombero: 1 - EA.inOutCubic(K(t, EV.rimette, EV.versione + 0.3)), gta: 1 });
    su('commesso', 'negozio', 'cassa', { faccia: faccia('commesso', t, { bocca: 'sorriso' }) });
    su('cliente1', 'negozio', 'scaffale_s', { faccia: FC('cliente1', t) }); su('cliente3', 'negozio', 'scaffale_d', { faccia: FC('cliente3', t) });
  }, { post: (ctx, t) => { const k = clamp((t - (EV.senza2 - 0.05)) / 0.3) * (1 - sm(EV.indag2 - 0.3, EV.indag2 - 0.1, t)); if (k > 0) { fumettoIco(ctx, 1210, 380, k, (c, s) => { icoCodice(c, s); icoVieta(c, s * 0.85); }, { w: 250, h: 170, coda: -1 }); } } });
  // 19 — l'indagine finisce nel 2006: la cartella
  SH(EV.indag2 - 0.1, EV.senza3 - 0.35, 'banco_b', BC(0, 0.43, 0.1, 1.0, 0.8, 36, 0.1, -0.02), BC(0, 0.43, 0.1, 0.88, 0.9, 34, 0, -0.02), io, (t) => {
    banco(t, { fondo: 'grigio', luce: 1 });
    mett('b_cart', 'banco_b', 0, 0.42, 0.1, 0.1, { s: 1.5 });
  }, { dof: 0.9, post: (ctx, t) => GR(ctx, '2006', 960, 270, t, EV.y2006 - 0.05, EV.senza3 - 0.2, { dim: 190, colore: '#FFFFFF' }) });
  // 20 — senza multa: il timbro «ARCHIVIATA» sulla cartella, la banconota barrata
  SH(EV.senza3 - 0.35, EV.c4, 'banco_b', BC(0, 0.43, 0.1, 0.95, 0.7, 36, 0.05, 0), BC(0, 0.45, 0.1, 1.0, 0.75, 36, 0, 0), io, (t) => {
    banco(t, { fondo: 'grigio', luce: 1 });
    mett('b_cart', 'banco_b', 0, 0.42, 0.1, 0.1, { s: 1.5 });
    const kk = K(t, EV.senza3 - 0.25, EV.senza3 + 0.08) * (1 - K(t, EV.senza3 + 0.6, EV.senza3 + 1.1));
    mett('b_timbA', 'banco_b', 0.0, 0.441, 0.1675, 0.1, { s: 1.5 }).premi(kk);
    const im = mett('b_impA', 'banco_b', 0.0, 0.4428, 0.175, 0.1, { s: 1.5 }); im.visible = t > EV.senza3 + 0.06;
  }, { dof: 0.9, post: (ctx, t) => { const k = clamp((t - EV.multa) / 0.3) * (1 - sm(EV.c4 - 0.6, EV.c4 - 0.3, t)); if (k > 0) fumettoIco(ctx, 960, 340, k, (c, s) => { icoBanconota(c, s * 1.2); icoVieta(c, s * 1.1); }, { w: 250, h: 180, coda: -1 }); } });
}

// ================================================================== CAP. 4 — Alabama, Bangkok, Corte Suprema (138,4 → 194,75 s)
function cap4() {
  // (in costruzione: per ora la polvere sul tavolo fino alla fine)
  SH(EV.c4, H.T0(7), 'banco_b', C_([0, 0.8, 1.05], [0, 0.45, 0], 36), C_([0, 0.7, 0.9], [0, 0.45, 0], 36), io, (t) => { banco(t, { fondo: 'rosso' }); });
}

export function inquadrature() { cap3(); cap4(); }
