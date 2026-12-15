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
  O.b_man = SB.manette(); O.b_chi = SB.chiavi(); O.b_fon = SB.fondina({ colore: '#B98A52' }); O.b_ber1 = SB.berretto(); O.b_ber2 = SB.berretto(); O.b_cuf = SB.cuffie({ colore: '#4A4E64' });
  O.b_can1 = SB.candela({ seme: 1 }); O.b_can2 = SB.candela({ seme: 2, alta: 0.06 }); O.b_can3 = SB.candela({ seme: 3, alta: 0.08 });
  O.b_mart = SA.martelletto(); O.b_reg = SB.registratore(); O.b_tax = SB.insegnaTaxi();
  O.b_fog2 = SB.foglio({ titolo: 'LEGGE', sotto: '', righe: 10, seme: 7 }); O.b_timbB = SA.timbro('ANNULLATA', { larg: 0.11 });
  O.b_pan = SA.pannello(0.7, 0.4, { sfondo: '#101420', cornice: '#C9A24E', px: 1024 });
  O.b_acc = SB.cartella('ACCUSE', { colore: '#C4513E' }); O.b_impB = impronta(O.b_timbB);
  O.b_stu1 = SB.cartella('STUDI', { colore: '#4F7CAC' }); O.b_stu2 = SB.cartella('STUDI', { colore: '#5B8E6A' }); O.b_stu3 = SB.cartella('STUDI', { colore: '#B58A4A' });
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
    poi: r6('Poi', 0, 138.56), accuse: r6('accuse', 0, 139.64), gravi: r6('gravi', 0, 140.18),
    y2003: r6('2003', 0, 141.24), alabama: r6('Alabama', 0, 142.18), arrestata: r6('arrestata', 0, 143.44), furto: r6('furto', 0, 144.30), dauto: r6("d'auto", 0, 144.58),
    impossesso: r6('impossessò', 0, 145.24), pistola: r6('pistola', 0, 146.06), agente: r6('agente', 0, 146.72), uccise: r6('uccise', 0, 147.38), due: r6('due', 0, 147.80),
    poliziotti: r6('poliziotti', 0, 148.10), persona2: r6('persona', 1, 149.12), centralino: r6('centralino', 0, 149.68),
    condanna: r6('condanna', 0, 150.82), pena: r6('pena', 0, 151.76), morte: r6('morte', 0, 152.10),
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
    S.podio.update(t, { flash: (tt) => (hash(tt * 4, 5) > 0.7 ? 0.4 : 0.05), alo: 0.1, chiave: 0.3 });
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
// Niente vittime, niente armi puntate, niente pena mostrata: solo simboli (manette, chiavi, fondina vuota, berretti con la candela, il martelletto, le cartelle, i fogli).
const kMart = (t, T, D = 1.2) => (t - (T - 0.5 * D)) / D;                               // il martello del tribunale: il primo colpo cade a T (il secondo a T + 0,19)
// una candela sul banco: compare a t0 e si accende subito dopo
const candelaSu = (nome, x, z, t, t0, s = 2.0) => { const g = mett(nome, 'banco_b', x, 0.42, z, 0, { s }); pop(g, t, t0, 0.3, s); g.fiamma(t, K(t, t0 + 0.1, t0 + 0.4)); return g; };
// il grafico di «correlazione»: due curve che salgono insieme (k = quanto è disegnato, 0…1); niente testo, solo un pallino con l'icona in cima a ogni curva
function grafico(c, w, h, k) {
  c.fillStyle = '#0E1220'; c.fillRect(0, 0, w, h);
  const x0 = 80, x1 = w - 80, y0 = h - 70, y1 = 70;
  c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = 2;
  for (let i = 0; i <= 5; i++) { const y = lerp(y0, y1, i / 5); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  for (let i = 0; i <= 8; i++) { const x = lerp(x0, x1, i / 8); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x0, y1 - 14); c.lineTo(x0, y0); c.lineTo(x1 + 14, y0); c.stroke();
  const FA = (u) => 0.1 + 0.74 * Math.pow(u, 1.25) + 0.04 * Math.sin(u * 16), FB = (u) => 0.0 + 0.66 * Math.pow(u, 1.1) + 0.05 * Math.sin(u * 14 + 0.9);
  [[FA, '#FFD23F', 0], [FB, '#E62117', 1]].forEach(([f, col, ic]) => {
    const n = Math.max(2, Math.round(44 * k)); c.strokeStyle = col; c.lineWidth = 10; c.beginPath();
    for (let i = 0; i <= n; i++) { const u = k * i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, f(u)); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    if (k > 0.02) { const x = lerp(x0, x1, k), y = lerp(y0, y1, f(k)); c.fillStyle = '#FFFFFF'; c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.arc(x, y, 36, 0, 7); c.fill(); c.stroke();
      c.save(); c.translate(x, y); if (ic === 0) icoGamepad(c, 0.34); else { c.fillStyle = col; c.font = FNT(50); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 3); } c.restore(); }
  });
}
// il segno «diverso da» (≠) disegnato a mano, rosso col contorno scuro
function diverso(ctx, x, y, k, s = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); const sc = EA.outBack(clamp(k)) * s; ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 1.5); ctx.lineCap = 'round';
  const tratti = () => { ctx.beginPath(); ctx.moveTo(-50, -24); ctx.lineTo(50, -24); ctx.moveTo(-50, 24); ctx.lineTo(50, 24); ctx.moveTo(-28, 70); ctx.lineTo(28, -70); };
  ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 36; tratti(); ctx.stroke(); ctx.strokeStyle = '#E62117'; ctx.lineWidth = 20; tratti(); ctx.stroke(); ctx.restore();
}
// «CORRELAZIONE ≠ CAUSA»: tre pezzi che arrivano sulle parole e restano fino a `fine`
function equazione(ctx, t, fine) {
  const dim = 100; ctx.save(); ctx.font = FNT(dim); const w1 = ctx.measureText('CORRELAZIONE').width, w3 = ctx.measureText('CAUSA').width; ctx.restore();
  const w2 = 130, gap = 40, x0 = 960 - (w1 + w2 + w3 + 2 * gap) / 2, y = 212, fade = 1 - sm(fine - 0.3, fine, t);
  GR(ctx, 'CORRELAZIONE', x0 + w1 / 2, y, t, EV.correl - 0.05, fine, { dim, colore: '#FFD23F' });
  diverso(ctx, x0 + w1 + gap + w2 / 2, y, sm(EV.non3 - 0.05, EV.non3 + 0.2, t) * fade, 0.85);
  GR(ctx, 'CAUSA', x0 + w1 + w2 + 2 * gap + w3 / 2, y, t, EV.causa2 - 0.05, fine, { dim, colore: '#FFFFFF' });
}
const GIUDICI = ['giudice', 'giudice2', 'giudice3', 'giudice4', 'giudice5', 'giudice6', 'giudice7', 'giudice8', 'giudice9'];
const ALZANO = [0, 2, 3, 4, 5, 6, 8];                                                    // i sette che alzano la mano (gli altri due, il 1 e il 7, no)

function cap4() {
  H.luogo(140.92, 148.2, 'Alabama', 2003); H.luogo(163.0, 168.6, 'Bangkok', 2008); H.luogo(178.06, 182.9, 'Washington', 2011);
  const t1 = EV.c4, t2 = EV.y2003 - 0.34, t3 = EV.arrestata - 0.24, t4 = EV.pistola - 0.5, t5 = EV.uccise - 0.2, t6 = EV.persona2 - 0.2, t7 = EV.condanna - 0.3, t8 = EV.morte + 0.45, t8b = EV.gioco1 - 0.53,
    t9 = EV.giudice1 - 0.55, t10 = EV.famiglie - 0.28, t11 = EV.produceva - 0.32, t12 = EV.y2008 - 0.38, t13 = EV.confesso - 0.03, t14 = EV.disse - 0.06, t14b = EV.facile - 0.5,
    t15 = EV.distributore - 0.48, t15b = EV.negozi - 0.6, t16 = EV.rock3 - 0.16, t17 = EV.y2011 - 0.38, t18 = EV.annullo - 0.14, t19 = EV.vietava - 0.3, t20 = EV.sette - 0.15,
    t21 = EV.studi - 0.2, t22 = EV.correl - 0.05, t23 = EV.causa2 - 0.11, tF = EV.fine;
  // 1 — «Poi arrivarono accuse più gravi»: la cartella rossa «ACCUSE» e il martelletto che batte sulla parola «gravi»
  SH(t1, t2, 'banco_b', BC(0.03, 0.56, 0.04, 0.95, 0.26, 38, 0.1, 0), BC(0.03, 0.54, 0.04, 0.8, 0.28, 38, -0.05, 0), io, (t) => {
    banco(t, { fondo: 'rosso', luce: 0.85 });
    pop(mett('b_acc', 'banco_b', -0.1, 0.42, 0.1, 0.14, { s: 1.5 }), t, EV.accuse - 0.05, 0.3, 1.5);
    mett('b_mart', 'banco_b', 0.17, 0.42, 0.0, 0, { s: 1.1 }).batti(K(t, EV.gravi - 0.42, EV.gravi + 0.04));
  }, { dof: 0.9, scuoti: [EV.gravi + 0.04, 0.4, 0.012] });
  // 2 — Alabama, 2003: la strada di notte, l'auto della polizia coi lampeggianti
  SH(t2, t3, 'strada_b', C_([-0.9, 0.8, 3.2], [0.5, 0.85, -9], 42), C_([-0.4, 0.75, 1.0], [0.7, 0.85, -9], 42), io, (t) => {
    S.strada_b.update(t, { modo: 'notte', polizia: { p: [1.05, -4.6], ry: 0 }, civile: { p: [-1.0, -16], ry: 0 } });
  });
  // 3 — una persona arrestata per un furto d'auto: le manette e le chiavi di un'auto
  SH(t3, t4, 'banco_b', BC(0.04, 0.43, 0.04, 0.8, 0.38, 36, 0.12, 0.04), BC(0.04, 0.43, 0.04, 0.66, 0.4, 36, -0.1, 0.04), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.6 });
    pop(mett('b_man', 'banco_b', -0.11, 0.42, 0.06, 0.25, { s: 2.2 }), t, EV.arrestata - 0.05, 0.3, 2.2);
    pop(mett('b_chi', 'banco_b', 0.2, 0.42, -0.02, -0.5, { s: 2.2 }), t, EV.furto - 0.05, 0.3, 2.2);
  }, { dof: 0.9 });
  // 4 — si impossessò della pistola di un agente: la fondina, vuota (nessuna arma)
  SH(t4, t5, 'banco_b', BC(0, 0.6, 0.02, 1.1, 0.3, 36, 0.4, 0), BC(0, 0.6, 0.02, 0.92, 0.3, 36, -0.12, 0), io, (t) => {
    banco(t, { fondo: 'bordo', luce: 1.0 });
    pop(mett('b_fon', 'banco_b', 0.0, 0.42, 0.02, 0.0, { s: 2.3 }), t, EV.pistola - 0.12, 0.3, 2.3);
  }, { dof: 0.9 });
  // 5 — uccise due poliziotti: due berretti, ognuno con la sua candela
  SH(t5, t6, 'banco_b', BC(0, 0.5, 0.05, 0.96, 0.3, 36, 0, 0.03), BC(0, 0.5, 0.05, 0.82, 0.28, 36, 0, 0.03), io, (t) => {
    banco(t, { fondo: 'bordo', luce: 0.75 });
    [['b_ber1', 'b_can1', -0.19, 0.3, EV.uccise], ['b_ber2', 'b_can2', 0.19, -0.3, EV.due]].forEach(([b, c, x, ry, t0]) => { pop(mett(b, 'banco_b', x, 0.42, -0.04, ry, { s: 2.3 }), t, t0 - 0.08, 0.3, 2.3); candelaSu(c, x * 2.1, 0.14, t, t0 + 0.1, 1.5); });
  }, { dof: 0.9 });
  // 6 — e la persona al centralino: le cuffie e una terza candela, la camera si allontana
  SH(t6, t7, 'banco_b', BC(0.04, 0.5, 0.04, 0.7, 0.3, 36, -0.1, 0.03), BC(0.06, 0.52, 0.04, 0.98, 0.28, 36, 0.06, 0.03), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.6 });
    pop(mett('b_cuf', 'banco_b', -0.04, 0.42, 0.02, 0.15, { s: 2.4 }), t, EV.persona2 - 0.1, 0.3, 2.4); candelaSu('b_can3', 0.2, 0.1, t, EV.centralino - 0.2);
  }, { dof: 0.9 });
  // 7 — «La condanna fu la pena di morte»: il giudice batte il martelletto sulla parola «morte» (nessuna immagine della pena)
  SH(t7, t8, 'tribunale', C_([-0.6, 1.15, -1.5], [-0.1, 0.98, -3.9], 34), C_([-0.3, 1.2, -1.9], [-0.05, 1.0, -3.9], 32), io, (t) => {
    const k = kMart(t, EV.morte); S.tribunale.update(t, { stile: 'usa', martello: k, luce: 0.62 });
    su('giudice', 'tribunale', 'giudice', { seduto: true, faccia: FC('giudice', t, { bocca: 'piatta', sopracciglia: 'giu' }), mira: { S: { p: S.tribunale.martelloMano(k), forma: 'pugno' } } });
  }, { scuoti: [EV.morte, 0.4, 0.01], post: (ctx, t) => GR(ctx, 'PENA DI MORTE', 960, 225, t, EV.pena - 0.05, t8 - 0.05, { dim: 110, colore: '#E62117' }) });
  // 8 — «I suoi avvocati…»: l'avvocato al leggio, visto di spalle, davanti al giudice
  SH(t8, t8b, 'tribunale', C_([0.9, 1.05, 1.0], [0, 0.8, -3.5], 40), C_([0.6, 1.0, 0.2], [0, 0.82, -3.5], 38), io, (t) => {
    S.tribunale.update(t, { stile: 'usa', luce: 0.8 });
    su('avvocato', 'tribunale', 'leggio', { faccia: PARLA('avvocato', t, EV.avvocati - 0.1, t8b) });
    su('avvocata', 'tribunale', 'tavoloA2', { seduto: true, faccia: FC('avvocata', t, { bocca: 'piatta' }) });
    su('giudice', 'tribunale', 'giudice', { seduto: true, faccia: FC('giudice', t, { bocca: 'piatta', sopracciglia: 'giu' }) });
  }, { post: (ctx, t) => pill(ctx, 'avvocato', 'Avvocati', EV.avvocati - 0.1, t8b - 0.05, t) });
  // 8b — «volevano sostenere che il gioco avesse avuto un ruolo»: l'avvocato in faccia, il fumetto col joystick
  SH(t8b, t9, 'tribunale', C_([-0.55, 1.0, -3.0], [0, 0.88, -1.4], 40), C_([-0.25, 0.98, -2.7], [0, 0.88, -1.4], 38), io, (t) => {
    S.tribunale.update(t, { stile: 'usa', luce: 0.85 });
    su('avvocato', 'tribunale', 'leggio', { faccia: PARLA('avvocato', t, t8b, t9 - 0.1) });
  }, { post: (ctx, t) => { const s = sopraTesta('avvocato'); if (s) fumettoTra(ctx, t, EV.gioco1 - 0.1, t9 - 0.1, s[0] + 250, s[1] - 90, (c, k) => icoGamepad(c, k * 1.05), { coda: -1 }); } });
  // 9 — «ma il giudice non lo permise»: la mano alzata (stop) e il martelletto sulla parola «permise»
  SH(t9, t10, 'tribunale', C_([0.5, 1.1, -1.0], [0, 0.95, -4.0], 38), C_([0.1, 1.1, -1.6], [0, 0.95, -4.0], 36), io, (t) => {
    const k = kMart(t, EV.permise), alza = K(t, EV.non2 - 0.1, EV.non2 + 0.25); S.tribunale.update(t, { stile: 'usa', martello: k, luce: 0.85 });
    su('giudice', 'tribunale', 'giudice', { seduto: true, faccia: PARLA('giudice', t, EV.giudice1, EV.permise - 0.1, 'aperta', { sopracciglia: 'giu' }), mira: { S: { p: S.tribunale.martelloMano(k), forma: 'pugno' }, D: { p: V(0.3, lerp(0.8, 1.2, EA.outCubic(alza)), -3.75), forma: 'aperta' } } });
  }, { scuoti: [EV.permise, 0.35, 0.008], post: (ctx, t) => { const s = sopraTesta('giudice'); if (s) fumettoTra(ctx, t, EV.non2 - 0.05, t10 - 0.1, s[0] - 260, s[1] - 40, (c, k) => { icoGamepad(c, k * 0.85); icoVieta(c, k * 1.0); }, { coda: 1, w: 220 }); } });
  // 10 — «Le famiglie delle vittime fecero causa…»: quattro persone in nero tra il pubblico, viste dal davanti (le vittime non si vedono)
  SH(t10, t11, 'tribunale', C_([-0.4, 1.0, -0.2], [-1.9, 0.62, 1.4], 46), C_([-0.9, 1.0, -0.1], [-1.9, 0.62, 1.4], 44), io, (t) => {
    S.tribunale.update(t, { stile: 'usa', luce: 0.8 });
    ['b_fam1', 'b_fam2', 'b_fam3', 'b_fam4'].forEach((n, i) => su(n, 'tribunale', 'pubblico' + (i + 1), { seduto: true, faccia: FC(n, t, { bocca: 'triste', sopracciglia: 'preoccupate' }) }));
  }, { post: (ctx, t) => pill(ctx, 'b_fam3', 'Famiglie', EV.famiglie, EV.causa1 + 0.3, t) });
  // 11 — «…a chi produceva e vendeva il gioco»: il produttore e il commesso al tavolo, la scatola «GIOCO» davanti a loro
  SH(t11, t12, 'tribunale', C_([0.2, 1.05, -2.5], [1.45, 0.55, -0.6], 44), C_([0.8, 1.0, -2.1], [1.45, 0.55, -0.6], 42), io, (t) => {
    S.tribunale.update(t, { stile: 'usa', luce: 0.9 });
    su('produttore', 'tribunale', 'tavoloB', { seduto: true, faccia: FC('produttore', t, { bocca: 'piatta' }) });
    su('commesso', 'tribunale', 'tavoloB2', { seduto: true, faccia: FC('commesso', t, { bocca: 'piatta' }) });
    mett('b_scat1', 'tribunale', 1.45, 0.42, -0.95, PI + 0.1, { s: 1.2 });
  }, { post: (ctx, t) => { pill(ctx, 'produttore', 'Produttore', EV.produceva - 0.05, EV.vendeva + 0.3, t); pill(ctx, 'commesso', 'Negozio', EV.vendeva - 0.05, t12 - 0.1, t); } });
  // 12 — Bangkok, 2008: un taxi al tramonto
  SH(t12, t13, 'strada_b', C_([0.9, 0.75, 1.5], [-0.7, 0.8, -6], 38), C_([0.3, 0.7, -0.6], [-0.7, 0.8, -5.5], 36), io, (t) => {
    S.strada_b.update(t, { modo: 'tramonto', taxi: { p: [-0.7, -5.5], ry: 0 } });
  });
  // 13 — qualcuno confessò di aver rapinato e ucciso un tassista: il registratore che gira, le banconote, l'insegna del taxi (nessuna vittima)
  SH(t13, t14, 'banco_b', BC(0.0, 0.46, 0.0, 0.86, 0.34, 36, -0.12, 0.04), BC(0.0, 0.47, 0.02, 0.72, 0.3, 36, 0.14, 0.04), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.7 });
    mett('b_reg', 'banco_b', -0.12, 0.42, 0.08, 0.2, { s: 2.0 }).gira(t, t > EV.confesso ? 1 : 0);
    pop(mett('b_ban', 'banco_b', 0.24, 0.4215, 0.12, 0, { s: 1.8, rx: -PI / 2, rz: 0.5 }), t, EV.rapinato - 0.05, 0.3, 1.8);
    pop(mett('b_tax', 'banco_b', 0.14, 0.42, -0.27, 0, { s: 1.6 }), t, EV.tassista - 0.12, 0.35, 1.6);
  }, { dof: 0.9 });
  // 14 — «Disse alla polizia di voler vedere…»: l'interrogatorio
  SH(t14, t14b, 'ufficio', C_([0.9, 0.95, 1.6], [0, 0.6, -0.8], 44), C_([0.55, 0.92, 1.3], [0, 0.6, -0.8], 42), io, (t) => {
    S.ufficio.update(t, { tanta: false, oro: false, nomi: 0, arredo: true });
    siede('poliziotto', S.ufficio.scene, 0, -1.0, 0, { faccia: FC('poliziotto', t, { bocca: 'piatta', sopracciglia: 'giu' }) }, 0.26);
    siede('gente_c', S.ufficio.scene, -0.3, 0.2, PI, { faccia: PARLA('gente_c', t, EV.disse, t14b) }, 0.26);
    mett('b_cart', 'ufficio', 0.12, 0.42, -0.45, 0.3);
  });
  // 14b — «…se fosse facile come nel gioco»: di profilo, il pensiero col joystick
  SH(t14b, t15, 'ufficio', C_([1.4, 0.9, -0.5], [-0.05, 0.7, -0.4], 44), C_([1.1, 0.88, -0.45], [-0.05, 0.7, -0.4], 42), io, (t) => {
    S.ufficio.update(t, { tanta: false, oro: false, nomi: 0, arredo: true });
    siede('poliziotto', S.ufficio.scene, 0, -1.0, 0, { faccia: FC('poliziotto', t, { bocca: 'piatta', sopracciglia: 'giu' }) }, 0.26);
    siede('gente_c', S.ufficio.scene, -0.3, 0.2, PI, { faccia: PARLA('gente_c', t, t14b, EV.gioco3 + 0.4) }, 0.26);
    mett('b_cart', 'ufficio', 0.12, 0.42, -0.45, 0.3);
  }, { post: (ctx, t) => { const s = sopraTesta('gente_c'); if (s) fumettoTra(ctx, t, EV.gioco3 - 0.3, t15 - 0.05, s[0] + 120, s[1] - 100, (c, k) => icoGamepad(c, k * 1.05), { pensiero: true, coda: -1 }); } });
  // 15 — il distributore ritirò «GTA 4»: gli scatoloni escono dallo scaffale e riempiono il carrello
  SH(t15, t15b, 'negozio', C_([-0.5, 1.0, 1.4], [-0.4, 0.7, -2.4], 50), C_([-0.2, 0.95, 0.7], [-0.5, 0.7, -2.4], 48), io, (t) => {
    S.negozio.update(t, { sgombero: EA.inOutCubic(K(t, EV.ritiro, EV.thai)), gta: 1 });
    su('commesso', 'negozio', 'cassa', { faccia: faccia('commesso', t, { bocca: 'triste' }) });
  }, { post: (ctx, t) => { PILLOLA(ctx, 'Distributore', [-1.3, 1.05, -2.1], EV.distributore, EV.gta4 - 0.1, t); PILLOLA(ctx, 'GTA 4', [0, 1.62, -2.4], EV.gta4 - 0.05, t15b + 0.1, t, { colore: '#FFD23F' }); } });
  // 15b — …dai negozi thailandesi: il carrello pieno
  SH(t15b, t16, 'negozio', C_([-2.4, 0.8, 0.2], [-1.3, 0.5, -2.0], 44), C_([-1.9, 0.75, -0.4], [-1.3, 0.5, -2.0], 42), io, (t) => {
    S.negozio.update(t, { sgombero: EA.inOutCubic(K(t, EV.ritiro, EV.thai)), gta: 1 });
  }, { post: (ctx, t) => PILLOLA(ctx, 'Thailandia', [-1.3, 0.62, -2.0], EV.thai - 0.05, t16 - 0.05, t) });
  // 16 — «Rockstar non commentò»: il leggio vuoto davanti ai fotografi
  SH(t16, t17, 'podio', C_([0.35, 0.78, -1.95], [0, 0.8, 2.4], 36), C_([-0.1, 0.78, -1.8], [0, 0.8, 2.4], 36), io, (t) => {
    S.podio.update(t, { vuoto: true, flash: 0.9, luce: 2.2 });
  }, { dof: 0.4, post: (ctx, t) => { const k = sm(EV.rock3 - 0.05, EV.rock3 + 0.35, t) * (1 - sm(t17 - 0.35, t17 - 0.1, t)); D.nome(ctx, 960, 380, 'Rockstar', k, { dim: 42 }); } });
  // 17 — Washington, 2011: la Corte Suprema, la gru sale lungo la facciata
  SH(t17, t18, 'corte', C_([0.4, 0.5, 8], [0, 3.6, -0.5], 42), C_([0, 1.9, 6.6], [0, 3.9, -0.5], 42), io, (t) => {
    S.corte.update(t, { ora: 'giorno', folla: 0 });
  }, { post: (ctx, t) => { const k = sm(EV.corte, EV.corte + 0.4, t) * (1 - sm(t18 - 0.4, t18 - 0.15, t)); D.nome(ctx, 960, 700, 'Corte Suprema', k, { dim: 46 }); } });
  // 18 — annullò una legge della California: il foglio «LEGGE» e il timbro «ANNULLATA»
  SH(t18, t19, 'banco_b', BC(0, 0.43, 0.12, 1.0, 0.9, 36, 0.05, 0), BC(0, 0.43, 0.12, 0.88, 0.95, 34, -0.05, 0), io, (t) => {
    banco(t, { fondo: 'ghiaccio', luce: 0.7 });
    mett('b_fog2', 'banco_b', 0, 0.42, 0.1, 0.06, { s: 1.3 });
    const kk = K(t, EV.annullo - 0.18, EV.annullo + 0.12) * (1 - K(t, EV.annullo + 0.62, EV.annullo + 1.1));
    const tb = mett('b_timbB', 'banco_b', 0.0, 0.4208, 0.158, 0.06, { s: 1.3 }); tb.premi(kk); tb.visible = t < EV.annullo + 0.75;
    mett('b_impB', 'banco_b', 0.0, 0.4226, 0.165, 0.06, { s: 1.3 }).visible = t > EV.annullo + 0.14;
  }, { dof: 0.9, post: (ctx, t) => GR(ctx, 'CALIFORNIA', 960, 270, t, EV.california - 0.05, t19 - 0.1, { dim: 120, colore: '#FFFFFF' }) });
  // 19 — «…che vietava di vendere ai minori i videogiochi violenti»: il commesso rifiuta di vendere a un ragazzino, il fumetto col divieto
  SH(t19, t20, 'negozio', C_([-0.3, 0.95, -0.3], [2.2, 0.55, -0.45], 48), C_([0.4, 0.9, -0.3], [2.2, 0.55, -0.45], 44), io, (t) => {
    S.negozio.update(t, { sgombero: 0, gta: 1 });
    su('commesso', 'negozio', 'cassa', { faccia: faccia('commesso', t, { bocca: 'piatta', sopracciglia: 'giu' }) });
    su('bullo2', 'negozio', 'bancone', { faccia: FC('bullo2', t, { bocca: 'triste' }) });
  }, { post: (ctx, t) => { const s = sopraTesta('commesso'); if (s) fumettoTra(ctx, t, EV.vietava - 0.1, EV.violenti + 0.5, s[0] - 40, s[1] - 90, (c, k) => { icoGamepad(c, k * 0.85); icoVieta(c, k * 1.0); }, { coda: 1, w: 230 }); } });
  // 20 — «Sette giudici su nove»: la Corte Suprema, sette mani si alzano una dopo l'altra
  SH(t20, t21, 'tribunale', C_([-0.8, 1.3, 0.4], [0.1, 0.95, -3.6], 46), C_([0.1, 1.35, -0.4], [0, 1.0, -3.6], 44), io, (t) => {
    S.tribunale.update(t, { stile: 'usa', corte9: true, luce: 0.9 });
    GIUDICI.forEach((n, i) => {
      const a = S.tribunale.ancore['corte' + i], [x, y, z] = a.p, ry = a.ry, q = ALZANO.indexOf(i), k = q < 0 ? 0 : K(t, EV.sette + 0.17 * q, EV.sette + 0.17 * q + 0.3);
      const p = V(x + Math.cos(ry) * 0.13 + Math.sin(ry) * 0.06, y + lerp(0.26, 0.7, EA.outCubic(k)), z - Math.sin(ry) * 0.13 + Math.cos(ry) * 0.06);
      su(n, 'tribunale', 'corte' + i, { seduto: true, faccia: FC(n, t, q < 0 ? { bocca: 'piatta', sopracciglia: 'giu' } : { bocca: 'piatta' }), ...(k > 0 ? { mira: { D: { p, forma: 'aperta' } } } : {}) });
    });
  }, { post: (ctx, t) => { GR(ctx, '7', 960, 250, t, EV.sette - 0.05, EV.nove - 0.1, { dim: 200, colore: '#FFD23F', glow: 'rgba(255,210,63,0.7)' }); GR(ctx, '7 SU 9', 960, 250, t, EV.nove - 0.05, t21 - 0.05, { dim: 170, colore: '#FFD23F', glow: 'rgba(255,210,63,0.7)' }); } });
  // 21 — «…per loro gli studi mostravano al massimo…»: le cartelle degli studi e la lente
  SH(t21, t22, 'banco_b', BC(0, 0.47, 0.06, 0.95, 0.34, 36, 0.1, 0.05), BC(0, 0.47, 0.06, 0.8, 0.36, 36, -0.08, 0.05), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.75 });
    [['b_stu1', -0.2, 0.25, EV.studi - 0.1], ['b_stu2', 0.0, 0.0, EV.studi + 0.12], ['b_stu3', 0.2, -0.25, EV.studi + 0.34]].forEach(([n, x, ry, t0]) => pop(mett(n, 'banco_b', x, 0.42, 0.06 - Math.abs(x) * 0.15, ry, { s: 1.4 }), t, t0, 0.3, 1.4));
  }, { dof: 0.9, post: (ctx, t) => fumettoTra(ctx, t, EV.studi, t22 - 0.05, 1010, 330, (c, k) => icoLente(c, k * 1.1), { coda: -1, w: 200 }) });
  // 22 — una correlazione: il grafico, le due curve salgono insieme
  SH(t22, t23, 'banco_b', BC(0, 0.65, -0.05, 1.5, 0.18, 36, 0.06, -0.05), BC(0, 0.65, -0.05, 1.36, 0.17, 36, -0.04, -0.05), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.5 });
    const k = K(t, EV.correl, EV.non3 + 0.2); mett('b_pan', 'banco_b', 0, 0.65, -0.05, 0).disegna('g' + Math.round(k * 36), (c, w, h) => grafico(c, w, h, k));
  }, { dof: 0.9, post: (ctx, t) => equazione(ctx, t, tF) });
  // 23 — «…non un rapporto di causa»: ≠, la camera si allontana; resta la scritta fino alla fine del capitolo
  SH(t23, tF, 'banco_b', BC(0, 0.65, -0.05, 1.36, 0.17, 36, -0.04, -0.05), BC(0, 0.65, -0.05, 1.7, 0.2, 36, 0.08, -0.05), io, (t) => {
    banco(t, { fondo: 'notte', luce: 0.5 });
    mett('b_pan', 'banco_b', 0, 0.65, -0.05, 0).disegna('g' + 36, (c, w, h) => grafico(c, w, h, 1));
  }, { dof: 0.9, post: (ctx, t) => equazione(ctx, t, tF) });
}

export function inquadrature() { cap3(); cap4(); }
