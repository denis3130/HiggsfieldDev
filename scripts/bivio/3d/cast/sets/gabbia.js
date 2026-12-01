// «La gabbia» (1/12, video a sé, tema scelto da me) — la tromba delle scale di un vecchio palazzo, di notte, con l'ascensore a gabbia nel mezzo.
// Le rampe girano attorno al vano (chiuso da sbarre verticali, coi cancelli a grata a ogni piano); la cabina è una gabbia di ferro a rombi col
// pavimento di legno, la lampadina nel globo opalino, la pulsantiera d'ottone e la lampada rossa d'emergenza. Pavimento del pianterreno a scacchi.
// Dentro la cabina, ferma tra il pianterreno e il primo piano: tu e il ferito (col coltello). Sulle scale scende il «medico» del terzo piano, con la torcia.
// gabbiaSet() → { scene, camera, update(t, u, o), discesa(s), GAB }
// o: { cam, look, fov, roll, cabY (il pavimento della cabina), cancello (0 chiuso … 1 aperto), porte: { piano: apertura }, lampadina, emergenza,
//      luceScale (la luce a tempo del pianterreno), chiamata (il pulsante di chiamata acceso), bottone ('T'|'1'…, acceso), alt (il pulsante rosso),
//      tu, ferito, medico (pose), coltello: { orig, dir, n, su: 'ferito' }, stringe (0..1: la mano del ferito sul tuo polso), torcia: { verso: [x, y, z], k },
//      telefono: 0/1, sangue (le gocce sul pavimento della cabina), goccia: { y } (una goccia che cade nel vano), schizzo, ambiente, fronte, debugPos }
import * as G from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { THREE, V, rnd, tex, mat, piatto as basic, sfera, add, tra, luci, ombre, alone, PI } from './stile.js';
import { tuGabbia, ferito, medico, telefono } from './adulti.js';
import { porta } from './testimone_set.js';

export const GAB = { FH: 3.0, WX: 0.62, WZ: 1.26, RW: 1.2, LZ: 1.3, SX: 0.6, SZ: 0.6, CX: 0.5, CZ: 0.47, CH: 2.15, NS: 9, PORTA: 0.42 };
const { FH, WX, WZ, RW, LZ, SX, SZ, CX, CZ, CH, NS, PORTA } = GAB;
const X0 = WX + RW, Z0 = WZ + LZ, HT = 4 * FH + 2.6;

// la grata a rombi: un rombo per piastrella, le sbarre lungo i lati (si saldano con le piastrelle vicine), una rosetta a ogni incrocio
const rombiTela = (() => { let c = null; return () => (c ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.clearRect(0, 0, 256, 256);
  x.strokeStyle = '#FFFFFF'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 128); x.lineTo(128, 0); x.lineTo(256, 128); x.lineTo(128, 256); x.closePath(); x.stroke();
  for (const [a, b] of [[0, 128], [128, 0], [256, 128], [128, 256]]) { x.beginPath(); x.arc(a, b, 15, 0, 7); x.fillStyle = '#FFFFFF'; x.fill(); }
  return cv; })()); })();
function grata(larg, alt, passo = 0.16, colore = '#2A2B30') {
  const t = new THREE.CanvasTexture(rombiTela()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(larg / passo, alt / passo); t.anisotropy = 8;
  return new THREE.MeshPhongMaterial({ color: colore, specular: '#7C808A', shininess: 38, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide });
}
// le sbarre verticali del vano (una ogni 10 cm)
function sbarre(larg, alt, passo = 0.1) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const x = cv.getContext('2d'); x.clearRect(0, 0, 64, 8); x.fillStyle = '#fff'; x.fillRect(27, 0, 10, 8);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(larg / passo, 1);
  return new THREE.MeshPhongMaterial({ color: '#222327', specular: '#6E727A', shininess: 30, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide });
}

export function gabbiaSet() {
  const r = rnd(404), scene = new THREE.Scene(); scene.background = new THREE.Color('#020305'); scene.fog = new THREE.Fog('#020305', 5, 24);
  const cam = G.camera(50, 0.02, 80); scene.add(cam);
  const amb = new THREE.Group(); scene.add(amb);
  const pietra = mat(0xffffff, { map: tex(256, 256, (c, w, h) => { c.fillStyle = '#9A9284'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '40,36,30'},${r(0.05, 0.2)})`; c.fillRect(r() * w, r() * h, r(1, 3), r(1, 3)); } }, [2, 2]) });
  const alzata = mat('#6A645A'), legno = mat('#4A2E1C'), ferro = new THREE.MeshPhongMaterial({ color: '#1E1F23', specular: '#6E727A', shininess: 30 });
  const ottone = new THREE.MeshPhongMaterial({ color: '#B08A3E', specular: '#FFE6A8', shininess: 70 });
  // l'intonaco della tromba: crema sopra, lo zoccolo verde scuro in basso a ogni piano (a fasce di un piano)
  const intonaco = (w, h) => { const t = tex(128, 512, (c, W_, H_) => { c.fillStyle = '#B2A98E'; c.fillRect(0, 0, W_, H_); const q = rnd(9); for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '90,80,60' : '220,210,190'},${q(0.03, 0.09)})`; c.beginPath(); c.arc(q() * W_, q() * H_, q(4, 22), 0, 7); c.fill(); }
      c.fillStyle = '#3F4A3C'; c.fillRect(0, H_ * (1 - 1.15 / FH), W_, H_ * 1.15 / FH); c.fillStyle = '#2A3229'; c.fillRect(0, H_ * (1 - 1.15 / FH), W_, 5); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.4, h / FH); return mat(0xffffff, { map: t }); };
  // ---------------------------------------------------------------- le rampe, i pianerottoli, i mezzanini (come la scala dell'episodio 2, col pozzo più largo per l'ascensore)
  const rampa = (y0, xa, xb, za, zb) => { const g = new THREE.Group(); amb.add(g); const n = NS, dz = (zb - za) / n, dy = (FH / 2) / n;
    for (let i = 0; i < n; i++) { const z = za + dz * (i + 0.5), y = y0 + dy * (i + 1);
      add(g, new THREE.BoxGeometry(xb - xa, 0.035, Math.abs(dz) + 0.025), pietra, V((xa + xb) / 2, y - 0.0175, z));
      add(g, new THREE.BoxGeometry(xb - xa, dy, 0.02), alzata, V((xa + xb) / 2, y - dy / 2, za + dz * i)); }
    const lz = Math.abs(zb - za), sl = add(g, new THREE.BoxGeometry(xb - xa, 0.14, Math.hypot(lz, FH / 2)), mat('#57524A'), V((xa + xb) / 2, y0 + FH / 4 - 0.14, (za + zb) / 2)); sl.rotation.x = -Math.atan2(FH / 2, lz) * Math.sign(zb - za);
    return g; };
  const ringhiera = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; tra(amb, a, b, 0.026, 0.026, legno); const L = a.distanceTo(b), n = Math.max(1, Math.round(L / 0.12));
    for (let k = 0; k < n; k++) { const p = a.clone().lerp(b, (k + 0.5) / n); tra(amb, V(p.x, p.y - 0.93, p.z), V(p.x, p.y - 0.02, p.z), 0.007, 0.007, ferro); } } };
  const scacchi = mat(0xffffff, { map: tex(256, 256, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#1C1B1A' : '#D9D3C4'; c.fillRect(i * 64, j * 64, 64, 64); }
    const q = rnd(31); for (let i = 0; i < 500; i++) { c.strokeStyle = `rgba(${q() < 0.5 ? '255,255,255' : '0,0,0'},${q(0.04, 0.12)})`; c.lineWidth = q(0.5, 1.5); c.beginPath(); const x0 = q() * w, y0 = q() * h; c.moveTo(x0, y0); c.lineTo(x0 + q(-30, 30), y0 + q(-30, 30)); c.stroke(); } }, [X0 * 2 / 1.2, Z0 * 2 / 1.2]) });
  const pav = add(amb, new THREE.PlaneGeometry(2 * X0, 2 * Z0), scacchi, V(0, 0, 0)); pav.rotation.x = -PI / 2; scacchi.polygonOffset = true; scacchi.polygonOffsetFactor = 2; scacchi.polygonOffsetUnits = 4;   // col pavimento della cabina al pianterreno (stessa quota) sfarfallava
  for (let f = 0; f <= 4; f++) { const y = f * FH;
    if (f > 0) { add(amb, new THREE.BoxGeometry(2 * X0, 0.16, LZ), pietra, V(0, y - 0.08, -(WZ + LZ / 2)));                  // il pianerottolo del piano
      add(amb, new THREE.BoxGeometry(2 * WX, 0.16, WZ - SZ), pietra, V(0, y - 0.08, -(SZ + (WZ - SZ) / 2))); }               // il pezzo davanti al cancello dell'ascensore
    if (f < 4) { add(amb, new THREE.BoxGeometry(2 * X0, 0.16, LZ), pietra, V(0, y + FH / 2 - 0.08, WZ + LZ / 2));            // il mezzanino
      rampa(y, WX, X0, -WZ, WZ); rampa(y + FH / 2, -X0, -WX, WZ, -WZ);
      ringhiera([V(WX, y + 0.95, -WZ), V(WX, y + FH / 2 + 0.95, WZ), V(-WX, y + FH / 2 + 0.95, WZ), V(-WX, y + FH + 0.95, -WZ)]); }
    if (f > 0) { ringhiera([V(-WX, y + 0.95, -WZ), V(-WX, y + 0.95, -SZ - 0.02)]); ringhiera([V(WX, y + 0.95, -SZ - 0.02), V(WX, y + 0.95, -WZ)]); }
    // due porte per piano sul muro di fondo del pianerottolo; al pianterreno il portone
    if (f > 0) for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 1.0, y, -Z0 + 0.03); amb.add(p); const pg_ = porta(p, { numero: String(f * 2 + (s > 0 ? 1 : 0)), colore: s > 0 ? '#4E3426' : '#3C2A20' }); if (f === 3 && s > 0) pg_.userData.anta.rotation.y = -0.5; }
    // la finestra del mezzanino sul cortile: la luce fredda della strada
    if (f < 4) { const fy = y + FH / 2 + 0.95; add(amb, new THREE.PlaneGeometry(1.1, 1.3), basic('#24324C'), V(0, fy + 0.65, Z0 - 0.02)).rotation.y = PI;
      for (const [w, h, x, yy] of [[1.18, 0.05, 0, fy], [1.18, 0.05, 0, fy + 1.3], [0.05, 1.3, -0.57, fy + 0.65], [0.05, 1.3, 0.57, fy + 0.65], [0.04, 1.3, 0, fy + 0.65]]) add(amb, new THREE.BoxGeometry(w, h, 0.06), mat('#8E8A80'), V(x, yy, Z0 - 0.04));
      const lf = new THREE.PointLight('#6E88C0', 1.3, 6, 1.3); lf.position.set(0, fy + 0.7, Z0 - 0.4); scene.add(lf); } }
  // la porta del medico al terzo piano è socchiusa: la luce calda di casa sua sul pianerottolo
  const LM = new THREE.PointLight('#FFB872', 1.6, 4, 1.4); LM.position.set(1.0, 3 * FH + 1.2, -Z0 + 0.6); scene.add(LM);
  // il portone del pianterreno (da dove sei entrato) e le cassette della posta
  { const p = new THREE.Group(); p.position.set(0, 0, -Z0 + 0.03); amb.add(p); porta(p, { colore: '#3A2618' }); p.scale.set(1.5, 1.45, 1);
    const cp = mat('#5E5A52'); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { add(amb, new THREE.BoxGeometry(0.02, 0.17, 0.24), cp, V(-X0 + 0.01, 1.2 + i * 0.19, -Z0 + 0.4 + j * 0.26)); add(amb, new THREE.BoxGeometry(0.004, 0.012, 0.16), basic('#141414'), V(-X0 + 0.022, 1.27 + i * 0.19, -Z0 + 0.4 + j * 0.26)); } }
  // i muri della tromba
  for (const [w, x, z, ry] of [[2 * X0, 0, -Z0, 0], [2 * X0, 0, Z0, PI], [2 * Z0, -X0, 0, PI / 2], [2 * Z0, X0, 0, -PI / 2]]) { const m = add(amb, new THREE.PlaneGeometry(w, HT), intonaco(w, HT), V(x, HT / 2, z)); m.rotation.y = ry; }
  add(amb, new THREE.PlaneGeometry(2 * X0, 2 * Z0), mat('#1A1814'), V(0, HT, 0)).rotation.x = PI / 2;        // il soffitto in cima (lucernario spento)
  // ---------------------------------------------------------------- il vano: sbarre su tre lati, davanti le spalle dei cancelli; le fasce piatte ogni metro, i montanti
  const vano = new THREE.Group(); scene.add(vano);
  for (const s of [-1, 1]) { const m = add(vano, new THREE.PlaneGeometry(2 * SZ, HT), sbarre(2 * SZ, HT), V(s * SX, HT / 2, 0)); m.rotation.y = PI / 2; }
  add(vano, new THREE.PlaneGeometry(2 * SX, HT), sbarre(2 * SX, HT), V(0, HT / 2, SZ));
  for (const s of [-1, 1]) add(vano, new THREE.PlaneGeometry(SX - PORTA, HT), sbarre(SX - PORTA, HT), V(s * (PORTA + (SX - PORTA) / 2), HT / 2, -SZ));
  for (let f = 0; f <= 4; f++) { const y0 = f * FH + 2.2, y1 = f < 4 ? (f + 1) * FH : HT; add(vano, new THREE.PlaneGeometry(2 * PORTA, y1 - y0), sbarre(2 * PORTA, y1 - y0), V(0, (y0 + y1) / 2, -SZ)); }
  for (let y = 1.0; y < HT; y += 1.0) { for (const s of [-1, 1]) add(vano, new THREE.BoxGeometry(0.012, 0.035, 2 * SZ), ferro, V(s * SX, y, 0)); add(vano, new THREE.BoxGeometry(2 * SX, 0.035, 0.012), ferro, V(0, y, SZ)); }
  for (const [x, z] of [[-SX, -SZ], [SX, -SZ], [-SX, SZ], [SX, SZ]]) add(vano, new THREE.BoxGeometry(0.04, HT, 0.04), ferro, V(x, HT / 2, z));
  for (const s of [-1, 1]) add(vano, new THREE.BoxGeometry(0.025, HT, 0.05), ferro, V(s * (CX + 0.05), HT / 2, 0));          // le guide della cabina
  // i cancelli ai piani: grata a rombi in un telaio di ferro, maniglia d'ottone; il cardine a sinistra, si aprono verso il pianerottolo
  const porte = [];
  for (let f = 0; f <= 4; f++) { const g = new THREE.Group(); g.position.set(-PORTA, f * FH, -SZ - 0.015); vano.add(g); const W_ = 2 * PORTA, Hh = 2.15;
    add(g, new THREE.PlaneGeometry(W_, Hh), grata(W_, Hh, 0.14), V(W_ / 2, Hh / 2, 0));
    for (const [w, h, x, y] of [[W_, 0.04, W_ / 2, Hh], [W_, 0.04, W_ / 2, 0.02], [0.04, Hh, 0.02, Hh / 2], [0.04, Hh, W_ - 0.02, Hh / 2], [W_, 0.03, W_ / 2, 1.05]]) add(g, new THREE.BoxGeometry(w, h, 0.025), ferro, V(x, y, 0));
    tra(g, V(W_ - 0.07, 1.0, -0.02), V(W_ - 0.07, 1.16, -0.02), 0.009, 0.009, ottone); add(g, new THREE.BoxGeometry(0.04, 0.06, 0.012), ottone, V(W_ - 0.07, 1.08, -0.01));
    add(vano, new THREE.BoxGeometry(2 * PORTA + 0.1, 0.03, 0.14), pietra, V(0, f * FH + 0.015, -SZ - 0.05));      // la soglia
    porte.push(g); }
  // il pulsante di chiamata al pianterreno (a destra del cancello) e la lampadina «occupato»
  const chiamata = new THREE.Group(); chiamata.position.set(0.51, 1.2, -SZ - 0.03); vano.add(chiamata);
  add(chiamata, new THREE.BoxGeometry(0.1, 0.2, 0.012), ottone, V(0, 0, 0));
  const btnC = add(chiamata, new THREE.CircleGeometry(0.018, 20), basic('#3A2C1A'), V(0, -0.03, -0.0065)); btnC.rotation.y = PI;
  const occ = add(chiamata, new THREE.CircleGeometry(0.008, 14), basic('#3A0F0C'), V(0, 0.05, -0.0065)); occ.rotation.y = PI;
  // la luce a tempo del pianterreno: una plafoniera sul muro sopra il portone
  add(amb, new THREE.SphereGeometry(0.12, 20, 10, 0, PI * 2, 0, PI / 2), basic('#F2E3C4'), V(0, 3.2, -Z0 + 0.02)).rotation.x = PI / 2;
  const LS = new THREE.PointLight('#FFD9A4', 0, 9, 1.3); LS.position.set(0, 2.9, -Z0 + 0.5); scene.add(LS);
  const LP = new THREE.PointLight('#7C94C8', 0.7, 6.5, 1.4); LP.position.set(0, 2.3, -Z0 + 0.35); scene.add(LP);          // la strada, dal vetro sopra il portone: sempre accesa, fioca
  // ---------------------------------------------------------------- la cabina
  const cab = new THREE.Group(); scene.add(cab);
  const tavole = tex(256, 256, (c, w, h) => { const q = rnd(55); for (let i = 0; i < 6; i++) { c.fillStyle = ['#5A3A22', '#4E321E', '#62412A'][i % 3]; c.fillRect(i * w / 6, 0, w / 6, h); c.fillStyle = 'rgba(20,10,4,0.6)'; c.fillRect(i * w / 6, 0, 2, h); }
    for (let i = 0; i < 300; i++) { c.strokeStyle = `rgba(30,16,8,${q(0.05, 0.15)})`; c.lineWidth = 1; c.beginPath(); const x = q() * w; c.moveTo(x, 0); c.lineTo(x + q(-4, 4), h); c.stroke(); } });
  add(cab, new THREE.BoxGeometry(2 * CX, 0.07, 2 * CZ), mat(0xffffff, { map: tavole }), V(0, -0.035, 0));
  add(cab, new THREE.BoxGeometry(2 * CX + 0.03, 0.12, 2 * CZ + 0.03), ferro, V(0, -0.13, 0));                                       // il telaio sotto
  for (const s of [-1, 1]) { const m = add(cab, new THREE.PlaneGeometry(2 * CZ, CH - 0.14), grata(2 * CZ, CH - 0.14), V(s * CX, CH / 2 + 0.03, 0)); m.rotation.y = PI / 2; }
  add(cab, new THREE.PlaneGeometry(2 * CX, CH - 0.14), grata(2 * CX, CH - 0.14), V(0, CH / 2 + 0.03, CZ));
  const tetto = add(cab, new THREE.PlaneGeometry(2 * CX, 2 * CZ), grata(2 * CX, 2 * CZ, 0.2), V(0, CH, 0)); tetto.rotation.x = PI / 2;
  for (const [x, z] of [[-CX, -CZ], [CX, -CZ], [-CX, CZ], [CX, CZ]]) add(cab, new THREE.BoxGeometry(0.035, CH, 0.035), ferro, V(x, CH / 2, z));
  for (const y of [0.04, 1.05, CH]) { add(cab, new THREE.BoxGeometry(2 * CX, 0.03, 0.02), ferro, V(0, y, CZ)); for (const s of [-1, 1]) add(cab, new THREE.BoxGeometry(0.02, 0.03, 2 * CZ), ferro, V(s * CX, y, 0)); }
  add(cab, new THREE.BoxGeometry(2 * CX, 0.04, 0.02), ferro, V(0, CH, -CZ));
  for (const s of [-1, 1]) tra(cab, V(s * (CX - 0.05), 0.92, CZ - 0.05), V(s * (CX - 0.05), 0.92, -CZ + 0.12), 0.016, 0.016, legno);        // i corrimano di legno ai lati
  tra(cab, V(-CX + 0.05, 0.92, CZ - 0.05), V(CX - 0.05, 0.92, CZ - 0.05), 0.016, 0.016, legno);
  // il cancello a pantografo: la grata si stringe verso sinistra quando si apre (le losanghe si schiacciano), la sbarra d'ottone al bordo libero
  const panT = new THREE.CanvasTexture(rombiTela()); panT.wrapS = panT.wrapT = THREE.RepeatWrapping; panT.repeat.set(2 * CX / 0.12, (CH - 0.1) / 0.16);
  const canc = add(cab, new THREE.PlaneGeometry(1, CH - 0.1), new THREE.MeshPhongMaterial({ color: '#2A2B30', specular: '#7C808A', shininess: 38, alphaMap: panT, alphaTest: 0.5, side: THREE.DoubleSide }), V(0, CH / 2, -CZ));
  const bordoC = tra(cab, V(0, 0.08, -CZ - 0.01), V(0, CH - 0.06, -CZ - 0.01), 0.011, 0.011, ottone);
  // la pulsantiera d'ottone sulla parete destra, vicino al cancello (guardando dentro: x = +CX)
  const pu = new THREE.Group(); pu.position.set(CX - 0.015, 1.0, -CZ + 0.15); pu.rotation.y = -PI / 2; cab.add(pu);
  add(pu, new THREE.PlaneGeometry(0.1, 0.32), new THREE.MeshPhongMaterial({ color: 0xffffff, specular: '#FFE6A8', shininess: 60, map: tex(100, 320, (c, w, h) => { c.fillStyle = '#B48E44'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6E5522'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
    c.font = '700 20px Display'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['4', '3', '2', '1', 'T'].forEach((s, i) => { c.fillStyle = '#2A1E0C'; c.beginPath(); c.arc(w / 2, 34 + i * 46, 16, 0, 7); c.fill(); c.fillStyle = '#D9C08A'; c.fillText(s, w / 2, 35 + i * 46); });
    c.fillStyle = '#6E1410'; c.beginPath(); c.arc(w / 2, 280, 18, 0, 7); c.fill(); c.fillStyle = '#FFD9CC'; c.font = '700 13px Display'; c.fillText('ALT', w / 2, 281); }) }), V(0, 0, 0));
  const luciBtn = {}; ['4', '3', '2', '1', 'T'].forEach((s, i) => { const m = add(pu, new THREE.CircleGeometry(0.0055, 16), basic('#FFC45A'), V(0, 0.16 - (34 + i * 46) / 1000, 0.002)); m.visible = false; luciBtn[s] = m; });
  const luceAlt = add(pu, new THREE.CircleGeometry(0.0062, 16), basic('#FF3B2A'), V(0, 0.16 - 0.28, 0.002)); luceAlt.visible = false;
  // la luce: il globo opalino al centro del soffitto della cabina; la lampada rossa d'emergenza sopra il cancello
  const globo = add(cab, sfera(0.055, 20), basic('#FFE1AE'), V(0, CH - 0.12, 0)); add(cab, new THREE.CylinderGeometry(0.02, 0.03, 0.06, 12), ottone, V(0, CH - 0.05, 0));
  const lampRossa = add(cab, new THREE.BoxGeometry(0.07, 0.04, 0.035), basic('#3A0C0A'), V(0.28, CH - 0.06, -CZ + 0.03));
  const LB = new THREE.PointLight('#FFC27A', 0, 9, 1.4); LB.castShadow = true; LB.shadow.mapSize.set(512, 512); LB.shadow.camera.near = 0.05; LB.shadow.bias = -0.004; LB.shadow.radius = 2; cab.add(LB);
  // i tre cavi d'acciaio dal tetto della cabina fino in cima al vano
  const cavi = new THREE.Group(); scene.add(cavi); const acc = new THREE.MeshPhongMaterial({ color: '#4A4C52', specular: '#B8BCC6', shininess: 60 });
  for (const dx of [-0.03, 0, 0.03]) add(cavi, new THREE.CylinderGeometry(0.0075, 0.0075, 1, 8), acc, V(dx, 0.5, 0));
  // le gocce di sangue sul pavimento della cabina (vicino al ferito) e quella che cade nel vano, con lo schizzo sui quadri del pianterreno
  const gocce = new THREE.Group(); cab.add(gocce); const sgM = new THREE.MeshLambertMaterial({ color: '#4A0608', transparent: true, depthWrite: false });
  for (let i = 0; i < 9; i++) { const d = add(gocce, new THREE.CircleGeometry(1, 16), sgM, V(0.18 + r(-0.12, 0.14), 0.002, r(-0.3, 0.18)), [r(0.008, 0.02), r(0.007, 0.016), 1]); d.rotation.x = -PI / 2; }
  const goccia = add(scene, sfera(0.006, 10), new THREE.MeshPhongMaterial({ color: '#5A0709', specular: '#FFB0A0', shininess: 90 }), V(0, 0, 0), [1, 1.6, 1]);
  const schizzo = add(scene, new THREE.CircleGeometry(1, 20), sgM.clone(), V(0.22, 0.003, 0.05), [0.03, 0.022, 1]); schizzo.rotation.x = -PI / 2;
  ombre(amb, { fa: true, riceve: true }); ombre(vano, { fa: true, riceve: true }); ombre(cab, { fa: true, riceve: true });
  // ---------------------------------------------------------------- i tre personaggi
  const TU = tuGabbia(), FE = ferito(), ME = medico(); for (const P of [TU, FE, ME]) { scene.add(P.group); ombre(P.group, { fa: true, riceve: true }); }
  const tel = telefono(TU, 'AL', '#FFFFFF');
  const schermoT = tex(256, 544, (c, w, h) => { c.fillStyle = '#0B0D12'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8ECF4'; c.font = '600 22px UI'; c.textAlign = 'left'; c.fillText('02:07', 18, 34);
    c.fillStyle = '#FF453A'; c.font = '700 18px UI'; c.textAlign = 'right'; c.fillText('Nessun servizio', w - 14, 34);
    c.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 4; i++) c.fillRect(w - 150 + i * 9, 26 - i * 4, 6, 6 + i * 4);
    c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.font = '300 92px UI'; c.fillText('02:07', w / 2, 200); c.font = '500 22px UI'; c.fillStyle = '#C9CED8'; c.fillText('martedì 1 dicembre', w / 2, 240);
    c.fillStyle = 'rgba(255,69,58,0.2)'; M.rrect(c, 16, 286, w - 32, 150, 22); c.fill();
    c.strokeStyle = '#FF6B61'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.strokeRect(w / 2 - 44 + i * 24, 336 - i * 10, 12, 18 + i * 10); } c.beginPath(); c.moveTo(w / 2 - 54, 352); c.lineTo(w / 2 + 50, 300); c.stroke();
    c.fillStyle = '#FF6B61'; c.font = '800 34px UI'; c.fillText('Nessun servizio', w / 2, 398); c.fillStyle = '#E8ECF4'; c.font = '500 19px UI'; c.fillText('Chiamate non disponibili', w / 2, 424); });
  schermoT.center.set(0.5, 0.5); schermoT.rotation = Math.PI; tel.schermo.material = new THREE.MeshBasicMaterial({ map: schermoT });
  // ---------------------------------------------------------------- il coltello (lo stesso modello della cantina), sporco di sangue
  const colt = new THREE.Group(); colt.visible = false; scene.add(colt);
  { const acciaio = new THREE.MeshPhongMaterial({ color: '#C3C9D1', specular: '#FFFFFF', shininess: 110 });
    const s2 = new THREE.Shape(); s2.moveTo(0, 0.012); s2.lineTo(0.14, 0.0105); s2.quadraticCurveTo(0.178, 0.009, 0.19, 0.0); s2.quadraticCurveTo(0.16, -0.016, 0.06, -0.0215); s2.lineTo(0, -0.0225); s2.closePath();
    const lg = new THREE.ExtrudeGeometry(s2, { depth: 0.0018, bevelEnabled: false }); lg.translate(0, 0, -0.0009); add(colt, lg, acciaio);
    const sg = tex(128, 32, (c, w, h) => { c.clearRect(0, 0, w, h); const q = rnd(12); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(110,6,8,${q(0.3, 0.8)})`; c.beginPath(); c.ellipse(q(0.35, 1) * w, q() * h, q(3, 12), q(1, 4), q(-0.4, 0.4), 0, 7); c.fill(); } });
    for (const z of [-0.0011, 0.0011]) { const m = add(colt, new THREE.PlaneGeometry(0.17, 0.034), new THREE.MeshPhongMaterial({ map: sg, transparent: true, depthWrite: false, shininess: 80, specular: '#FF9A8A', side: THREE.DoubleSide }), V(0.095, -0.004, z)); m.rotation.y = z < 0 ? PI : 0; }
    add(colt, new THREE.BoxGeometry(0.008, 0.036, 0.009), acciaio, V(-0.002, -0.005, 0));
    const L0 = -0.118, R0 = 0.011, m2 = new THREE.Shape(); m2.moveTo(L0 + 0.008, -R0); m2.lineTo(-0.006, -R0 + 0.001); m2.lineTo(-0.006, R0 - 0.001); m2.lineTo(L0 + 0.008, R0);
    m2.quadraticCurveTo(L0, R0, L0, R0 - 0.008); m2.lineTo(L0, -R0 + 0.008); m2.quadraticCurveTo(L0, -R0, L0 + 0.008, -R0);
    const mg = new THREE.ExtrudeGeometry(m2, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3 }); mg.translate(0, -0.005, -0.005);
    add(colt, mg, new THREE.MeshPhongMaterial({ color: '#1C1B1E', specular: '#55575E', shininess: 45 }));
    for (const x of [-0.035, -0.085]) for (const z of [-0.0085, 0.0085]) { const c = add(colt, new THREE.CircleGeometry(0.0028, 12), acciaio, V(x, -0.005, z)); c.rotation.y = z < 0 ? PI : 0; }
    ombre(colt, { fa: true, riceve: false }); }
  const _bx = V(0, 0, 0), _by = V(0, 0, 0), _bz = V(0, 0, 0), _m4 = new THREE.Matrix4();
  function posaColtello(orig, dir, n) { _bx.copy(dir).normalize(); _bz.copy(n || V(0, 1, 0)); _bz.addScaledVector(_bx, -_bz.dot(_bx)).normalize(); _by.crossVectors(_bz, _bx);
    _m4.makeBasis(_bx, _by, _bz); colt.quaternion.setFromRotationMatrix(_m4); colt.position.copy(orig); colt.visible = true; }
  // ---------------------------------------------------------------- la torcia del medico: corpo di gomma nera, testa più larga, la lente accesa, il fascio nella polvere
  const torcia = new THREE.Group(); scene.add(torcia); const gomma = new THREE.MeshPhongMaterial({ color: '#16171A', specular: '#4A4C52', shininess: 25 });
  add(torcia, new THREE.CylinderGeometry(0.017, 0.017, 0.17, 16), gomma, V(0, 0, -0.06)).rotation.x = PI / 2;          // il manico lungo -z (la luce esce verso +z)
  add(torcia, new THREE.CylinderGeometry(0.027, 0.019, 0.05, 18), gomma, V(0, 0, 0.045)).rotation.x = PI / 2;
  const lente = add(torcia, new THREE.CircleGeometry(0.024, 20), basic('#FFF6E0'), V(0, 0, 0.0705));
  // il fascio nella polvere: più chiaro dove lo guardi di fronte, sfuma sui bordi (con un colore piatto i bordi del cono erano una tendina netta)
  const fascioM = new THREE.ShaderMaterial({ uniforms: { colore: { value: new THREE.Color('#FFE9C2') }, opacity: { value: 0.05 }, mappa: { value: tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.05, '#ffffff'); g.addColorStop(0.45, '#606060'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 colore; uniform float opacity; uniform sampler2D mappa; varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { float f = abs(dot(normalize(vN), normalize(-vP))); gl_FragColor = vec4(colore, opacity * texture2D(mappa, vUv).g * f * f * 1.6); gl_FragColor = linearToOutputTexel(gl_FragColor); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const fascio = add(torcia, new THREE.CylinderGeometry(0.03, 1.05, 4.2, 28, 1, true), fascioM, V(0, 0, 0.07 + 2.1)); fascio.rotation.x = -PI / 2;
  const LT = new THREE.SpotLight('#FFE7C4', 0, 16, 0.34, 0.55, 1.2); LT.castShadow = true; LT.shadow.mapSize.set(1024, 1024); LT.shadow.camera.near = 0.08; LT.shadow.bias = -0.0015; LT.position.set(0, 0, 0.07); torcia.add(LT); LT.target.position.set(0, 0, 3); torcia.add(LT.target);
  const aloneT = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#FFE2B0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); aloneT.position.set(0, 0, 0.08); aloneT.scale.set(0.22, 0.22, 1); torcia.add(aloneT);
  // la polvere nell'aria: brilla solo dentro il fascio della torcia (o nella luce della cabina)
  const NP = 700, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), p0 = []; for (let i = 0; i < NP; i++) p0.push([r(-X0, X0), r(0.2, 5.5), r(-Z0, Z0), r(0, 6.28), r(0.3, 1)]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const polv = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.011, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(polv);
  // ---------------------------------------------------------------- luci di base: pochissima ambiente fredda, la frontale debole che segue la camera
  const L = luci(scene, { amb: 0.06, fronte: 0.05, alto: 0, colore: 0x9fb4e0, ombre: false });
  // ---------------------------------------------------------------- il medico che scende: dal pianerottolo del terzo piano giù per le rampe fino all'altezza della cabina
  // (giù per la rampa -x fino al mezzanino, il mezzanino, giù per la rampa +x; s in metri dalla sua porta; torna [x, y, z, direzione])
  const xs = WX + RW / 2, seg = [], add2 = (a, b) => seg.push([a, b]);
  add2(V(1.0, 3 * FH, -Z0 + 0.6), V(-xs, 3 * FH, -WZ - 0.3));
  for (let f = 3; f >= 1; f--) { const y = f * FH; if (f < 3) add2(V(xs, y, -WZ - 0.3), V(-xs, y, -WZ - 0.3));
    add2(V(-xs, y, -WZ - 0.3), V(-xs, y, -WZ)); add2(V(-xs, y, -WZ), V(-xs, y - FH / 2, WZ)); add2(V(-xs, y - FH / 2, WZ), V(-xs, y - FH / 2, WZ + 0.45)); add2(V(-xs, y - FH / 2, WZ + 0.45), V(xs, y - FH / 2, WZ + 0.45));
    add2(V(xs, y - FH / 2, WZ + 0.45), V(xs, y - FH / 2, WZ)); add2(V(xs, y - FH / 2, WZ), V(xs, y - FH, -WZ)); if (f > 1) add2(V(xs, y - FH, -WZ), V(xs, y - FH, -WZ - 0.3)); }
  const lun = seg.map(([a, b]) => a.distanceTo(b)), tot = lun.reduce((a, b) => a + b, 0);
  function discesa(s) { s = M.clamp(s, 0, tot); for (let i = 0; i < seg.length; i++) { if (s <= lun[i] || i === seg.length - 1) { const [a, b] = seg[i], k = M.clamp(s / lun[i]), p = a.clone().lerp(b, k), d = b.clone().sub(a); return [p.x, p.y, p.z, Math.atan2(d.x, d.z)]; } s -= lun[i]; } }
  // l'altezza dei gradini dove posa il piede (sulla rampa +x tra il pianterreno e il mezzanino: per fermarlo davanti alla cabina)
  const gradino = (z) => (FH / 2) * M.clamp((z + WZ) / (2 * WZ));
  const _w = V(0, 0, 0), _w2 = V(0, 0, 0);
  return { scene, camera: cam, bloom: 0.42, bloomThreshold: 0.82, bloomRadius: 0.45, GAB, discesa, lunghezza: tot, gradino, TU, FE, ME,
    update(t, u, o = {}) {
      G.lookFrom(cam, o.cam || [0.02, HT - 0.4, 0.9], o.look || [0, 0, 0.9], o.roll || 0);
      cam.fov = o.fov || 50; cam.updateProjectionMatrix(); L.segui(cam, o.look || [0, 0, 0]);
      L.A.intensity = (o.ambiente ?? 0.06) * PI; L.F.intensity = (o.fronte ?? 0.05) * PI;
      // la cabina e i cavi
      const cy = o.cabY ?? 1.0; cab.position.set(0, cy, 0); cavi.position.set(0, cy + CH, 0); cavi.scale.set(1, HT - cy - CH, 1);
      const ap = M.clamp(o.cancello || 0), wc = 2 * CX * (1 - 0.84 * ap); canc.scale.set(wc, 1, 1); canc.position.x = -CX + wc / 2; bordoC.position.x = -CX + wc;
      porte.forEach((g, f) => { g.rotation.y = 1.75 * M.clamp((o.porte || {})[f] || 0); });
      for (const [s, m] of Object.entries(luciBtn)) m.visible = o.bottone === s; luceAlt.visible = (o.alt || 0) > 0.5;
      btnC.material.color.set((o.chiamata || 0) > 0.5 ? '#FFC45A' : '#3A2C1A'); occ.material.color.set((o.occupato || 0) > 0.5 ? '#FF3B2A' : '#3A0F0C');
      // la luce della cabina: la lampadina (calda) o, fermata, la lampada d'emergenza (rossa). È la stessa luce che fa le ombre della grata
      const lb = M.clamp(o.lampadina ?? 1), le = M.clamp(o.emergenza || 0), sf = 1 + 0.03 * Math.sin(t * 47) * Math.sin(t * 7.3);
      if (le > lb) { LB.color.set('#FF2214'); LB.intensity = 2.6 * le * sf; LB.position.set(0.28, CH - 0.12, -CZ + 0.06); } else { LB.color.set('#FFC27A'); LB.intensity = 2.4 * lb * sf; LB.position.set(0, CH - 0.2, 0); }
      LB.distance = le > lb ? 6.5 : 9;
      globo.material.color.set(lb > 0.05 ? '#FFE1AE' : '#3A342C'); globo.material.color.multiplyScalar(0.3 + 0.7 * lb); lampRossa.material.color.set(le > 0.05 ? '#FF2A1E' : '#3A0C0A');
      LS.intensity = 2.2 * M.clamp(o.luceScale || 0);
      // i personaggi: tu (prima, per sapere dove sta il tuo polso), poi il ferito (che ti stringe il polso), poi il medico con la torcia
      const q = (P, p) => { P.group.visible = !!p; if (p) P.pose(p); };
      q(TU, o.tu); TU.head.visible = true; if (o.tu && o.soggettiva) { if (o.soggettiva === 'testa') TU.head.visible = false; else TU.group.visible = false; } tel.g.visible = !!(o.tu && o.telefono && o.soggettiva !== 1);      // soggettiva: sei in posa (lui ti tiene il polso) ma non ti si vede
      let fe = o.ferito;
      if (fe && o.coltello && o.coltello.su === 'ferito') { const kc = o.coltello, d = V(...kc.dir).normalize(), orig = V(...kc.orig); posaColtello(orig, d, kc.n ? V(...kc.n) : null);
        const pa = orig.clone().addScaledVector(d, -0.03), pb = orig.clone().addScaledVector(d, -0.1); fe = { ...fe, armL: { ...(fe.armL || {}), sbarra: { a: [pa.x, pa.y, pa.z], b: [pb.x, pb.y, pb.z], r: 0.013 } } }; }
      else if (o.coltello && o.coltello.orig) { posaColtello(V(...o.coltello.orig), V(...o.coltello.dir).normalize(), o.coltello.n ? V(...o.coltello.n) : null); } else colt.visible = false;
      if (fe && o.tu && (o.stringe || 0) > 0.001) {                // la sua sinistra (AR, dal tuo lato) stringe il tuo polso sinistro (AR): una sbarra lungo il tuo avambraccio
        TU.AR.gH.getWorldPosition(_w); TU.AR.gF.getWorldPosition(_w2); const dv = _w2.clone().sub(_w).normalize();
        const pa = _w.clone().addScaledVector(dv, 0.035), pb = _w.clone().addScaledVector(dv, 0.115);
        fe = { ...fe, armR: { ...(fe.armR || {}), sbarra: { a: [pb.x, pb.y, pb.z], b: [pa.x, pa.y, pa.z], r: 0.032 }, k: M.clamp(o.stringe), da: fe.armR } }; }
      q(FE, fe);
      let me = o.medico;
      const tk = o.torcia && me ? M.clamp(o.torcia.k ?? 1) : 0; torcia.visible = !!(o.torcia && me);
      if (me && o.torcia) {                                         // la torcia nella sua destra (AL), davanti al fianco destro, puntata verso o.torcia.verso
        const yw = me.yaw || 0, fw = V(Math.sin(yw), 0, Math.cos(yw)), rt = V(-Math.cos(yw), 0, Math.sin(yw)), pos = me.pos || [0, 0, 0];
        const dv = o.torcia.dove || [0.12, 1.12, 0.3], tp = V(pos[0], pos[1], pos[2]).addScaledVector(rt, dv[0]).addScaledVector(fw, dv[2]); tp.y += dv[1];
        const dir = V(...(o.torcia.verso || [0, 1, 0])).sub(tp).normalize(); torcia.position.copy(tp); torcia.lookAt(tp.clone().add(dir));
        const pa = tp.clone().addScaledVector(dir, -0.03), pb = tp.clone().addScaledVector(dir, -0.12);
        me = { ...me, armL: { ...(me.armL || {}), sbarra: { a: [pa.x, pa.y, pa.z], b: [pb.x, pb.y, pb.z], r: 0.018 } } }; }
      torcia.updateMatrixWorld(true); const _tl = V(0, 0, 0.07).applyMatrix4(torcia.matrixWorld), _td = V(0, 0, 1).transformDirection(torcia.matrixWorld), davanti = cam.position.clone().sub(_tl).normalize().dot(_td);
      const _cl = torcia.worldToLocal(cam.position.clone()), _rz = 0.03 + 1.02 * M.clamp((_cl.z - 0.07) / 4.2), _fuori = _cl.z < 0.07 ? 1 : M.E.inOutCubic(M.clamp((Math.hypot(_cl.x, _cl.y) - _rz - 0.05) / 0.6));
      LT.intensity = 34 * tk * (o.torcia?.forza ?? 1); fascio.visible = tk > 0.02 && _fuori > 0.01; fascioM.uniforms.opacity.value = 0.045 * tk * (o.fascio ?? 1) * _fuori; aloneT.visible = tk > 0.02 && davanti > 0.4; aloneT.material.opacity = M.clamp((davanti - 0.4) / 0.4); lente.material.color.set(tk > 0.02 ? '#FFF6E0' : '#3A3A3A');
      q(ME, me);
      // le gocce, la goccia che cade, lo schizzo
      gocce.visible = (o.sangue || 0) > 0.01; sgM.opacity = 0.9 * M.clamp(o.sangue || 0);
      goccia.visible = !!o.goccia; if (o.goccia) goccia.position.set(o.goccia.x ?? 0.22, o.goccia.y, o.goccia.z ?? 0.05);
      schizzo.visible = (o.schizzo || 0) > 0.01; schizzo.material.opacity = 0.95 * M.clamp(o.schizzo || 0); schizzo.scale.set(0.03 * (0.4 + 0.6 * M.clamp(o.schizzo || 0)), 0.022 * (0.4 + 0.6 * M.clamp(o.schizzo || 0)), 1);
      // la polvere: si accende nel fascio della torcia e vicino alla luce della cabina
      torcia.updateMatrixWorld(true); const tw = V(0, 0, 0.07).applyMatrix4(torcia.matrixWorld), tdir = V(0, 0, 1).transformDirection(torcia.matrixWorld), lbw = V(0, 0, 0); LB.getWorldPosition(lbw);
      const cl = new THREE.Color(le > lb ? '#FF5040' : '#FFD9A0'), kl = Math.max(lb, le);
      for (let i = 0; i < NP; i++) { const [x0, y0, z0, f0, br] = p0[i], x = x0 + 0.05 * Math.sin(t * 0.31 + f0), y = y0 + 0.04 * Math.sin(t * 0.23 + f0 * 1.7) - ((t * 0.012 + f0) % 0.3), z = z0 + 0.05 * Math.cos(t * 0.27 + f0);
        pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; let a = 0;
        if (tk > 0.02) { const vx = x - tw.x, vy = y - tw.y, vz = z - tw.z, along = vx * tdir.x + vy * tdir.y + vz * tdir.z; if (along > 0.05 && along < 6) { const perp = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - along * along)), rag = 0.03 + along * 0.34; if (perp < rag) a = tk * (1 - perp / rag) * (1 - along / 6); } }
        const dl = Math.hypot(x - lbw.x, y - lbw.y, z - lbw.z); const b = kl * Math.max(0, 1 - dl / 1.6) * 0.5;
        pc[i * 3] = br * (a * 1.0 + b * cl.r); pc[i * 3 + 1] = br * (a * 0.92 + b * cl.g); pc[i * 3 + 2] = br * (a * 0.78 + b * cl.b); }
      pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
      if (o.debugPos) { const w = (X) => { const v = V(0, 0, 0); X.getWorldPosition(v); return [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; };
        console.error('POS', JSON.stringify({ t: +t.toFixed(2), telefono: tel.g.visible ? w(tel.schermo) : null, testaTu: o.tu ? w(TU.head) : null, testaFe: o.ferito ? w(FE.head) : null, testaMe: o.medico ? w(ME.head) : null, manoFeL: o.ferito ? w(FE.AL.gH) : null, manoFeR: o.ferito ? w(FE.AR.gH) : null, polsoTu: o.tu ? w(TU.AR.gH) : null, torcia: torcia.visible ? w(torcia) : null, coltello: colt.visible ? w(colt) : null })); }
    } };
}
