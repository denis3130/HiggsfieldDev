// La scheda dei personaggi del video «E se fossi nato come Guè Pequeno?» (stile Senti Qua!): Guè alle sei età, poi le persone vere
// e i compagni di scuola, poi i primi piani delle facce. Fermi immagine 16:9 da mandare all'utente prima del rendering.
import * as M from '../vite-gue/lib/motion.js';
import * as G from '../vite-gue/lib/gl.js';
import { THREE } from '../vite-gue/lib/gl.js';
import { pupazzo } from '../vite-gue/sets/pupazzo.js';
import { pbr, T, impostaAmbiente } from '../vite-gue/sets/look.js';

const { W, H, font } = M;
const ETA = [['gue_neonato', 'Neonato', '1980'], ['gue_bimbo', '10 anni', '1990'], ['gue_ragazzo', '16 anni', '1997'], ['gue_giovane', '22 anni', '2003'],
  ['gue_adulto', '35 anni', '2016'], ['gue_oggi', '45 anni', '2026']];
const ALTRI = [['dargen_ragazzo', "Dargen D'Amico"], ['jake_ragazzo', 'Jake La Furia'], ['jake', 'Jake (oggi)'], ['donjoe', 'Don Joe'], ['harsh', 'DJ Harsh'],
  ['marracash', 'Marracash'], ['fedez', 'Fedez'], ['jax', 'J-Ax'], ['sfera', 'Sfera Ebbasta'], ['elettra', 'Elettra Lamborghini'],
  ['geolier', 'Geolier'], ['luche', 'Luchè'], ['gigi', "Gigi D'Alessio"], ['elodie', 'Elodie'], ['lazza', 'Lazza'], ['dargen', 'Dargen (2022)'], ['papa', 'Il papà, Marco']];
const SCUOLA = [['bullo1', 'compagno'], ['bullo2', 'compagno'], ['bullo3', 'compagno'], ['bimba1', 'compagna'], ['bimba2', 'compagna'], ['intervistatrice', 'la conduttrice'],
  ['gente_a', 'gente'], ['gente_b', 'gente'], ['gente_c', 'gente']];
let scene, cam; const P = {};
function studio() {
  scene = new THREE.Scene(); scene.background = new THREE.Color('#2A1A12');
  const pav = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), pbr('#8A5A3A', { tex: T.legno('#8A5A3A'), scala: 0.6, mondo: true })); pav.rotation.x = -Math.PI / 2; pav.receiveShadow = true; scene.add(pav);
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), pbr('#E39A5A', { tex: T.intonaco('#E39A5A'), scala: 0.5, mondo: true })); fondo.position.set(0, 6, -2.2); fondo.receiveShadow = true; scene.add(fondo);
  const zoc = new THREE.Mesh(new THREE.BoxGeometry(40, 0.12, 0.04), pbr('#5A3020')); zoc.position.set(0, 0.06, -2.18); scene.add(zoc);
  scene.add(new THREE.HemisphereLight('#FFE6CC', '#5A3A2A', 0.9));
  const key = new THREE.DirectionalLight('#FFE2C0', 2.6); key.position.set(-3, 6, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -2, near: 0.5, far: 30 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  const rim = new THREE.DirectionalLight('#FFC8A0', 1.4); rim.position.set(4, 3, -5); scene.add(rim);
  const fill = new THREE.DirectionalLight('#C8D8FF', 0.5); fill.position.set(5, 2, 4); scene.add(fill);
  cam = G.camera(30, 0.05, 100);
}
function fila(lista, z, passo, y0 = 0) {
  const n = lista.length; const out = [];
  lista.forEach(([nome], i) => { const p = P[nome]; scene.add(p.g); p.g.position.set((i - (n - 1) / 2) * passo, y0, z); p.g.rotation.y = 0; out.push(p); });
  return out;
}
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
let VISTA = 0, ETICHETTE = [];
// (5/12, «voglio che i personaggi assomiglino di piu ai veri personaggi») un ritratto per personaggio dalla vita in su, per la scheda
// prima/dopo da confrontare con le foto vere: t = 20 + indice in RITRATTI
const RITRATTI = ['gue_bimbo', 'gue_ragazzo', 'gue_giovane', 'gue_adulto', 'gue_oggi', 'dargen_ragazzo', 'jake_ragazzo', 'jake', 'donjoe', 'harsh',
  'marracash', 'fedez', 'jax', 'sfera', 'elettra', 'geolier', 'luche', 'gigi', 'elodie', 'lazza', 'dargen'];
// le viste: 0 Guè alle sei età; 1 e 2 le persone vere (una fila ciascuna); 3 compagni e comparse; 4 primi piani di Guè;
// 5 e 6 primi piani delle persone vere (per controllare le facce)
function vista(t) {
  for (const p of Object.values(P)) { if (p.g.parent) p.g.parent.remove(p.g); }
  ETICHETTE = []; VISTA = Math.floor(t); if (VISTA > 14 && VISTA < 20) VISTA = 14;
  if (VISTA >= 20) {                                                // il ritratto: testa, collo e petto ben visibili, un po' di tre quarti
    const nome = RITRATTI[Math.min(RITRATTI.length - 1, VISTA - 20)]; const p = P[nome];
    scene.add(p.g); p.g.position.set(0, 0, 0); p.g.rotation.y = 0.22; p.posa({});
    const ty = p.S.testa[1], k = p.S.R / 0.112;
    cam.position.set(0.02, ty - 0.02 * k, 1.05 * k + 0.12); cam.lookAt(0, ty - 0.085 * k, 0); cam.fov = 26;
  } else if (VISTA === 0) {
    const ps = fila(ETA, 0, 0.62);
    ps[0].g.position.y = 0.32; ps[0].posa({});
    ps.forEach((p, i) => { if (i) p.posa({ faccia: i === 1 ? { bocca: 'triste' } : {} }); ETICHETTE.push([p, ETA[i][1], ETA[i][2]]); });
    cam.position.set(0, 0.62, 5.2); cam.lookAt(0, 0.5, 0); cam.fov = 26;
  } else if (VISTA === 1 || VISTA === 2) {
    const lista = VISTA === 1 ? ALTRI.slice(0, 9) : ALTRI.slice(9); const a = fila(lista, 0, 0.5);
    a.forEach((p, i) => { p.posa({}); ETICHETTE.push([p, lista[i][1]]); });
    cam.position.set(0, 0.62, 5.6); cam.lookAt(0, 0.5, 0); cam.fov = 26;
  } else if (VISTA === 3) {
    const a = fila(SCUOLA, 0, 0.5);
    a.forEach((p, i) => { p.posa({}); ETICHETTE.push([p, SCUOLA[i][1]]); });
    cam.position.set(0, 0.62, 5.6); cam.lookAt(0, 0.5, 0); cam.fov = 26;
  } else if (VISTA === 4) {
    const ps = fila([['gue_bimbo'], ['gue_ragazzo'], ['gue_adulto'], ['gue_oggi']], 0, 0.42);
    ps.forEach((p) => p.posa({}));
    cam.position.set(0, 0.86, 2.4); cam.lookAt(0, 0.72, 0); cam.fov = 24;
  } else if (VISTA === 8) {                                         // (vestiti nuovi, 4/12) pantaloni e scarpe di Guè da vicino
    const ps = fila(ETA.slice(1), 0, 0.42); ps.forEach((p) => p.posa({}));
    cam.position.set(0, 0.36, 2.9); cam.lookAt(0, 0.36, 0); cam.fov = 22;
  } else if (VISTA === 9) {                                         // Guè da dietro (cappuccio, tasche dietro, il fondo dei pantaloni)
    const ps = fila(ETA.slice(1), 0, 0.56); ps.forEach((p) => { p.g.rotation.y = Math.PI * 0.82; p.posa({}); });
    cam.position.set(0, 0.6, 3.8); cam.lookAt(0, 0.46, 0); cam.fov = 26;
  } else if (VISTA === 10) {                                        // le braccia piegate: le pieghe delle maniche al gomito, i polsini
    const ps = fila(ETA.slice(1), 0, 0.5);
    ps.forEach((p) => {
      const k = Math.hypot(...p.S.riposo.mano) / 0.25, v = (a) => a.map((x) => x * k);
      p.posa({ braccia: { D: { gomito: v([0.06, -0.1, 0.05]), mano: v([0.0, 0.03, 0.13]), forma: 'pugno' }, S: { gomito: v([0.065, -0.11, -0.01]), mano: v([0.03, -0.15, 0.11]) } } });
    });
    cam.position.set(0, 0.66, 3.3); cam.lookAt(0, 0.55, 0); cam.fov = 24;
  } else if (VISTA >= 11) {                                         // (4/12 sera) maglietta, collane, orologio, anelli e cappellino da vicino
    const GR = [ETA[3], ETA[4], ETA[5]];
    const ps = fila(GR, 0, VISTA === 14 ? 0.62 : 0.44);
    ps.forEach((p, i) => {
      const k = Math.hypot(...p.S.riposo.mano) / 0.25, v = (a) => a.map((x) => x * k);
      if (VISTA === 14) p.posa({});
      else p.posa({ braccia: { D: { gomito: v([0.05, -0.12, 0.03]), mano: v([-0.02, -0.03, 0.13]), forma: 'pugno', giro: -0.4 }, S: { gomito: v([0.04, -0.12, 0.0]), mano: v([0.06, -0.24, 0.03]) } } });
      if (VISTA === 12) p.g.rotation.y = -0.55;
      if (VISTA !== 13) ETICHETTE.push([p, GR[i][1], GR[i][2]]);
    });
    if (VISTA === 11) { cam.position.set(0, 0.64, 2.25); cam.lookAt(0, 0.6, 0); cam.fov = 24; }
    else if (VISTA === 12) { cam.position.set(0, 0.7, 2.3); cam.lookAt(0, 0.6, 0); cam.fov = 24; }
    else if (VISTA === 13) { cam.position.set(-0.2, 0.56, 0.95); cam.lookAt(-0.33, 0.52, 0.1); cam.fov = 26; }
    else { cam.position.set(0, 0.62, 5.2); cam.lookAt(0, 0.5, 0); cam.fov = 26; }
  } else if (VISTA === 7) {                                         // i polsi da vicino (controllo delle maniche)
    const a = fila([['luche'], ['marracash'], ['geolier']], 0, 0.36); a.forEach((p) => p.posa({}));
    cam.position.set(0.1, 0.5, 1.2); cam.lookAt(0, 0.42, 0); cam.fov = 30;
  } else {
    const lista = VISTA === 5 ? ALTRI.slice(0, 9) : ALTRI.slice(9); const a = fila(lista, 0, 0.3);
    a.forEach((p, i) => { p.posa({}); ETICHETTE.push([p, lista[i][1]]); });
    cam.position.set(0, 0.86, 3.0); cam.lookAt(0, 0.8, 0); cam.fov = 26;
  }
  cam.aspect = W / H; cam.updateProjectionMatrix();
}
M.film({
  fonts: [font(40, 800, 'Sub'), font(30, 700, 'Sub')],
  samples: 1,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaAmbiente(G.ENV); studio();
    for (const [n] of [...ETA, ...ALTRI, ...SCUOLA]) P[n] = await pupazzo(n);
  },
  draw(ctx, u, t) {
    vista(t);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); G.R.toneMappingExposure = 0.8;
    G.renderSet(ctx, { scene, camera: cam, bloom: 0.3, bloomThreshold: 1.0, bloomRadius: 0.4, ao: 0.8, dof: VISTA === 3 ? null : null, tono: { ombre: '#2A1A14', luci: '#FFE8C8', forza: 0.08, grana: 0.02 }, update() {} }, t, u, {});
    ctx.textAlign = 'center';
    for (const [p, a, b] of ETICHETTE) {
      p.g.updateMatrixWorld(true); const vicino = VISTA >= 5 && VISTA <= 7; const [x, y0] = schermo(vicino ? p.cima() : p.g.localToWorld(new THREE.Vector3(0, -0.06, 0.2)));
      const y = vicino ? y0 - 80 : VISTA === 11 || VISTA === 12 ? H - 150 : y0;       // da vicino le scritte in basso, sulle gambe (in alto finivano fuori)
      ctx.font = font(VISTA === 0 || VISTA >= 11 ? 34 : VISTA >= 5 ? 20 : 26, 800, 'Sub'); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.fillStyle = '#FFFFFF';
      ctx.strokeText(a, x, y + 34); ctx.fillText(a, x, y + 34);
      if (b) { ctx.font = font(28, 700, 'Sub'); ctx.fillStyle = '#FFD24A'; ctx.strokeText(b, x, y + 70); ctx.fillText(b, x, y + 70); }
    }
  },
});
