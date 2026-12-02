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
import { THREE, toon, materialeContorno, casuale, COLORI } from './stile.js';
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

// Rampa del cel shading per rocce e pietre lontane: l'ombra prende quasi solo la luce azzurra del cielo
// (come nei disegni), la mezzatinta e la luce piena il sole caldo.
function rampa(R, toni) {
  const dati = new Uint8Array(toni.length * 4);
  toni.forEach((v, i) => dati.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(dati, toni.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return R(t);
}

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
      fuga: '#7f7a86', fugaLarga: 4, scheggia: 3, angoliRotti: 0.35, macchie: 26, dimMacchia: 9, puntini: 24, crepe: 0.3, bordo: 3,
      base: '#ece8e2', chiaro: '#fffdf8', scuro: '#c9c3c4', luce: 'rgba(255,255,255,0.55)', ombra: 'rgba(120,110,125,0.32)',
    };
    g.fillStyle = o.fuga; g.fillRect(0, 0, W, W);
    fileDiBlocchi(g, rnd, W, W, 8, 95, 190, o, (r2) => {
      const t = 0.94 + r2() * 0.08;
      return { ...o, base: `rgb(${(236 * t) | 0},${(232 * t) | 0},${(226 * t * (0.98 + r2() * 0.04)) | 0})` };
    });
  }, { ripeti: true, anisotropia: 8 }));
}

// Venature della roccia: righe verticali chiare e scure su fondo quasi bianco (moltiplicano i colori dei vertici).
function texturaVenature(R, seme = 19) {
  return R(texturaCanvas(256, 256, (g, W) => {
    const rnd = casuale(seme);
    g.fillStyle = '#f2f0f4'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * W, l = 20 + rnd() * 110, scura = rnd() < 0.62;
      g.strokeStyle = scura ? 'rgba(70,72,110,0.30)' : 'rgba(255,255,255,0.55)';
      g.lineWidth = scura ? 1 + rnd() * 2.2 : 1 + rnd() * 3;
      for (const dx of [0, -W, W]) for (const dy of [0, -W, W]) {
        g.beginPath(); g.moveTo(x + dx, y + dy);
        g.bezierCurveTo(x + dx + (rnd() - 0.5) * 6, y + dy + l * 0.35, x + dx + (rnd() - 0.5) * 8, y + dy + l * 0.7, x + dx + (rnd() - 0.5) * 5, y + dy + l);
        g.stroke();
      }
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(80,80,120,0.18)' : 'rgba(255,255,255,0.4)'; g.fillRect(rnd() * W, rnd() * W, 2, 3 + rnd() * 6); }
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
    const toni = [['#1f4b47', 1, 0], ['#326b45', 0.93, 0.06], ['#5a983d', 0.8, 0.15], ['#92c043', 0.6, 0.27], ['#cbe263', 0.33, 0.42]];
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256;
      const grandi = [];
      if (k === 0) {
        for (let i = 0; i < 7; i++) { const u = i / 6; grandi.push([ox + 70 + u * 372 + (rnd() - 0.5) * 20, oy + 186 - Math.sin(u * PI) * 58 - rnd() * 14, 52 + Math.sin(u * PI) * 26 + rnd() * 10, rnd() * 6]); }
        for (let i = 0; i < 6; i++) grandi.push([ox + 64 + rnd() * 384, oy + 212, 38 + rnd() * 10, rnd() * 6]);
      } else if (k === 1) {
        grandi.push([ox + 256, oy + 116, 90, 0.3]);
        for (let i = 0; i < 6; i++) { const a = PI * (0.08 + 0.84 * (i / 5)); grandi.push([ox + 256 - Math.cos(a) * 112, oy + 176 - Math.sin(a) * 74, 50 + rnd() * 12, rnd() * 6]); }
        for (let i = 0; i < 4; i++) grandi.push([ox + 150 + rnd() * 212, oy + 212, 38, rnd() * 6]);
      } else if (k === 2) {
        for (let i = 0; i < 7; i++) grandi.push([ox + 52 + (i / 6) * 408, oy + 84 + rnd() * 22, 46 + rnd() * 14, rnd() * 6]);
        for (let i = 0; i < 7; i++) grandi.push([ox + 70 + rnd() * 372, oy + 140 + rnd() * 64, 22 + rnd() * 18, rnd() * 6]);
      } else {
        for (let i = 0; i < 9; i++) grandi.push([ox + 42 + (i / 8) * 428 + (rnd() - 0.5) * 14, oy + 200 - rnd() * 30, 30 + rnd() * 16, rnd() * 6]);
      }
      g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 508, 252); g.clip();
      ciuffiATono(g, grandi, toni);
      // ciuffetti di foglie dentro la massa
      g.globalCompositeOperation = 'source-atop';
      const piccoli = [];
      for (let i = 0; i < 110; i++) {
        const [cx, cy, cr] = grandi[Math.floor(rnd() * grandi.length)];
        const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * cr * 0.9;
        piccoli.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, 8 + rnd() * 9, rnd() * 6]);
      }
      piccoli.sort((p, q) => p[1] - q[1]);
      for (const [x, y, r, giro] of piccoli) {
        g.fillStyle = 'rgba(14,44,40,0.32)'; g.beginPath(); lobi(g, x + r * 0.22, y + r * 0.3, r, 6, giro); g.fill();
        g.fillStyle = 'rgba(236,255,170,0.22)'; g.beginPath(); lobi(g, x - r * 0.18, y - r * 0.22, r * 0.68, 6, giro); g.fill();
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
function creaSprite(R, tex, lista, nome) {
  const geo = R(new THREE.PlaneGeometry(1, 1));
  geo.translate(0, 0.5, 0);
  const celle = new Float32Array(lista.length);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: conNebbia({ uMappa: { value: null } }),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute float aCella;
      varying vec2 vUv; varying vec3 vTinta;
      void main() {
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
      uniform sampler2D uMappa;
      varying vec2 vUv; varying vec3 vTinta;
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(uMappa, vUv);
        if (t.a < 0.5) discard;
        gl_FragColor = vec4(t.rgb / t.a * vTinta, 1.0);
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
  });
  geo.setAttribute('aCella', new THREE.InstancedBufferAttribute(celle, 1));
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
  const { x0, x1, fondo, z, curva = 0.1, labbro = 1.2, nx = 30, ny = 22 } = opz;
  const cima = typeof opz.cima === 'function' ? opz.cima : () => opz.cima;
  const W = x1 - x0;
  const H = Math.max(cima(x0), cima(x1)) - fondo;
  const pos = [], xy = [], dim = [], idx = [];
  for (let j = 0; j <= ny; j++) {
    const t = j / ny, tt = t * t * 0.55 + t * 0.45;            // più righe vicino alla cresta
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = x0 + W * u;
      const top = cima(x), Y = (top - fondo) * tt;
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
      p1.push(i * 3.7 + (s.seme ?? 0), N, s.alfa ?? 1, s.vel ?? 1);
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
  const mat = R(new THREE.ShaderMaterial({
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
        float seme = vP1.x, N = vP1.y, vel = vP1.w;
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
  const m = new THREE.Mesh(geo, mat);
  m.name = 'nebbia';
  m.renderOrder = 2;
  return m;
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
        float w = s * s;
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
        float lato = 1.0 - smoothstep(0.35, 1.0, abs(vQ.x));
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
  const dente = (u) => { const q = u - Math.floor(u); return q < 0.78 ? q / 0.78 : (1 - q) / 0.22; };   // sale piano, scende ripido
  const rilievoIn = (x, y) => {
    const ond = Math.sin(y * 0.045 + f[0]) * 0.55 + Math.sin(y * 0.12 + f[1]) * 0.18;
    return rilievo * (0.62 * dente(x / passo + ond + f[2]) + 0.28 * dente(x / (passo * 0.37) + ond * 1.7 + f[3]) + 0.1 * Math.sin(x * 1.7 + y * 0.4));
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
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.07; uv[i * 2 + 1] = p.getY(i) * 0.03; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.userData.zCima = (x) => z + rilievoIn(x, cima(x)) - piega * piega * 0.35;   // dove mettere gli alberi della cima
  g.userData.zFaccia = (x, y) => z + rilievoIn(x, y);
  return g;
}

// Chiome lungo la cima di una parete, a file che scendono (bosco sui pendii alti). tinte: a sinistra e a destra
// (si mescolano lungo x); le file più basse sono più scure (all'ombra degli alberi sopra).
function chiomeSullaCima(lista, rnd, cima, g, x0, x1, opz) {
  const { passo = 4, misura = [6, 10], sopra = 0.4, tintaSx, tintaDx, celle = [0, 0, 1, 2], strati = 1, giu = 0.55, salto = 0 } = opz;
  for (let k = 0; k < strati; k++) {
    for (let x = x0 + rnd() * passo; x < x1; x += passo * (0.6 + rnd() * 0.6)) {
      if (salto && rnd() < salto) continue;
      const w = (misura[0] + rnd() * (misura[1] - misura[0])) * (1 - k * 0.1);
      const cella = celle[Math.floor(rnd() * celle.length)];
      const h = w * (cella === 1 ? 0.62 : 0.5) * (0.85 + rnd() * 0.3);
      const u = clamp((x - x0) / (x1 - x0), 0, 1);
      const ch = (0.92 + rnd() * 0.16) * (1 - k * 0.1);
      const t = [0, 1, 2].map((i) => (tintaSx[i] + (tintaDx[i] - tintaSx[i]) * u) * ch);
      const y = cima(x) - h * (1 - sopra) - k * h * giu;
      const z = (k === 0 ? g.userData.zCima(x) : g.userData.zFaccia(x, y + h * 0.3) + 0.6) + 0.8 + rnd() * 1.2 + k * 0.3;
      lista.push({ x, y, z, w, h, cella, specchio: rnd() < 0.5, tinta: t });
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
      fuga: '#5b4a4c', fugaLarga: 5, scheggia: 6, angoliRotti: 0.4, macchie: 140, dimMacchia: 22, puntini: 170, crepe: 0.45, bordo: 4,
      base: '#cdbcae', chiaro: '#ead9c5', scuro: '#a49390', luce: 'rgba(255,244,226,0.4)', ombra: 'rgba(80,58,66,0.26)',
    };
    g.fillStyle = o.fuga; g.fillRect(0, 0, W, W);
    const toni = ['#d0bdae', '#c9b8ad', '#d5c1ae', '#c4b5ae', '#ccb9a9', '#c7b4a7'];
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
    // grande pozza di luce che sfuma verso destra e verso il bordo
    const gr = g.createRadialGradient(W * 0.3, H * 0.42, 10, W * 0.36, H * 0.45, W * 0.46);
    gr.addColorStop(0, 'rgba(255,176,92,1)'); gr.addColorStop(0.5, 'rgba(250,150,72,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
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
        n(1420, 120, 240, 118, 0), n(1610, 60, 210, 100, 1, { specchio: true }), n(1270, 180, 170, 70, 1), n(1540, 205, 130, 52, 2),
        n(330, 38, 220, 86, 1, { tinta: caldo }), n(150, 115, 160, 64, 2, { tinta: caldo }), n(480, 118, 130, 48, 2, { tinta: tiepido }),
        n(810, 178, 150, 64, 0, { tinta: tiepido }), n(920, 210, 120, 42, 2), n(1060, 92, 190, 60, 3), n(800, 70, 180, 56, 3, { specchio: true }),
        n(640, 112, 140, 46, 3), n(1190, 34, 160, 52, 3), n(-260, 80, 220, 90, 0, { tinta: caldo }), n(1960, 120, 220, 90, 1),
      ],
    }));
  }

  // ---- Roccia: monti dietro, rupi ai lati della cascata, gradoni più bassi (cel shading cotto nei colori) ----
  const matRoccia = R(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
  matRoccia.map = texturaVenature(R);
  const chiome = [];
  const pareti = [];
  const SOLE = [1.18, 1.08, 0.7], CALDO = [1.06, 1.04, 0.84], OMBRA = [0.62, 0.86, 1.02], LONTANO = [0.78, 0.92, 1.04];
  const TONI_SOLE = { luce: '#efc596', mezza: '#c2a9b0', ombra: '#8697bf', buio: '#6d80ad' };
  const TONI_DX = { luce: '#d9c0ad', mezza: '#a9a9c4', ombra: '#7d93be', buio: '#6a80ae' };
  const TONI_LONTANI = { luce: '#dcc3a6', mezza: '#aeb2cc', ombra: '#8aa3c9', buio: '#7a93c0', muschio: '#9cc054', muschioOmbra: '#6a9a78' };
  const metti = (def) => {
    const cima = profiloDisegno(def.punti, def.z, sch, def.incresp ?? 0.6, def.seme ?? 0);
    const g = parete({ z: def.z, cima, rilievo: def.rilievo, seme: def.seme ?? 1, toni: def.toni, calo: def.calo, passo: def.passo, ny: def.ny });
    pareti.push(g);
    if (def.chiome) chiomeSullaCima(chiome, rnd, cima, g, cima.x0, cima.x1, def.chiome);
    return { cima, g };
  };
  // monte grande a sinistra: sommità coperta di bosco al sole
  metti({
    z: -190, seme: 11, rilievo: 6, passo: 12, incresp: 0.9, toni: { ...TONI_SOLE, luce: '#f2cf9c' },
    punti: [[-500, 330], [-120, 250], [60, 215], [140, 172], [215, 135], [300, 98], [380, 70], [452, 56], [525, 74], [600, 124], [660, 184], [720, 236], [800, 280]],
    chiome: { passo: 6, misura: [16, 24], sopra: 0.5, strati: 3, giu: 0.5, tintaSx: [1.22, 1.12, 0.7], tintaDx: [1.08, 1.06, 0.8], celle: [0, 0, 1, 2] },
  });
  // monte grande a destra
  metti({
    z: -175, seme: 12, rilievo: 6, passo: 12, incresp: 0.9, toni: TONI_LONTANI, calo: 0.6,
    punti: [[1180, 250], [1250, 206], [1330, 160], [1400, 124], [1452, 108], [1515, 116], [1590, 138], [1670, 152], [1800, 168], [2200, 210]],
    chiome: { passo: 6, misura: [15, 22], sopra: 0.5, strati: 2, giu: 0.5, tintaSx: [1.02, 1.04, 0.9], tintaDx: LONTANO },
  });
  // rupe vicina a sinistra della cascata (la faccia al sole)
  metti({
    z: -116, seme: 13, rilievo: 4.5, passo: 9, incresp: 0.5, toni: TONI_SOLE,
    punti: [[150, 560], [260, 470], [330, 398], [385, 338], [445, 284], [505, 236], [560, 207], [615, 212], [662, 234], [700, 254]],
    chiome: { passo: 4, misura: [10, 16], sopra: 0.4, strati: 2, giu: 0.45, tintaSx: SOLE, tintaDx: CALDO, celle: [0, 2, 2, 1] },
  });
  // rupe vicina a destra della cascata
  metti({
    z: -116, seme: 14, rilievo: 4.5, passo: 9, incresp: 0.5, toni: TONI_DX, calo: 0.7,
    punti: [[1225, 238], [1262, 207], [1300, 196], [1342, 214], [1392, 254], [1445, 298], [1505, 328], [1585, 350], [1672, 364], [1900, 392]],
    chiome: { passo: 4, misura: [10, 16], sopra: 0.4, strati: 2, giu: 0.45, tintaSx: CALDO, tintaDx: OMBRA, celle: [0, 2, 2, 1] },
  });
  // gradoni bassi col bosco (in ombra azzurra, mezzi nella nebbia)
  metti({
    z: -78, seme: 15, rilievo: 3, passo: 7, ny: 8, incresp: 0.4, toni: { ...TONI_DX, luce: '#c7b9b4' },
    punti: [[-300, 560], [160, 520], [262, 474], [345, 446], [420, 448], [486, 472], [548, 508], [606, 548], [660, 585]],
    chiome: { passo: 3, misura: [7, 11], sopra: 0.55, strati: 2, giu: 0.5, tintaSx: [0.8, 0.98, 1.0], tintaDx: [0.62, 0.86, 1.04], celle: [0, 1, 3] },
  });
  metti({
    z: -84, seme: 16, rilievo: 3, passo: 7, ny: 8, incresp: 0.4, toni: TONI_DX,
    punti: [[1110, 560], [1175, 486], [1240, 444], [1305, 422], [1385, 426], [1468, 446], [1565, 470], [1672, 492], [2000, 520]],
    chiome: { passo: 3, misura: [7, 11], sopra: 0.55, strati: 2, giu: 0.5, tintaSx: [0.68, 0.9, 1.04], tintaDx: [0.6, 0.84, 1.02], celle: [0, 1, 3] },
  });
  {
    const m = new THREE.Mesh(R(unisci(pareti)), matRoccia);
    m.name = 'rupi';
    gruppo.add(m);
  }

  // ---- La cascata ----
  {
    const zC = -127;
    const sx = D(675, 258, zC), dx = D(1245, 238, zC);
    const cresta = (x) => { const u = clamp((x - sx.x) / (dx.x - sx.x), 0, 1); return sx.y + (dx.y - sx.y) * u + Math.sin(u * PI) * 1.1; };
    const velo = geoVelo({ x0: sx.x - 2.5, x1: dx.x + 2.5, cima: cresta, fondo: -42, z: zC, curva: 0.05, labbro: 1.6, nx: 40, ny: 26 });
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
    const banco = (pxA, pxB, py, z, extra) => {
      const a = D(pxA, py, z), b = D(pxB, py, z);
      return { x0: a.x, x1: b.x, z, cima: a.y, sotto: a.y - 70, ...extra };
    };
    gruppo.add(creaNebbie(R, tempo, [
      banco(-500, 2200, 590, -150, { alto: 8, colore: '#8ccbed', luce: '#dff5ff', alfa: 0.88, vel: 0.8, deriva: 0.6, seme: 2 }),
      banco(590, 1330, 628, -123, { alto: 6.5, colore: '#bdeefd', luce: '#ffffff', alfa: 0.96, vel: 1.9, deriva: 1.6, seme: 1 }),
      banco(560, 1360, 676, -117, { alto: 6, colore: '#a8e4fa', luce: '#ffffff', alfa: 0.96, vel: 1.5, deriva: -1.1, seme: 7 }),
      banco(-600, 740, 598, -98, { alto: 6, colore: '#92d1f2', luce: '#eaf9ff', alfa: 0.92, vel: 1.0, deriva: 0.8, seme: 3 }),
      banco(1080, 2300, 606, -100, { alto: 6, colore: '#92d1f2', luce: '#eaf9ff', alfa: 0.92, vel: 1.0, deriva: -0.8, seme: 4 }),
      banco(-700, 2400, 668, -62, { alto: 4, colore: '#a1dbf6', luce: '#f2fcff', alfa: 0.94, vel: 1.2, deriva: 1.0, seme: 5 }),
      banco(-900, 2600, 712, -34, { alto: 2.3, colore: '#b5e5f9', luce: '#ffffff', alfa: 1.0, vel: 1.3, deriva: -0.7, seme: 6 }),
    ]));
  }

  // ---- Raggi del sole dall'alto a sinistra ----
  gruppo.add(creaRaggi(R, tempo, [
    { da: [-100, 78, -160], verso: [0.62, -0.78], lungo: 130, largo0: 5, largo1: 26, alfa: 0.26, fase: 0 },
    { da: [-100, 78, -160], verso: [0.76, -0.65], lungo: 140, largo0: 4, largo1: 18, alfa: 0.2, fase: 2.1 },
    { da: [-100, 78, -160], verso: [0.48, -0.88], lungo: 120, largo0: 4, largo1: 16, alfa: 0.18, fase: 4.0 },
    { da: [-100, 78, -160], verso: [0.86, -0.5], lungo: 130, largo0: 3, largo1: 12, alfa: 0.14, fase: 5.3 },
  ], '#ffd58e'));

  // ---- Terrazza: pavimento di grandi lastre (luce calda a chiazze a sinistra, più fredda a destra) ----
  const BORDO = -6.5;
  {
    const W = 160, Z1 = 34, prof = Z1 - BORDO;
    const g = new THREE.PlaneGeometry(W, prof, 32, 8);
    g.rotateX(-PI / 2);
    g.translate(0, 0, (Z1 + BORDO) / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const caldo = new THREE.Color('#ffffff'), freddo = new THREE.Color('#d3cde6');
    for (let i = 0; i < p.count; i++) {
      _c.copy(caldo).lerp(freddo, clamp((p.getX(i) + 2) / 16, 0, 1) * 0.85);
      col.set([_c.r, _c.g, _c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
    mat.map = texturaLastreGrandi(R);
    mat.map.repeat.set(W / 16, prof / 16);
    mat.map.offset.set(0.5, -(prof / 16) % (1 / 8));          // una fila di lastre finisce giusta sul bordo
    mat.lightMap = texturaLuceChiazze(R);
    mat.lightMapIntensity = 2.2;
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
  matPietra.map = texturaBlocchi(R);
  const pezziPietra = [], conContorno = [];
  const CX = -11.55, CZ = -5.5;
  {
    const pietra = '#e4e0d9', scura = '#cbc4bc';
    const blocco = (w, h, d, x, y, z, ry = 0, colore = pietra, rx = 0, rz = 0) => {
      const g = pezzo(new THREE.BoxGeometry(w, h, d), colore, matrice(x, y, z, rx, ry, rz));
      pezziPietra.push(uvScatola(g, 0.22));
      conContorno.push(g.clone());
    };
    blocco(2.45, 0.55, 2.45, CX, 0.27, CZ, 0.05, scura);                            // zoccolo
    blocco(1.68, 1.8, 1.68, CX, 0.55 + 0.9, CZ, 0.03);                              // fusto a rocchi
    blocco(1.64, 1.75, 1.64, CX + 0.03, 2.35 + 0.875, CZ, -0.04);
    blocco(1.66, 1.8, 1.66, CX - 0.03, 4.1 + 0.9, CZ, 0.05);
    blocco(1.62, 1.25, 1.62, CX + 0.01, 5.9 + 0.625, CZ, -0.02);
    blocco(2.5, 0.5, 2.5, CX, 7.15 + 0.25, CZ, 0.04, scura);                        // abaco del capitello
    blocco(2.3, 0.9, 2.3, CX - 0.05, 7.65 + 0.45, CZ, 0.02);                        // capitello, rotto in cima
    blocco(1.3, 0.75, 1.4, CX - 0.5, 8.45 + 0.3, CZ + 0.1, 0.3, pietra, 0.05, 0.12);
    blocco(0.8, 0.5, 0.9, CX + 0.5, 8.4 + 0.2, CZ - 0.2, -0.4, pietra, -0.1, -0.2);
    blocco(0.55, 0.42, 0.6, CX - 0.95, 8.95, CZ - 0.25, 0.7, pietra, 0.2, 0.3);
    // bastone dello stendardo con i pomelli (sporge a destra, davanti)
    const yb = 6.35, xb0 = CX + 0.84, xb1 = CX + 2.75, zb = CZ + 0.6;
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
    ed.push({ x: CX - 0.45, y: 0.3, z: fronte, w: 1.4, h: 3.5, cella: 0, tinta: sole });
    ed.push({ x: CX - 0.55, y: 3.1, z: fronte + 0.01, w: 1.2, h: 3.4, cella: 0, tinta: sole });
    ed.push({ x: CX - 0.35, y: 5.6, z: fronte + 0.02, w: 1.3, h: 2.1, cella: 1, tinta: sole });
    ed.push({ x: CX + 0.4, y: 4.6, z: fronte + 0.03, w: 1.0, h: 2.5, cella: 2, tinta: mezza });
    ed.push({ x: CX - 0.6, y: 6.6, z: fronte + 0.25, w: 1.6, h: 1.9, cella: 2, tinta: sole });
    ed.push({ x: CX + 0.2, y: 1.2, z: fronte + 0.02, w: 1.0, h: 1.6, cella: 1, tinta: mezza });
    ed.push({ x: CX, y: 0.0, z: fronte + 0.2, w: 2.8, h: 1.3, cella: 3, tinta: mezza });
    ed.push({ x: latoSx, y: 0.3, z: CZ + 0.25, w: 1.5, h: 4.0, cella: 0, ry: -PI / 2, tinta: sole });
    ed.push({ x: latoSx, y: 3.9, z: CZ - 0.1, w: 1.4, h: 3.6, cella: 0, ry: -PI / 2, tinta: sole });
    ed.push({ x: latoSx - 0.02, y: 6.8, z: CZ + 0.1, w: 1.5, h: 1.6, cella: 1, ry: -PI / 2, tinta: sole });
    ed.push({ x: CX - 1.3, y: 0.0, z: CZ + 1.35, w: 1.9, h: 1.1, cella: 1, tinta: sole });
    ed.push({ x: LX + 0.7, y: 0.0, z: LZ + 0.8, w: 1.3, h: 0.6, cella: 3, tinta: mezza });
    gruppo.add(createSpriteEdera(R, tex, ed));
  }

  // Stendardo rosso appeso al bastone, spinto a destra dal vento, col fondo strappato a lingue.
  {
    const mappa = texturaStendardo(R, { seme: 13, lingue: 4, fondo: 0.6, buchi: 5, rosso: '#c8392d', orlo: '#7a1d22' });
    const mat = materialeStendardo(R, tempo, mappa, { lunghezza: 5.0, spinta: [2.3, 1.0], onda: 0.28, vel: 1 });
    const st = creaStendardo(R, mat, { larghezza: 1.45, lunghezza: 5.0 });
    st.position.set(CX + 1.72, 6.32, CZ + 0.66);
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
    n: 46, seme: 77, min: [-30, -1, -26], dim: [60, 13, 27], vento: 2.4, caduta: 0.8, misura: 0.42,
    colori: ['#c7df45', '#9ccc3c', '#e9d64c'],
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
// Registrazione
// =============================================================================================
registraArena({
  id: 'cascata',
  nome: 'Cascata',
  descrizione: 'Una terrazza di lastre consumate davanti a una cascata enorme tra due rupi verdi: nebbia bianca alla base, cielo azzurro con grandi nuvole, la colonna spezzata con lo stendardo rosso e la lanterna di pietra.',
  coloreTema: '#36b9dc',
}, costruisciCascata);
