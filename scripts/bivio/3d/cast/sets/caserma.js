// «Il testimone», episodio 3 («Senza sirene») — la caserma dei carabinieri, di notte: l'ufficio del maresciallo di turno. Scrivania col computer
// (sullo schermo il tuo video fermo sulla targa, poi il risultato della ricerca), la finestra con le sbarre e la pioggia, l'orologio, la cartina della
// città, gli schedari, l'attaccapanni, la porta. Luce fredda dei neon: la stanza si vede tutta (l'utente: «voglio che si veda meglio l'ambiente»).
// caserma() → { scene, camera, MA (maresciallo), T (tu), update(t, u, o) }
//   o: { cam, look, fov, roll, mar: posa, tu: posa, schermo: 'video' | 'targa' | 'riva', zoom 0..1 (il riquadro sulla targa), ambiente, fronte }
import * as G from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { THREE, V, rnd, tex, mat, piatto as basic, sfera, add, tra, luci, ombre, alone } from './stile.js';
import { maresciallo, testimone } from './adulti.js';
import { porta } from './testimone_set.js';

const RX = 2.5, Z0 = -2.1, Z1 = 2.4, RH = 2.95;
export const CASERMA = { RX, Z0, Z1, RH, SEDIA: [0.05, 0, 0.42], SCHERMO: [0.05, 1.08, -0.42], SCRIV: [0.05, 0.76, -0.25] };
export function caserma() {
  const r = rnd(707), scene = new THREE.Scene(); scene.background = new THREE.Color('#0B0E14');
  const cam = G.camera(40, 0.04, 60); scene.add(cam);
  const amb = new THREE.Group(); scene.add(amb);
  const piano = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = add(amb, new THREE.PlaneGeometry(w, h), m, V(x, y, z)); o.rotation.set(rx, ry, 0); return o; };
  const box = (w, h, d, m, x, y, z) => add(amb, new THREE.BoxGeometry(w, h, d), m, V(x, y, z));
  // ---------------------------------------------------------------- pavimento di graniglia, pareti a due colori (verde ministeriale sotto, panna sopra), soffitto
  piano(2 * RX, Z1 - Z0, mat(0xffffff, { map: tex(512, 512, (c, w, h) => { c.fillStyle = '#9A978F'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { c.fillStyle = ['#6E6B64', '#B7B3A8', '#8A5E4C', '#5C6260'][i % 4]; c.globalAlpha = r(0.3, 0.8); c.fillRect(r() * w, r() * h, r(1, 3), r(1, 3)); }
    c.globalAlpha = 1; c.strokeStyle = 'rgba(60,58,52,0.5)'; c.lineWidth = 2; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * w / 4, 0); c.lineTo(k * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, k * h / 4); c.lineTo(w, k * h / 4); c.stroke(); } }, [4, 4]) }), 0, 0.001, (Z0 + Z1) / 2, 0, -Math.PI / 2);
  const parete = (w) => mat(0xffffff, { map: tex(Math.round(w * 160), 472, (c, ww, h) => { const q = rnd(Math.round(w * 7));
    c.fillStyle = '#D6D5C8'; c.fillRect(0, 0, ww, h); c.fillStyle = '#5F7564'; c.fillRect(0, h * 0.62, ww, h * 0.38); c.fillStyle = '#3F5146'; c.fillRect(0, h * 0.615, ww, 6);
    for (let i = 0; i < 30; i++) { const x = q() * ww, y = q() * h, rr = q(30, 120), g = c.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(80,80,70,0.08)'); g.addColorStop(1, 'rgba(80,80,70,0)'); c.fillStyle = g; c.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
    c.fillStyle = '#33423A'; c.fillRect(0, h - 12, ww, 12); }) });
  piano(2 * RX, RH, parete(2 * RX), 0, RH / 2, Z0);
  piano(2 * RX, RH, parete(2 * RX), 0, RH / 2, Z1, Math.PI);
  piano(Z1 - Z0, RH, parete(Z1 - Z0), -RX, RH / 2, (Z0 + Z1) / 2, Math.PI / 2);
  for (const [a, b] of [[Z0, 0.55], [1.55, Z1]]) piano(b - a, RH, parete(b - a), RX, RH / 2, (a + b) / 2, -Math.PI / 2);
  piano(1.0, RH - 2.13, parete(1.0), RX, (RH + 2.13) / 2, 1.05, -Math.PI / 2);
  piano(2 * RX, Z1 - Z0, mat('#E4E3DB'), 0, RH, (Z0 + Z1) / 2, 0, Math.PI / 2);
  // la porta verso il corridoio (sulla parete di destra), socchiusa: di là la luce del corridoio
  const PP = new THREE.Group(); PP.position.set(RX - 0.03, 0, 1.05); PP.rotation.y = -Math.PI / 2; amb.add(PP); const pd = porta(PP, { colore: '#6B5A44' }); pd.userData.anta.rotation.y = -0.35;
  const corr = add(scene, new THREE.PlaneGeometry(1.0, 2.1), basic('#C8C4B0'), V(RX + 0.6, 1.05, 1.05)); corr.rotation.y = -Math.PI / 2;
  // ---------------------------------------------------------------- la finestra con le sbarre, la pioggia fuori (striature che scendono), il lampione lontano
  const WX0 = -1.55, WX1 = -0.45, WY0 = 1.0, WY1 = 2.2;
  const fuori = add(scene, new THREE.PlaneGeometry(WX1 - WX0, WY1 - WY0), new THREE.MeshBasicMaterial({ map: tex(256, 280, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#12203A'); g.addColorStop(1, '#0A1222'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const l = c.createRadialGradient(w * 0.72, h * 0.3, 0, w * 0.72, h * 0.3, 70); l.addColorStop(0, 'rgba(255,196,120,0.9)'); l.addColorStop(1, 'rgba(255,196,120,0)'); c.fillStyle = l; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(30,40,60,1)'; c.fillRect(0, h * 0.72, w, h * 0.28); for (let i = 0; i < 12; i++) { c.fillStyle = r() < 0.4 ? 'rgba(255,214,150,0.8)' : 'rgba(60,70,90,1)'; c.fillRect(r() * w, h * 0.74 + r() * h * 0.2, 8, 10); } }) }), V((WX0 + WX1) / 2, (WY0 + WY1) / 2, Z0 - 0.05));
  const gocce = add(scene, new THREE.PlaneGeometry(WX1 - WX0, WY1 - WY0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(190,210,240,${r(0.15, 0.45)})`; c.lineWidth = r(0.8, 2); const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-2, 2), y + r(10, 40)); c.stroke(); } }) }), V((WX0 + WX1) / 2, (WY0 + WY1) / 2, Z0 - 0.02));
  gocce.material.map.wrapT = THREE.RepeatWrapping;
  const telaio = mat('#A9AEA6');
  for (const [w, h, x, y] of [[WX1 - WX0 + 0.1, 0.06, (WX0 + WX1) / 2, WY0], [WX1 - WX0 + 0.1, 0.06, (WX0 + WX1) / 2, WY1], [0.06, WY1 - WY0, WX0, (WY0 + WY1) / 2], [0.06, WY1 - WY0, WX1, (WY0 + WY1) / 2], [0.04, WY1 - WY0, (WX0 + WX1) / 2, (WY0 + WY1) / 2]]) box(w, h, 0.08, telaio, x, y, Z0 + 0.02);
  box(WX1 - WX0 + 0.2, 0.05, 0.22, mat('#C9C6BA'), (WX0 + WX1) / 2, WY0 - 0.04, Z0 + 0.1);
  for (let k = 1; k < 6; k++) tra(amb, V(WX0 + (k * (WX1 - WX0)) / 6, WY0, Z0 + 0.12), V(WX0 + (k * (WX1 - WX0)) / 6, WY1, Z0 + 0.12), 0.011, 0.011, mat('#2A2D30'));
  // ---------------------------------------------------------------- la scrivania di metallo col piano di laminato, il computer, la tastiera, il telefono, le pratiche
  const SC = CASERMA.SCRIV, met = mat('#7D847F'), lam = mat('#B9AE95');
  box(1.6, 0.04, 0.8, lam, SC[0], SC[1], SC[2]); box(0.45, 0.72, 0.74, met, SC[0] + 0.55, 0.37, SC[2]); box(0.04, 0.72, 0.74, met, SC[0] - 0.76, 0.37, SC[2]); box(1.5, 0.4, 0.02, met, SC[0], 0.54, SC[2] - 0.36);
  for (let k = 0; k < 3; k++) { box(0.4, 0.2, 0.01, mat('#8E958F'), SC[0] + 0.55, 0.62 - k * 0.22, SC[2] + 0.375); box(0.12, 0.02, 0.02, mat('#C9CCC6'), SC[0] + 0.55, 0.66 - k * 0.22, SC[2] + 0.39); }
  // il monitor: cornice scura, piede, schermo vivo (una tela che si ridisegna)
  const scv = document.createElement('canvas'); scv.width = 640; scv.height = 400; const scx = scv.getContext('2d'), scT = new THREE.CanvasTexture(scv); scT.colorSpace = THREE.SRGBColorSpace;
  const S0 = CASERMA.SCHERMO; box(0.62, 0.4, 0.04, mat('#1A1C20'), S0[0], S0[1], S0[2] - 0.025); box(0.08, 0.26, 0.05, mat('#1A1C20'), S0[0], 0.89, S0[2] - 0.04); box(0.26, 0.015, 0.18, mat('#1A1C20'), S0[0], 0.785, S0[2] - 0.02);
  const schermo = add(amb, new THREE.PlaneGeometry(0.58, 0.362), new THREE.MeshBasicMaterial({ map: scT }), V(S0[0], S0[1], S0[2] - 0.003));
  box(0.46, 0.02, 0.15, mat('#2A2C30'), S0[0] - 0.02, 0.79, SC[2] + 0.18); box(0.07, 0.015, 0.1, mat('#2A2C30'), S0[0] + 0.33, 0.79, SC[2] + 0.2);
  box(0.2, 0.06, 0.18, mat('#3A3D42'), SC[0] - 0.55, 0.81, SC[2] - 0.12); tra(amb, V(SC[0] - 0.62, 0.86, SC[2] - 0.1), V(SC[0] - 0.48, 0.86, SC[2] - 0.1), 0.02, 0.02, mat('#2A2C30'));
  for (let k = 0; k < 4; k++) box(0.24, 0.012, 0.32, mat(['#E6DCC2', '#C8D4E0', '#E8E2CC', '#F0C9A0'][k]), SC[0] + 0.5 + r(-0.02, 0.02), 0.785 + k * 0.012, SC[2] - 0.05 + r(-0.02, 0.02));
  // la lampada da tavolo a braccio, accesa
  tra(amb, V(SC[0] - 0.68, 0.78, SC[2] - 0.25), V(SC[0] - 0.62, 1.15, SC[2] - 0.3), 0.012, 0.012, mat('#2E3236')); add(amb, new THREE.ConeGeometry(0.08, 0.11, 20, 1, true), mat('#2E3236', { side: THREE.DoubleSide }), V(SC[0] - 0.55, 1.12, SC[2] - 0.28)).rotation.z = -0.9;
  // la sedia da ufficio del maresciallo e una sedia per te
  const sedia = (x, z, ry, col) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; amb.add(g);
    add(g, new THREE.BoxGeometry(0.46, 0.08, 0.44), mat(col), V(0, 0.45, 0)); add(g, new THREE.BoxGeometry(0.44, 0.5, 0.06), mat(col), V(0, 0.78, 0.22)); tra(g, V(0, 0.08, 0), V(0, 0.42, 0), 0.025, 0.025, mat('#2A2C30'));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; tra(g, V(0, 0.08, 0), V(Math.cos(a) * 0.28, 0.04, Math.sin(a) * 0.28), 0.015, 0.015, mat('#2A2C30')); add(g, sfera(0.025, 8), mat('#111'), V(Math.cos(a) * 0.28, 0.025, Math.sin(a) * 0.28)); } return g; };
  const SE = CASERMA.SEDIA; sedia(SE[0], SE[2] + 0.05, 0, '#2E3A4E');
  // schedari, la cartina della città, la bacheca, l'orologio, l'attaccapanni, la bandiera
  for (let k = 0; k < 2; k++) { box(0.48, 1.32, 0.6, mat('#8E958F'), -RX + 0.3, 0.66, -1.2 + k * 0.52); for (let j = 0; j < 4; j++) { box(0.42, 0.28, 0.01, mat('#9CA39D'), -RX + 0.3 + 0.0, 0.2 + j * 0.31, -1.2 + k * 0.52 + 0.305); } }
  const cart = piano(1.3, 0.95, mat(0xffffff, { map: tex(390, 285, (c, w, h) => { c.fillStyle = '#EDE6CF'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7FA6C8'; c.lineWidth = 14; c.beginPath(); c.moveTo(0, h * 0.62); c.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.8, w, h * 0.66); c.stroke();
    c.strokeStyle = '#C9B48A'; c.lineWidth = 2; for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); } c.fillStyle = '#C8303A'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(r() * w, r() * h, 4, 0, 7); c.fill(); }
    c.strokeStyle = '#5A4A2A'; c.lineWidth = 8; c.strokeRect(0, 0, w, h); }) }), -RX + 0.01, 1.85, 0.6, Math.PI / 2);
  piano(0.9, 0.6, mat(0xffffff, { map: tex(270, 180, (c, w, h) => { c.fillStyle = '#9C7A52'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { c.fillStyle = ['#F2EEE2', '#E8EEF4', '#F6E9B8'][i % 3]; c.save(); c.translate(20 + (i % 3) * 82, 18 + Math.floor(i / 3) * 54); c.rotate(r(-0.08, 0.08)); c.fillRect(0, 0, 66, 46); c.fillStyle = 'rgba(40,40,40,0.5)'; for (let l = 0; l < 4; l++) c.fillRect(6, 8 + l * 9, r(30, 54), 3); c.restore(); } }) }), 0.95, 1.75, Z0 + 0.01);
  const orologio = new THREE.Group(); orologio.position.set(0.95, 2.45, Z0 + 0.03); amb.add(orologio);
  add(orologio, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 40).rotateX(Math.PI / 2), mat('#202226'), V(0, 0, 0));
  add(orologio, new THREE.CircleGeometry(0.15, 40), mat(0xffffff, { map: tex(128, 128, (c, w, h) => { c.fillStyle = '#F4F2EA'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillRect(64 + Math.sin(a) * 52 - 2, 64 - Math.cos(a) * 52 - 5, 4, 10); } }) }), V(0, 0, 0.021));
  const lancette = [[0.08, 0.008], [0.12, 0.005], [0.13, 0.002]].map(([l, w2]) => { const g = new THREE.Group(); g.position.z = 0.024; orologio.add(g); add(g, new THREE.BoxGeometry(w2, l, 0.003), basic('#111'), V(0, l / 2 - 0.012, 0)); return g; });
  lancette[2].children[0].material = basic('#C8303A');
  // l'attaccapanni vicino alla porta, con un giaccone appeso
  tra(amb, V(RX - 0.35, 0, 0.1), V(RX - 0.35, 1.85, 0.1), 0.02, 0.02, mat('#2A2C30')); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; tra(amb, V(RX - 0.35, 1.8, 0.1), V(RX - 0.35 + Math.cos(a) * 0.14, 1.88, 0.1 + Math.sin(a) * 0.14), 0.01, 0.01, mat('#2A2C30')); }
  add(amb, sfera(1, 16), mat('#18203A'), V(RX - 0.32, 1.45, 0.14), [0.16, 0.42, 0.12]);
  // la bandiera nell'angolo, sull'asta
  tra(amb, V(-RX + 0.3, 0, Z1 - 0.3), V(-RX + 0.3, 2.2, Z1 - 0.3), 0.012, 0.012, mat('#C9A24A'));
  { const bd = add(amb, new THREE.PlaneGeometry(0.5, 0.75, 6, 8), mat(0xffffff, { map: tex(96, 144, (c, w, h) => { c.fillStyle = '#2E8B4A'; c.fillRect(0, 0, w / 3, h); c.fillStyle = '#F2F0EA'; c.fillRect(w / 3, 0, w / 3, h); c.fillStyle = '#C8303A'; c.fillRect(2 * w / 3, 0, w / 3, h); }), side: THREE.DoubleSide }), V(-RX + 0.58, 1.75, Z1 - 0.3));
    const p = bd.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.05 * Math.sin((x + 0.25) * 9)); p.setY(i, p.getY(i) - 0.35 * Math.max(0, x + 0.25) * 0.5); } bd.geometry.computeVertexNormals(); bd.rotation.y = 0.6; }
  // ---------------------------------------------------------------- i neon: due plafoniere col tubo acceso; luce fredda e piena
  for (const z of [-0.6, 1.1]) { box(1.3, 0.06, 0.2, mat('#C9CCC6'), 0, RH - 0.04, z); add(amb, new THREE.BoxGeometry(1.2, 0.03, 0.12), basic('#F4FAFF'), V(0, RH - 0.08, z)); }
  ombre(amb, { fa: true, riceve: true }); fuori.castShadow = gocce.castShadow = false;
  const L = luci(scene, { amb: 0.32, fronte: 0.18, alto: 0, colore: 0xe6eef8, ombre: false });
  const N1 = new THREE.PointLight('#E9F1FF', 3.2, 9, 1.2); N1.position.set(0, RH - 0.2, -0.6); scene.add(N1);
  const N2 = new THREE.PointLight('#E9F1FF', 2.4, 9, 1.2); N2.position.set(0, RH - 0.2, 1.1); scene.add(N2);
  const NS = new THREE.SpotLight('#EEF4FF', 14, 9, 1.0, 0.9, 1.0); NS.position.set(0.4, RH - 0.15, 0.6); NS.target.position.set(0, 0, -0.5); scene.add(NS, NS.target);
  NS.castShadow = true; NS.shadow.mapSize.set(2048, 2048); NS.shadow.camera.near = 0.3; NS.shadow.camera.far = 6; NS.shadow.bias = -0.001; NS.shadow.radius = 4;
  const LS = new THREE.PointLight('#BFD6FF', 0.9, 1.4, 1.4); LS.position.set(S0[0], S0[1] + 0.05, S0[2] + 0.35); scene.add(LS);        // lo schermo sulla faccia
  const LL = new THREE.PointLight('#FFD9A0', 1.0, 2.2, 1.5); LL.position.set(SC[0] - 0.52, 1.0, SC[2] - 0.22); scene.add(LL);            // la lampada da tavolo
  // ---------------------------------------------------------------- i personaggi
  const MA = maresciallo(); scene.add(MA.group); ombre(MA.group, { fa: true, riceve: false });
  const T = testimone(); scene.add(T.group); ombre(T.group, { fa: true, riceve: false });
  // ---------------------------------------------------------------- lo schermo: il tuo video fermo sulla macchina, il riquadro sulla targa, la scheda della ricerca
  let ultimo = '';
  function disegna(stato, zoom, t, foto = null) {
    const chiave = stato + '|' + Math.round(zoom * 40) + '|' + (stato === 'riva' ? Math.floor(t * 2) % 2 : 0) + '|' + (foto ? 1 : 0); if (chiave === ultimo) return; ultimo = chiave;
    const c = scx, w = 640, h = 400; c.save(); c.fillStyle = '#0D1118'; c.fillRect(0, 0, w, h);
    if (stato === 'video' || stato === 'targa') {
      const z = stato === 'targa' ? 1 : 0, s = 1 + 2.4 * zoom; c.save(); c.translate(w * 0.42, h * 0.62); c.scale(s, s); c.translate(-w * 0.42, -h * 0.62);
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#10151F'); g.addColorStop(1, '#1C222C'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const lp = c.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, 220); lp.addColorStop(0, 'rgba(255,190,110,0.5)'); lp.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = lp; c.fillRect(0, 0, w, h);
      c.fillStyle = '#6E737B'; c.beginPath(); c.roundRect ? c.roundRect(w * 0.24, h * 0.48, w * 0.36, h * 0.2, 26) : c.rect(w * 0.24, h * 0.48, w * 0.36, h * 0.2); c.fill();
      c.fillStyle = '#4C5058'; c.fillRect(w * 0.3, h * 0.4, w * 0.22, h * 0.1); c.fillStyle = '#7A1612'; c.fillRect(w * 0.245, h * 0.55, 16, 10); c.fillRect(w * 0.56, h * 0.55, 16, 10);
      const px = w * 0.385, py = h * 0.6; c.fillStyle = '#D8D8D0'; c.fillRect(px, py, 70, 16); c.fillStyle = '#1A1A1A'; c.font = '700 13px Display'; c.textAlign = 'left'; c.fillText('ER 52', px + 4, py + 13);
      c.globalAlpha = 0.16; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [3, 1], [-3, -1], [0, 0]]) c.fillText('7KD', px + 42 + dx, py + 13 + dy); c.globalAlpha = 1;      // la seconda metà della targa non si legge
      c.fillStyle = '#2A2E36'; c.beginPath(); c.ellipse(w * 0.2, h * 0.56, 12, 30, 0, 0, 7); c.fill();          // la sagoma col cappotto, piegata sul bagagliaio
      c.restore();
      if (zoom > 0.02) { c.strokeStyle = `rgba(255,214,70,${Math.min(1, zoom * 3)})`; c.lineWidth = 4; const bw = 170 + 40 * (1 - zoom), bh = 70; c.strokeRect(w * 0.42 - bw / 2, h * 0.64 - bh / 2, bw, bh); }
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, h - 34, w, 34); c.fillStyle = '#E8EDF5'; c.font = '600 18px UI'; c.textAlign = 'left'; c.fillText('VID_0247.mp4   00:09 / 00:12', 14, h - 11);
      c.fillStyle = '#E04A3A'; c.fillRect(w - 120, h - 26, 90 * 0.75, 6); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(w - 120 + 90 * 0.75, h - 26, 90 * 0.25, 6);
    } else if (stato === 'riva') {
      c.fillStyle = '#E9EEF4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E3A6E'; c.fillRect(0, 0, w, 48); c.fillStyle = '#fff'; c.font = '700 22px Display'; c.textAlign = 'left'; c.fillText('INTERROGAZIONE VEICOLO', 18, 32);
      const righe = [['Targa', 'ER 527 KD  (parziale: ER 52_)'], ['Modello', 'berlina, colore grigio'], ['Intestatario', 'RIVA DARIO'], ['Nato il', '14/03/1978'], ['Professione', 'ISPETTORE — POLIZIA DI STATO']];
      const fw = foto ? 168 : 0;      // (episodio 3) a destra la foto tessera dell'intestatario: le righe si stringono
      righe.forEach(([k, v], i) => { const y = 92 + i * 56; if (i >= 2) { c.fillStyle = i === 4 && Math.floor(t * 2) % 2 ? '#FFE680' : '#FFF4C2'; c.fillRect(10, y - 30, w - 20 - fw, 44); }
        c.fillStyle = '#5A6678'; c.font = `600 ${foto ? 16 : 18}px UI`; c.fillText(k, foto ? 18 : 24, y); c.fillStyle = '#0E1420'; c.font = `700 ${foto ? 19 : 22}px Display`; c.fillText(v, foto ? 128 : 190, y); });
      if (foto) { const fx = w - 156, fy = 66, pw = 142, ph = 176; c.fillStyle = '#B9C4D2'; c.fillRect(fx - 5, fy - 5, pw + 10, ph + 10); c.drawImage(foto, fx, fy, pw, ph);
        c.fillStyle = '#5A6678'; c.font = '600 14px UI'; c.textAlign = 'center'; c.fillText('FOTO TESSERA', fx + pw / 2, fy + ph + 24); c.textAlign = 'left'; }
    }
    c.restore(); scT.needsUpdate = true;
  }
  disegna('video', 0, 0);
  const tmp = V(0, 0, 0);
  return { scene, camera: cam, bloom: 0, MA, T,
    update(t, u, o = {}) {
      G.lookFrom(cam, o.cam || [1.6, 1.6, 2.0], o.look || [0, 1.1, -0.4], o.roll || 0); cam.fov = o.fov || 40; cam.updateProjectionMatrix(); L.segui(cam, o.look || [0, 1.1, -0.4]);
      L.A.intensity = (o.ambiente ?? 0.32) * Math.PI; L.F.intensity = (o.fronte ?? 0.18) * Math.PI;
      disegna(o.schermo || 'video', M.clamp(o.zoom || 0), t, o.foto || null); LS.intensity = (o.schermo === 'riva' ? 1.5 : 0.9) * (o.luceSchermo ?? 1);
      gocce.material.map.offset.y = (t * 0.35) % 1;
      const ore = 3 + 41 / 60 + t / 3600; lancette[0].rotation.z = -((ore % 12) / 12) * Math.PI * 2; lancette[1].rotation.z = -((ore * 60) % 60 / 60) * Math.PI * 2; lancette[2].rotation.z = -Math.floor((t * 1) % 60) / 60 * Math.PI * 2;
      MA.group.visible = !!o.mar; if (o.mar) MA.pose(o.mar);
      T.group.visible = !!o.tu; if (o.tu) T.pose(o.tu);
    } };
}
