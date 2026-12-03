// Le arene di «Cieli in frantumi» dentro Voidrise: questo file prende il posto di js/stile.js quando
// costruisci.mjs fa il pacchetto. Le arene sono scritte per three.js r160; Voidrise usa three.js r128 (il THREE
// globale di three.min.js). Qui sopra il THREE di Voidrise si costruisce, solo per le arene, quello che serve perché
// si vedano come in r160, senza cambiare niente di quello che usa Voidrise:
// - colori: in r160 un colore scritto in esadecimale, CSS o HSL è sRGB e three lo porta nello spazio lineare; qui lo
//   fa la classe Color delle arene (il Color di Voidrise resta com'è); la nebbia invece arriva agli shader in sRGB;
// - texture: in r160 una texture con colorSpace sRGB viene decodificata dalla scheda video; qui colorSpace = 'srgb'
//   mette il formato interno SRGB8_ALPHA8, che in WebGL2 fa la stessa cosa;
// - shader: #include <colorspace_fragment> (r160) diventa la conversione in sRGB scritta per esteso, la nebbia vFogDepth
//   (r160) è fogDepth in r128; i MeshBasicMaterial delle arene finiscono in sRGB come in r160;
// - luci: le luci delle arene servono ai lottatori; hanno le intensità di r160 e qui valgono un terzo circa
//   (r128 moltiplica per π), e sono segnate in userData.luceArena, così chi monta l'arena decide se usarle;
// - forme: LatheGeometry come in r160 (le normali vengono dal profilo);
// - Object3D.removeFromParent e BufferGeometry.applyQuaternion, che r128 non ha (le sole aggiunte al THREE globale:
//   sono le stesse funzioni delle versioni dopo, innocue per Voidrise).
const T = globalThis.THREE;
if (!T || !T.WebGLRenderer) throw new Error('[arene Cieli] manca THREE: carica three.min.js (r128) prima di questo file');
if (String(T.REVISION) !== '128') console.warn(`[arene Cieli] provate con three.js r128, qui c'è r${T.REVISION}`);
if (!T.Object3D.prototype.removeFromParent) {
  T.Object3D.prototype.removeFromParent = function removeFromParent() { if (this.parent) this.parent.remove(this); return this; };
}
if (!T.BufferGeometry.prototype.applyQuaternion) {   // da r130
  T.BufferGeometry.prototype.applyQuaternion = function applyQuaternion(q) { return this.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); };
}

const SRGB = 'srgb', LINEARE = 'srgb-linear';

// ---- colori: ingresso sRGB → valori lineari, come ColorManagement di r160 ----
let interno = 0;            // dentro setStyle: i setHex/setHSL che chiama non convertono una seconda volta
class Color extends T.Color {
  setHex(hex, spazio = SRGB) { super.setHex(hex); return interno || spazio !== SRGB ? this : this.convertSRGBToLinear(); }
  setStyle(stile, spazio = SRGB) {
    interno++;
    try { super.setStyle(stile); } finally { interno--; }
    return interno || spazio !== SRGB ? this : this.convertSRGBToLinear();
  }
  setHSL(h, s, l, spazio = SRGB) { super.setHSL(h, s, l); return interno || spazio !== SRGB ? this : this.convertSRGBToLinear(); }
  setRGB(r, g, b, spazio = LINEARE) { super.setRGB(r, g, b); return spazio === SRGB ? this.convertSRGBToLinear() : this; }
  getHSL(dove, spazio = SRGB) {
    const c = new T.Color(this.r, this.g, this.b);
    if (spazio === SRGB) c.convertLinearToSRGB();
    return c.getHSL(dove);
  }
  offsetHSL(h, s, l) {
    const hsl = this.getHSL({ h: 0, s: 0, l: 0 });
    return this.setHSL(hsl.h + h, hsl.s + s, hsl.l + l);
  }
  getHex(spazio = SRGB) {
    const c = new T.Color(this.r, this.g, this.b);
    if (spazio === SRGB) c.convertLinearToSRGB();
    return c.getHex();
  }
  getHexString(spazio = SRGB) { return ('000000' + this.getHex(spazio).toString(16)).slice(-6); }
  getStyle(spazio = SRGB) { return '#' + this.getHexString(spazio); }
}

// Nebbia: r160 passa agli shader il colore della nebbia nello spazio di uscita, sRGB (refreshFogUniforms con
// getUnlitUniformColorSpace), cioè così com'è scritto; r128 passa fog.color com'è. Quindi la nebbia delle arene resta
// la THREE.Fog di r128 col colore scritto, senza conversione (vale anche per i materiali di Voidrise sotto quella nebbia).

// ---- texture: colorSpace come in r160 ----
// (e userData, che in r128 le texture non hanno)
function conColorSpace(Base) {
  return class extends Base {
    constructor(...a) { super(...a); if (!this.userData) this.userData = {}; }
    get colorSpace() { return this._spazio ?? ''; }
    set colorSpace(v) { this._spazio = v; this.internalFormat = v === SRGB ? 'SRGB8_ALPHA8' : null; }
  };
}

// ---- shader ----
const IN_SRGB = 'gl_FragColor = LinearTosRGB( gl_FragColor );';
function nebbiaR128(s) { return s.includes('vFogDepth') ? '#define vFogDepth fogDepth\n' + s : s; }
class ShaderMaterial extends T.ShaderMaterial {
  onBeforeCompile(p) {
    p.vertexShader = nebbiaR128(p.vertexShader);
    p.fragmentShader = nebbiaR128(p.fragmentShader.replace(/#include <colorspace_fragment>/g, IN_SRGB));
  }
}
// forceSinglePass (r160): r128 disegna già in una passata sola i materiali trasparenti a due facce. Con un valore sul
// prototipo delle classi delle arene il parametro viene accettato senza l'avviso «is not a property of this material».
ShaderMaterial.prototype.forceSinglePass = false;
// MeshBasicMaterial delle arene: colore dato in sRGB → lineare, e alla fine in sRGB come in r160.
class MeshBasicMaterial extends T.MeshBasicMaterial {
  constructor(p) {
    super(p);
    if (p && p.color !== undefined && !(p.color && p.color.isColor)) this.color.convertSRGBToLinear();
  }
  onBeforeCompile(p) { p.fragmentShader = p.fragmentShader.replace('#include <encodings_fragment>', IN_SRGB); }
}
MeshBasicMaterial.prototype.forceSinglePass = false;

// ---- luci per i lottatori: intensità di r160 → r128 (che moltiplica per π) ----
function luceArena(Base) {
  return class extends Base {
    constructor(...a) { super(...a); this.userData.luceArena = true; }
    get intensity() { return (this._intensita160 ?? 1) / Math.PI; }
    set intensity(v) { this._intensita160 = v; }
  };
}

// ---- InstancedMesh: r128 decide se disegnarla guardando solo la forma di base, non dove sono le copie ----
class InstancedMesh extends T.InstancedMesh {
  constructor(...a) { super(...a); this.frustumCulled = false; }
}

// ---- LatheGeometry di r160: le normali vengono dal profilo (r128 le calcola con computeVertexNormals e la luce sulle
// forme fatte al tornio, come le colonnine della balaustra di Tetti, cambiava di qualche livello) ----
class LatheGeometry extends T.BufferGeometry {
  constructor(punti = [new T.Vector2(0, -0.5), new T.Vector2(0.5, 0), new T.Vector2(0, 0.5)], segmenti = 12, phiStart = 0, phiLength = Math.PI * 2) {
    super();
    this.type = 'LatheGeometry';
    this.parameters = { points: punti, segments: segmenti, phiStart, phiLength };
    segmenti = Math.floor(segmenti);
    phiLength = T.MathUtils.clamp(phiLength, 0, Math.PI * 2);
    const indici = [], vertici = [], uv = [], n0 = [], normali = [];
    const ultimo = punti.length - 1, n = new T.Vector3(), cur = new T.Vector3(), prec = new T.Vector3();
    for (let j = 0; j <= ultimo; j++) {           // normali del primo meridiano, come r160
      if (j === 0 || j !== ultimo) {
        const dx = punti[j + 1].x - punti[j].x, dy = punti[j + 1].y - punti[j].y;
        n.set(dy, -dx, 0);
        if (j === 0) prec.copy(n);
        else { cur.copy(n); n.add(prec); prec.copy(cur); }
        n.normalize();
        n0.push(n.x, n.y, n.z);
      } else n0.push(prec.x, prec.y, prec.z);
    }
    for (let i = 0; i <= segmenti; i++) {
      const phi = phiStart + i * (1 / segmenti) * phiLength, s = Math.sin(phi), c = Math.cos(phi);
      for (let j = 0; j <= ultimo; j++) {
        vertici.push(punti[j].x * s, punti[j].y, punti[j].x * c);
        uv.push(i / segmenti, j / ultimo);
        normali.push(n0[3 * j] * s, n0[3 * j + 1], n0[3 * j] * c);
      }
    }
    for (let i = 0; i < segmenti; i++) {
      for (let j = 0; j < ultimo; j++) {
        const a = j + i * punti.length, b = a + punti.length, c = a + punti.length + 1, d = a + 1;
        indici.push(a, b, d, c, d, b);
      }
    }
    this.setIndex(indici);
    this.setAttribute('position', new T.Float32BufferAttribute(vertici, 3));
    this.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    this.setAttribute('normal', new T.Float32BufferAttribute(normali, 3));
  }
}

// Il THREE delle arene: tutto quello di Voidrise, più le classi qui sopra.
const THREE = Object.create(T);
Object.assign(THREE, {
  Color, ShaderMaterial, MeshBasicMaterial, InstancedMesh, LatheGeometry,
  Texture: conColorSpace(T.Texture), CanvasTexture: conColorSpace(T.CanvasTexture), DataTexture: conColorSpace(T.DataTexture),
  DirectionalLight: luceArena(T.DirectionalLight), HemisphereLight: luceArena(T.HemisphereLight),
  PointLight: luceArena(T.PointLight), SpotLight: luceArena(T.SpotLight), AmbientLight: luceArena(T.AmbientLight),
  SRGBColorSpace: SRGB, LinearSRGBColorSpace: LINEARE, NoColorSpace: '',
});
export { THREE };

// ---- quello che le arene prendono da js/stile.js, rifatto per r128 ----
// Rampa del cel shading per i detriti dei colpi (toon). Materiali di Voidrise (r128 puro): colori come sono scritti.
function rampa(toni) {
  const dati = new Uint8Array(toni.length * 4);
  toni.forEach((v, i) => { dati.set([v, v, v, 255], i * 4); });
  const t = new T.DataTexture(dati, toni.length, 1, T.RGBAFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
export const GRADIENTE = rampa([110, 190, 255]);
export const GRADIENTE_MORBIDO = rampa([150, 205, 235, 255]);

const _cacheToon = new Map();
export function toon(colore = 0xffffff, opz = {}) {
  const chiave = JSON.stringify([colore, opz]);
  if (!opz.nuovo && _cacheToon.has(chiave)) return _cacheToon.get(chiave);
  const m = new T.MeshToonMaterial({
    color: new T.Color(colore),
    gradientMap: opz.morbido ? GRADIENTE_MORBIDO : GRADIENTE,
    vertexColors: !!opz.vertexColors,
    transparent: !!opz.trasparente,
    opacity: opz.opacita ?? 1,
    side: opz.lato ?? T.FrontSide,
  });
  if (opz.emissivo) { m.emissive = new T.Color(opz.emissivo); m.emissiveIntensity = opz.intensitaEmissiva ?? 1; }
  if (!opz.nuovo) _cacheToon.set(chiave, m);
  return m;
}

const _cacheContorno = new Map();
export function materialeContorno(spessore = 0.02, colore = 0x15101c) {
  const chiave = spessore + ':' + colore;
  if (_cacheContorno.has(chiave)) return _cacheContorno.get(chiave);
  const m = new T.MeshBasicMaterial({ color: colore, side: T.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3( position ) + normal * ${spessore.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'contorno' + spessore;
  _cacheContorno.set(chiave, m);
  return m;
}

export function casuale(seme = 1) {
  let s = seme % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const COLORI = {
  contorno: 0x15101c,
  cieloAlto: 0x3d7fd9, cieloBasso: 0xbfe3ff,
  scintilla: 0xfff4c2, energia: 0x7fe8ff,
};
