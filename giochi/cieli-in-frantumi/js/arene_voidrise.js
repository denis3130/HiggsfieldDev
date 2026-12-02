// Arene di Voidrise per «Cieli in frantumi»: la Cascata e le Rovine, rifatte in 3D dai disegni di Denis
// (le arene del suo altro gioco). Stesso stile di arene.js: cel shading coi materiali di stile.js, colori pieni,
// contorni solo sulle cose vicine importanti, niente texture esterne (tutto disegnato su canvas o negli shader),
// niente ombre in tempo reale, cose ripetute in InstancedMesh, pezzi statici uniti in poche geometrie.
//
// Coordinate come in arene.js: piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// la camera guarda verso -z da z ≈ 7…17. Il fondale sta da z ≈ -6 in giù; davanti solo cose basse ai lati.
//
// Le cose grandi del fondale (cascata, rupi, archi, montagna) sono messe dove cadono nel disegno guardandole con la
// camera di riferimento delle miniature (z 14, y 3.5, fov 40, guarda (0, 2.5, 0)): i loro profili sono scritti in
// pixel del disegno (1672×941) e trasformati in punti del mondo alla profondità giusta (dalDisegno).
import { THREE, toon, materialeContorno, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';

const { matrice, pezzo, unisci, texturaCanvas, creaCielo, GLSL_RUMORE, clamp } = KIT;
const PI = Math.PI;
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

// ---------------------------------------------------------------------------------------------
// Inquadratura dei disegni
// ---------------------------------------------------------------------------------------------
// Camera di riferimento (quella di miniatura() in arene.js) e formato dei disegni.
const RIF = (() => {
  const W = 1672, H = 941, pos = new THREE.Vector3(0, 3.5, 14);
  const f = new THREE.Vector3(0, 2.5, 0).sub(pos).normalize();
  const r = new THREE.Vector3(-f.z, 0, f.x).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  return { W, H, pos, f, r, u, t: Math.tan(THREE.MathUtils.degToRad(20)) };
})();

// Punto del mondo alla profondità z che la camera di riferimento vede nel pixel (px, py) del disegno.
// schiaccia(py): il nostro pavimento sale più in alto sullo schermo che nel disegno (la camera di gioco sta più in
// alto e il bordo dell'arena non può venire più avanti di z ≈ -6), quindi la parte bassa del disegno si accorcia un poco.
function dalDisegno(px, py, z, schiaccia) {
  const y = schiaccia ? schiaccia(py) : py;
  const nx = (px / RIF.W) * 2 - 1, ny = 1 - (y / RIF.H) * 2;
  const d = _p.copy(RIF.f).addScaledVector(RIF.r, nx * RIF.t * (RIF.W / RIF.H)).addScaledVector(RIF.u, ny * RIF.t);
  return new THREE.Vector3().copy(RIF.pos).addScaledVector(d, (z - RIF.pos.z) / d.z);
}

// Profilo morbido da punti [x, y] ordinati per x (interpolazione a coseno) con increspature leggere.
function profilo(punti, incresp = 0, seme = 0) {
  return (x) => {
    let i = 0;
    while (i < punti.length - 2 && x > punti[i + 1][0]) i++;
    const [xa, ya] = punti[i], [xb, yb] = punti[i + 1];
    const t = clamp((x - xa) / (xb - xa), 0, 1);
    const k = (1 - Math.cos(t * PI)) / 2;
    return ya + (yb - ya) * k + incresp * (Math.sin(x * 0.83 + seme) * 0.55 + Math.sin(x * 2.3 + seme * 1.7) * 0.3 + Math.sin(x * 5.1 + seme * 3.1) * 0.15);
  };
}
// Profilo scritto in pixel del disegno, portato alla profondità z.
function profiloDisegno(puntiPx, z, schiaccia, incresp = 0, seme = 0) {
  const pts = puntiPx.map(([px, py]) => { const v = dalDisegno(px, py, z, schiaccia); return [v.x, v.y]; });
  const f = profilo(pts, incresp, seme);
  f.x0 = pts[0][0]; f.x1 = pts[pts.length - 1][0];
  return f;
}

// ---------------------------------------------------------------------------------------------
// Utilità comuni
// ---------------------------------------------------------------------------------------------

// Uv «a scatola» in coordinate del mondo per una geometria unita non indicizzata: ogni triangolo prende il piano
// più vicino alla sua normale. scala = ripetizioni della texture per unità.
function uvScatola(geo, scala) {
  const p = geo.attributes.position, n = p.count;
  const uv = new Float32Array(n * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    nn.subVectors(b, a).cross(_s.subVectors(c, a));
    const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c;
      let u, w;
      if (ay >= ax && ay >= az) { u = v.x; w = v.z; } else if (ax >= az) { u = v.z; w = v.y; } else { u = v.x; w = v.y; }
      uv[(i + k) * 2] = u * scala; uv[(i + k) * 2 + 1] = w * scala;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Guscio per il contorno di una geometria unita: stesse posizioni, normali mediate per posizione. Spinto lungo
// queste normali (materialeContorno) resta chiuso agli spigoli invece di aprirsi faccia per faccia.
function guscioLiscio(geo) {
  const p = geo.attributes.position, nor = geo.attributes.normal;
  const chiave = (i) => `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`;
  const somme = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = chiave(i);
    let s = somme.get(k);
    if (!s) somme.set(k, (s = new THREE.Vector3()));
    s.x += nor.getX(i); s.y += nor.getY(i); s.z += nor.getZ(i);
  }
  const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    _p.copy(somme.get(chiave(i))).normalize();
    n[i * 3] = _p.x; n[i * 3 + 1] = _p.y; n[i * 3 + 2] = _p.z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', p);
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.computeBoundingSphere();
  return g;
}

// Colore per triangolo di una geometria non indicizzata: f(normale, centro) → THREE.Color.
function coloraFacce(geo, f) {
  const p = geo.attributes.position, n = p.count;
  const col = new Float32Array(n * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3(), centro = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    nn.subVectors(b, a).cross(_s.subVectors(c, a)).normalize();
    centro.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const k = f(nn, centro);
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = k.r; col[(i + j) * 3 + 1] = k.g; col[(i + j) * 3 + 2] = k.b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// Tempo condiviso negli shader: una sola uniform per arena, aggiornata in aggiorna().
const tempoArena = () => ({ value: 0 });
// Uniform della nebbia di three.js (copiate) più le nostre tenute per riferimento: UniformsUtils.merge le copierebbe
// tutte, e il tempo condiviso smetterebbe di arrivare agli shader.
const conNebbia = (extra) => Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), extra);

// ---------------------------------------------------------------------------------------------
// Texture disegnate su canvas
// ---------------------------------------------------------------------------------------------

// Un blocco di pietra consumato: poligono con gli spigoli scheggiati, bordo chiaro in alto, ombra in basso,
// macchie chiare e scure, qualche crepa. Disegnato in (x, y, w, h) del canvas.
function bloccoPietra(g, rnd, x, y, w, h, o) {
  const sc = o.scheggia;
  const pts = [
    [x + rnd() * sc, y + rnd() * sc], [x + w * (0.3 + rnd() * 0.4), y + rnd() * sc * 0.4], [x + w - rnd() * sc, y + rnd() * sc],
    [x + w - rnd() * sc * 0.4, y + h * (0.3 + rnd() * 0.4)], [x + w - rnd() * sc, y + h - rnd() * sc],
    [x + w * (0.3 + rnd() * 0.4), y + h - rnd() * sc * 0.4], [x + rnd() * sc, y + h - rnd() * sc], [x + rnd() * sc * 0.4, y + h * (0.3 + rnd() * 0.4)],
  ];
  if (rnd() < o.angoliRotti) {                         // un angolo mangiato
    const k = [0, 2, 4, 6][Math.floor(rnd() * 4)];
    const [px, py] = pts[k];
    const dx = (k === 0 || k === 6 ? 1 : -1) * (sc * 2 + rnd() * sc * 3), dy = (k < 4 ? 1 : -1) * (sc * 2 + rnd() * sc * 3);
    pts.splice(k, 1, [px + dx, py], [px + dx * 0.4, py + dy * 0.4], [px, py + dy]);
  }
  g.save();
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  g.closePath();
  g.fillStyle = o.base; g.fill();
  g.clip();
  for (let k = 0; k < o.macchie; k++) {
    const chiara = rnd() < 0.5;
    g.globalAlpha = 0.18 + rnd() * 0.3;
    g.fillStyle = chiara ? o.chiaro : o.scuro;
    const r = 1.5 + rnd() * o.dimMacchia;
    g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, r, r * (0.4 + rnd() * 0.5), rnd() * PI, 0, PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  for (let k = 0; k < o.puntini; k++) { g.fillStyle = rnd() < 0.6 ? o.scuro : o.chiaro; g.fillRect(x + rnd() * w, y + rnd() * h, 1.5, 1.5); }
  g.fillStyle = o.luce; g.fillRect(x, y, w, o.bordo); g.fillRect(x, y, o.bordo * 0.7, h);
  g.fillStyle = o.ombra; g.fillRect(x, y + h - o.bordo * 1.4, w, o.bordo * 1.4); g.fillRect(x + w - o.bordo, y, o.bordo, h);
  if (rnd() < o.crepe) {                               // crepa sottile che parte da un bordo
    g.strokeStyle = o.fuga; g.lineWidth = 1.4; g.globalAlpha = 0.8;
    let cx = x + rnd() * w, cy = y + (rnd() < 0.5 ? 2 : h - 2);
    g.beginPath(); g.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) { cx += (rnd() - 0.5) * w * 0.25; cy += (cy < y + h / 2 ? 1 : -1) * h * (0.08 + rnd() * 0.12); g.lineTo(cx, cy); }
    g.stroke(); g.globalAlpha = 1;
  }
  g.restore();
}

// File di blocchi sfalsati che si ripetono senza cuciture in x e in y.
function fileDiBlocchi(g, rnd, W, H, righe, larMin, larMax, o, perBlocco) {
  const h = H / righe;
  for (let r = 0; r < righe; r++) {
    const x0 = -rnd() * larMax;
    const blocchi = [];
    let x = x0;
    while (x < x0 + W - 1) {
      let w = larMin + rnd() * (larMax - larMin);
      if (x + w > x0 + W - larMin * 0.6) w = x0 + W - x;     // l'ultimo chiude esattamente la fila
      blocchi.push([x, w]);
      x += w;
    }
    for (const [bx, bw] of blocchi) {
      const seme = Math.floor(rnd() * 1e9);
      for (const sposta of [0, W]) {                          // ridisegnato spostato di W: la fila si chiude ad anello
        const r2 = casuale(seme);
        const oo = perBlocco ? perBlocco(r2, bx + sposta, r * h, bw, h) : o;
        bloccoPietra(g, r2, bx + sposta + o.fugaLarga / 2, r * h + o.fugaLarga / 2, bw - o.fugaLarga, h - o.fugaLarga, oo);
      }
    }
  }
}

// Pietra squadrata (colonne, archi, muri, lanterna): quasi bianca, il colore lo danno i vertici.
function texturaBlocchi(R, seme = 71) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(seme);
    const o = {
      fuga: '#8f8a94', fugaLarga: 3, scheggia: 3, angoliRotti: 0.35, macchie: 30, dimMacchia: 10, puntini: 30, crepe: 0.3, bordo: 3,
      base: '#ece8e2', chiaro: '#fffdf8', scuro: '#c9c3c4', luce: 'rgba(255,255,255,0.55)', ombra: 'rgba(120,110,125,0.32)',
    };
    g.fillStyle = o.fuga; g.fillRect(0, 0, W, W);
    fileDiBlocchi(g, rnd, W, W, 8, 95, 190, o, (r2) => {
      const t = 0.94 + r2() * 0.08;
      return { ...o, base: `rgb(${(236 * t) | 0},${(232 * t) | 0},${(226 * t * (0.98 + r2() * 0.04)) | 0})` };
    });
  }, { ripeti: true, anisotropia: 8 }));
}

// Pietra consumata senza blocchi (colonna, lanterna): chiazze chiare e scure, puntini, qualche crepa e scheggia.
// Quasi bianca; i giunti tra i rocchi li fa la geometria.
function texturaPietraLiscia(R, seme = 61) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(seme);
    g.fillStyle = '#efece7'; g.fillRect(0, 0, W, W);
    const chiazza = (x, y, r, colore, a) => {
      for (const dx of [0, -W, W]) for (const dy of [0, -W, W]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        gr.addColorStop(0, colore.replace('A', a)); gr.addColorStop(1, colore.replace('A', 0));
        g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y + dy, r, 0, PI * 2); g.fill();
      }
    };
    for (let i = 0; i < 46; i++) chiazza(rnd() * W, rnd() * W, 20 + rnd() * 70, rnd() < 0.55 ? 'rgba(178,170,172,A)' : 'rgba(255,253,248,A)', 0.25 + rnd() * 0.3);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(120,112,118,0.35)' : 'rgba(255,255,255,0.6)'; g.fillRect(rnd() * W, rnd() * W, 1 + rnd() * 2, 1 + rnd() * 2); }
    g.strokeStyle = 'rgba(96,88,98,0.55)'; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let x = rnd() * W, y = rnd() * W;
      g.lineWidth = 1 + rnd() * 1.6;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (rnd() - 0.5) * 34; y += 8 + rnd() * 20; g.lineTo(x, y); }
      g.stroke();
    }
    // scheggiature: piccoli spigoli più scuri con il bordo chiaro
    for (let i = 0; i < 12; i++) {
      const x = rnd() * W, y = rnd() * W, r = 6 + rnd() * 12;
      g.fillStyle = 'rgba(150,140,146,0.5)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r, y + r * 0.3); g.lineTo(x + r * 0.4, y + r); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r, y + r * 0.3); g.stroke();
    }
  }, { ripeti: true, anisotropia: 8 }));
}

// Venature della roccia: righe verticali chiare e scure su fondo quasi bianco (moltiplicano i colori dei vertici).
function texturaVenature(R, seme = 19) {
  return R(texturaCanvas(256, 256, (g, W) => {
    const rnd = casuale(seme);
    g.fillStyle = '#f2f0f4'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W, y = rnd() * W, l = 30 + rnd() * 140, scura = rnd() < 0.55;
      g.strokeStyle = scura ? 'rgba(60,64,110,0.3)' : 'rgba(255,255,255,0.5)';
      g.lineWidth = scura ? 1.5 + rnd() * 2.5 : 2 + rnd() * 4;
      for (const dx of [0, -W, W]) for (const dy of [0, -W, W]) {
        g.beginPath(); g.moveTo(x + dx, y + dy);
        g.bezierCurveTo(x + dx + (rnd() - 0.5) * 6, y + dy + l * 0.35, x + dx + (rnd() - 0.5) * 8, y + dy + l * 0.7, x + dx + (rnd() - 0.5) * 5, y + dy + l);
        g.stroke();
      }
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(80,80,120,0.14)' : 'rgba(255,255,255,0.35)'; g.fillRect(rnd() * W, rnd() * W, 2, 3 + rnd() * 6); }
  }, { ripeti: true, anisotropia: 4 }));
}

// Ciuffo a lobi (chioma, cespuglio): un cerchio con otto cerchietti sul bordo, aggiunto al percorso corrente.
function lobi(g, x, y, r, n = 8, giro = 0.3) {
  g.moveTo(x + r * 0.8, y); g.arc(x, y, r * 0.8, 0, PI * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + giro;
    const cx = x + Math.cos(a) * r * 0.66, cy = y + Math.sin(a) * r * 0.66;
    g.moveTo(cx + r * 0.36, cy); g.arc(cx, cy, r * 0.36, 0, PI * 2);
  }
}

// Disegna una sagoma fatta di ciuffi a toni di cel: il primo tono riempie la sagoma, gli altri (più piccoli e spostati
// verso la luce, in alto a sinistra) restano dentro. toni: [[colore, scala, spostamento], ...]
function ciuffiATono(g, ciuffi, toni) {
  toni.forEach(([colore, k, sp], i) => {
    g.globalCompositeOperation = i === 0 ? 'source-over' : 'source-atop';
    g.fillStyle = colore;
    g.beginPath();
    for (const [x, y, r, giro] of ciuffi) lobi(g, x - sp * r, y - sp * 1.25 * r, r * k, 8, giro);
    g.fill();
  });
  g.globalCompositeOperation = 'source-over';
}

// Atlante 2×2 di chiome (0 bosco largo, 1 albero tondo, 2 bordo di rupe che ricade, 3 cespugli bassi).
// Prima la massa a toni di cel (luce dall'alto a sinistra come nei disegni), poi i ciuffetti di foglie dentro la massa
// (ombra sotto, luce sopra). Neutro: ogni istanza lo tinge (più caldo al sole, più azzurro lontano o in ombra).
function texturaChiome(R, seme = 17) {
  const tex = texturaCanvas(1024, 512, (g) => {
    const rnd = casuale(seme);
    const toni = [['#1c4a4e', 1, 0], ['#3e7249', 0.92, 0.08], ['#7ca33f', 0.76, 0.2], ['#c4d254', 0.5, 0.36]];
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256;
      const grandi = [];
      if (k === 0) {                                     // macchia di bosco: una cupola larga di chiome tonde
        for (let i = 0; i < 9; i++) { const u = i / 8; grandi.push([ox + 52 + u * 408 + (rnd() - 0.5) * 18, oy + 200 - Math.sin(u * PI) * 86 - rnd() * 14, 40 + Math.sin(u * PI) * 22 + rnd() * 8, rnd() * 6]); }
        for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7; grandi.push([ox + 50 + u * 412, oy + 218 - rnd() * 16, 34 + rnd() * 8, rnd() * 6]); }
      } else if (k === 1) {                              // albero tondo
        grandi.push([ox + 256, oy + 112, 70, 0.3]);
        for (let i = 0; i < 8; i++) { const a = PI * (0.0 + (i / 7)); grandi.push([ox + 256 - Math.cos(a) * 128, oy + 190 - Math.sin(a) * 96, 40 + rnd() * 10, rnd() * 6]); }
        for (let i = 0; i < 4; i++) grandi.push([ox + 150 + rnd() * 212, oy + 210, 40, rnd() * 6]);
      } else if (k === 2) {                              // bordo di rupe che ricade: largo in alto, a punte sotto
        for (let i = 0; i < 8; i++) grandi.push([ox + 44 + (i / 7) * 424, oy + 72 + rnd() * 20, 40 + rnd() * 10, rnd() * 6]);
        for (let i = 0; i < 7; i++) grandi.push([ox + 70 + rnd() * 372, oy + 128 + rnd() * 50, 22 + rnd() * 16, rnd() * 6]);
        for (let i = 0; i < 5; i++) grandi.push([ox + 90 + rnd() * 332, oy + 196 + rnd() * 30, 12 + rnd() * 8, rnd() * 6]);
      } else {                                           // cespugli bassi
        for (let i = 0; i < 11; i++) grandi.push([ox + 34 + (i / 10) * 444 + (rnd() - 0.5) * 12, oy + 206 - rnd() * 30, 24 + rnd() * 14, rnd() * 6]);
      }
      g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 508, 252); g.clip();
      ciuffiATono(g, grandi, toni);
      // ciuffetti di foglie dentro la massa
      g.globalCompositeOperation = 'source-atop';
      const piccoli = [];
      for (let i = 0; i < 90; i++) {
        const [cx, cy, cr] = grandi[Math.floor(rnd() * grandi.length)];
        const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * cr * 0.85;
        piccoli.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, 8 + rnd() * 8, rnd() * 6]);
      }
      piccoli.sort((p, q) => p[1] - q[1]);
      for (const [x, y, r, giro] of piccoli) {
        g.fillStyle = 'rgba(14,44,40,0.2)'; g.beginPath(); lobi(g, x + r * 0.25, y + r * 0.32, r, 6, giro); g.fill();
        g.fillStyle = 'rgba(236,255,170,0.14)'; g.beginPath(); lobi(g, x - r * 0.18, y - r * 0.22, r * 0.66, 6, giro); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.restore();
    }
  }, { anisotropia: 4 });
  tex.premultiplyAlpha = true;
  return R(tex);
}

// Foglia d'edera: goccia appuntita a due toni (metà in luce), con la nervatura.
function fogliaEdera(g, x, y, s, ang, base, luce) {
  g.save();
  g.translate(x, y); g.rotate(ang);
  g.fillStyle = base;
  g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.95, -s * 0.2, 0, s * 0.75); g.quadraticCurveTo(-s * 0.95, -s * 0.2, 0, -s); g.fill();
  g.fillStyle = luce;
  g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(-s * 0.95, -s * 0.2, 0, s * 0.75); g.lineTo(0, -s); g.fill();
  g.restore();
}

// Atlante 2×2 d'edera: 0 tralcio che sale, 1 cespo, 2 tende che ricadono, 3 macchia a terra.
// fiori: aggiunge i fiorellini gialli dei disegni delle Rovine.
function texturaEdera(R, seme = 23, fiori = false) {
  const tex = texturaCanvas(512, 512, (g) => {
    const rnd = casuale(seme);
    const toniFoglie = [['#2f6a35', '#4f8f3a'], ['#4f8f3a', '#86b843'], ['#7fb23f', '#bcd95a'], ['#a9cf4c', '#e0f08a']];
    const foglia = (x, y, s, ang) => { const t = toniFoglie[Math.min(3, Math.floor(rnd() * 4.2))]; fogliaEdera(g, x, y, s, ang, t[0], t[1]); };
    const fiore = (x, y, s) => {
      g.fillStyle = '#c99a1e'; g.beginPath(); g.arc(x + 1, y + 1, s, 0, PI * 2); g.fill();
      g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(x, y, s * 0.92, 0, PI * 2); g.fill();
      g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.3, s * 0.4, 0, PI * 2); g.fill();
    };
    const tralcio = (pts) => {
      g.strokeStyle = '#3c5a2c'; g.lineWidth = 2.2; g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    };
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 256, oy = Math.floor(k / 2) * 256;
      g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 252, 252); g.clip();
      if (k === 0 || k === 2) {
        const fili = k === 0 ? 3 : 5;
        for (let f = 0; f < fili; f++) {
          const pts = [];
          let x = ox + 128 + (f - (fili - 1) / 2) * (k === 0 ? 34 : 44), y = k === 0 ? oy + 250 : oy + 6;
          for (let i = 0; i < 12; i++) { pts.push([x, y]); x += (rnd() - 0.5) * 16; y += (k === 0 ? -1 : 1) * (14 + rnd() * 9 - (k === 2 ? f % 2 * 4 : 0)); }
          tralcio(pts);
          pts.forEach(([x2, y2], i) => {
            const lungo = k === 2 ? 1 - i / 14 : 1;
            for (let j = 0; j < 3; j++) foglia(x2 + (rnd() - 0.5) * 26 * lungo, y2 + (rnd() - 0.5) * 12, (7 + rnd() * 6) * (0.7 + 0.3 * lungo), rnd() * PI * 2);
            if (fiori && rnd() < 0.35) fiore(x2 + (rnd() - 0.5) * 20, y2 + (rnd() - 0.5) * 10, 3.5 + rnd() * 2);
          });
        }
      } else {
        const cx = ox + 128, cy = oy + (k === 1 ? 140 : 200), rx = k === 1 ? 100 : 118, ry = k === 1 ? 96 : 46;
        for (let i = 0; i < (k === 1 ? 240 : 190); i++) {
          const a = rnd() * PI * 2, d = Math.sqrt(rnd());
          const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d + (k === 3 ? ry * 0.4 * (1 - d) : 0);
          foglia(x, y, 7 + rnd() * 7, rnd() * PI * 2);
        }
        if (fiori) for (let i = 0; i < 34; i++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * 0.9; fiore(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 3.5 + rnd() * 2.5); }
      }
      g.restore();
    }
  }, { anisotropia: 4 });
  tex.premultiplyAlpha = true;
  return R(tex);
}

// Atlante 2×2 di nuvole dei disegni: 0 cumulo alto, 1 cumulo largo, 2 fiocchi sparsi, 3 cirro.
// Tre toni (ombra azzurra, corpo, luce) con la luce dall'alto a sinistra e la base piatta dei cumuli.
function texturaNuvole(R, seme = 9) {
  const tex = texturaCanvas(1024, 512, (g) => {
    const rnd = casuale(seme);
    const toni = [['#9fb8e4', 1, 0], ['#dceafc', 0.94, 0.07], ['#f6faff', 0.8, 0.17], ['#ffffff', 0.55, 0.3]];
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256;
      const bolle = [];
      if (k === 0) {
        for (let i = 0; i < 9; i++) { const u = i / 8; bolle.push([ox + 70 + u * 372, oy + 196 - Math.sin(u * PI) * 70 - rnd() * 20, 30 + Math.sin(u * PI) * 40 + rnd() * 10, rnd() * 6]); }
        bolle.push([ox + 226, oy + 70, 46, 1], [ox + 290, oy + 82, 40, 2], [ox + 256, oy + 50, 30, 3]);
      } else if (k === 1) {
        for (let i = 0; i < 12; i++) { const u = i / 11; bolle.push([ox + 50 + u * 412, oy + 200 - Math.sin(u * PI) * 40 - rnd() * 26, 24 + Math.sin(u * PI) * 26 + rnd() * 10, rnd() * 6]); }
      } else if (k === 2) {
        for (let c = 0; c < 4; c++) {
          const cx = ox + 70 + c * 120 + rnd() * 30, cy = oy + 90 + rnd() * 110, s = 16 + rnd() * 18;
          for (let i = 0; i < 5; i++) bolle.push([cx + (i - 2) * s * 0.75, cy - Math.sin((i / 4) * PI) * s * 0.7, s * (0.6 + Math.sin((i / 4) * PI) * 0.5), rnd() * 6]);
        }
      } else {
        // cirro: strisce sottili e storte, tirate dal vento
        g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 508, 252); g.clip();
        for (let i = 0; i < 7; i++) {
          const cx = ox + 90 + rnd() * 330, cy = oy + 60 + i * 24 + rnd() * 10, lx = 70 + rnd() * 110, ly = 4 + rnd() * 6, ang = -0.22 + (rnd() - 0.5) * 0.1;
          g.fillStyle = 'rgba(176,200,240,0.85)'; g.beginPath(); g.ellipse(cx + 3, cy + 3, lx, ly, ang, 0, PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(cx, cy, lx * 0.92, ly * 0.8, ang, 0, PI * 2); g.fill();
        }
        g.restore();
        continue;
      }
      // sbuffetti sul bordo alto: la nuvola diventa gonfia come nei disegni
      const extra = [];
      for (const [x, y, r] of bolle) if (r > 22) for (let i = 0; i < 3; i++) { const a = PI * (1.1 + rnd() * 0.8); extra.push([x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * (0.22 + rnd() * 0.16), rnd() * 6]); }
      bolle.push(...extra);
      g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 508, 252); g.clip();
      // base piatta dei cumuli: si taglia tutto sotto la linea della base
      if (k < 2) { g.beginPath(); g.rect(ox, oy, 512, 222); g.clip(); }
      ciuffiATono(g, bolle, toni);
      g.restore();
    }
  }, { anisotropia: 2 });
  tex.premultiplyAlpha = true;
  return R(tex);
}

// ---------------------------------------------------------------------------------------------
// Pezzi animati e materiali comuni
// ---------------------------------------------------------------------------------------------

// Sagome dipinte su piani verso la camera (chiome, edera): atlante 2×2, tinta per istanza, nebbia,
// ritaglio con l'alfa (scrivono la profondità: nessun problema d'ordine). Base del piano in basso.
function creaSprite(R, tex, lista, nome, opzVelo = { colore: '#4f86c6' }) {
  lista = [...lista].sort((a, b) => b.z - a.z);                 // dalla più vicina: quelle dietro si scartano prima
  const geo = R(new THREE.PlaneGeometry(1, 1));
  geo.translate(0, 0.5, 0);
  const celle = new Float32Array(lista.length), veli = new Float32Array(lista.length);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: conNebbia({ uMappa: { value: null }, uVelo: { value: new THREE.Color(opzVelo.colore) } }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute float aCella; attribute float aVelo;
      varying vec2 vUv; varying vec3 vTinta; varying float vVelo;
      void main() {
        vVelo = aVelo;
        float cx = mod(aCella, 2.0), cy = floor(aCella / 2.0);
        vUv = vec2((uv.x + cx) * 0.5, uv.y * 0.5 + 0.5 - cy * 0.5);
        vTinta = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vTinta = instanceColor;
        #endif
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMappa; uniform vec3 uVelo;
      varying vec2 vUv; varying vec3 vTinta; varying float vVelo;
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(uMappa, vUv);
        if (t.a < 0.5) discard;
        gl_FragColor = vec4(mix(t.rgb / t.a * vTinta, uVelo * (0.75 + 0.5 * t.rgb / t.a), vVelo), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.DoubleSide, fog: true,
  }));
  mat.uniforms.uMappa.value = tex;
  const im = new THREE.InstancedMesh(geo, mat, lista.length);
  lista.forEach((s, i) => {
    im.setMatrixAt(i, matrice(s.x, s.y, s.z, 0, s.ry ?? 0, s.rz ?? 0, s.w * (s.specchio ? -1 : 1), s.h, 1));
    const t = s.tinta ?? [1, 1, 1];
    im.setColorAt(i, _c.setRGB(t[0], t[1], t[2]));
    celle[i] = s.cella ?? 0;
    veli[i] = s.velo ?? 0;
  });
  geo.setAttribute('aCella', new THREE.InstancedBufferAttribute(celle, 1));
  geo.setAttribute('aVelo', new THREE.InstancedBufferAttribute(veli, 1));
  im.name = nome;
  im.computeBoundingSphere();
  return im;
}

// Nuvole dei disegni: piani con l'atlante, una geometria sola; scorrono piano in x (dentro una fascia larga uLargo
// che si richiude) e ognuna ha la sua tinta (calde vicino al sole).
function creaNuvoleVR(R, opz) {
  const tex = texturaNuvole(R, opz.seme ?? 9);
  const pos = [], uv = [], centro = [], tinta = [], idx = [];
  for (const nv of opz.nuvole) {           // { x, y, z, w, h, k (cella), specchio, tinta: [r, g, b] }
    const u0 = (nv.k % 2) * 0.5, v1 = 1 - Math.floor(nv.k / 2) * 0.5, v0 = v1 - 0.5;
    const b = pos.length / 3, hw = nv.w / 2, hh = nv.h / 2;
    pos.push(nv.x - hw, nv.y - hh, nv.z, nv.x + hw, nv.y - hh, nv.z, nv.x + hw, nv.y + hh, nv.z, nv.x - hw, nv.y + hh, nv.z);
    const [ua, ub] = nv.specchio ? [u0 + 0.5, u0] : [u0, u0 + 0.5];
    uv.push(ua, v0, ub, v0, ub, v1, ua, v1);
    for (let i = 0; i < 4; i++) { centro.push(nv.x); tinta.push(...(nv.tinta ?? [1, 1, 1])); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aCentro', new THREE.Float32BufferAttribute(centro, 1));
  geo.setAttribute('aTinta', new THREE.Float32BufferAttribute(tinta, 3));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uMappa: { value: tex }, uTempo: opz.tempo, uVel: { value: opz.velocita ?? 1.5 }, uLargo: { value: opz.largo ?? 900 } },
    vertexShader: /* glsl */`
      uniform float uTempo, uVel, uLargo;
      attribute float aCentro; attribute vec3 aTinta;
      varying vec2 vUv; varying vec3 vTinta;
      void main() {
        vUv = uv; vTinta = aTinta;
        vec3 p = position;
        p.x += mod(aCentro + uTempo * uVel + uLargo * 0.5, uLargo) - uLargo * 0.5 - aCentro;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMappa;
      varying vec2 vUv; varying vec3 vTinta;
      void main() {
        vec4 t = texture2D(uMappa, vUv);
        if (t.a < 0.03) discard;
        gl_FragColor = vec4(t.rgb / t.a * vTinta, t.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'nuvole';
  m.renderOrder = -900;
  m.frustumCulled = false;
  return m;
}

// Acqua che cade: veli d'acqua (anche più d'uno in una geometria) con strisce che scorrono in giù, tende scure,
// schiuma bianca in cresta e in basso, luccichii che scendono. vXY = (x attraverso, distanza dalla cresta) in unità.
// opz.colori: [scuro, medio, chiaro, schiuma]. Opaco: la base finisce dentro la nebbia, che lo copre.
function materialeAcqua(R, tempo, opz) {
  const [scuro, medio, chiaro, schiuma] = opz.colori.map((c) => new THREE.Color(c));
  return R(new THREE.ShaderMaterial({
    uniforms: conNebbia({
      uTempo: tempo, uScuro: { value: scuro }, uMedio: { value: medio }, uChiaro: { value: chiaro }, uSchiuma: { value: schiuma },
      uVel: { value: opz.velocita ?? 1 }, uBianco: { value: opz.bianco ?? 0 },
    }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec2 aXY; attribute vec2 aDim;
      varying vec2 vXY; varying vec2 vDim;
      void main() {
        vXY = aXY; vDim = aDim;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo, uVel, uBianco;
      uniform vec3 uScuro, uMedio, uChiaro, uSchiuma;
      varying vec2 vXY; varying vec2 vDim;
      #include <fog_pars_fragment>
      ${GLSL_RUMORE}
      void main() {
        float X = vXY.x, Y = vXY.y;
        float v = clamp(Y / vDim.y, 0.0, 1.0);
        float t = uTempo * uVel;
        // tende larghe (ferme) che fanno i canali scuri e le colonne chiare
        float tende = rumore(vec2(X * 0.11, 2.7)) * 0.7 + rumore(vec2(X * 0.27, 8.1)) * 0.3;
        // strisce che scorrono in giù (più veloci man mano che l'acqua cade)
        float yy = Y * 0.03 - t * (0.32 + v * 0.1);
        float s1 = rumore(vec2(X * 0.85, yy));
        float s2 = rumore(vec2(X * 2.4 + 7.0, Y * 0.07 - t * 0.85));
        float s = s1 * 0.62 + s2 * 0.38 + (tende - 0.5) * 0.65 + v * v * 0.5 + uBianco;
        // spruzzi bianchi a metà caduta, dove l'acqua sbatte
        s += smoothstep(0.62, 0.9, rumore(vec2(X * 0.6, Y * 0.18 - t * 1.4))) * 0.35 * smoothstep(0.25, 0.55, v);
        float fw = fwidth(s) * 1.2 + 0.003;
        vec3 col = uScuro;
        col = mix(col, uMedio, smoothstep(0.42 - fw, 0.42 + fw, s));
        col = mix(col, uChiaro, smoothstep(0.62 - fw, 0.62 + fw, s));
        col = mix(col, uSchiuma, smoothstep(0.8 - fw, 0.8 + fw, s));
        // cresta: il labbro chiaro dove l'acqua si piega
        float cresta = 1.0 - smoothstep(0.5, 1.6, Y + (s2 - 0.5) * 1.2);
        col = mix(col, mix(uChiaro, uSchiuma, 0.6), cresta);
        // luccichii: puntini che scendono e si accendono a tratti
        vec2 cella = vec2(X * 1.6, Y * 0.9 - t * 9.0);
        vec2 ic = floor(cella), fc = fract(cella) - 0.5;
        float h = hash12(ic + 17.0);
        float acceso = step(0.93, h) * pow(max(0.0, sin(uTempo * 5.0 + h * 40.0)), 6.0);
        col = mix(col, vec3(1.0), acceso * (1.0 - smoothstep(0.08, 0.22, length(fc * vec2(1.0, 0.6)))));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    extensions: { derivatives: true },
  }));
}

// Geometria di un velo d'acqua: griglia (attraverso, in giù), lati un po' indietro, labbro della cresta in avanti.
// opz: { x0, x1, cima (y o funzione di x), fondo, z, curva, labbro, nx, ny }
function geoVelo(opz) {
  const { x0, x1, fondo, z, curva = 0.1, labbro = 1.2, nx = 30, ny = 22, allarga = 0 } = opz;
  const cima = typeof opz.cima === 'function' ? opz.cima : () => opz.cima;
  const W = x1 - x0;
  const H = Math.max(cima(x0), cima(x1)) - fondo;
  const pos = [], xy = [], dim = [], idx = [];
  for (let j = 0; j <= ny; j++) {
    const t = j / ny, tt = t * t * 0.55 + t * 0.45;            // più righe vicino alla cresta
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = x0 + W * u + (u - 0.5) * W * allarga * t;     // si allarga cadendo
      const top = cima(x0 + W * u), Y = (top - fondo) * tt;
      const zz = z - curva * W * (u - 0.5) * (u - 0.5) + labbro * Math.exp(-Y / 1.4);
      pos.push(x, top - Y, zz); xy.push(W * u, Y); dim.push(W, H);
    }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aXY', new THREE.Float32BufferAttribute(xy, 2));
  g.setAttribute('aDim', new THREE.Float32BufferAttribute(dim, 2));
  g.setIndex(idx);
  return g.toNonIndexed();
}
function uniscieVeli(veli) {
  let n = 0;
  for (const g of veli) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), xy = new Float32Array(n * 2), dim = new Float32Array(n * 2);
  let o = 0;
  for (const g of veli) {
    pos.set(g.attributes.position.array, o * 3); xy.set(g.attributes.aXY.array, o * 2); dim.set(g.attributes.aDim.array, o * 2);
    o += g.attributes.position.count; g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('aXY', new THREE.BufferAttribute(xy, 2));
  r.setAttribute('aDim', new THREE.BufferAttribute(dim, 2));
  r.computeBoundingSphere();
  return r;
}

// Banchi di nebbia: rettangoli col bordo alto a sbuffi tondi (due file sfasate più gli sbuffetti) che respirano e
// scivolano piano di lato. Tutti in una geometria, dal più lontano al più vicino (si fondono nell'ordine giusto).
// strato: { x0, x1, z, cima (y della base degli sbuffi), sotto (y del fondo), alto (altezza degli sbuffi), largo
//           (larghezza di uno sbuffo, ≈ 2 × alto), colore, luce (orlo), alfa, vel (respiro), deriva, morbido (unità) }
function creaNebbie(R, tempo, strati) {
  const ordinati = [...strati].sort((a, b) => a.z - b.z);
  const pos = [], q = [], p1 = [], p2 = [], col = [], luce = [];
  ordinati.forEach((s, i) => {
    const H = s.cima + s.alto * 1.5 - s.sotto;
    const N = Math.max(1, Math.round((s.x1 - s.x0) / (s.largo ?? s.alto * 2.2)));
    const vs = [[s.x0, s.sotto, 0, 0], [s.x1, s.sotto, 1, 0], [s.x1, s.sotto + H, 1, 1], [s.x0, s.sotto, 0, 0], [s.x1, s.sotto + H, 1, 1], [s.x0, s.sotto + H, 0, 1]];
    const cL = new THREE.Color(s.luce), cC = new THREE.Color(s.colore);
    for (const [x, y, u, v] of vs) {
      pos.push(x, y, s.z); q.push(u, v);
      p1.push(i * 7 + (s.seme ?? 0) * 13, N, s.alfa ?? 1, s.vel ?? 1);   // seme e numero di sbuffi interi
      p2.push((s.cima - s.sotto) / H, (2 * s.alto) / H, (s.morbido ?? 0.25) / H, s.deriva ?? 1);
      col.push(cC.r, cC.g, cC.b); luce.push(cL.r, cL.g, cL.b);
    }
  });
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2));
  geo.setAttribute('aP1', new THREE.Float32BufferAttribute(p1, 4));
  geo.setAttribute('aP2', new THREE.Float32BufferAttribute(p2, 4));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aLuce', new THREE.Float32BufferAttribute(luce, 3));
  geo.computeBoundingSphere();
  // una sola chiamata: i triangoli vanno dal banco più lontano al più vicino, quindi si fondono nell'ordine giusto
  const m = new THREE.Mesh(geo, materialeNebbia(R, tempo));
  m.name = 'nebbia';
  m.renderOrder = 2;
  return m;
}
function materialeNebbia(R, tempo) {
  return R(new THREE.ShaderMaterial({
    uniforms: conNebbia({ uTempo: tempo }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec2 aQ; attribute vec4 aP1; attribute vec4 aP2; attribute vec3 aCol; attribute vec3 aLuce;
      varying vec2 vQ; varying vec4 vP1; varying vec4 vP2; varying vec3 vCol; varying vec3 vLuce;
      void main() {
        vQ = aQ; vP1 = aP1; vP2 = aP2; vCol = aCol; vLuce = aLuce;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec2 vQ; varying vec4 vP1; varying vec4 vP2; varying vec3 vCol; varying vec3 vLuce;
      #include <fog_pars_fragment>
      float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
      // fila di semicerchi lungo x (in sbuffi): altezza del bordo, circa 0…0.5
      float fila(float x, float seme, float t, float vel) {
        float c = floor(x), f = fract(x) - 0.5;
        float h = h1(c + seme);
        float r = (0.36 + 0.14 * h) * (0.88 + 0.12 * sin(t * vel * (0.55 + 0.5 * h) + h * 6.283));
        return sqrt(max(r * r - f * f, 0.0)) * (0.75 + 0.5 * h1(c * 1.7 + seme + 3.0));
      }
      void main() {
        // seme e N arrivano interpolati con errori minimi: arrotondati, se no l'hash cambia da un pixel all'altro
        float seme = floor(vP1.x + 0.5), N = floor(vP1.y + 0.5), vel = vP1.w;
        float t = uTempo;
        float x = vQ.x * N + t * 0.03 * vP2.w;
        float b = max(fila(x, seme, t, vel), fila(x + 0.5, seme + 11.0, t, vel) * 0.85);
        b += fila(x * 2.7 + 0.3, seme + 23.0, t * 1.3, vel) * 0.28;
        float bordo = vP2.x + b * vP2.y;
        float d = bordo - vQ.y;                                 // > 0 dentro la nebbia
        float a = smoothstep(-vP2.z, vP2.z, d) * vP1.z;
        if (a < 0.004) discard;
        // orlo illuminato in cima agli sbuffi, corpo più azzurro sotto, un respiro leggero di luce
        float orlo = 1.0 - smoothstep(0.0, vP2.y * 0.3, d);
        float corpo = smoothstep(vP2.y * 0.3, vP2.y * 2.5, d);
        vec3 col = mix(vLuce, vCol, clamp(corpo + (1.0 - orlo) * 0.35, 0.0, 1.0));
        col *= 0.97 + 0.03 * sin(t * 0.8 + vQ.x * 7.0 + seme);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  }));
}

// Foglie (o petali) che volano col vento e cadono girando: tutto nel vertex shader, nessun costo per la CPU.
// opz: { n, min: [x,y,z], dim: [x,y,z], vento (unità/s verso destra), caduta, misura, colori: [3], seme, petali }
function creaFoglie(R, tempo, opz) {
  const n = opz.n ?? 40;
  const rnd = casuale(opz.seme ?? 5);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('uv', base.attributes.uv);
  const s1 = new Float32Array(n * 4), s2 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    s1.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    s2.set([0.75 + rnd() * 0.5, 0.6 + rnd() * 1.2, 0.6 + rnd() * 0.8, rnd()], i * 4);
  }
  geo.setAttribute('aS1', new THREE.InstancedBufferAttribute(s1, 4));
  geo.setAttribute('aS2', new THREE.InstancedBufferAttribute(s2, 4));
  geo.instanceCount = n;
  const [c0, c1, c2] = opz.colori.map((c) => new THREE.Color(c));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: conNebbia({
      uTempo: tempo, uMin: { value: new THREE.Vector3(...opz.min) }, uDim: { value: new THREE.Vector3(...opz.dim) },
      uVento: { value: opz.vento ?? 2.5 }, uCaduta: { value: opz.caduta ?? 0.9 }, uMisura: { value: opz.misura ?? 0.4 },
      uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 }, uPetali: { value: opz.petali ? 1 : 0 },
    }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      uniform float uTempo, uVento, uCaduta, uMisura;
      uniform vec3 uMin, uDim, uC0, uC1, uC2;
      attribute vec4 aS1; attribute vec4 aS2;
      varying vec2 vUv; varying vec3 vCol; varying float vLato;
      void main() {
        vUv = uv;
        float T = uTempo + aS1.w * 137.0;
        vec3 c;
        float lx = mod(aS1.x * uDim.x + T * uVento * aS2.z, uDim.x);
        float ly = mod(aS1.y * uDim.y - T * uCaduta * aS2.x, uDim.y);
        c.x = uMin.x + lx + sin(T * 1.05 + aS1.w * 6.283) * 1.1;
        c.y = uMin.y + ly + sin(T * 1.9 + aS1.w * 12.0) * 0.45;
        c.z = uMin.z + aS1.z * uDim.z + sin(T * 0.6 + aS1.w * 3.0) * 0.8;
        // sparisce piano vicino ai bordi della scatola (dove la foglia rientra dall'altra parte)
        float bordo = min(min(lx, uDim.x - lx) / 2.5, min(ly, uDim.y - ly) / 1.2);
        float sc = uMisura * aS2.x * clamp(bordo, 0.0, 1.0);
        float a = T * aS2.y * 2.2 + aS1.w * 6.283;             // giro nel piano
        float b = T * (1.4 + aS2.y) + aS1.w * 9.0;              // la foglia si rigira
        vec2 q = position.xy * vec2(0.42, 1.0) * sc;
        q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
        vec3 l = vec3(q.x, q.y * cos(b), q.y * sin(b));
        vLato = cos(b);
        vCol = aS2.w < 0.45 ? uC0 : (aS2.w < 0.8 ? uC1 : uC2);
        vec4 mvPosition = modelViewMatrix * vec4(c + l, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uPetali;
      varying vec2 vUv; varying vec3 vCol; varying float vLato;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float largo = uPetali > 0.5 ? sqrt(max(0.0, 1.0 - p.y * p.y)) : (1.0 - p.y * p.y) * (0.75 + 0.25 * p.y);
        if (abs(p.x) > largo) discard;
        vec3 col = vLato > 0.0 ? vCol : vCol * 0.7;
        if (uPetali < 0.5) col = mix(col, col * 0.72, step(abs(p.x), 0.07) * step(p.y, 0.85));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.DoubleSide, fog: true,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = opz.nome ?? 'foglie';
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

// Stendardo di stoffa che ondeggia: piano appeso per il lato alto (y = 0), onde e spinta del vento nello shader,
// normali piegate con le onde (il cel shading disegna le pieghe). opz: { larghezza, lunghezza, mappa, spinta: [x, y]
// (dove il vento porta la punta), onda (ampiezza), vel }. Più stendardi possono condividere il materiale.
function materialeStendardo(R, tempo, mappa, opz) {
  const mat = R(toon(0xffffff, { nuovo: true, lato: THREE.DoubleSide }));
  mat.map = mappa;
  mat.alphaTest = 0.5;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = tempo;
    sh.uniforms.uSpinta = { value: new THREE.Vector2(...(opz.spinta ?? [0, 0])) };
    sh.uniforms.uOnda = { value: opz.onda ?? 0.3 };
    sh.uniforms.uLungo = { value: opz.lunghezza };
    sh.uniforms.uVelS = { value: opz.vel ?? 1 };
    sh.vertexShader = /* glsl */`
      uniform float uTempo, uOnda, uLungo, uVelS; uniform vec2 uSpinta;
      // s: 0 al bastone, 1 in fondo; fase diversa per ogni stendardo (dalla sua posizione)
      vec3 ondaStoffa(vec3 p, out vec2 pend) {
        float s = clamp(-p.y / uLungo, 0.0, 1.0);
        float fase = modelMatrix[3].x * 0.7 + modelMatrix[3].z * 0.3;
        float t = uTempo * uVelS + fase;
        float a1 = t * 3.1 - s * 6.5 + p.x * 1.7;
        float a2 = t * 1.9 - s * 3.8;
        float w = pow(s, 2.6);                                  // in alto pende, in fondo il vento la porta via
        vec3 d = vec3(0.0);
        d.z = (sin(a1) * 0.75 + sin(a2) * 0.4) * uOnda * (0.25 + 0.75 * s);
        d.x = uSpinta.x * w + sin(a2 + 1.3) * uOnda * 0.35 * s;
        d.y = uSpinta.y * w + abs(sin(a1 * 0.5)) * uOnda * 0.15 * s;
        // pendenze della superficie per la normale
        float dzds = (cos(a1) * -6.5 * 0.75 + cos(a2) * -3.8 * 0.4) * uOnda * (0.25 + 0.75 * s) + (sin(a1) * 0.75 + sin(a2) * 0.4) * uOnda * 0.75;
        pend = vec2(cos(a1) * 1.7 * 0.75 * uOnda * (0.25 + 0.75 * s), -dzds / uLungo);
        return p + d;
      }
    ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vec2 pend; ondaStoffa(position, pend);
        vec3 objectNormal = normalize(vec3(-pend.x, -pend.y, 1.0));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`)
      .replace('#include <begin_vertex>', 'vec2 pend2; vec3 transformed = ondaStoffa(position, pend2);');
  };
  mat.customProgramCacheKey = () => 'stendardo-voidrise';
  return mat;
}
function creaStendardo(R, mat, opz) {
  const geo = R(new THREE.PlaneGeometry(opz.larghezza, opz.lunghezza, 5, 18));
  geo.translate(0, -opz.lunghezza / 2, 0);
  const m = new THREE.Mesh(geo, mat);
  m.name = opz.nome ?? 'stendardo';
  m.frustumCulled = false;
  return m;
}

// Stoffa dello stendardo: rosso con pieghe, orlo scuro in alto, fondo strappato a lingue, qualche buco.
// stemma: il simbolo chiaro delle Rovine (punta di lancia tra due ali, dentro una V).
function texturaStendardo(R, opz = {}) {
  const tex = texturaCanvas(128, 512, (g, W, H) => {
    const rnd = casuale(opz.seme ?? 13);
    const lingue = opz.lingue ?? 4;
    const fondoTela = opz.fondo ?? 0.7;                       // dove cominciano gli strappi
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(W, 0);
    // lato destro e fondo a lingue appuntite
    g.lineTo(W, H * (fondoTela + rnd() * 0.05));
    for (let i = lingue; i >= 1; i--) {
      const xa = (W * i) / lingue, xm = W * (i - 0.5) / lingue;
      g.lineTo(xa - W / lingue * 0.15, H * (fondoTela + 0.04 + rnd() * 0.06));
      g.lineTo(xm + (rnd() - 0.5) * 8, H * (fondoTela + 0.16 + rnd() * (0.98 - fondoTela - 0.16)));
      g.lineTo(xm - W / lingue * 0.3, H * (fondoTela + 0.05 + rnd() * 0.06));
    }
    g.lineTo(0, H * (fondoTela + rnd() * 0.05));
    g.closePath();
    g.fillStyle = opz.rosso ?? '#c63a2e'; g.fill();
    g.save(); g.clip();
    // pieghe verticali morbide
    for (let i = 0; i < 9; i++) {
      const x = (i / 8) * W + (rnd() - 0.5) * 6;
      const gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      const scura = i % 2 === 0;
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, scura ? 'rgba(90,10,20,0.28)' : 'rgba(255,170,140,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 9, 0, 18, H);
    }
    // orlo in alto (dove avvolge il bastone) e bordi
    g.fillStyle = opz.orlo ?? '#7d1f22'; g.fillRect(0, 0, W, 16);
    if (opz.stemma) {
      g.strokeStyle = opz.orlo ?? '#7d1f22'; g.lineWidth = 6; g.strokeRect(3, 0, W - 6, H * fondoTela);
      const c = opz.coloreStemma ?? '#f1d9b0', cx = W / 2, cy = H * 0.33;
      g.fillStyle = c; g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round';
      // punta di lancia
      g.beginPath(); g.moveTo(cx, cy - 74); g.lineTo(cx + 11, cy - 34); g.lineTo(cx + 4, cy - 30); g.lineTo(cx + 4, cy + 58);
      g.lineTo(cx - 4, cy + 58); g.lineTo(cx - 4, cy - 30); g.lineTo(cx - 11, cy - 34); g.closePath(); g.fill();
      // ali a «V» che salgono dalla base della lancia
      g.lineWidth = 7;
      for (const lato of [-1, 1]) {
        g.beginPath(); g.moveTo(cx, cy + 44); g.quadraticCurveTo(cx + lato * 30, cy + 8, cx + lato * 40, cy - 40); g.stroke();
        g.beginPath(); g.moveTo(cx, cy + 20); g.quadraticCurveTo(cx + lato * 20, cy - 4, cx + lato * 24, cy - 30); g.lineWidth = 5; g.stroke(); g.lineWidth = 7;
      }
      g.beginPath(); g.arc(cx, cy + 70, 6, 0, PI * 2); g.fill();
    }
    // buchi e sfilacciature (trasparenti)
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (opz.buchi ?? 4); i++) {
      const x = 14 + rnd() * (W - 28), y = H * (0.3 + rnd() * (fondoTela - 0.25));
      g.beginPath(); g.ellipse(x, y, 3 + rnd() * 6, 4 + rnd() * 9, rnd() * PI, 0, PI * 2); g.fill();
    }
    g.restore();
  }, { anisotropia: 4 });
  tex.premultiplyAlpha = false;
  return R(tex);
}

// Fili d'erba a ciuffi: lame sottili (base scura, punta chiara) che il vento piega nello shader.
function creaErba(R, tempo, posti, opz = {}) {
  const lame = [];
  const rnd = casuale(opz.seme ?? 41);
  const nl = opz.lame ?? 6;
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * PI * 2 + rnd() * 0.6;
    const incl = 0.25 + rnd() * 0.45, h = 0.6 + rnd() * 0.45, w = 0.05 + rnd() * 0.035;
    const bx = Math.cos(a) * 0.06, bz = Math.sin(a) * 0.06;
    const tx = bx + Math.cos(a) * incl * h, tz = bz + Math.sin(a) * incl * h;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    lame.push([bx - px, 0, bz - pz, 0], [bx + px, 0, bz + pz, 0], [tx, h, tz, 1]);
  }
  const pos = [], col = [];
  const cb = new THREE.Color(opz.base ?? '#3f6b2c'), cp = new THREE.Color(opz.punta ?? '#b9d64e');
  for (const [x, y, z, t] of lame) { pos.push(x, y, z); const c = t ? cp : cb; col.push(c.r, c.g, c.b); }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // normali verso l'alto: l'erba prende la luce come il prato, senza lame nere controluce
  const nn = geo.attributes.normal;
  for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true, lato: THREE.DoubleSide }));
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = tempo;
    sh.vertexShader = 'uniform float uTempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = vec3(position);
      float fase = 0.0;
      #ifdef USE_INSTANCING
        fase = instanceMatrix[3].x * 0.45 + instanceMatrix[3].z * 0.3;
      #endif
      float alto = position.y * position.y;
      transformed.x += (sin(uTempo * 1.8 + fase) * 0.11 + sin(uTempo * 4.3 + fase * 2.1) * 0.04 + 0.06) * alto;
      transformed.z += sin(uTempo * 1.3 + fase * 1.7) * 0.05 * alto;`);
  };
  mat.customProgramCacheKey = () => 'erba-voidrise';
  const im = new THREE.InstancedMesh(geo, mat, posti.length);
  posti.forEach((p, i) => {
    im.setMatrixAt(i, matrice(p.x, p.y ?? 0, p.z, 0, rnd() * PI * 2, 0, p.s, p.s * (p.sy ?? 1), p.s));
    if (p.tinta) im.setColorAt(i, _c.setRGB(...p.tinta));
  });
  im.name = opz.nome ?? 'erba';
  im.computeBoundingSphere();
  return im;
}

// Masso: icosaedro deformato a facce piatte; muschio sulle facce che guardano in su.
function masso(rnd, x, y, z, s, schiaccia, roccia, muschio, ry = 0) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const f1 = rnd() * 10, f2 = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    const k = 0.82 + 0.22 * Math.sin(_p.x * 3.1 + f1) * Math.sin(_p.z * 2.7 + f2) + 0.1 * Math.sin(_p.y * 4.3 + f1);
    p.setXYZ(i, _p.x * k, Math.max(_p.y * k, -0.35), _p.z * k);
  }
  g.applyMatrix4(matrice(x, y, z, 0, ry, 0, s, s * schiaccia, s));
  g.computeVertexNormals();
  const cr = new THREE.Color(roccia), cm = new THREE.Color(muschio), cs = new THREE.Color(roccia).multiplyScalar(0.86);
  coloraFacce(g, (n) => (n.y > 0.62 ? cm : n.y < -0.2 ? cs : cr));
  g.deleteAttribute('uv');
  return g;
}

// Raggi di sole che scendono dall'alto (luce sommata, pulsano piano).
// raggi: [{ da: [x,y,z], verso: [x,y] (direzione nel piano xy), lungo, largo0, largo1, alfa, fase }]
function creaRaggi(R, tempo, raggi, colore) {
  const pos = [], q = [], par = [];
  for (const r of raggi) {
    const d = new THREE.Vector3(r.verso[0], r.verso[1], 0).normalize();
    const perp = new THREE.Vector3(-d.y, d.x, 0);
    const a = new THREE.Vector3(...r.da), b = a.clone().addScaledVector(d, r.lungo);
    const v = [
      [a.clone().addScaledVector(perp, -r.largo0 / 2), -1, 0], [a.clone().addScaledVector(perp, r.largo0 / 2), 1, 0],
      [b.clone().addScaledVector(perp, r.largo1 / 2), 1, 1], [b.clone().addScaledVector(perp, -r.largo1 / 2), -1, 1],
    ];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(v[k][0].x, v[k][0].y, v[k][0].z); q.push(v[k][1], v[k][2]); par.push(r.alfa, r.fase); }
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2));
  geo.setAttribute('aPar', new THREE.Float32BufferAttribute(par, 2));
  geo.computeBoundingSphere();
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, uColore: { value: new THREE.Color(colore) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec2 aPar;
      varying vec2 vQ; varying vec2 vPar;
      void main() { vQ = aQ; vPar = aPar; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTempo; uniform vec3 uColore;
      varying vec2 vQ; varying vec2 vPar;
      void main() {
        float lato = 1.0 - smoothstep(0.5, 1.0, abs(vQ.x));
        float lungo = smoothstep(0.0, 0.12, vQ.y) * (1.0 - smoothstep(0.45, 1.0, vQ.y));
        float a = vPar.x * lato * lungo * (0.72 + 0.28 * sin(uTempo * 0.55 + vPar.y));
        gl_FragColor = vec4(uColore * a, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'raggi';
  m.renderOrder = 4;
  return m;
}

// Bagliore del sole nascosto: un grande disco sfumato davanti al cielo e dietro a monti e nuvole, che scalda
// l'azzurro come nei disegni (il cielo da solo può solo schiarire).
function creaBagliore(R, centro, raggio, colore, forza) {
  const geo = R(new THREE.PlaneGeometry(raggio * 2, raggio * 2));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uColore: { value: new THREE.Color(colore) }, uForza: { value: forza } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore; uniform float uForza; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = uForza * pow(max(0.0, 1.0 - d), 1.6);
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColore, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(centro);
  m.name = 'bagliore';
  m.renderOrder = -950;
  return m;
}

// Parete di roccia a rilievo rivolta verso la camera (i dirupi dei disegni): griglia a celle alte e strette fino al
// profilo della cima, spinta in z da costoloni a dente di sega: la faccia larga guarda a sinistra (al sole), lo
// scalino stretto a destra (in ombra), come le fenditure verticali dei disegni. La cima si piega all'indietro, dove
// crescono gli alberi. Il cel shading è cotto nei colori dei vertici con la luce del disegno (dall'alto a sinistra):
// luce calda, mezzatinta lilla, ombra azzurra, muschio sulle facce in piano. Così il fondale ha i colori del quadro,
// qualunque luce serva ai lottatori davanti. Restituisce una geometria non indicizzata con colori e uv (venature).
const LUCE_DISEGNO = new THREE.Vector3(-0.74, 0.34, 0.58).normalize();
function parete(opz) {
  const { z, cima, y0 = -45, rilievo = 3.2, seme = 1, piega = 3.5, passo = 9, cella = 1.3 } = opz;
  const x0 = opz.x0 ?? cima.x0, x1 = opz.x1 ?? cima.x1;
  const nx = Math.max(8, Math.round((x1 - x0) / cella)), ny = opz.ny ?? 12;
  const T = {};
  for (const [k, v] of Object.entries({ luce: '#e8c39b', mezza: '#b9aec3', ombra: '#8096bd', buio: '#6a7fae', muschio: '#a6c34d', muschioOmbra: '#5f9163', ...(opz.toni ?? {}) })) T[k] = new THREE.Color(v);
  const r = casuale(seme);
  const f = [r() * 9, r() * 9, r() * 9, r() * 9];
  // profilo a lastroni: nodi a distanze casuali, tra un nodo e l'altro un piano (inclinato a caso, più spesso verso
  // sinistra = al sole), ogni tanto una fenditura stretta e profonda. Si sposta piano salendo (lastre oblique).
  // Le salite (verso destra) sono lunghe e dolci: facce che guardano a sinistra, al sole; le discese corte e ripide.
  const nodi = [];
  const sole = opz.sole ?? 0.6;                                  // probabilità di una salita (più facce al sole)
  for (let x = x0 - passo * 2, zk = rilievo * 0.5; x < x1 + passo * 3;) {
    const sale = zk < rilievo * 0.25 ? true : zk > rilievo * 0.85 ? false : r() < sole;
    if (sale) { x += passo * (0.4 + r() * 0.8); zk = Math.min(rilievo, zk + rilievo * (0.25 + r() * 0.45)); }
    else { x += passo * (0.12 + r() * 0.3); zk = Math.max(0, zk - rilievo * (0.35 + r() * 0.5)); }
    nodi.push([x, zk]);
    if (r() < 0.16) {                                            // fenditura stretta e profonda
      nodi.push([x + 0.45, zk - rilievo * (0.45 + r() * 0.35)]); x += 0.9; nodi.push([x, zk * (0.7 + r() * 0.3)]);
    }
  }
  const lastre = (u) => {
    let i = 0;
    while (i < nodi.length - 2 && u > nodi[i + 1][0]) i++;
    const [xa, za] = nodi[i], [xb, zb] = nodi[i + 1];
    return za + (zb - za) * clamp((u - xa) / (xb - xa), 0, 1);
  };
  // fasce orizzontali (strati della roccia): ogni fascia sposta i lastroni, tra una e l'altra c'è un gradino
  const fasce = [];
  for (let y = y0 - 5, k = 0; y < 400; k++) { const h = 12 + r() * 22; fasce.push({ y, h, sposta: r() * passo * 3, rientra: (r() - 0.5) * rilievo * 0.4 }); y += h; }
  const fascia = (y) => { let i = 0; while (i < fasce.length - 1 && y > fasce[i + 1].y) i++; return i; };
  const inFascia = (i, x) => lastre(x + fasce[i].sposta) + fasce[i].rientra;
  const rilievoIn = (x, y) => {
    const i = fascia(y), F = fasce[i];
    const ond = Math.sin(y * 0.04 + f[0]) * passo * 0.2;
    let z = inFascia(i, x + ond);
    const su = F.y + F.h - y;                                     // vicino al bordo alto si raccorda con la fascia sopra
    if (su < 1.4 && i + 1 < fasce.length) z += (inFascia(i + 1, x + ond) - z) * (1 - su / 1.4);
    return z + Math.sin(x * 1.9 + y * 0.35 + f[2]) * rilievo * 0.04;
  };
  const cols = nx + 1, dx = (x1 - x0) / nx;
  const P = [];
  for (let j = 0; j <= ny; j++) {
    const t = j / ny, tt = 1 - Math.pow(1 - t, 1.5);
    for (let i = 0; i < cols; i++) {
      let x = x0 + dx * i;
      if (i > 0 && i < nx) x += (r() - 0.5) * dx * 0.3;
      const top = cima(x);
      let y = y0 + (top - y0) * tt;
      if (j > 0 && j < ny) y += (r() - 0.5) * ((top - y0) / ny) * 0.25;
      let dz = rilievoIn(x, y);
      const dt = top - y;
      if (dt < piega) dz -= (piega - dt) * (piega - dt) * 0.35;
      P.push([x, y, z + dz]);
    }
  }
  const pos = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P[j * cols + i], b = P[j * cols + i + 1], c = P[(j + 1) * cols + i], d = P[(j + 1) * cols + i + 1];
    pos.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const tmp = new THREE.Color(), calo = opz.calo ?? 0;
  coloraFacce(g, (n, c) => {
    const ndl = n.dot(LUCE_DISEGNO);
    const u = clamp((c.x - x0) / (x1 - x0), 0, 1);
    if (n.y > 0.66) return tmp.copy(ndl > 0.45 ? T.muschio : T.muschioOmbra);
    if (ndl > 0.62) return tmp.copy(T.luce).lerp(T.mezza, calo * u);       // la luce si raffredda lontano dal sole
    if (ndl > 0.3) return tmp.copy(T.mezza);
    if (ndl > 0.02) return tmp.copy(T.ombra);
    return tmp.copy(T.buio);
  });
  const uv = new Float32Array(g.attributes.position.count * 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.06; uv[i * 2 + 1] = p.getY(i) * 0.025; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.userData.zDavanti = z + rilievo * 1.3;                     // davanti a ogni punto della parete
  return g;
}

// Chiome lungo la cima di una parete, a file che scendono (bosco sui pendii alti). tinte: a sinistra e a destra
// (si mescolano lungo x); le file più basse sono più scure (all'ombra degli alberi sopra).
function chiomeSullaCima(lista, rnd, cima, g, x0, x1, opz) {
  const { passo = 4, misura = [6, 10], sopra = 0.4, tintaSx, tintaDx, celle = [0, 0, 1, 2], strati = 1, giu = 0.55, salto = 0, velo = [0, 0] } = opz;
  for (let k = 0; k < strati; k++) {
    for (let x = x0 + rnd() * passo; x < x1; x += passo * (0.6 + rnd() * 0.6)) {
      if (salto && rnd() < salto) continue;
      const w = (misura[0] + rnd() * (misura[1] - misura[0])) * (1 - k * 0.1);
      const cella = celle[Math.floor(rnd() * celle.length)];
      const h = w * (cella === 1 ? 0.62 : 0.5) * (0.85 + rnd() * 0.3);
      const u = clamp((x - x0) / (x1 - x0), 0, 1);
      const ch = (0.92 + rnd() * 0.16) * (1 - k * 0.1);
      const t = [0, 1, 2].map((i) => (tintaSx[i] + (tintaDx[i] - tintaSx[i]) * u) * ch);
      const y = cima(x) - h * (1 - sopra) - k * h * giu + (rnd() - 0.5) * h * (k ? 0.5 : 0.25);   // file non allineate
      // davanti a tutta la parete (che si gonfia fino a z + rilievo): niente compenetrazioni che tremolano
      const z = g.userData.zDavanti + 0.6 + rnd() * 1.4 + k * 0.5;
      lista.push({ x, y, z, w, h, cella, specchio: rnd() < 0.5, tinta: t, velo: velo[0] + (velo[1] - velo[0]) * u });
    }
  }
}

// =============================================================================================
// Arena 3 — Cascata
// =============================================================================================

// Pavimento della terrazza: grandi lastre consumate a file sfalsate, fughe scure col muschio, macchie, crepe.
// 1024 px per 16 unità: file da 2 unità, lastre da 2.8 a 4.8 unità.
function texturaLastreGrandi(R) {
  return R(texturaCanvas(1024, 1024, (g, W) => {
    const rnd = casuale(303);
    const o = {
      fuga: '#6a5654', fugaLarga: 3.5, scheggia: 6, angoliRotti: 0.4, macchie: 140, dimMacchia: 22, puntini: 170, crepe: 0.45, bordo: 4,
      base: '#cdbcae', chiaro: '#ead9c5', scuro: '#a49390', luce: 'rgba(255,244,226,0.4)', ombra: 'rgba(80,58,66,0.26)',
    };
    g.fillStyle = o.fuga; g.fillRect(0, 0, W, W);
    const toni = ['#cab3a8', '#c3ada6', '#d0b6a7', '#bdabaa', '#c6aea3', '#c1aba4'];
    fileDiBlocchi(g, rnd, W, W, 8, 175, 305, o, (r2) => ({ ...o, base: toni[Math.floor(r2() * toni.length)] }));
    // muschio nelle fughe: ciuffetti verdi lungo le righe orizzontali e verticali
    for (let i = 0; i < 260; i++) {
      const riga = Math.floor(rnd() * 8) * (W / 8);
      const x = rnd() * W, y = riga + (rnd() - 0.5) * 6;
      const n = 2 + Math.floor(rnd() * 5);
      for (let k = 0; k < n; k++) {
        g.fillStyle = ['#5d7d32', '#7b9b3b', '#9bb54a'][Math.floor(rnd() * 3)];
        g.globalAlpha = 0.75;
        for (const dx of [0, -W, W]) for (const dy of [0, -W, W]) {
          g.beginPath(); g.ellipse(x + k * 7 + dx, y + (rnd() - 0.5) * 5 + dy, 4 + rnd() * 5, 2 + rnd() * 3, 0, 0, PI * 2); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }, { ripeti: true, anisotropia: 16 }));
}

// Luce calda che cade a chiazze sulla parte sinistra della terrazza (sole tra le foglie): luce aggiunta (lightMap).
function texturaLuceChiazze(R) {
  const tex = texturaCanvas(512, 256, (g, W, H) => {
    const rnd = casuale(808);
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    // luce piena a sinistra (x < -6) che sfuma fino a x ≈ +5; la tela copre x ∈ [-30, 20] e z ∈ [-6.5, 14]
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(255,160,70,1)'); gr.addColorStop(0.46, 'rgba(255,150,64,0.95)'); gr.addColorStop(0.7, 'rgba(240,130,50,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // buchi d'ombra delle foglie (chiazze)
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W * 0.62, y = rnd() * H, r = 5 + rnd() * 16;
      const gg = g.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, 'rgba(0,0,0,0.75)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gg; g.beginPath(); g.ellipse(x, y, r * 1.8, r, rnd() * 0.4, 0, PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
  }, { anisotropia: 4 });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return R(tex);
}

// Il tempietto rotondo in cima alla cascata (piccolo, lontano): base, colonnine, tetto a cupola bassa.
function tempietto(pezzi, x, y, z, s) {
  const pietra = '#cfd6e6', ombra = '#9ea9c4';
  pezzi.push(pezzo(new THREE.CylinderGeometry(1.25 * s, 1.35 * s, 0.35 * s, 12), ombra, matrice(x, y + 0.17 * s, z)));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    pezzi.push(pezzo(new THREE.CylinderGeometry(0.09 * s, 0.1 * s, 1.3 * s, 6), pietra, matrice(x + Math.cos(a) * 1.0 * s, y + 1.0 * s, z + Math.sin(a) * 1.0 * s)));
  }
  pezzi.push(pezzo(new THREE.CylinderGeometry(1.3 * s, 1.3 * s, 0.22 * s, 12), pietra, matrice(x, y + 1.75 * s, z)));
  pezzi.push(pezzo(new THREE.SphereGeometry(1.25 * s, 12, 5, 0, PI * 2, 0, PI / 2), ombra, matrice(x, y + 1.84 * s, z, 0, 0, 0, 1, 0.55, 1)));
  pezzi.push(pezzo(new THREE.ConeGeometry(0.16 * s, 0.4 * s, 6), pietra, matrice(x, y + 2.7 * s, z)));
}

function costruisciCascata(R) {
  const rnd = casuale(3301);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-cascata';
  const tempo = tempoArena();
  const aggiornamenti = [(dt, t) => { tempo.value = t; }];
  // la parte bassa del disegno (sotto la cresta) si accorcia per far stare il nostro pavimento, più alto sullo schermo
  const sch = (py) => (py < 200 ? py : 200 + (py - 200) * 0.752);
  const D = (px, py, z) => dalDisegno(px, py, z, sch);
  const BORDO = -6.5;                                              // bordo della terrazza sull'abisso

  // Luci: sole caldo dall'alto a sinistra (come nel disegno), cielo azzurro e il rimbalzo caldo della terrazza.
  const sole = new THREE.DirectionalLight('#ffdcae', 2.75);
  sole.position.set(-13, 12, 10);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#a6d0ff', '#d2ad8c', 1.3);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo azzurro carico, chiaro verso l'orizzonte, bagliore caldo del sole nascosto dietro la montagna a sinistra.
  const ORIZZONTE = '#cdeefc';
  gruppo.add(creaCielo(R, {
    zenit: '#1677e4', alto: '#2f95f2', medio: '#6cc5f8', orizzonte: ORIZZONTE, fasce: [0.06, 0.04, 0.2, 0.26],
    dirSole: new THREE.Vector3(-0.66, 0.3, -0.69), alone: '#ffd697', forzaAlone: 1.15,
  }));
  const nebbia = new THREE.Fog('#bfe6f8', 90, 760);

  // Nuvole: cumuli grandi in alto a destra, uno a sinistra (dorato dal sole), piccoli al centro, cirri sottili.
  {
    const Z = -330, n = (px, py, w, h, k, extra = {}) => { const v = dalDisegno(px, py, Z); return { x: v.x, y: v.y, z: Z, w, h, k, ...extra }; };
    const caldo = [1.06, 0.92, 0.78], tiepido = [1.03, 0.98, 0.93];
    gruppo.add(creaNuvoleVR(R, {
      tempo, seme: 9, velocita: 1.6, largo: 980,
      nuvole: [
        n(1470, 112, 270, 132, 0), n(1640, 50, 230, 110, 1, { specchio: true }), n(1300, 182, 150, 60, 1), n(1580, 214, 120, 46, 2),
        n(330, 30, 240, 92, 1, { tinta: caldo }), n(170, 108, 160, 62, 2, { tinta: caldo }),
        n(830, 186, 140, 58, 0, { tinta: tiepido }), n(950, 222, 110, 38, 2), n(1110, 62, 120, 40, 2, { specchio: true }),
        n(-260, 80, 230, 92, 0, { tinta: caldo }), n(1960, 120, 230, 92, 1),
      ],
    }));
  }

  // ---- Roccia: monti dietro, rupi ai lati della cascata, gradoni più bassi (cel shading cotto nei colori) ----
  const matRoccia = R(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
  matRoccia.map = texturaVenature(R);
  const chiome = [];
  const pareti = [];
  const SOLE = [1.24, 1.14, 0.62], CALDO = [1.08, 1.07, 0.76], OMBRA = [0.48, 0.76, 1.08], LONTANO = [0.6, 0.83, 1.1], BOSCO = [0.3, 0.6, 1.1];
  const TONI_SOLE = { luce: '#f3b97f', mezza: '#ad97b4', ombra: '#5f82c2', buio: '#4a68ab' };
  const TONI_DX = { luce: '#dcbca2', mezza: '#93a0c8', ombra: '#5f82c2', buio: '#4c6bae' };
  const TONI_LONTANI = { luce: '#d8c2a8', mezza: '#a6aed0', ombra: '#86a2cd', buio: '#7590c2', muschio: '#9cc054', muschioOmbra: '#6a9a8a' };
  const TONI_BASSI = { luce: '#90acd2', mezza: '#7092c8', ombra: '#5a80bf', buio: '#4b70b4', muschio: '#4f8f8e', muschioOmbra: '#3f7a94' };
  const metti = (def) => {
    const cima = profiloDisegno(def.punti, def.z, sch, def.incresp ?? 0.6, def.seme ?? 0);
    const g = parete({ z: def.z, cima, rilievo: def.rilievo, seme: def.seme ?? 1, toni: def.toni, calo: def.calo, passo: def.passo, ny: def.ny, sole: def.sole, cella: def.cella });
    pareti.push(g);
    if (def.chiome) chiomeSullaCima(chiome, rnd, cima, g, cima.x0, cima.x1, def.chiome);
    return { cima, g };
  };
  // monte grande a sinistra: sommità coperta di bosco al sole
  metti({
    z: -190, seme: 11, rilievo: 7, passo: 14, cella: 2.2, ny: 26, incresp: 0.9, toni: { ...TONI_SOLE, luce: '#f3d09c' }, sole: 0.7,
    punti: [[-260, 300], [-120, 250], [60, 215], [140, 172], [215, 135], [300, 98], [380, 70], [452, 56], [525, 74], [600, 124], [660, 184], [720, 236], [800, 280]],
    chiome: { passo: 7, misura: [22, 30], sopra: 0.55, strati: 2, giu: 0.42, tintaSx: [1.26, 1.14, 0.6], tintaDx: [1.1, 1.06, 0.72], celle: [0, 0, 1, 2] },
  });
  // monte grande a destra
  metti({
    z: -175, seme: 12, rilievo: 7, passo: 14, cella: 2.2, ny: 26, incresp: 0.9, toni: TONI_LONTANI, calo: 0.6, sole: 0.55,
    punti: [[1180, 250], [1250, 206], [1330, 160], [1400, 124], [1452, 108], [1515, 116], [1590, 138], [1670, 152], [1800, 168], [2020, 196]],
    chiome: { passo: 7, misura: [20, 28], sopra: 0.55, strati: 2, giu: 0.42, tintaSx: [1.06, 1.08, 0.78], tintaDx: [0.9, 1.0, 0.95], velo: [0.05, 0.3] },
  });
  // rupe vicina a sinistra della cascata (la faccia al sole)
  metti({
    z: -116, seme: 13, rilievo: 5, passo: 10, cella: 1.4, ny: 30, incresp: 0.5, toni: TONI_SOLE, sole: 0.68,
    punti: [[150, 560], [260, 470], [330, 398], [385, 338], [445, 284], [505, 236], [560, 207], [615, 212], [660, 234], [692, 252]],
    chiome: { passo: 4.5, misura: [12, 18], sopra: 0.42, strati: 1, tintaSx: SOLE, tintaDx: CALDO, celle: [0, 2, 2, 1] },
  });
  // rupe vicina a destra della cascata
  metti({
    z: -116, seme: 14, rilievo: 5, passo: 10, cella: 1.4, ny: 30, incresp: 0.5, toni: TONI_DX, calo: 0.7, sole: 0.55,
    punti: [[1232, 240], [1262, 210], [1300, 196], [1342, 214], [1392, 254], [1445, 298], [1505, 328], [1585, 350], [1672, 364], [1880, 388]],
    chiome: { passo: 4.5, misura: [12, 18], sopra: 0.42, strati: 1, tintaSx: CALDO, tintaDx: [0.85, 0.98, 0.98], velo: [0, 0.3], celle: [0, 2, 2, 1] },
  });
  // gradoni bassi col bosco, in ombra azzurra e mezzi nella nebbia
  metti({
    z: -78, seme: 15, rilievo: 3, passo: 7, cella: 1.8, ny: 10, incresp: 0.4, toni: TONI_BASSI,
    punti: [[-200, 545], [160, 520], [262, 474], [345, 446], [420, 448], [486, 472], [548, 508], [606, 548], [660, 585]],
    chiome: { passo: 3.4, misura: [9, 14], sopra: 0.55, strati: 2, giu: 0.4, tintaSx: [0.8, 0.95, 1.0], tintaDx: [0.7, 0.9, 1.0], velo: [0.42, 0.5], celle: [0, 1, 3] },
  });
  metti({
    z: -84, seme: 16, rilievo: 3, passo: 7, cella: 1.8, ny: 10, incresp: 0.4, toni: TONI_BASSI,
    punti: [[1110, 560], [1175, 486], [1240, 444], [1305, 422], [1385, 426], [1468, 446], [1565, 470], [1672, 492], [1900, 512]],
    chiome: { passo: 3.4, misura: [9, 14], sopra: 0.55, strati: 2, giu: 0.4, tintaSx: [0.75, 0.92, 1.0], tintaDx: [0.7, 0.9, 1.0], velo: [0.5, 0.55], celle: [0, 1, 3] },
  });
  {
    // dalla più vicina alla più lontana, e dopo gli altri oggetti opachi: le parti coperte si scartano subito (early-z)
    const m = new THREE.Mesh(R(unisci(pareti.sort((a, b) => b.userData.zDavanti - a.userData.zDavanti))), matRoccia);
    m.name = 'rupi';
    m.renderOrder = 1;
    gruppo.add(m);
  }

  // ---- La cascata ----
  {
    const zC = -127;
    const sx = D(675, 258, zC), dx = D(1245, 238, zC);
    const cresta = (x) => { const u = clamp((x - sx.x) / (dx.x - sx.x), 0, 1); return sx.y + (dx.y - sx.y) * u + Math.sin(u * PI) * 1.1; };
    const velo = geoVelo({ x0: sx.x - 2.5, x1: dx.x + 2.5, cima: cresta, fondo: -42, z: zC, curva: 0.05, labbro: 1.6, nx: 40, ny: 26, allarga: 0.12 });
    const acqua = new THREE.Mesh(R(uniscieVeli([velo])), materialeAcqua(R, tempo, { colori: ['#2399c8', '#53c6e8', '#a7ecfb', '#ffffff'], velocita: 1, bianco: 0.04 }));
    acqua.name = 'cascata';
    acqua.renderOrder = 1;
    gruppo.add(acqua);
    // tempietto in cima, a destra della cresta
    const pezziLontani = [];
    const tv = D(1186, 236, zC - 6);
    tempietto(pezziLontani, tv.x, tv.y - 0.8, zC - 6, 1.6);
    const lont = new THREE.Mesh(R(unisci(pezziLontani)), toon(0xffffff, { vertexColors: true }));
    lont.name = 'tempietto';
    gruppo.add(lont);
  }

  // Alberi sulle cime (sagome dipinte).
  gruppo.add(createChiome(R, chiome));

  // ---- Nebbia alla base: banchi a sbuffi dal fondo della cascata fino a sotto il bordo della terrazza ----
  {
    // ogni banco scende solo fin dove una camera alta (y ≈ 11 sopra il bordo della terrazza) potrebbe vederlo:
    // sotto c'è il fondo opaco dell'abisso, così i banchi trasparenti coprono poco schermo
    const banco = (pxA, pxB, py, z, extra) => {
      const a = D(pxA, py, z), b = D(pxB, py, z);
      return { x0: a.x, x1: b.x, z, cima: a.y, sotto: Math.max(-34, Math.min(a.y - 4, 11 - 11 * (8.5 - z) / (8.5 - BORDO) - 1)), ...extra };
    };
    gruppo.add(creaNebbie(R, tempo, [
      banco(-500, 2200, 600, -150, { alto: 8, colore: '#5fb2e6', luce: '#c9efff', alfa: 0.86, vel: 0.8, deriva: 0.6, seme: 2 }),
      banco(600, 1320, 690, -123, { alto: 5, colore: '#a6e6fb', luce: '#ffffff', alfa: 0.97, vel: 1.9, deriva: 1.6, seme: 1 }),
      banco(560, 1360, 716, -117, { alto: 4.5, colore: '#8cdaf7', luce: '#f2fdff', alfa: 0.97, vel: 1.5, deriva: -1.1, seme: 7 }),
      banco(-600, 700, 592, -98, { alto: 6.5, colore: '#5fb5e8', luce: '#cff1ff', alfa: 0.8, vel: 1.0, deriva: 0.8, seme: 3 }),
      banco(1120, 2300, 602, -100, { alto: 6.5, colore: '#5fb5e8', luce: '#cff1ff', alfa: 0.8, vel: 1.0, deriva: -0.8, seme: 4 }),
      banco(-700, 690, 652, -62, { alto: 4, colore: '#74c3ee', luce: '#e2f8ff', alfa: 0.9, vel: 1.2, deriva: 1.0, seme: 5 }),
      banco(1110, 2400, 662, -62, { alto: 4, colore: '#74c3ee', luce: '#e2f8ff', alfa: 0.9, vel: 1.2, deriva: -1.0, seme: 8 }),
      banco(-900, 2600, 714, -34, { alto: 2.2, colore: '#9ad8f6', luce: '#f6feff', alfa: 1.0, vel: 1.3, deriva: -0.7, seme: 6 }),
    ]));
  }

  // Fondo dell'abisso: piano opaco color nebbia molto sotto la terrazza (copre qualunque buco tra i banchi).
  {
    const g = new THREE.PlaneGeometry(1200, 400);
    g.rotateX(-PI / 2);
    g.translate(0, -36, BORDO - 200.5);
    const m = new THREE.Mesh(R(g), R(new THREE.MeshBasicMaterial({ color: '#9fd6f2', fog: true })));
    m.name = 'abisso';
    gruppo.add(m);
  }

  // ---- Raggi del sole dall'alto a sinistra ----
  gruppo.add(creaBagliore(R, dalDisegno(40, 150, -360), 150, '#ffd27c', 0.9));
  gruppo.add(creaRaggi(R, tempo, [
    { da: [-62, 44, -88], verso: [0.6, -0.8], lungo: 84, largo0: 2.5, largo1: 13, alfa: 0.2, fase: 0 },
    { da: [-62, 44, -88], verso: [0.72, -0.69], lungo: 90, largo0: 2, largo1: 8, alfa: 0.16, fase: 2.1 },
    { da: [-62, 44, -88], verso: [0.5, -0.87], lungo: 76, largo0: 2, largo1: 9, alfa: 0.15, fase: 4.0 },
    { da: [-62, 44, -88], verso: [0.82, -0.57], lungo: 84, largo0: 1.5, largo1: 6, alfa: 0.12, fase: 5.3 },
    { da: [-62, 44, -88], verso: [0.66, -0.75], lungo: 70, largo0: 1, largo1: 4, alfa: 0.18, fase: 1.2 },
  ], '#ffd58e'));

  // ---- Terrazza: pavimento di grandi lastre (luce calda a chiazze a sinistra, più fredda a destra) ----
  {
    const W = 160, Z1 = 34, prof = Z1 - BORDO;
    const g = new THREE.PlaneGeometry(W, prof, 32, 8);
    g.rotateX(-PI / 2);
    g.translate(0, 0, (Z1 + BORDO) / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const caldo = new THREE.Color('#ffffff'), freddo = new THREE.Color('#d3cde6');
    for (let i = 0; i < p.count; i++) {
      _c.copy(caldo).lerp(freddo, clamp((p.getX(i) + 2) / 16, 0, 1) * 0.6);
      col.set([_c.r, _c.g, _c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
    mat.map = texturaLastreGrandi(R);
    mat.map.repeat.set(W / 16, prof / 16);
    mat.map.offset.set(0.5, -(prof / 16) % (1 / 8));          // una fila di lastre finisce giusta sul bordo
    mat.lightMap = texturaLuceChiazze(R);
    mat.lightMapIntensity = 7;
    // la luce a chiazze copre x ∈ [-30, 20], z ∈ [-6.5, 14]
    mat.lightMap.repeat.set(W / 50, prof / (14 - BORDO));
    mat.lightMap.offset.set(-(W / 2 - 30) / 50, -(Z1 - 14) / (14 - BORDO));
    const pav = new THREE.Mesh(R(g), mat);
    pav.name = 'pavimento';
    gruppo.add(pav);
  }

  // ---- Colonna spezzata con l'edera e lo stendardo (a sinistra), lanterna di pietra (a destra) ----
  // Stanno sul bordo della terrazza, ai lati: dietro i lottatori (z ≈ -5.5), dove le mette il disegno.
  const matPietra = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
  matPietra.map = texturaPietraLiscia(R);
  const pezziPietra = [], conContorno = [];
  const CX = -11.55, CZ = -5.5;
  {
    const pietra = '#e2e0dc', scura = '#c9c5c1';
    const blocco = (w, h, d, x, y, z, ry = 0, colore = pietra, rx = 0, rz = 0) => {
      const g = pezzo(new THREE.BoxGeometry(w, h, d), colore, matrice(x, y, z, rx, ry, rz));
      pezziPietra.push(uvScatola(g, 0.22));
      conContorno.push(g.clone());
    };
    blocco(2.45, 0.55, 2.45, CX, 0.27, CZ, 0.05, scura);                            // zoccolo
    blocco(1.68, 1.7, 1.68, CX, 0.55 + 0.85, CZ, 0.03);                             // fusto a rocchi
    blocco(1.64, 1.65, 1.64, CX + 0.03, 2.25 + 0.825, CZ, -0.04);
    blocco(1.66, 1.7, 1.66, CX - 0.03, 3.9 + 0.85, CZ, 0.05);
    blocco(1.62, 1.15, 1.62, CX + 0.01, 5.6 + 0.575, CZ, -0.02);
    blocco(2.5, 0.48, 2.5, CX, 6.75 + 0.24, CZ, 0.04, scura);                       // abaco del capitello
    blocco(2.3, 0.85, 2.3, CX - 0.05, 7.23 + 0.42, CZ, 0.02);                       // capitello, rotto in cima
    blocco(1.3, 0.72, 1.4, CX - 0.5, 8.0 + 0.3, CZ + 0.1, 0.3, pietra, 0.05, 0.12);
    blocco(0.8, 0.5, 0.9, CX + 0.5, 7.98 + 0.2, CZ - 0.2, -0.4, pietra, -0.1, -0.2);
    blocco(0.55, 0.42, 0.6, CX - 0.95, 8.48, CZ - 0.25, 0.7, pietra, 0.2, 0.3);
    // bastone dello stendardo con i pomelli (sporge a destra, davanti)
    const yb = 6.05, xb0 = CX + 0.84, xb1 = CX + 2.75, zb = CZ + 0.6;
    pezziPietra.push(uvScatola(pezzo(new THREE.CylinderGeometry(0.07, 0.07, xb1 - xb0, 8), '#7a5a3c', matrice((xb0 + xb1) / 2, yb, zb, 0, 0, PI / 2)), 0.5));
    pezziPietra.push(uvScatola(pezzo(new THREE.SphereGeometry(0.14, 8, 6), '#b08a4a', matrice(xb1, yb, zb)), 0.5));
    pezziPietra.push(uvScatola(pezzo(new THREE.CylinderGeometry(0.13, 0.13, 0.18, 8), '#6b5034', matrice(xb0 + 0.06, yb, zb, 0, 0, PI / 2)), 0.5));
  }
  // lanterna di pietra (tōrō): basamento, stelo, camera della luce con le finestrelle, tetto col muschio, pomo
  const LX = 11.4, LZ = -5.55, LS = 1.12;
  {
    const pietra = '#d6d2c4', muschio = '#b9c860';
    const posa = (x, y, z, ry = 0) => new THREE.Matrix4().multiplyMatrices(matrice(LX, 0, LZ, 0, 0.12, 0, LS, LS, LS), matrice(x, y, z, 0, ry, 0));
    const parte = (geo, colore, m, contorno = true) => { const g = pezzo(geo, colore, m); pezziPietra.push(uvScatola(g, 0.9)); if (contorno) conContorno.push(g.clone()); };
    parte(new THREE.BoxGeometry(1.35, 0.26, 1.35), pietra, posa(0, 0.13, 0));
    parte(new THREE.BoxGeometry(1.05, 0.22, 1.05), pietra, posa(0, 0.37, 0));
    parte(new THREE.CylinderGeometry(0.24, 0.29, 0.78, 8), pietra, posa(0, 0.87, 0));
    parte(new THREE.BoxGeometry(1.0, 0.2, 1.0), pietra, posa(0, 1.36, 0));
    parte(new THREE.BoxGeometry(0.8, 0.66, 0.8), pietra, posa(0, 1.79, 0));
    parte(new THREE.BoxGeometry(1.15, 0.12, 1.15), pietra, posa(0, 2.18, 0));
    parte(new THREE.ConeGeometry(1.0, 0.48, 4, 1), muschio, posa(0, 2.48, 0, PI / 4));
    parte(new THREE.CylinderGeometry(0.12, 0.16, 0.12, 8), pietra, posa(0, 2.76, 0));
    parte(new THREE.SphereGeometry(0.2, 10, 8), pietra, posa(0, 2.96, 0));
    for (const [x, z, ry] of [[-0.18, 0.405, 0], [0.18, 0.405, 0], [0.405, 0, PI / 2]]) parte(new THREE.PlaneGeometry(0.22, 0.28), '#3a4660', posa(x, 1.8, z, ry), false);
  }
  const pietre = new THREE.Mesh(R(unisci(pezziPietra)), matPietra);
  pietre.name = 'colonna-e-lanterna';
  // contorno: guscio delle parti grosse (non del bastone né delle finestrelle), normali mediate agli spigoli
  const contorni = new THREE.Mesh(R(guscioLiscio(unisci(conContorno))), materialeContorno(0.035));
  contorni.name = 'contorni';
  contorni.renderOrder = -1;
  gruppo.add(pietre, contorni);

  // Massi ai piedi della colonna e della lanterna, sassi lungo il bordo.
  {
    const ms = [];
    const roccia = '#cbc5bb', musch = '#93b04c';
    ms.push(masso(rnd, CX + 1.75, 0.28, CZ + 0.95, 1.05, 0.62, roccia, musch, 0.4));
    ms.push(masso(rnd, CX - 1.45, 0.2, CZ + 0.7, 0.72, 0.6, roccia, musch, 1.1));
    ms.push(masso(rnd, CX + 3.0, 0.12, CZ + 0.3, 0.45, 0.6, roccia, musch, 2.0));
    for (let i = 0; i < 8; i++) ms.push(masso(rnd, LX - 1.3 + rnd() * 2.8, 0.08, LZ + (rnd() - 0.3) * 1.5, 0.22 + rnd() * 0.24, 0.6, roccia, musch, rnd() * 6));
    for (let i = 0; i < 12; i++) {
      const lato = i % 2 ? 1 : -1;
      ms.push(masso(rnd, lato * (15 + rnd() * 18), 0.1, BORDO + 0.5 + rnd() * 1.4, 0.3 + rnd() * 0.55, 0.55, roccia, musch, rnd() * 6));
    }
    const geo = unisci(ms);
    const m = new THREE.Mesh(R(geo), toon(0xffffff, { vertexColors: true }));
    m.name = 'massi';
    const co = new THREE.Mesh(R(guscioLiscio(geo)), materialeContorno(0.03));
    co.renderOrder = -1;
    m.add(co);
    gruppo.add(m);
  }

  // Edera sulla colonna (sagome dipinte, un filo davanti alle facce): sale dal piede sul lato sinistro e davanti,
  // arriva al capitello e ricade.
  {
    const tex = texturaEdera(R, 23, false);
    const ed = [];
    const fronte = CZ + 0.86, latoSx = CX - 0.86, sole = [1.16, 1.1, 0.8], mezza = [1.02, 1.04, 0.9];
    ed.push({ x: CX - 0.45, y: 0.3, z: fronte, w: 1.9, h: 3.8, cella: 0, tinta: sole });
    ed.push({ x: CX - 0.55, y: 3.0, z: fronte + 0.01, w: 1.7, h: 3.6, cella: 0, tinta: sole });
    ed.push({ x: CX - 0.4, y: 5.2, z: fronte + 0.02, w: 1.8, h: 2.3, cella: 1, tinta: sole });
    ed.push({ x: CX + 0.4, y: 4.4, z: fronte + 0.03, w: 1.3, h: 2.8, cella: 2, tinta: mezza });
    ed.push({ x: CX - 0.6, y: 6.1, z: fronte + 0.25, w: 2.0, h: 2.1, cella: 2, tinta: sole });
    ed.push({ x: CX + 0.2, y: 1.0, z: fronte + 0.02, w: 1.4, h: 2.0, cella: 1, tinta: mezza });
    ed.push({ x: CX - 0.2, y: 2.6, z: fronte + 0.04, w: 1.3, h: 1.6, cella: 1, tinta: sole });
    ed.push({ x: CX, y: 0.0, z: fronte + 0.2, w: 3.0, h: 1.4, cella: 3, tinta: mezza });
    ed.push({ x: latoSx, y: 0.3, z: CZ + 0.25, w: 1.9, h: 4.2, cella: 0, ry: -PI / 2, tinta: sole });
    ed.push({ x: latoSx, y: 3.8, z: CZ - 0.1, w: 1.8, h: 3.8, cella: 0, ry: -PI / 2, tinta: sole });
    ed.push({ x: latoSx - 0.02, y: 6.2, z: CZ + 0.1, w: 1.9, h: 1.9, cella: 1, ry: -PI / 2, tinta: sole });
    ed.push({ x: CX - 1.3, y: 0.0, z: CZ + 1.35, w: 2.1, h: 1.2, cella: 1, tinta: sole });
    ed.push({ x: LX + 0.7, y: 0.0, z: LZ + 0.8, w: 1.3, h: 0.6, cella: 3, tinta: mezza });
    gruppo.add(createSpriteEdera(R, tex, ed));
  }

  // Stendardo rosso appeso al bastone, spinto a destra dal vento, col fondo strappato a lingue.
  {
    const mappa = texturaStendardo(R, { seme: 13, lingue: 4, fondo: 0.6, buchi: 5, rosso: '#c8392d', orlo: '#7a1d22' });
    const mat = materialeStendardo(R, tempo, mappa, { lunghezza: 5.6, spinta: [2.5, 0.9], onda: 0.3, vel: 1 });
    const st = creaStendardo(R, mat, { larghezza: 1.5, lunghezza: 5.6 });
    st.position.set(CX + 1.72, 6.02, CZ + 0.66);
    gruppo.add(st);
  }

  // Erba: ciuffi ai piedi della colonna, attorno alla lanterna, lungo il bordo ai lati e qualcuno nelle fughe.
  {
    const posti = [];
    const ciuffo = (x, z, s, tinta) => posti.push({ x, z, s, sy: 1, tinta });
    for (let i = 0; i < 38; i++) ciuffo(CX - 2.2 + rnd() * 5.6, BORDO + 0.2 + rnd() * 2.2, 0.55 + rnd() * 0.6, [1.05, 1.05, 0.85]);
    for (let i = 0; i < 34; i++) ciuffo(LX - 3.2 + rnd() * 6.5, BORDO + 0.2 + rnd() * 1.8, 0.5 + rnd() * 0.55, [1, 1, 0.92]);
    for (let i = 0; i < 40; i++) { const lato = i % 2 ? 1 : -1; ciuffo(lato * (14.5 + rnd() * 24), BORDO + 0.2 + rnd() * 2.5, 0.5 + rnd() * 0.6, [1, 1, 0.9]); }
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - 0.5) * 34, z = BORDO + 1 + rnd() * 17;
      if (Math.abs(x) < 8 && z > -3) continue;                  // dove si lotta il pavimento resta pulito
      ciuffo(x, z, 0.22 + rnd() * 0.18, [0.95, 1, 0.85]);
    }
    gruppo.add(creaErba(R, tempo, posti, { seme: 41, base: '#3f6b2c', punta: '#c2dc57' }));
  }

  // Foglie che volano dal bosco verso destra e cadono girando.
  gruppo.add(creaFoglie(R, tempo, {
    n: 54, seme: 77, min: [-30, -1, -26], dim: [60, 14, 27], vento: 2.4, caduta: 0.8, misura: 0.62,
    colori: ['#d4e64c', '#a8d342', '#f0dc52'],
  }));

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 6607, detriti: ['#d9cfc2', '#c2b2a8', '#ece5da', '#8fe2f6', '#9ccc3c', '#b5a99c'], polvere: ['#eef8ff', '#a9cfe6'] },
  };
}

// Chiome e edera usano lo stesso disegnatore di sagome.
function createChiome(R, lista) { return creaSprite(R, texturaChiome(R), lista, 'chiome'); }
function createSpriteEdera(R, tex, lista) { return creaSprite(R, tex, lista, 'edera'); }

// =============================================================================================
// Arena 4 — Rovine
// =============================================================================================

// Piazza di lastre più piccole a file sfalsate, grigie e lilla, con fughe scure dove spunta l'erba.
// 1024 px per 12 unità: file da 0.75 unità, lastre da 1.2 a 2.2 unità.
function texturaLastrePiccole(R) {
  return R(texturaCanvas(1024, 1024, (g, W) => {
    const rnd = casuale(404);
    const o = {
      fuga: '#4a4246', fugaLarga: 4, scheggia: 5, angoliRotti: 0.4, macchie: 50, dimMacchia: 12, puntini: 70, crepe: 0.3, bordo: 4,
      base: '#bfb2ac', chiaro: '#ddd2c9', scuro: '#9a8f8f', luce: 'rgba(255,248,236,0.5)', ombra: 'rgba(60,50,64,0.3)',
    };
    g.fillStyle = o.fuga; g.fillRect(0, 0, W, W);
    const toni = ['#c2aea6', '#bba9a4', '#c7b1a6', '#b4a4a3', '#bfaa9f', '#b9a69f', '#c5b1ab'];
    fileDiBlocchi(g, rnd, W, W, 16, 100, 185, o, (r2) => ({ ...o, base: toni[Math.floor(r2() * toni.length)] }));
    // muschio e fili d'erba nelle fughe
    for (let i = 0; i < 420; i++) {
      const riga = Math.floor(rnd() * 16) * (W / 16), x = rnd() * W;
      g.fillStyle = ['#6f8f38', '#93b545', '#b9cf55'][Math.floor(rnd() * 3)];
      for (const dx of [0, -W, W]) for (const dy of [0, -W, W]) {
        g.beginPath(); g.ellipse(x + dx, riga + dy + (rnd() - 0.5) * 3, 3 + rnd() * 5, 1.5 + rnd() * 2, 0, 0, PI * 2); g.fill();
      }
    }
  }, { ripeti: true, anisotropia: 16 }));
}

// Muro con le arcate (archi a tutto sesto) e la cima spezzata a blocchi: una sagoma coi fori, estrusa in profondità.
// Centrato in x, base a y = 0, spessore prof lungo z. opz: { lungo, alto, prof, archi, luce, imposta (dove parte
// l'arco), soglia (altezza del fondo dei fori), rotto (quanto è mangiata la cima, 0..1) }
function geoArcate(opz, rnd) {
  const { lungo, alto, prof, archi, luce, imposta, soglia = 0, rotto = 0.25 } = opz;
  const x0 = -lungo / 2, x1 = lungo / 2, r = luce / 2;
  const minimo = archi ? imposta + r + 0.45 : alto * 0.4;          // la cima rotta non scende sugli archi
  const forma = new THREE.Shape();
  forma.moveTo(x0, 0);
  forma.lineTo(x1, 0);
  const n = Math.max(3, Math.round(lungo / 0.8));
  let y = Math.max(minimo, alto * (1 - rnd() * rotto * 0.5));
  forma.lineTo(x1, y);
  for (let i = n - 1; i >= 0; i--) {
    if (rnd() < 0.5) y = Math.max(minimo, alto * (1 - rnd() * rotto));
    forma.lineTo(x0 + (lungo * (i + 1)) / n, y);
    forma.lineTo(x0 + (lungo * i) / n, y);
  }
  forma.lineTo(x0, 0);
  const passo = lungo / Math.max(1, archi);
  for (let k = 0; k < archi; k++) {
    const cx = x0 + passo * (k + 0.5);
    const foro = new THREE.Path();
    foro.moveTo(cx - r, soglia);
    foro.lineTo(cx + r, soglia);
    foro.lineTo(cx + r, imposta);
    foro.absarc(cx, imposta, r, 0, PI, false);
    foro.lineTo(cx - r, soglia);
    forma.holes.push(foro);
  }
  const g = new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false, curveSegments: 7 });
  g.translate(0, 0, -prof / 2);
  return g;
}

// Colonna rovinata: zoccolo, fusto (rotto a un'altezza), capitello solo se intera.
function colonnaRotta(pezzi, x, y, z, alto, raggio, intera, colore, ry = 0) {
  pezzi.push(pezzo(new THREE.BoxGeometry(raggio * 2.6, raggio * 0.9, raggio * 2.6), colore, matrice(x, y + raggio * 0.45, z, 0, ry, 0)));
  pezzi.push(pezzo(new THREE.CylinderGeometry(raggio * 0.92, raggio, alto, 8), colore, matrice(x, y + raggio * 0.9 + alto / 2, z, 0, ry, 0)));
  if (intera) {
    pezzi.push(pezzo(new THREE.BoxGeometry(raggio * 2.5, raggio * 0.7, raggio * 2.5), colore, matrice(x, y + raggio * 0.9 + alto + raggio * 0.35, z, 0, ry, 0)));
  } else {
    pezzi.push(pezzo(new THREE.CylinderGeometry(raggio * 0.6, raggio * 0.92, raggio * 0.5, 7), colore, matrice(x, y + raggio * 0.9 + alto + raggio * 0.2, z, 0.25, ry, 0.15)));
  }
}

// Il tempio in cima alla montagna: basamento a gradini, colonnato davanti, trabeazione, muri e una torre accanto.
function tempio(pezzi, x, y, z, s, colori) {
  const [luce, ombra] = colori;
  pezzi.push(pezzo(new THREE.BoxGeometry(30 * s, 2.2 * s, 12 * s), ombra, matrice(x, y + 1.1 * s, z)));
  pezzi.push(pezzo(new THREE.BoxGeometry(27 * s, 1.2 * s, 10.5 * s), luce, matrice(x, y + 2.8 * s, z)));
  for (let i = 0; i < 9; i++) pezzi.push(pezzo(new THREE.CylinderGeometry(0.75 * s, 0.85 * s, 8 * s, 8), luce, matrice(x - 12 * s + i * 3 * s, y + 7.4 * s, z + 4.2 * s)));
  pezzi.push(pezzo(new THREE.BoxGeometry(23 * s, 6.5 * s, 6 * s), ombra, matrice(x, y + 6.6 * s, z - 1.6 * s)));
  pezzi.push(pezzo(new THREE.BoxGeometry(28 * s, 1.6 * s, 10.5 * s), luce, matrice(x, y + 12.2 * s, z)));
  pezzi.push(pezzo(new THREE.BoxGeometry(26 * s, 1.1 * s, 9 * s), ombra, matrice(x, y + 13.5 * s, z)));
  // torre e muri rotti accanto
  pezzi.push(pezzo(new THREE.BoxGeometry(6 * s, 16 * s, 6 * s), luce, matrice(x + 19 * s, y + 8 * s, z - 2 * s)));
  pezzi.push(pezzo(new THREE.BoxGeometry(7 * s, 1 * s, 7 * s), ombra, matrice(x + 19 * s, y + 16.4 * s, z - 2 * s)));
  pezzi.push(pezzo(new THREE.BoxGeometry(10 * s, 7 * s, 3 * s), ombra, matrice(x + 27 * s, y + 3.5 * s, z - 3 * s)));
  pezzi.push(pezzo(new THREE.BoxGeometry(5 * s, 10 * s, 5 * s), luce, matrice(x - 19 * s, y + 5 * s, z - 3 * s)));
}

// Uccelli lontani: «V» piatte che girano in cerchi larghi e battono le ali, tutto nel vertex shader.
function creaUccelli(R, tempo, opz) {
  const n = opz.n ?? 10;
  const rnd = casuale(opz.seme ?? 88);
  const ali = [0, 0.04, 0, -0.5, 0.22, 0, -0.5, 0.1, 0, 0, 0.04, 0, -0.5, 0.1, 0, 0, -0.06, 0, -0.5, 0.22, 0, -1.05, 0.0, 0, -0.5, 0.1, 0];
  const v = [...ali];
  for (let i = 0; i < ali.length; i += 3) v.push(-ali[i], ali[i + 1], ali[i + 2]);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const d = new Float32Array(n * 4), e = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    d.set([opz.centro[0] + (rnd() - 0.5) * opz.largo, opz.centro[1] + rnd() * opz.alto, opz.centro[2] - rnd() * opz.prof, 5 + rnd() * 12], i * 4);
    e.set([(0.08 + rnd() * 0.1) * (rnd() < 0.5 ? -1 : 1), rnd() * PI * 2, 6 + rnd() * 3, 0.8 + rnd() * 0.5], i * 4);
  }
  geo.setAttribute('aD', new THREE.InstancedBufferAttribute(d, 4));
  geo.setAttribute('aE', new THREE.InstancedBufferAttribute(e, 4));
  geo.instanceCount = n;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: conNebbia({ uTempo: tempo, uColore: { value: new THREE.Color(opz.colore ?? '#3b4a6e') }, uMisura: { value: opz.misura ?? 1.4 } }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      uniform float uTempo, uMisura;
      attribute vec4 aD; attribute vec4 aE;
      void main() {
        float a = aE.y + aE.x * uTempo;
        float plana = step(0.25, sin(uTempo * 0.5 + aE.y * 3.0));           // a tratti planano con le ali ferme
        float ali = mix(sin(uTempo * aE.z + aE.y), 0.8, plana);
        vec3 p = position * vec3(1.0, ali, 1.0) * uMisura * aE.w;
        float inc = sin(a) * 0.25 * sign(aE.x);
        p.xy = vec2(p.x * cos(inc) - p.y * sin(inc), p.x * sin(inc) + p.y * cos(inc));
        vec3 c = vec3(aD.x + cos(a) * aD.w, aD.y + sin(uTempo * 0.7 + aE.y) * 0.6, aD.z + sin(a) * aD.w * 0.45);
        vec4 mvPosition = modelViewMatrix * vec4(c + p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uColore, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.DoubleSide, fog: true,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'uccelli';
  m.frustumCulled = false;
  return m;
}

function costruisciRovine(R) {
  const rnd = casuale(4409);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-rovine';
  const tempo = tempoArena();
  const aggiornamenti = [(dt, t) => { tempo.value = t; }];
  // come per la Cascata: la parte bassa del disegno si accorcia (il nostro pavimento arriva più in alto)
  const sch = (py) => (py < 160 ? py : 160 + (py - 160) * 0.753);
  const D = (px, py, z) => dalDisegno(px, py, z, sch);

  // Luci: sole bianco-caldo da sinistra in alto (come nel disegno), cielo azzurro, rimbalzo grigio della pietra.
  const sole = new THREE.DirectionalLight('#fff0da', 2.7);
  sole.position.set(-12, 14, 10);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#b3d5ff', '#b1a28f', 1.3);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo azzurro carico con tanti cumuli bianchi.
  const ORIZZONTE = '#cfe9f8';
  gruppo.add(creaCielo(R, {
    zenit: '#1670e0', alto: '#2b8cf0', medio: '#62b6f2', orizzonte: ORIZZONTE, fasce: [0.06, 0.04, 0.2, 0.26],
    dirSole: new THREE.Vector3(-0.6, 0.5, -0.6), alone: '#ffffff', forzaAlone: 0.25,
  }));
  const nebbia = new THREE.Fog('#bfe0f4', 100, 820);
  {
    const Z = -360, n = (px, py, w, h, k, extra = {}) => { const v = dalDisegno(px, py, Z); return { x: v.x, y: v.y, z: Z, w, h, k, ...extra }; };
    gruppo.add(creaNuvoleVR(R, {
      tempo, seme: 12, velocita: 1.4, largo: 1100,
      nuvole: [
        n(150, 40, 260, 110, 1), n(330, 90, 210, 98, 0, { specchio: true }), n(40, 160, 180, 72, 2), n(470, 22, 190, 70, 2),
        n(250, 200, 170, 62, 2), n(620, 60, 150, 54, 2, { specchio: true }), n(930, 66, 150, 56, 2), n(800, 18, 140, 46, 2),
        n(1330, 72, 250, 110, 0), n(1540, 30, 260, 110, 1, { specchio: true }), n(1630, 160, 190, 74, 2), n(1230, 150, 150, 56, 2),
        n(1520, 290, 180, 62, 2), n(1060, 165, 130, 48, 2), n(-250, 90, 240, 100, 0), n(1960, 100, 240, 100, 1),
      ],
    }));
  }

  // ---- Montagna a gradoni: tre fasce di pareti, alberi sulle cenge, il tempio in cima ----
  const matRoccia = R(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
  matRoccia.map = texturaVenature(R, 29);
  const pareti = [], chiome = [];
  const TONI_MONTE = { luce: '#e4dcd8', mezza: '#8ea5d6', ombra: '#4c72bf', buio: '#3d5fad', muschio: '#8fbd4c', muschioOmbra: '#4e8f72' };
  const TONI_ALTI = { luce: '#ebe5e4', mezza: '#9fb3dc', ombra: '#678dcc', buio: '#557abf', muschio: '#a2c662', muschioOmbra: '#6b9c8e' };
  const TONI_MEZZO = { luce: '#e7dfdb', mezza: '#95abd9', ombra: '#5880c6', buio: '#476ab6', muschio: '#95c055', muschioOmbra: '#5a957c' };
  const metti = (def) => {
    const cima = profiloDisegno(def.punti, def.z, sch, def.incresp ?? 0.7, def.seme ?? 0);
    const g = parete({ z: def.z, cima, rilievo: def.rilievo, seme: def.seme, toni: def.toni ?? TONI_MONTE, calo: def.calo ?? 0.3, passo: def.passo, ny: def.ny, sole: def.sole ?? 0.6, cella: def.cella, y0: def.y0 ?? -60 });
    pareti.push(g);
    if (def.chiome) chiomeSullaCima(chiome, rnd, cima, g, cima.x0, cima.x1, def.chiome);
    return { cima, g };
  };
  const VERDE_SOLE = [1.04, 1.04, 0.82], VERDE = [0.74, 0.92, 0.96], VERDE_LONTANO = [0.58, 0.82, 1.06];
  // fascia alta: le due cime col profilo del disegno
  const alta = metti({
    z: -250, seme: 21, rilievo: 11, passo: 20, cella: 3.0, ny: 24, toni: TONI_ALTI,
    punti: [[-130, 300], [150, 262], [230, 250], [300, 165], [380, 132], [440, 102], [520, 94], [600, 64], [660, 48], [720, 46], [780, 72], [860, 98], [950, 142], [1010, 120], [1060, 80], [1110, 52], [1180, 46], [1240, 64], [1320, 118], [1390, 172], [1440, 240], [1520, 300], [1800, 340]],
    chiome: { passo: 9, misura: [14, 22], sopra: 0.3, strati: 1, tintaSx: VERDE_SOLE, tintaDx: VERDE_LONTANO, salto: 0.55, velo: [0.25, 0.4], celle: [3, 3, 2] },
  });
  // fascia di mezzo: la grande cengia verde
  metti({
    z: -214, seme: 22, rilievo: 10, passo: 18, cella: 2.7, ny: 20, toni: TONI_MEZZO,
    punti: [[-140, 360], [160, 340], [260, 300], [380, 282], [470, 272], [560, 268], [660, 262], [760, 280], [860, 300], [940, 292], [1020, 252], [1120, 220], [1200, 214], [1270, 238], [1360, 272], [1450, 318], [1560, 372], [1810, 400]],
    chiome: { passo: 7, misura: [12, 20], sopra: 0.45, strati: 1, tintaSx: VERDE_SOLE, tintaDx: VERDE_LONTANO, salto: 0.55, velo: [0.18, 0.32], celle: [0, 1, 2, 2] },
  });
  // fascia bassa: le rupi sopra il bosco
  metti({
    z: -178, seme: 23, rilievo: 9, passo: 15, cella: 2.4, ny: 16,
    punti: [[-150, 490], [150, 474], [260, 452], [380, 440], [480, 446], [580, 466], [680, 458], [800, 444], [900, 430], [1000, 440], [1100, 468], [1200, 440], [1300, 420], [1400, 446], [1540, 476], [1820, 500]],
    chiome: { passo: 5, misura: [12, 20], sopra: 0.5, strati: 1, tintaSx: VERDE, tintaDx: VERDE_LONTANO, salto: 0.25, velo: [0.2, 0.3], celle: [0, 1, 1, 2] },
  });
  {
    // dalla fascia più vicina alla più lontana, e dopo gli altri oggetti opachi (early-z)
    const m = new THREE.Mesh(R(unisci(pareti.sort((a, b) => b.userData.zDavanti - a.userData.zDavanti))), matRoccia);
    m.name = 'montagna';
    m.renderOrder = 1;
    gruppo.add(m);
  }
  // cascate sulle pareti (strette, bianche e azzurre): [px sinistra, px destra, py cresta, py fondo, z]
  {
    const veli = [];
    for (const [pa, pb, pc, pf, z] of [
      [506, 560, 276, 560, -170], [572, 640, 282, 560, -170], [898, 978, 358, 560, -170], [552, 600, 200, 300, -206],
      [1236, 1304, 152, 250, -206], [890, 932, 282, 330, -206], [1118, 1150, 160, 232, -244], [584, 610, 488, 560, -150],
      [812, 876, 528, 600, -150], [664, 690, 562, 620, -150],
    ]) {
      const a = D(pa, pc, z), b = D(pb, pc, z), f = D(pa, pf, z);
      veli.push(geoVelo({ x0: a.x, x1: b.x, cima: a.y, fondo: f.y - 4, z, curva: 0, labbro: 0.6, nx: 6, ny: 14 }));
    }
    const acqua = new THREE.Mesh(R(uniscieVeli(veli)), materialeAcqua(R, tempo, { colori: ['#4aa9d6', '#8fd6f1', '#d9f5ff', '#ffffff'], velocita: 0.8, bianco: 0.12 }));
    acqua.name = 'cascate';
    acqua.renderOrder = 1;
    gruppo.add(acqua);
  }
  // tempio sulla cima di destra e rovine sulla cima di sinistra (lontani, toni pallidi)
  {
    const pz = [];
    const t = D(1145, 98, -246);
    tempio(pz, t.x, t.y - 3, -246, 1.25, ['#e6e4ea', '#b8bfd6']);
    const sx = D(690, 70, -246);
    pz.push(pezzo(new THREE.BoxGeometry(9, 9, 5), '#d6d6e2', matrice(sx.x - 4, sx.y - 2, -246)));
    pz.push(pezzo(new THREE.BoxGeometry(5, 14, 5), '#e4e2ea', matrice(sx.x + 4, sx.y, -246)));
    pz.push(pezzo(new THREE.BoxGeometry(14, 4, 6), '#b8bfd6', matrice(sx.x, sx.y - 6, -244)));
    const m = new THREE.Mesh(R(unisci(pz)), toon(0xffffff, { vertexColors: true }));
    m.name = 'tempio';
    gruppo.add(m);
  }

  // ---- Terreno più basso oltre la piazza (scende verso la montagna), bosco e nebbia ----
  {
    const g = new THREE.PlaneGeometry(700, 260, 70, 26).toNonIndexed();
    g.rotateX(-PI / 2);
    g.translate(0, 0, -10 - 130);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, -3.2 + Math.min(0, z + 10) * 0.075 + Math.sin(x * 0.11 + z * 0.07) * 0.8 + Math.sin(x * 0.031 - z * 0.05) * 1.6);
    }
    g.computeVertexNormals();
    const verde = new THREE.Color('#5d8f5a'), blu = new THREE.Color('#6f9cc4');
    coloraFacce(g, (n, c) => _c.copy(verde).lerp(blu, clamp((-c.z - 20) / 140, 0, 1)).multiplyScalar(0.92 + 0.08 * Math.sin(c.x * 0.3)));
    const m = new THREE.Mesh(R(g), toon(0xffffff, { vertexColors: true }));
    m.name = 'terreno';
    gruppo.add(m);
  }
  const quotaTerreno = (x, z) => -3.2 + Math.min(0, z + 10) * 0.075 + Math.sin(x * 0.11 + z * 0.07) * 0.8 + Math.sin(x * 0.031 - z * 0.05) * 1.6;

  // ---- Rovine: archi grandi ai lati della piazza, acquedotto a sinistra, arcate a destra, colonne in mezzo ----
  const matPietra = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
  matPietra.map = texturaBlocchi(R, 73);
  const pietra = '#e2ded8', pietraOmbra = '#c9c4c1', pietraLontana = '#d6d9e3';
  const vicini = [], lontani = [], conContorno = [];
  const metti3 = (lista, geo, colore, m, contorno = false) => { const g = pezzo(geo, colore, m); lista.push(g); if (contorno) conContorno.push(g.clone()); geo.dispose(); };
  // A sinistra: gradini bassi verso la piazza, il basamento e sopra il grande arco aperto (come nel disegno).
  const TS = 3.0;                                                  // quota della base dell'arco di sinistra
  const gradini = (x0, x1, z, prof, alto, colore) => {           // fila di gradini spezzata in blocchi
    for (let x = x0; x < x1 - 0.5;) {
      const w = Math.min(x1 - x, 2.2 + rnd() * 3.2), h = alto * (0.86 + rnd() * 0.14);
      metti3(vicini, new THREE.BoxGeometry(w - 0.06, h, prof), colore, matrice(x + w / 2, h / 2, z + (rnd() - 0.5) * 0.12, 0, (rnd() - 0.5) * 0.03, 0), true);
      x += w;
    }
  };
  gradini(-31, -10.3, -10.55, 0.9, 0.75, pietra);
  gradini(-31, -10.6, -11.45, 0.9, 1.5, pietraOmbra);
  metti3(vicini, new THREE.BoxGeometry(6.2, TS, 2.0), pietraOmbra, matrice(-14.2, TS / 2, -13.0), true);
  metti3(vicini, new THREE.BoxGeometry(2.2, TS, 2.0), pietraOmbra, matrice(-18.9, TS / 2, -13.4), true);
  gradini(-31, -11.2, -12.35, 0.9, 2.2, pietra);
  {
    const arco = geoArcate({ lungo: 5.6, alto: 7.0, prof: 1.5, archi: 1, luce: 2.9, imposta: 3.1, soglia: 0.2, rotto: 0.08 }, rnd);
    metti3(vicini, arco, pietra, matrice(-14.2, TS, -13.0), true);
    metti3(vicini, new THREE.BoxGeometry(6.0, 0.3, 1.75), pietraOmbra, matrice(-14.2, TS + 7.0, -13.0), true);   // cornice in cima
    for (const [x, w] of [[-16.25, 1.5], [-12.15, 1.5]]) metti3(vicini, new THREE.BoxGeometry(w, 0.24, 1.7), pietraOmbra, matrice(x, TS + 3.1, -13.0), true);   // capitelli all'imposta
    metti3(vicini, new THREE.BoxGeometry(0.8, 1.5, 0.8), pietra, matrice(-16.5, TS + 7.9, -13.0, 0, 0.1, 0), true); // pilastrini rotti
    metti3(vicini, new THREE.BoxGeometry(0.7, 0.9, 0.7), pietra, matrice(-14.8, TS + 7.6, -12.9, 0, -0.2, 0.08), true);
    metti3(vicini, new THREE.BoxGeometry(0.8, 1.9, 0.8), pietra, matrice(-11.8, TS + 8.1, -13.0, 0, 0.15, 0), true);
    metti3(vicini, new THREE.BoxGeometry(4.4, 0.22, 0.26), pietraOmbra, matrice(-14.2, TS + 8.2, -12.5), false);  // ringhiera spezzata
    // pilastro più alto al bordo del quadro
    metti3(vicini, new THREE.BoxGeometry(1.1, 9.8, 1.3), pietra, matrice(-18.9, TS + 4.9, -13.4), true);
    metti3(vicini, new THREE.BoxGeometry(1.45, 0.32, 1.6), pietraOmbra, matrice(-18.9, TS + 9.9, -13.4), true);
  }
  // A destra: muretto basso davanti, il basamento e l'arcata alta con due aperture.
  const TD = 2.0;
  gradini(10.0, 31, -10.75, 1.0, 0.7, pietra);
  gradini(10.2, 31, -11.85, 1.3, 1.4, pietraOmbra);
  metti3(vicini, new THREE.BoxGeometry(12.4, TD, 2.4), pietraOmbra, matrice(16.1, TD / 2, -13.7), true);
  {
    const arco = geoArcate({ lungo: 10.2, alto: 10.6, prof: 1.7, archi: 2, luce: 3.6, imposta: 3.3, soglia: 0.15, rotto: 0.08 }, rnd);
    metti3(vicini, arco, pietra, matrice(15.4, TD, -13.7), true);
    for (const [x, w] of [[10.62, 1.2], [15.4, 1.6], [20.18, 1.2]]) metti3(vicini, new THREE.BoxGeometry(w, 0.26, 1.95), pietraOmbra, matrice(x, TD + 3.3, -13.7), true);
    metti3(vicini, new THREE.BoxGeometry(10.7, 0.36, 2.0), pietraOmbra, matrice(15.4, TD + 7.3, -13.7), true);
    metti3(vicini, new THREE.BoxGeometry(1.0, 1.7, 1.0), pietra, matrice(10.8, TD + 10.8, -13.7, 0, 0.2, 0), true);
    // muretto più basso davanti, con un arco piccolo
    const piccolo = geoArcate({ lungo: 3.2, alto: 2.9, prof: 0.9, archi: 1, luce: 1.6, imposta: 1.2, soglia: 0, rotto: 0.35 }, rnd);
    metti3(vicini, piccolo, pietraOmbra, matrice(8.4, 0, -12.6, 0, 0.12, 0), true);
  }
  // blocchi caduti e gradini rotti lungo il bordo della piazza
  for (let i = 0; i < 16; i++) {
    const lato = i % 2 ? 1 : -1;
    const x = lato * (8.5 + rnd() * 6), z = -9.3 + rnd() * 0.8;
    metti3(vicini, new THREE.BoxGeometry(0.9 + rnd() * 1.4, 0.35 + rnd() * 0.5, 0.7 + rnd() * 0.6), rnd() < 0.5 ? pietra : pietraOmbra, matrice(x, 0.18, z, 0, (rnd() - 0.5) * 0.5, 0), true);
  }
  // la piazza finisce con due gradini e un muretto di sostegno che scende al terreno più basso
  metti3(vicini, new THREE.BoxGeometry(60, 0.5, 0.8), pietraOmbra, matrice(0, -0.25, -10.2), false);
  metti3(vicini, new THREE.BoxGeometry(60, 0.5, 0.8), pietraOmbra, matrice(0, -0.75, -11.0), false);
  metti3(vicini, new THREE.BoxGeometry(60, 3.4, 1.0), pietraOmbra, matrice(0, -2.7, -11.8), false);
  for (let i = 0; i < 9; i++) metti3(vicini, new THREE.BoxGeometry(1 + rnd() * 1.6, 0.45 + rnd() * 0.5, 0.8 + rnd() * 0.5), pietra, matrice(-7 + i * 1.7 + rnd(), -0.05, -9.8 - rnd() * 0.7, 0, (rnd() - 0.5) * 0.6, 0), true);
  // acquedotto a sinistra: arcate che vanno verso il fondo
  for (const [x, z, ry, lungo, alto, archi] of [[-19.2, -25, 1.22, 16, 8.4, 4], [-17.8, -43, 1.28, 18, 8.2, 4], [-16.2, -64, 1.33, 20, 8.0, 5]]) {
    const y = quotaTerreno(x, z) - 0.5;
    const luce = (lungo / archi) * 0.78;
    metti3(lontani, geoArcate({ lungo, alto, prof: 1.3, archi, luce, imposta: alto - luce / 2 - 1.1, soglia: 0, rotto: 0.18 }, rnd), pietra, matrice(x, y, z, 0, ry, 0));
  }
  // arcate a destra (più di fronte) e una fila più lontana
  {
    const y = quotaTerreno(14, -42) - 0.5;
    metti3(lontani, geoArcate({ lungo: 15, alto: 8.6, prof: 1.4, archi: 3, luce: 3.9, imposta: 5.5, soglia: 0, rotto: 0.2 }, rnd), pietra, matrice(14.5, y, -42, 0, -0.12, 0));
    const y2 = quotaTerreno(24, -70) - 0.5;
    metti3(lontani, geoArcate({ lungo: 12, alto: 9.5, prof: 1.3, archi: 3, luce: 3.0, imposta: 5.0, soglia: 0, rotto: 0.3 }, rnd), pietraLontana, matrice(26, y2, -70, 0, -0.3, 0));
  }
  // colonne e arcate in mezzo, lontane, che rimpiccioliscono
  for (const [x, z, alto, intera] of [[-9, -72, 6.5, true], [-5, -80, 4.2, false], [3, -86, 7.2, true], [7, -80, 3.2, false], [11, -95, 6.8, true], [-13, -100, 5.5, false], [-2, -112, 6.2, true], [16, -118, 5.0, false], [21, -60, 7.6, true], [-24, -92, 6.0, true], [-7, -96, 7.4, true], [5, -104, 4.8, false], [13, -76, 5.6, false], [-17, -78, 7.0, true], [9, -128, 7.0, true], [-11, -134, 6.4, true]]) {
    colonnaRotta(lontani, x, quotaTerreno(x, z) - 0.4, z, alto, 0.62, intera, z < -90 ? pietraLontana : pietra, rnd());
  }
  for (const [x, z, ry, lungo, alto, archi] of [[-3, -128, 0.05, 14, 7.5, 3], [24, -132, -0.2, 12, 8, 3], [-30, -140, 0.2, 14, 7, 3], [8, -150, 0, 10, 6, 2]]) {
    const y = quotaTerreno(x, z) - 0.5;
    metti3(lontani, geoArcate({ lungo, alto, prof: 1.2, archi, luce: (lungo / archi) * 0.74, imposta: alto - (lungo / archi) * 0.37 - 1.0, soglia: 0, rotto: 0.2 }, rnd), pietraLontana, matrice(x, y, z, 0, ry, 0));
  }
  {
    const gv = unisci(vicini);
    uvScatola(gv, 0.13);
    const m = new THREE.Mesh(R(gv), matPietra);
    m.name = 'rovine-vicine';
    const co = new THREE.Mesh(R(guscioLiscio(unisci(conContorno))), materialeContorno(0.045));
    co.name = 'contorni-rovine';
    co.renderOrder = -1;
    const gl = unisci(lontani);
    uvScatola(gl, 0.16);
    const ml = new THREE.Mesh(R(gl), matPietra);
    ml.name = 'rovine-lontane';
    gruppo.add(m, co, ml);
  }

  // ---- Alberi: bosco tra le rovine e alla base della montagna, cespugli fioriti ai piedi delle terrazze ----
  {
    const bosco = (x0, x1, z, y, passo, misura, tinta, velo, celle = [0, 1, 3]) => {
      for (let x = x0; x < x1; x += passo * (0.6 + rnd() * 0.7)) {
        const w = misura[0] + rnd() * (misura[1] - misura[0]), cella = celle[Math.floor(rnd() * celle.length)];
        const ch = 0.9 + rnd() * 0.2;
        chiome.push({ x, y: (y ?? quotaTerreno(x, z)) - w * 0.08, z: z + (rnd() - 0.5) * 3, w, h: w * (cella === 1 ? 0.62 : 0.5), cella, specchio: rnd() < 0.5, tinta: tinta.map((v) => v * ch), velo });
      }
    };
    bosco(-90, 90, -170, -12, 7, [14, 22], [0.8, 0.94, 1.0], 0.5);
    bosco(-80, 80, -150, null, 6, [11, 17], [0.82, 0.95, 1.0], 0.42);
    bosco(-70, 70, -120, null, 5, [9, 14], [0.84, 0.96, 1.0], 0.32);
    bosco(-60, 60, -95, null, 4.5, [7, 12], [0.86, 0.97, 0.98], 0.24);
    bosco(-46, -14, -56, null, 3.6, [5, 9], [0.88, 0.98, 0.96], 0.12);
    bosco(10, 48, -56, null, 3.6, [5, 9], [0.88, 0.98, 0.96], 0.12);
    bosco(-34, 34, -30, null, 3.2, [4, 7], [0.92, 1.0, 0.92], 0.05);
  }
  gruppo.add(createChiome(R, chiome));

  // Edera coi fiori gialli che ricade dagli archi e cespugli fioriti sulle terrazze.
  {
    const tex = texturaEdera(R, 31, true);
    const ed = [], sole = [1.12, 1.08, 0.86], om = [0.92, 1.0, 0.96];
    // arco di sinistra: tende che ricadono dalla cornice, tralci sui pilastri, cespugli fioriti sui gradini
    const zs = -12.15;
    ed.push({ x: -11.7, y: TS + 3.2, z: zs, w: 1.5, h: 3.3, cella: 2, tinta: sole });
    ed.push({ x: -16.4, y: TS + 2.6, z: zs, w: 1.3, h: 3.9, cella: 2, tinta: sole });
    ed.push({ x: -13.6, y: TS + 6.0, z: zs + 0.05, w: 3.0, h: 1.5, cella: 1, tinta: sole });
    ed.push({ x: -18.6, y: TS + 0.3, z: -12.2, w: 1.6, h: 5.0, cella: 0, tinta: sole });
    ed.push({ x: -18.4, y: TS + 7.6, z: -12.2, w: 1.8, h: 1.6, cella: 1, tinta: sole });
    ed.push({ x: -12.2, y: 0.05, z: -10.0, w: 2.4, h: 1.1, cella: 3, tinta: sole });
    ed.push({ x: -17.5, y: 1.45, z: -10.95, w: 3.4, h: 1.3, cella: 3, tinta: sole });
    ed.push({ x: -22.5, y: 1.45, z: -10.95, w: 3.0, h: 1.4, cella: 1, tinta: sole });
    ed.push({ x: -14.0, y: TS - 0.2, z: -11.85, w: 2.2, h: 1.0, cella: 3, tinta: sole });
    // arcata di destra
    const zd = -12.75;
    ed.push({ x: 10.55, y: TD + 3.0, z: zd, w: 1.5, h: 4.8, cella: 2, tinta: om });
    ed.push({ x: 15.4, y: TD + 1.0, z: zd, w: 1.4, h: 5.4, cella: 0, tinta: om });
    ed.push({ x: 20.2, y: TD + 4.2, z: zd, w: 1.8, h: 5.0, cella: 2, tinta: om });
    ed.push({ x: 17.6, y: TD + 8.4, z: zd + 0.05, w: 3.2, h: 2.0, cella: 1, tinta: sole });
    ed.push({ x: 12.6, y: TD + 8.9, z: zd + 0.05, w: 2.6, h: 1.6, cella: 1, tinta: sole });
    ed.push({ x: 14.0, y: 1.4, z: -11.15, w: 3.2, h: 1.3, cella: 3, tinta: sole });
    ed.push({ x: 20.5, y: 1.4, z: -11.15, w: 3.4, h: 1.4, cella: 3, tinta: om });
    ed.push({ x: 8.4, y: 2.6, z: -12.1, w: 2.0, h: 1.3, cella: 1, tinta: sole });
    // cespugli fioriti lungo la base delle rovine ai lati
    for (let i = 0; i < 9; i++) {
      const lato = i % 2 ? 1 : -1, x = lato * (9.5 + rnd() * 13);
      ed.push({ x, y: 0.0, z: -9.75 - rnd() * 0.3, w: 1.6 + rnd() * 1.4, h: 0.7 + rnd() * 0.5, cella: 3, tinta: sole, specchio: rnd() < 0.5 });
    }
    // sulle arcate lontane
    ed.push({ x: -18.4, y: 3.0, z: -24.0, w: 2.6, h: 3.2, cella: 2, tinta: om });
    ed.push({ x: 12.0, y: 1.5, z: -41.0, w: 3.0, h: 3.0, cella: 2, tinta: om });
    gruppo.add(createSpriteEdera(R, tex, ed));
  }

  // ---- Nebbia: fasce davanti al bosco della montagna e tra le rovine lontane ----
  {
    const banco = (pxA, pxB, py, z, extra) => {
      const a = D(pxA, py, z), b = D(pxB, py, z);
      return { x0: a.x, x1: b.x, z, cima: a.y, sotto: a.y - 9, ...extra };
    };
    gruppo.add(creaNebbie(R, tempo, [
      banco(-160, 1830, 500, -188, { alto: 6, colore: '#a3cfee', luce: '#eef9ff', alfa: 0.88, vel: 0.8, deriva: 0.5, seme: 1 }),
      banco(-160, 1830, 620, -132, { alto: 4.5, colore: '#b3d8f1', luce: '#ffffff', alfa: 0.85, vel: 1.0, deriva: -0.6, seme: 3 }),
      banco(-160, 1830, 688, -84, { alto: 2.6, colore: '#c3e1f3', luce: '#ffffff', alfa: 0.72, vel: 1.1, deriva: 0.8, seme: 4 }),
    ]));
  }

  // ---- Piazza: lastre piccole con l'erba nelle fughe ----
  const BORDO = -9.7;
  {
    const W = 120, Z1 = 34, prof = Z1 - BORDO;
    const g = new THREE.PlaneGeometry(W, prof);
    g.rotateX(-PI / 2);
    g.translate(0, 0, (Z1 + BORDO) / 2);
    const mat = R(toon(0xffffff, { nuovo: true }));
    mat.map = texturaLastrePiccole(R);
    mat.map.repeat.set(W / 10, prof / 10);
    mat.map.offset.set(0.5, -(prof / 10) % (1 / 16));
    const pav = new THREE.Mesh(R(g), mat);
    pav.name = 'pavimento';
    gruppo.add(pav);
  }
  // Erba: ciuffetti nelle fughe di tutta la piazza (non dove si lotta), ciuffi alti ai bordi e davanti agli angoli.
  {
    const posti = [];
    for (let i = 0; i < 170; i++) {
      const x = (rnd() - 0.5) * 44, z = BORDO + 0.3 + rnd() * 22;
      if (Math.abs(x) < 6.5 && z > -4 && z < 3) continue;
      posti.push({ x, z, s: 0.18 + rnd() * 0.16, tinta: [1, 1.04, 0.86] });
    }
    for (let i = 0; i < 46; i++) { const lato = i % 2 ? 1 : -1; posti.push({ x: lato * (7.5 + rnd() * 18), z: BORDO + 0.2 + rnd() * 1.4, s: 0.45 + rnd() * 0.45, tinta: [1.04, 1.04, 0.84] }); }
    for (let i = 0; i < 30; i++) posti.push({ x: -10.5 - rnd() * 14, z: -9.9 + rnd() * 0.4, s: 0.35 + rnd() * 0.3, tinta: [1, 1.04, 0.86] });
    gruppo.add(creaErba(R, tempo, posti, { seme: 43, base: '#47702e', punta: '#c6dc58' }));
  }

  // ---- Stendardi rossi con lo stemma, appesi ai bastoni degli archi ----
  {
    const mappa = texturaStendardo(R, { seme: 21, lingue: 2, fondo: 0.78, buchi: 2, stemma: true, rosso: '#c4372d', orlo: '#7b1c22', coloreStemma: '#efd6aa' });
    const mat = materialeStendardo(R, tempo, mappa, { lunghezza: 3.9, spinta: [0.25, 0.15], onda: 0.16, vel: 0.8 });
    const pezziB = [];
    for (const [x, y, z, w] of [[-11.95, TS + 3.85, -12.15, 1.05], [12.85, TD + 4.6, -13.6, 1.4]]) {
      const st = creaStendardo(R, mat, { larghezza: w, lunghezza: 3.9 });
      st.position.set(x, y, z);
      gruppo.add(st);
      pezziB.push(pezzo(new THREE.CylinderGeometry(0.06, 0.06, w + 0.7, 8), '#5b4634', matrice(x, y + 0.05, z, 0, 0, PI / 2)));
      for (const s of [-1, 1]) pezziB.push(pezzo(new THREE.SphereGeometry(0.11, 8, 6), '#b08a4a', matrice(x + s * (w / 2 + 0.35), y + 0.05, z)));
    }
    const b = new THREE.Mesh(R(unisci(pezziB)), toon(0xffffff, { vertexColors: true }));
    b.name = 'bastoni';
    gruppo.add(b);
  }

  // ---- Vita: uccelli lontani, petali e polvere che volano nella luce ----
  gruppo.add(creaUccelli(R, tempo, { n: 11, centro: [0, 26, -90], largo: 120, alto: 22, prof: 70, misura: 1.5, colore: '#40507a', seme: 91 }));
  gruppo.add(creaFoglie(R, tempo, {
    nome: 'petali', n: 60, seme: 57, min: [-28, 0, -24], dim: [56, 12, 24], vento: 1.5, caduta: 0.45, misura: 0.2, petali: true,
    colori: ['#fff6d8', '#ffe27a', '#f6f0ff'],
  }));

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7717, detriti: ['#dcd8d2', '#c3bfbd', '#ece9e3', '#a9b98a', '#c4372d', '#b5aaab'], polvere: ['#f2efe9', '#c7c2c6'] },
  };
}

// =============================================================================================
// Registrazione
// =============================================================================================
registraArena({
  id: 'cascata',
  nome: 'Cascata',
  descrizione: 'Una terrazza di lastre consumate davanti a una cascata enorme tra due rupi verdi: nebbia bianca alla base, cielo azzurro con grandi nuvole, la colonna spezzata con lo stendardo rosso e la lanterna di pietra.',
  coloreTema: '#36b9dc',
}, costruisciCascata);
registraArena({
  id: 'rovine',
  nome: 'Rovine',
  descrizione: 'Una piazza di lastre con l\'erba tra le fughe, grandi archi in rovina con gli stendardi rossi, colonnati che si perdono lontano e una montagna a gradoni piena di cascate, con un tempio in cima.',
  coloreTema: '#c4372d',
}, costruisciRovine);
