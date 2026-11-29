// «Il testimone», episodio 3 («Senza sirene») — sotto il ponte, sulla strada lungo il fiume, di notte: l'impalcato di cemento sopra, i piloni, la
// pioggia che cade ai due lati e gocciola dai bordi, l'asfalto bagnato, il lampione arancione, il fiume nero coi riflessi della città dall'altra parte.
// Al riparo la macchina grigia (nel bagagliaio c'è Elena) e lui, in piedi accanto al bagagliaio, col telefono della signora Ada all'orecchio e
// l'accendino nell'altra mano. Si vede tutto l'ambiente (l'utente: «voglio che si veda meglio l'ambiente circostante»).
// ponteSet() → { scene, camera, R (l'ispettore), auto, update(t, u, o) }   o: { cam, look, fov, roll, riva: posa, telefono 0..1, fiamma 0..1, pioggia, ambiente, fronte }
import * as G from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { THREE, V, rnd, tex, mat, piatto as basic, sfera, add, tra, luci, ombre, alone } from './stile.js';
import { ispettore, telefono, testimone } from './adulti.js';
import { auto, targa } from './auto_mesh.js';

export const PONTE = { DX: 4.6, DY: 6.2, AUTO: [0.6, 0, 0.2], RIVA: [-2.35, 0, 0.75] };
const macchia = (col, op = 1) => new THREE.MeshBasicMaterial({ map: alone(), color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
// opz.ep4 (episodio 4, «Ospite»): ci sei anche tu (o.tu) e lui ha il taser nella destra (o.taser 0..1; o.scarica 0..1 = l'arco azzurro tra le punte)
export function ponteSet(opz = {}) {
  const r = rnd(919), scene = new THREE.Scene(); scene.background = new THREE.Color('#070B14'); scene.fog = new THREE.Fog('#070B14', 25, 95);
  const cam = G.camera(40, 0.05, 200); scene.add(cam);
  const amb = new THREE.Group(); scene.add(amb);
  const { DX, DY } = PONTE;
  // ---------------------------------------------------------------- la strada lungo il fiume: asfalto bagnato con le pozze, il cordolo, la scarpata di cemento
  const asf = tex(1024, 512, (c, w, h) => { c.fillStyle = '#23272E'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '120,128,140' : '0,0,0'},${r(0.04, 0.12)})`; c.fillRect(r() * w, r() * h, r(1, 3), r(1, 3)); }
    c.strokeStyle = 'rgba(220,214,190,0.5)'; c.lineWidth = 5; c.setLineDash([60, 50]); c.beginPath(); c.moveTo(0, h * 0.5); c.lineTo(w, h * 0.5); c.stroke(); c.setLineDash([]); });
  const strada = add(amb, new THREE.PlaneGeometry(60, 7), new THREE.MeshPhongMaterial({ map: asf, specular: '#5A6A84', shininess: 60 }), V(0, 0, 0)); strada.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 9; i++) { const p = add(amb, new THREE.CircleGeometry(1, 24), new THREE.MeshPhongMaterial({ color: '#141821', specular: '#9AB0D8', shininess: 120, transparent: true, opacity: 0.75 }), V(r(-14, 14), 0.004, r(-2.5, 2.5)), [r(0.6, 1.6), r(0.3, 0.7), 1]); p.rotation.x = -Math.PI / 2; }
  add(amb, new THREE.BoxGeometry(60, 0.18, 0.3), mat('#6A6D72'), V(0, 0.09, 3.6));
  const scarp = add(amb, new THREE.PlaneGeometry(60, 3.2), mat('#3E4148'), V(0, -0.6, 5.0)); scarp.rotation.x = -Math.PI / 2 + 0.4;
  add(amb, new THREE.PlaneGeometry(60, 6), mat('#2C2F35'), V(0, 3.0, -3.6)).rotation.y = 0;                                   // il muro di contenimento dietro la strada
  // ---------------------------------------------------------------- il fiume: acqua nera che luccica, i riflessi lunghi delle luci dell'altra riva
  const acqua = add(scene, new THREE.PlaneGeometry(160, 70), new THREE.MeshPhongMaterial({ color: '#0A111C', specular: '#6F86B0', shininess: 140 }), V(0, -1.25, 41)); acqua.rotation.x = -Math.PI / 2;
  const rifl = [];
  // l'altra riva: palazzi scuri con le finestre accese, lampioni, il riflesso nell'acqua
  for (let i = 0; i < 34; i++) { const x = -60 + i * 3.6 + r(-1, 1), w = r(2.4, 3.4), hh = r(6, 22);
    const pal = add(scene, new THREE.BoxGeometry(w, hh, 2), mat('#141A24'), V(x, hh / 2 - 1, 76 + r(0, 6)));
    const nf = Math.floor(hh / 1.6); for (let j = 0; j < nf; j++) for (let k = 0; k < 2; k++) if (r() < 0.32) add(scene, new THREE.PlaneGeometry(0.5, 0.7), basic(r() < 0.8 ? '#FFC98A' : '#BFD6FF'), V(x - w / 4 + k * w / 2, j * 1.6 + 0.5, pal.position.z - 1.01)).rotation.y = Math.PI;
    if (i % 3 === 0) { const s = new THREE.Sprite(macchia('#FFB060', 0.9)); s.position.set(x, 3.2, 73); s.scale.set(1.6, 1.6, 1); scene.add(s);
      const rf = add(scene, new THREE.PlaneGeometry(0.5, 9), new THREE.MeshBasicMaterial({ map: alone(), color: '#FFB060', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), V(x, -1.22, 66)); rf.rotation.x = -Math.PI / 2; rifl.push(rf); } }
  // ---------------------------------------------------------------- il ponte: l'impalcato, le travi sotto, i piloni, le gocce che cadono dai bordi
  const cls = mat(0xffffff, { map: tex(256, 256, (c, w, h) => { c.fillStyle = '#7E7E78'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '40,40,38' : '160,158,150'},${r(0.05, 0.2)})`; c.fillRect(r() * w, r() * h, r(1, 4), r(1, 4)); }
    for (let i = 0; i < 10; i++) { const x = r() * w, g = c.createLinearGradient(x, 0, x + 10, h); g.addColorStop(0, 'rgba(40,36,30,0.35)'); g.addColorStop(1, 'rgba(40,36,30,0)'); c.fillStyle = g; c.fillRect(x, 0, r(4, 14), h); } }, [2, 2]) });
  add(amb, new THREE.BoxGeometry(2 * DX, 1.1, 120), cls, V(0, DY + 0.55, 30));
  for (const x of [-DX + 0.6, -1.4, 1.4, DX - 0.6]) add(amb, new THREE.BoxGeometry(0.5, 0.7, 120), cls, V(x, DY - 0.35, 30));
  for (const [x, z] of [[-DX + 0.9, -3.0], [DX - 0.9, -3.0], [-DX + 0.9, 9], [DX - 0.9, 9]]) add(amb, new THREE.BoxGeometry(1.4, DY + 1.3, 1.6), cls, V(x, (DY - 1.3) / 2, z));
  // il lampione arancione sulla strada, fuori dal ponte; la plafoniera fredda attaccata al pilone
  const LPX = -10.5;
  tra(amb, V(LPX, 0, -2.9), V(LPX, 5.2, -2.9), 0.07, 0.09, mat('#2A2E35')); tra(amb, V(LPX, 5.2, -2.9), V(LPX + 1.2, 5.4, -2.2), 0.05, 0.05, mat('#2A2E35'));
  add(scene, new THREE.BoxGeometry(0.5, 0.1, 0.25), basic('#FFD49A'), V(LPX + 1.25, 5.33, -2.15));
  const alL = new THREE.Sprite(macchia('#FFB25A', 0.9)); alL.position.set(LPX + 1.25, 5.25, -2.15); alL.scale.set(3.2, 3.2, 1); scene.add(alL);
  const SL = new THREE.SpotLight('#FFB466', 26, 22, 0.8, 0.7, 1.0); SL.position.set(LPX + 1.25, 5.2, -2.15); SL.target.position.set(LPX + 3, 0, 0.5); scene.add(SL, SL.target);
  SL.castShadow = true; SL.shadow.mapSize.set(1024, 1024); SL.shadow.camera.near = 1; SL.shadow.camera.far = 22; SL.shadow.bias = -0.001;
  add(amb, new THREE.BoxGeometry(0.7, 0.08, 0.12), basic('#DDE8FF'), V(-DX + 0.9, 3.4, -2.15));
  const NE = new THREE.PointLight('#C9D8FF', 3, 12, 1.3); NE.position.set(-DX + 0.9, 3.3, -1.8); scene.add(NE);
  const alN = new THREE.Sprite(macchia('#AFC6FF', 0.5)); alN.position.set(-DX + 0.9, 3.4, -2.0); alN.scale.set(1.4, 1.4, 1); scene.add(alN);
  // ---------------------------------------------------------------- la pioggia: righe nello spazio fuori dal ponte, gocce che cadono dai bordi
  const NP = 1300, pg = new THREE.BufferGeometry(), pp = new Float32Array(NP * 6), pv = [];
  for (let i = 0; i < NP; i++) { let x; do { x = r(-24, 24); } while (Math.abs(x) < DX + 0.1); pv.push([x, r(0, 12), r(-3, 14), r(7, 10)]); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const righe = new THREE.LineSegments(pg, new THREE.LineBasicMaterial({ color: '#9FB3D6', transparent: true, opacity: 0.38 })); scene.add(righe);
  const ND = 90, dg = new THREE.BufferGeometry(), dp = new Float32Array(ND * 6), dv = [];
  for (let i = 0; i < ND; i++) dv.push([(r() < 0.5 ? -1 : 1) * (DX + 0.05), r(-3, 12), r(0, 1), r(4, 6)]);
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const gocce = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: '#C8D6EE', transparent: true, opacity: 0.6 })); scene.add(gocce);
  // ---------------------------------------------------------------- la macchina grigia e lui
  const A = auto('#4B5058'); A.group.position.set(...PONTE.AUTO); A.group.rotation.y = Math.PI / 2; scene.add(A.group); targa(A.group);
  ombre(amb, { fa: true, riceve: true });
  const L = luci(scene, { amb: 0.26, fronte: 0.14, alto: 0, colore: 0x9fb2d8, ombre: false });
  const R = ispettore(); scene.add(R.group); ombre(R.group, { fa: true, riceve: false });
  const tel = telefono(R, 'AR', '#0A0C10', 0, '#3A3F48');                          // il telefono della signora Ada (lucido, perché si veda all'orecchio)
  // l'accendino nella destra (AL): un corpo di metallo, lo sportellino aperto, la fiamma che trema e la sua luce sulla faccia
  // (l'accendino sta nel mondo, dritto, e segue il pugno: nel pugno chiuso esce dal lato del pollice. pugnoAcc = dove, nella mano: x verso il pollice,
  //  y verso il polso (le dita sono a -y), z verso il dorso)
  const acc = new THREE.Group(); scene.add(acc); const pugnoAcc = V(0.012, -0.06, -0.03);
  add(acc, new THREE.BoxGeometry(0.022, 0.036, 0.012), new THREE.MeshPhongMaterial({ color: '#B9BEC6', specular: '#FFFFFF', shininess: 90 }), V(0, 0, 0));
  const sport = add(acc, new THREE.BoxGeometry(0.022, 0.014, 0.012), new THREE.MeshPhongMaterial({ color: '#B9BEC6', specular: '#FFFFFF', shininess: 90 }), V(0.0, 0.026, -0.008)); sport.rotation.x = -1.2;
  const fiamma = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#FFB347', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fiamma.position.set(0, 0.04, 0); fiamma.scale.set(0.035, 0.07, 1); acc.add(fiamma);
  const nucleo = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#FFF4D0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); nucleo.position.set(0, 0.034, 0); nucleo.scale.set(0.015, 0.03, 1); acc.add(nucleo);
  const LF = new THREE.PointLight('#FFA040', 0, 1.6, 1.8); scene.add(LF);
  const tmp = V(0, 0, 0);
  let T = null, TZ = null, arco = null, ap = null, LZ = null, bagl = null, LB = null; const _qz = new THREE.Quaternion(), _giu = V(0, -1, 0);
  if (opz.ep4) {
    T = testimone(); scene.add(T.group); ombre(T.group, { fa: true, riceve: false });
    // il taser: corpo nero lungo le nocche (verso -y nella mano), la fascia gialla davanti, le due punte; l'arco è una linea spezzata che cambia a ogni fotogramma
    TZ = new THREE.Group(); scene.add(TZ); const nero = new THREE.MeshPhongMaterial({ color: '#1A1B1E', specular: '#5A5F68', shininess: 40 }), punta = new THREE.MeshPhongMaterial({ color: '#C9CDD4', specular: '#FFFFFF', shininess: 90 });
    add(TZ, new THREE.BoxGeometry(0.034, 0.15, 0.044), nero, V(0, -0.075, 0)); add(TZ, new THREE.BoxGeometry(0.035, 0.022, 0.045), mat('#E8C020'), V(0, -0.14, 0));
    for (const s of [-1, 1]) tra(TZ, V(s * 0.011, -0.151, 0.0), V(s * 0.011, -0.166, 0.0), 0.0022, 0.0022, punta);
    ap = new Float32Array(12 * 3); const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3));
    arco = new THREE.Line(ag, new THREE.LineBasicMaterial({ color: '#DDEBFF', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })); TZ.add(arco);
    bagl = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone(), color: '#8FB8FF', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); bagl.position.set(0, -0.168, 0); TZ.add(bagl);
    LZ = new THREE.PointLight('#9FC4FF', 0, 2.2, 1.6); scene.add(LZ);
    // il bagagliaio (29/11 sera, l'utente: «rendi la parte iniziale più paurosa»): lo apri e dentro non c'è più nessuno. Una scarpa nera di Elena col
    // tacco a spillo, dritta ma storta, e una strisciata di sangue rappreso sul fondo; la lucina gialla del bagagliaio che si accende quando si apre.
    // Tutto nello spazio dell'auto (lunga lungo z, la coda a -z: il fondo del bagagliaio è a y 0,5, tra z -1,3 e -2,02, largo ±0,7)
    const vernice = new THREE.MeshPhongMaterial({ color: '#141418', specular: '#3C3F46', shininess: 34, side: THREE.DoubleSide });
    const scarpa = new THREE.Group(); scarpa.position.set(0.12, 0.541, -1.6); scarpa.rotation.set(0, Math.PI / 2 + 0.3, Math.PI / 2); A.group.add(scarpa);   // coricata su un fianco: dall'alto si vede il profilo come in una foto (suola in basso, tacco in giù, punta a sinistra)
    const suolaY = (u) => 0.075 * Math.pow(1 - Math.min(1, u / 0.62), 1.6);
    { const N = 40, Mj = 24, pos = [], idx = [];                                       // una superficie sola: suola, punta chiusa, fianchi, il tallone alto; aperta sopra dove entra il piede
      for (let i = 0; i <= N; i++) { const u = i / N, L = 0.235 * u, w = 0.036 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.95)) + 0.006, suola = suolaY(u),
          alto = 0.05 * (1 - 0.65 * u) + 0.012, chiude = M.clamp((u - 0.58) / 0.16), ap = Math.PI * (0.58 + 0.42 * chiude);
        for (let j = 0; j <= Mj; j++) { const a2 = -ap + (2 * ap * j) / Mj, x = w * Math.sin(a2), y = suola + alto * (0.5 - 0.5 * Math.cos(a2)) * (u > 0.85 ? 1 - (u - 0.85) / 0.25 : 1); pos.push(x, y, L - 0.11); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < Mj; j++) { const a2 = i * (Mj + 1) + j, b2 = a2 + Mj + 1; idx.push(a2, b2, a2 + 1, a2 + 1, b2, b2 + 1); }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); scarpa.add(new THREE.Mesh(g2, vernice));
      tra(scarpa, V(0, 0.072, -0.1), V(0, 0.0, -0.105), 0.008, 0.004, vernice); }        // il tacco a spillo
    { const N = 24, pos = [], idx = [];                                                // la soletta chiara dentro (si vede dall'apertura): segue la suola
      for (let i = 0; i <= N; i++) { const u = i / N, w = (0.03 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.95)) + 0.004), y = suolaY(u) + 0.005, z = 0.235 * u - 0.11; pos.push(-w, y, z, w, y, z); }
      for (let i = 0; i < N; i++) { const a2 = i * 2; idx.push(a2, a2 + 2, a2 + 1, a2 + 1, a2 + 2, a2 + 3); }
      const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g3.setIndex(idx); g3.computeVertexNormals(); scarpa.add(new THREE.Mesh(g3, mat('#C9B394', { side: THREE.DoubleSide }))); }
    // la moquette sul fondo del bagagliaio: grigio scuro a fibre, così il fondo si stacca dalle pareti
    const moq = add(A.group, new THREE.PlaneGeometry(1.34, 0.66), mat(0xffffff, { map: tex(512, 256, (c, w, h) => { const q = rnd(31); c.fillStyle = '#34353A'; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 9000; k++) { const v = q() < 0.5 ? q(70, 95) : q(18, 30); c.fillStyle = `rgba(${v},${v},${v + 4},${q(0.25, 0.6)})`; c.fillRect(q() * w, q() * h, q(1, 2.5), q(1, 2.5)); } }) }), V(0, 0.503, -1.66));
    moq.rotation.x = -Math.PI / 2;
    // il sangue rappreso (rosso bruno, scuro): una pozza irregolare dove stava la testa, e da lì strisciate sottili che si assottigliano verso
    // l'apertura (l'hanno trascinata fuori); qualche goccia. Niente forme regolari.
    const sangue = add(A.group, new THREE.PlaneGeometry(0.5, 0.24), new THREE.MeshLambertMaterial({ map: tex(400, 192, (c, w, h) => { const q = rnd(77); c.clearRect(0, 0, w, h); c.lineCap = 'round';
      const pozza = (x, y, r, a) => { const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, `rgba(40,5,6,${a})`); g.addColorStop(0.7, `rgba(52,8,8,${a * 0.85})`); g.addColorStop(1, 'rgba(60,10,9,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      for (let k = 0; k < 14; k++) pozza(q(22, 78), 96 + q(-22, 22), q(10, 30), q(0.55, 0.9));
      for (let k = 0; k < 34; k++) { const y0 = 96 + q(-26, 26), x0 = q(40, 80), x1 = q(200, 390), y1 = y0 + q(-16, 16), n = 18;
        for (let i2 = 0; i2 < n; i2++) { const u0 = i2 / n, u1 = (i2 + 1) / n, xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = y0 + (y1 - y0) * u0 + 3 * Math.sin(u0 * 9 + k), yb = y0 + (y1 - y0) * u1 + 3 * Math.sin(u1 * 9 + k);
          c.strokeStyle = `rgba(${q(46, 66)},${q(6, 10)},${q(6, 9)},${(0.5 - 0.45 * u0) * q(0.6, 1)})`; c.lineWidth = q(1.5, 6) * (1 - 0.6 * u0); c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, yb); c.stroke(); } }
      for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(44,6,7,${q(0.6, 0.85)})`; c.beginPath(); c.ellipse(q(90, 330), q(30, 165), q(1.5, 4), q(1, 3), q(0, 3), 0, 7); c.fill(); } }), color: '#8A7070', transparent: true, depthWrite: false }), V(-0.16, 0.506, -1.7));      // (color: più scuro e spento sotto la lucina gialla, rosso bruno e non vernice)
    sangue.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.12);                        // trascinata per il lungo: dal fondo (la pozza) verso l'apertura
    LB = new THREE.PointLight('#FFD9A0', 0, 1.6, 1.6); LB.position.set(0, 0.86, -1.42); A.group.add(LB);
  }
  return { scene, camera: cam, bloom: 0, R, auto: A, T: () => T,
    update(t, u, o = {}) {
      G.lookFrom(cam, o.cam || [-7, 1.6, -1.5], o.look || [0, 1.0, 4], o.roll || 0); cam.fov = o.fov || 40; cam.updateProjectionMatrix(); L.segui(cam, o.look || [0, 1.0, 4]);
      L.A.intensity = (o.ambiente ?? 0.26) * Math.PI; L.F.intensity = (o.fronte ?? 0.14) * Math.PI;
      const kp = o.pioggia ?? 1;
      for (let i = 0; i < NP; i++) { const [x, y0, z, v] = pv[i], y = ((y0 - t * v) % 12 + 12) % 12, k = i * 6; pp[k] = x; pp[k + 1] = y; pp[k + 2] = z; pp[k + 3] = x - 0.02; pp[k + 4] = y + 0.45; pp[k + 5] = z; }
      pg.attributes.position.needsUpdate = true; righe.material.opacity = 0.38 * kp;
      for (let i = 0; i < ND; i++) { const [x, z0, ph, v] = dv[i], y = DY - (((t + ph) * v) % DY), k = i * 6; dp[k] = x; dp[k + 1] = y; dp[k + 2] = z0; dp[k + 3] = x; dp[k + 4] = y + 0.3; dp[k + 5] = z0; }
      dg.attributes.position.needsUpdate = true;
      rifl.forEach((m, i) => { m.material.opacity = 0.3 + 0.08 * Math.sin(t * 1.7 + i); });
      tel.g.visible = (o.telefono ?? 1) > 0;
      // (tu prima di lui: il taser può andare a cercare il tuo collo)
      if (T) { T.group.visible = !!o.tu; if (o.tu) T.pose(o.tu); }
      // il taser come una sbarra del mondo (base b, le punte verso dir) che la sua destra stringe davvero (prese.js: le dita chiuse attorno);
      // con `collo` (un punto nella testa tua) le punte vanno lì, meno `gap` metri
      let rv = o.riva || { pos: PONTE.RIVA, yaw: 0 }, barra = null;
      if (o.taserBarra && TZ) { const tb = o.taserBarra, d = V(...tb.dir).normalize(); let b;
        if (tb.collo && T) { T.group.updateMatrixWorld(true); b = T.head.localToWorld(V(...tb.collo)).addScaledVector(d, -(0.166 + (tb.gap || 0))); } else b = V(...tb.b);
        barra = { b, d }; const pa = b.clone().addScaledVector(d, 0.12), pb = b.clone().addScaledVector(d, 0.025);
        rv = { ...rv, armL: { ...(rv.armL || {}), sbarra: { a: [pa.x, pa.y, pa.z], b: [pb.x, pb.y, pb.z], r: 0.02, ...(tb.presa || {}) } } };
        if (o.debugTaser) console.error('TASER b', b.toArray().map((x) => x.toFixed(3)).join(','), 'testa', T ? T.head.getWorldPosition(V(0, 0, 0)).toArray().map((x) => x.toFixed(3)).join(',') : '-'); }
      R.pose(rv);
      if (barra && o.debugTaser) { R.group.updateMatrixWorld(true); const h = R.AL.gH.getWorldPosition(V(0, 0, 0)), pm = barra.b.clone().addScaledVector(barra.d, 0.07); console.error('MANO', h.toArray().map((x) => x.toFixed(3)).join(','), 'presa', pm.toArray().map((x) => x.toFixed(3)).join(','), 'dist', h.distanceTo(pm).toFixed(3)); }
      const kf = M.clamp(o.fiamma || 0); acc.visible = (o.accendino ?? 0) > 0 || kf > 0; sport.rotation.x = kf > 0 ? -1.9 : -0.05;
      const tr = 1 + 0.18 * Math.sin(t * 23) * Math.sin(t * 9.1); fiamma.visible = nucleo.visible = kf > 0.01; fiamma.scale.set(0.035 * kf, 0.075 * kf * tr, 1); nucleo.scale.set(0.015 * kf, 0.03 * kf * tr, 1);
      R.group.updateMatrixWorld(true); acc.position.copy(R.AL.gH.localToWorld(tmp.copy(o.pugnoAcc ? V(...o.pugnoAcc) : pugnoAcc))); acc.position.y += 0.025; acc.rotation.set(0, o.accYaw ?? 0, 0); acc.updateMatrixWorld(true);
      fiamma.getWorldPosition(tmp); LF.position.copy(tmp); LF.position.y += 0.02; LF.intensity = (o.luceFiamma ?? 0.9) * kf * tr; LF.visible = kf > 0.01;
      A.cofano(o.cofano || 0); if (LB) LB.intensity = 1.4 * M.clamp(o.luceBaule ?? 0);
      { const fk = o.sfarfalla ? (M.hash01(Math.floor(t * 13), 7) < 0.3 ? 0.12 : M.hash01(Math.floor(t * 31), 9) < 0.15 ? 0.5 : 1) : 1; NE.intensity = 3 * fk * (o.neon ?? 1); alN.material.opacity = 0.5 * fk * (o.neon ?? 1); }
      if (T) {
        const kz = M.clamp(o.taser ?? 0), ks = M.clamp(o.scarica ?? 0); TZ.visible = kz > 0;
        if (kz > 0 && barra) { TZ.position.copy(barra.b); TZ.quaternion.setFromUnitVectors(_giu, barra.d); }
        else if (kz > 0) { R.AL.gH.updateMatrixWorld(true); TZ.position.copy(R.AL.gH.localToWorld(tmp.set(...(o.pugnoTaser || [0.022, -0.035, -0.012])))); TZ.quaternion.copy(R.AL.gH.getWorldQuaternion(_qz)); }
        const f = Math.floor(t * 30); arco.visible = bagl.visible = ks > 0.01 && kz > 0;
        for (let i = 0; i < 12; i++) { const k = i / 11, x = -0.011 + 0.022 * k, j = i === 0 || i === 11 ? 0 : 1; ap[i * 3] = x; ap[i * 3 + 1] = -0.168 - 0.004 * j * M.hash01(f, i * 3 + 1); ap[i * 3 + 2] = 0.006 * j * (M.hash01(f, i * 3 + 2) - 0.5); }
        arco.geometry.attributes.position.needsUpdate = true; const fl = 0.6 + 0.4 * M.hash01(f, 99); bagl.scale.setScalar(0.07 * ks * fl); bagl.material.opacity = ks;
        if (arco.visible) bagl.getWorldPosition(LZ.position); LZ.intensity = (o.luceScarica ?? 2.2) * ks * fl * (kz > 0 ? 1 : 0); }
    } };
}
