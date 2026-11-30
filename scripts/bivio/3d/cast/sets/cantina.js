// «Il testimone», episodio 4 («Ospite») — la cantina di casa Riva, all'alba. Cemento, umidità in basso sui muri, il soffitto basso.
// Contro il muro di destra il tubo dell'acqua a 38 cm da terra: ci sei ammanettato tu (le manette sono le sue), e più in là, verso la caldaia,
// Elena nel cappotto rosso, ferita, ammanettata allo stesso tubo. In fondo il banco da lavoro con la sua cassetta degli attrezzi; sopra, la
// finestrella a raso del giardino con le sbarre (la luce fredda dell'alba, le scarpe di lui che passano, la macchina che parte). A sinistra la scala
// di legno che sale alla porta di casa: da sotto la porta la luce del corridoio. Sotto la scala le cose della bambina: la bici rosa con le rotelle,
// lo scatolone del Natale, l'orsetto, il caschetto. In mezzo al pavimento il tombino di scarico, sotto la lampadina nuda.
// cantinaSet() → { scene, camera, T (tu), E (Elena), R (Riva), MO (la moglie), update(t, u, o) }
// o: { cam, look, fov, roll, tu, elena, riva, moglie (pose; senza = fuori scena), luce (la lampadina, 1), dondola (quanto dondola la lampadina),
//      porta 0..1 (aperta), corridoio 0..1 (la luce dietro la porta), alba 0..1 (la luce dalla finestrella), ambiente, fronte, polvere 0..1,
//      cassetta 0..1 (aperta), vassoio: 'mano' | { pos, yaw } | null, taccuino: 'mano' | { pos, yaw } | null, telefono 0..1 (il tuo telefono in mano a lui),
//      schermo (la tela del telefono), auto: x della macchina fuori (null = non c'è), anelloE / anelloT: z dell'anello sul tubo (scorre) }
import * as G from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { THREE, V, rnd, tex, mat, piatto as basic, sfera, add, tra, luci, ombre, alone, PI } from './stile.js';
import { testimone, elena, ispettore, moglie, telefono } from './adulti.js';
import { auto } from './auto_mesh.js';
import { sbarra } from './prese.js';

export const CANT = { RX0: -1.9, RX1: 1.9, RZ0: -2.2, RZ1: 2.6, RH: 2.35, TUBO: { x: 1.76, y: 0.38, z0: -2.0, z1: 1.2, r: 0.021 }, FUORI: 1.9,
  SCALA: { x0: -1.9, x1: -1.04, zBasso: 1.65, alzata: 0.2, pedata: 0.24, n: 12, pianerottolo: 2.6 }, PORTA: { x0: -1.84, x1: -1.06, y0: 2.6, y1: 4.6, z: -2.2 },
  BANCO: { x0: -0.86, x1: 0.34, y: 0.9, z0: -2.2, z1: -1.62 }, FIN: { x0: 0.42, x1: 1.04, y0: 1.86, y1: 2.2 }, LAMP: [0.25, 2.03, 0.15], CASSETTA: [-0.22, 0.9, -1.9] };
const add2 = (p, geo, m, x, y, z, ry = 0, rx = 0, rz = 0) => { const o = add(p, geo, m, V(x, y, z)); o.rotation.set(rx, ry, rz); return o; };

export function cantinaSet() {
  const r = rnd(4404), scene = new THREE.Scene(); scene.background = new THREE.Color('#050506');
  const cam = G.camera(40, 0.02, 60); scene.add(cam);
  const amb = new THREE.Group(); scene.add(amb);
  const { RX0, RX1, RZ0, RZ1, RH, TUBO, SCALA: SC, PORTA: PO, BANCO: BA, FIN } = CANT;
  // ---------------------------------------------------------------- pavimento di cemento (macchie, crepe, il tombino), muri intonacati con l'umido in basso, soffitto
  const cemento = (w, h, seme, base = '#5E5A53') => tex(Math.round(w * 220), Math.round(h * 220), (c, ww, hh) => { const q = rnd(seme); c.fillStyle = base; c.fillRect(0, 0, ww, hh);
    for (let i = 0; i < ww * hh / 90; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '30,28,26' : '150,146,138'},${q(0.03, 0.1)})`; c.fillRect(q() * ww, q() * hh, q(1, 3), q(1, 3)); }
    for (let i = 0; i < 14; i++) { const x = q() * ww, y = q() * hh, rr = q(40, 160), g = c.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(28,24,20,0.22)'); g.addColorStop(1, 'rgba(28,24,20,0)'); c.fillStyle = g; c.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
    c.strokeStyle = 'rgba(25,22,20,0.45)'; c.lineWidth = 1.5; for (let i = 0; i < 5; i++) { let x = q() * ww, y = q() * hh; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += q(-30, 30); y += q(10, 40); c.lineTo(x, y); } c.stroke(); } });
  const pav = add2(amb, new THREE.PlaneGeometry(RX1 - RX0, RZ1 - RZ0), mat(0xffffff, { map: cemento(RX1 - RX0, RZ1 - RZ0, 3) }), 0, 0, (RZ0 + RZ1) / 2, 0, -PI / 2);
  // il tombino di scarico in mezzo, sotto la lampadina: la griglia di ghisa in un cerchio più scuro (bagnato)
  const tomb = add2(amb, new THREE.CircleGeometry(0.13, 32), mat(0xffffff, { map: tex(128, 128, (c, w, h) => { c.fillStyle = '#2A2826'; c.fillRect(0, 0, w, h); c.fillStyle = '#121110'; for (let x = 18; x < w - 12; x += 13) c.fillRect(x, 18, 6, h - 36);
    c.strokeStyle = '#3A3734'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 6, 0, 7); c.stroke(); }) }), CANT.LAMP[0] - 0.1, 0.003, CANT.LAMP[2] + 0.05, 0, -PI / 2);
  const bagn = add2(amb, new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ map: alone(), color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }), CANT.LAMP[0] - 0.1, 0.002, CANT.LAMP[2] + 0.05, 0, -PI / 2);
  const muro = (w, h, seme) => mat(0xffffff, { map: tex(Math.round(w * 200), Math.round(h * 200), (c, ww, hh) => { const q = rnd(seme); c.fillStyle = '#8A8478'; c.fillRect(0, 0, ww, hh);
    for (let i = 0; i < ww * hh / 120; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '60,56,50' : '170,164,152'},${q(0.03, 0.09)})`; c.fillRect(q() * ww, q() * hh, q(1, 4), q(1, 4)); }
    const g = c.createLinearGradient(0, hh, 0, hh - 0.62 * 200); g.addColorStop(0, 'rgba(48,44,38,0.75)'); g.addColorStop(0.55, 'rgba(70,66,56,0.4)'); g.addColorStop(1, 'rgba(70,66,56,0)'); c.fillStyle = g; c.fillRect(0, 0, ww, hh);        // l'umido che sale da terra
    for (let i = 0; i < 9; i++) { const x = q() * ww, y = hh - q(20, 140), rr = q(30, 110), gg = c.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, 'rgba(60,62,46,0.3)'); gg.addColorStop(1, 'rgba(60,62,46,0)'); c.fillStyle = gg; c.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
    c.strokeStyle = 'rgba(40,36,32,0.4)'; c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { let x = q() * ww, y = q(0, hh * 0.4); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += q(-20, 20); y += q(15, 45); c.lineTo(x, y); } c.stroke(); } }) });
  { const sh = new THREE.Shape(); sh.moveTo(RX0, 0); sh.lineTo(RX1, 0); sh.lineTo(RX1, RH); sh.lineTo(RX0, RH); sh.closePath();                    // il muro di fondo, col buco della finestrella
    const h = new THREE.Path(); h.moveTo(FIN.x0, FIN.y0); h.lineTo(FIN.x1, FIN.y0); h.lineTo(FIN.x1, FIN.y1); h.lineTo(FIN.x0, FIN.y1); h.closePath(); sh.holes.push(h);
    const gg = new THREE.ShapeGeometry(sh), pa = gg.attributes.position, uu = gg.attributes.uv; for (let i = 0; i < pa.count; i++) uu.setXY(i, (pa.getX(i) - RX0) / (RX1 - RX0), pa.getY(i) / RH);
    add(amb, gg, muro(RX1 - RX0, RH, 11), V(0, 0, RZ0)); }
  add2(amb, new THREE.PlaneGeometry(RZ1 - RZ0, RH), muro(RZ1 - RZ0, RH, 12), RX1, RH / 2, (RZ0 + RZ1) / 2, -PI / 2);                    // a destra (il tubo)
  add2(amb, new THREE.PlaneGeometry(RZ1 - RZ0, 4.8), muro(RZ1 - RZ0, 4.8, 13), RX0, 2.4, (RZ0 + RZ1) / 2, PI / 2);                      // a sinistra (la scala), fino in cima al vano
  add2(amb, new THREE.PlaneGeometry(RX1 - RX0, RH), muro(RX1 - RX0, RH, 14), 0, RH / 2, RZ1, PI);                                       // davanti
  // il soffitto: solaio intonacato con due travi; il buco del vano scala sopra la scala (x da -1,9 a -1,0, z da -2,2 a 1,41)
  const sof = mat(0xffffff, { map: cemento(3, 3, 21, '#77726A') });
  add2(amb, new THREE.PlaneGeometry(RX1 - (SC.x1 + 0.04), RZ1 - RZ0), sof, (RX1 + SC.x1 + 0.04) / 2, RH, (RZ0 + RZ1) / 2, 0, PI / 2);
  add2(amb, new THREE.PlaneGeometry(SC.x1 + 0.04 - RX0, RZ1 - 1.41), sof, (RX0 + SC.x1 + 0.04) / 2, RH, (1.41 + RZ1) / 2, 0, PI / 2);
  for (const x of [-0.3, 0.95]) add(amb, new THREE.BoxGeometry(0.18, 0.16, RZ1 - RZ0), mat('#6A655C'), V(x, RH - 0.08, (RZ0 + RZ1) / 2));
  // il vano della scala sopra il soffitto: i muri fino a 4,8 m, il pianerottolo davanti alla porta, la porta di casa con la luce del corridoio sotto
  const vano = muro(3.6, 2.5, 15);
  add2(amb, new THREE.PlaneGeometry(1.41 - RZ0, 2.5), vano, SC.x1 + 0.04, RH + 1.25, (RZ0 + 1.41) / 2, -PI / 2).material.side = THREE.DoubleSide;
  add2(amb, new THREE.PlaneGeometry(SC.x1 + 0.04 - RX0, 2.5), vano, (RX0 + SC.x1 + 0.04) / 2, RH + 1.25, 1.41, PI);
  add2(amb, new THREE.PlaneGeometry(SC.x1 + 0.04 - RX0, 1.41 - RZ0), mat('#5E5A52'), (RX0 + SC.x1 + 0.04) / 2, 4.85, (RZ0 + 1.41) / 2, 0, PI / 2);
  // il muro di fondo del vano con il buco della porta
  const fondoV = new THREE.Shape(); fondoV.moveTo(RX0, RH); fondoV.lineTo(SC.x1 + 0.04, RH); fondoV.lineTo(SC.x1 + 0.04, 4.85); fondoV.lineTo(RX0, 4.85); fondoV.closePath();
  const buco = new THREE.Path(); buco.moveTo(PO.x0, PO.y0); buco.lineTo(PO.x1, PO.y0); buco.lineTo(PO.x1, PO.y1); buco.lineTo(PO.x0, PO.y1); buco.closePath(); fondoV.holes.push(buco);
  add(amb, new THREE.ShapeGeometry(fondoV), mat('#8A8478'), V(0, 0, RZ0 + 0.001));
  const legno = (base, seme) => tex(256, 512, (c, w, h) => { const q = rnd(seme); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${q() < 0.5 ? '40,26,14' : '150,110,70'},${q(0.08, 0.22)})`; c.lineWidth = q(1, 3); const x = q() * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + q(-14, 14), h * 0.3, x + q(-14, 14), h * 0.7, x + q(-6, 6), h); c.stroke(); } });
  const tavola = mat(0xffffff, { map: legno('#7A5434', 7) }), tavolaScura = mat(0xffffff, { map: legno('#5A3C24', 8) });
  add(amb, new THREE.BoxGeometry(SC.x1 - RX0, 0.06, -1.23 - RZ0), tavola, V((RX0 + SC.x1) / 2, SC.pianerottolo - 0.03, (RZ0 - 1.23) / 2));      // il pianerottolo
  // la scala: dodici gradini di tavola senza alzate (si vede attraverso), due cosciali inclinati, il corrimano di tubo sul lato aperto
  for (let i = 0; i < SC.n; i++) { const y = SC.alzata * (i + 1), z = SC.zBasso - SC.pedata * (i + 0.5);
    add(amb, new THREE.BoxGeometry(SC.x1 - RX0 - 0.06, 0.045, SC.pedata + 0.03), tavola, V((RX0 + SC.x1) / 2 + 0.01, y - 0.0225, z)); }
  const lungS = Math.hypot(SC.pedata * SC.n + 0.3, SC.alzata * (SC.n + 1)), angS = Math.atan2(SC.alzata * (SC.n + 1), SC.pedata * SC.n + 0.3);
  for (const x of [RX0 + 0.03, SC.x1 - 0.02]) { const co = add(amb, new THREE.BoxGeometry(0.05, 0.26, lungS), tavolaScura, V(x, SC.alzata * (SC.n + 1) / 2 - 0.05, SC.zBasso + 0.15 - (SC.pedata * SC.n + 0.3) / 2)); co.rotation.x = angS; }
  const ferro = new THREE.MeshPhongMaterial({ color: '#3A3D42', specular: '#9AA0A8', shininess: 50 });
  tra(amb, V(SC.x1 - 0.02, 0.2 + 0.92, SC.zBasso), V(SC.x1 - 0.02, SC.pianerottolo + 0.92, -1.23), 0.018, 0.018, ferro);
  for (let i = 0; i <= SC.n; i += 4) { const z = SC.zBasso - SC.pedata * i; tra(amb, V(SC.x1 - 0.02, SC.alzata * (i + 1) - 0.02, z), V(SC.x1 - 0.02, SC.alzata * (i + 1) + 0.92 - 0.02, z), 0.012, 0.012, ferro); }
  // la porta: anta di legno con la maniglia, girevole sul lato sinistro (si apre verso la scala); dietro, il corridoio di casa (luce calda)
  const porta = new THREE.Group(); porta.position.set(PO.x0, PO.y0, PO.z + 0.03); amb.add(porta);
  const anta = add(porta, new THREE.BoxGeometry(PO.x1 - PO.x0 - 0.01, PO.y1 - PO.y0 - 0.01, 0.04), mat(0xffffff, { map: tex(128, 320, (c, w, h) => { c.fillStyle = '#6E4A2C'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4A301A'; c.lineWidth = 5; c.strokeRect(14, 18, w - 28, h * 0.42); c.strokeRect(14, h * 0.52, w - 28, h * 0.42); }) }), V((PO.x1 - PO.x0) / 2, (PO.y1 - PO.y0) / 2, 0));
  add(porta, new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshPhongMaterial({ color: '#C9A85A', specular: '#FFF0C0', shininess: 80 }), V(PO.x1 - PO.x0 - 0.1, 1.0, 0.04));
  const corr = add(amb, new THREE.PlaneGeometry(1.6, 2.4), basic('#FFD8A4'), V((PO.x0 + PO.x1) / 2, (PO.y0 + PO.y1) / 2 + 0.1, PO.z - 0.6));
  const sotto = add(amb, new THREE.PlaneGeometry(PO.x1 - PO.x0 - 0.04, 0.014), new THREE.MeshBasicMaterial({ color: '#FFCF8A', transparent: true, opacity: 1 }), V((PO.x0 + PO.x1) / 2, PO.y0 + 0.008, PO.z + 0.055));
  const pozzaPorta = add2(amb, new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ map: alone(), color: '#FFC27A', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }), (PO.x0 + PO.x1) / 2, PO.y0 + 0.005, PO.z + 0.28, 0, -PI / 2);
  const LC = new THREE.PointLight('#FFC48A', 0, 6.5, 1.2); LC.position.set((PO.x0 + PO.x1) / 2, PO.y0 + 1.4, PO.z + 0.25); scene.add(LC);      // (o.luceDietro: dietro la porta, nel corridoio, per chi entra: in controluce; davanti gli bruciava la faccia)
  LC.castShadow = true; LC.shadow.mapSize.set(1024, 1024); LC.shadow.camera.near = 0.1; LC.shadow.camera.far = 8; LC.shadow.bias = -0.003;
  // ---------------------------------------------------------------- il tubo dell'acqua lungo il muro di destra, le staffe, la curva che sale alla caldaia
  const tubM = new THREE.MeshPhongMaterial({ color: '#8E8A80', specular: '#CFC8B8', shininess: 35 });
  tra(amb, V(TUBO.x, TUBO.y, TUBO.z0 - 0.06), V(TUBO.x, TUBO.y, TUBO.z1), TUBO.r, TUBO.r, tubM);
  add(amb, new THREE.SphereGeometry(TUBO.r * 1.05, 14, 10), tubM, V(TUBO.x, TUBO.y, TUBO.z0 - 0.06));
  tra(amb, V(TUBO.x, TUBO.y, TUBO.z0 - 0.06), V(TUBO.x, 1.2, TUBO.z0 - 0.06), TUBO.r, TUBO.r, tubM);
  add(amb, new THREE.SphereGeometry(TUBO.r * 1.6, 14, 10), mat('#6A665E'), V(TUBO.x, TUBO.y, TUBO.z1));                             // il tappo in fondo
  for (const z of [-1.75, -0.75, 0.65]) { add(amb, new THREE.BoxGeometry(0.12, 0.03, 0.035), mat('#4A4844'), V(RX1 - 0.06, TUBO.y - 0.03, z)); add(amb, new THREE.TorusGeometry(TUBO.r + 0.004, 0.005, 6, 18).rotateY(PI / 2), mat('#4A4844'), V(TUBO.x, TUBO.y, z)); }
  // ---------------------------------------------------------------- la caldaia sul muro di fondo a destra: bianca, la fiammella azzurra dietro il vetrino, il manometro
  const cald = new THREE.Group(); cald.position.set(1.5, 1.55, RZ0 + 0.2); amb.add(cald);
  add(cald, new THREE.BoxGeometry(0.5, 0.78, 0.36), new THREE.MeshPhongMaterial({ color: '#D9D6CC', specular: '#FFFFFF', shininess: 30 }));
  add(cald, new THREE.PlaneGeometry(0.4, 0.18), mat('#3A3C40'), V(0, -0.26, 0.181));
  add(cald, new THREE.CircleGeometry(0.03, 20), basic('#0A1630'), V(-0.08, -0.26, 0.183));
  const pilota = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#4F8CFF', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pilota.position.set(-0.08, -0.26, 0.19); pilota.scale.set(0.05, 0.05, 1); cald.add(pilota);
  add(cald, new THREE.CircleGeometry(0.035, 24), mat(0xffffff, { map: tex(64, 64, (c, w, h) => { c.fillStyle = '#F2F0E8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1A1A1A'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, 7); c.stroke(); c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + 14, h / 2 - 16); c.stroke(); }) }), V(0.1, -0.26, 0.183));
  for (const x of [-0.15, -0.05, 0.05, 0.15]) tra(amb, V(1.5 + x, 1.16, RZ0 + 0.2), V(1.5 + x, 0.9 - Math.abs(x), RZ0 + 0.2), 0.012, 0.012, tubM);
  tra(amb, V(1.65, 0.75, RZ0 + 0.2), V(TUBO.x, 0.75, RZ0 + 0.2), 0.012, 0.012, tubM);
  const LP = new THREE.PointLight('#5A8CFF', 0.25, 1.2, 1.5); LP.position.set(1.42, 1.29, RZ0 + 0.45); scene.add(LP);
  // ---------------------------------------------------------------- il banco da lavoro: piano di legno segnato, il pannello forato con gli attrezzi appesi, la morsa
  const banco = new THREE.Group(); amb.add(banco);
  add(banco, new THREE.BoxGeometry(BA.x1 - BA.x0, 0.05, BA.z1 - BA.z0), mat(0xffffff, { map: tex(512, 256, (c, w, h) => { const q = rnd(31); c.fillStyle = '#8A6440'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(50,32,18,${q(0.1, 0.3)})`; c.lineWidth = q(1, 3); c.beginPath(); c.moveTo(0, q() * h); c.lineTo(w, q() * h); c.stroke(); }
    for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(30,20,12,${q(0.2, 0.45)})`; c.beginPath(); c.ellipse(q() * w, q() * h, q(6, 22), q(4, 12), q(0, 3), 0, 7); c.fill(); } }) }), V((BA.x0 + BA.x1) / 2, BA.y - 0.025, (BA.z0 + BA.z1) / 2));
  for (const x of [BA.x0 + 0.05, BA.x1 - 0.05]) for (const z of [BA.z0 + 0.05, BA.z1 - 0.05]) add(banco, new THREE.BoxGeometry(0.06, BA.y - 0.05, 0.06), mat('#5E4026'), V(x, (BA.y - 0.05) / 2, z));
  add(banco, new THREE.BoxGeometry(BA.x1 - BA.x0 - 0.1, 0.03, BA.z1 - BA.z0 - 0.1), mat('#5E4026'), V((BA.x0 + BA.x1) / 2, 0.2, (BA.z0 + BA.z1) / 2));
  const pann = add(banco, new THREE.PlaneGeometry(BA.x1 - BA.x0, 0.72), mat(0xffffff, { map: tex(480, 288, (c, w, h) => { c.fillStyle = '#B49B76'; c.fillRect(0, 0, w, h); c.fillStyle = '#5A4A36'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(40,32,24,0.55)'; const sag = [[60, 40, 26, 150], [130, 30, 14, 170], [190, 50, 40, 110], [290, 36, 20, 160], [360, 46, 60, 60], [400, 150, 50, 90]]; for (const [x, y, ww, hh] of sag) c.fillRect(x, y, ww, hh); }) }), V((BA.x0 + BA.x1) / 2, BA.y + 0.62, RZ0 + 0.012));
  // gli attrezzi appesi davanti alle sagome: il martello, il seghetto, le chiavi inglesi
  const accM = new THREE.MeshPhongMaterial({ color: '#9AA0A8', specular: '#FFFFFF', shininess: 70 }), maniR = mat('#A8342C'), maniN = mat('#1E1E22');
  tra(banco, V(BA.x0 + 0.16, BA.y + 0.62, RZ0 + 0.04), V(BA.x0 + 0.16, BA.y + 0.33, RZ0 + 0.04), 0.013, 0.013, mat('#7A5434')); add(banco, new THREE.BoxGeometry(0.11, 0.035, 0.03), accM, V(BA.x0 + 0.16, BA.y + 0.64, RZ0 + 0.04));
  for (const [x, l] of [[BA.x0 + 0.36, 0.26], [BA.x0 + 0.42, 0.22], [BA.x0 + 0.48, 0.18]]) tra(banco, V(x, BA.y + 0.66, RZ0 + 0.035), V(x, BA.y + 0.66 - l, RZ0 + 0.035), 0.008, 0.006, accM);
  add(banco, new THREE.BoxGeometry(0.1, 0.06, 0.14), mat('#3E4A5A'), V(BA.x1 - 0.12, BA.y + 0.03, BA.z1 - 0.12));                                   // la morsa
  // ---------------------------------------------------------------- la cassetta degli attrezzi sul banco: rossa, di metallo, a sbalzo (i due cassettini si aprono a ventaglio)
  const cass = new THREE.Group(); cass.position.set(...CANT.CASSETTA); cass.rotation.y = 0.18; banco.add(cass);
  const rosso = new THREE.MeshPhongMaterial({ color: '#B3261E', specular: '#FFB0A0', shininess: 45 }), rossoS = new THREE.MeshPhongMaterial({ color: '#8E1D17', specular: '#FFB0A0', shininess: 45 });
  add(cass, new THREE.BoxGeometry(0.46, 0.16, 0.22), rosso, V(0, 0.08, 0));
  const vassoi = [];
  for (const s of [-1, 1]) { const v = new THREE.Group(); cass.add(v); add(v, new THREE.BoxGeometry(0.44, 0.05, 0.105), rossoS, V(0, 0, 0)); vassoi.push({ v, s }); }
  // dentro la cassetta (si vede quando si apre): le pinze, il martellino, i cacciaviti, il taglierino
  const dentro = new THREE.Group(); cass.add(dentro);
  const pinza = (x, z, a) => { const g = new THREE.Group(); g.position.set(x, 0.165, z); g.rotation.y = a; dentro.add(g); for (const s of [-1, 1]) { tra(g, V(0, 0, 0), V(0.11, 0, s * 0.018), 0.006, 0.005, maniR); tra(g, V(0, 0, 0), V(-0.055, 0, -s * 0.006), 0.005, 0.003, accM); } add(g, sfera(0.008, 10), accM); };
  pinza(-0.07, 0.02, 0.1); pinza(0.08, -0.03, 3.0);
  const nelCassetto = (v, cosa) => { if (cosa === 0) { const g = new THREE.Group(); g.position.set(-0.06, 0.03, 0); g.rotation.y = 0.15; v.add(g); for (const q of [-1, 1]) { tra(g, V(0, 0, 0), V(0.12, 0, q * 0.02), 0.0065, 0.0055, maniR); tra(g, V(0, 0, 0), V(-0.06, 0, -q * 0.007), 0.0055, 0.0035, accM); } add(g, sfera(0.009, 10), accM);
      tra(v, V(0.06, 0.032, -0.025), V(0.19, 0.032, -0.025), 0.007, 0.007, mat('#7A5434')); add(v, new THREE.BoxGeometry(0.03, 0.022, 0.08), accM, V(0.2, 0.034, -0.025)); }
    else { tra(v, V(-0.17, 0.03, 0.01), V(0.02, 0.03, 0.01), 0.008, 0.008, accM); add(v, new THREE.TorusGeometry(0.018, 0.006, 6, 14, 4.6).rotateX(PI / 2), accM, V(0.04, 0.03, 0.01)); for (const x of [0.1, 0.15]) tra(v, V(x, 0.03, -0.03), V(x, 0.03, 0.035), 0.006, 0.006, maniN); } };
  vassoi.forEach(({ v, s }) => nelCassetto(v, s > 0 ? 0 : 1));
  for (const [x, z, c] of [[-0.15, -0.06, maniN], [0.0, 0.07, maniR], [0.14, 0.05, maniN]]) { tra(dentro, V(x - 0.06, 0.168, z), V(x + 0.02, 0.168, z), 0.009, 0.009, c); tra(dentro, V(x + 0.02, 0.168, z), V(x + 0.1, 0.168, z), 0.0025, 0.0025, accM); }
  add(dentro, new THREE.BoxGeometry(0.1, 0.012, 0.022), mat('#E0B020'), V(0.06, 0.168, -0.075));
  // ---------------------------------------------------------------- la finestrella a raso: telaio, vetro sporco, tre sbarre; fuori il giardino all'alba
  const fx = (FIN.x0 + FIN.x1) / 2, fy = (FIN.y0 + FIN.y1) / 2, fw = FIN.x1 - FIN.x0, fh = FIN.y1 - FIN.y0;
  for (const [w, h, x, y] of [[fw + 0.08, 0.04, fx, FIN.y0 - 0.02], [fw + 0.08, 0.04, fx, FIN.y1 + 0.02], [0.04, fh + 0.08, FIN.x0 - 0.02, fy], [0.04, fh + 0.08, FIN.x1 + 0.02, fy]]) add(amb, new THREE.BoxGeometry(w, h, 0.22), mat('#6E6A62'), V(x, y, RZ0 - 0.08));
  add(amb, new THREE.BoxGeometry(fw + 0.08, 0.03, 0.24), mat('#5A564E'), V(fx, FIN.y0 - 0.035, RZ0 + 0.04));                                    // il davanzale
  for (let i = 1; i <= 3; i++) tra(amb, V(FIN.x0 + (fw * i) / 4, FIN.y0, RZ0 - 0.02), V(FIN.x0 + (fw * i) / 4, FIN.y1, RZ0 - 0.02), 0.009, 0.009, ferro);
  const vetro = add(amb, new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: tex(128, 64, (c, w, h) => { const q = rnd(41); c.fillStyle = 'rgba(160,170,180,0.25)'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(90,84,70,${q(0.05, 0.25)})`; c.beginPath(); c.arc(q() * w, h - q() * h * 0.5, q(3, 14), 0, 7); c.fill(); } c.strokeStyle = 'rgba(60,60,60,0.5)'; c.strokeRect(1, 1, w - 2, h - 2); }), transparent: true, depthWrite: false }), V(fx, fy, RZ0 - 0.12));
  vetro.rotation.y = PI;
  // fuori: il cielo dell'alba, l'erba e la ghiaia a 1,95 m (il piano del giardino), la siepe, il muretto, la casa di fronte lontana
  const fuori = new THREE.Group(); amb.add(fuori); const FY = CANT.FUORI;
  add(fuori, new THREE.BoxGeometry(fw + 0.3, 0.6, 0.6), basic('#2E2A24'), V(fx, FY - 0.31, RZ0 - 0.4));                                       // la terra sotto il davanzale, fuori
  const cielo = add(fuori, new THREE.PlaneGeometry(30, 12), new THREE.MeshBasicMaterial({ map: tex(16, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3A4A6E'); g.addColorStop(0.55, '#8C9CB8'); g.addColorStop(0.8, '#D9B9A2'); g.addColorStop(1, '#E8C8A8'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) }), V(0, FY + 4, -16));
  cielo.rotation.y = 0;
  const erba = add2(fuori, new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ map: tex(512, 256, (c, w, h) => { const q = rnd(51); c.fillStyle = '#3E4A36'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '90,110,70' : '30,36,26'},${q(0.2, 0.6)})`; c.fillRect(q() * w, q() * h, 1, q(2, 6)); } }) }), 0, FY, -2.2 - 7, 0, -PI / 2);
  const ghiaia = add2(fuori, new THREE.PlaneGeometry(30, 1.6), new THREE.MeshBasicMaterial({ map: tex(512, 64, (c, w, h) => { const q = rnd(52); c.fillStyle = '#8E887C'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '60,56,50' : '200,194,180'},${q(0.2, 0.6)})`; c.beginPath(); c.arc(q() * w, q() * h, q(0.8, 2.2), 0, 7); c.fill(); } }) }), 0, FY + 0.012, -3.4, 0, -PI / 2);
  // (29/11 sera, l'utente: «migliora il terreno … con la scarpa che si bugga il terreno». Erba, ghiaia e la terra sotto il davanzale stavano quasi alla
  //  stessa altezza e a quell'angolo radente sfarfallavano a strisce; la scarpa affondava nella ghiaia. Ora la ghiaia sta 1,2 cm sopra l'erba, la terra
  //  1 cm sotto, e davanti alla finestrella ci sono i sassolini veri e i ciuffi d'erba)
  { const q = rnd(611), NS = 260, sas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), NS), m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < NS; i++) { const r = q(0.008, 0.02), x = q(-1.2, 2.8), z = q(-4.15, -2.63); m4.compose(V(x, FY + 0.012 + r * 0.35, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(q(0, 3), q(0, 3), q(0, 3))), V(r * q(1, 1.5), r * 0.55, r));
      sas.setMatrixAt(i, m4); sas.setColorAt(i, col.set(['#9A948A', '#B8B2A6', '#7E786E', '#C9C3B6'][i % 4])); }
    fuori.add(sas);
    const ciuffo = (() => { const pos = []; for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2 + q(-0.3, 0.3), l = q(0.06, 0.13), cx = Math.cos(a) * 0.012, cz = Math.sin(a) * 0.012, tx = cx + Math.cos(a) * l * 0.35, tz = cz + Math.sin(a) * l * 0.35;
        pos.push(cx - 0.004, 0, cz, cx + 0.004, 0, cz, tx, l, tz); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; })();
    const NC = 140, erbe = new THREE.InstancedMesh(ciuffo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), NC);
    for (let i = 0; i < NC; i++) { const vicino = i < 50, x = vicino ? (i % 2 ? q(0.12, 0.42) : q(0.9, 1.3)) : q(-1.2, 2.8), z = vicino ? q(-2.6, -2.36) : q(-4.6, -4.2), s2 = vicino ? q(0.45, 0.8) : q(0.7, 1.3);      // (davanti alla finestrella solo ai lati e bassi: in mezzo coprivano la scarpa)
      m4.compose(V(x, FY, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, q(0, 6.3), 0)), V(s2, s2, s2)); erbe.setMatrixAt(i, m4); erbe.setColorAt(i, col.set(['#3E5A30', '#4E6B3A', '#2E4424', '#5C7844'][i % 4])); }
    fuori.add(erbe); }
  add(fuori, new THREE.BoxGeometry(30, 1.3, 0.8), basic('#24301F'), V(0, FY + 0.65, -9.5));                                                   // la siepe in fondo al giardino
  add(fuori, new THREE.BoxGeometry(5, 4, 3), basic('#4A4C58'), V(-3.5, FY + 2, -14)); for (let i = 0; i < 4; i++) add(fuori, new THREE.PlaneGeometry(0.5, 0.7), basic(i === 2 ? '#F2C98A' : '#2A2C34'), V(-4.6 + i * 0.8, FY + 2.4, -12.49));
  const fuoriMat = []; fuori.traverse((m) => { if (m.material && m.material.color && !fuoriMat.some((f) => f.m === m.material)) fuoriMat.push({ m: m.material, c0: m.material.color.clone(), accesa: m.material.color.getHexString() === 'f2c98a' }); });
  let notteOra = 0;
  // la macchina di lui parcheggiata sul vialetto: si vedono le ruote e la fiancata bassa (o.auto = la sua x)
  const A = auto('#4B5058'); A.group.position.set(1.0, FY, -6.6); A.group.rotation.y = PI / 2; scene.add(A.group);
  const LF = new THREE.PointLight('#B8C6E8', 1.6, 4.2, 1.2); LF.position.set(0.8, FY + 2.2, -5.6); scene.add(LF);
  // ---------------------------------------------------------------- sotto la scala: le cose della bambina (la bici rosa con le rotelle, lo scatolone NATALE, l'orsetto, il caschetto)
  const bimba = new THREE.Group(); amb.add(bimba);
  const bici = new THREE.Group(); bici.position.set(-1.42, 0, -0.05); bici.rotation.y = 1.45; bimba.add(bici);
  const rosa = new THREE.MeshPhongMaterial({ color: '#E87AA8', specular: '#FFE0F0', shininess: 60 }), gomma = mat('#1C1C20'), bianco = mat('#F2F0EA');
  const ruota = (z, rr, y) => { add(bici, new THREE.TorusGeometry(rr, 0.016, 8, 28).rotateY(PI / 2), gomma, V(0, y, z)); add(bici, new THREE.TorusGeometry(rr - 0.02, 0.006, 6, 24).rotateY(PI / 2), bianco, V(0, y, z));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; tra(bici, V(0, y, z), V(0, y + Math.sin(a) * (rr - 0.02), z + Math.cos(a) * (rr - 0.02)), 0.0018, 0.0018, bianco); } };
  ruota(-0.3, 0.2, 0.2); ruota(0.3, 0.2, 0.2);
  for (const s of [-1, 1]) { add(bici, new THREE.TorusGeometry(0.07, 0.012, 6, 18).rotateY(PI / 2), bianco, V(s * 0.17, 0.07, -0.36)); tra(bici, V(s * 0.17, 0.07, -0.36), V(s * 0.02, 0.22, -0.3), 0.008, 0.008, rosa); }      // le rotelle
  tra(bici, V(0, 0.2, -0.3), V(0, 0.42, -0.06), 0.016, 0.016, rosa); tra(bici, V(0, 0.42, -0.06), V(0, 0.44, 0.22), 0.016, 0.016, rosa); tra(bici, V(0, 0.2, -0.3), V(0, 0.2, 0.0), 0.014, 0.014, rosa);
  tra(bici, V(0, 0.2, 0.0), V(0, 0.42, -0.06), 0.016, 0.016, rosa); tra(bici, V(0, 0.2, 0.3), V(0, 0.48, 0.24), 0.016, 0.016, rosa); tra(bici, V(0, 0.48, 0.24), V(0, 0.56, 0.22), 0.014, 0.014, rosa);
  tra(bici, V(-0.17, 0.57, 0.22), V(0.17, 0.57, 0.22), 0.012, 0.012, rosa);
  for (const s of [-1, 1]) { add(bici, new THREE.CylinderGeometry(0.016, 0.016, 0.07, 10).rotateZ(PI / 2), bianco, V(s * 0.2, 0.57, 0.22));
    for (let k = 0; k < 4; k++) { const n = add(bici, new THREE.PlaneGeometry(0.012, 0.14), new THREE.MeshLambertMaterial({ color: ['#FFD84A', '#7AC8FF', '#FF7AB8', '#9AE07A'][k], side: THREE.DoubleSide }), V(s * (0.235 + 0.004 * k), 0.5, 0.22 + 0.006 * k)); n.rotation.z = s * 0.15; } }       // i nastrini
  add(bici, new THREE.BoxGeometry(0.06, 0.03, 0.15), bianco, V(0, 0.46, -0.08));
  add(bici, new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16).rotateX(PI / 2), bianco, V(0.04, 0.2, 0.0));
  // lo scatolone del Natale (scritto a pennarello), il caschetto rosa, l'orsetto seduto sopra la scatola
  const scat = add(bimba, new THREE.BoxGeometry(0.55, 0.4, 0.4), mat(0xffffff, { map: tex(256, 192, (c, w, h) => { c.fillStyle = '#B08A5E'; c.fillRect(0, 0, w, h); c.fillStyle = '#8E6A42'; c.fillRect(0, h * 0.45, w, 14); c.fillStyle = '#1E1A16'; c.font = '700 44px Display'; c.textAlign = 'center'; c.fillText('NATALE', w / 2, h * 0.36); c.font = '500 26px UI'; c.fillText('palline · luci', w / 2, h * 0.75); }) }), V(-1.45, 0.2, -0.85));
  scat.rotation.y = 1.5;
  const orso = new THREE.Group(); orso.position.set(-1.45, 0.4, -0.85); orso.rotation.y = 1.25; bimba.add(orso); const pel = mat('#9A6A42'), pel2 = mat('#C9A07A');
  add(orso, sfera(0.075, 18), pel, V(0, 0.07, 0), [1, 1.1, 0.85]); add(orso, sfera(0.058, 18), pel, V(0, 0.19, 0.01)); add(orso, sfera(0.026, 12), pel2, V(0, 0.18, 0.058));
  for (const s of [-1, 1]) { add(orso, sfera(0.022, 12), pel, V(s * 0.045, 0.24, 0)); add(orso, sfera(0.028, 12), pel, V(s * 0.07, 0.09, 0.03), [0.8, 1.4, 0.8]); add(orso, sfera(0.03, 12), pel, V(s * 0.045, 0.02, 0.06), [0.9, 0.8, 1.3]);
    add(orso, sfera(0.007, 8), mat('#0E0A08'), V(s * 0.02, 0.205, 0.05)); }
  add(orso, sfera(0.009, 8), mat('#0E0A08'), V(0, 0.19, 0.084));
  const casco = add(bimba, new THREE.SphereGeometry(0.11, 20, 12, 0, PI * 2, 0, PI / 2), rosa, V(-1.62, 0.0, 0.5)); casco.rotation.set(0.2, 0, 0.3);
  // gli scatoloni vecchi e i barattoli di vernice sotto la parte alta della scala
  for (const [x, y, z, w, h, d, c] of [[-1.55, 0.25, -1.25, 0.6, 0.5, 0.5, '#8E7454'], [-1.5, 0.66, -1.2, 0.5, 0.32, 0.42, '#A08260']]) add(bimba, new THREE.BoxGeometry(w, h, d), mat(c), V(x, y, z));
  for (let i = 0; i < 4; i++) add(bimba, new THREE.CylinderGeometry(0.09, 0.09, 0.2, 18), new THREE.MeshPhongMaterial({ color: ['#C9CDD2', '#B8BCC2', '#9AA0A6', '#D0D4D8'][i], specular: '#FFFFFF', shininess: 40 }), V(-1.1 + i * 0.2 - (i > 1 ? 0.4 : 0), 0.1 + (i > 1 ? 0 : 0), RZ1 - 0.2 - (i > 1 ? 0.2 : 0)));
  // il cartone schiacciato su cui sta Elena (vicino alla caldaia)
  const cart = add2(amb, new THREE.PlaneGeometry(0.7, 1.2), mat(0xffffff, { map: tex(128, 220, (c, w, h) => { c.fillStyle = '#9E8462'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,44,28,0.5)'; c.lineWidth = 2; for (let y = 0; y < h; y += 7) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = 'rgba(40,28,18,0.3)'; c.beginPath(); c.ellipse(w * 0.6, h * 0.3, 30, 40, 0, 0, 7); c.fill(); }) }), 1.45, 0.004, -1.35, 0, -PI / 2, 0.05);
  ombre(amb, { fa: true, riceve: true }); ombre(bimba, { fa: true, riceve: true }); fuori.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  // ---------------------------------------------------------------- la lampadina nuda col filo (dondola quando sopra camminano), la sua luce
  const lamp = new THREE.Group(); lamp.position.set(CANT.LAMP[0], RH, CANT.LAMP[2]); scene.add(lamp);
  const filo = tra(lamp, V(0, 0, 0), V(0, -(RH - CANT.LAMP[1]) + 0.05, 0), 0.004, 0.004, mat('#1A1A1A'));
  add(lamp, new THREE.CylinderGeometry(0.016, 0.016, 0.04, 12), mat('#2A2A2A'), V(0, -(RH - CANT.LAMP[1]) + 0.04, 0));
  const bulbM = new THREE.MeshBasicMaterial({ color: '#FFE6B0' }); const bulbo = add(lamp, sfera(0.032, 16), bulbM, V(0, -(RH - CANT.LAMP[1]), 0), [1, 1.25, 1]);
  const alB = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#FFD08A', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); alB.position.set(0, -(RH - CANT.LAMP[1]), 0); alB.scale.set(0.55, 0.55, 1); lamp.add(alB);
  const LB = new THREE.PointLight('#FFC27E', 3.0, 7.5, 1.25); scene.add(LB);
  LB.castShadow = true; LB.shadow.mapSize.set(1024, 1024); LB.shadow.camera.near = 0.05; LB.shadow.camera.far = 8; LB.shadow.bias = -0.002; LB.shadow.radius = 3;
  // ---------------------------------------------------------------- la luce fredda dell'alba dalla finestrella (le ombre delle sbarre sul pavimento), il fascio con la polvere
  const LA = new THREE.SpotLight('#A9BEE8', 0, 7.5, 0.42, 0.55, 1.0); LA.position.set(fx + 0.05, FIN.y1 + 0.55, RZ0 - 1.1); LA.target.position.set(fx + 0.55, 0, -0.35); scene.add(LA, LA.target);
  LA.castShadow = true; LA.shadow.mapSize.set(1024, 1024); LA.shadow.camera.near = 0.3; LA.shadow.camera.far = 8; LA.shadow.bias = -0.002;
  const fascio = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 2.6, 4, 1, true), new THREE.MeshBasicMaterial({ map: tex(16, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(170,190,230,1)'); g.addColorStop(0.35, 'rgba(170,190,230,0.6)'); g.addColorStop(1, 'rgba(170,190,230,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }), transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  { const a = V(fx + 0.5, 0.25, -0.45), b = V(fx, fy, RZ0 + 0.05), d = b.clone().sub(a); fascio.position.copy(a.clone().add(b).multiplyScalar(0.5)); fascio.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); fascio.rotateY(PI / 4); }
  scene.add(fascio);
  // la polvere che cade dal soffitto ai passi di sopra, e il pulviscolo nel fascio
  const NP = 160, pg = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3), pv = [];
  for (let i = 0; i < NP; i++) pv.push([r(-0.6, 1.4), r(-1.6, 0.8), r(0.25, 0.55), r(0, 10)]);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const polv = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#E8DCC8', size: 0.008, map: alone(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(polv);
  // ---------------------------------------------------------------- le luci di base (l'utente vuole vedere l'ambiente: una luce piatta bassa su tutto)
  const L = luci(scene, { amb: 0.2, fronte: 0.12, alto: 0, colore: 0xd8d0c4, ombre: false });
  // ---------------------------------------------------------------- i personaggi
  const T = testimone(), E = elena({ ferita: true }), R = ispettore(), MO = moglie();
  for (const P of [T, E, R, MO]) { scene.add(P.group); ombre(P.group, { fa: true, riceve: false }); }
  // le manette: un anello al polso (segue l'avambraccio), uno sul tubo (scorre lungo il tubo), tre maglie di catena in mezzo
  const acciaio = new THREE.MeshPhongMaterial({ color: '#B9BEC6', specular: '#FFFFFF', shininess: 95 });
  function manette() {
    const g = new THREE.Group(); scene.add(g);
    const anello = (rr) => { const m = new THREE.Group(); add(m, new THREE.TorusGeometry(rr, 0.0055, 8, 32), acciaio); add(m, new THREE.BoxGeometry(0.026, 0.014, 0.012), acciaio, V(rr + 0.006, 0, 0)); g.add(m); return m; };
    const P = anello(0.05), Q = anello(0.034), maglie = [0, 1, 2].map(() => { const t = add(g, new THREE.TorusGeometry(0.009, 0.0024, 6, 14), acciaio); return t; });
    return { g, P, Q, maglie };
  }
  const MT = manette(), ME = manette();
  const _a = V(0, 0, 0), _b = V(0, 0, 0), _d = V(0, 0, 0), _q = new THREE.Quaternion(), _z = V(0, 0, 1), _x = V(1, 0, 0);
  // mette le manette tra il polso di P (braccio A: 'AL' o 'AR') e il tubo; zT = dove sta l'anello sul tubo (se null, il punto del tubo più vicino al polso)
  function chiudi(MM, P, lato, zT) {
    const A = P[lato]; P.group.updateMatrixWorld(true);
    A.gH.getWorldPosition(_a); A.gF.getWorldPosition(_b); _d.copy(_a).sub(_b).normalize();
    const polso = _a.clone().addScaledVector(_d, -0.015);
    MM.P.position.copy(polso); MM.P.quaternion.setFromUnitVectors(_z, _d);
    const z = zT ?? M.clamp(polso.z, TUBO.z0 + 0.05, TUBO.z1 - 0.05), tubo = V(TUBO.x, TUBO.y, z);
    MM.Q.position.copy(tubo); MM.Q.quaternion.setFromUnitVectors(_z, V(0, 0, 1));
    // la catena: dal bordo dell'anello del polso verso il tubo, al bordo dell'anello del tubo
    const verso = tubo.clone().sub(polso), dist = verso.length(); verso.normalize();
    const a0 = polso.clone().addScaledVector(verso.clone().sub(_d.clone().multiplyScalar(verso.dot(_d))).normalize(), 0.055);
    const b0 = tubo.clone().addScaledVector(V(verso.x, verso.y, 0).normalize().negate(), 0.035);
    MM.maglie.forEach((m, i) => { const k = (i + 0.5) / 3; m.position.copy(a0).lerp(b0, k); m.position.y -= 0.012 * Math.sin(k * PI); _q.setFromUnitVectors(_x, b0.clone().sub(a0).normalize()); m.quaternion.copy(_q); if (i % 2) m.rotateX(PI / 2); });
    MM.g.visible = true; return dist;
  }
  // il vassoio della moglie: legno con due maniglie, due tazzine col piattino, la zuccheriera, due fette di pane
  const vass = new THREE.Group(); scene.add(vass);
  add(vass, new THREE.BoxGeometry(0.44, 0.015, 0.3), mat(0xffffff, { map: legno('#8A5E36', 61) }), V(0, 0.0075, 0));
  for (const [w, d, x, z] of [[0.44, 0.012, 0, 0.144], [0.44, 0.012, 0, -0.144]]) add(vass, new THREE.BoxGeometry(w, 0.04, d), mat('#7A5230'), V(x, 0.03, z));
  for (const s of [-1, 1]) { add(vass, new THREE.BoxGeometry(0.012, 0.04, 0.3), mat('#7A5230'), V(s * 0.214, 0.03, 0)); tra(vass, V(s * 0.226, 0.06, -0.06), V(s * 0.226, 0.06, 0.06), 0.009, 0.009, mat('#6A4428')); }      // le maniglie
  const tz = new THREE.Group(); vass.add(tz);
  const tazza = (x, z) => { add(tz, new THREE.CylinderGeometry(0.06, 0.05, 0.008, 24), mat('#F4F2EC'), V(x, 0.02, z)); add(tz, new THREE.LatheGeometry([[0, 0], [0.024, 0], [0.034, 0.05], [0.033, 0.051], [0.022, 0.004], [0, 0.004]].map(([a, b]) => new THREE.Vector2(a, b)), 24), mat('#F4F2EC', { side: THREE.DoubleSide }), V(x, 0.024, z));
    add2(tz, new THREE.CircleGeometry(0.03, 20), mat('#2A1608'), x, 0.066, z, 0, -PI / 2); add(tz, new THREE.TorusGeometry(0.012, 0.003, 6, 12), mat('#F4F2EC'), V(x + 0.036, 0.05, z)); };
  tazza(-0.1, 0.04); tazza(0.08, 0.06);
  add(tz, new THREE.CylinderGeometry(0.03, 0.028, 0.05, 16), mat('#E8E4DA'), V(0.0, 0.04, -0.08));
  for (const x of [0.12, 0.15]) { const f = add(tz, new THREE.BoxGeometry(0.07, 0.012, 0.08), mat('#E0C08A'), V(x, 0.022, -0.075)); f.rotation.y = 0.3; }
  ombre(vass, { fa: true, riceve: true });
  // ---- episodio 5: a mezzogiorno il vassoio porta il pranzo (pane e formaggio su un tovagliolo a quadretti) al posto delle tazzine; sotto la pagnotta
  //      il coltello da cucina che ci ha nascosto la moglie (o.cibo; o.coltello: 'vassoio' | { orig | b, dir, n, su: 'tu' })
  const cibo = new THREE.Group(); cibo.visible = false; vass.add(cibo);
  add2(cibo, new THREE.PlaneGeometry(0.34, 0.25), mat(0xffffff, { map: tex(256, 192, (c, w, h) => { c.fillStyle = '#F2EEE4'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(176,40,44,0.5)';
    for (let i = 0; i < 9; i++) { c.fillRect(i * 32 + 4, 0, 14, h); c.fillRect(0, i * 24 + 3, w, 11); } }) }), -0.02, 0.0158, 0.0, 0, -PI / 2, 0.08);
  { const pts = [[0, 0], [0.058, 0], [0.07, 0.006], [0.076, 0.02], [0.073, 0.036], [0.062, 0.052], [0.042, 0.064], [0.018, 0.07], [0, 0.071]].map(([a, b]) => new THREE.Vector2(a, b));
    const crosta = tex(256, 128, (c, w, h) => { const q = rnd(505), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#A9652C'); g.addColorStop(0.45, '#BF7E3C'); g.addColorStop(1, '#D9AA68'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,248,235,${q(0.05, 0.3)})`; c.fillRect(q() * w, q(0, 0.5) * h, q(1, 3), q(1, 2)); }
      c.strokeStyle = 'rgba(84,46,18,0.75)'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(k * 85 + 8, h * 0.3); c.quadraticCurveTo(k * 85 + 42, h * 0.08, k * 85 + 76, h * 0.3); c.stroke(); } });
    const pane = add(cibo, new THREE.LatheGeometry(pts, 28), mat(0xffffff, { map: crosta }), V(-0.085, 0.0185, 0.012)); pane.rotation.set(0.03, 0.4, -0.02);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.1, -0.032); sh.lineTo(0.1, 0.032); sh.closePath();
    const fo = add(cibo, new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), mat('#E9C866'), V(0.06, 0.0158, -0.06)); fo.rotation.set(-PI / 2, 0, 0.5);
    const crosF = add(fo, new THREE.BoxGeometry(0.006, 0.066, 0.045), mat('#B98A34'), V(0.101, 0, 0.0225)); }
  ombre(cibo, { fa: true, riceve: true });
  const colt = new THREE.Group(); colt.visible = false; scene.add(colt);
  { const acciaio = new THREE.MeshPhongMaterial({ color: '#C3C9D1', specular: '#FFFFFF', shininess: 110 });
    const s2 = new THREE.Shape(); s2.moveTo(0, 0.012); s2.lineTo(0.14, 0.0105); s2.quadraticCurveTo(0.178, 0.009, 0.19, 0.0); s2.quadraticCurveTo(0.16, -0.016, 0.06, -0.0215); s2.lineTo(0, -0.0225); s2.closePath();
    const lg = new THREE.ExtrudeGeometry(s2, { depth: 0.0018, bevelEnabled: false }); lg.translate(0, 0, -0.0009); add(colt, lg, acciaio, V(0, 0, 0));
    add(colt, new THREE.BoxGeometry(0.008, 0.036, 0.009), acciaio, V(-0.002, -0.005, 0));                                       // il colletto
    const L0 = -0.118, R0 = 0.011, m2 = new THREE.Shape(); m2.moveTo(L0 + 0.008, -R0); m2.lineTo(-0.006, -R0 + 0.001); m2.lineTo(-0.006, R0 - 0.001); m2.lineTo(L0 + 0.008, R0);
    m2.quadraticCurveTo(L0, R0, L0, R0 - 0.008); m2.lineTo(L0, -R0 + 0.008); m2.quadraticCurveTo(L0, -R0, L0 + 0.008, -R0);
    const mg = new THREE.ExtrudeGeometry(m2, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3 }); mg.translate(0, -0.005, -0.005);
    add(colt, mg, new THREE.MeshPhongMaterial({ color: '#1C1B1E', specular: '#55575E', shininess: 45 }), V(0, 0, 0));          // il manico nero
    for (const x of [-0.035, -0.085]) for (const z of [-0.0085, 0.0085]) add2(colt, new THREE.CircleGeometry(0.0028, 12), acciaio, x, -0.005, z, z < 0 ? PI : 0);
    ombre(colt, { fa: true, riceve: false }); }
  const _bx = V(0, 0, 0), _by = V(0, 0, 0), _bz = V(0, 0, 0), _m4 = new THREE.Matrix4(), _su = V(0, 1, 0);
  function posaColtello(orig, dir, n) {          // orig = il colletto nel mondo, dir = verso la punta, n = la faccia piatta della lama
    _bx.copy(dir).normalize(); if (!n) { n = V(0, 0, 0).crossVectors(_bx, _su); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); }
    _bz.copy(n).sub(_bx.clone().multiplyScalar(n.dot(_bx))).normalize(); _by.crossVectors(_bz, _bx);
    _m4.makeBasis(_bx, _by, _bz); colt.quaternion.setFromRotationMatrix(_m4); colt.position.copy(orig); colt.visible = true; }
  // la tua foto appoggiata sul banco, contro la cassetta (o.fotoBanco: { pos, yaw, pitch }); l'immagine è la stessa di quella in mano a lui (o.fotoImg)
  const fotoB = new THREE.Group(); fotoB.visible = false; scene.add(fotoB);
  add(fotoB, new THREE.BoxGeometry(0.092, 0.132, 0.0016), mat('#F4F2EC'), V(0, 0, 0));
  const fotoBImg = add(fotoB, new THREE.PlaneGeometry(0.082, 0.118), new THREE.MeshLambertMaterial({ color: 0xffffff }), V(0, 0, 0.0009));
  let fotoTx = null;
  // il fondo per fare la tua foto (la stampa che tua madre ha dato alla polizia): un pomeriggio all'aperto, alberi e cielo sfocati (o.fondoFoto)
  const fondoF = add(scene, new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: tex(128, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#9CC3E6'); g.addColorStop(0.42, '#CFE3F0'); g.addColorStop(0.55, '#7FA36A'); g.addColorStop(0.8, '#5F8550'); g.addColorStop(1, '#8FB070'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const q = rnd(88); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${q() < 0.5 ? '70,100,60' : '120,150,90'},${q(0.2, 0.5)})`; c.beginPath(); c.arc(q() * w, q(0.42, 0.7) * h, q(8, 22), 0, 7); c.fill(); } }) }), V(0, 1.4, 2.5));
  fondoF.rotation.y = PI; fondoF.visible = false;
  // l'ombra di due piedi fermi dietro la porta, nella striscia di luce (o.piedi: 0..1 dove, lungo la porta; null = nessuno; o.piediK: quanto si vedono, per farli andare via piano)
  const piedi = new THREE.Group(); piedi.visible = false; amb.add(piedi);
  for (const dx of [-0.052, 0.052]) add(piedi, new THREE.PlaneGeometry(0.078, 0.017), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.9, depthWrite: false }), V(dx, 0, 0));
  piedi.position.set((PO.x0 + PO.x1) / 2, PO.y0 + 0.008, PO.z + 0.057);
  // il taccuino con la penna (lui lo lascia davanti a te: la lettera a tua madre); il tuo telefono in mano a lui (lo schermo è una tela viva)
  const tacc = new THREE.Group(); scene.add(tacc);
  add(tacc, new THREE.BoxGeometry(0.15, 0.008, 0.21), mat('#2E3A5A'), V(0, 0.004, 0)); const fogli = add2(tacc, new THREE.PlaneGeometry(0.145, 0.205), mat(0xffffff, { map: tex(146, 206, (c, w, h) => { c.fillStyle = '#F2F0E6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(90,120,170,0.5)'; c.lineWidth = 1; for (let y = 24; y < h; y += 9) { c.beginPath(); c.moveTo(6, y); c.lineTo(w - 6, y); c.stroke(); } c.strokeStyle = 'rgba(200,80,80,0.5)'; c.beginPath(); c.moveTo(18, 0); c.lineTo(18, h); c.stroke(); }) }), 0, 0.0085, 0, 0, -PI / 2);
  const penna = new THREE.Group(); scene.add(penna); tra(penna, V(-0.07, 0, 0), V(0.07, 0, 0), 0.0045, 0.0045, mat('#1A2A6A')); add(penna, new THREE.ConeGeometry(0.0045, 0.012, 10).rotateZ(-PI / 2), mat('#C9CDD4'), V(0.076, 0, 0));
  ombre(tacc, { fa: true, riceve: true }); ombre(penna, { fa: true, riceve: false });
  const telR = telefono(R, 'AR', '#0A0C10'); const telCv = document.createElement('canvas'); telCv.width = 256; telCv.height = 544; const telTx = new THREE.CanvasTexture(telCv); telTx.colorSpace = THREE.SRGBColorSpace;
  telR.schermo.material = new THREE.MeshBasicMaterial({ map: telTx, side: THREE.DoubleSide });
  const LTel = new THREE.PointLight('#D8E6FF', 0, 1.0, 1.6); scene.add(LTel);
  // il fiato che si condensa (fa freddo): una nuvoletta davanti alla bocca a ogni espirazione (o.fiato = { chi: 'tu' | 'elena', k: 0..1 })
  const fiato = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#E8EEF6', transparent: true, opacity: 0, depthWrite: false })); scene.add(fiato);
  const tmp = V(0, 0, 0);
  function metti(G0, q, mano) {                        // un oggetto in un posto fisso { pos, yaw, pitch } o nascosto
    if (!q || q === 'mano') { G0.visible = !!q && !!mano; return; }
    G0.visible = true; G0.position.set(...q.pos); G0.rotation.set(q.pitch || 0, q.yaw || 0, q.roll || 0);
  }
  return { scene, camera: cam, bloom: 0, T, E, R, MO, auto: A, vassoio: vass, taccuino: tacc, penna, MT, ME, chiudi, CANT,
    update(t, u, o = {}) {
      G.lookFrom(cam, o.cam || [0.9, 1.5, 2.3], o.look || [0, 0.8, -1.0], o.roll || 0); cam.fov = o.fov || 40; cam.updateProjectionMatrix(); L.segui(cam, o.look || [0, 0.8, -1.0]);
      L.A.intensity = (o.ambiente ?? 0.22) * PI; L.F.intensity = (o.fronte ?? 0.12) * PI;
      // la lampadina: accesa (o.luce), dondola un poco (o.dondola) quando sopra camminano; trema appena
      const kl = o.luce ?? 1, dd = o.dondola ?? 0.15, fl = 1 + 0.02 * Math.sin(t * 37) * Math.sin(t * 5.3);
      lamp.rotation.set(0.06 * dd * Math.sin(t * 2.2), 0, 0.08 * dd * Math.sin(t * 2.2 + 1.3)); lamp.updateMatrixWorld(true); bulbo.getWorldPosition(LB.position);
      LB.intensity = 3.0 * kl * fl; bulbM.color.set(kl > 0.05 ? '#FFE6B0' : '#3A3226'); alB.material.opacity = 0.55 * kl * (o.bagliore ?? 1);
      // la porta e la luce del corridoio
      const kp = M.clamp(o.porta ?? 0), kc = o.corridoio ?? 1; porta.rotation.y = -1.25 * kp; corr.visible = kp > 0.01;
      sotto.material.opacity = kc * (1 - kp); pozzaPorta.material.opacity = 0.25 * kc * (0.3 + 0.7 * kp); LC.intensity = kc * (0.08 + 2.6 * kp);
      if (o.luceDietro) { LC.position.set((PO.x0 + PO.x1) / 2, PO.y0 + 1.75, PO.z - 0.5); LC.distance = 7.5; LC.decay = 1.1; } else { LC.position.set((PO.x0 + PO.x1) / 2, PO.y0 + 1.4, PO.z + 0.25); LC.distance = 6.5; LC.decay = 1.2; }
      // l'alba dalla finestrella
      const ka = o.alba ?? 1; LA.intensity = 9 * ka; fascio.material.opacity = 0.035 * ka; LF.intensity = 1.6 * ka;
      A.group.visible = o.auto !== null; if (o.auto !== null) A.group.position.x = o.auto ?? 1.0;
      { const kn = M.clamp(o.notte ?? 0); if (kn !== notteOra) { notteOra = kn; const f1 = 1 - 0.86 * kn;
        for (const f of fuoriMat) { if (f.accesa) continue; f.m.color.setRGB(f.c0.r * f1 * (1 - 0.2 * kn), f.c0.g * f1 * (1 - 0.08 * kn), f.c0.b * f1 * (1 + 0.35 * kn)); } } }
      piedi.visible = o.piedi != null && kc * (1 - kp) > 0.05; if (piedi.visible) { piedi.position.x = PO.x0 + 0.14 + (PO.x1 - PO.x0 - 0.28) * M.clamp(o.piedi); for (const f of piedi.children) f.material.opacity = 0.9 * M.clamp(o.piediK ?? 1); }
      // la polvere: cade dal soffitto (o.polvere) e resta sospesa nel fascio
      const kd = o.polvere ?? 0.25;
      for (let i = 0; i < NP; i++) { const [x, z, v, ph] = pv[i], y = RH - 0.02 - (((t + ph) * v) % (RH - 0.05)); pp[i * 3] = x + 0.03 * Math.sin(t * 0.7 + ph); pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; }
      pg.attributes.position.needsUpdate = true; polv.material.opacity = 0.75 * kd; polv.material.size = 0.008 + 0.006 * kd;
      // la cassetta degli attrezzi: i due cassettini si alzano e si aprono a ventaglio
      const kk = E2(M.clamp(o.cassetta ?? 1)); vassoi.forEach(({ v, s }) => { v.position.set(0, 0.185 + 0.07 * kk + 0.04 * Math.sin(PI * kk), s * (0.055 + 0.15 * kk)); }); dentro.visible = kk > 0.15;
      // il coltello: sotto il pane nel vassoio, per terra (sotto la tua gamba), o nella tua destra (AL) stretto davvero come una sbarra (prese.js)
      let tuQ = o.tu; colt.visible = false;
      const kc0 = o.coltello;
      if (kc0 && kc0 !== 'vassoio') { const d = V(...kc0.dir).normalize(), orig = kc0.orig ? V(...kc0.orig) : V(...kc0.b).addScaledVector(d, 0.118);
        posaColtello(orig, d, kc0.n ? V(...kc0.n) : null);
        if (kc0.su === 'tu' && tuQ) { const pa = orig.clone().addScaledVector(d, -0.03), pb = orig.clone().addScaledVector(d, -0.1);
          tuQ = { ...tuQ, armL: { ...(tuQ.armL || {}), sbarra: { a: [pa.x, pa.y, pa.z], b: [pb.x, pb.y, pb.z], r: 0.013, ...(kc0.presa || {}) } } }; } }
      // i personaggi: senza posa stanno fuori scena
      for (const [P, q, nome] of [[T, tuQ, 'tu'], [E, o.elena, 'elena'], [R, o.riva, 'riva'], [MO, o.moglie, 'moglie']]) {
        P.group.visible = !!q; if (!q) continue;
        if (P === E) { const f = E.parti.fianchi, cade = M.clamp(q.cade || 0), sd = M.clamp(q.sdraiata || 0); f.rotation.set(-PI / 2 * sd + 0.25 * cade * (q.dritta ? 0 : 1), 0, -PI / 2 * cade * (q.lato || 1)); f.position.y = 0.14 * cade * (q.alzaFianco ?? 1); }
        P.pose(q);
      }
      // le manette (tu: il polso sinistro, AR; Elena: il polso destro, AL)
      MT.g.visible = ME.g.visible = false;
      if (o.tu && o.tu.manette !== false) chiudi(MT, T, 'AR', o.anelloT ?? null);
      if (o.elena && o.elena.manette !== false) chiudi(ME, E, 'AL', o.anelloE ?? null);
      // il vassoio: in mano alla moglie (tenuto per le due maniglie) o appoggiato
      if (o.vassoio === 'mano' && o.moglie) { MO.group.updateMatrixWorld(true); const a = MO.AL.gH.getWorldPosition(V(0, 0, 0)), b = MO.AR.gH.getWorldPosition(V(0, 0, 0)), c = a.clone().add(b).multiplyScalar(0.5);
        vass.visible = true; vass.position.set(c.x, c.y - 0.075, c.z); vass.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), 0); }
      else metti(vass, o.vassoio, false);
      tz.visible = !o.cibo; cibo.visible = !!o.cibo;
      if (kc0 === 'vassoio' && vass.visible) { vass.updateMatrixWorld(true); const q2 = vass.getWorldQuaternion(new THREE.Quaternion());
        posaColtello(vass.localToWorld(V(-0.075, 0.0235, -0.07)), V(-0.2, 0, 0.98).normalize().applyQuaternion(q2), V(0, 1, 0).applyQuaternion(q2)); }      // (la lama sotto la pagnotta con la punta verso di te, il manico dal lato della moglie)
      if (o.fotoImg && !fotoTx) { fotoTx = new THREE.CanvasTexture(o.fotoImg); fotoTx.colorSpace = THREE.SRGBColorSpace; fotoTx.anisotropy = 8;
        for (const m of [R.upper.userData.fotoImg.material, fotoBImg.material]) { m.map = fotoTx; m.needsUpdate = true; } }
      metti(fotoB, o.fotoBanco, false); fondoF.visible = !!o.fondoFoto;
      if (o.debugPos) { const q = (g) => { g.updateMatrixWorld(true); return g.getWorldPosition(V(0, 0, 0)).toArray().map((x) => +x.toFixed(3)); };
        console.error('POS ' + o.id + ' ' + JSON.stringify({ tu: o.tu ? q(T.head) : null, elena: o.elena ? q(E.head) : null, riva: o.riva ? q(R.head) : null, moglie: o.moglie ? q(MO.head) : null,
          manoTu: o.tu ? q(T.AL.gH) : null, manoR: o.riva ? q(R.AL.gH) : null, coltello: colt.visible ? q(colt) : null, vass: vass.visible ? q(vass) : null })); }
      // il taccuino: in mano a lui (o.taccuino 'mano': nella destra, AL) o per terra davanti a te
      if (o.taccuino === 'mano' && o.riva) { R.group.updateMatrixWorld(true); const h = R.AL.gH; tacc.visible = true; h.updateMatrixWorld(true); tacc.position.copy(h.localToWorld(tmp.set(0, -0.09, 0.03))); tacc.quaternion.copy(h.getWorldQuaternion(_q)); tacc.rotateX(PI / 2); }
      else metti(tacc, o.taccuino, false);
      metti(penna, o.penna, false);
      // il tuo telefono in mano a lui, con lo schermo acceso (la rubrica: «Mamma»)
      const kt = M.clamp(o.telefono ?? 0); telR.g.visible = kt > 0 && !!o.riva;
      if (telR.g.visible && o.schermo) { const c = telCv.getContext('2d'); c.drawImage(o.schermo, 0, 0, 256, 544); telTx.needsUpdate = true; }
      if (telR.g.visible) { R.AR.gH.getWorldPosition(LTel.position); LTel.position.y += 0.12; } LTel.intensity = 0.45 * kt;
      pilota.scale.setScalar(0.045 + 0.006 * Math.sin(t * 13));
      fiato.visible = !!o.fiato; if (o.fiato) { const P = o.fiato.chi === 'elena' ? E : T, k = M.clamp(o.fiato.k); P.group.updateMatrixWorld(true); P.head.localToWorld(fiato.position.set(0, -0.075, 0.1 + 0.12 * k));
        fiato.scale.setScalar(0.05 + 0.2 * k); fiato.material.opacity = 0.32 * Math.sin(PI * Math.min(1, k * 1.2)); }
    } };
}
const E2 = (x) => x * x * (3 - 2 * x);
