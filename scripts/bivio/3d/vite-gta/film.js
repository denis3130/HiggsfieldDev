// «Il lato oscuro di GTA» (15/12/2026): video 3D orizzontale 16:9 di 454 s, nello stile di «E se fossi nato come Guè Pequeno?»
// (pupazzetti con la faccia disegnata, stanze 3D piene di oggetti, sfondo sfocato, luce forte). Voce: MarcoTrox (vidIQ), parole e tempi in
// assets/parole.json. Copione con fonti: data/youtube/gta_copione.md. Niente loghi, copertine, schermate di giochi veri né musica di giochi.
//
// Questo file assembla il film: i quattro gruppi di capitoli (cap/a.js … cap/d.js) mettono i loro set, i loro tempi e le loro inquadrature
// (vedi REGIA.md e regia.js); qui ci sono la scena a ogni istante, la camera, la luce, il colore e le scritte comuni (luogo e anno in
// alto a sinistra, la linea del tempo 1997 → 2026, il titolo, i sottotitoli parola per parola). Funzione pura del tempo.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import * as D from './sets/disegni.js';
import { impostaAmbiente } from './sets/look.js';
import * as L from './sets/luoghi.js';
import * as RG from './regia.js';

const { W, H, E, lerp, clamp } = M;
const { S, P, OGG, SH, LUOGHI, PRIMA, st, WORDS, V, sm } = RG;
const GIALLO = '#FFD23F';
const FINE = () => M.CFG.duration || 454;

// ------------------------------------------------------------------ i moduli dei capitoli e il cast (un errore in uno non ferma gli altri)
const GRUPPI = [];
for (const n of ['a', 'b', 'c', 'd']) {
  try { GRUPPI.push([n, await import(`./cap/${n}.js`)]); } catch (err) { console.error(`CAPITOLO ${n} non si carica: ${(err && err.stack) || err}`); }
}
let CAST = {};
try { CAST = (await import('./personaggi/cast.js')).NOMI || {}; } catch (err) { console.error(`CAST non si carica: ${(err && err.stack) || err}`); }

// ------------------------------------------------------------------ colore e luce per set (i set del Guè riusati hanno le loro; i gruppi aggiungono le loro)
const TONO = {
  cortile: { ombre: '#1A2430', luci: '#FFE8C8', forza: 0.12 }, milano: { ombre: '#0A1020', luci: '#FFD8A8', forza: 0.16 }, ospedale: { ombre: '#14202A', luci: '#F0F4FF', forza: 0.1 },
  studiolo: { ombre: '#1A1008', luci: '#FFD8A0', forza: 0.14 }, aula: { ombre: '#1A1810', luci: '#FFE8C8', forza: 0.1 }, parco: { ombre: '#18202A', luci: '#FFF0D8', forza: 0.1 },
  cameretta: { ombre: '#141A26', luci: '#FFE0B8', forza: 0.12 }, studio: { ombre: '#140A1A', luci: '#FFD0E0', forza: 0.14 }, lavoro: { ombre: '#141A20', luci: '#F0F4FF', forza: 0.1 },
  ufficio: { ombre: '#1A1A20', luci: '#FFF0E0', forza: 0.08 }, palco: { ombre: '#0A0A1A', luci: '#FFE0F0', forza: 0.12 }, teatro: { ombre: '#120810', luci: '#FFE0D0', forza: 0.12 },
  stadio: { ombre: '#05081A', luci: '#E0E8FF', forza: 0.12 }, tv: { ombre: '#080A18', luci: '#D8E4FF', forza: 0.12 }, insegna: { ombre: '#0A0810', luci: '#FFD0E0', forza: 0.12 },
  albergo: { ombre: '#120C08', luci: '#FFD8B0', forza: 0.12 }, vuoto: { ombre: '#000000', luci: '#FFFFFF', forza: 0 },
};
const FILL = { cortile: 0.5, milano: 1.0, ospedale: 0.6, studiolo: 1.6, aula: 0.8, parco: 0.6, cameretta: 1.6, studio: 1.4, lavoro: 2.6, ufficio: 2.2, vs: 0.5, tv: 1.4, palco: 1.2, teatro: 1.4, stadio: 0, insegna: 1.6, albergo: 1.6, vuoto: 0 };
const ESPO = { cortile: 1.0, milano: 1.25, ospedale: 1.0, studiolo: 1.15, aula: 1.0, parco: 1.0, cameretta: 1.1, studio: 1.2, lavoro: 1.15, ufficio: 1.1, vs: 1.0, tv: 1.2, palco: 0.92, teatro: 1.15, stadio: 1.2, albergo: 1.1, insegna: 1.2, vuoto: 1 };
const ESPOK = 0.72;
let cam = null;

// ------------------------------------------------------------------ una inquadratura al tempo t
const VUOTA = { a: 0, b: 1, set: 'vuoto', A: RG.C_([0, 1.2, 4], [0, 1, 0], 40), B: RG.C_([0, 1.2, 4], [0, 1, 0], 40), e: RG.io, prep() {}, o: {} };
function inquadratura(t) {
  let s = null; for (const x of SH) if (t >= x.a) s = x;
  if (!s) s = { ...VUOTA, b: SH.length ? SH[0].a : 1 };
  const k = s.e(clamp((t - s.a) / Math.max(0.001, s.b - s.a)));
  if (s.o.camF) { const c = s.o.camF(t); return { ...s, k, cam: c.p, look: c.l, fov: c.f }; }
  return { ...s, k, cam: RG.v3(s.A.p, s.B.p, k), look: RG.v3(s.A.l, s.B.l, k), fov: lerp(s.A.f, s.B.f, k) };
}
const AVVISATI = new Set();
function scena(t) {
  st.TT = t;
  for (const p of Object.values(P)) { p.g.visible = false; if (p.g.parent) p.g.parent.remove(p.g); }
  for (const o of Object.values(OGG)) { o.visible = false; if (o.parent) o.parent.remove(o); }
  for (const f of PRIMA) f();
  const q = inquadratura(t);
  if (!S[q.set]) { if (!AVVISATI.has(q.set)) { AVVISATI.add(q.set); console.error(`set «${q.set}» non esiste (inquadratura ${q.a}–${q.b})`); } return { ...q, set: 'vuoto' }; }
  q.prep(t, q.k); return q;
}
function camera(q, t) {
  const p = V(...q.cam), l = V(...q.look);
  if (q.o.scuoti) { const [t0, d, a] = q.o.scuoti; if (t > t0 && t < t0 + d) { const k = 1 - (t - t0) / d; p.add(V((M.hash01(Math.floor(t * 60), 1) - 0.5) * a * k * 2, (M.hash01(Math.floor(t * 60), 2) - 0.5) * a * k * 2, 0)); } }
  cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l); cam.fov = q.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
}

// ------------------------------------------------------------------ le scritte comuni: luogo e anno, linea del tempo, titolo
// luogo e anno in alto a sinistra: la riga gialla, il luogo piccolo e giallo, l'anno grande e bianco
function luogoAnno(ctx, t) {
  let i = -1; for (let k = 0; k < LUOGHI.length; k++) if (t >= LUOGHI[k][0] - 0.05 && t <= LUOGHI[k][1] + 0.05) i = k;
  if (i < 0) return;
  const [a, b, luogo, anno] = LUOGHI[i], k = sm(a, a + 0.45, t) * (1 - sm(b - 0.35, b, t)); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.translate(lerp(-34, 0, E.outCubic(sm(a, a + 0.5, t))), 0);
  const x = 92, y = 70;
  ctx.fillStyle = GIALLO; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.fillRect(x, y + 2, 8, 126); ctx.shadowBlur = 0;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.font = M.font(34, 800, 'Sub'); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(8,8,12,0.75)'; ctx.strokeText(luogo.toUpperCase(), x + 26, y + 34); ctx.fillStyle = GIALLO; ctx.fillText(luogo.toUpperCase(), x + 26, y + 34);
  ctx.font = M.font(104, 900, 'Sub'); ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(8,8,12,0.8)'; ctx.strokeText(anno, x + 22, y + 124); ctx.fillStyle = '#FFFFFF'; ctx.fillText(anno, x + 22, y + 124);
  ctx.restore();
}
// la linea del tempo 1997 → 2026 in alto a destra: il segno avanza con la storia (l'anno è quello dell'ultima didascalia cominciata)
const A0 = 1997, A1 = 2026, CHIAVE = [1997, 2003, 2005, 2010, 2014, 2018, 2022, 2026];
const annoDi = (s) => { const m = String(s).match(/\d{4}/); return m ? +m[0] : null; };
function annoA(t) {
  let i = -1; for (let k = 0; k < LUOGHI.length; k++) if (t >= LUOGHI[k][0] && annoDi(LUOGHI[k][3])) i = k;
  if (i < 0) return null;
  let j = i - 1; while (j >= 0 && !annoDi(LUOGHI[j][3])) j--;
  const cur = annoDi(LUOGHI[i][3]), prima = j >= 0 ? annoDi(LUOGHI[j][3]) : cur;
  return { anno: lerp(prima, cur, E.inOutCubic(clamp((t - LUOGHI[i][0]) / 0.9))), alfa: sm(LUOGHI[0][0], LUOGHI[0][0] + 0.6, t) };
}
function lineaTempo(ctx, anno, alfa) {
  if (alfa <= 0) return;
  const x0 = 760, x1 = W - 96, y = 112, xa = (a) => lerp(x0, x1, (a - A0) / (A1 - A0));
  ctx.save(); ctx.globalAlpha = alfa; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8,8,12,0.55)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  const xn = xa(clamp(anno, A0, A1));
  const g = ctx.createLinearGradient(x0, 0, xn, 0); g.addColorStop(0, '#FFE7A8'); g.addColorStop(1, GIALLO);
  ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xn, y); ctx.stroke();
  ctx.font = M.font(26, 800, 'Sub'); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
  for (const a of CHIAVE) {
    const x = xa(a), passato = anno >= a - 0.01;
    ctx.fillStyle = passato ? GIALLO : 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x, y, passato ? 8 : 6, 0, 7); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(8,8,12,0.75)'; ctx.strokeText(String(a), x, y + 18); ctx.fillStyle = passato ? '#FFF1C8' : 'rgba(255,255,255,0.7)'; ctx.fillText(String(a), x, y + 18);
  }
  ctx.shadowColor = 'rgba(255,210,63,0.9)'; ctx.shadowBlur = 22; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(xn, y, 13, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.font = M.font(38, 900, 'Sub'); ctx.textBaseline = 'bottom'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(8,8,12,0.85)';
  const s = String(Math.floor(clamp(anno, A0, A1))), xs = clamp(xn, x0 + 36, x1 - 36); ctx.strokeText(s, xs, y - 20); ctx.fillStyle = '#FFFFFF'; ctx.fillText(s, xs, y - 20);
  ctx.restore();
}
// il titolo al centro: «IL LATO OSCURO DI» e «GTA» grande
function titolo(ctx, t, t0, t1) {
  const k = sm(t0, t0 + 0.5, t) * (1 - sm(t1 - 0.45, t1, t)); if (k <= 0) return;
  const s = 1.1 - 0.1 * E.outCubic(sm(t0, t0 + 0.8, t));
  ctx.save(); ctx.globalAlpha = k;
  const g = ctx.createLinearGradient(0, H * 0.18, 0, H * 0.66); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.18, W, H * 0.48);
  ctx.translate(W / 2, H * 0.42); ctx.scale(s, s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = M.font(76, 900, 'Sub'); ctx.lineWidth = 16; ctx.strokeStyle = '#0B0B0E'; ctx.strokeText('IL LATO OSCURO DI', 0, -150); ctx.fillStyle = GIALLO; ctx.fillText('IL LATO OSCURO DI', 0, -150);
  ctx.font = M.font(300, 900, 'Sub'); ctx.lineWidth = 34; ctx.strokeText('GTA', 0, 30);
  ctx.shadowColor = 'rgba(255,210,63,0.55)'; ctx.shadowBlur = 44; ctx.fillStyle = '#FFFFFF'; ctx.fillText('GTA', 0, 30);
  ctx.restore();
}

// ------------------------------------------------------------------ cosa si disegna sopra a ogni fotogramma
function post(ctx, t, q) {
  const vign = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.45, W / 2, H * 0.52, H * 1.0); vign.addColorStop(0, 'rgba(0,0,0,0)'); vign.addColorStop(1, `rgba(0,0,0,${0.38 + (q.o.buio || 0)})`); ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);
  if (q.o.bianco) { const k = q.o.bianco(t); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,255,255,${clamp(k)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
  if (q.o.nero) { const k = q.o.nero(t); if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${clamp(k)})`; ctx.fillRect(0, 0, W, H); } }
  if (window.__pulito) { if (window.__copertina) window.__copertina(ctx); return; }          // il fotogramma senza scritte (per la copertina)
  if (q.o.post) q.o.post(ctx, t, q);
  luogoAnno(ctx, t);
  titolo(ctx, t, RG.w('lato', 1) - 0.1, RG.R(2) - 0.15);
  if (!q.o.nascondiTempo) { const a = annoA(t); if (a) lineaTempo(ctx, a.anno, a.alfa * (1 - sm(FINE() - 7.5, FINE() - 6.9, t))); }
  if (!window.__nosub) D.sottotitolo(ctx, t, WORDS, { y: H * 0.875 });
  if (t > FINE() - 0.6) { ctx.fillStyle = `rgba(0,0,0,${sm(FINE() - 0.6, FINE(), t)})`; ctx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ prova a vuoto (render.mjs --secco): la logica senza disegnare il 3D
let PROVA = null;
window.__prova = (t) => {
  try {
    if (!PROVA) { PROVA = document.createElement('canvas'); PROVA.width = W; PROVA.height = H; }
    const q = scena(t); camera(q, t); if ([...cam.position.toArray(), cam.fov].some((x) => !Number.isFinite(x))) throw new Error('camera non valida');
    if (q.set === 'vuoto' && inquadratura(t).set !== 'vuoto') throw new Error(`set «${inquadratura(t).set}» non esiste`);
    post(PROVA.getContext('2d'), t, q);
    for (const [n, p] of Object.entries(P)) { if (!p.g.parent || !p.g.visible) continue; p.g.updateWorldMatrix(true, true); const h = V().setFromMatrixPosition(p.testa.matrixWorld), s2 = V(); p.testa.matrixWorld.decompose(V(), new THREE.Quaternion(), s2);
      const d = cam.position.distanceTo(h), lim = p.S.R * Math.max(s2.x, s2.y) * 1.12 + 0.03; if (d < lim) return `camera dentro la testa di ${n}: ${d.toFixed(3)} < ${lim.toFixed(3)}`; }
    return null;
  } catch (err) { return String((err && err.stack) || err).slice(0, 400); }
};

// ------------------------------------------------------------------ il film
const ERRORI = new Set();
M.film({
  fonts: [M.font(84, 800, 'Sub'), M.font(60, 700, 'Sub'), M.font(34, 800, 'Sub')],
  samples: 1, shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaAmbiente(G.ENV);
    cam = G.camera(40, 0.03, 500); st.cam = cam;
    S.vuoto = { scene: new THREE.Scene(), update() {}, ancore: {} }; S.vuoto.scene.background = new THREE.Color(0x000000);
    // i set del Guè riusati: ogni gruppo dichiara quali (export const GUE = ['ufficio', 'lavoro', …]) e li trova in H.S
    const usa = new Set(); for (const [, m] of GRUPPI) for (const n of (m.GUE || [])) usa.add(n);
    for (const n of usa) { const f = L['set' + n[0].toUpperCase() + n.slice(1)]; if (!f) { console.error(`set del Guè «${n}» non esiste in luoghi.js`); continue; }
      try { S[n] = await f(); } catch (err) { console.error(`set del Guè ${n}: ${(err && err.stack) || err}`); } }
    // i set dei gruppi (una sola costruzione per nome; i set condivisi li costruisce il proprietario)
    for (const [g, m] of GRUPPI) {
      Object.assign(TONO, m.TONO || {}); Object.assign(FILL, m.FILL || {}); Object.assign(ESPO, m.ESPO || {});
      for (const [nome, f] of Object.entries(m.SETS || {})) { if (S[nome]) continue; try { S[nome] = await f(); } catch (err) { console.error(`set ${nome} (gruppo ${g}): ${(err && err.stack) || err}`); } }
    }
    for (const s of Object.values(S)) { s.fill = new THREE.PointLight(0xFFF2E4, 0, 10, 1.5); s.scene.add(s.fill); }
    // i personaggi: quelli del cast più quelli aggiunti dai gruppi (export const NOMI = { nome: 'base' | ['base', { colori }] })
    const nomi = { ...CAST }; for (const [, m] of GRUPPI) Object.assign(nomi, m.NOMI || {});
    await RG.creaPersonaggi(nomi);
    for (const [g, m] of GRUPPI) if (m.oggetti) { try { await m.oggetti(); } catch (err) { console.error(`oggetti (gruppo ${g}): ${(err && err.stack) || err}`); } }
    for (const o of Object.values(OGG)) o.visible = false;
    for (const [g, m] of GRUPPI) { try { m.eventi && m.eventi(); } catch (err) { console.error(`eventi (gruppo ${g}): ${(err && err.stack) || err}`); } }
    for (const [g, m] of GRUPPI) { try { m.inquadrature && m.inquadrature(); } catch (err) { console.error(`inquadrature (gruppo ${g}): ${(err && err.stack) || err}`); } }
    SH.sort((x, y) => x.a - y.a); LUOGHI.sort((x, y) => x[0] - y[0]);
    console.error('INQUADRATURE ' + SH.length + ' ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
  },
  draw(ctx, u, t) {
    let q;
    try { q = scena(t); } catch (err) { const k = String((err && err.message) || err).slice(0, 120); if (!ERRORI.has(k)) { ERRORI.add(k); console.error(`ERRORE a ${t.toFixed(2)} s: ${(err && err.stack) || err}`); } q = { ...VUOTA, ...inquadratura(t), set: 'vuoto' }; }
    if (window.__cam) Object.assign(q, { cam: window.__cam.p, look: window.__cam.l, fov: window.__cam.f }); camera(q, t);
    { const fl = S[q.set].fill; fl.position.copy(cam.position).add(V(0, 0.3, 0)); fl.intensity = window.__nofill ? 0 : (q.o.fill ?? FILL[q.set] ?? 0.8); }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = (ESPO[q.set] ?? 1.0) * (q.o.espo ?? 1) * (window.__espoK ?? ESPOK);
    const dof = q.o.dof && !window.__nodof ? { fuoco: V(...q.cam).distanceTo(V(...q.look)), forza: 1.2 * q.o.dof, maxR: 8 } : null;
    G.renderSet(ctx, { scene: S[q.set].scene, camera: cam, bloom: 0.55, bloomThreshold: 1.0, bloomRadius: 0.5, ao: window.__noao ? 0 : 1.0, dof,
      tono: window.__nograde ? null : { ombre: '#182230', luci: '#FFE4C0', forza: 0.12, grana: 0.035, ...(TONO[q.set] || {}) }, update() {} }, t, u, {});
    post(ctx, t, q);
  },
});
