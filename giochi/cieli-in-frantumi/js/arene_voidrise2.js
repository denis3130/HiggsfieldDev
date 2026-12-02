// Arene di Voidrise per «Cieli in frantumi», seconda parte: Deserto, Foresta e Montagne.
// Sono le arene che Denis ha disegnato per Voidrise, rifatte in 3D come «Tetti di Porto Vela» e «Saline di
// Cristallo» (arene.js): cel shading coi materiali di stile.js, colori pieni, contorni solo sugli oggetti vicini
// importanti, geometrie procedurali e texture disegnate su canvas. I tre disegni sono in controluce (sole basso
// dietro la scena) mentre la luce di gioco arriva da davanti per i lottatori: per montagne, arco e dune c'è in più
// un cel shading «in controluce» con la luce del disegno (stessi tre toni netti del toon).
// Le animazioni girano negli shader: a ogni fotogramma la CPU aggiorna solo il tempo, il vento e pochi uccelli.
//
// Coordinate (come in arene.js): piano di lotta z = 0, terreno y = 0, lottatori in x ∈ [-11, 11] e y ∈ [0, 9];
// la camera guarda verso -z da z ≈ 7…17, y ≈ 1.2…7, fov 40. Il fondale sta da z ≈ -6 in giù; davanti (z > 3)
// solo cose basse ai lati. Niente ombre in tempo reale; meno di 60.000 triangoli e 60 draw call per arena.
//
// Uso: si importa dopo arene.js; le tre arene si registrano da sole e creaArena('deserto' | 'foresta' | 'montagne')
// le costruisce con le crepe del K.O. e il dispose, come le altre.
import { THREE, toon, materialeContorno, aggiungiContorno, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';

const { pezzo, unisci, piatta, texturaCanvas, creaCielo, GLSL_RUMORE, clamp } = KIT;

const PI = Math.PI;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _c2 = new THREE.Color();

// Passaggio morbido da 0 (in a) a 1 (in b); vale anche con a > b (allora scende).
const liscio = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const scegli = (rnd, lista) => lista[Math.floor(rnd() * lista.length)];

// Vento a raffiche: forza 0…1 che sale e scende in modo irregolare (somma di onde lente): in media una folata ogni
// 8 s, che dura 2-4 s; in mezzo un filo di vento.
function raffica(t) {
  const a = Math.sin(t * 0.75) * 0.6 + Math.sin(t * 1.7 + 1.3) * 0.35 + Math.sin(t * 0.31 + 4.0) * 0.45 + 0.1;
  return clamp(a, 0, 1) ** 1.5;
}

// =============================================================================================
// Strumenti comuni alle tre arene
// =============================================================================================

// Rumore a valori 2D (liscio e ripetibile) e somma di ottave: per terreni, montagne e alberi.
function rumore2(seme = 1) {
  const h = (i, j) => {
    let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seme, 982451653)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(r, x, y, ottave = 4) {
  let s = 0, a = 0.5, f = 1, tot = 0;
  for (let o = 0; o < ottave; o++) { s += a * r(x * f + o * 17.3, y * f - o * 9.1); tot += a; a *= 0.5; f *= 2.03; }
  return s / tot;
}

// Pezzi di shader in più (dopo GLSL_RUMORE di arene.js).
const GLSL_FBM = /* glsl */`
  float fbm3(vec2 p) { return rumore(p) * 0.57 + rumore(p * 2.07 + vec2(5.2, 1.3)) * 0.29 + rumore(p * 4.13 + vec2(1.7, 9.2)) * 0.14; }`;
// Quanta nebbia c'è (0…1): gli effetti additivi con la nebbia si spengono (invece di schiarire). Va dopo fog_pars_fragment.
const GLSL_FATTORE_NEBBIA = /* glsl */`
  float fattoreNebbia() {
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        return 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        return smoothstep(fogNear, fogFar, vFogDepth);
      #endif
    #else
      return 0.0;
    #endif
  }`;

// Terreno a griglia «a ventaglio»: righe in z più fitte vicino alla camera (potenza > 1) e righe che si allargano
// con la distanza come il campo visivo, così i triangoli hanno più o meno la stessa grandezza sullo schermo.
// larghezza(z) → mezza larghezza della riga; altezza(x, z) → y. Geometria indicizzata con normali lisce:
// le ombre del toon seguono le curve (creste delle dune, gobbe del muschio).
function griglia({ nx, nz, zA, zB, potenza = 1.7, larghezza, altezza, scalaUv = 1 }) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const uv = new Float32Array((nx + 1) * (nz + 1) * 2);
  for (let j = 0; j <= nz; j++) {
    const z = zA + (zB - zA) * Math.pow(j / nz, potenza);
    const W = larghezza(z);
    for (let i = 0; i <= nx; i++) {
      const x = -W + (2 * W * i) / nx;
      const k = j * (nx + 1) + i;
      pos[k * 3] = x; pos[k * 3 + 1] = altezza(x, z); pos[k * 3 + 2] = z;
      uv[k * 2] = x * scalaUv; uv[k * 2 + 1] = -z * scalaUv;
    }
  }
  const idx = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Tubo liscio lungo una spezzata: anelli di 'lati' vertici senza cucitura, così le normali lisce chiudono anche
// il contorno a guscio. raggio(t, a) → raggio all'ascissa t ∈ [0, 1] e all'angolo a.
function tubo(punti, raggio, lati = 8) {
  const n = punti.length;
  const T = punti.map((_, i) => new THREE.Vector3().subVectors(punti[Math.min(n - 1, i + 1)], punti[Math.max(0, i - 1)]).normalize());
  let nn = new THREE.Vector3().crossVectors(T[0], Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const N = [], B = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) nn = nn.clone().applyQuaternion(_q.setFromUnitVectors(T[i - 1], T[i])).normalize();
    N.push(nn);
    B.push(new THREE.Vector3().crossVectors(T[i], nn));
  }
  const pos = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    for (let k = 0; k < lati; k++) {
      const a = (k / lati) * PI * 2, r = raggio(t, a);
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      pos.push(punti[i].x + N[i].x * ca + B[i].x * sa, punti[i].y + N[i].y * ca + B[i].y * sa, punti[i].z + N[i].z * ca + B[i].z * sa);
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < lati; k++) {
      const a = i * lati + k, b = i * lati + ((k + 1) % lati), c = a + lati, d = b + lati;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Spezzata liscia (Catmull-Rom) da pochi punti di controllo.
function curva(punti, n) {
  return new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p))).getPoints(n - 1);
}

// Strato di roccia: prisma irregolare (sezione a 'lati' punti) alto h sopra y. Facce piatte, non indicizzato.
// Impilati fanno l'arenaria a strati dell'arco, le mese e i cumuli di pietre.
function lastra(rnd, x, y, z, rx, rz, h, lati = 7, rot = 0) {
  const pts = [];
  for (let i = 0; i < lati; i++) {
    const a = (i / lati) * PI * 2 + (rnd() - 0.5) * 0.45 + rot;
    const k = 0.8 + rnd() * 0.32;
    pts.push([Math.cos(a) * rx * k, Math.sin(a) * rz * k]);
  }
  const v = [];
  const y0 = y, y1 = y + h;
  for (let i = 0; i < lati; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % lati];
    v.push(x + bx, y0, z + bz, x + ax, y0, z + az, x + ax, y1, z + az);       // fianco
    v.push(x + bx, y0, z + bz, x + ax, y1, z + az, x + bx, y1, z + bz);
    v.push(x, y1, z, x + bx, y1, z + bz, x + ax, y1, z + az);                 // tetto
    v.push(x, y0, z, x + ax, y0, z + az, x + bx, y0, z + bz);                 // fondo
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

// Sasso: icosaedro deformato a facce piatte (alto 1, largo ~2). Per il contorno: stessa forma con normali «a palla».
function geometrieSasso(seme, dettaglio = 0, alto = 0.62) {
  const r = rumore2(seme);
  const g = new THREE.IcosahedronGeometry(1, dettaglio);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    const k = 0.72 + 0.55 * r(_p.x * 1.7 + 3, _p.z * 1.7 + _p.y * 1.3);
    p.setXYZ(i, _p.x * k, Math.max(-0.35, _p.y * k * alto), _p.z * k);
  }
  const base = piatta(g);
  const guscio = base.clone();
  const n = guscio.attributes.normal, q = guscio.attributes.position;
  for (let i = 0; i < q.count; i++) { _p.fromBufferAttribute(q, i).normalize(); n.setXYZ(i, _p.x, _p.y, _p.z); }
  return { base, guscio };
}

// Colore per vertice: fn(colore, x, y, z, nx, ny, nz) scrive in 'colore' (lineare, come fa pezzo()).
function coloraVertici(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    fn(_c, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Colore per faccia (geometria non indicizzata): fn(colore, centro, normale, indice) → toni netti da cartone.
// medieNormali: la normale è la media di quelle (lisce) dei tre vertici, così i due triangoli di un quadrilatero
// storto prendono lo stesso tono e le fasce di luce seguono la forma invece di fare la scacchiera.
function coloraFacce(g, fn, medieNormali = false) {
  const p = g.attributes.position, nv = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), cen = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    if (medieNormali && nv) n.set(nv.getX(i) + nv.getX(i + 1) + nv.getX(i + 2), nv.getY(i) + nv.getY(i + 1) + nv.getY(i + 2), nv.getZ(i) + nv.getZ(i + 1) + nv.getZ(i + 2)).normalize();
    else n.subVectors(c, b).cross(_s.subVectors(a, b)).normalize();
    cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    fn(_c, cen, n, i / 3);
    for (let k = 0; k < 3; k++) col.set([_c.r, _c.g, _c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Cel shading «in controluce» per le cose grandi e lontane (montagne, arco): tre toni netti come il toon di
// stile.js, ma con la luce del disegno (il sole basso dietro la scena) invece di quella di gioco, che arriva da
// davanti per i lottatori. Il colore di base viene dai vertici (strati della roccia, neve). La foschia si fa qui,
// per distanza (la nebbia di three.js schiarirebbe troppo le cime). luce2/sogliaX: un'altra luce per x > sogliaX
// (il sole sta in mezzo: le montagne a sinistra sono accese a destra e viceversa). sposta: GLSL sui vertici.
function materialeControluce(R, tempo, o) {
  const uni = THREE.UniformsUtils.merge([{
    uLuce: { value: o.luce.clone().normalize() },
    uLuce2: { value: (o.luce2 ?? o.luce).clone().normalize() },
    uSogliaX: { value: o.sogliaX ?? 1e9 },
    uOmbra: { value: new THREE.Color(o.ombra) },
    uMezza: { value: new THREE.Color(o.mezza ?? o.ombra) },
    uAcceso: { value: new THREE.Color(o.acceso) },
    uCima: { value: new THREE.Color(o.cima ?? o.acceso) },
    uSotto: { value: new THREE.Color(o.sotto ?? o.ombra) },
    uForze: { value: new THREE.Vector4(...(o.forze ?? [0.6, 0.4, 0.75, 0])) },     // ombra, mezza luce, acceso, ripiani
    uSoglie: { value: new THREE.Vector3(...(o.soglie ?? [0.1, 0.35, 0.72])) },     // mezza luce, acceso (luce), ripiani (n.y)
    uFoschia: { value: new THREE.Color(o.foschia ?? '#ffffff') },
    uFoschiaDa: { value: new THREE.Vector3(...(o.foschiaDa ?? [1e5, 2e5, 0])) },  // da, a (distanza), quanta
  }]);
  uni.uTempo = tempo;
  return R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexColors: true,
    vertexShader: /* glsl */`
      uniform float uTempo;
      varying vec3 vColore, vNorm, vMondo;
      void main() {
        vColore = color;
        vNorm = normalize(mat3(modelMatrix) * normal);
        vec3 transformed = position;
        ${o.sposta ?? ''}
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vMondo = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uLuce, uLuce2, uOmbra, uMezza, uAcceso, uCima, uSotto, uFoschia, uSoglie, uFoschiaDa;
      uniform vec4 uForze;
      uniform float uSogliaX;
      varying vec3 vColore, vNorm, vMondo;
      void main() {
        vec3 n = normalize(vNorm);
        float l = dot(n, vMondo.x < uSogliaX ? uLuce : uLuce2);
        vec3 base = vColore;
        vec3 c = mix(base, uOmbra, uForze.x);
        c = mix(c, mix(base, uMezza, uForze.y), smoothstep(uSoglie.x - 0.02, uSoglie.x + 0.02, l));
        c = mix(c, mix(base, uAcceso, uForze.z), smoothstep(uSoglie.y - 0.02, uSoglie.y + 0.02, l));
        c = mix(c, uCima, uForze.w * smoothstep(uSoglie.z - 0.02, uSoglie.z + 0.02, n.y));
        c = mix(c, uSotto, 0.6 * (1.0 - smoothstep(-0.6, -0.4, n.y)));
        float d = length(vMondo - cameraPosition);
        c = mix(c, uFoschia, smoothstep(uFoschiaDa.x, uFoschiaDa.y, d) * uFoschiaDa.z);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
}

// Toon nuovo (non in cache: lo si può modificare) con uno spostamento dei vertici nello shader, per il vento.
// codice: GLSL che sposta 'transformed' (può usare uTempo, position e, se istanziato, instanceMatrix).
function toonMosso(R, tempo, chiave, codice, opz = {}) {
  const m = R(toon(0xffffff, { nuovo: true, vertexColors: !!opz.vertexColors, lato: opz.lato }));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = tempo;
    sh.vertexShader = 'uniform float uTempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + codice);
  };
  m.customProgramCacheKey = () => chiave;
  return m;
}

// InstancedMesh da una lista { m, colore? } (registrata nella raccolta: si libera anche la sua memoria).
function istanze(R, geo, mat, lista, nome) {
  const im = R(new THREE.InstancedMesh(geo, mat, lista.length));
  lista.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.colore) im.setColorAt(i, _c.set(o.colore)); });
  im.name = nome;
  im.computeBoundingSphere();
  return im;
}

// ---------------------------------------------------------------------------------------------
// Nuvole dipinte: come creaNuvole di arene.js (quadrati che scorrono piano in x nello shader), ma con l'atlante
// disegnato qui con i toni di ogni arena e, a richiesta, con la nebbia (per i banchi di nuvole dentro la scena).
// Atlante 2×2 (celle 512×256); ogni cella è una lista di bolle [x, y, rx, ry]. Luce dal basso, corpo scuro sopra.
// ---------------------------------------------------------------------------------------------
function atlanteNuvole(R, celle, toni) {
  return R(texturaCanvas(1024, 512, (g) => {
    celle.forEach((bolle, k) => {
      const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256;
      const forma = (dy, sc) => {
        g.beginPath();
        for (const [x, y, rx, ry] of bolle) { g.moveTo(ox + x + rx * sc, oy + y + dy); g.ellipse(ox + x, oy + y + dy, rx * sc, ry * sc, 0, 0, PI * 2); }
        g.fill();
      };
      g.save();
      g.beginPath(); g.rect(ox + 3, oy + 3, 506, 250); g.clip();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = toni.luce; forma(0, 1);                       // la sagoma intera è luce (resta il bordo basso)
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = toni.mezzo; forma(-toni.bordo, 1);            // sagoma spostata in su: fascia di mezzo
      g.fillStyle = toni.corpo; forma(-toni.bordo * 2.4, 1);      // e il corpo, ancora più su
      g.restore();
    });
  }, { anisotropia: 1 }));
}
// Bolle per una nuvola lunga e sottile (striscia inclinata) e per un cumulo, nelle coordinate di una cella.
function bolleStriscia(rnd, n = 10, sale = 0, spessore = 1) {
  const b = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    b.push([46 + u * 420 + (rnd() - 0.5) * 18, 150 - u * sale + (rnd() - 0.5) * 14, 24 + rnd() * 38, (8 + rnd() * 9) * spessore * (0.45 + Math.sin(u * PI))]);
  }
  return b;
}
// Più strisce sottili e parallele, inclinate (cirri accesi dal sole basso).
function bolleStrisce(rnd, righe = 3, sale = 40, spessore = 1) {
  const b = [];
  for (let r = 0; r < righe; r++) {
    const y0 = 78 + (r * 120) / Math.max(1, righe - 1) + (rnd() - 0.5) * 16;
    const x0 = 30 + rnd() * 60, x1 = 470 - rnd() * 80, n = 8 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      b.push([x0 + u * (x1 - x0) + (rnd() - 0.5) * 12, y0 - u * sale + (rnd() - 0.5) * 6, 20 + rnd() * 26, (4 + rnd() * 5) * spessore * (0.4 + Math.sin(u * PI))]);
    }
  }
  return b;
}
function bolleCumulo(rnd, n = 9, alto = 1) {
  const b = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const alt = (26 + Math.sin(u * PI) * 66 + rnd() * 18) * alto;
    b.push([60 + u * 392 + (rnd() - 0.5) * 26, 214 - alt * 0.82, 30 + rnd() * 18 + Math.sin(u * PI) * 28, alt]);
  }
  return b;
}
function creaNuvoleDipinte(R, tex, nuvole, tempo, opz = {}) {
  const pos = [], uv = [], centro = [], idx = [];
  for (const nv of nuvole) {           // { x, y, z, w, h, k (cella 0..3), specchio }
    const u0 = (nv.k % 2) * 0.5, v1 = 1 - Math.floor(nv.k / 2) * 0.5, v0 = v1 - 0.5;
    const [ua, ub] = nv.specchio ? [u0 + 0.5, u0] : [u0, u0 + 0.5];
    const b = pos.length / 3, hw = nv.w / 2, hh = nv.h / 2;
    pos.push(nv.x - hw, nv.y - hh, nv.z, nv.x + hw, nv.y - hh, nv.z, nv.x + hw, nv.y + hh, nv.z, nv.x - hw, nv.y + hh, nv.z);
    uv.push(ua, v0, ub, v0, ub, v1, ua, v1);
    centro.push(nv.x, nv.x, nv.x, nv.x);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aCentro', new THREE.Float32BufferAttribute(centro, 1));
  geo.setIndex(idx);
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uVel: { value: opz.velocita ?? 1 }, uLargo: { value: opz.largo ?? 800 }, uOpacita: { value: opz.opacita ?? 1 } }]);
  uni.uMappa = { value: tex };          // (merge clonerebbe la texture: la si mette dopo)
  uni.uTempo = tempo;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      uniform float uTempo, uVel, uLargo;
      attribute float aCentro;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float nx = mod(aCentro + uTempo * uVel + uLargo * 0.5, uLargo) - uLargo * 0.5;
        p.x += nx - aCentro;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform sampler2D uMappa; uniform float uOpacita;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMappa, vUv);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(t.rgb, t.a * uOpacita);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: !!opz.nebbia,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = opz.nome ?? 'nuvole';
  m.renderOrder = opz.ordine ?? -900;
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Particelle animate tutte nello shader (sabbia, neve, lucciole, pulviscolo): un quadratino per istanza.
// Ogni particella ha un seme (posto nella scatola, velocità); il vento la sposta di 'uSposta' (integrato in JS,
// così le raffiche accelerano senza scatti) e lo shader la riavvolge nella scatola, sfumandola ai bordi.
// forma 0: disco morbido, allungato lungo il vento se allunga > 0; forma 1: bagliore col nucleo (lucciole).
// ---------------------------------------------------------------------------------------------
function creaParticelle(R, o) {
  const n = o.n;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = R(new THREE.InstancedBufferGeometry());
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const rnd = casuale(o.seme ?? 1);
  const semi = new Float32Array(n * 4);
  for (let i = 0; i < semi.length; i++) semi[i] = rnd();
  geo.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
  geo.instanceCount = n;
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSposta: { value: new THREE.Vector3() }, uRaffica: { value: 0 }, uOpacita: { value: o.opacita ?? 1 },
    uMin: { value: new THREE.Vector3(...o.min) }, uTaglia: { value: new THREE.Vector3(...o.taglia) },
    uDim: { value: new THREE.Vector2(...o.dim) }, uVento: { value: new THREE.Vector3(...(o.vento ?? [1, 0, 0])).normalize() },
    uAllunga: { value: o.allunga ?? 0 }, uOscilla: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) },
    uLampeggio: { value: o.lampeggio ?? 0 },
    uColore: { value: new THREE.Color(o.colore) }, uColore2: { value: new THREE.Color(o.colore2 ?? o.colore) },
  }]);
  uni.uTempo = o.tempo;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec4 aSeme;
      uniform float uTempo, uRaffica, uAllunga, uOpacita, uLampeggio;
      uniform vec3 uSposta, uMin, uTaglia, uVento, uOscilla;
      uniform vec2 uDim;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        vUv = uv;
        float f = aSeme.w * 37.0 + aSeme.x * 11.0;
        vec3 p = uMin + aSeme.xyz * uTaglia + uSposta * (0.65 + 0.7 * aSeme.w);
        p += uOscilla * vec3(sin(uTempo * 0.9 + f), sin(uTempo * 1.3 + f * 1.7), sin(uTempo * 0.7 + f * 2.3));
        vec3 q = mod(p - uMin, uTaglia) / uTaglia;
        p = uMin + q * uTaglia;
        vec3 b = smoothstep(vec3(0.0), vec3(0.08), q) * (1.0 - smoothstep(vec3(0.92), vec3(1.0), q));
        float alfa = b.x * b.y * b.z * uOpacita * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        if (uLampeggio > 0.0) alfa *= smoothstep(0.1, 0.9, sin(uTempo * uLampeggio * (0.6 + aSeme.y) + f));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float s = mix(uDim.x, uDim.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        vec2 dir = vec2(1.0, 0.0);
        vec3 dv = (modelViewMatrix * vec4(uVento, 0.0)).xyz;
        if (uAllunga > 0.0 && length(dv.xy) > 0.001) dir = normalize(dv.xy);
        float lung = 1.0 + uAllunga * (0.25 + uRaffica);
        mvPosition.xy += dir * position.x * s * lung + vec2(-dir.y, dir.x) * position.y * s;
        vAlfa = alfa;
        vMisto = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform vec3 uColore, uColore2;
      varying vec2 vUv;
      varying float vAlfa, vMisto;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        #if FORMA == 1
          float a = pow(max(0.0, 1.0 - d), 1.8) * 0.7 + (1.0 - smoothstep(0.14, 0.28, d));
        #else
          float a = 1.0 - smoothstep(0.4, 1.0, d);
        #endif
        a *= vAlfa;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uColore, uColore2, vMisto), min(a, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
    blending: o.additivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.ordine ?? 2;
  mesh.name = o.nome ?? 'particelle';
  mesh.userData.u = uni;
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Veli di nebbia: banchi verticali con la cima ondulata che scorrono di lato, tutti in una geometria (un draw call).
// strati: { x, y, z, w, h, colore, alfa, vel, scala, seme, ry, basso (sfumatura in fondo, 0…1) }.
// ---------------------------------------------------------------------------------------------
function creaVeli(R, strati, tempo, nome = 'nebbia') {
  const pos = [], uv = [], dati = [], dati2 = [], col = [], idx = [];
  const ordinati = [...strati].sort((a, b) => a.z - b.z);       // i più lontani prima (disegnati per primi)
  for (const s of ordinati) {
    const b = pos.length / 3;
    const ry = s.ry ?? 0, cx = Math.cos(ry), sx = Math.sin(ry);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * s.w;
      pos.push(s.x + lx * cx, s.y + v * s.h, s.z - lx * sx);
      uv.push(u, v);
      dati.push(s.alfa, s.vel, s.scala ?? 0.05, s.seme ?? 0);
      dati2.push(s.basso ?? 0, s.cima ?? 0.45);
      _c.set(s.colore);
      col.push(_c.r, _c.g, _c.b);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 4));
  geo.setAttribute('aDati2', new THREE.Float32BufferAttribute(dati2, 2));
  geo.setAttribute('aColore', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]);
  uni.uTempo = tempo;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec4 aDati; attribute vec2 aDati2; attribute vec3 aColore;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      void main() {
        vUv = uv; vDati = aDati; vDati2 = aDati2; vColore = aColore;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vX = w.x;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float uTempo;
      varying vec2 vUv; varying vec4 vDati; varying vec2 vDati2; varying vec3 vColore; varying float vX;
      ${GLSL_RUMORE}
      ${GLSL_FBM}
      void main() {
        float x = vX * vDati.z + uTempo * vDati.y + vDati.w * 17.0;
        float cima = vDati2.y + 0.3 * (fbm3(vec2(x * 0.55, vDati.w * 3.1 + uTempo * 0.02)) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.32, cima + 0.04, vUv.y);
        a *= 0.55 + 0.45 * fbm3(vec2(x * 1.6, vUv.y * 2.4 - uTempo * 0.03 + vDati.w));
        a *= smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        if (vDati2.x > 0.0) a *= smoothstep(0.0, vDati2.x, vUv.y);
        a *= vDati.x;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColore, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}

// =============================================================================================
// Arena — Deserto: «Dune dell'Arco Rosso»
// Dune al tramonto, un grande arco di roccia rossa a destra, montagne viola lontane, cielo viola-arancio con
// nuvole basse. Animazioni: sabbia portata dal vento a folate (strisce sul terreno, granelli e sbuffi in aria),
// foschia di calore sull'orizzonte (le rocce lontane tremolano), nuvole lente.
// =============================================================================================

// Sabbia compatta: increspature del vento (onde storte che si ripetono sulla tessera) e granelli. Quasi bianca:
// il colore lo danno i vertici del terreno, le ombre viola lo shader (controluce).
function texturaSabbia(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(612);
    g.fillStyle = '#f4ece6'; g.fillRect(0, 0, W, W);
    const N = 8;
    for (let k = 0; k < N; k++) {
      const y0 = (k + 0.5) * W / N;
      const fase = rnd() * PI * 2, amp = 4 + rnd() * 5;
      const linea = (dy, spess, colore) => {
        g.lineWidth = spess; g.strokeStyle = colore; g.lineCap = 'round';
        g.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const y = y0 + dy + Math.sin((x / W) * PI * 4 + fase) * amp + Math.sin((x / W) * PI * 10 + fase * 2) * amp * 0.3;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      };
      linea(5, 9, 'rgba(170,112,118,0.13)');        // lato in ombra dell'increspatura
      linea(-1, 3, 'rgba(255,255,255,0.5)');        // cresta chiara
    }
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = rnd() < 0.55 ? 'rgba(150,96,92,0.20)' : 'rgba(255,255,255,0.5)';
      g.fillRect(rnd() * W, rnd() * W, 2, 2);
    }
  }, { ripeti: true }));
}

// Quota delle dune. La piana di lotta è piatta; dietro le dune crescono in fretta; a sinistra la grande duna in ombra;
// sotto l'arco un monticello di sabbia che ne copre i piedi.
function altezzaDeserto(r) {
  return (x, z) => {
    const ax = Math.abs(x);
    const dietro = liscio(-9, -34, z);
    const lati = liscio(28, 50, ax) * (0.35 + 0.65 * liscio(12, -8, z));
    const m = Math.max(dietro, lati);
    // creste lunghe, quasi parallele all'orizzonte, che serpeggiano: andando verso il fondo prima lo scivolo ripido
    // (guarda la camera ed è in ombra), poi il dorso lungo e dolce. Le creste vanno e vengono lungo x.
    const u = -z * 0.021 + 0.55 * Math.sin(x * 0.013 + 0.6) + 0.25 * Math.sin(x * 0.034 + 2.2) + 0.08 * Math.sin(x * 0.09 - z * 0.03);
    const k = Math.floor(u), f = u - k;
    const prof = f < 0.26 ? Math.pow(f / 0.26, 0.8) : Math.pow((1 - f) / 0.74, 1.7);
    const env = 0.25 + 0.75 * liscio(0.28, 0.62, fbm(r, x * 0.011 + k * 13.7, k * 5.3, 2));
    let alt = 2.5 + 8 * liscio(-14, -85, z);
    alt *= 1 - 0.6 * liscio(-200, -420, z);
    let y = m * (prof * env * alt + (fbm(r, x * 0.03, z * 0.03, 2) - 0.5) * 1.6);
    // la grande duna a mezzaluna a sinistra: cresta da (-11, -12) verso il fondo, scivolo ripido verso la piana
    {
      const px = x + 11, pz = z + 12;
      const s = px * -0.85 + pz * -0.53;
      const d = px * -0.53 + pz * 0.85 + 0.0035 * s * s;          // > 0: dalla parte della camera
      const H = 8.5 * Math.pow(Math.sin(PI * clamp(s / 80, 0, 1)), 0.6);
      const p = d > 0 ? Math.max(0, 1 - d / 8) ** 1.15 : Math.max(0, 1 + d / 26) ** 1.5;
      y = Math.max(y, H * p);
    }
    // a destra il terreno sale piano verso l'arco, e un monticello di sabbia ne copre i piedi
    y += 3 * liscio(16, 55, x) * liscio(-16, -48, z) * (1 - liscio(-70, -110, z));
    y += 5.5 * Math.exp(-(((x - 33) / 26) ** 2) - (((z + 64) / 13) ** 2));
    return y;
  };
}

// Pila di strati di roccia (arenaria): anelli con la stessa sezione irregolare e un gradino tra uno strato e
// l'altro (sporgenze e sottosquadri come nel disegno). strati: [{ y0, y1, x, z, r, sx, sz, k: [fattori per lato] }].
// tinta(colore, indice dello strato): colore di ogni strato (anche sul gradino sotto), se c'è.
function pila(strati, lati, rot = 0, rastrema = 0.93, tinta = null) {
  const anelli = [];
  for (const s of strati) {
    for (const [y, rid] of [[s.y0, 1], [s.y1, rastrema]]) {
      anelli.push(Array.from({ length: lati }, (_, i) => {
        const a = (i / lati) * PI * 2 + rot, r = s.r * s.k[i] * rid;
        return new THREE.Vector3(s.x + Math.cos(a) * r * s.sx, y, s.z + Math.sin(a) * r * s.sz);
      }));
    }
  }
  const v = [], col = [];
  const t = (a, b, c, k) => {
    v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    if (tinta) { tinta(_c, k); for (let q = 0; q < 3; q++) col.push(_c.r, _c.g, _c.b); }
  };
  for (let j = 0; j < anelli.length - 1; j++) {
    const A = anelli[j], B = anelli[j + 1], k = Math.floor((j + 1) / 2);
    for (let i = 0; i < lati; i++) { const i1 = (i + 1) % lati; t(A[i1], A[i], B[i], k); t(A[i1], B[i], B[i1], k); }
  }
  const cima = anelli[anelli.length - 1], fondo = anelli[0];
  const cc = cima.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / lati);
  const cf = fondo.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / lati);
  for (let i = 0; i < lati; i++) { const i1 = (i + 1) % lati; t(cc, cima[i1], cima[i], strati.length - 1); t(cf, fondo[i], fondo[i1], 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  if (tinta) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Strati per pila(): da y0 a y1, raggio che segue profilo(t) (t = 0 in basso, 1 in cima), piccoli spostamenti.
function stratiRoccia(rnd, { x, z, y0, y1, n, r, profilo, sx = 1, sz = 0.8, lati = 9, sposta = 0.5, ruvido = 0.24 }) {
  const strati = [];
  let y = y0;
  // solchi verticali e facce lunghe: ogni lato ha una sporgenza sua che continua in tutti gli strati (la roccia
  // resta un blocco unico), più un poco di variazione per strato (i gradini tra uno strato e l'altro)
  const solchi = Array.from({ length: lati }, () => (rnd() < 0.3 ? 0.8 : 1) * (0.82 + 0.34 * rnd()));
  for (let i = 0; i < n; i++) {
    const h = ((y1 - y0) / n) * (0.75 + rnd() * 0.5);
    const yy1 = i === n - 1 ? y1 : Math.min(y1, y + h);
    const k = Array.from({ length: lati }, (_, j) => (1 - ruvido / 2 + ruvido * rnd()) * solchi[j]);
    strati.push({ y0: y, y1: yy1, x: x + (rnd() - 0.5) * sposta, z: z + (rnd() - 0.5) * sposta, r: r * profilo((i + 0.5) / n) * (0.95 + rnd() * 0.1), sx, sz, k });
    y = yy1;
  }
  return strati;
}

function costruisciDeserto(R) {
  const rnd = casuale(3307);
  const rumore = rumore2(19);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-deserto';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });

  // Luci: sole basso e caldo da davanti a sinistra (i lottatori restano leggibili), cielo viola, rimbalzo della sabbia.
  const sole = new THREE.DirectionalLight('#ffc9a2', 2.8);
  sole.position.set(-11, 8, 12);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#b996c8', '#b26f58', 1.2);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo del tramonto: viola in alto, rosa e pesca all'orizzonte; il sole basso al centro con un grande alone.
  const ORIZZONTE = '#f7c59b';
  const dirSole = new THREE.Vector3(-0.05, 0.03, -1).normalize();
  gruppo.add(creaCielo(R, {
    zenit: '#3b344f', alto: '#5f506d', medio: '#d98f88', orizzonte: ORIZZONTE,
    sole: '#fff3d6', alone: '#ffbd85', dirSole, raggioSole: 0.024, forzaAlone: 0.8, fasce: [0.05, 0.03, 0.2, 0.17],
  }));
  const nebbia = new THREE.FogExp2(ORIZZONTE, 0.0034);

  // Nuvole: grandi strisce scure e oblique in alto (accese d'arancio da sotto) e banchi bassi rosati sull'orizzonte.
  {
    const tex = atlanteNuvole(R, [bolleStrisce(rnd, 3, 70, 1.2), bolleStrisce(rnd, 4, 40, 0.9), bolleStriscia(rnd, 12, 10, 1.5), bolleStrisce(rnd, 2, 30, 1.1)],
      { luce: '#ffb27c', mezzo: '#a8707e', corpo: '#5e4f69', bordo: 4 });
    const nuvole = creaNuvoleDipinte(R, tex, [
      // in alto: due masse scure ai lati e cirri obliqui accesi d'arancio
      { x: -300, y: 128, z: -330, w: 320, h: 110, k: 1 }, { x: 330, y: 140, z: -340, w: 340, h: 110, k: 1, specchio: true },
      { x: -150, y: 92, z: -330, w: 300, h: 100, k: 0 }, { x: 150, y: 104, z: -330, w: 280, h: 90, k: 3, specchio: true },
      { x: 20, y: 132, z: -335, w: 300, h: 100, k: 0, specchio: true }, { x: -20, y: 70, z: -325, w: 220, h: 70, k: 3 },
      // banchi bassi e lunghi sull'orizzonte
      { x: -250, y: 30, z: -320, w: 220, h: 26, k: 2 }, { x: 90, y: 24, z: -320, w: 260, h: 24, k: 2, specchio: true },
      { x: 330, y: 36, z: -320, w: 200, h: 26, k: 2 }, { x: -80, y: 50, z: -325, w: 180, h: 26, k: 2, specchio: true },
    ], tempo, { velocita: 0.9, largo: 1000 });
    gruppo.add(nuvole);
  }

  // ---- Terreno: sabbia compatta sulla piana di lotta, dune che salgono dietro, la grande duna in ombra a sinistra ----
  const altezza = altezzaDeserto(rumore);
  const vento = { sposta: 0, forza: 0 };
  {
    const g = griglia({ nx: 110, nz: 80, zA: 34, zB: -520, potenza: 2.0, larghezza: (z) => 44 + 1.3 * (34 - z), altezza, scalaUv: 1 / 8 });
    // colori di base della sabbia (pesca, un po' più calda nelle conche e più rosata lontano); la luce la fa lo shader
    const base = new THREE.Color('#eaa98a'), conca = new THREE.Color('#dc957e'), lontana = new THREE.Color('#e2a08f');
    coloraVertici(g, (c, x, y, z) => {
      c.copy(base).lerp(conca, clamp(-y * 0.25, 0, 0.6)).lerp(lontana, liscio(-60, -240, z));
      c.multiplyScalar(0.96 + 0.08 * fbm(rumore, x * 0.05, z * 0.05, 2));
    });
    const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
    mat.map = texturaSabbia(R);
    // Oltre al toon (luce di gioco da davanti), lo shader aggiunge il controluce del disegno: il sole basso dietro a
    // sinistra lascia in ombra viola i pendii che guardano la camera e accende le creste (bordi netti, per pixel).
    // E la sabbia portata dal vento: strisce chiare che corrono sulle dune, più forti nelle folate.
    const uni = {
      uTempo: tempo, uSposta: { value: 0 }, uRaffica: { value: 0 }, uColSabbia: { value: new THREE.Color('#ffe3c4') },
      uLuceD: { value: new THREE.Vector3(-0.35, 0.55, -0.76).normalize() }, uSoglieD: { value: new THREE.Vector2(0.3, 0.76) },
      uTintaOmbra: { value: new THREE.Vector3(0.5, 0.37, 0.58) }, uTintaLuce: { value: new THREE.Vector3(1.12, 1.04, 0.9) },
    };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = 'varying vec3 vMondoS;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vMondoS = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uTempo, uSposta, uRaffica;\nuniform vec3 uColSabbia, uLuceD, uTintaOmbra, uTintaLuce;\nuniform vec2 uSoglieD;\nvarying vec3 vMondoS;\n' + GLSL_RUMORE + '\n'
        + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        {
          float dist = length(vMondoS - cameraPosition);
          float vicino = 1.0 - smoothstep(30.0, 120.0, dist);
          vec2 q = vec2((vMondoS.x - uSposta) * 0.075, vMondoS.z * 0.55 + uTempo * 0.12);
          float filo = rumore(q) * 0.65 + rumore(q * 2.3 + 4.1) * 0.35;
          float w = 0.02 + dist * 0.0006;
          float striscia = smoothstep(0.66 - w, 0.66 + w, filo);
          float folata = smoothstep(0.38, 0.72, rumore(vec2((vMondoS.x - uSposta * 1.15) * 0.02, vMondoS.z * 0.06 + 7.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uColSabbia, striscia * folata * vicino * (0.2 + 0.6 * uRaffica));
        }`).replace('#include <opaque_fragment>', /* glsl */`{
          vec3 nM = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          float lv = dot(nM, uLuceD);
          outgoingLight *= mix(uTintaOmbra, vec3(1.0), smoothstep(uSoglieD.x - 0.03, uSoglieD.x + 0.03, lv));
          outgoingLight *= mix(vec3(1.0), uTintaLuce, smoothstep(uSoglieD.y - 0.03, uSoglieD.y + 0.03, lv));
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'deserto-sabbia-al-vento';
    const terreno = new THREE.Mesh(R(g), mat);
    terreno.name = 'dune';
    gruppo.add(terreno);
    aggiornamenti.push(() => { uni.uSposta.value = vento.sposta; uni.uRaffica.value = vento.forza; });
  }

  // ---- Arco di arenaria rossa a destra: pilastro a strati (cappello largo), campata, piede destro ----
  // In controluce come nel disegno: corpo malva scuro, bordi verso il sole accesi d'arancio, ripiani sabbiosi.
  const AX = 15, AZ = -62;
  const ARENARIA = ['#a24d3f', '#b05843', '#94453b', '#b86147'].map((c) => new THREE.Color(c));
  const tintaStrato = (c, y) => c.copy(ARENARIA[((Math.floor((y + 40) / 3.4) % 4) + 4) % 4]);
  {
    const parti = [];
    const perFaccia = (g) => coloraFacce(g, (c, cen) => tintaStrato(c, cen.y));
    const perStrato = (c, k) => c.copy(ARENARIA[k % ARENARIA.length]);
    // pilastro massiccio: largo alla base, stretto in vita, col cappello largo in cima; pochi strati alti con i
    // solchi verticali delle crepe
    const CIMA = 21.5;
    parti.push(pila(stratiRoccia(rnd, {
      x: AX, z: AZ, y0: -4, y1: CIMA, n: 6, r: 7.0, sx: 1.08, sz: 0.76, lati: 13, sposta: 0.8, ruvido: 0.12,
      profilo: (t) => (t < 0.85 ? 1 - 0.15 * Math.sin((t / 0.85) * PI) : 1.09),
    }), 13, 0.3, 0.99, perStrato));
    // campata: tubo grosso e sfaccettato (blocchi di roccia come il pilastro) che parte dal cappello, sale un poco
    // e scende sul piede destro; i colori degli strati vanno per vertice (niente scacchiera sui pendii)
    const via = curva([[AX - 1, CIMA - 3, AZ], [AX + 10, CIMA + 0.8, AZ - 1.5], [AX + 19, CIMA + 1.2, AZ - 3.5], [AX + 27, CIMA - 2.5, AZ - 6],
      [AX + 32, CIMA - 9, AZ - 8], [AX + 34.5, CIMA - 15, AZ - 9.5], [AX + 35, -3, AZ - 10.5]], 13);
    const campata = tubo(via, (t, a) => (5.6 + 1.6 * Math.abs(t - 0.4) * 2) * (1 + 0.17 * Math.sin(a * 2 + t * 9 + 1) + 0.09 * Math.sin(a * 5 + t * 4)), 7);
    coloraVertici(campata, (c, x, y) => tintaStrato(c, y));
    const sfaccettata = campata.toNonIndexed();
    sfaccettata.computeVertexNormals();
    parti.push(sfaccettata);
    campata.dispose();
    // piede destro: strati larghi
    parti.push(pila(stratiRoccia(rnd, { x: AX + 35, z: AZ - 10.5, y0: -4, y1: 10, n: 3, r: 7.2, sx: 1, sz: 0.8, lati: 10, sposta: 1.4, ruvido: 0.3, profilo: (t) => 1 - 0.2 * t }), 10, 0.6, 0.97, perStrato));
    // massi e strati crollati ai piedi del pilastro
    for (let k = 0; k < 7; k++) {
      const a = rnd() * PI * 2, d = 7 + rnd() * 7;
      parti.push(perFaccia(lastra(rnd, AX + Math.cos(a) * d, -1.5, AZ + Math.sin(a) * d * 0.7, 1.6 + rnd() * 1.8, 1.3 + rnd() * 1.3, 1.8 + rnd() * 1.8, 6, rnd())));
    }
    // massi di arenaria sparsi sulle dune, scuri coi bordi accesi come nel disegno
    for (const [x, z, r, h, seme] of [[-23, -27, 2.4, 2.6, 3], [-33, -46, 3.4, 3.6, 4], [-12, -58, 2.2, 2.2, 5], [25, -31, 2.2, 2.4, 6], [6, -50, 2.8, 2.8, 7], [-4, -76, 3.6, 3.8, 8], [AX - 9, AZ + 9, 2.8, 3.2, 9], [AX + 12, AZ + 7, 2.2, 2.4, 10], [-52, -70, 4.4, 4.8, 11], [54, -46, 3.2, 3.4, 12]]) {
      const { base, guscio } = geometrieSasso(seme, 1, 0.85);
      guscio.dispose();
      base.applyMatrix4(_m.compose(_p.set(x, altezza(x, z) + h * 0.2, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(r, h, r * 0.85)));
      parti.push(coloraFacce(base, (c, cen) => tintaStrato(c, cen.y)));
    }
    const mat = materialeControluce(R, tempo, {
      luce: new THREE.Vector3(0.62, 0.28, -0.73), luce2: new THREE.Vector3(-0.62, 0.28, -0.73), sogliaX: 0,   // il sole del disegno: dietro, al centro
      ombra: '#38222f', mezza: '#a85444', acceso: '#ff9a62', cima: '#c98463', sotto: '#261523',
      forze: [0.7, 0.5, 0.82, 0.85], soglie: [0.12, 0.42, 0.72],
    });
    const m = new THREE.Mesh(R(unisci(parti)), mat);
    m.name = 'arco-di-roccia';
    gruppo.add(m);
  }
  // ---- Mese basse al centro e massicci frastagliati (in controluce, nella foschia; tremolano col calore) ----
  {
    const parti = [];
    for (const [mx, mz, r, h] of [[-36, -128, 18, 9], [6, -158, 28, 8], [46, -122, 13, 11], [-88, -170, 24, 12], [118, -186, 24, 9], [-142, -146, 16, 7], [-12, -104, 9, 5]]) {
      parti.push(pila(stratiRoccia(rnd, { x: mx, z: mz, y0: -6, y1: h, n: 3, r, sx: 1, sz: 0.45, lati: 9, sposta: 2, profilo: (t) => 1 - 0.12 * t }), 9, rnd()));
    }
    // massicci: alti a sinistra, più bassi dietro l'arco (si vedono anche dentro l'apertura)
    const { geo } = massiccio(rumore, [
      [-30, -205, 26, 30, 0.4, 3], [-62, -214, 44, 38, 1.3, 4], [-92, -196, 34, 30, 2.2, 3], [-128, -222, 56, 46, 0.7, 3], [-170, -205, 42, 36, 1.9, 4],
      [-214, -228, 60, 50, 0.2, 3], [-262, -210, 44, 40, 2.6, 3], [-310, -232, 52, 48, 1.1, 4], [8, -230, 18, 30, 0.9, 3],
      [62, -258, 26, 32, 1.6, 3], [104, -246, 36, 36, 0.5, 4], [150, -266, 30, 34, 2.4, 3], [196, -250, 46, 44, 1.2, 3], [250, -270, 38, 40, 0.3, 4], [304, -252, 48, 46, 2.0, 3],
    ], { W: 360, zA: -165, zB: -310, nx: 170, nz: 28, taglio: -3, ruvido: 10, crinali: 16 });
    parti.push(geo);
    const lontani = unisci(parti.map((g) => coloraFacce(g, (c, cen) => c.set(fbm(rumore, cen.x * 0.03, cen.y * 0.08, 2) > 0.55 ? '#6a4c62' : '#5d4459'))));
    const mat = materialeControluce(R, tempo, {
      luce: new THREE.Vector3(0.45, 0.25, -0.86), luce2: new THREE.Vector3(-0.45, 0.25, -0.86), sogliaX: 0,   // il sole in mezzo
      ombra: '#2a1f35', mezza: '#87596c', acceso: '#f2916a', cima: '#b67a70',
      forze: [0.45, 0.6, 0.95, 0.7], soglie: [0.15, 0.46, 0.86],
      foschia: '#c98d88', foschiaDa: [120, 340, 0.36],
      // foschia di calore: vicino al suolo le rocce lontane tremolano (ondine orizzontali che salgono)
      sposta: /* glsl */`
        float lontano = smoothstep(90.0, 160.0, -position.z);
        float basso = 1.0 - smoothstep(-2.0, 22.0, position.y);
        transformed.x += sin(uTempo * 5.2 + position.y * 1.6 + position.x * 0.04) * 0.85 * lontano * basso;
        transformed.y += sin(uTempo * 3.7 + position.x * 0.21) * 0.18 * lontano * basso;`,
    });
    const rocce = new THREE.Mesh(R(lontani), mat);
    rocce.name = 'mese-e-montagne';
    gruppo.add(rocce);
  }

  // ---- Sassi sparsi sulle dune (istanze) e massi vicini ai lati della piana (con contorno) ----
  {
    const sasso = geometrieSasso(5, 0, 0.85);
    const sparsi = [];
    for (let n = 0; n < 600 && sparsi.length < 70; n++) {
      const z = 6 - Math.pow(rnd(), 1.6) * 150;
      const x = (rnd() - 0.5) * (60 + (6 - z) * 1.2);
      if (Math.abs(x) < 14 && z > -12) continue;                        // la piana di lotta resta pulita
      if (z > 3 && Math.abs(x) < 24) continue;
      const s = (0.25 + rnd() * 0.9) * (1 + Math.max(0, -z) * 0.012);
      sparsi.push({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.25, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s * (1 + rnd() * 0.5), s, s)).clone(), colore: scegli(rnd, ['#8f4c3e', '#a5583f', '#7c4239', '#6d3f45']) });
    }
    gruppo.add(istanze(R, R(sasso.base), toon(0xffffff, { istanze: 'deserto-sassi' }), sparsi, 'sassi'));
    const massi = [[-15.5, -5.5, 1.5, 0.4], [-19, -10, 2.3, 1.2], [-13.5, -14, 1.2, 2.0], [16.5, -6.5, 1.8, 0.9], [21.5, -12, 2.7, 2.6], [13.8, -16, 1.4, 0.2], [-24, 5, 1.1, 1.7], [26, 7, 1.3, 0.5]]
      .map(([x, z, s, ry]) => ({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.2, z), _q.setFromAxisAngle(_s.set(0, 1, 0), ry), _s.set(s * 1.2, s * 1.1, s)).clone(), colore: scegli(rnd, ['#a8563f', '#b9633f', '#96483c']) }));
    const im = istanze(R, sasso.base, toon(0xffffff, { istanze: 'deserto-massi', morbido: true }), massi, 'massi');
    const co = istanze(R, R(sasso.guscio), materialeContorno(0.06), massi.map((o) => ({ m: o.m })), 'contorni-massi');
    co.renderOrder = -1;
    gruppo.add(im, co);
  }

  // ---- Sabbia portata dal vento: granelli allungati che volano bassi e sbuffi di polvere che rotolano a folate ----
  const granelli = creaParticelle(R, {
    n: 360, seme: 71, tempo, nome: 'sabbia-in-volo', min: [-46, 0.05, -42], taglia: [92, 3.4, 56], dim: [0.05, 0.13], allunga: 12,
    vento: [1, 0.03, 0], colore: '#ffdcb4', colore2: '#eaa98a', opacita: 0.6, oscilla: [0.3, 0.22, 0.4],
  });
  const sbuffi = creaParticelle(R, {
    n: 26, seme: 83, tempo, nome: 'sbuffi-di-sabbia', min: [-60, 0.4, -64], taglia: [120, 2.6, 58], dim: [3.0, 7.0],
    vento: [1, 0, 0], colore: '#f6c8a2', colore2: '#e6a88f', opacita: 0.16, oscilla: [0.6, 0.35, 0.6], ordine: 1,
  });
  gruppo.add(granelli, sbuffi);
  aggiornamenti.push((dt, t) => {
    const f = raffica(t);
    vento.forza = f;
    vento.sposta += (4 + 22 * f) * dt;
    granelli.userData.u.uSposta.value.set(vento.sposta, 0, 0);
    granelli.userData.u.uRaffica.value = f;
    granelli.userData.u.uOpacita.value = 0.12 + 0.85 * f;
    sbuffi.userData.u.uSposta.value.set(vento.sposta * 0.8, 0, 0);
    sbuffi.userData.u.uOpacita.value = 0.03 + 0.2 * f;
  });

  // ---- Foschia di calore: ondine chiare che salgono tremolando sopra l'orizzonte ----
  {
    const geo = R(new THREE.PlaneGeometry(700, 16));
    geo.translate(0, 5, -128);
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColore: { value: new THREE.Color('#fff0d8') } }]);
    uni.uTempo = tempo;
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
        #include <fog_pars_fragment>
        uniform float uTempo; uniform vec3 uColore;
        varying vec3 vMondo;
        void main() {
          float y = vMondo.y;
          float base = 1.0 - smoothstep(-2.5, 11.0, y);
          float onda = sin(y * 2.4 - uTempo * 1.7 + sin(vMondo.x * 0.06 + uTempo * 0.8) * 2.2 + sin(vMondo.x * 0.017 - uTempo * 0.3) * 3.0);
          float righe = smoothstep(0.72, 0.98, onda) * (0.6 + 0.4 * sin(vMondo.x * 0.025 + uTempo * 0.5));
          float a = (righe * 0.2 + 0.1) * base * smoothstep(-3.0, -1.0, y);
          a *= 1.0 - smoothstep(250.0, 340.0, abs(vMondo.x));
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColore, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true,
    }));
    const calore = new THREE.Mesh(geo, mat);
    calore.name = 'foschia-di-calore';
    calore.renderOrder = 1;
    gruppo.add(calore);
  }

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 6611, detriti: ['#d98a63', '#b8644a', '#f2b48a', '#8c4b3f', '#e8a97c', '#6e3f4a'], polvere: ['#f8d0aa', '#c98e80'] },
  };
}

// =============================================================================================
// Arena — Foresta: «Radura dei Giganti»
// Una radura di muschio tra alberi enormi e scuri, raggi di luce tra i tronchi, nebbia, toni grigio-verdi e azzurri e
// il sole caldo dietro gli alberi al centro. Animazioni: raggi che pulsano, foglie che cadono, lucciole e pulviscolo,
// rami e liane che ondeggiano, nebbia che scorre.
// =============================================================================================

// Muschio e terra: macchie di muschio di tre verdi, foglie secche, sassolini. Le macchie si ripetono oltre i bordi.
function texturaMuschio(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(818);
    g.fillStyle = '#a3a8a6'; g.fillRect(0, 0, W, W);
    const chiazza = (x, y, r, colore) => {
      const pts = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; const k = 0.7 + rnd() * 0.5; pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k * 0.8]); }
      g.fillStyle = colore;
      for (const dx of [-W, 0, W]) {
        for (const dy of [-W, 0, W]) {
          g.beginPath();
          pts.forEach(([px, py], i) => (i ? g.lineTo(x + dx + px, y + dy + py) : g.moveTo(x + dx + px, y + dy + py)));
          g.closePath(); g.fill();
        }
      }
    };
    for (let i = 0; i < 30; i++) chiazza(rnd() * W, rnd() * W, 34 + rnd() * 58, ['#9aa595', '#959e90', '#a1ab9b'][i % 3]);
    for (let i = 0; i < 22; i++) chiazza(rnd() * W, rnd() * W, 10 + rnd() * 18, ['#acb7a1', '#8b9289'][i % 2]);
    const ovunque = (x, y, disegna) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) disegna(x + dx, y + dy); };
    for (let i = 0; i < 110; i++) {
      const x = rnd() * W, y = rnd() * W, rx = 5 + rnd() * 4, ry = 2 + rnd() * 1.5, a = rnd() * PI;
      g.fillStyle = scegli(rnd, ['#a8957f', '#988a7a', '#b29d84', '#8e8274']);
      ovunque(x, y, (px, py) => { g.beginPath(); g.ellipse(px, py, rx, ry, a, 0, PI * 2); g.fill(); });
    }
    for (let i = 0; i < 50; i++) {
      const x = rnd() * W, y = rnd() * W, r = 2 + rnd() * 3.5;
      ovunque(x, y, (px, py) => {
        g.fillStyle = '#6a6b66'; g.beginPath(); g.arc(px + 1, py + 1.5, r, 0, PI * 2); g.fill();
        g.fillStyle = '#c3c3ba'; g.beginPath(); g.arc(px, py, r, 0, PI * 2); g.fill();
      });
    }
  }, { ripeti: true }));
}

// Tronco gigante: tubo che si svasa alla base in contrafforti (le radici a lama), corteccia un po' storta.
function raggioTronco(R0, nRadici, fase, svasa = 1) {
  return (t, a) => {
    const base = Math.pow(Math.max(0, 1 - t / 0.13), 2.2) * svasa;
    const lama = Math.pow(0.5 + 0.5 * Math.cos(a * nRadici + fase), 3);
    return R0 * (1 - 0.38 * t) * (1 + base * (0.3 + 1.25 * lama)) * (1 + 0.05 * Math.sin(a * 3 + t * 22 + fase));
  };
}
function percorsoTronco(x, z, H, piega, rnd, n = 16) {
  const pts = [];
  const fx = (rnd() - 0.5) * piega, fz = (rnd() - 0.5) * piega * 0.6;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(i / (n - 1), 1.7);                            // anelli più fitti in basso, dove si svasa
    pts.push(new THREE.Vector3(x + fx * Math.sin(t * PI * 0.9), -0.6 + t * H, z + fz * Math.sin(t * PI * 0.8)));
  }
  return pts;
}

function costruisciForesta(R) {
  const rnd = casuale(4409);
  const rumore = rumore2(41);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-foresta';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });

  // Luci: il sole caldo entra da davanti a destra nella radura; cielo grigio-azzurro; rimbalzo scuro del muschio.
  const sole = new THREE.DirectionalLight('#ffe1c0', 2.35);
  sole.position.set(9, 14, 12);
  sole.target.position.set(0, 0, -4);
  const emisfero = new THREE.HemisphereLight('#a9b5bf', '#363d3c', 1.15);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo (si vede tra le chiome): grigio in alto, bagliore caldo dietro gli alberi al centro.
  const NEBBIA = '#6f7782';
  gruppo.add(creaCielo(R, {
    zenit: '#262b31', alto: '#434b53', medio: '#77808a', orizzonte: NEBBIA, sole: '#ffe3ba', alone: '#ffb978',
    dirSole: new THREE.Vector3(0.05, 0.13, -1).normalize(), raggioSole: 0, forzaAlone: 1.15, fasce: [0.1, 0.08, 0.32, 0.26],
  }));
  const nebbia = new THREE.FogExp2(NEBBIA, 0.0145);

  // ---- Suolo: radura di muschio piatta, gobbe e radici fuori dalla zona di lotta ----
  const altezza = (x, z) => {
    const fuori = Math.max(liscio(-9, -26, z), liscio(20, 34, Math.abs(x)));
    return fuori * (fbm(rumore, x * 0.045, z * 0.045, 3) - 0.38) * 3.2;
  };
  {
    const g = griglia({ nx: 60, nz: 46, zA: 32, zB: -330, potenza: 2.0, larghezza: (z) => 44 + 1.35 * (32 - z), altezza, scalaUv: 1 / 11 });
    coloraVertici(g, (c, x, y, z) => {
      // al centro della radura la pozza di luce del sole, verso i bordi e lontano più scuro e più grigio
      const pozza = Math.exp(-(((x - 1) / 16) ** 2) - (((z + 4) / 12) ** 2));
      // (il colore lo dà la texture: qui solo quanta luce arriva, calda nella pozza e grigio-blu nell'ombra del bosco)
      c.set('#97a1af').lerp(_c2.set('#f4e8d4'), pozza * 0.7);
      c.lerp(_c2.set('#454c57'), liscio(16, 38, Math.abs(x)) * 0.7 + liscio(-12, -40, z) * 0.25);
      c.multiplyScalar(0.92 + 0.16 * fbm(rumore, x * 0.08 + 5, z * 0.08, 2));
    });
    const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
    mat.map = texturaMuschio(R);
    const suolo = new THREE.Mesh(R(g), mat);
    suolo.name = 'radura';
    gruppo.add(suolo);
  }

  // ---- Alberi giganti vicini (con contorno): tronco svasato, radici sul muschio, rami che si allungano sopra ----
  const giganti = [
    // x, z, raggio, rami verso il centro, contorno
    [-13.5, -10, 2.6, 1, true], [-24, -19, 3.3, 1, true], [-34.5, -8, 2.3, 0, false], [-21, -34, 2.6, 0, false],
    [14.5, -11, 2.8, -1, true], [26, -21, 3.4, -1, true], [36, -9, 2.4, 0, false], [19, -36, 2.5, 0, false],
  ];
  const corteccia = ['#2a2d33', '#30333a', '#26292f'];
  const pezziVicini = [], pezziContorno = [], pezziRami = [], liane = [];
  for (const [x, z, R0, verso, conContorno] of giganti) {
    const H = 70;
    const percorso = percorsoTronco(x, z, H, 3, rnd);
    const tronco = tubo(percorso, raggioTronco(R0, 5, rnd() * 6), 12);
    coloraVertici(tronco, (c, px, py, pz, nx, ny, nz) => {
      c.set(corteccia[Math.floor(rumore(px * 0.7 + pz * 0.3, py * 0.25) * 2.99)]);
      if (nz < -0.2 && py < 14) c.lerp(_c2.set('#3e4a42'), 0.6);                // muschio sul lato in ombra
      if (py < 1.2) c.lerp(_c2.set('#384039'), 0.5);
      c.lerp(_c2.set('#5a636c'), liscio(10, 40, py) * 0.25);                   // più su sbiadisce nella nebbia
    });
    const parti = [tronco.toNonIndexed()];
    tronco.dispose();
    // radici che corrono sul muschio
    const nRad = 4 + Math.floor(rnd() * 2);
    for (let k = 0; k < nRad; k++) {
      const a = (k / nRad) * PI * 2 + rnd() * 0.6;
      const L = R0 * (1.5 + rnd() * 1.2);
      const via = curva([[x + Math.cos(a) * R0 * 0.6, 1.4, z + Math.sin(a) * R0 * 0.6], [x + Math.cos(a) * (R0 + L * 0.35), 0.5, z + Math.sin(a) * (R0 + L * 0.35)],
        [x + Math.cos(a + 0.2) * (R0 + L), -0.25, z + Math.sin(a + 0.2) * (R0 + L)]], 6);
      const rad = tubo(via, (t) => R0 * 0.32 * (1 - t * 0.85) + 0.05, 6);
      coloraVertici(rad, (c, px, py) => c.set(py > 0.35 ? '#363a3f' : '#30363a'));
      parti.push(rad.toNonIndexed());
      rad.dispose();
    }
    // grandi rami che si allungano verso la radura (fermi: sono grossi); i due giganti più vicini ne hanno anche
    // uno basso che attraversa l'alto dell'inquadratura, come nel disegno
    if (verso) {
      const rami = Math.abs(x) < 16 ? [[5.2, 13.5, 5.5], [9 + rnd(), 10, 3], [12.5 + rnd() * 1.5, 8, 4]] : [[8.5 + rnd(), 10 + rnd() * 3, 2.5], [12.5 + rnd() * 1.5, 8 + rnd() * 3, 4]];
      for (const [y0, lung, sale] of rami) {
        const via = curva([[x, y0, z], [x + verso * lung * 0.35, y0 + sale * 0.6, z + 0.6], [x + verso * lung * 0.7, y0 + sale, z + 1.4], [x + verso * lung, y0 + sale * 0.8, z + 2.2]], 9);
        const ramo = tubo(via, (t) => R0 * 0.3 * (1 - t * 0.8) + 0.05, 7);
        coloraVertici(ramo, (c, px, py, pz, nx, ny) => c.set(ny > 0.5 ? '#414b45' : '#2a2d33'));
        parti.push(ramo.toNonIndexed());
        ramo.dispose();
        const fine = via[via.length - 1];
        // rametti con ciuffi di foglie in punta: ondeggiano (vedi sotto); non sul ramo basso, che resta una sagoma
        for (let k = 0; k < 3 && y0 > 6; k++) {
          const p0 = via[4 + k * 2] ?? fine;
          pezziRami.push({ x: p0.x, y: p0.y, z: p0.z, verso });
        }
        // liane e barbe di muschio che pendono dal ramo
        for (let k = 0; k < 4; k++) {
          const p0 = via[2 + Math.floor(rnd() * (via.length - 3))];
          liane.push({ x: p0.x + (rnd() - 0.5) * 0.6, y: p0.y - 0.2, z: p0.z + (rnd() - 0.5) * 0.6, l: 1.6 + rnd() * 3.2 });
        }
      }
    }
    const albero = unisci(parti);
    (conContorno ? pezziContorno : pezziVicini).push(albero);
  }
  {
    const geoC = unisci(pezziContorno);
    const conC = new THREE.Mesh(R(geoC), toon(0xffffff, { vertexColors: true }));
    conC.name = 'giganti-vicini';
    aggiungiContorno(conC, 0.07);
    const altri = new THREE.Mesh(R(unisci(pezziVicini)), toon(0xffffff, { vertexColors: true }));
    altri.name = 'giganti';
    gruppo.add(conC, altri);
  }

  // ---- Tronchi in mezzo e lontani (istanze): grigi nella nebbia, alti fin sopra l'inquadratura ----
  {
    const percorso = percorsoTronco(0, 0, 80, 0, () => 0.5, 10);
    const geo = tubo(percorso, raggioTronco(1, 5, 0.7, 0.8), 8);
    const lista = [];
    const occupato = (x, z) => giganti.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r * 3 + 2) || lista.some((o) => Math.hypot(o.x - x, o.z - z) < 7);
    for (let n = 0; n < 900 && lista.length < 54; n++) {
      const z = -26 - Math.pow(rnd(), 0.9) * 200;
      const x = (rnd() - 0.5) * (70 + (-z) * 1.5);
      if (occupato(x, z)) continue;
      const s = (1.1 + rnd() * 1.1) * (1 + (-z - 26) * 0.006);
      lista.push({ x, z, m: _m.compose(_p.set(x, altezza(x, z), z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s, 0.8 + rnd() * 0.5, s)).clone(), colore: scegli(rnd, ['#2c3036', '#32363c', '#292d32', '#363a40']) });
    }
    gruppo.add(istanze(R, R(geo), toon(0xffffff, { istanze: 'foresta-tronchi' }), lista, 'tronchi'));
  }

  // ---- Chiome: ciuffi di foglie scuri in alto, che ondeggiano piano; tra un ciuffo e l'altro passa la luce ----
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      _p.fromBufferAttribute(p, i);
      const k = 0.8 + 0.36 * rumore(_p.x * 2.1 + 7, _p.y * 2.1 + _p.z * 1.3);
      p.setXYZ(i, _p.x * k, _p.y * k * 0.55, _p.z * k);
      _s.set(_p.x, _p.y / 0.55, _p.z).normalize();                    // normali morbide da ellissoide: ombre a fasce larghe
      nor.setXYZ(i, _s.x, _s.y, _s.z);
    }
    const lista = [];
    for (let n = 0; n < 400 && lista.length < 72; n++) {
      const z = -8 - Math.pow(rnd(), 0.8) * 190;
      const x = (rnd() - 0.5) * (80 + (-z) * 1.6);
      // al centro, in fondo, si lascia un varco: lì dietro c'è il sole
      if (Math.abs(x - 2) < 10 + (-z) * 0.12 && z < -40 && rnd() < 0.75) continue;
      const y = 19 + rnd() * 16 + (-z) * 0.04;
      const s = 7 + rnd() * 8 + (-z) * 0.03;
      lista.push({ m: _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI), _s.set(s * (1.2 + rnd() * 0.5), s, s)).clone(), colore: scegli(rnd, ['#222a2b', '#283031', '#1e2526', '#2c3434']) });
    }
    const mat = toonMosso(R, tempo, 'foresta-chiome', /* glsl */`
      #ifdef USE_INSTANCING
        float fase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.07;
      #else
        float fase = 0.0;
      #endif
      transformed.x += sin(uTempo * 0.7 + fase) * 0.06 * (position.y + 0.6);
      transformed.z += cos(uTempo * 0.55 + fase * 1.3) * 0.04 * (position.y + 0.6);`);
    gruppo.add(istanze(R, R(geo), mat, lista, 'chiome'));
  }

  // ---- Rametti con le foglie in cima all'inquadratura e liane: ondeggiano nel vento (spostamento nello shader) ----
  {
    const parti = [];
    const foglia = new THREE.IcosahedronGeometry(1, 0);
    {
      const p = foglia.attributes.position, nor = foglia.attributes.normal;
      for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); nor.setXYZ(i, _p.x, _p.y, _p.z); }
    }
    for (const r of pezziRami) {
      const n = 2;
      for (let k = 0; k < n; k++) {
        const ang = (rnd() - 0.5) * 1.6, L = 2.2 + rnd() * 2.4;
        const a = new THREE.Vector3(r.x, r.y, r.z);
        const b = new THREE.Vector3(r.x + r.verso * Math.cos(ang) * L * 0.8, r.y - 0.6 - rnd() * 1.4, r.z + Math.sin(ang) * L * 0.6 + 0.4);
        const via = [a, a.clone().lerp(b, 0.5).add(_p.set(0, 0.3, 0)), b];
        const ramo = tubo(curva(via.map((v) => [v.x, v.y, v.z]), 5), (t) => 0.16 * (1 - t * 0.7), 5);
        coloraVertici(ramo, (c) => c.set('#2a2d33'));
        parti.push(ramo.toNonIndexed());
        ramo.dispose();
        for (let j = 0; j < 2; j++) {
          parti.push(pezzo(foglia, scegli(rnd, ['#273030', '#2d3736', '#232b2b']), new THREE.Matrix4().compose(
            _p.set(b.x + (rnd() - 0.5) * 1.2, b.y + (rnd() - 0.5) * 0.6, b.z + (rnd() - 0.5) * 1.0), _q.setFromAxisAngle(_s.set(rnd(), rnd(), rnd()).normalize(), rnd() * 3),
            _s.set(0.7 + rnd() * 0.5, 0.4 + rnd() * 0.25, 0.7 + rnd() * 0.5))));
        }
      }
    }
    // liane: strisce sottili che pendono dai rami
    const strisce = [];
    for (const l of liane) {
      const segm = 6;
      for (let k = 0; k < segm; k++) {
        const y0 = l.y - (k / segm) * l.l, y1 = l.y - ((k + 1) / segm) * l.l;
        const w = 0.16 * (1 - (k / segm) * 0.6);
        const q = new THREE.PlaneGeometry(w, y0 - y1);
        q.translate(l.x, (y0 + y1) / 2, l.z);
        strisce.push(pezzo(q, k % 2 ? '#56625a' : '#5f6b60'));
        q.dispose();
      }
    }
    foglia.dispose();
    const geo = unisci([...parti, ...strisce]);
    // peso del vento: liane e rametti pendono dai rami alti, quindi più un vertice è in basso più si muove
    const mat = toonMosso(R, tempo, 'foresta-rametti', /* glsl */`
      {
        float fase = position.x * 0.31 + position.z * 0.17;
        float peso = clamp((14.0 - position.y) * 0.18, 0.0, 1.0) * 0.6 + 0.25;
        transformed.x += (sin(uTempo * 1.1 + fase) * 0.22 + sin(uTempo * 2.3 + fase * 1.7) * 0.07) * peso;
        transformed.z += cos(uTempo * 0.9 + fase * 1.3) * 0.16 * peso;
      }`, { vertexColors: true, lato: THREE.DoubleSide });
    const m = new THREE.Mesh(R(geo), mat);
    m.name = 'rametti-e-liane';
    gruppo.add(m);
  }

  // ---- Felci, funghi e sassi col muschio ai margini della radura ----
  {
    // felce: 7 fronde ad arco, ognuna una striscia di 4 tratti (si piega in fuori)
    const fronde = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2;
      for (let j = 0; j < 4; j++) {
        const t0 = j / 4, t1 = (j + 1) / 4;
        const pt = (t) => [Math.cos(a) * t * 1.1, Math.sin(t * PI * 0.75) * 0.7, Math.sin(a) * t * 1.1];
        const [ax, ay, az] = pt(t0), [bx, by, bz] = pt(t1);
        const w0 = 0.22 * Math.sin(t0 * PI * 0.9 + 0.15), w1 = 0.22 * Math.sin(t1 * PI * 0.9 + 0.15);
        const lx = -Math.sin(a), lz = Math.cos(a);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([
          ax - lx * w0, ay, az - lz * w0, bx - lx * w1, by, bz - lz * w1, bx + lx * w1, by, bz + lz * w1,
          ax - lx * w0, ay, az - lz * w0, bx + lx * w1, by, bz + lz * w1, ax + lx * w0, ay, az + lz * w0,
        ], 3));
        g.computeVertexNormals();
        fronde.push(pezzo(g, j % 2 ? '#46564a' : '#3e4d42'));
        g.dispose();
      }
    }
    const geoFelce = unisci(fronde);
    const felci = [];
    for (let n = 0; n < 300 && felci.length < 46; n++) {
      const z = 8 - rnd() * 40, x = (rnd() < 0.5 ? -1 : 1) * (13 + rnd() * 26);
      if (z > 3 && Math.abs(x) < 24) continue;
      const s = 0.9 + rnd() * 1.1;
      felci.push({ m: _m.compose(_p.set(x, altezza(x, z), z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI), _s.set(s, s * (0.8 + rnd() * 0.5), s)).clone() });
    }
    // anche dietro la radura, tra i tronchi
    for (let n = 0; n < 300 && felci.length < 60; n++) {
      const z = -12 - rnd() * 30, x = (rnd() - 0.5) * 70;
      if (Math.abs(x) < 8 && z > -18) continue;
      const s = 1 + rnd() * 1.2;
      felci.push({ m: _m.compose(_p.set(x, altezza(x, z), z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI), _s.set(s, s, s)).clone() });
    }
    const matFelci = toonMosso(R, tempo, 'foresta-felci', /* glsl */`
      #ifdef USE_INSTANCING
        float fase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.5;
      #else
        float fase = 0.0;
      #endif
      transformed.x += sin(uTempo * 1.6 + fase) * 0.06 * position.y;
      transformed.z += cos(uTempo * 1.3 + fase) * 0.05 * position.y;`, { vertexColors: true, lato: THREE.DoubleSide });
    gruppo.add(istanze(R, R(geoFelce), matFelci, felci, 'felci'));

    // funghi a grappoli tra le radici dei giganti vicini
    const gambo = new THREE.CylinderGeometry(0.07, 0.09, 0.4, 6);
    gambo.translate(0, 0.2, 0);
    const cappello = new THREE.SphereGeometry(0.22, 8, 4, 0, PI * 2, 0, PI / 2);
    cappello.scale(1, 0.6, 1);
    cappello.translate(0, 0.38, 0);
    const geoFungo = unisci([pezzo(gambo, '#e9e0c8'), pezzo(cappello, '#ffffff')]);
    gambo.dispose(); cappello.dispose();
    const funghi = [];
    for (const [x, z, R0] of giganti.slice(0, 2).concat(giganti.slice(4, 6))) {
      for (let k = 0; k < 6; k++) {
        const a = rnd() * PI * 2, d = R0 * (1.3 + rnd() * 0.8), s = 0.6 + rnd() * 0.9;
        funghi.push({ m: _m.compose(_p.set(x + Math.cos(a) * d, 0, z + Math.abs(Math.sin(a)) * d * 0.8 + 0.5), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI), _s.set(s, s, s)).clone(), colore: scegli(rnd, ['#cfc6b2', '#bdb39f', '#ddd5c2']) });
      }
    }
    gruppo.add(istanze(R, R(geoFungo), toon(0xffffff, { vertexColors: true, istanze: 'foresta-funghi' }), funghi, 'funghi'));

    const sasso = geometrieSasso(9, 0, 0.7);
    const sassi = [];
    for (let n = 0; n < 300 && sassi.length < 26; n++) {
      const z = 6 - rnd() * 60, x = (rnd() - 0.5) * 90;
      if (Math.abs(x) < 13 && z > -10) continue;
      if (z > 3 && Math.abs(x) < 24) continue;
      const s = 0.4 + rnd() * 1.3;
      sassi.push({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.15, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s * 1.3, s, s)).clone(), colore: scegli(rnd, ['#5f665f', '#565e58', '#6a716a']) });
    }
    const matSassi = R(toon(0xffffff, { nuovo: true }));
    // muschio sopra i sassi: verde dove la normale guarda in su
    matSassi.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.26, 0.11), smoothstep(0.35, 0.6, (vec4(normalize(vNormal), 0.0) * viewMatrix).y));`);
    };
    matSassi.customProgramCacheKey = () => 'foresta-sassi-muschio';
    gruppo.add(istanze(R, R(sasso.base), matSassi, sassi, 'sassi'));
    sasso.guscio.dispose();
  }

  // ---- Raggi di luce tra i tronchi: lame additive calde che respirano piano ----
  {
    const geo = R(new THREE.PlaneGeometry(1, 1));
    geo.translate(0, -0.5, 0);                                      // l'origine in alto: il raggio scende dalla chioma
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColore: { value: new THREE.Color('#ffcf94') }, uForza: { value: 0.55 } }]);
    uni.uTempo = tempo;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        varying vec2 vUv; varying float vFase;
        void main() {
          vUv = uv;
          vFase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <fog_pars_fragment>
        uniform float uTempo, uForza; uniform vec3 uColore;
        varying vec2 vUv; varying float vFase;
        ${GLSL_FATTORE_NEBBIA}
        void main() {
          float x = abs(vUv.x * 2.0 - 1.0);
          float traverso = pow(1.0 - x, 1.7);
          float lungo = smoothstep(0.0, 0.6, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
          float fili = 0.68 + 0.32 * sin(vUv.x * 17.0 + vFase * 5.0 + uTempo * 0.3);
          float respiro = 0.5 + 0.5 * sin(uTempo * 0.6 + vFase * 6.3);
          respiro = 0.3 + 0.7 * respiro * respiro;
          float a = traverso * lungo * fili * respiro * uForza * (1.0 - 0.85 * fattoreNebbia());
          if (a < 0.003) discard;
          gl_FragColor = vec4(uColore, a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const raggi = [
      // x in alto, y in alto, z, larghezza, lunghezza, inclinazione
      [-6, 30, -34, 6, 40, 0.42], [3, 32, -46, 8, 44, 0.38], [11, 30, -30, 5, 38, 0.45], [-15, 28, -52, 7, 40, 0.36],
      [20, 31, -58, 9, 44, 0.34], [-2, 26, -22, 4, 32, 0.5], [-24, 30, -40, 6, 40, 0.4], [8, 29, -70, 10, 46, 0.3],
      [28, 28, -36, 5, 36, 0.44], [-10, 31, -80, 11, 48, 0.28],
    ];
    const im = R(new THREE.InstancedMesh(geo, mat, raggi.length));
    raggi.forEach(([x, y, z, w, l, inc], i) => {
      im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(0.18, 0, inc)), _s.set(w, l, 1)));
    });
    im.name = 'raggi-di-luce'; im.frustumCulled = false; im.renderOrder = 3;
    gruppo.add(im);
  }

  // ---- Nebbia che scorre: banchi a strati tra i tronchi, più chiari e caldi al centro, dove c'è il sole ----
  {
    const strati = [];
    const caldo = (x) => _c2.set('#8b929c').lerp(_c.set('#c8b5a2'), Math.exp(-(((x - 2) / 40) ** 2))).getHexString();
    // un velo per profondità, largo quanto la vista (pochi strati sovrapposti: costa poco anche sul telefono)
    for (const [z, h, alfa, vel] of [[-14, 3.2, 0.5, 0.35], [-24, 5.5, 0.58, -0.25], [-38, 8, 0.64, 0.25], [-58, 11, 0.68, -0.18], [-86, 16, 0.74, 0.12], [-130, 26, 0.8, -0.08]]) {
      const x = (rnd() - 0.5) * 10;
      // la base sfuma sotto terra: dove il velo entra nel suolo non resta una riga netta
      strati.push({ x, y: -h * 0.3, z, w: 80 + (-z) * 2.2, h: h * 1.3, colore: '#' + caldo(x * 0.3), alfa, vel, scala: 0.05, seme: rnd() * 9, cima: 0.58, basso: 0.3 });
    }
    // veli bassi davanti, ai lati della radura (sottili: non coprono i piedi dei lottatori)
    strati.push({ x: -24, y: -0.8, z: 2, w: 26, h: 2.4, colore: '#9aa2aa', alfa: 0.35, vel: 0.3, scala: 0.09, seme: 3.3, cima: 0.6, basso: 0.33 });
    strati.push({ x: 25, y: -0.8, z: 1, w: 26, h: 2.4, colore: '#9aa2aa', alfa: 0.35, vel: -0.25, scala: 0.09, seme: 5.1, cima: 0.6, basso: 0.33 });
    gruppo.add(creaVeli(R, strati, tempo, 'nebbia-che-scorre'));
  }

  // ---- Lucciole, pulviscolo nella luce e foglie che cadono ----
  gruppo.add(creaParticelle(R, {
    n: 46, seme: 501, tempo, nome: 'lucciole', min: [-26, 0.3, -24], taglia: [52, 5.5, 32], dim: [0.22, 0.42],
    colore: '#eaff9c', colore2: '#ffd27a', opacita: 1, oscilla: [1.4, 0.7, 1.2], lampeggio: 1.3, forma: 1, additivo: true, ordine: 4,
  }));
  const pulviscolo = creaParticelle(R, {
    n: 150, seme: 502, tempo, nome: 'pulviscolo', min: [-40, 0.5, -60], taglia: [80, 22, 58], dim: [0.06, 0.12],
    colore: '#fff1d2', colore2: '#ffd9a0', opacita: 0.55, oscilla: [0.9, 1.1, 0.8], additivo: true, ordine: 4,
  });
  gruppo.add(pulviscolo);
  {
    // foglie: rombi un po' piegati, che cadono girando su se stesse e dondolando
    const foglia = new THREE.BufferGeometry();
    const P = [[0, 0.5, 0], [-0.22, 0.02, 0.05], [0, -0.5, 0], [0.22, 0.02, 0.05], [0, 0, -0.04]];
    const tri = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
    foglia.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => t.flatMap((k) => P[k])), 3));
    const n = 40;
    const geo = R(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', foglia.attributes.position);
    const r2 = casuale(503);
    const semi = new Float32Array(n * 4);
    for (let i = 0; i < semi.length; i++) semi[i] = r2();
    geo.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
    geo.instanceCount = n;
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uMin: { value: new THREE.Vector3(-30, 0, -34) }, uTaglia: { value: new THREE.Vector3(60, 17, 40) }, uCaduta: { value: 0.75 }, uDim: { value: 0.42 },
      uColA: { value: new THREE.Color('#c98a4b') }, uColB: { value: new THREE.Color('#8fa05a') },
    }]);
    uni.uTempo = tempo;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        attribute vec4 aSeme;
        uniform float uTempo, uCaduta, uDim; uniform vec3 uMin, uTaglia;
        varying float vLuce, vMisto;
        mat3 ruota(vec3 a, float ang) {
          a = normalize(a); float s = sin(ang), c = cos(ang), k = 1.0 - c;
          return mat3(k * a.x * a.x + c, k * a.x * a.y + a.z * s, k * a.x * a.z - a.y * s,
                      k * a.x * a.y - a.z * s, k * a.y * a.y + c, k * a.y * a.z + a.x * s,
                      k * a.x * a.z + a.y * s, k * a.y * a.z - a.x * s, k * a.z * a.z + c);
        }
        void main() {
          float f = aSeme.w * 40.0 + aSeme.y * 7.0;
          vec3 p = uMin + aSeme.xyz * uTaglia;
          p.y -= uTempo * uCaduta * (0.7 + 0.6 * aSeme.w);
          p.x += sin(uTempo * 0.7 + f) * 1.1 + uTempo * 0.3;
          p.z += cos(uTempo * 0.5 + f * 1.3) * 0.7;
          vec3 q = mod(p - uMin, uTaglia) / uTaglia;
          p = uMin + q * uTaglia;
          float bordo = smoothstep(0.0, 0.05, q.y) * (1.0 - smoothstep(0.93, 1.0, q.y)) * smoothstep(0.0, 0.05, q.x) * (1.0 - smoothstep(0.95, 1.0, q.x));
          mat3 Rm = ruota(vec3(sin(f), 0.6 + cos(f * 1.7), sin(f * 2.3)), uTempo * (1.2 + aSeme.x * 2.0) + f);
          vec3 v = Rm * (position * uDim * (0.7 + 0.6 * aSeme.z) * bordo);
          vec3 nv = normalize(normalMatrix * (Rm * vec3(0.0, 0.0, 1.0)));
          vLuce = abs(nv.z) * 0.7 + max(0.0, nv.y) * 0.3;
          vMisto = fract(aSeme.y * 9.1);
          vec4 mvPosition = modelViewMatrix * vec4(p + v, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <fog_pars_fragment>
        uniform vec3 uColA, uColB;
        varying float vLuce, vMisto;
        void main() {
          vec3 c = mix(uColA, uColB, step(0.6, vMisto)) * (vLuce > 0.42 ? 1.0 : 0.68);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      side: THREE.DoubleSide, fog: true,
    }));
    const foglie = new THREE.Mesh(geo, mat);
    foglie.name = 'foglie-che-cadono'; foglie.frustumCulled = false;
    gruppo.add(foglie);
  }

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 7723, detriti: ['#5b6b4c', '#3d4a38', '#7d6a52', '#a8b48a', '#2f3330', '#c9a36b'], polvere: ['#c4ccb8', '#7d8a7a'] },
  };
}

// =============================================================================================
// Arena — Montagne: «Cengia delle Nebbie»
// Cime innevate nella nebbia al crepuscolo, nuvole tra le valli, roccia scura in primo piano. Si combatte su una
// cengia di roccia sopra un mare di nuvole. Animazioni: nuvole e nebbia che scorrono, neve portata dal vento
// (anche i pennacchi sulle cime), uccelli lontani, bandierine al vento.
// =============================================================================================

// Ardesia della cengia: lastre spigolose un po' più chiare o scure, crepe scure col bordo chiaro, briciole di neve.
function texturaArdesia(R) {
  return R(texturaCanvas(512, 512, (g, W) => {
    const rnd = casuale(919);
    g.fillStyle = '#dcdbe6'; g.fillRect(0, 0, W, W);
    const poligono = (x, y, r, colore) => {
      const pts = [];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + rnd() * 0.6; const k = 0.6 + rnd() * 0.5; pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k]); }
      g.fillStyle = colore;
      for (const dx of [-W, 0, W]) {
        for (const dy of [-W, 0, W]) {
          g.beginPath();
          pts.forEach(([px, py], i) => (i ? g.lineTo(x + dx + px, y + dy + py) : g.moveTo(x + dx + px, y + dy + py)));
          g.closePath(); g.fill();
        }
      }
    };
    for (let i = 0; i < 36; i++) poligono(rnd() * W, rnd() * W, 30 + rnd() * 50, scegli(rnd, ['#cfcfdc', '#e6e5ee', '#c4c4d3', '#d6d4e2']));
    // crepe: spezzate scure con il bordo chiaro, che si ripetono sulla tessera
    for (let i = 0; i < 14; i++) {
      let x = rnd() * W, y = rnd() * W, a = rnd() * PI * 2;
      const pts = [[x, y]];
      for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * (14 + rnd() * 22); y += Math.sin(a) * (14 + rnd() * 22); pts.push([x, y]); }
      for (const [col, sp, oy] of [['rgba(255,255,255,0.55)', 4, -1.5], ['#7c7b92', 2.2, 0]]) {
        g.strokeStyle = col; g.lineWidth = sp; g.lineJoin = 'round';
        for (const dx of [-W, 0, W]) {
          for (const dy of [-W, 0, W]) {
            g.beginPath();
            pts.forEach(([px, py], k) => (k ? g.lineTo(px + dx, py + dy + oy) : g.moveTo(px + dx, py + dy + oy)));
            g.stroke();
          }
        }
      }
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(90,88,110,0.25)' : 'rgba(255,255,255,0.6)'; g.fillRect(rnd() * W, rnd() * W, 2, 2); }
  }, { ripeti: true }));
}

// Uccelli lontani: sagome ad ali lunghe che girano larghe sulla valle, planano e ogni tanto battono le ali.
function creaUccelli(R, rnd, n) {
  const ala = [0, 0.05, 0, -0.55, 0.22, 0, -0.55, 0.1, 0, 0, 0.05, 0, -0.55, 0.1, 0, 0, -0.07, 0, -0.55, 0.22, 0, -1.25, -0.02, 0, -0.55, 0.1, 0];
  const v = [...ala];
  for (let i = 0; i < ala.length; i += 3) v.push(-ala[i], ala[i + 1], ala[i + 2]);
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const mesh = R(new THREE.InstancedMesh(geo, R(new THREE.MeshBasicMaterial({ color: '#2b2838', side: THREE.DoubleSide })), n));
  mesh.name = 'uccelli'; mesh.frustumCulled = false;
  const dati = [];
  for (let i = 0; i < n; i++) {
    dati.push({
      cx: (rnd() - 0.5) * 90, cy: 9 + rnd() * 14, cz: -45 - rnd() * 70, r: 10 + rnd() * 16,
      w: (0.08 + rnd() * 0.08) * (rnd() < 0.5 ? -1 : 1), fase: rnd() * PI * 2, battito: 6 + rnd() * 2, dim: 0.9 + rnd() * 0.5,
    });
  }
  mesh.userData.aggiorna = (t) => {
    for (let i = 0; i < n; i++) {
      const d = dati[i];
      const a = d.fase + d.w * t;
      const plana = Math.sin(t * 0.37 + d.fase * 3) > -0.35;
      const ali = plana ? 0.55 + 0.1 * Math.sin(t * 1.3 + d.fase) : Math.sin(t * d.battito + d.fase);
      _p.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(t * 0.5 + d.fase) * 1.2, d.cz + Math.sin(a) * d.r * 0.5);
      _q.setFromAxisAngle(_s.set(0, 0, 1), Math.sin(a) * 0.3 * Math.sign(d.w));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.dim, d.dim * ali, d.dim)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// Picchi: quota di un massiccio (massimo tra i picchi, ognuno con le sue creste) + rugosità e crinali secondari.
// picchi: [[x, z, altezza, raggio, fase delle creste, numero di creste]].
function quotaPicchi(r, picchi, ruvido = 9, crinali = 0) {
  return (x, z) => {
    let h = -30;
    for (const [px, pz, H, Rg, fase, nCreste] of picchi) {
      const dx = x - px, dz = (z - pz) * 1.15;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      const cresta = Math.pow(Math.abs(Math.cos(a * nCreste * 0.5 + fase)), 2.5);   // 0…1: lungo le creste il monte è più largo
      const raggio = Rg * (0.62 + 0.5 * cresta);
      const t = d / raggio;
      if (t < 1.25) h = Math.max(h, H * Math.pow(Math.max(0, 1 - t), 1.35) - 24 * Math.max(0, t - 0.9));
    }
    const k = clamp((h + 10) / 30, 0, 1);
    let y = h + (fbm(r, x * 0.05, z * 0.05, 4) - 0.5) * ruvido * k;
    if (crinali) y += (0.5 - Math.abs(fbm(r, x * 0.035 + 9, z * 0.05 - 4, 3) - 0.5) * 2) * crinali * k;   // creste aguzze
    return y;
  };
}

// Massiccio: griglia (simmetrica in x) con la quota dei picchi, normali lisce (le fasce di luce seguono i versanti),
// senza i triangoli tutti sotto 'taglio' (sabbia o nuvole li coprono: non si vedono mai).
function massiccio(r, picchi, { W, zA, zB, nx, nz, taglio = -6, ruvido = 9, crinali = 0, potenza = 1.1, allarga = 0 }) {
  const quota = quotaPicchi(r, picchi, ruvido, crinali);
  const g = griglia({ nx, nz, zA, zB, potenza, larghezza: (z) => W + (zA - z) * allarga, altezza: quota });
  const f = g.toNonIndexed();
  g.dispose();
  const p = f.attributes.position, nor = f.attributes.normal;
  const pos = [], nr = [];
  for (let i = 0; i < p.count; i += 3) {
    if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < taglio) continue;
    for (let k = 0; k < 3; k++) { pos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); nr.push(nor.getX(i + k), nor.getY(i + k), nor.getZ(i + k)); }
  }
  f.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return { geo: out, quota };
}

function costruisciMontagne(R) {
  const rnd = casuale(5519);
  const rumore = rumore2(77);
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-montagne';
  const aggiornamenti = [];
  const tempo = { value: 0 };
  aggiornamenti.push((dt, t) => { tempo.value = t; });

  // Luci: crepuscolo rosa da davanti a sinistra (i lottatori restano leggibili), cielo lilla, rimbalzo freddo.
  const sole = new THREE.DirectionalLight('#ffd3c2', 2.55);
  sole.position.set(-10, 11, 12);
  sole.target.position.set(0, 0, -6);
  const emisfero = new THREE.HemisphereLight('#aeaad6', '#4d4862', 1.25);
  gruppo.add(sole, sole.target, emisfero);

  // Cielo: grigio-viola in alto, rosa e arancio dietro le cime a sinistra del centro.
  const NEBBIA = '#8f8ba6';
  gruppo.add(creaCielo(R, {
    zenit: '#3b3a57', alto: '#625c7c', medio: '#b98e9e', orizzonte: '#f0b99c', sole: '#fff0dc', alone: '#ffb38a',
    dirSole: new THREE.Vector3(-0.3, 0.05, -1).normalize(), raggioSole: 0, forzaAlone: 0.7, fasce: [0.07, 0.05, 0.28, 0.24],
  }));
  const nebbia = new THREE.FogExp2(NEBBIA, 0.0034);

  // Nuvole del cielo: grandi masse grigio-viola accese di rosa da sotto, e qualche striscia.
  {
    const tex = atlanteNuvole(R, [bolleCumulo(rnd, 10, 0.9), bolleCumulo(rnd, 8, 0.7), bolleStriscia(rnd, 12, 20, 1.6), bolleStriscia(rnd, 10, -10, 1.2)],
      { luce: '#f2b4b0', mezzo: '#b48ea6', corpo: '#686180', bordo: 7 });
    gruppo.add(creaNuvoleDipinte(R, tex, [
      { x: -210, y: 110, z: -340, w: 230, h: 90, k: 0 }, { x: 10, y: 150, z: -345, w: 280, h: 100, k: 1, specchio: true },
      { x: 230, y: 120, z: -340, w: 240, h: 90, k: 0, specchio: true }, { x: -380, y: 140, z: -345, w: 220, h: 80, k: 1 },
      { x: -90, y: 74, z: -335, w: 220, h: 34, k: 2 }, { x: 150, y: 70, z: -335, w: 200, h: 30, k: 3 },
      { x: 360, y: 84, z: -340, w: 210, h: 34, k: 2, specchio: true }, { x: -300, y: 60, z: -335, w: 180, h: 28, k: 3, specchio: true },
    ], tempo, { velocita: 1.1, largo: 980 }));
  }

  // ---- La cengia: roccia piatta dove si combatte, bordo frastagliato e strapiombo sul mare di nuvole ----
  const bordo = (x) => -15 + 2.4 * Math.sin(x * 0.13 + 0.5) + 1.4 * Math.sin(x * 0.41 + 2.0);
  const altezza = (x, z) => {
    const b = bordo(x);
    let y = 0;
    // ai lati la roccia sale (a sinistra la parete è più alta)
    const ax = Math.abs(x);
    const lato = x < 0 ? liscio(17, 40, ax) * (9 + 9 * fbm(rumore, x * 0.07, z * 0.07, 3)) : liscio(19, 42, ax) * (5 + 6 * fbm(rumore, x * 0.07 + 3, z * 0.07, 3));
    y += lato * liscio(4, -8, z);                                  // solo dietro: davanti (z > 3) resta bassa
    if (z < b) y -= Math.pow((b - z) * 1.4, 1.3) * (1 - 0.6 * liscio(18, 40, ax));
    y += (fbm(rumore, x * 0.3, z * 0.3, 2) - 0.5) * 0.25 * liscio(12, 22, ax);
    return y;
  };
  {
    const g = griglia({ nx: 96, nz: 46, zA: 32, zB: -70, potenza: 1.4, larghezza: (z) => 46 + 1.2 * (32 - z), altezza, scalaUv: 1 / 7 });
    coloraVertici(g, (c, x, y, z, nx, ny) => {
      c.set('#8e8ea6');
      // neve: ai lati, sui ripiani più alti e lungo il bordo; la piana di lotta resta roccia
      const n = fbm(rumore, x * 0.11, z * 0.11, 3);
      const neve = Math.max(liscio(14, 22, Math.abs(x)) * liscio(0.5, 0.8, ny), liscio(0.62, 0.7, n) * liscio(9, 15, Math.abs(x)), liscio(-10, -13.5, z) * liscio(0.55, 0.62, n));
      c.lerp(_c2.set('#f4f3fb'), neve);
      if (ny < 0.6) c.lerp(_c2.set('#4b4b62'), liscio(0.6, 0.3, ny));             // pareti ripide: roccia scura
    });
    const mat = R(toon(0xffffff, { nuovo: true, vertexColors: true }));
    mat.map = texturaArdesia(R);
    const cengia = new THREE.Mesh(R(g), mat);
    cengia.name = 'cengia';
    gruppo.add(cengia);
  }

  // ---- Rocce scure ai lati (con contorno quelle vicine), palo con le bandierine, ometto di pietre ----
  {
    const sasso = geometrieSasso(13, 1);
    const vicine = [], lontane = [];
    // massi e speroni vicini: a sinistra più grandi (la parete), a destra più bassi
    for (const [x, z, s, sy] of [[-16, -7, 2.2, 1.6], [-19.5, -12, 3.2, 2.4], [-14.2, -13, 2.3, 4.6], [-23, -5, 2.6, 2.2], [-17, 3, 1.3, 0.9], [-27, -16, 4.2, 3.4], [-18.5, -17.5, 3.0, 6.2],
      [17, -9, 1.9, 1.2], [21, -14, 2.8, 1.6], [15.5, 2.5, 1.0, 0.7], [24, -6, 2.4, 1.4], [15.2, -14, 2.0, 3.0]]) {
      vicine.push({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.15, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s * 1.25, sy * 1.6, s)).clone(), colore: scegli(rnd, ['#46475b', '#3e3f52', '#4f5065']) });
    }
    for (let n = 0; n < 400 && lontane.length < 40; n++) {
      const z = -10 - rnd() * 40, x = (rnd() < 0.5 ? -1 : 1) * (16 + rnd() * 40);
      const s = 1.5 + rnd() * 3.5;
      lontane.push({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.3, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s * 1.3, s * (1 + rnd()), s)).clone(), colore: scegli(rnd, ['#45465a', '#3c3d50', '#4f5066']) });
    }
    // sul bordo della cengia, prima dello strapiombo: sassi piccoli al centro e più grossi verso i lati
    for (let x = -58; x <= 58; x += 3 + rnd() * 4) {
      if (rnd() < 0.3) continue;
      const z = bordo(x) + 0.8 + rnd() * 1.2;
      const s = (0.4 + rnd() * 0.6) * (1 + Math.abs(x) * 0.035);
      lontane.push({ m: _m.compose(_p.set(x, altezza(x, z) - s * 0.25, z), _q.setFromAxisAngle(_s.set(0, 1, 0), rnd() * PI * 2), _s.set(s * 1.4, s * (0.8 + rnd() * 0.6), s)).clone(), colore: scegli(rnd, ['#4a4b60', '#424357', '#535469']) });
    }
    // neve sopra i sassi: bianco dove la normale guarda in su (nel mondo)
    const matSassi = R(toon(0xffffff, { nuovo: true }));
    matSassi.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.79, 0.9), 0.7 * smoothstep(0.8, 0.92, (vec4(normalize(vNormal), 0.0) * viewMatrix).y));`);
    };
    matSassi.customProgramCacheKey = () => 'montagne-sassi-neve';
    const imV = istanze(R, R(sasso.base), matSassi, vicine, 'rocce-vicine');
    const co = istanze(R, R(sasso.guscio), materialeContorno(0.05), vicine.map((o) => ({ m: o.m })), 'contorni-rocce');
    co.renderOrder = -1;
    const imL = istanze(R, sasso.base, matSassi, lontane, 'rocce');
    gruppo.add(imV, co, imL);

    // palo di legno, la corda con le bandierine e l'ometto di pietre (pezzi uniti, una draw call)
    const pezzi = [];
    const palo = [-13.2, 0, -9.2];
    const attacco = [-22.5, 6.6, -15.5];
    pezzi.push(pezzo(new THREE.CylinderGeometry(0.11, 0.15, 5.6, 7), '#5b4636', new THREE.Matrix4().makeTranslation(palo[0], 2.8, palo[2])));
    pezzi.push(pezzo(new THREE.BoxGeometry(0.9, 0.12, 0.12), '#5b4636', new THREE.Matrix4().makeTranslation(palo[0], 5.0, palo[2])));
    const ometto = [];
    let yy = 0;
    for (let k = 0; k < 6; k++) {
      const h = 0.32 + rnd() * 0.18;
      ometto.push(lastra(rnd, 15.5 + (rnd() - 0.5) * 0.15, yy, -5.5 + (rnd() - 0.5) * 0.15, 0.75 - k * 0.09, 0.6 - k * 0.07, h, 6, rnd()));
      yy += h * 0.92;
    }
    for (const g of ometto) pezzi.push(pezzo(g, scegli(rnd, ['#6c6d84', '#7c7d94', '#5f6078'])));
    ometto.forEach((g) => g.dispose());
    // corda (catenaria) e bandierine
    const A = new THREE.Vector3(palo[0], 5.4, palo[2]), B = new THREE.Vector3(...attacco);
    const punto = (t) => new THREE.Vector3().lerpVectors(A, B, t).add(_p.set(0, -1.1 * 4 * t * (1 - t), 0));
    for (let i = 0; i < 10; i++) {
      const p0 = punto(i / 10), p1 = punto((i + 1) / 10);
      const m = new THREE.Matrix4().lookAt(p0, p1, _s.set(0, 1, 0));
      m.setPosition(_p.addVectors(p0, p1).multiplyScalar(0.5));
      pezzi.push(pezzo(new THREE.BoxGeometry(0.035, 0.035, p0.distanceTo(p1)), '#4a4038', m));
    }
    const geo = unisci(pezzi);
    const m = new THREE.Mesh(R(geo), toon(0xffffff, { vertexColors: true }));
    m.name = 'palo-e-ometto';
    gruppo.add(m);
    // bandierine al vento (il vento le muove nello shader: più in fondo al telo, più si muove)
    const colori = ['#d4574f', '#e9c14f', '#4e8fd0', '#6db27a', '#f3f0e6'];
    const teli = [];
    const yaw = Math.atan2(-(B.z - A.z), B.x - A.x);
    for (let i = 0; i < 9; i++) {
      const t = 0.08 + (i / 8) * 0.84;
      const p = punto(t);
      teli.push({ m: new THREE.Matrix4().compose(p, _q.setFromAxisAngle(_s.set(0, 1, 0), yaw), _s.set(0.55, 0.72, 1)), colore: colori[i % colori.length] });
    }
    const geoT = R(new THREE.PlaneGeometry(1, 1, 3, 3));
    geoT.translate(0, -0.5, 0);
    const matT = toonMosso(R, tempo, 'montagne-bandierine', /* glsl */`
      {
        float giu = clamp(-position.y, 0.0, 1.0);
        float fase = 0.0;
        #ifdef USE_INSTANCING
          fase = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.7;
        #endif
        transformed.z += (sin(uTempo * 5.2 + fase + position.x * 3.0) * 0.28 + sin(uTempo * 8.3 + fase) * 0.08) * giu;
        transformed.x += sin(uTempo * 3.1 + fase * 1.3) * 0.08 * giu;
      }`, { lato: THREE.DoubleSide });
    gruppo.add(istanze(R, geoT, matT, teli, 'bandierine'));
  }

  // ---- Catena innevata oltre la valle: grandi picchi in controluce, neve sui ripiani e lungo le creste ----
  {
    const picchi = [
      // x, z, altezza, raggio, fase delle creste, n creste
      [62, -142, 54, 58, 0.4, 3], [22, -172, 38, 46, 1.2, 4], [112, -192, 46, 56, 2.0, 3], [-40, -150, 36, 44, 0.9, 3],
      [-96, -172, 44, 52, 2.6, 4], [-150, -222, 50, 62, 0.2, 3], [6, -112, 12, 20, 1.7, 3], [-16, -282, 60, 80, 1.1, 3],
      [182, -262, 56, 76, 2.3, 4], [-232, -262, 48, 76, 0.7, 3], [-200, -138, 26, 40, 1.5, 3], [172, -128, 28, 40, 0.3, 3],
    ];
    const { geo: monti, quota: q } = massiccio(rumore, picchi, { W: 330, zA: -52, zB: -360, nx: 150, nz: 60, taglio: -7, ruvido: 8, crinali: 7, potenza: 1.15, allarga: 0.5 });
    // neve: sui pendii non troppo ripidi sopra una quota che ondeggia, e più in alto anche sui più ripidi
    coloraFacce(monti, (c, cen, n) => {
      const quotaNeve = 10 + 14 * fbm(rumore, cen.x * 0.035, cen.z * 0.035, 2);
      const canalini = fbm(rumore, cen.x * 0.16, cen.y * 0.045, 2) > 0.56;         // strisce di neve nei canaloni
      const neve = cen.y > quotaNeve && (n.y > 0.82 - 0.14 * liscio(quotaNeve, quotaNeve + 34, cen.y) || (canalini && n.y > 0.5));
      c.set(neve ? '#e2e4ef' : (fbm(rumore, cen.x * 0.08, cen.y * 0.1, 2) > 0.55 ? '#4a4e66' : '#43475e'));
    }, true);
    const matMonti = materialeControluce(R, tempo, {
      luce: new THREE.Vector3(-0.5, 0.42, -0.76),                      // il sole del disegno: basso, dietro a sinistra
      ombra: '#1f2238', mezza: '#807e9c', acceso: '#efc9d0', cima: '#ffffff',
      forze: [0.5, 0.3, 0.32, 0], soglie: [0.05, 0.45, 2],
      foschia: '#948fac', foschiaDa: [90, 340, 0.45],
    });
    const m = new THREE.Mesh(R(monti), matMonti);
    m.name = 'catena-innevata';
    gruppo.add(m);

    // pennacchi di neve che il vento strappa dalle cime più alte
    const cime = picchi.filter((pk) => pk[2] > 38).map(([x, z, H]) => [x, q(x, z), z]);
    const geo = R(new THREE.PlaneGeometry(1, 1));
    geo.translate(0.5, 0, 0);                                     // l'origine a sinistra: il pennacchio parte dalla cima
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColore: { value: new THREE.Color('#f4eef8') } }]);
    uni.uTempo = tempo;
    const mat = R(new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        varying vec2 vUv; varying float vFase;
        void main() {
          vUv = uv;
          vFase = instanceMatrix[3].x * 0.1;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <fog_pars_fragment>
        uniform float uTempo; uniform vec3 uColore;
        varying vec2 vUv; varying float vFase;
        ${GLSL_RUMORE}
        ${GLSL_FBM}
        void main() {
          float x = vUv.x, y = vUv.y - 0.5;
          float largo = 0.12 + x * 0.32;
          float n = fbm3(vec2(x * 5.0 - uTempo * 1.4 + vFase * 7.0, y * 4.0 / largo + vFase));
          float corpo = 1.0 - smoothstep(largo * 0.35, largo, abs(y + x * 0.12 - 0.05));
          float a = corpo * smoothstep(0.35, 0.75, n) * (1.0 - smoothstep(0.35, 1.0, x)) * smoothstep(0.0, 0.05, x);
          a *= 0.55 + 0.45 * sin(uTempo * 0.5 + vFase * 9.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColore, a * 0.85);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true,
    }));
    const pennacchi = R(new THREE.InstancedMesh(geo, mat, cime.length));
    cime.forEach(([x, y, z], i) => pennacchi.setMatrixAt(i, _m.compose(_p.set(x - 1, y - 1.5, z + 2), _q.identity(), _s.set(30 + y * 0.4, 10 + y * 0.12, 1))));
    pennacchi.name = 'pennacchi-di-neve'; pennacchi.frustumCulled = false; pennacchi.renderOrder = 1;
    gruppo.add(pennacchi);
  }

  // ---- Mare di nuvole sotto la cengia: cime di nuvola a gradini (ombra, mezzo, luce) che scorrono piano ----
  {
    const geo = R(new THREE.PlaneGeometry(2000, 900));
    geo.rotateX(-PI / 2);
    geo.translate(0, -5, -460);
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uOmbra: { value: new THREE.Color('#7f7b9a') }, uMezzo: { value: new THREE.Color('#aaa3c0') }, uLuce: { value: new THREE.Color('#e9dde6') },
    }]);
    uni.uTempo = tempo;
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
        #include <fog_pars_fragment>
        uniform float uTempo; uniform vec3 uOmbra, uMezzo, uLuce;
        varying vec3 vMondo;
        ${GLSL_RUMORE}
        ${GLSL_FBM}
        void main() {
          vec2 p = vec2(vMondo.x * 0.016 + uTempo * 0.01, vMondo.z * 0.03);
          float d = fbm3(p) * 0.7 + fbm3(p * 2.6 + vec2(-uTempo * 0.018, 3.0)) * 0.3;
          float dist = length(vMondo - cameraPosition);
          float w = 0.012 + dist * 0.00012;
          vec3 c = mix(uOmbra, uMezzo, smoothstep(0.44 - w, 0.44 + w, d));
          c = mix(c, uLuce, smoothstep(0.58 - w, 0.58 + w, d));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true,
    }));
    const mare = new THREE.Mesh(geo, mat);
    mare.name = 'mare-di-nuvole';
    gruppo.add(mare);
  }

  // ---- Banchi di nuvole tra le valli (dipinti, con la nebbia) e veli di nebbia che passano sul bordo della cengia ----
  {
    const tex = atlanteNuvole(R, [bolleCumulo(rnd, 9, 0.8), bolleCumulo(rnd, 11, 0.6), bolleCumulo(rnd, 8, 1.0), bolleStriscia(rnd, 12, 0, 2.2)],
      { luce: '#efe2ea', mezzo: '#bdb3cc', corpo: '#9893b0', bordo: 9 });
    // pochi cumuli bassi, seduti sul mare di nuvole tra un picco e l'altro (davanti alle valli, non alle cime)
    const banchi = [];
    for (const [x, z, w] of [[-70, -95, 46], [36, -78, 34], [-18, -122, 52], [92, -112, 48], [-130, -128, 56], [150, -160, 60], [-60, -200, 70], [60, -230, 80], [-190, -190, 70], [230, -210, 80]]) {
      banchi.push({ x, y: -7 + w * 0.15, z, w, h: w * 0.4, k: Math.floor(rnd() * 3), specchio: rnd() < 0.5 });
    }
    gruppo.add(creaNuvoleDipinte(R, tex, banchi, tempo, { velocita: 1.4, largo: 640, nebbia: true, ordine: 0, opacita: 0.92, nome: 'banchi-di-nuvole' }));
    const strati = [
      { x: -10, y: -8, z: -19, w: 90, h: 9, colore: '#cfc8db', alfa: 0.55, vel: 0.6, scala: 0.035, seme: 1.1, basso: 0.35, cima: 0.62 },
      { x: 25, y: -9, z: -28, w: 110, h: 12, colore: '#c3bdd3', alfa: 0.6, vel: 0.5, scala: 0.03, seme: 2.7, basso: 0.35, cima: 0.6 },
      { x: -40, y: -10, z: -42, w: 140, h: 16, colore: '#b9b3cb', alfa: 0.65, vel: 0.45, scala: 0.025, seme: 4.2, basso: 0.35, cima: 0.58 },
      { x: 60, y: -9, z: -70, w: 180, h: 19, colore: '#b1abc6', alfa: 0.6, vel: 0.35, scala: 0.02, seme: 6.6, basso: 0.35, cima: 0.56 },
      { x: -70, y: -10, z: -120, w: 240, h: 26, colore: '#aaa5c0', alfa: 0.55, vel: 0.3, scala: 0.016, seme: 8.8, basso: 0.35, cima: 0.56 },
    ];
    gruppo.add(creaVeli(R, strati, tempo, 'nebbia-nelle-valli'));
  }

  // ---- Neve portata dal vento (a folate) e uccelli lontani ----
  const neve = creaParticelle(R, {
    n: 300, seme: 901, tempo, nome: 'neve-al-vento', min: [-46, -1, -34], taglia: [92, 15, 48], dim: [0.06, 0.14], allunga: 4,
    vento: [1, -0.12, 0.08], colore: '#ffffff', colore2: '#dcd8f0', opacita: 0.9, oscilla: [0.5, 0.6, 0.5],
  });
  gruppo.add(neve);
  const vento = { sposta: 0 };
  aggiornamenti.push((dt, t) => {
    const f = raffica(t + 7);
    vento.sposta += (3 + 17 * f) * dt;
    neve.userData.u.uSposta.value.set(vento.sposta, -vento.sposta * 0.12 - t * 0.6, vento.sposta * 0.05);
    neve.userData.u.uRaffica.value = f;
    neve.userData.u.uOpacita.value = 0.35 + 0.6 * f;
  });
  const uccelli = creaUccelli(R, rnd, 7);
  gruppo.add(uccelli);
  aggiornamenti.push((dt, t) => uccelli.userData.aggiorna(t));

  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 8831, detriti: ['#5d6072', '#3f4252', '#e8ecf7', '#b8c4e0', '#8a8fa6', '#ffffff'], polvere: ['#eef0fa', '#a8aec8'] },
  };
}

// =============================================================================================
// Registrazione: le arene entrano nella lista di arene.js (menu, «a caso», miniature, creaArena).
// =============================================================================================
registraArena({
  id: 'deserto',
  nome: 'Dune dell’Arco Rosso',
  descrizione: 'Sabbia compatta al tramonto ai piedi di un immenso arco di roccia rossa: dune che si perdono all’orizzonte, montagne viola e il vento che solleva la sabbia a folate.',
  coloreTema: '#e0794f',
}, costruisciDeserto);
registraArena({
  id: 'foresta',
  nome: 'Radura dei Giganti',
  descrizione: 'Una radura di muschio tra alberi enormi e scuri: raggi di sole tra i tronchi, nebbia che scorre, foglie che cadono e lucciole nella penombra.',
  coloreTema: '#6f9f7e',
}, costruisciForesta);
registraArena({
  id: 'montagne',
  nome: 'Cengia delle Nebbie',
  descrizione: 'Una cengia di roccia scura sopra un mare di nuvole, davanti a cime innevate al crepuscolo: la nebbia scorre tra le valli e il vento porta la neve.',
  coloreTema: '#8a86c4',
}, costruisciMontagne);
