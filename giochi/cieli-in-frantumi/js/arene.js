// Arene di «Cieli in frantumi» (nome provvisorio): la lista delle arene, creaArena, le miniature dei menu
// e il K.O. scenico (il perdente si schianta contro lo sfondo, che si crepa come vetro).
// Le arene stanno nei loro moduli (js/arene_*.js), che si registrano qui con registraArena: l'ordine del menu è
// l'ordine in cui main.js li importa. Il KIT qui in fondo (e KIT_DIPINTI in arene_voidrise2.js) sono gli attrezzi comuni.
//
// Coordinate (vincolanti): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// la camera guarda verso -z da z ≈ +10…+18. Il fondale sta da z = -6 in giù; davanti solo cose basse ai lati.
// Geometrie procedurali, texture su canvas e fondali dipinti (webp nelle cartelle assets/arene_*/, che arrivano a parte:
// vedi 'pronta'). Niente ombre in tempo reale.
// Per la camera del gioco: near ≈ 0.1, far ≥ 600 (nuvole e montagne arrivano a ~360 unità; il resto sfuma nella nebbia).
//
// Uso:
//   const arena = creaArena('tetti');
//   scena.add(arena.gruppo); scena.fog = arena.nebbia; scena.background = arena.sfondo;
//   ogni fotogramma: arena.aggiorna(dt, t);   al K.O.: arena.impatto(x, y, forza);   alla fine: arena.dispose();
import { THREE, toon, materialeContorno, casuale, COLORI } from './stile.js';

// { id, nome, descrizione, coloreTema } di ogni arena, nell'ordine del menu: la riempie registraArena.
export const ARENE = [];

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
// API
// ---------------------------------------------------------------------------------------------
const COSTRUTTORI = {};            // id → costruttore (R) => { gruppo, nebbia, sfondo, aggiorna, impatti, pronta? }

/**
 * Crea un'arena.
 * @param {string} id  l'id di un'arena registrata (vedi ARENE)
 * @returns {{ id: string, gruppo: THREE.Group, nebbia: THREE.Fog, sfondo: THREE.Color|null,
 *            aggiorna: (dt: number, t: number) => void, impatto: (x: number, y: number, forza?: number) => void,
 *            azzeraImpatti: () => void, dispose: () => void }}
 */
export function creaArena(id) {
  let chiave = id;
  if (!COSTRUTTORI[chiave]) {
    const prima = ARENE.find((x) => COSTRUTTORI[x.id]);
    if (!prima) throw new Error('[arene] nessuna arena registrata: importa i moduli js/arene_*.js');
    console.warn(`[arene] arena «${id}» sconosciuta: uso «${prima.id}»`);
    chiave = prima.id;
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
// Le arene si registrano qui dai loro moduli e funzionano tutte allo stesso modo (creaArena, miniatura, crepe del K.O.).
// Un modulo può rifare un'arena che c'è già (stesso id): prende il suo costruttore e tiene il posto nel menu.
// Il KIT espone gli attrezzi comuni: raccolta delle risorse, geometrie unite, texture su canvas, cielo e nuvole.
// ---------------------------------------------------------------------------------------------
export function registraArena(meta, costruttore) {
  const i = ARENE.findIndex((a) => a.id === meta.id);
  if (i < 0) ARENE.push(meta); else Object.assign(ARENE[i], meta);   // un modulo può rifare un'arena che c'è già: tiene il posto nel menu
  COSTRUTTORI[meta.id] = costruttore;
}
export const KIT = { nuovaRaccolta, matrice, pezzo, unisci, piatta, texturaCanvas, guscioScatola, creaCielo, atlanteNuvole, creaNuvole, GLSL_RUMORE, Z_FONDALE, clamp };
