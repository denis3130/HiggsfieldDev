// Arene di Voidrise per «Cieli in frantumi»: la Cascata e le Rovine fatte con i DIPINTI VERI di Denis (i fondali del
// suo gioco Voidrise), come fondali a piani in 2,5D.
//
// Ogni dipinto è tagliato in livelli con la trasparenza (assets/arene_voidrise/*.webp, preparati con Python): cielo,
// nuvole, montagne lontane, rupi e cascata (o montagna e colonnati), cose vicine ai lati. Tutto è tarato sulla camera
// di riferimento (quella delle miniature: z 14, y 3.5, fov 40, guarda (0, 2.5, 0)): con quella camera l'arena rifà il
// dipinto pixel per pixel.
//
//  - Fondale lontano (una sola draw call): una cupola attorno alla camera; per ogni pixel lo shader prende la
//    direzione di vista e la porta nelle coordinate del dipinto con la proiezione della camera di riferimento.
//    Ogni livello ha una sua distanza (una sfera di raggio D centrata sulla camera di riferimento, che segue in parte
//    la camera vera): spostando la camera i livelli vicini scorrono più dei lontani (parallasse). Fuori dal quadro
//    (angoli larghi, primi piani dal basso) la proiezione continua in modo lineare con l'angolo, senza stirarsi, e il
//    dipinto prosegue ripiegando i suoi bordi (a specchio sugli ultimi pixel): non si vede mai un bordo né un buco.
//  - Cose vicine (colonna, lanterna, archi, stendardi): pezzi d'atlante su piani veri appena dietro il bordo del
//    pavimento, che si muovono molto con la camera; i colonnati che si allontanano sono carte piegate (la parte lontana
//    più in fondo) e gli stendardi sono griglie che ondeggiano nello shader.
//  - Pavimento 3D (y = 0, ci camminano i lottatori): il dipinto proiettato dalla camera di riferimento a piena
//    risoluzione e, fuori, lo stesso dipinto raddrizzato in una texture del mondo che combacia e continua a specchio;
//    davanti finisce con un gradino, il bordo davanti del dipinto. Da vicino (zoom, primi piani) le fughe sono
//    ridisegnate nette da un campo di distanza ricavato dallo stesso dipinto (niente doppioni) e c'è una grana fine
//    della pietra. Il bordo dietro del pavimento è a z = -0,6 (i lottatori stanno a z = 0): il pavimento del dipinto
//    è stirato in altezza per arrivarci, e tutto quello che sta sopra (fondale e cose vicine) è schiacciato del 7%
//    dalla riga 200 in giù, allo stesso modo, così niente resta nascosto e le aperture degli archi combaciano.
//
// Animazioni negli shader: acqua che scorre (maschera della cascata di Voidrise), schiuma e spruzzi, nebbia che
// respira, nuvole che scorrono, stendardi che ondeggiano, erba che si piega, foglie, uccelli, polvere e petali.
// Niente ombre in tempo reale; 5 draw call per la Cascata e 9 per le Rovine (più i 3-4 del K.O. che aggiunge
// arene.js), texture in webp (0,94 MB la Cascata e 1,7 MB le Rovine, nessuna oltre 2048 px).
//
// Le texture si caricano senza fermare creaArena: le Texture nascono subito e l'immagine arriva dopo; ogni pezzo
// resta nascosto finché le sue immagini non sono pronte (prima si vede il colore di sfondo). Il costruttore restituisce
// `pronta` (Promise), copiata anche in gruppo.userData.pronta, che si risolve quando tutti i dipinti sono caricati e i
// pezzi sono visibili (per miniatura()). I dipinti cominciano a scaricarsi appena il modulo è importato.
import { THREE } from './stile.js';
import { registraArena, KIT } from './arene.js';

const { GLSL_RUMORE } = KIT;
const PI = Math.PI;

// Cartella dei dipinti, relativa a questo file (così la trovano anche le pagine di prova in test/). Si può ancora
// cambiare con cartellaDipinti(url) subito dopo l'import.
let CARTELLA = new URL('../assets/arene_voidrise/', import.meta.url).href;
export function cartellaDipinti(url) { CARTELLA = url.endsWith('/') ? url : url + '/'; }

// ---------------------------------------------------------------------------------------------
// Camera di riferimento e piani del dipinto
// ---------------------------------------------------------------------------------------------
const RIF = (() => {
  const W = 1672, H = 941, pos = new THREE.Vector3(0, 3.5, 14);
  const f = new THREE.Vector3(0, 2.5, 0).sub(pos).normalize();
  const r = new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(r, f);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 1000);
  cam.position.copy(pos); cam.lookAt(0, 2.5, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  return { W, H, A: W / H, pos, f, r, u, t: Math.tan(THREE.MathUtils.degToRad(20)), vp };
})();

// Punto del mondo, sul piano perpendicolare alla vista di riferimento a distanza s, che la camera di riferimento
// vede nel pixel (px, py) del dipinto (coordinate continue, 0..1672 e 0..941).
function puntoDipinto(px, py, s, out = new THREE.Vector3()) {
  const nx = (px / RIF.W) * 2 - 1, ny = 1 - (py / RIF.H) * 2;
  return out.copy(RIF.pos).addScaledVector(RIF.f, s).addScaledVector(RIF.r, nx * RIF.t * RIF.A * s).addScaledVector(RIF.u, ny * RIF.t * s);
}
// Riga del dipinto in cui la camera di riferimento vede il pavimento alla profondità z.
function rigaPavimento(z) {
  const v = new THREE.Vector4(0, 0, z, 1).applyMatrix4(RIF.vp);
  return (0.5 - (v.y / v.w) * 0.5) * RIF.H;
}
// Distanza del piano che passa per il bordo del pavimento (z) nella riga r dello schermo di riferimento.
function distanzaBordo(z, r) {
  const ny = 1 - (r / RIF.H) * 2;
  const dz = RIF.f.z + RIF.u.z * ny * RIF.t;
  return (z - RIF.pos.z) / dz;
}

// Geometria di un pezzo del dipinto: copre l'area [gx0, gy0, gx1, gy1] (pixel del dipinto, anche fuori dal quadro);
// la texture copre rett [px0, py0, px1, py1] (oppure uvDi(gx, gy) per gli atlanti). Ogni vertice sta sul raggio della
// camera di riferimento che passa per il suo pixel (alzato di spost pixel), alla distanza s: con quella camera il pezzo
// rifà il dipinto. s e spost possono essere funzioni (gx, gy): così un colonnato che si allontana diventa una carta
// piegata, con la parte lontana più in fondo (si muove meno quando la camera si sposta).
function geometriaDipinto({ s, rett, area = rett, spost = 0, nx = 1, ny = 1, uvDi = null }) {
  const [px0, py0, px1, py1] = rett, [gx0, gy0, gx1, gy1] = area;
  const S = typeof s === 'function' ? s : () => s;
  const SP = typeof spost === 'function' ? spost : () => spost;
  const pos = [], uv = [], aP = [], idx = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const gx = gx0 + ((gx1 - gx0) * i) / nx, gy = gy0 + ((gy1 - gy0) * j) / ny;
      puntoDipinto(gx, gy - SP(gx, gy), S(gx, gy), p);
      pos.push(p.x, p.y, p.z);
      if (uvDi) uv.push(...uvDi(gx, gy)); else uv.push((gx - px0) / (px1 - px0), 1 - (gy - py0) / (py1 - py0));
      aP.push(gx, gy);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
// Più rettangoli dello stesso atlante in una sola geometria (una draw call).
function unisciGeometrie(lista) {
  let n = 0, m = 0;
  for (const g of lista) { n += g.attributes.position.count; m += g.index.count; }
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), aP = new Float32Array(n * 2), idx = new Uint32Array(m);
  let o = 0, k = 0;
  for (const g of lista) {
    pos.set(g.attributes.position.array, o * 3); uv.set(g.attributes.uv.array, o * 2); aP.set(g.attributes.aP.array, o * 2);
    for (let i = 0; i < g.index.count; i++) idx[k + i] = g.index.array[i] + o;
    o += g.attributes.position.count; k += g.index.count; g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  r.setAttribute('aP', new THREE.BufferAttribute(aP, 2));
  r.setIndex(new THREE.BufferAttribute(idx, 1));
  r.computeBoundingSphere();
  return r;
}

// Il nostro bordo del pavimento (z = -0,6, dietro i lottatori) con la camera di riferimento sta più in alto del bordo
// dipinto. Tutto quello che sta sopra il pavimento (fondale e cose vicine) si schiaccia allo stesso modo: dalla riga
// CIMA in su resta com'è, la riga del bordo dipinto («base») sale di «alza» pixel fino al nostro bordo, in mezzo si
// schiaccia in proporzione (circa il 7%). Così niente resta nascosto dietro il pavimento e le aperture degli archi
// mostrano proprio quello che c'è nel dipinto. Le carte usano alzata() (di quanto sale il pixel gy), il fondale fa
// l'inverso nello shader (glslAlzata: da quale riga del dipinto prendere il colore).
const CIMA = 200;
const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function alzata(alza, base) {
  return (gx, gy) => alza * Math.min(1, Math.max(0, (gy - CIMA) / (base - CIMA)));
}
function glslAlzata(alza, base) {
  const k = 1 - alza / (base - CIMA);
  return /* glsl */`
      float rigaDipinto(float y) {
        if (y <= ${CIMA.toFixed(1)}) return y;
        if (y < ${(base - alza).toFixed(3)}) return ${CIMA.toFixed(1)} + (y - ${CIMA.toFixed(1)}) / ${k.toFixed(6)};
        return y + ${alza.toFixed(3)};
      }`;
}

// ---------------------------------------------------------------------------------------------
// Texture: nascono subito, l'immagine arriva dopo (cache per le arene ricreate e per le miniature)
// ---------------------------------------------------------------------------------------------
const IMMAGINI = new Map();     // url -> { img, promessa }
function immagine(url) {
  let c = IMMAGINI.get(url);
  if (!c) {
    const img = new Image();
    img.decoding = 'async';
    const promessa = new Promise((ok) => {
      img.onload = () => ok(img);
      img.onerror = () => { console.warn(`[arene_voidrise] dipinto mancante: ${url}`); IMMAGINI.delete(url); ok(null); };
    });
    img.src = url;
    c = { img, promessa };
    IMMAGINI.set(url, c);
  }
  return c;
}
function caricaTexture(R, file, opz = {}) {
  const t = R(new THREE.Texture());
  t.colorSpace = opz.dati ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = opz.wrapS ?? THREE.ClampToEdgeWrapping;
  t.wrapT = opz.wrapT ?? THREE.ClampToEdgeWrapping;
  t.anisotropy = opz.anisotropia ?? 4;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  const c = immagine(CARTELLA + file);
  const metti = (img) => { if (img) { t.image = img; t.needsUpdate = true; t.userData.caricata = true; } return !!img; };
  if (c.img.complete && c.img.naturalWidth > 0) { metti(c.img); t.userData.pronta = Promise.resolve(true); }
  else t.userData.pronta = c.promessa.then(metti);
  return t;
}
// Mostra la maglia solo quando tutte le sue texture sono arrivate (prima resterebbe nera). Se sono già in memoria
// (arena ricreata, miniatura dopo il primo caricamento) la maglia è visibile subito, senza aspettare un giro.
// La promessa sta in maglia.userData.pronta; prontaArena() le raccoglie tutte.
function quandoPronte(maglia, texture) {
  if (texture.every((t) => t.userData.caricata)) {
    maglia.visible = true;
    maglia.userData.pronta = Promise.resolve();
    return maglia.userData.pronta;
  }
  maglia.visible = false;
  const p = Promise.all(texture.map((t) => t.userData.pronta)).then((ok) => { maglia.visible = ok.every(Boolean); });
  maglia.userData.pronta = p;
  return p;
}

function prontaArena(gruppo) {
  const lista = [];
  gruppo.traverse((o) => { if (o.userData.pronta) lista.push(o.userData.pronta); });
  return Promise.all(lista).then(() => undefined);
}

// ---------------------------------------------------------------------------------------------
// Pezzi vicini su piani veri (cose ai lati, stendardi)
// ---------------------------------------------------------------------------------------------
const VERT_PIANO = /* glsl */`
  attribute vec2 aP;
  varying vec2 vUv;
  varying vec2 vP;
  void main() {
    vUv = uv; vP = aP;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`;

// Trasparenti ma scrivono la profondità dove sono pieni (scartano sotto alfa 0,2): le crepe del K.O. restano dietro.
function materiale(R, { vert = VERT_PIANO, frag, uniformi }) {
  const m = R(new THREE.ShaderMaterial({
    uniforms: uniformi, vertexShader: vert, fragmentShader: frag,
    transparent: true, depthWrite: true, depthTest: true, side: THREE.DoubleSide,
  }));
  m.extensions.derivatives = true;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Fondale lontano a cupola: tutti i livelli lontani in un solo shader (una draw call)
// ---------------------------------------------------------------------------------------------
// strati: [{ file, rett: [x0, y0, x1, y1] (pixel del dipinto coperti dalla texture), D (distanza; Infinity = cielo),
//            segui (0..1: quanto segue la camera), bordi: [sx, dx] (pixel ripiegati a specchio oltre i bordi del quadro;
//            0 = la texture finisce lì), sfuma: [sx, dx] (pixel oltre i bordi in cui il livello svanisce),
//            scorri (pixel al secondo verso destra), maschera (texture delle animazioni), acqua: GLSL (usa c, p, uv, t) }]
// La prima è il cielo, opaco. extra: GLSL eseguito alla fine (nebbia procedurale ecc.), con accesso a col, d, cam.
const TE = THREE.MathUtils.degToRad(34);       // oltre questo angolo dal centro la proiezione diventa lineare
function creaFondale(R, { strati, tempo, extra = '', alza = 0, base = 941 }) {
  const unif = {
    uTempo: tempo,
    uC0: { value: RIF.pos.clone() }, uF: { value: RIF.f.clone() }, uR: { value: RIF.r.clone() }, uU: { value: RIF.u.clone() },
  };
  const texture = [];
  let dich = '', corpo = '';
  strati.forEach((st, i) => {
    const t = caricaTexture(R, st.file);
    texture.push(t);
    unif['uT' + i] = { value: t };
    dich += `uniform sampler2D uT${i};\n`;
    if (st.maschera) {
      const m = caricaTexture(R, st.maschera, { dati: true });
      texture.push(m);
      unif['uM' + i] = { value: m };
      dich += `uniform sampler2D uM${i};\n`;
    }
    const [x0, y0, x1, y1] = st.rett.map((v) => v.toFixed(1));
    const [bs, bd] = (st.bordi ?? [0, 0]).map((v) => v.toFixed(1));
    const q = Number.isFinite(st.D)
      ? `vec3 e = ${(1 - (st.segui ?? 0)).toFixed(4)} * (cam - uC0); float b = dot(e, d); float cc = dot(e, e) - ${(st.D * st.D).toFixed(1)};
         vec3 q = e + (-b + sqrt(max(b * b - cc, 0.0))) * d;`
      : 'vec3 q = d;';
    const scorri = st.scorri ? ` - t * ${st.scorri.toFixed(3)}` : '';
    const sf = st.sfuma ? `c.a *= 1.0 - smoothstep(0.0, ${st.sfuma[0].toFixed(1)}, -px0) - smoothstep(0.0, ${st.sfuma[1].toFixed(1)}, px0 - ${RIF.W.toFixed(1)});` : '';
    corpo += `
    {
      ${q}
      vec2 p = proietta(q);
      p.y = rigaDipinto(p.y);
      float px0 = p.x;
      p.x = ripiega(p.x${scorri}, ${bs}, ${bd});
      vec2 uv = vec2((p.x - ${x0}) / (${x1} - ${x0}), 1.0 - (p.y - ${y0}) / (${y1} - ${y0}));
      vec4 c = texture2D(uT${i}, uv);
      ${sf}
      ${(st.acqua ?? '').replaceAll('{T}', 'uT' + i).replaceAll('{M}', 'uM' + i)}
      ${i === 0 ? 'col = c.rgb;' : 'col = mix(col, c.rgb, c.a);'}
    }`;
  });
  const geo = R(new THREE.SphereGeometry(50, 48, 24));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: unif,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uC0, uF, uR, uU;
      ${dich}
      varying vec3 vDir;
      ${GLSL_RUMORE}
      // direzione (dalla camera di riferimento) -> pixel del dipinto; oltre TE gradi la proiezione è lineare nell'angolo
      vec2 proietta(vec3 q) {
        float zc = dot(q, uF), xc = dot(q, uR), yc = dot(q, uU);
        float th = atan(xc, zc);
        float nx, zy;
        if (abs(th) < ${TE.toFixed(5)}) { nx = xc / zc; zy = zc; }
        else {
          nx = sign(th) * (${Math.tan(TE).toFixed(5)} + (abs(th) - ${TE.toFixed(5)}) * ${(1 / Math.cos(TE) ** 2).toFixed(5)});
          zy = length(vec2(xc, zc)) * ${Math.cos(TE).toFixed(5)};
        }
        return vec2((nx / ${(RIF.t * RIF.A).toFixed(6)} * 0.5 + 0.5) * ${RIF.W.toFixed(1)}, (0.5 - yc / zy / ${RIF.t.toFixed(6)} * 0.5) * ${RIF.H.toFixed(1)});
      }
      ${glslAlzata(alza, base)}
      // oltre i bordi del quadro il dipinto si ripiega su sé stesso (gli ultimi bs / bd pixel, a specchio)
      float ripiega(float x, float bs, float bd) {
        if (x < 0.0 && bs > 0.0) { float m = mod(-x + bs, 2.0 * bs) - bs; return abs(m); }
        if (x > ${RIF.W.toFixed(1)} && bd > 0.0) { float v = x - ${RIF.W.toFixed(1)}; float m = mod(v + bd, 2.0 * bd) - bd; return ${RIF.W.toFixed(1)} - abs(m); }
        return x;
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 cam = cameraPosition;
        float t = uTempo;
        vec3 col = vec3(0.0);
        ${corpo}
        ${extra}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  }));
  mat.extensions.derivatives = true;
  const m = new THREE.Mesh(geo, mat);
  m.name = 'fondale';
  m.renderOrder = -90;            // dopo il pavimento (opaco): dove c'è il pavimento il fondale non si calcola
  m.frustumCulled = false;
  m.onBeforeRender = (_r, _sc, camera) => {
    m.position.setFromMatrixPosition(camera.matrixWorld);
    if (m.parent) m.parent.worldToLocal(m.position);
    m.updateMatrixWorld();
  };
  quandoPronte(m, texture);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Pavimento: dipinto proiettato dalla camera di riferimento + texture del mondo (stesso dipinto raddrizzato)
// ---------------------------------------------------------------------------------------------
// def: { striscia: { file, r0, r1 }, mondo: { file, X }, dettaglio, yBordo, zB, zF, zBanda, rigaFine,
//        gradino: { altezza } (facoltativo: il pavimento finisce a zF con un gradino, il bordo davanti del dipinto) }
// La riga dello schermo di riferimento rs (dal bordo del nostro pavimento in giù) prende la riga del dipinto
// yBordo + (rs - rB) * K: il pavimento del dipinto si allunga fino al nostro bordo, senza buchi né cuciture.
// aTipo: 0 pavimento, 1 faccia del gradino, 2 pavimento di sotto.
function geometriaPavimento(zB, zF, davanti, larghezza, gradino) {
  const pos = [], tipo = [], idx = [];
  const quad = (a, b, c, d, t) => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d); tipo.push(t, t, t, t);
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const X = larghezza / 2;
  if (!gradino) quad([-X, 0, zB], [-X, 0, davanti], [X, 0, davanti], [X, 0, zB], 0);
  else {
    const h = gradino.altezza;
    quad([-X, 0, zB], [-X, 0, zF], [X, 0, zF], [X, 0, zB], 0);
    quad([-X, 0, zF], [-X, -h, zF], [X, -h, zF], [X, 0, zF], 1);
    quad([-X, -h, zF], [-X, -h, davanti], [X, -h, davanti], [X, -h, zF], 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function creaPavimento(R, def) {
  const rB = rigaPavimento(def.zB);
  const K = (RIF.H - def.yBordo) / (RIF.H - rB);
  const striscia = caricaTexture(R, def.striscia.file, { anisotropia: 8 });
  const mondo = caricaTexture(R, def.mondo.file, { wrapS: THREE.MirroredRepeatWrapping, anisotropia: 8 });
  const fughe = caricaTexture(R, def.fughe, { wrapS: THREE.MirroredRepeatWrapping, dati: true, anisotropia: 8 });
  const dett = caricaTexture(R, def.dettaglio, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, dati: true, anisotropia: 8 });
  const X = def.mondo.X, zB = def.zB, zF = def.zF, L = def.zF - def.zBanda;
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uStriscia: { value: striscia }, uMondo: { value: mondo }, uFughe: { value: fughe }, uDett: { value: dett }, uVP0: { value: RIF.vp },
      uRighe: { value: new THREE.Vector4(rB, K, def.yBordo, def.rigaFine) },
      uStr: { value: new THREE.Vector2(def.striscia.r0, def.striscia.r1) },
      uMondoR: { value: new THREE.Vector4(X, zB, zF, L) },
      uDettR: { value: new THREE.Vector2(def.passoDettaglio ?? 1.7, def.forzaDettaglio ?? 0.5) },
    },
    vertexShader: /* glsl */`
      uniform mat4 uVP0;
      attribute float aTipo;
      varying vec3 vW;
      varying vec4 vC0;
      varying float vTipo;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vTipo = aTipo;
        vC0 = uVP0 * w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStriscia, uMondo, uFughe, uDett;
      uniform vec4 uRighe, uMondoR;
      uniform vec2 uStr, uDettR;
      varying vec3 vW;
      varying vec4 vC0;
      varying float vTipo;
      float specchio(float x, float a, float b) { float L = b - a; float k = mod(x - a, 2.0 * L); return a + (k < L ? k : 2.0 * L - k); }
      void main() {
        float X = uMondoR.x, zB = uMondoR.y, zF = uMondoR.z, L = uMondoR.w;
        vec2 ndc = vC0.xy / vC0.w;
        float u = ndc.x * 0.5 + 0.5;
        float rs = (0.5 - ndc.y * 0.5) * ${RIF.H.toFixed(1)};
        float rp = uRighe.z + (rs - uRighe.x) * uRighe.y;
        vec3 col;
        float pp;
        if (vTipo > 0.5 && vTipo < 1.5) {
          // faccia del gradino: il dipinto proiettato, che oltre i bordi del quadro continua a specchio
          float uu = specchio(u, 0.0, 1.0);
          float rr = specchio(rp, uRighe.w, uStr.y - 0.5);
          vec2 uvP = vec2(uu, 1.0 - (rr - uStr.x) / (uStr.y - uStr.x));
          col = texture2D(uStriscia, uvP).rgb;
          vec3 sf = texture2D(uStriscia, uvP, 2.0).rgb;
          pp = min(fwidth(u) * ${RIF.W.toFixed(1)}, fwidth(rp));
          float k = 1.0 - smoothstep(0.3, 0.8, pp);
          col = max(col + (col - sf) * 0.8 * k, 0.0);
          float d = texture2D(uDett, vW.xy / uDettR.x).r - 0.5;
          col *= 1.0 + d * 0.6 * uDettR.y * k;
          col *= 1.0 - 0.18 * smoothstep(0.0, ${(-(def.gradino?.altezza ?? 0.4)).toFixed(3)}, vW.y);   // più in basso, più in ombra
        } else {
          // texture del mondo (il dipinto raddrizzato); davanti alla parte dipinta la fascia [zF - L, zF] continua a specchio
          float zz = vW.z;
          if (zz > zF) zz = specchio(zz, zF - L, zF);
          vec2 uvW = vec2((vW.x + X) / (2.0 * X), (zF - zz) / (zF - zB));
          col = texture2D(uMondo, uvW).rgb;
          // quanti pixel del dipinto per pixel dello schermo (sotto 1 il dipinto è ingrandito)
          vec2 dw = fwidth(vW.xz);
          pp = min(dw.x * 92.0, dw.y * 40.0);
          if (vC0.w > 0.5) pp = min(fwidth(u) * ${RIF.W.toFixed(1)}, fwidth(rp));
          // il dipinto proiettato dalla camera di riferimento, dove c'è
          if (vTipo < 0.5 && vC0.w > 0.5) {
            float w = smoothstep(0.0, 0.004, u) * (1.0 - smoothstep(0.996, 1.0, u)) * (1.0 - smoothstep(uRighe.w - 7.0, uRighe.w, rp));
            if (w > 0.0) {
              vec2 uvP = vec2(u, 1.0 - (rp - uStr.x) / (uStr.y - uStr.x));
              col = mix(col, texture2D(uStriscia, uvP).rgb, w);
            }
          }
          // da vicino (camera bassa, zoom, primi piani): il dipinto ingrandito resta nitido. Più contrasto locale, le fughe
          // ridisegnate nette dal loro campo di distanza (stesso disegno del dipinto) e la grana fine della pietra.
          float k = 1.0 - smoothstep(0.42, 0.9, pp);
          if (k > 0.0) {
            vec3 sfoc = texture2D(uMondo, uvW, 2.0).rgb;
            col = max(col + (col - sfoc) * 0.8 * k, 0.0);
            float f = texture2D(uFughe, uvW).r;
            float aa = fwidth(f) * 0.9 + 0.004;
            float fuga = smoothstep(0.5 - aa, 0.5 + aa, f);
            float orlo = smoothstep(0.18, 0.42, f) * (1.0 - fuga);          // la pietra appena fuori dalla fuga: un filo più chiara
            col *= 1.0 - 0.5 * fuga * k;
            col *= 1.0 + 0.1 * orlo * k;
            float d = texture2D(uDett, vW.xz / uDettR.x).r - 0.5;
            float d2 = texture2D(uDett, vW.xz / (uDettR.x * 0.31) + 0.37).r - 0.5;
            col *= 1.0 + (d * 0.75 + d2 * 0.45 * smoothstep(0.3, 0.12, pp)) * uDettR.y * k * (1.0 - fuga);
          }
          if (vTipo > 1.5) col *= 0.74;                                      // il pavimento di sotto, in ombra
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mat.extensions.derivatives = true;
  const geo = R(geometriaPavimento(zB, zF, def.davanti ?? 34, def.larghezza ?? 150, def.gradino));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'pavimento';
  m.renderOrder = -100;
  quandoPronte(m, [striscia, mondo, fughe, dett]);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Foglie (o petali) che volano: una InstancedMesh, tutto il moto nello shader
// ---------------------------------------------------------------------------------------------
function creaVolanti(R, { mappa, uvRett, n, min, dim, vento, caduta, misura, seme = 7, tinte = null, tempo, nome = 'foglie' }) {
  const geo = R(new THREE.PlaneGeometry(1, 1));
  const [u0, v0, u1, v1] = uvRett;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  let s = seme;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const semi = new Float32Array(n * 4), tinta = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    semi.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    const c = new THREE.Color(tinte ? tinte[i % tinte.length] : '#ffffff');
    tinta.set([c.r, c.g, c.b], i * 3);
  }
  const ig = new THREE.InstancedBufferGeometry();
  ig.index = geo.index;
  ig.setAttribute('position', geo.attributes.position);
  ig.setAttribute('uv', geo.attributes.uv);
  ig.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
  ig.setAttribute('aTinta', new THREE.InstancedBufferAttribute(tinta, 3));
  ig.instanceCount = n;
  R(ig);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uMappa: { value: mappa }, uTempo: tempo,
      uMin: { value: new THREE.Vector3(...min) }, uDim: { value: new THREE.Vector3(...dim) },
      uMoto: { value: new THREE.Vector3(vento, caduta, misura) },
    },
    vertexShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uMin, uDim, uMoto;
      attribute vec4 aSeme;
      attribute vec3 aTinta;
      varying vec2 vUv;
      varying vec3 vTinta;
      varying float vAlfa;
      void main() {
        vUv = uv; vTinta = aTinta;
        float t = uTempo, f = aSeme.w * 6.2832;
        vec3 c = uMin + aSeme.xyz * uDim;
        float vx = uMoto.x * (0.65 + 0.7 * aSeme.w);
        float x = mod(c.x - uMin.x + t * vx, uDim.x);
        float y = mod(c.y - uMin.y - t * uMoto.y * (0.6 + 0.8 * aSeme.y) + sin(t * 0.7 + f) * 0.8, uDim.y);
        vAlfa = smoothstep(0.0, 0.08, x / uDim.x) * (1.0 - smoothstep(0.92, 1.0, x / uDim.x))
              * smoothstep(0.0, 0.1, y / uDim.y) * (1.0 - smoothstep(0.9, 1.0, y / uDim.y));
        vec3 p = vec3(uMin.x + x, uMin.y + y, c.z + sin(t * 0.5 + f * 1.3) * 0.6);
        p.x += sin(t * 1.3 + f) * 0.35;
        // la foglia gira su sé stessa e si rovescia
        float a = t * (1.2 + 2.2 * aSeme.z) + f;
        float giro = cos(t * (0.9 + 1.6 * aSeme.x) + f * 2.0);
        vec2 q = position.xy * uMoto.z;
        q.x *= max(0.12, abs(giro));
        q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        vAlfa *= smoothstep(1.4, 3.0, distance(p, cameraPosition));    // niente foglie davanti all'obiettivo
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += q;                 // sempre di faccia alla camera
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMappa;
      varying vec2 vUv;
      varying vec3 vTinta;
      varying float vAlfa;
      void main() {
        vec4 c = texture2D(uMappa, vUv);
        float a = c.a * vAlfa;
        if (a < 0.05) discard;
        gl_FragColor = vec4(c.rgb * vTinta, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  const m = new THREE.Mesh(ig, mat);
  m.name = nome;
  m.frustumCulled = false;
  m.renderOrder = 2;
  quandoPronte(m, [mappa]);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Uccelli lontani: quadratini rivolti alla camera, sagoma a V che batte le ali disegnata nello shader
// ---------------------------------------------------------------------------------------------
function creaUccelli(R, { n = 9, centro = [0, 24, -80], largo = 90, alto = 14, misura = 1.1, colore = '#3d4c6e', tempo, seme = 5 }) {
  const geo = R(new THREE.PlaneGeometry(1, 1));
  let s = seme;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const semi = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) semi.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  const ig = new THREE.InstancedBufferGeometry();
  ig.index = geo.index;
  ig.setAttribute('position', geo.attributes.position);
  ig.setAttribute('uv', geo.attributes.uv);
  ig.setAttribute('aSeme', new THREE.InstancedBufferAttribute(semi, 4));
  ig.instanceCount = n;
  R(ig);
  const c = new THREE.Color(colore);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, uCentro: { value: new THREE.Vector3(...centro) }, uDim: { value: new THREE.Vector3(largo, alto, misura) }, uColore: { value: c } },
    vertexShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uCentro, uDim;
      attribute vec4 aSeme;
      varying vec2 vUv;
      varying float vBatti;
      void main() {
        vUv = uv;
        float t = uTempo;
        // volano in uno stormo largo: ognuno sul suo giro lento, con un po' di su e giù
        float v = 0.035 + 0.025 * aSeme.z;
        float a = aSeme.x * 6.2832 + t * v * (aSeme.w > 0.5 ? 1.0 : -1.0);
        vec3 p = uCentro + vec3(sin(a) * uDim.x * 0.5 * (0.6 + 0.4 * aSeme.y), (aSeme.y - 0.5) * uDim.y + sin(t * 0.7 + aSeme.z * 9.0) * 1.2, cos(a) * 12.0);
        vBatti = sin(t * (7.0 + 3.0 * aSeme.z) + aSeme.x * 20.0);
        float dir = sign(cos(a) * (aSeme.w > 0.5 ? 1.0 : -1.0));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vec2 q = position.xy * uDim.z * (0.75 + 0.5 * aSeme.y);
        q.x *= dir;
        mv.xy += q;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColore;
      varying vec2 vUv;
      varying float vBatti;
      float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      void main() {
        vec2 p = vUv - 0.5;
        float ala = 0.18 * vBatti;
        vec2 corpo = vec2(0.0, -0.02);
        float d = min(seg(p, corpo, vec2(-0.42, 0.06 + ala)), seg(p, corpo, vec2(0.42, 0.06 + ala)));
        float g = 0.035 * (1.0 - 1.6 * abs(p.x));
        float a = 1.0 - smoothstep(g, g + 0.03, d);
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColore, a * 0.9);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  const m = new THREE.Mesh(ig, mat);
  m.name = 'uccelli';
  m.frustumCulled = false;
  m.renderOrder = -80;            // dopo il fondale, prima delle cose vicine (che li coprono)
  return m;
}

// =============================================================================================
// Arena — Cascata
// =============================================================================================
const CASCATA = {
  bordo: -0.6,
  cielo: { file: 'cascata_cielo.webp', rett: [0, -420, 1672, 941] },
  nuvole: { file: 'cascata_nuvole.webp', rett: [0, -160, 1672, 440] },
  monti: { file: 'cascata_monti.webp', rett: [0, 40, 800, 660] },
  rupi: { file: 'cascata_rupi.webp', maschere: 'cascata_maschere.webp', rett: [0, 80, 1672, 1200] },
  atlante: {
    file: 'cascata_vicino.webp', erba: 'cascata_vicino_erba.webp', W: 1024, H: 740,
      colonna: [-40, 26, 352, 738, 0, 0], stendardo: [76, 150, 352, 554, 400, 0], lanterna: [1338, 512, 1736, 738, 400, 412], foglia: [1500, 450, 1545, 482, 820, 412],
  },
  pavimento: {
    striscia: { file: 'cascata_pav_dipinto.webp', r0: 719, r1: 941 }, mondo: { file: 'cascata_pav_mondo.webp', X: 10 },
    fughe: 'cascata_pav_fughe.webp', dettaglio: 'cascata_pav_dettaglio.webp', passoDettaglio: 1.7, forzaDettaglio: 0.5,
    yBordo: 725.5, zB: -0.6, zF: 5.0624, zBanda: 1.5060, rigaFine: 884, gradino: { altezza: 0.5 },
  },
};

// Pezzi d'atlante [x0, y0, x1, y1 (pixel del dipinto), ax, ay (posto nell'atlante)]: uv di un pixel del dipinto,
// e il rettangolo uv intero di un pezzo (per le cose che volano).
function uvAtlante(at, pezzo) {
  const [px0, py0, , , ax, ay] = pezzo;
  return (gx, gy) => [(ax + gx - px0) / at.W, 1 - (ay + gy - py0) / at.H];
}
const uvPezzo = (at, k) => { const [x0, y0, x1, y1, ax, ay] = at[k]; return [ax / at.W, 1 - (ay + y1 - y0) / at.H, (ax + x1 - x0) / at.W, 1 - ay / at.H]; };

// Acqua che scorre (nel fondale, sul livello che la contiene): due copie del dipinto che scorrono in giù e si danno il
// cambio, con la miscela che tiene lo stesso contrasto (niente velo sfocato); filamenti chiari, schiuma e spruzzi alla
// base, la nebbia dipinta che respira. Maschere: r acqua, g schiuma, b nebbia dipinta.
// passo: quanti pixel del dipinto scorrono a ogni ciclo; altezza: righe della texture; vel: cicli al secondo.
function glslAcqua({ passo = 28, altezza = 1120, vel = 1.55, fili = 0.16, schiuma = 0.22, gocce = 0.7, nebbia = 0.22 } = {}) {
  return /* glsl */`
      vec3 m = texture2D({M}, uv).rgb;
      if (m.r > 0.003) {
        float fase = t * ${vel.toFixed(3)} + rumore(vec2(p.x * 0.011, 3.7)) * 1.2;
        float p0 = fract(fase), p1 = fract(fase + 0.5);
        float L = ${(passo / altezza).toFixed(6)} * m.r;
        vec3 c0 = texture2D({T}, uv + vec2(0.0, p0 * L)).rgb;
        vec3 c1 = texture2D({T}, uv + vec2(0.0, p1 * L)).rgb;
        float w0 = 1.0 - abs(1.0 - 2.0 * p0);
        vec3 media = texture2D({T}, uv + vec2(0.0, 0.5 * L), 3.5).rgb;
        vec3 acqua = media + (mix(c1, c0, w0) - media) * inversesqrt(w0 * w0 + (1.0 - w0) * (1.0 - w0));
        float lum = dot(acqua, vec3(0.3, 0.5, 0.2));
        float fil = smoothstep(0.7, 0.97, rumore(vec2(p.x * 0.26, p.y * 0.021 - t * 3.6)));
        acqua += vec3(0.9, 0.98, 1.0) * fil * ${fili.toFixed(3)} * smoothstep(0.42, 0.85, lum);
        c.rgb = mix(c.rgb, clamp(acqua, 0.0, 1.0), m.r);
      }
      if (m.g > 0.003) {
        float n1 = rumore(vec2(p.x * 0.045, p.y * 0.12 + t * 1.1));
        float n2 = rumore(vec2(p.x * 0.02 - t * 0.1, p.y * 0.05 + t * 0.45));
        float sch = smoothstep(0.6, 0.95, n1 * 0.6 + n2 * 0.5);
        c.rgb = mix(c.rgb, vec3(0.93, 0.99, 1.0), sch * m.g * ${schiuma.toFixed(3)});
        vec2 g = vec2(p.x / 4.0, (p.y + t * 34.0) / 4.0);
        float h = hash12(floor(g));
        float goccia = step(0.976, h) * smoothstep(0.3, 0.0, length(fract(g) - 0.5)) * (0.5 + 0.5 * sin(t * 7.0 + h * 40.0));
        c.rgb = mix(c.rgb, vec3(1.0), goccia * m.g * ${gocce.toFixed(3)});
      }
      if (m.b > 0.003) {
        float nb = rumore(vec2(p.x * 0.006 + t * 0.03, p.y * 0.012 - t * 0.02)) * 0.65 + rumore(vec2(p.x * 0.015 - t * 0.05, p.y * 0.03)) * 0.35;
        float respiro = 0.5 + 0.5 * sin(t * 0.45 + p.x * 0.004);
        c.rgb = mix(c.rgb, vec3(0.9, 0.97, 1.0), m.b * (nb - 0.35) * ${nebbia.toFixed(3)} * (0.6 + 0.4 * respiro));
      }`;
}

// Nebbia che respira: veli chiari di rumore su una sfera più vicina (D = 45: scorre di più quando la camera si muove).
function glslNebbia({ D = 45, colore = '#dff4ff', fascia = [560, 760, 170, 260], forza = 0.3 }) {
  const c = new THREE.Color(colore);
  return /* glsl */`
    {
      vec3 e = cam - uC0; float b = dot(e, d); float cc = dot(e, e) - ${(D * D).toFixed(1)};
      vec3 q = e + (-b + sqrt(max(b * b - cc, 0.0))) * d;
      vec2 p = proietta(q);
      p.y = rigaDipinto(p.y);
      float banda = smoothstep(${(fascia[0] - fascia[2]).toFixed(1)}, ${fascia[0].toFixed(1)}, p.y) * (1.0 - smoothstep(${fascia[1].toFixed(1)}, ${(fascia[1] + fascia[3]).toFixed(1)}, p.y));
      if (banda > 0.001) {
        vec2 qq = p / vec2(330.0, 150.0);
        float n = 0.0, a = 0.5; vec2 z = qq + vec2(t * 0.04, t * 0.008);
        for (int i = 0; i < 3; i++) { n += a * rumore(z); z = z * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
        float n2 = rumore(qq * 1.7 - vec2(t * 0.06, -t * 0.012));
        n = n * 0.75 + n2 * 0.35;
        float respiro = 0.55 + 0.45 * sin(t * 0.5 + qq.x * 1.1 + sin(t * 0.21) * 1.5);
        float al = banda * smoothstep(0.36, 0.78, n) * ${forza.toFixed(3)} * respiro;
        col = mix(col, vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}), al);
      }
    }`;
}

// Cose vicine: l'erba si piega col vento (spostamento orizzontale pesato dalla maschera dell'erba).
const FRAG_VICINO = /* glsl */`
  uniform sampler2D uMappa, uErba;
  uniform float uTempo, uAtlW;
  varying vec2 vUv;
  varying vec2 vP;
  void main() {
    vec2 uv = vUv;
    float w = texture2D(uErba, vUv).r;
    if (w > 0.01) {
      float t = uTempo;
      float onda = sin(t * 1.6 + vP.x * 0.035) * 0.65 + sin(t * 2.7 + vP.x * 0.13 + 1.3) * 0.35;
      float raffica = 0.6 + 0.4 * sin(t * 0.37 + vP.x * 0.004);
      uv.x -= onda * raffica * w * 4.5 / uAtlW;
    }
    vec4 c = texture2D(uMappa, uv);
    if (c.a < 0.2) discard;          // sotto questa soglia niente profondità: le crepe del K.O. restano dietro i pezzi
    // da vicino (primi piani) il dipinto è ingrandito: un poco di contrasto locale lo tiene nitido
    float pp = fwidth(vP.x) + fwidth(vP.y);
    float k = 1.0 - smoothstep(0.5, 1.2, pp);
    if (k > 0.0) c.rgb = max(c.rgb + (c.rgb - texture2D(uMappa, uv, 1.5).rgb) * 0.7 * k, 0.0);
    gl_FragColor = c;
    #include <colorspace_fragment>
  }`;

// Erba sfocata in primo piano (gli angoli bassi del dipinto): carte disegnate sopra a tutto, appena davanti al gradino,
// che si piegano col vento (più in cima che alla base) e svaniscono quando la camera ci arriva vicino o le scavalca.
const VERT_PRIMO = /* glsl */`
  uniform float uTempo;
  attribute vec2 aP;
  varying vec2 vUv;
  varying vec2 vP;
  varying float vDist;
  void main() {
    vUv = uv; vP = aP;
    vec4 w = modelMatrix * vec4(position, 1.0);
    float alto = clamp((941.0 - aP.y) / 170.0, 0.0, 1.0);
    w.x += (sin(uTempo * 1.3 + aP.x * 0.02) * 0.6 + sin(uTempo * 2.3 + aP.x * 0.05) * 0.4) * 0.09 * alto * alto;
    vDist = distance(w.xyz, cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG_PRIMO = /* glsl */`
  uniform sampler2D uMappa;
  varying vec2 vUv;
  varying vec2 vP;
  varying float vDist;
  void main() {
    vec4 c = texture2D(uMappa, vUv);
    c.a *= smoothstep(3.5, 6.5, vDist) * (1.0 - smoothstep(925.0, 941.0, vP.y));
    if (c.a < 0.01) discard;
    gl_FragColor = c;
    #include <colorspace_fragment>
  }`;
function creaPrimoPiano(R, { mappa, at, pezzi, s, tempo }) {
  const geo = R(unisciGeometrie(pezzi.map((k) => geometriaDipinto({ s, rett: at[k].slice(0, 4), nx: 4, ny: 6, uvDi: uvAtlante(at, at[k]) }))));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uMappa: { value: mappa }, uTempo: tempo }, vertexShader: VERT_PRIMO, fragmentShader: FRAG_PRIMO,
    transparent: true, depthWrite: false, depthTest: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'primo-piano';
  m.renderOrder = 20;
  m.frustumCulled = false;
  quandoPronte(m, [mappa]);
  return m;
}

// Stendardo: il telo è un pezzo d'atlante su una griglia; si muove di più verso la punta, onde che scendono.
function vertStendardo(asse) {
  return /* glsl */`
  uniform float uTempo;
  uniform vec4 uOnda;        // ampiezza laterale, ampiezza in profondità, velocità, numero d'onda
  uniform vec2 uAttacco;     // riga dell'attacco, lunghezza del telo (pixel del dipinto)
  uniform vec3 uDestra, uSu, uFuori;
  attribute vec2 aP;
  varying vec2 vUv;
  varying float vLuce;
  void main() {
    vUv = uv;
    float w = clamp((aP.y - uAttacco.x) / uAttacco.y, 0.0, 1.0);
    float t = uTempo;
    float fase = t * uOnda.z - w * uOnda.w + aP.x * 0.006 * ${asse.toFixed(1)};
    float d = pow(w, 1.35);
    float lato = sin(fase) * 0.7 + sin(fase * 1.9 + 1.1) * 0.3;
    float prof = cos(fase * 1.15 + 0.4);
    vec3 p = position + uDestra * (lato * uOnda.x * d) + uFuori * (prof * uOnda.y * d) + uSu * (abs(lato) * uOnda.x * 0.25 * d);
    vLuce = 1.0 + 0.16 * prof * d - 0.05 * d;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
  }`;
}
const FRAG_STENDARDO = /* glsl */`
  uniform sampler2D uMappa;
  varying vec2 vUv;
  varying float vLuce;
  void main() {
    vec4 c = texture2D(uMappa, vUv);
    if (c.a < 0.2) discard;
    gl_FragColor = vec4(c.rgb * vLuce, c.a);
    #include <colorspace_fragment>
  }`;

function creaStendardo(R, { mappa, at, pezzo, s, spost, tempo, onda, attacco, nome = 'stendardo', asse = 1 }) {
  const [px0, py0, px1, py1] = pezzo;
  s -= 0.3;                                  // un poco davanti alla pietra: il telo che ondeggia non ci entra dentro
  const geo = R(geometriaDipinto({ s, rett: [px0, py0, px1, py1], spost, nx: 14, ny: 26, uvDi: uvAtlante(at, pezzo) }));
  // unità del mondo per pixel del dipinto a questa distanza
  const px = (2 * RIF.t * s) / RIF.H;
  const mat = materiale(R, {
    vert: vertStendardo(asse), frag: FRAG_STENDARDO,
    uniformi: {
      uMappa: { value: mappa }, uTempo: tempo,
      uOnda: { value: new THREE.Vector4(onda[0] * px, onda[1] * px, onda[2], onda[3]) },
      uAttacco: { value: new THREE.Vector2(attacco[0], attacco[1]) },
      uDestra: { value: RIF.r.clone() }, uSu: { value: RIF.u.clone() }, uFuori: { value: RIF.f.clone().negate() },
    },
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.renderOrder = -49;
  quandoPronte(m, [mappa]);
  return m;
}

function costruisciCascata(R) {
  const D = CASCATA;
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-cascata';
  const tempo = { value: 0 };

  // Luci per i lottatori: sole caldo da sinistra e dall'alto (come nel dipinto), cielo azzurro, rimbalzo caldo delle lastre.
  const sole = new THREE.DirectionalLight('#ffe0b5', 2.45);
  sole.position.set(-11, 9, 7);
  sole.target.position.set(0, 1, 0);
  const emisfero = new THREE.HemisphereLight('#bfe5ff', '#d8b08c', 1.25);
  gruppo.add(sole, sole.target, emisfero);

  // 1) Fondale lontano in una draw call: cielo, nuvole che scorrono, montagna a sinistra, rupi e cascata (acqua che
  //    scorre, schiuma, spruzzi, nebbia dipinta che respira) e un velo di nebbia più vicino che respira alla base.
  const alza = D.pavimento.yBordo - rigaPavimento(D.bordo);          // ~41 px: di tanto sale il bordo dipinto
  gruppo.add(creaFondale(R, {
    tempo, alza, base: D.pavimento.yBordo,
    strati: [
      { file: D.cielo.file, rett: D.cielo.rett, D: Infinity, bordi: [500, 700] },
      { file: D.nuvole.file, rett: D.nuvole.rett, D: Infinity, bordi: [1672, 1672], scorri: 1.4 },
      { file: D.monti.file, rett: D.monti.rett, D: 260, segui: 0.45, bordi: [220, 0], sfuma: [260, 1e6] },
      { file: D.rupi.file, maschera: D.rupi.maschere, rett: D.rupi.rett, D: 120, segui: 0.2, bordi: [300, 420], acqua: glslAcqua() },
    ],
    extra: glslNebbia({ D: 45, colore: '#dff4ff', fascia: [560, 760, 170, 260], forza: 0.4 }),
  }));

  // 2) Cose vicine sul bordo del pavimento: colonna con l'edera, sasso ed erba a sinistra, lanterna ed erba a destra;
  //    l'erba si piega col vento.
  const at = D.atlante;
  const sV = distanzaBordo(D.bordo, rigaPavimento(D.bordo));
  const tAtl = caricaTexture(R, at.file, { anisotropia: 8 });
  const tErba = caricaTexture(R, at.erba, { dati: true });
  const alzaV = alzata(alza, D.pavimento.yBordo);
  const pezzi = [
    geometriaDipinto({ s: sV, rett: at.colonna.slice(0, 4), spost: alzaV, ny: 8, uvDi: uvAtlante(at, at.colonna) }),
    geometriaDipinto({ s: sV, rett: at.lanterna.slice(0, 4), spost: alzaV, ny: 3, uvDi: uvAtlante(at, at.lanterna) }),
  ];
  const vicino = new THREE.Mesh(R(unisciGeometrie(pezzi)), materiale(R, {
    frag: FRAG_VICINO, uniformi: { uMappa: { value: tAtl }, uErba: { value: tErba }, uTempo: tempo, uAtlW: { value: at.W } },
  }));
  vicino.name = 'vicino'; vicino.renderOrder = -50;
  quandoPronte(vicino, [tAtl, tErba]);
  gruppo.add(vicino);
  // 3) Stendardo rosso che ondeggia (attaccato all'asta della colonna).
  gruppo.add(creaStendardo(R, { mappa: tAtl, at, pezzo: at.stendardo, s: sV, spost: alzaV, tempo, onda: [9, 16, 2.1, 5.2], attacco: [176, 370] }));

  // 4) Pavimento 3D, col bordo davanti della terrazza (un gradino), come nel dipinto.
  gruppo.add(creaPavimento(R, D.pavimento));

  // 5) Foglie gialle che volano col vento da sinistra (la foglia è quella dipinta).
  gruppo.add(creaVolanti(R, {
    mappa: tAtl, uvRett: uvPezzo(at, 'foglia'),
    n: 22, min: [-26, 0.6, -0.8], dim: [52, 8.5, 4.0], vento: 1.9, caduta: 0.45, misura: 0.34, seme: 913, tempo,
    tinte: ['#ffffff', '#f2ffd8', '#fff4c4', '#e9f7c0'],
  }));

  // pronta: si risolve quando tutti i dipinti sono arrivati e i pezzi sono visibili (per miniatura()).
  // bordo: z del bordo dietro del pavimento (oltre c'è il vuoto dipinto: lì l'ombra di chi vola al K.O. va nascosta).
  const pronta = prontaArena(gruppo);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = D.bordo;
  return {
    gruppo, nebbia: null, sfondo: new THREE.Color('#79c3ee'),     // solo finché i dipinti non sono arrivati
    aggiorna: (dt, t) => { tempo.value = t; },
    impatti: { seme: 6607, detriti: ['#d9cfc2', '#c2b2a8', '#ece5da', '#8fe2f6', '#9ccc3c', '#b5a99c'], polvere: ['#eef8ff', '#a9cfe6'] },
    pronta,
    bordo: D.bordo,
  };
}

// =============================================================================================
// Arena — Rovine
// =============================================================================================
const ROVINE = {
  bordo: -0.6,
  cielo: { file: 'rovine_cielo.webp', rett: [0, -380, 1672, 941] },
  nuvole: { file: 'rovine_nuvole.webp', rett: [0, -160, 1672, 480] },
  montagna: { file: 'rovine_montagna.webp', maschere: 'rovine_maschere.webp', rett: [0, 10, 1672, 1000] },
  atlante: {
    file: 'rovine_vicino.webp', erba: 'rovine_vicino_erba.webp', W: 1152, H: 1000,
    sinistra: [-48, 48, 524, 723, 0, 0], destra: [1168, 12, 1736, 723, 580, 0],
    stendardoSx: [164, 228, 244, 496, 0, 720], stendardoDx: [1436, 246, 1514, 510, 90, 720],
    petalo: [0, 0, 64, 40, 200, 930], polvere: [0, 0, 32, 32, 280, 930],
    erbaSx: [0, 755, 350, 941, 340, 720], erbaDx: [1450, 785, 1672, 941, 700, 720],
  },
  pavimento: {
    striscia: { file: 'rovine_pav_dipinto.webp', r0: 716, r1: 941 }, mondo: { file: 'rovine_pav_mondo.webp', X: 10 },
    fughe: 'rovine_pav_fughe.webp', dettaglio: 'rovine_pav_dettaglio.webp', passoDettaglio: 1.5, forzaDettaglio: 0.5,
    yBordo: 722, zB: -0.6, zF: 5.2734, zBanda: 2.8133, rigaFine: 893, gradino: { altezza: 0.42 },
  },
};


function costruisciRovine(R) {
  const D = ROVINE;
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-rovine';
  const tempo = { value: 0 };

  // Luci per i lottatori: sole chiaro da sinistra e dall'alto (le facce delle rovine verso sinistra sono in luce),
  // cielo azzurro e il rimbalzo tiepido delle lastre.
  const sole = new THREE.DirectionalLight('#fff1dc', 2.4);
  sole.position.set(-9, 12, 8);
  sole.target.position.set(0, 1, 0);
  const emisfero = new THREE.HemisphereLight('#c2dcff', '#cdb9a6', 1.3);
  gruppo.add(sole, sole.target, emisfero);

  // 1) Fondale lontano in una draw call: cielo, nuvole che scorrono, la montagna a gradoni con le cascate che scorrono
  //    (schiuma e spruzzi alla base, la nebbia dipinta che respira) e la valle dei colonnati; un velo di nebbia più vicino.
  const alza = D.pavimento.yBordo - rigaPavimento(D.bordo);          // ~38 px: di tanto sale il bordo dipinto
  gruppo.add(creaFondale(R, {
    tempo, alza, base: D.pavimento.yBordo,
    strati: [
      { file: D.cielo.file, rett: D.cielo.rett, D: Infinity, bordi: [500, 700] },
      { file: D.nuvole.file, rett: D.nuvole.rett, D: Infinity, bordi: [1672, 1672], scorri: 1.2 },
      { file: D.montagna.file, maschera: D.montagna.maschere, rett: D.montagna.rett, D: 150, segui: 0.3, bordi: [420, 420],
        acqua: glslAcqua({ passo: 18, altezza: 990, vel: 1.25, fili: 0.12, schiuma: 0.3, gocce: 0.6, nebbia: 0.3 }) },
    ],
    extra: glslNebbia({ D: 60, colore: '#e4f2ff', fascia: [520, 700, 120, 120], forza: 0.22 }),
  }));
  // uccelli lontani sopra la valle
  gruppo.add(creaUccelli(R, { n: 9, centro: [4, 22, -85], largo: 110, alto: 16, misura: 1.25, colore: '#3f4f72', tempo, seme: 91 }));

  // 2) I due gruppi di archi sul bordo del pavimento. Sono carte piegate: l'arco grande sta sul bordo, il colonnato
  //    che si allontana va in fondo (si muove meno), così la profondità del dipinto resta anche con la camera spostata.
  const at = D.atlante;
  const sV = distanzaBordo(D.bordo, rigaPavimento(D.bordo));
  const tAtl = caricaTexture(R, at.file, { anisotropia: 8 });
  const tErba = caricaTexture(R, at.erba, { dati: true });
  const kSx = (gx) => liscio(270, 500, gx), kDx = (gx) => liscio(1335, 1180, gx);
  const alzaV = alzata(alza, D.pavimento.yBordo);
  const pezzi = [
    geometriaDipinto({ s: (gx) => sV * (1 + 0.85 * kSx(gx)), spost: alzaV, rett: at.sinistra.slice(0, 4), nx: 24, ny: 8, uvDi: uvAtlante(at, at.sinistra) }),
    geometriaDipinto({ s: (gx) => sV * (1 + 0.55 * kDx(gx)), spost: alzaV, rett: at.destra.slice(0, 4), nx: 24, ny: 8, uvDi: uvAtlante(at, at.destra) }),
  ];
  const vicino = new THREE.Mesh(R(unisciGeometrie(pezzi)), materiale(R, {
    frag: FRAG_VICINO, uniformi: { uMappa: { value: tAtl }, uErba: { value: tErba }, uTempo: tempo, uAtlW: { value: at.W } },
  }));
  vicino.name = 'vicino'; vicino.renderOrder = -50;
  quandoPronte(vicino, [tAtl, tErba]);
  gruppo.add(vicino);
  // 3) Gli stendardi rossi che ondeggiano.
  gruppo.add(creaStendardo(R, { nome: 'stendardo-sx', mappa: tAtl, at, pezzo: at.stendardoSx, s: sV, spost: alzaV, tempo, onda: [7, 12, 1.9, 4.6], attacco: [236, 260] }));
  gruppo.add(creaStendardo(R, { nome: 'stendardo-dx', mappa: tAtl, at, pezzo: at.stendardoDx, s: sV, spost: alzaV, tempo, onda: [7, 12, 1.7, 4.4], attacco: [256, 254], asse: -1 }));

  // 4) Pavimento 3D con il gradino davanti, come nel dipinto.
  gruppo.add(creaPavimento(R, D.pavimento));

  // 5) L'erba sfocata negli angoli in basso, in primo piano (davanti al gradino, a ~8 unità dalla camera di base).
  gruppo.add(creaPrimoPiano(R, { mappa: tAtl, at, pezzi: ['erbaSx', 'erbaDx'], s: 8, tempo }));

  // 6) Petali e polvere che volano nella luce.
  gruppo.add(creaVolanti(R, {
    nome: 'petali', mappa: tAtl, uvRett: uvPezzo(at, 'petalo'),
    n: 30, min: [-24, 0.4, -0.5], dim: [48, 7.5, 4.5], vento: 1.3, caduta: 0.35, misura: 0.085, seme: 57, tempo,
    tinte: ['#fff6d8', '#ffe27a', '#fffdf2', '#f7e7a6'],
  }));
  gruppo.add(creaVolanti(R, {
    nome: 'polvere', mappa: tAtl, uvRett: uvPezzo(at, 'polvere'),
    n: 40, min: [-20, 0.2, -0.5], dim: [40, 6, 5], vento: 0.35, caduta: -0.08, misura: 0.05, seme: 77, tempo,
    tinte: ['#fff8e6', '#ffeec2', '#ffffff'],
  }));

  // pronta: si risolve quando tutti i dipinti sono arrivati e i pezzi sono visibili (per miniatura()).
  // bordo: z del bordo dietro del pavimento (oltre c'è il vuoto dipinto: lì l'ombra di chi vola al K.O. va nascosta).
  const pronta = prontaArena(gruppo);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = D.bordo;
  return {
    gruppo, nebbia: null, sfondo: new THREE.Color('#6fb4ec'),     // solo finché i dipinti non sono arrivati
    aggiorna: (dt, t) => { tempo.value = t; },
    impatti: { seme: 7717, detriti: ['#dcd8d2', '#c3bfbd', '#ece9e3', '#a9b98a', '#c4372d', '#b5aaab'], polvere: ['#f2efe9', '#c7c2c6'] },
    pronta,
    bordo: D.bordo,
  };
}

// =============================================================================================
// Precaricamento: appena il modulo è importato si cominciano a scaricare i dipinti delle due arene (in parallelo ai
// lottatori), così le miniature della scelta arena e la prima lotta li trovano già pronti.
// =============================================================================================
function fileArena(D) {
  const f = [D.cielo.file, D.nuvole.file, D.atlante.file, D.atlante.erba, D.pavimento.striscia.file, D.pavimento.mondo.file, D.pavimento.fughe, D.pavimento.dettaglio];
  if (D.monti) f.push(D.monti.file);
  if (D.rupi) f.push(D.rupi.file, D.rupi.maschere);
  if (D.montagna) f.push(D.montagna.file, D.montagna.maschere);
  return f;
}
export function precaricaDipinti(ids = ['cascata', 'rovine']) {
  const tutte = { cascata: CASCATA, rovine: ROVINE };
  const lista = ids.flatMap((id) => (tutte[id] ? fileArena(tutte[id]) : []));
  return Promise.all(lista.map((f) => immagine(CARTELLA + f).promessa)).then(() => undefined);
}
// (al giro dopo, così una pagina di prova fa in tempo a cambiare la cartella con cartellaDipinti())
if (typeof document !== 'undefined') setTimeout(() => precaricaDipinti(), 0);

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
