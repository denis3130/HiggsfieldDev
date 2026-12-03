// Arene di «Cieli in frantumi» (nome provvisorio): fondali 3D procedurali, luci, animazioni ambientali
// e il K.O. scenico (il perdente si schianta contro lo sfondo, che si crepa come vetro).
//
// Coordinate (vincolanti): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// la camera guarda verso -z da z ≈ +10…+18. Il fondale sta da z = -6 in giù; davanti solo cose basse ai lati.
// Niente texture esterne: solo geometrie procedurali e texture disegnate su canvas. Niente ombre in tempo reale.
// Per la camera del gioco: near ≈ 0.1, far ≥ 600 (nuvole e montagne arrivano a ~360 unità; il resto sfuma nella nebbia).
//
// Uso:
//   const arena = creaArena('tetti');
//   scena.add(arena.gruppo); scena.fog = arena.nebbia; scena.background = arena.sfondo;
//   ogni fotogramma: arena.aggiorna(dt, t);   al K.O.: arena.impatto(x, y, forza);   alla fine: arena.dispose();
import { THREE, toon, materialeContorno, casuale, COLORI } from './stile.js';

export const ARENE = [
  {
    id: 'tetti',
    nome: 'Tetti di Porto Vela',
    descrizione: 'Una grande terrazza di cotto sopra una cittadina di mare al tramonto: case pastello a gradoni, il campanile, i panni stesi e il mare che brilla d’oro.',
    coloreTema: '#ff8a5c',
  },
  {
    id: 'saline',
    nome: 'Saline di Cristallo',
    descrizione: 'Una distesa di sale bianco sotto il sole di mezzogiorno, con pozze turchesi che riflettono il cielo e guglie di cristallo azzurro-viola all’orizzonte.',
    coloreTema: '#4fd2dc',
  },
];

const PI = Math.PI;
const Z_FONDALE = -7;            // dove si crepa lo sfondo al K.O.
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const clamp = THREE.MathUtils.clamp;

// ---------------------------------------------------------------------------------------------
// Utilità
// ---------------------------------------------------------------------------------------------

// Raccoglie geometrie, materiali e texture creati per un'arena, per liberarli tutti in dispose().
// I materiali in cache di toon() NON passano da qui: sono condivisi con il resto del gioco.
function nuovaRaccolta() {
  const cose = new Set();
  const r = (x) => { cose.add(x); return x; };
  r.libera = () => { cose.forEach((x) => x.dispose && x.dispose()); cose.clear(); };
  return r;
}

// Matrice da posizione, rotazione (Euler XYZ, radianti) e scala.
function matrice(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

// Copia non indicizzata della geometria, trasformata e con un colore per vertice (pronta da unire).
function pezzo(geo, colore, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  _c.set(colore);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Unisce i pezzi in una sola geometria (una sola draw call): posizione, normale, colore e uv se tutti le hanno.
function unisci(pezzi) {
  let n = 0;
  for (const g of pezzi) n += g.attributes.position.count;
  const conUv = pezzi.every((g) => g.attributes.uv);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const uv = conUv ? new Float32Array(n * 2) : null;
  let o = 0;
  for (const g of pezzi) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
    g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) r.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  r.computeBoundingSphere();
  return r;
}

// Geometria a facce piatte (normali per faccia): look sfaccettato per cristalli e sassi.
function piatta(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}

// Texture disegnata su canvas (in sRGB). opz.ripeti → RepeatWrapping.
function texturaCanvas(w, h, disegna, opz = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  disegna(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opz.ripeti) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opz.anisotropia ?? 8;
  return t;
}

// Guscio per il contorno di una scatola: una scatola più grande vista dal retro (niente buchi agli spigoli).
function guscioScatola(w, h, d, m, t) {
  return pezzo(new THREE.BoxGeometry(w + 2 * t, h + 2 * t, d + 2 * t), COLORI.contorno, m);
}

// Pezzi di shader comuni.
const GLSL_RUMORE = /* glsl */`
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float rumore(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }`;

// ---------------------------------------------------------------------------------------------
// Cielo: cupola con gradiente (unico posto con sfumature), sole a disco netto con alone.
// Disegnata per prima, senza test di profondità e sempre sul piano lontano: non viene mai tagliata.
// specchio = true: sotto l'orizzonte rifà il cielo capovolto (lo si vede nelle pozze delle saline).
// ---------------------------------------------------------------------------------------------
function creaCielo(R, c) {
  const geo = R(new THREE.SphereGeometry(400, 32, 16));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uZenit: { value: new THREE.Color(c.zenit) },
      uAlto: { value: new THREE.Color(c.alto) },
      uMedio: { value: new THREE.Color(c.medio) },
      uOrizzonte: { value: new THREE.Color(c.orizzonte) },
      uSole: { value: new THREE.Color(c.sole ?? '#ffffff') },
      uAlone: { value: new THREE.Color(c.alone ?? '#ffffff') },
      uDirSole: { value: (c.dirSole ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
      uRaggio: { value: c.raggioSole ?? 0.0 },
      uForzaAlone: { value: c.forzaAlone ?? 0.0 },
      uSpecchio: { value: c.specchio ? 1 : 0 },
      uFasce: { value: new THREE.Vector4(...(c.fasce ?? [0.1, 0.08, 0.32, 0.28])) },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenit, uAlto, uMedio, uOrizzonte, uSole, uAlone, uDirSole;
      uniform float uRaggio, uForzaAlone, uSpecchio;
      uniform vec4 uFasce;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        if (uSpecchio > 0.5) d.y = abs(d.y);
        float h = max(d.y, 0.0);
        vec3 c = mix(uOrizzonte, uMedio, smoothstep(0.0, uFasce.x, h));
        c = mix(c, uAlto, smoothstep(uFasce.y, uFasce.z, h));
        c = mix(c, uZenit, smoothstep(uFasce.w, 0.9, h));
        float s = dot(d, uDirSole);
        c += uAlone * uForzaAlone * pow(max(s, 0.0), 10.0);
        if (uRaggio > 0.0) {
          c = mix(c, mix(c, uAlone, 0.3), step(cos(uRaggio * 1.7), s));    // anello netto, da cartone
          c = mix(c, uSole, step(cos(uRaggio), s));                          // disco
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'cielo';
  m.renderOrder = -1000;
  m.frustumCulled = false;
  // La cupola segue la camera: niente parallasse sull'orizzonte.
  m.onBeforeRender = (_r, _sc, cam) => {
    m.position.copy(cam.position);
    if (m.parent) m.parent.worldToLocal(m.position);
    m.updateMatrixWorld();
  };
  return m;
}

// ---------------------------------------------------------------------------------------------
// Nuvole: sagome disegnate su canvas (atlante 2×2), tutte in una geometria; scorrono piano in x nello shader.
// tipo 'tramonto': lunghe e piatte, illuminate da sotto. tipo 'mezzogiorno': cumuli e cirri bianchi.
// ---------------------------------------------------------------------------------------------
function atlanteNuvole(R, tipo, rnd) {
  const sera = tipo === 'tramonto';
  const toni = sera
    ? { ombra: '#c8789f', base: '#ff9d98', luce: '#ffd68f' }
    : { ombra: '#c3cdee', base: '#f4f7ff', luce: '#ffffff' };
  return R(texturaCanvas(1024, 512, (g) => {
    let appoggio = null;                               // canvas di lavoro per l'intersezione (solo al tramonto)
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256;
      const bolle = [];
      const allungata = sera || k === 3;               // in mezzogiorno l'ultima è un cirro sottile
      const n = allungata ? 9 : 7;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const x = ox + 70 + u * 372 + (rnd() - 0.5) * 30;
        const alt = allungata ? 22 + rnd() * 26 : 30 + Math.sin(u * PI) * 62 + rnd() * 16;
        const y = oy + 180 - (allungata ? 30 + rnd() * 30 : alt * 0.85);
        bolle.push([x, y, allungata ? 40 + rnd() * 38 : 34 + rnd() * 18 + Math.sin(u * PI) * 30, alt]);
      }
      const forma = (dx, dy, k2, ctx = g) => {
        ctx.beginPath();
        for (const [x, y, rx, ry] of bolle) { ctx.moveTo(x + dx + rx * k2, y + dy); ctx.ellipse(x + dx, y + dy, rx * k2, ry * k2, 0, 0, PI * 2); }
        ctx.fill();
      };
      g.save();
      g.beginPath(); g.rect(ox + 4, oy + 4, 504, 248); g.clip();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = toni.ombra; forma(0, 0, 1);
      g.globalCompositeOperation = 'source-atop';      // i toni successivi restano dentro la sagoma
      if (sera) {
        // al tramonto la luce arriva da sotto: bordo alto malva, corpo rosa, bordo basso d'oro
        g.fillStyle = toni.luce; forma(0, 6, 1);
        if (!appoggio) { appoggio = document.createElement('canvas'); appoggio.width = 1024; appoggio.height = 512; }
        const c2 = appoggio.getContext('2d');
        c2.globalCompositeOperation = 'source-over';
        c2.clearRect(0, 0, 1024, 512);
        c2.fillStyle = '#000'; forma(0, 6, 1, c2);
        c2.globalCompositeOperation = 'source-in';       // rosa solo dove le due sagome spostate si sovrappongono
        c2.fillStyle = toni.base; forma(0, -10, 1, c2);
        g.drawImage(appoggio, 0, 0);
      } else {
        g.fillStyle = toni.base; forma(-6, -14, 0.95);
        g.fillStyle = toni.luce; forma(-12, -26, 0.8);
      }
      g.restore();
    }
  }, { anisotropia: 1 }));
}

function creaNuvole(R, opz) {
  const rnd = casuale(opz.seme ?? 7);
  const tex = atlanteNuvole(R, opz.tipo, rnd);
  const pos = [], uv = [], centro = [], idx = [];
  for (const nv of opz.nuvole) {           // { x, y, z, w, h, k (0..3: cella dell'atlante) }
    const u0 = (nv.k % 2) * 0.5, v1 = 1 - Math.floor(nv.k / 2) * 0.5, v0 = v1 - 0.5;
    const b = pos.length / 3;
    const hw = nv.w / 2, hh = nv.h / 2;
    pos.push(nv.x - hw, nv.y - hh, nv.z, nv.x + hw, nv.y - hh, nv.z, nv.x + hw, nv.y + hh, nv.z, nv.x - hw, nv.y + hh, nv.z);
    uv.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v1, u0, v1);
    centro.push(nv.x, nv.x, nv.x, nv.x);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aCentro', new THREE.Float32BufferAttribute(centro, 1));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uMappa: { value: tex }, uTempo: { value: 0 }, uVel: { value: opz.velocita ?? 1.5 }, uLargo: { value: opz.largo ?? 760 }, uOpacita: { value: opz.opacita ?? 1 } },
    vertexShader: /* glsl */`
      uniform float uTempo, uVel, uLargo;
      attribute float aCentro;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float nx = mod(aCentro + uTempo * uVel + uLargo * 0.5, uLargo) - uLargo * 0.5;
        p.x += nx - aCentro;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMappa; uniform float uOpacita;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMappa, vUv);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(t.rgb, t.a * uOpacita);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'nuvole';
  m.renderOrder = -900;
  m.frustumCulled = false;
  m.userData.tempo = mat.uniforms.uTempo;
  return m;
}

// ---------------------------------------------------------------------------------------------
// K.O. scenico: crepa a raggiera sul fondale (resta per tutto il match), lampo, stella d'impatto,
// onda d'urto, nuvola di polvere a due toni e detriti che volano e ricadono (pool da 40, si spengono in 1.5 s).
// Tutto con tre InstancedMesh (+ il contorno dei detriti): al massimo 4 draw call, e solo mentre servono.
// ---------------------------------------------------------------------------------------------

// Disegno della crepa: cratere scuro al centro, crepe radiali frastagliate con ramificazioni, anelli spezzati.
// Linee scure con un bordo chiaro: si leggono sia sul cielo sia sulle case o sul mare.
function texturaCrepa(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(4242);
    const c = W / 2;
    const scuro = '#1a0f2c', chiaro = 'rgba(255,247,228,0.95)';
    // ammaccatura: alone scuro morbido attorno al punto d'impatto
    const al = g.createRadialGradient(c, c, 10, c, c, 190);
    al.addColorStop(0, 'rgba(26,15,44,0.55)'); al.addColorStop(0.5, 'rgba(26,15,44,0.2)'); al.addColorStop(1, 'rgba(26,15,44,0)');
    g.fillStyle = al; g.beginPath(); g.arc(c, c, 190, 0, PI * 2); g.fill();
    // crepe radiali
    const N = 12, raggi = [];
    for (let i = 0; i < N; i++) {
      let a = ((i + rnd() * 0.7) / N) * PI * 2, r = 30;
      const lung = 150 + rnd() * 92;
      const pts = [[c + Math.cos(a) * r, c + Math.sin(a) * r, r]];
      while (r < lung) {
        r = Math.min(lung, r + 16 + rnd() * 24);
        a += (rnd() - 0.5) * 0.3;
        pts.push([c + Math.cos(a) * r, c + Math.sin(a) * r, r]);
      }
      raggi.push({ pts, lung });
    }
    // ramificazioni
    const rami = [];
    for (const { pts } of raggi) {
      for (let j = 2; j < pts.length - 1; j++) {
        if (rnd() > 0.35) continue;
        const [x0, y0, r0] = pts[j];
        let a = Math.atan2(y0 - c, x0 - c) + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5);
        const ramo = [[x0, y0, r0]];
        let x = x0, y = y0;
        for (let k = 0; k < 3; k++) { x += Math.cos(a) * (14 + rnd() * 14); y += Math.sin(a) * (14 + rnd() * 14); a += (rnd() - 0.5) * 0.5; ramo.push([x, y, r0 + 30 * (k + 1)]); }
        rami.push({ pts: ramo, lung: r0 + 120 });
      }
    }
    // anelli spezzati che uniscono crepe vicine (effetto ragnatela del vetro)
    const vicino = (pts, rr) => pts.reduce((m, p) => (Math.abs(p[2] - rr) < Math.abs(m[2] - rr) ? p : m));
    const anelli = [];
    for (const rr of [72, 128, 182]) {
      for (let i = 0; i < N; i++) {
        if (rnd() < (rr > 150 ? 0.55 : 0.3)) continue;
        const A = raggi[i], B = raggi[(i + 1) % N];
        if (A.lung < rr || B.lung < rr) continue;
        const p = vicino(A.pts, rr), q = vicino(B.pts, rr);
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        const fuori = 1 + (rnd() - 0.3) * 0.12;
        anelli.push({ pts: [p, [c + (mx - c) * fuori, c + (my - c) * fuori, rr], q], lung: rr * 2.2 });
      }
    }
    const linee = [...raggi, ...rami, ...anelli];
    const traccia = (L, extra, colore) => {
      g.strokeStyle = colore; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let j = 1; j < L.pts.length; j++) {
        const [x0, y0, r0] = L.pts[j - 1], [x1, y1] = L.pts[j];
        g.lineWidth = Math.max(1.2, 9 * (1 - r0 / (L.lung + 20))) + extra;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
    };
    linee.forEach((L) => traccia(L, 5, chiaro));
    linee.forEach((L) => traccia(L, 0, scuro));
    // schegge chiare e scure tra le crepe vicino al centro (pezzi di fondale spinti dentro)
    for (let i = 0; i < N; i++) {
      const A = raggi[i].pts, B = raggi[(i + 1) % N].pts;
      if (A.length < 3 || B.length < 3) continue;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,250,240,0.42)' : 'rgba(26,15,44,0.42)';
      g.beginPath(); g.moveTo(A[0][0], A[0][1]); g.lineTo(A[2][0], A[2][1]); g.lineTo(B[2][0], B[2][1]); g.lineTo(B[0][0], B[0][1]); g.closePath(); g.fill();
    }
    // cratere centrale: poligono irregolare scuro con bordo chiaro e fondo ancora più scuro
    const crat = (r, col, bordo) => {
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * PI * 2, rr = r * (0.78 + rnd() * 0.4);
        const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      if (bordo) { g.lineWidth = bordo; g.strokeStyle = chiaro; g.stroke(); }
      g.fillStyle = col; g.fill();
    };
    crat(44, scuro, 7);
    crat(26, '#0b0614', 0);
  }, { anisotropia: 4 }));
}

// Scheggia: icosaedro deformato a facce piatte; per il contorno la stessa forma con normali "a palla" (guscio chiuso).
function geometrieScheggia(R) {
  const base = new THREE.IcosahedronGeometry(0.5, 0);
  const p = base.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    const h = Math.sin(_p.x * 12.9898 + _p.y * 78.233 + _p.z * 37.719) * 43758.5453;
    _p.multiplyScalar(0.72 + (h - Math.floor(h)) * 0.5);
    p.setXYZ(i, _p.x, _p.y, _p.z);
  }
  base.computeVertexNormals();
  const guscio = base.clone();
  const n = guscio.attributes.normal, q = guscio.attributes.position;
  for (let i = 0; i < q.count; i++) { _p.fromBufferAttribute(q, i).normalize(); n.setXYZ(i, _p.x, _p.y, _p.z); }
  return { geo: R(base), guscio: R(guscio) };
}

function creaImpatti(R, opz = {}) {
  const gruppo = new THREE.Group();
  gruppo.name = 'impatti';
  const rnd = casuale(opz.seme ?? 909);
  const Z = Z_FONDALE;
  const coloriDetriti = (opz.detriti ?? ['#ffffff']).map((c) => new THREE.Color(c));
  const polvere = new THREE.Color(opz.polvere?.[0] ?? '#f3e6d8');
  const polvereOmbra = new THREE.Color(opz.polvere?.[1] ?? '#bfa79a');
  const lampo = new THREE.Color(COLORI.scintilla);
  const bianco = new THREE.Color('#ffffff');
  let ora = 0;

  // 1) Crepe: decalcomanie sul piano z ≈ -7; si aprono in 0.12 s e restano.
  const MAXC = 10;
  const crepe = new THREE.InstancedMesh(R(new THREE.PlaneGeometry(1, 1)),
    R(new THREE.MeshBasicMaterial({ map: texturaCrepa(R), transparent: true, depthWrite: false, alphaTest: 0.02 })), MAXC);
  crepe.name = 'crepe'; crepe.count = 0; crepe.frustumCulled = false; crepe.renderOrder = 5;
  const listaCrepe = [];
  let prossimaCrepa = 0;

  // 2) Effetti piatti (lampo, onda d'urto, polvere, stella): forme disegnate nello shader, alfa per istanza.
  const MAXE = 44;
  const geoE = R(new THREE.PlaneGeometry(1, 1));
  const aAlfa = new THREE.InstancedBufferAttribute(new Float32Array(MAXE), 1).setUsage(THREE.DynamicDrawUsage);
  const aTipo = new THREE.InstancedBufferAttribute(new Float32Array(MAXE), 1).setUsage(THREE.DynamicDrawUsage);
  const aColore = new THREE.InstancedBufferAttribute(new Float32Array(MAXE * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aOmbra = new THREE.InstancedBufferAttribute(new Float32Array(MAXE * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geoE.setAttribute('aAlfa', aAlfa); geoE.setAttribute('aTipo', aTipo);
  geoE.setAttribute('aColore', aColore); geoE.setAttribute('aOmbra', aOmbra);
  const matE = R(new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      attribute float aAlfa; attribute float aTipo; attribute vec3 aColore; attribute vec3 aOmbra;
      varying vec2 vUv; varying float vAlfa; varying float vTipo; varying vec3 vColore; varying vec3 vOmbra;
      void main() {
        vUv = uv; vAlfa = aAlfa; vTipo = aTipo; vColore = aColore; vOmbra = aOmbra;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vAlfa; varying float vTipo; varying vec3 vColore; varying vec3 vOmbra;
      void main() {
        vec2 p = vUv - 0.5;
        float d = length(p) * 2.0;
        float a = 0.0;
        vec3 col = vColore;
        if (vTipo < 0.5) {                       // lampo: disco pieno, cuore bianco
          a = 1.0 - smoothstep(0.6, 1.0, d);
          col = mix(vColore, vec3(1.0), 1.0 - smoothstep(0.15, 0.45, d));
        } else if (vTipo < 1.5) {                // onda d'urto: anello sottile e netto
          a = smoothstep(0.78, 0.82, d) * (1.0 - smoothstep(0.95, 0.99, d));
        } else if (vTipo < 2.5) {                // sbuffo di polvere a due toni
          a = 1.0 - smoothstep(0.93, 1.0, d);
          float luce = length(p - vec2(-0.07, 0.09)) * 2.0;
          col = mix(vColore, vOmbra, step(0.94, luce));
        } else {                                 // stella d'impatto a 8 punte
          float ang = atan(p.y, p.x);
          float punte = 0.32 + 0.68 * pow(abs(cos(ang * 4.0)), 8.0);
          a = 1.0 - smoothstep(punte - 0.05, punte, d);
          col = mix(vColore, vec3(1.0), 1.0 - smoothstep(0.0, 0.35, d));
        }
        a *= vAlfa;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  const effetti = new THREE.InstancedMesh(geoE, matE, MAXE);
  effetti.name = 'effetti-ko'; effetti.frustumCulled = false; effetti.renderOrder = 6;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAXE; i++) effetti.setMatrixAt(i, zero);
  const listaE = Array.from({ length: MAXE }, () => ({ vivo: false, p: new THREE.Vector3(), v: new THREE.Vector3() }));

  // 3) Detriti: schegge toon con contorno (il contorno condivide le matrici delle istanze).
  const MAXD = 40;
  const sch = geometrieScheggia(R);
  const detriti = new THREE.InstancedMesh(sch.geo, toon(0xffffff, { morbido: true, istanze: 'detriti' }), MAXD);
  detriti.name = 'detriti'; detriti.frustumCulled = false;
  for (let i = 0; i < MAXD; i++) { detriti.setMatrixAt(i, zero); detriti.setColorAt(i, bianco); }
  const contornoDetriti = new THREE.InstancedMesh(sch.guscio, materialeContorno(0.07), MAXD);
  contornoDetriti.instanceMatrix = detriti.instanceMatrix;
  contornoDetriti.frustumCulled = false; contornoDetriti.renderOrder = -1;
  detriti.add(contornoDetriti);
  const listaD = Array.from({ length: MAXD }, () => ({
    vivo: false, nato: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), asse: new THREE.Vector3(1, 0, 0), forma: new THREE.Vector3(1, 1, 1),
  }));

  gruppo.add(crepe, effetti, detriti);
  // Effetti e detriti restano visibili (a scala zero) per i primi fotogrammi: così i loro shader si compilano
  // al caricamento (anche con renderer.compile) e non al primo K.O., dove uno scatto si noterebbe.
  let riscaldamento = 3;

  function slotLibero(lista) {
    let vecchio = 0;
    for (let i = 0; i < lista.length; i++) {
      if (!lista[i].vivo) return i;
      if (lista[i].nato < lista[vecchio].nato) vecchio = i;
    }
    return vecchio;                                  // pool pieno: si ricicla il più vecchio
  }

  // Matrice della crepa i: si apre di scatto in 0.12 s (da 35% a 100%) e poi resta ferma.
  function posaCrepa(i) {
    const c = listaCrepe[i];
    const u = clamp((ora - c.nata) / 0.12, 0, 1);
    const s = c.s * (0.35 + 0.65 * (1 - (1 - u) * (1 - u)));
    crepe.setMatrixAt(i, _m.compose(_p.set(c.x, c.y, c.z), _q.setFromAxisAngle(_s.set(0, 0, 1), c.rot), _s.set(s * c.sx, s, 1)));
    crepe.instanceMatrix.needsUpdate = true;
    if (u >= 1) c.finita = true;
  }

  function effetto(tipo, x, y, z, s0, s1, durata, colore, ombra = colore, v = null, alfa = 1) {
    const i = slotLibero(listaE);
    const e = listaE[i];
    Object.assign(e, { vivo: true, nato: ora, tipo, s0, s1, durata, eta: 0, rot: rnd() * PI * 2, alfa });
    e.p.set(x, y, z);
    e.v.copy(v ?? _p.set(0, 0, 0));
    aTipo.setX(i, tipo);
    aColore.setXYZ(i, colore.r, colore.g, colore.b);
    aOmbra.setXYZ(i, ombra.r, ombra.g, ombra.b);
    aTipo.needsUpdate = aColore.needsUpdate = aOmbra.needsUpdate = true;
  }

  // Il K.O.: (x, y) sul piano di lotta, forza 0…1 scala crepa, polvere e detriti.
  function impatto(x = 0, y = 2, forza = 1) {
    const f = clamp(Number.isFinite(forza) ? forza : 1, 0, 1);
    const k = 0.55 + 0.75 * f;

    // crepa
    const i = prossimaCrepa % MAXC;
    prossimaCrepa++;
    crepe.count = Math.min(MAXC, prossimaCrepa);
    listaCrepe[i] = { x, y, z: Z + 0.003 * i, rot: rnd() * PI * 2, s: 7.4 * k, sx: 0.9 + rnd() * 0.2, nata: ora };
    posaCrepa(i);

    // lampo, stella e onda d'urto
    effetto(0, x, y, Z + 0.25, 0.6 * k, 6 * k, 0.24, lampo);
    effetto(3, x, y, Z + 0.2, 3.0 * k, 9 * k, 0.3, lampo);
    effetto(1, x, y, Z + 0.3, 2.0 * k, 11 * k, 0.4, bianco, bianco, null, 0.85);

    // polvere
    const nP = Math.round(6 + 5 * f);
    for (let j = 0; j < nP; j++) {
      const a = (j / nP) * PI * 2 + rnd() * 0.5;
      const r = (1.0 + rnd() * 1.2) * k;                       // la polvere esce dal bordo del cratere
      const vel = (1.4 + rnd() * 2.0) * k;
      effetto(2, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, Z + 0.4 + rnd() * 0.8,
        (0.5 + rnd() * 0.4) * k, (1.5 + rnd() * 0.9) * k, 0.9 + rnd() * 0.5, polvere, polvereOmbra,
        _s.set(Math.cos(a) * vel, Math.sin(a) * vel * 0.7 + 0.6, 0.4 + rnd() * 0.6), 1);
    }

    // detriti
    const nD = Math.round(16 + 20 * f);
    for (let j = 0; j < nD; j++) {
      const s = slotLibero(listaD);
      const d = listaD[s];
      const a = rnd() * PI * 2;
      const vel = (4 + rnd() * 7) * (0.7 + 0.5 * f);
      d.vivo = true; d.nato = ora + j * 1e-4; d.eta = 0; d.durata = 1.0 + rnd() * 0.5;
      d.p.set(x + Math.cos(a) * 0.5 * k, y + Math.sin(a) * 0.5 * k, Z + 0.4);
      d.v.set(Math.cos(a) * vel, Math.sin(a) * vel + 3 + rnd() * 3, 1.5 + rnd() * 4.5);
      d.dim = (0.22 + rnd() * 0.34) * (0.75 + 0.45 * f);
      d.forma.set(1, 0.35 + rnd() * 0.5, 0.6 + rnd() * 0.6);
      d.asse.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      d.ang = rnd() * PI * 2; d.w = (rnd() - 0.5) * 20;
      detriti.setColorAt(s, coloriDetriti[Math.floor(rnd() * coloriDetriti.length)]);
    }
    detriti.instanceColor.needsUpdate = true;
    effetti.visible = detriti.visible = true;
  }

  function aggiorna(dt) {
    ora += dt;
    // crepe: si aprono di scatto (0.12 s) e poi restano
    for (let i = 0; i < crepe.count; i++) if (listaCrepe[i] && !listaCrepe[i].finita) posaCrepa(i);

    // effetti piatti
    if (effetti.visible) {
      let vivi = 0;
      for (let i = 0; i < MAXE; i++) {
        const e = listaE[i];
        if (!e.vivo) continue;
        e.eta += dt;
        const u = e.eta / e.durata;
        if (u >= 1) { e.vivo = false; effetti.setMatrixAt(i, zero); aAlfa.setX(i, 0); continue; }
        vivi++;
        e.p.addScaledVector(e.v, dt);
        e.v.multiplyScalar(Math.max(0, 1 - 1.8 * dt));
        let s;
        if (e.tipo === 2) {                                    // sbuffo: si gonfia nel primo 35% e poi si ritira
          s = u < 0.35 ? e.s0 + (e.s1 - e.s0) * (1 - (1 - u / 0.35) ** 2) : e.s1 * (1 - ((u - 0.35) / 0.65) ** 2.2);
        } else s = e.s0 + (e.s1 - e.s0) * (1 - (1 - u) * (1 - u));
        effetti.setMatrixAt(i, _m.compose(e.p, _q.setFromAxisAngle(_s.set(0, 0, 1), e.rot), _s.set(s, s, s)));
        aAlfa.setX(i, e.tipo === 2 ? e.alfa : e.alfa * (1 - u));
      }
      effetti.instanceMatrix.needsUpdate = true;
      aAlfa.needsUpdate = true;
      if (!vivi && riscaldamento === 0) effetti.visible = false;
    }

    // detriti: gravità, rimbalzo sul terreno, si rimpiccioliscono alla fine
    if (detriti.visible) {
      let vivi = 0;
      for (let i = 0; i < MAXD; i++) {
        const d = listaD[i];
        if (!d.vivo) continue;
        d.eta += dt;
        if (d.eta >= d.durata) { d.vivo = false; detriti.setMatrixAt(i, zero); continue; }
        vivi++;
        d.v.y -= 24 * dt;
        d.p.addScaledVector(d.v, dt);
        const r = d.dim * 0.3;
        if (d.p.y < r) { d.p.y = r; d.v.y = Math.abs(d.v.y) * 0.3; d.v.x *= 0.6; d.v.z *= 0.6; d.w *= 0.6; }
        d.ang += d.w * dt;
        const s = d.dim * Math.min(1, (d.durata - d.eta) / 0.35);
        detriti.setMatrixAt(i, _m.compose(d.p, _q.setFromAxisAngle(d.asse, d.ang), _s.set(s * d.forma.x, s * d.forma.y, s * d.forma.z)));
      }
      detriti.instanceMatrix.needsUpdate = true;
      if (!vivi && riscaldamento === 0) detriti.visible = false;
    }
    if (riscaldamento > 0) riscaldamento--;
  }

  // Toglie crepe, polvere e detriti (per esempio per rigiocare il match senza ricreare l'arena).
  function azzera() {
    crepe.count = 0; prossimaCrepa = 0; listaCrepe.length = 0;
    listaE.forEach((e, i) => { e.vivo = false; effetti.setMatrixAt(i, zero); });
    listaD.forEach((d, i) => { d.vivo = false; detriti.setMatrixAt(i, zero); });
    effetti.visible = detriti.visible = false;
  }

  return { gruppo, impatto, aggiorna, azzera };
}

// ---------------------------------------------------------------------------------------------
// Arena 1 — Tetti di Porto Vela: pezzi
// ---------------------------------------------------------------------------------------------
const MARE_Y = -8;                                            // il mare sta 8 unità sotto la terrazza
const larghezzaBaia = (z) => 0.23 * (14 - z);                // la baia si apre verso l'orizzonte (costa a ~1/3 dello schermo)

// Quota delle colline ai due lati della baia (dentro la baia è sotto il livello del mare).
function altezzaCollina(x, z) {
  const d = Math.abs(x) - larghezzaBaia(z);
  let y = MARE_Y - 2.5 + d * 0.78;
  y = Math.min(y, 30 + 7 * Math.sin(x * 0.045 + z * 0.02));
  y += Math.sin(x * 0.21 + z * 0.13) * 0.7 + Math.sin(x * 0.07 - z * 0.11) * 1.4;
  if (z < -150) y -= (-150 - z) * 0.5;                        // in fondo i promontori scendono in mare
  return y;
}

// Pavimento in cotto: 4×4 piastrelle con fuga chiara, piccole variazioni di tono e smusso da cartone.
function texturaCotto(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(31);
    const n = 4, t = W / n, fuga = 5;
    g.fillStyle = '#e2ae8c'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = i * t + fuga / 2, y = j * t + fuga / 2, s = t - fuga;
        const v = (rnd() - 0.5) * 0.14;
        const r = clamp(198 * (1 + v), 0, 255), gg = clamp(118 * (1 + v * 1.2), 0, 255), b = clamp(84 * (1 + v), 0, 255);
        g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(x, y, s, s);
        g.fillStyle = 'rgba(255,214,170,0.22)'; g.fillRect(x, y, s, 4); g.fillRect(x, y, 4, s);
        g.fillStyle = 'rgba(110,42,24,0.2)'; g.fillRect(x, y + s - 5, s, 5); g.fillRect(x + s - 5, y, 5, s);
        for (let k = 0; k < 7; k++) {                          // puntini del cotto
          g.fillStyle = rnd() < 0.5 ? 'rgba(120,50,28,0.25)' : 'rgba(255,200,150,0.25)';
          g.fillRect(x + 8 + rnd() * (s - 16), y + 8 + rnd() * (s - 16), 3, 3);
        }
      }
    }
  }, { ripeti: true }));
}

// Coppi dei tetti: canali verticali chiari/scuri con l'ombra di ogni coppo; il colore lo dà l'istanza.
function texturaTegole(R) {
  return R(texturaCanvas(256, 256, (g, W) => {
    const col = 8, righe = 5, w = W / col, h = W / righe;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, W);
    for (let c = 0; c < col; c++) {
      g.fillStyle = c % 2 ? '#e6dcd7' : '#ffffff';
      g.fillRect(c * w, 0, w, W);
      g.fillStyle = 'rgba(120,80,70,0.25)'; g.fillRect(c * w, 0, 2, W);
      for (let r = 0; r < righe; r++) {
        g.fillStyle = 'rgba(110,70,60,0.35)';
        g.beginPath(); g.ellipse(c * w + w / 2, r * h + h - 2, w * 0.48, h * 0.16, 0, 0, PI); g.fill();
      }
    }
  }, { ripeti: true }));
}

// Tetto a falde: prisma con il colmo lungo x, base 1×1 a y = 0, colmo a y = 1. Facce piatte, uv per le tegole.
function geometriaTetto() {
  const v = [], uv = [];
  const quad = (a, b, c, d, ua, ub, uc, ud) => { v.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  const A = [-0.5, 0, 0.5], B = [0.5, 0, 0.5], C = [0.5, 1, 0], D = [-0.5, 1, 0];
  const E = [-0.5, 0, -0.5], F = [0.5, 0, -0.5];
  quad(A, B, C, D, [0, 0], [1, 0], [1, 1], [0, 1]);            // falda davanti
  quad(F, E, D, C, [0, 0], [1, 0], [1, 1], [0, 1]);            // falda dietro
  v.push(...B, ...F, ...C, ...E, ...A, ...D);                  // timpani
  uv.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Mare: blu-viola vicino, rosa corallo dove riflette il cielo, righe d'onda chiare e la scia d'oro del sole.
function creaMare(R, c) {
  const geo = R(new THREE.PlaneGeometry(4000, 4000, 1, 1));
  geo.rotateX(-PI / 2);
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTempo: { value: 0 },
    uProfondo: { value: new THREE.Color(c.profondo) },
    uRiflesso: { value: new THREE.Color(c.riflesso) },
    uSchiuma: { value: new THREE.Color(c.schiuma) },
    uOro: { value: new THREE.Color(c.oro) },
    uDirSole: { value: c.dirSole.clone().normalize() },
  }]);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vMondo;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMondo = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uProfondo, uRiflesso, uSchiuma, uOro, uDirSole;
      varying vec3 vMondo;
      #include <fog_pars_fragment>
      ${GLSL_RUMORE}
      void main() {
        vec3 v = normalize(vMondo - cameraPosition);
        float fres = pow(1.0 - clamp(-v.y * 4.0, 0.0, 1.0), 2.0);
        vec3 col = mix(uProfondo, uRiflesso, fres);
        vec2 q = vec2(vMondo.x * 0.11, vMondo.z * 0.42 + uTempo * 0.18);
        float n = rumore(q) * 0.6 + rumore(q * 2.3 + vec2(13.1, uTempo * 0.1)) * 0.4;
        float fw = fwidth(n) * 1.5 + 0.002;
        float lontano = clamp(length(vMondo.xz - cameraPosition.xz) / 240.0, 0.0, 1.0);
        float righe = smoothstep(0.66 - fw, 0.66 + fw, n);
        col = mix(col, uSchiuma, righe * 0.3 * (1.0 - lontano));
        vec3 r = reflect(v, vec3(0.0, 1.0, 0.0));
        float sp = pow(max(dot(r, uDirSole), 0.0), 40.0);
        float scia = smoothstep(0.5 - fw, 0.5 + fw, n);
        col = mix(col, uOro, clamp(sp * 2.0, 0.0, 1.0) * mix(0.25, 1.0, scia));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    extensions: { derivatives: true },
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'mare';
  m.position.set(0, MARE_Y, -1200);
  m.userData.tempo = uni.uTempo;
  return m;
}

// Gabbiani: sagome a «M» piatte che girano larghe sopra la baia e battono le ali ogni tanto.
function creaGabbiani(R, rnd, n) {
  const ala = [0, 0.05, 0, -0.48, 0.27, 0, -0.48, 0.15, 0, 0, 0.05, 0, -0.48, 0.15, 0, 0, -0.07, 0, -0.48, 0.27, 0, -1.02, 0.0, 0, -0.48, 0.15, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: '#4b2f4f', side: THREE.DoubleSide })), n);
  mesh.name = 'gabbiani'; mesh.frustumCulled = false;
  const dati = [];
  for (let i = 0; i < n; i++) {
    dati.push({
      cx: (rnd() - 0.5) * 70, cy: 7 + rnd() * 9, cz: -45 - rnd() * 60, r: 6 + rnd() * 14,
      w: (0.12 + rnd() * 0.12) * (rnd() < 0.5 ? -1 : 1), fase: rnd() * PI * 2, battito: 7 + rnd() * 3, dim: 0.75 + rnd() * 0.35,
    });
  }
  mesh.userData.aggiorna = (t) => {
    for (let i = 0; i < n; i++) {
      const d = dati[i];
      const a = d.fase + d.w * t;
      const plana = Math.sin(t * 0.6 + d.fase * 3) > 0.2;     // a tratti planano con le ali ferme
      const ali = plana ? 0.85 : Math.sin(t * d.battito + d.fase);
      _p.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(t * 0.8 + d.fase) * 0.5, d.cz + Math.sin(a) * d.r * 0.45);
      _q.setFromAxisAngle(_s.set(0, 0, 1), Math.sin(a) * 0.25 * Math.sign(d.w));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim, d.dim * ali, d.dim)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// Panni stesi: teli su fili con la catenaria; il vento li muove nello shader (nessun costo per la CPU).
function creaPanni(R, rnd, fili, pezziFili) {
  const palette = ['#ffffff', '#fff3d6', '#8fc3ff', '#ff6b6b', '#ffd25e', '#7fd6a6', '#f7a8d0', '#5b7fe0'];
  const teli = [];
  for (const f of fili) {
    const a = new THREE.Vector3(...f.a), b = new THREE.Vector3(...f.b);
    const punto = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(_p.set(0, -f.cala * 4 * t * (1 - t), 0));
    // filo: 8 tratti sottili
    for (let i = 0; i < 8; i++) {
      const p0 = punto(i / 8), p1 = punto((i + 1) / 8);
      const l = p0.distanceTo(p1);
      const m = new THREE.Matrix4().lookAt(p0, p1, _s.set(0, 1, 0));
      m.setPosition(_p.addVectors(p0, p1).multiplyScalar(0.5));
      pezziFili.push(pezzo(new THREE.BoxGeometry(0.04, 0.04, l), '#3a3040', m));
    }
    // pali alle due estremità
    for (const p of [a, b]) pezziFili.push(pezzo(new THREE.CylinderGeometry(0.06, 0.07, f.palo, 6), '#4a3a3a', matrice(p.x, p.y - f.palo / 2, p.z)));
    const lung = a.distanceTo(b), yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
    let s = 0.25;
    while (s < lung - 0.5) {
      const w = 0.6 + rnd() * 0.75, h = 0.7 + rnd() * 0.75;
      if (s + w > lung - 0.2) break;
      const p = punto((s + w / 2) / lung);
      teli.push({ m: matrice(p.x, p.y, p.z, 0, yaw, 0, w, h, 1), colore: palette[Math.floor(rnd() * palette.length)] });
      s += w + 0.15 + rnd() * 0.3;
    }
  }
  const geo = R(new THREE.PlaneGeometry(1, 1, 3, 4));
  geo.translate(0, -0.5, 0);
  const tempo = { value: 0 };
  const mat = R(toon(0xffffff, { nuovo: true, lato: THREE.DoubleSide }));
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = tempo;
    sh.vertexShader = 'uniform float uTempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = vec3(position);
      float giu = clamp(-position.y, 0.0, 1.0);
      float fase = 0.0;
      #ifdef USE_INSTANCING
        fase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.4;
      #endif
      transformed.z += sin(uTempo * 2.6 + fase + position.x * 2.4) * 0.3 * giu;
      transformed.x += sin(uTempo * 1.7 + fase * 1.3) * 0.06 * giu;`);
  };
  mat.customProgramCacheKey = () => 'panni-al-vento';
  const mesh = new THREE.InstancedMesh(geo, mat, teli.length);
  teli.forEach((t, i) => { mesh.setMatrixAt(i, t.m); mesh.setColorAt(i, _c.set(t.colore)); });
  mesh.name = 'panni'; mesh.frustumCulled = false;
  mesh.userData.tempo = tempo;
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Arena 1 — Tetti di Porto Vela: montaggio
// ---------------------------------------------------------------------------------------------
const PASTELLI = ['#f6b3a7', '#f7d57e', '#f9c59b', '#a9dcc6', '#a8c8f0', '#f3e6cc', '#e9a0b6', '#c9b6ea', '#f28f78', '#fde8a8', '#fbf5ec', '#e7b98c'];
const COPPI = ['#c4673f', '#d27a4e', '#b85e3a', '#cf8a5c', '#a9553a'];
const PERSIANE = ['#3f8a63', '#2f7f8f', '#3d64a8', '#8a5a3c', '#4f9a7a'];
const LUCE_ACCESA = new THREE.Color('#ffd36e');
const LUCE_SPENTA = new THREE.Color('#2e2744');

// Linea dello sguardo che passa sopra il parapetto vista dalla camera più alta (y 7, z 18):
// quello che sta sotto non si vede mai, quindi non si costruisce (finestre e case nascoste).
const sguardoMinimo = (z) => 1.0 - 0.254 * (-5.6 - z);

function costruisciTetti(R) {
  const rnd = casuale(1201);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-tetti';
  const aggiornamenti = [];

  // Luci: sole caldo da davanti-destra (leggibilità dei lottatori) + cielo rosa / rimbalzo di cotto.
  const sole = new THREE.DirectionalLight('#ffd0a2', 2.7);
  sole.position.set(10, 12, 16);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#ffbccb', '#8f5040', 1.3);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo, nebbia del tramonto, nuvole lunghe illuminate da sotto.
  const dirSole = new THREE.Vector3(0.12, 0.045, -0.99).normalize();
  const ORIZZONTE = '#ffbe7c';
  gruppo.add(creaCielo(R, {
    zenit: '#5a58b4', alto: '#c779b6', medio: '#ff9a8c', orizzonte: ORIZZONTE,
    sole: '#fff5d6', alone: '#ffd27a', dirSole, raggioSole: 0.042, forzaAlone: 0.6, fasce: [0.1, 0.08, 0.3, 0.27],
  }));
  const nebbia = new THREE.Fog(ORIZZONTE, 40, 330);
  const nuvole = creaNuvole(R, {
    tipo: 'tramonto', seme: 77, velocita: 1.2, largo: 820,
    nuvole: [
      { x: -150, y: 46, z: -230, w: 150, h: 34, k: 0 }, { x: 40, y: 64, z: -250, w: 190, h: 40, k: 1 },
      { x: 175, y: 38, z: -220, w: 130, h: 30, k: 2 }, { x: -40, y: 28, z: -240, w: 120, h: 22, k: 3 },
      { x: 300, y: 56, z: -240, w: 160, h: 36, k: 0 }, { x: -300, y: 70, z: -250, w: 170, h: 40, k: 2 },
      { x: 110, y: 22, z: -235, w: 90, h: 16, k: 3 }, { x: -230, y: 24, z: -230, w: 100, h: 18, k: 1 },
    ],
  });
  gruppo.add(nuvole);
  aggiornamenti.push((dt, t) => { nuvole.userData.tempo.value = t; });

  // Mare.
  const mare = creaMare(R, { profondo: '#4b4c9c', riflesso: '#ff9d8e', schiuma: '#ffe0c8', oro: '#ffe6a0', dirSole });
  gruppo.add(mare);
  aggiornamenti.push((dt, t) => { mare.userData.tempo.value = t; });

  // Colline ai lati della baia: griglia a facce piatte, macchia mediterranea, terra e scogli.
  {
    const g = new THREE.PlaneGeometry(340, 250, 68, 50).toNonIndexed();
    g.rotateX(-PI / 2);
    g.translate(0, 0, -131);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, altezzaCollina(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const col = new Float32Array(p.count * 3);
    const toni = ['#6f8a4c', '#86a057', '#5f7b47', '#c79b63', '#a7826b', '#b9a06a'].map((c) => new THREE.Color(c));
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const n = Math.sin(x * 0.31 + z * 0.17) + Math.sin(x * 0.13 - z * 0.29) + (rnd() - 0.5) * 0.8;
      let c = n > 0.5 ? toni[1] : n < -0.6 ? toni[2] : toni[0];
      if (y < MARE_Y + 1.6) c = toni[4];                     // scogli sulla riva
      else if (y > 22 || n > 1.3) c = n > 0 ? toni[3] : toni[5];
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const colline = new THREE.Mesh(R(g), toon(0xffffff, { vertexColors: true }));
    colline.name = 'colline';
    gruppo.add(colline);
  }

  // ---- Case: a mano quelle vicine ai lati della terrazza, a gradoni sulle colline le altre ----
  const case_ = [];
  const vicine = [
    // x, z, larghezza, profondità, quota del tetto, colore, tetto
    [-14.6, -10.6, 5.4, 4.4, 4.2, '#f6b3a7', 'piano'],
    [-20.4, -15.6, 5.6, 4.8, 6.6, '#f7d57e', 'piano'],
    [-12.4, -21.8, 4.6, 4.2, 3.2, '#c9b6ea', 'falde'],
    [14.8, -11.2, 5.0, 4.4, 3.8, '#ffd36b', 'piano'],
    [20.2, -15.9, 5.8, 4.8, 6.2, '#f9c59b', 'falde'],
    [13.0, -22.2, 4.4, 4.0, 2.8, '#e9a0b6', 'piano'],
  ];
  for (const [x, z, w, d, cima, colore, tetto] of vicine) {
    case_.push({ x, z, w, d, y0: altezzaCollina(x, z), cima, colore, tetto, yaw: (rnd() - 0.5) * 0.08, vicina: true, persiane: PERSIANE[Math.floor(rnd() * PERSIANE.length)] });
  }
  const CAMPANILE = { x: -27, z: -55 };
  const FARO = { x: -43, z: -160 };
  const occupato = (x, z, m = 0) => case_.some((c) => Math.abs(c.x - x) < c.w / 2 + m && Math.abs(c.z - z) < c.d / 2 + m)
    || Math.hypot(x - CAMPANILE.x, z - CAMPANILE.z) < 4 + m;
  for (let z = -27; z > -176; z -= 5 + rnd() * 1.6) {
    for (const lato of [-1, 1]) {
      const W = larghezzaBaia(z);
      let x = W + 1 + rnd() * 2.5;
      const fine = W + Math.min(40, 4 + 0.45 * (14 - z));
      while (x < fine) {
        const w = 3.4 + rnd() * 2.6, d = 3.4 + rnd() * 1.6;
        const xx = lato * (x + w / 2), zz = z + (rnd() - 0.5) * 1.4;
        const y0 = altezzaCollina(xx, zz);
        const h = 2.8 + rnd() * 3.8;
        const densita = z > -110 ? 0.9 : 0.75;
        if (y0 > MARE_Y + 0.4 && y0 < 21 && y0 + h > sguardoMinimo(zz) && rnd() < densita && !occupato(xx, zz, 0.3)) {
          case_.push({
            x: xx, z: zz, w, d, y0, cima: y0 + h, colore: PASTELLI[Math.floor(rnd() * PASTELLI.length)],
            tetto: rnd() < 0.55 ? 'falde' : 'piano', yaw: -lato * (0.2 + rnd() * 0.25), persiane: PERSIANE[Math.floor(rnd() * PERSIANE.length)],
          });
        }
        x += w + 0.3 + rnd() * 1.6;
      }
    }
  }

  // Istanze: corpi delle case + cornicioni + comignoli (scatole), tetti a falde, vetri, persiane.
  const scatole = [], tetti = [], vetri = [], persiane = [];
  for (const c of case_) {
    const base = c.y0 - 3.5, alt = c.cima - base;
    const rot = matrice(0, 0, 0, 0, c.yaw, 0);
    const loc = (lx, ly, lz) => _p.set(lx, 0, lz).applyMatrix4(rot).add(_s.set(c.x, ly, c.z)).clone();
    scatole.push({ m: matrice(c.x, base + alt / 2, c.z, 0, c.yaw, 0, c.w, alt, c.d), colore: c.colore });
    if (c.tetto === 'falde') {
      tetti.push({ m: matrice(c.x, c.cima, c.z, 0, c.yaw, 0, c.w + 0.45, 0.32 * c.d + 0.4, c.d + 0.45), colore: COPPI[Math.floor(rnd() * COPPI.length)] });
      if (rnd() < 0.45) { const q = loc(c.w * 0.25, 0, -c.d * 0.15); scatole.push({ m: matrice(q.x, c.cima + 0.9, q.z, 0, c.yaw, 0, 0.45, 1.5, 0.45), colore: '#f1e4d2' }); }
    } else {
      scatole.push({ m: matrice(c.x, c.cima + 0.1, c.z, 0, c.yaw, 0, c.w + 0.3, 0.26, c.d + 0.3), colore: '#fbf3e6' });
      if (!c.vicina && rnd() < 0.35) { const q = loc((rnd() - 0.5) * c.w * 0.4, 0, -c.d * 0.2); scatole.push({ m: matrice(q.x, c.cima + 0.7, q.z, 0, c.yaw, 0, 1.5, 1.4, 1.5), colore: c.colore }); }
    }
    // finestre sulla facciata (+z locale), piano per piano dall'alto
    const colonne = Math.max(1, Math.floor((c.w - 0.5) / 1.5));
    const passo = c.w / colonne;
    const conPersiane = rnd() < 0.8;
    for (let y = c.cima - 1.35; y > c.y0 + 0.9 && y > sguardoMinimo(c.z) - 0.6; y -= 2.6) {
      for (let k = 0; k < colonne; k++) {
        if (!c.vicina && rnd() < 0.12) continue;
        const lx = -c.w / 2 + passo * (k + 0.5);
        const q = loc(lx, y, c.d / 2 + 0.03);
        vetri.push({ m: matrice(q.x, q.y, q.z, 0, c.yaw, 0, 0.56, 0.86, 1), accesa: rnd() < 0.28 });
        if (conPersiane) {
          for (const sx of [-1, 1]) {
            const r = loc(lx + sx * 0.46, y, c.d / 2 + 0.05);
            persiane.push({ m: matrice(r.x, r.y, r.z, 0, c.yaw, 0, 0.34, 0.86, 1), colore: c.persiane });
          }
        }
      }
    }
  }

  // ---- Campanile, faro e barche a vela: pezzi uniti a colori per vertice (una draw call) ----
  const pezziEdifici = [];
  {
    const { x, z } = CAMPANILE;
    const y0 = altezzaCollina(x, z);
    const ocra = '#f2cf98', bianco = '#fff4e2', scuro = '#3b2a40', maiolica = '#3e9b85';
    const H = 12;
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(3.2, H + 4, 3.2), ocra, matrice(x, y0 + (H - 4) / 2, z)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(3.7, 0.35, 3.7), bianco, matrice(x, y0 + H, z)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(3.0, 3.3, 3.0), ocra, matrice(x, y0 + H + 1.8, z)));
    for (const [nx, nz, ry] of [[0, 1, 0], [1, 0, PI / 2], [-1, 0, -PI / 2]]) {
      const ax = x + nx * 1.51, az = z + nz * 1.51;
      pezziEdifici.push(pezzo(new THREE.PlaneGeometry(1.3, 1.5), scuro, matrice(ax, y0 + H + 1.5, az, 0, ry, 0)));
      pezziEdifici.push(pezzo(new THREE.CircleGeometry(0.65, 10, 0, PI), scuro, matrice(ax, y0 + H + 2.25, az, 0, ry, 0)));
    }
    pezziEdifici.push(pezzo(new THREE.CylinderGeometry(0.26, 0.48, 0.75, 10), '#d9a443', matrice(x, y0 + H + 1.7, z + 1.56, 0, 0, 0, 1, 1, 0.25)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(3.4, 0.3, 3.4), bianco, matrice(x, y0 + H + 3.55, z)));
    pezziEdifici.push(pezzo(new THREE.ConeGeometry(2.3, 4.4, 4, 1), maiolica, matrice(x, y0 + H + 5.9, z, 0, PI / 4, 0)));
    pezziEdifici.push(pezzo(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), scuro, matrice(x, y0 + H + 8.6, z)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(1.0, 0.09, 0.05), scuro, matrice(x + 0.25, y0 + H + 8.9, z)));
    pezziEdifici.push(pezzo(new THREE.CircleGeometry(0.85, 18), bianco, matrice(x, y0 + H - 1.7, z + 1.61)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(0.09, 0.62, 0.02), scuro, matrice(x, y0 + H - 1.45, z + 1.63)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(0.44, 0.09, 0.02), scuro, matrice(x + 0.18, y0 + H - 1.7, z + 1.63)));
    // finestrelle del fusto
    for (const fy of [3.5, 7.0]) pezziEdifici.push(pezzo(new THREE.PlaneGeometry(0.5, 0.9), scuro, matrice(x, y0 + fy, z + 1.61)));
  }
  {
    const { x, z } = FARO;
    pezziEdifici.push(pezzo(new THREE.DodecahedronGeometry(3.2, 0), '#a7826b', matrice(x, MARE_Y - 0.6, z, 0, 0.4, 0, 1.3, 0.55, 1)));
    pezziEdifici.push(pezzo(new THREE.CylinderGeometry(0.75, 1.0, 7.5, 12), '#f7f2ea', matrice(x, MARE_Y + 4.2, z)));
    for (const by of [2.4, 5.4]) pezziEdifici.push(pezzo(new THREE.CylinderGeometry(0.93 - by * 0.02, 0.98 - by * 0.02, 1.1, 12), '#d4473d', matrice(x, MARE_Y + by, z)));
    pezziEdifici.push(pezzo(new THREE.CylinderGeometry(1.15, 1.15, 0.25, 12), '#3b2a40', matrice(x, MARE_Y + 8.05, z)));
    pezziEdifici.push(pezzo(new THREE.CylinderGeometry(0.55, 0.55, 1.05, 12), '#3b2a40', matrice(x, MARE_Y + 8.7, z)));
    pezziEdifici.push(pezzo(new THREE.ConeGeometry(0.8, 0.9, 12), '#d4473d', matrice(x, MARE_Y + 9.65, z)));
  }
  // barche a vela nella baia (statiche: da lontano basta)
  for (const [bx, bz, bs, scafo] of [[-14, -105, 1.5, '#2d3a70'], [19, -128, 1.3, '#f6f1e8'], [-28, -150, 1.6, '#c4473d'], [34, -96, 1.2, '#2d3a70']]) {
    const m = (lx, ly, lz) => matrice(bx + lx * bs, MARE_Y + ly * bs, bz + lz * bs);
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(2.0 * bs, 0.4 * bs, 0.7 * bs), scafo, m(0, 0.15, 0)));
    pezziEdifici.push(pezzo(new THREE.BoxGeometry(0.06 * bs, 2.6 * bs, 0.06 * bs), '#3b2a40', m(0.1, 1.6, 0)));
    const vela = new THREE.BufferGeometry();
    vela.setAttribute('position', new THREE.Float32BufferAttribute([0.05, 0.45, 0, -0.95, 0.45, 0, 0.05, 2.75, 0, 0.05, 0.45, 0, 0.05, 2.75, 0, -0.95, 0.45, 0], 3));
    vela.computeVertexNormals();
    pezziEdifici.push(pezzo(vela, '#fff7ea', matrice(bx, MARE_Y, bz, 0, 0.3, 0, bs, bs, bs)));
    vela.dispose();
  }
  const edifici = new THREE.Mesh(R(unisci(pezziEdifici)), toon(0xffffff, { vertexColors: true }));
  edifici.name = 'campanile-faro-barche';
  gruppo.add(edifici);

  // InstancedMesh di case, tetti, vetri e persiane.
  const matIstanze = toon(0xffffff, { istanze: true });
  const istanze = (geo, mat, lista, nome) => {
    const im = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.colore) im.setColorAt(i, _c.set(o.colore)); });
    im.name = nome;
    im.computeBoundingSphere();
    gruppo.add(im);
    return im;
  };
  istanze(R(new THREE.BoxGeometry(1, 1, 1)), matIstanze, scatole, 'case');
  const matTetti = R(toon(0xffffff, { nuovo: true }));
  matTetti.map = texturaTegole(R);
  matTetti.map.repeat.set(1.5, 1);
  istanze(R(geometriaTetto()), matTetti, tetti, 'tetti');
  istanze(R(new THREE.PlaneGeometry(1, 1)), matIstanze, persiane, 'persiane');
  // vetri + luci (lanterne della terrazza e lanterna del faro): MeshBasic, non sentono la luce, alcuni tremolano
  const lampade = [
    { m: matrice(FARO.x, MARE_Y + 8.7, FARO.z + 0.57, 0, 0, 0, 0.8, 0.8, 1), tipo: 'faro' },
    { m: matrice(-12.2, 1.9, -5.84 + 0.176, 0, 0, 0, 0.24, 0.3, 1), tipo: 'lanterna' },
    { m: matrice(12.2, 1.9, -5.84 + 0.176, 0, 0, 0, 0.24, 0.3, 1), tipo: 'lanterna' },
  ];
  // prima le 3 lampade (indici 0-2, cambiano a ogni fotogramma), poi i vetri: si ricarica solo quello che cambia
  const tutteLuci = [...lampade, ...vetri];
  const luci = new THREE.InstancedMesh(R(new THREE.PlaneGeometry(1, 1)), R(new THREE.MeshBasicMaterial({ color: 0xffffff })), tutteLuci.length);
  tutteLuci.forEach((o, i) => { luci.setMatrixAt(i, o.m); luci.setColorAt(i, o.tipo || o.accesa ? LUCE_ACCESA : LUCE_SPENTA); });
  luci.name = 'finestre-e-luci';
  gruppo.add(luci);
  {
    const L = lampade.length;
    let prossimo = 0;
    aggiornamenti.push((dt, t) => {
      const colori = luci.instanceColor;
      // faro: lampo ogni 4 s; lanterne: fiammella che tremola
      const faro = Math.max(0, Math.sin(t * 1.57)) ** 12;
      luci.setColorAt(0, _c.copy(LUCE_SPENTA).lerp(LUCE_ACCESA, 0.25 + 0.75 * faro));
      for (let k = 1; k < L; k++) luci.setColorAt(k, _c.copy(LUCE_ACCESA).multiplyScalar(0.82 + 0.18 * Math.sin(t * 13 + k * 2.1) * Math.sin(t * 7.3 + k)));
      colori.addUpdateRange(0, L * 3);
      // ogni tanto qualcuno accende (o spegne) una luce in casa: al tramonto si accendono più che spegnersi
      if (t > prossimo && vetri.length) {
        prossimo = t + 0.4 + rnd() * 0.9;
        const v = Math.floor(rnd() * vetri.length);
        if (rnd() < (vetri[v].accesa ? 0.35 : 0.65)) {
          vetri[v].accesa = !vetri[v].accesa;
          luci.setColorAt(L + v, vetri[v].accesa ? LUCE_ACCESA : LUCE_SPENTA);
          colori.addUpdateRange((L + v) * 3, 3);
        }
      }
      colori.needsUpdate = true;
    });
  }

  // ---- Vegetazione: cipressi, pini a ombrello, cespugli e buganvillee ----
  const cipressi = [], pini = [], cespugli = [];
  const verdi = ['#4f8a3f', '#5f9a48', '#3f7a3a'];
  const fiori = ['#d6458f', '#e85aa5', '#b8327a'];
  for (let i = 0; i < 4; i++) cipressi.push(matrice(CAMPANILE.x + 3.2 + i * 1.7, altezzaCollina(CAMPANILE.x + 3.2 + i * 1.7, CAMPANILE.z + 2.5) - 0.3, CAMPANILE.z + 2.5, 0, 0, 0, 1.2, 5.5 + (i % 2) * 1.2, 1.2));
  for (let n = 0; n < 900 && (cipressi.length < 50 || pini.length < 40 || cespugli.length < 160); n++) {
    const z = -14 - rnd() * 160;
    const lato = rnd() < 0.5 ? -1 : 1;
    const x = lato * (larghezzaBaia(z) + 1 + rnd() * (6 + 0.5 * (14 - z)));
    const y = altezzaCollina(x, z);
    if (y < MARE_Y + 0.6 || occupato(x, z, 1.2) || y < sguardoMinimo(z) - 6) continue;
    const r = rnd();
    if (r < 0.3 && cipressi.length < 50) cipressi.push(matrice(x, y - 0.3, z, 0, rnd() * PI, 0, 1.1 + rnd() * 0.4, 4.5 + rnd() * 3, 1.1 + rnd() * 0.4));
    else if (r < 0.5 && pini.length < 40 && y > MARE_Y + 4) pini.push(matrice(x, y - 0.2, z, 0, rnd() * PI, 0, 2.6 + rnd() * 1.2));
    else if (cespugli.length < 160) cespugli.push({ m: matrice(x, y, z, rnd(), rnd() * PI, 0, 1.2 + rnd() * 1.4, 0.8 + rnd() * 0.6, 1.2 + rnd() * 1.4), colore: rnd() < 0.15 ? fiori[Math.floor(rnd() * 3)] : verdi[Math.floor(rnd() * 3)] });
  }
  // buganvillee che scendono dalle case vicine
  // (ciuffi piccoli e schiacciati contro il muro: una cascata di fiori, non dei massi)
  for (const [bx, by, bz, verso] of [[-12.2, 3.9, -8.3, 1], [12.6, 3.5, -8.9, -1]]) {
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const largo = 0.4 + 1.1 * Math.sin(t * PI * 0.85);       // si allarga scendendo e poi si stringe
      const sx = 0.3 + rnd() * 0.22 - t * 0.06;
      cespugli.push({
        m: matrice(bx + verso * (rnd() * largo - 0.1), by - t * 3.4 + rnd() * 0.25, bz + 0.05 + rnd() * 0.2, rnd(), rnd(), 0, sx, sx * 0.8, sx * 0.55),
        colore: i % 5 === 4 ? verdi[i % 3] : fiori[i % 3],
      });
    }
  }
  {
    const prof = [[0, 0], [0.34, 0.06], [0.5, 0.32], [0.42, 0.66], [0.22, 0.9], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = piatta(new THREE.LatheGeometry(prof, 7));
    const im = new THREE.InstancedMesh(R(geo), matIstanze, cipressi.length);
    cipressi.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, _c.set(i % 3 ? '#2f5d3a' : '#3a6b40')); });
    im.name = 'cipressi'; im.computeBoundingSphere();
    gruppo.add(im);
  }
  {
    const geo = unisci([
      pezzo(new THREE.CylinderGeometry(0.08, 0.12, 1.2, 6), '#6b4a3a', matrice(0, 0.6, 0)),
      pezzo(piatta(new THREE.IcosahedronGeometry(1, 1)), '#3d6a3c', matrice(0, 1.4, 0, 0, 0, 0, 1.25, 0.5, 1.25)),
    ]);
    const im = new THREE.InstancedMesh(R(geo), toon(0xffffff, { vertexColors: true, istanze: true }), pini.length);
    pini.forEach((m, i) => im.setMatrixAt(i, m));
    im.name = 'pini'; im.computeBoundingSphere();
    gruppo.add(im);
  }
  istanze(R(piatta(new THREE.IcosahedronGeometry(1, 0))), matIstanze, cespugli, 'cespugli');

  // ---- Terrazza: pavimento di cotto, parapetto con maioliche, limoni in vaso, gerani, lanterne ----
  const PZ = -5.84;
  {
    const g = new THREE.PlaneGeometry(90, 50);
    g.rotateX(-PI / 2);
    g.translate(0, 0, PZ + 0.22 + 25);
    const mat = R(toon(0xffffff, { nuovo: true }));
    mat.map = texturaCotto(R);
    mat.map.repeat.set(18, 10);
    const pav = new THREE.Mesh(R(g), mat);
    pav.name = 'pavimento';
    gruppo.add(pav);
  }
  const pezziT = [], gusci = [];
  pezziT.push(pezzo(new THREE.BoxGeometry(90, 0.95, 0.45), '#f3dcc4', matrice(0, 0.475, PZ)));
  pezziT.push(pezzo(new THREE.BoxGeometry(90, 0.14, 0.62), '#fff1dc', matrice(0, 1.02, PZ)));
  gusci.push(guscioScatola(90, 0.95, 0.45, matrice(0, 0.475, PZ), 0.035));
  gusci.push(guscioScatola(90, 0.14, 0.62, matrice(0, 1.02, PZ), 0.035));
  {
    const pl = new THREE.PlaneGeometry(0.27, 0.27);
    const seq = ['#2f63b5', '#f7f0de', '#f2b93b', '#f7f0de'];
    for (let i = 0, x = -29.85; x < 30; i++, x += 0.3) pezziT.push(pezzo(pl, seq[i % 4], matrice(x, 0.42, PZ + 0.227)));
    pezziT.push(pezzo(new THREE.PlaneGeometry(60, 0.05), '#2f63b5', matrice(0, 0.25, PZ + 0.227)));
    pezziT.push(pezzo(new THREE.PlaneGeometry(60, 0.05), '#2f63b5', matrice(0, 0.59, PZ + 0.227)));
    pl.dispose();
  }
  const vaso = (x, y, z, r, h, foglie, frutti) => {
    pezziT.push(pezzo(new THREE.CylinderGeometry(r, r * 0.72, h, 12), '#c8693f', matrice(x, y + h / 2, z)));
    pezziT.push(pezzo(new THREE.CylinderGeometry(r * 1.12, r * 1.12, h * 0.16, 12), '#dc8558', matrice(x, y + h * 0.95, z)));
    gusci.push(pezzo(new THREE.CylinderGeometry(r * 1.12 + 0.035, r * 0.72 + 0.035, h + 0.07, 12), COLORI.contorno, matrice(x, y + h / 2, z)));
    if (foglie) foglie(x, y + h, z);
    if (frutti) frutti(x, y + h, z);
  };
  // limoni ai due angoli in fondo
  for (const lx of [-12.3, 12.3]) {
    vaso(lx, 0, -4.6, 0.6, 0.9, (x, y, z) => {
      pezziT.push(pezzo(new THREE.CylinderGeometry(0.07, 0.1, 1.4, 6), '#6e4b3a', matrice(x, y + 0.7, z)));
      const chioma = piatta(new THREE.IcosahedronGeometry(1, 1));
      pezziT.push(pezzo(chioma, '#4f8a3f', matrice(x, y + 2.0, z, 0.3, 0.5, 0, 1.05, 0.9, 1.05)));
      pezziT.push(pezzo(chioma, '#64a04a', matrice(x + 0.25, y + 2.35, z + 0.25, 0.1, 1.1, 0, 0.7, 0.6, 0.7)));
      gusci.push(pezzo(new THREE.IcosahedronGeometry(1.0, 1), COLORI.contorno, matrice(x, y + 2.0, z, 0.3, 0.5, 0, 1.09, 0.94, 1.09)));
      chioma.dispose();
    }, (x, y, z) => {
      const limone = new THREE.IcosahedronGeometry(0.12, 0);
      for (let i = 0; i < 9; i++) {
        const a = rnd() * PI * 2, b = 0.2 + rnd() * 1.1;
        pezziT.push(pezzo(limone, '#ffd23a', matrice(x + Math.cos(a) * Math.sin(b) * 1.0, y + 2.0 + Math.cos(b) * 0.85, z + Math.abs(Math.sin(a)) * Math.sin(b) * 1.0 + 0.05, 0, 0, 0, 1, 1.2, 1)));
      }
      limone.dispose();
    });
  }
  // gerani sul parapetto, ai lati
  const fiore = new THREE.IcosahedronGeometry(0.27, 0), foglia = new THREE.IcosahedronGeometry(0.24, 0);
  for (const gx of [-21.5, -18.6, -15.8, 15.8, 18.6, 21.5]) {
    vaso(gx, 1.09, PZ, 0.2, 0.3, (x, y, z) => {
      pezziT.push(pezzo(foglia, '#4f8a3f', matrice(x, y + 0.12, z, 0.4, 0.2, 0, 1.2, 0.8, 1.2)));
      pezziT.push(pezzo(fiore, gx < 0 ? '#e8394b' : '#ff6f91', matrice(x + 0.05, y + 0.3, z + 0.05, 0.2, 0.8, 0)));
    });
  }
  fiore.dispose(); foglia.dispose();
  // lanterne di ferro sul parapetto
  for (const lx of [-12.2, 12.2]) {
    pezziT.push(pezzo(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 6), '#2e2530', matrice(lx, 1.39, PZ)));
    pezziT.push(pezzo(new THREE.BoxGeometry(0.34, 0.42, 0.34), '#2e2530', matrice(lx, 1.9, PZ)));
    pezziT.push(pezzo(new THREE.ConeGeometry(0.3, 0.24, 4), '#2e2530', matrice(lx, 2.23, PZ, 0, PI / 4, 0)));
  }
  // panni stesi sulle terrazze delle case vicine
  const panni = creaPanni(R, rnd, [
    { a: [-15.9, 5.9, -9.3], b: [-12.1, 5.8, -10.3], cala: 0.26, palo: 1.7 },
    { a: [12.5, 5.5, -9.8], b: [16.2, 5.6, -10.9], cala: 0.24, palo: 1.7 },
    { a: [-22.8, 8.2, -14.2], b: [-18.0, 8.3, -15.4], cala: 0.3, palo: 1.6 },
  ], pezziT);
  gruppo.add(panni);
  aggiornamenti.push((dt, t) => { panni.userData.tempo.value = t; });

  const terrazza = new THREE.Mesh(R(unisci(pezziT)), toon(0xffffff, { vertexColors: true }));
  terrazza.name = 'terrazza';
  const contorni = new THREE.Mesh(R(unisci(gusci)), materialeContorno(0));
  contorni.name = 'contorni-terrazza';
  contorni.renderOrder = -1;
  gruppo.add(terrazza, contorni);

  // Gabbiani.
  const gabbiani = creaGabbiani(R, rnd, 9);
  gruppo.add(gabbiani);
  aggiornamenti.push((dt, t) => gabbiani.userData.aggiorna(t));

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 4401, detriti: ['#ffb27a', '#ff8f8a', '#f7d9b0', '#c96f9e', '#fff1d6', '#e07a52'], polvere: ['#ffe2c6', '#d99a8c'] },
  };
}

// ---------------------------------------------------------------------------------------------
// Arena 2 — Saline di Cristallo
// ---------------------------------------------------------------------------------------------

// Crosta di sale: celle poligonali (Voronoi ripetibile) con creste in rilievo chiaro/ombra, toni bianco-lilla.
function texturaSale(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(55);
    const N = 8, cella = W / N;
    const toni = [[248, 249, 253], [242, 244, 251], [237, 240, 250], [251, 251, 254], [241, 238, 252], [237, 246, 252]];
    const pts = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pts.push([(i + 0.15 + rnd() * 0.7) * cella, (j + 0.15 + rnd() * 0.7) * cella, toni[Math.floor(rnd() * toni.length)]]);
    const img = g.createImageData(W, W), d = img.data;
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        const ci = Math.floor(x / cella), cj = Math.floor(y / cella);
        let f1 = 1e9, f2 = 1e9, t1 = toni[0];
        for (let di = -1; di <= 1; di++) {
          for (let dj = -1; dj <= 1; dj++) {
            const ui = ci + di, uj = cj + dj;
            const ii = ((ui % N) + N) % N, jj = ((uj % N) + N) % N;
            const p = pts[ii * N + jj];
            const dx = x - (p[0] + Math.floor(ui / N) * W), dy = y - (p[1] + Math.floor(uj / N) * W);
            const q = dx * dx + dy * dy;
            if (q < f1) { f2 = f1; f1 = q; t1 = p[2]; } else if (q < f2) f2 = q;
          }
        }
        const e = Math.sqrt(f2) - Math.sqrt(f1);
        let c;
        if (e < 2.2) c = [255, 255, 255];
        else if (e < 4.6) c = [206, 214, 237];
        else if (e < 11) { const k = (11 - e) / 6.4 * 0.55; c = [t1[0] + (228 - t1[0]) * k, t1[1] + (234 - t1[1]) * k, t1[2] + (247 - t1[2]) * k]; }
        else c = t1;
        const o = (y * W + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { ripeti: true, anisotropia: 16 }));
}

// Cristallo unitario: prisma esagonale (alto 0.72) con punta a piramide, alto 1 in tutto, facce piatte.
function geometrieCristallo() {
  const prisma = new THREE.CylinderGeometry(0.5, 0.5, 0.72, 6, 1, true);
  prisma.translate(0, 0.36, 0);
  const punta = new THREE.ConeGeometry(0.5, 0.28, 6, 1, true);
  punta.translate(0, 0.86, 0);
  const base = unisci([pezzo(prisma, '#ffffff'), pezzo(punta, '#ffffff')]);
  prisma.dispose(); punta.dispose();
  base.deleteAttribute('color');
  base.computeVertexNormals();                              // non indicizzata: normali per faccia
  // copia capovolta per il mondo riflesso nelle pozze (y → -y e ordine dei vertici invertito)
  const spec = base.clone();
  const p = spec.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -p.getY(i));
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
    p.setXYZ(i + 2, x, y, z);
  }
  spec.deleteAttribute('uv');
  spec.computeVertexNormals();
  // guscio per il contorno: stessa forma, normali "radiali" (chiuse agli spigoli)
  const guscio = base.clone();
  const n = guscio.attributes.normal, q = guscio.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) n.setXYZ(i, 0, 1, 0); else n.setXYZ(i, x / r, y > 0.99 ? 0.6 : 0.05, z / r);
  }
  return { base, spec, guscio };
}

// Pozza: contorno irregolare (allungato in x: in prospettiva sembrano più naturali).
function formaPozza(rnd, cx, cz, r, allung = 1.5) {
  const pts = [];
  const f1 = rnd() * PI * 2, f2 = rnd() * PI * 2;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * PI * 2;
    const k = 0.82 + 0.12 * Math.sin(a * 2 + f1) + 0.07 * Math.sin(a * 5 + f2) + (rnd() - 0.5) * 0.05;
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r * k * allung, cz + Math.sin(a) * r * k));
  }
  return pts;                                               // punti in (x, z) del mondo
}

function costruisciSaline(R) {
  const rnd = casuale(2207);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-saline';
  const aggiornamenti = [];

  // Luci: sole bianco alto, cielo azzurro e rimbalzo bianco del sale.
  const sole = new THREE.DirectionalLight('#ffffff', 2.5);
  sole.position.set(-7, 16, 10);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#cfe2ff', '#fff6ee', 1.35);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo pastello (capovolto sotto l'orizzonte: è quello che si vede riflesso nelle pozze), nuvole alte.
  const ORIZZONTE = '#f2eefc';
  gruppo.add(creaCielo(R, {
    zenit: '#6f9fec', alto: '#94c2f5', medio: '#cbe3f8', orizzonte: ORIZZONTE, specchio: true,
    fasce: [0.12, 0.1, 0.36, 0.3], dirSole: new THREE.Vector3(-0.35, 0.85, 0.4), alone: '#ffffff', forzaAlone: 0.12,
  }));
  const nebbia = new THREE.Fog(ORIZZONTE, 60, 470);
  const nuvole = creaNuvole(R, {
    tipo: 'mezzogiorno', seme: 99, velocita: 1.6, largo: 900,
    nuvole: [
      { x: -175, y: 62, z: -335, w: 116, h: 54, k: 0 }, { x: 55, y: 70, z: -340, w: 100, h: 48, k: 1 },
      { x: 235, y: 64, z: -335, w: 124, h: 58, k: 2 }, { x: -60, y: 90, z: -345, w: 210, h: 26, k: 3 },
      { x: 160, y: 96, z: -345, w: 230, h: 28, k: 3 }, { x: -300, y: 92, z: -345, w: 200, h: 26, k: 3 },
      { x: 400, y: 66, z: -335, w: 110, h: 52, k: 0 }, { x: -400, y: 60, z: -335, w: 120, h: 56, k: 1 },
    ],
  });
  gruppo.add(nuvole);
  aggiornamenti.push((dt, t) => { nuvole.userData.tempo.value = t; });

  // ---- Pozze: buchi nella crosta di sale; sotto c'è il mondo riflesso, sopra un velo turchese ----
  const pozze = [
    [-17.5, 4.5, 2.4], [18.5, 3.2, 2.1],                     // angoli davanti (si vedono con la camera larga)
    [-9.5, -9.5, 3.0], [12, -15.5, 3.6], [-2, -31, 5.5], [-27, -35, 6], [27, -43, 6.5],
    [6, -66, 10], [-48, -76, 8], [52, -90, 9], [-24, -116, 11], [62, -134, 12], [-92, -108, 12], [20, -150, 14],
  ].map(([x, z, r]) => formaPozza(rnd, x, z, r, 1.25));
  {
    // crosta: un grande rettangolo (fino a dove la nebbia copre tutto) con le pozze come buchi
    const forma = new THREE.Shape([new THREE.Vector2(-800, -90), new THREE.Vector2(800, -90), new THREE.Vector2(800, 1100), new THREE.Vector2(-800, 1100)]);
    for (const pts of pozze) forma.holes.push(new THREE.Path(pts.map((p) => new THREE.Vector2(p.x, -p.y))));
    const g = new THREE.ShapeGeometry(forma);
    g.rotateX(-PI / 2);                                       // (x, -z) della forma → (x, 0, z)
    const mat = R(toon(0xffffff, { nuovo: true, morbido: true }));
    mat.map = texturaSale(R);
    mat.map.repeat.set(1 / 9, 1 / 9);
    const sale = new THREE.Mesh(R(g), mat);
    sale.name = 'sale';
    gruppo.add(sale);
  }
  {
    // velo d'acqua: ventaglio per pozza (aBordo 0 al centro, 1 alla riva) + anello di sale bagnato fuori dalla riva
    const pos = [], bordo = [];
    for (const pts of pozze) {
      const c = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        pos.push(c.x, 0, c.y, b.x, 0, b.y, a.x, 0, a.y);
        bordo.push(0, 1, 1);
        const fa = a.clone().sub(c).setLength(0.45).add(a), fb = b.clone().sub(c).setLength(0.45).add(b);
        pos.push(a.x, 0, a.y, b.x, 0, b.y, fb.x, 0, fb.y, a.x, 0, a.y, fb.x, 0, fb.y, fa.x, 0, fa.y);
        bordo.push(1, 1, 1.3, 1, 1.3, 1.3);
      }
    }
    const g = R(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aBordo', new THREE.Float32BufferAttribute(bordo, 1));
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTempo: { value: 0 }, uFondo: { value: new THREE.Color('#12b6c6') }, uRiva: { value: new THREE.Color('#5fe0d6') }, uBagnato: { value: new THREE.Color('#d2fbf4') },
    }]);
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        attribute float aBordo;
        varying float vBordo; varying vec3 vMondo;
        void main() {
          vBordo = aBordo;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMondo = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform float uTempo; uniform vec3 uFondo, uRiva, uBagnato;
        varying float vBordo; varying vec3 vMondo;
        // (cameraPosition arriva da three.js)
        #include <fog_pars_fragment>
        ${GLSL_RUMORE}
        void main() {
          vec3 col; float a;
          if (vBordo > 1.0) {
            col = uBagnato; a = 0.8 * step(vBordo, 1.17);
          } else {
            float riva = smoothstep(0.7, 0.97, vBordo);
            col = mix(uFondo, uRiva, riva);
            a = mix(0.4, 0.9, riva);
            // di taglio l'acqua riflette di più e si vede meno il suo colore
            float dritto = clamp(-normalize(vMondo - cameraPosition).y * 3.0, 0.0, 1.0);
            a *= mix(0.62, 1.0, dritto);
            float n = rumore(vec2(vMondo.x * 0.32 + uTempo * 0.22, vMondo.z * 1.2 - uTempo * 0.05));
            float fw = fwidth(n) * 1.5 + 0.002;
            col = mix(col, vec3(1.0), smoothstep(0.8 - fw, 0.8 + fw, n) * 0.55);
          }
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
      extensions: { derivatives: true },
    }));
    const acqua = new THREE.Mesh(g, mat);
    acqua.name = 'pozze';
    acqua.renderOrder = 1;
    gruppo.add(acqua);
    aggiornamenti.push((dt, t) => { uni.uTempo.value = t; });
  }

  // ---- Guglie di cristallo a gruppi (più il loro riflesso capovolto) ----
  const tinte = ['#7cc8ff', '#8fa2ff', '#a98bff', '#c6a6ff', '#8de3ff'].map((c) => new THREE.Color(c));
  const cristalli = [];     // { m, colore, vicino }
  const punte = [];         // dove brillano le scintille
  const grappolo = (cx, cz, alt, tinta, vicino = false) => {
    const t0 = tinte[tinta % tinte.length], t1 = tinte[(tinta + 1) % tinte.length];
    const metti = (x, z, h, spess, incl, dir) => {
      const asse = _s.set(Math.sin(dir), 0, -Math.cos(dir));
      const q = new THREE.Quaternion().setFromAxisAngle(asse, incl).multiply(_q.setFromAxisAngle(_p.set(0, 1, 0), rnd() * PI));
      const m = new THREE.Matrix4().compose(_p.set(x, -0.08 * h, z), q, _s.set(spess, h, spess));
      cristalli.push({ m, colore: t0.clone().lerp(t1, rnd()).offsetHSL(0, 0, (rnd() - 0.4) * 0.08), vicino });
      return m;
    };
    const m0 = metti(cx, cz, alt, alt * (0.2 + rnd() * 0.06), (rnd() - 0.5) * 0.12, rnd() * PI * 2);
    punte.push(new THREE.Vector3(0, 1, 0).applyMatrix4(m0));
    const n = 4 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + rnd() * 0.6;
      const d = alt * (0.12 + rnd() * 0.2);
      const h = alt * (0.28 + rnd() * 0.45);
      metti(cx + Math.cos(a) * d, cz + Math.sin(a) * d, h, h * (0.2 + rnd() * 0.1), 0.18 + rnd() * 0.45, a);
    }
  };
  // giganti lontani, medi ai lati, piccoli vicini agli angoli (con contorno)
  [[-72, -150, 38, 0], [56, -172, 44, 2], [-20, -205, 30, 1], [122, -140, 32, 3], [-135, -178, 36, 4], [16, -240, 26, 2], [-200, -215, 40, 1], [190, -205, 34, 0]]
    .forEach(([x, z, h, t]) => grappolo(x, z, h, t));
  [[-36, -56, 12, 1], [42, -62, 14, 3], [-58, -96, 18, 2], [72, -110, 20, 4], [-19, -86, 7, 0], [28, -46, 6, 2], [-90, -60, 15, 3], [95, -70, 13, 1]]
    .forEach(([x, z, h, t]) => grappolo(x, z, h, t));
  [[-22, -21, 5.5, 4], [27, -25, 6.5, 0], [-16.5, -9, 3.0, 2], [19, -11, 3.6, 1]].forEach(([x, z, h, t]) => grappolo(x, z, h, t, true));
  [[-13.6, -3.6, 1.5, 0], [14.2, -2.8, 1.9, 3]].forEach(([x, z, h, t]) => grappolo(x, z, h, t, true));

  const geoC = geometrieCristallo();
  const matC = toon(0xffffff, { istanze: 'cristalli', emissivo: '#3a2c7a', intensitaEmissiva: 0.45 });
  {
    const im = new THREE.InstancedMesh(R(geoC.base), matC, cristalli.length);
    cristalli.forEach((c, i) => { im.setMatrixAt(i, c.m); im.setColorAt(i, c.colore); });
    im.name = 'cristalli'; im.computeBoundingSphere();
    // mondo riflesso: matrici S·M·S (S = specchio sul piano del sale) e geometria già capovolta
    const S = new THREE.Matrix4().makeScale(1, -1, 1);
    const ri = new THREE.InstancedMesh(R(geoC.spec), matC, cristalli.length);
    cristalli.forEach((c, i) => { ri.setMatrixAt(i, _m.copy(S).multiply(c.m).multiply(S)); ri.setColorAt(i, _c.copy(c.colore).multiplyScalar(0.92)); });
    ri.name = 'cristalli-riflessi'; ri.computeBoundingSphere();
    const vicini = cristalli.filter((c) => c.vicino);
    const co = new THREE.InstancedMesh(R(geoC.guscio), materialeContorno(0.045), vicini.length);
    vicini.forEach((c, i) => co.setMatrixAt(i, c.m));
    co.name = 'contorni-cristalli'; co.renderOrder = -1; co.computeBoundingSphere();
    gruppo.add(im, ri, co);
  }

  // Scintille che brillano a tratti sulle punte (e qualcuna sul sale vicino).
  {
    const vicine = [];
    for (let i = 0; i < 10; i++) vicine.push(new THREE.Vector3((rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 10), 0.15, 1 - rnd() * 14));
    const posti = [...punte, ...vicine];
    const geo = R(new THREE.PlaneGeometry(1, 1));
    const mat = R(new THREE.ShaderMaterial({
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vec2 p = abs(vUv - 0.5) * 2.0;
          float stella = max(1.0 - (p.x * 7.0 + p.y), 0.0) + max(1.0 - (p.y * 7.0 + p.x), 0.0);
          float a = clamp(stella * 1.4, 0.0, 1.0) * (1.0 - smoothstep(0.85, 1.0, length(p)));
          if (a < 0.02) discard;
          gl_FragColor = vec4(vec3(1.0, 0.98, 0.92), a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const im = new THREE.InstancedMesh(geo, mat, posti.length);
    im.name = 'scintille'; im.frustumCulled = false; im.renderOrder = 3;
    const dati = posti.map((p) => ({ p, dim: p.y < 1 ? 0.6 : 2 + Math.max(0, -p.z) * 0.018, w: 0.6 + rnd() * 0.9, fase: rnd() * PI * 2 }));
    gruppo.add(im);
    aggiornamenti.push((dt, t) => {
      dati.forEach((d, i) => {
        const k = Math.pow(Math.max(0, Math.sin(t * d.w + d.fase)), 14);
        const s = d.dim * k;
        im.setMatrixAt(i, _m.compose(d.p, _q.setFromAxisAngle(_s.set(0, 0, 1), t * 0.6 + d.fase), _s.set(s, s, s)));
      });
      im.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- Montagne pallide all'orizzonte: due catene a facce piatte, cime chiare ----
  {
    const pezzi = [];
    const catena = (z0, prof, hMin, hMax, colBase, colCima, soglia, seme) => {
      const r = casuale(seme);
      const fasi = [r() * 9, r() * 9, r() * 9];
      const g = new THREE.PlaneGeometry(1100, prof, 160, 6).toNonIndexed();
      g.rotateX(-PI / 2);
      g.translate(0, 0, z0 - prof / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        const u = 1 - Math.abs((z - (z0 - prof / 2)) / (prof / 2));          // 0 ai bordi, 1 sul crinale
        const cresta = 0.42 + 0.24 * Math.sin(x * 0.029 + fasi[0]) + 0.18 * Math.sin(x * 0.077 + fasi[1]) + 0.16 * (1 - Math.abs(Math.sin(x * 0.17 + fasi[2])));
        p.setY(i, -2 + (hMin + (hMax - hMin) * cresta) * Math.pow(u, 0.8));
      }
      g.computeVertexNormals();
      const cb = new THREE.Color(colBase), cc = new THREE.Color(colCima), col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i += 3) {
        const y = Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2));   // calotta solo dove tutto il triangolo è in alto
        const c = y > hMin + (hMax - hMin) * soglia ? cc : cb;
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.deleteAttribute('uv');
      pezzi.push(g);
    };
    catena(-250, 70, 16, 46, '#a9a3d8', '#f1eefe', 0.6, 3);
    catena(-195, 40, 4, 15, '#b7c0e8', '#b7c0e8', 2, 8);
    const geo = unisci(pezzi);
    const m = new THREE.Mesh(R(geo), toon(0xffffff, { vertexColors: true }));
    m.name = 'montagne';
    gruppo.add(m);
  }

  // ---- Cumuli di sale (salina al lavoro) e sassi di sale sparsi ----
  {
    const cumuli = [];
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      cumuli.push({ m: matrice(17 + t * 22 + rnd() * 2, -0.1, -52 - t * 10 + rnd() * 2, 0, rnd() * PI, 0, 1.9 + rnd() * 0.6, 1.8 + rnd() * 0.8, 1.9 + rnd() * 0.6), colore: rnd() < 0.5 ? '#ffffff' : '#f3f5fc' });
    }
    for (let i = 0; i < 4; i++) cumuli.push({ m: matrice(-34 - i * 5.5, -0.1, -58 - i * 2.5, 0, rnd() * PI, 0, 2.2, 2.2 + rnd(), 2.2), colore: '#f7f8fe' });
    const geoCono = piatta(new THREE.ConeGeometry(1, 1, 9, 1, true));
    geoCono.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(R(geoCono), toon(0xffffff, { istanze: true, morbido: true }), cumuli.length);
    cumuli.forEach((c, i) => { im.setMatrixAt(i, c.m); im.setColorAt(i, _c.set(c.colore)); });
    im.name = 'cumuli'; im.computeBoundingSphere();
    gruppo.add(im);

    const sassi = [];
    for (let n = 0; n < 400 && sassi.length < 70; n++) {
      const x = (rnd() - 0.5) * 60, z = 8 - rnd() * 50;
      if (Math.abs(x) < 9 && z > -6) continue;              // la zona di lotta resta pulita
      const s = 0.12 + rnd() * 0.3;
      sassi.push({ m: matrice(x, s * 0.2, z, rnd() * PI, rnd() * PI, 0, s, s * (0.5 + rnd() * 0.5), s), colore: ['#ffffff', '#e8eefc', '#efe8fd', '#dff4fb'][Math.floor(rnd() * 4)] });
    }
    const imS = new THREE.InstancedMesh(R(piatta(new THREE.OctahedronGeometry(1, 0))), toon(0xffffff, { istanze: true, morbido: true }), sassi.length);
    sassi.forEach((c, i) => { imS.setMatrixAt(i, c.m); imS.setColorAt(i, _c.set(c.colore)); });
    imS.name = 'sassi'; imS.computeBoundingSphere();
    gruppo.add(imS);
  }

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 5503, detriti: ['#ffffff', '#e4f6ff', '#9fd6ff', '#b7a4ff', '#f0e9ff', '#7fe0e6'], polvere: ['#ffffff', '#c5d1f0'] },
  };
}

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------
const COSTRUTTORI = { tetti: costruisciTetti, saline: costruisciSaline };

/**
 * Crea un'arena.
 * @param {string} id  'tetti' | 'saline'
 * @returns {{ id: string, gruppo: THREE.Group, nebbia: THREE.Fog, sfondo: THREE.Color|null,
 *            aggiorna: (dt: number, t: number) => void, impatto: (x: number, y: number, forza?: number) => void,
 *            azzeraImpatti: () => void, dispose: () => void }}
 */
export function creaArena(id) {
  let chiave = id;
  if (!COSTRUTTORI[chiave]) {
    console.warn(`[arene] arena «${id}» sconosciuta: uso «${ARENE[0].id}»`);
    chiave = ARENE[0].id;
  }
  const R = nuovaRaccolta();
  const a = COSTRUTTORI[chiave](R);
  const impatti = creaImpatti(R, a.impatti);
  a.gruppo.add(impatti.gruppo);
  // Niente ombre in tempo reale, da nessuna parte.
  a.gruppo.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  a.gruppo.userData.arena = chiave;
  let tempo = 0;
  return {
    id: chiave,
    gruppo: a.gruppo,
    nebbia: a.nebbia,
    sfondo: a.sfondo,
    // le arene dipinte caricano le immagini a parte: questa promessa si risolve quando sono tutte arrivate
    // (per le arene fatte solo col codice è già risolta)
    pronta: a.pronta ?? a.gruppo.userData.pronta ?? Promise.resolve(true),
    // dt in secondi (limitato a 0.1 per non far saltare i detriti dopo una pausa); t facoltativo = tempo totale.
    aggiorna(dt = 0, t) {
      const d = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
      tempo = Number.isFinite(t) ? t : tempo + d;
      a.aggiorna(d, tempo);
      impatti.aggiorna(d);
    },
    impatto: impatti.impatto,
    azzeraImpatti: impatti.azzera,
    dispose() {
      a.gruppo.removeFromParent();
      R.libera();
    },
  };
}

/**
 * Miniatura dell'arena (inquadratura di gioco: camera a z 14, y 3.5, fov 40, che guarda (0, 2.5, 0)).
 * Disegna in un render target a parte, quindi non tocca il canvas né le impostazioni del renderer.
 * @returns {Promise<string>} dataURL PNG
 */
export async function miniatura(renderer, id, w = 320, h = 180) {
  const arena = creaArena(id);
  await aspettaArena(arena);                                  // i dipinti devono essere arrivati, se no la miniatura è vuota
  const scena = new THREE.Scene();
  scena.add(arena.gruppo);
  scena.fog = arena.nebbia;
  scena.background = arena.sfondo;
  const cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 1000);
  cam.position.set(0, 3.5, 14);
  cam.lookAt(0, 2.5, 0);
  arena.aggiorna(0, 2.5);
  const webgl2 = renderer.capabilities.isWebGL2;
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: webgl2 ? 4 : 0 });
  if (webgl2) rt.texture.colorSpace = THREE.SRGBColorSpace;   // la scheda video converte in sRGB scrivendo
  const prima = renderer.getRenderTarget();
  const autoClear = renderer.autoClear;
  const pixel = new Uint8Array(w * h * 4);
  try {
    renderer.setRenderTarget(rt);
    renderer.autoClear = true;
    renderer.render(scena, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixel);
  } finally {
    renderer.setRenderTarget(prima);
    renderer.autoClear = autoClear;
    rt.dispose();
    arena.dispose();
  }
  if (!webgl2) {                                              // WebGL1: conversione lineare → sRGB a mano
    const tab = new Uint8Array(256);
    for (let i = 0; i < 256; i++) { const v = i / 255; tab[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
    for (let i = 0; i < pixel.length; i += 4) { pixel[i] = tab[pixel[i]]; pixel[i + 1] = tab[pixel[i + 1]]; pixel[i + 2] = tab[pixel[i + 2]]; }
  }
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {                               // le righe della GPU vanno dal basso all'alto
    img.data.set(pixel.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  }
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  g.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

/**
 * Aspetta che un'arena abbia caricato i suoi dipinti, ma non più di `massimo` millisecondi (se un'immagine non arriva,
 * il gioco va avanti lo stesso con quello che c'è).
 * @returns {Promise<boolean>} true se è pronta, false se è scaduto il tempo
 */
export function aspettaArena(arena, massimo = 12000) {
  if (!arena?.pronta) return Promise.resolve(true);
  let timer = 0;
  const scade = new Promise((ok) => { timer = setTimeout(() => ok(false), massimo); });
  return Promise.race([arena.pronta.then(() => true, () => false), scade]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------------------------------------
// Arene aggiunte da altri moduli (per esempio quelle di Voidrise): si registrano qui e funzionano come le altre
// (creaArena, miniatura, crepe del K.O.). Il KIT espone gli strumenti usati per costruire Tetti e Saline.
// ---------------------------------------------------------------------------------------------
export function registraArena(meta, costruttore) {
  const i = ARENE.findIndex((a) => a.id === meta.id);
  if (i < 0) ARENE.push(meta); else Object.assign(ARENE[i], meta);   // un modulo può rifare un'arena che c'è già: tiene il posto nel menu
  COSTRUTTORI[meta.id] = costruttore;
}
export const KIT = { nuovaRaccolta, matrice, pezzo, unisci, piatta, texturaCanvas, guscioScatola, creaCielo, atlanteNuvole, creaNuvole, GLSL_RUMORE, Z_FONDALE, clamp };
