// Arene di Voidrise per «Cieli in frantumi», rifatte: la Cascata e le Rovine con i DIPINTI VERI di Denis (i fondali
// del suo gioco Voidrise), che restano i protagonisti. Registra gli id 'cascata' e 'rovine' (nomi, colori e posto nel
// menu come le arene di prima).
//
// I dipinti si leggono così come sono, in sola lettura, dalla loro cartella (assets/arene_voidrise/*.webp: i livelli
// con la trasparenza preparati per le arene di prima); niente texture nuove. Tutto è tarato sulla camera di
// riferimento (quella delle miniature: z 14, y 3.5, fov 40, guarda (0, 2.5, 0)): da lì l'arena rifà il dipinto pixel per
// pixel; spostando la camera il dipinto diventa un luogo vero, con la sua profondità.
//
//  - Fondale lontano (una draw call): una cupola attorno alla camera; per ogni pixel lo shader porta la direzione di
//    vista nelle coordinate del dipinto. Ogni livello ha la sua distanza (parallasse); fuori dal quadro la proiezione
//    continua senza stirarsi e il dipinto prosegue ripiegando i suoi bordi. Dentro: l'acqua che scorre, schiuma,
//    goccioline, la nebbia dipinta che respira, le nuvole che scorrono, i raggi del sole da sinistra e (Cascata) un
//    arcobaleno leggero negli spruzzi. I livelli si compongono dal più vicino: dove quelli davanti sono pieni, quelli
//    dietro non si leggono (è il pezzo più caro della scena).
//  - Pezzi vicini «spessi» (colonna e lanterna; i due gruppi di archi): il pezzo del dipinto estruso lungo i raggi della
//    camera di riferimento, cercato nello shader lungo il raggio. Dalla camera di riferimento è identico al dipinto; di
//    lato e da vicino ha fianchi di pietra veri (nelle Rovine conci dipinti come le sue pietre, col muschio sopra),
//    i buchi di cielo segnati lasciano vedere il fondale e il quadro finisce a gradini, come un muro crollato.
//  - Pavimento 3D (y = 0): le lastre del dipinto proiettate e, fuori, lo stesso dipinto raddrizzato che continua;
//    fughe nette e grana della pietra da vicino; il bordo dietro spezzato con una cornice bassa di blocchi; (Cascata)
//    le ultime lastre bagnate dagli spruzzi, con pozze che riflettono la nebbia.
//  - Forme modellate ai lati, oltre la zona di lotta, col tratto e la luce del dipinto (la luce è fatta nello shader:
//    ombra blu-viola, luce calda, muschio a chiazze sulle facce in su): rocce bagnate col muschio e lastre sollevate
//    nella Cascata (sulle rocce la pennellata delle rupi dipinte, letta dalla texture del fondale); pilastri, archi
//    rotti, rocchi di colonna, muretti e blocchi caduti nelle Rovine (il muretto della giunzione, il rocchio caduto e i
//    capitelli: pietre squadrate e scheggiate con sulle facce le pietre dipinte dei suoi archi). Erba, felci, edera e
//    fiori che si piegano al vento.
//  - Cose che si muovono: stendardi rossi che ondeggiano, nebbia della gola che sale (veli), sbuffi di spruzzi,
//    goccioline al sole, foglie (Cascata) o petali e polvere nella luce (Rovine), rondini e uccelli lontani.
//
// Niente ombre in tempo reale né post-processing. Da sola (camera di base) la Cascata fa 16 draw call e ~60k
// triangoli, le Rovine 18 draw call e ~94k triangoli (più quelli del K.O. che aggiunge arene.js). Il tempo degli shader
// torna su sé stesso (PERIODO): dopo ore nessun salto.
//
// Le texture si caricano senza fermare creaArena: le Texture nascono subito e l'immagine arriva dopo; ogni pezzo
// resta nascosto finché le sue immagini non sono pronte (prima si vede il colore di sfondo). Il costruttore restituisce
// `pronta` (Promise), copiata anche in gruppo.userData.pronta, che si risolve quando tutti i dipinti sono caricati e i
// pezzi sono visibili (per miniatura()). I dipinti cominciano a scaricarsi appena il modulo è importato.
import { THREE, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
import { KIT_DIPINTI } from './kit_dipinti.js';

const { GLSL_RUMORE } = KIT;
const { texturaRumore, GLSL_FBM_T, GLSL_DITHER, geometriaMasso, unisciVertici } = KIT_DIPINTI;
const PI = Math.PI;

// ---------------------------------------------------------------------------------------------
// Tempo che torna su sé stesso: gli shader ricevono t % PERIODO e tutto quello che si muove ha un periodo che divide
// PERIODO (le pulsazioni sono multipli di 2π/PERIODO, le velocità percorrono un numero intero di celle o di giri),
// così dopo ore non c'è nessun salto e i numeri restano piccoli.
// ---------------------------------------------------------------------------------------------
const PERIODO = 2400;
const W1 = (2 * PI) / PERIODO;
const om = (w) => Math.max(1, Math.round(w / W1)) * W1;                                   // pulsazione arrotondata
const fw = (w) => om(w).toFixed(7);                                                          // ... come letterale GLSL
const fv = (v, L = 1) => ((Math.round((v * PERIODO) / L) * L) / PERIODO).toFixed(7);        // velocità: v·PERIODO multiplo di L
const nv = (v, L = 1) => (Math.round((v * PERIODO) / L) * L).toFixed(1);                   // ... e quante celle fa in un periodo
// qw: pulsazione arrotondata; qv: velocità che in un periodo fa un numero intero di giri di lunghezza L.
const GLSL_TEMPO = /* glsl */`
  float qw(float w) { return max(1.0, floor(w * ${(1 / W1).toFixed(5)} + 0.5)) * ${W1.toFixed(9)}; }
  float qv(float v, float L) { return floor(v * ${PERIODO.toFixed(1)} / L + 0.5) * L / ${PERIODO.toFixed(1)}; }`;
// Rumore liscio periodico (periodo «per» celle): per gli argomenti che scorrono col tempo. Richiede hash12 (GLSL_RUMORE).
const GLSL_RUMOREP = /* glsl */`
  float rumoreP(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, per), b = mod(i + 1.0, per);
    return mix(mix(hash12(a), hash12(vec2(b.x, a.y)), u.x), mix(hash12(vec2(a.x, b.y)), hash12(b), u.x), u.y);
  }`;

// Cartella dei dipinti, relativa a questo file (così la trovano anche le pagine di prova).
const CARTELLA = new URL('../assets/arene_voidrise/', import.meta.url).href;    // i dipinti di Denis: sola lettura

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
//            scorri (pixel al secondo verso destra), maschera (texture delle animazioni), acqua: GLSL (usa c, p, uv, t),
//            via: [[x0, y0, x1, y1, bordo?, 'sfoca'?], ...] (pixel della texture, nelle coordinate del dipinto, dove il
//            livello è vuoto, o sfocato) }]
// La prima è il cielo, opaco. extra: GLSL eseguito alla fine (nebbia procedurale ecc.), con accesso a col, d, cam.
const TE = THREE.MathUtils.degToRad(34);       // oltre questo angolo dal centro la proiezione diventa lineare
function creaFondale(R, { strati, tempo, extra = '', extraDich = '', alza = 0, base = 941, uniformi = {} }) {
  const unif = {
    uTempo: tempo,
    uC0: { value: RIF.pos.clone() }, uF: { value: RIF.f.clone() }, uR: { value: RIF.r.clone() }, uU: { value: RIF.u.clone() },
    ...uniformi,
  };
  const texture = [];
  const strato = [];
  let dich = '', corpo = '', pre = '';
  strati.forEach((st, i) => {
    // (il fondale si guarda quasi di fronte: il filtro anisotropo qui non si vede e costa, ~7% del fotogramma)
    const t = caricaTexture(R, st.file, { anisotropia: 1 });
    texture.push(t);
    unif['uT' + i] = { value: t };
    dich += `uniform sampler2D uT${i};\n`;
    if (st.maschera) {
      const m = caricaTexture(R, st.maschera, { dati: true, anisotropia: 1 });
      texture.push(m);
      unif['uM' + i] = { value: m };
      dich += `uniform sampler2D uM${i};\n`;
    }
    const [x0, y0, x1, y1] = st.rett.map((v) => v.toFixed(1));
    const [bs, bd] = (st.bordi ?? [0, 0]).map((v) => v.toFixed(1));
    // distanza del livello: fissa (D) oppure una funzione del punto del dipinto (prof: GLSL che usa pp e dà la distanza),
    // trovata con due giri a punto fisso: le parti vicine del livello scorrono più delle lontane (un telo elastico).
    let q = '';
    if (Number.isFinite(st.D) && !st.prof) {
      q = `vec3 e = ${(1 - (st.segui ?? 0)).toFixed(4)} * (cam - uC0); float b = dot(e, d); float cc = dot(e, e) - ${(st.D * st.D).toFixed(1)};
         vec3 q = e + (-b + sqrt(max(b * b - cc, 0.0))) * d;`;
    } else if (st.prof) {
      q = `vec3 e = ${(1 - (st.segui ?? 0)).toFixed(4)} * (cam - uC0); float b = dot(e, d); float ee = dot(e, e);
         float DD = ${st.D.toFixed(1)};
         vec3 q = e + (-b + sqrt(max(b * b - ee + DD * DD, 0.0))) * d;
         for (int k = 0; k < 2; k++) {
           vec2 pp = proietta(q); pp.y = rigaDipinto(pp.y);
           DD = ${st.prof};
           q = e + (-b + sqrt(max(b * b - ee + DD * DD, 0.0))) * d;
         }`;
    }
    // le nuvole scorrono e oltre i bordi si ripiegano: in un periodo fanno un numero intero di giri dello specchio
    const scorri = st.scorri ? ` - t * ${fv(st.scorri, 2 * (st.bordi?.[1] ?? RIF.W))}` : '';
    const sf = st.sfuma ? `c.a *= 1.0 - smoothstep(0.0, ${st.sfuma[0].toFixed(1)}, -px0) - smoothstep(0.0, ${st.sfuma[1].toFixed(1)}, px0 - ${RIF.W.toFixed(1)});` : '';
    // (le zone tolte hanno il bordo morbido: 24 pixel, o quanti ne dice il quinto numero; con 'sfoca' il livello lì
    // non si toglie ma si legge molto sfocato: i frammenti spariscono e il velo chiaro attorno resta com'è. Ogni zona è
    // un ovale che contiene il rettangolo dato (con le nuvole che scorrono, un rettangolo si vedrebbe passare nel cielo
    // aperto; un ovale morbido sembra uno sbuffo); ogni gruppo con lo stesso bordo è una distanza sola (la minima dagli
    // ovali) e un solo smoothstep; lo sfocato è la stessa lettura della texture con il livello di mipmap spostato)
    const distanzaVia = (lista, nome) => {
      const perBordo = new Map();
      for (const [a, b, c2, d2, f = 24] of lista) (perBordo.get(f) ?? perBordo.set(f, []).get(f)).push([a, b, c2, d2]);
      return [...perBordo].map(([f, rr], k) => `float ${nome}${k} = 1e5;\n      `
        + rr.map(([a, b, c2, d2]) => {
          const hx = (c2 - a) / 2 * 1.25, hy = (d2 - b) / 2 * 1.25, m = Math.min(hx, hy);
          return `${nome}${k} = min(${nome}${k}, (length((p - vec2(${((a + c2) / 2).toFixed(1)}, ${((b + d2) / 2).toFixed(1)})) * vec2(${(1 / hx).toFixed(5)}, ${(1 / hy).toFixed(5)})) - 1.0) * ${m.toFixed(1)});`;
        }).join('\n      ')
        + `\n      ${nome}${k} = 1.0 - smoothstep(0.0, ${f.toFixed(1)}, ${nome}${k});`).map((s, k) => ({ s, v: `${nome}${k}` }));
    };
    const tolti = distanzaVia((st.via ?? []).filter((r) => r[5] !== 'sfoca'), 'kt');
    const sfocati = distanzaVia((st.via ?? []).filter((r) => r[5] === 'sfoca'), 'ks');
    const ks = sfocati.length ? `${sfocati.map((x) => x.s).join('\n      ')}\n      float ks = ${sfocati.map((x) => x.v).join(' + ')};` : '';
    const via = tolti.map((x) => `${x.s}\n      c.a *= 1.0 - ${x.v};`).join('\n      ');
    // (il cielo e i livelli all'infinito si proiettano una volta sola per tutti: pInf)
    const proiezione = q ? `${q}\n      vec2 p = proietta(q);\n      p.y = rigaDipinto(p.y);` : 'vec2 p = pInf;';
    // I livelli si compongono dal più vicino al più lontano: T è quanto lascia passare ciò che sta davanti, e dove i
    // livelli davanti sono già pieni (T ~ 0) quelli dietro non si leggono nemmeno (stesso risultato, meno letture).
    // Le coordinate di tutti i livelli si calcolano prima, fuori dai rami: le letture dentro i rami scelgono la mipmap
    // con le derivate di coordinate valide su ogni scheda (e SwiftShader resta sulla lettura veloce, per gruppi di 4).
    pre += `
    vec2 p${i}, uv${i}; float px0${i};
    {
      ${proiezione}
      px0${i} = p.x;
      p.x = ripiega(p.x${scorri}, ${bs}, ${bd});
      p${i} = p;
      uv${i} = vec2((p.x - ${x0}) / (${x1} - ${x0}), 1.0 - (p.y - ${y0}) / (${y1} - ${y0}));
    }`;
    strato.push(`
    {
      vec2 p = p${i}, uv = uv${i}; float px0 = px0${i};
      vec4 c = texture2D(uT${i}, uv);
      ${ks}
      ${sfocati.length ? `if (ks > 0.002) c = mix(c, texture2D(uT${i}, uv, 4.0), ks);` : ''}
      ${sf}
      ${via}
      ${(st.acqua ?? '').replaceAll('{T}', 'uT' + i).replaceAll('{M}', 'uM' + i)}
      ${i === 0 ? 'col += T * c.rgb;' : 'col += T * c.a * c.rgb; T *= 1.0 - c.a;'}
    }`);
  });
  for (let i = 0; i < strato.length; i++) corpo = i === 0 ? strato[0] : `${strato[i]}\n    if (T > 0.003) {${corpo}\n    }`;
  corpo = pre + corpo;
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
      ${GLSL_TEMPO}
      ${GLSL_RUMOREP}
      ${extraDich}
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
        float T = 1.0;
        vec2 pInf = proietta(d);
        pInf.y = rigaDipinto(pInf.y);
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
// Il piano di sopra va dalla spezzata del bordo dietro (bordo: [[x, z], ...] da sinistra a destra) fino a zF; aBordo è
// quanto si è lontani dal bordo dietro (in z), per scurire e consumare le ultime lastre.
function geometriaPavimento(zB, zF, davanti, larghezza, gradino, bordo) {
  const pos = [], tipo = [], dist = [], idx = [];
  const quad = (a, b, c, d, t, da = [99, 99, 99, 99]) => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d); tipo.push(t, t, t, t); dist.push(...da);
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const X = larghezza / 2;
  const zFine = gradino ? zF : davanti;
  const linea = bordo ?? [[-X, zB], [X, zB]];
  for (let k = 0; k + 1 < linea.length; k++) {
    const [xa, za] = linea[k], [xb, zb] = linea[k + 1];
    quad([xa, 0, za], [xa, 0, zFine], [xb, 0, zFine], [xb, 0, zb], 0, [0, zFine - za, zFine - zb, 0]);
  }
  if (gradino) {
    const h = gradino.altezza;
    quad([-X, 0, zF], [-X, -h, zF], [X, -h, zF], [X, 0, zF], 1);
    quad([-X, -h, zF], [-X, -h, davanti], [X, -h, davanti], [X, -h, zF], 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1));
  g.setAttribute('aBordo', new THREE.Float32BufferAttribute(dist, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// Bordo dietro del pavimento: una spezzata che segue le lastre rotte (qualche pezzo caduto, qualcuno che sporge).
// profilo(x, z) può spostarla (le piazze ai lati delle Rovine vanno indietro).
function bordoSpezzato(seme, zB, { da = -40, a = 40, profilo = (x, z) => z } = {}) {
  const rnd = casuale(seme);
  const pts = [[-75, profilo(-75, zB)]];
  for (let x = da; x <= a; x += 0.3 + rnd() * 0.5) {
    let z = zB + (rnd() - 0.5) * 0.04;
    const r = rnd();
    if (r < 0.16) z += 0.05 + rnd() * 0.14;
    else if (r < 0.32) z -= 0.04 + rnd() * 0.1;
    pts.push([x, profilo(x, z)]);
  }
  pts.push([75, profilo(75, zB)]);
  return pts;
}
// Bordo rotto (quello che si vede dietro i lottatori): da «da» ad «a» una fila di celle grandi come lastre; ogni cella
// è una lastra intera (tipo 0), una lastra che manca (1: il bordo rientra, si vede il vuoto) o una che sporge sul vuoto
// (2). Fuori di lì il bordo spezzato di prima. Restituisce la spezzata (per il pavimento) e le celle [x0, x1, z, tipo]
// (per le lastre modellate che ci stanno sopra).
function bordoRotto(seme, zB, { da = -7, a = 7, profilo = (x, z) => z, manca = 0.2, sporge = 0.18, L = [0.55, 1.15], fondo = 0.42 } = {}) {
  const rnd = casuale(seme);
  const fuori = bordoSpezzato(seme + 1, zB, { profilo });
  const celle = [];
  let x = da, prec = 0;
  while (x < a - 0.25) {
    const Lc = Math.min(a - x, L[0] + rnd() * (L[1] - L[0]));
    const r = rnd();
    let tipo = r < manca ? 1 : r < manca + sporge ? 2 : 0;
    if (tipo !== 0 && tipo === prec) tipo = 0;
    const z = tipo === 1 ? zB + 0.18 + rnd() * (fondo - 0.18) : tipo === 2 ? zB - 0.12 - rnd() * 0.2 : zB + (rnd() - 0.5) * 0.07;
    celle.push([x, x + Lc, z, tipo]);
    prec = tipo;
    x += Lc;
  }
  const linea = fuori.filter(([px]) => px < da - 0.05);
  linea.push([da - 0.02, profilo(da, zB)]);
  for (const [x0, x1, z, tipo] of celle) {
    // gli angoli scheggiati: nessun taglio dritto
    const s = 0.05 + rnd() * 0.07;
    linea.push([x0 + 0.002, profilo(x0, tipo === 1 ? z - 0.07 : z + 0.05)]);
    linea.push([x0 + s, profilo(x0 + s, z)]);
    const xm = x0 + (x1 - x0) * (0.3 + rnd() * 0.4);
    linea.push([xm, profilo(xm, z + (rnd() - 0.5) * 0.06)]);
    linea.push([x1 - s, profilo(x1 - s, z + (rnd() - 0.5) * 0.03)]);
  }
  linea.push([a + 0.02, profilo(a, zB)]);
  linea.push(...fuori.filter(([px]) => px > a + 0.05));
  return { linea, celle };
}
// z del bordo alla x data (per mettere le cose sul bordo)
function zBordo(bordo, x) {
  for (let k = 0; k + 1 < bordo.length; k++) {
    const [xa, za] = bordo[k], [xb, zb] = bordo[k + 1];
    if (x >= xa && x <= xb) return za + ((zb - za) * (x - xa)) / Math.max(1e-6, xb - xa);
  }
  return bordo[bordo.length - 1][1];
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
      uTempo: def.tempo ?? { value: 0 }, tRumore: { value: texturaRumore() },
      ...(def.uniformi ?? {}),
    },
    vertexShader: /* glsl */`
      uniform mat4 uVP0;
      attribute float aTipo, aBordo;
      varying vec3 vW;
      varying vec4 vC0;
      varying float vTipo, vBordo;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vTipo = aTipo; vBordo = aBordo;
        vC0 = uVP0 * w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStriscia, uMondo, uFughe, uDett;
      uniform vec4 uRighe, uMondoR;
      uniform vec2 uStr, uDettR;
      uniform float uTempo;
      varying vec3 vW;
      varying vec4 vC0;
      varying float vTipo, vBordo;
      ${GLSL_FBM_T}
      ${def.extraDich ?? ''}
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
          // texture del mondo (il dipinto raddrizzato); davanti alla parte dipinta la fascia [zF - L, zF] continua a specchio.
          // Dietro il bordo dipinto (lastre che sporgono, le piazze laterali) le ultime lastre continuano a specchio e più in
          // là si passa alla fascia davanti, la più nitida.
          float zz = vW.z;
          float radente = 0.0;
          ${def.latiNitidi ? `
          // ai lati, fuori dal quadro, le ultime righe del dipinto raddrizzato sono stirate (righe dipinte lontane): lì e
          // dietro il bordo si passa piano alla fascia davanti, la più nitida, ripetuta a specchio
          float dietro = max(smoothstep(zB - 0.1, zB - 1.1, zz), smoothstep(8.6, 9.8, abs(vW.x)) * smoothstep(zB + 2.0, zB + 0.9, zz));
          // e guardato radente (le camere ai lati, vicine al bordo): una riga dipinta lontana copre tanti pixel e si stira
          // in strisce; anche lì la fascia davanti, e il dipinto proiettato si spegne
          radente = smoothstep(0.32, 0.12, fwidth(rp)) * smoothstep(zB + 2.0, zB + 0.9, zz) * step(0.5, vC0.w);
          dietro = max(dietro, radente);
          float zd = specchio(zz, zF - L, zF);
          if (zz > zF) zz = zd;
          else if (zz < zB) zz = specchio(zz, zB, zB + 1.4);` : `
          float dietro = 0.0;
          if (zz > zF) zz = specchio(zz, zF - L, zF);
          else if (zz < zB) {
            dietro = smoothstep(zB - 0.7, zB - 1.7, zz);
            zz = dietro < 0.5 ? specchio(zz, zB, zB + 1.4) : specchio(zz, zF - L, zF);
          }`}
          vec2 uvW = vec2((vW.x + X) / (2.0 * X), (zF - zz) / (zF - zB));
          col = texture2D(uMondo, uvW).rgb;
          vec2 uvD = uvW;
          float sfuma = 0.0;
          ${def.latiNitidi ? `
          if (dietro > 0.001) {
            uvD = vec2(uvW.x, (zF - zd) / (zF - zB));
            col = mix(col, texture2D(uMondo, uvD).rgb, dietro);
            sfuma = dietro;
          }` : ''}
          // quanti pixel del dipinto per pixel dello schermo (sotto 1 il dipinto è ingrandito); la media delle due
          // direzioni: guardato radente (le camere ai lati) il pavimento è ingrandito in una e rimpicciolito nell'altra, e
          // il contrasto e le fughe ridisegnate lì facevano strisce
          vec2 dw = fwidth(vW.xz);
          pp = sqrt(dw.x * 92.0 * dw.y * 40.0);
          if (vC0.w > 0.5) pp = sqrt(fwidth(u) * ${RIF.W.toFixed(1)} * fwidth(rp));
          // il dipinto proiettato dalla camera di riferimento, dove c'è (non dietro il suo bordo)
          if (vTipo < 0.5 && vC0.w > 0.5 && vW.z > zB - 0.02) {
            float w = smoothstep(0.0, 0.004, u) * (1.0 - smoothstep(0.996, 1.0, u)) * (1.0 - smoothstep(uRighe.w - 7.0, uRighe.w, rp))
                    * smoothstep(zB - 0.02, zB + 0.06, vW.z) * (1.0 - radente);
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
            float f = texture2D(uFughe, uvW).r;
            if (sfuma > 0.001) {
              sfoc = mix(sfoc, texture2D(uMondo, uvD, 2.0).rgb, sfuma);
              f = mix(f, texture2D(uFughe, uvD).r, sfuma);
            }
            col = max(col + (col - sfoc) * 0.8 * k, 0.0);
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
          if (vTipo < 0.5) {
            // le ultime lastre prima del vuoto: consumate, un poco più scure e con chiazze di muschio
            float eb = vBordo;
            float m = fbmT(vW.xz * vec2(1.3, 2.6)) * 0.65 + fbmT2(vW.xz * 4.1) * 0.35;
            float vicino = 1.0 - smoothstep(0.05, 0.5, eb + (m - 0.5) * 0.3);
            col *= 1.0 - 0.16 * vicino;
            float mu = smoothstep(0.58, 0.7, m) * (1.0 - smoothstep(0.1, 0.9, eb)) * ${(def.muschio ?? 0.5).toFixed(2)};
            col = mix(col, ${def.coloreMuschio ?? 'vec3(0.32, 0.42, 0.08)'} * (0.75 + 0.5 * fbmT2(vW.xz * 9.0)), mu);
          }
          ${def.extra ?? ''}
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mat.extensions.derivatives = true;
  const geo = R(geometriaPavimento(zB, zF, def.davanti ?? 34, def.larghezza ?? 150, def.gradino, def.bordo));
  const m = new THREE.Mesh(geo, mat);
  m.name = 'pavimento';
  m.renderOrder = -100;
  quandoPronte(m, [striscia, mondo, fughe, dett, ...(def.texture ?? [])]);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Foglie (o petali) che volano: una InstancedMesh, tutto il moto nello shader
// ---------------------------------------------------------------------------------------------
// terra: le foglie stanno sulle lastre e il vento le trascina (a raffiche: scivolano, girano su sé stesse, ogni tanto
// un saltello); viste di taglio sono schiacciate, quando saltano si raddrizzano.
function creaVolanti(R, { mappa, uvRett, n, min, dim, vento, caduta, misura, seme = 7, tinte = null, tempo, nome = 'foglie', terra = false }) {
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
    defines: terra ? { TERRA: 1 } : {},
    vertexShader: /* glsl */`
      uniform float uTempo;
      uniform vec3 uMin, uDim, uMoto;
      attribute vec4 aSeme;
      attribute vec3 aTinta;
      varying vec2 vUv;
      varying vec3 vTinta;
      varying float vAlfa;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv; vTinta = aTinta;
        float t = uTempo, f = aSeme.w * 6.2832;
        vec3 c = uMin + aSeme.xyz * uDim;
        float vx = qv(uMoto.x * (0.65 + 0.7 * aSeme.w), uDim.x);
        #ifdef TERRA
        // a raffiche: la velocità va da un quinto a quasi il doppio, mai all'indietro
        float wr = qw(0.33 + 0.25 * aSeme.y);
        float x = mod(c.x - uMin.x + t * vx + sin(t * wr + f) * 0.8 * vx / wr, uDim.x);
        float salto = pow(max(0.0, sin(t * qw(0.55 + 0.6 * aSeme.z) + f * 3.0)), 8.0);
        float spinta = 0.6 + 0.8 * cos(t * wr + f);
        vec3 p = vec3(uMin.x + x, uMin.y + uMoto.z * 0.2 + salto * 0.2 * (0.5 + aSeme.x), c.z + sin(t * ${fw(0.4)} + f) * 0.15);
        vAlfa = smoothstep(0.0, 0.06, x / uDim.x) * (1.0 - smoothstep(0.94, 1.0, x / uDim.x));
        float a = x * (0.9 + 1.4 * aSeme.z) / uMoto.z * 0.12 + f;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (position.xy * uMoto.z);
        q.y *= mix(0.3, 1.0, salto) * (0.8 + 0.2 * spinta);
        #else
        float vy = qv(uMoto.y * (0.6 + 0.8 * aSeme.y), uDim.y);
        float x = mod(c.x - uMin.x + t * vx, uDim.x);
        float y = mod(c.y - uMin.y - t * vy + sin(t * ${fw(0.7)} + f) * 0.8, uDim.y);
        vAlfa = smoothstep(0.0, 0.08, x / uDim.x) * (1.0 - smoothstep(0.92, 1.0, x / uDim.x))
              * smoothstep(0.0, 0.1, y / uDim.y) * (1.0 - smoothstep(0.9, 1.0, y / uDim.y));
        vec3 p = vec3(uMin.x + x, uMin.y + y, c.z + sin(t * ${fw(0.5)} + f * 1.3) * 0.6);
        p.x += sin(t * ${fw(1.3)} + f) * 0.35;
        // la foglia gira su sé stessa e si rovescia
        float a = t * qw(1.2 + 2.2 * aSeme.z) + f;
        float giro = cos(t * qw(0.9 + 1.6 * aSeme.x) + f * 2.0);
        vec2 q = position.xy * uMoto.z;
        q.x *= max(0.12, abs(giro));
        q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        #endif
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
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        float t = uTempo;
        // volano in uno stormo largo: ognuno sul suo giro lento, con un po' di su e giù
        float v = qw(0.035 + 0.025 * aSeme.z);
        float a = aSeme.x * 6.2832 + t * v * (aSeme.w > 0.5 ? 1.0 : -1.0);
        vec3 p = uCentro + vec3(sin(a) * uDim.x * 0.5 * (0.6 + 0.4 * aSeme.y), (aSeme.y - 0.5) * uDim.y + sin(t * ${fw(0.7)} + aSeme.z * 9.0) * 1.2, cos(a) * 12.0);
        vBatti = sin(t * qw(7.0 + 3.0 * aSeme.z) + aSeme.x * 20.0);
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
// Forme modellate: tante forme unite in poche geometrie (rocce, blocchi, lastre, erba, felci, edera, fiori)
// =============================================================================================
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _m4 = new THREE.Matrix4(), _m3 = new THREE.Matrix3(), _qt = new THREE.Quaternion(), _eu = new THREE.Euler(), _sc = new THREE.Vector3();
const _col = new THREE.Color();
const lin = (h, k = 1) => { _col.set(h); return [_col.r * k, _col.g * k, _col.b * k]; };      // colore lineare
const misto = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const per = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function matrice(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_sc.set(x, y, z).clone(), _qt.setFromEuler(_eu.set(rx, ry, rz, 'YXZ')).clone(), new THREE.Vector3(sx, sy, sz));
}

// Geometria unica: posizione, normale, colore (aColore, lineare) e quattro numeri per vertice (aDati) che il materiale
// legge a modo suo (pietra: incavo, muschio, bagnato, seme; verde: peso del vento, fase, altezza, tipo). Le pietre
// dipinte (aDati.w da 5) hanno anche aUV: il punto del dipinto (uv dell'atlante) che va su quel vertice.
const UV0 = [0, 0];
class Insieme {
  constructor() { this.p = []; this.n = []; this.c = []; this.d = []; this.u = []; this.i = []; this.conUV = false; }
  get conta() { return this.p.length / 3; }
  vertice(x, y, z, nx, ny, nz, c, d, u = UV0) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.d.push(d[0], d[1], d[2], d[3]); this.u.push(u[0], u[1]);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // conUV: la geometria porta in 'uv' i punti del dipinto (vedi dipingiPietra)
  aggiungi(geo, m, colore, dati = [0, 0, 0, 0], conUV = false) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = conUV ? geo.attributes.uv : null;
    if (U) this.conUV = true;
    const base = this.conta;
    _m3.getNormalMatrix(m);
    const inv = m.determinant() < 0;
    const loc = new THREE.Vector3(), w = new THREE.Vector3(), nn = new THREE.Vector3();
    const uv = [0, 0];
    for (let k = 0; k < P.count; k++) {
      loc.fromBufferAttribute(P, k);
      w.copy(loc).applyMatrix4(m);
      nn.fromBufferAttribute(N, k).applyMatrix3(_m3).normalize();
      const c = typeof colore === 'function' ? colore(w, nn, loc, k) : colore;
      const d = typeof dati === 'function' ? dati(w, nn, loc, k) : dati;
      if (U) { uv[0] = U.getX(k); uv[1] = U.getY(k); }
      this.vertice(w.x, w.y, w.z, nn.x, nn.y, nn.z, c, d, U ? uv : UV0);
    }
    const idx = geo.index ? geo.index.array : null;
    const n = idx ? idx.length : P.count;
    for (let k = 0; k < n; k += 3) {
      const a = base + (idx ? idx[k] : k), b = base + (idx ? idx[k + 1] : k + 1), c = base + (idx ? idx[k + 2] : k + 2);
      if (inv) this.tri(a, c, b); else this.tri(a, b, c);
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aColore', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aDati', new THREE.Float32BufferAttribute(this.d, 4));
    if (this.conUV) g.setAttribute('aUV', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.conta > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// Blocco di pietra squadrato (centro nell'origine): spigoli smussati, schegge sugli angoli, facce appena mosse.
// piatto: le facce a piani (normali di ogni triangolo, come i tasselli delle pietre dipinte) invece che lisce: un blocco
// piccolo con le normali lisce sembra un cuscino.
function geoBlocco(w, h, d, seme, { smusso = 0.05, schegge = 2, ruvido = 0.012, passo = 0.2, piatto = false, maxSeg = 6 } = {}) {
  const rnd = casuale(seme * 7 + 3);
  const seg = (L) => Math.max(1, Math.min(maxSeg, Math.round(L / passo)));
  const scatola = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)).toNonIndexed();
  const g = piatto ? scatola : unisciVertici(scatola);
  const p = g.attributes.position;
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const r = Math.min(smusso, hx * 0.45, hy * 0.45, hz * 0.45);
  const tagli = [];
  for (let k = 0; k < schegge; k++) {
    const sx = rnd() < 0.5 ? -1 : 1, sy = rnd() < 0.65 ? 1 : -1, sz = rnd() < 0.5 ? -1 : 1;
    const nrm = new THREE.Vector3(sx * (0.3 + rnd()), sy * (0.3 + rnd()), sz * (0.3 + rnd())).normalize();
    tagli.push([nrm, new THREE.Vector3(sx * hx, sy * hy, sz * hz).dot(nrm) - (0.06 + rnd() * 0.2) * Math.min(w, h, d)]);
  }
  const f1 = rnd() * 10, f2 = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    _q.set(Math.max(-hx + r, Math.min(hx - r, _p.x)), Math.max(-hy + r, Math.min(hy - r, _p.y)), Math.max(-hz + r, Math.min(hz - r, _p.z)));
    _d.subVectors(_p, _q);
    const L = _d.length();
    if (L > 1e-6) _p.copy(_q).addScaledVector(_d, r / L);
    for (const [nrm, dm] of tagli) { const e = _p.dot(nrm) - dm; if (e > 0) _p.addScaledVector(nrm, -e); }
    const k = ruvido * (Math.sin(_p.x * 7.1 + f1) * Math.sin(_p.z * 6.3 + f2) + 0.7 * Math.sin(_p.y * 9.7 + _p.x * 4.3 + f1) + 0.4 * Math.sin((_p.x + _p.z) * 17 + f2));
    const ax = Math.abs(_p.x / hx) ** 6, ay = Math.abs(_p.y / hy) ** 6, az = Math.abs(_p.z / hz) ** 6, s = ax + ay + az + 1e-6;
    p.setXYZ(i, _p.x + Math.sign(_p.x) * (ax / s) * k, _p.y + Math.sign(_p.y) * (ay / s) * k, _p.z + Math.sign(_p.z) * (az / s) * k);
  }
  g.computeVertexNormals();
  return g;
}

// Pietra squadrata come i conci dipinti delle Rovine (centro nell'origine). Non è una scatola perfetta: gli angoli
// appena spostati (facce piane ma non parallele, il blocco un poco storto), gli spigoli consumati a tratti (lo smusso
// cambia lungo lo spigolo: a volte quasi sparisce, a volte morde) e qualche scheggia vera sugli angoli. Le righe di
// vertici vicino agli spigoli sono strette: lo smusso è un filo e la faccia resta un piano fino al bordo (niente
// cuscini); le normali sono quelle dei triangoli, così le schegge restano nette.
// In 'uv' il punto sulla faccia (0..1, vista da fuori: u verso destra, v verso l'alto; la cima vista dal davanti) e in
// userData.faccia la faccia di ogni vertice (0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z): li usa dipingiPietra.
function geoPietra(w, h, d, seme, { consumo = 0.012, schegge = 2, morso = [0.03, 0.075], passo = 0.085, maxSeg = 10, storto = 0.012 } = {}) {
  const rnd = casuale(seme * 11 + 5);
  const H = [w / 2, h / 2, d / 2];
  const nS = [w, h, d].map((L) => Math.max(3, Math.min(maxSeg, Math.round(L / passo))));
  const g = new THREE.BoxGeometry(w, h, d, nS[0], nS[1], nS[2]).toNonIndexed();
  const P = g.attributes.position, U = g.attributes.uv;
  const faccia = new Int8Array(P.count);
  for (const gr of g.groups) faccia.fill(gr.materialIndex, gr.start, gr.start + gr.count);
  // la prima riga di vertici a un filo dallo spigolo, le altre distribuite nel mezzo
  const stringi = (v, k) => {
    const D = (2 * H[k]) / nS[k], dl = Math.min(0.014, D * 0.3), a = Math.abs(v);
    return a >= H[k] - D - 1e-6 ? Math.sign(v) * (H[k] - (H[k] - a) * (dl / D)) : v * ((H[k] - dl) / (H[k] - D));
  };
  // gli spigoli: lungo ognuno lo smusso cambia (due onde) e a tratti un morso
  const spigoli = [];
  for (const [ia, ib, ic] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) {
    for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const f = 7 + rnd() * 9, ph = rnd() * 6.3, morsi = [];
      const nm = rnd() < 0.45 ? 1 + Math.floor(rnd() * 2) : 0;
      for (let k = 0; k < nm; k++) morsi.push([(rnd() * 2 - 1) * H[ic] * 0.85, 0.03 + rnd() * 0.07, morso[0] + rnd() * (morso[1] - morso[0])]);
      // (gli spigoli di sopra più consumati: è da lì che la pietra si rompe)
      const k0 = consumo * ((ia === 1 && sa > 0) || (ib === 1 && sb > 0) ? 1.3 : 0.8);
      spigoli.push({ ia, ib, ic, sa, sb, f, ph, morsi, k0 });
    }
  }
  const tagli = [];
  for (let k = 0; k < schegge; k++) {
    const sx = rnd() < 0.5 ? -1 : 1, sy = rnd() < 0.68 ? 1 : -1, sz = rnd() < 0.55 ? 1 : -1;
    const nrm = new THREE.Vector3(sx * (0.35 + rnd()), sy * (0.35 + rnd()), sz * (0.35 + rnd())).normalize();
    const prof = (morso[0] + rnd() * (morso[1] - morso[0]) * 1.4) * Math.min(1, 6 * Math.min(w, h, d));
    tagli.push([nrm, new THREE.Vector3(sx * H[0], sy * H[1], sz * H[2]).dot(nrm) - prof]);
  }
  const ang = Array.from({ length: 8 }, () => [(rnd() - 0.5) * 2 * storto, (rnd() - 0.5) * 2 * storto, (rnd() - 0.5) * 2 * storto]);
  const fr = rnd() * 10;
  const q = [0, 0, 0], uv = [0, 0];
  for (let i = 0; i < P.count; i++) {
    q[0] = stringi(P.getX(i), 0); q[1] = stringi(P.getY(i), 1); q[2] = stringi(P.getZ(i), 2);
    // il punto sulla faccia (prima di consumarla)
    const [x, y, z] = q, fc = faccia[i];
    if (fc === 0) { uv[0] = (H[2] - z) / d; uv[1] = (y + H[1]) / h; }
    else if (fc === 1) { uv[0] = (z + H[2]) / d; uv[1] = (y + H[1]) / h; }
    else if (fc === 2) { uv[0] = (x + H[0]) / w; uv[1] = (H[2] - z) / d; }
    else if (fc === 3) { uv[0] = (x + H[0]) / w; uv[1] = (z + H[2]) / d; }
    else if (fc === 4) { uv[0] = (x + H[0]) / w; uv[1] = (y + H[1]) / h; }
    else { uv[0] = (H[0] - x) / w; uv[1] = (y + H[1]) / h; }
    U.setXY(i, uv[0], uv[1]);
    // spigoli consumati: il piano a 45° tra le due facce, più o meno dentro lungo lo spigolo
    for (const e of spigoli) {
      const t = q[e.ic];
      let dep = e.k0 * Math.max(0, 0.55 + 0.45 * Math.sin(e.f * t + e.ph) + 0.35 * Math.sin(2.3 * e.f * t + 2 * e.ph));
      for (const [t0, wm, pm] of e.morsi) dep += pm * Math.exp(-(((t - t0) / wm) ** 2));
      const eo = (e.sa * q[e.ia] - H[e.ia] + e.sb * q[e.ib] - H[e.ib]) / Math.SQRT2 + dep;
      if (eo > 0) { q[e.ia] -= (e.sa * eo) / Math.SQRT2; q[e.ib] -= (e.sb * eo) / Math.SQRT2; }
    }
    _p.set(q[0], q[1], q[2]);
    for (const [nrm, dm] of tagli) { const e = _p.dot(nrm) - dm; if (e > 0) _p.addScaledVector(nrm, -e); }
    // gli angoli spostati (interpolati dentro il blocco: le facce restano piane)
    const tx = (_p.x / H[0] + 1) / 2, ty = (_p.y / H[1] + 1) / 2, tz = (_p.z / H[2] + 1) / 2;
    let ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < 8; c++) {
      const kw = (c & 1 ? tx : 1 - tx) * (c & 2 ? ty : 1 - ty) * (c & 4 ? tz : 1 - tz);
      ox += kw * ang[c][0]; oy += kw * ang[c][1]; oz += kw * ang[c][2];
    }
    // e la superficie appena mossa (solo dalla posizione: i vertici in comune tra due facce restano insieme)
    const ond = 0.0025 * (Math.sin(_p.x * 9.1 + fr) * Math.sin(_p.z * 8.3 + _p.y * 5.1) + 0.6 * Math.sin((_p.x - _p.y + _p.z) * 17.0 + fr));
    const L = _p.length() || 1;
    P.setXYZ(i, _p.x + ox + (_p.x / L) * ond, _p.y + oy + (_p.y / L) * ond, _p.z + oz + (_p.z / L) * ond);
  }
  g.computeVertexNormals();
  g.userData.faccia = faccia;
  return g;
}
// I conci dipinti da Denis (pixel dell'atlante rovine_vicino.webp, sola lettura): facce di pietra al sole (crema, con
// le macchie blu e i puntini scuri del dipinto), facce in ombra o a macchie (ombra), e le più chiare per le cime.
const CONCI_ROVINE = {
  W: 1152, H: 1000,
  crema: [[103, 553, 136, 580], [124, 592, 156, 608], [178, 600, 203, 616], [156, 624, 200, 639], [943, 546, 983, 565], [985, 689, 1028, 704], [200, 440, 227, 462]],
  ombra: [[924, 577, 956, 626], [1006, 566, 1044, 610], [995, 638, 1040, 660], [1003, 547, 1043, 561]],
  cima: [[122, 432, 140, 450], [200, 440, 227, 462], [943, 546, 983, 565], [178, 600, 203, 616], [124, 592, 156, 608]],
};
// Su ogni faccia di una pietra (geoPietra) un concio dipinto: un rettangolo dell'atlante stirato sulla faccia (tra
// tre a caso quello con le proporzioni più vicine), a volte specchiato; per lo più al sole, qualcuno in ombra.
function dipingiPietra(geo, rnd, C, { dim, ombra = 0.22 }) {
  const fc = geo.userData.faccia, U = geo.attributes.uv;
  const [w, h, d] = dim;
  const lati = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const scelte = lati.map(([a, b], k) => {
    const lista = k === 2 ? C.cima : rnd() < ombra ? C.ombra : C.crema;
    let r = lista[0], e = 1e9;
    for (let j = 0; j < 3; j++) {
      const c = lista[Math.floor(rnd() * lista.length)];
      const err = Math.abs(Math.log((c[2] - c[0]) / (c[3] - c[1]) / (a / b)));
      if (err < e) { e = err; r = c; }
    }
    return [r, rnd() < 0.5];
  });
  for (let k = 0; k < U.count; k++) {
    const [r, sp] = scelte[fc[k]];
    const u = sp ? 1 - U.getX(k) : U.getX(k), v = U.getY(k);
    U.setXY(k, (r[0] + 0.5 + u * (r[2] - r[0] - 1)) / C.W, 1 - (r[1] + 0.5 + (1 - v) * (r[3] - r[1] - 1)) / C.H);
  }
  return geo;
}
// La pietra dipinta su un rocchio (asse y, base in 0, alto h): sul fianco un concio ripetuto avanti e indietro attorno
// al tondo (alla scala del dipinto, ~90 pixel al metro), sulle due facce piane un concio intero. Ogni triangolo prende
// le sue coordinate da solo (la geometria diventa non indicizzata): niente strisce dove il giro si chiude.
function dipingiRocchio(geo, r, h, rnd, C) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const P = g.attributes.position;
  const uv = new Float32Array(P.count * 2);
  const fianco = C.crema[Math.floor(rnd() * C.crema.length)], facce = [0, 1].map(() => C.crema[Math.floor(rnd() * C.crema.length)]);
  const K = 90, wf = (fianco[2] - fianco[0] - 1) / K, hf = (fianco[3] - fianco[1] - 1) / K;
  const tri = (x) => { const m = ((x % 2) + 2) % 2; return 1 - Math.abs(m - 1); };
  const ph = rnd() * 2;
  for (let t = 0; t < P.count; t += 3) {
    _a.fromBufferAttribute(P, t); _b.fromBufferAttribute(P, t + 1); _q.fromBufferAttribute(P, t + 2);
    _n.subVectors(_b, _a).cross(_d.subVectors(_q, _a)).normalize();
    const a0 = Math.atan2(_a.z, _a.x);
    for (let j = 0; j < 3; j++) {
      _p.fromBufferAttribute(P, t + j);
      let u, v, rr;
      if (Math.abs(_n.y) > 0.6) {
        rr = facce[_p.y > h / 2 ? 1 : 0];
        u = 0.5 + _p.x / (2 * r); v = 0.5 + _p.z / (2 * r);
      } else {
        rr = fianco;
        let an = Math.atan2(_p.z, _p.x);
        an = a0 + Math.atan2(Math.sin(an - a0), Math.cos(an - a0));
        u = tri((an * r) / wf + ph); v = tri(_p.y / hf);
      }
      uv[(t + j) * 2] = (rr[0] + 0.5 + u * (rr[2] - rr[0] - 1)) / C.W;
      uv[(t + j) * 2 + 1] = 1 - (rr[1] + 0.5 + (1 - v) * (rr[3] - rr[1] - 1)) / C.H;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Lastra rotta (sta su y = 0, spessore verso l'alto): un rettangolo con gli angoli scheggiati e qualche dente sui lati.
function geoLastra(w, d, spess, seme) {
  const rnd = casuale(seme * 13 + 5);
  const ang = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const [x, z] = ang[k], [xn, zn] = ang[(k + 1) % 4], [xp, zp] = ang[(k + 3) % 4];
    if (rnd() < 0.55) {
      const c = (0.08 + rnd() * 0.24) * Math.min(w, d);
      pts.push([x + Math.sign(xp - x) * c, z + Math.sign(zp - z) * c]);
      pts.push([x + Math.sign(xn - x) * c, z + Math.sign(zn - z) * c]);
    } else pts.push([x, z]);
    if (rnd() < 0.4) {
      const t = 0.3 + rnd() * 0.4, j = (rnd() - 0.3) * 0.14 * Math.min(w, d);
      const ex = xn - x, ez = zn - z, L = Math.hypot(ex, ez);
      pts.push([x + ex * t + (ez / L) * j, z + ez * t - (ex / L) * j]);
    }
  }
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: spess * 0.7, bevelEnabled: true, bevelThickness: spess * 0.15, bevelSize: Math.min(w, d) * 0.035, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(-PI / 2);
  g.translate(0, spess * 0.15, 0);
  return g;
}

// Masso: quello del kit (palla tagliata da piani, normali lisce), con il seme e il dettaglio scelti.
const CACHE_MASSI = new Map();
function geoMasso(seme, dettaglio = 2, schiaccia = 0.62, tagli = 11) {
  const k = `${seme}|${dettaglio}|${schiaccia}|${tagli}`;
  if (!CACHE_MASSI.has(k)) CACHE_MASSI.set(k, geometriaMasso(seme, dettaglio, schiaccia, tagli));
  return CACHE_MASSI.get(k);
}

// --- vegetazione (aDati: x peso del vento, y fase, z altezza, w tipo) ---
// Ciuffo d'erba: lame strette che salgono e si piegano in fuori, scure alla base e chiare in punta; qualche lama può
// finire con un fiorellino.
function ciuffo(ins, rnd, x, y, z, { n = 9, alto = 0.35, largo = 0.03, apertura = 0.55, base, punta, dir = null, fiori = 0, fiore = null }) {
  for (let k = 0; k < n; k++) {
    const a = dir !== null ? dir + (rnd() - 0.5) * 2.4 : rnd() * 2 * PI;
    const r0 = rnd() * 0.05 * Math.min(2, alto / 0.3);
    const bx = x + Math.cos(a) * r0, bz = z + Math.sin(a) * r0;
    const h = alto * (0.5 + 0.65 * rnd());
    const pg = apertura * (0.3 + 0.8 * rnd());
    const ca = Math.cos(a), sa = Math.sin(a);
    const w = largo * (0.7 + 0.6 * rnd());
    const fase = rnd();
    const seg = 4, ids = [];
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      const px = bx + ca * pg * h * t * t, py = y + h * t * (1 - 0.35 * pg * t), pz = bz + sa * pg * h * t * t;
      const tx = ca * pg * h * 2 * t, ty = h * (1 - 0.7 * pg * t), tz = sa * pg * h * 2 * t;
      const sx = -sa, sz = ca;
      let nx = -sz * ty, ny = sz * tx - sx * tz, nz = sx * ty;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const ww = w * 0.5 * (1 - t) ** 0.85;
      const c = misto(base, punta, t ** 0.8);
      const d = [t ** 1.5, fase, h, 0];
      ids.push(ins.vertice(px - sx * ww, py, pz - sz * ww, nx, ny, nz, c, d), ins.vertice(px + sx * ww, py, pz + sz * ww, nx, ny, nz, c, d));
      if (j === seg && fiore && rnd() < fiori) stella(ins, rnd, px, py + 0.01, pz, fiore, [1, fase, h, 3]);
    }
    for (let j = 0; j < seg; j++) { const a0 = ids[2 * j], a1 = ids[2 * j + 1], b0 = ids[2 * j + 2], b1 = ids[2 * j + 3]; ins.tri(a0, a1, b0); ins.tri(a1, b1, b0); }
  }
}
// Fiorellino: cinque petali a stella, rivolto in su (un poco verso la camera).
function stella(ins, rnd, x, y, z, { r = 0.035, colore, centro }, d) {
  _n.set((rnd() - 0.5) * 0.6, 1, 0.35 + rnd() * 0.4).normalize();
  _a.set(1, 0, 0).addScaledVector(_n, -_n.x).normalize();
  _b.crossVectors(_n, _a);
  const c0 = ins.vertice(x, y, z, _n.x, _n.y, _n.z, centro, d);
  const giro = rnd() * PI;
  const anello = [];
  for (let k = 0; k < 10; k++) {
    const a = giro + (k / 10) * 2 * PI, rr = k % 2 ? r * 0.38 : r * (0.85 + rnd() * 0.3);
    anello.push(ins.vertice(x + (_a.x * Math.cos(a) + _b.x * Math.sin(a)) * rr, y + (_a.y * Math.cos(a) + _b.y * Math.sin(a)) * rr, z + (_a.z * Math.cos(a) + _b.z * Math.sin(a)) * rr, _n.x, _n.y, _n.z, colore, d));
  }
  for (let k = 0; k < 10; k++) ins.tri(c0, anello[k], anello[(k + 1) % 10]);
}
// Felce: fronde che salgono e ricadono ad arco, con le foglioline a rombo ai due lati (più piccole verso la punta).
function felce(ins, rnd, x, y, z, { fronde = 7, lung = 0.8, scuro, chiaro, dir = null, apri = 1 }) {
  for (let f = 0; f < fronde; f++) {
    const a = dir !== null ? dir + (rnd() - 0.5) * 2.6 : (f / fronde) * 2 * PI + rnd() * 0.6;
    const L = lung * (0.65 + 0.5 * rnd());
    const el0 = (0.7 + rnd() * 0.55) * apri, el1 = -0.3 - rnd() * 0.35;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nSeg = 9, pts = [];
    let px = x, py = y, pz = z;
    for (let j = 0; j <= nSeg; j++) {
      const t = j / nSeg;
      pts.push([px, py, pz, t]);
      const el = el0 + (el1 - el0) * t, ds = L / nSeg;
      px += Math.cos(el) * ca * ds; py += Math.sin(el) * ds; pz += Math.cos(el) * sa * ds;
    }
    const fase = rnd();
    for (let j = 1; j < nSeg; j++) {
      const [qx, qy, qz, t] = pts[j], [rx, ry, rz] = pts[j + 1];
      let tx = rx - qx, ty = ry - qy, tz = rz - qz; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const lp = L * 0.21 * Math.sin(PI * (0.12 + 0.88 * t)) ** 0.7 * (1.05 - 0.55 * t);
      for (const lato of [-1, 1]) {
        const ex = -sa * lato, ez = ca * lato;
        _n.set(ex * 0.3, 1, ez * 0.3).normalize();
        const dd = [0.25 + 0.75 * t, fase, L, 1];
        const cs = misto(scuro, chiaro, 0.25 + 0.5 * t), cc = misto(scuro, chiaro, 0.6 + 0.4 * t);
        const q0 = ins.vertice(qx, qy, qz, _n.x, _n.y, _n.z, misto(scuro, chiaro, 0.15), dd);
        const m1 = ins.vertice(qx + ex * lp * 0.45 + tx * lp * 0.2, qy + ty * lp * 0.2 - lp * 0.05, qz + ez * lp * 0.45 + tz * lp * 0.2, _n.x, _n.y, _n.z, cs, dd);
        const pu = ins.vertice(qx + ex * lp + tx * lp * 0.35, qy + ty * lp * 0.35 - lp * 0.3, qz + ez * lp + tz * lp * 0.35, _n.x, _n.y, _n.z, cc, dd);
        const m2 = ins.vertice(qx + ex * lp * 0.5 - tx * lp * 0.08, qy - ty * lp * 0.08 - lp * 0.12, qz + ez * lp * 0.5 - tz * lp * 0.08, _n.x, _n.y, _n.z, cs, dd);
        ins.tri(q0, m1, pu); ins.tri(q0, pu, m2);
      }
    }
  }
}
// Edera che pende da un bordo: fili che scendono con le foglie a rombo, appena staccate dalla superficie.
// o: punto di partenza (in alto a sinistra); dx: lungo il bordo; giu: in giù lungo la superficie; fuori: la normale.
// pende: per i fili che pendono liberi, quanto la punta si muove col vento (0: quasi fermi, attaccati al muro).
function edera(ins, rnd, o, dx, giu, fuori, { largo, lungo, fitta = 1, foglia = 0.07, colori, pende = 0 }) {
  const nFili = Math.max(1, Math.round(largo * 8 * fitta));
  const v = new THREE.Vector3(), aa = new THREE.Vector3(), bb = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let f = 0; f < nFili; f++) {
    let u = rnd() * largo;
    const L = lungo * (0.2 + 0.8 * rnd() ** 0.8);
    const fase = rnd();
    for (let s = 0; s < L; s += foglia * (0.5 + 0.35 * rnd())) {
      u += (rnd() - 0.5) * foglia * 0.7;
      const st = 0.01 + rnd() * 0.035;
      v.copy(o).addScaledVector(dx, u).addScaledVector(giu, s).addScaledVector(fuori, st);
      const sz = foglia * (0.7 + 0.55 * rnd()) * (1 - 0.3 * (s / L));
      nn.copy(fuori).add(_n.set((rnd() - 0.5) * 0.9, 0.3 + (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.9)).normalize();
      aa.copy(giu).addScaledVector(nn, -giu.dot(nn)).normalize();
      const g = (rnd() - 0.5) * 1.6;
      bb.crossVectors(nn, aa);
      aa.multiplyScalar(Math.cos(g)).addScaledVector(bb, Math.sin(g));
      bb.crossVectors(nn, aa);
      const c = colori[Math.floor(rnd() * colori.length)];
      const dd = [pende > 0 ? 0.1 + pende * (s / Math.max(L, 0.01)) ** 1.5 : 0.15 + 0.35 * (s / Math.max(L, 0.01)), fase, 0.4, 2];
      const a0 = ins.vertice(v.x - aa.x * sz * 0.4, v.y - aa.y * sz * 0.4, v.z - aa.z * sz * 0.4, nn.x, nn.y, nn.z, per(c, 0.8), dd);
      const a1 = ins.vertice(v.x + bb.x * sz * 0.42, v.y + bb.y * sz * 0.42, v.z + bb.z * sz * 0.42, nn.x, nn.y, nn.z, c, dd);
      const a2 = ins.vertice(v.x + aa.x * sz * 0.62, v.y + aa.y * sz * 0.62, v.z + aa.z * sz * 0.62, nn.x, nn.y, nn.z, per(c, 1.12), dd);
      const a3 = ins.vertice(v.x - bb.x * sz * 0.42, v.y - bb.y * sz * 0.42, v.z - bb.z * sz * 0.42, nn.x, nn.y, nn.z, c, dd);
      ins.tri(a0, a1, a2); ins.tri(a0, a2, a3);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Materiali «dipinti» delle forme modellate: la luce del dipinto fatta nello shader
// ---------------------------------------------------------------------------------------------
// Pietra e roccia, come le pietre dipinte da Denis: tante schegge (celle) ognuna inclinata a modo suo, come i tasselli
// di colore delle sue rocce, con un filo scuro tra l'una e l'altra; quattro toni (ombra blu, mezzotono grigio, luce,
// e un colpo caldo solo su qualche scheggia in pieno sole), crepe sottili che serpeggiano, muschio a chiazze solo sulle
// facce in su (aDati.y), incavi più scuri (aDati.x), bagnato lucido (aDati.z), un filo di luce sui fianchi verso il
// sole, contorno morbido e foschia con la distanza. aDati.w: seme (0..1); da 2 in su la pietra prende il colore delle
// lastre dipinte (o.mondo: la texture del mondo del pavimento, sfocata), con la luce relativa e schegge più leggere: la
// cornice e le lastre rotte hanno così gli stessi colori del dipinto (calde dove Denis ha messo il sole, lilla
// all'ombra).
function materialePietra(R, o) {
  const v3 = (c) => new THREE.Vector3(...(Array.isArray(c) ? c : lin(c)));
  const m = R(new THREE.ShaderMaterial({
    uniforms: {
      uSole: { value: new THREE.Vector3(...o.sole).normalize() },
      uLuce: { value: v3(o.luce) }, uMedio: { value: v3(o.medio) }, uOmbra: { value: v3(o.ombra) }, uAlta: { value: v3(o.alta ?? o.luce) },
      uCielo: { value: v3(o.cielo) },
      uRimbalzo: { value: v3(o.rimbalzo) }, uBordo: { value: v3(o.bordo) }, uCrepa: { value: v3(o.crepa ?? '#3b3242') },
      uMuschioL: { value: v3(o.muschio[0]) }, uMuschioO: { value: v3(o.muschio[1]) },
      uFoschia: { value: v3(o.foschia) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
      uRiflesso: { value: v3(o.riflesso ?? '#cfe8ff') },
      uMondo: { value: o.mondo?.tex ?? null },
      uMondoR: { value: new THREE.Vector4(...(o.mondo ? [o.mondo.X, o.mondo.zB, o.mondo.zF, o.mondo.zC] : [10, 0, 1, 0.5])) },
      uCella: { value: o.cella ?? 0.2 },
      uGrana: { value: o.grana?.tex ?? null }, uGranaP: { value: o.grana?.passo ?? 1.5 },
      uDipinto: { value: o.dipinto ?? null },
      uRoccia: { value: o.roccia?.tex ?? null },
      uRocciaF: { value: new THREE.Vector4(...(o.roccia?.fianchi ?? [0, 0, 1, 1])) },
      uRocciaC: { value: new THREE.Vector4(...(o.roccia?.cime ?? [0, 0, 1, 1])) },
      uRocciaS: { value: new THREE.Vector3(...(o.roccia ? [o.roccia.W, o.roccia.H, o.roccia.pxM] : [1, 1, 1])) },
      uTempo: o.tempo, tRumore: { value: texturaRumore() },
    },
    defines: { ...(o.mondo ? { MONDO: 1 } : {}), ...(o.grana ? { GRANA: 1 } : {}), ...(o.dipinto ? { DIPINTA: 1 } : {}), ...(o.roccia ? { ROCCIA_DIP: 1 } : {}) },
    vertexShader: /* glsl */`
      attribute vec3 aColore;
      attribute vec4 aDati;
      varying vec3 vN, vW, vC;
      varying vec4 vD;
      #ifdef DIPINTA
      attribute vec2 aUV;
      varying vec2 vUV;
      #endif
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = aColore; vD = aDati;
        #ifdef DIPINTA
        vUV = aUV;
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSole, uLuce, uMedio, uOmbra, uAlta, uCielo, uRimbalzo, uBordo, uCrepa, uMuschioL, uMuschioO, uFoschia, uFoschiaDa, uRiflesso;
      uniform vec4 uMondoR;
      uniform sampler2D uMondo, uGrana, uDipinto;
      uniform float uTempo, uCella, uGranaP;
      varying vec3 vN, vW, vC;
      varying vec4 vD;
      #ifdef DIPINTA
      varying vec2 vUV;
      #endif
      #ifdef ROCCIA_DIP
      // un pezzo di rupe dipinta da Denis (r: x, y, w, h in pixel del dipinto; uRocciaS: larghezza, altezza, pixel per
      // metro): il punto q (in pixel) riflesso avanti e indietro dentro il pezzo, niente cuciture
      uniform sampler2D uRoccia;
      uniform vec4 uRocciaF, uRocciaC;
      uniform vec3 uRocciaS;
      vec2 uvRupe(vec2 q, vec4 r) {
        vec2 f = r.zw * (1.0 - abs(mod(q / r.zw, 2.0) - 1.0));
        return vec2((r.x + f.x) / uRocciaS.x, 1.0 - (r.y + f.y) / uRocciaS.y);
      }
      #endif
      ${GLSL_FBM_T}
      vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
      // schegge: celle di Voronoi (xy: la cella, z: distanza dal bordo con la vicina)
      vec3 schegge(vec2 p) {
        vec2 ip = floor(p), fp = fract(p);
        float d1 = 8.0, d2 = 8.0; vec2 id = ip;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 r = g + h22(ip + g) * 0.8 + 0.1 - fp;
          float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) d2 = d;
        }
        return vec3(id, sqrt(d2) - sqrt(d1));
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(cameraPosition - vW);
        float seme = fract(vD.w);
        // aDati.w: 0..1 roccia, 1..2 pietra squadrata, 2..3 col colore delle lastre, 3..4 roccia grande (piani larghi
        // come le rupi dipinte vicine, non un mosaico di schegge), 4..5 concio visto da vicino (schegge larghe e appena
        // accennate: la faccia resta un piano, come i blocchi degli archi dipinti), 5..6 pietra dipinta (su ogni faccia
        // un concio del dipinto, aUV)
        float tipo = floor(vD.w + 0.001);
        bool lastra = tipo > 1.5 && tipo < 2.5;
        bool grande = tipo > 2.5 && tipo < 3.5;
        bool concio = tipo > 3.5 && tipo < 4.5;
        bool dipinta = tipo > 4.5;
        bool roccia = tipo < 0.5 || grande;
        // le schegge sul piano più di fronte alla normale; ogni scheggia piega la normale a modo suo
        // (sui fianchi le schegge sono schiacciate: strati orizzontali, come le rupi dipinte)
        vec3 an = abs(n);
        vec2 pc = an.y > max(an.x, an.z) ? vW.xz : (an.x > an.z ? vW.zy : vW.xy) * vec2(1.0, 1.8);
        vec3 sc = schegge(pc / (uCella * (grande ? 3.2 : (concio || dipinta ? 2.2 : 1.0))) + seme * 17.0);
        vec2 hc = h22(sc.xy + 3.1);
        float hk = h22(sc.xy + 7.7).x;
        float forza = lastra ? 0.35 : (grande ? 0.45 : (concio ? 0.28 : (dipinta ? 0.1 : (tipo > 0.5 ? 0.75 : 0.6))));
        vec3 ns = normalize(n + (vec3(hc, hk) - 0.5) * 0.5 * forza);
        // pennellate: macchie larghe, grana più fine
        float m1 = fbmT(vW.xz * 0.6 + vW.y * vec2(0.45, -0.3) + seme * 3.0);
        float m2 = fbmT2(vW.xy * 1.9 + vW.z * 1.1);
        // le rocce grandi in controluce, come le rupi dipinte: il sole da sinistra e un poco da dietro, le facce verso la
        // camera in ombra blu, i piani a sinistra e in cima nella luce calda
        vec3 sole = grande ? normalize(vec3(uSole.x, uSole.y * 0.9, -0.42)) : uSole;
        float ndl = dot(ns, sole);
        float l = smoothstep(-0.2, 0.6, ndl + (m1 - 0.5) * 0.24);
        vec3 c;
        float detR = 1.0;
        #ifdef DIPINTA
        if (dipinta) {
          // la pietra dipinta da Denis, con la luce della faccia: davanti com'è nel dipinto, in cima più chiara e calda,
          // le facce girate via dal sole nell'ombra blu-viola del dipinto
          // (ingrandite, le macchie scure del dipinto diventerebbero chiazze: un poco più morbide; e la pietra grigio caldo
          // chiaro, non bianca)
          vec3 pd = texture2D(uDipinto, vUV).rgb;
          pd = mix(pd, sqrt(pd) * 0.78, 0.3) * vec3(0.96, 0.93, 0.9) * vC;
          float ld = ndl + (m1 - 0.5) * 0.16;
          c = pd * mix(vec3(0.36, 0.4, 0.64), vec3(1.0), smoothstep(-0.32, 0.3, ld)) * mix(vec3(1.0), vec3(1.12, 1.07, 0.99), smoothstep(0.42, 0.85, ld));
        } else
        #endif
        #ifdef MONDO
        if (lastra) {
          // il colore delle lastre dipinte (sfocato), con la luce relativa (sopra resta com'è dipinto)
          vec2 uvW = vec2((vW.x + uMondoR.x) / (2.0 * uMondoR.x), (uMondoR.z - (uMondoR.w + vW.z * 0.5 - vW.y * 0.8)) / (uMondoR.z - uMondoR.y));
          vec3 base = textureLod(uMondo, uvW, 2.2).rgb * vC;
          c = base * mix(vec3(0.56, 0.6, 0.78), vec3(1.05, 1.0, 0.96), l);
        } else
        #endif
        if (roccia) {
          // le rocce come quelle dipinte: ogni piano (le facce dei tagli, con lo spigolo vivo) un tono solo, tre toni
          // netti (ombra blu-viola, mezzo grigio-viola, luce) con passaggi morbidi ma corti; le cime al sole nella luce
          // calda del dipinto (anche dal lato in ombra: il sole è alto); le schegge solo appena accennate
          float su = smoothstep(0.35, 0.75, n.y + (m1 - 0.5) * 0.25);
          float lg = max(smoothstep(-0.2, 0.6, dot(n, sole) + (m1 - 0.5) * 0.3 + (hk - 0.5) * 0.06), su * 0.85);
          float lq = 0.5 * smoothstep(0.2, 0.4, lg) + 0.5 * smoothstep(0.6, 0.8, lg);
          #ifdef ROCCIA_DIP
          // (l'ombra delle rocce vicine dipinte è un grigio blu-viola, non un blu notte)
          vec3 tono = mix(mix(uOmbra, uMedio, 0.22), uMedio, smoothstep(0.0, 0.5, lq));
          #else
          vec3 tono = mix(uOmbra, uMedio, smoothstep(0.0, 0.5, lq));
          #endif
          tono = mix(tono, uLuce, smoothstep(0.5, 1.0, lq));
          float cima = su * smoothstep(0.55, 0.8, lg);
          c = mix(vC * tono, uAlta * (0.6 + 0.6 * dot(vC, vec3(0.333))), cima * 0.85);
          l = max(l, lg);
          #ifdef ROCCIA_DIP
          {
            // la pennellata delle rupi dipinte (le lastre, le spaccature in piedi, le schegge chiare): un pezzo di rupe
            // del dipinto proiettato sulla faccia (sui fianchi in piedi, lungo la faccia; sulle cime dall'alto), e ne
            // resta solo il disegno: il chiaro e lo scuro rispetto alla sua media sfocata, sopra i toni della roccia;
            // le spaccature scure vanno verso il blu-viola, le schegge chiare verso il caldo. Da lontano (dove il
            // pezzo è già sfocato) si spegne da sé.
            bool sopra = n.y > 0.72;
            vec3 tg = normalize(vec3(-n.z, 0.0, n.x) + vec3(1e-4, 0.0, 0.0));
            vec2 q = (sopra ? vW.xz : vec2(dot(vW, tg), -vW.y)) * uRocciaS.z + seme * vec2(83.0, 47.0);
            vec4 rr = sopra ? uRocciaC : uRocciaF;
            vec2 dq = max(abs(dFdx(q)), abs(dFdy(q)));
            float lod = log2(max(max(dq.x, dq.y), 1.0));
            vec2 uq = uvRupe(q, rr);
            float a1 = dot(textureLod(uRoccia, uq, lod).rgb, vec3(0.3, 0.59, 0.11));
            float a2 = dot(textureLod(uRoccia, uq, lod + 3.2).rgb, vec3(0.3, 0.59, 0.11));
            detR = clamp(a1 / max(a2, 0.004), 0.5, 1.6);
            float dk = detR - 1.0;
            c *= detR * (dk < 0.0 ? mix(vec3(1.0), vec3(0.84, 0.88, 1.12), min(1.0, -dk * 1.8)) : mix(vec3(1.0), vec3(1.07, 1.01, 0.9), min(1.0, dk * 1.6)));
          }
          #endif
        } else {
          vec3 tono = mix(uOmbra, uMedio, smoothstep(0.0, 0.5, l));
          tono = mix(tono, uLuce, smoothstep(0.5, 0.85, l));
          c = vC * mix(tono, uAlta, smoothstep(0.86, 1.0, l) * 0.8 * smoothstep(0.3, 0.7, hk));
        }
        c += (uCielo * clamp(ns.y, 0.0, 1.0) * (1.0 - l) + uRimbalzo * clamp(-n.y, 0.0, 1.0)) * (dipinta ? 0.5 : 1.0);
        c *= dipinta ? 0.96 + 0.08 * m2 : (0.9 + 0.2 * m2) * (roccia ? 0.97 + 0.06 * hc.x : 0.95 + 0.1 * hc.x);
        // sui conci le macchie delle pietre dipinte: chiazze più scure e fredde (licheni, colature), a pennellate larghe
        if (concio) c *= mix(vec3(1.0), vec3(0.74, 0.79, 0.9), smoothstep(0.48, 0.68, fbmT(vW.xz * 6.5 + vW.y * vec2(4.8, -3.7) + seme * 9.0)));
        #ifdef GRANA
        // e la grana delle lastre dipinte (la stessa texture del pavimento, a due scale): pori, scaglie, crepe sottili
        {
          float g1 = texture2D(uGrana, pc / uGranaP + seme * 0.61).r - 0.5;
          float g2 = texture2D(uGrana, pc / (uGranaP * 0.37) + 0.29).r - 0.5;
          if (concio) c *= 1.0 + (g1 * 1.1 + g2 * 0.6) * 0.55;
        }
        #endif
        // tra le schegge un'ombra appena accennata (non un contorno: le rocce dipinte non sono un mosaico)
        if (!roccia) c *= 1.0 - 0.12 * forza * (1.0 - smoothstep(0.0, 0.09, sc.z));
        // crepe: linee scure sottili che serpeggiano (la linea di livello 0,5 del rumore); sulle rocce più segnate, con
        // il filo di luce sul labbro di sopra come nelle rocce dipinte
        float cr = rumT(vec2(dot(vW, vec3(0.83, 0.31, 0.55)), dot(vW, vec3(-0.35, 0.93, 0.27))) * (roccia ? 0.8 : 1.1) + seme * 5.0);
        float crepa = (1.0 - smoothstep(roccia ? 0.008 : 0.006, roccia ? 0.03 : 0.024, abs(cr - 0.5))) * smoothstep(roccia ? 0.3 : 0.35, 0.7, m1);
        if (roccia) c *= 1.0 + 0.22 * (1.0 - smoothstep(0.03, 0.06, abs(cr - 0.535))) * smoothstep(0.3, 0.7, m1) * step(0.0, ndl);
        #ifdef ROCCIA_DIP
        // (sulle rocce le spaccature le dà già la rupe dipinta: le crepe di rumore restano poche)
        if (roccia) crepa *= 0.5;
        #endif
        c = mix(c, uCrepa, crepa * (roccia ? 0.85 : (dipinta ? 0.62 : 0.55)));
        // muschio a chiazze di schegge, solo sulle facce in su (sulle rocce chiazze più piccole, con la pietra in mezzo);
        // sulle pietre dipinte anche nelle fughe, che sale dal basso
        float hm = roccia ? fbmT2(vW.xz * 3.1 + vW.y * vec2(1.3, -0.9)) : hk;
        float mu = vD.y * smoothstep(0.55, 0.85, n.y + (m2 - 0.5) * 0.5) * smoothstep(0.42, 0.68, m1 + (hm - 0.5) * 0.45);
        if (roccia) mu *= smoothstep(0.34, 0.58, fbmT(vW.xz * 2.3 + vW.y * vec2(1.7, -1.1) + seme * 7.0));
        float tocchi = 0.8 + 0.35 * (roccia ? hm : hc.y);
        #ifdef ROCCIA_DIP
        if (roccia) {
          // chiazze nette come le pennellate di muschio delle rocce dipinte: il bordo stretto, rotto dalla grana, e
          // dentro tocchi più chiari
          // (la pendenza conta poco e in modo morbido: se no ogni piano tagliato sarebbe tutto muschio o tutto pietra, a strisce)
          mu = vD.y * smoothstep(0.38, 0.72, n.y + (m2 - 0.5) * 0.3) * smoothstep(0.5, 0.57, m1 + (hm - 0.5) * 0.5 + (n.y - 0.7) * 0.12);
          mu *= smoothstep(0.45, 0.53, fbmT(vW.xz * 2.3 + vW.y * vec2(1.7, -1.1) + seme * 7.0));
          // (i tocchi sono le pennellate della rupe dipinta: niente rumore in più da leggere)
          tocchi = (0.7 + 0.55 * smoothstep(0.92, 1.18, detR)) * mix(1.0, detR, 0.6);
        }
        #endif
        if (dipinta) mu = max(mu, vD.y * 1.15 * smoothstep(0.22, 0.44, vD.x) * smoothstep(0.46, 0.6, m2 + (hk - 0.5) * 0.4));
        vec3 cm = mix(uMuschioO, uMuschioL, smoothstep(0.25, 0.95, l)) * tocchi;
        c = mix(c, cm, clamp(mu * 1.3, 0.0, 1.0));
        // l'incavo: sulle pietre dipinte il blu scuro delle fughe del dipinto, altrimenti solo più scuro
        c *= dipinta ? mix(vec3(1.0), vec3(0.24, 0.27, 0.42), min(1.0, vD.x * 1.5)) : vec3(1.0 - vD.x);
        // bagnato: più scuro, il cielo riflesso sui fianchi e qualche luccichio del sole che cambia piano
        if (vD.z > 0.01) {
          float b = vD.z * smoothstep(0.3, 0.62, fbmT2(vW.xz * 0.9 + vW.y * vec2(0.3, 0.8)) + vD.z * 0.2);
          c *= 1.0 - (lastra ? 0.4 : 0.28) * b;
          float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
          c += uRiflesso * fr * b * 0.35 * (1.0 - smoothstep(0.6, 0.95, n.y) * (lastra ? 0.45 : 1.0));
          vec3 r = reflect(-v, n);
          float sc = rumT(vW.xy * 9.0 + vW.z * 4.0 + vec2(uTempo * ${fv(0.05, 8)}, 0.0));
          c += vec3(1.0, 0.95, 0.85) * pow(max(dot(r, sole), 0.0), 24.0) * b * (0.5 + 1.5 * smoothstep(0.62, 0.8, sc));
        }
        float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        float fianco = 1.0 - smoothstep(0.35, 0.75, abs(n.y));
        c += uBordo * fr * fianco * smoothstep(-0.2, 0.5, dot(n, sole)) * (grande ? 1.6 : 1.0);
        // il contorno: dove la superficie gira via dallo sguardo si scurisce (sui conci, tondi, è il filo scuro dei giunti)
        c *= concio ? mix(0.5, 1.0, smoothstep(0.04, 0.42, dot(n, v))) : mix(dipinta ? 0.8 : 0.72, 1.0, smoothstep(0.02, 0.32, dot(n, v)));
        c = mix(c, uFoschia, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return m;
}

// Erba, felci, edera e fiori: geometria piena (niente texture), che si piega col vento (aDati.x), luce sulle due facce
// e il sole che passa attraverso le foglie quando si guarda verso di lui.
function materialeVerde(R, o) {
  const v3 = (c) => new THREE.Vector3(...(Array.isArray(c) ? c : lin(c)));
  return R(new THREE.ShaderMaterial({
    uniforms: {
      uSole: { value: new THREE.Vector3(...o.sole).normalize() },
      uLuce: { value: v3(o.luce) }, uOmbra: { value: v3(o.ombra) }, uCielo: { value: v3(o.cielo) }, uTrasl: { value: v3(o.trasl) },
      uFoschia: { value: v3(o.foschia) }, uFoschiaDa: { value: new THREE.Vector3(...o.foschiaDa) },
      uTempo: o.tempo, uVento: { value: o.vento ?? 0.06 },
    },
    vertexShader: /* glsl */`
      uniform float uTempo, uVento;
      attribute vec3 aColore;
      attribute vec4 aDati;
      varying vec3 vN, vW, vC;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float t = uTempo;
        float ph = aDati.y * 6.2832 + w.x * 0.37 + w.z * 0.23;
        float raffica = 0.55 + 0.45 * sin(t * ${fw(0.33)} + w.x * 0.06 - w.z * 0.03);
        float k = aDati.x * uVento * raffica * (0.5 + 0.5 * min(aDati.z, 1.6));
        float sx = sin(t * ${fw(1.7)} + ph) * 0.7 + sin(t * ${fw(3.1)} + ph * 1.7) * 0.3;
        float sz = sin(t * ${fw(1.3)} + ph * 1.3 + 0.7);
        w.x += sx * k; w.z += sz * k * 0.5; w.y -= abs(sx) * 0.25 * k;
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = aColore;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSole, uLuce, uOmbra, uCielo, uTrasl, uFoschia, uFoschiaDa;
      varying vec3 vN, vW, vC;
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float l = smoothstep(-0.25, 0.55, dot(n, uSole));
        vec3 c = vC * (mix(uOmbra, uLuce, l) + uCielo * (0.45 + 0.35 * n.y));
        c += vC * uTrasl * pow(clamp(dot(-v, uSole), 0.0, 1.0), 2.0);
        float dist = length(cameraPosition - vW);
        c = mix(c, uFoschia, smoothstep(uFoschiaDa.x, uFoschiaDa.y, dist) * uFoschiaDa.z);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  }));
}

// ---------------------------------------------------------------------------------------------
// Particelle (spruzzi, polvere nella luce, scintille, sbuffi di nebbia): quadratini rivolti alla camera, una
// InstancedMesh; ogni particella gira nella sua scatola con velocità che in un periodo fanno giri interi.
// forma: 0 disco morbido, 1 scintilla, 2 sbuffo di nebbia (bordo mosso dal rumore).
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
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uTempo: o.tempo, uMin: { value: new THREE.Vector3(...o.min) }, uDim: { value: new THREE.Vector3(...o.dim) },
      uVel: { value: new THREE.Vector3(...(o.vel ?? [0, 0, 0])) }, uOsc: { value: new THREE.Vector3(...(o.oscilla ?? [0, 0, 0])) },
      uMis: { value: new THREE.Vector2(...o.misura) }, uLamp: { value: o.lampeggio ?? 0 }, uAlfa: { value: o.alfa ?? 1 },
      uC1: { value: new THREE.Vector3(...lin(o.colore)) }, uC2: { value: new THREE.Vector3(...lin(o.colore2 ?? o.colore)) },
      uVicino: { value: o.vicino ?? 1.5 }, tRumore: { value: texturaRumore() },
    },
    defines: { FORMA: o.forma ?? 0 },
    vertexShader: /* glsl */`
      uniform float uTempo, uLamp, uAlfa, uVicino;
      uniform vec3 uMin, uDim, uVel, uOsc;
      uniform vec2 uMis;
      attribute vec4 aSeme;
      varying vec2 vUv;
      varying float vA, vMix, vSeme;
      ${GLSL_TEMPO}
      void main() {
        vUv = uv;
        float t = uTempo, f = aSeme.w * 6.2832;
        vec3 v = uVel * (0.7 + 0.6 * aSeme.zxy);
        v = vec3(qv(v.x, uDim.x), qv(v.y, uDim.y), qv(v.z, uDim.z));
        vec3 p = aSeme.xyz * uDim + v * t;
        p += uOsc * vec3(sin(t * ${fw(0.9)} + f), sin(t * ${fw(1.3)} + f * 1.7), sin(t * ${fw(0.7)} + f * 2.3));
        vec3 q = mod(p, uDim) / uDim;
        p = uMin + q * uDim;
        vec3 b = smoothstep(vec3(0.0), vec3(0.12), q) * (1.0 - smoothstep(vec3(0.88), vec3(1.0), q));
        float a = b.x * b.y * b.z * uAlfa * (0.55 + 0.45 * fract(aSeme.y * 13.7));
        if (uLamp > 0.0) a *= 0.5 + 0.5 * sin(t * qw(uLamp * (0.6 + 0.8 * aSeme.y)) + f * 3.0);
        vMix = fract(aSeme.z * 5.7 + aSeme.x * 2.3);
        vSeme = aSeme.w;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float s = mix(uMis.x, uMis.y, fract(aSeme.w * 7.13 + aSeme.z * 3.1));
        mv.xy += position.xy * s;
        vA = a * smoothstep(uVicino, uVicino * 2.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uC1, uC2;
      uniform float uTempo;
      varying vec2 vUv;
      varying float vA, vMix, vSeme;
      ${GLSL_FBM_T}
      void main() {
        vec2 q = vUv - 0.5;
        float d = length(q) * 2.0;
        #if FORMA == 1
          float a = pow(max(0.0, 1.0 - d), 2.2) * 0.8 + (1.0 - smoothstep(0.0, 0.05, abs(q.x) * abs(q.y) * 40.0)) * (1.0 - smoothstep(0.2, 0.9, d)) * 0.6;
        #elif FORMA == 2
          float nn = fbmT(q * 3.0 + vSeme * 17.0 + vec2(uTempo * ${fv(0.02, 8)}, 0.0));
          float a = smoothstep(1.0, 0.25, d + (nn - 0.5) * 0.7) * 0.85;
        #else
          float a = pow(1.0 - smoothstep(0.2, 1.0, d), 1.5);
        #endif
        a *= vA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(uC1, uC2, vMix), min(a, 1.0));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
    blending: o.additivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.ordine ?? 2;
  mesh.name = o.nome ?? 'particelle';
  return mesh;
}

// Veli di nebbia: banchi verticali (o inclinati) con la cima mossa dal rumore che scorre; i lati e il fondo sfumano.
// strati: { x, y, z, w, h, colore, alfa, vel (m/s), scala, seme, ry, cima (0..1), basso (sfumatura in fondo),
//           sale (m/s: la nebbia sale, gli sbuffi vanno su e svaniscono verso la cima), ombra (colore del sotto degli
//           sbuffi: la nebbia che sale ha volume, chiara in cima e azzurro-grigia sotto, come quella dipinta) }.
function creaVeli(R, strati, tempo, nome = 'veli', ordine = 1) {
  const pos = [], uv = [], dati = [], dati2 = [], col = [], omb = [], idx = [];
  for (const s of [...strati].sort((a, b) => a.z - b.z)) {
    const b = pos.length / 3, ry = s.ry ?? 0, cx = Math.cos(ry), sx = Math.sin(ry);
    // la salita in celle del rumore (2,4 celle per altezza del velo), con un numero intero di giri della texture (8
    // celle) in un periodo
    const sale = s.sale ? Math.max(1, Math.round(((s.sale * 2.4) / s.h) * PERIODO / 8)) * 8 / PERIODO : 0;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * s.w;
      pos.push(s.x + lx * cx, s.y + v * s.h, s.z - lx * sx);
      uv.push(u, v);
      dati.push(s.alfa, s.vel ?? 0.2, s.scala ?? 0.05, s.seme ?? 0);
      dati2.push(s.basso ?? 0.2, s.cima ?? 0.6, s.w, sale);
      col.push(...lin(s.colore));
      omb.push(...lin(s.ombra ?? s.colore));
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = R(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDati', new THREE.Float32BufferAttribute(dati, 4));
  geo.setAttribute('aDati2', new THREE.Float32BufferAttribute(dati2, 4));
  geo.setAttribute('aColore', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aOmbra', new THREE.Float32BufferAttribute(omb, 3));
  geo.setIndex(idx);
  const mat = R(new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, tRumore: { value: texturaRumore() } },
    vertexShader: /* glsl */`
      attribute vec4 aDati, aDati2; attribute vec3 aColore, aOmbra;
      varying vec2 vUv; varying vec4 vDati, vDati2; varying vec3 vColore, vOmbra;
      void main() {
        vUv = uv; vDati = aDati; vDati2 = aDati2; vColore = aColore; vOmbra = aOmbra;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTempo;
      varying vec2 vUv; varying vec4 vDati, vDati2; varying vec3 vColore, vOmbra;
      ${GLSL_FBM_T}
      ${GLSL_TEMPO}
      void main() {
        float t = uTempo;
        vec3 cc = vColore;
        // in un periodo il rumore scorre di un numero intero di celle (la texture si ripete ogni 8)
        float x = vUv.x * vDati2.z * vDati.z + vDati.w * 7.3;
        float v1 = qv(vDati.y * vDati.z * 0.55, 8.0), v2 = qv(vDati.y * vDati.z * 1.6, 8.0);
        float cima = vDati2.y + 0.22 * (fbmT(vec2(x * 0.55 + t * v1, vDati.w * 3.1 + t * ${fv(0.02, 8)})) - 0.5) * 2.0;
        float a = 1.0 - smoothstep(cima - 0.3, cima + 0.04, vUv.y);
        if (vDati2.w > 0.0) {
          // nebbia che sale: sbuffi che vanno su (due strati a velocità diverse) e si sfilacciano verso la cima
          float s1 = fbmT(vec2(x * 0.9 + vDati.w, vUv.y * 2.4 - t * vDati2.w));
          float s2 = fbmT2(vec2(x * 2.1 - t * v1 + 3.7, vUv.y * 4.8 - t * vDati2.w * 2.0));
          float sb = smoothstep(0.3, 0.75, s1 * 0.7 + s2 * 0.45 - vUv.y * 0.25);
          cima += 0.12 * (s1 - 0.5);
          a = (1.0 - smoothstep(cima - 0.38, cima + 0.06, vUv.y)) * (0.25 + 0.75 * sb);
          cc = mix(vOmbra, vColore, smoothstep(0.3, 0.85, s1 * 0.6 + s2 * 0.3 + vUv.y * 0.45));
        } else
        a *= 0.45 + 0.55 * fbmT2(vec2(x * 1.6 + t * v2, vUv.y * 2.4 - t * ${fv(0.03, 8)} + vDati.w));
        a *= smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        a *= smoothstep(0.0, vDati2.x + 0.001, vUv.y);
        a *= vDati.x * (0.8 + 0.2 * sin(t * ${fw(0.21)} + vDati.w * 5.0));
        if (a < 0.004) discard;
        gl_FragColor = vec4(cc, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.renderOrder = ordine;
  m.frustumCulled = false;
  return m;
}

// =============================================================================================
// Pezzi vicini «spessi»: il pezzo del dipinto estruso lungo i raggi della camera di riferimento
// =============================================================================================
// Dalla camera di riferimento si vede il dipinto identico. Spostandosi, i bordi del disegno diventano pareti vere (i
// fianchi dei pilastri, il sotto degli archi), col colore del bordo dipinto, la luce del sole e i giunti dei blocchi.
// Il guscio (davanti, dietro, i quattro lati) è la scatola dove lo shader cerca la superficie lungo il raggio della
// camera vera: dove entra, se il disegno è pieno è la faccia dipinta; se no avanza a passi finché trova un punto pieno
// (una parete) o esce. pezzi: { rett, at (pezzo d'atlante), s (distanza, numero o funzione di gx), T (spessore),
// piega: [a, b, f] (s = sV·(1 + f·liscio(a, b, gx))), nx, ny, celle }. celle (facoltativo): righe di nx cifre separate
// da «|», 1 dove la cella davanti serve; dove è 0 (solo cielo, anche nelle celle vicine) la faccia non si disegna.
function geometriaGusci(pezzi, sV, spost) {
  const pos = [], idx = [], aPz = [], aRt = [], aPg = [];
  for (const pz of pezzi) {
    const [gx0, gy0, gx1, gy1] = pz.rett;
    const [px0, py0, , , ax, ay] = pz.at;
    const [pa, pb, pf] = pz.piega ?? [0, 1, 0];
    const S = (gx) => sV * (1 + pf * liscio(pa, pb, gx));
    const nx = pz.nx ?? 8, ny = pz.ny ?? 8, T = pz.T;
    const v = (gx, gy, k) => {
      puntoDipinto(gx, gy - spost(gx, gy), S(gx) + k, _p);
      pos.push(_p.x, _p.y, _p.z); aPz.push(px0, py0, ax, ay); aRt.push(gx0, gy0, gx1, gy1); aPg.push(pa, pb, pf, T);
      return pos.length / 3 - 1;
    };
    const F = [], B = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const gx = gx0 + ((gx1 - gx0) * i) / nx, gy = gy0 + ((gy1 - gy0) * j) / ny;
      F.push(v(gx, gy, -0.01)); B.push(v(gx, gy, T + 0.02));
    }
    const id = (i, j) => j * (nx + 1) + i;
    const celle = pz.celle?.split('|');
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      if (!celle || celle[j][i] === '1') idx.push(F[a], F[c], F[b], F[b], F[c], F[d]);
      idx.push(B[a], B[b], B[c], B[b], B[d], B[c]);
    }
    for (let j = 0; j < ny; j++) {
      const a = id(0, j), c = id(0, j + 1), b = id(nx, j), d = id(nx, j + 1);
      idx.push(F[a], B[a], F[c], F[c], B[a], B[c]);
      idx.push(F[b], F[d], B[b], F[d], B[d], B[b]);
    }
    for (let i = 0; i < nx; i++) {
      const a = id(i, 0), b = id(i + 1, 0), c = id(i, ny), d = id(i + 1, ny);
      idx.push(F[a], F[b], B[a], F[b], B[b], B[a]);
      idx.push(F[c], B[c], F[d], F[d], B[c], B[d]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPezzo', new THREE.Float32BufferAttribute(aPz, 4));
  g.setAttribute('aRett', new THREE.Float32BufferAttribute(aRt, 4));
  g.setAttribute('aPiega', new THREE.Float32BufferAttribute(aPg, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// zona: GLSL facoltativo, «float zona(vec2 g)» (1 dentro): parti da togliere. modoZona 0: lì è vuoto (si vede dietro);
// 1: lì continua la pietra (blocchi dipinti nello shader: i buchi lasciati dagli stendardi tagliati via).
// piatta: GLSL facoltativo, «float piatta(vec2 g)»: lì la faccia dipinta resta ma non ha spessore (niente pareti).
// spessore: GLSL facoltativo, «float spessore(vec2 g)» (0..1, quanto dello spessore T ha quel pixel: le aste sottili).
// L'erba (la maschera che la fa piegare) è sottile da sola. Le pareti prendono il disegno della faccia «girato
// attorno allo spigolo» (a ogni profondità il pixel che sta altrettanto all'interno), con la luce del sole.
// Le pareti a conci dipinti (usa d, o, oa, g, nW; scrive bc): vedi creaGusci. grana: [x, y, w, h] (pixel del dipinto)
// un pezzo di pietra dipinta senza edera: ogni concio ne prende un punto suo, con la grana e i colori del dipinto,
// invece dei toni delle pietre (il fianco della colonna della Cascata).
const glslConci = (grana = null) => /* glsl */`
          // pareti a conci dipinti come le pietre di Denis: corsi irregolari (22-38 pixel) lungo lo spigolo, conci lunghi
          // 34-70 in profondità e sfalsati, fughe scure un po' mosse; ogni concio ha il suo tono (la pietra dipinta lì
          // vicino, sfocata e senza l'edera, mescolata ai toni delle sue pietre), più chiaro in alto con un filo di luce
          // sul bordo di sopra, qualche macchia e qualche crepa; muschio sulle facce in su e verso terra. Nei primi pixel
          // il disegno della faccia continua attorno allo spigolo, così lo spigolo resta quello dipinto.
          float dp = d * uPxM;
          float ap = abs(o.x) > abs(o.y) ? g.y : g.x;
          float apw = ap + 2.5 * (rumore(vec2(dp * 0.05, ap * 0.02)) - 0.5);
          float c0 = floor(apw / 30.0);
          float corso = apw < 30.0 * c0 + 8.0 * (hash12(vec2(c0, 2.3)) - 0.5) ? c0 - 1.0 : c0;
          float bA = 30.0 * corso + 8.0 * (hash12(vec2(corso, 2.3)) - 0.5);
          float bB = 30.0 * (corso + 1.0) + 8.0 * (hash12(vec2(corso + 1.0, 2.3)) - 0.5);
          float hc = hash12(vec2(corso, 5.1));
          float lq = 34.0 + 36.0 * hc;
          float dpw = dp + 2.5 * (rumore(vec2(ap * 0.05 + 3.0, dp * 0.02)) - 0.5);
          float q = (dpw + 7.0 + hc * 29.0) / lq;
          float iq = floor(q);
          float hb = hash12(vec2(corso, iq) + 1.9);
          float fq = min(fract(q), 1.0 - fract(q)) * lq;
          float fa = min(apw - bA, bB - apw);
          float giunto = 1.0 - smoothstep(0.5, 1.8, min(fq, fa));
          vec4 e1 = leggi(g.xy - o * 9.0, 2.2);
          vec3 loc = (e1.a > 0.85 && cielo(e1.rgb) < 0.5) ? e1.rgb : vec3(0.7, 0.68, 0.64);
          float lum = dot(loc, vec3(0.3, 0.59, 0.11));
          float veg = max(smoothstep(0.012, 0.05, loc.g - max(loc.r, loc.b)), smoothstep(0.08, 0.24, min(loc.r, loc.g) - loc.b));
          loc = mix(loc, vec3(lum) * vec3(1.02, 1.0, 0.97), veg);
          vec3 pal = mix(mix(vec3(0.84, 0.79, 0.71), vec3(0.6, 0.62, 0.67), hb), vec3(0.76, 0.7, 0.6), step(0.72, hash12(vec2(iq, corso) + 4.4)));
          ${grana ? `
          // il pezzo di pietra dipinta, letto dal punto del concio e riflesso avanti e indietro dentro il pezzo (niente
          // cuciture dentro un concio), un poco più chiaro e caldo: il fianco guarda il sole più della faccia
          vec2 lc = vec2(fract(q) * lq + 41.0 * hb, apw - bA + 67.0 * hc) / vec2(${grana[2].toFixed(1)}, ${grana[3].toFixed(1)});
          vec2 gs = vec2(${grana[0].toFixed(1)}, ${grana[1].toFixed(1)}) + vec2(${grana[2].toFixed(1)}, ${grana[3].toFixed(1)}) * (1.0 - abs(mod(lc, 2.0) - 1.0));
          bc = mix(leggi(gs, 0.3).rgb * vec3(1.2, 1.1, 0.96), loc, 0.15) * (0.92 + 0.16 * hash12(vec2(iq, corso) + 6.6));` : `
          bc = mix(pal, loc, 0.4) * (0.78 + 0.3 * hash12(vec2(iq, corso) + 6.6));`}
          float tv = clamp((apw - bA) / max(bB - bA, 1.0), 0.0, 1.0);
          bc *= (1.08 - 0.26 * tv * tv) * (0.86 + 0.28 * rumore(vec2(ap, dp) * 0.08 + hb * 7.0));
          bc *= 1.0 - 0.2 * smoothstep(0.55, 0.75, rumore(vec2(ap, dp) * 0.03 + 5.0));
          bc *= 1.0 + 0.14 * (1.0 - smoothstep(0.8, 2.6, apw - bA)) * (1.0 - giunto);
          bc *= 1.0 - 0.45 * giunto;
          float cr = abs(rumore(vec2(ap, dp) * 0.07 + 11.0) - 0.5);
          bc *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.025, cr)) * step(0.7, hash12(vec2(corso, iq) + 8.1));
          float su = max(smoothstep(0.45, 0.85, nW.y), 0.6 * smoothstep(600.0, 700.0, g.y));
          if (su > 0.0) bc = mix(bc, vec3(0.2, 0.3, 0.09) * (0.8 + 0.4 * hb), su * smoothstep(0.42, 0.68, rumore(vec2(ap, dp) * 0.045)) * 0.7);
          vec4 bw = leggi(g.xy - oa * (3.5 + 0.5 * dp), 0.6);
          bc = mix((bw.a > 0.9 && cielo(bw.rgb) < 0.5) ? bw.rgb : bc, bc, smoothstep(5.0, 12.0, dp));`;
function creaGusci(R, { mappa, erba, at, pezzi, sV, alza, base, tempo, sole, zona = 'float zona(vec2 g) { return 0.0; }', modoZona = 0,
  piatta = 'float piatta(vec2 g) { return 0.0; }', spessore = 'float spessore(vec2 g) { return 1.0; }',
  paesaggio = 'float paesaggio(vec2 g) { return 0.0; }', muri = 0, nome = 'vicino', granaFianco = null }) {
  const spost = alzata(alza, base);
  const geo = R(geometriaGusci(pezzi, sV, spost));
  const mat = R(new THREE.ShaderMaterial({
    uniforms: {
      uMappa: { value: mappa }, uErba: { value: erba }, uTempo: tempo, uVP0: { value: RIF.vp }, uProj: { value: new THREE.Matrix4() },
      uC0: { value: RIF.pos.clone() }, uF: { value: RIF.f.clone() }, uR: { value: RIF.r.clone() }, uU: { value: RIF.u.clone() },
      uSV: { value: sV }, uAtl: { value: new THREE.Vector2(at.W, at.H) }, uPxM: { value: RIF.H / (2 * RIF.t * sV) },
      uSole: { value: new THREE.Vector3(...sole).normalize() },
    },
    vertexShader: /* glsl */`
      attribute vec4 aPezzo, aRett, aPiega;
      varying vec3 vW;
      varying vec4 vPezzo, vRett, vPiega;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vPezzo = aPezzo; vRett = aRett; vPiega = aPiega;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMappa, uErba;
      uniform mat4 uVP0, uProj;
      uniform vec3 uC0, uF, uR, uU, uSole;
      uniform float uSV, uTempo, uPxM;
      uniform vec2 uAtl;
      varying vec3 vW;
      varying vec4 vPezzo, vRett, vPiega;
      ${glslAlzata(alza, base)}
      ${GLSL_DITHER}
      ${GLSL_RUMORE}
      ${zona}
      ${piatta}
      ${spessore}
      float lisc(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
      float sFronte(float gx) { return uSV * (1.0 + vPiega.z * lisc(vPiega.x, vPiega.y, gx)); }
      vec2 uvAt(vec2 g) { return vec2((vPezzo.z + g.x - vPezzo.x) / uAtl.x, 1.0 - (vPezzo.w + g.y - vPezzo.y) / uAtl.y); }
      ${paesaggio}
      bool dentro(vec2 g) { return g.x >= vRett.x && g.x <= vRett.z && g.y >= vRett.y && g.y <= vRett.w; }
      // pixel del dipinto (xy) e profondità lungo la vista di riferimento (z) di un punto del mondo
      vec3 dipinto(vec3 P) {
        vec4 c = uVP0 * vec4(P, 1.0);
        vec2 ndc = c.xy / c.w;
        return vec3((ndc.x * 0.5 + 0.5) * ${RIF.W.toFixed(1)}, rigaDipinto((0.5 - ndc.y * 0.5) * ${RIF.H.toFixed(1)}), dot(P - uC0, uF));
      }
      // cielo e montagne dipinti dentro il pezzo: si vedono davanti ma non diventano pareti
      float cielo(vec3 c) { vec3 s = sqrt(c); float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b)); return smoothstep(0.42, 0.55, (mx - mn) / max(mx, 0.01)) * step(s.r, s.b - 0.05) * step(s.g, s.b + 0.02); }
      // la pietra dove c'era lo stendardo: blocchi nei toni del dipinto
      vec3 pietra(vec2 g) {
        vec2 bl = g / vec2(46.0, 24.0);
        bl.x += 0.5 * mod(floor(bl.y), 2.0);
        vec2 f = abs(fract(bl) - 0.5) * vec2(46.0, 24.0);
        float giunto = 1.0 - smoothstep(19.0, 22.5, max(f.x - 11.0, f.y));
        float h = hash12(floor(bl) + 3.7);
        vec3 c = mix(vec3(0.26, 0.27, 0.32), vec3(0.5, 0.48, 0.44), 0.45 + 0.4 * h + 0.25 * rumore(g * 0.08));
        return c * (1.0 - 0.45 * (1.0 - giunto));
      }
      vec4 leggi(vec2 g, float lod) {
        vec4 c = textureLod(uMappa, uvAt(g), lod);
        float z = zona(g);
        if (z > 0.0) {
          ${modoZona === 1 ? 'c = mix(c, vec4(pietra(g), 1.0), z);' : 'c.a *= 1.0 - z;'}
        }
        c.a *= 1.0 - piatta(g);
        return c;
      }
      // spessore di un pixel: T, meno per le aste; quello che è sottile nel disegno (fili d'erba, foglie che sporgono,
      // le frange del bordo: dove la trasparenza media attorno è bassa) resta quasi piatto, come l'erba che si piega
      float prof(vec2 g) {
        vec2 uv = uvAt(g);
        float er = textureLod(uErba, uv, 0.0).r;
        float fitto = smoothstep(0.45, 0.8, textureLod(uMappa, uv, 2.5).a);
        return vPiega.w * spessore(g) * max(0.03, fitto * (1.0 - smoothstep(0.1, 0.35, er)));
      }
      float pieno(vec3 g) {
        if (!dentro(g.xy)) return 0.0;
        vec4 c = leggi(g.xy, 0.0);
        if (c.a < 0.5) return 0.0;
        float sf = sFronte(g.x);
        if (g.z < sf - 0.05 || g.z > sf + prof(g.xy)) return 0.0;
        return (1.0 - cielo(c.rgb)) * step(paesaggio(g.xy), 0.5);
      }
      float solido(vec2 g) { vec4 c = leggi(g, 1.0); return c.a * (1.0 - cielo(c.rgb)) * (1.0 - step(0.5, paesaggio(g))); }
      void main() {
        vec3 dir = normalize(vW - cameraPosition);
        vec3 g0 = dipinto(vW);
        float z0 = zona(g0.xy);
        ${muri === 3 ? `
        // un raggio che entra nel guscio fuori dal quadro (di lato, oltre il taglio) non vede niente: lì il dipinto
        // finisce come un foglio, e i pezzi di dentro (gradini, cornicioni) sembrerebbero lastre sospese
        if (z0 > 0.5) discard;` : ''}
        float sf0 = sFronte(g0.x);
        bool faccia = abs(g0.z - sf0) < 0.06 && dentro(g0.xy);
        // la faccia dipinta (con l'erba che si piega e un filo di contrasto quando è ingrandita)
        vec2 uv = uvAt(g0.xy);
        float we = texture2D(uErba, uv).r;
        if (we > 0.01) {
          float t = uTempo;
          float onda = sin(t * ${fw(1.6)} + g0.x * 0.035) * 0.65 + sin(t * ${fw(2.7)} + g0.x * 0.13 + 1.3) * 0.35;
          float raffica = 0.6 + 0.4 * sin(t * ${fw(0.37)} + g0.x * 0.004);
          uv.x -= onda * raffica * we * 4.5 / uAtl.x;
        }
        vec4 c0 = texture2D(uMappa, uv);
        float pp = fwidth(g0.x) + fwidth(g0.y);
        if (z0 > 0.0) { ${modoZona === 1 ? 'c0 = mix(c0, vec4(pietra(g0.xy), 1.0), z0);' : 'c0.a *= 1.0 - z0;'} }
        vec3 c0z = c0.rgb;
        // (le zone «piatte» restano disegnate sulla faccia)
        // i buchi segnati a mano (il paesaggio dipinto dentro un pezzo): dalla camera di riferimento ci sono, da un'altra
        // si vede il fondale. Solo quelli: aprire tutti i pixel azzurri farebbe a brandelli le ombre bluastre delle rocce
        // e il paesaggio fra le colonne (pezzi azzurri, verdi e bianchi), che resta dipinto, senza spessore
        float buco = faccia ? paesaggio(g0.xy) : 0.0;
        // quanto il raggio di questa camera scorre sul dipinto attraversando il guscio (0 dalla camera di riferimento):
        // serve solo dove la faccia è vuota o ha un buco (la faccia piena, quasi tutto, non lo calcola)
        // (con i muri a conci, dove il pezzo è sottile il raggio si ferma prima: con meno strada ogni passo è più corto,
        // e le colonnine sottili non vengono prese a caso un pixel sì e uno no)
        float tMax = 0.0, lung = 0.0;
        if (!faccia || c0.a <= 0.2 || buco > 0.0) {
          tMax = clamp((sf0 + ${muri === 3 ? 'vPiega.w * spessore(g0.xy) + 0.03' : 'vPiega.w'} - g0.z) / max(dot(dir, uF), 0.1), 0.05, 2.0 + vPiega.w);
          lung = length(dipinto(vW + dir * tMax).xy - g0.xy);
          c0.a *= 1.0 - buco * smoothstep(3.0, 12.0, lung);
        }
        vec3 P = vW;
        vec4 col;
        if (faccia && c0.a > 0.2) {
          // sul bordo del disegno il colore è mescolato al cielo dipinto: si prende quello di un pixel più dentro (di
          // lato, dietro il bordo c'è la parete, e una riga celeste si vedrebbe)
          if (c0.a < 0.97) {
            vec2 du = vec2(1.5 / uAtl.x, 0.0), dv = vec2(0.0, 1.5 / uAtl.y);
            vec2 gi = vec2(texture2D(uMappa, uv + du).a - texture2D(uMappa, uv - du).a, texture2D(uMappa, uv + dv).a - texture2D(uMappa, uv - dv).a);
            if (dot(gi, gi) > 1e-4) c0.rgb = texture2D(uMappa, uv + normalize(gi) * vec2(2.5 / uAtl.x, 2.5 / uAtl.y)).rgb;
          }
          float k = 1.0 - smoothstep(0.5, 1.2, pp);
          if (k > 0.0) {
            vec3 sfoc = textureLod(uMappa, uv, max(log2(max(pp * 0.5, 1e-4)), 0.0) + 1.5).rgb;
            ${modoZona === 1 ? 'if (z0 > 0.0) sfoc = mix(sfoc, c0z, z0);' : ''}
            c0.rgb = max(c0.rgb + (c0.rgb - sfoc) * 0.7 * k, 0.0);
          }
          col = c0;
        } else {
          // dalla camera di riferimento (il raggio resta sullo stesso pixel) una faccia vuota è vuota fino in fondo
          if (faccia && lung < 0.3) discard;
          // si avanza nel guscio lungo il raggio fino al primo punto pieno (l'ultimo passo cade sul fondo del guscio),
          // un campione ogni due pixel del dipinto attraversati (dalla camera di riferimento ne basta uno)
          float nP = clamp(ceil(lung / 2.0), 1.0, 20.0);
          float dt = tMax / nP;
          float tIn = -1.0, tOut = 0.0;
          if (!faccia && pieno(g0) > 0.5) tIn = 0.0;
          else {
            float t0 = dt * (0.55 + 0.45 * ditherV2(gl_FragCoord.xy));
            for (int k = 0; k < 21; k++) {
              float t = min(t0 + float(k) * dt, tMax - 0.002);
              if (pieno(dipinto(vW + dir * t)) > 0.5) { tIn = t; break; }
              tOut = t;
              if (t >= tMax - 0.002) break;
            }
          }
          if (tIn < 0.0) discard;
          if (tIn > 0.0) for (int k = 0; k < 5; k++) { float tm = 0.5 * (tIn + tOut); if (pieno(dipinto(vW + dir * tm)) > 0.5) tIn = tm; else tOut = tm; }
          P = vW + dir * tIn;
          vec3 g = dipinto(P);
          // normale della parete dal gradiente della trasparenza del disegno (verso il vuoto), presa un po' sfocata
          ${muri === 3 ? `
          // (anche i buchi di cielo e di paesaggio dipinti dentro il pezzo sono vuoto: le loro pareti guardano lì)
          float ax1 = solido(g.xy + vec2(3.0, 0.0)), ax0 = solido(g.xy - vec2(3.0, 0.0));
          float ay1 = solido(g.xy + vec2(0.0, 3.0)), ay0 = solido(g.xy - vec2(0.0, 3.0));` : `
          float ax1 = leggi(g.xy + vec2(3.0, 0.0), 1.0).a, ax0 = leggi(g.xy - vec2(3.0, 0.0), 1.0).a;
          float ay1 = leggi(g.xy + vec2(0.0, 3.0), 1.0).a, ay0 = leggi(g.xy - vec2(0.0, 3.0), 1.0).a;`}
          vec2 gr = vec2(ax1 - ax0, ay1 - ay0);
          vec2 o = length(gr) > 0.02 ? -normalize(gr) : vec2(0.0, -1.0);
          ${muri === 0 ? `
          // dove il quadro taglia il pezzo (la colonna al bordo sinistro) la parete è il taglio, dritta: le righe più
          // chiare dipinte lì vicino (il sole sulla colonna) non diventano gradini con le pareti di traverso
          float taglio = zona(g.xy - vec2(9.0, 0.0));
          if (taglio > 0.5) o = vec2(-1.0, 0.0);` : ''}
          ${muri === 3 ? `
          // dove il quadro taglia un pilastro non c'è parete: il dipinto lì finisce come un foglio (una fetta di
          // pilastro, vista dalle camere ai lati, sarebbe una cosa che il dipinto non ha)
          if (zona(g.xy + o * 4.0) > 0.5) discard;` : ''}
          vec3 nW = normalize(o.x * uR - o.y * uU);
          // il disegno della faccia girato attorno allo spigolo: a una profondità d il pixel che sta d all'interno, lungo
          // l'asse più vicino alla normale (così un bordo frastagliato non rigira il disegno di sbieco); se lì il disegno è
          // già finito, a metà strada; altrimenti il colore medio vicino allo spigolo
          vec2 oa = abs(o.x) > abs(o.y) ? vec2(sign(o.x), 0.0) : vec2(0.0, sign(o.y));
          float d = g.z - sFronte(g.x);
          ${muri === 3 ? `
          vec3 bc;
          ${glslConci(false)}` : muri === 2 ? `
          // il disegno della faccia girato attorno allo spigolo, ma senza andare lontano dallo spigolo: avanti e indietro
          // entro 30 pixel (oltre, il disegno di un'altra cosa farebbe strisce); l'edera e i fiori diventano pietra
          float dp = d * uPxM;
          float pq = 30.0 - abs(mod(dp, 60.0) - 30.0);
          vec4 bw = leggi(g.xy - oa * (3.5 + pq), 0.6);
          if (bw.a < 0.95) bw = leggi(g.xy - oa * (3.5 + 0.4 * pq), 0.6);
          if (bw.a < 0.95) bw = leggi(g.xy - o * 4.0, 1.0);
          vec3 bc = bw.a < 0.9 ? vec3(0.3, 0.32, 0.36) : bw.rgb;
          float lum = dot(bc, vec3(0.3, 0.59, 0.11));
          float veg = max(smoothstep(0.012, 0.05, bc.g - max(bc.r, bc.b)), smoothstep(0.1, 0.28, min(bc.r, bc.g) - bc.b));
          bc = mix(bc, vec3(lum) * vec3(0.95, 0.98, 1.05) * 1.15, veg);
          float ap = abs(o.x) > abs(o.y) ? g.y : g.x;
          float su = smoothstep(0.45, 0.85, nW.y);
          if (su > 0.0) bc = mix(bc, vec3(0.16, 0.25, 0.05), su * smoothstep(0.42, 0.68, rumore(vec2(ap, dp) * 0.045)) * 0.7);` : muri === 1 ? `
          // muri a conci: il colore della pietra appena dentro lo spigolo (l'edera e i fiori diventano pietra, i pixel di
          // bordo mescolati al cielo non si usano) allungato in profondità, diviso in conci sfalsati ognuno col suo tono;
          // sulle facce in su qualche chiazza di muschio
          vec4 e1 = leggi(g.xy - o * 3.5, 0.8);
          vec4 e2 = leggi(g.xy - o * 8.0, 1.4);
          vec4 e3 = leggi(g.xy - o * 15.0, 2.0);
          vec3 bc = e1.a > 0.9 ? e1.rgb : (e2.a > 0.9 ? e2.rgb : (e3.a > 0.9 ? e3.rgb : vec3(0.3, 0.32, 0.36)));
          float lum = dot(bc, vec3(0.3, 0.59, 0.11));
          float veg = max(smoothstep(0.012, 0.05, bc.g - max(bc.r, bc.b)), smoothstep(0.1, 0.28, min(bc.r, bc.g) - bc.b));
          bc = mix(bc, vec3(lum) * vec3(0.95, 0.98, 1.05) * 1.1, veg);
          float ap = abs(o.x) > abs(o.y) ? g.y : g.x;
          float dp = d * uPxM;
          float corso = floor(ap / 26.0);
          float hc = hash12(vec2(corso, 3.3));
          float q = (dp + hc * 40.0) / (32.0 + 22.0 * hc);
          float hb = hash12(vec2(corso, floor(q)) + 0.7);
          float gq = 1.0 - smoothstep(0.0, 0.06, min(fract(q), 1.0 - fract(q)));
          float gro = 1.0 - smoothstep(0.0, 0.05, min(fract(ap / 26.0), 1.0 - fract(ap / 26.0)));
          bc *= (0.86 + 0.24 * hb) * (1.0 - 0.4 * max(gq, gro * 0.6));
          float su = smoothstep(0.45, 0.85, nW.y);
          if (su > 0.0) bc = mix(bc, vec3(0.16, 0.25, 0.05) * (0.8 + 0.5 * hb), su * smoothstep(0.42, 0.68, rumore(vec2(ap, dp) * 0.045)) * 0.75);` : `
          // (i pixel di bordo, mescolati al cielo dipinto, non si usano: farebbero righe celesti.) Sul taglio del quadro il
          // disegno girato faceva strisce lunghe (le righe di sole dipinte sul fianco della colonna): lì la parete è a conci
          // dipinti, come i pilastri delle Rovine visti di lato.
          vec3 bc;
          if (taglio > 0.5) {
            ${glslConci(granaFianco)}
          } else {
            vec4 bw = leggi(g.xy - oa * (3.5 + d * uPxM), 0.3);
            if (bw.a < 0.95) bw = leggi(g.xy - oa * (3.5 + 0.45 * d * uPxM), 0.3);
            bc = bw.a < 0.95 ? leggi(g.xy - o * 5.0, 2.2).rgb : bw.rgb;
          }`}
          float L = dot(nW, uSole);
          vec3 c = bc * mix(vec3(0.6, 0.64, 0.8), vec3(1.04, 1.0, 0.95), smoothstep(-0.3, 0.55, L));
          c *= 1.0 - ${muri === 3 ? '0.25' : '0.15'} * clamp(d / prof(g.xy), 0.0, 1.0);
          // lo spigolo: un filo di luce dalla parte del sole, un filo scuro dall'altra
          float sp = 1.0 - smoothstep(0.0, 0.035, d);
          c *= mix(1.0, L > 0.15 ? 1.12 : 0.8, sp);
          col = vec4(c, 1.0);
        }
        vec4 cp = uProj * viewMatrix * vec4(P, 1.0);
        gl_FragDepth = 0.5 * cp.z / cp.w + 0.5;
        gl_FragColor = col;
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: true, depthTest: true, side: THREE.FrontSide,
  }));
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.renderOrder = -50;
  // la profondità scritta nello shader vuole la proiezione della camera che disegna
  m.onBeforeRender = (_r, _s, camera) => { mat.uniforms.uProj.value.copy(camera.projectionMatrix); };
  quandoPronte(m, [mappa, erba]);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Pezzi di scena comuni alle due arene
// ---------------------------------------------------------------------------------------------
const liscio01 = (a, b, x) => liscio(a, b, x);
// Normali «a spigoli» (la geometria diventa non indicizzata): ogni vertice prende la media delle normali dei triangoli
// attorno che non girano più dell'angolo dato rispetto al suo. I piani tagliati di una roccia restano piani netti, con
// lo spigolo vivo, come le rocce dipinte a sfaccettature; le parti tonde restano lisce.
function normaliSpigoli(geo, angolo = 0.6) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const P = g.attributes.position, nT = P.count / 3;
  const fn = new Float32Array(nT * 3), fa = new Float32Array(nT);
  for (let t = 0; t < nT; t++) {
    _a.fromBufferAttribute(P, 3 * t); _b.fromBufferAttribute(P, 3 * t + 1); _q.fromBufferAttribute(P, 3 * t + 2);
    _n.subVectors(_b, _a).cross(_d.subVectors(_q, _a));
    fa[t] = _n.length(); _n.normalize();
    fn[3 * t] = _n.x; fn[3 * t + 1] = _n.y; fn[3 * t + 2] = _n.z;
  }
  const gruppi = new Map();
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 1e4)}|${Math.round(P.getY(i) * 1e4)}|${Math.round(P.getZ(i) * 1e4)}`;
    (gruppi.get(k) ?? gruppi.set(k, []).get(k)).push(i);
  }
  const N = new Float32Array(P.count * 3), cosA = Math.cos(angolo);
  for (const lista of gruppi.values()) {
    for (const i of lista) {
      const ti = Math.floor(i / 3);
      let nx = 0, ny = 0, nz = 0;
      for (const j of lista) {
        const tj = Math.floor(j / 3);
        if (fn[3 * ti] * fn[3 * tj] + fn[3 * ti + 1] * fn[3 * tj + 1] + fn[3 * ti + 2] * fn[3 * tj + 2] < cosA) continue;
        nx += fn[3 * tj] * fa[tj]; ny += fn[3 * tj + 1] * fa[tj]; nz += fn[3 * tj + 2] * fa[tj];
      }
      const L = Math.hypot(nx, ny, nz) || 1;
      N[3 * i] = nx / L; N[3 * i + 1] = ny / L; N[3 * i + 2] = nz / L;
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}
// Roccia: una palla bozzata tagliata da piani quasi verticali (le pareti) e da due o tre piani inclinati in cima (una
// cresta o una punta, mai un sopra piatto); il fondo interrato. Raggio circa 1, da y -0,45 a circa +0,7.
function geoRoccia(seme, { dettaglio = 2, pareti = 8, cime = 3 } = {}) {
  const k = `roccia|${seme}|${dettaglio}|${pareti}|${cime}`;
  if (CACHE_MASSI.has(k)) return CACHE_MASSI.get(k);
  const g = unisciVertici(new THREE.IcosahedronGeometry(1, dettaglio));
  const p = g.attributes.position;
  const rnd = casuale(seme * 7919 + 17);
  const piani = [];
  for (let i = 0; i < pareti; i++) {
    const a = (i / pareti) * 2 * PI + (rnd() - 0.5) * 0.7;
    piani.push([new THREE.Vector3(Math.cos(a), (rnd() - 0.45) * 0.5, Math.sin(a)).normalize(), 0.62 + rnd() * 0.25]);
  }
  for (let i = 0; i < cime; i++) {
    const a = rnd() * 2 * PI, inc = 0.35 + rnd() * 0.6;
    piani.push([new THREE.Vector3(Math.cos(a) * inc, 1, Math.sin(a) * inc).normalize(), 0.5 + rnd() * 0.25]);
  }
  const bozzi = Array.from({ length: 6 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() * 0.8 - 0.1, rnd() - 0.5).normalize(), 0.12 + rnd() * 0.22]);
  const f = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    _p.fromBufferAttribute(p, i);
    let s = 1 + 0.08 * Math.sin(_p.x * 4.1 + _p.y * 2.7 + f) + 0.06 * Math.sin(_p.z * 5.3 - _p.y * 3.9 + f);
    for (const [d, a] of bozzi) s += a * Math.max(0, _p.dot(d)) ** 3;
    _p.multiplyScalar(s);
    for (let r = 0; r < 2; r++) for (const [n, d] of piani) { const e = _p.dot(n) - d; if (e > 0) _p.addScaledVector(n, -e); }
    // facce non del tutto piane e qualche venatura orizzontale, come le rocce dipinte
    _p.multiplyScalar(1 + 0.04 * Math.sin(_p.x * 3.3 + _p.z * 2.1 + f) + 0.022 * Math.sin(_p.y * 13.0 + _p.x * 1.7));
    p.setXYZ(i, _p.x, Math.max(-0.45, _p.y), _p.z);
  }
  g.computeVertexNormals();
  // (i piani dei tagli con lo spigolo vivo: le rocce dipinte sono a facce, non palle lisce)
  const gs = normaliSpigoli(g, 0.55);
  g.dispose();
  CACHE_MASSI.set(k, gs);
  return gs;
}
// Roccia nel mondo, scalata e girata; più scura in basso (contatto col suolo: dal fondo della roccia, oppure, per i
// sassi incastrati in un'altra roccia, dal pavimento). Restituisce geometria e matrice.
function masso(ins, seme, x, y, z, sx, sy, sz, { ry = 0, rx = 0, rz = 0, colore, muschio = 0.5, bagnato = 0, dettaglio = 2, pareti = 8, cime = 3, suolo = false, grande = false }) {
  const g = geoRoccia(seme, { dettaglio, pareti, cime });
  const m = matrice(x, y, z, rx, ry, rz, sx, sy, sz);
  const f = seme * 1.7;
  ins.aggiungi(g, m,
    (w, n, l) => per(typeof colore === 'function' ? colore(w, n, l) : colore, 0.9 + 0.1 * Math.sin(l.x * 2.3 + f) * Math.sin(l.z * 1.9 + l.y * 1.3 + f) + 0.06 * Math.sin(l.y * 5.1 + f)),
    (w, n, l) => [suolo ? 0.28 * (1 - liscio01(-0.05, 0.16, w.y)) : 0.3 * (1 - liscio01(-0.45, 0.05, l.y)), muschio, bagnato, (grande ? 3 : 0) + (seme % 97) / 97]);
  return { g, m };
}
// Punti di una geometria (portata nel mondo da m) con la normale rivolta in su: dove crescono erba e felci.
function puntiSopra(geo, m, k, rnd, minY = 0.72) {
  const P = geo.attributes.position, N = geo.attributes.normal;
  _m3.getNormalMatrix(m);
  const cand = [];
  for (let i = 0; i < P.count; i++) {
    _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
    if (_n.y > minY) cand.push(i);
  }
  const out = [];
  for (let j = 0; j < k && cand.length; j++) {
    const i = cand[Math.floor(rnd() * cand.length)];
    _p.fromBufferAttribute(P, i).applyMatrix4(m);
    _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
    out.push([_p.x, _p.y, _p.z, _n.x, _n.y, _n.z]);
  }
  return out;
}
// Punti sui fianchi rivolti verso la camera (per l'edera che pende).
function puntiFronte(geo, m, k, rnd, sopraY) {
  const P = geo.attributes.position, N = geo.attributes.normal;
  _m3.getNormalMatrix(m);
  const cand = [];
  for (let i = 0; i < P.count; i++) {
    _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
    _p.fromBufferAttribute(P, i).applyMatrix4(m);
    if (_n.z > 0.45 && Math.abs(_n.y) < 0.45 && _p.y > sopraY) cand.push([_p.x, _p.y, _p.z, _n.x, _n.y, _n.z]);
  }
  const out = [];
  for (let j = 0; j < k && cand.length; j++) out.push(cand[Math.floor(rnd() * cand.length)]);
  return out;
}
// Cornice sul bordo dietro del pavimento: blocchi bassi in fila, qualche buco con l'erba, qualcuno storto o scheggiato.
// tratti: [[x0, x1, hMin, hMax, { L, prof, buchi, storti, muschio, erba }], ...] (h: quanto sporgono dal pavimento;
// l'oggetto in fondo è facoltativo e cambia i valori di tutta la cornice solo per quel tratto).
// mondo: i blocchi prendono il colore delle lastre dipinte (materialePietra con o.mondo, aDati.w da 2 in su);
// altrimenti tipo dice la pietra: 0 roccia (schegge forti), 1 pietra squadrata (schegge leggere, aDati.w da 1 a 2).
// dipinto: pietre squadrate con la pietra del dipinto sulle facce (geoPietra e dipingiPietra, aDati.w da 5).
function cornice(pietra, verde, rnd, bordo, tratti, { colore = [1, 1, 1], prof = [0.34, 0.5], muschio = 0.5, erba, fiore = null, fiori = 0,
  buchi = 0.12, L = [0.55, 1.5], storti = 0.2, conErba = 0.45, mondo = false, tipo = 0, dipinto = null }) {
  let seme = 400;
  for (const [x0, x1, h0, h1, o = {}] of tratti) {
    const pr = o.prof ?? prof, Lr = o.L ?? L, bu = o.buchi ?? buchi, st = o.storti ?? storti, mus = o.muschio ?? muschio, ce = o.erba ?? conErba;
    let x = x0;
    while (x < x1 - 0.25) {
      const Lb = Math.min(x1 - x, Lr[0] + rnd() * (Lr[1] - Lr[0]));
      const zb = zBordo(bordo, x + Lb / 2);
      if (rnd() < bu) {
        const xb = x + 0.1 + rnd() * 0.3;
        ciuffo(verde, rnd, xb, 0, zb + 0.1, { n: 7 + Math.floor(rnd() * 5), alto: 0.18 + rnd() * 0.16 + (h0 + h1) * 0.4, ...erba, fiore, fiori });
        x += 0.2 + rnd() * 0.45;
        continue;
      }
      const h = h0 + (h1 - h0) * rnd() ** 1.3;
      const d = pr[0] + (pr[1] - pr[0]) * rnd();
      const H = h + 0.35;
      const xc = x + Lb / 2;
      const storto = rnd() < st;
      const geo = dipinto ? dipingiPietra(geoPietra(Lb - 0.02, H, d, seme++, { schegge: storto ? 4 : 2, passo: 0.1 }), rnd, dipinto, { dim: [Lb - 0.02, H, d] })
        : geoBlocco(Lb - 0.035, H, d, seme++, { smusso: Math.min(0.045, h * 0.6 + 0.01), schegge: storto ? 4 : 2, ruvido: 0.01 });
      // il retro del blocco a filo del bordo (sotto non c'è più niente), il davanti sulle lastre
      const m = matrice(xc, h - H / 2 + (storto ? -0.02 - rnd() * 0.05 : 0), zb - 0.02 + d / 2,
        storto ? (rnd() - 0.5) * 0.12 : (rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.05, storto ? (rnd() - 0.5) * 0.1 : (rnd() - 0.5) * 0.02);
      const tinta = per(typeof colore === 'function' ? colore(xc) : colore, 0.9 + rnd() * 0.16);
      const mu = mus * (0.6 + 0.8 * rnd());
      const sm = (dipinto ? 5 : mondo ? 2 : tipo) + rnd() * 0.9;
      pietra.aggiungi(geo, m, tinta, (w) => [0.3 * (1 - liscio01(-0.02, 0.12, w.y)), mu, 0, sm], !!dipinto);
      geo.dispose();
      // erba davanti ai blocchi, dove il blocco tocca le lastre
      if (rnd() < ce) ciuffo(verde, rnd, xc + (rnd() - 0.5) * Lb * 0.8, 0, zb + d + 0.02 + rnd() * 0.04, { n: 5 + Math.floor(rnd() * 4), alto: 0.1 + rnd() * 0.1 + h * 0.5, ...erba, dir: PI / 2, fiore, fiori });
      x += Lb;
    }
  }
}

// Il bordo rotto modellato, sulle celle di bordoRotto: ogni lastra intera o sporgente è una lastra spessa e scheggiata
// col colore delle lastre dipinte, appena sollevata e storta (qualcuna spaccata in due, qualcuna sollevata da una parte,
// quelle che sporgono pendono verso il vuoto); dove manca, in fondo al buco restano lo strato di sotto e i cocci, e ci
// cresce qualcosa; nelle fessure tra le lastre erba e felci, cuscini di muschio, sassi e qualche scheggia rimasta in
// piedi. Tutto basso: la sagoma del bordo diventa irregolare senza coprire il dipinto.
function lastreBordo(pietra, verde, rnd, celle, { zB = -0.6, bagnato = 0, muschio = 0.5, tinta = [1, 1, 1], erba, coloriFelce, fiore = null, fiori = 0,
  felci = 0.3, ciuffi = 0.6, cuscini = 0.35, sassi = 1.5, massi = 0.15, storte = 0.3, schegge = 0.15, seme = 900 } = {}) {
  let s = seme;
  const tono = () => per(tinta, 0.8 + rnd() * 0.18);
  // sasso o masso (r: raggio), un poco interrato; mu: muschio
  const sasso = (x, z, r, { mu = muschio, y = 0, piatto = 0.6 } = {}) => {
    const g = masso(pietra, s++, x, y - r * 0.12, z, r * (1 + rnd() * 0.4), r * (piatto + rnd() * 0.25), r * (0.85 + rnd() * 0.35),
      { ry: rnd() * 2 * PI, colore: tono(), muschio: mu, bagnato, dettaglio: r > 0.12 ? 2 : 1, pareti: 7, cime: 2, suolo: true });
    return g;
  };
  const erbetta = (x, y, z, alto) => ciuffo(verde, rnd, x, y, z, { n: 8 + Math.floor(rnd() * 8), alto, apertura: 0.7, ...erba, fiore, fiori });
  const felcetta = (x, y, z, lung, dir = null) => felce(verde, rnd, x, y, z, { fronde: 5 + Math.floor(rnd() * 3), lung, scuro: coloriFelce[0], chiaro: coloriFelce[1], dir });
  for (let i = 0; i < celle.length; i++) {
    const [x0, x1, z, tipo] = celle[i];
    const L = x1 - x0;
    if (tipo === 1) {
      // il buco: lo strato di sotto (scuro e bagnato) un palmo più giù, i cocci, un ciuffo che ci cresce
      const d = z - zB + 0.2, sm = 0.3 + rnd() * 0.5;
      const gb = geoBlocco(L - 0.03, 0.3, d, s++, { smusso: 0.04, schegge: 3, ruvido: 0.02 });
      pietra.aggiungi(gb, matrice((x0 + x1) / 2, -0.27, z + 0.15 - d / 2, (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06),
        per(tono(), 0.7), [0.35, muschio * 1.4, bagnato, sm]);
      gb.dispose();
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) sasso(x0 + L * (0.12 + 0.76 * rnd()), z - 0.06 - rnd() * Math.max(0.05, z - zB - 0.1), 0.06 + rnd() * 0.1, { y: -0.12, mu: muschio * 1.3 });
      if (rnd() < 0.75) {
        if (rnd() < 0.5) felcetta(x0 + L * (0.25 + 0.5 * rnd()), -0.12, z - 0.12, 0.32 + rnd() * 0.22);
        else erbetta(x0 + L * (0.25 + 0.5 * rnd()), -0.12, z - 0.1, 0.25 + rnd() * 0.15);
      }
      continue;
    }
    // la lastra, o i due pezzi di una lastra spaccata
    const parti = L > 0.8 && rnd() < 0.35 ? (() => { const xm = x0 + L * (0.38 + rnd() * 0.24); return [[x0, xm], [xm, x1]]; })() : [[x0, x1]];
    for (const [a, b] of parti) {
      const w = b - a - 0.035 - rnd() * 0.04;
      const over = tipo === 2 ? 0.03 : 0.03 + rnd() * 0.06;          // il retro un poco oltre il bordo del pavimento
      const d = 0.5 + rnd() * 0.32, sp = 0.13 + rnd() * 0.09;
      const g = geoLastra(w, d, sp, s++);
      const storta = rnd() < storte;
      // a filo del pavimento (sono le sue ultime lastre); qualcuna sollevata da una parte (le radici, il gelo) o, se
      // sporge, piegata verso il vuoto
      const rx = tipo === 2 ? -(0.06 + rnd() * 0.1) : storta ? (rnd() - 0.65) * 0.26 : (rnd() - 0.5) * 0.04;
      const rz = storta ? (rnd() < 0.5 ? -1 : 1) * (0.08 + rnd() * 0.16) : (rnd() - 0.5) * 0.04;
      const y = -sp + 0.008 + (storta ? 0.015 + rnd() * 0.04 + Math.abs(rz) * w * 0.3 : rnd() * 0.012);
      const m = matrice((a + b) / 2, y, z - over + d / 2, rx, (rnd() - 0.5) * 0.08, rz);
      const mu = muschio * (0.5 + rnd()), sm = 2 + rnd() * 0.9, bg = bagnato * (0.6 + 0.4 * rnd());
      pietra.aggiungi(g, m, tono(), (wp) => [0.3 * (1 - liscio01(-0.16, 0.02, wp.y)), mu, bg, sm]);
      g.dispose();
    }
    // sulla fessura con la lastra dopo: un cespo d'erba, felci, muschio, sassi, una scheggia in piedi
    const xj = x1 + (rnd() - 0.5) * 0.06;
    if (rnd() < ciuffi) {
      const nc = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < nc; k++) erbetta(xj + (rnd() - 0.5) * 0.22, 0.0, z + 0.04 + rnd() * 0.22, (0.2 + rnd() * 0.24) * (k ? 0.75 : 1));
    }
    if (rnd() < felci) felcetta(xj, 0.0, z + 0.05 + rnd() * 0.12, 0.36 + rnd() * 0.3);
    // e nella fessura col vuoto, dietro la lastra
    if (rnd() < ciuffi * 0.6) erbetta(x0 + L * (0.2 + 0.6 * rnd()), -0.02, z - 0.02, 0.2 + rnd() * 0.2);
    if (rnd() < cuscini) sasso(xj + (rnd() - 0.5) * 0.2, z + 0.12 + rnd() * 0.3, 0.07 + rnd() * 0.07, { mu: 1.4, piatto: 0.35, y: 0.02 });
    if (rnd() < massi) {
      // un gruppo di massi bagnati col muschio sul bordo (rompe la linea): uno grande, due o tre piccoli, l'erba e una
      // felce tra l'uno e l'altro
      const r = 0.18 + rnd() * 0.17, xm = x0 + L * (0.25 + 0.5 * rnd()), zm = z + 0.02 + rnd() * 0.08;
      const mm = sasso(xm, zm, r, { mu: muschio * 1.3, piatto: 0.8 });
      for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) {
        const a = rnd() * 2 * PI;
        sasso(xm + Math.cos(a) * r * 1.15, zm + Math.abs(Math.sin(a)) * r * 0.9, r * (0.3 + rnd() * 0.3), { mu: muschio * 1.2, piatto: 0.7 });
      }
      for (const [px, py, pz] of puntiSopra(mm.g, mm.m, 1 + Math.floor(rnd() * 2), rnd, 0.75)) erbetta(px, py - 0.02, pz, 0.14 + rnd() * 0.14);
      if (rnd() < 0.6) felcetta(xm + (rnd() < 0.5 ? -1 : 1) * r * 1.2, 0.0, zm + r * 0.5, 0.34 + rnd() * 0.26);
      else erbetta(xm + (rnd() < 0.5 ? -1 : 1) * r * 1.2, 0.0, zm + r * 0.4, 0.26 + rnd() * 0.2);
    }
    if (rnd() < schegge) {
      // un pezzo di lastra rimasto in piedi, inclinato
      const w = 0.2 + rnd() * 0.18, sp = 0.07 + rnd() * 0.04;
      const g = geoLastra(w, 0.18 + rnd() * 0.12, sp, s++);
      pietra.aggiungi(g, matrice(xj + 0.1, -0.02, z + 0.12, -(0.55 + rnd() * 0.5), rnd() * PI, (rnd() - 0.5) * 0.5), tono(), [0.12, muschio, bagnato, 2 + rnd() * 0.9]);
      g.dispose();
    }
    const nS = Math.floor(sassi * (0.4 + rnd()));
    for (let k = 0; k < nS; k++) sasso(x0 + rnd() * L, z + 0.5 + rnd() * 0.45, 0.025 + rnd() * 0.04, { y: 0.0 });
  }
}
// Erba che pende da un bordo: lame che escono di poco (verso dir, nel piano xz) e ricadono, chiare in punta.
function erbaPendente(ins, rnd, x, y, z, { n = 8, lungo = 0.5, largo = 0.026, dir = PI / 2, sparso = 0.25, base, punta }) {
  for (let k = 0; k < n; k++) {
    const a = dir + (rnd() - 0.5) * 1.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    const L = lungo * (0.45 + 0.75 * rnd());
    const bx = x + (rnd() - 0.5) * sparso, bz = z + (rnd() - 0.5) * sparso * 0.4;
    const fase = rnd(), w = largo * (0.7 + 0.6 * rnd());
    const seg = 5, ids = [];
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      const out = L * 0.32 * (1 - (1 - t) ** 2), dy = L * (0.14 * t - 1.05 * t * t);
      const px = bx + ca * out, py = y + dy, pz = bz + sa * out;
      const ww = w * 0.5 * (1 - t) ** 0.8 + 0.002;
      const sx = -sa, sz = ca;
      const c = misto(base, punta, t ** 0.9);
      const d = [0.15 + 0.85 * t ** 1.2, fase, L, 0];
      ids.push(ins.vertice(px - sx * ww, py, pz - sz * ww, ca * 0.6, 0.6, sa * 0.6, c, d), ins.vertice(px + sx * ww, py, pz + sz * ww, ca * 0.6, 0.6, sa * 0.6, c, d));
    }
    for (let j = 0; j < seg; j++) { const a0 = ids[2 * j], a1 = ids[2 * j + 1], b0 = ids[2 * j + 2], b1 = ids[2 * j + 3]; ins.tri(a0, a1, b0); ins.tri(a1, b1, b0); }
  }
}

// --- rovine: blocchi squadrati (aDati.w da 1 a 2: pietra squadrata, schegge leggere) ---
// he: le mezze misure del blocco (nel suo riferimento): gli spigoli più scuri, come i giunti in ombra dei conci dipinti.
const datiBlocco = (mu, sm, y0 = 0, alto = 0.25, he = null) => (w, n, l) => {
  let inc = 0.26 * (1 - liscio01(y0 - 0.02, y0 + alto, w.y));
  if (he) {
    const k = liscio01(0.7, 1, Math.abs(l.x) / he[0]) + liscio01(0.7, 1, Math.abs(l.y) / he[1]) + liscio01(0.7, 1, Math.abs(l.z) / he[2]);
    inc += 0.34 * liscio01(1.1, 2.0, k);
  }
  return [Math.min(0.6, inc), mu, 0, sm];
};
// Pilastro di blocchi impilati con la base in (x, 0, z): ogni corso un blocco appena sfalsato e girato; gli ultimi
// corsi rotti (più piccoli, storti, scheggiati). Restituisce l'altezza e il punto in cima.
function pilastro(pietra, rnd, x, z, { w = 0.9, d = 0.9, corsi = 6, hCorso = [0.4, 0.52], ry = 0, rotti = 2, seme = 1, muschio = 0.4, tinta = [1, 1, 1], y0 = 0 }) {
  let y = y0, s = seme * 37;
  const c = Math.cos(ry), sn = Math.sin(ry);
  let cima = [x, y0, z];
  for (let k = 0; k < corsi; k++) {
    const h = hCorso[0] + rnd() * (hCorso[1] - hCorso[0]);
    const rotto = k >= corsi - rotti;
    const ww = w * (rotto ? 0.55 + rnd() * 0.4 : 0.96 + rnd() * 0.06);
    const dd = d * (rotto ? 0.55 + rnd() * 0.4 : 0.96 + rnd() * 0.06);
    const geo = geoBlocco(ww, h - 0.025, dd, s++, { smusso: 0.05, schegge: rotto ? 5 : 2, ruvido: 0.014 });
    const ox = (rnd() - 0.5) * (rotto ? (w - ww) : 0.05), oz = (rnd() - 0.5) * (rotto ? (d - dd) : 0.05);
    const px = x + ox * c + oz * sn, pz = z - ox * sn + oz * c;
    const m = matrice(px, y + h / 2 - (rotto ? 0.02 : 0), pz, rotto ? (rnd() - 0.5) * 0.12 : 0, ry + (rnd() - 0.5) * (rotto ? 0.3 : 0.05), rotto ? (rnd() - 0.5) * 0.12 : 0);
    pietra.aggiungi(geo, m, per(tinta, 0.84 + rnd() * 0.24), datiBlocco(muschio * (0.5 + rnd()), 1 + rnd() * 0.9, y0, 0.25, [ww / 2, (h - 0.025) / 2, dd / 2]));
    geo.dispose();
    y += h;
    cima = [px, y, pz];
  }
  return { h: y - y0, cima };
}
// Concio d'arco: un blocco piegato sull'arco (centro dell'arco nell'origine, nel piano xy, profondità lungo z).
function geoConcio(r0, r1, a0, a1, prof, seme) {
  const Rm = (r0 + r1) / 2;
  const g = geoBlocco(Rm * (a1 - a0) - 0.025, r1 - r0, prof, seme, { smusso: 0.04, schegge: 2, ruvido: 0.012 });
  const p = g.attributes.position;
  const am = (a0 + a1) / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const a = am - x / Rm, r = Rm + y;
    p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}
// Arco rotto: due pilastri e l'arco di conci, qualcuno caduto (mancano: indici dei conci che non ci sono).
// (x, z): centro alla base; ry: rotazione (0: l'arco guarda verso +z); luce: distanza tra i pilastri.
function arcoRotto(pietra, rnd, x, z, { ry = 0, luce = 2.6, w = 0.85, d = 0.85, corsiSx = 6, corsiDx = 6, conci = 11, mancano = [], seme = 1, muschio = 0.45, tinta = [1, 1, 1] }) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const off = luce / 2 + w / 2;
  const pS = pilastro(pietra, rnd, x - off * c, z + off * sn, { w, d, corsi: corsiSx, ry, rotti: 0, seme: seme * 3 + 1, muschio, tinta });
  const pD = pilastro(pietra, rnd, x + off * c, z - off * sn, { w, d, corsi: corsiDx, ry, rotti: 0, seme: seme * 3 + 2, muschio, tinta });
  const yI = Math.min(pS.h, pD.h);
  const r0 = luce / 2, r1 = luce / 2 + 0.5;
  const mA = matrice(x, yI, z, 0, ry, 0);
  for (let i = 0; i < conci; i++) {
    if (mancano.includes(i)) continue;
    const a0 = (PI * i) / conci, a1 = (PI * (i + 1)) / conci;
    const g = geoConcio(r0, r1, a0, a1, d * 0.96, seme * 50 + i);
    const m = mA.clone().multiply(matrice(0, 0, 0, 0, 0, (rnd() - 0.5) * 0.03));
    pietra.aggiungi(g, m, per(tinta, 0.9 + rnd() * 0.16), datiBlocco(muschio * (0.5 + rnd()), 1 + rnd() * 0.9, 0));
    g.dispose();
  }
  return { yI, r1, pS, pD };
}
// Muretto di blocchi lungo una spezzata [[x, z], ...] (il davanti verso +z a sinistra del cammino): corsi sfalsati,
// la cima rotta (qualche blocco manca, gli ultimi storti).
function muretto(pietra, verde, rnd, punti, { corsi = 2, hCorso = [0.32, 0.42], prof = [0.5, 0.65], L = [0.7, 1.2], buchi = 0.2, seme = 1, muschio = 0.5, tinta = [1, 1, 1], erba = null, fiore = null, fiori = 0, y0 = 0 }) {
  let s = seme * 71;
  for (let k = 0; k + 1 < punti.length; k++) {
    const [xa, za] = punti[k], [xb, zb] = punti[k + 1];
    const lung = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / lung, uz = (zb - za) / lung;
    const ry = Math.atan2(-uz, ux);
    let y = y0;
    for (let c = 0; c < corsi; c++) {
      const h = hCorso[0] + rnd() * (hCorso[1] - hCorso[0]);
      const cima = c === corsi - 1;
      let t = c % 2 ? -rnd() * 0.4 : 0;
      while (t < lung - 0.2) {
        const Lb = Math.min(lung - Math.max(t, 0), L[0] + rnd() * (L[1] - L[0]));
        const t0 = Math.max(t, 0);
        if (cima && rnd() < buchi) { t += Lb; continue; }
        const dd = prof[0] + rnd() * (prof[1] - prof[0]);
        const geo = geoBlocco(Lb - 0.03, h - 0.02, dd, s++, { smusso: 0.045, schegge: cima ? 4 : 2, ruvido: 0.013 });
        const tc = t0 + (Lb - 0.03) / 2;
        const storto = cima && rnd() < 0.35;
        const m = matrice(xa + ux * tc, y + h / 2 - (storto ? 0.03 : 0), za + uz * tc, storto ? (rnd() - 0.5) * 0.14 : 0, ry + (rnd() - 0.5) * 0.04, storto ? (rnd() - 0.5) * 0.12 : 0);
        pietra.aggiungi(geo, m, per(tinta, 0.84 + rnd() * 0.24), datiBlocco(muschio * (0.5 + rnd()), 1 + rnd() * 0.9, y0, 0.25, [(Lb - 0.03) / 2, (h - 0.02) / 2, dd / 2]));
        geo.dispose();
        if (cima && erba && rnd() < 0.4) ciuffo(verde, rnd, xa + ux * tc, y + h - 0.02, za + uz * tc, { n: 6 + Math.floor(rnd() * 5), alto: 0.18 + rnd() * 0.16, ...erba, fiore, fiori });
        t = t0 + Lb;
      }
      y += h;
    }
    // erba ai piedi, davanti
    if (erba) for (let j = 0; j < lung * 1.5; j++) {
      const t = rnd() * lung, nx = -uz, nz = ux;
      ciuffo(verde, rnd, xa + ux * t + nx * (0.35 + rnd() * 0.2), y0, za + uz * t + nz * (0.35 + rnd() * 0.2), { n: 7 + Math.floor(rnd() * 5), alto: 0.2 + rnd() * 0.2, ...erba, fiore, fiori });
    }
  }
}
// Il muretto crollato sul bordo dietro i lottatori (Rovine): pietre squadrate con la pietra del dipinto sulle facce
// (dipinto: i conci dell'atlante), di misure diverse; a tratti un corso solo, a tratti due (quelli di sopra a cavallo
// delle fughe di sotto, rotti alle estremità), due monconi più alti; buchi larghi coi cocci e una pietra caduta in
// avanti, inclinata nel buco; fughe strette e scure, l'erba e i fiori gialli che escono dalle fughe e dalle cime, il
// muschio sulle cime e nelle fughe; qua e là un rocchio di colonna caduto lungo il bordo. Il retro a filo del bordo,
// niente oltre z = zMax (il piano di lotta resta libero). Tutto basso: la sagoma del bordo diventa irregolare, il
// dipinto dietro resta. Ha il suo filo di numeri a caso (seme): non sposta il resto della scena.
// monconi: [[x, corsi], ...]; rocchi: [[x, lungo, r, ry], ...] (sdraiati in un buco del muro).
function murettoCrollato(pietra, verde, bordo, { da, a, prof = [0.3, 0.42], h1 = [0.2, 0.34], h2 = [0.17, 0.26], buchi = 0.3,
  secondo = 0.45, monconi = [], rocchi = [], muschio = 0.4, tinta = () => [1, 1, 1], erba, fiore, fiori = 0.35, felce: coloriFelce = null,
  dipinto = CONCI_ROVINE, seme = 3000, zMax = -0.22 }) {
  const rnd = casuale(seme * 3 + 11);
  let s = seme;
  const tra = (r) => r[0] + rnd() * (r[1] - r[0]);
  const fiorito = (x, y, z, alto, f = fiori, n = 7) => ciuffo(verde, rnd, x, y, z, { n: n + Math.floor(rnd() * 5), alto, ...erba, fiore, fiori: f });
  // una pietra (centro, misure, rotazione); vicine: [a sinistra, a destra] c'è un'altra pietra (la fuga lì è scura);
  // y0: dove poggia (il contatto scuro). Se sporge oltre zMax si tira indietro.
  const posa = (x, y, z, w, h, d, { rx = 0, ry = 0, rz = 0, mu = muschio, y0 = 0, vicine = [false, false], schegge = 2, ombra = 0.2 } = {}) => {
    let m = matrice(x, y, z, rx, ry, rz), zm = -1e9;
    for (let c = 0; c < 8; c++) zm = Math.max(zm, _p.set(c & 1 ? w / 2 : -w / 2, c & 2 ? h / 2 : -h / 2, c & 4 ? d / 2 : -d / 2).applyMatrix4(m).z);
    if (zm > zMax) m = matrice(x, y, z - (zm - zMax), rx, ry, rz);
    const g = dipingiPietra(geoPietra(w, h, d, s++, { schegge, consumo: 0.007 + rnd() * 0.01 }), rnd, dipinto, { dim: [w, h, d], ombra });
    const mu2 = mu * (0.5 + rnd()), sm = 5 + rnd() * 0.9, hx = w / 2;
    pietra.aggiungi(g, m, tinta(), (wp, n, l) => {
      let inc = 0.32 * (1 - liscio01(y0 - 0.02, y0 + 0.12, wp.y));
      if (l.x < 0 ? vicine[0] : vicine[1]) inc += 0.46 * (1 - liscio01(0.0, 0.06, hx - Math.abs(l.x)));
      return [Math.min(0.62, inc), mu2, 0, sm];
    }, true);
    g.dispose();
  };
  const fuga = () => 0.006 + rnd() * 0.012;
  const zDi = (x, d) => zBordo(bordo, x) - 0.06 + d / 2;          // (il retro sporge appena sul vuoto)
  // un corso di pietre da x0 a x1 sopra y (alte h(), profonde d()); salta = probabilità che una manchi;
  // restituisce le pietre posate [x0, x1, cima, z, d]
  const corso = (x0, x1, y, { h, d, L = [0.4, 1.0], salta = 0, storti = 0.18, indietro = 0, ultimo = false }) => {
    const fatte = [];
    let x = x0, prima = true;
    while (x < x1 - 0.12) {
      let Lb = L[0] + rnd() ** 0.85 * (L[1] - L[0]);
      if (x1 - (x + Lb) < L[0] * 0.75) Lb = x1 - x;
      const manca = !prima && x + Lb < x1 - 0.1 && rnd() < salta;
      if (!manca) {
        const w = Lb - fuga(), hh = h(), dd = d(), xc = x + Lb / 2;
        const storto = rnd() < storti;
        const giu = rnd() < 0.3 ? 0.015 + rnd() * 0.04 : 0.004;
        const rz = storto ? (rnd() - 0.5) * 0.2 : (rnd() - 0.5) * 0.025;
        const rx = storto ? (rnd() - 0.35) * 0.22 : (rnd() - 0.5) * 0.03;
        const z = zDi(xc, dd) - indietro;
        // (le pietre di sopra più rotte: le schegge e i morsi di chi è stato in cima)
        posa(xc, y + hh / 2 - giu, z, w, hh, dd, { rx, rz, ry: (rnd() - 0.5) * 0.07, y0: y, vicine: [!prima && fatte.length > 0, x + Lb < x1 - 0.1], schegge: ultimo ? 4 : 2 });
        fatte.push([x, x + Lb, y + hh - giu, z, dd]);
      }
      prima = false;
      x += Lb;
    }
    return fatte;
  };
  // l'erba che esce dalle fughe: davanti, ai piedi, e in cima
  const fughe = (pietre, yBase) => {
    for (let k = 1; k < pietre.length; k++) {
      const [x0, , , z, d] = pietre[k], c = pietre[k - 1];
      if (Math.abs(c[1] - x0) > 0.02) continue;
      if (rnd() < 0.4) ciuffo(verde, rnd, x0 + (rnd() - 0.5) * 0.04, yBase, z + d / 2 - 0.02, { n: 4 + Math.floor(rnd() * 4), alto: 0.1 + rnd() * 0.12, apertura: 0.7, ...erba, fiore, fiori: fiori * 0.6 });
      if (rnd() < 0.3) ciuffo(verde, rnd, x0, Math.min(c[2], pietre[k][2]) - 0.01, z + (rnd() - 0.5) * d * 0.4, { n: 3 + Math.floor(rnd() * 4), alto: 0.07 + rnd() * 0.08, apertura: 0.8, ...erba, fiore, fiori: fiori * 0.5 });
    }
  };
  // i cocci e una pietra caduta in avanti dentro un buco, l'erba e i fiori che ci sono cresciuti
  const buco = (x0, x1, caduta = true) => {
    const xc = (x0 + x1) / 2, zb = zBordo(bordo, xc);
    const n = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const w = 0.12 + rnd() * 0.2, h = 0.07 + rnd() * 0.08, d = 0.1 + rnd() * 0.14;
      posa(x0 + (x1 - x0) * (0.1 + 0.8 * rnd()), h * 0.25, zb + 0.06 + rnd() * 0.22, w, h, d,
        { rx: (rnd() - 0.5) * 0.6, ry: rnd() * PI, rz: (rnd() - 0.5) * 0.7, schegge: 4, mu: muschio * 1.3, ombra: 0.35 });
    }
    if (caduta && x1 - x0 > 0.5) {
      // caduta dal corso di sopra: in avanti, la cima verso la camera, un poco affondata nei cocci
      const w = Math.min(x1 - x0 - 0.12, 0.42 + rnd() * 0.35), h = 0.18 + rnd() * 0.08, d = 0.26 + rnd() * 0.1;
      const rx = 0.4 + rnd() * 0.45;
      posa(x0 + (x1 - x0) * (0.35 + 0.3 * rnd()), h * 0.5 * Math.cos(rx) + d * 0.5 * Math.sin(rx) - 0.05, zb + d * 0.5,
        w, h, d, { rx, rz: (rnd() - 0.5) * 0.3, ry: (rnd() - 0.5) * 0.4, schegge: 4, mu: muschio * 1.2 });
    }
    fiorito(xc + (rnd() - 0.5) * (x1 - x0) * 0.5, 0, zb + 0.12 + rnd() * 0.12, 0.2 + rnd() * 0.14, Math.min(1, fiori * 1.8), 9);
    if (rnd() < 0.6) fiorito(x0 + 0.08 + rnd() * 0.15, 0, zb + 0.08, 0.16 + rnd() * 0.1);
    if (coloriFelce && rnd() < 0.4) felce(verde, rnd, x1 - 0.1 - rnd() * 0.15, 0, zb + 0.15, { fronde: 5, lung: 0.25 + rnd() * 0.15, scuro: coloriFelce[0], chiaro: coloriFelce[1] });
  };

  // il piano del muro, da sinistra a destra: i monconi e i rocchi dove detto, in mezzo tratti di muro e buchi
  const fissi = [
    ...monconi.map(([xm, corsi]) => ({ x0: xm - 0.5, x1: xm + 0.5, tipo: 'moncone', corsi })),
    ...rocchi.map((r) => ({ x0: r[0] - r[1] / 2 - 0.25, x1: r[0] + r[1] / 2 + 0.25, tipo: 'rocchio', r })),
  ].sort((p, q) => p.x0 - q.x0);
  const tratti = [];
  let x = da, eraBuco = true;
  for (const f of [...fissi, { x0: a, x1: a, tipo: 'fine' }]) {
    while (f.x0 - x > 0.35) {
      const resto = f.x0 - x;
      if (!eraBuco && resto > 1.0 && rnd() < buchi * 2) {
        const L = Math.min(resto - 0.45, 0.5 + rnd() * 0.75);
        tratti.push({ x0: x, x1: x + L, tipo: 'buco' }); x += L; eraBuco = true;
      } else {
        let L = 0.9 + rnd() * 1.7;
        if (resto - L < 0.55) L = resto;
        tratti.push({ x0: x, x1: x + L, tipo: rnd() < secondo ? 'due' : 'uno' }); x += L; eraBuco = false;
      }
    }
    if (f.x0 > x && tratti.length) tratti[tratti.length - 1].x1 = f.x0;
    if (f.tipo !== 'fine') { tratti.push(f); x = f.x1; eraBuco = f.tipo === 'rocchio'; }
  }

  for (const t of tratti) {
    const larga = t.x1 - t.x0;
    if (t.tipo === 'buco') { buco(t.x0, t.x1); continue; }
    if (t.tipo === 'rocchio') {
      const [xr, L, r, ry] = t.r, zb = zBordo(bordo, xr);
      rocchioCaduto(pietra, rnd, xr, Math.min(zb + r * 0.62, zMax - r * 0.75), r, L, ry, { tinta: tinta(), muschio, seme: s++, rotto: true, dipinto });
      buco(t.x0, t.x1, false);
      for (let k = 0; k < 3; k++) fiorito(xr + (rnd() - 0.5) * L * 1.1, 0, zb + (rnd() < 0.5 ? 0.04 : 1.4 * r), 0.14 + rnd() * 0.12, fiori * 1.2, 6);
      continue;
    }
    // il primo corso: nei tratti di due corsi le pietre hanno la stessa altezza (un corso vero), da sole cambiano
    const hC = tra(h1), dC = tra(prof);
    const alti = t.tipo === 'uno' ? () => tra(h1) : () => hC + (rnd() - 0.5) * 0.02;
    const giu1 = corso(t.x0, t.x1, 0, { h: alti, d: () => dC + (rnd() - 0.5) * 0.06, storti: t.tipo === 'uno' ? 0.25 : 0.08 });
    fughe(giu1, 0);
    // davanti, dove le pietre toccano le lastre: qualche ciuffo coi fiori
    for (const [p0, p1, , z, d] of giu1) if (rnd() < 0.35) fiorito(p0 + (p1 - p0) * (0.2 + 0.6 * rnd()), 0, z + d / 2 + 0.01, 0.1 + rnd() * 0.1, fiori * 0.8, 5);
    if (t.tipo === 'uno') {
      for (const [p0, p1, cima, z] of giu1) if (rnd() < 0.3) fiorito(p0 + (p1 - p0) * (0.2 + 0.6 * rnd()), cima - 0.02, z, 0.1 + rnd() * 0.1, fiori, 5);
      continue;
    }
    // il secondo corso (e il terzo dei monconi): più corti, rotti alle estremità, a cavallo delle fughe di sotto
    const yS = Math.min(...giu1.map((p) => p[2])) + 0.004;
    const nSu = t.tipo === 'moncone' ? t.corsi - 1 : 1;
    let s0 = t.x0, s1 = t.x1, y = yS;
    for (let k = 0; k < nSu; k++) {
      const cima = k === nSu - 1;
      s0 += (t.tipo === 'moncone' ? 0.08 : 0.15) + rnd() * (t.tipo === 'moncone' ? 0.15 : 0.5);
      s1 -= (t.tipo === 'moncone' ? 0.08 : 0.15) + rnd() * (t.tipo === 'moncone' ? 0.15 : 0.5);
      if (s1 - s0 < 0.3) break;
      const hS = tra(h2) + (t.tipo === 'moncone' ? 0.03 : 0);
      const su = corso(s0, s1, y, { h: () => hS + (rnd() - 0.5) * 0.02, d: () => dC * (0.82 + rnd() * 0.12), L: [0.32, 0.8], salta: cima ? 0.2 : 0.05,
        storti: cima ? 0.4 : 0.12, indietro: 0.01 + rnd() * 0.03, ultimo: cima });
      fughe(su, y);
      for (const [p0, p1, ci, z] of su) {
        if (cima && rnd() < 0.45) fiorito(p0 + (p1 - p0) * (0.2 + 0.6 * rnd()), ci - 0.02, z, 0.11 + rnd() * 0.1, Math.min(1, fiori * 1.5), 5);
        if (cima && t.tipo === 'moncone' && coloriFelce && rnd() < 0.5) felce(verde, rnd, p0 + (p1 - p0) * 0.5, ci - 0.03, z, { fronde: 5, lung: 0.26 + rnd() * 0.14, scuro: coloriFelce[0], chiaro: coloriFelce[1] });
      }
      if (!su.length) break;
      y = Math.min(...su.map((p) => p[2])) + 0.004;
    }
    // sulla cima scoperta del primo corso (dove sopra non c'è niente) erba e fiori
    for (const [p0, p1, ci, z] of giu1) if ((p1 < s0 + 0.1 || p0 > s1 - 0.1) && rnd() < 0.45) fiorito(p0 + (p1 - p0) * (0.2 + 0.6 * rnd()), ci - 0.02, z, 0.1 + rnd() * 0.1, fiori, 5);
    void larga;
  }
}
// Rocchio di colonna caduto, sdraiato (l'asse in orizzontale, girato di ry; centro in x, z): scanalato, i giunti scuri.
// dipinto: sopra la pietra del dipinto (vedi dipingiRocchio).
function rocchioCaduto(pietra, rnd, x, z, r, L, ry, { tinta = [1, 1, 1], muschio = 0.4, seme = 1, rotto = rnd() < 0.5, y = r * 0.93, tipo = 1, dipinto = null } = {}) {
  let g = geoRocchio(r, L, seme, { rotto });
  if (dipinto) g = dipingiRocchio(g, r, L, rnd, dipinto);
  g.translate(0, -L / 2, 0);
  const m = matrice(x, y, z, 0, ry, PI / 2 + (rnd() - 0.5) * 0.06);
  const mu2 = muschio * (0.6 + 0.8 * rnd()), sm = (dipinto ? 5 : tipo) + rnd() * 0.9;
  pietra.aggiungi(g, m, tinta, (w, n, l) => {
    const ly = l.y + L / 2;
    const e = Math.min(ly, Math.max(0, L - ly));
    const inc = 0.24 * (1 - liscio01(-0.02, 0.2, w.y)) + 0.3 * (1 - liscio01(0.0, 0.08, e)) * (Math.hypot(l.x, l.z) > 0.8 * r ? 1 : 0.4);
    return [Math.min(0.6, inc), mu2, 0, sm];
  }, !!dipinto);
  g.dispose();
  return m;
}
// Rocchio di colonna (asse y, base nell'origine): scanalature, bordi scheggiati; rotto: la faccia di sopra spezzata.
// Tornito da un profilo: gli spigoli delle due facce consumati e tondi, le facce fatte ad anelli (rotte non fanno il
// ventaglio di triangoli dal centro, che sembrava carta accartocciata).
function geoRocchio(r, h, seme, { scan = 14, rotto = false } = {}) {
  const rnd = casuale(seme * 31 + 7);
  const b = Math.min(0.04, r * 0.16, h * 0.2);
  const anelli = rotto ? [0, 0.38, 0.72] : [0, 0.72];
  const V = (x, y) => new THREE.Vector2(x, y);
  const prof = anelli.map((f) => V((r - b) * f, 0));
  prof.push(V(r - b * 0.72, b * 0.04), V(r - b * 0.18, b * 0.36), V(r, b));
  const nf = Math.max(1, Math.round((h - 2 * b) / 0.26));
  for (let k = 1; k < nf; k++) prof.push(V(r, b + ((h - 2 * b) * k) / nf));
  prof.push(V(r, h - b), V(r - b * 0.18, h - b * 0.36), V(r - b * 0.72, h - b * 0.04));
  for (const f of [...anelli].reverse()) prof.push(V((r - b) * f, h));
  const g = unisciVertici(new THREE.LatheGeometry(prof, r > 0.3 ? 48 : 36).toNonIndexed());
  const p = g.attributes.position;
  const f = rnd() * 10, scheggia = Array.from({ length: 3 }, () => [rnd() * 2 * PI, 0.25 + rnd() * 0.5, rnd() < 0.5 ? 0 : h]);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr > r * 0.5) {
      const a = Math.atan2(z, x);
      let k = 1 - 0.045 * Math.abs(Math.sin((a * scan) / 2)) ** 0.7 * Math.min(1, (rr / r - 0.5) * 3);
      for (const [as, ws, ys] of scheggia) {
        const da = Math.abs(Math.atan2(Math.sin(a - as), Math.cos(a - as)));
        if (da < ws) k -= 0.12 * (1 - da / ws) * Math.max(0, 1 - Math.abs(y - ys) / (0.18 + 0.1 * ws));
      }
      x *= k; z *= k;
    }
    // la rottura: un taglio irregolare sotto la faccia di sopra (più basso verso il bordo)
    if (rotto && y > h * 0.5) {
      const yb = h - (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(x * 6.1 / r + f) * Math.cos(z * 4.3 / r + f))) * r * (0.4 + 0.6 * Math.min(1, rr / r));
      if (y > yb) y = yb;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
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
function glslAcqua({ passo = 28, altezza = 1120, vel = 1.55, fili = 0.16, schiuma = 0.22, gocce = 0.7, nebbia = 0.22, dopo = '' } = {}) {
  // (dove il livello è vuoto, il cielo sopra le rupi, le maschere non si leggono: lì l'acqua non si vedrebbe)
  return /* glsl */`
      vec3 m = vec3(0.0);
      if (c.a > 0.004) m = texture2D({M}, uv).rgb;
      if (m.r > 0.003) {
        float fase = t * ${fv(vel)} + rumore(vec2(p.x * 0.011, 3.7)) * 1.2;
        float p0 = fract(fase), p1 = fract(fase + 0.5);
        float L = ${(passo / altezza).toFixed(6)} * m.r;
        vec3 c0 = texture2D({T}, uv + vec2(0.0, p0 * L)).rgb;
        vec3 c1 = texture2D({T}, uv + vec2(0.0, p1 * L)).rgb;
        float w0 = 1.0 - abs(1.0 - 2.0 * p0);
        vec3 media = texture2D({T}, uv + vec2(0.0, 0.5 * L), 3.5).rgb;
        vec3 acqua = media + (mix(c1, c0, w0) - media) * inversesqrt(w0 * w0 + (1.0 - w0) * (1.0 - w0));
        float lum = dot(acqua, vec3(0.3, 0.5, 0.2));
        float fil = smoothstep(0.7, 0.97, rumoreP(vec2(p.x * 0.26, p.y * 0.021 - t * ${fv(3.6)}), vec2(4096.0, ${nv(3.6)})));
        acqua += vec3(0.9, 0.98, 1.0) * fil * ${fili.toFixed(3)} * smoothstep(0.42, 0.85, lum);
        c.rgb = mix(c.rgb, clamp(acqua, 0.0, 1.0), m.r);
      }
      if (m.g > 0.003) {
        float n1 = rumoreP(vec2(p.x * 0.045, p.y * 0.12 + t * ${fv(1.1)}), vec2(4096.0, ${nv(1.1)}));
        float n2 = rumoreP(vec2(p.x * 0.02 - t * ${fv(0.1)}, p.y * 0.05 + t * ${fv(0.45)}), vec2(${nv(0.1)}, ${nv(0.45)}));
        float sch = smoothstep(0.6, 0.95, n1 * 0.6 + n2 * 0.5);
        c.rgb = mix(c.rgb, vec3(0.93, 0.99, 1.0), sch * m.g * ${schiuma.toFixed(3)});
        vec2 g = vec2(p.x / 4.0, (p.y + t * ${fv(34, 4)}) / 4.0);
        float h = hash12(mod(floor(g), vec2(4096.0, ${(Number(nv(34, 4)) / 4).toFixed(1)})));
        float goccia = step(0.976, h) * smoothstep(0.3, 0.0, length(fract(g) - 0.5)) * (0.5 + 0.5 * sin(t * ${fw(7)} + h * 40.0));
        c.rgb = mix(c.rgb, vec3(1.0), goccia * m.g * ${gocce.toFixed(3)});
      }
      if (m.b > 0.003) {
        float nb = rumoreP(vec2(p.x * 0.006 + t * ${fv(0.03)}, p.y * 0.012 - t * ${fv(0.02)}), vec2(${nv(0.03)}, ${nv(0.02)})) * 0.65
                 + rumoreP(vec2(p.x * 0.015 - t * ${fv(0.05)}, p.y * 0.03), vec2(${nv(0.05)}, 4096.0)) * 0.35;
        float respiro = 0.5 + 0.5 * sin(t * ${fw(0.45)} + p.x * 0.004);
        c.rgb = mix(c.rgb, vec3(0.9, 0.97, 1.0), m.b * (nb - 0.35) * ${nebbia.toFixed(3)} * (0.6 + 0.4 * respiro));
      }
      ${dopo}`;
}

// Arcobaleno leggero negli spruzzi alla base della cascata: un arco (centro e raggio in pixel del dipinto) che si vede
// solo dove il dipinto ha la nebbia o la schiuma (maschere b e g), a chiazze che scorrono piano.
// (acqua: quanto si vede anche sull'acqua che cade, cioè negli spruzzi davanti alla cascata)
function glslArcobaleno({ centro = [1000, 1110], raggio = 520, largo = 26, forza = 0.32, acqua = 0 } = {}) {
  return /* glsl */`
      {
        float xa = (length(p - vec2(${centro[0].toFixed(1)}, ${centro[1].toFixed(1)})) - ${raggio.toFixed(1)}) / ${largo.toFixed(1)};
        float ab = 1.0 - smoothstep(0.55, 1.2, abs(xa));
        if (ab > 0.0) {
          float h = clamp(0.5 - 0.5 * xa, 0.0, 1.0) * 0.78;                   // fuori rosso, dentro viola
          vec3 sp = clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
          float vela = clamp(m.b * 1.7 + m.g * 0.9 + m.r * ${acqua.toFixed(3)}, 0.0, 1.0);
          float chiazze = smoothstep(0.2, 0.75, rumoreP(vec2(p.x * 0.0065 + t * ${fv(0.02)}, 1.3), vec2(${nv(0.02)}, 4096.0)));
          float a = ab * vela * (0.4 + 0.6 * chiazze) * (0.75 + 0.25 * sin(t * ${fw(0.17)})) * ${forza.toFixed(3)};
          c.rgb = mix(c.rgb, min(c.rgb * (0.45 + 0.9 * sp), vec3(1.0)), a);
        }
      }`;
}

// Raggi di sole: fasci caldi che partono dal sole dipinto (sole: pixel del dipinto, anche fuori dal quadro) e scendono
// sul fondale, a ventaglio tra gli angoli a0 e a1; respirano e scorrono piano. Lontani come il cielo: usano la sua
// proiezione (pInf), già fatta.
function glslRaggi({ sole = [-120, 40], angoli = [0.15, 1.25], dist = [110, 320, 520, 1500], colore = '#ffe2a8', forza = 0.07 } = {}) {
  const c = lin(colore);
  return /* glsl */`
    {
      vec2 v = pInf - vec2(${sole[0].toFixed(1)}, ${sole[1].toFixed(1)});
      float r = length(v);
      float ang = atan(v.y, v.x);
      float spazio = smoothstep(${angoli[0].toFixed(3)}, ${(angoli[0] + 0.18).toFixed(3)}, ang) * (1.0 - smoothstep(${(angoli[1] - 0.25).toFixed(3)}, ${angoli[1].toFixed(3)}, ang))
                   * smoothstep(${dist[0].toFixed(1)}, ${dist[1].toFixed(1)}, r) * (1.0 - smoothstep(${dist[2].toFixed(1)}, ${dist[3].toFixed(1)}, r));
      if (spazio > 0.001) {
        float n1 = rumoreP(vec2(ang * 24.0, t * ${fv(0.045)}), vec2(4096.0, ${nv(0.045)}));
        float n2 = rumoreP(vec2(ang * 57.0 + 3.0, t * ${fv(0.1)} + 5.0), vec2(4096.0, ${nv(0.1)}));
        float fasci = smoothstep(0.48, 0.92, n1 * 0.62 + n2 * 0.48);
        float respiro = 0.65 + 0.35 * sin(t * ${fw(0.12)} + ang * 3.0);
        col += vec3(${c.map((v) => v.toFixed(4)).join(', ')}) * fasci * spazio * respiro * ${forza.toFixed(4)};
      }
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
        // tre ottave che scorrono: in un periodo ognuna fa un numero intero di celle (rumore periodico)
        float n = 0.5 * rumoreP(qq + vec2(t * ${fv(0.04)}, t * ${fv(0.0075)}), vec2(${nv(0.04)}, ${nv(0.0075)}))
                + 0.25 * rumoreP(qq * 2.0 + vec2(1.7, 9.2) + vec2(t * ${fv(0.08, 2)}, t * ${fv(0.015, 2)}), vec2(${nv(0.08, 2)}, ${nv(0.015, 2)}))
                + 0.125 * rumoreP(qq * 4.0 + vec2(5.1, 2.3) + vec2(t * ${fv(0.16, 4)}, t * ${fv(0.03, 4)}), vec2(${nv(0.16, 4)}, ${nv(0.03, 4)}));
        float n2 = rumoreP(qq * 1.7 - vec2(t * ${fv(0.06)}, -t * ${fv(0.0125)}), vec2(${nv(0.06)}, ${nv(0.0125)}));
        n = n * 0.75 + n2 * 0.35;
        float respiro = 0.55 + 0.45 * sin(t * ${fw(0.5)} + qq.x * 1.1 + sin(t * ${fw(0.21)}) * 1.5);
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
      float onda = sin(t * ${fw(1.6)} + vP.x * 0.035) * 0.65 + sin(t * ${fw(2.7)} + vP.x * 0.13 + 1.3) * 0.35;
      float raffica = 0.6 + 0.4 * sin(t * ${fw(0.37)} + vP.x * 0.004);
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
    w.x += (sin(uTempo * ${fw(1.3)} + aP.x * 0.02) * 0.6 + sin(uTempo * ${fw(2.3)} + aP.x * 0.05) * 0.4) * 0.09 * alto * alto;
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
  ${GLSL_TEMPO}
  void main() {
    vUv = uv;
    float w = clamp((aP.y - uAttacco.x) / uAttacco.y, 0.0, 1.0);
    float t = uTempo;
    float sp = - w * uOnda.w + aP.x * 0.006 * ${asse.toFixed(1)};
    float d = pow(w, 1.35);
    // onda lunga, un'onda più fitta e una raffica lenta che ogni tanto gonfia il telo
    float raffica = 0.75 + 0.25 * sin(t * ${fw(0.23)} + 1.7) + 0.15 * sin(t * ${fw(0.61)});
    float lato = (sin(t * uOnda.z + sp) * 0.7 + sin(t * qw(uOnda.z * 1.9) + sp * 1.9 + 1.1) * 0.3) * raffica;
    float prof = cos(t * qw(uOnda.z * 1.15) + sp * 1.15 + 0.4) * raffica;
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
      uOnda: { value: new THREE.Vector4(onda[0] * px, onda[1] * px, om(onda[2]), onda[3]) },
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

// Tutto quello che sta a sinistra della colonna, oltre il bordo del dipinto (lì l'atlante era solo uno specchio).
const ZONA_CASCATA = /* glsl */`
  float zona(vec2 g) { return 1.0 - step(-0.5, g.x); }`;
// Dietro lo stendardo il dipinto era coperto (lì c'è solo un riempimento sfocato): resta disegnato com'è, senza spessore.
const PIATTA_CASCATA = /* glsl */`
  float piatta(vec2 g) {
    return smoothstep(95.5, 99.0, g.x) * (1.0 - step(152.0, g.x)) * smoothstep(188.0, 196.0, g.y) * (1.0 - smoothstep(392.0, 402.0, g.y));
  }`;
// L'asta dello stendardo è sottile: non prende tutto lo spessore della colonna.
const SPESSORE_CASCATA = /* glsl */`
  float spessore(vec2 g) {
    if (g.x < 104.0) return 1.0;
    vec2 a = vec2(90.0, 150.0), b = vec2(214.0, 193.0);
    vec2 pa = g - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return mix(0.12, 1.0, smoothstep(14.0, 22.0, length(pa - ba * h)));
  }`;
// Gli spruzzi bagnano le lastre verso la cascata: più scure e lucide, con le pozze. Lastre bagnate e pozze riflettono il
// dipinto: il raggio della camera rimbalza sul pavimento e va a prendere le rupi, la cascata e il cielo dove arriva
// (sfocati, mossi da increspature lente); qualche luccichio del sole che scorre piano. Le pozze stanno soprattutto sulle
// ultime lastre e verso i lati, poche sulla riga dei lottatori (loro non si specchiano). rupi e cielo: i rettangoli
// delle due texture nel dipinto.
function dichBagnato(alza, base, rupi, cielo, nuvole) {
  const uv = (r) => `vec2(qx / ${(r[2] - r[0]).toFixed(1)} - ${(r[0] / (r[2] - r[0])).toFixed(4)}, 1.0 - (qy - ${r[1].toFixed(1)}) / ${(r[3] - r[1]).toFixed(1)})`;
  return /* glsl */`
  uniform sampler2D uRiflR, uRiflC, uRiflN;
  uniform mat4 uVP0;
  ${glslAlzata(alza, base)}
  vec3 riflesso(vec3 vv, vec2 onda, float lod) {
    vec3 rd = normalize(vec3(-vv.x + onda.x, vv.y, -vv.z + onda.y));
    vec4 cq = uVP0 * vec4(vW + rd * 120.0, 1.0);
    vec2 nq = cq.xy / cq.w;
    float qx = (nq.x * 0.5 + 0.5) * ${RIF.W.toFixed(1)};
    float qy = rigaDipinto((0.5 - nq.y * 0.5) * ${RIF.H.toFixed(1)});
    vec4 r = texture2D(uRiflR, ${uv(rupi)}, lod);
    vec4 nv = texture2D(uRiflN, ${uv(nuvole)}, lod);
    vec3 c = mix(texture2D(uRiflC, ${uv(cielo)}).rgb, nv.rgb, nv.a);
    return mix(c, r.rgb, r.a);
  }`;
}
const BAGNATO_CASCATA = /* glsl */`
  if (vTipo < 0.5) {
    vec3 vv = normalize(cameraPosition - vW);
    float fr = 0.03 + 0.97 * pow(1.0 - clamp(vv.y, 0.0, 1.0), 5.0);
    // la fascia bagnata dal bordo verso la camera; più avanti qualche pozza verso i lati
    float bz = (1.0 - smoothstep(0.15, 2.6, vBordo + (fbmT(vW.xz * 0.37 + 2.1) - 0.5) * 1.2)) * (1.0 - smoothstep(6.0, 15.0, abs(vW.x - 1.0)));
    float lati = smoothstep(2.2, 5.0, abs(vW.x)) * (1.0 - smoothstep(2.4, 4.0, vW.z));
    float n = fbmT(vW.xz * vec2(0.5, 1.0) + 7.3) * 0.7 + fbmT2(vW.xz * 2.1) * 0.3;
    float bag = max(bz * smoothstep(0.32, 0.58, n + bz * 0.25), lati * 0.6 * smoothstep(0.5, 0.64, n));
    float pozza = max(bz * smoothstep(0.55, 0.64, n + bz * 0.12), lati * smoothstep(0.67, 0.74, n));
    pozza *= 0.35 + 0.65 * smoothstep(0.1, 0.45, abs(vW.z));
    if (bag + pozza > 0.003) {
      vec2 onda = (vec2(rumT(vW.xz * 3.1 + vec2(uTempo * ${fv(0.05, 8)}, 0.0)), rumT(vW.xz * 3.7 + vec2(5.0, uTempo * ${fv(0.04, 8)}))) - 0.5) * 0.03;
      vec3 rif = riflesso(vv, onda, 1.6) * 0.9;
      col *= 1.0 - 0.3 * max(bag, smoothstep(0.0, 0.4, pozza));
      col = mix(col, rif, bag * fr * 0.5);
      col = mix(col, rif, smoothstep(0.3, 0.75, pozza) * clamp(0.12 + fr * 0.95, 0.0, 0.75));
      float sc = rumT(vW.xz * 7.0 + vec2(uTempo * ${fv(0.06, 8)}, 0.0));
      col += vec3(1.0, 0.96, 0.85) * smoothstep(0.8, 0.9, sc) * max(bag, pozza) * 0.3 * (0.3 + fr);
    }
  }`;

// Rocce ai due lati della terrazza, fuori dalla camera di base (si vedono quando la camera va di lato), un po' sulle
// lastre e un po' sporgenti sulla gola: x, y, z, sx, sy, sz, ry, bagnato, muschio (x del lato destro; a sinistra si
// specchia).
const ROCCE_CASCATA = [
  [15.0, -0.35, -2.4, 2.3, 1.9, 2.0, 0.4, 0.55, 0.85],
  [13.9, -0.2, 0.3, 1.0, 0.75, 0.9, 1.3, 0.15, 0.65],
  [17.3, -1.3, -5.9, 2.8, 3.3, 2.5, 2.1, 0.7, 0.8],
  [13.5, -0.15, 2.7, 0.65, 0.5, 0.6, 0.2, 0.05, 0.6],
  [16.6, -0.3, 1.0, 1.5, 1.1, 1.3, 2.6, 0.25, 0.75],
  [19.6, -0.6, -2.2, 2.6, 2.6, 2.3, 0.9, 0.45, 0.85],
  [14.7, -2.8, -4.4, 1.9, 2.6, 1.6, 1.7, 0.9, 0.55],
  [21.8, -1.2, -7.4, 3.4, 4.4, 3.0, 0.3, 0.6, 0.8],
  [18.8, -0.25, 3.4, 1.2, 0.8, 1.1, 1.9, 0.1, 0.7],
];
// Rocce della cornice: ai due lati della camera di gioco, oltre il bordo (salgono dalla gola, la nebbia ne copre i
// piedi), basse e bagnate, col muschio, le felci e l'erba che pende; a sinistra, dal lato del sole, più calde, a
// destra più fredde. x, y, z, sx, sy, sz, ry.
const CORNICE_CASCATA = [
  [-8.6, -1.05, -4.5, 1.7, 2.4, 1.6, 0.5],
  [-7.0, -0.55, -2.4, 0.95, 1.5, 0.9, 1.9],
  [-10.2, -0.75, -2.9, 0.95, 1.5, 0.9, 2.8],
  [8.9, -1.1, -4.8, 1.8, 2.5, 1.7, 2.3],
  [7.15, -0.6, -2.5, 1.0, 1.55, 0.95, 0.7],
  [10.4, -0.8, -3.0, 0.9, 1.45, 0.85, 1.4],
];

function costruisciCascata(R) {
  const D = CASCATA;
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-cascata';
  const tempo = { value: 0 };
  const rnd = casuale(6607);

  // Luci per i lottatori: sole caldo da sinistra e dall'alto (come nel dipinto), cielo azzurro, rimbalzo caldo delle lastre.
  const sole = new THREE.DirectionalLight('#ffe0b5', 2.45);
  sole.position.set(-11, 9, 7);
  sole.target.position.set(0, 1, 0);
  const emisfero = new THREE.HemisphereLight('#bfe5ff', '#d8b08c', 1.25);
  gruppo.add(sole, sole.target, emisfero);
  const SOLE = [-11, 8, 7];

  // 1) Fondale lontano in una draw call: cielo, nuvole che scorrono, montagna a sinistra, rupi e cascata (acqua che
  //    scorre, schiuma, spruzzi, nebbia dipinta che respira, un arcobaleno leggero negli spruzzi), i raggi del sole
  //    da sinistra e un velo di nebbia più vicino che respira alla base.
  const alza = D.pavimento.yBordo - rigaPavimento(D.bordo);          // ~41 px: di tanto sale il bordo dipinto
  // (l'arcobaleno sta su, negli spruzzi davanti alla cascata e nella nebbia della base, non all'altezza dei piedi)
  const fondale = creaFondale(R, {
    tempo, alza, base: D.pavimento.yBordo,
    strati: [
      { file: D.cielo.file, rett: D.cielo.rett, D: Infinity, bordi: [500, 700] },
      { file: D.nuvole.file, rett: D.nuvole.rett, D: Infinity, bordi: [1672, 1672], scorri: 1.4 },
      { file: D.monti.file, rett: D.monti.rett, D: 260, segui: 0.45, bordi: [220, 0], sfuma: [260, 1e6] },
      { file: D.rupi.file, maschera: D.rupi.maschere, rett: D.rupi.rett, D: 120, segui: 0.2, bordi: [300, 420],
        acqua: glslAcqua({ dopo: glslArcobaleno({ centro: [985, 975], raggio: 545, largo: 38, forza: 0.62, acqua: 0.5 }) }) },
    ],
    extra: glslRaggi({ sole: [-140, 60], angoli: [0.12, 1.2], forza: 0.075 })
      + glslNebbia({ D: 45, colore: '#dff4ff', fascia: [560, 760, 170, 260], forza: 0.4 }),
  });
  gruppo.add(fondale);
  // rondini sopra la gola e uccelli più lontani sopra le rupi
  gruppo.add(creaUccelli(R, { n: 6, centro: [3, 5.5, -30], largo: 44, alto: 5, misura: 0.42, colore: '#2c3552', tempo, seme: 41 }));
  gruppo.add(creaUccelli(R, { n: 8, centro: [10, 21, -88], largo: 100, alto: 12, misura: 1.15, colore: '#3d4c6e', tempo, seme: 5 }));

  // 2) La colonna con l'edera e la lanterna di pietra: i pezzi del dipinto con il loro spessore (da vicino e di lato
  //    hanno i fianchi di pietra); lo stendardo rosso che ondeggia davanti.
  const at = D.atlante;
  const sV = distanzaBordo(D.bordo, rigaPavimento(D.bordo));
  const tAtl = caricaTexture(R, at.file, { anisotropia: 8 });
  const tErba = caricaTexture(R, at.erba, { dati: true });
  gruppo.add(creaGusci(R, {
    mappa: tAtl, erba: tErba, at, sV, alza, base: D.pavimento.yBordo, tempo, sole: SOLE,
    pezzi: [
      { rett: [-4, 26, 216, 600], at: at.colonna, T: 1.0, nx: 6, ny: 14 },
      { rett: [-4, 600, 352, 738], at: at.colonna, T: 1.0, nx: 10, ny: 4 },
      { rett: at.lanterna.slice(0, 4), at: at.lanterna, T: 0.55, nx: 10, ny: 6 },
    ],
    zona: ZONA_CASCATA, modoZona: 0, piatta: PIATTA_CASCATA, spessore: SPESSORE_CASCATA,
    // (il fianco della colonna al sole: la pietra della sua faccia dipinta, dove non ci sono l'edera e lo spigolo in
    // ombra né le crepe arancio del bordo al sole; nel dipinto x 97-127, y 305-358)
    granaFianco: [57, 331, 30, 53],
  }));
  const alzaV = alzata(alza, D.pavimento.yBordo);
  gruppo.add(creaStendardo(R, { mappa: tAtl, at, pezzo: at.stendardo, s: sV, spost: alzaV, tempo, onda: [9, 16, 2.1, 5.2], attacco: [176, 370] }));

  // 3) Pavimento 3D: le lastre del dipinto; dietro i lottatori il bordo è rotto (lastre che mancano, lastre che
  //    sporgono sul vuoto), le lastre verso la cascata sono bagnate dagli spruzzi, con le pozze che riflettono le rupi,
  //    la cascata e il cielo.
  const { linea: bordo, celle } = bordoRotto(661, D.bordo, { da: -7.0, a: 6.2, manca: 0.24, sporge: 0.2 });
  const uF = fondale.material.uniforms;
  const pav = creaPavimento(R, {
    ...D.pavimento, bordo, tempo, extra: BAGNATO_CASCATA, muschio: 0.55,
    extraDich: dichBagnato(alza, D.pavimento.yBordo, D.rupi.rett, D.cielo.rett, D.nuvole.rett),
    uniformi: { uRiflR: { value: uF.uT3.value }, uRiflC: { value: uF.uT0.value }, uRiflN: { value: uF.uT1.value } },
    texture: [uF.uT3.value, uF.uT0.value, uF.uT1.value],
  });
  gruppo.add(pav);

  // 4) Forme modellate: dietro i lottatori il bordo rotto della terrazza (lastre spesse e scheggiate col colore delle
  //    lastre dipinte, bagnate e scure col muschio, storte, spaccate, qualcuna che manca; sassi, felci ed erba nelle
  //    fessure); ai lati, fuori dalla camera di base, la cornice di blocchi rotti; le rocce della cornice ai lati
  //    della camera di gioco e quelle bagnate col muschio ai due lati della terrazza (gruppi di sassi, non palle),
  //    erba, felci e fiori.
  const pietra = new Insieme(), verde = new Insieme();
  const ERBA = { base: lin('#2c5418'), punta: lin('#d2e04c'), largo: 0.03 };
  const FELCE = [lin('#1f4418'), lin('#86b83c')];
  const FIORE = { r: 0.03, colore: lin('#fff6e6'), centro: lin('#ffd23a') };
  lastreBordo(pietra, verde, rnd, celle, { zB: D.bordo, bagnato: 0.85, muschio: 0.4, tinta: [0.84, 0.88, 0.94], erba: ERBA, coloriFelce: FELCE, fiore: FIORE, fiori: 0.05,
    felci: 0.4, ciuffi: 0.75, massi: 0.3, cuscini: 0.35, storte: 0.35, schegge: 0.2, seme: 950 });
  cornice(pietra, verde, rnd, bordo, [
    [-16.5, -9.75, 0.1, 0.28, { buchi: 0.16, storti: 0.3, muschio: 0.35 }],
    [-9.75, -7.05, 0.05, 0.12, { L: [0.6, 1.2], buchi: 0.1 }],
    [6.25, 9.65, 0.05, 0.12, { L: [0.6, 1.2], buchi: 0.1 }],
    [9.65, 16.5, 0.1, 0.28, { buchi: 0.16, storti: 0.3, muschio: 0.35 }],
  ], { prof: [0.26, 0.4], muschio: 0.3, erba: ERBA, fiore: FIORE, fiori: 0.06, mondo: true });
  // lastre spezzate e sollevate ai lati, oltre la zona di lotta
  for (const lato of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = lato * (11.7 + k * 0.95 + rnd() * 0.3);
      const zb = zBordo(bordo, x);
      const w = 0.7 + rnd() * 0.5, d = 0.5 + rnd() * 0.4, sp = 0.09 + rnd() * 0.05;
      const g = geoLastra(w, d, sp, 300 + k + (lato > 0 ? 10 : 0));
      const m = matrice(x, 0.01 + rnd() * 0.04, zb + 0.75 + rnd() * 0.4, (rnd() - 0.5) * 0.22, rnd() * PI, (rnd() - 0.5) * 0.22);
      const mu = 0.05 + rnd() * 0.12, sm = 2 + rnd() * 0.9;
      pietra.aggiungi(g, m, per([1, 1, 1], 0.95), (w) => [0.2 * (1 - liscio01(-0.02, 0.08, w.y)), mu, 0, sm]);
      g.dispose();
      ciuffo(verde, rnd, x + (rnd() - 0.5) * w, 0, zb + 0.75 + d * 0.5, { n: 6, alto: 0.2, ...ERBA, fiore: FIORE, fiori: 0.1 });
    }
  }
  // rocce ai lati: ogni roccia con due o tre sassi più piccoli incastrati (la sagoma diventa un gruppo); in cima erba e
  // felci, attorno alla base (dove ci sono le lastre) felci e ciuffi
  const tinta = () => per([1 + (rnd() - 0.5) * 0.12, 1, 1 + (rnd() - 0.5) * 0.12], 0.88 + rnd() * 0.18);
  for (const lato of [-1, 1]) {
    ROCCE_CASCATA.forEach(([x0, y, z0, sx, sy, sz, ry, bag, mu], i) => {
      const seme = (lato < 0 ? 100 : 200) + i;
      const x = x0 * lato + (rnd() - 0.5) * 0.4, z = z0 + (rnd() - 0.5) * 0.4;
      const { g, m } = masso(pietra, seme, x, y, z, sx, sy, sz,
        { ry: ry + (lato < 0 ? PI : 0), colore: tinta(), muschio: mu * 0.8, bagnato: bag, dettaglio: sx > 2 ? 3 : 2 });
      const nS = sx > 1.4 ? 3 : 2;
      for (let k = 0; k < nS; k++) {
        const a = ry * 1.7 + k * 2.2 + rnd() * 0.9;
        const f = 0.34 + rnd() * 0.24;
        let px = x + Math.cos(a) * sx * (0.62 + rnd() * 0.18);
        const pz = z + Math.sin(a) * sz * (0.62 + rnd() * 0.18);
        if (Math.abs(px) < 13.2) px = Math.sign(px) * (13.2 + rnd() * 0.3);
        masso(pietra, seme * 3 + k + 500, px, y - sy * (0.12 + rnd() * 0.1), pz, sx * f, sy * f * (0.75 + rnd() * 0.3), sz * f,
          { ry: rnd() * 2 * PI, rz: (rnd() - 0.5) * 0.3, colore: tinta(), muschio: mu * 0.6, bagnato: bag, dettaglio: 2, suolo: true });
      }
      for (const [px, py, pz] of puntiSopra(g, m, Math.round(1 + sx * 1.6), rnd, 0.8)) {
        if (rnd() < 0.3) felce(verde, rnd, px, py - 0.03, pz, { fronde: 6, lung: 0.45 + rnd() * 0.3, scuro: FELCE[0], chiaro: FELCE[1] });
        else ciuffo(verde, rnd, px, py - 0.02, pz, { n: 7 + Math.floor(rnd() * 5), alto: 0.22 + rnd() * 0.2, ...ERBA, fiore: FIORE, fiori: 0.08 });
      }
      for (let k = 0; k < 2 + sx * 2; k++) {
        const a = rnd() * 2 * PI, rr = 0.8 + rnd() * 0.3;
        const px = x + Math.cos(a) * sx * rr, pz = z + Math.sin(a) * sz * rr;
        if (pz < zBordo(bordo, px) + 0.2) continue;
        if (rnd() < 0.4) felce(verde, rnd, px, 0, pz, { fronde: 7, lung: 0.6 + rnd() * 0.45, scuro: FELCE[0], chiaro: FELCE[1] });
        else ciuffo(verde, rnd, px, 0, pz, { n: 8 + Math.floor(rnd() * 6), alto: 0.3 + rnd() * 0.25, ...ERBA, fiore: FIORE, fiori: 0.1 });
      }
    });
  }
  // ai piedi della colonna, a sinistra (dove il pezzo del dipinto finisce): erba bassa
  for (let k = 0; k < 6; k++) ciuffo(verde, rnd, -9.4 - rnd() * 1.0, 0, zBordo(bordo, -9.8) + 0.1 + rnd() * 0.35, { n: 8, alto: 0.2 + rnd() * 0.15, ...ERBA, fiore: FIORE, fiori: 0.1 });
  // le rocce della cornice, ai lati della camera di gioco: bagnate, col muschio in cima, felci ed erba sopra, l'erba che
  // pende sulle facce verso la camera; a sinistra (al sole) più calde, a destra più fredde
  CORNICE_CASCATA.forEach(([x, y, z, sx, sy, sz, ry], i) => {
    const caldo = x < 0;
    // (scure: incorniciano la luce del centro come le rupi in ombra del dipinto; a sinistra il bordo caldo lo dà il sole)
    // (a sinistra i piani rivolti al sole, che viene da sinistra e un poco da dietro, prendono il caldo del dipinto)
    const col = () => {
      const c = per(caldo ? [0.74, 0.68, 0.66] : [0.46, 0.54, 0.66], 0.9 + rnd() * 0.12);
      return caldo ? (w, n) => misto(c, per([1.32, 1.02, 0.74], c[1]), liscio01(0.15, 0.7, -0.8 * n.x + 0.5 * n.y - 0.3 * n.z)) : c;
    };
    const { g, m } = masso(pietra, 300 + i, x, y, z, sx, sy, sz, { ry, colore: col(), muschio: 1.0, bagnato: 0.5, dettaglio: 3, grande: true });
    for (let k = 0; k < 2; k++) {
      const a = ry + k * 2.6 + rnd() * 0.8, f = 0.35 + rnd() * 0.2;
      masso(pietra, 340 + i * 3 + k, x + Math.cos(a) * sx * 0.7, y + sy * (0.05 + rnd() * 0.12), z + Math.abs(Math.sin(a)) * sz * 0.55 + 0.2, sx * f, sy * f * 0.8, sz * f,
        { ry: rnd() * 2 * PI, rz: (rnd() - 0.5) * 0.3, colore: col(), muschio: 0.9, bagnato: 0.55, dettaglio: 2, grande: true });
    }
    for (const [px, py, pz] of puntiSopra(g, m, Math.round(2 + sx * 1.5), rnd, 0.78)) {
      if (rnd() < 0.45) felce(verde, rnd, px, py - 0.04, pz, { fronde: 6 + Math.floor(rnd() * 3), lung: 0.4 + rnd() * 0.35, scuro: FELCE[0], chiaro: FELCE[1] });
      else ciuffo(verde, rnd, px, py - 0.03, pz, { n: 8 + Math.floor(rnd() * 6), alto: 0.24 + rnd() * 0.22, ...ERBA, fiore: FIORE, fiori: 0.06 });
    }
    // l'erba che pende dal ciglio, sulle facce che guardano la camera
    const cima = y + 0.62 * sy;
    for (const [px, py, pz, nx, , nz] of puntiFronte(g, m, Math.round(3 + sx * 2), rnd, cima - 0.32 * sy)) {
      erbaPendente(verde, rnd, px + nx * 0.03, py + 0.02, pz + nz * 0.03, { n: 7 + Math.floor(rnd() * 5), lungo: 0.4 + rnd() * 0.45, dir: Math.atan2(nz, nx), base: lin('#2f5a1c'), punta: lin('#c8dc58') });
    }
  });
  // la luce delle forme modellate: il sole del dipinto, un poco più di lato (le facce verso la camera a mezza luce)
  const luce = { sole: [-10, 7, 2.5], cielo: [0.05, 0.08, 0.13], foschia: '#d6ecf6', foschiaDa: [10, 45, 0.55], tempo };
  const tMondo = pav.material.uniforms.uMondo.value;
  // i toni della roccia dipinta ai piedi della colonna: ombra blu, grigio, luce grigio caldo, il colpo di sole rosato;
  // sulle rocce la pennellata delle rupi dipinte (due pezzi di rupe senza cespugli: lastre in piedi per i fianchi, la
  // rupe in ombra per le cime; la stessa texture del fondale, niente di nuovo da caricare)
  const tRupi = uF.uT3.value;
  const mPietra = new THREE.Mesh(R(pietra.geometria()), materialePietra(R, {
    ...luce, ombra: '#3f4968', medio: '#6c6a80', luce: '#a3958f', alta: '#e3b68b', rimbalzo: [0.06, 0.045, 0.03], bordo: [0.34, 0.27, 0.17],
    muschio: ['#86a136', '#2a4220'], crepa: '#2c2a33', riflesso: '#d6f1ff', cella: 0.2,
    mondo: { tex: tMondo, X: D.pavimento.mondo.X, zB: D.pavimento.zB, zF: D.pavimento.zF, zC: D.pavimento.zB + 1.6 },
    roccia: { tex: tRupi, W: 1672, H: 1120, pxM: 90, fianchi: [556, 205, 64, 125], cime: [1312, 135, 96, 77] },
  }));
  mPietra.name = 'pietre'; mPietra.renderOrder = -95;
  quandoPronte(mPietra, [tMondo, tRupi]);
  const mVerde = new THREE.Mesh(R(verde.geometria()), materialeVerde(R, {
    ...luce, luce: [1.25, 1.18, 0.8], ombra: [0.36, 0.44, 0.52], trasl: [0.8, 0.75, 0.25], vento: 0.07,
  }));
  mVerde.name = 'verde'; mVerde.renderOrder = -94;
  gruppo.add(mPietra, mVerde);

  // 5) Nebbia della gola che sale dal basso oltre il bordo (davanti alla base della cascata, ai piedi delle rocce della
  //    cornice e subito dietro le lastre rotte: la cucitura col dipinto sparisce), sbuffi di spruzzi, goccioline che
  //    arrivano dalla cascata verso la camera e brillano al sole.
  gruppo.add(creaVeli(R, [
    // (le due più vicine solo davanti alla gola: si spengono prima delle rocce della cornice, che restano scure)
    { x: 0, y: -0.6, z: -1.5, w: 15, h: 2.4, colore: '#f2fbff', ombra: '#a9c6d8', alfa: 0.5, vel: 0.12, scala: 0.075, seme: 2.7, cima: 0.72, basso: 0.3, sale: 0.26 },
    { x: 0, y: -1.2, z: -3.6, w: 20, h: 3.6, colore: '#f0faff', ombra: '#a3c2d6', alfa: 0.52, vel: 0.2, scala: 0.065, seme: 1.3, cima: 0.74, basso: 0.25, sale: 0.32 },
    { x: 3, y: -3.2, z: -9.5, w: 50, h: 4.8, colore: '#e6f6ff', alfa: 0.4, vel: -0.16, scala: 0.06, seme: 4.1, cima: 0.62, basso: 0.25 },
    { x: 6, y: -5.0, z: -19, w: 76, h: 8.0, colore: '#eefaff', alfa: 0.34, vel: 0.11, scala: 0.045, seme: 7.7, cima: 0.6, basso: 0.3 },
  ], tempo, 'nebbia-gola', 1));
  gruppo.add(creaParticelle(R, {
    nome: 'spruzzi', n: 24, min: [-12, -3.0, -13], dim: [26, 5.0, 8], vel: [0.18, 0.28, 0], oscilla: [0.5, 0.25, 0.3],
    misura: [1.8, 3.8], alfa: 0.3, colore: '#f4fbff', colore2: '#dcefff', forma: 2, vicino: 4, seme: 31, tempo, ordine: 2,
  }));
  // (le goccioline vengono avanti dalla cascata, si alzano un poco col vento e si spengono prima del piano di lotta)
  gruppo.add(creaParticelle(R, {
    nome: 'goccioline', n: 130, min: [-11, -0.4, -7.5], dim: [22, 3.6, 9.5], vel: [0.22, 0.12, 0.85], oscilla: [0.3, 0.22, 0.2],
    misura: [0.065, 0.15], alfa: 1.0, lampeggio: 2.6, colore: '#fff3d0', colore2: '#e4faff', forma: 1, additivo: true, vicino: 3, seme: 37, tempo, ordine: 3,
  }));

  // 6) Foglie gialle che volano col vento da sinistra (la foglia è quella dipinta) e altre che il vento trascina sulle
  //    lastre.
  gruppo.add(creaVolanti(R, {
    mappa: tAtl, uvRett: uvPezzo(at, 'foglia'),
    n: 22, min: [-26, 0.6, -0.8], dim: [52, 8.5, 4.0], vento: 1.9, caduta: 0.45, misura: 0.34, seme: 913, tempo,
    tinte: ['#ffffff', '#f2ffd8', '#fff4c4', '#e9f7c0'],
  }));
  gruppo.add(creaVolanti(R, {
    nome: 'foglie-a-terra', mappa: tAtl, uvRett: uvPezzo(at, 'foglia'), terra: true,
    n: 14, min: [-15, 0, -0.45], dim: [30, 0.2, 3.4], vento: 1.15, caduta: 0, misura: 0.2, seme: 271, tempo,
    tinte: ['#e8e0b0', '#f6e9a8', '#d9d7a0', '#fff0b8'],
  }));

  // pronta: si risolve quando tutti i dipinti sono arrivati e i pezzi sono visibili (per miniatura()).
  // bordo: z del bordo dietro del pavimento (oltre c'è il vuoto dipinto: lì l'ombra di chi vola al K.O. va nascosta).
  const pronta = prontaArena(gruppo);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = D.bordo;
  return {
    gruppo, nebbia: null, sfondo: new THREE.Color('#79c3ee'),     // solo finché i dipinti non sono arrivati
    aggiorna: (dt, t) => { tempo.value = t % PERIODO; },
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


// Oltre i bordi del quadro l'atlante era solo lo specchio dei pilastri (da di lato si vedeva la cucitura): lì i pezzi
// finiscono, con la loro parete.
// Il taglio non è una riga dritta: oltre il bordo del quadro i pilastri continuano di qualche pixel (quelli che
// l'atlante ha già, specchiati), di più o di meno a ogni corso, e finiscono a gradini come un muro crollato. Dalla
// camera di base non si vede niente di diverso: è tutto fuori dal quadro.
const ZONA_ROVINE = /* glsl */`
  float zona(vec2 g) {
    float eL = 3.0 + 18.0 * hash12(vec2(floor((g.y + 19.0) / 29.0), 7.7));
    float eR = 3.0 + 22.0 * hash12(vec2(floor((g.y + 7.0) / 31.0), 3.9));
    return max(1.0 - step(-eL, g.x), step(1672.0 + eR, g.x));
  }`;
// Dietro gli stendardi il dipinto era coperto (lì c'è solo un riempimento sfocato): resta disegnato com'è, senza spessore.
const PIATTA_ROVINE = /* glsl */`
  float piatta(vec2 g) {
    float a = step(166.0, g.x) * (1.0 - step(232.0, g.x)) * step(229.0, g.y) * (1.0 - step(470.0, g.y));
    float b = step(1438.0, g.x) * (1.0 - step(1499.0, g.x)) * step(247.0, g.y) * (1.0 - step(480.0, g.y));
    return max(a, b);
  }`;
// I pezzetti di paesaggio dipinti dentro le aperture (nuvole e montagna accanto allo stendardo di sinistra, il cielo
// nell'arco di destra): dalla camera di riferimento ci sono, da un'altra si vede il fondale; non diventano pareti.
// Lungo il fianco sinistro del pilastro dell'arco di destra il ritaglio si è portato dietro una frangia di cielo
// chiaro (5-15 pixel) e il cielo tra i monconi del colonnato: lì è paesaggio solo il celeste (le pietre in ombra sono
// grigio-azzurre, molto meno celesti), così la parete del pilastro parte dalla pietra e non resta staccata dietro una
// striscia di cielo dipinto.
const PAESAGGIO_ROVINE = /* glsl */`
  float rettR(vec2 g, vec4 r) { return step(r.x, g.x) * step(g.x, r.z) * step(r.y, g.y) * step(g.y, r.w); }
  float paesaggio(vec2 g) {
    float p = max(max(rettR(g, vec4(228.0, 290.0, 252.0, 340.0)), rettR(g, vec4(216.0, 338.0, 244.0, 470.0))), rettR(g, vec4(1556.0, 342.0, 1604.0, 455.0)));
    // a sinistra della pietra del pilastro (fino al moncone davanti alla sua base) è tutto paesaggio, anche la frangia
    // di pixel azzurrini: vista dalla camera di gioco faceva un orlo sfrangiato, e la torre sembrava galleggiare
    float bp = g.y < 300.0 ? 1349.0 : (g.y < 376.0 ? 1361.0 : (g.y < 405.0 ? 1355.0 : 1364.0));
    p = max(p, rettR(g, vec4(1326.0, 250.0, bp, 440.0)));
    // l'angolo in basso a destra del pezzo di sinistra (cespugli e una lastra della valle, piegati indietro col pezzo):
    // dalle camere ai lati restava sospeso sul vuoto; lì sotto il fondale ha la stessa valle
    p = max(p, rettR(g, vec4(432.0, 640.0, 530.0, 726.0)));
    if (p < 0.5 && rettR(g, vec4(1326.0, 250.0, 1378.0, 515.0)) > 0.5) {
      vec3 s = sqrt(textureLod(uMappa, uvAt(g), 0.0).rgb);
      p = step(0.27, s.b - s.r);
    }
    return p;
  }`;
// Il colonnato che si allontana (la parte piegata indietro) è sottile: pareti profonde lì sarebbero lunghe lastre.
const SPESSORE_ROVINE = /* glsl */`
  float spessore(vec2 g) {
    return g.x < 800.0 ? 1.0 - 0.88 * smoothstep(255.0, 330.0, g.x) : 1.0 - 0.88 * (1.0 - smoothstep(1260.0, 1350.0, g.x));
  }`;

// Rovine modellate ai lati della piazza (s: +1 a destra, -1 a sinistra, specchiate con qualche differenza), con le
// pietre degli archi dipinti. Davanti a z = -6 (fuori dalla camera di base) solo cose basse: lastre sollevate, rocchi
// caduti, un moncone di colonna, un moncone di pilastro, un muretto e blocchi caduti; sulle piazze laterali, più
// indietro, un arco rotto, due pilastri, una colonna spezzata e il parapetto rotto sul bordo. Erba, fiori gialli,
// felci ed edera come nel dipinto.
function rovineLaterali(pietra, verde, rnd, bordo, s, { ERBA, FIORE, FELCE, EDERA }) {
  const X = (x) => s * x;
  // (a sinistra le rovine sono girate meno verso il centro: col sole da sinistra le loro facce davanti restano in luce)
  const RY = (ry) => (s > 0 ? ry : -0.5 * ry);
  const tinta = () => per([1 + (rnd() - 0.5) * 0.06, 1, 1 + (rnd() - 0.5) * 0.08], 0.86 + rnd() * 0.2);
  const sulPavimento = (x, z, m = 0.25) => z > zBordo(bordo, x) + m;
  let seme = s > 0 ? 1000 : 2000;
  const erba = (x, z, r, n, { fiori = 0.25, felci = 0.15, alto = 0.2 } = {}) => {
    for (let k = 0; k < n; k++) {
      const a = rnd() * 2 * PI, rr = r * (0.55 + 0.55 * rnd());
      const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (!sulPavimento(px, pz)) continue;
      if (rnd() < felci) felce(verde, rnd, px, 0, pz, { fronde: 6, lung: 0.35 + rnd() * 0.3, scuro: FELCE[0], chiaro: FELCE[1] });
      else ciuffo(verde, rnd, px, 0, pz, { n: 7 + Math.floor(rnd() * 6), alto: alto * (0.8 + 0.7 * rnd()), ...ERBA, fiore: FIORE, fiori });
    }
  };
  const blocco = (x, y, z, w, h, d, ry, { rx = 0, rz = 0, mu = 0.35, schegge = 3, y0 = 0 } = {}) => {
    const g = geoBlocco(w, h, d, seme++, { smusso: 0.05, schegge, ruvido: 0.014 });
    pietra.aggiungi(g, matrice(x, y, z, rx, ry, rz), tinta(), datiBlocco(mu * (0.6 + 0.8 * rnd()), 1 + rnd() * 0.9, y0, 0.25, [w / 2, h / 2, d / 2]));
    g.dispose();
  };
  // rocchio in piedi (base a y0) o caduto (sdraiato, l'asse in orizzontale girato di ry)
  const rocchio = (x, z, r, h, ry, { inPiedi = false, rotto = true, y0 = 0, mu = 0.35 } = {}) => {
    const g = geoRocchio(r, h, seme++, { rotto });
    let m;
    if (inPiedi) m = matrice(x, y0, z, (rnd() - 0.5) * 0.04, ry, (rnd() - 0.5) * 0.04);
    else { g.translate(0, -h / 2, 0); m = matrice(x, r * 0.95, z, 0, ry, PI / 2 + (rnd() - 0.5) * 0.05); }
    // gli spigoli delle due facce piane (i giunti tra un rocchio e l'altro) più scuri
    const mu2 = mu * (0.6 + 0.8 * rnd()), sm = 1 + rnd() * 0.9, yb = inPiedi ? y0 : 0;
    pietra.aggiungi(g, m, tinta(), (w, n, l) => {
      const ly = inPiedi ? l.y : l.y + h / 2;
      const e = Math.min(ly, Math.max(0, h - ly));
      const inc = 0.26 * (1 - liscio01(yb - 0.02, yb + 0.25, w.y)) + 0.3 * (1 - liscio01(0.0, 0.1, e)) * (Math.hypot(l.x, l.z) > 0.8 * r ? 1 : 0.4);
      return [Math.min(0.6, inc), mu2, 0, sm];
    });
    g.dispose();
  };
  // edera che pende dalla cima della faccia davanti (quella che guarda la piazza) di un blocco girato di ry
  const ederaFronte = (cx, yTop, cz, ry, w, d, lungo, largo = w * 0.85) => {
    const fx = Math.sin(ry), fz = Math.cos(ry);
    const dx = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    const o = new THREE.Vector3(cx + (fx * d) / 2, yTop, cz + (fz * d) / 2).addScaledVector(dx, -largo / 2);
    edera(verde, rnd, o, dx, new THREE.Vector3(0, -1, 0), new THREE.Vector3(fx, 0, fz), { largo, lungo, fitta: 1.3, foglia: 0.075, colori: EDERA });
  };
  // edera che pende dall'estradosso di un arco (sulla faccia davanti): [angolo, largo, lungo]
  const ederaArco = (cx, yI, cz, ry, r1, d, ciuffi) => {
    const c = Math.cos(ry), sn = Math.sin(ry);
    const dx = new THREE.Vector3(c, 0, -sn), fuori = new THREE.Vector3(sn, 0, c);
    for (const [a, largo, lungo] of ciuffi) {
      const lx = Math.cos(a) * (r1 - 0.08), ly = Math.sin(a) * (r1 - 0.08);
      const o = new THREE.Vector3(cx + lx * c + (d / 2) * sn, yI + ly, cz - lx * sn + (d / 2) * c).addScaledVector(dx, -largo / 2);
      edera(verde, rnd, o, dx, new THREE.Vector3(0, -1, 0), fuori, { largo, lungo, fitta: 1.5, foglia: 0.075, colori: EDERA });
    }
  };
  const fioritura = (x, y, z, n = 3) => {
    for (let k = 0; k < n; k++) ciuffo(verde, rnd, x + (rnd() - 0.5) * 0.3, y, z + (rnd() - 0.5) * 0.3, { n: 9, alto: 0.16 + rnd() * 0.1, ...ERBA, fiore: { ...FIORE, r: 0.036 }, fiori: 0.85 });
  };
  const via = (pts) => { const p = pts.map(([x, z]) => [X(x), z]); return s > 0 ? p : p.reverse(); };

  // --- vicino: lastre sollevate col colore delle lastre dipinte, l'erba nelle fessure ---
  for (let k = 0; k < 4; k++) {
    const x = X(11.9 + k * 0.82 + rnd() * 0.25), z = 0.05 + rnd() * 1.6;
    const w = 0.75 + rnd() * 0.45, d = 0.55 + rnd() * 0.35, sp = 0.1 + rnd() * 0.05;
    const g = geoLastra(w, d, sp, seme++);
    const su = rnd() < 0.65;
    const m = matrice(x, -0.01, z, su ? (rnd() - 0.5) * 0.36 : (rnd() - 0.5) * 0.06, rnd() * PI, su ? (rnd() - 0.5) * 0.36 : (rnd() - 0.5) * 0.06);
    const mu = 0.05 + rnd() * 0.15, sm = 2 + rnd() * 0.9;
    pietra.aggiungi(g, m, per([1, 1, 1], 0.96), (wp) => [0.22 * (1 - liscio01(-0.02, 0.1, wp.y)), mu, 0, sm]);
    g.dispose();
    for (let j = 0; j < 3; j++) ciuffo(verde, rnd, x + (rnd() - 0.5) * w * 1.1, 0, z + (rnd() - 0.5) * d * 1.2, { n: 6 + Math.floor(rnd() * 4), alto: 0.12 + rnd() * 0.12, ...ERBA, fiore: FIORE, fiori: 0.2 });
  }
  // rocchi caduti
  rocchio(X(14.6), -0.9, 0.42, 0.95, RY(0.5));
  rocchio(X(16.5), 1.8, 0.36, 0.78, RY(-0.75));
  erba(X(14.6), -0.9, 0.9, 6);
  erba(X(16.5), 1.8, 0.7, 4);
  // moncone di colonna sul suo plinto
  blocco(X(13.9), 0.14, -4.5, 1.2, 0.3, 1.2, RY(0.2), { schegge: 4 });
  rocchio(X(13.9), -4.5, 0.46, 0.7, RY(0.3), { inPiedi: true, y0: 0.28 });
  fioritura(X(13.9), 0.98, -4.5, 2);
  erba(X(13.9), -4.5, 1.0, 6, { fiori: 0.35 });
  // moncone di pilastro
  const mp = pilastro(pietra, rnd, X(17.1), -3.3, { w: 0.95, d: 0.95, corsi: 2, rotti: 1, ry: RY(-0.3), seme: seme++, muschio: 0.5, tinta: tinta() });
  fioritura(mp.cima[0], mp.cima[1] - 0.04, mp.cima[2], 2);
  ederaFronte(mp.cima[0], mp.h - 0.08, mp.cima[2], RY(-0.3), 0.95, 0.95, 0.6, 0.6);
  erba(X(17.1), -3.3, 0.9, 6);
  // muretto basso
  muretto(pietra, verde, rnd, via([[13.2, -5.1], [15.6, -5.7]]), { corsi: 2, hCorso: [0.3, 0.38], buchi: 0.35, seme: seme++, muschio: 0.55, tinta: tinta(), erba: ERBA, fiore: FIORE, fiori: 0.35 });
  // blocchi caduti
  for (const [x, z, w] of [[15.2, 2.7, 0.7], [17.6, -1.3, 0.85], [15.5, -2.4, 0.55], [18.8, 0.9, 0.62], [13.4, -2.7, 0.5]]) {
    const h = w * (0.55 + rnd() * 0.25), d = w * (0.7 + rnd() * 0.3);
    blocco(X(x), h / 2 - 0.05, z, w, h, d, rnd() * PI, { rx: (rnd() - 0.5) * 0.3, rz: (rnd() - 0.5) * 0.3 });
    erba(X(x), z, w * 0.9, 3);
  }

  // --- sulle piazze laterali, più indietro ---
  // l'arco rotto: dalla parte della piazza (destra) o da fuori (sinistra) i conci sono caduti
  const ryA = RY(-0.42);
  const arco = arcoRotto(pietra, rnd, X(18.4), -10.2, { ry: ryA, luce: 2.3, w: 0.85, d: 0.85, corsiSx: 6, corsiDx: 6, conci: 11,
    mancano: s > 0 ? [7, 8, 9, 10] : [9, 10], seme: s > 0 ? 7 : 8, muschio: 0.45, tinta: tinta() });
  ederaFronte(arco.pS.cima[0], arco.yI - 0.05, arco.pS.cima[2], ryA, 0.85, 0.85, 1.7);
  ederaFronte(arco.pD.cima[0], arco.yI - 0.05, arco.pD.cima[2], ryA, 0.85, 0.85, 1.1, 0.5);
  ederaArco(X(18.4), arco.yI, -10.2, ryA, arco.r1, 0.85, s > 0 ? [[0.45, 0.45, 1.3], [1.15, 0.5, 0.9], [1.75, 0.35, 0.6]] : [[0.7, 0.5, 1.1], [1.5, 0.45, 0.8], [2.3, 0.4, 1.2]]);
  fioritura(arco.pS.cima[0], arco.yI + 0.1, arco.pS.cima[2], 2);
  erba(arco.pS.cima[0], arco.pS.cima[2], 0.9, 7, { fiori: 0.35 });
  erba(arco.pD.cima[0], arco.pD.cima[2], 0.9, 7, { fiori: 0.35 });
  // i conci caduti ai piedi
  for (let k = 0; k < 3; k++) blocco(X(17.2 + k * 0.7 + rnd() * 0.3), 0.17, -8.6 - rnd() * 0.8, 0.55, 0.34, 0.7, rnd() * PI, { rx: (rnd() - 0.5) * 0.3, rz: (rnd() - 0.5) * 0.3 });
  // pilastri
  const p1 = pilastro(pietra, rnd, X(15.9), -7.8, { w: 0.9, d: 0.9, corsi: 4, rotti: 2, ry: RY(-0.35), seme: seme++, muschio: 0.5, tinta: tinta() });
  ederaFronte(p1.cima[0], p1.h - 0.95, p1.cima[2], RY(-0.35), 0.9, 0.9, 1.2);
  fioritura(p1.cima[0], p1.h - 0.05, p1.cima[2], 2);
  erba(X(15.9), -7.8, 1.0, 7);
  const p2 = pilastro(pietra, rnd, X(21.3), -13.6, { w: 1.0, d: 1.0, corsi: 8, rotti: 2, ry: RY(-0.5), seme: seme++, muschio: 0.45, tinta: tinta() });
  ederaFronte(p2.cima[0], p2.h - 0.95, p2.cima[2], RY(-0.5), 1.0, 1.0, 2.6);
  erba(X(21.3), -13.6, 1.1, 8);
  // colonna spezzata: plinto e rocchi, l'ultimo rotto (a sinistra uno è caduto accanto)
  blocco(X(17.6), 0.16, -6.7, 1.05, 0.34, 1.05, RY(0.1), { schegge: 3 });
  let y = 0.32;
  const nR = s > 0 ? 3 : 2;
  for (let k = 0; k < nR; k++) {
    const h = 0.72 + rnd() * 0.14;
    rocchio(X(17.6) + (rnd() - 0.5) * 0.04, -6.7 + (rnd() - 0.5) * 0.04, 0.38 - k * 0.012, h, rnd() * PI, { inPiedi: true, rotto: k === nR - 1, y0: y });
    y += h - 0.03;
  }
  if (s < 0) rocchio(X(18.9), -5.8, 0.37, 0.78, RY(1.1));
  erba(X(17.6), -6.7, 0.9, 6, { fiori: 0.3 });
  // il parapetto rotto sul bordo delle piazze laterali (un poco dentro: il bordo è la retta z = 14,3 - |x| / 0,647)
  const lungoBordo = (x) => { const z = 14.3 - x / 0.647; return [x + 0.84 * 0.45, z + 0.54 * 0.45]; };
  for (const [a, b] of [[12.1, 13.6], [14.2, 15.5]]) {
    muretto(pietra, verde, rnd, via([lungoBordo(a), lungoBordo(b)]), { corsi: 2, hCorso: [0.3, 0.4], prof: [0.45, 0.55], buchi: 0.3, seme: seme++, muschio: 0.6, tinta: tinta(), erba: ERBA, fiore: FIORE, fiori: 0.3 });
  }
  muretto(pietra, verde, rnd, via([[19.9, -15.55], [25.5, -15.55]]), { corsi: 2, hCorso: [0.32, 0.42], buchi: 0.3, seme: seme++, muschio: 0.6, tinta: tinta(), erba: ERBA, fiore: FIORE, fiori: 0.3 });
  // erba e qualche fiore sparsi sulle piazze laterali, nelle fessure
  for (let k = 0; k < 34; k++) {
    const x = X(12.5 + rnd() * 11), z = 3.5 - rnd() * 18;
    if (!sulPavimento(x, z, 0.6)) continue;
    ciuffo(verde, rnd, x, 0, z, { n: 5 + Math.floor(rnd() * 5), alto: 0.08 + rnd() * 0.12, ...ERBA, fiore: FIORE, fiori: 0.15 });
  }
}

function costruisciRovine(R) {
  const D = ROVINE;
  const gruppo = new THREE.Group();
  gruppo.name = 'arena-rovine';
  const tempo = { value: 0 };
  const rnd = casuale(7717);

  // Luci per i lottatori: sole chiaro da sinistra e dall'alto (le facce delle rovine verso sinistra sono in luce),
  // cielo azzurro e il rimbalzo tiepido delle lastre.
  const sole = new THREE.DirectionalLight('#fff1dc', 2.4);
  sole.position.set(-9, 12, 8);
  sole.target.position.set(0, 1, 0);
  const emisfero = new THREE.HemisphereLight('#c2dcff', '#cdb9a6', 1.3);
  gruppo.add(sole, sole.target, emisfero);
  const SOLE = [-9, 12, 8];

  // 1) Fondale lontano in una draw call: cielo, nuvole che scorrono, la montagna a gradoni con le cascate che scorrono
  //    (schiuma e spruzzi alla base, la nebbia dipinta che respira), la valle dei colonnati, i raggi del sole da
  //    sinistra e un velo di nebbia più vicino che respira sulla valle.
  const alza = D.pavimento.yBordo - rigaPavimento(D.bordo);          // ~38 px: di tanto sale il bordo dipinto
  gruppo.add(creaFondale(R, {
    tempo, alza, base: D.pavimento.yBordo,
    strati: [
      { file: D.cielo.file, rett: D.cielo.rett, D: Infinity, bordi: [500, 700] },
      // (via i pezzetti di nuvola dipinti dentro le finestre degli archi: scorrendo nel cielo aperto facevano un alone ad
      // anello, con la forma della finestra; e sfocati i frammenti rimasti attaccati sotto le nuvole lungo il castello e
      // la cima degli archi, torrette e fiori gialli: con le nuvole che scorrono e la camera spostata volavano nel cielo)
      { file: D.nuvole.file, rett: D.nuvole.rett, D: Infinity, bordi: [1672, 1672], scorri: 1.2,
        via: [[20, 230, 150, 350], [1280, 280, 1470, 410], [1530, 200, 1650, 385],
          ...[[1250, 88, 1318, 136], [1322, 102, 1362, 134], [1356, 136, 1406, 176], [1408, 148, 1466, 216], [1478, 94, 1580, 126],
            [1580, 54, 1612, 90], [1604, 28, 1660, 50], [1178, 52, 1228, 100], [64, 98, 92, 128], [174, 146, 220, 178],
            [424, 140, 446, 176], [326, 220, 346, 236], [494, 96, 520, 132]].map((r) => [...r, 12, 'sfoca'])] },
      { file: D.montagna.file, maschera: D.montagna.maschere, rett: D.montagna.rett, D: 150, segui: 0.3, bordi: [420, 420],
        acqua: glslAcqua({ passo: 18, altezza: 990, vel: 1.25, fili: 0.12, schiuma: 0.3, gocce: 0.6, nebbia: 0.3 }) },
    ],
    extra: glslRaggi({ sole: [-180, -80], angoli: [0.22, 1.1], dist: [160, 380, 620, 1600], colore: '#fff2cf', forza: 0.06 })
      + glslNebbia({ D: 60, colore: '#e4f2ff', fascia: [520, 700, 120, 120], forza: 0.3 }),
  }));
  // rondini sopra la valle e uccelli più lontani attorno alla montagna
  // (le rondini passano anche nella camera di gioco, sopra il muretto)
  gruppo.add(creaUccelli(R, { n: 5, centro: [-1, 6.2, -17], largo: 36, alto: 4, misura: 0.36, colore: '#34405e', tempo, seme: 23 }));
  gruppo.add(creaUccelli(R, { n: 9, centro: [4, 22, -85], largo: 110, alto: 16, misura: 1.25, colore: '#3f4f72', tempo, seme: 91 }));

  // 2) I due gruppi di archi sul bordo del pavimento: i pezzi del dipinto con il loro spessore (di lato e da vicino
  //    sono pietra piena). L'arco grande sta sul bordo; il colonnato che si allontana è piegato indietro (si muove meno),
  //    così la profondità del dipinto resta anche con la camera spostata. Gli stendardi rossi ondeggiano davanti.
  const at = D.atlante;
  const sV = distanzaBordo(D.bordo, rigaPavimento(D.bordo));
  const tAtl = caricaTexture(R, at.file, { anisotropia: 8 });
  const tErba = caricaTexture(R, at.erba, { dati: true });
  gruppo.add(creaGusci(R, {
    mappa: tAtl, erba: tErba, at, sV, alza, base: D.pavimento.yBordo, tempo, sole: SOLE, nome: 'archi',
    // (le celle: dove la cella, con due celle accanto e una sopra e sotto, non tocca un pixel pieno dell'atlante c'è
    // solo cielo, e la faccia lì non si disegna: lo shader dei gusci è il più caro della scena)
    pezzi: [
      { rett: at.sinistra.slice(0, 4), at: at.sinistra, T: 1.2, nx: 24, ny: 12, piega: [262, 520, 0.4],
        celle: '111111111111000000000000|111111111111111000000000|111111111111111000000000|111111111111111000000000|'
          + '111111111111111000000000|111111111111111110000000|111111111111111111111110|111111111111111111111111|'
          + '111111111111111111111111|111111111111111111111111|111111111111111111111111|111111111111111111111111' },
      { rett: at.destra.slice(0, 4), at: at.destra, T: 1.2, nx: 24, ny: 12, piega: [1390, 1168, 0.25],
        celle: '000000000000111111111111|000000000011111111111111|000000011111111111111111|000001111111111111111111|'
          + '000001111111111111111111|000001111111111111111111|001111111111111111111111|001111111111111111111111|'
          + '011111111111111111111111|111111111111111111111111|111111111111111111111111|111111111111111111111111' },
    ],
    zona: ZONA_ROVINE, modoZona: 0, piatta: PIATTA_ROVINE, spessore: SPESSORE_ROVINE, paesaggio: PAESAGGIO_ROVINE, muri: 3,
  }));
  const alzaV = alzata(alza, D.pavimento.yBordo);
  gruppo.add(creaStendardo(R, { nome: 'stendardo-sx', mappa: tAtl, at, pezzo: at.stendardoSx, s: sV, spost: alzaV, tempo, onda: [7, 12, 1.9, 4.6], attacco: [236, 260] }));
  gruppo.add(creaStendardo(R, { nome: 'stendardo-dx', mappa: tAtl, at, pezzo: at.stendardoDx, s: sV, spost: alzaV, tempo, onda: [7, 12, 1.7, 4.4], attacco: [256, 254], asse: -1 }));

  // 3) Pavimento 3D con il gradino davanti, come nel dipinto. Sotto gli archi vicini continua fin dietro di loro (ci
  //    stanno sopra); ai lati, appena fuori dalla camera di base, si allarga in due piazze che vanno indietro.
  const profilo = (x, z) => {
    const zz = (x > -11.2 && x < -6.2) || (x > 5.4 && x < 11.6) ? Math.min(z, -2.0) : z;
    return Math.min(zz, Math.max(-16, 14.3 - Math.abs(x) / 0.647));
  };
  const bordo = bordoSpezzato(733, D.bordo, { profilo });
  const pav = creaPavimento(R, { ...D.pavimento, bordo, tempo, muschio: 0.45, latiNitidi: true });
  gruppo.add(pav);

  // 4) Forme modellate: un cordolo chiaro e sottile sul bordo dietro i lottatori (come nel dipinto), macerie dietro i
  //    piedi degli archi, le rovine ai lati e sulle piazze laterali; erba, fiori gialli, felci ed edera.
  const pietra = new Insieme(), verde = new Insieme();
  const ERBA = { base: lin('#2d5a1c'), punta: lin('#cfe25a'), largo: 0.03 };
  const FIORE = { r: 0.03, colore: lin('#ffe23e'), centro: lin('#f0a020') };
  const FELCE = [lin('#22471c'), lin('#8fc045')];
  const EDERA = [lin('#2f5a22'), lin('#4f8a2c'), lin('#7fb240'), lin('#a8c94e')];
  // dietro i lottatori il muretto crollato: pietre squadrate con la pietra del dipinto, a tratti uno o due corsi, buchi
  // larghi, due monconi, due rocchi caduti lungo il bordo, l'erba e i fiori gialli nelle fughe e nei buchi
  const tintaMuro = () => per([1 + (rnd() - 0.5) * 0.06, 1, 1 + (rnd() - 0.5) * 0.08], 0.9 + rnd() * 0.18);
  const tintaConcio = () => per([1 + (rnd() - 0.5) * 0.05, 1, 1 + (rnd() - 0.5) * 0.06], 0.9 + rnd() * 0.16);
  murettoCrollato(pietra, verde, bordo, { da: -5.95, a: 5.1, buchi: 0.3, secondo: 0.45, muschio: 0.45, tinta: tintaConcio,
    monconi: [[-4.85, 3], [3.55, 3]], rocchi: [[-0.55, 0.6, 0.22, 0.6], [4.45, 0.55, 0.2, -0.65]],
    erba: ERBA, fiore: FIORE, fiori: 0.4, felce: FELCE, dipinto: CONCI_ROVINE, seme: 3100 });
  // ai lati del pavimento, davanti ai piedi degli archi (dietro il piano di lotta, fuori dalla zona dei piedi): a
  // sinistra un capitello caduto accanto al suo rocchio spezzato, a destra un rocchio sdraiato; sopra l'edera, attorno
  // l'erba, le felci e i fiori gialli
  {
    const ciuffi = (x, z, r, n) => {
      for (let k = 0; k < n; k++) {
        const a = rnd() * 2 * PI, rr = r * (0.7 + 0.5 * rnd());
        const px = x + Math.cos(a) * rr, pz = Math.min(-0.12, Math.max(-0.62, z + Math.sin(a) * rr * 0.6));
        if (rnd() < 0.2) felce(verde, rnd, px, 0, pz, { fronde: 6, lung: 0.32 + rnd() * 0.22, scuro: FELCE[0], chiaro: FELCE[1] });
        else ciuffo(verde, rnd, px, 0, pz, { n: 8 + Math.floor(rnd() * 5), alto: 0.16 + rnd() * 0.14, ...ERBA, fiore: FIORE, fiori: 0.4 });
      }
    };
    const ederaSopra = (x, y, z, largo, lungo, ry = 0) => {
      const dx = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      const o = new THREE.Vector3(x, y, z).addScaledVector(dx, -largo / 2);
      edera(verde, rnd, o, dx, new THREE.Vector3(0, -1, 0), new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), { largo, lungo, fitta: 1.4, foglia: 0.07, colori: EDERA, pende: 0.6 });
    };
    // (tutto tra z = -0,65 e -0,12: davanti c'è il piano di lotta, dietro i piedi degli archi dipinti)
    // sinistra: il capitello caduto (l'abaco squadrato in piedi su un fianco, appoggiato all'indietro, e l'echino
    // tondo accanto) e un rocchio spezzato
    const xc = -8.85;
    const gA = dipingiPietra(geoPietra(0.62, 0.15, 0.62, 4401, { schegge: 4, consumo: 0.012, passo: 0.1 }), rnd, CONCI_ROVINE, { dim: [0.62, 0.15, 0.62] });
    pietra.aggiungi(gA, matrice(xc, 0.29, -0.5, 1.32, 0.16, 0.08), tintaConcio(), (w) => [0.3 * (1 - liscio01(-0.02, 0.14, w.y)), 0.5, 0, 5.4], true);
    gA.dispose();
    rocchioCaduto(pietra, rnd, xc + 0.52, -0.37, 0.23, 0.3, 0.1, { tinta: tintaConcio(), muschio: 0.5, seme: 4402, rotto: false, dipinto: CONCI_ROVINE });
    rocchioCaduto(pietra, rnd, xc + 1.15, -0.38, 0.21, 0.5, -0.15, { tinta: tintaConcio(), muschio: 0.45, seme: 4403, rotto: true, dipinto: CONCI_ROVINE });
    ederaSopra(xc + 0.02, 0.6, -0.42, 0.46, 0.42, 0.16);
    ciuffi(xc + 0.5, -0.32, 0.8, 9);
    // destra: un rocchio sdraiato, un altro più piccolo girato di traverso
    const xd = 8.85;
    rocchioCaduto(pietra, rnd, xd, -0.4, 0.22, 0.8, 0.12, { tinta: tintaConcio(), muschio: 0.5, seme: 4404, rotto: true, dipinto: CONCI_ROVINE });
    rocchioCaduto(pietra, rnd, xd + 0.78, -0.4, 0.18, 0.4, 1.2, { tinta: tintaConcio(), muschio: 0.45, seme: 4405, rotto: true, dipinto: CONCI_ROVINE });
    ederaSopra(xd - 0.08, 0.43, -0.3, 0.56, 0.34, 0.12);
    ciuffi(xd + 0.3, -0.32, 0.85, 9);
  }
  cornice(pietra, verde, rnd, bordo, [
    [-11.1, -6.9, 0.12, 0.42, { L: [0.5, 1.1], buchi: 0.18, storti: 0.4 }],
    [6.3, 11.5, 0.12, 0.42, { L: [0.5, 1.1], buchi: 0.18, storti: 0.4 }],
  ], { prof: [0.35, 0.5], muschio: 0.45, erba: ERBA, fiore: FIORE, fiori: 0.25, tipo: 1, dipinto: CONCI_ROVINE });
  for (const s of [1, -1]) rovineLaterali(pietra, verde, rnd, bordo, s, { ERBA, FIORE, FELCE, EDERA });
  // l'edera che pende dall'imposta dell'arco di destra, davanti al pilastro e lungo il suo fianco (quello che la camera
  // di gioco vede in alto a destra): fili lunghi che il vento fa oscillare
  {
    const Sdx = (gx) => sV * (1 + 0.25 * liscio(1390, 1168, gx));
    const faccia = (gx, gy, avanti = 0) => puntoDipinto(gx, gy - alzaV(gx, gy), Sdx(gx) - avanti, new THREE.Vector3());
    const giu = new THREE.Vector3(0, -1, 0), verso = RIF.f.clone().negate();
    const dx = new THREE.Vector3(1, 0, 0);
    edera(verde, rnd, faccia(1346, 263, 0.07), dx, giu, verso, { largo: 0.42, lungo: 1.75, fitta: 1.5, foglia: 0.08, colori: EDERA, pende: 2.0 });
    // lungo il fianco (la parete va indietro lungo il raggio della camera di riferimento): dall'imposta, appena fuori
    // dal muro, per quasi tutta la sua profondità
    const o = faccia(1350, 266, -0.03);
    const lungoMuro = o.clone().sub(RIF.pos).setY(0).normalize();
    const fuoriMuro = new THREE.Vector3(lungoMuro.z, 0, -lungoMuro.x);
    if (fuoriMuro.x > 0) fuoriMuro.negate();
    o.addScaledVector(fuoriMuro, 0.03);
    edera(verde, rnd, o, lungoMuro, giu, fuoriMuro, { largo: 0.95, lungo: 1.45, fitta: 1.5, foglia: 0.08, colori: EDERA, pende: 2.4 });
    // e un ciuffo che ricade dal moncone del colonnato, più in basso
    edera(verde, rnd, faccia(1290, 455, 0.05), dx, giu, verso, { largo: 0.3, lungo: 0.7, fitta: 1.3, foglia: 0.075, colori: EDERA, pende: 1.5 });
  }
  // la luce delle forme modellate: il sole del dipinto, da sinistra e dall'alto
  const luce = { sole: [-8, 10, 5], cielo: [0.05, 0.07, 0.11], foschia: '#d3e6f6', foschiaDa: [16, 70, 0.55], tempo };
  const tMondo = pav.material.uniforms.uMondo.value, tGrana = pav.material.uniforms.uDett.value;
  // i toni della pietra dipinta degli archi: ombra grigio-blu, mezzotono blu, luce bianco caldo
  const mPietra = new THREE.Mesh(R(pietra.geometria()), materialePietra(R, {
    ...luce, ombra: '#303a46', medio: '#5d687d', luce: '#d2c8b0', alta: '#f3eadb', rimbalzo: [0.05, 0.045, 0.035], bordo: [0.3, 0.28, 0.22],
    muschio: ['#93b246', '#2f4d26'], crepa: '#232a30', cella: 0.18,
    mondo: { tex: tMondo, X: D.pavimento.mondo.X, zB: D.pavimento.zB, zF: D.pavimento.zF, zC: D.pavimento.zB + 1.4 },
    grana: { tex: tGrana, passo: 1.1 },
    dipinto: tAtl,
  }));
  mPietra.name = 'pietre'; mPietra.renderOrder = -95;
  quandoPronte(mPietra, [tMondo, tGrana, tAtl]);
  const mVerde = new THREE.Mesh(R(verde.geometria()), materialeVerde(R, {
    ...luce, luce: [1.25, 1.2, 0.82], ombra: [0.36, 0.44, 0.54], trasl: [0.8, 0.75, 0.25], vento: 0.07,
  }));
  mVerde.name = 'verde'; mVerde.renderOrder = -94;
  gruppo.add(mPietra, mVerde);

  // 5) La foschia della valle che sale dietro il bordo e respira.
  gruppo.add(creaVeli(R, [
    { x: 0, y: -2.6, z: -7.5, w: 46, h: 3.0, colore: '#eaf5ff', alfa: 0.22, vel: 0.14, scala: 0.07, seme: 2.1, cima: 0.6, basso: 0.3 },
    // la polvere chiara che sale appena dietro il muretto: fonde la sua sagoma col dipinto
    { x: 0, y: -0.7, z: -1.3, w: 16, h: 2.2, colore: '#f7f3ea', ombra: '#d5dae3', alfa: 0.3, vel: 0.1, scala: 0.08, seme: 3.3, cima: 0.62, basso: 0.3, sale: 0.12 },
    { x: -4, y: -4.6, z: -17, w: 74, h: 6.0, colore: '#e6f2ff', alfa: 0.26, vel: -0.1, scala: 0.05, seme: 5.3, cima: 0.62, basso: 0.3 },
  ], tempo, 'foschia-valle', 1));

  // 6) L'erba sfocata negli angoli in basso, in primo piano (davanti al gradino, a ~8 unità dalla camera di base).
  gruppo.add(creaPrimoPiano(R, { mappa: tAtl, at, pezzi: ['erbaSx', 'erbaDx'], s: 8, tempo }));

  // 7) Petali e polvere che volano nella luce, e qualche granello che brilla al sole.
  gruppo.add(creaVolanti(R, {
    nome: 'petali', mappa: tAtl, uvRett: uvPezzo(at, 'petalo'),
    n: 34, min: [-24, 0.4, -0.5], dim: [48, 7.5, 4.5], vento: 1.3, caduta: 0.35, misura: 0.12, seme: 57, tempo,
    tinte: ['#fff6d8', '#ffe27a', '#fffdf2', '#f7e7a6'],
  }));
  // (e quelli che il vento trascina sulle lastre)
  gruppo.add(creaVolanti(R, {
    nome: 'petali-a-terra', mappa: tAtl, uvRett: uvPezzo(at, 'petalo'), terra: true,
    n: 16, min: [-14, 0, -0.3], dim: [28, 0.2, 3.4], vento: 1.05, caduta: 0, misura: 0.13, seme: 263, tempo,
    tinte: ['#fff3c0', '#ffe27a', '#fffbea', '#f3dc8c'],
  }));
  gruppo.add(creaVolanti(R, {
    nome: 'polvere', mappa: tAtl, uvRett: uvPezzo(at, 'polvere'),
    n: 40, min: [-20, 0.2, -0.5], dim: [40, 6, 5], vento: 0.35, caduta: -0.08, misura: 0.05, seme: 77, tempo,
    tinte: ['#fff8e6', '#ffeec2', '#ffffff'],
  }));
  gruppo.add(creaParticelle(R, {
    nome: 'pulviscolo', n: 44, min: [-15, 0.4, -5], dim: [30, 5.5, 8], vel: [0.12, 0.05, 0], oscilla: [0.35, 0.25, 0.2],
    misura: [0.065, 0.13], alfa: 0.75, lampeggio: 1.1, colore: '#fff3d2', colore2: '#ffe6a8', forma: 0, additivo: true, vicino: 3, seme: 61, tempo, ordine: 3,
  }));

  // pronta: si risolve quando tutti i dipinti sono arrivati e i pezzi sono visibili (per miniatura()).
  // bordo: z del bordo dietro del pavimento (oltre c'è il vuoto dipinto: lì l'ombra di chi vola al K.O. va nascosta).
  const pronta = prontaArena(gruppo);
  gruppo.userData.pronta = pronta;
  gruppo.userData.bordo = D.bordo;
  return {
    gruppo, nebbia: null, sfondo: new THREE.Color('#6fb4ec'),     // solo finché i dipinti non sono arrivati
    aggiorna: (dt, t) => { tempo.value = t % PERIODO; },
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
function precaricaDipinti(ids = ['cascata', 'rovine']) {
  const tutte = { cascata: CASCATA, rovine: ROVINE };
  const lista = ids.flatMap((id) => (tutte[id] ? fileArena(tutte[id]) : []));
  return Promise.all(lista.map((f) => immagine(CARTELLA + f).promessa)).then(() => undefined);
}
// (al giro dopo: l'import del modulo resta leggero)
if (typeof document !== 'undefined') setTimeout(() => precaricaDipinti(), 0);

// =============================================================================================
// Registrazione
// =============================================================================================
registraArena({
  id: 'cascata',
  nome: 'Cascata',
  descrizione: 'Una terrazza di lastre affacciata su una cascata enorme tra due rupi verdi: gli spruzzi salgono dalla gola e fanno l’arcobaleno, le ultime lastre sono bagnate, rocce col muschio e felci ai lati, la colonna spezzata con lo stendardo rosso e il sole che entra da sinistra.',
  coloreTema: '#36b9dc',
}, costruisciCascata);
registraArena({
  id: 'rovine',
  nome: 'Rovine',
  descrizione: 'Una piazza di lastre antiche tra archi crollati coperti d’edera, con gli stendardi rossi strappati che sventolano, rocchi e blocchi caduti tra l’erba e i fiori, e lontano una montagna a gradoni piena di cascate con un tempio in cima.',
  coloreTema: '#c4372d',
}, costruisciRovine);
