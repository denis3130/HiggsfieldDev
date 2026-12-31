// Legge i modelli del gioco (formato «tdn1», scritti da strumenti/esporta.py) e ne fa oggetti di three.js.
import * as THREE from '../../lib/three/three.module.js';

export function daBase64(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const b = atob(s), n = b.length, a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  return a;
}

const come = (T, s) => { const a = daBase64(s); return new T(a.buffer, a.byteOffset, a.byteLength / T.BYTES_PER_ELEMENT); };

// ---- texture: una sola copia per file; `lato` massimo secondo la qualita' ----
const texture = new Map();
export const opzioniTexture = { lato: 4096, anisotropia: 8, qualita: null };
// lato massimo [colore, rilievo e ruvidezza] per genere: i mobili sono tanti e si vedono da lontano, armi e zombie stanno davanti agli occhi. Sul telefono la memoria della scheda video e' poca (oltre 1 GB la pagina si chiude).
const GENERI = [['/arredi/', 'arredi'], ['/materiali/', 'materiali'], ['/armi/', 'armi'], ['/braccia/', 'armi'], ['/zombie/', 'zombie']], LATI = {
  bassa: { arredi: [256, 128], materiali: [512, 256], armi: [1024, 512], zombie: [512, 256] },
  media: { arredi: [512, 256], materiali: [1024, 512], armi: [1024, 1024], zombie: [1024, 512] },
  alta: { arredi: [1024, 512], materiali: [2048, 1024], armi: [2048, 2048], zombie: [2048, 1024] } };
const latoPer = (url, colore) => { const g = GENERI.find(([k]) => url.includes(k))?.[1], l = LATI[opzioniTexture.qualita]?.[g]; return l ? l[colore ? 0 : 1] : opzioniTexture.lato; };

export function caricaTexture(url, { colore = false, ripeti = true, lato = latoPer(url, colore), mip = true } = {}) {
  const k = `${url}|${colore}|${ripeti}|${lato}`;
  if (texture.has(k)) return texture.get(k);
  const p = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const blob = await r.blob(), base = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    let bmp = await createImageBitmap(blob, base); const m = Math.max(bmp.width, bmp.height);
    if (m > lato) { const f = lato / m, w = Math.round(bmp.width * f), h = Math.round(bmp.height * f); bmp.close(); bmp = await createImageBitmap(blob, { ...base, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
    const t = new THREE.Texture(bmp);
    t.flipY = false; t.colorSpace = colore ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = ripeti ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = opzioniTexture.anisotropia; t.needsUpdate = true;
    return t;
  })();
  texture.set(k, p); return p;
}

export async function creaMateriale(d, dir = '', opz = {}) {
  const u = n => dir + n, lato = opz.lato, [colore, normale, orm, emissiva] = await Promise.all([
    d.colore && caricaTexture(u(d.colore), { colore: true, lato }), d.normale && caricaTexture(u(d.normale), { lato }),
    d.orm && caricaTexture(u(d.orm), { lato }), d.emissiva && caricaTexture(u(d.emissiva), { colore: true, lato })]);
  const m = new THREE.MeshStandardMaterial({
    name: d.nome, color: new THREE.Color().fromArray(d.tinta || [1, 1, 1]), map: colore || null, normalMap: normale || null,
    aoMap: orm || null, roughnessMap: orm || null, metalnessMap: orm || null, roughness: d.ruvido ?? 1, metalness: d.metallo ?? 0,
    emissive: new THREE.Color().fromArray(d.emissivo || [0, 0, 0]), emissiveMap: emissiva || null, side: d.doppio ? THREE.DoubleSide : THREE.FrontSide,
  });
  // uv con v verso il basso e tangenti ricavate dalle derivate: il verde (+Y, OpenGL) va rovesciato, come fa GLTFLoader
  if (normale) { const f = d.normaleForza ?? 1; m.normalScale.set(f, -f); }
  if (d.alfa === 'taglio') m.alphaTest = d.soglia ?? .5;
  if (d.alfa === 'sfuma') { m.transparent = true; m.depthWrite = false; }
  m.userData.def = d; return m;
}

export function creaGeometria(p) {
  const g = new THREE.BufferGeometry();
  // posizioni e uv quantizzate: si riportano a numeri veri qui (i pesi delle ossa vogliono posizioni in metri)
  const q = come(Uint16Array, p.pos.b), P = new Float32Array(p.v * 3), { o, s } = p.pos;
  for (let i = 0; i < p.v; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = o[k] + s[k] * q[i * 4 + k];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(come(Int8Array, p.nor), 4, true));
  for (const n of ['uv', 'uv1']) if (p[n]) {
    const a = come(Uint16Array, p[n].b), U = new Float32Array(p.v * 2), { o, s } = p[n];
    for (let i = 0; i < p.v * 2; i++) U[i] = o[i & 1] + s[i & 1] * a[i];
    g.setAttribute(n, new THREE.BufferAttribute(U, 2));
  }
  if (p.skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(daBase64(p.skin.i), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(daBase64(p.skin.w), 4, true)); }
  g.setIndex(new THREE.BufferAttribute(come(p.i32 ? Uint32Array : Uint16Array, p.idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

export async function leggiModello(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const j = await r.json(); if (j.formato !== 'tdn1') throw new Error(`${url}: formato ${j.formato}`); return j; }

// Costruisce il modello: gruppo con le mesh; se ha ossa, uno scheletro e SkinnedMesh. `ossa` e' una mappa nome -> Bone.
export async function caricaModello(url, { dirTexture = url.replace(/[^/]*$/, ''), materiali: sostituti = {}, lato } = {}) {
  const j = await leggiModello(url), mats = await Promise.all(j.materiali.map(d => sostituti[d.nome] || creaMateriale(d, dirTexture, { lato })));
  const gruppo = new THREE.Group(); gruppo.name = j.nome; let scheletro = null; const ossa = {}, pezzi = {};
  if (j.ossa) {
    const B = j.ossa.map(o => { const b = new THREE.Bone(); b.name = o.n; b.position.fromArray(o.t); b.quaternion.fromArray(o.r); ossa[o.n] = b; return b; });
    j.ossa.forEach((o, i) => (o.p < 0 ? gruppo : B[o.p]).add(B[i]));
    gruppo.updateMatrixWorld(true); scheletro = new THREE.Skeleton(B);
  }
  for (const p of j.pezzi) {
    const g = creaGeometria(p); let m;
    if (p.skin && scheletro) { m = new THREE.SkinnedMesh(g, mats[p.m]); m.bind(scheletro, new THREE.Matrix4()); m.frustumCulled = false; gruppo.add(m); }
    else { m = new THREE.Mesh(g, mats[p.m]); if (p.osso && ossa[p.osso]) { const b = ossa[p.osso]; m.applyMatrix4(new THREE.Matrix4().copy(b.matrixWorld).invert()); b.add(m); } else gruppo.add(m); }
    m.name = p.n; m.userData.dati = p; (pezzi[p.n] ||= []).push(m);
  }
  return { nome: j.nome, dati: j, gruppo, scheletro, ossa, pezzi, materiali: mats, punti: j.punti || {} };
}
